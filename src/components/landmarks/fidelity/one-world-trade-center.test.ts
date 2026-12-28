import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 世界贸易中心一号楼（one-world-trade-center）现实细节回归测试。
 *
 * 依据（详见 artifacts/landmarks/local/fidelity-20261218/one-world-trade-center/audit.md）：
 * - 仓库实景：local/one-wtc/references.jpg、entry1.jpg、entry2.jpg、engineer-ground.jpg、
 *   engineer-roof.jpg、roof-grid.jpg、antenna-drawing.jpg、publication-2.png、publication-3.png，
 *   以及 facade-source.pdf（《Metals in Construction》Spring 2015，第 21–25 页）；
 * - SOM 项目页（som.com/projects/one-world-trade-center/）与 ArchDaily；
 * - Wikipedia / CTBUH / Britannica / WikiArquitectura / Phillystran 的公开数据（2014 落成，
 *   541.3 m = 1,776 ft，屋面 417.0 m = 1,368 ft，桅杆 124.3 m = 408 ft，顶部楼板 386.6 m = 1,268 ft，
 *   观景层 100–102，机械层 91–99 / 103–104，基座 61 m × 61 m × 57 m，>4,000 片 13'4" × 2' 玻璃鳍片，
 *   8 英寸水平不锈钢条，三层圆形通信平台，134.4 m 桅杆、直径 4.27 m、最大遮护环 6.70 m、8 根凯夫拉缆）。
 * 所有测量均来自 buildArchitectureModel('one-world-trade-center') 生成的 THREE 对象；
 * 模型内常量为 1 u = 55.555… m（UNIT = 0.018）。
 */

const PREFIX = 'one-world-trade-center:';
const UNIT = 0.018;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('one-world-trade-center');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function verts(mesh: THREE.Mesh): THREE.Vector3[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) out.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
  return out;
}

function triangles(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  return (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
}

function bounds(mesh: THREE.Mesh): THREE.Box3 {
  return new THREE.Box3().setFromObject(mesh);
}

function material(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  return mesh.material as THREE.MeshStandardMaterial;
}

test('总高 541.3 m（1,776 ft）由 417.0 m 屋顶与 124.3 m 桅杆相加构成', () => {
  withModel((model) => {
    const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y - 541.3 * UNIT) < 0.002, `总高应为 9.7434 u，实测 ${full.y.toFixed(4)}`);
    const shaft = part(model, 'c03-eight-triangle-chamfered-shaft');
    const roof = bounds(shaft).max.y;
    assert.ok(Math.abs(roof - 417.0 * UNIT) < 0.002, `屋面应为 7.506 u（417 m），实测 ${roof.toFixed(3)}`);
    assert.ok(Math.abs((full.y - roof) / UNIT - 124.3) < 0.3, '桅杆可见高度应为 124.3 m（408 ft）');
    const spire = part(model, 'c07-124m-broadcast-spire-1776ft');
    assert.equal(spire.userData.spireHeightMetres, 124.3);
    assert.equal(spire.userData.mastTotalLengthMetres, 134.4);
    const beacon = part(model, 'c07-1776ft-spire-beacon-lantern');
    assert.ok(Math.abs(bounds(beacon).max.y - 541.3 * UNIT) < 0.002, '信标应到 1,776 ft 顶点');
  });
});

