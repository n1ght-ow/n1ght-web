import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 福建土楼承启楼（chengqi-tulou）现实细节回归测试。
 *
 * 依据（详见 artifacts/landmarks/local/fidelity-20261218/chengqi-tulou/audit.md）：
 * - 73 m 外径、16.4 m 外环生土墙、四重同心环：外环四层 72 开间、二环二层 40 开间、
 *   三环单层 32 开间、中心祖堂（福建土楼博物馆 / 闽西日报 / 维基百科引《全国重点文物保护单位》）；
 * - 外墙仅三、四层开窗，窗洞外有白色灰泥收边，外环底层为石砌防洪墙脚（实景参考图 01/04）；
 * - 南大门为三层楼高的“包框墙”：暗红砖框、粉白粉刷面、卷草角饰、黄底黑字“承启楼”匾额
 *   （右起）、门两侧“承前祖德勤和俭 / 启后孙谋读与耕”楹联、条石门套与门枕石（百度百科·包框墙 / 实景图 04）；
 * - 南侧一大门、东西各一小门（福建土楼博物馆）；内环为青砖砖木结构（实景图 11）；
 * - 二环二、三环屋脊白灰压顶；二环四处轴线门楼；祖堂正面青砖门墙与“笔花庐”匾（实景图 07/08）；
 * - 外环楼内四部对称木楼梯、两口古井、外环底层八卦青砖拱门隔墙；檐口红灯笼（实景图 06/07/11）。
 *
 * 所有断言都从 buildArchitectureModel('chengqi-tulou') 真正构建出的 THREE 对象量取，
 * 不读取本测试文件以外的“当前模型常量”。模型 1 u = 10 m。
 */

const PREFIX = 'chengqi-tulou:';

type Vec = { x: number; y: number; z: number };

function withModel(run: (root: THREE.Group) => void) {
  const model = buildArchitectureModel('chengqi-tulou');
  try {
    model.root.updateMatrixWorld(true);
    run(model.root);
  } finally {
    model.dispose();
  }
}

function named(root: THREE.Group, name: string): THREE.Mesh {
  const found = root.getObjectByName(PREFIX + name);
  assert.ok(found instanceof THREE.Mesh, `缺少模型部件 ${PREFIX}${name}`);
  return found as THREE.Mesh;
}

function vertices(mesh: THREE.Mesh): Vec[] {
  const attr = mesh.geometry.getAttribute('position');
  const out: Vec[] = [];
  for (let i = 0; i < attr.count; i++) {
    out.push({ x: attr.getX(i), y: attr.getY(i), z: attr.getZ(i) });
  }
  return out;
}

function triangles(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  return (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
}

function bounds(points: Vec[]): THREE.Box3 {
  const box = new THREE.Box3();
  for (const p of points) box.expandByPoint(new THREE.Vector3(p.x, p.y, p.z));
  return box;
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial, '部件应使用可检验的 MeshStandardMaterial');
  return material as THREE.MeshStandardMaterial;
}

function hexOf(mesh: THREE.Mesh): [number, number, number] {
  const hex = materialOf(mesh).color.getHexString();
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function luma(mesh: THREE.Mesh): number {
  const [r, g, b] = hexOf(mesh);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function radius(v: Vec): number {
  return Math.hypot(v.x, v.z);
}

function azimuthDeg(v: Vec): number {
  return ((Math.atan2(v.z, v.x) * 180) / Math.PI + 360) % 360;
}

function angularBins(points: Vec[], binDeg: number, predicate: (v: Vec) => boolean): Set<number> {
  const n = Math.round(360 / binDeg);
  const bins = new Set<number>();
  for (const v of points) {
    if (predicate(v)) bins.add(Math.round(azimuthDeg(v) / binDeg) % n);
  }
  return bins;
}

// ── 1. 整体尺度与生土墙收分 ───────────────────────────────────────────────────
test('73 m 外径与 16.4 m 外环生土墙：下宽上窄的收分砌法', () => {
  withModel((root) => {
    const wall = named(root, 'c02-outer-rammed-earth-wall');
    const box = new THREE.Box3().setFromObject(wall);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - 7.3) < 0.06, `外环土墙外径应约 73 m (7.3 u)，实测 ${size.x.toFixed(3)}`);
    assert.ok(Math.abs(size.z - 7.3) < 0.06, `外环土墙外径应约 73 m (7.3 u)，实测 ${size.z.toFixed(3)}`);
    assert.ok(Math.abs(box.max.y - 1.64) < 0.025, `自地面 y=0 量起的檐墙高应约 16.4 m (1.64 u)，实测 ${box.max.y.toFixed(3)}`);
    assert.ok(box.min.y > 0.24 && box.min.y < 0.31, '生土墙应坐落在约 2.7 m 高的卵石防洪墙脚之上');

    const pts = vertices(wall);
    const rFoot = Math.max(...pts.filter((v) => v.y >= 0.26 && v.y <= 0.32).map(radius));
    const rHead = Math.max(...pts.filter((v) => v.y >= 1.60 && v.y <= 1.64).map(radius));
    assert.ok(rFoot > rHead + 0.09, `土墙应下宽上窄收分明显（底 r=${rFoot.toFixed(3)}，顶 r=${rHead.toFixed(3)}）`);
    assert.ok(rFoot < rHead + 0.16, '收分量不宜夸张（真实底厚约 1.5 m、顶厚约 1 m 的缓收分）');
  });
});

