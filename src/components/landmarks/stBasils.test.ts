import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Saint Basil’s central tent is a steep narrow octagonal spire above the nine-church plan', () => {
  const model = buildArchitectureModel('st-basils');
  try {
    const bounds = (name: string) => {
      const part = model.root.getObjectByName(name);
      assert.ok(part, name);
      return new THREE.Box3().setFromObject(part);
    };
    const modelBounds = new THREE.Box3().setFromObject(model.root);
    const modelSize = modelBounds.getSize(new THREE.Vector3());
    assert.ok(Math.abs(modelBounds.max.y - 6) < .001, '65 m total height datum must remain frozen');

    const gallery = bounds('st-basils:c08-green-gallery-roof');
    const gallerySize = gallery.getSize(new THREE.Vector3());
    const planRatio = gallerySize.x / gallerySize.z;
    const metres = 65 / 6;
    assert.ok(planRatio > 1.0 && planRatio < 1.12, 'main gallery plan should remain wider east–west');
    assert.ok(gallerySize.x * metres > 55 && gallerySize.x * metres < 63,
      `gallery east–west span ${(gallerySize.x * metres).toFixed(1)} m is outside the 61.2 m reference envelope`);
    assert.ok(gallerySize.z * metres > 53 && gallerySize.z * metres < 59,
      `gallery north–south span ${(gallerySize.z * metres).toFixed(1)} m is outside the 56.7 m reference envelope`);
    assert.ok(gallerySize.x / modelSize.y > .80 && gallerySize.x / modelSize.y < .90);

    const tent = bounds('st-basils:c02-central-octagon-and-tent');
    const crown = bounds('st-basils:c02-gilded-main-crown');
    const tentWidth = Math.max(tent.getSize(new THREE.Vector3()).x, tent.getSize(new THREE.Vector3()).z);
    const crownWidth = Math.max(crown.getSize(new THREE.Vector3()).x, crown.getSize(new THREE.Vector3()).z);
    assert.ok(tentWidth < 1.46, `central tent base ${tentWidth.toFixed(3)} is too broad`);
    assert.ok(crownWidth < tentWidth * .36, 'gilded crown must cap a narrow steep tent');
    assert.ok(crown.max.y - gallery.min.y > 4.55, 'central spire should rise well above the gallery');

    for (const name of [
      'entry-jerusalem', 'cyprian-justinia', 'holy-trinity', 'nicholas',
      'gregory', 'three-patriarchs', 'alexander', 'varlaam',
    ]) {
      const dome = model.root.getObjectByName(`st-basils:c03-${name}-dome-body`)
        ?? model.root.getObjectByName(`st-basils:c04-${name}-dome-body`);
      assert.ok(dome, name);
    }
    assert.ok(bounds('st-basils:c10-belfry-tent-and-flashings').max.y < crown.max.y);
  } finally {
    model.dispose();
  }
});

test('Saint Basil’s tent and domes carry tiered brick kokošniks instead of smooth cones', () => {
  const model = buildArchitectureModel('st-basils');
  try {
    model.root.updateWorldMatrix(true, true);
    const tiers = model.root.getObjectByName(
      'st-basils:c02-tiered-tent-cornices-and-pinnacles',
    );
    const kokoshniks = model.root.getObjectByName(
      'st-basils:c02-tiered-tent-kokoshnik-rows',
    );
    const tiles = model.root.getObjectByName(
      'st-basils:c02-tiered-tent-green-tile-belts',
    );
    assert.ok(tiers && kokoshniks && tiles);
    assert.ok(tiers instanceof THREE.Mesh);
    assert.ok(kokoshniks instanceof THREE.Mesh);
    assert.ok(tiles instanceof THREE.Mesh);
    assert.equal(tiers.userData.tierCount, 6);
    assert.equal(kokoshniks.userData.rowCount, 6);
    assert.ok(tiers.geometry.getAttribute('position').count > 1800,
      'the central tent should show six projecting tier rings and small corner pinnacles');
    assert.ok(kokoshniks.geometry.getAttribute('position').count > 5000,
      'all eight faces need carved kokošnik rows at each tent tier');
    assert.ok(tiles.geometry.getAttribute('position').count > 250,
      'green tile belts must separate the stone tiers');

    const tentBounds = new THREE.Box3().setFromObject(tiers);
    const tentBody = model.root.getObjectByName('st-basils:c02-central-octagon-and-tent');
    assert.ok(tentBody);
    const bodyBounds = new THREE.Box3().setFromObject(tentBody);
    assert.ok((tentBounds.max.y - tentBounds.min.y) / (bodyBounds.max.y - bodyBounds.min.y) > .33,
      'tiers must carry the central tent from shoulder to crown');

    const drumRibs = model.root.getObjectByName('st-basils:c03-entry-jerusalem-drum-ribs');
    assert.ok(drumRibs);
    assert.ok(drumRibs instanceof THREE.Mesh);
    assert.equal(drumRibs.userData.ribCount, 8);
    assert.ok(model.root.getObjectByName('st-basils:c10-belfry-corner-pinnacles'));
    assert.ok(model.root.getObjectByName('st-basils:c10-belfry-pinnacle-tips'));
  } finally {
    model.dispose();
  }
});
