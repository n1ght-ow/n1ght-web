import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

type V3 = [number, number, number];
type Tri = [V3, V3, V3];
type Island = {
  id: number;
  mesh: THREE.Mesh;
  name: string;
  tris: Tri[];
  min: V3;
  max: V3;
};

function collectIslands(meshes: THREE.Mesh[]): Island[] {
  const islands: Island[] = [];
  const p = new THREE.Vector3();

  for (const mesh of meshes) {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const count = position.count;
    const world = new Float64Array(count * 3);

    for (let i = 0; i < count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      world[i * 3] = p.x;
      world[i * 3 + 1] = p.y;
      world[i * 3 + 2] = p.z;
    }

    const parent = new Int32Array(count);
    for (let i = 0; i < count; i++) parent[i] = i;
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

    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        union(index.getX(i), index.getX(i + 1));
        union(index.getX(i), index.getX(i + 2));
      }
    } else {
      for (let i = 0; i < count; i += 3) {
        union(i, i + 1);
        union(i, i + 2);
      }
    }

    // Custom boxes and extrusions can duplicate vertices at seams even when indexed.
    const firstAt = new Map<string, number>();
    for (let i = 0; i < count; i++) {
      const key = `${Math.round(world[i * 3] * 1e5)},${Math.round(world[i * 3 + 1] * 1e5)},${Math.round(world[i * 3 + 2] * 1e5)}`;
      const prior = firstAt.get(key);
      if (prior === undefined) firstAt.set(key, i);
      else union(i, prior);
    }

    const byRoot = new Map<number, Island>();
    const triCount = index ? index.count / 3 : count / 3;
    for (let t = 0; t < triCount; t++) {
      const ia = index ? index.getX(t * 3) : t * 3;
      const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      const root = find(ia);
      let island = byRoot.get(root);
      if (!island) {
        island = {
          id: islands.length,
          mesh,
          name: mesh.name,
          tris: [],
          min: [Infinity, Infinity, Infinity],
          max: [-Infinity, -Infinity, -Infinity],
        };
        islands.push(island);
        byRoot.set(root, island);
      }
      const a: V3 = [world[ia * 3], world[ia * 3 + 1], world[ia * 3 + 2]];
      const b: V3 = [world[ib * 3], world[ib * 3 + 1], world[ib * 3 + 2]];
      const c: V3 = [world[ic * 3], world[ic * 3 + 1], world[ic * 3 + 2]];
      island.tris.push([a, b, c]);
      for (const v of [a, b, c]) {
        for (let k = 0; k < 3; k++) {
          island.min[k] = Math.min(island.min[k], v[k]);
          island.max[k] = Math.max(island.max[k], v[k]);
        }
      }
    }
  }

  return islands;
}

function pointTriangleDistanceSq(p: V3, a: V3, b: V3, c: V3): number {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
  const apx = p[0] - a[0], apy = p[1] - a[1], apz = p[2] - a[2];
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  let vx: number, vy: number, vz: number;
  if (d1 <= 0 && d2 <= 0) {
    vx = a[0]; vy = a[1]; vz = a[2];
  } else {
    const bpx = p[0] - b[0], bpy = p[1] - b[1], bpz = p[2] - b[2];
    const d3 = abx * bpx + aby * bpy + abz * bpz;
    const d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) {
      vx = b[0]; vy = b[1]; vz = b[2];
    } else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const v = d1 / (d1 - d3);
        vx = a[0] + v * abx; vy = a[1] + v * aby; vz = a[2] + v * abz;
      } else {
        const cpx = p[0] - c[0], cpy = p[1] - c[1], cpz = p[2] - c[2];
        const d5 = abx * cpx + aby * cpy + abz * cpz;
        const d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) {
          vx = c[0]; vy = c[1]; vz = c[2];
        } else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) {
            const w = d2 / (d2 - d6);
            vx = a[0] + w * acx; vy = a[1] + w * acy; vz = a[2] + w * acz;
          } else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
              const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
              vx = b[0] + w * (c[0] - b[0]);
              vy = b[1] + w * (c[1] - b[1]);
              vz = b[2] + w * (c[2] - b[2]);
            } else {
              const denom = 1 / (va + vb + vc);
              const v = vb * denom;
              const w = vc * denom;
              vx = a[0] + abx * v + acx * w;
              vy = a[1] + aby * v + acy * w;
              vz = a[2] + abz * v + acz * w;
            }
          }
        }
      }
    }
  }
  const dx = p[0] - vx, dy = p[1] - vy, dz = p[2] - vz;
  return dx * dx + dy * dy + dz * dz;
}

