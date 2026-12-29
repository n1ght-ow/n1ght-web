import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// 2026-12-23: the around-2023 aerial, Daniel Schwen's north/west detail and
// Aare1311's unrestored side elevation show (a) weathered rubble walls on the
// south/east tiers below their pale cornices, (b) four high-relief frieze bays
// that span nearly the whole temple face, and (c) a real recess where the
// north-west facing of one frieze bay fell away. The assertions below target
// those geometric/surface corrections rather than re-stating constants.
const FRIEZE_BAY_SPACING = .366;
const FRIEZE_PANEL_COUNT = 4;

function build() {
  const model = buildArchitectureModel('chichen-itza');
  model.root.updateMatrixWorld(true);
  return model;
}

function find(root: THREE.Object3D, name: string) {
  const object = root.getObjectByName(name);
  assert.ok(object instanceof THREE.Mesh, `expected a mesh named ${name}`);
  return object as THREE.Mesh;
}

function sizeOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
}

function rgbSum(material: THREE.Material | THREE.Material[]) {
  const resolved = Array.isArray(material) ? material[0] : material;
  assert.ok(resolved, 'mesh should expose a material');
  const color = (resolved as THREE.MeshStandardMaterial).color;
  return color.r + color.g + color.b;
}

test('weathered tier facings cover only the south and east walls, outside the same plan', () => {
  const model = build();
  for (let tier = 1; tier <= 9; tier++) {
    const body = find(model.root, `Terrace ${tier} / battered masonry and stair recesses`);
    const skin = find(model.root, `Terrace ${tier} / weathered south-east masonry facing`);
    assert.deepEqual(skin.userData.weatheredFaces, ['south', 'east']);
    assert.ok(rgbSum(skin.material) < rgbSum(body.material) * .92,
      `tier ${tier}: south/east facings use the darker weathered stone`);
    assert.ok(skin.geometry.getAttribute('position').count > 60);
  }
  const body = find(model.root, 'Terrace 1 / battered masonry and stair recesses');
  const skin = find(model.root, 'Terrace 1 / weathered south-east masonry facing');
  const bodyBox = new THREE.Box3().setFromObject(body);
  const skinBox = new THREE.Box3().setFromObject(skin);
  const bodySize = bodyBox.getSize(new THREE.Vector3());
  assert.ok(Math.abs(bodySize.x - 6.5) < .01 && Math.abs(bodySize.z - bodySize.x) < .01,
    'the primary tier block adopts the current near-square 55.5 m plan');
  const westOffset = bodyBox.min.x - skinBox.min.x;
  const southOffset = bodyBox.min.z - skinBox.min.z;
  assert.ok(westOffset > .002 && westOffset < .006,
    `the west face skin sits ${westOffset.toFixed(4)} units outside the measured masonry`);
  assert.ok(southOffset > .002 && southOffset < .006);
  const frames = find(model.root, 'Terrace 1 / restored tablero frames');
  assert.ok(sizeOf(frames).y > .17,
    'the tablero fields regained their full vertical height on the batter');

  const positions = skin.geometry.getAttribute('position');
  let restoredQuadrant = 0;
  let south = 0;
  let east = 0;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    if (x > .05 && z > .05) restoredQuadrant++;
    if (z < -.2) south++;
    if (x < -.2) east++;
  }
  assert.equal(restoredQuadrant, 0, 'the north/west quadrants stay clean limestone');
  assert.ok(south > 20 && east > 20, 'both unrestored faces are covered');
  model.dispose();
});

