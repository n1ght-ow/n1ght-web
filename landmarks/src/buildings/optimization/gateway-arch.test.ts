import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';
import { GATEWAY_ARCH_FACTS } from '../gatewayArch';

/**
 * 圣路易斯大拱门 · 2026-12-23 优化轮回归
 *
 * 本轮依据（A01 NPS Fact Sheet、A03 NPS Rise to the West、A05 NPS CLR 2010）：
 * - 东侧 Grand Staircase 1974 年重做：65 级、踢面 6 in、踏面 1 ft 3 in、两处平台；
 *   设计平面顶宽 500 ft（152.4 m）→ 底宽 291 ft（88.7 m）。旧模型只是 82.5 m 等宽、0.025 m 踢面、无平台。
 * - 步道主体是米棕露骨料混凝土，伸缩缝用红木垫条；旧的“花岗岩 222.5 m 宽”是把资料里的
 *   250 ft（76.2 m，拱脚处铺装）误当米，且把 granite paving 推广到了整条步道（A05 p.129）。
 * - 电车胶囊舱内径 5 ft（1.524 m）；旧胶囊头的实际几何直径只有 0.85 m，与 userData 的 1.524 m 不符。
 * - 观景窗为 7 × 27 in，原 3/4 in 平板玻璃 2012/2013 年已换为 Lexan（A02）。
 */

const PREFIX = 'gateway-arch:';
const UNIT = 0.04; // 25 m = 1 world unit
const toM = (u: number) => u / UNIT;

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
  assert.ok(object instanceof THREE.Mesh, `缺少拱门构件 ${suffix}`);
  return object;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function trianglesOf(mesh: THREE.Mesh): number {
  const index = mesh.geometry.index;
  return index ? index.count / 3 : mesh.geometry.getAttribute('position').count / 3;
}

function verticesOf(mesh: THREE.Mesh): THREE.Vector3[] {
  const pos = mesh.geometry.getAttribute('position');
  const list: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i += 1) {
    list.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
  }
  return list;
}

function uniqueSorted(values: number[], epsilon = 1e-5): number[] {
  return [...values].sort((a, b) => a - b).reduce<number[]>((acc, value) => {
    if (acc.length === 0 || Math.abs(acc[acc.length - 1] - value) > epsilon) acc.push(value);
    return acc;
  }, []);
}

/** 从正上方竖直向下的射线，用来验证铺面/台阶在草坪缺口里没有被草坪盖住。 */
function firstHitFromAbove(model: BuiltArchitecture, x: number, z: number): THREE.Intersection | undefined {
  const raycaster = new THREE.Raycaster(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0));
  return raycaster.intersectObject(model.root, true)[0];
}

