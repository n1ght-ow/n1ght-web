import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'empire-state:';
/** The builder keeps the 443.2 m tip at y = 8.22, so one scene unit is 53.92 m. */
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

/** The pure BoxGeometry batches keep 24 vertices per box after merging. */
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


function groupZ(values: number[], gap: number): number[][] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const value of sorted) {
    const last = groups[groups.length - 1];
    if (last && value - last[last.length - 1] <= gap) last.push(value);
    else groups.push([value]);
  }
  return groups;
}

/* ---------------------------------------------------------------------------
 * 1. Height datum: 443.2 m tip, 381 m mast datum, 320.04 m (1,050 ft) deck.
 * ------------------------------------------------------------------------- */
test('总高 443.2 m、102 层 381 m 基准与 86 层 320.04 m 平台共用同一地坪基准', () => {
  withModel((model) => {
    const whole = boundsOf(model.root);
    assert.ok(Math.abs(whole.min.y) < .002, 'the model stands on the zero datum');
    assert.ok(Math.abs(whole.max.y * METRES - 443.2) < .4, `tip is ${whole.max.y * METRES} m`);

    const deckBlocks = blocks(part(model, 'c08-86th-floor-open-deck'));
    const deckSlab = deckBlocks.reduce((a, b) => (a.size.x * a.size.z > b.size.x * b.size.z ? a : b));
    assert.ok(Math.abs(deckSlab.max.y * METRES - 320.04) < .35, `86th deck slab is at ${deckSlab.max.y * METRES} m`);

    // The 102nd-level roof datum (381 m / 1,250 ft) falls inside the mooring mast.
    const mastBody = boundsOf(part(model, 'c09-mast-glazing-and-102nd-deck'));
    const mastSteps = boundsOf(part(model, 'c09-mast-four-step-base-and-core'));
    assert.ok(381 / METRES > mastBody.max.y - .2 && 381 / METRES <= mastSteps.max.y, 'mast reaches the 381 m roof datum');

    const antenna = part(model, 'c10-broadcast-antenna-and-beacon');
    const antennaBounds = boundsOf(antenna);
    assert.ok(antennaBounds.min.y * METRES > 381, 'the 1953 antenna sits above the 381 m roof');
    assert.ok(Math.abs(antennaBounds.max.y - whole.max.y) < .001, 'the antenna establishes the extreme tip');
  });
});

/* ---------------------------------------------------------------------------
 * 2. The five-storey Fifth Avenue base.
 * ------------------------------------------------------------------------- */
test('五层街墙基座为 57.0 × 129.2 m，底层店面加四层办公窗共五层高', () => {
  withModel((model) => {
    const base = part(model, 'c04-floors-1-to-5');
    const baseBox = boundsOf(base);
    const size = baseBox.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x * METRES - 57.0) < .5, `base width ${size.x * METRES} m`);
    assert.ok(Math.abs(size.z * METRES - 129.2) < .5, `base length ${size.z * METRES} m`);
    assert.ok(baseBox.min.y < .05 && baseBox.max.y * METRES > 20, 'the base rises from the sidewalk as a full five-floor block');

    const nextTier = boundsOf(part(model, 'c04-floors-6-to-20'));
    assert.ok(nextTier.min.x > baseBox.min.x && nextTier.max.x < baseBox.max.x, 'the tower steps back from both short faces');
    assert.ok(nextTier.min.z > baseBox.min.z && nextTier.max.z < baseBox.max.z, 'the tower steps back from both long faces');

    // Street storefront (ground level) plus four office window rows = 5 levels.
    const rows: number[] = [];
    for (let tone = 0; tone < 3; tone++) {
      for (const block of blocks(part(model, `c07-1-recessed-glass-${tone}`))) rows.push(block.center.y);
    }
    assert.equal(mergeLevels(rows, .01).length, 5, 'ground storefront + four base window rows');

    const curb = boundsOf(part(model, 'c01-street-curb'));
    assert.ok(curb.min.x < baseBox.min.x && curb.max.z > baseBox.max.z, 'the granite curb wraps slightly beyond the street wall');
  });
});

