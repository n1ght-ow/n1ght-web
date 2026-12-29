import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';
import {
  BRIDGE_CABLE_RADIUS, BRIDGE_END_STATION, BRIDGE_FEET_TO_SCENE, BRIDGE_MAIN_CABLE_LIGHT_COUNT,
  BRIDGE_RAIL_POST_SPACING, BRIDGE_ROPE_RADIUS, BRIDGE_TOWER_STATION,
  bridgeCableElevation, bridgeDeckElevation,
} from '../goldenGateBridge';

const FEET = BRIDGE_FEET_TO_SCENE;
const ft = (sceneUnits: number) => sceneUnits / FEET;

type BoxProxy = { w: number; h: number; d: number; cx: number; cy: number; cz: number };

function meshOf(model: BuiltArchitecture, name: string) {
  const part = model.root.getObjectByName(name);
  assert.ok(part instanceof THREE.Mesh, `missing mesh: ${name}`);
  return part as THREE.Mesh;
}

function meshesOf(model: BuiltArchitecture, predicate: (name: string) => boolean) {
  const found: THREE.Mesh[] = [];
  model.root.traverse((part) => {
    if (part instanceof THREE.Mesh && predicate(part.name)) found.push(part);
  });
  return found;
}

function materialOf(mesh: THREE.Mesh) {
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial, mesh.name);
  return mesh.material;
}

function triangleCount(mesh: THREE.Mesh) {
  const g = mesh.geometry;
  return (g.index ? g.index.count : g.attributes.position.count) / 3;
}

/** One merged BoxGeometry keeps 24 vertices (indexed) per source box. */
function boxesIn(mesh: THREE.Mesh): BoxProxy[] {
  const g = mesh.geometry;
  const pos = g.getAttribute('position');
  const per = g.index ? 24 : 36;
  const count = Math.floor(pos.count / per);
  const sample = new THREE.Vector3();
  const out: BoxProxy[] = [];
  for (let b = 0; b < count; b++) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let k = 0; k < per; k++) {
      sample.fromBufferAttribute(pos, b * per + k);
      minX = Math.min(minX, sample.x); maxX = Math.max(maxX, sample.x);
      minY = Math.min(minY, sample.y); maxY = Math.max(maxY, sample.y);
      minZ = Math.min(minZ, sample.z); maxZ = Math.max(maxZ, sample.z);
    }
    out.push({
      w: ft(maxX - minX), h: ft(maxY - minY), d: ft(maxZ - minZ),
      cx: ft((minX + maxX) / 2), cy: ft((minY + maxY) / 2), cz: ft((minZ + maxZ) / 2),
    });
  }
  return out;
}

test('钢结构、主缆与吊索统一使用官方 International Orange（#C0362C）涂层', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const steel = materialOf(meshOf(model, 'span-1:chords-webs-and-verticals'));
    assert.equal(steel.color.getHexString(), 'c0362c');
    assert.ok(steel.roughness > .4, 'painted steel is not a mirror finish');
    assert.ok(steel.metalness < .2, 'International Orange is a dielectric paint over steel');

    const hsl = { h: 0, s: 0, l: 0 };
    for (const name of ['main-cable-1', 'main-1:paired-ropes', 'south-side-1:paired-ropes']) {
      materialOf(meshOf(model, name)).color.getHSL(hsl);
      assert.ok(hsl.h > .005 && hsl.h < .045 && hsl.s > .4, `${name} must read orange-red, not bare grey wire`);
    }

    const concrete = materialOf(meshOf(model, 'south-pier')).color;
    concrete.getHSL(hsl);
    assert.ok(hsl.s < .25, 'concrete stays a neutral grey beside the orange steel');
  } finally {
    model.dispose();
  }
});

