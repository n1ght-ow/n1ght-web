import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import { LANDMARKS } from '../../data/landmarks';

// 现实参照（均为实景照片，放在本轮 local 目录）：
// - refs/holdout-southwest.jpg、refs/sw-view-2024.jpg（西南草坪）
// - refs/front-close-2024.jpg、refs/porch-close-2024.jpg（南中轴近景）
// - refs/eave-close-2022.jpg（主檐/瓦当/斗拱/格栅窗近照）
// - refs/lawn-wide-2022.jpg（远距单帧，用于总比例）
const PREFIX = 'cheong-wa-dae:';

function withModel(run: (root: THREE.Object3D) => void) {
  const model = buildArchitectureModel('cheong-wa-dae');
  try {
    model.root.updateMatrixWorld(true);
    run(model.root);
  } finally {
    model.dispose();
  }
}

function named(root: THREE.Object3D, name: string): THREE.Mesh {
  const object = root.getObjectByName(PREFIX + name);
  assert.ok(object, `missing part ${name}`);
  return object as THREE.Mesh;
}

function boxOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function material(mesh: THREE.Mesh) {
  return mesh.material as THREE.MeshStandardMaterial;
}

function hsl(mesh: THREE.Mesh) {
  const out = { h: 0, s: 0, l: 0 };
  material(mesh).color.getHSL(out, THREE.SRGBColorSpace);
  return out;
}

test('四座八作顶：主馆白灰山墙，两翼与门廊砖红菱格山墙 + 八角徽章', () => {
  withModel((root) => {
    const shells = root.children.filter((o): o is THREE.Mesh =>
      (o as THREE.Mesh).isMesh === true && o.name.endsWith('glazed-shell-and-tiles'));
    assert.equal(shells.length, 6, 'main, porch and two wings plus two low connector roofs');
    for (const name of ['c03-main-roof', 'c04-porch-roof', 'c06-sejong-wing-roof', 'c06-chungmu-wing-roof']) {
      assert.ok(shells.some((m) => m.name === PREFIX + name + '-glazed-shell-and-tiles'), name);
    }
    const mainGable = named(root, 'c03-main-roof-gables');
    assert.equal(material(mainGable).userData.pbrSurface, 'plaster', 'main gable is pale lime plaster');
    assert.equal(root.getObjectByName(PREFIX + 'c03-main-roof-gable-pattern-and-medallion-rings'), undefined,
      'main gable carries no brick diamond bond');
    for (const wing of ['sejong', 'chungmu']) {
      const gable = named(root, `c06-${wing}-wing-roof-gables`);
      const c = hsl(gable);
      assert.ok(c.h < 0.12, `${wing} gable hue ${c.h}`);
      assert.ok(c.s > 0.35, `${wing} gable is brick red`);
      assert.ok(c.l < 0.45, `${wing} gable lightness ${c.l}`);
      const pattern = named(root, `c06-${wing}-wing-roof-gable-pattern-and-medallion-rings`);
      assert.ok(pattern.geometry.attributes.position.count > 600, `${wing} diamond bond + medallion rings`);
      const ornaments = named(root, `c06-${wing}-wing-roof-ridge-and-corner-ornaments`);
      assert.equal(ornaments.userData.gableMedallionCount, 2, 'front and back roundels');
    }
    const porchGable = named(root, 'c04-porch-roof-gables');
    assert.ok(hsl(porchGable).s > 0.35, 'porch gable shares the brick-red treatment');
    assert.equal(named(root, 'c04-porch-roof-ridge-and-corner-ornaments').userData.gableMedallionCount, 2);
  });
});

test('白色脊身 + 深青釉脊帽、脊兽、檐角龙首与戗脊小兽', () => {
  withModel((root) => {
    for (const roof of ['c03-main-roof', 'c04-porch-roof', 'c06-sejong-wing-roof', 'c06-chungmu-wing-roof']) {
      const crest = named(root, roof + '-crest-and-ridge-endcaps');
      const c = hsl(crest);
      assert.ok(c.l > 0.65, `${roof} lime crest lightness ${c.l}`);
      assert.ok(c.s < 0.3, `${roof} lime crest saturation ${c.s}`);
      assert.ok(material(crest).roughness > 0.8, `${roof} lime plaster is matte`);
      assert.equal(material(crest).userData.pbrSurface, 'plaster');
      const ornament = named(root, roof + '-ridge-and-corner-ornaments');
      assert.ok(hsl(ornament).s > 0.25 && hsl(ornament).l < 0.35, `${roof} ornaments are dark teal glaze`);
      assert.equal(ornament.userData.ridgeEndFinialCount, 2);
      assert.equal(ornament.userData.cornerDragonHeadCount, 4);
      assert.ok(boxOf(ornament).max.y > boxOf(crest).max.y, `${roof} finials rise above the ridge`);
    }
    const caps = named(root, 'c03-main-roof-ridge-tile-caps-and-hip-beasts');
    assert.equal(caps.userData.hipBeastCount, 24);
    assert.ok(boxOf(caps).max.y > boxOf(named(root, 'c03-main-roof-crest-and-ridge-endcaps')).max.y,
      'glazed ridge cap sits on top of the lime ridge body');
    const mainShell = hsl(named(root, 'c03-main-roof-glazed-shell-and-tiles'));
    assert.ok(mainShell.s > 0.25 && mainShell.l < 0.35, 'roof field is deep blue-green glazed tile');
    assert.ok(material(named(root, 'c03-main-roof-glazed-shell-and-tiles')).roughness < 0.5);
  });
});

