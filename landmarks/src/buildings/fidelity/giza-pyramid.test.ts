import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import { petrieNorthEastCourseTopsInches } from '../gizaCourseLevels';

// 1 unit = 138.5 m / 3.89; the pavement datum sits 0.075 units above world zero.
const UNIT = 3.89 / 138.5;
const DATUM = .075;
const PREFIX = 'giza-pyramid:';
// Petrie's north-east corner levels are 1-based: course n tops at A[n - 1].
const courseTop = (n: number) => DATUM + (n === 0 ? 0 : petrieNorthEastCourseTopsInches[n - 1]) * .0254 * UNIT;

const model = buildArchitectureModel('giza-pyramid');
model.root.updateMatrixWorld(true);
after(() => model.dispose());

const point = new THREE.Vector3();

function meshNamed(name: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + name);
  assert.ok(object instanceof THREE.Mesh, `缺少网格 ${PREFIX}${name}`);
  return object;
}

function vertices(object: THREE.Object3D): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  object.updateWorldMatrix(true, false);
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const position = child.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
      out.push(point.clone());
    }
  });
  return out;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function faceStones(side?: number): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  model.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const match = /^giza-pyramid:c02-face-(\d)-stone-(\d)$/.exec(object.name);
    if (match && (side === undefined || Number(match[1]) === side)) out.push(object);
  });
  return out;
}

function faceVertices(side?: number) {
  return faceStones(side).flatMap((mesh) => vertices(mesh));
}

function luminance(color: THREE.Color) {
  return .2126 * color.r + .7152 * color.g + .0722 * color.b;
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material = mesh.material;
  return (Array.isArray(material) ? material[0] : material) as THREE.MeshStandardMaterial;
}

function hasLevel(sorted: number[], target: number, tolerance = .0015) {
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < target - tolerance) lo = mid + 1;
    else hi = mid;
  }
  return Math.abs(sorted[lo] - target) <= tolerance;
}

test('基座平台 231.2 m 与外包石基线约 230.35 m、核心底层退进形成 0.4 m 级台唇', () => {
  const platform = bounds(meshNamed('c01-cut-platform'));
  const platformWidth = (platform.max.x - platform.min.x) / UNIT;
  assert.ok(Math.abs(platformWidth - 231.202) < .6, `平台宽 ${platformWidth.toFixed(2)} m`);
  // 北面残存外包石的坡脚仍落在 Petrie/Cole 的 230.35 m 级基线上。
  const casing = bounds(meshNamed('c03-casing-survivors'));
  const casingBaseline = casing.max.z * 2 / UNIT;
  assert.ok(casingBaseline > 229.8 && casingBaseline < 230.9, `外包石坡脚基线 ${casingBaseline.toFixed(2)} m`);
  const core = new THREE.Box3();
  for (const mesh of faceStones(0)) core.union(bounds(mesh));
  const coreWidth = (core.max.x - core.min.x) / UNIT;
  assert.ok(coreWidth < casingBaseline - .5, '台阶核心必须退进外包石基线');
  assert.ok(casingBaseline < platformWidth + .01, '外包石基线应落在平台轮廓以内');
});

test('北立面逐带最外轮廓拟合出的坡角落在 51°52′ 的实测区间', () => {
  const points = faceVertices(0);
  const bands: Array<{ y: number; z: number }> = [];
  for (let y = .70; y < 3.20; y += .25) {
    const band = points.filter((p) => p.y >= y && p.y < y + .25);
    if (band.length < 40) continue;
    bands.push({ y: y + .125, z: Math.max(...band.map((p) => p.z)) });
  }
  assert.ok(bands.length >= 8);
  let n = 0;
  let sy = 0;
  let sz = 0;
  let syy = 0;
  let syz = 0;
  for (const band of bands) {
    n++;
    sy += band.y;
    sz += band.z;
    syy += band.y * band.y;
    syz += band.y * band.z;
  }
  const dzdy = (n * syz - sy * sz) / (n * syy - sy * sy);
  assert.ok(dzdy < 0, '外轮廓随高度收进');
  const angle = Math.atan(-1 / dzdy) * 180 / Math.PI;
  assert.ok(angle > 50.4 && angle < 52.6, `拟合坡角 ${angle.toFixed(2)}°`);
});

