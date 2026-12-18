import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// Reality anchors used by these tests:
// - research/great-mosque-djenne/README.md and S04: 75 m square terrace, 3 m high,
//   26 x 50 m prayer hall with 90 pillars, 18 east buttresses + corner buttresses,
//   16 m central tower, west courtyard, 104 terracotta roof vents (estimate).
// - 2007 southeast holdout and 2021 qibla reference: slit windows between the
//   pinnacles under a sagging crest, red studded doors with a lattice transom,
//   rows of slot vents on the tower fronts, projecting toron beams.
// The model uses 10 m per world unit, so 75 m = 7.5, 3 m = .30 and 16 m = 1.6.

const PREFIX = 'great-mosque-djenne:';

function open() {
  const model = buildArchitectureModel('great-mosque-djenne');
  model.root.updateMatrixWorld(true);
  return model;
}

function part(root: THREE.Object3D, id: string): THREE.Mesh {
  const found = root.getObjectByName(PREFIX + id);
  assert.ok(found instanceof THREE.Mesh, `missing model part: ${id}`);
  return found as THREE.Mesh;
}

function positions(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position');
}

function boundsOf(mesh: THREE.Mesh) {
  return new THREE.Box3().setFromObject(mesh);
}

/** Every box built by architecturalGeometry.box contributes 24 vertices. */
function boxesOf(mesh: THREE.Mesh) {
  const a = positions(mesh);
  assert.equal(a.count % 24, 0, `${mesh.name} is not a pure box batch`);
  const result: THREE.Box3[] = [];
  for (let i = 0; i < a.count; i += 24) {
    const box = new THREE.Box3();
    for (let j = i; j < i + 24; j++) {
      box.expandByPoint(new THREE.Vector3(a.getX(j), a.getY(j), a.getZ(j)));
    }
    result.push(box);
  }
  return result;
}

test('the terrace is the documented 75 m square about 3 m high and six stair flights reach it', () => {
  const model = open();
  try {
    const platform = part(model.root, 'c01-banco-platform-and-market-cut');
    const size = boundsOf(platform).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - 7.5) / 7.5 < .06, 'platform should be close to 75 m wide');
    assert.ok(Math.abs(size.z - 7.5) / 7.5 < .06, 'platform should be close to 75 m deep');
    assert.ok(Math.abs(boundsOf(platform).max.y - .30) < .01, 'platform should stand 3 m above market grade');

    const stairs = part(model.root, 'c08-six-stair-runs-treads');
    const a = positions(stairs);
    const runs: Array<[number, number]> = [];
    for (let i = 0; i < a.count; i++) {
      if (a.getY(i) < .297) continue;
      const x = a.getX(i);
      const z = a.getZ(i);
      if (!runs.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < .8)) runs.push([x, z]);
    }
    assert.equal(runs.length, 6, 'six separate stair flights reach the platform');
    assert.ok(Math.abs(boundsOf(stairs).max.y - .30) < .012, 'top treads land at terrace level');
  } finally {
    model.dispose();
  }
});

test('the qibla wall is about 1 m thick and batters inwards from the platform to the crest', () => {
  const model = open();
  try {
    const wall = part(model.root, 'c03-1m-east-wall-with-vents');
    const a = positions(wall);
    const low = { min: Infinity, max: -Infinity };
    const high = { min: Infinity, max: -Infinity };
    for (let i = 0; i < a.count; i++) {
      const y = a.getY(i);
      const z = a.getZ(i);
      if (y < .33) { low.min = Math.min(low.min, z); low.max = Math.max(low.max, z); }
      if (y > 1.1) { high.min = Math.min(high.min, z); high.max = Math.max(high.max, z); }
    }
    assert.ok(Math.abs(low.max - low.min - .1) < .006, 'wall base is 1 m thick');
    assert.ok(Math.abs(high.max - high.min - .1) < .006, 'wall stays 1 m thick higher up');
    assert.ok(low.max - high.max > .05 && low.max - high.max < .1,
      'the wall face leans back (battered) as it rises');
    assert.ok(boundsOf(wall).max.y > 1.1, 'wall still rises to the parapet band');
  } finally {
    model.dispose();
  }
});

