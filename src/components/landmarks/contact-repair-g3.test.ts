import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

/**
 * Contact repair round G3 (2026-12-28).
 *
 * These are geometry assertions, not metadata checks. They use world-space
 * triangles from buildArchitectureModel() and require the repaired details to
 * actually touch their structural support. CONTACT_TOL is deliberately much
 * tighter than the scanner tolerance (0.00025 * model height), so merely
 * shrinking a visible gap below the scanner threshold is not enough.
 */
const CONTACT_TOL = 0.0005;

type Vec3 = [number, number, number];
type Tri = { v: [Vec3, Vec3, Vec3]; min: Vec3; max: Vec3 };
type Island = { tris: Tri[]; min: Vec3; max: Vec3 };
type LandmarkId = Parameters<typeof buildArchitectureModel>[0];

function modelOf(id: LandmarkId) {
  const model = buildArchitectureModel(id);
  model.root.updateMatrixWorld(true);
  return model;
}

function meshMap(root: THREE.Object3D): Map<string, THREE.Mesh> {
  const meshes = new Map<string, THREE.Mesh>();
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.set(object.name, object);
  });
  return meshes;
}

function meshNamed(meshes: Map<string, THREE.Mesh>, name: string): THREE.Mesh {
  const mesh = meshes.get(name);
  assert.ok(mesh, `missing mesh ${name}`);
  return mesh!;
}

function triOf(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): Tri {
  const v: [Vec3, Vec3, Vec3] = [
    [a.x, a.y, a.z],
    [b.x, b.y, b.z],
    [c.x, c.y, c.z],
  ];
  return {
    v,
    min: [
      Math.min(v[0][0], v[1][0], v[2][0]),
      Math.min(v[0][1], v[1][1], v[2][1]),
      Math.min(v[0][2], v[1][2], v[2][2]),
    ],
    max: [
      Math.max(v[0][0], v[1][0], v[2][0]),
      Math.max(v[0][1], v[1][1], v[2][1]),
      Math.max(v[0][2], v[1][2], v[2][2]),
    ],
  };
}

function worldTriangles(mesh: THREE.Mesh): Tri[] {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const index = geometry.getIndex();
  const count = (index ? index.count : position.count) / 3;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const tris: Tri[] = [];
  for (let t = 0; t < count; t++) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(position, ia).applyMatrix4(mesh.matrixWorld);
    b.fromBufferAttribute(position, ib).applyMatrix4(mesh.matrixWorld);
    c.fromBufferAttribute(position, ic).applyMatrix4(mesh.matrixWorld);
    tris.push(triOf(a, b, c));
  }
  return tris;
}

function islandOf(tris: Tri[]): Island {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const tri of tris) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], tri.min[axis]);
      max[axis] = Math.max(max[axis], tri.max[axis]);
    }
  }
  return { tris, min, max };
}

/**
 * Splits a merged mesh into surface-connected islands by welding vertices at
 * the same world position, mirroring the scanner's island definition. Parts
 * that merely overlap without a shared vertex stay separate here; the contact
 * graph below still joins them by a measured triangle distance.
 */
function islandsOfMesh(mesh: THREE.Mesh): Island[] {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const index = geometry.getIndex();
  const vertexCount = position.count;
  const parent = new Int32Array(vertexCount);
  for (let i = 0; i < vertexCount; i++) parent[i] = i;
  const find = (input: number): number => {
    let x = input;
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
  const localTriCount = (index ? index.count : position.count) / 3;
  for (let i = 0; i < localTriCount; i++) {
    const a = index ? index.getX(i * 3) : i * 3;
    const b = index ? index.getX(i * 3 + 1) : i * 3 + 1;
    const c = index ? index.getX(i * 3 + 2) : i * 3 + 2;
    union(a, b);
    union(a, c);
  }

  const firstAt = new Map<string, number>();
  const p = new THREE.Vector3();
  for (let i = 0; i < vertexCount; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const key = `${Math.round(p.x * 1e5)},${Math.round(p.y * 1e5)},${Math.round(p.z * 1e5)}`;
    const previous = firstAt.get(key);
    if (previous === undefined) firstAt.set(key, i);
    else union(i, previous);
  }

  const groups = new Map<number, Tri[]>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < localTriCount; t++) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(position, ia).applyMatrix4(mesh.matrixWorld);
    b.fromBufferAttribute(position, ib).applyMatrix4(mesh.matrixWorld);
    c.fromBufferAttribute(position, ic).applyMatrix4(mesh.matrixWorld);
    const root = find(ia);
    const group = groups.get(root);
    if (group) group.push(triOf(a, b, c));
    else groups.set(root, [triOf(a, b, c)]);
  }
  return [...groups.values()].map(islandOf);
}

