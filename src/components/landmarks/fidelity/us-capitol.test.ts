import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 美国国会大厦（us-capitol）现实细节专项测试。
 * 现实依据：
 * - AOC 官方页面（U.S. Capitol Building / Capitol Dome）：南北 751'4"=229.0 m、最大宽 350 ft、
 *   东前基线到自由女神像顶 288 ft=87.8 m、铸铁穹顶外径 135'5"=41.1 m、自由女神像 19'6"=5.94 m。
 * - AOC "Dome by the Numbers"：108 扇穹顶窗 = 柱廊 36 + 第二层 36 + 穹壳 36，采光亭另有 12 扇；
 *   柱廊 36 根铸铁柱，每 10° 一根。
 * - 仓库实景照片 artifacts/landmarks/local/us-monuments/ref/cap-east.jpg（1280×680）及其
 *   2013 高清版（Wikimedia Commons "US_Capitol_east_side.JPG"，4515×2397）：
 *   东立面三座山花门廊的柱廊都远宽于中部山花；两翼东柱廊横贯翼楼东立面；
 *   东立面底层为圆拱窗；中央区块屋顶两座小采光亭、两翼翼楼屋顶各一座；
 *   东立面中央楼梯级数明显多于 10 级。
 * - 历史建筑测绘文献（1869–1880 美国国会指南）：中央柱廊宽 160 ft、山花宽 80 ft；
 *   中央主楼 352'4"、两翼各 142'8"、连接廊 44 ft。
 */

const UNIT = 10 / 229; // 1 世界单位 = 22.9 m
const PLAZA_Y = 0.22; // 东广场平台基线（模型 y 基准）

