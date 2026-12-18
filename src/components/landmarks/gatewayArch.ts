import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  shape,
  sphere,
  stone,
  type Plan,
  type Point,
} from './architecturalGeometry';

/**
 * 40. GATEWAY ARCH · ST. LOUIS (圣路易斯大拱门)
 * Eero Saarinen & Hannskarl Bandel (1965).
 *
 * 官方尺寸（NPS Gateway Arch Fact Sheet, 2025-08-22, https://www.nps.gov/jeff/planyourvisit/gateway-arch-fact-sheet.htm）
 * - 外跨 630 ft（192 m）、最高点 630 ft（192 m），严格 1:1
 * - 剖面：等边三角形；底边 54 ft（16.46 m），拱顶 17 ft（5.18 m）
 * - 142 个预制三角钢节段；外皮 1/4 in 304 不锈钢 #3 拉丝饰面
 * - 观景层东西两侧各 16 扇 7 in × 27 in（0.18 m × 0.69 m）窗
 * - 顶部 6 根 1/2 in × 20 in 避雷针（直接接地到基岩）+ 1 盏航空障碍灯
 * - 每腿 8 个 1.5 m 直径胶囊舱、2 列电车（HAER / NPS HSR）
 * - 加权悬链线中心线 NPS 方程：fc=625.0925 ft，A=68.7672 ft，L=299.2239 ft，C=3.0022
 *
 * 外皮板格（Getty Conservation Institute, Gateway Arch Conservation Management Plan, 2018）：
 * 不锈钢板约 60 in × 144 in（1.524 m × 3.658 m），横纵连续焊缝、明暗交替。
 * 景观（NPS Cultural Landscape Report 2010 / HSR）：
 * - 南北两片水池各约 65 ft × 220 ft（19.8 m × 67 m），位于拱门西侧、自拱脚向西南／西北伸展，
 *   池岸为连续曲线混凝土压顶。
 * - 东侧大河阶约 65 级，外缘两侧各一道扶手；阶梯两旁各一条坡道。
 * - 2018 年西入口为半圆形下沉入口（半圆形玻璃门廊 + 薄不锈钢挑檐 + 环形石凳），
 *   两腿下方为通向地下访客中心的入口坡道与台阶（今为出口）。
 *
 * 比例：192.0 m -> 7.68 世界单位（UNIT = 0.04 -> 25 m = 1.0 u）。
 */
const FT_TO_M = 0.3048;
const UNIT = 0.04; // 192 m = 7.68 u
const FT_UNIT = FT_TO_M * UNIT; // 0.012192 world units per foot

const FC_FT = 625.0925;
const A_FT = 68.7672;
const L_FT = 299.2239;
const C_VAL = 3.0022;

const BASE_SIDE_FT = 54.0;
const TOP_SIDE_FT = 17.0;
const SEGMENTS = 142;

/** 可核查的现实尺寸，单位：除注明外为米。 */
export const GATEWAY_ARCH_FACTS = {
  heightM: 192.0,
  outerSpanM: 192.0,
  sectionCount: SEGMENTS,
  baseSideM: BASE_SIDE_FT * FT_TO_M,
  topSideM: TOP_SIDE_FT * FT_TO_M,
  centroidApexM: FC_FT * FT_TO_M,
  windowPerSide: 16,
  windowWidthM: 27 * 0.0254,
  windowHeightM: 7 * 0.0254,
  lightningRodCount: 6,
  lightningRodHeightM: 20 * 0.0254,
  obstructionLightCount: 1,
  plateWidthM: 60 * 0.0254,
  plateLengthM: 144 * 0.0254,
  tramCount: 2,
  tramCapsulesPerTram: 8,
  tramCapsuleDiameterM: 5 * FT_TO_M,
  pondWidthM: 65 * FT_TO_M,
  pondLengthM: 220 * FT_TO_M,
  grandStairStepCount: 65,
} as const;

type Batch = THREE.BufferGeometry[];

interface ArchFrame {
  center: THREE.Vector3;
  tangent: THREE.Vector3;
  normalOut: THREE.Vector3;
  sideZ: THREE.Vector3;
  sideLen: number;
  sNorm: number;
}

const FACE_PAIRS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 0],
];

function evalCentroidFt(xFt: number): number {
  return FC_FT - A_FT * (Math.cosh((C_VAL * xFt) / L_FT) - 1);
}

function sampleArchFrames(segments: number): ArchFrame[] {
  const frames: ArchFrame[] = [];
  for (let i = 0; i <= segments; i++) {
    const sNorm = (i / segments) * 2 - 1;
    const xFt = sNorm * L_FT;
    const yFt = evalCentroidFt(xFt);
    const dyDx = -A_FT * (C_VAL / L_FT) * Math.sinh((C_VAL * xFt) / L_FT);

    const center = new THREE.Vector3(xFt * FT_UNIT, yFt * FT_UNIT, 0);
    const tangent = new THREE.Vector3(1, dyDx, 0).normalize();
    const normalOut = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    if (normalOut.y < 0 && Math.abs(sNorm) < 0.2) normalOut.negate();

    const hFrac = Math.max(0, Math.min(1, yFt / FC_FT));
    const areaFrac = 1 - hFrac;
    const baseArea = BASE_SIDE_FT * BASE_SIDE_FT;
    const topArea = TOP_SIDE_FT * TOP_SIDE_FT;
    const sideFt = Math.sqrt(topArea + (baseArea - topArea) * areaFrac);

    frames.push({
      center,
      tangent,
      normalOut,
      sideZ: new THREE.Vector3(0, 0, 1),
      sideLen: sideFt * FT_UNIT,
      sNorm,
    });
  }
  return frames;
}

