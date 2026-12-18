import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 上海中心大厦（632 m）现实细节回归测试。
 *
 * 依据（详见 artifacts/landmarks/local/fidelity-20261218/shanghai-tower/audit.md）：
 * - 仓库实景照片 local/cn-modern/shanghai-front.jpg、shanghai-high.jpg；
 * - Gensler《Shanghai Tower》项目页（632 m、双层幕墙、空中花园、270 台风力发电机）；
 * - Gensler《Shanghai Tower Facade Design Process》、同济《上海中心大厦之建筑与结构》
 *   （120° 旋转、约 55% 收分、95° V 形缺口、9 个分区、30 m × 30 m 核心筒）；
 * - 上海中心官网《“上海中心”深度解读②》（双层幕墙只在避难与设备层相接，8 个中庭、
 *   9 个垂直分区、每区 12–15 层、21 个空中花园）；
 * - 《Architectural Record》“Shanghai Tower”（21 atria、270 wind turbines、8 根巨型柱、
 *   1000 吨阻尼器、9 个 zone）、上海发布/解放日报等 270 台 3 组 × 90 台的记录。
 * 所有测量都从 buildArchitectureModel('shanghai-tower') 生成的 THREE 对象上取得。
 */

const PREFIX = 'shanghai-tower:';
const UNIT = 0.015; // 1 u = 100 m / 1.5
const toMetres = (u: number) => u / UNIT;

type Vec = { x: number; y: number; z: number };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('shanghai-tower');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function vertices(mesh: THREE.Mesh): Vec[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: Vec[] = [];
  for (let i = 0; i < pos.count; i++) {
    out.push({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) });
  }
  return out;
}

function triangles(mesh: THREE.Mesh): number {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

function wsBox(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function radiusOf(v: Vec): number {
  return Math.hypot(v.x, v.z);
}

function angleDeg(v: Vec): number {
  return (Math.atan2(v.z, v.x) * 180) / Math.PI;
}

function normDeg(a: number): number {
  return ((a % 360) + 360) % 360;
}

function deltaDeg(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

/** Outer-skin bottom ring, deduplicated by azimuth (the mesh closes its seam at θ=2π). */
function bottomRing(skin: THREE.Mesh): Array<{ a: number; r: number; x: number; z: number }> {
  const map = new Map<number, Vec>();
  for (const v of vertices(skin)) {
    if (Math.abs(v.y) > 1e-4) continue;
    const a = normDeg(angleDeg(v));
    map.set(Number(a.toFixed(2)), v);
  }
  return [...map.entries()]
    .map(([a, v]) => ({ a, r: radiusOf(v), x: v.x, z: v.z }))
    .sort((p, q) => p.a - q.a);
}

/** 5°-binned radial profile of the bottom ring. */
function bottomProfile(): number[] {
  let out: number[] = [];
  withModel((model) => {
    const skin = part(model, 'c05-outer-twisting-curtain-wall');
    const ring = bottomRing(skin);
    out = new Array(72).fill(0);
    for (const q of ring) {
      const bin = Math.round(q.a / 5) % 72;
      out[bin] = Math.max(out[bin], q.r);
    }
  });
  return out;
}

test('632.0 m 总高与 36.9 m 五层裙房在同一 0.015 比例尺下对齐', () => {
  withModel((model) => {
    const full = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y - 9.48) < 0.05, `632 m 应约 9.48 u，实测 ${full.y.toFixed(4)}`);
    const podium = part(model, 'c02-five-story-curved-podium');
    const podiumTop = wsBox(podium).max.y;
    assert.ok(Math.abs(podiumTop - 0.5535) < 0.01, `36.9 m 裙房顶应约 0.5535 u，实测 ${podiumTop.toFixed(4)}`);
    assert.ok(Math.abs(full.y / podiumTop - 632 / 36.9) < 0.5, '总高/裙房高之比应贴合 632:36.9');
    const podiumWidth = wsBox(podium).getSize(new THREE.Vector3()).x;
    assert.ok(podiumWidth > 2.2, `裙房平面应明显大于塔身，实测宽 ${podiumWidth.toFixed(3)} u`);
  });
});

test('塔底为三瓣圆角三角形：三个叶瓣相隔 120°，只有一个被 V 形槽切深', () => {
  const bins = bottomProfile();
  const peaks: number[] = [];
  for (let i = 0; i < 72; i++) {
    if (bins[i] > bins[(i + 71) % 72] + 0.0005 && bins[i] > bins[(i + 1) % 72] + 0.0005) peaks.push(i * 5);
  }
  assert.equal(peaks.length, 3, `应恰好三个圆角叶瓣，实际峰值在 ${peaks.join(', ')}°`);
  peaks.sort((a, b) => a - b);
  const expected = [0, 120, 240];
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(deltaDeg(peaks[i], expected[i])) <= 5, `第 ${i + 1} 个叶瓣应近 ${expected[i]}°`);
  }
  const peakRadii = peaks.map((a) => bins[Math.round(a / 5) % 72]);
  assert.ok(Math.max(...peakRadii) / Math.min(...peakRadii) < 1.01, '三个叶瓣应等半径（120° 三重对称）');
  // 单个 V 形槽在 60° 方向切得最深；其余两个叶瓣谷底保留圆角三角的浅凹。
  assert.equal(bins.indexOf(Math.min(...bins)), 12, '最深凹点应在 60°');
  assert.ok(bins[12] / Math.max(...bins) < 0.65, `V 槽底半径 ${bins[12].toFixed(3)} 应明显小于叶瓣顶 ${bins[0].toFixed(3)}`);
  assert.ok(bins[12] < bins[36] * 0.9 && bins[12] < bins[60] * 0.9, '只有 60° 的槽被切深，另两处谷底不能同深');
});