test('Petrie 东北角 201 层砌石层序：抽查的层顶标高都能在立面上找到', () => {
  assert.equal(petrieNorthEastCourseTopsInches.length, 203);
  const levels = faceVertices(0).map((p) => p.y).sort((a, b) => a - b);
  for (let course = 0; course <= 195; course += 5) {
    // 每个砌块盒的顶面在 courseTop(course + 1) − 0.0004。
    const expected = courseTop(course + 1) - .0004;
    assert.ok(hasLevel(levels, expected), `缺少第 ${course + 1} 层顶部标高 ${expected.toFixed(4)}`);
  }
});

test('层高并不等分：底层石块 1.49 m 高，顶部第 201 层仅约 0.56 m', () => {
  const levels = faceVertices(0).map((p) => p.y).sort((a, b) => a - b);
  assert.ok(hasLevel(levels, courseTop(1) - .0004), '底层顶面存在');
  const bottomHeight = (courseTop(1) - courseTop(0)) / UNIT;
  const topHeight = (courseTop(201) - courseTop(200)) / UNIT;
  assert.ok(bottomHeight > 1.4 && bottomHeight < 1.6, `底层 ${bottomHeight.toFixed(2)} m`);
  assert.ok(topHeight > .5 && topHeight < .65, `顶层 ${topHeight.toFixed(2)} m`);
  assert.ok(bottomHeight / topHeight > 2.3, '底层与顶层层高比应大于 2.3');
  const summitTop = (bounds(meshNamed('c12-summit-platform-and-remnants')).max.y - DATUM) / UNIT;
  assert.ok(summitTop > 137.5 && summitTop < 138.2, `顶部最高约 137.9 m，而不是原高 146.71 m`);
});

test('顶部被截平为 11.9 × 11.7 m，顶层第 201 层外轮廓也收进该范围', () => {
  const summit = bounds(meshNamed('c12-summit-platform-and-remnants'));
  const width = (summit.max.x - summit.min.x) / UNIT;
  const depth = (summit.max.z - summit.min.z) / UNIT;
  assert.ok(Math.abs(width - 11.9) < .3, `顶面东西向 ${width.toFixed(2)} m`);
  assert.ok(Math.abs(depth - 11.7) < .3, `顶面南北向 ${depth.toFixed(2)} m`);
  const topCourse = faceVertices().filter((p) => p.y > courseTop(201) - .0135);
  assert.ok(topCourse.length > 50, '顶层石块仍然存在');
  assert.ok(Math.max(...topCourse.map((p) => Math.abs(p.x))) / UNIT < 6.3, '顶层石块不得越过 11.9 m 顶面');
  assert.ok(Math.max(...topCourse.map((p) => Math.abs(p.z))) / UNIT < 6.25, '顶层石块不得越过 11.7 m 顶面');
});

test('201 层顶部不是水平整板：边框近水平，内部呈 LEGO 式高低方块并有缺口', () => {
  const summit = vertices(meshNamed('c12-summit-platform-and-remnants'));
  const topMesh = meshNamed('c12-summit-platform-and-remnants');
  const levels = new Set(summit.map((p) => p.y.toFixed(4)));
  assert.ok(levels.size >= 12, `顶部可见标高只有 ${levels.size} 种，仍像平板`);
  assert.equal(Number(topMesh.userData.summitInteriorBlocks), 70,
    '201 层外露面 86 石 = 16 边框 + 70 内部（A02/A03）');
  const summitY = courseTop(201);
  const aboveFrame = new Set(summit.filter((p) => p.y > summitY + .001).map((p) => p.y.toFixed(3)));
  assert.ok(aboveFrame.size >= 5, '边框以上的石块高度应逐块不同');
  const onFrame = summit.filter((p) => Math.abs(p.y - summitY) < .0008);
  assert.ok(onFrame.length >= 40, '背衬石边框应形成近水平的基准面');
});

