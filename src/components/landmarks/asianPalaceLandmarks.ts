import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  gridSurface,
  lathe,
  loftPlans,
  pbrMat,
  relief,
  roundedRectPlan,
  stone,
  type Plan,
  type Point,
} from './architecturalGeometry';

const TAU = Math.PI * 2;

/* ============================================================================
 * 09. CHEONG WA DAE MAIN BUILDING (青瓦台本馆 · Cheong Wa Dae · Seoul, South Korea)
 * Authentic 1991 Korean traditional Paljak-jibung (팔작지붕) palace architecture:
 * - Sweeping double-eaved cobalt-blue glazed ceramic tile roof (~150,000 cheonggiwa)
 *   with upturned corner flying eaves (choma), recessed triangular Hapgak gable walls,
 *   gently curved Yongmaru ridge & fluted tile ribs.
 * - Grand 2-story pale Korean granite Main Hall with clean colonnade, Dancheong
 *   eave brackets, bronze-framed recessed glazing, and projecting front porte-cochère.
 * - Symmetrical Sejong-sil (West) & Chungmu-sil (East) 1-story wing pavilions with
 *   matching cobalt-blue Paljak roofs linked by recessed granite corridors.
 * - Tiered granite ceremonial stairways, circular forecourt apron & Bukaksan terrace.
 * ============================================================================ */

function buildKoreanPaljakRoof(
  ctx: ArchitectureBuilderContext,
  tileMat: THREE.Material,
  ridgeMat: THREE.Material,
  gableMat: THREE.Material,
  soffitMat: THREE.Material,
  dancheongMat: THREE.Material,
  opts: {
    cx: number;
    cz: number;
    yBase: number;
    w: number;
    d: number;
    ridgeW: number;
    rise: number;
    cornerLift: number;
    ridgeCurve?: number;
    hasGables?: boolean;
    layer: ArchLayer;
    explode: Point;
  },
) {
  const {
    cx,
    cz,
    yBase,
    w,
    d,
    ridgeW,
    rise,
    cornerLift,
    ridgeCurve = 0.055,
    hasGables = true,
    layer,
    explode,
  } = opts;

  const halfW = w / 2;
  const halfD = d / 2;
  const halfRidge = ridgeW / 2;

  // Front (+Z) & Back (-Z) sweeping concave roof slopes with graceful catenary ridge & upturned corners
  const tileShells: THREE.BufferGeometry[] = [];
  const ribs: THREE.BufferGeometry[] = [];
  const ridgeParts: THREE.BufferGeometry[] = [];
  const gableWalls: THREE.BufferGeometry[] = [];
  const underTrim: THREE.BufferGeometry[] = [];

  const hipTopV = hasGables ? 0.48 : 1.0;
  const absGableX = hasGables ? halfRidge * 0.84 + halfW * 0.16 : halfRidge;

  // Exact unified X half-width profile along slope parameter v (0 = eave, 1 = ridge)
  // Guarantees zero seam gap between Front/Back slopes, Left/Right hip slopes, and Hapgak gables!
  const halfXAtV = (v: number) => {
    if (!hasGables) return THREE.MathUtils.lerp(halfW, halfRidge, v);
    if (v <= hipTopV) {
      return THREE.MathUtils.lerp(halfW, absGableX, v / hipTopV);
    }
    return absGableX;
  };

  const slopeY = (v: number, absU: number) => {
    // v = 0 at eave edge, v = 1 at ridge
    const baseConcave = rise * Math.pow(Math.max(0, v), 1.52);
    const cornerFlare = cornerLift * Math.pow(absU, 2.8) * Math.pow(Math.max(0, 1 - v), 1.65);
    const catenaryEnd = ridgeCurve * Math.pow(absU, 2.2) * Math.pow(Math.max(0, v), 1.15);
    return baseConcave + cornerFlare + catenaryEnd;
  };

  for (const side of [-1, 1]) {
    // Main Front/Back slopes
    const mainSlope = gridSurface(24, 14, (u, v) => {
      const s = u * 2 - 1; // -1..+1 along X
      const absU = Math.abs(s);
      const x = s * halfXAtV(v);
      const z = side * halfD * (1 - v);
      const y = slopeY(v, absU);
      return [cx + (side > 0 ? x : -x), yBase + y, cz + z];
    });
    tileShells.push(mainSlope);

    // Dense fluted cobalt-blue ceramic tile ribs (기왓골) down front & back slopes
    const ribCount = Math.max(12, Math.round(w * 9.5));
    for (let i = 0; i <= ribCount; i++) {
      const s = (i / ribCount) * 2 - 1;
      const absU = Math.abs(s);
      for (let seg = 0; seg < 4; seg++) {
        const v0 = seg / 4;
        const v1 = (seg + 1) / 4;
        const x0 = cx + s * halfXAtV(v0);
        const x1 = cx + s * halfXAtV(v1);
        const z0 = cz + side * halfD * (1 - v0);
        const z1 = cz + side * halfD * (1 - v1);
        const y0 = yBase + slopeY(v0, absU) + 0.012;
        const y1 = yBase + slopeY(v1, absU) + 0.012;
        ribs.push(bar([x0, y0, z0], [x1, y1, z1], 0.018, 0.018));
      }
    }

    // Left (-X) & Right (+X) hip skirts stitched exactly to mainSlope's outer hip edge!
    const gableX = side * absGableX;
    const hipSlope = gridSurface(14, 10, (u, v) => {
      const s = u * 2 - 1; // -1..+1 along Z
      const vEff = v * hipTopV;
      const x = side * halfXAtV(vEff);
      const z = s * halfD * (1 - vEff);
      // Match corner/edge height identically along s = ±1 (where |s| = 1 meets mainSlope's absU = 1)
      const absBlend = Math.max(Math.abs(s), 1 - (1 - Math.abs(s)) * (1 - vEff * 0.4));
      const y = slopeY(vEff, absBlend);
      return [cx + x, yBase + y, cz + (side > 0 ? -z : z)];
    });
    tileShells.push(hipSlope);

    // Hip tile ribs on East/West slopes
    const sideRibs = Math.max(8, Math.round(d * 6));
    for (let i = 1; i < sideRibs; i++) {
      const s = (i / sideRibs) * 2 - 1;
      const absU = Math.abs(s);
      const p0: Point = [cx + side * halfW, yBase + slopeY(0, absU) + 0.012, cz + s * halfD];
      const p1: Point = [
        cx + gableX,
        yBase + slopeY(hipTopV, Math.max(absU, 0.65)) + 0.012,
        cz + s * halfD * (1 - hipTopV),
      ];
      ribs.push(bar(p0, p1, 0.016, 0.016));
    }

    // Corner diagonal hip ridges (추녀 / 내림마루)
    for (const zSign of [-1, 1]) {
      const pCorner: Point = [cx + side * halfW, yBase + cornerLift + 0.025, cz + zSign * halfD];
      const pMid: Point = [
        cx + gableX,
        yBase + slopeY(hipTopV, 1.0) + 0.030,
        cz + zSign * halfD * (1 - hipTopV),
      ];
      const pPeak: Point = [cx + gableX, yBase + rise + ridgeCurve + 0.04, cz];
      ridgeParts.push(bar(pCorner, pMid, 0.042, 0.038));
      if (hasGables) {
        ridgeParts.push(bar(pMid, pPeak, 0.046, 0.040));
      }
    }

    // Authentic recessed triangular Hapgak (합각) gable wall on East & West ends
    if (hasGables) {
      const baseZ = halfD * (1 - hipTopV);
      const baseH = slopeY(hipTopV, 0.92);
      const peakH = rise + ridgeCurve * 0.95;
      const tri: Plan[] = [
        [-baseZ, baseH],
        [baseZ, baseH],
        [0, peakH],
      ];
      const gableGeo = relief(tri, 0.06)
        .rotateY(Math.PI / 2)
        .translate(cx + side * (Math.abs(gableX) - (side > 0 ? 0.06 : 0)), yBase, cz);
      gableWalls.push(gableGeo);
      // Dark timber bargeboard framing the gable triangle
      ridgeParts.push(
        bar([cx + gableX, yBase + baseH, cz - baseZ], [cx + gableX, yBase + peakH + 0.02, cz], 0.045, 0.045),
        bar([cx + gableX, yBase + baseH, cz + baseZ], [cx + gableX, yBase + peakH + 0.02, cz], 0.045, 0.045),
      );
    }
  }

  // Gently sweeping catenary main ridge beam (용마루) + upturned end finials (치미 / 망와)
  const ridgeSegs = 12;
  const rSpan = absGableX;
  for (let i = 0; i < ridgeSegs; i++) {
    const s0 = (i / ridgeSegs) * 2 - 1;
    const s1 = ((i + 1) / ridgeSegs) * 2 - 1;
    const y0 = yBase + rise + ridgeCurve * Math.pow(Math.abs(s0), 2.2) + 0.045;
    const y1 = yBase + rise + ridgeCurve * Math.pow(Math.abs(s1), 2.2) + 0.045;
    ridgeParts.push(bar([cx + s0 * rSpan, y0, cz], [cx + s1 * rSpan, y1, cz], 0.068, 0.088));
  }
  for (const side of [-1, 1]) {
    const ry = yBase + rise + ridgeCurve + 0.095;
    ridgeParts.push(box(0.085, 0.14, 0.095, cx + side * (rSpan + 0.02), ry, cz));
  }

  // Timber rafter soffit & subtle Korean Dancheong painted eave underside
  underTrim.push(box(w * 0.94, 0.055, d * 0.94, cx, yBase - 0.025, cz));
  const dancheongBand: THREE.BufferGeometry[] = [
    box(w * 0.88, 0.075, d * 0.88, cx, yBase - 0.08, cz),
  ];

  bunch(ctx, tileMat, [...tileShells, ...ribs], layer, explode);
  bunch(ctx, ridgeMat, ridgeParts, layer, explode);
  if (gableWalls.length) bunch(ctx, gableMat, gableWalls, layer, explode);
  bunch(ctx, soffitMat, underTrim, layer, explode);
  bunch(ctx, dancheongMat, dancheongBand, layer, explode);
}

