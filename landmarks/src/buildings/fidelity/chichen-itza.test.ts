import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// El Castillo is modelled at 6.5 scene units = 55.5 m; the current evidence
// adopts the near-square 55.5 m outline instead of the unresolved 50.5 m axis.
const METRES = 55.5 / 6.5;
const UP = new THREE.Vector3(0, 1, 0);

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

/** Half-width of the free opening at a face, measured with real raycasts. */
function doorwayHalfWidth(temple: THREE.Mesh, floorY: number, side: number) {
  const angle = side * Math.PI / 2;
  const ray = new THREE.Raycaster();
  const step = .004;
  for (let x = step; x < .85; x += step) {
    const origin = new THREE.Vector3(x, floorY + .06, 1.85).applyAxisAngle(UP, angle);
    const direction = new THREE.Vector3(0, 0, -1).applyAxisAngle(UP, angle);
    ray.set(origin, direction);
    const hit = ray.intersectObject(temple)[0];
    if (hit && hit.distance < 1.35) return x - step / 2;
  }
  return .85;
}

test('nine battered tiers adopt the current near-square 55.5 m foundation plan', () => {
  const model = build();
  const tiers = model.root.children.filter((child) => /^Terrace \d+ \/ battered masonry/.test(child.name));
  assert.equal(tiers.length, 9, 'INAH describes nine stepped bodies');
  const base = sizeOf(tiers[0]);
  assert.ok(Math.abs(base.x * METRES - 55.5) < .05, `east-west width ${(base.x * METRES).toFixed(2)} m`);
  assert.ok(Math.abs(base.z * METRES - 55.5) < .05, `north-south depth ${(base.z * METRES).toFixed(2)} m`);
  assert.ok(Math.abs(base.z / base.x - 1) < .005, 'current evidence gives the base equal sides');
  const top = sizeOf(tiers[8]);
  assert.ok(top.x / base.x > .3 && top.x / base.x < .42, 'top terrace should be about a third of the base');
  model.dispose();
});

function topSurfaceSpan(tier: THREE.Mesh) {
  const geometry = tier.geometry;
  const positions = geometry.getAttribute('position');
  geometry.computeBoundingBox();
  const maxY = geometry.boundingBox!.max.y;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) < maxY - .025) continue;
    min = Math.min(min, positions.getX(i));
    max = Math.max(max, positions.getX(i));
  }
  return max - min;
}

test('current outline adopts the 55.5 m near-square plan and the 15.11 m temple front width', () => {
  const model = build();
  const tiers = model.root.children.filter((child) => /^Terrace \d+ \/ battered masonry/.test(child.name));
  const base = sizeOf(tiers[0]);
  assert.ok(Math.abs(base.x * METRES - 55.5) < .05, `base east-west width ${(base.x * METRES).toFixed(2)} m`);
  assert.ok(Math.abs(base.z * METRES - 55.5) < .05, `base north-south depth ${(base.z * METRES).toFixed(2)} m`);
  const roof = find(model.root, 'Temple / continuous flat roof and double cornice');
  const roofWidth = sizeOf(roof).x * METRES;
  assert.ok(Math.abs(roofWidth - 15.11) < .12, `temple outer roof width ${roofWidth.toFixed(2)} m`);
  const topSurfaceWidth = topSurfaceSpan(tiers[8] as THREE.Mesh) * METRES;
  assert.ok(Math.abs(topSurfaceWidth - 19.041) < .15, `walkable top surface ${topSurfaceWidth.toFixed(2)} m`);
  assert.ok(Math.abs(roofWidth / topSurfaceWidth - 15.11 / topSurfaceWidth) < .008,
    'temple outer width ratio should follow the measured 15.11 m roof span, not the retired aerial estimate');
  model.dispose();
});

test('each of the four stairways counts 91 exposed treads and meets the temple floor', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  for (const direction of ['North', 'West', 'South', 'East']) {
    const treads = find(model.root, `${direction} / 91 exposed stair treads`);
    const variations = find(model.root, `${direction} / stair stone variations`);
    const boxes = (treads.geometry.getAttribute('position').count
      + variations.geometry.getAttribute('position').count) / 24;
    assert.equal(boxes, 91, `${direction} stair must expose 91 blocks`);
  }
  const north = find(model.root, 'North / 91 exposed stair treads');
  const northVariations = find(model.root, 'North / stair stone variations');
  const stairBox = new THREE.Box3().setFromObject(north).union(new THREE.Box3().setFromObject(northVariations));
  assert.ok(Math.abs(stairBox.max.y - floorY) < .01);
  model.dispose();
});

