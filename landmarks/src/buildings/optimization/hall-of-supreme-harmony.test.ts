import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('hall-of-supreme-harmony');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`hall-of-supreme-harmony:${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function triangleCount(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

function vertexExtents(mesh: THREE.Mesh, filter: (x: number, y: number, z: number) => boolean) {
  const p = mesh.geometry.getAttribute('position');
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  let count = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (!filter(x, y, z)) continue;
    count++;
    min.min(new THREE.Vector3(x, y, z));
    max.max(new THREE.Vector3(x, y, z));
  }
  return { min, max, count };
}

test('下檐腰檐顶边收成上层檐墙矩形，屋面升到上层额枋带下缘', () => {
  withModel((model) => {
    const lower = named(model, 'c09-lower-glazed-hip-roof');
    const p = lower.geometry.getAttribute('position');
    let maxY = -Infinity;
    for (let i = 0; i < p.count; i++) maxY = Math.max(maxY, p.getY(i));
    const top = vertexExtents(lower, (_x, y) => y > maxY - 0.004);
    assert.ok(top.count > 0, '下檐屋顶应有顶圈顶点');
    // 腰檐顶边应为矩形（上层檐墙外廓 5.216 × 2.56 u），不再塌成一条 z≈0 的假脊线。
    assert.ok(Math.abs(top.max.x - 2.608) < 0.02, `顶边半宽 ${top.max.x.toFixed(3)} 应≈2.608（上层檐墙半宽）`);
    assert.ok(Math.abs(top.max.z - 1.28) < 0.02, `顶边半深 ${top.max.z.toFixed(3)} 应≈1.28（上层檐墙半深）`);
    assert.ok(top.min.z < -1.26, '顶边应覆盖 -Z 一侧，不是单坡');
    assert.ok(maxY > 2.24 && maxY < 2.28, `下檐顶边应升到约 2.263 u（上层额枋带下缘），实际 ${maxY.toFixed(3)}`);
    // 上层檐墙下缘 (2.123) 至少在屋面之上不再有整条裸露红墙。
    assert.ok(maxY > 2.123, '屋面应盖住上层檐墙下段');
  });
});

test('内柱只在上层檐墙轮廓内升到上层檐下，不再穿出下檐屋面', () => {
  withModel((model) => {
    const columns = named(model, 'c05-colonnade-columns');
    const tall = vertexExtents(columns, (_x, y) => y > 2.05);
    assert.ok(tall.count > 0, '上层檐墙轮廓内的内柱仍应升到上层檐下');
    assert.ok(Math.abs(tall.max.x) <= 2.0839 + 0.052 + 0.002, `高柱顶点不应越过上层墙半宽，实际 ${tall.max.x.toFixed(3)}`);
    assert.ok(Math.abs(tall.min.x) <= 2.0839 + 0.052 + 0.002);
    assert.ok(Math.abs(tall.max.z) <= 1.1173 + 0.052 + 0.002, `高柱顶点不应越过上层墙半深，实际 ${tall.max.z.toFixed(3)}`);
    assert.ok(Math.abs(tall.min.z) <= 1.1173 + 0.052 + 0.002);
    // 轮廓外（|x|≈2.5883、|z|<1.3）的 8 根内柱：柱顶必须被截到屋面以下（<1.85），
    // before 这些柱的柱顶在 2.40，从下檐屋面里戳出来。
    const outside = vertexExtents(columns, (x, _y, z) => Math.abs(Math.abs(x) - 2.5883) < 0.06 && Math.abs(z) < 1.3);
    assert.ok(outside.count > 0, '应仍保留位于檐墙轮廓外的内柱');
    assert.ok(outside.max.y < 1.85, `轮廓外内柱柱顶 ${outside.max.y.toFixed(3)} 应低于下檐屋面（原 2.40 穿出）`);
  });
});

test('南/北/东/西下檐柱头均设雀替，共 64 只并带鎏金卷边', () => {
  withModel((model) => {
    const queti = named(model, 'c07-queti-brackets');
    const gold = named(model, 'c07-queti-gilt-scrolls');
    assert.equal(queti.userData.quetiCount, 64);
    assert.equal(queti.userData.southNorthCount, 44);
    assert.equal(queti.userData.eastWestCount, 20);
    // 每只 3 块阶梯形木件 = 192 个盒体 → 192 × 12 三角面。
    assert.equal(triangleCount(queti), 192 * 12);
    const b = new THREE.Box3().setFromObject(queti);
    assert.ok(Math.abs(b.max.x + b.min.x) < 0.01, '雀替应东西对称');
    assert.ok(Math.abs(b.max.x - 3.0877) <= 0.01 && Math.abs(b.max.z - 1.7486) <= 0.01,
      `雀替应覆盖东西、南北四面柱头（bbox max ${b.max.x.toFixed(3)}/${b.max.z.toFixed(3)}）`);
    assert.ok(b.min.y > 1.45 && b.max.y < 1.58, '雀替应挂在额枋之下、门楣之上');
    // 由南向北射线，明间西侧檐柱右臂处应命中雀替而不是只有额枋/柱。
    const raycaster = new THREE.Raycaster(new THREE.Vector3(-0.334, 1.5515, 4.5), new THREE.Vector3(0, 0, -1));
    const hit = raycaster.intersectObject(queti, false)[0];
    assert.ok(hit, '明间西柱右侧应命中雀替');
    // 卷边（金）件位于木件前缘，高度/范围略大于木件。
    const gb = new THREE.Box3().setFromObject(gold);
    assert.ok(gb.max.y > b.max.y - 0.002 || gb.min.y < b.min.y + 0.002, '鎏金卷边应勾出雀替下缘');
    assert.ok(triangleCount(gold) > 0);
  });
});

test('斗拱每攒每踩增加横向栱臂，最外踩加下斜昂嘴', () => {
  withModel((model) => {
    const arms = named(model, 'c07-dougong-cross-arms');
    assert.equal(arms.userData.crossArmCount, (46 + 26) * 2 * 3 + (38 + 20) * 2 * 4);
    assert.equal(arms.userData.angNoseCount, (46 + 26) * 2 + (38 + 20) * 2);
    // 896 根横臂 + 260 根昂嘴 = 1156 个盒体 × 12 三角面，几何真实在场。
    assert.equal(triangleCount(arms), 1156 * 12);
    const b = new THREE.Box3().setFromObject(arms);
    assert.ok(b.min.y < 1.75 && b.max.y > 2.33, '横拱应同时出现在下檐与上檐斗拱层');
    assert.ok(b.max.x > 3.04 && b.min.x < -3.04, '横拱应沿正背与两山四面展开');
    assert.ok(b.max.z > 1.86 && b.min.z < -1.86, '横拱应随出跳伸到檐下');
    // 下檐最外踩最靠近檐口处应有向下斜出的昂嘴（低于同攒斗拱盒底）。
    const p = arms.geometry.getAttribute('position');
    let minYAtLowerSouth = Infinity;
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) > 1.86 && p.getY(i) < 1.8) minYAtLowerSouth = Math.min(minYAtLowerSouth, p.getY(i));
    }
    assert.ok(minYAtLowerSouth < 1.73, `下檐昂嘴应下斜到约 1.72（低于最外踩盒底 1.749），实际最低 ${minYAtLowerSouth.toFixed(3)}`);
  });
});

test('御路丹陛改为通长蟠龙、云卷与海水江崖浮雕（原为 5 枚离散小方块）', () => {
  withModel((model) => {
    const danbi = named(model, 'c03-imperial-danbi-ramps');
    assert.ok(triangleCount(danbi) > 2000, `丹陛浮雕三角面应显著多于旧离散块，实际 ${triangleCount(danbi)}`);
    const b = new THREE.Box3().setFromObject(danbi);
    assert.ok(Math.abs(b.max.x + b.min.x) < 0.01, '浮雕应保持中轴左右对称（边栏主导包络）');
    assert.ok(b.max.z > 3.2, '浮雕应延伸到南端下级台阶');
    // 最下层丹陛坡面：在 x=0 的 3 个位置垂直向下射线，应命中高出坡面石面的浮雕
    // （旧版该 x 处多为空白，5 个离散小方块不足以覆盖通长范围）。
    const zOuter = 3.70;
    const zInner = 3.28;
    const topAt = (z: number) => {
      const t = (z - zOuter) / (zInner - zOuter);
      // 石面中心线：y=0.032→0.283（tierH=0.271）+ 半厚≈0.026 + 浮雕抬高
      return 0.032 + t * 0.251 + 0.026;
    };
    const raycaster = new THREE.Raycaster();
    let hits = 0;
    for (const t of [0.4545, 0.909]) {
      const z = zOuter + (zInner - zOuter) * t;
      raycaster.set(new THREE.Vector3(0, 2.5, z), new THREE.Vector3(0, -1, 0));
      const hit = raycaster.intersectObject(danbi, false)[0];
      if (hit && hit.point.y > topAt(z) + 0.004) hits++;
    }
    assert.equal(hits, 2, 'x=0 两处应命中高于石面的通长龙身浮雕');
    // 坡脚海水江崖：南端 z 大于 zOuter 的位置仍应有高于石面的浮雕顶点。
    const p = danbi.geometry.getAttribute('position');
    let footRelief = false;
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) > zOuter + 0.02 && p.getY(i) > topAt(zOuter) + 0.006) {
        footRelief = true;
        break;
      }
    }
    assert.ok(footRelief, '坡脚应保留海水江崖水纹的抬高浮雕');
  });
});