test('东侧大河阶：65 级收分踏步（顶 500 ft → 底 291 ft）、1 ft 3 in 踏面与两处平台', () => {
  withModel((model) => {
    const stairs = part(model, 'c01-east-grand-staircase');
    const landings = part(model, 'c01-east-grand-staircase-landings');
    assert.equal(stairs.userData.stepCount, 65);
    assert.equal(trianglesOf(stairs), 65 * 12, '65 级踢面踏步单独成网格（额外平台另计）');
    assert.equal(landings.userData.landingCount, 2);
    assert.equal(trianglesOf(landings), 2 * 12, '两处平台应为两个独立踏面');
    assert.equal(stairs.userData.riseCompressed, true);

    // 实测最高一级（顶部）与最低一级的顶面宽度：必须与 CLR 的 500/291 ft 同量级并明显收分。
    const stairBox = bounds(stairs);
    const topY = stairBox.max.y;
    const bottomY = stairBox.min.y;
    const points = verticesOf(stairs);
    const topWidth = Math.max(...points.filter((p) => Math.abs(p.y - topY) < 1e-6).map((p) => p.x))
      - Math.min(...points.filter((p) => Math.abs(p.y - topY) < 1e-6).map((p) => p.x));
    const bottomTop = Math.min(...points.filter((p) => p.y > 0.0001).map((p) => p.y));
    const bottomPoints = points.filter((p) => Math.abs(p.y - bottomTop) < 1e-6);
    const bottomWidth = Math.max(...bottomPoints.map((p) => p.x)) - Math.min(...bottomPoints.map((p) => p.x));
    assert.ok(Math.abs(bottomY) < 1e-4, '河阶最低一级落在模型地面基准 y=0');
    assert.ok(toM(topWidth) > 150 && toM(topWidth) <= 152.4, `顶部一级宽约 151.97 m，实得 ${toM(topWidth).toFixed(2)}`);
    assert.ok(toM(bottomWidth) > 88 && toM(bottomWidth) <= 89.5, `底部一级宽约 89.1 m，实得 ${toM(bottomWidth).toFixed(2)}`);
    assert.ok(toM(topWidth) - toM(bottomWidth) > 60, '旧模型的 82.5 m 等宽已被 152.4→88.7 m 的收分取代');

    // 65 个不同高度的踏面：相邻高差 = 6 in 踢面在 diorama 里的压缩值 0.0369 m（旧值 0.025 m）。
    const levels = uniqueSorted(points.map((p) => p.y).filter((y) => y > bottomTop - 1e-6 && y <= topY + 1e-6));
    assert.equal(levels.length, 65, '应为 65 个独立踢面高度（平台在单独网格里）');
    const riser = toM(levels[1] - levels[0]);
    assert.ok(Math.abs(riser - 0.036923) < 0.0001, `每级几何踢面高 ${riser.toFixed(4)} m`);
    assert.ok(riser > 0.025, '踢面/总升高不再是旧模型的 1 mm 比例压缩');

    // 踏面 0.381 m + 两处 1.75 m 平台：z 向总深约 28.27 m（旧的 22.75 m）。
    assert.ok(Math.abs(stairs.userData.treadM - 1.25 * 0.3048) < 1e-9);
    const runM = toM(bounds(stairs).getSize(new THREE.Vector3()).z);
    assert.ok(Math.abs(runM - (65 * 1.25 * 0.3048 + 2 * 0.07 / UNIT)) < 0.05, `河阶 z 向总深 ${runM.toFixed(2)} m`);

    // 平台几何：两个互不相交的 z 区间，各深 1.75 m，夹在楼梯中段。
    const zs = uniqueSorted(verticesOf(landings).map((p) => p.z));
    assert.equal(zs.length, 4, '两处平台各占一个 z 区间');
    assert.ok(Math.abs(toM(zs[1] - zs[0]) - 1.75) < 1e-3);
    assert.ok(Math.abs(toM(zs[3] - zs[2]) - 1.75) < 1e-3);
    assert.ok(zs[0] > 0.9 && zs[3] < 1.75);
  });
});

