import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Hall of Prayer has eight uninterrupted nine-step stairs on all three terraces', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  const radii = [90.3, 79.3, 68.2].map((diameter) => diameter * 5.18 / 90.3);
  const courseHeight = 5.2 * (10.36 / 90.3) / 3;
  try {
    model.root.updateMatrixWorld(true);
    const stairs: THREE.Object3D[] = [];
    model.root.traverse((object) => {
      if (/^temple-of-heaven:c0[13]-(treads|platform)/.test(object.name)) stairs.push(object);
    });
    assert.equal(stairs.length, 8 * 3 + 3);
    const origin = new THREE.Vector3();
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0));
    for (const [tier, radius] of radii.entries()) {
      for (let side = 0; side < 8; side++) {
        const yaw = side * Math.PI / 4;
        const lane = side % 4 === 0 ? .25 : 0;
        for (let i = 0; i < 9; i++) {
          origin.set(lane, 1.5, radius + .355 - (i + .5) * .39 / 9);
          origin.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
          ray.ray.origin.copy(origin);
          const [hit] = ray.intersectObjects(stairs, false);
          const expected = courseHeight * (tier + (i + 1) / 9);
          assert.ok(hit && Math.abs(hit.point.y - expected) < 1e-5, `tier ${tier + 1}, side ${side}, tread ${i + 1}`);
        }
      }
    }
  } finally {
    model.dispose();
  }
});

test('Hall of Prayer retains three stepped eaves and dense bracket sets', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  const unit = 10.36 / 90.3;
  const radii = [32.72 * unit / 2, 1.55, 1.20].map((radius) => radius + .024);
  const bracketSets = [96, 72, 64];
  try {
    model.root.updateMatrixWorld(true);
    for (const [index, radius] of radii.entries()) {
      const roof = model.root.getObjectByName(`temple-of-heaven:c09-roof-shell-${index + 1}`);
      assert.ok(roof, `missing roof shell ${index + 1}`);
      const bounds = new THREE.Box3().setFromObject(roof);
      const measuredRadius = (bounds.max.x - bounds.min.x) / 2;
      assert.ok(
        Math.abs(measuredRadius - radius) < .003,
        `roof ${index + 1} radius ${measuredRadius.toFixed(4)} should match ${radius.toFixed(4)}`,
      );
      const brackets = model.root.getObjectByName(`temple-of-heaven:c10-bracket-blocks-and-arms-${index + 1}`);
      assert.ok(brackets, `missing bracket ring ${index + 1}`);
      assert.equal(brackets.userData.bracketSets, bracketSets[index]);
    }
  } finally {
    model.dispose();
  }
});

test('Hall of Prayer eaves carry painted rafters, twelve radial ridges and gilded ridge ends', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    const rafterCounts = [96, 72, 60];
    for (let tier = 1; tier <= 3; tier++) {
      const rafters = model.root.getObjectByName(`temple-of-heaven:c10-painted-soffit-rafters-${tier}`);
      const ridges = model.root.getObjectByName(`temple-of-heaven:c09-radial-ridge-beams-${tier}`);
      const ends = model.root.getObjectByName(`temple-of-heaven:c09-gilded-ridge-ends-${tier}`);
      assert.ok(rafters && ridges && ends, `missing eave detail ring ${tier}`);
      assert.equal(rafters.userData.rafterCount, rafterCounts[tier - 1]);
      assert.equal(ridges.userData.ridgeCount, 12);
      assert.equal(ends.userData.ridgeCount, 12);
      const ridgeBounds = new THREE.Box3().setFromObject(ridges);
      assert.ok(ridgeBounds.max.y > ridgeBounds.min.y + .16,
        `radial ridge ring ${tier} should climb from eave toward the crown`);
    }
    assert.ok(model.root.getObjectByName('temple-of-heaven:c11-gilded-cloud-and-dragon-frame'));
  } finally {
    model.dispose();
  }
});
