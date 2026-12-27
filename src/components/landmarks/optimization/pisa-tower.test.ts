import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 2026-12-23 比萨斜塔（pisa-tower）本轮专项回归：
 * - 六口吊钟各占六个大拱（每 60° 一口），不再有钟挂在上面一排小窗里；
 * - 钟室 12 柱在六个券脚上成对分组，外侧另有六座大券组成外层券廊，
 *   把旧单层壳体的上排“高窗”遮住，读成真实的两层钟室；
 * - 2024 年基座实景里可见的灰色花岗岩替换柱身落回原贴壁柱环上。
 * 断言都从构建后的 THREE 几何、笔触/射线与材质读取，不复制源码常量。
 */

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

function centreOf(mesh: THREE.Mesh) {
  const b = bboxOf(mesh);
  return { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2 };
}

function firstHit(mesh: THREE.Mesh, angle: number, y: number, cx: number, cz: number) {
  const ray = new THREE.Raycaster();
  ray.set(
    new THREE.Vector3(cx + 2 * Math.sin(angle), y, cz + 2 * Math.cos(angle)),
    new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle)),
  );
  return ray.intersectObject(mesh)[0]?.distance ?? Infinity;
}

// Circular runs of hit samples and their angular centres (radians, 0 = +Z).
function runs(bins: boolean[]) {
  const n = bins.length;
  const starts: number[] = [];
  for (let i = 0; i < n; i++) {
    if (bins[i] && !bins[(i + n - 1) % n]) starts.push(i);
  }
  if (starts.length === 1 && bins.every(Boolean)) return [{ centre: 0, size: n }];
  return starts.map((start) => {
    let size = 0;
    while (bins[(start + size) % n] && size < n) size++;
    return {
      centre: ((start + (size - 1) / 2) / n) * Math.PI * 2,
      size,
    };
  });
}

function deltaAngle(a: number, b: number) {
  return Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
}

test('六口吊钟各占一个大拱：六组钟体在六个宽券轴（每 60°）上，高窗无钟', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const bells = part(model, 'Order VIII / bronze bells and clappers');
    const columns = part(model, 'Order VIII / twelve columns and open coping');
    const c = centreOf(columns);
    const pos = bells.geometry.getAttribute('position');
    let outerVertices = 0;
    for (let i = 0; i < pos.count; i++) {
      const radius = Math.hypot(pos.getX(i) - c.x, pos.getZ(i) - c.z);
      const y = pos.getY(i);
      if (radius >= 0.30 && y > 6.10 && y < 6.50) outerVertices++;
    }
    assert.ok(outerVertices > 3000, `six hanging bell bodies have real vertices (${outerVertices})`);
    // 六口吊钟挂在半径 0.51u；中央 Assunta 在 0.16u 处。只有最近交点落在
    // 外圈的命中才计数，这样穿过空隙的射线打到中央大钟时不会被误判。
    const bins = Array.from({ length: 720 }, (_, k) => {
      const angle = (k / 720) * Math.PI * 2;
      const d = firstHit(bells, angle, 6.30, c.x, c.z);
      return d < Infinity && 2 - d > 0.30;
    });
    const bellRuns = runs(bins);
    assert.equal(bellRuns.length, 6, 'exactly six hanging bells');
    // 宽券轴为 i*30°（i 取偶数）→ 0°,60°,…；旧模型在 90° 窄窗里挂了一口。
    for (let k = 0; k < 6; k++) {
      const expected = (k * 60 * Math.PI) / 180;
      const nearest = Math.min(...bellRuns.map((r) => deltaAngle(r.centre, expected)));
      assert.ok(nearest < (6 * Math.PI) / 180,
        `a bell belongs on the ${k * 60}° wide arch (off by ${((nearest * 180) / Math.PI).toFixed(1)}°)`);
      const high = Math.min(...bellRuns.map((r) => deltaAngle(r.centre, ((30 + k * 60) * Math.PI) / 180)));
      assert.ok(high > (14 * Math.PI) / 180, 'no bell hangs in the narrow high opening');
    }
    // 最大钟仍在室内，依旧是整个 bronze 网格里唯一靠近轴线的大钟体。
    let innerVertices = 0;
    for (let i = 0; i < pos.count; i++) {
      const radius = Math.hypot(pos.getX(i) - c.x, pos.getZ(i) - c.z);
      if (radius < 0.26 && pos.getY(i) > 6.10 && pos.getY(i) < 6.55) innerVertices++;
    }
    assert.ok(innerVertices > 500, 'the central Assunta remains inside the chamber');
  } finally {
    model.dispose();
  }
});

