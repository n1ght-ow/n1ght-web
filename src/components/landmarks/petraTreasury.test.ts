import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Petra exposes four vestibule treads, seven portal treads and the threshold cavity', () => {
  const model = buildArchitectureModel('petra-treasury');
  try {
    model.root.updateMatrixWorld(true);
    const treads = model.root.getObjectByName('petra-treasury:c03-four-vestibule-and-seven-portal-treads');
    assert.ok(treads);
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const at = (x: number, z: number) => {
      ray.set(new THREE.Vector3(x / 6.5, .55, z / 6.5), down);
      return ray.intersectObject(treads, false)[0];
    };
    for (let i = 0; i < 4; i++) {
      const hit = at(0, 1.45 - .31 * i);
      assert.ok(hit && Math.abs(hit.point.y * 6.5 - (.18 + .24 * (i + 1))) < 1e-5);
    }
    for (let i = 0; i < 7; i++) {
      const hit = at(0, -3.21 - .38 * i);
      assert.ok(hit && Math.abs(hit.point.y * 6.5 - (1.05 + .253 * (i + 1))) < 1e-5);
    }
    assert.equal(at(0, -6.13), undefined);
    const edge = at(.18, -6.13);
    assert.ok(edge && Math.abs(edge.point.y * 6.5 - 2.83) < 1e-5);
    ray.set(new THREE.Vector3(0, .55, -6.13 / 6.5), down);
    const cavity = ray.intersectObject(model.root, true)[0];
    assert.ok(cavity && cavity.point.y * 6.5 < 2.59);
  } finally {
    model.dispose();
  }
});

test('Petra keeps stratified cliff ledges, a broken upper pediment and six lower shafts', () => {
  const model = buildArchitectureModel('petra-treasury');
  try {
    model.root.updateMatrixWorld(true);
    const ledges = model.root.getObjectByName('petra-treasury:c01-stratified-sandstone-ledges');
    const fissures = model.root.getObjectByName('petra-treasury:c01-deep-weathering-fissures');
    const pediments = model.root.getObjectByName('petra-treasury:c07-broken-pediment-wings');
    const shafts = model.root.getObjectByName('petra-treasury:c02-six-lower-shafts');
    const dioscuri = model.root.getObjectByName('petra-treasury:c05-dioscuri-horse-and-rider-reliefs');
    const cliff = model.root.getObjectByName('petra-treasury:c01-continuous-cliff-and-side-cuts');
    assert.ok(ledges && fissures && pediments && shafts && dioscuri && cliff);
    assert.ok(ledges instanceof THREE.Mesh && ledges.geometry.getAttribute('position').count > 500);
    assert.ok(fissures instanceof THREE.Mesh && fissures.geometry.getAttribute('position').count > 500);
    assert.ok(pediments instanceof THREE.Mesh && pediments.geometry.getAttribute('position').count > 1500);
    assert.ok(shafts instanceof THREE.Mesh && shafts.geometry.getAttribute('position').count > 3000);
    assert.ok(dioscuri instanceof THREE.Mesh && dioscuri.geometry.getAttribute('position').count > 1000);
    const cliffBounds = new THREE.Box3().setFromObject(cliff);
    const pedimentBounds = new THREE.Box3().setFromObject(pediments);
    assert.ok(cliffBounds.max.y > pedimentBounds.max.y + 1.0);
    assert.ok((cliffBounds.max.x - cliffBounds.min.x) * 6.5 > 45);
  } finally {
    model.dispose();
  }
});

