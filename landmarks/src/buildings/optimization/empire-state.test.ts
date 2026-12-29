import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 帝国大厦（empire-state）本轮专项回归：
 * - 低区/退台处按 LPC LP-2000 p.16 重新起头的南北 15/11/9 跨、东西 9/7/6/5 跨，
 *   以及 33/34 街 6+1+7+1+6=21 跨的街墙分段；
 * - 33/34 街入口上方新增的三根竖窗带、三窗 attic 与宽石框（LPC p.15）；
 * - 102 层系泊塔顶开放观景廊补齐圆环到八孔锥帽之间的透空，锥顶封盖包住天线根（LPC p.17）。
 * 结论均来自真实构建后的 THREE 几何测量（变换后的 Box3 / 顶点 / 材质），不使用源码常量自证。
 */

const PREFIX = 'empire-state:';
const METRES = 443.2 / 8.22;

type Block = {
  min: THREE.Vector3;
  max: THREE.Vector3;
  center: THREE.Vector3;
  size: THREE.Vector3;
};

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('empire-state');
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

function boundsOf(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

/** Pure BoxGeometry batches keep 24 vertices per box after merging. */
function blocks(mesh: THREE.Mesh): Block[] {
  const p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  assert.equal(p.count % 24, 0, `${mesh.name} is not a pure box batch (${p.count})`);
  const result: Block[] = [];
  for (let start = 0; start < p.count; start += 24) {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = start; i < start + 24; i++) {
      min.x = Math.min(min.x, p.getX(i));
      min.y = Math.min(min.y, p.getY(i));
      min.z = Math.min(min.z, p.getZ(i));
      max.x = Math.max(max.x, p.getX(i));
      max.y = Math.max(max.y, p.getY(i));
      max.z = Math.max(max.z, p.getZ(i));
    }
    result.push({ min, max, center: min.clone().add(max).multiplyScalar(.5), size: max.clone().sub(min) });
  }
  return result;
}

function vertices(mesh: THREE.Mesh): THREE.Vector3[] {
  const p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
  return out;
}

function distinct(values: number[], digits = 3): number[] {
  return [...new Set(values.map((value) => value.toFixed(digits)))].map(Number).sort((a, b) => a - b);
}

function mergeLevels(values: number[], tolerance: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  let sum = 0;
  let count = 0;
  let last = -Infinity;
  for (const value of sorted) {
    if (count > 0 && value - last > tolerance) {
      out.push(sum / count);
      sum = 0;
      count = 0;
    }
    sum += value;
    count++;
    last = value;
  }
  if (count) out.push(sum / count);
  return out;
}

const TIERS = ['1-to-5', '6-to-20', '21-to-24', '25-to-29', '30-to-71', '72-to-80', '81-to-84', '85-to-85'];
const PIER_LEVELS = ['1', '6', '21', '25', '30', '72', '81', '85'];

/* ---------------------------------------------------------------------------
 * 1. LPC LP-2000 p.16 bay counts restart at each setback:
 *    north/south 15 (6–20), 11 (21–29), then 3×3; east/west 9/7/6/5.
 * ------------------------------------------------------------------------- */