// ── 2. 四重同心环与逐环递减 ─────────────────────────────────────────────────
test('四重同心环：外环 4 层 > 二环 2 层 > 三环 1 层，中心留出祖堂', () => {
  withModel((root) => {
    const inner = named(root, 'c06-second-and-third-ring-walls');
    const outer = named(root, 'c02-outer-rammed-earth-wall');
    const innerPts = vertices(inner);
    const ring2 = innerPts.filter((v) => radius(v) > 2.0);
    const ring3 = innerPts.filter((v) => radius(v) < 1.7);
    assert.ok(ring2.length > 0 && ring3.length > 0, '应同时存在二环、三环的墙体顶点');
    const top2 = bounds(ring2).max.y;
    const top3 = bounds(ring3).max.y;
    assert.ok(Math.abs(top2 - 0.82) < 0.02, `二环两层墙顶应约 8.2 m (0.82 u)，实测 ${top2.toFixed(3)}`);
    assert.ok(Math.abs(top3 - 0.46) < 0.02, `三环单层墙顶应约 4.6 m (0.46 u)，实测 ${top3.toFixed(3)}`);
    assert.ok(top2 > top3 + 0.3 && top3 < 0.5, '应呈外高内低、逐环递减的层次');
    const storeyRatio = (top2 - 0.08) / (top3 - 0.08);
    assert.ok(storeyRatio > 1.7 && storeyRatio < 2.3, `二环层高应为三环的约 2 倍，实测 ${storeyRatio.toFixed(2)}`);
    assert.ok(top2 < new THREE.Box3().setFromObject(outer).max.y, '外环应高于二环');

    assert.equal(inner.userData.secondRingStoreys, 2);
    assert.equal(inner.userData.thirdRingStoreys, 1);
    assert.equal(inner.userData.secondRingBays, 40);
    assert.equal(inner.userData.thirdRingBays, 32);

    const hall = named(root, 'c08-central-ancestral-hall');
    const hallBox = new THREE.Box3().setFromObject(hall);
    const hallCenter = hallBox.getCenter(new THREE.Vector3());
    assert.ok(Math.hypot(hallCenter.x, hallCenter.z) < 0.25, '祖堂应位于全楼几何中心');
  });
});

// ── 3. 外环 72 开间 ─────────────────────────────────────────────────────────
test('外环每层 72 开间：底层至四层 72 根通高木廊柱按 5° 均匀分间', () => {
  withModel((root) => {
    const gallery = named(root, 'c04-outer-four-story-timber-galleries');
    assert.equal(gallery.userData.outerBayCount, 72, '外环应标记 72 开间');
    assert.equal(gallery.userData.galleryStoreys, 4, '外环应为四层通廊');

    const pts = vertices(gallery);
    // 柱是六棱柱，顶点只在上下端面：在四层顶部 y>1.58 处，半径 2.99..3.03 只应有 72 根木廊柱柱头。
    const columns = angularBins(pts, 5, (v) => v.y > 1.58 && radius(v) > 3.31 && radius(v) < 3.36);
    assert.equal(columns.size, 72, `72 根通高木廊柱应均匀占据 72 个 5° 开间，实测 ${columns.size}`);
    const galleryBox = new THREE.Box3().setFromObject(gallery);
    assert.ok(galleryBox.max.y > 1.55 && galleryBox.min.y < 0.12, '通廊木构应贯穿四层（0.08..1.60）');
  });
});

