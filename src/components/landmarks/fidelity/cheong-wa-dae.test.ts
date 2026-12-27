import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import { LANDMARKS } from '../../../data/landmarks';

// 现实参照（均为实景照片）：
// - research/cheong-wa-dae/references/holdout-cheong-wa-dae.jpg（2024-07-20，南偏西草坪）
// - cheong-wa-dae/references/south-2024.jpg（2024-06-20，正面）
// - cheong-wa-dae/references/porch-2024.jpg（2024-07-20，门廊檐底近照）
// - local/fidelity-20261218/cheong-wa-dae/refs-extra/（2024-07-20 / 政府开放日，CC0/CC BY）
// 本文件只测青瓦台本馆独有的现实细节；不替代原有 cheongWaDae.test.ts。
const PREFIX = 'cheong-wa-dae:';

function withModel(run: (root: THREE.Object3D) => void) {
  const model = buildArchitectureModel('cheong-wa-dae');
  try {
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
  material(mesh).color.getHSL(out);
  return out;
}

const CREST_NAMES = [
  'c03-main-roof-crest-and-ridge-endcaps',
  'c04-porch-roof-crest-and-ridge-endcaps',
  'c06-sejong-wing-roof-crest-and-ridge-endcaps',
  'c06-chungmu-wing-roof-crest-and-ridge-endcaps',
];

test('主馆只覆一座完整八作顶：四片屋面壳恰为主馆、门廊与两翼，无腰部裙檐', () => {
  withModel((root) => {
    const shells = root.children.filter(
      (o): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true && o.name.endsWith('glazed-shell-and-tiles'),
    );
    assert.equal(shells.length, 4);
    assert.deepEqual(
      shells.map((o) => o.name.replace(PREFIX, '')).sort(),
      [
        'c03-main-roof-glazed-shell-and-tiles',
        'c04-porch-roof-glazed-shell-and-tiles',
        'c06-chungmu-wing-roof-glazed-shell-and-tiles',
        'c06-sejong-wing-roof-glazed-shell-and-tiles',
      ].sort(),
    );
    const mainShell = named(root, 'c03-main-roof-glazed-shell-and-tiles');
    const mainBody = named(root, 'c02-two-storey-hall-and-wall-reveals');
    assert.ok(boxOf(mainShell).min.y >= boxOf(mainBody).max.y - 0.02);
    assert.ok(boxOf(mainShell).getSize(new THREE.Vector3()).x > boxOf(mainBody).getSize(new THREE.Vector3()).x + 0.75);
  });
});

test('主屋顶四角起翘：檐角顶点明显高于檐口中段', () => {
  withModel((root) => {
    const shell = named(root, 'c03-main-roof-glazed-shell-and-tiles');
    const position = shell.geometry.attributes.position;
    const box = boxOf(shell);
    let middleTop = -Infinity;
    let cornerBottom = Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      if (z < box.max.z - 0.12) continue;
      if (Math.abs(x) < 0.18) middleTop = Math.max(middleTop, y);
      if (Math.abs(x) > 2.3 && Math.abs(x) < 2.6) cornerBottom = Math.min(cornerBottom, y);
    }
    assert.ok(Number.isFinite(middleTop) && Number.isFinite(cornerBottom));
    assert.ok(cornerBottom - middleTop > 0.05, 'the swept eave corners must read higher than the straight middle');
  });
});

test('正脊、垂脊与山墙压边为白色石灰（양성），不再是青釉瓦脊', () => {
  withModel((root) => {
    for (const name of CREST_NAMES) {
      const crest = named(root, name);
      const color = hsl(crest);
      assert.ok(color.l > 0.65, `${name} lightness ${color.l}`);
      assert.ok(color.s < 0.35, `${name} saturation ${color.s}`);
      assert.ok(material(crest).roughness > 0.8, 'lime plaster is matte, not glazed');
    }
    const shell = named(root, 'c03-main-roof-glazed-shell-and-tiles');
    const shellMaterial = material(shell);
    assert.ok(shellMaterial.color.b > shellMaterial.color.r, 'the roof field is still blue-glazed tile');
    assert.ok(shellMaterial.roughness < 0.5);
  });
});

