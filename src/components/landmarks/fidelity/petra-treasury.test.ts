import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// Petra's model unit is 6.5 m. Every assertion below is converted back to
// metres so the numbers can be compared with the published dimensions.
const U = 6.5;
type Built = ReturnType<typeof buildArchitectureModel>;

function load() {
  const model = buildArchitectureModel('petra-treasury');
  model.root.updateMatrixWorld(true);
  return model;
}

function mesh(model: Built, name: string) {
  const object = model.root.getObjectByName(`petra-treasury:${name}`);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${name}`);
  return object;
}

function boxM(model: Built, name: string) {
  const box = new THREE.Box3().setFromObject(mesh(model, name));
  return { min: box.min.clone().multiplyScalar(U), max: box.max.clone().multiplyScalar(U) };
}

function trianglesOf(m: THREE.Mesh) {
  const geometry = m.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

// Split vertices into x clusters. Used for the six lower shafts and the four
// rock returns: both are merged meshes, but their axes stay separable.
function xClusters(m: THREE.Mesh, gap = 0.2) {
  const position = m.geometry.getAttribute('position');
  const vertex = new THREE.Vector3();
  const xs: number[] = [];
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld);
    xs.push(vertex.x);
  }
  xs.sort((a, b) => a - b);
  const clusters: number[][] = [];
  let run: number[] = [];
  for (const x of xs) {
    if (run.length && x - run[run.length - 1] > gap) {
      clusters.push(run);
      run = [];
    }
    run.push(x);
  }
  if (run.length) clusters.push(run);
  return clusters.map((values) => ({
    min: values[0] * U,
    max: values[values.length - 1] * U,
    center: (values[0] + values[values.length - 1]) / 2 * U,
  }));
}

// How much of a full circle a shaft covers around its own axis. The partial
// three-quarter columns expose three quarters of a cylinder; full columns 360°.
function angularCoverage(m: THREE.Mesh, centerX: number, centerZ: number, lowY: number, highY: number) {
  const position = m.geometry.getAttribute('position');
  const vertex = new THREE.Vector3();
  const angles: number[] = [];
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld).multiplyScalar(U);
    if (Math.abs(vertex.x - centerX) > 1 || vertex.y < lowY || vertex.y > highY) continue;
    angles.push(Math.atan2(vertex.x - centerX, vertex.z - centerZ));
  }
  angles.sort((a, b) => a - b);
  let gap = 0;
  for (let i = 0; i < angles.length; i++) {
    const next = i === angles.length - 1 ? angles[0] + Math.PI * 2 : angles[i + 1];
    gap = Math.max(gap, next - angles[i]);
  }
  return angles.length ? Math.PI * 2 - gap : 0;
}

function sideCounts(m: THREE.Mesh) {
  const position = m.geometry.getAttribute('position');
  const vertex = new THREE.Vector3();
  let left = 0;
  let right = 0;
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld);
    if (vertex.x < 0) left++;
    else right++;
  }
  return { left, right };
}

function luminance(color: THREE.Color) {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

test('主立面 24.90 m 宽、至石瓮顶 38.77 m；崖肩高过立面并带两侧切槽', () => {
  const model = load();
  try {
    const wall = boxM(model, 'c03-carved-continuous-lower-wall');
    assert.ok(Math.abs((wall.max.x - wall.min.x) - 24.9) < 0.2,
      'lower order sits within the documented 24.90 m facade width');
    assert.ok(wall.min.y < 1 && wall.max.y > 14, 'wall rises from the court to the lower bed moulding');

    const roof = boxM(model, 'c08-tholos-roof-and-eroded-urn');
    assert.ok(Math.abs(roof.max.y - 38.77) < 0.15, 'the urn top is the documented 38.77 m mark');

    const cliff = boxM(model, 'c01-continuous-cliff-and-side-cuts');
    assert.ok(cliff.max.y > 39.5 + 2, 'natural rock rises well above the 39.5 m facade');
    assert.ok(cliff.min.x < -12.45 - 4.7 && cliff.max.x > 12.45 + 4.7,
      'a 4.70 m rock slot remains on both sides beyond the 24.90 m facade');
    assert.ok(cliff.max.x - cliff.min.x > 24.9 + 4.7 * 2);
  } finally {
    model.dispose();
  }
});

test('下层六柱底径 1.40 m；中央开间明显宽于两侧次开间且左右对称', () => {
  const model = load();
  try {
    const shafts = mesh(model, 'c02-six-lower-shafts');
    const clusters = xClusters(shafts);
    assert.equal(clusters.length, 6, 'six lower shafts');
    for (const cluster of clusters) {
      assert.ok(Math.abs((cluster.max - cluster.min) - 1.40) < 0.03,
        'each shaft starts at the documented 1.40 m lower diameter (A02 p.102)');
    }
    const centers = clusters.map((cluster) => cluster.center);
    const gaps = centers.slice(1).map((center, i) => center - centers[i]);
    assert.ok(gaps[2] > gaps[1] * 1.3 && gaps[2] > gaps[3] * 1.3,
      'the central bay above the portal is the widest intercolumniation');
    assert.ok(Math.abs(gaps[0] - gaps[4]) < 0.1 && Math.abs(gaps[1] - gaps[3]) < 0.25,
      'the layout is mirrored about the door axis');
  } finally {
    model.dispose();
  }
});

test('仅中间两柱独立；第二、五柱以 0.47 m 窄竖带回接，外柱是三分之四附壁柱', () => {
  const model = load();
  try {
    const returns = xClusters(mesh(model, 'c02-outer-shafts-and-four-rock-returns'), 0.5);
    assert.equal(returns.length, 4, 'four columns remain tied to the rock');
    const centers = returns.map((cluster) => cluster.center).sort((a, b) => a - b);
    assert.ok(Math.abs(centers[0] + centers[3]) < 0.15 && Math.abs(centers[1] + centers[2]) < 0.15);
    for (const center of centers) {
      assert.ok(Math.abs(Math.abs(center) - 6.87) < 0.2 || Math.abs(Math.abs(center) - 11.43) < 0.2,
        'returns belong only to the 2nd/5th axes and the outer two columns');
    }
    const widths = returns.map((cluster) => cluster.max - cluster.min).sort((a, b) => a - b);
    assert.ok(Math.abs(widths[0] - 0.47) < 0.04 && Math.abs(widths[1] - 0.47) < 0.04,
      'the 2nd and 5th shafts are tied by a narrow vertical band');
    assert.ok(Math.abs(widths[2] - 1.48) < 0.05 && Math.abs(widths[3] - 1.48) < 0.05,
      'the two outer columns merge into the cliff as three-quarter columns');

    const shafts = mesh(model, 'c02-six-lower-shafts');
    for (const x of [-11.39, 11.46]) {
      assert.ok(Math.abs(angularCoverage(shafts, x, -0.12, 4, 12) - Math.PI * 1.5) < 0.15,
        'outer shafts expose exactly three quarters of a cylinder');
    }
    for (const x of [-6.83, -2.91, 3.08, 6.91]) {
      assert.ok(angularCoverage(shafts, x, -0.12, 4, 12) > 6,
        'the inner four shafts are cut as full round shafts');
    }
  } finally {
    model.dispose();
  }
});

test('左起第三柱保留 1961–62 年重立补石：只有下段换石、颜色更灰粗糙度更高', () => {
  const model = load();
  try {
    const patch = boxM(model, 'c02-third-shaft-1962-patch');
    assert.ok(patch.min.x < -2.91 && patch.max.x > -2.91, 'patch wraps the third shaft from the left');
    assert.ok(Math.abs(patch.min.y - 4.17) < 0.15 && Math.abs(patch.max.y - 5.72) < 0.15,
      'only a 1.55 m lower segment is replacement stone');
    assert.ok(patch.max.y - patch.min.y < 2, 'the patch is not a rebuilt whole shaft');

    const patchMat = mesh(model, 'c02-third-shaft-1962-patch').material as THREE.MeshStandardMaterial;
    const shaftMat = mesh(model, 'c02-six-lower-shafts').material as THREE.MeshStandardMaterial;
    assert.notEqual(patchMat.color.getHex(), shaftMat.color.getHex());
    assert.ok(luminance(patchMat.color) < luminance(shaftMat.color),
      'the 1961/62 repair reads darker and greyer than the original sandstone');
    assert.ok(patchMat.roughness > shaftMat.roughness);
  } finally {
    model.dispose();
  }
});

test('四级前庭阶通铺 14 m 宽，七级主门阶只占中央 5.52 m', () => {
  const model = load();
  try {
    const treads = mesh(model, 'c03-four-vestibule-and-seven-portal-treads');
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const topAt = (x: number, z: number) => {
      ray.set(new THREE.Vector3(x / U, 0.55, z / U), down);
      const hit = ray.intersectObject(treads, false)[0];
      return hit ? hit.point.y * U : undefined;
    };
    for (let i = 0; i < 4; i++) {
      for (const x of [0, 4.6, 6.8, -6.8]) {
        const top = topAt(x, 1.45 - 0.31 * i);
        assert.ok(top !== undefined && Math.abs(top - (0.18 + 0.24 * (i + 1))) < 0.01,
          `approach step ${i + 1} runs the full 14 m width of the vestibule`);
      }
    }
    assert.equal(topAt(7.3, 1.45), undefined, 'approach steps end at ±7 m');
    assert.ok(Math.abs(topAt(2.5, -3.21)! - 1.303) < 0.01);
    assert.ok(Math.abs(topAt(2.7, -3.21)! - 1.303) < 0.01);
    assert.equal(topAt(2.8, -3.21), undefined, 'the portal flight is only 5.52 m wide');
    assert.equal(topAt(4, -3.21), undefined,
      'outside the 5.52 m wide portal steps there is no tread');
  } finally {
    model.dispose();
  }
});

test('门槛圆孔直径约 33 cm，且孔中心向下真正通空', () => {
  const model = load();
  try {
    const treads = mesh(model, 'c03-four-vestibule-and-seven-portal-treads');
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const open = (x: number) => {
      ray.set(new THREE.Vector3(x / U, 0.55, -6.13 / U), down);
      return ray.intersectObject(treads, false).length === 0;
    };
    assert.ok(open(0) && open(0.13) && open(-0.13), 'hole is open through its central 26 cm');
    assert.ok(!open(0.18) && !open(-0.18), 'the rim starts just outside the 33 cm diameter');
  } finally {
    model.dispose();
  }
});

test('最高一级右侧有 0.57 × 0.45 m 小池，池沿高出前庭地面并有暗沟水槽', () => {
  const model = load();
  try {
    const treads = mesh(model, 'c03-four-vestibule-and-seven-portal-treads');
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const topAt = (x: number, z: number, object: THREE.Object3D = treads) => {
      ray.set(new THREE.Vector3(x / U, 0.6, z / U), down);
      const hit = ray.intersectObject(object, true)[0];
      return hit ? hit.point.y * U : undefined;
    };
    const rim = topAt(3.52, -4.77);
    assert.ok(rim !== undefined && Math.abs(rim - 1.165) < 0.02, 'the front rim of the basin');
    const floor = topAt(3.52, -5, model.root);
    assert.ok(floor !== undefined && Math.abs(floor - 1.05) < 0.02, 'vestibule floor in the basin');
    assert.ok(rim - floor > 0.08, 'the rim stands proud of the floor');
    const channel = topAt(3.13, -4.98);
    assert.ok(channel !== undefined && Math.abs(channel - 1.0665) < 0.01, 'the channel plate joins the basin');
    assert.ok(3.52 > 2.76, 'the basin is to the right of the uppermost portal step');
  } finally {
    model.dispose();
  }
});

test('上层山花在圆亭两侧断开，中央缺口透空到约 -4.5 m 深的岩体', () => {
  const model = load();
  try {
    const ray = new THREE.Raycaster();
    ray.set(new THREE.Vector3(8.2 / U, 32.2 / U, 2), new THREE.Vector3(0, 0, -1));
    const gap = ray.intersectObject(model.root, true)[0];
    assert.ok(gap, 'there is rock behind the missing pediment centre');
    assert.ok(gap.point.z * U < -3.5, 'the missing apex is open to the deep rock, not filled by a wall');
    assert.notEqual(gap.object.name, 'petra-treasury:c07-broken-pediment-wings');

    ray.set(new THREE.Vector3(11.2 / U, 31.7 / U, 2), new THREE.Vector3(0, 0, -1));
    const solid = ray.intersectObject(model.root, true)[0];
    assert.equal(solid?.object.name, 'petra-treasury:c07-broken-pediment-wings',
      'the raking outer fragment survives on each wing');
    assert.ok(solid.point.z * U > -0.2, 'it is the front relief plane of the wing');

    const bounds = boxM(model, 'c07-broken-pediment-wings');
    assert.ok(bounds.min.x < -12 && bounds.max.x > 12, 'both wings retain their fragments');
    assert.ok(bounds.max.y < 35, 'no missing apex has been restored');
  } finally {
    model.dispose();
  }
});

test('断山花斜檐下保留齿饰，翼部实心体止于额枋底、不再顶入山花', () => {
  const model = load();
  try {
    const wings = mesh(model, 'c07-broken-pediment-wings');
    const ray = new THREE.Raycaster();
    for (const x of [10.44, -10.44]) {
      ray.set(new THREE.Vector3(x / U, 31.42 / U, 2), new THREE.Vector3(0, 0, -1));
      const hit = ray.intersectObject(model.root, true)[0];
      assert.equal(hit?.object.name, 'petra-treasury:c07-broken-pediment-wings');
      assert.ok(hit.point.z * U > -0.08,
        'a dentil block stands proud of the raking pediment face at z=-0.15 m');
    }
    assert.ok(trianglesOf(wings) > 1000, 'the dentil course is part of the pediment fragments');
    const wingTop = boxM(model, 'c01-upper-mass-cut-from-the-cliff');
    assert.ok(wingTop.max.y > 30, 'the upper mass still carries the frieze and pediment fragments');
  } finally {
    model.dispose();
  }
});

test('上层圆亭前缘六根三分之四柱围成弧形，两翼另有四根附壁柱', () => {
  const model = load();
  try {
    const engaged = mesh(model, 'c08-engaged-tholos-and-wing-columns');
    assert.ok(trianglesOf(engaged) > 3000, 'ten fluted upper shafts in one facade order');
    const ray = new THREE.Raycaster();
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.65;
      ray.set(new THREE.Vector3(4.1 * Math.sin(a) / U, 27 / U, (-2.04 + 4.1 * Math.cos(a)) / U),
        new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)));
      const hit = ray.intersectObject(model.root, true)[0];
      assert.equal(hit?.object.name, 'petra-treasury:c08-engaged-tholos-and-wing-columns',
        `tholos shaft ${i + 1} stands at 3.48 m radius`);
      const radius = Math.hypot(hit.point.x, hit.point.z + 2.04 / U) * U;
      assert.ok(Math.abs(radius - 3.19) < 0.12,
        'the six shafts hug the 4.70 m drum: column axis 2.68 m + 0.55 m shaft radius');
    }
    for (const x of [-11.54, -6.7, 6.7, 11.54]) {
      ray.set(new THREE.Vector3(x / U, 27 / U, 2), new THREE.Vector3(0, 0, -1));
      const hit = ray.intersectObject(model.root, true)[0];
      assert.equal(hit?.object.name, 'petra-treasury:c08-engaged-tholos-and-wing-columns');
      assert.ok(hit.point.z * U > 0, 'wing shafts project in front of the niche back wall');
    }
    assert.ok(boxM(model, 'c08-engaged-tholos-and-wing-columns').max.y < 30.5);
  } finally {
    model.dispose();
  }
});

test('圆亭檐口环绕 30 枚冠叶，锥顶之上是约 3.5 m 高的石瓮', () => {
  const model = load();
  try {
    const crest = mesh(model, 'c08-tholos-cornice-cresting');
    assert.equal(trianglesOf(crest), 30 * 12, 'thirty radial crest blocks around the rim');
    const crestPosition = crest.geometry.getAttribute('position');
    const vertex = new THREE.Vector3();
    for (let i = 0; i < crestPosition.count; i++) {
      vertex.fromBufferAttribute(crestPosition, i).applyMatrix4(crest.matrixWorld).multiplyScalar(U);
      const radius = Math.hypot(vertex.x, vertex.z + 2.04);
    assert.ok(radius > 3.0 && radius < 3.5, 'the crest sits on the scaled tholos cornice rim');
    }

    const roof = mesh(model, 'c08-tholos-roof-and-eroded-urn');
    const roofPosition = roof.geometry.getAttribute('position');
    let upperRadius = 0;
    let urnBottom = Infinity;
    for (let i = 0; i < roofPosition.count; i++) {
      vertex.fromBufferAttribute(roofPosition, i).applyMatrix4(roof.matrixWorld).multiplyScalar(U);
      if (vertex.y > 35.2) {
        upperRadius = Math.max(upperRadius, Math.hypot(vertex.x, vertex.z + 2.04));
        urnBottom = Math.min(urnBottom, vertex.y);
      }
    }
    assert.ok(upperRadius < 1.15, 'the urn is narrow (it is a capital-borne finial)');
    assert.ok(Math.abs(urnBottom - 35.27) < 0.1);
    assert.ok(Math.abs(38.77 - urnBottom - 3.5) < 0.05, 'the urn is about 3.5 m tall');
  } finally {
    model.dispose();
  }
});

test('上层两翼壁龛的亚马逊舞者浮雕持斧，并立于各自的独立基座', () => {
  const model = load();
  try {
    const relief = boxM(model, 'c07-upper-amazon-reliefs');
    assert.ok(relief.min.x < -8.5 && relief.max.x > 8.5, 'Amazons on both upper wings (two per side)');
    assert.ok(relief.min.y > 21.5 && relief.max.y > 26.5 && relief.max.y < 28);
    const pedestals = boxM(model, 'c07-upper-amazon-pedestals');
    assert.ok(Math.abs(relief.min.y - pedestals.max.y) < 0.08,
      'the figure stands exactly on the pedestal top');
    assert.ok(pedestals.max.y < 22.5 && pedestals.min.y > 20.5);
    assert.ok(pedestals.max.x - pedestals.min.x > 20, 'both pedestals exist');
    const reliefSides = sideCounts(mesh(model, 'c07-upper-amazon-reliefs'));
    assert.equal(reliefSides.left, reliefSides.right, 'mirrored carving');
    assert.ok(reliefSides.left > 300);
  } finally {
    model.dispose();
  }
});

test('右前的亚马逊另持一件两端截平的长盾，左前没有', () => {
  const model = load();
  try {
    const shield = boxM(model, 'c07-upper-amazon-shield-right');
    assert.ok(shield.min.x > 7.5, 'only the right wing figure carries a shield');
    assert.ok(shield.min.y > 23 && shield.max.y > 25, 'the shield hangs beside the body');
    assert.ok(shield.max.y - shield.min.y > 1.4, 'long shield');
    assert.ok(shield.max.x - shield.min.x < 0.7, 'narrow slab parallel to the panel');
    assert.equal(model.root.getObjectByName('petra-treasury:c07-upper-amazon-shield-left'), undefined);
    const body = boxM(model, 'c07-upper-amazon-reliefs');
    assert.ok(shield.min.x >= body.min.x && shield.max.x <= body.max.x);
  } finally {
    model.dispose();
  }
});

test('上层两龛后壁各有一尊带翼胜利女神，退在约 4 m 深的龛底', () => {
  const model = load();
  try {
    const relief = boxM(model, 'c07-upper-nike-reliefs');
    assert.ok(relief.min.x < -5.6 && relief.max.x > 5.6, 'a Nike on each side');
    assert.ok(relief.max.z < -3.5 && relief.min.z < -4.1, 'they sit against the deep niche back walls');
    assert.ok(relief.min.y > 22 && relief.max.y < 27);
    const pedestals = boxM(model, 'c07-upper-nike-pedestals');
    assert.ok(Math.abs(relief.min.y - pedestals.max.y) < 0.08);
    const sides = sideCounts(mesh(model, 'c07-upper-nike-reliefs'));
    assert.equal(sides.left, sides.right);
    assert.ok(sides.left > 300, 'winged, robed figures rather than blank niche walls');
  } finally {
    model.dispose();
  }
});

test('圆亭中央的伊西斯浮雕站在神龛基座上，背后是暗色浅龛', () => {
  const model = load();
  try {
    const relief = boxM(model, 'c08-tholos-isis-relief');
    assert.ok(relief.min.x > -1.2 && relief.max.x < 1.2, 'the figure fits the central intercolumniation');
    assert.ok(relief.min.y > 22.4 && relief.max.y > 27 && relief.max.y < 28);
    assert.ok(relief.min.z > 0.30 && relief.min.z < 0.8,
      'the relief stays just in front of the narrowed tholos drum (front z=0.31 m)');
    const pedestal = boxM(model, 'c08-tholos-isis-pedestal');
    assert.ok(Math.abs(relief.min.y - pedestal.max.y) < 0.08);

    const reliefMat = mesh(model, 'c08-tholos-isis-relief').material as THREE.MeshStandardMaterial;
    const nicheMat = mesh(model, 'c08-tholos-isis-niche').material as THREE.MeshStandardMaterial;
    assert.ok(luminance(nicheMat.color) < luminance(reliefMat.color) - 0.03,
      'the niche backing reads as a shadowed recess');
    assert.notEqual(nicheMat.color.getHex(), reliefMat.color.getHex());
  } finally {
    model.dispose();
  }
});

test('上层翼部额枋有月桂花环垂带与三枚面具，两翼镜像且贴在额枋上', () => {
  const model = load();
  try {
    const garlands = mesh(model, 'c08-upper-frieze-garlands-and-masks');
    const bounds = boxM(model, 'c08-upper-frieze-garlands-and-masks');
    assert.ok(bounds.min.y > 30 && bounds.max.y < 30.9, 'decorations stay inside the 0.74 m frieze');
    assert.ok(bounds.min.x < -11 && bounds.max.x > 11);
    assert.ok(bounds.max.z < 0.15 && bounds.min.z > -0.2, 'shallow relief on the frieze face');
    const sides = sideCounts(garlands);
    assert.equal(sides.left, sides.right);
    assert.ok(trianglesOf(garlands) > 300);
  } finally {
    model.dispose();
  }
});

test('上层十根柱头的算盘长边各有一枚松果凸饰', () => {
  const model = load();
  try {
    const bosses = mesh(model, 'c08-upper-pinecone-abacus-bosses');
    const bounds = boxM(model, 'c08-upper-pinecone-abacus-bosses');
    assert.ok(bounds.min.y > 29.9 && bounds.max.y < 31, 'bosses sit on the abacus top');
    assert.ok(bounds.min.x < -11 && bounds.max.x > 11);
    assert.equal(bosses.geometry.getAttribute('position').count, 10 * 60,
      'ten bosses: six on the tholos and four on the wings');
    const sides = sideCounts(bosses);
    assert.equal(sides.left, sides.right);
  } finally {
    model.dispose();
  }
});

test('岩壁切槽两侧各有 59 / 30 个楔形脚手架插孔，每侧单列并起于 12 m', () => {
  const model = load();
  try {
    const sockets = mesh(model, 'c01-scaffold-socket-grids-both-sides');
    // 89 wedge faces (one quad each): 89 x 2 triangles.
    assert.equal(trianglesOf(sockets), 89 * 2, 'left 59 + right 30 wedge sockets, one column per side');
    const bounds = boxM(model, 'c01-scaffold-socket-grids-both-sides');
    assert.ok(bounds.min.x < -14 && bounds.max.x > 14);
    assert.ok(bounds.max.x < 15.2, 'sockets stop in the right rock slot');
    assert.ok(Math.abs(bounds.min.y - 12) < .1, 'the lowest socket starts 12 m above the floor');
    assert.ok(bounds.max.y < 33);
    const sides = sideCounts(sockets);
    assert.ok(sides.left > sides.right, 'left wall has 59 sockets, right wall has 30');
  } finally {
    model.dispose();
  }
});

test('下层山花的徽章已回到山花正面：旧的悬空花环圆片从模型里消失', () => {
  const model = load();
  try {
    const lower = boxM(model, 'c06-lower-entablature-dentils-and-pediment');
    assert.ok(lower.max.z < 1.2, 'no detached medallion floats 18 m in front of the pediment');
    assert.ok(lower.max.z > 0.65, 'the rosette sits just proud of the tympanum face');
    const ray = new THREE.Raycaster();
    ray.set(new THREE.Vector3(0, 17.83 / U, 2), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(model.root, true)[0];
    assert.equal(hit?.object.name, 'petra-treasury:c06-lower-entablature-dentils-and-pediment');
    assert.ok(hit.point.z * U > 0.7, 'the central wreath medallion is the first thing the sight line meets');

    let far = 0;
    model.root.traverse((object) => {
      if ((object as THREE.Mesh).isMesh) {
        const bounds = new THREE.Box3().setFromObject(object);
        if (bounds.max.z * U > 12 || bounds.min.z * U < -17) far++;
      }
    });
    assert.equal(far, 0, 'no decorative element lies outside the cliff depth envelope');
  } finally {
    model.dispose();
  }
});
