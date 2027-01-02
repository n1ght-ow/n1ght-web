import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 福建土楼承启楼（chengqi-tulou）v2 实景保真回归测试。
 *
 * 依据（见 artifacts/landmarks/local/chengqi-tulou-rebuild-v2/chengqi-tulou/spec.md 与 16 张 Wikimedia Commons 原图）：
 * - 73 m 外径、16.4 m 外环生土墙、底厚 1.5 m 收分至顶厚 0.9 m；
 * - 外环真实径向剖面：夯土内壁 → 木板房带（r=3.12..3.50）→ 环周通廊（r=2.95..3.12），
 *   72 根通高木廊柱、F3/F4 双道连续内侧青瓦腰檐（F2 下无瓦檐）、4 部直跑木楼梯；
 * - 外墙 1–2 层盲墙，3–4 层开白灰边小窗（四层南门正上方设 2 扇小窗），无雨披；
 * - 南门“包框墙”：暗红砖框、粉白灰心、卷草角饰、“承啓樓”匾、副匾、楹联、
 *   外方平石过梁 + 内圆半圆石拱门套（无立体门鼓石），内通深邃青砖门厅与双扇木门；
 * - 东西侧门：平贴生土墙、灰石平楣 + 上方浅黄土坯补块，无出挑小瓦檐；
 * - 外环–二环底层巷道：8 道八卦青砖半圆拱隔墙、抬高石板步道与过沟石板；
 * - 二环 2 层 40 开间（底层外披檐、4 座轴线门楼）、三环 1 层 32 开间（内粉白墙）、
 *   东面与西南面 2 口整石古井、亮白灰压顶屋脊；
 * - 中心祖堂“筆花廬”：南侧青灰砖平墙单门（无红柱、无月台）、博古瓶花竖画、彩色嵌瓷微翘短檐、
 *   中部弧形砖鼓院墙与弧瓦顶、北侧更高矩形硬山正厅（无夸张燕尾脊/宝珠）。
 *
 * 所有断言均从 buildArchitectureModel('chengqi-tulou') 的真实变换后几何量取；1 u = 10 m。
 */

const PREFIX = 'chengqi-tulou:';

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

function worldVerts(mesh: THREE.Mesh): THREE.Vector3[] {
  const attr = mesh.geometry.getAttribute('position');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < attr.count; i++) {
    out.push(new THREE.Vector3(attr.getX(i), attr.getY(i), attr.getZ(i)).applyMatrix4(mesh.matrixWorld));
  }
  return out;
}

function radiusXZ(v: THREE.Vector3): number {
  return Math.hypot(v.x, v.z);
}

test('73 m 外径与 16.4 m 外环生土墙：平滑下宽上窄收分（1.5 m → 0.9 m）', () => {
  withModel((root) => {
    const wall = named(root, 'c02-outer-rammed-earth-wall');
    const box = new THREE.Box3().setFromObject(wall);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - 7.3) < 0.06, `外径 X 应约 7.3 u，实测 ${size.x.toFixed(3)}`);
    assert.ok(Math.abs(size.z - 7.3) < 0.06, `外径 Z 应约 7.3 u，实测 ${size.z.toFixed(3)}`);
    assert.ok(Math.abs(box.max.y - 1.64) < 0.025, `檐墙高应约 1.64 u，实测 ${box.max.y.toFixed(3)}`);
    assert.ok(Math.abs(box.min.y - 0.24) < 0.02, `生土墙应坐于卵石墙脚 y≈0.24 u 上，实测 ${box.min.y.toFixed(3)}`);
    assert.ok(Math.abs(wall.userData.wallThicknessBottom - 0.15) < 1e-6);
    assert.ok(Math.abs(wall.userData.wallThicknessTop - 0.09) < 1e-6);
  });
});

test('外环真实径向剖面：房间带 + 1.7 m 环周木通廊 + 72 开间 + 双道内侧腰檐', () => {
  withModel((root) => {
    const gallery = named(root, 'c04-outer-four-story-timber-galleries');
    const rooms = named(root, 'c04-outer-room-timber-walls');
    const waist = named(root, 'c04-interior-waist-tile-eaves');
    assert.equal(gallery.userData.outerBayCount, 72);
    assert.equal(gallery.userData.galleryStoreys, 4);
    assert.ok(Math.abs(gallery.userData.galleryInnerRadius - 2.95) < 1e-6);
    assert.ok(Math.abs(gallery.userData.corridorClearWidthGroundM - 1.7) < 0.1);

    const roomRadii = worldVerts(rooms).map(radiusXZ);
    assert.ok(Math.min(...roomRadii) > 3.05 && Math.max(...roomRadii) > 3.4, '外环应包含真实进深的木构房间带');

    const waistYs = worldVerts(waist).map((v) => v.y);
    assert.ok(Math.min(...waistYs) > 0.72, 'F2 下不应设瓦腰檐');
    assert.ok(Math.max(...waistYs) > 1.22, 'F3/F4 下应有双道连续窄青瓦腰檐');
  });
});

