import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

const METRE = 8.2 / 172.5;

test('Sagrada Familia replaces flat roof decks with stepped pitched stone roofs', () => {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    const roofs = model.root.getObjectByName('sagrada-familia:c02-aisle-and-transept-stone-roofs');
    assert.ok(roofs, 'missing nave, aisle and transept roof surfaces');

    const ray = new THREE.Raycaster();
    const sample = (x: number, z: number) => {
      ray.set(new THREE.Vector3(x * METRE, 100, z * METRE), new THREE.Vector3(0, -1, 0));
      const [hit] = ray.intersectObject(roofs, false);
      assert.ok(hit, `no roof above (${x}, ${z}) m`);
      return hit.point.y / METRE;
    };

    const ridge = sample(0, 20);
    const clerestorySlope = sample(8, 20);
    const aisleSlope = sample(16, 20);
    const crossingSkirt = sample(10, 0);
    assert.ok(ridge > 55.7 && ridge < 56.6, `nave ridge should be about 56 m, got ${ridge}`);
    assert.ok(clerestorySlope > ridge - 9 && clerestorySlope < ridge,
      `clerestory roof should slope below its ridge, got ${clerestorySlope}`);
    assert.ok(aisleSlope > 39 && aisleSlope < clerestorySlope - 5,
      `aisle roof should form a lower intermediate plane, got ${aisleSlope}`);
    assert.ok(crossingSkirt > 59 && crossingSkirt < 66,
      `crossing skirt should bridge the 60 m deck and tower base, got ${crossingSkirt}`);
  } finally {
    model.dispose();
  }
});

test('Sagrada Familia central tower carries twelve continuous carved ribs', () => {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    const ribs = model.root.getObjectByName('sagrada-familia:c09-jesus-sculpted-stone-ribs');
    assert.ok(ribs, 'missing central tower stone ribs');
    assert.equal(ribs.userData.towerFields, 12);
    const bounds = new THREE.Box3().setFromObject(ribs);
    assert.ok((bounds.max.y - bounds.min.y) / METRE > 60,
      `central ribs should run through the tower shaft, got ${(bounds.max.y - bounds.min.y) / METRE} m`);
    assert.ok((bounds.max.x - bounds.min.x) / METRE > 21,
      `central tower base should remain a substantial carved mass, got ${(bounds.max.x - bounds.min.x) / METRE} m`);
  } finally {
    model.dispose();
  }
});

test('Sagrada Familia Nativity portals expose carved archivolts, sculpture and crown pinnacles', () => {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    const archivolt = model.root.getObjectByName(
      'sagrada-familia:c03-nativity-archivolts-rosettes-and-keystones',
    );
    const sculpture = model.root.getObjectByName(
      'sagrada-familia:c03-nativity-sculpture-frieze-and-grapes',
    );
    assert.ok(archivolt && sculpture);
    assert.ok(archivolt instanceof THREE.Mesh);
    assert.ok(sculpture instanceof THREE.Mesh);
    assert.ok(Number(archivolt.userData.voussoirCount) >= 18,
      'the three Nativity arches need separately modelled voussoirs');
    assert.equal(sculpture.userData.figureCount, 6,
      'the three portal axes carry paired sculptural groups');
    assert.ok(sculpture.geometry.getAttribute('position').count > 2500,
      'the sculpture frieze should retain robes, heads, arms and grape clusters');

    for (const side of ['nativity', 'passion']) {
      const pinnacles = model.root.getObjectByName(
        `sagrada-familia:c06-${side}-crown-pinnacles`,
      );
      assert.ok(pinnacles instanceof THREE.Mesh, `${side} crown pinnacles`);
      assert.equal(pinnacles.userData.pinnacleCount, 16);
      const bounds = new THREE.Box3().setFromObject(pinnacles);
      assert.ok((bounds.max.y - bounds.min.y) / METRE > 8,
        `${side} pinnacles should reach through the bell crowns`);
    }
  } finally {
    model.dispose();
  }
});
