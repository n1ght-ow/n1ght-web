import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'canton-tower:';
const W = 0.016; // world units per metre (600 m -> 9.60 u)
const toMetres = (world: number) => world / W;

type Vec3 = [number, number, number];
type XZ = [number, number];
type ColumnPath = { base: Vec3; top: Vec3 };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('canton-tower');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function objectNamed(model: BuiltArchitecture, suffix: string): THREE.Object3D {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object, `缺少广州塔构件 ${suffix}`);
  return object;
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = objectNamed(model, suffix);
  assert.ok(object instanceof THREE.Mesh, `${suffix} 应为 Mesh`);
  return object;
}

function vertices(mesh: THREE.Mesh): Vec3[] {
  const pos = mesh.geometry.getAttribute('position');
  const list: Vec3[] = [];
  for (let i = 0; i < pos.count; i += 1) list.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  return list;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function columnsOf(model: BuiltArchitecture): ColumnPath[] {
  const cols = part(model, 'c05-twenty-four-inclined-cfst-columns');
  const paths = cols.userData.columns as ColumnPath[];
  assert.equal(paths.length, 24);
  return paths;
}

/** Connected components of a merged non-shared geometry (each tube / tread is closed). */
function componentGroups(mesh: THREE.Mesh, weld = true): number[][] {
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
  // Cylinder / box / sphere primitives duplicate vertices at seams and caps.  Weld by
  // position first so one physical member is one component again.
  if (weld) {
    const seen = new Map<string, number>();
    for (let i = 0; i < attr.count; i += 1) {
      const key = `${Math.round(attr.getX(i) / 1e-5)},${Math.round(attr.getY(i) / 1e-5)},${Math.round(attr.getZ(i) / 1e-5)}`;
      const first = seen.get(key);
      if (first === undefined) seen.set(key, i);
      else union(first, i);
    }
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

function triangleCount(mesh: THREE.Mesh): number {
  const index = mesh.geometry.index;
  return (index ? index.count : mesh.geometry.getAttribute('position').count) / 3;
}

function fitPlane(points: Vec3[]): { a: number; b: number; c: number } {
  const mx = mean(points.map((p) => p[0]));
  const my = mean(points.map((p) => p[1]));
  const mz = mean(points.map((p) => p[2]));
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  let sxy = 0;
  let szy = 0;
  for (const [x, y, z] of points) {
    const dx = x - mx;
    const dy = y - my;
    const dz = z - mz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
    sxy += dx * dy;
    szy += dz * dy;
  }
  const det = sxx * szz - sxz * sxz;
  assert.ok(Math.abs(det) > 1e-12, '点集退化，无法拟合平面');
  const b = (sxy * szz - szy * sxz) / det;
  const c = (szy * sxx - sxy * sxz) / det;
  const a = my - b * mx - c * mz;
  return { a, b, c };
}

/** Principal (major) axis of an elliptical point cloud in the XZ plane. */
function principalAngle(points: XZ[]): number {
  const mx = mean(points.map((p) => p[0]));
  const mz = mean(points.map((p) => p[1]));
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const [x, z] of points) {
    const dx = x - mx;
    const dz = z - mz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
  }
  return 0.5 * Math.atan2(2 * sxz, sxx - szz);
}

function angleDiffModPi(a: number, b: number): number {
  const d = Math.abs(a - b) % Math.PI;
  return Math.min(d, Math.PI - d);
}

function columnsAtHeight(cols: ColumnPath[], yWorld: number): XZ[] {
  return cols.map(({ base, top }) => {
    const t = THREE.MathUtils.clamp((yWorld - base[1]) / (top[1] - base[1]), 0, 1);
    return [
      THREE.MathUtils.lerp(base[0], top[0], t),
      THREE.MathUtils.lerp(base[2], top[2], t),
    ] as XZ;
  });
}

/** Outside width of the 24 Ø2.0→1.2 m CFST columns at one elevation (metres). */
function sectionWidths(cols: ColumnPath[], elevationM: number): { shortM: number; longM: number } {
  const y = elevationM * W;
  const points = columnsAtHeight(cols, y);
  const ts = cols.map(({ base, top }) => (y - base[1]) / (top[1] - base[1]));
  const tubeDiameter = 2.0 + (1.2 - 2.0) * mean(ts);
  let short = Infinity;
  let long = 0;
  for (let a = 0; a < Math.PI / 2; a += Math.PI / 720) {
    let lo = Infinity;
    let hi = -Infinity;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (const [x, z] of points) {
      const u = x * ca + z * sa;
      lo = Math.min(lo, u);
      hi = Math.max(hi, u);
    }
    const width = toMetres(hi - lo);
    short = Math.min(short, width);
    long = Math.max(long, width);
  }
  return { shortM: short + tubeDiameter, longM: long + tubeDiameter };
}

function ringMeshes(model: BuiltArchitecture): THREE.Mesh[] {
  const group = objectNamed(model, 'c06-elliptical-ring-beams');
  return group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
}

test('总高 600 m = 454 m 主体 + 146 m 天线，桅杆从 454 m 甲板中心升到 600 m', () => {
  withModel((model) => {
    const full = bounds(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(toMetres(full.y) - 600) < 0.4, `总高 ${toMetres(full.y).toFixed(1)}m`);
    const mast = part(model, 'c08-146m-broadcast-antenna-mast');
    const mastBox = bounds(mast);
    assert.ok(Math.abs(toMetres(mastBox.min.y) - 454) < 0.7, '天线应从 454 m 起');
    assert.ok(Math.abs(toMetres(mastBox.max.y) - 600) < 0.3, '天线尖端应为 600 m');
    assert.equal(mast.userData.heightM, 146);
    const cols = columnsOf(model);
    assert.ok(Math.abs(toMetres(mean(cols.map((c) => c.top[1]))) - 454) < 0.2, '塔冠中心甲板应为 454 m');
    const deck = part(model, 'c07-tilted-rooftop-observation-deck');
    assert.equal(deck.userData.centerElevationM, 454);
  });
});

test('24 根直斜柱的柱位在 80×60 m 底椭圆与 54×40.5 m 顶椭圆之间扭转 135°', () => {
  withModel((model) => {
    const cols = columnsOf(model);
    const mesh = part(model, 'c05-twenty-four-inclined-cfst-columns');
    assert.equal(mesh.userData.columnCount, 24);
    assert.equal(componentGroups(mesh).length, 24);
    assert.equal(mesh.userData.bottomDiameterM, 2.0);
    assert.equal(mesh.userData.topDiameterM, 1.2);
    assert.equal(mesh.userData.twistDeg, 135);

    const baseX = cols.map((c) => c.base[0]);
    const baseZ = cols.map((c) => c.base[2]);
    const topX = cols.map((c) => c.top[0]);
    const topZ = cols.map((c) => c.top[2]);
    const baseRx = (Math.max(...baseX) - Math.min(...baseX)) / 2;
    const baseRz = (Math.max(...baseZ) - Math.min(...baseZ)) / 2;
    const topRx = (Math.max(...topX) - Math.min(...topX)) / 2;
    const topRz = (Math.max(...topZ) - Math.min(...topZ)) / 2;
    assert.ok(Math.abs(toMetres(baseRx * 2) - 80) < 0.1);
    assert.ok(Math.abs(toMetres(baseRz * 2) - 60) < 0.1);
    assert.ok(Math.abs(toMetres(topRx * 2) - 54) < 0.1);
    assert.ok(Math.abs(toMetres(topRz * 2) - 40.5) < 0.1);

    const baseCx = (Math.max(...baseX) + Math.min(...baseX)) / 2;
    const baseCz = (Math.max(...baseZ) + Math.min(...baseZ)) / 2;
    const topCx = (Math.max(...topX) + Math.min(...topX)) / 2;
    const topCz = (Math.max(...topZ) + Math.min(...topZ)) / 2;
    for (let i = 0; i < 24; i += 1) {
      const b = cols[i].base;
      const t = cols[i].top;
      const phiBase = Math.atan2((b[2] - baseCz) / baseRz, (b[0] - baseCx) / baseRx);
      const phiTop = Math.atan2((t[2] - topCz) / topRz, (t[0] - topCx) / topRx);
      let delta = (phiTop - phiBase) % (Math.PI * 2);
      if (delta < 0) delta += Math.PI * 2;
      assert.ok(Math.abs(delta - (135 * Math.PI) / 180) < 0.03, `第 ${i + 1} 柱扭转 ${(delta * 180 / Math.PI).toFixed(1)}°`);
    }
    // 顶部椭圆中心相对底部偏移 9 m（西北象限），这正是“上下椭圆圆心相错”的偏心。
    const offset = Math.hypot(topCx - baseCx, topCz - baseCz);
    assert.ok(Math.abs(toMetres(offset) - 9) < 0.2, `顶椭圆偏心 ${toMetres(offset).toFixed(2)}m`);
    assert.ok(topCx < 0 && topCz > 0, '顶椭圆中心应偏向西北');
  });
});

test('腰部收于约 279 m，含钢管外径约 20.0×26.1 m，与公开 20.65×27.5 m 同量级', () => {
  withModel((model) => {
    const cols = columnsOf(model);
    let best = { elevation: 0, shortM: Infinity, longM: 0 };
    for (let e = 160; e <= 380; e += 0.25) {
      const width = sectionWidths(cols, e);
      if (width.shortM < best.shortM) best = { elevation: e, ...width };
    }
    assert.ok(Math.abs(best.elevation - 278.8) < 4, `最细处在 ${best.elevation.toFixed(1)}m`);
    assert.ok(Math.abs(best.shortM - 20.65) < 1.3, `短向 ${best.shortM.toFixed(2)}m`);
    assert.ok(Math.abs(best.longM - 27.5) < 2.0, `长向 ${best.longM.toFixed(2)}m`);
    const at200 = sectionWidths(cols, 200);
    const at360 = sectionWidths(cols, 360);
    assert.ok(best.shortM < at200.shortM - 2, '腰部应明显窄于 200 m 截面');
    assert.ok(best.shortM < at360.shortM - 1, '腰部应明显窄于腰部以上截面');
  });
});

test('46 道环梁都落在 15.5° 南高北低的倾斜平面上，而不是水平圆环', () => {
  withModel((model) => {
    const rings = ringMeshes(model);
    assert.equal(rings.length, 46);
    const group = objectNamed(model, 'c06-elliptical-ring-beams');
    assert.equal(group.userData.ringCount, 46);
    assert.equal(group.userData.tiltDeg, 15.5);
    for (const ring of rings) {
      assert.ok(/c06-ring-beam-\d{2}$/.test(ring.name));
      assert.equal(ring.userData.tiltDeg, 15.5);
      const fit = fitPlane(vertices(ring));
      const slope = Math.hypot(fit.b, fit.c);
      const angle = (Math.atan(slope) * 180) / Math.PI;
      assert.ok(Math.abs(angle - 15.5) < 0.5, `${ring.name} 平面倾角 ${angle.toFixed(2)}°`);
      assert.ok(fit.b > 0.2, `${ring.name} 应南(+X)高北低`);
      const box = bounds(ring);
      assert.ok(toMetres(box.max.y - box.min.y) > 3, `${ring.name} 应有明显高差`);
    }
  });
});

test('环梁间距并非等分：腰部间距收紧、两端放宽（公开约 8–10 m 且靠腰更密）', () => {
  withModel((model) => {
    const rings = ringMeshes(model);
    const fitted = rings
      .map((ring) => ({ a: fitPlane(vertices(ring)).a, level: ring.userData.levelM as number }))
      .sort((p, q) => p.level - q.level);
    const gaps = fitted.slice(1).map((entry, i) => entry.level - fitted[i].level);
    assert.equal(gaps.length, 45);
    assert.ok(Math.abs(mean(gaps) - (454 - 22) / 45) < 0.35, `平均间距 ${mean(gaps).toFixed(2)}m`);
    const minGap = Math.min(...gaps);
    const maxGap = Math.max(...gaps);
    assert.ok(minGap > 7 && minGap < 8.6, `最小间距 ${minGap.toFixed(2)}m`);
    assert.ok(maxGap > 9.8 && maxGap < 11.2, `最大间距 ${maxGap.toFixed(2)}m`);
    assert.ok(maxGap / minGap > 1.25, '上下端应明显疏于腰部');
    const minIndex = gaps.indexOf(minGap);
    const waistElevation = (fitted[minIndex].level + fitted[minIndex + 1].level) / 2;
    assert.ok(waistElevation > 245 && waistElevation < 320, `最密处应在腰部 (${waistElevation.toFixed(1)}m)`);
    assert.ok(gaps[0] > minGap + 1 && gaps[gaps.length - 1] > minGap + 1);
    // 斜率拟合的 intercept 也给出同样的疏密节奏，避免只信 userData 的声明。
    const byGeometry = [...fitted].sort((p, q) => p.a - q.a);
    const geomGaps = byGeometry.slice(1).map((entry, i) => (entry.a - byGeometry[i].a) / W);
    assert.ok(Math.abs(Math.min(...geomGaps) - minGap) < 0.2);
  });
});

test('每个网格间都有两组反向斜撑，组成完整双向 X 斜交网格（各 1080 根）', () => {
  withModel((model) => {
    const a = part(model, 'c06-counter-helical-diagonal-bracing-a');
    const b = part(model, 'c06-counter-helical-diagonal-bracing-b');
    const bayCount = 45 * 24;
    for (const [mesh, family] of [[a, 'ascending'], [b, 'descending']] as Array<[THREE.Mesh, string]>) {
      assert.equal(mesh.userData.braceCount, bayCount);
      assert.equal(mesh.userData.braceFamily, family);
      // 每根斜撑是带上下封盖的 6 边圆钢管：24 个三角面。两组都应正好 1080 根。
      assert.equal(triangleCount(mesh), bayCount * 24, `${family} 根数`);
    }
    assert.equal(a.userData.braceCount + b.userData.braceCount, 2160);
    assert.equal(vertices(a).length, vertices(b).length);
    const ba = bounds(a);
    const bb = bounds(b);
    assert.ok(Math.abs(ba.min.y - bb.min.y) < 0.02 && Math.abs(ba.max.y - bb.max.y) < 0.02,
      '两组斜撑应覆盖同一组 45 个节间');
    assert.ok(ba.min.y < 454 * W && ba.max.y > 454 * W, '斜撑应贯穿整个塔身');
  });
});

test('24×46 = 1104 个柱-环交点都设有加粗焊接节点套筒', () => {
  withModel((model) => {
    const nodes = part(model, 'c09-1104-welded-node-collars');
    assert.equal(nodes.userData.nodeCount, 1104);
    assert.equal(nodes.userData.perColumn, 46);
    const groups = componentGroups(nodes);
    assert.equal(groups.length, 1104, '1104 个节点套筒应是 1104 件独立几何');
    const host = part(model, 'c05-twenty-four-inclined-cfst-columns');
    assert.equal(host.userData.columnCount * ringMeshes(model).length, 1104);
  });
});

test('454 m 斜切塔冠为 15.5° 斜面（约 15 m 高差），16 个 Ø3.2 m 球舱等距环绕', () => {
  withModel((model) => {
    const cols = columnsOf(model);
    const tops = cols.map((c) => c.top);
    const fit = fitPlane(tops);
    const angle = (Math.atan(Math.hypot(fit.b, fit.c)) * 180) / Math.PI;
    assert.ok(Math.abs(angle - 15.5) < 0.35, `塔冠倾角 ${angle.toFixed(2)}°`);
    const ys = tops.map((p) => toMetres(p[1]));
    const high = Math.max(...ys);
    const low = Math.min(...ys);
    assert.ok(Math.abs(high - 461.5) < 0.4, `最高 ${high.toFixed(1)}m`);
    assert.ok(Math.abs(low - 446.5) < 0.4, `最低 ${low.toFixed(1)}m`);
    assert.ok(Math.abs(high - low - 15) < 0.4, '塔冠高差约 15 m');
    assert.ok(Math.abs(mean(ys) - 454) < 0.05, '塔冠中心高程 454 m');
    const deck = part(model, 'c07-tilted-rooftop-observation-deck');
    assert.equal(deck.userData.tiltDeg, 15.5);
    assert.equal(deck.userData.centerElevationM, 454);
    assert.ok(Math.abs((deck.userData.dropM as number) - 15) < 0.2);

    const bubble = part(model, 'c07-bubble-tram-glass-gondolas');
    assert.equal(bubble.userData.cabinCount, 16);
    assert.equal(bubble.userData.cabinDiameterM, 3.2);
    const groups = componentGroups(bubble);
    assert.equal(groups.length, 16);
    const pos = bubble.geometry.getAttribute('position');
    for (const group of groups) {
      const xs = group.map((i) => pos.getX(i));
      const ys2 = group.map((i) => pos.getY(i));
      const zs = group.map((i) => pos.getZ(i));
      const diameter = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys2) - Math.min(...ys2), Math.max(...zs) - Math.min(...zs));
      assert.ok(Math.abs(toMetres(diameter) - 3.2) < 0.08, `球舱直径 ${toMetres(diameter).toFixed(2)}m`);
    }
    const centres = bubble.userData.cabinCentres as number[][];
    assert.equal(centres.length, 16);
    const cx = mean(tops.map((t) => t[0]));
    const cz = mean(tops.map((t) => t[2]));
    const angles = centres
      .map((p) => Math.atan2((p[2] - cz) / (20.25 * 1.04), (p[0] - cx) / (27 * 1.04)))
      .sort((p, q) => p - q);
    for (let i = 0; i < 16; i += 1) {
      const next = angles[(i + 1) % 16] + (i === 15 ? Math.PI * 2 : 0);
      const gapDeg = ((next - angles[i]) * 180) / Math.PI;
      assert.ok(Math.abs(gapDeg - 22.5) < 0.4, `球舱角距 ${gapDeg.toFixed(2)}°`);
    }
  });
});

