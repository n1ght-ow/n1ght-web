import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import { LANDMARKS } from '../../../data/landmarks';

/**
 * 八达岭长城北七楼至北八楼（badaling-great-wall）现实细节专项测试。
 *
 * 现实依据：
 * - 北京市政府「八达岭长城景观」官方实景（source.url）：灰砖垛口、沿脊线曲折的城墙、山脊植被。
 * - Wikimedia Commons 2019 年《八达岭长城北八楼.jpg》（Sprt98，CC BY-SA 3.0；本地审计目录）：
 *   近景可见垛口四角星孔、垛口下一排小方射孔、叠涩齿状砖檐、三座大盲拱、箭窗双层砖券。
 * - Wikimedia Commons《Beibalou lookout …》（Daniel Case，CC BY-SA 3.0）：楼下大面积暖色花岗岩崖体、
 *   六箭窗外立面、陡升城墙与敌楼紧接山脊。
 * - 八达岭长城志书通行记载（八达岭特区/百度百科/中国教育网转载）：城墙 6—9 m 高，底宽 6.5—7.5 m、
 *   顶宽 4.5—5.8 m，收分梯形；外侧垛墙 1.7—2 m、垛口距约 1 m，内侧宇墙约 1 m；垛口上部瞭望孔、
 *   下部射孔；墙顶石阶；墙根水槽经宇墙出水孔引至 1 m 多长石槽吐水嘴。
 * - 八达岭长城志书：北八楼「楼内两层，有梯可上。一层迎敌面有 6 个箭窗，其数目之多居敌楼之首」，
 *   海拔 888 m，为北段最高敌楼（又名观日台）；一般敌楼两层、砖石结构，中间为空心。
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

function bbox(object: THREE.Object3D) {
  object.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(object);
}

function triangles(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

function colorOf(mesh: THREE.Mesh) {
  const material = mesh.material as THREE.MeshStandardMaterial;
  assert.ok(material?.color instanceof THREE.Color, `${mesh.name} 应是带颜色的标准材质`);
  return material.color;
}

function brightness(mesh: THREE.Mesh) {
  const c = colorOf(mesh);
  return c.r + c.g + c.b;
}

/** 城墙条带网格：55 圈 × 4 顶点，取某一圈的底部/顶部宽度（单位 m）。 */
function wallRing(mesh: THREE.Mesh, ringIndex: number) {
  const position = mesh.geometry.getAttribute('position');
  assert.equal(position.count, 55 * 4, `${mesh.name} 应与 54 段脊线对应为 55 圈`);
  const vertex = (k: number) => new THREE.Vector3().fromBufferAttribute(position, ringIndex * 4 + k);
  return { v0: vertex(0), v1: vertex(1), v2: vertex(2), v3: vertex(3) };
}

test('现实尺度：北七楼—北八楼山脊连续城墙水平约 135 m，两座敌楼分峙山脊两端', () => {
  const model = buildArchitectureModel(ID);
  try {
    const ridge = part(model, 'c01-yanshan-mountain-ridge');
    assert.ok(typeof ridge.userData.spineHorizontalLengthM === 'number');
    assert.ok(
      Math.abs((ridge.userData.spineHorizontalLengthM as number) - 135) <= 8,
      `脊线水平长度应约 135 m，实测 ${Number(ridge.userData.spineHorizontalLengthM).toFixed(1)} m`,
    );
    const ridgeWidth = ridge.userData.ridgeWidthM as number;
    assert.ok(ridgeWidth > 55 && ridgeWidth < 90, `山脊基底宽应在 55–90 m，实测 ${ridgeWidth.toFixed(1)} m`);

    const top = part(model, 'c02-curtain-wall-brick-upper');
    assert.equal(top.geometry.getAttribute('position').count, 55 * 4, '城墙沿整条脊线连续 54 段，不因敌楼断成两截');
    const n7 = bbox(part(model, 'c05-north-7-tower-brick'));
    const n8 = bbox(part(model, 'c06-north-8-tower-brick'));
    assert.ok(n8.getCenter(new THREE.Vector3()).x - n7.getCenter(new THREE.Vector3()).x > 4, '北八楼应在北七楼东侧约 5.4 u');
    assert.ok(n8.max.y > n7.max.y + 1.0, '北八楼是北段最高点（海拔 888 m），模型中也应明显高于北七楼');
  } finally {
    model.dispose();
  }
});

