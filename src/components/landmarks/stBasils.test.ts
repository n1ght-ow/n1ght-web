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
    // The tile belts now share a batch with the neck and lower trim. Verify
    // the bands at the actual tier heights, independently of the batch size.
    const tiles = model.root.getObjectByName('st-basils:c02-crown-neck-green-corners');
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
    const ray = new THREE.Raycaster();
    for (const y of [3.43, 3.78, 4.13, 4.48, 4.83, 5.17]) {
      for (let face = 0; face < 8; face++) {
        // Offset from the shared triangle edge at the exact face midpoint.
        const angle = face * Math.PI / 4 + .03;
        const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
        ray.set(direction.clone().setY(y - .024), direction.negate());
        assert.ok(ray.intersectObject(tiles, false).length, `missing green belt at ${y}, face ${face}`);
      }
    }

    const tentBounds = new THREE.Box3().setFromObject(tiers);
    const tentBody = model.root.getObjectByName('st-basils:c02-central-octagon-and-tent');
    assert.ok(tentBody);
    const bodyBounds = new THREE.Box3().setFromObject(tentBody);
    assert.ok((tentBounds.max.y - tentBounds.min.y) / (bodyBounds.max.y - bodyBounds.min.y) > .33,
      'tiers must carry the central tent from shoulder to crown');

    const drumRibs = model.root.getObjectByName('st-basils:c03-c04-chapel-cornice-bands');
    assert.ok(drumRibs instanceof THREE.Mesh);
    for (let i = 0; i < 8; i++) {
      const angle = (i + .5) * Math.PI / 4;
      const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      ray.set(direction.clone().multiplyScalar(.55).add(new THREE.Vector3(-1.54, 2.85, -.01)), direction.negate());
      const hit: THREE.Intersection | undefined = ray.intersectObject(drumRibs, false)[0];
      assert.ok(hit && hit.distance < .21, `missing Jerusalem drum rib ${i}`);
    }
    const belfry = model.root.getObjectByName('st-basils:c10-coloured-lucarnes');
    assert.equal(belfry?.userData.pinnacleCount, 4);
    assert.ok(model.root.getObjectByName('st-basils:c10-belfry-pinnacle-tips'));
  } finally {
    model.dispose();
  }
});


test("Saint Basil's gallery has two arcade tiers with a covered upper tier and partly open lower arches", () => {
  const model = buildArchitectureModel('st-basils');
  try {
    model.root.updateWorldMatrix(true, true);
    const wall = model.root.getObjectByName('st-basils:c08-two-tier-gallery-wall-and-piers');
    const glass = model.root.getObjectByName('st-basils:c08-recessed-gallery-glass');
    const roof = model.root.getObjectByName('st-basils:c08-green-gallery-roof');
    assert.ok(wall instanceof THREE.Mesh && glass instanceof THREE.Mesh && roof instanceof THREE.Mesh);
    assert.equal(wall.userData.pierCount, 8, 'the gallery keeps eight heavy piers');
    const wallBox = new THREE.Box3().setFromObject(wall);
    assert.ok(wallBox.max.y <= new THREE.Box3().setFromObject(roof).min.y + .02,
      'the upper tier carries the gallery roof');

    const blockers = new Set([
      'c01-plinth-and-solid-vaults',
      'c08-two-tier-gallery-wall-and-piers',
      'c08-arches-sills-and-mullions',
      'c08-recessed-gallery-glass',
    ]);
    const raycaster = new THREE.Raycaster();
    let lowerOpen = 0;
    let lowerCovered = 0;
    let upperCovered = 0;
    let bothAtSameAzimuth = 0;
    for (let azimuth = 0; azimuth < 360; azimuth++) {
      const angle = azimuth * Math.PI / 180;
      const outward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const inward = outward.clone().negate();
      const eyeX = outward.x * 8;
      const eyeZ = outward.z * 8;

      raycaster.set(new THREE.Vector3(eyeX, .48, eyeZ), inward);
      const lowerHits = raycaster.intersectObject(model.root, true);
      const lowerBlocked = lowerHits.some(hit => hit.distance < 6.5
        && blockers.has(hit.object.name.replace('st-basils:', '')));
      const lowerGlass = lowerHits.some(hit => hit.object === glass && hit.point.y < .65);
      if (!lowerBlocked) lowerOpen++;
      if (lowerGlass) lowerCovered++;

      raycaster.set(new THREE.Vector3(eyeX, 1.02, eyeZ), inward);
      const upperGlass = raycaster.intersectObject(glass, false)
        .some(hit => hit.point.y > .88 && hit.point.y < 1.26);
      if (upperGlass) upperCovered++;
      if (!lowerBlocked && upperGlass) bothAtSameAzimuth++;
    }

    assert.ok(lowerOpen > 0, 'the lower tier keeps real open arches');
    assert.ok(lowerOpen < 360, 'the lower tier is only partly open, not an open ring');
    assert.ok(lowerCovered > 0, 'some lower bays still keep their enclosure');
    assert.ok(upperCovered > 0, 'the upper tier keeps its covered glazing');
    assert.ok(bothAtSameAzimuth > 0,
      'one view ray passes a lower open arch below the glazed upper tier');
  } finally {
    model.dispose();
  }
});