test('白色正脊带横贯屋面上部，长度接近屋身开间且高于两翼脊线', () => {
  withModel((root) => {
    const crest = named(root, 'c03-main-roof-crest-and-ridge-endcaps');
    const position = crest.geometry.attributes.position;
    const box = boxOf(crest);
    const xs: number[] = [];
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > box.max.y - 0.07) xs.push(position.getX(i));
    }
    assert.ok(xs.length > 50);
    const span = Math.max(...xs) - Math.min(...xs);
    assert.ok(span > 3.1, `white ridge band span ${span}`);
    assert.ok(span < box.getSize(new THREE.Vector3()).x, 'ridge stops inside the wide eave silhouette');
    for (const wing of ['c06-sejong-wing-roof-crest-and-ridge-endcaps', 'c06-chungmu-wing-roof-crest-and-ridge-endcaps']) {
      assert.ok(box.max.y > boxOf(named(root, wing)).max.y);
    }
  });
});

test('主檐檐口排列连续青釉圆瓦当，凸出于白色檐板之外', () => {
  withModel((root) => {
    const ends = named(root, 'c03-main-roof-eave-tile-ends');
    const shell = named(root, 'c03-main-roof-glazed-shell-and-tiles');
    const count = ends.userData.eaveTileEndCount as number;
    assert.ok(count > 200, `eave tile end count ${count}`);
    assert.equal(material(ends).color.getHexString(), material(shell).color.getHexString());
    assert.ok(boxOf(ends).max.z > boxOf(shell).max.z, 'round tile ends sit proud of the eave');
    assert.ok(boxOf(ends).max.y < boxOf(shell).max.y, 'tile ends belong to the eave, not the ridge');
  });
});

test('主檐斗拱以浅色花岗岩为主，仅以绿蓝丹青勾边', () => {
  withModel((root) => {
    const brackets = named(root, 'c08-main-eave-layered-brackets-and-rafter-heads');
    const pigment = named(root, 'c08-main-eave-pigment-bands');
    const edges = named(root, 'c08-main-eave-painted-edges');
    const pale = hsl(brackets);
    assert.ok(pale.l > 0.6, `bracket lightness ${pale.l}`);
    assert.ok(pale.s < 0.35);
    assert.ok(material(brackets).roughness > 0.7);
    assert.ok(material(pigment).color.b > material(pigment).color.r);
    assert.ok(material(edges).color.g > material(edges).color.r);
    assert.ok(brackets.geometry.attributes.position.count > 1000);
    assert.ok(pigment.geometry.attributes.position.count > 1000);
    assert.ok(edges.geometry.attributes.position.count > 1000);
  });
});

test('上下两层窗均为暗铜菱形格栅并带横披', () => {
  withModel((root) => {
    const lattice = named(root, 'c09-window-diamond-lattices');
    const panes = named(root, 'c09-hall-recessed-panes');
    const mullions = named(root, 'c09-hall-bronze-mullions');
    assert.equal(lattice.userData.latticeBarCount, 1080);
    assert.equal(lattice.userData.latticeFamily, 'diamond');
    assert.equal(lattice.userData.coversUpperStorey, true);
    assert.equal(lattice.userData.coversLowerStorey, true);
    assert.equal(lattice.userData.storeysCovered, 2);
    assert.equal(
      material(lattice).color.getHexString(),
      material(mullions).color.getHexString(),
      'the lattice is bronze like the window frames',
    );
    const latticeBox = boxOf(lattice);
    assert.ok(latticeBox.min.y > 0.23 && latticeBox.min.y < 0.25, `lower lattice bottom ${latticeBox.min.y}`);
    assert.ok(latticeBox.max.y > 0.99 && latticeBox.max.y < 1.02, `upper lattice top ${latticeBox.max.y}`);
    assert.ok(latticeBox.max.z > boxOf(panes).max.z, 'lattice sits in front of the glass');
    const latticePositions = lattice.geometry.attributes.position;
    let lowerLatticeVertices = 0;
    for (let i = 0; i < latticePositions.count; i++) {
      if (latticePositions.getY(i) < 0.55) lowerLatticeVertices++;
    }
    assert.equal(lowerLatticeVertices, 8640, 'the lower storey has its own lattice geometry');
    const positions = panes.geometry.attributes.position;
    let lowRow = 0;
    let highRow = 0;
    let inGap = 0;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i);
      if (y < 0.55) lowRow++;
      else if (y > 0.66) highRow++;
      else inGap++;
    }
    assert.ok(lowRow > 100 && highRow > 100);
    assert.equal(inGap, 0, 'a clear unglazed spandrel separates the two storeys');
  });
});