export function buildCheongWaDae(ctx: ArchitectureBuilderContext) {
  // Signature ~150,000 cobalt-blue glazed ceramic Korean roof tiles (청기와)
  const cheonggiwaMat = pbrMat(ctx, {
    color: 0x164a84,
    roughness: 0.18,
    metalness: 0.0,
    surface: 'glazedCeramic',
    clearcoat: 0.90,
    clearcoatRoughness: 0.10,
  });
  const ridgeBlueMat = pbrMat(ctx, {
    color: 0x1d5898,
    roughness: 0.24,
    metalness: 0.02,
    surface: 'glazedCeramic',
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
  });
  const graniteMat = stone(ctx, 0xd8d5ce, 0.72, 0.0, 'masonry');
  const graniteLightMat = stone(ctx, 0xe6e3dc, 0.64, 0.0, 'marble');
  const graniteDarkMat = stone(ctx, 0xa8a59e, 0.84, 0.0, 'masonry');
  const lawnMat = stone(ctx, 0x3b593c, 0.94, 0.0, 'plaster');
  const timberSoffitMat = stone(ctx, 0x523927, 0.72, 0.0, 'timber');
  const dancheongMat = pbrMat(ctx, {
    color: 0x265d52,
    roughness: 0.50,
    metalness: 0.0,
    surface: 'lacquer',
  });
  const bronzeTrimMat = stone(ctx, 0x4c4236, 0.36, 0.80, 'bronze');
  const windowGlassMat = ctx.registerNightGlow(
    pbrMat(ctx, {
      color: 0x1d2b38,
      roughness: 0.12,
      metalness: 0.10,
      surface: 'architecturalGlass',
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    }),
    0xffca7a,
    0.92,
    0.04,
  );
  const goldSealMat = pbrMat(ctx, {
    color: 0xe3b952,
    roughness: 0.22,
    metalness: 0.92,
    surface: 'gildedMetal',
  });

  // 1. Ceremonial granite terrace plinth, Daejeongwon circular forecourt apron & lawn border
  const basePlinth: THREE.BufferGeometry[] = [
    box(9.2, 0.09, 5.1, 0, 0.045, 0.28),
    box(8.5, 0.14, 3.65, 0, 0.16, -0.18),
    // Elevated central podium for Main Hall (본관 기단)
    box(4.65, 0.18, 2.72, 0, 0.32, -0.18),
  ];
  const lawnParts: THREE.BufferGeometry[] = [
    box(2.55, 0.03, 1.38, -2.95, 0.105, 1.88),
    box(2.55, 0.03, 1.38, 2.95, 0.105, 1.88),
  ];
  // Broad ceremonial granite grand steps in front (+Z) of Main Hall & circular driveway ramp
  const stairParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 6; s++) {
    const h = 0.055 * (s + 1);
    const z = 1.72 - s * 0.105;
    stairParts.push(box(2.70, 0.055, 0.12, 0, 0.09 + h - 0.0275, z));
  }
  // Low carved granite curbs & ceremonial flagstone court
  stairParts.push(
    cylinder(1.42, 1.48, 0.04, 0, 0.09, 2.10, 48),
    box(0.14, 0.22, 0.72, -1.42, 0.22, 1.45),
    box(0.14, 0.22, 0.72, 1.42, 0.22, 1.45),
  );
  // Subtle Bukaksan dark-granite rear garden retaining wall
  const rearWall: THREE.BufferGeometry[] = [
    box(8.8, 0.24, 0.22, 0, 0.21, -2.08),
  ];
  bunch(ctx, graniteDarkMat, [...basePlinth, ...rearWall], 'foundation', [0, -0.35, 0]);
  bunch(ctx, graniteLightMat, stairParts, 'foundation', [0, -0.25, 0.28]);
  bunch(ctx, lawnMat, lawnParts, 'foundation', [0, -0.35, 0]);

  // 2. Central 2-Story Main Hall (본관, y = 0.41..1.74)
  const hallY = 0.41;
  const f1H = 0.68;
  const f2Y = hallY + f1H; // 1.09
  const f2H = 0.62;
  const hallW = 3.88;
  const hallD = 2.12;

  const hallGranite: THREE.BufferGeometry[] = [
    // Solid structural core slightly recessed behind perimeter granite colonnade
    box(hallW - 0.24, f1H + f2H, hallD - 0.24, 0, hallY + (f1H + f2H) / 2, -0.18),
    // Crisp horizontal granite spandrel belt separating Floor 1 & Floor 2
    box(hallW + 0.08, 0.11, hallD + 0.08, 0, f2Y, -0.18),
    // Upper granite entablature cornice
    box(hallW + 0.14, 0.09, hallD + 0.14, 0, f2Y + f2H, -0.18),
  ];
  const hallGlass: THREE.BufferGeometry[] = [];
  const hallBronze: THREE.BufferGeometry[] = [];

  // Front (+Z) & Rear (-Z) monumental 9-bay Korean granite colonnade
  const frontCols = 10;
  for (const zSign of [-1, 1]) {
    const faceZ = -0.18 + zSign * (hallD / 2);
    for (let i = 0; i < frontCols; i++) {
      const x = -hallW / 2 + (i / (frontCols - 1)) * hallW;
      // Clean square-fluted Korean granite column rising full 2 stories
      hallGranite.push(
        box(0.115, f1H + f2H, 0.125, x, hallY + (f1H + f2H) / 2, faceZ),
        box(0.15, 0.06, 0.155, x, hallY + 0.03, faceZ),
        box(0.145, 0.055, 0.15, x, f2Y + f2H - 0.03, faceZ),
      );
      if (i < frontCols - 1) {
        const bx = x + hallW / (frontCols - 1) / 2;
        const bw = hallW / (frontCols - 1) - 0.14;
        // Ground & 2nd floor tall recessed bronze-framed glass bays
        hallGlass.push(
          box(bw, f1H - 0.14, 0.04, bx, hallY + f1H * 0.5, faceZ - zSign * 0.075),
          box(bw, f2H - 0.14, 0.04, bx, f2Y + f2H * 0.52, faceZ - zSign * 0.075),
        );
        hallBronze.push(
          box(bw + 0.02, 0.022, 0.05, bx, hallY + f1H * 0.5, faceZ - zSign * 0.06),
          box(0.02, f1H - 0.12, 0.05, bx, hallY + f1H * 0.5, faceZ - zSign * 0.06),
          box(bw + 0.02, 0.022, 0.05, bx, f2Y + f2H * 0.52, faceZ - zSign * 0.06),
          box(0.02, f2H - 0.12, 0.05, bx, f2Y + f2H * 0.52, faceZ - zSign * 0.06),
        );
      }
    }
  }
  // East & West side colonnades of Main Hall
  for (const xSign of [-1, 1]) {
    const faceX = xSign * (hallW / 2);
    for (let i = 1; i < 4; i++) {
      const z = -0.18 - hallD / 2 + (i / 4) * hallD;
      hallGranite.push(box(0.125, f1H + f2H, 0.115, faceX, hallY + (f1H + f2H) / 2, z));
    }
    hallGlass.push(
      box(0.04, f1H - 0.16, hallD - 0.34, faceX - xSign * 0.075, hallY + f1H * 0.5, -0.18),
      box(0.04, f2H - 0.16, hallD - 0.34, faceX - xSign * 0.075, f2Y + f2H * 0.52, -0.18),
    );
  }

  // 3. Projecting Front Ceremonial Porte-Cochère Porch (현관 캐노피 포치) + Presidential Phoenix Emblem
  const porchZ = 1.24;
  const porchW = 1.56;
  const porchD = 0.78;
  const porchH = 0.66;
  const porchParts: THREE.BufferGeometry[] = [
    // Porch roof slab & stepped frieze
    box(porchW + 0.18, 0.10, porchD + 0.16, 0, hallY + porchH, porchZ),
    box(porchW + 0.26, 0.055, porchD + 0.24, 0, hallY + porchH + 0.07, porchZ),
    // 4 heavy paired front granite piers + rear tie piers
    box(0.14, porchH, 0.14, -porchW / 2 + 0.08, hallY + porchH / 2, porchZ + porchD / 2 - 0.06),
    box(0.14, porchH, 0.14, porchW / 2 - 0.08, hallY + porchH / 2, porchZ + porchD / 2 - 0.06),
    box(0.12, porchH, 0.12, -porchW / 2 + 0.32, hallY + porchH / 2, porchZ + porchD / 2 - 0.06),
    box(0.12, porchH, 0.12, porchW / 2 - 0.32, hallY + porchH / 2, porchZ + porchD / 2 - 0.06),
  ];
  // Golden Presidential Seal medallion above the entrance portico
  bunch(ctx, goldSealMat, [
    new THREE.CylinderGeometry(0.095, 0.095, 0.03, 20)
      .rotateX(Math.PI / 2)
      .translate(0, hallY + porchH + 0.02, porchZ + porchD / 2 + 0.12),
  ], 'facade', [0, 0.65, 0.45], 'accent');

  bunch(ctx, graniteMat, hallGranite, 'structure', [0, 0.38, 0]);
  bunch(ctx, graniteLightMat, porchParts, 'facade', [0, 0.45, 0.42]);
  bunch(ctx, windowGlassMat, hallGlass, 'facade', [0, 0.42, 0], 'glazing');
  bunch(ctx, bronzeTrimMat, hallBronze, 'facade', [0, 0.42, 0], 'dark');

  // 4. Central Main Hall DOUBLE-EAVED Cobalt-Blue Paljak-Jibung Roof!
  // Lower secondary eave skirt wrapping around the upper story waist (like real Cheong Wa Dae's double-eaved silhouette)
  buildKoreanPaljakRoof(ctx, cheonggiwaMat, ridgeBlueMat, graniteLightMat, timberSoffitMat, dancheongMat, {
    cx: 0,
    cz: -0.18,
    yBase: f2Y + 0.06,
    w: 4.30,
    d: 2.58,
    ridgeW: 3.35,
    rise: 0.26,
    cornerLift: 0.075,
    ridgeCurve: 0.02,
    hasGables: false,
    layer: 'facade',
    explode: [0, 0.92, 0],
  });
  // Monumental Upper Sweeping Paljak-jibung Main Roof (~150,000 cobalt-blue ceramic tiles!)
  buildKoreanPaljakRoof(ctx, cheonggiwaMat, ridgeBlueMat, graniteLightMat, timberSoffitMat, dancheongMat, {
    cx: 0,
    cz: -0.18,
    yBase: f2Y + f2H + 0.06, // 1.77
    w: 5.05,
    d: 3.18,
    ridgeW: 2.55,
    rise: 1.06,
    cornerLift: 0.175,
    ridgeCurve: 0.075,
    hasGables: true,
    layer: 'crown',
    explode: [0, 1.85, 0],
  });

  // 5. Symmetrical Side Wing Pavilions: Sejong-sil (세종실, West -X) & Chungmu-sil (충무실, East +X)
  // Connected via recessed granite gallery corridors
  const wingBaseY = 0.23;
  const wingH = 0.72;
  const wingW = 1.62;
  const wingD = 1.68;
  const wingOffset = 3.22;

  for (const side of [-1, 1]) {
    const wx = side * wingOffset;
    const wz = -0.12;
    const wingLift: Point = [side * 0.58, 0.32, 0];

    const wStone: THREE.BufferGeometry[] = [
      // Recessed connecting corridor linking wing to Main Hall
      box(0.76, 0.56, 1.02, side * 2.18, wingBaseY + 0.28, -0.26),
      box(0.80, 0.07, 1.12, side * 2.18, wingBaseY + 0.58, -0.26),
      // Wing podium & body
      box(wingW + 0.22, 0.10, wingD + 0.22, wx, wingBaseY + 0.05, wz),
      box(wingW - 0.14, wingH, wingD - 0.14, wx, wingBaseY + 0.10 + wingH / 2, wz),
      box(wingW + 0.08, 0.07, wingD + 0.08, wx, wingBaseY + 0.10 + wingH, wz),
    ];
    const wGlass: THREE.BufferGeometry[] = [];
    const wBronze: THREE.BufferGeometry[] = [];

    // 4-bay granite colonnade on front & back of each side pavilion
    for (const zSign of [-1, 1]) {
      const fz = wz + zSign * (wingD / 2);
      for (let i = 0; i <= 4; i++) {
        const px = wx - wingW / 2 + (i / 4) * wingW;
        wStone.push(box(0.088, wingH, 0.095, px, wingBaseY + 0.10 + wingH / 2, fz));
        if (i < 4) {
          const bx = px + wingW / 8;
          wGlass.push(box(wingW / 4 - 0.10, wingH - 0.16, 0.035, bx, wingBaseY + 0.10 + wingH / 2, fz - zSign * 0.055));
          wBronze.push(box(0.018, wingH - 0.14, 0.042, bx, wingBaseY + 0.10 + wingH / 2, fz - zSign * 0.045));
        }
      }
    }
    // Corridor gallery windows
    wGlass.push(box(0.58, 0.34, 1.05, side * 2.18, wingBaseY + 0.30, -0.26));

    bunch(ctx, graniteMat, wStone, 'structure', wingLift);
    bunch(ctx, windowGlassMat, wGlass, 'facade', wingLift, 'glazing');
    bunch(ctx, bronzeTrimMat, wBronze, 'facade', wingLift, 'dark');

    // Matching sweeping cobalt-blue Paljak-jibung roof crowning each side wing!
    buildKoreanPaljakRoof(ctx, cheonggiwaMat, ridgeBlueMat, graniteLightMat, timberSoffitMat, dancheongMat, {
      cx: wx,
      cz: wz,
      yBase: wingBaseY + 0.10 + wingH + 0.04, // 1.09
      w: wingW + 0.68,
      d: wingD + 0.62,
      ridgeW: 1.02,
      rise: 0.62,
      cornerLift: 0.115,
      ridgeCurve: 0.045,
      hasGables: true,
      layer: 'crown',
      explode: [side * 0.72, 1.35, 0],
    });
  }
}