test('第 202 层残石散布在局部、块数恰为 18 且高度不一（非规则方格）', () => {
  const topMesh = meshNamed('c12-summit-platform-and-remnants');
  const remnants = Number(topMesh.userData.summitRemnants);
  assert.equal(remnants, 18, `202 层残石 ${remnants} 块（A02/A03 为 18 块）`);
  assert.equal(Number(topMesh.userData.remnantCourse), 202);
  const summit = vertices(topMesh);
  const summitY = courseTop(201);
  const highest = summit.filter((p) => p.y > summitY + .0115);
  assert.ok(highest.length > 20, '最高的第 202 层残石存在');
  const xs = highest.map((p) => p.x);
  const zs = highest.map((p) => p.z);
  assert.ok(Math.max(...xs) - Math.min(...xs) > .05, '残石应散布在不同位置而非一列');
  assert.ok(Math.max(...zs) - Math.min(...zs) > .04, '残石应散布在不同位置而非一行');
  assert.ok((Math.max(...highest.map((p) => p.y)) - DATUM) / UNIT < 138.2, '残石不应补回缺失的尖顶');
});

test('北面原入口偏东约 7.3 m、离地约 17–19 m，位于现存砌层内', () => {
  const chevron = bounds(meshNamed('c04-original-chevron'));
  const centerX = (chevron.min.x + chevron.max.x) / 2;
  const centerY = (chevron.min.y + chevron.max.y) / 2;
  assert.ok(centerX < 0, '东向为 −X');
  assert.ok(Math.abs(centerX) / UNIT > 6 && Math.abs(centerX) / UNIT < 8, `入口东偏 ${(-centerX / UNIT).toFixed(2)} m`);
  assert.ok((centerY - DATUM) / UNIT > 15 && (centerY - DATUM) / UNIT < 20, '入口高约 17 m');
  assert.ok(chevron.max.z > 2.6, '入口位于北立面');
});

test('原入口卸荷山花是上下两级、四根斜梁组成的 Λ 形，顶点高于两侧', () => {
  const chevron = meshNamed('c04-original-chevron');
  const points = vertices(chevron);
  const box = bounds(chevron);
  const centerX = (box.min.x + box.max.x) / 2;
  const apex = points.filter((p) => Math.abs(p.x - centerX) < .02);
  const outer = points.filter((p) => Math.abs(p.x - centerX) > .06);
  const apexY = Math.max(...apex.map((p) => p.y));
  const outerY = Math.max(...outer.map((p) => p.y));
  assert.ok(apexY - outerY > .02, '山花中轴高于两翼');
  assert.ok((box.max.x - box.min.x) / UNIT > 5.5, '山花宽约 6–7 m');
  assert.ok((box.max.y - box.min.y) / UNIT > 4.5, '两级斜梁总高约 6 m');
  assert.ok(new Set(points.map((p) => p.y.toFixed(3))).size >= 8, '两级斜梁应有多个不同标高');
});

test('盗洞（马蒙破口）在原入口下方偏西，与其分离且标高差超过 6 m', () => {
  const voids = vertices(meshNamed('c04-c05-recess-backs'));
  const high = voids.filter((p) => p.y > .5);
  const low = voids.filter((p) => p.y < .4);
  assert.ok(high.length > 10 && low.length > 10);
  const meanX = (list: THREE.Vector3[]) => list.reduce((sum, p) => sum + p.x, 0) / list.length;
  assert.ok(meanX(high) < 0, '原入口在 −X（东）');
  assert.ok(meanX(low) > 0, '盗洞在 +X（西）');
  const highBottom = Math.min(...high.map((p) => p.y));
  const lowTop = Math.max(...low.map((p) => p.y));
  assert.ok((highBottom - lowTop) / UNIT > 6, '两个洞口竖向分离');
  assert.ok(Math.abs(meanX(high) - meanX(low)) / UNIT > 8, '两洞口东西错开');
});

test('北坡脚 7 块图拉外包石仍为楔形：高 1.5 m、坡面约 51.7°、横向约 18 m', () => {
  const casing = meshNamed('c03-casing-survivors');
  const points = vertices(casing);
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));
  assert.ok(Math.abs(minY - DATUM) < .002);
  assert.ok(Math.abs((maxY - minY) / UNIT - 1.5) < .25, '外包石残段高约 1.5 m');
  const spanX = (Math.max(...points.map((p) => p.x)) - Math.min(...points.map((p) => p.x))) / UNIT;
  assert.ok(spanX > 14 && spanX < 22, `残段横向 ${spanX.toFixed(1)} m`);
  const bottomZ = Math.max(...points.filter((p) => p.y < minY + .001).map((p) => p.z));
  const topZ = Math.max(...points.filter((p) => p.y > maxY - .001).map((p) => p.z));
  const angle = Math.atan((maxY - minY) / (bottomZ - topZ)) * 180 / Math.PI;
  assert.ok(angle > 48 && angle < 56, `外包石斜面 ${angle.toFixed(1)}°`);
  assert.ok(new Set(points.map((p) => p.y.toFixed(3))).size >= 8, '由多块不同高度的残石组成');
});

