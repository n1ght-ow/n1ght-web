import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';
import { SYDNEY_SHELLS, SYDNEY_SHELL_SPHERE_RADIUS, sydneyShellPoint } from './sydneyOperaHouse';

function modelMeshes(model: ReturnType<typeof buildArchitectureModel>) {
  const meshes = new Map<string, THREE.Mesh>();
  model.root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.set(object.name, object);
  });
  return meshes;
}

function connectedComponentCount(geometry: THREE.BufferGeometry) {
  const vertices = geometry.getAttribute('position').count;
  const parents = Array.from({ length: vertices }, (_, index) => index);
  const root = (index: number): number =>
    parents[index] === index ? index : (parents[index] = root(parents[index]));
  const join = (a: number, b: number) => {
    const [one, two] = [root(a), root(b)];
    if (one !== two) parents[two] = one;
  };
  const index = geometry.getIndex();
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      join(index.getX(i), index.getX(i + 1));
      join(index.getX(i), index.getX(i + 2));
    }
  } else {
    for (let i = 0; i < vertices; i += 3) {
      join(i, i + 1);
      join(i, i + 2);
    }
  }
  return new Set(Array.from({ length: vertices }, (_, index) => root(index))).size;
}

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

test('Sydney louvres sit behind the shell lip and the side-shell eaves lift and recess', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  for (const shell of SYDNEY_SHELLS.filter((definition) => definition.facade === 'louvre')) {
    const lip = sydneyShellPoint(shell, 1, 1, 0);
    const louvre = model.root.getObjectByName(`${shell.id}:recessed-louvre`) as THREE.Mesh;
    const louvrePositions = louvre.geometry.getAttribute('position');
    const louvreTop = new THREE.Vector3(0, -Infinity, 0);
    for (let i = 0; i < louvrePositions.count; i++) {
      if (louvrePositions.getY(i) > louvreTop.y) louvreTop.fromBufferAttribute(louvrePositions, i);
    }
    assert.ok(lip.z - louvreTop.z > .20 && lip.y > louvreTop.y, shell.id);

    const sideShells = model.root.getObjectByName(`${shell.id}:side-shells`) as THREE.Mesh;
    const positions = sideShells.geometry.getAttribute('position');
    const uv = sideShells.geometry.getAttribute('uv');
    for (const side of [-1, 1] as const) {
      const eave: THREE.Vector3[] = [];
      const half = positions.count / 2;
      const first = side < 0 ? 0 : half;
      for (let i = first; i < first + half; i++) {
        if (Math.abs(uv.getX(i)) < 1e-6) eave.push(new THREE.Vector3().fromBufferAttribute(positions, i));
      }
      assert.ok(eave.length >= 3, shell.id);
      const chord = eave[0].clone().lerp(eave[eave.length - 1], .5);
      const midpoint = eave[Math.floor(eave.length / 2)];
      assert.ok(midpoint.y - chord.y > .10, `${shell.id} needs clearance above the podium`);
      assert.ok((chord.x - midpoint.x) * side > .20, `${shell.id} eave must recede into the shell`);
    }
  }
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

test('Sydney roof maps alternate glossy and matte tiles around darker, rougher joints', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const roof = model.root.getObjectByName('concert-high:tiles') as THREE.Mesh;
  const material = roof.material as THREE.MeshPhysicalMaterial;
  assert.ok(material.map && material.normalMap && material.roughnessMap);

  const size = 256;
  const tileCount = 8;
  const cell = size / tileCount;
  const color = (material.map as THREE.DataTexture).image.data as Uint8Array;
  const roughness = (material.roughnessMap as THREE.DataTexture).image.data as Uint8Array;
  const normal = (material.normalMap as THREE.DataTexture).image.data as Uint8Array;
  const byteAt = (data: Uint8Array, x: number, y: number) => data[(y * size + x) * 4];
  const center = (tileX: number, tileY: number) =>
    [tileX * cell + cell / 2, tileY * cell + cell / 2] as const;
  const polishedRoughness: number[] = [];
  const matteRoughness: number[] = [];
  const polishedColor: number[] = [];
  const matteColor: number[] = [];
  for (let y = 0; y < tileCount; y++) {
    for (let x = 0; x < tileCount; x++) {
      const [px, py] = center(x, y);
      const rough = byteAt(roughness, px, py);
      const tone = byteAt(color, px, py);
      if ((x + y) % 2 === 0) {
        polishedRoughness.push(rough);
        polishedColor.push(tone);
      } else {
        matteRoughness.push(rough);
        matteColor.push(tone);
      }
    }
  }
  assert.ok(Math.max(...polishedRoughness) < 110, 'glossy tiles keep low roughness');
  assert.ok(Math.min(...matteRoughness) > 200, 'matte tiles stay visibly rougher');
  assert.ok(Math.min(...polishedColor) - Math.max(...matteColor) > 8,
    'every glossy centre is brighter than every matte tile face');

  const [centreX, centreY] = center(0, 0);
  const centreTone = byteAt(color, centreX, centreY);
  const centreRoughness = byteAt(roughness, centreX, centreY);
  const seamTone = byteAt(color, 0, centreY);
  const seamRoughness = byteAt(roughness, 0, centreY);
  assert.ok(seamTone < centreTone - 25, 'joints recess visually below the tile face');
  assert.ok(seamRoughness > centreRoughness + 8, 'joints are rougher than the glazed face');
  assert.notEqual(byteAt(normal, 0, centreY), byteAt(normal, centreX, centreY),
    'normal map raises the joint bevel rather than flattening it');
  for (const map of [material.map, material.normalMap, material.roughnessMap]) {
    assert.deepEqual(map.repeat.toArray(), [1 / tileCount, 1 / tileCount]);
  }
});

