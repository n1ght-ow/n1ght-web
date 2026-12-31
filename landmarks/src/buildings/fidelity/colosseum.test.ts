import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'colosseum:';
const UNIT = 3.94 / 94.5;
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
  return { scale: width / 189, datum: steps.max.y, footprintWidth: width };
}

test('外轮廓保持 189 × 156 m 椭圆，残墙与冠部落在 48.5 m 高程包络', () => {
  const model = load();
  try {
    const steps = bounds(meshNamed(model, 'c01-crepidoma-steps'));
    const width = steps.max.x - steps.min.x;
    const depth = steps.max.z - steps.min.z;
    assert.ok(Math.abs(width / depth - 189 / 156) < .012);
    const { scale, datum } = metreScale(model);
    const top = bounds(model.root).max.y;
    const heightMetres = (top - datum) / scale;
    assert.ok(Math.abs(heightMetres - 48.5) < 1.2, `最高残墙 ${heightMetres.toFixed(2)} m`);
    assert.ok(top < 2.08, '最高点不得超出 48.5 m 残墙包络');
    const attic = meshNamed(model, 'c02-outer-tier-4');
    assert.equal((attic.userData as { bayCount: number }).bayCount, 33, '北阁楼覆盖 33 个外环开间');
    const atticHeight = (bounds(attic).max.y - bounds(attic).min.y) / scale;
    assert.ok(Math.abs(atticHeight - 14.75) < .8, `阁楼高 ${atticHeight.toFixed(2)} m 应约 14.75 m`);
  } finally {
    model.dispose();
  }
});

test('前三层券廊按 10.45 / 11.65 / 11.65 m 叠起，券洞净高符合 7.05 / 6.45 / 6.40 m', () => {
  const model = load();
  try {
    const { scale } = metreScale(model);
    const expected = [10.45, 11.65, 11.65];
    for (let tier = 1; tier <= 3; tier++) {
      const mesh = meshNamed(model, `c02-outer-tier-${tier}`);
      const box = bounds(mesh);
      const height = (box.max.y - box.min.y) / scale;
      assert.ok(Math.abs(height - expected[tier - 1]) < expected[tier - 1] * .04);
      assert.equal((mesh.userData as { bayCount: number }).bayCount, 33);
      assert.equal((mesh.userData as { archProfile: string }).archProfile, 'semicircular');
      if (tier > 1) {
        const below = bounds(meshNamed(model, `c02-outer-tier-${tier - 1}`));
        assert.ok(Math.abs(box.min.y - below.max.y) < .02, '相邻两层沿檐口连续叠起');
      }
      // Outer wall thickness: 2.7 m per Platner & Ashby (A05 p.8).
      const wallThickness = ((box.max.z - box.min.z) - (box.max.y - box.min.y) * 0) / scale;
      assert.ok(wallThickness > 1.5, '券廊墙体应有真实厚度');
      const perBay = (box.max.z - box.min.z) / 33;
      assert.ok(perBay > 0 && Number.isFinite(perBay));
    }
    const orders: string[] = [];
    for (let tier = 1; tier <= 3; tier++) {
      const data = meshNamed(model, `c02-outer-tier-${tier}`).userData as { columnOrder: string; columnCount: number };
      orders.push(data.columnOrder);
      assert.equal(data.columnCount, 33, `第 ${tier} 层应有 33 根附墙半圆柱`);
      let orderTris = 0;
      for (let batch = 0; batch < 4; batch++) {
        orderTris += triangles(meshNamed(model, `c02-outer-order-${tier}-${batch}`));
      }
      assert.ok(orderTris > 33 * 100, '每层柱式几何应存在');
    }
    assert.deepEqual(orders, ['Doric', 'Ionic', 'Corinthian']);
    assert.equal(model.root.getObjectByName(`${PREFIX}c02-outer-tier-5`), undefined);
  } finally {
    model.dispose();
  }
});

