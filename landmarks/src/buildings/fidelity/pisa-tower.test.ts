import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// ISPRS laser survey (levels 10.6–39.78 m, offsets and local inclinations).
// The offsets are metres from the reference axis; the angles are the measured
// inclination of each gallery, not the model's constants.
const START_M = [10.6, 16.4, 22.25, 28.18, 34.02, 39.78];
const FLOOR_LEAN_X_M = [.78, 1.29, 1.87, 2.45, 2.87, 3.24];
const GALLERY_TOP_X_M = 3.60;
const ORDER_LEAN_DEG = [4.9, 5.05, 5.22, 4.87, 4.65, 4.21];
const UNIT = 8;
const PORTAL = Math.PI / 15;

type Built = ReturnType<typeof buildArchitectureModel>;

function part(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(name);
  assert.ok(object instanceof THREE.Mesh, `missing mesh: ${name}`);
  return object;
}

function bboxOf(mesh: THREE.Mesh) {
  mesh.geometry.computeBoundingBox();
  assert.ok(mesh.geometry.boundingBox, 'geometry bounds');
  return mesh.geometry.boundingBox;
}

function firstHit(mesh: THREE.Mesh, angle: number, y: number, centre = 0) {
  const ray = new THREE.Raycaster();
  ray.set(
    new THREE.Vector3(centre + 2 * Math.sin(angle), y, 2 * Math.cos(angle)),
    new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle)),
  );
  return ray.intersectObject(mesh)[0]?.distance ?? Infinity;
}

// Counts circular runs of hit samples: the number of independent columns/gaps.
function circularRuns(samples: boolean[]) {
  let count = 0;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] && !samples[(i + samples.length - 1) % samples.length]) count++;
  }
  return count;
}

function colorLum(mesh: THREE.Mesh) {
  const c = (mesh.material as THREE.MeshStandardMaterial).color;
  return .2126 * c.r + .7152 * c.g + .0722 * c.b;
}

test('八层轮廓：六层 30 柱外廊、内收钟室；首层外径 15.08 m、地上高约 56 m', () => {
  const model = buildArchitectureModel('pisa-tower');
  for (let order = 2; order <= 7; order++) part(model, `Order ${order} / 30 columns`);
  part(model, 'Order VIII / twelve columns and open coping');
  const range = new THREE.Box3().setFromObject(model.root);
  const heightM = range.max.y * UNIT;
  // 56 m masonry, plus the 1.4 m flag/rail silhouette.
  assert.ok(heightM > 56.4 && heightM < 57.6, `overall height ${heightM.toFixed(2)} m`);
  const base = part(model, 'Order I / ashlar wall and entrance jambs');
  const baseDiameterM = (bboxOf(base).max.z - bboxOf(base).min.z) * UNIT;
  assert.ok(Math.abs(baseDiameterM - 15.08) < .05, `base diameter ${baseDiameterM.toFixed(2)} m`);
  const crown = part(model, 'Order VIII / six bell arches and six high openings');
  const crownWidthM = (bboxOf(crown).max.z - bboxOf(crown).min.z) * UNIT;
  assert.ok(crownWidthM < baseDiameterM - 2.8, 'the belfry is recessed from the base');
  assert.ok(Math.abs(crownWidthM - 11.28) < .5);
  model.dispose();
});

test('激光剖面逐层偏心：六层中心沿 +X 递增，落在相邻测值的区间内', () => {
  const model = buildArchitectureModel('pisa-tower');
  const centres: number[] = [];
  for (let i = 0; i < 6; i++) {
    const b = bboxOf(part(model, `Order ${i + 2} / walkway, cornice and gallery vault`));
    const centreM = ((b.min.x + b.max.x) / 2) * UNIT;
    centres.push(centreM);
    const mid = (FLOOR_LEAN_X_M[i] + (i === 5 ? GALLERY_TOP_X_M : FLOOR_LEAN_X_M[i + 1])) / 2;
    assert.ok(Math.abs(centreM - mid) < .6, `order ${i + 2}: ${centreM.toFixed(2)} vs survey ${mid}`);
    if (i > 0) assert.ok(centres[i] > centres[i - 1], `order ${i + 2} centre must move +X`);
  }
  assert.ok(centres[5] - centres[0] > 2.2, 'the top galleries are visibly displaced');
  model.dispose();
});