test('主檐圆瓦当四边连续、凸出檐板；方/圆椽头与檐底望板封闭', () => {
  withModel((root) => {
    for (const roof of ['c03-main-roof', 'c04-porch-roof', 'c06-sejong-wing-roof', 'c06-chungmu-wing-roof']) {
      const shell = named(root, roof + '-glazed-shell-and-tiles');
      const ends = named(root, roof + '-eave-tile-ends');
      const endBox = boxOf(ends);
      const shellBox = boxOf(shell);
      assert.equal(material(ends).color.getHexString(), material(shell).color.getHexString());
      assert.ok(endBox.max.z > shellBox.max.z, `${roof}: round tile ends sit proud of the eave`);
      assert.ok(endBox.max.x > shellBox.max.x && endBox.min.x < shellBox.min.x, `${roof}: side eaves have tile ends`);
      assert.ok(ends.userData.eaveTileEndCount as number > 150, `${roof}: tile-end count`);
      const discs = named(root, roof + '-rafter-end-discs');
      const squares = named(root, roof + '-square-rafter-ends');
      assert.ok(boxOf(discs).getSize(new THREE.Vector3()).x > 0.8);
      assert.ok(boxOf(squares).min.y < boxOf(discs).max.y);
      const soffit = named(root, roof + '-soffit-and-ridge-bedding');
      assert.ok(boxOf(soffit).min.y < boxOf(discs).max.y, `${roof}: soffit closes the eave underside`);
      assert.equal(material(soffit).userData.pbrSurface, 'plaster');
    }
    assert.ok(named(root, 'c03-main-roof-eave-tile-ends').userData.eaveTileEndCount as number > 400,
      'main eave has four dense runs of round tile ends');
  });
});

test('主馆与两翼檐下为素面浅灰石斗拱；门廊斗拱与梁枋施丹青彩画', () => {
  withModel((root) => {
    const bracket = named(root, 'c08-main-eave-layered-brackets-and-rafter-heads');
    const pale = hsl(bracket);
    assert.ok(pale.l > 0.5, `bracket lightness ${pale.l}`);
    assert.ok(pale.s < 0.25, 'main brackets stay neutral pale granite');
    assert.ok(material(bracket).roughness > 0.7);
    const shellBox = boxOf(named(root, 'c03-main-roof-glazed-shell-and-tiles'));
    const bb = boxOf(bracket);
    assert.ok(bb.min.x < shellBox.min.x + 0.4 && bb.max.x > shellBox.max.x - 0.4, 'brackets on east/west sides');
    assert.ok(bb.min.z < shellBox.min.z + 0.4 && bb.max.z > shellBox.max.z - 0.4, 'brackets on front/back eaves');
    const porchBracket = named(root, 'c08-porch-eave-layered-brackets-and-rafter-heads');
    const paint = hsl(porchBracket);
    assert.ok(paint.s > 0.35 && paint.h > 0.35 && paint.h < 0.6, 'porch brackets are painted green dancheong');
    const beams = named(root, 'c08-porch-painted-beams');
    assert.ok(hsl(beams).s > 0.35, 'porch beams are painted');
    assert.ok(hsl(named(root, 'c08-porch-frieze-borders')).s > 0.3, 'frieze borders are green');
    assert.ok(material(named(root, 'c08-porch-frieze-lozenges')).color.b >
      material(named(root, 'c08-porch-frieze-lozenges')).color.r, 'lozenges are blue');
    const plaque = hsl(named(root, 'c08-porch-signboard-plaque'));
    assert.ok(plaque.l > 0.65, 'nameboard field is white');
    assert.ok(material(named(root, 'c08-porch-signboard-glyphs')).color.r < 0.3, 'dark glyphs on the white plaque');
  });
});

