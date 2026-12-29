import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * CCTV Headquarters — 2026-12-23 optimization-round guardrails.
 *
 * Evidence:
 * - Arup Journal 2/2005 p.8 (and 2/2008 p.49): the column-brace joint is made of
 *   "butterfly" plates threaded through the column flanges, welded to the braces
 *   and edge beam; 2-storey structural modules gain/lose braces locally.
 * - cctv-front.jpg / front-facade-zoom.png: the diamond field tightens at the
 *   concave inner corners below the overhang bend.
 * - Arup Journal 2/2008 p.47 + reverse-soffit-oculi.png: three 3 m circles are
 *   punched in the overhang deck, read as deep dark circular reveals, not pale
 *   flat discs. Arup also puts the glazing behind the structural diagrid.
 * - cctv-reverse.jpg / reverse-facade-zoom.png: the fine window mullions are
 *   recessed behind the dark diagonal structure.
 */
const P = 'cctv-headquarters:';
const U = 40;
type Built = ReturnType<typeof buildArchitectureModel>;

function getMesh(model: Built, name: string): THREE.Mesh {
  const found = model.root.getObjectByName(P + name);
  assert.ok(found instanceof THREE.Mesh, `missing mesh ${P}${name}`);
  return found as THREE.Mesh;
}

function boundsOf(mesh: THREE.Object3D) {
  return new THREE.Box3().setFromObject(mesh);
}

/** x/z extents (metres) and centre (u) of the bottom/top vertex band of a slanted glass shell. */
function endBandExtent(mesh: THREE.Mesh, which: 'bottom' | 'top') {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  let yRef = which === 'bottom' ? Infinity : -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    yRef = which === 'bottom' ? Math.min(yRef, y) : Math.max(yRef, y);
  }
  let xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getY(i) - yRef) > 0.002) continue;
    xmin = Math.min(xmin, pos.getX(i)); xmax = Math.max(xmax, pos.getX(i));
    zmin = Math.min(zmin, pos.getZ(i)); zmax = Math.max(zmax, pos.getZ(i));
  }
  return { wM: (xmax - xmin) * U, dM: (zmax - zmin) * U, cx: (xmin + xmax) / 2, cz: (zmin + zmax) / 2 };
}

/** Count merged 24-vertex box primitives which are horizontal (fine-grid storey transoms). */
function horizontalBoxCount(mesh: THREE.Mesh) {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  let n = 0;
  for (let start = 0; start < pos.count; start += 24) {
    let minY = Infinity, maxY = -Infinity;
    for (let k = 0; k < 24; k++) {
      const y = pos.getY(start + k);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    if (maxY - minY < 0.05) n++;
  }
  return n;
}

/** Edge lengths of one merged BoxGeometry block (24 vertices, six 4-vertex face loops). */
function boxEdgeLengths(pos: THREE.BufferAttribute, start: number) {
  const corners: number[][] = [];
  for (let i = 0; i < 24; i++) {
    const p = [pos.getX(start + i), pos.getY(start + i), pos.getZ(start + i)];
    if (!corners.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-5)) corners.push(p);
  }
  // Use the six 4-vertex face loops (BoxGeometry order) for real edge lengths.  The old
  // "three smallest pairwise distances" heuristic misclassified the acute 26-row diamonds:
  // a face diagonal can be shorter than the 0.034u plate edge, which made plates read 198.
  const edges: number[] = [];
  // BoxGeometry vertex order inside one face is [00, 10, 01, 11] -> boundary loop 0-1-3-2.
  const quad = [0, 1, 3, 2];
  for (let face = 0; face < 6; face++) {
    for (let k = 0; k < 4; k++) {
      const i = start + face * 4 + quad[k];
      const j = start + face * 4 + quad[(k + 1) % 4];
      const d = Math.hypot(pos.getX(i) - pos.getX(j), pos.getY(i) - pos.getY(j), pos.getZ(i) - pos.getZ(j));
      if (!edges.some((v) => Math.abs(v - d) < 1e-4)) edges.push(d);
    }
  }
  edges.sort((a, b) => a - b);
  return { corners: corners.length, distinct: edges };
}

