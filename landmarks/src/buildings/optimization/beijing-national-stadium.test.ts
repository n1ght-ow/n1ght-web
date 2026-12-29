import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 本轮（2026-12-23）国家体育场「鸟巢」优化断言。
 * 证据：Arup Journal 2009 特刊（A02）p.11/20/32/34/36–37；A03 Arup 项目页；A08 CCTV 2007。
 * - 屋盖主桁架 12 m 深平面桁架（A02 p.20；A09 称矢高 12.0 m）。
 * - 外层单层张拉 ETFE + 内层单层半透明 PTFE 吊顶，间距约 13 m（A02 p.36–37；A08）。
 * - 碗体 6 个结构独立段，200 mm 宽变形缝贯穿各层（A02 p.11/32/34），与钢壳完全脱开。
 * 旧 fidelity 测试仍固化 2 层平台/28 口与 ETFE 气枕等旧示意，本轮不改它，见 audit.md 待集成修订。
 */
const UNIT = 0.024;
const RX_OCULUS = (185 / 2) * UNIT;
const RZ_OCULUS = (127 / 2) * UNIT;
const PREFIX = 'beijing-national-stadium:';
const TIERS = 36;

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('beijing-national-stadium');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + name);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function positions(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position');
}

function triangleCount(mesh: THREE.Mesh) {
  const index = mesh.geometry.index;
  return index ? index.count / 3 : positions(mesh).count / 3;
}

/** 每件 bar() 的 24 个顶点包围盒的中心（= 该杆件轴线中点）。 */
function barCentroid(p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, start: number) {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = start; i < start + 24; i++) {
    x += p.getX(i);
    y += p.getY(i);
    z += p.getZ(i);
  }
  return new THREE.Vector3(x / 24, y / 24, z / 24);
}

test('主桁架内弦前 4/14 段柱脚收拢、k≥4 段保持 12 m 级', () => {
  withModel((model) => {
    const primary = named(model, 'c05-primary-portal-truss-arches');
    const p = positions(primary);
    // 生成顺序：24 榀 × 14 段 × [外弦, 内弦, 斜腹杆] × 24 顶点。
    assert.equal(p.count, 24 * 14 * 3 * 24);
    assert.equal(triangleCount(primary), 24 * 14 * 3 * 12);
    assert.equal(primary.userData.columnBaseMergeSegments, 4);

    const minByStep = Array.from({ length: 14 }, () => Infinity);
    const maxByStep = Array.from({ length: 14 }, () => -Infinity);
    for (let truss = 0; truss < 24; truss++) {
      let previous = -Infinity;
      for (let step = 0; step < 14; step++) {
        const base = (truss * 14 + step) * 3 * 24;
        const outer = barCentroid(p, base);
        const inner = barCentroid(p, base + 24);
        const depthM = outer.distanceTo(inner) / UNIT;
        minByStep[step] = Math.min(minByStep[step], depthM);
        maxByStep[step] = Math.max(maxByStep[step], depthM);
        if (step <= 4) {
          assert.ok(depthM > previous, `柱脚收拢段 k=${step} 弦距应逐段加大`);
          previous = depthM;
        }
      }
    }
    // 柱脚前 4/14 段从合并基点逐段收拢到 12 m 深（内弦不再穿台基/钢靴）。
    const taperRanges: [number, number, number][] = [
      [0, 2.5, 4.0],
      [1, 5.0, 7.0],
      [2, 7.0, 9.0],
      [3, 10.0, 12.0],
    ];
    for (const [step, lo, hi] of taperRanges) {
      assert.ok(minByStep[step] > lo, `k=${step} 最小弦距 ${minByStep[step].toFixed(2)} m 应 >${lo}`);
      assert.ok(maxByStep[step] < hi, `k=${step} 最大弦距 ${maxByStep[step].toFixed(2)} m 应 <${hi}`);
    }
    for (let step = 4; step < 14; step++) {
      assert.ok(minByStep[step] > 11.7, `k=${step} 最小弦距 ${minByStep[step].toFixed(2)} m 应保持 12 m 级`);
      assert.ok(maxByStep[step] < 12.4, `k=${step} 最大弦距 ${maxByStep[step].toFixed(2)} m 不应超过 12 m 口径`);
    }
    // 旧模型在开口顶段只有约 5.4 m；现在最高一段也保持 12 m 级。
    const topBase = (13 * 3) * 24;
    const topDepth = barCentroid(p, topBase).distanceTo(barCentroid(p, topBase + 24)) / UNIT;
    assert.ok(topDepth > 11.7, `开口顶段弦距 ${topDepth.toFixed(2)} m 应约 12 m`);
    // 主桁架外轮廓与落地范围未因加厚而走样。
    const b = new THREE.Box3().setFromObject(primary);
    assert.ok(b.max.y > 1.8, '主桁架仍应达到 69 m 级轮廓');
    assert.ok(b.min.y < 0.14, '主桁架柱脚应落至台基面');
    assert.ok(b.max.x > RX_OCULUS + 1.5, '主桁架仍应环抱开口');
  });
});

