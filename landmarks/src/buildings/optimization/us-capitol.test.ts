import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 美国国会大厦（us-capitol）本轮专项回归：
 * - 西立面中央门廊：Roose 1880s 向导等文献的 10 柱 / 8 柱成对，射线逐柱实测；
 * - 穹顶鼓座：方形底座改为与周廊同心的阶梯圆环（照片中无方台），射线 16 方位等径；
 * - 灯笼顶冠：白色科林斯柱列之上的钟形盖 / 肋 / 座为深色铸铁青铜，另有 12 肋；
 *   顶像重塑为带盾牌 / 杖剑 / 鹰首盔的 5.94 m 青铜像，脚落在球座上。
 * 结论均从真实构建后的 THREE 几何 / 材质 / 射线测量取得，不用源码常量自证。
 */

const UNIT = 10 / 229;
const PREFIX = 'us-capitol:';

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('us-capitol');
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

function bounds(mesh: THREE.Object3D) {
  mesh.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(mesh);
}

test('西立面中央门廊为 10 柱（2 根单柱 + 4 组成对柱），不是 6 根；逐柱射线可数', () => {
  withModel((model) => {
    const order = part(model, 'c04-west-center-portico-order');
    assert.equal(order.userData.frontColumnCount, 10, '西中央门廊前沿应为 10 柱');
    assert.equal(order.userData.coupledPairCount, 4, '其中 8 根为 4 组成对柱');
    assert.ok(bounds(order).max.z < 0, '西中央门廊应位于 -Z（西）侧');

    // 在柱身中段高度沿 X 扫描，从西侧（-Z）向 +Z 打水平射线；统计连续命中区间即为柱数。
    const raycaster = new THREE.Raycaster();
    const y = 0.78;
    const xs: number[] = [];
    for (let i = 0; i <= 650; i++) {
      const x = -0.65 + (1.3 * i) / 650;
      raycaster.set(new THREE.Vector3(x, y, -4), new THREE.Vector3(0, 0, 1));
      const hits = raycaster.intersectObject(order, false);
      const front = hits.find((h) => h.point.z > -1.7 && h.point.z < -1.45);
      if (front) xs.push(x);
    }
    assert.ok(xs.length > 100, `西柱列射线应命中柱身（命中样本 ${xs.length}）`);

    const runs: Array<[number, number]> = [];
    let start = xs[0];
    let prev = xs[0];
    for (let i = 1; i < xs.length; i++) {
      if (xs[i] - prev > 0.0025) {
        runs.push([start, prev]);
        start = xs[i];
      }
      prev = xs[i];
    }
    runs.push([start, prev]);
    assert.equal(runs.length, 10, `X 向射线应数出 10 根独立柱身，实测 ${runs.length}`);

    const centers = runs.map(([a, b]) => (a + b) / 2);
    for (let i = 0; i < centers.length; i++) {
      assert.ok(Math.abs(centers[i] + centers[centers.length - 1 - i]) < 0.012, '西柱列应左右对称');
    }
    const gaps = centers.slice(1).map((c, i) => c - centers[i]);
    assert.ok(Math.min(...gaps) < 0.085, `端部/内跨应有成对密柱，最小间距 ${Math.min(...gaps).toFixed(3)}`);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    assert.ok(mean > 0.115 && mean < 0.14, `10 柱平均间距 ${mean.toFixed(3)} 应接近 1.18/9 = 0.131`);
    // 按成对间距（<0.12）分组：应得到 4 组各 2 根 + 2 根单柱。
    const paired: number[] = [];
    let group = 1;
    for (const g of gaps) {
      if (g < 0.10) group++;
      else {
        paired.push(group);
        group = 1;
      }
    }
    paired.push(group);
    assert.equal(paired.filter((g) => g === 2).length, 4, '应有 4 组成对柱');
    assert.equal(paired.filter((g) => g >= 3).length, 0, '不应出现 3 根以上成组');
  });
});

