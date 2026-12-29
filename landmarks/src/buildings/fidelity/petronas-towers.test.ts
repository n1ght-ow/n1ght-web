import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'petronas-towers:';
const WORLD_PER_METRE = 8.22 / 451.9;
const toMetres = (world: number) => world / WORLD_PER_METRE;
const STAR_VALLEY_RATIO = Math.SQRT1_2 / Math.cos(Math.PI / 8);
type Vec = { x: number; y: number; z: number };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('petronas-towers');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `缺少 petronas-towers:${suffix}`);
  return object;
}

function worldBox(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function vertices(mesh: THREE.Mesh): Vec[] {
  const position = mesh.geometry.getAttribute('position');
  const result: Vec[] = [];
  for (let i = 0; i < position.count; i++) {
    result.push({ x: position.getX(i), y: position.getY(i), z: position.getZ(i) });
  }
  return result;
}

function triangles(mesh: THREE.Mesh): number {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

/** Collapse coincident values into ordered levels; all coordinates here are world units. */
function levels(values: number[], tolerance = 1e-4): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const result: number[] = [];
  for (const value of sorted) {
    if (!result.length || value - result[result.length - 1] > tolerance) result.push(value);
  }
  return result;
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function lowestRing(mesh: THREE.Mesh): Vec[] {
  const all = vertices(mesh);
  const low = Math.min(...all.map((v) => v.y));
  return all.filter((v) => Math.abs(v.y - low) < 1e-4);
}

function centreOf(points: Vec[]) {
  return { x: mean(points.map((p) => p.x)), z: mean(points.map((p) => p.z)) };
}

function radii(points: Vec[], centre: { x: number; z: number }) {
  return points.map((p) => Math.hypot(p.x - centre.x, p.z - centre.z));
}

/** Eight angular tips of the star-shaped plan (deg, 0 = +Z). */
function tipAngles(points: Vec[], centre: { x: number; z: number }): number[] {
  const rs = radii(points, centre);
  const max = Math.max(...rs);
  const angles = points
    .filter((_, i) => rs[i] > max * .999)
    .map((p) => {
      const degrees = (Math.atan2(p.x - centre.x, p.z - centre.z) * 180) / Math.PI;
      return Math.round(((degrees + 360) % 360) * 10) / 10;
    });
  return [...new Set(angles)].sort((a, b) => a - b);
}

/** The two towers are mirrored: one is twisted +8.5 deg, the other -8.5 deg. */
function tipPhase(points: Vec[]): number {
  const centre = centreOf(points);
  const angles = tipAngles(points, centre);
  assert.equal(angles.length, 8);
  return mean(angles.map((angle) => ((angle % 45) + 45) % 45));
}

/** Principal axis of a cylinder's vertex cloud; no reliance on the builder's angle constant. */
function principalAxis(points: Vec[]): THREE.Vector3 {
  const cx = mean(points.map((p) => p.x));
  const cy = mean(points.map((p) => p.y));
  const cz = mean(points.map((p) => p.z));
  const covariance = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (const point of points) {
    const delta = [point.x - cx, point.y - cy, point.z - cz];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) covariance[i][j] += (delta[i] * delta[j]) / points.length;
    }
  }
  let axis = [0.1, 1, 0.2];
  for (let step = 0; step < 200; step++) {
    const next = [0, 1, 2].map((i) =>
      covariance[i][0] * axis[0] + covariance[i][1] * axis[1] + covariance[i][2] * axis[2]);
    const length = Math.hypot(next[0], next[1], next[2]);
    axis = next.map((value) => value / length);
  }
  return new THREE.Vector3(axis[0], axis[1], axis[2]).normalize();
}

