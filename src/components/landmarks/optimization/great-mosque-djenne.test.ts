import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// 2026-12-23 optimization, Great Mosque of Djenné (great-mosque-djenne).
// Reality anchors: research/great-mosque-djenne/README.md + S01/S03/S06 (annual
// earth plaster and its varied edges), S07 2021 Havelka photo (blunt ovate
// parapet heads, doors cleared by the toron rows, visible plaster repairs) and
// the 2007 southeast holdout (18+2 east buttresses, 0.6 m toron).
// Model units: 10 m per unit. All coordinates are read from the built model.

const PREFIX = 'great-mosque-djenne:';
const PLATFORM = .30;
const QIBLA = 2.27;
const TOWER_Z = QIBLA + .025;
const TOWER_HEIGHTS = [-1.31, 0, 1.31].map((x, index) => ({
  x,
  height: [1.73, 1.90, 1.757][index],
}));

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

function boxesOf(mesh: THREE.Mesh) {
  const a = positions(mesh);
  assert.equal(a.count % 24, 0, `${mesh.name} is not a pure box batch`);
  const result: THREE.Box3[] = [];
  for (let i = 0; i < a.count; i += 24) {
    const box = new THREE.Box3();
    for (let j = i; j < i + 24; j++) box.expandByPoint(new THREE.Vector3(a.getX(j), a.getY(j), a.getZ(j)));
    result.push(box);
  }
  return result;
}

test('parapet caps keep a full rounded shoulder and a tangent crown, not a fast-tapered cone', () => {
  const model = open();
  try {
    const caps = part(model.root, 'c03-rounded-mud-buttress-caps');
    const axes = caps.userData.eastButtressAxes as number[];
    const axis = axes.find((x) => Math.abs(x - .44) < .001)!;
    assert.ok(Number.isFinite(axis));
    const a = positions(caps);
    const samples: Array<[number, number]> = [];
    for (let i = 0; i < a.count; i++) {
      if (a.getZ(i) > 2 && Math.abs(a.getX(i) - axis) < .085 && a.getY(i) > 1.1) {
        samples.push([a.getY(i), Math.abs(a.getX(i) - axis)]);
      }
    }
    assert.ok(samples.length >= 60, 'the cap has a full lathe profile');
    const minY = Math.min(...samples.map(([y]) => y));
    const maxY = Math.max(...samples.map(([y]) => y));
    const rise = maxY - minY;
    const radiusAt = (from: number, to: number) =>
      Math.max(...samples.filter(([y]) => y >= minY + from * rise && y <= minY + to * rise).map(([, dx]) => dx));
    const base = radiusAt(0, .05);
    const half = radiusAt(.46, .54);
    const upper = radiusAt(.74, .88);
    assert.ok(rise / base > 2 && rise / base < 4, 'still a blunt bullet, not a needle');
    assert.ok(half > base * .80, 'the shoulder stays broad at half height (half-ellipse ~ .87r)');
    assert.ok(upper > base * .45, 'the upper third still holds width (old cone fell to ~ .33r)');
    // A rounded crown narrows toward the tip instead of ending in a knife edge:
    // the last 2% of the rise must be much narrower than the shoulder.
    const tip = radiusAt(.985, 1.001);
    assert.ok(tip < base * .30, 'the crown rounds over instead of retaining the shoulder width');
  } finally {
    model.dispose();
  }
});

test('no toron crosses the tower doors; the low middle pegs frame them from the flanks', () => {
  const model = open();
  try {
    const doors = boxesOf(part(model.root, 'c04-qibla-tower-doors'));
    assert.equal(doors.length, 3);
    const doorZone = doors.map((box) => ({
      x: box.getCenter(new THREE.Vector3()).x,
      halfX: box.getSize(new THREE.Vector3()).x / 2,
      y0: box.min.y,
      z0: box.min.z,
    }));
    const frames = part(model.root, 'c04-qibla-tower-door-frames-and-screens');
    const fp = positions(frames);
    const torons = positions(part(model.root, 'c06-palm-toron-wall-and-tower-batches'));
    for (const door of doorZone) {
      let screenTop = -Infinity;
      for (let i = 0; i < fp.count; i++) {
        if (Math.abs(fp.getX(i) - door.x) < .12) screenTop = Math.max(screenTop, fp.getY(i));
      }
      assert.ok(screenTop > .75 && screenTop < .82, 'lattice screen top found above the door');
      let inFrontOfDoor = 0;
      let onFlank = 0;
      for (let i = 0; i < torons.count; i++) {
        const x = torons.getX(i);
        const y = torons.getY(i);
        const z = torons.getZ(i);
        const dx = Math.abs(x - door.x);
        if (dx < door.halfX + .025 && y > door.y0 && y < screenTop + .015 && z > door.z0) inFrontOfDoor++;
        if (dx > .14 && dx < .50 && y > .54 && y < .82 && z > 2.5 && z < 2.9) onFlank++;
      }
      assert.equal(inFrontOfDoor, 0, `toron still crosses the red door / lattice at tower ${door.x}`);
      assert.ok(onFlank > 20, `low pegs now project from the tower flank at x=${door.x} (${onFlank})`);
    }
  } finally {
    model.dispose();
  }
});