test('图拉外包石比核心石灰岩更浅、更光滑；核心保留五种石色', () => {
  const shells = new Set<string>();
  const coreRoughness: number[] = [];
  for (const mesh of faceStones()) {
    const material = materialOf(mesh);
    shells.add(material.color.getHexString());
    coreRoughness.push(material.roughness);
  }
  assert.equal(shells.size, 5, '核心应有五种石灰岩色阶');
  assert.ok(coreRoughness.every((roughness) => roughness >= .9));
  const casing = materialOf(meshNamed('c03-casing-survivors'));
  for (const mesh of faceStones()) {
    assert.ok(luminance(casing.color) > luminance(materialOf(mesh).color) + .08, '外包石应明显更浅');
  }
  assert.ok(casing.roughness < .82, '外包石应更光滑');
});

test('东北角第 102–110 层有约 6 m 高的缺角，84 m 以下和以上仍有原转角', () => {
  const face = faceVertices();
  const corner = face.filter((p) => p.x < -1.33 && p.z > 1.25);
  assert.ok(corner.length > 0);
  const notchLow = 2.31;
  const notchHigh = 2.44;
  const inside = corner.filter((p) => p.y > notchLow && p.y < notchHigh);
  assert.equal(inside.length, 0, '缺口范围内不应再有转角石块');
  assert.ok(corner.some((p) => p.y > 2.15 && p.y < 2.27), '缺口下方转角仍存在');
  assert.ok(corner.some((p) => p.y > 2.46 && p.y < 2.5), '缺口上方转角仍存在');
  const ys = [...new Set(corner.map((p) => p.y.toFixed(3)))].map(Number).sort((a, b) => a - b);
  let widest = 0;
  let center = 0;
  for (let i = 1; i < ys.length; i++) {
    const gap = ys[i] - ys[i - 1];
    if (gap > widest) {
      widest = gap;
      center = (ys[i] + ys[i - 1]) / 2;
    }
  }
  assert.ok(widest / UNIT > 5 && widest / UNIT < 7, `缺口高 ${(widest / UNIT).toFixed(2)} m`);
  assert.ok((center - DATUM) / UNIT > 78 && (center - DATUM) / UNIT < 83, '缺口位于约 80 m 高');
});

test('缺角内侧墙面留有 18 in × 5 ft 的暗色洞穴口', () => {
  const mouth = meshNamed('c14-ne-corner-cave-mouth');
  const box = bounds(mouth);
  const center = box.getCenter(new THREE.Vector3());
  assert.ok((center.x) < 0 && center.z > 1.1, '洞穴口在东北缺角内侧');
  assert.ok((center.y - DATUM) / UNIT > 78 && (center.y - DATUM) / UNIT < 85);
  const width = (box.max.x - box.min.x) / UNIT;
  const height = (box.max.y - box.min.y) / UNIT;
  assert.ok(Math.abs(width - .46) < .12, `洞口宽约 18 in，实际 ${width.toFixed(2)} m`);
  assert.ok(Math.abs(height - 1.5) < .3, `洞口高约 5 ft，实际 ${height.toFixed(2)} m`);
  assert.ok(luminance(materialOf(mouth).color) < luminance(materialOf(meshNamed('c02-face-0-stone-0')).color) - .03);
});

