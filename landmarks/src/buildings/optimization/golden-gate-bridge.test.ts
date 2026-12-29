import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import {
  BRIDGE_FEET_TO_SCENE, BRIDGE_TOWER_STATION, bridgeDeckElevation,
} from '../goldenGateBridge';

const FEET = BRIDGE_FEET_TO_SCENE;
const ft = (sceneUnits: number) => sceneUnits / FEET;

type Model = ReturnType<typeof buildArchitectureModel>;
type BoxProxy = { w: number; h: number; d: number; cx: number; cy: number; cz: number };

function mesh(model: Model, name: string) {
  const object = model.root.getObjectByName(name);
  assert.ok(object, `missing part: ${name}`);
  return object as THREE.Object3D;
}

function trianglesOf(object: THREE.Object3D) {
  const result: number[] = [];
  object.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const g = part.geometry;
    result.push((g.index ? g.index.count : g.attributes.position.count) / 3);
  });
  return result;
}

/** One merged BoxGeometry keeps 24 indexed vertices per source bar/box. */
function boxesIn(object: THREE.Object3D): BoxProxy[] {
  const out: BoxProxy[] = [];
  object.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const g = part.geometry;
    const pos = g.getAttribute('position');
    const per = g.index ? 24 : 36;
    for (let b = 0; b < Math.floor(pos.count / per); b++) {
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      const sample = new THREE.Vector3();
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
  });
  return out;
}

test('下层横向支撑：三个悬吊跨的每个 50 英尺桥面板间都有贯通全桥宽的交叉斜杆', (t) => {
  const model = buildArchitectureModel('golden-gate-bridge');
  t.after(() => model.dispose());
  const counts: number[] = [];
  const spans = [[-3225, -2100], [-2100, 2100], [2100, 3225]];
  for (const span of [0, 1, 2]) {
    const lateral = mesh(model, `span-${span}:lower-lateral-bracing`);
    const boxes = boxesIn(lateral);
    counts.push(boxes.length);
    assert.equal(boxes.length % 2, 0, 'every bay carries two crossed diagonals');
    for (const bar of boxes) {
      assert.ok(Math.abs(bar.cz) < .5, 'each diagonal crosses the deck centreline');
      assert.ok(bar.d > 88 && bar.d < 93, `diagonal spans between the two bottom chords (${bar.d.toFixed(1)} ft)`);
      assert.ok(bar.h < 5, 'the lateral system lies flat in the bottom chord plane');
    }
    // The bottom chord is 2.1 ft deep and centred 27 ft below the deck. The
    // crossed bars stay within one bar thickness of that global envelope.
    const bounds = new THREE.Box3().setFromObject(lateral);
    const [start, finish] = spans[span];
    const deckSamples = [start, (start + finish) / 2, finish].map(bridgeDeckElevation);
    const lowDeck = Math.min(...deckSamples);
    const highDeck = Math.max(...deckSamples);
    assert.ok(ft(bounds.min.y) > lowDeck - 29 && ft(bounds.min.y) < lowDeck - 26,
      'lowest bracing follows the lower end of the span inside the stiffening truss');
    assert.ok(ft(bounds.max.y) > highDeck - 29 && ft(bounds.max.y) < highDeck - 25.2,
      'bracing rises with the deck but never reaches the roadway slab');
  }
  assert.equal(counts[1], 168, '84 main span bays x 2 diagonals');
  assert.equal(counts[0], 46, '23 south side span bays (including the short end panels)');
  assert.equal(counts[2], 46, '23 north side span bays');
});

test('桥下竖向射线：节间中心命中下层斜杆，横梁站位在中心留出透空', (t) => {
  const model = buildArchitectureModel('golden-gate-bridge');
  t.after(() => model.dispose());
  const lateral = mesh(model, 'span-1:lower-lateral-bracing') as THREE.Mesh;
  const ray = new THREE.Raycaster();
  const up = new THREE.Vector3(0, 1, 0);
  for (const station of [-2075, -1575, -25, 975, 2075]) {
    const deck = bridgeDeckElevation(station);
    ray.set(new THREE.Vector3(station * FEET, (deck - 60) * FEET, 0), up);
    ray.far = 100 * FEET;
    const hits = ray.intersectObject(lateral, false);
    assert.ok(hits.length > 0, `bay at ${station} should carry lower lateral bracing`);
    const hit = ft(hits[0].point.y);
    assert.ok(hit > deck - 29.5 && hit < deck - 25, `bay at ${station} hit the bottom chord plane at ${hit.toFixed(1)} ft`);
  }
  // Floor beams stand every 50 ft; at a station the X diagonals meet the
  // bottom chords at +-45 ft, so the centreline remains open on a ray.
  ray.set(new THREE.Vector3(-2050 * FEET, (bridgeDeckElevation(-2050) - 60) * FEET, 0), up);
  ray.far = 100 * FEET;
  assert.equal(ray.intersectObject(lateral, false).length, 0,
    'the X-bracing is a bay lattice, not a solid slab across the centreline');
});