test('内层 PTFE 声学吊顶：位于 ETFE 下方约 13 m、独立材质、不遮中央开口', () => {
  withModel((model) => {
    const etfe = named(model, 'c04-etfe-translucent-roof-skin');
    const ptfe = named(model, 'c04-ptfe-acoustic-ceiling');
    assert.equal(ptfe.userData.membraneMaterial, 'PTFE');
    assert.equal(ptfe.userData.membraneLayer, 'inner acoustic ceiling');
    assert.equal(ptfe.userData.layerGapMeters, 13);
    assert.equal(ptfe.userData.documentedPanelCountApprox, 800);
    const eMat = etfe.material as THREE.MeshPhysicalMaterial;
    const pMat = ptfe.material as THREE.MeshPhysicalMaterial;
    assert.notEqual(pMat, eMat, '内层 PTFE 必须是独立材质，不能复用外层 ETFE');
    assert.equal(pMat.transparent, true);
    assert.equal(pMat.side, THREE.DoubleSide);
    assert.ok(pMat.opacity >= 0.8 && pMat.opacity <= 0.95, `内层膜不透明度 ${pMat.opacity} 应接近 0.9`);
    assert.ok(pMat.roughness >= 0.04 && pMat.roughness <= 0.99);
    assert.ok(pMat.metalness >= 0 && pMat.metalness <= 1);
    assert.equal(typeof pMat.userData.pbrSurface, 'string');

    const eb = new THREE.Box3().setFromObject(etfe);
    const pb = new THREE.Box3().setFromObject(ptfe);
    assert.ok(pb.max.y < eb.max.y, 'PTFE 吊顶最高点应低于 ETFE 外膜最高点');
    // PTFE 仍是 64×16 采样；与同一 (θ,s) 的光顺 ETFE 面逐点比较。ETFE 现在为 884 片
    // 不规则面板，不能再要求两者顶点一一对应。
    const pp = positions(ptfe);
    assert.equal(pp.count, (64 + 1) * (16 + 1));
    let gapMinM = Infinity;
    let gapMaxM = -Infinity;
    for (let iv = 0; iv <= 16; iv++) {
      for (let iu = 0; iu <= 64; iu++) {
        const i = iv * 65 + iu;
        const s = ETFE_S0 + (iv / 16) * (ETFE_S1 - ETFE_S0);
        const theta = (iu / 64) * Math.PI * 2;
        const gap = (etfeRoofPoint(theta, s).y - pp.getY(i)) / UNIT;
        gapMinM = Math.min(gapMinM, gap);
        gapMaxM = Math.max(gapMaxM, gap);
      }
    }
    assert.ok(gapMinM > 12.5 && gapMinM < 13.5, `两层最小间距 ${gapMinM.toFixed(2)} m 应约 13 m`);
    assert.ok(gapMaxM > 12.5 && gapMaxM < 13.6, `两层最大间距 ${gapMaxM.toFixed(2)} m 应约 13 m 级`);

    // 仍是环形膜：内缘围合 185×127 m 开口，不盖场心。
    const p = pp;
    assert.equal(p.count, (64 + 1) * (16 + 1));
    let minR = Infinity;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i) / RX_OCULUS, p.getZ(i) / RZ_OCULUS);
      minR = Math.min(minR, r);
    }
    assert.ok(minR > 0.98, `PTFE 内缘离场心归一化半径 ${minR.toFixed(3)} 不得小于 1`);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
    assert.equal(ray.intersectObject(ptfe, true).length, 0, '中央开口射线不得击中 PTFE 吊顶');
    assert.equal(ray.intersectObject(etfe, true).length, 0, '中央开口射线也不得击中 ETFE 外膜');
  });
});

