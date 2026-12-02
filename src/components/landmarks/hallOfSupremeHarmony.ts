import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, sphere, stone, type Point } from './architecturalGeometry';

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
    return [u * halfSpanX * flare, y, s * THREE.MathUtils.lerp(hd, 0.012, v) * flare];
  }
  const s = side === 2 ? 1 : -1;
  const halfSpanZ = THREE.MathUtils.lerp(hd, 0.012, v);
  return [s * THREE.MathUtils.lerp(hw, hr, v) * flare, y, u * halfSpanZ * flare];
}

function hipRoofSurface(
  bottomW: number,
  bottomD: number,
  ridgeL: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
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
        positions.push(...evalHipRoofPoint(bottomW, bottomD, ridgeL, y0, y1, sag, cornerLift, side, u, v));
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
    const y1 = (i + 1) * tierH;
    // Authentic stepped Sumeru base (圭脚 -> 下枋 -> 下枭 -> 束腰 -> 上枭 -> 上枋 -> 压面石)
    platformStone.push(
      box(w + 0.04, tierH * 0.14, d + 0.04, 0, y0 + tierH * 0.07, zOff),
      box(w - 0.02, tierH * 0.12, d - 0.02, 0, y0 + tierH * 0.20, zOff),
      box(w - 0.02, tierH * 0.12, d - 0.02, 0, y1 - tierH * 0.20, zOff),
      box(w + 0.03, tierH * 0.14, d + 0.03, 0, y1 - tierH * 0.07, zOff),
    );
    // Recessed Sumeru waist (束腰) with projecting vertical corner & rhythmic pilaster piers (间柱)
    platformWaist.push(box(w - 0.15, tierH * 0.48, d - 0.15, 0, y0 + tierH * 0.50, zOff));
    const pierColsX = 14 - i;
    for (let pxIdx = 0; pxIdx <= pierColsX; pxIdx++) {
      const px = THREE.MathUtils.lerp(-w / 2 + 0.08, w / 2 - 0.08, pxIdx / pierColsX);
      platformStone.push(
        box(0.042, tierH * 0.48, 0.035, px, y0 + tierH * 0.50, zOff + d / 2 - 0.065),
        box(0.042, tierH * 0.48, 0.035, px, y0 + tierH * 0.50, zOff - d / 2 + 0.065),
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
    const southRunLen = i === 0 ? 0.42 : 0.35;
    const northRunLen = i === 0 ? 0.36 : 0.29;
    const sideRunLen = i === 0 ? 0.36 : 0.29;
    const zInner = zOff + d / 2 - 0.01;
    const zOuter = zInner + southRunLen;
    const nIn = zOff - d / 2 + 0.01;
    const nOut = nIn - northRunLen;
    const stepsPerTier = 11;
    const southStepD = southRunLen / stepsPerTier;
    const northStepD = northRunLen / stepsPerTier;
    for (let s = 0; s < stepsPerTier; s++) {
      const sh = ((s + 1) / stepsPerTier) * tierH;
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
    // Raised sinuous dragon & sea-cliff relief medallions along the inclined Danbi ramp
    for (let dIdx = 0; dIdx < 5; dIdx++) {
      const t = (dIdx + 0.5) / 5;
      const dz = THREE.MathUtils.lerp(zOuter - 0.02, zInner + 0.01, t);
      const dy = THREE.MathUtils.lerp(y0 + 0.064, y1 + 0.040, t);
      const waveX = Math.sin(dIdx * 1.45) * 0.065;
      danbiSlabs.push(
        box(0.14, 0.022, 0.042, waveX, dy, dz),
        sphere(0.024, -waveX * 0.5, dy + 0.010, dz, 6, 5),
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
        const sh = ((s + 1) / stepsPerTier) * tierH;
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

  add('c01-three-tier-marble-terrace', platformStone, marble, 'foundation', [0, -0.25, 0]);
  add('c01-sumeru-terrace-waists', platformWaist, marbleWaist, 'foundation', [0, -0.25, 0]);
  add('c02-marble-balustrades', balustrades, marble, 'foundation', [0, -0.15, 0]);
  add('c02-dragon-waterspouts', drains, marbleWaist, 'foundation', [0, -0.15, 0]);
  add('c03-ceremonial-stair-treads', stairTreads, marble, 'foundation', [0, -0.2, 0]);
  add('c03-stair-cheeks', stairCheeks, marbleWaist, 'foundation', [0, -0.2, 0]);
  add('c03-imperial-danbi-ramps', danbiSlabs, marbleWaist, 'foundation', [0, -0.18, 0]);

  // Terrace ceremonial furnishings:
  // 1) Tripod bronze incense burners (铜鼎), 2) Bronze crane (铜鹤) & bronze turtle (铜龟),
  // 3) East Sundial (日晷) & West Jialiang grain measure (嘉量), 4) Gilded fire water vats (鎏金铜缸)
  const terraceVessels: Batch = [];
  const terraceGiltVats: Batch = [];
  const vesselPedestals: Batch = [];
  for (const sx of [-1, 1]) {
    // Tripod bronze incense burners (铜鼎) with 3 legs, round cauldron belly, twin ear handles & lid knob
    for (const bx of [1.18, 2.58]) {
      const px = sx * bx;
      const pz = 2.08;
      vesselPedestals.push(
        box(0.16, 0.035, 0.16, px, TERRACE_H + 0.017, pz),
        box(0.12, 0.055, 0.12, px, TERRACE_H + 0.062, pz),
      );
      for (let leg = 0; leg < 3; leg++) {
        const la = (leg / 3) * Math.PI * 2;
        terraceVessels.push(cylinder(0.010, 0.008, 0.055, px + Math.cos(la) * 0.032, TERRACE_H + 0.088, pz + Math.sin(la) * 0.032, 6));
      }
      terraceVessels.push(
        cylinder(0.048, 0.054, 0.065, px, TERRACE_H + 0.135, pz, 12),
        box(0.125, 0.016, 0.016, px, TERRACE_H + 0.202, pz), // twin ear handles
        sphere(0.036, px, TERRACE_H + 0.210, pz, 10, 8),
        cylinder(0.012, 0.005, 0.032, px, TERRACE_H + 0.236, pz, 6),
      );
    }

    // Iconic bronze Crane (铜鹤, inner) & bronze Turtle (铜龟, outer) flanking the central steps
    const craneX = sx * 0.84;
    const craneZ = 2.10;
    vesselPedestals.push(box(0.15, 0.095, 0.15, craneX, TERRACE_H + 0.048, craneZ));
    terraceVessels.push(
      cylinder(0.008, 0.008, 0.085, craneX - 0.014, TERRACE_H + 0.095, craneZ, 6),
      cylinder(0.008, 0.008, 0.085, craneX + 0.014, TERRACE_H + 0.095, craneZ, 6),
      sphere(0.034, craneX, TERRACE_H + 0.185, craneZ, 8, 6),
      bar([craneX, TERRACE_H + 0.20, craneZ + 0.01], [craneX, TERRACE_H + 0.275, craneZ + 0.035], 0.012, 0.012),
      bar([craneX, TERRACE_H + 0.275, craneZ + 0.035], [craneX, TERRACE_H + 0.265, craneZ + 0.072], 0.007, 0.007),
    );

    const turtleX = sx * 1.48;
    const turtleZ = 2.12;
    vesselPedestals.push(box(0.16, 0.085, 0.18, turtleX, TERRACE_H + 0.042, turtleZ));
    terraceVessels.push(
      sphere(0.046, turtleX, TERRACE_H + 0.115, turtleZ, 10, 7),
      bar([turtleX, TERRACE_H + 0.125, turtleZ + 0.03], [turtleX, TERRACE_H + 0.155, turtleZ + 0.075], 0.016, 0.014),
    );

    // Gilded copper fire-fighting water vats (鎏金铜缸) seated on stone pads
    for (const gx of [2.98, 3.24]) {
      const vx = sx * gx;
      const vz = 1.98;
      vesselPedestals.push(cylinder(0.068, 0.072, 0.035, vx, TERRACE_H, vz, 10));
      terraceGiltVats.push(
        cylinder(0.056, 0.076, 0.065, vx, TERRACE_H + 0.035, vz, 12),
        cylinder(0.076, 0.064, 0.045, vx, TERRACE_H + 0.10, vz, 12),
      );
    }
  }

  // East Sundial (日晷, +X) & West Jialiang Imperial Grain Measure Pavilion (嘉量, -X)
  const sunX = 1.80;
  const sunZ = 2.02;
  vesselPedestals.push(
    box(0.20, 0.095, 0.20, sunX, TERRACE_H + 0.048, sunZ),
    new THREE.CylinderGeometry(0.062, 0.062, 0.022, 16)
      .rotateX(0.68)
      .translate(sunX, TERRACE_H + 0.15, sunZ),
  );
  terraceGiltVats.push(
    bar([sunX, TERRACE_H + 0.11, sunZ - 0.04], [sunX, TERRACE_H + 0.19, sunZ + 0.04], 0.008, 0.008),
  );

  const jiaX = -1.80;
  const jiaZ = 2.02;
  vesselPedestals.push(
    box(0.20, 0.095, 0.20, jiaX, TERRACE_H + 0.048, jiaZ),
    box(0.11, 0.11, 0.11, jiaX, TERRACE_H + 0.15, jiaZ),
    box(0.16, 0.032, 0.16, jiaX, TERRACE_H + 0.22, jiaZ),
    cylinder(0.01, 0.08, 0.05, jiaX, TERRACE_H + 0.236, jiaZ, 4),
  );
  terraceGiltVats.push(cylinder(0.036, 0.036, 0.042, jiaX, TERRACE_H + 0.125, jiaZ, 10));

  add('c04-terrace-vessel-pedestals', vesselPedestals, marble, 'foundation', [0, -0.08, 0]);
  add('c04-terrace-bronze-vessels', terraceVessels, bronze, 'foundation', [0, -0.08, 0], 'accent');
  add('c04-terrace-gilt-vats', terraceGiltVats, gilt, 'foundation', [0, -0.08, 0], 'accent');

  // 2. HALL COLONNADE & WALLS (面阔十一间 63.96m × 进深五间 37.20m)
  const hallFloorY = TERRACE_H + 0.05;
  add('c05-hall-floor-plinth', [box(HALL_W + 0.24, 0.055, HALL_D + 0.24, 0, TERRACE_H + 0.027, 0)], marble, 'structure', [0, 0.05, 0]);

  const bayWidths = [0.43, 0.52, 0.54, 0.56, 0.62, 0.856, 0.62, 0.56, 0.54, 0.52, 0.43];
  const colX: number[] = [-3.098];
  for (const bw of bayWidths) colX.push(colX[colX.length - 1] + bw);
  const depthBays = [0.58, 0.72, 0.92, 0.72, 0.58];
  const colZ: number[] = [-1.76];
  for (const bd of depthBays) colZ.push(colZ[colZ.length - 1] + bd);

  const lowerEaveY = hallFloorY + 0.92;
  const colH = lowerEaveY - hallFloorY - 0.08;
  const colR = 0.052;

  const columns: Batch = [];
  const colBases: Batch = [];
  for (let ix = 0; ix < colX.length; ix++) {
    for (let iz = 0; iz < colZ.length; iz++) {
      const isOuter = ix === 0 || ix === colX.length - 1 || iz === 0 || iz === colZ.length - 1;
      const isInnerGold = (ix >= 2 && ix <= 9) && (iz === 1 || iz === 4);
      if (!isOuter && !isInnerGold) continue;
      const x = colX[ix];
      const z = colZ[iz];
      const h = isOuter ? colH : colH + 0.58;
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
  }
  add('c05-column-bases', colBases, marble, 'structure', [0, 0.30, 0]);

  // Recessed main enclosure walls, openwork crimson lattice doors (隔扇门) & sill windows (槛窗)
  const enclosureWalls: Batch = [];
  const doorFrames: Batch = [];
  const latticeBars: Batch = [];
  const giltTrim: Batch = [];
  const glazingPanes: Batch = [];
  const interiorShadow: Batch = [];

  const frontWallZ = colZ[4] + 0.16;
  const backWallZ = colZ[0] + 0.04;
  const sideWallX = colX[colX.length - 1] - 0.04;

  // Solid brick side walls with vermilion plaster + recessed interior shadow core
  enclosureWalls.push(
    box(0.14, colH, HALL_D - 0.24, -sideWallX, hallFloorY + colH / 2, 0),
    box(0.14, colH, HALL_D - 0.24, sideWallX, hallFloorY + colH / 2, 0),
  );
  interiorShadow.push(
    box(HALL_W - 0.96, colH - 0.06, 0.06, 0, hallFloorY + colH / 2, frontWallZ - 0.14),
    box(HALL_W - 2.40, colH - 0.06, 0.06, 0, hallFloorY + colH / 2, backWallZ + 0.14),
  );

  // North (rear) 11 bays: authentic solid vermilion masonry on outer 3 bays each side,
  // central 5 bays (3..7) with north-facing latticed sill windows (槛窗) & central 3-bay lattice doors (隔扇门)
  for (let b = 0; b < 11; b++) {
    const x0 = colX[b];
    const x1 = colX[b + 1];
    const cx = (x0 + x1) / 2;
    const bw = x1 - x0 - 0.09;
    const isNorthOpen = b >= 3 && b <= 7;
    if (!isNorthOpen) {
      enclosureWalls.push(box(x1 - x0 + 0.02, colH, 0.14, cx, hallFloorY + colH / 2, backWallZ));
      continue;
    }
    const isNorthDoor = b >= 4 && b <= 6;
    const sillH = isNorthDoor ? 0.24 : 0.36;
    const transomY = hallFloorY + colH - 0.13;
    const latticeTopY = transomY - 0.02;
    doorFrames.push(
      box(bw + 0.04, sillH, 0.085, cx, hallFloorY + sillH / 2, backWallZ),
      box(bw + 0.04, 0.028, 0.092, cx, transomY, backWallZ),
      box(bw + 0.04, 0.042, 0.096, cx, hallFloorY + colH - 0.025, backWallZ),
    );
    glazingPanes.push(
      box(bw - 0.02, colH - sillH - 0.05, 0.02, cx, hallFloorY + (colH + sillH) * 0.5 - 0.02, backWallZ + 0.026),
    );
    const leaves = b === 5 ? 6 : 4;
    const lw = bw / leaves;
    const latticeH = latticeTopY - (hallFloorY + sillH);
    for (let l = 0; l < leaves; l++) {
      const lx = x0 + 0.045 + (l + 0.5) * lw;
      latticeBars.push(
        box(0.013, colH - 0.05, 0.046, lx - lw * 0.46, hallFloorY + (colH - 0.05) * 0.5, backWallZ - 0.008),
        box(0.009, latticeH, 0.030, lx, hallFloorY + sillH + latticeH * 0.5, backWallZ - 0.006),
      );
      for (let row = 1; row <= 4; row++) {
        const ry = hallFloorY + sillH + (row / 5) * latticeH;
        latticeBars.push(box(lw * 0.88, 0.009, 0.030, lx, ry, backWallZ - 0.006));
      }
      giltTrim.push(
        box(lw * 0.72, 0.014, 0.016, lx, hallFloorY + sillH + 0.010, backWallZ - 0.042),
      );
    }
  }

  // South 11 bays: outer end bays solid vermilion wall, bays 1 & 9 have sill walls + lattice windows (槛窗),
  // central 7 bays (2..8) have full-height multi-leaf openwork lattice doors (隔扇门) with transom (横披)
  for (let b = 0; b < 11; b++) {
    const x0 = colX[b];
    const x1 = colX[b + 1];
    const cx = (x0 + x1) / 2;
    const bw = x1 - x0 - 0.09;
    const isDoorBay = b >= 2 && b <= 8;
    const isOuterWallBay = b === 0 || b === 10;
    if (isOuterWallBay) {
      enclosureWalls.push(box(bw + 0.08, colH, 0.14, cx, hallFloorY + colH / 2, frontWallZ));
      continue;
    }
    const sillH = isDoorBay ? 0.22 : 0.34;
    const transomY = hallFloorY + colH - 0.13;
    const latticeTopY = transomY - 0.02;
    // Lower skirt wall / door skirt panels (裙板), transom rail (中槛) & top lintel (上槛)
    doorFrames.push(
      box(bw, sillH, 0.072, cx, hallFloorY + sillH / 2, frontWallZ),
      box(bw + 0.04, 0.028, 0.088, cx, transomY, frontWallZ),
      box(bw + 0.04, 0.042, 0.092, cx, hallFloorY + colH - 0.025, frontWallZ),
    );
    // Warm recessed glazing/paper screen behind openwork muntin lattice
    glazingPanes.push(
      box(bw - 0.02, colH - sillH - 0.05, 0.02, cx, hallFloorY + (colH + sillH) * 0.5 - 0.02, frontWallZ - 0.026),
    );

    const leaves = b === 5 ? 6 : 4;
    const lw = bw / leaves;
    const latticeH = latticeTopY - (hallFloorY + sillH);
    for (let l = 0; l < leaves; l++) {
      const lx = x0 + 0.045 + (l + 0.5) * lw;
      // Vertical leaf stiles + central mullion
      latticeBars.push(
        box(0.013, colH - 0.05, 0.044, lx - lw * 0.46, hallFloorY + (colH - 0.05) * 0.5, frontWallZ + 0.008),
        box(0.009, latticeH, 0.028, lx, hallFloorY + sillH + latticeH * 0.5, frontWallZ + 0.006),
      );
      // 4 horizontal lattice muntins per leaf (三交六椀菱花格心 rhythm) + transom divider
      for (let row = 1; row <= 4; row++) {
        const ry = hallFloorY + sillH + (row / 5) * latticeH;
        latticeBars.push(box(lw * 0.88, 0.009, 0.028, lx, ry, frontWallZ + 0.006));
      }
      // Transom lattice vertical mullions above middle rail
      latticeBars.push(
        box(0.009, 0.095, 0.028, lx, transomY + 0.055, frontWallZ + 0.006),
        box(lw * 0.88, 0.008, 0.026, lx, transomY + 0.055, frontWallZ + 0.006),
      );
      // Gilded bronze corner hardware & waist trim (包角 / 绦环板)
      giltTrim.push(
        box(lw * 0.76, 0.015, 0.016, lx, hallFloorY + sillH + 0.010, frontWallZ + 0.038),
        box(lw * 0.62, 0.012, 0.014, lx, hallFloorY + sillH * 0.48, frontWallZ + 0.038),
      );
    }
  }

  add('c06-vermilion-enclosure-walls', enclosureWalls, crimson, 'facade', [0, 0.42, 0]);
  add('c06-interior-shadow-core', interiorShadow, interiorDark, 'facade', [0, 0.40, 0], 'dark');
  add('c06-lattice-doors-and-sills', doorFrames, crimson, 'facade', [0, 0.45, 0]);
  add('c06-door-muntins', latticeBars, darkWood, 'facade', [0, 0.45, 0]);
  add('c06-gilded-door-trim', giltTrim, gilt, 'facade', [0, 0.45, 0], 'accent');
  ctx.registerNightGlow(warmGlow, 0xffcc7a, 1.05, 0.05);
  add('c06-sanctuary-paper-glazing', glazingPanes, warmGlow, 'facade', [0, 0.44, 0], 'glazing');

  // 3. LOWER & UPPER ARCHITRAVES (额枋), HEXI PAINTED FRIEZE, MULTI-TIER DOUGONG (斗拱) & EAVE RAFTERS (檐椽/飞椽)
  const beamsBlue: Batch = [];
  const bracketsGreen: Batch = [];
  const beamsGold: Batch = [];
  const eaveRafters: Batch = [];

  const addBracketAndRafterBand = (
    w: number,
    d: number,
    roofW: number,
    roofD: number,
    yTop: number,
    setsX: number,
    setsZ: number,
    scale: number,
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

    // Three-stepped Qing DouGong bracket clusters (坐斗 -> 翘/昂 -> 挑檐枋)
    for (let i = 0; i < setsX; i++) {
      const x = THREE.MathUtils.lerp(-hw + 0.08, hw - 0.08, i / (setsX - 1));
      for (const sz of [-1, 1]) {
        bracketsGreen.push(
          box(0.036 * scale, 0.038 * scale, 0.12 * scale, x, yTop - 0.095 * scale, sz * (hd + 0.025 * scale)),
          box(0.056 * scale, 0.036 * scale, 0.18 * scale, x, yTop - 0.062 * scale, sz * (hd + 0.060 * scale)),
          box(0.082 * scale, 0.032 * scale, 0.24 * scale, x, yTop - 0.028 * scale, sz * (hd + 0.095 * scale)),
        );
      }
    }
    for (let i = 0; i < setsZ; i++) {
      const z = THREE.MathUtils.lerp(-hd + 0.08, hd - 0.08, i / (setsZ - 1));
      for (const sx of [-1, 1]) {
        bracketsGreen.push(
          box(0.12 * scale, 0.038 * scale, 0.036 * scale, sx * (hw + 0.025 * scale), yTop - 0.095 * scale, z),
          box(0.18 * scale, 0.036 * scale, 0.056 * scale, sx * (hw + 0.060 * scale), yTop - 0.062 * scale, z),
          box(0.24 * scale, 0.032 * scale, 0.082 * scale, sx * (hw + 0.095 * scale), yTop - 0.028 * scale, z),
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
        const tip: Point = [x * 0.996, y - 0.031, z * 0.996];
        const root: Point = side < 2
          ? [THREE.MathUtils.clamp(x, -hw, hw), eaveY - 0.065, z - Math.sign(z) * overhangZ]
          : [x - Math.sign(x) * overhangX, eaveY - 0.065, THREE.MathUtils.clamp(z, -hd, hd)];
        eaveRafters.push(bar(root, tip, 0.016 * scale, 0.018 * scale));
      }
    }
  };

  const lowerRoofW = HALL_W + 0.92;
  const lowerRoofD = HALL_D + 0.92;
  addBracketAndRafterBand(HALL_W - 0.16, HALL_D - 0.16, lowerRoofW, lowerRoofD, lowerEaveY + 0.01, 46, 26, 1.0);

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
  addBracketAndRafterBand(upperWallW, upperWallD, upperRoofW, upperRoofD, upperEaveY + 0.01, 38, 20, 0.96);

  add('c07-hexi-architrave-beams', beamsBlue, paintedBlue, 'facade', [0, 0.65, 0]);
  add('c07-dougong-brackets', bracketsGreen, paintedGreen, 'facade', [0, 0.68, 0]);
  add('c07-eave-rafters', eaveRafters, crimson, 'facade', [0, 0.70, 0]);
  add('c07-architrave-gilt-bands', beamsGold, gilt, 'facade', [0, 0.66, 0], 'accent');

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
  add(
    'c08-imperial-plaque-field',
    [box(0.24, 0.31, 0.018, 0, upperEaveY - 0.19, upperWallD / 2 + 0.135)],
    paintedBlue,
    'facade',
    [0, 0.85, 0],
  );

  // 4. DOUBLE-EAVE HIP ROOF (重檐庑殿顶)
  const lowerRoofTopY = upperWallY0 + 0.14;
  const lowerProfile: Parameters<typeof hipRoofSurface> = [lowerRoofW, lowerRoofD, upperWallW * 0.78, lowerEaveY, lowerRoofTopY, 0.06, 0.095];
  const lowerRoof = hipRoofSurface(...lowerProfile);

  const mainRidgeL = upperRoofW - upperRoofD + 0.42;
  const mainRidgeY = TOTAL_H - 0.16;
  const upperProfile: Parameters<typeof hipRoofSurface> = [upperRoofW, upperRoofD, mainRidgeL, upperEaveY, mainRidgeY, 0.11, 0.135];
  const upperRoof = hipRoofSurface(...upperProfile);

  goldTile.side = THREE.DoubleSide;

  const roofSoffits: Batch = [
    box(lowerRoofW - 0.34, 0.042, lowerRoofD - 0.34, 0, lowerEaveY - 0.042, 0),
    box(upperRoofW - 0.34, 0.042, upperRoofD - 0.34, 0, upperEaveY - 0.042, 0),
  ];
  add('c09-roof-soffits', roofSoffits, paintedGreen, 'crown', [0, 1.15, 0]);
  add('c09-lower-glazed-hip-roof', [lowerRoof], goldTile, 'crown', [0, 1.15, 0]);
  add('c09-upper-glazed-hip-roof', [upperRoof], goldTile, 'crown', [0, 1.48, 0]);

  // Main ridge (正脊), sculpted Chiwen dragon finials (正吻/鸱吻), 4 hip ridges (垂脊) & 10 sculpted Ridge Beasts (骑凤仙人 + 十兽)
  const ridges: Batch = [];
  const beasts: Batch = [];
  ridges.push(
    box(mainRidgeL, 0.115, 0.095, 0, mainRidgeY + 0.045, 0),
    box(mainRidgeL + 0.04, 0.032, 0.118, 0, mainRidgeY + 0.105, 0),
  );
  // Sculpted Chiwen dragon finials with mouth clasping ridge, arched tail, dorsal ridge & sword hilt (剑把)
  for (const sx of [-1, 1]) {
    const cx = sx * (mainRidgeL / 2 - 0.02);
    ridges.push(
      box(0.15, 0.14, 0.105, cx, mainRidgeY + 0.055, 0),
      bar([cx, mainRidgeY + 0.09, 0], [cx - sx * 0.085, TOTAL_H - 0.025, 0], 0.082, 0.082),
      bar([cx - sx * 0.085, TOTAL_H - 0.025, 0], [cx - sx * 0.14, TOTAL_H - 0.065, 0], 0.055, 0.055),
      box(0.030, 0.095, 0.030, cx + sx * 0.045, mainRidgeY + 0.14, 0), // dorsal sword hilt (剑把)
    );
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const segs = 10;
      const pAt = (t: number): Point => {
        const [x, y, z] = evalHipRoofPoint(...upperProfile, sz > 0 ? 0 : 1, sx, 1 - t);
        return [x, y + 0.024, z];
      };
      for (let s = 0; s < segs; s++) {
        ridges.push(bar(pAt(s / segs), pAt((s + 1) / segs), 0.062, 0.068));
      }
      // Corner beast plaque & 11 sculpted figurines (骑凤仙人 + 10 脊兽 — unique highest rank in China)
      for (let b = 0; b < 11; b++) {
        const t = 0.68 + (b / 10) * 0.30;
        const pt = pAt(t);
        const by = pt[1] + 0.029;
        const isImmortal = b === 10;
        const isDragon = b === 0;
        const h = isImmortal ? 0.072 : isDragon ? 0.060 : 0.046;
        // Pedestal tile + crouched beast torso + raised head silhouette
        beasts.push(
          box(0.030, 0.014, 0.030, pt[0], by + 0.007, pt[2]),
          box(0.022, h * 0.62, 0.022, pt[0], by + 0.014 + h * 0.31, pt[2]),
          sphere(isImmortal ? 0.016 : 0.013, pt[0] + sx * 0.006, by + 0.014 + h * 0.72, pt[2] + sz * 0.006, 6, 5),
        );
      }

      // Lower roof corner hip ridges + 7 sculpted beasts
      const lowerHip = (v: number): Point => {
        const [x, y, z] = evalHipRoofPoint(...lowerProfile, sz > 0 ? 0 : 1, sx, v);
        return [x, y + 0.019, z];
      };
      for (let s = 0; s < segs; s++) {
        ridges.push(bar(lowerHip(s / segs), lowerHip((s + 1) / segs), 0.056, 0.053));
      }
      for (let b = 0; b < 7; b++) {
        const [bx, y, bz] = lowerHip(0.30 - b * 0.045);
        const by = y + 0.028;
        beasts.push(
          box(0.026, 0.032, 0.026, bx, by + 0.016, bz),
          sphere(0.012, bx + sx * 0.005, by + 0.038, bz + sz * 0.005, 6, 5),
        );
      }
    }
  }

  add('c10-glazed-roof-ridges-and-chiwen', ridges, goldRidge, 'crown', [0, 1.68, 0]);
  const beastsMesh = add('c10-ten-ridge-beasts', beasts, goldRidge, 'crown', [0, 1.72, 0]);
  if (beastsMesh) beastsMesh.userData.beastsPerUpperCorner = 10;

  // Glazed cylindrical tile ribs (筒瓦) across ALL 4 slopes + circular eave tile ends (瓦当) & drip tiles (滴水)
  const tileRibs: Batch = [];
  const eaveEnds: Batch = [];
  const addSlopeRibsAndEnds = (
    profile: Parameters<typeof hipRoofSurface>,
    countNS: number,
    countEW: number,
  ) => {
    for (let side = 0; side < 4; side++) {
      const count = side < 2 ? countNS : countEW;
      for (let i = 1; i < count - 1; i++) {
        const u = (i / (count - 1)) * 2 - 1;
        const pts = Array.from({ length: 11 }, (_, step) => {
          const [x, y, z] = evalHipRoofPoint(...profile, side, u, step * 0.098);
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