test('Sydney roofs cap every ridge with one connected, shell-following tiled surface', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  for (const shell of SYDNEY_SHELLS) {
    const cap = model.root.getObjectByName(`${shell.id}:ridge-closure`) as THREE.Mesh;
    assert.ok(cap, `${shell.id}:ridge-closure`);
    const positions = cap.geometry.getAttribute('position');
    const index = cap.geometry.getIndex();
    assert.equal(positions.count, 165, `${shell.id} ridge should be a 33 by 5 grid, not separate blocks`);
    assert.equal(index?.count, 768);
    assert.equal(connectedComponentCount(cap.geometry), 1, `${shell.id} ridge cap must be continuous`);
    assert.equal(cap.geometry.groups.length, 0, `${shell.id} uses a single tiled material`);

    const ridge: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) ridge.push(sydneyShellPoint(shell, 1, 1, i / 32));
    const vertex = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      const distance = Math.min(...ridge.map((point) => point.distanceTo(vertex)));
      assert.ok(distance < .03, `${shell.id} ridge vertex ${i} drifts ${distance.toFixed(4)} from the shell ridge`);
    }
  }
});

test('Sydney side-shell cladding stays continuous with no detached strip geometry', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const sideShells = SYDNEY_SHELLS.filter((shell) => shell.facade !== 'foyer');
  assert.equal(sideShells.length, 7);
  for (const shell of sideShells) {
    const mesh = model.root.getObjectByName(`${shell.id}:side-shells`) as THREE.Mesh;
    assert.ok(mesh, `${shell.id}:side-shells`);
    assert.equal(mesh.geometry.getAttribute('position').count, shell.facade === 'louvre' ? 702 : 540,
      `${shell.id} must carry both mirrored surfaces without extra seam batches`);
    assert.equal(connectedComponentCount(mesh.geometry), 2,
      `${shell.id} side-shell mesh should be two mirrored cladding surfaces`);
    assert.equal(model.root.getObjectByName(`${shell.id}:side-shell-edges`), undefined,
      `${shell.id} must not use chunky applied seam bars`);
    const tileMaterial = mesh.material as THREE.MeshPhysicalMaterial;
    assert.equal(tileMaterial.userData.pbrSurface, 'sydneyCeramic');
    assert.equal(mesh.castShadow, true);
  }
});

test('Sydney louvres sit behind the lip with separate teal glazing and dense fins', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const meshes = modelMeshes(model);
  const foyerGlass = meshes.get('concert-north-foyer:glass')!.material as THREE.MeshPhysicalMaterial;
  const foyerMullions = meshes.get('concert-north-foyer:mullions')!.material as THREE.MeshPhysicalMaterial;
  const louvreGlassMaterial = meshes.get('concert-high:recessed-louvre')!.material as THREE.MeshPhysicalMaterial;
  const finMaterial = meshes.get('concert-high:louvre-fins')!.material as THREE.MeshPhysicalMaterial;
  assert.notEqual(louvreGlassMaterial, foyerGlass, 'dark teal louvre backing is not the foyer glass');
  assert.notEqual(finMaterial, foyerMullions, 'louvre fins have their own bronze tone');
  assert.equal(louvreGlassMaterial.userData.pbrSurface, 'architecturalGlass');
  assert.equal(finMaterial.userData.pbrSurface, 'bronze');
  assert.ok(louvreGlassMaterial.clearcoat! > foyerGlass.clearcoat!);
  assert.ok(finMaterial.color.getHex() !== foyerMullions.color.getHex());
  assert.ok(louvreGlassMaterial.opacity > foyerGlass.opacity);

  for (const shell of SYDNEY_SHELLS.filter((definition) => definition.facade === 'louvre')) {
    const lip = sydneyShellPoint(shell, 1, 1, 0);
    const fins = meshes.get(`${shell.id}:louvre-fins`)!;
    assert.equal(fins.userData.finCount, 64, `${shell.id} should have 32 paired fin lines`);
    assert.equal(fins.castShadow, false);
    assert.equal(fins.geometry.getAttribute('position').count, 32 * 2 * 3 * 24,
      `${shell.id} fin batch should contain exactly 64 mullion bars`);
    const bounds = new THREE.Box3().setFromObject(fins);
    assert.ok(bounds.max.y < lip.y, `${shell.id} fins must stay below the roof lip`);
    const louvreBounds = new THREE.Box3().setFromObject(meshes.get(`${shell.id}:recessed-louvre`)!);
    assert.ok(louvreBounds.max.z < lip.z, `${shell.id} louvre backing stays behind the lip`);
  }
});