test('18 east buttresses plus two larger corner buttresses project in front of the qibla wall', () => {
  const model = open();
  try {
    const bodies = part(model.root, 'c03-c07-buttresses-and-parapet-tips');
    assert.ok(boundsOf(bodies).max.z > 2.36, 'buttress heads stand proud of the wall face at z ~2.27');
    const caps = part(model.root, 'c03-rounded-mud-buttress-caps');
    const axes = caps.userData.eastButtressAxes as number[];
    assert.ok(Array.isArray(axes));
    assert.equal(axes.length, 18, 'the east facade carries the documented 18 buttresses');
    assert.ok(axes.every((x) => x > -2.5 && x < 2.5));
    const a = positions(caps);
    let eastCapVertices = 0;
    for (let i = 0; i < a.count; i++) {
      if (a.getZ(i) > 2 && a.getY(i) > 1.15) eastCapVertices++;
    }
    assert.equal(eastCapVertices, 20 * 170, '18 buttress caps plus two larger corner buttress caps');
  } finally {
    model.dispose();
  }
});

test('buttress heads are blunt bulging earth bullets rather than slender needles', () => {
  const model = open();
  try {
    const caps = part(model.root, 'c03-rounded-mud-buttress-caps');
    const axes = caps.userData.eastButtressAxes as number[];
    const a = positions(caps);
    const axis = axes[1];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < a.count; i++) {
      if (a.getZ(i) > 2 && Math.abs(a.getX(i) - axis) < .09) {
        minX = Math.min(minX, a.getX(i)); maxX = Math.max(maxX, a.getX(i));
        minY = Math.min(minY, a.getY(i)); maxY = Math.max(maxY, a.getY(i));
      }
    }
    const rise = maxY - minY;
    const radius = (maxX - minX) / 2;
    assert.ok(rise > .2 && rise < .32, 'cap rises about 2.5 m above the buttress head');
    assert.ok(rise / radius > 2 && rise / radius < 4,
      'cap is a rounded bullet (height ~3x radius), neither a flat bump nor a needle');
  } finally {
    model.dispose();
  }
});

test('each pierced qibla panel carries a square top vent and no vent sits on a buttress axis', () => {
  const model = open();
  try {
    const caps = part(model.root, 'c03-rounded-mud-buttress-caps');
    const axes = caps.userData.eastButtressAxes as number[];
    const vents = boxesOf(part(model.root, 'c03-qibla-top-vent-voids'));
    assert.equal(vents.length, 14, 'one vent in each of the 14 clear panels between buttresses');
    for (const box of vents) {
      const c = box.getCenter(new THREE.Vector3());
      const nearest = Math.min(...axes.map((x) => Math.abs(x - c.x)));
      assert.ok(nearest > .04, 'top vents are centred in the panel, not hidden behind a buttress');
      let between = false;
      for (let i = 0; i < axes.length - 1; i++) {
        if (c.x > axes[i] && c.x < axes[i + 1]) {
          between = Math.abs(c.x - (axes[i] + axes[i + 1]) / 2) < .03;
        }
      }
      assert.ok(between, 'vent is centred between two neighbouring buttresses');
      assert.ok(c.y > 1.02 && c.y < 1.1, 'vent sits right below the parapet crest');
      assert.ok(box.max.z < 2.21, 'vent closure is set back behind the wall face');
    }
  } finally {
    model.dispose();
  }
});

test('14 tall slit windows populate the lower row of the qibla wall panels', () => {
  const model = open();
  try {
    const slits = boxesOf(part(model.root, 'c03-qibla-lower-slit-voids'));
    assert.equal(slits.length, 14, 'one lower slit window per clear bay');
    for (const box of slits) {
      const s = box.getSize(new THREE.Vector3());
      assert.ok(s.y > s.x * 2, 'slits are tall narrow apertures');
      assert.ok(s.x > .03 && s.x < .07);
      const c = box.getCenter(new THREE.Vector3());
      assert.ok(c.y > .5 && c.y < .7, 'lower row sits around mid height of the wall');
    }
  } finally {
    model.dispose();
  }
});