function part(model: BuiltArchitecture, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`us-capitol:${name}`);
  assert.ok(object, `缺少模型部件 us-capitol:${name}`);
  assert.ok(object instanceof THREE.Mesh, `us-capitol:${name} 应当是 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  object.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(object);
}

function size(object: THREE.Object3D) {
  return bounds(object).getSize(new THREE.Vector3());
}

function vertexCount(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position').count;
}

test('现实尺度包络：南北全长 229.0 m（751\'4"）、东广场基线到自由女神像顶 87.8 m（288 ft）', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const wings = size(part(model, 'c03-house-senate-wings'));
    assert.ok(Math.abs(wings.x - 229.0 * UNIT) < 0.02, `南北全长应为 10 u = 229 m，实测 ${(wings.x / UNIT).toFixed(1)} m`);
    const full = bounds(model.root);
    const heightAbovePlaza = (full.max.y - PLAZA_Y) / UNIT;
    assert.ok(Math.abs(heightAbovePlaza - 87.8) < 0.25, `东前基线以上总高应约 87.8 m，实测 ${heightAbovePlaza.toFixed(2)} m`);
    assert.ok(Math.abs(full.min.y) < 0.01, '模型底部应落在 y=0 基准面');
  } finally {
    model.dispose();
  }
});

test('AOC 主楼/翼楼长度比例：中央区块 352 ft 占全长 46.9%（旧模型仅 35.5%），三段之和严丝合缝', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const block = part(model, 'c02-central-block-sandstone');
    const { centralBlockWidth, connectorWidth, wingWidth, totalLength } = block.userData as Record<string, number>;
    assert.ok(Number.isFinite(centralBlockWidth) && Number.isFinite(totalLength), '中央区块需暴露长度标记');
    const realCentralRatio = (352 + 4 / 12) / (751 + 4 / 12);
    assert.ok(
      Math.abs(centralBlockWidth / totalLength - realCentralRatio) < 0.012,
      `中央区块占比 ${(centralBlockWidth / totalLength).toFixed(3)} 应接近 AOC 的 ${realCentralRatio.toFixed(3)}`,
    );
    assert.ok(Math.abs(wingWidth / totalLength - (142 + 8 / 12) / (751 + 4 / 12)) < 0.022, '翼楼占比应接近 142\'8"');
    assert.ok(Math.abs(connectorWidth / totalLength - 44 / (751 + 4 / 12)) < 0.01, '连接廊占比应接近 44 ft');
    assert.ok(
      Math.abs(centralBlockWidth + 2 * connectorWidth + 2 * wingWidth - totalLength) < 1e-6,
      '中央区块 + 两连廊 + 两翼应当恰好等于 229 m 全长',
    );
  } finally {
    model.dispose();
  }
});

test('东立面中央门廊是 160 ft 宽的整排柱廊（16 柱），山花仅宽 80 ft —— 不再只是 8 柱撑满整个山花', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const order = part(model, 'c04-east-center-portico-order');
    assert.equal(order.userData.frontColumnCount, 16, '中央门廊前沿应有 16 根柱（山花下 8 柱，两侧再各 4 柱）');
    const colonnadeMeters = (order.userData.colonnadeWidth as number) / UNIT;
    assert.ok(Math.abs(colonnadeMeters - 48.77) < 0.5, `中央柱廊宽 ${colonnadeMeters.toFixed(1)} m 应接近 160 ft=48.8 m`);
    const pedimentMeters = (order.userData.pedimentWidth as number) / UNIT;
    assert.ok(Math.abs(pedimentMeters - 24.38) < 0.5, `中央山花宽 ${pedimentMeters.toFixed(1)} m 应接近 80 ft=24.4 m`);
    assert.ok(part(model, 'c04-east-center-portico-body').userData.pedimented === true, '中央门廊应有三角山花');
    assert.ok(size(order).x > 2.1, '整排柱廊实体应显著宽于旧版 8 柱山花门廊');
  } finally {
    model.dispose();
  }
});

test('两翼东门廊各 17 柱、柱廊横贯 142\'8" 翼楼东立面并居中，而不是只包住山花', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const block = part(model, 'c02-central-block-sandstone');
    const wingWidth = block.userData.wingWidth as number;
    const totalLength = block.userData.totalLength as number;
    const wingCenter = totalLength / 2 - wingWidth / 2;
    for (const [key, sign] of [['north', -1], ['south', 1]] as const) {
      const order = part(model, `c04-east-wing-${key}-portico-order`);
      assert.equal(order.userData.frontColumnCount, 17, `翼楼 ${key} 东门廊应有 17 根柱`);
      const b = bounds(order);
      const width = b.max.x - b.min.x;
      assert.ok(width > wingWidth * 0.9, `柱廊实体宽 ${width.toFixed(2)} 应接近翼楼全宽 ${wingWidth.toFixed(2)}`);
      const centerX = (b.max.x + b.min.x) / 2;
      assert.ok(Math.abs(centerX - sign * wingCenter) < 0.12, `柱廊应居中于翼楼 (${(sign * wingCenter).toFixed(2)})，实测 ${centerX.toFixed(2)}`);
      assert.ok(order.userData.colonnadeWidth > 1.85, '翼楼柱廊宽度应接近翼楼东立面全宽');
    }
  } finally {
    model.dispose();
  }
});

test('三座东立面门廊的三角山花都只占柱廊中部约一半，两侧留出屋顶栏杆', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const keys = ['east-center', 'east-wing-north', 'east-wing-south'];
    for (const key of keys) {
      const order = part(model, `c04-${key}-portico-order`);
      const colonnade = order.userData.colonnadeWidth as number;
      const pediment = order.userData.pedimentWidth as number;
      assert.ok(pediment / colonnade > 0.45 && pediment / colonnade < 0.6,
        `${key} 山花宽/柱廊宽 = ${(pediment / colonnade).toFixed(2)} 应约为 0.5`);
      const body = part(model, `c04-${key}-portico-body`);
      assert.equal(body.userData.pedimented, true);
      assert.ok(bounds(body).min.z > 0, '东立面门廊应位于 +Z 一侧（东）');
    }
    assert.equal(model.root.getObjectByName('us-capitol:c04-east-center-portico-order') !== undefined, true);
  } finally {
    model.dispose();
  }
});

test('东立面底层改为圆拱窗（34 扇，含中央区块、两翼与连接廊的东向地面层），不再是矩形窗', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const arched = part(model, 'c05-east-front-arched-basement-windows');
    assert.equal(arched.userData.windowCount, 34, '东向底层应有 34 扇圆拱窗（中央 10 + 两翼 18 + 连接廊 6）');
    const b = bounds(arched);
    assert.ok(b.min.z > 0.5, '圆拱底层窗应全部在建筑东侧');
    assert.ok(b.min.y > 0.2 && b.max.y < 0.5, '圆拱窗应位于东广场地面层（低于 0.5 u）');
    assert.ok(vertexCount(arched) > 34 * 100, '圆拱窗应为带半圆拱头的挤出面（每扇 144 顶点 > 矩形盒 36 顶点）');
    assert.ok(part(model, 'c05-recessed-windows'), '上部矩形窗网格仍应保留');
  } finally {
    model.dispose();
  }
});

test('东立面中央/两翼/西侧四座门廊的台阶均为 16 级，并带垂带石墩（旧版只有 10 级）', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const keys = ['east-center', 'east-wing-north', 'east-wing-south', 'west-center'];
    for (const key of keys) {
      const steps = part(model, `c04-${key}-portico-steps`);
      assert.equal(steps.userData.stepCount, 16, `${key} 门廊台阶应为 16 级`);
      const s = size(steps);
      assert.ok(s.y > 0.3 && s.y < 0.45, '台阶与垂带石墩总高应约 0.38 u');
    }
    const central = part(model, 'c04-east-center-portico-steps');
    const b = bounds(central);
    assert.ok((b.max.z) > 1.6, '中央台阶应向 +Z 的东广场方向伸出');
  } finally {
    model.dispose();
  }
});

test('AOC 穹顶 108 扇窗 = 柱廊 36 + 第二层 36 + 穹壳 36，垂直顺序正确且在穹壳基部', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const peristyle = part(model, 'c07-dome-peristyle-36-windows');
    const attic = part(model, 'c07-dome-attic-36-windows');
    const oculi = part(model, 'c08-dome-cupola-36-oculi');
    assert.equal(peristyle.userData.windowCount, 36);
    assert.equal(attic.userData.windowCount, 36);
    assert.equal(oculi.userData.windowCount, 36);
    assert.equal(peristyle.userData.windowCount + attic.userData.windowCount + oculi.userData.windowCount, 108,
      '穹顶 108 扇窗 = 三层的 36+36+36');
    const yp = bounds(peristyle);
    const ya = bounds(attic);
    const yo = bounds(oculi);
    assert.ok(yp.max.y < ya.min.y, '柱廊窗层应在阁楼窗层之下');
    assert.ok(ya.max.y < yo.min.y, '阁楼窗层应在穹壳窗带之下');
    const shell = bounds(part(model, 'c08-cast-iron-cupola'));
    assert.ok(yo.min.y > shell.min.y && yo.max.y < shell.min.y + (shell.max.y - shell.min.y) * 0.45,
      '36 个穹壳窗应位于铁穹壳的下部（照片中紧邻阁楼上方的一圈圆窗）');
  } finally {
    model.dispose();
  }
});

test('采光亭（tholos）12 根科林斯柱 + 12 扇独立窗，直径约为穹鼓的 1/4', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const tholos = part(model, 'c09-tholos-lantern-12-columns');
    const windows = part(model, 'c09-tholos-12-windows');
    assert.equal(tholos.userData.columnCount, 12, '采光亭应为 12 柱');
    assert.equal(windows.userData.windowCount, 12, '采光亭应为 12 扇窗');
    const tb = bounds(tholos);
    const wb = bounds(windows);
    assert.ok(wb.getCenter(new THREE.Vector3()).y > tb.min.y && wb.getCenter(new THREE.Vector3()).y < tb.max.y,
      '12 扇窗应落在采光亭柱列之间');
    assert.ok(Math.abs(tb.getCenter(new THREE.Vector3()).x) < 0.01, '采光亭应居中');
    assert.ok(tb.getSize(new THREE.Vector3()).x < 0.35 * size(part(model, 'c07-dome-36-peristyle-columns')).x,
      '采光亭直径应明显小于 36 柱穹鼓');
  } finally {
    model.dispose();
  }
});

test('36 根柱廊柱围成 41.1 m（135\'5"）铸铁穹顶直径，柱廊顶另有 108 根栏杆柱', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const cols = part(model, 'c07-dome-36-peristyle-columns');
    assert.equal(cols.userData.columnCount, 36, '柱廊应为 36 根科林斯铸铁柱');
    const diameter = size(cols).x / UNIT;
    assert.ok(Math.abs(diameter - 41.1) < 1.8, `柱列外缘直径 ${diameter.toFixed(1)} m 应接近 41.1 m`);
    const drum = part(model, 'c07-dome-drum-and-attic');
    assert.equal(drum.userData.peristyleBalusterCount, 108, '柱廊顶栏杆应有 108 根瓶形栏杆柱（36 跨 × 3）');
  } finally {
    model.dispose();
  }
});

test('铸铁穹壳有 36 条肋（AOC：36 根柱、每 10° 一根），肋从壳底一直升到顶环', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const ribs = part(model, 'c08-cupola-36-ribs');
    const shell = part(model, 'c08-cast-iron-cupola');
    assert.equal(ribs.userData.ribCount, 36);
    const rb = bounds(ribs);
    const sb = bounds(shell);
    assert.ok(rb.max.y >= sb.max.y - 0.02, '穹肋应到达穹壳顶部');
    assert.ok(rb.min.y <= sb.min.y + 0.02, '穹肋应起于铁穹壳底部');
    assert.ok(rb.max.y - rb.min.y > 0.65, '穹肋应贯通整个穹壳高度');
  } finally {
    model.dispose();
  }
});

test('柱廊/阁楼/穹壳三层窗均为圆拱顶几何（不是矩形盒），每扇顶点 144 个并带 archTop 语义标记', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    for (const name of ['c07-dome-peristyle-36-windows', 'c07-dome-attic-36-windows', 'c08-dome-cupola-36-oculi']) {
      const mesh = part(model, name);
      assert.equal(mesh.userData.archTop, 36, `${name} 应有 36 个拱顶`);
      assert.ok(vertexCount(mesh) / 36 > 100, `${name} 每扇窗应为挤出拱形（144 顶点），旧矩形盒只有 36 顶点`);
    }
    const per = vertexCount(part(model, 'c07-dome-peristyle-36-windows'));
    assert.equal(per, 36 * 144);
  } finally {
    model.dispose();
  }
});

test('屋顶小采光亭：中央区块两座、两翼各一座（共 4 座），带 32 扇小窗并高出屋面', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const centralCupolas = part(model, 'c06-central-roof-cupolas');
    const wingCupolas = part(model, 'c06-wing-roof-cupolas');
    assert.equal(centralCupolas.userData.cupolaCount, 2, '中央区块屋顶应有两座采光亭');
    assert.equal(wingCupolas.userData.cupolaCount, 2, '两翼翼楼屋顶应各有一座采光亭');
    const cb = bounds(centralCupolas);
    assert.ok(Math.abs(cb.max.x - 1.5) < 0.25 && Math.abs(cb.min.x + 1.5) < 0.25, '中央两座采光亭应分列穹顶两侧 x≈±1.35');
    assert.equal(part(model, 'c06-roof-cupola-windows').userData.windowCount, 32, '4 座采光亭 × 8 扇小窗');
    const roofTop = bounds(part(model, 'c06-wing-roofs')).max.y;
    assert.ok(bounds(wingCupolas).max.y > roofTop, '翼楼采光亭应高出屋面（照片中位于山花顶后方）');
    assert.ok(bounds(centralCupolas).max.y > roofTop, '中央采光亭应高出屋面');
  } finally {
    model.dispose();
  }
});

test('自由女神像高 19.5 ft（5.94 m）、青铜材质，顶点即 87.8 m 总高程', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const statue = part(model, 'c10-statue-of-freedom');
    const b = bounds(statue);
    const h = b.getSize(new THREE.Vector3()).y;
    assert.ok(Math.abs(h / UNIT - 5.94) < 0.2, `自由女神像高应为 5.94 m（19.5 ft），实测 ${(h / UNIT).toFixed(2)} m`);
    assert.ok(Math.abs((b.max.y - PLAZA_Y) / UNIT - 87.8) < 0.25, '像顶应构成 87.8 m 总高');
    const mat = statue.material as THREE.MeshStandardMaterial;
    assert.ok(mat.metalness > 0.5, '自由女神像应为青铜金属材质');
    assert.ok(mat.color.r + mat.color.g + mat.color.b < 0.6, '青铜应为深色，与白色铸铁穹顶形成对比');
  } finally {
    model.dispose();
  }
});

test('西立面奥姆斯特德露台：9 孔拱形挡墙、栏杆（26 根栏杆柱）与石瓮墩，均位于 -Z 侧', () => {
  const model = buildArchitectureModel('us-capitol');
  try {
    const arches = part(model, 'c01-west-terrace-arches');
    assert.equal(arches.userData.archCount, 9, '西侧挡墙应有 9 个拱形壁龛');
    assert.ok(bounds(arches).getCenter(new THREE.Vector3()).z < -2.5, '西侧拱廊应在建筑西面');
    const balustrade = part(model, 'c01-west-terrace-balustrade');
    assert.equal(balustrade.userData.balusterCount, 26, '西露台栏杆应为 2 段 × 13 根栏杆柱');
    const bb = bounds(balustrade);
    assert.ok(bb.getCenter(new THREE.Vector3()).z < -2.0, '西露台栏杆应在西面');
    assert.ok(bb.max.y > PLAZA_Y + 0.1, '西露台栏杆应高出露台地面，并带石瓮墩');
    assert.ok(part(model, 'c01-west-terrace-stairs'), '西露台台阶应保留');
  } finally {
    model.dispose();
  }
});
