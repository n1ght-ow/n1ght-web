import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

type Pt = [number, number, number];
type Tri = [Pt, Pt, Pt];
type Box = [number, number, number, number, number, number];
type TriEntry = { tri: Tri; box: Box };
type Extracted = { all: TriEntry[]; islands: TriEntry[][] };

function triBox(tri: Tri): Box {
  const xs = [tri[0][0], tri[1][0], tri[2][0]];
  const ys = [tri[0][1], tri[1][1], tri[2][1]];
  const zs = [tri[0][2], tri[1][2], tri[2][2]];
  return [Math.min(...xs), Math.min(...ys), Math.min(...zs), Math.max(...xs), Math.max(...ys), Math.max(...zs)];
}

function boxGapSq(a: Box, b: Box): number {
  const dx = Math.max(0, a[0] - b[3], b[0] - a[3]);
  const dy = Math.max(0, a[1] - b[4], b[1] - a[4]);
  const dz = Math.max(0, a[2] - b[5], b[2] - a[5]);
  return dx * dx + dy * dy + dz * dz;
}

function pointTriSq(p: Pt, a: Pt, b: Pt, c: Pt): number {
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
        const vv = d1 / (d1 - d3);
        vx = a[0] + vv * abx; vy = a[1] + vv * aby; vz = a[2] + vv * abz;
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
            if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
              const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
              vx = b[0] + w * (c[0] - b[0]); vy = b[1] + w * (c[1] - b[1]); vz = b[2] + w * (c[2] - b[2]);
            } else {
              const denom = 1 / (va + vb + vc);
              const vv = vb * denom;
              const w = vc * denom;
              vx = a[0] + abx * vv + acx * w; vy = a[1] + aby * vv + acy * w; vz = a[2] + abz * vv + acz * w;
            }
          }
        }
      }
    }
  }
  const dx = p[0] - vx, dy = p[1] - vy, dz = p[2] - vz;
  return dx * dx + dy * dy + dz * dz;
}

function segSegSq(p1: Pt, q1: Pt, p2: Pt, q2: Pt): number {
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
    s = 0; t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) {
      t = 0; s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      s = denom > EPS ? Math.max(0, Math.min(1, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); }
      else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); }
    }
  }
  const c1x = p1[0] + d1x * s, c1y = p1[1] + d1y * s, c1z = p1[2] + d1z * s;
  const c2x = p2[0] + d2x * t, c2y = p2[1] + d2y * t, c2z = p2[2] + d2z * t;
  const dx = c1x - c2x, dy = c1y - c2y, dz = c1z - c2z;
  return dx * dx + dy * dy + dz * dz;
}

function segTri(p: Pt, q: Pt, a: Pt, b: Pt, c: Pt): boolean {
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

function triTriSq(t1: Tri, t2: Tri): number {
  for (let i = 0; i < 3; i++) {
    const a = t1[i], b = t1[(i + 1) % 3];
    if (segTri(a, b, t2[0], t2[1], t2[2])) return 0;
    if (segTri(t2[i], t2[(i + 1) % 3], t1[0], t1[1], t1[2])) return 0;
  }
  let best = Infinity;
  for (const p of t1) {
    for (const [a, b, c] of [
      [t2[0], t2[1], t2[2]],
      [t2[1], t2[2], t2[0]],
      [t2[2], t2[0], t2[1]],
    ] as [Pt, Pt, Pt][]) {
      best = Math.min(best, pointTriSq(p, a, b, c));
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = t1[i], b = t1[(i + 1) % 3];
    for (let j = 0; j < 3; j++) {
      best = Math.min(best, segSegSq(a, b, t2[j], t2[(j + 1) % 3]));
    }
  }
  return best;
}

function contacts(a: TriEntry[], b: TriEntry[], tol: number): boolean {
  const tolSq = tol * tol;
  for (const ta of a) {
    for (const tb of b) {
      if (boxGapSq(ta.box, tb.box) > tolSq) continue;
      if (triTriSq(ta.tri, tb.tri) <= tolSq) return true;
    }
  }
  return false;
}

function extract(mesh: THREE.Mesh): Extracted {
  const geom = mesh.geometry;
  const position = geom.getAttribute('position');
  const index = geom.getIndex();
  const world: Pt[] = new Array(position.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    world[i] = [v.x, v.y, v.z];
  }
  const triangleCount = (index ? index.count : position.count) / 3;
  const verts: [number, number, number][] = [];
  const all: TriEntry[] = [];
  for (let i = 0; i < triangleCount; i++) {
    const a = index ? index.getX(i * 3) : i * 3;
    const b = index ? index.getX(i * 3 + 1) : i * 3 + 1;
    const c = index ? index.getX(i * 3 + 2) : i * 3 + 2;
    verts.push([a, b, c]);
    const tri: Tri = [world[a], world[b], world[c]];
    all.push({ tri, box: triBox(tri) });
  }

  const parent = new Int32Array(position.count);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) {
      parent[cur] = parent[parent[cur]];
      cur = parent[cur];
    }
    return cur;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  for (const [a, b, c] of verts) { union(a, b); union(a, c); }
  const first = new Map<string, number>();
  const q = (n: number) => Math.round(n * 1e5);
  for (let i = 0; i < world.length; i++) {
    const key = `${q(world[i][0])},${q(world[i][1])},${q(world[i][2])}`;
    const prior = first.get(key);
    if (prior === undefined) first.set(key, i);
    else union(i, prior);
  }
  const groups = new Map<number, TriEntry[]>();
  verts.forEach(([a], i) => {
    const root = find(a);
    const bucket = groups.get(root);
    if (bucket) bucket.push(all[i]);
    else groups.set(root, [all[i]]);
  });
  return { all, islands: [...groups.values()] };
}

function components(islands: TriEntry[][], tol: number): TriEntry[][][] {
  const parent = islands.map((_, i) => i);
  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) {
      parent[cur] = parent[parent[cur]];
      cur = parent[cur];
    }
    return cur;
  };
  for (let i = 0; i < islands.length; i++) {
    for (let j = i + 1; j < islands.length; j++) {
      if (!contacts(islands[i], islands[j], tol)) continue;
      const a = find(i), b = find(j);
      if (a !== b) parent[b] = a;
    }
  }
  const groups = new Map<number, TriEntry[][]>();
  islands.forEach((island, i) => {
    const root = find(i);
    const bucket = groups.get(root);
    if (bucket) bucket.push(island);
    else groups.set(root, [island]);
  });
  return [...groups.values()];
}