test('入口为四根独立圆柱、三开间，独立绿瓦顶低于主檐', () => {
  withModel((root) => {
    const columns = named(root, 'c04-four-round-porch-columns');
    assert.equal(columns.userData.columnCount, 4);
    assert.equal(columns.userData.bayCount, 3);
    const centers = columns.userData.columnCentersX as number[];
    assert.equal(centers.length, 4);
    assert.deepEqual(centers, [...centers].sort((a, b) => a - b));
    assert.ok(Math.abs(centers[0] + centers[3]) < 1e-6);
    assert.ok(Math.abs(centers[1] + centers[2]) < 1e-6);
    const gaps = centers.slice(1).map((x, i) => +(x - centers[i]).toFixed(3));
    assert.deepEqual(gaps, [0.5, 0.58, 0.5], 'a wide centre bay flanked by two tighter side bays');
    assert.ok(boxOf(columns).getSize(new THREE.Vector3()).z < 0.25, 'circular shafts read as narrow depth');
    assert.ok(
      boxOf(named(root, 'c04-porch-roof-crest-and-ridge-endcaps')).max.y <
        boxOf(named(root, 'c03-main-roof-glazed-shell-and-tiles')).min.y,
    );
  });
});

test('门廊梁枋有深绿底金框匾额、三开间丹青彩板与菱形纹样', () => {
  withModel((root) => {
    const plaque = named(root, 'c08-porch-signboard-plaque');
    const frame = named(root, 'c08-porch-signboard-gold-frame');
    const panels = named(root, 'c08-porch-frieze-painted-panels');
    const lozenges = named(root, 'c08-porch-frieze-lozenges');
    const plaqueColor = material(plaque).color;
    assert.ok(plaqueColor.b > plaqueColor.r, 'the nameboard field is dark blue-green');
    assert.ok(material(frame).color.r > material(frame).color.b, 'gold border has warm dominant red');
    assert.ok(boxOf(plaque).max.x < 0.3, 'nameboard is centred in the middle bay');
    assert.ok(boxOf(plaque).min.y > 0.616, 'signboard sits above the column capitals');
    assert.ok(boxOf(panels).getSize(new THREE.Vector3()).x > 1.3, 'painted panels cover the three bays');
    assert.equal(lozenges.userData.lozengeCount, 12);
    assert.ok(material(lozenges).color.b > material(lozenges).color.r);
  });
});

test('两翼合阁山墙为砖红底、白压边与圆形宝珠饰，翼脊沿进深方向', () => {
  withModel((root) => {
    for (const wing of ['sejong', 'chungmu']) {
      const gable = named(root, `c06-${wing}-wing-roof-gables`);
      const color = hsl(gable);
      assert.ok(color.h < 0.12, `gable hue ${color.h}`);
      assert.ok(color.s > 0.35, 'brick-red gable field is saturated');
      assert.ok(color.l < 0.2);
      const ornaments = named(root, `c06-${wing}-wing-roof-ridge-and-corner-ornaments`);
      assert.equal(ornaments.userData.gableMedallionCount, 2, 'front and back roundels');
      const shell = boxOf(named(root, `c06-${wing}-wing-roof-glazed-shell-and-tiles`)).getSize(new THREE.Vector3());
      assert.ok(shell.z > shell.x * 1.2, 'gable faces south while the wing ridge runs north-south');
    }
  });
});

