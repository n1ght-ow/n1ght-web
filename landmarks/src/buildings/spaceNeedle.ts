import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, lathe, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 39. SPACE NEEDLE · SEATTLE (太空针塔)
 * Built 1961-62 (John Graham & Co., Victor Steinbrueck, John Minasian), modernized 2018
 * (Century Project, Olson Kundig) and with the 2000 glass "nautilus" arrival pavilion
 * (Callison / KPFF; opened May 2000).
 *
 * Reality anchors (see artifacts/landmarks/local/fidelity-20261218/space-needle/audit.md):
 * - 184.4 m (605 ft) to the lightning-rod tip; 42.1 m (138 ft) saucer; deck at 158.5 m (520 ft);
 *   The Loupe rotating glass floor at 152.4 m (500 ft); pinched waist at 113.7 m (373 ft).
 * - A05/A06: three pairs of curved main columns, each two trihedral tubes made from three
 *   36 in wide-flange beams (18 beams) with diaphragms. The mesh uses six solid strips as an
 *   LOD approximation; the trihedral tubes/beams/diaphragms are not built (:18/:19/:20 deferred).
 *   The strips flare only slightly above the waist (photo silhouette 9.6 m wide at the waist,
 *   18.3 m just below the saucer) and split into two arms above ~126.5 m, opening the tall
 *   lens-shaped slot visible in the reference photo. The X-lacing belongs to the independent
 *   central core, not to the legs.
 * - 2018 Century Project: 48 exterior glass barrier panels, each 7 ft x 11 ft and leaning
 *   outwards by 11° (48 x 7 ft -> a 53.5 ft radius ring, i.e. 0.775 of the 138 ft saucer
 *   radius). 24 tilted "Skyriser" glass benches are fixed to alternating barrier panels.
 * - 48 radial ribs / sunburst under the saucer belly, narrower than the rim.
 * - Halo roof with 25 lightning rods; small glazed elevator penthouse drum and a rooftop
 *   glass railing above the halo. The pagoda roof and halo are Astronaut White again since
 *   the May 2023 repaint (the repo photo, taken 2022-23, still shows the Galaxy Gold coating).
 * - Bottom: two-storey 15,000 sq ft glass pavilion, outer wall flares outward at the bottom,
 *   inner wall is a truncated cone; a ~1:22 ramp with 57'9" inside radius spirals up; roof
 *   braced by 1 in diagonal steel rods; dark gray steel frame (distinct from the white tower).
 *
 * Scale: 184.4 m -> 7.376 world units (UNIT = 0.04 -> 25 m = 1.0 u).
 */
const UNIT = 0.04;
const TOTAL_H = 184.4 * UNIT; // 7.376
const WAIST_Y = 113.7 * UNIT; // 4.548
const DECK_Y = 158.5 * UNIT; // 6.340 (leg/core reference)
const OBS_DECK_TOP_Y = 158.496 * UNIT; // 520 ft observation-deck top (6.33984)
const LOUPE_FLOOR_Y = 152.4 * UNIT; // 500 ft The Loupe rotating glass floor top (6.096)
const RAMP_INNER_RADIUS = 57.75 * 0.3048 * UNIT; // 57 ft 9 in = 17.6022 m
const ROOF_ROD_DIAMETER = 0.0254 * UNIT; // 1 in = 0.0254 m
const SAUCER_R = (42.1 / 2) * UNIT; // 0.842
const LEG_TOP_Y = DECK_Y - 0.28;
const LEG_FORK_Y = 126.5 * UNIT; // 5.06: the paired LOD strips fork into two arms here

// 2018 barrier glass: 48 panels, each 7 ft wide x 11 ft high, leaning outward 11°.
// 48 panels x 7 ft = 336 ft circumference -> 53.5 ft ring radius (16.3 m).
const BARRIER_PANEL_COUNT = 48;
const BARRIER_PANEL_WIDTH_FT = 7;
const BARRIER_PANEL_HEIGHT_FT = 11;
const BARRIER_TILT_DEG = 11;
const BARRIER_BASE_R = ((BARRIER_PANEL_COUNT * BARRIER_PANEL_WIDTH_FT * 0.3048) / (2 * Math.PI)) * UNIT;
const BARRIER_H = BARRIER_PANEL_HEIGHT_FT * 0.3048 * UNIT;
const BARRIER_TOP_R = BARRIER_BASE_R + BARRIER_H * Math.tan(THREE.MathUtils.degToRad(BARRIER_TILT_DEG));
const SKYRISER_COUNT = 24; // official: 24 tilted Skyrisers, on alternating barrier panels
const UNDERBELLY_RIB_COUNT = 48; // counted on needle-full.jpg (~23 visible on the near half)
const LIGHTNING_ROD_COUNT = 25;

type Batch = THREE.BufferGeometry[];

/**
 * Centre-line radius of one leg pair. Measured off the reference photo silhouette:
 * waist ≈ 9.6 m wide, ≈ 18.3 m wide just under the saucer. The previous model used
 * radius 0.58 u at the saucer (≈ 38 m wide) and a 16.5 m waist — far too splayed.
 */