function centroidCountInCorner(
  diagrid: THREE.Mesh,
  glass: THREE.Mesh,
  region: 'inner-t1' | 'outer-t1' | 'inner-t2' | 'outer-t2',
) {
  const gb = boundsOf(glass);
  const y0 = gb.min.y;
  const y1 = gb.max.y;
  const h = y1 - y0;
  // the mid band between the two global dense zones (0.42–0.62 of the tower height)
  const lo = y0 + h * 0.42;
  const hi = y0 + h * 0.62;
  const pos = diagrid.geometry.getAttribute('position') as THREE.BufferAttribute;
  const index = diagrid.geometry.index;
  assert.ok(index, 'diagrid is expected to remain an indexed merged mesh');
  let n = 0;
  for (let i = 0; i < index.count; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 3; k++) {
      const vi = index.getX(i + k);
      x += pos.getX(vi); y += pos.getY(vi); z += pos.getZ(vi);
    }
    x /= 3; y /= 3; z /= 3;
    if (y < lo || y > hi) continue;
    const fx = (x - gb.min.x) / (gb.max.x - gb.min.x);
    const fz = (z - gb.min.z) / (gb.max.z - gb.min.z);
    const inner = region.startsWith('inner');
    const tower1 = region.endsWith('t1');
    // Tower 1 bends into the loop at (min x, max z); tower 2 at (max x, min z).
    const inInnerCorner = tower1 ? fx < 0.35 && fz > 0.65 : fx > 0.65 && fz < 0.35;
    const inOuterCorner = tower1 ? fx > 0.65 && fz < 0.35 : fx < 0.35 && fz > 0.65;
    if (inner ? inInnerCorner : inOuterCorner) n++;
  }
  return n;
}

/** Outward offset of every vertex of a tower-1 +Z facade mesh from the leaning glass plane. */
function frontFaceOffsets(mesh: THREE.Mesh, glass: THREE.Mesh) {
  const gb = boundsOf(glass);
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const offsets: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const f = (y - gb.min.y) / (gb.max.y - gb.min.y);
    if (f < 0.15 || f > 0.9) continue;
    // +Z facade of tower 1: z = -0.6025 at the 0.10 deck (43 m base depth), z = 0.02 at the 234 m roof.
    const expected = THREE.MathUtils.lerp(-0.6025, 0.02, f);
    const off = pos.getZ(i) - expected;
    if (off > -0.02 && off < 0.05) offsets.push(off);
  }
  offsets.sort((a, b) => b - a);
  return offsets;
}

test('CCTV diagrid junctions are thin butterfly plates, one at every crossing', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    for (const [name, nodes] of [
      ['c03-tower1-diagrid', 312],
      ['c04-tower2-diagrid', 264],
    ] as const) {
      const mesh = getMesh(model, name);
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      assert.equal(pos.count % 24, 0, 'diagrid batch should be made of merged box primitives');
      let plates = 0;
      let cubes = 0;
      for (let start = 0; start < pos.count; start += 24) {
        const { corners, distinct } = boxEdgeLengths(pos, start);
        if (corners !== 8) continue;
        const lo = distinct[0];
        const hi = distinct[distinct.length - 1];
        if (distinct.length <= 3 && Math.abs(hi - 0.034) < 0.002 && Math.abs(lo - 0.005) < 0.001) plates++;
        if (distinct.length === 1 && Math.abs(hi - 0.022) < 0.001) cubes++;
      }
      assert.equal(plates, nodes, `${name}: one 1.4 m rhombic plate per diagonal crossing`);
      assert.equal(cubes, 0, `${name}: the old 0.9 m cube gussets must be gone`);
      assert.equal(mesh.userData.diagridNodes, nodes);
      assert.ok(Number(mesh.userData.nodePlateDiagonalM) === 1.4, 'plate diagonal should be documented as 1.4 m');
      assert.ok(Number(mesh.userData.nodePlateThicknessM) <= 0.25, 'plate should be thin (about 0.2 m), not a cube');
    }
  } finally {
    model.dispose();
  }
});

