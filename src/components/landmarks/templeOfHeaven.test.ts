import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Hall of Prayer has eight uninterrupted nine-step stairs on all three terraces', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  const radii = [90.3, 79.3, 68.2].map((diameter) => diameter * 5.18 / 90.3);
  const courseHeight = 5.2 * (10.36 / 90.3) / 3;
  try {
    model.root.updateMatrixWorld(true);
    const stairs: THREE.Object3D[] = [];
    model.root.traverse((object) => {
      if (/^temple-of-heaven:c0[13]-(treads|platform)/.test(object.name)) stairs.push(object);
    });
    assert.equal(stairs.length, 8 * 3 + 3);
    const origin = new THREE.Vector3();
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0));
    for (const [tier, radius] of radii.entries()) {
      for (let side = 0; side < 8; side++) {
        const yaw = side * Math.PI / 4;
        const lane = side % 4 === 0 ? .25 : 0;
        for (let i = 0; i < 9; i++) {
          origin.set(lane, 1.5, radius + .355 - (i + .5) * .39 / 9);
          origin.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
          ray.ray.origin.copy(origin);
          const [hit] = ray.intersectObjects(stairs, false);
          const expected = courseHeight * (tier + (i + 1) / 9);
          assert.ok(hit && Math.abs(hit.point.y - expected) < 1e-5, `tier ${tier + 1}, side ${side}, tread ${i + 1}`);
        }
      }
    }
  } finally {
    model.dispose();
  }
});
