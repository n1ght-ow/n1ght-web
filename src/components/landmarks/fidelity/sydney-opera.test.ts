import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import {
  MAIN_RIB_ANGLE, SYDNEY_SHELLS, SYDNEY_SHELL_SPHERE_RADIUS, sydneyShellPoint,
} from '../sydneyOperaHouse';

type Model = ReturnType<typeof buildArchitectureModel>;

function mesh(model: Model, name: string) {
  const object = model.root.getObjectByName(name);
  assert.ok(object instanceof THREE.Mesh, `${name} should be a mesh`);
  return object as THREE.Mesh;
}

function rgb(material: THREE.Material | THREE.Material[]) {
  const resolved = Array.isArray(material) ? material[0] : material;
  assert.ok(resolved, 'mesh should expose a material');
  const hex = (resolved as THREE.MeshStandardMaterial).color.getHexString();
  return {
    hex,
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

function shellCenter(shell: (typeof SYDNEY_SHELLS)[number], side: -1 | 1 = 1) {
  const surface = sydneyShellPoint(shell, side, .54, .5);
  return surface.clone().lerp(sydneyShellPoint(shell, side, .54, .5, -.1), SYDNEY_SHELL_SPHERE_RADIUS / .1);
}

function shellSweep(shell: (typeof SYDNEY_SHELLS)[number]) {
  const center = shellCenter(shell);
  const springDir = sydneyShellPoint(shell, 1, 0, 0).sub(center).normalize();
  const leadingDir = sydneyShellPoint(shell, 1, 1, 0).sub(center).normalize();
  const tailDir = sydneyShellPoint(shell, 1, 1, 1).sub(center).normalize();
  const tangent = (direction: THREE.Vector3) => direction.clone()
    .addScaledVector(springDir, -springDir.dot(direction)).normalize();
  return tangent(leadingDir).angleTo(tangent(tailDir));
}

function connectedComponentCount(geometry: THREE.BufferGeometry) {
  const vertices = geometry.getAttribute('position').count;
  const parents = Array.from({ length: vertices }, (_, index) => index);
  const root = (index: number): number =>
    parents[index] === index ? index : (parents[index] = root(parents[index]));
  const join = (a: number, b: number) => {
    const [one, two] = [root(a), root(b)];
    if (one !== two) parents[two] = one;
  };
  const index = geometry.getIndex();
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      join(index.getX(i), index.getX(i + 1));
      join(index.getX(i), index.getX(i + 2));
    }
  } else {
    for (let i = 0; i < vertices; i += 3) {
      join(i, i + 1);
      join(i, i + 2);
    }
  }
  return new Set(Array.from({ length: vertices }, (_, i) => root(i))).size;
}

test('Sydney podium granite is warm Tarana stone, darker than the tiled shells', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const deck = rgb(mesh(model, 'podium:upper-deck').material);
  const wall = rgb(mesh(model, 'podium:wall-core').material);
  const steps = rgb(mesh(model, 'podium:monumental-stair-treads').material);
  for (const stone of [deck, wall, steps]) {
    assert.ok(stone.r > stone.g && stone.g > stone.b, `${stone.hex} is not a warm brown`);
    const warmth = (stone.r - stone.b) / stone.r;
    assert.ok(warmth > .30 && warmth < .55,
      `${stone.hex} should read as the warm pink-brown Tarana granite, not pale pink`);
  }
  assert.equal(deck.hex, steps.hex, 'the podium deck and its granite stair read as one stone');
  const roof = rgb(mesh(model, 'concert-high:tiles').material);
  assert.ok(roof.r > deck.r + 40, 'the ceramic roof is far lighter than the granite podium');
  assert.ok((roof.r - roof.b) / roof.r < .12, 'the roof tiles stay nearly white, not pink');
});

test('Sydney foyer glazing is dark smoke bronze while louvre glazing stays teal', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const foyer = mesh(model, 'concert-north-foyer:glass').material as THREE.MeshPhysicalMaterial;
  const southFoyer = mesh(model, 'concert-south-foyer:glass').material as THREE.MeshPhysicalMaterial;
  const louvre = mesh(model, 'concert-high:recessed-louvre').material as THREE.MeshPhysicalMaterial;
  assert.equal(foyer, southFoyer, 'north foyers and south entries share the bronze smoke glass');
  const glass = rgb(foyer);
  const green = rgb(louvre);
  assert.ok(glass.r >= glass.g && glass.g >= glass.b, `${glass.hex} should be a neutral warm smoke tint`);
  assert.ok(glass.r - glass.b < 22, 'the foyer glazing is almost neutral, not a saturated colour');
  assert.ok(Math.max(glass.r, glass.g, glass.b) < 70, 'the foyer glazing stays a dark glass');
  assert.ok(green.g > green.r + 15 && green.b > green.r + 10,
    `${green.hex} louvre glass keeps its dark teal character`);
  assert.equal(foyer.userData.pbrSurface, 'architecturalGlass');
  assert.equal(louvre.userData.pbrSurface, 'architecturalGlass');
});