test("Saint Basil's central chapel has 120 outer kokoshniks, 72 on the upper octagon", () => {
  const model = buildArchitectureModel('st-basils');
  try {
    model.root.updateWorldMatrix(true, true);
    const mesh = model.root.getObjectByName('st-basils:c02-tiered-tent-kokoshnik-rows');
    assert.ok(mesh instanceof THREE.Mesh);
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index;
    const parent = Array.from({ length: position.count }, (_, i) => i);
    const find = (x: number): number => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    };
    const firstByPosition = new Map<string, number>();
    for (let i = 0; i < position.count; i++) {
      const key = `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`;
      const first = firstByPosition.get(key);
      if (first === undefined) firstByPosition.set(key, i);
      else union(i, first);
    }
    const triangleVertices = index ? index.count : position.count;
    for (let t = 0; t < triangleVertices; t += 3) {
      const a = index ? index.getX(t) : t;
      const b = index ? index.getX(t + 1) : t + 1;
      const c = index ? index.getX(t + 2) : t + 2;
      union(a, b);
      union(a, c);
    }
    const groups = new Map<number, number[]>();
    for (let i = 0; i < position.count; i++) {
      const root = find(i);
      const group = groups.get(root);
      if (group) group.push(i);
      else groups.set(root, [i]);
    }
    let octagon = 0;
    const tentRows = new Map<number, { span: number }[]>();
    for (const ids of groups.values()) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const i of ids) {
        minX = Math.min(minX, position.getX(i));
        maxX = Math.max(maxX, position.getX(i));
        minY = Math.min(minY, position.getY(i));
        maxY = Math.max(maxY, position.getY(i));
        minZ = Math.min(minZ, position.getZ(i));
        maxZ = Math.max(maxZ, position.getZ(i));
      }
      const centerY = (minY + maxY) / 2;
      const span = Math.max(maxX - minX, maxZ - minZ);
      if (ids.length === 144 && centerY > 2.2 && centerY < 3.33) octagon++;
      if (ids.length === 120 && centerY > 3.4 && centerY < 5.3) {
        const row = Math.round(centerY * 10);
        const list = tentRows.get(row) ?? [];
        list.push({ span });
        tentRows.set(row, list);
      }
    }
    let tentOuter = 0;
    for (const row of tentRows.values()) {
      assert.equal(row.length, 16, 'each tent tier should have eight outer and eight inset reliefs');
      row.sort((a, b) => b.span - a.span);
      for (let i = 0; i < 8; i++) assert.ok(row[i].span > row[15 - i].span);
      tentOuter += 8;
    }
    assert.equal(tentRows.size, 6);
    assert.equal(octagon, 72, '72 outer kokoshniks on the upper octagon');
    assert.equal(tentOuter, 48, 'the six tent tiers keep eight outer kokoshniks each');
    assert.equal(octagon + tentOuter, 120);
  } finally {
    model.dispose();
  }
});
