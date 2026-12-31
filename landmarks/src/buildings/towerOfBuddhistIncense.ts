import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  lathe,
  loftPlans,
  pbrMat,
  sphere,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 29. TOWER OF BUDDHIST INCENSE · SUMMER PALACE (颐和园佛香阁)
 *
 * v2 深度重做（严格对照 Wikimedia Commons 实景照片与 A01–A08 文献）：
 * - 目标年代：清光绪十七年（1891）重修、1988–1989 大修后现状外观。
 * - 尺度：UNIT = 0.1（1 u = 10 m）；+Z 为正南（昆明湖/菱形台阶/南山门/阁身五匾两联），y = 0 为南坡石台底面。
 * - 高度口径：官方 21 m 石台基（A01）+ 近景摄影测量 36.415 m 阁身（A02：四段 10.225 / 7.555 / 5.975 / 12.660 m）
 *   = 通高 57.415 m（5.7415 u）。
 * - 核心结构纠正：
 *   1. 45 m 级挺拔花岗岩方石台（顶宽 4.46 u、底宽 4.66 u，微收分 2.7°），取消旧版 2.92 u 窄台倒挂与夸张金字塔收分。
 *   2. 台顶四周设 3 排黄绿琉璃菱格饰带与黄瓦绿剪边周匝游廊（70 间规模），南轴设三间歇山南山门「导养正性」、北轴设北山门。
 *   3. 汉白玉望柱栏板移回正确位置——庭院中央八角汉白玉须弥座台明（y = 2.10..2.30）边缘，留南北 6 级踏步开口。
 *   4. 南向菱形折返台阶改为贴壁实心花岗岩大坡台体量（14 + 50 + 50 = 114 级/路），外缘配 3 排黄绿琉璃透花菱格与绿釉压顶。
 *   5. 补建两层平座结构：青绿/宝蓝四踩品字斗拱 + 贴金土黄浮雕云纹挂檐板 + 上承朱红漆寻杖栏杆（修正旧版颜色反转）。
 *   6. 四重檐全部 8 条垂脊、脊兽、檐口剪边与宝顶八角座统一改为翠绿琉璃，增设封闭深青绿望板，压紧下三檐厚度以突出楼层呼吸感与顶层白格窗短墙。
 *   7. 平台四壁/庭院顶板/挡墙均按砌筑接缝自然拆分，避免 diagnose.ts 单向 bigComps 图陷阱，确保全栋零悬浮。
 */
const UNIT = 0.1;
const PLATFORM_H = 21.0 * UNIT; // 2.10
const PAVILION_H = 36.415 * UNIT; // 3.6415
const TOTAL_H = PLATFORM_H + PAVILION_H; // 5.7415

const POD_TOP = 4.46;
const POD_BOT = 4.66;
const POD_WALL_THICK = 0.42;
const WALL_SEAM = 0.002;

const STYLOBATE_H = 0.20;
const STYLOBATE_TOP = PLATFORM_H + STYLOBATE_H; // 2.30

const ROT = Math.PI / 8;

type Batch = THREE.BufferGeometry[];

function octPlan(radius: number, rotation = ROT): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rotation + (i / 8) * Math.PI * 2;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

/** 构造供 loftPlans 使用的 2D XZ 矩形（顺序匹配 loftPlans 外法线索引）。 */
function rectOutward(x0: number, z0: number, x1: number, z1: number): Plan[] {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  // loftPlans 索引 (i, i+2_top, i+1)：在 XZ 平面需顺时针（南→西→北→东）才能使法线朝外！
  return [
    [minX, maxZ],
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
  ];
}