test('外幕墙从塔底到塔顶连续顺时针扭转约 120°，槽脊方位随高度线性变化', () => {
  withModel((model) => {
    const skin = part(model, 'c05-outer-twisting-curtain-wall');
    const pts = vertices(skin);
    const centers: number[] = [];
    const angles: number[] = [];
    for (let k = 0; k < 10; k++) {
      const yc = 0.4 + k * 0.92;
      const band = pts.filter((p) => Math.abs(p.y - yc) < 0.22);
      assert.ok(band.length > 50, `高度 ${yc} 处应有外皮顶点`);
      let lowest = band[0];
      for (const p of band) if (radiusOf(p) < radiusOf(lowest)) lowest = p;
      centers.push(yc);
      angles.push(angleDeg(lowest));
    }
    // 展开角度，去掉 ±180° 环绕
    const unwrapped = [angles[0]];
    for (let i = 1; i < angles.length; i++) {
      unwrapped.push(unwrapped[i - 1] + deltaDeg(angles[i - 1], angles[i]));
    }
    for (let i = 1; i < unwrapped.length; i++) {
      assert.ok(unwrapped[i] < unwrapped[i - 1], '槽脊方位应随高度单调减小（顺时针）');
    }
    const mx = centers.reduce((s, v) => s + v, 0) / centers.length;
    const my = unwrapped.reduce((s, v) => s + v, 0) / unwrapped.length;
    let num = 0;
    let den = 0;
    for (let i = 0; i < centers.length; i++) {
      num += (centers[i] - mx) * (unwrapped[i] - my);
      den += (centers[i] - mx) ** 2;
    }
    const slope = num / den;
    let maxResidual = 0;
    for (let i = 0; i < centers.length; i++) {
      maxResidual = Math.max(maxResidual, Math.abs(unwrapped[i] - (my + slope * (centers[i] - mx))));
    }
    const twist = slope * 9.48;
    assert.ok(twist < -110 && twist > -132, `拟合总扭转应约 −120°，实测 ${twist.toFixed(1)}°`);
    assert.ok(maxResidual < 1.8, `槽脊应连续线性扭转，最大残差 ${maxResidual.toFixed(2)}°`);
  });
});

test('外皮线宽自底部向顶部收分至底部的 55%（同济 / Gensler 口径）', () => {
  withModel((model) => {
    const pts = vertices(part(model, 'c05-outer-twisting-curtain-wall'));
    const bottom = pts.filter((p) => p.y < 0.05);
    const top = pts.filter((p) => p.y > 9.25);
    const rBottom = Math.max(...bottom.map(radiusOf));
    const rTop = Math.max(...top.map(radiusOf));
    const ratio = rTop / rBottom;
    assert.ok(ratio > 0.52 && ratio < 0.58, `顶部线宽/底部线宽应约 0.55，实测 ${ratio.toFixed(3)}`);
    assert.ok(bottom.length > 100 && top.length > 100, '上下端应有足够外皮采样点');
  });
});

