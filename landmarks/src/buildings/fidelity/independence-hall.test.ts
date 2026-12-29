import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 独立厅（independence-hall）现实细节专项测试。
 *
 * 现实依据（均为官方来源：NPS / HABS）：
 * - NPS《Architecture of Independence Hall》：
 *   - 北立面：每个窗上都有 marble keystone、雕刻木檐口、屋顶上“a wooden balustrade stretching between
 *     the chimneys on the roof”，一二层之间有 “marble panels”。
 *   - “The tower consists of a wooden steeple set on top of a three-story brick base.”
 * - NPS《Steeple of Independence Hall》/《Tower and Steeple FAQs》：
 *   - 168 ft 7¼ in = 51.4 m；Strickland 1828 年重建，四面钟，十个层级（Dial Room → Cupola → Lantern → Spire）。
 * - NPS《Architectural Change Over Time》：1776 年两翼外接木棚；1898 年复原翼楼与连廊。
 * - NPS 官方北立面照片（nps-north-facade-chestnut-street.jpg，5883×3922）与南立面照片
 *   （nps-south-facade-steeple.jpg）及 Teaching with Historic Places 的南北立面照：
 *   - 北立面 9 开间（二层 9 樘，一层 8 樘 + 中央平框白门）；南立面中央塔两侧各 3 樘窗；
 *   - 窗为 12-over-12 格窗（每扇 3 列 × 4 行）；
 *   - 白石腰线以上、二层窗下是一排 9 块白色大理石饰板（仅北立面）；
 *   - 窗顶为砖砌平拱 + 一块白色梯形拱心石，没有整条白色过梁；
 *   - 北门只是白色平头门套的双扇门（约 2.6 m 宽），无三角山花与扇形亮窗；
 *   - 每侧连廊为 3 个大圆拱（不是 5 拱）：NPS CLR 亦记作 “open triple-arch arcades”；
 *   - 两翼 5 开间，底层中央开间为白色门（每翼南北各 1 樘，共 4 樘）；
 *   - 屋顶是低坡板岩屋面 + 通长栏杆，两端各一座大砖烟囱；
 *   - 主檐口以上的砖塔第三层收进，有圆瞳窗（放射窗棂）和带三角山花的 12-over-12 窗；
 *   - 钟面为浅色玻璃盘，外绕金色花环，深色刻度/指针；钟楼顶部是栏杆 + 四角瓮，不是三角山花；
 *   - 八角钟亭是 8 个圆拱开间（角部壁柱），钟在开间内。
 * - 美国 NRHP 提名草稿（2023）：建筑 107 ft × 45 ft（≈32.6 × 13.6 m），两层、九开间。
 * - HABS PA-1430 / PA-0939（Library of Congress）：测绘图与照片档案编号。
 */

const UNIT = 0.1;
const MAIN_WIDTH = 32.6 * UNIT;
const TOTAL_HEIGHT = 51.4 * UNIT;

function mesh(model: BuiltArchitecture, name: string): THREE.Mesh {
  const obj = model.root.getObjectByName(`independence-hall:${name}`);
  assert.ok(obj, `缺少独立厅部件 independence-hall:${name}`);
  assert.ok(obj instanceof THREE.Mesh, `independence-hall:${name} 应当是 Mesh`);
  return obj as THREE.Mesh;
}

function bounds(obj: THREE.Object3D): THREE.Box3 {
  obj.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(obj);
}

function size(obj: THREE.Object3D): THREE.Vector3 {
  return bounds(obj).getSize(new THREE.Vector3());
}

function triangleCount(m: THREE.Mesh): number {
  const g = m.geometry;
  return (g.index ? g.index.count : g.attributes.position.count) / 3;
}