test('碗体 6 个结构独立段：6 条贯穿看台坡面的暗色变形缝，方位均匀、范围贴合看台', () => {
  withModel((model) => {
    const joints = named(model, 'c03-bowl-segment-joints');
    const bowl = named(model, 'c03-crimson-inner-seating-bowl');
    assert.equal(joints.userData.structuralSegmentCount, 6);
    assert.equal(joints.userData.expansionJointCount, 6);
    assert.equal(joints.userData.expansionJointWidthMeters, 0.2);
    assert.equal(bowl.userData.structuralSegmentCount, 6);
    assert.equal(bowl.userData.expansionJointWidthMeters, 0.2);
    assert.notEqual(joints.material, bowl.material, '变形缝应为独立暗色构件，不是红碗表面染色');
    const jm = joints.material as THREE.MeshStandardMaterial;
    assert.ok(jm.color.r + jm.color.g + jm.color.b < 0.5, '缝带应为暗色凹缝');
    assert.equal(triangleCount(joints), TIERS * 6 * 4);
    const p = positions(joints);
    assert.equal(p.count, TIERS * 6 * 6);

    // 把顶点方位角按 0.02 rad 聚类，必须恰好是 6 条缝，且大致相隔 60°。
    const angles: number[] = [];
    for (let i = 0; i < p.count; i++) angles.push(Math.atan2(p.getZ(i), p.getX(i)));
    angles.sort((a, b) => a - b);
    const clusters: number[][] = [];
    for (const a of angles) {
      const last = clusters[clusters.length - 1];
      if (last && a - last[last.length - 1] < 0.02) last.push(a);
      else clusters.push([a]);
    }
    // 跨 ±π 处的同一缝可能在排序后分成首尾两簇，合并它们。
    const first = clusters[0];
    const last = clusters[clusters.length - 1];
    if (clusters.length === 7 && first[0] + Math.PI * 2 - last[last.length - 1] < 0.02) {
      last.push(...first);
      clusters.shift();
    }
    assert.equal(clusters.length, 6, `应能识别 6 条变形缝，实际聚类 ${clusters.length}`);
    const centers = clusters
      .map((c) => c.reduce((s, v) => s + v, 0) / c.length)
      .sort((a, b) => a - b);
    for (const c of clusters) assert.equal(c.length, TIERS * 6, '每条缝应由 36 个梯级 × 6 顶点组成');
    // 椭圆上参数角等分不等同于几何 atan2 等分（长轴 X、短轴 Z），因此只验相邻簇间隔
    // 在 60° 的椭圆畸变范围内，且六簇确实覆盖整圈。
    for (let i = 0; i < 6; i++) {
      const next = i === 5 ? centers[0] + Math.PI * 2 : centers[i + 1];
      const gap = next - centers[i];
      assert.ok(gap > 0.75 && gap < 1.25, `第 ${i + 1} 条缝的方位角间隔 ${gap.toFixed(3)} 应在约 60° 的椭圆畸变范围内`);
    }

    // 缝带从跑道边缘的看台底一路贯穿到看台顶部，且不得越出红碗包围盒。
    const jb = new THREE.Box3().setFromObject(joints);
    const bb = new THREE.Box3().setFromObject(bowl);
    assert.ok(jb.min.y > 0.15, `缝带起点 ${jb.min.y.toFixed(3)} 应落在看台底边附近`);
    assert.ok(bb.max.y - jb.max.y < 0.02, '缝带应到达看台坡顶');
    assert.ok(jb.min.x > bb.min.x - 0.01 && jb.max.x < bb.max.x + 0.01, '缝带不得越出看台范围');
    assert.ok(jb.min.z > bb.min.z - 0.01 && jb.max.z < bb.max.z + 0.01, '缝带不得越出看台范围');
    assert.ok(model.explodables.some((part) => part.object === joints), '新增缝带应进入结构层拆解');
  });
});