test('Petra carves the orders into a solid wall instead of leaving them in front of the cliff', () => {
  const model = buildArchitectureModel('petra-treasury');
  try {
    model.root.updateMatrixWorld(true);
    const lowerWall = model.root.getObjectByName('petra-treasury:c03-carved-continuous-lower-wall');
    const upperWall = model.root.getObjectByName('petra-treasury:c03-carved-continuous-upper-wall');
    const shafts = model.root.getObjectByName('petra-treasury:c02-six-lower-shafts');
    assert.ok(lowerWall instanceof THREE.Mesh);
    assert.ok(upperWall instanceof THREE.Mesh);
    assert.ok(shafts instanceof THREE.Mesh);

    const wallBounds = new THREE.Box3().setFromObject(lowerWall);
    const shaftBounds = new THREE.Box3().setFromObject(shafts);
    assert.ok(wallBounds.max.z < shaftBounds.max.z - .05,
      'the lower order must project in front of a continuous solid backing');
    assert.ok(wallBounds.max.y > 2.1 && wallBounds.min.y < .10);
    assert.ok(upperWall.geometry.getAttribute('position').count >= 30);
    assert.ok(new THREE.Box3().setFromObject(upperWall).max.y > 4.7);

    const ray = new THREE.Raycaster(
      new THREE.Vector3(.75, .75, 1.2),
      new THREE.Vector3(0, 0, -1),
      0,
      8,
    );
    const hit = ray.intersectObject(model.root, true)[0];
    assert.equal(hit?.object.name, 'petra-treasury:c03-carved-continuous-lower-wall',
      'a sight line between columns should terminate on rock, not pass through the facade');

    const pocks = model.root.getObjectByName('petra-treasury:c08-five-urn-pockmarks');
    assert.ok(pocks instanceof THREE.Mesh);
    assert.ok(pocks.geometry.getAttribute('position').count >= 5 * 3 * 8 * 3);
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// Phase-2 fidelity tests (round 20261225-b08-r01). Every measurement uses the
// built model's transformed geometry (the builder works at 1 unit = 6.5 m).
// ---------------------------------------------------------------------------

const U = 6.5;
type PetraModel = ReturnType<typeof buildArchitectureModel>;
type PetraIsland = {
  pts: THREE.Vector3[];
  min: THREE.Vector3;
  max: THREE.Vector3;
  cx: number;
  cy: number;
  cz: number;
};

function petraModel() {
  const model = buildArchitectureModel('petra-treasury');
  model.root.updateMatrixWorld(true);
  return model;
}

function petraMesh(model: PetraModel, name: string): THREE.Mesh {
  const object = model.root.getObjectByName('petra-treasury:' + name);
  assert.ok(object instanceof THREE.Mesh, 'missing mesh ' + name);
  return object;
}

function petraIslands(mesh: THREE.Mesh): PetraIsland[] {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const index = geometry.index;
  const n = position.count;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const union = (a: number, b: number) => {
    a = find(a);
    b = find(b);
    if (a !== b) parent[a] = b;
  };
  const byPosition = new Map<string, number>();
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(position, i);
    const key = `${Math.round(p.x * 1e5)},${Math.round(p.y * 1e5)},${Math.round(p.z * 1e5)}`;
    const old = byPosition.get(key);
    if (old === undefined) byPosition.set(key, i);
    else union(i, old);
  }
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      union(index.getX(i), index.getX(i + 1));
      union(index.getX(i), index.getX(i + 2));
    }
  } else {
    for (let i = 0; i < n; i += 3) {
      union(i, i + 1);
      union(i, i + 2);
    }
  }
  const groups = new Map<number, PetraIsland>();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(U);
    const key = find(i);
    let group = groups.get(key);
    if (!group) {
      group = { pts: [], min: p.clone(), max: p.clone(), cx: 0, cy: 0, cz: 0 };
      groups.set(key, group);
    }
    group.pts.push(p.clone());
    group.min.min(p);
    group.max.max(p);
  }
  for (const group of groups.values()) {
    group.cx = (group.min.x + group.max.x) / 2;
    group.cy = (group.min.y + group.max.y) / 2;
    group.cz = (group.min.z + group.max.z) / 2;
  }
  return [...groups.values()];
}

function petraClusters(values: number[], gap: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  let start = 0;
  for (let i = 1; i <= sorted.length; i++) {
    if (i === sorted.length || sorted[i] - sorted[i - 1] > gap) {
      let sum = 0;
      for (let j = start; j < i; j++) sum += sorted[j];
      out.push(sum / (i - start));
      start = i;
    }
  }
  return out;
}