function endpoints(points: Vec[]) {
  const axis = principalAxis(points);
  const centre = new THREE.Vector3(
    mean(points.map((p) => p.x)),
    mean(points.map((p) => p.y)),
    mean(points.map((p) => p.z)),
  );
  let low = Infinity;
  let high = -Infinity;
  for (const point of points) {
    const t = centre.clone().negate().add(new THREE.Vector3(point.x, point.y, point.z)).dot(axis);
    low = Math.min(low, t);
    high = Math.max(high, t);
  }
  return { axis, low: centre.clone().addScaledVector(axis, low), high: centre.clone().addScaledVector(axis, high) };
}

/** Consecutive glass storeys exposed by a face-band mesh. */
function storeyCount(mesh: THREE.Mesh): number {
  const ys = levels(vertices(mesh).map((v) => v.y));
  assert.equal(ys.length % 2, 0, `${mesh.name} 的楼层线应为成对的下沿与上沿`);
  return ys.length / 2;
}

test('两塔同为 451.9 m 高，自零标高地面到钢针尖收束', () => {
  withModel((model) => {
    const total = worldBox(model.root);
    assert.ok(Math.abs(toMetres(total.min.y)) < .05, '模型地面应在 0 m');
    assert.ok(Math.abs(toMetres(total.max.y) - 451.9) < .15, '总高应为 451.9 m');
    const tips = ['west', 'east'].map((side) => toMetres(worldBox(part(model, `c10-${side}-mast-and-spire-ball`)).max.y));
    assert.ok(Math.abs(tips[0] - 451.9) < .06);
    assert.ok(Math.abs(tips[0] - tips[1]) < 1e-4, '两塔顶端应等高');
  });
});

test('主塔共 88 个使用层：塔身 84 层加冠部 4 个星形玻璃层，顶层锚点 375 m', () => {
  withModel((model) => {
    const suffixes = ['1', '45', '61', '70', '76', '82'];
    let shaftStoreys = 0;
    for (const suffix of suffixes) shaftStoreys += storeyCount(part(model, `c06-west-vision-${suffix}`));
    assert.equal(shaftStoreys, 84, '六段退台内的塔身楼层合计应为 84 层');
    const crownLevels = levels(vertices(part(model, 'c10-west-conical-glass')).map((v) => v.y));
    assert.equal(crownLevels.length, 10, '冠部五级各有下沿和上沿一对标高');
    const crownBottoms = crownLevels.filter((_, index) => index % 2 === 0).map(toMetres);
    assert.equal(crownBottoms.filter((y) => y <= 375.05).length, 4, '375 m 及以下还有 4 个冠部玻璃楼层');
    assert.equal(shaftStoreys + 4, 88, '88 个可用楼层');
    assert.ok(Math.abs(crownBottoms[3] - 375) < .08, '88 层楼面应为 375 m');
    assert.ok(Math.abs(crownBottoms[0] - 361.9) < .2, '第 85 层楼面应接在最后一段塔身之上');
  });
});

test('两塔相互独立，中心距约 113 m，内侧面间隙约 58.44 m 桥跨', () => {
  withModel((model) => {
    const west = worldBox(part(model, 'c06-west-vision-1'));
    const east = worldBox(part(model, 'c06-east-vision-1'));
    const distance = toMetres((east.min.x + east.max.x) / 2 - (west.min.x + west.max.x) / 2);
    assert.ok(distance > 108 && distance < 117, `塔心距 ${distance.toFixed(1)} m 超出 108–117 m 估算区间`);
    const gap = toMetres(east.min.x - west.max.x);
    assert.ok(Math.abs(gap - 58.44) < 1.3, `塔间净距 ${gap.toFixed(2)} m 应接近天桥跨 58.44 m`);
  });
});

