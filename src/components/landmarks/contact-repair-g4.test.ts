import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

/**
 * g4 contact repairs (LANDMARK_RUN=20261228-contact-r01).
 *
 * Every assertion below is a world-space triangle/contact check, written against
 * the pre-repair geometry so it fails before the corresponding builder change
 * and passes once the detached parts are actually seated:
 *   - Sagrada: cross upper arm -> cross centre; 143.5 m lantern radius seam;
 *              twelve-point star -> mosaic shaft.
 *   - Angkor:  five sanctuary-tower lotus-bud crowns -> stepped-tower tops.
 *   - Petra:   upper-frieze garlands/masks -> broken pediment wings.
 *   - Chichen: serpent carving/inlay contact groups -> serpent head;
 *              low roof parapet -> roof, merlon stubs -> parapet.
 *   - Hagia:   upper minaret cone -> lower shaft/balcony; gilt finial -> lead cap;
 *              west-lunette turret domes -> turret walls.
 *   - Taj:     plinth balustrade -> bottom rail/posts; minaret balcony rings ->
 *              balcony slabs; lotus collar -> dome, finial -> lotus collar.
 *   - Potala:  red-frieze roundels -> friezes/tablet; tablet bosses -> plaque;
 *              seven-tier shutters -> timber window frames.
 *
 * Contact tolerance is the all-landmark screen tolerance (0.00025 * model height,
 * min 0.00025U) at the model's own scale; the same value the scanner reports.
 */

type Tri = {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  min: THREE.Vector3;
  max: THREE.Vector3;
};
type Island = { tris: Tri[]; min: THREE.Vector3; max: THREE.Vector3 };

function modelTriangles(root: THREE.Object3D, name: string): Tri[] {
  const mesh = root.getObjectByName(name);
  assert.ok(mesh instanceof THREE.Mesh, `missing mesh ${name}`);
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const world = mesh.matrixWorld;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const out: Tri[] = [];
  for (let i = 0; i + 2 < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(position, ia).applyMatrix4(world);
    b.fromBufferAttribute(position, ib).applyMatrix4(world);
    c.fromBufferAttribute(position, ic).applyMatrix4(world);
    out.push({
      a: a.clone(),
      b: b.clone(),
      c: c.clone(),
      min: new THREE.Vector3().copy(a).min(b).min(c),
      max: new THREE.Vector3().copy(a).max(b).max(c),
    });
  }
  return out;
}

function triangleIslands(tris: Tri[]): Island[] {
  const ids = new Map<string, number>();
  const parent: number[] = [];
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    let cursor = x;
    while (parent[cursor] !== cursor) {
      const next = parent[cursor];
      parent[cursor] = root;
      cursor = next;
    }
    return root;
  };
  const union = (x: number, y: number) => {
    const rx = find(x);
    const ry = find(y);
    if (rx !== ry) parent[ry] = rx;
  };
  const keyOf = (v: THREE.Vector3) => `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`;
  const idOf = (v: THREE.Vector3): number => {
    const key = keyOf(v);
    const existing = ids.get(key);
    if (existing !== undefined) return existing;
    const id = parent.length;
    ids.set(key, id);
    parent.push(id);
    return id;
  };
  for (const tri of tris) {
    const ia = idOf(tri.a);
    union(ia, idOf(tri.b));
    union(ia, idOf(tri.c));
  }
  const groups = new Map<number, Tri[]>();
  for (const tri of tris) {
    const root = find(idOf(tri.a));
    const group = groups.get(root);
    if (group) group.push(tri);
    else groups.set(root, [tri]);
  }
  return [...groups.values()].map((groupTris) => {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (const tri of groupTris) {
      min.min(tri.min);
      max.max(tri.max);
    }
    return { tris: groupTris, min, max };
  });
}

function modelIslands(root: THREE.Object3D, name: string): Island[] {
  return triangleIslands(modelTriangles(root, name));
}

