import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LANDMARKS } from '../data/landmarks';
import { buildArchitectureModel } from './architectureBuilders';

const SCALE_M = 30; // 1 scene unit = 30 m

test('Cologne Cathedral matches official 1880 external survey proportions (1 u = 30 m)', () => {
  const model = buildArchitectureModel('cologne-cathedral');
  try {
    model.root.updateMatrixWorld(true);
    const fullBox = new THREE.Box3().setFromObject(model.root);
    const size = fullBox.getSize(new THREE.Vector3());

    // Grounded cleanly at y = 0 (Domplatte datum)
    assert.ok(Math.abs(fullBox.min.y) < 0.02, `Expected base near y=0, got ${fullBox.min.y}`);

    // Official survey dimensions: South tower 157.22 m (5.241 u), total length 144.58 m (4.819 u), transept span 86.25 m (2.875 u)
    const heightM = size.y * SCALE_M;
    const lengthM = size.z * SCALE_M;
    const transeptM = size.x * SCALE_M;

    assert.ok(heightM >= 156.5 && heightM <= 158.0, `Expected max height ~157.22 m, got ${heightM.toFixed(2)} m`);
    assert.ok(lengthM >= 143.0 && lengthM <= 146.5, `Expected external length ~144.58 m, got ${lengthM.toFixed(2)} m`);
    assert.ok(transeptM >= 85.0 && transeptM <= 88.0, `Expected transept span ~86.25 m, got ${transeptM.toFixed(2)} m`);

    // Iconic Cologne proportion: twin spires are taller than the entire cathedral length!
    assert.ok(size.y > size.z, `Twin towers (${heightM.toFixed(2)} m) must exceed cathedral length (${lengthM.toFixed(2)} m)`);

    // Verify South tower (+X) and North tower (-X) summits and subtle 0.04 m asymmetry
    const finials = model.root.getObjectByName('cologne-cathedral:c14-twin-spire-kreuzblumen-finials') as THREE.Mesh | undefined;
    assert.ok(finials, 'Missing twin spire Kreuzblumen finials mesh');
    const pos = finials.geometry.getAttribute('position');
    let maxNorthY = -Infinity;
    let maxSouthY = -Infinity;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(finials.matrixWorld);
      if (v.x < 0) maxNorthY = Math.max(maxNorthY, v.y);
      else maxSouthY = Math.max(maxSouthY, v.y);
    }
    assert.ok(
      Math.abs(maxSouthY * SCALE_M - 157.22) < 0.25,
      `South tower summit expected ~157.22 m, got ${(maxSouthY * SCALE_M).toFixed(2)} m`,
    );
    assert.ok(
      Math.abs(maxNorthY * SCALE_M - 157.18) < 0.25,
      `North tower summit expected ~157.18 m, got ${(maxNorthY * SCALE_M).toFixed(2)} m`,
    );
    assert.ok(maxSouthY >= maxNorthY, 'South tower should be slightly taller than North tower');

    // Crossing tower gilded star summit ~109.12 m (3.637 u)
    const crossingGold = model.root.getObjectByName('cologne-cathedral:c12-crossing-tower-gilded-star-and-apse-cross');
    assert.ok(crossingGold, 'Missing crossing tower gilded star mesh');
    const crossingBox = new THREE.Box3().setFromObject(crossingGold);
    const crossingTopM = crossingBox.max.y * SCALE_M;
    assert.ok(
      crossingTopM >= 108.5 && crossingTopM <= 110.0,
      `Crossing tower star summit expected ~109.12 m, got ${crossingTopM.toFixed(2)} m`,
    );

    // Main lead roof ridge ~61.10 m (2.037 u)
    const roofs = model.root.getObjectByName('cologne-cathedral:c11-steep-lead-roofs');
    assert.ok(roofs, 'Missing steep lead roofs mesh');
    const roofBox = new THREE.Box3().setFromObject(roofs);
    const ridgeM = roofBox.max.y * SCALE_M;
    assert.ok(ridgeM >= 60.5 && ridgeM <= 61.8, `Main roof ridge expected ~61.10 m, got ${ridgeM.toFixed(2)} m`);

    // Transept gable summit ~69.95 m (2.332 u)
    const transeptGables = model.root.getObjectByName('cologne-cathedral:c08-transept-gables-and-finials');
    assert.ok(transeptGables, 'Missing transept gables mesh');
    const transeptBox = new THREE.Box3().setFromObject(transeptGables);
    const gableM = transeptBox.max.y * SCALE_M;
    assert.ok(gableM >= 69.3 && gableM <= 70.6, `Transept gable expected ~69.95 m, got ${gableM.toFixed(2)} m`);
  } finally {
    model.dispose();
  }
});