test('塔身典型平面为八角星与八段半圆弧瓣交替，星谷半径约为星尖的 0.77 倍', () => {
  withModel((model) => {
    const ring = lowestRing(part(model, 'c06-west-vision-1'));
    const centre = centreOf(ring);
    const rs = radii(ring, centre);
    const max = Math.max(...rs);
    const min = Math.min(...rs);
    assert.ok(Math.abs(min / max - STAR_VALLEY_RATIO) < .015,
      `星谷/星尖 ${min / max} 应为两个相扣正方形所形成的深切凹角`);
    assert.ok(toMetres(max - min) > 5, '平面应明显不是圆形');
    const angles = tipAngles(ring, centre);
    assert.equal(angles.length, 8, '八个 90 度星尖');
    const gaps = angles.map((angle, index) => (angles[(index + 1) % 8] - angle + 360) % 360);
    for (const gap of gaps) assert.ok(Math.abs(gap - 45) < 1.5, '八个星尖应相隔 45°');
    const valleyAngles = new Set(ring
      .filter((_, index) => rs[index] < max * .8)
      .map((point) => Math.round(((Math.atan2(point.x - centre.x, point.z - centre.z) * 180 / Math.PI + 360) % 360) * 2) / 2));
    assert.equal(valleyAngles.size, 8, '八个半圆内瓣的深谷');
  });
});

test('主塔自下而上六次主要收分，六段玻璃轮廓逐段内缩并在同标高处衔接', () => {
  withModel((model) => {
    const suffixes = ['1', '45', '61', '70', '76', '82'];
    for (const side of ['west', 'east']) {
      const boxes = suffixes.map((suffix) => worldBox(part(model, `c06-${side}-vision-${suffix}`)));
      const widths = boxes.map((box) => toMetres(box.max.x - box.min.x));
      assert.ok(Math.abs(widths[0] - 54.6) < 1.5, '底部塔身包络宽约 55 m');
      for (let i = 0; i < widths.length - 1; i++) {
        assert.ok(widths[i] > widths[i + 1] + .8, `第 ${i + 1} 次收分应明确内缩`);
        assert.ok(Math.abs(boxes[i].max.y - boxes[i + 1].min.y) < .12, '上一段顶与下一段底应在同一标高');
      }
      const ratio = widths[widths.length - 1] / widths[0];
      assert.ok(ratio > .52 && ratio < .60, '最上段塔身约收至底部的 56%');
      assert.ok(Math.abs(toMetres(boxes[boxes.length - 1].max.y) - 361.9) < .2, '末段塔身终于 85 层 362 m 附近');
    }
  });
});

test('双塔平面互为镜像、各偏转约 8.5°：尖角相位 8.5° 与 36.5°', () => {
  withModel((model) => {
    const west = vertices(part(model, 'c06-west-vision-70'));
    const east = vertices(part(model, 'c06-east-vision-70'));
    const westKeys = new Set(west.map((v) => `${v.x.toFixed(4)}|${v.y.toFixed(4)}|${v.z.toFixed(4)}`));
    let mirrored = 0;
    for (const v of east) {
      if (westKeys.has(`${(-v.x).toFixed(4)}|${v.y.toFixed(4)}|${v.z.toFixed(4)}`)) mirrored++;
    }
    assert.equal(mirrored, east.length, '镜像后两塔的幕墙顶点应完全重合');
    const westPhase = tipPhase(lowestRing(part(model, 'c06-west-vision-70')));
    const eastPhase = tipPhase(lowestRing(part(model, 'c06-east-vision-70')));
    assert.ok(Math.abs(westPhase - 8.5) < 1.2, `西塔尖角相位 ${westPhase.toFixed(2)}°`);
    assert.ok(Math.abs(eastPhase - 36.5) < 1.2, `东塔尖角相位 ${eastPhase.toFixed(2)}°`);
  });
});