function legRadiusAtY(y: number): number {
  if (y <= WAIST_Y) {
    const t = y / WAIST_Y;
    return 0.150 + 0.52 * Math.pow(1 - t, 1.8);
  }
  const u = Math.min(1, (y - WAIST_Y) / (LEG_TOP_Y - WAIST_Y));
  return 0.150 + 0.18 * Math.pow(u, 1.8);
}

/**
 * Half of the azimuthal gap between the two LOD strips of a pair. Below the fork the
 * two strips sit side by side; above it
 * they peel apart and leave the elongated lens-shaped opening of the real tower.
 */
function legPairHalfAngleAtY(y: number): number {
  if (y <= LEG_FORK_Y) return 0.022;
  const u = Math.min(1, (y - LEG_FORK_Y) / (LEG_TOP_Y - LEG_FORK_Y));
  // The lens opens quickly above the fork: at 145 m the pair is ~60° apart (photo ratio).
  return 0.022 + 0.5 * Math.pow(u, 0.8);
}

/**
 * Tapered rectangular rib: the same 12-triangle box topology as bar() (merged
 * batches and the fidelity triangle counts stay unchanged), but the tangential
 * width grows from dA to dB along the path. The reference underbelly shows
 * wedge-shaped sunburst gussets that widen towards the rim, not equal bars.
 */
function taperedRib(a: Point, b: Point, thickness: number, dA: number, dB: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(a[0], a[1], a[2]);
  const to = new THREE.Vector3(b[0], b[1], b[2]).sub(from);
  const length = to.length();
  if (length < 1e-6) return new THREE.BoxGeometry(thickness, 0.001, dA).translate(a[0], a[1], a[2]);
  const dir = to.clone().multiplyScalar(1 / length);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const g = new THREE.BoxGeometry(thickness, length, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, pos.getZ(i) * (pos.getY(i) < 0 ? dA : dB));
  }
  g.computeVertexNormals();
  g.applyMatrix4(
    new THREE.Matrix4().compose(from.clone().addScaledVector(to, 0.5), quat, new THREE.Vector3(1, 1, 1)),
  );
  return g;
}