test('河阶收分与草坪缺口、两翼坡道、扶手、颊墙一致（无草坪埋没/无悬空）', () => {
  withModel((model) => {
    const stairs = part(model, 'c01-east-grand-staircase');
    const rails = part(model, 'c01-grand-staircase-handrails');
    const ramps = part(model, 'c01-east-grand-staircase-ramps');
    const cheeks = part(model, 'c01-east-grand-staircase-cheek-walls');
    const stairBox = bounds(stairs);

    // 顶部一级已扩到 ±3.04 u；旧草坪缺口只有 ±2.20 u，若不重开槽这里会被草坪（y=0.08）盖住。
    const topHit = firstHitFromAbove(model, 2.6, 0.75);
    assert.equal(topHit?.object.name, PREFIX + 'c01-east-grand-staircase', '2.6,0.75 处应先命中扩宽后的上段踏步');
    assert.ok((topHit?.point.y ?? 0) > 0.09, '命中点应为台阶顶面而不是草坪面');

    // 收分后底部变窄：取 1.8 m 深处靠内处命中两翼坡道，中央下部命中台阶，脚下平台接到公园边界。
    const rampHit = firstHitFromAbove(model, 2.0, 1.8);
    assert.equal(rampHit?.object.name, PREFIX + 'c01-east-grand-staircase-ramps', '坡道必须随收分贴到楼梯外缘');
    const lowStepHit = firstHitFromAbove(model, 1.3, 1.75);
    assert.equal(lowStepHit?.object.name, PREFIX + 'c01-east-grand-staircase');
    const landingHit = firstHitFromAbove(model, 0, 1.9);
    assert.equal(landingHit?.object.name, PREFIX + 'c01-exposed-aggregate-promenade', '台阶脚平台应接入公园铺面');
    assert.ok((landingHit?.point.y ?? 1) < 0.005, '台阶脚平台只比地面高 4 mm，不与 0.03 的旧台基齐平');

    // 坡道/颊墙都在上端更靠外、下端收窄；扶手也随外缘收分（顶部 x≈3.06 u，底部 x≈1.82 u）。
    for (const object of [ramps, cheeks]) {
      const points = verticesOf(object);
      const upper = points.filter((p) => p.z < 0.76);
      const lower = points.filter((p) => p.z > 1.75);
      assert.ok(Math.max(...upper.map((p) => Math.abs(p.x))) > Math.max(...lower.map((p) => Math.abs(p.x))) + 0.8);
    }
    const railPoints = verticesOf(rails);
    const railTop = Math.max(...railPoints.filter((p) => p.z < 0.76).map((p) => p.x));
    const railBottom = Math.max(...railPoints.filter((p) => p.z > 1.7).map((p) => p.x));
    assert.ok(Math.abs(railTop - railBottom) > 1.0, '扶手不再在等宽 3.3 u 的旧梯上做等距');
    assert.ok(railTop > stairBox.max.x, '扶手位于扩宽后的上段外缘之外');
    assert.ok(cheeks && bounds(cheeks).max.y > bounds(ramps).max.y, '颊墙高于坡道面');

    // 缺口两侧新露出的草坪断面在台阶最高处之外：x=4.0（旧草坪内部）仍被草坪盖住。
    const lawnHit = firstHitFromAbove(model, 4.0, 0.75);
    assert.equal(lawnHit?.object.name, PREFIX + 'c01-riverfront-park-terrace');
  });
});

test('大河阶平面两侧为弧线：中段外凸约 3 m、顶底宽保持 500/291 ft 且坡道/扶手/草坪缺口随形', () => {
  withModel((model) => {
    const stairs = part(model, 'c01-east-grand-staircase');
    const ramps = part(model, 'c01-east-grand-staircase-ramps');
    const rails = part(model, 'c01-grand-staircase-handrails');
    const cheeks = part(model, 'c01-east-grand-staircase-cheek-walls');
    const verts = verticesOf(stairs);
    const levels = uniqueSorted(verts.map((p) => p.y).filter((y) => y > 0.0001));
    assert.ok(levels.length > 0 && levels.length <= 100, `踏步高度层数应有限且为预期规模，实得 ${levels.length}`);
    const rows = levels
      .map((y) => {
        const pts = verts.filter((p) => Math.abs(p.y - y) < 1e-6);
        return {
          y,
          z: (Math.min(...pts.map((p) => p.z)) + Math.max(...pts.map((p) => p.z))) / 2,
          widthM: toM(Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x))),
        };
      })
      .sort((a, b) => a.z - b.z);
    const topRow = rows[0];
    const bottomRow = rows[rows.length - 1];
    const midRow = rows[Math.floor(rows.length / 2)];
    assert.ok(Math.abs(topRow.widthM - 152.4) < 0.8, `顶宽应保持 500 ft≈152.4 m，实得 ${topRow.widthM.toFixed(2)}`);
    assert.ok(Math.abs(bottomRow.widthM - 88.6968) < 0.8, `底宽应保持 291 ft≈88.7 m，实得 ${bottomRow.widthM.toFixed(2)}`);
    const straightAtMid =
      topRow.widthM + ((bottomRow.widthM - topRow.widthM) * (midRow.z - topRow.z)) / (bottomRow.z - topRow.z);
    const bulgePerSide = (midRow.widthM - straightAtMid) / 2;
    assert.ok(Math.abs(bulgePerSide - 3.0) <= 1.5, `中段单侧外凸应约 3.0±1.5 m，实得 ${bulgePerSide.toFixed(2)} m`);
    assert.ok(midRow.widthM > straightAtMid + 3, '中段必须比直线收分更宽，侧边不能是直线');

    // 坡道/颊墙/扶手必须与台阶共用同一 halfWidth 曲线，而不是仍按顶/底端点拉直。
    for (const [label, object] of [['坡道', ramps], ['颊墙', cheeks], ['扶手', rails]] as const) {
      const pts = verticesOf(object);
      const zMin = Math.min(...pts.map((p) => p.z));
      const zMax = Math.max(...pts.map((p) => p.z));
      const topPts = pts.filter((p) => Math.abs(p.z - zMin) < 0.02);
      const bottomPts = pts.filter((p) => Math.abs(p.z - zMax) < 0.02);
      const midPts = pts.filter((p) => Math.abs(p.z - (zMin + zMax) / 2) < 0.02);
      const xTop = Math.max(...topPts.map((p) => Math.abs(p.x)));
      const xBottom = Math.max(...bottomPts.map((p) => Math.abs(p.x)));
      const xMid = Math.max(...midPts.map((p) => Math.abs(p.x)));
      const straightHalf = xTop + (xBottom - xTop) * 0.5;
      assert.ok(toM(xMid - straightHalf) > 1.5, `${label}中段相对顶/底直线的外凸应 >1.5 m，实得 ${toM(xMid - straightHalf).toFixed(2)} m`);
    }

    // 草坪缺口随弧线放开：z=1.25 u 处直线旧缺口边界约 2.98 u，弧线后约 3.10 u；
    // x=3.05 u 在直线旧模型命中草坪，现应命中颊墙/坡道且高于草坪。
    const curvedSideHit = firstHitFromAbove(model, 3.05, 1.25);
    assert.ok(curvedSideHit !== undefined, '弧线外侧应有实体');
    assert.notEqual(curvedSideHit?.object.name, PREFIX + 'c01-riverfront-park-terrace', '加宽后的中段外侧不能仍被草坪盖住');
    assert.ok((curvedSideHit?.point.y ?? 0) > 0.12, '中段外侧命中点应高于草坪面 0.08 u');
  });
});