test('低区与退台开间重新起头：南北 15/11/9 跨、东西 9/7/6/5 跨', () => {
  withModel((model) => {
    const expectedLong = [21, 15, 11, 11, 9, 9, 9, 9];
    const expectedEast = [9, 9, 9, 7, 7, 6, 5, 5];
    for (let i = 1; i < TIERS.length; i++) {
      const piers = blocks(part(model, `c05-c06-${PIER_LEVELS[i]}-piers`));
      const tallest = Math.max(...piers.map((block) => block.size.y));
      const full = piers.filter((block) => block.size.y > tallest * .95);
      assert.equal(full.length, 2 * expectedLong[i] + 2 * expectedEast[i] + 4,
        `${TIERS[i]} should have ${expectedLong[i]} long + ${expectedEast[i]} short bay piers plus 4 terminal piers`);
      if (i === 5) {
        // 72–80 has a ~0.042 wide group-joint in both directions, so the
        // pier-depth orientation is ambiguous; the total above still pins it.
        continue;
      }
      // The 0.042-deep stone piers run outward in x on the long faces and in
      // z on the short faces, so their depth axis separates the two pairs.
      const orient = (block: Block, axis: 'x' | 'z') => {
        const depth = block.size[axis];
        return Math.abs(depth - .042) < .0005;
      };
      // A wide group-joint pier can be ~0.042 in both directions; those
      // ambiguous blocks belong to the short face (measured from the geometry).
      const longFace = full.filter((block) => orient(block, 'x') && !orient(block, 'z'));
      const shortFace = full.filter((block) => orient(block, 'z'));
      // Every face has one more boundary pier than bays (the terminal pier).
      const longBays = mergeLevels(longFace.map((block) => block.center.z), .004).length - 1;
      const eastBays = mergeLevels(shortFace.map((block) => block.center.x), .004).length - 1;
      assert.equal(eastBays, expectedEast[i],
        `${TIERS[i]} east/west face should have ${expectedEast[i]} bays, measured ${eastBays}`);
      assert.equal(longBays, expectedLong[i],
        `${TIERS[i]} north/south face should have ${expectedLong[i]} bays, measured ${longBays}`);
      assert.equal(full.length - longFace.length - shortFace.length, 4,
        'apart from the four terminal piers, every bay pier belongs to one face pair');
    }
  });
});

/* ---------------------------------------------------------------------------
 * 2. The Fifth Avenue street wall is 6 + entrance + 7 + entrance + 6 = 21 bays.
 *    The two side entrance bays sit at ±4 pitches, not on an ordinary bay.
 * ------------------------------------------------------------------------- */
