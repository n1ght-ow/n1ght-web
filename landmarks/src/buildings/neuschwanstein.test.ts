import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Neuschwanstein Palas roofs use the photograph-steep copper pitch and preserve the tower hierarchy', () => {
  const model = buildArchitectureModel('neuschwanstein');
  try {
    model.root.updateWorldMatrix(true, true);
    const roofs = model.root.getObjectByName('neuschwanstein:c08-palas-steep-roofs');
    const dormers = model.root.getObjectByName('neuschwanstein:c08-palas-roof-wall-dormers');
    const dormerGlazing = model.root.getObjectByName('neuschwanstein:c08-palas-dormer-glazing');
    const cresting = model.root.getObjectByName('neuschwanstein:c08-palas-ridge-cresting');
    const turret = model.root.getObjectByName('neuschwanstein:c08-palas-ridge-turret');
    const turretSpire = model.root.getObjectByName('neuschwanstein:c08-palas-ridge-turret-slate-spire');
    const northShaft = model.root.getObjectByName('neuschwanstein:c03-north-stair-tower-shaft-and-taper');
    const northCone = model.root.getObjectByName('neuschwanstein:c03-north-stair-tower-slate-cone');
    assert.ok(roofs, 'named Palas roof batch');
    assert.ok(dormers, 'named Palas roof dormers');
    assert.ok(dormerGlazing, 'named Palas dormer glazing');
    assert.ok(cresting, 'named Palas iron ridge crest');
    assert.ok(turret && turretSpire, 'named Palas ridge turret');
    assert.ok(northShaft && northCone, 'named north tower');

    const palasRoofs = roofs.userData.palasRoofs as Array<{
      id: string;
      width: number;
      length: number;
      eave: number;
      rise: number;
    }>;
    assert.equal(palasRoofs.length, 2);
    for (const roof of palasRoofs) {
      const pitch = THREE.MathUtils.radToDeg(Math.atan2(roof.rise, roof.width / 2));
      assert.ok(pitch >= 56 && pitch <= 63,
        `${roof.id} copper pitch ${pitch.toFixed(1)}° must follow the steep reference roof, not a low Alpine gable`);
    }

    const roofBounds = new THREE.Box3().setFromObject(roofs);
    const dormerBounds = new THREE.Box3().setFromObject(dormers);
    const dormerGlazingBounds = new THREE.Box3().setFromObject(dormerGlazing);
    const turretBounds = new THREE.Box3().setFromObject(turret).union(new THREE.Box3().setFromObject(turretSpire));
    const towerBounds = new THREE.Box3().setFromObject(northShaft).union(new THREE.Box3().setFromObject(northCone));
    assert.ok(dormerBounds.max.y > roofBounds.min.y + .12, 'roof dormers must break the roof silhouette');
    assert.ok(dormerGlazingBounds.min.z < -.1 && dormerGlazingBounds.max.z > .1,
      'dormer glazing must exist on both long roof faces');
    assert.ok(turretBounds.max.y > roofBounds.max.y + .15, 'the ridge turret must rise above the copper ridge');
    assert.ok(towerBounds.max.y > turretBounds.max.y + .18,
      'the north stair tower must dominate the roof turret as in the south reference photograph');
  } finally {
    model.dispose();
  }
});

test('Neuschwanstein Palas main roof planes carry the recorded copper covering, not slate', () => {
  const model = buildArchitectureModel('neuschwanstein');
  try {
    model.root.updateWorldMatrix(true, true);
    const roofs = model.root.getObjectByName('neuschwanstein:c08-palas-steep-roofs') as THREE.Mesh;
    assert.ok(roofs, 'named Palas roof batch');
    const covering = roofs.material as THREE.MeshStandardMaterial;
    assert.notEqual(covering.color.getHex(), 0x3c444d,
      'the Palas main roofs must not reuse the blue-grey slate covering');
    assert.ok(covering.metalness >= .2 && covering.color.r > covering.color.b,
      'the recorded copper roof needs a warm metallic covering');
    const slatePlanes = model.root.getObjectByName('neuschwanstein:c08-slate-roof-planes') as THREE.Mesh;
    assert.ok(slatePlanes, 'named remaining slate roof batch');
    assert.equal((slatePlanes.material as THREE.MeshStandardMaterial).color.getHex(), 0x3c444d,
      'the gateway roof batch must stay slate');
    assert.equal((roofs.userData.palasRoofs as Array<{ id: string }>).length, 2,
      'the two Palas main roofs must stay separate');
    const triangles = roofs.geometry.index
      ? roofs.geometry.index.count / 3
      : roofs.geometry.getAttribute('position').count / 3;
    assert.equal(triangles, 48, 'changing the covering must not rebuild or merge away the two Palas main roofs');
  } finally {
    model.dispose();
  }
});
