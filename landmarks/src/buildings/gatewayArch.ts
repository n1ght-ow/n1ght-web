import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  pbrMat,
  shape,
  sphere,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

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
  // A05 (NPS Cultural Landscape Report 2010, p.129)：内部步道与大河阶为米棕色露骨料混凝土，伸缩缝用红木垫条；
  // CMP p.100 的 granite paving 只指拱脚附近排水铺装，保留给局部/西入口弧阶。
  const exposedAggregateConcrete = pbrMat(ctx, {
    color: 0x9c907e,
    roughness: 0.88,
    metalness: 0.02,
    surface: 'masonry',
    scale: 9.0,
    bumpStrength: 0.007,
  });
  const granitePaving = stone(ctx, 0x9c907e, 0.82, 0.03, 'masonry');
  // A05 p.130：北腿入口坡道 2005、南腿入口坡道 2007 以 granite pavers 重铺；参考照为冷灰色花岗岩板。
  // 该色/粗糙度为 LOD 视觉近似（2005/2007 的逐段替换范围未证），与西入口花岗岩 #9c907e 分开成同系材质。
  const entranceGranite = stone(ctx, 0x7f8b96, 0.78, 0.03, 'masonry');
  const redwoodSpacer = pbrMat(ctx, {
    color: 0x7a4a33,
    roughness: 0.82,
    metalness: 0.0,
    surface: 'timber',
    scale: 12,
    bumpStrength: 0.006,
  });
  const brownMetalRail = stone(ctx, 0x6b4b34, 0.50, 0.55, 'wroughtIron');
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
  // 两片水池（保持原模型几何）；:49 铺装带向西扩到 z=−2.358 后会覆盖水面（0.084 u）/池缘（0.095 u），
  // 必须在铺装上开出与水池实际范围对应的孔，不能把池埋在新铺装下面。
  const pondCenterX = 4.40;
  const pondCenterZ = -0.63;
  const pondSemiLong = 1.25; // 2 * 1.25 u = 62.5 m（现实 220 ft ≈ 67 m；在 diorama 边界内取 93%）
  const pondSemiShort = 0.38; // 2 * 0.38 u = 19.0 m（现实 65 ft ≈ 19.8 m）
  const pondTilt = 0.33;
  const pondWaterPlans: Plan[][] = [-1, 1].map((sx) =>
    pondPlan(sx * pondCenterX, pondCenterZ, pondSemiLong, pondSemiShort, sx * pondTilt),
  );
  const pondOuterPlans: Plan[][] = [-1, 1].map((sx) =>
    pondPlan(sx * pondCenterX, pondCenterZ, pondSemiLong + 0.055, pondSemiShort + 0.05, sx * pondTilt),
  );
  const pondMinZ = Math.min(...pondOuterPlans.flat().map(([, z]) => z));
  const pondMaxZ = Math.max(...pondOuterPlans.flat().map(([, z]) => z));
  const pondJointCut: [number, number] = [pondMinZ - 0.02, pondMaxZ + 0.02];
  // 矩形孔留在 x ±4.44 u 内，避免与 4.45 u 的铺装外边重合而破坏三角化；池外露的其余部分仍在公园上方。
  const pondHoles: Plan[][] = [
    [[-4.44, pondJointCut[0]], [-3.55, pondJointCut[0]], [-3.55, pondJointCut[1]], [-4.44, pondJointCut[1]]],
    [[3.55, pondJointCut[0]], [4.44, pondJointCut[0]], [4.44, pondJointCut[1]], [3.55, pondJointCut[1]]],
  ];

  // 东侧密西西比大河阶：NPS 约 65 级；1974 年 HB&A 重做后踢面 6 in、踏面 1 ft 3 in 并加两处平台；
  // 设计宽度上宽下窄（顶部 500 ft → 底部 291 ft），两边各一条坡道（A03 / A05 p.166）。
  // 台地总高仍受 diorama 底座基准与旧测试（阶梯 y≥0）限制，压到 0.096 u；级数、踏面、收分、两平台按资料恢复。
  const STAIR_COUNT = GATEWAY_ARCH_FACTS.grandStairStepCount;
  const STAIR_TOP = 0.10;
  const STAIR_BOTTOM = 0.004;
  const STAIR_RISE = (STAIR_TOP - STAIR_BOTTOM) / STAIR_COUNT;
  const STAIR_TREAD = 1.25 * FT_UNIT; // 1 ft 3 in -> 0.381 m
  const STAIR_FIRST_Z = 0.69;
  const STAIR_W_TOP = 500 * FT_UNIT; // 152.4 m
  const STAIR_W_BOTTOM = 291 * FT_UNIT; // 88.7 m
  const STAIR_LANDING_DEPTH = 0.07;
  const STAIR_LANDINGS_AFTER = [22, 44];
  const STAIR_RAMP_WIDTH = 0.46;
  const STAIR_RAMP_GAP = 0.03;
  const STAIR_CHEEK_WIDTH = 0.045;
  const STAIR_BOW = 0.48; // 平面两侧二次弧线系数：中段单侧外凸 0.12 u = 3.0 m（LOD 估计）
  const STAIR_ENV_MARGIN = STAIR_RAMP_GAP + STAIR_RAMP_WIDTH + STAIR_CHEEK_WIDTH + 0.01;
  const STAIR_RUN = STAIR_COUNT * STAIR_TREAD + STAIR_LANDINGS_AFTER.length * STAIR_LANDING_DEPTH;
  const STAIR_END_Z = STAIR_FIRST_Z + STAIR_RUN;
  const stairHalfWidthAt = (z: number) => {
    const tRaw = (z - STAIR_FIRST_Z) / STAIR_RUN;
    const t = Math.max(0, Math.min(1, tRaw));
    const linear = (STAIR_W_TOP + (STAIR_W_BOTTOM - STAIR_W_TOP) * tRaw) / 2;
    return linear + STAIR_BOW * t * (1 - t);
  };
  const stairEnvBottom = stairHalfWidthAt(STAIR_END_Z) + STAIR_ENV_MARGIN;
  // 拱脚铺装带：东西向（z）从台阶顶 0.69 u 向西 250 ft = 76.2 m；x ±4.45 u 是沿步道长度（222.5 m）。
  const PAVING_X_HALF = 4.45;
  const PAVING_Z_EAST = STAIR_FIRST_Z;
  const PAVING_Z_WEST = PAVING_Z_EAST - 250 * FT_UNIT;
  // 两腿入口小院（今为出口）：x 内侧 2.30→外侧 3.26 u（腿基座内缘 3.272 u 以外留 0.3 m），z ±0.62 u。
  const LEG_CUT_X_IN = 2.30;
  const LEG_CUT_X_OUT = 3.26;
  const LEG_CUT_Z = 0.62;
  const LEG_APRON_Z = 0.26;
  const LEG_APRON_Y = 0.02;
  const LEG_RAMP_X0 = 2.62;
  const LEG_RAMP_X1 = 3.08;
  const LEG_STEP_ROWS = 6;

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
  const stairLandingGeos: Batch = [];
  const museumGlassGeos: Batch = [];
  const mullionGeos: Batch = [];
  const canopyGeos: Batch = [];
  const benchGeos: Batch = [];
  const westWallGeos: Batch = [];
  const legRampGeos: Batch = [];
  const legSeatGeos: Batch = [];
  const legRailGeos: Batch = [];
  const legPortalGeos: Batch = [];
  const legWallGeos: Batch = [];
  const capsuleGeos: Batch = [];

  // 草坪：东侧中央河阶缺口按同一条弧线 halfWidth 采样；西侧挖西入口半圆庭院；
  // 两腿入口按新入口小院切穿草坪/铺装；公园台地西界随拱脚铺装带外扩。
  const westCourtHole: Plan[] = arcPlan(WEST_COURT_R, Math.PI, Math.PI * 2, 0, WEST_COURT_Z, 40);
  const legEntranceHoles: Plan[][] = [-1, 1].map((sign) => [
    [sign * LEG_CUT_X_IN, -LEG_CUT_Z],
    [sign * LEG_CUT_X_IN, LEG_CUT_Z],
    [sign * LEG_CUT_X_OUT, LEG_CUT_Z],
    [sign * LEG_CUT_X_OUT, -LEG_CUT_Z],
  ]);
  const STAIR_CUT_SAMPLES = 20;
  const stairCutSamples: Plan[] = Array.from({ length: STAIR_CUT_SAMPLES + 1 }, (_, i) => {
    const z = STAIR_END_Z + ((STAIR_FIRST_Z - STAIR_END_Z) * i) / STAIR_CUT_SAMPLES;
    return [stairHalfWidthAt(z) + STAIR_ENV_MARGIN, z] as Plan;
  });
  const stairCut: Plan[] = [
    ...stairCutSamples,
    ...stairCutSamples.slice().reverse().map(([x, z]) => [-x, z] as Plan),
  ];
  parkGeos.push(
    footprintWithHoles(
      [
        [-5.25, PAVING_Z_WEST], [5.25, PAVING_Z_WEST], [5.25, 2.05], [stairEnvBottom, 2.05],
        ...stairCut,
        [-stairEnvBottom, 2.05], [-5.25, 2.05],
      ],
      [westCourtHole, ...legEntranceHoles],
      0,
      0.08,
    ),
  );

  // 中央米棕露骨料混凝土铺装：东西向 z 深 76.2 m，x ±4.45 u 沿南北步道长度 222.5 m；
  // 切出两腿入口与 2018 西入口半圆孔。
  plazaGeos.push(
    footprintWithHoles(
      [
        [-PAVING_X_HALF, PAVING_Z_WEST], [PAVING_X_HALF, PAVING_Z_WEST],
        [PAVING_X_HALF, PAVING_Z_EAST], [-PAVING_X_HALF, PAVING_Z_EAST],
      ],
      [westCourtHole, ...legEntranceHoles, ...pondHoles],
      0,
      0.10,
    ),
  );
  // 步道伸缩缝/铺装分缝：沿 x 仍 13 条线；随 z 向新铺装延伸，并在西入口半圆孔、水池孔处断开。
  for (let p = -8; p <= 8; p++) {
    if (Math.abs(p) === 5 || Math.abs(p) === 6) continue;
    const x = p * 0.52;
    const cuts: Array<[number, number]> = [];
    if (Math.abs(x) < WEST_COURT_R - 1e-6) {
      const zHoleStart = WEST_COURT_Z - Math.sqrt(WEST_COURT_R * WEST_COURT_R - x * x);
      cuts.push([zHoleStart, WEST_COURT_Z]);
    }
    if (Math.abs(x) >= 3.55 && Math.abs(x) <= 4.44) cuts.push(pondJointCut);
    let spans: Array<[number, number]> = [[PAVING_Z_WEST, PAVING_Z_EAST]];
    for (const [c0, c1] of cuts) {
      const next: Array<[number, number]> = [];
      for (const [a, b] of spans) {
        if (c1 <= a || c0 >= b) {
          next.push([a, b]);
        } else {
          if (c0 > a + 1e-6) next.push([a, c0]);
          if (c1 < b - 1e-6) next.push([c1, b]);
        }
      }
      spans = next;
    }
    for (const [z0, z1] of spans) {
      const len = z1 - z0;
      if (len > 0.08) curbGeos.push(box(0.006, 0.004, len, x, 0.102, (z0 + z1) / 2));
    }
  }

  // 东侧中央河阶：65 级（1974 年重做后踢面 6 in、踏面 1 ft 3 in + 两处平台），平面按 CLR
  // “顶部 500 ft、底部 291 ft”收分；两侧坡道、外缘扶手、颊墙都随同一条收分线走。
  const stairStepSpans: Array<{ z0: number; z1: number; top: number }> = [];
  let stairCursor = STAIR_FIRST_Z;
  for (let i = 0; i < STAIR_COUNT; i++) {
    const top = STAIR_TOP - (i + 1) * STAIR_RISE;
    const zc = stairCursor + STAIR_TREAD / 2;
    stairGeos.push(box(stairHalfWidthAt(zc) * 2, top, STAIR_TREAD + 0.001, 0, top / 2, zc));
    stairStepSpans.push({ z0: stairCursor, z1: stairCursor + STAIR_TREAD, top });
    stairCursor += STAIR_TREAD;
    if (STAIR_LANDINGS_AFTER.includes(i + 1)) {
      const zl = stairCursor + STAIR_LANDING_DEPTH / 2;
      stairLandingGeos.push(box(stairHalfWidthAt(zl) * 2, top, STAIR_LANDING_DEPTH, 0, top / 2, zl));
      stairStepSpans.push({ z0: stairCursor, z1: stairCursor + STAIR_LANDING_DEPTH, top });
      stairCursor += STAIR_LANDING_DEPTH;
    }
  }
  // 台阶脚下的河岸平台（顶部与最后一级同高）接到公园东边界；取代原先那块 0.03 高的整片台基。
  plazaGeos.push(
    footprint(
      [
        [stairEnvBottom, STAIR_END_Z],
        [stairEnvBottom, 2.05],
        [-stairEnvBottom, 2.05],
        [-stairEnvBottom, STAIR_END_Z],
      ],
      0,
      STAIR_BOTTOM,
    ),
  );

  /** 平面按收分线走的薄矩形斜板：上下口为水平切边，顶面 y 从 y0 线性降到 y1。 */
  const taperedSlab = (
    z0: number,
    z1: number,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    width: number,
    thickness: number,
  ) => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const sx = pos.getX(i) >= 0 ? 1 : -1;
      const top = pos.getY(i) >= 0;
      const t = pos.getZ(i) >= 0 ? 1 : 0;
      pos.setXYZ(
        i,
        x0 + (x1 - x0) * t + sx * width / 2,
        y0 + (y1 - y0) * t - (top ? 0 : thickness),
        z0 + (z1 - z0) * t,
      );
    }
    geo.computeVertexNormals();
    return geo;
  };

  // 两翼坡道：自广场 0.10 降至河岸平台 0.004，贴着阶梯弧线外边各一条；沿 z 固定 16 段采样。
  const STAIR_SIDE_SAMPLES = 16;
  for (const sx of [-1, 1]) {
    const rampXAt = (z: number) => sx * (stairHalfWidthAt(z) + STAIR_RAMP_GAP + STAIR_RAMP_WIDTH / 2);
    for (let k = 0; k < STAIR_SIDE_SAMPLES; k += 1) {
      const z0 = STAIR_FIRST_Z + ((STAIR_END_Z - STAIR_FIRST_Z) * k) / STAIR_SIDE_SAMPLES;
      const z1 = STAIR_FIRST_Z + ((STAIR_END_Z - STAIR_FIRST_Z) * (k + 1)) / STAIR_SIDE_SAMPLES;
      const t0 = (z0 - STAIR_FIRST_Z) / STAIR_RUN;
      const t1 = (z1 - STAIR_FIRST_Z) / STAIR_RUN;
      const y0 = STAIR_TOP + (STAIR_BOTTOM + 0.012 - STAIR_TOP) * t0;
      const y1 = STAIR_TOP + (STAIR_BOTTOM + 0.012 - STAIR_TOP) * t1;
      stairRampGeos.push(taperedSlab(z0, z1, rampXAt(z0), rampXAt(z1), y0, y1, STAIR_RAMP_WIDTH, 0.012));
    }
  }

  // 河阶外缘扶手（每侧 1 道，5 根立柱）与两侧颊墙：都沿同一条弧线 halfWidth 从顶部走到河岸平台。
  for (const sx of [-1, 1]) {
    const zRailTop = STAIR_FIRST_Z + 0.01;
    const zRailEnd = STAIR_END_Z - 0.01;
    for (let k = 0; k < STAIR_SIDE_SAMPLES; k += 1) {
      const za = zRailTop + ((zRailEnd - zRailTop) * k) / STAIR_SIDE_SAMPLES;
      const zb = zRailTop + ((zRailEnd - zRailTop) * (k + 1)) / STAIR_SIDE_SAMPLES;
      const ya = STAIR_TOP + ((STAIR_BOTTOM - STAIR_TOP) * (za - STAIR_FIRST_Z)) / STAIR_RUN + 0.045;
      const yb = STAIR_TOP + ((STAIR_BOTTOM - STAIR_TOP) * (zb - STAIR_FIRST_Z)) / STAIR_RUN + 0.045;
      stairRailGeos.push(
        bar(
          [sx * (stairHalfWidthAt(za) + 0.02), ya, za],
          [sx * (stairHalfWidthAt(zb) + 0.02), yb, zb],
          0.0065,
          0.0065,
        ),
      );
    }
    for (let p = 0; p < 5; p++) {
      const z = STAIR_FIRST_Z + 0.03 + (p / 4) * (STAIR_RUN - 0.08);
      const x = sx * (stairHalfWidthAt(z) + 0.02);
      const span = stairStepSpans.find((s) => z >= s.z0 && z <= s.z1) ?? stairStepSpans[stairStepSpans.length - 1];
      const surface = span.top;
      const railY = STAIR_TOP - ((z - STAIR_FIRST_Z) / STAIR_RUN) * (STAIR_TOP - STAIR_BOTTOM) + 0.045;
      const h = Math.max(0.012, railY - surface);
      stairRailGeos.push(box(0.006, h, 0.006, x, surface + h / 2, z));
    }
    const cheekY0 = STAIR_TOP + 0.095;
    const cheekY1 = STAIR_BOTTOM + 0.095;
    const cheekXAt = (z: number) =>
      sx * (stairHalfWidthAt(z) + STAIR_RAMP_GAP + STAIR_RAMP_WIDTH + STAIR_CHEEK_WIDTH / 2 + 0.02);
    for (let k = 0; k < STAIR_SIDE_SAMPLES; k += 1) {
      const z0 = STAIR_FIRST_Z + ((STAIR_END_Z - STAIR_FIRST_Z) * k) / STAIR_SIDE_SAMPLES;
      const z1 = STAIR_FIRST_Z + ((STAIR_END_Z - STAIR_FIRST_Z) * (k + 1)) / STAIR_SIDE_SAMPLES;
      const t0 = (z0 - STAIR_FIRST_Z) / STAIR_RUN;
      const t1 = (z1 - STAIR_FIRST_Z) / STAIR_RUN;
      const y0 = cheekY0 + (cheekY1 - cheekY0) * t0;
      const y1 = cheekY0 + (cheekY1 - cheekY0) * t1;
      stairCheekGeos.push(taperedSlab(z0, z1, cheekXAt(z0), cheekXAt(z1), y0, y1, STAIR_CHEEK_WIDTH, 0.09));
    }
  }

  // 两片旋转椭圆水池（参数/平面在 §1 已定义；保留原水面/池缘几何，铺装已开孔避让）。
  for (const sx of [-1, 1]) {
    const idx = sx < 0 ? 0 : 1;
    poolGeos.push(footprint(pondWaterPlans[idx], 0.081, 0.003));
    copingGeos.push(footprintWithHoles(pondOuterPlans[idx], [pondWaterPlans[idx]], 0.079, 0.016));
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

  // 南北拱腿入口（今为出口）：每腿一个下沉入口小院，南北两翼花岗岩坡道汇入门前平台；
  // 坡道两侧（x 向内/外）各一组阶梯坐墙，自斜墙伸出、向坡顶逐级变长；8 道棕色金属栏杆（每翼两侧各 1 道）。
  for (const sign of [-1, 1]) {
    const cutMidX = (sign * (LEG_CUT_X_IN + LEG_CUT_X_OUT)) / 2;
    // 门前低平台（入口小院底部）
    legRampGeos.push(box(LEG_CUT_X_OUT - LEG_CUT_X_IN, LEG_APRON_Y, 2 * LEG_APRON_Z, cutMidX, LEG_APRON_Y / 2, 0));
    // 南北两翼坡道：高口 |z|=0.62 接广场 y=0.10，低口 |z|=0.26 汇入平台 y=0.02。
    const rampX = (sign * (LEG_RAMP_X0 + LEG_RAMP_X1)) / 2;
    const rampW = LEG_RAMP_X1 - LEG_RAMP_X0;
    legRampGeos.push(taperedSlab(LEG_APRON_Z, LEG_CUT_Z, rampX, rampX, LEG_APRON_Y, STAIR_TOP, rampW, 0.02));
    legRampGeos.push(taperedSlab(-LEG_CUT_Z, -LEG_APRON_Z, rampX, rampX, STAIR_TOP, LEG_APRON_Y, rampW, 0.02));
    // 两侧阶梯坐墙：每翼 6 级，顶步最长；阶梯盒体从地面 y=0 到各自踏面，不悬空。
    const stepDepthTotal = LEG_CUT_Z - LEG_APRON_Z;
    const stepWeightSum = (LEG_STEP_ROWS * (LEG_STEP_ROWS + 1)) / 2;
    const sideStrips: Array<[number, number]> = [
      [sign * LEG_CUT_X_IN, sign * LEG_RAMP_X0],
      [sign * LEG_RAMP_X1, sign * LEG_CUT_X_OUT],
    ];
    for (const [xa, xb] of sideStrips) {
      const xc = (xa + xb) / 2;
      const xw = Math.abs(xb - xa);
      let cursor = LEG_CUT_Z;
      for (let k = 0; k < LEG_STEP_ROWS; k += 1) {
        const len = (stepDepthTotal * (LEG_STEP_ROWS - k)) / stepWeightSum;
        const top = STAIR_TOP - (k * (STAIR_TOP - LEG_APRON_Y)) / LEG_STEP_ROWS;
        legSeatGeos.push(box(xw, top, len, xc, top / 2, cursor - len / 2));
        legSeatGeos.push(box(xw, top, len, xc, top / 2, -cursor + len / 2));
        cursor -= len;
      }
    }
    // 斜墙（坡道两侧，随坡降下）：台阶从斜墙外侧伸出。
    for (const edgeX of [sign * LEG_RAMP_X0, sign * LEG_RAMP_X1]) {
      legWallGeos.push(taperedSlab(LEG_APRON_Z, LEG_CUT_Z, edgeX, edgeX, LEG_APRON_Y + 0.035, STAIR_TOP + 0.035, 0.03, 0.05));
      legWallGeos.push(taperedSlab(-LEG_CUT_Z, -LEG_APRON_Z, edgeX, edgeX, STAIR_TOP + 0.035, LEG_APRON_Y + 0.035, 0.03, 0.05));
    }
    // 深色门洞（位置不变）与门内 8 个胶囊舱头
    legPortalGeos.push(box(0.02, 0.084, 0.52, sign * 3.196, 0.062, 0));
    const capsuleHeadRadius = (GATEWAY_ARCH_FACTS.tramCapsuleDiameterM * UNIT) / 2;
    for (let k = 0; k < GATEWAY_ARCH_FACTS.tramCapsulesPerTram; k += 1) {
      const z = (k - 3.5) * 0.062;
      capsuleGeos.push(
        new THREE.SphereGeometry(capsuleHeadRadius, 10, 7)
          .scale(0.55, 1, 1)
          .translate(sign * 3.180, 0.062, z),
      );
    }
    // 8 道棕色金属栏杆：每腿 4 道 = 南北两翼 × 坡道与两侧阶梯交界各 1 道；每道 3 根立柱。
    // 两侧阶梯坐墙带位于 |x|=2.30–2.62 / 3.08–3.26 u，栏杆贴在交界 x=sign·2.62 / sign·3.08 u，与台阶相接。
    for (const sz of [-1, 1]) {
      const zTop = sz * LEG_CUT_Z;
      const zBot = sz * LEG_APRON_Z;
      const railSegs = 8;
      for (const edgeX of [sign * LEG_RAMP_X0, sign * LEG_RAMP_X1]) {
        for (let k = 0; k < railSegs; k += 1) {
          const za = zBot + ((zTop - zBot) * k) / railSegs;
          const zb = zBot + ((zTop - zBot) * (k + 1)) / railSegs;
          const ya = LEG_APRON_Y + ((STAIR_TOP - LEG_APRON_Y) * (Math.abs(za) - LEG_APRON_Z)) / (LEG_CUT_Z - LEG_APRON_Z) + 0.045;
          const yb = LEG_APRON_Y + ((STAIR_TOP - LEG_APRON_Y) * (Math.abs(zb) - LEG_APRON_Z)) / (LEG_CUT_Z - LEG_APRON_Z) + 0.045;
          legRailGeos.push(bar([edgeX, ya, za], [edgeX, yb, zb], 0.006, 0.006));
        }
        for (const frac of [0.06, 0.5, 0.94]) {
          const z = zBot + (zTop - zBot) * frac;
          const surf = LEG_APRON_Y + ((STAIR_TOP - LEG_APRON_Y) * (Math.abs(z) - LEG_APRON_Z)) / (LEG_CUT_Z - LEG_APRON_Z);
          legRailGeos.push(box(0.006, 0.045, 0.006, edgeX, surf + 0.0225, z));
        }
      }
    }
  }

  add('c01-riverfront-park-terrace', parkGeos, lawnEarth, 'foundation', [0, -0.42, 0]);
  const promenade = add('c01-exposed-aggregate-promenade', plazaGeos, exposedAggregateConcrete, 'foundation', [0, -0.32, 0.18]);
  if (promenade) {
    promenade.userData = {
      paving: 'beige-brown exposed aggregate concrete',
      northSouthPavingLengthM: (PAVING_X_HALF * 2) / UNIT,
      archFootPavingDepthM: 250 * FT_TO_M,
      typicalWalkWidthM: 18 * FT_TO_M,
      directionNote: 'walks run north-south (x); width measured east-west (z)',
      jointMaterial: 'redwood spacers',
      source: 'NPS Cultural Landscape Report 2010 p.129',
    };
  }
  const joints = add('c01-redwood-paving-joints', curbGeos, redwoodSpacer, 'foundation', [0, -0.28, 0.15]);
  if (joints) {
    joints.userData = {
      jointMaterial: 'redwood spacers',
      source: 'NPS Cultural Landscape Report 2010 p.129',
      whiteCaulkReplacement: 'not located (no positions/counts in source)',
    };
  }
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

  const stairs = add('c01-east-grand-staircase', stairGeos, exposedAggregateConcrete, 'foundation', [0, -0.32, 0.3]);
  if (stairs) {
    stairs.userData = {
      stepCount: STAIR_COUNT,
      source: 'NPS Rise to the West; NPS Cultural Landscape Report 2010 p.166',
      treadM: 1.25 * FT_TO_M,
      riserM: STAIR_RISE / UNIT,
      plan: 'tapers from 500 ft (top) to 291 ft (bottom)',
      topWidthM: STAIR_W_TOP / UNIT,
      bottomWidthM: STAIR_W_BOTTOM / UNIT,
      landingCount: STAIR_LANDINGS_AFTER.length,
      riseCompressed: true,
    };
  }
  const stairLandings = add('c01-east-grand-staircase-landings', stairLandingGeos, exposedAggregateConcrete, 'foundation', [0, -0.3, 0.3]);
  if (stairLandings) {
    stairLandings.userData = {
      landingCount: STAIR_LANDINGS_AFTER.length,
      afterSteps: STAIR_LANDINGS_AFTER,
      depthM: STAIR_LANDING_DEPTH / UNIT,
      source: 'NPS Cultural Landscape Report 2010 p.166 (1974 redesign)',
    };
  }
  const stairRails = add('c01-grand-staircase-handrails', stairRailGeos, darkTrim, 'foundation', [0, -0.3, 0.3]);
  if (stairRails) stairRails.userData = { railCount: 2, postsPerRail: 5 };
  const stairRamps = add('c01-east-grand-staircase-ramps', stairRampGeos, exposedAggregateConcrete, 'foundation', [0, -0.3, 0.3]);
  if (stairRamps) stairRamps.userData = { rampCount: 2, followsStairTaper: true };
  const stairCheeks = add('c01-east-grand-staircase-cheek-walls', stairCheekGeos, concreteWall, 'foundation', [0, -0.3, 0.3]);
  if (stairCheeks) stairCheeks.userData = { wallCount: 2, followsStairTaper: true };

  const courtFloorMesh = add('c01-west-entry-sunken-court-floor', westCourtFloorGeos, courtFloor, 'foundation', [0, -0.3, -0.25]);
  if (courtFloorMesh) courtFloorMesh.userData = { sunkenCourt: true, plan: 'semicircular', radiusM: WEST_COURT_R / UNIT };
  const courtSteps = add('c01-west-entry-sunken-court-steps', westCourtStepGeos, granitePaving, 'foundation', [0, -0.3, -0.25]);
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

  const legRamps = add('c01-leg-entrance-ramps', legRampGeos, entranceGranite, 'foundation', [0, -0.28, 0]);
  if (legRamps) {
    legRamps.userData = {
      entranceCount: 2,
      rampsPerEntrance: 2,
      apronCount: 2,
      material: 'grey granite pavers (north ramp replaced 2005; south ramp 2007; A05 p.130; LOD color)',
      scheme: 'wrap-around inboard ramp wings with central apron (schematic; dimensions unconfirmed)',
    };
  }
  const legSeats = add('c01-leg-entrance-seatwall-steps', legSeatGeos, concreteWall, 'foundation', [0, -0.28, 0]);
  if (legSeats) {
    legSeats.userData = {
      entranceCount: 2,
      runsPerEntrance: 4,
      stepsPerRun: LEG_STEP_ROWS,
      monotonicGrowthToTop: true,
    };
  }
  const legRails = add('c01-leg-entrance-handrails', legRailGeos, brownMetalRail, 'foundation', [0, -0.28, 0]);
  if (legRails) {
    legRails.userData = {
      entranceCount: 2,
      railCount: 8,
      railsPerEntrance: 4,
      railsPerWing: 2,
      positions: 'both sides of each ramp at the step boundary: |x|=2.62 / 3.08 u',
      material: 'brown metal',
    };
  }
  const legPortals = add('c01-leg-entrance-portals', legPortalGeos, obsGlass, 'foundation', [0, -0.26, 0], 'glazing');
  if (legPortals) legPortals.userData = { portalCount: 2 };
  const legWalls = add('c01-leg-entrance-retaining-walls', legWallGeos, concreteWall, 'foundation', [0, -0.28, 0]);
  if (legWalls) legWalls.userData = { entranceCount: 2, wallRuns: 8, kind: 'slanted concrete cheeks' };

  const capsules = add('c09-tram-capsule-berths', capsuleGeos, capsuleIvory, 'foundation', [0, -0.2, 0]);
  if (capsules) {
    capsules.userData = {
      tramCount: GATEWAY_ARCH_FACTS.tramCount,
      capsulesPerTram: GATEWAY_ARCH_FACTS.tramCapsulesPerTram,
      capsuleDiameterM: GATEWAY_ARCH_FACTS.tramCapsuleDiameterM,
      capsuleHeadDiameterM: GATEWAY_ARCH_FACTS.tramCapsuleDiameterM,
      arrangement: '8 capsule heads shown in a row behind each leg portal (schematic)',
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
      // 观景窗 0.69 m × 0.18 m（7 in × 27 in），长边沿拱的切线；原为 3/4 in 平板玻璃，
      // NPS FAQ 记 2012/2013 年已更换为 3/4 in Lexan 聚碳酸酯（仍按透光玻璃表现）。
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
      glazing: 'Lexan polycarbonate (replaced 2012/2013)',
      glazingOriginal: '3/4 in plate glass',
      glazingThicknessM: 0.75 * 0.0254,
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
