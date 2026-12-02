import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, lathe, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 39. SPACE NEEDLE · SEATTLE (太空针塔)
 * Built 1962 (John Graham & Co.), modernized 2018 (Century Project glass renovation by Olson Kundig):
 * - Total height: 184.4 m (605 ft) to spire tip
 * - Observation saucer diameter: 42.1 m (138 ft) at 158.5 m (520 ft) observation deck
 * - Narrow pinched waist at ~113.7 m (373 ft) with bolted collar ring & radial core struts
 * - 3 sweeping pairs of curved structural steel tripod legs with continuous X-truss lacing flanking
 *   an open-lattice central steel elevator core carrying 3 panoramic glass elevator capsules
 * - 24 radial cantilevered structural steel ribs under the saucer belly
 * - 2018 Century Project angled floor-to-ceiling cantilevered observation glass, 48-panel outward-canting
 *   open-air glass barriers, Skyriser leaning glass benches, revolving Loupe glass ring & white halo roof.
 * Scale: 184.4 m -> 7.376 world units (UNIT = 0.04 -> 25 m = 1.0 u).
 */
const UNIT = 0.04;
const TOTAL_H = 184.4 * UNIT; // 7.376
const WAIST_Y = 113.7 * UNIT; // 4.548
const DECK_Y = 158.5 * UNIT;  // 6.340
const SAUCER_R = (42.1 / 2) * UNIT; // 0.842

type Batch = THREE.BufferGeometry[];

function legRadiusAtY(y: number): number {
  if (y <= WAIST_Y) {
    const t = y / WAIST_Y;
    const inv = 1 - t;
    return 0.255 + 0.605 * Math.pow(inv, 1.85);
  }
  const u = Math.min(1, (y - WAIST_Y) / (DECK_Y - 0.30 - WAIST_Y));
  return 0.255 + 0.325 * Math.pow(u, 1.55);
}

