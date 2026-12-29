import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { adaptGltfSceneToArchitecture } from './gltfAdapter';

test('adaptGltfSceneToArchitecture grounds model, infers layers, switches modes, animates night glow, extracts hotspots, and disposes cleanly', () => {
  const scene = new THREE.Group();

  const foundationMat = new THREE.MeshStandardMaterial({
    name: 'stone_base',
    color: 0x999999,
    roughness: 0.85,
  });
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4), foundationMat);
  foundation.name = 'foundation_plinth';
  foundation.position.set(2, 5, -3); // intentionally offset and floating
  scene.add(foundation);

  const glassMat = new THREE.MeshStandardMaterial({
    name: 'curtain_glass',
    color: 0x446688,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.65,
    emissive: new THREE.Color(0xffe0a0),
    emissiveIntensity: 0.2,
  });
  glassMat.userData.nightGlow = { dayIntensity: 0.05, nightIntensity: 1.8 };
  const facade = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 2), glassMat);
  facade.name = 'facade_body';
  facade.position.set(2, 7, -3);
  scene.add(facade);

  const customCrownMat = new THREE.MeshStandardMaterial({
    name: 'roof_cap',
    color: 0xd4a853,
    metalness: 0.9,
    roughness: 0.25,
  });
  const crown = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), customCrownMat);
  crown.name = 'custom_spire';
  crown.userData.explodeVec = [0, 2.5, 0];
  crown.position.set(2, 9, -3);
  scene.add(crown);

  const hotspotEmpty = new THREE.Object3D();
  hotspotEmpty.name = 'hotspot_crown';
  hotspotEmpty.position.set(2, 9.5, -3);
  scene.add(hotspotEmpty);

  const hotspotByProp = new THREE.Object3D();
  hotspotByProp.name = 'anchor_01';
  hotspotByProp.userData.hotspotId = 'entry-portal';
  hotspotByProp.position.set(2, 5.2, -1);
  scene.add(hotspotByProp);

  const arch = adaptGltfSceneToArchitecture(scene, {
    historicMaquette: true,
    groundToZero: true,
    normalizeHeight: 10,
  });

  // Grounding & height normalization (raw height = 9.5 - 4.5 = 5 -> scale 2 => height 10)
  const bounds = new THREE.Box3().setFromObject(arch.root);
  assert.ok(Math.abs(bounds.min.y) < 1e-5, `expected min.y=0, got ${bounds.min.y}`);
  assert.ok(Math.abs(bounds.max.y - 10) < 1e-5, `expected max.y=10, got ${bounds.max.y}`);
  const center = bounds.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(center.x) < 1e-5 && Math.abs(center.z) < 1e-5, 'expected centered XZ footprint');

  // Explode vectors
  assert.equal(arch.explodables.length, 3);
  const fPart = arch.explodables.find((p) => p.object === foundation);
  const sPart = arch.explodables.find((p) => p.object === facade);
  const cPart = arch.explodables.find((p) => p.object === crown);
  assert.ok(fPart && sPart && cPart);
  assert.ok(fPart.explodeVec.y < 0);
  assert.ok(sPart.explodeVec.y > 0);
  assert.equal(cPart.explodeVec.y, 2.5);

  // Hotspot extraction in normalized root local space
  assert.ok(arch.extractedHotspots);
  assert.ok(Array.isArray(arch.extractedHotspots.crown));
  assert.ok(Math.abs(arch.extractedHotspots.crown[1] - 10) < 1e-4);
  assert.ok(Array.isArray(arch.extractedHotspots['entry-portal']));
  assert.ok(Math.abs(arch.extractedHotspots['entry-portal'][2] - 4) < 1e-4);

  // Display mode switching
  arch.applyDisplayMode('maquette');
  assert.notEqual(foundation.material, foundationMat);
  assert.notEqual(facade.material, glassMat);
  assert.notEqual(crown.material, customCrownMat);
  arch.applyDisplayMode('wireframe');
  assert.equal((foundation.material as unknown as THREE.MeshBasicMaterial).wireframe, true);
  assert.equal((facade.material as unknown as THREE.MeshBasicMaterial).wireframe, true);
  arch.applyDisplayMode('standard');
  assert.equal(foundation.material, foundationMat);
  assert.equal(facade.material, glassMat);
  assert.equal(crown.material, customCrownMat);

  // Night glow interpolation
  arch.applyNightGlow(0);
  assert.ok(Math.abs(glassMat.emissiveIntensity - 0.05) < 1e-5);
  arch.applyNightGlow(1);
  assert.ok(Math.abs(glassMat.emissiveIntensity - 1.8) < 1e-5);

  // Dispose tracking
  let disposedGeos = 0;
  let disposedMats = 0;
  foundation.geometry.addEventListener('dispose', () => disposedGeos++);
  foundationMat.addEventListener('dispose', () => disposedMats++);
  arch.dispose();
  assert.equal(disposedGeos, 1);
  assert.equal(disposedMats, 1);
});
