import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, stone, type Plan, type Point } from '../engine/architecturalGeometry';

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
const FLOOR_TOP_Y = 583.4 * UNIT - 0.01; // band top = 583.4 m (A01 Occupied), beneath the crown
const ZONE_COUNT = 9;
const ZONE_BASE_Y = 0.08;
const ZONE_TOP_Y = 8.42;
// :11 is deferred (three sources disagree), so keep the pre-change inner diameters verbatim
// instead of letting the rewritten outer skin silently redefine them.
// These are the exact pre-change rCyl values measured from the nine inner cylinders
// (the rounded userData zoneDiametersMetres stays 63.8 … 35.0 m).
const ZONE_RADII_U = [0.4788, 0.4486, 0.4203, 0.3937, 0.3679, 0.3411, 0.3147, 0.2886, 0.2628];
const NOTCH_CENTER = Math.PI / 3;
const NOTCH_HALF_WIDTH = 0.24; // rad — with NOTCH_DEPTH this gives the documented 95° V opening
const NOTCH_DEPTH = 0.245;
const CROWN_TURBINE_GROUPS = 3;
const CROWN_TURBINES_PER_GROUP = 90;
const CROWN_TURBINE_COUNT = CROWN_TURBINE_GROUPS * CROWN_TURBINES_PER_GROUP; // 270
// Three real openings below the louver crown. They follow the oblique rim, so their
// lower/upper edges are functions of theta rather than horizontal planes.
const TURBINE_BAY_HALF = 0.85;
const TURBINE_BAY_CENTERS = Array.from(
  { length: CROWN_TURBINE_GROUPS },
  (_, i) => 0.35 + (i * Math.PI * 2) / CROWN_TURBINE_GROUPS,
);
const TURBINE_SILL_DROP = 0.435;
const TURBINE_HEAD_DROP = 0.333;

type Batch = THREE.BufferGeometry[];

/** Height of the oblique outer-skin rim: highest at θ=0.35, lowest on the opposite side. */
function rimElevation(theta: number): number {
  return TOTAL_H - 0.72 * (0.5 - 0.5 * Math.cos(theta - 0.35));
}

function turbineSillY(theta: number): number {
  return rimElevation(theta) - TURBINE_SILL_DROP;
}

function turbineHeadY(theta: number): number {
  return rimElevation(theta) - TURBINE_HEAD_DROP;
}

function insideTurbineBay(theta: number): boolean {
  return TURBINE_BAY_CENTERS.some(
    (center) => Math.abs(Math.atan2(Math.sin(theta - center), Math.cos(theta - center))) < TURBINE_BAY_HALF,
  );
}

function insideTurbineOpening(theta: number, y: number): boolean {
  return insideTurbineBay(theta) && y > turbineSillY(theta) && y < turbineHeadY(theta);
}

// A05 p.123 §3 / Fig.9 — the 45 m datum is a rounded triangle made of three R88.38 m
// big arcs and three R19.453 m small arcs. The big-arc centres sit 47.565 m from the
// building centre (46.6° central angle); the small arcs span 73.4° and are tangent to
// the big arcs at their ends (|C_b − C_s| = R − r = 68.927 m → dc = 31.4814974 m).
// The three small-arc corners are put at θ=60/180/300°; the V opening sits on θ=60°
// (the absolute heading is a local convention — the source only names “one corner”).
const ARC_R_BIG_M = 88.38;
const ARC_R_SMALL_M = 19.453;
const ARC_CENTER_DIST_M = 47.565;
const ARC_SMALL_CENTER_DIST_M = 31.481497414682188;
const ARC_BIG_HALF = ((46.6 / 2) * Math.PI) / 180;
const ARC_SMALL_HALF = ((73.4 / 2) * Math.PI) / 180;
const ARC_SIDE_ANGLES = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
const ARC_CORNER_ANGLES = [Math.PI / 3, Math.PI, (5 * Math.PI) / 3];