test('首七层为白色花岗岩裙板，第八层起换为玻璃裙板', () => {
  withModel((model) => {
    const stone = part(model, 'c06-west-stone-spandrel-1');
    const glass = part(model, 'c06-west-glass-spandrel-1');
    const stoneTop = toMetres(worldBox(stone).max.y);
    const glassBottom = toMetres(worldBox(glass).min.y);
    assert.ok(stoneTop > 30 && stoneTop < 40, `花岗岩裙板顶 ${stoneTop.toFixed(1)} m 约在七层顶部`);
    assert.ok(glassBottom > 37 && glassBottom < 39.5, `玻璃裙板应从第八层 ${glassBottom.toFixed(2)} m 开始`);
    assert.ok(glassBottom > stoneTop, '石材裙板止于玻璃裙板之前');
    assert.equal(stone.material, part(model, 'c02-plaza-and-podium').material, '塔脚石材应与裙房同属花岗岩');
    assert.notEqual(stone.material, glass.material);
    for (const suffix of ['45', '61', '70', '76', '82']) {
      assert.equal(model.root.getObjectByName(PREFIX + `c06-west-stone-spandrel-${suffix}`), undefined,
        '花岗岩裙板不应延伸到上部收分段');
      assert.ok(part(model, `c06-west-glass-spandrel-${suffix}`));
    }
  });
});

test('每层出挑的不锈钢遮阳翼板连续包住全塔，较玻璃面凸出约 0.7 m', () => {
  withModel((model) => {
    for (const suffix of ['1', '45', '61', '70', '76', '82']) {
      const vision = worldBox(part(model, `c06-west-vision-${suffix}`));
      const visor = worldBox(part(model, `c06-west-visor-frame-${suffix}`));
      const overhang = toMetres(((visor.max.x - visor.min.x) - (vision.max.x - vision.min.x)) / 2);
      assert.ok(overhang > .4 && overhang < 1.2, `${suffix}: 遮阳翼板出挑 ${overhang.toFixed(2)} m`);
      assert.ok(Math.abs(visor.min.y - vision.min.y) < .002, '遮阳翼板应从每段下沿开始');
      assert.ok(Math.abs(visor.max.y - vision.max.y) < .002, '遮阳翼板应连续到每段顶部');
    }
    const visor = part(model, 'c06-west-visor-frame-70');
    const material = visor.material as THREE.MeshStandardMaterial;
    assert.ok(material.metalness > .5, '遮阳翼板应为金属材质');
    assert.ok(toMetres(worldBox(part(model, 'c06-west-visor-frame-82')).max.y) > 361, '遮阳带应直抵塔冠下沿');
  });
});

test('41–42 层双层天桥：下沿 170 m、跨 58.44 m、宽 5.29 m、总高 9.45 m', () => {
  withModel((model) => {
    const glazing = part(model, 'c08-bridge-glazing');
    const ys = levels(vertices(glazing).map((v) => v.y));
    assert.equal(ys.length, 4, '两排窗带应有四条水平边');
    const bands = [[ys[0], ys[1]], [ys[2], ys[3]]].map(([a, b]) => [toMetres(a), toMetres(b)]);
    assert.equal(bands.length, 2, '上下两层观景廊');
    assert.ok(bands[0][0] > 170 && bands[0][0] < 170.6, '天桥下沿约在天桥标高 170 m');
    assert.ok(bands.every(([a, b]) => b - a > 3.5), '两层各有通高玻璃带');
    assert.ok(bands[1][1] > 178.9 && bands[1][1] < 179.5, '天桥顶约 179.45 m');
    const frame = worldBox(part(model, 'c08-bridge-two-decks-and-frame'));
    const span = toMetres(frame.max.x - frame.min.x);
    const width = toMetres(frame.max.z - frame.min.z);
    const height = toMetres(frame.max.y) - 170;
    assert.ok(Math.abs(span - 58.44) < .5, `天桥中心跨 ${span.toFixed(2)} m`);
    assert.ok(Math.abs(width - 5.29) < .4, `天桥宽 ${width.toFixed(2)} m`);
    assert.ok(Math.abs(height - 9.45) < .35, `两层总高 ${height.toFixed(2)} m`);
  });
});