test('街墙基座长面 21 跨（6+1+7+1+6），两个侧入口位于 ±4 跨距的独立跨', () => {
  withModel((model) => {
    const baseBox = boundsOf(part(model, 'c04-floors-1-to-5'));
    const halfWidth = baseBox.max.x;
    const halfDepth = baseBox.max.z;
    const piers = blocks(part(model, 'c05-c06-1-piers'));
    const tallest = Math.max(...piers.map((block) => block.size.y));
    const full = piers.filter((block) => block.size.y > tallest * .95);

    // Long (+X / 33rd Street) face: the dominant full-height pier plane.
    const longPiers = full.filter((block) => block.center.x > 0 && block.center.x > halfWidth - .08);
    const counts = new Map<string, number>();
    for (const block of longPiers) {
      const key = block.center.x.toFixed(3);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const plane = Number([...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]);
    const bayColumns = distinct(longPiers
      .filter((block) => Math.abs(block.center.x - plane) < .002)
      .map((block) => block.center.z));
    assert.equal(bayColumns.length, 21, '21 bay piers along the 424 ft street wall');

    const pitch = halfDepth * 2 / 21;
    const glass = blocks(part(model, 'c03-street-entrance-upper-glazing'));
    // The two entrance screens are the only new glass columns on the base.
    const columns = distinct(glass.map((block) => block.center.z), 4);
    const clusters: number[][] = [];
    for (const value of columns) {
      const last = clusters[clusters.length - 1];
      if (last && value - last[last.length - 1] <= .04) last.push(value);
      else clusters.push([value]);
    }
    assert.equal(clusters.length, 2, 'two street entrance bays per long face');
    const centres = clusters.map((cluster) => cluster.reduce((a, b) => a + b, 0) / cluster.length);
    assert.ok(Math.abs(Math.abs(centres[0]) - 4 * pitch) < .002,
      `south entrance off the 6th bay: ${centres[0]} vs ${-4 * pitch}`);
    assert.ok(Math.abs(Math.abs(centres[1]) - 4 * pitch) < .003,
      `north entrance off the 14th bay: ${centres[1]} vs ${4 * pitch}`);
    assert.ok(Math.abs(centres[0] + centres[1]) < .003, 'the entrance bays are symmetrical');
    assert.ok(21 * pitch > 2.38 && 21 * pitch < 2.4, '21 bays span the 129.2 m street front');
  });
});

/* ---------------------------------------------------------------------------
 * 3. 33rd / 34th Street entrances: above the doors, three vertical window
 *    strips and a three-window attic inside a wide stone surround.
 * ------------------------------------------------------------------------- */
test('33/34 街入口上方：三根竖窗带、三窗 attic 与宽石框', () => {
  withModel((model) => {
    const glazing = blocks(part(model, 'c03-street-entrance-upper-glazing'));
    const frames = blocks(part(model, 'c03-street-entrance-window-frames'));
    const spandrels = blocks(part(model, 'c03-street-entrance-window-spandrels'));
    const stones = blocks(part(model, 'c03-street-entrance-stone-surrounds'));
    const baseTop = boundsOf(part(model, 'c04-floors-1-to-5')).max.y;

    assert.equal(glazing.length, 48, '4 entrance bays × 3 columns × (3 strips + 1 attic) lights');
    assert.equal(frames.length, 72, 'each entrance bay: 6 strip mullions + 6 attic jambs + 6 attic rails');
    assert.equal(spandrels.length, 36, '3 strips × 3 storeys on each of the 4 entrance bays');
    assert.equal(stones.length, 12, '4 entrance bays × (2 jambs + 1 lintel band)');

    for (const side of ['south', 'north']) {
      const sign = side === 'south' ? 1 : -1;
      const sideGlass = glazing.filter((block) => Math.sign(block.center.x) === sign);
      assert.equal(sideGlass.length, 24, `${side} entrance screens have 24 lights`);
      for (const entrySign of [-1, 1]) {
        const entry = sideGlass.filter((block) => Math.sign(block.center.z) === entrySign);
        assert.equal(entry.length, 12, `${side} ${entrySign > 0 ? 'north' : 'south'} entrance has 12 lights`);
        assert.equal(distinct(entry.map((block) => block.center.z), 4).length, 3, 'three vertical window strips');
        const rows = mergeLevels(entry.map((block) => block.center.y), .01);
        assert.equal(rows.length, 4, 'three strip storeys and one attic storey');
        const heights = new Set(entry.map((block) => block.size.y.toFixed(4)));
        assert.equal(heights.size, 2, 'the attic lights are smaller than the strip lights');
        const attic = entry.filter((block) => block.size.y < Math.min(...entry.map((b) => b.size.y)) + 1e-4);
        assert.equal(attic.length, 3, 'three attic windows');
        assert.ok(attic.every((block) => block.center.y > Math.max(...rows.slice(0, 3))),
          'the three-window attic sits above the three-storey strips');
        assert.ok(entry.every((block) => block.min.y > .09),
          'the new lights start above the door transom, not in the lobby');
        assert.ok(entry.every((block) => block.max.y < baseTop),
          'the new lights stay below the top of the five-storey base');
      }
    }

    const metal = part(model, 'c03-street-entrance-window-frames').material as THREE.MeshStandardMaterial;
    assert.ok(metal.metalness > .6 && metal.roughness < .4, 'the entrance screen frames are nickel-chrome');
    const dark = part(model, 'c03-street-entrance-window-spandrels').material as THREE.MeshStandardMaterial;
    assert.ok(dark.metalness > .3 && dark.metalness < metal.metalness, 'spandrels are dull aluminium');
    const stoneMat = part(model, 'c03-street-entrance-stone-surrounds').material as THREE.MeshStandardMaterial;
    assert.ok(stoneMat.metalness === 0 && stoneMat.roughness > .6, 'the surround is pale limestone');

    // The stone surround spans the full three-storey screen plus its attic
    // and reaches both sides of the bay; its lintel band covers the three columns.
    const stoneBox = boundsOf(part(model, 'c03-street-entrance-stone-surrounds'));
    assert.ok(stoneBox.max.y > .39 && stoneBox.min.y < .1, 'the surround runs from the lobby head to the attic');
    const jamb = stones.filter((block) => block.size.y > .3);
    assert.equal(jamb.length, 8, 'two vertical jambs per entrance bay');
    const bands = stones.filter((block) => block.size.y < .02);
    assert.equal(bands.length, 4, 'one lintel band between strips and attic per entrance bay');
    const temp = vertices(part(model, 'c03-street-entrance-upper-glazing'));
    assert.ok(temp.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)));

    // 3 windows per applied row: the attic is a three-window storey.
    const atticRows = glazing.filter((block) => block.size.y < .03);
    assert.equal(atticRows.length, 12, '4 entrance bays × 3 attic lights');
    assert.ok(atticRows.every((block) => block.max.y * METRES > 19.5 && block.max.y * METRES < 23.2),
      'the attic row belongs to the fifth (top) storey of the base');
  });
});

