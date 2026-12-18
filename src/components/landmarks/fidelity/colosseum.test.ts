import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'colosseum:';
const PLAN_RATIO = 156 / 189;
const BAY_DEGREES = 360 / 80;

function load() {
  const model = buildArchitectureModel('colosseum');
  model.root.updateMatrixWorld(true);
  return model;
}

function meshNamed(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + name);
  assert.ok(object instanceof THREE.Mesh, `缺少网格 colosseum:${name}`);
  return object;
}

function meshesMatching(model: Built, pattern: RegExp): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  model.root.traverse((object) => {
    if (object instanceof THREE.Mesh && pattern.test(object.name)) found.push(object);
  });
  return found;
}

function points(mesh: THREE.Mesh): THREE.Vector3[] {
  const position = mesh.geometry.getAttribute('position');
  const point = new THREE.Vector3();
  const result: THREE.Vector3[] = [];
  for (let i = 0; i < position.count; i++) {
    result.push(point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).clone());
  }
  return result;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function triangles(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

function standardMaterial(mesh: THREE.Mesh) {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return material as THREE.MeshStandardMaterial;
}

function luminance(color: THREE.Color) {
  return .2126 * color.r + .7152 * color.g + .0722 * color.b;
}

// Parameter angle of the oval plan (long axis on X, short axis on Z).
function azimuth(point: THREE.Vector3) {
  const angle = Math.atan2(point.z, point.x * PLAN_RATIO) * 180 / Math.PI;
  return angle < 0 ? angle + 360 : angle;
}

function bayBins(mesh: THREE.Mesh) {
  const bins = new Set<number>();
  for (const point of points(mesh)) bins.add(Math.floor(azimuth(point) / BAY_DEGREES) % 80);
  return bins;
}

function metreScale(model: Built) {
  const steps = bounds(meshNamed(model, 'c01-crepidoma-steps'));
  const width = steps.max.x - steps.min.x;
  return {
    scale: width / 189,
    datum: steps.max.y,
    footprintWidth: width,
    footprintDepth: steps.max.z - steps.min.z,
  };
}

type ArchFit = {
  width: number;
  span: number;
  topY: number;
  centerY: number;
  apexU: number;
  samples: number;
  maxResidual: number;
  rmsResidual: number;
};

function archClusters(mesh: THREE.Mesh) {
  const sorted = points(mesh).sort((a, b) => a.y - b.y);
  const clusters: THREE.Vector3[][] = [];
  let current: THREE.Vector3[] = [];
  for (const point of sorted) {
    if (current.length && point.y - current[current.length - 1].y > .04) {
      clusters.push(current);
      current = [];
    }
    current.push(point);
  }
  if (current.length) clusters.push(current);
  return clusters;
}

// Fit the upper outline of an opening against a semicircle whose centre lies
// one radius below the crown: the classic test separating a Roman arch from a
// pointed / horseshoe profile.
function fitRoundArch(cluster: THREE.Vector3[]): ArchFit {
  let cx = 0;
  let cz = 0;
  for (const point of cluster) { cx += point.x; cz += point.z; }
  cx /= cluster.length;
  cz /= cluster.length;
  let xx = 0, xz = 0, zz = 0;
  for (const point of cluster) {
    const dx = point.x - cx, dz = point.z - cz;
    xx += dx * dx; xz += dx * dz; zz += dz * dz;
  }
  const theta = .5 * Math.atan2(2 * xz, xx - zz);
  const ux = Math.cos(theta), uz = Math.sin(theta);
  const us = cluster.map((point) => (point.x - cx) * ux + (point.z - cz) * uz);
  const topY = Math.max(...cluster.map((point) => point.y));
  const bottomY = Math.min(...cluster.map((point) => point.y));
  const width = Math.max(...us) - Math.min(...us);
  const radius = width / 2;
  const topPoints = cluster.filter((point) => point.y > topY - .0005);
  const apexU = topPoints.reduce((sum, point) => sum + (point.x - cx) * ux + (point.z - cz) * uz, 0) / topPoints.length;
  const centerY = topY - radius;
  const arc = cluster.filter((point) => point.y > centerY + .0005);
  const residuals = arc.map((point) => {
    const u = (point.x - cx) * ux + (point.z - cz) * uz;
    return Math.abs(Math.hypot(u - apexU, point.y - centerY) - radius);
  });
  return {
    width,
    span: topY - bottomY,
    topY,
    centerY,
    apexU,
    samples: arc.length,
    maxResidual: Math.max(...residuals),
    rmsResidual: Math.sqrt(residuals.reduce((sum, value) => sum + value * value, 0) / residuals.length),
  };
}

test('外轮廓保持 189 × 156 m 椭圆，残墙落入 48.5 m 高程包络', () => {
  const model = load();
  try {
    const steps = bounds(meshNamed(model, 'c01-crepidoma-steps'));
    const width = steps.max.x - steps.min.x;
    const depth = steps.max.z - steps.min.z;
    assert.ok(width > depth, '长轴必须沿 X 轴');
    assert.ok(Math.abs(width / depth - 189 / 156) < .012,
      `长宽比 ${(width / depth).toFixed(4)} 应接近 189/156`);
    const scale = width / 189;
    const top = bounds(model.root).max.y;
    const heightMetres = (top - steps.max.y) / scale;
    assert.ok(Math.abs(heightMetres - 48.5) < 1.1,
      `从台基顶到最高残墙 ${heightMetres.toFixed(2)} m 应接近 48.5 m`);
    assert.ok(top < 2.08, '最高点不得超出记录的残墙高度');
  } finally {
    model.dispose();
  }
});

test('四层立面按约 10.5 / 11.7 / 11.7 / 14.8 m 分层，券拱上直接起阁楼', () => {
  const model = load();
  try {
    const { scale, datum } = metreScale(model);
    const expected = [10.45, 11.65, 11.65, 14.75];
    const tierBoxes = [1, 2, 3].map((tier) => bounds(meshNamed(model, `c02-outer-tier-${tier}`)));
    for (let i = 0; i < tierBoxes.length; i++) {
      const height = (tierBoxes[i].max.y - tierBoxes[i].min.y) / scale;
      assert.ok(Math.abs(height - expected[i]) < expected[i] * .04,
        `第 ${i + 1} 层高 ${height.toFixed(2)} m 应接近 ${expected[i]} m`);
      if (i > 0) {
        assert.ok(Math.abs(tierBoxes[i].min.y - tierBoxes[i - 1].max.y) < .004,
          '相邻两层应沿同一水平檐口连续叠起');
      }
    }
    assert.ok(Math.abs(tierBoxes[0].min.y - datum) < .004);
    const attic = bounds(meshNamed(model, 'c02-outer-tier-4-broken-1'));
    const atticHeight = (attic.max.y - attic.min.y) / scale;
    assert.ok(Math.abs(atticHeight - expected[3]) < expected[3] * .04,
      `完整阁楼层高 ${atticHeight.toFixed(2)} m 应接近 ${expected[3]} m`);
    assert.ok(Math.abs(attic.min.y - tierBoxes[2].max.y) < .012,
      '阁楼坐落在第三层檐口上');
    assert.ok(Math.abs(attic.max.y - bounds(model.root).max.y) < .01,
      '最高阁楼段应达到 48.5 m 残墙包络');
    assert.equal(model.root.getObjectByName(`${PREFIX}c02-outer-tier-5`), undefined,
      '记录只有四层，不应出现第五层');
  } finally {
    model.dispose();
  }
});

test('北外环只剩约 33 个券间，南半圈外立面完全缺失', () => {
  const model = load();
  try {
    for (const tier of [1, 2, 3]) {
      const outerPoints = points(meshNamed(model, `c02-outer-tier-${tier}`));
      assert.ok(outerPoints.every((point) => point.z < 0), `第 ${tier} 层外环应只在北侧（−Z）`);
      const angles = outerPoints.map(azimuth);
      const span = Math.max(...angles) - Math.min(...angles);
      assert.ok(Math.abs(span - 33 * BAY_DEGREES) < 4.5,
        `北外环弧跨 ${span.toFixed(1)}° 应约等于 33 个 4.5° 券间`);
      assert.equal(Math.round(span / BAY_DEGREES), 33);
      const center = (Math.max(...angles) + Math.min(...angles)) / 2;
      assert.ok(Math.abs(center - 272.25) < 4, '残存外环应位于正对的北半圈');
    }
  } finally {
    model.dispose();
  }
});

test('原建 80 开间的等分轴网贯穿径向墙与完整的第一道内环', () => {
  const model = load();
  try {
    const radial = meshNamed(model, 'c08-radial-walls');
    assert.equal(radial.userData.radialAxes, 80);
    assert.equal(bayBins(radial).size, 80, '径向墙应沿椭圆整整 80 个开间成环');
    const radialBox = bounds(radial);
    assert.ok(radialBox.max.x - radialBox.min.x > 6.8 && radialBox.max.z - radialBox.min.z > 5.5);

    const innerOne = meshNamed(model, 'c02-inner-tier-1');
    assert.equal(bayBins(innerOne).size, 80, '内环第一层应为完整的 80 开间');
    const innerBox = bounds(innerOne);
    assert.ok(innerBox.max.x > 3.5 && innerBox.min.x < -3.5);
    assert.ok(innerBox.max.z > 2.8 && innerBox.min.z < -2.8);
  } finally {
    model.dispose();
  }
});

test('顶层方窗与无盾饰壁面两开间交替，残存 33 开间中窗与壁面数量相抵', () => {
  const model = load();
  try {
    let bays = 0, windows = 0, blanks = 0;
    for (const band of [1, 2, 3, 4]) {
      const mesh = meshNamed(model, `c02-outer-tier-4-broken-${band}`);
      const data = mesh.userData as { bayCount: number; windowBays: number; blankBays: number; windowShieldRhythm: number };
      assert.equal(data.windowShieldRhythm, 2, '方窗与壁面应两开间一组交替');
      assert.equal(data.windowBays + data.blankBays, data.bayCount);
      assert.ok(Math.abs(data.windowBays - data.blankBays) <= 1,
        `每一残存段内窗与壁面都应相抵，band ${band}: ${data.windowBays}/${data.blankBays}`);
      bays += data.bayCount;
      windows += data.windowBays;
      blanks += data.blankBays;
    }
    assert.equal(bays, 33, '阁楼残存范围就是北外环的 33 个开间');
    assert.equal(windows, 17, '33 个残存开间从偶数位起算应有 17 个方窗');
    assert.equal(blanks, 16, '余下 16 个开间是没有盾饰的整块壁面');
    const allAttic = [1, 2, 3, 4].flatMap((band) =>
      points(meshNamed(model, `c02-outer-tier-4-broken-${band}`)));
    assert.ok(allAttic.every((point) => point.z < 0), '阁楼只在北侧保存');
  } finally {
    model.dispose();
  }
});

test('前三层每开间立半圆柱，柱式由多立克、爱奥尼到科林斯逐层变化', () => {
  const model = load();
  try {
    const orders: string[] = [];
    for (const tier of [1, 2, 3]) {
      const data = meshNamed(model, `c02-outer-tier-${tier}`).userData as { bayCount: number; columnOrder: string };
      assert.equal(data.bayCount, 33);
      orders.push(data.columnOrder);
      let tris = 0;
      for (let batch = 0; batch < 4; batch++) {
        tris += triangles(meshNamed(model, `c02-outer-order-${tier}-${batch}`));
      }
      // 一根半圆柱（柱身 16 边 + 柱础 + 18 段柱头 + 柱头顶板）为 196 个三角面。
      assert.ok(Math.abs(tris / 196 - 33) < .05,
        `第 ${tier} 层应恰有 33 根半圆柱，实际 ${(tris / 196).toFixed(2)}`);
      assert.ok(triangles(meshNamed(model, `c04-outer-dressed-stone-${tier}`)) > 0,
        '每层都应有独立的柱头/券石细石工');
    }
    assert.deepEqual(orders, ['Doric', 'Ionic', 'Corinthian'],
      '第一层多立克、第二层爱奥尼、第三层科林斯');
  } finally {
    model.dispose();
  }
});

test('三层券廊的檐部下方各有七枚挑出的齿饰', () => {
  const model = load();
  try {
    for (const tier of [1, 2, 3]) {
      const dentils = meshNamed(model, `c04-outer-dentil-course-${tier}`);
      const data = dentils.userData as { dentilsPerBay: number; bayCount: number };
      assert.equal(data.dentilsPerBay, 7);
      assert.equal(data.bayCount, 33);
      assert.equal(triangles(dentils), 7 * 33 * 12, '每个开间七枚方齿，每枚为一个盒体');
      const band = bounds(dentils);
      const tierBox = bounds(meshNamed(model, `c02-outer-tier-${tier}`));
      assert.ok(band.max.y < tierBox.max.y, '齿饰应位于本层檐口线脚之下');
      assert.ok(tierBox.max.y - band.max.y < (tierBox.max.y - tierBox.min.y) * .2,
        '齿饰应贴近檐口而非落在券面中央');
      assert.ok(band.min.z < tierBox.min.z, '齿饰应比墙面略向外挑出');
    }
  } finally {
    model.dispose();
  }
});

test('顶层檐口每开间挑出三组撑篷桅杆托座', () => {
  const model = load();
  try {
    const groups = meshesMatching(model, /^colosseum:c04-outer-velarium-corbels-4-broken-\d$/);
    assert.ok(groups.length >= 3, '四个残高段上都应有托座');
    let bays = 0;
    let tris = 0;
    for (const group of groups) {
      const data = group.userData as { corbelGroupsPerBay: number; bayCount: number };
      assert.equal(data.corbelGroupsPerBay, 3);
      bays += data.bayCount;
      tris += triangles(group);
    }
    assert.equal(bays, 33, '托座沿 33 个残存阁楼开间逐间重复');
    assert.equal(tris, bays * 3 * 5 * 12, '每开间三组、每组五块的石托座');
    // 托座去掉后，顶层就不能再靠 "dressed-stone" 网格冒充柱头装饰。
    assert.equal(meshesMatching(model, /^colosseum:c04-outer-dressed-stone-4-broken-\d$/).length, 0);
  } finally {
    model.dispose();
  }
});

test('阁楼与下三层券面都有凿孔/风化凹痕，并以深色凹进材质表示', () => {
  const model = load();
  try {
    for (const tier of [1, 2, 3]) {
      const sockets = meshNamed(model, `c02-tie-hole-marks-${tier}`);
      assert.equal(triangles(sockets), 33 * 3 * 12, '券面每开间三处凿孔');
      assert.ok(luminance(standardMaterial(sockets).color) <
        luminance(standardMaterial(meshNamed(model, `c02-outer-tier-${tier}`)).color) * .8,
      '凿孔材质应明显深于洞石');
    }
    for (const band of [1, 2, 3, 4]) {
      const tier = meshNamed(model, `c02-outer-tier-4-broken-${band}`);
      const sockets = meshNamed(model, `c02-tie-hole-marks-4-broken-${band}`);
      assert.equal(triangles(sockets), (tier.userData as { bayCount: number }).bayCount * 3 * 12,
        `阁楼第 ${band} 段也要有逐开间的凿孔`);
      assert.ok(luminance(standardMaterial(sockets).color) <
        luminance(standardMaterial(tier).color) * .8);
      assert.equal(sockets.castShadow, false, '小凹槽不应参与投影');
    }
  } finally {
    model.dispose();
  }
});

test('砖砌封拱、修复拱与入口券口都是罗马半圆券，不是尖券', () => {
  const model = load();
  try {
    const stern = meshNamed(model, 'c06-stern-blocked-arches');
    const bodies = archClusters(stern).filter((cluster) =>
      cluster[cluster.length - 1].y - cluster[0].y > .03);
    assert.equal(bodies.length, 3, 'Stern 扶壁后面三层封拱各应有一道可量的拱圈');
    for (const body of bodies) {
      const fit = fitRoundArch(body);
      assert.ok(fit.width > .12 && fit.width < .16, '封拱开间宽度沿用 0.138 的券口');
      assert.ok(fit.samples > 80);
      assert.ok(fit.maxResidual < fit.width * .02,
        `券顶应以半圆拟合（最大偏差 ${fit.maxResidual.toFixed(4)} / 宽 ${fit.width}），而不是尖券`);
      assert.ok(Math.abs(fit.width / 2 - (fit.topY - fit.centerY)) < .002,
        '半圆的矢高应等于开间的一半');
      assert.ok(fit.topY - fit.centerY > .06);
    }
    for (const name of ['c06-stern-blocked-arches', 'c06-valadier-receding-arches',
      'c12-south-partial-third-storey', 'c10-vomitoria-vaults']) {
      assert.equal(meshNamed(model, name).userData.archProfile, 'semicircular', `${name} 应标记半圆券`);
    }
    for (const tier of [1, 2, 3]) {
      assert.equal(meshNamed(model, `c02-outer-tier-${tier}`).userData.archProfile, 'semicircular');
    }
  } finally {
    model.dispose();
  }
});

test('两端扶壁采用不同建造语言：西端 Valadier 白石退台拱，东端 Stern 砖砌封拱扶壁', () => {
  const model = load();
  try {
    const { scale, datum } = metreScale(model);
    const west = meshNamed(model, 'c06-valadier-receding-arches');
    const east = meshNamed(model, 'c06-stern-blocked-arches');
    const all = meshNamed(model, 'c06-end-buttresses');
    const westBox = bounds(west);
    const eastBox = bounds(east);
    const allBox = bounds(all);
    assert.ok(westBox.max.x < 0, 'Valadier 修复拱应在西端');
    assert.ok(eastBox.min.x > 0, 'Stern 封拱与砖扶壁应在东端');
    assert.ok(allBox.min.x < -3.7 && allBox.max.x > 3.9, '两端的斜扶壁都应存在');
    assert.ok(allBox.min.x < -3.8 && allBox.max.x > 4.0);
    assert.ok((allBox.max.y - datum) / scale > 48.5 * .85,
      '扶壁应几乎顶到残墙的最高处');
    assert.ok(westBox.max.y > 1.4, 'Valadier 的退台拱要上到第三层券脚');
    assert.ok(triangles(west) > triangles(east), '西端是多层逐间退台的白石拱，东端是简单的砖封拱');
    const westColor = standardMaterial(west).color;
    const eastColor = standardMaterial(east).color;
    assert.ok(luminance(westColor) > luminance(eastColor) * 1.25,
      '西端修复拱是浅色补石，东端是砖砌');
  } finally {
    model.dispose();
  }
});

test('Stern 扶壁上保存庇护七世修复石碑（PIVS VII P M ANNO VII）及三行铭文', () => {
  const model = load();
  try {
    const { scale, datum } = metreScale(model);
    const plaque = meshNamed(model, 'c06-stern-restoration-plaque');
    const lines = meshNamed(model, 'c06-stern-restoration-inscription');
    const box = bounds(plaque);
    const top = bounds(model.root).max.y;
    assert.ok(box.min.x > 3.8, '石碑应在东端 Stern 扶壁的砖面上');
    assert.ok(box.min.z > -1 && box.max.z < 0, '石碑要贴在东南端的斜面上');
    const centre = (box.min.y + box.max.y) / 2;
    const relative = (centre - datum) / (top - datum);
    assert.ok(relative > .35 && relative < .7, `石碑应在墙体中段，实际相对高度 ${relative.toFixed(2)}`);
    const plaqueSpan = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / scale;
    assert.ok(plaqueSpan > 1.4 && plaqueSpan < 3.2,
      `石碑沿斜向砖面的宽度应是米级真实尺度，实际 ${plaqueSpan.toFixed(2)} m`);
    assert.equal(plaque.userData.inscription, 'PIVS VII P M ANNO VII');
    assert.equal(plaque.userData.inscriptionLines, 3);
    assert.equal(triangles(lines), 36, '三行凹刻铭文各一行盒体');
    const linesBox = bounds(lines);
    assert.ok(linesBox.min.y > box.min.y && linesBox.max.y < box.max.y, '铭文应落在石碑范围内');
    assert.ok(luminance(standardMaterial(lines).color) < luminance(standardMaterial(plaque).color) * .85,
      '铭文字应比浅色石碑深');
  } finally {
    model.dispose();
  }
});

test('Hypogeum 以中央主道加两侧各七道、共十四道平行廊组织', () => {
  const model = load();
  try {
    const hypogeum = meshNamed(model, 'c11-axial-and-paired-hypogeum-corridors');
    assert.equal(hypogeum.userData.sideCorridors, 14);
    assert.equal(hypogeum.userData.sideCorridorsPerSide, 7);
    assert.equal(hypogeum.userData.centralSpine, 1);
    const lift = meshNamed(model, 'c11-lift-walls-and-crossings');
    assert.equal(lift.userData.crossingWalls, 28);
    assert.equal(triangles(lift), 28 * 12, '十四道廊、每道两处端墙的升降/跨墙标记');
    const box = bounds(hypogeum);
    assert.ok(Math.abs(box.min.x + box.max.x) < .02, '地下廊格局沿长轴对称');
    assert.ok(Math.abs(box.min.z + box.max.z) < .02, '地下廊格局沿短轴对称');
    assert.ok(box.max.x > 1.7 && box.min.x < -1.7);
    const liftBox = bounds(lift);
    assert.ok(liftBox.max.z > .9 && liftBox.min.z < -.9, '十四道廊应铺到两侧近墙处');
    assert.ok(liftBox.max.z < box.max.z, '升降墙必须在竞技场边界以内');
  } finally {
    model.dispose();
  }
});

test('地下层沿 86 m 竞技场主轴展开，现代木台只覆盖东端', () => {
  const model = load();
  try {
    const { scale } = metreScale(model);
    const deck = meshNamed(model, 'c13-east-modern-arena-deck');
    const deckBox = bounds(deck);
    assert.ok(deckBox.min.x > .9, '木台只占东端，不应铺满整个竞技场');
    assert.ok(deckBox.max.x > 1.7, '木台一直铺到竞技场东端边界');
    assert.ok(deckBox.min.z < 0 && deckBox.max.z > 0, '木台横跨竞技场短轴');
    const mainAxisMetres = 2 * deckBox.max.x / scale;
    assert.ok(Math.abs(mainAxisMetres - 86) < 3,
      `还原出的竞技场主轴 ${mainAxisMetres.toFixed(1)} m 应接近记录的 86 m`);
    assert.equal(deck.userData.arenaMainAxisMetres, 86);
    assert.equal(deck.userData.deckSide, 'east');
    const hypogeumBox = bounds(meshNamed(model, 'c11-axial-and-paired-hypogeum-corridors'));
    assert.ok(hypogeumBox.min.x < -1.7, '木台以西必须露出地下廊的墙体');
    const wood = standardMaterial(deck);
    assert.ok(wood.roughness <= .82, '现代木铺面应为较哑光的木色材质');
    assert.ok(luminance(wood.color) > .3 && luminance(wood.color) < .75);
  } finally {
    model.dispose();
  }
});

test('南侧 2026 洞石步道只在缺失外环的 47 个开间内铺开，并留两列柱脚', () => {
  const model = load();
  try {
    const paving = meshNamed(model, 'c13-southern-2026-travertine-paving');
    const piers = meshNamed(model, 'c13-southern-2026-pier-footprints');
    assert.equal((paving.userData as { bays: number }).bays, 47);
    assert.equal(bayBins(paving).size, 47, '步道应沿缺失外环的 47 个开间分段');
    const pavingPoints = points(paving);
    assert.equal(pavingPoints.filter((point) => {
      const angle = azimuth(point);
      return angle > 200 && angle < 340;
    }).length, 0, '北侧外环还在，步道不得铺到它的内圈');
    assert.ok(pavingPoints.some((point) => point.z > 3), '步道应铺到南侧最外缘');
    assert.equal((paving.userData as { kind: string }).kind, '2026-southern-ambulatory-paving');

    assert.equal((piers.userData as { rowsPerBay: number }).rowsPerBay, 2);
    assert.equal((piers.userData as { pierFootprints: number }).pierFootprints, 94);
    assert.equal(triangles(piers), 94 * 12, '47 开间 × 两列柱脚低块');
    assert.ok(bounds(piers).max.z > 3.1 && bounds(piers).min.z < -.7);
  } finally {
    model.dispose();
  }
});

test('南侧内环保留两层，第三层只在北半圈，并留两段一层缺口', () => {
  const model = load();
  try {
    assert.equal(bayBins(meshNamed(model, 'c02-inner-tier-1')).size, 80, '内环首层应是完整一圈');
    const second = bayBins(meshNamed(model, 'c02-inner-tier-2'));
    const missing: number[] = [];
    for (let i = 0; i < 80; i++) if (!second.has(i)) missing.push(i);
    assert.ok(missing.length >= 8 && missing.length <= 14,
      `第二道内环应缺若 11 个开间（两个缺口），实际缺 ${missing.length}`);
    let runs = 0;
    for (const index of missing) if (!missing.includes(index - 1)) runs++;
    assert.equal(runs, 2, '南侧第二层应留两段一层缺口，而不是连续整齐的一圈');
    assert.ok(missing.some((index) => index < 20) && missing.some((index) => index > 25 && index < 40));

    const thirdPoints = points(meshNamed(model, 'c02-inner-tier-3'));
    assert.ok(thirdPoints.every((point) => point.z < .05), '第三层只在北半圈保存');
    const third = bayBins(meshNamed(model, 'c02-inner-tier-3'));
    assert.ok(third.size >= 36 && third.size <= 44,
      `第三层应覆盖北半圈约 40 个开间，实际 ${third.size}`);
  } finally {
    model.dispose();
  }
});

test('外环阁楼残冠由砖石碎块参差收头，只留在北侧 48.5 m 包络内', () => {
  const model = load();
  try {
    const stoneCrown = meshNamed(model, 'c12-outer-attic-broken-crown');
    const brickCrown = meshNamed(model, 'c12-outer-attic-exposed-brick-crown');
    const stonePoints = points(stoneCrown);
    const brickPoints = points(brickCrown);
    assert.ok(stonePoints.every((point) => point.z < 0) && brickPoints.every((point) => point.z < 0),
      '残冠只能出现在北侧外环上');
    const all = [...stonePoints, ...brickPoints];
    const top = Math.max(...all.map((point) => point.y));
    assert.ok(top > 1.95 && top < 2.08, '残冠顶端贴近但不越过 48.5 m 包络');
    assert.ok(new Set(brickPoints.map((point) => point.y.toFixed(2))).size > 6,
      '砖冠层的露出高度应为多档');
    assert.ok(new Set(all.map((point) => point.y.toFixed(3))).size > 15,
      '石块顶面应逐段错落，不是一条拉平的檐口');
  } finally {
    model.dispose();
  }
});

test('南侧残存内环的破损冠层带有券洞与阶梯状断边', () => {
  const model = load();
  try {
    const spandrels = meshNamed(model, 'c12-south-partial-third-storey');
    const crown = meshNamed(model, 'c12-broken-inner-wall-crown');
    const spandrelsPoints = points(spandrels);
    assert.ok(spandrelsPoints.every((point) => point.z > -.6), '残存第三层墙只存在于南侧');
    assert.ok(bounds(spandrels).max.y > 1, '南侧局部第三层应高于两层内环');
    const crownPoints = points(crown);
    assert.ok(crownPoints.length > 1000);
    const ys = new Set(crownPoints.map((point) => point.y.toFixed(2)));
    assert.ok(ys.size > 5, '断边应为高度不一的阶梯状残块');
    assert.equal(spandrels.userData.archProfile, 'semicircular');
  } finally {
    model.dispose();
  }
});

test('看台是向北保存较多的残阶：越向外越高，南段只余低排', () => {
  const model = load();
  try {
    const cavea = meshNamed(model, 'c09-fragmentary-cavea-and-east-seats');
    const seating = points(cavea);
    let minY = Infinity, maxY = -Infinity;
    let near = 0, nearCount = 0, far = 0, farCount = 0;
    let southHigh = 0, northHigh = 0;
    for (const point of seating) {
      if (point.y < minY) minY = point.y;
      if (point.y > maxY) maxY = point.y;
      const radius = Math.hypot(point.x, point.z);
      if (radius < 2.1) { near += point.y; nearCount++; }
      if (radius > 2.4) { far += point.y; farCount++; }
      if (point.y > .78) {
        if (point.z > 0) southHigh++;
        else northHigh++;
      }
    }
    assert.ok(maxY - minY > .5, `座阶总高差 ${(maxY - minY).toFixed(2)} 应超过 12 m`);
    assert.ok(far / farCount > near / nearCount + .2,
      '外圈座阶应高于内圈座阶（平均高度单调抬升）');
    assert.ok(northHigh > southHigh * 3,
      `高排看台应集中在北侧，南侧高排 ${southHigh} 对北侧 ${northHigh}`);
    assert.ok(bayBins(cavea).size > 70, '残存看台仍沿椭圆的大部分弧段分布');
  } finally {
    model.dispose();
  }
});

test('看台内侧以 10 处半圆券口的 vomitoria 打断座阶', () => {
  const model = load();
  try {
    const passages = meshNamed(model, 'c10-vomitoria-vaults');
    assert.equal(passages.userData.vomitoriaCount, 10);
    assert.equal(passages.userData.archProfile, 'semicircular');
    const box = bounds(passages);
    assert.ok(box.max.x > 1.9 && box.min.x < -1.9, '通道口应沿椭圆内圈对称分布');
    assert.ok(box.min.y > .2 && box.max.y < .5, 'vomitoria 券口位于看台内侧低处');
    assert.equal(bayBins(passages).size, 20, '每 8 个开间设一处门洞，门洞券口由两侧弧面组成');
    assert.ok(triangles(passages) > 0);
  } finally {
    model.dispose();
  }
});

test('南侧广场沿弧线立十二枚圆顶洞石界石（cippi）', () => {
  const model = load();
  try {
    const cippi = meshNamed(model, 'c01-travertine-cippi');
    assert.equal(cippi.userData.count, 12);
    assert.deepEqual(cippi.userData.arcDegrees, [16, 164]);
    const cippiPoints = points(cippi);
    const { footprintWidth, footprintDepth } = metreScale(model);
    for (const point of cippiPoints) {
      assert.ok(point.z > .8, '界石只在南侧广场');
      const outside = Math.hypot(point.x / (footprintWidth / 2), point.z / (footprintDepth / 2));
      assert.ok(outside > 1.002, '界石必须站在台基之外，不嵌入台阶');
    }
    const box = bounds(cippi);
    assert.ok(box.max.x > 3.8 && box.min.x < -3.8, '界石沿南侧弧线均匀展开');
    assert.ok(box.max.y < .13, '界石不应高过首层柱础');
    assert.equal(standardMaterial(cippi).roughness, .86, '界石应与立面同为洞石材质');
  } finally {
    model.dispose();
  }
});