test('塔身是方形反棱柱：8 个正/倒等腰玻璃三角面、61 m 底边、45.7 m 顶边，顶方形旋转 45°', () => {
  withModel((model) => {
    const shaft = part(model, 'c03-eight-triangle-chamfered-shaft');
    const geo = shaft.geometry;
    const index = geo.index;
    assert.ok(index, '塔身应有三角面索引');
    const pos = geo.getAttribute('position');
    const v = (i: number) => new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
    let sideTris = 0;
    let isosceles = 0;
    for (let t = 0; t < index.count; t += 3) {
      const p: THREE.Vector3[] = [v(index.getX(t)), v(index.getX(t + 1)), v(index.getX(t + 2))];
      const ys = new Set(p.map((q) => q.y.toFixed(3)));
      if (ys.size === 1) continue; // 顶部封口
      sideTris++;
      const d: number[] = [p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[0])].sort((a, b) => a - b);
      assert.ok(d[2] - d[0] > 1, '侧三角面不应为等边三角形');
      if (Math.abs(d[1] - d[2]) < 1e-3) isosceles++;
    }
    assert.equal(sideTris, 8, '应为四正四倒共 8 个等腰三角幕墙面');
    assert.equal(isosceles, 8, '每个侧三角面的两条斜边应等长');

    const bottom = [...new Map(verts(shaft).filter((p) => Math.abs(p.y - 57 * UNIT) < 1e-4)
      .map((p) => [`${p.x.toFixed(3)},${p.z.toFixed(3)}`, p])).values()];
    const top = [...new Map(verts(shaft).filter((p) => Math.abs(p.y - 417 * UNIT) < 1e-4)
      .map((p) => [`${p.x.toFixed(3)},${p.z.toFixed(3)}`, p])).values()];
    assert.equal(bottom.length, 4);
    assert.equal(top.length, 4);

    const minPair = (pts: THREE.Vector3[]) => {
      let m = Infinity;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        m = Math.min(m, Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z));
      }
      return m;
    };
    assert.ok(Math.abs(minPair(bottom) - 61 * UNIT) < 0.005, '底方形边长应 61 m');
    assert.ok(Math.abs(minPair(top) - 45.7 * UNIT) < 0.005, '顶方形边长应 45.7 m');

    const az = (p: THREE.Vector3) => ((Math.atan2(p.z, p.x) * 180) / Math.PI + 360) % 360;
    const bAz = bottom.map(az).sort((a, b) => a - b);
    const tAz = top.map(az).sort((a, b) => a - b);
    for (const a of bAz) {
      const nearest = Math.min(...tAz.map((b) => Math.abs((((a - b) % 360) + 540) % 360 - 180)));
      assert.ok(Math.abs(nearest - 45) < 1.5, `顶方形相对底方形应旋转 45°，实测差 ${nearest.toFixed(1)}°`);
    }
  });
});

test('基座是 61 m × 61 m 的方形平面，顶部 57 m（186 ft）', () => {
  withModel((model) => {
    const core = part(model, 'c02-cubic-57m-podium-core');
    const b = bounds(core);
    const size = b.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x / UNIT - 61) < 0.15, `基座宽应 61 m，实测 ${(size.x / UNIT).toFixed(2)}`);
    assert.ok(Math.abs(size.z / UNIT - 61) < 0.15, `基座深应 61 m，实测 ${(size.z / UNIT).toFixed(2)}`);
    assert.ok(Math.abs(b.max.y / UNIT - 57) < 0.1, `基座顶应 57 m，实测 ${(b.max.y / UNIT).toFixed(2)}`);
    const fins = part(model, 'c02-prismatic-glass-fin-facade');
    assert.ok(bounds(fins).max.y <= b.max.y + 0.01, '鳍片不应高过基座顶');
  });
});

test('基座玻璃鳍片：13 层错缝 × 30 列，单片约 13′4″ × 2 ft，倾角按规律递变', () => {
  withModel((model) => {
    const fins = part(model, 'c02-prismatic-glass-fin-facade');
    assert.equal(fins.userData.finRowCount, 13, '57 m 基座约分成 13 行 13′4″ 鳍片');
    assert.equal(fins.userData.finColumnCountPerSide, 30);
    assert.equal(fins.userData.staggeredRows, true, '上下行应错开半格，而不是通高竖条');
    assert.ok(fins.userData.finCount > 1000, `可见鳍片应足够密集，实测 ${fins.userData.finCount}`);
    assert.ok(Math.abs(fins.userData.finHeightMetres - 4.064) < 0.3, '单片鳍片高应约 13 ft 4 in = 4.06 m');
    assert.ok(Math.abs(fins.userData.finWidthMetres - 0.61) < 0.08, '单片鳍片宽应约 2 ft = 0.61 m');
    const angles: number[] = fins.userData.tiltAngleRadians;
    assert.ok(new Set(angles.map((a) => a.toFixed(2))).size >= 8, '鳍片应以多个固定倾角重复排列');
    assert.ok(angles.some((a) => a > 0.15) && angles.some((a) => a < -0.15), '倾角应左右摆转');
    assert.equal(triangles(fins), fins.userData.finCount * 12, '每片鳍片应由独立的三维盒构成');
    const m = material(fins);
    assert.ok(m.roughness < 0.3 && m.metalness > 0.3, '鳍片应为低粗糙度反光玻璃');
    assert.ok(bounds(fins).min.y > 0.08 && bounds(fins).max.y < 1.02);
  });
});