test('四道桥上门梁各有一块居中的九肋凹板，而不是通宽肋条', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const panels = meshesOf(model, (name) => name.endsWith(':fluted-panels'));
    const recesses = meshesOf(model, (name) => name.endsWith(':fluted-recess'));
    assert.equal(panels.length, 8, '4 portals x 2 towers');
    assert.equal(recesses.length, 8);

    for (const panel of panels) {
      assert.equal(boxesIn(panel).length, 18, '9 ribs on each of the two portal faces');
      const boxes = boxesIn(panel);
      assert.equal(new Set(boxes.map((box) => Math.round(box.cz * 10))).size, 9, 'nine distinct flute stations');
      const portal = panel.parent?.getObjectByName(panel.name.split(':')[0]);
      assert.ok(portal instanceof THREE.Mesh);
      // The wide stepped brackets stick out over the legs, so measure the
      // strut beam itself (the widest box) rather than the mixed bounding box.
      const portalWidth = Math.max(...boxesIn(portal).map((box) => box.d));
      const panelBox = new THREE.Box3().setFromObject(panel);
      const panelWidth = ft(panelBox.getSize(new THREE.Vector3()).z);
      assert.ok(panelWidth < portalWidth * .55 && panelWidth > portalWidth * .42,
        'flutes occupy the central field only');
      assert.ok(Math.abs(panelBox.getCenter(new THREE.Vector3()).z * 1 / FEET) < portalWidth * .03,
        'the field is centred on the portal');
      assert.ok(ft(panelBox.max.y - panelBox.min.y) > 5, 'ribs are taller than a token ledge');
    }
    for (const recess of recesses) assert.equal(boxesIn(recess).length, 2);
  } finally {
    model.dispose();
  }
});

test('每条塔腿的四个面都做出中间宽、两侧窄的三肋竖向凹槽', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const plates = meshesOf(model, (name) => name.startsWith('faceted-plates-'));
    assert.equal(plates.length, 4, '2 towers x 2 legs');
    for (const plate of plates) {
      const boxes = boxesIn(plate);
      assert.equal(boxes.length, 78, '6 tiers x (12 flutes + 1 collar)');
      const tall = boxes.filter((box) => box.h > 20);
      assert.equal(tall.length, 72, 'six tiers of fluted strips');
      const frontBack = tall.filter((box) => Math.abs(box.d - .8) < .05);
      const sideFaces = tall.filter((box) => Math.abs(box.w - .9) < .05);
      assert.equal(frontBack.length, 36, 'six front/back strips per tier');
      assert.equal(sideFaces.length, 36, 'six side-face strips per tier');
      assert.equal(boxes.filter((box) => box.h < 5).length, 6, 'one collar per tier');
      // Every tier carries twelve fluted strips: six on the front/back faces
      // and six on the x-facing faces (three ribs per face).
      const tierCentres = [...new Set(tall.map((box) => Math.round(box.cy)))];
      assert.equal(tierCentres.length, 6);
      for (const centre of tierCentres) {
        assert.equal(tall.filter((box) => Math.round(box.cy) === centre).length, 12, `tier centre ${centre}`);
      }
    }
  } finally {
    model.dispose();
  }
});

test('塔顶两条塔腿各有带栏杆的检修笼，顶层门梁两侧有通长护栏杆', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const rails = meshesOf(model, (name) => name === 'tower-crown-service-rails');
    assert.equal(rails.length, 2);
    for (const rail of rails) {
      const boxes = boxesIn(rail);
      assert.equal(boxes.length, 38);
      const b = new THREE.Box3().setFromObject(rail);
      assert.ok(ft(b.max.y) > 749 && ft(b.max.y) < 752, 'service cages rise above the 746 ft saddle line');
      assert.ok(ft(b.min.y) < 728, 'top-portal guard rail starts at the top strut');
      assert.equal(boxes.filter((box) => box.cy > 746).length, 20, 'two cages of ten members each');
      assert.equal(boxes.filter((box) => box.cy < 731).length, 18, 'top-strut guard rails on both faces');
    }
  } finally {
    model.dispose();
  }
});

