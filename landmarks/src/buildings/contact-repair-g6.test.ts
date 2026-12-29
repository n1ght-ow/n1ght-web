import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from './architectureBuilders';

/**
 * G6 contact-repair guards (6-landmark screen, 20261228-contact-r01).
 *
 * These tests use the built geometry only. Every target part is expected to be
 * in triangle-to-triangle contact (<= the scanner tolerance, 0.00025 × model
 * height) with another part of the same model. Isolated islands/components are
 * reported with their bounding boxes so an old-model failure is actionable.
 */

type V3 = [number, number, number];
type Tri = [V3, V3, V3];
/** minx, miny, minz, maxx, maxy, maxz */
type Box6 = [number, number, number, number, number, number];

interface TriSet {
  tris: Tri[];
  boxes: Box6[];
}

interface Island {
  tris: Tri[];
  boxes: Box6[];
  bbox: Box6;
  triangles: number;
}

interface MeshEntry {
  mesh: THREE.Mesh;
  name: string;
  bbox: Box6;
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

function segmentSegmentDistanceSq(p1: V3, q1: V3, p2: V3, q2: V3): number {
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
      if (denom > EPS) s = Math.max(0, Math.min(1, (b * f - c * e) / denom));
      else s = 0;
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

function pointToTriDistSq(p: V3, tri: Tri): number {
  return pointTriangleDistanceSq(
    p[0], p[1], p[2],
    tri[0][0], tri[0][1], tri[0][2],
    tri[1][0], tri[1][1], tri[1][2],
    tri[2][0], tri[2][1], tri[2][2],
  );
}

function triTriDistanceSq(t1: Tri, t2: Tri): number {
  for (let i = 0; i < 3; i++) {
    const a = t1[i], b = t1[(i + 1) % 3];
    if (segmentTriangleIntersect(a, b, t2[0], t2[1], t2[2])) return 0;
    const c = t2[i], d = t2[(i + 1) % 3];
    if (segmentTriangleIntersect(c, d, t1[0], t1[1], t1[2])) return 0;
  }
  let best = Infinity;
  for (const p of t1) best = Math.min(best, pointToTriDistSq(p, t2));
  for (const p of t2) best = Math.min(best, pointToTriDistSq(p, t1));
  for (let i = 0; i < 3; i++) {
    const a = t1[i], b = t1[(i + 1) % 3];
    for (let j = 0; j < 3; j++) {
      best = Math.min(best, segmentSegmentDistanceSq(a, b, t2[j], t2[(j + 1) % 3]));
    }
  }
  return best;
}

function triBox(t: Tri): Box6 {
  const [a, b, c] = t;
  return [
    Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.min(a[2], b[2], c[2]),
    Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1]), Math.max(a[2], b[2], c[2]),
  ];
}

function boxGap(a: Box6, b: Box6): number {
  const dx = Math.max(0, a[0] - b[3], b[0] - a[3]);
  const dy = Math.max(0, a[1] - b[4], b[1] - a[4]);
  const dz = Math.max(0, a[2] - b[5], b[2] - a[5]);
  return Math.hypot(dx, dy, dz);
}

