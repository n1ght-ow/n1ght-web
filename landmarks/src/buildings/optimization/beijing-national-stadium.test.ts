import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 国家体育场「鸟巢」v2 深度重做几何断言。
 * 证据：Arup Journal 1/2009（A02 p.11/20/32/34/36–37）、NCE 2008（A04）、CCTV 2007（A08）、官网（A05/A07）。
 * - 24 榀沿开口切向拉通的 12 m 深主门式桁架（外弦 c05-primary-portal-truss-arches + 内弦腹杆 c05-primary-inner-webs）。
 * - 24 根三肢组合柱（2 斜向桁架肢 + 1 全高内侧竖向菱形钢柱肢），桩承台沉入花岗岩台基面。
 * - 外层 884 片不规则单层张拉 ETFE + 垂直下方约 13 m 处内层 PTFE 声学吊顶（带吊杆连接）。
 * - 6 段结构独立混凝土碗体（200 mm 宽变形缝贯穿三层看台），与钢壳脱开约 14–16 m。
 */
const UNIT = 0.024;
const PLINTH_H = 0.14;
const RX_OCULUS = (185 / 2) * UNIT;
const RZ_OCULUS = (127 / 2) * UNIT;
const PREFIX = 'beijing-national-stadium:';
const ETFE_S0 = 0.54;
const ETFE_S1 = 1.0;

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

test('24 榀切向主门式桁架：两柱脚收拢、跨中与屋面保持 12 m 级开放腹杆深度', () => {
  withModel((model) => {
    const outer = named(model, 'c05-primary-portal-truss-arches');
    const innerWebs = named(model, 'c05-primary-inner-webs');
    const op = positions(outer);
    const ip = positions(innerWebs);
    assert.equal(outer.userData.primaryTrussCount, 24);
    assert.equal(outer.userData.trussSegments, 26);
    assert.equal(outer.userData.spanBays, 10);
    assert.equal(outer.userData.trussDepthMeters, 12);
    assert.equal(op.count, 24 * 26 * 24);
    assert.equal(ip.count, 24 * 26 * 2 * 24);

    let minMidDepthM = Infinity;
    let maxMidDepthM = -Infinity;
    let maxFootDepthM = 0;
    for (let truss = 0; truss < 24; truss++) {
      for (let seg = 0; seg < 26; seg++) {
        const oc = barCentroid(op, (truss * 26 + seg) * 24);
        const ic = barCentroid(ip, (truss * 26 + seg) * 2 * 24);
        const depthM = oc.distanceTo(ic) / UNIT;
        if (seg === 0 || seg === 25) {
          maxFootDepthM = Math.max(maxFootDepthM, depthM);
        } else if (seg >= 5 && seg <= 20) {
          minMidDepthM = Math.min(minMidDepthM, depthM);
          maxMidDepthM = Math.max(maxMidDepthM, depthM);
        }
      }
    }
    assert.ok(maxFootDepthM < 6.5, `柱脚首段弦距 ${maxFootDepthM.toFixed(2)} m 应收拢向钢靴`);
    assert.ok(minMidDepthM > 10.5, `主体中段最小弦距 ${minMidDepthM.toFixed(2)} m 应保持 12 m 级`);
    assert.ok(maxMidDepthM < 13.5, `主体中段最大弦距 ${maxMidDepthM.toFixed(2)} m 不应远超 12 m 口径`);

    const b = new THREE.Box3().setFromObject(outer);
    assert.ok(b.max.y > 1.78 && b.max.y < 1.92, `主桁架拱顶 ${b.max.y.toFixed(3)} u 应达 69 m 级`);
    assert.ok(b.min.y <= PLINTH_H + 0.02, '主桁架柱脚应落至台基面');
    assert.ok(b.max.x > RX_OCULUS + 1.5, '主桁架仍应环抱开口');
  });
});

