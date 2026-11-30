import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Bakan mouldings leave all twelve stone stairs and their treads exposed', () => {
  const { root } = buildArchitectureModel('angkor-wat');
  root.updateMatrixWorld(true);
  const metre = 7.24 / 215;
  const moulding = root.getObjectByName('angkor-wat:c06-mouldings');
  assert.ok(moulding instanceof THREE.Mesh);
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  for (let side = 0; side < 4; side++) {
    const corner = root.getObjectByName('angkor-wat:c07-bakan-corner-pair-' + side);
    const axial = root.getObjectByName('angkor-wat:c07-bakan-axial-' + side);
    assert.ok(corner instanceof THREE.Mesh);
    assert.ok(axial instanceof THREE.Mesh);
    for (const x of [-24.5, 0, 24.5]) {
      const stair: THREE.Mesh = x === 0 ? axial : corner;
      const angle = side === 0 && x === 0 ? 50 : 70;
      const run = 11 / Math.tan(THREE.MathUtils.degToRad(angle));
      // The deck closes the last few centimetres where the steps meet the landing.
      for (let i = 0; i < 29; i++) {
        const distance = 29.62 + run * (1 - (i + .5) / 35);
        const expectedY = (9.2 + 11 * (i + 1) / 35) * metre;
        const origin = new THREE.Vector3(x * metre, (20.2 + .5) * metre, distance * metre)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), side * Math.PI / 2);
        ray.set(origin, down);
        const hits: THREE.Intersection[] = ray.intersectObjects([stair, moulding], false);
        assert.equal(hits[0]?.object, stair, `side ${side}, stair ${x}, step ${i}`);
        assert.ok(Math.abs(hits[0].point.y - expectedY) < .001, `side ${side}, stair ${x}, step ${i}`);
      }
    }
  }
});

test('Bakan towers have fourteen carved tier rhythms, corner acroteria and a lotus-bud crown', () => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    const central = model.root.getObjectByName('angkor-wat:c08-central-stepped-tower');
    const centralDetails = model.root.getObjectByName('angkor-wat:c08-central-pediments-and-joints');
    const centralAcroteria = model.root.getObjectByName('angkor-wat:c08-central-corner-acroteria');
    assert.ok(central instanceof THREE.Mesh);
    assert.ok(centralDetails instanceof THREE.Mesh);
    assert.ok(centralAcroteria instanceof THREE.Mesh);
    assert.equal(central.userData.tiers, 14);
    assert.equal(central.userData.peakMeters, 65);
    assert.equal(central.userData.baseWidthMeters, 15.5);
    assert.ok(central.geometry.getAttribute('position').count > 10000);
    assert.ok(centralDetails.geometry.getAttribute('position').count > 10000);
    assert.ok(centralAcroteria.geometry.getAttribute('position').count > 1800);

    const heights: number[] = [];
    const position = central.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) heights.push(position.getY(i));
    heights.sort((a, b) => a - b);
    let bands = 1;
    for (let i = 1; i < heights.length; i++) {
      if (heights[i] - heights[i - 1] > .002) bands++;
    }
    assert.ok(bands > 60, `the crown should preserve many horizontal stone courses (got ${bands})`);

    const centralBounds = new THREE.Box3().setFromObject(central);
    for (let i = 1; i <= 4; i++) {
      const corner = model.root.getObjectByName(`angkor-wat:c09-corner-${i}-stepped-tower`);
      assert.ok(corner instanceof THREE.Mesh);
      assert.equal(corner.userData.peakMeters, 51);
      assert.equal(corner.userData.tiers, 14);
      const cornerBounds = new THREE.Box3().setFromObject(corner);
      assert.ok(cornerBounds.max.y < centralBounds.max.y - .4,
        `corner tower ${i} must remain clearly below the 65 m central sanctuary`);
    }
  } finally {
    model.dispose();
  }
});
