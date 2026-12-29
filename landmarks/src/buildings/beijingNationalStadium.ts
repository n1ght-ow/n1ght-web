import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, stone, type Point } from '../engine/architecturalGeometry';

/**
 * 35. BEIJING NATIONAL STADIUM · BIRD'S NEST (国家体育场「鸟巢」)
 * Herzog & de Meuron + Arup + China Architecture Design & Research Group (2008).
 * Authoritative Arup & Herzog & de Meuron dimensions:
 * - Elliptical plan: 333.0 m (N–S major axis) × 296.0 m (E–W minor axis)
 * - Saddle-shaped roofline: peaks at 69.2 m on the high shoulders, dips to 42.8 m at the ends
 * - Central open elliptical roof oculus: 185 m × 127 m exposing the terraced seating bowl,
 *   radial aisle stairs, recessed vomitory portals, a 400 m athletics track (9 lanes, 1.22 m,
 *   195 × 126 m outer footprint per the venue's official facility data) with lane markings
 *   & a 105 × 68 m football pitch
 * - The 24 primary supports are modelled as column trusses: the two inclined truss curves are
 *   the existing outer/inner chord planes, merging at a steel shoe on a pile cap; a short
 *   vertical diamond stub is added at each base (base zone only; the full-height diamond
 *   member is not modelled). Arup Journal p.20 describes the built supports as 24 three-limb
 *   column trusses; exact member paths and node details are not public.
 * - Oculus is framed by the documented 10 m deep steel truss ring (Arup / New Civil Engineer)
 * - Roof cladding (Arup Journal pp.36–37): single-layer tensioned ETFE (884 installed panels,
 *   CCTV 2007; Arup's ~1000 is kept as an approximate design figure) + a separate single-layer
 *   PTFE acoustic ceiling c. 13 m below. The outer panels are 884 schematic irregular 3–8-sided
 *   polygons, not inflated cushions.
 * - Roof trusses are documented as 12 m deep (Arup Journal p.20; A09); the inner chords here are
 *   deepened to that target. The bowl is 6 structurally independent sections with 200 mm joints.
 * - Outer red bowl is banded: 3 crimson seating bands separated by 2 pale concrete concourse
 *   belts, over a pale ground-level base wall pierced by 24 entrance portals
 * Scale: 333 m -> 7.992 world units (UNIT = 0.024 -> 100 m = 2.40 u).
 */
const UNIT = 0.024;
const RX_OUT = (333.0 / 2) * UNIT; // 3.996
const RZ_OUT = (296.0 / 2) * UNIT; // 3.552
const RX_OCULUS = (185.0 / 2) * UNIT; // 2.22
const RZ_OCULUS = (127.0 / 2) * UNIT; // 1.524
const PEAK_H = 69.2 * UNIT; // 1.6608
const LOW_H = 42.8 * UNIT; // 1.0272
const PLINTH_H = 0.14;
const WALL_HEIGHT = 0.72; // outer bowl wall rises this fraction of the saddle profile
const OCULUS_RING_DEPTH = 10.0 * UNIT; // documented 10 m deep ring truss around the opening

// Official venue data (n-s.cn): 9-lane 400 m track, 195 × 126 m overall, lane width 1.22 m;
// 105 × 68 m football pitch laid in a 110 × 72 m lawn tray.
const TRACK_RX = (195.0 / 2) * UNIT;
const TRACK_RZ = (126.0 / 2) * UNIT;
const TRACK_LANES = 9;
const TRACK_LANE_WIDTH = 1.22 * UNIT;
const GRASS_RX = (110.0 / 2) * UNIT;
const GRASS_RZ = (72.0 / 2) * UNIT;
const PITCH_HALF_X = (105.0 / 2) * UNIT;
const PITCH_HALF_Z = (68.0 / 2) * UNIT;

// ETFE outer skin: 884 installed panels (CCTV/Beijing Daily 2007-11-08; Arup's "around 1000"
// is kept as a design-article approximation). Single-layer tensioned membrane, no pillows.
const ETFE_INNER_S = 0.56;
const ETFE_OUTER_S = 0.99;
const ETFE_PANEL_SEED = 866; // 866 Voronoi cells + 17 corner splits + 1 quad split = 884 panels
const ETFE_PANEL_SEED_VALUE = 20261226;

// Inner acoustic membrane: Arup Journal pp.36–37 / A03 put a single PTFE ceiling about
// 13 m below the single-layer ETFE outer skin (not a cushion, not another ETFE layer).
const PTFE_DROP = 13.0 * UNIT; // 0.312 u
// Same 64 × 16 sampling as the outer ETFE grid so both membrane boundaries coincide
// (a coarser ceiling would leave pink wedges of the bowl visible along the roof rim).
const PTFE_RADIAL_PANELS = 64;
const PTFE_RINGS = 16;

// Bowl superstructure: 6 structurally independent sections, 200 mm expansion joints through
// every tier (Arup Journal pp.11, 32, 34). The joint azimuths are not published; they are
// spaced evenly here and the ribbon is drawn at the documented 200 mm width.
const BOWL_SEGMENT_COUNT = 6;
const BOWL_JOINT_ANGLE_OFFSET = Math.PI / 8;
const BOWL_JOINT_HALF_WIDTH = 0.0024; // 0.1 m half width; full line 0.2 m

// Documented roof-truss depth (Arup Journal p.20 "12 m deep plane trusses"; A09 12.0 m).
const TRUSS_DEPTH = 12.0 * UNIT; // 0.288 u
// Column truss base: the two inclined limbs merge at the shoe and reach the documented 12 m
// roof-truss depth by s = 4/14. This short taper keeps the inner chord above the shoe/pile cap.
const COLUMN_BASE_MERGE_SEGMENTS = 4;

// Outer bowl banding: 3 red bands interleaved with 2 pale concourse belts + ground base band.
const BASE_BAND_TOP = 0.2;
const LOWER_BELT = [0.38, 0.45] as const;
const UPPER_BELT = [0.64, 0.71] as const;
const RED_BAND_BOUNDS = [
  [BASE_BAND_TOP, LOWER_BELT[0]],
  [LOWER_BELT[1], UPPER_BELT[0]],
  [UPPER_BELT[1], 1.0],
] as const;