function bboxGapSq(minA: Vec3, maxA: Vec3, minB: Vec3, maxB: Vec3): number {
  const dx = Math.max(0, minA[0] - maxB[0], minB[0] - maxA[0]);
  const dy = Math.max(0, minA[1] - maxB[1], minB[1] - maxA[1]);
  const dz = Math.max(0, minA[2] - maxB[2], minB[2] - maxA[2]);
  return dx * dx + dy * dy + dz * dz;
}

const _tri = new THREE.Triangle();
const _pa = new THREE.Vector3();
const _pb = new THREE.Vector3();
const _pc = new THREE.Vector3();
const _point = new THREE.Vector3();
const _closest = new THREE.Vector3();

function pointTriangleDistanceSq(p: Vec3, a: Vec3, b: Vec3, c: Vec3): number {
  _pa.set(a[0], a[1], a[2]);
  _pb.set(b[0], b[1], b[2]);
  _pc.set(c[0], c[1], c[2]);
  _tri.set(_pa, _pb, _pc);
  _point.set(p[0], p[1], p[2]);
  _tri.closestPointToPoint(_point, _closest);
  return _point.distanceToSquared(_closest);
}

function segmentTriangleIntersect(
  p: Vec3,
  q: Vec3,
  a: Vec3,
  b: Vec3,
  c: Vec3,
): boolean {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const dz = q[2] - p[2];
  const e1x = b[0] - a[0];
  const e1y = b[1] - a[1];
  const e1z = b[2] - a[2];
  const e2x = c[0] - a[0];
  const e2y = c[1] - a[1];
  const e2z = c[2] - a[2];
  const px = dy * e2z - dz * e2y;
  const py = dz * e2x - dx * e2z;
  const pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-14) return false;
  const inv = 1 / det;
  const tx = p[0] - a[0];
  const ty = p[1] - a[1];
  const tz = p[2] - a[2];
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < 0 || u > 1) return false;
  const qx = ty * e1z - tz * e1y;
  const qy = tz * e1x - tx * e1z;
  const qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < 0 || u + v > 1) return false;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t >= 0 && t <= 1;
}

function triTriDistanceSq(t1: Tri, t2: Tri): number {
  for (let i = 0; i < 3; i++) {
    if (
      segmentTriangleIntersect(
        t1.v[i],
        t1.v[(i + 1) % 3],
        t2.v[0],
        t2.v[1],
        t2.v[2],
      )
    ) {
      return 0;
    }
    if (
      segmentTriangleIntersect(
        t2.v[i],
        t2.v[(i + 1) % 3],
        t1.v[0],
        t1.v[1],
        t1.v[2],
      )
    ) {
      return 0;
    }
  }
  let best = Infinity;
  for (const p of t1.v) {
    for (let corner = 0; corner < 3; corner++) {
      const tri = t2.v;
      best = Math.min(
        best,
        pointTriangleDistanceSq(
          p,
          tri[corner],
          tri[(corner + 1) % 3],
          tri[(corner + 2) % 3],
        ),
      );
    }
  }
  for (const p of t2.v) {
    for (let corner = 0; corner < 3; corner++) {
      const tri = t1.v;
      best = Math.min(
        best,
        pointTriangleDistanceSq(
          p,
          tri[corner],
          tri[(corner + 1) % 3],
          tri[(corner + 2) % 3],
        ),
      );
    }
  }
  return best;
}

/** Minimum surface distance between triangle sets; Infinity if all pairs exceed limit. */
function minDistance(a: Tri[], b: Tri[], limit = Infinity): number {
  const limitSq = limit === Infinity ? Infinity : limit * limit;
  let bestSq = Infinity;
  for (const one of a) {
    for (const two of b) {
      const bounds = bboxGapSq(one.min, one.max, two.min, two.max);
      if (bounds > limitSq || bounds >= bestSq) continue;
      const d2 = triTriDistanceSq(one, two);
      if (d2 < bestSq) {
        bestSq = d2;
        if (bestSq === 0) return 0;
      }
    }
  }
  return Math.sqrt(bestSq);
}