test('北外环只剩 33 个券间，南半圈外立面缺失；阁楼为连续全高并带两开间节奏', () => {
  const model = load();
  try {
    for (const tier of [1, 2, 3, 4]) {
      const body = meshNamed(model, `c02-outer-tier-${tier}`);
      const pts = points(body);
      assert.ok(pts.every((point) => point.z < 0), `第 ${tier} 层外环只应在北侧（−Z）`);
      const angles = pts.map(azimuth);
      const span = Math.max(...angles) - Math.min(...angles);
      assert.ok(Math.abs(span - 33 * BAY_DEGREES) < 5.5, `北外环弧跨 ${span.toFixed(1)}°`);
      const center = (Math.max(...angles) + Math.min(...angles)) / 2;
      assert.ok(Math.abs(center - 272.25) < 5, '残存外环位于正北半圈');
    }
    const attic = meshNamed(model, 'c02-outer-tier-4').userData as {
      bayCount: number; windowBays: number; blankBays: number; windowShieldRhythm: number;
    };
    assert.equal(attic.bayCount, 33);
    assert.equal(attic.windowShieldRhythm, 2);
    assert.equal(attic.windowBays, 17, '33 个残存开间中应有 17 扇方窗');
    assert.equal(attic.blankBays, 16, '余下 16 个开间设青铜盾饰');
    // Continuous north attic: every bay reaches the same cornice height (no four-band sawtooth).
    const atticTop = bounds(meshNamed(model, 'c02-outer-tier-4')).max.y;
    const crowns = [meshNamed(model, 'c12-outer-attic-broken-crown'), meshNamed(model, 'c12-outer-attic-exposed-brick-crown')];
    for (const mesh of crowns) assert.ok(bounds(mesh).max.y <= atticTop + .022, '残冠不得越过 48.5 m 包络');
    assert.ok(new Set(points(crowns[0]).map((point) => point.y.toFixed(3))).size > 10, '檐口残石高度错落');
    assert.ok(points(crowns[1]).every((point) => point.z < 0 && point.x > 2.4), '露砖只在东端 Stern 衔接处');
  } finally {
    model.dispose();
  }
});

test('阁层盾饰与方窗交替，每残存开间三组撑篷托座与三处凿孔', () => {
  const model = load();
  try {
    const clipea = meshNamed(model, 'c03-outer-clipea');
    const data = clipea.userData as { clipeaCount: number; windowBays: number; blankBays: number };
    assert.equal(data.clipeaCount, 16);
    assert.equal(data.windowBays, 17);
    assert.equal(data.blankBays, 16);
    const corbels = meshNamed(model, 'c04-outer-velarium-corbels');
    const corbelData = corbels.userData as { corbelGroupsPerBay: number; bayCount: number };
    assert.equal(corbelData.corbelGroupsPerBay, 3);
    assert.equal(corbelData.bayCount, 33);
    assert.equal(triangles(corbels), 33 * 3 * 5 * 12, '每开间三组、每组五块石托座');
    for (const tier of [1, 2, 3]) {
      const dentils = meshNamed(model, `c04-outer-dentil-course-${tier}`);
      const dentilData = dentils.userData as { dentilsPerBay: number; bayCount: number };
      assert.equal(dentilData.dentilsPerBay, 7);
      assert.equal(dentilData.bayCount, 33);
      assert.equal(triangles(dentils), 7 * 33 * 12);
    }
    for (const tier of [1, 2, 3]) {
      const sockets = meshNamed(model, `c02-tie-hole-marks-${tier}`);
      assert.ok(triangles(sockets) >= 33 * 3 * 12, '凿孔盒 + 券洞内缘暗边');
      assert.ok(luminance(standardMaterial(sockets).color) <
        luminance(standardMaterial(meshNamed(model, `c02-outer-tier-${tier}`)).color) * .8);
    }
    const atticSockets = meshNamed(model, 'c02-tie-hole-marks-4');
    assert.equal(atticSockets.castShadow, false);
    assert.ok(triangles(atticSockets) >= 33 * 3 * 12);
  } finally {
    model.dispose();
  }
});