function triangleVertices(frame: ArchFrame, scale = 1.0): [THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  const s = frame.sideLen * scale;
  const h = (Math.sqrt(3) / 2) * s;
  const vInner = frame.center.clone().addScaledVector(frame.normalOut, -(2 / 3) * h);
  const outerMid = frame.center.clone().addScaledVector(frame.normalOut, (1 / 3) * h);
  const vOuterPosZ = outerMid.clone().addScaledVector(frame.sideZ, s / 2);
  const vOuterNegZ = outerMid.clone().addScaledVector(frame.sideZ, -s / 2);

  const isEnd = Math.abs(frame.sNorm) > 0.999;
  if (isEnd) {
    vInner.y = Math.max(0, vInner.y);
    vOuterPosZ.y = 0;
    vOuterNegZ.y = 0;
    if (vInner.y > 0.001) {
      const tStep = -vInner.y / (frame.tangent.y || 1);
      vInner.addScaledVector(frame.tangent, tStep);
      vInner.y = 0;
    }
  }
  return [vInner, vOuterPosZ, vOuterNegZ];
}

function buildLoftedArchSkin(frames: ArchFrame[], scale = 1.0): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const allVerts = frames.map((f) => triangleVertices(f, scale));

  for (const [aIdx, bIdx] of FACE_PAIRS) {
    for (let i = 0; i < frames.length - 1; i++) {
      const p0 = allVerts[i][aIdx];
      const p1 = allVerts[i][bIdx];
      const p2 = allVerts[i + 1][bIdx];
      const p3 = allVerts[i + 1][aIdx];
      const base = positions.length / 3;
      positions.push(
        p0.x, p0.y, p0.z,
        p1.x, p1.y, p1.z,
        p2.x, p2.y, p2.z,
        p3.x, p3.y, p3.z,
      );
      // 逆时针从外表面看：外法向 = edge × tangent（朝外），与 faceNormalAt 一致。
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }

  for (const endIdx of [0, frames.length - 1]) {
    const [v0, v1, v2] = allVerts[endIdx];
    const base = positions.length / 3;
    positions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    if (endIdx === 0) indices.push(base, base + 1, base + 2);
    else indices.push(base, base + 2, base + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ────────────────────────── 几何工具（仅本建筑使用） ────────────────────────── */

function addQuad(
  positions: number[],
  indices: number[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3,
) {
  const base = positions.length / 3;
  positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
  indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function indexedSurface(positions: number[], indices: number[]) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 一个面在某帧处的外法向。三角形三个顶点均按 (inner, outer+Z, outer-Z) 排列。 */
function faceNormalAt(frame: ArchFrame, a: THREE.Vector3, b: THREE.Vector3) {
  const edge = b.clone().sub(a);
  return new THREE.Vector3().crossVectors(frame.tangent, edge).normalize();
}

/**
 * 142 个预制节段之间的 141 道环向接缝。每道接缝在三个面上各有一条非常窄的焊缝带。
 * 宽度在真实现实中是 2–3 cm 的焊缝；模型中为了在 1440 px 全景里可读，做成约 13 cm 的窄缝带。
 */
function buildSectionJointBands(frames: ArchFrame[], segments: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  const halfWidth = 0.0025; // 半宽 0.0625 m；沿拱向的全宽约 0.125 m
  for (let i = 1; i < segments; i++) {
    const f = frames[i];
    const tri = triangleVertices(f, 1.0);
    for (const [aIdx, bIdx] of FACE_PAIRS) {
      const a = tri[aIdx];
      const b = tri[bIdx];
      const normal = faceNormalAt(f, a, b);
      const lift = normal.clone().multiplyScalar(0.0011);
      const a0 = a.clone().addScaledVector(f.tangent, -halfWidth).add(lift);
      const b0 = b.clone().addScaledVector(f.tangent, -halfWidth).add(lift);
      const b1 = b.clone().addScaledVector(f.tangent, halfWidth).add(lift);
      const a1 = a.clone().addScaledVector(f.tangent, halfWidth).add(lift);
      addQuad(positions, indices, a0, a1, b1, b0); // 外法向 = tangent × edge = 朝外
    }
  }
  return indexedSurface(positions, indices);
}

/**
 * 60 in × 144 in 不锈钢外皮板：每个三角形面上，沿节段长度方向布置 60 in 间距的纵向焊缝，
 * 与环向焊缝（节段接缝）一起构成矩形板格。随着断面从 54 ft 收窄到 17 ft，纵向焊缝逐条终止。
 */
function buildPlateWeldRibbons(frames: ArchFrame[], segments: number) {
  const plateWidth = GATEWAY_ARCH_FACTS.plateWidthM * UNIT; // 1.524 m -> 0.06096 u
  const halfWidth = 0.0016; // 半宽 0.04 m；横向的全宽约 0.08 m
  const positions: number[] = [];
  const indices: number[] = [];
  let runs = 0;
  let segmentStrips = 0;
  let baseSeamsPerFace = 0;

  const baseSide = frames[0].sideLen;
  const maxK = Math.floor((baseSide - 0.006) / plateWidth);

  for (const [aIdx, bIdx] of FACE_PAIRS) {
    for (let k = 1; k <= maxK; k++) {
      const offset = k * plateWidth;
      let run: Array<{ low: THREE.Vector3; high: THREE.Vector3 }> = [];
      const flush = () => {
        if (run.length >= 2) {
          runs++;
          for (let j = 0; j < run.length - 1; j++) {
            const p = run[j];
            const q = run[j + 1];
            addQuad(positions, indices, p.low, q.low, q.high, p.high); // 外法向 = tangent × edge = 朝外
            segmentStrips++;
          }
        }
        run = [];
      };

      for (let i = 0; i <= segments; i++) {
        const f = frames[i];
        if (offset + halfWidth * 2.2 > f.sideLen - 0.0008) {
          flush();
          continue;
        }
        const tri = triangleVertices(f, 1.0);
        const a = tri[aIdx];
        const b = tri[bIdx];
        const edge = b.clone().sub(a);
        const across = edge.clone().normalize();
        const normal = faceNormalAt(f, a, b);
        const center = a.clone().lerp(b, offset / f.sideLen);
        const lift = normal.multiplyScalar(0.0010);
        run.push({
          low: center.clone().addScaledVector(across, -halfWidth).add(lift),
          high: center.clone().addScaledVector(across, halfWidth).add(lift),
        });
      }
      flush();
      if (Math.abs(frames[0].sideLen - baseSide) < 1e-9) baseSeamsPerFace = k;
    }
  }

  return {
    geometry: indexedSurface(positions, indices),
    runs,
    segmentStrips,
    baseSeamsPerFace,
    maxK,
    plateWidth,
  };
}

/** XZ 平面上以 (cx, cz) 为圆心的圆弧 [a0, a1]（弧度，x=cos，z=sin）。 */
function arcPlan(radius: number, a0: number, a1: number, cx: number, cz: number, steps: number): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, steps);
    pts.push([cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]);
  }
  return pts;
}

function ringSectorPlan(
  rInner: number,
  rOuter: number,
  a0: number,
  a1: number,
  cx: number,
  cz: number,
  steps = 24,
): Plan[] {
  return [
    ...arcPlan(rOuter, a0, a1, cx, cz, steps),
    ...arcPlan(rInner, a1, a0, cx, cz, steps),
  ];
}

function footprintWithHoles(outer: Plan[], holes: Plan[][], y: number, height: number) {
  const contour = shape(outer.map(([x, z]): Plan => [x, -z]));
  for (const hole of holes) {
    contour.holes.push(shape(hole.map(([x, z]): Plan => [x, -z])));
  }
  return new THREE.ExtrudeGeometry(contour, { depth: height, bevelEnabled: false })
    .rotateX(-Math.PI / 2)
    .translate(0, y, 0);
}

/** 旋转的有机椭圆池形（长轴 2 * semiLong，短轴 2 * semiShort，tilt 从 +Z 向西偏转）。 */
function pondPlan(cx: number, cz: number, semiLong: number, semiShort: number, tilt: number, steps = 64): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const u = Math.cos(a) * semiLong;
    const v = Math.sin(a) * semiShort * (1 + 0.055 * Math.sin(a * 3 + 0.5));
    const x = cx + u * Math.sin(tilt) + v * Math.cos(tilt);
    const z = cz - u * Math.cos(tilt) + v * Math.sin(tilt);
    pts.push([x, z]);
  }
  return pts;
}