/** 把一堆相近的坐标聚成“构件中心线”，用于从合并几何里数窗棂横竖档。 */
function bands(values: number[], tolerance = 0.02): number[][] {
  const sorted = [...new Set(values.map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const value of sorted) {
    const last = groups[groups.length - 1];
    if (!last || value - last[last.length - 1] > tolerance) groups.push([value]);
    else last.push(value);
  }
  return groups;
}

/** 主楼玻璃晶格在指定立面上的竖向边数（每樘窗 2 条边 → 除以 2 即窗数）。 */
function facadeGlassEdges(
  glass: THREE.Mesh,
  range: { xMax: number; yMin: number; yMax: number; zMin?: number; zMax?: number },
): number {
  const pos = glass.geometry.getAttribute('position');
  const xs = new Set<number>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.abs(x) > range.xMax) continue;
    if (y <= range.yMin || y >= range.yMax) continue;
    if (range.zMin !== undefined && z <= range.zMin) continue;
    if (range.zMax !== undefined && z >= range.zMax) continue;
    xs.add(Math.round(x * 1000) / 1000);
  }
  return xs.size;
}

/** 合并几何按 xz 径向距离取最大半径（可只统计 y 范围内的顶点）。 */
function maxXZRadius(obj: THREE.Mesh, cx: number, cz: number, yMax = Infinity): number {
  const pos = obj.geometry.getAttribute('position');
  let maxR = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > yMax) continue;
    maxR = Math.max(maxR, Math.hypot(pos.getX(i) - cx, pos.getZ(i) - cz));
  }
  return maxR;
}

/** 钟体上下界：上端取中轴附近顶点（钟顶环），下端排除吊梁顶点。 */
function bellBodyYBounds(bell: THREE.Mesh, cz: number): { top: number; bottom: number } {
  const pos = bell.geometry.getAttribute('position');
  let top = -Infinity;
  let bottom = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i) - cz);
    const y = pos.getY(i);
    if (r < 0.035) top = Math.max(top, y);
    if (y < 3.522) bottom = Math.min(bottom, y);
  }
  return { top, bottom };
}

/** 四个钟盘面各自的最大径向尺寸：按 N/S/E/W 盘面法向分开统计。 */
function dialFaceRadii(obj: THREE.Mesh, cy: number, cz: number): Record<'N' | 'S' | 'E' | 'W', number> {
  const pos = obj.geometry.getAttribute('position');
  const max: Record<'N' | 'S' | 'E' | 'W', number> = { N: 0, S: 0, E: 0, W: 0 };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const face = x > 0.35 ? 'E' : x < -0.35 ? 'W' : z > cz + 0.35 ? 'N' : 'S';
    const r = face === 'E' || face === 'W' ? Math.hypot(z - cz, y - cy) : Math.hypot(x, y - cy);
    max[face] = Math.max(max[face], r);
  }
  return max;
}

test('总体尺度：主楼 32.6 × 13.6 m（107 × 45 ft），最高点 51.4 m（168 ft 7¼ in）', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const hall = mesh(model, 'c02-central-georgian-brick-hall');
    const s = size(hall);
    assert.ok(Math.abs(s.x - MAIN_WIDTH) < 0.02, `主楼东西宽应 3.26 u（32.6 m），实测 ${s.x.toFixed(3)}`);
    assert.ok(Math.abs(s.z - 13.6 * UNIT) < 0.02, `主楼南北深应 1.36 u（13.6 m），实测 ${s.z.toFixed(3)}`);
    const full = bounds(model.root);
    assert.ok(Math.abs(full.max.y - TOTAL_HEIGHT) < 0.02, `塔尖应到 5.14 u（51.4 m），实测 ${full.max.y.toFixed(3)}`);
    assert.ok(Math.abs(full.min.y) < 0.03, '基座应落在 y=0 地面');
  } finally {
    model.dispose();
  }
});