test('穹顶鼓座底部为同心圆阶梯基座（非方形台）：16 方位射线等径，四角为空', () => {
  withModel((model) => {
    const drum = part(model, 'c07-dome-drum-and-attic');
    const b = bounds(drum);
    assert.ok(Math.abs(b.min.y - 1.22) < 0.01, '鼓座底环应坐落在中央区块屋面（y≈1.22）');
    assert.ok(b.max.x < 0.96 && b.min.x > -0.96, '圆形底环不应超出中央区块进深');
    assert.ok(Math.abs(b.max.x - b.max.z) < 1e-6, '基座在 X/Z 方向应等宽');

    // 从 16 个水平方位射向中轴：圆形底座各方位半径一致。
    const raycaster = new THREE.Raycaster();
    const radii: number[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + Math.PI / 16;
      const ox = Math.cos(a) * 2;
      const oz = Math.sin(a) * 2;
      raycaster.set(new THREE.Vector3(ox, 1.25, oz), new THREE.Vector3(-ox, 0, -oz).normalize());
      const hits = raycaster.intersectObject(drum, false);
      assert.ok(hits.length > 0, `方位 ${k} 应命中底座`);
      radii.push(Math.hypot(hits[0].point.x, hits[0].point.z));
    }
    const rMin = Math.min(...radii);
    const rMax = Math.max(...radii);
    assert.ok(Math.abs(rMax - rMin) < 0.015, `16 方位底座半径应一致（min ${rMin.toFixed(3)} / max ${rMax.toFixed(3)}）`);
    assert.ok(Math.abs((rMin + rMax) / 2 - 0.946) < 0.03, '底环半径约 1.05×domeR ≈ 0.946 u');
    // 方形底座原先的角部 (0.7, 0.7) 现在必须为空。
    raycaster.set(new THREE.Vector3(0.7, 1.36, 0.7), new THREE.Vector3(0, -1, 0));
    assert.equal(raycaster.intersectObject(drum, false).length, 0, '底环四角不应存在方形底座');
  });
});

test('灯笼顶冠改为深色铸铁青铜（12 肋 / 座 / 球）并贴近 5.94 m 青铜自由女神像', () => {
  withModel((model) => {
    const crown = part(model, 'c09-lantern-cap-and-pedestal');
    const tholos = part(model, 'c09-tholos-lantern-12-columns');
    const statue = part(model, 'c10-statue-of-freedom');
    assert.equal(crown.userData.lanternCapRibCount, 12, '钟形盖应有 12 条铸铁肋');

    const mat = crown.material as THREE.MeshStandardMaterial;
    assert.ok(mat.metalness > 0.5, '顶冠应为深色金属（青铜 / 铸铁）材质');
    assert.ok(mat.color.r + mat.color.g + mat.color.b < 0.6, '顶冠颜色应深于白色大厅柱列');
    assert.notEqual(crown.material, tholos.material, '白色灯笼柱列与深色顶冠应使用不同材质');

    const cb = bounds(crown);
    const tb = bounds(tholos);
    const sb = bounds(statue);
    assert.ok(cb.min.y <= tb.max.y + 0.002, '深色顶冠应从白色柱廊檐口之上起');
    assert.ok(cb.max.y > 3.75, '顶冠及球座应到达像脚高度');
    assert.ok(Math.abs(cb.max.y - sb.min.y) < 0.002, '像脚应落在球座顶端（顶冠 max.y = 像 min.y）');

    const statueH = sb.max.y - sb.min.y;
    assert.ok(Math.abs(statueH / UNIT - 5.94) < 0.2, `自由女神像仍应为 19.5 ft≈5.94 m，实测 ${(statueH / UNIT).toFixed(2)} m`);
    assert.ok(Math.abs((sb.max.y - 0.22) / UNIT - 87.8) < 0.25, '像顶仍构成 87.8 m 总高程');

    // 顶像应是带盾牌 / 杖剑的雕塑，而非单一锥体：X 向包围盒显著加宽。
    const sw = sb.max.x - sb.min.x;
    assert.ok(sw / UNIT > 2.4, `含盾牌 / 把手的像宽应 >2.4 m，实测 ${(sw / UNIT).toFixed(2)} m`);
    assert.ok(sb.min.x < -0.062 && sb.max.x > 0.055, '左侧盾牌与右侧杖剑应伸出手臂轮廓');
    // 柱列本身应终止于檐口（原先的白色钟形盖已移出该 mesh）。
    assert.ok(tb.max.y < 3.68, `白色 tholos mesh 应止于檐口（实测 ${tb.max.y.toFixed(3)}），不再包含上方顶盖`);
    // 雕像顶点仍有足够细节（壳体 + 头 / 盔 / 盔冠 + 双臂 + 盾环 + 剑）。
    const vertexCount = statue.geometry.getAttribute('position').count;
    assert.ok(vertexCount > 150, `重塑后的顶像应有足够的几何细节（顶点 ${vertexCount}）`);
  });
});