test('天桥跨中分开留缝：0.5 m 缝两侧为两半桥体，外包贯通桥高的铰接钢块', () => {
  withModel((model) => {
    const glazing = part(model, 'c08-bridge-glazing');
    const glazingBox = worldBox(glazing);
    const points = vertices(glazing);
    const minAbsX = Math.min(...points.map((p) => Math.abs(p.x)));
    const gap = toMetres(minAbsX * 2);
    assert.ok(Math.abs(gap - .5) < .05, `跨中玻璃应留 0.5 m 缝，实测 ${gap.toFixed(2)} m`);
    assert.equal(triangles(glazing), 8 * 12, '两层 × 两面 × 左右两半 = 8 块玻璃');
    const hinge = part(model, 'c08-bridge-midspan-hinge-joint');
    const hingeBox = worldBox(hinge);
    assert.ok(Math.abs(toMetres((hingeBox.min.x + hingeBox.max.x) / 2)) < .03, '铰接块应在跨中');
    assert.ok(Math.abs(toMetres(hingeBox.max.y - hingeBox.min.y) - 9.45) < .1, '铰接块贯通桥体全高');
    assert.ok(hingeBox.min.y <= glazingBox.min.y && hingeBox.max.y >= glazingBox.max.y, '钢块应包住窗带上下沿');
    assert.ok(toMetres(hingeBox.max.x - hingeBox.min.x) >= .5, '钢块应盖住整个中缝');
    assert.ok(toMetres(hingeBox.max.z - hingeBox.min.z) > toMetres(glazingBox.max.z - glazingBox.min.z),
      '跨中铰块应比玻璃面稍宽');
    assert.equal(hinge.userData.kind, 'midspan-hinge');
  });
});

test('桥下四根斜撑与水平约成 63°，自 29 层球铰（约 122 m）汇入桥底', () => {
  withModel((model) => {
    const struts = part(model, 'c08-four-inclined-tubes');
    const points = vertices(struts);
    let quadrants = 0;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const quarter = points.filter((p) => p.x * sx > 0 && p.z * sz > 0);
        assert.ok(quarter.length > 60, '四个象限应各有一根斜撑');
        const { axis, low, high } = endpoints(quarter);
        const angle = (Math.atan2(Math.abs(axis.y), Math.abs(axis.x)) * 180) / Math.PI;
        assert.ok(Math.abs(angle - 63) < 1, `${sx < 0 ? '西' : '东'}塔斜撑 ${angle.toFixed(2)}°`);
        const foot = toMetres(Math.min(low.y, high.y));
        const top = toMetres(Math.max(low.y, high.y));
        assert.ok(Math.abs(foot - 122) < 1.2, `斜撑下铰 ${foot.toFixed(1)} m 应在 29 层`);
        assert.ok(Math.abs(top - 168.9) < 1.5, `斜撑上端 ${top.toFixed(1)} m 应接桥底`);
        quadrants++;
      }
    }
    assert.equal(quadrants, 4);
    assert.equal(struts.userData.tubeCount, 4);
    assert.ok(Math.abs((struts.userData.bearingMeters as number) - 122) < .01);
  });
});

test('四根斜撑落于四个球铰，桥端另有比桥跨更外伸的滑动支座', () => {
  withModel((model) => {
    const bearings = part(model, 'c08-spherical-and-slip-bearings');
    assert.equal(bearings.userData.sphericalBearings, 4);
    assert.equal(bearings.userData.centrePin, true);
    const bearingBox = worldBox(bearings);
    const strutBox = worldBox(part(model, 'c08-four-inclined-tubes'));
    assert.ok(toMetres(bearingBox.min.y) < 121.2, '球铰外缘应低于 122 m 的斜撑下铰中心');
    assert.ok(bearingBox.min.y < strutBox.min.y && bearingBox.max.y > strutBox.max.y,
      '支座几何应同时包住斜撑下铰与桥端上铰');
    const width = toMetres(bearingBox.max.x - bearingBox.min.x);
    assert.ok(width > 58.44, '两端的滑动支座应伸出桥跨之外');
  });
});