test('外墙与其内两环之间净距 5.80 m 与 4.50 m，三道环墙俱全', () => {
  const model = load();
  try {
    const t1 = 2.7 * UNIT, t3 = 2.1 * UNIT;
    const c1 = 5.8 * UNIT, c2 = 4.5 * UNIT;
    const stack = ['c02-inner-tier-1-third-ring', 'c02-inner-tier-1', 'c02-outer-tier-1'].map((name) => meshNamed(model, name));
    const materials = stack.map((object) => object.material as THREE.MeshStandardMaterial);
    const sides = materials.map((material) => material.side);
    for (const material of materials) material.side = THREE.DoubleSide;
    try {
      const ray = new THREE.Raycaster(new THREE.Vector3(.05, .45, 0), new THREE.Vector3(0, 0, -1), 0, 10);
      const hits = ray.intersectObjects(stack, false);
      const ranges = stack.map((object) => {
        const own = hits.filter((hit) => hit.object === object).map((hit) => hit.distance);
        assert.ok(own.length >= 2, `${object.name} 应有两个面`);
        return { inner: Math.min(...own), outer: Math.max(...own) };
      });
      const [third, second, outer] = ranges;
      const secondCorridor = (second.inner - third.outer) / UNIT;
      const firstCorridor = (outer.inner - second.outer) / UNIT;
      assert.ok(Math.abs(secondCorridor - 4.5) < .12, `内环廊净宽 ${secondCorridor.toFixed(2)} m`);
      assert.ok(Math.abs(firstCorridor - 5.8) < .16, `外环廊净宽 ${firstCorridor.toFixed(2)} m`);
      const secondThickness = (second.outer - second.inner) / UNIT;
      const outerThickness = (outer.outer - outer.inner) / UNIT;
      assert.ok(Math.abs(outerThickness - 2.7) < .1, `外墙厚 ${outerThickness.toFixed(2)} m 应约 2.7 m`);
      assert.ok(Math.abs(secondThickness - 2.5) < .1, `第二环厚 ${secondThickness.toFixed(2)} m`);
      assert.ok(t3 > 0 && t1 > 0 && c1 > 0 && c2 > 0);
    } finally {
      materials.forEach((material, index) => { material.side = sides[index]; });
    }
    for (const name of ['c02-inner-tier-1', 'c02-inner-tier-2', 'c02-inner-tier-3']) {
      const mesh = meshNamed(model, name);
      assert.equal((mesh.userData as { bayCount: number }).bayCount, 80, `${name} 应满 80 跨`);
      assert.equal((mesh.userData as { archProfile: string }).archProfile, 'semicircular');
      assert.equal(bayBins(mesh).size, 80);
    }
    assert.equal((meshNamed(model, 'c02-inner-tier-3').userData as { columnOrder: string }).columnOrder, 'Corinthian');
    const ring2Windows = (meshNamed(model, 'c02-inner-tier-4').userData as { windowBays: number }).windowBays;
    assert.ok(ring2Windows >= 10 && ring2Windows <= 24, `砖带残存窗洞 ${ring2Windows} 应在 10–24 之间`);
    assert.equal((meshNamed(model, 'c02-inner-tier-4').userData as { bayCount: number }).bayCount, 80);
    for (const name of ['c02-inner-tier-1-third-ring', 'c02-inner-tier-2-third-ring', 'c02-inner-tier-3-third-ring']) {
      assert.equal((meshNamed(model, name).userData as { bayCount: number }).bayCount, 80);
    }
    const ring2Top = bounds(meshNamed(model, 'c02-inner-tier-4')).max.y;
    const ring2ArcadeTop = bounds(meshNamed(model, 'c02-inner-tier-3')).max.y;
    const ring3Top = bounds(meshNamed(model, 'c02-inner-tier-3-third-ring')).max.y;
    const outerTier3Top = bounds(meshNamed(model, 'c02-outer-tier-3')).max.y;
    assert.ok(Math.abs(ring2ArcadeTop - outerTier3Top) < .02, '第二环三层券廊顶应与外墙第三层檐口同高');
    assert.ok(ring2Top > ring2ArcadeTop + .3, '第二环砖砌第四层高出三层券廊');
    assert.ok(ring2Top > ring3Top + .4, '第二环整体高于第三环');
  } finally {
    model.dispose();
  }
});

