import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'brasilia-cathedral:';
/** 12 m per model unit; every metre figure below is converted from geometry. */
const METRE = 1 / 12;
const CENTER_X = -0.45;
const GRADE = 0.31;
const SECTOR = (Math.PI * 2) / 16;
const FRONT = Math.PI / 2;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('brasilia-cathedral');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `missing ${PREFIX}${suffix}`);
  return object;
}

function positions(mesh: THREE.Mesh): THREE.BufferAttribute {
  const attribute = mesh.geometry.getAttribute('position');
  assert.ok(attribute, 'geometry has a position attribute');
  return attribute as THREE.BufferAttribute;
}

function bounds(mesh: THREE.Mesh): THREE.Box3 {
  return new THREE.Box3().setFromObject(mesh);
}

function luminance(color: THREE.Color) {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

/** Angle to the nearest of the 16 bay centres, in radians. */
function bayDelta(angle: number): number {
  let best = Infinity;
  for (let bay = 0; bay < 16; bay++) {
    const centre = FRONT + (bay + .5) * SECTOR;
    const delta = Math.atan2(Math.sin(angle - centre), Math.cos(angle - centre));
    if (Math.abs(delta) < Math.abs(best)) best = delta;
  }
  return best;
}

test('brasilia: the 16 rib feet now land on the lower tension ring instead of floating above it', () => {
  withModel((model) => {
    const columns = part(model, 'c02-sixteen-triangular-concrete-pillars');
    const ring = part(model, 'c03-lower-tension-ring-and-seats');
    const water = part(model, 'c01-annular-water');
    const columnBox = bounds(columns);
    const ringBox = bounds(ring);
    const waterBox = bounds(water);

    // The base circle of the low tension ring is at 0.277 after the basin curb.
    assert.ok(columnBox.min.y <= ringBox.max.y + 0.001, 'rib foot reaches the ring top');
    assert.ok(columnBox.min.y > waterBox.max.y, 'the concrete foot still stands just above the water');
    assert.ok(columnBox.min.y < GRADE - 0.02, 'foot drops below the plaza to pool level');
    const drop = (GRADE - columnBox.min.y) / METRE;
    assert.ok(drop > 0.2 && drop < 0.6, `foot sits ${drop} m below the plaza`);
    // ...but the 30 m column height is not changed by this 0.28 m base extension.
    const height = (columnBox.max.y - columnBox.min.y) / METRE;
    assert.ok(height > 29.7 && height < 30.6, `column height ${height} m`);

    const p = positions(columns);
    let footInner = Infinity;
    let footOuter = -Infinity;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > columnBox.min.y + 0.002) continue;
      const radius = Math.hypot(p.getX(i) - CENTER_X, p.getZ(i));
      footInner = Math.min(footInner, radius);
      footOuter = Math.max(footOuter, radius);
    }
    assert.ok(footOuter - footInner > 0.1, 'the foot keeps its triangular radial section');
    assert.ok(footInner > 2.3 && footOuter < 2.55, 'the foot still stands inside the basin, at the 60 m ring');
  });
});

test('brasilia: the 16 crown lancets taper into inverted triangles under concrete header lintels', () => {
  withModel((model) => {
    const crown = part(model, 'c08-crown-lancet-glazing');
    const p = positions(crown);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < p.count; i++) {
      minY = Math.min(minY, p.getY(i));
      maxY = Math.max(maxY, p.getY(i));
    }
    let bottomHalf = 0;
    let topHalf = 0;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const angle = Math.atan2(p.getZ(i), p.getX(i) - CENTER_X);
      const delta = Math.abs(bayDelta(angle));
      if (y < minY + 0.02) bottomHalf = Math.max(bottomHalf, delta);
      if (y > maxY - 0.02) topHalf = Math.max(topHalf, delta);
    }
    assert.ok(topHalf > bottomHalf * 3, `window widens upward: ${bottomHalf} -> ${topHalf} rad`);
    assert.ok(topHalf < SECTOR * 0.2, 'even the widest row is much narrower than the 22.5° bay');
    assert.ok(topHalf > SECTOR * 0.08, 'the top edge still reads as a visible dark pane');

    const lintels = part(model, 'c08-crown-lintels');
    const material = lintels.material;
    assert.ok(material instanceof THREE.MeshStandardMaterial);
    assert.equal(material.userData.pbrSurface, 'plaster');
    assert.ok(luminance(material.color) > 0.8, 'the header is the same white concrete as the ribs');
    const lintelBox = bounds(lintels);
    const columnBox = bounds(part(model, 'c02-sixteen-triangular-concrete-pillars'));
    assert.ok(lintelBox.min.y > maxY - 0.03, 'lintel presses down on the top edge of the glass');
    assert.ok(lintelBox.max.y < columnBox.max.y - 0.05, 'lintel stays below the pointed tips');
    const lp = positions(lintels);
    const covered = new Set<number>();
    for (let i = 0; i < lp.count; i++) {
      const angle = Math.atan2(lp.getZ(i), lp.getX(i) - CENTER_X);
      // Repaired lintels bury their ends in the adjacent ribs, so a vertex may
      // sit slightly beyond ±0.4 bay from its own bay centre. Attribute each
      // vertex to its nearest bay centre; every bay must still be spanned.
      let bestBay = -1;
      let bestDelta = Infinity;
      for (let bay = 0; bay < 16; bay++) {
        const centre = FRONT + (bay + .5) * SECTOR;
        const delta = Math.abs(Math.atan2(Math.sin(angle - centre), Math.cos(angle - centre)));
        if (delta < bestDelta) {
          bestDelta = delta;
          bestBay = bay;
        }
      }
      if (bestDelta < SECTOR * .5) covered.add(bestBay);
    }
    assert.equal(covered.size, 16, 'a lintel spans each of the 16 inter-rib gaps');
  });
});

