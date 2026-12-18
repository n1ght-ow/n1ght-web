import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 33. SHANGHAI TOWER (上海中心大厦 · 陆家嘴)
 * Gensler & Thornton Tomasetti (2015). 632.0 m to the top of the fin-truss crown.
 * Geometry / details used here (Gensler project archive + Tongji facade papers):
 * - Rounded-triangle outer double-skin curtain wall made of alternating arcs, with one
 *   corner opened by a 95° V-shaped strake; the plan twists clockwise 120° continuously and
 *   scales to 55% of its base outline at the top (Tongji / Gensler: 顶部为底部的 55%).
 * - 9 stacked cylindrical vertical communities (12–15 floors each) with a straight
 *   30 m × 30 m concrete core. The inner and outer glass skins are separated and only join at
 *   the nine sky-lobby / refuge / MEP bands; 21 sky gardens sit in the cavity.
 * - 128 floor spandrel rings, 36 helical mullions + strake ribs, 9 dark sky-garden louver belts.
 * - Crown: oblique scooped rim (≈48 m height difference), lantern louver grid at the top,
 *   three large turbine bays with 270 wind turbines (3 groups of 90) and a closed roof cap.
 * - 36.9 m five-storey curved glass podium: sweeping gold cladding, metal roof cowl & canopy.
 * Scale: 632 m -> 9.48 world units (UNIT = 0.015 -> 100 m = 1.50 u).
 */
const UNIT = 0.015;
const TOTAL_H = 632.0 * UNIT; // 9.48
const PODIUM_H = 36.9 * UNIT; // 0.5535
const FLOOR_COUNT = 128;
const FLOOR_TOP_Y = 8.72; // ~581 m: top of the occupied floor stack, beneath the crown
const ZONE_COUNT = 9;
const ZONE_BASE_Y = 0.08;
const ZONE_TOP_Y = 8.42;
const NOTCH_CENTER = Math.PI / 3;
const NOTCH_HALF_WIDTH = 0.24; // rad — with NOTCH_DEPTH this gives the documented 95° V opening
const NOTCH_DEPTH = 0.245;
const CROWN_TURBINE_GROUPS = 3;
const CROWN_TURBINES_PER_GROUP = 90;
const CROWN_TURBINE_COUNT = CROWN_TURBINE_GROUPS * CROWN_TURBINES_PER_GROUP; // 270

type Batch = THREE.BufferGeometry[];

/** Height of the oblique outer-skin rim: highest at θ=0.35, lowest on the opposite side. */
function rimElevation(theta: number): number {
  return TOTAL_H - 0.72 * (0.5 - 0.5 * Math.cos(theta - 0.35));
}

function outerSkinPoint(theta: number, t: number, scaleOffset = 1.0): Point {
  const baseR = 0.635;
  // Tongji / Gensler: the outer curtain wall scales to 55% of its base outline at the top,
  // continuously (exponential) — "顶部为底部的 55%".
  const taper = Math.pow(0.55, t);
  const rBase = baseR * taper * scaleOffset;
  const lobe = 1 + 0.135 * Math.cos(3 * theta) + 0.022 * Math.cos(6 * theta);

  // 95° V-shaped strake: linear V (not a soft dent) cut into one of the three lobes.
  const dAng = Math.atan2(Math.sin(theta - NOTCH_CENTER), Math.cos(theta - NOTCH_CENTER));
  let notchFactor = 1.0;
  if (Math.abs(dAng) < NOTCH_HALF_WIDTH) {
    notchFactor = 1 - NOTCH_DEPTH * (1 - Math.abs(dAng) / NOTCH_HALF_WIDTH);
  }

  const r = rBase * lobe * notchFactor;
  const twist = -t * ((120 * Math.PI) / 180);
  const worldTheta = theta + twist;
  const y = t * rimElevation(theta);

  return [Math.cos(worldTheta) * r, y, Math.sin(worldTheta) * r];
}

function skinAtElevation(theta: number, y: number, scaleOffset = 1.0): Point {
  return outerSkinPoint(theta, y / rimElevation(theta), scaleOffset);
}