test('六层局部倾角按激光测绘先增后减：4.9°→5.22°→4.21°', () => {
  const model = buildArchitectureModel('pisa-tower');
  const measured: number[] = [];
  for (let i = 0; i < 6; i++) {
    const mesh = part(model, `Order ${i + 2} / walkway, cornice and gallery vault`);
    const n = mesh.geometry.getAttribute('normal');
    const angles: number[] = [];
    for (let k = 0; k < n.count; k++) {
      if (n.getY(k) > .995 && Math.abs(n.getZ(k)) < .02) {
        const a = Math.atan2(n.getX(k), n.getY(k)) * 180 / Math.PI;
        if (a > 1) angles.push(a);
      }
    }
    assert.ok(angles.length > 1000, 'enough horizontal top-surface normals');
    angles.sort((a, b) => a - b);
    const median = angles[Math.floor(angles.length / 2)];
    measured.push(median);
    assert.ok(Math.abs(median - ORDER_LEAN_DEG[i]) < .2,
      `order ${i + 2}: ${median.toFixed(2)}° vs ${ORDER_LEAN_DEG[i]}°`);
  }
  assert.ok(measured[2] > measured[1] && measured[2] > measured[3]);
  assert.ok(measured[5] < measured[0], 'the upper crown is straightened');
  model.dispose();
});

test('六层外廊每层 30 根柱（共 180 个柱位），柱间 30 个开敞拱券', () => {
  const model = buildArchitectureModel('pisa-tower');
  for (let i = 0; i < 6; i++) {
    const order = i + 2;
    const columns = part(model, `Order ${order} / 30 columns`);
    const y = START_M[i] / UNIT + .22;
    const centre = FLOOR_LEAN_X_M[i] / UNIT;
    const flags = Array.from({ length: 360 }, (_, k) =>
      firstHit(columns, k * Math.PI / 180, y, centre) < Infinity);
    assert.equal(circularRuns(flags), 30, `order ${order} column count`);
    // Every bay centre is free; each 12° later sits a column capital.
    for (let bay = 0; bay < 30; bay++) {
      assert.equal(firstHit(columns, bay * Math.PI / 15, y, centre), Infinity,
        `order ${order} bay ${bay} open`);
      assert.ok(firstHit(columns, (bay + .5) * Math.PI / 15, y, centre) < 1.4,
        `order ${order} column axis ${bay}`);
    }
    const arches = part(model, `Order ${order} / 30 open arches and two-step archivolts`);
    for (let bay = 0; bay < 30; bay++) {
      assert.equal(firstHit(arches, bay * Math.PI / 15, y, centre), Infinity, 'open arcade');
    }
  }
  model.dispose();
});

test('首层 15 根贴壁柱沿十五跨盲拱环绕', () => {
  const model = buildArchitectureModel('pisa-tower');
  const columns = part(model, 'Order I / engaged columns');
  // Only near-side hits count; with 15 (odd) bays the antipode of a bay
  // centre is a column axis, so far-side columns are deliberately ignored.
  const flags = Array.from({ length: 720 }, (_, k) =>
    firstHit(columns, k * Math.PI / 360, .45, .0265) < 1.4);
  assert.equal(circularRuns(flags), 15, '15 engaged half-columns');
  // 360°/15 = 24° between columns: check every expected axis.
  for (let i = 0; i < 15; i++) {
    const a = PORTAL + i * Math.PI * 2 / 15 - Math.PI / 15;
    assert.ok(firstHit(columns, a, .45, .0265) < 1.4, `base column ${i}`);
  }
  const blind = part(model, 'Order I / blind archivolts, lozenges and cornice');
  assert.ok(bboxOf(blind).max.y > .9 && bboxOf(blind).max.y < 1.42);
  model.dispose();
});