type Batch = THREE.BufferGeometry[];

function saddleHeight(theta: number) {
  const s = Math.sin(theta);
  return LOW_H + (PEAK_H - LOW_H) * (s * s);
}

function nestPoint(theta: number, s: number, scaleR = 1.0, yOffset = 0): Point {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const saddleH = saddleHeight(theta);

  if (s <= 0.55) {
    const t = s / 0.55;
    const bulge = 0.87 + 0.13 * Math.sin(t * Math.PI * 0.62);
    const rx = RX_OUT * bulge * scaleR;
    const rz = RZ_OUT * bulge * scaleR;
    const y = PLINTH_H + saddleH * Math.pow(t, 0.92) * 0.90 + yOffset;
    return [cos * rx, y, sin * rz];
  }
  const u = (s - 0.55) / 0.45;
  const rx = THREE.MathUtils.lerp(RX_OUT * 0.992, RX_OCULUS, u) * scaleR;
  const rz = THREE.MathUtils.lerp(RZ_OUT * 0.992, RZ_OCULUS, u) * scaleR;
  const roofArc = saddleH * (0.90 + 0.10 * Math.sin(u * Math.PI * 0.78));
  const y = PLINTH_H + roofArc + yOffset;
  return [cos * rx, y, sin * rz];
}

/**
 * Inner chord of a primary truss, placed to give a 12 m deep open-web truss where the
 * radial offset between chords leaves room for it. The plan projection keeps the old
 * 0.948 radial shrink; the vertical drop absorbs the rest of the documented depth.
 */
function trussInnerPoint(theta: number, s: number): Point {
  const outer = nestPoint(theta, s, 1.0);
  const plan = nestPoint(theta, s, 0.948);
  const radial = Math.hypot(outer[0] - plan[0], outer[2] - plan[2]);
  const drop = Math.sqrt(Math.max(TRUSS_DEPTH * TRUSS_DEPTH - radial * radial, 0));
  return [plan[0], outer[1] - drop, plan[2]];
}

/**
 * Inner chord of a column truss near its base. At s = 0 it starts at the merged base point;
 * over the first COLUMN_BASE_MERGE_SEGMENTS segments it blends into the standard 12 m-deep
 * inner chord. Without this taper the inner chord would pass through the plinth and pile cap.
 */
function columnInnerPoint(baseTheta: number, twist: number, s: number, archSteps: number): Point {
  const mergeS = COLUMN_BASE_MERGE_SEGMENTS / archSteps;
  if (s >= mergeS) return trussInnerPoint(baseTheta + twist * s, s);
  const t = s / mergeS;
  const t2 = t * t;
  const t3 = t2 * t;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  // f(0)=0, f(1)=1, f'(0)=3, f'(1)=1.6: fast initial rise, then joins the 12 m chord.
  const f = 3 * h10 + h01 + 1.6 * h11;
  const base = nestPoint(baseTheta, 0, 1.0);
  const merge = trussInnerPoint(baseTheta + twist * mergeS, mergeS);
  return [
    base[0] + (merge[0] - base[0]) * f,
    base[1] + (merge[1] - base[1]) * f,
    base[2] + (merge[2] - base[2]) * f,
  ];
}

