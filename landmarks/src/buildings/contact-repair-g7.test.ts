import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from './architectureBuilders';

/**
 * 2026-12-28 contact-repair g7 regression.
 *
 * These tests only inspect assembled world-space geometry. They deliberately use
 * triangle-to-triangle clearance, not metadata or builder constants: a repaired part
 * must physically touch its support (or intersect it) after construction.
 */
type Vec3 = [number, number, number];
type Tri = {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  min: Vec3;
  max: Vec3;
};
type Island = {
  tris: Tri[];
  min: Vec3;
  max: Vec3;
};

const PREFIX = {
  giza: 'giza-pyramid:',
  chrysler: 'chrysler-building:',
  needle: 'space-needle:',
  water: 'fallingwater:',
  independence: 'independence-hall:',
} as const;
// Only triangles inside this expanded AABB are tested. It is larger than every
// old clearance asserted below; a repaired contact is inside it.
const CULL = 0.02;

function withModel(
  id: Parameters<typeof buildArchitectureModel>[0],
  run: (model: BuiltArchitecture, toleranceU: number, meshes: Map<string, THREE.Mesh>) => void,
) {
  const model = buildArchitectureModel(id);
  try {
    model.root.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    const toleranceU = Math.max(0.00025, size.y * 0.00025);
    const meshes = new Map<string, THREE.Mesh>();
    model.root.traverse((object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh) meshes.set(object.name, object);
    });
    run(model, toleranceU, meshes);
  } finally {
    model.dispose();
  }
}

function part(meshes: Map<string, THREE.Mesh>, name: string): THREE.Mesh {
  const mesh = meshes.get(name);
  assert.ok(mesh, `missing mesh ${name}`);
  return mesh;
}

function trianglesOf(meshes: THREE.Mesh[]): Tri[] {
  const out: Tri[] = [];
  const p = new THREE.Vector3();
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : pos.count;
    const world: Vec3[] = [];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      world.push([p.x, p.y, p.z]);
    }
    for (let i = 0; i < count; i += 3) {
      const a = world[index ? index.getX(i) : i];
      const b = world[index ? index.getX(i + 1) : i + 1];
      const c = world[index ? index.getX(i + 2) : i + 2];
      out.push({
        a, b, c,
        min: [Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.min(a[2], b[2], c[2])],
        max: [Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1]), Math.max(a[2], b[2], c[2])],
      });
    }
  }
  return out;
}

/** Split a merged mesh into world-space islands, merging duplicate seam vertices. */
function islandsOf(mesh: THREE.Mesh): Island[] {
  const pos = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getIndex();
  const count = index ? index.count : pos.count;
  const parent = new Int32Array(pos.count);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;
    union(a, b);
    union(a, c);
  }
  const q = new THREE.Vector3();
  const world: Vec3[] = [];
  const first = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    q.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    world.push([q.x, q.y, q.z]);
    const key = `${Math.round(q.x * 1e5)},${Math.round(q.y * 1e5)},${Math.round(q.z * 1e5)}`;
    const prior = first.get(key);
    if (prior === undefined) first.set(key, i);
    else union(i, prior);
  }
  const groups = new Map<number, Tri[]>();
  for (let i = 0; i < count; i += 3) {
    const a = world[index ? index.getX(i) : i];
    const b = world[index ? index.getX(i + 1) : i + 1];
    const c = world[index ? index.getX(i + 2) : i + 2];
    const key = find(index ? index.getX(i) : i);
    const tri: Tri = {
      a, b, c,
      min: [Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.min(a[2], b[2], c[2])],
      max: [Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1]), Math.max(a[2], b[2], c[2])],
    };
    const list = groups.get(key);
    if (list) list.push(tri);
    else groups.set(key, [tri]);
  }
  return [...groups.values()].map((tris) => {
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (const t of tris) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], t.min[k]);
      max[k] = Math.max(max[k], t.max[k]);
    }
    return { tris, min, max };
  });
}