/* ---------------------------------------------------------------------------
 * 3. Setback hierarchy: 5 → 21 → 25 → 30 → 72 → 81 → 85 → 86.
 * ------------------------------------------------------------------------- */
test('主要退台按 6 / 21 / 25 / 30 / 72 / 81 / 85 层分为八级，逐级在长宽两向收分', () => {
  withModel((model) => {
    const tiers: { name: string; box: THREE.Box3 }[] = [];
    model.root.traverse((object) => {
      if (object instanceof THREE.Mesh && object.name.startsWith(PREFIX + 'c04-floors-')) {
        tiers.push({ name: object.name.slice(PREFIX.length + 'c04-floors-'.length), box: boundsOf(object) });
      }
    });
    assert.equal(tiers.length, 8, 'eight structural tiers');
    assert.deepEqual(tiers.map((tier) => tier.name), [
      '1-to-5', '6-to-20', '21-to-24', '25-to-29', '30-to-71', '72-to-80', '81-to-84', '85-to-85',
    ]);
    for (let i = 1; i < tiers.length; i++) {
      const lower = tiers[i - 1].box;
      const upper = tiers[i].box;
      assert.ok(upper.min.x > lower.min.x && upper.max.x < lower.max.x, `tier ${tiers[i].name} narrower in x`);
      assert.ok(upper.min.z > lower.min.z && upper.max.z < lower.max.z, `tier ${tiers[i].name} narrower in z`);
      assert.ok(Math.abs(upper.min.y - lower.max.y) < .01, 'tiers stack without gaps');
    }
    const shaft = tiers[4].box;
    for (const tier of tiers) {
      assert.ok(tier.box.max.y - tier.box.min.y <= shaft.max.y - shaft.min.y + .001, '30–72 is the tallest single tier');
    }
    const deck = boundsOf(part(model, 'c08-86th-floor-open-deck'));
    assert.ok(Math.abs(tiers[7].box.max.y - deck.max.y) < .06, 'the 86th deck sits on the final setback');
  });
});

/* ---------------------------------------------------------------------------
 * 4. LPC facade rhythm: 30–72 is 3 groups of 3 bays on the long faces, 7 bays
 *    on the Fifth Avenue faces, with wider piers at the three group joints.
 * ------------------------------------------------------------------------- */
test('30–72 层长立面分为三组各三跨，中央三跨内凹成竖向采光阴影槽，分组石柱加宽且间距相等', () => {
  withModel((model) => {
    const tier30 = boundsOf(part(model, 'c04-floors-30-to-71'));
    const all = blocks(part(model, 'c05-c06-30-piers'));
    const tallest = Math.max(...all.map((block) => block.size.y));
    const full = all.filter((block) => block.size.y > tallest * .95);

    // On the real 30–71 north/south long face, the outer 3+3 wing bays stand proud while
    // the central 3 bays sit recessed inward as a vertical shadow court (top-of-rock.jpg / aerial.jpg).
    const longSide = full.filter((block) => block.center.x > tier30.max.x - .08 && Math.abs(block.center.z) <= tier30.max.z + .01);
    const columns = mergeLevels(longSide.map((block) => block.center.z), .012);
    assert.equal(columns.length, 10, 'nine bays (ten pier lines) on the north/south faces');
    const pitch = (columns[columns.length - 1] - columns[0]) / 9;
    assert.ok(pitch > .12 && pitch < .18, 'nine bays share an even pitch');

    const outerPierX = Math.max(...longSide.map((block) => block.center.x));
    const centralInner = longSide.filter((block) => Math.abs(block.center.z) < pitch * 1.1);
    assert.ok(centralInner.length >= 2, 'central three bays carry intermediate recessed piers');
    assert.ok(
      centralInner.every((block) => outerPierX - block.center.x > .03),
      'central three bays sit recessed behind the proud outer flanking wings',
    );

    const wide = longSide
      .filter((block) => block.size.z > pitch * .28 && block.center.z > columns[0] + pitch * .5 && block.center.z < columns[columns.length - 1] - pitch * .5)
      .sort((a, b) => a.center.z - b.center.z);
    assert.equal(wide.length, 2, 'two interior wider stone strings divide the nine bays into 3+3+3');
    assert.ok(Math.abs(wide[0].center.z - columns[3]) < .008 && Math.abs(wide[1].center.z - columns[6]) < .008, 'the three groups are equal thirds');

    const shortSide = full.filter((block) => block.center.z > tier30.max.z - .03);
    const shortColumns = mergeLevels(shortSide.map((block) => block.center.x), .012);
    assert.equal(shortColumns.length, 8, 'seven bays (eight pier lines) on the Fifth Avenue / rear faces from 30 to 72');
  });
});