function pointTriangleDistanceSq(
  p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3,
): number {
  const ab = b.clone().sub(a);
  const ac = c.clone().sub(a);
  const ap = p.clone().sub(a);
  const d1 = ab.dot(ap);
  const d2 = ac.dot(ap);
  let closest: THREE.Vector3;
  if (d1 <= 0 && d2 <= 0) {
    closest = a.clone();
  } else {
    const bp = p.clone().sub(b);
    const d3 = ab.dot(bp);
    const d4 = ac.dot(bp);
    if (d3 >= 0 && d4 <= d3) {
      closest = b.clone();
    } else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        closest = a.clone().addScaledVector(ab, d1 / (d1 - d3));
      } else {
        const cp = p.clone().sub(c);
        const d5 = ab.dot(cp);
        const d6 = ac.dot(cp);
        if (d6 >= 0 && d5 <= d6) {
          closest = c.clone();
        } else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) {
            closest = a.clone().addScaledVector(ac, d2 / (d2 - d6));
          } else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
              closest = b.clone().addScaledVector(c.clone().sub(b), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
            } else {
              const denom = 1 / (va + vb + vc);
              closest = a.clone().addScaledVector(ab, vb * denom).addScaledVector(ac, vc * denom);
            }
          }
        }
      }
    }
  }
  return closest.distanceToSquared(p);
}

function segmentSegmentDistanceSq(p1: THREE.Vector3, q1: THREE.Vector3, p2: THREE.Vector3, q2: THREE.Vector3): number {
  const d1 = q1.clone().sub(p1);
  const d2 = q2.clone().sub(p2);
  const r = p1.clone().sub(p2);
  const a = d1.dot(d1);
  const e = d2.dot(d2);
  const f = d2.dot(r);
  const epsilon = 1e-15;
  let s: number;
  let t: number;
  if (a <= epsilon && e <= epsilon) return r.dot(r);
  if (a <= epsilon) {
    s = 0;
    t = THREE.MathUtils.clamp(f / e, 0, 1);
  } else {
    const c = d1.dot(r);
    if (e <= epsilon) {
      t = 0;
      s = THREE.MathUtils.clamp(-c / a, 0, 1);
    } else {
      const b = d1.dot(d2);
      const denom = a * e - b * b;
      s = denom > epsilon ? THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = THREE.MathUtils.clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = THREE.MathUtils.clamp((b - c) / a, 0, 1);
      }
    }
  }
  const c1 = p1.clone().addScaledVector(d1, s);
  const c2 = p2.clone().addScaledVector(d2, t);
  return c1.distanceToSquared(c2);
}

function segmentTriangleIntersects(
  p: THREE.Vector3, q: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3,
): boolean {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const dz = q.z - p.z;
  const e1x = b.x - a.x;
  const e1y = b.y - a.y;
  const e1z = b.z - a.z;
  const e2x = c.x - a.x;
  const e2y = c.y - a.y;
  const e2z = c.z - a.z;
  const px = dy * e2z - dz * e2y;
  const py = dz * e2x - dx * e2z;
  const pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-14) return false;
  const inv = 1 / det;
  const tx = p.x - a.x;
  const ty = p.y - a.y;
  const tz = p.z - a.z;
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

function triangleDistanceSq(t1: Tri, t2: Tri): number {
  let best = Infinity;
  for (const p of [t1.a, t1.b, t1.c]) {
    best = Math.min(best, pointTriangleDistanceSq(p, t2.a, t2.b, t2.c));
  }
  for (const p of [t2.a, t2.b, t2.c]) {
    best = Math.min(best, pointTriangleDistanceSq(p, t1.a, t1.b, t1.c));
  }
  if (best === 0) return 0;
  const edges1: [THREE.Vector3, THREE.Vector3][] = [
    [t1.a, t1.b], [t1.b, t1.c], [t1.c, t1.a],
  ];
  const edges2: [THREE.Vector3, THREE.Vector3][] = [
    [t2.a, t2.b], [t2.b, t2.c], [t2.c, t2.a],
  ];
  for (const [a, b] of edges1) {
    if (segmentTriangleIntersects(a, b, t2.a, t2.b, t2.c)) return 0;
  }
  for (const [a, b] of edges2) {
    if (segmentTriangleIntersects(a, b, t1.a, t1.b, t1.c)) return 0;
  }
  for (const [a, b] of edges1) {
    for (const [c, d] of edges2) {
      best = Math.min(best, segmentSegmentDistanceSq(a, b, c, d));
    }
  }
  return best;
}

function boxGapSq(
  a: { min: THREE.Vector3; max: THREE.Vector3 },
  b: { min: THREE.Vector3; max: THREE.Vector3 },
): number {
  const dx = Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x);
  const dy = Math.max(0, a.min.y - b.max.y, b.min.y - a.max.y);
  const dz = Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z);
  return dx * dx + dy * dy + dz * dz;
}