test('Sydney roofs add raised tile-lid seams along every main rib', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  for (const shell of SYDNEY_SHELLS) {
    const seams = mesh(model, `${shell.id}:tile-lid-seams`);
    const ribs = mesh(model, `${shell.id}:ribs`);
    assert.equal(seams.castShadow, false, `${shell.id} seams should not throw their own shadows`);
    const material = seams.material as THREE.MeshStandardMaterial;
    const seamTint = rgb(material);
    assert.ok(seamTint.r > seamTint.g && seamTint.g > seamTint.b, `${shell.id} seam is a warm matte cover tile`);
    assert.ok(seamTint.r < 150, `${shell.id} seam reads darker than the glossy lid body`);
    assert.ok(material.roughness > .55, `${shell.id} seam uses the matte border tile finish`);
    assert.notEqual(seams.material, ribs.material, `${shell.id} seams are a separate material from concrete`);

    const segments = shell.rise > 1.5 ? 16 : 12;
    const ribCount = ribs.geometry.getAttribute('position').count / (9 * (segments + 1) * 2);
    assert.equal(seams.userData.seamBands, ribCount, `${shell.id} should have one seam per rib line`);
    assert.equal(seams.geometry.getAttribute('position').count, ribCount * 17 * 2);
    assert.equal(connectedComponentCount(seams.geometry), ribCount,
      `${shell.id} seams should be separate continuous ribbons, one per rib`);

    const positions = seams.geometry.getAttribute('position');
    const normals = seams.geometry.getAttribute('normal');
    const vertex = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const centers = [shellCenter(shell, -1), shellCenter(shell, 1)];
    const halfVertices = positions.count / 2;
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      // The first geometric batch is the mirrored (-1) half, the second the (+1) half.
      const center = centers[i < halfVertices ? 0 : 1];
      const radius = vertex.distanceTo(center);
      normal.fromBufferAttribute(normals, i);
      assert.ok(normal.dot(vertex.clone().sub(center)) > 0,
        `${shell.id} seam faces outward so the ribbon is not culled behind the tiles`);
      assert.ok(radius > SYDNEY_SHELL_SPHERE_RADIUS + .0005,
        `${shell.id} seam should sit above the tiled surface`);
      assert.ok(radius < SYDNEY_SHELL_SPHERE_RADIUS + .01,
        `${shell.id} seam should hug the spherical shell`);
    }
  }
});

test('Sydney main ribs radiate at the documented 3.65 degree centres', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  assert.ok(Math.abs(MAIN_RIB_ANGLE - THREE.MathUtils.degToRad(3.65)) < 1e-12);
  for (const shell of SYDNEY_SHELLS) {
    const ribs = mesh(model, `${shell.id}:ribs`);
    const segments = shell.rise > 1.5 ? 16 : 12;
    const total = ribs.geometry.getAttribute('position').count / (9 * (segments + 1) * 2);
    const expectedPerHalf = Math.floor(shellSweep(shell) / MAIN_RIB_ANGLE) + 1;
    assert.equal(total, expectedPerHalf * 2,
      `${shell.id} needs the 3.65 degree rib cadence across both mirrored halves`);
    assert.ok(expectedPerHalf >= 10, `${shell.id} carries a full fan of main ribs`);
  }
});