test('Petra scaffold sockets: 59 left and 30 right in one vertical column per side (89 total)', () => {
  const model = petraModel();
  try {
    const isl = petraIslands(petraMesh(model, 'c01-scaffold-socket-grids-both-sides'));
    assert.equal(isl.length, 89);
    const left = isl.filter((i) => i.cx < 0);
    const right = isl.filter((i) => i.cx > 0);
    assert.equal(left.length, 59);
    assert.equal(right.length, 30);
    for (const side of [left, right]) {
      assert.equal(new Set(side.map((i) => i.cy.toFixed(2))).size, side.length,
        'one socket per distinct height on a side: a single vertical column, not three columns');
      assert.ok(new Set(side.map((i) => i.cx.toFixed(2))).size > 10,
        'the single column follows a curved line rather than a constant x');
    }
  } finally {
    model.dispose();
  }
});

test('Petra scaffold sockets start 12 m above the floor, one curved column per side, with 15–40 cm spacing and lateral stagger', () => {
  const model = petraModel();
  try {
    const isl = petraIslands(petraMesh(model, 'c01-scaffold-socket-grids-both-sides'));
    for (const [sign, count, pitchMax, staggerMax] of [[-1, 59, .35, .30], [1, 30, .40, .35]] as const) {
      const side = isl.filter((i) => (sign < 0 ? i.cx < 0 : i.cx > 0)).sort((a, b) => a.cy - b.cy);
      assert.equal(side.length, count);
      assert.ok(Math.abs(side[0].min.y - 12) < .02, 'the lowest socket starts 12 m above the floor');
      let turns = 0;
      for (let i = 1; i < side.length; i++) {
        const dy = side[i].cy - side[i - 1].cy;
        const dx = Math.abs(side[i].cx - side[i - 1].cx);
        assert.ok(dy >= .15 - .004 && dy <= pitchMax + .004,
          `vertical spacing ${dy.toFixed(3)} m at socket ${i} on sign ${sign}`);
        assert.ok(dx >= .20 - .004 && dx <= staggerMax + .004,
          `lateral stagger ${dx.toFixed(3)} m at socket ${i} on sign ${sign}`);
        if (i >= 2) {
          const prev = side[i - 1].cx - side[i - 2].cx;
          const cur = side[i].cx - side[i - 1].cx;
          if (prev * cur < 0) turns++;
        }
      }
      assert.ok(turns >= 2, 'the slot column curves: the lateral direction reverses more than once');
    }
  } finally {
    model.dispose();
  }
});

test('Petra scaffold sockets are tapered wedge slots: 15–40 cm tall, side-specific widths and bottom depths, zero depth at the top', () => {
  const model = petraModel();
  try {
    const isl = petraIslands(petraMesh(model, 'c01-scaffold-socket-grids-both-sides'));
    for (const socket of isl) {
      const left = socket.cx < 0;
      const h = socket.max.y - socket.min.y;
      const w = socket.max.x - socket.min.x;
      const depth = socket.max.z - socket.min.z;
      assert.ok(h >= .15 - .003 && h <= .40 + .003, `socket height ${h.toFixed(3)} m`);
      if (left) assert.ok(w >= .20 - .003 && w <= .40 + .003, `left socket width ${w.toFixed(3)} m`);
      else assert.ok(w >= .15 - .003 && w <= .35 + .003, `right socket width ${w.toFixed(3)} m`);
      if (left) assert.ok(depth >= .08 - .003 && depth <= .20 + .003, `left bottom depth ${depth.toFixed(3)} m`);
      else assert.ok(depth >= .09 - .003 && depth <= .14 + .003, `right bottom depth ${depth.toFixed(3)} m`);
      const top = socket.pts.filter((p) => p.y > socket.max.y - .005);
      const bottom = socket.pts.filter((p) => p.y < socket.min.y + .005);
      const topSpread = Math.max(...top.map((p) => p.z)) - Math.min(...top.map((p) => p.z));
      const topZ = Math.max(...top.map((p) => p.z));
      const bottomZ = Math.min(...bottom.map((p) => p.z));
      assert.ok(topSpread < .01, 'zero depth at the socket top');
      assert.ok(topZ - bottomZ > .04, 'the wedge is deeper at the bottom than at the top');
      assert.ok(Math.abs((topZ - bottomZ) - depth) < .01, 'the bottom edge reaches the full measured depth');
    }
  } finally {
    model.dispose();
  }
});