test('six upper slit windows are staggered in alternating bays above the lower row', () => {
  const model = open();
  try {
    const low = boxesOf(part(model.root, 'c03-qibla-lower-slit-voids'));
    const high = boxesOf(part(model.root, 'c03-qibla-upper-slit-voids'));
    assert.equal(high.length, 6, 'only every other bay receives the taller upper slit');
    for (const box of high) {
      const c = box.getCenter(new THREE.Vector3());
      const s = box.getSize(new THREE.Vector3());
      assert.ok(s.y > s.x * 2.5);
      assert.ok(low.some((b) => Math.abs(b.getCenter(new THREE.Vector3()).x - c.x) < .01),
        'upper slit shares a bay centre with the lower window');
      assert.ok(c.y > .7 && c.y < .86, 'upper row sits closer to the crest');
    }
  } finally {
    model.dispose();
  }
});

test('the qibla parapet crest sags in a catenary between the buttress pinnacles', () => {
  const model = open();
  try {
    const crest = part(model.root, 'c03-qibla-scalloped-parapet-crest');
    const wall = part(model.root, 'c03-1m-east-wall-with-vents');
    const crestBox = boundsOf(crest);
    assert.ok(crestBox.max.x - crestBox.min.x > 4.9, 'crest spans the whole qibla elevation');
    assert.ok(crestBox.max.y > boundsOf(wall).max.y + .05, 'crest rises above the pierced wall panel');
    const a = positions(crest);
    let atStop = -Infinity;
    let atValley = -Infinity;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i);
      if (Math.abs(x + 2.34) < .012) atStop = Math.max(atStop, a.getY(i));
      if (Math.abs(x + 2.255) < .02) atValley = Math.max(atValley, a.getY(i));
    }
    assert.ok(atStop - atValley > .05,
      'wall top dips at the bay centre and climbs back up into the buttress heads');
  } finally {
    model.dispose();
  }
});

test('three battered qibla towers rise above the parapet with the central one tallest', () => {
  const model = open();
  try {
    const towers = part(model.root, 'c04-three-projecting-battered-towers');
    assert.ok(boundsOf(towers).max.z > 2.6, 'towers project forward of the qibla wall');
    const crown = part(model.root, 'c05-earthen-spire-caps');
    const a = positions(crown);
    const side = { left: -Infinity, right: -Infinity };
    let middle = -Infinity;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i);
      const y = a.getY(i);
      if (x < -.5) side.left = Math.max(side.left, y);
      else if (x > .5) side.right = Math.max(side.right, y);
      else middle = Math.max(middle, y);
    }
    assert.ok(middle > side.left + .05 && middle > side.right + .05, 'central tower is the tallest');
    assert.ok(Math.abs(side.left - side.right) < .08, 'the two flanking towers are near twins');
  } finally {
    model.dispose();
  }
});

test('three pale ostrich egg finials crown the towers and stand out against the mud', () => {
  const model = open();
  try {
    const eggs = part(model.root, 'c05-three-ostrich-egg-finials');
    const a = positions(eggs);
    for (const centre of [-1.31, 0, 1.31]) {
      let count = 0;
      for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - centre) < .2) count++;
      assert.ok(count > 80, `egg finial should exist above tower ${centre}`);
    }
    const crown = boundsOf(part(model.root, 'c05-earthen-spire-caps'));
    assert.ok(boundsOf(eggs).max.y > crown.max.y, 'eggs sit on the very tip of each spire');
    const mat = eggs.material as THREE.MeshStandardMaterial;
    const hex = mat.color.getHexString();
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(r > 200 && g > 190 && b > 160, 'whitewashed egg shell');
    assert.ok(mat.roughness < .7, 'pale shell is smoother than the coarse banco');
  } finally {
    model.dispose();
  }
});