test('胶囊舱舱头为 5 ft 几何直径、8 个一排不重叠且收在门洞内', () => {
  withModel((model) => {
    const capsules = part(model, 'c09-tram-capsule-berths');
    const portals = part(model, 'c01-leg-entrance-portals');
    assert.equal(capsules.userData.capsuleHeadDiameterM, GATEWAY_ARCH_FACTS.tramCapsuleDiameterM);
    assert.equal(trianglesOf(capsules), 16 * 120);

    const points = verticesOf(capsules);
    for (const sign of [-1, 1]) {
      const side = points.filter((p) => p.x * sign > 0);
      const ySpan = Math.max(...side.map((p) => p.y)) - Math.min(...side.map((p) => p.y));
      assert.ok(Math.abs(toM(ySpan) - 1.524) < 0.005, `每腿 8 颗球头 y 向直径应 5 ft，实得 ${toM(ySpan).toFixed(3)} m`);
    }
    const cBox = bounds(capsules);
    const pBox = bounds(portals);
    // 旧球头 z 向总跨 0.35 u（间距 0.05 < 直径 0.085 时互相重叠）；现跨 7×0.062 + 0.06096 = 0.495 u，
    // 大于 8 个直径的总和（8×0.06096 = 0.48768 u）→ 球头间距大于直径，不重叠。
    const spanM = toM(cBox.max.z - cBox.min.z);
    assert.ok(Math.abs(spanM - (7 * 0.062 + 0.06096) / UNIT) < 0.15, `8 颗球头排列跨 ${spanM.toFixed(3)} m`);
    assert.ok(spanM > 8 * 1.524, '相邻胶囊头间距 > 5 ft 直径，不再互相穿插');
    assert.ok(cBox.min.z > pBox.min.z && cBox.max.z < pBox.max.z, '舱头收在加宽后的 0.52 u 门洞内');
    assert.ok(cBox.min.y > pBox.min.y && cBox.max.y < pBox.max.y, '舱头收在门洞净高内');
  });
});

