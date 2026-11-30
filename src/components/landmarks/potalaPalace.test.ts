import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Potala keeps white windows high, raised gold pavilions and a terraced rock face', () => {
  const model = buildArchitectureModel('potala-palace');
  try {
    model.root.updateMatrixWorld(true);
    const whiteWindows = model.root.getObjectByName('potala-palace:c07-white-timber-casings');
    const pavilionBodies = model.root.getObjectByName('potala-palace:c08-gold-roof-pavilion-bodies');
    const pavilionWindows = model.root.getObjectByName('potala-palace:c08-gold-roof-pavilion-windows');
    const eaveRails = model.root.getObjectByName('potala-palace:c08-upturned-gold-eave-rails');
    const scrub = model.root.getObjectByName('potala-palace:c01-north-slope-scrub');
    const parapets = model.root.getObjectByName('potala-palace:c06-white-roof-parapets');
    assert.ok(whiteWindows instanceof THREE.Mesh);
    assert.ok(pavilionBodies instanceof THREE.Mesh);
    assert.ok(pavilionWindows instanceof THREE.Mesh);
    assert.ok(eaveRails instanceof THREE.Mesh);
    assert.ok(scrub instanceof THREE.Mesh);
    assert.ok(parapets instanceof THREE.Mesh);

    assert.deepEqual(whiteWindows.userData.whiteWindowBand, { startFraction: .69, endFraction: 1 });
    const windowBounds = new THREE.Box3().setFromObject(whiteWindows);
    assert.ok(windowBounds.min.y > 2.28,
      'the visible black window bands must sit on the upper white walls');
    assert.ok(whiteWindows.geometry.getAttribute('position').count > 85000,
      'the rear elevation needs a dense but regular window rhythm');

    assert.equal(pavilionBodies.userData.pavilionCount, 5);
    assert.ok(pavilionBodies.geometry.getAttribute('position').count >= 120);
    const bodyBounds = new THREE.Box3().setFromObject(pavilionBodies);
    assert.ok(bodyBounds.max.y - bodyBounds.min.y > .38,
      'the five gold roofs must stand on raised red pavilion volumes');
    assert.ok(pavilionWindows.geometry.getAttribute('position').count > 1000);
    assert.ok(eaveRails.geometry.getAttribute('position').count > 800);

    const whiteRoof = new THREE.Box3().setFromObject(
      model.root.getObjectByName('potala-palace:c06-white-roof-parapets')!,
    );
    const redRoof = new THREE.Box3().setFromObject(
      model.root.getObjectByName('potala-palace:c06-red-roof-parapets')!,
    );
    assert.ok(redRoof.max.y - whiteRoof.max.y > .55,
      'the Marpo palace must rise clearly above the lower white palace roofline');

    const terraces = model.root.getObjectByName('potala-palace:c01-stone-terraces-and-retaining-walls');
    const outcrops = model.root.getObjectByName('potala-palace:c01-broken-rock-outcrops');
    assert.ok(terraces instanceof THREE.Mesh && outcrops instanceof THREE.Mesh);
    assert.ok(terraces.geometry.getAttribute('position').count > 1000);
    assert.ok(outcrops.geometry.getAttribute('position').count > 400);
    assert.ok(new THREE.Box3().setFromObject(terraces).min.z > 0,
      'the retaining walls should follow the visible south slope');

    const scrubBounds = new THREE.Box3().setFromObject(scrub);
    assert.ok(scrub.geometry.getAttribute('position').count > 3000);
    assert.ok(scrubBounds.min.y > .6 && scrubBounds.min.y < scrubBounds.max.y);
    assert.ok(scrubBounds.max.x - scrubBounds.min.x > 9);

    const modelBounds = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(modelBounds.max.y - 115.703 / 28) < .001,
      'the gold-roof skyline must preserve the documented 115.703 m total height');
  } finally {
    model.dispose();
  }
});