test('rows of recessed slot vents run up every qibla tower face including the upper drum', () => {
  const model = open();
  try {
    const vents = part(model.root, 'c04-tower-vent-slots');
    const a = positions(vents);
    assert.equal(a.count, 84 * 24, '75 face slots below beams plus 3 upper-drum slots per tower');
    const boxes = boxesOf(vents);
    let tall = 0;
    const zones = new Set<string>();
    for (const box of boxes) {
      const s = box.getSize(new THREE.Vector3());
      const c = box.getCenter(new THREE.Vector3());
      if (s.y > s.x * 1.5 && s.x > .03 && s.x < .055) tall++;
      zones.add(c.x < -.5 ? 'left' : c.x > .5 ? 'right' : 'middle');
    }
    assert.ok(tall >= 75, 'the face slots are tall narrow openings, not round pegs');
    assert.equal(zones.size, 3, 'all three tower fronts carry vents');
    assert.ok(boundsOf(vents).max.y > 1.6, 'upper drum vents rise above the tower shoulder');
    assert.ok(boundsOf(vents).min.y > .4 && boundsOf(vents).min.y < .6);
  } finally {
    model.dispose();
  }
});

test('three red studded doors stand at the foot of the qibla towers', () => {
  const model = open();
  try {
    const doors = part(model.root, 'c04-qibla-tower-doors');
    assert.equal(positions(doors).count, 3 * 24, 'one door leaf per tower');
    const leaf = boundsOf(doors);
    assert.ok(leaf.min.y > .29 && leaf.max.y < .7, 'doors stand on the platform');
    assert.ok(leaf.max.z > 2.6);
    const mat = doors.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > mat.color.g * 1.6 && mat.color.r > mat.color.b * 1.6, 'leather-red timber leaves');
    assert.ok(mat.roughness > .6 && mat.roughness < .9);
    const studs = part(model.root, 'c04-qibla-tower-door-studs');
    assert.equal(positions(studs).count, 84 * 35, '7 rows of 4 iron studs on each of the three leaves');
    const studMat = studs.material as THREE.MeshStandardMaterial;
    assert.ok(studMat.metalness > .2 && studMat.roughness < .7, 'studs are dark wrought iron');
  } finally {
    model.dispose();
  }
});

test('the tower doors carry tapered red lattice screens, recessed dark voids and earth steps', () => {
  const model = open();
  try {
    const screens = part(model.root, 'c04-qibla-tower-door-frames-and-screens');
    assert.ok(boundsOf(screens).max.y > .75 && boundsOf(screens).max.y < .82,
      'lattice transom reaches just above the door lintel');
    const voids = part(model.root, 'c04-qibla-tower-door-voids');
    assert.equal(positions(voids).count, 48 * 24, '3 dark door voids + 3 x 15 pierced lattice holes');
    const steps = boxesOf(part(model.root, 'c04-qibla-tower-door-steps'));
    assert.equal(steps.length, 3);
    for (const step of steps) {
      assert.ok(step.max.y < .36, 'low earthen door step');
      assert.ok(step.max.z > 2.7, 'step projects forward of the tower foot');
    }
  } finally {
    model.dispose();
  }
});

test('the prayer hall has 90 rectangular piers arranged in ten columns by nine rows', () => {
  const model = open();
  try {
    const piers = part(model.root, 'c02-ninety-rectangular-interior-piers');
    assert.equal(piers.userData.pierCount, 90);
    const b = boundsOf(piers);
    assert.ok(b.max.x - b.min.x > 4.4, 'pier grid spans the 50 m wide prayer hall');
    assert.ok(b.max.z - b.min.z > 2.2, 'pier grid fills the 26 m deep hall in front of the qibla wall');
    assert.ok(b.max.z < 2.3, 'piers stop short of the qibla wall');
    assert.ok(positions(piers).count === 90 * 348, 'all ninety piers are present as geometry');
  } finally {
    model.dispose();
  }
});

