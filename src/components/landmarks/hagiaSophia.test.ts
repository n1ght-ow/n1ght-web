import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Hagia Sophia has forty open masonry drum apertures and four single-balcony minarets', () => {
  const model = buildArchitectureModel('hagia-sophia');
  try {
    model.root.updateMatrixWorld(true);
    const drum = model.root.getObjectByName('hagia-sophia:c03-forty-window-drum');
    const glass = model.root.getObjectByName('hagia-sophia:c03-drum-recessed-glass');
    assert.ok(drum && glass);
    const radiusX = 16 / 20;
    const radiusZ = 16.52 / 20;
    const height = 42.42 / 20;
    const ray = new THREE.Raycaster();
    ray.far = .14;
    for (let i = 0; i < 40; i++) {
      const a = (i + .5) * Math.PI / 20;
      const normal = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const center = new THREE.Vector3(normal.x * radiusX, height, normal.z * radiusZ);
      const origin = center.clone().addScaledVector(normal, .094);
      const inward = normal.clone().negate();
      ray.set(origin, inward);
      assert.equal(ray.intersectObject(drum, false).length, 0, `opening ${i + 1}`);
      assert.ok(ray.intersectObject(glass, false)[0], `recessed glazing ${i + 1}`);
      origin.addScaledVector(new THREE.Vector3(normal.z, 0, -normal.x), .047);
      ray.set(origin, inward);
      assert.ok(ray.intersectObject(drum, false)[0], `masonry jamb ${i + 1}`);
    }
    const balconies = model.root.children.filter((object) => object.name.endsWith('-single-balcony'));
    assert.deepEqual(balconies.map(o => o.name).sort(),
      ['ne', 'nw', 'se', 'sw'].map(id => 'hagia-sophia:c10-' + id + '-single-balcony'));
  } finally {
    model.dispose();
  }
});

test('Hagia Sophia lead dome is divided by a full ring of raised ribs and ribbed half-domes', () => {
  const model = buildArchitectureModel('hagia-sophia');
  try {
    model.root.updateMatrixWorld(true);
    const shell = model.root.getObjectByName('hagia-sophia:c03-main-lead-shell');
    const ribs = model.root.getObjectByName('hagia-sophia:c03-forty-lead-ribs');
    assert.ok(shell && ribs);
    assert.ok(ribs instanceof THREE.Mesh);
    assert.ok(ribs.geometry.getAttribute('position').count > 12000,
      'the forty dome ribs should survive as one detailed batched mesh');
    const shellBounds = new THREE.Box3().setFromObject(shell);
    const ribBounds = new THREE.Box3().setFromObject(ribs);
    assert.ok(ribBounds.min.y >= shellBounds.min.y - .001);
    assert.ok(ribBounds.max.y > shellBounds.max.y);
    assert.ok(ribBounds.max.x - ribBounds.min.x > shellBounds.max.x - shellBounds.min.x);
    assert.ok(ribBounds.max.z - ribBounds.min.z > shellBounds.max.z - shellBounds.min.z);

    for (const id of [
      'c04-west-ribs', 'c04-east-ribs',
      'c05-west--1-ribs', 'c05-west-1-ribs',
      'c05-east--1-ribs', 'c05-east-1-ribs',
      'c08-eastern-apse-ribs',
    ]) {
      const halfDome = model.root.getObjectByName(`hagia-sophia:${id}`);
      assert.ok(halfDome instanceof THREE.Mesh, `${id} should be rendered`);
      assert.ok(halfDome.geometry.getAttribute('position').count > 1000,
        `${id} should contain a continuous set of ribs`);
    }
  } finally {
    model.dispose();
  }
});