test('stair clear run is about 12 m and the alfardas make it about 14 m overall', () => {
  const model = build();
  const scale = model.root.scale.z;
  for (const direction of ['North', 'West', 'South', 'East']) {
    const treads = find(model.root, `${direction} / 91 exposed stair treads`);
    const rails = find(model.root, `${direction} / alfardas and stair backing`);
    const treadSize = sizeOf(treads);
    const railSize = sizeOf(rails);
    const clear = (direction === 'North' || direction === 'South' ? treadSize.x : treadSize.z / scale) * METRES;
    const overall = (direction === 'North' || direction === 'South' ? railSize.x : railSize.z / scale) * METRES;
    assert.ok(clear > 11.5 && clear < 12.6, `${direction} clear stair ${clear.toFixed(2)} m`);
    assert.ok(overall > 13.5 && overall < 14.8, `${direction} stair with alfardas ${overall.toFixed(2)} m`);
    assert.ok(overall - clear > 1.5, 'the balustrades flank the 12 m run');
  }
  model.dispose();
});

test('north doorway is the ~6.1 m (twenty foot) opening, not a ten-metre gap', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  const widths = [0, 1, 2, 3].map((side) => doorwayHalfWidth(temple, floorY, side) * 2 * METRES);
  assert.ok(widths[0] > 5.4 && widths[0] < 6.4, `north opening ${widths[0].toFixed(2)} m`);
  for (const side of [1, 2, 3]) {
    assert.ok(widths[side] > .9 && widths[side] < 1.6, `side door ${widths[side].toFixed(2)} m`);
  }
  assert.ok(widths[0] / widths[1] > 3.5, 'north portico is the wide principal entrance');
  assert.ok(Math.abs((temple.userData.northDoorWidth as number) * .9 * METRES - 6.0) < .6);
  model.dispose();
});

test('two serpent columns divide the north portico into three near-equal bays', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  const columns = find(model.root, 'Temple / two surviving serpent column shafts');
  assert.equal(columns.userData.serpentColumns, 2);
  const centres = columns.userData.shaftCentres as number[];
  assert.equal(centres.length, 2);
  assert.ok(Math.abs(centres[0] + centres[1]) < 1e-9, 'the pair is symmetric about the axis');
  const diameter: number = columns.userData.shaftDiameterM;
  assert.ok(diameter > .6 && diameter < .78, `shaft diameter ${diameter.toFixed(2)} m`);
  const centreOffset = Math.abs(centres[0]) * .9 * METRES;
  const halfOpening = doorwayHalfWidth(temple, floorY, 0) * METRES;
  const outerBay = halfOpening - centreOffset - diameter / 2;
  const middleBay = centreOffset * 2 - diameter;
  for (const bay of [outerBay, middleBay]) assert.ok(bay > 1.2 && bay < 1.9);
  assert.ok(Math.max(outerBay, middleBay) / Math.min(outerBay, middleBay) < 1.25);
  assert.deepEqual(columns.userData.shaftCentres, [-.147, .147]);
  model.dispose();
});

test('the three non-north doors are narrow single openings over raised thresholds', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const thresholds = find(model.root, 'Temple / thresholds');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  const thresholdBox = new THREE.Box3().setFromObject(thresholds);
  assert.ok(Math.abs(thresholdBox.min.y - floorY) < .012, 'thresholds sit on the temple floor');
  assert.ok(thresholdBox.max.y - thresholdBox.min.y > .015 && thresholdBox.max.y - thresholdBox.min.y < .04);
  assert.equal(thresholds.geometry.getAttribute('position').count, 96, 'one threshold per access');
  const widths = [0, 1, 2, 3].map((side) => doorwayHalfWidth(temple, floorY, side) * 2 * METRES);
  assert.ok(Math.min(...widths.slice(1)) > .9, 'the side doors remain usable openings');
  assert.ok(Math.max(...widths.slice(1)) < widths[0] / 3, 'only the north portico is wide');
  model.dispose();
});