test('Sydney south foyers add framed bronze door leaves and pull handles', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const meshes = modelMeshes(model);
  const entries = SYDNEY_SHELLS.filter((shell) => shell.facade === 'entry');
  assert.equal(entries.length, 3);
  for (const shell of entries) {
    const doors = meshes.get(`${shell.id}:entry-door-frames`)!;
    const glass = meshes.get(`${shell.id}:glass`)!;
    assert.ok(doors, `${shell.id}:entry-door-frames`);
    assert.equal(doors.userData.doorLeaves, 8);
    assert.equal(doors.castShadow, false);
    assert.equal((doors.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'bronze');
    assert.ok(doors.geometry.getAttribute('position').count > 700,
      `${shell.id} doors should include jambs, transoms, handles and lever arms`);
    const doorBounds = new THREE.Box3().setFromObject(doors);
    const glassBounds = new THREE.Box3().setFromObject(glass);
    assert.ok(doorBounds.min.z < glassBounds.min.z, `${shell.id} door frames sit in front of the glass`);
    assert.ok(doorBounds.min.x >= glassBounds.min.x - .005 && doorBounds.max.x <= glassBounds.max.x + .005);
    assert.ok(doorBounds.min.y >= glassBounds.min.y - .005 && doorBounds.max.y < glassBounds.max.y);
  }
});

test('Sydney podium has glazed belts, mullions and an enclosed lower foyer', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const meshes = modelMeshes(model);
  const glassMat = meshes.get('podium:recessed-window-belts')!.material as THREE.MeshPhysicalMaterial;
  assert.equal(glassMat.userData.pbrSurface, 'architecturalGlass');
  assert.equal(glassMat.transparent, true);
  assert.ok(glassMat.opacity > .5 && glassMat.clearcoat! > .4);
  const mullions = meshes.get('podium:window-belt-mullions')!;
  assert.equal(mullions.userData.mullionCount, 89);
  assert.equal((mullions.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'bronze');
  assert.ok(mullions.geometry.getAttribute('position').count > 2000);

  const glazing = meshes.get('podium:lower-entry-glazing')!;
  const frames = meshes.get('podium:lower-entry-frames')!;
  assert.equal(glazing.material, glassMat, 'lower foyer shares the recessed glazing material');
  assert.equal(frames.material, mullions.material);
  assert.equal(frames.castShadow, false);
  const glazingBounds = new THREE.Box3().setFromObject(glazing);
  const stairsBounds = new THREE.Box3().setFromObject(meshes.get('podium:monumental-stair-treads')!);
  assert.ok((glazingBounds.max.x - glazingBounds.min.x) * 22 > 90, 'the glazed lower foyer spans the stair opening');
  assert.ok((glazingBounds.max.y - glazingBounds.min.y) * 22 > 2, 'lower foyer reads as a full-height glazed wall');
  assert.ok(glazingBounds.min.z < stairsBounds.max.z && glazingBounds.max.z > stairsBounds.min.z);

  const origin = new THREE.Vector3(
    (glazingBounds.min.x + glazingBounds.max.x) / 2 + (glazingBounds.max.x - glazingBounds.min.x) / 64,
    (glazingBounds.min.y + glazingBounds.max.y) / 2,
    stairsBounds.min.z - .1,
  );
  const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, 0, 1));
  const hit = ray.intersectObjects([glazing, frames, meshes.get('podium:lower-entry-recess')!], false)[0];
  assert.ok(hit, 'a straight view under the stairs must meet the enclosed lower foyer');
  assert.equal(hit.object, glazing, 'between mullions the first surface is glazing, not an open concourse');
  assert.ok(Math.abs(hit.point.z - glazingBounds.max.z) < .01);
});