test('钟室六个窄开间被外层盲券屏封住：盲带位于柱头外缘，内壁高窗仍在屏后', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const columns = part(model, 'Order VIII / twelve columns and open coping');
    const c = centreOf(columns);
    for (let k = 0; k < 6; k++) {
      const narrow = ((30 + k * 60) * Math.PI) / 180;
      const blocked = firstHit(columns, narrow, 6.75, c.x, c.z);
      assert.ok(blocked > 1.1 && blocked < 1.45,
        `the blind frieze panel covers the ${30 + k * 60}° high opening`);
    }
  } finally {
    model.dispose();
  }
});

test('外层盲券屏遮住内壁上排高窗：窄券轴在高位被屏封住，旧内壁仍开孔', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const outer = part(model, 'Order VIII / twelve columns and open coping');
    const inner = part(model, 'Order VIII / six bell arches and six high openings');
    const c = centreOf(outer);
    // 30° 是旧窄高窗与大拱脚柱对的正轴；6.75u 落在高窗洞口内。
    const phi = Math.PI / 6;
    const outerHit = firstHit(outer, phi, 6.75, c.x, c.z);
    const innerHit = firstHit(inner, phi, 6.75, c.x, c.z);
    assert.ok(Number.isFinite(outerHit), 'the outer arcade spandrel must close the high opening');
    assert.ok(outerHit > 1.1 && outerHit < 1.45,
      `spandrel sits just outside the capital line (${outerHit.toFixed(3)})`);
    assert.equal(innerHit, Infinity, 'the old inner high opening is still a through-hole behind it');
    // 六座外层大券在 6.60u（券顶以下）沿宽券轴仍是通透的。
    for (let k = 0; k < 6; k++) {
      const a = (k * 60 * Math.PI) / 180;
      assert.ok(firstHit(outer, a, 6.60, c.x, c.z) > 1.25,
        `outer bell arch ${k * 60}° stays open below its crown`);
    }
  } finally {
    model.dispose();
  }
});

test('首层灰色花岗岩替换柱身：四根贴壁柱环上的灰色套筒、材质与白柱不同', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const granite = part(model, 'Order I / granite replacement shafts');
    const white = part(model, 'Order I / engaged columns');
    const wall = part(model, 'Order I / ashlar wall and entrance jambs');
    const c = centreOf(wall);
    const b = bboxOf(granite);
    const wb = bboxOf(white);
    assert.ok(b.min.y >= wb.min.y && b.max.y <= wb.max.y,
      'the sleeves only replace the shaft, not base/capital');
    // LatheGeometry 3 profile rings x 17 = 51 vertices; the batch holds four.
    assert.equal(granite.geometry.getAttribute('position').count, 4 * 51,
      'four granite replacement sleeves around order I');
    let shafts = 0;
    for (let i = 0; i < 15; i++) {
      const a = (i * Math.PI * 2) / 15;
      if (firstHit(granite, a, 0.45, c.x, c.z) < 1.4) {
        shafts++;
        // The sleeve must wrap an existing engaged column, not a blank bay.
        assert.ok(firstHit(white, a, 0.45, c.x, c.z) < 1.4, 'granite sleeve aligns with the white colonnette');
      }
    }
    assert.equal(shafts, 4, 'four of the fifteen base columns are grey replacements');
    const gMat = granite.material as THREE.MeshStandardMaterial;
    const wMat = white.material as THREE.MeshStandardMaterial;
    const lum = (m: THREE.MeshStandardMaterial) => 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;
    assert.ok(lum(gMat) < lum(wMat) * 0.92, 'grey granite reads darker than the white marble trim');
    assert.equal(gMat.metalness, 0);
  } finally {
    model.dispose();
  }
});