/* ───────────────────────────────── 模型 ───────────────────────────────── */

export function buildGatewayArch(ctx: ArchitectureBuilderContext) {
  // 304 不锈钢 #3 饰面是柔和的拉丝哑光，不是镜面；粗糙度 0.36 接近 JCDA/保护报告中的 matte satin。
  const stainlessSteel = stone(ctx, 0xd2d8dd, 0.36, 0.84, 'brushedMetal');
  const seamSteel = stone(ctx, 0xbcc4cc, 0.44, 0.78, 'brushedMetal');
  const windowFrameSteel = stone(ctx, 0xbac2c9, 0.28, 0.82, 'brushedMetal');
  const darkTrim = stone(ctx, 0x2c343d, 0.40, 0.68, 'wroughtIron');
  const plazaGranite = stone(ctx, 0xa79c8a, 0.78, 0.04, 'masonry');
  const curbGranite = stone(ctx, 0x82796c, 0.80, 0.05, 'masonry');
  const lawnEarth = stone(ctx, 0x6c7963, 0.90, 0.0, 'plaster');
  const poolWater = stone(ctx, 0x3a5c6d, 0.12, 0.26, 'water');
  const pondCoping = stone(ctx, 0xb1aca2, 0.86, 0.02, 'masonry');
  const concreteWall = stone(ctx, 0xb6b0a4, 0.86, 0.02, 'masonry');
  const courtFloor = stone(ctx, 0x8e8a81, 0.82, 0.03, 'masonry');
  const obsGlass = stone(ctx, 0x263442, 0.14, 0.32, 'architecturalGlass');
  const beaconRed = stone(ctx, 0xd8322a, 0.24, 0.20, 'glazedCeramic');
  const capsuleIvory = stone(ctx, 0xd5d1c5, 0.50, 0.05, 'plaster');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `gateway-arch:${name}`;
    return mesh;
  };

  // ── 1. 密西西比河岸纪念公园、水池、下沉广场与入口 ─────────────────────
  const WEST_COURT_Z = -0.66; // 半圆形西入口圆心；完全落在 z=-2.05 的公园边界以内
  const WEST_COURT_R = 1.20;
  const WEST_GLASS_R = 0.95;

  const parkGeos: Batch = [];
  const plazaGeos: Batch = [];
  const curbGeos: Batch = [];
  const poolGeos: Batch = [];
  const copingGeos: Batch = [];
  const stairGeos: Batch = [];
  const stairRailGeos: Batch = [];
  const stairRampGeos: Batch = [];
  const stairCheekGeos: Batch = [];
  const westCourtStepGeos: Batch = [];
  const westCourtFloorGeos: Batch = [];
  const museumGlassGeos: Batch = [];
  const mullionGeos: Batch = [];
  const canopyGeos: Batch = [];
  const benchGeos: Batch = [];
  const westWallGeos: Batch = [];
  const legRampGeos: Batch = [];
  const legRailGeos: Batch = [];
  const legPortalGeos: Batch = [];
  const legWallGeos: Batch = [];
  const capsuleGeos: Batch = [];

  // 草坪：东侧中央留 4.4 m 宽的河阶缺口；西侧在草坪上挖出半圆形西入口下沉庭院；
  // 步道下的两处南北拱脚入口槽也必须切穿草坪，否则草坪平面会盖住下沉台阶。
  const westCourtHole: Plan[] = arcPlan(WEST_COURT_R, Math.PI, Math.PI * 2, 0, WEST_COURT_Z, 40);
  const legEntranceHoles: Plan[][] = [-1, 1].map((sign) => [
    [sign * 2.48, -0.28],
    [sign * 2.48, 0.28],
    [sign * 3.20, 0.28],
    [sign * 3.20, -0.28],
  ]);
  parkGeos.push(
    footprintWithHoles(
      [
        [-5.25, -2.05], [5.25, -2.05], [5.25, 2.05], [2.20, 2.05],
        [2.20, 0.69], [-2.20, 0.69], [-2.20, 2.05], [-5.25, 2.05],
      ],
      [westCourtHole, ...legEntranceHoles],
      0,
      0.08,
    ),
  );

  // 中央花岗岩步道：在南北两拱脚内侧切出下沉入口槽。
  plazaGeos.push(
    footprintWithHoles(
      [[-4.45, -0.69], [4.45, -0.69], [4.45, 0.69], [-4.45, 0.69]],
      legEntranceHoles,
      0,
      0.10,
    ),
  );
  // 步道伸缩缝/铺装分缝；避让两处入口槽。
  for (let p = -8; p <= 8; p++) {
    if (Math.abs(p) === 5 || Math.abs(p) === 6) continue;
    curbGeos.push(box(0.022, 0.012, 1.38, p * 0.52, 0.104, 0));
  }

  // 东侧中央河阶台地（原草坪缺口内的整体台基）
  plazaGeos.push(box(4.40, 0.03, 1.36, 0, 0.015, 1.37));

  // 东侧密西西比大河阶：NPS 记载约 65 级，外缘两侧各一道扶手，两翼各一条坡道。
  const STAIR_COUNT = GATEWAY_ARCH_FACTS.grandStairStepCount; // 65
  const STAIR_TOP = 0.10;
  const STAIR_RISE = 0.001; // 台地总高在模型中压缩，踏步每级 2.5 cm；固定的是 65 级这一事实
  const STAIR_TREAD = 0.014;
  const STAIR_FIRST_Z = 0.69;
  for (let i = 0; i < STAIR_COUNT; i++) {
    const top = STAIR_TOP - (i + 1) * STAIR_RISE;
    stairGeos.push(
      box(3.30, top, STAIR_TREAD + 0.0008, 0, top / 2, STAIR_FIRST_Z + (i + 0.5) * STAIR_TREAD),
    );
  }
  const stairEndZ = STAIR_FIRST_Z + STAIR_COUNT * STAIR_TREAD;
  const stairDrop = STAIR_COUNT * STAIR_RISE;

  // 两翼坡道：自广场 0.10 降至河岸台地 0.03。
  const rampLength = Math.hypot(stairEndZ - STAIR_FIRST_Z, 0.07);
  const rampTilt = Math.atan2(0.07, stairEndZ - STAIR_FIRST_Z);
  for (const sx of [-1, 1]) {
    stairRampGeos.push(
      new THREE.BoxGeometry(0.46, 0.012, rampLength)
        .rotateX(rampTilt)
        .translate(sx * 1.92, 0.059, (STAIR_FIRST_Z + stairEndZ) / 2),
    );
  }

  // 河阶外缘扶手（每侧 1 道，5 根立柱）与两侧矮挡墙
  for (const sx of [-1, 1]) {
    const x = sx * 1.66;
    stairRailGeos.push(
      bar(
        [x, STAIR_TOP + 0.045, STAIR_FIRST_Z + 0.01],
        [x, STAIR_TOP - stairDrop + 0.045, stairEndZ - 0.01],
        0.0065,
        0.0065,
      ),
    );
    for (let p = 0; p < 5; p++) {
      const z = STAIR_FIRST_Z + 0.03 + (p / 4) * (stairEndZ - STAIR_FIRST_Z - 0.08);
      const stepIndex = Math.min(STAIR_COUNT - 1, Math.floor((z - STAIR_FIRST_Z) / STAIR_TREAD));
      const surface = STAIR_TOP - (stepIndex + 1) * STAIR_RISE;
      const railY = STAIR_TOP - ((z - STAIR_FIRST_Z) / (stairEndZ - STAIR_FIRST_Z)) * stairDrop + 0.045;
      const h = Math.max(0.012, railY - surface);
      stairRailGeos.push(box(0.006, h, 0.006, x, surface + h / 2, z));
    }
    stairCheekGeos.push(
      box(0.045, 0.09, stairEndZ - STAIR_FIRST_Z, sx * 2.185, 0.075, (STAIR_FIRST_Z + stairEndZ) / 2),
    );
  }

  // 两片 65 ft × 220 ft 水池（约 19.8 m × 67 m），位于拱门西侧、自拱脚向西偏南／北伸展。
  // 用旋转椭圆 + 轻微波动模拟 Dan Kiley 的连续曲线池岸；两片镜像布置，均收在草坪边界内。
  const pondCenterX = 4.40;
  const pondCenterZ = -0.63;
  const pondSemiLong = 1.25; // 2 * 1.25 u = 62.5 m（现实 220 ft ≈ 67 m；在 diorama 边界内取 93%）
  const pondSemiShort = 0.38; // 2 * 0.38 u = 19.0 m（现实 65 ft ≈ 19.8 m）
  const pondTilt = 0.33;
  for (const sx of [-1, 1]) {
    const cx = sx * pondCenterX;
    const water = pondPlan(cx, pondCenterZ, pondSemiLong, pondSemiShort, sx * pondTilt);
    poolGeos.push(footprint(water, 0.081, 0.003));
    const outer = pondPlan(cx, pondCenterZ, pondSemiLong + 0.055, pondSemiShort + 0.05, sx * pondTilt);
    copingGeos.push(footprintWithHoles(outer, [water], 0.079, 0.016));
  }

  // 2018 年西入口：半圆形下沉庭院（圆心 z=-0.70；开口朝西，正对 Old Courthouse）。
  const half = (r: number, y: number, h: number) =>
    footprint(arcPlan(r, Math.PI, Math.PI * 2, 0, WEST_COURT_Z, 40), y, h);

  westCourtFloorGeos.push(half(WEST_GLASS_R, 0.006, 0.016)); // 庭院地面（顶 0.022）
  westCourtStepGeos.push(
    footprint(ringSectorPlan(WEST_GLASS_R, 1.05, Math.PI, Math.PI * 2, 0, WEST_COURT_Z, 40), 0.022, 0.020),
    footprint(ringSectorPlan(1.05, 1.13, Math.PI, Math.PI * 2, 0, WEST_COURT_Z, 40), 0.042, 0.022),
    footprint(ringSectorPlan(1.13, 1.20, Math.PI, Math.PI * 2, 0, WEST_COURT_Z, 40), 0.064, 0.020),
  );

  // 弧形幕墙：20 个 9° 玻璃扇 + 21 根竖向细钢梃。
  const WEST_BAYS = 20;
  for (let i = 0; i < WEST_BAYS; i++) {
    const a0 = Math.PI + (i / WEST_BAYS) * Math.PI;
    const a1 = Math.PI + ((i + 1) / WEST_BAYS) * Math.PI;
    const mid = (a0 + a1) / 2;
    const chord = 2 * WEST_GLASS_R * Math.sin((a1 - a0) / 2);
    museumGlassGeos.push(
      new THREE.BoxGeometry(chord - 0.006, 0.086, 0.006)
        .rotateY(mid - Math.PI / 2)
        .translate(Math.cos(mid) * WEST_GLASS_R, 0.065, WEST_COURT_Z + Math.sin(mid) * WEST_GLASS_R),
    );
  }
  for (let i = 0; i <= WEST_BAYS; i++) {
    const a = Math.PI + (i / WEST_BAYS) * Math.PI;
    mullionGeos.push(
      new THREE.BoxGeometry(0.006, 0.092, 0.009)
        .rotateY(a - Math.PI / 2)
        .translate(Math.cos(a) * WEST_GLASS_R, 0.066, WEST_COURT_Z + Math.sin(a) * WEST_GLASS_R),
    );
  }
  // 悬挑薄不锈钢雨棚（环形）
  canopyGeos.push(
    footprint(ringSectorPlan(0.915, 1.01, Math.PI, Math.PI * 2, 0, WEST_COURT_Z, 40), 0.108, 0.014),
  );

  // 入口两侧的弧形石凳（对应 2018 年实景照片中环绕雨洪花园的白色曲线石凳）
  const benchArcs: Array<[number, number]> = [
    [Math.PI * 1.5 - 0.52, Math.PI * 1.5 - 0.10],
    [Math.PI * 1.5 + 0.10, Math.PI * 1.5 + 0.52],
  ];
  for (const [a0, a1] of benchArcs) {
    benchGeos.push(
      footprint(ringSectorPlan(1.30, 1.38, a0, a1, 0, WEST_COURT_Z, 16), 0.08, 0.055),
    );
  }
  // 半圆庭院两端的短石挡墙
  for (const sx of [-1, 1]) {
    westWallGeos.push(box(0.06, 0.07, 0.40, sx * 1.225, 0.115, -0.90));
  }

  // 南北拱腿内侧的下沉入口槽与台阶（今为出口）：每腿 5 级 + 两侧黑色扶手 + 深色门洞。
  const LEG_STEPS = 5;
  for (const sign of [-1, 1]) {
    // 槽底
    plazaGeos.push(box(0.72, 0.012, 0.56, sign * 2.84, 0.006, 0));
    for (let k = 0; k < LEG_STEPS; k++) {
      const top = 0.090 - k * 0.015;
      legRampGeos.push(box(0.115, top, 0.52, sign * (2.53 + k * 0.11), top / 2, 0));
    }
    // 槽侧石挡墙
    for (const sz of [-1, 1]) {
      legWallGeos.push(box(0.72, 0.10, 0.028, sign * 2.84, 0.05, sz * 0.286));
    }
    // 槽端挡墙 + 深色门洞（接向地下访客中心）
    legWallGeos.push(box(0.05, 0.12, 0.60, sign * 3.225, 0.07, 0));
    legPortalGeos.push(box(0.02, 0.084, 0.42, sign * 3.196, 0.062, 0));
    // 门洞内暗部的 8 个白色胶囊舱舱头（每腿 8 个、直径 5 ft）
    for (let k = 0; k < GATEWAY_ARCH_FACTS.tramCapsulesPerTram; k++) {
      const z = -0.175 + (k / (GATEWAY_ARCH_FACTS.tramCapsulesPerTram - 1)) * 0.35;
      capsuleGeos.push(
        new THREE.SphereGeometry(0.017, 10, 7)
          .scale(0.55, 1, 1)
          .translate(sign * 3.180, 0.062, z),
      );
    }
    // 两侧扶手：斜向不锈钢/深色扶手 + 每侧 3 根立柱
    for (const sz of [-1, 1]) {
      const z = sz * 0.24;
      legRailGeos.push(
        bar([sign * 2.48, 0.128, z], [sign * 3.05, 0.068, z], 0.006, 0.006),
      );
      for (const [px, py] of [
        [2.50, 0.09],
        [2.75, 0.064],
        [3.02, 0.032],
      ] as const) {
        const railY = 0.128 - ((px - 2.48) / 0.57) * 0.06;
        legRailGeos.push(box(0.006, railY - py, 0.006, sign * px, (railY + py) / 2, z));
      }
    }
  }

  add('c01-riverfront-park-terrace', parkGeos, lawnEarth, 'foundation', [0, -0.42, 0]);
  const promenade = add('c01-granite-promenade-and-paving', plazaGeos, plazaGranite, 'foundation', [0, -0.32, 0.18]);
  if (promenade) promenade.userData = { promenadeWidthM: 222.5, paving: 'brown aggregate granite' };
  add('c01-granite-curbs-and-paving-joints', curbGeos, curbGranite, 'foundation', [0, -0.28, 0.15]);
  add('c01-reflecting-ponds', poolGeos, poolWater, 'foundation', [0, -0.30, 0.25], 'glazing');
  const pondMesh = ctx.root.getObjectByName('gateway-arch:c01-reflecting-ponds');
  if (pondMesh) {
    pondMesh.userData = {
      pondCount: 2,
      pondWidthM: pondSemiShort * 2 / UNIT,
      pondLengthM: pondSemiLong * 2 / UNIT,
      officialPondWidthM: GATEWAY_ARCH_FACTS.pondWidthM,
      officialPondLengthM: GATEWAY_ARCH_FACTS.pondLengthM,
      side: 'west-of-arch',
    };
  }
  add('c01-pond-coping', copingGeos, pondCoping, 'foundation', [0, -0.30, 0.25]);
  const copingMesh = ctx.root.getObjectByName('gateway-arch:c01-pond-coping');
  if (copingMesh) copingMesh.userData = { ringCount: 2, edge: 'curved concrete' };

  const stairs = add('c01-east-grand-staircase', stairGeos, plazaGranite, 'foundation', [0, -0.32, 0.3]);
  if (stairs) stairs.userData = { stepCount: STAIR_COUNT, source: 'NPS Rise to the West' };
  const stairRails = add('c01-grand-staircase-handrails', stairRailGeos, darkTrim, 'foundation', [0, -0.3, 0.3]);
  if (stairRails) stairRails.userData = { railCount: 2, postsPerRail: 5 };
  const stairRamps = add('c01-east-grand-staircase-ramps', stairRampGeos, plazaGranite, 'foundation', [0, -0.3, 0.3]);
  if (stairRamps) stairRamps.userData = { rampCount: 2 };
  const stairCheeks = add('c01-east-grand-staircase-cheek-walls', stairCheekGeos, concreteWall, 'foundation', [0, -0.3, 0.3]);
  if (stairCheeks) stairCheeks.userData = { wallCount: 2 };

  const courtFloorMesh = add('c01-west-entry-sunken-court-floor', westCourtFloorGeos, courtFloor, 'foundation', [0, -0.3, -0.25]);
  if (courtFloorMesh) courtFloorMesh.userData = { sunkenCourt: true, plan: 'semicircular', radiusM: WEST_COURT_R / UNIT };
  const courtSteps = add('c01-west-entry-sunken-court-steps', westCourtStepGeos, plazaGranite, 'foundation', [0, -0.3, -0.25]);
  if (courtSteps) courtSteps.userData = { stepCount: 3, plan: 'semicircular' };
  const westGlass = add('c01-west-museum-entrance-glazing', museumGlassGeos, obsGlass, 'foundation', [0, -0.22, -0.18], 'glazing');
  if (westGlass) westGlass.userData = { bayCount: WEST_BAYS, plan: 'semicircular', sunken: true };
  const westMullions = add('c01-west-museum-entrance-mullions', mullionGeos, darkTrim, 'foundation', [0, -0.2, -0.18], 'dark');
  if (westMullions) westMullions.userData = { mullionCount: WEST_BAYS + 1, bayCount: WEST_BAYS };
  const canopy = add('c01-west-entry-canopy', canopyGeos, stainlessSteel, 'foundation', [0, -0.15, -0.18]);
  if (canopy) canopy.userData = { canopyCount: 1, finish: 'milled stainless steel' };
  const benches = add('c01-west-entry-curved-benches', benchGeos, concreteWall, 'foundation', [0, -0.26, -0.25]);
  if (benches) benches.userData = { benchCount: 2, material: 'concrete stone' };
  const westWalls = add('c01-west-entry-retaining-walls', westWallGeos, concreteWall, 'foundation', [0, -0.26, -0.25]);
  if (westWalls) westWalls.userData = { wallCount: 2 };

  const legRamps = add('c01-leg-entrance-steps', legRampGeos, concreteWall, 'foundation', [0, -0.28, 0]);
  if (legRamps) legRamps.userData = { entranceCount: 2, stepsPerEntrance: LEG_STEPS };
  const legRails = add('c01-leg-entrance-handrails', legRailGeos, darkTrim, 'foundation', [0, -0.28, 0]);
  if (legRails) legRails.userData = { entranceCount: 2, railCount: 4 };
  const legPortals = add('c01-leg-entrance-portals', legPortalGeos, obsGlass, 'foundation', [0, -0.26, 0], 'glazing');
  if (legPortals) legPortals.userData = { portalCount: 2 };
  const legWalls = add('c01-leg-entrance-retaining-walls', legWallGeos, concreteWall, 'foundation', [0, -0.28, 0]);
  if (legWalls) legWalls.userData = { entranceCount: 2 };

  const capsules = add('c09-tram-capsule-berths', capsuleGeos, capsuleIvory, 'foundation', [0, -0.2, 0]);
  if (capsules) {
    capsules.userData = {
      tramCount: GATEWAY_ARCH_FACTS.tramCount,
      capsulesPerTram: GATEWAY_ARCH_FACTS.tramCapsulesPerTram,
      capsuleDiameterM: GATEWAY_ARCH_FACTS.tramCapsuleDiameterM,
    };
  }

  // ── 2. 192 m × 192 m 加权悬链线不锈钢空心三角巨拱 ─────────────────────
  const frames = sampleArchFrames(SEGMENTS);
  const midStart = Math.floor(SEGMENTS * 0.43);
  const midEnd = Math.ceil(SEGMENTS * 0.57);
  const southFrames = frames.slice(0, midStart + 1);
  const crownFrames = frames.slice(midStart, midEnd + 1);
  const northFrames = frames.slice(midEnd);

  const southLeg = add('c02-south-catenary-leg', [buildLoftedArchSkin(southFrames)], stainlessSteel, 'structure', [-0.65, 0.15, 0]);
  const northLeg = add('c03-north-catenary-leg', [buildLoftedArchSkin(northFrames)], stainlessSteel, 'structure', [0.65, 0.15, 0]);
  const crown = add('c04-apex-keystone-crown', [buildLoftedArchSkin(crownFrames)], stainlessSteel, 'crown', [0, 0.95, 0]);
  for (const mesh of [southLeg, northLeg, crown]) {
    if (mesh) {
      mesh.userData = {
        sectionCount: SEGMENTS,
        finish: 'ASTM A480 Type 304 #3 brushed stainless steel',
        profile: 'equilateral triangle, 54 ft to 17 ft',
      };
    }
  }

  // ── 3. 142 节段环向接缝、60 in × 144 in 板缝与三角花岗岩基座 ──────────
  const jointGeometry = buildSectionJointBands(frames, SEGMENTS);
  const plateWelds = buildPlateWeldRibbons(frames, SEGMENTS);
  const seamGeos: Batch = [jointGeometry];
  const weldGeos: Batch = [plateWelds.geometry];
  const footingGeos: Batch = [];

  for (const endIdx of [0, SEGMENTS]) {
    const fBase = frames[endIdx];
    const [vIn, vPos, vNeg] = triangleVertices(fBase, 1.045);
    // 贴近地面的薄花岗岩泛水/伸缩缝护脚（不是深色钢箍）
    footingGeos.push(bar([vIn.x, 0.020, vIn.z], [vPos.x, 0.020, vPos.z], 0.030, 0.022));
    footingGeos.push(bar([vPos.x, 0.020, vPos.z], [vNeg.x, 0.020, vNeg.z], 0.030, 0.022));
    footingGeos.push(bar([vNeg.x, 0.020, vNeg.z], [vIn.x, 0.020, vIn.z], 0.030, 0.022));
  }

  const seams = add('c05-stainless-panel-seams', seamGeos, seamSteel, 'facade', [0, 0.35, 0], 'accent');
  if (seams) {
    seams.userData = {
      sectionCount: SEGMENTS,
      sectionJointCount: SEGMENTS - 1,
      faces: 3,
      bandWidthM: 0.0025 * 2 / UNIT,
    };
  }
  const welds = add('c05-stainless-plate-welds', weldGeos, seamSteel, 'facade', [0, 0.35, 0], 'accent');
  if (welds) {
    welds.userData = {
      plateWidthM: GATEWAY_ARCH_FACTS.plateWidthM,
      plateLengthM: GATEWAY_ARCH_FACTS.plateLengthM,
      faceCount: 3,
      longitudinalRuns: plateWelds.runs,
      longitudinalSegmentStrips: plateWelds.segmentStrips,
      baseSeamsPerFace: plateWelds.baseSeamsPerFace,
    };
  }
  const footings = add('c05-triangular-leg-footing-collars', footingGeos, concreteWall, 'foundation', [0, -0.22, 0], 'dark');
  if (footings) footings.userData = { legFootings: 2, kind: 'granite perimeter flashing' };

  // ── 4. 拱顶观景层：东西两侧各 16 扇 7 in × 27 in 观景窗 ──────────────────
  const windowGeos: Batch = [];
  const winFrameGeos: Batch = [];
  const beaconGeos: Batch = [];
  const rodGeos: Batch = [];

  for (let w = 0; w < GATEWAY_ARCH_FACTS.windowPerSide; w++) {
    const frame = SEGMENTS * 0.5 + (w - 7.5) * 0.94;
    const base = Math.floor(frame);
    const f0 = frames[base];
    const f1 = frames[base + 1];
    const frac = frame - base;
    const corners0 = triangleVertices(f0);
    const corners1 = triangleVertices(f1);
    const tangent = f0.tangent.clone().lerp(f1.tangent, frac).normalize();
    for (const edge of [1, 2]) {
      const vIn = corners0[0].clone().lerp(corners1[0], frac);
      const vOut = corners0[edge].clone().lerp(corners1[edge], frac);
      const faceDir = vOut.clone().sub(vIn).normalize();
      const faceNormal = new THREE.Vector3().crossVectors(tangent, faceDir).normalize();
      if (faceNormal.z * vOut.z < 0) faceNormal.negate();
      const pWin = vIn.lerp(vOut, 0.62).addScaledVector(faceNormal, 0.002);
      const up = new THREE.Vector3().crossVectors(faceNormal, tangent);
      const quat = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(tangent, up, faceNormal),
      );
      // 不锈钢窗框（7 in × 27 in 窗洞 + 细边）
      winFrameGeos.push(
        new THREE.BoxGeometry(0.031, 0.011, 0.005)
          .applyQuaternion(quat)
          .translate(pWin.x, pWin.y, pWin.z),
      );
      // 3/4 in 夹胶玻璃观景窗（0.69 m × 0.18 m，顺时针 90° 长边沿拱的切线）
      windowGeos.push(
        new THREE.BoxGeometry(0.0276, 0.0072, 0.006)
          .applyQuaternion(quat)
          .translate(pWin.x, pWin.y, pWin.z),
      );
    }
  }

  // 拱顶：6 根 1/2 in × 20 in 避雷针（两根一排 × 三排，沿顶端平板对称布置）
  const apexFrame = frames[Math.floor(SEGMENTS / 2)];
  const [, apexPos, apexNeg] = triangleVertices(apexFrame, 1.0);
  const apexTop = apexPos.clone().lerp(apexNeg, 0.5);
  const rodHeight = GATEWAY_ARCH_FACTS.lightningRodHeightM * UNIT; // 20 in -> 0.02032 u
  for (const di of [-6, 0, 6]) {
    const f = frames[Math.floor(SEGMENTS / 2) + di];
    const [, pPos, pNeg] = triangleVertices(f, 1.0);
    const mid = pPos.clone().lerp(pNeg, 0.5);
    for (const sz of [-1, 1]) {
      const base = mid.clone().lerp(sz > 0 ? pPos : pNeg, 0.55);
      rodGeos.push(cylinder(0.00085, 0.00032, rodHeight, base.x, base.y, base.z, 6));
    }
  }

  // 唯一一盏红色航空障碍灯（NPS：One Aircraft Obstruction Light），安装在顶端中心的短杆上。
  beaconGeos.push(cylinder(0.0016, 0.0014, 0.013, apexTop.x, apexTop.y, apexTop.z, 6));
  beaconGeos.push(sphere(0.0075, apexTop.x, apexTop.y + 0.013 + 0.0075, apexTop.z, 10, 8));

  ctx.registerNightGlow(obsGlass, 0xffd28a, 1.05, 0.06);
  const windows = add('c06-apex-observation-windows', windowGeos, obsGlass, 'crown', [0, 0.98, 0], 'glazing');
  if (windows) {
    windows.userData = {
      paneCount: GATEWAY_ARCH_FACTS.windowPerSide * 2,
      panesPerSide: GATEWAY_ARCH_FACTS.windowPerSide,
      paneWidthM: GATEWAY_ARCH_FACTS.windowWidthM,
      paneHeightM: GATEWAY_ARCH_FACTS.windowHeightM,
      sideCount: 2,
    };
  }
  const framesMesh = add('c06-observation-window-frames', winFrameGeos, windowFrameSteel, 'crown', [0, 0.99, 0], 'dark');
  if (framesMesh) {
    framesMesh.userData = {
      frameCount: GATEWAY_ARCH_FACTS.windowPerSide * 2,
      panesPerSide: GATEWAY_ARCH_FACTS.windowPerSide,
      material: 'stainless steel frame',
    };
  }
  const rods = add('c07-apex-lightning-rods', rodGeos, windowFrameSteel, 'crown', [0, 1.06, 0], 'accent');
  if (rods) {
    rods.userData = {
      rodCount: GATEWAY_ARCH_FACTS.lightningRodCount,
      rodHeightM: GATEWAY_ARCH_FACTS.lightningRodHeightM,
      rodDiameterIn: 0.5,
      groundedToBedrock: true,
    };
  }
  ctx.registerNightGlow(beaconRed, 0xff3b30, 1.5, 0.25);
  const light = add('c07-aircraft-obstruction-light', beaconGeos, beaconRed, 'crown', [0, 1.06, 0], 'accent');
  if (light) light.userData = { lightCount: GATEWAY_ARCH_FACTS.obstructionLightCount };
}