test('V 形槽是尖锐折线深槽：底环实测开口约 95°、槽深约 24%', () => {
  withModel((model) => {
    const skin = part(model, 'c05-outer-twisting-curtain-wall');
    const ring = bottomRing(skin);
    assert.equal(ring.length, 144, '底环应有 144 个方位采样');
    let apex = 0;
    for (let i = 1; i < ring.length; i++) if (ring[i].r < ring[apex].r) apex = i;
    const n = ring.length;
    let left = apex;
    for (let step = 0; step < n; step++) {
      const next = (left - 1 + n) % n;
      if (ring[next].r - ring[left].r > 0.02) left = next;
      else break;
    }
    let right = apex;
    for (let step = 0; step < n; step++) {
      const next = (right + 1) % n;
      if (ring[next].r - ring[right].r > 0.02) right = next;
      else break;
    }
    assert.ok(left !== apex && right !== apex, '应从槽底向两侧找到折线槽边');
    const a = ring[apex];
    const l = ring[left];
    const r = ring[right];
    const vl = new THREE.Vector2(l.x - a.x, l.z - a.z);
    const vr = new THREE.Vector2(r.x - a.x, r.z - a.z);
    const opening = (vl.angleTo(vr) * 180) / Math.PI;
    assert.ok(opening > 80 && opening < 110, `V 形槽平面开口应约 95°，实测 ${opening.toFixed(1)}°`);
    const halfSpanL = Math.abs(deltaDeg(a.a, l.a));
    const halfSpanR = Math.abs(deltaDeg(a.a, r.a));
    assert.ok(Math.abs(halfSpanL - halfSpanR) < 3, `V 槽应左右对称（${halfSpanL.toFixed(1)}° / ${halfSpanR.toFixed(1)}°）`);
    const depth = 1 - a.r / ((l.r + r.r) / 2);
    assert.ok(depth > 0.15 && depth < 35 / 100, `V 槽深度应约 24%，实测 ${(depth * 100).toFixed(1)}%`);
    // 线性折线：槽内半径 |δ| 应线性收向槽底（不是余弦软凹）。
    const apexAngle = a.a;
    const notchPoints = ring
      .filter((q) => Math.abs(deltaDeg(q.a, apexAngle)) <= Math.min(halfSpanL, halfSpanR) + 0.1)
      .map((q) => ({ dx: Math.abs(deltaDeg(q.a, apexAngle)), r: q.r }));
    const sx = notchPoints.reduce((s, q) => s + q.dx, 0);
    const sy = notchPoints.reduce((s, q) => s + q.r, 0);
    const sxx = notchPoints.reduce((s, q) => s + q.dx * q.dx, 0);
    const sxy = notchPoints.reduce((s, q) => s + q.dx * q.r, 0);
    const count = notchPoints.length;
    const k = (count * sxy - sx * sy) / (count * sxx - sx * sx);
    const b = (sy - k * sx) / count;
    const maxLinearError = Math.max(...notchPoints.map((q) => Math.abs(q.r - (k * q.dx + b))));
    assert.ok(maxLinearError < 0.02, `槽内半径应贴近直线剖面，最大残差 ${maxLinearError.toFixed(4)} u`);
  });
});

test('双层幕墙：外层为半透明、双面、低粗糙度玻璃，与内层深色玻璃之间留有中庭空腔', () => {
  withModel((model) => {
    const outer = part(model, 'c05-outer-twisting-curtain-wall');
    const mat = outer.material as THREE.MeshStandardMaterial;
    assert.equal(mat.transparent, true, '外幕墙必须是透明玻璃');
    assert.ok(mat.opacity > 0.5 && mat.opacity < 0.9, `外幕墙半透明度应约 0.74，实测 ${mat.opacity}`);
    assert.equal(mat.side, THREE.DoubleSide, '外幕墙应双面可见');
    assert.ok(mat.roughness < 0.25 && mat.metalness > 0.2, '外幕墙应为低粗糙度玻璃质感');
    const inner = part(model, 'c03-nine-stacked-inner-cylinders');
    const innerMat = inner.material as THREE.MeshStandardMaterial;
    assert.notEqual(innerMat.color.getHex(), mat.color.getHex(), '内外幕墙应是两种颜色/材质');
    const pts = vertices(outer);
    const inn = vertices(inner);
    // 内层圆柱只在区段上下端设置顶点，因此取实际的区段环高。
    for (const yc of [1.933, 5.64]) {
      const o = pts.filter((p) => Math.abs(p.y - yc) < 0.12);
      const i = inn.filter((p) => Math.abs(p.y - yc) < 0.12);
      assert.ok(o.length && i.length, `高度 ${yc} 处应有内外皮顶点`);
      const gap = Math.max(...o.map(radiusOf)) - Math.max(...i.map(radiusOf));
      assert.ok(gap > 0.05, `高度 ${yc} 处内外幕墙应有空腔，实测间隙 ${gap.toFixed(3)} u`);
      assert.ok(gap < 0.4, `高度 ${yc} 处空腔不应大到失真，实测 ${gap.toFixed(3)} u`);
    }
  });
});