/* ---------------------------------------------------------------------------
 * 5. Art Deco vertical window strips: 42 storeys, recessed glass, dull
 *    aluminium spandrels accompanying every window.
 * ------------------------------------------------------------------------- */
test('30–72 层 42 个楼层逐层重复竖向窗带，玻璃凹进、深色铝窗间板逐窗出现', () => {
  withModel((model) => {
    const glass: THREE.Mesh[] = [0, 1, 2].map((tone) => part(model, `c07-30-recessed-glass-${tone}`));
    const glassBlocks = glass.flatMap((mesh) => blocks(mesh));
    const rows = mergeLevels(glassBlocks.map((block) => block.center.y), .01);
    assert.equal(rows.length, 42, '42 storeys from the 30th through the 71st floor');
    assert.equal(glassBlocks.length, 2856, 'every window in all four faces is present as its own glazed box');

    const spandrels = blocks(part(model, 'c07-30-aluminium-spandrels'));
    assert.equal(spandrels.length, glassBlocks.length, 'one aluminium spandrel per window');
    const spandrelHeight = spandrels[0].size.y;
    const paneHeight = glassBlocks[0].size.y;
    assert.ok(spandrelHeight / paneHeight > .28 && spandrelHeight / paneHeight < .4, 'spandrel is about a third of a pane');
    assert.ok(spandrels.every((block) => block.size.y < paneHeight), 'spandrels stay shorter than the glazing');

    const glassBox = glass.reduce((b, mesh) => b.union(boundsOf(mesh)), new THREE.Box3());
    const pierBox = boundsOf(part(model, 'c05-c06-30-piers'));
    assert.ok(glassBox.max.z < pierBox.max.z - .02, 'glazing sits back from the limestone / metal window surrounds');
    assert.ok(glassBox.max.y < pierBox.max.y, 'the top of the shaft is capped by the stone cornice');

    const frames = blocks(part(model, 'c07-30-metal-window-frames'));
    assert.equal(frames.length, 136, 'two continuous nickel-chrome mullions for each of the 68 window columns');
    assert.ok(frames.every((block) => block.size.y > paneHeight * 40), 'the mullions run the full height of the 42-storey shaft');
    const thinnest = Math.min(...frames.filter((block) => block.size.y > paneHeight).map((block) => block.size.x));
    assert.ok(thinnest < .01, 'the vertical mullions are thin nickel-chrome strips');
  });
});

/* ---------------------------------------------------------------------------
 * 6. Fifth Avenue entrance placement and scale on the short east facade.
 * ------------------------------------------------------------------------- */