test('Sydney stair forecourt has six globe lamps that warm up for night lighting', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const meshes = modelMeshes(model);
  const globes = meshes.get('podium:globe-lamp-globes')!;
  const posts = meshes.get('podium:globe-lamp-posts')!;
  assert.equal(globes.userData.globeCount, 6);
  assert.equal(globes.castShadow, false);
  assert.equal(globes.receiveShadow, false);
  assert.equal((globes.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'glazedCeramic');
  assert.equal((posts.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'wroughtIron');
  const globeBounds = new THREE.Box3().setFromObject(globes);
  const postBounds = new THREE.Box3().setFromObject(posts);
  const stairsBounds = new THREE.Box3().setFromObject(meshes.get('podium:monumental-stair-treads')!);
  assert.ok(globeBounds.max.z < stairsBounds.min.z, 'lamp globes stand on the forecourt in front of the stairs');
  assert.ok(postBounds.min.y > .1 && globeBounds.min.y > postBounds.min.y);
  assert.ok(postBounds.max.y > globeBounds.min.y, 'globes seat into their bronze collars, not floating');

  const lampMaterial = globes.material as THREE.MeshStandardMaterial;
  model.applyNightGlow(0);
  const day = lampMaterial.emissiveIntensity;
  assert.equal(day, .035);
  assert.ok(lampMaterial.emissive.r > .9 && lampMaterial.emissive.g > .5 && lampMaterial.emissive.g < .8);
  assert.ok(lampMaterial.emissive.b < .4 && lampMaterial.emissive.r > lampMaterial.emissive.g);
  assert.ok(lampMaterial.emissive.g > lampMaterial.emissive.b, 'lamps cast a warm yellow light');
  model.applyNightGlow(1);
  assert.ok(lampMaterial.emissiveIntensity > day * 30, 'lamps should become visible light sources at night');
  const louvre = meshes.get('concert-high:recessed-louvre')!.material as THREE.MeshStandardMaterial;
  assert.ok(louvre.emissiveIntensity > 0, 'night mode also lifts the recessed louvre glass');
  for (const object of [globes, posts]) {
    const part = model.explodables.find((entry) => entry.object === object);
    assert.deepEqual(part?.explodeVec.toArray(), [0, .17, -.22]);
  }
});

test('Sydney display modes and explode vectors include every new part without losing originals', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const meshes = [...modelMeshes(model).values()];
  const exploded = model.explodables.map((entry) => entry.object);
  assert.equal(exploded.length, meshes.length, 'every mesh must participate in structural explode');
  assert.equal(new Set(exploded).size, meshes.length, 'each mesh should be registered once');
  for (const part of model.explodables) {
    assert.ok(part.explodeVec.length() > .01, `${part.object.name} has no useful explode movement`);
    assert.ok(part.basePos.equals(part.object.position));
  }
  const movement = (name: string) => model.explodables
    .find((entry) => entry.object.name === name)?.explodeVec.toArray();
  assert.deepEqual(movement('podium:lower-entry-glazing'), [0, .24, -.33]);
  assert.deepEqual(movement('podium:globe-lamp-globes'), [0, .17, -.22]);
  for (const shell of SYDNEY_SHELLS.filter((shell) => shell.facade === 'entry')) {
    const vector = movement(`${shell.id}:entry-door-frames`)!;
    assert.ok(vector[1] > 0 && vector[2] < 0, `${shell.id} doors should lift out toward the forecourt`);
  }
  for (const shell of SYDNEY_SHELLS.filter((shell) => shell.facade === 'louvre')) {
    const vector = movement(`${shell.id}:louvre-fins`)!;
    assert.ok(vector[1] > 0 && vector[2] > 0, `${shell.id} louvres lift out toward the harbour side`);
    const backing = movement(`${shell.id}:recessed-louvre`)!;
    assert.deepEqual(vector, backing, `${shell.id} fins and backing explode together`);
  }

  const globe = model.root.getObjectByName('podium:globe-lamp-globes') as THREE.Mesh;
  const original = globe.material;
  model.applyDisplayMode('maquette');
  assert.notEqual(globe.material, original);
  assert.ok(meshes.every((mesh) => !(mesh.material as THREE.Material & { wireframe?: boolean }).wireframe));
  model.applyDisplayMode('wireframe');
  assert.ok(meshes.every((mesh) => {
    const material = mesh.material as THREE.MeshBasicMaterial;
    return material instanceof THREE.MeshBasicMaterial && material.wireframe;
  }), 'wireframe mode must cover the added railings, doors, fins and lamps too');
  model.applyDisplayMode('standard');
  assert.equal(globe.material, original);
  for (const name of ['concert-high:ridge-closure', 'concert-high:louvre-fins',
    'podium:lower-entry-frames', 'podium:window-belt-mullions']) {
    const mesh = model.root.getObjectByName(name) as THREE.Mesh;
    assert.ok(mesh && !(mesh.material as THREE.Material & { wireframe?: boolean }).wireframe);
  }
});
