import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

const ID = 'st-basils';
const CARDINAL = [
  'c03-entry-jerusalem',
  'c03-cyprian-justinia',
  'c03-holy-trinity',
  'c03-nicholas',
] as const;
const DIAGONAL = [
  'c04-gregory',
  'c04-three-patriarchs',
  'c04-alexander',
  'c04-varlaam',
] as const;
const ALL = [...CARDINAL, ...DIAGONAL];
type Built = ReturnType<typeof buildArchitectureModel>;

function part(model: Built, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(`st-basils:${suffix}`);
  assert.ok(object instanceof THREE.Mesh, `st-basils:${suffix} 应为已合并的 mesh`);
  return object;
}

function boxOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function standard(mesh: THREE.Mesh) {
  return mesh.material as THREE.MeshStandardMaterial;
}

function luminance(mesh: THREE.Mesh) {
  const c = standard(mesh).color;
  return .2126 * c.r + .7152 * c.g + .0722 * c.b;
}

function sidesOf(id: string) {
  return id.startsWith('c03') ? 8 : 4;
}

function sideOf(model: Built, id: string) {
  const c = boxOf(part(model, `${id}-dome-body`)).getCenter(new THREE.Vector3());
  if (Math.abs(c.z) > Math.abs(c.x)) return c.z < 0 ? 'north' : 'south';
  return c.x < 0 ? 'west' : 'east';
}

test('九座原建教堂分两级：四座正向大塔明显高于并宽于四座斜向小塔，中央金顶另计', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    const big = CARDINAL.map((id) => boxOf(part(model, `${id}-dome-body`)).getSize(new THREE.Vector3()));
    const small = DIAGONAL.map((id) => boxOf(part(model, `${id}-dome-body`)).getSize(new THREE.Vector3()));
    const width = (s: THREE.Vector3) => Math.max(s.x, s.z);
    assert.ok(
      Math.min(...big.map((s) => s.y)) > Math.max(...small.map((s) => s.y)) * 1.15,
      '四座正向教堂的葱头顶应整体高于四座斜向小教堂',
    );
    assert.ok(
      Math.min(...big.map(width)) > Math.max(...small.map(width)) * 1.2,
      '四座正向教堂的葱头顶应整体宽于四座斜向小教堂',
    );
    let onionCount = 0;
    model.root.traverse((o) => {
      if (/-dome-body$/.test(o.name)) onionCount++;
    });
    assert.equal(onionCount, 8, '共八座彩釉洋葱顶，中央的金色洋葱顶不在此列');
    assert.ok(part(model, 'c02-gilded-main-crown'), '中央主塔仍应有自己的金洋葱顶');
  } finally {
    model.dispose();
  }
});

test('四正向洋葱顶按实景方位分色分纹：北蓝白竖棱、东绿金螺旋、南红白波纹、西红绿菱格', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    const expected: Record<string, { pattern: string; body: (c: THREE.Color) => boolean; accent: (c: THREE.Color) => boolean }> = {
      north: {
        pattern: 'fluted',
        body: (c) => c.b > c.r + .05,
        accent: (c) => Math.min(c.r, c.g, c.b) > .4,
      },
      east: {
        pattern: 'spiral',
        body: (c) => c.g > c.r && c.g > c.b,
        accent: (c) => c.r > .3 && c.g > .15 && c.b < .1,
      },
      south: {
        pattern: 'bands',
        body: (c) => c.r > c.g + .1,
        accent: (c) => Math.min(c.r, c.g, c.b) > .4,
      },
      west: {
        pattern: 'lozenge',
        body: (c) => c.g > c.r && c.g > c.b,
        accent: (c) => c.r > c.g * 2 && c.r > .15,
      },
    };
    const seen = new Set<string>();
    for (const id of CARDINAL) {
      const side = sideOf(model, id);
      seen.add(side);
      const rule = expected[side];
      const body = part(model, `${id}-dome-body`);
      const accent = part(model, `${id}-dome-pattern`);
      assert.equal(body.userData.pattern, rule.pattern, `${side}: ${id}`);
      assert.equal(accent.userData.pattern, rule.pattern, `${side}: ${id}`);
      assert.ok(rule.body(standard(body).color.clone()), `${side} dome body colour`);
      assert.ok(rule.accent(standard(accent).color.clone()), `${side} dome accent colour`);
    }
    assert.deepEqual([...seen].sort(), ['east', 'north', 'south', 'west']);
  } finally {
    model.dispose();
  }
});

