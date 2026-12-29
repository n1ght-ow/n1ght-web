import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

const METRE = 7.24 / 215;
type BuiltAngkor = ReturnType<typeof buildArchitectureModel>;
type NamedMesh = (name: string) => THREE.Mesh;

const withAngkor = (run: (model: BuiltAngkor, mesh: NamedMesh) => void) => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    run(model, (name) => {
      const object = model.root.getObjectByName('angkor-wat:' + name);
      assert.ok(object instanceof THREE.Mesh, `缺少网格 angkor-wat:${name}`);
      return object;
    });
  } finally {
    model.dispose();
  }
};

const worldPoint = (mesh: THREE.Mesh, index: number) =>
  new THREE.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'), index).applyMatrix4(mesh.matrixWorld);

const metres = (value: number) => value / METRE;

test('Bakan 石棂窗移到内廊外侧墙，与内侧 56 尊立像隔廊相对', () => {
  withAngkor((_, mesh) => {
    const casings = mesh('c06-window-casings');
    const wall = mesh('c06-gallery-wall');
    const figures = mesh('c06-bakan-standing-figures');
    const frame = mesh('c06-pillars-and-balusters');

    // The west face is an unambiguous section: x is along the gallery and
    // world +Z points outward from the plan centre.
    const westZ = (object: THREE.Mesh, filterY = true) => {
      const p = object.geometry.getAttribute('position');
      const zs: number[] = [];
      for (let i = 0; i < p.count; i++) {
        const point = worldPoint(object, i);
        const x = metres(point.x);
        const y = metres(point.y);
        const z = metres(point.z);
        if (Math.abs(x) > 8 || z < 20) continue;
        if (filterY && (y < 20.19 || y > 28.4)) continue;
        zs.push(z);
      }
      assert.ok(zs.length > 50, `西面 ${object.name} 的顶点不足`);
      return zs;
    };
    const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const casingZ = westZ(casings);
    const figureZ = westZ(figures);
    const pillarZ = westZ(frame);
    const wallZ = westZ(wall);

    assert.ok(Math.min(...casingZ) > Math.max(...figureZ) + 1,
      `窗套应在立像外侧墙，实际窗套 z ${Math.min(...casingZ).toFixed(2)} / 立像 z ${Math.max(...figureZ).toFixed(2)}`);
    assert.ok(average(casingZ) - average(figureZ) > 2,
      '石棂窗外墙与立像内墙之间必须留出可通行的主廊');
    assert.ok(Math.min(...wallZ) < 26 && Math.max(...wallZ) > 27.7,
      'Bakan 同时需要内侧实墙和外侧窗墙，而不是把窗继续贴在立像背后');
    assert.ok(Math.max(...pillarZ) > average(casingZ) + .7,
      '窗墙外仍应保留支撑外檐的柱廊与偏廊');
  });
});

test('Bakan 叠涩内壳由多层水平挑石组成，而非一整段光滑弧面', () => {
  withAngkor((model, mesh) => {
    const roof = mesh('c06-roof-shell');
    const ray = new THREE.Raycaster();
    const up = new THREE.Vector3(0, 1, 0);
    const heights = [0, .2, .6, .9, 1.2, 1.6, 1.9].map((offset) => {
      ray.set(new THREE.Vector3(12 * METRE, 23 * METRE, (27.55 + offset) * METRE), up);
      const hit = ray.intersectObject(roof, false)[0];
      assert.ok(hit, `叠涩顶采样点 ${offset} m 应命中 c06-roof-shell`);
      return metres(hit.point.y);
    });
    const levels = new Set(heights.map((height) => height.toFixed(2)));
    assert.ok(levels.size >= 4, `应采样到中心压石与至少三级挑石，实际 ${[...levels].join(' / ')} m`);
    assert.ok(Math.abs(heights[1] - heights[2]) < .05 && Math.abs(heights[3] - heights[4]) < .05
      && Math.abs(heights[5] - heights[6]) < .05, '同一级挑石应为水平踏面，而不是连续斜坡');
    assert.ok(heights[1] - heights[3] > .6 && heights[3] - heights[5] > .6,
      '相邻挑石之间应有可读的竖向落差');
    assert.ok(heights[0] > heights[1] + .1, '中央压石高于两侧挑石，且屋脊不得被整块平板封死');
    assert.ok(model.root.getObjectByName('angkor-wat:c06-stone-architrave') instanceof THREE.Mesh);
  });
});