function segmentSegmentDistanceSq(p1: V3, q1: V3, p2: V3, q2: V3): number {
  const d1x = q1[0] - p1[0], d1y = q1[1] - p1[1], d1z = q1[2] - p1[2];
  const d2x = q2[0] - p2[0], d2y = q2[1] - p2[1], d2z = q2[2] - p2[2];
  const rx = p1[0] - p2[0], ry = p1[1] - p2[1], rz = p1[2] - p2[2];
  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;
  let s: number;
  let t: number;
  const eps = 1e-15;
  if (a <= eps && e <= eps) return rx * rx + ry * ry + rz * rz;
  if (a <= eps) {
    s = 0;
    t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= eps) {
      t = 0;
      s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      s = denom > eps ? Math.max(0, Math.min(1, (b * f - c * e) / denom)) : 0;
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
  const dx = p1[0] + d1x * s - (p2[0] + d2x * t);
  const dy = p1[1] + d1y * s - (p2[1] + d2y * t);
  const dz = p1[2] + d1z * s - (p2[2] + d2z * t);
  return dx * dx + dy * dy + dz * dz;
}

function segmentTriangleIntersect(p: V3, q: V3, a: V3, b: V3, c: V3): boolean {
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
  for (let i = 0; i < 3; i++) {
    if (segmentTriangleIntersect(t1[i], t1[(i + 1) % 3], t2[0], t2[1], t2[2])) return 0;
    if (segmentTriangleIntersect(t2[i], t2[(i + 1) % 3], t1[0], t1[1], t1[2])) return 0;
  }
  let best = Infinity;
  for (const p of t1) best = Math.min(best, pointTriangleDistanceSq(p, t2[0], t2[1], t2[2]));
  for (const p of t2) best = Math.min(best, pointTriangleDistanceSq(p, t1[0], t1[1], t1[2]));
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      best = Math.min(best, segmentSegmentDistanceSq(
        t1[i], t1[(i + 1) % 3], t2[j], t2[(j + 1) % 3],
      ));
    }
  }
  return best;
}

function boxGapSq(a: Island, b: Island): number {
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    const gap = Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k]);
    sum += gap * gap;
  }
  return sum;
}

function islandDistanceSq(a: Island, b: Island, upperBound = Infinity): number {
  if (boxGapSq(a, b) > upperBound) return Infinity;
  let best = Infinity;
  for (const ta of a.tris) {
    for (const tb of b.tris) {
      const d = triTriDistanceSq(ta, tb);
      if (d < best) best = d;
      if (best === 0) return 0;
    }
  }
  return best;
}

function buildContactGraph(islands: Island[], tolerance: number): number[][] {
  const toleranceSq = tolerance * tolerance;
  const adjacency = Array.from({ length: islands.length }, () => [] as number[]);
  for (let i = 0; i < islands.length; i++) {
    for (let j = i + 1; j < islands.length; j++) {
      if (islandDistanceSq(islands[i], islands[j], toleranceSq) <= toleranceSq) {
        adjacency[i].push(j);
        adjacency[j].push(i);
      }
    }
  }
  return adjacency;
}

function reachableFrom(islands: Island[], starts: number[], tolerance: number): Uint8Array {
  const adjacency = buildContactGraph(islands, tolerance);
  const seen = new Uint8Array(islands.length);
  const queue = [...starts];
  for (const id of starts) seen[id] = 1;
  for (let q = 0; q < queue.length; q++) {
    for (const next of adjacency[queue[q]]) {
      if (!seen[next]) {
        seen[next] = 1;
        queue.push(next);
      }
    }
  }
  return seen;
}