test('基座是浅色铺石带而非光板：台缘石板分缝，北面铺石比砂质台地高约 0.45 m', () => {
  const apron = meshNamed('c01-desert-apron');
  const edges = meshNamed('c01-platform-edge-slabs');
  const north = meshNamed('c01-north-pavement');
  const apronTop = bounds(apron).max.y;
  const edgeTop = bounds(edges).max.y;
  assert.ok((edgeTop - apronTop) / UNIT > .25 && (edgeTop - apronTop) / UNIT < .65, '台唇高约 0.4 m');
  assert.ok(vertices(edges).length > 2000, '台缘应有分块石板');
  assert.ok(new Set(vertices(edges).map((p) => p.y.toFixed(4))).size > 10, '各石板顶面有轻微高差');
  const northBox = bounds(north);
  assert.ok(vertices(north).length > 1200, '北面应有成片铺石');
  assert.ok(northBox.max.z > bounds(meshNamed('c01-cut-platform')).max.z, '北面铺石向外出挑');
  assert.ok(Math.abs(northBox.max.y - DATUM) < .002, '铺石顶面与外包石坡脚齐平');
});

test('整塔方位相对正北逆时针偏转约 3–4′（保留 AERA 测量方位）', () => {
  const summit = vertices(meshNamed('c12-summit-platform-and-remnants'));
  const summitY = courseTop(201);
  const rim = summit.filter((p) => Math.abs(p.y - summitY) < .0008 && p.z > .14);
  assert.ok(rim.length > 24);
  let n = 0;
  let sx = 0;
  let sz = 0;
  let sxx = 0;
  let sxz = 0;
  for (const p of rim) {
    n++;
    sx += p.x;
    sz += p.z;
    sxx += p.x * p.x;
    sxz += p.x * p.z;
  }
  const dzdx = (n * sxz - sx * sz) / (n * sxx - sx * sx);
  const arcmin = Math.atan(dzdx) * 180 / Math.PI * 60;
  assert.ok(arcmin > 2.5 && arcmin < 5.0, `方位偏角 ${arcmin.toFixed(2)}′`);
});

test('四面都有逐层风化的出挑阴影带，且保持 201 层轮廓以下的截顶', () => {
  for (let side = 0; side < 4; side++) {
    const shelves = vertices(meshNamed(`c02-face-${side}-course-shelves`));
    assert.ok(shelves.length > 2800, `第 ${side} 面缺少逐层风化构造`);
    assert.ok(Math.max(...shelves.map((p) => p.y)) < courseTop(201), '风化带不能高出截平顶');
  }
});

// Phase-1 claims: giza-pyramid:13, :24, :42.
// Weld vertices by world position so merged Box/Extrude batches split back into
// their real stones; counts below are taken from geometry, not only userData.
function weldedParts(object: THREE.Object3D) {
  const mesh = object as THREE.Mesh;
  assert.ok(mesh instanceof THREE.Mesh && mesh.geometry, `${object.name} 应为网格`);
  const position = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index;
  const n = position.count;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const union = (a: number, b: number) => {
    a = find(a); b = find(b); if (a !== b) parent[b] = a;
  };
  const world: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    world.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  }
  const byKey = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const p = world[i];
    const key = `${Math.round(p.x * 1e5)},${Math.round(p.y * 1e5)},${Math.round(p.z * 1e5)}`;
    const other = byKey.get(key);
    if (other === undefined) byKey.set(key, i); else union(i, other);
  }
  if (index) {
    for (let t = 0; t < index.count; t += 3) {
      union(index.getX(t), index.getX(t + 1));
      union(index.getX(t + 1), index.getX(t + 2));
    }
  } else {
    for (let t = 0; t + 2 < n; t += 3) { union(t, t + 1); union(t + 1, t + 2); }
  }
  const groups = new Map<number, THREE.Vector3[]>();
  for (let i = 0; i < n; i++) {
    const key = find(i);
    let group = groups.get(key);
    if (!group) { group = []; groups.set(key, group); }
    group.push(world[i]);
  }
  return [...groups.values()].map((points) => ({
    points,
    minY: Math.min(...points.map((p) => p.y)),
    maxY: Math.max(...points.map((p) => p.y)),
  }));
}