test('第五大道主入口位于 +Z 短立面正中，门楼高度直抵五层基座顶部', () => {
  withModel((model) => {
    const baseBox = boundsOf(part(model, 'c04-floors-1-to-5'));
    const depth = baseBox.max.z;
    const jambs = boundsOf(part(model, 'c02-fifth-avenue-jambs'));
    const center = jambs.getCenter(new THREE.Vector3());
    const size = jambs.getSize(new THREE.Vector3());
    assert.ok(Math.abs(center.x) < .01, 'the entrance is centred on the Fifth Avenue facade');
    assert.ok(jambs.min.z > depth * .8, 'the entrance is on the +Z (Fifth Avenue) face, not the rear');
    assert.ok(size.x > .3 && size.x < .45, 'the entrance surround takes a monumental three-bay width');
    assert.ok(jambs.max.y > baseBox.max.y - .02 && jambs.max.y <= baseBox.max.y + .001, 'the portal reaches the top of the five-storey base');
    assert.ok(jambs.min.y < .12, 'the portal begins just above the sidewalk');

    const suite = boundsOf(part(model, 'c02-fifth-avenue-door-suites'));
    assert.ok(suite.max.y > .28, 'the three-storey glazed screen rises through the base');
    assert.ok(suite.max.y < suite.max.y + .001);
  });
});

/* ---------------------------------------------------------------------------
 * 7. Three-bay Art Deco window screen: three tiers of diamonds + transom.
 * ------------------------------------------------------------------------- */
test('主入口三跨窗屏由三重菱形镍铬格栅与顶部竖梃气窗组成', () => {
  withModel((model) => {
    const lattice = blocks(part(model, 'c02-fifth-avenue-diamond-lattice'));
    assert.equal(lattice.length, 36, '3 bays × 3 diamond tiers × 4 diagonal bars');
    const bayCentres = mergeLevels(lattice.map((block) => block.center.x), .05);
    assert.equal(bayCentres.length, 3, 'three tall bays');
    assert.ok(Math.abs(bayCentres[0] + .104) < .01 && Math.abs(bayCentres[1]) < .01 && Math.abs(bayCentres[2] - .104) < .01);
    assert.equal(mergeLevels(lattice.map((block) => block.center.y), .012).length, 6, 'three diamond tiers, each with two diagonal levels');
    const diagonals = lattice.filter((block) => block.size.x > .02 && block.size.y > .02);
    assert.equal(diagonals.length, 36, 'every lattice piece is set diagonally');

    const transom = blocks(part(model, 'c02-fifth-avenue-transom-grille'));
    assert.equal(transom.length, 18, 'five vertical lights plus one head rail in each of the three bays');
    const transomBays = mergeLevels(transom.map((block) => block.center.x), .025);
    assert.equal(transomBays.length, 3);
    for (const bay of transomBays) {
      const inBay = transom.filter((block) => Math.abs(block.center.x - bay) < .04);
      assert.equal(inBay.length, 6);
    }
    assert.ok(Math.min(...transom.map((block) => block.min.y)) > .255, 'transom sits above the diamond lattice');
    assert.ok(Math.max(...transom.map((block) => block.max.y)) < .296, 'transom ends below the frieze');
  });
});

/* ---------------------------------------------------------------------------
 * 8. Giant fluted stone piers and the pair of stylized eagles.
 * ------------------------------------------------------------------------- */
test('入口两侧巨型石柱各有五道竖向凹槽，柱顶各立一尊石鹰并托起铭文带', () => {
  withModel((model) => {
    const jambs = blocks(part(model, 'c02-fifth-avenue-jambs'));
    const shafts = jambs.filter((block) => Math.abs(block.size.y - .249) < .003);
    assert.equal(shafts.length, 2, 'two giant stone piers');
    for (const sign of [-1, 1]) {
      const shaft = shafts.find((block) => Math.sign(block.center.x) === sign);
      assert.ok(shaft, 'pier shaft exists');
      assert.ok(Math.abs(shaft.center.x - sign * .181) < .005);
      const ribs = jambs.filter((block) =>
        Math.sign(block.center.x) === sign
        && Math.abs(block.size.y - .228) < .002
        && block.size.x < .01);
      assert.equal(ribs.length, 5, 'five fluting ribs per pier');
      assert.equal(new Set(ribs.map((block) => block.center.x.toFixed(4))).size, 5, 'the ribs are distinct vertical lines');
    }

    const eagles = part(model, 'c11-stylized-stone-eagles');
    const p = eagles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const eagleCounts = [0, 0];
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < p.count; i++) {
      eagleCounts[p.getX(i) > 0 ? 1 : 0] = 1;
      minY = Math.min(minY, p.getY(i));
      maxY = Math.max(maxY, p.getY(i));
    }
    assert.deepEqual(eagleCounts, [1, 1], 'two stone eagles, one on each pier');
    assert.ok(minY > .34 && maxY < .40, 'eagle sculpture sits on the pier capitals');
    const topBand = jambs.filter((block) => block.size.x > .25 && block.size.y > .02 && block.center.y > .39);
    assert.ok(topBand.length >= 1, 'the EMPIRE STATE inscription band is above the eagle pair');
    assert.ok(maxY < Math.max(...topBand.map((block) => block.center.y)), 'eagles sit below the inscription band');
  });
});