function buildTwistedCurtainWall(uSegs: number, vSegs: number, scaleOffset = 1.0): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const t = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const theta = (iu / uSegs) * Math.PI * 2;
      positions.push(...outerSkinPoint(theta, t, scaleOffset));
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const i0 = iv * stride + iu;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved ribbon on the twisted outer envelope between two elevation functions.
 * Same winding as `buildTwistedCurtainWall`, so its front side faces outward.
 */
function buildSkinRibbon(
  uSegs: number,
  vSegs: number,
  lowY: (theta: number) => number,
  highY: (theta: number) => number,
  scaleOffset: number,
  thetaStart = 0,
  thetaEnd = Math.PI * 2,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let iv = 0; iv <= vSegs; iv++) {
    const f = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const theta = thetaStart + (thetaEnd - thetaStart) * (iu / uSegs);
      const y = lowY(theta) + (highY(theta) - lowY(theta)) * f;
      positions.push(...skinAtElevation(theta, y, scaleOffset));
    }
  }
  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const i0 = iv * stride + iu;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildShanghaiTower(ctx: ArchitectureBuilderContext) {
  const outerGlass = stone(ctx, 0x7ca6c0, 0.11, 0.34, 'architecturalGlass');
  outerGlass.transparent = true;
  outerGlass.opacity = 0.64;
  outerGlass.side = THREE.DoubleSide;
  const innerGlass = stone(ctx, 0x263c52, 0.20, 0.28, 'architecturalGlass');
  const aluMullion = stone(ctx, 0xa8b6c0, 0.30, 0.66, 'brushedMetal');
  const beltTruss = stone(ctx, 0x35404c, 0.38, 0.68, 'brushedMetal');
  const podiumStone = stone(ctx, 0xc9c6be, 0.76, 0.04, 'masonry');
  const coreConcrete = stone(ctx, 0x8a9198, 0.72, 0.08, 'masonry');
  // New visible-reference materials.
  const louverDark = stone(ctx, 0x243440, 0.46, 0.38, 'brushedMetal');
  const crownMetal = stone(ctx, 0x9aabb8, 0.28, 0.62, 'brushedMetal');
  const crownRoof = stone(ctx, 0x637787, 0.36, 0.5, 'brushedMetal');
  const podiumGold = stone(ctx, 0xb08a4f, 0.34, 0.72, 'gildedMetal');
  const podiumGoldJoint = stone(ctx, 0x82643a, 0.48, 0.6, 'gildedMetal');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `shanghai-tower:${name}`;
    return mesh;
  };

  // ── 1. Curved 5-Story Glazed Podium (36.9 m) & Lujiazui Plaza Plinth ──
  const plazaGeos: Batch = [];
  const podiumGlassGeos: Batch = [];
  const podiumBandGeos: Batch = [];
  const podiumMullionGeos: Batch = [];

  plazaGeos.push(
    box(2.92, 0.06, 2.72, 0, 0.03, 0),
    box(2.74, 0.03, 2.54, 0, 0.075, 0),
  );

  const podCentre: Plan = [0.16, 0.08];
  const podPoint = (a: number, scale = 1): Plan => {
    const rx = 1.18 + 0.24 * Math.cos(a - 0.5);
    const rz = 0.96 + 0.18 * Math.sin(a * 2 + 0.4);
    return [Math.cos(a) * rx * scale + podCentre[0], Math.sin(a) * rz * scale + podCentre[1]];
  };
  const podPts: Plan[] = [];
  const podSegs = 36;
  for (let i = 0; i < podSegs; i++) {
    podPts.push(podPoint((i / podSegs) * Math.PI * 2));
  }
  podiumGlassGeos.push(footprint(podPts, 0.08, PODIUM_H - 0.08));

  // Horizontal floor-slab louvers + vertical curtain-wall mullions around the curved podium
  for (let f = 1; f <= 5; f++) {
    const fy = 0.08 + (f / 5) * (PODIUM_H - 0.08);
    const scale = f === 5 ? 1.032 : 1.014;
    const bandPts: Plan[] = podPts.map(([px, pz]) => [(px - 0.16) * scale + 0.16, (pz - 0.08) * scale + 0.08]);
    podiumBandGeos.push(footprint(bandPts, fy - 0.018, 0.026));
  }
  for (let i = 0; i < podSegs; i++) {
    const [px, pz] = podPts[i];
    podiumMullionGeos.push(
      box(0.014, PODIUM_H - 0.08, 0.026, (px - 0.16) * 1.012 + 0.16, 0.08 + (PODIUM_H - 0.08) * 0.5, (pz - 0.08) * 1.012 + 0.08),
    );
  }
  // Cantilevered glass-and-steel main entrance canopy on South-East plaza approach
  podiumMullionGeos.push(
    box(0.72, 0.028, 0.34, 0.45, 0.26, 1.18),
    bar([0.16, 0.42, 0.96], [0.16, 0.27, 1.32], 0.014, 0.014),
    bar([0.74, 0.42, 0.96], [0.74, 0.27, 1.32], 0.014, 0.014),
  );

  add('c01-lujiazui-granite-plaza', plazaGeos, podiumStone, 'foundation', [0, -0.45, 0]);
  ctx.registerNightGlow(innerGlass, 0xffd28a, 1.05, 0.06);
  add('c02-five-story-curved-podium', podiumGlassGeos, innerGlass, 'foundation', [0, -0.25, 0], 'glazing');
  add('c02-podium-five-floor-slab-bands', podiumBandGeos, aluMullion, 'foundation', [0, -0.20, 0]);
  add('c02-podium-mullions-and-entrance-canopy', podiumMullionGeos, aluMullion, 'foundation', [0, -0.20, 0]);

  // ── 1b. Golden sweeping podium cladding + metal roof cowl (visible in shanghai-high.jpg) ──
  // The retail / conference podium wears a huge curved gold shell facing the street; above it a
  // silver roof cowl curls over the dark glass storeys. This is the most recognisable podium detail.
  const goldA0 = -0.18;
  const goldA1 = 1.94;
  const goldBaseY = 0.09;
  const goldTopAt = (a: number): number => {
    const u = Math.min(1, Math.max(0, (a - goldA0) / (goldA1 - goldA0)));
    const bulge = Math.pow(Math.sin(Math.PI * u), 0.65);
    return 0.1 + (PODIUM_H - 0.11) * (0.56 + 0.42 * bulge);
  };
  const goldShellGeos: Batch = [];
  const goldJointGeos: Batch = [];
  const goldTrimGeos: Batch = [];
  const podiumCowlGeos: Batch = [];

  const buildPodRibbon = (
    a0: number,
    a1: number,
    lowY: (a: number) => number,
    highY: (a: number) => number,
    scale: number,
    uSegs: number,
    vSegs = 1,
  ): THREE.BufferGeometry => {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let iv = 0; iv <= vSegs; iv++) {
      const f = iv / vSegs;
      for (let iu = 0; iu <= uSegs; iu++) {
        const a = a0 + (a1 - a0) * (iu / uSegs);
        const y = lowY(a) + (highY(a) - lowY(a)) * f;
        const [x, z] = podPoint(a, scale);
        positions.push(x, y, z);
      }
    }
    const stride = uSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const i0 = iv * stride + iu;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  goldShellGeos.push(
    buildPodRibbon(goldA0, goldA1, () => goldBaseY, goldTopAt, 1.045, 44, 5),
  );
  const goldJoints = 24;
  for (let j = 0; j < goldJoints; j++) {
    const a = goldA0 + ((j + 0.5) / goldJoints) * (goldA1 - goldA0);
    const [x, z] = podPoint(a, 1.048);
    goldJointGeos.push(bar([x, goldBaseY + 0.005, z], [x, goldTopAt(a) - 0.006, z], 0.008, 0.012));
  }
  goldTrimGeos.push(
    buildPodRibbon(goldA0, goldA1, (a) => goldTopAt(a) - 0.012, (a) => goldTopAt(a) + 0.014, 1.046, 44),
    buildPodRibbon(goldA0, goldA1, () => goldBaseY - 0.004, () => goldBaseY + 0.018, 1.046, 44),
  );
  // A continuous brushed-metal roof cowl above the podium glass and the gold shell.
  podiumCowlGeos.push(
    buildPodRibbon(0, Math.PI * 2, () => PODIUM_H - 0.04, () => PODIUM_H + 0.022, 1.07, 72),
  );

  add('c01-podium-gold-sweeping-shell', goldShellGeos, podiumGold, 'foundation', [0, -0.16, 0], 'accent');
  add('c01-podium-gold-panel-joints', goldJointGeos, podiumGoldJoint, 'foundation', [0, -0.16, 0], 'accent');
  add('c01-podium-gold-crest-trim', goldTrimGeos, aluMullion, 'foundation', [0, -0.18, 0], 'accent');
  add('c02-podium-sweeping-metal-roof-cowl', podiumCowlGeos, aluMullion, 'foundation', [0, -0.18, 0], 'accent');

  // ── 2. Inner Cylindrical 9-Zone Structural Core, Sky-Garden Strut Rings ──
  const innerZoneGeos: Batch = [];
  const beltGeos: Batch = [];
  const outriggerStruts: Batch = [];
  const crownCoreGeos: Batch = [];

  const zoneH = (ZONE_TOP_Y - ZONE_BASE_Y) / ZONE_COUNT;
  const zoneRadii: number[] = [];

  for (let z = 0; z < ZONE_COUNT; z++) {
    const y0 = ZONE_BASE_Y + z * zoneH;
    const yTop = y0 + zoneH;
    const tMid = (z + 0.5) / ZONE_COUNT;
    let rCyl = 0.50 * (1 - 0.50 * Math.pow(tMid, 0.92));
    for (let i = 0; i < 48; i++) {
      const theta = i * Math.PI / 24;
      const rel = Math.atan2(Math.sin(theta - NOTCH_CENTER), Math.cos(theta - NOTCH_CENTER));
      if (Math.abs(rel) < NOTCH_HALF_WIDTH + 0.12) continue; // the empty V strake is not a floor limit
      const [x, , zz] = skinAtElevation(theta, yTop);
      rCyl = Math.min(rCyl, (Math.hypot(x, zz) - 0.016) / 1.065);
    }
    zoneRadii.push(rCyl);

    // Each of the nine vertical communities is its own straight cylindrical volume (stepped
    // diameter between zones), not one continuous cone.
    innerZoneGeos.push(cylinder(rCyl, rCyl, zoneH - 0.10, 0, y0, 0, 28));
    for (let fl = 1; fl <= 3; fl++) {
      const fy = y0 + (fl / 4) * (zoneH - 0.10);
      outriggerStruts.push(cylinder(rCyl * 1.015, rCyl * 1.015, 0.016, 0, fy, 0, 24));
    }

    // Double-story mechanical sky-garden belt truss band with recessed louver ribs
    beltGeos.push(
      cylinder(rCyl * 1.045, rCyl * 1.045, 0.095, 0, yTop - 0.095, 0, 28),
      cylinder(rCyl * 1.065, rCyl * 1.065, 0.018, 0, yTop - 0.018, 0, 28),
      cylinder(rCyl * 1.065, rCyl * 1.065, 0.018, 0, yTop - 0.095, 0, 28),
    );

    // 12 radial steel horizontal outrigger strut arms suspending the outer curtain wall from each sky-garden ring!
    if (yTop < 8.6) {
      for (let s = 0; s < 12; s++) {
        const ang = (s / 12) * Math.PI * 2;
        const pOuter = skinAtElevation(ang, yTop - 0.05, 0.986);
        const worldAng = Math.atan2(pOuter[2], pOuter[0]);
        const pInner: Point = [Math.cos(worldAng) * rCyl, pOuter[1], Math.sin(worldAng) * rCyl];
        outriggerStruts.push(bar(pInner, pOuter, 0.016, 0.018));
      }
    }
  }

  // Straight 30 m × 30 m concrete core (0.45 u × 0.45 u in plan) + crown service deck.
  crownCoreGeos.push(
    box(0.45, 8.56, 0.45, 0, ZONE_BASE_Y + 8.56 / 2, 0),
    cylinder(0.19, 0.19, 0.02, 0, 8.64, 0, 24),
  );

  const zoneMesh = add('c03-nine-stacked-inner-cylinders', innerZoneGeos, innerGlass, 'structure', [0, 0.15, 0], 'glazing');
  if (zoneMesh) {
    zoneMesh.userData.zoneCount = ZONE_COUNT;
    zoneMesh.userData.zoneDiametersMetres = zoneRadii.map((r) => Number((r * 2 / UNIT).toFixed(1)));
  }
  add('c04-sky-garden-mechanical-belts', beltGeos, beltTruss, 'structure', [0, 0.25, 0], 'dark');
  add('c04-double-skin-outrigger-struts', outriggerStruts, aluMullion, 'structure', [0, 0.30, 0]);
  add('c04-central-core-and-crown-deck', crownCoreGeos, coreConcrete, 'structure', [0, 0.35, 0]);

  // ── 3. Outer Double-Skin Twisting Glass Curtain Wall (120° Rotation + 95° V-Notch) ──
  const skinGeo = buildTwistedCurtainWall(144, 96, 1.0);
  ctx.registerNightGlow(outerGlass, 0xffd28a, 0.72, 0.04);
  add('c05-outer-twisting-curtain-wall', [skinGeo], outerGlass, 'facade', [0, 0.45, 0], 'glazing');

  // ── 4. Dense Helical Mullions, 128 Floor Spandrels & 9 Sky-Garden Louver Belts ──
  const ribGeos: Batch = [];
  const spandrelGeos: Batch = [];
  const skyBeltDarkGeos: Batch = [];
  const skyBeltTrimGeos: Batch = [];
  const crownRimGeos: Batch = [];

  // 36 continuous helical aluminum mullion fins + emphatic V-notch strake edge ribs
  const ribAngleSet = new Set<number>();
  for (let i = 0; i < 36; i++) ribAngleSet.add((i / 36) * Math.PI * 2);
  ribAngleSet.add(NOTCH_CENTER - NOTCH_HALF_WIDTH);
  ribAngleSet.add(NOTCH_CENTER);
  ribAngleSet.add(NOTCH_CENTER + NOTCH_HALF_WIDTH);
  const ribAngles = [...ribAngleSet].sort((a, b) => a - b);

  const vSteps = 96;
  for (const ang of ribAngles) {
    const isNotchEdge =
      Math.abs(ang - (NOTCH_CENTER - NOTCH_HALF_WIDTH)) < 0.02 ||
      Math.abs(ang - (NOTCH_CENTER + NOTCH_HALF_WIDTH)) < 0.02;
    const isPrimary = Math.abs((ang / (Math.PI * 2)) * 18 - Math.round((ang / (Math.PI * 2)) * 18)) < 0.03;
    const thick = isNotchEdge ? 0.010 : isPrimary ? 0.006 : 0.004;
    for (let iv = 0; iv < vSteps; iv++) {
      const p0 = outerSkinPoint(ang, iv / vSteps, 1.008);
      const p1 = outerSkinPoint(ang, (iv + 1) / vSteps, 1.008);
      ribGeos.push(bar(p0, p1, thick, thick));
    }
  }

  // 128 floor spandrel rings (≈4.3 m floor-to-floor, 36.9 m → ~581 m) as thin curved ribbons.
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const y = PODIUM_H + ((FLOOR_TOP_Y - PODIUM_H) * f) / (FLOOR_COUNT - 1);
    spandrelGeos.push(buildSkinRibbon(96, 1, () => y, () => y + 0.01, 1.004));
  }

  // Nine sky-garden / refuge belts at the top of the nine zones: dark recessed louver band with
  // brushed-metal top / bottom trims, three louver lines and vertical divider fins.
  for (let z = 0; z < ZONE_COUNT; z++) {
    const y = ZONE_BASE_Y + (z + 1) * zoneH;
    skyBeltDarkGeos.push(buildSkinRibbon(120, 1, () => y - 0.042, () => y + 0.042, 1.004));
    for (const off of [-0.048, 0.048]) {
      skyBeltTrimGeos.push(buildSkinRibbon(120, 1, () => y + off - 0.006, () => y + off + 0.006, 1.012));
    }
    for (const off of [-0.014, 0.014]) {
      skyBeltTrimGeos.push(buildSkinRibbon(120, 1, () => y + off - 0.003, () => y + off + 0.003, 1.006));
    }
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      skyBeltTrimGeos.push(bar(skinAtElevation(ang, y - 0.042, 1.004), skinAtElevation(ang, y + 0.042, 1.004), 0.0035, 0.004));
    }
  }

  // Beveled oblique aluminum crown parapet rim + inner maintenance rail & radial parapet tie struts
  const rimSegs = 96;
  for (let iu = 0; iu < rimSegs; iu++) {
    const a0 = (iu / rimSegs) * Math.PI * 2;
    const a1 = ((iu + 1) / rimSegs) * Math.PI * 2;
    const p0 = outerSkinPoint(a0, 1.0, 1.008);
    const p1 = outerSkinPoint(a1, 1.0, 1.008);
    crownRimGeos.push(bar(p0, p1, 0.044, 0.052));
    const q0 = outerSkinPoint(a0, 0.985, 0.91);
    const q1 = outerSkinPoint(a1, 0.985, 0.91);
    crownRimGeos.push(bar(q0, q1, 0.032, 0.032));
    if (iu % 6 === 0) {
      crownRimGeos.push(bar(p0, q0, 0.022, 0.022));
    }
  }

  const ribMesh = add('c06-helical-curtain-mullions-and-spandrels', ribGeos, aluMullion, 'facade', [0, 0.65, 0], 'accent');
  if (ribMesh) {
    ribMesh.userData.helicalFinCount = 36;
    ribMesh.userData.strakeRibCount = 3;
  }
  const spandrelMesh = add('c09-hundred-twenty-eight-floor-spandrels', spandrelGeos, aluMullion, 'facade', [0, 0.62, 0], 'accent');
  if (spandrelMesh) spandrelMesh.userData.floorRingCount = FLOOR_COUNT;
  const skyBeltMesh = add('c10-sky-garden-louver-belts', skyBeltDarkGeos, louverDark, 'facade', [0, 0.7, 0], 'dark');
  if (skyBeltMesh) skyBeltMesh.userData.skyGardenBeltCount = ZONE_COUNT;
  add('c10-sky-garden-belt-trims-and-fins', skyBeltTrimGeos, aluMullion, 'facade', [0, 0.72, 0], 'accent');
  add('c07-oblique-scooped-crown-parapet', crownRimGeos, aluMullion, 'crown', [0, 1.35, 0], 'accent');

  // ── 5. Crown lantern louver grid, three turbine bays (270 turbines) & oblique roof cap ──
  const lanternRecessGeos: Batch = [];
  const lanternGridGeos: Batch = [];
  const turbineOpeningGeos: Batch = [];
  const turbineGeos: Batch = [];
  const crownCapGeos: Batch = [];

  const lanternTopOffset = 0.035;
  const lanternBottomOffset = 0.335; // 0.30 u = 20 m tall lantern band, 6 rows of square openings
  const lanternRows = 6;
  const lanternBayCount = 72;

  lanternRecessGeos.push(
    buildSkinRibbon(
      144,
      2,
      (th) => rimElevation(th) - lanternBottomOffset,
      (th) => rimElevation(th) - lanternTopOffset,
      1.003,
    ),
  );
  for (let r = 0; r <= lanternRows; r++) {
    const off = lanternTopOffset + (r / lanternRows) * (lanternBottomOffset - lanternTopOffset);
    lanternGridGeos.push(
      buildSkinRibbon(144, 1, (th) => rimElevation(th) - off - 0.006, (th) => rimElevation(th) - off + 0.006, 1.014),
    );
  }
  for (let i = 0; i < lanternBayCount; i++) {
    const th = (i / lanternBayCount) * Math.PI * 2;
    lanternGridGeos.push(
      bar(
        skinAtElevation(th, rimElevation(th) - lanternBottomOffset, 1.014),
        skinAtElevation(th, rimElevation(th) - lanternTopOffset, 1.014),
        0.01,
        0.012,
      ),
    );
  }

  // Three big openings in the outer skin for the high-altitude wind farm; each holds 30 columns
  // × 3 rows = 90 turbines, i.e. 270 turbines in three groups (Gensler / Shanghai Tower).
  const turbineBayHalf = 0.85;
  const turbineBayCenters = [0.35, 0.35 + (Math.PI * 2) / 3, 0.35 + (Math.PI * 4) / 3];
  for (const c of turbineBayCenters) {
    const start = c - turbineBayHalf;
    const end = c + turbineBayHalf;
    turbineOpeningGeos.push(
      buildSkinRibbon(
        18,
        1,
        (th) => rimElevation(th) - 0.435,
        (th) => rimElevation(th) - 0.333,
        1.004,
        start,
        end,
      ),
    );
    lanternGridGeos.push(
      buildSkinRibbon(18, 1, (th) => rimElevation(th) - 0.441, (th) => rimElevation(th) - 0.429, 1.011, start, end),
      buildSkinRibbon(18, 1, (th) => rimElevation(th) - 0.339, (th) => rimElevation(th) - 0.327, 1.011, start, end),
    );
    for (const edge of [start, end]) {
      lanternGridGeos.push(
        bar(
          skinAtElevation(edge, rimElevation(edge) - 0.44, 1.011),
          skinAtElevation(edge, rimElevation(edge) - 0.328, 1.011),
          0.011,
          0.012,
        ),
      );
    }
    for (let col = 0; col < 30; col++) {
      const th = c + ((col / 29) - 0.5) * 2 * turbineBayHalf * 0.9;
      for (let row = 0; row < 3; row++) {
        const y = rimElevation(th) - 0.355 - row * 0.028;
        const [x, yy, z] = skinAtElevation(th, y, 1.011);
        turbineGeos.push(cylinder(0.005, 0.005, 0.012, x, yy - 0.006, z, 6));
      }
    }
  }

  // Closed, slightly domed oblique roof cap — the real crown is capped, not an open bowl.
  const capSegs = 96;
  const capPositions: number[] = [];
  const capIndices: number[] = [];
  const capRim: Point[] = [];
  let rimSum = 0;
  for (let i = 0; i < capSegs; i++) {
    const th = (i / capSegs) * Math.PI * 2;
    const p = outerSkinPoint(th, 1.0, 1.006);
    capRim.push(p);
    rimSum += p[1];
  }
  const capCenterY = rimSum / capSegs - 0.02;
  capPositions.push(0, capCenterY, 0);
  for (const p of capRim) capPositions.push(p[0], p[1], p[2]);
  for (let i = 0; i < capSegs; i++) {
    capIndices.push(0, 1 + ((i + 1) % capSegs), 1 + i);
  }
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPositions, 3));
  capGeo.setIndex(capIndices);
  capGeo.computeVertexNormals();
  crownCapGeos.push(capGeo);
  // Radial standing seams on the crown roof (reads as a proper capped roof from above).
  for (let i = 0; i < 24; i++) {
    const th = (i / 24) * Math.PI * 2;
    const rim = outerSkinPoint(th, 1.0, 1.006);
    crownCapGeos.push(bar([0, capCenterY + 0.004, 0], [rim[0], rim[1] + 0.004, rim[2]], 0.007, 0.006));
  }

  add('c08-crown-lantern-recess', lanternRecessGeos, louverDark, 'crown', [0, 1.5, 0], 'dark');
  const lanternGridMesh = add('c08-crown-lantern-louver-grid', lanternGridGeos, crownMetal, 'crown', [0, 1.6, 0], 'accent');
  if (lanternGridMesh) {
    lanternGridMesh.userData.louverRowCount = lanternRows;
    lanternGridMesh.userData.louverBayCount = lanternBayCount;
  }
  const turbineOpeningMesh = add('c08-crown-three-turbine-bays', turbineOpeningGeos, louverDark, 'crown', [0, 1.5, 0], 'dark');
  if (turbineOpeningMesh) turbineOpeningMesh.userData.openingCount = CROWN_TURBINE_GROUPS;
  const turbineMesh = add('c08-crown-270-wind-turbines', turbineGeos, beltTruss, 'crown', [0, 1.55, 0], 'accent');
  if (turbineMesh) {
    turbineMesh.userData.windTurbineCount = CROWN_TURBINE_COUNT;
    turbineMesh.userData.turbineGroupCount = CROWN_TURBINE_GROUPS;
    turbineMesh.userData.turbinesPerGroup = CROWN_TURBINES_PER_GROUP;
  }
  const crownCapMesh = add('c08-crown-oblique-roof-cap', crownCapGeos, crownRoof, 'crown', [0, 1.55, 0], 'accent');
  if (crownCapMesh) crownCapMesh.userData.roofCapSeamCount = 24;
}
