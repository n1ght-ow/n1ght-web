import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LANDMARKS, type LandmarkId, type LandmarkItem } from '../data/landmarks';
import {
  ARCHITECTURE_REGISTRY,
  getAllLandmarks,
  getLandmarkById,
  loadArchitectureModel,
  registerArchitectureSource,
  registerExternalLandmark,
  unregisterArchitectureSource,
  unregisterExternalLandmark,
} from './registry';

test('ARCHITECTURE_REGISTRY covers all 49 built-in landmarks', () => {
  assert.equal(LANDMARKS.length, 49);
  const keys = Object.keys(ARCHITECTURE_REGISTRY);
  assert.equal(keys.length, 49);
  for (const landmark of LANDMARKS) {
    assert.ok(ARCHITECTURE_REGISTRY[landmark.id], `missing registry entry for ${landmark.id}`);
  }
});

test('loadArchitectureModel dynamically loads procedural buildings and preserves camera constraints', async () => {
  const temple = await loadArchitectureModel('temple-of-heaven');
  try {
    assert.ok(temple.explodables.length >= 4);
    assert.equal(temple.constrainCamera, undefined);
  } finally {
    temple.dispose();
  }

  const pisa = await loadArchitectureModel('pisa-tower');
  try {
    assert.equal(typeof pisa.constrainCamera, 'function');
  } finally {
    pisa.dispose();
  }

  const chichen = await loadArchitectureModel('chichen-itza');
  try {
    assert.equal(typeof chichen.constrainCamera, 'function');
  } finally {
    chichen.dispose();
  }
});

test('registry supports overriding built-in sources and registering external landmarks', async () => {
  const testId = 'test-blender-pavilion';
  const customItem: LandmarkItem = {
    ...LANDMARKS[0],
    id: testId as LandmarkId,
    index: '99',
    nameZh: '测试展馆',
    nameEn: 'Test Pavilion',
  };

  registerExternalLandmark(customItem, {
    kind: 'procedural',
    load: async () => ({
      build: (ctx) => {
        ctx.addPart(
          ctx.geo(new THREE.BoxGeometry(1, 2, 1)),
          ctx.mat(new THREE.MeshStandardMaterial({ color: 0xdddddd }), 'plaster'),
        );
      },
    }),
  });

  try {
    assert.equal(getAllLandmarks().length, 50);
    assert.equal(getLandmarkById(testId)?.nameZh, '测试展馆');
    const built = await loadArchitectureModel(testId);
    assert.equal(built.explodables.length, 1);
    built.dispose();
  } finally {
    unregisterExternalLandmark(testId);
  }

  assert.equal(getAllLandmarks().length, 49);
  assert.equal(getLandmarkById(testId), undefined);

  // Source override for an existing built-in ID
  registerArchitectureSource('temple-of-heaven', {
    kind: 'procedural',
    load: async () => ({
      build: (ctx) => {
        ctx.addPart(
          ctx.geo(new THREE.BoxGeometry(1, 1, 1)),
          ctx.mat(new THREE.MeshStandardMaterial({ color: 0xaaaaaa }), 'plaster'),
        );
      },
    }),
  });
  try {
    const overridden = await loadArchitectureModel('temple-of-heaven');
    assert.equal(overridden.explodables.length, 1);
    overridden.dispose();
  } finally {
    unregisterArchitectureSource('temple-of-heaven');
  }
});