test('南北两座混凝土桥墩正面各有八道竖向凸肋和一条顶部挑檐线脚', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    for (const name of ['south', 'north']) {
      const fluting = meshOf(model, `${name}-pier-fluting`);
      const ribs = boxesIn(fluting);
      assert.equal(ribs.length, 16, '8 ribs on each long face');
      assert.equal(ribs.filter((box) => box.cz < 0).length, 8);
      assert.equal(ribs.filter((box) => box.cz > 0).length, 8);
      for (const rib of ribs) {
        assert.ok(rib.cy > 29 && rib.cy < 33, 'ribs live between low water and the cap');
        assert.ok(rib.h > 20, 'ribs run most of the pier height');
        assert.ok(rib.d < 4, 'ribs are thin vertical members');
      }
      assert.equal(boxesIn(meshOf(model, `${name}-pier-cornice`)).length, 1);
      const cornice = new THREE.Box3().setFromObject(meshOf(model, `${name}-pier-cornice`));
      assert.ok(ft(cornice.max.y) > 42 && ft(cornice.max.y) < 44, 'cornice under the pier top');
    }
  } finally {
    model.dispose();
  }
});

test('桥墩顶面步道有连续围栏（立柱 46 根加四边横杆），南北各一圈', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    for (const name of ['south', 'north']) {
      const railing = meshOf(model, `${name}-pier-railing`);
      const boxes = boxesIn(railing);
      assert.equal(boxes.length, 50, '46 posts + 4 perimeter rails');
      assert.equal(boxes.filter((box) => Math.abs(box.h - 2.9) < .1).length, 46);
      assert.equal(boxes.filter((box) => Math.abs(box.h - .24) < .05).length, 4);
      const b = new THREE.Box3().setFromObject(railing);
      assert.ok(ft(b.min.y) > 43.8 && ft(b.max.y) > 46.5 && ft(b.max.y) < 47.2);
      assert.ok(ft(b.getSize(new THREE.Vector3()).z) > 125, 'railing wraps the full pier rim');
    }
  } finally {
    model.dispose();
  }
});

test('86 盏路灯杆顶是弯颈（弧形）并伸入桥面上方的眼镜蛇灯头，仍按 150 英尺排布', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const goosenecks = meshOf(model, 'lighting-goosenecks');
    const probe = new THREE.TorusGeometry(2.8, .19, 5, 8, Math.PI / 2);
    const perBend = probe.index ? probe.index.count : probe.attributes.position.count;
    probe.dispose();
    const total = goosenecks.geometry.index ? goosenecks.geometry.index.count : goosenecks.geometry.attributes.position.count;
    assert.equal(total / perBend, 86, '43 stations on each side');

    const poleBox = new THREE.Box3().setFromObject(meshOf(model, 'lighting-poles'));
    assert.ok(Math.abs(ft(poleBox.getSize(new THREE.Vector3()).x) / 42 - 150) < .5,
      '150 ft light-post spacing over 43 stations');
    const hoodBox = new THREE.Box3().setFromObject(meshOf(model, 'lighting-hoods'));
    assert.ok(ft(hoodBox.max.z) < ft(poleBox.max.z) - 3,
      'cobra heads hang inboard of the poles over the roadway');

    const heads = meshOf(model, 'lighting-heads');
    const lens = materialOf(heads);
    model.applyNightGlow(0);
    const day = lens.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(lens.emissiveIntensity > day && lens.emissiveIntensity > .8, 'lamp lens glows at night');
    assert.equal(triangleCount(meshOf(model, 'lighting-hoods')) / 100, 86, 'a hood per lamp');
  } finally {
    model.dispose();
  }
});