test('北立面九开间：二层 9 樘、一层 8 樘+中央门；南立面中央塔两侧各 3 樘（几何窗位实测）', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const glass = mesh(model, 'c03-georgian-sash-and-palladian-windows');
    assert.deepEqual(glass.userData.bayCounts, { northUpper: 9, northLower: 8, southUpper: 6, southLower: 6 });

    // 北立面（+Z）：二层 9 樘 = 18 条玻璃竖边，一层 8 樘 = 16 条
    assert.equal(facadeGlassEdges(glass, { xMax: 1.62, yMin: 0.75, yMax: 1.09, zMin: 0.69 }) / 2, 9);
    assert.equal(facadeGlassEdges(glass, { xMax: 1.62, yMin: 0.20, yMax: 0.58, zMin: 0.69 }) / 2, 8);
    // 南立面（−Z）：塔两侧各 3 樘，上下相同，共 6 樘/层 = 12 条玻璃竖边
    assert.equal(facadeGlassEdges(glass, { xMax: 1.62, yMin: 0.75, yMax: 1.09, zMax: -0.66, zMin: -0.72 }) / 2, 6);
    assert.equal(facadeGlassEdges(glass, { xMax: 1.62, yMin: 0.20, yMax: 0.58, zMax: -0.66, zMin: -0.72 }) / 2, 6);
  } finally {
    model.dispose();
  }
});

test('12-over-12 白木格窗：3 列 × 每扇 4 行、上下两扇共 24 格（从合并窗棂几何数出横竖档）', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const glass = mesh(model, 'c03-georgian-sash-and-palladian-windows');
    const sash = glass.userData.sash as { columns: number; rowsPerSash: number; panesPerWindow: number; meetingRail: boolean };
    assert.equal(sash.columns, 3);
    assert.equal(sash.rowsPerSash, 4);
    assert.equal(sash.panesPerWindow, 24);
    assert.equal(sash.meetingRail, true);

    // 取北立面二层偏东的一樘标准窗（x=0.34, y=0.91, w=0.18, h=0.28）的窗棂顶点：
    // 4 条竖向构件（两侧边框 + 2 根竖棂 → 3 列）× 9 条横向构件（上下边框 + 中梃 + 每扇 3 根横棂 → 8 行）。
    const trim = mesh(model, 'c03-georgian-cornice-and-sash-muntins').geometry.getAttribute('position');
    const ys: number[] = [];
    const xs: number[] = [];
    for (let i = 0; i < trim.count; i++) {
      const x = trim.getX(i);
      const y = trim.getY(i);
      const z = trim.getZ(i);
      if (Math.abs(x - 0.34) < 0.105 && y > 0.74 && y < 1.10 && z > 0.69 && z < 0.72) {
        ys.push(y);
        xs.push(x);
      }
    }
    assert.equal(bands(ys).length, 9, '标准窗应有 9 道横档（含中梃），形成 8 行玻璃');
    assert.equal(bands(xs).length, 4, '标准窗应有 4 条竖向构件，形成 3 列玻璃');
  } finally {
    model.dispose();
  }
});

test('北立面一二层之间设 9 块白色大理石饰板（南立面不设），几何计数为 9 块', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const tablets = mesh(model, 'c02-marble-tablets-below-upper-north-windows');
    assert.equal(tablets.userData.tabletCount, 9);
    assert.equal(tablets.userData.northOnly, true);
    assert.equal(triangleCount(tablets), 9 * 12, '合并几何应恰好是 9 个盒体（每盒 12 个三角面）');
    const b = bounds(tablets);
    const s = b.getSize(new THREE.Vector3());
    assert.ok(s.y < 0.08 && s.x > 2.6, '饰板应是薄片状，横向铺满九开间');
    assert.ok(b.min.z > 0.68, '饰板只贴在北立面（+Z）');
    // 南立面（−Z）的同一高度没有白色饰板几何
    const pos = tablets.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) assert.ok(pos.getZ(i) > 0.6, '南立面不应出现饰板');
  } finally {
    model.dispose();
  }
});