test('两翼东西对称且低于主檐，三段横向轮廓清晰', () => {
  withModel((root) => {
    const mainShell = named(root, 'c03-main-roof-glazed-shell-and-tiles');
    const west = named(root, 'c06-sejong-wing-roof-crest-and-ridge-endcaps');
    const east = named(root, 'c06-chungmu-wing-roof-crest-and-ridge-endcaps');
    assert.ok(boxOf(west).max.y < boxOf(mainShell).min.y);
    assert.ok(boxOf(east).max.y < boxOf(mainShell).min.y);
    const wb = boxOf(west);
    const eb = boxOf(east);
    const wc = wb.getCenter(new THREE.Vector3());
    const ec = eb.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(wc.x + ec.x) < 0.02, 'wings mirror about the main axis');
    assert.ok(Math.abs(wb.getSize(new THREE.Vector3()).y - eb.getSize(new THREE.Vector3()).y) < 0.01);
    assert.ok(wb.min.x < -4.5 && eb.max.x > 4.5);
    const mainCenter = boxOf(mainShell).getCenter(new THREE.Vector3());
    assert.ok(Math.abs(mainCenter.x) < 0.01);
  });
});

test('主入口台阶顶端置一对坐姿石雕守护兽，落于最高一级平台', () => {
  withModel((root) => {
    const guardians = named(root, 'c01-stair-guardian-lions');
    assert.equal(guardians.userData.guardianCount, 2);
    const centers = guardians.userData.guardianCenters as number[][];
    assert.equal(centers.length, 2);
    assert.ok(Math.abs(centers[0][0] + centers[1][0]) < 1e-6);
    assert.ok(Math.abs(centers[0][1] - centers[1][1]) < 1e-6);
    assert.ok(Math.abs(boxOf(guardians).min.y - 0.17) < 0.002, 'statues rest on the landing top');
    assert.ok(boxOf(guardians).max.y - 0.17 > 0.12, 'a visible seated silhouette');
    const position = guardians.geometry.attributes.position;
    let left = 0;
    let right = 0;
    for (let i = 0; i < position.count; i++) {
      if (position.getX(i) < -0.2) left++;
      if (position.getX(i) > 0.2) right++;
    }
    assert.ok(left > 0 && right > 0);
  });
});

test('台阶外侧有一对带莲瓣宝顶的石雕望柱，低于门廊檐口', () => {
  withModel((root) => {
    const pillars = named(root, 'c01-stair-flanking-stone-pillars');
    assert.equal(pillars.userData.pillarCount, 2);
    const centers = pillars.userData.pillarCenters as number[][];
    assert.ok(Math.abs(centers[0][0]) > 1.17, 'outside the stair into the lawn');
    assert.ok(Math.abs(centers[0][0] + centers[1][0]) < 1e-6);
    const box = boxOf(pillars);
    assert.ok(box.min.y < 0.06, 'the pedestal stands on the lawn level');
    assert.ok(box.max.y < boxOf(named(root, 'c04-porch-roof-glazed-shell-and-tiles')).min.y);
    assert.ok(box.max.y > 0.6, 'pillars rise to the frieze zone');
    assert.ok(box.getSize(new THREE.Vector3()).y > 0.5);
  });
});

test('主脊两端设深青釉脊兽（취두），四角设龙首（토수）并高于白脊', () => {
  withModel((root) => {
    const ornaments = named(root, 'c03-main-roof-ridge-and-corner-ornaments');
    assert.equal(ornaments.userData.ridgeEndFinialCount, 2);
    assert.equal(ornaments.userData.cornerDragonHeadCount, 4);
    const color = hsl(ornaments);
    assert.ok(color.s > 0.3 && color.l < 0.5, 'the ceramic ornaments are dark teal glaze');
    assert.ok(boxOf(ornaments).max.y > boxOf(named(root, 'c03-main-roof-crest-and-ridge-endcaps')).max.y);
    assert.ok(boxOf(ornaments).max.z > boxOf(named(root, 'c03-main-roof-glazed-shell-and-tiles')).max.z);
    assert.ok(boxOf(ornaments).min.x < -2.55 && boxOf(ornaments).max.x > 2.55, 'ornaments sit at both ridge ends');
  });
});

