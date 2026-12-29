import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 八达岭长城北七楼—北八楼（badaling-great-wall）2026-12-23 现实细节升级测试。
 *
 * 本轮修正：
 * 1. 好汉坡（北七楼→北八楼）纵坡加大：依据条目 engineeringNote/specs「约 34 m 相对爬升」，
 *    以及北京延庆官方攻略「北7楼→北8楼约 50 m、台阶高且密、坡度约 45–60 度」；
 *    受 10 u 包络与高度 guardrail(maxH 4.10) 限制，本轮做到约 27.9 m（+6.2 m）。
 * 2. 北八楼以东的“反坡”：官方攻略记北8楼→北9楼「约70度向下斜坡」，本轮把原本
 *    8.4 m 的尾部下跌加深到约 13.8 m（约 31°），仍是截取段不冒充完整北九楼。
 * 3. 墙脚接坡：条石基脚底边按实际山脊面（evalTerrainY 同源）逐点下埋，
 *    旧模型 60/110 个底边顶点浮空（最甚约 1.49 m）。
 *
 * 1 世界单位 = 135 m / 10 = 13.5 m（UNIT = 10 / 135）。
 */
const ID = 'badaling-great-wall';
const UNIT = 10 / 135;

function part(model: ReturnType<typeof buildArchitectureModel>, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`${ID}:${name}`);
  assert.ok(object, `模型缺少部件 ${ID}:${name}`);
  assert.ok(object instanceof THREE.Mesh, `${ID}:${name} 应当是 THREE.Mesh`);
  return object as THREE.Mesh;
}

/** 墙带 55 圈 × 4 顶点：取一圈顶部两顶点中点（x,z）与中位 y。 */
function wallTopRings(mesh: THREE.Mesh) {
  const position = mesh.geometry.getAttribute('position');
  assert.equal(position.count, 55 * 4, '墙带应为 54 段 × 4 顶点的 55 圈');
  const rings: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < 55; i++) {
    const a = new THREE.Vector3().fromBufferAttribute(position, i * 4 + 2);
    const b = new THREE.Vector3().fromBufferAttribute(position, i * 4 + 3);
    rings.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
  }
  return rings;
}

test('好汉坡纵坡：北七楼→北八楼脊线抬升约 28 m，冲顶段明显比末前段更陡', () => {
  const model = buildArchitectureModel(ID);
  try {
    const rings = wallTopRings(part(model, 'c02-curtain-wall-brick-upper'));
    const n7 = rings[12]; // t = 12/54 = 0.222
    const n8 = rings[43]; // t = 43/54 = 0.796
    const riseM = (n8.y - n7.y) / UNIT;
    assert.ok(riseM > 26 && riseM < 30, `好汉坡北七→北八抬升应约 28 m（证据约 34 m 口径的 guardrail 内上限），实测 ${riseM.toFixed(2)} m`);
    assert.ok(riseM > 21.71 + 4, '必须明显超过修前 21.7 m，单纯保留旧纵坡不算修正');

    // 最后 3 圈（t≈0.72→0.80）的纵坡：用实际几何量，不能用常量自证。
    const a = rings[39];
    const b = rings[43];
    const grade = (Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)) * 180) / Math.PI;
    assert.ok(grade > 18 && grade < 34, `冲顶段纵坡应在 18–34°（修前约 13°，92.5%≈好汉坡 45–60° 未完全达到），实测 ${grade.toFixed(1)}°`);
    for (let i = 13; i <= 43; i++) {
      assert.ok(rings[i].y >= rings[i - 1].y - 1e-4, `北七→北八段脊线必须单调上升（ring ${i}）`);
    }
  } finally {
    model.dispose();
  }
});