test('第二围廊四角 30 m 截塔保留 H 形残块顶，不再加完整莲苞冠', () => {
  withAngkor((_, mesh) => {
    const gate = mesh('c05-gopuras-and-pavilions');
    assert.equal(gate.userData.finial, 'lotus-bud-and-truncated-corners');
    const records = gate.userData.gopuraTowers as Array<{
      kind: string; x: number; z: number; peak: number; width: number; truncated?: boolean;
    }>;
    const corners = records.filter((record) => record.kind === 'corner');
    assert.equal(corners.length, 4);
    assert.ok(corners.every((record) => record.truncated === true), '四角截塔应明确标记为残顶');
    assert.ok(records.filter((record) => record.kind === 'axial').every((record) => !record.truncated),
      '四向轴塔仍有完整塔冠，不能把截顶误用于全圈');

    const p = gate.geometry.getAttribute('position');
    for (const record of corners) {
      let count = 0;
      let sumX = 0;
      let sumZ = 0;
      let maxY = 0;
      for (let i = 0; i < p.count; i++) {
        const point = worldPoint(gate, i);
        const x = metres(point.x);
        const z = metres(point.z);
        const y = metres(point.y);
        if (y < record.peak - .15 || Math.hypot(x - record.x, z - record.z) > record.width) continue;
        count++;
        sumX += x;
        sumZ += z;
        maxY = Math.max(maxY, y);
      }
      assert.ok(count > 8, `截塔 ${record.x},${record.z} 顶部应有残块体量`);
      assert.ok(Math.abs(maxY - 30) < .05, `截塔实测顶 ${maxY.toFixed(2)} m 应保持 30 m 高程`);
      const offset = Math.hypot(sumX / count - record.x, sumZ / count - record.z);
      assert.ok(offset > .15, `截塔顶残块质心应偏离塔轴，实际 ${offset.toFixed(2)} m，不能是完整对称的莲苞`);
    }
  });
});

test('西入口三塔仍是完整莲苞塔门，本轮截塔修订未回退上一轮修正', () => {
  withAngkor((_, mesh) => {
    const gate = mesh('c02-gopuras-and-pavilions');
    assert.equal(gate.userData.finial, 'lotus-bud');
    const records = gate.userData.gopuraTowers as Array<{
      kind: string; side: number; x: number; z: number; peak: number; truncated?: boolean;
    }>;
    const west = records.filter((record) => record.side === 0);
    assert.equal(west.length, 3);
    assert.ok(west.every((record) => !record.truncated));
    const main = west.find((record) => record.kind === 'axial-main');
    assert.ok(main);

    const p = gate.geometry.getAttribute('position');
    let tipRadius = 0;
    let shoulderRadius = 0;
    for (let i = 0; i < p.count; i++) {
      const point = worldPoint(gate, i);
      const x = metres(point.x);
      const z = metres(point.z);
      const y = metres(point.y);
      const distance = Math.hypot(x - main.x, z - main.z);
      if (distance > 3.2) continue;
      if (y > main.peak - .25) tipRadius = Math.min(tipRadius, distance);
      if (y > main.peak - 2.5 && y < main.peak - .5) shoulderRadius = Math.max(shoulderRadius, distance);
    }
    assert.ok(tipRadius < .5, `西塔门莲苞尖半径 ${tipRadius.toFixed(2)} m`);
    assert.ok(shoulderRadius > tipRadius * 2, '莲苞下段仍应保有收束座与鼓肩');
  });
});
