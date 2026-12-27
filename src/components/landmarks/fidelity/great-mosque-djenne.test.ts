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

function centresOf(mesh: THREE.Mesh, per: number) {
  const a = positions(mesh);
  assert.equal(a.count % per, 0, `${mesh.name} vertex count is not divisible by ${per}`);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < a.count; i += per) {
    const box = new THREE.Box3();
    for (let j = i; j < i + per; j++) box.expandByPoint(new THREE.Vector3(a.getX(j), a.getY(j), a.getZ(j)));
    out.push(box.getCenter(new THREE.Vector3()));
  }
  return out;
}

/** Split the vertices along x into runs separated by a gap larger than `gap`. */
function xRanges(mesh: THREE.Mesh, gap = .05) {
  const a = positions(mesh);
  const xs: number[] = [];
  for (let i = 0; i < a.count; i++) xs.push(a.getX(i));
  xs.sort((x, y) => x - y);
  const spans: Array<[number, number]> = [];
  for (const x of xs) {
    const last = spans[spans.length - 1];
    if (!last || x - last[1] > gap) spans.push([x, x]);
    else last[1] = x;
  }
  return spans;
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

test('屋面陶盖按柱网同轴排布，每盖为可揭盖并覆盖无底陶罐孔口与抬高承座', () => {
  const model = open();
  try {
    const covers = part(model.root, 'c10-terracotta-vent-caps');
    const coverCentres = centresOf(covers, 55);
    assert.equal(coverCentres.length, 90, 'one cover per column (10 x 9) is a model estimate, not a surveyed count');
    assert.equal(new Set(coverCentres.map((c) => c.x.toFixed(3))).size, 10);
    assert.equal(new Set(coverCentres.map((c) => c.z.toFixed(3))).size, 9);
    const piers = part(model.root, 'c02-ninety-rectangular-interior-piers');
    const pierCentres = centresOf(piers, 348);
    assert.equal(pierCentres.length, 90);
    for (const c of coverCentres) {
      assert.ok(pierCentres.some((p) => Math.abs(p.x - c.x) < .01 && Math.abs(p.z - c.z) < .01),
        'each cover sits on a column axis intersection, with no jitter');
    }

    const pots = part(model.root, 'c10-terracotta-vent-pots');
    assert.notEqual(pots, covers, 'the cover is a separate removable piece');
    const potCentres = centresOf(pots, 91);
    assert.equal(potCentres.length, 90);
    for (let i = 0; i < 90; i++) {
      assert.ok(Math.hypot(potCentres[i].x - coverCentres[i].x, potCentres[i].z - coverCentres[i].z) < .01);
    }
    // every pot has an open mouth (no flat cap) and has no bottom: a vertical
    // ray at the axis passes the whole pot mesh without intersecting it.
    const pa = positions(pots);
    for (let i = 0; i < pa.count; i += 91) {
      let top = -Infinity;
      for (let j = i; j < i + 91; j++) top = Math.max(top, pa.getY(j));
      let minTopRadius = Infinity;
      for (let j = i; j < i + 91; j++) {
        if (Math.abs(pa.getY(j) - top) < .002) {
          minTopRadius = Math.min(minTopRadius, Math.hypot(pa.getX(j) - potCentres[i / 91].x, pa.getZ(j) - potCentres[i / 91].z));
        }
      }
      assert.ok(minTopRadius > .02, 'the pot mouth is an open ring, not a closed dome');
    }
    const down = new THREE.Raycaster();
    for (const c of coverCentres) {
      down.set(new THREE.Vector3(c.x, 2, c.z), new THREE.Vector3(0, -1, 0));
      assert.equal(down.intersectObject(pots, false).length, 0, 'bottomless pot: an axial ray passes it');
    }

    const seats = part(model.root, 'c10-terracotta-vent-seats');
    assert.equal(centresOf(seats, 78).length, 90);
    const sb = boundsOf(seats), pb = boundsOf(pots), cb = boundsOf(covers);
    assert.ok(sb.min.y < pb.min.y + .005 && sb.max.y < pb.max.y + .005, 'seat rises around the pot shank, below the lid');
    assert.ok(cb.min.y > sb.min.y && cb.max.y > cb.min.y, 'the lid sits above the raised seat');
    const roof = boundsOf(part(model.root, 'c10-flat-earthen-roof-and-side-galleries'));
    assert.ok(cb.min.y > roof.min.y, 'the vent assemblies sit on top of the roof deck');
    assert.ok(cb.min.z > -.4 && cb.max.z < 2.2, 'vent covers stay on the hall roof only');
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
    assert.equal(positions(torons).count / 24, 547, '547 individual toron/peg beams (one generic north side pilaster replaced by the gate composition)');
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

test('台基四角各立一根约一人高的独立泥尖饰', () => {
  const model = open();
  try {
    const pins = part(model.root, 'c01-platform-corner-pinnacles');
    const spans = xRanges(pins, .05);
    assert.equal(spans.length, 4, 'four corner pinnacles');
    const centres = spans.map(([a, b]) => (a + b) / 2).sort((a, b) => a - b);
    const expected = [-3.657, -3.352, 3.164, 3.657];
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(centres[i] - expected[i]) < .06, 'pinnacle at a platform outer corner');
    const a = positions(pins);
    for (const [lo, hi] of spans) {
      let top = -Infinity;
      for (let i = 0; i < a.count; i++) if (a.getX(i) >= lo && a.getX(i) <= hi) top = Math.max(top, a.getY(i));
      assert.ok(top - .30 > .14 && top - .30 < .20, 'pinnacle is roughly one person tall above the platform top');
    }
    const platform = part(model.root, 'c01-banco-platform-and-market-cut');
    assert.ok(Math.abs(boundsOf(platform).max.y - .30) < .01, 'platform top itself is still at y=.30');
  } finally {
    model.dispose();
  }
});

test('北入口三壁柱上承棕榈梁、一排 toron 与七个斜顶形构件', () => {
  const model = open();
  try {
    const pil = [1, 2, 3].map((k) => part(model.root, `c12-north-gate-pilaster-${k}`));
    assert.equal(model.root.getObjectByName(PREFIX + 'c12-north-gate-pilaster-4'), undefined);
    const pz = pil.map((m) => boundsOf(m).getCenter(new THREE.Vector3()).z).sort((a, b) => a - b);
    assert.ok(pz[2] - pz[0] > .25 && pz[2] - pz[0] < .4, 'three pilasters span the north entry front');
    for (const m of pil) {
      const b = boundsOf(m);
      assert.ok(b.max.y - b.min.y > .2 && b.max.y - b.min.y < .3);
      assert.ok(b.getCenter(new THREE.Vector3()).x > 2.4);
    }
    const beam = part(model.root, 'c12-north-gate-palm-beam');
    const bb = boundsOf(beam);
    assert.ok(bb.min.z < pz[0] && bb.max.z > pz[2], 'the palm beam spans all three pilasters');
    assert.ok(bb.min.y >= Math.max(...pil.map((m) => boundsOf(m).max.y)) - .02, 'beam rests on the pilaster tops');
    const torons = part(model.root, 'c12-north-gate-toron-row');
    assert.ok(positions(torons).count > 0, 'a row of toron sits on the north gate');
    const mit = [1, 2, 3, 4, 5, 6, 7].map((k) => part(model.root, `c12-north-gate-mitre-${k}`));
    assert.equal(model.root.getObjectByName(PREFIX + 'c12-north-gate-mitre-8'), undefined);
    const mz = mit.map((m) => boundsOf(m).getCenter(new THREE.Vector3()).z);
    assert.ok(Math.max(...mz) - Math.min(...mz) > .25, 'seven mitre elements spread across the gate');
    for (const m of mit) {
      const b = boundsOf(m);
      assert.ok(b.min.y >= bb.max.y - .005, 'mitre element sits above the palm beam');
      assert.ok(b.max.y < 1.19, 'mitre element stays below the north wall crest');
      assert.ok(Math.abs(b.getCenter(new THREE.Vector3()).x - 2.46) < .08, 'mitre element is on the +X north face');
    }
    const mids = mit.map((m) => boundsOf(m).getCenter(new THREE.Vector3()).z);
    assert.ok(Math.abs((Math.min(...mids) + Math.max(...mids)) / 2 - 1.0825) < .03, 'the north-gate composition is centred on the true z=1.0825 gate');
  } finally {
    model.dispose();
  }
});

test('六跑台阶角部各立两枚泥尖饰，替换原来的十二个球饰', () => {
  const model = open();
  try {
    const beads = part(model.root, 'c08-stair-cheeks-and-bollards');
    const a = positions(beads);
    const cl: Array<{ x: number; y: number; z: number }> = [];
    for (let i = 0; i < a.count; i++) {
      if (a.getY(i) < .40) continue;
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      const near = cl.find((c) => Math.hypot(c.x - x, c.z - z) < .09);
      if (near) { near.x = (near.x + x) / 2; near.z = (near.z + z) / 2; near.y = Math.max(near.y, y); }
      else cl.push({ x, y, z });
    }
    assert.equal(cl.length, 12, '12 mud pinnacles rise above the platform (old balls topped out at .399)');
    for (const c of cl) assert.ok(c.y - .30 > .10 && c.y - .30 < .18, 'each stair-corner pinnacle is ~.12-.15 tall');
    const treads = part(model.root, 'c08-six-stair-runs-treads');
    const ta = positions(treads);
    const runs: Array<[number, number]> = [];
    for (let i = 0; i < ta.count; i++) {
      if (ta.getY(i) < .297) continue;
      const x = ta.getX(i), z = ta.getZ(i);
      if (!runs.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < .8)) runs.push([x, z]);
    }
    assert.equal(runs.length, 6, 'six stair runs remain');
    for (const [rx, rz] of runs) {
      assert.equal(cl.filter((c) => Math.hypot(c.x - rx, c.z - rz) < .8).length, 2, 'two pinnacles at each run corner');
    }
  } finally {
    model.dispose();
  }
});