/* ============================================================================
 * 17. POTALA PALACE (布达拉宫 · Lhasa, Tibet, China)
 * Authentic 17th-century Tibetan fortress-palace rising 117m on Marpo Ri cliff:
 * - Sculpted faceted rocky Marpo Ri hill + lower white outer walls & watchtowers.
 * - Dramatic zigzag ceremonial white stone stairways climbing the southern facade.
 * - Cascading battered (inward-sloping) White Palace (Potrang Karpo) blocks with
 *   dark maroon Pema-gye twig friezes & dense trapezoidal black-framed Tibetan windows.
 * - Towering central crimson-ochre Red Palace (Potrang Marpo) crowned by 7 gilded
 *   copper Chinese-Tibetan hip-and-gable roofs (金顶) with upturned eaves & finials.
 * ============================================================================ */

function batteredBlock(
  cx: number,
  cz: number,
  w: number,
  d: number,
  y0: number,
  h: number,
  taper = 0.085,
): THREE.BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const thw = Math.max(0.06, hw - h * taper);
  const thd = Math.max(0.06, hd - h * taper);
  const bot: Plan[] = [
    [cx - hw, cz - hd],
    [cx + hw, cz - hd],
    [cx + hw, cz + hd],
    [cx - hw, cz + hd],
  ];
  const top: Plan[] = [
    [cx - thw, cz - thd],
    [cx + thw, cz - thd],
    [cx + thw, cz + thd],
    [cx - thw, cz + thd],
  ];
  // Combine side walls + flat top cap
  const walls = loftPlans(bot, top, y0, y0 + h);
  const cap = footprint(top, y0 + h - 0.02, 0.025);
  // Keep uniform non-indexed buffer without UVs via bunch() later, or return both via helper
  walls.deleteAttribute('uv');
  cap.deleteAttribute('uv');
  const g1 = walls.index ? walls.toNonIndexed() : walls;
  const g2 = cap.index ? cap.toNonIndexed() : cap;
  if (g1 !== walls) walls.dispose();
  if (g2 !== cap) cap.dispose();
  // Simple combine via position attribute concatenation
  const p1 = g1.getAttribute('position');
  const p2 = g2.getAttribute('position');
  const mergedPos = new Float32Array((p1.count + p2.count) * 3);
  mergedPos.set(p1.array as Float32Array, 0);
  mergedPos.set(p2.array as Float32Array, p1.count * 3);
  g1.dispose();
  g2.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  out.computeVertexNormals();
  return out;
}