/** Nearest surface distance under `cutoff`; returns Infinity when no closer pair exists. */
function nearestDistanceU(a: Tri[], b: Tri[], cutoff: number): number {
  const capSq = cutoff * cutoff;
  let best = capSq;
  for (const t1 of a) {
    for (const t2 of b) {
      if (boxGapSq(t1, t2) >= best) continue;
      const d = triangleDistanceSq(t1, t2);
      if (d < best) best = d;
    }
  }
  return best < capSq ? Math.sqrt(best) : Infinity;
}

function toleranceOf(root: THREE.Object3D): number {
  const height = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y;
  return Math.max(0.00025, height * 0.00025);
}

function assertContact(a: Tri[], b: Tri[], tolerance: number, label: string, scope = 'g4') {
  if (Number.isFinite(nearestDistanceU(a, b, tolerance))) return;
  // Only compute the diagnostic gap if the cheap/contact pass failed.
  const diagnosticCutoff = Math.max(0.06, tolerance * 8);
  const gap = nearestDistanceU(a, b, diagnosticCutoff);
  assert.fail(
    `[${scope}] ${label}: surfaces do not touch; nearest gap `
      + `${Number.isFinite(gap) ? gap.toFixed(6) : `>${diagnosticCutoff.toFixed(4)}`}U `
      + `> tolerance ${tolerance.toFixed(6)}U`,
  );
}

function contactGroups(islands: Island[], tolerance: number): Island[][] {
  const parent = islands.map((_, index) => index);
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    let cursor = x;
    while (parent[cursor] !== cursor) {
      const next = parent[cursor];
      parent[cursor] = root;
      cursor = next;
    }
    return root;
  };
  const union = (x: number, y: number) => {
    const rx = find(x);
    const ry = find(y);
    if (rx !== ry) parent[ry] = rx;
  };
  for (let i = 0; i < islands.length; i++) {
    for (let j = i + 1; j < islands.length; j++) {
      if (boxGapSq(islands[i], islands[j]) > tolerance * tolerance) continue;
      if (Number.isFinite(nearestDistanceU(islands[i].tris, islands[j].tris, tolerance))) union(i, j);
    }
  }
  const grouped = new Map<number, Island[]>();
  for (let i = 0; i < islands.length; i++) {
    const root = find(i);
    const group = grouped.get(root);
    if (group) group.push(islands[i]);
    else grouped.set(root, [islands[i]]);
  }
  return [...grouped.values()];
}

function requireMesh(root: THREE.Object3D, name: string): THREE.Mesh {
  const mesh = root.getObjectByName(name);
  assert.ok(mesh instanceof THREE.Mesh, `missing mesh ${name}`);
  return mesh;
}