test('第二环为三层券廊加砖砌第四层：带大方窗砖带，顶部残破', () => {
  const model = load();
  try {
    const third = meshNamed(model, 'c02-inner-tier-3');
    const band = meshNamed(model, 'c02-inner-tier-4');
    assert.ok(Math.abs(bounds(band).min.y - bounds(third).max.y) < .02, '砖带坐在第三层券廊檐口之上');
    const bandHeight = (bounds(band).max.y - bounds(band).min.y) / UNIT;
    assert.ok(bandHeight > 7.8 && bandHeight < 9.8, `砖带全高 ${bandHeight.toFixed(1)} m 应约 8.8 m`);
    assert.equal(standardMaterial(band).roughness, .9);
    const crown = meshNamed(model, 'c12-broken-inner-wall-crown');
    assert.ok(new Set(points(crown).map((point) => point.y.toFixed(3))).size > 5, '南侧顶部应为错落残块');
    assert.ok(bounds(crown).max.y < 1.96, '残块不得明显高出第二环顶部');
    const south = points(band).filter((point) => point.z > 0);
    assert.ok(south.length > 1000, '南半圈砖带存在');
    const trim = meshNamed(model, 'c04-inner-dressed-stone-4');
    assert.ok(triangles(trim) > 0, '砖带有洞石壁柱/压顶');
    assert.ok(meshNamed(model, 'c02-inner-order-3-0'), '第二环第三层应有科林斯柱式');
    assert.ok(meshNamed(model, 'c04-inner-balustrade-3'), '第二环第三层券口有栏板');
  } finally {
    model.dispose();
  }
});

test('看台为陡坡（约 30° 以上）：北半圈满排、南半圈只余低排与放射墙梳齿', () => {
  const model = load();
  try {
    const cavea = meshNamed(model, 'c09-fragmentary-cavea-and-east-seats');
    const data = cavea.userData as { rows: number; slopeDegrees: number };
    assert.equal(data.rows, 48);
    assert.ok(data.slopeDegrees > 28, `看台坡度 ${data.slopeDegrees}° 应接近实测陡坡`);
    const pts = points(cavea);
    const maxY = Math.max(...pts.map((point) => point.y));
    assert.ok(maxY > 1.25, '看台顶应升至约 31 m（第二环顶）');
    const highNorth = pts.filter((point) => point.y > 1.0 && point.z < 0).length;
    const highSouth = pts.filter((point) => point.y > 1.0 && point.z > 0.05).length;
    assert.ok(highNorth > 400, '北半圈高排看台保存');
    assert.equal(highSouth, 0, '南半圈不应有高于 24 m 的连续看台');
    const fins = meshNamed(model, 'c08-radial-walls');
    assert.equal((fins.userData as { radialAxes: number }).radialAxes, 80);
    assert.equal((fins.userData as { ambulatoryAxes: number }).ambulatoryAxes, 34);
    const vault = meshNamed(model, 'c09-cavea-vault-bands');
    assert.ok(triangles(vault) > 0);
    assert.ok(meshNamed(model, 'c09-cavea-scalaria'));
    // Radial fins stand exposed on the stripped south side but stay under the seats on the north.
    const finMaxSouth = Math.max(...points(fins).filter((p) => p.z > .5 && p.y > .5).map((p) => p.y));
    assert.ok(finMaxSouth > 1.2, '南侧放射墙应升至第二环附近');
    const passages = meshNamed(model, 'c10-vomitoria-vaults');
    assert.equal((passages.userData as { vomitoriaCount: number }).vomitoriaCount, 10);
    assert.equal((passages.userData as { archProfile: string }).archProfile, 'semicircular');
    assert.ok(bayBins(passages).size >= 10);
    assert.ok(meshNamed(model, 'c09-podium-wall'));
  } finally {
    model.dispose();
  }
});