test('2001-03 公共安全栏杆按区局标准升至 4 英尺 6 英寸并补水平索', (t) => {
  const model = buildArchitectureModel('golden-gate-bridge');
  t.after(() => model.dispose());

  for (const post of boxesIn(mesh(model, 'sidewalk-handrail-posts')).filter((box) => Math.abs(box.cx) < 8)) {
    const deck = bridgeDeckElevation(post.cx);
    assert.ok(Math.abs(post.h - 4.5) < .1, 'public safety railing posts are 4 ft 6 in high');
    assert.ok(Math.abs(post.cy + post.h / 2 - deck - 4.5) < .12, 'post heads land at 4.5 ft above the deck');
  }

  const innerRails = boxesIn(mesh(model, 'span-1:railings'))
    .filter((box) => Math.abs(box.cz) > 30 && Math.abs(box.cz) < 32 && box.w > 20);
  const heights = innerRails
    .filter((box) => Math.abs(box.cx) < 30)
    .map((box) => box.cy - bridgeDeckElevation(box.cx));
  assert.ok(Math.max(...heights) > 4.3 && Math.max(...heights) < 4.55, 'the rub rail is at 4 ft 6 in');

  const cables = boxesIn(mesh(model, 'span-1:public-safety-cables'));
  assert.ok(cables.length > 300, 'horizontal cable infill runs the whole main span');
  const cableHeights = [...cables, ...innerRails]
    .filter((box) => Math.abs(box.cx) < 30)
    .map((box) => (box.cy - bridgeDeckElevation(box.cx)).toFixed(1));
  for (const expected of ['0.9', '2.7', '3.6', '1.9', '4.4']) {
    assert.ok(cableHeights.some((value) => Math.abs(Number(value) - Number(expected)) < .15),
      `horizontal rail/cable at ${expected} ft above the deck`);
  }
});

test('两座塔的顶部门梁中央都有参考照片可见的圆筒与细杆，且安放在 727 英尺门梁顶', (t) => {
  const model = buildArchitectureModel('golden-gate-bridge');
  t.after(() => model.dispose());
  let drums = 0;
  for (const side of [-1, 1] as const) {
    const towerName = side < 0 ? 'golden-gate-bridge-c04-c07:south-tower' : 'golden-gate-bridge-c04-c07:north-tower';
    const drum = mesh(model, towerName).getObjectByName('tower-crown-drum') as THREE.Mesh;
    assert.ok(drum instanceof THREE.Mesh, 'each tower carries its own crown drum');
    drums++;
    const bounds = new THREE.Box3().setFromObject(drum);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(Math.abs(ft(center.x) - side * BRIDGE_TOWER_STATION) < .2, 'the drum is centred between the legs');
    assert.ok(Math.abs(ft(center.z)) < .2);
    assert.ok(ft(bounds.min.y) > 726 && ft(bounds.min.y) < 727.5,
      'the drum sits on top of the 727 ft top portal strut');
    assert.ok(ft(size.x) > 13 && ft(size.x) < 15, 'drum diameter matches the visible crown cylinder (~14 ft)');
    assert.ok(ft(bounds.max.y) > 748.7 && ft(bounds.max.y) < 749.5, 'thin mast rises just above the 746 ft saddle line');
    const ray = new THREE.Raycaster(
      new THREE.Vector3(center.x, 733.8 * FEET, 20 * FEET),
      new THREE.Vector3(0, 0, -1),
    );
    assert.ok(ray.intersectObject(drum, false).length > 0, 'a ray across the bridge hits the drum face');
    assert.ok(trianglesOf(drum).reduce((sum, count) => sum + count, 0) > 0);
  }
  assert.equal(drums, 2, 'one drum per tower, not a single shared floating mesh');
});
