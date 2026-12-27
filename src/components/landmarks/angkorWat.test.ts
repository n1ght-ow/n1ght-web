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
        assert.ok(hits[0]?.object === stair, `side ${side}, stair ${x}, step ${i}`);
        assert.ok(Math.abs(hits[0].point.y - expectedY) < .001, `side ${side}, stair ${x}, step ${i}`);
      }
    }
  }
});

test('Bakan towers have fourteen carved tier rhythms, corner acroteria and a lotus-bud crown', () => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    const metre = 7.24 / 215;
    const central = model.root.getObjectByName('angkor-wat:c08-central-stepped-tower');
    const centralDetails = model.root.getObjectByName('angkor-wat:c08-central-pediments-and-joints');
    const centralAcroteria = model.root.getObjectByName('angkor-wat:c08-central-corner-acroteria');
    assert.ok(central instanceof THREE.Mesh);
    assert.ok(centralDetails instanceof THREE.Mesh);
    assert.ok(centralAcroteria instanceof THREE.Mesh);
    assert.equal(central.userData.tiers, 14);
    assert.equal(central.userData.peakMeters, 62.2);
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
      assert.ok(cornerBounds.max.y < centralBounds.max.y - 11 * metre,
        `corner tower ${i} must remain clearly below the 62.2 m central sanctuary`);
    }
  } finally {
    model.dispose();
  }
});

test('Central tower rises 42 m above the Bakan courtyard floor, 62.2 m above ground', () => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    const metre = 7.24 / 215;
    const central = model.root.getObjectByName('angkor-wat:c08-central-stepped-tower');
    const sanctuary = model.root.getObjectByName('angkor-wat:c08-central-sanctuary-and-doorways');
    const bakan = model.root.getObjectByName('angkor-wat:c06-terrace');
    assert.ok(central instanceof THREE.Mesh);
    assert.ok(sanctuary instanceof THREE.Mesh);
    assert.ok(bakan instanceof THREE.Mesh);
    const centralTop = new THREE.Box3().setFromObject(central).max.y;
    const sanctuaryBottom = new THREE.Box3().setFromObject(sanctuary).min.y;
    const bakanTop = new THREE.Box3().setFromObject(bakan).max.y;
    assert.ok(Math.abs(bakanTop / metre - 20.2) < .05, `Bakan top ${(bakanTop / metre).toFixed(2)} m`);
    assert.ok(Math.abs(sanctuaryBottom - bakanTop) < .01, 'the tower base sits on the Bakan courtyard floor');
    assert.ok(Math.abs(centralTop / metre - 62.2) < .05, `central tower top ${(centralTop / metre).toFixed(2)} m`);
    assert.ok(Math.abs((centralTop - bakanTop) / metre - 42) < .5,
      `central tower rise above Bakan ${((centralTop - bakanTop) / metre).toFixed(2)} m`);
    assert.equal(central.userData.peakMeters, 62.2);
    const corner = model.root.getObjectByName('angkor-wat:c09-corner-1-stepped-tower');
    assert.ok(corner instanceof THREE.Mesh);
    const cornerTop = new THREE.Box3().setFromObject(corner).max.y;
    assert.ok(Math.abs(cornerTop / metre - 51) < .05);
    assert.ok(cornerTop < centralTop - 11 * metre, 'central tower stays 11+ m above the 51 m corner towers');
  } finally {
    model.dispose();
  }
});

test('C10 libraries: 10.3 m from foundation top to main ridge on a 2.1 m two-tier base', () => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    const metre = 7.24 / 215;
    const library = model.root.getObjectByName('angkor-wat:c10-libraries');
    const vault = model.root.getObjectByName('angkor-wat:c10-library-vaults');
    const terrace = model.root.getObjectByName('angkor-wat:c02-terrace');
    assert.ok(library instanceof THREE.Mesh);
    assert.ok(vault instanceof THREE.Mesh);
    assert.ok(terrace instanceof THREE.Mesh);
    const terraceTop = new THREE.Box3().setFromObject(terrace).max.y;
    const p = library.geometry.getAttribute('position');
    const point = new THREE.Vector3();
    const sides = [0, 1].map(() => ({
      minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity,
    }));
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(library.matrixWorld);
      const side = sides[point.x < 0 ? 0 : 1];
      side.minX = Math.min(side.minX, point.x); side.maxX = Math.max(side.maxX, point.x);
      side.minY = Math.min(side.minY, point.y); side.maxY = Math.max(side.maxY, point.y);
      side.minZ = Math.min(side.minZ, point.z); side.maxZ = Math.max(side.maxZ, point.z);
    }
    for (const [index, side] of sides.entries()) {
      assert.ok(Math.abs(side.maxY / metre - 13.5) < .2, `library ${index} ridge top ${side.maxY / metre} m`);
      assert.ok(Math.abs((side.maxY - terraceTop) / metre - 10.3) < .2,
        `library ${index} main ridge ${((side.maxY - terraceTop) / metre).toFixed(2)} m above foundation top`);
      assert.ok(Math.abs((side.minY - terraceTop) / metre) < .05, 'library foundation starts on the third terrace');
    }
    // JSA 2005 p.451 §4.2: the top foundation is 2.1 m above the foundation masonry top.
    let foundationTop = 0;
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(library.matrixWorld);
      const y = point.y / metre;
      if (y < 5.31) foundationTop = Math.max(foundationTop, y);
    }
    assert.ok(Math.abs(foundationTop - 5.3) < .03, `upper foundation top ${foundationTop.toFixed(2)} m`);
    assert.ok(Math.abs((foundationTop - terraceTop / metre) - 2.1) < .1, 'two-tier foundation is 2.1 m high');
    const vaultTop = new THREE.Box3().setFromObject(vault).max.y / metre;
    assert.ok(vaultTop <= 13.5 + .01, `library vault top ${vaultTop.toFixed(2)} m must stay below the main ridge`);
  } finally {
    model.dispose();
  }
});

test('C10 libraries: lower platform is 41.5 by 25.5 m, long axis east-west', () => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    const metre = 7.24 / 215;
    const library = model.root.getObjectByName('angkor-wat:c10-libraries');
    assert.ok(library instanceof THREE.Mesh);
    const p = library.geometry.getAttribute('position');
    const point = new THREE.Vector3();
    for (const sign of [-1, 1]) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, count = 0;
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(library.matrixWorld);
        const x = point.x / metre, y = point.y / metre, z = point.z / metre;
        if (Math.sign(x) !== sign || y > 4.26) continue;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); count++;
      }
      assert.ok(count >= 40, `library ${sign} lower platform vertices (${count})`);
      assert.ok(Math.abs(maxZ - minZ - 41.5) < .5, `library ${sign} lower platform length ${(maxZ - minZ).toFixed(2)} m`);
      assert.ok(Math.abs(maxX - minX - 25.5) < .5, `library ${sign} lower platform width ${(maxX - minX).toFixed(2)} m`);
      assert.ok(maxZ - minZ > maxX - minX, 'long axis east-west');
      assert.ok(Math.abs((maxX + minX) / 2 - sign * 69) < .2);
      assert.ok(Math.abs((maxZ + minZ) / 2 - 94.4) < .3);
    }
  } finally {
    model.dispose();
  }
});