test('外环仅三、四层开白灰边防御小窗，无雨披；一二层外墙盲墙', () => {
  withModel((root) => {
    const wins = named(root, 'c04-exterior-defensive-windows');
    const surr = named(root, 'c04-lime-window-surrounds');
    assert.deepEqual(wins.userData.windowStoreys, [3, 4]);
    assert.equal(surr.userData.surroundCount, wins.userData.windowCount);
    assert.ok(wins.userData.windowCount >= 60, `三四层外窗总数应 >=60，实测 ${wins.userData.windowCount}`);
    const wBox = new THREE.Box3().setFromObject(wins);
    assert.ok(wBox.min.y > 0.95, `一二层不应开外窗，最低窗 y=${wBox.min.y.toFixed(3)}`);
    assert.ok(wBox.max.y < 1.52, `最高窗应位于四层檐墙内，y=${wBox.max.y.toFixed(3)}`);
    const sBox = new THREE.Box3().setFromObject(surr);
    assert.ok(sBox.min.y > 0.93 && sBox.max.y < 1.55);
  });
});

test('南门包框墙：暗红砖框、粉白灰心、卷草角饰与外方内圆花岗岩拱门（无门鼓石）', () => {
  withModel((root) => {
    const frame = named(root, 'c03-south-gate-baokuang-frame');
    const plaster = named(root, 'c03-south-gate-baokuang-plaster');
    const portal = named(root, 'c03-south-granite-portal');
    const scrolls = named(root, 'c03-south-gate-scroll-ornaments');
    assert.equal(portal.userData.archStyle, 'outer-flat-lintel-inner-semicircular-arch');
    const fb = new THREE.Box3().setFromObject(frame);
    const pb = new THREE.Box3().setFromObject(plaster);
    assert.ok(fb.max.y > 1.2 && fb.max.y < 1.32, '包框墙应止步三层顶、四层窗下');
    assert.ok(pb.min.y > fb.min.y && pb.max.y < fb.max.y);
    const sb = new THREE.Box3().setFromObject(scrolls);
    assert.ok(sb.min.y > 1.0 && sb.min.x < -0.25 && sb.max.x > 0.25, '上部两角应有对称卷草角饰');
  });
});

test('东西侧门：平贴灰石平楣与上方浅黄土坯补块（无出挑小瓦檐）', () => {
  withModel((root) => {
    assert.equal(root.getObjectByName(PREFIX + 'c03-side-gate-tile-canopies'), undefined, '实景侧门无出挑小瓦檐');
    const east = named(root, 'c03-east-side-gate');
    const west = named(root, 'c03-west-side-gate');
    const patches = named(root, 'c03-side-gate-adobe-patches');
    const ec = new THREE.Box3().setFromObject(east).getCenter(new THREE.Vector3());
    const wc = new THREE.Box3().setFromObject(west).getCenter(new THREE.Vector3());
    assert.ok(ec.x > 3.4 && Math.abs(ec.z) < 0.08);
    assert.ok(wc.x < -3.4 && Math.abs(wc.z) < 0.08);
    const pb = new THREE.Box3().setFromObject(patches);
    assert.ok(pb.min.x < -3.4 && pb.max.x > 3.4 && pb.min.y > 0.39 && pb.max.y < 0.56);
  });
});

test('内三环、八卦拱墙、四座门楼与东/西南两口古井', () => {
  withModel((root) => {
    const inner = named(root, 'c06-second-and-third-ring-walls');
    assert.equal(inner.userData.secondRingBays, 40);
    assert.equal(inner.userData.thirdRingBays, 32);
    assert.equal(inner.userData.secondRingStoreys, 2);
    assert.equal(inner.userData.thirdRingStoreys, 1);

    const partitions = named(root, 'c04-trigram-arched-brick-partitions');
    assert.equal(partitions.userData.partitionCount, 8);

    const gatehouses = named(root, 'c07-axis-gatehouse-roofs');
    assert.equal(gatehouses.userData.gatehouseCount, 4);

    const wells = named(root, 'c01-twin-historic-courtyard-wells');
    assert.equal(wells.userData.wellCount, 2);
    const wPts = worldVerts(wells);
    const eastWell = wPts.filter((v) => v.x > 0.5);
    const swWell = wPts.filter((v) => v.x < -0.5);
    assert.ok(eastWell.length > 0 && swWell.length > 0);
    const swCenter = new THREE.Box3().setFromPoints(swWell).getCenter(new THREE.Vector3());
    assert.ok(swCenter.z > 0.5, `西南井应在 +Z 南半侧，实测 z=${swCenter.z.toFixed(3)}`);
  });
});

test('中心祖堂“筆花廬”：青砖平墙前门面、弧形鼓院墙与北侧更高硬山正厅', () => {
  withModel((root) => {
    const hall = named(root, 'c08-central-ancestral-hall');
    const ridge = named(root, 'c08-ancestral-swallowtail-ridge');
    assert.equal(hall.userData.hallStyle, 'bihualu-front-curved-court-north-gable');
    assert.equal(hall.userData.plaqueText, '筆花廬');
    const hb = new THREE.Box3().setFromObject(hall);
    assert.ok(hb.min.z < -0.55 && hb.max.z > 0.50, '祖堂应包含南前门厅与北正厅组合体');
    const rb = new THREE.Box3().setFromObject(ridge);
    assert.ok(rb.max.y > 0.66 && rb.max.y < 0.78, `祖堂北正厅屋脊应在 6.6–7.8 m 之间（远低于外环 F2），实测 ${rb.max.y.toFixed(3)}`);
    assert.ok(named(root, 'c08-ancestral-hall-plaque'));
    assert.ok(named(root, 'c08-ancestral-hall-porcelain-frieze'));
    assert.ok(named(root, 'c08-ancestral-hall-painting-right'));
    assert.ok(named(root, 'c08-ancestral-hall-painting-left'));
  });
});