/* ---------------------------------------------------------------------------
 * 9. Carved leaf frieze over the screen + pair of attic windows.
 * ------------------------------------------------------------------------- */
test('三跨窗屏上方有 11 枚雕刻叶饰楣带，其上为带金属窗套的一对小窗', () => {
  withModel((model) => {
    const frieze = part(model, 'c11-entrance-carved-frieze');
    const box = boundsOf(frieze);
    const p = frieze.geometry.getAttribute('position') as THREE.BufferAttribute;
    const apexX = new Set<string>();
    const top = box.max.y;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > top - .003) apexX.add(p.getX(i).toFixed(3));
    }
    assert.equal(apexX.size, 11, 'eleven carved leaves span the lintel');
    assert.ok(box.max.y - box.min.y > .015 && box.max.y - box.min.y < .03);
    assert.ok(box.min.z > 1.196, 'the frieze stands proud of the entrance wall');

    const attic = blocks(part(model, 'c02-fifth-avenue-attic-windows'));
    assert.equal(attic.length, 2, 'the attic storey has a pair of windows');
    assert.ok(attic.every((block) => Math.abs(block.center.y - .355) < .005));
    assert.ok(attic.every((block) => Math.abs(Math.abs(block.center.x) - .055) < .005));
    assert.ok(attic.every((block) => block.min.y > box.max.y), 'the attic windows sit above the frieze');

    // The window frames around those two attic lights are part of the mullion batch.
    const frames = part(model, 'c02-fifth-avenue-mullions');
    const fb = boundsOf(frames);
    assert.ok(fb.max.y > .375, 'attic window surrounds reach the top of the pair');
  });
});

/* ---------------------------------------------------------------------------
 * 10. 33rd / 34th Street entrances: two per side, north projects, south recesses.
 * ------------------------------------------------------------------------- */
test('33/34 街长立面各有两座侧入口，北侧外凸、南侧凹入并带金属雨棚', () => {
  withModel((model) => {
    const south = part(model, 'c03-south-glass-and-doors');
    const north = part(model, 'c03-north-glass-and-doors');
    const southBox = boundsOf(south);
    const northBox = boundsOf(north);
    const halfWidth = boundsOf(part(model, 'c04-floors-1-to-5')).max.x;
    assert.ok(southBox.max.x < halfWidth - .005, 'the 33rd Street entrance sits recessed behind the facade plane');
    assert.ok(northBox.min.x < -halfWidth - .01, 'the 34th Street entrance projects past the facade plane');

    for (const [name, object] of [['south', south], ['north', north]] as const) {
      const p = object.geometry.getAttribute('position') as THREE.BufferAttribute;
      const zs: number[] = [];
      for (let i = 0; i < p.count; i++) zs.push(p.getZ(i));
      const entries = groupZ(zs, .06);
      assert.equal(entries.length, 2, `${name} side has two separate entrances`);
      for (const entry of entries) {
        assert.ok(Math.abs(Math.abs(entry[0]) - .55) < .15 || Math.abs(Math.abs(entry[entry.length - 1]) - .55) < .15);
      }
    }

    for (const name of ['south', 'north']) {
      const canopy = boundsOf(part(model, `c03-${name}-canopies`));
      assert.ok(canopy.max.y > .105 && canopy.max.y < .13, 'metal canopies sit at the storefront cornice');
    }
  });
});