test('Petra lower shafts taper straight from 1.40 m at the foot to 1.30 m at the neck, without entasis', () => {
  const model = petraModel();
  try {
    const shafts = petraIslands(petraMesh(model, 'c02-six-lower-shafts'));
    assert.equal(shafts.length, 6);
    for (const shaft of shafts) {
      const radius = (test: (y: number) => boolean) =>
        Math.max(...shaft.pts.filter((p) => test(p.y)).map((p) => Math.abs(p.x - shaft.cx)));
      const dFoot = 2 * radius((y) => y <= shaft.min.y + 1.2);
      const dNeck = 2 * radius((y) => y >= shaft.max.y - 1.2);
      const midY = (shaft.min.y + shaft.max.y) / 2;
      const dMid = 2 * radius((y) => Math.abs(y - midY) < .8);
      assert.ok(Math.abs(dFoot - 1.40) <= .03, `shaft foot diameter ${dFoot.toFixed(3)} m`);
      assert.ok(Math.abs(dNeck - 1.30) <= .03, `shaft neck diameter ${dNeck.toFixed(3)} m`);
      assert.ok(Math.abs(dMid - 1.35) <= .02, 'the shaft tapers linearly (no entasis)');
    }
  } finally {
    model.dispose();
  }
});

test('Petra lower columns are 12.65 m high from the foot and the lower order reaches 15.52 m at the cornice', () => {
  const model = petraModel();
  try {
    const trim = petraIslands(petraMesh(model, 'c02-lower-bases-capitals-and-abaci'));
    const foot = Math.min(...trim.map((i) => i.min.y));
    const columnTop = Math.max(...trim.map((i) => i.max.y));
    assert.ok(Math.abs(columnTop - foot - 12.65) < .06,
      `lower column height ${(columnTop - foot).toFixed(2)} m from foot to abacus`);
    const crown = petraIslands(petraMesh(model, 'c06-lower-entablature-dentils-and-pediment'));
    const wide = crown.filter((i) => i.max.x - i.min.x > 20 && i.min.y > 13 && i.max.y < 17.6);
    assert.ok(wide.length >= 6, 'the lower entablature keeps its continuous horizontal courses');
    const corniceTop = Math.max(...wide.map((i) => i.max.y));
    assert.ok(Math.abs(corniceTop - foot - 15.52) < .10,
      `lower order from the column foot to the cornice ${(corniceTop - foot).toFixed(2)} m`);
  } finally {
    model.dispose();
  }
});

test('Petra lower capitals are 1.40 m tall, equal to the shaft base diameter', () => {
  const model = petraModel();
  try {
    const trimTop = Math.max(...petraIslands(petraMesh(model, 'c02-lower-bases-capitals-and-abaci')).map((i) => i.max.y));
    const shaftTop = Math.max(...petraIslands(petraMesh(model, 'c02-six-lower-shafts')).map((i) => i.max.y));
    assert.ok(Math.abs(trimTop - shaftTop - 1.40) < .05,
      `capital height from shaft top to abacus top ${(trimTop - shaftTop).toFixed(2)} m`);
  } finally {
    model.dispose();
  }
});