test('栏杆立柱按官方 12½ 英尺模数排布，并新增车行道侧独立手扶栏杆', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    assert.equal(BRIDGE_RAIL_POST_SPACING, 12.5);
    const posts = boxesIn(meshOf(model, 'sidewalk-railing-posts'));
    assert.equal(posts.length, 2 * (2 * BRIDGE_END_STATION / BRIDGE_RAIL_POST_SPACING + 1));
    const stations = [...new Set(posts.map((box) => Math.round(box.cx * 10) / 10))].sort((a, b) => a - b);
    assert.equal(stations.length, 517);
    assert.equal(stations[0], -BRIDGE_END_STATION);
    assert.equal(stations.at(-1), BRIDGE_END_STATION);
    for (let i = 1; i < stations.length; i++) {
      assert.ok(Math.abs(stations[i] - stations[i - 1] - 12.5) < .05, 'posts repeat on the 12.5 ft module');
    }
    const handPosts = boxesIn(meshOf(model, 'sidewalk-handrail-posts'));
    assert.equal(handPosts.length, posts.length);
    assert.equal(handPosts.filter((box) => Math.abs(box.cz) < 35).length, handPosts.length,
      'inner handrail posts sit at the roadway curb');

    const railings = boxesIn(meshOf(model, 'span-1:railings'));
    const innerRails = railings.filter((box) =>
      Math.abs(box.cz) > 30 && Math.abs(box.cz) < 32 && box.w > 20);
    assert.ok(innerRails.length >= 300, 'continuous inner handrail along the main span');
    assert.ok(innerRails.some((box) => box.cy > 265 && box.cy < 270));
  } finally {
    model.dispose();
  }
});

test('外侧安全栏杆在上下横杆之间装有密集竖向栅条（每 12½ 英尺四根）', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const pickets = meshOf(model, 'sidewalk-safety-pickets');
    const g = pickets.geometry;
    const count = (g.index ? g.index.count : g.attributes.position.count) / 6;
    assert.equal(count, 4128, '2 sides x 516 panels x 4 pickets');
    assert.equal(materialOf(pickets).side, THREE.DoubleSide, 'wall-thin pickets stay visible from both walks');
    const b = new THREE.Box3().setFromObject(pickets);
    assert.ok(Math.abs(ft(b.min.x) + BRIDGE_END_STATION) < 4, 'pickets start just inside the end posts');
    assert.ok(Math.abs(ft(b.max.x) - BRIDGE_END_STATION) < 4);
    assert.ok(ft(b.getSize(new THREE.Vector3()).y) > 3, 'pickets span between the rails');
  } finally {
    model.dispose();
  }
});

test('250 道索夹每道有两个顶螺栓和一道连起双绳套的横向托轭', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const boltMeshes = meshesOf(model, (name) => name.endsWith(':band-bolts'));
    const yokeMeshes = meshesOf(model, (name) => name.endsWith(':band-yokes'));
    assert.equal(boltMeshes.length, 6, '3 spans x 2 cables');
    assert.equal(yokeMeshes.length, 6);
    assert.equal(boltMeshes.reduce((sum, mesh) => sum + boxesIn(mesh).length, 0), 500, 'two bolts per band');
    assert.equal(yokeMeshes.reduce((sum, mesh) => sum + boxesIn(mesh).length, 0), 250, 'one yoke per band');
    for (const bolts of boltMeshes) {
      assert.equal(boxesIn(bolts).length % 2, 0);
    }
  } finally {
    model.dispose();
  }
});

test('两条主缆各有 8 盏红色轮廓灯（共 16 盏），白天熄灭、夜间点亮', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    assert.equal(BRIDGE_MAIN_CABLE_LIGHT_COUNT, 8);
    const mesh = meshOf(model, 'main-cable-outline-lights');
    assert.equal(triangleCount(mesh) / 64, 16, '8 lights on each of the two cables');
    const b = new THREE.Box3().setFromObject(mesh);
    assert.ok(ft(b.max.x) > 1800 && ft(b.max.x) < 1900, 'lights stay inside the main span');
    assert.ok(ft(b.max.z) > 43 && ft(b.max.z) < 47, 'lights sit on the cables at z = +/-45 ft');
    const mat = materialOf(mesh);
    model.applyNightGlow(0);
    const day = mat.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(day < .2 && mat.emissiveIntensity > 1.5, 'outline lights only show at night');
    assert.equal(mat.emissive.getHexString(), 'ff372a');
  } finally {
    model.dispose();
  }
});

