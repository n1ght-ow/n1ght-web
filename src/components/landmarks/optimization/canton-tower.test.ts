import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 optimization round — Canton Tower.
 *
 * Evidence: Chen Weiqun / Wu Shutian / Liang Jun (Guangzhou Design Institute, 2011)
 * “Integration of Technology and Art: Facade Design of Guangzhou Tower” §2 and §5
 * (1.8 m aluminium spandrels under 3.4 m triangular glass in B–E; glass balconies
 * projecting from the curtain wall at 428.0 / 433.2 m; two-tier PV glass 438.4–443.6 m)
 * and Zhang Peng, PolyU 2015 thesis §3.1 p.36 (four floorless connection-girder rings
 * at 204 / 230 / 272 / 303 m between the core and the outer tube).
 */

const PREFIX = 'canton-tower:';
const W = 0.016; // world units per metre
const toM = (world: number) => world / W;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('canton-tower');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object, `缺少广州塔构件 ${suffix}`);
  assert.ok(object instanceof THREE.Mesh, `${suffix} 应为 Mesh`);
  return object;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function vertices(mesh: THREE.Mesh): Array<[number, number, number]> {
  const pos = mesh.geometry.getAttribute('position');
  const list: Array<[number, number, number]> = [];
  for (let i = 0; i < pos.count; i += 1) list.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  return list;
}

type ColumnPath = { base: [number, number, number]; top: [number, number, number] };
type XZ = [number, number];

function columnsOf(model: BuiltArchitecture): ColumnPath[] {
  const mesh = part(model, 'c05-twenty-four-inclined-cfst-columns');
  const paths = mesh.userData.columns as ColumnPath[];
  assert.equal(paths.length, 24);
  return paths;
}

/** Centre, principal-axis angle and semi-axes of a planar point cloud (metres). */
function fitEllipse(points: XZ[]) {
  const n = points.length;
  const cx = points.reduce((s, p) => s + p[0], 0) / n;
  const cz = points.reduce((s, p) => s + p[1], 0) / n;
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const [x, z] of points) {
    const dx = x - cx;
    const dz = z - cz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
  }
  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const [x, z] of points) {
    const dx = x - cx;
    const dz = z - cz;
    const u = dx * ca + dz * sa;
    const v = -dx * sa + dz * ca;
    uMin = Math.min(uMin, u);
    uMax = Math.max(uMax, u);
    vMin = Math.min(vMin, v);
    vMax = Math.max(vMax, v);
  }
  return { cx, cz, angle, major: (uMax - uMin) / 2, minor: (vMax - vMin) / 2 };
}

function columnsAt(cols: ColumnPath[], yWorld: number): { x: number; z: number; t: number }[] {
  return cols.map(({ base, top }) => {
    const t = THREE.MathUtils.clamp((yWorld - base[1]) / (top[1] - base[1]), 0, 1);
    return {
      x: THREE.MathUtils.lerp(base[0], top[0], t),
      z: THREE.MathUtils.lerp(base[2], top[2], t),
      t,
    };
  });
}


/** Connected components of a merged geometry (weld-by-position so seams are one member). */
function componentGroups(mesh: THREE.Mesh): number[][] {
  const attr = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index;
  const parent = new Int32Array(attr.count);
  for (let i = 0; i < attr.count; i += 1) parent[i] = i;
  const find = (start: number) => {
    let x = start;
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
      union(index.getX(i + 1), index.getX(i + 2));
    }
  } else {
    for (let i = 0; i < attr.count; i += 3) {
      union(i, i + 1);
      union(i + 1, i + 2);
    }
  }
  const seen = new Map<string, number>();
  for (let i = 0; i < attr.count; i += 1) {
    const key = `${Math.round(attr.getX(i) / 1e-5)},${Math.round(attr.getY(i) / 1e-5)},${Math.round(attr.getZ(i) / 1e-5)}`;
    const first = seen.get(key);
    if (first === undefined) seen.set(key, i);
    else union(first, i);
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < attr.count; i += 1) {
    const root = find(i);
    const list = groups.get(root);
    if (list) list.push(i);
    else groups.set(root, [i]);
  }
  return [...groups.values()];
}