test('外包石顶缘水平厚度均值达 1.80 m，落在 Petrie 71±5 in 的 ±0.13 m 带内', () => {
  const parts = weldedParts(meshNamed('c03-casing-survivors'));
  assert.equal(parts.length, 7, '北底现存外包石应为 7 块');
  const topThickness = parts.map((part) => {
    const topZ = part.points.filter((p) => Math.abs(p.y - part.maxY) < 1e-6).map((p) => p.z);
    return (Math.max(...topZ) - Math.min(...topZ)) / UNIT;
  });
  const mean = topThickness.reduce((sum, value) => sum + value, 0) / topThickness.length;
  assert.ok(Math.abs(mean - 1.80) <= .13,
    `顶缘水平厚度均值 ${mean.toFixed(3)} m 应为 1.80±0.13 m（71±5 in，A01 §26）`);
  const bottomThickness = parts.map((part) => {
    const bottomZ = part.points.filter((p) => Math.abs(p.y - part.minY) < 1e-6).map((p) => p.z);
    return (Math.max(...bottomZ) - Math.min(...bottomZ)) / UNIT;
  });
  const bottomMean = bottomThickness.reduce((sum, value) => sum + value, 0) / bottomThickness.length;
  assert.ok(Math.abs(bottomMean - 108 * .0254) <= 8 * .0254,
    `北底底厚均值 ${bottomMean.toFixed(3)} m 应为 108±8 in（2.743±0.203 m）`);
});

test('王后墓室中心线东 7.29 m、地面 21.21 m、山墙尖 27.43 m，屋脊在南北中面', () => {
  const chamber = meshNamed('c07-queens-chamber');
  const floor = meshNamed('c07-queens-chamber-floor');
  const chamberBox = bounds(chamber);
  const center = chamberBox.getCenter(new THREE.Vector3());
  // 东向为 −X（existing north-entrance test）。
  assert.ok(Math.abs(-center.x / UNIT - 7.29) <= .038, `中心线东偏 ${(-center.x / UNIT).toFixed(3)} m`);
  assert.ok(Math.abs(center.z / UNIT) <= .05, `屋脊应在南北中面 z=0，实测 z=${(center.z / UNIT).toFixed(3)} m`);
  assert.ok(Math.abs((bounds(floor).max.y - DATUM) / UNIT - 21.21) <= .02,
    `地面 ${((bounds(floor).max.y - DATUM) / UNIT).toFixed(3)} m`);
  assert.ok(Math.abs((chamberBox.max.y - DATUM) / UNIT - 27.43) <= .05,
    `山墙尖 ${((chamberBox.max.y - DATUM) / UNIT).toFixed(3)} m`);
  const floorBox = bounds(floor);
  assert.ok(Math.abs((floorBox.max.x - floorBox.min.x) / UNIT - 5.75) <= .02, '东西净长 5.75 m（226.47 in long）');
  assert.ok(Math.abs((floorBox.max.z - floorBox.min.z) / UNIT - 5.23) <= .02, '南北净宽 5.23 m（205.85 in wide）');
  const top = vertices(chamber).filter((p) => p.y > chamberBox.max.y - 1e-4);
  const topZ = top.reduce((sum, p) => sum + p.z, 0) / top.length;
  assert.ok(Math.abs(topZ / UNIT) < .02, '最高处（屋脊）必须在南北中面 z=0');
  // after 必须把 core 挖空：室内机位第一层命中应是新室壳，而不是 c02-stepped-core。
  const eye = new THREE.Vector3(-.2648, .754, 0);
  const target = new THREE.Vector3(-.1313, .82, 0);
  const ray = new THREE.Raycaster(eye, target.clone().sub(eye).normalize());
  const first = ray.intersectObject(model.root, true)[0];
  assert.ok(first && first.object.name.startsWith(PREFIX + 'c07-queens-chamber'),
    `室内视线先命中 ${first?.object.name ?? 'none'}，应由 c07 室壳挡住（core 需挖空）`);
});

test('顶层 201 层外露面 86 石、202 层残石 18 块', () => {
  const topMesh = meshNamed('c12-summit-platform-and-remnants');
  const parts = weldedParts(topMesh);
  const summitY = courseTop(201);
  const remnants = parts.filter((part) => part.minY > summitY - .005);
  assert.equal(Number(topMesh.userData.summitRemnants), 18, '202 层残石 18 块');
  assert.equal(Number(topMesh.userData.summitInteriorBlocks), 70, '201 层内部 70 块');
  assert.equal(remnants.length, 18, `实际焊并残石 ${remnants.length} 块`);
  assert.equal(parts.length - remnants.length, 86, '201 层顶面外露面 86 石（16 边框+70 内部）');
});