test('五个玻璃功能区按官方标高重排：A 至 32.8、B 84.8–121.2、C 147.2–168、D 334.4–350.2、E 376–459.2 m', () => {
  withModel((model) => {
    const zones: Array<{ id: string; fromM: number; toM: number; floors: number }> = [
      { id: 'a', fromM: 0, toM: 32.8, floors: 8 },
      { id: 'b', fromM: 84.8, toM: 121.2, floors: 7 },
      { id: 'c', fromM: 147.2, toM: 168.0, floors: 4 },
      { id: 'd', fromM: 334.4, toM: 350.2, floors: 3 },
      { id: 'e', fromM: 376.0, toM: 459.2, floors: 15 },
    ];
    for (const zone of zones) {
      const skin = part(model, `c03-zone-${zone.id}-glazed-skin`);
      const box = bounds(skin);
      assert.ok(Math.abs(toMetres(box.min.y) - zone.fromM) < 0.15, `${zone.id} 底 ${toMetres(box.min.y).toFixed(1)}m`);
      assert.ok(Math.abs(toMetres(box.max.y) - zone.toM) < 0.15, `${zone.id} 顶 ${toMetres(box.max.y).toFixed(1)}m`);
      assert.equal(skin.userData.zoneId, zone.id.toUpperCase());
      assert.equal(skin.userData.floors, zone.floors);
      const bands = part(model, `c03-zone-${zone.id}-mullions-and-floor-bands`);
      assert.equal(bands.userData.floorCount, zone.floors + 1);
      assert.equal(bands.userData.mullionCount, 24);
    }
    const group = objectNamed(model, 'c03-enclosed-glazed-functional-pods');
    assert.equal(group.userData.zoneCount, 5);
    assert.equal(group.userData.useFloors, 37);
    assert.equal(zones.reduce((sum, zone) => sum + zone.floors, 0), 37);
    assert.equal(part(model, 'c03-zone-a-glazed-skin').userData.officialFromM, -10);
    // 168–334.4 m 是镂空段（栈道所在），不得被任何玻璃功能区填满。
    for (const zone of zones) {
      assert.ok(!(zone.toM > 168 && zone.fromM < 334.4), `${zone.id} 不应侵入镂空段`);
    }
  });
});