test('主馆上下两层：上层高格栅窗 + 石横披，下层退入方柱廊，层间带石栏长阳台', () => {
  withModel((root) => {
    const panes = named(root, 'c09-main-window-panes');
    assert.equal(panes.userData.storeys, 2);
    assert.equal(panes.userData.frontBayCount, 10);
    assert.equal(panes.userData.rearBayCount, 8);
    const lattice = named(root, 'c09-main-window-diamond-lattices');
    assert.ok(lattice.userData.latticeBarCount as number > 500, `lattice bars ${lattice.userData.latticeBarCount}`);
    assert.equal(lattice.userData.latticeFamily, 'diamond');
    assert.equal(lattice.userData.coversUpperStorey, true);
    assert.equal(lattice.userData.coversLowerStorey, false, 'lower loggia uses clear dark glazing');
    assert.equal(material(lattice).color.getHexString(),
      material(named(root, 'c09-main-window-bronze-frames')).color.getHexString(),
      'lattice shares the bronze frame finish');
    assert.ok(hsl(panes).l < 0.12, 'window glass is dark, not reflective white');
    const balcony = named(root, 'c02-upper-balcony-balustrade');
    assert.ok(boxOf(balcony).min.y > 0.8 && boxOf(balcony).max.y > 1.0, 'balcony rail sits between storeys');
    assert.ok(boxOf(balcony).getSize(new THREE.Vector3()).x > 5.0, 'long front balcony rail');
    const slab = named(root, 'c02-upper-balcony-slab');
    assert.ok(boxOf(slab).max.y < boxOf(balcony).min.y + 0.01, 'balustrade stands on the balcony slab');
    const piers = named(root, 'c02-lower-loggia-piers');
    assert.ok(boxOf(piers).max.z > 1.6, 'lower piers stand proud of the recessed glazing');
    const wall = named(root, 'c02-main-hall-walls-and-plinth');
    assert.ok(boxOf(wall).max.z < boxOf(piers).max.z, 'glass walls sit behind the loggia piers');
  });
});

test('退深成立：上层窗、下层柱廊与两翼窗的射线都先命中退入的玻璃/格栅', () => {
  withModel((root) => {
    const hits = (x: number, y: number, z = 6) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, -1));
      return ray.intersectObject(root, true).filter((h) => (h.object as THREE.Mesh).isMesh)[0];
    };
    const bayPitch = 4.84 / 10;
    const bayX = -2.42 + bayPitch * 1.5;
    const upper = hits(bayX, 1.075);
    assert.ok(upper, 'upper window hit');
    assert.match(upper.object.name, /c09-main-window-(diamond-lattices|bronze-frames|panes)/,
      `upper bay is recessed glazing, got ${upper.object.name}`);
    assert.ok(upper.point.z < 1.395, `upper glazing recessed behind wall face: ${upper.point.z.toFixed(3)}`);
    const lower = hits(bayX, 0.66);
    assert.ok(lower, 'lower loggia hit');
    assert.match(lower.object.name, /c09-main-window-(bronze-frames|panes|diamond-lattices)/,
      `lower loggia bay is recessed glazing, got ${lower.object.name}`);
    assert.ok(lower.point.z < 1.30, `lower glazing recessed behind loggia piers: ${lower.point.z.toFixed(3)}`);
    const wingX = -4.82 - 1.09 + (0.5 / 4) * 2.18 - 0.15;
    const wingHit = hits(wingX, 0.74);
    assert.ok(wingHit, 'wing window hit');
    assert.match(wingHit.object.name, /c06-sejong-wing-window-(diamond-lattices|bronze-frames|panes)/,
      `wing bay is recessed glazing, got ${wingHit.object.name}`);
    assert.ok(wingHit.point.z < 2.09, `wing glazing recessed behind the pier face: ${wingHit.point.z.toFixed(3)}`);
  });
});

test('石阶顶部一对坐狮、台阶外侧一对莲瓣望柱，均落在相应台面', () => {
  withModel((root) => {
    const lions = named(root, 'c01-stair-guardian-lions');
    assert.equal(lions.userData.guardianCount, 2);
    const centers = lions.userData.guardianCenters as number[][];
    assert.equal(centers.length, 2);
    assert.ok(Math.abs(centers[0][0] + centers[1][0]) < 1e-6);
    assert.ok(Math.abs(boxOf(lions).min.y - 0.68) < 0.005, 'lions rest on the porch top landing');
    assert.ok(boxOf(lions).max.y - boxOf(lions).min.y > 0.15, 'seated silhouettes read from the front');
    const pillars = named(root, 'c01-stair-flanking-lotus-pillars');
    assert.equal(pillars.userData.pillarCount, 2);
    const pc = pillars.userData.pillarCenters as number[][];
    assert.ok(Math.abs(pc[0][0]) > 1.5, 'pillars flank outside the stair');
    assert.ok(Math.abs(pc[0][0] + pc[1][0]) < 1e-6);
    assert.ok(Math.abs(boxOf(pillars).min.y - 0.42) < 0.005, 'pillars stand on the forecourt');
    assert.ok(boxOf(pillars).max.y < boxOf(named(root, 'c04-porch-roof-glazed-shell-and-tiles')).min.y);
  });
});

