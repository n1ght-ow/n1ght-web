import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { box, bunch, cylinder, footprint, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 35. BEIJING NATIONAL STADIUM · BIRD'S NEST (国家体育场「鸟巢」)
 * Herzog & de Meuron + Arup + China Architecture Design & Research Group (2008).
 * Target state: June 28, 2008 completed Olympic stadium (retractable roof omitted).
 *
 * Authoritative dimensions (Arup Journal 1/2009, NCE 2008, n-s.cn, Trimble/Tekla):
 * - Elliptical outer footprint: 333.0 m (N–S major axis, X) × 296.0 m (E–W minor axis, Z)
 *   (A06 English facilities page notes 280 m; A09 cites 332.3 × 297.3 m).
 * - Smooth saddle roofline rising from 42.8 m (N–S ±X ends) to 69.2 m (E–W ±Z shoulders).
 * - Uniform ~13.5° outward façade inclination rolling smoothly over a plump rounded shoulder.
 * - Central open elliptical roof oculus: 185.0 m × 127.0 m framed by a 10 m deep ring truss.
 * - Primary steel cage: 24 continuous tangential 12 m deep portal-frame trusses connecting
 *   column base p to (p + 10) % 24, sweeping tangent past the oculus ring so every one of
 *   the 24 perimeter pile caps receives 2 oppositely inclined truss limbs + 1 inner vertical
 *   diamond steel column limb (Arup Journal p.20 three-limb column trusses).
 * - Secondary flush box twigs (~1.2 m outer face) anchored node-to-node on the shell surface
 *   with zero floating sticks; outer chords & twigs sit proud of the translucent skin.
 * - Roof cladding (Arup pp.36–37, CCTV 2007): single-layer tensioned ETFE outer skin
 *   (884 schematic irregular 3–8-sided panels, non-inflated) + single-layer PTFE acoustic
 *   ceiling ~13 m below, physically tied to the truss chords and oculus ring.
 * - Decoupled 6-segment crimson reinforced-concrete seating bowl (~12–15 m seismic gap),
 *   200 mm expansion joints, 3 seating tiers (cantilevered middle tier + dark VIP glazing),
 *   lower-red to upper-white seat gradient, 6 concourse levels, 24 ground-level pierced
 *   entrance portals, and 12 pairs of exposed crisscrossing concourse stairs in the gap.
 * - Standard 400 m track (parallel straightaways + semicircular bends, 9 lanes × 1.22 m)
 *   within a 195 × 126 m apron, enclosing a 110 × 72 m rectangular grass tray with a
 *   105 × 68 m football pitch and goals fully inside lane 1.
 *
 * Scale: UNIT = 0.024 (100 m = 2.40 u; 333 m = 7.992 u; y = 0 municipal grade,
 * PLINTH_H = 0.14 u ≈ 5.83 m podium / L1 concourse).
 */
const UNIT = 0.024;
const RX_OUT = (333.0 / 2) * UNIT; // 3.996
const RZ_OUT = (296.0 / 2) * UNIT; // 3.552
const RX_OCULUS = (185.0 / 2) * UNIT; // 2.220
const RZ_OCULUS = (127.0 / 2) * UNIT; // 1.524
const PEAK_H = 69.2 * UNIT; // 1.6608
const LOW_H = 42.8 * UNIT; // 1.0272
const PLINTH_H = 0.14; // ~5.83 m elevated granite podium
const FACADE_INCLINE_TAN = Math.tan((13.5 * Math.PI) / 180); // ~0.2401 uniform tilt
const OCULUS_RING_DEPTH = 10.0 * UNIT; // 0.240 u documented 10 m deep ring truss
const TRUSS_DEPTH = 12.0 * UNIT; // 0.288 u documented 12 m deep primary roof truss

// Primary tangential truss topology: 24 continuous portal trusses bridging base p → (p + 10) % 24.
// Each façade leg leans ~16° in parameter angle before sweeping straight-tangent past the oculus.
const NUM_PRIMARY = 24;
const TRUSS_SPAN_BAYS = 10;
const FACADE_TWIST_RAD = (16.0 * Math.PI) / 180;
const SHOULDER_S = 0.56;
const TRUSS_SEGMENTS = 26;
const LEG_SEGMENTS = 7;

// Outer bowl independent structure (~14–16 m seismic gap inside the steel cage).
const BOWL_OUTER_SCALE_X = 0.775; // ~3.097 u
const BOWL_OUTER_SCALE_Z = 0.765; // ~2.717 u
const BOWL_WALL_HEIGHT = 0.725; // E/W peak ~50.2 m above plinth, N/S valley ~31.0 m (clear roof gap!)
const BASE_BAND_TOP = 0.22;
const LOWER_BELT = [0.40, 0.465] as const;
const UPPER_BELT = [0.655, 0.72] as const;
const RED_BAND_BOUNDS = [
  [BASE_BAND_TOP, LOWER_BELT[0]],
  [LOWER_BELT[1], UPPER_BELT[0]],
  [UPPER_BELT[1], 1.0],
] as const;

// Official venue footprint (n-s.cn): 195 × 126 m track apron; straightaway + semicircle geometry.
// Note: 110 × 72 m rectangular grass tray corners lie at 38.21 m from curve center (halfStraight 42.195 m),
// so inner lane curb radius uses 38.25 m to keep the full rectangular lawn strictly inside lane 1
// while fitting all 9 lanes (outer radius 49.23 m -> 182.85 × 98.46 m) cleanly inside the 195 × 126 m apron.
const TRACK_RX = (195.0 / 2) * UNIT; // 2.340
const TRACK_RZ = (126.0 / 2) * UNIT; // 1.512
const TRACK_LANES = 9;
const TRACK_LANE_WIDTH = 1.22 * UNIT;
const TRACK_HALF_STRAIGHT = (84.39 / 2) * UNIT; // 1.0127
const TRACK_INNER_R = 38.25 * UNIT; // 0.918
const GRASS_HALF_X = (110.0 / 2) * UNIT; // 1.320
const GRASS_HALF_Z = (72.0 / 2) * UNIT; // 0.864
const PITCH_HALF_X = (105.0 / 2) * UNIT; // 1.260
const PITCH_HALF_Z = (68.0 / 2) * UNIT; // 0.816

// Outer ETFE membrane: 884 schematic irregular 3–8-sided single-layer tensioned panels.
const ETFE_INNER_S = 1.0; // meets the 185×127 m oculus compression chord cleanly
const ETFE_OUTER_S = 0.54; // ends near the plump shoulder rim to expose the lower steel & red bowl
const ETFE_PANEL_SEED = 860; // 860 Voronoi cells + >8-gon splits + deterministic quad splits = exact 884 panels
const ETFE_PANEL_SEED_VALUE = 20261226;

// Inner PTFE acoustic ceiling: single translucent membrane ~13 m below outer ETFE.
const PTFE_DROP = 13.0 * UNIT; // 0.312 u
const PTFE_RADIAL_PANELS = 64;
const PTFE_RINGS = 14;
const PTFE_INNER_S = ETFE_OUTER_S;
const PTFE_OUTER_S = 1.0;

// Bowl superstructure: 6 structurally independent sections separated by 200 mm expansion joints.
const BOWL_SEGMENT_COUNT = 6;
const BOWL_JOINT_ANGLE_OFFSET = 0; // 0°/60°/120°/180°/240°/300° sit strictly on even solid wall piers
const BOWL_JOINT_HALF_WIDTH = 0.0024; // 0.1 m half width -> 0.2 m full joint width

type Batch = THREE.BufferGeometry[];
type Vec3 = [number, number, number];

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Smooth C1 cubic Bezier evaluation in 2D. */
function cubic2(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

/** Broad graceful U-shaped saddle profile (zero 1st derivative at ±X valley -> wide smooth curve). */
function saddleHeight(theta: number): number {
  const s2 = Math.sin(theta) ** 2;
  return LOW_H + (PEAK_H - LOW_H) * s2;
}

/**
 * Smooth C1 cross-section profile of the outer steel shell in radial/height space.
 * Eliminates the old s=0.55 sharp crease and holds a uniform ~13.5° outward lean on all 4 sides.
 */
function shellRadiusAndY(theta: number, s: number): { rFactorX: number; rFactorZ: number; y: number } {
  const saddleH = saddleHeight(theta);
  const rOut = Math.hypot(Math.cos(theta) * RX_OUT, Math.sin(theta) * RZ_OUT);
  const rOculus = Math.hypot(Math.cos(theta) * RX_OCULUS, Math.sin(theta) * RZ_OCULUS);
  const rSpan = Math.max(rOut - rOculus, 0.01);

  // Uniform ~13.5° outward tilt from plinth up to the shoulder inflection zone (~0.72 * saddleH).
  const baseInset = Math.min(0.72 * saddleH * FACADE_INCLINE_TAN, 0.36);
  const rBase = rOut - baseInset;

  // Shared C1 junction at s = SHOULDER_S (rounded plump lip rolling inward onto the roof).
  const rMid = rOut - 0.095 * rSpan;
  const yMid = 0.962 * saddleH;
  const tangR = -0.34 * rSpan;
  const tangY = 0.145 * saddleH;

  let r: number;
  let yRel: number;
  if (s <= SHOULDER_S) {
    const t = clamp01(s / SHOULDER_S);
    const p1r = rBase + 0.62 * baseInset;
    const p1y = 0.42 * saddleH;
    const p2r = rMid - 0.56 * tangR; // hits exact 333×296 m outer belly smoothly
    const p2y = yMid - 0.44 * tangY;
    r = cubic2(rBase, p1r, p2r, rMid, t);
    yRel = cubic2(0, p1y, p2y, yMid, t);
  } else {
    const u = clamp01((s - SHOULDER_S) / (1.0 - SHOULDER_S));
    const q1r = rMid + 0.58 * tangR;
    const q1y = yMid + 0.58 * tangY;
    const q2r = THREE.MathUtils.lerp(rOut, rOculus, 0.68);
    const q2y = 1.002 * saddleH;
    const q3r = rOculus;
    const q3y = 0.978 * saddleH;
    r = cubic2(rMid, q1r, q2r, q3r, u);
    yRel = cubic2(yMid, q1y, q2y, q3y, u);
  }

  // Convert radial profile r smoothly into elliptical factor along the local ray.
  const blendOut = smoothstep(0.0, 1.0, (r - rOculus) / rSpan);
  const factor = r / rOut;
  const ox = (RX_OCULUS / RX_OUT) * (1 - blendOut) + blendOut;
  const oz = (RZ_OCULUS / RZ_OUT) * (1 - blendOut) + blendOut;
  // Use exact linear blend for radius near oculus/outer so oculus boundary is an exact 185×127 m ellipse.
  const rFactorX = THREE.MathUtils.lerp(ox, factor, smoothstep(0.05, 0.55, blendOut));
  const rFactorZ = THREE.MathUtils.lerp(oz, factor, smoothstep(0.05, 0.55, blendOut));

  return { rFactorX, rFactorZ, y: PLINTH_H + yRel };
}

function nestPoint(theta: number, s: number, scaleR = 1.0, yOffset = 0): Point {
  const { rFactorX, rFactorZ, y } = shellRadiusAndY(theta, s);
  return [
    Math.cos(theta) * RX_OUT * rFactorX * scaleR,
    y + yOffset,
    Math.sin(theta) * RZ_OUT * rFactorZ * scaleR,
  ];
}

/** Outward-pointing unit normal on the smooth outer shell surface. */
function shellNormal(theta: number, s: number): THREE.Vector3 {
  const epsT = 0.004;
  const epsS = 0.004;
  const s0 = Math.max(0, s - epsS);
  const s1 = Math.min(1, s + epsS);
  const ptT0 = nestPoint(theta - epsT, s);
  const ptT1 = nestPoint(theta + epsT, s);
  const ptS0 = nestPoint(theta, s0);
  const ptS1 = nestPoint(theta, s1);
  const dT = new THREE.Vector3(ptT1[0] - ptT0[0], ptT1[1] - ptT0[1], ptT1[2] - ptT0[2]);
  const dS = new THREE.Vector3(ptS1[0] - ptS0[0], ptS1[1] - ptS0[1], ptS1[2] - ptS0[2]);
  const n = new THREE.Vector3().crossVectors(dS, dT);
  if (n.lengthSq() < 1e-12) return new THREE.Vector3(Math.cos(theta), 0.25, Math.sin(theta)).normalize();
  n.normalize();
  // Ensure normal points outward on the façade and upward on the roof (prevents sign flip at s=1.0).
  if (s > SHOULDER_S + 0.04) {
    if (n.y < 0) n.negate();
  } else {
    const p = nestPoint(theta, s);
    const outHint = new THREE.Vector3(p[0], (p[1] - (PLINTH_H + 0.35)) * 1.15, p[2]);
    if (n.dot(outHint) < 0) n.negate();
  }
  return n;
}

/**
 * Flush box girder aligned strictly to the shell surface normal:
 * - Outer face sits flush with line segment a→b (plus optional outwardOffset along normal).
 * - Radial thickness extends inward by `depth` along -normal.
 * - Optional slight end extension melts intersections cleanly like welded steel nodes.
 */
function shellBeam(
  a: Point,
  b: Point,
  nA: THREE.Vector3,
  nB: THREE.Vector3,
  faceWidth: number,
  radialDepth: number,
  outwardOffset = 0,
  endExtend = 0,
): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = dir.length();
  if (len < 1e-5) {
    return box(faceWidth, radialDepth, faceWidth, a[0], a[1], a[2]);
  }
  dir.multiplyScalar(1 / len);
  const nAvg = new THREE.Vector3().addVectors(nA, nB).normalize();
  const side = new THREE.Vector3().crossVectors(nAvg, dir);
  if (side.lengthSq() < 1e-8) {
    side.set(-dir.z, 0, dir.x);
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  }
  side.normalize();
  const up = new THREE.Vector3().crossVectors(dir, side).normalize();
  if (up.dot(nAvg) < 0) {
    up.negate();
    side.negate();
  }
  const mid = new THREE.Vector3()
    .addVectors(va, vb)
    .multiplyScalar(0.5)
    .addScaledVector(up, outwardOffset - radialDepth * 0.5);

  const geom = new THREE.BoxGeometry(faceWidth, len + endExtend * 2, radialDepth);
  const mat = new THREE.Matrix4().makeBasis(side, dir, up).setPosition(mid);
  geom.applyMatrix4(mat);
  return geom;
}

/**
 * Continuous mitered box-girder ribbon hugging the curved shell surface without polygonal kinks
 * or protruding square box ends.
 */
function shellRibbon(
  pts: Array<{ pos: Point; n: THREE.Vector3 }>,
  faceWidth: number,
  radialDepth: number,
  outwardOffset = 0,
  closed = false,
): THREE.BufferGeometry {
  const count = pts.length;
  if (count < 2) {
    const p = pts[0]?.pos ?? [0, 0, 0];
    return box(faceWidth, radialDepth, faceWidth, p[0], p[1], p[2]);
  }
  const hw = faceWidth * 0.5;
  const hd = radialDepth * 0.5;
  const rings: THREE.Vector3[][] = [];
  const vPrev = new THREE.Vector3();
  const vCurr = new THREE.Vector3();
  const vNext = new THREE.Vector3();
  const d0 = new THREE.Vector3();
  const d1 = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const center = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    vCurr.set(...pts[i].pos);
    const hasPrev = closed || i > 0;
    const hasNext = closed || i < count - 1;
    d0.set(0, 0, 0);
    d1.set(0, 0, 0);
    if (hasPrev) {
      vPrev.set(...pts[(i - 1 + count) % count].pos);
      d0.subVectors(vCurr, vPrev);
      if (d0.lengthSq() > 1e-10) d0.normalize();
    }
    if (hasNext) {
      vNext.set(...pts[(i + 1) % count].pos);
      d1.subVectors(vNext, vCurr);
      if (d1.lengthSq() > 1e-10) d1.normalize();
    }
    dir.addVectors(d0, d1);
    if (dir.lengthSq() < 1e-8) {
      dir.copy(d1.lengthSq() > 1e-8 ? d1 : d0);
    }
    if (dir.lengthSq() < 1e-8) dir.set(0, 1, 0);
    dir.normalize();

    const n = pts[i].n;
    side.crossVectors(n, dir);
    if (side.lengthSq() < 1e-8) {
      side.set(-dir.z, 0, dir.x);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
    }
    side.normalize();
    up.crossVectors(dir, side).normalize();
    if (up.dot(n) < 0) {
      up.negate();
      side.negate();
    }

    // Tuck & gently narrow open ends inside parent primary box girder (zero protruding tips)
    const isEnd = !closed && (i === 0 || i === count - 1);
    const endRecess = isEnd ? -0.006 : 0;
    const wScale = isEnd ? 0.82 : 1.0;

    center.copy(vCurr).addScaledVector(up, outwardOffset - hd + endRecess);
    const ring: THREE.Vector3[] = [];
    for (const [sx, uy] of [
      [-hw * wScale, hd],
      [hw * wScale, hd],
      [hw * wScale, -hd],
      [-hw * wScale, -hd],
    ] as const) {
      ring.push(center.clone().addScaledVector(side, sx).addScaledVector(up, uy));
    }
    rings.push(ring);
  }

  // Emit 4 smooth longitudinal strips (shared along curve, crisp 90° creases between faces)
  const pos: number[] = [];
  const idx: number[] = [];
  const segs = closed ? count : count - 1;
  for (let f = 0; f < 4; f++) {
    const f1 = (f + 1) % 4;
    const base = pos.length / 3;
    for (let i = 0; i < count; i++) {
      const pA = rings[i][f];
      const pB = rings[i][f1];
      pos.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    }
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % count;
      const a0 = base + i * 2;
      const a1 = a0 + 1;
      const b0 = base + next * 2;
      const b1 = b0 + 1;
      idx.push(a0, b0, b1, a0, b1, a1);
    }
  }
  if (!closed) {
    const sBase = pos.length / 3;
    for (const v of rings[0]) pos.push(v.x, v.y, v.z);
    idx.push(sBase, sBase + 1, sBase + 2, sBase, sBase + 2, sBase + 3);
    const eBase = pos.length / 3;
    for (const v of rings[count - 1]) pos.push(v.x, v.y, v.z);
    idx.push(eBase, eBase + 2, eBase + 1, eBase, eBase + 3, eBase + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Deterministic PRNG for schematic ETFE Voronoi panels and secondary twig lattice. */
function seededRand(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Computes roof parameter (theta, s) for a normalized ellipse point (x, z) inside the roof band.
 * Guaranteed to stay outside the central oculus (r >= 1.012).
 */
function roofPointFromXZ(x: number, z: number): { theta: number; s: number } {
  const theta = Math.atan2(z / RZ_OUT, x / RX_OUT);
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const rPt = Math.hypot(x, z);
  const pRim = nestPoint(theta, SHOULDER_S);
  const rRim = Math.hypot(pRim[0], pRim[2]);
  const rOc = Math.hypot(cos * RX_OCULUS, sin * RZ_OCULUS);
  // Solve t ∈ [0,1] from shoulder rim (SHOULDER_S) to oculus (1.0)
  const frac = clamp01((rRim - rPt) / Math.max(rRim - rOc, 0.01));
  const s = SHOULDER_S + frac * (1.0 - SHOULDER_S);
  return { theta, s };
}

/**
 * Returns the 26 (theta, s) nodes of continuous tangential portal truss `p`
 * starting at column base `p` and landing at column base `(p + TRUSS_SPAN_BAYS) % NUM_PRIMARY`.
 */
function buildPrimaryTrussPath(p: number): Array<{ theta: number; s: number; pos: Point; n: THREE.Vector3 }> {
  const baseA = (p / NUM_PRIMARY) * Math.PI * 2;
  const baseB = ((p + TRUSS_SPAN_BAYS) / NUM_PRIMARY) * Math.PI * 2;
  const rimA = baseA + FACADE_TWIST_RAD;
  const rimB = baseB - FACADE_TWIST_RAD;

  const pRimA = nestPoint(rimA, SHOULDER_S);
  const pRimB = nestPoint(rimB, SHOULDER_S);

  // Midpoint along chord in oculus-normalized coordinates pushed tangent past the 185×127 m opening.
  const midTheta = (rimA + rimB) / 2;
  const tanPtX = Math.cos(midTheta) * RX_OCULUS * 1.018;
  const tanPtZ = Math.sin(midTheta) * RZ_OCULUS * 1.018;

  const nodes: Array<{ theta: number; s: number; pos: Point; n: THREE.Vector3 }> = [];
  const roofSegs = TRUSS_SEGMENTS - LEG_SEGMENTS * 2; // 12 segments across the roof

  // 1. Ascending façade leg from base p → shoulder rim A
  for (let i = 0; i < LEG_SEGMENTS; i++) {
    const t = i / LEG_SEGMENTS;
    const theta = baseA + (rimA - baseA) * t;
    const s = t * SHOULDER_S;
    nodes.push({ theta, s, pos: nestPoint(theta, s), n: shellNormal(theta, s) });
  }

  // 2. Smooth tangential roof chord from rim A → tangent kiss point → rim B
  for (let i = 0; i <= roofSegs; i++) {
    const u = i / roofSegs;
    // Blend 65% straight chord + 35% tangent-kiss Bezier, clamped strictly outside oculus ring.
    const lx = THREE.MathUtils.lerp(pRimA[0], pRimB[0], u);
    const lz = THREE.MathUtils.lerp(pRimA[2], pRimB[2], u);
    const ctrlX = 2 * tanPtX - 0.5 * (pRimA[0] + pRimB[0]);
    const ctrlZ = 2 * tanPtZ - 0.5 * (pRimA[2] + pRimB[2]);
    const qx = (1 - u) * (1 - u) * pRimA[0] + 2 * (1 - u) * u * ctrlX + u * u * pRimB[0];
    const qz = (1 - u) * (1 - u) * pRimA[2] + 2 * (1 - u) * u * ctrlZ + u * u * pRimB[2];
    const bx = THREE.MathUtils.lerp(lx, qx, 0.45);
    const bz = THREE.MathUtils.lerp(lz, qz, 0.45);

    // Enforce strict clearance outside the 185×127 m elliptical oculus ring.
    const ocNorm = Math.hypot(bx / RX_OCULUS, bz / RZ_OCULUS);
    const xSafe = ocNorm < 1.018 ? (bx / ocNorm) * 1.018 : bx;
    const zSafe = ocNorm < 1.018 ? (bz / ocNorm) * 1.018 : bz;

    const { theta, s } = roofPointFromXZ(xSafe, zSafe);
    // Keep exact endpoints pinned smoothly on shoulder rim.
    const thetaUse = i === 0 ? rimA : i === roofSegs ? rimB : theta;
    const sUse = i === 0 || i === roofSegs ? SHOULDER_S : s;
    nodes.push({ theta: thetaUse, s: sUse, pos: nestPoint(thetaUse, sUse), n: shellNormal(thetaUse, sUse) });
  }

  // 3. Descending façade leg from shoulder rim B → base (p + TRUSS_SPAN_BAYS)
  for (let i = 1; i <= LEG_SEGMENTS; i++) {
    const t = i / LEG_SEGMENTS;
    const theta = rimB + (baseB - rimB) * t;
    const s = (1 - t) * SHOULDER_S;
    nodes.push({ theta, s, pos: nestPoint(theta, s), n: shellNormal(theta, s) });
  }

  return nodes;
}

/** Inner chord point recessed 12 m along shell normal, tapering smoothly into the column shoe at both ends. */
function primaryInnerPoint(
  outerNode: { theta: number; s: number; pos: Point; n: THREE.Vector3 },
  endDistSegs: number,
): Point {
  const taperSegs = 4;
  if (endDistSegs <= 0) {
    return [outerNode.pos[0], outerNode.pos[1], outerNode.pos[2]];
  }
  const f = endDistSegs >= taperSegs ? 1.0 : smoothstep(0, taperSegs, endDistSegs) * 0.92 + 0.08 * (endDistSegs / taperSegs);
  const depth = TRUSS_DEPTH * f;
  // Slightly push inward radially near the lower leg so the inner chord clears the pile cap cleanly.
  return [
    outerNode.pos[0] - outerNode.n.x * depth,
    Math.max(PLINTH_H + 0.08, outerNode.pos[1] - outerNode.n.y * depth),
    outerNode.pos[2] - outerNode.n.z * depth,
  ];
}

// ── Stadium oval geometry (2 parallel straightaways + 2 semicircular bends) ──
function stadiumPoint(halfStraight: number, radius: number, t: number): Plan {
  // Parametric loop of 400 m track shape (CCW in XZ).
  const lenStraight = halfStraight * 2;
  const lenArc = Math.PI * radius;
  const total = 2 * lenStraight + 2 * lenArc;
  let d = (((t % 1) + 1) % 1) * total;

  if (d < lenStraight) {
    return [-halfStraight + d, radius];
  }
  d -= lenStraight;
  if (d < lenArc) {
    const a = Math.PI / 2 - (d / lenArc) * Math.PI;
    return [halfStraight + Math.cos(a) * radius, Math.sin(a) * radius];
  }
  d -= lenArc;
  if (d < lenStraight) {
    return [halfStraight - d, -radius];
  }
  d -= lenStraight;
  const a = -Math.PI / 2 - (d / lenArc) * Math.PI;
  return [-halfStraight + Math.cos(a) * radius, Math.sin(a) * radius];
}

function stadiumPlan(halfStraight: number, radius: number, segs = 72): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < segs; i++) {
    pts.push(stadiumPoint(halfStraight, radius, i / segs));
  }
  return pts;
}

// ── Deterministic schematic ETFE panel tessellation (884 irregular 3–8-gons) ──
function etfeSites(count: number): [number, number][] {
  const rnd = seededRand(ETFE_PANEL_SEED_VALUE);
  const all: [number, number][] = [];
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 64; c++) {
      const u = ((c + 0.5 + (rnd() - 0.5) * 0.8) / 64) * Math.PI * 2;
      const v = ETFE_OUTER_S + ((r + 0.5 + (rnd() - 0.5) * 0.8) / 16) * (ETFE_INNER_S - ETFE_OUTER_S);
      all.push([u, v]);
    }
  }
  const keep: [number, number][] = [];
  for (let i = 0; i < count; i++) keep.push(all[Math.floor((i * all.length) / count)]);
  return keep;
}