test('玻璃幕墙截面随斜交柱网逐段转角（不再是固定轴对齐圆筒）', () => {
  withModel((model) => {
    const cols = columnsOf(model);
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      const skin = part(model, `c03-zone-${id}-glazed-skin`);
      const pos = skin.geometry.getAttribute('position');
      let minY = Infinity;
      for (let i = 0; i < pos.count; i += 1) minY = Math.min(minY, pos.getY(i));
      const ring: XZ[] = [];
      for (let i = 0; i < pos.count; i += 1) {
        if (pos.getY(i) <= minY + 1e-6) ring.push([pos.getX(i), pos.getZ(i)]);
      }
      assert.ok(ring.length >= 24, `${id} 底边应有完整幕墙周长`);
      const glassAngle = principalAngle(ring);
      const latticeAngle = principalAngle(columnsAtHeight(cols, minY));
      assert.ok(angleDiffModPi(glassAngle, latticeAngle) < 0.045,
        `${id} 幕墙底边应跟随此处柱网的椭圆转角`);
    }
  });
});

test('核心筒 17×14 m 居中于塔顶轴线：相对底座偏心 9.3 m、竖直向上、长轴北偏西 18°', () => {
  withModel((model) => {
    const core = part(model, 'c02-elliptical-concrete-core');
    const box = bounds(core);
    assert.ok(Math.abs(toMetres(box.min.y)) < 0.05);
    assert.ok(Math.abs(toMetres(box.max.y) - 454) < 0.2, '核心筒高 454 m');
    const centre = box.getCenter(new THREE.Vector3());
    const offset = Math.hypot(centre.x, centre.z);
    assert.ok(Math.abs(toMetres(offset) - 9.3) < 0.15, `核心筒偏心 ${toMetres(offset).toFixed(2)}m`);
    assert.ok(centre.x < 0 && centre.z > 0, '核心筒应偏在西北象限');
    assert.equal(core.userData.eccentricityM, 9.3);

    const pts = vertices(core);
    const angle = principalAngle(pts.map((p) => [p[0], p[2]] as XZ));
    const expected = Math.PI - (18 * Math.PI) / 180; // 以 +X=南、+Z=西，北偏西 18°
    assert.ok(angleDiffModPi(angle, expected) < 0.03, `核心筒长轴 ${((angle * 180) / Math.PI).toFixed(1)}°`);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    let uMin = Infinity;
    let uMax = -Infinity;
    let vMin = Infinity;
    let vMax = -Infinity;
    for (const [x, , z] of pts) {
      const u = x * ca + z * sa;
      const v = -x * sa + z * ca;
      uMin = Math.min(uMin, u);
      uMax = Math.max(uMax, u);
      vMin = Math.min(vMin, v);
      vMax = Math.max(vMax, v);
    }
    assert.ok(Math.abs(toMetres(uMax - uMin) - 17) < 0.2);
    assert.ok(Math.abs(toMetres(vMax - vMin) - 14) < 0.2);

    // 底、顶截面中心相同：核心筒是笔直向上的，不随外筒扭转。
    const bottom = pts.filter((p) => p[1] <= box.min.y + 1e-4);
    const top = pts.filter((p) => p[1] >= box.max.y - 1e-4);
    const bcx = mean(bottom.map((p) => p[0]));
    const bcz = mean(bottom.map((p) => p[2]));
    const tcx = mean(top.map((p) => p[0]));
    const tcz = mean(top.map((p) => p[2]));
    assert.ok(Math.hypot(tcx - bcx, tcz - bcz) < 0.002, '核心筒应上下同轴、竖直');
  });
});