// ---------------------------------------------------------------------------
// 2026-12-25 round 20261225-b06-r01 · S01 Fig.6 section and S03/A03 reliefs.
// Expected values come from the figure readings; measured radii are restored
// from the built vertices through the builder's lean frame (the table below is
// only the inverse measuring aid, never the expected answer).
// ---------------------------------------------------------------------------

const PISA_LEVELS = [
  [0, 0, 4.65], [10.6, 0.78, 4.7], [16.4, 1.29, 4.9], [22.25, 1.87, 5.05],
  [28.18, 2.45, 5.22], [34.02, 2.87, 4.87], [39.78, 3.24, 4.65],
  [46.85, 3.60, 4.21], [48.70, 3.94, 3.25], [56, 4.27, 3.16],
] as const;
const PISA_UNIT = 8;

function pisaLeanFrame(height: number) {
  const index = PISA_LEVELS.findIndex((row) => row[0] / PISA_UNIT >= height);
  const right = index === -1 ? PISA_LEVELS.length - 1 : Math.max(1, index);
  const low = PISA_LEVELS[right - 1];
  const high = PISA_LEVELS[right];
  const t = Math.max(0, Math.min(1,
    (height - low[0] / PISA_UNIT) / ((high[0] - low[0]) / PISA_UNIT)));
  return {
    x: (low[1] + (high[1] - low[1]) * t) / PISA_UNIT,
    angle: ((low[2] + (high[2] - low[2]) * t) * Math.PI) / 180,
  };
}

// Undo x' = centre + x cosθ, y' = y − x sinθ with fixed-point iteration.
function pisaRadialRange(mesh: THREE.Mesh) {
  const pos = mesh.geometry.getAttribute('position');
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const xp = pos.getX(i);
    const yp = pos.getY(i);
    const z = pos.getZ(i);
    let y = yp;
    let x = 0;
    for (let k = 0; k < 16; k++) {
      const f = pisaLeanFrame(y);
      x = (xp - f.x) / Math.cos(f.angle);
      const next = yp + x * Math.sin(f.angle);
      if (Math.abs(next - y) < 1e-10) { y = next; break; }
      y = next;
    }
    const r = Math.hypot(x, z) * PISA_UNIT;
    if (r < min) min = r;
    if (r > max) max = r;
  }
  return { min, max };
}

test('图6 基准：首层基座外径 15.08 m 与环壁厚 4.08 m', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const base = part(model, 'Order I / ashlar wall and entrance jambs');
    const b = bboxOf(base);
    const diameter = (b.max.z - b.min.z) * 8;
    assert.ok(Math.abs(diameter - 15.08) < .05,
      `Fig.6 BASAMENTO outer diameter 15.08 m, measured ${diameter.toFixed(3)}`);
    const radial = pisaRadialRange(base);
    assert.ok(Math.abs(radial.min - 3.46) < .02, `inner radius ${radial.min.toFixed(3)} vs 3.46`);
    assert.ok(Math.abs(radial.max - 7.54) < .02, `outer radius ${radial.max.toFixed(3)} vs 7.54`);
    assert.ok(Math.abs((radial.max - radial.min) - 4.08) < .02,
      `Order I ashlar ring thickness ${(radial.max - radial.min).toFixed(3)} vs 4.08`);
  } finally {
    model.dispose();
  }
});