test('钟室 12 柱：6 个宽拱在下、6 个高窗在上，交替通透', () => {
  const model = buildArchitectureModel('pisa-tower');
  const columns = part(model, 'Order VIII / twelve columns and open coping');
  const centre = 3.94 / UNIT;
  const columnFlags = Array.from({ length: 720 }, (_, k) => {
    const a = k * Math.PI / 360;
    const ray = new THREE.Raycaster();
    ray.set(new THREE.Vector3(centre + 2 * Math.sin(a), 6.3, 2 * Math.cos(a)),
      new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)));
    return ray.intersectObject(columns).length > 0;
  });
  assert.equal(circularRuns(columnFlags), 12, 'twelve belfry columns');
  const wall = part(model, 'Order VIII / six bell arches and six high openings');
  const low = Array.from({ length: 720 }, (_, k) =>
    firstHit(wall, k * Math.PI / 360, 6.2, centre) > 1.5);
  const high = Array.from({ length: 720 }, (_, k) =>
    firstHit(wall, k * Math.PI / 360, 6.6, centre) > 1.5);
  assert.equal(circularRuns(low), 6, 'six wide low openings');
  assert.equal(circularRuns(high), 12, 'six more open above the solid lower panels');
  model.dispose();
});

test('七口钟：六口悬在钟室拱口，另有一口大钟挂在室内木轭上', () => {
  const model = buildArchitectureModel('pisa-tower');
  const bells = part(model, 'Order VIII / bronze bells and clappers');
  assert.equal(bells.userData.bellCount, 7);
  assert.equal(bells.userData.hangingBells, 6);
  assert.equal(bells.userData.mainBell, 1);
  assert.ok(bells.geometry.getAttribute('position').count > 5000, 'seven modelled bell bodies');
  const bronze = bells.material as THREE.MeshStandardMaterial;
  assert.ok(bronze.color.g > bronze.color.r, 'verdigris bronze is greenish');
  assert.ok(bronze.metalness > .4, 'bronze is metallic');
  const yokes = part(model, 'Order VIII / oak yokes');
  assert.ok(yokes.geometry.getAttribute('position').count > 0);
  assert.ok(bboxOf(bells).min.y > 6.1, 'bells hang under the bell floor coping');
  assert.ok(bboxOf(bells).max.y < 7.0);
  model.dispose();
});

test('入口是十五跨中唯一门洞（+Z 向）：木门、石门框、半圆龛十字分层', () => {
  const model = buildArchitectureModel('pisa-tower');
  const wall = part(model, 'Order I / ashlar wall and entrance jambs');
  const flags = Array.from({ length: 720 }, (_, k) =>
    firstHit(wall, k * Math.PI / 360, .2, .02) > 1.5);
  assert.equal(circularRuns(flags), 1, 'one through doorway at ground storey');
  let sum = 0, count = 0;
  for (let k = 0; k < 720; k++) if (flags[k]) { sum += k; count++; }
  const doorAzimuth = (sum / count) * Math.PI / 360;
  assert.ok(Math.abs(doorAzimuth - PORTAL) < .06, 'door on the +Z portal axis');
  // Adjacent bay is blind, not an opening.
  assert.ok(firstHit(wall, PORTAL + Math.PI * 2 / 15, .25, .02) < 1.3);

  const portal = part(model, 'Order I / portal, threshold, lintel and recessed lunette');
  const leaves = part(model, 'Order I / panelled leaves and wicket');
  const frieze = part(model, 'Order I / frieze and cross');
  const moulding = part(model, 'Order I / lunette moulding');
  assert.ok(portal.geometry.getAttribute('position').count > 100);
  assert.ok(moulding.geometry.getAttribute('position').count > 50);
  const leafMat = leaves.material as THREE.MeshStandardMaterial;
  assert.ok(leafMat.color.r > leafMat.color.b * 1.2, 'the door leaves are timber brown');
  const friezeMat = frieze.material as THREE.MeshStandardMaterial;
  assert.ok(friezeMat.color.r > friezeMat.color.g * 1.15, 'porphyry frieze and cross are reddish');
  const leafBox = bboxOf(leaves);
  assert.ok(leafBox.max.y < .62 && leafBox.min.y > -.06, 'wooden leaves sit below the lintel');
  model.dispose();
});