test('城墙梯形收分：条石基脚宽 6.5–7.5 m、砖砌墙顶 5.8 m、可见墙身约 7.6 m', () => {
  const model = buildArchitectureModel(ID);
  try {
    const granite = part(model, 'c02-curtain-wall-granite-base');
    const brick = part(model, 'c02-curtain-wall-brick-upper');
    const gLow = wallRing(granite, 27);
    const bTop = wallRing(brick, 27);
    const baseWidth = gLow.v0.distanceTo(gLow.v1) / UNIT;
    const topWidth = bTop.v2.distanceTo(bTop.v3) / UNIT;
    assert.ok(baseWidth >= 6.5 && baseWidth <= 7.5, `条石墙脚宽应在 6.5–7.5 m，实测 ${baseWidth.toFixed(2)} m`);
    assert.ok(Math.abs(topWidth - 5.8) < 0.2, `墙顶宽应约 5.8 m，实测 ${topWidth.toFixed(2)} m`);
    assert.ok(baseWidth > topWidth * 1.12, '墙体必须上收下放（梯形收分），不能用直上直下的板墙');

    // 构件地面处埋入 0.18 u，可见墙身 = 砖顶 − 条石脚 − 埋深
    const visibleHeight = (bTop.v2.y - gLow.v0.y) / UNIT - 0.18 / UNIT;
    assert.ok(Math.abs(visibleHeight - 7.6) < 0.3, `可见墙身应约 7.6 m，实测 ${visibleHeight.toFixed(2)} m`);
  } finally {
    model.dispose();
  }
});

test('墙体材质分层：下部浅色花岗岩条石、上部青灰砖，暗处才用深色空腔', () => {
  const model = buildArchitectureModel(ID);
  try {
    const granite = part(model, 'c02-curtain-wall-granite-base');
    const brick = part(model, 'c02-curtain-wall-brick-upper');
    assert.ok(brightness(granite) > brightness(brick) * 1.18, '条石基座应明显浅于青灰砖墙');
    for (const mesh of [granite, brick]) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      assert.ok(material.roughness >= 0.75, `${mesh.name} 应为粗糙砌筑面（roughness ≥ 0.75）`);
    }
    const voidMesh = part(model, 'c06-north-8-tower-void');
    assert.ok(brightness(voidMesh) < 0.6, '箭窗内膛应是深色，而不是与砖墙同色');
  } finally {
    model.dispose();
  }
});

test('外高内低：外侧垛墙 1.7–2 m、内侧宇墙约 1 m，且内墙连续无垛口', () => {
  const model = buildArchitectureModel(ID);
  try {
    const battle = part(model, 'c04-crenellated-battlements');
    const data = battle.userData as Record<string, number>;
    assert.ok(data.outerParapetHeightM >= 1.7 && data.outerParapetHeightM <= 2.0,
      `外侧垛墙高应在 1.7–2 m，实测 ${data.outerParapetHeightM}`);
    assert.ok(data.innerParapetHeightM >= 0.9 && data.innerParapetHeightM <= 1.2,
      `内侧宇墙应约 1 m，实测 ${data.innerParapetHeightM}`);
    assert.ok(data.outerParapetHeightM > data.innerParapetHeightM * 1.4, '外侧垛墙必须显著高于内侧宇墙');
    assert.equal(data.innerCrenels, 0, '内侧宇墙不得有垛口（垛口只在迎敌外侧）');
    assert.equal(data.crenelLoopholes, data.outerCrenelCount, '外垛墙每个垛口都应有瞭望孔');
    assert.ok(data.outerCrenelCount >= 30, '沿 135 m 墙体应有一整排连续垛口');
  } finally {
    model.dispose();
  }
});