test('窗顶是砖砌平拱 + 单块梯形白色大理石墨拱心石，不再有整条白色过梁', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const marble = mesh(model, 'c02-marble-belt-courses-and-keystones');
    assert.equal(marble.userData.continuousWhiteLintel, false);
    assert.match(String(marble.userData.windowHeads), /keystone/i);

    // 标准北窗（x=0.34）窗框顶 y≈1.05：过梁若存在，会在窗顶上方出现一条横跨整窗（宽 0.23）的白木
    const trim = mesh(model, 'c03-georgian-cornice-and-sash-muntins').geometry.getAttribute('position');
    let trimAboveHead = 0;
    for (let i = 0; i < trim.count; i++) {
      const x = trim.getX(i);
      const y = trim.getY(i);
      const z = trim.getZ(i);
      if (Math.abs(x - 0.34) < 0.13 && y > 1.058 && y < 1.10 && z > 0.68) trimAboveHead++;
    }
    assert.equal(trimAboveHead, 0, '窗顶上方不应再有白色木过梁');

    // 石质拱心石在窗顶上方收尖：下端宽≈0.031、上端宽≈0.056，明显窄于整窗
    const mp = marble.geometry.getAttribute('position');
    let bottomMin = Infinity;
    let bottomMax = -Infinity;
    let topMin = Infinity;
    let topMax = -Infinity;
    let keyVerts = 0;
    for (let i = 0; i < mp.count; i++) {
      const x = mp.getX(i);
      const y = mp.getY(i);
      const z = mp.getZ(i);
      if (Math.abs(x - 0.34) < 0.08 && y > 1.05 && y < 1.14 && z > 0.68) {
        keyVerts++;
        if (y < 1.065) {
          bottomMin = Math.min(bottomMin, x);
          bottomMax = Math.max(bottomMax, x);
        }
        if (y > 1.11) {
          topMin = Math.min(topMin, x);
          topMax = Math.max(topMax, x);
        }
      }
    }
    assert.ok(keyVerts > 0, '窗顶应有一块白色石拱心石');
    assert.ok(topMax - topMin > bottomMax - bottomMin + 0.01, '拱心石应上宽下窄（梯形）');
    assert.ok(topMax - topMin < 0.075, '拱心石不应是横跨整窗的白条');
  } finally {
    model.dispose();
  }
});

test('北入口是小型平头白框双扇门（0.264 u ≈ 2.6 m 宽），无三角山花、无扇形亮窗', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const door = mesh(model, 'c03-north-entrance-double-door');
    assert.equal(door.userData.leafCount, 2);
    assert.equal(door.userData.flatCasing, true);
    assert.equal(door.userData.pedimented, false);
    assert.equal(door.userData.fanlight, false);
    const s = size(door);
    assert.ok(s.x > 0.22 && s.x < 0.30, `门套总宽应约 2.6 m（旧版 5 m 门楼过大），实测 ${s.x.toFixed(3)}`);
    assert.ok(s.y > 0.40 && s.y < 0.47, `门套总高应约 4.5 m，实测 ${s.y.toFixed(3)}`);
    assert.ok(s.x / 0.18 > 1.25 && s.x / 0.18 < 1.7, '门套宽应是普通窗宽 0.18 u 的约 1.5 倍');
    // 门扇跨过中央，左右对称
    const b = bounds(door);
    assert.ok(Math.abs((b.min.x + b.max.x) / 2) < 0.01);
  } finally {
    model.dispose();
  }
});

test('东西连廊各为 3 孔半圆砖拱（不是 5 孔），共 6 孔；白石拱心石 12 块、拱脚垫石 16 块', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const wings = mesh(model, 'c08-flanking-five-bay-wings-and-three-arch-arcades');
    assert.equal(wings.userData.arcadeCount, 2);
    assert.equal(wings.userData.archesPerArcade, 3, 'NPS 照片与 CLR 均显示每侧 3 个圆拱');
    assert.equal(wings.userData.totalArcadeArches, 6);

    const stones = mesh(model, 'c08-arcade-keystones-and-imposts');
    assert.equal(stones.userData.keystoneCount, 12, '3 拱 × 2 面 × 2 侧 = 12 块拱心石');
    assert.equal(stones.userData.impostBlockCount, 16, '4 个墩位 × 2 面 × 2 侧 = 16 块拱脚垫石');
    assert.equal(triangleCount(stones), (12 + 16) * 12, '合并几何应恰好为 28 个块体');
  } finally {
    model.dispose();
  }
});