// ── 4. 外窗只在三、四层 ──────────────────────────────────────────────────────
test('外环仅三、四层开防御小窗，一二层外墙不开窗', () => {
  withModel((root) => {
    const windows = named(root, 'c04-exterior-defensive-windows');
    assert.equal(windows.userData.windowCount, 66, '外环三层、四层各应在 33 个开间开窗（南大门包框墙占三开间）');
    assert.deepEqual(windows.userData.windowStoreys, [3, 4]);
    const pts = vertices(windows);
    const ys = pts.map((v) => v.y);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    assert.ok(minY > 0.95, `外窗不得出现在一层/二层（窗洞最低点应 >9.5 m），实测 ${minY.toFixed(3)}`);
    assert.ok(maxY < 1.5, `外窗应位于三、四层檐墙内，最高窗顶应 <15 m，实测 ${maxY.toFixed(3)}`);
    assert.ok(!pts.some((v) => v.y > 1.2 && v.y < 1.33), '三、四层窗带之间应保持实墙分隔');
    assert.ok(pts.filter((v) => v.y < 1.25).length > 0 && pts.filter((v) => v.y > 1.3).length > 0, '应同时存在三、四层两排窗');
  });
});

// ── 5. 上小下大的防御窗 ─────────────────────────────────────────────────────
test('三四层外窗尺寸分级：四层窗明显小于三层窗', () => {
  withModel((root) => {
    const windows = named(root, 'c04-exterior-defensive-windows');
    assert.equal(windows.userData.windowsPerStorey, 33, '每层应设 33 樘外窗');
    const pts = vertices(windows);
    const lower = bounds(pts.filter((v) => v.y < 1.25));
    const upper = bounds(pts.filter((v) => v.y >= 1.25));
    const lowerH = lower.max.y - lower.min.y;
    const upperH = upper.max.y - upper.min.y;
    assert.ok(lowerH > upperH * 1.25, `三层窗应明显大于四层防御窗（${lowerH.toFixed(3)} vs ${upperH.toFixed(3)}）`);
    // 每个窗洞是独立的盒体（24 个顶点），两排每排 35 樘。
    assert.equal(pts.filter((v) => v.y < 1.25).length, 33 * 24);
    assert.equal(pts.filter((v) => v.y >= 1.25).length, 33 * 24);
  });
});

// ── 6. 窗洞白色灰泥收边 ─────────────────────────────────────────────────────
test('每个三、四层外窗洞都有白色灰泥收边（窗洞外框白色收光）', () => {
  withModel((root) => {
    const surrounds = named(root, 'c04-lime-window-surrounds');
    assert.equal(surrounds.userData.surroundCount, 66);
    assert.equal(triangles(surrounds), 66 * 4 * 12, '每个窗洞四边各一段白色抹灰边框');
    assert.ok(luma(surrounds) > 0.62, `灰泥收边应为浅白色，实测亮度 ${luma(surrounds).toFixed(3)}`);
    const box = new THREE.Box3().setFromObject(surrounds);
    assert.ok(box.min.y > 0.9 && box.max.y < 1.55, '白色收边只跟随三四层外窗');
    const glass = named(root, 'c04-exterior-defensive-windows');
    assert.ok(luma(surrounds) > luma(glass) + 0.3, '白色窗边应明显浅于深色木窗洞');
  });
});

// ── 7. 南大门包框墙 ─────────────────────────────────────────────────────────
test('南大门三层楼高包框墙：暗红砖框包围粉白壁面', () => {
  withModel((root) => {
    const frame = named(root, 'c03-south-gate-baokuang-frame');
    const plaster = named(root, 'c03-south-gate-baokuang-plaster');
    const frameBox = new THREE.Box3().setFromObject(frame);
    const plasterBox = new THREE.Box3().setFromObject(plaster);
    assert.ok(frameBox.getCenter(new THREE.Vector3()).z > 3.5, '包框墙应贴在南向 +Z 外墙上');
    assert.ok(Math.abs(frameBox.getCenter(new THREE.Vector3()).x) < 0.06, '包框墙应沿南门中轴对称');
    assert.ok(frameBox.max.y - frameBox.min.y > 3 * 0.37, '包框墙应高约三层楼（>11.1 m）');
    assert.ok(frameBox.min.y < 0.16 && frameBox.max.y > 1.29, '包框墙应自地面石脚一直升至四层窗下');
    assert.ok(frameBox.max.x - frameBox.min.x > 0.85, '包框墙宽约三个开间（>8.5 m）');

    assert.ok(plasterBox.min.y > frameBox.min.y + 0.03, '砖框应露出底部一圈');
    assert.ok(plasterBox.max.y < frameBox.max.y - 0.04, '砖框应在白墙上方收边');
    assert.ok(plasterBox.min.x > frameBox.min.x && plasterBox.max.x < frameBox.max.x, '白墙应嵌在暗红砖框之内');
    const [r, g, b] = hexOf(frame);
    assert.ok(r > g + 15 && r > b + 15, `外框应为暗红砖色，实测 rgb(${r},${g},${b})`);
    assert.ok(luma(plaster) > 0.68, `包框墙内面应为浅白粉色，实测亮度 ${luma(plaster).toFixed(3)}`);
  });
});

