import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyArchitecturalPbrShader,
  createArchitecturalPbrMaterial,
  inferPbrSurfaceType,
  patchPbrShaderSource,
  PBR_SURFACE_PROFILES,
  type PbrSurfaceType,
} from './pbrMaterialShader';

test('all PBR surface profiles define valid metallic-roughness parameters', () => {
  const types = Object.keys(PBR_SURFACE_PROFILES) as PbrSurfaceType[];
  assert.ok(types.length >= 13, 'should expose all architectural PBR surface types');

  for (const surface of types) {
    const profile = PBR_SURFACE_PROFILES[surface];
    assert.ok(Number.isInteger(profile.shaderId) && profile.shaderId >= 0 && profile.shaderId <= 11);
    assert.ok(profile.scale > 0 && Number.isFinite(profile.scale));
    assert.ok(profile.albedoVar >= 0 && profile.albedoVar <= 0.5);
    assert.ok(profile.roughnessVar >= 0 && profile.roughnessVar <= 0.5);
    assert.ok(profile.metalnessVar >= 0 && profile.metalnessVar <= 0.5);
    assert.ok(profile.bumpStrength > 0 && profile.bumpStrength < 0.05);
    assert.ok(profile.cavityStrength >= 0 && profile.cavityStrength <= 0.6);
    assert.ok(profile.envMapIntensity >= 0.5 && profile.envMapIntensity <= 2.0);
  }
});

test('patchPbrShaderSource injects metallic-roughness PBR chunks cleanly into Three.js Standard and Physical shaders', () => {
  for (const libName of ['standard', 'physical'] as const) {
    const lib = THREE.ShaderLib[libName];
    const patched = patchPbrShaderSource(lib.vertexShader, lib.fragmentShader);

    assert.ok(patched.vertexShader.includes('varying vec3 vPbrObjPos;'), `${libName} vertex should declare vPbrObjPos`);
    assert.ok(patched.vertexShader.includes('varying vec2 vPbrUv;'), `${libName} vertex should pass calibrated tile UVs`);
    assert.ok(patched.vertexShader.includes('vPbrWorldNormal ='), `${libName} vertex should compute vPbrWorldNormal`);

    assert.ok(patched.fragmentShader.includes('PbrSurfaceSample evalArchitecturalPbr'), `${libName} frag should define evalArchitecturalPbr`);
    assert.ok(patched.fragmentShader.includes('roughnessFactor = clamp(roughnessFactor + pbrSample.roughDelta'), `${libName} frag should modulate roughnessFactor`);
    assert.ok(patched.fragmentShader.includes('metalnessFactor = clamp(metalnessFactor + pbrSample.metalDelta'), `${libName} frag should modulate metalnessFactor`);
    assert.ok(patched.fragmentShader.includes('computeSpecularOcclusion(pbrDotNV, pbrAo, material.roughness)'), `${libName} frag should compute specular cavity occlusion`);
    assert.ok(patched.fragmentShader.includes('dFdx(pbrHeight)'), `${libName} frag should apply derivative micro-normal bump`);
  }
});

test('inferPbrSurfaceType classifies metallic, glazed, marble, sandstone, and water materials accurately', () => {
  assert.equal(
    inferPbrSurfaceType(new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.22, metalness: 0.92 })),
    'gildedMetal',
  );
  assert.equal(
    inferPbrSurfaceType(new THREE.MeshStandardMaterial({ color: 0xd4dde2, roughness: 0.24, metalness: 0.90 })),
    'brushedMetal',
  );
  assert.equal(
    inferPbrSurfaceType(new THREE.MeshStandardMaterial({ color: 0x5c4a3c, roughness: 0.44, metalness: 0.68 })),
    'wroughtIron',
  );
  assert.equal(
    inferPbrSurfaceType(new THREE.MeshStandardMaterial({ color: 0xebe3d5, roughness: 0.48, metalness: 0.0 })),
    'marble',
  );
  assert.equal(
    inferPbrSurfaceType(
      new THREE.MeshPhysicalMaterial({
        color: 0x1a3029,
        roughness: 0.08,
        metalness: 0.04,
        clearcoat: 1.0,
      }),
    ),
    'water',
  );
  assert.equal(
    inferPbrSurfaceType(
      new THREE.MeshPhysicalMaterial({
        color: 0x153d80,
        roughness: 0.20,
        metalness: 0.0,
        clearcoat: 0.85,
      }),
    ),
    'glazedCeramic',
  );
});

test('createArchitecturalPbrMaterial clamps physical metallic-roughness bounds and sets shared cache keys', () => {
  const gold = createArchitecturalPbrMaterial({
    color: 0xe8bc54,
    roughness: 0.01,
    metalness: 1.2,
    surface: 'gildedMetal',
  });
  assert.ok(gold instanceof THREE.MeshStandardMaterial, 'gildedMetal uses pure metallic PBR workflow without white dielectric clearcoat');
  assert.equal(gold.roughness, 0.04);
  assert.equal(gold.metalness, 1.0);
  assert.equal(gold.userData.pbrSurface, 'gildedMetal');
  assert.equal(gold.customProgramCacheKey(), 'arch-pbr-mr:standard:v2');

  const glaze = createArchitecturalPbrMaterial({
    color: 0x153d80,
    roughness: 0.2,
    metalness: 0.0,
    surface: 'glazedCeramic',
  });
  assert.ok(glaze instanceof THREE.MeshPhysicalMaterial, 'glazedCeramic should use MeshPhysicalMaterial for clearcoat enamel');
  assert.equal(glaze.customProgramCacheKey(), 'arch-pbr-mr:physical:v2');

  const stoneMat = applyArchitecturalPbrShader(
    new THREE.MeshStandardMaterial({ color: 0xc9ae8b, roughness: 0.86, metalness: 0.0 }),
    'masonry',
  );
  assert.equal(stoneMat.userData.pbrSurface, 'masonry');
  assert.equal(stoneMat.customProgramCacheKey(), 'arch-pbr-mr:standard:v2');
  assert.ok(stoneMat.userData.pbrUniforms.uPbrProfile.value === 0);

  gold.dispose();
  glaze.dispose();
  stoneMat.dispose();
});