function minDistanceToGroups(a: Tri[], groups: Tri[][], limit = Infinity): number {
  let best = Infinity;
  for (const group of groups) {
    const bound = best < limit ? best : limit;
    const d = minDistance(a, group, bound);
    if (d < best) best = d;
    if (best === 0) break;
  }
  return best;
}

/**
 * Contact graph over islands: an edge exists when two islands actually touch
 * (surface distance <= tol). Returns which islands can reach any target island.
 */
function reachable(nodes: Island[], targets: Set<number>, tol = CONTACT_TOL): boolean[] {
  const n = nodes.length;
  const adjacency: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const bounds = bboxGapSq(nodes[i].min, nodes[i].max, nodes[j].min, nodes[j].max);
      if (bounds > tol * tol) continue;
      if (minDistance(nodes[i].tris, nodes[j].tris, tol) <= tol) {
        adjacency[i].push(j);
        adjacency[j].push(i);
      }
    }
  }
  const seen = new Array<boolean>(n).fill(false);
  const queue: number[] = [];
  for (const target of targets) {
    if (!seen[target]) {
      seen[target] = true;
      queue.push(target);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    for (const next of adjacency[queue[q]]) {
      if (!seen[next]) {
        seen[next] = true;
        queue.push(next);
      }
    }
  }
  return seen;
}

test('contact repair: sydney-opera parts anchored', (t) => {
  const model = modelOf('sydney-opera');
  t.after(() => model.dispose());
  const meshes = meshMap(model.root);
  for (const shell of ['concert-south-foyer', 'theatre-south-foyer', 'bennelong-south']) {
    const frameIslands = islandsOfMesh(meshNamed(meshes, `${shell}:entry-door-frames`));
    const glass = worldTriangles(meshNamed(meshes, `${shell}:glass`));
    const unseated = frameIslands.filter(
      (island) => minDistance(island.tris, glass, CONTACT_TOL) > CONTACT_TOL,
    );
    assert.equal(
      unseated.length,
      0,
      `${shell}: ${unseated.length}/${frameIslands.length} entry-door frames or pulls still float in front of the glazing by more than ${CONTACT_TOL} U`,
    );
  }
});

test('contact repair: brasilia-cathedral parts anchored', (t) => {
  const model = modelOf('brasilia-cathedral');
  t.after(() => model.dispose());
  const meshes = meshMap(model.root);
  const triangles = (name: string) => worldTriangles(meshNamed(meshes, name));

  const figures = triangles('brasilia-cathedral:c11-four-evangelist-bronze-masses');
  const plinths = triangles('brasilia-cathedral:c11-evangelist-plinths');
  assert.ok(
    minDistance(figures, plinths, CONTACT_TOL) <= CONTACT_TOL,
    'the four bronze Evangelists must stand on their plinths (not hover above them)',
  );

  const pillars = triangles('brasilia-cathedral:c02-sixteen-triangular-concrete-pillars');
  const roofRing = triangles('brasilia-cathedral:c08-top-oculus-rim-and-cover');
  const lancetMesh = meshNamed(meshes, 'brasilia-cathedral:c08-crown-lancet-glazing');
  const lancetIslands = islandsOfMesh(lancetMesh);
  const lintelMesh = meshNamed(meshes, 'brasilia-cathedral:c08-crown-lintels');
  const lintelIslands = islandsOfMesh(lintelMesh);
  const lintelTris = worldTriangles(lintelMesh);

  const floatingLintels = lintelIslands.filter(
    (island) =>
      minDistanceToGroups(island.tris, [pillars, lancetIslands.flatMap((part) => part.tris), roofRing], CONTACT_TOL) >
      CONTACT_TOL,
  );
  assert.equal(
    floatingLintels.length,
    0,
    `${floatingLintels.length}/${lintelIslands.length} crown lintels still hang clear of both uprights and the crown window`,
  );

  const floatingLancets = lancetIslands.filter(
    (island) =>
      minDistanceToGroups(island.tris, [pillars, roofRing, lintelTris], CONTACT_TOL) > CONTACT_TOL,
  );
  assert.equal(
    floatingLancets.length,
    0,
    `${floatingLancets.length}/${lancetIslands.length} crown lancet windows still have no contact with the pillars, roof ring or lintels`,
  );

  const bellIslands = islandsOfMesh(
    meshNamed(meshes, 'brasilia-cathedral:c09-four-bronze-bells-and-clappers'),
  );
  const hoodIslands = islandsOfMesh(
    meshNamed(meshes, 'brasilia-cathedral:c09-four-open-bell-hoods'),
  );
  const bellNodes = [...bellIslands, ...hoodIslands];
  const hoodTargets = new Set(hoodIslands.map((_, index) => bellIslands.length + index));
  const reached = reachable(bellNodes, hoodTargets);
  const looseBells = bellIslands.filter((_, index) => !reached[index]);
  assert.equal(
    looseBells.length,
    0,
    `${looseBells.length}/${bellIslands.length} bell, hanger or clapper islands are not connected to the bell hoods`,
  );
});