test('brasilia: a dark metal sill shoe rings the base of all 16 glazed bays', () => {
  withModel((model) => {
    const steel = part(model, 'c06-sash-and-secondary-steel-grid');
    const material = steel.material;
    assert.ok(material instanceof THREE.MeshStandardMaterial);
    assert.equal(material.userData.pbrSurface, 'wroughtIron');
    assert.ok(luminance(material.color) < 0.32, 'the sill band reads as dark metal');

    const outer = part(model, 'c06-separate-exterior-glazed-roof-gore-set');
    const p = positions(outer);
    let glassLow = Infinity;
    for (let i = 0; i < p.count; i++) glassLow = Math.min(glassLow, p.getY(i));

    const sp = positions(steel);
    let bandCount = 0;
    let bandMax = -Infinity;
    const sectors = new Set<number>();
    for (let i = 0; i < sp.count; i++) {
      const y = sp.getY(i);
      if (y < .325 || y > .342) continue;
      const radius = Math.hypot(sp.getX(i) - CENTER_X, sp.getZ(i));
      if (radius < 2.39 || radius > 2.44) continue;
      bandCount++;
      bandMax = Math.max(bandMax, y);
      const angle = Math.atan2(sp.getZ(i), sp.getX(i) - CENTER_X);
      for (let bay = 0; bay < 16; bay++) {
        const centre = FRONT + bay * SECTOR;
        if (Math.abs(Math.atan2(Math.sin(angle - centre), Math.cos(angle - centre))) < SECTOR * .5) {
          sectors.add(bay);
          break;
        }
      }
    }
    assert.ok(bandCount > 150, `sill band has a continuous swept row of vertices, got ${bandCount}`);
    assert.equal(sectors.size, 16, 'the sill wraps all 16 bays');
    assert.ok(bounds(steel).min.y < glassLow, 'the shoe reaches below the translucent shell base');
    const shoeHeight = (bandMax - bounds(steel).min.y) / METRE;
    assert.ok(shoeHeight > 0.25 && shoeHeight < 0.6,
      `sill shoe is a low ~0.4 m band (${shoeHeight} m), not a full-height frame`);
  });
});

test('brasilia: the circular rim beside the baptistery is a hollow low wall, not a solid drum', () => {
  withModel((model) => {
    const baptistery = part(model, 'c10-baptistery-low-white-vault-and-rim');
    const fontX = -3.16 + .69;
    const fontZ = 3.42 + .45;
    const p = positions(baptistery);
    let near = 0;
    let minRadius = Infinity;
    let maxRadius = 0;
    let solid = 0;
    let topWall = 0;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < GRADE || y > GRADE + .095) continue;
      const radius = Math.hypot(p.getX(i) - fontX, p.getZ(i) - fontZ);
      if (radius > .21) continue;
      near++;
      minRadius = Math.min(minRadius, radius);
      maxRadius = Math.max(maxRadius, radius);
      if (radius < .11) solid++;
      if (y > GRADE + .075) topWall++;
    }
    assert.ok(near > 40, 'the circular rim is present beside the oval dome');
    assert.equal(solid, 0, 'there is no cap or vertex at the centre: the circle is open');
    assert.ok(minRadius > .11, `inner wall radius ${minRadius} leaves an open centre`);
    assert.ok(maxRadius < .21, 'the rim stays within a 5 m circle');
    assert.ok(topWall > 10, 'the wall has an annular top edge at about 1 m');
    assert.equal(baptistery.userData.ovalDome, true, 'the oval dome marker is unchanged');
  });
});