// ---------------------------------------------------------------------------
// sagrada-familia
// ---------------------------------------------------------------------------
test('contact repair: sagrada-familia parts anchored', () => {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = toleranceOf(model.root);
    const METRE = 8.2 / 172.5;

    // D1: the cross's upper vertical arm + top plate were built starting at
    // 167.6 m while the centre block ends at 167.0 m.  The mesh has twelve
    // islands; all of them must form ONE surface-contact group.
    const cross = modelIslands(model.root, 'sagrada-familia:c09-cross-seven-pieces');
    assert.equal(cross.length, 12, 'cross mesh should still have its 12 connected pieces');
    const crossGroups = contactGroups(cross, tolerance);
    assert.equal(
      crossGroups.length,
      1,
      `the cross must be one surface-contact component; found ${crossGroups.length} disconnected groups`,
    );

    // D2: the c09-jesus lantern ends at 143.5 m with radius 3.86; the
    // c09-jesus-pinnacle-base lantern starts at 143.5 m.  Their stone-panel
    // rings must touch at the seam (old radius0 3.18 left a 0.68 m step).
    const lanternTop = modelTriangles(model.root, 'sagrada-familia:c09-jesus-stone-panels')
      .filter((tri) => tri.max.y > 143.45 * METRE);
    const pinnacleBase = modelTriangles(model.root, 'sagrada-familia:c09-jesus-pinnacle-base-stone-panels')
      .filter((tri) => tri.min.y < 143.55 * METRE);
    assert.ok(lanternTop.length > 0 && pinnacleBase.length > 0, 'missing c09 lantern seam rings');
    assertContact(lanternTop, pinnacleBase, tolerance, 'c09-jesus -> c09-jesus-pinnacle-base at 143.5 m');

    // D3: the twelve-point star must be joined to the Mary mosaic shaft by a
    // stem/hub or direct support (old model had no stem at all; 0.827 m gap).
    const star = modelTriangles(model.root, 'sagrada-familia:c08-mary-twelve-point-star');
    const starStem = modelTriangles(model.root, 'sagrada-familia:c08-mary-star-stem');
    const shaft = modelTriangles(model.root, 'sagrada-familia:c08-mary-mosaic-shaft-stone-panels');
    assertContact([...star, ...starStem], shaft, tolerance, 'c08-mary twelve-point star -> mosaic shaft');
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// angkor-wat
// ---------------------------------------------------------------------------
test('contact repair: angkor-wat parts anchored', () => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = toleranceOf(model.root);
    const METRE = 7.24 / 215;
    const towers = [
      'angkor-wat:c08-central-stepped-tower',
      'angkor-wat:c09-corner-1-stepped-tower',
      'angkor-wat:c09-corner-2-stepped-tower',
      'angkor-wat:c09-corner-3-stepped-tower',
      'angkor-wat:c09-corner-4-stepped-tower',
    ];
    for (const name of towers) {
      const mesh = requireMesh(model.root, name);
      const peakMeters = Number(mesh.userData.peakMeters);
      const budHeightMeters = Number(mesh.userData.budHeightMeters);
      assert.ok(peakMeters > 0 && budHeightMeters > 0, `${name}: missing crown datum userData`);
      const crownTop = (peakMeters - budHeightMeters) * METRE;
      const islands = modelIslands(model.root, name);
      const finial = islands.filter((island) => island.min.y >= crownTop - 1e-6);
      const topCourse = islands.filter(
        (island) => island.min.y < crownTop - 1e-6
          && island.max.y <= crownTop + 1e-6
          && island.max.y >= crownTop - 1e-6,
      );
      assert.ok(finial.length >= 7, `${name}: expected bud + six collar islands, got ${finial.length}`);
      assert.ok(topCourse.length >= 1, `${name}: expected the topmost stepped-tower course`);
      // Only the upper part of the tower can bridge the crown; include the
      // finial, the top course and any added lotus seat (a new island whose
      // bbox straddles crownTop).
      const topRegion = islands.filter((island) => island.max.y >= crownTop - 0.15);
      const groups = contactGroups(topRegion, tolerance);
      const groupIndex = (island: Island) => groups.findIndex((group) => group.includes(island));
      const finialGroups = new Set(finial.map(groupIndex));
      const courseGroups = new Set(topCourse.map(groupIndex));
      assert.ok(
        finialGroups.size === 1 && courseGroups.size === 1 && [...finialGroups][0] === [...courseGroups][0],
        `${name}: lotus-bud crown (${finial.length} islands) is not surface-connected to the top course; `
          + `finial groups ${[...finialGroups].join(',')}, course groups ${[...courseGroups].join(',')}`,
      );
    }
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// petra-treasury
// ---------------------------------------------------------------------------
test('contact repair: petra-treasury parts anchored', () => {
  const model = buildArchitectureModel('petra-treasury');
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = toleranceOf(model.root);
    const garlands = modelIslands(model.root, 'petra-treasury:c08-upper-frieze-garlands-and-masks');
    const wings = modelTriangles(model.root, 'petra-treasury:c07-broken-pediment-wings');
    assert.equal(garlands.length, 10, 'upper-frieze garlands/masks should remain 10 islands');
    for (const [index, island] of garlands.entries()) {
      assertContact(island.tris, wings, tolerance, `upper-frieze garland/mask island ${index} -> pediment wings`);
    }
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// chichen-itza
// ---------------------------------------------------------------------------
test('contact repair: chichen-itza parts anchored', () => {
  const model = buildArchitectureModel('chichen-itza');
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = toleranceOf(model.root);

    // C1: north stair serpent head.  The cheeks, eye sockets, nostrils, tongue
    // and teeth are separate ornament islands.  Build the same contact groups
    // the scanner sees; every group must touch the serpent-head mesh.
    const heads = modelTriangles(model.root, 'North / two feathered serpent heads and open jaws');
    const ornamentIslands = [
      ...modelIslands(model.root, 'North / serpent cheeks, eyes and feather relief'),
      ...modelIslands(model.root, 'North / serpent eye sockets, nostrils and tongues'),
    ];
    assert.ok(ornamentIslands.length > 20, 'serpent ornament islands are missing');
    const ornamentGroups = contactGroups(ornamentIslands, tolerance);
    for (const [index, group] of ornamentGroups.entries()) {
      const groupTris = group.flatMap((island) => island.tris);
      assertContact(groupTris, heads, tolerance, `north serpent ornament contact group ${index} -> serpent head`);
    }

    // C2: low roof parapet band (4 islands) and the broken merlon stubs.
    const roof = modelTriangles(model.root, 'Temple / continuous flat roof and double cornice');
    const parapet = modelTriangles(model.root, 'Temple / low roof parapet');
    const merlons = modelTriangles(model.root, 'Temple / broken roof merlon stubs');
    assertContact(parapet, roof, tolerance, 'low roof parapet -> roof');
    assertContact(merlons, parapet, tolerance, 'broken merlon stubs -> parapet');
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// hagia-sophia
// ---------------------------------------------------------------------------
test('contact repair: hagia-sophia parts anchored', () => {
  const model = buildArchitectureModel('hagia-sophia');
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = toleranceOf(model.root);

    for (const tower of ['nw', 'sw', 'ne', 'se']) {
      const shaftIslands = modelIslands(model.root, `hagia-sophia:c10-${tower}-shaft`);
      const topShaft = shaftIslands.reduce((best, island) => (island.max.y > best.max.y ? island : best));
      assert.ok(topShaft, `c10-${tower}-shaft has no islands`);
      const rest = [
        ...shaftIslands.filter((island) => island !== topShaft).flatMap((island) => island.tris),
        ...modelTriangles(model.root, `hagia-sophia:c10-${tower}-single-balcony`),
      ];
      // D8: the upper cone segment (the highest shaft island) must touch the
      // lower shaft or the balcony; old model started it at curb + 1.2 m.
      assertContact(topShaft.tris, rest, tolerance, `c10-${tower} upper shaft -> lower shaft/balcony`);

      // D9: the gilt finial lathe is an open ring; its base must meet the lead
      // cap top (old r .26 vs cap top r .12).
      const finial = modelTriangles(model.root, `hagia-sophia:c10-${tower}-gilt-finial`);
      const cap = modelTriangles(model.root, `hagia-sophia:c10-${tower}-lead-cap`);
      assertContact(finial, cap, tolerance, `c10-${tower} gilt finial -> lead cap`);
    }

    // D10: the two west-lunette stair-turret lead domes (r 2.44) used to sit
    // outside the turret tops (r 2.24); the dome eave must touch the turret.
    const domes = modelTriangles(model.root, 'hagia-sophia:c07-west-lunette-turret-domes');
    const turrets = modelTriangles(model.root, 'hagia-sophia:c07-west-lunette-wall-and-turrets');
    assertContact(domes, turrets, tolerance, 'west-lunette turret domes -> turret walls');
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// taj-mahal
// ---------------------------------------------------------------------------
test('contact repair: taj-mahal parts anchored', () => {
  const model = buildArchitectureModel('taj-mahal');
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = toleranceOf(model.root);
    const baseY = 6.7 * (6.62 / 95.65);

    // D6: plinth balustrade.  The bottom rail (grounded via the plinth) ends at
    // baseY + .011; the upper panel/frame/top-rail package must touch either
    // that rail or the adjacent posts (old gaps .004U / .0025U).  Classify by
    // connected islands rather than by a y threshold: the 57 bottom rails are
    // whole islands whose bbox tops out at baseY + .011.
    const panelIslands = modelIslands(model.root, 'taj-mahal:c02-plinth-balustrade');
    const posts = modelTriangles(model.root, 'taj-mahal:c02-plinth-balustrade-posts');
    const bottomRails = panelIslands.filter((island) => island.max.y <= baseY + 0.012);
    const upperIslands = panelIslands.filter((island) => island.max.y > baseY + 0.012);
    assert.equal(bottomRails.length, 57, 'expected 57 grounded plinth balustrade bottom rails');
    assert.ok(upperIslands.length > 0, 'balustrade upper islands not found');
    const railAndPosts = [...bottomRails.flatMap((island) => island.tris), ...posts];
    for (const [index, island] of upperIslands.entries()) {
      assertContact(island.tris, railAndPosts, tolerance, `plinth balustrade upper island ${index} -> bottom rail/posts`);
    }

    // D5: the three balcony cornice rings on each minaret must touch the
    // balcony cone/shaft.  Identify the rings by their 320-tri lathe islands
    // (bbox square about the tower axis, thin in y), independent of fix style.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const name = `taj-mahal:c09-minaret-${sx}-${sz}`;
        const islands = modelIslands(model.root, name);
        const rings = islands.filter((island) => {
          const widthX = island.max.x - island.min.x;
          const widthZ = island.max.z - island.min.z;
          return Math.abs(widthX - widthZ) < 0.02
            && widthX > 0.38
            && island.max.y - island.min.y < 0.06;
        });
        assert.equal(rings.length, 3, `${name}: expected three balcony cornice rings`);
        for (const [index, ring] of rings.entries()) {
          const neighbours = islands
            .filter((island) => island !== ring)
            .flatMap((island) => island.tris)
            .filter((tri) => tri.max.y >= ring.min.y - 0.09 && tri.min.y <= ring.max.y + 0.01);
          assertContact(ring.tris, neighbours, tolerance, `${name} balcony ring ${index + 1} -> balcony slab/shaft`);
        }
      }
    }

    // D7: lotus collar -> dome bulb; finial -> lotus collar.
    const lotus = modelTriangles(model.root, 'taj-mahal:c10-lotus-collar');
    const bulb = modelTriangles(model.root, 'taj-mahal:c07-drum-and-bulb');
    const finial = modelTriangles(model.root, 'taj-mahal:c10-finial-and-crescent');
    assertContact(lotus, bulb, tolerance, 'c10-lotus-collar -> dome (c07-drum-and-bulb)');
    assertContact(finial, lotus, tolerance, 'c10-finial-and-crescent -> c10-lotus-collar');
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// potala-palace
// ---------------------------------------------------------------------------
test('contact repair: potala-palace parts anchored', () => {
  const model = buildArchitectureModel('potala-palace');
  try {
    model.root.updateMatrixWorld(true);
    const tolerance = toleranceOf(model.root);

    // P1: the 12 gilded roundels on the red frieze must touch the pema frieze
    // or the gilded ornament tablet (old cylinder/rotateX put their backs at
    // z=.561 while the frieze face is ~.547; 0.10-0.43 m gap).
    const roundels = modelIslands(model.root, 'potala-palace:c06-red-frieze-gilt-roundels');
    assert.equal(roundels.length, 12, 'red-frieze roundel count changed');
    const roundelSupport = [
      ...modelTriangles(model.root, 'potala-palace:c06-red-pema-friezes'),
      ...modelTriangles(model.root, 'potala-palace:c06-red-frieze-gilded-ornament-tablet'),
    ];
    for (const [index, island] of roundels.entries()) {
      assertContact(island.tris, roundelSupport, tolerance, `red-frieze roundel ${index + 1} -> frieze/tablet`);
    }

    // P2: the 14 bosses of the gilded ornament tablet must touch the tablet
    // plaque itself (old back at z=.565 vs plaque front z=.559; 0.168 m gap).
    const tabletIslands = modelIslands(model.root, 'potala-palace:c06-red-frieze-gilded-ornament-tablet');
    const plaque = tabletIslands.find((island) => island.tris.length === 12);
    assert.ok(plaque, 'ornament-tablet plaque box not found');
    const bosses = tabletIslands.filter((island) => island !== plaque);
    assert.equal(bosses.length, 14, 'ornament-tablet boss count changed');
    for (const [index, boss] of bosses.entries()) {
      assertContact(boss.tris, plaque.tris, tolerance, `ornament-tablet boss ${index + 1} -> plaque`);
    }

    // P3: the seven red-hall central window shutters must touch the timber
    // window screen (old outward .040 vs frame .068; 0.11-0.28 m gaps).
    const shutters = modelIslands(model.root, 'potala-palace:c07-red-central-seven-tier-window-shutters');
    const wood = modelTriangles(model.root, 'potala-palace:c07-red-central-seven-tier-windows');
    assert.equal(shutters.length, 7, 'seven-tier shutter count changed');
    for (const [index, shutter] of shutters.entries()) {
      assertContact(shutter.tris, wood, tolerance, `seven-tier window shutter ${index + 1} -> timber frame`);
    }
  } finally {
    model.dispose();
  }
});