test('九个竖直社区：9 段等径圆柱逐段收小，形成 9 个清晰台阶', () => {
  withModel((model) => {
    const zone = part(model, 'c03-nine-stacked-inner-cylinders');
    const pts = vertices(zone);
    const groups = new Map<number, Vec[]>();
    for (const p of pts) {
      const r = Number(radiusOf(p).toFixed(3));
      if (r < 0.05) continue;
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r)!.push(p);
    }
    assert.equal(groups.size, 9, `内层应恰好 9 段不同半径的圆柱，实测 ${groups.size} 种半径`);
    const ordered = [...groups.entries()]
      .map(([r, vs]) => ({ r, meanY: vs.reduce((s, v) => s + v.y, 0) / vs.length, vs }))
      .sort((a, b) => a.meanY - b.meanY);
    for (let i = 1; i < ordered.length; i++) {
      assert.ok(ordered[i].r < ordered[i - 1].r, '九个分区圆柱的直径应随高度逐段收小');
    }
    assert.equal(zone.userData.zoneCount, 9);
    assert.ok(Array.isArray(zone.userData.zoneDiametersMetres) && zone.userData.zoneDiametersMetres.length === 9);
    // 最下面一个分区必须是「等径圆柱」：同一半径贯穿该分区（不是锥面）。
    const lowest = ordered[0];
    const ys = lowest.vs.map((v) => v.y);
    const span = Math.max(...ys) - Math.min(...ys);
    assert.ok(span > 0.7, `第一分区圆柱应竖直等高，实测半径贯穿仅 ${span.toFixed(3)} u`);
    assert.ok(Math.max(...lowest.vs.map(radiusOf)) - Math.min(...lowest.vs.map(radiusOf)) < 0.002, '同一分区顶部与底部半径应相等');
  });
});

test('30 m × 30 m 混凝土核心筒竖直贯穿，不随外幕墙旋转或收分', () => {
  withModel((model) => {
    const core = part(model, 'c04-central-core-and-crown-deck');
    const box = wsBox(core);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(Math.abs(toMetres(size.x) - 30) < 1, `核心筒平面宽应 30 m，实测 ${toMetres(size.x).toFixed(1)} m`);
    assert.ok(Math.abs(toMetres(size.z) - 30) < 1, `核心筒平面深应 30 m，实测 ${toMetres(size.z).toFixed(1)} m`);
    assert.ok(toMetres(size.y) > 560, '核心筒应竖直贯穿至塔冠，而非只做底部一段');
    const pts = vertices(core);
    for (const [label, filter] of [
      ['底段', (y: number) => y < 0.5],
      ['顶段', (y: number) => y > 8.2],
    ] as Array<[string, (y: number) => boolean]>) {
      const seg = pts.filter((p) => filter(p.y));
      const w = Math.max(...seg.map((p) => p.x)) - Math.min(...seg.map((p) => p.x));
      assert.ok(Math.abs(toMetres(w) - 30) < 1, `${label}核心筒宽度应约 30 m，实测 ${toMetres(w).toFixed(1)} m`);
    }
  });
});

