import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, sphere, stone, type Point } from '../engine/architecturalGeometry';

/**
 * 27. HALL OF SUPREME HARMONY (故宫太和殿)
 * Official Palace Museum (故宫博物院) published dimensions:
 * - Plan: 11 bays wide (63.96 m) × 5 bays deep (37.20 m)
 * - Hall body height: 26.92 m; 3-tier white marble Sumeru terrace (三台): 8.13 m
 * - Total height (ground to main roof ridge): 35.05 m
 * - Double-eave hip roof (重檐庑殿顶), 10 ridge beasts (十兽 + 骑凤仙人),
 *   grand 3-flight south ceremonial stairs with imperial dragon Danbi (御路丹陛),
 *   carved Sumeru balustrades with Chi-shou dragon spouts, multi-tier DouGong,
 *   projecting eaves & flying rafters (檐椽/飞椽), tile ends (瓦当/滴水),
 *   openwork lattice doors (隔扇门), bronze cauldrons/crane/turtle, sundial & Jialiang.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1).
 */
const UNIT = 0.1;
const TERRACE_H = 8.13 * UNIT; // 0.813
const TOTAL_H = 35.05 * UNIT;  // 3.505
const HALL_W = 63.96 * UNIT;   // 6.396
const HALL_D = 37.20 * UNIT;   // 3.720

type Batch = THREE.BufferGeometry[];

function evalHipRoofPoint(
  bottomW: number,
  bottomD: number,
  ridgeL: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  side: number,
  u: number,
  v: number,
  topD = 0.012,
): Point {
  const hw = bottomW / 2;
  const hd = bottomD / 2;
  const hr = ridgeL / 2;
  const yCurve = y0 + (y1 - y0) * Math.pow(v, 1.38) - sag * Math.sin(v * Math.PI) * (1 - 0.25 * v);
  const cornerFactor = Math.pow(Math.abs(u), 3.2) * Math.pow(1 - v, 2.4);
  const y = yCurve + cornerLift * cornerFactor;
  const flare = 1 + 0.028 * cornerFactor;

  if (side === 0 || side === 1) {
    const s = side === 0 ? 1 : -1;
    const halfSpanX = THREE.MathUtils.lerp(hw, hr, v);
    return [u * halfSpanX * flare, y, s * THREE.MathUtils.lerp(hd, topD * 0.5, v) * flare];
  }
  const s = side === 2 ? 1 : -1;
  const halfSpanZ = THREE.MathUtils.lerp(hd, topD * 0.5, v);
  return [s * THREE.MathUtils.lerp(hw, hr, v) * flare, y, u * halfSpanZ * flare];
}