test('Sydney north foyers fold one cylindrical and two conical glazing tiers', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  for (const shell of SYDNEY_SHELLS.filter((entry) => entry.facade === 'foyer')) {
    const glass = mesh(model, `${shell.id}:glass`);
    const positions = glass.geometry.getAttribute('position');
    assert.equal(positions.count, 168, `${shell.id} folds 20 bays by four horizontal knot rows per half`);
    assert.equal(glass.geometry.index?.count, 720);
    type P = { x: number; y: number; z: number };
    const at = (index: number): P => ({
      x: positions.getX(index), y: positions.getY(index), z: positions.getZ(index),
    });
    for (const u of [3, 8, 13, 20]) {
      const top = at(u * 4 + 0);
      const upperKnee = at(u * 4 + 1);
      const lowerKnee = at(u * 4 + 2);
      const bottom = at(u * 4 + 3);
      assert.ok(Math.abs(top.x - upperKnee.x) < 1e-4 && Math.abs(top.z - upperKnee.z) < 1e-4,
        `${shell.id} upper tier is the vertical cylinder segment`);
      assert.ok(Math.abs(upperKnee.x - lowerKnee.x) + Math.abs(upperKnee.z - lowerKnee.z) > .02,
        `${shell.id} first conical tier leans the glazing out`);
      assert.ok(bottom.z - lowerKnee.z > .05, `${shell.id} lower tier is a second cone reaching the podium`);
      assert.ok(top.y > upperKnee.y && upperKnee.y > lowerKnee.y && lowerKnee.y > bottom.y);
      const tierOne = top.y - upperKnee.y;
      const tierTwo = upperKnee.y - lowerKnee.y;
      const tierThree = lowerKnee.y - bottom.y;
      assert.ok(Math.abs(tierOne - tierTwo) < .004 && Math.abs(tierTwo - tierThree) < .004,
        `${shell.id} splits its glass height into three equal tiers`);
      assert.ok(bottom.y < .5, `${shell.id} glazing meets the podium top, not the roof`);
    }
  }
});

test('Sydney podium carries two layered north foyer terraces over shadow belts', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const terraces = mesh(model, 'podium:north-foyer-terraces');
  const belts = mesh(model, 'podium:north-foyer-shadow-belts');
  const bounds = new THREE.Box3().setFromObject(terraces);
  assert.ok(bounds.min.z > 3 && bounds.max.z < 4.6, 'the two stepped terraces sit on the harbour side');
  assert.ok(bounds.min.x < -.2 && bounds.max.x > 3, 'both the concert and theatre north terraces are present');
  const heights = new Set<number>();
  const positions = terraces.geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) heights.add(Math.round(positions.getY(i) * 1000) / 1000);
  for (const expected of [.111, .233, .404]) {
    assert.ok(heights.has(expected), `terrace base ${expected} missing`);
  }
  for (const expected of [.165, .289, .475]) {
    assert.ok(heights.has(expected), `terrace top ${expected} missing`);
  }
  const beltBounds = new THREE.Box3().setFromObject(belts);
  assert.ok(beltBounds.min.z >= bounds.min.z && beltBounds.max.z <= bounds.max.z,
    'recessed shadow belts stay inside the terrace footprint');
  assert.ok(beltBounds.max.y <= bounds.max.y, 'glazing bands recess below the portable terrace tops');
  const beltHeights = new Set<number>();
  const beltPositions = belts.geometry.getAttribute('position');
  for (let i = 0; i < beltPositions.count; i++) beltHeights.add(Math.round(beltPositions.getY(i) * 1000) / 1000);
  for (const expected of [.167, .232, .292, .403]) {
    assert.ok(beltHeights.has(expected), `recessed shadow belt height ${expected} missing`);
  }
});

test('Sydney hall openings follow the documented north foyer, south entry and louvre order', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const counted = (facade: string) => SYDNEY_SHELLS.filter((shell) => shell.facade === facade);
  assert.equal(counted('entry').length, 3);
  assert.equal(counted('foyer').length, 3);
  assert.equal(counted('louvre').length, 4);
  for (const shell of SYDNEY_SHELLS) {
    const glass = mesh(model, `${shell.id}:${shell.facade === 'louvre' ? 'recessed-louvre' : 'glass'}`);
    const bounds = new THREE.Box3().setFromObject(glass);
    const apex = sydneyShellPoint(shell, 1, 1, 0);
    if (shell.facade === 'foyer') {
      assert.ok(bounds.max.z > apex.z + .1, `${shell.id} north foyer opens toward the harbour (+Z)`);
      assert.ok(bounds.min.z < apex.z, `${shell.id} glazing is held back beneath the shell`);
    } else if (shell.facade === 'entry') {
      assert.ok(bounds.min.z < apex.z - .1, `${shell.id} south entry opens toward the forecourt (-Z)`);
      assert.ok(bounds.max.z > apex.z, `${shell.id} entry glazing is held back beneath the shell`);
    } else {
      assert.equal(glass.name, `${shell.id}:recessed-louvre`);
    }
  }
});