test('temple wall body stays covered by the widened roof and the parapet sits above it', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const roof = find(model.root, 'Temple / continuous flat roof and double cornice');
  const bodySize = sizeOf(temple);
  const roofSize = sizeOf(roof);
  assert.ok(bodySize.x < roofSize.x && bodySize.x > roofSize.x * .75,
    'the 15.11 m outer roof covers the narrower wall body');
  assert.ok(roofSize.x > bodySize.x * 1.05, 'the cornice oversails the temple wall');
  const roofBox = new THREE.Box3().setFromObject(roof);
  const parapet = find(model.root, 'Temple / low roof parapet');
  assert.ok(new THREE.Box3().setFromObject(parapet).min.y > roofBox.max.y - .04);
  model.dispose();
});

test('four-sided frieze keeps four bays per face with pale carved fields, not dark voids', () => {
  const model = build();
  const frames = find(model.root, 'Temple / four-sided frieze panel frames');
  const fields = find(model.root, 'Temple / recessed frieze fields');
  const worn = find(model.root, 'Temple / worn frieze courses and lintel edges');
  assert.equal(frames.userData.friezePanels, 16, 'four panels on four faces');
  assert.equal(frames.geometry.getAttribute('position').count, 1536, '16 extruded frames');
  assert.ok(frames.userData.friezeFrameDepth > fields.userData.friezeFieldDepth,
    'the panel frame stands proud of its field');
  assert.ok(rgbSum(fields.material) > rgbSum(worn.material) + .1,
    'the frieze field is carved limestone, closer to the frame than to the dark worn course');
  assert.ok(rgbSum(frames.material) > rgbSum(fields.material), 'frames remain the lightest stone');
  model.dispose();
});

test('north frieze records the lost facing panel that exposes its rubble core', () => {
  const model = build();
  const core = model.root.getObjectByName('Temple / north frieze lost facing and rubble core');
  assert.ok(core instanceof THREE.Mesh);
  const box = new THREE.Box3().setFromObject(core);
  const center = box.getCenter(new THREE.Vector3());
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  assert.ok(center.x > .35 && center.x < .52, 'the damaged bay is the outer north panel');
  assert.ok(center.z > .6, 'the patch belongs to the north frieze only');
  assert.ok(center.y > floorY + .35 && center.y < floorY + .7);
  assert.equal(core.geometry.getAttribute('position').count, 360, '5x3 small rubble blocks');
  assert.equal(core.userData.friezeLostPanel, 'north / outer right');
  model.dispose();
});

test('the flat roof keeps a continuous parapet with broken merlon stubs above it', () => {
  const model = build();
  const roof = find(model.root, 'Temple / continuous flat roof and double cornice');
  const parapet = find(model.root, 'Temple / low roof parapet');
  const merlons = find(model.root, 'Temple / broken roof merlon stubs');
  const roofBox = new THREE.Box3().setFromObject(roof);
  const parapetBox = new THREE.Box3().setFromObject(parapet);
  const merlonBox = new THREE.Box3().setFromObject(merlons);
  // The parapet is 30 mm high and now sits with its underside on the roof top
  // face (contact-repair g4 closed the old 9 mm floating gap under it). Its top
  // is therefore roofTop + .030; the broken merlon stubs still rise from that
  // parapet top. Keep testing the physical intent (continuous seated parapet,
  // stubs above it), not the old floating offset.
  assert.ok(Math.abs(parapetBox.max.y - roofBox.max.y - .030) < .003);
  assert.ok(parapetBox.min.y > roofBox.max.y - .002 && parapetBox.max.y > roofBox.max.y);
  assert.ok(Math.abs(merlonBox.min.y - parapetBox.max.y) < .004, 'merlons sit on the parapet');
  assert.ok(merlonBox.max.y - parapetBox.max.y > .025 && merlonBox.max.y - parapetBox.max.y < .055);
  assert.equal(parapet.geometry.getAttribute('position').count, 96, 'four continuous parapet walls');
  assert.equal(merlons.userData.merlonStubs, 7);
  assert.equal(merlons.geometry.getAttribute('position').count, 168);
  model.dispose();
});