function etfeClipPolygon(poly: number[][], mx: number, my: number, nx: number, ny: number) {
  const out: number[][] = [];
  const f = (p: number[]) => (p[0] - mx) * nx + (p[1] - my) * ny;
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k];
    const q = poly[(k + 1) % poly.length];
    const fp = f(p);
    const fq = f(q);
    const inP = fp <= 1e-12;
    const inQ = fq <= 1e-12;
    if (inP) out.push(p);
    if (inP !== inQ) {
      const t = fp / (fp - fq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return out;
}

function buildEtfePanels() {
  const sites = etfeSites(ETFE_PANEL_SEED);
  const cells: number[][][] = [];
  const width = Math.PI * 2;
  for (let i = 0; i < sites.length; i++) {
    let poly: number[][] = [
      [0, ETFE_OUTER_S],
      [width, ETFE_OUTER_S],
      [width, ETFE_INNER_S],
      [0, ETFE_INNER_S],
    ];
    const [ax, ay] = sites[i];
    for (let j = 0; j < sites.length && poly.length >= 3; j++) {
      if (j === i) continue;
      const [bx, by] = sites[j];
      poly = etfeClipPolygon(poly, (ax + bx) / 2, (ay + by) / 2, bx - ax, by - ay);
    }
    if (poly.length >= 3) cells.push(poly);
  }
  const split: number[][][] = [];
  for (const cell of cells) {
    let poly = cell.slice();
    let guard = 0;
    while (poly.length > 8 && guard++ < 20) {
      split.push([poly[poly.length - 1], poly[0], poly[1]]);
      poly = [poly[poly.length - 1], ...poly.slice(1, poly.length - 1)];
    }
    split.push(poly);
  }
  const panels: number[][][] = [];
  let needSplits = Math.max(0, 884 - split.length);
  for (const poly of split) {
    if (needSplits > 0 && poly.length === 4) {
      needSplits--;
      panels.push([poly[0], poly[1], poly[2]], [poly[0], poly[2], poly[3]]);
    } else if (needSplits > 0 && poly.length >= 5) {
      needSplits--;
      panels.push([poly[0], poly[1], poly[2]], [poly[0], ...poly.slice(2)]);
    } else {
      panels.push(poly);
    }
  }
  const seen = new Set<string>();
  const edges: [number[], number[]][] = [];
  for (const panel of panels) {
    for (let i = 0; i < panel.length; i++) {
      const a = panel[i];
      const b = panel[(i + 1) % panel.length];
      const ka = `${a[0].toFixed(4)},${a[1].toFixed(4)}`;
      const kb = `${b[0].toFixed(4)},${b[1].toFixed(4)}`;
      const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([a, b]);
      }
    }
  }
  return { panels, edges, edgeCount: seen.size };
}