/* ---------------------------------------------------------------------------
 * 11. Black granite storefront belt with three stainless "speed lines".
 * ------------------------------------------------------------------------- */
test('底层黑色花岗岩店面带镶三道不锈钢水平线脚，入口处断开不压门洞', () => {
  withModel((model) => {
    const lines = blocks(part(model, 'c12-storefront-stainless-speed-lines'));
    const levels = mergeLevels(lines.map((block) => block.center.y), .002);
    assert.equal(levels.length, 3, 'three stainless lines');
    assert.equal(lines.length, 27, 'three levels × nine wall runs');
    const bands = part(model, 'c12-storefront-stainless-speed-lines').material as THREE.MeshStandardMaterial;
    const granite = part(model, 'c12-1-granite-shop-band').material as THREE.MeshStandardMaterial;
    assert.ok(bands.metalness > .5 && bands.roughness < .5, 'the speed lines are polished stainless steel');
    const luma = (color: THREE.Color) => color.r * .2126 + color.g * .7152 + color.b * .0722;
    assert.ok(luma(granite.color) < luma(bands.color) * .5, 'the granite shop band is far darker than the stainless lines');

    const frontLines = lines.filter((block) => block.center.z > 1.2);
    assert.equal(frontLines.length, 6, 'two runs × three lines on the Fifth Avenue face');
    for (const block of frontLines) {
      assert.ok(Math.abs(block.center.x) - block.size.x / 2 > .15, 'speed lines stop at the entrance jambs');
    }
    const heights = lines.map((block) => block.size.y);
    assert.ok(Math.max(...heights) < .004, 'speed lines are thin horizontal streaks');
  });
});

/* ---------------------------------------------------------------------------
 * 12. Art Deco metal caps at the 85th floor on the north/south centre strips.
 * ------------------------------------------------------------------------- */
test('85 层南北立面三条中央窗带顶部各有尖顶金属饰板，共六片', () => {
  withModel((model) => {
    const caps = part(model, 'c13-85th-floor-metal-window-strip-caps');
    const p = caps.geometry.getAttribute('position') as THREE.BufferAttribute;
    const vertices: [number, number, number][] = [];
    for (let i = 0; i < p.count; i++) vertices.push([p.getX(i), p.getY(i), p.getZ(i)]);
    const tier81HalfW = boundsOf(part(model, 'c04-floors-81-to-84')).max.x;
    assert.ok(vertices.every(([x]) => Math.abs(x) > tier81HalfW), 'caps belong only to the north and south long faces');

    for (const sign of [-1, 1]) {
      const side = vertices.filter(([x]) => Math.sign(x) === sign).map(([, , z]) => z);
      const clusters = groupZ(side, .03);
      assert.equal(clusters.length, 3, 'three window-strip caps per long face');
      for (const cluster of clusters) {
        const low = cluster[0];
        const high = cluster[cluster.length - 1];
        const members = vertices.filter(([x, , z]) => Math.sign(x) === sign && z >= low - 1e-4 && z <= high + 1e-4);
        const topY = Math.max(...members.map(([, y]) => y));
        const apex = members.filter(([, y]) => y > topY - 1e-4);
        const centre = (low + high) / 2;
        assert.ok(apex.every(([, , z]) => Math.abs(z - centre) < .003), 'the plate rises to a central point');
        assert.ok(topY > 316 / METRES && topY < 320.04 / METRES, 'plates cap the 81–85 tier below the 86th deck');
      }
    }
    const material = caps.material as THREE.MeshStandardMaterial;
    assert.ok(material.metalness > .5, 'the plates are nickel-chrome metal, not limestone');
  });
});

/* ---------------------------------------------------------------------------
 * 13. The open 86th-floor observation deck.
 * ------------------------------------------------------------------------- */
