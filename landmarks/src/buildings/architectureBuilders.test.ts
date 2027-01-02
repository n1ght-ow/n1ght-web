import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LANDMARKS, type LandmarkId } from '../data/landmarks';
import { buildArchitectureModel } from './architectureBuilders';

// Real-world height-to-footprint ratio guardrails (minRatio, maxRatio) to catch any grotesque distortion.
const ASPECT_GUARDRAILS: Record<LandmarkId, { minH: number; maxH: number; minAspect: number; maxAspect: number }> = {
  'temple-of-heaven': { minH: 4.20, maxH: 4.32, minAspect: 0.35, maxAspect: 0.41 },
  eiffel: { minH: 7.4, maxH: 8.6, minAspect: 1.8, maxAspect: 2.8 },
  'taj-mahal': { minH: 4.8, maxH: 6.0, minAspect: 0.65, maxAspect: 0.98 },
  'sydney-opera': { minH: 2.3, maxH: 3.4, minAspect: 0.22, maxAspect: 0.5 },
  'giza-pyramid': { minH: 3.7, maxH: 4.5, minAspect: 0.45, maxAspect: 0.68 },
  colosseum: { minH: 1.85, maxH: 2.5, minAspect: 0.22, maxAspect: 0.36 },
  parthenon: { minH: 1.9, maxH: 2.8, minAspect: 0.22, maxAspect: 0.42 },
  'burj-khalifa': { minH: 8.27, maxH: 8.29, minAspect: 4.22, maxAspect: 4.31 },
  'cheong-wa-dae': { minH: 2.38, maxH: 2.56, minAspect: 0.16, maxAspect: 0.21 },
  'empire-state': { minH: 7.8, maxH: 8.8, minAspect: 2.6, maxAspect: 4.0 },
  'pisa-tower': { minH: 6.7, maxH: 7.7, minAspect: 2.0, maxAspect: 3.2 },
  'sagrada-familia': { minH: 7.6, maxH: 8.8, minAspect: 1.2, maxAspect: 1.8 },
  'elizabeth-tower': { minH: 7.2, maxH: 8.2, minAspect: 5.2, maxAspect: 7.4 },
  'angkor-wat': { minH: 2.085, maxH: 2.105, minAspect: 0.244, maxAspect: 0.25 },
  'petra-treasury': { minH: 6.2, maxH: 7.8, minAspect: 0.85, maxAspect: 1.35 },
  'chichen-itza': { minH: 3.5, maxH: 4.4, minAspect: 0.42, maxAspect: 0.66 },
  'potala-palace': { minH: 4.06, maxH: 4.22, minAspect: 0.32, maxAspect: 0.40 },
  'petronas-towers': { minH: 7.8, maxH: 8.8, minAspect: 1.55, maxAspect: 2.25 },
  'st-basils': { minH: 5.2, maxH: 6.4, minAspect: 0.72, maxAspect: 1.10 },
  'hagia-sophia': { minH: 3.12, maxH: 3.20, minAspect: 0.58, maxAspect: 0.63 },
  neuschwanstein: { minH: 3.85, maxH: 3.90, minAspect: 0.49, maxAspect: 0.54 },
  'hungarian-parliament': { minH: 3.70, maxH: 3.90, minAspect: 0.33, maxAspect: 0.37 },
  'white-house': { minH: 2.2, maxH: 3.1, minAspect: 0.22, maxAspect: 0.38 },
  'golden-gate-bridge': { minH: 1.12, maxH: 1.17, minAspect: 0.095, maxAspect: 0.11 },
  'brasilia-cathedral': { minH: 3.1, maxH: 4.1, minAspect: 0.34, maxAspect: 0.54 },
  'great-mosque-djenne': { minH: 1.86, maxH: 1.95, minAspect: 0.21, maxAspect: 0.25 },
  'hall-of-supreme-harmony': { minH: 3.74, maxH: 3.75, minAspect: 0.34, maxAspect: 0.48 },
  'badaling-great-wall': { minH: 3.20, maxH: 4.10, minAspect: 0.30, maxAspect: 0.46 },
  'tower-of-buddhist-incense': { minH: 5.55, maxH: 5.95, minAspect: 0.85, maxAspect: 1.25 },
  'yingxian-wooden-pagoda': { minH: 6.55, maxH: 6.95, minAspect: 1.25, maxAspect: 1.80 },
  'yellow-crane-tower': { minH: 5.45, maxH: 5.80, minAspect: 1.05, maxAspect: 1.45 },
  'chengqi-tulou': { minH: 1.85, maxH: 2.25, minAspect: 0.20, maxAspect: 0.30 },
  'shanghai-tower': { minH: 9.20, maxH: 9.75, minAspect: 3.00, maxAspect: 3.95 },
  'cctv-headquarters': { minH: 5.60, maxH: 6.10, minAspect: 1.05, maxAspect: 1.45 },
  'beijing-national-stadium': { minH: 1.65, maxH: 2.05, minAspect: 0.16, maxAspect: 0.26 },
  'canton-tower': { minH: 9.35, maxH: 9.85, minAspect: 3.50, maxAspect: 4.80 },
  'us-capitol': { minH: 3.80, maxH: 4.30, minAspect: 0.34, maxAspect: 0.46 },
  'chrysler-building': { minH: 8.15, maxH: 8.65, minAspect: 3.20, maxAspect: 5.50 },
  'space-needle': { minH: 7.15, maxH: 7.60, minAspect: 2.75, maxAspect: 3.65 },
  'gateway-arch': { minH: 7.40, maxH: 7.95, minAspect: 0.72, maxAspect: 0.92 },
  'lincoln-memorial': { minH: 2.85, maxH: 3.20, minAspect: 0.34, maxAspect: 0.46 },
  fallingwater: { minH: 3.40, maxH: 3.95, minAspect: 0.50, maxAspect: 0.72 },
  'guggenheim-museum': { minH: 4.05, maxH: 4.45, minAspect: 0.65, maxAspect: 0.88 },
  'walt-disney-concert-hall': { minH: 3.95, maxH: 4.65, minAspect: 0.48, maxAspect: 0.68 },
  'independence-hall': { minH: 4.95, maxH: 5.35, minAspect: 0.50, maxAspect: 0.68 },
  'one-world-trade-center': { minH: 9.50, maxH: 10.00, minAspect: 3.20, maxAspect: 4.40 },
  'oriental-pearl-tower': { minH: 6.95, maxH: 7.10, minAspect: 2.80, maxAspect: 3.15 },
  'notre-dame': { minH: 4.70, maxH: 4.90, minAspect: 0.68, maxAspect: 0.82 },
  'cologne-cathedral': { minH: 5.18, maxH: 5.30, minAspect: 1.04, maxAspect: 1.14 },
};

