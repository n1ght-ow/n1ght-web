import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bunch, cylinder, sphere, stone, type Point } from './architecturalGeometry';

/**
 * 36. CANTON TOWER · GUANGZHOU (广州塔 / 小蛮腰)
 * Information Based Architecture (Mark Hemel & Barbara Kuit) + Arup (2010).
 *
 * Geometry follows the published structure, not just the silhouette:
 * - 600.0 m total = 454.0 m main tower datum (deck centre / mast base) + 146.0 m steel antenna.
 * - Two equal-area 24-division ellipses: 80 × 60 m at the foot and 54 × 40.5 m at the crown;
 *   the 24 matching column positions turn 135° about the tower (15° per bay).
 * - The crown ellipse centre is displaced ~9 m to the north-west and the vertical 17 × 14 m
 *   core is concentric with the crown axis, 9.3 m off the steel base centre (偏心).
 * - 46 ring beams are NOT level: each is the trace of a 15.5° inclined plane (south high,
 *   north low) through the 24 columns; bay spacing is tighter around the 278.8 m waist.
 * - Both diagonal families cross in every bay (X-lattice), and all 24 × 46 = 1104 column /
 *   ring intersections carry welded node sleeves.
 * - Five glazed function zones follow the twisted lattice (A -10..32.8, B 84.8..121.2,
 *   C 147.2..168, D 334.4..350.2, E 376..459.2 m; 37 usable floors, 168..334.4 m open);
 *   every glazed skin is lofted from the rotating column sections rather than a fixed ellipse.
 * - 168..334.4 m Spider Walk: 1088 treads over 16 turns around the eccentric core.
 * - Tilted crown deck: 15.5° plane, 15 m fall, 16 × 3.2 m Bubble Tram cabins.
 * - 146 m antenna: octagonal lattice cage above the deck, telescoping steel pole with
 *   broadcasting panels, red/white aviation bands, the 488 m outdoor lookout (177 m²)
 *   and the 455..485 m Sky Drop twin rails.
 *
 * Scale: 600 m -> 9.60 world units (UNIT = 0.016 -> 100 m = 1.60 u).
 */
const UNIT = 0.016;
const M = (metres: number) => metres * UNIT;

const TOTAL_H = M(600);
const TOWER_H = M(454);
const DECK_CENTRE_M = 454;

/** The original podium datum: the 24 CFST columns start on the entrance terrace. */
const BASE_Y = M(8.75);

const NUM_COLS = 24;
const NUM_RINGS = 46;
const ROT_TOTAL = (135 * Math.PI) / 180;

const RING_TILT_DEG = 15.5;
const RING_TILT = Math.tan((RING_TILT_DEG * Math.PI) / 180);

const BOT_RX = M(40.0);
const BOT_RZ = M(30.0);
const TOP_RX = M(27.0);
const TOP_RZ = M(20.25);

/**
 * Compass convention of the model: +X = south (the high side of every ring plane),
 * +Z = west.  Hence north = -X.  The crown ellipse centre and the core are displaced
 * to the north-west quadrant by 9.0 m / 9.3 m respectively (published offsets).
 */
const TOP_OFFSET_M = 9.0;
const CORE_OFFSET_M = 9.3;
const TOP_CX = -M(TOP_OFFSET_M) * Math.SQRT1_2;
const TOP_CZ = M(TOP_OFFSET_M) * Math.SQRT1_2;
const CORE_CX = -M(CORE_OFFSET_M) * Math.SQRT1_2;
const CORE_CZ = M(CORE_OFFSET_M) * Math.SQRT1_2;

/** Inner concrete tube: 17 × 14 m, long axis 18° west of north, strictly vertical. */
const CORE_LONG_RX = M(17 / 2);
const CORE_SHORT_RZ = M(14 / 2);
const CORE_LONG_AXIS = Math.PI - (18 * Math.PI) / 180; // ×Z is west of north

/** Glazed zones sit just inside the lattice (curtain-wall clearance ≈ 5 m at the base). */
const GLASS_SETBACK = 0.88;
const GLASS_SEGMENTS = 48;

/**
 * Five functional zones from the Guangzhou Design Institute HVAC paper
 * (A -10..32.8 / B 84.8..121.2 / C 147.2..168 / D 334.4..350.2 / E 376..459.2 m).
 * The below-grade part of A is omitted in this above-ground model; E is clipped by the roof.
 */
interface ZoneSpec {
  id: string;
  fromM: number;
  toM: number;
  floors: number;
  clipCrown?: boolean;
  officialFromM?: number;
}
const ZONES: ZoneSpec[] = [
  { id: 'a', fromM: 0, toM: 32.8, floors: 8, officialFromM: -10 },
  { id: 'b', fromM: 84.8, toM: 121.2, floors: 7 },
  { id: 'c', fromM: 147.2, toM: 168.0, floors: 4 },
  { id: 'd', fromM: 334.4, toM: 350.2, floors: 3 },
  { id: 'e', fromM: 376.0, toM: 459.2, floors: 15, clipCrown: true },
];