test('垛口尺度：外垛墙每约 1 m 一个缺口，垛宽约 1.5–2.2 m，40 个连续垛口', () => {
  const model = buildArchitectureModel(ID);
  try {
    const data = part(model, 'c04-crenellated-battlements').userData as Record<string, number>;
    assert.equal(data.outerCrenelCount, 40);
    assert.ok(data.crenelGapM >= 0.6 && data.crenelGapM <= 1.6,
      `垛口间缺口应约 1 m（志书「垛口之间距离约 1 米」），实测 ${data.crenelGapM.toFixed(2)} m`);
    assert.ok(data.crenelWidthM >= 1.3 && data.crenelWidthM <= 2.4,
      `垛身宽应在 1.3–2.4 m，实测 ${data.crenelWidthM.toFixed(2)} m`);
    assert.ok(data.crenelPitchM >= 2.4 && data.crenelPitchM <= 4.0,
      `垛口中心距应在 2.4–4.0 m，实测 ${data.crenelPitchM.toFixed(2)} m`);
    assert.ok(Math.abs(data.crenelPitchM - data.crenelGapM - data.crenelWidthM) < 0.02,
      '垛宽 + 缺口应等于垛口中心距');
  } finally {
    model.dispose();
  }
});

test('外侧垛墙下部隔垛开方形射孔（20 处），深色窄孔嵌在迎敌面相称位置', () => {
  const model = buildArchitectureModel(ID);
  try {
    const holes = part(model, 'c04-wall-shooting-loopholes');
    assert.equal(holes.userData.shootingLoopholeCount, 20, '隔垛一处射孔，共 20 处');
    assert.equal(holes.userData.outerSideOnly, true, '射孔仅开在迎敌外侧垛墙，不能出现在内侧宇墙');
    assert.equal(holes.geometry.getAttribute('position').count, 20 * 24, '20 个 BoxGeometry 射孔 = 480 顶点');
    assert.ok(brightness(holes) < 0.6, '射孔应为深色凹口');
    const holeBox = bbox(holes);
    const wallBox = bbox(part(model, 'c04-crenellated-battlements'));
    assert.ok(holeBox.min.y > wallBox.min.y && holeBox.max.y < wallBox.max.y,
      '射孔应位于垛墙高度范围内，而非浮在墙顶以上');
  } finally {
    model.dispose();
  }
});

test('好汉坡马道：120 级水平石阶连续爬升，并在两座敌楼处让出楼位', () => {
  const model = buildArchitectureModel(ID);
  try {
    const treads = part(model, 'c03-climbing-stair-treads');
    const data = treads.userData as Record<string, number>;
    assert.equal(data.treadCount, 120);
    assert.equal(treads.geometry.getAttribute('position').count, 120 * 24, '120 块 BoxGeometry 石阶 = 2880 顶点');
    assert.ok(data.stepRiseM > 0.3 && data.stepRiseM < 0.7, `单级石阶高应约 0.4 m，实测 ${data.stepRiseM.toFixed(2)} m`);
    assert.ok(data.stepDepthM > 0.8 && data.stepDepthM < 1.3, `单级石阶进深应约 1 m，实测 ${data.stepDepthM.toFixed(2)} m`);
    const box = bbox(treads);
    assert.ok(box.max.x - box.min.x > 9, '石阶应沿整段 135 m 城墙铺开');
    assert.ok(box.max.y - box.min.y > 1.4, '马道应随脊线连续陡升');
    assert.ok(data.treadCount < 54 * 3, '敌楼占据的段落不应再铺踏道（旧版塔身范围内仍满铺台阶）');

    const position = treads.geometry.getAttribute('position');
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 24; i++) {
      const y = position.getY(i);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    assert.ok(maxY - minY < 0.05, '每一级踏面都必须水平（只能绕 Y 轴旋转，不能随坡倾斜）');
  } finally {
    model.dispose();
  }
});

test('排水系统：13 处约 1.4 m 长花岗岩吐水嘴，内宇墙根部相应开出 13 个出水孔', () => {
  const model = buildArchitectureModel(ID);
  try {
    const spouts = part(model, 'c04-drainage-spouts');
    const holes = part(model, 'c04-inner-parapet-drain-holes');
    const count = spouts.userData.spoutCount as number;
    assert.equal(count, 13, '每 3 段设一处、扣除敌楼位置后共 13 处“吐水嘴”');
    assert.ok(spouts.userData.spoutLengthM >= 1 && spouts.userData.spoutLengthM <= 1.6,
      `吐水嘴石槽应约“1 米多长”，实测 ${spouts.userData.spoutLengthM} m`);
    assert.equal(spouts.geometry.getAttribute('position').count, count * 24);
    assert.equal(holes.userData.drainHoleCount, count, '每个吐水嘴在宇墙根部都应对应一个出水孔');
    assert.equal(holes.geometry.getAttribute('position').count, count * 24);
    assert.ok(brightness(spouts) > brightness(holes), '吐水嘴为浅色条石，出水孔为深色凹口');
  } finally {
    model.dispose();
  }
});