test('新增柱脚组合与桩承台不破坏几何预算、显示模式与拆解清单（27 批 / <60k 三角）', () => {
  withModel((model) => {
    let meshes = 0;
    let tris = 0;
    model.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      meshes++;
      const mat = object.material as THREE.MeshStandardMaterial;
      assert.equal(typeof mat.userData.pbrSurface, 'string', `${object.name} 应有 pbrSurface`);
      assert.ok(mat.roughness >= 0.04 && mat.roughness <= 0.99);
      assert.ok(mat.metalness >= 0 && mat.metalness <= 1);
      tris += triangleCount(object);
    });
    assert.equal(meshes, 27, '本轮新增柱脚组合与桩承台两个批次后应为 27 mesh');
    assert.equal(model.explodables.length, meshes, '每个新增批次都应可拆解');
    assert.ok(tris > 55052 && tris <= 60000, `总三角 ${Math.round(tris)} 应比改前 55052 略增但守住 60k`);

    const ptfe = named(model, 'c04-ptfe-acoustic-ceiling');
    const joints = named(model, 'c03-bowl-segment-joints');
    const ptfeStd = ptfe.material;
    const jointsStd = joints.material;
    model.applyDisplayMode('maquette');
    assert.notEqual(ptfe.material, ptfeStd, '白模模式应切换 PTFE 吊顶材质');
    assert.notEqual(joints.material, jointsStd, '白模模式应切换变形缝材质');
    model.applyDisplayMode('wireframe');
    assert.notEqual(ptfe.material, ptfeStd, '线框模式应切换 PTFE 吊顶材质');
    model.applyDisplayMode('standard');
    assert.equal(ptfe.material, ptfeStd, '实体模式应恢复 PTFE 吊顶材质');
    assert.equal(joints.material, jointsStd, '实体模式应恢复变形缝材质');
  });
});

const ETFE_S0 = 0.56;
const ETFE_S1 = 0.99;

/** 光顺张拉 ETFE 面的解析位置（与 builder 的 nestPoint 0.99 / -0.035 同一口径）。 */
function etfeRoofPoint(theta: number, s: number) {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const saddle = 1.0272 + (1.6608 - 1.0272) * sin * sin;
  const u = Math.max(0, Math.min(1, (s - 0.55) / 0.45));
  const rx = THREE.MathUtils.lerp(3.996 * 0.992, RX_OCULUS, u) * 0.99;
  const rz = THREE.MathUtils.lerp(3.552 * 0.992, RZ_OCULUS, u) * 0.99;
  const arc = saddle * (0.9 + 0.1 * Math.sin(u * Math.PI * 0.78));
  return new THREE.Vector3(cos * rx, 0.14 + arc - 0.035, sin * rz);
}