test('全馆瓦片约数只作全馆四座屋顶合计，不分摊到主屋顶', () => {
  const cwd = LANDMARKS.find((landmark) => landmark.id === 'cheong-wa-dae');
  assert.ok(cwd);
  const roof = cwd.hotspots.find((hotspot) => hotspot.id === 'cwd-roof');
  assert.ok(roof);
  const text = [
    cwd.tagline, cwd.overview, roof.label, roof.detail,
    ...cwd.specs.map((spec) => `${spec.label}: ${spec.value}`),
  ].join(' | ');
  assert.ok(text.includes('全馆'), 'the count is attributed to all roofs');
  assert.ok(text.includes('分摊未载'), 'the missing per-roof split is stated');
  assert.match(text, /15\s*万|十五万|150,000/, 'the ~150,000 total remains present');
  assert.ok(!roof.label.includes('十五万片') && !roof.label.includes('15 万'),
    'the main-roof hotspot must not carry the total');
  assert.ok(!/主(馆)?屋顶[^。；|]{0,20}(十五万|15\s*万|150,000)/.test(text),
    'no per-roof attribution');
  for (const hotspot of cwd.hotspots) {
    assert.ok(hotspot.markerPos.every(Number.isFinite));
  }
  const portico = cwd.hotspots.find((h) => h.id === 'cwd-portico');
  assert.ok(portico);
  const porticoText = `${portico.partName} ${portico.detail}`;
  assert.ok(porticoText.includes('六根') || porticoText.includes('六柱'), 'copy reflects the six-column porch');
  assert.ok(!porticoText.includes('四根'), 'stale four-column copy is gone');
});

test('仅门廊施丹青：主馆与两翼檐下斗拱、镶边均为素面浅灰花岗岩', () => {
  withModel((root) => {
    for (const name of ['c08-main-eave-carved-highlights', 'c06-sejong-wing-eave-carved-highlights',
      'c06-chungmu-wing-eave-carved-highlights']) {
      const m = material(named(root, name));
      assert.ok(m.color.r >= m.color.g && m.color.g >= m.color.b, `${name}: neutral stone`);
      assert.ok(m.color.g - m.color.b < 0.08, `${name}: no green paint`);
    }
    assert.equal(root.getObjectByName(PREFIX + 'c08-main-eave-painted-edges'), undefined);
    assert.equal(root.getObjectByName(PREFIX + 'c06-sejong-wing-eave-painted-edges'), undefined);
    const porchAccent = material(named(root, 'c08-porch-painted-beams'));
    assert.ok(porchAccent.color.g > porchAccent.color.r + 0.1, 'porch keeps its green dancheong');
  });
});

test('门廊六根圆柱为光滑高分段圆柱；望柱低于柱顶，石狮有头/耳/爪/尾分件', () => {
  withModel((root) => {
    const columns = named(root, 'c04-six-round-porch-columns');
    assert.ok(columns.userData.shaftSegments as number >= 40, 'column shafts use high radial segments');
    const columnTop = boxOf(columns).max.y;
    const pillars = named(root, 'c01-stair-flanking-lotus-pillars');
    assert.ok(boxOf(pillars).max.y < columnTop - 0.05,
      `lotus pillars ${boxOf(pillars).max.y.toFixed(3)} stay below the porch column tops ${columnTop.toFixed(3)}`);
    assert.ok(boxOf(pillars).max.y < 0.9, 'pillars are modest stair newels, not portico posts');
    const lions = named(root, 'c01-stair-guardian-lions');
    assert.ok(lions.userData.lionPartCount as number >= 22, 'lion has plinth/body/legs/mane/head/tail parts');
    const lb = boxOf(lions);
    assert.ok(lb.max.y - lb.min.y > 0.22 && lb.max.y - lb.min.y < 0.34, 'seated lion height');
    assert.ok(Math.abs(lb.min.y - 0.68) < 0.005, 'lions rest on the landing');
  });
});