test('内层 PTFE 声学吊顶：位于 ETFE 垂直下方约 13 m、独立材质、无异常上翻、不遮中央开口', () => {
  withModel((model) => {
    const etfe = named(model, 'c04-etfe-translucent-roof-skin');
    const ptfe = named(model, 'c04-ptfe-acoustic-ceiling');
    assert.equal(ptfe.userData.membraneMaterial, 'PTFE');
    assert.equal(ptfe.userData.membraneLayer, 'inner acoustic ceiling');
    assert.equal(ptfe.userData.layerGapMeters, 13);
    assert.equal(ptfe.userData.documentedPanelCountApprox, 800);
    const eMat = etfe.material as THREE.MeshPhysicalMaterial;
    const pMat = ptfe.material as THREE.MeshPhysicalMaterial;
    assert.notEqual(pMat, eMat, '内层 PTFE 必须是独立材质');
    assert.equal(pMat.transparent, false);
    assert.equal(pMat.side, THREE.DoubleSide);
    assert.equal(pMat.opacity, 1);
    assert.equal(typeof pMat.userData.pbrSurface, 'string');

    const eb = new THREE.Box3().setFromObject(etfe);
    const pb = new THREE.Box3().setFromObject(ptfe);
    assert.ok(pb.max.y < eb.max.y - 0.25, `PTFE 顶 ${pb.max.y.toFixed(3)} 应显著低于 ETFE 顶 ${eb.max.y.toFixed(3)}（防法线翻转角尖）`);

    const pp = positions(ptfe);
    assert.equal(pp.count, (64 + 1) * (14 + 1));
    let minR = Infinity;
    for (let i = 0; i < pp.count; i++) {
      const r = Math.hypot(pp.getX(i) / RX_OCULUS, pp.getZ(i) / RZ_OCULUS);
      minR = Math.min(minR, r);
    }
    assert.ok(minR > 0.98, `PTFE 内缘归一化半径 ${minR.toFixed(3)} 不得侵占开口`);

    // 通过从 ETFE 顶面向下垂直射线采样实测两层竖向净距（应稳定在 ~13 m）
    const rc = new THREE.Raycaster();
    let sampled = 0;
    for (const [x, z] of [
      [0, 2.3],
      [0, -2.3],
      [2.9, 0],
      [-2.9, 0],
      [1.8, 1.8],
    ]) {
      rc.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0));
      const eh = rc.intersectObject(etfe, false)[0];
      const ph = rc.intersectObject(ptfe, false)[0];
      if (!eh || !ph) continue;
      const gapM = (eh.point.y - ph.point.y) / UNIT;
      assert.ok(gapM > 12.2 && gapM < 13.8, `(${x},${z}) 处双层膜净距 ${gapM.toFixed(2)} m 应约 13 m`);
      sampled++;
    }
    assert.ok(sampled >= 4, `至少 4 处采样成功，实际 ${sampled}`);

    const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
    assert.equal(ray.intersectObject(ptfe, true).length, 0, '中央开口不得被 PTFE 遮住');
    assert.equal(ray.intersectObject(etfe, true).length, 0, '中央开口不得被 ETFE 遮住');
    assert.ok(named(model, 'c04-ptfe-hanger-ribs'), 'PTFE 吊顶应配承托吊杆连接到主结构');
  });
});