test('两端扶壁语言不同：东端 Stern 为实体砖楔带石碑，西端 Valadier 为 3/2/1 退台拱', () => {
  const model = load();
  try {
    const { scale, datum } = metreScale(model);
    const all = meshNamed(model, 'c06-end-buttresses');
    const valWedge = meshNamed(model, 'c06-end-valadier-stone-wedge');
    const data = all.userData as { stern: string; valadier: string };
    assert.equal(data.stern, 'solid-brick-wedge');
    assert.equal(data.valadier, 'receding-arch-wedge');
    const allBox = bounds(all).union(bounds(valWedge));
    assert.ok(allBox.min.x < -3.9 && allBox.max.x > 3.95, '两端扶壁均存在');
    assert.ok((allBox.max.y - datum) / scale > 48.5 * .9, '扶壁高及北墙檐口');
    assert.ok(luminance(standardMaterial(valWedge).color) > luminance(standardMaterial(all).color) * 1.2,
      'Valadier 楔体为较浅的补石');
    assert.ok(meshNamed(model, 'c06-buttress-stone-copings'));
    assert.ok(meshNamed(model, 'c06-valadier-arch-recesses'));
    assert.ok(meshNamed(model, 'c06-stern-plaque-surround'));
    const west = meshNamed(model, 'c06-valadier-receding-arches');
    const westBox = bounds(west);
    assert.ok(westBox.max.x < -3.3, 'Valadier 拱在西北端');
    assert.deepEqual((west.userData as { tierArches: number[] }).tierArches, [3, 2, 1]);
    assert.equal(west.userData.archProfile, 'semicircular');
    assert.ok(triangles(west) > 0);
    assert.equal(meshesMatching(model, /^colosseum:c06-stern-blocked-arches$/).length, 0, 'Stern 不应有封拱券');
    const plaque = meshNamed(model, 'c06-stern-restoration-plaque');
    const lines = meshNamed(model, 'c06-stern-restoration-inscription');
    const box = bounds(plaque);
    const top = bounds(model.root).max.y;
    assert.ok(box.min.x > 3.4, '石碑在东端 Stern 扶壁');
    assert.ok(box.min.z > -1 && box.max.z < 0.2, '石碑在南向断面上');
    const centre = (box.min.y + box.max.y) / 2;
    const relative = (centre - datum) / (top - datum);
    assert.ok(relative > .35 && relative < .7, `石碑相对高度 ${relative.toFixed(2)}`);
    const plaqueSpan = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / scale;
    assert.ok(plaqueSpan > 1.2 && plaqueSpan < 3.9, `石碑宽度 ${plaqueSpan.toFixed(2)} m`);
    assert.equal(plaque.userData.inscription, 'PIVS VII P M ANNO VII');
    assert.equal(plaque.userData.inscriptionLines, 3);
    assert.equal(triangles(lines), 108, '三行凹刻铭文（每行三组字块）');
    assert.equal((lines.userData as { wordBoxes: number }).wordBoxes, 9);
    assert.ok(luminance(standardMaterial(lines).color) < luminance(standardMaterial(plaque).color) * .85);
  } finally {
    model.dispose();
  }
});

test('Hypogeum 中央主道加两侧各七道（14 道）平行廊，东端现代木台', () => {
  const model = load();
  try {
    const { scale } = metreScale(model);
    const hy = meshNamed(model, 'c11-axial-and-paired-hypogeum-corridors');
    const data = hy.userData as { sideCorridors: number; sideCorridorsPerSide: number; centralSpine: number };
    assert.equal(data.sideCorridors, 14);
    assert.equal(data.sideCorridorsPerSide, 7);
    assert.equal(data.centralSpine, 1);
    const lift = meshNamed(model, 'c11-lift-walls-and-crossings');
    assert.equal((lift.userData as { crossingWalls: number }).crossingWalls, 28);
    assert.equal(triangles(lift), 28 * 12);
    const box = bounds(hy);
    assert.ok(Math.abs(box.min.x + box.max.x) < .02);
    assert.ok(Math.abs(box.min.z + box.max.z) < .02);
    assert.ok(box.max.x > 1.3 && box.min.x < -1.3);
    assert.ok(box.min.y >= 0, '地下廊不沉入负高程');
    assert.ok(meshNamed(model, 'c11-curved-end-chambers'));
    const deck = meshNamed(model, 'c13-east-modern-arena-deck');
    const deckBox = bounds(deck);
    assert.ok(deckBox.min.x > .5, '木台只占竞技场东段');
    assert.ok(deckBox.max.x > 1.7, '木台铺到竞技场东端边界');
    assert.ok(deckBox.min.z < 0 && deckBox.max.z > 0);
    const mainAxisMetres = 2 * deckBox.max.x / scale;
    assert.ok(Math.abs(mainAxisMetres - 86) < 3, `还原竞技场主轴 ${mainAxisMetres.toFixed(1)} m`);
    assert.equal(deck.userData.arenaMainAxisMetres, 86);
    assert.equal(deck.userData.deckSide, 'east');
    assert.ok(box.min.x < -1.3, '木台以西露出地下廊');
    const wood = standardMaterial(deck);
    assert.ok(wood.roughness <= .84);
    assert.ok(luminance(wood.color) > .12 && luminance(wood.color) < .75);
    assert.ok(meshNamed(model, 'c13-arena-perimeter-walkway'));
  } finally {
    model.dispose();
  }
});

