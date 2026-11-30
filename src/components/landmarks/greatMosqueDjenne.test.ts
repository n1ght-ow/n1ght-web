import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Djenné carries rounded mud caps and projecting palm beams across the reference facades', () => {
  const model = buildArchitectureModel('great-mosque-djenne');
  try {
    model.root.updateMatrixWorld(true);
    const bodies = model.root.getObjectByName('great-mosque-djenne:c03-c07-buttresses-and-parapet-tips');
    const caps = model.root.getObjectByName('great-mosque-djenne:c03-rounded-mud-buttress-caps');
    const torons = model.root.getObjectByName('great-mosque-djenne:c06-palm-toron-wall-and-tower-batches');
    assert.ok(bodies && caps && torons);
    assert.ok(caps instanceof THREE.Mesh);
    assert.ok(caps.geometry.getAttribute('position').count > 3500,
      'the east-wall and side-wall buttresses should retain distinct rounded mud caps');
    const bodyBounds = new THREE.Box3().setFromObject(bodies);
    const capBounds = new THREE.Box3().setFromObject(caps);
    assert.ok(capBounds.max.y > bodyBounds.max.y + .10);

    assert.ok(torons instanceof THREE.Mesh);
    assert.ok(torons.geometry.getAttribute('position').count > 8000,
      'torons should extend across the qibla, tower and long side-wall facades');
    const toronBounds = new THREE.Box3().setFromObject(torons);
    assert.ok(toronBounds.max.x - toronBounds.min.x > 5.2);
    assert.ok(toronBounds.max.z - toronBounds.min.z > 5.2);
    assert.ok(toronBounds.min.y > .25 && toronBounds.max.y < 1.85);
  } finally {
    model.dispose();
  }
});
