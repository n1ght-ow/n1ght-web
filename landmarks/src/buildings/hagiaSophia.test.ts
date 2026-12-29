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
    const height = 44.3 / 20;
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

test('Hagia Sophia north and south shells form brick tympanum recesses behind deep plaster arch reveals', () => {
  const model = buildArchitectureModel('hagia-sophia');
  try {
    model.root.updateMatrixWorld(true);
    const outer = model.root.getObjectByName('hagia-sophia:c06-tympanum-outer-masonry');
    const recess = model.root.getObjectByName('hagia-sophia:c06-tympanum-recess-wall');
    const inner = model.root.getObjectByName('hagia-sophia:c06-tympana-with-arched-openings');
    const recessGlass = model.root.getObjectByName('hagia-sophia:c06-tympanum-recess-glass');
    assert.ok(outer instanceof THREE.Mesh && recess instanceof THREE.Mesh && inner instanceof THREE.Mesh);
    assert.ok(recessGlass instanceof THREE.Mesh);

    const outerBox = new THREE.Box3().setFromObject(outer);
    const recessBox = new THREE.Box3().setFromObject(recess);
    const innerBox = new THREE.Box3().setFromObject(inner);
    assert.ok(outerBox.max.z > recessBox.max.z + .045, '南侧外拱框必须比内退墙面更靠外');
    assert.ok(recessBox.max.z > innerBox.max.z + .03, '内退墙面应压在内层十二窗鼓室墙之前');
    assert.ok(outerBox.min.z < recessBox.min.z - .045, '北侧外拱框也必须形成同等退深');

    const ray = new THREE.Raycaster();
    ray.set(new THREE.Vector3(0, 30 / 20, 2), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(outer, false).length, 0, '中央大拱洞应真实穿空');
    assert.ok(ray.intersectObject(recess, false).length > 0, '大拱洞内应由退后的陶土色墙面收口');
    ray.set(new THREE.Vector3(15 / 20, 30 / 20, 2), new THREE.Vector3(0, 0, -1));
    assert.ok(ray.intersectObject(outer, false).length > 0, '拱洞两侧应为厚实粉灰墙墩');
  } finally {
    model.dispose();
  }
});