test('首层十五个菱形嵌饰中心都有灰石花饰（8 瓣）', () => {
  const model = buildArchitectureModel('pisa-tower');
  const rosettes = part(model, 'Order I / lozenge rosettes');
  assert.equal(rosettes.userData.rosettes, 15);
  assert.equal(rosettes.userData.petals, 8);
  assert.ok(rosettes.geometry.getAttribute('position').count > 15 * 16,
    'a real carved rosette geometry per bay');
  const b = bboxOf(rosettes);
  assert.ok(b.max.z - b.min.z > 1.7, 'rosettes ring all fifteen bays');
  assert.ok(b.min.y > .78 && b.max.y < 1.06, 'rosettes sit in the lozenge band');
  // One rosette in every one of the fifteen bay centres, none in the gaps.
  for (let i = 0; i < 15; i++) {
    let found = false;
    for (const y of [.86, .89, .92, .95, .98, 1.01]) {
      if (firstHit(rosettes, PORTAL + i * Math.PI * 2 / 15, y, .78 * y / 10.6) < 1.4) found = true;
    }
    assert.ok(found, `rosette in bay ${i}`);
    for (const y of [.86, .89, .92, .95, .98, 1.01]) {
      assert.ok(firstHit(rosettes, PORTAL + (i + .5) * Math.PI * 2 / 15, y, .78 * y / 10.6) >= 1.4,
        `no rosette on the column axis ${i}`);
    }
  }
  model.dispose();
});

test('首层四扇小拱窗穿透墙身：两扇高的在菱形下，两扇低的带窗台', () => {
  const model = buildArchitectureModel('pisa-tower');
  const wall = part(model, 'Order I / ashlar wall and entrance jambs');
  const windows = wall.userData.archedWindows as Array<{
    kind: string; azimuth: number; sill: number; spring: number; rise: number;
  }>;
  assert.equal(windows.length, 4);
  assert.equal(windows.filter((w) => w.kind === 'tall').length, 2);
  assert.equal(windows.filter((w) => w.kind === 'low').length, 2);
  for (const w of windows) {
    let passes = 0, total = 0;
    for (let da = -.05; da <= .05; da += .01) {
      for (let y = w.sill - .02; y <= w.spring + w.rise; y += .02) {
        total++;
        // The base drum leans: its axis follows the first survey segment.
        const centre = .78 * y / 10.6;
        if (firstHit(wall, w.azimuth + da, y, centre) > 1.3) passes++;
      }
    }
    assert.ok(passes > total * .1, `${w.kind} window at ${w.azimuth} is a real opening (${passes}/${total})`);
  }
  // Same scan on a window-less bay must be solid.
  let solid = 0;
  for (let da = -.05; da <= .05; da += .01) {
    for (let y = .28; y <= .8; y += .02) {
      if (firstHit(wall, PORTAL + 2 * Math.PI * 2 / 15 + da, y, .78 * y / 10.6) > 1.3) solid++;
    }
  }
  assert.equal(solid, 0, 'non-window bays stay solid');
  const recess = part(model, 'Order I / window shadow recesses');
  assert.equal(recess.userData.openings, 4);
  assert.ok(colorLum(recess) < .2, 'dark recess behind the window');
  model.dispose();
});