test('Sydney main shells stand on paired concrete pedestals at their spring points', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const deckTop = new THREE.Box3().setFromObject(mesh(model, 'podium:upper-deck')).max.y;
  let supports = 0;
  for (const shell of SYDNEY_SHELLS) {
    const pedestals = mesh(model, `${shell.id}:pedestals`);
    const bounds = new THREE.Box3().setFromObject(pedestals);
    assert.ok(bounds.min.y < deckTop && bounds.max.y > deckTop, `${shell.id} pedestal straddles the deck top`);
    for (const side of [-1, 1] as const) {
      const spring = sydneyShellPoint(shell, side, 0, 0);
      assert.ok(Math.abs(spring.y - deckTop) < .002, `${shell.id} spring sits on the podium deck`);
      assert.ok(bounds.containsPoint(spring), `${shell.id} pedestal should carry the spring point on side ${side}`);
      supports++;
    }
  }
  assert.equal(supports, 20, 'ten shell pairs land on twenty pedestals');
});

test('Sydney highest shell reaches 65 metres above the harbour datum', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const apexes = SYDNEY_SHELLS.map((shell) => sydneyShellPoint(shell, 1, 1, 0));
  const heights = apexes.map((point) => point.y * 22);
  const top = Math.max(...heights);
  assert.ok(Math.abs(top - 65) < .5, `highest apex reads ${top.toFixed(2)} m`);
  assert.equal(SYDNEY_SHELLS[heights.indexOf(top)].id, 'concert-high',
    'the concert hall high shell is the highest point of the building');
});

test('Sydney concourse soffit carries 23 beams at 1.83 metre centres', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const soffit = mesh(model, 'podium:concourse-soffit');
  const positions = soffit.geometry.getAttribute('position');
  assert.equal(positions.count, 23 * 24, 'the bar batch holds 23 transverse folded-plate beams');
  assert.equal(positions.count % 24, 0);
  const xs = new Set<number>();
  for (let i = 0; i < positions.count; i++) xs.add(Math.round(positions.getX(i) * 1e4) / 1e4);
  const ordered = [...xs].sort((a, b) => a - b);
  assert.equal(ordered.length, 46, 'every beam adds two x columns');
  const centres: number[] = [];
  for (let i = 0; i < ordered.length; i += 2) centres.push((ordered[i] + ordered[i + 1]) / 2);
  for (let i = 1; i < centres.length; i++) {
    assert.ok(Math.abs((centres[i] - centres[i - 1]) * 22 - 1.83) < .01,
      'beam centres follow the documented 1.83 m rhythm');
  }
  const bounds = new THREE.Box3().setFromObject(soffit);
  const landing = new THREE.Box3().setFromObject(mesh(model, 'podium:monumental-stair-treads'));
  assert.ok(bounds.max.y < landing.max.y && bounds.min.y > landing.min.y,
    'the folded soffit hangs under the stair landing');
});

test('Sydney Bennelong restaurant is the low south-western two-shell pair', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const group = SYDNEY_SHELLS.filter((shell) => shell.group === 'bennelong');
  assert.equal(group.length, 2);
  assert.deepEqual(group.map((shell) => shell.facade).sort(), ['entry', 'foyer']);
  const apexes = (shell: (typeof SYDNEY_SHELLS)[number]) => sydneyShellPoint(shell, 1, 1, 0);
  const low = Math.max(...group.map((shell) => apexes(shell).y));
  const halls = SYDNEY_SHELLS.filter((shell) => shell.group !== 'bennelong');
  assert.ok(low < Math.min(...halls.map((shell) => apexes(shell).y)),
    'Bennelong stays lower than every concert hall and theatre shell');
  for (const shell of group) {
    assert.equal(shell.pitch, 0, 'the restaurant pair is not skewed like the two halls');
    assert.ok(shell.tip[0] > 1 && shell.tip[1] < -1.5, `${shell.id} sits on the south-western podium`);
  }
  for (const name of ['bennelong-north', 'bennelong-south']) {
    assert.ok(mesh(model, `${name}:tiles`));
    assert.ok(mesh(model, `${name}:glass`));
    assert.ok(mesh(model, `${name}:ribs`));
  }
});