test('拱脚铺装带东西向深度按 250 ft 为 76.2 m（x 向 222.5 m 为沿步道长度，不再冒称宽度）', () => {
  withModel((model) => {
    const promenade = part(model, 'c01-exposed-aggregate-promenade');
    const verts = verticesOf(promenade);
    const topY = Math.max(...verts.map((p) => p.y));
    const top = verts.filter((p) => p.y > topY - 1e-4);
    const eastWestDepth = toM(Math.max(...top.map((p) => p.z)) - Math.min(...top.map((p) => p.z)));
    const northSouthLength = toM(Math.max(...top.map((p) => p.x)) - Math.min(...top.map((p) => p.x)));
    assert.ok(Math.abs(eastWestDepth - 76.2) <= 3.0, `拱脚铺装带 z 向深度应为 76.2±3.0 m，实得 ${eastWestDepth.toFixed(2)} m`);
    assert.ok(Math.abs(northSouthLength - 222.5) < 0.5, `x 向应保持 222.5 m，实得 ${northSouthLength.toFixed(2)} m`);

    // 用射线确认铺装真的延伸到西侧，且西入口/两腿入口孔仍被切开（不是只改 userData）。
    const westPad = firstHitFromAbove(model, 3.8, -2.1);
    assert.equal(westPad?.object.name, PREFIX + 'c01-exposed-aggregate-promenade', 'z=−2.1 u 处应命中新铺装（旧模型此处无铺装）');
    const pondRay = firstHitFromAbove(model, 4.0, -0.6);
    assert.notEqual(pondRay?.object.name, PREFIX + 'c01-exposed-aggregate-promenade', '水池范围不能被新铺装埋住');
    const court = firstHitFromAbove(model, 0, -1.3);
    assert.notEqual(court?.object.name, PREFIX + 'c01-exposed-aggregate-promenade', '西入口半圆孔不能被铺装盖住');
    const legSlot = firstHitFromAbove(model, 2.84, 0);
    assert.notEqual(legSlot?.object.name, PREFIX + 'c01-exposed-aggregate-promenade', '两腿入口孔不能被铺装盖住');
    assert.ok(Math.abs(promenade.userData.archFootPavingDepthM - 76.2) < 0.01);
    assert.ok(Math.abs(promenade.userData.northSouthPavingLengthM - 222.5) < 0.01);
    assert.ok(promenade.userData.pavingGeometryWidthM === undefined, '旧 pavingGeometryWidthM 元数据应删除');
  });
});

test('内园步道与大河阶为米棕露骨料混凝土材质，花岗岩用于西入口弧阶与两腿入口坡道', () => {
  withModel((model) => {
    const promenade = part(model, 'c01-exposed-aggregate-promenade');
    const stairs = part(model, 'c01-east-grand-staircase');
    const landings = part(model, 'c01-east-grand-staircase-landings');
    const ramps = part(model, 'c01-east-grand-staircase-ramps');
    const courtSteps = part(model, 'c01-west-entry-sunken-court-steps');
    const legRamps = part(model, 'c01-leg-entrance-ramps');
    const legSeats = part(model, 'c01-leg-entrance-seatwall-steps');
    const legWalls = part(model, 'c01-leg-entrance-retaining-walls');
    const mat = promenade.material as THREE.MeshStandardMaterial;
    assert.equal(mat.color.getHexString(), '9c907e', '保持米棕底色');
    assert.ok(mat.roughness >= 0.85 && mat.roughness <= 0.92, `露骨料混凝土 roughness 应约 0.88，实得 ${mat.roughness}`);
    assert.ok(mat.metalness <= 0.05, '露骨料混凝土 metalness 应约 0.02');
    assert.equal(mat.userData.pbrSurface, 'masonry');
    assert.ok(!promenade.name.includes('granite'), 'promenade 网格名不得再含 granite');
    for (const mesh of [stairs, landings, ramps]) {
      assert.ok(mesh.material === promenade.material, `${mesh.name} 应与 promenade 共用露骨料混凝土材质`);
    }
    const granite = courtSteps.material as THREE.MeshStandardMaterial;
    assert.ok(granite !== promenade.material, '花岗岩材质应保留给西入口弧阶，不能与露骨料混凝土同一材质对象');
    assert.ok(Math.abs(granite.roughness - 0.82) < 1e-6, '保留给西入口的 granite 材质 roughness 仍为 0.82');
    const entranceGranite = legRamps.material as THREE.MeshStandardMaterial;
    assert.ok(entranceGranite !== promenade.material, '两腿入口花岗岩坡道不能与露骨料混凝土同一材质对象');
    assert.ok(entranceGranite !== granite, '两腿入口灰色花岗岩与西入口花岗岩可为不同对象/色号');
    assert.equal(entranceGranite.userData.pbrSurface, 'masonry');
    assert.ok(entranceGranite.roughness >= 0.75 && entranceGranite.roughness <= 0.82, `入口坡道花岗岩 roughness 应约 0.78，实得 ${entranceGranite.roughness}`);
    assert.ok(entranceGranite.metalness <= 0.05, '入口坡道花岗岩 metalness 应约 0.03');
    assert.equal(entranceGranite.color.getHexString(), '7f8b96', '两腿入口花岗岩应为参考照的冷灰色（LOD）');
    const seatMat = legSeats.material as THREE.MeshStandardMaterial;
    assert.ok(legWalls.material === legSeats.material, '斜墙与坐墙应共用混凝土材质');
    assert.equal(seatMat.color.getHexString(), 'b6b0a4', '坐墙/斜墙保留 concreteWall #b6b0a4');
    assert.ok(Math.abs(seatMat.roughness - 0.86) < 1e-6, '坐墙/斜墙保留 concreteWall 粗糙度 0.86');
    assert.ok(entranceGranite !== seatMat, '坡道花岗岩必须不同于坐墙/斜墙混凝土材质');
    assert.ok(String(promenade.userData.paving).includes('exposed aggregate concrete'));
  });
});