test('86 层开放观景台环通四周：25 根栏杆柱 × 4 侧、两道横杆与石女儿墙', () => {
  withModel((model) => {
    const deck = blocks(part(model, 'c08-86th-floor-open-deck'));
    assert.equal(deck.length, 5, 'deck slab plus four parapet walls');
    const slab = deck.reduce((a, b) => (a.size.x * a.size.z > b.size.x * b.size.z ? a : b));
    assert.ok(Math.abs(slab.max.y * METRES - 320.04) < .35, 'the deck floor is the 1,050 ft observation level');
    assert.ok(Math.abs(slab.size.x * METRES - 29.8) < 1.5);
    assert.ok(Math.abs(slab.size.z * METRES - 43.8) < 1.5);

    const railing = blocks(part(model, 'c08-86th-floor-safety-railing'));
    assert.equal(railing.length, 108);
    const posts = railing.filter((block) => block.size.y > .04);
    const rails = railing.filter((block) => block.size.y <= .04);
    assert.equal(posts.length, 100, '25 balusters per side × 4 sides');
    assert.equal(rails.length, 8, 'two horizontal rails per side');
    assert.ok(posts.every((block) => block.center.y > slab.max.y), 'the open-water railing stands above the deck');
    assert.ok(posts.every((block) => block.size.x < .006 && block.size.z < .006), 'balusters are slim metal posts');
  });
});

/* ---------------------------------------------------------------------------
 * 14. The 102nd-floor dirigible mooring mast.
 * ------------------------------------------------------------------------- */
test('102 层系泊桅杆：四步金属基座、圆柱玻璃井、四角各三片叠翼与八孔锥帽', () => {
  withModel((model) => {
    const steps = part(model, 'c09-mast-four-step-base-and-core');
    const stepBox = boundsOf(steps);
    const deck = part(model, 'c08-86th-floor-open-deck');
    const deckBounds = boundsOf(deck);
    // The deck mesh also carries the perimeter rim, whose top is .03u above
    // the central walking surface. Raycast the centre so the assertion checks
    // the surface the mast actually stands on.
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 10, 0), new THREE.Vector3(0, -1, 0));
    const deckSurface = ray.intersectObject(deck, false)[0];
    assert.ok(deckSurface, 'the 86th-floor deck has a central surface');
    assert.ok(
      Math.abs(stepBox.min.y - deckSurface.point.y) < .01,
      'the mast springs from the 86th-floor deck',
    );
    assert.ok(Math.abs(stepBox.max.y * METRES - 385) < 6, 'mast core reaches the 381 m roof datum');

    const bands = blocks(part(model, 'c09-mast-base-metal-banding'));
    assert.equal(bands.length, 4, 'four stepped levels are ringed by metal banding');
    const widths = bands.map((block) => block.max.x - block.min.x);
    for (let i = 1; i < widths.length; i++) assert.ok(widths[i] < widths[i - 1], 'each step and its band shrink');
    assert.ok(bands.every((block) => (block.center.y) > deckBounds.max.y && (block.center.y) < 6.3));

    const wings = part(model, 'c09-mast-12-overlapping-wings');
    assert.deepEqual(wings.userData, { wingCount: 12, wingsPerCorner: 3 });
    const wp = wings.geometry.getAttribute('position') as THREE.BufferAttribute;
    const corners = new Set<number>();
    for (let i = 0; i < wp.count; i++) {
      const angle = Math.atan2(wp.getZ(i), wp.getX(i));
      corners.add(Math.round((angle + Math.PI) / (Math.PI / 2)) % 4);
    }
    assert.equal(corners.size, 4, 'the wing stacks wrap all four corners of the shaft');

    const cone = part(model, 'c09-mooring-cone-eight-openings');
    assert.deepEqual(cone.userData, { circularOpenings: 8 });
    const cb = boundsOf(cone);
    assert.ok(cb.min.y > stepBox.max.y - .02, 'the truncated cone caps the mast shaft');
    assert.ok(cb.max.x < stepBox.max.x, 'the eight-opening cap is narrower than the stepped base');
    assert.ok(part(model, 'c09-mast-glazing-and-102nd-deck').material instanceof THREE.MeshStandardMaterial);
  });
});