function modelTolerance(model: ReturnType<typeof buildArchitectureModel>): number {
  const bounds = new THREE.Box3().setFromObject(model.root);
  return Math.max(0.00025, (bounds.max.y - bounds.min.y) * 0.00025);
}

function describeDetached(label: string, required: Island[], seen: Uint8Array): string[] {
  const missing = required.filter((island) => !seen[island.id]);
  if (!missing.length) return [];
  const counts = new Map<string, number>();
  for (const island of missing) counts.set(island.name, (counts.get(island.name) ?? 0) + 1);
  return [
    `${label}: ${missing.length} detached island(s) (${[...counts].map(([name, n]) => `${name}×${n}`).join(', ')})`,
  ];
}

function meshesWithNames(model: ReturnType<typeof buildArchitectureModel>, accepts: (mesh: THREE.Mesh) => boolean): THREE.Mesh[] {
  model.root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  model.root.traverse((object) => {
    if (object instanceof THREE.Mesh && accepts(object)) meshes.push(object);
  });
  return meshes;
}

test('contact repair: eiffel parts anchored', () => {
  const model = buildArchitectureModel('eiffel');
  const failures: string[] = [];
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = modelTolerance(model);
    const s = 276.13 / 41.25;

    // Summit: the upper window rings and top rail must reach one of the big summit slabs.
    const summitMeshes = meshesWithNames(model, (mesh) => mesh.name.startsWith('eiffel:c07-'));
    const summitIslands = collectIslands(summitMeshes);
    const summitDeck = summitIslands.filter((island) =>
      island.name === 'eiffel:c07-summit-decks-and-cupola'
      && island.max[0] - island.min[0] > 0.38
      && island.max[2] - island.min[2] > 0.38);
    assert.ok(summitDeck.length >= 1, 'eiffel summit deck slabs were not found');
    assert.ok(Math.abs((summitDeck[0].min[1] + summitDeck[0].max[1]) / 2 - s) < 0.05);
    const summitRequired = summitIslands.filter((island) =>
      island.name === 'eiffel:c07-summit-decks-and-cupola'
      || island.name === 'eiffel:c07-summit-window-panes');
    const summitSeen = reachableFrom(summitIslands, summitDeck.map((island) => island.id), tolerance);
    failures.push(...describeDetached('eiffel summit windows/rail', summitRequired, summitSeen));

    // Antenna: all radome/broadcast/DAB parts must reach the mast lattice at the 309 m seat.
    const antennaMeshes = meshesWithNames(model, (mesh) => mesh.name.startsWith('eiffel:c08-'));
    const antennaIslands = collectIslands(antennaMeshes);
    const lattice = antennaIslands.filter((island) => island.name === 'eiffel:c08-mast-lattice');
    assert.ok(lattice.length > 0, 'eiffel mast lattice was not found');
    const antennaRequired = antennaIslands.filter((island) =>
      island.name === 'eiffel:c08-antenna-radome-stack'
      || island.name === 'eiffel:c08-broadcast-mast'
      || island.name === 'eiffel:c08-dab-tip-2022');
    const antennaSeen = reachableFrom(antennaIslands, lattice.map((island) => island.id), tolerance);
    failures.push(...describeDetached('eiffel antenna', antennaRequired, antennaSeen));

    // First-floor atrium: the raised glass guard ring must attach to the first-deck structure.
    const firstDeckMeshes = meshesWithNames(model, (mesh) => mesh.name.startsWith('eiffel:c04-'));
    const firstDeckIslands = collectIslands(firstDeckMeshes);
    const firstDeckSlabs = firstDeckIslands.filter((island) =>
      island.name === 'eiffel:c04-first-deck'
      && island.max[0] - island.min[0] > 1.5
      && island.max[2] - island.min[2] > 1.5);
    assert.ok(firstDeckSlabs.length >= 1, 'eiffel first-deck slabs were not found');
    const atriumGuard = firstDeckIslands.filter((island) =>
      island.name === 'eiffel:c04-glass-floor-and-guard'
      && island.max[1] - island.min[1] > 0.02);
    assert.ok(atriumGuard.length >= 1, 'eiffel atrium glass guard ring was not found');
    const firstDeckSeen = reachableFrom(firstDeckIslands, firstDeckSlabs.map((island) => island.id), tolerance);
    failures.push(...describeDetached('eiffel atrium glass guard', atriumGuard, firstDeckSeen));
  } finally {
    model.dispose();
  }
  assert.equal(failures.length, 0, failures.join('\n'));
});

