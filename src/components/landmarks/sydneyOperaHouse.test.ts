import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';
import { SYDNEY_SHELLS, SYDNEY_SHELL_SPHERE_RADIUS, sydneyShellPoint } from './sydneyOperaHouse';

test('Sydney main roofs have mirrored halves sharing a ridge and the documented sphere radius', () => {
  assert.equal(SYDNEY_SHELL_SPHERE_RADIUS * 22, 75);
  assert.deepEqual(
    ['concert-hall', 'joan-sutherland-theatre', 'bennelong'].map((group) =>
      SYDNEY_SHELLS.filter((shell) => shell.group === group).length),
    [4, 4, 2],
  );
  for (const shell of SYDNEY_SHELLS) {
    const point = (side: -1 | 1, u: number, v: number, inset = 0) =>
      sydneyShellPoint(shell, side, u, v, inset);
    const pole = point(1, 0, .5);
    const apex = point(1, 1, 0);
    assert.ok(shell.facade === 'entry' ? pole.z > apex.z : pole.z < apex.z);
    for (const v of [0, .2, .5, .8, 1]) {
      assert.ok(point(1, 1, v).distanceTo(point(-1, 1, v)) < 1e-8, shell.id);
      const surfacePoint = point(1, .54, v);
      const sphereCenter = surfacePoint.clone().lerp(point(1, .54, v, -.1), SYDNEY_SHELL_SPHERE_RADIUS / .1);
      assert.ok(Math.abs(pole.distanceTo(sphereCenter) - SYDNEY_SHELL_SPHERE_RADIUS) < 1e-8, shell.id);
      assert.ok(Math.abs(apex.distanceTo(sphereCenter) - SYDNEY_SHELL_SPHERE_RADIUS) < 1e-8, shell.id);
    }
  }
  const highest = SYDNEY_SHELLS.find((shell) => shell.id === 'concert-high')!;
  const spring = sydneyShellPoint(highest, 1, 0, 0);
  const apex = sydneyShellPoint(highest, 1, 1, 0);
  const radius = SYDNEY_SHELL_SPHERE_RADIUS;
  assert.ok(Math.abs((apex.y - spring.y) * 22 - 54.6) < 1e-8);
  const ribArc = 2 * radius * Math.asin(apex.distanceTo(spring) / (2 * radius));
  assert.ok(Math.abs(ribArc * 22 - 64) < 1e-8);
});

test('Sydney model distinguishes glass, louvres, and adjoining shell sections', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const meshes = new Map<string, THREE.Mesh>();
  let triangles = 0;
  model.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    assert.ok(object.name && !meshes.has(object.name), object.name);
    meshes.set(object.name, object);
    const geometry = object.geometry;
    triangles += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
  });

  for (const shell of SYDNEY_SHELLS) {
    const roof = meshes.get(`${shell.id}:tiles`)!;
    const ceramic = roof.material;
    assert.ok(ceramic instanceof THREE.MeshPhysicalMaterial && ceramic.clearcoat >= .8);
    assert.ok(ceramic.map && ceramic.normalMap && ceramic.roughnessMap);
    assert.equal(ceramic.defines?.ARCH_PBR_SURFACE, ceramic.userData.pbrProfile.shaderId);
    assert.equal(ceramic.map.repeat.x, 1 / 8);
    assert.notEqual(roof.geometry.getAttribute('pbrUv').getX(500), roof.geometry.getAttribute('uv').getX(500));
    for (const name of ['soffit', 'ribs', 'edge-band', 'pedestals']) {
      assert.ok(meshes.has(`${shell.id}:${name}`), `${shell.id}:${name}`);
    }

    const isLouvre = shell.facade === 'louvre';
    assert.equal(meshes.has(`${shell.id}:glass`), !isLouvre);
    assert.equal(meshes.has(`${shell.id}:recessed-louvre`), isLouvre);
    assert.equal(meshes.has(`${shell.id}:internal-steel-mullions`), !isLouvre);
    assert.equal(meshes.has(`${shell.id}:side-shells`), shell.facade !== 'foyer');
  }
  assert.equal([...meshes.keys()].filter((name) => name.endsWith(':recessed-louvre')).length, 4);
  assert.ok(meshes.size < 150 && triangles < 245_000, `${meshes.size} meshes, ${triangles} triangles`);
});

test('Sydney south stairs rise toward the building and span an open lower concourse', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const stairs = model.root.getObjectByName('podium:monumental-stair-treads') as THREE.Mesh;
  model.root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(stairs);
  const width = bounds.max.x - bounds.min.x;
  assert.ok(Math.abs(width * 22 - 100) < .001);
  const heights: number[] = [];
  const ray = new THREE.Raycaster();
  const x = bounds.min.x + .15;
  for (let i = 0; i < 200; i++) {
    const z = THREE.MathUtils.lerp(bounds.min.z+.002, bounds.max.z-.002, i/199);
    ray.set(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(stairs, false)[0];
    assert.ok(hit, `flank is missing at z=${z}`);
    heights.push(hit.point.y);
  }
  assert.ok(heights.every((height, i) => i === 0 || height >= heights[i-1] - 1e-6));
  assert.equal(new Set(heights.map((height) => height.toFixed(5))).size, 49);
  ray.set(new THREE.Vector3((bounds.max.x+bounds.min.x)/2, 1, bounds.min.z+.12), new THREE.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(stairs, false).length, 0);
  assert.ok(model.root.getObjectByName('podium:concourse-soffit'));
});
