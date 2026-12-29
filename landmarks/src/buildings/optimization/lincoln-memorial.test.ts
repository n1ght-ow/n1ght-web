import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 林肯纪念堂（lincoln-memorial）本轮专项回归：
 * - HABS DC-3 Sheet 12 的三座天窗井必须真正露在屋面上：阁楼压顶是环而不是整块盖板，
 *   75°/90° 俯视能命中玻璃/格栅；屋面板仍在洞口内。
 * - 内殿 50 ft 爱奥尼屏柱（NPS）上方必须补齐到 60 ft 天花的檐部/阁楼墙，堵住原先
 *   柱顶到天花之间的开口。
 * - 坐像基座主体按 NPS 的 16 ft × 17 ft（4.88 × 5.18 m）收回，仍立在
 *   34'-5" × 28'-1" 平台上，10 ft 总高与 19 ft 坐像触地关系不变。
 * 都是对真实构建后的 THREE 几何做射线/顶点测量，不引用源码常量自证。
 */

const PREFIX = 'lincoln-memorial:';
type Vec = { x: number; y: number; z: number };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('lincoln-memorial');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少网格 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function worldVertices(mesh: THREE.Mesh): Vec[] {
  mesh.updateWorldMatrix(true, false);
  const pos = mesh.geometry.getAttribute('position');
  const out: Vec[] = [];
  const point = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    out.push({ x: point.x, y: point.y, z: point.z });
  }
  return out;
}

function firstHit(
  model: BuiltArchitecture,
  origin: Vec,
  direction: Vec,
): THREE.Intersection | undefined {
  const ray = new THREE.Raycaster(new THREE.Vector3(origin.x, origin.y, origin.z),
    new THREE.Vector3(direction.x, direction.y, direction.z).normalize());
  return ray.intersectObject(model.root, true)[0];
}

function partHits(
  model: BuiltArchitecture,
  suffix: string,
  origin: Vec,
  direction: Vec,
): THREE.Intersection[] {
  const ray = new THREE.Raycaster(new THREE.Vector3(origin.x, origin.y, origin.z),
    new THREE.Vector3(direction.x, direction.y, direction.z).normalize());
  return ray.intersectObject(model.root, true)
    .filter((hit) => hit.object.name === PREFIX + suffix);
}

test('屋面压顶是环：三座天窗开口露出屋面板，压顶四周仍连续', () => {
  withModel((model) => {
    const attic = part(model, 'c07-forty-eight-state-attic-parapet');
    const atticBox = bounds(attic);
    assert.ok(Math.abs(atticBox.max.y - 3.02) < 0.01, '压顶顶面仍为女儿墙 30.2 m');

    // 洞口内、井之间的屋面板应被看到；修前这里命中整块压顶（白板）。
    const deck = firstHit(model, { x: 0.95, y: 6, z: 0.95 }, { x: 0, y: -1, z: 0 });
    assert.ok(deck, '洞口内应命中屋面');
    assert.notEqual(deck.object.name, PREFIX + 'c07-forty-eight-state-attic-parapet',
      '洞口内部不再被阁楼压顶整块遮住');
    assert.ok(deck.point.y > 2.96 && deck.point.y < 3.0, `应命中屋面板，实测 y=${deck.point.y}`);
    const recess = firstHit(model, { x: 0.95, y: 6, z: 0.95 }, { x: 0, y: -1, z: 0 });
    assert.equal(recess?.object.name, PREFIX + 'c07-roof-skylight-recess');

    // 四边压顶仍在：前/后/左/右沿洞口外缘的射线都应命中阁楼网格，顶面在 3.02 附近。
    for (const [x, z] of [[0, 1.345], [0, -1.345], [2.425, 0], [-2.425, 0]]) {
      const hit = firstHit(model, { x, y: 6, z }, { x: 0, y: -1, z: 0 });
      assert.equal(hit?.object.name, PREFIX + 'c07-forty-eight-state-attic-parapet', `压顶在 (${x},${z}) 缺失`);
      assert.ok(Math.abs((hit?.point.y ?? 0) - 3.02) < 0.005, '压顶顶面标高 30.2 m');
    }
  });
});