test('contact repair: golden-gate-bridge parts anchored', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  const failures: string[] = [];
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = modelTolerance(model);
    const towerGroups: THREE.Object3D[] = [];
    model.root.traverse((object) => {
      if (object.name === 'golden-gate-bridge-c04-c07:south-tower'
        || object.name === 'golden-gate-bridge-c04-c07:north-tower') towerGroups.push(object);
    });
    assert.equal(towerGroups.length, 2, 'golden-gate tower groups were not found');
    const towerMeshes: THREE.Mesh[] = [];
    for (const group of towerGroups) {
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) towerMeshes.push(object);
      });
    }
    const islands = collectIslands(towerMeshes);
    // Any tower structure (leg, saddle, portal, or a new support) can carry the rail;
    // only the rail mesh itself is excluded so a rail cannot anchor to itself.
    const anchors = islands.filter((island) => island.name !== 'tower-crown-service-rails');
    assert.ok(anchors.length > 0, 'golden-gate tower legs were not found');
    const required = islands.filter((island) => island.name === 'tower-crown-service-rails');
    assert.ok(required.length > 0, 'golden-gate crown service rails were not found');
    const seen = reachableFrom(islands, anchors.map((island) => island.id), tolerance);
    failures.push(...describeDetached('golden-gate crown service rails', required, seen));
  } finally {
    model.dispose();
  }
  assert.equal(failures.length, 0, failures.join('\n'));
});

test('contact repair: petronas-towers parts anchored', () => {
  const model = buildArchitectureModel('petronas-towers');
  const failures: string[] = [];
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = modelTolerance(model);
    const meshes = meshesWithNames(model, (mesh) =>
      mesh.name === 'petronas-towers:c02-plaza-and-podium'
      || mesh.name.startsWith('petronas-towers:c11-'));
    const islands = collectIslands(meshes);
    const plaza = islands.filter((island) => island.name === 'petronas-towers:c02-plaza-and-podium');
    assert.ok(plaza.length > 0, 'petronas plaza/podium was not found');
    const required = islands.filter((island) =>
      island.name === 'petronas-towers:c11-park-entrance-glazing'
      || island.name === 'petronas-towers:c11-three-dimensional-entrance');
    assert.ok(required.length > 0, 'petronas park entrance meshes were not found');
    const seen = reachableFrom(islands, plaza.map((island) => island.id), tolerance);
    failures.push(...describeDetached('petronas park entrance', required, seen));
  } finally {
    model.dispose();
  }
  assert.equal(failures.length, 0, failures.join('\n'));
});

test('contact repair: beijing-national-stadium parts anchored', () => {
  const model = buildArchitectureModel('beijing-national-stadium');
  const failures: string[] = [];
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = modelTolerance(model);
    const outerMeshes = meshesWithNames(model, (mesh) => {
      const name = mesh.name;
      return name.startsWith('beijing-national-stadium:c03-')
        && /(outer|concourse|belt|entrance)/.test(name);
    });
    const islands = collectIslands(outerMeshes);
    for (const target of [
      'beijing-national-stadium:c03-outer-red-band-mid',
      'beijing-national-stadium:c03-outer-concourse-belt-lower',
      'beijing-national-stadium:c03-outer-concourse-belt-upper',
    ]) {
      const targets = islands.filter((island) => island.name === target);
      assert.ok(targets.length > 0, `${target} was not found`);
      let bestSq = Infinity;
      for (const a of targets) {
        for (const b of islands) {
          if (b.mesh === a.mesh) continue;
          bestSq = Math.min(bestSq, islandDistanceSq(a, b, bestSq));
          if (bestSq === 0) break;
        }
        if (bestSq === 0) break;
      }
      if (!(bestSq <= tolerance * tolerance)) {
        failures.push(`${target}: nearest other c03 mesh ${Math.sqrt(bestSq).toFixed(6)}U > tolerance ${tolerance.toFixed(6)}U`);
      }
    }
  } finally {
    model.dispose();
  }
  assert.equal(failures.length, 0, failures.join('\n'));
});