test('基座每行鳍片之间有 8 英寸（0.20 m）水平不锈钢条，共 14 道', () => {
  withModel((model) => {
    const slats = part(model, 'c02-embossed-stainless-slat-grid');
    assert.equal(slats.userData.slatRowCount, 14);
    assert.ok(Math.abs(slats.userData.slatWidthMetres - 0.2) < 0.02, '横条宽应约 8 in = 0.20 m');
    assert.ok(slats.userData.slatSpacingMetres > 3.7 && slats.userData.slatSpacingMetres < 4.2);
    assert.ok(triangles(slats) >= 14 * 4 * 12, '每道横条应绕四个面各布一段');
    const m = material(slats);
    assert.ok(m.metalness > 0.7 && m.roughness < 0.35, '应为拉丝不锈钢条');
    const levels = new Set<string>();
    for (const p of verts(slats)) levels.add((Math.round(p.y / 0.002) * 0.002).toFixed(3));
    // 14 道横条 edge 前后共 28 个 y 层
    assert.ok(levels.size >= 24, `应能读出多道水平横条，实测 ${levels.size} 个 y 层`);
  });
});

test('四面都有 60 ft（18.3 m）高的玻璃入口，入口玻璃带为随视角变化的二向色薄膜', () => {
  withModel((model) => {
    const portal = part(model, 'c02-lobby-entrance-portals');
    assert.equal(portal.userData.portalSideCount, 4);
    const h = bounds(portal).getSize(new THREE.Vector3()).y / UNIT;
    assert.ok(h > 17.3 && h < 19.0, `入口玻璃高应约 60 ft = 18.3 m，实测 ${h.toFixed(1)} m`);
    assert.equal(portal.userData.portalHeightMetres, 18.3);
    const pv = verts(portal);
    assert.ok(pv.some((p) => p.z > 0.55) && pv.some((p) => p.z < -0.55), '应同时有南北两面入口');
    assert.ok(pv.some((p) => p.x > 0.55) && pv.some((p) => p.x < -0.55), '应同时有东西两面入口');

    const band = part(model, 'c02-dichroic-lobby-glass');
    const film = band.material as THREE.MeshPhysicalMaterial;
    assert.ok(film instanceof THREE.MeshPhysicalMaterial, '入口二向色玻璃带应为 MeshPhysicalMaterial 薄膜材质');
    // r02 WebGL probe (c4-deep450) values: deep base, no white clearcoat, stronger IOR and a
    // thinner film tune the visible casts; they are not new historical evidence. Roughness 0.04
    // is the runtime-swept value (0.03 and 0.04 read the same) and satisfies the shared 0.04 floor.
    assert.ok(Math.abs(film.iridescence - 1.0) < 1e-6, `二向色薄膜 iridescence 应为 1.0，实测 ${film.iridescence}`);
    assert.ok(Math.abs(film.iridescenceIOR - 1.8) < 1e-6, `薄膜 IOR 应为 1.8，实测 ${film.iridescenceIOR}`);
    assert.equal(film.iridescenceThicknessMinimum, 100, '薄膜厚度下限应为 100 nm');
    assert.equal(film.iridescenceThicknessMaximum, 450, '薄膜厚度上限应为 450 nm');
    assert.equal(film.clearcoat, 0, '二向色薄膜不得再有白色清漆（clearcoat 必须为 0）');
    assert.ok(Math.abs(film.roughness - 0.04) < 1e-6, `薄膜 roughness 应为 0.04，实测 ${film.roughness}`);
    assert.equal(film.metalness, 0, '二向色薄膜 metalness 应为 0');
    assert.ok(Math.abs(film.ior - 1.5) < 1e-6, `物理玻璃基础 ior 应为 1.5，实测 ${film.ior}`);
    assert.equal(film.color.getHex(), 0x4d5c70, `薄膜基色应为深蓝灰 #4d5c70，实测 #${film.color.getHexString()}`);
    assert.equal(film.userData.pbrSurface, 'architecturalGlass', '二向色薄膜应保留共享 PBR 管线 surface 标记');
    for (const gone of ['green', 'aqua', 'violet']) {
      assert.equal(model.root.getObjectByName(PREFIX + `c02-dichroic-lobby-glass-${gone}`), undefined, `旧固定色网格 ${gone} 应已移除`);
    }
    const pb = bounds(portal);
    const bb = bounds(band);
    assert.ok(bb.min.y > pb.min.y - 1e-4 && bb.max.y < pb.max.y + 1e-4, '二向色玻璃带应落在 60 ft 入口范围内');
    assert.ok(bb.min.x < -0.55 && bb.max.x > 0.55 && bb.min.z < -0.55 && bb.max.z > 0.55, '二向色玻璃带应覆盖四面入口');
    assert.equal(triangles(band), 48, '四面连续玻璃带各由一个 box（12 三角面）组成');
  });
});