test('屋顶白石栏杆横贯两端烟囱之间（占主楼宽 81%），不再是居中的小望楼', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const bal = mesh(model, 'c03-rooftop-balustrade-between-chimneys');
    const hall = mesh(model, 'c02-central-georgian-brick-hall');
    const hallW = size(hall).x;
    const b = bounds(bal);
    const s = b.getSize(new THREE.Vector3());
    const ratio = s.x / hallW;
    assert.ok(ratio > 0.8 && ratio < 0.95, `栏杆横跨两端之间应约 81% 主楼宽（旧版 56% 的小方框），实测 ${(ratio * 100).toFixed(1)}%`);
    assert.equal(bal.userData.coversBetweenChimneys, true);
    assert.ok((bal.userData.balustersPerLongRun as number) >= 40, '通长栏杆每侧应有一排密集瓶形栏杆柱');
    assert.ok(b.min.z < -0.1 && b.max.z > 0.1, '南北两面都应设栏杆');
    assert.ok(b.max.y > bounds(mesh(model, 'c04-main-hipped-slate-roof')).max.y, '栏杆应立在屋面上方');
  } finally {
    model.dispose();
  }
});

test('两座砖烟囱位于屋顶两端（x≈±1.49 u），顶端高过望栏并带 2 个陶烟道口', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const chimneys = mesh(model, 'c04-two-corbeled-end-chimneys');
    assert.equal(chimneys.userData.chimneyCount, 2);
    assert.equal(chimneys.userData.clayPotsPerChimney, 2);
    const centers = chimneys.userData.centersX as number[];
    assert.equal(centers.length, 2);
    for (const x of centers) assert.ok(Math.abs(x) > 1.3, `烟囱应移到屋顶两端，实测 x=${x}`);
    assert.ok(Math.abs(centers[0] + centers[1]) < 1e-6, '两座烟囱应左右对称');
    const b = bounds(chimneys);
    assert.ok(b.min.x < -1.55 && b.max.x > 1.55, '烟囱总体应覆盖到主楼两端');
    assert.ok(b.max.y > bounds(mesh(model, 'c03-rooftop-balustrade-between-chimneys')).max.y, '烟囱顶应高过望栏');
    const bal = bounds(mesh(model, 'c03-rooftop-balustrade-between-chimneys'));
    assert.ok(centers[0] < bal.min.x && centers[1] > bal.max.x, '栏杆恰好收在两烟囱之间');
  } finally {
    model.dispose();
  }
});

test('主檐口以上的砖塔第三层收进（宽 0.80 u vs 下层 0.98 u），设圆瞳窗（8 辐）与山花券窗', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const tower = mesh(model, 'c05-south-brick-stair-tower');
    const pos = tower.geometry.getAttribute('position');
    let lowerHalf = 0;
    let upperHalf = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = Math.abs(pos.getX(i));
      const y = pos.getY(i);
      if (y < 1.09) lowerHalf = Math.max(lowerHalf, x);
      if (y > 1.3) upperHalf = Math.max(upperHalf, x);
    }
    assert.ok(Math.abs(lowerHalf - 0.49) < 0.01, '下层塔身半宽应 0.49 u');
    assert.ok(Math.abs(upperHalf - 0.40) < 0.01, '第三层塔身应收进到半宽 0.40 u');
    assert.ok(upperHalf / lowerHalf < 0.86, '主檐口以上的砖塔应明显收分');

    const trim = mesh(model, 'c05-brick-tower-third-storey-oculus-pediment-window');
    assert.equal(trim.userData.oculusCount, 1);
    assert.equal(trim.userData.oculusSpokes, 8);
    assert.equal(trim.userData.pedimentedWindowCount, 1);
    assert.equal(trim.userData.setback, true);
    assert.ok(Math.abs(trim.userData.oculusRadiusU - 0.078) < 1e-6);
    const b = bounds(trim);
    assert.ok(b.max.y < 2.45 && b.max.y > 2.35, '第三层装饰最高点是栏杆角瓮（约 2.42 u），低于钟台顶');
    assert.ok(b.min.y < 1.25, '第三层装饰从主檐口线起');
  } finally {
    model.dispose();
  }
});