function wrapPi(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Radius (metres at the 45 m datum, before taper) of the two-arc rounded triangle. */
function arcPlanRadiusMeters(theta: number): number {
  const dx = Math.cos(theta);
  const dz = Math.sin(theta);
  let radius = 0;

  // Small (corner) arcs: centre C_s = dc·(cos c, sin c), radius r, angular half-span 36.7°.
  for (const corner of ARC_CORNER_ANGLES) {
    const cx = Math.cos(corner) * ARC_SMALL_CENTER_DIST_M;
    const cz = Math.sin(corner) * ARC_SMALL_CENTER_DIST_M;
    const dot = dx * cx + dz * cz;
    const disc = dot * dot - (ARC_SMALL_CENTER_DIST_M ** 2 - ARC_R_SMALL_M ** 2);
    if (disc < 0) continue;
    const t = dot + Math.sqrt(disc);
    const phi = Math.atan2(t * dz - cz, t * dx - cx);
    if (Math.abs(wrapPi(phi - corner)) <= ARC_SMALL_HALF + 1e-6) radius = Math.max(radius, t);
  }

  // Big (side) arcs: centre C_b = −db·(cos s, sin s), radius R, angular half-span 23.3°.
  for (const side of ARC_SIDE_ANGLES) {
    const cx = -Math.cos(side) * ARC_CENTER_DIST_M;
    const cz = -Math.sin(side) * ARC_CENTER_DIST_M;
    const dot = dx * cx + dz * cz;
    const disc = dot * dot - (ARC_CENTER_DIST_M ** 2 - ARC_R_BIG_M ** 2);
    if (disc < 0) continue;
    const t = dot + Math.sqrt(disc);
    const phi = Math.atan2(t * dz - cz, t * dx - cx);
    if (Math.abs(wrapPi(phi - side)) <= ARC_BIG_HALF + 1e-6) radius = Math.max(radius, t);
  }

  return radius;
}

/**
 * Outer skin point at a real elevation y. The 45 m datum is the scale reference:
 * taper = 0.55^((y_m − 45) / 632) → taper(45 m)=1, taper(top)=0.5739, and
 * topRadius/bottomRadius = 0.55. Twist uses −120°·y/632 (same sign convention as before).
 */
function outerSkinPoint(theta: number, y: number, scaleOffset = 1.0): Point {
  const taper = Math.pow(0.55, (y / UNIT - 45) / 632);
  const rBase = arcPlanRadiusMeters(theta) * UNIT * taper * scaleOffset;

  // 95° V-shaped strake on the θ=60° rounded corner: linear V (not a soft dent).
  const dAng = Math.atan2(Math.sin(theta - NOTCH_CENTER), Math.cos(theta - NOTCH_CENTER));
  let notchFactor = 1.0;
  if (Math.abs(dAng) < NOTCH_HALF_WIDTH) {
    notchFactor = 1 - NOTCH_DEPTH * (1 - Math.abs(dAng) / NOTCH_HALF_WIDTH);
  }

  const r = rBase * notchFactor;
  const twist = -(y / TOTAL_H) * ((120 * Math.PI) / 180);
  const worldTheta = theta + twist;

  return [Math.cos(worldTheta) * r, y, Math.sin(worldTheta) * r];
}

function skinAtElevation(theta: number, y: number, scaleOffset = 1.0): Point {
  return outerSkinPoint(theta, y, scaleOffset);
}

/** Radial shelf (sill / head) closing an opening back to the recessed wall at the same height. */
function buildRadialShelf(
  thetaStart: number,
  thetaEnd: number,
  uSegs: number,
  yAt: (theta: number) => number,
  scaleInner: number,
  scaleOuter: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const theta = thetaStart + ((thetaEnd - thetaStart) * iu) / uSegs;
    positions.push(...skinAtElevation(theta, yAt(theta), scaleInner));
    positions.push(...skinAtElevation(theta, yAt(theta), scaleOuter));
  }
  for (let iu = 0; iu < uSegs; iu++) {
    const i0 = iu * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i2 + 1;
    indices.push(i0, i2, i1, i1, i2, i3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Vertical return (jamb) at one theta edge of an opening, from the outer skin to the back wall. */
function buildRadialJamb(
  theta: number,
  lowY: (theta: number) => number,
  highY: (theta: number) => number,
  vSegs: number,
  scaleInner: number,
  scaleOuter: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let iv = 0; iv <= vSegs; iv++) {
    const y = lowY(theta) + ((highY(theta) - lowY(theta)) * iv) / vSegs;
    positions.push(...skinAtElevation(theta, y, scaleInner));
    positions.push(...skinAtElevation(theta, y, scaleOuter));
  }
  for (let iv = 0; iv < vSegs; iv++) {
    const i0 = iv * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i2 + 1;
    indices.push(i0, i2, i1, i1, i2, i3);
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
  skip?: (theta: number, y: number) => boolean,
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
      if (skip) {
        const theta = thetaStart + (thetaEnd - thetaStart) * ((iu + 0.5) / uSegs);
        const y = lowY(theta) + (highY(theta) - lowY(theta)) * ((iv + 0.5) / vSegs);
        if (skip(theta, y)) continue;
      }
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
  louverDark.side = THREE.DoubleSide;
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
    // Seat the cowl on the gold roof edge (outer scale 1.05, y = PODIUM_H + .004):
    // the old 1.07 ring stood .0139 U clear of the nearest gold joint.
    buildPodRibbon(0, Math.PI * 2, () => PODIUM_H - 0.04, () => PODIUM_H + 0.022, 1.05, 72),
  );

  // The golden cladding turns over the podium roof on the same arc and runs inward to the
  // tower roof flashing. The Gensler aerial shows a golden roof, not a flat white saucer.
  const goldRoofGeos: Batch = [];
  const goldRoofOuterScale = 1.05;
  const goldRoofInnerR = 0.80;
  const goldRoofEdgeY = PODIUM_H + 0.004;
  const goldRoofInnerY = 0.59;
  const roofSegs = 48;
  const roofStations: Array<{ outer: Point; inner: Point; center: Point }> = [];
  {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let iu = 0; iu <= roofSegs; iu++) {
      const a = goldA0 + ((goldA1 - goldA0) * iu) / roofSegs;
      const [ox, oz] = podPoint(a, goldRoofOuterScale);
      const phi = Math.atan2(oz, ox);
      const outer: Point = [ox, goldRoofEdgeY, oz];
      const inner: Point = [Math.cos(phi) * goldRoofInnerR, goldRoofInnerY, Math.sin(phi) * goldRoofInnerR];
      roofStations.push({
        outer,
        inner,
        center: [(outer[0] + inner[0]) / 2, (outer[1] + inner[1]) / 2, (outer[2] + inner[2]) / 2],
      });
      positions.push(...outer, ...inner);
    }
    for (let iu = 0; iu < roofSegs; iu++) {
      const o0 = iu * 2;
      const i0 = o0 + 1;
      const o1 = o0 + 2;
      const i1 = o0 + 3;
      // Upward-facing winding (outward → inward, then along increasing a).
      indices.push(o0, i0, i1, o0, i1, o1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    goldRoofGeos.push(geo);
  }
  // Radial roof joints continue the 24 vertical panel lines of the golden shell.
  for (let s = 4; s < roofSegs - 2; s += 6) {
    const st = roofStations[s];
    goldJointGeos.push(
      bar(
        [
          st.outer[0] + (st.inner[0] - st.outer[0]) * 0.06,
          st.outer[1] + (st.inner[1] - st.outer[1]) * 0.06 + 0.005,
          st.outer[2] + (st.inner[2] - st.outer[2]) * 0.06,
        ],
        [
          st.outer[0] + (st.inner[0] - st.outer[0]) * 0.94,
          st.outer[1] + (st.inner[1] - st.outer[1]) * 0.94 + 0.005,
          st.outer[2] + (st.inner[2] - st.outer[2]) * 0.94,
        ],
        0.006,
        0.006,
      ),
    );
  }
  // Four shallow sawtooth skylight strips on the golden roof (white frames + dark glazing).
  const skylightFrameGeos: Batch = [];
  const skylightGlassGeos: Batch = [];
  for (const s of [6, 15, 24, 33]) {
    const st = roofStations[s];
    const next = roofStations[s + 1];
    const prev = roofStations[s - 1];
    const tx = next.center[0] - prev.center[0];
    const tz = next.center[2] - prev.center[2];
    const yaw = Math.atan2(-tz, tx);
    const [cx, cy, cz] = st.center;
    skylightFrameGeos.push(
      new THREE.BoxGeometry(0.38, 0.052, 0.14).rotateY(yaw).translate(cx, cy + 0.03, cz),
    );
    skylightGlassGeos.push(
      new THREE.BoxGeometry(0.31, 0.016, 0.085).rotateY(yaw).translate(cx, cy + 0.062, cz),
    );
  }
  // Bronze-coloured metal roof flashing where the tower skin pierces the podium roof.
  const podiumCollarGeos: Batch = [
    buildSkinRibbon(96, 1, () => PODIUM_H, () => 0.596, 1.035),
    buildRadialShelf(0, Math.PI * 2, 96, () => 0.596, 1.0, 1.035),
  ];

  add('c01-podium-gold-sweeping-shell', goldShellGeos, podiumGold, 'foundation', [0, -0.16, 0], 'accent');
  add('c01-podium-gold-sweeping-roof', goldRoofGeos, podiumGold, 'foundation', [0, -0.16, 0], 'accent');
  add('c01-podium-roof-skylight-frames', skylightFrameGeos, aluMullion, 'foundation', [0, -0.16, 0], 'accent');
  add('c01-podium-roof-skylight-glazing', skylightGlassGeos, innerGlass, 'foundation', [0, -0.16, 0], 'glazing');
  add('c01-podium-gold-panel-joints', goldJointGeos, podiumGoldJoint, 'foundation', [0, -0.16, 0], 'accent');
  add('c01-podium-gold-crest-trim', goldTrimGeos, aluMullion, 'foundation', [0, -0.18, 0], 'accent');
  add('c02-podium-sweeping-metal-roof-cowl', podiumCowlGeos, aluMullion, 'foundation', [0, -0.18, 0], 'accent');
  add('c02-podium-tower-roof-collar', podiumCollarGeos, aluMullion, 'foundation', [0, -0.1, 0], 'accent');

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
    const rCyl = ZONE_RADII_U[z];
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
  // The crown's three turbine bays are real holes, not dark decals: the outer skin is built
  // as a lower body, three narrow strips between the bays, and the louver band above them.
  const skinGeos: Batch = [
    buildSkinRibbon(144, 82, () => 0, turbineSillY, 1.0),
    buildSkinRibbon(144, 8, turbineHeadY, rimElevation, 1.0),
  ];
  for (let b = 0; b < CROWN_TURBINE_GROUPS; b++) {
    const start = TURBINE_BAY_CENTERS[b] + TURBINE_BAY_HALF;
    const end =
      TURBINE_BAY_CENTERS[(b + 1) % CROWN_TURBINE_GROUPS] +
      (b === CROWN_TURBINE_GROUPS - 1 ? Math.PI * 2 : 0) -
      TURBINE_BAY_HALF;
    const segs = Math.max(8, Math.round(144 * ((end - start) / (Math.PI * 2))));
    skinGeos.push(buildSkinRibbon(segs, 2, turbineSillY, turbineHeadY, 1.0, start, end));
  }
  ctx.registerNightGlow(outerGlass, 0xffd28a, 0.72, 0.04);
  add('c05-outer-twisting-curtain-wall', skinGeos, outerGlass, 'facade', [0, 0.45, 0], 'glazing');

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
      const p0 = skinAtElevation(ang, (iv / vSteps) * rimElevation(ang), 1.008);
      const p1 = skinAtElevation(ang, ((iv + 1) / vSteps) * rimElevation(ang), 1.008);
      if (insideTurbineOpening(ang, (p0[1] + p1[1]) / 2)) continue;
      ribGeos.push(bar(p0, p1, thick, thick));
    }
  }

  // 128 floor spandrel rings (≈4.3 m floor-to-floor, 36.9 m → ~581 m) as thin curved ribbons.
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const y = PODIUM_H + ((FLOOR_TOP_Y - PODIUM_H) * f) / (FLOOR_COUNT - 1);
    spandrelGeos.push(
      buildSkinRibbon(96, 1, () => y, () => y + 0.01, 1.004, 0, Math.PI * 2, insideTurbineOpening),
    );
  }

  // Nine sky-garden / refuge belts at the top of the nine zones: dark recessed louver band with
  // brushed-metal top / bottom trims, three louver lines and vertical divider fins.
  for (let z = 0; z < ZONE_COUNT; z++) {
    const y = ZONE_BASE_Y + (z + 1) * zoneH;
    skyBeltDarkGeos.push(
      buildSkinRibbon(120, 1, () => y - 0.042, () => y + 0.042, 1.004, 0, Math.PI * 2, insideTurbineOpening),
    );
    for (const off of [-0.048, 0.048]) {
      skyBeltTrimGeos.push(
        buildSkinRibbon(
          120, 1, () => y + off - 0.006, () => y + off + 0.006, 1.012, 0, Math.PI * 2, insideTurbineOpening,
        ),
      );
    }
    for (const off of [-0.014, 0.014]) {
      skyBeltTrimGeos.push(
        buildSkinRibbon(
          120, 1, () => y + off - 0.003, () => y + off + 0.003, 1.006, 0, Math.PI * 2, insideTurbineOpening,
        ),
      );
    }
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      if (insideTurbineOpening(ang, y)) continue;
      skyBeltTrimGeos.push(bar(skinAtElevation(ang, y - 0.042, 1.004), skinAtElevation(ang, y + 0.042, 1.004), 0.0035, 0.004));
    }
  }

  // Beveled oblique aluminum crown parapet rim + inner maintenance rail & radial parapet tie struts
  const rimSegs = 96;
  for (let iu = 0; iu < rimSegs; iu++) {
    const a0 = (iu / rimSegs) * Math.PI * 2;
    const a1 = ((iu + 1) / rimSegs) * Math.PI * 2;
    const p0 = skinAtElevation(a0, rimElevation(a0), 1.008);
    const p1 = skinAtElevation(a1, rimElevation(a1), 1.008);
    crownRimGeos.push(bar(p0, p1, 0.044, 0.052));
    const q0 = skinAtElevation(a0, 0.985 * rimElevation(a0), 0.91);
    const q1 = skinAtElevation(a1, 0.985 * rimElevation(a1), 0.91);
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
  for (const c of TURBINE_BAY_CENTERS) {
    const start = c - TURBINE_BAY_HALF;
    const end = c + TURBINE_BAY_HALF;
    // Recessed dark back wall + real sill / head / jamb returns behind the cut in the glass.
    // Depth: outer skin scale 1.0 → back wall scale 0.90 (about 3.5–6 m at crown radius).
    turbineOpeningGeos.push(
      buildSkinRibbon(32, 2, turbineSillY, turbineHeadY, 0.90, start, end),
      buildRadialShelf(start, end, 24, turbineSillY, 0.90, 1.0),
      buildRadialShelf(start, end, 24, turbineHeadY, 0.90, 1.0),
      buildRadialJamb(start, turbineSillY, turbineHeadY, 2, 0.90, 1.0),
      buildRadialJamb(end, turbineSillY, turbineHeadY, 2, 0.90, 1.0),
    );
    for (const s of [0.93, 0.97]) {
      turbineOpeningGeos.push(
        buildSkinRibbon(24, 1, (th) => rimElevation(th) - 0.4005, (th) => rimElevation(th) - 0.3965, s, start, end),
        buildSkinRibbon(24, 1, (th) => rimElevation(th) - 0.3555, (th) => rimElevation(th) - 0.3515, s, start, end),
      );
    }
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
      const th = c + ((col / 29) - 0.5) * 2 * TURBINE_BAY_HALF * 0.9;
      for (let row = 0; row < 3; row++) {
        const y = rimElevation(th) - 0.355 - row * 0.028;
        // Turbines now sit inside the reveal (scale 0.93) in front of the 0.90 back wall.
        const [x, yy, z] = skinAtElevation(th, y, 0.93);
        // Every turbine needs a short radial spindle back to the recessed
        // 0.90 bay wall; without it most of the 270 rotors hung free in the bay.
        // End slightly inside the recessed back wall (scale .89) so the
        // spindle still lands on the tessellated ribbon at the V-notch kink.
        const [bx, by, bz] = skinAtElevation(th, y, 0.89);
        turbineGeos.push(
          cylinder(0.006, 0.006, 0.014, x, yy - 0.007, z, 6),
          bar([x, yy, z], [bx, by, bz], 0.003, 0.003),
        );
      }
    }
  }

  // Open-topped crown. Photographs show the louver drum ending at an oblique lip, with the
  // interior visible from above; the previous convex radial "tent" filled the whole cut.
  // The building stays closed by a service deck recessed to 8.72 u and an inner liner that
  // joins the deck to just below the parapet. Deck seams remain real radial geometry.
  const capSegs = 96;
  const crownDeckY = 8.72;
  const crownDeckCenterY = 8.73;
  const capPositions: number[] = [];
  const capIndices: number[] = [];
  const deckRim: Point[] = [];
  for (let i = 0; i < capSegs; i++) {
    const th = (i / capSegs) * Math.PI * 2;
    deckRim.push(skinAtElevation(th, crownDeckY, 0.955));
  }
  // A central opening (r = 0.118 u) lets the L125 damper on top of the core be seen
  // from the crown cameras: the r01 deck was a closed fan hiding the TMD entirely.
  const capHoleRadius = 0.14;
  const capInnerRim: Point[] = [];
  for (let i = 0; i < capSegs; i++) {
    const th = (i / capSegs) * Math.PI * 2;
    capInnerRim.push([Math.cos(th) * capHoleRadius, crownDeckCenterY, Math.sin(th) * capHoleRadius]);
  }
  for (const p of deckRim) capPositions.push(p[0], p[1], p[2]);
  for (const p of capInnerRim) capPositions.push(p[0], p[1], p[2]);
  for (let i = 0; i < capSegs; i++) {
    const o0 = i;
    const o1 = (i + 1) % capSegs;
    const i0 = capSegs + i;
    const i1 = capSegs + ((i + 1) % capSegs);
    capIndices.push(i0, o1, o0, i0, i1, o1);
  }
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPositions, 3));
  capGeo.setIndex(capIndices);
  capGeo.computeVertexNormals();
  crownCapGeos.push(capGeo);
  // Inner drum liner (scale 0.955) so the open crown reads with wall thickness and depth.
  crownCapGeos.push(buildSkinRibbon(96, 4, () => crownDeckY, (th) => rimElevation(th) - 0.03, 0.955));
  for (let i = 0; i < 24; i++) {
    const th = (i / 24) * Math.PI * 2;
    const rim = skinAtElevation(th, crownDeckY, 0.955);
    const inner = capInnerRim[Math.round((i * capSegs) / 24) % capSegs];
    crownCapGeos.push(
      bar([inner[0], crownDeckCenterY + 0.004, inner[2]], [rim[0], rim[1] + 0.004, rim[2]], 0.007, 0.006),
    );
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

  // ── 6. Occupied / observatory levels (A01) ────────────────────────────────
  // FLOOR_TOP_Y puts the top face of the last spandrel ring at 583.4 m. The 562.1 m
  // observatory band is on the OUTER curtain-wall line (scale 1.026, just outside the
  // 1.012 c10 belt trims) so it is readable from outside both X-obs562 cameras; the
  // earlier 0.264 u ring was buried inside the ninth opaque belt (8.378–8.462 u).
  const observatoryGeos: Batch = [
    buildSkinRibbon(144, 1, () => 562.1 * UNIT - 0.006, () => 562.1 * UNIT + 0.006, 1.026),
  ];
  const observatoryMesh = add(
    'c11-observatory-band',
    observatoryGeos,
    aluMullion,
    'facade',
    [0, 0.5, 0],
    'accent',
  );
  if (observatoryMesh) {
    observatoryMesh.userData.observatoryLevelMetres = 562.1;
    observatoryMesh.userData.observatoryBandPlacement = 'outer-curtain-wall';
  }

  // ── 7. Curtain-wall hanging support (A03, design-stage values) ────────────
  // Φ356 mm ring beams at 4.5 m spacing (4.3 m in zones 7–8), Φ219 mm radial
  // struts (spacing Zone2 10 m / Zone8 7 m, interpolated for the others),
  // Φ60–80 mm hangers, 8 × 56 mm horizontal expansion joints and the 400 mm
  // control-point eccentricity. Reuses the new arc plan for every ring.
  const supportGeos: Batch = [];
  const rigidJointGeos: Batch = [];
  const hingeJointGeos: Batch = [];
  const expansionJointGeos: Batch = [];
  const expansionJointLevels = Array.from({ length: 8 }, (_, z) => ZONE_BASE_Y + (z + 1) * zoneH);
  const jointHalf = 0.028 * UNIT; // 28 mm each side of a 56 mm horizontal joint
  const ringHalf = 0.178 * UNIT; // Φ356 mm ring beam → 0.356 m section height
  const ringBands: Array<{ low: number; high: number }> = [];
  for (let y = 0.675; y < ZONE_TOP_Y - 0.005; ) {
    const step = y >= ZONE_BASE_Y + 6 * zoneH ? 4.3 * UNIT : 4.5 * UNIT;
    // A normal ring must not straddle an expansion joint.
    if (!expansionJointLevels.some((joint) => Math.abs(y - joint) < 0.012)) {
      ringBands.push({ low: y - ringHalf, high: y + ringHalf });
    }
    y += step;
  }
  // Cut the ring at each of the eight 56 mm horizontal expansion joints: two beam ends
  // face each other with a 56 mm gap and no ring band crosses the joint elevation.
  for (const joint of expansionJointLevels) {
    ringBands.push({ low: joint - jointHalf - 2 * ringHalf, high: joint - jointHalf });
    ringBands.push({ low: joint + jointHalf, high: joint + jointHalf + 2 * ringHalf });
  }
  let radialStrutCount = 0;
  for (const band of ringBands) {
    supportGeos.push(buildSkinRibbon(96, 1, () => band.low, () => band.high, 0.996));
    const y = (band.low + band.high) / 2;
    const zone = Math.max(0, Math.min(ZONE_COUNT - 1, Math.floor((y - ZONE_BASE_Y) / zoneH)));
    const rr = ZONE_RADII_U[zone];
    // Zone2 10 m → Zone8 7 m; other zones interpolated (estimated, see decisions).
    const spacingM = zone === 1 ? 10 : zone === 7 ? 7 : 10 + ((7 - 10) * zone) / 8;
    const arc = (2 * Math.PI * rr) / UNIT; // metres
    const count = Math.max(8, Math.round(arc / spacingM));
    for (let s = 0; s < count; s++) {
      const ang = (s / count) * Math.PI * 2;
      const pRing = skinAtElevation(ang, y, 0.996);
      const worldAng = Math.atan2(pRing[2], pRing[0]);
      const rRing = Math.hypot(pRing[0], pRing[2]);
      // The curtain-wall control point is 400 mm OUTSIDE the girt ring beam (A03 p.15),
      // a constant radial offset: 0.4 m = 0.006 u, independent of elevation.
      const pOuter: Point = [
        Math.cos(worldAng) * (rRing + 0.4 * UNIT),
        y,
        Math.sin(worldAng) * (rRing + 0.4 * UNIT),
      ];
      const pInner: Point = [Math.cos(worldAng) * rr * 1.015, y, Math.sin(worldAng) * rr * 1.015];
      supportGeos.push(bar(pInner, pOuter, 0.219 * UNIT, 0.219 * UNIT));
      radialStrutCount++;
      // Rigid radial-strut / ring-beam node and the hinged floor-edge pin (A03 p.6).
      rigidJointGeos.push(box(0.012, 0.012, 0.012, pOuter[0], y, pOuter[2]));
      hingeJointGeos.push(cylinder(0.009, 0.009, 0.016, pInner[0], y - 0.008, pInner[2], 8));
    }
  }
  // Hangers: thin vertical rods from the upper equipment/refuge band down into the ring.
  for (let z = 0; z < ZONE_COUNT; z++) {
    const yTop = ZONE_BASE_Y + (z + 1) * zoneH;
    for (let s = 0; s < 12; s++) {
      const ang = (s / 12) * Math.PI * 2;
      const pTop = skinAtElevation(ang, yTop - 0.01, 0.982);
      const worldAng = Math.atan2(pTop[2], pTop[0]);
      const r = Math.hypot(pTop[0], pTop[2]);
      const pBottom: Point = [Math.cos(worldAng) * r, yTop - 0.26, Math.sin(worldAng) * r];
      supportGeos.push(bar(pTop, pBottom, 0.07 * UNIT, 0.07 * UNIT));
    }
  }
  // 8 horizontal expansion joints, each ~56 mm tall, cut as thin dark seams.
  for (const y of expansionJointLevels) {
    expansionJointGeos.push(
      buildSkinRibbon(96, 1, () => y - jointHalf, () => y + jointHalf, 0.992),
    );
  }
  const supportMesh = add('c11-curtain-wall-support', supportGeos, aluMullion, 'structure', [0, 0.30, 0], 'accent');
  if (supportMesh) {
    supportMesh.userData.ringBeamDiameterMm = 356;
    supportMesh.userData.radialStrutDiameterMm = 219;
    supportMesh.userData.hangerDiameterMm = [60, 80];
    supportMesh.userData.ringBeamSpacingM = [4.5, 4.3];
    supportMesh.userData.radialSpacingZone2M = 10;
    supportMesh.userData.radialSpacingZone8M = 7;
    supportMesh.userData.ringBeamCount = ringBands.length;
    supportMesh.userData.ringBeamBandsU = ringBands.map((b) => [b.low, b.high]);
    supportMesh.userData.expansionJointLevelsU = expansionJointLevels;
    supportMesh.userData.radialStrutCount = radialStrutCount;
    supportMesh.userData.rigidJointCount = radialStrutCount;
    supportMesh.userData.hingeJointCount = radialStrutCount;
    supportMesh.userData.controlPointOffsetMm = 400;
    supportMesh.userData.controlPointOffsetU = 0.4 * UNIT;
    supportMesh.userData.zone2BaseCumulativeVerticalMovementMm = 114;
  }
  const rigidJointMesh = add(
    'c11-curtain-wall-rigid-joints',
    rigidJointGeos,
    beltTruss,
    'structure',
    [0, 0.32, 0],
    'accent',
  );
  if (rigidJointMesh) rigidJointMesh.userData.rigidJointCount = radialStrutCount;
  const hingeJointMesh = add(
    'c11-curtain-wall-hinge-joints',
    hingeJointGeos,
    beltTruss,
    'structure',
    [0, 0.32, 0],
    'accent',
  );
  if (hingeJointMesh) hingeJointMesh.userData.hingeJointCount = radialStrutCount;
  const expansionJointMesh = add(
    'c11-curtain-wall-expansion-joints',
    expansionJointGeos,
    louverDark,
    'structure',
    [0, 0.32, 0],
    'dark',
  );
  if (expansionJointMesh) {
    expansionJointMesh.userData.expansionJointCount = expansionJointLevels.length;
    expansionJointMesh.userData.expansionJointGapMm = 56;
  }

  // ── 8. Mega frame (A07 pp.11–14): 8 mega columns, 4 inclined columns,
  // 8 two-storey belt trusses and 6 two-storey outrigger trusses. The source
  // gives counts and zone extents only; angular placement is equidistant.
  const megaFrameGeos: Batch = [];
  const megaColumnTopU = ZONE_BASE_Y + 8 * zoneH; // through zone 8
  const diagonalColumnTopU = ZONE_BASE_Y + 5 * zoneH; // through zone 5
  // Columns sit just OUTSIDE the opaque c03 inner drum (atrium / corridor side):
  // r = the zone's inner-drum radius + 0.04 u, stepped per zone so no part is buried
  // behind c03. The r01 version used ZONE_RADII_U−0.03 and was fully occluded.
  const megaColumnOffsetU = 0.08;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    for (let z = 0; z < 8; z++) {
      const y0 = ZONE_BASE_Y + z * zoneH;
      const y1 = y0 + zoneH;
      const rr = ZONE_RADII_U[z] + megaColumnOffsetU;
      megaFrameGeos.push(bar([Math.cos(ang) * rr, y0, Math.sin(ang) * rr], [Math.cos(ang) * rr, y1, Math.sin(ang) * rr], 0.028, 0.028));
    }
  }
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI / 4 + (i / 4) * Math.PI * 2;
    for (let z = 0; z < 5; z++) {
      const y0 = ZONE_BASE_Y + z * zoneH;
      const y1 = y0 + zoneH;
      const rr = ZONE_RADII_U[z] + megaColumnOffsetU;
      megaFrameGeos.push(bar([Math.cos(ang) * rr, y0, Math.sin(ang) * rr], [Math.cos(ang) * rr, y1, Math.sin(ang) * rr], 0.018, 0.018));
    }
  }
  const beltTrussLevels = Array.from({ length: 8 }, (_, i) => ZONE_BASE_Y + (i + 1) * zoneH);
  for (const y of beltTrussLevels) {
    megaFrameGeos.push(
      buildSkinRibbon(48, 1, () => y - 0.129, () => y - 0.122, 0.988),
      buildSkinRibbon(48, 1, () => y - 0.006, () => y, 0.988),
    );
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2;
      const p0 = skinAtElevation(ang, y - 0.129, 0.988);
      const p1 = skinAtElevation(ang, y, 0.988);
      megaFrameGeos.push(bar(p0, p1, 0.012, 0.012));
    }
  }
  const outriggerTrussLevels = [beltTrussLevels[0], beltTrussLevels[1], beltTrussLevels[3], beltTrussLevels[4], beltTrussLevels[6], beltTrussLevels[7]];
  for (const y of outriggerTrussLevels) {
    for (const dy of [0, -0.129]) {
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const pOuter = skinAtElevation(ang, y + dy, 0.978);
        const worldAng = Math.atan2(pOuter[2], pOuter[0]);
        const pInner: Point = [Math.cos(worldAng) * 0.235, y + dy, Math.sin(worldAng) * 0.235];
        megaFrameGeos.push(bar(pInner, pOuter, 0.014, 0.014));
      }
    }
  }
  const megaFrameMesh = add('c11-mega-frame', megaFrameGeos, coreConcrete, 'structure', [0, 0.35, 0]);
  if (megaFrameMesh) {
    megaFrameMesh.userData.megaColumnCount = 8;
    megaFrameMesh.userData.diagonalColumnCount = 4;
    megaFrameMesh.userData.beltTrussCount = 8;
    megaFrameMesh.userData.outriggerTrussCount = 6;
    megaFrameMesh.userData.beltTrussLevelsU = beltTrussLevels;
    megaFrameMesh.userData.outriggerTrussLevelsU = outriggerTrussLevels;
    megaFrameMesh.userData.megaColumnTopU = megaColumnTopU;
    megaFrameMesh.userData.diagonalColumnTopU = diagonalColumnTopU;
    megaFrameMesh.userData.megaColumnOffsetU = megaColumnOffsetU;
    megaFrameMesh.userData.megaColumnPlacement = 'outside-c03-inner-drum';
  }

  // ── 9. Two stacked triangle floors at each of the nine zone tops (A11) ────
  const skyLobbyGeos: Batch = [];
  const skyLobbyLayerYs: number[] = [];
  for (let z = 0; z < ZONE_COUNT; z++) {
    const yTop = ZONE_BASE_Y + (z + 1) * zoneH;
    for (const y of [yTop - 0.0645, yTop]) {
      const pts: Plan[] = [];
      for (let i = 0; i < 72; i++) {
        const ang = (i / 72) * Math.PI * 2;
        const p = skinAtElevation(ang, y, 0.98);
        pts.push([p[0], p[2]]);
      }
      skyLobbyGeos.push(footprint(pts, y - 0.004, 0.008));
      skyLobbyLayerYs.push(y);
    }
  }
  const skyLobbyMesh = add('c11-sky-lobby-floor-pairs', skyLobbyGeos, aluMullion, 'structure', [0, 0.55, 0], 'accent');
  if (skyLobbyMesh) {
    skyLobbyMesh.userData.skyLobbyFloorPairCount = ZONE_COUNT;
    skyLobbyMesh.userData.skyLobbyFloorLayerCount = skyLobbyLayerYs.length;
    skyLobbyMesh.userData.skyLobbyFloorLayerYs = skyLobbyLayerYs;
  }

  // ── 10. Crown equipment: L125 TMD, L128 cooling tower, rooftop cleaning rail ──
  // A07 puts the TMD "on top of the core" (L125). The core top is 8.66 u / 577.3 m;
  // the r01 570.5 m position was below it and buried in the solid core.
  const tmdLevelY = 8.66; // core top (577.3 m); 570.5 m estimate superseded
  // L128 frame; lowered .0065 U so the faceted torus underside seats on the
  // crown roof deck/seams instead of hovering .0059 U above them.
  const coolingLevelY = 583.4 * UNIT - 0.0065; // L128
  const tmdMesh = add(
    'c12-crown-tmd-l125',
    [cylinder(0.10, 0.10, 0.07, 0, tmdLevelY, 0, 24)],
    crownMetal,
    'crown',
    [0, 1.5, 0],
    'accent',
  );
  if (tmdMesh) {
    tmdMesh.userData.tmdMassTonnes = 1100;
    tmdMesh.userData.tmdLevel = 'L125';
    tmdMesh.userData.tmdCenterY = tmdLevelY + 0.035;
  }
  const coolingTowerMesh = add(
    'c12-cooling-tower-l128',
    [new THREE.TorusGeometry(0.165, 0.012, 6, 32).rotateX(Math.PI / 2).translate(0, coolingLevelY, 0)],
    crownMetal,
    'crown',
    [0, 1.55, 0],
    'accent',
  );
  if (coolingTowerMesh) {
    coolingTowerMesh.userData.coolingTowerLevelY = coolingLevelY;
    coolingTowerMesh.userData.coolingTowerLevel = 'L128';
  }
  // Follow the real (non-circular) crown-deck edge: same deckRim points as the cap rim.
  // The r01 Torus (r=0.3635 u) floated off the deck edge at several azimuths.
  const cleaningRailGeos: Batch = [];
  for (let i = 0; i < capSegs; i++) {
    const a = deckRim[i];
    const b = deckRim[(i + 1) % capSegs];
    cleaningRailGeos.push(
      bar([a[0], a[1] + 0.006, a[2]], [b[0], b[1] + 0.006, b[2]], 0.004, 0.004),
    );
  }
  const cleaningRailMesh = add(
    'c12-cleaning-rail',
    cleaningRailGeos,
    aluMullion,
    'crown',
    [0, 1.5, 0],
    'accent',
  );
  if (cleaningRailMesh) {
    cleaningRailMesh.userData.cleaningRail = true;
    cleaningRailMesh.userData.railFollowsDeckRim = true;
  }
}