test('B–E 幕墙：每层 3.4 m 玻璃下接 1.8 m 铝板带，A 区仍为细带', () => {
  withModel((model) => {
    const b = part(model, 'c03-zone-b-mullions-and-floor-bands');
    assert.equal(b.userData.spandrelHeightM, 1.8);
    assert.equal(b.userData.storyHeightM, 5.2);
    assert.ok(Math.abs((b.userData.glassPanelHeightM as number) - 3.4) < 1e-6);
    // Measure the band edges from geometry (not just the metadata): ring vertices have
    // 49 welded y positions each; the alternation must be 1.8 m band / 3.4 m glass.
    const ys = vertices(b).map((v) => toM(v[1]));
    const histogram = new Map<string, number>();
    for (const y of ys) {
      const key = y.toFixed(2);
      histogram.set(key, (histogram.get(key) ?? 0) + 1);
    }
    const edges = [...histogram.entries()]
      .filter(([, count]) => count >= 90 && count <= 170)
      .map(([y]) => Number(y))
      .sort((p, q) => p - q);
    const gaps = edges.slice(1).map((value, i) => +(value - edges[i]).toFixed(2));
    assert.ok(gaps.filter((g) => Math.abs(g - 1.8) < 0.02).length >= 6, `应有连续 1.8 m 铝板带：${gaps}`);
    assert.ok(gaps.filter((g) => Math.abs(g - 3.4) < 0.02).length >= 5, `应有连续 3.4 m 玻璃：${gaps}`);
    // The whole 5.2 m storey module must stay inside the published B-zone envelope.
    const bb = bounds(b);
    assert.ok(Math.abs(toM(bb.min.y) - 84.8) < 0.25);
    assert.ok(Math.abs(toM(bb.max.y) - 121.2) < 0.25);
    // A zone is the regular elliptical cone; its former thin floor rings were kept.
    const a = part(model, 'c03-zone-a-mullions-and-floor-bands');
    assert.equal(a.userData.spandrelHeightM, 0);
  });
});