test('中央帐篷六道 kokošnik 逐面中置：拱心落在八角平面各面上，不在八角棱角上', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    const kokoshniki = part(model, 'c02-tiered-tent-kokoshnik-rows');
    assert.equal(kokoshniki.userData.rowCount, 6);
    const pos = kokoshniki.geometry.getAttribute('position');
    const v = new THREE.Vector3();
    let sum = 0;
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(kokoshniki.matrixWorld);
      if (v.y < 3.5 || v.y > 5.25) continue;
      const theta = Math.atan2(v.x, v.z);
      sum += Math.cos(8 * theta);
      n++;
    }
    assert.ok(n > 4000);
    const mean = sum / n;
    assert.ok(mean > .3, `拱心方位均值 ${mean.toFixed(3)}：应贴面，不能落在 22.5° 的棱角上`);
  } finally {
    model.dispose();
  }
});

test('八座彩釉洋葱顶的鼓座下沿有金箔流苏环（每面三枚垂饰，八面/四面随体量）', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    for (const id of ALL) {
      const domeBase = boxOf(part(model, `${id}-dome-body`)).min.y;
      const collar = part(model, `${id}-gilded-dome-collar`);
      const box = boxOf(collar);
      assert.ok(standard(collar).metalness > .6, `${id}: collar must be gilded metal`);
      assert.ok(standard(collar).color.r > standard(collar).color.b, `${id}: gold read`);
      assert.equal(collar.userData.scallopCount, sidesOf(id) * 3, `${id}: scallop count`);
      assert.ok(box.max.y >= domeBase - .001 && box.max.y <= domeBase + .006,
        `${id}: gilded collar must reach into the onion-dome foot (${box.max.y.toFixed(4)} vs ${domeBase.toFixed(4)})`);
    }
  } finally {
    model.dispose();
  }
});

test('八座鼓座上部有一圈白色锯齿檐带，位于流苏环下方、鼓窗上方', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    for (const id of ALL) {
      const domeBase = boxOf(part(model, `${id}-dome-body`)).min.y;
      const collar = boxOf(part(model, `${id}-gilded-dome-collar`));
      const frieze = part(model, `${id}-drum-sawtooth-frieze`);
      const box = boxOf(frieze);
      assert.equal(frieze.userData.toothCount, sidesOf(id) * 3, `${id}: teeth`);
      assert.ok(luminance(frieze) > .55, `${id}: white paint`);
      assert.ok(standard(frieze).metalness < .2, `${id}: painted stone, not metal`);
      assert.ok(box.max.y < collar.min.y, `${id}: sawtooth hangs beneath collar`);
      assert.ok(box.min.y > domeBase - .3, `${id}: band sits on the upper drum`);
      const windows = part(model, `${id}-window-reveals`);
      assert.ok(box.min.y > boxOf(windows).max.y, `${id}: above the drum windows`);
    }
  } finally {
    model.dispose();
  }
});

test('四座正向大塔的鼓座顶圈有成对白石菱形瓷砖（每面两枚，共十六枚）', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    for (const id of CARDINAL) {
      const domeBase = boxOf(part(model, `${id}-dome-body`)).min.y;
      const tiles = part(model, `${id}-drum-diamond-tiles`);
      assert.equal(tiles.userData.tileCount, 16, `${id}: 2 per octagon face`);
      assert.ok(luminance(tiles) > .55, `${id}: white stone diamonds`);
      const box = boxOf(tiles);
      assert.ok(box.max.y < domeBase - .03 && box.min.y > domeBase - .2, `${id}: upper drum band`);
      assert.ok(tiles.geometry.getAttribute('position').count > 350, `${id}: sixteen facets`);
    }
  } finally {
    model.dispose();
  }
});

test('八座塔肩部有绿瓦三角山花与白石镶边（四正向每面一枚，四斜向沿四方基座）', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    for (const id of ALL) {
      const sides = sidesOf(id);
      const domeBase = boxOf(part(model, `${id}-dome-body`)).min.y;
      const bodyEnd = domeBase - .39;
      const gables = part(model, `${id}-shoulder-green-gables`);
      assert.equal(gables.userData.gableCount, sides, `${id}: gable count`);
      const c = standard(gables).color;
      assert.ok(c.g > c.r && c.g > c.b, `${id}: green glazed gable roofs`);
      const trim = part(model, `${id}-shoulder-gable-trim`);
      assert.ok(luminance(trim) > .6, `${id}: white gable border`);
      assert.ok(part(model, `${id}-shoulder-gable-bricks`), `${id}: brick pediments inside`);
      const top = boxOf(gables).max.y;
      assert.ok(top > bodyEnd - .06 && top < bodyEnd + .1, `${id}: gables cap the shoulder`);
    }
  } finally {
    model.dispose();
  }
});