test('碗体 6 个结构独立段：6 条贯穿三层看台的 0.2 m 暗色变形缝', () => {
  withModel((model) => {
    const joints = named(model, 'c03-bowl-segment-joints');
    const bowl = named(model, 'c03-crimson-inner-seating-bowl');
    assert.equal(joints.userData.structuralSegmentCount, 6);
    assert.equal(joints.userData.expansionJointCount, 6);
    assert.equal(joints.userData.expansionJointWidthMeters, 0.2);
    assert.equal(bowl.userData.structuralSegmentCount, 6);
    assert.notEqual(joints.material, bowl.material);
    const jm = joints.material as THREE.MeshStandardMaterial;
    assert.ok(jm.color.r + jm.color.g + jm.color.b < 0.5, '缝带应为暗色凹缝');

    const p = positions(joints);
    assert.equal(p.count, 6 * (3 * 6 * 6 + 12 * 4)); // 6 段 × (内 3 层×6 步×6 顶点 + 外 12 段×4 顶点)
    assert.equal(triangleCount(joints), 6 * (3 * 6 * 4 + 12 * 2));
    assert.ok(
      new THREE.Box3().setFromObject(joints).max.x >
        new THREE.Box3().setFromObject(named(model, 'c03-outer-red-band-mid')).max.x - 0.05,
      '6 条变形缝应延伸贯通外红碗带外表面',
    );

    // 缝宽实测 = 0.2 m
    let minW = Infinity;
    let maxW = -Infinity;
    for (let i = 0; i + 1 < p.count; i += 2) {
      const w =
        Math.hypot(p.getX(i) - p.getX(i + 1), p.getY(i) - p.getY(i + 1), p.getZ(i) - p.getZ(i + 1)) /
        UNIT;
      minW = Math.min(minW, w);
      maxW = Math.max(maxW, w);
    }
    assert.ok(Math.abs(minW - 0.2) < 0.01 && Math.abs(maxW - 0.2) < 0.01, `缝宽 ${minW.toFixed(3)}–${maxW.toFixed(3)} m 应为 0.2 m`);

    // 聚类验证 6 条缝均匀分布整圈
    const angles: number[] = [];
    for (let i = 0; i < p.count; i++) angles.push(Math.atan2(p.getZ(i), p.getX(i)));
    angles.sort((a, b) => a - b);
    const clusters: number[][] = [];
    for (const a of angles) {
      const last = clusters[clusters.length - 1];
      if (last && a - last[last.length - 1] < 0.02) last.push(a);
      else clusters.push([a]);
    }
    if (clusters.length === 7 && clusters[0][0] + Math.PI * 2 - clusters[6][clusters[6].length - 1] < 0.02) {
      clusters[6].push(...clusters[0]);
      clusters.shift();
    }
    assert.equal(clusters.length, 6, `应识别 6 条变形缝，实际 ${clusters.length}`);
    assert.ok(model.explodables.some((part) => part.object === joints), '变形缝应进入结构拆解');
  });
});

test('几何预算、显示模式与拆解清单（36 批 / ≤95k 三角）', () => {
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
    assert.equal(meshes, 36, `v2 细化完成后应为 36 mesh，实际 ${meshes}`);
    assert.equal(model.explodables.length, meshes, '每个批次都应可拆解');
    assert.ok(tris > 55000 && tris <= 95000, `总三角 ${Math.round(tris)} 应在 55k..95k 范围内`);

    const ptfe = named(model, 'c04-ptfe-acoustic-ceiling');
    const joints = named(model, 'c03-bowl-segment-joints');
    const ptfeStd = ptfe.material;
    const jointsStd = joints.material;
    model.applyDisplayMode('maquette');
    assert.notEqual(ptfe.material, ptfeStd);
    assert.notEqual(joints.material, jointsStd);
    model.applyDisplayMode('wireframe');
    assert.notEqual(ptfe.material, ptfeStd);
    model.applyDisplayMode('standard');
    assert.equal(ptfe.material, ptfeStd);
    assert.equal(joints.material, jointsStd);
  });
});

test('碗内六个集散层与 28 个示意疏散口对应', () => {
  withModel((model) => {
    const decks = named(model, 'c03-concourse-decks');
    const vomitories = named(model, 'c03-vomitory-entry-portals');
    assert.equal(decks.userData.concourseLevelCount, 6);
    assert.equal(vomitories.userData.levelCount, 6);
    assert.equal(vomitories.userData.portalCount, 28);
    assert.deepEqual(vomitories.userData.portalsPerLevel, [5, 5, 5, 5, 4, 4]);
    assert.equal(positions(vomitories).count, 28 * 24);
    assert.equal(triangleCount(vomitories), 28 * 12);
    assert.ok(positions(decks).count > 800, '集散层及悬挑鼻板应有充足环形顶点');
  });
});