function pointTriangleDistanceSq(
  px: number, py: number, pz: number,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
): number {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  let vx: number, vy: number, vz: number;
  if (d1 <= 0 && d2 <= 0) {
    vx = ax; vy = ay; vz = az;
  } else {
    const bpx = px - bx, bpy = py - by, bpz = pz - bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz;
    const d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) {
      vx = bx; vy = by; vz = bz;
    } else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const v = d1 / (d1 - d3);
        vx = ax + v * abx; vy = ay + v * aby; vz = az + v * abz;
      } else {
        const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
        const d5 = abx * cpx + aby * cpy + abz * cpz;
        const d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) {
          vx = cx; vy = cy; vz = cz;
        } else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) {
            const w = d2 / (d2 - d6);
            vx = ax + w * acx; vy = ay + w * acy; vz = az + w * acz;
          } else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
              const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
              vx = bx + w * (cx - bx); vy = by + w * (cy - by); vz = bz + w * (cz - bz);
            } else {
              const denom = 1 / (va + vb + vc);
              const v = vb * denom;
              const w = vc * denom;
              vx = ax + abx * v + acx * w;
              vy = ay + aby * v + acy * w;
              vz = az + abz * v + acz * w;
            }
          }
        }
      }
    }
  }
  const dx = px - vx, dy = py - vy, dz = pz - vz;
  return dx * dx + dy * dy + dz * dz;
}

function segmentSegmentDistanceSq(p1: Vec3, q1: Vec3, p2: Vec3, q2: Vec3): number {
  const d1x = q1[0] - p1[0], d1y = q1[1] - p1[1], d1z = q1[2] - p1[2];
  const d2x = q2[0] - p2[0], d2y = q2[1] - p2[1], d2z = q2[2] - p2[2];
  const rx = p1[0] - p2[0], ry = p1[1] - p2[1], rz = p1[2] - p2[2];
  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;
  let s: number, t: number;
  const EPS = 1e-15;
  if (a <= EPS && e <= EPS) return rx * rx + ry * ry + rz * rz;
  if (a <= EPS) {
    s = 0;
    t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) {
      t = 0;
      s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      s = denom > EPS ? Math.max(0, Math.min(1, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.max(0, Math.min(1, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.max(0, Math.min(1, (b - c) / a));
      }
    }
  }
  const c1x = p1[0] + d1x * s, c1y = p1[1] + d1y * s, c1z = p1[2] + d1z * s;
  const c2x = p2[0] + d2x * t, c2y = p2[1] + d2y * t, c2z = p2[2] + d2z * t;
  const dx = c1x - c2x, dy = c1y - c2y, dz = c1z - c2z;
  return dx * dx + dy * dy + dz * dz;
}

function segmentTriangleIntersect(p: Vec3, q: Vec3, a: Vec3, b: Vec3, c: Vec3): boolean {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2];
  const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
  const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-14) return false;
  const inv = 1 / det;
  const tx = p[0] - a[0], ty = p[1] - a[1], tz = p[2] - a[2];
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < 0 || u > 1) return false;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < 0 || u + v > 1) return false;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t >= 0 && t <= 1;
}

function triTriDistanceSq(t1: Tri, t2: Tri): number {
  const e1: Vec3[] = [t1.a, t1.b, t1.c];
  const e2: Vec3[] = [t2.a, t2.b, t2.c];
  for (let i = 0; i < 3; i++) {
    if (segmentTriangleIntersect(e1[i], e1[(i + 1) % 3], t2.a, t2.b, t2.c)) return 0;
    if (segmentTriangleIntersect(e2[i], e2[(i + 1) % 3], t1.a, t1.b, t1.c)) return 0;
  }
  let best = Infinity;
  for (const p of e1) {
    best = Math.min(best, pointTriangleDistanceSq(
      p[0], p[1], p[2],
      t2.a[0], t2.a[1], t2.a[2], t2.b[0], t2.b[1], t2.b[2], t2.c[0], t2.c[1], t2.c[2],
    ));
  }
  for (const p of e2) {
    best = Math.min(best, pointTriangleDistanceSq(
      p[0], p[1], p[2],
      t1.a[0], t1.a[1], t1.a[2], t1.b[0], t1.b[1], t1.b[2], t1.c[0], t1.c[1], t1.c[2],
    ));
  }
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      best = Math.min(best, segmentSegmentDistanceSq(
        e1[i], e1[(i + 1) % 3], e2[j], e2[(j + 1) % 3],
      ));
    }
  }
  return best;
}