function boxToArray(box: THREE.Box3): Box6 {
  return [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
}

function mergeBox(a: Box6, b: Box6): void {
  a[0] = Math.min(a[0], b[0]); a[1] = Math.min(a[1], b[1]); a[2] = Math.min(a[2], b[2]);
  a[3] = Math.max(a[3], b[3]); a[4] = Math.max(a[4], b[4]); a[5] = Math.max(a[5], b[5]);
}

function trianglesFromMesh(mesh: THREE.Mesh): TriSet {
  const tris: Tri[] = [];
  const boxes: Box6[] = [];
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute('position');
  if (!position) return { tris, boxes };
  const index = geometry.getIndex();
  const world: V3[] = new Array(position.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    world[i] = [v.x, v.y, v.z];
  }
  const triCount = index ? index.count / 3 : position.count / 3;
  for (let t = 0; t < triCount; t++) {
    const a = index ? index.getX(t * 3) : t * 3;
    const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const tri: Tri = [world[a], world[b], world[c]];
    tris.push(tri);
    boxes.push(triBox(tri));
  }
  return { tris, boxes };
}

/**
 * Same island split the contact scanner uses: per-mesh vertex connectivity
 * plus a world-space vertex merge at 1e-5, so coincidence at seams does not
 * manufacture separate islands.
 */
function splitMeshIslands(mesh: THREE.Mesh): Island[] {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute('position');
  if (!position) return [];
  const index = geometry.getIndex();
  const count = position.count;
  const parent = new Int32Array(count);
  for (let i = 0; i < count; i++) parent[i] = i;
  const find = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    while (parent[x] !== r) {
      const next = parent[x];
      parent[x] = r;
      x = next;
    }
    return r;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const triCount = index ? index.count / 3 : count / 3;
  if (index) {
    for (let t = 0; t < triCount; t++) {
      const a = index.getX(t * 3), b = index.getX(t * 3 + 1), c = index.getX(t * 3 + 2);
      union(a, b); union(a, c);
    }
  } else {
    for (let t = 0; t < triCount; t++) {
      const a = t * 3;
      union(a, a + 1); union(a, a + 2);
    }
  }
  const world: V3[] = new Array(count);
  const first = new Map<string, number>();
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    world[i] = [v.x, v.y, v.z];
    const key = `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`;
    const previous = first.get(key);
    if (previous === undefined) first.set(key, i);
    else union(i, previous);
  }
  const groups = new Map<number, { tris: Tri[]; boxes: Box6[] }>();
  for (let t = 0; t < triCount; t++) {
    const a = index ? index.getX(t * 3) : t * 3;
    const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const root = find(a);
    let group = groups.get(root);
    if (!group) {
      group = { tris: [], boxes: [] };
      groups.set(root, group);
    }
    const tri: Tri = [world[a], world[b], world[c]];
    group.tris.push(tri);
    group.boxes.push(triBox(tri));
  }
  const islands: Island[] = [];
  for (const group of groups.values()) {
    const bbox: Box6 = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const box of group.boxes) mergeBox(bbox, box);
    islands.push({ tris: group.tris, boxes: group.boxes, bbox, triangles: group.tris.length });
  }
  return islands;
}

class ContactAudit {
  readonly tolU: number;
  readonly tolSq: number;
  private readonly groundY: number;
  private readonly entries: MeshEntry[];
  private readonly triSets = new Map<THREE.Mesh, TriSet>();
  private readonly islandCache = new Map<THREE.Mesh, Island[]>();

