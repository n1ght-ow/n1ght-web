import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 世界贸易中心一号楼（one-world-trade-center）2026-12-23 优化回归测试。
 *
 * 依据 artifacts/landmarks/research/one-world-trade-center/VERIFICATION-20261223.md 与
 * artifacts/landmarks/local/fidelity-20261218/one-world-trade-center/refs/：
 * - publication-3.png / pub3-podium.png：基座鳍片连续包到 90° 阳角，没有深色核心条；
 * - engineer-ground.jpg：60 ft 钢索网入口是整块玻璃（细缆 + X 爪），无鳍片行间压花钢条横穿；
 * - A01/A02：幕墙 5 ft × 13′4″ 通高 IGU，100–102 观景层仍是同一幕墙模块；
 * - A02 pp.24–25：1,362 → 1,368 ft 女儿墙 = 1.8288 m（6 ft）。
 *
 * 所有断言都从 buildArchitectureModel 的实际几何 / 射线命中读取，不引用数据常量自证。
 */

const PREFIX = 'one-world-trade-center:';
const UNIT = 0.018;
const HB = (61 * UNIT) / 2;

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

function bounds(mesh: THREE.Mesh): THREE.Box3 {
  return new THREE.Box3().setFromObject(mesh);
}

function triangles(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  return (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
}

function material(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  return mesh.material as THREE.MeshStandardMaterial;
}

test('基座四个 90° 阳角有鳍片连续封边，斜向射线先命中鳍片而不是暗色核心', () => {
  withModel((model) => {
    const fins = part(model, 'c02-prismatic-glass-fin-facade');
    const core = part(model, 'c02-cubic-57m-podium-core');
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const origin = new THREE.Vector3(sx * (HB + 0.4), 0.5, sz * (HB + 0.4));
        const ray = new THREE.Raycaster(origin, new THREE.Vector3(-sx, 0, -sz).normalize());
        const hits = ray.intersectObjects([fins, core], false);
        assert.ok(hits.length > 0, `角 (${sx},${sz}) 应有命中`);
        // Compare identity without letting node:assert format two large Mesh objects on failure.
        assert.ok(hits[0].object === fins, `角 (${sx},${sz}) 外层应是鳍片，不是暗色核心`);
        assert.ok(hits[0].distance < 0.4 * Math.SQRT2, `角 (${sx},${sz}) 命中距离应在阳角表面`);
      }
    }
    // 新增的 4 × 13 片转角鳍仍与 finCount 的三维盒计数一致。
    assert.equal(triangles(fins), fins.userData.finCount * 12);
    assert.ok(fins.userData.finCount >= 1392 + 52, '应至少含 4 角 × 13 行转角鳍片');
  });
});

test('观景带补上 39×8 根竖梃（1.010 倍面），亮玻璃不再盖住幕墙分格', () => {
  withModel((model) => {
    const grid = part(model, 'c04-curtain-wall-spandrel-grid');
    const obs = part(model, 'c05-observatory-three-level-glass-band');
    assert.equal(grid.userData.observatoryMullionCount, 39 * 8);
    const band = bounds(obs);
    const geo = grid.geometry;
    const pos = geo.getAttribute('position');
    const idx = geo.index;
    const triCount = idx ? idx.count : pos.count;
    let verticalBandTris = 0;
    for (let t = 0; t < triCount; t += 3) {
      const i0 = idx ? idx.getX(t) : t;
      const i1 = idx ? idx.getX(t + 1) : t + 1;
      const i2 = idx ? idx.getX(t + 2) : t + 2;
      const ys = [pos.getY(i0), pos.getY(i1), pos.getY(i2)];
      const lo = Math.min(...ys);
      const hi = Math.max(...ys);
      if (lo >= band.min.y - 0.003 && hi <= band.max.y + 0.003 && hi - lo > 0.2) verticalBandTris++;
    }
    // 每根 bar 有 8 个竖向三角面（上下端面不计），39 根/面 × 8 面 = 312 根。
    assert.ok(verticalBandTris >= 312 * 8, `观景带应读得出 312 根竖向分格，实测 ${verticalBandTris} 个三角面`);
    assert.equal(grid.userData.mullionBayCountPerTriangle, 40, '观景带沿用 40 跨 / 5 ft 模数');
    assert.ok(material(grid).metalness > 0.4);
  });
});