test('北八楼六箭窗迎敌面：主立面 6 孔箭窗，数量居诸楼之首；北七楼墙台不设券窗', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n8 = part(model, 'c06-north-8-tower-brick');
    assert.equal(n8.userData.frontEmbrasures, 6, '《八达岭长城》：「一层迎敌面有 6 个箭窗」');
    assert.ok((n8.userData.frontEmbrasures as number) > (n8.userData.sideEmbrasures as number), '六箭窗面应为该楼最多箭窗的一面');
    assert.ok((n8.userData.sideEmbrasures as number) === 3, '侧面各 3 孔，其中居中一孔为马道券门');
    // A01 p.11：北七楼是墙台（wall-affiliated fortress），不是两层券窗砖楼；
    // 改后不再有逐面券窗或券脸砖券，不能保留旧的 3 孔比较。
    const n7 = part(model, 'c05-north-7-tower-brick');
    assert.equal(n7.userData.frontEmbrasures ?? 0, 0, '北七楼墙台不应有 front 券窗');
    assert.equal(n7.userData.sideEmbrasures ?? 0, 0, '北七楼墙台不应有 side 券窗');
    assert.equal(n7.userData.archVoussoirs ?? 0, 0, '北七楼墙台不应有券脸砖券');
  } finally {
    model.dispose();
  }
});

test('北八楼箭窗券脸改为两层同心砖券（非石质单圈），窗台条石挑出砖墙面', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n8 = part(model, 'c06-north-8-tower-brick');
    const plinth = part(model, 'c06-north-8-tower-plinth');
    const windows = (n8.userData.frontEmbrasures as number) + 2 * (n8.userData.sideEmbrasures as number);
    assert.equal(n8.userData.archRingTiers, 2, '2019 近景：每孔箭窗外是两圈同心放射状砖券');
    assert.equal(n8.userData.archVoussoirs, windows * 2 * 7, '每孔 2 圈 × 7 块券砖，共 168 块');
    assert.ok((n8.userData.archVoussoirs as number) > 100);
    assert.ok(brightness(plinth) > brightness(n8) * 1.15, '券脸与楼身同用深色青砖，浅色只留作花岗岩窗台/基座');
  } finally {
    model.dispose();
  }
});

test('北八楼背面（登城一侧）是三座带双层砖券的盲拱砖墙，而不是五孔开窗', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n8 = part(model, 'c06-north-8-tower-brick');
    const arcade = part(model, 'c06-north-8-tower-rear-blind-arcade');
    assert.equal(n8.userData.rearBlindArches, 3);
    assert.equal(n8.userData.rearEmbrasures, 0, '背面三座大盲拱内砖砌封实，旧版的 5 孔透空窗须取消');
    assert.equal(arcade.userData.archCount, 3);
    assert.equal(arcade.userData.archRingTiers, 2);
    assert.ok(triangles(arcade) > 1000, '三座盲拱的砖券、封板与墙体应有足够几何细度');
    const arcCenter = bbox(arcade).getCenter(new THREE.Vector3());
    const shellCenter = bbox(n8).getCenter(new THREE.Vector3());
    assert.ok(arcCenter.z < shellCenter.z - 0.25, '盲拱砖墙应位于主立面（+Z 六箭窗面）的背面');
    assert.equal(colorOf(arcade).getHexString(), colorOf(n8).getHexString(), '盲拱内是青砖封板，不能读成黑暗洞口');
    assert.ok(brightness(arcade) > brightness(part(model, 'c06-north-8-tower-void')) * 4, '盲拱砖墙应明显浅于深色内膛');
  } finally {
    model.dispose();
  }
});

test('北八楼垛口四角星形瞭望孔：26 个垛子各一孔，与北七楼方孔做法不同', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n8 = part(model, 'c06-north-8-tower-brick');
    const n7 = part(model, 'c05-north-7-tower-brick');
    const merlons = (n8.userData.merlonsLongFace as number) * 2 + (n8.userData.merlonsShortFace as number) * 2;
    assert.equal(merlons, 26);
    assert.equal(n8.userData.starLoopholes, 26, '2019 近景：每个垛子上部开四角星形瞭望孔');
    assert.equal(n8.userData.starLoopholes, 2 * (8 + 5));
    assert.equal(n7.userData.starLoopholes, 0, '四角星孔是北八楼近景特有做法，不任意扩散到北七楼');
  } finally {
    model.dispose();
  }
});

