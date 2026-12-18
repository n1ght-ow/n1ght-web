import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, lathe, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 30. YINGXIAN WOODEN PAGODA · SAKYAMUNI PAGODA OF FOGONG TEMPLE (应县木塔 / 佛宫寺释迦塔)
 * Built 1056 AD (Liao Dynasty). Authoritative Chinese Heritage & 2020 deformation survey data:
 * - Total height: 67.31 m (stone/brick 2-tier base ~4.4 m + timber tower 51.1 m + iron spire ~11.8 m)
 * - Ground octagonal diameter: 30.27 m (outermost veranda column ring, 副阶周匝)
 * - 5 visible exterior stories (五层明层) with 6 eaves (ground double-eave gallery) + 4 concealed
 *   structural mezzanine stories (四层暗层), monumental multi-tier Liao DouGong with slanted Xia-ang (下昂),
 *   projecting radial rafters, checkered Pingzuo wooden balustrades (勾片栏杆), cardinal lattice doors
 *   (隔扇门) & ordinal straight-mullion windows (直棂窗), historic plaques (释迦塔), tile ribs & ridge beasts,
 *   and 7-ring iron Tasha spire with 8 corner tension chains.
 * - Historically documented slight northeast tilt starting at the 2nd story. 2020 monitoring: the worst
 *   leaning member is the north flat column of the 2nd-storey southwest outer ring, whose head shifted
 *   576.4 mm northeast over a 2.805 m column; the overall trend is southwest → northeast.
 * - 山西省文物局 official record: 2-tier plinth (square below, octagonal above) with corner stones and
 *   carved stone lions, thick walls on six ground-storey faces, plank doors only on the south and north
 *   faces, lattice doors in three bays on the four upper stories, plain 华版 balustrades with 斗子蜀柱,
 *   south facade plaques (释迦塔 3F, 天下奇观 4F, 峻极神工 5F among 9 on the south side).
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Total height = 6.731 world units.
 */
const UNIT = 0.1;
const TOTAL_H = 67.31 * UNIT; // 6.731
const BASE_DIA = 30.27 * UNIT; // 3.027
const APOTHEM_K = Math.cos(Math.PI / 8); // octagon inradius / circumradius

type Batch = THREE.BufferGeometry[];

function octPlanAt(radius: number, cx: number, cz: number, rotation = Math.PI / 8): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rotation + (i / 8) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]);
  }
  return pts;
}

function evalPagodaRoofPt(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  cx: number,
  cz: number,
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
  const cornerFactor = Math.pow(edgeDist, 2.6) * Math.pow(1 - v, 2.2);
  const flare = 1 + 0.042 * cornerFactor;
  const x = cx + THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * r * flare;
  const z = cz + THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * r * flare;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.32) -
    sag * Math.sin(v * Math.PI) * (1 - 0.25 * v) +
    cornerLift * cornerFactor;
  return [x, y, z];
}

function octagonalPagodaEave(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  cx: number,
  cz: number,
  sag: number,
  cornerLift: number,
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
        const v = iv / vSteps;
        positions.push(...evalPagodaRoofPt(bottomR, topR, y0, y1, cx, cz, sag, cornerLift, side, u, v));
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

/** A tapered column whose axis runs from `bottom` to `top` (used for the documented leaning member). */
function leaningColumn(
  bottom: THREE.Vector3,
  top: THREE.Vector3,
  radiusBottom: number,
  radiusTop: number,
  sides = 8,
) {
  const height = bottom.distanceTo(top);
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides);
  geo.translate(0, height / 2, 0);
  const dir = top.clone().sub(bottom).normalize();
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
  geo.translate(bottom.x, bottom.y, bottom.z);
  return geo;
}