test('ETFE 屋面为 884 片不规则 3–8 边形单层张拉膜（非气枕）', () => {
  withModel((model) => {
    const etfe = named(model, 'c04-etfe-translucent-roof-skin');
    assert.equal(etfe.userData.panelCount, 884);
    assert.equal(etfe.userData.documentedInstalledEtfePanelCount, 884);
    assert.equal(etfe.userData.documentedArupEtfePanelCountApprox, 1000);
    assert.equal(etfe.userData.cushionCount, undefined);
    assert.equal(etfe.userData.modeledGridKind, 'schematic-irregular-884');
    const ids = etfe.geometry.getAttribute('panelId');
    const sides = etfe.geometry.getAttribute('panelSides');
    const uAttr = etfe.geometry.getAttribute('panelU');
    const sAttr = etfe.geometry.getAttribute('panelS');
    assert.ok(ids && sides && uAttr && sAttr);
    const byId = new Map<number, number>();
    const histogram = new Map<number, number>();
    for (let i = 0; i < sides.count; i++) {
      const id = ids.getX(i);
      const n = sides.getX(i);
      assert.ok(Number.isInteger(n) && n >= 3 && n <= 8, `panel ${id} 边数 ${n} 应为 3–8`);
      const s = sAttr.getX(i);
      assert.ok(s >= ETFE_S0 - 1e-6 && s <= ETFE_S1 + 1e-6);
      if (!byId.has(id)) {
        byId.set(id, n);
        histogram.set(n, (histogram.get(n) ?? 0) + 1);
      } else {
        assert.equal(byId.get(id), n);
      }
    }
    assert.equal(byId.size, 884);
    assert.ok(histogram.size >= 4, '面板边数应多样，不是规则网格');
  });
});

test('24 根三肢组合柱：钢靴、全高内侧竖向菱形肢与沉入花岗岩台基的同轴桩承台', () => {
  withModel((model) => {
    const c05 = named(model, 'c05-primary-portal-truss-arches');
    const bases = named(model, 'c05-column-base-assemblies');
    const caps = named(model, 'c05-column-pilecaps');
    assert.equal(c05.userData.columnTrussCount, 24);
    assert.equal(c05.userData.portalFrameEquivalents, 12);
    assert.equal(bases.userData.columnBaseAssemblyCount, 24);
    assert.equal(bases.userData.steelShoeCount, 24);
    assert.equal(bases.userData.verticalDiamondCount, 24);
    assert.equal(bases.userData.verticalDiamondScope, 'full-height-inner-limb');
    assert.equal(caps.userData.pileCapCount, 24);

    // 桩承台应沉入花岗岩台基面，避免大白墩突出广场
    const capBounds = new THREE.Box3().setFromObject(caps);
    assert.ok(capBounds.max.y <= PLINTH_H + 0.015, `桩承台顶 ${capBounds.max.y.toFixed(3)} u 应贴平或微高于台基面`);

    // 24 个钢靴位于前 24 盒；24 个桩承台逐一同轴
    const bp = positions(bases);
    const cp = positions(caps);
    assert.equal(cp.count, 24 * 24);
    assert.equal(triangleCount(caps), 24 * 12);
    for (let shaft = 0; shaft < 24; shaft++) {
      const sCenter = barCentroid(bp, shaft * 24);
      const cCenter = barCentroid(cp, shaft * 24);
      assert.ok(
        Math.hypot(sCenter.x - cCenter.x, sCenter.z - cCenter.z) < 0.015,
        `桩承台 ${shaft} 应与钢靴同轴`,
      );
    }
  });
});
