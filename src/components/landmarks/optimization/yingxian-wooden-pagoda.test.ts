import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 应县木塔 2026-12-23 现实细节升级专项测试
 * 本轮修正（证据见 artifacts/landmarks/local/optimization-20261223/yingxian-wooden-pagoda/audit.md）：
 * 1. 首层副阶廊柱止于副阶下檐，另立一周外槽柱承托首层上檐（A04 记底层三周柱）；
 * 2. 副阶檐下补额枋/地栿环梁，把廊柱连成一圈并交代下檐承托；
 * 3. 二至五层平座补八角楼板，勾栏与檐下斗拱有真实落点；
 * 4. 暗层外带收两步并顶到上层墙脚，消除层间光缝。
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
    assert.ok(Math.abs(rings[0].topY - 0.8432) < 1e-3, '副阶廊柱柱顶应止于下檐椽底附近');
    assert.ok(rings[1].topY > 1.1, '外槽柱应直达首层上檐下');
    assert.deepEqual(cols.userData.columnCountsByStorey, [24, 24, 24, 24, 24]);

    const pos = positions(cols);
    // 0.9–1.17：副阶下檐以上仍有首层上檐下的柱，但不应再有最外圈 1.51 半径的廊柱穿檐。
    let highMaxR = 0;
    let highMinR = Infinity;
    let highCount = 0;
    // 0.50–0.80：最外圈廊柱仍在，位于 1.51 半径附近。
    let lowMaxR = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      if (y > 0.9 && y < 1.17) {
        highMaxR = Math.max(highMaxR, r);
        highMinR = Math.min(highMinR, r);
        highCount++;
      }
      if (y > 0.5 && y < 0.8) lowMaxR = Math.max(lowMaxR, r);
    }
    assert.ok(highCount > 0, '上檐下应仍有承托柱几何');
    assert.ok(highMaxR < 1.45, `副阶廊柱不应穿过副阶下檐，0.9<y<1.17 最大半径 ${highMaxR.toFixed(3)}`);
    assert.ok(highMinR < 1.30, '内移的外槽柱圈应在半径约 1.35 处');
    assert.ok(lowMaxR > 1.48, '副阶廊柱在下檐以下应仍在最外圈');
  });
});

test('副阶檐下补额枋/地栿环梁，仰视可命中椽下的承托梁', () => {
  withPagoda((model) => {
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const rings = cols.userData.groundColumnRings as Array<{ vertexRadius: number }>;
    // 副阶柱圈按 :3 改：顶点半径 1.63820 u（30.27 m 对边总宽），apothem = 1.5135 u。
    const apothem = rings[0].vertexRadius * Math.cos(Math.PI / 8);
    const ray = new THREE.Raycaster(
      new THREE.Vector3(0, 0.55, apothem),
      new THREE.Vector3(0, 1, 0),
    );
    const hits = ray.intersectObject(cols, false);
    assert.ok(hits.length > 0, '副阶檐下南面中线应由下向上命中额枋');
    assert.ok(
      Math.abs(hits[0].point.y - 0.774) < 0.004,
      `首个檐下环梁底面应约在 0.774，实际 ${hits[0].point.y.toFixed(3)}`,
    );
    // 8 个面都在同一高度有环梁（不是只在南面加了一块）
    let faces = 0;
    for (let f = 0; f < 8; f++) {
      const a = Math.PI / 4 + (f * Math.PI) / 4;
      const r = new THREE.Raycaster(
        new THREE.Vector3(Math.cos(a) * apothem, 0.55, Math.sin(a) * apothem),
        new THREE.Vector3(0, 1, 0),
      );
      if (r.intersectObject(cols, false).some((h) => Math.abs(h.point.y - 0.77) < 0.015)) faces++;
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
      deckOuterRadiiByStorey: number[];
    };
    assert.deepEqual(meta.deckStoreys, [2, 3, 4, 5]);
    assert.equal(meta.deckBandsPerStorey, 8);
    assert.equal(meta.deckOuterRadiiByStorey.length, 4);

    const y0s = [1.62, 2.62, 3.54, 4.4];
    const colRs = [1.26, 1.14, 1.03, 0.93];
    const centre = new THREE.Vector3();
    for (let s = 0; s < 4; s++) {
      const t = Math.min(1, (s + 1) / 4);
      centre.set(0.052 * Math.pow(t, 1.1), 0, -0.036 * Math.pow(t, 1.1));
      let faces = 0;
      for (let f = 0; f < 8; f++) {
        const a = Math.PI / 4 + (f * Math.PI) / 4;
        // 射线落在勾栏与楼板外沿之间，且正对八角面法线，不应被寻杖/华版抢先命中。
        const rr = (colRs[s] + 0.16) * Math.cos(Math.PI / 8);
        const ray = new THREE.Raycaster(
          new THREE.Vector3(centre.x + Math.cos(a) * rr, y0s[s] + 2, centre.z + Math.sin(a) * rr),
          new THREE.Vector3(0, -1, 0),
        );
        if (ray.intersectObject(balcony, false).some((h) => Math.abs(h.point.y - (y0s[s] + 0.024)) < 0.002)) faces++;
      }
      assert.equal(faces, 8, `第 ${s + 2} 层平座八角楼板应八面连续（${faces}/8）`);
    }
  });
});