test('包框墙上部两角有对称卷草纹饰，门楣正中有“承启楼”黄底黑字匾（右起）', () => {
  withModel((root) => {
    const scrolls = named(root, 'c03-south-gate-scroll-ornaments');
    const spts = vertices(scrolls);
    const sbox = bounds(spts);
    assert.ok(sbox.min.y > 1.02, '卷草角饰应位于包框墙上部');
    assert.ok(spts.some((v) => v.x > 0.24) && spts.some((v) => v.x < -0.24), '应有左右两簇对称的卷草纹');
    assert.ok(luma(scrolls) < luma(named(root, 'c03-south-gate-baokuang-plaster')), '卷草应为浅朱色描花，不是白色');
    assert.ok(luma(scrolls) > 0.25, '卷草花纹不应是黑色木构');

    const field = named(root, 'c03-south-gate-plaque-field');
    const frame = named(root, 'c03-south-gate-plaque-frame');
    const chars = named(root, 'c03-south-gate-plaque-characters');
    assert.equal(field.userData.plaqueText, '承启楼');
    assert.equal(field.userData.readingDirection, 'right-to-left');
    assert.equal(field.userData.glyphCount, 3);
    assert.equal(triangles(chars), 3 * 12, '匾额应为三个独立字形块');
    const fieldBox = new THREE.Box3().setFromObject(field);
    const frameBox = new THREE.Box3().setFromObject(frame);
    assert.ok(fieldBox.min.x > frameBox.min.x && fieldBox.max.x < frameBox.max.x, '黄底匾额应嵌在暗红内框里');
    assert.ok(fieldBox.min.y > frameBox.min.y && fieldBox.max.y < frameBox.max.y);
    assert.ok(fieldBox.getCenter(new THREE.Vector3()).y > 0.95, '楼名匾应位于包框墙上半部');
    assert.ok(fieldBox.getCenter(new THREE.Vector3()).y < 1.2, '楼名匾应低于包框墙顶砖带');
    const [r, g, b] = hexOf(field);
    assert.ok(r > g && g > b && r - b > 40, `承启楼匾额应为黄底，实测 rgb(${r},${g},${b})`);
    assert.ok(luma(chars) < 0.25, '匾额字应为墨黑色');

    const cpts = vertices(chars);
    const centers = [-0.092, 0, 0.092].map((cx) => ({
      cx,
      count: cpts.filter((v) => Math.abs(v.x - cx) < 0.03).length,
    }));
    for (const c of centers) assert.ok(c.count > 0, `匾额第 ${c.cx} 处应有字形`);
    assert.ok(luma(chars) < luma(field) - 0.3);
  });
});

test('南大门石条门套、门枕石、门槛石阶与两侧楹联（右：承前祖德勤和俭）', () => {
  withModel((root) => {
    const papers = named(root, 'c03-south-gate-couplet-papers');
    assert.equal(papers.userData.rightText, '承前祖德勤和俭');
    assert.equal(papers.userData.leftText, '启后孙谋读与耕');
    assert.equal(papers.userData.rightSide, 'east(+X)');
    assert.equal(triangles(papers), 2 * 12, '两幅竖联各一块白纸');
    const pts = vertices(papers);
    const east = bounds(pts.filter((v) => v.x > 0));
    const west = bounds(pts.filter((v) => v.x < 0));
    const eastCenter = east.getCenter(new THREE.Vector3());
    const westCenter = west.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(eastCenter.x + westCenter.x) < 0.02, '两侧竖联应对称');
    assert.ok(Math.abs(eastCenter.x) > 0.2 && Math.abs(eastCenter.x) < 0.38, '竖联应贴在门洞左右两边');
    assert.ok(east.max.y - east.min.y > 0.3 && east.max.y - east.min.y < 0.7, '竖联应为竖长条');
    assert.ok(east.max.x - east.min.x < 0.12);
    assert.ok(luma(papers) > 0.65, '楹联应为浅白纸底');
    assert.ok(triangles(named(root, 'c03-south-gate-couplet-ink')) > 0, '楹联应有墨字');

    const portal = named(root, 'c03-south-granite-portal');
    const pbox = new THREE.Box3().setFromObject(portal);
    assert.ok(pbox.min.y < 0.1 && pbox.max.y > 0.6, '应有自地面起的条石门套');
    assert.ok(pbox.max.z > 3.8, '门槛石阶应凸出外墙');
    assert.ok(pbox.max.x - pbox.min.x > 0.75, '石阶应宽于门洞');
    assert.ok(pbox.max.y < new THREE.Box3().setFromObject(named(root, 'c03-south-gate-plaque-field')).getCenter(new THREE.Vector3()).y, '门套应低于楼名匾');
    assert.equal(portal.userData.doorDrumPiers, 2, '门两侧应对称设置两个门枕石鼓');
  });
});