test('contact repair: canton-tower parts anchored', () => {
  const model = buildArchitectureModel('canton-tower');
  const failures: string[] = [];
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = modelTolerance(model);

    // Zone A spandrel rings must reach the glazing skin (closed section or equivalent return).
    const zoneAMeshes = meshesWithNames(model, (mesh) => mesh.name.startsWith('canton-tower:c03-zone-a-'));
    const zoneAIslands = collectIslands(zoneAMeshes);
    const zoneASkin = zoneAIslands.filter((island) => island.name === 'canton-tower:c03-zone-a-glazed-skin');
    assert.ok(zoneASkin.length > 0, 'canton Zone A glazing was not found');
    const zoneARequired = zoneAIslands.filter((island) =>
      island.name === 'canton-tower:c03-zone-a-mullions-and-floor-bands'
      && island.max[1] - island.min[1] < 0.01
      && (island.min[1] + island.max[1]) / 2 > 0.05);
    assert.equal(zoneARequired.length, 8, `expected 8 floating Zone A floor bands, found ${zoneARequired.length}`);
    const zoneASeen = reachableFrom(zoneAIslands, zoneASkin.map((island) => island.id), tolerance);
    failures.push(...describeDetached('canton Zone A floor bands', zoneARequired, zoneASeen));

    // Broadcast panels must reach the antenna mast through their new mounting brackets.
    const antennaMeshes = meshesWithNames(model, (mesh) => mesh.name.startsWith('canton-tower:c08-'));
    const antennaIslands = collectIslands(antennaMeshes);
    const bandObject = model.root.getObjectByName('canton-tower:c08-mast-red-white-bands');
    assert.ok(bandObject instanceof THREE.Mesh, 'canton mast bands were not found');
    const bandBounds = new THREE.Box3().setFromObject(bandObject);
    const axisX = (bandBounds.min.x + bandBounds.max.x) / 2;
    const axisZ = (bandBounds.min.z + bandBounds.max.z) / 2;
    const mastName = 'canton-tower:c08-146m-broadcast-antenna-mast';
    const mastIslands = antennaIslands.filter((island) => island.name === mastName);
    assert.ok(mastIslands.length > 0, 'canton broadcast antenna mast was not found');
    const mastAnchors = mastIslands.filter((island) =>
      Math.hypot((island.min[0] + island.max[0]) / 2 - axisX, (island.min[2] + island.max[2]) / 2 - axisZ) < 0.02);
    assert.ok(mastAnchors.length > 0, 'canton mast shaft islands were not found');
    const panels = mastIslands.filter((island) => {
      const height = island.max[1] - island.min[1];
      const cx = (island.min[0] + island.max[0]) / 2;
      const cz = (island.min[2] + island.max[2]) / 2;
      return height > 0.075 && height < 0.085
        && Math.hypot(cx - axisX, cz - axisZ) > 0.034
        && Math.hypot(cx - axisX, cz - axisZ) < 0.048;
    });
    assert.equal(panels.length, 24, `expected 24 broadcast panels, found ${panels.length}`);
    const antennaSeen = reachableFrom(antennaIslands, mastAnchors.map((island) => island.id), tolerance);
    failures.push(...describeDetached('canton broadcast panels', panels, antennaSeen));
  } finally {
    model.dispose();
  }
  assert.equal(failures.length, 0, failures.join('\n'));
});