test('qibla wall openings and the scalloped crest carry a rounded mud bevel', () => {
  const model = open();
  try {
    const wall = part(model.root, 'c03-1m-east-wall-with-vents');
    const slits = boxesOf(part(model.root, 'c03-qibla-lower-slit-voids'));
    const slit = slits[3];
    const c = slit.getCenter(new THREE.Vector3());
    const a = positions(wall);
    let frontZ = -Infinity;
    for (let i = 0; i < a.count; i++) {
      if (Math.abs(a.getX(i) - c.x) > .03 && Math.abs(a.getY(i) - c.y) < .012) {
        frontZ = Math.max(frontZ, a.getZ(i));
      }
    }
    let edgeAtFront = 0;
    let edgeAny = 0;
    for (let i = 0; i < a.count; i++) {
      const dx = Math.abs(a.getX(i) - c.x);
      if (dx > .05 || Math.abs(a.getY(i) - c.y) > .09) continue;
      const z = a.getZ(i);
      if (z > frontZ - .0015) edgeAtFront = Math.max(edgeAtFront, dx);
      edgeAny = Math.max(edgeAny, dx);
    }
    assert.ok(edgeAny > .022 && edgeAny < .031, 'the slit is ~.5 m wide inside the wall');
    assert.ok(edgeAtFront < edgeAny - .004,
      'the front arris is inset by a rounded bevel instead of a knife edge');
    const crest = part(model.root, 'c03-qibla-scalloped-parapet-crest');
    const cp = positions(crest);
    let peak = -Infinity;
    for (let i = 0; i < cp.count; i++) {
      if (Math.abs(cp.getX(i) + 2.34) < .02) peak = Math.max(peak, cp.getY(i));
    }
    // The nominal crest high point is 1.264; the beveled lip rises ~6 mm above it.
    assert.ok(peak > 1.267 && peak < 1.282, 'crest arris is rolled, not a sharp cut');
    let crestZCovers = { min: Infinity, max: -Infinity };
    for (let i = 0; i < cp.count; i++) {
      if (Math.abs(cp.getX(i) + 2.34) < .02 && cp.getY(i) > peak - .004) {
        crestZCovers.min = Math.min(crestZCovers.min, cp.getZ(i));
        crestZCovers.max = Math.max(crestZCovers.max, cp.getZ(i));
      }
    }
    assert.ok(crestZCovers.max - crestZCovers.min > .09, 'the crest still has a real mud thickness');
  } finally {
    model.dispose();
  }
});

test('fresh mud repair smears follow the wall batter and clear every vent and slit', () => {
  const model = open();
  try {
    const repair = part(model.root, 'c13-east-qibla-fresh-mud-repairs');
    const a = positions(repair);
    const voidBoxes = [
      ...boxesOf(part(model.root, 'c03-qibla-top-vent-voids')),
      ...boxesOf(part(model.root, 'c03-qibla-lower-slit-voids')),
      ...boxesOf(part(model.root, 'c03-qibla-upper-slit-voids')),
    ];
    // Cluster the batch into individual smears by gaps in x (the 12 patches sit
    // in separate wall bays), then check each against the actual openings.
    const indices = Array.from({ length: a.count }, (_, i) => i).sort((i, j) => a.getX(i) - a.getX(j));
    const clusters: number[][] = [];
    let lastX = -Infinity;
    for (const index of indices) {
      if (!clusters.length || a.getX(index) - lastX > .02) clusters.push([]);
      clusters[clusters.length - 1].push(index);
      lastX = a.getX(index);
    }
    assert.ok(clusters.length >= 10, `expected multiple distinct repair smears, got ${clusters.length}`);
    for (const cluster of clusters) {
      const xs = cluster.map((i) => a.getX(i));
      const ys = cluster.map((i) => a.getY(i));
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      for (const box of voidBoxes) {
        const overlap = box.min.x < maxX && box.max.x > minX && box.min.y < maxY && box.max.y > minY;
        assert.ok(!overlap, 'a mud smear covers a qibla opening');
      }
      for (const index of cluster) {
        const y = a.getY(index);
        const wallFront = QIBLA - (y - PLATFORM) * .079 - .006;
        assert.ok(a.getZ(index) > wallFront + .0001, 'repair is not sunk behind the wall face');
        assert.ok(a.getZ(index) < wallFront + .02, 'repair is a thin mud smear, not a floating slab');
      }
    }
    const mat = repair.material as THREE.MeshStandardMaterial;
    assert.ok(mat.roughness > .9, 'fresh mud is still matte banco, not glossy trim');
    assert.ok(mat.color.getHexString() !== (part(model.root, 'c03-1m-east-wall-with-vents').material as THREE.MeshStandardMaterial).color.getHexString(),
      'repair reads as a distinct lighter plaster layer');

    const towerRepair = part(model.root, 'c13-tower-fresh-mud-repairs');
    const tp = positions(towerRepair);
    assert.ok(tp.count > 1000, 'the towers also carry fresh mud smears');
    for (const { x: center, height } of TOWER_HEIGHTS) {
      const shoulder = height - .41;
      const slope = .08 / (shoulder - PLATFORM);
      let left = 0, right = 0;
      for (let i = 0; i < tp.count; i++) {
        const x = tp.getX(i);
        if (Math.abs(x - center) > .3) continue;
        const y = tp.getY(i);
        const face = TOWER_Z + .365 - (y - PLATFORM) * slope;
        assert.ok(tp.getZ(i) > face + .0001 && tp.getZ(i) < face + .02,
          'tower smear follows the batter instead of floating');
        if (x < center) left++; else right++;
      }
      assert.ok(left > 50 && right > 50, `tower ${center} has smears on both sides of the door`);
    }
  } finally {
    model.dispose();
  }
});