test('北八楼垛口下一整排小方射孔：长面 7 个、短面 5 个，共 24 个，位于砖檐之下', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n8 = part(model, 'c06-north-8-tower-brick');
    const leaves = part(model, 'c06-north-8-tower-secondary-loopholes');
    const expected = 2 * ((n8.userData.frontEmbrasures as number) + 1) + 2 * ((n8.userData.sideEmbrasures as number) + 2);
    assert.equal(expected, 24);
    assert.equal(leaves.userData.loopholeCount, 24);
    assert.equal(leaves.geometry.getAttribute('position').count, 24 * 24);
    assert.ok(brightness(leaves) < 0.6, '射孔应为深色方孔');
    const roofY = bbox(n8).max.y - 1.65 * UNIT;
    const leafBox = bbox(leaves);
    assert.ok(leafBox.max.y < roofY, '小方射孔必须位于垛口根部之下，而不是垛顶');
    assert.ok(leafBox.max.y > roofY - 0.12 && leafBox.min.y > roofY - 0.25, '这一排泄孔应紧贴砖檐下方');
  } finally {
    model.dispose();
  }
});

test('北八楼檐下叠涩砖檐有 76 块齿状挑砖牙子，并加四道箭窗下挑砖腰线', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n8 = part(model, 'c06-north-8-tower-brick');
    const details = part(model, 'c06-north-8-tower-corbel-dentils-and-sill-course');
    assert.equal(details.userData.dentilCount, 76, '四面砖牙子：长面各 22 块、短面各 16 块');
    assert.equal(details.userData.sillCourseSides, 4, '箭窗窗台下的挑砖腰线应四面包裹');
    assert.equal(details.userData.dentilCount, n8.userData.corbelDentils);
    assert.equal(details.geometry.getAttribute('position').count, (76 + 4) * 24, '76 块挑砖牙 + 4 道腰线共 80 个盒体');
    assert.equal(colorOf(details).getHexString(), colorOf(n8).getHexString(), '叠涩牙子与楼身同用青砖');
    assert.ok(triangles(details) > 800);
  } finally {
    model.dispose();
  }
});

test('燕山山脊植被：两坡 513 团灌木、287 株小乔木，全部退在城墙走廊之外', () => {
  const model = buildArchitectureModel(ID);
  try {
    const dark = part(model, 'c01-yanshan-foliage-dark');
    const light = part(model, 'c01-yanshan-foliage-light');
    const trunks = part(model, 'c01-yanshan-tree-trunks');
    const shrubs = (dark.userData.shrub as number) + (light.userData.shrub as number);
    const trees = (dark.userData.tree as number) + (light.userData.tree as number);
    assert.equal(shrubs, 513);
    assert.equal(trees, 287);
    assert.ok(shrubs >= 400 && trees >= 220, '旧模型山脊近乎光秃；实景两坡应为密集灌木与小乔木覆盖');
    assert.equal(trunks.userData.trunkCount, trees, '每株小乔木都应有树干');
    assert.ok(triangles(dark) + triangles(light) + triangles(trunks) > 15000, '植被应是真实体积，不只是平面贴片');
    for (const mesh of [dark, light]) {
      const c = colorOf(mesh);
      assert.ok(c.g > c.r * 1.05 && c.g > c.b * 1.05, `${mesh.name} 应是夏季绿色，且深/浅两个色阶`);
    }
    const both = bbox(dark).union(bbox(light));
    assert.ok(both.min.z < -2.5 && both.max.z > 2.2, '植被应同时覆盖山脊两侧坡面');
    const wallTop = bbox(part(model, 'c02-curtain-wall-brick-upper')).max.y;
    assert.ok(both.max.y < wallTop, '坡面灌丛不能疯长到城墙马道以上');
  } finally {
    model.dispose();
  }
});