test('步道伸缩缝为红木垫条（timber 材质，非砌体/花岗岩），并随新铺装范围重排', () => {
  withModel((model) => {
    const joints = part(model, 'c01-redwood-paving-joints');
    const mat = joints.material as THREE.MeshStandardMaterial;
    assert.equal(mat.userData.pbrSurface, 'timber');
    assert.ok(mat.roughness >= 0.75 && mat.roughness <= 0.9, `红木 roughness 应在 0.75–0.90，实得 ${mat.roughness}`);
    assert.equal(mat.metalness, 0);
    assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '红木应为红棕（R>G>B）');
    assert.ok(!joints.name.includes('granite'), 'joints 网格名不得再含 granite');
    assert.ok(model.root.getObjectByName(PREFIX + 'c01-granite-curbs-and-paving-joints') === undefined, '旧 granite joints 网格应移除');

    // 合并几何保留 box 顶点顺序：每 24 个 position 为一条缝带盒。
    const pos = joints.geometry.getAttribute('position');
    const boxes = pos.count / 24;
    assert.equal(boxes, 18, '13 条缝线中有 5 条被西入口孔切成两段，共 18 段');
    const xs: number[] = [];
    for (let b = 0; b < boxes; b += 1) {
      let sx = 0;
      for (let k = 0; k < 24; k += 1) sx += pos.getX(b * 24 + k);
      xs.push(Math.round((sx / 24) * 1e4) / 1e4);
    }
    assert.equal(new Set(xs).size, 13, 'x 向仍为 13 条缝线');
    let zMin = Infinity;
    let zMax = -Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      zMin = Math.min(zMin, pos.getZ(i));
      zMax = Math.max(zMax, pos.getZ(i));
    }
    assert.ok(Math.abs(toM(zMin) - -58.95) < 0.2, `红木缝应随铺装伸到西侧 z≈−58.95 m，实得 ${toM(zMin).toFixed(2)}`);
    assert.ok(Math.abs(toM(zMax) - 17.25) < 0.2, `红木缝应到台阶顶 z≈17.25 m，实得 ${toM(zMax).toFixed(2)}`);
    for (let b = 0; b < boxes; b += 1) {
      let sx = 0;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (let k = 0; k < 24; k += 1) {
        const i = b * 24 + k;
        sx += pos.getX(i);
        z0 = Math.min(z0, pos.getZ(i));
        z1 = Math.max(z1, pos.getZ(i));
      }
      const x = sx / 24;
      if (Math.abs(x) < 1.2) assert.ok(!(z0 < -1.0 && z1 > -1.0), '红木缝条不得跨过西入口半圆孔');
    }
    assert.equal(joints.userData.jointMaterial, 'redwood spacers');
  });
});