test('桥面 60 英尺车行道划为六车道，两侧步道与路缘合起来不超过 90 英尺总宽', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const road = new THREE.Box3().setFromObject(meshOf(model, 'span-1:roadway'));
    assert.ok(Math.abs(ft(road.getSize(new THREE.Vector3()).z) - 60) < .2, '60 ft carriageway');
    // Mid-span slice: the bbox also contains the wider detours around both
    // tower legs, so measure the normal 90 ft section only.
    const slices = boxesIn(meshOf(model, 'span-1:sidewalks-and-curbs'))
      .filter((box) => Math.abs(box.cx) < 100);
    const width = Math.max(...slices.map((box) => (Math.abs(box.cz) + box.d / 2) * 2));
    assert.ok(width > 88 && width <= 90.5, 'nominal 90 ft deck envelope');

    const markings = boxesIn(meshOf(model, 'span-1:lane-markings'));
    const lines = [...new Set(markings.map((box) => Math.round(box.cz)))].sort((a, b) => a - b);
    assert.deepEqual(lines, [-20, -10, 0, 10, 20], 'five longitudinal lines divide six lanes, centre line included');
    assert.equal(lines.length + 1, 6);
    assert.equal(markings.length, 168 * 5, 'dashed lines repeat per 25 ft panel');
    assert.ok(markings.every((box) => Math.abs(box.w - 9) < .3), '9 ft dashes');
  } finally {
    model.dispose();
  }
});

test('实测几何口径：主跨 1280 m、边跨 343 m、塔高 227.4 m、通航净高约 67 m', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const centerX = (name: string) =>
      ft(new THREE.Box3().setFromObject(model.root.getObjectByName(name)!)
        .getCenter(new THREE.Vector3()).x);
    const mainSpan = (centerX('golden-gate-bridge-c04-c07:north-tower')
      - centerX('golden-gate-bridge-c04-c07:south-tower')) * .3048;
    assert.ok(Math.abs(mainSpan - 1280) < 1, `main span ${mainSpan.toFixed(1)} m`);
    assert.ok(Math.abs((BRIDGE_END_STATION - BRIDGE_TOWER_STATION) * .3048 - 343) < 1, 'one side span');

    assert.ok(Math.abs(746 * .3048 - 227.4) < .1, '746 ft tower = 227.4 m');
    assert.ok(Math.abs(bridgeCableElevation(0) - 276) < .01, 'mid-span cable elevation 276 ft');
    assert.ok(Math.abs(bridgeDeckElevation(BRIDGE_TOWER_STATION) - 246.25) < .01);
    const aboveDeck = (746 - bridgeDeckElevation(BRIDGE_TOWER_STATION)) * .3048;
    assert.ok(Math.abs(aboveDeck - 152.3) < .5, 'tower rises about 500 ft above the roadway at the tower');
    const clearance = (bridgeDeckElevation(BRIDGE_TOWER_STATION) - 27) * .3048;
    assert.ok(clearance > 66 && clearance < 68, `about 220 ft = 67 m clearance, got ${clearance.toFixed(1)} m`);
  } finally {
    model.dispose();
  }
});

test('主缆由两条直径 36⅜ 英寸的粗缆构成，跨中只比桥面高约 9 英尺', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    for (const side of [-1, 1]) {
      const cable = meshOf(model, `main-cable-${side}`);
      const b = new THREE.Box3().setFromObject(cable);
      const size = b.getSize(new THREE.Vector3());
      assert.ok(Math.abs(ft(size.z) * 12 - 36.375) < .1, 'cable wrap diameter 36 3/8 in');
      assert.ok(Math.abs(ft(b.getCenter(new THREE.Vector3()).z) - side * 45) < .05, 'two cables at z = +/-45 ft');
    }
    assert.equal(meshesOf(model, (name) => name === 'main-cable-1' || name === 'main-cable--1').length, 2);
    assert.equal(BRIDGE_ROPE_RADIUS * 24, 2.6875);
    assert.ok(Math.abs(BRIDGE_CABLE_RADIUS * 24 - 36.375) < .001);
    assert.ok(Math.abs(bridgeCableElevation(0) - (746 - 470)) < .01, '470 ft design sag from the 746 ft tower datum');
    const gap = (bridgeCableElevation(0) - bridgeDeckElevation(0)) * .3048;
    assert.ok(gap > 2.5 && gap < 3, `mid-span cable sits ~${gap.toFixed(1)} m above the deck`);
  } finally {
    model.dispose();
  }
});