test('北八楼山侧大块风化花岗岩崖体：8 块倾斜岩板、高约 9 m、暖色，紧邻好汉坡', () => {
  const model = buildArchitectureModel(ID);
  try {
    const crag = part(model, 'c01-yanshan-great-granite-crag');
    assert.equal(crag.userData.cragCount, 8);
    assert.ok((crag.userData.cragHeightM as number) >= 6 && (crag.userData.cragHeightM as number) <= 12,
      `大岩体高度应在 6–12 m，实测 ${crag.userData.cragHeightM} m`);
    const box = bbox(crag);
    const center = box.getCenter(new THREE.Vector3());
    assert.ok(center.x > 1.2 && center.x < 2.4, '崖体应在好汉坡近北八楼一侧');
    assert.ok(center.z > 0.6, '崖体应在迎敌外墙侧（Daniel Case 实拍位置）');
    assert.ok(box.max.y > 1.85 && box.max.y < 2.4, '崖体应高过周边小石块而低于城墙马道');
    const c = colorOf(crag);
    assert.ok(c.r > c.g && c.g > c.b, '风化花岗岩应带暖黄褐色，不能是青灰色');
    assert.ok((crag.material as THREE.MeshStandardMaterial).roughness > 0.8);
  } finally {
    model.dispose();
  }
});

test('北八楼为空心敌台：深色内膛完全缩在砖壳之内，为箭窗提供真实进深', () => {
  const model = buildArchitectureModel(ID);
  try {
    const shell = part(model, 'c06-north-8-tower-brick');
    const voidMesh = part(model, 'c06-north-8-tower-void');
    const sb = bbox(shell);
    const vb = bbox(voidMesh);
    assert.ok(vb.min.x > sb.min.x && vb.max.x < sb.max.x, '内膛不得穿出砖壳东西两面');
    assert.ok(vb.min.z > sb.min.z && vb.max.z < sb.max.z, '内膛不得穿出砖壳南北两面');
    assert.ok(vb.min.y >= sb.min.y - 1e-3 && vb.max.y <= sb.max.y + 1e-3);
    const size = vb.getSize(new THREE.Vector3());
    assert.ok(size.x > 0.8 && size.z > 0.7 && size.y > 0.5, '内膛应有足够体量，而不是一张黑贴片');
    assert.ok(brightness(voidMesh) < 0.6);
  } finally {
    model.dispose();
  }
});

test('年代与范围文案：1505 仅关城始建，现状注明 1984 年北六—北八 334 m、敌台 2 座', () => {
  const landmark = LANDMARKS.find((item) => item.id === ID);
  assert.ok(landmark);
  assert.match(landmark.year, /1505/);
  assert.match(landmark.year, /关城始建/);
  const text = [landmark.overview, landmark.engineeringNote, ...landmark.specs.map((spec) => `${spec.label}: ${spec.value}`)].join(' | ');
  assert.match(text, /1984/);
  assert.match(text, /334/);
  assert.match(text, /敌台 2 座/);
  assert.ok(!/1505[^|]{0,10}(北七楼|北八楼)/.test(text), '1505 不能挂成北七、北八楼逐楼纪年');
});

test('北八楼海拔文案：用已核实的整米 888 m，不保留未核实的 888.9', () => {
  const landmark = LANDMARKS.find((item) => item.id === ID);
  assert.ok(landmark);
  const text = [
    landmark.height,
    landmark.overview,
    ...landmark.specs.map((spec) => `${spec.label}: ${spec.value}`),
    ...landmark.hotspots.map((hotspot) => `${hotspot.label}: ${hotspot.partName} ${hotspot.detail}`),
  ].join(' | ');
  assert.match(text, /888\s*(米|m)/);
  assert.ok(!text.includes('888.9'), '海拔小数 888.9 未在已读官方材料核实，文案应改整米 888');
});