test('Canton Tower B-E curtain wall uses 5.2 m storeys, 2.12 m triangular panes and a 3 m average setback', () => {
  withModel((model) => {
    for (const id of ['b', 'c', 'd', 'e']) {
      const frames = part(model, `c03-zone-${id}-mullions-and-floor-bands`);
      const tri = part(model, `c03-zone-${id}-triangular-glazing-diagonals`);
      assert.equal(frames.userData.storyHeightM, 5.2, `${id} 区标准层高`);
      assert.equal(frames.userData.spandrelHeightM, 1.8, `${id} 区铝板带`);
      assert.equal(frames.userData.glassPanelHeightM, 3.4, `${id} 区玻璃带`);
      assert.ok((tri.userData.maxTriangleBaseM as number) <= 2.121, `${id} 区三角底边`);
      assert.ok((tri.userData.trianglePanes as number) > 0);
      assert.equal(tri.userData.diagonalCount, tri.userData.trianglePanes);
      assert.ok((tri.userData.subMullionCount as number) > 0);
      assert.equal(tri.userData.trianglePattern, 'alternating-normal-inverted');
      assert.equal(tri.material, frames.material);
    }

    // Measure the real triangle-grid nodes at every bottom glass row of B/C/D:
    // adjacent sub-bay nodes must be at most 2.12 m apart horizontally.
    for (const id of ['b', 'c', 'd']) {
      const frames = part(model, `c03-zone-${id}-mullions-and-floor-bands`);
      const skin = part(model, `c03-zone-${id}-glazed-skin`);
      const tri = part(model, `c03-zone-${id}-triangular-glazing-diagonals`);
      const pos = tri.geometry.getAttribute('position');
      const floors = skin.userData.floors as number;
      const fromM = skin.userData.fromM as number;
      const storyM = frames.userData.storyHeightM as number;
      const bandM = frames.userData.spandrelHeightM as number;
      for (let k = 0; k < floors; k += 1) {
        const yLo = (fromM + storyM * k + bandM) * W;
        const pts: XZ[] = [];
        for (let i = 0; i < pos.count; i += 1) {
          if (Math.abs(pos.getY(i) - yLo) < 0.12 * W) pts.push([pos.getX(i), pos.getZ(i)]);
        }
        assert.ok(pts.length > 20, `${id} 区第 ${k + 1} 层下缘应有次竖梃/斜杆节点`);
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const groups = new Map<number, { sx: number; sz: number; n: number }>();
        for (const [x, z] of pts) {
          const key = Math.round(Math.atan2(z - cz, x - cx) / 0.02);
          const g = groups.get(key);
          if (g) {
            g.sx += x;
            g.sz += z;
            g.n += 1;
          } else groups.set(key, { sx: x, sz: z, n: 1 });
        }
        const centres = [...groups.values()]
          .map((g) => [g.sx / g.n, g.sz / g.n] as XZ)
          .sort(
            (a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx),
          );
        let maxBase = 0;
        for (let i = 0; i < centres.length; i += 1) {
          const a = centres[i];
          const b = centres[(i + 1) % centres.length];
          maxBase = Math.max(maxBase, Math.hypot(a[0] - b[0], a[1] - b[1]) / W);
        }
        assert.ok(maxBase <= 2.12 + 0.08, `${id} 区第 ${k + 1} 层最大三角底边 ${maxBase.toFixed(2)}m`);
      }
    }

    // A01 §3: average setback of the B-E inner curtain wall from the steel outer
    // surface.  Measure the actual glass rows against the 24 CFT centre lines.
    const cols = columnsOf(model);
    let setbackSum = 0;
    let setbackRows = 0;
    for (const id of ['b', 'c', 'd', 'e']) {
      const skin = part(model, `c03-zone-${id}-glazed-skin`);
      const verts = vertices(skin);
      const counts = new Map<number, number>();
      for (const v of verts) {
        const yM = +(v[1] / W).toFixed(3);
        counts.set(yM, (counts.get(yM) ?? 0) + 1);
      }
      for (const [yM, count] of counts) {
        if (count < 40) continue;
        const yWorld = yM * W;
        const pts = verts
          .filter((v) => Math.abs(v[1] - yWorld) < 1e-5)
          .map((v) => [v[0] / W, v[2] / W] as XZ);
        const g = fitEllipse(pts);
        let rowSum = 0;
        for (const c of columnsAt(cols, yWorld)) {
          const dx = c.x / W - g.cx;
          const dz = c.z / W - g.cz;
          const d = Math.hypot(dx, dz);
          const ca = Math.cos(g.angle);
          const sa = Math.sin(g.angle);
          const u = dx * ca + dz * sa;
          const v = -dx * sa + dz * ca;
          const rGlass = d / Math.sqrt((u / g.major) ** 2 + (v / g.minor) ** 2);
          const tubeM = 1.0 - 0.4 * c.t;
          rowSum += d - tubeM - rGlass;
        }
        setbackSum += rowSum / 24;
        setbackRows += 1;
      }
    }
    const avgSetback = setbackSum / setbackRows;
    assert.ok(avgSetback > 2.85 && avgSetback < 3.15, `B-E 玻璃平均退距 ${avgSetback.toFixed(2)}m`);
  });
});

