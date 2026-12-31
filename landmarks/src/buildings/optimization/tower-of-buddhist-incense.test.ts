import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 佛香阁 · 结构连接与空间层次专项回归（v2 · 2026-12-30）：
 * 1. 南坡实心菱形折返坡台（外下跑、内上跑、实心角台、斜向琉璃栏墙，直落 y = 0）；
 * 2. 四重檐间平座与墙身落在下檐顶之上，无穿插且檐底有封闭望板；
 * 3. 东西与北坡分级石砌挡墙台地（内高 1.36 / 外低 0.78，直落 y = 0）。
 */

type Built = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'tower-of-buddhist-incense:';

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('tower-of-buddhist-incense');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`${PREFIX}${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function positionOf(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
}

test('南坡实心菱形折返梯段：下跑外前、上跑内后、角台连接，直落 y=0', () => {
  withModel((model) => {
    const stairs = named(model, 'c03-south-hillside-staircases');
    const p = positionOf(stairs);
    let lowN = 0;
    let highN = 0;
    let lowMaxZ = -Infinity;
    let highMaxZ = -Infinity;
    let cornerN = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (x > 0.8 && x < 1.5 && y > 0.3 && y < 0.75) {
        lowN++;
        lowMaxZ = Math.max(lowMaxZ, z);
      }
      if (x > 0.8 && x < 1.5 && y > 1.45 && y < 1.95) {
        highN++;
        highMaxZ = Math.max(highMaxZ, z);
      }
      if (Math.abs(x) > 2.15 && Math.abs(y - 1.08) < 0.05) cornerN++;
    }
    assert.ok(lowN > 0 && highN > 0, `应同时采到上下跑实体顶点，实际 ${lowN}/${highN}`);
    assert.ok(lowMaxZ > highMaxZ + 0.15, `下跑外前层应明显突出于上跑内后层：${lowMaxZ.toFixed(3)} vs ${highMaxZ.toFixed(3)}`);
    assert.ok(cornerN > 0, '缺少左右折返角台实体顶点');
    const b = new THREE.Box3().setFromObject(stairs);
    assert.ok(Math.abs(b.min.y) < 0.004 && b.max.y >= 2.09 && b.max.y <= 2.22);

    const gold = named(model, 'c03-stair-glazed-rails-gold');
    const green = named(model, 'c03-stair-glazed-rails-green');
    for (const rail of [gold, green]) {
      const gb = new THREE.Box3().setFromObject(rail);
      assert.ok(gb.max.y > 2.1 && gb.max.z > 2.8);
    }
  });
});

test('八面三层四重檐：各层墙身与平座落在下檐顶之上，不穿入檐壳且檐底封闭', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    const storyBaseY = roof.userData.storyBaseY as number[];
    const roofPeakY = roof.userData.roofPeakY as number[];
    assert.equal(storyBaseY.length, 3);
    assert.equal(roofPeakY.length, 4);
    for (let i = 1; i < storyBaseY.length; i++) {
      const gap = storyBaseY[i] - roofPeakY[i - 1];
      assert.ok(gap > 0.07, `第 ${i + 1} 层柱脚与前檐顶之间应留出真实平座层，实际 ${gap.toFixed(3)}`);
    }

    const pGold = positionOf(roof);
    const pGreen = positionOf(named(model, 'c09-green-glazed-eave-trim'));
    for (const peak of roofPeakY) {
      let hit = 0;
      for (let i = 0; i < pGold.count; i++) if (Math.abs(pGold.getY(i) - peak) < 0.02) hit++;
      for (let i = 0; i < pGreen.count; i++) if (Math.abs(pGreen.getY(i) - peak) < 0.02) hit++;
      assert.ok(hit > 0, `屋面（黄瓦或绿剪边）几何中找不到脊顶 ${peak.toFixed(3)}`);
    }
    const walls = named(model, 'c05-octagonal-vermilion-walls');
    const wb = new THREE.Box3().setFromObject(walls);
    assert.ok(Math.abs(wb.min.y - 2.30) < 0.01, `首层墙身起点应为 2.30，实际 ${wb.min.y.toFixed(3)}`);
    const soffits = named(model, 'c08-eave-soffits');
    assert.ok((soffits.geometry.index ? soffits.geometry.index.count : soffits.geometry.attributes.position.count) / 3 >= 64);
    const full = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(full.max.y - 5.7415) < 0.01);
  });
});

test('东西侧翼与北坡分级石砌挡墙台地：内高 1.36 / 外低 0.78，直落 y=0', () => {
  withModel((model) => {
    const platform = named(model, 'c01-battered-stone-platform');
    const p = positionOf(platform);
    let westWing = 0;
    let eastWing = 0;
    let northLow = 0;
    let northMinZ = Infinity;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (y > 1.3 && y < 1.4 && x < -2.3) westWing++;
      if (y > 1.3 && y < 1.4 && x > 2.3) eastWing++;
      if (y > 0.7 && y < 0.85 && z < -2.3) {
        northLow++;
        northMinZ = Math.min(northMinZ, z);
      }
    }
    assert.ok(westWing > 0 && eastWing > 0, '东西两侧应有高一级挡墙台地（y≈1.36）');
    assert.ok(northLow > 0 && northMinZ < -2.45, `北坡应有低一级挡墙台地（z<-2.45），实际 ${northMinZ.toFixed(3)}`);
    assert.deepEqual(platform.userData.rearTerraceTops, [0.78, 1.36]);
  });
});