test('Beijing National Stadium bowl joints are 0.2 m wide across six independent segments', () => {
  withModel((model) => {
    const joints = named(model, 'c03-bowl-segment-joints');
    const bowl = named(model, 'c03-crimson-inner-seating-bowl');
    assert.equal(bowl.userData.structuralSegmentCount, 6);
    assert.equal(joints.userData.expansionJointCount, 6);
    assert.equal(joints.userData.expansionJointWidthMeters, 0.2);
    assert.ok(Math.abs(joints.userData.jointLineWidthUnits / UNIT - 0.2) < 0.004);
    const p = positions(joints);
    assert.equal(p.count, TIERS * 6 * 6);
    assert.equal(triangleCount(joints), TIERS * 6 * 4);
    // 每级 6 顶点 = 3 对（内踏面边、外踏面边、踢面顶）；每对顶点间距就是缝带全宽。
    let minW = Infinity;
    let maxW = -Infinity;
    let pairs = 0;
    for (let i = 0; i + 1 < p.count; i += 2) {
      const w =
        Math.hypot(p.getX(i) - p.getX(i + 1), p.getY(i) - p.getY(i + 1), p.getZ(i) - p.getZ(i + 1)) /
        UNIT;
      minW = Math.min(minW, w);
      maxW = Math.max(maxW, w);
      pairs++;
    }
    assert.equal(pairs, TIERS * 6 * 3);
    assert.ok(
      Math.abs(minW - 0.2) < 0.01 && Math.abs(maxW - 0.2) < 0.01,
      `缝带全宽 ${minW.toFixed(3)}–${maxW.toFixed(3)} m 应为 0.2 m`,
    );
  });
});

test('Beijing National Stadium bowl has six concourse levels with twenty-eight schematic vomitories', () => {
  withModel((model) => {
    const decks = named(model, 'c03-concourse-decks');
    const vomitories = named(model, 'c03-vomitory-entry-portals');
    assert.equal(decks.userData.concourseLevelCount, 6);
    assert.equal(vomitories.userData.levelCount, 6);
    assert.equal(vomitories.userData.portalCount, 28);
    const perLevel = vomitories.userData.portalsPerLevel as number[];
    assert.deepEqual(perLevel, [5, 5, 5, 5, 4, 4]);
    assert.equal(perLevel.reduce((a, b) => a + b, 0), 28);
    assert.ok(perLevel.every((n) => n >= 4 && n <= 5));
    assert.equal(positions(decks).count, 6 * (56 + 1) * 3, '6 个集散层应为 6×57×3 顶点');
    assert.equal(triangleCount(decks), 6 * 56 * 4, '6 个集散层应为 6×56×4 三角');
    assert.equal(positions(vomitories).count, 28 * 24, '28 个示意疏散口各 1 盒');
    assert.equal(triangleCount(vomitories), 28 * 12);
    // 6 个平台层位的平均 y 应逐层升高。
    const dp = positions(decks);
    const stride = 57 * 3;
    let previous = -Infinity;
    for (let tier = 0; tier < 6; tier++) {
      let sum = 0;
      for (let i = 0; i < stride; i++) sum += dp.getY(tier * stride + i);
      const mean = sum / stride;
      assert.ok(mean > previous + 0.001, '集散层应逐层升高');
      previous = mean;
    }
  });
});