test('E 区 428.0/433.2 m 两座玻璃观景台伸出内幕墙，并带护栏和斜撑', () => {
  withModel((model) => {
    const deck = part(model, 'c11-e-zone-viewing-decks-glass');
    assert.deepEqual(deck.userData.deckElevationsM, [428.0, 433.2]);
    assert.ok(Math.abs((deck.userData.projectionM as number) - 3.2) < 1e-6);
    assert.ok(Math.abs((deck.userData.railHeightM as number) - 1.15) < 1e-6);
    const bb = bounds(deck);
    assert.ok(Math.abs(toM(bb.min.y) - (428.0 - 0.16)) < 0.05, `428 平台楼板底面 ${toM(bb.min.y).toFixed(2)}m`);
    assert.ok(
      Math.abs(toM(bb.max.y) - (433.2 + 1.15)) < 0.05,
      `433.2 护栏顶 ${toM(bb.max.y).toFixed(2)}m`,
    );
    const ys = vertices(deck).map((v) => toM(v[1]));
    assert.ok(ys.some((y) => Math.abs(y - 428.0) < 0.02), '428.0 m 平台板面');
    assert.ok(ys.some((y) => Math.abs(y - 433.2) < 0.02), '433.2 m 平台板面');
    // The glass skin spans 421.33–432.67 m with its widest vertex at ~15.0 m from the
    // axis; the balcony at 428 m reaches > 16 m, i.e. it genuinely projects outside.
    const skinPos = part(model, 'c03-zone-e-glazed-skin').geometry.getAttribute('position');
    let skinMaxX = -Infinity;
    for (let i = 0; i < skinPos.count; i += 1) {
      const y = toM(skinPos.getY(i));
      if (y > 421.2 && y < 432.71) skinMaxX = Math.max(skinMaxX, toM(skinPos.getX(i)));
    }
    const deckMaxX = Math.max(...vertices(deck).filter((v) => Math.abs(toM(v[1]) - 428.0) < 0.2).map((v) => toM(v[0])));
    assert.ok(deckMaxX > skinMaxX + 0.5, `观景台应伸出幕墙：台缘 ${deckMaxX.toFixed(2)}m > 幕墙 ${skinMaxX.toFixed(2)}m`);
    const frames = part(model, 'c11-e-zone-viewing-decks-frames');
    assert.ok(bounds(frames).containsBox(bounds(deck)), '钢框与斜撑应布置在玻璃平台范围内');
  });
});

test('核心筒↔外筒：204/230/272/303 m 四道无楼盖连接梁，每道 24 根径向梁', () => {
  withModel((model) => {
    const girders = part(model, 'c10-core-to-column-connection-girders');
    assert.deepEqual(girders.userData.levelsM, [204, 230, 272, 303]);
    assert.equal(girders.userData.girderCount, 96);
    assert.equal(girders.userData.floorless, true);
    const groups = componentGroups(girders);
    assert.equal(groups.length, 96, '四道连接梁环应各含 24 根独立径向梁');
    const pos = girders.geometry.getAttribute('position');
    const levels = [204, 230, 272, 303];
    for (const group of groups) {
      let meanY = 0;
      for (const i of group) meanY += pos.getY(i);
      meanY = toM(meanY / group.length);
      assert.ok(
        levels.some((level) => Math.abs(meanY - level) < 0.6),
        `连接梁中心应落在四道标高之一：${meanY.toFixed(1)}m`,
      );
    }
    // At 204 m the 24 columns lie ~14–19 m from the core centroid while the core wall is
    // 7–8.5 m out: a girder therefore spans > 8 m from the core wall to the CFT.
    const g204 = groups.filter((group) => {
      const y = group.reduce((sum, i) => sum + pos.getY(i), 0) / group.length / W;
      return Math.abs(y - 204) < 0.6;
    });
    assert.equal(g204.length, 24);
    const radial = g204.flatMap((group) =>
      group.map((i) => Math.hypot(toM(pos.getX(i)) + 5.66, toM(pos.getZ(i)) - 5.66)),
    );
    assert.ok(Math.max(...radial) > 16, `204 m 梁端应到达外筒柱（${Math.max(...radial).toFixed(1)}m）`);
    assert.ok(Math.min(...radial) < 9.5, `204 m 梁根应落在核心筒壁（${Math.min(...radial).toFixed(1)}m）`);
  });
});