test('八座塔肩部的大 kokošnik 拱心是象牙色底面加八角星花窗', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    for (const id of ALL) {
      const sides = sidesOf(id);
      const fields = part(model, `${id}-kokoshnik-rosette-fields`);
      const stars = part(model, `${id}-kokoshnik-rosette-stars`);
      assert.equal(fields.userData.rosetteCount, sides, `${id}: one field per face`);
      assert.equal(stars.userData.rosetteCount, sides, `${id}: one star per face`);
      assert.ok(luminance(fields) > .6, `${id}: ivory rosette ground`);
      assert.ok(luminance(stars) < .35, `${id}: dark star`);
      assert.equal(stars.userData.starPoints, 8, `${id}: eight-pointed star`);
      const base = boxOf(fields).min.y;
      const bodyEnd = boxOf(part(model, `${id}-dome-body`)).min.y - .39;
      assert.ok(base < bodyEnd && boxOf(fields).max.y > bodyEnd - .12, `${id}: in shoulder kokoshnik`);
    }
  } finally {
    model.dispose();
  }
});

test('中央帐篷八面各有三列镀金菱形饰钉，随六道退台逐层排布', () => {
  const model = buildArchitectureModel(ID);
  try {
    const studs = part(model, 'c02-tent-gilded-diamond-studs');
    assert.equal(studs.userData.studRows, 6);
    assert.ok(studs.userData.studCount >= 200, `studs ${studs.userData.studCount}`);
    assert.ok(standard(studs).metalness > .6, 'gold studs');
    assert.ok(standard(studs).color.r > standard(studs).color.b, 'gold hue');
    const box = boxOf(studs);
    assert.ok(box.min.y > 3.35 && box.max.y < 5.45, 'only on the tent body');
  } finally {
    model.dispose();
  }
});

test('中央帐篷顶部有八枚金色圆环，位于最上一道退台之上、金顶小拱廊之下', () => {
  const model = buildArchitectureModel(ID);
  try {
    const rings = part(model, 'c02-tent-gold-eye-rings');
    assert.equal(rings.userData.ringCount, 8);
    assert.ok(standard(rings).metalness > .6, 'gilded rings');
    const tiers = boxOf(part(model, 'c02-tiered-tent-cornices-and-pinnacles'));
    const crown = boxOf(part(model, 'c02-gilded-main-crown'));
    const box = boxOf(rings);
    assert.ok(box.min.y > tiers.max.y - .02, 'above the top tier');
    assert.ok(box.max.y < crown.min.y, 'below the gold crown');
  } finally {
    model.dispose();
  }
});

test('中央金顶下有白石小拱廊鼓颈，八个小拱顶托金洋葱顶', () => {
  const model = buildArchitectureModel(ID);
  try {
    const arcade = part(model, 'c02-crown-neck-arcade');
    assert.equal(arcade.userData.archCount, 8);
    assert.ok(luminance(arcade) > .6, 'white stone arcade');
    const crown = boxOf(part(model, 'c02-gilded-main-crown'));
    assert.ok(boxOf(arcade).max.y <= crown.min.y + .002, 'arcade meets the crown');
    assert.ok(part(model, 'c02-crown-neck-green-corners'), 'green spandrel lozenges');
  } finally {
    model.dispose();
  }
});

test('外廊檐下每开间有白石十字饰带，饰带在廊窗之上、绿屋顶之下', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    const frieze = part(model, 'c08-gallery-white-cross-frieze');
    assert.ok(frieze.userData.bayCount > 40, `bays ${frieze.userData.bayCount}`);
    assert.equal(frieze.userData.motifCount, frieze.userData.bayCount);
    assert.ok(luminance(frieze) > .6, 'white painted frieze');
    const box = boxOf(frieze);
    const glass = boxOf(part(model, 'c08-recessed-gallery-glass'));
    const roof = boxOf(part(model, 'c08-green-gallery-roof'));
    assert.ok(box.min.y > glass.max.y, 'frieze above the glazing');
    assert.ok(box.max.y < roof.min.y + .02, 'frieze below the gallery roof');
  } finally {
    model.dispose();
  }
});

test('东南钟楼八面开敞钟拱下设锻铁栏杆', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    const rails = part(model, 'c10-belfry-wrought-iron-rails');
    assert.equal(rails.userData.sideCount, 8);
    assert.ok(standard(rails).metalness > .35, 'wrought iron');
    assert.ok(luminance(rails) < .3, 'dark iron');
    const box = boxOf(rails);
    const arches = boxOf(part(model, 'c10-open-bell-arches'));
    assert.ok(box.min.y > arches.min.y && box.max.y < arches.max.y, 'rails inside open arches');
    assert.ok(box.min.y > 1.5 && box.max.y < 2.05, 'bell-floor height');
  } finally {
    model.dispose();
  }
});