  constructor(model: BuiltArchitecture) {
    model.root.updateMatrixWorld(true);
    const whole = new THREE.Box3().setFromObject(model.root);
    this.groundY = whole.min.y;
    // Same tolerance the contact scanner uses (0.00025 × model height in u).
    this.tolU = Math.max(0.00025, (whole.max.y - whole.min.y) * 0.00025);
    this.tolSq = this.tolU * this.tolU;
    this.entries = [];
    model.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        this.entries.push({ mesh: object, name: object.name, bbox: boxToArray(new THREE.Box3().setFromObject(object)) });
      }
    });
  }

  triangles(mesh: THREE.Mesh): TriSet {
    let set = this.triSets.get(mesh);
    if (!set) {
      set = trianglesFromMesh(mesh);
      this.triSets.set(mesh, set);
    }
    return set;
  }

  islands(mesh: THREE.Mesh): Island[] {
    let islands = this.islandCache.get(mesh);
    if (!islands) {
      islands = splitMeshIslands(mesh);
      this.islandCache.set(mesh, islands);
    }
    return islands;
  }

  private islandTouchesSet(island: Island, targets: TriSet): boolean {
    for (let j = 0; j < targets.tris.length; j++) {
      const targetBox = targets.boxes[j];
      if (boxGap(island.bbox, targetBox) > this.tolU) continue;
      for (let i = 0; i < island.tris.length; i++) {
        if (boxGap(island.boxes[i], targetBox) > this.tolU) continue;
        if (triTriDistanceSq(island.tris[i], targets.tris[j]) <= this.tolSq) return true;
      }
    }
    return false;
  }

  private touchesAnotherMesh(island: Island, self: THREE.Mesh): boolean {
    for (const entry of this.entries) {
      if (entry.mesh === self) continue;
      if (boxGap(island.bbox, entry.bbox) > this.tolU) continue;
      if (this.islandTouchesSet(island, this.triangles(entry.mesh))) return true;
    }
    return false;
  }

  islandTouchesMesh(island: Island, target: THREE.Mesh): boolean {
    if (boxGap(island.bbox, boxToArray(new THREE.Box3().setFromObject(target))) > this.tolU) return false;
    return this.islandTouchesSet(island, this.triangles(target));
  }

  meshTouchesMesh(source: THREE.Mesh, target: THREE.Mesh): boolean {
    const targetSet = this.triangles(target);
    for (const island of this.islands(source)) {
      if (this.islandTouchesSet(island, targetSet)) return true;
    }
    return false;
  }

  /**
   * Islands of one mesh grouped by intra-mesh contact. A component counts as
   * anchored only when at least one of its islands touches another mesh (or is
   * on the model ground baseline); otherwise the whole component is reported.
   */
  unanchoredComponents(mesh: THREE.Mesh): Island[][] {
    const islands = this.islands(mesh);
    const parent = islands.map((_, i) => i);
    const find = (x: number): number => {
      let r = x;
      while (parent[r] !== r) r = parent[r];
      while (parent[x] !== r) {
        const next = parent[x];
        parent[x] = r;
        x = next;
      }
      return r;
    };
    const union = (a: number, b: number): void => {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };
    for (let i = 0; i < islands.length; i++) {
      for (let j = i + 1; j < islands.length; j++) {
        if (boxGap(islands[i].bbox, islands[j].bbox) > this.tolU) continue;
        let linked = false;
        for (let a = 0; a < islands[i].tris.length && !linked; a++) {
          for (let b = 0; b < islands[j].tris.length; b++) {
            if (boxGap(islands[i].boxes[a], islands[j].boxes[b]) > this.tolU) continue;
            if (triTriDistanceSq(islands[i].tris[a], islands[j].tris[b]) <= this.tolSq) {
              linked = true;
              break;
            }
          }
        }
        if (linked) union(i, j);
      }
    }
    const anchoredRoots = new Set<number>();
    for (let i = 0; i < islands.length; i++) {
      const island = islands[i];
      const grounded = island.bbox[1] <= this.groundY + this.tolU;
      if (grounded || this.touchesAnotherMesh(island, mesh)) anchoredRoots.add(find(i));
    }
    const components = new Map<number, Island[]>();
    for (let i = 0; i < islands.length; i++) {
      const root = find(i);
      let component = components.get(root);
      if (!component) {
        component = [];
        components.set(root, component);
      }
      component.push(islands[i]);
    }
    return [...components.entries()]
      .filter(([root]) => !anchoredRoots.has(root))
      .map(([, component]) => component);
  }

  describeComponents(components: Island[][]): string {
    if (!components.length) return 'none';
    const parts = components.slice(0, 5).map((component) => {
      const bbox: Box6 = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      let triangles = 0;
      for (const island of component) {
        triangles += island.triangles;
        mergeBox(bbox, island.bbox);
      }
      const round = (value: number) => Number(value.toFixed(4));
      return `${component.length} island(s)/${triangles} tri bbox=[${bbox.slice(0, 3).map(round).join(',')}]..[${bbox.slice(3).map(round).join(',')}]`;
    });
    return parts.join(' | ') + (components.length > 5 ? ` (+${components.length - 5} more components)` : '');
  }
}

function requireMesh(model: BuiltArchitecture, name: string): THREE.Mesh {
  const found = model.root.getObjectByName(name);
  assert.ok(found instanceof THREE.Mesh, `missing mesh ${name}`);
  return found;
}

test('contact repair: hungarian-parliament parts anchored', () => {
  const model = buildArchitectureModel('hungarian-parliament');
  try {
    const audit = new ContactAudit(model);
    const failures: string[] = [];

    // H-1: 160 spandrel shields; old model has 122 island components held
    // 0.0016–0.0040u off the facade (max 0.104 m at 26 m/u).
    const shields = requireMesh(model, 'hungarian-parliament:c10-facade-spandrel-shields');
    assert.ok(audit.islands(shields).length >= 160, `spandrel shields expected >=160 islands, got ${audit.islands(shields).length}`);
    const floatingShields = audit.unanchoredComponents(shields);
    if (floatingShields.length) {
      failures.push(`H-1 spandrel shields: ${floatingShields.length} unanchored component(s), old gap 0.0016–0.0040u (0.042–0.104 m @26 m/u): ${audit.describeComponents(floatingShields)}`);
    }

    // H-2: riverside great-loggia glazing; old model holds 27 components
    // 0.0040–0.009664u behind the stone screen (max 0.251 m at 26 m/u).
    const loggiaGlazing = requireMesh(model, 'hungarian-parliament:c09-riverside-great-loggia-glazing');
    assert.ok(audit.islands(loggiaGlazing).length >= 33, `great-loggia glazing expected >=33 islands, got ${audit.islands(loggiaGlazing).length}`);
    const floatingLoggia = audit.unanchoredComponents(loggiaGlazing);
    if (floatingLoggia.length) {
      failures.push(`H-2 great-loggia glazing: ${floatingLoggia.length} unanchored component(s), old gap 0.0040–0.009664u (0.104–0.251 m @26 m/u): ${audit.describeComponents(floatingLoggia)}`);
    }

    // H-3: the three upper-window mullions above the east portals; old model
    // holds them 0.013u (0.338 m at 26 m/u) inside the empty reveal cavity.
    const eastTrim = requireMesh(model, 'hungarian-parliament:c04-east-portal-columns-and-gables');
    const reveals = requireMesh(model, 'hungarian-parliament:c04-three-east-portal-reveals');
    const mullions = audit.islands(eastTrim).filter((island) => {
      const height = island.bbox[4] - island.bbox[1];
      return island.triangles === 12 && height > 0.20 && height < 0.28;
    });
    assert.equal(mullions.length, 3, `expected three upper-window mullions (12 tri, ~0.24u vertical), got ${mullions.length}`);
    const floatingMullions = mullions.filter((island) => !audit.islandTouchesMesh(island, reveals));
    if (floatingMullions.length) {
      failures.push(`H-3 east-portal upper-window mullions: ${floatingMullions.length}/3 unanchored, old gap 0.013u (0.338 m @26 m/u): ${audit.describeComponents(floatingMullions.map((island) => [island]))}`);
    }
    assert.deepEqual(failures, [], failures.join('\n'));
  } finally {
    model.dispose();
  }
});