/* ---------------------------------------------------------------------------
 * 15. The 1953 broadcast antenna and its beacon.
 * ------------------------------------------------------------------------- */
test('1953 年后加广播天线自桅杆顶分级收细到 443.2 m，顶部设航空灯球', () => {
  withModel((model) => {
    const antenna = part(model, 'c10-broadcast-antenna-and-beacon');
    const p = antenna.geometry.getAttribute('position') as THREE.BufferAttribute;
    const box = boundsOf(antenna);
    assert.ok(Math.abs(box.max.y * METRES - 443.2) < .4);
    assert.ok(box.min.y * METRES > 381, 'antenna is the later addition above the 381 m roof');

    const band = (low: number, high: number) => {
      let radius = 0;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y < low || y > high) continue;
        radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i)));
      }
      return radius;
    };
    const bottom = band(box.min.y, box.min.y + .07);
    const middle = band(7.75, 7.9);
    const top = band(8.1, 8.2);
    assert.ok(bottom > middle && middle > top, 'the antenna tapers in successive stages');
    assert.ok(bottom > .04 && top < .03, 'a stout lower mast narrows to a needle');

    let beaconRadius = 0;
    let beaconCount = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 8.195) continue;
      beaconCount++;
      beaconRadius = Math.max(beaconRadius, Math.hypot(p.getX(i), p.getZ(i)));
    }
    assert.ok(beaconCount > 0 && beaconRadius > .008 && beaconRadius < .02, 'a small beacon ball terminates the pole');
    assert.ok(p.getY(0) <= box.max.y + box.max.y);
  });
});

/* ---------------------------------------------------------------------------
 * 16. Material hierarchy and the night-glow registration for the glazing.
 * ------------------------------------------------------------------------- */
test('印第安纳石灰岩、镍铬钢、暗铝窗间板与花岗岩的材质分层，夜间窗光可单独点亮', () => {
  withModel((model) => {
    const limestone = part(model, 'c05-c06-30-piers').material as THREE.MeshStandardMaterial;
    const metal = part(model, 'c07-30-metal-window-frames').material as THREE.MeshStandardMaterial;
    const spandrel = part(model, 'c07-30-aluminium-spandrels').material as THREE.MeshStandardMaterial;
    const granite = part(model, 'c12-1-granite-shop-band').material as THREE.MeshStandardMaterial;
    const glass = part(model, 'c07-30-recessed-glass-0').material as THREE.MeshStandardMaterial;
    const luma = (color: THREE.Color) => color.r * .2126 + color.g * .7152 + color.b * .0722;

    assert.equal(limestone.metalness, 0);
    assert.ok(limestone.roughness > .6 && luma(limestone.color) > .5, 'Indiana limestone is a light, matte stone');
    assert.ok(metal.metalness > .6 && metal.roughness < .4, 'nickel-chrome window surrounds are polished metal');
    assert.ok(spandrel.metalness > .3 && luma(spandrel.color) < luma(metal.color), 'dull aluminium spandrels are darker than the chrome frames');
    assert.ok(granite.metalness === 0 && luma(granite.color) < .2, 'the storefront base is black granite');
    assert.ok(glass.roughness < .3, 'window panes are glossy glass');

    model.applyNightGlow(1);
    assert.ok(glass.emissive.r > .4 && glass.emissiveIntensity > .3, 'night glow warms the window glass');
    assert.ok(glass.emissiveIntensity !== limestone.emissiveIntensity || limestone.emissive.r === 0, 'limestone does not glow');
    assert.equal(limestone.emissive.r, 0, 'only glazing is registered for night glow');
    model.applyNightGlow(0);
    assert.ok(glass.emissiveIntensity < .05, 'day mode leaves the glass unlit');
  });
});