test('contact repair: burj-khalifa parts anchored', (t) => {
  const model = modelOf('burj-khalifa');
  t.after(() => model.dispose());
  const meshes = meshMap(model.root);
  const postMesh = meshNamed(
    meshes,
    'burj-khalifa:c07-podium-approaches-posts-and-sills',
  );
  const postIslands = islandsOfMesh(postMesh);
  const posts = postIslands.filter((island) => island.tris.length === 40);
  assert.equal(posts.length, 21, `expected 21 canopy posts, found ${posts.length}`);
  const canopy = worldTriangles(
    meshNamed(meshes, 'burj-khalifa:c07-three-entry-canopies-and-frames'),
  );
  const surrounds = worldTriangles(
    meshNamed(meshes, 'burj-khalifa:c07-entry-portal-stone-surrounds'),
  );
  const recesses = worldTriangles(
    meshNamed(meshes, 'burj-khalifa:c07-entry-portal-recesses'),
  );
  const floorAndPosts = postIslands.filter((island) => island.tris.length !== 40).map((island) => island.tris);
  const floating = posts.filter(
    (post) =>
      minDistanceToGroups(post.tris, [canopy, surrounds, recesses, ...floorAndPosts], CONTACT_TOL) >
      CONTACT_TOL,
  );
  assert.equal(
    floating.length,
    0,
    `${floating.length}/21 canopy posts stand outside the arched step and touch neither the step nor the canopy`,
  );
});

test('contact repair: shanghai-tower parts anchored', (t) => {
  const model = modelOf('shanghai-tower');
  t.after(() => model.dispose());
  const meshes = meshMap(model.root);
  const triangles = (name: string) => worldTriangles(meshNamed(meshes, name));

  const cowl = triangles('shanghai-tower:c02-podium-sweeping-metal-roof-cowl');
  const cowlSupports = [
    triangles('shanghai-tower:c01-podium-gold-sweeping-roof'),
    triangles('shanghai-tower:c01-podium-gold-sweeping-shell'),
    triangles('shanghai-tower:c01-podium-gold-panel-joints'),
    triangles('shanghai-tower:c01-podium-gold-crest-trim'),
    triangles('shanghai-tower:c02-podium-tower-roof-collar'),
  ];
  assert.ok(
    minDistanceToGroups(cowl, cowlSupports, CONTACT_TOL) <= CONTACT_TOL,
    'the 360-degree podium roof cowl must seat on or be bracketed to the gold podium roof/shell',
  );

  const coolingTower = triangles('shanghai-tower:c12-cooling-tower-l128');
  const roofCap = triangles('shanghai-tower:c08-crown-oblique-roof-cap');
  assert.ok(
    minDistance(coolingTower, roofCap, CONTACT_TOL) <= CONTACT_TOL,
    'the L128 cooling-tower ring must sit on the crown roof deck, not hover above it',
  );

  const turbineIslands = islandsOfMesh(
    meshNamed(meshes, 'shanghai-tower:c08-crown-270-wind-turbines'),
  );
  const bayIslands = islandsOfMesh(
    meshNamed(meshes, 'shanghai-tower:c08-crown-three-turbine-bays'),
  );
  const nodes = [...turbineIslands, ...bayIslands];
  const bayTargets = new Set(bayIslands.map((_, index) => turbineIslands.length + index));
  const reached = reachable(nodes, bayTargets);
  const floatingTurbines = turbineIslands.filter((_, index) => !reached[index]);
  assert.equal(
    floatingTurbines.length,
    0,
    `${floatingTurbines.length}/${turbineIslands.length} turbine islands are not connected to their turbine bays`,
  );
});

