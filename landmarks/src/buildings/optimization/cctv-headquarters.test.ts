import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * CCTV Headquarters — structural & detail guardrails (updated for v2 rebuild).
 *
 * Evidence:
 * - Arup Journal 2/2005 p.8 & 2/2008 p.47–49: thin butterfly gusset plates at diagrid crossings;
 *   three 3 m circular viewing oculi punched in the 162 m overhang soffit with deep steel collars;
 *   fine window mullions recessed behind the proud structural diagrid.
 * - Real photos ref01–ref14: continuous 6° square frustum coplanar across podium, towers, and overhang;
 *   single planar sloped roof (234 m Tower 1 peak -> ~221 m cantilever tip -> 194 m Tower 2 peak);
 *   3-tier stress-adaptive diamond diagrid (dense at cantilever roots/inner knees/base, sparse at tip).
 */
const P = 'cctv-headquarters:';
const U = 40;
const R0 = 2.0;
const LEAN = Math.tan((6 * Math.PI) / 180);

type Built = ReturnType<typeof buildArchitectureModel>;

function getMesh(model: Built, name: string): THREE.Mesh {
  const found = model.root.getObjectByName(P + name);
  assert.ok(found instanceof THREE.Mesh, `missing mesh ${P}${name}`);
  return found as THREE.Mesh;
}

function boundsOf(mesh: THREE.Object3D) {
  return new THREE.Box3().setFromObject(mesh);
}

/** Edge lengths of one merged BoxGeometry block (24 vertices, six 4-vertex face loops). */
function boxEdgeLengths(pos: THREE.BufferAttribute, start: number) {
  const corners: number[][] = [];
  for (let i = 0; i < 24; i++) {
    const p = [pos.getX(start + i), pos.getY(start + i), pos.getZ(start + i)];
    if (!corners.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-5)) corners.push(p);
  }
  const edges: number[] = [];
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

/** Outward normal offset of vertices on Tower 1's +X outer 6° frustum face from x = frustumR(y). */
function outerXFaceOffsets(mesh: THREE.Mesh) {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const offsets: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 1.3 || y > 5.4) continue;
    const expectedX = R0 - LEAN * (y - 0.1);
    const off = pos.getX(i) - expectedX;
    if (off > -0.025 && off < 0.05) offsets.push(off);
  }
  offsets.sort((a, b) => b - a);
  return offsets;
}

test('CCTV diagrid junctions are thin butterfly plates, never chunky cubes', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    for (const name of ['c03-tower1-diagrid', 'c04-tower2-diagrid'] as const) {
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
      assert.equal(plates, Number(mesh.userData.diagridNodes), `${name}: butterfly plate count matches recorded diagridNodes`);
      assert.ok(plates >= 80, `${name}: should carry thin rhombic plates at active crossings, got ${plates}`);
      assert.equal(cubes, 0, `${name}: old 0.9 m cube gussets must be gone`);
      assert.equal(Number(mesh.userData.nodePlateDiagonalM), 1.4, 'plate diagonal should be documented as 1.4 m');
      assert.ok(Number(mesh.userData.nodePlateThicknessM) <= 0.25, 'plate should be thin (about 0.2 m), not a cube');
    }
  } finally {
    model.dispose();
  }
});

test('CCTV stress-adaptive diagrid tightens at cantilever roots and inner knees vs outer low-stress tip', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const overDiagrid = getMesh(model, 'c06-dense-cantilever-diagrid');
    const pos = overDiagrid.geometry.getAttribute('position') as THREE.BufferAttribute;
    const index = overDiagrid.geometry.index;
    assert.ok(index, 'overhang diagrid must be an indexed mesh');

    // Compare triangle density near cantilever roots (x > -0.35 or z > -0.35) vs outer free tip (x < -1.05 && z < -1.05 && y > 4.9)
    let rootTris = 0;
    let tipTris = 0;
    for (let i = 0; i < index.count; i += 3) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        const vi = index.getX(i + k);
        x += pos.getX(vi); y += pos.getY(vi); z += pos.getZ(vi);
      }
      x /= 3; y /= 3; z /= 3;
      if ((x > -0.35 || z > -0.35) && y < 5.2) rootTris++;
      if (x < -1.05 && z < -1.05 && y > 4.9) tipTris++;
    }
    assert.ok(rootTris > tipTris * 2, `cantilever root stress bands should be far denser than free outer tip (${rootTris} vs ${tipTris} tris)`);
  } finally {
    model.dispose();
  }
});