test('四面钟盘是浅色玻璃盘 + 金色花环 + 深色刻度指针；钟台顶是栏杆角瓮而非三角山花', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const dials = mesh(model, 'c06-four-pale-clock-dials');
    assert.equal(dials.userData.dialCount, 4);
    const dialMat = dials.material as THREE.MeshStandardMaterial;
    assert.ok(dialMat.color.r > 0.7 && dialMat.color.g > 0.7 && dialMat.color.b > 0.65, '钟面应为浅色（NPS 照片为浅色玻璃盘）');

    const gold = mesh(model, 'c07-gilded-weathervane-finial');
    assert.equal(gold.userData.clockWreathCount, 4);
    const goldMat = gold.material as THREE.MeshStandardMaterial;
    assert.ok(goldMat.color.r > 0.7 && goldMat.color.b < 0.5, '钟面花环应呈金色');

    const ink = mesh(model, 'c06-clock-numerals-and-hands');
    assert.equal(ink.userData.hourMarkersPerDial, 12);
    assert.equal(ink.userData.handsPerDial, 2);

    const stage = mesh(model, 'c06-strickland-clock-stage-and-spire');
    assert.equal(stage.userData.triangularClockPediments, 0, 'NPS 照片显示钟台顶部没有三角山花');
    assert.match(String(stage.userData.clockStageTop), /balustrade/i);
  } finally {
    model.dispose();
  }
});

test('八角钟亭是 8 个圆拱开间（角部壁柱），铜钟坐在钟亭内部', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const belfry = mesh(model, 'c06-octagonal-belfry-eight-arches');
    assert.equal(belfry.userData.archCount, 8);
    assert.equal(belfry.userData.octagonal, true);
    assert.equal(belfry.userData.openingShape, 'round-headed');
    assert.equal(belfry.userData.cornerPilasters, 8);
    const bb = bounds(belfry);
    const bs = bb.getSize(new THREE.Vector3());
    assert.ok(Math.abs(bs.x - bs.z) < 1e-6, '八角钟亭的包围盒应呈方形');
    assert.ok(bs.x > 0.7);

    const bell = mesh(model, 'c06-belfry-liberty-bell');
    const bellBox = bounds(bell);
    assert.ok(bellBox.min.x > bb.min.x && bellBox.max.x < bb.max.x, '钟应在八角亭内部');
    assert.ok(bellBox.min.y > bb.min.y && bellBox.max.y < bb.max.y, '钟应挂坐在钟亭内部');
  } finally {
    model.dispose();
  }
});