test('钟楼绿洋葱顶下有金箔颈圈与八拱白色鼓颈', () => {
  const model = buildArchitectureModel(ID);
  try {
    const collar = part(model, 'c10-belfry-crown-collar');
    const arcade = part(model, 'c10-belfry-crown-arcade');
    assert.ok(standard(collar).metalness > .6, 'gilded collar');
    assert.equal(arcade.userData.archCount, 8);
    assert.ok(luminance(arcade) > .6, 'white arcade');
    const crownTop = boxOf(part(model, 'c10-belfry-tent-and-flashings')).max.y;
    assert.ok(boxOf(collar).max.y < crownTop, 'collar beneath the green onion');
    assert.ok(boxOf(arcade).max.y < boxOf(collar).min.y, 'arcade below the collar');
  } finally {
    model.dispose();
  }
});

test('三座门廊顶数：西侧两座各为双帐篷顶，北侧较小门廊为单帐篷顶', () => {
  const model = buildArchitectureModel(ID);
  try {
    const counts = [0, 1, 2].map((i) => part(model, `c09-porch-${i}-tent-roofs`).userData.tentCount);
    assert.deepEqual(counts, [2, 2, 1]);
    const west = [0, 1].map((i) => boxOf(part(model, `c09-porch-${i}-tent-roofs`)).getCenter(new THREE.Vector3()));
    assert.ok(west.every((c) => c.x < -1), 'the two double-tent stairs stand on the west side');
    const north = boxOf(part(model, 'c09-porch-2-tent-roofs')).getCenter(new THREE.Vector3());
    assert.ok(north.z < -1.5, 'the smaller single-tent porch is on the north');
    for (let i = 0; i < 3; i++) {
      assert.ok(luminance(part(model, `c09-porch-${i}-tent-roofs`)) < .55, 'green tent roofs');
    }
  } finally {
    model.dispose();
  }
});

test('八座围塔、圣巴西尔下堂与钟楼各有镀金十字：共十座独立十字，四权臂比例不同', () => {
  const model = buildArchitectureModel(ID);
  try {
    const crosses: THREE.Mesh[] = [];
    model.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name.endsWith('-cross')) crosses.push(o);
    });
    assert.equal(crosses.length, 10);
    for (const cross of crosses) {
      assert.ok(standard(cross).metalness > .6, `${cross.name}: gilded`);
      const size = boxOf(cross).getSize(new THREE.Vector3());
      assert.ok(size.y > size.x, `${cross.name}: upright cross`);
      assert.ok(size.y < .8, `${cross.name}: small relative to the tower`);
    }
  } finally {
    model.dispose();
  }
});

test('外廊由八根粗墩与上下两层拱廊组成：上层有盖、下层部分开敞', () => {
  const model = buildArchitectureModel(ID);
  try {
    const wall = part(model, 'c08-two-tier-gallery-wall-and-piers');
    assert.equal(wall.userData.pierCount, 8, '馆方：外廊八根粗柱');
    const bounds = boxOf(wall);
    const roof = boxOf(part(model, 'c08-green-gallery-roof'));
    assert.ok(bounds.max.y <= roof.min.y + .02, 'gallery wall carries the green roof');
    const glass = part(model, 'c08-recessed-gallery-glass');
    assert.ok(glass.geometry.getAttribute('position').count > 3000, 'upper tier keeps its covered glazing');
  } finally {
    model.dispose();
  }
});

test('两座晚增下教堂贴在高台东北与东南低处，低于原建围塔，1588 圣巴西尔堂自带小洋葱顶', () => {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateWorldMatrix(true, true);
    const basil = boxOf(part(model, 'c06-basil-1588-separate-low-masonry'));
    const john = boxOf(part(model, 'c07-john-1672-separate-low-masonry'));
    const basilCenter = basil.getCenter(new THREE.Vector3());
    const johnCenter = john.getCenter(new THREE.Vector3());
    assert.ok(basilCenter.x > 1.4 && basilCenter.z < -1.1, 'St Basil 1588 on the north-east');
    assert.ok(johnCenter.x > 1.4 && johnCenter.z > .3, 'St John 1672 on the south-east');
    assert.ok(part(model, 'c06-basil-1588-dome'), 'St Basil has its own small onion dome');
    assert.ok(part(model, 'c07-john-1672-low-roof'), 'St John has a plain low roof');
    const lowestOriginal = Math.min(...ALL.map((id) => boxOf(part(model, `${id}-masonry`)).min.y));
    assert.ok(basil.min.y < lowestOriginal && john.min.y < lowestOriginal, 'both low churches enter at podium height');
    assert.ok(basil.max.y < 2 && john.max.y < 2, 'later low churches remain below the original towers');
  } finally {
    model.dispose();
  }
});
