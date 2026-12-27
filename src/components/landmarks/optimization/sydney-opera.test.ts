import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import { SYDNEY_SHELLS, sydneyShellPoint } from '../sydneyOperaHouse';

type Model = ReturnType<typeof buildArchitectureModel>;

function mesh(model: Model, name: string) {
  const object = model.root.getObjectByName(name);
  assert.ok(object instanceof THREE.Mesh, `${name} should be a mesh`);
  return object as THREE.Mesh;
}

function vertexAt(mesh: THREE.Mesh, index: number) {
  const positions = mesh.geometry.getAttribute('position');
  return new THREE.Vector3().fromBufferAttribute(positions, index);
}

test('Sydney foyer and entry curtain walls hang back from the shell lip behind cast brackets', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  for (const shell of SYDNEY_SHELLS.filter((entry) => entry.facade !== 'louvre')) {
    const glass = mesh(model, `${shell.id}:glass`);
    const corbels = mesh(model, `${shell.id}:glazing-corbels`);
    const face = shell.facade === 'entry' ? -1 : 1;
    // Both mirrored halves are 21 u-samples by 4 v-samples; v=0 is the glass head.
    for (const side of [-1, 1] as const) {
      const halfIndex = side === -1 ? 0 : 1;
      for (const sample of [4, 10, 16]) {
        const u = sample / 20;
        const top = vertexAt(glass, halfIndex * 84 + sample * 4 + 0);
        const edge = sydneyShellPoint(shell, side, u, 0, -.040);
        const setback = (edge.z - top.z) * face;
        assert.ok(setback > .12 && setback < .20,
          `${shell.id} side ${side} glazing head is held ${setback.toFixed(3)} units behind the shell edge`);
      }
    }
    // The concrete brackets now span the reveal rather than floating inside the mouth.
    assert.notEqual(corbels.material, glass.material);
    const bounds = new THREE.Box3().setFromObject(corbels);
    const depth = bounds.max.z - bounds.min.z;
    assert.ok(depth > .13, `${shell.id} brackets bridge a deep reveal (${depth.toFixed(3)} units)`);
    assert.equal(corbels.geometry.getAttribute('position').count, 12 * 24,
      `${shell.id} carries six cast brackets per mirrored half`);
  }
});

test('Sydney main ribs run down to their spring pedestals and the pedestals wrap the shell feet', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const deck = new THREE.Box3().setFromObject(mesh(model, 'podium:upper-deck'));
  for (const shell of SYDNEY_SHELLS) {
    const ribs = mesh(model, `${shell.id}:ribs`);
    const positions = ribs.geometry.getAttribute('position');
    for (const side of [-1, 1] as const) {
      const spring = sydneyShellPoint(shell, side, 0, 0);
      let nearest = Infinity;
      const vertex = new THREE.Vector3();
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i);
        nearest = Math.min(nearest, vertex.distanceTo(spring));
      }
      assert.ok(nearest < .075,
        `${shell.id} side ${side} rib foot reaches within ${nearest.toFixed(3)} of its spring point`);
    }
    const pedestal = mesh(model, `${shell.id}:pedestals`);
    const bounds = new THREE.Box3().setFromObject(pedestal);
    assert.ok(bounds.max.y > deck.max.y + .11,
      `${shell.id} pedestal rises above the deck rather than reading as a small plate`);
    assert.ok(bounds.min.x < sydneyShellPoint(shell, -1, 0, 0).x - .18 &&
      bounds.max.x > sydneyShellPoint(shell, 1, 0, 0).x + .18,
      `${shell.id} pedestal is broad enough to wrap both spring points in plan`);
  }
});

test('Sydney monumental stair carries solid granite cheek walls at the outer handrail lines', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const stairs = mesh(model, 'podium:monumental-stair-treads');
  const bounds = new THREE.Box3().setFromObject(stairs);
  const ray = new THREE.Raycaster();
  ray.far = 2;
  for (const side of [-1, 1]) {
    const outerX = side === -1 ? bounds.min.x + .055 : bounds.max.x - .055;
    for (const z of [bounds.min.z + .25, bounds.min.z + .55]) {
      ray.set(new THREE.Vector3(outerX, 1, z), new THREE.Vector3(0, -1, 0));
      const wall = ray.intersectObject(stairs, false)[0];
      ray.set(new THREE.Vector3(outerX - side * .22, 1, z), new THREE.Vector3(0, -1, 0));
      const tread = ray.intersectObject(stairs, false)[0];
      assert.ok(wall && tread, `${side} side stair rays should hit stone`);
      const rise = wall.point.y - tread.point.y;
      assert.ok(rise > .03 && rise < .065,
        `side ${side} at z=${z.toFixed(2)}: granite parapet caps the tread by ${rise.toFixed(3)} units`);
    }
  }
  // The lower newel blocks stand above the first flight and anchor the parapets.
  assert.ok(bounds.max.y > .55, 'outer newels rise above the podium-top handrail line');
});

test('Sydney tile-lid seams run out to the spring rim instead of stopping short', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  for (const shell of SYDNEY_SHELLS) {
    const seams = mesh(model, `${shell.id}:tile-lid-seams`);
    const positions = seams.geometry.getAttribute('position');
    for (const side of [-1, 1] as const) {
      const spring = sydneyShellPoint(shell, side, 0, 0);
      let nearest = Infinity;
      const vertex = new THREE.Vector3();
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i);
        nearest = Math.min(nearest, vertex.distanceTo(spring));
      }
      assert.ok(nearest < .15 && nearest > .02,
        `${shell.id} side ${side} seam ends ${nearest.toFixed(3)} units from the spring rim`);
    }
    assert.equal(seams.userData.seamBands, seams.geometry.getAttribute('position').count / 34);
  }
});