test('暗层外带收两步并顶到上层墙脚：无层间光缝，下挑上收可读', () => {
  withPagoda((model) => {
    const balcony = named(model, 'c06-pingzuo-balconies-and-mezzanines');
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const bands = walls.userData.storeyBands as Array<{ storey: number; y0: number; y1: number; wallRadius: number }>;
    const meta = balcony.userData.balcony as {
      mezzanineBands: Array<{ afterStorey: number; y0: number; y1: number }>;
      mezzanineStepped: boolean;
      mezzanineTopMeetsNextWall: boolean;
    };
    assert.equal(meta.mezzanineStepped, true);
    assert.equal(meta.mezzanineTopMeetsNextWall, true);
    assert.equal(meta.mezzanineBands.length, 4);
    for (let i = 0; i < 4; i++) {
      const m = meta.mezzanineBands[i];
      assert.ok(
        Math.abs(m.y1 - bands[i + 1].y0) < 1e-6,
        `暗层 ${i + 1} 顶面 ${m.y1} 应正好接到上层墙脚 ${bands[i + 1].y0}`,
      );
    }
    // 首个暗层（1F→2F）：下段挑出到顶点半径 1.28，上段内收到 1.20。
    const m0 = meta.mezzanineBands[0];
    const split = m0.y0 + (m0.y1 - m0.y0) * 0.58;
    const k = Math.cos(Math.PI / 8);
    const centre = new THREE.Vector3(0.052 * Math.pow(0.25, 1.1) * 0.5, 0, -0.036 * Math.pow(0.25, 1.1) * 0.5);
    const faceHit = (y: number) => {
      const a = Math.PI / 4;
      const dir = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a));
      const ray = new THREE.Raycaster(
        centre.clone().add(new THREE.Vector3(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6)).setY(y),
        dir,
      );
      const hits = ray.intersectObject(balcony, false);
      assert.ok(hits.length > 0, `y=${y.toFixed(3)} 的水平射线应命中暗层外带`);
      return 2.6 - hits[0].distance;
    };
    const apothemLower = faceHit(m0.y0 + 0.03);
    const apothemUpper = faceHit(split + 0.02);
    assert.ok(
      Math.abs(apothemLower - 1.28 * k) < 0.01,
      `暗层下段应挑出到约 ${(1.28 * k).toFixed(3)}（内切半径），实际 ${apothemLower.toFixed(3)}`,
    );
    assert.ok(
      Math.abs(apothemUpper - 1.20 * k) < 0.01,
      `暗层上段应内收到约 ${(1.2 * k).toFixed(3)}（内切半径），实际 ${apothemUpper.toFixed(3)}`,
    );
    assert.ok(apothemLower - apothemUpper > 0.05, '暗层外带应有可读的台阶状收分');
  });
});