test('九道空中花园/避难设备腰带位于九个分区顶部，深色百叶带环绕全塔', () => {
  withModel((model) => {
    const belt = part(model, 'c10-sky-garden-louver-belts');
    assert.equal(belt.userData.skyGardenBeltCount, 9);
    const ys = [...new Set(vertices(belt).map((p) => p.y.toFixed(3)))]
      .map(Number)
      .sort((a, b) => a - b);
    assert.equal(ys.length, 18, '每道腰带应为上下两条边，共 18 个 y 层');
    const centers: number[] = [];
    for (let i = 0; i < ys.length; i += 2) centers.push((ys[i] + ys[i + 1]) / 2);
    assert.equal(centers.length, 9);
    for (let i = 1; i < centers.length; i++) {
      assert.ok(Math.abs(centers[i] - centers[i - 1] - 0.9267) < 0.003, `九区腰带应等距（实测间距 ${(centers[i] - centers[i - 1]).toFixed(4)}）`);
    }
    assert.ok(Math.abs(centers[0] - (0.08 + 0.9267)) < 0.003, '第一道腰带应在第一区顶部');
    const mat = belt.material as THREE.MeshStandardMaterial;
    const lum = 0.2126 * mat.color.r + 0.7152 * mat.color.g + 0.0722 * mat.color.b;
    assert.ok(lum < 0.3, '空中花园/设备腰带应为深色百叶，不是白色装饰线');
    // 每条带都绕满一周：检查方位角覆盖
    const az = new Set(vertices(belt).map((p) => Math.round(normDeg(angleDeg(p)) / 5) % 72));
    assert.equal(az.size, 72, '九道腰带都应环绕 360° 外幕墙');
  });
});

test('128 道楼层窗间墙环：层高约 4.3 m，从 36.9 m 裙房顶排到约 581 m', () => {
  withModel((model) => {
    const rings = part(model, 'c09-hundred-twenty-eight-floor-spandrels');
    assert.equal(rings.userData.floorRingCount, 128);
    const ys = [...new Set(vertices(rings).map((p) => p.y.toFixed(3)))]
      .map(Number)
      .sort((a, b) => a - b);
    assert.equal(ys.length, 256, '每条楼层窗间墙环上下各有 1 个 y 层，共 256 层');
    const centers: number[] = [];
    for (let i = 0; i < ys.length; i += 2) {
      assert.ok(Math.abs(ys[i + 1] - ys[i] - 0.01) < 0.0015, '每条窗间墙环厚度应约 0.01 u（0.67 m）');
      centers.push((ys[i] + ys[i + 1]) / 2);
    }
    assert.equal(centers.length, 128, '应有 128 道楼层窗间墙环');
    const spacing = (centers[127] - centers[0]) / 127;
    assert.ok(Math.abs(toMetres(spacing) - 4.3) < 0.2, `标准层间距应约 4.3 m，实测 ${toMetres(spacing).toFixed(2)} m`);
    assert.ok(Math.abs(toMetres(centers[0]) - 37.2) < 1, '首道窗间墙环应位于 36.9 m 裙房顶附近');
    assert.ok(Math.abs(toMetres(centers[127]) - 581.7) < 3, '末道窗间墙环应在约 581 m（冠部之前）');
  });
});

test('36 道螺旋主竖梃 + 3 道 V 槽脊线，构成扭转幕墙的竖向铝合金骨架', () => {
  withModel((model) => {
    const ribs = part(model, 'c06-helical-curtain-mullions-and-spandrels');
    assert.equal(ribs.userData.helicalFinCount, 36);
    assert.equal(ribs.userData.strakeRibCount, 3);
    const mat = ribs.material as THREE.MeshStandardMaterial;
    assert.ok(mat.metalness > 0.5 && mat.roughness < 0.5, '竖梃应为拉丝铝合金');
    assert.ok(triangles(ribs) > 20000, '螺旋竖梃应有足够几何密度以读成连续线');
    const b = wsBox(ribs);
    assert.ok(b.max.y > 9.45 && b.min.y < 0.05, '螺旋竖梃应贯穿全塔高度');
    assert.ok(vertices(ribs).length > 50000, '36 道竖梃应有连续的分段几何，而不是几根简化线');
  });
});