test('入口上方有外挑的不锈钢雨篷，每面 11 根放射状托梁', () => {
  withModel((model) => {
    const canopy = part(model, 'c02-stainless-entry-canopies-and-rakers');
    assert.equal(canopy.userData.rakerCount, 44);
    assert.equal(canopy.userData.rakerPerSide, 11);
    assert.equal(triangles(canopy), 624, '雨篷应为 8 块面板 + 44 根托梁');
    const b = bounds(canopy);
    assert.ok(b.max.y > 0.42 && b.max.y < 0.45, '雨篷应位于入口顶部约 0.41–0.43 u');
    assert.ok(b.max.x > 0.69 && b.max.z > 0.69, '雨篷应明显外挑出 61 m 基座立面');
    const m = material(canopy);
    assert.ok(m.metalness > 0.7, '雨篷应为不锈钢');
    assert.ok(b.min.y < 0.40, '托梁应从雨篷下方向外放射');
  });
});

test('雨篷上方有 “ONE WORLD TRADE CENTER” 金属字标，共 19 个字母', () => {
  withModel((model) => {
    const sign = part(model, 'c02-one-world-trade-center-sign-lettering');
    assert.equal(sign.userData.signText, 'ONE WORLD TRADE CENTER');
    assert.equal(sign.userData.letterCount, 19);
    assert.equal(triangles(sign), 19 * 2 * 2 * 12 + 4 * 12,
      '19 字母在四面幕墙上都应出现；每面另加 1 条载体轨（4 面 × 12 三角）把字承到鳍尖');
    const b = bounds(sign);
    const canopy = bounds(part(model, 'c02-stainless-entry-canopies-and-rakers'));
    assert.ok(b.min.y > canopy.max.y, '字标应位于雨篷上方');
    assert.ok(b.max.y < 0.47, '字标不应高过入口顶部太多');
    assert.ok(b.max.x > 0.57 && b.max.z > 0.57, '字标应围绕四面入口');
    assert.ok(material(sign).metalness > 0.7, '字标应为浅色金属');
  });
});

test('入口钢索玻璃幕墙由 X 形不锈钢驳接爪节点固定，共 192 个', () => {
  withModel((model) => {
    const spider = part(model, 'c02-cable-net-spider-fittings');
    assert.equal(spider.userData.spiderFittingCount, 192);
    assert.equal(spider.userData.nodesPerFace, 48);
    assert.equal(triangles(spider), 192 * 2 * 12, '每节点由两条交叉钢爪组成');
    const b = bounds(spider);
    assert.ok(b.min.y > 0.09 && b.max.y < 0.41, '驳接爪应落在 60 ft 入口玻璃之内');
    assert.ok(material(spider).metalness > 0.7);
  });
});