export function buildYingxianWoodenPagoda(ctx: ArchitectureBuilderContext) {
  const stonePlinth = stone(ctx, 0x8b8377, 0.86, 0.02, 'sandstone');
  const agedBrick = stone(ctx, 0x6e675e, 0.90, 0.02, 'masonry');
  const agedTimber = stone(ctx, 0x6f3526, 0.70, 0.04, 'timber');
  const darkWood = stone(ctx, 0x3f2419, 0.76, 0.03, 'timber');
  const plasterWall = stone(ctx, 0xbfae98, 0.84, 0.02, 'plaster');
  const greyTile = stone(ctx, 0x54595e, 0.64, 0.08, 'masonry');
  greyTile.side = THREE.DoubleSide;
  const ridgeStone = stone(ctx, 0x6d6d68, 0.72, 0.06, 'sandstone');
  const ironSpire = stone(ctx, 0x3b3d40, 0.40, 0.80, 'wroughtIron');
  const plaqueGold = stone(ctx, 0xd8ad4c, 0.28, 0.72, 'gildedMetal');
  const lanternGlow = stone(ctx, 0x483828, 0.30, 0.10, 'architecturalGlass');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `yingxian-wooden-pagoda:${name}`;
    return mesh;
  };

  // Documented subtle historical northeast tilt from 2nd story upward
  const driftAt = (storyIdx: number): [number, number] => {
    if (storyIdx <= 0) return [0, 0];
    const t = Math.min(1, storyIdx / 4);
    return [0.052 * Math.pow(t, 1.1), -0.036 * Math.pow(t, 1.1)];
  };

  // ── 1. Two-Tier Stone & Brick Plinth (台基, 4.4 m) ──
  // Wang Nan's measured drawings: lower square terrace 40.65 m on the mean side, upper octagonal
  // terrace 35.47 m across corners (both converted at 10 m = 1 unit below).
  const plinthGeos: Batch = [];
  const stairGeos: Batch = [];
  const cornerStoneGeos: Batch = [];
  const SQUARE_SIDE = 4.065;
  const squareHalf = SQUARE_SIDE / 2;
  const UPPER_R = 1.7735;
  plinthGeos.push(
    box(SQUARE_SIDE, 0.05, SQUARE_SIDE, 0, 0.025, 0),
    box(SQUARE_SIDE - 0.10, 0.13, SQUARE_SIDE - 0.10, 0, 0.115, 0),
    box(SQUARE_SIDE - 0.04, 0.045, SQUARE_SIDE - 0.04, 0, 0.20, 0),
  );
  // Upper octagonal Sumeru podium (2.2 m) with recessed waist & projecting coping
  plinthGeos.push(
    footprint(octPlanAt(UPPER_R, 0, 0), 0.22, 0.055),
    footprint(octPlanAt(UPPER_R - 0.06, 0, 0), 0.275, 0.11),
    footprint(octPlanAt(UPPER_R - 0.015, 0, 0), 0.385, 0.055),
  );

  // 月台与踏道（梁思成《山西应县佛宫寺辽释迦木塔》实测）：
  // · 上层八角阶基：东、西、南三面出月台（北面“月台踏道均缺”），南面月台最大；
  // · 下层方形阶基：四面皆出长方形月台（北面平而空），但踏道只在南面两侧引达下层；
  // · 上层月台两侧有踏道下达下层阶基；上层月台为 2025 年研究所述“东、西、南三面出月台”。
  // 月台出挑尺寸为示意，总外廓仍控制在 0.5 倍标定上限内（最远 2.6325 u ≈ 26.3 m）。
  const lowerMoonDepth = [0.30, 0.24, 0.24, 0.24]; // 南、东、北、西
  const lowerMoonWidth = [1.50, 1.00, 1.00, 1.00];
  const upperMoonDepth = [0.22, 0.18, 0, 0.18]; // 北面无上层月台
  const upperMoonWidth = [1.15, 0.85, 0, 0.85];
  const groundFlightWidth = 0.95;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const put = (g: THREE.BufferGeometry) => g.rotateY(a);
    const ld = lowerMoonDepth[k];
    const lw = lowerMoonWidth[k];
    // 下层台基的四面长方形月台（顶面 y ≈ 0.225）
    stairGeos.push(
      put(box(lw, 0.22, ld, 0, 0.11, squareHalf + ld / 2)),
      put(box(lw + 0.04, 0.02, ld + 0.01, 0, 0.225, squareHalf + ld / 2)),
    );
    const ud = upperMoonDepth[k];
    if (ud > 0) {
      const uw = upperMoonWidth[k];
      // 上层月台（只有南、东、西三面）
      stairGeos.push(
        put(box(uw, 0.22, ud, 0, 0.33, squareHalf + ud / 2)),
        put(box(uw + 0.03, 0.02, ud + 0.01, 0, 0.451, squareHalf + ud / 2)),
      );
      // 月台两侧的小踏道：由上层台面（0.44）下到下层台面（0.22）
      for (const sx of [-1, 1]) {
        for (let s = 0; s < 3; s++) {
          const top = 0.44 - ((s + 1) * 0.22) / 3;
          stairGeos.push(
            put(
              box(
                0.06,
                top - 0.22,
                ud * 0.8,
                sx * (uw / 2 + (s + 0.5) * 0.06),
                (top + 0.22) / 2,
                squareHalf + ud / 2,
              ),
            ),
          );
        }
      }
    }
    if (k === 0) {
      // 只有南面的月台有由地面登上的踏道
      for (let s = 0; s < 5; s++) {
        const h = THREE.MathUtils.lerp(0.22, 0.044, s / 4);
        const z = squareHalf + ld + (s + 0.5) * 0.06;
        stairGeos.push(put(box(groundFlightWidth, h, 0.06, 0, h / 2, z)));
      }
      for (const sx of [-1, 1]) {
        const x = sx * (groundFlightWidth / 2 + 0.02);
        stairGeos.push(
          put(bar([x, 0.05, squareHalf + ld + 0.17], [x, 0.25, squareHalf + 0.04], 0.06, 0.10)),
          put(box(0.07, 0.13, 0.07, x, 0.065, squareHalf + ld + 0.19)),
        );
      }
    }
  }

  // 转角角石与辽代石狮（山西省文物局：台基转角处安角石并凸雕辽代石狮）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (squareHalf - 0.07);
      const cz = sz * (squareHalf - 0.07);
      cornerStoneGeos.push(
        box(0.17, 0.11, 0.17, cx, 0.262, cz),
        box(0.12, 0.045, 0.12, cx, 0.335, cz),
        // stylised crouching stone lion: haunch, chest and head
        box(0.075, 0.085, 0.085, cx, 0.40, cz),
        sphere(0.048, cx + sx * 0.012, 0.47, cz + sz * 0.012, 8, 6),
        box(0.03, 0.045, 0.03, cx + sx * 0.03, 0.445, cz + sz * 0.03),
      );
    }
  }

  const plinthMesh = add('c01-two-tier-stone-plinth', plinthGeos, stonePlinth, 'foundation', [0, -0.55, 0]);
  if (plinthMesh) {
    plinthMesh.userData.plinth = {
      lowerPlan: 'square',
      lowerPlanSides: 4,
      upperPlan: 'octagon',
      upperPlanSides: 8,
      lowerSquareSideM: 40.65,
      upperOctagonWidthM: 35.47,
      heightM: 4.4,
      tierCount: 2,
    };
  }
  const stairMesh = add('c02-two-tier-moon-platforms-and-stairs', stairGeos, agedBrick, 'foundation', [0, -0.35, 0.35]);
  if (stairMesh) {
    stairMesh.userData.approaches = {
      lowerMoonPlatformCount: 4,
      upperMoonPlatformCount: 3,
      upperMoonPlatformSides: ['south', 'east', 'west'],
      northUpperMoonPlatformMissing: true,
      groundFlightCount: 1,
      groundFlightSide: 'south',
      groundFlightSteps: 5,
      upperFlankingStairFlightCount: 6,
      upperFlankingStepsPerFlight: 3,
      source: '梁思成《山西应县佛宫寺辽释迦木塔》：上层东、西、南三面出月台，北面缺；下层四面出长方形月台，踏道只在南面',
    };
  }
  const cornerLionMesh = add('c11-plinth-corner-stones-and-lions', cornerStoneGeos, stonePlinth, 'foundation', [0, -0.45, 0]);
  if (cornerLionMesh) {
    cornerLionMesh.userData.cornerLions = {
      cornerStoneCount: 4,
      stoneLionCount: 4,
      cornersAzimuthDeg: [45, 135, 225, 315],
      source: '山西省文物局：台基转角处安角石并凸雕辽代石狮',
    };
  }

  // ── 2. Five Visible Timber Stories + 6 Eaves + 4 Concealed Mezzanine Tiers ──
  const wallGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const dougongGeos: Batch = [];
  const rafterGeos: Batch = [];
  const balconyGeos: Batch = [];
  const roofGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const groundDoorGeos: Batch = [];
  const groundDoorIronGeos: Batch = [];
  const plaqueGeos: Batch = [];

  const yStart = 0.44;
  const storyDefs = [
    // ground storey: outer 副阶 veranda ring diameter = 30.27 m, widest eave = lower veranda eave.
    { y0: yStart, visH: 0.72, wallR: 1.24, colR: BASE_DIA / 2, eaveR: 1.70, mezH: 0.34, hasSubEave: true },
    { y0: yStart + 1.18, visH: 0.62, wallR: 1.14, colR: 1.26, eaveR: 1.66, mezH: 0.28, hasSubEave: false },
    { y0: yStart + 2.18, visH: 0.56, wallR: 1.03, colR: 1.14, eaveR: 1.52, mezH: 0.26, hasSubEave: false },
    { y0: yStart + 3.10, visH: 0.52, wallR: 0.93, colR: 1.03, eaveR: 1.38, mezH: 0.24, hasSubEave: false },
    { y0: yStart + 3.96, visH: 0.48, wallR: 0.84, colR: 0.93, eaveR: 1.26, mezH: 0.0, hasSubEave: false },
  ];
  // Documented 2020 monitoring values (metres): the worst leaning column of the second storey.
  const WORST_LEAN = { heightM: 2.805, headOffsetM: 0.5764 };
  const leanRatio = WORST_LEAN.headOffsetM / WORST_LEAN.heightM;
  const LEAN_STORY = 1;
  const LEAN_SIDE = 2; // southwest face (mid-angle 135° in x/z plan)
  const LEAN_FRACTION = 2 / 3; // flat column nearer the north end of the southwest face
  const leanFaceA0 = Math.PI / 8 + (LEAN_SIDE / 8) * Math.PI * 2;
  const leanFaceA1 = leanFaceA0 + Math.PI / 4;
  const leanX = THREE.MathUtils.lerp(Math.cos(leanFaceA0), Math.cos(leanFaceA1), LEAN_FRACTION) * storyDefs[LEAN_STORY].colR;
  const leanZ = THREE.MathUtils.lerp(Math.sin(leanFaceA0), Math.sin(leanFaceA1), LEAN_FRACTION) * storyDefs[LEAN_STORY].colR;
  const [leanDx, leanDz] = driftAt(LEAN_STORY);
  const leanStoryDef = storyDefs[LEAN_STORY];
  const leanBase = new THREE.Vector3(leanX + leanDx, leanStoryDef.y0, leanZ + leanDz);
  const leanTop = new THREE.Vector3(
    leanBase.x + (Math.SQRT1_2 * leanRatio * leanStoryDef.visH),
    leanStoryDef.y0 + leanStoryDef.visH,
    leanBase.z - (Math.SQRT1_2 * leanRatio * leanStoryDef.visH),
  );

  const rot = Math.PI / 8;

  const eaveRecords: Array<{
    tier: number;
    kind: string;
    bottomRadius: number;
    topRadius: number;
    y0: number;
    y1: number;
  }> = [];
  let roofRibTotal = 0;

  const addEaveDetail = (
    botR: number,
    topR: number,
    y0: number,
    y1: number,
    dx: number,
    dz: number,
    sag: number,
    lift: number,
    rafterInR: number,
    rafterY: number,
  ) => {
    for (let side = 0; side < 8; side++) {
      const a0 = rot + (side / 8) * Math.PI * 2;
      const a1 = rot + ((side + 1) / 8) * Math.PI * 2;
      // Curved clay tile ribs (瓦垄), Wadang eave tile ends (瓦当), and radial rafters (檐椽)
      const ribs = 18;
      const roofPoint = (u: number, v: number, offset: number) => {
        const [x, y, z] = evalPagodaRoofPt(botR, topR, y0, y1, dx, dz, sag, lift, side, u, v);
        return new THREE.Vector3(x, y + offset, z);
      };
      for (let k = 1; k < ribs; k++) {
        const u = k / ribs;
        const p0 = evalPagodaRoofPt(botR, topR, y0, y1, dx, dz, sag, lift, side, u, 0.0);
        const course = Array.from({ length: 9 }, (_, i) => roofPoint(u, i * 0.12, 0.005));
        // 12 x 4 radial tube keeps the denser tile courses affordable in triangles.
        tileRibGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(course), 12, 0.0075, 4));
        roofRibTotal++;
        ridgeGeos.push(box(0.018, 0.017, 0.018, p0[0], p0[1] + 0.005, p0[2]));

        const rxIn = dx + THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * rafterInR;
        const rzIn = dz + THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * rafterInR;
        rafterGeos.push(bar([rxIn, rafterY, rzIn], [p0[0] * 0.96 + dx * 0.04, p0[1] - 0.016, p0[2] * 0.96 + dz * 0.04], 0.014, 0.016));
      }
      const hip = Array.from({ length: 13 }, (_, i) => roofPoint(0, i / 12, 0.012));
      ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 24, 0.019, 7));
      // Corner beasts seat directly on the hip cap.
      for (let b = 0; b < 3; b++) {
        const p = roofPoint(0, 0.045 + b * 0.07, 0.032);
        ridgeGeos.push(box(0.020, 0.030, 0.020, p.x, p.y, p.z));
      }
    }
  };

  const wallBands: Array<{ storey: number; y0: number; y1: number; wallRadius: number }> = [];
  const mezzanineBands: Array<{ afterStorey: number; y0: number; y1: number }> = [];
  const columnCounts: number[] = [];
  let upperFacadeBays = 0;
  let upperCardinalLeafTotal = 0;
  let upperDiagonalLeafTotal = 0;
  const groundDoorFaces: string[] = [];

  for (let si = 0; si < storyDefs.length; si++) {
    const st = storyDefs[si];
    const [dx, dz] = driftAt(si);
    const yTop = st.y0 + st.visH;
    wallBands.push({ storey: si + 1, y0: st.y0, y1: yTop, wallRadius: st.wallR });

    wallGeos.push(footprint(octPlanAt(st.wallR, dx, dz), st.y0, st.visH));

    const colPts = octPlanAt(st.colR, dx, dz);
    let storeyColumns = 0;
    for (let i = 0; i < 8; i++) {
      const [cx, cz] = colPts[i];
      const [nx, nz] = colPts[(i + 1) % 8];
      colGeos.push(cylinder(0.036, 0.032, st.visH, cx, st.y0, cz, 8));
      storeyColumns++;
      if (si === 0) colBaseGeos.push(cylinder(0.052, 0.045, 0.038, cx, st.y0, cz, 8));

      for (const frac of [1 / 3, 2 / 3]) {
        // The worst leaning column is added separately below, so skip its vertical stand-in here.
        if (si === LEAN_STORY && i === LEAN_SIDE && Math.abs(frac - LEAN_FRACTION) < 1e-6) continue;
        const ix = THREE.MathUtils.lerp(cx, nx, frac);
        const iz = THREE.MathUtils.lerp(cz, nz, frac);
        colGeos.push(cylinder(0.030, 0.028, st.visH, ix, st.y0, iz, 8));
        storeyColumns++;
        if (si === 0) colBaseGeos.push(cylinder(0.044, 0.038, 0.032, ix, st.y0, iz, 8));
      }

      // ── Facade openings ────────────────────────────────────────────────────────────────
      // 山西省文物局: 每层塔身每边面宽三间，当心辟门。第1层仅南北面装板门，其余六面为厚墙；
      // 2–5 层每间设格子门，四个正面四扇，四个斜面两扇并在两扇之间立心柱。
      const faceAngle = Math.PI / 4 + (i * Math.PI) / 4;
      const fnx = Math.cos(faceAngle);
      const fnz = Math.sin(faceAngle);
      const ftx = fnz;
      const ftz = -fnx;
      const frot = Math.atan2(fnx, fnz);
      const apothem = st.wallR * APOTHEM_K;
      const faceW = 2 * st.wallR * Math.sin(Math.PI / 8);
      const fcx = dx + fnx * apothem;
      const fcz = dz + fnz * apothem;
      const put = (w: number, h: number, d: number, u: number, y: number, out: number) =>
        new THREE.BoxGeometry(w, h, d)
          .rotateY(frot)
          .translate(fcx + ftx * u + fnx * out, y, fcz + ftz * u + fnz * out);

      const bayW = faceW / 3;
      const panelW = bayW - 0.045;
      const panelH = st.visH * 0.62;
      const panelBase = st.y0 + st.visH * 0.14;
      const panelMid = panelBase + panelH / 2;
      const isCardinal = i % 2 === 1; // i=1 is the south face (mid-angle 90°), i=5 the north face.

      if (si === 0) {
        // Ground storey: plank doors only on the south (i=1) and north (i=5) faces.
        if (i === 1 || i === 5) {
          groundDoorFaces.push(i === 1 ? 'south' : 'north');
          windowGeos.push(put(panelW, panelH, 0.016, 0, panelMid, 0.010));
          groundDoorGeos.push(put(panelW, panelH, 0.026, 0, panelMid, 0.022));
          // vertical battens of the board door (板门), kept in a dark timber tone
          for (let b = 1; b <= 3; b++) {
            const bu = -panelW / 2 + (b / 4) * panelW;
            groundDoorIronGeos.push(put(0.012, panelH, 0.012, bu, panelMid, 0.037));
          }
          groundDoorIronGeos.push(
            put(panelW, 0.016, 0.014, 0, panelBase + panelH * 0.72, 0.036),
            put(panelW + 0.05, 0.022, 0.06, 0, panelBase + panelH + 0.006, 0.024),
          );
        }
      } else {
      // Upper storeys: three bays of lattice doors on every face.
      const bayOffsets = [-faceW / 3, 0, faceW / 3];
      for (let b = 0; b < 3; b++) {
        const u = bayOffsets[b];
        const isCentreBay = b === 1;
        upperFacadeBays++;
        windowGeos.push(put(panelW, panelH, 0.016, u, panelMid, 0.010));
        latticeGeos.push(
          // outer frame
          put(0.014, panelH, 0.030, u - panelW / 2, panelMid, 0.024),
          put(0.014, panelH, 0.030, u + panelW / 2, panelMid, 0.024),
          put(panelW + 0.014, 0.018, 0.032, u, panelBase + panelH, 0.024),
          put(panelW + 0.014, 0.020, 0.032, u, panelBase, 0.024),
          // plain timber skirt board (裙板) below the lattice
          put(panelW - 0.012, panelH * 0.30, 0.024, u, panelBase + panelH * 0.15, 0.027),
          // horizontal rails of the lattice
          put(panelW, 0.010, 0.028, u, panelBase + panelH * 0.52, 0.024),
          put(panelW, 0.010, 0.028, u, panelBase + panelH * 0.78, 0.024),
        );
        let mullions: number;
        let mullionWidth = 0.010;
        if (isCentreBay) {
          // four leaf doors on the four cardinal faces, two leaves + 心柱 on the four diagonal faces
          mullions = isCardinal ? 3 : 1;
          if (!isCardinal) mullionWidth = 0.022;
          if (isCardinal) upperCardinalLeafTotal += 4;
          else upperDiagonalLeafTotal += 2;
        } else {
          mullions = 4; // straight-mullion side windows (直棂窗)
        }
        for (let m = 1; m <= mullions; m++) {
          const mu = u - panelW / 2 + (m / (mullions + 1)) * panelW;
          latticeGeos.push(put(mullionWidth, panelH, mullions === 1 && isCentreBay ? 0.040 : 0.028, mu, panelMid, 0.026));
        }
      }
      }

      // Monumental Liao-dynasty multi-tier DouGong bracket clusters (柱头铺作 & 补间铺作 with slanted 下昂 beaks)
      dougongGeos.push(
        bar([cx, yTop - 0.055, cz], [nx, yTop - 0.055, nz], 0.068, 0.075),
        bar([cx, yTop + 0.005, cz], [nx, yTop + 0.005, nz], 0.056, 0.032),
      );
      for (let b = 0; b < 6; b++) {
        const f = (b + 0.5) / 6;
        const bx0 = THREE.MathUtils.lerp(nx, cx, f);
        const bz0 = THREE.MathUtils.lerp(nz, cz, f);
        const dirX = (bx0 - dx) / st.colR;
        const dirZ = (bz0 - dz) / st.colR;
        // 3 stepped projecting tiers + downward-slanted Xia-ang (下昂) cantilever beam!
        dougongGeos.push(
          box(0.038, 0.034, 0.055, bx0 + dirX * 0.035, yTop - 0.020, bz0 + dirZ * 0.035),
          box(0.054, 0.034, 0.078, bx0 + dirX * 0.075, yTop + 0.012, bz0 + dirZ * 0.075),
          box(0.072, 0.030, 0.100, bx0 + dirX * 0.115, yTop + 0.040, bz0 + dirZ * 0.115),
          bar(
            [bx0 + dirX * 0.01, yTop + 0.045, bz0 + dirZ * 0.01],
            [bx0 + dirX * 0.155, yTop - 0.015, bz0 + dirZ * 0.155],
            0.018,
            0.022,
          ),
        );
      }

      // Authentic Song/Liao Pingzuo balustrade: 斗子蜀柱 + 素面华版 (梁思成：应县木塔平坐勾栏用斗子蜀柱，华版无华)
      if (si >= 1) {
        const bPts = octPlanAt(st.colR + 0.13, dx, dz);
        const bp0 = bPts[i];
        const bp1 = bPts[(i + 1) % 8];
        balconyGeos.push(
          bar([bp0[0], st.y0 + 0.178, bp0[1]], [bp1[0], st.y0 + 0.178, bp1[1]], 0.022, 0.022), // 寻杖
          bar([bp0[0], st.y0 + 0.108, bp0[1]], [bp1[0], st.y0 + 0.108, bp1[1]], 0.014, 0.014), // 盆唇
          bar([bp0[0], st.y0 + 0.030, bp0[1]], [bp1[0], st.y0 + 0.030, bp1[1]], 0.024, 0.024), // 地栿
          bar([bp0[0], st.y0 + 0.066, bp0[1]], [bp1[0], st.y0 + 0.066, bp1[1]], 0.012, 0.072), // 素面华版
          box(0.036, 0.21, 0.036, bp0[0], st.y0 + 0.105, bp0[1]), // 望柱
        );
        for (let p = 1; p <= 3; p++) {
          const f = p / 4;
          const px = THREE.MathUtils.lerp(bp0[0], bp1[0], f);
          const pz = THREE.MathUtils.lerp(bp0[1], bp1[1], f);
          balconyGeos.push(
            box(0.016, 0.034, 0.016, px, st.y0 + 0.050, pz), // 蜀柱下段
            box(0.030, 0.014, 0.030, px, st.y0 + 0.074, pz), // 斗子
            box(0.014, 0.052, 0.014, px, st.y0 + 0.150, pz), // 蜀柱上段
          );
        }
        // Pingzuo cantilevered support DouGong brackets below deck
        for (let b = 0; b < 5; b++) {
          const f = (b + 0.5) / 5;
          const bx = THREE.MathUtils.lerp(bp0[0], bp1[0], f);
          const bz = THREE.MathUtils.lerp(bp0[1], bp1[1], f);
          dougongGeos.push(
            box(0.044, 0.056, 0.068, bx, st.y0 - 0.032, bz),
          );
        }
      }
    }
    columnCounts.push(storeyColumns + (si === LEAN_STORY ? 1 : 0));

    // Ground floor lower veranda skirt eave (副阶下檐 — makes 6 eaves total!)
    if (st.hasSubEave) {
      const subY0 = st.y0 + st.visH * 0.56;
      const subY1 = subY0 + 0.20;
      const subR = BASE_DIA * 0.5 + 0.24; // 1.7535 — the widest eave of the whole pagoda
      roofGeos.push(octagonalPagodaEave(subR, st.wallR + 0.08, subY0, subY1, dx, dz, 0.03, 0.06));
      addEaveDetail(subR, st.wallR + 0.08, subY0, subY1, dx, dz, 0.03, 0.06, st.colR, subY0 - 0.01);
      eaveRecords.push({ tier: eaveRecords.length + 1, kind: 'veranda-lower-eave', bottomRadius: subR, topRadius: st.wallR + 0.08, y0: subY0, y1: subY1 });
    }

    const eaveY0 = yTop + 0.05;
    if (si < 4) {
      const nextSt = storyDefs[si + 1];
      const eaveY1 = eaveY0 + 0.26;
      roofGeos.push(octagonalPagodaEave(st.eaveR, nextSt.wallR + 0.04, eaveY0, eaveY1, dx, dz, 0.042, 0.085));
      addEaveDetail(st.eaveR, nextSt.wallR + 0.04, eaveY0, eaveY1, dx, dz, 0.042, 0.085, st.colR, yTop + 0.03);
      eaveRecords.push({ tier: eaveRecords.length + 1, kind: `storey-${si + 1}-eave`, bottomRadius: st.eaveR, topRadius: nextSt.wallR + 0.04, y0: eaveY0, y1: eaveY1 });

      // Concealed structural mezzanine band (暗层)
      const [ndx, ndz] = driftAt(si + 1);
      const mezY0 = eaveY1 - 0.04;
      const mezH = Math.max(0.14, nextSt.y0 - mezY0);
      balconyGeos.push(footprint(octPlanAt(nextSt.colR + 0.02, (dx + ndx) * 0.5, (dz + ndz) * 0.5), mezY0, mezH));
      mezzanineBands.push({ afterStorey: si + 1, y0: mezY0, y1: mezY0 + mezH });
    } else {
      const apexY = 5.55;
      roofGeos.push(octagonalPagodaEave(st.eaveR, 0.09, eaveY0, apexY, dx, dz, 0.09, 0.11));
      addEaveDetail(st.eaveR, 0.09, eaveY0, apexY, dx, dz, 0.09, 0.11, st.colR, yTop + 0.03);
      eaveRecords.push({ tier: eaveRecords.length + 1, kind: 'top-apex-eave', bottomRadius: st.eaveR, topRadius: 0.09, y0: eaveY0, y1: apexY });
    }
  }

  // Documented leaning column: 二层明层西南侧外槽北平柱 —— 2020 年实测柱头向东北偏移 576.4 mm，柱高 2805 mm。
  const leaningGeos: Batch = [
    leaningColumn(leanBase, leanTop, 0.036, 0.032, 10),
    // small square plinth of the leaning column so the base reads clearly
    box(0.086, 0.03, 0.086, leanBase.x, leanStoryDef.y0 + 0.015, leanBase.z),
  ];

  // ── 3. Historic South-Facade Plaques (九块南面匾额) ──
  // 现代多份官方/文博资料及现场照片：释迦塔在南面三层外檐（竖匾），天下奇观四层，峻极神工五层；
  // 另有四层“金城”“雁塔”、二层外檐“天宫高耸”、二层平坐“正直”、一层外檐“天柱地轴”、
  // 副阶明间“万古观瞻”，合计南面九块。
  type PlaqueSpec = {
    slug: string;
    text: string;
    storey: number;
    band: string;
    vertical: boolean;
    width: number;
    height: number;
    xOffset?: number;
    y?: number;
    radius?: number;
    measured?: boolean;
  };
  const plaqueSpecs: PlaqueSpec[] = [
    { slug: 'shijia-ta', text: '释迦塔', storey: 3, band: 'outer-eave', vertical: true, width: 0.17, height: 0.265, measured: true },
    { slug: 'tianxia-qiguan', text: '天下奇观', storey: 4, band: 'outer-eave', vertical: false, width: 0.30, height: 0.11 },
    { slug: 'jincheng', text: '金城', storey: 4, band: 'outer-eave', vertical: true, width: 0.06, height: 0.14, xOffset: -0.215 },
    { slug: 'yanta', text: '雁塔', storey: 4, band: 'outer-eave', vertical: true, width: 0.06, height: 0.14, xOffset: 0.215 },
    { slug: 'junji-shengong', text: '峻极神工', storey: 5, band: 'outer-eave', vertical: false, width: 0.38, height: 0.125, measured: true },
    { slug: 'tiangong-gaosong', text: '天宫高耸', storey: 2, band: 'outer-eave', vertical: false, width: 0.29, height: 0.10 },
    { slug: 'zhengzhi', text: '正直', storey: 2, band: 'pingzuo-bracket', vertical: true, width: 0.09, height: 0.19, y: 1.60, radius: 1.30 },
    { slug: 'tianzhu-dizhou', text: '天柱地轴', storey: 1, band: 'outer-eave', vertical: false, width: 0.30, height: 0.11 },
    { slug: 'wangu-guanzhan', text: '万古观瞻', storey: 1, band: 'veranda-lower-eave', vertical: false, width: 0.32, height: 0.11, y: 0.79, radius: 1.575 },
  ];
  const plaqueRecords: Array<Record<string, unknown>> = [];
  for (const spec of plaqueSpecs) {
    const st = storyDefs[spec.storey - 1];
    const [dx, dz] = driftAt(spec.storey - 1);
    const frameRadius = spec.radius ?? st.wallR * APOTHEM_K + 0.035;
    const cy = spec.y ?? st.y0 + st.visH - spec.height / 2 - 0.012;
    const cx = dx + (spec.xOffset ?? 0);
    const cz = dz + frameRadius;
    const w = spec.width;
    const h = spec.height;
    const thisPlaque: Batch = [box(w, h, 0.022, cx, cy, cz)];
    const border = 0.012;
    thisPlaque.push(
      box(w + border * 2, border, 0.032, cx, cy + h / 2 + border / 2, cz),
      box(w + border * 2, border, 0.032, cx, cy - h / 2 - border / 2, cz),
      box(border, h + border * 2, 0.032, cx - w / 2 - border / 2, cy, cz),
      box(border, h + border * 2, 0.032, cx + w / 2 + border / 2, cy, cz),
    );
    if (spec.slug === 'shijia-ta') {
      // 匾首、两侧下垂的匾带与匾舌（实物：匾 2.65 × 1.70 m；两带长 3.10 m；匾舌 1.98 × 0.41 m）
      thisPlaque.push(
        box(0.238, 0.030, 0.034, cx, cy + h / 2 + 0.030, cz),
        box(0.198, 0.026, 0.034, cx, cy - h / 2 - 0.042, cz),
        box(0.030, 0.36, 0.032, cx - w / 2 - 0.035, cy - 0.03, cz),
        box(0.030, 0.36, 0.032, cx + w / 2 + 0.035, cy - 0.03, cz),
      );
    }
    plaqueGeos.push(...thisPlaque);
    const size = new THREE.Box3();
    for (const g of thisPlaque) {
      g.computeBoundingBox();
      if (g.boundingBox) size.union(g.boundingBox);
    }
    plaqueRecords.push({
      slug: spec.slug,
      text: spec.text,
      storey: spec.storey,
      band: spec.band,
      vertical: spec.vertical,
      measured: Boolean(spec.measured),
      center: [cx, cy, cz],
      size: size.getSize(new THREE.Vector3()).toArray(),
      ...(spec.measured ? { documentedWidthM: spec.slug === 'shijia-ta' ? 1.7 : 3.8, documentedHeightM: spec.slug === 'shijia-ta' ? 2.65 : 1.25 } : {}),
    });
  }

  // ── 4. Monumental Iron Spire / Tasha (铁刹, ~11.81 m from 5.55 to 6.731) ──
  const spireGeos: Batch = [];
  const chainGeos: Batch = [];
  const [topDx, topDz] = driftAt(4);
  const spireBaseY = 5.55;
  const spireH = TOTAL_H - spireBaseY; // 1.181
  const spireProfile: Plan[] = [
    [0.20, 0.0],
    [0.25, 0.08], // lotus seat (覆莲)
    [0.14, 0.15],
    [0.20, 0.23], // overturned bowl (覆钵)
    [0.08, 0.31],
    [0.065, 0.80], // central shaft
    [0.105, 0.88], // flame orb (宝珠)
    [0.035, 1.00],
    [0.010, spireH],
  ];
  spireGeos.push(lathe(spireProfile, topDx, spireBaseY, topDz, 18));
  spireGeos.push(sphere(0.068, topDx, spireBaseY + 0.88, topDz, 12, 10));
  // 7 crisp stacked Xianglun iron discs (相轮) along the Tasha shaft + 8 lotus base petals
  for (let rIdx = 0; rIdx < 7; rIdx++) {
    const ry = spireBaseY + 0.34 + rIdx * 0.064;
    const rad = THREE.MathUtils.lerp(0.145, 0.095, rIdx / 6);
    spireGeos.push(cylinder(rad, rad * 0.92, 0.024, topDx, ry, topDz, 16));
  }
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    spireGeos.push(sphere(0.036, topDx + Math.cos(a) * 0.21, spireBaseY + 0.07, topDz + Math.sin(a) * 0.21, 6, 5));
  }
  // 宝盖 / 仰月 / 圆光：塔刹上部的鎏铁构件（官方记录：宝盖、仰月、圆光、宝珠）
  spireGeos.push(
    cylinder(0.132, 0.112, 0.024, topDx, spireBaseY + 0.748, topDz, 16), // 宝盖 canopy
    cylinder(0.052, 0.072, 0.026, topDx, spireBaseY + 0.812, topDz, 12), // 仰月 seat
  );
  {
    const moon = new THREE.TorusGeometry(0.056, 0.011, 6, 14, Math.PI);
    moon.rotateZ(Math.PI);
    moon.translate(topDx, spireBaseY + 0.838, topDz);
    spireGeos.push(moon);
    const halo = new THREE.TorusGeometry(0.036, 0.007, 6, 14);
    halo.translate(topDx, spireBaseY + 0.865, topDz);
    spireGeos.push(halo);
  }

  // 8 iron tension chains (八条铁链) with slight realistic catenary sag anchoring spire crown to
  // the actual eight upturned roof corners (翼角) of the top eave.
  const topStory = storyDefs[4];
  const topEaveY0 = topStory.y0 + topStory.visH + 0.05;
  const topCornerPoints: Point[] = [];
  for (let i = 0; i < 8; i++) {
    // corner at the start of face i on the apex roof surface (u = 0, v = 0)
    topCornerPoints.push(
      evalPagodaRoofPt(topStory.eaveR, 0.09, topEaveY0, 5.55, topDx, topDz, 0.09, 0.11, i, 0, 0),
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    const pHigh: Point = [topDx + Math.cos(a) * 0.055, spireBaseY + spireH * 0.72, topDz + Math.sin(a) * 0.055];
    const pLow = topCornerPoints[i];
    const pMid: Point = [
      (pHigh[0] + pLow[0]) * 0.5,
      (pHigh[1] + pLow[1]) * 0.5 - 0.045,
      (pHigh[2] + pLow[2]) * 0.5,
    ];
    chainGeos.push(bar(pHigh, pMid, 0.013, 0.013), bar(pMid, pLow, 0.013, 0.013));
  }

  const wallsMesh = add('c03-octagonal-plaster-walls', wallGeos, plasterWall, 'facade', [0, 0.2, 0]);
  if (wallsMesh) wallsMesh.userData.storeyBands = wallBands;
  const colsMesh = add('c04-timber-colonnade-pillars', colGeos, agedTimber, 'structure', [0, 0.35, 0]);
  if (colsMesh) {
    colsMesh.userData.columnCountsByStorey = columnCounts;
    colsMesh.userData.outerRingRadiiByStorey = storyDefs.map((s) => s.colR);
    colsMesh.userData.outerRingDiameterByStoreyM = storyDefs.map((s) => s.colR * 2 * 10);
  }
  add('c04-column-stone-bases', colBaseGeos, stonePlinth, 'structure', [0, 0.30, 0]);
  const dougongMesh = add('c05-dougong-bracket-tiers', dougongGeos, darkWood, 'facade', [0, 0.55, 0]);
  if (dougongMesh) {
    dougongMesh.userData.dougong = {
      storeys: 5,
      clustersPerSide: 6,
      tiersPerCluster: 3,
      slantedXiaAngPerCluster: 1,
      documentedKinds: 54,
      eaveClusterCount: 8 * 6 * 5,
    };
  }
  add('c05-eave-rafters', rafterGeos, agedTimber, 'facade', [0, 0.58, 0]);
  const balconyMesh = add('c06-pingzuo-balconies-and-mezzanines', balconyGeos, agedTimber, 'facade', [0, 0.45, 0]);
  if (balconyMesh) {
    balconyMesh.userData.balcony = {
      railingStoreys: [2, 3, 4, 5],
      railingStoreyCount: 4,
      douziPostsPerSide: 3,
      douziPostCount: 3 * 8 * 4,
      plainHuaban: true,
      mezzanineBands,
    };
  }
  const latticeMesh = add('c06-lattice-door-muntins', latticeGeos, darkWood, 'facade', [0, 0.28, 0]);
  if (latticeMesh) {
    latticeMesh.userData.doorLayout = {
      upperStoreys: [2, 3, 4, 5],
      baysPerFace: 3,
      facesPerStorey: 8,
      baysBuilt: upperFacadeBays,
      cardinalLeafCount: 4,
      diagonalLeafCount: 2,
      diagonalCenterPost: true,
      cardinalFaces: 4,
      diagonalFaces: 4,
      cardinalLeafTotal: upperCardinalLeafTotal,
      diagonalLeafTotal: upperDiagonalLeafTotal,
    };
  }
  const windowMesh = add('c04-sanctuary-door-openings', windowGeos, lanternGlow, 'facade', [0, 0.25, 0], 'glazing');
  if (windowMesh) {
    windowMesh.userData.openings = {
      upperStoreyCount: 4,
      upperBaysPerStorey: 8 * 3,
      groundDoorFaces,
      groundOpenBayCount: groundDoorFaces.length,
    };
  }
  const groundDoorsMesh = add('c10-ground-floor-plank-doors', groundDoorGeos, agedTimber, 'facade', [0, 0.25, 0]);
  if (groundDoorsMesh) {
    groundDoorsMesh.userData.plankDoors = {
      faces: groundDoorFaces,
      faceCount: groundDoorFaces.length,
      style: 'board plank doors (板门) on the south and north faces only',
    };
  }
  add('c10-ground-floor-plank-door-battens', groundDoorIronGeos, darkWood, 'facade', [0, 0.25, 0]);

  // 匾额：全部成组命名，便于单独检查位置与尺寸
  add('c06-historic-plaques', plaqueGeos, plaqueGold, 'facade', [0, 0.52, 0], 'accent');
  const plaqueMesh = ctx.root.getObjectByName('yingxian-wooden-pagoda:c06-historic-plaques') as THREE.Mesh | undefined;
  if (plaqueMesh) plaqueMesh.userData.plaques = plaqueRecords;

  // 2020 monitoring leaning column
  const leaningMesh = add(
    'c10-leaning-second-storey-southwest-column',
    leaningGeos,
    agedTimber,
    'structure',
    [0, 0.42, 0],
  );
  if (leaningMesh) {
    leaningMesh.userData.leaning = {
      storey: 2,
      face: 'southwest',
      member: 'outer-ring north flat column',
      measuredHeightM: WORST_LEAN.heightM,
      measuredHeadOffsetM: WORST_LEAN.headOffsetM,
      modelledHeightWorld: leanStoryDef.visH,
      modelledHeadOffsetWorld: Math.hypot(leanTop.x - leanBase.x, leanTop.z - leanBase.z),
      leanRatio,
      direction: 'northeast',
      base: leanBase.toArray(),
      top: leanTop.toArray(),
    };
  }

  ctx.registerNightGlow(lanternGlow, 0xffd28a, 1.05, 0.06);

  const roofMesh = add('c07-six-tier-grey-tile-eaves', roofGeos, greyTile, 'crown', [0, 0.95, 0]);
  if (roofMesh) {
    roofMesh.userData.eaves = {
      eaveCount: eaveRecords.length,
      tiers: eaveRecords,
      widestTier: eaveRecords.reduce((m, e) => (e.bottomRadius > m.bottomRadius ? e : m), eaveRecords[0]).tier,
      subEaveWiderThanUpperEave: eaveRecords[0].bottomRadius > eaveRecords[1].bottomRadius,
    };
  }
  const ribMesh = add('c07-curved-tile-ribs', tileRibGeos, greyTile, 'crown', [0, 0.97, 0]);
  if (ribMesh) ribMesh.userData.tileRibs = { ribsPerSide: 17, roofTiers: 6, totalRibs: roofRibTotal, tubeRadialSegments: 4 };
  add('c08-octagonal-hip-ridges', ridgeGeos, ridgeStone, 'crown', [0, 1.05, 0]);

  const spireMesh = add('c09-iron-tasha-spire-and-chains', spireGeos, ironSpire, 'crown', [0, 1.55, 0], 'accent');
  if (spireMesh) {
    spireMesh.userData.spire = {
      totalHeightM: 11.81,
      xianglunCount: 7,
      lotusPetals: 8,
      hasBaogai: true,
      hasYangyue: true,
      hasYuanguang: true,
      hasBaozhu: true,
      chains: 8,
    };
  }
  const chainMesh = add('c09-eight-iron-tension-chains', chainGeos, ironSpire, 'crown', [0, 1.55, 0], 'accent');
  if (chainMesh) {
    chainMesh.userData.chains = {
      count: 8,
      anchors: topCornerPoints,
      sagWorld: 0.045,
      attachesTo: 'eight top-eave upturned corner ridges',
    };
  }

  ctx.root.userData.yingxian = {
    documented: {
      totalHeightM: 67.31,
      groundDiameterM: 30.27,
      lowerSquareTerraceSideM: 40.65,
      upperOctagonalTerraceWidthM: 35.47,
      plinthHeightM: 4.4,
      spireHeightM: 11.81,
      visibleStoreys: 5,
      concealedStoreys: 4,
      eaveTiers: 6,
      outerColumnsPerStorey: 24,
      dougongKinds: 54,
      southPlaqueCount: 9,
      ironChains: 8,
    },
    measurements: {
      worstLeaningColumnHeightM: WORST_LEAN.heightM,
      worstLeaningColumnHeadOffsetM: WORST_LEAN.headOffsetM,
      worstLeaningColumnStorey: 2,
      worstLeaningColumnDirection: 'northeast',
    },
  };
}
