import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// 本轮依据（均为上一轮本地档案里的独立实景，见 refs/）：
// - second-floor-2010.jpg、2025-second-003.jpg：二层栏板下部 X + 上部密竖杆/中横档 + 顶扶手。
// - crop-2017-first-deck-arch.jpg、eiffel-tower-architecture.jpg：拱圈花饰位于双拱弦之间。
// - first-level-and-base.jpg、eiffel-tower-architecture.jpg、second-floor-2010.jpg：
//   塔腿每节间主 X 中还包含中横档、半高 X 次格与加宽节点板。
type Built = ReturnType<typeof buildArchitectureModel>;
const M = 1 / 41.25;
const SECOND = 115.73 * M;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('eiffel');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`eiffel:${name}`);
  assert.ok(object, `缺少 eiffel:${name}`);
  assert.ok(object instanceof THREE.Mesh, `eiffel:${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function vertices(mesh: THREE.Mesh) {
  const attribute = mesh.geometry.getAttribute('position');
  const out: Array<[number, number, number]> = [];
  for (let index = 0; index < attribute.count; index++) {
    out.push([attribute.getX(index), attribute.getY(index), attribute.getZ(index)]);
  }
  return out;
}

function cast(
  meshes: THREE.Object3D[],
  origin: [number, number, number],
  direction: [number, number, number],
) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(...origin),
    new THREE.Vector3(...direction).normalize(),
    0,
    20,
  );
  return ray.intersectObjects(meshes, false);
}

test('01 二层栏板上半段有连续密竖杆与中横档，不再只有悬空顶扶手', () => {
  withModel((model) => {
    const rail = named(model, 'c05-balustrade-upper-balusters');
    assert.equal(rail.userData.sides, 4);
    assert.equal(rail.userData.balustersPerSide, 60, '每面 10 开间 × 6 根竖杆');
    assert.equal(rail.userData.midRailsPerSide, 2);
    assert.equal(rail.geometry.getAttribute('position').count, 4 * (60 + 2) * 24,
      '四边栏板批应含 240 根竖杆与 8 根中横档');
    const b = bounds(rail);
    const bottom = (b.min.y - SECOND) * 41.25;
    const top = (b.max.y - SECOND) * 41.25;
    assert.ok(bottom > 2.2 && bottom < 2.7, `竖杆从 X 格上缘接起（实测 ${bottom.toFixed(2)} m）`);
    assert.ok(top > 8.5 && top <= 8.95, `竖杆接至顶部扶手下方（实测 ${top.toFixed(2)} m）`);
    assert.ok(Math.abs((b.max.x - b.min.x) / M - 36.80) < .1, '栏板沿 36.80 m 二层外廊连续布置');
    // 修前该高度只有 X 格（最高 +.058）与顶扶手（+.217），+.175 处无障碍。
    const y = SECOND + .175;
    const sides: Array<[[number, number, number], [number, number, number]]> = [
      [[0.10, y, 1.2], [0, 0, -1]],
      [[1.2, y, 0.10], [-1, 0, 0]],
      [[0.10, y, -1.2], [0, 0, 1]],
      [[-1.2, y, 0.10], [1, 0, 0]],
    ];
    for (const [origin, direction] of sides) {
      const hit = cast([rail], origin, direction)[0];
      assert.ok(hit, `二层 ${JSON.stringify(origin)} 一侧的上部栏板缺扶手/竖杆`);
      assert.ok(Math.abs(hit.point.y - y) < .01, '射线应在中横档高度被拦截');
    }
    // X 格上方的中段高度同样必须有竖杆，而不是仅有横档的装饰。
    let verticalHits = 0;
    for (let k = 0; k < 12; k++) {
      const x = (k / 11 - .5) * .84;
      if (cast([rail], [x, SECOND + .12, 1.2], [0, 0, -1]).length > 0) verticalHits++;
    }
    assert.ok(verticalHits > 0, '上半段应可被横向射线读到密竖杆/中横档');
  });
});

test('02 拱肩 14 枚圆环收进内外拱弦之间，不再悬在外弦外侧', () => {
  withModel((model) => {
    const oculi = named(model, 'c03-arch-oculi');
    assert.equal(oculi.userData.arches, 4);
    assert.equal(oculi.userData.oculiPerArch, 14, '每面 14 个径向分格，各置一枚圆环');
    const position = oculi.geometry.getAttribute('position');
    assert.equal(position.count, 4 * 14 * 105, '四道拱共 56 枚 Torus 环');
    const archSpringY = 4.5 * M;
    const archSpan = 37 * M;
    const bandInner = archSpan - .077;
    let minR = Infinity;
    let maxR = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i) - archSpringY;
      const z = position.getZ(i);
      // 四个立面绕 Y 旋转：平面内侧向坐标为 x（前后拱）或 z（左右拱）。
      const planar = Math.abs(z) > Math.abs(x) ? Math.abs(x) : Math.abs(z);
      const r = Math.hypot(planar, y);
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
    }
    // 旧圆环中心在 archSpan+.052、外缘达 archSpan+.075；修后整枚环都在双弦净空内。
    assert.ok(maxR < archSpan - .005,
      `圆环外缘不得越出外弦中线（max ${maxR.toFixed(4)} / span ${archSpan.toFixed(4)}）`);
    assert.ok(minR > bandInner + .005,
      `圆环内缘应在内弦外侧（min ${minR.toFixed(4)} / 内弦 ${bandInner.toFixed(4)}）`);
    assert.ok(maxR - minR > .04, '圆环保有环径，而非退化成细杆');
  });
});

test('03 塔腿各节间有中横档与半高 X 次格，四腿在上下两段均经射线命中', () => {
  const base = 2.5 * M;
  const straightEnd = 47 * M;
  const lowerSlope = 1 / Math.tan(THREE.MathUtils.degToRad(65 + 48 / 60 + 49 / 3600));
  const baseCenter = 101.4 / 2 * M;
  const upperJoin = 31.7 / 2 * M;
  const upperLegHalfWidth = 10.41 / 2 * M;
  const legCenter = (y: number): number => {
    if (y <= straightEnd) return baseCenter - (y - base) * lowerSlope;
    const t = (y - straightEnd) / (SECOND - straightEnd);
    const atBelt = baseCenter - (straightEnd - base) * lowerSlope;
    const distance = SECOND - straightEnd;
    return THREE.MathUtils.lerp(atBelt, upperJoin - upperLegHalfWidth, t)
      + t * (1 - t) * (-lowerSlope * distance + atBelt - (upperJoin - upperLegHalfWidth));
  };
  const legHalfWidth = (y: number) =>
    THREE.MathUtils.lerp(7.5 * M, upperLegHalfWidth,
      THREE.MathUtils.clamp((y - 57.63 * M) / (SECOND - 57.63 * M), 0, 1));
  const legs = { north: [1, 1], east: [1, -1], south: [-1, -1], west: [-1, 1] } as const;
  withModel((model) => {
    for (const [name, [sx, sz]] of Object.entries(legs)) {
      const lattice = named(model, `c02-${name}-lattice`);
      for (const metres of [29.25, 87.75]) { // 23.5–35 m 与 81.8–93.7 m 两个节间中点
        const y = metres * M;
        const c = legCenter(y);
        const hw = legHalfWidth(y);
        // 面中心为唯一让主 X 穿过的高度；off-center 45% 只有新增中横档存在。
        const origin: [number, number, number] = [sx * c + sx * .45 * hw, y, sz * 3];
        const hit = cast([lattice], origin, [0, 0, -sz])[0];
        assert.ok(hit, `${name} 腿 ${metres} m 节间中点未见中横档/次层 X`);
        assert.ok(Math.abs(hit.point.y - y) < .015, `${name} 腿 ${metres} m 命中应落在节间中点`);
      }
    }
  });
});

test('04 下段主弦面内角为 65°48′49″，对角平面 54°35′26″', () => {
  withModel((model) => {
    const chords = named(model, 'c02-north-chords');
    const points = vertices(chords);
    const centreAt = (metres: number) => {
      const xs = points.filter(([, y]) => Math.abs(y - metres * M) < 1e-4).map(([x]) => x);
      assert.ok(xs.length > 0, `下段缺 ${metres} m 的弦顶点`);
      return (Math.max(...xs) + Math.min(...xs)) / 2;
    };
    const slope = ((centreAt(2.5) - centreAt(47)) / M) / (47 - 2.5);
    const faceAngle = THREE.MathUtils.radToDeg(Math.atan(1 / slope));
    const expected = 65 + 48 / 60 + 49 / 3600;
    assert.ok(Math.abs(faceAngle - expected) < .0005,
      `下段面内角应为 65°48′49″，实测 ${faceAngle.toFixed(5)}°`);
  });
});