test('基座鳍片背后是四面连续的反射玻璃幕墙，不是裸露的黑色核心筒', () => {
  withModel((model) => {
    const backing = part(model, 'c02-podium-reflective-curtain-wall-backing');
    assert.equal(backing.userData.sideCount, 4);
    assert.equal(triangles(backing), 4 * 12, '四面玻璃背板');
    const b = bounds(backing);
    assert.ok(Math.abs((b.max.x - b.min.x) / UNIT - 61) < 0.3, '背板应覆盖 61 m 面宽');
    assert.ok(b.min.y < 0.09 && b.max.y > 1.0, '背板应贯穿基座立面');
    const m = material(backing);
    assert.ok(m.roughness < 0.25 && m.metalness > 0.3, '背板应为反光玻璃');
    assert.ok(m.color.b > m.color.r, '背板应为蓝色玻璃');
  });
});

test('屋顶女儿墙是 6 ft 金属+玻璃带：底 415.14 m（1,362 ft）、顶 417.0 m（1,368 ft）', () => {
  withModel((model) => {
    const glass = part(model, 'c05-rooftop-glass-parapet');
    const caps = part(model, 'c05-stainless-parapet-rails');
    const band = new THREE.Box3().setFromObject(glass).union(new THREE.Box3().setFromObject(caps));
    assert.ok(Math.abs(band.max.y - 417.0 * UNIT) < 0.001, '女儿墙顶应正好到 417 m');
    assert.ok(Math.abs(band.min.y - 415.14 * UNIT) < 0.002, '女儿墙底应到 415.14 m（原北塔高）');
    assert.ok(Math.abs(band.getSize(new THREE.Vector3()).y / UNIT - 1.86) < 0.05, '带高应约 6 ft = 1.86 m');
    assert.equal(glass.userData.isMetalAndGlassBand, true);
    assert.ok(glass.userData.parapetTopMetres === 417.0 && glass.userData.parapetBottomMetres === 415.14);
    assert.ok(bounds(glass).max.y <= 417.0 * UNIT + 1e-4, '不应再是高出屋面的 4.6 m 玻璃栏板');
    assert.ok(material(glass).roughness < 0.3 && material(caps).metalness > 0.7, '应由玻璃 + 不锈钢压顶组成');
  });
});

test('幕墙面板模数：88 道 13′4″ 楼层横缝、每个三角面 40 跨约 5 ft 宽竖梃', () => {
  withModel((model) => {
    const grid = part(model, 'c04-curtain-wall-spandrel-grid');
    assert.equal(grid.userData.floorBandCount, 88);
    assert.equal(grid.userData.mullionBayCountPerTriangle, 40);
    assert.ok(Math.abs(grid.userData.floorPanelHeightMetres - 4.064) < 0.08, '层高/面板高应约 13 ft 4 in');
    assert.ok(Math.abs(grid.userData.basePanelWidthMetres - 1.524) < 0.05, '基座处玻璃板宽应约 5 ft');
    const ys = [...new Set(verts(grid).map((p) => p.y.toFixed(2)))];
    assert.ok(ys.length > 60, '应有密集的楼层横缝');
    assert.ok(bounds(grid).min.y <= 57 * UNIT + 0.002 && bounds(grid).max.y >= 417 * UNIT - 0.002, '幕墙网格应贯穿全塔');
    const m = material(grid);
    assert.ok(m.metalness > 0.4 && m.roughness < 0.4, '横缝/竖梃应为不锈钢金属，而不是白漆');
  });
});

test('两道机械百叶层分列观景层上下：345–373 m 与 386.6–415.14 m', () => {
  withModel((model) => {
    const mech = part(model, 'c05-upper-mechanical-louver-band');
    assert.equal(mech.userData.mechanicalBandCount, 2);
    assert.deepEqual(mech.userData.mechanicalBandSpansMetres, [[345.0, 373.0], [386.6, 415.14]]);
    assert.deepEqual(mech.userData.mechanicalFloorNumbers, [[91, 99], [103, 104]]);
    const b = bounds(mech);
    assert.ok(Math.abs(b.min.y - 345 * UNIT) < 0.002, '机械百叶应从 345 m 的办公层顶开始');
    assert.ok(Math.abs(b.max.y - 415.14 * UNIT) < 0.002, '上机械层应顶到 415.14 m 的女儿墙底');
    const ys = verts(mech).map((p) => p.y);
    const inGap = ys.filter((y) => y > 373 * UNIT + 0.01 && y < 386.6 * UNIT - 0.01);
    assert.equal(inGap.length, 0, '观景层 373–386.6 m 应留给玻璃，不应画成深色百叶');
  });
});

