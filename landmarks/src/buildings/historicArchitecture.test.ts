import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';
import { petrieNorthEastCourseTopsInches } from './gizaCourseLevels';

function worldVertices(object: THREE.Object3D): THREE.Vector3[] {
  const mesh = object as THREE.Mesh;
  const position = mesh.geometry?.getAttribute('position');
  assert.ok(position, `${object.name} must be a mesh with vertices`);
  const point = new THREE.Vector3();
  const result: THREE.Vector3[] = [];
  object.updateWorldMatrix(true, false);
  for (let index = 0; index < position.count; index++) {
    result.push(point.fromBufferAttribute(position, index).applyMatrix4(object.matrixWorld).clone());
  }
  return result;
}

test('Taj Mahal minarets follow the estimated 0.29° outward lean on all four axes', () => {
  const model = buildArchitectureModel('taj-mahal');
  try {
    model.root.updateMatrixWorld(true);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const minaret = model.root.getObjectByName(`taj-mahal:c09-minaret-${sx}-${sz}`);
        assert.ok(minaret, `${sx},${sz} minaret should exist`);
        const points = worldVertices(minaret);
        const minY = Math.min(...points.map((point) => point.y));
        const maxY = Math.max(...points.map((point) => point.y));
        // Direction is deferred (taj-mahal:48). The sign checks below only pin
        // the provisional outward convention; the magnitude is A02's 1965
        // maximum axis-displacement estimate, not a surveyed angle.
        const base = points.filter((point) => point.y < minY + .03);
        const crown = points.filter((point) => point.y > maxY - .03);
        const average = (values: THREE.Vector3[]) => ({
          x: values.reduce((sum, point) => sum + point.x, 0) / values.length,
          y: values.reduce((sum, point) => sum + point.y, 0) / values.length,
          z: values.reduce((sum, point) => sum + point.z, 0) / values.length,
        });
        const foot = average(base);
        const head = average(crown);
        const offsetX = head.x - foot.x;
        const offsetZ = head.z - foot.z;
        assert.ok(offsetX * sx > .006, `${sx},${sz} minaret must lean outward in x`);
        assert.ok(offsetZ * sz > .006, `${sx},${sz} minaret must lean outward in z`);
        const lean = Math.atan2(Math.hypot(offsetX, offsetZ), head.y - foot.y);
        assert.ok(Math.abs(THREE.MathUtils.radToDeg(lean) - .29) < .02,
          `estimated lean should be 0.29° ± 0.02°, got ${THREE.MathUtils.radToDeg(lean).toFixed(3)}°`);
      }
    }
  } finally {
    model.dispose();
  }
});

test('Giza keeps the Petrie course sequence and exposes stepped weathered shelves on all faces', () => {
  assert.ok(petrieNorthEastCourseTopsInches.length >= 201);
  const model = buildArchitectureModel('giza-pyramid');
  try {
    model.root.updateMatrixWorld(true);
    const unit = 3.89 / 138.5;
    const shelfNames = [0, 1, 2, 3].map((side) => `giza-pyramid:c02-face-${side}-course-shelves`);
    for (const name of shelfNames) {
      const shelves = model.root.getObjectByName(name);
      assert.ok(shelves, `${name} should exist`);
      const points = worldVertices(shelves);
      assert.ok(points.length > 2800, `${name} should span many separate courses`);
      assert.ok(Math.max(...points.map((point) => point.y)) < 3.94,
        `${name} should remain below the truncated summit`);
    }

    const summit = model.root.getObjectByName('giza-pyramid:c12-summit-platform-and-remnants');
    assert.ok(summit);
    const summitBox = new THREE.Box3().setFromObject(summit);
    const summitSize = summitBox.getSize(new THREE.Vector3());
    assert.ok(Math.abs(summitSize.x / unit - 11.9) < .05);
    assert.ok(Math.abs(summitSize.z / unit - 11.7) < .05);
    assert.ok(summitBox.max.y > 3.93, 'summit remnants should rise to the surviving course');
  } finally {
    model.dispose();
  }
});

test('Colosseum keeps a continuous 33-bay north attic above three inner ring storeys', () => {
  const model = buildArchitectureModel('colosseum');
  try {
    model.root.updateMatrixWorld(true);
    const stoneCrown = model.root.getObjectByName('colosseum:c12-outer-attic-broken-crown');
    const brickCrown = model.root.getObjectByName('colosseum:c12-outer-attic-exposed-brick-crown');
    assert.ok(stoneCrown && brickCrown);
    const crownPoints = [...worldVertices(stoneCrown), ...worldVertices(brickCrown)];
    const crownHeights = new Set(crownPoints.map((point) => point.y.toFixed(3)));
    assert.ok(crownHeights.size > 15, 'attic crown should keep uneven surviving fragments');
    assert.ok(Math.max(...crownPoints.map((point) => point.y)) < 2.08,
      'broken crown must remain inside the documented 48.5 m envelope');
    const attic = model.root.getObjectByName('colosseum:c02-outer-tier-4');
    assert.ok(attic, 'the north attic should be one continuous 33-bay storey');
    const atticData = attic.userData as { bayCount: number; windowBays: number; blankBays: number };
    assert.equal(atticData.bayCount, 33);
    assert.equal(atticData.windowBays, 17);
    assert.equal(atticData.blankBays, 16);
    assert.equal(model.root.getObjectByName('colosseum:c02-outer-tier-4-broken-1'), undefined,
      'the old four-band sawtooth attic must be gone');

    const innerOne = model.root.getObjectByName('colosseum:c02-inner-tier-1');
    const innerTwo = model.root.getObjectByName('colosseum:c02-inner-tier-2');
    const innerThree = model.root.getObjectByName('colosseum:c02-inner-tier-3');
    assert.ok(innerOne && innerTwo && innerThree);
    const tops = [innerOne, innerTwo, innerThree].map((mesh) =>
      new THREE.Box3().setFromObject(mesh).max.y);
    assert.ok(tops[1] > tops[0] + .25);
    assert.ok(tops[2] > tops[1] + .25, 'second ring carries the brick third storey around the south');
    assert.ok(model.root.getObjectByName('colosseum:c02-inner-tier-3-third-ring'));
  } finally {
    model.dispose();
  }
});