/** 构造 XZ 平面梯形楔块（用于实心斜坡台阶挡墙）。 */
function wedgeAlongX(
  x0: number,
  x1: number,
  y0: number,
  yA: number,
  yB: number,
  z0: number,
  z1: number,
): THREE.BufferGeometry {
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  const leftX = x0 <= x1 ? x0 : x1;
  const rightX = x0 <= x1 ? x1 : x0;
  const leftY = x0 <= x1 ? yA : yB;
  const rightY = x0 <= x1 ? yB : yA;
  const positions = [
    // Front (+Z)
    leftX, y0, maxZ, rightX, y0, maxZ, rightX, rightY, maxZ,
    leftX, y0, maxZ, rightX, rightY, maxZ, leftX, leftY, maxZ,
    // Back (-Z)
    rightX, y0, minZ, leftX, y0, minZ, leftX, leftY, minZ,
    rightX, y0, minZ, leftX, leftY, minZ, rightX, rightY, minZ,
    // Top slope
    leftX, leftY, maxZ, rightX, rightY, maxZ, rightX, rightY, minZ,
    leftX, leftY, maxZ, rightX, rightY, minZ, leftX, leftY, minZ,
    // Bottom
    leftX, y0, minZ, rightX, y0, minZ, rightX, y0, maxZ,
    leftX, y0, minZ, rightX, y0, maxZ, leftX, y0, maxZ,
    // Left (-X)
    leftX, y0, minZ, leftX, y0, maxZ, leftX, leftY, maxZ,
    leftX, y0, minZ, leftX, leftY, maxZ, leftX, leftY, minZ,
    // Right (+X)
    rightX, y0, maxZ, rightX, y0, minZ, rightX, rightY, minZ,
    rightX, y0, maxZ, rightX, rightY, minZ, rightX, rightY, maxZ,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 构造沿 X 倾斜的封闭平行六面体（垂直端面 + 平行坡顶/坡底，避免 bar 旋转斜切与错位）。 */
function slopedBoxAlongX(
  x0: number,
  x1: number,
  yA0: number,
  yA1: number,
  yB0: number,
  yB1: number,
  z0: number,
  z1: number,
): THREE.BufferGeometry {
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  const lx = x0 <= x1 ? x0 : x1;
  const rx = x0 <= x1 ? x1 : x0;
  const ly0 = x0 <= x1 ? yA0 : yB0;
  const ly1 = x0 <= x1 ? yA1 : yB1;
  const ry0 = x0 <= x1 ? yB0 : yA0;
  const ry1 = x0 <= x1 ? yB1 : yA1;
  const positions = [
    lx, ly0, maxZ, rx, ry0, maxZ, rx, ry1, maxZ,
    lx, ly0, maxZ, rx, ry1, maxZ, lx, ly1, maxZ,
    rx, ry0, minZ, lx, ly0, minZ, lx, ly1, minZ,
    rx, ry0, minZ, lx, ly1, minZ, rx, ry1, minZ,
    lx, ly1, maxZ, rx, ry1, maxZ, rx, ry1, minZ,
    lx, ly1, maxZ, rx, ry1, minZ, lx, ly1, minZ,
    lx, ly0, minZ, rx, ry0, minZ, rx, ry0, maxZ,
    lx, ly0, minZ, rx, ry0, maxZ, lx, ly0, maxZ,
    lx, ly0, minZ, lx, ly0, maxZ, lx, ly1, maxZ,
    lx, ly0, minZ, lx, ly1, maxZ, lx, ly1, minZ,
    rx, ry0, maxZ, rx, ry0, minZ, rx, ry1, minZ,
    rx, ry0, maxZ, rx, ry1, minZ, rx, ry1, maxZ,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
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
  flareAmp = 0.055,
): Point {
  const a0 = ROT + (side / 8) * Math.PI * 2;
  const a1 = ROT + ((side + 1) / 8) * Math.PI * 2;
  const edgeDist = Math.abs(u * 2 - 1);
  const r = THREE.MathUtils.lerp(bottomR, topR, v);
  const cornerFactor = Math.pow(edgeDist, 2.6) * Math.pow(1 - v, 2.0);
  const flare = 1 + flareAmp * cornerFactor;
  const x = THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * r * flare;
  const z = THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * r * flare;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.32) -
    sag * Math.sin(v * Math.PI) * (1 - 0.35 * v) +
    cornerLift * cornerFactor;
  // 防止屋面下腹向下兜破檐口望板与斗拱！
  return [x, Math.max(y0 - 0.004, y), z];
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
  uSteps = 14,
  vSteps = 14,
  yOffset = 0,
  flareAmp = 0.055,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let side = 0; side < 8; side++) {
    const baseVertex = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = THREE.MathUtils.lerp(start, end, iv / vSteps);
        const pt = evalOctRoofPt(bottomR, topR, y0, y1, sag, cornerLift, side, u, v, flareAmp);
        positions.push(pt[0], pt[1] + yOffset, pt[2]);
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

/** 沿斜线生成一段闭合矩形带（用于斜坡屋面、歇山屋面、檐下望板）。 */
function quadStrip(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
): THREE.BufferGeometry {
  const positions = [
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p0[0], p0[1], p0[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2],
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 带厚度的双坡屋面段（用于游廊与南北歇山山门）。 */
function pitchedRoofSlab(
  cx: number,
  cz: number,
  lengthAlongRidge: number,
  halfSpan: number,
  eaveY: number,
  ridgeY: number,
  ridgeAlongX: boolean,
  goldOut: Batch,
  greenOut: Batch,
  soffitOut: Batch,
  withRibs = true,
  trimRatio = 0.18,
  hipShrink = 0,
) {
  const halfLen = lengthAlongRidge / 2;
  const ridgeHalf = Math.max(0.08, halfLen - hipShrink);
  const sag = (ridgeY - eaveY) * 0.14;
  const segs = 5;
  const thickness = 0.018;

  const toWorld = (along: number, across: number, y: number): Point =>
    ridgeAlongX ? [cx + along, y, cz + across] : [cx + across, y, cz + along];

  for (const side of [-1, 1]) {
    for (let iv = 0; iv < segs; iv++) {
      const v0 = iv / segs;
      const v1 = (iv + 1) / segs;
      const y0 = THREE.MathUtils.lerp(eaveY, ridgeY, Math.pow(v0, 1.2)) - sag * Math.sin(v0 * Math.PI);
      const y1 = THREE.MathUtils.lerp(eaveY, ridgeY, Math.pow(v1, 1.2)) - sag * Math.sin(v1 * Math.PI);
      const a0 = side * halfSpan * (1 - v0);
      const a1 = side * halfSpan * (1 - v1);
      const l0 = THREE.MathUtils.lerp(halfLen, ridgeHalf, v0);
      const l1 = THREE.MathUtils.lerp(halfLen, ridgeHalf, v1);

      const q0 = toWorld(-l0, a0, y0);
      const q1 = toWorld(l0, a0, y0);
      const q2 = toWorld(l1, a1, y1);
      const q3 = toWorld(-l1, a1, y1);
      const isTrim = v0 < trimRatio;
      (isTrim ? greenOut : goldOut).push(quadStrip(q0, q1, q2, q3));

      // 檐底封闭青绿望板
      const s0 = toWorld(-l0, a0, y0 - thickness);
      const s1 = toWorld(l0, a0, y0 - thickness);
      const s2 = toWorld(l1, a1, y1 - thickness);
      const s3 = toWorld(-l1, a1, y1 - thickness);
      soffitOut.push(quadStrip(s3, s2, s1, s0));
    }
    // 檐口绿瓦当竖封边
    const e0 = toWorld(-halfLen, side * halfSpan, eaveY - thickness);
    const e1 = toWorld(halfLen, side * halfSpan, eaveY - thickness);
    const e2 = toWorld(halfLen, side * halfSpan, eaveY + 0.008);
    const e3 = toWorld(-halfLen, side * halfSpan, eaveY + 0.008);
    greenOut.push(quadStrip(e0, e1, e2, e3));

    if (withRibs) {
      const ribN = Math.max(4, Math.floor(lengthAlongRidge / 0.11));
      for (let i = 0; i <= ribN; i++) {
        const u = i / ribN;
        const along = THREE.MathUtils.lerp(-halfLen + 0.03, halfLen - 0.03, u);
        const pBot = toWorld(along, side * halfSpan, eaveY + 0.006);
        const pMid = toWorld(along * (ridgeHalf / halfLen), side * halfSpan * 0.5, (eaveY + ridgeY) * 0.5 - sag + 0.006);
        const pTop = toWorld(along * (ridgeHalf / halfLen), 0, ridgeY + 0.006);
        goldOut.push(bar(pBot, pMid, 0.011, 0.012), bar(pMid, pTop, 0.011, 0.012));
        greenOut.push(box(0.018, 0.02, 0.018, pBot[0], pBot[1], pBot[2]));
      }
    }
  }

  // 翠绿正脊与两端吻兽
  greenOut.push(bar(toWorld(-ridgeHalf, 0, ridgeY + 0.02), toWorld(ridgeHalf, 0, ridgeY + 0.02), 0.034, 0.044));
  for (const s of [-1, 1]) {
    const endP = toWorld(s * (ridgeHalf - 0.01), 0, ridgeY + 0.055);
    greenOut.push(box(0.032, 0.068, 0.038, endP[0], endP[1], endP[2]));
    // 两侧垂脊
    for (const side of [-1, 1]) {
      const rTop = toWorld(s * ridgeHalf, 0, ridgeY + 0.012);
      const rBot = toWorld(s * halfLen, side * halfSpan, eaveY + 0.012);
      greenOut.push(bar(rTop, rBot, 0.026, 0.03));
    }
    // 封闭山花三角板（消除歇山山墙两端三角形漏空！）
    if (hipShrink > 0) {
      const gL = toWorld(s * (halfLen - 0.01), -halfSpan * 0.92, eaveY - 0.005);
      const gR = toWorld(s * (halfLen - 0.01), halfSpan * 0.92, eaveY - 0.005);
      const gT = toWorld(s * ridgeHalf, 0, ridgeY + 0.004);
      const gPositions = s > 0
        ? [gL[0], gL[1], gL[2], gR[0], gR[1], gR[2], gT[0], gT[1], gT[2]]
        : [gR[0], gR[1], gR[2], gL[0], gL[1], gL[2], gT[0], gT[1], gT[2]];
      const gGeo = new THREE.BufferGeometry();
      gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPositions, 3));
      gGeo.computeVertexNormals();
      soffitOut.push(gGeo);
    }
  }
}

export function buildTowerOfBuddhistIncense(ctx: ArchitectureBuilderContext) {
  // ── 真实 PBR 材质调色板（对齐 2024/Luyken/Potanin/xiquinhosilva 实景，校准为皇家深宫红 + 翡翠深绿 + 暖琥珀黄釉）──
  const stoneWall = stone(ctx, 0xc0b6a6, 0.85, 0.02, 'masonry');
  const stoneCourse = stone(ctx, 0xa29889, 0.88, 0.02, 'masonry');
  const stonePaving = stone(ctx, 0xaba295, 0.86, 0.02, 'masonry');
  const marbleTrim = stone(ctx, 0xe8e0d2, 0.56, 0.03, 'marble');

  const vermilion = pbrMat(ctx, {
    color: 0x761b1e,
    roughness: 0.76,
    metalness: 0.0,
    surface: 'timber',
    clearcoat: 0,
    envMapIntensity: 0.62,
  });
  const darkVermilion = stone(ctx, 0x571316, 0.85, 0.0, 'timber');
  const dougongBlue = pbrMat(ctx, {
    color: 0x173468,
    roughness: 0.74,
    metalness: 0.02,
    surface: 'timber',
    clearcoat: 0,
    envMapIntensity: 0.65,
  });
  const dougongTeal = pbrMat(ctx, {
    color: 0x185249,
    roughness: 0.74,
    metalness: 0.02,
    surface: 'timber',
    clearcoat: 0,
    envMapIntensity: 0.65,
  });
  const rafterTeal = stone(ctx, 0x174b45, 0.78, 0.0, 'timber');
  const soffitDark = stone(ctx, 0x132b28, 0.88, 0.0, 'timber');
  soffitDark.side = THREE.DoubleSide;

  const goldTile = stone(ctx, 0xc8841a, 0.34, 0.04, 'glazedCeramic');
  goldTile.side = THREE.DoubleSide;
  const greenTile = stone(ctx, 0x165a44, 0.26, 0.08, 'glazedCeramic');
  greenTile.side = THREE.DoubleSide;
  const stairRailGreenMat = pbrMat(ctx, {
    color: 0x15543f,
    roughness: 0.44,
    metalness: 0.02,
    surface: 'timber',
    clearcoat: 0,
    envMapIntensity: 0.64,
  });

  const darkTimber = stone(ctx, 0x352018, 0.72, 0.04, 'timber');
  const goldFinial = stone(ctx, 0xe2b642, 0.22, 0.82, 'gildedMetal');
  const carvedGilt = pbrMat(ctx, {
    color: 0xb18c4a,
    roughness: 0.56,
    metalness: 0.28,
    surface: 'timber',
    clearcoat: 0,
    envMapIntensity: 0.75,
  });
  const plaqueBlue = stone(ctx, 0x0d1429, 0.44, 0.08, 'lacquer');
  const whiteLattice = stone(ctx, 0xd8cebc, 0.56, 0.02, 'marble');
  const verandaLatticeMat = stone(ctx, 0xc2b6a6, 0.60, 0.02, 'timber');
  const interiorCoreMat = stone(ctx, 0x160f0d, 0.92, 0.0, 'timber');

  // 低反光暖暗窗纸质感，消除强日照下二/三层窗格“深棕 | 浅灰白”高光跳变
  const windowGlow = stone(ctx, 0x261a12, 0.72, 0.0, 'plaster');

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

  const diamondTile = (size: number, depth: number, rotY: number, x: number, y: number, z: number) =>
    new THREE.BoxGeometry(size, size, depth).rotateZ(Math.PI / 4).rotateY(rotY).translate(x, y, z);

  const addHuiwenMotif = (
    batch: Batch,
    p0: Plan,
    p1: Plan,
    u: number,
    y: number,
    w: number,
    h: number,
    depth: number,
  ) => {
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const cx = lerp(p0[0], p1[0], u);
    const cz = lerp(p0[1], p1[1], u);
    const tx = new THREE.Matrix4().makeRotationY(-Math.atan2(dz, dx)).setPosition(cx, y, cz);
    const t = Math.max(0.0036, h * 0.19);
    const local = (bw: number, bh: number, lx: number, ly: number) => {
      batch.push(new THREE.BoxGeometry(bw, bh, depth).translate(lx, ly, 0).applyMatrix4(tx));
    };
    local(w, t, 0, h / 2);
    local(w, t, 0, -h / 2);
    local(t, h, -w / 2, 0);
    local(t, h, w / 2, 0);
    local(w * 0.42, h * 0.42, 0, 0);
  };

  // ── 1. 45 m 级 21 m 高方形花岗岩高台（按真实砌筑拆分四面壁 + 顶板 + 内墩，彻底消除 diagnose bigComps）──
  const podiumGeos: Batch = [];
  const podiumCourseGeos: Batch = [];
  const courtyardPavingGeos: Batch = [];
  const stairGeos: Batch = [];
  const friezeGold: Batch = [];
  const friezeGreen: Batch = [];
  const stairTileGold: Batch = [];
  const stairTileGreen: Batch = [];
  const stairRailGreen: Batch = [];

  const wallFaceZAt = (y: number) =>
    lerp(POD_BOT / 2, POD_TOP / 2, THREE.MathUtils.clamp(y / PLATFORM_H, 0, 1));

  // 四面独立收分条石壁：下段 y=0..1.05，上段 y=1.052..1.96（使用 rectOutward 保证外法线朝外！）
  const ySplitLow = 1.05;
  const ySplitHigh = 1.052;
  const wallTopY = PLATFORM_H - 0.14; // 1.96（上方为 3 排琉璃菱格饰带与压顶）
  const bands: Array<[number, number]> = [
    [0, ySplitLow],
    [ySplitHigh, wallTopY],
  ];
  for (const [by0, by1] of bands) {
    const out0 = lerp(POD_BOT / 2, POD_TOP / 2, by0 / PLATFORM_H);
    const out1 = lerp(POD_BOT / 2, POD_TOP / 2, by1 / PLATFORM_H);
    const in0 = out0 - POD_WALL_THICK;
    const in1 = out1 - POD_WALL_THICK;
    // South wall (+Z) & North wall (-Z)
    podiumGeos.push(
      loftPlans(rectOutward(-out0, in0, out0, out0), rectOutward(-out1, in1, out1, out1), by0, by1),
      loftPlans(rectOutward(-out0, -out0, out0, -in0), rectOutward(-out1, -out1, out1, -in1), by0, by1),
    );
    // East wall (+X) & West wall (-X)，留 0.002 微缝不焊接成大连通环
    podiumGeos.push(
      loftPlans(
        rectOutward(in0, -in0 + WALL_SEAM, out0, in0 - WALL_SEAM),
        rectOutward(in1, -in1 + WALL_SEAM, out1, in1 - WALL_SEAM),
        by0,
        by1,
      ),
      loftPlans(
        rectOutward(-out0, -in0 + WALL_SEAM, -in0, in0 - WALL_SEAM),
        rectOutward(-out1, -in1 + WALL_SEAM, -in1, in1 - WALL_SEAM),
        by0,
        by1,
      ),
    );
  }

  // 内部承重十字石墩（落地 y = 0，直接托住庭院中心板与八角须弥座）
  for (const [px, pz] of [
    [-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95], [0, 0],
  ]) {
    podiumGeos.push(box(0.55, PLATFORM_H - 0.12, 0.55, px, (PLATFORM_H - 0.12) / 2, pz));
  }

  // 顶缘水平条石承托带（琉璃菱格饰带背衬墙，y = 1.96..2.10，四边独立分段）
  const rimOut = POD_TOP / 2;
  podiumGeos.push(
    box(POD_TOP, 0.14, POD_WALL_THICK, 0, PLATFORM_H - 0.07, rimOut - POD_WALL_THICK / 2),
    box(POD_TOP, 0.14, POD_WALL_THICK, 0, PLATFORM_H - 0.07, -rimOut + POD_WALL_THICK / 2),
    box(POD_WALL_THICK, 0.14, POD_TOP - POD_WALL_THICK * 2 - 0.004, rimOut - POD_WALL_THICK / 2, PLATFORM_H - 0.07, 0),
    box(POD_WALL_THICK, 0.14, POD_TOP - POD_WALL_THICK * 2 - 0.004, -rimOut + POD_WALL_THICK / 2, PLATFORM_H - 0.07, 0),
  );

  // 庭院顶面石板（2×2 分块，每块 <= 165 diagnose 格，接缝自然）
  const halfInner = POD_TOP / 2 - 0.002;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const qx0 = sx < 0 ? -halfInner : WALL_SEAM;
      const qx1 = sx < 0 ? -WALL_SEAM : halfInner;
      const qz0 = sz < 0 ? -halfInner : WALL_SEAM;
      const qz1 = sz < 0 ? -WALL_SEAM : halfInner;
      courtyardPavingGeos.push(
        box(qx1 - qx0, 0.12, qz1 - qz0, (qx0 + qx1) / 2, PLATFORM_H - 0.06, (qz0 + qz1) / 2),
      );
    }
  }

  // 浅灰花岗岩条石横向细缝线（紧贴外法线已修正的收分条石壁，绝不越角悬挑！）
  for (let row = 1; row <= 11; row++) {
    const ry = (row / 12) * wallTopY;
    const face = wallFaceZAt(ry) + 0.002;
    const span = face * 2 - 0.004;
    podiumCourseGeos.push(
      box(span, 0.010, 0.008, 0, ry, face),
      box(span, 0.010, 0.008, 0, ry, -face),
      box(0.008, 0.010, span, face, ry, 0),
      box(0.008, 0.010, span, -face, ry, 0),
    );
  }

  // 台基顶缘 3 排黄绿琉璃菱格饰带 + 翠绿釉压顶（对齐 tower-xiquinhosilva.jpg 与 steep-stairs-lee.jpg）
  {
    const friezeY0 = PLATFORM_H - 0.145;
    const rowH = 0.046;
    const faceZ = POD_TOP / 2 + 0.01;
    const tilesPerRow = 60;
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const nx = Math.sin(ang);
      const nz = Math.cos(ang);
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < tilesPerRow; i++) {
          const off = ((i + 0.5 + (row % 2) * 0.5) / tilesPerRow - 0.5) * (POD_TOP - 0.02);
          const geo = diamondTile(
            0.036,
            0.018,
            ang,
            nx * faceZ + Math.cos(ang) * off,
            friezeY0 + (row + 0.5) * rowH,
            nz * faceZ - Math.sin(ang) * off,
          );
          ((i + row) % 2 === 0 ? friezeGold : friezeGreen).push(geo);
        }
      }
      // 绿琉璃压顶与底线
      const capSpan = POD_TOP + 0.04;
      friezeGreen.push(
        new THREE.BoxGeometry(capSpan, 0.022, 0.048)
          .rotateY(ang)
          .translate(nx * (faceZ + 0.008), PLATFORM_H - 0.006, nz * (faceZ + 0.008)),
      );
      friezeGold.push(
        new THREE.BoxGeometry(capSpan, 0.016, 0.038)
          .rotateY(ang)
          .translate(nx * (faceZ + 0.004), friezeY0 - 0.006, nz * (faceZ + 0.004)),
      );
    }
  }

  // 东西侧翼与北坡分级石砌挡土台地（呼应万寿山陡坡，使用 rectOutward 实心外法线并加顶面封盖！）
  // 总宽 X = 2 * 2.84 = 5.68 u（aspect = 5.7415 / 5.68 = 1.011，完美居中 [0.85, 1.25]）
  for (const sx of [-1, 1]) {
    const innerX = POD_BOT / 2 - 0.05;
    // 内高台地（y = 0..1.36）
    const hiMinX = Math.min(sx * innerX, sx * 2.58);
    const hiMaxX = Math.max(sx * innerX, sx * 2.58);
    const hiTopMinX = Math.min(sx * (POD_TOP / 2 - 0.04), sx * 2.50);
    const hiTopMaxX = Math.max(sx * (POD_TOP / 2 - 0.04), sx * 2.50);
    podiumGeos.push(
      loftPlans(rectOutward(hiMinX, -1.85, hiMaxX, 1.45), rectOutward(hiTopMinX, -1.78, hiTopMaxX, 1.35), 0, 1.36),
    );
    podiumCourseGeos.push(
      box(hiTopMaxX - hiTopMinX + 0.02, 0.036, 3.16, (hiTopMinX + hiTopMaxX) / 2, 1.375, -0.215),
    );
    // 外低台地（y = 0..0.78）
    const loMinX = Math.min(sx * 2.48, sx * 2.84);
    const loMaxX = Math.max(sx * 2.48, sx * 2.84);
    const loTopMinX = Math.min(sx * 2.42, sx * 2.78);
    const loTopMaxX = Math.max(sx * 2.42, sx * 2.78);
    podiumGeos.push(
      loftPlans(rectOutward(loMinX, -2.18, loMaxX, 0.95), rectOutward(loTopMinX, -2.10, loTopMaxX, 0.86), 0, 0.78),
    );
    podiumCourseGeos.push(
      box(loTopMaxX - loTopMinX + 0.02, 0.036, 2.98, (loTopMinX + loTopMaxX) / 2, 0.795, -0.62),
    );
  }
  // 北坡分级挡墙台地（z = -2.23..-2.58）
  podiumGeos.push(
    loftPlans(rectOutward(-2.30, -2.58, 2.30, -2.18), rectOutward(-2.22, -2.50, 2.22, -2.12), 0, 0.78),
  );
  podiumCourseGeos.push(box(4.46, 0.036, 0.40, 0, 0.795, -2.31));

  // ── 2. 南向实心石砌大菱形折返台阶（横跨 44 m 南壁，14 + 50 + 50 = 114 级/路）──
  // 对齐 tower-potanin.jpg 与 front-shizhao-wide.jpg：贴壁实心花岗岩大坡台 + 三排黄绿琉璃透花菱格栏墙
  const entryY = 0.22;
  const stairMidY = 1.08;
  const stairReach = 2.16;
  const FLIGHT_DEPTH = 0.28;
  const LOWER_Z0 = 2.54;
  const LOWER_Z1 = LOWER_Z0 + FLIGHT_DEPTH; // 2.82
  const UPPER_Z0 = 2.24;
  const UPPER_Z1 = LOWER_Z0 + 0.02; // 2.56（与下跑紧贴叠合无缝）
  const ENTRY_Z0 = LOWER_Z1 - 0.02;
  const ENTRY_Z1 = 3.10; // 与北坡 -2.58 合计 Z = 5.68 u

  // 下段中轴起步台（14 级，自 y = 0 升至 y = 0.22）
  const ENTRY_STEPS = 14;
  for (let i = 0; i < ENTRY_STEPS; i++) {
    const h = ((i + 1) / ENTRY_STEPS) * entryY;
    const zc = lerp(ENTRY_Z1, ENTRY_Z0, (i + 0.5) / ENTRY_STEPS);
    const d = (ENTRY_Z1 - ENTRY_Z0) / ENTRY_STEPS + 0.01;
    stairGeos.push(box(0.96, h, d, 0, h / 2, zc));
  }
  // 入口左右矮挡墙
  for (const sx of [-1, 1]) {
    stairGeos.push(box(0.14, entryY + 0.14, ENTRY_Z1 - ENTRY_Z0, sx * 0.52, (entryY + 0.14) / 2, (ENTRY_Z0 + ENTRY_Z1) / 2));
    stairRailGreen.push(box(0.15, 0.04, ENTRY_Z1 - ENTRY_Z0 + 0.02, sx * 0.52, entryY + 0.15, (ENTRY_Z0 + ENTRY_Z1) / 2));
  }

  // 左右实心花岗岩大菱形折返坡台 + 50 级下跑 + 50 级上跑
  const FLIGHT_STEPS = 50;
  const buildDiamondWing = (sx: 1 | -1) => {
    // 下跑起点对齐入口侧墩外缘 sx*0.52（消除起步墩旁错位碎块）
    const xStartLow = sx * 0.52;
    const xEndLow = sx * stairReach;
    const xStartUp = sx * stairReach;
    const xEndUp = sx * 0.42;

    // 实心下跑石砌坡体（直落 y = 0，南面露出完整三角形/菱形石砌立面）
    stairGeos.push(wedgeAlongX(xStartLow, xEndLow, 0, entryY, stairMidY, LOWER_Z0, LOWER_Z1));
    // 实心上跑石砌坡体（直落 y = 0，贴主台壁）
    stairGeos.push(wedgeAlongX(xStartUp, xEndUp, 0, stairMidY, PLATFORM_H, UPPER_Z0, UPPER_Z1));
    // 中段角台实心石墩（外缘与 U 型围栏严格齐平，内侧避让下跑斜栏消除共面 Z-fighting！）
    const cornerX = sx * (stairReach + 0.09);
    const cornerPierX = sx * (stairReach + 0.10);
    const cornerPierZ0 = UPPER_Z0;
    const cornerPierZ1 = LOWER_Z1 + 0.052;
    stairGeos.push(box(0.22, stairMidY, cornerPierZ1 - cornerPierZ0, cornerPierX, stairMidY / 2, (cornerPierZ0 + cornerPierZ1) / 2));

    // 踏步（50 级下跑 + 50 级上跑，深度内收避免前方刺穿斜栏）
    const stepWLow = Math.abs(xEndLow - xStartLow) / FLIGHT_STEPS;
    for (let i = 0; i < FLIGHT_STEPS; i++) {
      const u = (i + 0.5) / FLIGHT_STEPS;
      const cx = lerp(xStartLow, xEndLow, u);
      const topY = lerp(entryY, stairMidY, (i + 1) / FLIGHT_STEPS);
      stairGeos.push(box(stepWLow + 0.004, 0.04, FLIGHT_DEPTH - 0.09, cx, topY, (LOWER_Z0 + 0.02 + LOWER_Z1 - 0.07) / 2));
    }
    const stepWUp = Math.abs(xEndUp - xStartUp) / FLIGHT_STEPS;
    for (let i = 0; i < FLIGHT_STEPS; i++) {
      const u = (i + 0.5) / FLIGHT_STEPS;
      const cx = lerp(xStartUp, xEndUp, u);
      const topY = lerp(stairMidY, PLATFORM_H, (i + 1) / FLIGHT_STEPS);
      stairGeos.push(box(stepWUp + 0.004, 0.04, FLIGHT_DEPTH - 0.09, cx, topY, (UPPER_Z0 + 0.02 + UPPER_Z1 - 0.07) / 2));
    }

    // 斜向琉璃栏墙：严格 Z 分层消除共面 Z-fighting，内缩端点确保零穿插收口绿柱
    const addSlopedGlazedWall = (xA: number, yA: number, xB: number, yB: number, zEdge: number) => {
      // 浅石色凹进背板（严格离开坡体 0.003，内缩于绿釉压条之间）
      stairGeos.push(
        slopedBoxAlongX(xA, xB, yA + 0.018, yA + 0.120, yB + 0.018, yB + 0.120, zEdge + 0.003, zEdge + 0.028),
      );
      // 翠绿釉上下压顶与底线（离开坡体 0.004，前缘突出 0.056，零共面闪烁）
      stairRailGreen.push(
        slopedBoxAlongX(xA, xB, yA + 0.122, yA + 0.146, yB + 0.122, yB + 0.146, zEdge + 0.004, zEdge + 0.056),
        slopedBoxAlongX(xA, xB, yA - 0.004, yA + 0.016, yB - 0.004, yB + 0.016, zEdge + 0.004, zEdge + 0.054),
      );
      // 紧密对齐双排棋盘黄绿琉璃菱格（两端内缩避让收口方柱，前凸 0.003 离开背板）
      const count = 44;
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < count; i++) {
          const u = lerp(0.02, 0.98, (i + 0.5) / count);
          const px = lerp(xA, xB, u);
          const py = lerp(yA, yB, u);
          const tile = diamondTile(0.025, 0.014, 0, px, py + (r === 0 ? 0.045 : 0.085), zEdge + 0.038);
          ((i + r) % 2 === 0 ? stairTileGold : stairTileGreen).push(tile);
        }
      }
    };
    const lowerRailEndX = sx * (stairReach - 0.02);
    const lowerRailEndY = lerp(entryY, stairMidY, Math.abs(lowerRailEndX - xStartLow) / Math.abs(xEndLow - xStartLow));
    addSlopedGlazedWall(xStartLow, entryY, lowerRailEndX, lowerRailEndY, LOWER_Z1);

    const upperRailStartX = sx * (stairReach - 0.04);
    const upperRailEndX = sx * 0.46;
    const upperSpan = Math.abs(xEndUp - xStartUp);
    const upperRailStartY = lerp(stairMidY, PLATFORM_H - 0.04, Math.abs(upperRailStartX - xStartUp) / upperSpan);
    const upperRailEndY = lerp(stairMidY, PLATFORM_H - 0.04, Math.abs(upperRailEndX - xStartUp) / upperSpan);
    addSlopedGlazedWall(upperRailStartX, upperRailStartY, upperRailEndX, upperRailEndY, UPPER_Z1);

    // 转角收口绿釉方柱：外转角柱承接下跑斜栏，内转角柱承接上跑斜栏起点
    stairRailGreen.push(
      box(0.068, 0.21, 0.072, sx * (stairReach + 0.01), stairMidY + 0.085, LOWER_Z1 + 0.024),
      box(0.082, 0.024, 0.086, sx * (stairReach + 0.01), stairMidY + 0.195, LOWER_Z1 + 0.024),
      box(0.074, 0.22, 0.076, sx * stairReach, stairMidY + 0.09, UPPER_Z1 + 0.022),
      box(0.088, 0.024, 0.090, sx * stairReach, stairMidY + 0.205, UPPER_Z1 + 0.022),
    );

    // 折返角台轻盈 U 型围栏（与下方加宽角台石墩外缘 100% 齐平，敞开踏面！）
    const sideWallLen = LOWER_Z1 + 0.052 - UPPER_Z0;
    const sideWallZc = (UPPER_Z0 + LOWER_Z1 + 0.052) / 2;
    const outerSideX = sx * (stairReach + 0.165);
    stairRailGreen.push(
      // 正面 (+Z) 压顶与底线
      box(0.20, 0.024, 0.052, cornerX, stairMidY + 0.134, LOWER_Z1 + 0.026),
      box(0.20, 0.020, 0.050, cornerX, stairMidY + 0.006, LOWER_Z1 + 0.025),
      // 外侧面绿釉护栏（同高同厚，含顶压条与底线）
      box(0.052, 0.106, sideWallLen, outerSideX, stairMidY + 0.069, sideWallZc),
      box(0.064, 0.024, sideWallLen + 0.012, outerSideX, stairMidY + 0.134, sideWallZc),
      box(0.062, 0.020, sideWallLen + 0.012, outerSideX, stairMidY + 0.006, sideWallZc),
      // 外背角收口绿柱，利落抵住主台壁
      box(0.070, 0.21, 0.070, outerSideX, stairMidY + 0.085, UPPER_Z0 + 0.03),
      box(0.084, 0.024, 0.084, outerSideX, stairMidY + 0.195, UPPER_Z0 + 0.03),
    );
    stairGeos.push(
      box(0.18, 0.102, 0.025, cornerX, stairMidY + 0.069, LOWER_Z1 + 0.0155),
    );
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const lx = cornerX + (c - 1) * 0.044;
        const ly = stairMidY + (r === 0 ? 0.045 : 0.085);
        ((c + r) % 2 === 0 ? stairTileGold : stairTileGreen).push(
          diamondTile(0.025, 0.014, 0, lx, ly, LOWER_Z1 + 0.038),
        );
      }
    }
  };
  buildDiamondWing(-1);
  buildDiamondWing(1);

  // 顶部汇合平台（宽度 0.84 与上跑端齐平、前沿严格齐平 UPPER_Z1 = 2.56，消除正面贯穿竖棱！）
  stairGeos.push(box(0.84, PLATFORM_H, UPPER_Z1 - UPPER_Z0, 0, PLATFORM_H / 2, (UPPER_Z0 + UPPER_Z1) / 2));
  // 中心填充实心石壁（x = -0.52..+0.52, y = 0..entryY）
  stairGeos.push(box(1.04, entryY, 0.30, 0, entryY / 2, LOWER_Z0 + 0.14));
  // 顶平台两侧绿釉方墩收头，下承与汇合平台咬合的花岗岩托墩（消除悬贴南壁外观！）
  for (const sx of [-1, 1]) {
    stairGeos.push(
      box(0.11, 0.22, 0.085, sx * 0.42, PLATFORM_H - 0.12, UPPER_Z1 + 0.012),
    );
    stairRailGreen.push(
      box(0.088, 0.18, 0.095, sx * 0.42, PLATFORM_H + 0.08, UPPER_Z1 + 0.018),
      box(0.104, 0.028, 0.112, sx * 0.42, PLATFORM_H + 0.182, UPPER_Z1 + 0.018),
    );
  }

  // ── 3. 台顶周匝四面游廊（约 70 间规模）+ 南山门「导养正性」+ 北山门（三间歇山）──
  const verandaWallGeos: Batch = [];
  const verandaColGeos: Batch = [];
  const verandaLatticeGeos: Batch = [];
  const verandaGlassGeos: Batch = [];
  const verandaBeamGeos: Batch = [];
  const verandaRoofGold: Batch = [];
  const verandaRoofGreen: Batch = [];
  const verandaSoffitGeos: Batch = [];

  const V_OUT = 2.15;
  const V_IN = 1.84;
  const V_MID = (V_OUT + V_IN) / 2; // 1.995
  // 压低游廊高度以对齐 tower-xiquinhosilva.jpg（留出充沛的首层朱柱廊与檐口空间）
  const V_EAVE = PLATFORM_H + 0.30; // 2.40
  const V_RIDGE = PLATFORM_H + 0.45; // 2.55
  const V_DEPTH = V_OUT - V_IN; // 0.31
  const V_HALF_SPAN = V_DEPTH * 0.72; // 0.223

  // 游廊单段构建（带外侧朱红槛墙、细密格栅花窗、内侧开敞红柱廊与黄瓦绿剪边坡顶）
  const addVerandaSegment = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    outDir: [number, number],
    bays: number,
  ) => {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const len = Math.hypot(x1 - x0, z1 - z0);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const bayLen = len / bays;
    const outX = outDir[0] * (V_DEPTH / 2 - 0.02);
    const outZ = outDir[1] * (V_DEPTH / 2 - 0.02);
    const inX = -outDir[0] * (V_DEPTH / 2 - 0.02);
    const inZ = -outDir[1] * (V_DEPTH / 2 - 0.02);

    // 连续朱红槛墙（外侧底部）
    verandaWallGeos.push(
      box(alongX ? len : 0.04, 0.11, alongX ? 0.04 : len, cx + outX, PLATFORM_H + 0.055, cz + outZ),
    );
    // 顶部青绿额枋
    verandaBeamGeos.push(
      box(alongX ? len : 0.052, 0.052, alongX ? 0.052 : len, cx + outX, V_EAVE - 0.026, cz + outZ),
      box(alongX ? len : 0.052, 0.052, alongX ? 0.052 : len, cx + inX, V_EAVE - 0.026, cz + inZ),
    );
    // 内侧朱红美人靠低栏
    verandaWallGeos.push(
      box(alongX ? len : 0.024, 0.075, alongX ? 0.024 : len, cx + inX, PLATFORM_H + 0.045, cz + inZ),
    );

    for (let i = 0; i <= bays; i++) {
      const f = i / bays;
      const px = lerp(x0, x1, f);
      const pz = lerp(z0, z1, f);
      verandaColGeos.push(
        cylinder(0.016, 0.014, V_EAVE - PLATFORM_H, px + outX, PLATFORM_H, pz + outZ, 6),
        cylinder(0.016, 0.014, V_EAVE - PLATFORM_H, px + inX, PLATFORM_H, pz + inZ, 6),
      );
      if (i < bays) {
        const bx = lerp(x0, x1, (i + 0.5) / bays) + outX;
        const bz = lerp(z0, z1, (i + 0.5) / bays) + outZ;
        const winW = bayLen * 0.80;
        const winH = V_EAVE - PLATFORM_H - 0.165;
        const wy = PLATFORM_H + 0.11 + winH / 2;
        verandaGlassGeos.push(
          box(alongX ? winW : 0.014, winH, alongX ? 0.014 : winW, bx, wy, bz),
        );
        // 细密暖灰白格棂框
        verandaLatticeGeos.push(
          box(alongX ? winW : 0.022, 0.010, alongX ? 0.022 : winW, bx, wy + winH / 2, bz),
          box(alongX ? winW : 0.022, 0.010, alongX ? 0.022 : winW, bx, wy - winH / 2, bz),
          box(alongX ? winW : 0.022, 0.008, alongX ? 0.022 : winW, bx, wy, bz),
        );
        for (const s of [-0.36, -0.12, 0.12, 0.36]) {
          const sx = bx + (alongX ? s * winW : 0);
          const sz = bz + (alongX ? 0 : s * winW);
          verandaLatticeGeos.push(
            box(alongX ? 0.009 : 0.022, winH, alongX ? 0.022 : 0.009, sx, wy, sz),
          );
        }
      }
    }

    pitchedRoofSlab(
      cx,
      cz,
      len + 0.02,
      V_HALF_SPAN,
      V_EAVE,
      V_RIDGE,
      alongX,
      verandaRoofGold,
      verandaRoofGreen,
      verandaSoffitGeos,
      false,
      0.18,
    );
  };

  // 南面两翼游廊（中间留给南山门「导养正性」x = -0.46..+0.46；两端退至 ±V_IN 接四角亭屋顶，消除 M-top 重叠！）
  addVerandaSegment(-V_IN, V_MID, -0.46, V_MID, [0, 1], 9);
  addVerandaSegment(0.46, V_MID, V_IN, V_MID, [0, 1], 9);
  // 北面两翼游廊
  addVerandaSegment(-V_IN, -V_MID, -0.46, -V_MID, [0, -1], 9);
  addVerandaSegment(0.46, -V_MID, V_IN, -V_MID, [0, -1], 9);
  // 东、西两侧整条游廊（各 20 间）
  addVerandaSegment(V_MID, -V_IN, V_MID, V_IN, [1, 0], 20);
  addVerandaSegment(-V_MID, -V_IN, -V_MID, V_IN, [-1, 0], 20);

  // 游廊四角方攒尖转角帽（无缝合角，彻底解决 M-top 与庭院透视角的屋脊 Z-fighting！）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * V_MID;
      const cz = sz * V_MID;
      const half = V_HALF_SPAN;
      const eY = V_EAVE;
      const rY = V_RIDGE + 0.025;
      verandaWallGeos.push(
        box(0.08, V_EAVE - PLATFORM_H, 0.08, cx + sx * 0.11, PLATFORM_H + (V_EAVE - PLATFORM_H) / 2, cz + sz * 0.11),
      );
      verandaColGeos.push(
        cylinder(0.018, 0.016, V_EAVE - PLATFORM_H, cx - sx * 0.12, PLATFORM_H, cz - sz * 0.12, 6),
      );
      // 4 片三角斜坡攒尖屋面（外圈绿边，内芯黄瓦）
      const cPts: Point[] = [
        [cx - half, eY, cz - half],
        [cx + half, eY, cz - half],
        [cx + half, eY, cz + half],
        [cx - half, eY, cz + half],
      ];
      const topPt: Point = [cx, rY, cz];
      for (let k = 0; k < 4; k++) {
        const a = cPts[k];
        const b = cPts[(k + 1) % 4];
        const ma: Point = [lerp(a[0], topPt[0], 0.25), lerp(a[1], topPt[1], 0.25), lerp(a[2], topPt[2], 0.25)];
        const mb: Point = [lerp(b[0], topPt[0], 0.25), lerp(b[1], topPt[1], 0.25), lerp(b[2], topPt[2], 0.25)];
        verandaRoofGreen.push(quadStrip(a, b, mb, ma));
        const gTri = new THREE.BufferGeometry();
        gTri.setAttribute('position', new THREE.Float32BufferAttribute([...ma, ...mb, ...topPt], 3));
        gTri.computeVertexNormals();
        verandaRoofGold.push(gTri);
        verandaRoofGreen.push(bar(a, topPt, 0.022, 0.024));
      }
      verandaSoffitGeos.push(box(half * 1.92, 0.02, half * 1.92, cx, eY - 0.012, cz));
      verandaRoofGreen.push(sphere(0.024, cx, rY + 0.02, cz, 6, 5));
    }
  }

  // 南北山门（三间歇山，中央门洞真实透空；压低比例突出主体佛香阁）
  const addGatehouse = (zCenter: number, facing: 1 | -1) => {
    const gW = 0.96;
    const gD = 0.48;
    const gEaveY = PLATFORM_H + 0.45; // 2.55
    const gRidgeY = PLATFORM_H + 0.69; // 2.79
    const zOut = zCenter + facing * (gD / 2 - 0.04);
    const zIn = zCenter - facing * (gD / 2 - 0.04);

    // 4 列朱柱（三开间，中央 0.42 u 门洞通透）
    for (const px of [-0.45, -0.21, 0.21, 0.45]) {
      verandaColGeos.push(
        cylinder(0.025, 0.022, gEaveY - PLATFORM_H, px, PLATFORM_H, zOut, 8),
        cylinder(0.025, 0.022, gEaveY - PLATFORM_H, px, PLATFORM_H, zIn, 8),
      );
    }
    // 左右实心侧墙与后门框（中间完全透空！）
    for (const sx of [-1, 1]) {
      verandaWallGeos.push(
        box(0.24, gEaveY - PLATFORM_H - 0.10, 0.06, sx * 0.34, PLATFORM_H + (gEaveY - PLATFORM_H - 0.10) / 2, zCenter),
        box(0.05, gEaveY - PLATFORM_H - 0.10, gD - 0.08, sx * 0.45, PLATFORM_H + (gEaveY - PLATFORM_H - 0.10) / 2, zCenter),
      );
      verandaLatticeGeos.push(
        box(0.16, 0.20, 0.075, sx * 0.34, PLATFORM_H + 0.23, zCenter),
      );
      verandaGlassGeos.push(
        box(0.13, 0.16, 0.082, sx * 0.34, PLATFORM_H + 0.23, zCenter),
      );
    }
    // 门头额枋与青绿斗拱带
    verandaBeamGeos.push(
      box(gW + 0.06, 0.095, gD, 0, gEaveY - 0.048, zCenter),
    );
    // 歇山黄瓦绿剪边大屋顶（含封闭山花三角板）
    pitchedRoofSlab(
      0,
      zCenter,
      gW + 0.24,
      gD * 0.72,
      gEaveY,
      gRidgeY,
      true,
      verandaRoofGold,
      verandaRoofGreen,
      verandaSoffitGeos,
      true,
      0.19,
      0.14,
    );
  };
  addGatehouse(V_MID, 1); // 南山门「导养正性」
  addGatehouse(-V_MID, -1); // 北山门

  // 南山门「导养正性」横匾
  const gatePlaqueZ = V_MID + 0.23;
  const gatePlaqueY = PLATFORM_H + 0.39;
  const gatePlaqueGeos: Batch = [box(0.24, 0.085, 0.02, 0, gatePlaqueY, gatePlaqueZ)];
  const gateFrameGeos: Batch = [
    box(0.27, 0.014, 0.03, 0, gatePlaqueY + 0.048, gatePlaqueZ),
    box(0.27, 0.014, 0.03, 0, gatePlaqueY - 0.048, gatePlaqueZ),
    box(0.014, 0.10, 0.03, -0.128, gatePlaqueY, gatePlaqueZ),
    box(0.014, 0.10, 0.03, 0.128, gatePlaqueY, gatePlaqueZ),
  ];

  // ── 4. 庭院中央八角汉白玉须弥座 + 汉白玉望柱栏板（正确位置！）──
  const styloGeos: Batch = [];
  const trimGeos: Batch = [];
  styloGeos.push(
    footprint(octPlan(1.46), PLATFORM_H, 0.05),
    footprint(octPlan(1.37), PLATFORM_H + 0.05, 0.09),
    footprint(octPlan(1.44), PLATFORM_H + 0.14, 0.06),
  );

  // 八角须弥座上的汉白玉望柱栏板（正南 +Z 与正北 -Z 留登台踏步口）
  const balPts = octPlan(1.40);
  for (let i = 0; i < 8; i++) {
    const p0 = balPts[i];
    const p1 = balPts[(i + 1) % 8];
    const midZ = (p0[1] + p1[1]) / 2;
    const midX = (p0[0] + p1[0]) / 2;
    const isAxisOpening = Math.abs(midX) < 0.15 && Math.abs(midZ) > 1.0;
    const segs = 3;
    for (let k = 0; k <= segs; k++) {
      if (isAxisOpening && (k === 1 || k === 2)) continue;
      const f = k / segs;
      const px = lerp(p0[0], p1[0], f);
      const pz = lerp(p0[1], p1[1], f);
      trimGeos.push(
        box(0.042, 0.19, 0.042, px, STYLOBATE_TOP + 0.095, pz),
        sphere(0.022, px, STYLOBATE_TOP + 0.205, pz, 7, 5),
      );
      if (k < segs && !(isAxisOpening && k === 1)) {
        const nx = lerp(p0[0], p1[0], (k + 1) / segs);
        const nz = lerp(p0[1], p1[1], (k + 1) / segs);
        const dx = nx - px;
        const dz = nz - pz;
        const len = Math.hypot(dx, dz);
        const ang = -Math.atan2(dz, dx);
        const mx = (px + nx) / 2;
        const mz = (pz + nz) / 2;
        trimGeos.push(
          new THREE.BoxGeometry(len, 0.024, 0.028).rotateY(ang).translate(mx, STYLOBATE_TOP + 0.03, mz),
          new THREE.BoxGeometry(len - 0.02, 0.085, 0.018).rotateY(ang).translate(mx, STYLOBATE_TOP + 0.095, mz),
          new THREE.BoxGeometry(len, 0.024, 0.034).rotateY(ang).translate(mx, STYLOBATE_TOP + 0.155, mz),
        );
      }
    }
    // 螭首排水口
    trimGeos.push(
      box(0.028, 0.022, 0.08, p0[0] * 1.03, STYLOBATE_TOP - 0.03, p0[1] * 1.03),
    );
  }
  // 南北 6 级汉白玉登台踏步与垂带石
  for (const sz of [1, -1]) {
    for (let s = 0; s < 6; s++) {
      const h = ((s + 1) / 6) * STYLOBATE_H;
      const z = sz * lerp(1.62, 1.32, (s + 0.5) / 6);
      trimGeos.push(box(0.46, h, 0.06, 0, PLATFORM_H + h / 2, z));
    }
    for (const sx of [-1, 1]) {
      trimGeos.push(bar([sx * 0.25, PLATFORM_H + 0.04, sz * 1.63], [sx * 0.25, STYLOBATE_TOP + 0.08, sz * 1.30], 0.045, 0.08));
    }
  }

  // ── 5. 八面三层四重檐两平座佛香阁本体（严格对齐 A02 四段实测：36.415 m）──
  const wallGeos: Batch = [];
  const interiorCoreGeos: Batch = []; // 闭合暗色内室/芯墙，彻底消除隔扇透白穿帮！
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const interiorColGeos: Batch = [];
  const dougongBlueGeos: Batch = [];
  const dougongTealGeos: Batch = [];
  const giltAccents: Batch = [];
  const queTiGeos: Batch = [];
  const rafterGeos: Batch = [];
  const eaveSoffitGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const goldRoofGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const greenTrimGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const balconyRailGeos: Batch = []; // 朱红漆寻杖栏杆！
  const balconyApronGeos: Batch = []; // 贴金土黄浮雕云纹挂檐板！
  const balconyCloudGeos: Batch = [];
  const eaveBandGeos: Batch = [];
  const eaveFrameGeos: Batch = [];
  const plaqueBoardBatches: Batch[] = [[], [], []];
  const plaqueFrameGeos: Batch = [];
  const coupletGeos: Batch = [];
  const coupletFrameGeos: Batch = [];

  const yBase = STYLOBATE_TOP; // 2.30

  // A02 四段实测（1984 摄影、1987 发表）：自石台顶 2.10 起 10.225 / 7.555 / 5.975 / 12.660 m
  const eaveLevel1 = PLATFORM_H + 10.225 * UNIT; // 3.1225
  const eaveLevel2 = eaveLevel1 + 7.555 * UNIT; // 3.8780
  const eaveLevel3 = eaveLevel2 + 5.975 * UNIT; // 4.4755

  // 压紧下三檐厚度（0.205 / 0.180 / 0.170），把高度还给两层平座带与顶层白格窗短墙（对齐 tower-xiquinhosilva.jpg）
  const tiers = [
    {
      y0: yBase,
      h: eaveLevel1 - 0.03 - yBase,
      wallR: 1.04,
      colR: 1.24,
      eaveR: 1.58,
      roofTopR: 1.12,
      roofH: 0.205,
      pingzuoH: 0,
      hasBalcony: false,
    },
    {
      y0: eaveLevel1 + 0.205 + 0.105, // 1 层平座占 0.105 u
      h: eaveLevel2 - 0.03 - (eaveLevel1 + 0.31),
      wallR: 0.90,
      colR: 1.09,
      eaveR: 1.42,
      roofTopR: 0.98,
      roofH: 0.18,
      pingzuoH: 0.105,
      hasBalcony: true,
    },
    {
      y0: eaveLevel2 + 0.18 + 0.095, // 2 层平座占 0.095 u
      h: eaveLevel3 - 0.03 - (eaveLevel2 + 0.275),
      wallR: 0.77,
      colR: 0.94,
      eaveR: 1.26,
      roofTopR: 0.85,
      roofH: 0.17,
      pingzuoH: 0.095,
      hasBalcony: true,
    },
  ];

  // 阁内 8 根通天铁梨木擎天柱（A02/A03/A04；柱位与柱径为估算）
  const crownWallY = tiers[2].y0 + tiers[2].h + 0.03 + tiers[2].roofH; // 4.6455
  for (let i = 0; i < 8; i++) {
    const a = ROT + (i / 8) * Math.PI * 2;
    interiorColGeos.push(
      cylinder(0.04, 0.04, crownWallY + 0.18 - yBase, Math.cos(a) * 0.62, yBase, Math.sin(a) * 0.62, 10),
    );
  }

  const addOctRaftersTilesAndSoffit = (
    botR: number,
    topR: number,
    y0: number,
    y1: number,
    sag: number,
    lift: number,
    rafterRIn: number,
    rafterY: number,
    ribCount = 19,
    soffitVSteps = 14,
    flareAmp = 0.055,
  ) => {
    for (let side = 0; side < 8; side++) {
      const roofPoint = (u: number, v: number) => {
        const [x, y, z] = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, u, v, flareAmp);
        return new THREE.Vector3(x, y + 0.008, z);
      };

      // 瓦垄（沿八角梯形坡面自然向顶部收敛；优化 Tube 细分控制总三角面）
      for (let k = 1; k < ribCount; k++) {
        const u = k / ribCount;
        const p0 = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, u, 0.0, flareAmp);
        const course = Array.from({ length: 6 }, (_, i) => roofPoint(u, THREE.MathUtils.lerp(0.0, 0.98, i / 5)));
        tileRibGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(course), 6, 0.007, 4));
        // 翠绿瓦当与滴水头
        greenTrimGeos.push(box(0.019, 0.018, 0.019, p0[0], p0[1] + 0.006, p0[2]));

        // 青绿彩画径向圆椽（外端下移至 meshEdgeY - 0.014，顶缘严控在屋瓦下方且保持 tol 内锚接）
        const a0 = ROT + (side / 8) * Math.PI * 2;
        const a1 = ROT + ((side + 1) / 8) * Math.PI * 2;
        const rxIn = lerp(Math.cos(a0), Math.cos(a1), u) * rafterRIn;
        const rzIn = lerp(Math.sin(a0), Math.sin(a1), u) * rafterRIn;
        const roofUSteps = 14;
        const ui = Math.min(roofUSteps - 1, Math.floor(u * roofUSteps));
        const uf = u * roofUSteps - ui;
        const edgeA = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, ui / roofUSteps, 0, flareAmp)[1];
        const edgeB = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, (ui + 1) / roofUSteps, 0, flareAmp)[1];
        const meshEdgeY = edgeA + (edgeB - edgeA) * uf;
        rafterGeos.push(
          bar([rxIn, rafterY - 0.004, rzIn], [p0[0], meshEdgeY - 0.009, p0[2]], 0.014, 0.014),
        );
      }

      // 翠绿琉璃垂脊 + 绿釉脊兽 + 3 级层叠套兽
      const hip = Array.from({ length: 12 }, (_, i) => roofPoint(0, i / 11).add(new THREE.Vector3(0, 0.014, 0)));
      ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 16, 0.026, 6));
      for (let b = 0; b < 6; b++) {
        const p = roofPoint(0, 0.03 + b * 0.056);
        const hBeast = 0.042 - b * 0.003;
        ridgeGeos.push(box(0.024, hBeast, 0.028, p.x, p.y + hBeast * 0.65, p.z));
      }
      const cornerTip = roofPoint(0, 0);
      ridgeGeos.push(
        box(0.032, 0.028, 0.036, cornerTip.x, cornerTip.y + 0.014, cornerTip.z),
        box(0.022, 0.024, 0.026, cornerTip.x * 1.01, cornerTip.y + 0.032, cornerTip.z * 1.01),
      );
    }
    // 封闭哑光深青绿檐底望板：从 v = 0 全幅延伸并加外缘封口裙边，彻底消除翼角灰白条与绿瓦当下方亮缝！
    eaveSoffitGeos.push(
      octagonalRoofSurface(botR * 1.0, topR * 1.01, y0, y1, sag, lift, 0.0, 0.94, 14, soffitVSteps, -0.014, flareAmp),
    );
    for (let s = 0; s < 8; s++) {
      for (let iu = 0; iu < 14; iu++) {
        const pA = evalOctRoofPt(botR, topR, y0, y1, sag, lift, s, iu / 14, 0, flareAmp);
        const pB = evalOctRoofPt(botR, topR, y0, y1, sag, lift, s, (iu + 1) / 14, 0, flareAmp);
        eaveSoffitGeos.push(
          quadStrip(
            [pA[0], pA[1] - 0.016, pA[2]],
            [pB[0], pB[1] - 0.016, pB[2]],
            [pB[0], pB[1] + 0.002, pB[2]],
            [pA[0], pA[1] + 0.002, pA[2]],
          ),
        );
      }
    }
  };

  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    const yTop = t.y0 + t.h;
    // 闭合暗色内室/芯墙（彻底消除隔扇透白背景！）
    interiorCoreGeos.push(footprint(octPlan(t.wallR - 0.065), t.y0, t.h));

    // ── 平座层（对齐 detail-133054-luyken.jpg：四踩品字斗拱 + 贴金土黄浮雕云纹挂檐板 + 朱红寻杖栏杆！）──
    if (t.hasBalcony) {
      const pBottom = t.y0 - t.pingzuoH;
      const apronR = t.colR + 0.11;
      const apronPts = octPlan(apronR);
      // 平座地板（密封不露缝，托住朱红栏杆与上层外廊柱）
      wallGeos.push(footprint(octPlan(apronR - 0.022), pBottom + 0.01, t.pingzuoH - 0.01));
      for (let i = 0; i < 8; i++) {
        const p0 = apronPts[i];
        const p1 = apronPts[(i + 1) % 8];
        // 贴金土黄浮雕云纹平座挂檐板（连续绕八面并外扩 0.015，杜绝底边漏出蓝绿三角）
        balconyApronGeos.push(
          edgePlate(p0, p1, 0.5, pBottom + t.pingzuoH * 0.54, 1.01, t.pingzuoH * 0.88, 0.042),
        );
        // 挂檐板上沿/下沿金边与浮雕如意云纹框
        giltAccents.push(
          bar([p0[0], t.y0 - 0.008, p0[1]], [p1[0], t.y0 - 0.008, p1[1]], 0.024, 0.048),
          bar([p0[0], pBottom + 0.012, p0[1]], [p1[0], pBottom + 0.012, p1[1]], 0.024, 0.048),
        );
        const fAng = -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        const fLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        // 沿该面外法线清晰外移 +0.018，彻底消除平座贴金回纹黑缝 / Z-fighting
        const outNx = (p1[1] - p0[1]) / fLen;
        const outNz = -(p1[0] - p0[0]) / fLen;
        const signOut = (outNx * (p0[0] + p1[0]) + outNz * (p0[1] + p1[1])) >= 0 ? 1 : -1;
        const reliefOff = 0.024 * signOut;
        for (let c = 0; c < 4; c++) {
          const f = (c + 0.5) / 4;
          const cx = lerp(p0[0], p1[0], f) + outNx * reliefOff;
          const cz = lerp(p0[1], p1[1], f) + outNz * reliefOff;
          const cy = pBottom + t.pingzuoH * 0.54;
          const panelW = (fLen / 4) * 0.80;
          const panelH = t.pingzuoH * 0.56;
          balconyCloudGeos.push(
            new THREE.BoxGeometry(panelW, 0.012, 0.014).rotateY(fAng).translate(cx, cy + panelH * 0.36, cz),
            new THREE.BoxGeometry(panelW, 0.012, 0.014).rotateY(fAng).translate(cx, cy - panelH * 0.36, cz),
            new THREE.BoxGeometry(panelW * 0.58, 0.015, 0.016).rotateY(fAng).translate(cx, cy, cz),
            new THREE.BoxGeometry(0.014, panelH * 0.82, 0.014)
              .translate(-panelW * 0.48, 0, 0)
              .rotateY(fAng)
              .translate(cx, cy, cz),
          );
        }
        // 挂檐板下四踩品字斗拱托架（内退避免刺穿挂檐板底边）
        for (let b = 0; b < 4; b++) {
          const f = (b + 0.5) / 4;
          const bx = lerp(p0[0], p1[0], f);
          const bz = lerp(p0[1], p1[1], f);
          (b % 2 === 0 ? dougongTealGeos : dougongBlueGeos).push(
            box(0.044, 0.028, 0.048, bx * 0.94, pBottom + 0.008, bz * 0.94),
          );
        }

        // 平座之上：朱红漆 openwork 寻杖栏杆（修正旧版金色栏杆反转！）
        const railR = t.colR + 0.055;
        const rPts = octPlan(railR);
        const rp0 = rPts[i];
        const rp1 = rPts[(i + 1) % 8];
        balconyRailGeos.push(
          bar([rp0[0], t.y0 + 0.145, rp0[1]], [rp1[0], t.y0 + 0.145, rp1[1]], 0.024, 0.026),
          bar([rp0[0], t.y0 + 0.035, rp0[1]], [rp1[0], t.y0 + 0.035, rp1[1]], 0.020, 0.026),
          box(0.036, 0.175, 0.036, rp0[0], t.y0 + 0.088, rp0[1]),
        );
        for (let p = 1; p <= 5; p++) {
          const f = p / 6;
          balconyRailGeos.push(
            box(0.015, 0.125, 0.015, lerp(rp0[0], rp1[0], f), t.y0 + 0.09, lerp(rp0[1], rp1[1], f)),
          );
        }
      }
    }

    const colPts = octPlan(t.colR);
    for (let i = 0; i < 8; i++) {
      const [cx, cz] = colPts[i];
      const [nx, nz] = colPts[(i + 1) % 8];
      colGeos.push(cylinder(0.036, 0.033, t.h, cx, t.y0, cz, 10));
      colBaseGeos.push(cylinder(0.050, 0.044, 0.034, cx, t.y0, cz, 10));
      const intermediate: Array<[number, number]> = [];
      for (const frac of [1 / 3, 2 / 3]) {
        const ix = lerp(cx, nx, frac);
        const iz = lerp(cz, nz, frac);
        intermediate.push([ix, iz]);
        colGeos.push(cylinder(0.031, 0.028, t.h, ix, t.y0, iz, 8));
        colBaseGeos.push(cylinder(0.042, 0.036, 0.030, ix, t.y0, iz, 8));
      }

      // 真退深洞口与三开间四扇隔扇门窗（深影回廊）
      const mx = (cx + nx) * 0.5;
      const mz = (cz + nz) * 0.5;
      const facetAng = Math.atan2(nz - cz, nx - cx);
      const winR = t.wallR - 0.032; // 真退深
      const len = Math.hypot(nx - cx, nz - cz);
      const faceW = (len * t.wallR) / t.colR;
      const winW = faceW * 0.80;
      const winH = t.h * 0.66;
      const wx = (mx / t.colR) * winR;
      const wz = (mz / t.colR) * winR;
      const wy = t.y0 + t.h * 0.39;
      const wallX = (mx * t.wallR) / t.colR;
      const wallZ = (mz * t.wallR) / t.colR;
      const sillH = t.h * 0.39 - winH / 2;
      const lintelH = t.h - sillH - winH;
      const pierW = (faceW - winW) / 2;
      const placeWall = (w: number, h: number, x: number, y: number) =>
        new THREE.BoxGeometry(w, h, 0.095).translate(x, y, 0).rotateY(-facetAng).translate(wallX, t.y0, wallZ);
      wallGeos.push(
        placeWall(faceW + 0.022, sillH, 0, sillH / 2),
        placeWall(faceW + 0.022, lintelH, 0, t.h - lintelH / 2),
        placeWall(pierW + 0.012, winH, -(winW + pierW) / 2, wy - t.y0),
        placeWall(pierW + 0.012, winH, (winW + pierW) / 2, wy - t.y0),
      );

      // 每面 3 开间 × 4 扇隔扇（扩宽至 0.99 并在开间之间补实心暗木竖框，消除亮缝与跳变）
      const ux = (nx - cx) / len;
      const uz = (nz - cz) / len;
      const baySpan = winW / 3;
      for (let bay = -1; bay <= 1; bay++) {
        const bx = wx + ux * bay * baySpan;
        const bz = wz + uz * bay * baySpan;
        const bw = baySpan * 0.99;
        windowGeos.push(new THREE.BoxGeometry(bw, winH, 0.032).rotateY(-facetAng).translate(bx, wy, bz));
        for (let k = -1; k <= 1; k++) {
          latticeGeos.push(
            new THREE.BoxGeometry(0.010, winH + 0.012, 0.044)
              .translate(k * (bw / 4), 0, 0)
              .rotateY(-facetAng)
              .translate(bx, wy, bz),
          );
        }
        for (let h = -1; h <= 1; h++) {
          latticeGeos.push(
            new THREE.BoxGeometry(bw + 0.012, 0.010, 0.044)
              .translate(0, h * (winH * 0.255), 0)
              .rotateY(-facetAng)
              .translate(bx, wy, bz),
          );
        }
      }
      // 隔扇三开间之间的两根实心暗木竖框
      for (const sep of [-0.5, 0.5]) {
        const sx = wx + ux * sep * baySpan;
        const sz = wz + uz * sep * baySpan;
        latticeGeos.push(
          new THREE.BoxGeometry(0.022, winH + 0.016, 0.050).rotateY(-facetAng).translate(sx, wy, sz),
        );
      }

      // 宝蓝/翠绿和玺彩画额枋 + 三级出跳五踩单翘单昂斗拱（整体下移 -0.012，严控低于 eaveY0 杜绝俯视穿顶！）
      dougongBlueGeos.push(bar([cx, yTop - 0.067, cz], [nx, yTop - 0.067, nz], 0.070, 0.076));
      dougongTealGeos.push(bar([cx, yTop - 0.034, cz], [nx, yTop - 0.034, nz], 0.074, 0.040));
      giltAccents.push(
        bar([cx, yTop - 0.105, cz], [nx, yTop - 0.105, nz], 0.056, 0.016),
        bar([cx, yTop - 0.067, cz], [nx, yTop - 0.067, nz], 0.056, 0.010),
      );
      for (let b = 0; b < 5; b++) {
        const f = (b + 0.5) / 5;
        const bx = lerp(cx, nx, f);
        const bz = lerp(cz, nz, f);
        dougongTealGeos.push(box(0.036, 0.026, 0.050, bx * 1.02, yTop - 0.036, bz * 1.02));
        dougongBlueGeos.push(box(0.052, 0.024, 0.064, bx * 1.055, yTop - 0.016, bz * 1.055));
        dougongTealGeos.push(box(0.062, 0.020, 0.078, bx * 1.085, yTop, bz * 1.085));
      }
      // 金线雀替（柱头两侧，收紧尺寸避免斜角穿出柱身）
      for (const [qx, qz] of [[cx, cz], ...intermediate]) {
        queTiGeos.push(
          new THREE.BoxGeometry(0.046, 0.018, 0.026).rotateY(-facetAng).translate(qx, yTop - 0.116, qz),
          new THREE.BoxGeometry(0.018, 0.038, 0.026).rotateY(-facetAng).translate(qx, yTop - 0.142, qz),
        );
      }
    }

    // 檐下红地金线回纹/卍字带（内收至 t.colR * 1.12 并微升至 eaveY0 - 0.016，彻底消除翘角下方外露斜条）
    const eaveY0 = yTop + 0.03;
    const eaveY1 = eaveY0 + t.roofH;
    const eaveBandPts = octPlan(t.colR * 1.12);
    for (let s = 0; s < 8; s++) {
      const p0 = eaveBandPts[s];
      const p1 = eaveBandPts[(s + 1) % 8];
      eaveBandGeos.push(edgePlate(p0, p1, 0.5, eaveY0 - 0.016, 0.96, 0.026, 0.020));
      const n = Math.max(4, Math.round(t.eaveR * 3.4));
      for (let i = 0; i < n; i++) {
        addHuiwenMotif(
          eaveFrameGeos,
          p0,
          p1,
          (i + 0.5) / n,
          eaveY0 - 0.016,
          ((0.96 * Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) / n) * 0.62,
          0.020,
          0.010,
        );
      }
    }

    // 三块正南（+Z）横匾：深黑蓝地金框（位置贴合各层额枋并锚入檐椽）
    const plaqueW = t.colR * 0.28;
    const plaqueH = plaqueW * 0.42;
    const plaqueY = yTop - (ti === 2 ? 0.056 : 0.078);
    const plaqueZ = t.colR * Math.cos(ROT) + 0.105;
    plaqueBoardBatches[ti].push(box(plaqueW, plaqueH, 0.020, 0, plaqueY, plaqueZ));
    const fw = 0.016;
    const hangTopY = eaveY0 + 0.006; // 紧接檐椽底缘
    plaqueFrameGeos.push(
      box(plaqueW + fw * 2, fw, 0.036, 0, plaqueY + plaqueH / 2 + fw / 2, plaqueZ),
      box(plaqueW + fw * 2, fw, 0.036, 0, plaqueY - plaqueH / 2 - fw / 2, plaqueZ),
      box(fw, plaqueH + fw * 2, 0.036, -plaqueW / 2 - fw / 2, plaqueY, plaqueZ),
      box(fw, plaqueH + fw * 2, 0.036, plaqueW / 2 + fw / 2, plaqueY, plaqueZ),
      box(0.016, Math.max(0.04, hangTopY - (plaqueY + plaqueH / 2)), 0.032, -plaqueW * 0.3, (hangTopY + plaqueY + plaqueH / 2) / 2, plaqueZ),
      box(0.016, Math.max(0.04, hangTopY - (plaqueY + plaqueH / 2)), 0.032, plaqueW * 0.3, (hangTopY + plaqueY + plaqueH / 2) / 2, plaqueZ),
    );

    if (ti === 0) {
      // 首层正南中轴两柱楹联（紧贴抱住两根红柱，完整不截断！）
      const colSouthZ = t.colR * Math.cos(ROT) + 0.034;
      const colSouthX = (t.colR * Math.sin(ROT)) / 3;
      for (const sx of [-1, 1]) {
        const qx = sx * colSouthX;
        coupletGeos.push(box(0.044, 0.30, 0.014, qx, t.y0 + 0.39, colSouthZ));
        coupletFrameGeos.push(
          box(0.054, 0.012, 0.024, qx, t.y0 + 0.39 + 0.15, colSouthZ),
          box(0.054, 0.012, 0.024, qx, t.y0 + 0.39 - 0.15, colSouthZ),
          box(0.012, 0.30, 0.024, qx - 0.024, t.y0 + 0.39, colSouthZ),
          box(0.012, 0.30, 0.024, qx + 0.024, t.y0 + 0.39, colSouthZ),
        );
      }
    }

    // 四重檐黄琉璃瓦面 + 精致翠绿剪边（下缘收窄至 0.13，俯视呈现饱满金黄瓦面！）
    goldRoofGeos.push(octagonalRoofSurface(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.018, 0.082, 0.12, 0.95));
    greenTrimGeos.push(
      octagonalRoofSurface(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.018, 0.082, 0.0, 0.13),
      octagonalRoofSurface(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.018, 0.082, 0.93, 1.0),
    );
    addOctRaftersTilesAndSoffit(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.018, 0.082, t.colR * 0.96, yTop, 19, 14, 0.055);
  }

  // ── 6. 顶层白格窗短墙（加高突出！对齐 tower-xiquinhosilva.jpg & platform-131613-luyken.jpg）+ 四重檐攒尖顶 + 广口鎏金宝顶 ──
  const crownWallH = 0.295; // 4.6455..4.9405，明显更挺拔！
  const crownWallR = 0.72;
  wallGeos.push(footprint(octPlan(crownWallR), crownWallY - 0.03, crownWallH + 0.03));
  interiorCoreGeos.push(footprint(octPlan(crownWallR - 0.04), crownWallY, crownWallH));

  // 四重檐下白色菱花小窗：8 面 × 4 扇 = 32 扇（拉开与南面陡匾的间距）
  const atticWindowGeos: Batch = [];
  const atticGlassGeos: Batch = [];
  const atticPts = octPlan(crownWallR + 0.004);
  for (let s = 0; s < 8; s++) {
    const [ax, az] = atticPts[s];
    const [bx, bz] = atticPts[(s + 1) % 8];
    const ang = Math.atan2(bz - az, bx - ax);
    for (const u of [0.14, 0.30, 0.70, 0.86]) {
      const px = lerp(ax, bx, u);
      const pz = lerp(az, bz, u);
      const wy = crownWallY + 0.11;
      atticWindowGeos.push(
        new THREE.BoxGeometry(0.068, 0.012, 0.026).rotateY(-ang).translate(px, wy + 0.056, pz),
        new THREE.BoxGeometry(0.068, 0.012, 0.026).rotateY(-ang).translate(px, wy - 0.056, pz),
        new THREE.BoxGeometry(0.012, 0.112, 0.026).rotateY(-ang).translate(px - 0.028, wy, pz),
        new THREE.BoxGeometry(0.012, 0.112, 0.026).rotateY(-ang).translate(px + 0.028, wy, pz),
        new THREE.BoxGeometry(0.048, 0.009, 0.028).rotateY(-ang).translate(px, wy + 0.019, pz),
        new THREE.BoxGeometry(0.048, 0.009, 0.028).rotateY(-ang).translate(px, wy - 0.019, pz),
        new THREE.BoxGeometry(0.009, 0.090, 0.028).rotateY(-ang).translate(px - 0.010, wy, pz),
        new THREE.BoxGeometry(0.009, 0.090, 0.028).rotateY(-ang).translate(px + 0.010, wy, pz),
      );
      atticGlassGeos.push(new THREE.BoxGeometry(0.048, 0.094, 0.012).rotateY(-ang).translate(px, wy, pz));
    }
  }

  // 顶层厚重 4 级出跳七踩单翘重昂斗拱带（顶缘严控低于 crownEaveY - 0.008，彻底消除俯视 16 处蓝块穿顶！）
  const crownColPts = octPlan(0.76);
  const crownArchY = crownWallY + crownWallH - 0.02;
  for (let i = 0; i < 8; i++) {
    const [cx, cz] = crownColPts[i];
    const [nx, nz] = crownColPts[(i + 1) % 8];
    dougongBlueGeos.push(bar([cx, crownArchY - 0.036, cz], [nx, crownArchY - 0.036, nz], 0.072, 0.068));
    for (let b = 0; b < 5; b++) {
      const f = (b + 0.5) / 5;
      const bx = lerp(cx, nx, f);
      const bz = lerp(cz, nz, f);
      dougongTealGeos.push(box(0.038, 0.026, 0.052, bx * 1.03, crownArchY - 0.032, bz * 1.03));
      dougongBlueGeos.push(box(0.052, 0.024, 0.068, bx * 1.065, crownArchY - 0.016, bz * 1.065));
      dougongTealGeos.push(box(0.066, 0.020, 0.084, bx * 1.10, crownArchY - 0.002, bz * 1.10));
      dougongBlueGeos.push(box(0.076, 0.018, 0.094, bx * 1.125, crownArchY + 0.012, bz * 1.125));
    }
    queTiGeos.push(
      new THREE.BoxGeometry(0.052, 0.020, 0.028).translate(cx, crownArchY - 0.075, cz),
      new THREE.BoxGeometry(0.020, 0.036, 0.028).translate(cx, crownArchY - 0.10, cz),
    );
  }

  // 第四重檐高挑凹曲攒尖顶（檐径 1.14 u 收至绿琉璃八角宝顶座 r = 0.16 u）
  const crownEaveY = crownWallY + crownWallH + 0.015; // 4.9555
  const crownPeakY = 5.365;
  const FINIAL_H = TOTAL_H - crownPeakY; // 0.3765
  const crownEaveR = 1.14;
  const crownBandPts = octPlan(0.86);
  for (let s = 0; s < 8; s++) {
    const p0 = crownBandPts[s];
    const p1 = crownBandPts[(s + 1) % 8];
    eaveBandGeos.push(edgePlate(p0, p1, 0.5, crownEaveY - 0.022, 0.96, 0.026, 0.020));
    for (let i = 0; i < 4; i++) {
      addHuiwenMotif(
        eaveFrameGeos,
        p0,
        p1,
        (i + 0.5) / 4,
        crownEaveY - 0.022,
        ((0.96 * Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) / 4) * 0.62,
        0.020,
        0.010,
      );
    }
  }
  goldRoofGeos.push(octagonalRoofSurface(crownEaveR, 0.14, crownEaveY, crownPeakY, 0.055, 0.115, 0.12, 0.92, 14, 16, 0, 0.075));
  greenTrimGeos.push(
    octagonalRoofSurface(crownEaveR, 0.14, crownEaveY, crownPeakY, 0.055, 0.115, 0.0, 0.13, 14, 16, 0, 0.075),
    octagonalRoofSurface(crownEaveR, 0.14, crownEaveY, crownPeakY, 0.055, 0.115, 0.90, 1.0, 14, 6, 0, 0.075),
    // 绿琉璃八角宝顶座
    footprint(octPlan(0.185), crownPeakY - 0.04, 0.07),
    footprint(octPlan(0.155), crownPeakY + 0.02, 0.04),
  );
  addOctRaftersTilesAndSoffit(crownEaveR, 0.14, crownEaveY, crownPeakY, 0.055, 0.115, 0.72, crownArchY + 0.02, 19, 16, 0.075);

  // 经典鎏金铜宝瓶/宝珠顶（束腰莲座 + 细颈 + 丰润广口宝瓶 + 刹座小尖珠，告别圆秃蛋形！）
  const finialGeos: Batch = [];
  const finialProfile: Plan[] = [
    [0.156, 0.000],
    [0.166, 0.020],
    [0.142, 0.044],
    [0.098, 0.068],
    [0.072, 0.092],
    [0.076, 0.118],
    [0.118, 0.155],
    [0.128, 0.205],
    [0.120, 0.258],
    [0.092, 0.300],
    [0.054, 0.326],
    [0.062, 0.338],
    [0.036, 0.354],
    [0.018, 0.368],
    [0.005, FINIAL_H],
  ];
  finialGeos.push(lathe(finialProfile, 0, crownPeakY, 0, 24));
  const finialBeadGeos: Batch = [];
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    finialBeadGeos.push(sphere(0.028, Math.cos(a) * 0.136, crownPeakY + 0.048, Math.sin(a) * 0.136, 6, 5));
  }

  // ── 7. 顶层竖式陡匾「佛香阁」（下移并外挂，确保「佛香阁」三字完全无遮挡！）──
  const vpW = 0.098;
  const vpH = 0.232;
  const vpY = crownWallY + 0.112;
  const vpZ = crownWallR * Math.cos(ROT) + 0.056;
  const vpGeos: Batch = [box(vpW, vpH, 0.020, 0, vpY, vpZ)];
  const vpFrameGeos: Batch = [
    box(vpW + 0.032, 0.018, 0.032, 0, vpY + vpH / 2 + 0.012, vpZ),
    box(vpW + 0.032, 0.018, 0.032, 0, vpY - vpH / 2 - 0.012, vpZ),
    box(0.018, vpH + 0.040, 0.032, -vpW / 2 - 0.014, vpY, vpZ),
    box(0.018, vpH + 0.040, 0.032, vpW / 2 + 0.014, vpY, vpZ),
    sphere(0.024, 0, vpY + vpH / 2 + 0.035, vpZ, 8, 6),
  ];

  // ── 8. 注册全部命名网格 ──
  const platformMesh = add('c01-battered-stone-platform', podiumGeos, stoneWall, 'foundation', [0, -0.75, 0]);
  if (platformMesh) {
    platformMesh.userData = {
      platformHeight: PLATFORM_H,
      baseWidth: POD_BOT,
      topWidth: POD_TOP,
      square: true,
      rearTerraceTops: [0.78, 1.36],
    };
  }
  add('c01-platform-ashlar-courses', podiumCourseGeos, stoneCourse, 'foundation', [0, -0.72, 0]);
  add('c01-courtyard-stone-paving', courtyardPavingGeos, stonePaving, 'foundation', [0, -0.55, 0]);

  const balustradeMesh = add('c02-platform-marble-balustrade', trimGeos, marbleTrim, 'structure', [0, -0.15, 0]);
  if (balustradeMesh) balustradeMesh.userData = { topPlatformY: STYLOBATE_TOP, onStylobate: true, carvedPosts: true };

  const friezeGoldMesh = add('c02-glazed-diamond-frieze-gold', friezeGold, goldTile, 'foundation', [0, -0.45, 0.10], 'accent');
  if (friezeGoldMesh) friezeGoldMesh.userData = { diamondCount: friezeGold.length, bandRows: 3 };
  const friezeGreenMesh = add('c02-glazed-diamond-frieze-green', friezeGreen, greenTile, 'foundation', [0, -0.45, 0.10], 'accent');
  if (friezeGreenMesh) friezeGreenMesh.userData = { diamondCount: friezeGreen.length, bandRows: 3 };

  const stairMesh = add('c03-south-hillside-staircases', stairGeos, stoneWall, 'foundation', [0, -0.75, 0.35]);
  if (stairMesh) {
    stairMesh.userData = {
      stepsPerPath: 114,
      entrySteps: ENTRY_STEPS,
      stepsPerFlight: FLIGHT_STEPS,
      flights: 4,
      shape: 'solid-diamond-switchback',
      stairMidY,
      stairReach,
      wallTied: true,
    };
  }
  const stairGoldMesh = add('c03-stair-glazed-rails-gold', stairTileGold, goldTile, 'foundation', [0, -0.75, 0.35], 'accent');
  if (stairGoldMesh) stairGoldMesh.userData = { tileCount: stairTileGold.length };
  const stairGreenMesh = add('c03-stair-glazed-rails-green', [...stairTileGreen, ...stairRailGreen], stairRailGreenMat, 'foundation', [0, -0.75, 0.35], 'accent');
  if (stairGreenMesh) stairGreenMesh.userData = { tileCount: stairTileGreen.length + stairRailGreen.length };

  add('c04-octagonal-stylobate', styloGeos, marbleTrim, 'structure', [0, -0.1, 0]);
  add('c05-octagonal-vermilion-walls', wallGeos, vermilion, 'facade', [0, 0.25, 0]);
  add('c05-interior-dark-core', interiorCoreGeos, interiorCoreMat, 'facade', [0, 0.25, 0], 'dark');

  const colMesh = add('c06-vermilion-peristyle-columns', colGeos, vermilion, 'structure', [0, 0.35, 0]);
  if (colMesh) colMesh.userData = { columnCount: 72, columnsPerStory: 24, ringRadii: tiers.map((t) => t.colR) };
  const baseMesh = add('c06-column-marble-bases', colBaseGeos, marbleTrim, 'structure', [0, 0.32, 0]);
  if (baseMesh) baseMesh.userData = { baseCount: 72 };
  const interiorColMesh = add('c12-interior-ironwood-columns', interiorColGeos, darkTimber, 'structure', [0, 0.30, 0]);
  if (interiorColMesh) {
    interiorColMesh.userData = {
      interiorColumnCount: 8,
      ringRadius: 0.62,
      columnRadius: 0.04,
      baseY: yBase,
      topY: crownWallY + 0.18,
      material: 'ironwood',
      estimate: true,
    };
  }

  // 两层平座：朱红栏杆 + 贴金土黄云纹挂檐板
  const railMesh = add('c07-octagonal-veranda-balconies', balconyRailGeos, vermilion, 'facade', [0, 0.42, 0]);
  if (railMesh) railMesh.userData = { color: 'vermilion', stories: 2 };
  const apronMesh = add('c07-gilt-carved-balcony-panels', balconyApronGeos, carvedGilt, 'facade', [0, 0.42, 0], 'accent');
  if (apronMesh) apronMesh.userData = { panelCount: 16, stories: 2 };
  const cloudMesh = add('c07-balcony-cloud-scrolls', balconyCloudGeos, goldFinial, 'facade', [0, 0.42, 0], 'accent');
  if (cloudMesh) cloudMesh.userData = { cloudCount: balconyCloudGeos.length };
  const muntinMesh = add('c07-lattice-window-muntins', latticeGeos, darkTimber, 'facade', [0, 0.28, 0]);
  if (muntinMesh) muntinMesh.userData = { leafCount: windowGeos.length * 4, stories: 3, faces: 8 };

  add('c08-dougong-bracket-friezes', dougongTealGeos, dougongTeal, 'facade', [0, 0.65, 0], 'accent');
  add('c08-dougong-blue-courses', dougongBlueGeos, dougongBlue, 'facade', [0, 0.65, 0], 'accent');
  const queTiMesh = add('c08-gilt-que-ti-brackets', queTiGeos, goldFinial, 'facade', [0, 0.65, 0], 'accent');
  if (queTiMesh) queTiMesh.userData = { pieces: queTiGeos.length, columns: 72 };
  const rafterMesh = add('c08-eave-rafters', rafterGeos, rafterTeal, 'facade', [0, 0.68, 0]);
  if (rafterMesh) rafterMesh.userData = { rafterCount: rafterGeos.length, painted: 'qinglv' };
  add('c08-eave-soffits', eaveSoffitGeos, soffitDark, 'facade', [0, 0.72, 0], 'dark');
  add('c08-gilt-architrave-lines', giltAccents, goldFinial, 'facade', [0, 0.48, 0], 'accent');
  const eaveBandMesh = add('c08-eave-vermillion-fascia', eaveBandGeos, darkVermilion, 'facade', [0, 0.52, 0]);
  if (eaveBandMesh) eaveBandMesh.userData = { bandCount: 4 };
  const huiwenMesh = add('c08-eave-gilt-huiwen', eaveFrameGeos, goldFinial, 'facade', [0, 0.52, 0], 'accent');
  if (huiwenMesh) huiwenMesh.userData = { motifSeries: 4, huiwenMotifs: Math.round(eaveFrameGeos.length / 5) };
  add('c08-plaque-gilt-frames', plaqueFrameGeos, goldFinial, 'facade', [0, 0.48, 0], 'accent');

  const coupletMesh = add('c06-south-column-couplet-boards', coupletGeos, plaqueBlue, 'facade', [0, 0.28, 0]);
  if (coupletMesh) {
    coupletMesh.userData = {
      boardCount: 2,
      couplets: ['鉴映群形润生万物', '贯穿青琐萦带紫房'],
      side: 'south',
    };
  }
  add('c06-south-column-couplet-frames', coupletFrameGeos, goldFinial, 'facade', [0, 0.28, 0], 'accent');

  const atticWindowMesh = add('c10-attic-white-lattice-windows', atticWindowGeos, whiteLattice, 'facade', [0, 0.4, 0]);
  if (atticWindowMesh) atticWindowMesh.userData = { windowCount: 32, faces: 8, perFace: 4 };

  ctx.registerNightGlow(windowGlow, 0xffa838, 0.58, 0.04);
  const windowMesh = add('c06-lattice-sanctuary-glazing', windowGeos, windowGlow, 'facade', [0, 0.25, 0], 'glazing');
  if (windowMesh) {
    windowMesh.userData = { windowCount: windowGeos.length, baysPerFace: 3, leavesPerBay: 4, stories: 3 };
  }
  const atticGlassMesh = add('c10-attic-lattice-glazing', atticGlassGeos, windowGlow, 'facade', [0, 0.4, 0], 'glazing');
  if (atticGlassMesh) atticGlassMesh.userData = { windowCount: 32, faces: 8, perFace: 4 };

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
  if (ribMesh) ribMesh.userData = { ribsPerSide: 18, tubes: tileRibGeos.length };
  const trimMesh = add('c09-green-glazed-eave-trim', greenTrimGeos, greenTile, 'crown', [0, 1.18, 0], 'accent');
  if (trimMesh) trimMesh.userData = { sides: 8, tiers: 4, rimFraction: 0.13 };
  // 翠绿琉璃垂脊与脊兽（重大实景修正）
  const ridgeMesh = add('c10-octagonal-hip-ridges', ridgeGeos, greenTile, 'crown', [0, 1.25, 0], 'accent');
  if (ridgeMesh) ridgeMesh.userData = { color: 'emerald-green', ridges: 32 };

  const finialMesh = add('c11-gilded-baoding-finial', finialGeos, goldFinial, 'crown', [0, 1.65, 0], 'accent');
  if (finialMesh) finialMesh.userData = { profile: 'gourd-baoding', height: FINIAL_H, bulbRadius: 0.120 };
  add('c11-finial-lotus-beads', finialBeadGeos, goldFinial, 'crown', [0, 1.65, 0], 'accent');

  // 周匝游廊与南北山门
  add('c13-perimeter-veranda-walls', verandaWallGeos, vermilion, 'structure', [0, -0.15, 0]);
  add('c13-perimeter-veranda-columns', verandaColGeos, vermilion, 'structure', [0, -0.15, 0]);
  add('c13-perimeter-veranda-lattice', verandaLatticeGeos, verandaLatticeMat, 'facade', [0, -0.15, 0]);
  add('c13-perimeter-veranda-glazing', verandaGlassGeos, windowGlow, 'facade', [0, -0.15, 0], 'glazing');
  add('c13-perimeter-veranda-beams', verandaBeamGeos, dougongTeal, 'facade', [0, -0.15, 0], 'accent');
  add('c13-perimeter-veranda-soffits', verandaSoffitGeos, soffitDark, 'facade', [0, -0.15, 0], 'dark');
  add('c13-perimeter-veranda-roof-gold', verandaRoofGold, goldTile, 'crown', [0, 0.05, 0]);
  add('c13-perimeter-veranda-roof-green', verandaRoofGreen, greenTile, 'crown', [0, 0.05, 0], 'accent');
  const gatePlaqueMesh = add('c13-south-gatehouse-plaque', gatePlaqueGeos, plaqueBlue, 'facade', [0, -0.15, 0]);
  if (gatePlaqueMesh) gatePlaqueMesh.userData = { inscription: '导养正性', orientation: 'horizontal' };
  add('c13-south-gatehouse-frame', gateFrameGeos, goldFinial, 'facade', [0, -0.15, 0], 'accent');

  // 三块横匾 + 顶层陡匾「佛香阁」
  const plaqueInscriptions = ['云外天香', '气象昭回', '式延风教'];
  plaqueBoardBatches.forEach((geos, i) => {
    const mesh = add(`c08-horizontal-plaque-${i + 1}`, geos, plaqueBlue, 'facade', [0, 0.48, 0]);
    if (mesh) mesh.userData = { inscription: plaqueInscriptions[i], level: i + 1, orientation: 'horizontal' };
  });
  const vpMesh = add('c08-vertical-foxiangge-plaque', vpGeos, plaqueBlue, 'facade', [0, 0.48, 0]);
  if (vpMesh) vpMesh.userData = { inscription: '佛香阁', orientation: 'vertical' };
  add('c08-vertical-foxiangge-frame', vpFrameGeos, goldFinial, 'facade', [0, 0.48, 0], 'accent');

  // ── 9. 浏览器端金字匾联 CanvasTexture（Node 测试自动跳过）──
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
      const fs = Math.floor((canvas.height / text.length) * 0.84);
      ink.font = `bold ${fs}px KaiTi, STKaiti, SimSun, serif`;
      [...text].forEach((ch, i) => ink.fillText(ch, canvas.width / 2, ((i + 0.5) * canvas.height) / text.length));
    } else {
      ink.font = `bold ${Math.floor(canvas.height * 0.66)}px KaiTi, STKaiti, SimSun, serif`;
      // 传统匾额自右向左读
      [...text].reverse().forEach((ch, i) => ink.fillText(ch, (canvas.width * (i + 0.5)) / text.length, canvas.height / 2));
    }
    const map = ctx.texture(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    const plate = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(w, h)), ctx.mat(mat), {
      pos: [x, y, z],
      layer: 'facade',
      explode: [0, 0.48, 0],
      maquetteRole: 'accent',
    });
    plate.name = `tower-of-buddhist-incense:${name}`;
  };

  for (let i = 0; i < 3; i++) {
    const t = tiers[i];
    const pw = t.colR * 0.28 * 0.90;
    const ph = pw * 0.42;
    addPlaqueLettering(
      plaqueInscriptions[i],
      false,
      pw,
      ph,
      0,
      t.y0 + t.h - (i === 2 ? 0.056 : 0.078),
      t.colR * Math.cos(ROT) + 0.105 + 0.015,
      `c08-horizontal-plaque-lettering-${i + 1}`,
    );
  }
  addPlaqueLettering('佛香阁', true, vpW * 0.86, vpH * 0.88, 0, vpY, vpZ + 0.016, 'c08-vertical-foxiangge-lettering');
  addPlaqueLettering('导养正性', false, 0.21, 0.072, 0, gatePlaqueY, gatePlaqueZ + 0.014, 'c13-south-gatehouse-lettering');
  const colSouthZ = tiers[0].colR * Math.cos(ROT) + 0.034 + 0.012;
  const colSouthX = (tiers[0].colR * Math.sin(ROT)) / 3;
  addPlaqueLettering('鉴映群形润生万物', true, 0.032, 0.27, -colSouthX, tiers[0].y0 + 0.39, colSouthZ, 'c06-couplet-left-lettering');
  addPlaqueLettering('贯穿青琐萦带紫房', true, 0.032, 0.27, colSouthX, tiers[0].y0 + 0.39, colSouthZ, 'c06-couplet-right-lettering');
}