test('Beijing National Stadium ETFE roof has 884 installed panels without inflated cushions', () => {
  withModel((model) => {
    const etfe = named(model, 'c04-etfe-translucent-roof-skin');
    assert.equal(etfe.userData.panelCount, 884);
    assert.equal(etfe.userData.documentedInstalledEtfePanelCount, 884);
    assert.equal(etfe.userData.documentedArupEtfePanelCountApprox, 1000);
    assert.equal(etfe.userData.cushionCount, undefined);
    assert.equal(etfe.userData.modeledGridKind, 'schematic-irregular-884');
    const ids = etfe.geometry.getAttribute('panelId');
    const uAttr = etfe.geometry.getAttribute('panelU');
    const sAttr = etfe.geometry.getAttribute('panelS');
    assert.ok(ids && uAttr && sAttr, 'ETFE 需有 panelId/panelU/panelS 属性');
    const seen = new Set<number>();
    const p = positions(etfe);
    let maxDev = 0;
    for (let i = 0; i < p.count; i++) {
      seen.add(ids.getX(i));
      const s = sAttr.getX(i);
      assert.ok(s >= ETFE_S0 - 1e-6 && s <= ETFE_S1 + 1e-6);
      const expected = etfeRoofPoint(uAttr.getX(i), s);
      maxDev = Math.max(
        maxDev,
        expected.distanceTo(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))),
      );
    }
    assert.equal(seen.size, 884);
    assert.ok(
      maxDev < 0.0005,
      `ETFE 顶点应贴合光顺张拉面、不得有枕形鼓起（最大偏差 ${maxDev.toFixed(5)} u）`,
    );
    assert.notEqual(p.count, 1105);
    assert.ok(triangleCount(etfe) > 3000 && triangleCount(etfe) < 3600);
  });
});

test('Beijing National Stadium ETFE outer skin is a flat single layer 13 m above the PTFE ceiling', () => {
  withModel((model) => {
    const etfe = named(model, 'c04-etfe-translucent-roof-skin');
    const ptfe = named(model, 'c04-ptfe-acoustic-ceiling');
    const eMat = etfe.material as THREE.MeshPhysicalMaterial;
    const pMat = ptfe.material as THREE.MeshPhysicalMaterial;
    assert.notEqual(eMat, pMat, '内外层必须是独立材质');
    assert.equal(eMat.transparent, true);
    assert.equal(eMat.side, THREE.DoubleSide);
    assert.equal(etfe.userData.thicknessMm, 0.25);
    assert.equal(etfe.userData.thicknessModeled, false);
    assert.equal(ptfe.userData.membraneMaterial, 'PTFE');
    assert.equal(ptfe.userData.layerGapMeters, 13);
    assert.equal(ptfe.userData.documentedPanelCountApprox, 800);
    const pp = positions(ptfe);
    assert.equal(pp.count, (64 + 1) * (16 + 1));
    let minGap = Infinity;
    let maxGap = -Infinity;
    for (let iv = 0; iv <= 16; iv++) {
      for (let iu = 0; iu <= 64; iu++) {
        const i = iv * 65 + iu;
        const s = ETFE_S0 + (iv / 16) * (ETFE_S1 - ETFE_S0);
        const theta = (iu / 64) * Math.PI * 2;
        const gap = (etfeRoofPoint(theta, s).y - pp.getY(i)) / UNIT;
        minGap = Math.min(minGap, gap);
        maxGap = Math.max(maxGap, gap);
      }
    }
    assert.ok(minGap > 12.5 && minGap < 13.5, `两层最小间距 ${minGap.toFixed(2)} m 应约 13 m`);
    assert.ok(maxGap > 12.5 && maxGap < 13.6, `两层最大间距 ${maxGap.toFixed(2)} m 应约 13 m 级`);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
    assert.equal(ray.intersectObject(etfe, true).length, 0, '中央开口不得被 ETFE 遮住');
    assert.equal(ray.intersectObject(ptfe, true).length, 0, '中央开口不得被 PTFE 遮住');
  });
});