test('73.5 m 不锈钢尖顶从 378.4 m 冠座起，顶部以约 1.9 m 直径钢球收头', () => {
  withModel((model) => {
    for (const side of ['west', 'east']) {
      const mast = part(model, `c10-${side}-mast-and-spire-ball`);
      const box = worldBox(mast);
      const start = toMetres(box.min.y);
      const end = toMetres(box.max.y);
      assert.ok(Math.abs(start - 378.4) < .1, `尖顶起点 ${start.toFixed(1)} m 应为 451.9−73.5`);
      assert.ok(Math.abs(end - 451.9) < .05);
      assert.ok(Math.abs(end - start - 73.5) < .15, '尖顶长度 73.5 m');
      assert.equal(mast.userData.pinnacleMeters, 73.5);
      const axisX = (box.min.x + box.max.x) / 2;
      const cap = vertices(mast).filter((v) => v.y > box.max.y - 2 * WORLD_PER_METRE
        && Math.hypot(v.x - axisX, v.z) > .3 * WORLD_PER_METRE);
      const radius = toMetres(Math.max(...radii(cap, { x: axisX, z: 0 })));
      assert.ok(Math.abs(radius - .95) < .07, `顶球半径 ${radius.toFixed(2)} m 应约 0.95 m`);
    }
  });
});

test('尖顶中段由 14 道不锈钢环球钢管围成：管径 0.30 m、竖向节距 0.35 m', () => {
  withModel((model) => {
    const tubes = part(model, 'c10-west-14-pinnacle-tubes');
    assert.equal(tubes.userData.ringCount, 14);
    assert.equal(tubes.userData.tubeDiameterMeters, .30);
    assert.ok(Math.abs((tubes.userData.maxRingRadiusMeters as number) - 2.9) < .05);
    assert.equal(triangles(tubes), 14 * 7 * 28 * 2, '14 道圆环，每道 7×28 网格');
    const box = worldBox(tubes);
    const height = toMetres(box.max.y - box.min.y);
    const diameter = toMetres(box.max.x - box.min.x);
    assert.ok(Math.abs(height - (13 * .35 + .30)) < .08, '14 道环的竖向总高约 4.85 m');
    assert.ok(Math.abs(diameter - 2 * (2.90 + .15)) < .15, '最宽环外径约 6.1 m');
    const centre = toMetres((box.min.y + box.max.y) / 2);
    assert.ok(centre - 378.4 > 20 && centre - 378.4 < 28, '环球位于尖顶中段');
  });
});

test('每塔一座朝公园的 44 层圆形副塔，塔脚有 12 根小柱', () => {
  withModel((model) => {
    const bustles = model.root.children.filter((child) => child.name.startsWith(PREFIX + 'c09-') && child.name.endsWith('-bustle-glass'));
    assert.equal(bustles.length, 2, '两塔各一座副塔');
    for (const side of ['west', 'east']) {
      const glass = part(model, `c09-${side}-bustle-glass`);
      const box = worldBox(glass);
      assert.equal(glass.userData.floors, 44);
      assert.ok(Math.abs(toMetres(box.max.y) - 187.45) < 1.2, '44 层副塔顶约 187.5 m');
      const width = toMetres(box.max.x - box.min.x);
      assert.ok(width > 18 && width < 24, `圆形副塔直径 ${width.toFixed(1)} m`);
      assert.ok(toMetres((box.min.z + box.max.z) / 2) > 30, '副塔应突出在朝公园的 +Z 侧');
      const posts = part(model, `c09-${side}-base-posts`);
      assert.equal(posts.userData.postCount, 12);
      assert.equal(triangles(posts), 12 * 48, '十二根圆柱小柱');
    }
  });
});

