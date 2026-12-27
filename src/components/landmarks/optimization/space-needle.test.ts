import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 太空针塔（space-needle）2026-12-23 优化轮新增回归：
 * - 520 ft 观景层楼面改为连续整盘，托住 0.70–0.745R 幕墙、0.775R 外倾栏与栏靴；
 * - Skyriser 长椅只占内外玻璃之间的观景带，不再穿过幕墙和围栏；
 * - 腹盘外圈 frit 夹层玻璃归入观景玻璃 batch（官方 2018 事实表：Loupe 下层 4 层 soffit glass）；
 * - 腹盘放射肋由内向外渐宽为楔形（仍为 48 根 × 5 段 × 12 三角面）。
 * 断言全部读取 buildArchitectureModel('space-needle') 的实际 THREE 对象。
 */

const PREFIX = 'space-needle:';

type Vec = { x: number; y: number; z: number };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('space-needle');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function vertices(mesh: THREE.Mesh): Vec[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: Vec[] = [];
  for (let i = 0; i < pos.count; i++) out.push({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) });
  return out;
}

function triangles(mesh: THREE.Mesh): number {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

function localBox(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function radiusOf(v: Vec): number {
  return Math.hypot(v.x, v.z);
}

// ── 1. 观景层连续楼面（修掉 0.026 u 悬空缝） ────────────────────────────────
test('520 ft 观景层为连续整盘：玻璃栏底环、0.70R 观景幕墙与栏靴都落在同一楼面', () => {
  withModel((model) => {
    const shell = part(model, 'c05-top-house-saucer-shell');
    const barrier = part(model, 'c06-open-air-leaning-glass-barrier');
    const glass = part(model, 'c06-century-project-observation-glass');
    const barrierBox = localBox(barrier);
    const barrierBottom = barrierBox.min.y;
    // 注意 glass batch 还含 6.084 的 frit 环/500 ft Loupe 玻璃与楼面；这里只取 520 ft 幕墙带。
    const glassBottom = Math.min(
      ...vertices(glass)
        .filter((p) => p.y > 6.33 && radiusOf(p) < 0.7)
        .map((p) => p.y),
    );
    assert.ok(Math.abs(glassBottom - barrierBottom) < 0.0015, '幕墙与玻璃栏应在同一楼面起脚');

    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    // 0.60 = 幕墙带，0.6525 = 围栏底环，0.666 = Skyriser 所在观景带。
    for (const r of [0.60, 0.6525, 0.666]) {
      ray.set(new THREE.Vector3(r, 7.2, 0), down);
      ray.far = 4;
      const hits = ray
        .intersectObject(shell, false)
        .filter((hit) => hit.point.y > 6.30 && hit.point.y < 6.40);
      assert.ok(hits.length > 0, `r=${r} 处应命中观景层楼面`);
      const top = Math.max(...hits.map((hit) => hit.point.y));
      assert.ok(
        Math.abs(top - barrierBottom) < 0.0015,
        `r=${r} 处楼面顶 ${top.toFixed(4)} 应等于玻璃栏底 ${barrierBottom.toFixed(4)}（无 0.026 u 悬空缝）`,
      );
    }

    // D5: Loupe band/upper glazing are open-ended; r<0.20 u has no c06 glass caps.
    // The core passes through the 0.22 u floor-ring hole with positive radial clearance.
    const glassMinR = Math.min(...vertices(glass).map(radiusOf));
    assert.ok(glassMinR > 0.20, `观景玻璃在 r<0.20 u 不得有端盖/几何，实测最小半径 ${glassMinR.toFixed(4)} u`);
    const core = part(model, 'c02-central-elevator-core');
    const coreMaxR = Math.max(...vertices(core).map(radiusOf));
    assert.ok(
      glassMinR - coreMaxR > 0,
      `核心与 Loupe 玻璃最小径向净距应 >0，实测 ${((glassMinR - coreMaxR) * 25).toFixed(3)} m`,
    );
    ray.set(new THREE.Vector3(0.5, 7.2, 0), down);
    ray.far = 4;
    const floorHit = ray
      .intersectObject(glass, false)
      .filter((hit) => hit.point.y > 6.05 && hit.point.y < 6.15)[0];
    assert.ok(floorHit, 'r=0.5 u 应命中 The Loupe 玻璃楼面');
    assert.ok(
      Math.abs(floorHit.point.y * 25 - 152.4) < 0.1,
      `The Loupe 玻璃楼面顶应 152.4±0.1 m，实测 ${(floorHit.point.y * 25).toFixed(3)} m`,
    );
  });
});

// ── 2. Skyriser 长椅只占内外玻璃之间的观景带 ─────────────────────────────────
test('24 张 Skyriser 长椅只占内外玻璃之间的约 0.6 m 观景带，不再穿过幕墙与围栏', () => {
  withModel((model) => {
    const benches = part(model, 'c06-skyriser-glass-benches');
    const barrier = part(model, 'c06-open-air-leaning-glass-barrier');
    const glass = part(model, 'c06-century-project-observation-glass');
    assert.equal(triangles(benches), 24 * 12, '24 张长椅仍为 24 个 12 面盒体');

    const glassBand = vertices(glass).filter(
      (p) => p.y > 6.33 && p.y < 6.49 && radiusOf(p) < 0.7,
    );
    const glassOuter = Math.max(...glassBand.map(radiusOf));
    const benchPts = vertices(benches).map(radiusOf);
    const benchInner = Math.min(...benchPts);
    const benchOuter = Math.max(...benchPts);
    assert.ok(benchInner > glassOuter + 0.002, `长椅内缘 ${benchInner.toFixed(4)} 应在幕墙外缘 ${glassOuter.toFixed(4)} 之外`);

    const bBox = localBox(barrier);
    const bPts = vertices(barrier);
    const rBase = Math.min(...bPts.map(radiusOf));
    const rTop = Math.max(...bPts.map(radiusOf));
    const rAt = (y: number) => rBase + ((rTop - rBase) * (y - bBox.min.y)) / (bBox.max.y - bBox.min.y);
    const benchBox = localBox(benches);
    assert.ok(
      benchOuter < rAt(benchBox.max.y) - 0.001,
      `长椅外缘 ${benchOuter.toFixed(4)} 应在该高度围栏 ${rAt(benchBox.max.y).toFixed(4)} 之内`,
    );
    assert.ok(benchOuter - benchInner < 0.03, `长椅径向深度应为 0.024 u 级（0.6 m），实测 ${(benchOuter - benchInner).toFixed(4)} u`);
  });
});

// ── 3. 腹盘外圈 frit 夹层玻璃归入玻璃 batch ─────────────────────────────────
test('腹盘外圈 frit 夹层玻璃（0.86–0.985R）移入观景玻璃材质，不再并入白漆壳', () => {
  withModel((model) => {
    const glass = part(model, 'c06-century-project-observation-glass');
    const shell = part(model, 'c05-top-house-saucer-shell');
    const inRing = (p: Vec) => p.y > 6.08 && p.y < 6.10 && radiusOf(p) > 0.8;
    const glassRing = vertices(glass).filter(inRing);
    const shellRing = vertices(shell).filter(inRing);
    assert.ok(glassRing.length >= 90, `观景玻璃 batch 应含 48 边的 frit 环，实得 ${glassRing.length} 顶点`);
    assert.equal(shellRing.length, 0, '白漆壳不应再含该 frit 环');
    const maxR = Math.max(...glassRing.map(radiusOf));
    assert.ok(maxR > 0.82 && maxR < 0.842, `frit 环外缘应约 0.985R=0.829，实测 ${maxR.toFixed(4)}`);
    const material = glass.material;
    assert.ok(material instanceof THREE.MeshStandardMaterial);
    assert.equal(material.color.getHexString(), '5c829a', 'frit 夹层玻璃沿用观景玻璃材质');
    assert.notEqual(glass.material, shell.material);
  });
});

// ── 4. 腹盘放射肋渐宽为楔形 ─────────────────────────────────────────────────
test('48 根腹盘放射肋由内向外渐宽（仍有 48×5×12 个三角面），不再是等宽扁条', () => {
  withModel((model) => {
    const ribs = part(model, 'c05-underbelly-sunburst-ribs');
    assert.equal(triangles(ribs), 48 * 5 * 12, '仍为 48 根 × 5 段 × 12 三角面');
    const index = ribs.geometry.index;
    assert.ok(index, '肋几何应为 indexed');
    const pos = ribs.geometry.getAttribute('position');
    const block: Vec[] = [];
    for (let i = 0; i < 180; i++) {
      const vi = index.getX(i);
      block.push({ x: pos.getX(vi), y: pos.getY(vi), z: pos.getZ(vi) });
    }
    const tang = (p: Vec) => Math.abs(radiusOf(p) * Math.atan2(p.z, p.x));
    const inner = block.filter((p) => radiusOf(p) < 0.45).map(tang);
    const outer = block.filter((p) => radiusOf(p) > 0.65).map(tang);
    assert.ok(inner.length > 0 && outer.length > 0, '同一根肋应同时有内端与外端顶点');
    const innerMax = Math.max(...inner);
    const outerMax = Math.max(...outer);
    assert.ok(innerMax < 0.0065, `肋内端半宽应约 0.005，实测 ${innerMax.toFixed(4)}`);
    assert.ok(outerMax > innerMax * 1.8, `肋外端应明显加宽，实测内 ${innerMax.toFixed(4)} / 外 ${outerMax.toFixed(4)}`);
  });
});