test('Beijing National Stadium ETFE panels are irregular three-to-eight-sided polygons', () => {
  withModel((model) => {
    const etfe = named(model, 'c04-etfe-translucent-roof-skin');
    const sides = etfe.geometry.getAttribute('panelSides');
    const ids = etfe.geometry.getAttribute('panelId');
    const uAttr = etfe.geometry.getAttribute('panelU');
    const sAttr = etfe.geometry.getAttribute('panelS');
    assert.ok(sides && ids && uAttr && sAttr, 'ETFE 需有 panelSides/panelId/panelU/panelS 属性');
    assert.equal(sides.count, positions(etfe).count);
    const byId = new Map<number, number>();
    const histogram = new Map<number, number>();
    let minS = Infinity;
    let maxS = -Infinity;
    let minU = Infinity;
    let maxU = -Infinity;
    for (let i = 0; i < sides.count; i++) {
      const id = ids.getX(i);
      const n = sides.getX(i);
      assert.ok(Number.isInteger(n) && n >= 3 && n <= 8, `panel ${id} 边数 ${n} 应为 3–8`);
      if (byId.has(id)) assert.equal(byId.get(id), n, '同一面板的边数应一致');
      else {
        byId.set(id, n);
        histogram.set(n, (histogram.get(n) ?? 0) + 1);
      }
      minS = Math.min(minS, sAttr.getX(i));
      maxS = Math.max(maxS, sAttr.getX(i));
      minU = Math.min(minU, uAttr.getX(i));
      maxU = Math.max(maxU, uAttr.getX(i));
    }
    assert.equal(byId.size, 884);
    let minSides = Infinity;
    let maxSides = 0;
    for (const n of byId.values()) {
      minSides = Math.min(minSides, n);
      maxSides = Math.max(maxSides, n);
    }
    assert.equal(minSides, 3, '应含三角形面板');
    assert.equal(maxSides, 8, '应含八边形面板');
    assert.ok(histogram.size >= 4, '面板边数应多样，不是规则网格');
    assert.ok(minS >= ETFE_S0 - 1e-6 && maxS <= ETFE_S1 + 1e-6);
    assert.ok(minU >= -1e-6 && maxU <= Math.PI * 2 + 1e-6);
  });
});

test('Beijing National Stadium primary supports are 24 column trusses equivalent to 12 portal frames', () => {
  withModel((model) => {
    const c05 = named(model, 'c05-primary-portal-truss-arches');
    assert.equal(c05.userData.primaryTrussCount, 24);
    assert.equal(c05.userData.columnTrussCount, 24);
    assert.equal(c05.userData.portalFrameEquivalents, 12);
    assert.equal(c05.userData.columnBaseAssembliesMesh, 'c05-column-base-assemblies');
    assert.equal(c05.userData.pileCapMesh, 'c05-column-pilecaps');
    const bases = named(model, 'c05-column-base-assemblies');
    const caps = named(model, 'c05-column-pilecaps');
    assert.equal(bases.userData.columnBaseAssemblyCount, 24);
    assert.equal(bases.userData.steelShoeCount, 24);
    assert.equal(bases.userData.verticalDiamondCount, 24);
    assert.equal(caps.userData.pileCapCount, 24);
    assert.equal(positions(bases).count, 48 * 24, '24 钢靴 + 24 竖向菱形 = 48 盒');
    assert.equal(triangleCount(bases), 48 * 12);
    assert.equal(positions(caps).count, 24 * 24, '24 个桩承台各 1 盒');
    assert.equal(triangleCount(caps), 24 * 12);
  });
});