test('Sydney monumental stair has a full-width half-flight landing', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const stairs = mesh(model, 'podium:monumental-stair-treads');
  const bounds = new THREE.Box3().setFromObject(stairs);
  const axis = (bounds.min.x + bounds.max.x) / 2;
  const ray = new THREE.Raycaster();
  const samples = 700;
  const heights: (number | null)[] = [];
  const zs: number[] = [];
  for (let i = 0; i < samples; i++) {
    const z = THREE.MathUtils.lerp(bounds.min.z + .002, bounds.max.z - .002, i / (samples - 1));
    ray.set(new THREE.Vector3(axis, 1, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(stairs, false)[0];
    heights.push(hit ? Math.round(hit.point.y * 1e4) / 1e4 : null);
    zs.push(z);
  }
  let best = { start: 0, end: 0 };
  for (let i = 0; i < samples;) {
    let j = i;
    while (j + 1 < samples && heights[j + 1] === heights[i]) j++;
    if (heights[i] !== null && j - i > best.end - best.start) best = { start: i, end: j };
    i = j + 1;
  }
  const depth = zs[best.end] - zs[best.start];
  assert.ok(depth > .35 && depth < .6, `the mid-flight landing reads ${depth.toFixed(3)} units deep`);
  const landingY = heights[best.start]!;
  const midZ = (zs[best.start] + zs[best.end]) / 2;
  for (const x of [bounds.min.x + .4, (bounds.min.x + bounds.max.x) / 2, bounds.max.x - .4]) {
    ray.set(new THREE.Vector3(x, 1, midZ), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(stairs, false)[0];
    assert.ok(hit && Math.abs(hit.point.y - landingY) < .001,
      'the landing is one continuous platform across the whole 100 m stair');
  }
  assert.ok(landingY > bounds.min.y + .1 && landingY < bounds.max.y - .1,
    'the landing sits between the forecourt and the podium');
});

test('Sydney adds bronze handrails along the inner edges of the concourse opening', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const inner = mesh(model, 'podium:concourse-edge-rails');
  const outer = mesh(model, 'podium:bronze-edge-rails');
  assert.equal(inner.userData.railLines, 2);
  assert.equal(inner.material, outer.material, 'inner rails use the same bronze as the outer handrails');
  assert.equal((inner.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'bronze');
  assert.equal(inner.geometry.getAttribute('position').count, outer.geometry.getAttribute('position').count,
    'the two inner lines mirror the two outer rail lines');
  const bounds = new THREE.Box3().setFromObject(inner);
  const outerBounds = new THREE.Box3().setFromObject(outer);
  const stairs = new THREE.Box3().setFromObject(mesh(model, 'podium:monumental-stair-treads'));
  const axis = (stairs.min.x + stairs.max.x) / 2;
  assert.ok(bounds.min.x > outerBounds.min.x + .5 && bounds.max.x < outerBounds.max.x - .5,
    'inner rails are separate from the outer stair edges');
  assert.ok(Math.abs((bounds.min.x + bounds.max.x) / 2 - axis) < .002, 'inner rails mirror about the stair axis');
  assert.ok(bounds.min.x < axis && bounds.max.x > axis);
  assert.ok(Math.abs(bounds.min.z - outerBounds.min.z) < .001 && Math.abs(bounds.max.z - outerBounds.max.z) < .001,
    'inner handrails follow the full height of the stair flights');
  const minY = bounds.min.y;
  const maxY = bounds.max.y;
  assert.ok(maxY - minY > .3, 'inner rails climb from the forecourt to the podium top');
  // The rails end above and below the stair profile, never floating off the treads.
  assert.ok(minY > stairs.min.y && maxY < stairs.max.y + .08);
});

test('Sydney podium builds up from harbour water to seawall, wall core and terrace deck', (t) => {
  const model = buildArchitectureModel('sydney-opera');
  t.after(() => model.dispose());
  const water = new THREE.Box3().setFromObject(mesh(model, 'harbour:water-plane'));
  const seawall = new THREE.Box3().setFromObject(mesh(model, 'podium:seawall-and-broadwalks'));
  const core = new THREE.Box3().setFromObject(mesh(model, 'podium:wall-core'));
  const deck = new THREE.Box3().setFromObject(mesh(model, 'podium:upper-deck'));
  assert.ok(water.max.y < seawall.max.y - .05, 'water sits below the broadwalk top');
  assert.ok(seawall.min.y < water.max.y, 'the seawall foot drops below the water line');
  assert.ok(seawall.max.y < core.max.y, 'the broadwalk is lower than the podium wall');
  assert.ok(Math.abs(core.max.y - deck.min.y) < .01, 'the deck caps the wall core');
  assert.ok(deck.max.y > core.max.y, 'the upper deck is the highest podium surface');
  assert.ok(seawall.min.x < deck.min.x - .5 && seawall.max.x > deck.max.x + .5,
    'the seawall and broadwalk wrap around the podium footprint');
  assert.ok(water.min.x < seawall.min.x && water.max.x > seawall.max.x,
    'the harbour water extends beyond the podium on every side');
  assert.ok(water.min.z < -5.7 && water.max.z > 5.5);
});