test('两端锚固长度不对称：南端索尾 583 英尺、北端 215 英尺，索端高度也不同', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const b = new THREE.Box3().setFromObject(meshOf(model, 'main-cable-1'));
    const southTail = -ft(b.min.x) - BRIDGE_END_STATION;
    const northTail = ft(b.max.x) - BRIDGE_END_STATION;
    assert.ok(Math.abs(southTail - 583) < 1, `south anchor tail ${southTail.toFixed(1)} ft`);
    assert.ok(Math.abs(northTail - 215) < 1, `north anchor tail ${northTail.toFixed(1)} ft`);
    assert.ok(southTail > northTail * 2, 'south anchorage sits much farther beyond the deck end');
    assert.ok(Math.abs(bridgeCableElevation(-BRIDGE_END_STATION - 583) - 118) < .1);
    assert.ok(Math.abs(bridgeCableElevation(BRIDGE_END_STATION + 215) - 138) < .1);
  } finally {
    model.dispose();
  }
});

test('每塔桥面以上四道门梁、桥面以下两层 X 交叉撑，表达 1937 年钢桁架制式', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const portals = meshesOf(model, (name) => /^portal-strut-\d+$/.test(name));
    assert.equal(portals.length, 8, 'four portal struts per tower');
    for (const portal of portals) assert.equal(boxesIn(portal).length, 11, 'one beam box plus five stepped brackets per side');
    const towers = ['golden-gate-bridge-c04-c07:south-tower', 'golden-gate-bridge-c04-c07:north-tower'];
    for (const towerName of towers) {
      const tower = model.root.getObjectByName(towerName);
      assert.ok(tower);
      const braces = tower.getObjectByName('struts-5-7-and-two-cross-braces');
      assert.ok(braces instanceof THREE.Mesh);
      const diagonals = boxesIn(braces).filter((box) => box.h > 50 && box.d > 50);
      assert.equal(diagonals.length, 4, 'two deck-support tiers with one X each (2 legs)');
      assert.ok(Math.min(...diagonals.map((box) => box.cy)) > 100 && Math.max(...diagonals.map((box) => box.cy)) < 220);
    }
  } finally {
    model.dispose();
  }
});

test('南塔独有 300×155 英尺椭圆形混凝土防撞圈（高 15 英尺），北塔没有', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const fender = meshOf(model, 'south-fender');
    const b = new THREE.Box3().setFromObject(fender);
    const size = b.getSize(new THREE.Vector3());
    assert.ok(Math.abs(ft(size.z) - 302) < .2, 'outer oval length 302 ft including the 2 ft lip');
    assert.ok(Math.abs(ft(size.x) - 157) < .2, 'outer oval width 157 ft');
    assert.ok(Math.abs(ft(b.max.y) - 15) < .3, 'fender rises 15 ft above the water datum');
    assert.ok(ft(size.z) / ft(size.x) > 1.9, 'clearly an oval, not a circle');
    assert.equal(meshesOf(model, (name) => name === 'north-fender').length, 0, 'the north tower stands on a bare pier');
  } finally {
    model.dispose();
  }
});