test('机械层通风槽：短玻璃板与空槽的几何比例约 0.76（估算），不再是 0.58', () => {
  withModel((model) => {
    const slots = part(model, 'c05-mechanical-vent-slot-glazing');
    assert.equal(slots.userData.slotBandCount, 2);
    assert.equal(slots.userData.slotCountPerTriangleBand, 20);
    assert.ok(Math.abs(slots.userData.slotWidthRatio - 0.76) < 1e-6, 'slotWidthRatio 应为估算中值 0.76');
    assert.equal(triangles(slots), 2 * 2 * 4 * 20 * 2, '两个机械带 × 8 个三角面 × 20 条窄板');
    const b = bounds(slots);
    assert.ok(b.min.y > 345 * UNIT && b.max.y < 415.14 * UNIT + 0.001);
    assert.ok(material(slots).roughness < 0.3, '通风槽之间的帘墙条应为玻璃');
    const mechMesh = part(model, 'c05-upper-mechanical-louver-band');
    const mech = bounds(mechMesh);
    assert.ok(b.min.y >= mech.min.y && b.max.y <= mech.max.y, '窄板不能越出机械带');
    // Real-geometry check: horizontal slice at mid upper band, count first hits on the short
    // glass strips vs the dark louver band. 0.94 = the 0.03..0.97 u band span; the per-pitch
    // ratio is glass/(glass+dark)/0.94.
    const yMid = ((386.6 + 415.14) / 2) * UNIT;
    let glass = 0;
    let dark = 0;
    const samples = 4001;
    for (let i = 0; i < samples; i++) {
      const x = -0.3 + (0.6 * i) / (samples - 1);
      const ray = new THREE.Raycaster(new THREE.Vector3(x, yMid, 2), new THREE.Vector3(0, 0, -1));
      const hits = ray.intersectObjects([slots, mechMesh], false);
      if (!hits.length) continue;
      if (hits[0].object === slots) glass++;
      else if (hits[0].object === mechMesh) dark++;
    }
    assert.ok(glass + dark > 1000, `射线应命中机械带（实测 glass=${glass}, dark=${dark}）`);
    const ratio = glass / (glass + dark) / 0.94;
    assert.ok(Math.abs(ratio - 0.76) <= 0.04, `实测每格玻璃/节距 ${ratio.toFixed(3)} 应在 0.72–0.80`);
  });
});

test('观景层 100–102（顶板 386.6 m / 1,268 ft）是夹在两道百叶之间的一整条明亮玻璃带', () => {
  withModel((model) => {
    const obs = part(model, 'c05-observatory-three-level-glass-band');
    assert.equal(obs.userData.floorCount, 3);
    assert.deepEqual(obs.userData.floorNumbers, [100, 101, 102]);
    assert.equal(obs.userData.topSlabMetres, 386.6);
    const b = bounds(obs);
    assert.ok(Math.abs(b.min.y - 373 * UNIT) < 0.002, `观景带底应约 373 m，实测 ${(b.min.y / UNIT).toFixed(1)}`);
    assert.ok(Math.abs(b.max.y - 386.6 * UNIT) < 0.002, `观景带顶应 386.6 m，实测 ${(b.max.y / UNIT).toFixed(1)}`);
    const shaft = material(part(model, 'c03-eight-triangle-chamfered-shaft'));
    assert.notEqual(material(obs).color.getHex(), shaft.color.getHex(), '观景层应与标准办公层玻璃区分开');
    const l = material(obs).color;
    assert.ok(l.r + l.g + l.b > shaft.color.r + shaft.color.g + shaft.color.b, '观景层玻璃应更明亮');
    const upper = part(model, 'c05-upper-mechanical-louver-band');
    assert.ok(b.min.y >= bounds(upper).min.y && b.max.y <= bounds(upper).max.y);
  });
});