test('观景窗玻璃记录改为 2012/2013 年后的 3/4 in Lexan（不再写夹胶玻璃）', () => {
  withModel((model) => {
    const windows = part(model, 'c06-apex-observation-windows');
    assert.equal(windows.userData.paneCount, 32);
    assert.match(String(windows.userData.glazing), /Lexan/);
    assert.equal(windows.userData.glazingOriginal, '3/4 in plate glass');
    assert.ok(Math.abs(windows.userData.glazingThicknessM - 0.75 * 0.0254) < 1e-9);
    assert.equal(windows.userData.paneWidthM, 27 * 0.0254, '27 in 沿拱切线方向');
    assert.equal(windows.userData.paneHeightM, 7 * 0.0254);
  });
});

test('两腿入口为绕拱脚坡道与两侧阶梯坐墙、棕色金属栏杆，移除 5 级直线下沉槽', () => {
  withModel((model) => {
    assert.ok(model.root.getObjectByName(PREFIX + 'c01-leg-entrance-steps') === undefined, '旧的 5 级直槽网格应被移除');
    const ramps = part(model, 'c01-leg-entrance-ramps');
    const seats = part(model, 'c01-leg-entrance-seatwall-steps');
    const cheeks = part(model, 'c01-leg-entrance-retaining-walls');
    const rails = part(model, 'c01-leg-entrance-handrails');
    const portals = part(model, 'c01-leg-entrance-portals');
    const capsules = part(model, 'c09-tram-capsule-berths');
    assert.equal(ramps.userData.entranceCount, 2);
    assert.equal(seats.userData.entranceCount, 2);
    assert.equal(rails.userData.railCount, 8);
    assert.equal(rails.userData.railsPerEntrance, 4);
    assert.equal(rails.userData.railsPerWing, 2);
    assert.equal(portals.userData.portalCount, 2);
    assert.equal(capsules.userData.capsulesPerTram, 8);
    assert.equal(trianglesOf(capsules), 16 * 120);
    const capsuleBox = bounds(capsules);
    const portalBox = bounds(portals);
    assert.ok(capsuleBox.min.z > portalBox.min.z && capsuleBox.max.z < portalBox.max.z, '胶囊头仍收在门洞内');
    assert.ok(capsuleBox.min.y > portalBox.min.y && capsuleBox.max.y < portalBox.max.y, '胶囊头仍在门洞净高内');

    // 坡道：两腿各有南北两翼，约 0.10 u 高口接广场，降到 0.02 u 门前平台（真实顶点量测）。
    const rv = verticesOf(ramps);
    for (const sign of [-1, 1]) {
      const side = rv.filter((p) => p.x * sign > 0.5);
      const high = side.filter((p) => p.y > 0.099);
      const low = side.filter((p) => p.y < 0.021);
      assert.ok(high.length > 0 && low.length > 0, '每腿坡道应有接广场的高口与落入门前的低口');
      assert.ok(Math.max(...high.map((p) => Math.abs(p.z))) > 0.58, '坡道高口应接在入口槽外缘');
      assert.ok(low.some((p) => Math.abs(p.z) < 0.3), '坡道低口应汇入门前平台');
      assert.ok(Math.max(...side.map((p) => Math.abs(p.x))) < 3.261, '坡道和平台不得穿入拱腿基座（x 上限 3.26 u）');
    }

    // 阶梯坐墙：2 腿 × 2 翼 × 2 侧 × 6 级 = 48 个真实盒体；沿坡向低处短、向坡顶变长。
    const sp = seats.geometry.getAttribute('position');
    const seatCount = sp.count / 24;
    assert.equal(seatCount, 48, '2 腿 × 2 翼 × 2 侧 × 6 级 = 48 个座墙踏步');
    const boxes: Array<{ x: number; z: number; top: number; lenZ: number }> = [];
    for (let b = 0; b < seatCount; b += 1) {
      let sx = 0;
      let sz = 0;
      let top = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (let k = 0; k < 24; k += 1) {
        const i = b * 24 + k;
        sx += sp.getX(i);
        sz += sp.getZ(i);
        top = Math.max(top, sp.getY(i));
        z0 = Math.min(z0, sp.getZ(i));
        z1 = Math.max(z1, sp.getZ(i));
      }
      boxes.push({ x: sx / 24, z: sz / 24, top, lenZ: z1 - z0 });
    }
    for (const sign of [-1, 1]) {
      const leg = boxes.filter((b) => b.x * sign > 0.5);
      const wings = [leg.filter((b) => b.z > 0), leg.filter((b) => b.z < 0)];
      for (const wing of wings) {
        assert.equal(wing.length, 12, '每腿每翼应有 2 侧 × 6 级');
        const inner = wing.filter((b) => Math.abs(b.x) < 2.85);
        const outer = wing.filter((b) => Math.abs(b.x) > 2.85);
        assert.equal(inner.length, 6);
        assert.equal(outer.length, 6);
        for (const side of [inner, outer]) {
          side.sort((a, b) => a.top - b.top);
          assert.ok(side[side.length - 1].lenZ > side[0].lenZ, '每级坐墙踏面长度必须向坡顶单调变长');
          assert.ok(side[side.length - 1].top > side[0].top + 0.04, '坐墙应从门前平台升到广场');
        }
      }
    }

    // 斜墙：随坡道从高口降到低口，不再是旧直槽的竖直挡墙。
    const cw = verticesOf(cheeks);
    const cwTop = Math.max(...cw.filter((p) => p.z > 0.5).map((p) => p.y));
    const cwLow = Math.max(...cw.filter((p) => Math.abs(p.z) < 0.32).map((p) => p.y));
    assert.ok(cwTop > cwLow + 0.05, '斜墙应随坡道从高口降到低口');
    assert.equal(cheeks.userData.wallRuns, 8, '两腿 × 两翼 × 两侧 = 8 段斜墙');

    // 栏杆：8 道（每腿 4 道 = 南北两翼 × 坡道两侧阶梯交界 2 道），每道 3 根立柱；棕色金属。
    const railMat = rails.material as THREE.MeshStandardMaterial;
    assert.equal(railMat.userData.pbrSurface, 'wroughtIron');
    assert.ok(railMat.metalness >= 0.4 && railMat.metalness <= 0.7);
    assert.ok(railMat.color.r > railMat.color.g && railMat.color.g > railMat.color.b, '栏杆应为棕色金属（R>G>B）');
    assert.notEqual(railMat.color.getHexString(), '2c343d', '栏杆不再是深蓝灰 darkTrim');
    const railVerts = verticesOf(rails);
    for (const sign of [-1, 1]) {
      const side = railVerts.filter((p) => p.x * sign > 0.5);
      // 真实顶点量测：栏杆 x 只落在坡道与两侧阶梯交界（|x|=2.62 / 3.08 u），不再有中线 x≈2.85 的孤立栏杆。
      const atStepIn = side.filter((p) => Math.abs(Math.abs(p.x) - 2.62) < 0.02);
      const atStepOut = side.filter((p) => Math.abs(Math.abs(p.x) - 3.08) < 0.02);
      assert.ok(atStepIn.length > 0 && atStepOut.length > 0, '每腿两侧阶梯交界（x=2.62/3.08）都必须有栏杆');
      assert.ok(side.every((p) => Math.abs(Math.abs(p.x) - 2.62) < 0.02 || Math.abs(Math.abs(p.x) - 3.08) < 0.02), '栏杆 x 必须贴合阶梯边界');
      assert.equal(side.filter((p) => Math.abs(Math.abs(p.x) - 2.85) < 0.05).length, 0, '不得再有坡道中线孤立栏杆');
      assert.ok(Math.max(...side.map((p) => p.z)) > 0.58, '栏杆应延伸到北翼坡顶');
      assert.ok(Math.min(...side.map((p) => p.z)) < -0.58, '栏杆应延伸到南翼坡顶');
      assert.ok(Math.min(...side.map((p) => Math.abs(p.z))) > 0.24, '栏杆只沿南北两翼坡道，不横跨门前平台');
    }
    // 坡道材质必须与坐墙/斜墙混凝土不同（花岗岩坡道），防止只改 userData。
    assert.ok(ramps.material !== seats.material, '两腿入口坡道材质必须不同于坐墙材质');
    assert.ok(ramps.material !== cheeks.material, '两腿入口坡道材质必须不同于斜墙材质');
    assert.ok(seats.material === cheeks.material, '坐墙与斜墙应共用混凝土材质');
  });
});
