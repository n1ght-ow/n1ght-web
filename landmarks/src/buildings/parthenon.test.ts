import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Parthenon keeps the 8 by 17 outer colonnade and the damaged east pediment gap', () => {
  const model = buildArchitectureModel('parthenon');
  try {
    model.root.updateMatrixWorld(true);
    const shafts = model.root.children.filter((object) =>
      /^parthenon:c02-(east|west|north|south-from-east)-\d+-shaft$/.test(object.name));
    assert.equal(shafts.length, 46);
    const east = shafts.filter((object) => object.name.startsWith('parthenon:c02-east-'));
    const west = shafts.filter((object) => object.name.startsWith('parthenon:c02-west-'));
    const north = shafts.filter((object) => object.name.startsWith('parthenon:c02-north-'));
    const south = shafts.filter((object) => object.name.startsWith('parthenon:c02-south-from-east-'));
    assert.deepEqual([east.length, west.length, north.length, south.length], [8, 8, 15, 15]);

    const tympanum = model.root.getObjectByName('parthenon:c08-east-fragmented-tympanum');
    assert.ok(tympanum instanceof THREE.Mesh);
    assert.ok(tympanum.geometry.getAttribute('position').count > 250);
    const bounds = new THREE.Box3().setFromObject(tympanum);
    const y = THREE.MathUtils.lerp(bounds.min.y, bounds.max.y, .82);
    const positions = tympanum.geometry.getAttribute('position');
    const point = new THREE.Vector3();
    const highXs: number[] = [];
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(tympanum.matrixWorld);
      if (point.y > y) highXs.push(point.x);
    }
    assert.ok(highXs.length > 20);
    assert.ok(highXs.every((x) => Math.abs(x) > .25),
      'the lost central apex must remain an open gap');
    assert.ok(highXs.some((x) => x < -1));
    assert.ok(highXs.some((x) => x > 1));
  } finally {
    model.dispose();
  }
});

test('Parthenon shafts use an entasis bulge and circular flutes', () => {
  const model = buildArchitectureModel('parthenon');
  try {
    model.root.updateMatrixWorld(true);
    const shaft = model.root.getObjectByName('parthenon:c02-east-2-shaft');
    assert.ok(shaft instanceof THREE.Mesh);
    const positions = shaft.geometry.getAttribute('position');
    const bounds = new THREE.Box3().setFromObject(shaft);
    const cx = (bounds.min.x + bounds.max.x) / 2;
    const cz = (bounds.min.z + bounds.max.z) / 2;
    const point = new THREE.Vector3();
    const rings = new Map<string, { y: number; radii: number[] }>();
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(shaft.matrixWorld);
      const key = point.y.toFixed(4);
      const ring = rings.get(key) ?? { y: point.y, radii: [] };
      ring.radii.push(Math.hypot(point.x - cx, point.z - cz));
      rings.set(key, ring);
    }
    const ordered = [...rings.values()].sort((a, b) => a.y - b.y);
    const lower = ordered[Math.floor((ordered.length - 1) * .28)].radii;
    const upper = ordered[Math.floor((ordered.length - 1) * .82)].radii;
    assert.ok(lower.length > 20 && upper.length > 20);
    assert.ok(Math.max(...lower) > Math.max(...upper) * 1.07);
    assert.ok(Math.max(...lower) - Math.min(...lower) > .003,
      'the lower shaft should retain flutes rather than becoming a smooth cylinder');
  } finally {
    model.dispose();
  }
});