test('contact repair: white-house parts anchored', () => {
  const model = buildArchitectureModel('white-house');
  try {
    const audit = new ContactAudit(model);
    const failures: string[] = [];

    // W-1: the south terrace / south bow half-round cover was 0.29117u
    // (2.912 m at 10 m/u) above the nearest roof masonry in the old model.
    const roof = requireMesh(model, 'white-house:c08-hipped-roof-and-south-terrace-cover');
    assert.ok(audit.islands(roof).length >= 3, `south roof mesh expected >=3 islands (roof loft, cap plate, terrace cover), got ${audit.islands(roof).length}`);
    const floatingRoof = audit.unanchoredComponents(roof);
    if (floatingRoof.length) {
      failures.push(`W-1 south terrace half-round cover: ${floatingRoof.length} unanchored component(s), old gap 0.29117u (2.912 m @10 m/u): ${audit.describeComponents(floatingRoof)}`);
    }

    // W-2: 31 south portico dentils were 0.011102–0.011835u (0.111–0.118 m)
    // below/in front of the entablature.
    const dentils = requireMesh(model, 'white-house:c04-south-portico-dentil-course');
    assert.ok(audit.islands(dentils).length >= 31, `south portico dentil course expected >=31 islands, got ${audit.islands(dentils).length}`);
    const floatingDentils = audit.unanchoredComponents(dentils);
    if (floatingDentils.length) {
      failures.push(`W-2 south portico dentil course: ${floatingDentils.length} unanchored component(s), old gap 0.011102–0.011835u (0.111–0.118 m @10 m/u): ${audit.describeComponents(floatingDentils)}`);
    }

    // W-3: stair ironwork. 44 rail-bar islands were floating in the old model
    // (0.000873–0.034055u = 0.009–0.341 m). Adding missing posts is allowed,
    // so only the lower bound is asserted for the island count.
    const ironwork = requireMesh(model, 'white-house:c05-curved-truman-balcony-and-stair-ironwork');
    assert.ok(audit.islands(ironwork).length >= 209, `stair/balcony ironwork expected >=209 islands, got ${audit.islands(ironwork).length}`);
    const floatingIron = audit.unanchoredComponents(ironwork);
    if (floatingIron.length) {
      failures.push(`W-3 stair/balcony ironwork: ${floatingIron.length} unanchored component(s), old model 44 floating stair-rail bars, gap up to 0.034055u (0.341 m @10 m/u): ${audit.describeComponents(floatingIron)}`);
    }

    // W-4: flagpole (old bottom y=2.256 vs roof top y=2.233, gap 0.023u = 0.23 m)
    // and the flag cloth (old gap 0.003201u = 0.032 m from the pole).
    const flagpole = requireMesh(model, 'white-house:c09-flagpole');
    const poleIslands = audit.islands(flagpole);
    assert.equal(poleIslands.length, 1, `flagpole expected one island, got ${poleIslands.length}`);
    if (!poleIslands.some((island) => audit.islandTouchesMesh(island, roof))) {
      failures.push('W-4 flagpole: not seated in the roof; old model bottom y=2.256 vs roof top y=2.233 (0.023u / 0.23 m gap @10 m/u)');
    }
    const flagMeshes = [
      'white-house:c09-flag-red-stripes',
      'white-house:c09-flag-white-stripes',
      'white-house:c09-flag-canton',
      'white-house:c09-flag-stars',
    ].map((name) => requireMesh(model, name));
    if (!flagMeshes.some((flag) => audit.meshTouchesMesh(flag, flagpole))) {
      failures.push('W-4 flag cloth: no contact with the flagpole; old model gap 0.003201u (0.032 m @10 m/u)');
    }
    assert.deepEqual(failures, [], failures.join('\n'));
  } finally {
    model.dispose();
  }
});

