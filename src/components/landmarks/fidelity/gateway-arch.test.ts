import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';
import { GATEWAY_ARCH_FACTS } from '../gatewayArch';

/**
 * 圣路易斯大拱门现实细节测试（2026-12-18 现实建筑细节专项）
 *
 * 依据：
 * - NPS Gateway Arch Fact Sheet（2025-08-22）：630 ft × 630 ft、54 ft → 17 ft 等边三角截面、
 *   142 sections、1/4 in 304 不锈钢 #3、东西各 16 扇 7 × 27 in 观景窗、
 *   6 根 1/2 × 20 in 避雷针 + 1 盏航空障碍灯、每车 8 个 5 ft 胶囊舱。
 * - Getty Conservation Institute, Gateway Arch Conservation Management Plan（2018）：
 *   外皮不锈钢板约 60 in × 144 in，横纵连续焊缝。
 * - NPS Cultural Landscape Report（2010）：南北水池各约 65 × 220 ft，位于拱门西侧；
 *   南北拱脚入口坡道与台阶；NPS “Rise to the West”：东侧大河阶约 65 级、外缘各一道扶手、两翼坡道。
 * - 仓库实景照片：artifacts/landmarks/local/us-monuments/ref/arch-front.jpg。
 */

const PREFIX = 'gateway-arch:';
const UNIT = 0.04; // 192 m -> 7.68 u
const toMetres = (world: number) => world / UNIT;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('gateway-arch');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object, `缺少拱门构件 ${suffix}`);
  assert.ok(object instanceof THREE.Mesh, `${suffix} 应为 Mesh`);
  return object;
}

function verticesOf(mesh: THREE.Mesh): THREE.Vector3[] {
  const pos = mesh.geometry.getAttribute('position');
  const list: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i += 1) {
    list.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
  }
  return list;
}

function uniquePoints(points: THREE.Vector3[], epsilon = 1e-5): THREE.Vector3[] {
  const unique: THREE.Vector3[] = [];
  for (const point of points) {
    if (!unique.some((other) => other.distanceTo(point) < epsilon)) unique.push(point);
  }
  return unique;
}

function trianglesOf(mesh: THREE.Mesh): number {
  const index = mesh.geometry.index;
  return index ? index.count / 3 : mesh.geometry.getAttribute('position').count / 3;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function standardMaterial(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material = mesh.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial, `${mesh.name} 应为标准 PBR 材质`);
  return material;
}

