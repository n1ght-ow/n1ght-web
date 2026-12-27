import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 帕特农神庙本轮优化回归：
 * - 内殿墙按同材质/同 layer/同 explode 语义合并成 2 个 mesh，160 → 157；
 * - 内殿御突前的 22 个柱础上补出两层 Π 形柱廊（真实进深，不是贴面示意）；
 * - 檐口仰视补 mutule 与每块 3×6 guttae；
 * - 西山花通高斜檐口按 2026 恢复闭合，东侧只保留两角残段。
 * 所有尺寸/计数都从构建后的 THREE 几何量取，不引用源码常量自证。
 */

const PREFIX = 'parthenon:';

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('parthenon');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `missing ${PREFIX}${suffix}`);
  return found;
}

function boundsOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function triangles(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

function scaleOf(model: BuiltArchitecture) {
  // 顶级台面按研究口径 30.88 m，用它的实测宽度换算世界单位/米。
  const b = boundsOf(part(model, 'c01-crepidoma-course-3'));
  return (b.max.x - b.min.x) / 30.88;
}

type Ax = { x: number; z: number; count: number };

function vertexList(mesh: THREE.Mesh) {
  const pos = mesh.geometry.getAttribute('position');
  const out: THREE.Vector3[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    out.push(v.clone());
  }
  return out;
}

function clusterAxes(points: THREE.Vector3[], radius: number): Ax[] {
  const clusters: Ax[] = [];
  for (const p of points) {
    const hit = clusters.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < radius);
    if (hit) {
      hit.x += (p.x - hit.x) / (hit.count + 1);
      hit.z += (p.z - hit.z) / (hit.count + 1);
      hit.count++;
    } else {
      clusters.push({ x: p.x, z: p.z, count: 1 });
    }
  }
  return clusters;
}

test('内殿墙合批后本栋 mesh 从 160 降到 157，仍以 ≤160 通过共享预算且保留门洞', () => {
  withModel((model) => {
    let meshCount = 0;
    model.root.traverse((object) => { if ((object as THREE.Mesh).isMesh) meshCount++; });
    assert.ok(meshCount <= 160, `mesh count ${meshCount} must stay within the shared 160 budget`);
    assert.equal(meshCount, 157, 'two wall batches replace seven wall meshes; 2 new interior/gable meshes are added');

    // 五个石材墙段 + 两段补砌层原先各占一个 mesh，现在分别合并。
    assert.ok(part(model, 'c05-cella-walls'));
    assert.ok(part(model, 'c05-cella-reassembled-courses'));
    for (const old of ['c05-north-wall', 'c05-south-wall', 'c05-east-jambs-wall',
      'c05-west-jambs-wall', 'c05-cross-wall', 'c05-north-reassembled-courses',
      'c05-south-reassembled-courses']) {
      assert.equal(model.root.getObjectByName(PREFIX + old), undefined, `${old} should be merged`);
    }
    // 合并后的墙体仍横跨东西两侧（x=±10 m）并保持 interleaved courses。
    const scale = scaleOf(model);
    const walls = boundsOf(part(model, 'c05-cella-walls'));
    assert.ok(walls.min.x / scale < -10.5 && walls.max.x / scale > 10.5);
    assert.ok(walls.max.x - walls.min.x > 21 * scale);

    // 东侧大门洞不能被合批封死：中轴横向射线不中，侧边墙段应命中。
    const raycaster = new THREE.Raycaster();
    const y = 3.6 * scale;
    raycaster.set(new THREE.Vector3(0, y, -28 * scale), new THREE.Vector3(0, 0, 1));
    assert.equal(raycaster.intersectObject(part(model, 'c05-cella-walls'), false).length, 0,
      'central doorway stays open after the wall courses are merged');
    raycaster.set(new THREE.Vector3(5 * scale, y, -28 * scale), new THREE.Vector3(0, 0, 1));
    assert.ok(raycaster.intersectObject(part(model, 'c05-cella-walls'), false).length > 0,
      'the east jamb beside the doorway is still solid');
  });
});