test('restored tablero relief fills at least three quarters of every bay', () => {
  const model = build();
  const frames = find(model.root, 'Terrace 1 / restored tablero frames');
  const fraction = frames.userData.tableroWidthFraction as number;
  assert.ok(fraction >= .75 && fraction <= .9, `panel width fraction ${fraction}`);
  const fields = find(model.root, 'Terrace 1 / recessed tablero fields');
  assert.equal(frames.userData.tableroBays, 16);
  assert.equal(fields.userData.tableroBays, 16);
  // The bay count per half-face is documented: 4,4,4,3,3,3,2,2,1.
  const expected = [4, 4, 4, 3, 3, 3, 2, 2, 1];
  let total = 0;
  for (let tier = 0; tier < 9; tier++) {
    const tierFrames = find(model.root, `Terrace ${tier + 1} / restored tablero frames`);
    const bays = tierFrames.userData.tableroBays as number;
    assert.equal(bays, expected[tier] * 4, `terrace ${tier + 1} panel count`);
    total += bays;
  }
  assert.equal(total, 104);
  model.dispose();
});

test('clean tablero frames exist only on the restored north and west faces', () => {
  const model = build();
  for (let tier = 1; tier <= 9; tier++) {
    const frames = find(model.root, `Terrace ${tier} / restored tablero frames`);
    const positions = frames.geometry.getAttribute('position');
    let northWest = 0;
    let other = 0;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      if (x > .25 || z > .25) northWest++;
      else other++;
    }
    assert.equal(other, 0, `tier ${tier}: frames should stay on the north and west fields`);
    assert.ok(northWest > 200);
    const weathered = find(model.root, `Terrace ${tier} / weathered panel courses`);
    assert.ok(weathered.geometry.getAttribute('position').count > 100,
      `tier ${tier} keeps broken south/east panels`);
  }
  model.dispose();
});

test('tablero frames stand proud, fields are recessed and the central tablet sits deepest', () => {
  const model = build();
  const frames = find(model.root, 'Terrace 1 / restored tablero frames');
  const fields = find(model.root, 'Terrace 1 / recessed tablero fields');
  assert.ok(frames.userData.tableroFrameDepth > fields.userData.tableroFieldDepth + .008);
  assert.ok(fields.userData.tableroReliefDepth > fields.userData.tableroFieldDepth);
  assert.ok(fields.userData.tableroFieldDepth > 0);
  assert.ok(sizeOf(fields).y < sizeOf(frames).y, 'the sunken field is shorter than its frame');
  model.dispose();
});

test('surviving serpent column shafts measure about 0.70 m across and 2.50 m tall', () => {
  const model = build();
  const columns = find(model.root, 'Temple / two surviving serpent column shafts');
  assert.ok(Math.abs(columns.userData.shaftDiameterM - .7) < .05);
  assert.ok(Math.abs(columns.userData.shaftHeightM - 2.5) < .1);
  const box = new THREE.Box3().setFromObject(columns);
  assert.ok(Math.abs(box.getSize(new THREE.Vector3()).y * METRES - 2.52) < .2,
    'the mesh height matches the reported 2.5 m surviving shaft');
  assert.ok(box.getCenter(new THREE.Vector3()).x === 0 || Math.abs(box.getCenter(new THREE.Vector3()).x) < .01);
  const positions = columns.geometry.getAttribute('position');
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    if (x <= 0 || y <= box.min.y + .04 || y >= box.min.y + .20) continue;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  assert.ok((maxX - minX) * METRES > .65 && (maxX - minX) * METRES < .75,
    `actual surviving shaft x span ${((maxX - minX) * METRES).toFixed(2)} m`);
  assert.ok((maxZ - minZ) * METRES > .65 && (maxZ - minZ) * METRES < .75,
    `actual surviving shaft z span ${((maxZ - minZ) * METRES).toFixed(2)} m`);
  model.dispose();
});