test('146 m 天线改为八边形格构基座 + 多级收分钢桅杆，底部外接半径约 6.5 m（最大对角约 13 m）而不是粗圆柱', () => {
  withModel((model) => {
    const mast = part(model, 'c08-146m-broadcast-antenna-mast');
    const cols = columnsOf(model);
    const centreX = mean(cols.map((c) => c.top[0]));
    const centreZ = mean(cols.map((c) => c.top[2]));
    const pts = vertices(mast);
    const maxRadiusInBand = (y0M: number, y1M: number) => {
      let max = 0;
      for (const [x, y, z] of pts) {
        if (y >= y0M * W && y <= y1M * W) max = Math.max(max, Math.hypot(x - centreX, z - centreZ));
      }
      return toMetres(max);
    };
    const cageBase = maxRadiusInBand(453.8, 454.8);
    const upper = maxRadiusInBand(517.6, 518.4);
    const tip = maxRadiusInBand(599.5, 600.5);
    assert.ok(cageBase > 6.2 && cageBase < 7.1, `格构基座半径 ${cageBase.toFixed(2)}m`);
    assert.ok(upper < 3.5, `480 m 处收分半径 ${upper.toFixed(2)}m`);
    assert.ok(tip < 1.0, `顶端细杆半径 ${tip.toFixed(2)}m`);
    assert.ok(cageBase > tip * 4, '桅杆应明显收分');
    assert.equal(mast.userData.latticePostCount, 8);
    assert.equal(mast.userData.baseM, 454);
    assert.equal(mast.userData.topM, 600);
    assert.ok(componentGroups(mast, false).length > 60, '格构基座应为多杆件而非实心圆柱');
    const bands = part(model, 'c08-mast-red-white-bands');
    assert.equal(componentGroups(bands).length, 4);
    assert.ok(toMetres(bounds(bands).min.y) > 560, '红白航空带应位于桅杆上段');
  });
});