/**
 * Helper to generate a clean stepped seating tier ring (outer edge follows bowl ellipse,
 * inner edge follows stadium-oval track curve offset outward per step).
 */
function buildSeatingTierBand(
  tierStart: number,
  tierEnd: number,
  rInnerX: number,
  rInnerZ: number,
  rOuterX: number,
  rOuterZ: number,
  yBottomFrac: number,
  yTopFrac: number,
  segs: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const tiers = tierEnd - tierStart;
  for (let k = 0; k < tiers; k++) {
    const f0 = k / tiers;
    const f1 = (k + 1) / tiers;
    const rx0 = THREE.MathUtils.lerp(rInnerX, rOuterX, f0);
    const rz0 = THREE.MathUtils.lerp(rInnerZ, rOuterZ, f0);
    const rx1 = THREE.MathUtils.lerp(rInnerX, rOuterX, f1);
    const rz1 = THREE.MathUtils.lerp(rInnerZ, rOuterZ, f1);
    const stepBase = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const saddle = saddleHeight(a);
      const y0 = PLINTH_H + 0.05 + THREE.MathUtils.lerp(yBottomFrac, yTopFrac, f0) * saddle * BOWL_WALL_HEIGHT;
      const y1 = PLINTH_H + 0.05 + THREE.MathUtils.lerp(yBottomFrac, yTopFrac, f1) * saddle * BOWL_WALL_HEIGHT;
      pos.push(cos * rx0, y0, sin * rz0);
      pos.push(cos * rx1, y0, sin * rz1);
      pos.push(cos * rx1, y1, sin * rz1);
    }
    for (let i = 0; i < segs; i++) {
      const i0 = stepBase + i * 3;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const j0 = i0 + 3;
      const j1 = j0 + 1;
      const j2 = j0 + 2;
      idx.push(i0, j0, i1, i1, j0, j1, i1, j1, i2, i2, j1, j2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Build a closed annular ribbon connecting two elliptical radii across azimuths. */
function buildAnnularRing(
  rx0: number,
  rz0: number,
  y0Fn: (a: number) => number,
  rx1: number,
  rz1: number,
  y1Fn: (a: number) => number,
  segs: number,
  flip = false,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * rx0, y0Fn(a), sa * rz0);
    pos.push(ca * rx1, y1Fn(a), sa * rz1);
  }
  for (let i = 0; i < segs; i++) {
    const a0 = i * 2;
    const b0 = a0 + 1;
    const a1 = a0 + 2;
    const b1 = a0 + 3;
    if (flip) idx.push(a0, a1, b1, a0, b1, b0);
    else idx.push(a0, b0, b1, a0, b1, a1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildBeijingNationalStadium(ctx: ArchitectureBuilderContext) {
  // ── PBR Materials calibrated against daylight & dusk reference photos ──
  const steelPrimary = stone(ctx, 0xd2d0cc, 0.44, 0.18, 'brushedMetal');
  const steelSecondary = stone(ctx, 0xbcbab5, 0.48, 0.20, 'brushedMetal');
  const steelWebDark = stone(ctx, 0x9c9a95, 0.54, 0.22, 'brushedMetal');
  const crimsonBowl = stone(ctx, 0x91201d, 0.76, 0.03, 'plaster');
  crimsonBowl.side = THREE.DoubleSide;
  const outerCrimsonBowl = stone(ctx, 0x91201d, 0.78, 0.03, 'plaster');
  outerCrimsonBowl.side = THREE.DoubleSide;
  const upperLightSeats = stone(ctx, 0xcfc9be, 0.80, 0.02, 'plaster');
  upperLightSeats.side = THREE.DoubleSide;
  const concreteTier = stone(ctx, 0x9a948b, 0.84, 0.02, 'masonry');
  concreteTier.side = THREE.DoubleSide;
  const concourseConcrete = stone(ctx, 0xc8c2b6, 0.82, 0.02, 'masonry');
  concourseConcrete.side = THREE.DoubleSide;
  const plazaGranite = stone(ctx, 0x83817b, 0.86, 0.03, 'masonry');
  const pitchGrass = stone(ctx, 0x416d3d, 0.88, 0.0, 'plaster');
  const trackRed = stone(ctx, 0x913a30, 0.82, 0.02, 'plaster');
  const fieldLines = stone(ctx, 0xebe7de, 0.72, 0.0, 'plaster');
  const vomitoryDark = stone(ctx, 0x221b1a, 0.92, 0.0, 'masonry');
  vomitoryDark.side = THREE.DoubleSide;
  const vipGlazing = stone(ctx, 0x222932, 0.20, 0.14, 'architecturalGlass');
  vipGlazing.side = THREE.DoubleSide;
  const stairBalustradeRed = stone(ctx, 0x7d1414, 0.44, 0.14, 'plaster');
  stairBalustradeRed.transparent = false;
  stairBalustradeRed.opacity = 1.0;
  stairBalustradeRed.side = THREE.DoubleSide;
  const oculusFasciaMat = stone(ctx, 0xbebcb6, 0.50, 0.16, 'brushedMetal');
  oculusFasciaMat.side = THREE.DoubleSide;
  const floodlightMat = stone(ctx, 0xf2e8d0, 0.30, 0.10, 'brushedMetal');

  // Outer single-layer tensioned ETFE: sleek translucent silver-grey so the steel weave pops clearly.
  // depthWrite = false + renderOrder=2 ensures PTFE underneath always renders cleanly without culling.
  const etfeMembrane = stone(ctx, 0xc7d1d9, 0.22, 0.08, 'architecturalGlass');
  etfeMembrane.transparent = true;
  etfeMembrane.opacity = 0.60;
  etfeMembrane.depthWrite = false;
  etfeMembrane.polygonOffset = true;
  etfeMembrane.polygonOffsetFactor = 1;
  etfeMembrane.polygonOffsetUnits = 1;
  etfeMembrane.side = THREE.DoubleSide;

  const etfeSeamMat = stone(ctx, 0x9a9996, 0.52, 0.22, 'brushedMetal');
  etfeSeamMat.side = THREE.FrontSide;

  // Inner single-layer PTFE acoustic ceiling: opaque diffuse cream fiberglass membrane ~13 m below ETFE
  // so underlying track/grass markings never bleed sharply through from oblique daylight views.
  const ptfeCeiling = stone(ctx, 0xe6dfd2, 0.85, 0.01, 'plaster');
  ptfeCeiling.transparent = false;
  ptfeCeiling.opacity = 1.0;
  ptfeCeiling.depthWrite = true;
  ptfeCeiling.side = THREE.DoubleSide;

  // Layered night illumination matching hero-34.jpg:
  // darkened steel cage silhouette + glowing golden-amber lantern roof + layered China-red bowl.
  ctx.registerNightTint(steelPrimary, 0x4a4541);
  ctx.registerNightTint(steelSecondary, 0x3b3734);
  ctx.registerNightTint(steelWebDark, 0x2e2b29);
  ctx.registerNightGlow(steelWebDark, 0x6b3a14, 0.14, 0.0);

  ctx.registerNightGlow(etfeMembrane, 0xff9d2e, 1.75, 0.02);
  ctx.registerNightTint(etfeMembrane, 0xffc982);
  ctx.registerNightGlow(ptfeCeiling, 0xff8a24, 1.45, 0.0);
  ctx.registerNightTint(ptfeCeiling, 0xffba6a);
  ctx.registerNightGlow(oculusFasciaMat, 0xffa84c, 0.45, 0.0);

  ctx.registerNightGlow(crimsonBowl, 0xb82210, 0.50, 0.0);
  ctx.registerNightGlow(outerCrimsonBowl, 0x9e1a0c, 0.42, 0.0);
  ctx.registerNightTint(upperLightSeats, 0x8a7268);
  ctx.registerNightGlow(upperLightSeats, 0xd8a888, 0.22, 0.0);
  ctx.registerNightTint(concourseConcrete, 0x5c534c);
  ctx.registerNightGlow(concourseConcrete, 0x6b2814, 0.06, 0.0);
  ctx.registerNightTint(stairBalustradeRed, 0x4e1010);
  ctx.registerNightGlow(stairBalustradeRed, 0x5e120a, 0.08, 0.0);
  ctx.registerNightGlow(floodlightMat, 0xffe9b5, 2.2, 0.0);

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `beijing-national-stadium:${name}`;
    return mesh;
  };

  // ── 1. Elevated Olympic Green Granite Plinth, Stepped Apron & Grand Approaches ──
  const plinthGeos: Batch = [];
  const baseCyl = cylinder(1.0, 0.988, PLINTH_H, 0, 0, 0, 64);
  baseCyl.scale(RX_OUT + 0.56, 1, RZ_OUT + 0.56);
  plinthGeos.push(baseCyl);

  // Subtle multi-step granite apron skirting down to municipal grade y = 0
  for (let sIdx = 0; sIdx < 3; sIdx++) {
    const stepH = PLINTH_H * (0.28 + (2 - sIdx) * 0.24);
    const expand = 0.58 + sIdx * 0.07;
    const ringStep = cylinder(1.0, 0.996, stepH, 0, 0, 0, 64);
    ringStep.scale(RX_OUT + expand, 1, RZ_OUT + expand);
    plinthGeos.push(ringStep);
  }
  // 8 wide subtle integrated approach terraces tapering smoothly from 0.78 → 0.26 PLINTH_H
  for (let st = 0; st < 8; st++) {
    const a = (st / 8) * Math.PI * 2 + Math.PI / 8;
    for (let step = 0; step < 3; step++) {
      const f = step / 2;
      const rx = RX_OUT + 0.58 + step * 0.07;
      const rz = RZ_OUT + 0.58 + step * 0.07;
      const sh = PLINTH_H * (0.78 - f * 0.52);
      plinthGeos.push(
        new THREE.BoxGeometry(0.16, sh, 0.72)
          .rotateY(-a)
          .translate(Math.cos(a) * rx, sh * 0.5, Math.sin(a) * rz),
      );
    }
  }
  const plinthMesh = add('c01-olympic-green-plinth', plinthGeos, plazaGranite, 'foundation', [0, -0.48, 0]);
  if (plinthMesh) Object.assign(plinthMesh.userData, { grandStairCount: 8 });

  // ── 2. Standard 400 m Straightaway + Semicircle Track, Rectangular Grass & Pitch Markings ──
  const trackGeos: Batch = [];
  const pitchGeos: Batch = [];
  const trackLineGeos: Batch = [];
  const pitchLineGeos: Batch = [];

  // Red athletics track apron (stadium shape matching 195 × 126 m outer footprint)
  const apronHalfStraight = TRACK_RX - TRACK_RZ; // 0.828 u
  const apronR = TRACK_RZ; // 1.512 u -> total 195 × 126 m
  const trackSlab = footprint(stadiumPlan(apronHalfStraight, apronR, 72), PLINTH_H - 0.004, 0.044);
  trackGeos.push(trackSlab);

  // Inner rectangular 110 × 72 m grass tray strictly inside lane 1 curb
  const grassSlab = box(GRASS_HALF_X * 2, 0.046, GRASS_HALF_Z * 2, 0, PLINTH_H + 0.025, 0);
  pitchGeos.push(grassSlab);

  // Subtle recessed edge border curb around grass tray (pushed to track markings so pitch marks stay strictly 105×68 m)
  const curbH = 0.012;
  const curbY = PLINTH_H + 0.046;
  trackLineGeos.push(
    box(GRASS_HALF_X * 2 + 0.02, curbH, 0.012, 0, curbY, GRASS_HALF_Z + 0.004),
    box(GRASS_HALF_X * 2 + 0.02, curbH, 0.012, 0, curbY, -GRASS_HALF_Z - 0.004),
    box(0.012, curbH, GRASS_HALF_Z * 2 + 0.02, GRASS_HALF_X + 0.004, curbY, 0),
    box(0.012, curbH, GRASS_HALF_Z * 2 + 0.02, -GRASS_HALF_X - 0.004, curbY, 0),
  );

  // 9 lanes (1.22 m each) → 10 continuous stadium-oval boundary lines (parallel straightaways + semicircles)
  const trackLineY = PLINTH_H + 0.042;
  const laneSegs = 68;
  for (let lane = 0; lane <= TRACK_LANES; lane++) {
    const r = TRACK_INNER_R + lane * TRACK_LANE_WIDTH;
    for (let i = 0; i < laneSegs; i++) {
      const p0 = stadiumPoint(TRACK_HALF_STRAIGHT, r, i / laneSegs);
      const p1 = stadiumPoint(TRACK_HALF_STRAIGHT, r, (i + 1) / laneSegs);
      const dx = p1[0] - p0[0];
      const dz = p1[1] - p0[1];
      const len = Math.hypot(dx, dz);
      const mx = (p0[0] + p1[0]) * 0.5;
      const mz = (p0[1] + p1[1]) * 0.5;
      const ang = Math.atan2(dz, dx);
      trackLineGeos.push(
        new THREE.BoxGeometry(len + 0.004, 0.005, 0.009).rotateY(-ang).translate(mx, trackLineY, mz),
      );
    }
  }
  // Finish line crossing all 9 lanes at end of main straightaway (+Z side)
  trackLineGeos.push(
    box(
      0.016,
      0.005,
      TRACK_LANES * TRACK_LANE_WIDTH,
      TRACK_HALF_STRAIGHT,
      trackLineY,
      TRACK_INNER_R + (TRACK_LANES * TRACK_LANE_WIDTH) / 2,
    ),
  );

  // Crisp 105 × 68 m football pitch markings fully inside the 110 × 72 m grass rectangle
  const lineY = PLINTH_H + 0.049;
  const lw = 0.011;
  pitchLineGeos.push(
    box(2 * PITCH_HALF_X, 0.006, lw, 0, lineY, PITCH_HALF_Z),
    box(2 * PITCH_HALF_X, 0.006, lw, 0, lineY, -PITCH_HALF_Z),
    box(lw, 0.006, 2 * PITCH_HALF_Z, PITCH_HALF_X, lineY, 0),
    box(lw, 0.006, 2 * PITCH_HALF_Z, -PITCH_HALF_X, lineY, 0),
    box(lw, 0.006, 2 * PITCH_HALF_Z, 0, lineY, 0),
  );
  // Centre circle (radius 9.15 m)
  const ccR = 9.15 * UNIT;
  for (let i = 0; i < 28; i++) {
    const a0 = (i / 28) * Math.PI * 2;
    const a1 = ((i + 1) / 28) * Math.PI * 2;
    const p0x = Math.cos(a0) * ccR;
    const p0z = Math.sin(a0) * ccR;
    const p1x = Math.cos(a1) * ccR;
    const p1z = Math.sin(a1) * ccR;
    const len = Math.hypot(p1x - p0x, p1z - p0z);
    pitchLineGeos.push(
      new THREE.BoxGeometry(len + 0.003, 0.006, lw)
        .rotateY(-Math.atan2(p1z - p0z, p1x - p0x))
        .translate((p0x + p1x) * 0.5, lineY, (p0z + p1z) * 0.5),
    );
  }
  const penaltyDepth = 16.5 * UNIT;
  const penaltyHalfW = 20.16 * UNIT;
  const goalAreaDepth = 5.5 * UNIT;
  const goalAreaHalfW = 9.16 * UNIT;
  const dArcHalfAng = Math.acos(5.5 / 9.15);
  for (const sx of [-1, 1]) {
    const edge = sx * PITCH_HALF_X;
    const spotX = edge - sx * 11 * UNIT;
    pitchLineGeos.push(
      box(lw, 0.006, penaltyHalfW * 2, edge - sx * penaltyDepth, lineY, 0),
      box(penaltyDepth, 0.006, lw, edge - sx * penaltyDepth * 0.5, lineY, penaltyHalfW),
      box(penaltyDepth, 0.006, lw, edge - sx * penaltyDepth * 0.5, lineY, -penaltyHalfW),
      box(lw, 0.006, goalAreaHalfW * 2, edge - sx * goalAreaDepth, lineY, 0),
      box(goalAreaDepth, 0.006, lw, edge - sx * goalAreaDepth * 0.5, lineY, goalAreaHalfW),
      box(goalAreaDepth, 0.006, lw, edge - sx * goalAreaDepth * 0.5, lineY, -goalAreaHalfW),
      box(0.024, 0.006, 0.024, spotX, lineY, 0),
    );
    // 9.15 m penalty D-arc outside each 16.5 m penalty box
    const baseAng = sx < 0 ? 0 : Math.PI;
    const arcSegs = 12;
    for (let i = 0; i < arcSegs; i++) {
      const a0 = baseAng - dArcHalfAng + (i / arcSegs) * dArcHalfAng * 2;
      const a1 = baseAng - dArcHalfAng + ((i + 1) / arcSegs) * dArcHalfAng * 2;
      const p0x = spotX + Math.cos(a0) * ccR;
      const p0z = Math.sin(a0) * ccR;
      const p1x = spotX + Math.cos(a1) * ccR;
      const p1z = Math.sin(a1) * ccR;
      const len = Math.hypot(p1x - p0x, p1z - p0z);
      pitchLineGeos.push(
        new THREE.BoxGeometry(len + 0.002, 0.006, lw)
          .rotateY(-Math.atan2(p1z - p0z, p1x - p0x))
          .translate((p0x + p1x) * 0.5, lineY, (p0z + p1z) * 0.5),
      );
    }
    // Goal frames (7.32 m wide × 2.44 m high) embedded slightly in turf
    const postH = 2.44 * UNIT;
    for (const sz of [-1, 1]) {
      pitchLineGeos.push(box(0.016, postH, 0.016, edge, lineY + postH * 0.5, sz * 3.66 * UNIT));
    }
    pitchLineGeos.push(box(0.016, 0.016, 7.32 * UNIT + 0.016, edge, lineY + postH, 0));
  }

  const trackMesh = add('c02-athletic-track-oval', trackGeos, trackRed, 'foundation', [0, -0.22, 0]);
  if (trackMesh) {
    Object.assign(trackMesh.userData, {
      laneCount: TRACK_LANES,
      laneWidthMeters: 1.22,
      outerLengthMeters: 195,
      outerWidthMeters: 126,
      trackGeometry: 'straight-plus-semicircle',
      straightLengthMeters: 84.39,
      innerRadiusMeters: 38.25,
    });
  }
  const grassMesh = add('c02-center-green-pitch', pitchGeos, pitchGrass, 'foundation', [0, -0.22, 0]);
  if (grassMesh) {
    Object.assign(grassMesh.userData, { lawnShape: 'rectangle', lengthMeters: 110, widthMeters: 72 });
  }
  const laneMarks = add('c02-track-lane-markings', trackLineGeos, fieldLines, 'foundation', [0, -0.22, 0]);
  if (laneMarks) Object.assign(laneMarks.userData, { laneBoundaryCount: TRACK_LANES + 1 });
  const pitchMarks = add('c02-pitch-markings', pitchLineGeos, fieldLines, 'foundation', [0, -0.22, 0]);
  if (pitchMarks) {
    Object.assign(pitchMarks.userData, { pitchLengthMeters: 105, pitchWidthMeters: 68, penaltyAreaCount: 2 });
  }

  // ── 3. Decoupled 6-Segment Concrete Bowl: 3 Cantilevered Tiers, Light Upper Seats & Gap Stairs ──
  const bowlSegs = 60;
  const bowlOuterRX = RX_OUT * BOWL_OUTER_SCALE_X; // 3.149
  const bowlOuterRZ = RZ_OUT * BOWL_OUTER_SCALE_Z; // 2.763
  const bowlInnerBaseRX = TRACK_RX * 0.99; // 2.317
  const bowlInnerBaseRZ = TRACK_RZ * 0.99; // 1.497

  // Low trackside concrete retaining wall sealing the seating base to the red apron
  const redBowlGeos: Batch = [];
  const lightSeatGeos: Batch = [];
  const concourseDeckGeos: Batch = [];
  const tierAisleGeos: Batch = [];
  const vomitoryGeos: Batch = [];
  const vipGeos: Batch = [];
  const rimFasciaGeos: Batch = [];

  // Tier 1 (Lower seating bowl: 12 steps, gentle rake from track apron up to lower concourse)
  redBowlGeos.push(
    buildSeatingTierBand(0, 12, bowlInnerBaseRX, bowlInnerBaseRZ, THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.42), THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.42), 0.0, 0.29, bowlSegs),
  );
  // Concrete back parapet wall behind lower tier & VIP glazing overhang recess
  concourseDeckGeos.push(
    buildAnnularRing(
      THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.42),
      THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.42),
      (a) => PLINTH_H + 0.05 + 0.29 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.50),
      THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.50),
      (a) => PLINTH_H + 0.05 + 0.30 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      bowlSegs,
    ),
  );
  // Deeply recessed dark VIP hospitality glazing ring between lower and cantilevered middle tier
  vipGeos.push(
    buildAnnularRing(
      THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.49),
      THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.49),
      (a) => PLINTH_H + 0.05 + 0.30 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.49),
      THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.49),
      (a) => PLINTH_H + 0.05 + 0.39 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      bowlSegs,
    ),
  );

  // Tier 2 (Middle seating bowl: 11 steps, cantilevered inward over the VIP ring — Arup p.11!)
  const midInRX = THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.39);
  const midInRZ = THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.39);
  const midOutRX = THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.69);
  const midOutRZ = THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.69);
  redBowlGeos.push(buildSeatingTierBand(12, 23, midInRX, midInRZ, midOutRX, midOutRZ, 0.40, 0.66, bowlSegs));
  // Cantilevered middle-tier soffit & crisp grey concrete fascia nose
  concourseDeckGeos.push(
    buildAnnularRing(
      midInRX,
      midInRZ,
      (a) => PLINTH_H + 0.05 + 0.375 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      midInRX,
      midInRZ,
      (a) => PLINTH_H + 0.05 + 0.405 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      bowlSegs,
    ),
    buildAnnularRing(
      midInRX,
      midInRZ,
      (a) => PLINTH_H + 0.05 + 0.375 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.50),
      THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.50),
      (a) => PLINTH_H + 0.05 + 0.375 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      bowlSegs,
      true,
    ),
  );

  // Tier 3 (Upper seating bowl: all 13 steps in crisp pale grey/white per interior-bowl.jpg red->white gradient!)
  const upInRX = THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.67);
  const upInRZ = THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.67);
  const upOutRX = bowlOuterRX;
  const upOutRZ = bowlOuterRZ;
  lightSeatGeos.push(buildSeatingTierBand(23, 36, upInRX, upInRZ, upOutRX, upOutRZ, 0.68, 0.99, bowlSegs));

  // Upper concourse & cantilevered edge fascia ring under Tier 3
  concourseDeckGeos.push(
    buildAnnularRing(
      upInRX,
      upInRZ,
      (a) => PLINTH_H + 0.05 + 0.65 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      upInRX,
      upInRZ,
      (a) => PLINTH_H + 0.05 + 0.685 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      bowlSegs,
    ),
    buildAnnularRing(
      midOutRX,
      midOutRZ,
      (a) => PLINTH_H + 0.05 + 0.65 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      upInRX,
      upInRZ,
      (a) => PLINTH_H + 0.05 + 0.65 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      bowlSegs,
      true,
    ),
  );
  // Additional 3 intermediate concourse decks (total = 6 documented concourse rings under tiers 2 & 3)
  const concourseFracs = [0.29, 0.40, 0.54, 0.66, 0.78, 0.90];
  for (const cf of [0.54, 0.78, 0.90]) {
    const r0x = THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, cf - 0.03);
    const r0z = THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, cf - 0.03);
    const r1x = THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, cf + 0.02);
    const r1z = THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, cf + 0.02);
    concourseDeckGeos.push(
      buildAnnularRing(
        r0x,
        r0z,
        (a) => PLINTH_H + 0.05 + cf * saddleHeight(a) * BOWL_WALL_HEIGHT,
        r1x,
        r1z,
        (a) => PLINTH_H + 0.05 + cf * saddleHeight(a) * BOWL_WALL_HEIGHT,
        bowlSegs,
      ),
    );
  }

  // Curved silver-grey bowl rim cap/fascia ring sealing the top of the concrete bowl cleanly
  // (clearly visible in structure-close.jpg sitting below the roof trusses' daylight gap!)
  const outerRimScale = 0.775 + 0.042 * Math.sin(Math.PI * 0.68);
  rimFasciaGeos.push(
    buildAnnularRing(
      upOutRX - 0.04,
      upOutRZ - 0.04,
      (a) => PLINTH_H + 0.05 + 0.99 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      RX_OUT * outerRimScale + 0.025,
      RZ_OUT * outerRimScale + 0.025,
      (a) => PLINTH_H + saddleHeight(a) * BOWL_WALL_HEIGHT,
      bowlSegs,
    ),
    buildAnnularRing(
      RX_OUT * outerRimScale + 0.025,
      RZ_OUT * outerRimScale + 0.025,
      (a) => PLINTH_H + saddleHeight(a) * BOWL_WALL_HEIGHT,
      RX_OUT * outerRimScale + 0.025,
      RZ_OUT * outerRimScale + 0.025,
      (a) => PLINTH_H + saddleHeight(a) * BOWL_WALL_HEIGHT + 0.068,
      bowlSegs,
    ),
    buildAnnularRing(
      upOutRX - 0.04,
      upOutRZ - 0.04,
      (a) => PLINTH_H + saddleHeight(a) * BOWL_WALL_HEIGHT + 0.068,
      RX_OUT * outerRimScale + 0.025,
      RZ_OUT * outerRimScale + 0.025,
      (a) => PLINTH_H + saddleHeight(a) * BOWL_WALL_HEIGHT + 0.068,
      bowlSegs,
    ),
    buildAnnularRing(
      upOutRX - 0.04,
      upOutRZ - 0.04,
      (a) => PLINTH_H + 0.05 + 0.99 * saddleHeight(a) * BOWL_WALL_HEIGHT,
      upOutRX - 0.04,
      upOutRZ - 0.04,
      (a) => PLINTH_H + saddleHeight(a) * BOWL_WALL_HEIGHT + 0.068,
      bowlSegs,
      true,
    ),
  );

  // Trackside vertical kick wall closing the bottom of Tier 1 down to the plinth apron
  redBowlGeos.push(
    buildAnnularRing(
      bowlInnerBaseRX,
      bowlInnerBaseRZ,
      () => PLINTH_H + 0.02,
      bowlInnerBaseRX,
      bowlInnerBaseRZ,
      () => PLINTH_H + 0.058,
      bowlSegs,
    ),
  );

  // 28 radial spectator aisles
  const numAisles = 28;
  for (let i = 0; i < numAisles; i++) {
    const a = (i / numAisles) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sH = saddleHeight(a) * BOWL_WALL_HEIGHT;
    const addAisle = (rx0: number, rz0: number, y0: number, rx1: number, rz1: number, y1: number) => {
      const dx = (rx1 - rx0) * ca;
      const dy = y1 - y0;
      const dz = (rz1 - rz0) * sa;
      const len = Math.hypot(dx, dy, dz);
      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const g = new THREE.BoxGeometry(0.017, len, 0.018);
      g.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3((rx0 + rx1) * 0.5 * ca, (y0 + y1) * 0.5 + 0.008, (rz0 + rz1) * 0.5 * sa),
          q,
          new THREE.Vector3(1, 1, 1),
        ),
      );
      tierAisleGeos.push(g);
    };
    addAisle(bowlInnerBaseRX, bowlInnerBaseRZ, PLINTH_H + 0.05, THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.42), THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.42), PLINTH_H + 0.05 + 0.29 * sH);
    addAisle(midInRX, midInRZ, PLINTH_H + 0.05 + 0.40 * sH, midOutRX, midOutRZ, PLINTH_H + 0.05 + 0.66 * sH);
    addAisle(upInRX, upInRZ, PLINTH_H + 0.05 + 0.68 * sH, upOutRX, upOutRZ, PLINTH_H + 0.05 + 0.99 * sH);
  }

  // 28 vomitory entry portals arranged symmetrically on 3 crisp uniform tier rings (interleaving the 6 concourse sets [5,5,5,5,4,4])
  const portalsPerLevel = [5, 5, 5, 5, 4, 4];
  const vomTierRings: ReadonlyArray<{ count: number; rx: number; rz: number; yFrac: number }> = [
    {
      count: 10,
      rx: THREE.MathUtils.lerp(bowlInnerBaseRX, THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.42), 11 / 12),
      rz: THREE.MathUtils.lerp(bowlInnerBaseRZ, THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.42), 11 / 12),
      yFrac: THREE.MathUtils.lerp(0.0, 0.29, 11 / 12),
    },
    {
      count: 10,
      rx: THREE.MathUtils.lerp(midInRX, midOutRX, 5 / 11),
      rz: THREE.MathUtils.lerp(midInRZ, midOutRZ, 5 / 11),
      yFrac: THREE.MathUtils.lerp(0.40, 0.66, 5 / 11),
    },
    {
      count: 8,
      rx: THREE.MathUtils.lerp(upInRX, upOutRX, 3 / 13),
      rz: THREE.MathUtils.lerp(upInRZ, upOutRZ, 3 / 13),
      yFrac: THREE.MathUtils.lerp(0.68, 0.99, 3 / 13),
    },
  ];
  const wrapAngleDiff = (a: number, b: number) => {
    let diff = (a - b) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  };
  for (let tierIdx = 0; tierIdx < vomTierRings.length; tierIdx++) {
    const spec = vomTierRings[tierIdx];
    const usedBays = new Set<number>();
    for (let k = 0; k < spec.count; k++) {
      const targetA = ((k + (tierIdx % 2 === 1 ? 0.5 : 0.25)) / spec.count) * Math.PI * 2;
      let bestBay = 0;
      let bestDist = Infinity;
      for (let bay = 0; bay < numAisles; bay++) {
        if (usedBays.has(bay)) continue;
        const bayA = ((bay + 0.5) / numAisles) * Math.PI * 2;
        let tooCloseToJoint = false;
        for (let j = 0; j < BOWL_SEGMENT_COUNT; j++) {
          const aJoint = BOWL_JOINT_ANGLE_OFFSET + (j / BOWL_SEGMENT_COUNT) * Math.PI * 2;
          if (Math.abs(wrapAngleDiff(bayA, aJoint)) < 0.06) {
            tooCloseToJoint = true;
            break;
          }
        }
        if (tooCloseToJoint) continue;
        const dist = Math.abs(wrapAngleDiff(bayA, targetA));
        if (dist < bestDist) {
          bestDist = dist;
          bestBay = bay;
        }
      }
      usedBays.add(bestBay);
      const aVom = ((bestBay + 0.5) / numAisles) * Math.PI * 2;
      const normAngle = Math.atan2(Math.sin(aVom) / spec.rz, Math.cos(aVom) / spec.rx);
      const sHVom = saddleHeight(aVom) * BOWL_WALL_HEIGHT;
      const vx = Math.cos(aVom) * spec.rx - Math.cos(normAngle) * 0.012;
      const vz = Math.sin(aVom) * spec.rz - Math.sin(normAngle) * 0.012;
      const vy = PLINTH_H + 0.05 + spec.yFrac * sHVom + 0.012;
      vomitoryGeos.push(
        new THREE.BoxGeometry(0.024, 0.022, 0.056).rotateY(-normAngle).translate(vx, vy, vz),
      );
    }
  }

  // Shared outer bowl wall profile (hoisted so 6 expansion joints sweep cleanly down both inner & outer faces)
  const bowlWallScale = (f: number) => 0.775 + 0.042 * Math.sin(f * Math.PI * 0.68);
  const outerJointSegs: ReadonlyArray<readonly [number, number, number, number]> = [
    [0.0, 0.004, 0.11, 0.004],
    [0.11, 0.004, BASE_BAND_TOP, 0.004],
    [BASE_BAND_TOP, 0.004, LOWER_BELT[0], 0.004],
    [LOWER_BELT[0], 0.004, LOWER_BELT[0], 0.026],
    [LOWER_BELT[0], 0.026, LOWER_BELT[1], 0.026],
    [LOWER_BELT[1], 0.026, LOWER_BELT[1], 0.004],
    [LOWER_BELT[1], 0.004, UPPER_BELT[0], 0.004],
    [UPPER_BELT[0], 0.004, UPPER_BELT[0], 0.026],
    [UPPER_BELT[0], 0.026, UPPER_BELT[1], 0.026],
    [UPPER_BELT[1], 0.026, UPPER_BELT[1], 0.004],
    [UPPER_BELT[1], 0.004, 0.86, 0.004],
    [0.86, 0.004, 1.0, 0.004],
  ];

  // 6 structurally independent bowl segments: 200 mm expansion joints sweeping continuously over inner 3 tiers & outer wall
  const bowlJointGeos: Batch = [];
  for (let j = 0; j < BOWL_SEGMENT_COUNT; j++) {
    const a = BOWL_JOINT_ANGLE_OFFSET + (j / BOWL_SEGMENT_COUNT) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sH = saddleHeight(a) * BOWL_WALL_HEIGHT;
    const pos: number[] = [];
    const idx: number[] = [];
    let vi = 0;
    const tx = -sa * bowlOuterRX;
    const tz = ca * bowlOuterRZ;
    const tl = Math.hypot(tx, tz);
    const ux = tx / tl;
    const uz = tz / tl;
    // Ride slightly proud (-0.009 radial inward, +0.009 up) of the smooth step-nose envelope (zero z-fight!)
    const stripPt = (rx: number, rz: number, y: number) => {
      const cx = ca * rx - ca * 0.009;
      const cz = sa * rz - sa * 0.009;
      const y2 = y + 0.009;
      pos.push(cx - ux * BOWL_JOINT_HALF_WIDTH, y2, cz - uz * BOWL_JOINT_HALF_WIDTH);
      pos.push(cx + ux * BOWL_JOINT_HALF_WIDTH, y2, cz + uz * BOWL_JOINT_HALF_WIDTH);
    };
    const segments: Array<[number, number, number, number, number, number]> = [
      [bowlInnerBaseRX, bowlInnerBaseRZ, 0.0, THREE.MathUtils.lerp(bowlInnerBaseRX, bowlOuterRX, 0.42), THREE.MathUtils.lerp(bowlInnerBaseRZ, bowlOuterRZ, 0.42), 0.29],
      [midInRX, midInRZ, 0.40, midOutRX, midOutRZ, 0.66],
      [upInRX, upInRZ, 0.68, upOutRX, upOutRZ, 0.99],
    ];
    for (const [r0x, r0z, y0f, r1x, r1z, y1f] of segments) {
      const steps = 6;
      for (let st = 0; st < steps; st++) {
        const f0 = st / steps;
        const f1 = (st + 1) / steps;
        const fm = (f0 + f1) * 0.5;
        const rx0 = THREE.MathUtils.lerp(r0x, r1x, f0);
        const rz0 = THREE.MathUtils.lerp(r0z, r1z, f0);
        const rxm = THREE.MathUtils.lerp(r0x, r1x, fm);
        const rzm = THREE.MathUtils.lerp(r0z, r1z, fm);
        const rx1 = THREE.MathUtils.lerp(r0x, r1x, f1);
        const rz1 = THREE.MathUtils.lerp(r0z, r1z, f1);
        const y0 = PLINTH_H + 0.05 + THREE.MathUtils.lerp(y0f, y1f, f0) * sH;
        const ym = PLINTH_H + 0.05 + THREE.MathUtils.lerp(y0f, y1f, fm) * sH;
        const y1 = PLINTH_H + 0.05 + THREE.MathUtils.lerp(y0f, y1f, f1) * sH;
        stripPt(rx0, rz0, y0);
        stripPt(rxm, rzm, ym);
        stripPt(rx1, rz1, y1);
        idx.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
        idx.push(vi + 2, vi + 4, vi + 3, vi + 3, vi + 4, vi + 5);
        vi += 6;
      }
    }
    // Outer vertical 200 mm dark expansion joint sweeping base wall, 3 red bands & 2 projecting concourse belts
    const txOut = -sa * RX_OUT;
    const tzOut = ca * RZ_OUT;
    const tlOut = Math.hypot(txOut, tzOut);
    const uxOut = txOut / tlOut;
    const uzOut = tzOut / tlOut;
    const pushOuterPair = (f: number, rOff: number) => {
      const rScale = bowlWallScale(f) + rOff;
      const cx = ca * RX_OUT * rScale;
      const cz = sa * RZ_OUT * rScale;
      const y = PLINTH_H + f * sH;
      pos.push(cx - uxOut * BOWL_JOINT_HALF_WIDTH, y, cz - uzOut * BOWL_JOINT_HALF_WIDTH);
      pos.push(cx + uxOut * BOWL_JOINT_HALF_WIDTH, y, cz + uzOut * BOWL_JOINT_HALF_WIDTH);
    };
    for (const [f0, r0, f1, r1] of outerJointSegs) {
      pushOuterPair(f0, r0);
      pushOuterPair(f1, r1);
      idx.push(vi, vi + 1, vi + 3, vi, vi + 3, vi + 2);
      vi += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    bowlJointGeos.push(g);
  }

  const innerBowlMesh = add('c03-crimson-inner-seating-bowl', redBowlGeos, crimsonBowl, 'structure', [0, 0.08, 0], 'accent');
  if (innerBowlMesh) {
    Object.assign(innerBowlMesh.userData, {
      structuralSegmentCount: BOWL_SEGMENT_COUNT,
      expansionJointWidthMeters: 0.2,
      jointMesh: 'c03-bowl-segment-joints',
      seatingTierCount: 3,
      middleTierCantilevered: true,
    });
  }
  add('c03-upper-bowl-light-seats', lightSeatGeos, upperLightSeats, 'structure', [0, 0.08, 0]);
  const tiersMesh = add('c03-terraced-spectator-tiers', tierAisleGeos, concreteTier, 'structure', [0, 0.08, 0]);
  if (tiersMesh) Object.assign(tiersMesh.userData, { tierCount: 36, aisleCount: numAisles });
  const concourseMesh = add('c03-concourse-decks', concourseDeckGeos, concourseConcrete, 'structure', [0, 0.08, 0]);
  if (concourseMesh) Object.assign(concourseMesh.userData, { concourseLevelCount: concourseFracs.length });
  const vomitoryMesh = add('c03-vomitory-entry-portals', vomitoryGeos, vomitoryDark, 'structure', [0, 0.08, 0], 'dark');
  if (vomitoryMesh) {
    Object.assign(vomitoryMesh.userData, {
      portalCount: vomitoryGeos.length,
      levelCount: concourseFracs.length,
      portalsPerLevel,
    });
  }
  const bowlJoints = add('c03-bowl-segment-joints', bowlJointGeos, vomitoryDark, 'structure', [0, 0.08, 0], 'dark');
  if (bowlJoints) {
    Object.assign(bowlJoints.userData, {
      structuralSegmentCount: BOWL_SEGMENT_COUNT,
      expansionJointCount: BOWL_SEGMENT_COUNT,
      expansionJointWidthMeters: 0.2,
      jointLineWidthUnits: BOWL_JOINT_HALF_WIDTH * 2,
    });
  }
  add('c03-vip-glazing-band', vipGeos, vipGlazing, 'structure', [0, 0.08, 0], 'glazing');
  add('c03-bowl-rim-fascia', rimFasciaGeos, oculusFasciaMat, 'structure', [0, 0.08, 0]);

  // ── 3b. Outer Banded Crimson Bowl Wall, Pierced Ground Portals & 12 Pairs Exposed Stairs ──
  const outerWallBand = (
    f0: number,
    f1: number,
    radialOffset = 0,
    rows = 3,
    a0 = 0,
    a1 = Math.PI * 2,
    segments = bowlSegs,
  ) => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let iv = 0; iv <= rows; iv++) {
      const f = THREE.MathUtils.lerp(f0, f1, iv / rows);
      const rScale = bowlWallScale(f) + radialOffset;
      for (let iu = 0; iu <= segments; iu++) {
        const a = THREE.MathUtils.lerp(a0, a1, iu / segments);
        pos.push(
          Math.cos(a) * RX_OUT * rScale,
          PLINTH_H + f * saddleHeight(a) * BOWL_WALL_HEIGHT,
          Math.sin(a) * RZ_OUT * rScale,
        );
      }
    }
    const stride = segments + 1;
    for (let iv = 0; iv < rows; iv++) {
      for (let iu = 0; iu < segments; iu++) {
        const i0 = iv * stride + iu;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        idx.push(i0, i2, i1, i1, i2, i3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  const outerBeltLedge = (f: number, radialOffset: number, upward: boolean) => {
    const pos: number[] = [];
    const idx: number[] = [];
    const rScale = bowlWallScale(f);
    for (let iu = 0; iu <= bowlSegs; iu++) {
      const a = (iu / bowlSegs) * Math.PI * 2;
      const y = PLINTH_H + f * saddleHeight(a) * BOWL_WALL_HEIGHT;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(
        ca * RX_OUT * rScale, y, sa * RZ_OUT * rScale,
        ca * RX_OUT * (rScale + radialOffset), y, sa * RZ_OUT * (rScale + radialOffset),
      );
    }
    for (let iu = 0; iu < bowlSegs; iu++) {
      const inner = iu * 2;
      const outer = inner + 1;
      const innerNext = inner + 2;
      const outerNext = inner + 3;
      if (upward) idx.push(inner, innerNext, outerNext, inner, outerNext, outer);
      else idx.push(inner, outer, outerNext, inner, outerNext, innerNext);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // Pierced base wall with 24 real open portals centered in the 24 bays between primary columns
  const entranceCount = 24;
  const portalHalfAngle = 0.105 / (((RX_OUT + RZ_OUT) / 2) * bowlWallScale(0.1));
  const portalTopFrac = 0.72;
  const baseWallGeos: Batch = [];
  const entranceGeos: Batch = [];
  for (let e = 0; e < entranceCount; e++) {
    const doorCenter = ((e + 0.5) / entranceCount) * Math.PI * 2;
    const nextCenter = ((e + 1.5) / entranceCount) * Math.PI * 2;
    baseWallGeos.push(
      outerWallBand(0, BASE_BAND_TOP, 0, 3, doorCenter + portalHalfAngle, nextCenter - portalHalfAngle, 4),
      outerWallBand(BASE_BAND_TOP * portalTopFrac, BASE_BAND_TOP, 0, 1, doorCenter - portalHalfAngle, doorCenter + portalHalfAngle, 2),
    );
    // Deep recessed portal box (dark vestibule) + recessed concrete jambs & lintel soffit
    const sH = saddleHeight(doorCenter) * BOWL_WALL_HEIGHT;
    const portalH = BASE_BAND_TOP * sH * portalTopFrac;
    const rOuter = bowlWallScale(0.08);
    const rScale = rOuter - 0.038;
    const px = Math.cos(doorCenter) * RX_OUT * rScale;
    const pz = Math.sin(doorCenter) * RZ_OUT * rScale;
    entranceGeos.push(
      new THREE.BoxGeometry(0.11, portalH, 0.25)
        .rotateY(-doorCenter)
        .translate(px, PLINTH_H + portalH * 0.5, pz),
    );
    const rJamb = rOuter - 0.008;
    for (const sgn of [-1, 1]) {
      const ja = doorCenter + sgn * (portalHalfAngle + 0.004);
      baseWallGeos.push(
        new THREE.BoxGeometry(0.055, portalH, 0.022)
          .rotateY(-doorCenter)
          .translate(Math.cos(ja) * RX_OUT * rJamb, PLINTH_H + portalH * 0.5, Math.sin(ja) * RZ_OUT * rJamb),
      );
    }
    baseWallGeos.push(
      new THREE.BoxGeometry(0.055, 0.020, 0.22)
        .rotateY(-doorCenter)
        .translate(Math.cos(doorCenter) * RX_OUT * rJamb, PLINTH_H + portalH - 0.008, Math.sin(doorCenter) * RZ_OUT * rJamb),
    );
  }
  const baseWall = add('c03-outer-bowl-base-wall', baseWallGeos, concreteTier, 'structure', [0, 0.08, 0]);
  if (baseWall) {
    Object.assign(baseWall.userData, {
      bandKind: 'base',
      bottomY: PLINTH_H,
      entranceOpeningCount: entranceCount,
    });
  }

  // Seal top of outer red wall directly to bowl rim fascia
  const redBandNames = ['c03-outer-red-band-low', 'c03-outer-red-band-mid', 'c03-outer-red-band-top'];
  for (const [i, [f0, f1]] of RED_BAND_BOUNDS.entries()) {
    const mesh = add(redBandNames[i], [outerWallBand(f0, f1, 0, 3)], outerCrimsonBowl, 'structure', [0, 0.08, 0], 'accent');
    if (mesh) Object.assign(mesh.userData, { bandKind: 'red', bandIndex: i + 1, bandCount: RED_BAND_BOUNDS.length });
  }
  const beltDefs = [
    ['c03-outer-concourse-belt-lower', LOWER_BELT[0], LOWER_BELT[1]],
    ['c03-outer-concourse-belt-upper', UPPER_BELT[0], UPPER_BELT[1]],
  ] as const;
  for (const [i, [name, f0, f1]] of beltDefs.entries()) {
    const mesh = add(
      name,
      [
        outerWallBand(f0, f1, 0.022, 2),
        outerWallBand(f0, f1, 0, 2),
        outerBeltLedge(f1, 0.022, true),
        outerBeltLedge(f0, 0.022, false),
      ],
      concourseConcrete,
      'structure',
      [0, 0.08, 0],
    );
    if (mesh) Object.assign(mesh.userData, { bandKind: 'concourse', beltIndex: i + 1 });
  }
  const entranceMesh = add('c03-base-entrance-portals', entranceGeos, vomitoryDark, 'structure', [0, 0.08, 0], 'dark');
  if (entranceMesh) Object.assign(entranceMesh.userData, { entranceCount, recessedBehindBaseWall: true });

  // 12 pairs of exposed crisscrossing exterior concourse staircases centered strictly on solid wall piers!
  // Ground entrance portals sit at (e+0.5)/24 * 2π; piers sit at k/24 * 2π -> zero overlap with any portal.
  const stairGeos: Batch = [];
  const stairRailGeos: Batch = [];
  const addStairFlight = (a0: number, f0: number, rOff0: number, a1: number, f1: number, rOff1: number) => {
    const r0 = bowlWallScale(f0) + rOff0;
    const r1 = bowlWallScale(f1) + rOff1;
    const p0 = new THREE.Vector3(
      Math.cos(a0) * RX_OUT * r0,
      PLINTH_H + f0 * saddleHeight(a0) * BOWL_WALL_HEIGHT,
      Math.sin(a0) * RZ_OUT * r0,
    );
    const p1 = new THREE.Vector3(
      Math.cos(a1) * RX_OUT * r1,
      PLINTH_H + f1 * saddleHeight(a1) * BOWL_WALL_HEIGHT,
      Math.sin(a1) * RZ_OUT * r1,
    );
    const d = new THREE.Vector3().subVectors(p1, p0);
    const len = d.length();
    if (len < 0.05) return;
    const dir = d.clone().divideScalar(len);
    const midAngle = (a0 + a1) * 0.5;
    const out = new THREE.Vector3(Math.cos(midAngle), 0, Math.sin(midAngle)).normalize();
    const normal = new THREE.Vector3().crossVectors(dir, out).normalize();
    if (normal.y < 0) normal.negate();
    const side = new THREE.Vector3().crossVectors(normal, dir).normalize();
    const basis = new THREE.Matrix4().makeBasis(side, dir, normal);

    // Trim slightly shorter than endpoint distance so flights terminate cleanly inside landing pads
    const trimmedLen = Math.max(0.05, len - 0.01);
    const slab = new THREE.BoxGeometry(0.068, trimmedLen, 0.036);
    slab.applyMatrix4(basis.clone().setPosition(new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5)));
    stairGeos.push(slab);

    // Opaque deep-crimson balustrade flush on outer edge of trimmed stair flight
    const railPos = new THREE.Vector3()
      .addVectors(p0, p1)
      .multiplyScalar(0.5)
      .addScaledVector(out, 0.042)
      .addScaledVector(new THREE.Vector3(0, 1, 0), 0.036);
    const rail = new THREE.BoxGeometry(0.010, trimmedLen, 0.040);
    rail.applyMatrix4(basis.clone().setPosition(railPos));
    stairRailGeos.push(rail);
  };
  for (let pair = 0; pair < 12; pair++) {
    // Center strictly on solid concrete wall piers between ground entrance portals ((e+0.5)/24 * 2π)
    const aCenter = ((2 * pair + 1) / 24) * Math.PI * 2;
    const span = 0.14;
    // Lower flight pair (plinth landing → lower concourse belt landing)
    addStairFlight(aCenter - span * 0.48, 0.0, 0.014, aCenter + span * 0.48, LOWER_BELT[0] + 0.004, 0.014);
    addStairFlight(aCenter + span * 0.48, 0.0, 0.030, aCenter - span * 0.48, LOWER_BELT[0] + 0.004, 0.030);
    // Upper flight pair (lower belt landing → upper belt landing)
    addStairFlight(aCenter - span * 0.48, LOWER_BELT[1] - 0.004, 0.014, aCenter + span * 0.48, UPPER_BELT[0] + 0.004, 0.014);
    addStairFlight(aCenter + span * 0.48, LOWER_BELT[1] - 0.004, 0.030, aCenter - span * 0.48, UPPER_BELT[0] + 0.004, 0.030);
    // Generous flush landing pads, recessed piers solely underneath landings & matching horizontal balustrade returns
    for (const sgn of [-1, 1]) {
      const al = aCenter + sgn * span * 0.48;
      const ca = Math.cos(al);
      const sa = Math.sin(al);
      const sHal = saddleHeight(al) * BOWL_WALL_HEIGHT;
      const rPadBase = bowlWallScale(0.0) + 0.020;
      const rPadLow = bowlWallScale(LOWER_BELT[0]) + 0.020;
      const rPadUp = bowlWallScale(UPPER_BELT[0]) + 0.020;
      const rRailLow = bowlWallScale(LOWER_BELT[0]) + 0.042;
      const rRailUp = bowlWallScale(UPPER_BELT[0]) + 0.042;
      const hLow = Math.max(0.02, LOWER_BELT[0] * sHal - 0.013);
      const hUp = Math.max(0.02, (UPPER_BELT[0] - LOWER_BELT[1]) * sHal - 0.013);
      stairGeos.push(
        // Plinth landing pad anchoring lower flight feet
        new THREE.BoxGeometry(0.16, 0.026, 0.14)
          .rotateY(-al)
          .translate(ca * RX_OUT * rPadBase, PLINTH_H + 0.014, sa * RZ_OUT * rPadBase),
        // Lower concourse landing pad
        new THREE.BoxGeometry(0.16, 0.026, 0.14)
          .rotateY(-al)
          .translate(ca * RX_OUT * rPadLow, PLINTH_H + LOWER_BELT[0] * sHal, sa * RZ_OUT * rPadLow),
        // Upper concourse landing pad
        new THREE.BoxGeometry(0.16, 0.026, 0.14)
          .rotateY(-al)
          .translate(ca * RX_OUT * rPadUp, PLINTH_H + UPPER_BELT[0] * sHal, sa * RZ_OUT * rPadUp),
        // Pier under lower landing (stops cleanly at landing underside)
        new THREE.BoxGeometry(0.048, hLow, 0.052)
          .rotateY(-al)
          .translate(ca * RX_OUT * rPadLow, PLINTH_H + hLow * 0.5, sa * RZ_OUT * rPadLow),
        // Pier between lower belt top & upper landing underside
        new THREE.BoxGeometry(0.048, hUp, 0.052)
          .rotateY(-al)
          .translate(ca * RX_OUT * rPadUp, PLINTH_H + LOWER_BELT[1] * sHal + hUp * 0.5, sa * RZ_OUT * rPadUp),
      );
      // Horizontal deep-crimson landing balustrade return panels capping angled rails cleanly
      stairRailGeos.push(
        new THREE.BoxGeometry(0.010, 0.040, 0.14)
          .rotateY(-al)
          .translate(ca * RX_OUT * rRailLow, PLINTH_H + LOWER_BELT[0] * sHal + 0.032, sa * RZ_OUT * rRailLow),
        new THREE.BoxGeometry(0.010, 0.040, 0.14)
          .rotateY(-al)
          .translate(ca * RX_OUT * rRailUp, PLINTH_H + UPPER_BELT[0] * sHal + 0.032, sa * RZ_OUT * rRailUp),
      );
    }
  }
  add('c03-exterior-concourse-stairs', stairGeos, concourseConcrete, 'structure', [0, 0.08, 0]);
  add('c03-exterior-stair-balustrades', stairRailGeos, stairBalustradeRed, 'structure', [0, 0.08, 0], 'accent');

  // ── 4. 24 Tangential Primary Portal Trusses, 24 Three-Limb Columns & Secondary Flush Lattice ──
  const primaryTrusses: Batch = [];
  const primaryInnerWebs: Batch = [];
  const columnShoeGeos: Batch = [];
  const columnDiamondGeos: Batch = [];
  const pileCapGeos: Batch = [];
  const nodeGeos: Batch = [];

  // Record shell lattice nodes by truss so secondary twigs weld strictly node-to-node (zero floating).
  const allTrussNodes: Array<Array<{ theta: number; s: number; pos: Point; n: THREE.Vector3 }>> = [];
  const outerNodeList: Array<{ theta: number; s: number; pos: Point; n: THREE.Vector3; inner: Point }> = [];

  for (let p = 0; p < NUM_PRIMARY; p++) {
    const nodes = buildPrimaryTrussPath(p);
    allTrussNodes.push(nodes);

    // Column base shoe, inner vertical diamond steel column limb (full height up to concourse/upper zone!), and flush pile cap
    const baseNode = nodes[0];
    const baseTheta = baseNode.theta;
    const basePos = baseNode.pos;
    // Sink pile cap flush into the granite plaza (top only +0.008 u above PLINTH_H — no chunky white pedestal blocks!)
    pileCapGeos.push(
      new THREE.BoxGeometry(0.16, 0.06, 0.16).rotateY(-baseTheta).translate(basePos[0], PLINTH_H - 0.022, basePos[2]),
    );
    columnShoeGeos.push(
      new THREE.BoxGeometry(0.078, 0.056, 0.078).rotateY(-baseTheta).translate(basePos[0], PLINTH_H + 0.026, basePos[2]),
    );
    // 3rd limb of the Arup Journal p.20 three-limb column truss: an inner vertical diamond column
    // rising from the steel shoe upward inside the seismic zone to brace the primary upper truss chord!
    const colDirIn = new THREE.Vector3(-Math.cos(baseTheta), 0, -Math.sin(baseTheta)).normalize();
    const diamondH = saddleHeight(baseTheta) * 0.72;
    const diamondPos: Vec3 = [
      basePos[0] + colDirIn.x * 0.14,
      PLINTH_H + 0.05 + diamondH * 0.5,
      basePos[2] + colDirIn.z * 0.14,
    ];
    columnDiamondGeos.push(
      new THREE.BoxGeometry(0.042, diamondH, 0.042)
        .rotateY(-baseTheta + Math.PI / 4)
        .translate(...diamondPos),
    );
    // Tie strut locking the top of the vertical diamond limb firmly into the outer façade nodes
    const tieA = nodes[4];
    const tieTop: Point = [
      basePos[0] + colDirIn.x * 0.14,
      PLINTH_H + 0.05 + diamondH - 0.02,
      basePos[2] + colDirIn.z * 0.14,
    ];
    columnDiamondGeos.push(
      shellBeam(tieTop, tieA.pos, baseNode.n, tieA.n, 0.030, 0.030, 0, 0.01),
      shellBeam(
        [basePos[0] + colDirIn.x * 0.14, PLINTH_H + 0.04, basePos[2] + colDirIn.z * 0.14],
        [basePos[0], PLINTH_H + 0.04, basePos[2]],
        baseNode.n,
        baseNode.n,
        0.042,
        0.042,
        0,
        0.01,
      ),
    );

    // Primary 12 m deep open-web portal truss segments: flush 1.2 m outer chord (bright silver) + shaded inner chord & webs
    for (let k = 0; k < nodes.length - 1; k++) {
      const a = nodes[k];
      const b = nodes[k + 1];
      const endDistA = Math.min(k, nodes.length - 1 - k);
      const endDistB = Math.min(k + 1, nodes.length - 1 - (k + 1));
      const innerA = primaryInnerPoint(a, endDistA);
      const innerB = primaryInnerPoint(b, endDistB);

      // Flush wide exterior box chord (~1.2 m × 1.1 m = 0.034 × 0.036 u, proud of ETFE!)
      primaryTrusses.push(shellBeam(a.pos, b.pos, a.n, b.n, 0.034, 0.036, 0.015, 0.004));
      // Shaded inner chord (12 m recessed) & diagonal web struts for crisp 3D depth
      primaryInnerWebs.push(shellBeam(innerA, innerB, a.n, b.n, 0.024, 0.026, 0, 0.005));
      if (k % 2 === 0) {
        primaryInnerWebs.push(shellBeam(a.pos, innerB, a.n, b.n, 0.018, 0.020, 0, 0.004));
      } else {
        primaryInnerWebs.push(shellBeam(innerA, b.pos, a.n, b.n, 0.018, 0.020, 0, 0.004));
      }
      if (k === 1 || k === nodes.length - 2) {
        outerNodeList.push({ ...a, inner: innerA });
      }
    }

    // Flat flush welded gusset plates hugging the shell tangent (zero protruding square ears)
    for (const ni of [0, LEG_SEGMENTS, Math.floor(nodes.length / 2), nodes.length - 1 - LEG_SEGMENTS]) {
      const nd = nodes[ni];
      const nxt = nodes[Math.min(ni + 1, nodes.length - 1)];
      const prv = nodes[Math.max(ni - 1, 0)];
      const tang = new THREE.Vector3(nxt.pos[0] - prv.pos[0], nxt.pos[1] - prv.pos[1], nxt.pos[2] - prv.pos[2]);
      if (tang.lengthSq() < 1e-6) continue;
      tang.normalize().multiplyScalar(0.026);
      nodeGeos.push(
        shellBeam(
          [nd.pos[0] - tang.x, nd.pos[1] - tang.y, nd.pos[2] - tang.z],
          [nd.pos[0] + tang.x, nd.pos[1] + tang.y, nd.pos[2] + tang.z],
          nd.n,
          nd.n,
          0.048,
          0.030,
          0.013,
          0.002,
        ),
      );
    }
  }

  // Secondary woven "twig" steel lattice: continuous mitered flush ribbons bridging strictly between
  // primary truss nodes (zero polygonal kinks, zero protruding square box ends, zero floating sticks).
  const secondaryLattice: Batch = [];
  const twigRng = seededRand(20080808);
  const sampleSurfaceRibbon = (
    a: { theta: number; s: number },
    b: { theta: number; s: number },
    steps: number,
  ) => {
    let dTheta = b.theta - a.theta;
    while (dTheta > Math.PI) dTheta -= Math.PI * 2;
    while (dTheta < -Math.PI) dTheta += Math.PI * 2;
    if (Math.abs(dTheta) > 1.2 && Math.max(a.s, b.s) > 0.65) return null;
    const pts: Array<{ pos: Point; n: THREE.Vector3 }> = [];
    for (let st = 0; st <= steps; st++) {
      const u = st / steps;
      const th = a.theta + dTheta * u;
      const sv = THREE.MathUtils.lerp(a.s, b.s, u);
      pts.push({ pos: nestPoint(th, sv), n: shellNormal(th, sv) });
    }
    return pts;
  };

  // Layer A: Continuous diagonal secondary ribbons linking truss p node k -> truss (p + offset) node k2
  for (let p = 0; p < NUM_PRIMARY; p++) {
    const nA = allTrussNodes[p];
    const nB = allTrussNodes[(p + 1) % NUM_PRIMARY];
    const nC = allTrussNodes[(p + 2) % NUM_PRIMARY];
    const nD = allTrussNodes[(p + 3) % NUM_PRIMARY];
    const links: Array<[number, typeof nB, number, number]> = [
      [1, nB, 4, 0.028],
      [2, nC, 6, 0.028],
      [4, nD, 1, 0.028],
      [5, nB, 8, 0.027],
      [7, nC, 3, 0.027],
      [8, nB, 11, 0.026],
      [10, nD, 6, 0.026],
      [11, nC, 14, 0.025],
      [13, nB, 16, 0.025],
      [18, nB, 21, 0.027],
      [20, nC, 24, 0.028],
      [22, nD, 19, 0.028],
      [24, nB, 21, 0.028],
    ];
    for (const [ia, targetTruss, ib, width] of links) {
      if (ia >= nA.length || ib >= targetTruss.length) continue;
      if (twigRng() < 0.14) continue;
      const pts = sampleSurfaceRibbon(nA[ia], targetTruss[ib], 6);
      if (pts) secondaryLattice.push(shellRibbon(pts, width, 0.030, 0.014, false));
    }
  }

  // Layer B: Upper façade diagonal secondary ribbons anchored cleanly between primary truss façade nodes
  // (keeps ground plaza open so the 24 grand primary three-limb column bays read with rhythmic clarity!)
  for (let m = 0; m < NUM_PRIMARY; m++) {
    const startNode = allTrussNodes[m][m % 2 === 0 ? 1 : 2];
    const targetCW = allTrussNodes[(m + 2) % NUM_PRIMARY][LEG_SEGMENTS];
    const targetCCW = allTrussNodes[(m + NUM_PRIMARY - 1) % NUM_PRIMARY][LEG_SEGMENTS + 1];
    for (const [b, w] of [[targetCW, 0.027], [targetCCW, 0.025]] as const) {
      const pts = sampleSurfaceRibbon(startNode, b, 7);
      if (pts) secondaryLattice.push(shellRibbon(pts, w, 0.028, 0.014, false));
    }
  }

  // Layer C: Smooth saddle-aligned closed shoulder ribbon framing the rounded roof lip (zero kinks or loose ends)
  const wavePts: Array<{ pos: Point; n: THREE.Vector3 }> = [];
  const waveSegs = 84;
  for (let i = 0; i < waveSegs; i++) {
    const a = (i / waveSegs) * Math.PI * 2;
    const sv = 0.54 + 0.025 * Math.cos(2 * a);
    wavePts.push({ pos: nestPoint(a, sv), n: shellNormal(a, sv) });
  }
  secondaryLattice.push(shellRibbon(wavePts, 0.026, 0.026, 0.012, true));

  // ── 5. Oculus Compression Ring, 10 m Deep Inner Ring Truss & Suspended Catwalk/Floodlights ──
  const ringChords: Batch = [];
  const oculusDepthGeos: Batch = [];
  const catwalkGeos: Batch = [];
  const floodlightGeos: Batch = [];
  const ringSegs = 64;
  const smoothRingSegs = 96;

  // Smooth continuous 96-segment closed elliptical compression chord & concealed shoulder tie-ring
  const oculusTopPts: Array<{ pos: Point; n: THREE.Vector3 }> = [];
  const shoulderTiePts: Array<{ pos: Point; n: THREE.Vector3 }> = [];
  for (let i = 0; i < smoothRingSegs; i++) {
    const a = (i / smoothRingSegs) * Math.PI * 2;
    oculusTopPts.push({ pos: nestPoint(a, 1.0), n: shellNormal(a, 1.0) });
    shoulderTiePts.push({ pos: nestPoint(a, SHOULDER_S, 0.96), n: shellNormal(a, SHOULDER_S) });
  }
  ringChords.push(
    shellRibbon(oculusTopPts, 0.056, 0.062, 0.016, true),
    shellRibbon(shoulderTiePts, 0.032, 0.034, -0.05, true),
  );

  for (let i = 0; i < ringSegs; i++) {
    const a0 = (i / ringSegs) * Math.PI * 2;
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
    const top0 = nestPoint(a0, 1.0);
    const top1 = nestPoint(a1, 1.0);
    const n0 = shellNormal(a0, 1.0);
    const n1 = shellNormal(a1, 1.0);

    // Documented 10 m deep steel ring truss: recessed outer fascia (0.996, below crown)
    // + proud 3D structural truss grid on the inward face (0.986/0.988) matching interior-bowl.jpg
    const inTop0: Point = [top0[0] * 0.986, top0[1] - 0.024, top0[2] * 0.986];
    const inTop1: Point = [top1[0] * 0.986, top1[1] - 0.024, top1[2] * 0.986];
    const bot0: Point = [top0[0] * 0.988, top0[1] - OCULUS_RING_DEPTH, top0[2] * 0.988];
    const bot1: Point = [top1[0] * 0.988, top1[1] - OCULUS_RING_DEPTH, top1[2] * 0.988];
    oculusDepthGeos.push(
      shellBeam(inTop0, inTop1, n0, n1, 0.030, 0.030, 0, 0.005),
      shellBeam(bot0, bot1, n0, n1, 0.046, 0.046, 0, 0.006),
      shellBeam(inTop0, bot0, n0, n1, 0.022, 0.028, 0, 0.004),
      i % 2 === 0
        ? shellBeam(inTop0, bot1, n0, n1, 0.020, 0.026, 0, 0.003)
        : shellBeam(bot0, inTop1, n0, n1, 0.020, 0.026, 0, 0.003),
    );
    // Horizontal recessed lighting pocket coffer frame every 4th bay
    if (i % 4 === 0) {
      const pTop0: Point = [THREE.MathUtils.lerp(inTop0[0], bot0[0], 0.62), THREE.MathUtils.lerp(inTop0[1], bot0[1], 0.62), THREE.MathUtils.lerp(inTop0[2], bot0[2], 0.62)];
      const pTop1: Point = [THREE.MathUtils.lerp(inTop1[0], bot1[0], 0.62), THREE.MathUtils.lerp(inTop1[1], bot1[1], 0.62), THREE.MathUtils.lerp(inTop1[2], bot1[2], 0.62)];
      oculusDepthGeos.push(shellBeam(pTop0, pTop1, n0, n1, 0.024, 0.026, 0, 0.003));
    }
    // Recessed light-grey backing fascia set slightly behind the proud 3D steel web (starts below top chord)
    const fPos = new Float32Array([
      top0[0] * 0.996, top0[1] - 0.022, top0[2] * 0.996,
      top1[0] * 0.996, top1[1] - 0.022, top1[2] * 0.996,
      top1[0] * 0.996, top1[1] - OCULUS_RING_DEPTH, top1[2] * 0.996,
      top0[0] * 0.996, top0[1] - OCULUS_RING_DEPTH, top0[2] * 0.996,
    ]);
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    fGeo.setIndex([0, 2, 1, 0, 3, 2]);
    fGeo.computeVertexNormals();
    oculusDepthGeos.push(fGeo);

    // Suspended maintenance catwalk ring & grouped stadium floodlight banks beneath oculus bottom chord
    const cw0: Point = [bot0[0] * 0.980, bot0[1] - 0.055, bot0[2] * 0.980];
    const cw1: Point = [bot1[0] * 0.980, bot1[1] - 0.055, bot1[2] * 0.980];
    catwalkGeos.push(shellBeam(cw0, cw1, n0, n1, 0.036, 0.020, 0, 0.005));
    if (i % 2 === 0) {
      catwalkGeos.push(shellBeam(bot0, cw0, n0, n0, 0.010, 0.010, 0, 0.003));
      floodlightGeos.push(
        new THREE.BoxGeometry(0.032, 0.026, 0.072)
          .rotateY(-a0)
          .rotateZ(0.45)
          .translate(cw0[0], cw0[1] - 0.02, cw0[2]),
      );
    }
  }

  // ── 6. Double-Layer Roof Membranes: 884 ETFE Panels + PTFE Acoustic Ceiling w/ Hanger Ribs ──
  const etfePanels = buildEtfePanels();
  const etfePos: number[] = [];
  const etfeIdx: number[] = [];
  const etfeIds: number[] = [];
  const etfeSides: number[] = [];
  const etfeU: number[] = [];
  const etfeS: number[] = [];
  let vertexBase = 0;

  // Offset ETFE slightly inward (-0.020 u along normal) so proud 1.2 m box girders stand cleanly above skin.
  const etfeOffsetPoint = (u: number, v: number): Point => {
    const p = nestPoint(u, v);
    const n = shellNormal(u, v);
    return [p[0] - n.x * 0.020, p[1] - n.y * 0.020, p[2] - n.z * 0.020];
  };
  // Offset ETFE seams +0.006 u outward relative to ETFE (-0.014 u) to eliminate coplanar z-fighting.
  const seamPoint = (u: number, v: number): Point => {
    const p = nestPoint(u, v);
    const n = shellNormal(u, v);
    return [p[0] - n.x * 0.014, p[1] - n.y * 0.014, p[2] - n.z * 0.014];
  };

  for (const [panelIndex, poly] of etfePanels.panels.entries()) {
    for (const [u, v] of poly) {
      const p = etfeOffsetPoint(u, v);
      etfePos.push(...p);
      etfeIds.push(panelIndex);
      etfeSides.push(poly.length);
      etfeU.push(u);
      etfeS.push(v);
    }
    for (let t = 1; t < poly.length - 1; t++) {
      etfeIdx.push(vertexBase, vertexBase + t, vertexBase + t + 1);
    }
    vertexBase += poly.length;
  }
  const etfeGeo = new THREE.BufferGeometry();
  etfeGeo.setAttribute('position', new THREE.Float32BufferAttribute(etfePos, 3));
  etfeGeo.setAttribute('panelId', new THREE.Float32BufferAttribute(etfeIds, 1));
  etfeGeo.setAttribute('panelSides', new THREE.Float32BufferAttribute(etfeSides, 1));
  etfeGeo.setAttribute('panelU', new THREE.Float32BufferAttribute(etfeU, 1));
  etfeGeo.setAttribute('panelS', new THREE.Float32BufferAttribute(etfeS, 1));
  etfeGeo.setIndex(etfeIdx);
  etfeGeo.computeVertexNormals();

  // ETFE panel boundary seam ribbons raised +0.006 u above ETFE with verified outward FrontSide winding
  const seamPos: number[] = [];
  const seamIdx: number[] = [];
  let seamBase = 0;
  const seamHalfW = 0.0010;
  const sv0 = new THREE.Vector3();
  const sv1 = new THREE.Vector3();
  const sv2 = new THREE.Vector3();
  const se1 = new THREE.Vector3();
  const se2 = new THREE.Vector3();
  const sCross = new THREE.Vector3();
  for (const [a, b] of etfePanels.edges) {
    const du = b[0] - a[0];
    const dv = b[1] - a[1];
    const len = Math.hypot(du, dv);
    if (len < 1e-9) continue;
    const ox = (-dv / len) * seamHalfW;
    const oy = (du / len) * seamHalfW;
    const p0 = seamPoint(a[0] - ox, a[1] - oy);
    const p1 = seamPoint(a[0] + ox, a[1] + oy);
    const p2 = seamPoint(b[0] + ox, b[1] + oy);
    const p3 = seamPoint(b[0] - ox, b[1] - oy);
    const nMid = shellNormal((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5);
    sv0.set(...p0);
    sv1.set(...p1);
    sv2.set(...p2);
    se1.subVectors(sv1, sv0);
    se2.subVectors(sv2, sv0);
    sCross.crossVectors(se1, se2);
    seamPos.push(...p0, ...p1, ...p2, ...p3);
    if (sCross.dot(nMid) >= 0) {
      seamIdx.push(seamBase, seamBase + 1, seamBase + 2, seamBase, seamBase + 2, seamBase + 3);
    } else {
      seamIdx.push(seamBase, seamBase + 2, seamBase + 1, seamBase, seamBase + 3, seamBase + 2);
    }
    seamBase += 4;
  }
  const seamGeo = new THREE.BufferGeometry();
  seamGeo.setAttribute('position', new THREE.Float32BufferAttribute(seamPos, 3));
  seamGeo.setIndex(seamIdx);
  seamGeo.computeVertexNormals();

  // Inner PTFE acoustic/shading ceiling ~13 m below outer ETFE with flush hanger ribs & cap brackets
  const ptfePos: number[] = [];
  const ptfeIdx: number[] = [];
  const ptfeHangerGeos: Batch = [];
  const ptfeU = PTFE_RADIAL_PANELS;
  const ptfeV = PTFE_RINGS;

  const ptfePoint = (a: number, s: number): Point => {
    const ep = etfeOffsetPoint(a, s);
    // Drop vertically ~13 m (0.312 u) with gentle catenary sag across roof bays
    const sag = 0.010 * Math.sin(((s - PTFE_INNER_S) / (PTFE_OUTER_S - PTFE_INNER_S)) * Math.PI);
    return [ep[0], ep[1] - PTFE_DROP - sag, ep[2]];
  };

  for (let iv = 0; iv <= ptfeV; iv++) {
    const s = THREE.MathUtils.lerp(PTFE_INNER_S, PTFE_OUTER_S, iv / ptfeV);
    for (let iu = 0; iu <= ptfeU; iu++) {
      const a = (iu / ptfeU) * Math.PI * 2;
      ptfePos.push(...ptfePoint(a, s));
    }
  }
  const ptfeStride = ptfeU + 1;
  for (let iv = 0; iv < ptfeV; iv++) {
    for (let iu = 0; iu < ptfeU; iu++) {
      const i0 = iv * ptfeStride + iu;
      const i1 = i0 + 1;
      const i2 = i0 + ptfeStride;
      const i3 = i2 + 1;
      ptfeIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const ptfeGeo = new THREE.BufferGeometry();
  ptfeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ptfePos, 3));
  ptfeGeo.setIndex(ptfeIdx);
  ptfeGeo.computeVertexNormals();

  // Radial hanger struts terminating cleanly at PTFE upper surface with flat cap brackets (zero underside stubs!)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const nTop = shellNormal(a, 0.72);
    for (const s of [0.56, 0.74, 0.90, 0.99]) {
      const pE0 = etfeOffsetPoint(a, s);
      const pE: Point = [pE0[0] + nTop.x * 0.004, pE0[1] + nTop.y * 0.004, pE0[2] + nTop.z * 0.004];
      const pP = ptfePoint(a, s);
      ptfeHangerGeos.push(
        shellBeam(pE, pP, nTop, nTop, 0.014, 0.014, 0, 0),
        box(0.026, 0.008, 0.026, pP[0], pP[1] + 0.004, pP[2]),
      );
    }
    // Edge closure tie connecting PTFE inner lip directly up to the 10 m oculus bottom chord
    const oculusRim = nestPoint(a, 1.0);
    const oculusBot: Point = [oculusRim[0] * 0.988, oculusRim[1] - OCULUS_RING_DEPTH, oculusRim[2] * 0.988];
    const pEdge = ptfePoint(a, 0.99);
    ptfeHangerGeos.push(shellBeam(pEdge, oculusBot, nTop, nTop, 0.018, 0.018, 0, 0));
  }
  // Continuous 64-segment closed soffit collar sealing the vertical gap between c08 bottom & PTFE inner edge
  // (emits both windings so FrontSide steelSecondary blocks oblique sightlines from inside AND outside!)
  {
    const cPos: number[] = [];
    const cIdx: number[] = [];
    for (let i = 0; i <= ringSegs; i++) {
      const a = (i / ringSegs) * Math.PI * 2;
      const rim = nestPoint(a, 1.0);
      const topPt: Point = [rim[0] * 0.996, rim[1] - OCULUS_RING_DEPTH, rim[2] * 0.996];
      const botPt = ptfePoint(a, 1.0);
      cPos.push(...topPt, ...botPt);
    }
    for (let i = 0; i < ringSegs; i++) {
      const a0 = i * 2;
      const b0 = a0 + 1;
      const a1 = a0 + 2;
      const b1 = a0 + 3;
      cIdx.push(a0, a1, b1, a0, b1, b0);
      cIdx.push(a0, b1, a1, a0, b0, b1);
    }
    const collarGeo = new THREE.BufferGeometry();
    collarGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    collarGeo.setIndex(cIdx);
    collarGeo.computeVertexNormals();
    ptfeHangerGeos.push(collarGeo);
  }

  // Register meshes into clean 6-tier explode hierarchy (keep c01..c10 prefix scheme).
  const ptfeMesh = add('c04-ptfe-acoustic-ceiling', [ptfeGeo], ptfeCeiling, 'crown', [0, 1.48, 0], 'glazing');
  if (ptfeMesh) {
    ptfeMesh.renderOrder = 1;
    Object.assign(ptfeMesh.userData, {
      membraneMaterial: 'PTFE',
      membraneLayer: 'inner acoustic ceiling',
      layerGapMeters: 13,
      documentedPanelCountApprox: 800,
      modeledPanelGridRadial: PTFE_RADIAL_PANELS,
      modeledPanelGridRing: PTFE_RINGS,
      sagUnits: 0.010,
    });
  }
  const etfeMesh = add('c04-etfe-translucent-roof-skin', [etfeGeo], etfeMembrane, 'crown', [0, 1.48, 0], 'glazing');
  if (etfeMesh) {
    etfeMesh.renderOrder = 2;
    Object.assign(etfeMesh.userData, {
      panelCount: etfePanels.panels.length,
      installedPanelCountA08: 884,
      documentedInstalledEtfePanelCount: 884,
      documentedArupEtfePanelCountApprox: 1000,
      membraneMaterial: 'ETFE (single-layer tensioned)',
      outerLayer: 'ETFE',
      thicknessMm: 0.25,
      thicknessModeled: false,
      innerCeilingMesh: 'c04-ptfe-acoustic-ceiling',
      modeledGridKind: 'schematic-irregular-884',
      panelSidesMin: 3,
      panelSidesMax: 8,
    });
  }
  const etfeSeams = add('c04-etfe-panel-seams', [seamGeo], etfeSeamMat, 'crown', [0, 1.48, 0], 'stone');
  if (etfeSeams) {
    etfeSeams.renderOrder = 3;
    Object.assign(etfeSeams.userData, {
      panelCount: etfePanels.panels.length,
      panelEdgeCount: etfePanels.edges.length,
      seamKind: 'panel-boundary-ribbon',
    });
  }
  add('c04-ptfe-hanger-ribs', ptfeHangerGeos, steelSecondary, 'crown', [0, 1.48, 0]);

  const columnBaseMesh = add(
    'c05-column-base-assemblies',
    [...columnShoeGeos, ...columnDiamondGeos],
    steelPrimary,
    'structure',
    [0, 0.78, 0],
  );
  if (columnBaseMesh) {
    Object.assign(columnBaseMesh.userData, {
      columnBaseAssemblyCount: NUM_PRIMARY,
      steelShoeCount: columnShoeGeos.length,
      verticalDiamondCount: NUM_PRIMARY,
      verticalDiamondScope: 'full-height-inner-limb',
    });
  }
  const pileCapMesh = add('c05-column-pilecaps', pileCapGeos, plazaGranite, 'foundation', [0, -0.48, 0]);
  if (pileCapMesh) Object.assign(pileCapMesh.userData, { pileCapCount: pileCapGeos.length });

  const primaryMesh = add('c05-primary-portal-truss-arches', primaryTrusses, steelPrimary, 'structure', [0, 0.78, 0]);
  if (primaryMesh) {
    Object.assign(primaryMesh.userData, {
      primaryTrussCount: NUM_PRIMARY,
      trussSegments: TRUSS_SEGMENTS,
      spanBays: TRUSS_SPAN_BAYS,
      columnTrussCount: NUM_PRIMARY,
      portalFrameEquivalents: 12,
      topology: 'tangential-continuous-column-to-column',
      trussDepthMeters: 12,
      columnBaseAssembliesMesh: 'c05-column-base-assemblies',
      pileCapMesh: 'c05-column-pilecaps',
    });
  }
  add('c05-primary-inner-webs', primaryInnerWebs, steelWebDark, 'structure', [0, 0.78, 0]);
  add('c06-woven-secondary-steel-lattice', secondaryLattice, steelSecondary, 'facade', [0, 1.15, 0]);
  add('c07-oculus-and-saddle-ring-chords', ringChords, steelPrimary, 'crown', [0, 1.72, 0], 'accent');

  const depthRing = add('c08-oculus-ten-metre-truss-ring', oculusDepthGeos, oculusFasciaMat, 'crown', [0, 1.72, 0], 'accent');
  if (depthRing) {
    Object.assign(depthRing.userData, { trussDepthMeters: 10, webPanelCount: ringSegs });
  }
  const nodesMesh = add('c09-steel-node-gussets', nodeGeos, steelPrimary, 'crown', [0, 0.78, 0], 'accent');
  if (nodesMesh) {
    Object.assign(nodesMesh.userData, { nodeCount: nodeGeos.length, nodeLevels: 4, primaryTrussCount: NUM_PRIMARY });
  }
  add('c10-oculus-catwalk-ring', catwalkGeos, steelSecondary, 'crown', [0, 1.72, 0]);
  add('c10-oculus-floodlights', floodlightGeos, floodlightMat, 'crown', [0, 1.72, 0], 'accent');

  // Keep reference variable used for diagnostic metadata inspection.
  void outerNodeList;
}