test('图6 基准：六层步道宽逐层 1.985/1.975/1.935/1.980/1.895/2.490 m', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const expected = [1.985, 1.975, 1.935, 1.980, 1.895, 2.490];
    for (let i = 0; i < 6; i++) {
      const walk = part(model, `Order ${i + 2} / walkway, cornice and gallery vault`);
      const wall = part(model, `Order ${i + 2} / stair drum and gallery opening`);
      const width = pisaRadialRange(walk).max - pisaRadialRange(wall).max;
      assert.ok(Math.abs(width - expected[i]) < .05,
        `Order ${i + 2} Fig.6 walkway ${width.toFixed(3)} vs ${expected[i]}`);
    }
  } finally {
    model.dispose();
  }
});

test('图6 基准：六层内筒净径 7.50→7.65 m 逐层递增', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const expected = [7.50, 7.53, 7.57, 7.59, 7.62, 7.65];
    const measured: number[] = [];
    for (let i = 0; i < 6; i++) {
      const wall = part(model, `Order ${i + 2} / stair drum and gallery opening`);
      const bore = pisaRadialRange(wall).min * 2;
      measured.push(bore);
      assert.ok(Math.abs(bore - expected[i]) < .015,
        `Order ${i + 2} Fig.6 inner clear diameter ${bore.toFixed(3)} vs ${expected[i]}`);
    }
    for (let i = 1; i < 6; i++) {
      assert.ok(measured[i] > measured[i - 1], 'Fig.6 inner clear diameter rises I→VI');
    }
  } finally {
    model.dispose();
  }
});

test('图6 基准：I–V 层内筒壁厚 2.69/2.60/2.49/2.51/2.49 m', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const expected = [2.69, 2.60, 2.49, 2.51, 2.49];
    for (let i = 0; i < 5; i++) {
      const wall = part(model, `Order ${i + 2} / stair drum and gallery opening`);
      const radial = pisaRadialRange(wall);
      const thickness = radial.max - radial.min;
      assert.ok(Math.abs(thickness - expected[i]) < .02,
        `Order ${i + 2} Fig.6 drum wall thickness ${thickness.toFixed(3)} vs ${expected[i]}`);
    }
    // 图6 未标 VI 层壁厚：只锁住它未被悄悄当成已知值（外皮仍 6.31 m）。
    const top = part(model, 'Order 7 / stair drum and gallery opening');
    assert.ok(Math.abs(pisaRadialRange(top).max - 6.31) < .02,
      'VI drum exterior stays at the unlabelled 6.31 m value');
  } finally {
    model.dispose();
  }
});

test('入口三组浮雕：门左、门右与右上归港两船/塔楼', () => {
  const model = buildArchitectureModel('pisa-tower');
  try {
    const relief = part(model, 'Order I / entrance reliefs');
    assert.equal(relief.userData.reliefGroups, 3);
    assert.deepEqual(relief.userData.subjects,
      ['bear-dragon-goat', 'bear-dragon-bull', 'ships-tower']);
    assert.ok(relief.geometry.getAttribute('position').count > 500,
      'three carved relief groups are real geometry, not a label');
    const pos = relief.geometry.getAttribute('position');
    let low = 0;
    let upper = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > .70) upper++;
      else low++;
    }
    assert.ok(low > 200 && upper > 100, 'two low reliefs + one above-right relief');

    // Builder azimuths: viewer-left jamb 5.0°, right jamb 19.1°, above-right wall 19.0°.
    const probes = [
      { az: 5.0 * Math.PI / 180, y: .435 },
      { az: 19.1 * Math.PI / 180, y: .435 },
      { az: 19.0 * Math.PI / 180, y: .834 },
    ];
    for (const [i, probe] of probes.entries()) {
      const centre = pisaLeanFrame(probe.y).x;
      const d = firstHit(relief, probe.az, probe.y, centre, 0);
      assert.ok(d > .8 && d < 1.15, `relief group ${i} is hit near the wall (d=${d.toFixed(3)})`);
    }
    // The door opening itself stays clear: a ray through the doorway reaches the leaves.
    const doorHit = firstHit(relief, Math.PI / 15, .30, pisaLeanFrame(.30).x, 0);
    assert.equal(doorHit, Infinity, 'the reliefs do not block the portal opening');
  } finally {
    model.dispose();
  }
});