test('488 m 云霄观景台（177 m²）与 455–485 m 极速云霄双轨都是真实构件', () => {
  withModel((model) => {
    const lookout = part(model, 'c08-488m-outdoor-lookout');
    const lb = bounds(lookout);
    assert.ok(Math.abs(toMetres(lb.min.y) - 488) < 0.08, '观景台面高 488 m');
    assert.equal(lookout.userData.floorElevationM, 488);
    assert.equal(lookout.userData.areaM2, 177);
    const ri = lookout.userData.innerRadiusM as number;
    const ro = lookout.userData.outerRadiusM as number;
    assert.ok(Math.abs(Math.PI * (ro * ro - ri * ri) - 177) < 1.2, '环形平台面积应为 177 m²');
    assert.ok(ri < ro && ri >= 2.8, '内孔要套在天线桅杆之外');
    assert.ok(toMetres(lb.max.y) > 489, '观景台应有护栏');

    const sky = part(model, 'c08-sky-drop-rails-and-carriage');
    const sb = bounds(sky);
    assert.equal(sky.userData.fromM, 455);
    assert.equal(sky.userData.toM, 485);
    assert.ok(Math.abs(toMetres(sb.min.y) - 455) < 0.12);
    assert.ok(Math.abs(toMetres(sb.max.y) - 485) < 0.12);
    assert.ok(componentGroups(sky).length >= 3, '轨道、横撑与座椅车应可辨');
  });
});