test('塔顶主缆中心线维持切线交点 746 英尺，鞍座铸件底面距墩顶 690 英尺 4 英寸', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    assert.ok(Math.abs(bridgeCableElevation(0) - 276) < .01, 'mid-span cable elevation stays 276 ft');
    assert.ok(Math.abs(bridgeCableElevation(BRIDGE_TOWER_STATION) - 743.137) < .05,
      'the rounded saddle keeps the cable center below the 746 ft tangent intersection');
    const left = BRIDGE_TOWER_STATION - 12;
    const right = BRIDGE_TOWER_STATION + 12;
    const slopeLeft = (bridgeCableElevation(left) - bridgeCableElevation(left - 12)) / 12;
    const slopeRight = (bridgeCableElevation(right + 12) - bridgeCableElevation(right)) / 12;
    assert.ok(Math.abs(bridgeCableElevation(left) + slopeLeft * 12 - 746) < .2,
      'the left span cable tangent meets the tower axis at 746 ft');
    assert.ok(Math.abs(bridgeCableElevation(right) - slopeRight * 12 - 746) < .2,
      'the right span cable tangent meets the tower axis at 746 ft');

    const saddles = meshesOf(model, (name) => name.startsWith('cast-steel-saddle-'));
    assert.equal(saddles.length, 4, 'two saddles per tower');
    for (const side of [-1, 1]) {
      const pier = meshOf(model, side < 0 ? 'south-pier' : 'north-pier');
      const pierTop = new THREE.Box3().setFromObject(pier).max.y;
      const saddleBottoms = saddles
        .filter((saddle) => Math.sign(new THREE.Box3().setFromObject(saddle)
          .getCenter(new THREE.Vector3()).x) === side)
        .map((saddle) => new THREE.Box3().setFromObject(saddle).min.y);
      assert.equal(saddleBottoms.length, 2);
      assert.ok(Math.abs(ft(Math.min(...saddleBottoms) - pierTop) - (690 + 4 / 12)) < .05,
        'the saddle casting base is 690 ft 4 in above the pier top');
    }
  } finally {
    model.dispose();
  }
});

test('加劲桁架横梁按 25 英尺节间逐点布置，膝撑每站成对', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    for (const [span, expected] of [[0, 45], [1, 168], [2, 45]] as const) {
      const boxes = boxesIn(meshOf(model, `span-${span}:floorbeams-and-knee-braces`));
      const webs = boxes.filter((box) => box.d > 85 && box.w < 1 && box.h > 7 && box.h < 10);
      assert.equal(webs.length, expected, `${span}: a floorbeam at every 25 ft panel point`);
      const stations = [...new Set(webs.map((box) => Math.round(box.cx * 100) / 100))]
        .sort((a, b) => a - b);
      assert.equal(stations.length, expected);
      for (let i = 1; i < stations.length; i++) {
        assert.ok(Math.abs(stations[i] - stations[i - 1] - 25) < .05, 'floorbeam centre spacing is 25 ft');
      }
      const knees = boxes.filter((box) => box.w > 1 && box.w < 2 && box.h > 10 && box.h < 25
        && box.d > 10 && box.d < 25);
      assert.equal(knees.length, expected * 2, 'two knee braces at every floorbeam');
    }
  } finally {
    model.dispose();
  }
});

test('上弦平面有横向平联，膝撑随每道 25 英尺横梁成对设置', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const upper = meshesOf(model, (name) => name.endsWith(':upper-lateral-bracing'));
    assert.equal(upper.length, 3, 'one top-chord lateral mesh per suspended span');
    for (const [span, expected] of [[0, 45], [1, 168], [2, 45]] as const) {
      const bars = boxesIn(meshOf(model, `span-${span}:upper-lateral-bracing`));
      assert.ok(bars.length > 0);
      for (const bar of bars) {
        assert.ok(bar.d > 80 && bar.d < 95, 'lateral diagonals cross the 90 ft truss width');
        assert.ok(Math.abs(bar.cy - (bridgeDeckElevation(bar.cx) - 2)) < 1.5,
          'lateral bracing stays in the top-chord plane, about 2 ft below the deck');
      }
      const floors = boxesIn(meshOf(model, `span-${span}:floorbeams-and-knee-braces`));
      const knees = floors.filter((box) => box.w > 1 && box.w < 2 && box.h > 10 && box.h < 25
        && box.d > 10 && box.d < 25);
      assert.equal(knees.length, expected * 2, 'knee braces are present at every 25 ft floorbeam');
    }
  } finally {
    model.dispose();
  }
});