export function buildSpaceNeedle(ctx: ArchitectureBuilderContext) {
  const astronautWhite = stone(ctx, 0xedeae2, 0.36, 0.24, 'wroughtIron');
  const steelFrame = stone(ctx, 0xcfd4d8, 0.32, 0.58, 'brushedMetal');
  const darkCore = stone(ctx, 0x454d56, 0.56, 0.38, 'wroughtIron');
  const darkTrim = stone(ctx, 0x242b34, 0.40, 0.58, 'wroughtIron');
  const glassObs = stone(ctx, 0x5c829a, 0.12, 0.30, 'architecturalGlass');
  const observationBarrier = stone(ctx, 0x92bccd, 0.16, 0.05, 'architecturalGlass');
  observationBarrier.transparent = true;
  observationBarrier.opacity = 0.5;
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
    userData?: Record<string, unknown>,
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) {
      mesh.name = `space-needle:${name}`;
      if (userData) Object.assign(mesh.userData, userData);
    }
    return mesh;
  };

  // ── 1. Ground plaza & the 2000 two-storey glass "nautilus" pavilion ──
  // 15,000 sq ft, outer wall leans outward at the bottom, inner wall is a truncated cone,
  // a ramp with a 57'-9" inside radius spirals up at ~1:22, light steel roof rods.
  const baseGeos: Batch = [];
  const baseGlass: Batch = [];
  const baseTrim: Batch = [];
  const canopyGeos: Batch = [];
  const roofRodGeos: Batch = [];
  const rampGeos: Batch = [];

  baseGeos.push(cylinder(1.22, 1.20, 0.05, 0, 0, 0, 48));
  baseGeos.push(cylinder(1.14, 1.12, 0.05, 0, 0.05, 0, 48));
  // Two-storey outer glass wall: wider at the ground (1.05 u) than at the roof (0.92 u).
  baseGlass.push(cylinder(1.05, 0.985, 0.16, 0, 0.10, 0, 48));
  baseGeos.push(cylinder(1.065, 1.06, 0.022, 0, 0.26, 0, 48));
  baseGlass.push(cylinder(0.985, 0.92, 0.17, 0, 0.282, 0, 48));
  // Inner wall: truncated cone leaning toward the tower axis. Its base is aligned with
  // the ramp's inner radius (17.602 m) so the lowered ramp edge does not cut the glass.
  const innerConeShift = 0.72 - RAMP_INNER_RADIUS;
  baseGlass.push(cylinder(RAMP_INNER_RADIUS, 0.64 - innerConeShift, 0.38, 0, 0.10, 0, 48));
  // Cantilevered glass/metal pavilion roof.
  baseGeos.push(cylinder(0.99, 0.97, 0.05, 0, 0.452, 0, 48));
  baseTrim.push(cylinder(1.005, 1.005, 0.018, 0, 0.496, 0, 48));

  // 48 dark gray steel mullions on each storey, following the sloped glass wall.
  for (let m = 0; m < 48; m++) {
    const a = (m / 48) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    baseTrim.push(bar([cx * 1.05, 0.10, cz * 1.05], [cx * 0.985, 0.26, cz * 0.985], 0.014, 0.018));
    baseTrim.push(bar([cx * 0.985, 0.282, cz * 0.985], [cx * 0.92, 0.452, cz * 0.92], 0.014, 0.018));
  }
  baseTrim.push(cylinder(1.05, 1.05, 0.012, 0, 0.18, 0, 48));
  baseTrim.push(cylinder(0.96, 0.96, 0.012, 0, 0.36, 0, 48));

  // Spiralling entry ramp: 57'-9" (17.6022 m = 0.704088 u) inside radius, one turn at 1:22.
  const rampSegments = 72;
  const rampInner = RAMP_INNER_RADIUS;
  const rampOuter = 1.0;
  const rampRise = (2 * Math.PI * ((rampInner + rampOuter) / 2)) / 22;
  for (let i = 0; i < rampSegments; i++) {
    const a0 = (i / rampSegments) * Math.PI * 2;
    const a1 = ((i + 1) / rampSegments) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const rMid = (rampInner + rampOuter) / 2;
    const y0 = 0.115 + (i / rampSegments) * rampRise;
    const y1 = 0.115 + ((i + 1) / rampSegments) * rampRise;
    const chord = 2 * rMid * Math.sin((a1 - a0) / 2);
    const g = new THREE.BoxGeometry(chord + 0.012, 0.012, rampOuter - rampInner);
    g.rotateZ(Math.atan2(y1 - y0, chord));
    // Align local Z (ramp depth) with the radial direction at am: Three.js Y-rotation
    // maps local Z to (sin(theta), 0, cos(theta)); theta = pi/2 - am is radial at am.
    g.rotateY(Math.PI / 2 - am);
    g.translate(Math.cos(am) * rMid, (y0 + y1) / 2, Math.sin(am) * rMid);
    rampGeos.push(g);
  }

  // 1 in (25.4 mm) diagonal roof rods: 24 half-bay diagonals, modelled as square LOD bars.
  // They remain inside the solid top trim disc; A07 gives no roof build-up, so the
  // visibility limitation is recorded rather than inventing a glass roof (:8 limits).
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2 / 24) * 0.5;
    roofRodGeos.push(
      bar(
        [Math.cos(a0) * 0.75, 0.505, Math.sin(a0) * 0.75],
        [Math.cos(a1) * 0.95, 0.505, Math.sin(a1) * 0.95],
        ROOF_ROD_DIAMETER,
        ROOF_ROD_DIAMETER,
      ),
    );
  }

  // Curved entrance canopy and portal on the +Z approach.
  canopyGeos.push(box(0.62, 0.036, 0.30, 0, 0.36, 1.17));
  for (const sx of [-0.25, 0.25]) {
    canopyGeos.push(cylinder(0.014, 0.014, 0.26, sx, 0.10, 1.28, 8));
  }
  canopyGeos.push(box(0.50, 0.035, 0.05, 0, 0.40, 1.035));
  for (const sx of [-0.22, 0.22]) {
    canopyGeos.push(box(0.035, 0.30, 0.05, sx, 0.25, 1.035));
  }

  add('c01-plaza-and-base-pavilion', baseGeos, plazaConcrete, 'foundation', [0, -0.45, 0], 'stone', {
    pavilionStoreyCount: 2,
    pavilionOuterRadiusMetres: 26.25,
  });
  add('c01-pavilion-mullions', baseTrim, darkTrim, 'foundation', [0, -0.38, 0], 'dark');
  add('c01-pavilion-roof-diagonal-rods', roofRodGeos, steelFrame, 'foundation', [0, -0.3, 0], 'accent', {
    diagonalRodCount: 24,
    rodDiameterInches: 1,
  });
  add('c01-spiral-entry-ramp', rampGeos, plazaConcrete, 'foundation', [0, -0.3, 0], 'stone', {
    rampTurns: 1,
    rampInsideRadiusMetres: 17.602,
  });
  add('c01-entrance-canopy', canopyGeos, plazaConcrete, 'foundation', [0, -0.3, 0], 'stone');
  ctx.registerNightGlow(glassObs, 0xffd28a, 1.05, 0.06);
  add('c01-pavilion-glazing', baseGlass, glassObs, 'foundation', [0, -0.35, 0], 'glazing', {
    pavilionStoreyCount: 2,
    innerConeInsideRadiusMetres: 17.602,
  });

  // ── 2. Open-lattice central steel elevator core & 3 panoramic glass elevator capsules ──
  const coreGeos: Batch = [];
  const elevGlass: Batch = [];
  const elevTrim: Batch = [];

  const coreTopY = DECK_Y - 0.22;
  // 1962 central core (A06): three vertical bridge-like steel trusses on the
  // alternate faces (az 60/180/300), tied by short horizontal pieces on the other
  // three faces (az 0/120/240) into a six-sided shape. The three outward elevators
  // run on the outer faces of the three trusses; the centre is an 11 ft hollow hexagon.
  const coreFloors = 16;
  const coreInnerClear = (11 * 0.3048 / 2) * UNIT; // 1.6764 m inscribed clear radius
  const innerChordThickness = 0.018;
  const innerVertexThickness = 0.022;
  const outerFaceInset = 0.011; // keep the truss outer face inside the old envelope face
  // The bar is a square section rotated in the radial-vertical plane, so its worst-case
  // radial half-extent (≈0.0104 u) exceeds half the 0.018 u chord; offset the inner
  // boundary centerline by 0.0105 u so the clear inscribed radius remains 1.6764 m.
  const innerBoundaryOffset = 0.0105;
  const innerVertexRadius = (coreInnerClear + innerBoundaryOffset) / Math.cos(Math.PI / 6);
  const trussFaceCenters = [Math.PI / 3, Math.PI, (5 * Math.PI) / 3];
  const allFaceCenters = [0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI, (4 * Math.PI) / 3, (5 * Math.PI) / 3];
  const outerCornerAngles = allFaceCenters.map((c) => c + Math.PI / 6);
  const outerRadiusAt = (y: number) => {
    const t = THREE.MathUtils.clamp((y - 0.10) / (coreTopY - 0.10), 0, 1);
    return THREE.MathUtils.lerp(0.168, 0.142, t);
  };
  const hexPoint = (angle: number, radius: number, y: number): Point => [
    Math.cos(angle) * radius,
    y,
    Math.sin(angle) * radius,
  ];
  const insetFacePoint = (faceCenter: number, angle: number, radius: number, y: number): Point => {
    const p = hexPoint(angle, radius, y);
    return [p[0] - Math.cos(faceCenter) * outerFaceInset, y, p[2] - Math.sin(faceCenter) * outerFaceInset];
  };
  for (let f = 0; f < coreFloors; f++) {
    const t0 = f / coreFloors;
    const t1 = (f + 1) / coreFloors;
    const y0 = THREE.MathUtils.lerp(0.10, coreTopY, t0);
    const y1 = THREE.MathUtils.lerp(0.10, coreTopY, t1);
    const r0 = outerRadiusAt(y0);
    const r1 = outerRadiusAt(y1);

    // 6 outer + 6 inner verticals, on the corners of the outer/inner hexagons.
    for (const a of outerCornerAngles) {
      coreGeos.push(bar(hexPoint(a, r0, y0), hexPoint(a, r1, y1), 0.022, 0.022));
      coreGeos.push(
        bar(
          hexPoint(a, innerVertexRadius, y0),
          hexPoint(a, innerVertexRadius, y1),
          innerVertexThickness,
          innerVertexThickness,
        ),
      );
    }

    // Horizontal chords at the top of each bay: outer and inner on all six faces.
    // The 3 tie faces (0/120/240) only get these short horizontal pieces; no diagonals.
    for (const c of allFaceCenters) {
      const left = c - Math.PI / 6;
      const right = c + Math.PI / 6;
      coreGeos.push(bar(insetFacePoint(c, left, r1, y1), insetFacePoint(c, right, r1, y1), 0.018, 0.018));
      coreGeos.push(bar(hexPoint(left, innerVertexRadius, y1), hexPoint(right, innerVertexRadius, y1), innerChordThickness, innerChordThickness));
    }

    // 3 vertical trusses: outer/inner X-bracing, radial end struts and one depth
    // diagonal per bay (alternating ends).
    for (const c of trussFaceCenters) {
      const left = c - Math.PI / 6;
      const right = c + Math.PI / 6;
      const ol0 = insetFacePoint(c, left, r0, y0);
      const or0 = insetFacePoint(c, right, r0, y0);
      const ol1 = insetFacePoint(c, left, r1, y1);
      const or1 = insetFacePoint(c, right, r1, y1);
      const il0 = hexPoint(left, innerVertexRadius, y0);
      const ir0 = hexPoint(right, innerVertexRadius, y0);
      const il1 = hexPoint(left, innerVertexRadius, y1);
      const ir1 = hexPoint(right, innerVertexRadius, y1);
      coreGeos.push(bar(ol0, or1, 0.011, 0.011));
      coreGeos.push(bar(or0, ol1, 0.011, 0.011));
      coreGeos.push(bar(il0, ir1, 0.011, 0.011));
      coreGeos.push(bar(ir0, il1, 0.011, 0.011));
      coreGeos.push(bar(il1, hexPoint(left, r1, y1), 0.014, 0.016));
      coreGeos.push(bar(ir1, hexPoint(right, r1, y1), 0.014, 0.016));
      if (f % 2 === 0) {
        coreGeos.push(bar(il0, hexPoint(left, r1, y1), 0.011, 0.011));
      } else {
        coreGeos.push(bar(ir0, hexPoint(right, r1, y1), 0.011, 0.011));
      }
    }
  }

  // 3 exterior twin-rail elevator tracks & panoramic capsules between the 3 leg pairs.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
    const tx = -Math.sin(a);
    const tz = Math.cos(a);
    for (const side of [-1, 1]) {
      const pBot: Point = [Math.cos(a) * 0.185 + tx * side * 0.032, 0.10, Math.sin(a) * 0.185 + tz * side * 0.032];
      const pTop: Point = [Math.cos(a) * 0.160 + tx * side * 0.028, coreTopY, Math.sin(a) * 0.160 + tz * side * 0.028];
      coreGeos.push(bar(pBot, pTop, 0.016, 0.020));
    }
    const capY = 1.55 + i * 1.48;
    const tCap = (capY - 0.10) / (coreTopY - 0.10);
    const rCap = THREE.MathUtils.lerp(0.205, 0.178, tCap);
    const cx = Math.cos(a) * rCap;
    const cz = Math.sin(a) * rCap;
    elevGlass.push(cylinder(0.056, 0.052, 0.16, cx, capY, cz, 12));
    elevTrim.push(cylinder(0.062, 0.044, 0.042, cx, capY + 0.16, cz, 12));
    elevTrim.push(cylinder(0.044, 0.062, 0.042, cx, capY - 0.042, cz, 12));
    elevTrim.push(cylinder(0.060, 0.060, 0.014, cx, capY + 0.075, cz, 12));
  }

  add('c02-central-elevator-core', coreGeos, darkCore, 'structure', [0, 0, 0], 'stone', {
    coreTrussCount: 3,
    connectorFaceCount: 3,
    hollowCoreInscribedDiameterMetres: 3.353,
    elevatorTrackCount: 3,
  });
  add('c02-elevator-capsule-frames', elevTrim, steelFrame, 'structure', [0, 0.08, 0], 'accent');
  add('c02-elevator-capsules', elevGlass, glassObs, 'structure', [0, 0.1, 0], 'glazing', {
    panoramicElevatorCount: 3,
  });

  // ── 3. Three paired sweeping legs (LOD solid strips; trihedral tubes not modelled) ──
  const legsGeos: Batch = [];
  const seamGeos: Batch = [];
  const boltGeos: Batch = [];
  const legTopY = LEG_TOP_Y;
  const segs = 44;

  for (let leg = 0; leg < 3; leg++) {
    const baseAng = (leg / 3) * Math.PI * 2;
    const pairPoint = (y: number, side: -1 | 1): Point => {
      const r = legRadiusAtY(y);
      const a = baseAng + side * legPairHalfAngleAtY(y);
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };

    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const y0 = THREE.MathUtils.lerp(0.08, legTopY, t0);
      const y1 = THREE.MathUtils.lerp(0.08, legTopY, t1);
      const thick = THREE.MathUtils.lerp(0.100, 0.074, t0);
      for (const side of [-1, 1] as const) {
        legsGeos.push(bar(pairPoint(y0, side), pairPoint(y1, side), thick, thick * 1.30));
      }
    }

    // LOD surface strips on the outer face of each blade-like strip. A05/A06 describe
    // six trihedral tubes of three 36 in beams (18 beams) with diaphragms; the tube
    // geometry and the actual weld-seam count are not verified here (:18/:19/:20/:24).
    // The mesh name c03-leg-longitudinal-weld-seams is a legacy identifier only.
    for (const side of [-1, 1] as const) {
      for (let s = 0; s < 12; s++) {
        const y0 = THREE.MathUtils.lerp(0.10, legTopY, s / 12);
        const y1 = THREE.MathUtils.lerp(0.10, legTopY, (s + 1) / 12);
        const t0 = (y0 - 0.08) / (legTopY - 0.08);
        const t1 = (y1 - 0.08) / (legTopY - 0.08);
        const r0 = legRadiusAtY(y0) + THREE.MathUtils.lerp(0.100, 0.074, t0) * 0.65 + 0.004;
        const r1 = legRadiusAtY(y1) + THREE.MathUtils.lerp(0.100, 0.074, t1) * 0.65 + 0.004;
        const a0 = baseAng + side * legPairHalfAngleAtY(y0);
        const a1 = baseAng + side * legPairHalfAngleAtY(y1);
        seamGeos.push(
          bar(
            [Math.cos(a0) * r0, y0, Math.sin(a0) * r0],
            [Math.cos(a1) * r1, y1, Math.sin(a1) * r1],
            0.012,
            0.012,
          ),
        );
      }
    }

    // 24 anchor bolts around each leg foot -> 72 total (4 in. diameter; length unresolved, see :29).
    const footR = legRadiusAtY(0.10);
    for (let b = 0; b < 24; b++) {
      const row = Math.floor(b / 4);
      const col = b % 4;
      const a = baseAng + ((col - 1.5) * 0.05) / footR;
      const rr = footR + (row - 2.5) * 0.034;
      boltGeos.push(cylinder(0.002032, 0.002032, 0.05, Math.cos(a) * rr, 0.075, Math.sin(a) * rr, 6));
    }
  }

  add('c03-paired-tripod-steel-legs', legsGeos, astronautWhite, 'structure', [0, 0.15, 0], 'stone', {
    legPairCount: 3,
    legTubeCount: 6,
    forkAltitudeMetres: 126.5,
    waistAltitudeMetres: 113.7,
  });
  add('c03-leg-longitudinal-weld-seams', seamGeos, steelFrame, 'structure', [0, 0.15, 0], 'accent', {
    lodSurfaceStripCount: 6,
  });
  add('c04-leg-anchor-bolts', boltGeos, darkTrim, 'structure', [0, 0.06, 0], 'dark', {
    anchorBoltCount: 72,
  });

  // ── 4. Top-house saucer (42.1 m): Loupe ring, 2018 glass deck, halo roof & glazed crown ──
  const saucerShell: Batch = [];
  const ribGeos: Batch = [];
  const saucerHalo: Batch = [];
  const saucerGlass: Batch = [];
  const saucerTrim: Batch = [];
  const saucerBarrier: Batch = [];
  const benchGeos: Batch = [];
  const lightningGeos: Batch = [];
  const drumGlassGeos: Batch = [];
  const rooftopRailGlass: Batch = [];
  const drumTrim: Batch = [];

  // Sculpted underbelly dish: widest at ~0.90 R (photo), not a second full-width saucer.
  // The dish is compressed vertically between its existing 147.5 m bottom and the
  // confirmed 500 ft Loupe floor (152.4 m, y=6.096); radii stay unchanged so the saucer
  // keeps its 42.1 m silhouette while the 520 ft deck is restored to 158.496 m.
  const underbellyBaseY = 5.90;
  const underbellyTopY = LOUPE_FLOOR_Y - 0.012; // 6.084, under the frit/Loupe floor ring
  const underbellyScale = (underbellyTopY - underbellyBaseY) / 0.352; // old profile span
  const underbellyProfile: Plan[] = [
    [0.22, 0.0],
    [0.5, 0.08 * underbellyScale],
    [0.66, 0.17 * underbellyScale],
    [SAUCER_R * 0.82, 0.265 * underbellyScale],
    [SAUCER_R * 0.9, 0.335 * underbellyScale],
    [SAUCER_R * 0.86, 0.352 * underbellyScale],
    [0.22, 0.0],
  ];
  saucerShell.push(lathe(underbellyProfile, 0, underbellyBaseY, 0, 48));
  // 48 radial sunburst ribs under the saucer belly.
  const ribDepths = [0.010, 0.013, 0.016, 0.019, 0.023, 0.027];
  for (let r = 0; r < UNDERBELLY_RIB_COUNT; r++) {
    const a = (r / UNDERBELLY_RIB_COUNT) * Math.PI * 2;
    for (let k = 0; k < underbellyProfile.length - 2; k++) {
      const underside = ([radius, offset]: Plan): Point => [
        Math.cos(a) * radius,
        underbellyBaseY + offset,
        Math.sin(a) * radius,
      ];
      ribGeos.push(
        taperedRib(
          underside(underbellyProfile[k]),
          underside(underbellyProfile[k + 1]),
          0.012,
          ribDepths[k],
          ribDepths[k + 1],
        ),
      );
    }
  }
  // Frit-pattern soffit glass ring (opaque from below) between the underbelly and the rim.
  // The 2018 fact sheet's 10 Loupe glass layers include 4 lower soffit layers with a frit
  // exterior finish: this ring is glass, not part of the white painted shell.
  saucerGlass.push(
    lathe(
      [
        [SAUCER_R * 0.86, 0.0],
        [SAUCER_R * 0.985, 0.0],
        [SAUCER_R * 0.985, 0.012],
        [SAUCER_R * 0.86, 0.012],
        [SAUCER_R * 0.86, 0.0],
      ],
      0,
      LOUPE_FLOOR_Y - 0.012,
      0,
      48,
    ),
  );

  // 500 ft The Loupe rotating glass floor: a horizontal glass ring at 152.4 m; the
  // central core passes through its opening (0.22 u = 5.5 m radius; the core's actual
  // max radius is about 0.2006 u, leaving positive clearance). Measurement surface = top.
  saucerGlass.push(
    lathe(
      [
        [0.22, 0.0],
        [SAUCER_R * 0.86, 0.0],
        [SAUCER_R * 0.86, 0.012],
        [0.22, 0.012],
        [0.22, 0.0],
      ],
      0,
      LOUPE_FLOOR_Y - 0.012,
      0,
      48,
    ),
  );

  // The Loupe glass band is the widest ring of the saucer, from the 500 ft floor up to
  // the 520 ft deck slab (top of band = bottom of the white lip).
  const loupeY0 = LOUPE_FLOOR_Y;
  const loupeY1 = OBS_DECK_TOP_Y - 0.052;
  // Open-ended (no end caps): the old cylinder helper's caps closed the core hole at
  // 6.096 u and added a hidden solid disc at 6.28784 u (D5).
  saucerGlass.push(
    new THREE.CylinderGeometry(SAUCER_R * 1.0, SAUCER_R * 0.972, loupeY1 - loupeY0, 48, 1, true).translate(
      0,
      (loupeY0 + loupeY1) / 2,
      0,
    ),
  );
  for (let m = 0; m < 48; m++) {
    const a = (m / 48) * Math.PI * 2;
    saucerTrim.push(
      bar(
        [Math.cos(a) * SAUCER_R * 0.972, loupeY0, Math.sin(a) * SAUCER_R * 0.972],
        [Math.cos(a) * SAUCER_R * 1.0, loupeY1, Math.sin(a) * SAUCER_R * 1.0],
        0.010,
        0.014,
      ),
    );
  }
  // White lip and walkable terrace disc over the Loupe band; deck top = 158.496 m.
  saucerShell.push(cylinder(SAUCER_R * 1.0, SAUCER_R * 1.0, 0.026, 0, loupeY1, 0, 48));
  const obsY0 = OBS_DECK_TOP_Y;
  // Continuous 520 ft deck (full disc, not only an outer ring): it carries the 0.70–0.745R
  // interior glazing, the 0.775R leaning barrier with its shoes and the Skyrisers.
  saucerShell.push(cylinder(SAUCER_R * 0.995, SAUCER_R * 0.995, 0.026, 0, loupeY1 + 0.026, 0, 48));

  // The enclosed 520 ft observation glazing behind the freestanding outer barrier.
  const obsY1 = obsY0 + BARRIER_H;
  // Also open-ended: a glazing cylinder's caps would be hidden solid discs over r<0.20 u.
  saucerGlass.push(
    new THREE.CylinderGeometry(SAUCER_R * 0.745, SAUCER_R * 0.70, obsY1 - obsY0, 48, 1, true).translate(
      0,
      (obsY0 + obsY1) / 2,
      0,
    ),
  );

  // 48 outward-canting frameless barrier panels (7 ft x 11 ft, 11°) with no vertical framing.
  saucerBarrier.push(
    new THREE.CylinderGeometry(BARRIER_TOP_R, BARRIER_BASE_R, BARRIER_H, 48, 1, true).translate(
      0,
      obsY0 + BARRIER_H / 2,
      0,
    ),
  );
  const barrierLean = Math.tan(THREE.MathUtils.degToRad(BARRIER_TILT_DEG));
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    if (i % 2 === 0) {
      // Every 2nd interior glass bay has a slim structural fin.
      saucerTrim.push(
        bar(
          [Math.cos(a) * SAUCER_R * 0.70, obsY0, Math.sin(a) * SAUCER_R * 0.70],
          [Math.cos(a) * SAUCER_R * 0.745, obsY1, Math.sin(a) * SAUCER_R * 0.745],
          0.014,
          0.020,
        ),
      );
      // 24 tilted Skyriser benches, affixed to the alternating barrier panels.
      // They occupy only the open-air strip between the interior glazing (0.745R) and
      // the barrier: a 0.024 u (0.6 m) deep seat, not a 1.5 m slab piercing both skins.
      const benchR = BARRIER_BASE_R - 0.006;
      benchGeos.push(
        new THREE.BoxGeometry(0.108, 0.018, 0.024)
          .rotateX(0.20)
          .rotateY(-a + Math.PI / 2)
          .translate(Math.cos(a) * benchR, obsY0 + 0.050, Math.sin(a) * benchR),
      );
    }
    // Small stainless base shoe for each frameless barrier panel.
    saucerTrim.push(
      bar(
        [Math.cos(a) * BARRIER_BASE_R, obsY0, Math.sin(a) * BARRIER_BASE_R],
        [
          Math.cos(a) * (BARRIER_BASE_R + barrierLean * 0.035),
          obsY0 + 0.035,
          Math.sin(a) * (BARRIER_BASE_R + barrierLean * 0.035),
        ],
        0.008,
        0.012,
      ),
    );
  }

  // White roof ring + the distinct flared halo crown (not a full-width shallow dome).
  const crownProfile: Plan[] = [
    [SAUCER_R * 0.8, 0.0],
    [SAUCER_R * 0.8, 0.02],
    [SAUCER_R * 0.58, 0.05],
    [SAUCER_R * 0.44, 0.064],
    [SAUCER_R * 0.44, 0.078],
    [SAUCER_R * 0.465, 0.105],
    [SAUCER_R * 0.48, 0.132],
    [SAUCER_R * 0.48, 0.148],
    [SAUCER_R * 0.43, 0.168],
    [SAUCER_R * 0.33, 0.18],
    [SAUCER_R * 0.23, 0.184],
    [SAUCER_R * 0.23, 0.188],
  ];
  saucerHalo.push(lathe(crownProfile, 0, obsY1, 0, 48));
  // Close the annular joint between the 0.80 R halo rim and the leaning glass
  // barrier top. Without this 0.0044 u (≈11 cm) radial gap the whole crown
  // assembly floats above the observation deck.
  const haloJointRIn = SAUCER_R * 0.8 - 0.002;
  const haloJointROut = BARRIER_TOP_R + 0.002;
  saucerHalo.push(lathe(
    [
      [haloJointRIn, -0.002],
      [haloJointROut, -0.002],
      [haloJointROut, 0.008],
      [haloJointRIn, 0.008],
      [haloJointRIn, -0.002],
    ],
    0,
    obsY1,
    0,
    48,
  ));

  // Glazed "elevator penthouse" drum above the halo, with 16 mullions, a white cap,
  // and a small rooftop terrace enclosed by a glass railing (24 posts).
  const drumY0 = obsY1 + 0.188;
  const drumY1 = drumY0 + 0.07;
  drumGlassGeos.push(cylinder(SAUCER_R * 0.23, SAUCER_R * 0.23, 0.07, 0, drumY0, 0, 24));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    drumTrim.push(
      bar(
        [Math.cos(a) * SAUCER_R * 0.23, drumY0, Math.sin(a) * SAUCER_R * 0.23],
        [Math.cos(a) * SAUCER_R * 0.23, drumY1, Math.sin(a) * SAUCER_R * 0.23],
        0.008,
        0.010,
      ),
    );
  }
  drumTrim.push(cylinder(SAUCER_R * 0.245, SAUCER_R * 0.245, 0.012, 0, drumY1, 0, 24));
  saucerShell.push(cylinder(SAUCER_R * 0.25, SAUCER_R * 0.25, 0.012, 0, drumY1 + 0.006, 0, 32));
  const railR = SAUCER_R * 0.245;
  const railY0 = drumY1 + 0.018;
  const railH = 0.045;
  rooftopRailGlass.push(
    new THREE.CylinderGeometry(railR, railR, railH, 24, 1, true).translate(0, railY0 + railH / 2, 0),
  );
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    drumTrim.push(
      bar(
        [Math.cos(a) * railR, railY0, Math.sin(a) * railR],
        [Math.cos(a) * railR, railY0 + railH, Math.sin(a) * railR],
        0.005,
        0.006,
      ),
    );
  }
  drumTrim.push(cylinder(railR, railR, 0.006, 0, railY0 + railH, 0, 24));

  // 25 lightning rods on the roof edge, each with a small ball finial.
  const rodR = SAUCER_R * 0.78;
  const rodY0 = obsY1 + 0.024;
  for (let i = 0; i < LIGHTNING_ROD_COUNT; i++) {
    const a = (i / LIGHTNING_ROD_COUNT) * Math.PI * 2;
    const x = Math.cos(a) * rodR;
    const z = Math.sin(a) * rodR;
    lightningGeos.push(cylinder(0.006, 0.004, 0.038, x, rodY0, z, 6));
    lightningGeos.push(sphere(0.009, x, rodY0 + 0.044, z, 8, 6));
  }

  // ── 5. Multi-stage antenna spire and red aviation beacon, reaching 184.4 m ──
  const spireGeos: Batch = [];
  const beaconGeos: Batch = [];
  // The crown cap (c05) ends at drumY1 + 0.018; embed the spire foot 0.002 u
  // into it while keeping TOTAL_H fixed.
  const spireBaseY = drumY1 + 0.016;
  const spireH = TOTAL_H - spireBaseY;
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
  beaconGeos.push(sphere(0.016, 0, TOTAL_H - 0.016, 0, 10, 8));

  add('c05-top-house-saucer-shell', saucerShell, astronautWhite, 'crown', [0, 0.95, 0], 'stone', {
    saucerDiameterMetres: 42.1,
    whiteRoofSince: '2023-05',
  });
  add('c05-underbelly-sunburst-ribs', ribGeos, astronautWhite, 'crown', [0, 0.93, 0], 'stone', {
    underbellyRibCount: UNDERBELLY_RIB_COUNT,
    bellyDiameterRatio: 0.9,
  });
  add('c05-astronaut-white-halo-roof', saucerHalo, astronautWhite, 'crown', [0, 1.02, 0], 'stone', {
    haloMaxRadiusRatio: 0.48,
    currentPaint: 'Astronaut White',
  });
  add('c06-century-project-observation-glass', saucerGlass, glassObs, 'crown', [0, 0.98, 0], 'glazing', {
    observationDeckAltitudeMetres: 158.496,
    loupeAltitudeMetres: 152.4,
    loupeGlassLayers: 10,
    loupeRotationMinutes: 45,
  });
  add('c06-open-air-leaning-glass-barrier', saucerBarrier, observationBarrier, 'crown', [0, 0.98, 0], 'glazing', {
    panelCount: BARRIER_PANEL_COUNT,
    panelWidthFt: BARRIER_PANEL_WIDTH_FT,
    panelHeightFt: BARRIER_PANEL_HEIGHT_FT,
    leanDeg: BARRIER_TILT_DEG,
    frameless: true,
  });
  add('c06-skyriser-glass-benches', benchGeos, observationBarrier, 'crown', [0, 0.98, 0], 'glazing', {
    skyriserCount: SKYRISER_COUNT,
    attachedToAlternatingPanels: true,
  });
  add('c06-top-house-glazed-drum', drumGlassGeos, glassObs, 'crown', [0, 1.1, 0], 'glazing', {
    drumWindowCount: 16,
  });
  add('c06-rooftop-glass-railing', rooftopRailGlass, observationBarrier, 'crown', [0, 1.12, 0], 'glazing', {
    railingPostCount: 24,
  });
  add('c07-saucer-mullions-and-halo-trim', saucerTrim, darkTrim, 'crown', [0, 1.05, 0], 'dark');
  add('c07-crown-drum-mullions-and-rails', drumTrim, steelFrame, 'crown', [0, 1.12, 0], 'accent');
  add('c07-lightning-rod-finials', lightningGeos, steelFrame, 'crown', [0, 1.15, 0], 'accent', {
    lightningRodCount: LIGHTNING_ROD_COUNT,
  });
  add('c08-crown-antenna-spire', spireGeos, steelFrame, 'crown', [0, 1.55, 0], 'accent', {
    maintenanceGalleryCount: 3,
    antennaTipMetres: 184.4,
  });
  ctx.registerNightGlow(beaconRed, 0xff3b30, 1.6, 0.25);
  add('c08-aviation-warning-beacon', beaconGeos, beaconRed, 'crown', [0, 1.62, 0], 'accent');
}