test('三座屋顶天窗从正上方可见：三条井均命中玻璃，不再是白色盖板', () => {
  withModel((model) => {
    const sky = part(model, 'c07-three-great-skylight-wells');
    const sb = bounds(sky);
    assert.ok(sb.max.y < 3.02 && sb.max.y > 2.98, '玻璃仍在女儿墙压顶以下');
    // 以 HABS 宽度（中心 17.94 m，两侧各 11.72 m）和建模间距取得三个井的中心 x。
    const centers = [0, -1.583, 1.583];
    for (const cx of centers) {
      // 避开井格栅的横竖杆，在井心侧旁 5 cm 处取玻璃。
      const hit = firstHit(model, { x: cx + 0.05, y: 6, z: 0.05 }, { x: 0, y: -1, z: 0 });
      assert.ok(hit, `x=${cx} 天窗处应有命中`);
      assert.equal(hit.object.name, PREFIX + 'c07-three-great-skylight-wells',
        `x=${cx} 处从上方命中 ${hit.object.name} 而不是天窗玻璃`);
      assert.ok(hit.point.y > 2.985 && hit.point.y < 3.0);
    }
    const glassTop = sb.max.y;
    assert.ok(glassTop > 2.99, '玻璃需高于屋面板顶才能读出三井');
  });
});

test('内殿屏柱上方檐部补齐至 60 ft 天花：水平射线在各高度均命中屏墙而非外墙', () => {
  withModel((model) => {
    const screenTop = 0.616 + 1.52; // 50 ft 爱奥尼柱顶
    const ceilingY = 0.616 + 1.83 - 0.055; // 与天花镶板底一致
    for (const direction of [1, -1]) {
      // 停在天花铜梁（约 2.355 u）以下，避开铜梁先被命中。
      for (let y = screenTop + 0.005; y < ceilingY - 0.04; y += 0.02) {
        const hit = firstHit(model, { x: 0, y, z: 0 }, { x: direction, y: 0, z: 0 });
        assert.ok(hit, `y=${y.toFixed(3)} 的水平射线应有命中`);
        assert.ok(hit.distance < 1.2,
          `y=${y.toFixed(3)} 处应在屏墙（<1.2 m）命中，实际 ${hit.distance.toFixed(3)} m，命中 ${hit.object.name}`);
        assert.equal(hit.object.name, PREFIX + 'c04-inner-sanctuary-cella',
          `y=${y.toFixed(3)} 应命中内殿屏墙（合批在 cella）`);
      }
    }
    // 屏墙的顶点应连续覆盖柱顶到天花：在 |x|≈0.9144 一侧按高度采样网格顶点（净深 74 ft → z=±1.128）。
    const cellaVerts = worldVertices(part(model, 'c04-inner-sanctuary-cella'))
      .filter((v) => v.x > 0.8 && v.x < 1.35 && v.z > -1.13 && v.z < 1.13);
    assert.ok(cellaVerts.some((v) => Math.abs(v.y - screenTop) < 0.02), '屏墙应从柱顶起');
    assert.ok(cellaVerts.some((v) => Math.abs(v.y - ceilingY) < 0.02), '屏墙应到天花底');
    assert.ok(cellaVerts.some((v) => v.y > screenTop + 0.05 && v.y < ceilingY - 0.02 && v.x < 1.12),
      '柱顶与天花之间应有屏墙檐部/阁楼实体');
  });
});