test('Petra lower columns have two-torus bases without square plinths and upper columns use one torus plus astragal', () => {
  const model = petraModel();
  try {
    const lower = petraIslands(petraMesh(model, 'c02-lower-bases-capitals-and-abaci'));
    const upper = petraIslands(petraMesh(model, 'c08-upper-bases-capitals-and-abaci'));
    assert.equal(lower.length, 18, 'six lower columns x (one base, one capital, one abacus) with no square plinth');
    assert.equal(upper.length, 30, 'ten upper columns x (one base, one capital, one abacus) with no square plinth');
    const lowerBases = lower.filter((part) => part.min.y < 1.05);
    assert.equal(lowerBases.length, 6, 'six lower base lathes');
    for (const base of lowerBases) {
      const ys = [...new Set(base.pts.map((p) => Number(p.y.toFixed(3))))].sort((a, b) => a - b);
      const radii = ys.map((y) => Math.max(...base.pts
        .filter((p) => Math.abs(p.y - y) < 1e-3)
        .map((p) => Math.hypot(p.x - base.cx, p.z - base.cz))));
      const peaks: number[] = [];
      for (let i = 1; i < radii.length - 1; i++) {
        if (radii[i] > radii[i - 1] + 1e-6 && radii[i] > radii[i + 1] + 1e-6) peaks.push(i);
      }
      assert.equal(peaks.length, 2,
        `lower base must show two convex tori, got ${peaks.length} interior peaks (${radii.map((r) => r.toFixed(3)).join(', ')})`);
      assert.ok(ys.length >= 7, 'the lower base lathe has enough rings for two tori');
      const valley = Math.min(...radii.slice(peaks[0] + 1, peaks[1]));
      assert.ok(valley < radii[peaks[0]] - .04 && valley < radii[peaks[1]] - .04,
        'a waist scotia separates the lower and upper tori');
      assert.ok(ys[peaks[1]] - ys[peaks[0]] > .08, 'the second torus sits above the waist');
      assert.ok(Math.abs(ys[0] - 1.02) < .02 && Math.abs(ys[ys.length - 1] - 1.293) < .02,
        'the base foot/top heights are unchanged');
    }
    const upperBases = upper.filter((part) => part.min.y < 20.7);
    assert.equal(upperBases.length, 10, 'ten upper bases');
    for (const base of upperBases) {
      const ys = [...new Set(base.pts.map((p) => Number(p.y.toFixed(3))))].sort((a, b) => a - b);
      assert.equal(ys.length, 5, 'the upper base keeps its one-torus + astragal five-ring profile');
    }
  } finally {
    model.dispose();
  }
});

test('Petra main portal opening is 4.05 m wide below, 3.85 m above and 7.95 m high', () => {
  const model = petraModel();
  try {
    const wall = petraMesh(model, 'c03-carved-continuous-lower-wall');
    const ray = new THREE.Raycaster();
    const front = new THREE.Vector3(0, 0, -1);
    const gapAt = (y: number) => {
      let lo = NaN;
      let hi = NaN;
      for (let x = -4; x <= 4; x += .004) {
        ray.set(new THREE.Vector3(x / U, y / U, 1.5), front);
        if (!ray.intersectObject(wall, false)[0]) {
          if (Number.isNaN(lo)) lo = x;
          hi = x;
        }
      }
      return Number.isNaN(lo) ? 0 : hi - lo;
    };
    const low = gapAt(3);
    const high = gapAt(10);
    assert.ok(Math.abs(low - 4.05) < .06, `portal width near the sill ${low.toFixed(2)} m`);
    assert.ok(Math.abs(high - 3.85) < .06, `portal width near the lintel ${high.toFixed(2)} m`);
    assert.ok(high < low - .10, 'the portal narrows from below to above');
    assert.equal(gapAt(10.6), 0, 'the opening stops below 10.5 m');
    let loY = NaN;
    let hiY = NaN;
    for (let y = 2; y < 12; y += .004) {
      ray.set(new THREE.Vector3(0, y / U, 1.5), front);
      if (!ray.intersectObject(wall, false)[0]) {
        if (Number.isNaN(loY)) loY = y;
        hiY = y;
      }
    }
    assert.ok(Math.abs(loY - 2.55) < .03, `portal sill ${loY.toFixed(2)} m`);
    assert.ok(Math.abs((hiY - loY) - 7.95) < .06, `portal height ${(hiY - loY).toFixed(2)} m`);
  } finally {
    model.dispose();
  }
});

test('Petra lower frieze carries seven canthari-and-winged-panther repeats', () => {
  const model = petraModel();
  try {
    const isl = petraIslands(petraMesh(model, 'c06-lower-frieze-seven-repeats'));
    assert.ok(isl.length >= 7);
    const centers = petraClusters(isl.map((i) => i.cx), 1.3);
    assert.equal(centers.length, 7, 'seven repeated frieze units across the 24.9 m lower frieze');
    const expected = Array.from({ length: 7 }, (_, k) => -12.45 + 24.9 * (k + .5) / 7);
    for (let k = 0; k < 7; k++) {
      assert.ok(Math.abs(centers[k] - expected[k]) < .5, `frieze repeat ${k + 1} centre`);
    }
  } finally {
    model.dispose();
  }
});