type Section = { cx: number; cz: number; rx: number; rz: number; angle: number };

function columnPoint(colFloat: number, t: number, scale = 1.0): Point {
  const aBot = (colFloat / NUM_COLS) * Math.PI * 2;
  const aTop = aBot + ROT_TOTAL;

  const bx = Math.cos(aBot) * BOT_RX * scale;
  const bz = Math.sin(aBot) * BOT_RZ * scale;

  const tx = TOP_CX + Math.cos(aTop) * TOP_RX * scale;
  const tz = TOP_CZ + Math.sin(aTop) * TOP_RZ * scale;
  const ty = TOWER_H + RING_TILT * Math.cos(aTop) * TOP_RX * scale;

  return [
    THREE.MathUtils.lerp(bx, tx, t),
    THREE.MathUtils.lerp(BASE_Y, ty, t),
    THREE.MathUtils.lerp(bz, tz, t),
  ];
}

/** Elevation of the 15.5° crown plane above a given world x. */
function crownPlaneY(x: number): number {
  return TOWER_H + RING_TILT * (x - TOP_CX);
}

/**
 * Ring i is the intersection of the ruled surface with the plane whose elevation at
 * the crown axis is `level` (world units).  Every node of that ring then shares
 * q = y - tilt * (x - TOP_CX) = level, so the polygon is truly planar.
 */
function levelQ(value: Point): number {
  return value[1] - RING_TILT * (value[0] - TOP_CX);
}

function tForLevel(i: number, level: number): number {
  const base = columnPoint(i, 0);
  const q0 = levelQ(base);
  return (level - q0) / (TOWER_H - q0);
}

function ringNode(i: number, level: number): Point {
  return columnPoint(i, tForLevel(i, level));
}

/**
 * 46 ring-beam planes, from ~22 m to the crown.  The gaps are intentionally NOT equal:
 * the Guangzhou Design Institute specifies 8–10 m steps, tighter around the waist and
 * wider towards both ends.  A Gaussian density centred on 278.8 m is normalised so that
 * the last plane is exactly the crown (454 m).
 */
function createRingLevels(): number[] {
  const startM = 22;
  let h = startM;
  const raw = [h];
  for (let i = 1; i < NUM_RINGS; i += 1) {
    const waist = Math.exp(-Math.pow((h - 278.8) / 68, 2));
    h += 10.55 - 2.55 * waist;
    raw.push(h);
  }
  const end = raw[raw.length - 1];
  return raw.map((value) => M(startM + ((value - startM) * (DECK_CENTRE_M - startM)) / (end - startM)));
}
const RING_LEVELS = createRingLevels();

/** Horizontal section of the 24 column centre lines at a world elevation. */
function sectionAt(y: number): Section {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < NUM_COLS; i += 1) {
    const top = columnPoint(i, 1);
    const t = THREE.MathUtils.clamp((y - BASE_Y) / (top[1] - BASE_Y), 0, 1);
    const p = columnPoint(i, t);
    points.push([p[0], p[2]]);
  }
  const cx = points.reduce((sum, p) => sum + p[0], 0) / NUM_COLS;
  const cz = points.reduce((sum, p) => sum + p[1], 0) / NUM_COLS;
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const [x, z] of points) {
    const dx = x - cx;
    const dz = z - cz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
  }
  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const [x, z] of points) {
    const dx = x - cx;
    const dz = z - cz;
    const u = dx * ca + dz * sa;
    const v = -dx * sa + dz * ca;
    uMin = Math.min(uMin, u);
    uMax = Math.max(uMax, u);
    vMin = Math.min(vMin, v);
    vMax = Math.max(vMax, v);
  }
  return { cx, cz, rx: (uMax - uMin) / 2, rz: (vMax - vMin) / 2, angle };
}

/** The crown ellipse itself: 54 × 40.5 m, axes aligned in the model frame. */
function crownSection(): Section {
  return { cx: TOP_CX, cz: TOP_CZ, rx: TOP_RX, rz: TOP_RZ, angle: 0 };
}

