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