function reader(root: THREE.Object3D): (name: string) => Extracted {
  const cache = new Map<string, Extracted>();
  return (name: string): Extracted => {
    const cached = cache.get(name);
    if (cached) return cached;
    const object = root.getObjectByName(name);
    if (!(object instanceof THREE.Mesh)) throw new Error(`Missing mesh ${name}`);
    const extracted = extract(object);
    cache.set(name, extracted);
    return extracted;
  };
}

function getMesh(root: THREE.Object3D, name: string): THREE.Mesh {
  const object = root.getObjectByName(name);
  if (!(object instanceof THREE.Mesh)) throw new Error(`Missing mesh ${name}`);
  return object;
}

function toleranceOf(root: THREE.Object3D): number {
  const bounds = new THREE.Box3().setFromObject(root);
  return Math.max(0.00025, (bounds.max.y - bounds.min.y) * 0.00025);
}

test('contact repair: temple-of-heaven parts anchored', () => {
  const { root } = buildArchitectureModel('temple-of-heaven');
  root.updateMatrixWorld(true);
  const tol = toleranceOf(root);
  const read = reader(root);

  for (let tier = 1; tier <= 3; tier++) {
    const ends = read(`temple-of-heaven:c09-tile-ends-and-drips-${tier}`);
    const roof = read(`temple-of-heaven:c09-roof-shell-${tier}`);
    assert.ok(ends.islands.length > 0);
    for (const island of ends.islands) {
      assert.ok(contacts(island, roof.all, tol), `tile end / drip island must meet roof shell ${tier}`);
    }
  }

  const socket = read('temple-of-heaven:c12-blue-finial-socket');
  const lotus = read('temple-of-heaven:c12-lotus-and-neck');
  const bulb = read('temple-of-heaven:c12-gilt-copper-bulb');
  const topRoof = read('temple-of-heaven:c09-roof-shell-3');
  assert.ok(contacts(socket.all, topRoof.all, tol), 'finial socket must seat on the top roof');
  assert.ok(contacts(bulb.all, lotus.all, tol), 'gilded bulb must seat in the lotus neck');
  const finialTop = new THREE.Box3().setFromObject(
    getMesh(root, 'temple-of-heaven:c12-gilt-copper-bulb'),
  ).max.y;
  assert.ok(Math.abs(finialTop - 36.8 * (10.36 / 90.3)) < 0.002, 'finial must preserve the documented 36.8 m total height');

  for (let tier = 1; tier <= 3; tier++) {
    const carvings = read(`temple-of-heaven:c02-balustrade-carvings-${tier}`);
    const rails = read(`temple-of-heaven:c02-rails-${tier}`);
    for (const island of carvings.islands) {
      assert.ok(contacts(island, rails.all, tol), `balustrade cloud carving must meet rails ${tier}`);
    }
  }
});