test('塔冠斜口：外皮顶缘高差 0.72 u ≈ 48 m，最高点位于 260° 方位', () => {
  withModel((model) => {
    const skin = part(model, 'c05-outer-twisting-curtain-wall');
    const bins = new Array(72).fill(-Infinity);
    for (const p of vertices(skin)) {
      if (p.y < 8.2) continue;
      const bin = Math.round(normDeg(angleDeg(p)) / 5) % 72;
      bins[bin] = Math.max(bins[bin], p.y);
    }
    const filled = bins.filter((v) => v > 0);
    assert.equal(filled.length, 72, '斜口顶缘应环绕全塔，不应只有一侧');
    const maxY = Math.max(...filled);
    const minY = Math.min(...filled);
    assert.ok(Math.abs(maxY - minY - 0.72) < 0.03, `顶缘高差应 48 m（0.72 u），实测 ${(maxY - minY).toFixed(3)} u`);
    const hi = bins.indexOf(maxY) * 5;
    const lo = bins.indexOf(minY) * 5;
    assert.ok(Math.abs(deltaDeg(hi, 260)) <= 10, `最高点应在 260° 方位（实测 ${hi}°）`);
    assert.ok(Math.abs(deltaDeg(lo, 80)) <= 10, `最低点应在 80° 方位（实测 ${lo}°）`);
    assert.ok(Math.abs(maxY - 9.48) < 0.02, '最高点应到 632 m');
  });
});

test('塔冠顶部是封闭斜屋面盖板（24 道径向立缝），不再是开敞碗口', () => {
  withModel((model) => {
    const cap = part(model, 'c08-crown-oblique-roof-cap');
    assert.equal(cap.userData.roofCapSeamCount, 24);
    const pts = vertices(cap);
    const radii = pts.map(radiusOf);
    assert.ok(Math.min(...radii) < 0.005, '盖板必须收拢到中心（有 r≈0 的顶点），才是封闭顶');
    assert.ok(Math.max(...radii) > 0.3, '盖板应伸展到斜口边缘');
    const b = wsBox(cap);
    assert.ok(b.min.y > 8.7 && b.max.y < 9.5, '盖板应位于塔冠斜口高度内');
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 360;
      const near = pts.some((p) => Math.abs(deltaDeg(angleDeg(p), a)) < 2 && radiusOf(p) > 0.2);
      assert.ok(near, `缺少方位 ${a.toFixed(0)}° 的径向屋面立缝`);
    }
    assert.ok(triangles(cap) >= 96, '屋面盖板应有足够面数以贴合斜口');
  });
});

test('塔冠百叶灯笼：72 道竖梃 × 6 行方形开口，环绕斜口顶带', () => {
  withModel((model) => {
    const grid = part(model, 'c08-crown-lantern-louver-grid');
    assert.equal(grid.userData.louverRowCount, 6);
    assert.equal(grid.userData.louverBayCount, 72);
    const pts = vertices(grid);
    const az = new Set(pts.map((p) => Math.round(normDeg(angleDeg(p)) / 5) % 72));
    assert.equal(az.size, 72, '灯笼格栅应环绕 360°');
    const b = wsBox(grid);
    assert.ok(b.min.y > 8.2 && b.max.y < 9.5, '灯笼格栅应位于 8.3–9.46 u 的塔冠顶带');
    assert.ok(b.min.y < 8.6 && b.max.y > 9.4, '灯笼格栅应沿斜口跨越约 1 u 的高差');
    const recess = part(model, 'c08-crown-lantern-recess');
    const rm = recess.material as THREE.MeshStandardMaterial;
    const lum = 0.2126 * rm.color.r + 0.7152 * rm.color.g + 0.0722 * rm.color.b;
    assert.ok(lum < 0.3, '灯笼开口背景应为深色凹进面，才能读出方形开口');
    assert.ok(wsBox(recess).max.y - wsBox(recess).min.y > 0.8, '灯笼凹进带应共享斜口高差');
  });
});

test('塔冠三处风机开口：270 台风力发电机分为 3 组、每组 90 台，位于 8.3–9.15 u', () => {
  withModel((model) => {
    const turbines = part(model, 'c08-crown-270-wind-turbines');
    assert.equal(turbines.userData.windTurbineCount, 270);
    assert.equal(turbines.userData.turbineGroupCount, 3);
    assert.equal(turbines.userData.turbinesPerGroup, 90);
    const pts = vertices(turbines);
    assert.equal(pts.length, 270 * 40, '每台 6 边圆筒风机 40 个顶点，实际应恰好 270 台');
    const ys = pts.map((p) => p.y);
    assert.ok(Math.min(...ys) > 8.3 && Math.max(...ys) < 9.2, '风机应全部挂在 8.3–9.15 u 的塔冠风机开口带');
    // 3 组之间的方位空隙：把每个顶点的方位排序，>8° 的空隙应恰好 3 个。
    const az = pts.map((p) => normDeg(angleDeg(p))).sort((a, b) => a - b);
    let gaps = 0;
    for (let i = 0; i < az.length; i++) {
      const next = i + 1 < az.length ? az[i + 1] : az[0] + 360;
      if (next - az[i] > 8) gaps++;
    }
    assert.equal(gaps, 3, '270 台风机应形成 3 个相隔的塔冠开口组');
    const bays = part(model, 'c08-crown-three-turbine-bays');
    assert.equal(bays.userData.openingCount, 3);
    assert.ok(wsBox(bays).min.y > 8.2 && wsBox(bays).max.y < 9.2, '三处风机开口应位于塔冠');
  });
});