test('Cologne Cathedral twin spires are true openwork lattice (sky visible between ribs) and NE sacristy sits on -X/-Z', () => {
  const model = buildArchitectureModel('cologne-cathedral');
  try {
    model.root.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    model.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) meshes.push(obj);
    });

    // Raycast across the South spire openwork zone (y = 115..135 m -> 3.83..4.50 u, centered at x = +16.95/30 = +0.565, z = +54.79/30 = +1.826)
    // A true openwork Maßwerkhelm lets a significant share of horizontal rays pass straight through to the sky!
    const towerX = 16.95 / SCALE_M;
    const towerZ = (72.29 - 5.2 - 12.3) / SCALE_M;
    const raycaster = new THREE.Raycaster();
    let totalRays = 0;
    let openSkyRays = 0;
    for (let yi = 0; yi < 12; yi++) {
      const y = (114 + yi * 1.8) / SCALE_M;
      for (let oi = -2; oi <= 2; oi++) {
        const dx = oi * (1.2 / SCALE_M);
        raycaster.set(new THREE.Vector3(towerX + dx, y, towerZ + 1.5), new THREE.Vector3(0, 0, -1));
        raycaster.far = 3.0;
        const hits = raycaster.intersectObjects(meshes, false);
        totalRays++;
        if (hits.length === 0) openSkyRays++;
      }
    }
    assert.ok(
      openSkyRays >= Math.floor(totalRays * 0.2),
      `Expected openwork stone spire to transmit sky rays through lattice, got only ${openSkyRays}/${totalRays}`,
    );

    // Verify Northeast Sacristy & Sacrament Chapel sits exclusively in Northeast quadrant (-X, -Z)
    const sacristy = model.root.getObjectByName('cologne-cathedral:c05-northeast-sacristy-walls');
    assert.ok(sacristy, 'Missing Northeast sacristy mesh');
    const sacBox = new THREE.Box3().setFromObject(sacristy);
    assert.ok(sacBox.max.x < -0.5, `NE sacristy should sit on North (-X) side, got max.x=${sacBox.max.x.toFixed(3)}`);
    assert.ok(sacBox.max.z < -0.3, `NE sacristy should sit on East (-Z) side, got max.z=${sacBox.max.z.toFixed(3)}`);

    // Verify distinct PBR materials exist (iron crossing tower vs stone vs lead roof vs stained glass)
    const crossingIron = model.root.getObjectByName('cologne-cathedral:c12-crossing-tower-iron-frame') as THREE.Mesh | undefined;
    const leadRoofs = model.root.getObjectByName('cologne-cathedral:c11-steep-lead-roofs') as THREE.Mesh | undefined;
    const sandstone = model.root.getObjectByName('cologne-cathedral:c09-west-tower-shafts-sandstone') as THREE.Mesh | undefined;
    assert.ok(crossingIron && leadRoofs && sandstone);
    const ironMat = crossingIron.material as THREE.MeshStandardMaterial;
    const roofMat = leadRoofs.material as THREE.MeshStandardMaterial;
    const stoneMat = sandstone.material as THREE.MeshStandardMaterial;
    assert.ok(ironMat.metalness > stoneMat.metalness + 0.4, 'Crossing tower iron frame should be distinctly metallic');
    assert.ok(roofMat.metalness > stoneMat.metalness + 0.3, 'Lead roofs should have metallic sheen distinct from stone');

    // Verify hotspot metadata exists and has all 4 required structural viewpoints
    const item = LANDMARKS.find((l) => l.id === 'cologne-cathedral');
    assert.ok(item, 'cologne-cathedral missing from LANDMARKS');
    assert.equal(item.hotspots.length, 4);
  } finally {
    model.dispose();
  }
});
