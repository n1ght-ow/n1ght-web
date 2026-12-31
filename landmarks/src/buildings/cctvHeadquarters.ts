import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, stone, type Point } from '../engine/architecturalGeometry';

/**
 * 34. CCTV HEADQUARTERS · BEIJING (中央电视台总部大楼)
 * OMA (Rem Koolhaas & Ole Scheeren) + Arup (2012).
 *
 * Rebuilt directly from architectural geometry & real-world photographs:
 * - Single 160 m × 160 m base square frustum with all four outer walls leaning 6° inward.
 * - Continuous 3D structural loop carved seamlessly from the frustum:
 *   * 9-storey L-shaped shared base podium (42 m) coplanar with the towers' 6° outer walls.
 *   * Tower 1 (+X,-Z leg, 234 m peak, 52 floors) & Tower 2 (-X,+Z leg, 194 m peak, 44 floors),
 *     each leaning 6° inward along both X and Z axes with parallel inner faces.
 *   * L-shaped top cantilever overhang starting flat at 162 m (75 m × 67 m arms, 39.2 m wide),
 *     capped by ONE continuous planar sloped roof from Tower 1 (234 m) across the cantilever tip
 *     (~221 m, 59 m deep) down to Tower 2 (194 m, 32 m deep).
 * - World-aligned continuous 3-tier stress-adaptive diamond diagrid exoskeleton with thin rhombic
 *   butterfly-plate gussets, standing proud of recessed storey-by-storey fine glazing mullions.
 * - 162 m cantilever underside with bright silver-grey panelled soffit, large-scale triangulated
 *   steel truss belly, and 3 punched 3 m diameter deep-collared circular glass viewing oculi.
 * - Tower 1 rooftop elevated circular helipad with H-marking, L-roof perimeter parapet + BMU crane,
 *   podium roof white parabolic CCTV satellite dish array, and terraced landscaped courtyard plinth.
 *
 * Scale: 234 m -> 5.85 world units (UNIT = 0.025 -> 1.0 u = 40 m).
 */

const UNIT = 0.025;
const BASE_Y = 0.10;                  // Top of granite plinth datum (4.0 m)
const PODIUM_TOP_Y = 42.0 * UNIT;     // 1.05 u (42 m, 9 storeys)
const OVERHANG_BOT_Y = 162.0 * UNIT;  // 4.05 u (162 m horizontal soffit)
const TOTAL_H = 234.0 * UNIT;         // 5.85 u (234 m Tower 1 peak)
const T2_H = 194.0 * UNIT;            // 4.85 u (194 m Tower 2 outer peak)
const TIP_ROOF_Y = 221.0 * UNIT;      // 5.525 u (~221 m cantilever outer tip; ref01/ref09 profile)

const LEAN = Math.tan(THREE.MathUtils.degToRad(6.0)); // 0.105104235
const R0 = 2.00;                      // 160 m square frustum half-width at y = BASE_Y

// Tower & arm widths (constant along height so both outer and inner faces lean 6° inward)
const W1_X = 51.2 * UNIT;             // 1.28 u -> Arm 1 clear cantilever = 75.6 m (published 75.165 m)
const W1_Z = 39.2 * UNIT;             // 0.98 u -> Arm 1 width = 39.2 m (published 39.1 m)
const W2_X = 39.2 * UNIT;             // 0.98 u -> Arm 2 width = 39.2 m (published 39.1 m)
const W2_Z = 56.8 * UNIT;             // 1.42 u -> Arm 2 clear cantilever = 70.0 m (published 67.165 m)

// Arup Journal 2/2008 p.47: three 3 m diameter glazed viewing oculi punched into the 162 m soffit
const OCULUS_RADIUS = 1.5 * UNIT;     // 0.0375 u (3 m diameter)
const OCULUS_COLLAR_INNER = OCULUS_RADIUS + 0.0085;
const OCULUS_COLLAR_OUTER = OCULUS_RADIUS + 0.019;
const OCULUS_COLLAR_DEPTH = 0.038;    // 1.52 m deep circular reveal below 162 m soffit

// Butterfly-plate node dimensions (Arup Journal 2/2005 p.8)
const NODE_PLATE_DIAGONAL = 0.034;    // 1.36 m
const NODE_PLATE_THICKNESS = 0.005;   // 0.20 m

type Batch = THREE.BufferGeometry[];
type Vec2 = [number, number];

function frustumR(y: number): number {
  return R0 - LEAN * (y - BASE_Y);
}

interface RoofPlane {
  c: number;
  kx: number;
  kz: number;
}

/** Solve unique plane y = c + kx*x + kz*z passing through three non-collinear 3D points. */
function solveRoofPlane(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3): RoofPlane {
  const e1 = p1.clone().sub(p0);
  const e2 = p2.clone().sub(p0);
  const n = new THREE.Vector3().crossVectors(e1, e2);
  if (n.y < 0) n.negate();
  const kx = -n.x / n.y;
  const kz = -n.z / n.y;
  const c = p0.y - kx * p0.x - kz * p0.z;
  return { c, kx, kz };
}

function evalRoofY(plane: RoofPlane, x: number, z: number): number {
  return plane.c + plane.kx * x + plane.kz * z;
}

/** Solve the exact 3D intersection of a 6°-sloped corner line with the planar sloped roof. */
function intersectCornerWithRoof(
  plane: RoofPlane,
  sx: 1 | -1,
  ox: number,
  sz: 1 | -1,
  oz: number,
): THREE.Vector3 {
  const rConst = R0 + LEAN * BASE_Y;
  const a = sx * plane.kx + sz * plane.kz;
  const num = plane.c + plane.kx * ox + plane.kz * oz + a * rConst;
  const den = 1 + a * LEAN;
  const y = num / den;
  const r = frustumR(y);
  return new THREE.Vector3(sx * r + ox, y, sz * r + oz);
}

function cornerAtY(y: number, sx: 1 | -1, ox: number, sz: 1 | -1, oz: number): THREE.Vector3 {
  const r = frustumR(y);
  return new THREE.Vector3(sx * r + ox, y, sz * r + oz);
}