test('公园侧入口：约 90 m 弧形雨篷由 4 根独立圆柱支承，玻璃门厅分 5 段、踏步 5 级', () => {
  withModel((model) => {
    const lobby = part(model, 'c11-park-entrance-glazing');
    assert.equal(lobby.userData.glazingBays, 5);
    assert.equal(triangles(lobby), 5 * 12);
    const lobbyBox = worldBox(lobby);
    assert.ok(Math.abs(toMetres(lobbyBox.max.x - lobbyBox.min.x) - 68.75) < .3);
    assert.ok(lobbyBox.min.z > 0, '入口玻璃门厅应在 +Z 公园侧');
    const entrance = part(model, 'c11-three-dimensional-entrance');
    assert.equal(entrance.userData.columnCount, 4);
    const entranceBox = worldBox(entrance);
    const canopyWidth = toMetres(entranceBox.max.x - entranceBox.min.x);
    assert.ok(Math.abs(canopyWidth - 90) < 2, `弧形雨篷跨度 ${canopyWidth.toFixed(1)} m`);
    assert.ok(toMetres(entranceBox.max.z) > 35, '雨篷应位于公园入口一侧');
    const stairs = part(model, 'c11-entrance-stairs');
    assert.equal(stairs.userData.stepCount, 5);
    assert.equal(triangles(stairs), 5 * 12);
  });
});

test('塔冠为五级星形退台：五段玻璃鼓保持八角星/弧瓣平面，半径 12.5→5.7 m', () => {
  withModel((model) => {
    const crown = part(model, 'c10-west-conical-glass');
    assert.equal(crown.userData.tiers, 5);
    assert.equal(crown.userData.plan, 'rub-el-hizb-lobes');
    const ys = levels(vertices(crown).map((v) => v.y));
    assert.equal(ys.length, 10, '五级玻璃鼓各有一对上下标高（不是一整个圆锥）');
    const bottomRadii: number[] = [];
    for (let i = 0; i < ys.length; i += 2) {
      const ring = vertices(crown).filter((v) => Math.abs(v.y - ys[i]) < 2e-4);
      const centre = centreOf(ring);
      const rs = radii(ring, centre);
      const max = Math.max(...rs);
      const min = Math.min(...rs);
      assert.ok(Math.abs(min / max - STAR_VALLEY_RATIO) < .02, '每一级塔冠都应保留八角星/弧瓣轮廓');
      assert.equal(tipAngles(ring, centre).length, 8);
      bottomRadii.push(toMetres(max));
    }
    const expected = [12.5, 10.8, 9.1, 7.4, 5.7];
    for (let i = 0; i < 5; i++) {
      assert.ok(Math.abs(bottomRadii[i] - expected[i]) < .2, `第 ${i + 1} 级底半径 ${bottomRadii[i].toFixed(2)} m`);
      if (i > 0) assert.ok(bottomRadii[i] < bottomRadii[i - 1], '塔冠逐级内收');
    }
    assert.ok(Math.abs(toMetres(ys[0]) - 361.9) < .2, '塔冠接在最后一段塔身之上');
  });
});

test('每级塔冠由外挑不锈钢檐带与金属坡帽收口，末级退至 4 m 并承接尖顶', () => {
  withModel((model) => {
    const crown = part(model, 'c10-west-conical-glass');
    const lattice = part(model, 'c10-west-crown-lattice');
    assert.equal(lattice.userData.tiers, 5);
    assert.equal(lattice.userData.cornices, 5);
    assert.equal(lattice.userData.starRibs, true);
    const lidBox = worldBox(lattice);
    assert.ok(Math.abs(toMetres(lidBox.max.y) - 378.4) < .1);
    assert.ok(Math.abs(lidBox.min.y - worldBox(crown).min.y) < .002);
    const glassLevels = levels(vertices(crown).map((v) => v.y));
    const latticePoints = vertices(lattice);
    const centre = centreOf(vertices(crown));
    const glassPoints = vertices(crown);
    for (let i = 0; i < glassLevels.length; i += 2) {
      const top = glassLevels[i + 1];
      const height = top - glassLevels[i];
      const glassTop = glassPoints.filter((v) => Math.abs(v.y - top) < 2e-4);
      const glassRadius = Math.max(...radii(glassTop, centre));
      const cap = latticePoints.filter((v) => v.y >= top && v.y <= top + height * .30);
      const capRadius = Math.max(...radii(cap, centre));
      assert.ok(capRadius - glassRadius > .35 * WORLD_PER_METRE,
        `第 ${i / 2 + 1} 级玻璃鼓顶应有向外挑出的檐带`);
    }
    const topCap = latticePoints.filter((v) => Math.abs(v.y - lidBox.max.y) < 1e-4);
    const topRadius = toMetres(Math.max(...radii(topCap, centre)));
    assert.ok(Math.abs(topRadius - (4.0 + .02)) < .25, '末级金属坡帽收至 4 m 半径');
    const mast = part(model, 'c10-west-mast-and-spire-ball');
    const mastWidth = toMetres(worldBox(mast).max.x - worldBox(mast).min.x);
    assert.ok(Math.abs(mastWidth / 2 - 3.83) < .15, '尖顶基座半径 3.8 m 应略收在冠座内');
  });
});

