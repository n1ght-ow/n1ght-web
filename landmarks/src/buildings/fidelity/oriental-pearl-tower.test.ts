import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';
import { OPT_UNIT } from '../orientalPearlTower';

const PREFIX = 'oriental-pearl-tower:';
const toM = (world: number) => world / OPT_UNIT;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('oriental-pearl-tower');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const obj = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(obj, `missing mesh ${suffix}`);
  assert.ok(obj instanceof THREE.Mesh, `${suffix} must be a THREE.Mesh`);
  return obj;
}

function boxOf(obj: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(obj);
}

/** Connected components of a mesh welded by quantized world-space position. */
function componentBoxes(mesh: THREE.Mesh): THREE.Box3[] {
  const pos = mesh.geometry.getAttribute('position');
  const idx = mesh.geometry.index;
  const parent = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) parent[i] = i;
  const find = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    let c = x;
    while (c !== r) {
      const next = parent[c];
      parent[c] = r;
      c = next;
    }
    return r;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const map = new Map<string, number>();
  const v = new THREE.Vector3();
  const world = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    world[i * 3] = v.x;
    world[i * 3 + 1] = v.y;
    world[i * 3 + 2] = v.z;
    const key = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
    const prev = map.get(key);
    if (prev === undefined) map.set(key, i);
    else union(i, prev);
  }
  const triCount = Math.floor((idx ? idx.count : pos.count) / 3);
  for (let i = 0; i < triCount * 3; i += 3) {
    const a = idx ? idx.getX(i) : i;
    const b = idx ? idx.getX(i + 1) : i + 1;
    const c = idx ? idx.getX(i + 2) : i + 2;
    union(a, b);
    union(b, c);
  }
  const boxes = new Map<number, THREE.Box3>();
  for (let i = 0; i < pos.count; i++) {
    const r = find(i);
    let b = boxes.get(r);
    if (!b) {
      b = new THREE.Box3();
      boxes.set(r, b);
    }
    b.expandByPoint(new THREE.Vector3(world[i * 3], world[i * 3 + 1], world[i * 3 + 2]));
  }
  return [...boxes.values()];
}

test('东方明珠总高 468 m、圆形塔座外径 158.4 m 且平齐落地于 y=0', () => {
  withModel((model) => {
    const full = boxOf(model.root);
    const size = full.getSize(new THREE.Vector3());
    assert.ok(Math.abs(toM(size.y) - 468.0) < 0.8, `height=${toM(size.y).toFixed(2)}m`);
    assert.ok(Math.abs(toM(size.x) - 158.4) < 1.2, `diameterX=${toM(size.x).toFixed(2)}m`);
    assert.ok(Math.abs(toM(size.z) - 158.4) < 1.2, `diameterZ=${toM(size.z).toFixed(2)}m`);
    assert.ok(full.min.y >= -0.02 && full.min.y <= 0.02, `minY=${full.min.y.toFixed(4)}`);
  });
});

test('三大主球体尺寸与标高精确：下球 Ø50(68–118 m)、上球 Ø45(250–295 m)、太空舱 Ø16(334–350 m)', () => {
  withModel((model) => {
    const lowerCaps = boxOf(part(model, 'c03-lower-sphere-silver-caps'));
    const lowerBands = boxOf(part(model, 'c03-lower-sphere-magenta-bands'));
    const lowerSize = lowerBands.getSize(new THREE.Vector3());
    assert.ok(Math.abs(toM(lowerCaps.min.y) - 68.0) < 0.6);
    assert.ok(Math.abs(toM(lowerCaps.max.y) - 118.0) < 0.6);
    assert.ok(Math.abs(toM(lowerSize.x) - 50.0) < 1.2, `lower Ø=${toM(lowerSize.x).toFixed(2)}m`);

    const upperSilver = boxOf(part(model, 'c05-upper-sphere-silver'));
    const upperSize = upperSilver.getSize(new THREE.Vector3());
    assert.ok(Math.abs(toM(upperSilver.min.y) - 250.0) < 0.6);
    assert.ok(Math.abs(toM(upperSilver.max.y) - 295.4) < 0.8);
    assert.ok(Math.abs(toM(upperSize.x) - 45.0) < 2.2, `upper collar Ø=${toM(upperSize.x).toFixed(2)}m`);

    const capsule = boxOf(part(model, 'c06-capsule-silver-caps'));
    const capsuleSize = capsule.getSize(new THREE.Vector3());
    assert.ok(Math.abs(toM(capsule.min.y) - 334.0) < 0.6);
    assert.ok(Math.abs(toM(capsule.max.y) - 350.0) < 0.6);
    assert.ok(Math.abs(toM(capsuleSize.x) - 16.0) < 1.0, `capsule Ø=${toM(capsuleSize.x).toFixed(2)}m`);
  });
});