test('八条不锈钢倒角折棱每条三槽，从基座 57 m 连续收至 417 m 屋顶', () => {
  withModel((model) => {
    const flutes = part(model, 'c04-stainless-steel-corner-flutes');
    assert.equal(flutes.userData.cornerFluteCount, 8);
    assert.equal(flutes.userData.channelsPerFlute, 3);
    assert.equal(flutes.userData.fluteSegmentCount, 8 * 3 + 4, '8 条角棱 × 3 槽 + 4 条屋顶檐口');
    assert.equal(triangles(flutes), flutes.userData.fluteSegmentCount * 12);
    const b = bounds(flutes);
    assert.ok(b.min.y <= 57 * UNIT + 0.002, '折棱应从 57 m 基座起');
    assert.ok(Math.abs(b.max.y - 417 * UNIT) < 0.002, '折棱不应高出 417 m 屋顶');
    assert.ok(material(flutes).metalness > 0.75 && material(flutes).roughness < 0.35, '折棱应为拉丝不锈钢');
  });
});

test('屋顶三层圆形通信平台环：36 根径向辐条，中心保留小轮毂而不是实心大鼓', () => {
  withModel((model) => {
    const ring = part(model, 'c06-rooftop-communications-ring');
    assert.equal(ring.userData.platformTierCount, 3);
    assert.equal(ring.userData.radialStrutCount, 36);
    assert.equal(ring.userData.platformTierYOffsetsU.length, 3);
    assert.ok(ring.userData.platformRadiusMetres > 15 && ring.userData.platformRadiusMetres < 20, '平台环半径应约 17 m');
    assert.ok(ring.userData.centralHubRadiusMetres < ring.userData.platformRadiusMetres / 3, '中心不能是直径过半的实心鼓');
    const b = bounds(ring);
    assert.ok(b.min.y > 417 * UNIT - 0.001 && b.min.y < 417 * UNIT + 0.03, '通信环应直接坐在屋顶上');
    assert.ok(b.max.y - 417 * UNIT < 0.20, '三层通信环应只占屋顶上方约 9 m 内（旧模型 0.30 u 实心鼓过高）');
    assert.ok(b.max.x - b.min.x > 0.6, '环形平台应明显外挑');
    const ys = [...new Set(verts(ring).map((p) => p.y.toFixed(3)))].map(Number);
    let tierHits = 0;
    for (const off of ring.userData.platformTierYOffsetsU as number[]) {
      if (ys.some((y) => Math.abs(y - (417 * UNIT + off)) < 0.02)) tierHits++;
    }
    assert.equal(tierHits, 3, '实际几何应能读出三层不同的平台高度');
  });
});

test('屋顶是深色金属甲板，三层通信环与格构桅杆落在屋面上', () => {
  withModel((model) => {
    const deck = part(model, 'c05-rooftop-deck');
    assert.equal(deck.userData.isRooftopDeck, true);
    const b = bounds(deck);
    const shaft = bounds(part(model, 'c03-eight-triangle-chamfered-shaft'));
    assert.ok(b.max.y > 417 * UNIT && b.max.y < 417 * UNIT + 0.01, '甲板应略高于 417 m 的屋顶结构面');
    assert.ok((b.max.x - b.min.x) > 1.0 && (b.max.x - b.min.x) < 1.2, '甲板应填满 45.7 m 方顶（旋转 45°）');
    assert.ok(b.min.x > shaft.min.x + 0.01 && b.max.x < shaft.max.x - 0.01, '甲板应落在女儿墙内侧');
    const lum = 0.2126 * material(deck).color.r + 0.7152 * material(deck).color.g + 0.0722 * material(deck).color.b;
    assert.ok(lum < 0.3, '屋顶甲板应为深色金属，而不是亮玻璃');
    const ring = bounds(part(model, 'c06-rooftop-communications-ring'));
    assert.ok(ring.min.y <= b.max.y + 0.002, '通信环应坐落/穿接在屋顶甲板上');
  });
});