export function buildPotalaPalace(ctx: ArchitectureBuilderContext) {
  const cliffMat = stone(ctx, 0x6c655c, 0.94, 0.0, 'sandstone');
  const cliffWarmMat = stone(ctx, 0x827668, 0.92, 0.0, 'sandstone');
  const whitePalaceMat = stone(ctx, 0xeae5d9, 0.80, 0.0, 'plaster');
  const ochreTrimMat = stone(ctx, 0xc79248, 0.74, 0.0, 'plaster');
  const redPalaceMat = stone(ctx, 0x7c2922, 0.78, 0.0, 'masonry');
  const pemaFriezeMat = stone(ctx, 0x3f1715, 0.86, 0.0, 'masonry');
  const windowFrameMat = stone(ctx, 0x1d1b1a, 0.74, 0.0, 'timber');
  const windowGlowMat = ctx.registerNightGlow(
    stone(ctx, 0x2a2420, 0.42, 0.0, 'architecturalGlass'),
    0xffc76e,
    1.15,
    0.04,
  );
  const goldRoofMat = pbrMat(ctx, {
    color: 0xe6b848,
    roughness: 0.22,
    metalness: 0.93,
    surface: 'gildedMetal',
  });

  // 1. Marpo Ri (红山) terraced rocky mountain base + lower Shol perimeter fortification wall
  const hillRock: THREE.BufferGeometry[] = [
    batteredBlock(0, -0.15, 8.6, 4.9, 0.0, 0.52, 0.32),
    batteredBlock(0, -0.35, 7.6, 3.9, 0.45, 0.72, 0.28),
    batteredBlock(0.15, -0.55, 6.2, 3.0, 1.05, 0.85, 0.24),
  ];
  // Sculpted angular granite rock outcrops clinging to Marpo Ri slopes
  const rockCrags: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const rx = Math.cos(a) * (3.3 + (i % 3) * 0.45);
    const rz = Math.sin(a) * (1.7 + (i % 2) * 0.35) - 0.1;
    const rh = 0.35 + (i % 4) * 0.18;
    rockCrags.push(batteredBlock(rx, rz, 0.85, 0.72, 0.0, rh, 0.35));
  }
  bunch(ctx, cliffMat, hillRock, 'foundation', [0, -0.45, 0]);
  bunch(ctx, cliffWarmMat, rockCrags, 'foundation', [0, -0.42, 0]);

  // 2. Lower Outer White Fortress Wall, South Gatehouse & Corner Watchtowers (角楼)
  const whiteWalls: THREE.BufferGeometry[] = [
    batteredBlock(0, 1.72, 6.8, 0.26, 0.16, 0.56, 0.07),
    batteredBlock(-3.45, 0.55, 0.28, 2.55, 0.16, 0.62, 0.07),
    batteredBlock(3.45, 0.55, 0.28, 2.55, 0.16, 0.62, 0.07),
    // South-East & South-West round-cornered defensive bastions
    batteredBlock(-3.45, 1.72, 0.68, 0.68, 0.16, 0.88, 0.08),
    batteredBlock(3.45, 1.72, 0.68, 0.68, 0.16, 0.88, 0.08),
    // Iconic Potala grand zigzag ceremonial stone staircases climbing the southern cliff!
    bar([-2.25, 0.52, 1.62], [0.85, 1.18, 1.24], 0.34, 0.24),
    bar([0.85, 1.18, 1.24], [-1.35, 1.78, 0.92], 0.34, 0.24),
    bar([2.45, 0.62, 1.56], [0.55, 1.48, 1.08], 0.32, 0.24),
  ];
  const pemaBands: THREE.BufferGeometry[] = [
    box(0.60, 0.08, 0.60, -3.45, 1.04, 1.72),
    box(0.60, 0.08, 0.60, 3.45, 1.04, 1.72),
  ];

  // Helper to stamp authentic rows of black-framed Tibetan windows onto any battered front face
  const winFrames: THREE.BufferGeometry[] = [];
  const winPanes: THREE.BufferGeometry[] = [];
  const addTibetanWindows = (
    cx: number,
    frontZ: number,
    yStart: number,
    rows: number,
    cols: number,
    spanW: number,
    rowStep: number,
    taperSlope = 0.085,
  ) => {
    for (let r = 0; r < rows; r++) {
      const y = yStart + r * rowStep;
      const zFace = frontZ - r * rowStep * taperSlope + 0.012;
      const rowW = spanW * (1 - r * 0.035);
      for (let c = 0; c < cols; c++) {
        const u = cols === 1 ? 0 : c / (cols - 1) - 0.5;
        const wx = cx + u * rowW;
        winFrames.push(
          box(0.115, 0.145, 0.032, wx, y, zFace),
          box(0.145, 0.028, 0.048, wx, y + 0.075, zFace + 0.008),
        );
        winPanes.push(box(0.068, 0.095, 0.036, wx, y - 0.006, zFace + 0.004));
      }
    }
  };

  // 3. Cascading Battered WHITE PALACE (白宫 · Potrang Karpo) Tiers
  const whiteBlocks: Array<[number, number, number, number, number, number, number, number]> = [
    // [cx, cz, w, d, y0, h, winRows, winCols]
    [0.0, 0.22, 5.90, 1.85, 0.88, 1.08, 3, 14], // Great lower white fortress podium
    [-2.15, -0.08, 2.35, 1.65, 1.48, 1.24, 4, 6], // Western White Monastery wing (扎厦)
    [2.12, -0.05, 2.42, 1.72, 1.48, 1.38, 4, 7], // Eastern White Palace main residence (东白宫)
    [-2.85, -0.45, 1.35, 1.32, 1.95, 0.92, 3, 4], // Far-west bastion
    [2.92, -0.35, 1.28, 1.25, 1.92, 0.85, 3, 4], // Far-east bastion
    [0.0, -0.32, 4.30, 1.55, 1.80, 0.92, 3, 11], // Central White plinth beneath Red Palace & Deyangshar
  ];

  const ochreAccents: THREE.BufferGeometry[] = [];
  for (const [cx, cz, w, d, y0, h, rows, cols] of whiteBlocks) {
    whiteWalls.push(batteredBlock(cx, cz, w, d, y0, h, 0.085));
    const topW = w - h * 0.17;
    const topD = d - h * 0.17;
    // Signature dark maroon Pema-gye (边玛墙) crown frieze beneath cornice
    pemaBands.push(box(topW + 0.02, 0.11, topD + 0.02, cx, y0 + h - 0.05, cz));
    ochreAccents.push(box(topW + 0.05, 0.032, topD + 0.05, cx, y0 + h + 0.015, cz));
    addTibetanWindows(cx, cz + d / 2 - 0.04, y0 + 0.24, rows, cols, w * 0.78, (h - 0.34) / Math.max(1, rows));
  }

  // Iconic warm ochre-yellow central chapel block (措钦厦) flanking East White Palace
  const ochreBlocks: THREE.BufferGeometry[] = [
    batteredBlock(1.48, 0.42, 0.92, 0.78, 1.96, 0.98, 0.08),
  ];
  pemaBands.push(box(0.80, 0.10, 0.66, 1.48, 2.90, 0.42));
  addTibetanWindows(1.48, 0.42 + 0.36, 2.18, 3, 3, 0.56, 0.22);

  bunch(ctx, whitePalaceMat, whiteWalls, 'structure', [0, 0.32, 0]);
  bunch(ctx, ochreTrimMat, [...ochreAccents, ...ochreBlocks], 'facade', [0, 0.48, 0]);

  // 4. Towering Central RED PALACE (红宫 · Potrang Marpo)
  const redBlocks: THREE.BufferGeometry[] = [
    // Main colossal Red Palace fortress core
    batteredBlock(0.0, -0.36, 2.68, 1.48, 2.52, 1.38, 0.08),
    // Upper central sanctuary pavilion (西大殿 & 灵塔殿群)
    batteredBlock(-0.08, -0.42, 1.72, 1.15, 3.65, 0.52, 0.07),
    // Flanking elevated Red Palace side chapels
    batteredBlock(-1.42, -0.40, 0.82, 1.05, 2.52, 1.12, 0.08),
    batteredBlock(1.38, -0.38, 0.85, 1.05, 2.52, 1.08, 0.08),
  ];
  // Red Palace maroon Pema-gye friezes + gold roundel trims
  pemaBands.push(
    box(2.50, 0.13, 1.30, 0.0, 3.84, -0.36),
    box(1.66, 0.11, 1.10, -0.08, 4.13, -0.42),
    box(0.68, 0.10, 0.92, -1.42, 3.60, -0.40),
    box(0.71, 0.10, 0.92, 1.38, 3.56, -0.38),
  );
  addTibetanWindows(0.0, -0.36 + 0.72, 2.74, 4, 8, 2.15, 0.26);
  addTibetanWindows(-1.42, -0.40 + 0.50, 2.72, 3, 3, 0.48, 0.25);
  addTibetanWindows(1.38, -0.38 + 0.50, 2.72, 3, 3, 0.48, 0.25);

  bunch(ctx, redPalaceMat, redBlocks, 'facade', [0, 0.88, 0]);
  bunch(ctx, pemaFriezeMat, pemaBands, 'facade', [0, 0.78, 0]);
  bunch(ctx, windowFrameMat, winFrames, 'facade', [0, 0.56, 0], 'dark');
  bunch(ctx, windowGlowMat, winPanes, 'facade', [0, 0.56, 0], 'recess');

  // 5. Iconic Gilded Copper Roofs (金顶群) + Upturned Eaves & Golden Victory Banners (宝幢)
  const goldRoofs: THREE.BufferGeometry[] = [];
  const addGildedRoof = (cx: number, cz: number, yBase: number, w: number, d: number, h: number) => {
    // Full 4-sided sweeping concave pyramidal gilded Chinese-Tibetan hip-and-gable canopy
    const rFront = gridSurface(10, 6, (u, v) => {
      const s = u * 2 - 1;
      const x = s * THREE.MathUtils.lerp(w / 2, w * 0.30, v);
      const z = (d / 2) * (1 - v);
      const y = h * Math.pow(v, 1.48) + 0.048 * Math.pow(Math.abs(s), 2.5) * (1 - v);
      return [cx + x, yBase + y, cz + z];
    });
    const rBack = gridSurface(10, 6, (u, v) => {
      const s = u * 2 - 1;
      const x = -s * THREE.MathUtils.lerp(w / 2, w * 0.30, v);
      const z = -(d / 2) * (1 - v);
      const y = h * Math.pow(v, 1.48) + 0.048 * Math.pow(Math.abs(s), 2.5) * (1 - v);
      return [cx + x, yBase + y, cz + z];
    });
    const rRight = gridSurface(8, 6, (u, v) => {
      const s = u * 2 - 1;
      const x = THREE.MathUtils.lerp(w / 2, w * 0.30, v);
      const z = -s * (d / 2) * (1 - v);
      const y = h * Math.pow(v, 1.48) + 0.048 * Math.pow(Math.abs(s), 2.5) * (1 - v);
      return [cx + x, yBase + y, cz + z];
    });
    const rLeft = gridSurface(8, 6, (u, v) => {
      const s = u * 2 - 1;
      const x = -THREE.MathUtils.lerp(w / 2, w * 0.30, v);
      const z = s * (d / 2) * (1 - v);
      const y = h * Math.pow(v, 1.48) + 0.048 * Math.pow(Math.abs(s), 2.5) * (1 - v);
      return [cx + x, yBase + y, cz + z];
    });
    goldRoofs.push(
      rFront,
      rBack,
      rRight,
      rLeft,
      box(w * 0.90, 0.045, d * 0.90, cx, yBase, cz),
      box(w * 0.64, 0.06, 0.068, cx, yBase + h + 0.025, cz),
      cylinder(0.036, 0.015, 0.20, cx, yBase + h + 0.04, cz, 10),
      cylinder(0.025, 0.012, 0.14, cx - w * 0.28, yBase + h + 0.04, cz, 8),
      cylinder(0.025, 0.012, 0.14, cx + w * 0.28, yBase + h + 0.04, cz, 8),
    );
  };

  // 7 shimmering golden roofs crowning the Red Palace Stupa Halls
  addGildedRoof(-0.08, -0.42, 4.18, 1.18, 0.78, 0.29); // Supreme central gilded canopy
  addGildedRoof(-0.92, -0.38, 3.92, 0.74, 0.56, 0.22);
  addGildedRoof(0.84, -0.38, 3.92, 0.74, 0.56, 0.22);
  addGildedRoof(-1.42, -0.40, 3.65, 0.62, 0.52, 0.20);
  addGildedRoof(1.38, -0.38, 3.62, 0.62, 0.52, 0.20);
  addGildedRoof(-0.46, -0.18, 3.90, 0.54, 0.44, 0.18);
  addGildedRoof(0.42, -0.18, 3.90, 0.54, 0.44, 0.18);

  // Decorative gilded roundel plaques along the Red Palace Pema-gye frieze
  for (let i = -4; i <= 4; i++) {
    goldRoofs.push(
      new THREE.CylinderGeometry(0.048, 0.048, 0.025, 12)
        .rotateX(Math.PI / 2)
        .translate(i * 0.27, 3.84, 0.30),
    );
  }
  bunch(ctx, goldRoofMat, goldRoofs, 'crown', [0, 1.75, 0], 'accent');
}