test('墙顶脊砖压顶：c04 压顶用青砖，不保留花岗岩通长腰线', () => {
  const model = buildArchitectureModel(ID);
  try {
    const copings = part(model, 'c04-stone-drainage-and-copings');
    const brick = part(model, 'c02-curtain-wall-brick-upper');
    assert.equal(colorOf(copings).getHexString(), colorOf(brick).getHexString(), '墙顶压顶应为与墙身同样的青砖');
    const pos = copings.geometry.getAttribute('position');
    assert.equal(pos.count, 40 * 24, '40 个非塔段各 1 条压顶，共 40 条；80 条无据通长腰线已删除');

    const bp = brick.geometry.getAttribute('position');
    const tops: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 55; i++) {
      const a = new THREE.Vector3().fromBufferAttribute(bp, i * 4 + 2);
      const b = new THREE.Vector3().fromBufferAttribute(bp, i * 4 + 3);
      tops.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
    const wallTopAt = (x: number) => {
      const t = THREE.MathUtils.clamp((x - tops[0].x) / (tops[54].x - tops[0].x), 0, 1) * 54;
      const i = Math.min(53, Math.floor(t));
      const f = t - i;
      return tops[i].y + (tops[i + 1].y - tops[i].y) * f;
    };
    for (let i = 0; i < pos.count; i += 24) {
      let cx = 0;
      let cy = 0;
      for (let k = 0; k < 24; k++) {
        cx += pos.getX(i + k);
        cy += pos.getY(i + k);
      }
      cx /= 24;
      cy /= 24;
      const d = cy - wallTopAt(cx);
      // 压顶条在法向偏移后，x 投影与环中心有 ~0.2 u 偏移，沿坡插值会让 d 在 0.037–0.141 u 间波动；
      // 但仍高于墙顶（旧无据腰线 d≈−0.3）。只要在 0.02–0.16 即证其是墙顶压顶，非腰线。
      assert.ok(d > 0.02 && d < 0.16, `压顶应位于各段墙顶之上，实测 d=${d.toFixed(3)} u`);
    }
  } finally {
    model.dispose();
  }
});

test('北七楼为墙台：台面与墙顶同高，不筑两层砖楼与券窗', () => {
  const model = buildArchitectureModel(ID);
  try {
    const n7 = part(model, 'c05-north-7-tower-brick');
    const brick = part(model, 'c02-curtain-wall-brick-upper');
    const bp = brick.geometry.getAttribute('position');
    const topA = new THREE.Vector3().fromBufferAttribute(bp, 12 * 4 + 2);
    const topB = new THREE.Vector3().fromBufferAttribute(bp, 12 * 4 + 3);
    const wallTopY = (topA.y + topB.y) / 2;

    const bb = bbox(n7);
    const center = bb.getCenter(new THREE.Vector3());
    const ray = new THREE.Raycaster(new THREE.Vector3(center.x, 10, center.z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(n7, false)[0];
    assert.ok(hit, '北七楼墙台台面应在中心有可命中面');
    assert.ok(
      Math.abs(hit.point.y - wallTopY) <= 0.15,
      `墙台台面应与邻墙墙顶（${wallTopY.toFixed(3)} u）同高，实测 ${hit.point.y.toFixed(3)} u`,
    );
    assert.ok(
      bb.max.y - hit.point.y <= 0.18,
      `墙台顶部只可有矮女墙/垛口，不得再有两层楼身（顶−台 ${(bb.max.y - hit.point.y).toFixed(3)} u）`,
    );
    assert.equal(n7.userData.wallPlatform, true);
    assert.equal(n7.userData.pierOpeningSides, 4);
    assert.equal(n7.userData.frontEmbrasures ?? 0, 0, '北七楼墙台不应有 front 券窗');
    assert.equal(n7.userData.sideEmbrasures ?? 0, 0, '北七楼墙台不应有 side 券窗');
    assert.equal(n7.userData.archVoussoirs ?? 0, 0, '北七楼墙台不应有券脸砖券');
  } finally {
    model.dispose();
  }
});

test('北七楼墙台不设通高内膛：c05-north-7-tower-void 已移除', () => {
  const model = buildArchitectureModel(ID);
  try {
    assert.ok(!model.root.getObjectByName(`${ID}:c05-north-7-tower-void`), '北七楼墙台不应再有通高内膛网格');
    let voidNames = 0;
    model.root.traverse((object) => {
      if (/north-7/.test(object.name) && /void/.test(object.name)) voidNames++;
    });
    assert.equal(voidNames, 0, '北七楼不应再有通高内膛/梯口暗盒');
  } finally {
    model.dispose();
  }
});

test('好汉碑不在北八楼旁：c07-hero-slope-stele 已从本轮北七—北八段移除', () => {
  const model = buildArchitectureModel(ID);
  try {
    assert.ok(
      !model.root.getObjectByName(`${ID}:c07-hero-slope-stele`),
      '好汉碑在南四楼，不在北八楼旁；本轮北七—北八段不得留此碑',
    );
    let found = 0;
    model.root.traverse((object) => {
      if (/hero-slope-stele/.test(object.name)) found++;
    });
    assert.equal(found, 0);
  } finally {
    model.dispose();
  }
});