test('CCTV diagrid tightens at the concave inner corner below the overhang bend', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const t1diagrid = getMesh(model, 'c03-tower1-diagrid');
    const t1glass = getMesh(model, 'c03-tower1-leaning-234m');
    const t2diagrid = getMesh(model, 'c04-tower2-diagrid');
    const t2glass = getMesh(model, 'c04-tower2-leaning-210m');
    const t1Inner = centroidCountInCorner(t1diagrid, t1glass, 'inner-t1');
    const t1Outer = centroidCountInCorner(t1diagrid, t1glass, 'outer-t1');
    const t2Inner = centroidCountInCorner(t2diagrid, t2glass, 'inner-t2');
    const t2Outer = centroidCountInCorner(t2diagrid, t2glass, 'outer-t2');
    assert.ok(t1Inner > t1Outer * 1.6, `tower 1 inner corner should be denser than its outer corner (${t1Inner} vs ${t1Outer} triangles)`);
    assert.ok(t2Inner > t2Outer * 1.6, `tower 2 inner corner should be denser than its outer corner (${t2Inner} vs ${t2Outer} triangles)`);
    assert.ok(t1Inner > 250 && t2Inner > 250, 'both inner corners should carry the added sub-triangulation');

    // The local densification sits below the pre-existing crown band: same band is
    // clearly denser at the inner corner than the untouched outer one.
    const denseCells = (mesh: THREE.Mesh) => Number(mesh.userData.denseCells);
    assert.ok(denseCells(t1diagrid) > 200, 'tower 1 denseCells should include the added corner cells beyond the old v-band');
    assert.ok(denseCells(t2diagrid) > 160, 'tower 2 denseCells should include the added corner cells beyond the old v-band');
  } finally {
    model.dispose();
  }
});

test('CCTV viewing oculi gain deep steel collars and dark reflective glass', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const rims = getMesh(model, 'c07-cantilever-oculus-rims');
    const rb = boundsOf(rims);
    assert.ok(Math.abs(rb.min.y * U - 160.5) < 0.5, `collar should hang to about 160.5 m, got ${(rb.min.y * U).toFixed(2)} m`);
    assert.ok(Math.abs(rb.min.y - (4.05 - 0.038)) < 1e-4, 'collar depth should be 0.038 u = 1.5 m below the 162 m deck');
    assert.equal(rims.userData.rimCount, 3);
    assert.ok(Number(rims.userData.collarDepthM) > 1.2, 'collar depth is recorded in metres');
    assert.ok(Number(rims.userData.collarOuterDiameterM) > 4.2, 'collar outer diameter should enclose the 3 m opening');

    const centres: Array<[number, number]> = [[-0.92, -0.84], [-0.58, -0.84], [-0.92, -0.50]];
    const up = new THREE.Vector3(0, 1, 0);
    for (const [index, [cx, cz]] of centres.entries()) {
      const oculus = getMesh(model, `c07-cantilever-viewing-oculus-${index + 1}`);
      // A vertical ray through the glazed platform centre reaches the glass disc
      // (the truss lattice is cut clear around it) just below the 162 m deck.
      const glassRay = new THREE.Raycaster(new THREE.Vector3(cx, 3.7, cz), up);
      const glassHit = glassRay.intersectObject(model.root, true)[0];
      assert.ok(glassHit?.object === oculus, 'glazing stays visible inside the curb');
      assert.ok(Math.abs(glassHit.point.y - (4.05 - 0.032)) < 1e-3, 'glass disc stays just below the 162 m deck');
      // Four azimuths on the curb ring all reach the steel collar, 1.5 m below the deck.
      // Intersect the rim mesh itself because the truss bars hang lower elsewhere.
      for (const [dx, dz] of [[0.0505, 0], [-0.0505, 0], [0, 0.0505], [0, -0.0505]] as const) {
        const rc = new THREE.Raycaster(new THREE.Vector3(cx + dx, 3.7, cz + dz), up);
        const hit = rc.intersectObject(rims, false)[0];
        assert.ok(hit, 'collar ring emits geometry at every one of the four azimuths');
        assert.ok(Math.abs(hit.point.y - (4.05 - 0.038)) < 1e-3, 'collar bottom should read 1.5 m below the deck');
      }
    }

    const oculusMat = getMesh(model, 'c07-cantilever-viewing-oculus-1').material as THREE.MeshStandardMaterial;
    const curtain = getMesh(model, 'c03-tower1-leaning-234m').material as THREE.MeshStandardMaterial;
    const lum = (c: THREE.Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
    assert.ok(lum(oculusMat.color) < lum(curtain.color), 'deck oculi should read as dark reflective glass, darker than the curtain wall');
    assert.ok(oculusMat.roughness < 0.2 && oculusMat.metalness > 0.3, 'oculi keep the glossy low-E viewing-glass character');
  } finally {
    model.dispose();
  }
});