test('钟亭百年钟（Centennial Bell）：1 座、直径 2.286 m、13,000 lb，保留 legacy 名称且 Liberty Bell 不在亭内', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const bell = mesh(model, 'c06-belfry-liberty-bell');
    assert.equal(bell.userData.bellName, 'Centennial Bell (1876)');
    assert.equal(bell.userData.weightLb, 13000);
    assert.equal(bell.userData.libertyBell, false);
    assert.equal(bell.userData.legacyMeshId, true);
    assert.ok(
      typeof bell.userData.diameterM === 'number' && Math.abs(bell.userData.diameterM - 2.286) < 1e-6,
      'userData 应记录百年钟直径 2.286 m',
    );

    // 全模型只有一座钟体：唯一保留 legacy 名的 c06-belfry-liberty-bell；不得有 Liberty Bell 身份或第二座钟。
    const bellMeshes: THREE.Mesh[] = [];
    const libertyNamed: string[] = [];
    let libertyIdentity = 0;
    model.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (/bell/i.test(obj.name)) bellMeshes.push(obj);
      if (/liberty/i.test(obj.name)) libertyNamed.push(obj.name);
      if (obj.userData?.libertyBell === true || /liberty bell/i.test(String(obj.userData?.bellName ?? ''))) libertyIdentity++;
    });
    assert.equal(bellMeshes.length, 1, '钟亭内应只有 1 座钟体（Centennial Bell）');
    assert.ok(bellMeshes[0] === bell, '唯一钟体应是 c06-belfry-liberty-bell（legacy 名保留）');
    assert.equal(libertyNamed.length, 1, '只允许 legacy 网格名包含 liberty，不得新建 Liberty Bell 几何');
    assert.equal(libertyNamed[0], 'independence-hall:c06-belfry-liberty-bell');
    assert.equal(libertyIdentity, 0, '全模型不得把任何钟标记为 Liberty Bell');

    // 从合并几何实测：剔除吊梁后钟身最大直径 2.286 m（7 ft 6 in），高度按比例约 2.143 m。
    const radius = maxXZRadius(bell, 0, -0.8, 3.522);
    const diameterM = radius * 2 * 10;
    assert.ok(
      Math.abs(diameterM - 2.286) <= 0.02,
      `钟身直径应 2.286 m（NPS Fact Sheet 7 ft 6 in），实测 ${diameterM.toFixed(3)} m`,
    );
    const yb = bellBodyYBounds(bell, -0.8);
    const heightM = (yb.top - yb.bottom) * 10;
    assert.ok(
      Math.abs(heightM - 2.143) <= 0.03,
      `钟身高度应按比例约 2.143 m，实测 ${heightM.toFixed(3)} m`,
    );
    // 钟顶仍接吊梁底（3.55 - 0.048/2 = 3.526 u），缩径不得使钟悬空。
    assert.ok(Math.abs(yb.top - 3.526) <= 0.006, `钟顶应接吊梁底 3.526 u，实测 ${yb.top.toFixed(3)} u`);
  } finally {
    model.dispose();
  }
});

test('四面钟盘浅色盘面按 NPS 10 ft（3.048 m）建模，刻度指针不越出盘面', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const dials = mesh(model, 'c06-four-pale-clock-dials');
    assert.equal(dials.userData.dialCount, 4);
    assert.ok(
      Math.abs(Number(dials.userData.radiusU) - 0.1524) < 1e-6,
      `userData.radiusU 应 0.1524 u（10 ft 半径），实测 ${String(dials.userData.radiusU)}`,
    );
    const cy = 2.6612;
    const cz = -0.8;
    const radii = dialFaceRadii(dials, cy, cz);
    for (const face of ['N', 'S', 'E', 'W'] as const) {
      assert.ok(
        Math.abs(radii[face] - 0.1524) <= 0.001,
        `${face} 面盘面半径应 0.1524 u，实测 ${radii[face].toFixed(4)} u`,
      );
      const diameterM = radii[face] * 2 * 10;
      assert.ok(
        Math.abs(diameterM - 3.048) <= 0.03,
        `${face} 面盘面直径应 3.048 m（10 ft），实测 ${diameterM.toFixed(3)} m`,
      );
    }
    // 刻度、指针与轴同样按比例缩小，全部留在浅色盘面内（留 0.004 u 边缘）。
    const ink = mesh(model, 'c06-clock-numerals-and-hands');
    const inkRadii = dialFaceRadii(ink, cy, cz);
    for (const face of ['N', 'S', 'E', 'W'] as const) {
      assert.ok(
        inkRadii[face] <= radii[face] - 0.004,
        `${face} 面刻度/指针最大半径 ${inkRadii[face].toFixed(4)} u 应留在盘面 ${radii[face].toFixed(4)} u 内`,
      );
    }
  } finally {
    model.dispose();
  }
});