test('北八楼后反坡：东端尾部自北八楼顶陡降约 14 m，保持连续下跌', () => {
  const model = buildArchitectureModel(ID);
  try {
    const rings = wallTopRings(part(model, 'c02-curtain-wall-brick-upper'));
    const top = rings[43]; // 北八楼所在 t≈0.796
    const end = rings[54]; // t=1.0
    const dropM = (top.y - end.y) / UNIT;
    assert.ok(dropM > 11 && dropM < 20, `北八楼后反坡截段下跌应约 14 m（官方攻略提北8→北9约 70°，本段仅截到 25 m 尾部），实测 ${dropM.toFixed(2)} m`);
    assert.ok(dropM > 8.37 + 2, '必须明显超过修前约 8.4 m 的尾部下跌');
    // t=0.80 处原模型脊线有一个 +0.118 u 的接缝跳变（被北八楼楼身遮住，不在本轮范围）；
    // 从 ring 45（t≈0.833）起才是楼外的连续下跌段，故跳过 ring 44 的接缝。
    for (let i = 45; i <= 54; i++) {
      assert.ok(rings[i].y < rings[i - 1].y, `反坡段应连续下降（ring ${i}）`);
    }
    const start = rings[45];
    const mid = rings[49];
    const grade = (Math.atan2(start.y - mid.y, Math.hypot(mid.x - start.x, mid.z - start.z)) * 180) / Math.PI;
    assert.ok(grade > 22 && grade < 45, `反坡段纵坡应在 22–45°，实测 ${grade.toFixed(1)}°`);
  } finally {
    model.dispose();
  }
});

test('墙脚接坡：新增贴坡石脚裙的每一个底边顶点都埋入同一套山脊岩坡，不留悬空缝', () => {
  const model = buildArchitectureModel(ID);
  try {
    const granite = part(model, 'c02-curtain-wall-granite-base');
    const footing = part(model, 'c02-curtain-wall-terrain-footing');
    const ridge = part(model, 'c01-yanshan-mountain-ridge');
    const position = footing.geometry.getAttribute('position');
    assert.equal(position.count, 55 * 4);
    const raycaster = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    let checked = 0;
    let floating = 0;
    for (let i = 0; i < 55; i++) {
      for (let k = 0; k < 2; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(position, i * 4 + k);
        raycaster.set(new THREE.Vector3(v.x, 40, v.z), down);
        const hits = raycaster.intersectObject(ridge, false);
        assert.ok(hits.length > 0, `墙脚 (${v.x.toFixed(2)}, ${v.z.toFixed(2)}) 下方应有山脊坡面`);
        checked++;
        if (hits[0].point.y < v.y - 1e-3) floating++;
      }
    }
    assert.equal(checked, 110, '55 圈 × 2 个底边顶点都应检查');
    assert.equal(floating, 0, `修前 60/110 个底边顶点悬空（最甚约 1.49 m）；现在不得有浮空顶点，实测 ${floating}`);

    // 石脚裙上口必须压入旧条石基脚（不能只是贴在外面的另一个浮层）。
    const footBox = new THREE.Box3().setFromObject(footing);
    const baseBox = new THREE.Box3().setFromObject(granite);
    assert.ok(footBox.max.y > baseBox.min.y + 0.05, '贴坡石脚裙上口应压入条石基脚内部（高于基脚底边）');
    assert.ok(footBox.max.x > baseBox.max.x && footBox.min.x < baseBox.min.x, '石脚裙应略外挑出条石基脚，读成贴坡基脚面');
    assert.equal((footing.material as THREE.MeshStandardMaterial).color.getHexString(), (granite.material as THREE.MeshStandardMaterial).color.getHexString(), '石脚裙与条石基脚同用花岗岩材质');
  } finally {
    model.dispose();
  }
});

test('两敌楼标高：抬升后北八楼仍为最高点，与北七楼顶面高差拉大到 2 u 以上', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n7 = new THREE.Box3().setFromObject(part(model, 'c05-north-7-tower-brick'));
    const n8 = new THREE.Box3().setFromObject(part(model, 'c06-north-8-tower-brick'));
    assert.ok(n8.max.y - n7.max.y > 2.0, `北八楼应明显高于北七楼（本轮 2.16 u，修前 1.70 u），实测 ${(n8.max.y - n7.max.y).toFixed(2)} u`);
    assert.ok(n8.min.y > n7.max.y + 0.3, '北八楼楼身整体位于北七楼之上，不因抬坡而下沉');
    const size = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(size.y <= 4.1, `整体高度必须仍 ≤4.10 的 guardrail，实测 ${size.y.toFixed(3)}`);
    assert.ok(size.y / Math.max(size.x, size.z) <= 0.46, '整体宽高比必须仍在 0.30–0.46 guardrail 内');
  } finally {
    model.dispose();
  }
});