/* ============================================================================
 * 18. PETRONAS TWIN TOWERS (吉隆坡双子塔 · Kuala Lumpur, Malaysia)
 * Authentic 451.9m César Pelli 8-pointed Islamic Rub el Hizb star-plan towers:
 * - True 16-faceted Rub el Hizb star floorplan (8 sharp 90° corners alternating
 *   with 8 semicircular recessed bays) — zero fake cylinders!
 * - Brushed stainless-steel horizontal sunshade ribbons wrapping every tier +
 *   reflective turquoise-silver low-E glazing.
 * - Authentic side cylindrical Bustle Annex Towers (副塔) clinging to each outer
 *   flank up to Floor 44.
 * - 5 progressive stepped setbacks, conical ringed steel crowns & 73.5m needle spires.
 * - World-famous Floors 41–42 Double-Deck Skybridge supported by hinged V-arch steel legs!
 * ============================================================================ */

function rubElHizbPlan(radius: number): Plan[] {
  // Exact Petronas Towers plan: 8 sharp 90° points at angles k*PI/4 + 8 circular lobe bulges between them
  const pts: Plan[] = [];
  const points = 8;
  for (let i = 0; i < points; i++) {
    const aTip = (i * TAU) / points + Math.PI / 8;
    const aNext = ((i + 1) * TAU) / points + Math.PI / 8;
    const aMid = (aTip + aNext) / 2;
    // Sharp 90° Islamic star corner
    pts.push([Math.cos(aTip) * radius, Math.sin(aTip) * radius]);
    // Recessed notch stepping into semicircular curved bay lobe
    const notchA1 = aTip + (aMid - aTip) * 0.36;
    const notchA2 = aNext - (aNext - aMid) * 0.36;
    pts.push(
      [Math.cos(notchA1) * radius * 0.855, Math.sin(notchA1) * radius * 0.855],
      [Math.cos(aMid) * radius * 0.945, Math.sin(aMid) * radius * 0.945],
      [Math.cos(notchA2) * radius * 0.855, Math.sin(notchA2) * radius * 0.855],
    );
  }
  return pts;
}