test('Petra attic band carries a single row of 32 rosettes', () => {
  const model = petraModel();
  try {
    const rosettes = petraIslands(petraMesh(model, 'c06-attic-rosettes-thirty-two'));
    assert.equal(rosettes.length, 32);
    const xs = rosettes.map((i) => i.cx).sort((a, b) => a - b);
    for (let k = 0; k < 32; k++) {
      const expected = -12.45 + 24.9 * (k + .5) / 32;
      assert.ok(Math.abs(xs[k] - expected) < .02, `rosette ${k + 1} position`);
      if (k > 0) assert.ok(Math.abs((xs[k] - xs[k - 1]) - 24.9 / 32) < .01, 'even single-row spacing');
    }
    for (const i of rosettes) {
      assert.ok(i.cy > 19.5 && i.cy < 20.2, 'rosettes sit in the attic band, not the upper frieze (y=30)');
    }
  } finally {
    model.dispose();
  }
});

test('Petra lower entablature rises 2.87 m from the column tops to the cornice', () => {
  const model = petraModel();
  try {
    const trimTop = Math.max(...petraIslands(petraMesh(model, 'c02-lower-bases-capitals-and-abaci')).map((i) => i.max.y));
    const crown = petraIslands(petraMesh(model, 'c06-lower-entablature-dentils-and-pediment'));
    const wide = crown.filter((i) => i.max.x - i.min.x > 20 && i.min.y > 13 && i.max.y < 17.6);
    const corniceTop = Math.max(...wide.map((i) => i.max.y));
    assert.ok(Math.abs(corniceTop - trimTop - 2.87) < .10,
      `lower entablature height ${(corniceTop - trimTop).toFixed(2)} m`);
  } finally {
    model.dispose();
  }
});

test('Petra upper order has four wing Amazons, two in each side pavilion', () => {
  const model = petraModel();
  try {
    const centers = petraClusters(
      petraIslands(petraMesh(model, 'c07-upper-amazon-reliefs')).map((i) => i.cx), .8);
    assert.equal(centers.length, 4, 'four wing Amazon groups (two per side pavilion)');
    assert.equal(centers.filter((x) => x < 0).length, 2);
    assert.equal(centers.filter((x) => x > 0).length, 2);
  } finally {
    model.dispose();
  }
});

test('Petra upper order has eight figure pedestals plus the separate Isis pedestal', () => {
  const model = petraModel();
  try {
    const wing = petraClusters(petraIslands(petraMesh(model, 'c07-upper-amazon-pedestals')).map((i) => i.cx), .8);
    const nike = petraClusters(petraIslands(petraMesh(model, 'c07-upper-nike-pedestals')).map((i) => i.cx), .8);
    const side = petraClusters(
      petraIslands(petraMesh(model, 'c08-tholos-side-amazon-pedestals')).map((i) => i.cx), .8);
    assert.equal(wing.length, 4);
    assert.equal(nike.length, 2);
    assert.equal(side.length, 2);
    assert.equal(wing.length + nike.length + side.length, 8, '4 wing Amazon + 2 Nike + 2 tholos-side Amazon pedestals');
    assert.ok(petraMesh(model, 'c08-tholos-isis-pedestal').geometry, 'the Isis pedestal stays separate from the eight');
  } finally {
    model.dispose();
  }
});

test('Petra tholos has one Amazon on each side of the central Isis', () => {
  const model = petraModel();
  try {
    const isl = petraIslands(petraMesh(model, 'c08-tholos-side-amazons'));
    const centers = petraClusters(isl.map((i) => i.cx), .8);
    assert.equal(centers.length, 2);
    assert.ok(centers[0] < 0 && centers[1] > 0, 'one Amazon on each side of Isis');
    assert.ok(Math.abs(centers[0]) < 3 && Math.abs(centers[1]) < 3, 'they flank the central tholos niche');
  } finally {
    model.dispose();
  }
});

