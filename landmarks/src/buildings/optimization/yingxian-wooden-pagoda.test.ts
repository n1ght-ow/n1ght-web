import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 应县木塔 v2 深度重做 · 结构与接合专项测试
 * 口径：当代现状外观（北测外槽柱圈收分、全八面退深格扇、2.17 m 砖砌须弥座刹座、8 条铁链拉结翼角）。
 */

const ID = 'yingxian-wooden-pagoda';
type Built = ReturnType<typeof buildArchitectureModel>;

function withPagoda(run: (model: Built) => void) {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string) {
  const obj = model.root.getObjectByName(`${ID}:${name}`);
  assert.ok(obj instanceof THREE.Mesh, `缺少网格 ${name}`);
  return obj as THREE.Mesh;
}

function positions(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position');
}

test('首层副阶廊柱止于副阶檐下，另有一周 24 根外槽柱承托上檐', () => {
  withPagoda((model) => {
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const verandaCols = named(model, 'c04-veranda-timber-pillars');
    const rings = cols.userData.groundColumnRings as Array<{
      count: number;
      role: string;
      vertexRadius: number;
      topY: number;
      carries: string;
    }>;
    assert.equal(rings.length, 2, '底层可外见两圈柱：副阶廊柱与首层外槽柱');
    assert.equal(rings[0].role, 'veranda-outer');
    assert.equal(rings[1].role, 'outer-ring');
    assert.equal(rings[0].count, 24);
    assert.equal(rings[1].count, 24);
    assert.ok(Math.abs(rings[0].topY - 0.84) < 0.02, `副阶廊柱柱顶应止于下檐椽底附近，实为 ${rings[0].topY}`);
    assert.ok(rings[1].topY > 1.35, '外槽柱应直达首层上檐下');
    assert.deepEqual(cols.userData.columnCountsByStorey, [24, 24, 24, 24, 24]);

    // 副阶外廊柱本身不应超过副阶下檐（y=0.96）
    const vBox = new THREE.Box3().setFromObject(verandaCols);
    assert.ok(vBox.max.y < 0.96, `副阶廊柱不应穿过副阶下檐，maxY=${vBox.max.y.toFixed(3)}`);
    // cylinder 只有底/顶顶点，检查首层外槽柱顶（y ≈ 1.44）处均在内移半径 1.264 u 附近，无副阶外圈穿檐
    const pos = positions(cols);
    let topMaxR = 0;
    let topCount = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      if (y > 1.38 && y < 1.50) {
        topMaxR = Math.max(topMaxR, r);
        topCount++;
      }
    }
    assert.ok(topCount > 0, '上檐下应仍有承托柱顶顶点');
    assert.ok(topMaxR < 1.40, `首层上檐柱圈应位于内移半径约 1.264 u，实测最大半径 ${topMaxR.toFixed(3)}`);
  });
});

test('副阶檐下补额枋/地栿环梁，仰视八面均可命中承托梁', () => {
  withPagoda((model) => {
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const verandaCols = named(model, 'c04-veranda-timber-pillars');
    const rings = cols.userData.groundColumnRings as Array<{ vertexRadius: number; topY: number }>;
    const apothem = rings[0].vertexRadius * Math.cos(Math.PI / 8);
    let faces = 0;
    for (let f = 0; f < 8; f++) {
      const a = Math.PI / 4 + (f * Math.PI) / 4;
      const r = new THREE.Raycaster(
        new THREE.Vector3(Math.cos(a) * apothem, 0.55, Math.sin(a) * apothem),
        new THREE.Vector3(0, 1, 0),
      );
      if (r.intersectObject(verandaCols, false).some((h) => Math.abs(h.point.y - (rings[0].topY - 0.045)) < 0.04)) faces++;
    }
    assert.equal(faces, 8, '八个面的副阶檐下都应有额枋');
  });
});

test('二至五层平座补八角楼板：八个面垂直射线均命中楼板顶面', () => {
  withPagoda((model) => {
    const balcony = named(model, 'c06-pingzuo-balconies-and-mezzanines');
    const meta = balcony.userData.balcony as {
      deckStoreys: number[];
      deckBandsPerStorey: number;
    };
    assert.deepEqual(meta.deckStoreys, [2, 3, 4, 5]);
    assert.equal(meta.deckBandsPerStorey, 8);

    const y0s = [2.00, 2.96, 3.89, 4.76];
    const colRs = [1.195, 1.150, 1.103, 1.046];
    const centre = new THREE.Vector3();
    for (let s = 0; s < 4; s++) {
      const t = Math.min(1, (s + 1) / 4);
      centre.set(0.052 * Math.pow(t, 1.1), 0, -0.036 * Math.pow(t, 1.1));
      let faces = 0;
      for (let f = 0; f < 8; f++) {
        const a = Math.PI / 4 + (f * Math.PI) / 4;
        const rr = (colRs[s] + 0.12) * Math.cos(Math.PI / 8);
        const ray = new THREE.Raycaster(
          new THREE.Vector3(centre.x + Math.cos(a) * rr, y0s[s] + 1.5, centre.z + Math.sin(a) * rr),
          new THREE.Vector3(0, -1, 0),
        );
        if (ray.intersectObject(balcony, false).some((h) => Math.abs(h.point.y - (y0s[s] + 0.028)) < 0.02)) faces++;
      }
      assert.equal(faces, 8, `第 ${s + 2} 层平座八角楼板应八面连续（${faces}/8）`);
    }
  });
});

test('暗层腰带无缝顶接上层墙脚：无层间光缝', () => {
  withPagoda((model) => {
    const balcony = named(model, 'c06-pingzuo-balconies-and-mezzanines');
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const bands = walls.userData.storeyBands as Array<{ storey: number; y0: number; y1: number; wallRadius: number }>;
    const meta = balcony.userData.balcony as {
      mezzanineBands: Array<{ afterStorey: number; y0: number; y1: number }>;
    };
    assert.equal(meta.mezzanineBands.length, 4);
    for (let i = 0; i < 4; i++) {
      const m = meta.mezzanineBands[i];
      assert.ok(
        Math.abs(m.y1 - bands[i + 1].y0) < 1e-6,
        `暗层 ${i + 1} 顶面 ${m.y1} 应正好接到上层墙脚 ${bands[i + 1].y0}`,
      );
      assert.ok(m.y1 > m.y0, `暗层 ${i + 1} 应有正高度`);
    }
  });
});