function gapSq(aTris: Tri[], support: Tri[]): number {
  if (!aTris.length || !support.length) return Infinity;
  const amin: Vec3 = [Infinity, Infinity, Infinity];
  const amax: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const t of aTris) for (let k = 0; k < 3; k++) {
    amin[k] = Math.min(amin[k], t.min[k]);
    amax[k] = Math.max(amax[k], t.max[k]);
  }
  let best = Infinity;
  for (const b of support) {
    if (amax[0] + CULL < b.min[0] || b.max[0] + CULL < amin[0]
      || amax[1] + CULL < b.min[1] || b.max[1] + CULL < amin[1]
      || amax[2] + CULL < b.min[2] || b.max[2] + CULL < amin[2]) continue;
    for (const a of aTris) {
      if (a.max[0] + CULL < b.min[0] || b.max[0] + CULL < a.min[0]
        || a.max[1] + CULL < b.min[1] || b.max[1] + CULL < a.min[1]
        || a.max[2] + CULL < b.min[2] || b.max[2] + CULL < a.min[2]) continue;
      best = Math.min(best, triTriDistanceSq(a, b));
    }
  }
  return best;
}

function gapU(aTris: Tri[], support: Tri[]): number {
  return Math.sqrt(gapSq(aTris, support));
}

test('contact repair: giza-pyramid parts anchored', () => {
  withModel('giza-pyramid', (_model, tol, meshes) => {
    const shelfMeshes = [...meshes.values()].filter((m) => /^giza-pyramid:c02-face-\d-course-shelves$/.test(m.name));
    const stoneMeshes = [...meshes.values()].filter((m) => /^giza-pyramid:c02-face-\d-stone-\d$/.test(m.name));
    const core = part(meshes, `${PREFIX.giza}c02-stepped-core`);
    const coreTris = trianglesOf([core]);
    const stoneTris = [...trianglesOf(stoneMeshes), ...coreTris];
    const shelfGaps: number[] = [];
    for (const mesh of shelfMeshes) {
      for (const island of islandsOf(mesh)) shelfGaps.push(gapU(island.tris, stoneTris));
    }
    const badShelves = shelfGaps.filter((gap) => gap > tol);

    // The whole 7th course flanking the Al-Ma'mun breach must be backed by the core.
    const breachStones: number[] = [];
    for (const mesh of stoneMeshes.filter((m) => /^giza-pyramid:c02-face-0-stone-\d$/.test(m.name))) {
      for (const island of islandsOf(mesh)) {
        if (island.min[1] > 0.27 && island.min[1] < 0.28 && island.max[1] < 0.31 && island.max[2] > 2.8) {
          breachStones.push(gapU(island.tris, coreTris));
        }
      }
    }
    const badBreach = breachStones.filter((gap) => gap > tol);

    const summit = part(meshes, `${PREFIX.giza}c12-summit-platform-and-remnants`);
    const summitIslands = islandsOf(summit);
    const summitSupport = [...summitIslands.flatMap((island) => island.tris), ...stoneTris];
    const lonelySummit = summitIslands
      .map((island) => gapU(island.tris, summitSupport.filter((t) => !island.tris.includes(t))))
      .filter((gap) => gap > tol);

    const failures: string[] = [];
    if (badShelves.length) {
      failures.push(`${badShelves.length}/${shelfGaps.length} course-shelf islands detached (max ${Math.max(...badShelves).toFixed(6)}u)`);
    }
    if (badBreach.length) {
      failures.push(`${badBreach.length}/${breachStones.length} north breach-course stones lack core backing (min ${Math.min(...badBreach).toFixed(6)}u)`);
    }
    if (lonelySummit.length) {
      failures.push(`${lonelySummit.length} summit islands detached (max ${Math.max(...lonelySummit).toFixed(6)}u)`);
    }
    assert.equal(failures.length, 0, failures.join('; '));
  });
});