test('contact repair: hall-of-supreme-harmony parts anchored', () => {
  const { root } = buildArchitectureModel('hall-of-supreme-harmony');
  root.updateMatrixWorld(true);
  const tol = toleranceOf(root);
  const read = reader(root);

  const upperRoof = read('hall-of-supreme-harmony:c09-upper-glazed-hip-roof');
  const rafters = read('hall-of-supreme-harmony:c07-eave-rafters');
  const upperRafters = rafters.islands.filter((island) => island.every((entry) => entry.tri.every((p) => p[1] > 2.3)));
  assert.ok(upperRafters.length > 50, 'expected the dense upper eave rafter row');
  for (const island of upperRafters) {
    assert.ok(contacts(island, upperRoof.all, tol), 'upper eave rafter must meet the upper roof');
  }

  const jialiang = read('hall-of-supreme-harmony:c04-jialiang-west');
  const boundsOf = (island: TriEntry[]): Box => {
    const box: Box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const entry of island) {
      for (let k = 0; k < 3; k++) {
        box[k] = Math.min(box[k], entry.box[k]);
        box[k + 3] = Math.max(box[k + 3], entry.box[k + 3]);
      }
    }
    return box;
  };
  let lowest = 0, highest = 0;
  jialiang.islands.forEach((island, i) => {
    if (boundsOf(island)[1] < boundsOf(jialiang.islands[lowest])[1]) lowest = i;
    if (boundsOf(island)[4] > boundsOf(jialiang.islands[highest])[4]) highest = i;
  });
  const jialiangParts = components(jialiang.islands, tol);
  const componentOf = (index: number) => jialiangParts.findIndex((part) => part.includes(jialiang.islands[index]));
  assert.equal(componentOf(highest), componentOf(lowest), 'Jialiang roof and finial must seat on the pavilion base');

  const trim = read('hall-of-supreme-harmony:c06-gilded-door-trim');
  const targets = [
    read('hall-of-supreme-harmony:c06-lattice-doors-and-sills'),
    read('hall-of-supreme-harmony:c06-door-muntins'),
    read('hall-of-supreme-harmony:c06-linghua-diagonal-lattice'),
  ].flatMap((mesh) => mesh.all);
  for (const island of trim.islands) {
    assert.ok(contacts(island, targets, tol), 'gilded door trim must meet the door leaf / frame');
  }
});

test('contact repair: tower-of-buddhist-incense parts anchored', () => {
  const { root } = buildArchitectureModel('tower-of-buddhist-incense');
  root.updateMatrixWorld(true);
  const tol = toleranceOf(root);
  const read = reader(root);

  const rafters = read('tower-of-buddhist-incense:c08-eave-rafters');
  const frames = read('tower-of-buddhist-incense:c08-plaque-gilt-frames');
  for (let i = 1; i <= 3; i++) {
    const board = read(`tower-of-buddhist-incense:c08-horizontal-plaque-${i}`);
    const boardBox = new THREE.Box3();
    for (const entry of board.all) for (const p of entry.tri) boardBox.expandByPoint(new THREE.Vector3(...p));
    const centerY = (boardBox.min.y + boardBox.max.y) / 2;
    const tierFrames = frames.islands.filter((island) => {
      const ys = island.flatMap((entry) => entry.tri.map((p) => p[1]));
      const mid = (Math.min(...ys) + Math.max(...ys)) / 2;
      return Math.abs(mid - centerY) < 0.2;
    });
    assert.ok(tierFrames.length > 0, `frame islands for plaque ${i} must exist`);
    assert.ok(
      tierFrames.some((island) => contacts(island, rafters.all, tol)),
      `plaque ${i} frame must hang from the eave rafters`,
    );
  }

  const roofs = read('tower-of-buddhist-incense:c09-four-tier-yellow-glazed-roofs');
  const eaveTrim = read('tower-of-buddhist-incense:c09-green-glazed-eave-trim');
  const rafterSeats = [...roofs.all, ...eaveTrim.all];
  for (const island of rafters.islands) {
    assert.ok(contacts(island, rafterSeats, tol), 'eave rafter must meet the glazed roof / eave wadang');
  }
});