test('两翼为五开间、底层中央开间为白色门（两翼共 4 门）；普通窗总数因减 4 樘门而变为 66', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const wings = mesh(model, 'c08-flanking-five-bay-wings-and-three-arch-arcades');
    assert.equal(wings.userData.wingCount, 2);
    assert.equal(wings.userData.bayCountPerWing, 5);
    const doors = mesh(model, 'c08-wing-centre-doors');
    assert.equal(doors.userData.doorCount, 4);
    assert.equal(doors.userData.centreBay, true);
    assert.equal(triangleCount(doors), 4 * 4 * 12, '4 樘门 × 4 个盒体（门扇+2 侧框+门楣）');
    const db = bounds(doors);
    assert.ok(db.min.x < -2.5 && db.max.x > 2.5, '门分布在东西两翼的南北两面');

    const glass = mesh(model, 'c03-georgian-sash-and-palladian-windows');
    assert.equal(glass.userData.regularWindowCount, 66, '主楼 29 + 砖塔 1 + 两翼 36 = 66 樘普通格窗');
  } finally {
    model.dispose();
  }
});

test('材质分层：红砖、白木饰、灰色板岩、青铜钟与金色尖顶的色相/粗糙度/金属度可辨', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const brick = mesh(model, 'c02-central-georgian-brick-hall').material as THREE.MeshStandardMaterial;
    assert.ok(brick.color.r > brick.color.g * 1.4 && brick.color.r > brick.color.b * 1.4, '砖应偏红褐');
    assert.ok(brick.roughness > 0.8, '砖应粗糙');
    const trim = mesh(model, 'c03-georgian-cornice-and-sash-muntins').material as THREE.MeshStandardMaterial;
    assert.ok(trim.color.r > 0.8 && trim.color.g > 0.8 && trim.color.b > 0.75, '白色木饰应接近白色');
    assert.ok(trim.roughness < 0.7);
    const slate = mesh(model, 'c04-main-hipped-slate-roof').material as THREE.MeshStandardMaterial;
    assert.ok(slate.color.r < 0.4 && slate.color.g < 0.4, '屋面应为深灰板岩');
    const bell = mesh(model, 'c06-belfry-liberty-bell').material as THREE.MeshStandardMaterial;
    assert.ok(bell.metalness > 0.5, '钟应为金属');
    const gold = mesh(model, 'c07-gilded-weathervane-finial').material as THREE.MeshStandardMaterial;
    assert.ok(gold.metalness > 0.6 && gold.color.r > gold.color.b * 1.8, '塔顶/花环应为金色金属');
  } finally {
    model.dispose();
  }
});

test('历史范围：表达 1898 年复原外观 + 1828 钟塔，不把 1776 木棚/初代木尖塔误作现存构件', () => {
  const model = buildArchitectureModel('independence-hall');
  try {
    const hall = mesh(model, 'c02-central-georgian-brick-hall');
    const scope = hall.userData.historicalScope as {
      representedExterior: string;
      mainBlockCompleted: number;
      steepleRebuilt: number;
      wingsAndArcadesReconstructed: number;
      excluded1776Elements: string[];
    };
    assert.equal(scope.mainBlockCompleted, 1753);
    assert.equal(scope.steepleRebuilt, 1828);
    assert.equal(scope.wingsAndArcadesReconstructed, 1898);
    assert.match(scope.representedExterior, /1898-restored/);
    assert.ok(scope.excluded1776Elements.some((item) => /shed/i.test(item)), '应注明 1776 年木棚不属于现存外观');
    const names: string[] = [];
    model.root.traverse((obj) => {
      if (obj.name) names.push(obj.name);
    });
    assert.ok(!names.some((name) => /shed/i.test(name)), '模型不应虚构 1776 年已不存在的木棚');
    // 顶部是 1828 年 51.4 m 的斯特里克兰尖塔，而不是 1750 年代约 120 ft 的初代尖塔
    assert.ok(Math.abs(bounds(model.root).max.y - TOTAL_HEIGHT) < 0.02);
  } finally {
    model.dispose();
  }
});