// ── 8. 东西侧小门 ───────────────────────────────────────────────────────────
test('南大门之外，东西两面各开一处尺度较小的侧门（3 门格局）', () => {
  withModel((root) => {
    const east = named(root, 'c03-east-side-gate');
    const west = named(root, 'c03-west-side-gate');
    const eb = new THREE.Box3().setFromObject(east);
    const wb = new THREE.Box3().setFromObject(west);
    const ec = eb.getCenter(new THREE.Vector3());
    const wc = wb.getCenter(new THREE.Vector3());
    assert.ok(ec.x > 3.4 && Math.abs(ec.z) < 0.08, `东侧小门应在 +X 墙面，实测中心 (${ec.x.toFixed(2)}, ${ec.z.toFixed(2)})`);
    assert.ok(wc.x < -3.4 && Math.abs(wc.z) < 0.08, `西侧小门应在 -X 墙面，实测中心 (${wc.x.toFixed(2)}, ${wc.z.toFixed(2)})`);
    assert.ok(Math.abs(eb.max.y - wb.max.y) < 0.01, '东西侧门应同高');
    assert.ok(eb.max.y - eb.min.y < 0.7, '侧门应显著矮于三层楼高的南大门包框墙');
    const mainGate = new THREE.Box3().setFromObject(named(root, 'c03-south-gate-baokuang-frame'));
    assert.ok(eb.max.y - eb.min.y < mainGate.max.y - mainGate.min.y * 0.75, '侧门尺度应小于南大门');
    const canopies = named(root, 'c03-side-gate-tile-canopies');
    assert.equal(canopies.userData.sideGateCount, 2);
    const cbox = new THREE.Box3().setFromObject(canopies);
    assert.ok(cbox.min.x < -3.3 && cbox.max.x > 3.3, '两处侧门都应有小瓦檐');
    assert.ok(new THREE.Box3().setFromObject(named(root, 'c03-side-gate-doors')).max.y < 0.6, '侧门为小型木门');
  });
});

// ── 9. 内环青砖与 40/32 开间 ────────────────────────────────────────────────
test('二环 40 开间 / 三环 32 开间，内环为青灰砖木结构而非黄色夯土', () => {
  withModel((root) => {
    const wall = named(root, 'c06-second-and-third-ring-walls');
    const earth = named(root, 'c02-outer-rammed-earth-wall');
    const [wr, wg, wb] = hexOf(wall);
    const [er, eg, eb] = hexOf(earth);
    assert.ok(Math.max(wr, wg, wb) - Math.min(wr, wg, wb) < 25, `内环墙应为青灰砖色（低饱和），实测 rgb(${wr},${wg},${wb})`);
    assert.ok(er - eb > 35, '外环应仍是暖黄色夯土');
    assert.ok(wr < er - 20 && wg < eg - 15, '青砖内环应比外环夯土更冷更暗');

    const corridors = named(root, 'c06-inner-ring-timber-corridors');
    const pts = vertices(corridors);
    // 柱是六棱柱，顶点只在上下端面：取底层柱脚 y≈0.08 处的圆环统计开间。
    const ring2Cols = angularBins(pts, 9, (v) => v.y > 0.07 && v.y < 0.09 && radius(v) > 1.98 && radius(v) < 2.02);
    const ring3Cols = angularBins(pts, 11.25, (v) => v.y > 0.07 && v.y < 0.09 && radius(v) > 1.23 && radius(v) < 1.25);
    assert.equal(ring2Cols.size, 40, `二环每层 40 开间，实测 ${ring2Cols.size} 根廊柱`);
    assert.equal(ring3Cols.size, 32, `三环 32 开间，实测 ${ring3Cols.size} 根廊柱`);
    assert.equal(wall.userData.secondRingBays, 40);
    assert.equal(wall.userData.thirdRingBays, 32);
  });
});