test('Petra tholos drum is 4.70 m in diameter, not 6.3–6.68 m', () => {
  const model = petraModel();
  try {
    const mesh = petraMesh(model, 'c01-upper-mass-cut-from-the-cliff');
    const ray = new THREE.Raycaster();
    for (const y of [20.4, 25, 30.2]) {
      for (const ang of [-45, -20, 0, 20, 45]) {
        const a = ang * Math.PI / 180;
        ray.set(new THREE.Vector3(Math.sin(a) * 6 / U, y / U, (-2.04 + Math.cos(a) * 6) / U),
          new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)));
        const hit = ray.intersectObject(mesh, false)[0];
        assert.ok(hit, `drum ray at y=${y}, angle=${ang}`);
        const point = hit.point.clone().multiplyScalar(U);
        const radius = Math.hypot(point.x, point.z + 2.04);
        assert.ok(Math.abs(radius - 2.35) < .05,
          `drum radius at y=${y}, angle=${ang}: ${radius.toFixed(3)} m (diameter ${(2 * radius).toFixed(2)} m)`);
      }
    }
  } finally {
    model.dispose();
  }
});

test('Petra upper-order shafts taper straight from 1.10 m to 1.00 m', () => {
  const model = petraModel();
  try {
    const trim = petraIslands(petraMesh(model, 'c08-upper-bases-capitals-and-abaci'));
    const sorted = [...trim].sort((a, b) => a.cx - b.cx);
    const groups: PetraIsland[][] = [];
    for (const item of sorted) {
      const last = groups[groups.length - 1];
      if (!last || item.cx - last[last.length - 1].cx > .4) groups.push([item]);
      else last.push(item);
    }
    const axes = groups.map((group) => {
      const minX = Math.min(...group.map((i) => i.min.x));
      const maxX = Math.max(...group.map((i) => i.max.x));
      const minZ = Math.min(...group.map((i) => i.min.z));
      const maxZ = Math.max(...group.map((i) => i.max.z));
      return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
    });
    assert.equal(axes.length, 10, 'ten upper-order shafts');
    const shafts = petraIslands(petraMesh(model, 'c08-engaged-tholos-and-wing-columns'));
    assert.equal(shafts.length, 10);
    for (const shaft of shafts) {
      let axis = axes[0];
      let best = Infinity;
      for (const a of axes) {
        const d = Math.hypot(a.x - shaft.cx, a.z - shaft.cz);
        if (d < best) { best = d; axis = a; }
      }
      const radius = (test: (y: number) => boolean) =>
        Math.max(...shaft.pts.filter((p) => test(p.y)).map((p) => Math.hypot(p.x - axis.x, p.z - axis.z)));
      const dFoot = 2 * radius((y) => y <= shaft.min.y + 1.2);
      const dNeck = 2 * radius((y) => y >= shaft.max.y - 1.2);
      const midY = (shaft.min.y + shaft.max.y) / 2;
      const dMid = 2 * radius((y) => Math.abs(y - midY) < .8);
      assert.ok(Math.abs(dFoot - 1.10) <= .03, `upper shaft foot diameter ${dFoot.toFixed(3)} m`);
      assert.ok(Math.abs(dNeck - 1.00) <= .03, `upper shaft neck diameter ${dNeck.toFixed(3)} m`);
      assert.ok(Math.abs(dMid - 1.05) <= .025, 'the upper shaft tapers linearly (no entasis)');
    }
  } finally {
    model.dispose();
  }
});

test('Petra urn pockmarks sit on the illustrative urn body (count and diameter remain deferred)', () => {
  const model = petraModel();
  try {
    const pocks = petraIslands(petraMesh(model, 'c08-five-urn-pockmarks'));
    assert.equal(pocks.length, 5, 'five illustrative pocks only; this is not a measured count');
    for (const pock of pocks) {
      assert.ok(pock.min.y > 35.27 && pock.max.y < 38.77,
        `pock y ${pock.min.y.toFixed(2)}..${pock.max.y.toFixed(2)} must lie on the urn body (35.27–38.77), not the capital`);
      assert.ok(pock.cx > -1 && pock.cx < 1 && pock.cz < -1 && pock.cz > -1.8,
        'pocks sit on the front of the urn, not inside the roof or the shaft above');
      const radial = Math.hypot(pock.cx, pock.cz + 2.04);
      const u = (pock.cy - 35.27) / 3.5;
      const urnProfile = (.56 + .53 * Math.sin(Math.PI * u) - .30 * u) * (2.68 / 3.48);
      assert.ok(Math.abs(radial - urnProfile) < .1,
        `pock centre radius ${radial.toFixed(3)} m should match the urn surface profile ${urnProfile.toFixed(3)} m`);
    }
  } finally {
    model.dispose();
  }
});