test('三层（Order III）内墙的矩形铁栅窗：5 竖 2 横、深色窗洞、旁跨实墙', () => {
  const model = buildArchitectureModel('pisa-tower');
  const wall = part(model, 'Order 3 / stair drum and gallery opening');
  const bw = wall.userData.barredWindow as { azimuth: number; halfWidth: number; bottom: number; top: number };
  assert.ok(bw, 'Order III is the only gallery with the barred window');
  assert.ok(bw.top > bw.bottom);
  for (let order = 2; order <= 7; order++) {
    const m = part(model, `Order ${order} / stair drum and gallery opening`);
    if (order !== 3) assert.equal(m.userData.barredWindow, undefined);
  }
  const centre = FLOOR_LEAN_X_M[1] / UNIT;
  const y = START_M[1] / UNIT + .26;
  assert.ok(firstHit(wall, bw.azimuth, y, centre) > 2, 'the window pierces the wall');
  assert.ok(firstHit(wall, bw.azimuth + .3, y, centre) < 1.35, 'adjacent wall is solid');
  const grille = part(model, 'Order III / barred window grille');
  assert.equal(grille.userData.verticalBars, 5);
  assert.equal(grille.userData.horizontalBars, 2);
  let grilleHits = 0;
  for (let da = -.035; da <= .035; da += .005) {
    for (let yy = bw.bottom + .01; yy <= bw.top - .01; yy += .01) {
      if (firstHit(grille, bw.azimuth + da, yy, centre) < 1.5) grilleHits++;
    }
  }
  assert.ok(grilleHits > 20, `iron bars sit in the opening (${grilleHits} hits)`);
  assert.ok(colorLum(grille) < .3, 'wrought iron grille reads dark');
  const recess = part(model, 'Order III / barred window recess');
  assert.equal(recess.userData.depth, 'recess');
  model.dispose();
});

test('六层内墙各有唯一拱形楼梯门洞；仅三层另多一处格窗开口', () => {
  const model = buildArchitectureModel('pisa-tower');
  for (let i = 0; i < 6; i++) {
    const order = i + 2;
    const wall = part(model, `Order ${order} / stair drum and gallery opening`);
    const y = START_M[i] / UNIT + .2;
    const centre = FLOOR_LEAN_X_M[i] / UNIT;
    const flags = Array.from({ length: 360 }, (_, k) =>
      firstHit(wall, k * Math.PI / 180, y, centre) > 1.7);
    assert.equal(circularRuns(flags), order === 3 ? 2 : 1, `order ${order} openings`);
    const door = wall.userData.doorAzimuth as number;
    assert.ok(Math.abs(door - (PORTAL + [.59, 3.18, 4.07, 5.15, .65, 1.41][i])) < 1e-6);
    assert.ok(firstHit(wall, door, y, centre) > 1.7, `order ${order} door is open`);
    // The bay at 60° from the door remains solid storey wall.
    assert.ok(firstHit(wall, door + .6, y, centre) < 1.4, `order ${order} wall solid`);
  }
  model.dispose();
});

test('顶层开敞外廊（Order VII）沿外柱列有 60 根立柱的参观者铁栏杆', () => {
  const model = buildArchitectureModel('pisa-tower');
  const rail = part(model, 'Order VII / visitor railing');
  assert.equal(rail.userData.posts, 60);
  const b = bboxOf(rail);
  const radius = (b.max.z - b.min.z) / 2;
  assert.ok(Math.abs(radius - .954) < .03, `rail radius ${radius.toFixed(3)}`);
  assert.ok(b.min.y > 4.94 && b.min.y < 4.98, 'rail starts at the Order VII floor');
  assert.ok(b.max.y < 5.26, 'rail rises about 1 m above the walkway');
  assert.ok((rail.material as THREE.MeshStandardMaterial).metalness > .2, 'wrought iron');
  for (let order = 2; order <= 6; order++) {
    assert.equal(model.root.getObjectByName(`Order ${order} / visitor railing`), undefined,
      'only the top open gallery has the safety railing');
  }
  model.dispose();
});

test('钟室顶沿与露台铁栏杆共 72 根球头立柱，最高点仍低于 57.5 m', () => {
  const model = buildArchitectureModel('pisa-tower');
  const rails = part(model, 'Order VIII / iron railings and bell straps');
  assert.equal(rails.userData.finialPosts, 72);
  assert.ok(rails.geometry.getAttribute('position').count > 10000,
    'two rings of posts, rails, straps and 72 spherical finials');
  const top = bboxOf(rails).max.y;
  assert.ok(top > 7.17 && top < 7.19, `finial crest ${top.toFixed(3)} (57.4 m)`);
  assert.ok(bboxOf(rails).min.y < 5.9, 'the terrace ring is also part of the mesh');
  assert.ok((rails.material as THREE.MeshStandardMaterial).color.r < .35, 'dark iron railing');
  model.dispose();
});