test('蜘蛛侠栈道 168–334.4 m、1088 级踏步、16 圈，并紧贴 9.3 m 偏心的核心筒', () => {
  withModel((model) => {
    const stair = part(model, 'c04-spider-walk-helical-staircase');
    const sb = bounds(stair);
    assert.ok(Math.abs(toMetres(sb.min.y) - 168) < 0.2);
    assert.ok(Math.abs(toMetres(sb.max.y) - 334.4) < 0.2);
    assert.equal(stair.userData.fromM, 168);
    assert.equal(stair.userData.toM, 334.4);
    assert.equal(stair.userData.stepCount, 1088);
    assert.equal(stair.userData.turns, 16);
    assert.equal(componentGroups(stair).length, 1088, '应有 1088 块独立踏步');

    const core = bounds(part(model, 'c02-elliptical-concrete-core')).getCenter(new THREE.Vector3());
    const sc = sb.getCenter(new THREE.Vector3());
    const offset = Math.hypot(sc.x - core.x, sc.z - core.z);
    assert.ok(toMetres(offset) < 0.5, '栈道应绕偏心核心筒，而不是绕世界原点');
    assert.ok(toMetres(Math.hypot(core.x, core.z)) > 8.5);
    const glass = part(model, 'c04-stair-glass-floor-panels');
    assert.equal(glass.userData.panelCount, 90);
    assert.equal(componentGroups(glass).length, 90);
    assert.ok(part(model, 'c04-spider-walk-handrails').userData.railElevationM === 1.1);
  });
});