export function buildPetronasTowers(ctx: ArchitectureBuilderContext) {
  const steelMat = pbrMat(ctx, {
    color: 0xd6dde4,
    roughness: 0.24,
    metalness: 0.88,
    surface: 'brushedMetal',
  });
  const brightSteelMat = pbrMat(ctx, {
    color: 0xeaf0f6,
    roughness: 0.18,
    metalness: 0.94,
    surface: 'brushedMetal',
  });
  const glassMat = ctx.registerNightGlow(
    pbrMat(ctx, {
      color: 0x3b6578,
      roughness: 0.10,
      metalness: 0.16,
      surface: 'architecturalGlass',
      clearcoat: 0.94,
      clearcoatRoughness: 0.06,
    }),
    0xa9dcff,
    0.72,
    0.04,
  );
  const podiumStoneMat = stone(ctx, 0xc9c6bf, 0.72, 0.0, 'masonry');
  const poolWaterMat = pbrMat(ctx, {
    color: 0x164152,
    roughness: 0.07,
    metalness: 0.04,
    surface: 'water',
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  // 1. Suria KLCC Crescent Podium, Esplanade Plaza & Reflecting Pool
  const podiumParts: THREE.BufferGeometry[] = [
    footprint(roundedRectPlan(4.55, 2.55, 0.65, 6), 0, 0.12),
    // Suria KLCC central curved podium link + twin circular tower entry lobbies
    footprint(roundedRectPlan(3.82, 1.56, 0.48, 6), 0.12, 0.34),
    cylinder(0.76, 0.74, 0.42, -1.06, 0.12, 0, 32),
    cylinder(0.76, 0.74, 0.42, 1.06, 0.12, 0, 32),
  ];
  const poolParts: THREE.BufferGeometry[] = [
    box(2.35, 0.025, 0.48, 0, 0.135, 0.95),
  ];
  bunch(ctx, podiumStoneMat, podiumParts, 'foundation', [0, -0.35, 0]);
  bunch(ctx, poolWaterMat, poolParts, 'foundation', [0, -0.35, 0], 'glazing');

  // 2. Twin 88-Story Rub el Hizb Star Towers (Center-to-center spacing = 2.12 units, height = 8.22 units)
  const towerSpacing = 1.06;
  const tiers: Array<{ y0: number; h: number; r: number; bands: number; layer: ArchLayer; liftY: number }> = [
    { y0: 0.46, h: 4.18, r: 0.56, bands: 24, layer: 'structure', liftY: 0.32 }, // Floors 1–60
    { y0: 4.64, h: 0.92, r: 0.47, bands: 6, layer: 'facade', liftY: 0.95 },    // Floors 60–73
    { y0: 5.56, h: 0.62, r: 0.38, bands: 4, layer: 'facade', liftY: 1.35 },    // Floors 73–82
    { y0: 6.18, h: 0.34, r: 0.29, bands: 3, layer: 'crown', liftY: 1.72 },     // Floors 82–85
  ];

  for (const side of [-1, 1]) {
    const tx = side * towerSpacing;
    const xExplode = side * 0.35;

    for (const tier of tiers) {
      const starGlassPlan = rubElHizbPlan(tier.r * 0.96);
      const starRibbonPlan = rubElHizbPlan(tier.r * 1.03);
      const glassGeo = footprint(starGlassPlan, tier.y0, tier.h).translate(tx, 0, 0);
      const steelParts: THREE.BufferGeometry[] = [];

      // Signature horizontal stainless-steel visor ribbons wrapping the star contour
      for (let b = 0; b <= tier.bands; b++) {
        const by = tier.y0 + (b / tier.bands) * tier.h;
        steelParts.push(footprint(starRibbonPlan, by - 0.018, 0.036).translate(tx, 0, 0));
      }
      // 8 crisp vertical stainless-steel spine fins along the 8 sharp Islamic star tips
      for (let k = 0; k < 8; k++) {
        const a = (k * TAU) / 8 + Math.PI / 8;
        const fx = tx + Math.cos(a) * tier.r * 1.01;
        const fz = Math.sin(a) * tier.r * 1.01;
        steelParts.push(box(0.036, tier.h, 0.036, fx, tier.y0 + tier.h / 2, fz));
      }
      // Setback parapet cap ring
      steelParts.push(footprint(starRibbonPlan, tier.y0 + tier.h - 0.04, 0.055).translate(tx, 0, 0));

      bunch(ctx, glassMat, [glassGeo], tier.layer, [xExplode, tier.liftY, 0], 'glazing');
      bunch(ctx, steelMat, steelParts, tier.layer, [xExplode, tier.liftY, 0]);
    }

    // Authentic Side Bustle Annex Tower (副塔, attached to outer flank ±X, rising to ~Floor 44)
    const bx = tx + side * 0.56;
    const bustleGlass: THREE.BufferGeometry[] = [
      cylinder(0.26, 0.25, 2.75, bx, 0.46, 0, 20),
      cylinder(0.20, 0.19, 0.42, bx, 3.21, 0, 20),
      cylinder(0.14, 0.12, 0.26, bx, 3.63, 0, 18),
    ];
    const bustleSteel: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 16; i++) {
      const y = 0.46 + (i / 16) * 2.75;
      bustleSteel.push(cylinder(0.275, 0.275, 0.032, bx, y, 0, 20));
    }
    bustleSteel.push(
      cylinder(0.215, 0.215, 0.035, bx, 3.40, 0, 20),
      cylinder(0.155, 0.155, 0.035, bx, 3.63, 0, 18),
      // Bustle conical steel cap & mini finial
      lathe([[0.13, 0], [0.06, 0.22], [0.008, 0.44]], bx, 3.89, 0, 16),
    );
    bunch(ctx, glassMat, bustleGlass, 'structure', [xExplode * 1.4, 0.45, 0], 'glazing');
    bunch(ctx, steelMat, bustleSteel, 'structure', [xExplode * 1.4, 0.45, 0]);

    // Tapered Conical Steel-and-Glass Crown (Floors 85–88) + 73.5m Ring-Ball Pinnacle Spire!
    const crownY = 6.52;
    const crownGlass: THREE.BufferGeometry[] = [
      cylinder(0.27, 0.11, 0.58, tx, crownY, 0, 16),
    ];
    const pinnacleParts: THREE.BufferGeometry[] = [];
    // Stepped concentric louvered steel crown rings
    for (let r = 0; r < 6; r++) {
      const t = r / 5;
      const rad = THREE.MathUtils.lerp(0.295, 0.125, t);
      pinnacleParts.push(cylinder(rad, rad * 0.96, 0.038, tx, crownY + t * 0.56, 0, 16));
    }
    // Iconic Petronas ring-ball spire mast reaching y = 8.22
    const spireProfile: Plan[] = [
      [0.115, 0.0],
      [0.088, 0.26],
      [0.105, 0.30], // Lower stainless ring
      [0.062, 0.35],
      [0.044, 0.68],
      [0.066, 0.74], // Iconic pinnacle sphere/orb
      [0.032, 0.80],
      [0.018, 1.06],
      [0.006, 1.14],
    ];
    pinnacleParts.push(lathe(spireProfile, tx, crownY + 0.56, 0, 20));
    // Vertical crown lattice ribs
    for (let k = 0; k < 8; k++) {
      const a = (k * TAU) / 8;
      pinnacleParts.push(
        bar(
          [tx + Math.cos(a) * 0.28, crownY, Math.sin(a) * 0.28],
          [tx + Math.cos(a) * 0.11, crownY + 0.58, Math.sin(a) * 0.11],
          0.022,
          0.022,
        ),
      );
    }
    bunch(ctx, glassMat, crownGlass, 'crown', [xExplode, 2.25, 0], 'glazing');
    bunch(ctx, brightSteelMat, pinnacleParts, 'crown', [xExplode, 2.35, 0], 'accent');
  }

  // 3. World-Famous Floors 41–42 DOUBLE-DECK SKYBRIDGE (y = 3.24) + Hinged Parabolic V-Leg Steel Arch!
  const bridgeY = 3.24;
  const spanX = towerSpacing * 2 - 0.96; // clean bridge span between inner faces
  const bridgeSteel: THREE.BufferGeometry[] = [
    // Lower & upper bridge structural steel deck chords
    box(spanX + 0.24, 0.048, 0.30, 0, bridgeY - 0.12, 0),
    box(spanX + 0.24, 0.038, 0.28, 0, bridgeY + 0.01, 0),
    box(spanX + 0.24, 0.048, 0.30, 0, bridgeY + 0.14, 0),
    // Central hinged bearing saddle beneath Skybridge midpoint
    new THREE.CylinderGeometry(0.11, 0.11, 0.24, 16)
      .rotateX(Math.PI / 2)
      .translate(0, bridgeY - 0.22, 0),
  ];
  const bridgeGlass: THREE.BufferGeometry[] = [
    box(spanX + 0.12, 0.22, 0.25, 0, bridgeY + 0.01, 0),
  ];
  // Vertical window mullions along the Skybridge
  for (let i = -4; i <= 4; i++) {
    const mx = i * (spanX / 9);
    bridgeSteel.push(
      box(0.022, 0.26, 0.31, mx, bridgeY + 0.01, 0),
    );
  }
  // Iconic Three-Hinged Inverted-V Steel Arch Legs descending from bridge center to Floor 29 of both towers!
  const legAnchorY = 2.24;
  for (const side of [-1, 1]) {
    for (const zOff of [-0.095, 0.095]) {
      const pTop: Point = [side * 0.06, bridgeY - 0.14, zOff];
      const pBot: Point = [side * (towerSpacing - 0.44), legAnchorY, zOff * 1.15];
      bridgeSteel.push(bar(pTop, pBot, 0.056, 0.056));
    }
    // Cross-bracing tie bars linking the paired cylindrical arch legs
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      const lx = THREE.MathUtils.lerp(side * 0.06, side * (towerSpacing - 0.44), t);
      const ly = THREE.MathUtils.lerp(bridgeY - 0.14, legAnchorY, t);
      bridgeSteel.push(box(0.036, 0.036, 0.21, lx, ly, 0));
    }
  }
  bunch(ctx, brightSteelMat, bridgeSteel, 'facade', [0, 1.05, 0.55], 'accent');
  bunch(ctx, glassMat, bridgeGlass, 'facade', [0, 1.05, 0.55], 'glazing');
}
