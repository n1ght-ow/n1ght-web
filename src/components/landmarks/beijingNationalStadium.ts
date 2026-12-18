import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, stone, type Point } from './architecturalGeometry';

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
 * - 24 primary open-web portal-frame steel box-truss columns (outer chord + inner chord + diagonal
 *   web struts) + dense crisscrossing secondary diagonal lattice + translucent ETFE cushions
 * - Oculus is framed by the documented 10 m deep steel truss ring (Arup / New Civil Engineer)
 * - 884 ETFE cushions in reality; this model shows a readable 32 × 8 cushion grid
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

// ETFE roof cushion grid (documented reality: 884 cushions; the model samples a readable 32 × 8).
const ETFE_INNER_S = 0.56;
const ETFE_OUTER_S = 0.99;
const ETFE_RINGS = 8;
const ETFE_RADIAL_PANELS = 32;
const ETFE_PILLOW = 0.007;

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
  const concourseTierSet = new Set([11, 24]);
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

  // Radial spectator aisle stairs & dark recessed vomitory portals at both concourse levels
  const numAisles = 28;
  const concourseFractions = [11 / tiers, 24 / tiers];
  for (let i = 0; i < numAisles; i++) {
    const a = (i / numAisles) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const saddle = saddleHeight(a);
    const pLow: Point = [cos * TRACK_RX * 1.005, PLINTH_H + 0.09, sin * TRACK_RZ * 1.005];
    const pHigh: Point = [cos * RX_OUT * 0.833, PLINTH_H + 0.075 + saddle * 0.64, sin * RZ_OUT * 0.833];
    seatTierGeos.push(bar(pLow, pHigh, 0.036, 0.024));

    // Vomitory portals now align with the two concourse decks, 14 per deck.
    if (i % 2 === 0) {
      for (const fVom of concourseFractions) {
        const vx = cos * THREE.MathUtils.lerp(TRACK_RX, RX_OUT * 0.84, fVom);
        const vz = sin * THREE.MathUtils.lerp(TRACK_RZ, RZ_OUT * 0.84, fVom);
        const vy = PLINTH_H + 0.06 + fVom * saddle * 0.64 + 0.011;
        vomitoryGeos.push(
          new THREE.BoxGeometry(0.07, 0.048, 0.16).rotateY(-a).translate(vx, vy, vz),
        );
      }
    }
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
  if (concourseMesh) Object.assign(concourseMesh.userData, { concourseLevelCount: concourseFractions.length });
  const vomitoryMesh = add('c03-vomitory-entry-portals', vomitoryGeos, vomitoryDark, 'structure', [0, 0.10, 0], 'dark');
  if (vomitoryMesh) {
    Object.assign(vomitoryMesh.userData, {
      portalCount: vomitoryGeos.length,
      levelCount: concourseFractions.length,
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
      [outerWallBand(f0, f1, 0.012, 2)],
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

  // ── 3. Translucent ETFE Inner Roof Membrane Cushions, Pillowed with 32 × 8 Seam Grid ──
  const etfePos: number[] = [];
  const etfeIdx: number[] = [];
  const uSegs = ETFE_RADIAL_PANELS * 2;
  const rSteps = ETFE_RINGS * 2;
  for (let ir = 0; ir <= rSteps; ir++) {
    const s = THREE.MathUtils.lerp(ETFE_INNER_S, ETFE_OUTER_S, ir / rSteps);
    for (let iu = 0; iu <= uSegs; iu++) {
      const a = (iu / uSegs) * Math.PI * 2;
      const p = nestPoint(a, s, 0.99, -0.035);
      // Raise the centre of every 2 × 2 sub-cell into a faint ETFE cushion pillow.
      if (iu % 2 === 1 && ir % 2 === 1) p[1] += ETFE_PILLOW;
      etfePos.push(...p);
    }
  }
  const uStride = uSegs + 1;
  for (let ir = 0; ir < rSteps; ir++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const i0 = ir * uStride + iu;
      const i1 = i0 + 1;
      const i2 = i0 + uStride;
      const i3 = i2 + 1;
      etfeIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const etfeGeo = new THREE.BufferGeometry();
  etfeGeo.setAttribute('position', new THREE.Float32BufferAttribute(etfePos, 3));
  etfeGeo.setIndex(etfeIdx);
  etfeGeo.computeVertexNormals();
  ctx.registerNightGlow(etfeMembrane, 0xffd28a, 0.85, 0.04);
  const etfeMesh = add('c04-etfe-translucent-roof-skin', [etfeGeo], etfeMembrane, 'crown', [0, 0.65, 0], 'glazing');
  if (etfeMesh) {
    Object.assign(etfeMesh.userData, {
      cushionCount: ETFE_RADIAL_PANELS * ETFE_RINGS,
      documentedCushionCount: 884,
    });
  }

  // Raised steel cushion seams: 32 radial seams + 7 concentric ring seams.
  const etfeSeamGeos: Batch = [];
  for (let i = 0; i < ETFE_RADIAL_PANELS; i++) {
    const a = (i / ETFE_RADIAL_PANELS) * Math.PI * 2;
    for (let k = 0; k < ETFE_RINGS; k++) {
      const sA = THREE.MathUtils.lerp(ETFE_INNER_S, ETFE_OUTER_S, k / ETFE_RINGS);
      const sB = THREE.MathUtils.lerp(ETFE_INNER_S, ETFE_OUTER_S, (k + 1) / ETFE_RINGS);
      etfeSeamGeos.push(bar(nestPoint(a, sA, 0.99, -0.029), nestPoint(a, sB, 0.99, -0.029), 0.01, 0.009));
    }
  }
  for (let k = 1; k < ETFE_RINGS; k++) {
    const s = THREE.MathUtils.lerp(ETFE_INNER_S, ETFE_OUTER_S, k / ETFE_RINGS);
    for (let i = 0; i < 64; i++) {
      const a0 = (i / 64) * Math.PI * 2;
      const a1 = ((i + 1) / 64) * Math.PI * 2;
      etfeSeamGeos.push(bar(nestPoint(a0, s, 0.99, -0.029), nestPoint(a1, s, 0.99, -0.029), 0.009, 0.01));
    }
  }
  const etfeSeams = add('c04-etfe-cushion-seams', etfeSeamGeos, etfeSeamMat, 'crown', [0, 0.65, 0]);
  if (etfeSeams) {
    Object.assign(etfeSeams.userData, {
      radialSeamCount: ETFE_RADIAL_PANELS,
      ringSeamCount: ETFE_RINGS - 1,
      cushionCount: ETFE_RADIAL_PANELS * ETFE_RINGS,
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
      const q0 = nestPoint(a0, s0, 0.948, -0.058);
      const q1 = nestPoint(a1, s1, 0.948, -0.058);
      primaryTrusses.push(
        bar(p0, p1, 0.056, 0.062),
        bar(q0, q1, 0.036, 0.04),
        // True open-web box-truss diagonal bracing tying outer and inner chords together!
        bar(p0, q1, 0.022, 0.022),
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

  const primaryMesh = add('c05-primary-portal-truss-arches', primaryTrusses, steelPrimary, 'structure', [0, 0.55, 0]);
  if (primaryMesh) Object.assign(primaryMesh.userData, { primaryTrussCount: numPrimary, archSteps });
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