test('金色曲面裙房外壳：约 120° 弧段的金色金属板与竖向分缝，独立于玻璃裙房之外', () => {
  withModel((model) => {
    const gold = part(model, 'c01-podium-gold-sweeping-shell');
    const mat = gold.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '裙房外壳应为金色（R>G>B）');
    assert.ok(mat.metalness > 0.5 && mat.roughness < 0.5, '金色外壳应为低粗糙金属板');
    const pts = vertices(gold);
    const angles = pts.map((p) => (Math.atan2(p.z - 0.08, p.x - 0.16) * 180) / Math.PI);
    const span = Math.max(...angles) - Math.min(...angles);
    assert.ok(span > 110 && span < 140, `金色外壳应包住约 120° 的裙房弧段，实测 ${span.toFixed(1)}°`);
    const b = wsBox(gold);
    assert.ok(b.max.y < 0.5535 + 0.01, '金色外壳应止于 36.9 m 裙房顶以下');
    assert.ok(b.min.y < 0.12 && b.max.y > 0.5, '金色外壳应从广场面一直升到裙房顶部');
    const joints = part(model, 'c01-podium-gold-panel-joints');
    assert.ok(vertices(joints).length > 300, '金色外壳应有竖向分缝压条');
  });
});

test('裙房五层楼板腰带与金属屋顶压顶齐全，压顶悬挑于玻璃裙房之外', () => {
  withModel((model) => {
    const bands = part(model, 'c02-podium-five-floor-slab-bands');
    const ys = [...new Set(vertices(bands).map((p) => p.y.toFixed(3)))].map(Number).sort((a, b) => a - b);
    assert.equal(ys.length, 10, '5 层楼板腰带应有 10 个 y 层');
    const centers = ys.filter((_, i) => i % 2 === 0);
    assert.equal(centers.length, 5);
    for (let i = 1; i < centers.length; i++) {
      assert.ok(centers[i] > centers[i - 1] + 0.05, '五层腰带应逐层升高');
    }
    const cowl = part(model, 'c02-podium-sweeping-metal-roof-cowl');
    const cb = wsBox(cowl);
    const glass = part(model, 'c02-five-story-curved-podium');
    const gb = wsBox(glass);
    assert.ok(cb.max.y > gb.max.y, '金属压顶应高过玻璃裙房顶');
    assert.ok(cb.getSize(new THREE.Vector3()).x > gb.getSize(new THREE.Vector3()).x, '压顶应向外悬挑出玻璃裙房');
    assert.ok(cb.max.y < 0.62, '压顶不应高过 36.9 m 口径太多');
  });
});

test('夜景：外幕墙与内筒在夜间被暖金色 emissive 激活，白天回到低强度', () => {
  withModel((model) => {
    const outer = part(model, 'c05-outer-twisting-curtain-wall').material as THREE.MeshStandardMaterial;
    const inner = part(model, 'c03-nine-stacked-inner-cylinders').material as THREE.MeshStandardMaterial;
    model.applyNightGlow(0);
    const dayOuter = outer.emissiveIntensity;
    const dayInner = inner.emissiveIntensity;
    assert.ok(dayOuter < 0.1 && dayInner < 0.1, '白天 emissive 强度应很低');
    model.applyNightGlow(1);
    assert.ok(outer.emissiveIntensity > dayOuter * 5, '夜间外幕墙暖光应明显增强');
    assert.ok(inner.emissiveIntensity > dayInner * 5, '夜间内筒暖光应明显增强');
    assert.equal(outer.emissive.getHexString(), 'ffd28a');
    assert.equal(inner.emissive.getHexString(), 'ffd28a');
    model.applyNightGlow(0);
    assert.ok(Math.abs(outer.emissiveIntensity - dayOuter) < 1e-6, '夜光关闭应能完整回到白天强度');
  });
});