test('contact repair: guggenheim-museum parts anchored', (t) => {
  const model = modelOf('guggenheim-museum');
  t.after(() => model.dispose());
  const meshes = meshMap(model.root);

  const handrailIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-planter-bronze-handrails'),
  );
  const planterIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-curved-entrance-planters'),
  );
  const baseIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-base-drum-and-fifth-avenue-bridge'),
  );
  const handrailNodes = [...handrailIslands, ...planterIslands, ...baseIslands];
  const handrailTargets = new Set(
    [...planterIslands, ...baseIslands].map(
      (_, index) => handrailIslands.length + index,
    ),
  );
  const handrailReached = reachable(handrailNodes, handrailTargets);
  const looseHandrails = handrailIslands.filter((_, index) => !handrailReached[index]);
  assert.equal(
    looseHandrails.length,
    0,
    `${looseHandrails.length}/${handrailIslands.length} bronze planter-handrail islands float above their planters without posts or contact`,
  );

  const windowIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-base-drum-two-pane-windows'),
  );
  const frameIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-base-window-frames'),
  );
  const drumIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-base-drum-and-fifth-avenue-bridge'),
  );
  const windowNodes = [...windowIslands, ...frameIslands, ...drumIslands];
  const drumTargets = new Set(
    drumIslands.map((_, index) => windowIslands.length + frameIslands.length + index),
  );
  const windowReached = reachable(windowNodes, drumTargets);
  const looseWindows = [...windowIslands, ...frameIslands].filter(
    (_, index) => !windowReached[index],
  );
  assert.equal(
    looseWindows.length,
    0,
    `${looseWindows.length}/${windowIslands.length + frameIslands.length} base-drum window/frame islands are detached from the flared drum`,
  );

  const vestibuleFrames = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-entrance-vestibule-frames'),
  );
  const lobbyIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-lobby-entrance-glazing'),
  );
  const revolvingIslands = islandsOfMesh(
    meshNamed(meshes, 'guggenheim-museum:c02-lobby-entrance-glazing-revolving-door'),
  );
  const vestibuleNodes = [...vestibuleFrames, ...lobbyIslands, ...revolvingIslands];
  const glazingTargets = new Set(
    [...lobbyIslands, ...revolvingIslands].map(
      (_, index) => vestibuleFrames.length + index,
    ),
  );
  const vestibuleReached = reachable(vestibuleNodes, glazingTargets);
  const looseFrames = vestibuleFrames.filter((_, index) => !vestibuleReached[index]);
  assert.equal(
    looseFrames.length,
    0,
    `${looseFrames.length}/${vestibuleFrames.length} entrance-frame or door-pull islands float in front of the lobby glazing`,
  );
});

test('contact repair: one-world-trade-center parts anchored', (t) => {
  const model = modelOf('one-world-trade-center');
  t.after(() => model.dispose());
  const meshes = meshMap(model.root);
  const triangles = (name: string) => worldTriangles(meshNamed(meshes, name));

  const signIslands = islandsOfMesh(
    meshNamed(meshes, 'one-world-trade-center:c02-one-world-trade-center-sign-lettering'),
  );
  const supports = [
    triangles('one-world-trade-center:c02-prismatic-glass-fin-facade'),
    triangles('one-world-trade-center:c02-podium-reflective-curtain-wall-backing'),
    triangles('one-world-trade-center:c02-stainless-entry-canopies-and-rakers'),
    triangles('one-world-trade-center:c02-podium-stainless-bands-and-canopies'),
  ];
  let anyAttached = false;
  for (let i = 0; i < signIslands.length; i++) {
    const direct = minDistanceToGroups(signIslands[i].tris, supports, CONTACT_TOL);
    if (direct <= CONTACT_TOL) {
      anyAttached = true;
      continue;
    }
    let linked = false;
    for (let j = 0; j < signIslands.length; j++) {
      if (i === j) continue;
      if (minDistance(signIslands[i].tris, signIslands[j].tris, CONTACT_TOL) <= CONTACT_TOL) {
        linked = true;
        break;
      }
    }
    assert.ok(
      linked,
      `sign island ${i}/${signIslands.length} is detached from the podium fins, backing, canopy and every other sign island`,
    );
  }
  assert.ok(
    anyAttached,
    'the FREE-STANDING sign assembly must attach to the podium fins/backing/canopy, not merely float letter-to-letter',
  );
});