test('桅杆 8 节逐级收分、7 道维护环，底径 4.27 m、最大遮护环直径 6.70 m', () => {
  withModel((model) => {
    const spire = part(model, 'c07-124m-broadcast-spire-1776ft');
    assert.equal(spire.userData.sectionCount, 8);
    assert.equal(spire.userData.collarCount, 7);
    assert.equal(spire.userData.mastBaseDiameterMetres, 4.27);
    assert.equal(spire.userData.maxShroudDiameterMetres, 6.7);
    const vs = verts(spire);
    const kingpin = vs.filter((p) => p.y > 7.55 && p.y < 7.65).map((p) => Math.hypot(p.x, p.z));
    const baseDiameter = (Math.max(...kingpin) * 2) / UNIT;
    assert.ok(baseDiameter > 4.1 && baseDiameter < 4.9, `桅杆底部应约 4.27 m 宽，实测 ${baseDiameter.toFixed(2)} m`);
    // 8 个独立截面 lathe 从 0.028 u 半径逐节收到针尖 0.0052 u。
    const tipRadii = vs.filter((p) => p.y > 9.6).map((p) => Math.hypot(p.x, p.z));
    assert.ok(tipRadii.length > 0, '桅杆尖部应有几何顶点');
    assert.ok(Math.max(...tipRadii) < 0.02, '桅杆上段应收到 1 m 以内的针尖');
    assert.ok(baseDiameter > Math.max(...tipRadii) * 2 * 5, '桅杆应从 4.27 m 底部显著收细到针尖');
    assert.ok(spire.userData.crowNestFractionOfSpire === 0.27, '鸦巢平台应约在桅杆 27% 高度处');
  });
});

test('桅杆基座是 8 腿 6 层带斜撑的格构钢架，上接约 27% 高度的鸦巢平台', () => {
  withModel((model) => {
    const spire = part(model, 'c07-124m-broadcast-spire-1776ft');
    assert.equal(spire.userData.latticeLegCount, 8);
    assert.equal(spire.userData.latticeBayLevels, 6);
    assert.equal(spire.userData.crowNestFractionOfSpire, 0.27);
    const vs = verts(spire);
    const low = vs.filter((p) => p.y > 7.55 && p.y < 7.65).map((p) => Math.hypot(p.x, p.z));
    assert.ok(Math.max(...low) < 0.046, '基座段应是细的格构桅杆（半径 <2.6 m），不是旧模型的粗实心锥台');
    const crownY = 417 * UNIT + (541.3 - 417) * UNIT * 0.27;
    const nest = vs.filter((p) => Math.abs(p.y - crownY) < 0.02).map((p) => Math.hypot(p.x, p.z));
    assert.ok(nest.length > 0, '27% 高度处应有鸦巢平台的几何顶点');
    assert.ok(Math.max(...nest) > 0.057, '鸦巢平台半径应约 3.35 m');
    assert.ok(triangles(spire) > 2500, '格构杆件与塔身分段应有足够几何量');
  });
});

test('4 根芳纶拉索（8 股）从桅杆鸦巢斜拉到三层通信环', () => {
  withModel((model) => {
    const stays = part(model, 'c07-aramid-guy-cables');
    assert.equal(stays.userData.primaryCableCount, 4);
    assert.equal(stays.userData.guyLineCount, 8);
    assert.equal(stays.userData.cableDiameterMetres, 0.15);
    assert.equal(triangles(stays), 8 * 12, '8 股缆线各由一根细长杆件表示');
    const b = bounds(stays);
    assert.ok(b.max.y > 8.0 && b.max.y < 8.2, '缆线上端应挂在约 8.11 u 的鸦巢平台');
    assert.ok(b.min.y > 7.60 && b.min.y < 7.70, '缆线下端应落到三层通信环顶面');
    assert.ok(b.max.x - b.min.x > 0.4, '缆线应向外张开并连到通信环');
    const rope = material(stays);
    const spire = part(model, 'c07-124m-broadcast-spire-1776ft');
    assert.ok(rope.metalness < 0.15, `芳纶拉索应为非金属，实测 metalness=${rope.metalness}`);
    assert.ok(rope.roughness > 0.5, `芳纶拉索应为哑光，实测 roughness=${rope.roughness}`);
    assert.ok(rope !== material(spire), '芳纶拉索不应与桅杆共用拉丝钢材质');
  });
});