export function buildSpaceNeedle(ctx: ArchitectureBuilderContext) {
  const astronautWhite = stone(ctx, 0xedeae2, 0.36, 0.24, 'wroughtIron');
  const steelFrame = stone(ctx, 0xcfd4d8, 0.32, 0.58, 'brushedMetal');
  const darkCore = stone(ctx, 0x454d56, 0.56, 0.38, 'wroughtIron');
  const darkTrim = stone(ctx, 0x242b34, 0.40, 0.58, 'wroughtIron');
  const glassObs = stone(ctx, 0x5c829a, 0.12, 0.30, 'architecturalGlass');
  const observationBarrier = stone(ctx, 0x92bccd, 0.16, 0.05, 'architecturalGlass');
  observationBarrier.transparent = true;
  observationBarrier.opacity = 0.50;
  observationBarrier.depthWrite = false;
  observationBarrier.side = THREE.DoubleSide;
  const plazaConcrete = stone(ctx, 0x9fa3a6, 0.82, 0.04, 'masonry');
  const beaconRed = stone(ctx, 0xd8322a, 0.25, 0.20, 'glazedCeramic');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `space-needle:${name}`;
    return mesh;
  };

  // ── 1. Ground Plaza & Circular Glass Pavilion Base with 32 Curtain-Wall Mullions ──
  const baseGeos: Batch = [];
  const baseGlass: Batch = [];
  const baseTrim: Batch = [];

  baseGeos.push(cylinder(1.22, 1.20, 0.05, 0, 0, 0, 48));
  baseGeos.push(cylinder(1.14, 1.12, 0.05, 0, 0.05, 0, 48));
  // Lower pavilion ring & cantilevered overhanging roof disk (0.10 -> 0.45)
  baseGlass.push(cylinder(0.75, 0.75, 0.28, 0, 0.10, 0, 36));
  baseGeos.push(cylinder(0.86, 0.82, 0.055, 0, 0.38, 0, 36));
  baseTrim.push(cylinder(0.87, 0.87, 0.018, 0, 0.41, 0, 36));
  // 32 vertical curtain-wall mullions + horizontal transom ring around the ground pavilion
  baseTrim.push(cylinder(0.765, 0.765, 0.014, 0, 0.24, 0, 36));
  for (let m = 0; m < 32; m++) {
    const a = (m / 32) * Math.PI * 2;
    baseTrim.push(
      bar(
        [Math.cos(a) * 0.76, 0.10, Math.sin(a) * 0.76],
        [Math.cos(a) * 0.76, 0.38, Math.sin(a) * 0.76],
        0.012,
        0.016,
      ),
    );
  }
  // Curved entrance canopy jutting out along +Z
  baseGeos.push(box(0.54, 0.036, 0.28, 0, 0.32, 0.86));
  for (const sx of [-0.22, 0.22]) {
    baseTrim.push(cylinder(0.014, 0.014, 0.22, sx, 0.10, 0.96, 8));
  }

  add('c01-plaza-and-base-pavilion', baseGeos, plazaConcrete, 'foundation', [0, -0.45, 0]);
  add('c01-pavilion-mullions', baseTrim, darkTrim, 'foundation', [0, -0.38, 0], 'dark');
  ctx.registerNightGlow(glassObs, 0xffd28a, 1.05, 0.06);
  add('c01-pavilion-glazing', baseGlass, glassObs, 'foundation', [0, -0.35, 0], 'glazing');

  // ── 2. Open-Lattice Central Steel Elevator Core & 3 Panoramic Glass Elevator Capsules ──
  const coreGeos: Batch = [];
  const elevGlass: Batch = [];
  const elevTrim: Batch = [];

  const coreTopY = DECK_Y - 0.22;
  // Inner circular service/stairwell shaft inside the open steel lattice core
  coreGeos.push(cylinder(0.088, 0.078, coreTopY - 0.10, 0, 0.10, 0, 12));

  // 6 corner vertical steel columns + horizontal ring tiers + continuous diagonal X-bracing
  const coreFloors = 16;
  for (let f = 0; f < coreFloors; f++) {
    const t0 = f / coreFloors;
    const t1 = (f + 1) / coreFloors;
    const y0 = THREE.MathUtils.lerp(0.10, coreTopY, t0);
    const y1 = THREE.MathUtils.lerp(0.10, coreTopY, t1);
    const r0 = THREE.MathUtils.lerp(0.168, 0.142, t0);
    const r1 = THREE.MathUtils.lerp(0.168, 0.142, t1);

    for (let s = 0; s < 6; s++) {
      const a0 = (s / 6) * Math.PI * 2;
      const a1 = ((s + 1) / 6) * Math.PI * 2;
      const p00: Point = [Math.cos(a0) * r0, y0, Math.sin(a0) * r0];
      const p01: Point = [Math.cos(a0) * r1, y1, Math.sin(a0) * r1];
      const p10: Point = [Math.cos(a1) * r0, y0, Math.sin(a1) * r0];
      const p11: Point = [Math.cos(a1) * r1, y1, Math.sin(a1) * r1];
      // Vertical chord + horizontal ring + X-brace
      coreGeos.push(bar(p00, p01, 0.022, 0.022));
      coreGeos.push(bar(p01, p11, 0.018, 0.018));
      coreGeos.push(bar(p00, p11, 0.011, 0.011));
      coreGeos.push(bar(p10, p01, 0.011, 0.011));
    }
  }

  // 3 exterior twin-rail elevator tracks & detailed glazed panoramic capsules between the 3 tripod leg pairs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
    const tx = -Math.sin(a);
    const tz = Math.cos(a);
    for (const side of [-1, 1]) {
      const rBot = 0.185;
      const rTop = 0.160;
      const pBot: Point = [Math.cos(a) * rBot + tx * side * 0.032, 0.10, Math.sin(a) * rBot + tz * side * 0.032];
      const pTop: Point = [Math.cos(a) * rTop + tx * side * 0.028, coreTopY, Math.sin(a) * rTop + tz * side * 0.028];
      coreGeos.push(bar(pBot, pTop, 0.016, 0.020));
    }
    // Panoramic elevator capsule at staggered heights with top/bottom metallic cowlings & cabin glass
    const capY = 1.55 + i * 1.48;
    const tCap = (capY - 0.10) / (coreTopY - 0.10);
    const rCap = THREE.MathUtils.lerp(0.205, 0.178, tCap);
    const cx = Math.cos(a) * rCap;
    const cz = Math.sin(a) * rCap;
    elevGlass.push(cylinder(0.056, 0.052, 0.16, cx, capY, cz, 12));
    elevTrim.push(cylinder(0.062, 0.044, 0.042, cx, capY + 0.16, cz, 12)); // Upper aerodynamic cowl
    elevTrim.push(cylinder(0.044, 0.062, 0.042, cx, capY - 0.042, cz, 12)); // Lower aerodynamic cowl
    elevTrim.push(cylinder(0.060, 0.060, 0.014, cx, capY + 0.075, cz, 12)); // Mid-window steel transom
  }

  add('c02-central-elevator-core', coreGeos, darkCore, 'structure', [0, 0, 0]);
  add('c02-elevator-capsule-frames', elevTrim, steelFrame, 'structure', [0, 0.08, 0], 'accent');
  add('c02-elevator-capsules', elevGlass, glassObs, 'structure', [0, 0.1, 0], 'glazing');

  // ── 3. Three Paired Sweeping Tripod Steel Legs, Dense X-Lacing & Bolted Waist Collar ──
  const legsGeos: Batch = [];
  const braceGeos: Batch = [];
  const legTopY = DECK_Y - 0.28;
  const segs = 32;

  for (let leg = 0; leg < 3; leg++) {
    const baseAng = (leg / 3) * Math.PI * 2;
    const spreadRad = 0.245;
    const pairPoint = (t: number, side: -1 | 1): Point => {
      const y = THREE.MathUtils.lerp(0.08, legTopY, t);
      const r = legRadiusAtY(y);
      const angOff = side * spreadRad * (0.43 + 0.57 * Math.abs(y - WAIST_Y) / WAIST_Y);
      const a = baseAng + angOff;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };

    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const pL0 = pairPoint(t0, -1);
      const pL1 = pairPoint(t1, -1);
      const pR0 = pairPoint(t0, 1);
      const pR1 = pairPoint(t1, 1);
      const thick = THREE.MathUtils.lerp(0.096, 0.066, Math.sin(t0 * Math.PI * 0.85));

      legsGeos.push(bar(pL0, pL1, thick, thick * 1.20));
      legsGeos.push(bar(pR0, pR1, thick, thick * 1.20));

      // Continuous horizontal tie & double X-truss lacing connecting the paired legs
      if (s > 0 && s < segs) {
        braceGeos.push(bar(pL0, pR0, 0.024, 0.024));
        braceGeos.push(bar(pL0, pR1, 0.016, 0.016));
        braceGeos.push(bar(pR0, pL1, 0.016, 0.016));
      }
    }

    // Horizontal steel tie collars & radial core bracing struts at 100 ft, 200 ft, 373 ft waist, and 450 ft flare
    for (const ringY of [1.25, 2.55, WAIST_Y, 5.48]) {
      const t = (ringY - 0.08) / (legTopY - 0.08);
      const pL = pairPoint(t, -1);
      const pR = pairPoint(t, 1);
      const nextAng = ((leg + 1) / 3) * Math.PI * 2;
      const r = legRadiusAtY(ringY);
      const nextA = nextAng - spreadRad * (0.43 + 0.57 * Math.abs(ringY - WAIST_Y) / WAIST_Y);
      const pNext: Point = [Math.cos(nextA) * r, ringY, Math.sin(nextA) * r];
      const coreR = THREE.MathUtils.lerp(0.168, 0.142, t);
      const pCore: Point = [Math.cos(baseAng) * coreR, ringY, Math.sin(baseAng) * coreR];
      const pMid: Point = [(pL[0] + pR[0]) * 0.5, ringY, (pL[2] + pR[2]) * 0.5];
      braceGeos.push(bar(pL, pR, 0.044, 0.044));
      braceGeos.push(bar(pR, pNext, 0.036, 0.036));
      braceGeos.push(bar(pMid, pCore, 0.028, 0.028));
    }

    // Capital triangular gusset brackets supporting underside of saucer
    const capT = 0.96;
    const pL = pairPoint(capT, -1);
    const pR = pairPoint(capT, 1);
    const outerSaucer: Point = [
      Math.cos(baseAng) * (SAUCER_R * 0.90),
      DECK_Y - 0.13,
      Math.sin(baseAng) * (SAUCER_R * 0.90),
    ];
    legsGeos.push(bar(pL, outerSaucer, 0.056, 0.056));
    legsGeos.push(bar(pR, outerSaucer, 0.056, 0.056));
  }

  // Iconic cinched 373 ft structural waist collar with twin bolted flange rings
  braceGeos.push(cylinder(0.288, 0.288, 0.075, 0, WAIST_Y - 0.037, 0, 24));
  braceGeos.push(cylinder(0.312, 0.312, 0.018, 0, WAIST_Y - 0.038, 0, 24));
  braceGeos.push(cylinder(0.312, 0.312, 0.018, 0, WAIST_Y + 0.024, 0, 24));

  add('c03-paired-tripod-steel-legs', legsGeos, astronautWhite, 'structure', [0, 0.15, 0]);
  add('c04-tripod-lacing-and-waist-ring', braceGeos, steelFrame, 'structure', [0, 0.22, 0]);

  // ── 4. Three-Level Top House Saucer (42.1 m dia) with 24 Underbelly Ribs & 2018 Century Project Glass ──
  const saucerShell: Batch = [];
  const saucerHalo: Batch = [];
  const saucerGlass: Batch = [];
  const saucerTrim: Batch = [];
  const saucerBarrier: Batch = [];

  // Underbelly sculpted conical dish & rotating Loupe soffit
  const underbellyProfile: Plan[] = [
    [0.24, -0.34],
    [0.54, -0.25],
    [0.74, -0.14],
    [SAUCER_R * 0.95, -0.04],
    [SAUCER_R * 0.97, 0.02],
    [SAUCER_R * 0.88, 0.02],
    [0.24, -0.34],
  ];
  saucerShell.push(lathe(underbellyProfile, 0, DECK_Y - 0.10, 0, 48));

  // 24 radial cantilevered structural steel floor ribs visible under the saucer belly!
  for (let r = 0; r < 24; r++) {
    const a = (r / 24) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const underside = ([radius, offset]: Plan): Point =>
        [Math.cos(a) * radius, DECK_Y - 0.111 + offset, Math.sin(a) * radius];
      saucerShell.push(bar(underside(underbellyProfile[k]), underside(underbellyProfile[k + 1]), 0.014, 0.020));
    }
  }
  // Translucent revolving Loupe glass floor ring inset into the saucer underbelly rim
  saucerGlass.push(cylinder(SAUCER_R * 0.82, SAUCER_R * 0.93, 0.022, 0, DECK_Y - 0.14, 0, 48));

  // Level 1 (The Loupe 500 ft rotating restaurant level — outward-sloping floor-to-ceiling glass + 48 mullions)
  const loupeY0 = DECK_Y - 0.08;
  const loupeY1 = DECK_Y + 0.095;
  saucerGlass.push(cylinder(SAUCER_R * 0.84, SAUCER_R * 0.93, loupeY1 - loupeY0, 0, loupeY0, 0, 48));
  for (let m = 0; m < 48; m++) {
    const a = (m / 48) * Math.PI * 2;
    saucerTrim.push(
      bar(
        [Math.cos(a) * SAUCER_R * 0.845, loupeY0, Math.sin(a) * SAUCER_R * 0.845],
        [Math.cos(a) * SAUCER_R * 0.935, loupeY1, Math.sin(a) * SAUCER_R * 0.935],
        0.008,
        0.012,
      ),
    );
  }
  // Exterior structural fin slab between Loupe & main 520 ft observation deck
  saucerShell.push(cylinder(SAUCER_R * 0.99, SAUCER_R * 1.03, 0.055, 0, loupeY1, 0, 48));
  saucerTrim.push(cylinder(SAUCER_R * 1.035, SAUCER_R * 1.035, 0.016, 0, loupeY1 + 0.038, 0, 48));

  // Level 2 (Main 520 ft Observation Deck — 2018 outward-canting floor-to-ceiling glass + 48 glass barriers + 12 Skyrisers)
  const obsY0 = loupeY1 + 0.055;
  const obsY1 = obsY0 + 0.205;
  saucerGlass.push(cylinder(SAUCER_R * 0.72, SAUCER_R * 0.79, obsY1 - obsY0, 0, obsY0, 0, 48));
  // 48 outward-canting (11°) frameless open-air glass barrier panels & clamp stanchions
  const barrierR = SAUCER_R * 0.976;
  const barrierH = 0.125;
  const barrierLean = Math.tan(THREE.MathUtils.degToRad(11));
  saucerBarrier.push(new THREE.CylinderGeometry(barrierR + barrierLean * barrierH, barrierR, barrierH, 48, 1, true)
    .translate(0, obsY0 + barrierH / 2, 0));
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    // Inner structural mullion fin every 2nd panel
    if (i % 2 === 0) {
      saucerTrim.push(
        bar(
          [Math.cos(a) * SAUCER_R * 0.73, obsY0, Math.sin(a) * SAUCER_R * 0.73],
          [Math.cos(a) * SAUCER_R * 0.80, obsY1, Math.sin(a) * SAUCER_R * 0.80],
          0.014,
          0.020,
        ),
      );
    }
    // Outer glass barrier base steel clamp stanchion
    saucerTrim.push(
      bar(
        [Math.cos(a) * barrierR, obsY0, Math.sin(a) * barrierR],
        [Math.cos(a) * (barrierR + barrierLean * 0.035), obsY0 + 0.035, Math.sin(a) * (barrierR + barrierLean * 0.035)],
        0.008,
        0.012,
      ),
    );
    // 12 cantilevered Skyriser leaning glass benches around the observation deck perimeter!
    if (i % 4 === 0) {
      const benchR = SAUCER_R * 0.985;
      saucerGlass.push(
        new THREE.BoxGeometry(0.11, 0.018, 0.068)
          .rotateX(0.18)
          .rotateY(-a + Math.PI / 2)
          .translate(Math.cos(a) * benchR, obsY0 + 0.048, Math.sin(a) * benchR),
      );
    }
  }

  // Overhanging halo in Astronaut White, restored after the anniversary repaint.
  const roofProfile: Plan[] = [
    [SAUCER_R * 0.76, 0.0],
    [SAUCER_R * 1.01, 0.012],
    [SAUCER_R * 0.99, 0.062],
    [SAUCER_R * 0.62, 0.145],
    [SAUCER_R * 0.44, 0.175],
    [0.21, 0.245],
    [0.08, 0.255],
  ];
  saucerHalo.push(lathe(roofProfile, 0, obsY1, 0, 48));
  // The roof skin meets the perimeter fascia without raised dark seams across the top.
  saucerTrim.push(cylinder(SAUCER_R * 1.00, SAUCER_R * 0.98, 0.026, 0, obsY1 + 0.025, 0, 48));
  // Louvered dark ring around upper mechanical penthouse drum
  saucerTrim.push(cylinder(0.32, 0.29, 0.042, 0, obsY1 + 0.185, 0, 24));

  // ── 5. Multi-Stage Spire Mast, Maintenance Galleries & Red Aviation Beacon reaching 184.4 m (7.376 u) ──
  const spireGeos: Batch = [];
  const beaconGeos: Batch = [];
  const spireBaseY = obsY1 + 0.23;
  const spireH = TOTAL_H - spireBaseY; // hits exact TOTAL_H = 7.376
  const spireProfile: Plan[] = [
    [0.095, 0.0],
    [0.080, spireH * 0.18],
    [0.048, spireH * 0.24],
    [0.042, spireH * 0.62],
    [0.022, spireH * 0.66],
    [0.014, spireH * 0.94],
    [0.008, spireH - 0.022],
  ];
  spireGeos.push(lathe(spireProfile, 0, spireBaseY, 0, 16));
  // 3 circular mast maintenance galleries with stanchions & vertical access ladder rail
  for (const [frac, rad] of [
    [0.22, 0.082],
    [0.44, 0.062],
    [0.64, 0.052],
  ] as const) {
    const gy = spireBaseY + spireH * frac;
    spireGeos.push(cylinder(rad, rad, 0.018, 0, gy, 0, 16));
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      spireGeos.push(
        bar(
          [Math.cos(a) * rad, gy + 0.01, Math.sin(a) * rad],
          [Math.cos(a) * rad, gy + 0.042, Math.sin(a) * rad],
          0.006,
          0.006,
        ),
      );
    }
  }
  spireGeos.push(bar([0.055, spireBaseY + 0.02, 0], [0.028, spireBaseY + spireH * 0.68, 0], 0.008, 0.008));
  // Glowing red aviation warning beacon at the spire crown tip
  beaconGeos.push(sphere(0.016, 0, TOTAL_H - 0.016, 0, 10, 8));

  add('c05-top-house-saucer-shell', saucerShell, astronautWhite, 'crown', [0, 0.95, 0]);
  add('c05-astronaut-white-halo-roof', saucerHalo, astronautWhite, 'crown', [0, 1.02, 0]);
  add('c06-century-project-observation-glass', saucerGlass, glassObs, 'crown', [0, 0.98, 0], 'glazing');
  add('c06-open-air-leaning-glass-barrier', saucerBarrier, observationBarrier, 'crown', [0, 0.98, 0], 'glazing');
  add('c07-saucer-mullions-and-halo-trim', saucerTrim, darkTrim, 'crown', [0, 1.05, 0], 'dark');
  add('c08-crown-antenna-spire', spireGeos, steelFrame, 'crown', [0, 1.55, 0], 'accent');
  ctx.registerNightGlow(beaconRed, 0xff3b30, 1.6, 0.25);
  add('c08-aviation-warning-beacon', beaconGeos, beaconRed, 'crown', [0, 1.62, 0], 'accent');
}
