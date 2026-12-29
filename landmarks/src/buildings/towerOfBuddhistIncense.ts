import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, lathe, loftPlans, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 29. TOWER OF BUDDHIST INCENSE · SUMMER PALACE (颐和园佛香阁)
 *
 * 高度口径：A02（刘永庚等《颐和园佛香阁立面图近景摄影测量》，1984 摄影、1987 发表）
 * 阁身总高 36.415 m；自石台顶 2.10 u 起四段 10.225 / 7.555 / 5.975 / 12.660 m（L1–L3 各重檐檐口
 * 下沿、L4 宝顶顶，对位为推定）。2016 官方修复记 36.48 m 并列，不平均；总顶 5.7415 u = 57.415 m。
 * - 每面面阔三间，每层 24 根廊柱（8 根角柱 + 16 根间柱），三层共 72 根。
 * - 正面四匾：陡匾「佛香阁」；三层横匾「式延风教」（另说「式扬风教」）「气象昭回」「云外天香」。
 * - 顶层四重檐下为白色菱花小窗；平座为朱漆金雕栏板；檐下斗拱/檐椽为青绿彩画。
 * - 南面为菱形折返（两重八字）青石台阶，垂直 21 m，一路 114 级；护栏与台基顶缘为
 *    黄绿琉璃砖瓦菱格饰带（2025 年实景游记：「菱形步级楼梯，垂直高度21米」「护栏为琉璃砖瓦筑砌」）。
 * - 宝顶实景为鎏金宝瓶/宝珠（宽约上檐口径 1/10、高约 1/5，见 Wikimedia 实景照片像素比）。
 * Scale: 10 m = 1.0 world unit.
 */
const UNIT = 0.1;
const PLATFORM_H = 21.0 * UNIT; // 2.10
const PAVILION_H = 36.415 * UNIT; // 3.6415
const TOTAL_H = PLATFORM_H + PAVILION_H; // 5.7415

type Batch = THREE.BufferGeometry[];

function octPlan(radius: number, rotation = Math.PI / 8): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rotation + (i / 8) * Math.PI * 2;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

function evalOctRoofPt(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  side: number,
  u: number,
  v: number,
): Point {
  const rot = Math.PI / 8;
  const a0 = rot + (side / 8) * Math.PI * 2;
  const a1 = rot + ((side + 1) / 8) * Math.PI * 2;
  const edgeDist = Math.abs(u * 2 - 1);
  const r = THREE.MathUtils.lerp(bottomR, topR, v);
  const cornerFactor = Math.pow(edgeDist, 2.8) * Math.pow(1 - v, 2.2);
  const flare = 1 + 0.045 * cornerFactor;
  const x = THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * r * flare;
  const z = THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * r * flare;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.35) -
    sag * Math.sin(v * Math.PI) * (1 - 0.25 * v) +
    cornerLift * cornerFactor;
  return [x, y, z];
}