test('Beijing National Stadium column bases lift the inner chord above the shoes and add short vertical diamond stubs', () => {
  withModel((model) => {
    const c05 = named(model, 'c05-primary-portal-truss-arches');
    const p = positions(c05);
    assert.equal(p.count, 24 * 14 * 3 * 24);
    assert.equal(c05.userData.columnBaseMergeSegments, 4);
    // BoxGeometry 24 顶点：py 面（8..11）在 +Y 端（q1，s1）；ny 面（12..15）在 -Y 端（q0，s0）。
    const barEnds = (barBase: number) => {
      const avg = (start: number) => {
        let x = 0;
        let y = 0;
        let z = 0;
        for (let i = start; i < start + 4; i++) {
          x += p.getX(barBase + i);
          y += p.getY(barBase + i);
          z += p.getZ(barBase + i);
        }
        return new THREE.Vector3(x / 4, y / 4, z / 4);
      };
      return { a: avg(12), b: avg(8) };
    };
    const shoeTop = 0.235; // 钢靴中心 y=0.185、高 0.10 → 顶 0.235 u
    let minFirstNodeY = Infinity;
    let minQ0Y = Infinity;
    let maxQ0Y = -Infinity;
    let bodyDepthMin = Infinity;
    let bodyDepthMax = -Infinity;
    for (let truss = 0; truss < 24; truss++) {
      for (let step = 0; step < 14; step++) {
        const base = (truss * 14 + step) * 3 * 24;
        const innerBar = base + 24;
        const ends = barEnds(innerBar);
        if (step === 0) {
          minFirstNodeY = Math.min(minFirstNodeY, ends.b.y);
          minQ0Y = Math.min(minQ0Y, ends.a.y);
          maxQ0Y = Math.max(maxQ0Y, ends.a.y);
        }
        if (step >= 4) {
          const depth = barCentroid(p, base).distanceTo(barCentroid(p, innerBar)) / UNIT;
          bodyDepthMin = Math.min(bodyDepthMin, depth);
          bodyDepthMax = Math.max(bodyDepthMax, depth);
        }
      }
    }
    assert.ok(
      minFirstNodeY > shoeTop,
      `内弦 s=1/14 首节点 ${minFirstNodeY.toFixed(4)} u 应高于钢靴顶 ${shoeTop} u`,
    );
    assert.ok(
      minQ0Y > 0.13 && maxQ0Y < 0.15,
      `内弦基点 ${minQ0Y.toFixed(4)}–${maxQ0Y.toFixed(4)} u 应落在台基顶`,
    );
    assert.ok(
      bodyDepthMin > 11.7 && bodyDepthMax < 12.4,
      `k≥4 弦距 ${bodyDepthMin.toFixed(2)}–${bodyDepthMax.toFixed(2)} m 应约 12 m`,
    );

    const bases = named(model, 'c05-column-base-assemblies');
    const caps = named(model, 'c05-column-pilecaps');
    const bp = positions(bases);
    const cp = positions(caps);
    assert.equal(bases.userData.verticalDiamondCount, 24);
    assert.equal(bases.userData.verticalDiamondScope, 'base-stub-schematic');
    assert.ok(
      bases.userData.verticalDiamondHeightMaxMeters <= 6,
      '竖向菱形只应是柱脚短段示意（≤6 m），不是全柱身',
    );
    assert.equal(caps.userData.pileCapCount, 24);
    // 后 24 个盒为竖向菱形短段；逐盒量高必须落在柱脚短段范围。
    const diamondHeights: number[] = [];
    for (let box = 24; box < 48; box++) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < 24; i++) {
        lo = Math.min(lo, bp.getY(box * 24 + i));
        hi = Math.max(hi, bp.getY(box * 24 + i));
      }
      diamondHeights.push((hi - lo) / UNIT);
    }
    assert.equal(diamondHeights.length, 24);
    assert.ok(
      Math.max(...diamondHeights) < 6,
      `竖向菱形最大高度 ${Math.max(...diamondHeights).toFixed(2)} m 应 ≤6 m`,
    );
    assert.ok(Math.min(...diamondHeights) > 2, `竖向菱形最小高度 ${Math.min(...diamondHeights).toFixed(2)} m 应 >2 m`);
    // 前 24 个盒为钢靴（后 24 个为竖向菱形）；24 个桩承台应在对应柱脚正下方。
    for (let shaft = 0; shaft < 24; shaft++) {
      let bx = 0;
      let bz = 0;
      let cx = 0;
      let cz = 0;
      for (let i = 0; i < 24; i++) {
        bx += bp.getX(shaft * 24 + i);
        bz += bp.getZ(shaft * 24 + i);
        cx += cp.getX(shaft * 24 + i);
        cz += cp.getZ(shaft * 24 + i);
      }
      assert.ok(
        Math.hypot(bx / 24 - cx / 24, bz / 24 - cz / 24) < 0.01,
        `桩承台 ${shaft} 应与钢靴同轴`,
      );
    }
  });
});