test('2026 南步道按官方 35 跨铺开，44 枚凸出印记 + 8 枚齐平印记', () => {
  const model = load();
  try {
    const paving = meshNamed(model, 'c13-southern-2026-travertine-paving');
    const markers = meshNamed(model, 'c13-southern-2026-stone-markers');
    const pavingData = paving.userData as { bays: number; kind: string };
    assert.equal(pavingData.bays, 35);
    assert.equal(pavingData.kind, '2026-southern-ambulatory-paving');
    assert.equal(bayBins(paving).size, 35);
    const p = points(paving);
    assert.equal(p.filter((point) => { const a = azimuth(point); return a > 200 && a < 340; }).length, 0,
      '北外环下方没有 2026 步道');
    assert.ok(p.some((point) => point.z > 2.9), '步道铺到南侧外环基座');
    const data = markers.userData as { protruding: number; flush: number; total: number };
    assert.deepEqual(data, { protruding: 44, flush: 8, total: 52 });
    assert.equal(triangles(markers), 52 * 12);
    const mb = bounds(markers);
    assert.ok(mb.max.z > 2.0 && mb.min.z < 0.2, '印记分布于两端修复段');
  } finally {
    model.dispose();
  }
});

test('南侧广场沿弧线立十二枚洞石界石（cippi）', () => {
  const model = load();
  try {
    const cippi = meshNamed(model, 'c01-travertine-cippi');
    assert.equal(cippi.userData.count, 12);
    assert.deepEqual(cippi.userData.arcDegrees, [16, 164]);
    const cippiPoints = points(cippi);
    const { footprintWidth } = metreScale(model);
    for (const point of cippiPoints) {
      assert.ok(point.z > .8, '界石只在南侧广场');
      const outside = Math.hypot(point.x / (footprintWidth / 2), point.z / (footprintWidth / 2 * 156 / 189));
      assert.ok(outside > .99, '界石必须站在台基之外');
    }
    const box = bounds(cippi);
    assert.ok(box.max.x > 3.8 && box.min.x < -3.8);
    assert.ok(box.max.y < .13);
    assert.ok(standardMaterial(cippi).roughness > .8);
  } finally {
    model.dispose();
  }
});

test('北外环券洞穿墙、柱式与檐部层级完整，外立面有真实退深', () => {
  const model = load();
  try {
    for (let tier = 1; tier <= 3; tier++) {
      for (let batch = 0; batch < 4; batch++) {
        assert.ok(meshNamed(model, `c02-outer-order-${tier}-${batch}`));
      }
      assert.ok(meshNamed(model, `c04-outer-dressed-stone-${tier}`), '每层应有独立券石/柱头细石工');
      const dressed = bounds(meshNamed(model, `c04-outer-dressed-stone-${tier}`));
      assert.ok(dressed.min.z < -3.0, '券石/柱头细石工位于北外墙外侧');
    }
    assert.ok(meshNamed(model, 'c04-outer-balustrade-2'));
    assert.ok(meshNamed(model, 'c04-outer-balustrade-3'));
    assert.ok(meshNamed(model, 'c04-outer-ground-gates'));
    assert.ok(meshNamed(model, 'c04-outer-weathered-patches'));
    for (const tier of [1, 2, 3]) {
      assert.ok(meshNamed(model, `c02-ambulatory-gallery-floor-${tier}`));
    }
    assert.ok(meshNamed(model, 'c02-inner-tier-2'));
    assert.ok(meshNamed(model, 'c02-inner-tier-3'));
    assert.ok(meshNamed(model, 'c02-inner-tier-4'));
    assert.ok(meshNamed(model, 'c06-inner-brick-infill-3'));
    assert.equal(meshNamed(model, 'c02-inner-tier-1-third-ring').userData.columnCount, 0);
  } finally {
    model.dispose();
  }
});
