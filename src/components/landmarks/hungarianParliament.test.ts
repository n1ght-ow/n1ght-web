import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Hungarian Parliament keeps the 268 m envelope, sixteen dome bays and its ornate roofscape', () => {
  const model = buildArchitectureModel('hungarian-parliament');
  try {
    model.root.updateMatrixWorld(true);
    const envelope = model.root.getObjectByName('hungarian-parliament:c02-four-storey-envelope-and-courtyard-outline');
    const drum = model.root.getObjectByName('hungarian-parliament:c06-sixteen-sided-open-drum');
    const flying = model.root.getObjectByName('hungarian-parliament:c07-dome-flying-buttress-ring');
    const gablets = model.root.getObjectByName('hungarian-parliament:c08-roof-gablets-rosettes-and-parapet-statues');
    const ribs = model.root.getObjectByName('hungarian-parliament:c06-cupola-copper-ribs');
    assert.ok(envelope && drum && flying && gablets && ribs);

    const envelopeBounds = new THREE.Box3().setFromObject(envelope);
    assert.ok(Math.abs((envelopeBounds.max.x - envelopeBounds.min.x) * 26 - 268) < .1);
    assert.ok(flying instanceof THREE.Mesh && flying.geometry.getAttribute('position').count > 2000);
    assert.ok(ribs instanceof THREE.Mesh && ribs.geometry.getAttribute('position').count > 1500);
    assert.ok(gablets instanceof THREE.Mesh && gablets.geometry.getAttribute('position').count > 2500);
    const gableBounds = new THREE.Box3().setFromObject(gablets);
    assert.ok(gableBounds.max.z - gableBounds.min.z > 1.8);
    assert.ok(gableBounds.max.y > 1.3);

    assert.ok(drum instanceof THREE.Mesh);
    assert.ok(drum.geometry.getAttribute('position').count > 5000,
      'sixteen integrated lancet bays should remain in the drum mesh');
    const modelBounds = new THREE.Box3().setFromObject(model.root);
    assert.ok(modelBounds.max.y * 26 > 95.95);
    assert.ok(modelBounds.max.y * 26 < 96.05);
  } finally {
    model.dispose();
  }
});