test('六层外廊檐口下都有连续齿饰带（每层 60 颗）', () => {
  const model = buildArchitectureModel('pisa-tower');
  for (let i = 0; i < 6; i++) {
    const order = i + 2;
    const dentils = part(model, `Order ${order} / cornice dentils`);
    assert.equal(dentils.userData.count, 60);
    assert.ok(dentils.geometry.getAttribute('position').count >= 60 * 24,
      'each dentil is a real block');
    const b = bboxOf(dentils);
    assert.ok(b.max.z - b.min.z > 1.9, 'a full 360° dentil course');
    assert.ok(b.max.y < START_M[i] / UNIT + .09, 'dentils hang just under the walkway slab');
    assert.ok(b.min.y > START_M[i] / UNIT - .15, 'dentils stay in the cornice band');
    assert.ok(b.max.y - b.min.y < .25);
  }
  model.dispose();
});

test('石材与金属色阶：浅大理石/灰石带/深铁/绿锈铜/木/红赭石各不相同', () => {
  const model = buildArchitectureModel('pisa-tower');
  const marble = part(model, 'Order I / ashlar wall and entrance jambs');
  const bands = part(model, 'Order I / bichrome marble bands');
  const trim = part(model, 'Order I / engaged columns');
  const iron = part(model, 'Order VIII / iron railings and bell straps');
  const bronze = part(model, 'Order VIII / bronze bells and clappers');
  const timber = part(model, 'Order I / panelled leaves and wicket');
  const porphyry = part(model, 'Order I / frieze and cross');
  assert.ok(colorLum(trim) > colorLum(marble), 'carved white marble trim is lighter than the wall');
  assert.ok(colorLum(marble) > colorLum(bands), 'grey marble banding is darker');
  assert.ok(colorLum(iron) < .28, 'wrought iron is dark');
  assert.ok(colorLum(bronze) < .4, 'verdigris bronze');
  const b = bronze.material as THREE.MeshStandardMaterial;
  assert.ok(b.color.g > b.color.r && b.color.g > b.color.b);
  assert.ok(b.metalness > .4);
  assert.ok((iron.material as THREE.MeshStandardMaterial).metalness > .2);
  assert.ok((marble.material as THREE.MeshStandardMaterial).metalness === 0);
  const t = timber.material as THREE.MeshStandardMaterial;
  assert.ok(t.color.r > t.color.g && t.color.g > t.color.b, 'timber brown');
  const p = porphyry.material as THREE.MeshStandardMaterial;
  assert.ok(p.color.r > p.color.g * 1.15, 'red porphyry lunette inlay');
  model.dispose();
});

test('钟室顶上的皮萨红十字旗、旗杆与风向标——原先缺失的天际线', () => {
  const model = buildArchitectureModel('pisa-tower');
  const flag = part(model, 'Order VIII / Pisan flag');
  const cross = part(model, 'Order VIII / flag cross');
  const shaft = part(model, 'Order VIII / flagpole and weathervane');
  const flagMat = flag.material as THREE.MeshStandardMaterial;
  assert.ok(flagMat.color.r > flagMat.color.g * 2, 'red Pisan field');
  assert.ok(colorLum(cross) > colorLum(flag) * 3, 'white cross on the red field');
  assert.equal(flag.userData.field, 'red');
  assert.equal(cross.userData.arms, 2);
  const f = bboxOf(flag), c = bboxOf(cross), s = bboxOf(shaft);
  assert.ok(f.min.y > 7.0, 'flag is above the 56 m rim');
  assert.ok(f.max.y < 7.19 && s.max.y < 7.19, 'old 56 m envelope test still honoured');
  assert.ok(s.max.y > 7.1, 'flagpole and weathervane rise above the cornice');
  assert.ok(f.max.x > .8 && f.max.z > .55, 'flag flies off the +Z / +X portal side');
  assert.ok(c.max.x <= f.max.x && c.min.x >= f.min.x, 'cross sits on the cloth');
  assert.ok((shaft.material as THREE.MeshStandardMaterial).metalness > .2);
  assert.ok(shaft.geometry.getAttribute('position').count > 200, 'pole, ball, vane arrow and rods');
  model.dispose();
});