test('104 removable terracotta vent caps cover the flat prayer-hall roof', () => {
  const model = open();
  try {
    const pots = part(model.root, 'c10-terracotta-vent-caps');
    assert.equal(positions(pots).count / 55, 104, 'the documented 104 roof vents');
    const b = boundsOf(pots);
    assert.ok(b.min.z > -.4 && b.max.z < 2.2, 'vent caps scatter across the hall roof only');
    const roof = boundsOf(part(model.root, 'c10-flat-earthen-roof-and-side-galleries'));
    assert.ok(b.min.y > roof.min.y, 'caps sit on top of the roof deck');
  } finally {
    model.dispose();
  }
});

test('14 open ceramic runoff spouts project from the two roof edges, seven per side', () => {
  const model = open();
  try {
    const spouts = part(model.root, 'c11-open-ceramic-runoff-spouts');
    const a = positions(spouts);
    assert.equal(a.count, 14 * 20, 'fourteen half-round ceramic spouts');
    let left = 0, right = 0;
    for (let i = 0; i < a.count; i++) (a.getX(i) < 0 ? left++ : right++);
    assert.equal(left / 20, 7);
    assert.equal(right / 20, 7);
    assert.ok(boundsOf(spouts).max.y < 1.2, 'spouts sit just below the roof edge');
  } finally {
    model.dispose();
  }
});

test('hundreds of palm toron beams project from the qibla wall, side walls and towers', () => {
  const model = open();
  try {
    const torons = part(model.root, 'c06-palm-toron-wall-and-tower-batches');
    const b = boundsOf(torons);
    assert.equal(positions(torons).count / 24, 551, '551 individual toron/peg beams');
    assert.ok(b.max.x - b.min.x > 5.2 && b.max.z - b.min.z > 5.2);
    assert.ok(b.max.z > 2.6, 'tower and qibla torons protrude beyond the wall face');
    assert.ok(b.min.y > .5 && b.max.y < 1.8);
    assert.ok(b.max.x > 2.6, 'beams also stick out past the side walls');
  } finally {
    model.dispose();
  }
});

test('the west courtyard is open to the sky and ringed by a three-sided arcade', () => {
  const model = open();
  try {
    const roof = positions(part(model.root, 'c10-flat-earthen-roof-and-side-galleries'));
    let covered = 0;
    for (let i = 0; i < roof.count; i++) {
      if (roof.getY(i) > 1 && Math.abs(roof.getX(i)) < 1.8 && roof.getZ(i) > -1.9 && roof.getZ(i) < -.55) covered++;
    }
    assert.equal(covered, 0, 'no roof covers the central courtyard');
    const arcades = part(model.root, 'c07-three-courtyard-arcades');
    assert.ok(boundsOf(arcades).min.z < -2.2 && boundsOf(arcades).max.z < -.45,
      'arcades wrap the west side of the prayer hall');
    assert.ok(boundsOf(arcades).max.x - boundsOf(arcades).min.x > 4.4, 'the long southern arcade spans 4.6 units');
    assert.ok(positions(arcades).count > 6000);
  } finally {
    model.dispose();
  }
});

test('the walls are matte coarse banco plaster, never polished stone', () => {
  const model = open();
  try {
    const wall = part(model.root, 'c03-1m-east-wall-with-vents');
    const mat = wall.material as THREE.MeshStandardMaterial;
    assert.ok(mat.roughness >= .9, 'hand-trowelled mud is extremely matt');
    const wallHex = mat.color.getHexString();
    const [wr, wg, wb] = [0, 2, 4].map((i) => parseInt(wallHex.slice(i, i + 2), 16));
    assert.ok(wr > wg && wg > wb, 'warm ochre-brown earth hue');
    assert.ok(wr > 130 && wr < 200);
    assert.ok(mat.bumpScale === undefined || mat.bumpScale > 0);
    const eggs = part(model.root, 'c05-three-ostrich-egg-finials');
    assert.ok((eggs.material as THREE.MeshStandardMaterial).roughness < mat.roughness,
      'whitewashed egg finials contrast with the rough earth');
  } finally {
    model.dispose();
  }
});
