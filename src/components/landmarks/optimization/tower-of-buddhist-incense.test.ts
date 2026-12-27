import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 佛香阁 · 本轮（2026-12-23）三处实质修正的专项回归：
 * 1. 南坡折返梯段的外/内分层、斜栏与折返平台（不再同 z 叠放）；
 * 2. 三层墙身/平座落在下一重檐顶，不再穿入前一重檐；
 * 3. 北坡背侧两级挡墙台地（内高外低）。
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

test('南坡折返梯段：下段外前、上段内后分成两层，夹层平台连接且斜栏随坡', () => {
  withModel((model) => {
    const stairs = named(model, 'c03-south-hillside-staircases');
    const p = positionOf(stairs);
    let lowN = 0;
    let highN = 0;
    let lowZ = 0;
    let highZ = 0;
    let landingN = 0;
    let landingMinZ = Infinity;
    let landingMaxZ = -Infinity;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      // 在梯段中段同一 X 切片内分别取低、高层，比较其实际 z（不是读取常量）
      if (x > 0.55 && x < 0.75) {
        if (y < 0.95) { lowZ += z; lowN++; }
        if (y > 1.35) { highZ += z; highN++; }
      }
      // 中层折返平台（x>stairReach）必须跨过内外两层的 z
      if (x > 1.33 && x < 1.51 && Math.abs(y - 1.12) < 0.035) {
        landingN++;
        landingMinZ = Math.min(landingMinZ, z);
        landingMaxZ = Math.max(landingMaxZ, z);
      }
    }
    assert.ok(lowN >= 40 && highN >= 40, `X 切片应同时采到上下段两层顶点，实际 ${lowN}/${highN}`);
    assert.ok(lowZ / lowN - highZ / highN > 0.22,
      `下段（外前层）应明显在上段（内后层）之前：平均 z ${(lowZ / lowN).toFixed(3)} vs ${(highZ / highN).toFixed(3)}`);
    const b = new THREE.Box3().setFromObject(stairs);
    assert.ok(b.max.z - b.min.z > 0.5, `两层梯段合计进深应 >0.5u，实际 ${(b.max.z - b.min.z).toFixed(3)}`);
    assert.ok(b.max.z < 2.2, `外前层不得越出原南坡范围，实际 maxZ=${b.max.z.toFixed(3)}`);
    assert.ok(landingN > 0, '缺中层折返平台顶点');
    assert.ok(landingMinZ < 1.84 && landingMaxZ > 1.92,
      `折返平台应横跨内外层，实际 z ${landingMinZ.toFixed(3)}..${landingMaxZ.toFixed(3)}`);
    // 护栏随坡度：最北的护栏顶点应到达高段，最南的护栏顶点应在低段，不再是一组 y 不变的水平条
    const gold = named(model, 'c03-stair-glazed-rails-gold');
    const green = named(model, 'c03-stair-glazed-rails-green');
    for (const rail of [gold, green]) {
      const gb = new THREE.Box3().setFromObject(rail);
      assert.ok(gb.min.y < 0.2 && gb.max.y > 2.02, '斜栏应随四段梯段从低处连续升到顶层');
      assert.ok(gb.max.z > 2.15, '下段斜栏应贴近外前层');
      assert.ok(gb.min.z > 1.59, '上段斜栏应退到内后层，不越过原南坡前缘');
    }
  });
});

test('八面三层四重檐：每层墙身/平座起点落在下一重檐顶，不再穿入檐壳', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    const storyBaseY = roof.userData.storyBaseY as number[];
    const roofPeakY = roof.userData.roofPeakY as number[];
    assert.equal(storyBaseY.length, 3);
    assert.equal(roofPeakY.length, 4);
    for (let i = 1; i < storyBaseY.length; i++) {
      const gap = storyBaseY[i] - roofPeakY[i - 1];
      assert.ok(gap > -0.004, `第 ${i + 1} 层墙身（${storyBaseY[i].toFixed(3)}）进入了前一重檐（顶 ${roofPeakY[i - 1].toFixed(3)}）`);
      assert.ok(gap < 0.025, `第 ${i + 1} 层墙身与前一重檐间不应留大缝，实际 ${gap.toFixed(3)}`);
    }
    assert.ok(storyBaseY[1] > 3.35, '二层墙身应从首重檐顶之后开始（旧为 3.28，已上移）');
    assert.ok(storyBaseY[2] > 4.1, '三层墙身应从第二重檐顶之后开始（旧为 4.04，已上移）');

    // 用真实屋面顶点核对四个脊顶高度，而不是只读 userData 数值。
    const p = positionOf(roof);
    for (const peak of roofPeakY) {
      let hit = 0;
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - peak) < 0.008) hit++;
      assert.ok(hit > 0, `屋面几何中找不到 userData 所记脊顶 ${peak.toFixed(3)}`);
    }
    // 三层墙身的最底点仍是 2.38（21m 台顶上的须弥座起点），总高没被本轮改动吃掉。
    const walls = named(model, 'c05-octagonal-vermilion-walls');
    const wb = new THREE.Box3().setFromObject(walls);
    assert.ok(Math.abs(wb.min.y - 2.38) < 0.01, `首层墙身起点应保持 2.38，实际 ${wb.min.y.toFixed(3)}`);
    const full = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(full.max.y - 5.7415) < 0.01, '总高应为 57.415m（5.7415u；A02 四段实测）');
  });
});

test('背面台地高差：北坡两侧各有一级 0.79u 外台与一级 1.365u 内台，向北延伸到侧翼之后', () => {
  withModel((model) => {
    const platform = named(model, 'c01-battered-stone-platform');
    const p = positionOf(platform);
    let westLow = 0;
    let eastLow = 0;
    let westHigh = 0;
    let eastHigh = 0;
    let northMinZ = Infinity;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (Math.abs(y - 0.79) < 0.012 && z < -0.6) {
        if (x < 0) westLow++; else eastLow++;
        northMinZ = Math.min(northMinZ, z);
      }
      if (Math.abs(y - 1.365) < 0.012 && z < -0.6) {
        if (x < 0) westHigh++; else eastHigh++;
      }
    }
    assert.ok(westLow > 0 && eastLow > 0, '东西两侧都应有低一级北坡台地（y≈0.79）');
    assert.ok(westHigh > 0 && eastHigh > 0, '东西两侧都应有高一级北坡台地（y≈1.365）');
    assert.ok(northMinZ < -1.55, `外台应延伸到原侧翼（z≈-0.55）之后，实际最北 ${northMinZ.toFixed(3)}`);
    assert.ok(1.365 - 0.79 > 0.5, '外台与内台的高差应可读（>0.5u=5m）');
    assert.ok(1.365 < 2.1, '两级台地都低于 21m 主台顶，保持主台统领关系');
    const tops = platform.userData.rearTerraceTops as number[];
    assert.deepEqual(tops, [0.79, 1.365]);
  });
});