function octagonalRoofSurface(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  start = 0,
  end = 1,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uSteps = 14;
  const vSteps = 16;

  for (let side = 0; side < 8; side++) {
    const baseVertex = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = THREE.MathUtils.lerp(start, end, iv / vSteps);
        positions.push(...evalOctRoofPt(bottomR, topR, y0, y1, sag, cornerLift, side, u, v));
      }
    }

    const stride = vSteps + 1;
    for (let iu = 0; iu < uSteps; iu++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const i0 = baseVertex + iu * stride + iv;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildTowerOfBuddhistIncense(ctx: ArchitectureBuilderContext) {
  const stoneWall = stone(ctx, 0xa8a196, 0.86, 0.02, 'masonry');
  const darkBrick = stone(ctx, 0x6f6c68, 0.88, 0.02, 'masonry');
  const marbleTrim = stone(ctx, 0xe7dfd0, 0.56, 0.03, 'marble');
  const vermilion = stone(ctx, 0x9b2722, 0.54, 0.04, 'lacquer');
  const dougongTeal = stone(ctx, 0x225651, 0.62, 0.06, 'lacquer');
  const goldTile = stone(ctx, 0xc78e21, 0.39, 0.04, 'glazedCeramic');
  goldTile.side = THREE.DoubleSide;
  const greenTile = stone(ctx, 0x266c4b, 0.30, 0.16, 'glazedCeramic');
  greenTile.side = THREE.DoubleSide;
  const darkTimber = stone(ctx, 0x3b261d, 0.72, 0.04, 'timber');
  const goldFinial = stone(ctx, 0xe8be50, 0.22, 0.78, 'gildedMetal');
  const windowGlow = stone(ctx, 0x453525, 0.28, 0.12, 'architecturalGlass');
  // 实景：平座栏板为朱漆金雕云纹，檐下檐椽为青绿彩画，匾额为深蓝地金字。
  const carvedGilt = stone(ctx, 0xb78f4c, 0.58, 0.28, 'lacquer');
  const rafterTeal = stone(ctx, 0x1f5b55, 0.58, 0.06, 'lacquer');
  const plaqueBlue = stone(ctx, 0x152454, 0.48, 0.08, 'lacquer');
  const whiteLattice = stone(ctx, 0xe9e0ce, 0.5, 0.02, 'marble');
  const cypressGreen = stone(ctx, 0x2f5c34, 0.9, 0.0, 'masonry');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `tower-of-buddhist-incense:${name}`;
    return mesh;
  };

  const lerp = THREE.MathUtils.lerp;

  /** 沿八边形一条边的方向放一块矩形薄板（用于栏板、匾额、饰带、楹联）。 */
  const edgePlate = (
    p0: Plan,
    p1: Plan,
    u: number,
    y: number,
    span: number,
    height: number,
    depth: number,
  ) => {
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const length = Math.hypot(dx, dz) * span;
    const cx = lerp(p0[0], p1[0], u);
    const cz = lerp(p0[1], p1[1], u);
    return new THREE.BoxGeometry(length, height, depth)
      .rotateY(-Math.atan2(dz, dx))
      .translate(cx, y, cz);
  };

  /** 竖立面上的 45° 菱形琉璃花砖（黄绿相间嵌在墙缘与台阶踏面）。 */
  const diamondTile = (size: number, depth: number, rotY: number, x: number, y: number, z: number) =>
    new THREE.BoxGeometry(size, size, depth).rotateZ(Math.PI / 4).rotateY(rotY).translate(x, y, z);

  /** 回纹金线：外框 4 条 + 中心方心，贴于檐下红板。 */
  const addHuiwenMotif = (batch: Batch, p0: Plan, p1: Plan, u: number, y: number, w: number, h: number, depth: number) => {
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const cx = lerp(p0[0], p1[0], u);
    const cz = lerp(p0[1], p1[1], u);
    const tx = new THREE.Matrix4().makeRotationY(-Math.atan2(dz, dx)).setPosition(cx, y, cz);
    const t = Math.max(0.0035, h * 0.18);
    const local = (bw: number, bh: number, lx: number, ly: number) => {
      batch.push(new THREE.BoxGeometry(bw, bh, depth).translate(lx, ly, 0).applyMatrix4(tx));
    };
    local(w, t, 0, h / 2);
    local(w, t, 0, -h / 2);
    local(t, h, -w / 2, 0);
    local(t, h, w / 2, 0);
    local(w * 0.42, h * 0.42, 0, 0);
  };

  // ── 1. 21 m Battered Granite Terrace (方形收分高台) & Hillside Retaining Wings ──
  const podiumGeos: Batch = [];
  const trimGeos: Batch = [];
  const stairGeos: Batch = [];
  const giltAccents: Batch = [];
  const friezeGold: Batch = [];
  const friezeGreen: Batch = [];
  const stairTileGold: Batch = [];
  const stairTileGreen: Batch = [];

  podiumGeos.push(box(5.6, 0.14, 5.4, 0, 0.07, 0.55));

  const podBot = 3.60;
  const podTop = 2.92;
  const botRect: Plan[] = [
    [-podBot / 2, -podBot / 2],
    [podBot / 2, -podBot / 2],
    [podBot / 2, podBot / 2],
    [-podBot / 2, podBot / 2],
  ];
  const topRect: Plan[] = [
    [-podTop / 2, -podTop / 2],
    [podTop / 2, -podTop / 2],
    [podTop / 2, podTop / 2],
    [-podTop / 2, podTop / 2],
  ];
  podiumGeos.push(loftPlans(botRect, topRect, 0.14, PLATFORM_H - 0.08));
  podiumGeos.push(footprint(topRect, PLATFORM_H - 0.08, 0.08));

  // Stepped masonry stringcourses + corner granite ashlar quoin blocks along the 21 m battered terrace
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const w = lerp(podBot, podTop, t) + 0.04;
    const cy = 0.14 + t * (PLATFORM_H - 0.22);
    trimGeos.push(box(w, 0.045, w, 0, cy, 0));
    const qOff = w / 2 - 0.02;
    const qLen = i % 2 === 0 ? 0.22 : 0.15;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        trimGeos.push(box(qLen, 0.18, 0.12, sx * (qOff - qLen * 0.3), cy - 0.14, sz * qOff));
      }
    }
  }

  // 台基顶缘的黄绿琉璃菱格饰带（实景照片中紧贴汉白玉栏杆下方，两排错缝菱形花砖）
  {
    const friezeRadius = podTop / 2 + 0.012;
    const tilesPerRow = Math.floor(podTop / 0.068);
    for (let side = 0; side < 4; side++) {
      const angle = (side * Math.PI) / 2;
      const nx = Math.sin(angle);
      const nz = Math.cos(angle);
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < tilesPerRow; i++) {
          const off = (i + 0.5 + row * 0.5) * (podTop / tilesPerRow) - podTop / 2;
          const geo = diamondTile(
            0.044,
            0.018,
            angle,
            nx * friezeRadius + Math.cos(angle) * off,
            PLATFORM_H - 0.1 + row * 0.052,
            nz * friezeRadius - Math.sin(angle) * off,
          );
          ((i + row) % 2 === 0 ? friezeGold : friezeGreen).push(geo);
        }
      }
    }
  }

  // Carved marble balustrade around top of the 21 m platform (望柱 with lotus finials, 栏板 panels, 螭首 drains)
  const paraW = podTop + 0.06;
  const paraH = 0.18;
  trimGeos.push(box(paraW + 0.06, 0.065, paraW + 0.06, 0, PLATFORM_H + 0.015, 0));
  const addPlatformRail = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    count: number,
    outX: number,
    outZ: number,
    baseY: number = PLATFORM_H,
    withSpouts = true,
  ) => {
    for (let k = 0; k <= count; k++) {
      const f = k / count;
      const px = lerp(x0, x1, f);
      const pz = lerp(z0, z1, f);
      trimGeos.push(
        box(0.052, paraH + 0.05, 0.052, px, baseY + paraH * 0.5 + 0.05, pz),
        sphere(0.028, px, baseY + paraH + 0.09, pz, 8, 6),
      );
      if (withSpouts) {
        trimGeos.push(
          // Projecting stone drain spout (螭首)
          box(outX ? 0.11 : 0.032, 0.028, outZ ? 0.11 : 0.032, px + outX * 0.075, baseY - 0.01, pz + outZ * 0.075),
        );
      }
      if (k < count) {
        const nx = lerp(x0, x1, (k + 1) / count);
        const nz = lerp(z0, z1, (k + 1) / count);
        const mx = (px + nx) * 0.5;
        const mz = (pz + nz) * 0.5;
        const len = Math.hypot(nx - px, nz - pz);
        const isX = Math.abs(nx - px) > Math.abs(nz - pz);
        trimGeos.push(
          box(isX ? len : 0.038, 0.028, isX ? 0.038 : len, mx, baseY + 0.05, mz),
          box(isX ? len - 0.03 : 0.022, 0.095, isX ? 0.022 : len - 0.03, mx, baseY + 0.115, mz),
          box(isX ? len : 0.044, 0.028, isX ? 0.044 : len, mx, baseY + 0.185, mz),
        );
      }
    }
  };
  const edge = paraW / 2 - 0.04;
  addPlatformRail(-edge, -edge, edge, -edge, 6, 0, -1);
  addPlatformRail(edge, -edge, edge, edge, 6, 1, 0);
  addPlatformRail(-edge, -edge, -edge, edge, 6, -1, 0);
  // 南面留出菱形台阶的登台口（正对梯形踏跺顶端）
  addPlatformRail(-edge, edge, -0.36, edge, 3, 0, 1);
  addPlatformRail(0.36, edge, edge, edge, 3, 0, 1);

  // East & West battered hillside retaining wings
  for (const sx of [-1, 1]) {
    const wingBot: Plan[] = [
      [sx * 1.65, -0.55],
      [sx * 2.68, -0.45],
      [sx * 2.68, 0.95],
      [sx * 1.65, 1.35],
    ];
    const wingTop: Plan[] = [
      [sx * 1.45, -0.45],
      [sx * 2.48, -0.35],
      [sx * 2.48, 0.72],
      [sx * 1.45, 1.05],
    ];
    if (sx < 0) {
      wingBot.reverse();
      wingTop.reverse();
    }
    podiumGeos.push(loftPlans(wingBot, wingTop, 0.14, PLATFORM_H * 0.62));
    podiumGeos.push(footprint(wingTop, PLATFORM_H * 0.62, 0.06));
    trimGeos.push(
      box(1.06, 0.11, 0.09, sx * 1.98, PLATFORM_H * 0.62 + 0.08, 0.74),
      box(0.08, 0.18, 0.08, sx * 2.46, PLATFORM_H * 0.62 + 0.12, 0.74),
    );
  }

  // 背面台地高差：两侧挡墙向北坡延伸，内高外低两级收分石台（照片只能核到相对高差，宽度为估算）
  // 内级最高 1.365u 接续原侧翼 1.362u 压顶；外级 0.79u 向北退得更远，形成山坡上的台地阶差。
  for (const sx of [-1, 1]) {
    const rearUpperBot: Plan[] = [
      [sx * 1.42, -1.62],
      [sx * 2.30, -1.62],
      [sx * 2.30, -0.52],
      [sx * 1.42, -0.52],
    ];
    const rearUpperTop: Plan[] = [
      [sx * 1.56, -1.48],
      [sx * 2.18, -1.48],
      [sx * 2.18, -0.64],
      [sx * 1.56, -0.64],
    ];
    const rearLowerBot: Plan[] = [
      [sx * 1.76, -1.76],
      [sx * 2.62, -1.76],
      [sx * 2.62, -0.58],
      [sx * 1.76, -0.58],
    ];
    const rearLowerTop: Plan[] = [
      [sx * 1.86, -1.64],
      [sx * 2.50, -1.64],
      [sx * 2.50, -0.68],
      [sx * 1.86, -0.68],
    ];
    if (sx < 0) {
      rearUpperBot.reverse();
      rearUpperTop.reverse();
      rearLowerBot.reverse();
      rearLowerTop.reverse();
    }
    podiumGeos.push(
      loftPlans(rearUpperBot, rearUpperTop, 0.14, 1.31),
      footprint(rearUpperTop, 1.31, 0.055),
      loftPlans(rearLowerBot, rearLowerTop, 0.14, 0.74),
      footprint(rearLowerTop, 0.74, 0.05),
    );
  }

  // ── 南向菱形折返（两重八字）青石台阶：21 m / 每路 114 级；护栏为黄绿琉璃砖瓦 ──
  // 实景：台阶贴着南面花岗岩台壁作菱形折返，底端居中，左右各折返一次至台顶中轴的山门。
  const footY = 0.14;
  const stairMidY = (footY + PLATFORM_H) / 2;
  const stairReach = 1.30;
  const stairDepth = 0.10;
  const RISE_COUNT = 114;
  const STEPS_PER_FLIGHT = RISE_COUNT / 2;
  // 台壁收分斜率：两重折返在投影上共用同一 X 范围，必须把去程（外、前）与回程（内、贴壁）
  // 分成两层才能不相交；下段外、上段内，折返平台在 x=±stairReach 处把两层接起来。
  // 层差 0.11u × 踏道宽 0.10u；贴壁内层净退 0.175u，仍在原测试的南侧范围以内。
  const wallFaceZAt = (y: number) =>
    lerp(podBot / 2, podTop / 2, THREE.MathUtils.clamp((y - footY) / (PLATFORM_H - footY), 0, 1));
  const INNER_LAYER = 0.225;
  const OUTER_LAYER = 0.335;

  const addStairFlight = (xA: number, yA: number, xB: number, yB: number, order: number, layer: number) => {
    const stepW = Math.abs(xB - xA) / STEPS_PER_FLIGHT;
    for (let i = 0; i < STEPS_PER_FLIGHT; i++) {
      const u = (i + 0.5) / STEPS_PER_FLIGHT;
      const cx = lerp(xA, xB, u);
      const top = lerp(yA, yB, (i + 1) / STEPS_PER_FLIGHT);
      const h = Math.max(top - yA, 0.004);
      const zc = wallFaceZAt(top) + layer;
      stairGeos.push(box(stepW + 0.0015, h, stairDepth, cx, yA + h / 2, zc));
      // 踏面前缘的琉璃菱格花砖（黄绿相间）
      const tile = diamondTile(0.036, 0.012, 0, cx, top - 0.0105, zc + stairDepth / 2 + 0.004);
      if ((i + order) % 2 === 0) stairTileGold.push(tile);
      else stairTileGreen.push(tile);
    }
    // 两侧斜向琉璃护栏与金线压顶：两端同时按 y 与收分后的 z 定位，真正顺梯段斜率上升。
    for (const sideZ of [-1, 1]) {
      const zA = wallFaceZAt(yA) + layer + sideZ * (stairDepth / 2 + 0.006);
      const zB = wallFaceZAt(yB) + layer + sideZ * (stairDepth / 2 + 0.006);
      stairTileGreen.push(bar([xA, yA + 0.058, zA], [xB, yB + 0.058, zB], 0.026, 0.04));
      stairTileGold.push(bar([xA, yA + 0.09, zA], [xB, yB + 0.09, zB], 0.018, 0.034));
    }
  };
  // 下段：底端居中 → 左右中段折返点；上段：左右折返点 → 台顶中轴
  addStairFlight(0, footY, -stairReach, stairMidY, 0, OUTER_LAYER);
  addStairFlight(0, footY, stairReach, stairMidY, 0, OUTER_LAYER);
  addStairFlight(-stairReach, stairMidY, 0, PLATFORM_H, 0, INNER_LAYER);
  addStairFlight(stairReach, stairMidY, 0, PLATFORM_H, 0, INNER_LAYER);
  // 左右折返平台：横跨外、内两层（宽 0.20u × 深 0.21u），是折返梯段的实际落脚面。
  const landingDepth = OUTER_LAYER + stairDepth / 2 - (INNER_LAYER - stairDepth / 2);
  const landingZ = wallFaceZAt(stairMidY) + (INNER_LAYER + OUTER_LAYER) / 2;
  for (const sx of [-1, 1]) {
    stairGeos.push(box(0.20, 0.032, landingDepth, sx * (stairReach + 0.10), stairMidY - 0.016, landingZ));
  }
  // 顶部小平台，横跨上段（内层）两端与台明入口，正对山门处。
  stairGeos.push(box(0.30, 0.035, landingDepth, 0, PLATFORM_H - 0.0175, wallFaceZAt(PLATFORM_H) + (INNER_LAYER + OUTER_LAYER) / 2));

  const platformMesh = add('c01-battered-stone-platform', podiumGeos, stoneWall, 'foundation', [0, -0.75, 0]);
  if (platformMesh) {
    platformMesh.userData = {
      platformHeight: PLATFORM_H,
      baseWidth: podBot,
      topWidth: podTop,
      square: true,
      rearTerraceTops: [0.79, 1.365],
    };
  }
  const balustradeMesh = add('c02-platform-marble-balustrade', trimGeos, marbleTrim, 'foundation', [0, -0.45, 0.18]);
  if (balustradeMesh) balustradeMesh.userData = { topPlatformY: PLATFORM_H, carvedPosts: true };
  const friezeGoldMesh = add('c02-glazed-diamond-frieze-gold', friezeGold, goldTile, 'foundation', [0, -0.45, 0.18], 'accent');
  if (friezeGoldMesh) friezeGoldMesh.userData = { diamondCount: friezeGold.length, bandRows: 2 };
  const friezeGreenMesh = add('c02-glazed-diamond-frieze-green', friezeGreen, greenTile, 'foundation', [0, -0.45, 0.18], 'accent');
  if (friezeGreenMesh) friezeGreenMesh.userData = { diamondCount: friezeGreen.length, bandRows: 2 };
  const stairMesh = add('c03-south-hillside-staircases', stairGeos, darkBrick, 'foundation', [0, -0.35, 0.65]);
  if (stairMesh) {
    stairMesh.userData = {
      stepsPerPath: RISE_COUNT,
      stepsPerFlight: STEPS_PER_FLIGHT,
      flights: 4,
      rise: (PLATFORM_H - footY) / RISE_COUNT,
      stairMidY,
      stairReach,
      shape: 'diamond-switchback',
      stairDepth,
      layerOffsets: [INNER_LAYER, OUTER_LAYER],
      wallTied: true,
    };
  }
  const stairGoldMesh = add('c03-stair-glazed-rails-gold', stairTileGold, goldTile, 'foundation', [0, -0.28, 0.65], 'accent');
  if (stairGoldMesh) stairGoldMesh.userData = { tileCount: stairTileGold.length };
  const stairGreenMesh = add('c03-stair-glazed-rails-green', stairTileGreen, greenTile, 'foundation', [0, -0.28, 0.65], 'accent');
  if (stairGreenMesh) stairGreenMesh.userData = { tileCount: stairTileGreen.length };

  // ── 2. Octagonal Marble Sumeru Stylobate on Top of Platform ──
  const styloGeos: Batch = [];
  const styloH = 0.22;
  styloGeos.push(
    footprint(octPlan(1.40), PLATFORM_H, 0.06),
    footprint(octPlan(1.32), PLATFORM_H + 0.06, 0.10),
    footprint(octPlan(1.38), PLATFORM_H + 0.16, 0.06),
    footprint(octPlan(1.28), PLATFORM_H + styloH, 0.06),
  );
  add('c04-octagonal-stylobate', styloGeos, marbleTrim, 'structure', [0, -0.1, 0]);

  // ── 3. Octagonal 3-Story 4-Eave Pavilion Body (八面三层四重檐) ──
  const wallGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const bracketGeos: Batch = [];
  const queTiGeos: Batch = [];
  const rafterGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const goldRoofGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const greenTrimGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const balconyGeos: Batch = [];
  const balconyPanelGeos: Batch = [];
  const balconyCloudGeos: Batch = [];
  const eaveFrameGeos: Batch = [];
  const eaveBandGeos: Batch = [];
  const plaqueBoardBatches: Batch[] = [[], [], []];
  const plaqueFrameGeos: Batch = [];
  const coupletGeos: Batch = [];
  const coupletFrameGeos: Batch = [];

  const yBase = PLATFORM_H + styloH + 0.06; // 2.38

  // A02 四段实测（1984 摄影、1987 发表）：自石台顶 2.10 u 起 10.225 / 7.555 / 5.975 / 12.660 m。
  // L1–L3 对位各重檐檐口下沿（绿剪边最低水平缘），L4 为宝顶顶；该对位是本轮推定（见 decisions :33）。
  const eaveLevel1 = PLATFORM_H + 10.225 * UNIT; // 3.1225
  const eaveLevel2 = eaveLevel1 + 7.555 * UNIT; // 3.878
  const eaveLevel3 = eaveLevel2 + 5.975 * UNIT; // 4.4755
  // 每重檐升起并收顶后，上一层的柱脚/槛墙/平座才开始；tiers 的 y0/h 由三个檐口标高反算。
  const tiers = [
    { y0: yBase, h: eaveLevel1 - 0.03 - yBase, wallR: 1.06, colR: 1.22, eaveR: 1.56, roofTopR: 1.04, roofH: 0.28, hasBalcony: false },
    { y0: eaveLevel1 + 0.28, h: eaveLevel2 - 0.03 - (eaveLevel1 + 0.28), wallR: 0.92, colR: 1.06, eaveR: 1.40, roofTopR: 0.90, roofH: 0.24, hasBalcony: true },
    { y0: eaveLevel2 + 0.24, h: eaveLevel3 - 0.03 - (eaveLevel2 + 0.24), wallR: 0.78, colR: 0.91, eaveR: 1.24, roofTopR: 0.76, roofH: 0.22, hasBalcony: true },
  ];

  const rot = Math.PI / 8;

  const addOctRaftersAndTiles = (
    botR: number,
    topR: number,
    y0: number,
    y1: number,
    sag: number,
    lift: number,
    rafterRIn: number,
    rafterY: number,
  ) => {
    for (let side = 0; side < 8; side++) {
      const roofPoint = (u: number, v: number) => {
        const [x, y, z] = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, u, v);
        return new THREE.Vector3(x, y + 0.008, z);
      };
      // 瓦垄较实景加密：每面 20 垄，黄琉璃筒瓦 + 翡翠绿瓦当（模数化，不做实测计数）
      const ribCount = 20;
      for (let k = 1; k < ribCount; k++) {
        const u = k / ribCount;
        const p0 = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, u, 0.0);
        const course = Array.from({ length: 9 }, (_, i) => roofPoint(u, i * 0.12));
        tileRibGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(course), 10, 0.0072, 4));
        greenTrimGeos.push(box(0.018, 0.016, 0.018, p0[0], p0[1] + 0.008, p0[2]));

        // Radial projecting timber rafter tucked cleanly below eave slope
        const a0 = rot + (side / 8) * Math.PI * 2;
        const a1 = rot + ((side + 1) / 8) * Math.PI * 2;
        const rxIn = lerp(Math.cos(a0), Math.cos(a1), u) * rafterRIn;
        const rzIn = lerp(Math.sin(a0), Math.sin(a1), u) * rafterRIn;
        // The roof shell is tessellated in 14 u steps; match the interpolated
        // eave-edge height at this rafter's u (not the analytic curve, which can
        // be several mm lower near a corner), then let the rafter top bite 1 mm
        // into that edge so it visibly carries the eave tile.
        const roofUSteps = 14;
        const ui = Math.min(roofUSteps - 1, Math.floor(u * roofUSteps));
        const uf = u * roofUSteps - ui;
        const edgeA = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, ui / roofUSteps, 0)[1];
        const edgeB = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, (ui + 1) / roofUSteps, 0)[1];
        const meshEdgeY = edgeA + (edgeB - edgeA) * uf;
        rafterGeos.push(
          bar([rxIn, rafterY + 0.01, rzIn], [p0[0], meshEdgeY - 0.008, p0[2]], 0.016, 0.018),
        );
      }

      const hip = Array.from({ length: 13 }, (_, i) => roofPoint(0, i / 12).add(new THREE.Vector3(0, 0.006, 0)));
      ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 24, 0.019, 7));
      for (let b = 0; b < 5; b++) {
        const p = roofPoint(0, 0.04 + b * 0.058);
        ridgeGeos.push(box(0.022, 0.031, 0.022, p.x, p.y + 0.024, p.z));
      }
    }
  };

  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    const yTop = t.y0 + t.h;

    // Open carved Pingzuo balcony: 朱漆金雕栏板（实景云纹） + 望柱 + 上下枋 on upper stories
    if (t.hasBalcony) {
      const balR = t.colR + 0.07;
      const pts = octPlan(balR);
      for (let i = 0; i < 8; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % 8];
        balconyGeos.push(
          bar([p0[0], t.y0 + 0.145, p0[1]], [p1[0], t.y0 + 0.145, p1[1]], 0.028, 0.026),
          bar([p0[0], t.y0 + 0.035, p0[1]], [p1[0], t.y0 + 0.035, p1[1]], 0.024, 0.028),
          box(0.042, 0.19, 0.042, p0[0], t.y0 + 0.095, p0[1]),
        );
        for (let p = 1; p <= 4; p++) {
          const f = p / 5;
          const bx = lerp(p0[0], p1[0], f);
          const bz = lerp(p0[1], p1[1], f);
          balconyGeos.push(box(0.02, 0.13, 0.02, bx, t.y0 + 0.095, bz));
        }
        // 金雕栏板（一侧面 1 块）
        balconyPanelGeos.push(edgePlate(p0, p1, 0.5, t.y0 + 0.095, 0.82, 0.072, 0.018));
        // 平座云纹贴金卷草：每面 5 枚
        for (let c = 0; c < 5; c++) {
          const f = (c + 0.5) / 5;
          balconyCloudGeos.push(
            sphere(0.014, lerp(p0[0], p1[0], f), t.y0 + 0.095, lerp(p0[1], p1[1], f), 6, 5),
          );
        }
      }
    }

    const colPts = octPlan(t.colR);
    for (let i = 0; i < 8; i++) {
      const [cx, cz] = colPts[i];
      const [nx, nz] = colPts[(i + 1) % 8];
      colGeos.push(cylinder(0.038, 0.035, t.h, cx, t.y0, cz, 10));
      colBaseGeos.push(cylinder(0.052, 0.046, 0.034, cx, t.y0, cz, 10));
      const intermediate: Array<[number, number]> = [];
      for (const frac of [1 / 3, 2 / 3]) {
        const ix = lerp(cx, nx, frac);
        const iz = lerp(cz, nz, frac);
        intermediate.push([ix, iz]);
        colGeos.push(cylinder(0.032, 0.029, t.h, ix, t.y0, iz, 8));
        colBaseGeos.push(cylinder(0.044, 0.038, 0.030, ix, t.y0, iz, 8));
      }

      // Openwork lattice doors & windows (隔扇门/支摘窗): 八面，每面三间，每间四扇
      const mx = (cx + nx) * 0.5;
      const mz = (cz + nz) * 0.5;
      const facetAng = Math.atan2(nz - cz, nx - cx);
      const winR = t.wallR - 0.023;
      const len = Math.hypot(nx - cx, nz - cz);
      const faceW = len * t.wallR / t.colR;
      const winW = faceW * 0.80;
      const winH = t.h * 0.64;
      const wx = (mx / t.colR) * winR;
      const wz = (mz / t.colR) * winR;
      const wy = t.y0 + t.h * 0.38;
      const wallX = mx * t.wallR / t.colR;
      const wallZ = mz * t.wallR / t.colR;
      const sillH = (t.h * 0.38) - winH / 2;
      const lintelH = t.h - sillH - winH;
      const pierW = (faceW - winW) / 2;
      const placeWall = (w: number, h: number, x: number, y: number) =>
        new THREE.BoxGeometry(w, h, 0.082).translate(x, y, 0)
          .rotateY(-facetAng).translate(wallX, t.y0, wallZ);
      wallGeos.push(
        placeWall(faceW + 0.019, sillH, 0, sillH / 2),
        placeWall(faceW + 0.019, lintelH, 0, t.h - lintelH / 2),
        placeWall(pierW + 0.01, winH, -(winW + pierW) / 2, wy - t.y0),
        placeWall(pierW + 0.01, winH, (winW + pierW) / 2, wy - t.y0),
      );

      // 三开间：每间一樘四扇隔扇（扇缝 + 横披窗格）
      const ux = (nx - cx) / len;
      const uz = (nz - cz) / len;
      const baySpan = winW / 3;
      for (let bay = -1; bay <= 1; bay++) {
        const bx = wx + ux * bay * baySpan;
        const bz = wz + uz * bay * baySpan;
        const bw = baySpan * 0.88;
        windowGeos.push(
          new THREE.BoxGeometry(bw, winH, 0.035)
            .rotateY(-facetAng)
            .translate(bx, wy, bz),
        );
        // 四扇扇缝（3 根竖梃）
        for (let k = -1; k <= 1; k++) {
          latticeGeos.push(
            new THREE.BoxGeometry(0.011, winH + 0.012, 0.046)
              .translate(k * (bw / 4), 0, 0)
              .rotateY(-facetAng)
              .translate(bx, wy, bz),
          );
        }
        // 每扇的上中下横棂（步步锦意匠）
        for (let h = -1; h <= 1; h++) {
          latticeGeos.push(
            new THREE.BoxGeometry(bw + 0.012, 0.011, 0.046)
              .translate(0, h * (winH * 0.255), 0)
              .rotateY(-facetAng)
              .translate(bx, wy, bz),
          );
        }
      }

      // Layered teal-and-gold architrave beam & stepped 2-tier DouGong bracket sets
      bracketGeos.push(bar([cx, yTop - 0.045, cz], [nx, yTop - 0.045, nz], 0.072, 0.09));
      giltAccents.push(bar([cx, yTop - 0.088, cz], [nx, yTop - 0.088, nz], 0.078, 0.018));
      for (let b = 0; b < 5; b++) {
        const f = (b + 0.5) / 5;
        const bx = lerp(cx, nx, f);
        const bz = lerp(cz, nz, f);
        bracketGeos.push(
          box(0.040, 0.042, 0.058, bx * 1.04, yTop - 0.005, bz * 1.04),
          box(0.062, 0.036, 0.082, bx * 1.09, yTop + 0.028, bz * 1.09),
        );
      }
      // 金线雀替：每根柱头两侧（横板 + 垂板，金色）
      for (const [qx, qz] of [[cx, cz], ...intermediate]) {
        queTiGeos.push(
          new THREE.BoxGeometry(0.058, 0.020, 0.03).rotateY(-facetAng).translate(qx, yTop - 0.112, qz),
          new THREE.BoxGeometry(0.020, 0.044, 0.03).rotateY(-facetAng).translate(qx, yTop - 0.14, qz),
        );
      }
    }

    // 每层正面（+Z）一块横匾：深蓝地、金边金框
    const plaqueW = t.colR * 0.23;
    const plaqueH = plaqueW * 0.40;
    const plaqueY = yTop + 0.004 - plaqueH / 2;
    const plaqueZ = t.colR * 1.09 + 0.07;
    plaqueBoardBatches[ti].push(box(plaqueW, plaqueH, 0.018, 0, plaqueY, plaqueZ));
    const fw = 0.018;
    plaqueFrameGeos.push(
      box(plaqueW + fw * 2, fw, 0.036, 0, plaqueY + plaqueH / 2 + fw / 2, plaqueZ),
      box(plaqueW + fw * 2, fw, 0.036, 0, plaqueY - plaqueH / 2 - fw / 2, plaqueZ),
      box(fw, plaqueH + fw * 2, 0.036, -plaqueW / 2 - fw / 2, plaqueY, plaqueZ),
      box(fw, plaqueH + fw * 2, 0.036, plaqueW / 2 + fw / 2, plaqueY, plaqueZ),
    );
    // 首层正南中轴两根廊柱悬挂慈禧御笔楹联（金地蓝匾式样，此处为素面金框蓝地）
    if (ti === 0) {
      for (const sx of [-1, 1]) {
        const qx = sx * 0.155;
        coupletGeos.push(box(0.046, 0.34, 0.016, qx, t.y0 + 0.39, 1.185));
        coupletFrameGeos.push(
          box(0.058, 0.014, 0.03, qx, t.y0 + 0.39 + 0.17, 1.185),
          box(0.058, 0.014, 0.03, qx, t.y0 + 0.39 - 0.17, 1.185),
          box(0.014, 0.34, 0.03, qx - 0.029, t.y0 + 0.39, 1.185),
          box(0.014, 0.34, 0.03, qx + 0.029, t.y0 + 0.39, 1.185),
        );
      }
    }

    // 檐下红板金线回纹（实景近照清晰可见的红地“回”字金线）
    const eaveY0 = yTop + 0.03;
    const eaveY1 = eaveY0 + t.roofH;
    const eaveBandPts = octPlan(t.eaveR);
    for (let s = 0; s < 8; s++) {
      const p0 = eaveBandPts[s];
      const p1 = eaveBandPts[(s + 1) % 8];
      eaveBandGeos.push(edgePlate(p0, p1, 0.5, eaveY0 - 0.004, 0.985, 0.036, 0.02));
      const n = Math.max(3, Math.round(t.eaveR * 3.2));
      for (let i = 0; i < n; i++) {
        addHuiwenMotif(eaveFrameGeos, p0, p1, (i + 0.5) / n, eaveY0 - 0.004, (0.985 * Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) / n * 0.6, 0.024, 0.008);
      }
    }

    goldRoofGeos.push(octagonalRoofSurface(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.045, 0.085, 0.19));
    greenTrimGeos.push(octagonalRoofSurface(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.045, 0.085, 0, 0.19));
    addOctRaftersAndTiles(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.045, 0.085, t.colR, yTop);
  }

  // ── 4. Fourth Crowning Octagonal Spire Roof (四重檐攒尖顶) & Gilded Finial ──
  const topStory = tiers[2];
  const crownWallY = topStory.y0 + topStory.h + topStory.roofH + 0.03;
  const crownWallH = 0.20;
  // 阁内 8 根铁梨木通天柱：A02/A03/A04 只证「8 根/铁梨木/贯通承重」，柱位与柱径无实测。
  // 以内圈正八边 r=.60 u、柱径 .08 u 作估算占位（method/uncertainty 见 decisions :16），
  // 柱身自 yBase 2.38 u 贯通至 crownWallY（=第三檐顶，现 4.6955 u）。
  const interiorColGeos: Batch = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
    interiorColGeos.push(cylinder(0.04, 0.04, crownWallY - yBase, Math.cos(a) * 0.60, yBase, Math.sin(a) * 0.60, 10));
  }
  wallGeos.push(footprint(octPlan(0.68), crownWallY - 0.06, crownWallH + 0.06));
  const crownColPts = octPlan(0.75);

  // 四重檐下（顶层短墙）的白色菱花小窗：八面各四扇，共 32 扇（实景“佛顶竖匾两侧白格窗”）
  const atticWindowGeos: Batch = [];
  const atticGlassGeos: Batch = [];
  const atticPts = octPlan(0.68);
  for (let s = 0; s < 8; s++) {
    const [ax, az] = atticPts[s];
    const [bx, bz] = atticPts[(s + 1) % 8];
    const ang = Math.atan2(bz - az, bx - ax);
    for (const u of [0.16, 0.35, 0.65, 0.84]) {
      const px = lerp(ax, bx, u) * 0.99;
      const pz = lerp(az, bz, u) * 0.99;
      const wy = crownWallY + 0.085;
      // 白框（外梃）
      atticWindowGeos.push(
        new THREE.BoxGeometry(0.062, 0.012, 0.024).rotateY(-ang).translate(px, wy + 0.047, pz),
        new THREE.BoxGeometry(0.062, 0.012, 0.024).rotateY(-ang).translate(px, wy - 0.047, pz),
        new THREE.BoxGeometry(0.012, 0.094, 0.024).rotateY(-ang).translate(px - 0.025, wy, pz),
        new THREE.BoxGeometry(0.012, 0.094, 0.024).rotateY(-ang).translate(px + 0.025, wy, pz),
        new THREE.BoxGeometry(0.043, 0.008, 0.026).rotateY(-ang).translate(px, wy + 0.016, pz),
        new THREE.BoxGeometry(0.043, 0.008, 0.026).rotateY(-ang).translate(px, wy - 0.016, pz),
        new THREE.BoxGeometry(0.008, 0.072, 0.026).rotateY(-ang).translate(px - 0.009, wy, pz),
        new THREE.BoxGeometry(0.008, 0.072, 0.026).rotateY(-ang).translate(px + 0.009, wy, pz),
      );
      atticGlassGeos.push(new THREE.BoxGeometry(0.044, 0.076, 0.012).rotateY(-ang).translate(px, wy, pz));
    }
  }

  for (let i = 0; i < 8; i++) {
    const [cx, cz] = crownColPts[i];
    const [nx, nz] = crownColPts[(i + 1) % 8];
    bracketGeos.push(bar([cx, crownWallY + crownWallH - 0.02, cz], [nx, crownWallY + crownWallH - 0.02, nz], 0.065, 0.08));
    for (let b = 0; b < 4; b++) {
      const f = (b + 0.5) / 4;
      const bx = lerp(cx, nx, f) * 1.07;
      const bz = lerp(cz, nz, f) * 1.07;
      bracketGeos.push(box(0.045, 0.045, 0.065, bx, crownWallY + crownWallH + 0.015, bz));
    }
  }
  // 顶层檐下金线雀替
  for (let i = 0; i < 8; i++) {
    const [cx, cz] = crownColPts[i];
    queTiGeos.push(
      new THREE.BoxGeometry(0.052, 0.02, 0.028).translate(cx, crownWallY + crownWallH - 0.075, cz),
      new THREE.BoxGeometry(0.02, 0.036, 0.028).translate(cx, crownWallY + crownWallH - 0.1, cz),
    );
  }

  const crownEaveY = crownWallY + crownWallH;
  const FINIAL_H = 0.42;
  const crownPeakY = TOTAL_H - FINIAL_H;
  const crownEaveR = 1.08;
  const crownBandPts = octPlan(crownEaveR);
  for (let s = 0; s < 8; s++) {
    const p0 = crownBandPts[s];
    const p1 = crownBandPts[(s + 1) % 8];
    eaveBandGeos.push(edgePlate(p0, p1, 0.5, crownEaveY - 0.004, 0.985, 0.036, 0.02));
    for (let i = 0; i < 3; i++) {
      addHuiwenMotif(eaveFrameGeos, p0, p1, (i + 0.5) / 3, crownEaveY - 0.004,
        (0.985 * Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) / 3 * 0.6, 0.024, 0.008);
    }
  }
  goldRoofGeos.push(octagonalRoofSurface(crownEaveR, 0.06, crownEaveY, crownPeakY, 0.075, 0.105, 0.19));
  greenTrimGeos.push(octagonalRoofSurface(crownEaveR, 0.06, crownEaveY, crownPeakY, 0.075, 0.105, 0, 0.19));
  addOctRaftersAndTiles(crownEaveR, 0.06, crownEaveY, crownPeakY, 0.075, 0.105, 0.72, crownWallY + crownWallH - 0.01);

  // ── 鎏金铜宝顶：宝瓶 / 宝珠式（实景不是多层叠锥；宽约上檐 1/10，高约 1/5）──
  const finialGeos: Batch = [];
  const finialProfile: Plan[] = [
    [0.148, 0.0],
    [0.155, 0.022],
    [0.146, 0.043],
    [0.12, 0.057],
    [0.114, 0.078],
    [0.13, 0.095],
    [0.126, 0.116],
    [0.084, 0.135],
    [0.076, 0.154],
    [0.09, 0.174],
    [0.108, 0.204],
    [0.117, 0.238],
    [0.116, 0.262],
    [0.104, 0.29],
    [0.08, 0.316],
    [0.052, 0.34],
    [0.03, 0.354],
    [0.034, 0.366],
    [0.022, 0.385],
    [0.01, 0.408],
    [0.002, 0.42],
  ];
  finialGeos.push(lathe(finialProfile, 0, crownPeakY, 0, 24));
  const finialBeadGeos: Batch = [];
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    finialBeadGeos.push(sphere(0.03, Math.cos(a) * 0.14, crownPeakY + 0.052, Math.sin(a) * 0.14, 6, 5));
  }

  // ── 5. 万寿山坡古松（实景环境：台基两翼与背后苍松围绕，低模概括）──
  const cypressFoliage: Batch = [];
  const cypressTrunks: Batch = [];
  const treeSpots: Array<[number, number, number]> = [
    [-2.46, -1.66, 1.5], [2.46, -1.66, 1.4],
    [-2.48, -0.92, 1.32], [2.48, -0.92, 1.48],
    [-2.5, -0.16, 1.42], [2.5, -0.16, 1.3],
    [-2.46, 0.62, 1.24], [2.46, 0.62, 1.36],
    [-1.55, -1.98, 1.36], [-0.55, -1.98, 1.24], [0.55, -1.98, 1.44], [1.55, -1.98, 1.3],
  ];
  for (const [tx, tz, s] of treeSpots) {
    cypressTrunks.push(cylinder(0.014 * s, 0.009 * s, 0.16 * s, tx, 0.14, tz, 6));
    cypressFoliage.push(
      cylinder(0.115 * s, 0.001, 0.27 * s, tx, 0.14 + 0.11 * s, tz, 7),
      cylinder(0.09 * s, 0.001, 0.22 * s, tx, 0.14 + 0.27 * s, tz, 7),
      cylinder(0.058 * s, 0.001, 0.16 * s, tx, 0.14 + 0.41 * s, tz, 7),
    );
  }

  // ── Add all named batches ──
  add('c05-octagonal-vermilion-walls', wallGeos, vermilion, 'facade', [0, 0.25, 0]);
  add('c06-vermilion-peristyle-columns', colGeos, vermilion, 'structure', [0, 0.35, 0]);
  add('c06-column-marble-bases', colBaseGeos, marbleTrim, 'structure', [0, 0.32, 0]);
  const interiorColMesh = add('c12-interior-ironwood-columns', interiorColGeos, darkTimber, 'structure', [0, 0.30, 0]);
  if (interiorColMesh) {
    interiorColMesh.userData = {
      interiorColumnCount: 8, ringRadius: 0.60, columnRadius: 0.04,
      baseY: yBase, topY: crownWallY, material: 'ironwood', estimate: true,
    };
  }
  add('c07-octagonal-veranda-balconies', balconyGeos, carvedGilt, 'facade', [0, 0.42, 0]);
  add('c07-gilt-carved-balcony-panels', balconyPanelGeos, carvedGilt, 'facade', [0, 0.42, 0], 'accent');
  add('c07-balcony-cloud-scrolls', balconyCloudGeos, goldFinial, 'facade', [0, 0.42, 0], 'accent');
  add('c07-lattice-window-muntins', latticeGeos, darkTimber, 'facade', [0, 0.28, 0]);
  add('c08-dougong-bracket-friezes', bracketGeos, dougongTeal, 'facade', [0, 0.65, 0], 'accent');
  add('c08-gilt-que-ti-brackets', queTiGeos, goldFinial, 'facade', [0, 0.65, 0], 'accent');
  add('c08-eave-rafters', rafterGeos, rafterTeal, 'facade', [0, 0.68, 0]);
  add('c08-gilt-architrave-lines', giltAccents, goldFinial, 'facade', [0, 0.48, 0], 'accent');
  add('c08-eave-vermillion-fascia', eaveBandGeos, vermilion, 'facade', [0, 0.52, 0]);
  add('c08-eave-gilt-huiwen', eaveFrameGeos, goldFinial, 'facade', [0, 0.52, 0], 'accent');
  add('c08-plaque-gilt-frames', plaqueFrameGeos, goldFinial, 'facade', [0, 0.48, 0], 'accent');
  add('c06-south-column-couplet-boards', coupletGeos, plaqueBlue, 'facade', [0, 0.28, 0]);
  add('c06-south-column-couplet-frames', coupletFrameGeos, goldFinial, 'facade', [0, 0.28, 0], 'accent');
  add('c10-attic-white-lattice-windows', atticWindowGeos, whiteLattice, 'facade', [0, 0.4, 0]);
  add('c14-longevity-hill-cypresses', cypressFoliage, cypressGreen, 'foundation', [0, -0.2, 0], 'dark');
  add('c14-cypress-trunks', cypressTrunks, darkTimber, 'foundation', [0, -0.2, 0], 'dark');

  ctx.registerNightGlow(windowGlow, 0xffd28a, 1.05, 0.06);
  const windowMesh = add('c06-lattice-sanctuary-glazing', windowGeos, windowGlow, 'facade', [0, 0.25, 0], 'glazing');
  if (windowMesh) {
    windowMesh.userData = { windowCount: windowGeos.length, baysPerFace: 3, leavesPerBay: 4, stories: 3 };
  }
  const atticGlassMesh = add('c10-attic-lattice-glazing', atticGlassGeos, windowGlow, 'facade', [0, 0.4, 0], 'glazing');
  if (atticGlassMesh) atticGlassMesh.userData = { windowCount: 32, faces: 8, perFace: 4 };
  const muntinMesh = modelNamedOrNull('c07-lattice-window-muntins');
  if (muntinMesh) muntinMesh.userData = { leafCount: windowGeos.length * 4, stories: 3, faces: 8 };

  const roofMesh = add('c09-four-tier-yellow-glazed-roofs', goldRoofGeos, goldTile, 'crown', [0, 1.15, 0]);
  if (roofMesh) {
    roofMesh.userData = {
      tierCount: 4,
      sides: 8,
      eaveRadii: [...tiers.map((t) => t.eaveR), crownEaveR],
      eaveY: [...tiers.map((t) => t.y0 + t.h + 0.03), crownEaveY],
      roofPeakY: [...tiers.map((t) => t.y0 + t.h + 0.03 + t.roofH), crownPeakY],
      storyBaseY: tiers.map((t) => t.y0),
    };
  }
  const ribMesh = add('c09-glazed-tile-ribs', tileRibGeos, goldTile, 'crown', [0, 1.17, 0]);
  if (ribMesh) ribMesh.userData = { ribsPerSide: 19, tubes: tileRibGeos.length };
  const trimMesh = add('c09-green-glazed-eave-trim', greenTrimGeos, greenTile, 'crown', [0, 1.18, 0], 'accent');
  if (trimMesh) trimMesh.userData = { sides: 8, tiers: 4, rimFraction: 0.19 };
  add('c10-octagonal-hip-ridges', ridgeGeos, goldTile, 'crown', [0, 1.25, 0]);
  const finialMesh = add('c11-gilded-baoding-finial', finialGeos, goldFinial, 'crown', [0, 1.65, 0], 'accent');
  if (finialMesh) finialMesh.userData = { profile: 'gourd-baoding', height: FINIAL_H, bulbRadius: 0.117 };
  add('c11-finial-lotus-beads', finialBeadGeos, goldFinial, 'crown', [0, 1.65, 0], 'accent');

  function modelNamedOrNull(name: string): THREE.Mesh | null {
    const found = ctx.root.getObjectByName(`tower-of-buddhist-incense:${name}`);
    return found instanceof THREE.Mesh ? found : null;
  }

  // Plaques: three horizontal imperial boards (dark blue ground, gold frames) + vertical 佛香阁
  const plaqueInscriptions = ['云外天香', '气象昭回', '式延风教'];
  plaqueBoardBatches.forEach((geos, i) => {
    const mesh = add(`c08-horizontal-plaque-${i + 1}`, geos, plaqueBlue, 'facade', [0, 0.48, 0]);
    if (mesh) mesh.userData = { inscription: plaqueInscriptions[i], level: i + 1, orientation: 'horizontal' };
  });

  // Vertical blue plaque 「佛香阁」 under the top eave (陡匾)
  const vpW = 0.088;
  const vpH = 0.302;
  const vpY = crownWallY + crownWallH * 0.52;
  const vpZ = 0.68 * Math.cos(Math.PI / 8) + 0.032;
  const vpMesh = add('c08-vertical-foxiangge-plaque', [box(vpW, vpH, 0.018, 0, vpY, vpZ)], plaqueBlue, 'facade', [0, 0.48, 0]);
  if (vpMesh) vpMesh.userData = { inscription: '佛香阁', orientation: 'vertical' };
  add('c08-vertical-foxiangge-frame', [
    box(vpW + 0.03, 0.016, 0.03, 0, vpY + vpH / 2 + 0.014, vpZ),
    box(vpW + 0.03, 0.016, 0.03, 0, vpY - vpH / 2 - 0.014, vpZ),
    box(0.016, vpH + 0.04, 0.03, -vpW / 2 - 0.015, vpY, vpZ),
    box(0.016, vpH + 0.04, 0.03, vpW / 2 + 0.015, vpY, vpZ),
    sphere(0.026, 0, vpY + vpH / 2 + 0.04, vpZ, 8, 6),
  ], goldFinial, 'facade', [0, 0.48, 0], 'accent');

  // 匾额文字（仅浏览器端：CanvasTexture；Node 测试不依赖）
  const addPlaqueLettering = (
    text: string,
    vertical: boolean,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    name: string,
  ) => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = vertical ? 128 : 512;
    canvas.height = vertical ? 512 : 128;
    const ink = canvas.getContext('2d');
    if (!ink) return;
    ink.fillStyle = '#e7c26a';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    if (vertical) {
      const fs = Math.floor(canvas.height / text.length * 0.86);
      ink.font = `bold ${fs}px KaiTi, STKaiti, SimSun, serif`;
      [...text].forEach((ch, i) => ink.fillText(ch, canvas.width / 2, (i + 0.5) * canvas.height / text.length));
    } else {
      ink.font = `bold ${Math.floor(canvas.height * 0.68)}px KaiTi, STKaiti, SimSun, serif`;
      // 传统匾额自右向左读：渲染时按反序从左向右排字
      [...text].reverse().forEach((ch, i) => ink.fillText(ch, (canvas.width * (i + 0.5)) / text.length, canvas.height / 2));
    }
    const map = ctx.texture(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    const plate = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(w, h)), ctx.mat(mat), {
      pos: [x, y, z], layer: 'facade', explode: [0, 0.48, 0], maquetteRole: 'accent',
    });
    plate.name = `tower-of-buddhist-incense:${name}`;
  };
  for (let i = 0; i < 3; i++) {
    const t = tiers[i];
    const w = t.colR * 0.23 * 0.9;
    const h = w * 0.4;
    addPlaqueLettering(plaqueInscriptions[i], false, w, h, 0, t.y0 + t.h - 0.105, t.colR * 1.09 + 0.07 + 0.02, `c08-horizontal-plaque-lettering-${i + 1}`);
  }
  addPlaqueLettering('佛香阁', true, vpW * 0.82, vpH * 0.9, 0, vpY, vpZ + 0.02, 'c08-vertical-foxiangge-lettering');
  addPlaqueLettering('鉴映群形润生万物', true, 0.034, 0.3, -0.155, tiers[0].y0 + 0.39, 1.185 + 0.018, 'c06-couplet-left-lettering');
  addPlaqueLettering('贯穿青琐萦带紫房', true, 0.034, 0.3, 0.155, tiers[0].y0 + 0.39, 1.185 + 0.018, 'c06-couplet-right-lettering');

  // userData used by the fidelity tests for counts that cannot be recovered from merged geometry alone.
  const colMesh = modelNamedOrNull('c06-vermilion-peristyle-columns');
  if (colMesh) colMesh.userData = { columnCount: 72, columnsPerStory: 24, ringRadii: tiers.map((t) => t.colR) };
  const baseMesh = modelNamedOrNull('c06-column-marble-bases');
  if (baseMesh) baseMesh.userData = { baseCount: 72 };
  const balconyMesh = modelNamedOrNull('c07-gilt-carved-balcony-panels');
  if (balconyMesh) balconyMesh.userData = { panelCount: 16, stories: 2 };
  const cloudMesh = modelNamedOrNull('c07-balcony-cloud-scrolls');
  if (cloudMesh) cloudMesh.userData = { cloudCount: 80 };
  const queTiMesh = modelNamedOrNull('c08-gilt-que-ti-brackets');
  if (queTiMesh) queTiMesh.userData = { pieces: queTiGeos.length, columns: 72 };
  const rafterMesh = modelNamedOrNull('c08-eave-rafters');
  if (rafterMesh) rafterMesh.userData = { rafterCount: rafterGeos.length, painted: 'qinglv' };
  const coupletMesh = modelNamedOrNull('c06-south-column-couplet-boards');
  if (coupletMesh) {
    coupletMesh.userData = {
      boardCount: 2,
      couplets: ['鉴映群形润生万物', '贯穿青琐萦带紫房'],
      side: 'south',
    };
  }
  const huiwenMesh = modelNamedOrNull('c08-eave-gilt-huiwen');
  if (huiwenMesh) huiwenMesh.userData = { motifSeries: 4, huiwenMotifs: 128 };
  const cypressMesh = modelNamedOrNull('c14-longevity-hill-cypresses');
  if (cypressMesh) cypressMesh.userData = { treeCount: treeSpots.length };
  const atticWindowMesh = modelNamedOrNull('c10-attic-white-lattice-windows');
  if (atticWindowMesh) atticWindowMesh.userData = { windowCount: 32, faces: 8, perFace: 4 };
  const eaveBandMesh = modelNamedOrNull('c08-eave-vermillion-fascia');
  if (eaveBandMesh) eaveBandMesh.userData = { bandCount: 4 };
}