test('north stair foot carries two mirrored feathered serpent heads with dark eye inlays', () => {
  const model = build();
  const heads = find(model.root, 'North / two feathered serpent heads and open jaws');
  const eyes = find(model.root, 'North / serpent eye sockets, nostrils and tongues');
  const feathers = find(model.root, 'North / serpent feather collars and incised ribs');
  const carving = find(model.root, 'North / serpent cheeks, eyes and feather relief');
  assert.ok(heads.geometry.getAttribute('position').count > 3000);
  const box = new THREE.Box3().setFromObject(heads);
  assert.ok(box.min.z > 2.95, 'heads stand at the foot of the north stair');
  assert.ok(box.max.x > .8 && box.min.x < -.8, 'one head at each alfarda');
  const positions = heads.geometry.getAttribute('position');
  let left = 0;
  let right = 0;
  for (let i = 0; i < positions.count; i++) (positions.getX(i) < 0 ? left++ : right++);
  assert.ok(Math.abs(left - right) / Math.max(left, right) < .06, 'the pair is mirrored');
  assert.ok(eyes.geometry.getAttribute('position').count > 300);
  assert.ok(rgbSum(eyes.material) < rgbSum(carving.material) * .7, 'eye sockets are a dark inlay');
  assert.ok(feathers.geometry.getAttribute('position').count > 300);
  model.dispose();
});

test('restored north and west stonework is lighter than the weathered south and east faces', () => {
  const model = build();
  const light = [
    find(model.root, 'North / 91 exposed stair treads'),
    find(model.root, 'West / 91 exposed stair treads'),
  ];
  const dark = [
    find(model.root, 'South / 91 exposed stair treads'),
    find(model.root, 'East / 91 exposed stair treads'),
  ];
  for (const mesh of light) for (const other of dark) {
    assert.ok(rgbSum(mesh.material) > rgbSum(other.material) * 1.12,
      'restored stone reads lighter than the weathered faces');
  }
  for (const direction of ['North', 'West']) {
    assert.ok(rgbSum(find(model.root, `${direction} / alfardas and stair backing`).material)
      > rgbSum(find(model.root, 'South / alfardas and stair backing').material));
  }
  model.dispose();
});

test('north portico has a recessed partition with a central inner doorway', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  const ray = new THREE.Raycaster();
  const towardSouth = new THREE.Vector3(0, 0, -1);
  ray.set(new THREE.Vector3(.19, floorY + .13, 1.85), towardSouth);
  const pierWall = ray.intersectObject(temple)[0];
  assert.ok(pierWall, 'the north portico ends on a recessed partition');
  assert.ok(pierWall.point.z > .19 && pierWall.point.z < .23,
    `the partition sits about ${pierWall.point.z.toFixed(3)} behind the facade`);
  ray.set(new THREE.Vector3(0, floorY + .13, 1.85), towardSouth);
  const center = ray.intersectObject(temple)[0];
  assert.ok(!center || center.distance > .25, 'a central passage opens through the partition');
  model.dispose();
});

test('the completed temple reaches about 30 m above the plaza', () => {
  const model = build();
  const box = new THREE.Box3().setFromObject(model.root);
  const height = box.max.y * METRES;
  assert.ok(height > 29.5 && height < 32, `model height ${height.toFixed(2)} m`);
  assert.ok(box.min.y > 0 && box.min.y < .12, 'the plaza sits on the ground datum');
  model.dispose();
});

test('El Castillo north doorway clear opening is 20 ft (6.096 m) between the jambs', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  const width = doorwayHalfWidth(temple, floorY, 0) * 2 * METRES;
  assert.ok(Math.abs(width - 6.096) < .06, `north clear width ${width.toFixed(3)} m`);
  model.dispose();
});

test('El Castillo side doorways are 1.37 m wide clear openings', () => {
  const model = build();
  const temple = find(model.root, 'Temple / four passages, lintels and interior partition');
  const floorY = new THREE.Box3().setFromObject(temple).min.y;
  // Door height is left unasserted: A03 p.124 (6 ft 6 in), p.126 (7 ft 6 in)
  // and Plate XIV (8 ft) conflict.
  for (const side of [1, 2, 3]) {
    const width = doorwayHalfWidth(temple, floorY, side) * 2 * METRES;
    assert.ok(Math.abs(width - 1.37) < .05, `side ${side} width ${width.toFixed(3)} m`);
  }
  model.dispose();
});

test('El Castillo north stair serpent heads measure about 3 m long', () => {
  const model = build();
  const heads = find(model.root, 'North / two feathered serpent heads and open jaws');
  const zLength = new THREE.Box3().setFromObject(heads).getSize(new THREE.Vector3()).z * METRES;
  assert.ok(Math.abs(zLength - 3.0) < .45, `serpent head z length ${zLength.toFixed(2)} m`);
  model.dispose();
});