test('CCTV fine window mullions sit recessed behind the dark structural diagrid', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const glass = getMesh(model, 'c03-tower1-leaning-234m');
    const fineGrid = getMesh(model, 'c03-tower1-glazing-grid');
    const diagrid = getMesh(model, 'c03-tower1-diagrid');
    const fine = frontFaceOffsets(fineGrid, glass);
    const structural = frontFaceOffsets(diagrid, glass);
    assert.ok(fine.length > 1000 && structural.length > 1000, 'sample the +Z facade geometry');
    assert.ok(fine[0] < 0.011, `fine glazing grid should stay nearly flush (max ${fine[0].toFixed(4)} u)`);
    assert.ok(fine[0] < 0.0125, 'fine grid should not protrude past the front face of the 0.013 u diagonal bars');
    assert.ok(fine[0] < structural[0] - 0.005, `structural diagrid must stand proud of the window grid (${structural[0].toFixed(4)} vs ${fine[0].toFixed(4)})`);
    assert.ok(fine[Math.floor(fine.length * 0.5)] < 0.003, 'most of the window grid hugs the glass rather than floating in front');
  } finally {
    model.dispose();
  }
});


test('CCTV tower 1 carries the 52-storey band count of the 2007 owner report', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const grid = getMesh(model, 'c03-tower1-glazing-grid');
    assert.equal(grid.userData.storeys, 52);
    const gb = boundsOf(grid);
    const floorHeight = ((gb.max.y - gb.min.y) * U) / 52;
    assert.ok(Math.abs(floorHeight - 4.425) < 0.03, `tower 1 glazing bands should read 4.425 m each, got ${floorHeight.toFixed(3)} m`);
    // The band count is in the merged boxes themselves: four faces, one transom per storey boundary.
    assert.equal(horizontalBoxCount(grid), 4 * (52 - 1), 'tower 1 glazing grid must carry 204 horizontal storey transoms (51 per face)');
    assert.equal(grid.userData.baysPerColumn, 6);
  } finally {
    model.dispose();
  }
});

test('CCTV tower 2 tops out at 194 m while the overhang keeps its 162-210 m cell', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const t2 = boundsOf(getMesh(model, 'c04-tower2-leaning-210m'));
    const overhang = boundsOf(getMesh(model, 'c05-cantilever-overhang-loop'));
    assert.ok(Math.abs(t2.max.y * U - 194) < 1, `tower 2 roof should be 194 m, got ${(t2.max.y * U).toFixed(2)} m`);
    assert.ok(Math.abs(overhang.min.y * U - 162) < 0.5, 'overhang soffit should stay at 162 m');
    assert.ok(Math.abs(overhang.max.y * U - 210) < 0.5, 'overhang top must stay at 210 m (do not drag it down to 194)');
    const overlap = t2.clone().intersect(overhang);
    assert.ok(!overlap.isEmpty(), 'tower 2 and the overhang must still overlap to close the loop');
    assert.ok((overlap.max.y - overlap.min.y) * U > 30, `tower 2 / overhang overlap should be 32 m, got ${((overlap.max.y - overlap.min.y) * U).toFixed(1)} m`);
    const up = new THREE.Raycaster(new THREE.Vector3(0.1, 2.6, 0.45), new THREE.Vector3(0, 1, 0));
    assert.equal(up.intersectObject(model.root, true).length, 0, 'the 162-210 m loop void stays open');
  } finally {
    model.dispose();
  }
});

