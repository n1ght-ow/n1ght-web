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

test('Petra keeps stratified cliff ledges, a broken upper pediment and six lower shafts', () => {
  const model = buildArchitectureModel('petra-treasury');
  try {
    model.root.updateMatrixWorld(true);
    const ledges = model.root.getObjectByName('petra-treasury:c01-stratified-sandstone-ledges');
    const fissures = model.root.getObjectByName('petra-treasury:c01-deep-weathering-fissures');
    const pediments = model.root.getObjectByName('petra-treasury:c07-broken-pediment-wings');
    const shafts = model.root.getObjectByName('petra-treasury:c02-six-lower-shafts');
    const dioscuri = model.root.getObjectByName('petra-treasury:c05-dioscuri-horse-and-rider-reliefs');
    const cliff = model.root.getObjectByName('petra-treasury:c01-continuous-cliff-and-side-cuts');
    assert.ok(ledges && fissures && pediments && shafts && dioscuri && cliff);
    assert.ok(ledges instanceof THREE.Mesh && ledges.geometry.getAttribute('position').count > 500);
    assert.ok(fissures instanceof THREE.Mesh && fissures.geometry.getAttribute('position').count > 500);
    assert.ok(pediments instanceof THREE.Mesh && pediments.geometry.getAttribute('position').count > 1500);
    assert.ok(shafts instanceof THREE.Mesh && shafts.geometry.getAttribute('position').count > 3000);
    assert.ok(dioscuri instanceof THREE.Mesh && dioscuri.geometry.getAttribute('position').count > 1000);
    const cliffBounds = new THREE.Box3().setFromObject(cliff);
    const pedimentBounds = new THREE.Box3().setFromObject(pediments);
    assert.ok(cliffBounds.max.y > pedimentBounds.max.y + 1.0);
    assert.ok((cliffBounds.max.x - cliffBounds.min.x) * 6.5 > 45);
  } finally {
    model.dispose();
  }
});

test('Petra carves the orders into a solid wall instead of leaving them in front of the cliff', () => {
  const model = buildArchitectureModel('petra-treasury');
  try {
    model.root.updateMatrixWorld(true);
    const lowerWall = model.root.getObjectByName('petra-treasury:c03-carved-continuous-lower-wall');
    const upperWall = model.root.getObjectByName('petra-treasury:c03-carved-continuous-upper-wall');
    const shafts = model.root.getObjectByName('petra-treasury:c02-six-lower-shafts');
    assert.ok(lowerWall instanceof THREE.Mesh);
    assert.ok(upperWall instanceof THREE.Mesh);
    assert.ok(shafts instanceof THREE.Mesh);

    const wallBounds = new THREE.Box3().setFromObject(lowerWall);
    const shaftBounds = new THREE.Box3().setFromObject(shafts);
    assert.ok(wallBounds.max.z < shaftBounds.max.z - .05,
      'the lower order must project in front of a continuous solid backing');
    assert.ok(wallBounds.max.y > 2.1 && wallBounds.min.y < .10);
    assert.ok(upperWall.geometry.getAttribute('position').count >= 30);
    assert.ok(new THREE.Box3().setFromObject(upperWall).max.y > 4.7);

    const ray = new THREE.Raycaster(
      new THREE.Vector3(.75, .75, 1.2),
      new THREE.Vector3(0, 0, -1),
      0,
      8,
    );
    const hit = ray.intersectObject(model.root, true)[0];
    assert.equal(hit?.object.name, 'petra-treasury:c03-carved-continuous-lower-wall',
      'a sight line between columns should terminate on rock, not pass through the facade');

    const pocks = model.root.getObjectByName('petra-treasury:c08-five-urn-pockmarks');
    assert.ok(pocks instanceof THREE.Mesh);
    assert.ok(pocks.geometry.getAttribute('position').count >= 5 * 3 * 8 * 3);
  } finally {
    model.dispose();
  }
});