test('frieze bays fill each temple face and keep the 16 framed panels', () => {
  const model = build();
  const frames = find(model.root, 'Temple / four-sided frieze panel frames');
  const band = find(model.root, 'Temple / upper stone frieze');
  const bandSize = sizeOf(band);
  assert.equal(frames.userData.friezePanels, 16);
  assert.equal(frames.geometry.getAttribute('position').count, 1536);
  // Measure the north-facing row only: east/west frames sit proud of the band
  // in depth, so the full mesh bbox would include their thickness.
  const positions = frames.geometry.getAttribute('position');
  let minX = Infinity;
  let maxX = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    if (positions.getZ(i) > .5 && Math.abs(positions.getX(i)) < .7) {
      minX = Math.min(minX, positions.getX(i));
      maxX = Math.max(maxX, positions.getX(i));
    }
  }
  const northRow = maxX - minX;
  assert.ok(northRow / bandSize.x > .80,
    `frieze bays now span ${(northRow / bandSize.x * 100).toFixed(1)}% of the face, not two-thirds`);
  assert.ok(northRow < bandSize.x, 'the frame row does not project past the frieze corners');
  assert.ok(sizeOf(frames).y > .085, 'the carved field is higher than the old 0.078-unit slip');
  model.dispose();
});

test('the lost north-west frieze facing is a real recess exposing its rubble infill', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  const frames = find(model.root, 'Temple / four-sided frieze panel frames');
  const fields = find(model.root, 'Temple / recessed frieze fields');
  const core = find(model.root, 'Temple / north frieze lost facing and rubble core');
  assert.equal(fields.geometry.getAttribute('position').count, 720,
    '15 carved bays remain; the damaged bay has no field or tablet');
  assert.equal(core.geometry.getAttribute('position').count, 360, '5 x 3 rubble blocks');

  const frameFront = new THREE.Box3().setFromObject(frames).max.z;
  const column = (FRIEZE_BAY_SPACING * 1.5) * .9;
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, 0, -1);
  const y = floorY + .505;
  // Limit the ray to this face: beyond it the opposite frieze would otherwise
  // register a valid but unrelated field hit.
  ray.far = 1.5;
  ray.set(new THREE.Vector3(column, y, 2), down);
  assert.equal(ray.intersectObject(fields).length, 0, 'no carved field closes the lost bay');
  const coreHit = ray.intersectObject(core)[0];
  assert.ok(coreHit, 'the rubble infill fills the open bay');
  assert.ok(coreHit.point.z < frameFront - .002,
    'the rubble sits recessed behind the surviving frame');

  const cleanBay = (2 - (FRIEZE_PANEL_COUNT - 1) / 2) * FRIEZE_BAY_SPACING * .9;
  ray.set(new THREE.Vector3(cleanBay, y, 2), down);
  assert.ok(ray.intersectObject(fields).length > 0, 'a neighbouring bay still has its carved field');
  model.dispose();
});

test('temple walls carry ashlar course joints clear of every doorway', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const joints = find(model.root, 'Temple / ashlar wall course joints');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  assert.ok(joints.geometry.getAttribute('position').count >= 24 * 24);
  assert.ok(rgbSum(joints.material) < rgbSum(temple.material), 'joints read as dark weathered recesses');

  const ray = new THREE.Raycaster();
  ray.set(new THREE.Vector3(0, floorY + .07, 2), new THREE.Vector3(0, 0, -1));
  assert.equal(ray.intersectObject(joints).length, 0, 'the north doorway centre stays clear');
  ray.set(new THREE.Vector3(.6 * .9, floorY + .07, 2), new THREE.Vector3(0, 0, -1));
  assert.ok(ray.intersectObject(joints).length > 0, 'joints articulate the north jamb');
  ray.set(new THREE.Vector3(2, floorY + .07, .452), new THREE.Vector3(-1, 0, 0));
  assert.ok(ray.intersectObject(joints).length > 0, 'the west jambs carry the same courses');
  // The joints remain inside the wall plane rather than floating in front.
  const box = new THREE.Box3().setFromObject(joints);
  const body = new THREE.Box3().setFromObject(temple);
  assert.ok(box.max.x <= body.max.x + .01 && box.min.x >= body.min.x - .01);
  model.dispose();
});