// ── Deterministic schematic ETFE panel tessellation (884 irregular 3–8-gons) ──
function etfeRand(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function etfeSites(count: number): [number, number][] {
  const rnd = etfeRand(ETFE_PANEL_SEED_VALUE);
  const all: [number, number][] = [];
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 64; c++) {
      const u = ((c + 0.5 + (rnd() - 0.5) * 0.8) / 64) * Math.PI * 2;
      const v = ETFE_INNER_S + ((r + 0.5 + (rnd() - 0.5) * 0.8) / 16) * (ETFE_OUTER_S - ETFE_INNER_S);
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
      [0, ETFE_INNER_S],
      [width, ETFE_INNER_S],
      [width, ETFE_OUTER_S],
      [0, ETFE_OUTER_S],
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
  let quadSplit = false;
  const panels: number[][][] = [];
  for (const poly of split) {
    if (!quadSplit && poly.length === 4) {
      quadSplit = true;
      panels.push([poly[0], poly[1], poly[2]], [poly[0], poly[2], poly[3]]);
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

export function buildBeijingNationalStadium(ctx: ArchitectureBuilderContext) {
  const steelPrimary = stone(ctx, 0xb7b8b4, 0.42, 0.32, 'brushedMetal');
  const steelSecondary = stone(ctx, 0x8f9396, 0.48, 0.30, 'brushedMetal');
  const crimsonBowl = stone(ctx, 0x9c2624, 0.62, 0.04, 'plaster');
  const concreteTier = stone(ctx, 0xb8b2a8, 0.80, 0.02, 'masonry');
  const concourseConcrete = stone(ctx, 0xc6c1b6, 0.82, 0.02, 'masonry');
  const plazaGranite = stone(ctx, 0x85837d, 0.86, 0.03, 'masonry');
  const pitchGrass = stone(ctx, 0x457042, 0.88, 0.0, 'plaster');
  const trackRed = stone(ctx, 0x8c3a32, 0.82, 0.02, 'plaster');
  const fieldLines = stone(ctx, 0xeae6dc, 0.72, 0.0, 'plaster');
  const vomitoryDark = stone(ctx, 0x241d1c, 0.90, 0.0, 'masonry');
  const etfeMembrane = stone(ctx, 0xd9dfe2, 0.30, 0.06, 'architecturalGlass');
  etfeMembrane.transparent = true;
  etfeMembrane.opacity = 0.78;
  etfeMembrane.depthWrite = true;
  etfeMembrane.side = THREE.DoubleSide;
  const etfeSeamMat = stone(ctx, 0x8d949a, 0.52, 0.32, 'brushedMetal');
  etfeSeamMat.side = THREE.DoubleSide;
  const ptfeCeiling = stone(ctx, 0xe3dcca, 0.84, 0.01, 'plaster');
  ptfeCeiling.transparent = true;
  ptfeCeiling.opacity = 0.9;
  ptfeCeiling.depthWrite = true;
  ptfeCeiling.side = THREE.DoubleSide;
  // Dark recessed joints / vomitories are thin ribbons and need both faces to read from the bowl.
  vomitoryDark.side = THREE.DoubleSide;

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

  // ── 1. Elevated Olympic Green Granite Plinth, Radial Grand Stairs & 400 m Athletics Field ──
  const plinthGeos: Batch = [];
  const pitchGeos: Batch = [];
  const trackGeos: Batch = [];
  const lineGeos: Batch = [];
  const trackLineGeos: Batch = [];

  const baseCyl = cylinder(1.0, 0.985, PLINTH_H, 0, 0, 0, 56);
  baseCyl.scale(RX_OUT + 0.56, 1, RZ_OUT + 0.56);
  plinthGeos.push(baseCyl);

  // Stepped outer concourse terrace apron & 8 radial grand entrance staircases around the podium perimeter
  const apronCyl = cylinder(1.0, 1.0, 0.045, 0, 0, 0, 56);
  apronCyl.scale(RX_OUT + 0.72, 1, RZ_OUT + 0.72);
  plinthGeos.push(apronCyl);
  for (let st = 0; st < 8; st++) {
    const a = (st / 8) * Math.PI * 2 + Math.PI / 8;
    for (let step = 0; step < 3; step++) {
      const f = step / 3;
      const rScale = 1.0 + 0.145 + f * 0.04;
      const sx = Math.cos(a) * RX_OUT * rScale;
      const sz = Math.sin(a) * RZ_OUT * rScale;
      const sh = PLINTH_H * (1 - f * 0.30);
      plinthGeos.push(
        new THREE.BoxGeometry(0.14, sh, 0.56)
          .rotateY(-a)
          .translate(sx, sh * 0.5, sz),
      );
    }
  }

  // 400 m athletics track: 195 m × 126 m outer footprint (official venue data)
  const trackDisk = cylinder(1.0, 1.0, 0.04, 0, PLINTH_H, 0, 64);
  trackDisk.scale(TRACK_RX, 1, TRACK_RZ);
  trackGeos.push(trackDisk);

  // 110 m × 72 m lawn tray carrying the 105 m × 68 m football pitch
  const grassDisk = cylinder(1.0, 1.0, 0.05, 0, PLINTH_H + 0.008, 0, 48);
  grassDisk.scale(GRASS_RX, 1, GRASS_RZ);
  pitchGeos.push(grassDisk);

  // Nine 400 m lanes (1.22 m each): draw the 10 lane boundary rings (outer edge + 9 lanes)
  const trackLineY = PLINTH_H + 0.044;
  for (let lane = 0; lane <= TRACK_LANES; lane++) {
    const rx = TRACK_RX - lane * TRACK_LANE_WIDTH;
    const rz = TRACK_RZ - lane * TRACK_LANE_WIDTH;
    const segs = 56;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      trackLineGeos.push(
        bar(
          [Math.cos(a0) * rx, trackLineY, Math.sin(a0) * rz],
          [Math.cos(a1) * rx, trackLineY, Math.sin(a1) * rz],
          0.006,
          0.013,
        ),
      );
    }
  }

  // Crisp white football pitch markings: 105 × 68 m boundary, halfway line, centre circle,
  // penalty areas (16.5 m deep × 40.32 m wide), goal areas, penalty spots and goal frames
  const lineY = PLINTH_H + 0.062;
  const lw = 0.012;
  lineGeos.push(
    box(2 * PITCH_HALF_X, 0.008, lw, 0, lineY, PITCH_HALF_Z),
    box(2 * PITCH_HALF_X, 0.008, lw, 0, lineY, -PITCH_HALF_Z),
    box(lw, 0.008, 2 * PITCH_HALF_Z, PITCH_HALF_X, lineY, 0),
    box(lw, 0.008, 2 * PITCH_HALF_Z, -PITCH_HALF_X, lineY, 0),
    box(lw, 0.008, 2 * PITCH_HALF_Z, 0, lineY, 0), // halfway line
  );
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2;
    const a1 = ((i + 1) / 24) * Math.PI * 2;
    lineGeos.push(
      bar(
        [Math.cos(a0) * 9.15 * UNIT, lineY, Math.sin(a0) * 9.15 * UNIT],
        [Math.cos(a1) * 9.15 * UNIT, lineY, Math.sin(a1) * 9.15 * UNIT],
        0.008,
        0.012,
      ),
    );
  }
  const penaltyDepth = 16.5 * UNIT;
  const penaltyHalfWidth = 20.16 * UNIT;
  const goalAreaDepth = 5.5 * UNIT;
  const goalAreaHalfWidth = 9.16 * UNIT;
  for (const sx of [-1, 1]) {
    const edge = sx * PITCH_HALF_X;
    const front = edge - sx * penaltyDepth;
    lineGeos.push(
      box(lw, 0.008, penaltyHalfWidth * 2, front, lineY, 0),
      box(penaltyDepth, 0.008, lw, edge - (sx * penaltyDepth) / 2, lineY, penaltyHalfWidth),
      box(penaltyDepth, 0.008, lw, edge - (sx * penaltyDepth) / 2, lineY, -penaltyHalfWidth),
    );
    const goalFront = edge - sx * goalAreaDepth;
    lineGeos.push(
      box(lw, 0.008, goalAreaHalfWidth * 2, goalFront, lineY, 0),
      box(goalAreaDepth, 0.008, lw, edge - (sx * goalAreaDepth) / 2, lineY, goalAreaHalfWidth),
      box(goalAreaDepth, 0.008, lw, edge - (sx * goalAreaDepth) / 2, lineY, -goalAreaHalfWidth),
    );
    // Penalty spot 11 m from the goal line
    lineGeos.push(box(0.028, 0.008, 0.028, edge - sx * 11 * UNIT, lineY, 0));
    // Goal frame: 7.32 m wide × 2.44 m high
    for (const sz of [-1, 1]) {
      lineGeos.push(box(0.018, 2.44 * UNIT, 0.018, edge, lineY + (2.44 * UNIT) / 2, sz * 3.66 * UNIT));
    }
    lineGeos.push(box(0.018, 0.018, 7.32 * UNIT, edge, lineY + 2.44 * UNIT, 0));
  }

  const plinthMesh = add('c01-olympic-green-plinth', plinthGeos, plazaGranite, 'foundation', [0, -0.42, 0]);
  if (plinthMesh) Object.assign(plinthMesh.userData, { grandStairCount: 8 });
  const trackMesh = add('c02-athletic-track-oval', trackGeos, trackRed, 'foundation', [0, -0.28, 0]);
  if (trackMesh) {
    Object.assign(trackMesh.userData, {
      laneCount: TRACK_LANES,
      laneWidthMeters: 1.22,
      outerLengthMeters: 195,
      outerWidthMeters: 126,
    });
  }
  add('c02-center-green-pitch', pitchGeos, pitchGrass, 'foundation', [0, -0.24, 0]);
  const laneMarks = add('c02-track-lane-markings', trackLineGeos, fieldLines, 'foundation', [0, -0.22, 0]);
  if (laneMarks) Object.assign(laneMarks.userData, { laneBoundaryCount: TRACK_LANES + 1 });
  const pitchMarks = add('c02-pitch-markings', lineGeos, fieldLines, 'foundation', [0, -0.22, 0]);
  if (pitchMarks) {
    Object.assign(pitchMarks.userData, { pitchLengthMeters: 105, pitchWidthMeters: 68, penaltyAreaCount: 2 });
  }

  // ── 2. Iconic Crimson-Red Inner Concrete Bowl, Terraced Seating, Radial Aisles & Vomitories ──
  const redBowlGeos: Batch = [];
  const seatTierGeos: Batch = [];
  const concourseDeckGeos: Batch = [];
  const vomitoryGeos: Batch = [];

  const bowlSegs = 56;
  const tiers = 36;
  const concourseTierSet = new Set([14, 18, 22, 26, 30, 34]);
  for (let tier = 0; tier < tiers; tier++) {
    const f0 = tier / tiers;
    const f1 = (tier + 1) / tiers;
    const rx0 = THREE.MathUtils.lerp(TRACK_RX, RX_OUT * 0.84, f0);
    const rz0 = THREE.MathUtils.lerp(TRACK_RZ, RZ_OUT * 0.84, f0);
    const rx1 = THREE.MathUtils.lerp(TRACK_RX, RX_OUT * 0.84, f1);
    const rz1 = THREE.MathUtils.lerp(TRACK_RZ, RZ_OUT * 0.84, f1);
    const isConcourse = concourseTierSet.has(tier);

    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= bowlSegs; i++) {
      const a = (i / bowlSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const saddle = saddleHeight(a);
      const y0 = PLINTH_H + 0.06 + f0 * saddle * 0.64;
      const y1 = PLINTH_H + 0.06 + f1 * saddle * 0.64;
      pos.push(cos * rx0, y0, sin * rz0);
      pos.push(cos * rx1, y0, sin * rz1);
      pos.push(cos * rx1, y1, sin * rz1);
    }
    for (let i = 0; i < bowlSegs; i++) {
      const i0 = i * 3;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const j0 = i0 + 3;
      const j1 = j0 + 1;
      const j2 = j0 + 2;
      idx.push(i0, j0, i1, i1, j0, j1, i1, j1, i2, i2, j1, j2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Two mid-bowl concourse decks are pale concrete; the rest are crimson seating terraces.
    if (isConcourse) concourseDeckGeos.push(g);
    else redBowlGeos.push(g);
  }

  // Radial spectator aisle stairs & dark recessed vomitory portals below tiers 2 and 3
  const numAisles = 28;
  const concourseFractions = [...concourseTierSet].sort((a, b) => a - b).map((t) => t / tiers);
  const portalsPerLevel = [5, 5, 5, 5, 4, 4];
  for (let i = 0; i < numAisles; i++) {
    const a = (i / numAisles) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const saddle = saddleHeight(a);
    const pLow: Point = [cos * TRACK_RX * 1.005, PLINTH_H + 0.09, sin * TRACK_RZ * 1.005];
    const pHigh: Point = [cos * RX_OUT * 0.833, PLINTH_H + 0.075 + saddle * 0.64, sin * RZ_OUT * 0.833];
    seatTierGeos.push(bar(pLow, pHigh, 0.036, 0.024));

    // One schematic portal per aisle, distributed over the six concourses (28 in total).
    const fVom = concourseFractions[i % concourseFractions.length];
    const vx = cos * THREE.MathUtils.lerp(TRACK_RX, RX_OUT * 0.84, fVom);
    const vz = sin * THREE.MathUtils.lerp(TRACK_RZ, RZ_OUT * 0.84, fVom);
    const vy = PLINTH_H + 0.06 + fVom * saddle * 0.64 + 0.011;
    vomitoryGeos.push(
      new THREE.BoxGeometry(0.07, 0.048, 0.16).rotateY(-a).translate(vx, vy, vz),
    );
  }

  add('c03-crimson-inner-seating-bowl', redBowlGeos, crimsonBowl, 'structure', [0, 0.12, 0], 'accent');
  const tiersMesh = add('c03-terraced-spectator-tiers', seatTierGeos, concreteTier, 'structure', [0, 0.08, 0]);
  if (tiersMesh) {
    Object.assign(tiersMesh.userData, { tierCount: tiers, aisleCount: numAisles });
  }
  const concourseMesh = add(
    'c03-concourse-decks',
    concourseDeckGeos,
    concourseConcrete,
    'structure',
    [0, 0.08, 0],
  );
  if (concourseMesh) {
    Object.assign(concourseMesh.userData, {
      concourseLevelCount: concourseFractions.length,
      concourseTiers: [...concourseTierSet].sort((a, b) => a - b),
    });
  }
  const vomitoryMesh = add('c03-vomitory-entry-portals', vomitoryGeos, vomitoryDark, 'structure', [0, 0.10, 0], 'dark');
  if (vomitoryMesh) {
    Object.assign(vomitoryMesh.userData, {
      portalCount: vomitoryGeos.length,
      levelCount: concourseFractions.length,
      portalsPerLevel,
    });
  }

  // ── 2a. Six structurally independent bowl sections: 200 mm expansion joints ──
  // Arup Journal pp.11/32/34: the bowl is split into six structurally independent sections
  // (120–150 m each, 200 mm joints through every tier, no joint in the basement). The exact
  // joint azimuths are not published, so six evenly spaced schematic lines are laid over the
  // crimson stepped surface without touching the tier / deck / vomitory batches or counts.
  const bowlJointGeos: Batch = [];
  const bowlJointSteps = tiers;
  for (let j = 0; j < BOWL_SEGMENT_COUNT; j++) {
    const a = BOWL_JOINT_ANGLE_OFFSET + (j / BOWL_SEGMENT_COUNT) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const saddle = saddleHeight(a);
    const pos: number[] = [];
    const idx: number[] = [];
    let vi = 0;
    const stripPoint = (rx: number, rz: number, y: number): void => {
      const tx = -sinA * rx;
      const tz = cosA * rz;
      const tl = Math.hypot(tx, tz);
      const ux = tx / tl;
      const uz = tz / tl;
      // Nudge inward (plan normal) and slightly up so the ribbon sits above the stepped
      // crimson surface and never z-fights with a tread or riser.
      const nx = cosA / rx;
      const nz = sinA / rz;
      const nl = Math.hypot(nx, nz);
      const cx = cosA * rx - (nx / nl) * 0.0035;
      const cz = sinA * rz - (nz / nl) * 0.0035;
      const y2 = y + 0.0012;
      pos.push(cx - ux * BOWL_JOINT_HALF_WIDTH, y2, cz - uz * BOWL_JOINT_HALF_WIDTH);
      pos.push(cx + ux * BOWL_JOINT_HALF_WIDTH, y2, cz + uz * BOWL_JOINT_HALF_WIDTH);
    };
    for (let tier = 0; tier < bowlJointSteps; tier++) {
      const f0 = tier / tiers;
      const f1 = (tier + 1) / tiers;
      const rx0 = THREE.MathUtils.lerp(TRACK_RX, RX_OUT * 0.84, f0);
      const rz0 = THREE.MathUtils.lerp(TRACK_RZ, RZ_OUT * 0.84, f0);
      const rx1 = THREE.MathUtils.lerp(TRACK_RX, RX_OUT * 0.84, f1);
      const rz1 = THREE.MathUtils.lerp(TRACK_RZ, RZ_OUT * 0.84, f1);
      const y0 = PLINTH_H + 0.06 + f0 * saddle * 0.64;
      const y1 = PLINTH_H + 0.06 + f1 * saddle * 0.64;
      stripPoint(rx0, rz0, y0); // A: inner tread edge
      stripPoint(rx1, rz1, y0); // B: outer tread edge
      stripPoint(rx1, rz1, y1); // C: top of riser
      // Tread quad (A–B), then riser quad (B–C); wound both are double-sided material.
      idx.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
      idx.push(vi + 2, vi + 4, vi + 3, vi + 3, vi + 4, vi + 5);
      vi += 6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    bowlJointGeos.push(g);
  }
  const bowlJoints = add(
    'c03-bowl-segment-joints',
    bowlJointGeos,
    vomitoryDark,
    'structure',
    [0, 0.08, 0],
    'dark',
  );
  if (bowlJoints) {
    Object.assign(bowlJoints.userData, {
      structuralSegmentCount: BOWL_SEGMENT_COUNT,
      expansionJointCount: BOWL_SEGMENT_COUNT,
      expansionJointWidthMeters: 0.2,
      jointLineWidthUnits: BOWL_JOINT_HALF_WIDTH * 2,
      jointPlacement: 'schematic-even-azimuths',
    });
  }
  const innerBowlMesh = ctx.root?.getObjectByName?.('beijing-national-stadium:c03-crimson-inner-seating-bowl');
  if (innerBowlMesh) {
    Object.assign(innerBowlMesh.userData, {
      structuralSegmentCount: BOWL_SEGMENT_COUNT,
      expansionJointWidthMeters: 0.2,
      jointMesh: 'c03-bowl-segment-joints',
    });
  }

  // ── 2b. Banded Crimson Outer Bowl: 3 red seating bands + 2 pale concrete concourse belts ──
  // Real photos show the outer bowl as alternating red seat bands and light grey concourse slabs,
  // resting on a light base wall pierced by ground-level entrance portals — never one red sheet.
  const bowlWallScale = (f: number) => 0.835 + 0.03 * Math.sin(f * Math.PI * 0.7);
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
        const saddle = saddleHeight(a);
        pos.push(
          Math.cos(a) * RX_OUT * rScale,
          PLINTH_H + f * saddle * WALL_HEIGHT,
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

  // Close a concourse belt's radial step with top/bottom annular ledges.  The
  // outer fascia keeps its +1.2% projection, while the inner radius uses the
  // base bowlWallScale so its rim seats on the adjacent red band's boundary.
  const outerBeltLedge = (f: number, radialOffset: number, upward: boolean) => {
    const pos: number[] = [];
    const idx: number[] = [];
    const rScale = bowlWallScale(f);
    for (let iu = 0; iu <= bowlSegs; iu++) {
      const a = (iu / bowlSegs) * Math.PI * 2;
      const saddle = saddleHeight(a);
      const y = PLINTH_H + f * saddle * WALL_HEIGHT;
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
      if (upward) {
        idx.push(inner, innerNext, outerNext, inner, outerNext, outer);
      } else {
        idx.push(inner, outer, outerNext, inner, outerNext, innerNext);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // 24 ground-level entrance portals centred in each bay between the 24 trussed columns.
  // The base wall is genuinely cut open: a full-height pier between doors + a lintel over each door.
  const entranceCount = 24;
  const portalHalfAngle = 0.115 / (((RX_OUT + RZ_OUT) / 2) * bowlWallScale(0.1));
  const portalTopFraction = 0.68;
  const baseWallGeos: Batch = [];
  for (let e = 0; e < entranceCount; e++) {
    const doorCenter = ((e + 0.5) / entranceCount) * Math.PI * 2;
    const nextCenter = ((e + 1.5) / entranceCount) * Math.PI * 2;
    // Pier between this door and the next one, full base-band height.
    baseWallGeos.push(
      outerWallBand(
        0,
        BASE_BAND_TOP,
        0,
        3,
        doorCenter + portalHalfAngle,
        nextCenter - portalHalfAngle,
        4,
      ),
    );
    // Lintel over the doorway, from the door head up to the base-band top.
    baseWallGeos.push(
      outerWallBand(
        BASE_BAND_TOP * portalTopFraction,
        BASE_BAND_TOP,
        0,
        1,
        doorCenter - portalHalfAngle,
        doorCenter + portalHalfAngle,
        2,
      ),
    );
  }
  const baseWall = add(
    'c03-outer-bowl-base-wall',
    baseWallGeos,
    concreteTier,
    'structure',
    [0, 0.12, 0],
  );
  if (baseWall) {
    Object.assign(baseWall.userData, {
      bandKind: 'base',
      bottomY: PLINTH_H,
      entranceOpeningCount: entranceCount,
    });
  }
  const redBandNames = ['c03-outer-red-band-low', 'c03-outer-red-band-mid', 'c03-outer-red-band-top'];
  for (const [i, [f0, f1]] of RED_BAND_BOUNDS.entries()) {
    const mesh = add(redBandNames[i], [outerWallBand(f0, f1, 0, 3)], crimsonBowl, 'structure', [0, 0.12, 0], 'accent');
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
        outerWallBand(f0, f1, 0.012, 2),
        outerWallBand(f0, f1, 0, 2),
        outerBeltLedge(f1, 0.012, true),
        outerBeltLedge(f0, 0.012, false),
      ],
      concourseConcrete,
      'structure',
      [0, 0.12, 0],
    );
    if (mesh) Object.assign(mesh.userData, { bandKind: 'concourse', beltIndex: i + 1 });
  }

  // Recessed dark entrance portals set just behind the door openings cut into the base wall.
  const entranceGeos: Batch = [];
  for (let e = 0; e < entranceCount; e++) {
    const a = ((e + 0.5) / entranceCount) * Math.PI * 2;
    const saddle = saddleHeight(a);
    const baseHeight = BASE_BAND_TOP * saddle * WALL_HEIGHT;
    const portalH = baseHeight * portalTopFraction;
    const rScale = bowlWallScale(0.1) - 0.03;
    entranceGeos.push(
      new THREE.BoxGeometry(0.04, portalH, 0.26)
        .rotateY(-a)
        .translate(
          Math.cos(a) * RX_OUT * rScale,
          PLINTH_H + portalH / 2,
          Math.sin(a) * RZ_OUT * rScale,
      ),
    );
  }
  const entranceMesh = add('c03-base-entrance-portals', entranceGeos, vomitoryDark, 'structure', [0, 0.12, 0], 'dark');
  if (entranceMesh) {
    Object.assign(entranceMesh.userData, {
      entranceCount,
      portalSizeUsesSaddle: true,
      recessedBehindBaseWall: true,
    });
  }

  // ── 3. Single-Layer Tensioned ETFE Outer Membrane: 884 Irregular Panels (3–8 Sides) ──
  const etfePanels = buildEtfePanels();
  const etfePos: number[] = [];
  const etfeIdx: number[] = [];
  const etfeIds: number[] = [];
  const etfeSides: number[] = [];
  const etfeU: number[] = [];
  const etfeS: number[] = [];
  let vertexBase = 0;
  for (const [panelIndex, poly] of etfePanels.panels.entries()) {
    for (const [u, v] of poly) {
      const p = nestPoint(u, v, 0.99, -0.035);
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
  ctx.registerNightGlow(etfeMembrane, 0xffd28a, 0.85, 0.04);
  const etfeMesh = add('c04-etfe-translucent-roof-skin', [etfeGeo], etfeMembrane, 'crown', [0, 0.65, 0], 'glazing');
  if (etfeMesh) {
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

  // Inner PTFE acoustic / shading ceiling (Arup Journal pp.36–37; A03; A08): a separate,
  // single translucent membrane about 13 m below the outer ETFE. It is not a cushion and
  // not a second ETFE layer. Same schematic 64 × 16 ring sampling as the outer skin.
  const ptfePos: number[] = [];
  const ptfeIdx: number[] = [];
  const ptfeU = PTFE_RADIAL_PANELS;
  const ptfeV = PTFE_RINGS;
  for (let iv = 0; iv <= ptfeV; iv++) {
    const s = THREE.MathUtils.lerp(ETFE_INNER_S, ETFE_OUTER_S, iv / ptfeV);
    for (let iu = 0; iu <= ptfeU; iu++) {
      const a = (iu / ptfeU) * Math.PI * 2;
      const p = nestPoint(a, s, 0.99, -0.035 - PTFE_DROP);
      // A gentle 0.012 u sag across the ring keeps the hanging ceiling from reading as a slab.
      p[1] -= 0.012 * Math.sin((iv / ptfeV) * Math.PI);
      ptfePos.push(...p);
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
  const ptfeMesh = add('c04-ptfe-acoustic-ceiling', [ptfeGeo], ptfeCeiling, 'crown', [0, 0.65, 0], 'glazing');
  if (ptfeMesh) {
    Object.assign(ptfeMesh.userData, {
      membraneMaterial: 'PTFE',
      membraneLayer: 'inner acoustic ceiling',
      layerGapMeters: 13,
      documentedPanelCountApprox: 800,
      modeledPanelGridRadial: PTFE_RADIAL_PANELS,
      modeledPanelGridRing: PTFE_RINGS,
      sagUnits: 0.012,
    });
  }

  // ETFE panel boundary ribbons: one ribbon per unique panel edge (schematic seam network).
  const seamPos: number[] = [];
  const seamIdx: number[] = [];
  let seamBase = 0;
  const seamHalfWidth = 0.0012;
  for (const [a, b] of etfePanels.edges) {
    const du = b[0] - a[0];
    const dv = b[1] - a[1];
    const len = Math.hypot(du, dv);
    if (len < 1e-9) continue;
    const ox = (-dv / len) * seamHalfWidth;
    const oy = (du / len) * seamHalfWidth;
    const p0 = nestPoint(a[0] - ox, a[1] - oy, 0.99, -0.032);
    const p1 = nestPoint(a[0] + ox, a[1] + oy, 0.99, -0.032);
    const p2 = nestPoint(b[0] + ox, b[1] + oy, 0.99, -0.032);
    const p3 = nestPoint(b[0] - ox, b[1] - oy, 0.99, -0.032);
    seamPos.push(...p0, ...p1, ...p2, ...p3);
    seamIdx.push(seamBase, seamBase + 1, seamBase + 2, seamBase, seamBase + 2, seamBase + 3);
    seamBase += 4;
  }
  const seamGeo = new THREE.BufferGeometry();
  seamGeo.setAttribute('position', new THREE.Float32BufferAttribute(seamPos, 3));
  seamGeo.setIndex(seamIdx);
  seamGeo.computeVertexNormals();
  const etfeSeams = add('c04-etfe-panel-seams', [seamGeo], etfeSeamMat, 'crown', [0, 0.65, 0], 'stone');
  if (etfeSeams) {
    Object.assign(etfeSeams.userData, {
      panelCount: etfePanels.panels.length,
      panelEdgeCount: etfePanels.edges.length,
      seamKind: 'panel-boundary-ribbon',
    });
  }

  // ── 4. 24 Primary Open-Web Portal-Frame Box Trusses & Woven Bird's Nest Secondary Lattice ──
  const primaryTrusses: Batch = [];
  const secondaryLattice: Batch = [];
  const ringChords: Batch = [];
  const oculusDepthGeos: Batch = [];
  const nodeGeos: Batch = [];

  const ringSegs = 64;
  for (let i = 0; i < ringSegs; i++) {
    const a0 = (i / ringSegs) * Math.PI * 2;
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
    // Outer chord of the 10 m deep opening ring truss (the inner/bottom chord + webs live in c08)
    ringChords.push(bar(nestPoint(a0, 1.0), nestPoint(a1, 1.0), 0.072, 0.056));
    ringChords.push(bar(nestPoint(a0, 0.55), nestPoint(a1, 0.55), 0.068, 0.062));
    ringChords.push(bar(nestPoint(a0, 0.0), nestPoint(a1, 0.0), 0.064, 0.058));

    // Documented 10 m deep steel truss ring framing the elliptical opening: bottom chord,
    // vertical posts and diagonal web struts tying it to the outer chord above.
    const top0 = nestPoint(a0, 1.0);
    const top1 = nestPoint(a1, 1.0);
    const bot0: Point = [top0[0] * 0.992, top0[1] - OCULUS_RING_DEPTH, top0[2] * 0.992];
    const bot1: Point = [top1[0] * 0.992, top1[1] - OCULUS_RING_DEPTH, top1[2] * 0.992];
    oculusDepthGeos.push(
      bar(bot0, bot1, 0.052, 0.046),
      bar(top0, bot0, 0.026, 0.026),
      bar(top1, bot0, 0.02, 0.02),
    );
  }

  // 24 skewed primary portal-frame box-truss arches with outer chord, inner chord AND diagonal truss web struts!
  const numPrimary = 24;
  const archSteps = 14;
  for (let p = 0; p < numPrimary; p++) {
    const baseA = (p / numPrimary) * Math.PI * 2;
    const dir = p % 2 === 0 ? 1 : -1;
    const twistSpan = 0.56 * dir;

    for (let k = 0; k < archSteps; k++) {
      const s0 = k / archSteps;
      const s1 = (k + 1) / archSteps;
      const a0 = baseA + twistSpan * s0;
      const a1 = baseA + twistSpan * s1;
      const p0 = nestPoint(a0, s0, 1.0);
      const p1 = nestPoint(a1, s1, 1.0);
      // Inner chords sit at the documented 12 m truss depth; over the first 4/14 segments they
      // rise from the merged base to the 12 m inner chord (so they stay out of the plinth).
      const q0 = columnInnerPoint(baseA, twistSpan, s0, archSteps);
      const q1 = columnInnerPoint(baseA, twistSpan, s1, archSteps);
      primaryTrusses.push(
        bar(p0, p1, 0.056, 0.062),
        bar(q0, q1, 0.036, 0.04),
        // Open-web diagonal; at the merged base it ties the outer top to the inner top.
        k === 0 ? bar(p1, q1, 0.022, 0.022) : bar(p0, q1, 0.022, 0.022),
      );
    }

    // Welded box-section node gussets at the three ring intersections (ground, s = 0.55, oculus).
    for (const sNode of [0, 0.55, 1.0]) {
      const a = baseA + twistSpan * sNode;
      const pt = nestPoint(a, sNode);
      nodeGeos.push(new THREE.BoxGeometry(0.09, 0.09, 0.09).rotateY(-a).translate(pt[0], pt[1], pt[2]));
    }
  }

  // Dense interwoven secondary & tertiary steel "twigs" crisscrossing at staggered angles
  const numSecondary = 36;
  const secSteps = 10;
  for (let m = 0; m < numSecondary; m++) {
    const baseA = ((m + 0.37) / numSecondary) * Math.PI * 2;
    const sweep1 = m % 3 === 0 ? 0.92 : -0.84;
    const sweep2 = m % 2 === 0 ? -0.44 : 0.48;

    for (let k = 0; k < secSteps; k++) {
      const s0 = k / secSteps;
      const s1 = (k + 1) / secSteps;
      secondaryLattice.push(
        bar(
          nestPoint(baseA + sweep1 * s0, s0, 1.006),
          nestPoint(baseA + sweep1 * s1, s1, 1.006),
          0.032,
          0.036,
        ),
      );
      if (s1 <= 0.62) {
        secondaryLattice.push(
          bar(
            nestPoint(baseA + 0.14 + sweep2 * s0, s0, 1.008),
            nestPoint(baseA + 0.14 + sweep2 * s1, s1, 1.008),
            0.028,
            0.03,
          ),
        );
      }
    }
  }

  for (let i = 0; i < numSecondary; i++) {
    const next = (i + 1) % numSecondary;
    const sLow = 0.1 + (i % 3) * 0.1;
    const sHigh = sLow + 0.2;
    const a0 = ((i + 0.37) / numSecondary) * Math.PI * 2 + (i % 3 === 0 ? 0.92 : -0.84) * sLow;
    const a1 = ((next + 0.37) / numSecondary) * Math.PI * 2 + (next % 3 === 0 ? 0.92 : -0.84) * sHigh;
    secondaryLattice.push(bar(nestPoint(a0, sLow, 1.006), nestPoint(a1, sHigh, 1.006), 0.024, 0.026));
  }

  // Three-limb column bases (Arup Journal p.20): the two inclined truss curves merge at a steel
  // shoe; a short vertical diamond stub (base zone only, not the full-height diamond member)
  // and a concrete pile cap are added per column. The exact member paths and base dimensions
  // are not public, so the shoe/diamond/cap sizes are schematic.
  const columnShoeGeos: Batch = [];
  const columnDiamondGeos: Batch = [];
  let diamondHeightMax = 0;
  for (let p = 0; p < numPrimary; p++) {
    const a = (p / numPrimary) * Math.PI * 2;
    const b = nestPoint(a, 0, 1.0);
    columnShoeGeos.push(
      new THREE.BoxGeometry(0.11, 0.10, 0.11).translate(b[0], PLINTH_H + 0.045, b[2]),
    );
  }
  for (let p = 0; p < numPrimary; p++) {
    const a = (p / numPrimary) * Math.PI * 2;
    const b = nestPoint(a, 0, 1.0);
    const twist = p % 2 === 0 ? 0.56 : -0.56;
    const top = nestPoint(a + twist / archSteps, 1 / archSteps, 1.0)[1];
    const bottom = PLINTH_H + 0.09;
    const height = Math.max(top - bottom, 0.04);
    diamondHeightMax = Math.max(diamondHeightMax, height);
    columnDiamondGeos.push(
      new THREE.BoxGeometry(0.036, height, 0.036)
        .rotateY(Math.PI / 4)
        .translate(b[0], bottom + height / 2, b[2]),
    );
  }
  const columnBaseGeos: Batch = [...columnShoeGeos, ...columnDiamondGeos];
  const columnBaseMesh = add(
    'c05-column-base-assemblies',
    columnBaseGeos,
    steelPrimary,
    'structure',
    [0, 0.45, 0],
  );
  if (columnBaseMesh) {
    Object.assign(columnBaseMesh.userData, {
      columnBaseAssemblyCount: numPrimary,
      steelShoeCount: columnShoeGeos.length,
      verticalDiamondCount: columnDiamondGeos.length,
      verticalDiamondScope: 'base-stub-schematic',
      verticalDiamondHeightMaxMeters: +(diamondHeightMax / UNIT).toFixed(2),
    });
  }
  const pileCapGeos: Batch = [];
  for (let p = 0; p < numPrimary; p++) {
    const a = (p / numPrimary) * Math.PI * 2;
    const b = nestPoint(a, 0, 1.0);
    pileCapGeos.push(
      new THREE.BoxGeometry(0.2, 0.06, 0.2).translate(b[0], PLINTH_H + 0.03, b[2]),
    );
  }
  const pileCapMesh = add(
    'c05-column-pilecaps',
    pileCapGeos,
    concourseConcrete,
    'foundation',
    [0, 0.16, 0],
  );
  if (pileCapMesh) Object.assign(pileCapMesh.userData, { pileCapCount: pileCapGeos.length });
  const primaryMesh = add('c05-primary-portal-truss-arches', primaryTrusses, steelPrimary, 'structure', [0, 0.55, 0]);
  if (primaryMesh) {
    Object.assign(primaryMesh.userData, {
      primaryTrussCount: numPrimary,
      archSteps,
      columnTrussCount: numPrimary,
      portalFrameEquivalents: 12,
      columnBaseMergeSegments: COLUMN_BASE_MERGE_SEGMENTS,
      columnBaseAssembliesMesh: 'c05-column-base-assemblies',
      pileCapMesh: 'c05-column-pilecaps',
    });
  }
  add('c06-woven-secondary-steel-lattice', secondaryLattice, steelSecondary, 'facade', [0, 0.85, 0]);
  add('c07-oculus-and-saddle-ring-chords', ringChords, steelPrimary, 'crown', [0, 1.15, 0], 'accent');

  const depthRing = add(
    'c08-oculus-ten-metre-truss-ring',
    oculusDepthGeos,
    steelPrimary,
    'crown',
    [0, 1.15, 0],
    'accent',
  );
  if (depthRing) {
    Object.assign(depthRing.userData, { trussDepthMeters: 10, webPanelCount: ringSegs });
  }

  const nodes = add('c09-steel-node-gussets', nodeGeos, steelPrimary, 'crown', [0, 1.15, 0], 'accent');
  if (nodes) {
    Object.assign(nodes.userData, { nodeCount: nodeGeos.length, nodeLevels: 3, primaryTrussCount: numPrimary });
  }
}
