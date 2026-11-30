import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Petra exposes four vestibule treads, seven portal treads and the threshold cavity', () => {
  const model = buildArchitectureModel('petra-treasury');
  try {
    model.root.updateMatrixWorld(true);
    const treads = model.root.getObjectByName('petra-treasury:c03-four-vestibule-and-seven-portal-treads');
    assert.ok(treads);
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const at = (x: number, z: number) => {
      ray.set(new THREE.Vector3(x / 6.5, .55, z / 6.5), down);
      return ray.intersectObject(treads, false)[0];
    };
    for (let i = 0; i < 4; i++) {
      const hit = at(0, 1.45 - .31 * i);
      assert.ok(hit && Math.abs(hit.point.y * 6.5 - (.18 + .24 * (i + 1))) < 1e-5);
    }
    for (let i = 0; i < 7; i++) {
      const hit = at(0, -3.21 - .38 * i);
      assert.ok(hit && Math.abs(hit.point.y * 6.5 - (1.05 + .253 * (i + 1))) < 1e-5);
    }
    assert.equal(at(0, -6.13), undefined);
    const edge = at(.18, -6.13);
    assert.ok(edge && Math.abs(edge.point.y * 6.5 - 2.83) < 1e-5);
    ray.set(new THREE.Vector3(0, .55, -6.13 / 6.5), down);
    const cavity = ray.intersectObject(model.root, true)[0];
    assert.ok(cavity && cavity.point.y * 6.5 < 2.59);
  } finally {
    model.dispose();
  }
});