test('白色钢管、蓝灰玻璃与暖/冷夜景发光仍分属正确材质，斜撑不再被涂成深蓝灰', () => {
  withModel((model) => {
    const cols = part(model, 'c05-twenty-four-inclined-cfst-columns');
    const ring = ringMeshes(model)[0];
    const brace = part(model, 'c06-counter-helical-diagonal-bracing-a');
    const colMat = cols.material as THREE.MeshStandardMaterial;
    const braceMat = brace.material as THREE.MeshStandardMaterial;
    assert.ok(colMat instanceof THREE.MeshStandardMaterial);
    assert.ok(braceMat instanceof THREE.MeshStandardMaterial);
    assert.equal(cols.material, ring.material, '柱与环梁应采用同一种白色钢管材质');
    assert.ok(colMat.metalness > 0.6 && colMat.roughness < 0.4);
    const luminance = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    assert.ok(luminance(braceMat.color) > luminance(colMat.color) * 0.75, '斜撑也应是浅白钢管');
    assert.notEqual(braceMat, colMat);

    const glassMesh = part(model, 'c03-zone-b-glazed-skin');
    const glassMat = glassMesh.material as THREE.MeshStandardMaterial;
    assert.ok(glassMat instanceof THREE.MeshStandardMaterial);
    assert.ok(glassMat.color.b > glassMat.color.r, '玻璃应偏蓝灰');
    assert.ok(glassMat.roughness < 0.3);
    model.applyNightGlow(0);
    const day = glassMat.emissiveIntensity;
    model.applyNightGlow(1);
    const night = glassMat.emissiveIntensity;
    assert.ok(night > day * 2, '夜间功能区应点亮');
    assert.ok(glassMat.emissive.r > glassMat.emissive.b, '观景厅夜景应偏暖');
    const bubbleMat = part(model, 'c07-bubble-tram-glass-gondolas').material as THREE.MeshStandardMaterial;
    assert.ok(bubbleMat.emissive.b > bubbleMat.emissive.r, '球舱夜景应偏冷蓝');
  });
});