test('contact repair: chrysler-building parts anchored', () => {
  withModel('chrysler-building', (_model, tol, meshes) => {
    const failures: string[] = [];
    const capMesh = part(meshes, `${PREFIX.chrysler}c05-corner-radiator-cap-ornaments`);
    const capTris = trianglesOf([capMesh]);
    const capSupport = trianglesOf([
      part(meshes, `${PREFIX.chrysler}c05-31st-frieze-brick-field`),
      part(meshes, `${PREFIX.chrysler}c02-setback-cornice-ledges`),
      part(meshes, `${PREFIX.chrysler}c02-lower-setbacks-brick`),
    ]);
    const capCorners: Array<[number, number]> = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    const capGaps = capCorners.map(([sx, sz]) => gapU(
      capTris.filter((t) => Math.sign((t.min[0] + t.max[0]) / 2) === sx
        && Math.sign((t.min[2] + t.max[2]) / 2) === sz),
      capSupport,
    ));
    if (capGaps.some((gap) => gap > tol)) {
      failures.push(`radiator-cap corners detached (${capGaps.map((g) => g.toFixed(6)).join(',')}u)`);
    }

    const hubMesh = part(meshes, `${PREFIX.chrysler}c05-31st-frieze-polished-hubcaps`);
    const hubSupport = trianglesOf([
      part(meshes, `${PREFIX.chrysler}c05-31st-frieze-automobile-relief`),
      part(meshes, `${PREFIX.chrysler}c05-31st-frieze-brick-field`),
      part(meshes, `${PREFIX.chrysler}c02-lower-setbacks-brick`),
    ]);
    const hubGaps = islandsOf(hubMesh).map((island) => gapU(island.tris, hubSupport));
    const badHubs = hubGaps.filter((gap) => gap > tol);
    if (badHubs.length) {
      failures.push(`${badHubs.length}/16 hubcap islands detached (max ${Math.max(...badHubs).toFixed(6)}u)`);
    }

    const side = part(meshes, `${PREFIX.chrysler}c01-43rd-street-side-entrance`);
    const sideIslands = islandsOf(side);
    const sideSupport = [
      ...trianglesOf([part(meshes, `${PREFIX.chrysler}c01-granite-street-base`)]),
      ...sideIslands.flatMap((island) => island.tris),
    ];
    const badSide = sideIslands.map((island) => gapU(
      island.tris,
      sideSupport.filter((t) => !island.tris.includes(t)),
    )).filter((gap) => gap > tol);
    if (badSide.length) {
      failures.push(`${badSide.length} side-entrance island(s) detached (${badSide.map((g) => g.toFixed(6)).join(',')}u)`);
    }
    assert.equal(failures.length, 0, failures.join('; '));
  });
});

test('contact repair: space-needle parts anchored', () => {
  withModel('space-needle', (_model, tol, meshes) => {
    const failures: string[] = [];
    const halo = part(meshes, `${PREFIX.needle}c05-astronaut-white-halo-roof`);
    const haloSupport = trianglesOf([
      part(meshes, `${PREFIX.needle}c06-open-air-leaning-glass-barrier`),
      part(meshes, `${PREFIX.needle}c05-top-house-saucer-shell`),
    ]);
    const haloGap = gapU(trianglesOf([halo]), haloSupport);
    if (haloGap > tol) {
      failures.push(`halo roof detached from barrier/shell by ${haloGap.toFixed(6)}u`);
    }

    const spire = part(meshes, `${PREFIX.needle}c08-crown-antenna-spire`);
    const shell = part(meshes, `${PREFIX.needle}c05-top-house-saucer-shell`);
    const spireBottom = new THREE.Box3().setFromObject(spire).min.y;
    const shellTop = new THREE.Box3().setFromObject(shell).max.y;
    if (spireBottom - shellTop > tol) {
      failures.push(`antenna spire floats ${(spireBottom - shellTop).toFixed(6)}u above the crown cap`);
    }
    assert.equal(failures.length, 0, failures.join('; '));
  });
});