test('内环外侧沿 40/32 开间重复设木门：二环 36 樘、三环 28 樘（避让四处穿堂门）', () => {
  withModel((root) => {
    const doors = named(root, 'c06-inner-ring-timber-doors');
    assert.equal(doors.userData.doorCount, 64);
    assert.equal(doors.userData.secondRingDoors, 36);
    assert.equal(doors.userData.thirdRingDoors, 28);
    assert.equal(triangles(doors), 64 * 12, '64 樘独立木门扇');
    const box = new THREE.Box3().setFromObject(doors);
    assert.ok(box.min.y > 0.07 && box.max.y < 0.36, '木门应落在一层廊内地面至约 3.4 m');
    const pts = vertices(doors);
    assert.ok(pts.some((v) => radius(v) > 2.3) && pts.some((v) => radius(v) < 1.7), '门扇应分别贴在二环、三环外壁');
    const [r, g, b] = hexOf(doors);
    assert.ok(r > g && g > b, `木门应为暖棕色木构，实测 rgb(${r},${g},${b})`);
  });
});

// ── 10. 屋里白灰脊线 ────────────────────────────────────────────────────────
test('二、三环屋脊为浅色白灰压顶，与深灰瓦垄分开用料', () => {
  withModel((root) => {
    const lime = named(root, 'c07-limewashed-ring-ridge-crests');
    const ribs = named(root, 'c07-inner-ring-tile-ribs');
    assert.ok(luma(lime) > luma(ribs) + 0.22, `屋脊压顶应明显浅于瓦垄（${luma(lime).toFixed(2)} vs ${luma(ribs).toFixed(2)}）`);
    const pts = vertices(lime);
    assert.ok(Math.max(...pts.map(radius)) > 2.2, '白灰压顶应包含二环屋脊（半径约 2.26 u）');
    assert.ok(Math.min(...pts.map(radius)) < 1.5, '白灰压顶应包含三环屋脊（半径约 1.44 u）');
    assert.ok(Math.max(...pts.map((v) => v.y)) > 1.0, '二环屋脊应高于 1.0 m 层位');
    assert.equal(triangles(lime) > 0, true);
    const roofs = named(root, 'c07-second-and-third-ring-roofs');
    assert.ok(luma(roofs) < 0.45, '环形瓦屋面应保持深灰瓦色');
  });
});

// ── 11. 二环四处穿堂门楼 ────────────────────────────────────────────────────
test('二环四处轴线穿堂门上方各有一座凸起的双坡门楼瓦顶', () => {
  withModel((root) => {
    const gatehouses = named(root, 'c07-axis-gatehouse-roofs');
    assert.equal(gatehouses.userData.gatehouseCount, 4);
    assert.equal(triangles(gatehouses), 4 * 3 * 12, '四处门楼各由两片坡瓦与一根屋脊构成');
    const pts = vertices(gatehouses);
    assert.ok(bounds(pts).max.y > 1.1, '门楼屋脊应高出二环环形屋脊');
    const quadrants = new Set<number>();
    for (const v of pts) quadrants.add(((Math.round((Math.atan2(v.z, v.x) / (Math.PI / 2))) % 4) + 4) % 4);
    assert.equal(quadrants.size, 4, '四座门楼应分别位于东、南、西、北四个轴线方向');
    const passages = named(root, 'c06-axial-courtyard-passages');
    assert.equal(passages.userData.axialPassageCount, 4, '四处穿堂门洞应保留');
  });
});

// ── 12. 红灯笼 ──────────────────────────────────────────────────────────────
test('外环四层廊下、二环檐下与祖堂前悬挂红灯笼（实景可见的节日装饰）', () => {
  withModel((root) => {
    const lanterns = named(root, 'c04-hanging-red-lanterns');
    assert.equal(lanterns.userData.lanternCount, 46);
    assert.equal(lanterns.userData.outerRingLanterns, 36);
    assert.equal(lanterns.userData.secondRingLanterns, 8);
    assert.equal(lanterns.userData.hallLanterns, 2);
    const [r, g, b] = hexOf(lanterns);
    assert.ok(r > g * 2 && r > b * 2, `灯笼应为朱红色，实测 rgb(${r},${g},${b})`);
    const box = new THREE.Box3().setFromObject(lanterns);
    assert.ok(box.max.y > 1.42, '外环四层廊下应挂有灯笼');
    assert.ok(box.min.y < 0.7, '二环檐下与祖堂前应有较低位置的灯笼');
    const trims = named(root, 'c04-lantern-gold-trims');
    assert.ok(luma(trims) > 0.35, '灯笼应有金色上下饰件');
  });
});