function terraceDrainageCrown(
  w: number,
  d: number,
  zOff: number,
  edgeY: number,
  centerY: number,
): THREE.BufferGeometry {
  // A07 p.85: 台边 7.12 m, centre 8.13 m, "因有泛水". A07 has no slope plan, so this is a
  // deliberately schematic four-sided linear crown (centre high -> top-tier edge low).
  const hw = w / 2;
  const hd = d / 2;
  const corners: Array<[number, number]> = [
    [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd],
  ];
  const positions: number[] = [0, centerY, zOff];
  const indices: number[] = [];
  for (let e = 0; e < 4; e++) {
    const a = corners[e];
    const b = corners[(e + 1) % 4];
    const base = positions.length / 3;
    positions.push(a[0], edgeY, a[1] + zOff, b[0], edgeY, b[1] + zOff);
    indices.push(0, base + 1, base);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function hipRoofSurface(
  bottomW: number,
  bottomD: number,
  ridgeL: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  topD = 0.012,
): THREE.BufferGeometry {
  const uSteps = 22;
  const vSteps = 10;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let side = 0; side < 4; side++) {
    const baseVertex = positions.length / 3;
    const cols = side < 2 ? uSteps : Math.max(12, Math.round(uSteps * 0.65));
    for (let iu = 0; iu <= cols; iu++) {
      const u = (iu / cols) * 2 - 1;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        positions.push(...evalHipRoofPoint(bottomW, bottomD, ridgeL, y0, y1, sag, cornerLift, side, u, v, topD));
      }
    }
    const stride = vSteps + 1;
    const flip = side === 0 || side === 3;
    for (let iu = 0; iu < cols; iu++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const a = baseVertex + iu * stride + iv;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        if (flip) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildHallOfSupremeHarmony(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xe4ded2, 0.68, 0.0, 'marble');
  const marbleWaist = stone(ctx, 0xc7beb0, 0.78, 0.0, 'masonry');
  const paving = stone(ctx, 0xa8a095, 0.88, 0.0, 'masonry');
  const crimson = stone(ctx, 0x8e261c, 0.44, 0.0, 'lacquer');
  const darkWood = stone(ctx, 0x4b2217, 0.64, 0.0, 'timber');
  const interiorDark = stone(ctx, 0x241712, 0.90, 0.0, 'timber');
  const goldTile = stone(ctx, 0xc0831e, 0.39, 0.04, 'glazedCeramic');
  const goldRidge = stone(ctx, 0xdb9c24, 0.36, 0.05, 'glazedCeramic');
  const paintedBlue = stone(ctx, 0x1d4b7a, 0.50, 0.0, 'lacquer');
  const paintedGreen = stone(ctx, 0x1f6250, 0.52, 0.0, 'lacquer');
  const bronze = stone(ctx, 0x5c4f3a, 0.34, 0.78, 'bronze');
  const gilt = stone(ctx, 0xe2b546, 0.22, 0.90, 'gildedMetal');
  const warmGlow = stone(ctx, 0x4d3724, 0.26, 0.12, 'architecturalGlass');

  const add = (
    id: string,
    parts: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    lift: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, parts, layer, lift, appearance);
    if (mesh) mesh.name = `hall-of-supreme-harmony:${id}`;
    return mesh;
  };

  // Courtyard stone paving apron grounded at y=0 with subtle flagstone border strips
  const apronParts: Batch = [
    box(9.70, 0.04, 8.20, 0, 0.02, 0.25),
    box(1.60, 0.048, 2.20, 0, 0.024, 3.15), // Imperial ceremonial axis pathway (御道)
  ];
  add('c01-courtyard-apron', apronParts, paving, 'foundation', [0, -0.35, 0]);

  // 1. THREE-TIER WHITE MARBLE SUMERU TERRACE (汉白玉三层须弥座台基, total 8.13 m)
  const tierH = TERRACE_H / 3;
  const tiers = [
    { w: 8.56, d: 6.18, zOff: 0.20 },
    { w: 7.80, d: 5.34, zOff: 0.16 },
    { w: 7.04, d: 4.50, zOff: 0.12 },
  ];
  // A07 第85页：台边高7.12m（因有泛水），中心高8.13m。顶层台面用最简四向线性泛水：
  // 台心 0.813 → 顶层台边 0.712。A07 未给坡向线/分段，四向坡是示意，不是实测剖面。
  const TOP_TIER_EDGE_Y = TERRACE_H - 0.101;
  const topTierHalfW = (tiers[2].w + 0.03) / 2;
  const topTierHalfD = (tiers[2].d + 0.03) / 2;
  const terraceTopAt = (x: number, z: number) =>
    TERRACE_H - (TERRACE_H - TOP_TIER_EDGE_Y) *
      Math.min(1, Math.max(Math.abs(x) / topTierHalfW, Math.abs(z - tiers[2].zOff) / topTierHalfD));

  const platformStone: Batch = [];
  const platformWaist: Batch = [];
  const balustrades: Batch = [];
  const drains: Batch = [];
  const stairTreads: Batch = [];
  const stairCheeks: Batch = [];
  const danbiSlabs: Batch = [];

  for (let i = 0; i < 3; i++) {
    const { w, d, zOff } = tiers[i];
    const y0 = i * tierH;
    // The top tier rim is 7.12 m (A07); the 8.13 m centre is restored by the drainage crown below.
    const tierHSpan = i === 2 ? TOP_TIER_EDGE_Y - y0 : tierH;
    const y1 = y0 + tierHSpan;
    // Authentic stepped Sumeru base (圭脚 -> 下枋 -> 下枭 -> 束腰 -> 上枭 -> 上枋 -> 压面石)
    platformStone.push(
      box(w + 0.04, tierHSpan * 0.14, d + 0.04, 0, y0 + tierHSpan * 0.07, zOff),
      box(w - 0.02, tierHSpan * 0.12, d - 0.02, 0, y0 + tierHSpan * 0.20, zOff),
      box(w - 0.02, tierHSpan * 0.12, d - 0.02, 0, y1 - tierHSpan * 0.20, zOff),
      box(w + 0.03, tierHSpan * 0.14, d + 0.03, 0, y1 - tierHSpan * 0.07, zOff),
    );
    // Recessed Sumeru waist (束腰) with projecting vertical corner & rhythmic pilaster piers (间柱)
    platformWaist.push(box(w - 0.15, tierHSpan * 0.48, d - 0.15, 0, y0 + tierHSpan * 0.50, zOff));
    const pierColsX = 14 - i;
    for (let pxIdx = 0; pxIdx <= pierColsX; pxIdx++) {
      const px = THREE.MathUtils.lerp(-w / 2 + 0.08, w / 2 - 0.08, pxIdx / pierColsX);
      platformStone.push(
        box(0.042, tierHSpan * 0.48, 0.035, px, y0 + tierHSpan * 0.50, zOff + d / 2 - 0.065),
        box(0.042, tierHSpan * 0.48, 0.035, px, y0 + tierHSpan * 0.50, zOff - d / 2 + 0.065),
      );
    }

    // Perimeter marble balustrades (云龙望柱 + 寻杖 + 华板 + 地栿) and sculpted dragon-head waterspouts (螭首)
    const hw = w / 2 - 0.08;
    const hd = d / 2 - 0.08;
    const postH = 0.14;
    const addRailRun = (x0: number, z0: number, x1: number, z1: number, count: number, outX: number, outZ: number) => {
      for (let k = 0; k <= count; k++) {
        const t = k / count;
        const px = THREE.MathUtils.lerp(x0, x1, t);
        const pz = THREE.MathUtils.lerp(z0, z1, t);
        // Sculpted Wangzhu post with stepped base, shaft, lotus collar, and cloud-dragon finial
        balustrades.push(
          box(0.046, 0.024, 0.046, px, y1 + 0.012, pz),
          box(0.034, postH, 0.034, px, y1 + postH / 2 + 0.01, pz),
          cylinder(0.024, 0.020, 0.018, px, y1 + postH + 0.008, pz, 8),
          sphere(0.018, px, y1 + postH + 0.030, pz, 8, 6),
        );
        // Multi-part sculpted dragon-head drain spout (螭首: neck, projecting head, open mouth snout)
        drains.push(
          box(outX ? 0.095 : 0.030, 0.028, outZ ? 0.095 : 0.030, px + outX * 0.075, y1 - 0.036, pz + outZ * 0.075),
          box(outX ? 0.042 : 0.036, 0.036, outZ ? 0.042 : 0.036, px + outX * 0.130, y1 - 0.030, pz + outZ * 0.130),
          box(outX ? 0.028 : 0.024, 0.014, outZ ? 0.028 : 0.024, px + outX * 0.155, y1 - 0.042, pz + outZ * 0.155),
        );
        if (k < count) {
          const nx = THREE.MathUtils.lerp(x0, x1, (k + 1) / count);
          const nz = THREE.MathUtils.lerp(z0, z1, (k + 1) / count);
          const mx = (px + nx) / 2;
          const mz = (pz + nz) / 2;
          const len = Math.hypot(nx - px, nz - pz);
          const isX = Math.abs(nx - px) > Math.abs(nz - pz);
          // Ground sill (地栿), recessed relief panel (栏板), carved boss, middle rail & top handrail (寻杖)
          balustrades.push(
            box(isX ? len : 0.038, 0.018, isX ? 0.038 : len, mx, y1 + 0.009, mz),
            box(isX ? len - 0.03 : 0.018, 0.068, isX ? 0.018 : len - 0.03, mx, y1 + 0.054, mz),
            box(isX ? len * 0.56 : 0.026, 0.038, isX ? 0.026 : len * 0.56, mx, y1 + 0.054, mz),
            box(isX ? len : 0.032, 0.018, isX ? 0.032 : len, mx, y1 + 0.112, mz),
          );
        }
      }
    };

    const sz = zOff + hd;
    addRailRun(-hw, sz, -2.44, sz, 4, 0, 1);
    addRailRun(-1.90, sz, -0.70, sz, 4, 0, 1);
    addRailRun(0.70, sz, 1.90, sz, 4, 0, 1);
    addRailRun(2.44, sz, hw, sz, 4, 0, 1);
    const nz = zOff - hd;
    addRailRun(-hw, nz, -0.46, nz, 10, 0, -1);
    addRailRun(0.46, nz, hw, nz, 10, 0, -1);
    addRailRun(-hw, nz, -hw, zOff - 0.34, 6, -1, 0);
    addRailRun(-hw, zOff + 0.34, -hw, sz, 6, -1, 0);
    addRailRun(hw, nz, hw, zOff - 0.34, 6, 1, 0);
    addRailRun(hw, zOff + 0.34, hw, sz, 6, 1, 0);

    // Grand South Central Ceremonial Staircase (三出陛) + Flanking & Cardinal Stairs
    // Per-direction run lengths fit strictly inside each lower tier's apron (0.46 S / 0.38 N / 0.38 E&W)
    // so upper stairs never overhang or collide with lower balustrades.
    const stepsPerTier = i === 0 ? 23 : 9; // A08: 下重23级、中上二重各9级
    const southRunLen = i === 0 ? 0.42 : 0.35;
    const northRunLen = i === 0 ? 0.36 : 0.29;
    const sideRunLen = i === 0 ? 0.36 : 0.29;
    const zInner = zOff + d / 2 - 0.01;
    const zOuter = zInner + southRunLen;
    const nIn = zOff - d / 2 + 0.01;
    const nOut = nIn - northRunLen;
    const southStepD = southRunLen / stepsPerTier;
    const northStepD = northRunLen / stepsPerTier;
    for (let s = 0; s < stepsPerTier; s++) {
      const sh = ((s + 1) / stepsPerTier) * tierHSpan;
      const cz = zOuter - (s + 0.5) * southStepD;
      stairTreads.push(
        box(0.36, sh, southStepD + 0.004, -0.46, y0 + sh / 2, cz),
        box(0.36, sh, southStepD + 0.004, 0.46, y0 + sh / 2, cz),
        box(0.44, sh, southStepD + 0.004, -2.17, y0 + sh / 2, cz),
        box(0.44, sh, southStepD + 0.004, 2.17, y0 + sh / 2, cz),
      );
      const ncz = nOut + (s + 0.5) * northStepD;
      stairTreads.push(box(0.76, sh, northStepD + 0.004, 0, y0 + sh / 2, ncz));
    }

    // Central carved cloud-and-dragon Danbi stone slab (御路丹陛) seated cleanly over the terrace rim
    danbiSlabs.push(
      bar([0, y0 + 0.032, zOuter + 0.015], [0, y1 + 0.012, zInner - 0.03], 0.44, 0.058),
      bar([-0.19, y0 + 0.056, zOuter + 0.015], [-0.19, y1 + 0.036, zInner - 0.03], 0.034, 0.024),
      bar([0.19, y0 + 0.056, zOuter + 0.015], [0.19, y1 + 0.036, zInner - 0.03], 0.034, 0.024),
    );
    // 御路丹陛：石面通长浮雕（《清稗类钞》/实景：蟠龙、升龙、流云、海水江崖）。
    // 连续起伏的蟠龙身沿坡面由南向北盘升，配龙首、龙尾、云卷与坡脚海水江崖纹。
    const danbiSurfaceY = (z: number) => {
      const t = (z - (zOuter + 0.015)) / (zInner - 0.03 - (zOuter + 0.015));
      return THREE.MathUtils.lerp(y0 + 0.032, y1 + 0.012, t) + 0.026;
    };
    const reliefPoints: Point[] = [];
    for (let s = 0; s <= 14; s++) {
      const t = s / 14;
      const sway = Math.sin(t * Math.PI * 2.2) * (1 - 0.35 * t);
      reliefPoints.push([
        0.135 * sway,
        danbiSurfaceY(THREE.MathUtils.lerp(zOuter, zInner, t)),
        THREE.MathUtils.lerp(zOuter, zInner, t),
      ]);
    }
    for (let s = 0; s < reliefPoints.length - 1; s++) {
      danbiSlabs.push(bar(reliefPoints[s], reliefPoints[s + 1], 0.044, 0.020));
    }
    const reliefHead = reliefPoints[reliefPoints.length - 1];
    const reliefTail = reliefPoints[0];
    danbiSlabs.push(
      sphere(0.030, reliefHead[0], reliefHead[1] + 0.010, reliefHead[2], 8, 6),
      bar([reliefHead[0] - 0.026, reliefHead[1] + 0.018, reliefHead[2]],
        [reliefHead[0] - 0.048, reliefHead[1] + 0.040, reliefHead[2] - 0.01], 0.010, 0.012),
      bar([reliefHead[0] + 0.026, reliefHead[1] + 0.018, reliefHead[2]],
        [reliefHead[0] + 0.048, reliefHead[1] + 0.042, reliefHead[2] - 0.01], 0.010, 0.012),
      bar([reliefTail[0], reliefTail[1], reliefTail[2]],
        [reliefTail[0] + 0.05, reliefTail[1] - 0.004, reliefTail[2] + 0.02], 0.030, 0.018),
    );
    // 云卷（每层三组）与坡脚海水江崖（三层 V 形水纹）
    for (let c = 0; c < 3; c++) {
      const ct = 0.18 + c * 0.28;
      const cz = THREE.MathUtils.lerp(zOuter, zInner, ct);
      const cy = danbiSurfaceY(cz) + 0.006;
      const sx = c % 2 === 0 ? 1 : -1;
      danbiSlabs.push(
        sphere(0.018, sx * 0.148, cy, cz, 8, 6),
        box(0.052, 0.014, 0.018, sx * 0.118, cy - 0.004, cz + 0.014),
        sphere(0.012, sx * 0.100, cy, cz - 0.012, 6, 5),
      );
    }
    for (let w = 0; w < 3; w++) {
      const wz = zOuter + 0.030 + w * 0.045;
      const wy = danbiSurfaceY(wz) + 0.004;
      danbiSlabs.push(
        bar([-0.13, wy, wz], [0, wy + 0.022, wz], 0.012, 0.018),
        bar([0.13, wy, wz], [0, wy + 0.022, wz], 0.012, 0.018),
      );
    }

    for (const cx of [-0.66, -0.26, 0.26, 0.66, -2.41, -1.93, 1.93, 2.41]) {
      stairCheeks.push(
        bar([cx, y0 + 0.04, zOuter], [cx, y1 + 0.04, zInner], 0.048, 0.078),
        bar([cx, y0 + 0.125, zOuter], [cx, y1 + 0.125, zInner], 0.038, 0.034),
        box(0.062, 0.155, 0.062, cx, y0 + 0.078, zOuter),
        sphere(0.024, cx, y0 + 0.172, zOuter, 8, 6),
      );
    }
    for (const cx of [-0.41, 0.41]) {
      stairCheeks.push(
        bar([cx, y0 + 0.04, nOut], [cx, y1 + 0.04, nIn], 0.048, 0.078),
        bar([cx, y0 + 0.125, nOut], [cx, y1 + 0.125, nIn], 0.038, 0.034),
        box(0.06, 0.15, 0.06, cx, y0 + 0.075, nOut),
      );
    }
    const sideStepD = sideRunLen / stepsPerTier;
    for (const side of [-1, 1]) {
      const xInner = side * (w / 2 - 0.01);
      const xOuter = xInner + side * sideRunLen;
      for (let s = 0; s < stepsPerTier; s++) {
        const sh = ((s + 1) / stepsPerTier) * tierHSpan;
        const cx = xOuter - side * (s + 0.5) * sideStepD;
        stairTreads.push(box(sideStepD + 0.004, sh, 0.58, cx, y0 + sh / 2, zOff));
      }
      for (const dz of [-0.31, 0.31]) {
        stairCheeks.push(
          bar([xOuter, y0 + 0.04, zOff + dz], [xInner, y1 + 0.04, zOff + dz], 0.048, 0.078),
          bar([xOuter, y0 + 0.125, zOff + dz], [xInner, y1 + 0.125, zOff + dz], 0.038, 0.034),
          box(0.06, 0.15, 0.06, xOuter, y0 + 0.075, zOff + dz),
        );
      }
    }
  }

  // Restore the 8.13 m centre above the 7.12 m top-tier rim: schematic four-sided 泛水 crown.
  platformStone.push(
    terraceDrainageCrown(tiers[2].w + 0.03, tiers[2].d + 0.03, tiers[2].zOff, TOP_TIER_EDGE_Y, TERRACE_H),
  );

  const terraceMesh = add('c01-three-tier-marble-terrace', platformStone, marble, 'foundation', [0, -0.25, 0]);
  if (terraceMesh) {
    terraceMesh.userData.tierCount = 3;
    terraceMesh.userData.terraceHeightM = 8.13;
    terraceMesh.userData.terraceEdgeHeightM = 7.12;
    terraceMesh.userData.terraceTopSlope =
      'schematic four-sided drainage crown: centre 8.13 m -> top-tier rim 7.12 m (A07 gives no slope plan)';
    terraceMesh.userData.tierWidthsM = tiers.map((tier) => tier.w * 10);
    terraceMesh.userData.tierDepthsM = tiers.map((tier) => tier.d * 10);
  }
  add('c01-sumeru-terrace-waists', platformWaist, marbleWaist, 'foundation', [0, -0.25, 0]);
  add('c02-marble-balustrades', balustrades, marble, 'foundation', [0, -0.15, 0]);
  add('c02-dragon-waterspouts', drains, marbleWaist, 'foundation', [0, -0.15, 0]);
  const stairMesh = add('c03-ceremonial-stair-treads', stairTreads, marble, 'foundation', [0, -0.2, 0]);
  if (stairMesh) {
    // Three ceremonial stair groups on the south face: the central 御路丹陛 flanked by two
    // flights (one group), plus the east and west lateral flights.
    stairMesh.userData.southCeremonialStairGroups = 3;
    stairMesh.userData.southStairFlightCount = 4;
    stairMesh.userData.stepRisersPerTier = [23, 9, 9];
    stairMesh.userData.tierCount = 3;
  }
  add('c03-stair-cheeks', stairCheeks, marbleWaist, 'foundation', [0, -0.2, 0]);
  add('c03-imperial-danbi-ramps', danbiSlabs, marbleWaist, 'foundation', [0, -0.18, 0]);

  // Terrace ceremonial furnishings (official Palace Museum record):
  // 1) 18 Tripod bronze incense burners (铜鼎), 2) Bronze crane (铜鹤) & bronze turtle (铜龟),
  // 3) East Sundial (日晷) & West Jialiang grain measure (嘉量), 4) Gilded fire water vats (鎏金铜缸)
  const terraceVessels: Batch = [];
  const bronzeCranes: Batch = [];
  const bronzeTurtles: Batch = [];
  const terraceGiltVats: Batch = [];
  const vesselPedestals: Batch = [];
  const sundialParts: Batch = [];
  const sundialNeedle: Batch = [];
  const jialiangParts: Batch = [];

  // 18 tripod bronze incense burners, nine on each side of the central ceremonial stair,
  // along the south edge of the Moon Terrace. Each stands on a round carved stone base
  // about 0.6 m high and reaches about 2.3 m above the terrace.
  for (const sx of [-1, 1]) {
    // Rows are kept clear of the three stair openings: five on the inner rail run,
    // four on the outer rail run, nine per side.
    const tripodX = [0.82, 1.06, 1.30, 1.54, 1.78, 2.53, 2.78, 3.03, 3.28];
    for (let i = 0; i < tripodX.length; i++) {
      const px = sx * tripodX[i];
      const pz = 2.17;
      const pedestalBaseY = terraceTopAt(px, pz);
      vesselPedestals.push(
        cylinder(0.062, 0.060, 0.014, px, pedestalBaseY, pz, 16),
        cylinder(0.048, 0.058, 0.046, px, pedestalBaseY + 0.014, pz, 16),
      );
      const footY = pedestalBaseY + 0.060;
      for (let leg = 0; leg < 3; leg++) {
        const la = (leg / 3) * Math.PI * 2;
        terraceVessels.push(
          cylinder(0.010, 0.008, 0.042, px + Math.cos(la) * 0.030, footY, pz + Math.sin(la) * 0.030, 6),
        );
      }
      terraceVessels.push(
        cylinder(0.044, 0.050, 0.062, px, footY + 0.040, pz, 12),
        box(0.124, 0.014, 0.016, px, footY + 0.112, pz), // twin ear handles
        sphere(0.030, px, footY + 0.116, pz, 10, 8),
        cylinder(0.010, 0.004, 0.030, px, footY + 0.143, pz, 6),
      );
    }
  }

  for (const sx of [-1, 1]) {
    // Iconic bronze Crane (铜鹤, inner) & bronze Turtle (铜龟, outer) flanking the central steps.
    const craneX = sx * 0.84;
    const craneZ = 1.76;
    const craneBaseY = terraceTopAt(craneX, craneZ);
    vesselPedestals.push(
      cylinder(0.058, 0.062, 0.012, craneX, craneBaseY, craneZ, 16),
      cylinder(0.042, 0.055, 0.090, craneX, craneBaseY + 0.012, craneZ, 16),
      cylinder(0.062, 0.062, 0.012, craneX, craneBaseY + 0.102, craneZ, 16),
    );
    const craneY = craneBaseY + 0.114;
    bronzeCranes.push(
      cylinder(0.006, 0.007, 0.080, craneX - 0.013, craneY, craneZ, 6),
      cylinder(0.006, 0.007, 0.080, craneX + 0.013, craneY, craneZ, 6),
      new THREE.SphereGeometry(0.032, 10, 8)
        .scale(1.3, 0.9, 0.95)
        .translate(craneX, craneY + 0.098, craneZ - 0.006),
      bar([craneX, craneY + 0.100, craneZ - 0.026], [craneX, craneY + 0.070, craneZ - 0.060], 0.026, 0.010),
      bar([craneX, craneY + 0.104, craneZ + 0.012], [craneX, craneY + 0.190, craneZ + 0.006], 0.016, 0.014),
      bar([craneX, craneY + 0.190, craneZ + 0.006], [craneX, craneY + 0.250, craneZ + 0.026], 0.012, 0.011),
      sphere(0.014, craneX, craneY + 0.258, craneZ + 0.032, 8, 6),
      bar([craneX, craneY + 0.258, craneZ + 0.038], [craneX, craneY + 0.254, craneZ + 0.074], 0.008, 0.008),
    );

    const turtleX = sx * 1.48;
    const turtleZ = 1.76;
    const turtleBaseY = terraceTopAt(turtleX, turtleZ);
    vesselPedestals.push(
      cylinder(0.066, 0.070, 0.012, turtleX, turtleBaseY, turtleZ, 16),
      cylinder(0.048, 0.062, 0.090, turtleX, turtleBaseY + 0.012, turtleZ, 16),
      cylinder(0.070, 0.070, 0.012, turtleX, turtleBaseY + 0.102, turtleZ, 16),
    );
    const turtleY = turtleBaseY + 0.114;
    bronzeTurtles.push(
      new THREE.SphereGeometry(0.038, 10, 8)
        .scale(1.35, 0.72, 1.0)
        .translate(turtleX, turtleY + 0.050, turtleZ),
      new THREE.SphereGeometry(0.045, 10, 8)
        .scale(1.12, 0.62, 0.86)
        .translate(turtleX, turtleY + 0.076, turtleZ),
    );
    for (const lx of [-0.034, 0.034]) {
      for (const lz of [-0.020, 0.024]) {
        bronzeTurtles.push(
          cylinder(0.011, 0.009, 0.030, turtleX + lx, turtleY, turtleZ + lz, 6),
        );
      }
    }
    bronzeTurtles.push(
      bar([turtleX, turtleY + 0.075, turtleZ + 0.030], [turtleX, turtleY + 0.150, turtleZ + 0.058], 0.024, 0.026),
      sphere(0.022, turtleX, turtleY + 0.162, turtleZ + 0.062, 8, 6),
      bar([turtleX, turtleY + 0.162, turtleZ + 0.070], [turtleX, turtleY + 0.156, turtleZ + 0.098], 0.012, 0.012),
      bar([turtleX, turtleY + 0.045, turtleZ - 0.035], [turtleX, turtleY + 0.020, turtleZ - 0.070], 0.012, 0.012),
    );

    // Gilded copper fire-fighting water vats (鎏金铜缸) seated on stone pads.
    for (const gx of [2.98, 3.24]) {
      const vx = sx * gx;
      const vz = 1.76;
      // D-1 (r03 review): x=±2.98/±3.24, z=1.76 are inside the hall-plinth footprint
      // (x ±3.318, z ±1.980) whose paved top is 0.8675 (8.675 m). Seating the vats on the
      // lower sloped terrace buried them under that plinth. Seat all four on the plinth top.
      const hallPlinthTopY = TERRACE_H + 0.0545;
      const vatBaseY = Math.max(terraceTopAt(vx, vz), hallPlinthTopY);
      vesselPedestals.push(cylinder(0.068, 0.072, 0.035, vx, vatBaseY, vz, 12));
      terraceGiltVats.push(
        cylinder(0.056, 0.076, 0.065, vx, vatBaseY + 0.035, vz, 12),
        cylinder(0.076, 0.064, 0.045, vx, vatBaseY + 0.100, vz, 12),
      );
    }
  }

  // East Sundial (日晷, +X): a square-pillared marble stand with an equatorial dial.
  // Beijing latitude 39.92 deg => the dial plane makes 90 - 39.92 = 50.08 deg with the horizon.
  const sunX = 1.86;
  const sunZ = 1.76;
  const sunBaseY = terraceTopAt(sunX, sunZ);
  const dialTilt = THREE.MathUtils.degToRad(90 - 39.92);
  sundialParts.push(
    box(0.25, 0.026, 0.25, sunX, sunBaseY + 0.013, sunZ),
    box(0.20, 0.026, 0.20, sunX, sunBaseY + 0.039, sunZ),
    box(0.034, 0.120, 0.034, sunX - 0.066, sunBaseY + 0.112, sunZ),
    box(0.034, 0.120, 0.034, sunX + 0.066, sunBaseY + 0.112, sunZ),
    box(0.22, 0.028, 0.086, sunX, sunBaseY + 0.186, sunZ),
    box(0.105, 0.075, 0.105, sunX, sunBaseY + 0.236, sunZ),
    new THREE.CylinderGeometry(0.062, 0.062, 0.020, 24)
      .rotateX(dialTilt)
      .translate(sunX, sunBaseY + 0.318, sunZ),
  );
  sundialNeedle.push(
    bar(
      [sunX, sunBaseY + 0.318, sunZ],
      [
        sunX,
        sunBaseY + 0.318 + Math.cos(dialTilt) * 0.070,
        sunZ + Math.sin(dialTilt) * 0.070,
      ],
      0.005,
      0.005,
    ),
  );

  // West Jialiang Imperial Grain Measure (嘉量, -X): a four-post open stone pavilion
  // on a Sumeru base, sheltering the square standard grain measure.
  const jiaX = -1.86;
  const jiaZ = 1.76;
  const jiaBaseY = terraceTopAt(jiaX, jiaZ);
  jialiangParts.push(
    box(0.25, 0.026, 0.25, jiaX, jiaBaseY + 0.013, jiaZ),
    box(0.20, 0.030, 0.20, jiaX, jiaBaseY + 0.041, jiaZ),
    box(0.15, 0.028, 0.15, jiaX, jiaBaseY + 0.070, jiaZ),
  );
  const jiaDeck = jiaBaseY + 0.084;
  for (const px of [-0.060, 0.060]) {
    for (const pz of [-0.060, 0.060]) {
      jialiangParts.push(box(0.020, 0.155, 0.020, jiaX + px, jiaDeck + 0.0775, jiaZ + pz));
    }
  }
  jialiangParts.push(
    box(0.17, 0.026, 0.17, jiaX, jiaDeck + 0.168, jiaZ),
    box(0.145, 0.018, 0.145, jiaX, jiaDeck + 0.190, jiaZ),
    new THREE.ConeGeometry(0.115, 0.058, 4).rotateY(Math.PI / 4).translate(jiaX, jiaDeck + 0.228, jiaZ),
    sphere(0.014, jiaX, jiaDeck + 0.264, jiaZ, 8, 6),
    box(0.065, 0.060, 0.065, jiaX, jiaDeck + 0.050, jiaZ),
    cylinder(0.026, 0.026, 0.030, jiaX, jiaDeck + 0.080, jiaZ, 12),
  );

  add('c04-terrace-vessel-pedestals', vesselPedestals, marble, 'foundation', [0, -0.08, 0]);
  const tripodMesh = add('c04-terrace-bronze-vessels', terraceVessels, bronze, 'foundation', [0, -0.08, 0], 'accent');
  if (tripodMesh) {
    tripodMesh.userData.tripodCount = 18;
    tripodMesh.userData.tripodsPerSide = 9;
    tripodMesh.userData.sides = ['east', 'west'];
  }
  const craneMesh = add('c04-bronze-cranes', bronzeCranes, bronze, 'foundation', [0, -0.08, 0], 'accent');
  if (craneMesh) craneMesh.userData.craneCount = 2;
  const turtleMesh = add('c04-bronze-turtles', bronzeTurtles, bronze, 'foundation', [0, -0.08, 0], 'accent');
  if (turtleMesh) turtleMesh.userData.turtleCount = 2;
  const sundialMesh = add('c04-sundial-east', sundialParts, marble, 'foundation', [0, -0.08, 0]);
  if (sundialMesh) {
    sundialMesh.userData.side = 'east';
    sundialMesh.userData.dialTiltDeg = 90 - 39.92;
    sundialMesh.userData.latitudeDeg = 39.92;
  }
  add('c04-sundial-gnomon', sundialNeedle, bronze, 'foundation', [0, -0.08, 0], 'accent');
  const jialiangMesh = add('c04-jialiang-west', jialiangParts, marble, 'foundation', [0, -0.08, 0]);
  if (jialiangMesh) {
    jialiangMesh.userData.side = 'west';
    jialiangMesh.userData.postCount = 4;
    jialiangMesh.userData.roofForm = 'four-post open stone pavilion';
  }
  const vatMesh = add('c04-terrace-gilt-vats', terraceGiltVats, gilt, 'foundation', [0, -0.08, 0], 'accent');
  if (vatMesh) {
    vatMesh.userData.vatCount = 4;
    vatMesh.userData.vatsPerSide = 2;
  }

  // 2. HALL COLONNADE & WALLS (面阔十一间 63.96m × 进深五间 37.20m)
  const hallFloorY = TERRACE_H + 0.05;
  // Extend the plinth down to the lowest plinth-corner terrain (0.7175) so it stays seated on the slope.
  add('c05-hall-floor-plinth', [box(HALL_W + 0.24, 0.150, HALL_D + 0.24, 0, TERRACE_H - 0.0205, 0)], marble, 'structure', [0, 0.05, 0]);

  // A03 p.141: 通面阔 60.11 m、通进深 33.33 m (column-centre sums; 11 x 5 bays, 12 x 6 columns unchanged).
  const bayWidths = [0.4172, 0.5045, 0.5239, 0.5433, 0.6015, 0.8304, 0.6015, 0.5433, 0.5239, 0.5045, 0.4172];
  const colX: number[] = [-3.0055];
  for (const bw of bayWidths) colX.push(colX[colX.length - 1] + bw);
  const depthBays = [0.5492, 0.6818, 0.8711, 0.6818, 0.5492];
  const colZ: number[] = [-1.6665];
  for (const bd of depthBays) colZ.push(colZ[colZ.length - 1] + bd);

  const lowerEaveY = hallFloorY + 0.92;
  const colH = lowerEaveY - hallFloorY - 0.08;
  const colR = 0.052;

  const columns: Batch = [];
  const colBases: Batch = [];
  // 重檐的上层檐墙收在 HALL_W-1.18 × HALL_D-1.16；只有落在该轮廓内的内柱才需升到
  // 上层檐下（colH+0.58）。轮廓外的内柱若照旧加高，会直接穿出下檐屋面（本轮 before 可见）。
  const upperCoreHalfW = (HALL_W - 1.18) / 2 - 0.02;
  const upperCoreHalfD = (HALL_D - 1.16) / 2 - 0.02;
  for (let ix = 0; ix < colX.length; ix++) {
    for (let iz = 0; iz < colZ.length; iz++) {
      const isOuter = ix === 0 || ix === colX.length - 1 || iz === 0 || iz === colZ.length - 1;
      const x = colX[ix];
      const z = colZ[iz];
      const insideUpperCore = !isOuter
        && Math.abs(x) < upperCoreHalfW
        && Math.abs(z) < upperCoreHalfD;
      const h = insideUpperCore ? colH + 0.58 : colH;
      // Authentic square plinth + moulded drum base (古镜式柱础)
      colBases.push(
        box(colR * 2.8, 0.028, colR * 2.8, x, hallFloorY + 0.014, z),
        cylinder(colR * 1.32, colR * 1.18, 0.024, x, hallFloorY + 0.028, z, 14),
        cylinder(colR * 1.14, colR * 1.04, 0.014, x, hallFloorY + 0.052, z, 14),
      );
      columns.push(cylinder(colR, colR * 0.93, h, x, hallFloorY + 0.06, z, 16));
    }
  }
  const colMesh = add('c05-colonnade-columns', columns, crimson, 'structure', [0, 0.35, 0]);
  if (colMesh) {
    colMesh.userData.frontBays = 11;
    colMesh.userData.depthBays = 5;
    // Full 12 x 6 column grid: 32 perimeter columns + 40 interior columns = 72 timber columns.
    colMesh.userData.columnCount = 72;
    colMesh.userData.perimeterColumnCount = 32;
    colMesh.userData.interiorColumnCount = 40;
    colMesh.userData.columnGrid = [12, 6];
  }
  const baseMesh = add('c05-column-bases', colBases, marble, 'structure', [0, 0.30, 0]);
  if (baseMesh) baseMesh.userData.columnBaseCount = 72;

  // Recessed main enclosure walls, openwork crimson lattice doors (隔扇门) & sill windows (槛窗).
  // Palace Museum records: the south elevation has 7 central door bays, each with four leaves;
  // the four end bays (two at each side) carry matching sill windows (槛窗). The north elevation
  // repeats the arrangement with the central three bays as four-leaf doors and the rest as windows.
  const enclosureWalls: Batch = [];
  const doorFrames: Batch = [];
  const latticeBars: Batch = [];
  const linghuaLattice: Batch = [];
  const giltTrim: Batch = [];
  const glazingPanes: Batch = [];
  const interiorShadow: Batch = [];

  const southWallZ = colZ[4] + 0.16;
  const northWallZ = colZ[1] - 0.16;
  const sideWallX = colX[colX.length - 1] - 0.04;
  const wallSpanZ = southWallZ - northWallZ;

  // Solid vermilion side walls; the south and north elevations are openwork timber façades.
  enclosureWalls.push(
    box(0.14, colH, wallSpanZ, -sideWallX, hallFloorY + colH / 2, (southWallZ + northWallZ) / 2),
    box(0.14, colH, wallSpanZ, sideWallX, hallFloorY + colH / 2, (southWallZ + northWallZ) / 2),
  );
  interiorShadow.push(
    box(HALL_W - 0.96, colH - 0.06, 0.06, 0, hallFloorY + colH / 2, southWallZ - 0.14),
    box(HALL_W - 0.96, colH - 0.06, 0.06, 0, hallFloorY + colH / 2, northWallZ + 0.14),
  );

  const buildLatticeElevation = (
    faceZ: number,
    outward: 1 | -1,
    isDoorBay: (bay: number) => boolean,
    isOmittedBay: (bay: number) => boolean = () => false,
  ) => {
    for (let b = 0; b < 11; b++) {
      if (isOmittedBay(b)) continue;
      const x0 = colX[b];
      const x1 = colX[b + 1];
      const cx = (x0 + x1) / 2;
      const bw = x1 - x0 - 0.09;
      const doorBay = isDoorBay(b);
      const sillH = doorBay ? 0.22 : 0.34;
      const transomY = hallFloorY + colH - 0.13;
      const latticeTopY = transomY - 0.02;
      // Lower skirt wall / door skirt panels (裙板), transom rail (中槛) & top lintel (上槛)
      doorFrames.push(
        box(bw, sillH, 0.072, cx, hallFloorY + sillH / 2, faceZ),
        box(bw + 0.04, 0.028, 0.088, cx, transomY, faceZ),
        box(bw + 0.04, 0.042, 0.092, cx, hallFloorY + colH - 0.025, faceZ),
      );
      // Warm recessed glazing/paper screen behind the openwork muntin lattice.
      glazingPanes.push(
        box(bw - 0.02, colH - sillH - 0.05, 0.02, cx, hallFloorY + (colH + sillH) * 0.5 - 0.02, faceZ - outward * 0.026),
      );

      const leaves = 4;
      const lw = bw / leaves;
      const latticeH = latticeTopY - (hallFloorY + sillH);
      for (let l = 0; l < leaves; l++) {
        const lx = x0 + 0.045 + (l + 0.5) * lw;
        // Vertical leaf stiles + central mullion
        latticeBars.push(
          box(0.013, colH - 0.05, 0.044, lx - lw * 0.46, hallFloorY + (colH - 0.05) * 0.5, faceZ + outward * 0.008),
          box(0.009, latticeH, 0.028, lx, hallFloorY + sillH + latticeH * 0.5, faceZ + outward * 0.006),
        );
        // 4 horizontal lattice muntins per leaf + transom divider
        for (let row = 1; row <= 4; row++) {
          const ry = hallFloorY + sillH + (row / 5) * latticeH;
          latticeBars.push(box(lw * 0.88, 0.009, 0.028, lx, ry, faceZ + outward * 0.006));
        }
        // 三交六椀菱花：对角棂条在每个格心单元内组成菱形花格
        const halfW = lw * 0.42;
        for (let row = 0; row < 5; row++) {
          const yA = hallFloorY + sillH + (row / 5) * latticeH;
          const yB = hallFloorY + sillH + ((row + 1) / 5) * latticeH;
          linghuaLattice.push(
            bar([lx - halfW, yA, faceZ + outward * 0.011], [lx + halfW, yB, faceZ + outward * 0.011], 0.005, 0.008),
            bar([lx + halfW, yA, faceZ + outward * 0.011], [lx - halfW, yB, faceZ + outward * 0.011], 0.005, 0.008),
          );
        }
        // Transom lattice vertical mullions above middle rail
        latticeBars.push(
          box(0.009, 0.095, 0.028, lx, transomY + 0.055, faceZ + outward * 0.006),
          box(lw * 0.88, 0.008, 0.026, lx, transomY + 0.055, faceZ + outward * 0.006),
        );
        // Gilded bronze corner hardware & waist trim (包角 / 绦环板)
        giltTrim.push(
          box(lw * 0.76, 0.015, 0.016, lx, hallFloorY + sillH + 0.0075, faceZ + outward * 0.038),
          box(lw * 0.62, 0.012, 0.014, lx, hallFloorY + sillH * 0.48, faceZ + outward * 0.038),
        );
      }
    }
  };

  buildLatticeElevation(southWallZ, 1, (bay) => bay >= 2 && bay <= 8);
  // A11: 北面中央三间为四扇格扇门；北面其余 8 间的做法 A11 未说，不能把无据的 32 扇窗留下。
  // 其余 8 间只用素红墙闭合围护（围护示意，不称史实、不计窗）。
  const northOmittedBays = new Set([0, 1, 2, 3, 7, 8, 9, 10]);
  buildLatticeElevation(northWallZ, -1, (bay) => bay >= 4 && bay <= 6, (bay) => northOmittedBays.has(bay));
  for (const bay of northOmittedBays) {
    const x0 = colX[bay];
    const x1 = colX[bay + 1];
    enclosureWalls.push(
      box(x1 - x0 - 0.06, colH, 0.075, (x0 + x1) / 2, hallFloorY + colH / 2, northWallZ),
    );
  }

  add('c06-vermilion-enclosure-walls', enclosureWalls, crimson, 'facade', [0, 0.42, 0]);
  add('c06-interior-shadow-core', interiorShadow, interiorDark, 'facade', [0, 0.40, 0], 'dark');
  const doorMesh = add('c06-lattice-doors-and-sills', doorFrames, crimson, 'facade', [0, 0.45, 0]);
  const muntinMesh = add('c06-door-muntins', latticeBars, darkWood, 'facade', [0, 0.45, 0]);
  const linghuaMesh = add('c06-linghua-diagonal-lattice', linghuaLattice, darkWood, 'facade', [0, 0.45, 0]);
  const facadeLayout = {
    southDoorBays: [2, 3, 4, 5, 6, 7, 8],
    southWindowBays: [0, 1, 9, 10],
    northDoorBays: [4, 5, 6],
    northWindowBays: [],
    northOmittedBays: [0, 1, 2, 3, 7, 8, 9, 10],
    leavesPerBay: 4,
    totalLeaves: 56,
  };
  if (doorMesh) Object.assign(doorMesh.userData, facadeLayout);
  if (muntinMesh) Object.assign(muntinMesh.userData, facadeLayout);
  if (linghuaMesh) {
    Object.assign(linghuaMesh.userData, facadeLayout);
    linghuaMesh.userData.latticePattern = '三交六椀菱花';
    linghuaMesh.userData.diagonalBarCount = 56 * 5 * 2;
  }
  add('c06-gilded-door-trim', giltTrim, gilt, 'facade', [0, 0.45, 0], 'accent');
  ctx.registerNightGlow(warmGlow, 0xffcc7a, 1.05, 0.05);
  add('c06-sanctuary-paper-glazing', glazingPanes, warmGlow, 'facade', [0, 0.44, 0], 'glazing');

  // 3. LOWER & UPPER ARCHITRAVES (额枋), HEXI PAINTED FRIEZE, MULTI-TIER DOUGONG (斗拱) & EAVE RAFTERS (檐椽/飞椽)
  const beamsBlue: Batch = [];
  const bracketsGreen: Batch = [];
  const beamsGold: Batch = [];
  const hexiOrnaments: Batch = [];
  const eaveRafters: Batch = [];
  const bracketArms: Batch = [];
  const quetiBodies: Batch = [];
  const quetiGilt: Batch = [];

  const addBracketAndRafterBand = (
    w: number,
    d: number,
    roofW: number,
    roofD: number,
    yTop: number,
    setsX: number,
    setsZ: number,
    scale: number,
    tiers: number,
    rafterLift = 0,
  ) => {
    const hw = w / 2;
    const hd = d / 2;
    // Layered Hexi painted architraves (大额枋 + 小额枋 + 平板枋)
    beamsBlue.push(
      box(w, 0.125 * scale, 0.115 * scale, 0, yTop - 0.165 * scale, hd),
      box(w, 0.125 * scale, 0.115 * scale, 0, yTop - 0.165 * scale, -hd),
      box(0.115 * scale, 0.125 * scale, d, hw, yTop - 0.165 * scale, 0),
      box(0.115 * scale, 0.125 * scale, d, -hw, yTop - 0.165 * scale, 0),
    );
    // Gilded dragon-scroll bands framing the Hexi frieze
    beamsGold.push(
      box(w + 0.025, 0.022 * scale, 0.128 * scale, 0, yTop - 0.112 * scale, hd),
      box(w + 0.025, 0.022 * scale, 0.128 * scale, 0, yTop - 0.112 * scale, -hd),
      box(w + 0.025, 0.018 * scale, 0.124 * scale, 0, yTop - 0.215 * scale, hd),
      box(w + 0.025, 0.018 * scale, 0.124 * scale, 0, yTop - 0.215 * scale, -hd),
      box(0.128 * scale, 0.022 * scale, d + 0.025, hw, yTop - 0.112 * scale, 0),
      box(0.128 * scale, 0.022 * scale, d + 0.025, -hw, yTop - 0.112 * scale, 0),
      box(0.124 * scale, 0.018 * scale, d + 0.025, hw, yTop - 0.215 * scale, 0),
      box(0.124 * scale, 0.018 * scale, d + 0.025, -hw, yTop - 0.215 * scale, 0),
    );

    // Qing 斗拱: lower eave 单翘重昂七踩 (3 outward tiers), upper eave 单翘三昂九踩 (4 tiers):
    // 坐斗 -> 翘/昂 -> 挑檐枋, with each tier projecting further out and widening.
    for (let i = 0; i < setsX; i++) {
      const x = THREE.MathUtils.lerp(-hw + 0.08, hw - 0.08, i / (setsX - 1));
      for (const sz of [-1, 1]) {
        for (let t = 0; t < tiers; t++) {
          const f = t / (tiers - 1);
          bracketsGreen.push(
            box(
              THREE.MathUtils.lerp(0.036, 0.082, f) * scale,
              THREE.MathUtils.lerp(0.038, 0.032, f) * scale,
              THREE.MathUtils.lerp(0.12, 0.24, f) * scale,
              x,
              yTop - THREE.MathUtils.lerp(0.095, 0.028, f) * scale,
              sz * (hd + THREE.MathUtils.lerp(0.025, 0.095, f) * scale),
            ),
          );
        }
      }
    }
    for (let i = 0; i < setsZ; i++) {
      const z = THREE.MathUtils.lerp(-hd + 0.08, hd - 0.08, i / (setsZ - 1));
      for (const sx of [-1, 1]) {
        for (let t = 0; t < tiers; t++) {
          const f = t / (tiers - 1);
          bracketsGreen.push(
            box(
              THREE.MathUtils.lerp(0.12, 0.24, f) * scale,
              THREE.MathUtils.lerp(0.038, 0.032, f) * scale,
              THREE.MathUtils.lerp(0.036, 0.082, f) * scale,
              sx * (hw + THREE.MathUtils.lerp(0.025, 0.095, f) * scale),
              yTop - THREE.MathUtils.lerp(0.095, 0.028, f) * scale,
              z,
            ),
          );
        }
      }
    }

    // 斗拱每踩的横向栱臂 + 最外踩下斜的昂嘴：现有叠盒只有径向出挑，缺横拱
    // 无法读作“斗拱”。新增件独立成批，不改既有 bracketsGreen 的踩数/三角面口径。
    const spacingX = w / (setsX - 1);
    const spacingZ = d / (setsZ - 1);
    for (let i = 0; i < setsX; i++) {
      const x = THREE.MathUtils.lerp(-hw + 0.08, hw - 0.08, i / (setsX - 1));
      for (const sz of [-1, 1]) {
        for (let t = 0; t < tiers; t++) {
          const f = t / (tiers - 1);
          const outerZ = sz * (hd + THREE.MathUtils.lerp(0.025, 0.095, f) * scale);
          const tierY = yTop - THREE.MathUtils.lerp(0.095, 0.028, f) * scale;
          bracketArms.push(
            box(spacingX * (0.62 + 0.30 * f), 0.018 * scale, 0.030 * scale, x, tierY, outerZ),
          );
          if (t === tiers - 1) {
            bracketArms.push(
              bar(
                [x, tierY - 0.004 * scale, outerZ],
                [x, tierY - 0.040 * scale, outerZ + sz * 0.040 * scale],
                0.026 * scale,
                0.024 * scale,
              ),
            );
          }
        }
      }
    }
    for (let i = 0; i < setsZ; i++) {
      const z = THREE.MathUtils.lerp(-hd + 0.08, hd - 0.08, i / (setsZ - 1));
      for (const sx of [-1, 1]) {
        for (let t = 0; t < tiers; t++) {
          const f = t / (tiers - 1);
          const outerX = sx * (hw + THREE.MathUtils.lerp(0.025, 0.095, f) * scale);
          const tierY = yTop - THREE.MathUtils.lerp(0.095, 0.028, f) * scale;
          bracketArms.push(
            box(0.030 * scale, 0.018 * scale, spacingZ * (0.62 + 0.30 * f), outerX, tierY, z),
          );
          if (t === tiers - 1) {
            bracketArms.push(
              bar(
                [outerX, tierY - 0.004 * scale, z],
                [outerX + sx * 0.040 * scale, tierY - 0.040 * scale, z],
                0.026 * scale,
                0.024 * scale,
              ),
            );
          }
        }
      }
    }

    // 和玺彩画：青绿梁枋的蓝色枋心内每个开间嵌一枚沥粉贴金团龙圆光；
    // 正背两面各 11 间，东西两面各 5 进。圆光以扁平金球压出，避免贴图。
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 11; i++) {
        const x = THREE.MathUtils.lerp(-hw + 0.28 * scale, hw - 0.28 * scale, i / 10);
        hexiOrnaments.push(
          new THREE.SphereGeometry(0.024 * scale, 8, 6)
            .scale(1.6, 0.75, 0.3)
            .translate(x, yTop - 0.165 * scale, sz * (hd + 0.066 * scale)),
        );
      }
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const z = THREE.MathUtils.lerp(-hd + 0.22 * scale, hd - 0.22 * scale, i / 4);
        hexiOrnaments.push(
          new THREE.SphereGeometry(0.024 * scale, 8, 6)
            .scale(0.3, 0.75, 1.6)
            .translate(sx * (hw + 0.066 * scale), yTop - 0.165 * scale, z),
        );
      }
    }

    // Dense projecting round eave rafters (檐椽) & square flying rafters (飞椽) beneath eave overhang
    const overhangZ = roofD / 2 - hd;
    const overhangX = roofW / 2 - hw;
    const cornerLift = scale === 1 ? 0.095 : 0.135;
    for (let side = 0; side < 4; side++) {
      const count = Math.round((side < 2 ? setsX : setsZ) * 1.45);
      const eaveY = yTop - 0.01;
      for (let i = 0; i < count; i++) {
        const u = THREE.MathUtils.lerp(-0.96, 0.96, i / (count - 1));
        const [x, y, z] = evalHipRoofPoint(roofW, roofD, 0, eaveY, eaveY, 0, cornerLift, side, u, 0);
        const tip: Point = [x * 0.996, y - 0.031 + rafterLift, z * 0.996];
        const root: Point = side < 2
          ? [THREE.MathUtils.clamp(x, -hw, hw), eaveY - 0.065 + rafterLift, z - Math.sign(z) * overhangZ]
          : [x - Math.sign(x) * overhangX, eaveY - 0.065 + rafterLift, THREE.MathUtils.clamp(z, -hd, hd)];
        eaveRafters.push(bar(root, tip, 0.016 * scale, 0.018 * scale));
      }
    }
  };

  const lowerRoofW = HALL_W + 0.92;
  const lowerRoofD = HALL_D + 0.92;
  addBracketAndRafterBand(HALL_W - 0.16, HALL_D - 0.16, lowerRoofW, lowerRoofD, lowerEaveY + 0.01, 46, 26, 1.0, 3);

  // 下檐檐柱柱头的雀替：额枋之下、柱身两侧出挑的阶梯形雕饰，沿柱头边缘加鎏金卷边。
  // 南/北各 22 只（11 开间两端），东/西各 10 只（5 进深两端），共 64 只。
  const quetiTopY = lowerEaveY + 0.01 - 0.165 - 0.0625;
  const addQuetiAlongX = (x0: number, z0: number, dir: number, arm: number) => {
    quetiBodies.push(
      box(arm * 0.86, 0.026, 0.034, x0 + dir * (0.030 + arm * 0.43), quetiTopY - 0.014, z0),
      box(arm * 0.60, 0.030, 0.034, x0 + dir * (0.030 + arm * 0.30), quetiTopY - 0.043, z0),
      box(arm * 0.34, 0.030, 0.034, x0 + dir * (0.030 + arm * 0.17), quetiTopY - 0.072, z0),
    );
    quetiGilt.push(
      bar(
        [x0 + dir * 0.034, quetiTopY - 0.090, z0],
        [x0 + dir * (0.028 + arm * 0.95), quetiTopY - 0.022, z0],
        0.008,
        0.038,
      ),
      sphere(0.011, x0 + dir * (0.036 + arm * 0.10), quetiTopY - 0.088, z0, 8, 6),
    );
  };
  const addQuetiAlongZ = (x0: number, z0: number, dir: number, arm: number) => {
    quetiBodies.push(
      box(0.034, 0.026, arm * 0.86, x0, quetiTopY - 0.014, z0 + dir * (0.030 + arm * 0.43)),
      box(0.034, 0.030, arm * 0.60, x0, quetiTopY - 0.043, z0 + dir * (0.030 + arm * 0.30)),
      box(0.034, 0.030, arm * 0.34, x0, quetiTopY - 0.072, z0 + dir * (0.030 + arm * 0.17)),
    );
    quetiGilt.push(
      bar(
        [x0, quetiTopY - 0.090, z0 + dir * 0.034],
        [x0, quetiTopY - 0.022, z0 + dir * (0.028 + arm * 0.95)],
        0.038,
        0.008,
      ),
      sphere(0.011, x0, quetiTopY - 0.088, z0 + dir * (0.036 + arm * 0.10), 8, 6),
    );
  };
  {
    const zFace = colZ[colZ.length - 1] + 0.065;
    for (let ix = 0; ix < colX.length; ix++) {
      for (const dir of [-1, 1]) {
        const bay = dir < 0 ? bayWidths[ix - 1] : bayWidths[ix];
        if (bay === undefined) continue;
        const arm = Math.min(0.145, bay * 0.32);
        addQuetiAlongX(colX[ix], zFace, dir, arm);
        addQuetiAlongX(colX[ix], -zFace, dir, arm);
      }
    }
    const xFace = colX[colX.length - 1] + 0.065;
    for (let iz = 0; iz < colZ.length; iz++) {
      for (const dir of [-1, 1]) {
        const bay = dir < 0 ? depthBays[iz - 1] : depthBays[iz];
        if (bay === undefined) continue;
        const arm = Math.min(0.145, bay * 0.32);
        addQuetiAlongZ(xFace, colZ[iz], dir, arm);
        addQuetiAlongZ(-xFace, colZ[iz], dir, arm);
      }
    }
  }

  // Upper clearstory (上层檐墙) between lower roof and upper eave
  const upperWallW = HALL_W - 1.18;
  const upperWallD = HALL_D - 1.16;
  const upperWallY0 = lowerEaveY + 0.34;
  const upperEaveY = hallFloorY + 1.54;
  const upperRoofW = upperWallW + 0.98;
  const upperRoofD = upperWallD + 0.98;

  add(
    'c07-upper-story-core',
    [box(upperWallW, upperEaveY - upperWallY0, upperWallD, 0, (upperWallY0 + upperEaveY) / 2, 0)],
    crimson,
    'structure',
    [0, 0.72, 0],
  );
  addBracketAndRafterBand(upperWallW, upperWallD, upperRoofW, upperRoofD, upperEaveY + 0.01, 38, 20, 0.96, 4, 0.028);

  add('c07-hexi-architrave-beams', beamsBlue, paintedBlue, 'facade', [0, 0.65, 0]);
  const bracketMesh = add('c07-dougong-brackets', bracketsGreen, paintedGreen, 'facade', [0, 0.68, 0]);
  if (bracketMesh) {
    bracketMesh.userData.lowerEaveDougong = '单翘重昂七踩溜金斗科';
    bracketMesh.userData.upperEaveDougong = '单翘三昂九踩溜金斗科';
    bracketMesh.userData.lowerEavePai = 7;
    bracketMesh.userData.upperEavePai = 9;
    bracketMesh.userData.lowerEaveTierCount = 3;
    bracketMesh.userData.upperEaveTierCount = 4;
    bracketMesh.userData.lowerBracketSetCount = (46 + 26) * 2;
    bracketMesh.userData.upperBracketSetCount = (38 + 20) * 2;
    bracketMesh.userData.bracketSetCount = (46 + 26) * 2 + (38 + 20) * 2;
  }
  const bracketArmMesh = add('c07-dougong-cross-arms', bracketArms, paintedGreen, 'facade', [0, 0.68, 0]);
  if (bracketArmMesh) {
    bracketArmMesh.userData.crossArmCount = (46 + 26) * 2 * 3 + (38 + 20) * 2 * 4;
    bracketArmMesh.userData.angNoseCount = (46 + 26) * 2 + (38 + 20) * 2;
    bracketArmMesh.userData.description = '每踩横向栱臂 + 最外踩下斜昂嘴';
  }
  const quetiMesh = add('c07-queti-brackets', quetiBodies, paintedGreen, 'facade', [0, 0.68, 0]);
  if (quetiMesh) {
    quetiMesh.userData.quetiCount = 64;
    quetiMesh.userData.southNorthCount = 44;
    quetiMesh.userData.eastWestCount = 20;
    quetiMesh.userData.role = '檐柱柱头雀替';
  }
  add('c07-queti-gilt-scrolls', quetiGilt, gilt, 'facade', [0, 0.68, 0], 'accent');
  // Eave-rafters (檐椽/飞椽) are blue-green painted, not vermilion lacquer.
  add('c07-eave-rafters', eaveRafters, paintedGreen, 'facade', [0, 0.70, 0]);
  add('c07-architrave-gilt-bands', beamsGold, gilt, 'facade', [0, 0.66, 0], 'accent');
  const hexiMesh = add('c07-hexi-gold-dragon-medallions', hexiOrnaments, gilt, 'facade', [0, 0.66, 0], 'accent');
  if (hexiMesh) {
    hexiMesh.userData.layout = '和玺彩画';
    hexiMesh.userData.roundelsPerBand = 32;
    hexiMesh.userData.roundelCount = 64;
    hexiMesh.userData.frontBackPerBand = 11;
    hexiMesh.userData.eastWestPerBand = 5;
  }

  // Imperial Plaque ("太和殿") with dark lacquer field + gilded dragon-carved border under south upper eave
  add(
    'c08-imperial-plaque',
    [
      box(0.32, 0.40, 0.048, 0, upperEaveY - 0.19, upperWallD / 2 + 0.11),
      box(0.36, 0.044, 0.062, 0, upperEaveY + 0.005, upperWallD / 2 + 0.115),
      box(0.36, 0.044, 0.062, 0, upperEaveY - 0.385, upperWallD / 2 + 0.115),
    ],
    gilt,
    'facade',
    [0, 0.85, 0],
    'accent',
  );
  const plaqueFieldMesh = add(
    'c08-imperial-plaque-field',
    [box(0.24, 0.31, 0.018, 0, upperEaveY - 0.19, upperWallD / 2 + 0.135)],
    paintedBlue,
    'facade',
    [0, 0.85, 0],
  );
  if (plaqueFieldMesh) {
    plaqueFieldMesh.userData.text = '太和殿';
    plaqueFieldMesh.userData.orientation = 'vertical';
  }
  // 竖匾蓝地金字：三层字心以鎏金浮雕笔画表现“太和殿”三字（自上而下）。
  const plaqueGlyphs: Batch = [];
  const plaqueZ = upperWallD / 2 + 0.148;
  const addPlaqueGlyph = (px: number, py: number, strokes: Array<[number, number, number, number]>) => {
    for (const [x1, y1, x2, y2] of strokes) {
      plaqueGlyphs.push(bar([px + x1, py + y1, plaqueZ], [px + x2, py + y2, plaqueZ], 0.009, 0.007));
    }
  };
  addPlaqueGlyph(0, upperEaveY - 0.19 + 0.100, [
    [-0.034, 0.024, 0.034, 0.024],
    [-0.044, 0.010, 0.044, 0.010],
    [0, 0.010, -0.044, -0.034],
    [0, 0.010, 0.044, -0.034],
    [-0.008, -0.020, 0.010, -0.036],
  ]);
  addPlaqueGlyph(0, upperEaveY - 0.19, [
    [-0.034, 0.030, -0.034, -0.034],
    [-0.048, 0.020, -0.006, 0.020],
    [-0.048, -0.004, -0.006, -0.004],
    [-0.034, 0.020, -0.048, -0.014],
    [-0.034, 0.020, -0.012, -0.014],
    [0.010, 0.030, 0.010, -0.028],
    [0.010, 0.030, 0.046, 0.030],
    [0.010, -0.028, 0.046, -0.028],
    [0.046, 0.030, 0.046, -0.028],
  ]);
  addPlaqueGlyph(0, upperEaveY - 0.19 - 0.100, [
    [-0.048, 0.034, -0.008, 0.034],
    [-0.048, 0.034, -0.048, 0.012],
    [-0.048, 0.012, -0.008, 0.012],
    [-0.008, 0.034, -0.008, -0.004],
    [-0.040, -0.004, -0.014, -0.004],
    [-0.040, -0.004, -0.040, -0.032],
    [-0.014, -0.004, -0.014, -0.032],
    [-0.040, -0.032, -0.014, -0.032],
    [0.010, 0.034, 0.050, 0.034],
    [0.050, 0.034, 0.050, 0.010],
    [0.010, 0.010, 0.050, 0.010],
    [0.022, 0.010, 0.022, -0.030],
    [0.050, 0.010, 0.030, -0.022],
    [0.030, 0.010, 0.050, -0.030],
  ]);
  const plaqueGlyphMesh = add('c08-plaque-gilded-characters', plaqueGlyphs, gilt, 'facade', [0, 0.85, 0], 'accent');
  if (plaqueGlyphMesh) {
    plaqueGlyphMesh.userData.characterCount = 3;
    plaqueGlyphMesh.userData.text = '太和殿';
    plaqueGlyphMesh.userData.orientation = 'vertical';
  }

  // 4. DOUBLE-EAVE HIP ROOF (重檐庑殿顶)
  const lowerRoofTopY = upperWallY0 + 0.14;
  // 下檐是“腰檐”：顶边并非脊线，而是收在上层檐墙外廓的矩形（upperWallW × upperWallD），
  // 屋面须一直升到上层额枋彩画带下缘；旧版按脊线收顶，在墙面前只升到约 v=0.45，露出整条红墙。
  const lowerProfile: Parameters<typeof hipRoofSurface> = [
    lowerRoofW, lowerRoofD, upperWallW, lowerEaveY, lowerRoofTopY, 0.06, 0.095, upperWallD,
  ];
  const lowerRoof = hipRoofSurface(...lowerProfile);

  const mainRidgeL = upperRoofW - upperRoofD + 0.42;
  const mainRidgeY = TOTAL_H - 0.121; // ridge top = TOTAL_H = 35.05 m
  const upperProfile: Parameters<typeof hipRoofSurface> = [upperRoofW, upperRoofD, mainRidgeL, upperEaveY, mainRidgeY, 0.11, 0.135];
  const upperRoof = hipRoofSurface(...upperProfile);

  goldTile.side = THREE.DoubleSide;

  const roofSoffits: Batch = [
    box(lowerRoofW - 0.34, 0.042, lowerRoofD - 0.34, 0, lowerEaveY - 0.042, 0),
    box(upperRoofW - 0.34, 0.042, upperRoofD - 0.34, 0, upperEaveY - 0.042, 0),
  ];
  add('c09-roof-soffits', roofSoffits, paintedGreen, 'crown', [0, 1.15, 0]);
  const lowerRoofMesh = add('c09-lower-glazed-hip-roof', [lowerRoof], goldTile, 'crown', [0, 1.15, 0]);
  if (lowerRoofMesh) {
    lowerRoofMesh.userData.eaveLevel = 'lower';
    lowerRoofMesh.userData.roofForm = 'hip skirt (庑殿式腰檐)';
  }
  const upperRoofMesh = add('c09-upper-glazed-hip-roof', [upperRoof], goldTile, 'crown', [0, 1.48, 0]);
  if (upperRoofMesh) {
    upperRoofMesh.userData.eaveLevel = 'upper';
    upperRoofMesh.userData.roofForm = 'hip roof (庑殿顶)';
    upperRoofMesh.userData.ridgeCount = 5;
  }

  // Main ridge (正脊), sculpted Chiwen dragon finials (正吻/鸱吻), 4 upper + 4 lower hip ridges (垂脊).
  const ridges: Batch = [];
  const beasts: Batch = [];
  const chiwenParts: Batch = [];
  const chuiShou: Batch = [];
  ridges.push(
    box(mainRidgeL, 0.115, 0.095, 0, mainRidgeY + 0.045, 0),
    box(mainRidgeL + 0.04, 0.032, 0.118, 0, mainRidgeY + 0.105, 0),
  );

  // A03/A05: each chiwen is 3.40 m high x 2.68 m wide x 0.32 m thick, 13 glazed blocks.
  // Raise the main ridge top to 35.05 m and put the chiwen tail top at 37.44 m (A02).
  // Keep the existing silhouette/13 ribs; only scale y to 0.340 and z thickness to 0.032.
  const chiwenYScale = 0.340 / 0.296;
  const chiwenZScale = 0.032 / 0.112;
  const chiwenBaseY = mainRidgeY + 0.020;
  for (const sx of [-1, 1]) {
    const cx = sx * (mainRidgeL / 2 - 0.035);
    const by = mainRidgeY;
    chiwenParts.push(
      box(0.16, 0.046, 0.112, cx, by + 0.023, 0), // open mouth clasping the main ridge
      box(0.145, 0.115, 0.108, cx - sx * 0.008, by + 0.100, 0),
      bar([cx, by + 0.145, 0], [cx + sx * 0.075, by + 0.190, 0], 0.065, 0.075),
      bar([cx + sx * 0.075, by + 0.190, 0], [cx + sx * 0.155, by + 0.238, 0], 0.048, 0.058),
      bar([cx + sx * 0.155, by + 0.238, 0], [cx + sx * 0.170, by + 0.282, 0], 0.034, 0.040),
      sphere(0.014, cx + sx * 0.170, by + 0.282, 0, 8, 6),
      box(0.020, 0.080, 0.022, cx + sx * 0.020, by + 0.235, 0), // dorsal sword hilt (剑把)
      sphere(0.011, cx + sx * 0.040, by + 0.135, 0.044, 8, 6),
      sphere(0.011, cx + sx * 0.040, by + 0.135, -0.044, 8, 6),
    );
    for (let block = 0; block < 13; block++) {
      chiwenParts.push(
        box(0.0028, 0.070, 0.112, cx - 0.054 + block * 0.009, by + 0.088, 0),
      );
    }
  }

  // Scale/move the completed chiwen batch after building it: bottom 3.404, tail top 3.744, z ±0.016.
  for (const g of chiwenParts) {
    const cp = g.getAttribute('position');
    for (let k = 0; k < cp.count; k++) {
      cp.setY(k, chiwenBaseY + (cp.getY(k) - mainRidgeY) * chiwenYScale);
      cp.setZ(k, cp.getZ(k) * chiwenZScale);
    }
    g.computeVertexNormals();
  }

  const beastOrder = ['龙', '凤', '狮子', '天马', '海马', '狻猊', '押鱼', '獬豸', '斗牛', '行什'];
  const addBeastRow = (
    hip: (v: number) => Point,
    vStart: number,
    vEnd: number,
    size: number,
    sx: number,
    sz: number,
  ) => {
    for (let b = 0; b <= 10; b++) {
      const v = THREE.MathUtils.lerp(vStart, vEnd, b / 10);
      const [px, py, pz] = hip(v);
      const by = py + 0.007;
      // Tile pedestal shared by the 骑凤仙人 and the ten 走兽.
      beasts.push(box(0.031 * size, 0.014, 0.031 * size, px, by + 0.007, pz));
      if (b === 0) {
        // 骑凤仙人 (immortal riding a phoenix) in front of the row, nearest the eave corner.
        beasts.push(
          box(0.020 * size, 0.046 * size, 0.022 * size, px, by + 0.014 + 0.023 * size, pz),
          sphere(0.014 * size, px + sx * 0.006, by + 0.014 + 0.050 * size, pz + sz * 0.006, 6, 5),
          bar([px - sx * 0.008 * size, by + 0.036 * size, pz - sz * 0.008 * size],
            [px - sx * 0.028 * size, by + 0.060 * size, pz - sz * 0.028 * size], 0.010 * size, 0.014 * size),
        );
        continue;
      }
      const h = (b === 10 ? 0.060 : b === 1 ? 0.057 : 0.048) * size;
      // Crouched beast torso + raised head silhouette; 龙 (b=1) slightly taller, 行什 (b=10) winged.
      beasts.push(
        box(0.022 * size, h * 0.62, 0.022 * size, px, by + 0.014 + h * 0.31, pz),
        sphere(0.013 * size, px + sx * 0.006, by + 0.014 + h * 0.72, pz + sz * 0.006, 6, 5),
      );
      if (b === 10) {
        // 行什: the unique winged beast that appears only on the Hall of Supreme Harmony.
        beasts.push(
          bar([px, by + 0.014 + h * 0.42, pz], [px - sx * 0.030 * size, by + 0.014 + h * 0.95, pz - sz * 0.018 * size],
            0.007 * size, 0.012 * size),
          bar([px, by + 0.014 + h * 0.42, pz], [px + sx * 0.010 * size, by + 0.014 + h * 1.02, pz - sz * 0.028 * size],
            0.007 * size, 0.012 * size),
        );
      }
    }
  };

  const addChuiShou = (hip: (v: number) => Point, v: number, sx: number, sz: number) => {
    const [x, y, z] = hip(v);
    const by = y + 0.008;
    chuiShou.push(
      box(0.046, 0.018, 0.046, x, by + 0.009, z),
      box(0.034, 0.052, 0.040, x, by + 0.044, z),
      sphere(0.023, x + sx * 0.006, by + 0.080, z + sz * 0.006, 8, 6),
      bar([x + sx * 0.006, by + 0.086, z], [x + sx * 0.036, by + 0.112, z], 0.010, 0.012),
      bar([x + sx * 0.006, by + 0.086, z], [x + sx * 0.010, by + 0.122, z + sz * 0.014], 0.009, 0.012),
    );
  };

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const segs = 10;
      const upperHip = (v: number): Point => {
        const [x, y, z] = evalHipRoofPoint(
          upperRoofW, upperRoofD, mainRidgeL, upperEaveY, mainRidgeY, 0.11, 0.135,
          sz > 0 ? 0 : 1, sx, v,
        );
        return [x, y + 0.024, z];
      };
      for (let s = 0; s < segs; s++) {
        ridges.push(bar(upperHip(s / segs), upperHip((s + 1) / segs), 0.062, 0.068));
      }
      // Qing records: both eaves carry 4 immortals + 40 beasts (10 per corner) on all four corners.
      addBeastRow(upperHip, 0.02, 0.32, 1, sx, sz);
      addChuiShou(upperHip, 0.365, sx, sz);

      // Lower roof corner hip ridges + the same ten beasts and one 垂兽 per corner.
      const lowerHip = (v: number): Point => {
        const [x, y, z] = evalHipRoofPoint(
          lowerRoofW, lowerRoofD, upperWallW, lowerEaveY, lowerRoofTopY, 0.06, 0.095,
          sz > 0 ? 0 : 1, sx, v, upperWallD,
        );
        return [x, y + 0.019, z];
      };
      for (let s = 0; s < segs; s++) {
        ridges.push(bar(lowerHip(s / segs), lowerHip((s + 1) / segs), 0.056, 0.053));
      }
      addBeastRow(lowerHip, 0.03, 0.30, 0.9, sx, sz);
      addChuiShou(lowerHip, 0.342, sx, sz);
    }
  }

  const ridgeMesh = add('c10-glazed-roof-ridges-and-chiwen', ridges, goldRidge, 'crown', [0, 1.68, 0]);
  if (ridgeMesh) {
    ridgeMesh.userData.mainRidgeCount = 1;
    ridgeMesh.userData.upperHipRidgeCount = 4;
    ridgeMesh.userData.lowerHipRidgeCount = 4;
    ridgeMesh.userData.ridgeLayout = '1 条正脊 + 4 条上层垂脊 + 4 条下层垂脊';
  }
  const chiwenMesh = add('c10-chiwen-great-finials', chiwenParts, goldRidge, 'crown', [0, 1.70, 0]);
  if (chiwenMesh) {
    chiwenMesh.userData.chiwenCount = 2;
    chiwenMesh.userData.blocksPerChiwen = 13;
    chiwenMesh.userData.documentedHeightM = 3.40;
    chiwenMesh.userData.documentedWidthM = 2.68;
    chiwenMesh.userData.documentedThicknessM = 0.32;
    chiwenMesh.userData.modeledMaxHeightM = 3.4;
    chiwenMesh.userData.modeledThicknessM = 0.32;
  }
  const beastsMesh = add('c10-ten-ridge-beasts', beasts, goldRidge, 'crown', [0, 1.72, 0]);
  if (beastsMesh) {
    beastsMesh.userData.beastsPerUpperCorner = 10;
    beastsMesh.userData.beastsPerLowerCorner = 10;
    beastsMesh.userData.upperCornerCount = 4;
    beastsMesh.userData.lowerCornerCount = 4;
    beastsMesh.userData.totalBeasts = 80;
    beastsMesh.userData.totalImmortals = 8;
    beastsMesh.userData.beastOrderFromEave = ['骑凤仙人', ...beastOrder];
    beastsMesh.userData.uniqueWingedHangshiCount = 8;
  }
  const chuiShouMesh = add('c10-chuishou-ridge-chiefs', chuiShou, goldRidge, 'crown', [0, 1.70, 0]);
  if (chuiShouMesh) {
    chuiShouMesh.userData.chuiShouCount = 8;
    chuiShouMesh.userData.upperEaveCount = 4;
    chuiShouMesh.userData.lowerEaveCount = 4;
    chuiShouMesh.userData.role = '垂兽';
  }

  // Glazed cylindrical tile ribs (筒瓦) across ALL 4 slopes + circular eave tile ends (瓦当) & drip tiles (滴水)
  const tileRibs: Batch = [];
  const eaveEnds: Batch = [];
  const addSlopeRibsAndEnds = (
    profile: Parameters<typeof hipRoofSurface>,
    countNS: number,
    countEW: number,
  ) => {
    const [bw, bd, ridgeL, y0, y1, sag, lift, topD = 0.012] = profile;
    for (let side = 0; side < 4; side++) {
      const count = side < 2 ? countNS : countEW;
      for (let i = 1; i < count - 1; i++) {
        const u = (i / (count - 1)) * 2 - 1;
        const pts = Array.from({ length: 11 }, (_, step) => {
          const [x, y, z] = evalHipRoofPoint(bw, bd, ridgeL, y0, y1, sag, lift, side, u, step * 0.098, topD);
          return new THREE.Vector3(x, y + 0.006, z);
        });
        tileRibs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.013, 6));
        const p0 = pts[0];
        const tangent = pts[1].clone().sub(p0).normalize();
        const axis = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
        // Circular Wadang eave tile end (瓦当) + triangular Dishui drip tile lip (滴水)
        eaveEnds.push(
          new THREE.CylinderGeometry(0.017, 0.017, 0.012, 10).applyQuaternion(axis).translate(...p0.toArray()),
          new THREE.ConeGeometry(0.011, 0.020, 4).rotateZ(Math.PI).translate(p0.x, p0.y - 0.018, p0.z),
        );
      }
    }
  };
  addSlopeRibsAndEnds(upperProfile, 42, 24);
  addSlopeRibsAndEnds(lowerProfile, 50, 30);
  add('c09-glazed-tile-ribs', tileRibs, goldTile, 'crown', [0, 1.50, 0]);
  add('c09-eave-tile-ends-wadang', eaveEnds, goldRidge, 'crown', [0, 1.52, 0]);
}