test('斜撑四根钢管直径均为 3½ ft（约 1.07 m），不再是 1.76→1.42 m 的粗管', () => {
  withModel((model) => {
    const struts = part(model, 'c08-four-inclined-tubes');
    const points = vertices(struts);
    const centroid = (list: Vec[]): Vec => ({
      x: mean(list.map((p) => p.x)),
      y: mean(list.map((p) => p.y)),
      z: mean(list.map((p) => p.z)),
    });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const quarter = points.filter((p) => p.x * sx > 0 && p.z * sz > 0);
      const centre = centroid(quarter);
      // The tubes are 18-gon cylinders with a single height segment. Find the
      // end-cap centre vertices near the approximate principal axis, then
      // measure every end-ring vertex's radial distance from that exact axis.
      const approximate = principalAxis(quarter);
      const offAxis = (p: Vec) => {
        const dx = p.x - centre.x, dy = p.y - centre.y, dz = p.z - centre.z;
        const t = dx * approximate.x + dy * approximate.y + dz * approximate.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz - t * t);
      };
      const caps = quarter.filter((p) => toMetres(offAxis(p)) < .15);
      const capMidY = mean(caps.map((p) => p.y));
      const lowCap = centroid(caps.filter((p) => p.y < capMidY));
      const highCap = centroid(caps.filter((p) => p.y >= capMidY));
      const length = Math.hypot(highCap.x - lowCap.x, highCap.y - lowCap.y, highCap.z - lowCap.z);
      const axis = {
        x: (highCap.x - lowCap.x) / length,
        y: (highCap.y - lowCap.y) / length,
        z: (highCap.z - lowCap.z) / length,
      };
      const mid = {
        x: (highCap.x + lowCap.x) / 2,
        y: (highCap.y + lowCap.y) / 2,
        z: (highCap.z + lowCap.z) / 2,
      };
      let low = 0, high = 0;
      for (const p of quarter) {
        const dx = p.x - mid.x, dy = p.y - mid.y, dz = p.z - mid.z;
        const t = dx * axis.x + dy * axis.y + dz * axis.z;
        const radial = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t));
        if (t < 0) low = Math.max(low, radial); else high = Math.max(high, radial);
      }
      assert.ok(Math.abs(toMetres(2 * low) - 1.0668) <= .02,
        `${sx},${sz} 底端斜撑管径 ${toMetres(2 * low).toFixed(3)} m`);
      assert.ok(Math.abs(toMetres(2 * high) - 1.0668) <= .02,
        `${sx},${sz} 顶端斜撑管径 ${toMetres(2 * high).toFixed(3)} m`);
    }
  });
});

test('Suria 裙房总高约 33 m，不再止于 25.45 m', () => {
  withModel((model) => {
    const podium = part(model, 'c02-plaza-and-podium');
    const top = toMetres(worldBox(podium).max.y);
    assert.ok(Math.abs(top - 33) <= 2, `Suria 裙房总高应约 33 m（±2），实测 ${top.toFixed(2)} m`);
    assert.ok(top > 30, '裙房应达到 S07 的 33 m 量级，而非旧 25.45 m');
  });
});
