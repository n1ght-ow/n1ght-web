import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('El Castillo exposes all 91 treads on each face and has a two-room temple', () => {
  const model = buildArchitectureModel('chichen-itza');
  model.root.updateMatrixWorld(true);
  const parts = model.root.children;
  const scale = new THREE.Vector3(1, 1, 50.5 / 55.5);
  const stairs = parts.filter((part) => part.name.includes('stair treads') || part.name.includes('stone variations'));
  const stairStart = 3.43;
  const stairRun = (stairStart - 1.114) / 91;
  const pyramidRise = 6.5 * 24 / 55.5;
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const vertical = new THREE.Vector3(0, 1, 0);
  assert.equal(stairs.length, 8);

  for (let side = 0; side < 4; side++) {
    const angle = side * Math.PI / 2;
    for (let step = 0; step < 91; step++) {
      const radius = stairStart - (step + .5) * stairRun;
      ray.set(new THREE.Vector3(0, 5, radius).applyAxisAngle(vertical, angle).multiply(scale), down);
      const tread = ray.intersectObjects(stairs)[0];
      assert.ok(tread, `face ${side}, tread ${step + 1}`);
      const height = .085 + (step + 1) * pyramidRise / 91;
      assert.ok(Math.abs(tread.point.y - height) < 0.00001);
      assert.ok(Math.abs(ray.intersectObjects(parts)[0].point.y - height) < 0.00001,
        `terrace or a backing mesh occludes tread ${step + 1} on face ${side}`);
    }
  }

  const temple = model.root.getObjectByName('Temple / four passages, lintels and interior partition');
  assert.ok(temple);
  for (let side = 0; side < 4; side++) {
    const angle = side * Math.PI / 2;
    const y = .085 + pyramidRise + .13;
    ray.set(new THREE.Vector3(0, y, 1.85).applyAxisAngle(vertical, angle),
      new THREE.Vector3(0, 0, -1).applyAxisAngle(vertical, angle));
    assert.ok(ray.intersectObject(temple).every((hit) => hit.distance > 1.17), `face ${side} entry clears masonry`);
  }
  ray.set(new THREE.Vector3(.19, .085 + pyramidRise + .13, 1.85), new THREE.Vector3(0, 0, -1));
  const shelteredWall = ray.intersectObject(temple)[0];
  assert.ok(shelteredWall.point.z / scale.z > .22 && shelteredWall.point.z / scale.z < .25, 'north portico has a recessed partition');
  model.dispose();
});