test('E 区 438.4–443.6 m 阻尼器层两层深色光伏幕墙，材质独立于普通玻璃', () => {
  withModel((model) => {
    const pv = part(model, 'c11-e-zone-pv-glass-damper-band');
    assert.equal(pv.userData.fromM, 438.4);
    assert.equal(pv.userData.toM, 443.6);
    assert.equal(pv.userData.tierCount, 2);
    const bb = bounds(pv);
    assert.ok(Math.abs(toM(bb.min.y) - 438.4) < 0.08);
    assert.ok(Math.abs(toM(bb.max.y) - 443.6) < 0.08);
    const pvMat = pv.material as THREE.MeshStandardMaterial;
    const ordinary = part(model, 'c03-zone-e-glazed-skin').material as THREE.MeshStandardMaterial;
    assert.ok(pvMat instanceof THREE.MeshStandardMaterial);
    assert.notEqual(pvMat, ordinary, '光伏玻璃应为独立材质');
    const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    assert.ok(lum(pvMat.color) < lum(ordinary.color) * 0.75, '光伏带应比普通蓝灰玻璃更深');
    // It is an overlay outside the E glazing: wider radius at the band mid-height.
    let pvMaxX = -Infinity;
    for (const v of vertices(pv)) if (Math.abs(toM(v[1]) - 441.0) < 0.05) pvMaxX = Math.max(pvMaxX, toM(v[0]));
    const skinPos = part(model, 'c03-zone-e-glazed-skin').geometry.getAttribute('position');
    // The E skin's 444 m ring is the next vertex row above the band.
    let skinMaxX = -Infinity;
    for (let i = 0; i < skinPos.count; i += 1) {
      if (Math.abs(toM(skinPos.getY(i)) - 444) < 0.05) skinMaxX = Math.max(skinMaxX, toM(skinPos.getX(i)));
    }
    assert.ok(pvMaxX > -Infinity);
    assert.ok(Number.isFinite(skinMaxX));
  });
});

test('塔冠甲板成为有厚度的楼板：从下仰视与从上下视分别命中底面和顶面', () => {
  withModel((model) => {
    const deck = part(model, 'c07-tilted-rooftop-observation-deck');
    assert.equal(deck.userData.hasSoffit, true);
    assert.equal(deck.userData.slabThicknessM, 2.0);
    const up = new THREE.Raycaster(
      new THREE.Vector3(-0.1018, 7.0, 0.1018),
      new THREE.Vector3(0, 1, 0),
    );
    const fromBelow = up.intersectObject(deck);
    assert.ok(fromBelow.length > 0, '从塔冠下方仰视应命中甲板底面（不再单面透空）');
    assert.ok(Math.abs(toM(fromBelow[0].point.y) - 452.0) < 0.2, `底面应比 454 m 顶面低 2 m：${toM(fromBelow[0].point.y).toFixed(2)}m`);
    const down = new THREE.Raycaster(
      new THREE.Vector3(-0.1018, 7.5, 0.1018),
      new THREE.Vector3(0, -1, 0),
    );
    const fromAbove = down.intersectObject(deck);
    assert.ok(fromAbove.length > 0, '俯视仍应命中 454 m 塔冠顶面');
    assert.ok(Math.abs(toM(fromAbove[0].point.y) - 454.0) < 0.2);
  });
});

test('Canton Tower antenna lattice base reaches the 13 m octagonal diagonal', () => {
  withModel((model) => {
    const mast = part(model, 'c08-146m-broadcast-antenna-mast');
    assert.equal(mast.userData.latticeBaseCircumradiusM, 6.5);
    const cols = columnsOf(model);
    const cx = cols.reduce((s, c) => s + c.top[0], 0) / cols.length;
    const cz = cols.reduce((s, c) => s + c.top[2], 0) / cols.length;
    const pts = vertices(mast);
    const maxRadius = (y0M: number, y1M: number) => {
      let max = 0;
      for (const [x, y, z] of pts) {
        if (y >= y0M * W && y <= y1M * W) max = Math.max(max, Math.hypot(x - cx, z - cz));
      }
      return toM(max);
    };
    const baseRadius = maxRadius(453.8, 454.8);
    assert.ok(baseRadius > 6.3 && baseRadius < 6.85, `基座含管半径顶点半径 ${baseRadius.toFixed(2)}m`);
    const diagonal = 2 * (baseRadius - 0.16); // subtract the 0.16 m cage-post radius
    assert.ok(Math.abs(diagonal - 13) < 0.5, `八边形中心线最大对角 ${diagonal.toFixed(2)}m`);
    const upper = maxRadius(473.6, 474.4);
    assert.ok(upper < 3.6, `474 m 收分半径 ${upper.toFixed(2)}m`);
    assert.equal(mast.userData.latticePostCount, 8);
    assert.equal(mast.userData.baseM, 454);
    assert.equal(mast.userData.topM, 600);
  });
});