test('三竖筒(60°/180°/300°)与三斜撑(0°/120°/240°)严格错开 60°，节点球与旅馆球均为银灰金属且接缝环紧贴球体', () => {
  withModel((model) => {
    const shafts = part(model, 'c02-three-vertical-shafts');
    const shaftBoxes = componentBoxes(shafts);
    assert.equal(shaftBoxes.length, 3, '3 vertical shafts');
    const shaftAngles = shaftBoxes.map((b) => {
      const c = b.getCenter(new THREE.Vector3());
      assert.ok(Math.abs(toM(Math.hypot(c.x, c.z)) - 11.2) < 0.35);
      return (Math.atan2(c.x, c.z) * 180) / Math.PI;
    });

    const legs = part(model, 'c02-three-slanted-legs');
    const legBoxes = componentBoxes(legs);
    assert.equal(legBoxes.length, 3, '3 slanted legs');
    for (const lb of legBoxes) {
      assert.ok(lb.min.y >= -0.01 && lb.min.y <= 0.01, `leg bottom grounded minY=${lb.min.y}`);
    }
    const legAngles = legBoxes.map((b) => {
      const c = b.getCenter(new THREE.Vector3());
      return (Math.atan2(c.x, c.z) * 180) / Math.PI;
    });
    for (const la of legAngles) {
      const minSep = Math.min(
        ...shaftAngles.map((sa) => {
          const d = Math.abs(la - sa) % 360;
          return Math.min(d, 360 - d);
        }),
      );
      assert.ok(Math.abs(minSep - 60) < 3.0, `leg/shaft stagger ${minSep.toFixed(1)}°`);
    }

    // 3 silver node spheres + 3 inner return struts + skin-tight seams
    const nodes = part(model, 'c02-silver-node-spheres');
    const nodeBoxes = componentBoxes(nodes);
    assert.equal(nodeBoxes.length, 3);
    for (const nb of nodeBoxes) {
      const ns = nb.getSize(new THREE.Vector3());
      assert.ok(Math.abs(toM(ns.x) - 11.6) < 0.4, `node Ø=${toM(ns.x).toFixed(2)}m`);
      assert.ok(Math.abs(toM(nb.getCenter(new THREE.Vector3()).y) - 36.5) < 0.5);
    }
    const nodeSeams = part(model, 'c02-node-sphere-seams');
    const nodeSeamBoxes = componentBoxes(nodeSeams);
    assert.equal(nodeSeamBoxes.length, 9, '3 hoops × 3 node spheres');
    for (const sb of nodeSeamBoxes) {
      const d = Math.max(toM(sb.getSize(new THREE.Vector3()).x), toM(sb.getSize(new THREE.Vector3()).z));
      assert.ok(d <= 12.2, `node seam hoop oversized: Ø=${d.toFixed(2)}m`);
    }
    const nodeMat = nodes.material as THREE.MeshStandardMaterial;
    assert.ok(nodeMat.metalness > 0.5, 'node spheres must be silver metal');

    const struts = part(model, 'c02-inner-return-struts');
    assert.equal(componentBoxes(struts).length, 3, '3 inner return struts');

    // 5 silver hotel spheres + skin-tight seams
    const hotels = part(model, 'c04-five-hotel-spheres-silver');
    const hotelBoxes = componentBoxes(hotels);
    assert.equal(hotelBoxes.length, 5);
    const ys = hotelBoxes.map((b) => toM(b.getCenter(new THREE.Vector3()).y)).sort((a, b) => a - b);
    assert.ok(ys[0] > 135 && ys[4] < 240);
    for (const hb of hotelBoxes) {
      assert.ok(Math.abs(toM(hb.getSize(new THREE.Vector3()).x) - 12.0) < 0.5);
    }
    const hotelSeams = part(model, 'c04-five-hotel-spheres-seams');
    const hotelSeamBoxes = componentBoxes(hotelSeams);
    assert.equal(hotelSeamBoxes.length, 10, '2 hoops × 5 hotel spheres');
    for (const sb of hotelSeamBoxes) {
      const d = Math.max(toM(sb.getSize(new THREE.Vector3()).x), toM(sb.getSize(new THREE.Vector3()).z));
      assert.ok(d <= 12.5, `hotel seam hoop oversized: Ø=${d.toFixed(2)}m`);
    }
    const hotelMat = hotels.material as THREE.MeshStandardMaterial;
    assert.ok(hotelMat.metalness > 0.5, 'hotel spheres must be silver metal');
  });
});

test('259 m 玻璃环廊外挑且透明，单筒颈段位于 295–334 m，118 m 四段天线含两座平台直抵 468 m', () => {
  withModel((model) => {
    const skywalk = part(model, 'c05-upper-sphere-skywalk-glass');
    const sMat = skywalk.material as THREE.MeshStandardMaterial;
    assert.equal(sMat.transparent, true);
    const sBox = boxOf(skywalk);
    assert.ok(Math.abs(toM(sBox.min.y) - 258.5) < 0.4);
    assert.ok(Math.abs(toM(sBox.max.y) - 261.6) < 0.4);
    const neck = boxOf(part(model, 'c06-neck-lower-concrete'));
    assert.ok(Math.abs(toM(neck.min.y) - 295.0) < 0.4);
    const shafts = boxOf(part(model, 'c02-three-vertical-shafts'));
    assert.ok(toM(shafts.max.y) < 295.0, '3 shafts terminate inside upper sphere');

    const mast = boxOf(part(model, 'c07-mast-lower-steel-lattice'));
    const beacon = boxOf(part(model, 'c07-mast-mid-beacon-ring'));
    const tip = boxOf(part(model, 'c07-mast-lightning-rod-tip'));
    assert.ok(Math.abs(toM(mast.min.y) - 349.6) < 0.8);
    assert.ok(Math.abs(toM(beacon.getCenter(new THREE.Vector3()).y) - 412.0) < 1.0, 'Platform 2 beacon near 412 m');
    assert.ok(Math.abs(toM(tip.max.y) - 468.0) < 0.4, `tip maxY=${toM(tip.max.y).toFixed(2)}m`);

    // Verify display modes & night glow toggle
    const mag = part(model, 'c05-upper-sphere-magenta-dome').material as THREE.MeshStandardMaterial;
    model.applyNightGlow(0);
    const dayGlow = mag.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(mag.emissiveIntensity > dayGlow * 5, 'magenta glass lights up at night');
    model.applyDisplayMode('maquette');
    model.applyDisplayMode('wireframe');
    model.applyDisplayMode('standard');
  });
});