test('内殿 Π 柱廊在 22 个柱础上立起两层 22 柱，柱顶收在外檐枋以下', () => {
  withModel((model) => {
    const colonnade = part(model, 'c04-pi-two-tier-colonnade');
    const pads = part(model, 'c04-pi-footing-stones');
    const scale = scaleOf(model);
    const cb = boundsOf(colonnade);
    const pb = boundsOf(pads);

    // 下层柱脚直接落在原有柱础顶面（标高来自实际柱础网格）。
    assert.ok(Math.abs(cb.min.y - pb.max.y) < 0.004, 'lower tier starts on the stone pads, not on the floor slab');

    // 下层 22 个柱脚环：半径 0.12 world 内合并同一圈的 49 个采样点。
    const verts = vertexList(colonnade);
    const lower = clusterAxes(verts.filter((p) => p.y < cb.min.y + 0.01), 1.0 * scale);
    assert.equal(lower.length, 22, 'lower tier has 22 column bases, the existing Π footprint');

    // 上层：上述 22 根柱顶之上，最顶层是 22 个 abacus 顶面（4 角点聚为一轴）。
    const top = clusterAxes(verts.filter((p) => p.y > cb.max.y - 0.01), 1.4 * scale);
    assert.equal(top.length, 22, 'upper tier repeats the 22 axes after the floor beam');
    for (const axis of top) {
      const near = lower.reduce((best, l) => (
        Math.hypot(l.x - axis.x, l.z - axis.z) < Math.hypot(best.x - axis.x, best.z - axis.z) ? l : best
      ));
      assert.ok(Math.hypot(near.x - axis.x, near.z - axis.z) < 0.12 * scale,
        'each upper column stands directly above a lower one');
    }

    // 总高明显超过下层柱，且低于外檐枋底面（12.21 m 标高），两类柱都在墙体之间的净空内。
    assert.ok(cb.max.y - cb.min.y > 8 * scale, 'two superimposed stores reach close to the outer architrave');
    const outerArchitrave = boundsOf(part(model, 'c06-east-architrave'));
    assert.ok(cb.max.y < outerArchitrave.min.y + 0.01, 'interior order stops under the exterior architrave');
    assert.ok(Math.abs(cb.min.x) < 8.2 * scale && Math.abs(cb.max.x) < 8.2 * scale,
      'colonnade clears the cella walls at x=±10 m');
    assert.ok(cb.min.z / scale > -19.2 && cb.max.z / scale < 6.2,
      'colonnade occupies only the naos, in front of the west cross wall');
  });
});

test('檐口仰视：幸存的水平檐口下有三陇板/间饰对位的 mutules 与 3×6 guttae', () => {
  withModel((model) => {
    const scale = scaleOf(model);
    // 每面的檐口保留跨数、其下 mutule 数来自三陇板+间饰的对位；每个 mutule 18 粒 guttae。
    const cases: { face: string; bays: number; mutules: number }[] = [
      { face: 'east', bays: 7, mutules: 29 },
      { face: 'west', bays: 7, mutules: 29 },
      { face: 'north', bays: 2, mutules: 8 },
      { face: 'south-east', bays: 1, mutules: 4 },
    ];
    for (const { face, bays, mutules } of cases) {
      const cornice = part(model, `c06-${face}-projecting-cornice`);
      const boxes = triangles(cornice) / 12;
      assert.equal(boxes, bays + mutules * 19,
        `${face}: one geison block per surviving bay plus one mutule and its 18 guttae per position`);
      const b = boundsOf(cornice);
      assert.ok(b.max.y - b.min.y > 0.75 * scale,
        `${face}: the soffit detail projects below the old plain geison (${((b.max.y - b.min.y) / scale).toFixed(2)} m)`);
    }
    // 南西段檐口在现状中缺失，不应凭空补出 mutules。
    assert.equal(model.root.getObjectByName(PREFIX + 'c06-south-west-projecting-cornice'), undefined);
  });
});

test('西山花斜檐口在 2026 修复后通高闭合，东山花只保留两角残段和中央缺口', () => {
  withModel((model) => {
    const scale = scaleOf(model);
    const backing = part(model, 'c08-west-tympanum-backing');
    const backs = boundsOf(backing);
    let apex = -Infinity;
    for (let i = 1; i <= 11; i++) apex = Math.max(apex, boundsOf(part(model, `c08-west-tympanum-${i}`)).max.y);
    assert.ok(backs.max.y > apex + 0.03 * scale,
      'west raking geison rises above the restored tympanum apex');
    const nearApexHigh = vertexList(backing).filter((p) => (
      Math.abs(p.x) < 0.12 * scale && p.y > apex + 0.02 * scale));
    assert.ok(nearApexHigh.length > 0, 'the full-length west rake is closed over the centreline');

    const eastRake = part(model, 'c08-east-raking-geison');
    const eb = boundsOf(eastRake);
    assert.ok(Math.min(...vertexList(eastRake).map((p) => Math.abs(p.x))) > 8.5 * scale,
      'east raking geison exists only on the two surviving corners, leaving the apex gap');
    assert.ok(eb.max.y / scale < 17.5, 'east corner geison does not invent a full-height apex');
    // 残损东山花本体仍保持原样，竖向通高缺口未被斜檐填上。
    const eastTympanum = boundsOf(part(model, 'c08-east-fragmented-tympanum'));
    const raycaster = new THREE.Raycaster();
    raycaster.set(new THREE.Vector3(0, eastTympanum.min.y + 0.5 * (eastTympanum.max.y - eastTympanum.min.y), -8 * scale),
      new THREE.Vector3(0, 0, 1));
    assert.equal(raycaster.intersectObject(eastRake, false).length, 0,
      'the lost east apex stays open through the new raking geison');
  });
});