test('Brasília bell hoods and interior surfaces stay above their supporting blade', () => {
  const model = buildArchitectureModel('brasilia-cathedral');
  try {
    const hoods = model.root.getObjectByName('brasilia-cathedral:c09-four-open-bell-hoods');
    const blade = model.root.getObjectByName('brasilia-cathedral:c09-campanario-concrete-blade');
    assert.ok(hoods && blade);
    const hoodBounds = new THREE.Box3().setFromObject(hoods);
    const bladeBounds = new THREE.Box3().setFromObject(blade);
    assert.ok(hoodBounds.min.x > bladeBounds.min.x && hoodBounds.max.x < bladeBounds.max.x);
    assert.ok(hoodBounds.min.z > .95 && hoodBounds.max.z < 1.65);
    assert.ok(hoodBounds.min.y < bladeBounds.max.y && hoodBounds.max.y > bladeBounds.max.y);
  } finally {
    model.dispose();
  }
});

test('Djenné north portal stays clear of the side buttresses', () => {
  const model = buildArchitectureModel('great-mosque-djenne');
  try {
    model.root.updateMatrixWorld(true);
    const wall = model.root.getObjectByName('great-mosque-djenne:c07-c12-west-and-side-walls-with-deep-openings');
    const buttresses = model.root.getObjectByName('great-mosque-djenne:c03-c07-buttresses-and-parapet-tips');
    assert.ok(wall && buttresses);
    const direction = new THREE.Vector3(-1, 0, 0);
    const through = new THREE.Raycaster(new THREE.Vector3(3.0, .52, 1.0825), direction, 0, .77);
    assert.equal(through.intersectObjects([wall, buttresses], false).length, 0);
    through.set(new THREE.Vector3(3.0, .79, 1.0825), direction);
    assert.ok(through.intersectObjects([wall, buttresses], false).length > 0);
  } finally {
    model.dispose();
  }
});