/** Build a planar quad whose winding is verified against an expected outward normal hint. */
function orientedQuadGeo(
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3,
  expectedNormal: THREE.Vector3,
): THREE.BufferGeometry {
  const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
  const flip = n.dot(expectedNormal) < 0;
  const pos = new Float32Array([
    a.x, a.y, a.z,
    b.x, b.y, b.z,
    c.x, c.y, c.z,
    d.x, d.y, d.z,
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

/** Build an L-shaped 6-vertex planar cap guaranteed to face along expectedNormal (+Y or -Y). */
function orientedLPolygonGeo(pts: readonly THREE.Vector3[], expectedNormal: THREE.Vector3): THREE.BufferGeometry {
  // Split cleanly along diagonal 1-4 into two convex quads: (0,1,4,5) and (1,2,3,4)
  const nTest = new THREE.Vector3().crossVectors(
    pts[1].clone().sub(pts[0]),
    pts[4].clone().sub(pts[0]),
  );
  const flip = nTest.dot(expectedNormal) < 0;
  const pos = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) {
    pos[i * 3] = pts[i].x;
    pos[i * 3 + 1] = pts[i].y;
    pos[i * 3 + 2] = pts[i].z;
  }
  const idx = flip
    ? [0, 4, 1, 0, 5, 4, 1, 3, 2, 1, 4, 3]
    : [0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

interface WallFace {
  /** Vertices [b0, b1, t1, t0] ordered so (b1-b0)×(t0-b0) points strictly outward. */
  verts: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** Horizontal world axis along this wall: 'x' for ±Z walls, 'z' for ±X walls. */
  axis: 'x' | 'z';
  /** Outward unit normal (guaranteed aligned with outwardHint). */
  normal: THREE.Vector3;
  /** Plane constant: for 'x' wall (z = sSign*R(y) + sOff), for 'z' wall (x = sSign*R(y) + sOff). */
  sSign: 1 | -1;
  sOff: number;
  tag: 't1-out' | 't1-in' | 't2-out' | 't2-in' | 'over-out' | 'over-in' | 'pod-out' | 'pod-in';
}

function makeWallFace(
  b0: THREE.Vector3,
  b1: THREE.Vector3,
  t1: THREE.Vector3,
  t0: THREE.Vector3,
  axis: 'x' | 'z',
  sSign: 1 | -1,
  sOff: number,
  outwardHint: THREE.Vector3,
  tag: WallFace['tag'],
): WallFace {
  const e1 = b1.clone().sub(b0);
  const e2 = t0.clone().sub(b0);
  const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();
  if (normal.dot(outwardHint) < 0) {
    // Swap winding so (b1-b0)×(t0-b0) always points strictly outward!
    normal.negate();
    return { verts: [b1, b0, t0, t1], axis, normal, sSign, sOff, tag };
  }
  return { verts: [b0, b1, t1, t0], axis, normal, sSign, sOff, tag };
}

/** Map 2D world coordinate (s, y) onto a wall face plane with optional outward lift. */
function wallPoint3D(face: WallFace, s: number, y: number, liftOut: number): THREE.Vector3 {
  const coord = face.sSign * frustumR(y) + face.sOff;
  const p = face.axis === 'x' ? new THREE.Vector3(s, y, coord) : new THREE.Vector3(coord, y, s);
  return p.addScaledVector(face.normal, liftOut);
}

/** Clip 2D segment (p0 -> p1) against a convex polygon. Returns clipped [a, b] or null. */
function clipSegmentToConvexPoly(p0: Vec2, p1: Vec2, poly: Vec2[]): [Vec2, Vec2] | null {
  let area2 = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  const ccw = area2 >= 0 ? poly : [...poly].reverse();

  let tMin = 0;
  let tMax = 1;
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];

  for (let i = 0; i < ccw.length; i++) {
    const a = ccw[i];
    const b = ccw[(i + 1) % ccw.length];
    const nx = -(b[1] - a[1]);
    const ny = b[0] - a[0];
    const num = nx * (a[0] - p0[0]) + ny * (a[1] - p0[1]);
    const den = nx * dx + ny * dy;
    if (Math.abs(den) < 1e-10) {
      if (num > 1e-7) return null;
    } else {
      const t = num / den;
      if (den > 0) {
        if (t > tMin) tMin = t;
      } else {
        if (t < tMax) tMax = t;
      }
      if (tMin > tMax) return null;
    }
  }
  if (tMax - tMin < 1e-4) return null;
  return [
    [p0[0] + dx * tMin, p0[1] + dy * tMin],
    [p0[0] + dx * tMax, p0[1] + dy * tMax],
  ];
}

function pointInConvexPoly(pt: Vec2, poly: Vec2[], margin = 0.008): boolean {
  let area2 = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  const ccw = area2 >= 0 ? poly : [...poly].reverse();
  for (let i = 0; i < ccw.length; i++) {
    const a = ccw[i];
    const b = ccw[(i + 1) % ccw.length];
    const cross = (b[0] - a[0]) * (pt[1] - a[1]) - (b[1] - a[1]) * (pt[0] - a[0]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (cross / len < margin) return false;
  }
  return true;
}

/**
 * 3D World Stress Field modeled directly after Arup's structural force flow & real CCTV photos
 * (ref01, ref02, ref05, ref06, ref09, ref10, ref12):
 *   < 0.28     -> Tier 0 (sparse mega-diamonds: free cantilever outer tip & low-stress upper corners)
 *   0.28..0.58 -> Tier 1 (standard rhythmic diamond lattice: mid-tower faces & podium)
 *   >= 0.58    -> Tier 2 (dense subdivided small-diamond stress clusters: iconic diagonal compression
 *                 ribbons sweeping across cantilever knees, inner soffit bends, and tower bases)
 */
function cctvStressField(p: THREE.Vector3, tag: WallFace['tag']): number {
  const y = p.y;
  let stress = 0.42;

  // 1. Tower 1 cantilever-root diagonal high-stress ribbon (signature cluster in ref02, ref09, ref10!)
  // Sweeps diagonally UP-LEFT from Tower 1 inner knee (+0.45, 4.15) into Arm 1 (-0.30, 5.20)
  if (p.z < -0.25) {
    // Rotate coordinates along the ~52° diagonal belt axis
    const uBelt = (p.x - 0.12) * 0.62 - (y - 4.65) * 0.78; // along belt
    const vBelt = (p.x - 0.12) * 0.78 + (y - 4.65) * 0.62; // across belt
    const bandScore = 0.94 - Math.abs(vBelt) * 1.35 - Math.max(0, Math.abs(uBelt) - 0.68) * 1.2;
    stress = Math.max(stress, bandScore);
  }

  // 2. Tower 2 cantilever-root diagonal high-stress ribbon (visible on right upper face in ref01, ref02!)
  if (p.x < -0.25) {
    const uBelt = (p.z - 0.08) * 0.62 - (y - 4.42) * 0.78;
    const vBelt = (p.z - 0.08) * 0.78 + (y - 4.42) * 0.62;
    const bandScore = 0.92 - Math.abs(vBelt) * 1.35 - Math.max(0, Math.abs(uBelt) - 0.62) * 1.2;
    stress = Math.max(stress, bandScore);
  }

  // 3. Inner concave bends right below the 162 m overhang soffit (visible in ref05, ref06, ref07)
  if ((tag === 't1-in' || tag === 't2-in') && y > 3.05 && y < 4.30) {
    stress = Math.max(stress, 0.78);
  }
  if ((tag === 't1-in' || tag === 't2-in') && y > 2.30 && y <= 3.05) {
    const distInner = tag === 't1-in' ? Math.hypot(p.x - 0.35, p.z + 0.55) : Math.hypot(p.x + 0.55, p.z - 0.20);
    if (distInner < 1.20) stress = Math.max(stress, 0.65);
  }

  // 4. Tower bases & podium-to-tower compression transfer zones (bottom 22% of towers + podium)
  if (y < 1.95) {
    const baseBoost = 0.78 - Math.max(0, y - 1.05) * 0.36;
    const nearT1 = Math.hypot(p.x - 1.20, p.z + 1.15) < 1.50;
    const nearT2 = Math.hypot(p.x + 1.20, p.z - 1.15) < 1.50;
    if (nearT1 || nearT2 || tag === 'pod-in') {
      stress = Math.max(stress, baseBoost);
    }
  }

  // 5. Low-stress sparse mega-diamond zones at free cantilever outer corner (-X,-Z) & upper Tower 1 tip
  if (y > 4.08) {
    const distTip = Math.hypot(p.x + 1.48, p.z + 1.48);
    if (distTip < 1.02) {
      stress = Math.min(stress, 0.14 + distTip * 0.14);
    }
    if (p.x > 0.78 && y > 5.05) {
      stress = Math.min(stress, 0.22);
    }
  }

  // 6. Clean medium-diamond mid-shaft outer faces (ref02, ref06, ref09)
  if ((tag === 't1-out' || tag === 't2-out') && y > 2.05 && y < 3.65) {
    stress = Math.min(stress, 0.44);
  }

  return THREE.MathUtils.clamp(stress, 0, 1);
}

interface DiagridStats {
  nodes: number;
  cells: number;
  denseCells: number;
}

/**
 * Populate a planar wall face with:
 * - Outward-facing glass curtain-wall quad
 * - Recessed fine rectilinear glazing grid (storey transoms + vertical window mullions)
 * - World-aligned continuous 3-tier stress-adaptive diamond diagrid steel exoskeleton + butterfly plates
 * - Crisp structural edge framing along outer silhouette corners
 */
function populateWallFace(
  face: WallFace,
  glassBatch: Batch,
  diagridBatch: Batch,
  mullionBatch: Batch,
  fineBatch: Batch,
  louverBatch: Batch | null,
  opts: {
    storeyStepY?: number;
    mullionStepS?: number;
    heavyEdgeMask?: readonly [boolean, boolean, boolean, boolean]; // edges [b0->b1, b1->t1, t1->t0, t0->b0]
    addMechanicalBands?: boolean;
  } = {},
): DiagridStats {
  const [b0, b1, t1, t0] = face.verts;
  glassBatch.push(orientedQuadGeo(b0, b1, t1, t0, face.normal));

  const to2D = (v: THREE.Vector3): Vec2 => [face.axis === 'x' ? v.x : v.z, v.y];
  const poly2D: Vec2[] = [to2D(b0), to2D(b1), to2D(t1), to2D(t0)];

  let sMin = Infinity, sMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  for (const [s, y] of poly2D) {
    if (s < sMin) sMin = s;
    if (s > sMax) sMax = s;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }

  // 1. Structural edge frames along visible outer/inner corners
  const edgeMask = opts.heavyEdgeMask ?? [false, true, true, true];
  const edgePairs: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    [b0, b1, 0.022],
    [b1, t1, 0.026],
    [t1, t0, 0.026],
    [t0, b0, 0.026],
  ];
  edgePairs.forEach(([pa, pb, w], idx) => {
    if (!edgeMask[idx]) return;
    const a = pa.clone().addScaledVector(face.normal, 0.010);
    const b = pb.clone().addScaledVector(face.normal, 0.010);
    diagridBatch.push(bar([a.x, a.y, a.z], [b.x, b.y, b.z], w, w));
  });

  // 2. Recessed fine glazing grid (storey-by-storey horizontal transoms + vertical curtain mullions)
  const storeyStep = opts.storeyStepY ?? (4.42 * UNIT);
  const mullionStep = opts.mullionStepS ?? (2.8 * UNIT);
  const liftFine = 0.003; // Recessed cleanly behind proud diagrid (liftDiag = 0.013)

  const kStartY = Math.ceil((yMin - BASE_Y + 0.015) / storeyStep);
  const kEndY = Math.floor((yMax - BASE_Y - 0.015) / storeyStep);
  for (let k = kStartY; k <= kEndY; k++) {
    const y = BASE_Y + k * storeyStep;
    const clipped = clipSegmentToConvexPoly([sMin - 0.5, y], [sMax + 0.5, y], poly2D);
    if (!clipped) continue;
    const pA = wallPoint3D(face, clipped[0][0], clipped[0][1], liftFine);
    const pB = wallPoint3D(face, clipped[1][0], clipped[1][1], liftFine);
    const isSpandrel = k % 2 === 0;
    const target = isSpandrel ? mullionBatch : fineBatch;
    const th = isSpandrel ? 0.0058 : 0.0040;
    target.push(bar([pA.x, pA.y, pA.z], [pB.x, pB.y, pB.z], th, th));

    // Subtle dark mechanical/refuge louver bands visible mid-tower in real photos (ref02, ref06, ref09)
    if (opts.addMechanicalBands && louverBatch && (k === 18 || k === 31)) {
      const lA = wallPoint3D(face, clipped[0][0], y - 0.025, 0.0042);
      const lB = wallPoint3D(face, clipped[1][0], y - 0.025, 0.0042);
      louverBatch.push(bar([lA.x, lA.y, lA.z], [lB.x, lB.y, lB.z], 0.044, 0.0045));
    }
  }

  // Leaning vertical window mullions parallel to the 6° frustum edge
  const leanSlopeS = (b0.x !== t0.x || b0.z !== t0.z)
    ? ((to2D(t0)[0] - to2D(b0)[0]) / Math.max(1e-4, to2D(t0)[1] - to2D(b0)[1]))
    : 0;
  const sBaseMin = Math.min(to2D(b0)[0], to2D(b1)[0]) - 0.6;
  const sBaseMax = Math.max(to2D(b0)[0], to2D(b1)[0]) + 0.6;
  const mStart = Math.ceil(sBaseMin / mullionStep);
  const mEnd = Math.floor(sBaseMax / mullionStep);
  for (let m = mStart; m <= mEnd; m++) {
    const s0 = m * mullionStep;
    const sTop = s0 + leanSlopeS * (yMax - yMin);
    const clipped = clipSegmentToConvexPoly([s0, yMin - 0.2], [sTop, yMax + 0.2], poly2D);
    if (!clipped) continue;
    const pA = wallPoint3D(face, clipped[0][0], clipped[0][1], liftFine);
    const pB = wallPoint3D(face, clipped[1][0], clipped[1][1], liftFine);
    const isMajor = m % 4 === 0;
    (isMajor ? mullionBatch : fineBatch).push(
      bar([pA.x, pA.y, pA.z], [pB.x, pB.y, pB.z], isMajor ? 0.0050 : 0.0036, isMajor ? 0.0050 : 0.0036),
    );
  }

  // 3. World-aligned continuous 3-tier stress-adaptive diamond diagrid exoskeleton
  const DW = 0.285; // Half-diamond width (~11.4 m)
  const DH = 0.365; // Half-diamond height (~14.6 m -> 52.0° authentic CCTV diamond angle)
  const liftDiag = 0.013;

  const toAB = (s: number, y: number): Vec2 => [
    (s / DW + (y - BASE_Y) / DH) * 0.5,
    (s / DW - (y - BASE_Y) / DH) * 0.5,
  ];
  const fromAB = (a: number, b: number): Vec2 => [
    (a + b) * DW,
    BASE_Y + (a - b) * DH,
  ];

  let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
  for (const [s, y] of poly2D) {
    const [a, b] = toAB(s, y);
    if (a < aMin) aMin = a;
    if (a > aMax) aMax = a;
    if (b < bMin) bMin = b;
    if (b > bMax) bMax = b;
  }

  const stats: DiagridStats = { nodes: 0, cells: 0, denseCells: 0 };
  const drawnEdges = new Set<string>();
  const drawnNodes = new Set<string>();

  const emitDiagBar = (p0: Vec2, p1: Vec2, thickness: number, key: string) => {
    if (drawnEdges.has(key)) return;
    drawnEdges.add(key);
    const clipped = clipSegmentToConvexPoly(p0, p1, poly2D);
    if (!clipped) return;
    const len = Math.hypot(clipped[1][0] - clipped[0][0], clipped[1][1] - clipped[0][1]);
    if (len < 0.018) return;
    const wA = wallPoint3D(face, clipped[0][0], clipped[0][1], liftDiag);
    const wB = wallPoint3D(face, clipped[1][0], clipped[1][1], liftDiag);
    diagridBatch.push(bar([wA.x, wA.y, wA.z], [wB.x, wB.y, wB.z], thickness, thickness * 1.15));
  };

  const emitNodePlate = (pt2D: Vec2, key: string) => {
    if (drawnNodes.has(key)) return;
    if (!pointInConvexPoly(pt2D, poly2D, 0.025)) return;
    drawnNodes.add(key);
    const centre = wallPoint3D(face, pt2D[0], pt2D[1], liftDiag + 0.002);
    const dirA = wallPoint3D(face, pt2D[0] + DW * 0.1, pt2D[1] + DH * 0.1, liftDiag).sub(centre).normalize();
    const dirB = wallPoint3D(face, pt2D[0] + DW * 0.1, pt2D[1] - DH * 0.1, liftDiag).sub(centre).normalize();
    const nVec = new THREE.Vector3().crossVectors(dirB, dirA).normalize();
    const basis = new THREE.Matrix4().makeBasis(
      dirA.multiplyScalar(NODE_PLATE_DIAGONAL),
      dirB.multiplyScalar(NODE_PLATE_DIAGONAL),
      nVec.multiplyScalar(NODE_PLATE_THICKNESS),
    );
    basis.setPosition(centre);
    diagridBatch.push(new THREE.BoxGeometry(1, 1, 1).applyMatrix4(basis));
    stats.nodes++;
  };

  const iLo = Math.floor(aMin) - 1;
  const iHi = Math.ceil(aMax) + 1;
  const jLo = Math.floor(bMin) - 1;
  const jHi = Math.ceil(bMax) + 1;

  for (let i = iLo; i < iHi; i++) {
    for (let j = jLo; j < jHi; j++) {
      const c00 = fromAB(i, j);
      const c10 = fromAB(i + 1, j);
      const c11 = fromAB(i + 1, j + 1);
      const c01 = fromAB(i, j + 1);
      const mid2D = fromAB(i + 0.5, j + 0.5);

      const cellMinS = Math.min(c00[0], c10[0], c11[0], c01[0]);
      const cellMaxS = Math.max(c00[0], c10[0], c11[0], c01[0]);
      const cellMinY = Math.min(c00[1], c10[1], c11[1], c01[1]);
      const cellMaxY = Math.max(c00[1], c10[1], c11[1], c01[1]);
      if (cellMaxS < sMin - 0.05 || cellMinS > sMax + 0.05 || cellMaxY < yMin - 0.05 || cellMinY > yMax + 0.05) {
        continue;
      }

      const mid3D = wallPoint3D(face, mid2D[0], mid2D[1], 0);
      const stress = cctvStressField(mid3D, face.tag);
      const inFace = pointInConvexPoly(mid2D, poly2D, -0.15);
      if (inFace) stats.cells++;

      const wBar = stress >= 0.58 ? 0.022 : stress >= 0.28 ? 0.0175 : 0.0155;

      const drawA0 = stress >= 0.28 || (i & 1) === 0;
      const drawA1 = stress >= 0.28 || ((i + 1) & 1) === 0;
      const drawB0 = stress >= 0.28 || (j & 1) === 0;
      const drawB1 = stress >= 0.28 || ((j + 1) & 1) === 0;

      if (drawA0) emitDiagBar(c00, c01, wBar, `a:${i}:${j}`);
      if (drawA1) emitDiagBar(c10, c11, wBar, `a:${i + 1}:${j}`);
      if (drawB0) emitDiagBar(c00, c10, wBar, `b:${i}:${j}`);
      if (drawB1) emitDiagBar(c01, c11, wBar, `b:${i}:${j + 1}`);

      if (drawA0 && drawB0) emitNodePlate(c00, `n:${i}:${j}`);
      if (drawA1 && drawB0) emitNodePlate(c10, `n:${i + 1}:${j}`);
      if (drawA1 && drawB1) emitNodePlate(c11, `n:${i + 1}:${j + 1}`);
      if (drawA0 && drawB1) emitNodePlate(c01, `n:${i}:${j + 1}`);

      if (stress >= 0.58) {
        if (inFace) stats.denseCells++;
        const mA0 = fromAB(i + 0.5, j);
        const mA1 = fromAB(i + 0.5, j + 1);
        const mB0 = fromAB(i, j + 0.5);
        const mB1 = fromAB(i + 1, j + 0.5);
        emitDiagBar(mA0, mA1, 0.014, `sa:${i}:${j}`);
        emitDiagBar(mB0, mB1, 0.014, `sb:${i}:${j}`);
        emitNodePlate(mid2D, `sn:${i}:${j}`);
      }
    }
  }

  return stats;
}

/** Closed annular steel curb hanging below the 162 m deck around each 3 m circular viewing oculus. */
function oculusCollar(
  cx: number,
  cz: number,
  innerR: number,
  outerR: number,
  y0: number,
  y1: number,
  segments = 24,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const o0b = [cx + outerR * c0, y0, cz + outerR * s0];
    const o1b = [cx + outerR * c1, y0, cz + outerR * s1];
    const o0t = [cx + outerR * c0, y1, cz + outerR * s0];
    const o1t = [cx + outerR * c1, y1, cz + outerR * s1];
    const i0b = [cx + innerR * c0, y0, cz + innerR * s0];
    const i1b = [cx + innerR * c1, y0, cz + innerR * s1];
    const i0t = [cx + innerR * c0, y1, cz + innerR * s0];
    const i1t = [cx + innerR * c1, y1, cz + innerR * s1];
    quad(o0b, o0t, o1t, o1b);
    quad(i0b, i1b, i1t, i0t);
    quad(i0t, i1t, o1t, o0t);
    quad(i0b, o0b, o1b, i1b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Split a straight soffit line so it stops clear of the three circular viewing openings. */
function segmentsClearOfOculi(
  a: number,
  b: number,
  line: number,
  alongX: boolean,
  centers: readonly [number, number][],
  clearance: number,
): Array<[number, number]> {
  const blocked: Array<[number, number]> = [];
  for (const [cx, cz] of centers) {
    const d = alongX ? Math.abs(cz - line) : Math.abs(cx - line);
    if (d >= clearance) continue;
    const c = alongX ? cx : cz;
    const half = Math.sqrt(clearance * clearance - d * d);
    blocked.push([c - half, c + half]);
  }
  blocked.sort((p, q) => p[0] - q[0]);
  const out: Array<[number, number]> = [];
  let start = a;
  for (const [lo, hi] of blocked) {
    if (lo > start) out.push([start, Math.min(lo, b)]);
    start = Math.max(start, hi);
    if (start >= b) break;
  }
  if (start < b) out.push([start, b]);
  return out.filter(([lo, hi]) => hi - lo > 0.015);
}

/** Split an arbitrary 2D segment (ax,az)->(bx,bz) so it stops clear of circular oculi. */
function clipDiagonalClearOfOculi(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  centers: readonly [number, number][],
  clearance: number,
): Array<[[number, number], [number, number]]> {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return [];
  const blocked: Array<[number, number]> = [];
  for (const [cx, cz] of centers) {
    const fx = ax - cx;
    const fz = az - cz;
    const bCoef = 2 * (fx * dx + fz * dz);
    const cCoef = fx * fx + fz * fz - clearance * clearance;
    const disc = bCoef * bCoef - 4 * lenSq * cCoef;
    if (disc <= 0) continue;
    const sqrtD = Math.sqrt(disc);
    const t0 = (-bCoef - sqrtD) / (2 * lenSq);
    const t1 = (-bCoef + sqrtD) / (2 * lenSq);
    if (t1 > 0 && t0 < 1) blocked.push([Math.max(0, t0), Math.min(1, t1)]);
  }
  blocked.sort((p, q) => p[0] - q[0]);
  const out: Array<[[number, number], [number, number]]> = [];
  let tStart = 0;
  for (const [lo, hi] of blocked) {
    if (lo > tStart + 0.02) {
      out.push([[ax + dx * tStart, az + dz * tStart], [ax + dx * lo, az + dz * lo]]);
    }
    tStart = Math.max(tStart, hi);
  }
  if (tStart < 0.98) {
    out.push([[ax + dx * tStart, az + dz * tStart], [bx, bz]]);
  }
  return out;
}

/** Build a clean, zero-degenerate white parabolic CCTV satellite dish + support pedestal. */
function buildSatelliteDish(
  dishBatch: Batch,
  mountBatch: Batch,
  x: number,
  yBase: number,
  z: number,
  radius: number,
  yawRad: number,
  tiltRad = 0.56,
) {
  // Grounded concrete pad + steel pedestal
  mountBatch.push(
    box(radius * 0.85, 0.028, radius * 0.85, x, yBase + 0.014, z),
    cylinder(radius * 0.16, radius * 0.22, radius * 0.86, x, yBase + radius * 0.43, z, 8),
  );
  // Non-degenerate closed parabolic dish shell (start r at 0.005 > 0 to avoid zero-area polar tris)
  const profile: THREE.Vector2[] = [];
  const steps = 6;
  const rMin = Math.max(0.005, radius * 0.06);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = rMin + t * (radius - rMin);
    const depth = t * t * radius * 0.36;
    profile.push(new THREE.Vector2(r, depth));
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const r = rMin + t * (radius - rMin);
    const depth = t * t * radius * 0.36 - radius * 0.09;
    profile.push(new THREE.Vector2(r, depth));
  }
  const dish = new THREE.LatheGeometry(profile, 14);
  dish.rotateX(Math.PI / 2 - tiltRad);
  dish.rotateY(yawRad);
  dish.translate(x, yBase + radius * 0.82, z);
  dishBatch.push(dish);

  // Feed horn rod + central cap seated cleanly inside dish center
  const dir = new THREE.Vector3(0, 1, 0)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - tiltRad)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), yawRad);
  const p0 = new THREE.Vector3(x, yBase + radius * 0.82, z);
  const p1 = p0.clone().addScaledVector(dir, radius * 0.68);
  mountBatch.push(bar([p0.x, p0.y, p0.z], [p1.x, p1.y, p1.z], 0.007, 0.007));
}

export function buildCctvHeadquarters(ctx: ArchitectureBuilderContext) {
  // PBR materials calibrated directly against daylight & night photos (ref01–ref14)
  const curtainGlass = stone(ctx, 0x455a6c, 0.14, 0.38, 'architecturalGlass');
  const oculusGlass = stone(ctx, 0x16222c, 0.10, 0.44, 'architecturalGlass');
  const diagridSteel = stone(ctx, 0x1b2128, 0.36, 0.78, 'brushedMetal');
  const mullionSilver = stone(ctx, 0x6c7a86, 0.30, 0.64, 'brushedMetal');
  const louverDark = stone(ctx, 0x262e37, 0.54, 0.46, 'brushedMetal');
  const overhangUnder = stone(ctx, 0x1e252d, 0.38, 0.74, 'brushedMetal');
  const soffitGlazing = stone(ctx, 0x9aa7b2, 0.30, 0.32, 'architecturalGlass');
  const plazaGranite = stone(ctx, 0xa8a49c, 0.84, 0.04, 'masonry');
  const parkGreen = stone(ctx, 0x566a4f, 0.90, 0.02, 'masonry');
  const podiumRoof = stone(ctx, 0x686f77, 0.76, 0.12, 'masonry');
  const dishWhite = stone(ctx, 0xe2e6ea, 0.44, 0.14, 'masonry');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `cctv-headquarters:${name}`;
    return mesh;
  };

  // Solve the single continuous planar sloped roof from 3 iconic real-world heights:
  //   P0 (Tower 1 outer peak)    = 234.0 m (5.85 u)
  //   P1 (Cantilever outer tip)  = 221.0 m (5.525 u) -> 59 m above 162 m soffit (ref01/ref09)
  //   P2 (Tower 2 outer peak)    = 194.0 m (4.85 u)  -> 32 m above 162 m soffit (9 storeys)
  const rPeak1 = frustumR(TOTAL_H);
  const rTip = frustumR(TIP_ROOF_Y);
  const rPeak2 = frustumR(T2_H);
  const roofPlane = solveRoofPlane(
    new THREE.Vector3(+rPeak1, TOTAL_H, -rPeak1),
    new THREE.Vector3(-rTip, TIP_ROOF_Y, -rTip),
    new THREE.Vector3(-rPeak2, T2_H, +rPeak2),
  );

  // ── 1. Grounded CBD Granite Plinth & Terraced Geometric Media Park Courtyard ──
  const plazaGeos: Batch = [];
  const parkGeos: Batch = [];

  // Primary grounded plinth slab (y = 0 -> 0.10, footprint 4.92 × 4.92 u)
  plazaGeos.push(
    box(4.92, 0.055, 4.92, 0, 0.0275, 0),
    box(4.68, 0.045, 4.68, 0, 0.0775, 0),
    // Stepped courtyard amphitheater & retaining walls framing the (-X,-Z) open plaza (ref01, ref02, ref14)
    box(2.38, 0.036, 2.38, -0.98, 0.118, -0.98),
    box(1.94, 0.028, 1.94, -1.04, 0.148, -1.04),
    // Raised stone pedestrian promenade cross-paths dividing the landscaped lawns
    box(2.36, 0.026, 0.22, -1.02, 0.165, -1.06),
    box(0.22, 0.026, 2.36, -1.06, 0.165, -1.02),
    // Subtle outer perimeter retaining curbs around landscaped park borders
    box(4.56, 0.028, 0.06, 0.0, 0.114, -2.30),
    box(0.06, 0.028, 4.56, -2.30, 0.114, 0.0),
  );
  // Rich terraced landscaped green lawn pads sitting cleanly between stone promenades
  parkGeos.push(
    box(0.84, 0.034, 0.84, -1.62, 0.158, -1.62),
    box(0.82, 0.034, 0.72, -0.48, 0.158, -1.62),
    box(0.72, 0.034, 0.82, -1.62, 0.158, -0.48),
    box(0.74, 0.030, 0.74, -0.50, 0.156, -0.50),
    // Outer CBD streetfront terraced lawn beds along (-Z) and (-X) edges
    box(4.42, 0.024, 0.24, 0.0, 0.112, -2.14),
    box(0.24, 0.024, 4.42, -2.14, 0.112, 0.0),
  );

  add('c01-cbd-granite-plaza', plazaGeos, plazaGranite, 'foundation', [0, -0.45, 0]);
  add('c01-courtyard-landscape-terraces', parkGeos, parkGreen, 'foundation', [0, -0.42, 0]);

  // ── 2. Nine-Storey Shared L-Shaped Base Podium (y = 0.10 -> 1.05, coplanar 6° frustum walls) ──
  const podiumGlass: Batch = [];
  const podiumDiagrid: Batch = [];
  const podiumMullions: Batch = [];
  const podiumFine: Batch = [];
  const podiumRoofGeos: Batch = [];
  const dishGeos: Batch = [];
  const dishMountGeos: Batch = [];

  // 6-vertex L-polygon of Podium base (y=BASE_Y) and top (y=PODIUM_TOP_Y)
  // Order: Q0(+R,-R), Q1(+R-W1_X,-R), Q2(+R-W1_X,+R-W2_Z), Q3(-R,+R-W2_Z), Q4(-R,+R), Q5(+R,+R)
  const podBot = [
    cornerAtY(BASE_Y, 1, 0, -1, 0),
    cornerAtY(BASE_Y, 1, -W1_X, -1, 0),
    cornerAtY(BASE_Y, 1, -W1_X, 1, -W2_Z),
    cornerAtY(BASE_Y, -1, 0, 1, -W2_Z),
    cornerAtY(BASE_Y, -1, 0, 1, 0),
    cornerAtY(BASE_Y, 1, 0, 1, 0),
  ];
  const podTop = [
    cornerAtY(PODIUM_TOP_Y, 1, 0, -1, 0),
    cornerAtY(PODIUM_TOP_Y, 1, -W1_X, -1, 0),
    cornerAtY(PODIUM_TOP_Y, 1, -W1_X, 1, -W2_Z),
    cornerAtY(PODIUM_TOP_Y, -1, 0, 1, -W2_Z),
    cornerAtY(PODIUM_TOP_Y, -1, 0, 1, 0),
    cornerAtY(PODIUM_TOP_Y, 1, 0, 1, 0),
  ];

  // All 6 exterior/courtyard wall faces with explicitly verified OUTWARD normals!
  const podiumFaces: Array<{ face: WallFace; edges: readonly [boolean, boolean, boolean, boolean] }> = [
    // Tower 1 base -Z outer wall (outward -Z)
    { face: makeWallFace(podBot[0], podBot[1], podTop[1], podTop[0], 'x', -1, 0, new THREE.Vector3(0, 0, -1), 'pod-out'), edges: [true, true, false, true] },
    // Long East +X outer wall (outward +X)
    { face: makeWallFace(podBot[5], podBot[0], podTop[0], podTop[5], 'z', 1, 0, new THREE.Vector3(1, 0, 0), 'pod-out'), edges: [true, true, true, true] },
    // Long North +Z outer wall (outward +Z)
    { face: makeWallFace(podBot[4], podBot[5], podTop[5], podTop[4], 'x', 1, 0, new THREE.Vector3(0, 0, 1), 'pod-out'), edges: [true, true, true, true] },
    // Tower 2 base -X outer wall (outward -X)
    { face: makeWallFace(podBot[3], podBot[4], podTop[4], podTop[3], 'z', -1, 0, new THREE.Vector3(-1, 0, 0), 'pod-out'), edges: [true, true, false, true] },
    // Courtyard inner wall along Tower 2 (outward -Z into courtyard!)
    { face: makeWallFace(podBot[2], podBot[3], podTop[3], podTop[2], 'x', 1, -W2_Z, new THREE.Vector3(0, 0, -1), 'pod-in'), edges: [true, true, true, true] },
    // Courtyard inner wall along Tower 1 (outward -X into courtyard!)
    { face: makeWallFace(podBot[1], podBot[2], podTop[2], podTop[1], 'z', 1, -W1_X, new THREE.Vector3(-1, 0, 0), 'pod-in'), edges: [true, true, true, true] },
  ];
  for (const { face, edges } of podiumFaces) {
    populateWallFace(face, podiumGlass, podiumDiagrid, podiumMullions, podiumFine, null, {
      storeyStepY: (PODIUM_TOP_Y - BASE_Y) / 9,
      mullionStepS: 0.082,
      heavyEdgeMask: edges,
    });
  }

  // Podium roof cap guaranteed upward-facing (+Y)
  podiumRoofGeos.push(
    orientedLPolygonGeo([podTop[0], podTop[5], podTop[4], podTop[3], podTop[2], podTop[1]], new THREE.Vector3(0, 1, 0)),
  );

  // Perimeter parapet rim along the exposed L-podium roof edges
  const pRoofRim = [
    [podTop[5], podTop[4]],
    [podTop[4], podTop[3]],
    [podTop[3], podTop[2]],
    [podTop[2], podTop[1]],
    [podTop[5], podTop[0]],
  ] as const;
  for (const [pa, pb] of pRoofRim) {
    podiumRoofGeos.push(bar([pa.x, PODIUM_TOP_Y + 0.022, pa.z], [pb.x, PODIUM_TOP_Y + 0.022, pb.z], 0.044, 0.042));
  }

  // Stepped architectural broadcast studio control penthouse on the exposed (+X,+Z) podium roof corner
  podiumRoofGeos.push(
    box(0.92, 0.12, 0.92, 1.18, PODIUM_TOP_Y + 0.06, 1.18),
    box(0.76, 0.06, 0.76, 1.18, PODIUM_TOP_Y + 0.15, 1.18),
    box(0.46, 0.075, 0.34, 1.02, PODIUM_TOP_Y + 0.0375, 0.56),
    // Recessed cantilevered courtyard lobby entrance canopy anchored solidly into the podium wall
    box(0.68, 0.032, 0.34, 0.24, 0.34, 0.42),
  );
  // Dark louver band around broadcast penthouse + slim support columns under courtyard canopy
  dishMountGeos.push(
    box(0.94, 0.045, 0.94, 1.18, PODIUM_TOP_Y + 0.08, 1.18),
    bar([-0.04, BASE_Y, 0.28], [-0.04, 0.34, 0.28], 0.018, 0.018),
    bar([0.52, BASE_Y, 0.28], [0.52, 0.34, 0.28], 0.018, 0.018),
  );

  // Iconic row of white parabolic CCTV satellite dishes on the L-podium roof overlooking the courtyard (ref01, ref02, ref12)
  const dishSpecs: Array<[number, number, number, number]> = [
    // Along inner (-Z) parapet of +Z podium arm
    [-0.58, 0.64, 0.115, 2.38],
    [-0.28, 0.64, 0.105, 2.28],
    [0.02, 0.64, 0.128, 2.42],
    [0.32, 0.64, 0.115, 2.32],
    [0.58, 0.64, 0.095, 2.22],
    // Along inner (-X) parapet of +X podium arm
    [0.80, 0.44, 0.122, 2.46],
    [0.80, 0.12, 0.112, 2.36],
    [0.80, -0.20, 0.128, 2.42],
    [0.80, -0.50, 0.100, 2.26],
  ];
  for (const [dx, dz, rad, yaw] of dishSpecs) {
    buildSatelliteDish(dishGeos, dishMountGeos, dx, PODIUM_TOP_Y, dz, rad, yaw);
  }

  ctx.registerNightGlow(curtainGlass, 0xffd28a, 0.95, 0.05);
  add('c02-nine-story-shared-podium', podiumGlass, curtainGlass, 'foundation', [0, -0.22, 0], 'glazing');
  add('c02-podium-diagrid-frame', podiumDiagrid, diagridSteel, 'foundation', [0, -0.18, 0], 'dark');
  add('c02-podium-curtain-mullions', podiumMullions, mullionSilver, 'foundation', [0, -0.20, 0]);
  const podiumFineMesh = add('c02-podium-glazing-grid', podiumFine, mullionSilver, 'foundation', [0, -0.20, 0]);
  if (podiumFineMesh) Object.assign(podiumFineMesh.userData, { storeys: 9, baysPerColumn: 4 });
  add('c02-podium-roof-coping', podiumRoofGeos, podiumRoof, 'foundation', [0, -0.14, 0]);
  add('c09-podium-satellite-dishes', dishGeos, dishWhite, 'foundation', [0, -0.10, 0], 'stone');
  add('c09-podium-dish-mounts', dishMountGeos, diagridSteel, 'foundation', [0, -0.10, 0], 'dark');

  // ── 3. Tower 1 (234 m peak, +X/-Z leg) & Tower 2 (194 m outer peak, -X/+Z leg) ──
  const t1Glass: Batch = [];
  const t1Diagrid: Batch = [];
  const t1Mullions: Batch = [];
  const t1Fine: Batch = [];
  const t1Louvers: Batch = [];

  const t1Bot = [
    cornerAtY(PODIUM_TOP_Y, 1, -W1_X, -1, W1_Z),
    cornerAtY(PODIUM_TOP_Y, 1, 0, -1, W1_Z),
    cornerAtY(PODIUM_TOP_Y, 1, 0, -1, 0),
    cornerAtY(PODIUM_TOP_Y, 1, -W1_X, -1, 0),
  ];
  const t1Mid = [
    cornerAtY(OVERHANG_BOT_Y, 1, -W1_X, -1, W1_Z),
    cornerAtY(OVERHANG_BOT_Y, 1, 0, -1, W1_Z),
    cornerAtY(OVERHANG_BOT_Y, 1, 0, -1, 0),
    cornerAtY(OVERHANG_BOT_Y, 1, -W1_X, -1, 0),
  ];
  const t1Top = [
    intersectCornerWithRoof(roofPlane, 1, -W1_X, -1, W1_Z),
    intersectCornerWithRoof(roofPlane, 1, 0, -1, W1_Z),
    intersectCornerWithRoof(roofPlane, 1, 0, -1, 0), // P0: exact 234.0 m peak!
    intersectCornerWithRoof(roofPlane, 1, -W1_X, -1, 0),
  ];

  const t1Faces: Array<{ face: WallFace; edges: readonly [boolean, boolean, boolean, boolean] }> = [
    { face: makeWallFace(t1Bot[0], t1Bot[1], t1Top[1], t1Top[0], 'x', -1, W1_Z, new THREE.Vector3(0, 0, 1), 't1-in'), edges: [false, true, true, false] },
    { face: makeWallFace(t1Bot[1], t1Bot[2], t1Top[2], t1Top[1], 'z', 1, 0, new THREE.Vector3(1, 0, 0), 't1-out'), edges: [false, true, true, true] },
    { face: makeWallFace(t1Bot[2], t1Bot[3], t1Top[3], t1Top[2], 'x', -1, 0, new THREE.Vector3(0, 0, -1), 't1-out'), edges: [false, false, true, true] },
    { face: makeWallFace(t1Bot[3], t1Bot[0], t1Mid[0], t1Mid[3], 'z', 1, -W1_X, new THREE.Vector3(-1, 0, 0), 't1-in'), edges: [false, true, true, true] },
  ];
  const t1Stats: DiagridStats = { nodes: 0, cells: 0, denseCells: 0 };
  for (const { face, edges } of t1Faces) {
    const s = populateWallFace(face, t1Glass, t1Diagrid, t1Mullions, t1Fine, t1Louvers, {
      storeyStepY: (TOTAL_H - BASE_Y) / 52,
      mullionStepS: 0.068,
      heavyEdgeMask: edges,
      addMechanicalBands: true,
    });
    t1Stats.nodes += s.nodes;
    t1Stats.cells += s.cells;
    t1Stats.denseCells += s.denseCells;
  }
  const t1RoofCap = orientedQuadGeo(t1Top[0], t1Top[1], t1Top[2], t1Top[3], new THREE.Vector3(0, 1, 0));

  const t2Glass: Batch = [];
  const t2Diagrid: Batch = [];
  const t2Mullions: Batch = [];
  const t2Fine: Batch = [];
  const t2Louvers: Batch = [];

  const t2Bot = [
    cornerAtY(PODIUM_TOP_Y, -1, 0, 1, 0),
    cornerAtY(PODIUM_TOP_Y, -1, W2_X, 1, 0),
    cornerAtY(PODIUM_TOP_Y, -1, W2_X, 1, -W2_Z),
    cornerAtY(PODIUM_TOP_Y, -1, 0, 1, -W2_Z),
  ];
  const t2Mid = [
    cornerAtY(OVERHANG_BOT_Y, -1, 0, 1, 0),
    cornerAtY(OVERHANG_BOT_Y, -1, W2_X, 1, 0),
    cornerAtY(OVERHANG_BOT_Y, -1, W2_X, 1, -W2_Z),
    cornerAtY(OVERHANG_BOT_Y, -1, 0, 1, -W2_Z),
  ];
  const t2Top = [
    intersectCornerWithRoof(roofPlane, -1, 0, 1, 0), // P2: exact 194.0 m outer peak!
    intersectCornerWithRoof(roofPlane, -1, W2_X, 1, 0),
    intersectCornerWithRoof(roofPlane, -1, W2_X, 1, -W2_Z),
    intersectCornerWithRoof(roofPlane, -1, 0, 1, -W2_Z),
  ];

  const t2Faces: Array<{ face: WallFace; edges: readonly [boolean, boolean, boolean, boolean] }> = [
    { face: makeWallFace(t2Bot[0], t2Bot[1], t2Top[1], t2Top[0], 'x', 1, 0, new THREE.Vector3(0, 0, 1), 't2-out'), edges: [false, true, true, true] },
    { face: makeWallFace(t2Bot[1], t2Bot[2], t2Top[2], t2Top[1], 'z', -1, W2_X, new THREE.Vector3(1, 0, 0), 't2-in'), edges: [false, false, true, true] },
    { face: makeWallFace(t2Bot[2], t2Bot[3], t2Mid[3], t2Mid[2], 'x', 1, -W2_Z, new THREE.Vector3(0, 0, -1), 't2-in'), edges: [false, true, true, true] },
    { face: makeWallFace(t2Bot[3], t2Bot[0], t2Top[0], t2Top[3], 'z', -1, 0, new THREE.Vector3(-1, 0, 0), 't2-out'), edges: [false, true, true, false] },
  ];
  const t2Stats: DiagridStats = { nodes: 0, cells: 0, denseCells: 0 };
  for (const { face, edges } of t2Faces) {
    const s = populateWallFace(face, t2Glass, t2Diagrid, t2Mullions, t2Fine, t2Louvers, {
      storeyStepY: (T2_H - BASE_Y) / 44,
      mullionStepS: 0.068,
      heavyEdgeMask: edges,
      addMechanicalBands: true,
    });
    t2Stats.nodes += s.nodes;
    t2Stats.cells += s.cells;
    t2Stats.denseCells += s.denseCells;
  }
  const t2RoofCap = orientedQuadGeo(t2Top[0], t2Top[1], t2Top[2], t2Top[3], new THREE.Vector3(0, 1, 0));

  add('c03-tower1-leaning-234m', t1Glass, curtainGlass, 'structure', [0.38, 0.14, -0.32], 'glazing');
  const t1DiagridMesh = add('c03-tower1-diagrid', t1Diagrid, diagridSteel, 'facade', [0.42, 0.16, -0.35], 'dark');
  if (t1DiagridMesh) {
    Object.assign(t1DiagridMesh.userData, {
      diagridRows: 26,
      diagridColumns: 4,
      diagridNodes: t1Stats.nodes,
      diagridCells: t1Stats.cells,
      denseCells: t1Stats.denseCells,
      nodePlateDiagonalM: Number((NODE_PLATE_DIAGONAL * 40).toFixed(1)),
      nodePlateThicknessM: Number((NODE_PLATE_THICKNESS * 40).toFixed(1)),
    });
  }
  add('c03-tower1-curtain-mullions', t1Mullions, mullionSilver, 'facade', [0.40, 0.15, -0.33]);
  const t1FineMesh = add('c03-tower1-glazing-grid', t1Fine, mullionSilver, 'facade', [0.40, 0.15, -0.33]);
  if (t1FineMesh) Object.assign(t1FineMesh.userData, { storeys: 52, baysPerColumn: 6 });

  add('c04-tower2-leaning-210m', t2Glass, curtainGlass, 'structure', [-0.38, 0.10, 0.32], 'glazing');
  const t2DiagridMesh = add('c04-tower2-diagrid', t2Diagrid, diagridSteel, 'facade', [-0.42, 0.12, 0.35], 'dark');
  if (t2DiagridMesh) {
    Object.assign(t2DiagridMesh.userData, {
      diagridRows: 22,
      diagridColumns: 4,
      diagridNodes: t2Stats.nodes,
      diagridCells: t2Stats.cells,
      denseCells: t2Stats.denseCells,
      nodePlateDiagonalM: Number((NODE_PLATE_DIAGONAL * 40).toFixed(1)),
      nodePlateThicknessM: Number((NODE_PLATE_THICKNESS * 40).toFixed(1)),
    });
  }
  add('c04-tower2-curtain-mullions', t2Mullions, mullionSilver, 'facade', [-0.40, 0.11, 0.33]);
  const t2FineMesh = add('c04-tower2-glazing-grid', t2Fine, mullionSilver, 'facade', [-0.40, 0.11, 0.33]);
  if (t2FineMesh) Object.assign(t2FineMesh.userData, { storeys: 44, baysPerColumn: 6 });
  add('c04-tower-mechanical-louvers', [...t1Louvers, ...t2Louvers], louverDark, 'facade', [0, 0.12, 0], 'dark');

  // ── 4. Seamless Cantilevered L-Overhang (162 m horizontal soffit -> continuous sloped roof) ──
  const overGlass: Batch = [];
  const overDiagrid: Batch = [];
  const overMullions: Batch = [];
  const overFine: Batch = [];

  const oBot = [
    cornerAtY(OVERHANG_BOT_Y, 1, -W1_X, -1, 0),
    cornerAtY(OVERHANG_BOT_Y, -1, 0, -1, 0),
    cornerAtY(OVERHANG_BOT_Y, -1, 0, 1, -W2_Z),
    cornerAtY(OVERHANG_BOT_Y, -1, W2_X, 1, -W2_Z),
    cornerAtY(OVERHANG_BOT_Y, -1, W2_X, -1, W1_Z),
    cornerAtY(OVERHANG_BOT_Y, 1, -W1_X, -1, W1_Z),
  ];
  const oTop = [
    intersectCornerWithRoof(roofPlane, 1, -W1_X, -1, 0),
    intersectCornerWithRoof(roofPlane, -1, 0, -1, 0), // P1: ~221.0 m tip!
    intersectCornerWithRoof(roofPlane, -1, 0, 1, -W2_Z),
    intersectCornerWithRoof(roofPlane, -1, W2_X, 1, -W2_Z),
    intersectCornerWithRoof(roofPlane, -1, W2_X, -1, W1_Z),
    intersectCornerWithRoof(roofPlane, 1, -W1_X, -1, W1_Z),
  ];

  const overFaces: Array<{ face: WallFace; edges: readonly [boolean, boolean, boolean, boolean] }> = [
    { face: makeWallFace(oBot[0], oBot[1], oTop[1], oTop[0], 'x', -1, 0, new THREE.Vector3(0, 0, -1), 'over-out'), edges: [true, true, true, false] },
    { face: makeWallFace(oBot[1], oBot[2], oTop[2], oTop[1], 'z', -1, 0, new THREE.Vector3(-1, 0, 0), 'over-out'), edges: [true, false, true, true] },
    { face: makeWallFace(oBot[3], oBot[4], oTop[4], oTop[3], 'z', -1, W2_X, new THREE.Vector3(1, 0, 0), 'over-in'), edges: [true, true, true, false] },
    { face: makeWallFace(oBot[4], oBot[5], oTop[5], oTop[4], 'x', -1, W1_Z, new THREE.Vector3(0, 0, 1), 'over-in'), edges: [true, false, true, true] },
  ];
  for (const { face, edges } of overFaces) {
    populateWallFace(face, overGlass, overDiagrid, overMullions, overFine, null, {
      storeyStepY: (TOTAL_H - BASE_Y) / 52,
      mullionStepS: 0.068,
      heavyEdgeMask: edges,
    });
  }

  // Continuous sloped roof surface covering Tower 1 + Overhang + Tower 2 (guaranteed upward-facing +Y)
  const roofDeckGeos: Batch = [
    t1RoofCap,
    t2RoofCap,
    orientedLPolygonGeo([oTop[0], oTop[1], oTop[2], oTop[3], oTop[4], oTop[5]], new THREE.Vector3(0, 1, 0)),
  ];

  // ── 5. 162 m Cantilever Underside Soffit, Bold Triangulated Steel Belly Truss & 3 Circular Oculi ──
  const soffitPanels: Batch = [];
  const soffitPanelGrid: Batch = [];
  const overBelly: Batch = [];
  const oculusRims: Batch = [];

  const soffitY = OVERHANG_BOT_Y;
  // Guaranteed downward-facing (-Y) silver-grey paneled ceiling slab!
  soffitPanels.push(
    orientedLPolygonGeo([oBot[0], oBot[1], oBot[2], oBot[3], oBot[4], oBot[5]], new THREE.Vector3(0, -1, 0)),
  );
  const oBotDrop = oBot.map((v) => new THREE.Vector3(v.x, soffitY - 0.012, v.z));
  soffitPanels.push(
    orientedLPolygonGeo([oBotDrop[0], oBotDrop[1], oBotDrop[2], oBotDrop[3], oBotDrop[4], oBotDrop[5]], new THREE.Vector3(0, -1, 0)),
  );

  const rSof = frustumR(OVERHANG_BOT_Y);
  const xMinS = -rSof;
  const xInS = -rSof + W2_X;
  const xMaxS = rSof - W1_X;
  const zMinS = -rSof;
  const zInS = -rSof + W1_Z;
  const zMaxS = rSof - W2_Z;

  // 3 signature 3 m circular glass viewing oculi clustered in the outer floating (-X,-Z) corner (ref04–ref08)
  const oculusCoords: [number, number][] = [
    [xMinS + 0.24, zMinS + 0.22],
    [xMinS + 0.44, zMinS + 0.34],
    [xMinS + 0.22, zMinS + 0.62],
  ];
  const OCULUS_CLEAR = OCULUS_RADIUS + 0.022;

  // Fine ~3 m rectilinear ceiling panel seam grid on the soffit underside
  const soffitGridY = soffitY - 0.015;
  const soffitStep = 3.0 * UNIT;
  for (let z = zMinS + soffitStep; z < zMaxS - 0.02; z += soffitStep) {
    const x1 = z <= zInS + 0.005 ? xMaxS : xInS;
    for (const [lo, hi] of segmentsClearOfOculi(xMinS, x1, z, true, oculusCoords, OCULUS_CLEAR)) {
      soffitPanelGrid.push(box(hi - lo, 0.004, 0.004, (lo + hi) / 2, soffitGridY, z));
    }
  }
  for (let x = xMinS + soffitStep; x < xMaxS - 0.02; x += soffitStep) {
    const z1 = x <= xInS + 0.005 ? zMaxS : zInS;
    for (const [lo, hi] of segmentsClearOfOculi(zMinS, z1, x, false, oculusCoords, OCULUS_CLEAR)) {
      soffitPanelGrid.push(box(0.004, 0.004, hi - lo, x, soffitGridY, (lo + hi) / 2));
    }
  }

  // Bold, clean large-scale triangulated steel belly truss network (matching ref04, ref05, ref06, ref08)
  const trussY = soffitY - 0.026;
  const emitSoffitBeam = (ax: number, az: number, bx: number, bz: number, w = 0.026, h = 0.036) => {
    for (const [p0, p1] of clipDiagonalClearOfOculi(ax, az, bx, bz, oculusCoords, OCULUS_CLEAR)) {
      overBelly.push(bar([p0[0], trussY, p0[1]], [p1[0], trussY, p1[1]], w, h));
    }
  };

  for (let i = 0; i < 6; i++) {
    const a = oBot[i];
    const b = oBot[(i + 1) % 6];
    overBelly.push(bar([a.x, trussY, a.z], [b.x, trussY, b.z], 0.036, 0.044));
  }
  const arm1Xs = [xMinS, xMinS + 0.50, xInS, -0.15, xMaxS];
  const arm2Zs = [zMinS, zMinS + 0.50, zInS, -0.22, zMaxS];

  emitSoffitBeam(xInS, zMinS, xInS, zInS, 0.024, 0.034);
  emitSoffitBeam(xMinS, zInS, xInS, zInS, 0.024, 0.034);
  emitSoffitBeam(-0.15, zMinS, -0.15, zInS, 0.024, 0.034);
  emitSoffitBeam(xMinS, -0.22, xInS, -0.22, 0.024, 0.034);

  const diagChords: Array<[number, number, number, number]> = [
    [xInS, zInS, xMinS, zMinS + 0.42],
    [xInS, zInS, xMinS + 0.44, zMinS],
    [xInS, zInS, -0.15, zMinS],
    [xInS, zInS, xMinS, -0.22],
    [xInS, zMinS, -0.15, zInS],
    [-0.15, zMinS, xMaxS, zInS],
    [-0.15, zInS, xMaxS, zMinS],
    [xMinS, zInS, xInS, -0.22],
    [xMinS, -0.22, xInS, zMaxS],
    [xInS, -0.22, xMinS, zMaxS],
    [xMinS, zMinS + 0.42, xMinS + 0.44, zMinS],
    [xMinS + 0.50, zMinS, xMinS, zInS],
    [xMinS, zMinS + 0.50, xInS, zMinS],
    [arm1Xs[3], zMinS, arm1Xs[4], (zMinS + zInS) * 0.5],
    [arm1Xs[3], zInS, arm1Xs[4], (zMinS + zInS) * 0.5],
    [xMinS, arm2Zs[3], (xMinS + xInS) * 0.5, arm2Zs[4]],
    [xInS, arm2Zs[3], (xMinS + xInS) * 0.5, arm2Zs[4]],
  ];
  for (const [ax, az, bx, bz] of diagChords) {
    emitSoffitBeam(ax, az, bx, bz, 0.024, 0.036);
  }

  // Three 3 m diameter punched circular glass-floor viewing platforms + deep steel collars
  oculusCoords.forEach(([ox, oz], index) => {
    const oculus = add(
      `c07-cantilever-viewing-oculus-${index + 1}`,
      [cylinder(OCULUS_RADIUS, OCULUS_RADIUS, 0.008, ox, soffitY - 0.032, oz, 24)],
      oculusGlass,
      'crown',
      [-0.25, 0.84, -0.25],
      'glazing',
    );
    if (oculus) oculus.userData.oculusDiameterM = 3;
    oculusRims.push(
      new THREE.TorusGeometry(OCULUS_RADIUS + 0.005, 0.005, 8, 24)
        .rotateX(Math.PI / 2)
        .translate(ox, soffitY - 0.025, oz),
      oculusCollar(
        ox, oz, OCULUS_COLLAR_INNER, OCULUS_COLLAR_OUTER,
        soffitY - OCULUS_COLLAR_DEPTH, soffitY, 24,
      ),
    );
  });
  const rimMesh = add('c07-cantilever-oculus-rims', oculusRims, diagridSteel, 'crown', [-0.25, 0.84, -0.25], 'dark');
  if (rimMesh) {
    rimMesh.userData.rimCount = 3;
    rimMesh.userData.collarDepthM = Number((OCULUS_COLLAR_DEPTH * 40).toFixed(1));
    rimMesh.userData.collarOuterDiameterM = Number((OCULUS_COLLAR_OUTER * 2 * 40).toFixed(2));
  }

  // ── 6. Continuous Sloped Roof Parapets, Elevated Tower 1 Circular Helipad & BMU Roof Track ──
  const crownDetailGeos: Batch = [];
  const helipadDeckGeos: Batch = [];
  const helipadMarkGeos: Batch = [];

  const roofOutline = [t1Top[2], oTop[1], t2Top[0], t2Top[1], oTop[4], t1Top[1]];
  for (let i = 0; i < roofOutline.length; i++) {
    const a = roofOutline[i];
    const b = roofOutline[(i + 1) % roofOutline.length];
    crownDetailGeos.push(bar([a.x, a.y + 0.02, a.z], [b.x, b.y + 0.02, b.z], 0.044, 0.046));
  }

  // Elevated circular steel helipad perched on Tower 1's high peak (ref01, ref02, ref03, ref09, ref14)
  const heliX = 0.88;
  const heliZ = -0.94;
  const heliRoofY = evalRoofY(roofPlane, heliX, heliZ);
  const heliY = Math.max(TOTAL_H + 0.01, heliRoofY + 0.12);
  const heliR = 0.27;
  helipadDeckGeos.push(cylinder(heliR, heliR, 0.024, heliX, heliY, heliZ, 24));
  // Crisp white "H" + outer circle marking flush on dark helipad asphalt deck
  helipadMarkGeos.push(
    new THREE.TorusGeometry(heliR * 0.72, 0.009, 6, 24).rotateX(Math.PI / 2).translate(heliX, heliY + 0.015, heliZ),
    box(0.028, 0.008, 0.21, heliX - 0.058, heliY + 0.015, heliZ),
    box(0.028, 0.008, 0.21, heliX + 0.058, heliY + 0.015, heliZ),
    box(0.116, 0.008, 0.028, heliX, heliY + 0.015, heliZ),
  );
  // Solid circular structural pedestal drum seated cleanly into the sloped roof + perimeter safety ring
  const drumBaseY = evalRoofY(roofPlane, heliX - heliR * 0.55, heliZ + heliR * 0.55) - 0.04;
  const drumH = Math.max(0.08, heliY - 0.01 - drumBaseY);
  crownDetailGeos.push(
    cylinder(heliR * 0.68, heliR * 0.74, drumH, heliX, drumBaseY + drumH * 0.5, heliZ, 24),
    new THREE.TorusGeometry(heliR + 0.028, 0.009, 6, 24)
      .rotateX(Math.PI / 2)
      .translate(heliX, heliY + 0.006, heliZ),
  );
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const sx = heliX + Math.cos(ang) * (heliR * 0.72);
    const sz = heliZ + Math.sin(ang) * (heliR * 0.72);
    const baseRoofY = evalRoofY(roofPlane, sx, sz) - 0.02;
    crownDetailGeos.push(bar([sx, baseRoofY, sz], [sx, heliY, sz], 0.018, 0.018));
    const ox = heliX + Math.cos(ang) * (heliR + 0.026);
    const oz = heliZ + Math.sin(ang) * (heliR + 0.026);
    crownDetailGeos.push(bar([sx, heliY - 0.01, sz], [ox, heliY + 0.006, oz], 0.011, 0.011));
  }

  // Sloped rooftop mechanical skylight spine & BMU window-washing crane arm parked on the ridge (ref01)
  const bmuX = -0.25;
  const bmuZ = -0.96;
  const bmuY = evalRoofY(roofPlane, bmuX, bmuZ);
  crownDetailGeos.push(
    bar([0.30, evalRoofY(roofPlane, 0.30, -0.92) + 0.02, -0.92], [-0.95, evalRoofY(roofPlane, -0.95, -0.92) + 0.02, -0.92], 0.14, 0.08),
    bar([-0.95, evalRoofY(roofPlane, -0.95, -0.92) + 0.02, -0.92], [-0.95, evalRoofY(roofPlane, -0.95, 0.45) + 0.02, 0.45], 0.14, 0.08),
    bar([bmuX, bmuY - 0.02, bmuZ], [bmuX, bmuY + 0.12, bmuZ], 0.022, 0.022),
    bar([bmuX, bmuY + 0.11, bmuZ], [bmuX - 0.16, bmuY + 0.20, bmuZ - 0.08], 0.012, 0.012),
  );

  add('c05-cantilever-overhang-loop', overGlass, curtainGlass, 'crown', [-0.25, 0.85, -0.25], 'glazing');
  add('c06-dense-cantilever-diagrid', overDiagrid, diagridSteel, 'crown', [-0.28, 0.90, -0.28], 'dark');
  add('c06-cantilever-curtain-mullions', overMullions, mullionSilver, 'crown', [-0.26, 0.88, -0.26]);
  const overFineMesh = add('c06-overhang-glazing-grid', overFine, mullionSilver, 'crown', [-0.26, 0.88, -0.26]);
  if (overFineMesh) Object.assign(overFineMesh.userData, { storeys: 13, baysPerColumn: 6 });

  add('c07-overhang-soffit-paneling', soffitPanels, soffitGlazing, 'crown', [-0.25, 0.78, -0.25], 'glazing');
  const soffitGridMesh = add('c07-overhang-soffit-panel-grid', soffitPanelGrid, mullionSilver, 'crown', [-0.25, 0.78, -0.25]);
  if (soffitGridMesh) soffitGridMesh.userData.panelSpacingM = soffitStep * 40;
  add('c07-overhang-soffit-truss-belly', overBelly, overhangUnder, 'crown', [-0.25, 0.78, -0.25], 'dark');

  add('c08-continuous-sloped-roof', roofDeckGeos, podiumRoof, 'crown', [-0.15, 0.98, -0.15], 'stone');
  add('c08-rooftop-helipad-deck', helipadDeckGeos, louverDark, 'crown', [0.15, 1.05, -0.15], 'dark');
  add('c08-rooftop-helipad-marking', helipadMarkGeos, dishWhite, 'crown', [0.15, 1.05, -0.15], 'stone');
  add('c08-rooftop-parapet-and-helipad-frame', crownDetailGeos, diagridSteel, 'crown', [0.0, 1.02, 0.0], 'dark');

  ctx.registerNightGlow(curtainGlass, 0xe8c796, 0.42, 0);
  ctx.registerNightGlow(oculusGlass, 0xa8e0ff, 1.15, 0.10);
}
