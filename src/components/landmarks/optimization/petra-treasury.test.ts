import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// The Treasury builder works in a unit of 6.5 m; assertions convert back to
// metres so they can be compared directly with the published dimensions.
const U = 6.5;
type Built = ReturnType<typeof buildArchitectureModel>;

function load() {
  const model = buildArchitectureModel('petra-treasury');
  model.root.updateMatrixWorld(true);
  return model;
}

function mesh(model: Built, name: string) {
  const object = model.root.getObjectByName(`petra-treasury:${name}`);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${name}`);
  return object;
}

function boxM(model: Built, name: string) {
  const box = new THREE.Box3().setFromObject(mesh(model, name));
  return { min: box.min.clone().multiplyScalar(U), max: box.max.clone().multiplyScalar(U) };
}

const down = new THREE.Vector3(0, -1, 0);
const intoFacade = new THREE.Vector3(0, 0, -1);

function frontHit(model: Built, xm: number, ym: number) {
  const ray = new THREE.Raycaster(new THREE.Vector3(xm / U, ym / U, 4), intoFacade);
  const hit = ray.intersectObject(model.root, true)[0];
  return hit ? { name: hit.object.name.replace('petra-treasury:', ''), z: hit.point.z * U } : undefined;
}

function topHit(model: Built, xm: number, zm: number, fromMetres = 5) {
  const ray = new THREE.Raycaster(new THREE.Vector3(xm / U, fromMetres / U, zm / U), down);
  const hit = ray.intersectObject(model.root, true)[0];
  return hit ? { name: hit.object.name.replace('petra-treasury:', ''), y: hit.point.y * U } : undefined;
}

test('下层岩壁退到柱身之后：四根回接柱与岩壁间有净空，第2/5柱的窄竖带重新露出', () => {
  const model = load();
  try {
    const backing = boxM(model, 'c03-carved-continuous-lower-wall');
    assert.ok(Math.abs(backing.max.z + 1.32) < 0.03, 'the backing face now sits 1.32 m behind the column axes');
    assert.ok(backing.max.z - backing.min.z > 2.1, 'the backing keeps its 2.18 m thickness');
    // The old face was at -0.23 m in the middle of the order and at -0.045 m in
    // the outer bays; one ray test at each bay pins the new continuous face.
    for (const x of [-10.2, -4.87, 4.87, 10.2]) {
      const hit = frontHit(model, x, 7);
      assert.equal(hit?.name, 'c03-carved-continuous-lower-wall', `open bay at x=${x} is backed by the rock face`);
      assert.ok(Math.abs(hit!.z + 1.32) < 0.03, `the wall plane is continuous at x=${x}`);
    }

    const shafts = mesh(model, 'c02-six-lower-shafts');
    const position = shafts.geometry.getAttribute('position');
    const vertex = new THREE.Vector3();
    for (const centre of [-6.83, -2.91, 3.08, 6.91]) {
      let rear = Infinity;
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(shafts.matrixWorld).multiplyScalar(U);
        if (Math.abs(vertex.x - centre) > 1 || vertex.y < 4 || vertex.y > 7) continue;
        rear = Math.min(rear, vertex.z);
      }
      assert.ok(Number.isFinite(rear), 'the column cluster has vertices');
      assert.ok(rear - backing.max.z > 0.4,
        `shaft at x=${centre} stands clear of the wall (cream ${rear.toFixed(2)} m, wall ${backing.max.z.toFixed(2)} m)`);
    }

    const returns = boxM(model, 'c02-outer-shafts-and-four-rock-returns');
    assert.ok(returns.min.z < -1.28, 'returns now start at the recessed rock face');
    assert.ok(returns.max.z > -0.3, 'returns were buried flush behind the old -0.23 m face');
  } finally {
    model.dispose();
  }
});

test('台基自下而上整幅落地并托住两根三分之四外柱，前庭之外不再悬空', () => {
  const model = load();
  try {
    for (const x of [-10.2, -8.2, 8.2, 10.2]) {
      const hit = topHit(model, x, -0.2, 3);
      assert.equal(hit?.name, 'c03-vestibule-and-rock-reveals', `the podium top reaches the outer bay at x=${x}`);
      assert.ok(Math.abs(hit!.y - 1.05) < 0.02, 'podium top matches the 1.05 m forecourt');
    }
    // the 14 m wide approach still ends at x=+-7 m, so beyond it the podium is
    // the only walkable surface and the old side walls cannot hover below it
    for (const x of [-7.3, 7.3]) {
      assert.ok(Math.abs((topHit(model, x, 1.0, 3)?.y ?? -1) - 0.18) < 0.02,
        'outside the approach stairs the ground is unchanged');
    }
    const podium = boxM(model, 'c03-vestibule-and-rock-reveals');
    assert.ok(podium.min.y < 0.2, 'the podium reaches the ground datum');
  } finally {
    model.dispose();
  }
});

test('顶部与前庭之间补齐了落脚平台，门槛板前缘接上第七级门阶', () => {
  const model = load();
  try {
    // Before this round a 0.385 m strip at z=0.20..0 dropped 0.87 m to the
    // ground between the top approach tread and the forecourt.
    for (const [x, z] of [[0, 0.2], [0, 0], [4.6, 0.2], [5.5, 0]] as const) {
      const hit = topHit(model, x, z);
      assert.equal(hit?.name, 'c03-four-vestibule-and-seven-portal-treads', 'the top landing is part of the tread batch');
      assert.ok(Math.abs(hit!.y - 1.05) < 0.02, 'the landing is at forecourt datum, not the 0.18 m ground');
    }
    assert.ok(Math.abs(topHit(model, 0, 0.52)!.y - 1.14) < 0.02, 'the four approach treads keep their documented levels');

    // The old threshold plate stopped at z=-5.88 and left a 0.20 m slot to the
    // last portal step (back edge z=-5.68); both now carry the 2.83 m surface.
    for (const x of [-2.5, 0, 2.5]) {
      const hit = topHit(model, x, -5.75, 9);
      assert.equal(hit?.name, 'c03-four-vestibule-and-seven-portal-treads');
      assert.ok(Math.abs(hit!.y - 2.83) < 0.02, 'threshold plate and top portal step meet at the same level');
    }
    assert.ok(Math.abs(topHit(model, 4.6, -5.75, 9)!.y - 1.05) < 0.02, 'the threshold plate stays 5.68 m wide');

    // The 33 cm libation hole through the new plate must still be open.
    const treads = mesh(model, 'c03-four-vestibule-and-seven-portal-treads');
    const ray = new THREE.Raycaster();
    for (const x of [-0.13, 0, 0.13]) {
      ray.set(new THREE.Vector3(x / U, 0.55, -6.13 / U), down);
      assert.equal(ray.intersectObject(treads, false).length, 0, 'hole centre stays open');
    }
    for (const x of [-0.18, 0.18]) {
      ray.set(new THREE.Vector3(x / U, 0.55, -6.13 / U), down);
      assert.ok(ray.intersectObject(treads, false).length > 0, 'the rim stays closed just outside the 33 cm hole');
    }
  } finally {
    model.dispose();
  }
});

test('戴奥斯库里浮雕随岩壁一起后退，仍从新墙面凸出并被读为浅浮雕', () => {
  const model = load();
  try {
    const relief = boxM(model, 'c05-dioscuri-horse-and-rider-reliefs');
    const wall = boxM(model, 'c03-carved-continuous-lower-wall');
    assert.ok(relief.min.z < -1.5, 'the relief backing moved with the wall (was z=-0.57)');
    assert.ok(relief.max.z > wall.max.z + 0.2, 'the relief still stands at least 20 cm proud of the wall');
    const hit = frontHit(model, 9.16, 6);
    assert.ok(hit?.name.startsWith('c05-dioscuri'), 'the rider reads first on a front sight line');
    assert.ok(hit!.z > wall.max.z && hit!.z < -0.8, 'the hit sits between the new wall and the old relief plane');
    const bay = boxM(model, 'c05-weathered-relief-bays');
    assert.ok(bay.max.z < wall.max.z, 'the old weathered panel boxes no longer float in front of the recessed wall');
  } finally {
    model.dispose();
  }
});

test('崖顶岩肩去掉规则褶皱：留下宽缓起伏和一处浅侵蚀洼地', () => {
  const model = load();
  try {
    const cliff = mesh(model, 'c01-continuous-cliff-and-side-cuts');
    const position = cliff.geometry.getAttribute('position');
    const vertex = new THREE.Vector3();
    let crest = 0;
    let midPan = 0;
    let eastCrest = 0;
    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(cliff.matrixWorld).multiplyScalar(U);
      if (vertex.y > crest) crest = vertex.y;
      if (vertex.x > 18 && vertex.x < 20) {
        if (vertex.z > -1) eastCrest = Math.max(eastCrest, vertex.y);
        if (vertex.z > -9 && vertex.z < -4) midPan = Math.max(midPan, vertex.y);
      }
    }
    assert.ok(crest > 41.5, 'the cliff still rises above the documented 39.5 m facade');
    assert.ok(eastCrest > 43.5, 'the eastern shoulder keeps its height');
    assert.ok(eastCrest - midPan > 0.4,
      'the broad erosion pan lowers the middle of the cap behind the eastern shoulder');
    const bounds = boxM(model, 'c01-continuous-cliff-and-side-cuts');
    assert.ok(bounds.max.y > 45 && bounds.max.y < 46, 'the crest does not overshoot its previous 45.6 m envelope');
  } finally {
    model.dispose();
  }
});