function luminance(color: THREE.Color): number {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

function triangleCentroids(mesh: THREE.Mesh): Array<{ centroid: THREE.Vector3; normal: THREE.Vector3 }> {
  const points = verticesOf(mesh);
  const index = mesh.geometry.index;
  const result: Array<{ centroid: THREE.Vector3; normal: THREE.Vector3 }> = [];
  if (!index) return result;
  for (let i = 0; i < index.count; i += 3) {
    const a = points[index.getX(i)];
    const b = points[index.getX(i + 1)];
    const c = points[index.getX(i + 2)];
    result.push({
      centroid: a.clone().add(b).add(c).multiplyScalar(1 / 3),
      normal: b.clone().sub(a).cross(c.clone().sub(a)),
    });
  }
  return result;
}

test('外轮廓：三片主壳拼成高跨同为 192 m 的 1:1 加权悬链线', () => {
  withModel((model) => {
    const south = part(model, 'c02-south-catenary-leg');
    const north = part(model, 'c03-north-catenary-leg');
    const crown = part(model, 'c04-apex-keystone-crown');
    const box = new THREE.Box3();
    for (const mesh of [south, north, crown]) box.union(bounds(mesh));
    const size = box.getSize(new THREE.Vector3());

    assert.ok(Math.abs(toMetres(size.x) - 192) < 0.6, `外跨应约 192 m，实得 ${toMetres(size.x).toFixed(2)} m`);
    assert.ok(Math.abs(toMetres(size.y) - 192) < 0.6, `最高点应约 192 m，实得 ${toMetres(size.y).toFixed(2)} m`);
    assert.ok(Math.abs(size.x - size.y) < 0.05, '最高点与外跨必须保持 1:1');
    assert.ok(Math.abs(box.min.y) < 0.005, '拱脚应落在 y=0 的地面');

    // 三片壳在 X 上连续覆盖，中间没有缺段
    assert.ok(bounds(south).max.x >= bounds(crown).min.x, '南腿与拱顶之间不能有断缝');
    assert.ok(bounds(crown).max.x >= bounds(north).min.x, '拱顶与北腿之间不能有断缝');
  });
});

test('等边三角截面：底边 54 ft（16.46 m）渐收至顶端 17 ft（5.18 m），三角高比为 √3/2', () => {
  withModel((model) => {
    const south = verticesOf(part(model, 'c02-south-catenary-leg'));
    const base = uniquePoints(south.filter((v) => v.y <= 0.0006));
    assert.equal(base.length, 3, '拱脚地面截断后应只剩一个三角形');
    const sides = [
      base[0].distanceTo(base[1]),
      base[1].distanceTo(base[2]),
      base[2].distanceTo(base[0]),
    ].map(toMetres);
    // NPS 的 54 ft 是垂直拱轴的断面边长；地面水平切口把两条斜边裁掉约 0.8%。
    assert.ok(Math.abs(Math.max(...sides) - 16.46) < 0.08, `底部外平边应约 16.46 m，实得 ${sides.map((s) => s.toFixed(2))}`);
    assert.ok(Math.max(...sides) - Math.min(...sides) < 0.15, '底部截面应接近等边三角形（水平切口误差 < 1%）');

    // 取离地面最近、未被端盖钳制的断面，验证横截面本身严格等边。
    const firstRing = uniquePoints(south.filter((v) => v.y > 0.0006 && v.y < 0.5));
    assert.equal(firstRing.length, 3, '拱脚上方第一个完整截面应有 3 个顶点');
    const ringSides = [
      firstRing[0].distanceTo(firstRing[1]),
      firstRing[1].distanceTo(firstRing[2]),
      firstRing[2].distanceTo(firstRing[0]),
    ].map(toMetres);
    assert.ok(Math.max(...ringSides) - Math.min(...ringSides) < 0.02, '未受地面切口影响的三角截面必须严格等边');
    assert.ok(Math.max(...ringSides) < Math.max(...sides), '断面必须从底部 54 ft 向上收窄');

    const crownPoints = verticesOf(part(model, 'c04-apex-keystone-crown'));
    const apex = uniquePoints(crownPoints.filter((v) => Math.abs(v.x) < 1e-4));
    assert.equal(apex.length, 3, '拱顶正中应能取到唯一的三角截面');
    const topWidth = Math.max(...apex.map((v) => v.z)) - Math.min(...apex.map((v) => v.z));
    assert.ok(Math.abs(toMetres(topWidth) - 5.18) < 0.08, `顶部边长应约 5.18 m，实得 ${toMetres(topWidth).toFixed(2)}`);
    const topY = Math.max(...apex.map((v) => v.y));
    const innerY = Math.min(...apex.map((v) => v.y));
    assert.ok(
      Math.abs((topY - innerY) / topWidth - Math.sqrt(3) / 2) < 0.01,
      '截面三边等长时，平背到内脊的高度必须为边长的 √3/2',
    );
  });
});

test('NPS 加权悬链线：顶端三角形心高约 625.0925 ft（190.53 m），在 192 m 总高之下', () => {
  withModel((model) => {
    const crown = part(model, 'c04-apex-keystone-crown');
    const apex = uniquePoints(verticesOf(crown).filter((v) => Math.abs(v.x) < 1e-4));
    const centroid = apex
      .reduce((sum, v) => sum.add(v), new THREE.Vector3())
      .multiplyScalar(1 / apex.length);
    const centroidM = toMetres(centroid.y);
    const expected = 625.0925 * 0.3048;
    assert.ok(
      Math.abs(centroidM - expected) < 0.06,
      `中心线顶端高应等于 NPS fc=625.0925 ft，实得 ${centroidM.toFixed(2)} m`,
    );
    const topM = toMetres(Math.max(...apex.map((v) => v.y)));
    assert.ok(Math.abs(topM - 192) < 0.06);
    // 顶端外平背到形心的距离 = h/3 = √3 / 6 × 边长（5.18 m）
    assert.ok(Math.abs((topM - centroidM) - (Math.sqrt(3) / 6) * 5.18) < 0.02);
  });
});

test('142 个预制节段与 141 道环向节段接缝：数量可由壳三角面直接还原', () => {
  withModel((model) => {
    const shells = [
      part(model, 'c02-south-catenary-leg'),
      part(model, 'c04-apex-keystone-crown'),
      part(model, 'c03-north-catenary-leg'),
    ];
    const triangles = shells.reduce((sum, mesh) => sum + trianglesOf(mesh), 0);
    // 每个节段在 3 个面上各有 2 个三角；3 片壳的 6 个端盖各 1 个三角。
    const sectionCount = (triangles - 6) / 6;
    assert.equal(sectionCount, 142, 'NPS：外皮由 142 个预制三角节段组成');
    assert.equal(GATEWAY_ARCH_FACTS.sectionCount, 142);

    const seams = part(model, 'c05-stainless-panel-seams');
    assert.equal(seams.userData.sectionJointCount, 141);
    assert.equal(seams.userData.faces, 3);
    assert.equal(trianglesOf(seams), 141 * 3 * 2, '141 道节段接缝在 3 个面上各一条窄带');
  });
});

test('304 不锈钢 #3 拉丝外皮：浅银灰金属、哑光粗糙度，不是镜面或白漆', () => {
  withModel((model) => {
    const leg = part(model, 'c02-south-catenary-leg');
    const material = standardMaterial(leg);
    assert.equal(material.userData.pbrSurface, 'brushedMetal');
    assert.ok(material.metalness >= 0.8 && material.metalness <= 0.95, `金属度应高，实得 ${material.metalness}`);
    assert.ok(material.roughness >= 0.3 && material.roughness <= 0.5, `#3 拉丝应是哑光，实得粗糙度 ${material.roughness}`);
    assert.ok(luminance(material.color) > 0.6, '304 不锈钢底色应是浅银灰');
    assert.ok(material.color.b >= material.color.r, '不锈钢应是中性偏冷的银灰而非暖白');
  });
});

test('60 in × 144 in 不锈钢板格：三面纵横焊缝、底部每面 10 道、向拱顶逐条收束', () => {
  withModel((model) => {
    const welds = part(model, 'c05-stainless-plate-welds');
    const data = welds.userData;
    assert.ok(Math.abs(data.plateWidthM - 1.524) < 0.002, '板宽约 60 in（1.524 m）');
    assert.ok(Math.abs(data.plateLengthM - 3.6576) < 0.002, '板长约 144 in（3.658 m）');
    assert.equal(data.faceCount, 3);
    assert.equal(data.baseSeamsPerFace, 10, '16.46 m 底边按 60 in 板宽约为 10 道纵缝');
    assert.equal(data.longitudinalRuns, 51, '3 面 × 17 条纵缝段：1–3 道通到拱顶，4–10 道在拱顶前终止');
    assert.ok(data.longitudinalSegmentStrips > 1000, '板缝必须真正沿 142 个节段放样，而不是几条示意线');
    assert.equal(trianglesOf(welds), data.longitudinalSegmentStrips * 2);

    // 几何验证：拱脚 y≈0 处正好是 2 腿 × 3 面 × 10 道 × 2 边 = 120 个纵缝顶点。
    const baseSeamPoints = uniquePoints(verticesOf(welds).filter((v) => v.y < 0.001));
    assert.equal(baseSeamPoints.length, 120, '底部板缝的几何数量应与 10 道/面一致');
  });
});

test('观景窗：东西两面各 16 扇、共 32 扇 7 × 27 in 观景窗，全部嵌在 192 m 顶峰之下', () => {
  withModel((model) => {
    const windows = part(model, 'c06-apex-observation-windows');
    const data = windows.userData;
    assert.equal(data.paneCount, 32);
    assert.equal(data.panesPerSide, 16);
    assert.equal(data.sideCount, 2);
    assert.ok(Math.abs(data.paneWidthM - 0.6858) < 0.002, 'NPS：窗宽 27 in ≈ 0.686 m');
    assert.ok(Math.abs(data.paneHeightM - 0.1778) < 0.002, 'NPS：窗高 7 in ≈ 0.178 m');
    assert.equal(trianglesOf(windows), 32 * 12, '32 扇独立窗扇');

    let positiveZ = 0;
    let negativeZ = 0;
    for (const { centroid } of triangleCentroids(windows)) {
      if (centroid.z > 0) positiveZ += 1;
      else negativeZ += 1;
    }
    assert.equal(positiveZ / 12, 16, '东（+Z）一面必须有 16 扇');
    assert.equal(negativeZ / 12, 16, '西（−Z）一面必须有 16 扇');

    const box = bounds(windows);
    assert.ok(box.max.y < bounds(part(model, 'c04-apex-keystone-crown')).max.y - 0.04);
    assert.ok(toMetres(box.max.x - box.min.x) > 16 && toMetres(box.max.x - box.min.x) < 19.8);
  });
});

test('观景窗的不锈钢窗框：浅色金属细框包住玻璃，已替换原来的深色铁框', () => {
  withModel((model) => {
    const frames = part(model, 'c06-observation-window-frames');
    const windows = part(model, 'c06-apex-observation-windows');
    const material = standardMaterial(frames);
    assert.equal(frames.userData.frameCount, 32);
    assert.ok(luminance(material.color) > 0.45, '窗框应为浅色不锈钢');
    assert.ok(material.metalness > 0.7);
    assert.ok(material.roughness < 0.4);
    assert.equal(trianglesOf(frames), 32 * 12);

    const frameBox = bounds(frames);
    const glassBox = bounds(windows);
    assert.ok(frameBox.min.x < glassBox.min.x && frameBox.max.x > glassBox.max.x, '框比玻璃宽');
    assert.ok(frameBox.min.y < glassBox.min.y && frameBox.max.y > glassBox.max.y, '框比玻璃高');
  });
});

test('拱顶接闪：6 根 1/2 in × 20 in 避雷针直接接地到基岩 + 仅 1 盏航空障碍灯', () => {
  withModel((model) => {
    const rods = part(model, 'c07-apex-lightning-rods');
    const data = rods.userData;
    assert.equal(data.rodCount, 6);
    assert.equal(data.rodDiameterIn, 0.5);
    assert.equal(data.groundedToBedrock, true);
    assert.ok(Math.abs(data.rodHeightM - 0.508) < 0.002, '避雷针 20 in（0.508 m）');
    assert.equal(trianglesOf(rods), 6 * 24, '应按 6 根针逐根建模');
    const rodBox = bounds(rods);
    assert.ok(rodBox.max.y > bounds(part(model, 'c04-apex-keystone-crown')).max.y + 0.018);
    assert.ok(Math.abs(toMetres(rodBox.max.y) - (192.02 + 0.508)) < 0.35);

    // 旧的双红色航标球（c07-apex-aviation-beacons）已删除，只保留 NPS 记载的 1 盏航空障碍灯。
    assert.ok(model.root.getObjectByName(PREFIX + 'c07-apex-aviation-beacons') === undefined, '旧的双红色航标球应保持移除');
    const light = part(model, 'c07-aircraft-obstruction-light');
    assert.equal(light.userData.lightCount, 1);
    const lightMat = standardMaterial(light);
    assert.ok(lightMat.color.r > lightMat.color.g * 2, '航空障碍灯应为红色');
    assert.ok(bounds(light).max.y > rodBox.max.y - 0.001, '航标灯安装在拱顶最高处');
  });
});

test('两片 65 × 220 ft 水池回到拱门西侧，以曲线混凝土池岸完整收边并收在公园边界内', () => {
  withModel((model) => {
    const ponds = part(model, 'c01-reflecting-ponds');
    const data = ponds.userData;
    assert.equal(data.pondCount, 2);
    assert.equal(data.side, 'west-of-arch');
    assert.ok(data.pondLengthM / data.pondWidthM > 3.1, '220 ft × 65 ft 的长宽比约 3.38');
    assert.ok(data.officialPondLengthM / data.officialPondWidthM > 3.2);
    assert.ok(data.pondLengthM > 60 && data.pondLengthM < 68, '模型池长应尽量接近 220 ft（67 m）');

    const vertices = verticesOf(ponds);
    const west = new THREE.Box3().setFromPoints(vertices.filter((v) => v.x > 0));
    const east = new THREE.Box3().setFromPoints(vertices.filter((v) => v.x < 0));
    const westCenter = west.getCenter(new THREE.Vector3());
    const eastCenter = east.getCenter(new THREE.Vector3());
    assert.ok(westCenter.z < -0.4 && eastCenter.z < -0.4, '两片水池应在拱门西侧（−Z），不再漂到河东侧');
    assert.ok(Math.abs(westCenter.z - eastCenter.z) < 0.02, '南北两片水池应镜像对称');
    assert.ok(Math.abs(west.max.x + east.min.x) < 0.02 && Math.abs(west.min.x + east.max.x) < 0.02, '两片水池左右对称');
    assert.ok(west.max.x < 5.25 && east.min.x > -5.25);
    assert.ok(west.min.z > -2.05 && east.min.z > -2.05, '水面与池岸不能越出公园边界');

    const coping = part(model, 'c01-pond-coping');
    assert.equal(coping.userData.ringCount, 2);
    assert.ok(bounds(coping).max.y > bounds(ponds).max.y, '池岸压顶应高于水面');
  });
});

test('东侧约 65 级大河阶：外缘两侧各有扶手，两翼各一条坡道', () => {
  withModel((model) => {
    const stairs = part(model, 'c01-east-grand-staircase');
    assert.equal(stairs.userData.stepCount, 65);
    assert.equal(trianglesOf(stairs), 65 * 12);
    const stairBox = bounds(stairs);
    assert.ok(stairBox.max.y > 0.09 && stairBox.max.y <= 0.1);
    assert.ok(stairBox.max.z > 1.5, '河阶应沿 +Z（东）向河边下行');
    assert.ok(stairBox.min.y >= -1e-6);
    assert.ok(Math.abs(stairBox.min.x + stairBox.max.x) < 0.01, '大河阶应沿中轴对称');

    const rails = part(model, 'c01-grand-staircase-handrails');
    assert.equal(rails.userData.railCount, 2);
    assert.equal(rails.userData.postsPerRail, 5);
    const railBox = bounds(rails);
    assert.ok(railBox.min.x < stairBox.min.x && railBox.max.x > stairBox.max.x, '两道扶手必须位于阶梯外缘之外');
    assert.ok(railBox.max.y > stairBox.max.y, '扶手必须高出踏面');

    const ramps = part(model, 'c01-east-grand-staircase-ramps');
    assert.equal(ramps.userData.rampCount, 2);
    const rampBox = bounds(ramps);
    assert.ok(rampBox.min.x < stairBox.min.x && rampBox.max.x > stairBox.max.x, '两条坡道分列阶梯两侧');
    assert.ok(Math.abs(rampBox.getCenter(new THREE.Vector3()).x) < 0.01);
  });
});

test('2018 西入口：半圆形下沉庭院、20 扇弧形玻璃 + 21 根竖梃、弧形薄雨棚与石凳', () => {
  withModel((model) => {
    const glazing = part(model, 'c01-west-museum-entrance-glazing');
    assert.equal(glazing.userData.bayCount, 20);
    assert.equal(glazing.userData.sunken, true);
    assert.equal(trianglesOf(glazing), 20 * 12);
    const glassSize = bounds(glazing).getSize(new THREE.Vector3());
    assert.ok(Math.abs(toMetres(glassSize.x) / toMetres(glassSize.z) - 2) < 0.08, '半圆平面：弦宽:半径 ≈ 2:1');

    const mullions = part(model, 'c01-west-museum-entrance-mullions');
    assert.equal(mullions.userData.mullionCount, 21);
    assert.equal(trianglesOf(mullions), 21 * 12);

    const court = part(model, 'c01-west-entry-sunken-court-floor');
    assert.equal(court.userData.sunkenCourt, true);
    assert.ok(bounds(court).max.y < 0.03, '下沉庭院地面应低于 0.10 的广场铺面');
    const courtSteps = part(model, 'c01-west-entry-sunken-court-steps');
    assert.equal(courtSteps.userData.stepCount, 3, '下沉庭院以 3 级弧阶从广场降至入口');
    assert.ok(bounds(courtSteps).max.y < 0.1);

    assert.equal(part(model, 'c01-west-entry-canopy').userData.canopyCount, 1);
    assert.equal(part(model, 'c01-west-entry-curved-benches').userData.benchCount, 2);
  });
});

test('南北拱脚内各一处下沉入口：绕拱脚两翼花岗岩坡道、两侧座墙与棕色栏杆，暗色门洞通地下访客中心', () => {
  withModel((model) => {
    assert.ok(model.root.getObjectByName(PREFIX + 'c01-leg-entrance-steps') === undefined, '旧的 5 级直线下沉槽应移除');
    const ramps = part(model, 'c01-leg-entrance-ramps');
    assert.equal(ramps.userData.entranceCount, 2);
    assert.equal(ramps.userData.rampsPerEntrance, 2);
    const rampsBox = bounds(ramps);
    assert.ok(rampsBox.min.x < -2.3 && rampsBox.max.x > 2.3, '两处入口坡道分列南北拱腿内侧');
    assert.ok(Math.abs(rampsBox.min.x + rampsBox.max.x) < 0.01);
    assert.ok(rampsBox.max.y <= 0.1001 && rampsBox.min.y >= -1e-6, '坡道高口接广场、低口落在地面');
    const seats = part(model, 'c01-leg-entrance-seatwall-steps');
    assert.equal(seats.userData.entranceCount, 2);
    assert.ok(bounds(seats).max.y <= 0.1001, '阶梯坐墙不超过广场铺面');
    assert.equal(standardMaterial(ramps).userData.pbrSurface, 'masonry');
    assert.ok(standardMaterial(ramps) !== standardMaterial(seats), '两腿入口花岗岩坡道必须不同于坐墙混凝土材质');
    assert.ok(standardMaterial(ramps).color.b > standardMaterial(ramps).color.r, '坡道应为参考照的冷灰色花岗岩');
    const walls = part(model, 'c01-leg-entrance-retaining-walls');
    assert.equal(walls.userData.wallRuns, 8, '斜墙沿每腿两翼两侧设置');
    const rails = part(model, 'c01-leg-entrance-handrails');
    assert.equal(rails.userData.railCount, 8);
    assert.equal(rails.userData.railsPerEntrance, 4);
    assert.equal(rails.userData.entranceCount, 2);
    assert.equal(standardMaterial(rails).userData.pbrSurface, 'wroughtIron');
    const portals = part(model, 'c01-leg-entrance-portals');
    assert.equal(portals.userData.portalCount, 2);
    assert.ok(bounds(portals).max.y < 0.11, '门洞仍在下沉入口内');
    assert.ok(standardMaterial(portals).color.r < 0.2, '门洞应为暗色');
  });
});

test('底部观景舱：每腿 8 个 5 ft 胶囊舱，两处门洞内共 16 个舱头', () => {
  withModel((model) => {
    const capsules = part(model, 'c09-tram-capsule-berths');
    const data = capsules.userData;
    assert.equal(data.tramCount, 2);
    assert.equal(data.capsulesPerTram, 8);
    assert.ok(Math.abs(data.capsuleDiameterM - 1.524) < 0.002, 'NPS：胶囊舱内径 5 ft（1.5 m）');

    let positive = 0;
    let negative = 0;
    for (const { centroid } of triangleCentroids(capsules)) {
      if (centroid.x > 0) positive += 1;
      else negative += 1;
    }
    // SphereGeometry(0.017, 10, 7) 每颗 120 个三角 → 每侧 8 颗。
    assert.equal(positive / 120, 8);
    assert.equal(negative / 120, 8);
    assert.equal(trianglesOf(capsules), 16 * 120);
    assert.ok(bounds(capsules).max.y < 0.1, '舱头藏在南北拱脚门洞内');
  });
});

test('拱脚落地：薄花岗岩护脚贴地收口，已移除悬空深色钢箍和黑箱', () => {
  withModel((model) => {
    const footings = part(model, 'c05-triangular-leg-footing-collars');
    assert.equal(footings.userData.legFootings, 2);
    const material = standardMaterial(footings);
    assert.ok(luminance(material.color) > 0.4, '护脚应为浅色花岗岩/混凝土，而不是深色钢');
    const box = bounds(footings);
    assert.ok(box.min.y >= -1e-4, '护脚不能沉到地面以下');
    assert.ok(box.max.y < 0.05, '旧模型 0.27 u 高的深色钢箍应缩为贴地薄护脚');
    assert.ok(Math.abs(box.max.x - box.min.x) > 7.5, '两腿护脚覆盖整个 192 m 底跨');
  });
});

test('壳体绕序朝外：拱顶外表面法线朝上、拱脚端盖朝下，不再里外翻转', () => {
  withModel((model) => {
    const crown = part(model, 'c04-apex-keystone-crown');
    const topNormals = triangleCentroids(crown).filter(({ centroid }) => centroid.y > 7.67);
    assert.ok(topNormals.length > 0);
    assert.ok(topNormals.every(({ normal }) => normal.y > 0), '拱顶外表面（extrados）的法线必须朝上');
    assert.ok(topNormals.every(({ normal }) => normal.length() > 1e-8));

    const south = part(model, 'c02-south-catenary-leg');
    const bottomTriangles = triangleCentroids(south).filter(
      ({ centroid, normal }) => centroid.y < 1e-4 && normal.length() > 0,
    );
    assert.equal(bottomTriangles.length, 1, '拱脚端盖应只有一个三角面');
    assert.ok(bottomTriangles[0].normal.y < 0, '拱脚地面端盖的法线应朝下（朝外）');
  });
});