test('CCTV viewing oculi carry 1.5 m deep steel collars and unobstructed dark reflective viewing glass', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const rims = getMesh(model, 'c07-cantilever-oculus-rims');
    const rb = boundsOf(rims);
    assert.ok(Math.abs(rb.min.y * U - 160.5) < 0.5, `collar should hang to ~160.5 m, got ${(rb.min.y * U).toFixed(2)} m`);
    assert.ok(Math.abs(rb.min.y - (4.05 - 0.038)) < 1e-4, 'collar depth should be 0.038 u = 1.5 m below the 162 m deck');
    assert.equal(rims.userData.rimCount, 3);
    assert.ok(Number(rims.userData.collarDepthM) > 1.2, 'collar depth is recorded in metres');
    assert.ok(Number(rims.userData.collarOuterDiameterM) > 4.2, 'collar outer diameter encloses the 3 m opening');

    const up = new THREE.Vector3(0, 1, 0);
    for (let index = 0; index < 3; index++) {
      const oculus = getMesh(model, `c07-cantilever-viewing-oculus-${index + 1}`);
      const c = boundsOf(oculus).getCenter(new THREE.Vector3());
      const glassRay = new THREE.Raycaster(new THREE.Vector3(c.x, 3.7, c.z), up);
      const glassHit = glassRay.intersectObject(model.root, true)[0];
      assert.ok(glassHit?.object === oculus, `oculus ${index + 1} glazing stays unobstructed inside collar`);
      assert.ok(Math.abs(glassHit.point.y - (4.05 - 0.036)) < 0.01, 'glass disc stays recessed inside the collar');
      for (const [dx, dz] of [[0.0505, 0], [-0.0505, 0], [0, 0.0505], [0, -0.0505]] as const) {
        const rc = new THREE.Raycaster(new THREE.Vector3(c.x + dx, 3.7, c.z + dz), up);
        const hit = rc.intersectObject(rims, false)[0];
        assert.ok(hit, `oculus ${index + 1} collar emits geometry at all four azimuths`);
        assert.ok(Math.abs(hit.point.y - (4.05 - 0.038)) < 1e-3, 'collar bottom reads 1.5 m below deck');
      }
    }

    const oculusMat = getMesh(model, 'c07-cantilever-viewing-oculus-1').material as THREE.MeshStandardMaterial;
    const curtain = getMesh(model, 'c03-tower1-leaning-234m').material as THREE.MeshStandardMaterial;
    const lum = (c: THREE.Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
    assert.ok(lum(oculusMat.color) < lum(curtain.color), 'deck oculi read darker than curtain wall glazing');
    assert.ok(oculusMat.roughness < 0.2 && oculusMat.metalness > 0.3, 'oculi keep glossy low-E viewing glass PBR');
  } finally {
    model.dispose();
  }
});

test('CCTV fine window mullions sit recessed behind the proud dark structural diagrid', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    model.root.updateMatrixWorld(true);
    const fineGrid = getMesh(model, 'c03-tower1-glazing-grid');
    const diagrid = getMesh(model, 'c03-tower1-diagrid');
    const fine = outerXFaceOffsets(fineGrid);
    const structural = outerXFaceOffsets(diagrid);
    assert.ok(fine.length > 500 && structural.length > 500, 'sample the +X 6° frustum facade geometry');
    assert.ok(fine[0] < 0.011, `fine glazing grid stays nearly flush (max ${fine[0].toFixed(4)} u)`);
    assert.ok(fine[0] < structural[0] - 0.005, `structural diagrid stands proud of window grid (${structural[0].toFixed(4)} vs ${fine[0].toFixed(4)})`);
    assert.ok(fine[Math.floor(fine.length * 0.5)] < 0.004, 'median window mullion hugs the glass surface');
  } finally {
    model.dispose();
  }
});

test('CCTV continuous sloped roof lies on a single planar surface from 234 m to 194 m', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    const roof = getMesh(model, 'c08-continuous-sloped-roof');
    const pos = roof.geometry.getAttribute('position') as THREE.BufferAttribute;
    assert.ok(pos.count >= 6, 'sloped roof carries L-polygon vertices');

    // Fit plane through the first 3 non-collinear vertices and verify all roof vertices lie on it
    const p0 = new THREE.Vector3(pos.getX(0), pos.getY(0), pos.getZ(0));
    const p1 = new THREE.Vector3(pos.getX(1), pos.getY(1), pos.getZ(1));
    const p2 = new THREE.Vector3(pos.getX(2), pos.getY(2), pos.getZ(2));
    const n = new THREE.Vector3().subVectors(p1, p0).cross(new THREE.Vector3().subVectors(p2, p0)).normalize();
    let maxDev = 0;
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
      maxDev = Math.max(maxDev, Math.abs(p.sub(p0).dot(n)));
    }
    assert.ok(maxDev < 0.015, `all roof deck vertices must share a single continuous plane (max deviation ${maxDev.toFixed(4)} u)`);
  } finally {
    model.dispose();
  }
});

test('CCTV model has zero degenerate triangles and zero non-finite vertices across all 33 parts', () => {
  const model = buildArchitectureModel('cctv-headquarters');
  try {
    let meshCount = 0;
    let degen = 0;
    let nonFinite = 0;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    model.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshCount++;
      const geo = obj.geometry;
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) {
          nonFinite++;
        }
      }
      const idx = geo.index;
      const triCount = idx ? idx.count / 3 : pos.count / 3;
      for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        a.fromBufferAttribute(pos, i0);
        b.fromBufferAttribute(pos, i1);
        c.fromBufferAttribute(pos, i2);
        e1.subVectors(b, a);
        e2.subVectors(c, a);
        if (e1.cross(e2).lengthSq() < 1e-12) degen++;
      }
    });
    assert.ok(meshCount >= 20 && meshCount <= 60, `healthy part count, got ${meshCount}`);
    assert.equal(nonFinite, 0, 'zero non-finite vertices');
    assert.equal(degen, 0, 'zero degenerate triangles');
  } finally {
    model.dispose();
  }
});
