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
    assert.ok(clerestorySlope > 44 && clerestorySlope < ridge - 8,
      `inner-aisle roof should slope below the central ridge, got ${clerestorySlope}`);
    assert.ok(aisleSlope > 29 && aisleSlope < clerestorySlope - 10,
      `outer-aisle roof should form the lower intermediate plane, got ${aisleSlope}`);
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


test('Sagrada Familia Passion pediment cross has three angels at its foot', () => {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    const angels = model.root.getObjectByName('sagrada-familia:c04-pediment-cross-angels');
    assert.ok(angels instanceof THREE.Mesh, 'missing the three angels at the foot of the pediment cross');
    assert.equal(angels.userData.figureCount, 3);
    const position = angels.geometry.getAttribute('position') as THREE.BufferAttribute;
    let minY = Infinity, maxY = -Infinity, maxAbsZ = 0, maxX = -Infinity;
    const bands = { left: 0, centre: 0, right: 0 };
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) / METRE;
      const y = position.getY(i) / METRE;
      const z = position.getZ(i) / METRE;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      maxAbsZ = Math.max(maxAbsZ, Math.abs(z));
      maxX = Math.max(maxX, x);
      if (z < -0.7) bands.left++;
      else if (z > 0.7) bands.right++;
      else if (Math.abs(z) < 0.55) bands.centre++;
    }
    assert.ok(minY > 33.9 && minY < 35.4, `angels stand on the gable, got min y ${minY}`);
    assert.ok(maxY > 35.5 && maxY < 37.8, `angels stay below the top of the 7.5 m cross, got max y ${maxY}`);
    assert.ok(maxAbsZ < 2.6 && maxX < -34.2, 'three angels cluster at the foot of the cross on the west facade');
    assert.ok(bands.left > 60 && bands.centre > 60 && bands.right > 60,
      'three separately modelled angels left, centre and right of the cross foot');
  } finally {
    model.dispose();
  }
});

test('Sagrada Familia Mary tower carries twelve wrought-iron stars spiralling up its shaft', () => {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    const stars = model.root.getObjectByName('sagrada-familia:c08-mary-wrought-iron-stars');
    assert.ok(stars instanceof THREE.Mesh, 'missing the twelve wrought-iron stars on the Marian shaft');
    assert.equal(stars.userData.starCount, 12);
    const position = stars.geometry.getAttribute('position') as THREE.BufferAttribute;
    const counts = new Array<number>(12).fill(0);
    const heights = new Array<number>(12).fill(0);
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) / METRE;
      const y = position.getY(i) / METRE;
      const z = position.getZ(i) / METRE;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      const angle = Math.atan2(x, z + 22.5);
      const sector = ((Math.round(angle / (Math.PI / 6)) % 12) + 12) % 12;
      counts[sector]++;
      heights[sector] += y;
    }
    assert.ok(minY > 114.5 && maxY < 129, `iron stars wrap the lower shaft, got y ${minY}..${maxY}`);
    let previous = -Infinity;
    for (let sector = 0; sector < 12; sector++) {
      assert.ok(counts[sector] > 30, `iron star ${sector} has real geometry`);
      const centre = heights[sector] / counts[sector];
      assert.ok(centre > previous, 'iron stars ascend around the shaft');
      previous = centre;
    }
  } finally {
    model.dispose();
  }
});

test('Sagrada Familia sacristy carries four 1.6 m glazed ceramic medallions on its dome', () => {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    const medallions = model.root.getObjectByName('sagrada-familia:c11-sacristy-medallions');
    assert.ok(medallions instanceof THREE.Mesh, 'missing four medallions on the sacristy dome');
    assert.equal(medallions.userData.medallionCount, 4);
    const position = medallions.geometry.getAttribute('position') as THREE.BufferAttribute;
    const counts = [0, 0, 0, 0];
    const spans = Array.from({ length: 4 }, () => [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]);
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) / METRE + 31.2;
      const y = position.getY(i) / METRE;
      const z = position.getZ(i) / METRE + 31.2;
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      const angle = Math.atan2(x, z);
      const sector = ((Math.round(angle / (Math.PI / 2)) % 4) + 4) % 4;
      counts[sector]++;
      const point = [x, y, z];
      for (let axis = 0; axis < 3; axis++) {
        spans[sector][axis][0] = Math.min(spans[sector][axis][0], point[axis]);
        spans[sector][axis][1] = Math.max(spans[sector][axis][1], point[axis]);
      }
    }
    assert.ok(minY > 33.5 && maxY < 38.2, `medallions sit on the upper dome, got y ${minY}..${maxY}`);
    for (let sector = 0; sector < 4; sector++) {
      assert.ok(counts[sector] > 30, `medallion ${sector} has real geometry`);
      const largestSpan = Math.max(...spans[sector].map(([a, b]) => b - a));
      assert.ok(largestSpan > 1.5 && largestSpan < 1.7, `medallion ${sector} is 1.6 m across, got ${largestSpan}`);
    }
    const material = medallions.material as THREE.MeshStandardMaterial;
    assert.ok(material.roughness < 0.5, 'medallions use glazed ceramic');
  } finally {
    model.dispose();
  }
});