// ── 13. 八卦青砖拱门隔墙 ────────────────────────────────────────────────────
test('外环底层内通廊以 8 道青砖拱门隔墙分卦（可穿行拱券洞）', () => {
  withModel((root) => {
    const partitions = named(root, 'c04-trigram-arched-brick-partitions');
    assert.equal(partitions.userData.partitionCount, 8);
    const pts = vertices(partitions);
    const sectors = new Set<number>();
    for (const v of pts) {
      const a = ((Math.atan2(v.z, v.x) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      sectors.add(Math.round((a - Math.PI / 8) / (Math.PI / 4)) % 8);
    }
    assert.equal(sectors.size, 8, '隔墙应均匀分布 8 个卦位');
    const [r, g, b] = hexOf(partitions);
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 25, '隔墙应为青砖色');

    // 在其中一个卦位（22.5°）沿切向穿过通廊：拱洞高度应可通过，墙顶应挡住。
    const a = Math.PI / 8;
    const centre = new THREE.Vector3(Math.cos(a) * 3.42, 0.2, Math.sin(a) * 3.42);
    const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const crossings = (y: number) => {
      let hit = 0;
      for (const sign of [-1, 1]) {
        const ray = new THREE.Raycaster(
          centre.clone().setY(y).addScaledVector(tangent, -0.12 * sign),
          tangent.clone().multiplyScalar(sign),
          0,
          0.24,
        );
        hit += ray.intersectObject(partitions, true).length;
      }
      return hit;
    };
    assert.equal(crossings(0.2), 0, '拱门洞在中段应可穿行，不应被封死');
    assert.ok(crossings(0.39) > 0, '拱洞上方应仍有青砖墙');
  });
});

// ── 14. 深挑灰瓦环顶与双坡重檐 ──────────────────────────────────────────────
test('外环深挑灰瓦环顶：出檐近 4 m，双坡屋面向内外两侧挑出', () => {
  withModel((root) => {
    const roof = named(root, 'c05-outer-annular-tile-roof');
    const wall = named(root, 'c02-outer-rammed-earth-wall');
    const rpts = vertices(roof);
    const wpts = vertices(wall);
    const eaveR = Math.max(...rpts.map(radius));
    const wallTopR = Math.max(...wpts.filter((v) => v.y > 1.62).map(radius));
    const overhangM = (eaveR - wallTopR) * 10;
    assert.ok(overhangM > 3.2 && overhangM < 4.5, `出檐应近 4 m，实测 ${overhangM.toFixed(2)} m`);
    assert.ok(Math.min(...rpts.map(radius)) < 2.9, '大屋檐也应向天井内侧挑出');
    const ridge = rpts.filter((v) => v.y > 1.9);
    assert.ok(ridge.length > 0, '应存在屋脊（高于檐口）');
    const ridgeR = ridge.map(radius);
    assert.ok(Math.min(...ridgeR) > 3.2 && Math.max(...ridgeR) < 3.5, '外环屋面应有位于墙内的环形屋脊');
    assert.ok(luma(roof) < 0.45, '屋面应为深灰瓦');
  });
});

// ── 15. 中心祖堂前墙与匾 ────────────────────────────────────────────────────
test('中心祖堂：青砖门墙、“笔花庐”匾与两端上翘的燕尾脊', () => {
  withModel((root) => {
    const brick = named(root, 'c08-ancestral-hall-brick-facade');
    const [r, g, b] = hexOf(brick);
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 25, '祖堂正面门墙应为青砖');
    const bb = new THREE.Box3().setFromObject(brick);
    assert.ok(bb.max.y > 0.64 && bb.min.y < 0.24, '青砖前墙应落地到遮住暗色木骨盒体');

    const plaque = named(root, 'c08-ancestral-hall-plaque');
    assert.equal(plaque.userData.plaqueText, '笔花庐');
    assert.equal(plaque.userData.readingDirection, 'right-to-left');
    const pbox = new THREE.Box3().setFromObject(plaque);
    assert.ok(pbox.min.y > 0.55 && pbox.max.y < 0.72, '“笔花庐”匾应位于祖堂门楣与檐口之间');
    assert.ok(Math.abs(pbox.getCenter(new THREE.Vector3()).x) < 0.05);
    assert.equal(triangles(named(root, 'c08-ancestral-hall-plaque-characters')), 3 * 12, '祖堂匾应有三字墨书');

    const ridge = named(root, 'c08-ancestral-swallowtail-ridge');
    const rpts = vertices(ridge);
    const endY = Math.max(...rpts.filter((v) => Math.abs(v.x) > 0.47).map((v) => v.y));
    const midY = Math.max(...rpts.filter((v) => Math.abs(v.x) < 0.2).map((v) => v.y));
    assert.ok(endY > midY + 0.02, `燕尾脊两端应上翘（端部 ${endY.toFixed(3)} vs 中段 ${midY.toFixed(3)}）`);
    const ridgeSpan = bounds(rpts).max.x - bounds(rpts).min.x;
    assert.ok(Math.abs(ridgeSpan - 1.043) < 0.02, `燕尾脊通宽应约 1.043 u（A03 33.83 m² 平面缩放），实测 ${ridgeSpan.toFixed(3)}`);
  });
});

