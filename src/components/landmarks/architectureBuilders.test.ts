import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LANDMARKS, type LandmarkId } from '../../data/landmarks';
import { buildArchitectureModel } from './architectureBuilders';

// Real-world height-to-footprint ratio guardrails (minRatio, maxRatio) to catch any grotesque distortion.
const ASPECT_GUARDRAILS: Record<LandmarkId, { minH: number; maxH: number; minAspect: number; maxAspect: number }> = {
  'temple-of-heaven': { minH: 4.5, maxH: 6.4, minAspect: 0.35, maxAspect: 0.72 },
  eiffel: { minH: 7.4, maxH: 8.6, minAspect: 1.8, maxAspect: 2.8 },
  'taj-mahal': { minH: 4.8, maxH: 6.0, minAspect: 0.65, maxAspect: 0.98 },
  'sydney-opera': { minH: 2.3, maxH: 3.4, minAspect: 0.25, maxAspect: 0.5 },
  'giza-pyramid': { minH: 3.7, maxH: 4.5, minAspect: 0.45, maxAspect: 0.68 },
  colosseum: { minH: 1.85, maxH: 2.5, minAspect: 0.22, maxAspect: 0.36 },
  parthenon: { minH: 1.9, maxH: 2.8, minAspect: 0.22, maxAspect: 0.42 },
  'burj-khalifa': { minH: 7.8, maxH: 8.8, minAspect: 2.2, maxAspect: 3.5 },
  'kinkaku-ji': { minH: 3.4, maxH: 5.2, minAspect: 0.45, maxAspect: 0.85 },
  'empire-state': { minH: 7.8, maxH: 8.8, minAspect: 2.6, maxAspect: 4.0 },
  'pisa-tower': { minH: 6.7, maxH: 7.7, minAspect: 2.0, maxAspect: 3.2 },
  'sagrada-familia': { minH: 7.6, maxH: 8.8, minAspect: 1.2, maxAspect: 1.8 },
  'elizabeth-tower': { minH: 7.2, maxH: 8.2, minAspect: 5.2, maxAspect: 7.4 },
  'angkor-wat': { minH: 3.3, maxH: 4.5, minAspect: 0.38, maxAspect: 0.62 },
  'petra-treasury': { minH: 6.2, maxH: 7.8, minAspect: 0.85, maxAspect: 1.35 },
  'chichen-itza': { minH: 3.5, maxH: 4.4, minAspect: 0.42, maxAspect: 0.66 },
};

test('all 16 architectural models build cleanly with finite geometry, grounded bases, and authentic proportions', () => {
  assert.equal(LANDMARKS.length, 16);

  for (const landmark of LANDMARKS) {
    const model = buildArchitectureModel(landmark.id);
    assert.ok(model.explodables.length >= 4, `${landmark.id} should contain multiple structural/facade/crown parts`);

    let meshCount = 0;
    let totalVertices = 0;
    model.root.traverse((obj: THREE.Object3D) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshCount++;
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
