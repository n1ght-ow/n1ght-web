import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 本轮依据：本地实景 refs（fidelity-20261218/hagia-sophia/refs）与
 * research/hagia-sophia/README.md：
 * - commons-2024-nw / commons-nw-325：鼓座为深灰铅皮带，窗上沿有连续的铅肩
 *   衔接大穹起脚；两翼廊高窗和西端大圆拱窗均为细白石棂（transenna）。
 * 断言只使用模型变换后的真实几何与射线，不依赖 builder 的常量换算值。
 */

type Built = ReturnType<typeof buildArchitectureModel>;
type Run = { from: number; to: number; center: number; width: number };

const PREFIX = 'hagia-sophia:';
const M = 20;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('hagia-sophia');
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

function bounds(mesh: THREE.Mesh) {
  return new THREE.Box3().setFromObject(mesh);
}

function clusters(values: number[], gap: number): Run[] {
  if (!values.length) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const out: Run[] = [];
  let start = sorted[0];
  let last = sorted[0];
  const flush = () => out.push({ from: start, to: last, center: (start + last) / 2, width: last - start });
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - last > gap) {
      flush();
      start = sorted[i];
    }
    last = sorted[i];
  }
  flush();
  return out;
}

/** 单位均为米（测试坐标 ÷ M 后进入模型坐标）；记录射线命中网格的采样区间。 */
function scanHits(
  mesh: THREE.Mesh,
  at: (sample: number) => THREE.Vector3,
  direction: [number, number, number],
  from: number,
  to: number,
  step: number,
  reach: number,
): Run[] {
  const ray = new THREE.Raycaster();
  const hits: number[] = [];
  for (let sample = from; sample <= to + 1e-9; sample += step) {
    ray.set(at(sample).divideScalar(M), new THREE.Vector3(...direction));
    ray.far = reach / M;
    if (ray.intersectObject(mesh, false).length) hits.push(sample);
  }
  return clusters(hits, step * 3);
}

test('鼓座外壁为深炭灰铅皮，并在窗上沿加一圈连贯铅肩衔接饱满银灰大穹', () => {
  withModel((model) => {
    const shell = named(model, 'c03-main-lead-shell');
    const drum = named(model, 'c03-forty-window-drum');
    const shoulder = named(model, 'c03-drum-shoulder-cornice');
    const drumMat = drum.material as THREE.MeshStandardMaterial;
    const shellMat = shell.material as THREE.MeshStandardMaterial;
    assert.equal(shoulder.material, drum.material, '肩部冠带应与鼓座共用深炭灰铅皮材质');
    assert.equal(drumMat.userData.pbrSurface, 'wroughtIron', '鼓座应为铅皮金属表面');
    assert.equal(shellMat.userData.pbrSurface, 'wroughtIron', '主穹顶应为铅皮金属表面');
    assert.ok(drumMat.color.getHSL({ h: 0, s: 0, l: 0 }).l < shellMat.color.getHSL({ h: 0, s: 0, l: 0 }).l,
      '深炭灰鼓座应暗于浅银灰主穹顶（dome-exterior.jpg 实景特征）');
    const drumBox = bounds(drum);
    const shoulderBox = bounds(shoulder);
    const shellBox = bounds(shell);
    assert.ok(shoulderBox.min.y * M > 45.2 && shoulderBox.max.y * M < 47.0,
      `冠带应坐在 40 窗鼓座顶与饱满主穹起脚之间（实测 ${(shoulderBox.min.y * M).toFixed(2)}–${(shoulderBox.max.y * M).toFixed(2)} m）`);
    assert.ok(shoulderBox.max.x > drumBox.max.x && shoulderBox.max.z > drumBox.max.z,
      '铅冠必须挑出鼓座外皮，在轮廓上读出肩部');
    assert.ok(shoulderBox.max.y <= shellBox.max.y,
      '肩部不得高过穹顶轮廓');
    assert.ok((shellBox.max.y - shoulderBox.max.y) * M > 9.5,
      '主穹顶冠部应在肩带之上饱满隆起约 10 m，不得压成扁盖');
    // 40 个鼓座开间都应有肩部，且半径朝外挑出。
    const position = shoulder.geometry.getAttribute('position');
    const angles: number[] = [];
    let outerRadius = 0;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      angles.push((Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2));
      outerRadius = Math.max(outerRadius, Math.hypot(x, z));
    }
    angles.sort((a, b) => a - b);
    let widestGap = Math.PI * 2 - angles[angles.length - 1] + angles[0];
    for (let i = 1; i < angles.length; i++) widestGap = Math.max(widestGap, angles[i] - angles[i - 1]);
    assert.ok(widestGap < Math.PI * 2 / 30,
      `肩部应为连续一圈，周向最大空隙只有 ${(widestGap * 180 / Math.PI).toFixed(1)}°（约 40 等分）`);
    assert.ok(outerRadius * M > 16.9, `肩部外缘应伸到鼓座外皮之外（实测 ${(outerRadius * M).toFixed(2)} m）`);
    // 肩带位于 40 窗拱顶之上，不挡窗。
    assert.ok(shoulderBox.min.y * M > 45.2, '肩部应高于 40 窗拱顶，不能堵窗');
  });
});