// ── 16. 四部对称木楼梯 ─────────────────────────────────────────────────────
test('外环内侧四部对称木楼梯分居四个斜向象限', () => {
  withModel((root) => {
    const stairs = named(root, 'c04-four-symmetric-timber-staircases');
    assert.equal(stairs.userData.stairCount, 4);
    assert.equal(triangles(stairs), 4 * 3 * 12, '四部楼梯各跨三层');
    const pts = vertices(stairs);
    // 直接用 45°/135°/225°/315° 四个对角象限检验
    const diagonal = new Set<number>();
    for (const v of pts) diagonal.add(Math.floor(((azimuthDeg(v) + 45) % 360) / 90) % 4);
    assert.equal(diagonal.size, 4, '四部楼梯应各在一个象限');
    assert.ok(Math.max(...pts.map((v) => v.y)) > 1.0, '楼梯应能从底层一直通至四层');
  });
});

// ── 17. 两口古井 ───────────────────────────────────────────────────────────
test('天井内保留两口古井，分列祖堂东西两侧', () => {
  withModel((root) => {
    const wells = named(root, 'c01-twin-historic-courtyard-wells');
    assert.equal(wells.userData.wellCount, 2);
    const pts = vertices(wells);
    const east = pts.filter((v) => v.x > 0);
    const west = pts.filter((v) => v.x < 0);
    assert.ok(east.length > 0 && west.length > 0);
    const ec = bounds(east).getCenter(new THREE.Vector3());
    const wc = bounds(west).getCenter(new THREE.Vector3());
    assert.ok(Math.abs(ec.x + wc.x) < 0.03, '两口井应东西对称');
    assert.ok(ec.x > 0.8 && ec.x < 1.25);
    assert.ok(Math.abs(ec.z - wc.z) < 0.03 && ec.z > 0.3 && ec.z < 0.75, '井应位于祖堂南侧天井');
    assert.ok(bounds(pts).min.y > 0.06 && bounds(pts).max.y < 0.3, '井栏应落于庭院地面');
  });
});

// ── 18. 祖堂前的礼制轴线与四重环距关系 ─────────────────────────────────────
test('四环同心：二环、三环外半径依次收进，中心祖堂与南门同在 +Z 礼制轴线', () => {
  withModel((root) => {
    const outer = new THREE.Box3().setFromObject(named(root, 'c02-outer-rammed-earth-wall'));
    const inner = named(root, 'c06-second-and-third-ring-walls');
    const hall = named(root, 'c08-central-ancestral-hall');
    const outerR = outer.max.x;
    const innerPts = vertices(inner);
    const ring2R = Math.max(...innerPts.filter((v) => radius(v) > 2.0).map(radius));
    const ring3R = Math.max(...innerPts.filter((v) => radius(v) < 1.7).map(radius));
    assert.ok(outerR > ring2R && ring2R > ring3R, '外环 > 二环 > 三环 的半径应依次收进');
    assert.ok(outerR - ring2R > 0.9, '外环与二环之间应留出环形天井');
    assert.ok(ring2R - ring3R > 0.5, '二环与三环之间应留出环形天井');
    assert.ok(ring3R > 1.0, '三环内侧仍应留出中心天井');
    const gate = new THREE.Box3().setFromObject(named(root, 'c03-south-gate-baokuang-frame'));
    const gateCenter = gate.getCenter(new THREE.Vector3());
    assert.ok(gateCenter.z > 3.4 && Math.abs(gateCenter.x) < 0.05, '南大门应在 +Z 中轴');
    const hallCenter = new THREE.Box3().setFromObject(hall).getCenter(new THREE.Vector3());
    assert.ok(Math.hypot(hallCenter.x, hallCenter.z) < 0.25, '祖堂应在同心圆圆心');
  });
});