export function buildCantonTower(ctx: ArchitectureBuilderContext) {
  const outerSteel = stone(ctx, 0xd4dbe2, 0.26, 0.78, 'brushedMetal');
  // The real tower is painted one continuous off-white; the old darker blue-grey braces
  // made a false two-material contrast in the lattice.
  const braceSteel = stone(ctx, 0xbec8d2, 0.30, 0.72, 'brushedMetal');
  const coreConcrete = stone(ctx, 0x7c848c, 0.70, 0.08, 'masonry');
  const glassPod = stone(ctx, 0x456a84, 0.14, 0.32, 'architecturalGlass');
  const bubbleGlass = stone(ctx, 0x9ed4ee, 0.08, 0.36, 'architecturalGlass');
  const deckRim = stone(ctx, 0xe8edf2, 0.24, 0.70, 'brushedMetal');
  const plazaStone = stone(ctx, 0xa8a49c, 0.82, 0.04, 'masonry');
  const podMetal = stone(ctx, 0x5a636d, 0.36, 0.56, 'brushedMetal');
  const antennaSteel = stone(ctx, 0xdbe2e8, 0.24, 0.76, 'brushedMetal');
  const bandRed = stone(ctx, 0xb93930, 0.42, 0.22, 'lacquer');
  const beaconRed = stone(ctx, 0xc83228, 0.32, 0.24, 'lacquer');

  const add = (
    name: string,
    geos: THREE.BufferGeometry[],
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `canton-tower:${name}`;
    return mesh;
  };

  const roundMember = (a: Point, b: Point, radius0: number, radius1 = radius0, sides = 6) => {
    const start = new THREE.Vector3(...a);
    const axis = new THREE.Vector3(...b).sub(start);
    const length = axis.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      axis.clone().normalize(),
    );
    return new THREE.CylinderGeometry(radius1, radius0, length, sides)
      .applyQuaternion(rotation)
      .translate(start.x + axis.x * 0.5, start.y + axis.y * 0.5, start.z + axis.z * 0.5);
  };

  const loft = (grid: Point[][]) => {
    const rows = grid.length;
    const cols = grid[0].length;
    const positions: number[] = [];
    for (const row of grid) for (const p of row) positions.push(p[0], p[1], p[2]);
    const indices: number[] = [];
    for (let r = 0; r < rows - 1; r += 1) {
      for (let c = 0; c < cols - 1; c += 1) {
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        // Outward winding for x = cos(theta) * rx, z = sin(theta) * rz with theta increasing.
        indices.push(a, d, b, b, d, e);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };

  // ── 1. Stepped Pearl River granite podium (three terraces, original top datum) ──
  const plinthGeos: THREE.BufferGeometry[] = [];
  const terrace = (bottomY: number, height: number, sx: number, sz: number) => {
    const step = cylinder(1.0, 0.995, height, 0, bottomY, 0, 48);
    step.scale(sx, 1, sz);
    plinthGeos.push(step);
  };
  terrace(0, 0.045, 1.32, 1.08);
  terrace(0.045, 0.05, 1.16, 0.95);
  terrace(0.095, 0.043, 0.99, 0.80);
  const plinth = add('c01-pearl-river-granite-plinth', plinthGeos, plazaStone, 'foundation', [0, -0.45, 0]);
  if (plinth) plinth.userData.terraceCount = 3;

  // ── 2. Eccentric, strictly vertical 17 × 14 m concrete core ──
  const coreGeos: THREE.BufferGeometry[] = [];
  const coreGeometry = new THREE.CylinderGeometry(1, 1, TOWER_H, 48, 1)
    .scale(CORE_LONG_RX, 1, CORE_SHORT_RZ)
    .rotateY(-CORE_LONG_AXIS)
    .translate(CORE_CX, TOWER_H / 2, CORE_CZ);
  coreGeos.push(coreGeometry);
  const core = add('c02-elliptical-concrete-core', coreGeos, coreConcrete, 'structure', [0, 0, 0]);
  if (core) {
    core.userData.coreLongM = 17;
    core.userData.coreShortM = 14;
    core.userData.eccentricityM = CORE_OFFSET_M;
    core.userData.longAxisFromNorthDeg = 18;
    core.userData.vertical = true;
  }

  // ── 3. Five glazed function zones, lofted along the rotating lattice section ──
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'canton-tower:c03-enclosed-glazed-functional-pods';
  zoneGroup.userData.zoneCount = ZONES.length;
  zoneGroup.userData.useFloors = ZONES.reduce((sum, zone) => sum + zone.floors, 0);
  ctx.root.add(zoneGroup);

  for (const zone of ZONES) {
    const rows: Array<{ y: number; sec: Section; crown: boolean }> = [];
    if (zone.clipCrown) {
      const bodyTop = 444;
      for (let r = 0; r <= 6; r += 1) {
        const y = M(zone.fromM + ((bodyTop - zone.fromM) * r) / 6);
        rows.push({ y, sec: sectionAt(y), crown: false });
      }
      rows.push({ y: M(zone.toM), sec: crownSection(), crown: true });
    } else {
      for (let r = 0; r <= 4; r += 1) {
        const y = M(zone.fromM + ((zone.toM - zone.fromM) * r) / 4);
        rows.push({ y, sec: sectionAt(y), crown: false });
      }
    }

    const grid: Point[][] = rows.map((row) => {
      const ca = Math.cos(row.sec.angle);
      const sa = Math.sin(row.sec.angle);
      return Array.from({ length: GLASS_SEGMENTS + 1 }, (_, j) => {
        const theta = (j / GLASS_SEGMENTS) * Math.PI * 2;
        const lx = Math.cos(theta) * row.sec.rx * GLASS_SETBACK;
        const lz = Math.sin(theta) * row.sec.rz * GLASS_SETBACK;
        const x = row.sec.cx + lx * ca - lz * sa;
        const z = row.sec.cz + lx * sa + lz * ca;
        let y = row.y;
        if (row.crown) y = Math.min(y, crownPlaneY(x) - M(0.3));
        return [x, y, z] as Point;
      });
    });

    const glazing = add(
      `c03-zone-${zone.id}-glazed-skin`,
      [loft(grid)],
      glassPod,
      'facade',
      [0, 0.22, 0],
      'glazing',
    );
    if (glazing) {
      glazing.userData.zoneId = zone.id.toUpperCase();
      glazing.userData.fromM = zone.fromM;
      glazing.userData.toM = zone.toM;
      glazing.userData.floors = zone.floors;
      if (zone.officialFromM !== undefined) glazing.userData.officialFromM = zone.officialFromM;
      glazing.userData.followsTwistingSection = true;
      zoneGroup.add(glazing);
    }

    const frameGeos: THREE.BufferGeometry[] = [];
    const mullionCount = 24;
    for (let m = 0; m < mullionCount; m += 1) {
      const j = Math.round((m * GLASS_SEGMENTS) / mullionCount);
      for (let r = 0; r < grid.length - 1; r += 1) {
        frameGeos.push(roundMember(grid[r][j], grid[r + 1][j], M(0.075), M(0.075), 5));
      }
    }
    const floorTopM = zone.clipCrown ? 444 : zone.toM;
    for (let f = 0; f <= zone.floors; f += 1) {
      const y = M(zone.fromM + ((floorTopM - zone.fromM) * f) / zone.floors);
      const bandThickness = f === 0 || f === zone.floors ? M(0.34) : M(0.11);
      const sec = sectionAt(y);
      const edge = new THREE.CylinderGeometry(
        1.006,
        1.006,
        bandThickness,
        48,
        1,
        true,
      );
      edge
        .scale(sec.rx * GLASS_SETBACK * 1.01, 1, sec.rz * GLASS_SETBACK * 1.01)
        .rotateY(-sec.angle)
        // Keep the grade-level band above the plaza instead of sinking half of it.
        .translate(sec.cx, zone.fromM === 0 && f === 0 ? y + bandThickness / 2 : y, sec.cz);
      frameGeos.push(edge);
    }
    const frames = add(
      `c03-zone-${zone.id}-mullions-and-floor-bands`,
      frameGeos,
      podMetal,
      'facade',
      [0, 0.22, 0],
    );
    if (frames) {
      frames.userData.zoneId = zone.id.toUpperCase();
      frames.userData.mullionCount = mullionCount;
      frames.userData.floorCount = zone.floors + 1;
      zoneGroup.add(frames);
    }
  }
  ctx.registerNightGlow(glassPod, 0xffd28a, 1.05, 0.06);

  // ── 4. Spider Walk: 168.0 .. 334.4 m, 1088 treads, 16 turns, hugging the core ──
  const STAIR_STEPS = 1088;
  const STAIR_TURNS = 16;
  const STAIR_FROM_M = 168;
  const STAIR_TO_M = 334.4;
  const STAIR_START = 0.35;
  const stairY0 = M(STAIR_FROM_M);
  const stairRise = (M(STAIR_TO_M) - stairY0) / STAIR_STEPS;
  const stairAngle = (2 * Math.PI * STAIR_TURNS) / STAIR_STEPS;
  const STAIR_RX = M(9.4);
  const STAIR_RZ = M(7.9);
  const stairPoint = (step: number, offsetM = 0, liftM = 0): Point => {
    const a = STAIR_START + step * stairAngle;
    return [
      CORE_CX + Math.cos(a) * (STAIR_RX + M(offsetM)),
      stairY0 + step * stairRise + M(liftM),
      CORE_CZ + Math.sin(a) * (STAIR_RZ + M(offsetM)),
    ];
  };

  const stairGeos: THREE.BufferGeometry[] = [];
  const stairRailGeos: THREE.BufferGeometry[] = [];
  const stairGlassGeos: THREE.BufferGeometry[] = [];
  let glassPadCount = 0;
  for (let s = 0; s < STAIR_STEPS; s += 1) {
    const a = stairPoint(s);
    const b = stairPoint(s + 1);
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const chord = Math.hypot(dx, dz);
    const tread = new THREE.BoxGeometry(chord * 0.95, M(0.085), M(1.0));
    tread.rotateY(-Math.atan2(dz, dx));
    tread.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    stairGeos.push(tread);
    if (s % 12 === 6 && glassPadCount < 90) {
      const pane = new THREE.BoxGeometry(chord * 0.72, M(0.04), M(0.62));
      pane.rotateY(-Math.atan2(dz, dx));
      pane.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + M(0.065), (a[2] + b[2]) / 2);
      stairGlassGeos.push(pane);
      glassPadCount += 1;
    }
  }
  for (let s = 0; s < STAIR_STEPS; s += 2) {
    for (const offset of [0.56, -0.56]) {
      stairRailGeos.push(
        roundMember(stairPoint(s, offset, 1.1), stairPoint(s + 2, offset, 1.1), M(0.045), M(0.045), 5),
      );
    }
  }
  for (let s = 0; s <= STAIR_STEPS; s += 8) {
    for (const offset of [0.56, -0.56]) {
      stairRailGeos.push(
        roundMember(stairPoint(s, offset, 0), stairPoint(s, offset, 1.1), M(0.03), M(0.03), 4),
      );
    }
  }
  const stair = add(
    'c04-spider-walk-helical-staircase',
    stairGeos,
    deckRim,
    'facade',
    [0, 0.30, 0],
    'accent',
  );
  if (stair) {
    stair.userData.fromM = STAIR_FROM_M;
    stair.userData.toM = STAIR_TO_M;
    stair.userData.stepCount = STAIR_STEPS;
    stair.userData.turns = STAIR_TURNS;
  }
  const stairGlass = add(
    'c04-stair-glass-floor-panels',
    stairGlassGeos,
    bubbleGlass,
    'facade',
    [0, 0.30, 0],
    'glazing',
  );
  if (stairGlass) stairGlass.userData.panelCount = glassPadCount;
  const stairRails = add(
    'c04-spider-walk-handrails',
    stairRailGeos,
    deckRim,
    'facade',
    [0, 0.32, 0],
    'accent',
  );
  if (stairRails) stairRails.userData.railElevationM = 1.1;

  // ── 5. 24 straight inclined CFST columns (Ø2.0 m at foot -> Ø1.2 m at crown) ──
  const columnPaths = Array.from({ length: NUM_COLS }, (_, i) => ({
    base: columnPoint(i, 0),
    top: columnPoint(i, 1),
  }));
  const colsGeos: THREE.BufferGeometry[] = columnPaths.map(({ base, top }) =>
    roundMember(base, top, M(1.0), M(0.6), 12),
  );
  const colsMesh = add(
    'c05-twenty-four-inclined-cfst-columns',
    colsGeos,
    outerSteel,
    'structure',
    [0, 0.45, 0],
  );
  if (colsMesh) {
    colsMesh.userData.columnCount = NUM_COLS;
    colsMesh.userData.bottomDiameterM = 2.0;
    colsMesh.userData.topDiameterM = 1.2;
    colsMesh.userData.twistDeg = 135;
    colsMesh.userData.columns = columnPaths;
  }

  // ── 6. 46 inclined ring beams (15.5° south-high planes, unequal spacing) ──
  const ringGroup = new THREE.Group();
  ringGroup.name = 'canton-tower:c06-elliptical-ring-beams';
  ringGroup.userData.ringCount = NUM_RINGS;
  ringGroup.userData.tiltDeg = RING_TILT_DEG;
  ringGroup.userData.levelM = RING_LEVELS.map((v) => +(v / UNIT).toFixed(2));
  ctx.root.add(ringGroup);

  for (let r = 0; r < NUM_RINGS; r += 1) {
    const level = RING_LEVELS[r];
    const radius = M(0.35 + (0.425 - 0.35) * (r / (NUM_RINGS - 1)));
    const ringGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < NUM_COLS; i += 1) {
      ringGeos.push(
        roundMember(ringNode(i, level), ringNode((i + 1) % NUM_COLS, level), radius, radius, 6),
      );
    }
    const ring = add(
      `c06-ring-beam-${String(r + 1).padStart(2, '0')}`,
      ringGeos,
      outerSteel,
      'facade',
      [0, 0.58, 0],
    );
    if (ring) {
      ring.userData.ringIndex = r + 1;
      ring.userData.levelM = +(level / UNIT).toFixed(2);
      ring.userData.tiltDeg = RING_TILT_DEG;
      ringGroup.add(ring);
    }
  }

  // ── 7. Both diagonal families: a complete X in every one of the 45 bays ──
  const diagA: THREE.BufferGeometry[] = [];
  const diagB: THREE.BufferGeometry[] = [];
  for (let r = 1; r < NUM_RINGS; r += 1) {
    const lower = RING_LEVELS[r - 1];
    const upper = RING_LEVELS[r];
    for (let i = 0; i < NUM_COLS; i += 1) {
      diagA.push(
        roundMember(ringNode(i, lower), ringNode((i + 1) % NUM_COLS, upper), M(0.4), M(0.4), 6),
      );
      diagB.push(
        roundMember(ringNode((i + 1) % NUM_COLS, lower), ringNode(i, upper), M(0.4), M(0.4), 6),
      );
    }
  }
  const braceA = add(
    'c06-counter-helical-diagonal-bracing-a',
    diagA,
    braceSteel,
    'facade',
    [0, 0.65, 0],
  );
  const braceB = add(
    'c06-counter-helical-diagonal-bracing-b',
    diagB,
    braceSteel,
    'facade',
    [0, 0.65, 0],
  );
  if (braceA) {
    braceA.userData.braceCount = diagA.length;
    braceA.userData.braceFamily = 'ascending';
  }
  if (braceB) {
    braceB.userData.braceCount = diagB.length;
    braceB.userData.braceFamily = 'descending';
  }

  // ── 8. 24 × 46 = 1104 welded node sleeves at every column/ring crossing ──
  const nodeGeos: THREE.BufferGeometry[] = [];
  for (let r = 0; r < NUM_RINGS; r += 1) {
    const level = RING_LEVELS[r];
    for (let i = 0; i < NUM_COLS; i += 1) {
      const p = ringNode(i, level);
      const t = tForLevel(i, level);
      const base = columnPaths[i].base;
      const top = columnPaths[i].top;
      const dir = new THREE.Vector3(top[0] - base[0], top[1] - base[1], top[2] - base[2]).normalize();
      const half = M(1.5);
      const a: Point = [p[0] - dir.x * half, p[1] - dir.y * half, p[2] - dir.z * half];
      const b: Point = [p[0] + dir.x * half, p[1] + dir.y * half, p[2] + dir.z * half];
      const columnRadius = M(1.0 + (0.6 - 1.0) * t);
      nodeGeos.push(roundMember(a, b, columnRadius * 1.33, columnRadius * 1.33, 6));
    }
  }
  const nodes = add(
    'c09-1104-welded-node-collars',
    nodeGeos,
    outerSteel,
    'structure',
    [0, 0.5, 0],
  );
  if (nodes) {
    nodes.userData.nodeCount = NUM_COLS * NUM_RINGS;
    nodes.userData.perColumn = NUM_RINGS;
  }

  // ── 9. Tilted observation deck (15.5°, 15 m fall) + perimeter railing + 16 pods ──
  const deckGeos: THREE.BufferGeometry[] = [];
  const bubbleGeos: THREE.BufferGeometry[] = [];
  const bubbleCentres: number[][] = [];
  const deckCentre: Point = [TOP_CX, TOWER_H, TOP_CZ];
  const deckPositions: number[] = [...deckCentre];
  for (let i = 0; i <= NUM_COLS; i += 1) deckPositions.push(...columnPoint(i % NUM_COLS, 1.0));
  const deckIndices: number[] = [];
  for (let i = 1; i <= NUM_COLS; i += 1) deckIndices.push(0, i + 1, i);
  const deckSurface = new THREE.BufferGeometry();
  deckSurface.setAttribute('position', new THREE.Float32BufferAttribute(deckPositions, 3));
  deckSurface.setIndex(deckIndices);
  deckSurface.computeVertexNormals();
  deckGeos.push(deckSurface);

  for (let i = 0; i < NUM_COLS; i += 1) {
    const rIn0 = columnPoint(i, 1.0, 0.99);
    const rIn1 = columnPoint((i + 1) % NUM_COLS, 1.0, 0.99);
    const rOut0 = columnPoint(i, 1.0, 1.08);
    const rOut1 = columnPoint((i + 1) % NUM_COLS, 1.0, 1.08);
    deckGeos.push(
      roundMember([rIn0[0], rIn0[1] + 0.018, rIn0[2]], [rIn1[0], rIn1[1] + 0.018, rIn1[2]], 0.014, 0.014, 6),
      roundMember([rOut0[0], rOut0[1] + 0.018, rOut0[2]], [rOut1[0], rOut1[1] + 0.018, rOut1[2]], 0.014, 0.014, 6),
      roundMember(rIn0, rOut0, 0.010, 0.010, 5),
    );
    // Perimeter safety handrail: rises 1.1 m above the crown rim.
    const basePost = columnPoint(i, 1.0, 1.0);
    const postTop: Point = [basePost[0], basePost[1] + M(1.1), basePost[2]];
    deckGeos.push(roundMember(basePost, postTop, M(0.045), M(0.045), 5));
    const next = columnPoint((i + 1) % NUM_COLS, 1.0, 1.0);
    deckGeos.push(
      roundMember(postTop, [next[0], next[1] + M(1.1), next[2]], M(0.04), M(0.04), 5),
    );
  }
  const BUBBLE_RADIUS = M(1.6); // 3.2 m diameter pods
  for (let b = 0; b < 16; b += 1) {
    const pt = columnPoint((b / 16) * NUM_COLS, 1.0, 1.04);
    deckGeos.push(cylinder(M(0.3), M(0.2), M(0.3), pt[0], pt[1] + 0.012, pt[2], 8));
    bubbleGeos.push(sphere(BUBBLE_RADIUS, pt[0], pt[1] + M(2.8), pt[2], 12, 8));
    bubbleCentres.push([pt[0], pt[1] + M(2.8), pt[2]]);
  }

  const deck = add(
    'c07-tilted-rooftop-observation-deck',
    deckGeos,
    deckRim,
    'crown',
    [0, 1.05, 0],
    'accent',
  );
  if (deck) {
    deck.userData.centerElevationM = DECK_CENTRE_M;
    deck.userData.tiltDeg = RING_TILT_DEG;
    deck.userData.dropM = +((2 * TOP_RX * RING_TILT) / UNIT).toFixed(2);
    deck.userData.crownHighM = +((TOWER_H + TOP_RX * RING_TILT) / UNIT).toFixed(2);
  }
  ctx.registerNightGlow(bubbleGlass, 0xb8ecff, 1.15, 0.14);
  const bubble = add(
    'c07-bubble-tram-glass-gondolas',
    bubbleGeos,
    bubbleGlass,
    'crown',
    [0, 1.08, 0],
    'glazing',
  );
  if (bubble) {
    bubble.userData.cabinCount = 16;
    bubble.userData.cabinDiameterM = 3.2;
    bubble.userData.cabinCentres = bubbleCentres;
  }

  // ── 10. 146 m antenna: octagonal lattice cage, telescoping steel pole, 488 m lookout ──
  const mastGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k += 1) {
    const pt = (kk: number, yM: number, radiusM: number): Point => {
      const ang = Math.PI / 8 + (kk / 8) * Math.PI * 2;
      return [TOP_CX + Math.cos(ang) * M(radiusM), M(yM), TOP_CZ + Math.sin(ang) * M(radiusM)];
    };
    const cageRadius = (y: number) => 5.0 + ((3.3 - 5.0) * (y - 454)) / 20;
    // 8 inclined cage posts, base ring, intermediate rings and 4 panels of X bracing.
    mastGeos.push(roundMember(pt(k, 454, 5.0), pt(k, 474, 3.3), M(0.16), M(0.16), 8));
    for (const y of [454, 459, 464, 469, 474]) {
      const r = cageRadius(y);
      mastGeos.push(roundMember(pt(k, y, r), pt(k + 1, y, r), M(0.08), M(0.08), 6));
    }
    for (let panel = 0; panel < 4; panel += 1) {
      const ya = 454 + panel * 5;
      const yb = ya + 5;
      const ra = cageRadius(ya);
      const rb = cageRadius(yb);
      mastGeos.push(
        roundMember(pt(k, ya, ra), pt(k + 1, yb, rb), M(0.06), M(0.06), 5),
        roundMember(pt(k + 1, ya, ra), pt(k, yb, rb), M(0.06), M(0.06), 5),
      );
    }
  }

  const shaftSections = [
    { y0: 474, y1: 518, r0: 2.55, r1: 1.85 },
    { y0: 518, y1: 558, r0: 1.6, r1: 1.1 },
    { y0: 558, y1: 592, r0: 0.95, r1: 0.42 },
    { y0: 592, y1: 596, r0: 0.3, r1: 0.14 },
    { y0: 596, y1: 600, r0: 0.05, r1: 0.015 },
  ];
  for (const shaft of shaftSections) {
    mastGeos.push(
      new THREE.CylinderGeometry(
        M(shaft.r1),
        M(shaft.r0),
        M(shaft.y1 - shaft.y0),
        12,
        1,
      ).translate(TOP_CX, M((shaft.y0 + shaft.y1) / 2), TOP_CZ),
    );
  }
  for (const collar of [
    { y: 518, r: 2.75 },
    { y: 558, r: 1.65 },
    { y: 592, r: 0.68 },
  ]) {
    mastGeos.push(
      new THREE.CylinderGeometry(M(collar.r), M(collar.r), M(0.45), 16, 1).translate(
        TOP_CX,
        M(collar.y),
        TOP_CZ,
      ),
    );
  }
  // Broadcast panel antennas mounted in 3 tiers around the lower shaft.
  for (const tier of [488, 500, 512]) {
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      const radiusM = 2.5 - ((tier - 474) / 44) * 0.7 + 0.45;
      const panel = new THREE.BoxGeometry(M(0.16), M(5.0), M(0.5));
      panel.rotateY(-a);
      panel.translate(TOP_CX + Math.cos(a) * M(radiusM), M(tier), TOP_CZ + Math.sin(a) * M(radiusM));
      mastGeos.push(panel);
    }
  }
  const mast = add(
    'c08-146m-broadcast-antenna-mast',
    mastGeos,
    antennaSteel,
    'crown',
    [0, 1.65, 0],
    'accent',
  );
  if (mast) {
    mast.userData.heightM = 146;
    mast.userData.baseM = 454;
    mast.userData.topM = 600;
    mast.userData.latticePostCount = 8;
    mast.userData.latticePanels = 4;
    mast.userData.latticeBaseCircumradiusM = 5;
  }

  // 488 m outdoor "Cloud 488" lookout: annulus of 177 m² around the mast (ri 3 m, ro 8.08 m).
  const LOOKOUT_R_IN = 3.0;
  const LOOKOUT_R_OUT = Math.sqrt(177 / Math.PI + LOOKOUT_R_IN * LOOKOUT_R_IN);
  const lookoutGeos: THREE.BufferGeometry[] = [];
  const lookoutFloor = new THREE.RingGeometry(M(LOOKOUT_R_IN), M(LOOKOUT_R_OUT), 64, 1)
    .rotateX(-Math.PI / 2)
    .translate(TOP_CX, M(488), TOP_CZ);
  lookoutGeos.push(lookoutFloor);
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2;
    const x = TOP_CX + Math.cos(a) * M(LOOKOUT_R_OUT - 0.18);
    const z = TOP_CZ + Math.sin(a) * M(LOOKOUT_R_OUT - 0.18);
    lookoutGeos.push(
      roundMember([x, M(488), z], [x, M(489.2), z], M(0.05), M(0.05), 5),
    );
    if (k > 0) {
      const aPrev = ((k - 1) / 16) * Math.PI * 2;
      const xp = TOP_CX + Math.cos(aPrev) * M(LOOKOUT_R_OUT - 0.18);
      const zp = TOP_CZ + Math.sin(aPrev) * M(LOOKOUT_R_OUT - 0.18);
      lookoutGeos.push(roundMember([xp, M(489.2), zp], [x, M(489.2), z], M(0.045), M(0.045), 5));
    }
  }
  const lookout = add(
    'c08-488m-outdoor-lookout',
    lookoutGeos,
    deckRim,
    'crown',
    [0, 1.7, 0],
    'accent',
  );
  if (lookout) {
    lookout.userData.floorElevationM = 488;
    lookout.userData.areaM2 = 177;
    lookout.userData.innerRadiusM = LOOKOUT_R_IN;
    lookout.userData.outerRadiusM = +LOOKOUT_R_OUT.toFixed(2);
  }

  // Sky Drop ("极速云霄") twin guide rails, 455–485 m, on the south face of the mast.
  const skyGeos: THREE.BufferGeometry[] = [];
  const railA: Point = [TOP_CX + M(5.15), M(455), TOP_CZ - M(0.55)];
  const railB: Point = [TOP_CX + M(5.15), M(455), TOP_CZ + M(0.55)];
  const railATop: Point = [TOP_CX + M(2.95), M(485), TOP_CZ - M(0.45)];
  const railBTop: Point = [TOP_CX + M(2.95), M(485), TOP_CZ + M(0.45)];
  skyGeos.push(
    roundMember(railA, railATop, M(0.075), M(0.075), 6),
    roundMember(railB, railBTop, M(0.075), M(0.075), 6),
  );
  for (const t of [0.12, 0.45, 0.78]) {
    skyGeos.push(
      roundMember(
        [
          THREE.MathUtils.lerp(railA[0], railATop[0], t),
          THREE.MathUtils.lerp(railA[1], railATop[1], t),
          THREE.MathUtils.lerp(railA[2], railATop[2], t),
        ],
        [
          THREE.MathUtils.lerp(railB[0], railBTop[0], t),
          THREE.MathUtils.lerp(railB[1], railBTop[1], t),
          THREE.MathUtils.lerp(railB[2], railBTop[2], t),
        ],
        M(0.05),
        M(0.05),
        5,
      ),
    );
  }
  const seat = new THREE.BoxGeometry(M(1.1), M(1.8), M(1.2)).translate(
    TOP_CX + M(3.2),
    M(483.2),
    TOP_CZ,
  );
  skyGeos.push(seat);
  const skyDrop = add(
    'c08-sky-drop-rails-and-carriage',
    skyGeos,
    antennaSteel,
    'crown',
    [0, 1.7, 0],
    'accent',
  );
  if (skyDrop) {
    skyDrop.userData.fromM = 455;
    skyDrop.userData.toM = 485;
  }

  // Red / white aviation bands on the upper steel shaft.
  const bandGeos: THREE.BufferGeometry[] = [];
  for (const [y0, y1, r0, r1] of [
    [562, 567, 0.92, 0.84],
    [573, 578, 0.79, 0.71],
    [584, 589, 0.66, 0.58],
    [593.2, 595.8, 0.27, 0.17],
  ] as Array<[number, number, number, number]>) {
    bandGeos.push(
      new THREE.CylinderGeometry(M(r1 + 0.012), M(r0 + 0.012), M(y1 - y0), 12, 1).translate(
        TOP_CX,
        M((y0 + y1) / 2),
        TOP_CZ,
      ),
    );
  }
  add('c08-mast-red-white-bands', bandGeos, bandRed, 'crown', [0, 1.67, 0], 'accent');

  // Aviation obstruction beacons at the main service platforms and the tip.
  const beaconGeos: THREE.BufferGeometry[] = [];
  for (const collar of [
    { y: 518, r: 2.76 },
    { y: 558, r: 1.66 },
    { y: 592, r: 0.69 },
  ]) {
    beaconGeos.push(
      new THREE.CylinderGeometry(M(collar.r * 0.72), M(collar.r * 0.72), M(0.45), 12, 1).translate(
        TOP_CX,
        M(collar.y) + M(0.26),
        TOP_CZ,
      ),
    );
  }
  // A compact obstruction lamp on a short stem, not a large ball at the lightning rod tip.
  beaconGeos.push(sphere(0.010, TOP_CX, TOTAL_H - 0.04, TOP_CZ, 8, 6));
  ctx.registerNightGlow(beaconRed, 0xff3b30, 1.4, 0.15);
  add('c08-mast-aviation-beacons', beaconGeos, beaconRed, 'crown', [0, 1.68, 0], 'accent');
}