test('两翼上廊 24 扇高窗新增细白石棂，南北两面各有 24 根新竖棂和三道横棂', () => {
  withModel((model) => {
    const lattice = named(model, 'c01-side-gallery-stone-transenna');
    assert.ok(lattice.geometry.getAttribute('position').count > 24 * 4 * 24,
      '两翼高窗应逐窗生成石棂，而不是少量合并片');
    for (const sign of [-1, 1]) {
      // 在窗身中段 y=10.35 m 横扫描：每扇高窗两根新竖棂 → 每面 24 簇。
      const vertical = scanHits(lattice,
        x => new THREE.Vector3(x, 10.35, sign * 35), [0, 0, -sign],
        -36, 36, .04, 4);
      assert.equal(vertical.length, 24, `${sign < 0 ? '北' : '南'}翼应有 12 扇高窗 × 2 根新竖棂`);
      // 取其中一个窗轴（两根竖棂的中点）竖向扫描，找横棂。
      const axis = (vertical[0].center + vertical[1].center) / 2;
      const horizontal = scanHits(lattice,
        y => new THREE.Vector3(axis, y, sign * 35), [0, 0, -sign],
        9.3, 12.9, .02, 4);
      assert.equal(horizontal.length, 3, `${sign < 0 ? '北' : '南'}翼高窗应有上中下三道新横棂`);
      const box = bounds(lattice);
      assert.ok(box.min.y * M < 9.4 && box.max.y * M > 12.6, '石棂应覆盖高窗全高');
    }
  });
});

test('西端大圆拱窗石棂由粗格加密到约 25 竖 × 12 横的细栅', () => {
  withModel((model) => {
    const grille = named(model, 'c07-west-lunette-stone-grille');
    const vertical = scanHits(grille,
      z => new THREE.Vector3(-36, 22.5, z), [1, 0, 0],
      -7, 7, .04, 3);
    const horizontal = scanHits(grille,
      y => new THREE.Vector3(-36, y, .28), [1, 0, 0],
      19.3, 26.0, .04, 3);
    assert.ok(vertical.length >= 25 && vertical.length <= 27,
      `大窗竖棂应约为两打（含原有中竖棂，实测 ${vertical.length} 根）`);
    assert.ok(horizontal.length >= 11 && horizontal.length <= 13,
      `大窗横档应约为一打（实测 ${horizontal.length} 道）`);
    const box = bounds(grille);
    assert.ok(box.min.y * M < 20 && box.max.y * M > 27.5, '细栅仍填满抬高的圆拱窗全高');
    assert.ok((box.max.z - box.min.z) * M > 14, '细栅仍横跨整扇大窗');
  });
});