test('all 49 architectural models build cleanly with finite geometry, grounded bases, and authentic proportions', () => {
  assert.equal(LANDMARKS.length, 49);

  for (const landmark of LANDMARKS) {
    const model = buildArchitectureModel(landmark.id);
    assert.ok(model.explodables.length >= 4, `${landmark.id} should contain multiple structural/facade/crown parts`);

    let meshCount = 0;
    let totalVertices = 0;
    let pbrStandardMaterials = 0;
    model.root.traverse((obj: THREE.Object3D) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshCount++;
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        pbrStandardMaterials++;
        assert.ok(
          typeof mat.userData.pbrSurface === 'string',
          `${landmark.id} MeshStandardMaterial must have PBR metallic-roughness shader surface metadata`,
        );
        assert.ok(
          mat.roughness >= 0.04 && mat.roughness <= 0.99,
          `${landmark.id} material roughness ${mat.roughness} out of physical bounds`,
        );
        assert.ok(
          mat.metalness >= 0 && mat.metalness <= 1,
          `${landmark.id} material metalness ${mat.metalness} out of physical bounds`,
        );
      }
      const pos = obj.geometry.getAttribute('position');
      assert.ok(pos && pos.count > 0, `${landmark.id} mesh must have vertices`);
      totalVertices += pos.count;
      for (let i = 0; i < pos.count; i++) {
        assert.ok(Number.isFinite(pos.getX(i)), `${landmark.id} NaN X vertex`);
        assert.ok(Number.isFinite(pos.getY(i)), `${landmark.id} NaN Y vertex`);
        assert.ok(Number.isFinite(pos.getZ(i)), `${landmark.id} NaN Z vertex`);
      }
    });

    assert.ok(meshCount >= 4 && meshCount <= 160, `${landmark.id} mesh count ${meshCount} should be well-batched`);
    assert.equal(pbrStandardMaterials, meshCount, `${landmark.id} every architectural mesh should use Metallic-Roughness PBR materials`);
    assert.ok(totalVertices >= 500, `${landmark.id} should have rich procedural geometry (got ${totalVertices} verts)`);

    const box = new THREE.Box3().setFromObject(model.root);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(box.min.y >= -0.15 && box.min.y <= 0.15, `${landmark.id} should sit grounded near y=0 (min.y=${box.min.y.toFixed(3)})`);

    const maxHoriz = Math.max(size.x, size.z);
    const aspect = size.y / maxHoriz;
    const guard = ASPECT_GUARDRAILS[landmark.id];
    assert.ok(
      size.y >= guard.minH && size.y <= guard.maxH,
      `${landmark.id} height ${size.y.toFixed(2)} outside [${guard.minH}, ${guard.maxH}]`,
    );
    assert.ok(
      aspect >= guard.minAspect && aspect <= guard.maxAspect,
      `${landmark.id} height/width aspect ${aspect.toFixed(2)} outside [${guard.minAspect}, ${guard.maxAspect}]`,
    );

    // Verify all hotspots stay inside an expanded bounding box around the model
    const padded = box.clone().expandByScalar(0.85);
    for (const hs of landmark.hotspots) {
      const pt = new THREE.Vector3(...hs.markerPos);
      assert.ok(
        padded.containsPoint(pt),
        `${landmark.id} hotspot "${hs.id}" markerPos [${hs.markerPos.join(', ')}] is far outside model bounds`,
      );
    }

    // Verify interactive modes & explode transitions do not throw
    model.applyDisplayMode('maquette');
    model.applyDisplayMode('wireframe');
    model.applyDisplayMode('standard');
    model.applyNightGlow(1);
    model.applyNightGlow(0);
    model.dispose();
  }
});
