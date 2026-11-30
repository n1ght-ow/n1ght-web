import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Elizabeth Tower has four recessed seven-metre dials with 324 panes each', () => {
  const model = buildArchitectureModel('elizabeth-tower');
  const metres = 96.3 / 7.7475;
  try {
    const bounds = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(bounds.max.y * metres - 96.3) < .01);
    for (let face = 0; face < 4; face++) {
      const mesh = model.root.getObjectByName(`elizabeth-tower:c05-face-${face}-324-panes`);
      assert.ok(mesh instanceof THREE.Mesh);
      assert.equal(mesh.userData.paneCount, 324);
      const dial = new THREE.Box3().setFromObject(mesh);
      const size = dial.getSize(new THREE.Vector3());
      assert.ok(Math.abs((face % 2 === 0 ? size.x : size.z) * metres - 7) < .07);
      assert.ok(Math.abs(dial.getCenter(new THREE.Vector3()).y * metres - 55) < .04);
    }
  } finally {
    model.dispose();
  }
});