test('坐像基座主体收为 16 ft × 17 ft，仍立在 34′-5″ × 28′-1″ 平台上', () => {
  withModel((model) => {
    const pedestal = part(model, 'c05-pink-tennessee-marble-pedestal');
    const pb = bounds(pedestal);
    assert.ok(Math.abs((pb.max.y - pb.min.y) * 10 - 3.048) < 0.16, '基座总高仍为 10 ft');
    // 在基座主体中段（y=0.80）从四面水平射线量外廓，避免盒体只有上下两圈顶点。
    // z=-0.52 在爱奥尼屏柱 (-0.26/-0.78) 之间，不会被屏柱先挡住。
    const xHits = [
      ...partHits(model, 'c05-pink-tennessee-marble-pedestal',
        { x: 2, y: 0.80, z: -0.52 }, { x: -1, y: 0, z: 0 }),
      ...partHits(model, 'c05-pink-tennessee-marble-pedestal',
        { x: -2, y: 0.80, z: -0.52 }, { x: 1, y: 0, z: 0 }),
    ];
    const zHits = [
      ...partHits(model, 'c05-pink-tennessee-marble-pedestal',
        { x: 0, y: 0.80, z: 2 }, { x: 0, y: 0, z: -1 }),
      ...partHits(model, 'c05-pink-tennessee-marble-pedestal',
        { x: 0, y: 0.80, z: -2 }, { x: 0, y: 0, z: 1 }),
    ];
    assert.ok(xHits.length >= 2, '基座左右表面都应命中');
    assert.ok(zHits.length >= 2, '基座前后表面都应命中');
    const width = Math.max(...xHits.map((h) => h.point.x)) - Math.min(...xHits.map((h) => h.point.x));
    const depth = Math.max(...zHits.map((h) => h.point.z)) - Math.min(...zHits.map((h) => h.point.z));
    assert.ok(Math.abs(width - 0.48768) < 0.025, `基座主体宽应为 16 ft ≈ 0.488 u，实测 ${width.toFixed(3)}`);
    assert.ok(Math.abs(depth - 0.51816) < 0.025, `基座主体深应为 17 ft ≈ 0.518 u，实测 ${depth.toFixed(3)}`);
    assert.ok(width < 0.55 && depth < 0.56, '主体不再保留修前的 0.68/0.62 u 过宽底座');

    // 平台 34′-5″ × 28′-1″ × 6″：在台面顶环（0.616 + 6″ = 0.63124 u）量平台尺度。
    const verts = worldVertices(pedestal);
    const platform = verts.filter((v) => Math.abs(v.y - (0.616 + 6 * 0.0254 / 10)) < 0.002);
    const pspan = (axis: 'x' | 'z') => Math.max(...platform.map((v) => v[axis])) - Math.min(...platform.map((v) => v[axis]));
    assert.ok(Math.abs(pspan('x') - 1.049) < 0.03, `平台宽 34′-5″，实测 ${pspan('x').toFixed(3)}`);
    assert.ok(Math.abs(pspan('z') - 0.856) < 0.03, `平台深 28′-1″，实测 ${pspan('z').toFixed(3)}`);
    assert.ok(Math.abs(pb.min.y - 0.616) < 0.006, '基座仍从柱基平台面起');
  });
});

test('内殿 60 ft 净高不被外檐实体横切：竖向射线直达天花暖光板', () => {
  withModel((model) => {
    // 修前外檐檐部是贯穿整个平面的实心板，室内射线在 1.963 u 就被截断（只有 43 ft）。
    const hit = firstHit(model, { x: 0.30, y: 1.75, z: 0.30 }, { x: 0, y: 1, z: 0 });
    assert.ok(hit, '内殿竖向射线应有命中');
    assert.equal(hit.object.name, PREFIX + 'c04-chamber-warm-backdrop',
      `内殿上空应是 60 ft 天花暖光板，实际命中 ${hit.object.name}`);
    assert.ok(hit.point.y > 2.36 && hit.point.y < 2.43,
      `天花暖光板应在 60 ft 标高（2.40 u 附近），实测 y=${hit.point.y.toFixed(3)}`);

    // 但外檐的环形檐部仍在：从室外水平射入，应在柱廊外缘先命中檐部（x≈2.9）。
    const exterior = firstHit(model, { x: 3.6, y: 2.30, z: 0.5 }, { x: -1, y: 0, z: 0 });
    assert.equal(exterior?.object.name, PREFIX + 'c06-doric-entablature-and-cornice');
    assert.ok((exterior?.point.x ?? 0) > 2.9, '外檐檐部仍保留完整外剖面');
  });
});