test('contact repair: great-mosque-djenne parts anchored', () => {
  const model = buildArchitectureModel('great-mosque-djenne');
  try {
    const audit = new ContactAudit(model);
    const failures: string[] = [];
    const cases: Array<[string, number, string]> = [
      ['c10-terracotta-vent-caps', 90, '84 vent caps 0.008719u (0.087 m) above the pot rims'],
      ['c03-rounded-mud-buttress-caps', 42, '20 buttress caps 0.008739–0.013535u (0.087–0.135 m) outside the pilaster tops'],
      ['c04-qibla-tower-door-studs', 84, '84 door studs 0.0036–0.006579u (0.036–0.066 m) off the door leaves'],
      ['c06-palm-toron-wall-and-tower-batches', 547, '54 palm beams floating, up to 0.063364u (0.634 m), the worst crossing door openings'],
    ];
    for (const [suffix, expectedIslands, oldGap] of cases) {
      const mesh = requireMesh(model, `great-mosque-djenne:${suffix}`);
      const islandCount = audit.islands(mesh).length;
      assert.ok(islandCount >= expectedIslands, `${suffix} expected >=${expectedIslands} islands, got ${islandCount}`);
      const floating = audit.unanchoredComponents(mesh);
      if (floating.length) {
        failures.push(`${suffix}: ${floating.length} unanchored component(s); old model: ${oldGap}. ${audit.describeComponents(floating)}`);
      }
    }
    assert.deepEqual(failures, [], failures.join('\n'));
  } finally {
    model.dispose();
  }
});

test('contact repair: badaling-great-wall parts anchored', () => {
  const model = buildArchitectureModel('badaling-great-wall');
  try {
    const audit = new ContactAudit(model);
    // B-1: 10 crenel groups × (2 teeth + 1 cap) = 30 islands were floating
    // 0.001096–0.007349u (0.015–0.099 m at 13.5 m/u) because the breastwork
    // bar's width/depth arguments were swapped.
    const battlements = requireMesh(model, 'badaling-great-wall:c04-crenellated-battlements');
    assert.ok(audit.islands(battlements).length >= 200, `battlements mesh expected >=200 islands, got ${audit.islands(battlements).length}`);
    const floating = audit.unanchoredComponents(battlements);
    if (floating.length) {
      assert.fail(
        `B-1 crenellated merlon groups must sit on the outer breastwork; old model 10 groups/30 islands up to 0.007349u (0.099 m @13.5 m/u). ` +
          `Unanchored: ${audit.describeComponents(floating)}`,
      );
    }
  } finally {
    model.dispose();
  }
});

test('contact repair: us-capitol parts anchored', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const audit = new ContactAudit(model);
    const failures: string[] = [];
    const cases: Array<[string, number, string]> = [
      ['c06-central-roof-cupolas', 6, 'two central roof cupola caps/finials 0.015596u (0.357 m) above their drums'],
      ['c06-wing-roof-cupolas', 6, 'two wing roof cupola caps/finials 0.014772u (0.338 m) above their drums'],
      ['c09-tholos-12-windows', 12, '12 tholos windows 0.00432–0.005856u (0.099–0.134 m) outside the inner drum'],
      ['c09-lantern-cap-and-pedestal', 40, 'lantern cap/pedestal component group 0.003u (0.069 m) above the cap'],
    ];
    for (const [suffix, expectedIslands, oldGap] of cases) {
      const mesh = requireMesh(model, `us-capitol:${suffix}`);
      const islandCount = audit.islands(mesh).length;
      assert.ok(islandCount >= expectedIslands, `${suffix} expected >=${expectedIslands} islands, got ${islandCount}`);
      const floating = audit.unanchoredComponents(mesh);
      if (floating.length) {
        failures.push(`${suffix}: ${floating.length} unanchored component(s); old model: ${oldGap}. ${audit.describeComponents(floating)}`);
      }
    }
    assert.deepEqual(failures, [], failures.join('\n'));
  } finally {
    model.dispose();
  }
});