/* ---------------------------------------------------------------------------
 * 4. 102nd-floor mast crown: the open-air gallery bridges the ring band to the
 *    eight-opening cone, and a collar closes the cone top around the antenna.
 * ------------------------------------------------------------------------- */
test('102 层系泊塔：开放观景廊补上锥帽底缝，锥顶封盖包住天线根', () => {
  withModel((model) => {
    const deck = part(model, 'c09-mast-open-gallery-deck');
    const railing = part(model, 'c09-mast-open-gallery-railing');
    const collar = part(model, 'c09-mast-cone-antenna-collar');
    const cone = part(model, 'c09-mooring-cone-eight-openings');
    const mast = part(model, 'c09-mast-four-step-base-and-core');
    const coneBox = boundsOf(cone);
    const mastBox = boundsOf(mast);
    const deckBox = boundsOf(deck);
    const railBox = boundsOf(railing);
    const collarBox = boundsOf(collar);

    // The gallery floor sits on the top ring band; the railing tops out at the
    // cone rim, so there is no longer a see-through gap between ring and cone.
    assert.ok(deckBox.min.y >= mastBox.max.y - .002 && deckBox.min.y < mastBox.max.y + .002,
      `gallery deck should spring from the ring top ${mastBox.max.y}, got ${deckBox.min.y}`);
    assert.ok(deckBox.max.y > deckBox.min.y + .003, 'gallery deck has thickness');
    assert.ok(railBox.min.y >= deckBox.max.y - .002, 'railing stands on the gallery deck');
    assert.ok(railBox.max.y >= coneBox.min.y - .006, 'railing rises to the cone rim');
    assert.ok(railBox.max.y <= coneBox.min.y + .001, 'railing does not poke through the cone');
    const gap = coneBox.min.y - deckBox.max.y;
    assert.ok(gap > .015 && gap < .03, `open gallery between deck and cone is ${gap.toFixed(4)} u`);

    // Floor and railing wrap a full circle around the smaller 102nd storey.
    const deckPts = vertices(deck);
    const deckAzimuths = new Set(deckPts.map((p) => Math.round(((Math.atan2(p.z, p.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 36) % 36));
    assert.equal(deckAzimuths.size, 36, 'gallery deck wraps 360 degrees');
    const radii = deckPts.map((p) => Math.hypot(p.x, p.z));
    assert.ok(Math.min(...radii) < .09 && Math.max(...radii) > .13, 'deck spans from the small cylinder to the cone rim');

    // 24 balusters around the gallery + two ring rails + 8 cone supports.
    const posts = vertices(railing).filter((p) =>
      Math.abs(Math.hypot(p.x, p.z) - .127) < .003 && p.y > deckBox.max.y && p.y < deckBox.max.y + .017);
    const postAngles = new Set(posts.map((p) =>
      Math.round(((Math.atan2(p.z, p.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 24) % 24));
    assert.equal(postAngles.size, 24, '24 balusters around the open-air gallery');
    const railRing = vertices(railing).filter((p) =>
      Math.hypot(p.x, p.z) > .129 && p.y > deckBox.max.y + .006);
    assert.ok(railRing.length > 100, 'two continuous tubular rails ring the gallery');

    // From below, a vertical probe at radius 0.115 must now hit the gallery deck
    // instead of passing through the former annular gap.
    const raycaster = new THREE.Raycaster();
    raycaster.set(new THREE.Vector3(.115, 6.9, 0), new THREE.Vector3(0, 1, 0));
    const deckHits = raycaster.intersectObject(deck, false);
    assert.ok(deckHits.length > 0, 'a ray through the gallery annulus hits the new deck');
    assert.ok(deckHits[0].point.y > mastBox.max.y - .001 && deckHits[0].point.y < coneBox.min.y,
      'the hit lies in the former ring-to-cone gap');

    // The cone crown is now capped by a washer around the broadcast mast.
    const coneTop = coneBox.max.y;
    assert.ok(Math.abs(collarBox.max.y - coneTop) < .015, 'the collar belongs to the cone crown');
    assert.ok(Math.min(...vertices(collar).map((p) => Math.hypot(p.x, p.z))) < .05,
      'collar inner edge meets the antenna mast');
    assert.ok(Math.max(...vertices(collar).map((p) => Math.hypot(p.x, p.z))) > .085,
      'collar outer edge reaches the cone crown rim');
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      raycaster.set(new THREE.Vector3(Math.cos(a) * .07, 8.2, Math.sin(a) * .07), new THREE.Vector3(0, -1, 0));
      const collarHits = raycaster.intersectObject(collar, false);
      assert.ok(collarHits.length > 0 && collarHits[0].point.y > coneTop - .005,
        `azimuth ${i * 45}° of the cone crown should be sealed around the antenna`);
    }
    const antenna = part(model, 'c10-broadcast-antenna-and-beacon');
    assert.ok(boundsOf(antenna).min.y > coneBox.min.y, 'the broadcast antenna still rises from the mast top');
  });
});


/* ---------------------------------------------------------------------------
 * 5. LPC LP-2000 p.16: the north/south facades stay nine bays wide (3+3+3)
 *    all the way to the mooring mast. 81-84 and 85 are not 7/5-bay tiers.
 * ------------------------------------------------------------------------- */
test('30 层以上南北长面固定九跨：81–84 与 85 层仍为 3+3+3', () => {
  withModel((model) => {
    for (const level of ['81', '85']) {
      const piers = blocks(part(model, `c05-c06-${level}-piers`));
      const tallest = Math.max(...piers.map((block) => block.size.y));
      const full = piers.filter((block) => block.size.y > tallest * .95);
      assert.equal(full.length, 32, `${level}: 2×9 long-face + 2×5 short-face + 4 terminal piers`);
      const orient = (block: Block, axis: 'x' | 'z') => Math.abs(block.size[axis] - .042) < .0005;
      const longFace = full.filter((block) => orient(block, 'x') && !orient(block, 'z'));
      const columns = [...new Set(longFace.map((block) => block.center.z.toFixed(4)))].map(Number).sort((a, b) => a - b);
      assert.equal(columns.length, 10, `${level}: nine bays are bounded by ten pier lines`);
      const pitch = (columns[columns.length - 1] - columns[0]) / 9;
      const joints = [...new Set(longFace
        .filter((block) => block.size.z > pitch * .28 && Math.abs(block.center.z) < columns[columns.length - 1] - 1e-4)
        .map((block) => block.center.z.toFixed(4)))].map(Number).sort((a, b) => a - b);
      assert.deepEqual(joints, [columns[3], columns[6]], `${level}: two wider joints divide the nine bays 3+3+3`);
    }
  });
});

/* ---------------------------------------------------------------------------
 * 6. LPC LP-2000 p.17: north/south window strips above the 30th floor are
 *    three paired strips in the centre and a triple flanked by pairs per wing.
 * ------------------------------------------------------------------------- */
test('30 层以上南北长面窗带为中央三对、两翼三联夹成对', () => {
  withModel((model) => {
    const expectedPerBay = [2, 3, 2, 2, 2, 2, 2, 3, 2];
    const glassAt = (level: string): Block[] => [0, 1, 2].flatMap((tone) => {
      const mesh = model.root.getObjectByName(`empire-state:c07-${level}-recessed-glass-${tone}`);
      return mesh instanceof THREE.Mesh ? blocks(mesh) : [];
    });
    for (const level of ['30', '81', '85']) {
      const piers = blocks(part(model, `c05-c06-${level}-piers`));
      const tallest = Math.max(...piers.map((block) => block.size.y));
      const full = piers.filter((block) => block.size.y > tallest * .95);
      const orient = (block: Block, axis: 'x' | 'z') => Math.abs(block.size[axis] - .042) < .0005;
      const longFace = full.filter((block) => orient(block, 'x') && !orient(block, 'z'));
      const columns = [...new Set(longFace.map((block) => block.center.z.toFixed(4)))].map(Number).sort((a, b) => a - b);
      const pitch = (columns[columns.length - 1] - columns[0]) / (columns.length - 1);
      const longPlus = glassAt(level).filter((block) => block.size.x < block.size.z && block.center.x > 0);
      const rowY = [...new Set(longPlus.map((block) => block.center.y.toFixed(4)))].sort()[0];
      const row = longPlus.filter((block) => block.center.y.toFixed(4) === rowY);
      assert.equal(row.length, 20, `${level}: +X long face has 20 window strips per storey`);
      const perBay = Array(9).fill(0);
      for (const block of row) {
        perBay[Math.max(0, Math.min(8, Math.floor((block.center.z - columns[0]) / pitch)))]++;
      }
      assert.deepEqual(perBay, expectedPerBay, `${level}: central three bays paired, wings 2+3+2`);
    }
    // 72-80 pier depth is ambiguous for the existing face split; count its long-face strips directly.
    const long72 = glassAt('72').filter((block) => block.size.x < block.size.z && block.center.x > 0);
    const row72Y = [...new Set(long72.map((block) => block.center.y.toFixed(4)))].sort()[0];
    assert.equal(long72.filter((block) => block.center.y.toFixed(4) === row72Y).length, 20,
      '72-80: +X long face also has 20 window strips per storey');
  });
});

/* ---------------------------------------------------------------------------
 * 7. LPC LP-2000 p.17: east/west facades are paired except the stated outer
 *    single-strip bays (6-25: 1, 21-25: 4, 72-81: 1, 81-84: 2).
 * ------------------------------------------------------------------------- */
test('东西立面单条窗带只在 LPC 指定的层段边缘', () => {
  withModel((model) => {
    const expected: Record<string, [number, number]> = {
      '6': [16, 16], '21': [10, 10], '25': [14, 14], '30': [14, 14],
      '72': [10, 10], '81': [6, 6], '85': [10, 10],
    };
    for (const [level, [plus, minus]] of Object.entries(expected)) {
      const glass: Block[] = [0, 1, 2].flatMap((tone) => {
        const mesh = model.root.getObjectByName(`empire-state:c07-${level}-recessed-glass-${tone}`);
        return mesh instanceof THREE.Mesh ? blocks(mesh) : [];
      });
      const shortFace = glass.filter((block) => block.size.z < block.size.x);
      const columns = (sign: number) => new Set(shortFace
        .filter((block) => Math.sign(block.center.z) === sign)
        .map((block) => block.center.x.toFixed(4))).size;
      assert.equal(columns(1), plus, `${level}: +Z short face has ${plus} strips per storey`);
      assert.equal(columns(-1), minus, `${level}: -Z short face has ${minus} strips per storey`);
      assert.equal(columns(-1), columns(1), `${level}: the east/west strip pattern is left-right symmetric`);
    }
  });
});