test('CCTV tower 1 base plan is the published 58 x 43 m rectangle', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const glass = getMesh(model, 'c03-tower1-leaning-234m');
    const base = endBandExtent(glass, 'bottom');
    assert.ok(Math.abs(base.wM - 58) < 0.5, `tower 1 base X extent should be 58 m, got ${base.wM.toFixed(2)} m`);
    assert.ok(Math.abs(base.dM - 43) < 0.5, `tower 1 base Z extent should be 43 m, got ${base.dM.toFixed(2)} m`);
    assert.ok(Math.abs(base.cx - 1.22) < 0.02 && Math.abs(base.cz + 1.14) < 0.02, 'tower 1 base centre must stay at (1.22, -1.14)');
    const top = endBandExtent(glass, 'top');
    assert.ok(Math.abs(top.wM - 47.2) < 0.5 && Math.abs(top.dM - 46.4) < 0.5, 'the unadjudicated tower 1 top footprint stays 47.2 x 46.4 m');
  } finally {
    model.dispose();
  }
});

test('CCTV tower 2 base plan is the published 50 x 43 m rectangle', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const glass = getMesh(model, 'c04-tower2-leaning-210m');
    const base = endBandExtent(glass, 'bottom');
    assert.ok(Math.abs(base.wM - 50) < 0.5, `tower 2 base X extent should be 50 m, got ${base.wM.toFixed(2)} m`);
    assert.ok(Math.abs(base.dM - 43) < 0.5, `tower 2 base Z extent should be 43 m, got ${base.dM.toFixed(2)} m`);
    assert.ok(Math.abs(base.cx + 1.22) < 0.02 && Math.abs(base.cz - 1.14) < 0.02, 'tower 2 base centre must stay at (-1.22, 1.14)');
    const top = endBandExtent(glass, 'top');
    assert.ok(Math.abs(top.wM - 44) < 0.5 && Math.abs(top.dM - 44.8) < 0.5, 'the unadjudicated tower 2 top footprint stays 44 x 44.8 m');
  } finally {
    model.dispose();
  }
});

test('CCTV tower 1 diagrid rows use the two-storey module (26 rows)', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const mesh = getMesh(model, 'c03-tower1-diagrid');
    assert.equal(mesh.userData.diagridRows, 26);
    assert.equal(mesh.userData.diagridColumns, 3);
    assert.equal(mesh.userData.diagridCells, 312);
    assert.equal(mesh.userData.diagridNodes, 312);
    assert.equal(mesh.userData.denseCells, 202);
    const g = mesh.geometry;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    assert.ok(tris > 20000, `26-row tower 1 diagrid should carry ~22k triangles, got ${tris}`);
  } finally {
    model.dispose();
  }
});

test('CCTV tower 2 diagrid rows use the two-storey module (22 rows)', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const mesh = getMesh(model, 'c04-tower2-diagrid');
    assert.equal(mesh.userData.diagridRows, 22);
    assert.equal(mesh.userData.diagridColumns, 3);
    assert.equal(mesh.userData.diagridCells, 264);
    assert.equal(mesh.userData.diagridNodes, 264);
    assert.equal(mesh.userData.denseCells, 166);
    const g = mesh.geometry;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    assert.ok(tris > 18000, `22-row tower 2 diagrid should carry ~18.7k triangles, got ${tris}`);
  } finally {
    model.dispose();
  }
});