test('女儿墙按 1,362 → 1,368 ft 精确换算为 6 ft = 1.8288 m 带', () => {
  withModel((model) => {
    const glass = part(model, 'c05-rooftop-glass-parapet');
    const caps = part(model, 'c05-stainless-parapet-rails');
    const band = new THREE.Box3().setFromObject(glass).union(new THREE.Box3().setFromObject(caps));
    const heightMetres = band.getSize(new THREE.Vector3()).y / UNIT;
    assert.ok(Math.abs(heightMetres - 1.8288) < 0.004, `女儿墙带高应 1.8288 m，实测 ${heightMetres.toFixed(4)}`);
    assert.ok(Math.abs(band.max.y / UNIT - 1368 * 0.3048) < 0.01, '上缘应 1,368 ft = 416.9664 m');
    assert.ok(Math.abs(band.min.y / UNIT - 1362 * 0.3048) < 0.01, '下缘应 1,362 ft = 415.1376 m');
    assert.equal(glass.userData.bandHeightMetres, 1.8288);
    assert.equal(glass.userData.parapetTopFeet, 1368);
    assert.equal(glass.userData.parapetBottomFeet, 1362);
    assert.ok(Math.abs(glass.userData.parapetTopExactMetres - 416.9664) < 0.01);
    assert.ok(band.max.y <= 417 * UNIT + 1e-6, '女儿墙不得高于 417 m 屋面结构线');
    assert.ok(band.max.y > 417 * UNIT - 0.002, '上缘仍约 417 m');
  });
});

test('60 ft 入口钢索网：8 竖 + 6 横细缆 / 面，共 56 根且与 X 驳接爪同面', () => {
  withModel((model) => {
    const cables = part(model, 'c02-cable-net-tension-cables');
    const spiders = part(model, 'c02-cable-net-spider-fittings');
    assert.equal(cables.userData.cableCount, 56);
    assert.equal(cables.userData.verticalCablesPerFace, 8);
    assert.equal(cables.userData.horizontalCablesPerFace, 6);
    assert.equal(triangles(cables), 56 * 12, '56 根细缆各一根三维杆件');
    const b = bounds(cables);
    assert.ok(Math.abs(b.min.y - 0.13) < 0.01 && Math.abs(b.max.y - 0.39) < 0.01, '缆网应落在 60 ft 入口玻璃内');
    assert.ok(b.max.x > HB + 0.03 && b.min.x < -HB - 0.03, '应覆盖东西两面');
    assert.ok(b.max.z > HB + 0.03 && b.min.z < -HB - 0.03, '应覆盖南北两面');
    // 缆线层与 X 爪同平面（hb + 0.036），不浮在玻璃之前。
    for (const v of [b.min.z, b.max.z]) {
      assert.ok(Math.abs(Math.abs(v) - (HB + 0.036)) < 0.01, '缆网应与驳接爪同面');
    }
    const sb = bounds(spiders);
    assert.ok(sb.max.z > HB + 0.03 && sb.min.z < -HB - 0.03);
    assert.ok(material(cables).metalness > 0.7 && material(cables).roughness < 0.4, '细缆应为拉丝不锈钢');
  });
});

test('60 ft 入口洞口内的水平压花钢条被打断，不再横穿玻璃幕墙', () => {
  withModel((model) => {
    const slats = part(model, 'c02-embossed-stainless-slat-grid');
    const hitFront = (x: number, y: number) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, HB + 1), new THREE.Vector3(0, 0, -1));
      return ray.intersectObject(slats, false).length;
    };
    // 入口下方的 5 道横条（y<0.405）在 |x|<0.175 洞口处应没有几何；洞口外两侧仍有横条。
    for (const y of [0.086, 0.157, 0.228, 0.299, 0.370]) {
      assert.equal(hitFront(0, y), 0, `y=${y} 处洞口中心不应有横条`);
      assert.equal(hitFront(0.1, y), 0, `y=${y} 处洞口内不应有横条`);
      assert.ok(hitFront(0.4, y) > 0, `y=${y} 处洞口外应有横条`);
    }
    // 洞口以上（0.405 m）的横条仍整跨，14 道行数保持。
    assert.ok(hitFront(0, 0.442) > 0, '入口顶以上的横条应保留');
    assert.equal(slats.userData.slatRowCount, 14);
    assert.ok(slats.userData.slatSpacingMetres > 3.7 && slats.userData.slatSpacingMetres < 4.2);
  });
});