test('contact repair: yingxian-wooden-pagoda parts anchored', () => {
  const { root } = buildArchitectureModel('yingxian-wooden-pagoda');
  root.updateMatrixWorld(true);
  const tol = toleranceOf(root);
  const read = reader(root);

  const rafters = read('yingxian-wooden-pagoda:c05-eave-rafters');
  const soffits = read('yingxian-wooden-pagoda:c07-eave-soffits');
  const roofs = read('yingxian-wooden-pagoda:c07-six-tier-grey-tile-eaves');
  const eaveSupports = [...soffits.all, ...roofs.all];
  for (const component of components(rafters.islands, tol)) {
    assert.ok(
      component.some((island) => contacts(island, eaveSupports, tol)),
      'eave rafter or windbell assembly must meet the eave soffit/roof',
    );
  }

  const wall = read('yingxian-wooden-pagoda:c03-octagonal-plaster-walls');
  const groundWall = read('yingxian-wooden-pagoda:c03b-ground-storey-brick-walls');
  const verandaCols = read('yingxian-wooden-pagoda:c04-veranda-timber-pillars');
  const frames = read('yingxian-wooden-pagoda:c06-historic-plaques-frames');
  const anchors = [...wall.all, ...groundWall.all, ...verandaCols.all, ...frames.all];
  for (const name of [
    'yingxian-wooden-pagoda:c06-historic-plaques',
    'yingxian-wooden-pagoda:c06-historic-plaques-shijia',
    'yingxian-wooden-pagoda:c06-historic-plaques-blue',
    'yingxian-wooden-pagoda:c06-historic-plaques-dark',
  ]) {
    const plaqueMesh = read(name);
    for (const component of components(plaqueMesh.islands, tol)) {
      assert.ok(
        component.some((island) => contacts(island, anchors, tol)),
        `${name} plaque component must be anchored via frame/bracket or wall`,
      );
    }
  }
});

test('contact repair: yellow-crane-tower parts anchored', () => {
  const { root } = buildArchitectureModel('yellow-crane-tower');
  root.updateMatrixWorld(true);
  const tol = toleranceOf(root);
  const read = reader(root);

  const beasts = read('yellow-crane-tower:c07-ridge-chiwen-beasts');
  const ridges = read('yellow-crane-tower:c07-upturned-hip-and-gable-ridges');
  const roofs = read('yellow-crane-tower:c06-flying-yellow-roofs');
  const soffits = read('yellow-crane-tower:c06-deep-green-eave-soffits');
  const ridgeTargets = [...ridges.all, ...roofs.all];
  // Each chiwen beast is built from 4 overlapping primitives (base, curved lower/upper body, head);
  // verify transitive anchoring from every primitive island to the ridge/roof.
  const anchoredBeasts = new Set<number>();
  const beastQueue: number[] = [];
  beasts.islands.forEach((island, i) => {
    if (contacts(island, ridgeTargets, tol)) {
      anchoredBeasts.add(i);
      beastQueue.push(i);
    }
  });
  assert.ok(beastQueue.length >= 40, 'ridge chiwen beast bases must anchor to the ridge or roof');
  while (beastQueue.length > 0) {
    const cur = beastQueue.shift()!;
    beasts.islands.forEach((island, i) => {
      if (!anchoredBeasts.has(i) && contacts(island, beasts.islands[cur], tol)) {
        anchoredBeasts.add(i);
        beastQueue.push(i);
      }
    });
  }
  assert.equal(anchoredBeasts.size, beasts.islands.length, 'all ridge chiwen beast primitives must stay transitively anchored');

  for (let tier = 1; tier <= 5; tier++) {
    const corners = read(`yellow-crane-tower:c09-golden-fishtail-corners-${tier}`);
    const anchored = new Set<number>();
    const q: number[] = [];
    corners.islands.forEach((island, i) => {
      if (contacts(island, ridgeTargets, tol)) {
        anchored.add(i);
        q.push(i);
      }
    });
    assert.ok(q.length >= 12, `tier ${tier} must have at least 12 corner stems anchored to roof/ridge`);
    while (q.length > 0) {
      const cur = q.shift()!;
      corners.islands.forEach((island, i) => {
        if (!anchored.has(i) && contacts(island, corners.islands[cur], tol)) {
          anchored.add(i);
          q.push(i);
        }
      });
    }
    assert.equal(anchored.size, corners.islands.length, `all tier ${tier} corner ornament primitives must stay transitively anchored`);
  }

  const rafters = read('yellow-crane-tower:c05-eave-rafters');
  const eaveTargets = [...roofs.all, ...soffits.all];
  for (const island of rafters.islands) {
    assert.ok(contacts(island, eaveTargets, tol), 'eave rafter must meet the roof shell or soffit');
  }
});

test('contact repair: chengqi-tulou parts anchored', () => {
  const { root } = buildArchitectureModel('chengqi-tulou');
  root.updateMatrixWorld(true);
  const tol = toleranceOf(root);
  const read = reader(root);

  const gatehouses = read('chengqi-tulou:c07-axis-gatehouse-roofs');
  assert.equal(components(gatehouses.islands, tol).length, 4, 'each gatehouse ridge must connect its two roof slopes');

  const scroll = read('chengqi-tulou:c03-south-gate-scroll-ornaments');
  const plaster = read('chengqi-tulou:c03-south-gate-baokuang-plaster');
  for (const island of scroll.islands) {
    assert.ok(contacts(island, plaster.all, tol), 'south gate scroll ornament must sit on the lime plaster field');
  }
});