test('contact repair: fallingwater parts anchored', () => {
  withModel('fallingwater', (_model, tol, meshes) => {
    const loops = part(meshes, `${PREFIX.water}c05-hatch-stair-tread-end-loops`);
    const stair = part(meshes, `${PREFIX.water}c05-suspended-stream-hatch-stair`);
    const stairTris = trianglesOf([stair]);
    const loopIslands = islandsOf(loops);
    const loopGaps = loopIslands.map((island) => gapU(island.tris, stairTris));
    const bad = loopGaps.filter((gap) => gap > tol);
    assert.equal(
      bad.length,
      0,
      `${bad.length}/${loopIslands.length} hatch tread-end loops detached (max ${Math.max(...bad).toFixed(6)}u)`,
    );
  });
});

test('contact repair: independence-hall parts anchored', () => {
  withModel('independence-hall', (_model, tol, meshes) => {
    const failures: string[] = [];
    const belfry = part(meshes, `${PREFIX.independence}c06-octagonal-belfry-eight-arches`);
    const belfryIslands = islandsOf(belfry);
    const octagonalCap = belfryIslands.find((island) =>
      island.tris.length === 32 && island.min[1] > 3.6);
    assert.ok(octagonalCap, 'missing octagonal belfry cap island');
    const cupola = part(meshes, `${PREFIX.independence}c07-cupola-roof-and-spire`);
    const belfrySupport = [
      ...trianglesOf([cupola]),
      ...belfryIslands.filter((island) => island !== octagonalCap).flatMap((island) => island.tris),
    ];
    const belfryGap = gapU(octagonalCap.tris, belfrySupport);
    if (belfryGap > tol) {
      failures.push(`octagonal belfry cap detached by ${belfryGap.toFixed(6)}u`);
    }

    const dials = part(meshes, `${PREFIX.independence}c06-four-pale-clock-dials`);
    const dialTris = trianglesOf([dials]);
    const finial = part(meshes, `${PREFIX.independence}c07-gilded-weathervane-finial`);
    const finialIslands = islandsOf(finial);
    const wreathRings = finialIslands.filter((island) => island.tris.length >= 400 && island.max[1] < 3.3);
    const bezelDiscs = finialIslands.filter((island) => island.tris.length === 96 && island.max[1] < 3.3);
    assert.equal(wreathRings.length, 4, `expected 4 clock wreaths below y=3.3, found ${wreathRings.length}`);
    const wreathGaps = wreathRings.map((ring) =>
      gapU(ring.tris, [...dialTris, ...bezelDiscs.flatMap((disc) => disc.tris)]));
    const badWreaths = wreathGaps.filter((gap) => gap > tol);
    if (badWreaths.length) {
      failures.push(`${badWreaths.length}/4 clock wreaths detached (max ${Math.max(...badWreaths).toFixed(6)}u)`);
    }

    const numerals = part(meshes, `${PREFIX.independence}c06-clock-numerals-and-hands`);
    const numeralGaps = islandsOf(numerals).map((island) => gapU(island.tris, dialTris));
    const badNumerals = numeralGaps.filter((gap) => gap > tol);
    if (badNumerals.length) {
      failures.push(`${badNumerals.length}/${numeralGaps.length} clock markers/hands detached (max ${Math.max(...badNumerals).toFixed(6)}u)`);
    }
    assert.equal(failures.length, 0, failures.join('; '));
  });
});