test('主馆合阁山墙脚有白色 양성 横带，沿进深横贯山墙', () => {
  withModel((root) => {
    const crest = named(root, 'c03-main-roof-crest-and-ridge-endcaps');
    const position = crest.geometry.attributes.position;
    let count = 0;
    let zMin = Infinity;
    let zMax = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      if (y > 1.38 && y < 1.43) {
        count++;
        zMin = Math.min(zMin, position.getZ(i));
        zMax = Math.max(zMax, position.getZ(i));
      }
    }
    assert.ok(count > 50, `band vertices ${count}`);
    assert.ok(zMax - zMin > 1.5, 'the white band runs across the gable base');
  });
});

test('主馆台基五级礼仪踏步，最高一级与门廊地坪齐平', () => {
  withModel((root) => {
    const treads = named(root, 'c01-approach-and-ceremonial-treads');
    assert.equal(treads.userData.stepCount, 5);
    assert.equal(treads.userData.landingTop, 0.17);
    const box = boxOf(treads);
    assert.ok(Math.abs(box.max.y - 0.17) < 0.002);
    assert.ok(box.min.z < 1.7 && box.max.z > 3.2);
    const position = treads.geometry.attributes.position;
    const ys = new Set<number>();
    for (let i = 0; i < position.count; i++) {
      const y = +position.getY(i).toFixed(3);
      if (y > 0.06 && y < 0.18) ys.add(y);
    }
    assert.ok(ys.size >= 8, 'several distinct riser levels are modelled');
  });
});

test('主馆正面上层十开间、后立面八开间，两层窗带之间留石质腰线', () => {
  withModel((root) => {
    const panes = named(root, 'c09-hall-recessed-panes');
    assert.equal(panes.userData.storeys, 2);
    assert.equal(panes.userData.frontBayCount, 10);
    assert.equal(panes.userData.rearBayCount, 8);
    const position = panes.geometry.attributes.position;
    let below = 0;
    let above = 0;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      if (y < 0.55) below++;
      if (y > 0.66) above++;
    }
    assert.ok(below > 0 && above > 0);
  });
});

test('材质分色：钴蓝釉瓦、浅灰花岗岩与青铜窗框各司其职', () => {
  withModel((root) => {
    const shell = named(root, 'c03-main-roof-glazed-shell-and-tiles');
    const granite = named(root, 'c02-two-storey-hall-and-wall-reveals');
    const bronze = named(root, 'c09-hall-bronze-mullions');
    const tileMaterial = material(shell);
    const stoneMaterial = material(granite);
    assert.ok(tileMaterial.color.b > tileMaterial.color.r);
    assert.ok(tileMaterial.roughness < 0.5);
    const stone = hsl(granite);
    assert.ok(stone.l > 0.5 && stone.s < 0.2, 'granite is a pale neutral stone');
    assert.ok(stoneMaterial.roughness > tileMaterial.roughness + 0.2);
    assert.ok(material(bronze).metalness > 0.3);
    assert.ok(material(bronze).color.r > material(bronze).color.b);
  });
});

test('檐椽端盘与檐底椽垫为 GRC 装配，不是砂岩或抹灰', () => {
  withModel((root) => {
    for (const roof of ['c03-main-roof', 'c04-porch-roof', 'c06-sejong-wing-roof', 'c06-chungmu-wing-roof']) {
      for (const part of ['soffit-and-ridge-bedding', 'rafter-end-discs']) {
        const mat = material(named(root, `${roof}-${part}`));
        assert.equal(mat.name, 'cheong-wa-dae-grc', `${roof}-${part}`);
        assert.equal(mat.userData.pbrSurface, 'plaster');
        assert.notEqual(mat.userData.pbrSurface, 'sandstone');
        assert.notEqual(mat.userData.pbrSurface, 'timber');
      }
    }
    const brackets = material(named(root, 'c08-main-eave-layered-brackets-and-rafter-heads'));
    assert.equal(brackets.name, '', 'unconfirmed bracket bodies are not relabelled GRC');
    assert.equal(brackets.userData.pbrSurface, 'sandstone');
    assert.equal(material(named(root, 'c03-main-roof-gables')).userData.pbrSurface, 'timber');
    assert.equal(material(named(root, 'c03-main-roof-painted-rafters')).userData.pbrSurface, 'lacquer');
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
});
