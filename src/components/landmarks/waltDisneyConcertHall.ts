import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, lathe, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 44. WALT DISNEY CONCERT HALL · LOS ANGELES (华特迪士尼音乐厅 · 洛杉矶)
 * Frank Gehry (2003). Iconic deconstructivist matte-brushed stainless steel sail composition:
 * - Sculptural peak elevation: ~42.7 m (140 ft) above Grand Ave & 1st Street plinth
 * - Signature overlapping doubly-curved billowing Type-316 stainless steel sails articulated with
 *   modular ~3.04 × 1.21 m panel joints (12,500 individually shaped panels overall, 49 miles of
 *   stainless-steel panel edge if laid end to end), with staggered vertical joints per course
 * - Dramatic recessed canted glass lobby atrium with exposed diagonal steel space-frame trusses,
 *   vertical steel mullions & warm Douglas-fir interior "tree" columns visible inside
 * - A tall, tapering glass slot ("crack") rising through the Grand Avenue sail above the lobby,
 *   eight 30 × 30 ft skylights grouped in the four corners of the auditorium roof and its parapet
 * - Sweeping Grand Ave & 1st St outdoor ceremonial staircase with stainless double handrails +
 *   cantilevered corner entrance marquee, climbing ~8.2 m on 44 low limestone steps
 * - Warm Spanish limestone podium with ashlar course bands, Blue Ribbon Garden roof terrace with
 *   sculpted blue-and-white Delft mosaic Lillian Disney Memorial Rose Fountain, and mirror-polished
 *   floral Founders Room dome wrapped in eight curved lotus leaves.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Peak height ≈ 4.27 world units, footprint ~7.8 × 6.4 u.
 */
type Batch = THREE.BufferGeometry[];

/**
 * 316 stainless cladding panel module ~3.04 m wide × 1.21 m high (121 × 304 cm).
 * The facade carries 12,500 individually shaped panels; horizontal courses are continuous while
 * the vertical joints are staggered from course to course (see LA Phil fact sheet / Permasteelisa).
 * 10 m = 1 world unit, so the module is 0.304 × 0.121 u.
 */
const SAIL_PANEL_WIDTH = 0.304;
const SAIL_PANEL_HEIGHT = 0.121;

interface SailSpec {
  origin: [number, number, number];
  yaw: number;
  width: number;
  height: number;
  leanTop: number;
  bellyCurve: number;
  verticalBow: number;
  twist: number;
  topSkew: number;
  thickness?: number;
}

function evalSailPoint(spec: SailSpec, u: number, v: number, zOff: number): Point {
  const cos = Math.cos(spec.yaw);
  const sin = Math.sin(spec.yaw);
  const hAtU = spec.height * (1 + spec.topSkew * u);
  const lx = u * spec.width * (1 + 0.12 * v * Math.sin(v * Math.PI * 0.7));
  const ly = v * hAtU;
  const belly = spec.bellyCurve * (1 - 4 * u * u) * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.85));
  const vBow = spec.verticalBow * Math.sin(v * Math.PI);
  const lean = spec.leanTop * Math.pow(v, 1.25);
  const warp = spec.twist * u * v * 2.0;
  const lz = belly + vBow + lean + warp + zOff;

  return [
    spec.origin[0] + lx * cos + lz * sin,
    spec.origin[1] + ly,
    spec.origin[2] - lx * sin + lz * cos,
  ];
}

function buildBillowingSail(spec: SailSpec, uSegs = 32, vSegs = 28): THREE.BufferGeometry {
  const thick = spec.thickness ?? 0.12;
  const positions: number[] = [];
  const indices: number[] = [];
  const stride = vSegs + 1;
  const frontCount = (uSegs + 1) * stride;

  for (const zOff of [thick / 2, -thick / 2]) {
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs - 0.5;
      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        positions.push(...evalSailPoint(spec, u, v, zOff));
      }
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const i0 = iu * stride + iv;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const i0 = frontCount + iu * stride + iv;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i1, i2, i1, i3, i2);
    }
  }

  const stitchEdge = (getFront: (k: number) => number, count: number, flip: boolean) => {
    for (let k = 0; k < count; k++) {
      const f0 = getFront(k);
      const f1 = getFront(k + 1);
      const b0 = frontCount + f0;
      const b1 = frontCount + f1;
      if (flip) indices.push(f0, b0, f1, f1, b0, b1);
      else indices.push(f0, f1, b0, f1, b1, b0);
    }
  };
  stitchEdge((iu) => iu * stride + vSegs, uSegs, false);
  stitchEdge((iu) => iu * stride, uSegs, true);
  stitchEdge((iv) => iv, vSegs, false);
  stitchEdge((iv) => uSegs * stride + iv, vSegs, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface SailPanelTotals {
  horizontalJoints: number;
  verticalJoints: number;
}

/**
 * Traces the brushed stainless-steel panel joints across a curved sail face using the real
 * ~3.04 × 1.21 m panel module. Horizontal joints follow the curved course line; short vertical
 * joints stop at each course and are staggered by half a panel every other course (running bond).
 */
function pushSailPanelSeams(target: Batch, spec: SailSpec, totals: SailPanelTotals) {
  const zOut = (spec.thickness ?? 0.12) / 2 + 0.0015;
  const rows = Math.max(2, Math.round(spec.height / SAIL_PANEL_HEIGHT));
  const columns = Math.max(2, Math.round(spec.width / SAIL_PANEL_WIDTH));
  const steps = 12;
  // Horizontal sheet-panel joint lines.
  for (let hb = 1; hb < rows; hb++) {
    const v = hb / rows;
    for (let s = 0; s < steps; s++) {
      const u0 = s / steps - 0.5;
      const u1 = (s + 1) / steps - 0.5;
      target.push(bar(evalSailPoint(spec, u0, v, zOut), evalSailPoint(spec, u1, v, zOut), 0.0024, 0.0034));
      totals.horizontalJoints += 1;
    }
  }
  // Short vertical joints, staggered half a panel on alternate courses.
  for (let r = 0; r < rows; r++) {
    const v0 = r / rows;
    const v1 = (r + 1) / rows;
    const shifted = r % 2 === 1;
    const count = shifted ? columns : columns - 1;
    for (let c = 0; c < count; c++) {
      const u = (shifted ? (c + 0.5) / columns : (c + 1) / columns) - 0.5;
      if (u <= -0.5 || u >= 0.5) continue;
      target.push(bar(evalSailPoint(spec, u, v0, zOut), evalSailPoint(spec, u, v1, zOut), 0.0024, 0.0034));
      totals.verticalJoints += 1;
    }
  }
  return { rows, columns };
}

interface PetalSpec {
  cx: number;
  cz: number;
  yBase: number;
  baseRadius: number;
  angle: number;
  length: number;
  width: number;
  lift: number;
  cup: number;
}

/**
 * One tapered, upward-curling petal shell in the XZ/radial plane. Used for both the blue-and-white
 * Delft porcelain petals of "A Rose for Lilly" and the polished Founders Room crown leaves.
 */
function buildPetalGeometry(spec: PetalSpec, sSegs = 7, tSegs = 6): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const stride = tSegs + 1;
  const dirX = Math.cos(spec.angle);
  const dirZ = Math.sin(spec.angle);
  const sideX = -dirZ;
  const sideZ = dirX;
  for (let si = 0; si <= sSegs; si++) {
    const s = si / sSegs;
    const radial = spec.baseRadius + s * spec.length;
    const y = spec.yBase + spec.lift * Math.pow(s, 1.45);
    const halfWidth = spec.width * 0.5 * Math.sin(Math.PI * (0.08 + 0.84 * s));
    for (let ti = 0; ti <= tSegs; ti++) {
      const t = (ti / tSegs) * 2 - 1;
      const yCup = y + spec.cup * t * t * (0.35 + 0.65 * s);
      positions.push(
        spec.cx + dirX * radial + sideX * t * halfWidth,
        yCup,
        spec.cz + dirZ * radial + sideZ * t * halfWidth,
      );
    }
  }
  for (let si = 0; si < sSegs; si++) {
    for (let ti = 0; ti < tSegs; ti++) {
      const a = si * stride + ti;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface SailSlotSpec {
  v0: number;
  v1: number;
  u0Bottom: number;
  u1Bottom: number;
  u0Top: number;
  u1Top: number;
}

/**
 * A glazed patch applied a few centimetres outside the sail surface: the real building's tall
 * vertical glass slot between the Grand Avenue sails (the "crack of glass" at the lobby atrium).
 */
function buildSailGlassSlot(spec: SailSpec, slot: SailSlotSpec, zOff = 0.066) {
  const uSegs = 4;
  const vSegs = 18;
  const positions: number[] = [];
  const indices: number[] = [];
  const stride = uSegs + 1;
  for (let iv = 0; iv <= vSegs; iv++) {
    const fv = iv / vSegs;
    const v = slot.v0 + (slot.v1 - slot.v0) * fv;
    const u0 = slot.u0Bottom + (slot.u0Top - slot.u0Bottom) * fv;
    const u1 = slot.u1Bottom + (slot.u1Top - slot.u1Bottom) * fv;
    for (let iu = 0; iu <= uSegs; iu++) {
      positions.push(...evalSailPoint(spec, u0 + (u1 - u0) * (iu / uSegs), v, zOff));
    }
  }
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildWaltDisneyConcertHall(ctx: ArchitectureBuilderContext) {
  const matteSteel = stone(ctx, 0xd4dae0, 0.38, 0.78, 'brushedMetal');
  const brightSteel = stone(ctx, 0xe8eef4, 0.14, 0.92, 'brushedMetal');
  const shadowSteel = stone(ctx, 0x949ea8, 0.36, 0.72, 'brushedMetal');
  const panelSeam = stone(ctx, 0xa8b0b8, 0.44, 0.68, 'brushedMetal');
  const spanishLimestone = stone(ctx, 0xd9cbb7, 0.76, 0.03, 'sandstone');
  const limestoneTrim = stone(ctx, 0xc9b9a3, 0.80, 0.03, 'sandstone');
  const plazaGranite = stone(ctx, 0xa8a39b, 0.84, 0.03, 'masonry');
  const lobbyGlass = stone(ctx, 0x3b5468, 0.13, 0.32, 'architecturalGlass');
  const darkMullion = stone(ctx, 0x262c32, 0.40, 0.64, 'wroughtIron');
  const douglasFir = stone(ctx, 0xa46b3e, 0.64, 0.04, 'timber');
  const gardenGreen = stone(ctx, 0x566c4c, 0.90, 0.0, 'plaster');
  const gardenCanopy = stone(ctx, 0x415d3b, 0.86, 0.0, 'plaster');
  const gardenTrunk = stone(ctx, 0x6f5137, 0.82, 0.02, 'timber');
  // "A Rose for Lilly": more than 200 broken Royal Blue Delft porcelain vases, blue-and-white mosaic.
  const porcelainWhite = stone(ctx, 0xeef1ee, 0.26, 0.04, 'glazedCeramic');
  const porcelainBlue = stone(ctx, 0x6f96b9, 0.22, 0.05, 'glazedCeramic');
  porcelainWhite.side = THREE.DoubleSide;
  porcelainBlue.side = THREE.DoubleSide;
  const foundersLeafSteel = stone(ctx, 0xe8eef4, 0.14, 0.92, 'brushedMetal');
  foundersLeafSteel.side = THREE.DoubleSide;

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `walt-disney-concert-hall:${name}`;
    return mesh;
  };

  // ── 1. Grand Avenue Limestone Podium, Blue Ribbon Garden & Sweeping Corner Staircase ──
  const plinthGeos: Batch = [];
  const limestoneGeos: Batch = [];
  const limestoneCourseGeos: Batch = [];
  const stairGeos: Batch = [];
  const handrailGeos: Batch = [];
  const gardenGeos: Batch = [];
  const fountainGeos: Batch = [];

  plinthGeos.push(box(7.80, 0.14, 6.40, 0, 0.07, 0));

  // Warm Spanish limestone acoustic podium & terraced garden walls (0.14 -> 0.88)
  limestoneGeos.push(box(5.90, 0.72, 4.70, -0.15, 0.50, -0.10));
  limestoneGeos.push(box(1.55, 0.58, 3.60, -2.95, 0.43, -0.35));
  limestoneGeos.push(box(4.60, 0.34, 1.05, 0.35, 0.31, 2.15));
  // Horizontal limestone ashlar course bands & coping ledges along the base podium
  for (const cy of [0.32, 0.58, 0.84]) {
    limestoneCourseGeos.push(box(5.96, 0.028, 4.76, -0.15, cy, -0.10));
  }
  limestoneCourseGeos.push(box(1.62, 0.045, 3.66, -2.95, 0.73, -0.35));
  limestoneCourseGeos.push(box(4.66, 0.036, 1.10, 0.35, 0.48, 2.15));

  // Blue Ribbon Garden terrace planting bed (~one-acre roof garden in reality; the west terrace is
  // the modelled band) & the sculpted blue-and-white Lillian Disney Memorial Rose Fountain.
  gardenGeos.push(box(1.25, 0.06, 2.75, -2.95, 0.75, -0.35));
  const gardenFountainBaseY = 0.78;
  const fountainBlueGeos: Batch = [];
  const fountainBaseProfile: Plan[] = [
    [0.0, 0.0],
    [0.23, 0.0],
    [0.30, 0.025],
    [0.27, 0.07],
    [0.0, 0.07],
  ];
  fountainGeos.push(lathe(fountainBaseProfile, -2.95, gardenFountainBaseY, 0.18, 20));
  // Three overlapping rings of cupped petals (white porcelain outside, blue Delft inside).
  const fountainPetalRings: Array<{
    count: number;
    angleOffset: number;
    length: number;
    width: number;
    lift: number;
    cup: number;
    blue: boolean;
  }> = [
    { count: 10, angleOffset: 0.0, length: 0.34, width: 0.30, lift: 0.14, cup: 0.055, blue: false },
    { count: 8, angleOffset: Math.PI / 8, length: 0.26, width: 0.24, lift: 0.24, cup: 0.045, blue: true },
    { count: 6, angleOffset: 0.22, length: 0.16, width: 0.17, lift: 0.30, cup: 0.03, blue: true },
  ];
  let fountainPetalCount = 0;
  for (const ring of fountainPetalRings) {
    for (let p = 0; p < ring.count; p++) {
      const angle = ring.angleOffset + (p / ring.count) * Math.PI * 2;
      const petal = buildPetalGeometry({
        cx: -2.95,
        cz: 0.18,
        yBase: gardenFountainBaseY,
        baseRadius: 0.065,
        angle,
        length: ring.length,
        width: ring.width,
        lift: ring.lift,
        cup: ring.cup,
      });
      (ring.blue ? fountainBlueGeos : fountainGeos).push(petal);
      fountainPetalCount += 1;
    }
  }

  // Blue Ribbon Garden trees: five small multi-sphere canopies on slim trunks along the west terrace.
  const gardenTreeCanopyGeos: Batch = [];
  const gardenTreeTrunkGeos: Batch = [];
  const gardenTrees: Array<[number, number, number, number]> = [
    [-3.40, 0.78, -1.30, 0.22],
    [-2.60, 0.78, -1.10, 0.17],
    [-3.42, 0.78, 0.82, 0.21],
    [-2.62, 0.78, 0.86, 0.16],
    [-3.42, 0.78, -0.85, 0.15],
  ];
  for (const [tx, ty, tz, radius] of gardenTrees) {
    gardenTreeTrunkGeos.push(cylinder(0.022, 0.013, 0.42, tx, ty, tz, 6));
    gardenTreeCanopyGeos.push(
      new THREE.IcosahedronGeometry(radius, 1).translate(tx, ty + 0.42 + radius * 0.62, tz),
      new THREE.IcosahedronGeometry(radius * 0.72, 1).translate(
        tx + 0.05,
        ty + 0.42 + radius * 1.02,
        tz - 0.05,
      ),
    );
  }

  // Sweeping Grand Avenue & 1st Street Corner Ceremonial Staircase.
  // 44 low stone risers climb ~8.2 m from the sidewalk to the podium (≈18.6 cm rise / 27.7 cm tread)
  // instead of fourteen oversized steps. Low sloped stone cheek walls hug both edges.
  const STAIR_STEPS = 44;
  const STAIR_BOTTOM_Y = 0.04;
  const STAIR_TOP_Y = 0.86;
  const STAIR_BOTTOM_Z = 2.96;
  const STAIR_TOP_Z = 1.74;
  const STAIR_BOTTOM_X = 2.45;
  const STAIR_TOP_X = 1.85;
  const stairRise = (STAIR_TOP_Y - STAIR_BOTTOM_Y) / STAIR_STEPS;
  const stairTread = (STAIR_BOTTOM_Z - STAIR_TOP_Z) / STAIR_STEPS;
  for (let s = 0; s < STAIR_STEPS; s++) {
    const top = STAIR_BOTTOM_Y + (s + 1) * stairRise;
    const z = STAIR_BOTTOM_Z - (s + 0.5) * stairTread;
    const x = THREE.MathUtils.lerp(STAIR_BOTTOM_X, STAIR_TOP_X, (s + 0.5) / STAIR_STEPS);
    stairGeos.push(box(1.38, top, stairTread + 0.014, x, top / 2, z));
  }
  // Low sloped limestone cheek walls (not the tall diagonal fin-like wing walls of the old model).
  stairGeos.push(bar([3.14, 0.18, 2.98], [2.54, 0.96, 1.76], 0.09, 0.22));
  stairGeos.push(bar([1.76, 0.18, 2.98], [1.16, 0.96, 1.76], 0.09, 0.22));
  // Three slender brushed stainless-steel rails (two edges + centre) with nine posts each.
  const RAIL_BOTTOM_Y = STAIR_BOTTOM_Y + 0.09;
  const RAIL_TOP_Y = STAIR_TOP_Y + 0.09;
  let handrailPostCount = 0;
  for (const [x0, x1] of [
    [3.12, 2.52],
    [2.45, 1.85],
    [1.78, 1.18],
  ] as const) {
    handrailGeos.push(bar([x0, RAIL_BOTTOM_Y, 2.95], [x1, RAIL_TOP_Y, 1.72], 0.012, 0.012));
    for (let p = 0; p <= 8; p++) {
      const f = p / 8;
      const px = THREE.MathUtils.lerp(x0, x1, f);
      const pz = THREE.MathUtils.lerp(2.95, 1.72, f);
      const stepY = THREE.MathUtils.lerp(STAIR_BOTTOM_Y, STAIR_TOP_Y, f);
      handrailGeos.push(cylinder(0.0045, 0.0045, 0.09, px, stepY, pz, 6));
      handrailPostCount += 1;
    }
  }
  // Cantilevered stainless-steel corner entrance marquee hovering above the Grand Ave lobby doors
  handrailGeos.push(box(1.56, 0.055, 0.64, 0.82, 1.24, 2.38));

  add('c01-bunker-hill-plaza-base', plinthGeos, plazaGranite, 'foundation', [0, -0.45, 0]);
  add('c02-spanish-limestone-podium', limestoneGeos, spanishLimestone, 'foundation', [0, -0.25, 0]);
  add('c02-limestone-ashlar-courses', limestoneCourseGeos, limestoneTrim, 'foundation', [0, -0.23, 0]);
  add('c02-blue-ribbon-garden-beds', gardenGeos, gardenGreen, 'foundation', [-0.30, -0.18, 0]);
  const gardenTreeCanopies = add(
    'c02-blue-ribbon-garden-trees',
    gardenTreeCanopyGeos,
    gardenCanopy,
    'facade',
    [-0.30, -0.10, 0],
  );
  if (gardenTreeCanopies) gardenTreeCanopies.userData.treeCount = gardenTrees.length;
  const gardenTreeTrunks = add(
    'c02-blue-ribbon-garden-tree-trunks',
    gardenTreeTrunkGeos,
    gardenTrunk,
    'facade',
    [-0.30, -0.10, 0],
  );
  if (gardenTreeTrunks) gardenTreeTrunks.userData.treeCount = gardenTrees.length;
  const roseFountain = add(
    'c02-lillian-disney-rose-fountain',
    fountainGeos,
    porcelainWhite,
    'facade',
    [-0.35, -0.10, 0.10],
    'accent',
  );
  if (roseFountain) {
    roseFountain.userData.petalCount = fountainPetalCount;
    roseFountain.userData.petalRingCounts = fountainPetalRings.map((ring) => ring.count);
    roseFountain.userData.delftVaseCount = 200;
    roseFountain.userData.mosaicPorcelain = 'Royal Blue Delft blue-and-white';
  }
  add(
    'c02-lillian-disney-rose-fountain-blue-petals',
    fountainBlueGeos,
    porcelainBlue,
    'facade',
    [-0.35, -0.10, 0.10],
    'accent',
  );
  const staircase = add(
    'c02-grand-ave-corner-staircase',
    stairGeos,
    spanishLimestone,
    'foundation',
    [0.30, -0.15, 0.45],
  );
  if (staircase) {
    staircase.userData.stepCount = STAIR_STEPS;
    staircase.userData.riserHeightMetres = stairRise * 10;
    staircase.userData.treadDepthMetres = stairTread * 10;
    staircase.userData.totalRiseMetres = (STAIR_TOP_Y - STAIR_BOTTOM_Y) * 10;
  }
  const stairRails = add(
    'c02-stair-handrails-and-marquee',
    handrailGeos,
    brightSteel,
    'facade',
    [0.32, -0.10, 0.48],
    'accent',
  );
  if (stairRails) {
    stairRails.userData.handrailCount = 3;
    stairRails.userData.handrailPostCount = handrailPostCount;
  }

  // ── 2. Inner Acoustic Auditorium Core, Douglas-Fir Lobby Columns & Space-Frame Glass Atrium ──
  const coreGeos: Batch = [];
  const lobbyGlassGeos: Batch = [];
  const mullionGeos: Batch = [];
  const firTreeGeos: Batch = [];

  coreGeos.push(box(4.30, 2.55, 3.30, -0.15, 2.05, -0.22));
  coreGeos.push(box(2.80, 0.72, 2.40, -0.10, 3.45, -0.35));

  // Warm Douglas-fir interior sculptural "tree trunk" columns recessed cleanly inside the Grand Ave glass atrium
  for (const [fx, fz] of [
    [0.42, 1.24],
    [1.14, 1.30],
    [1.60, 0.68],
  ] as const) {
    firTreeGeos.push(cylinder(0.10, 0.14, 1.52, fx, 0.54, fz, 12));
  }

  // Grand Avenue (+Z), 1st Street (+X) & BP Hall (-X) recessed canted glass walls
  lobbyGlassGeos.push(new THREE.BoxGeometry(1.38, 0.68, 0.045).rotateX(-0.075).translate(0.82, 0.875, 2.31));
  lobbyGlassGeos.push(new THREE.BoxGeometry(0.043, 1.32, 1.16).rotateZ(0.09).translate(2.14, 1.22, 0.60));
  lobbyGlassGeos.push(box(1.85, 1.25, 0.08, -1.75, 1.24, 1.88));

  // Steel-framed doors and transoms stay below the marquee and align to the glazing.
  for (let i = -4; i <= 4; i++) {
    const mx = 0.82 + i * 0.17;
    mullionGeos.push(bar([mx, 0.535, 2.355], [mx, 1.215, 2.306], 0.013, 0.016));
  }
  for (const y of [0.54, 0.99, 1.213]) {
    const z = 2.355 - 0.075 * (y - 0.535);
    mullionGeos.push(bar([0.13, y, z], [1.51, y, z], 0.015, 0.017));
  }
  // First Street side glazing and its attached frame.
  for (let k = -3; k <= 3; k++) {
    const mz = 0.60 + k * 0.19;
    mullionGeos.push(bar([2.22, 0.563, mz], [2.102, 1.877, mz], 0.014, 0.018));
  }
  for (let j = 0; j < 4; j++) {
    const hy = 0.567 + j * 0.435;
    const hx = 2.22 - (hy - 0.563) * 0.09;
    mullionGeos.push(bar([hx, hy, 0.02], [hx, hy, 1.18], 0.014, 0.017));
  }
  // BP Hall West window mullions
  for (let i = -3; i <= 3; i++) {
    mullionGeos.push(box(0.022, 1.26, 0.095, -1.75 + i * 0.28, 1.24, 1.88));
  }

  // Exposed diagonal steel bracing across the leaning Grand Avenue and 1st Street glazing.
  const trussGeos: Batch = [];
  const frontGlassZ = (y: number) => 2.31 - 0.075 * (y - 0.875) + 0.02;
  trussGeos.push(bar([0.25, 0.6, frontGlassZ(0.6)], [1.4, 1.16, frontGlassZ(1.16)], 0.012, 0.016));
  trussGeos.push(bar([0.25, 1.16, frontGlassZ(1.16)], [1.4, 0.6, frontGlassZ(0.6)], 0.012, 0.016));
  const sideGlassX = (y: number) => 2.22 - (y - 0.563) * 0.09 + 0.02;
  trussGeos.push(bar([sideGlassX(0.62), 0.62, 0.18], [sideGlassX(1.2), 1.2, 1.05], 0.012, 0.016));
  trussGeos.push(bar([sideGlassX(1.2), 1.2, 0.18], [sideGlassX(0.62), 0.62, 1.05], 0.012, 0.016));
  const lobbyTruss = add(
    'c04-lobby-diagonal-steel-truss',
    trussGeos,
    darkMullion,
    'facade',
    [0.24, 0.22, 0.4],
    'dark',
  );
  if (lobbyTruss) lobbyTruss.userData.diagonalBraceCount = 4;

  // Auditorium roof: eight 30 × 30 ft skylights grouped two per corner + a slim perimeter parapet.
  const skylightGeos: Batch = [];
  const skylightFrameGeos: Batch = [];
  const skylightCentres: Array<[number, number]> = [];
  const ROOF_Y = 3.816;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const inward of [0, 0.44]) {
        const cx = -0.1 + sx * 1.02 - sx * inward;
        const cz = -0.35 + sz * 0.82;
        skylightGeos.push(box(0.31, 0.018, 0.29, cx, ROOF_Y + 0.008, cz));
        skylightFrameGeos.push(box(0.37, 0.012, 0.35, cx, ROOF_Y - 0.004, cz));
        skylightCentres.push([cx, cz]);
      }
    }
  }
  const roofParapetGeos: Batch = [
    box(2.84, 0.05, 0.05, -0.1, 3.835, -1.55),
    box(2.84, 0.05, 0.05, -0.1, 3.835, 0.85),
    box(0.05, 0.05, 2.4, -1.5, 3.835, -0.35),
    box(0.05, 0.05, 2.4, 1.3, 3.835, -0.35),
  ];

  add('c03-inner-auditorium-core', coreGeos, shadowSteel, 'structure', [0, 0.15, 0], 'dark');
  const firColumns = add(
    'c03-douglas-fir-lobby-columns',
    firTreeGeos,
    douglasFir,
    'structure',
    [0.15, 0.18, 0.28],
  );
  if (firColumns) firColumns.userData.treeColumnCount = 3;
  ctx.registerNightGlow(lobbyGlass, 0xffd28a, 1.05, 0.06);
  const lobbyGlazing = add(
    'c04-canted-glass-lobby-atrium',
    lobbyGlassGeos,
    lobbyGlass,
    'facade',
    [0.22, 0.20, 0.38],
    'glazing',
  );
  if (lobbyGlazing) {
    lobbyGlazing.userData.glazingBays = {
      frontVerticalMullions: 9,
      frontTransoms: 3,
      firstStreetVerticalMullions: 7,
      firstStreetTransoms: 4,
      bpHallMullions: 7,
    };
  }
  const lobbyMullions = add(
    'c04-lobby-steel-mullions',
    mullionGeos,
    darkMullion,
    'facade',
    [0.24, 0.22, 0.40],
    'dark',
  );
  if (lobbyMullions) lobbyMullions.userData.mullionBarCount = 30;
  const skylights = add(
    'c09-auditorium-roof-skylights',
    skylightGeos,
    lobbyGlass,
    'crown',
    [0, 1.15, 0],
    'glazing',
  );
  if (skylights) {
    skylights.userData.skylightCount = skylightCentres.length;
    skylights.userData.cornerClusterCount = 4;
    skylights.userData.skylightNominalFeet = 30;
    skylights.userData.skylightCentres = skylightCentres;
  }
  add(
    'c09-auditorium-roof-skylight-frames',
    skylightFrameGeos,
    darkMullion,
    'crown',
    [0, 1.15, 0],
    'dark',
  );
  add('c09-auditorium-roof-parapet', roofParapetGeos, matteSteel, 'crown', [0, 1.15, 0], 'accent');

  // ── 3. Signature Frank Gehry Billowing Matte Stainless Steel Sails + Standing-Seam Panel Ribs ──
  const frontSails: Batch = [];
  const sideRearSails: Batch = [];
  const crownSails: Batch = [];
  const sailSeamGeos: Batch = [];
  const sailPanelRows: number[] = [];
  const sailPanelColumns: number[] = [];
  const sailPanelTotals: SailPanelTotals = { horizontalJoints: 0, verticalJoints: 0 };

  const frontSpecs: SailSpec[] = [
    {
      origin: [1.55, 0.72, 1.72],
      yaw: 0.42,
      width: 2.85,
      height: 3.32,
      leanTop: 0.58,
      bellyCurve: 0.62,
      verticalBow: -0.34,
      twist: 0.28,
      topSkew: 0.16,
    },
    {
      origin: [-0.52, 0.68, 1.72],
      yaw: -0.14,
      width: 2.38,
      height: 2.98,
      leanTop: -0.42,
      bellyCurve: -0.44,
      verticalBow: 0.30,
      twist: -0.18,
      topSkew: -0.18,
    },
    {
      origin: [-2.18, 0.56, 1.48],
      yaw: -0.58,
      width: 2.45,
      height: 2.62,
      leanTop: 0.46,
      bellyCurve: 0.52,
      verticalBow: -0.24,
      twist: 0.24,
      topSkew: 0.14,
    },
  ];
  for (const spec of frontSpecs) {
    frontSails.push(buildBillowingSail(spec));
    const grid = pushSailPanelSeams(sailSeamGeos, spec, sailPanelTotals);
    sailPanelRows.push(grid.rows);
    sailPanelColumns.push(grid.columns);
  }

  const sideSpecs: SailSpec[] = [
    {
      origin: [2.52, 0.68, -0.35],
      yaw: Math.PI / 2 - 0.12,
      width: 3.40,
      height: 2.86,
      leanTop: 0.44,
      bellyCurve: 0.54,
      verticalBow: -0.26,
      twist: -0.26,
      topSkew: -0.15,
    },
    {
      origin: [-2.68, 0.64, -0.42],
      yaw: -Math.PI / 2 + 0.14,
      width: 3.30,
      height: 2.74,
      leanTop: 0.38,
      bellyCurve: 0.46,
      verticalBow: -0.22,
      twist: 0.20,
      topSkew: 0.16,
    },
    {
      origin: [0.88, 0.66, -2.05],
      yaw: Math.PI - 0.18,
      width: 2.95,
      height: 2.92,
      leanTop: 0.42,
      bellyCurve: 0.48,
      verticalBow: -0.25,
      twist: 0.18,
      topSkew: -0.14,
    },
    {
      origin: [-1.32, 0.62, -1.96],
      yaw: Math.PI + 0.22,
      width: 2.65,
      height: 2.68,
      leanTop: -0.32,
      bellyCurve: 0.42,
      verticalBow: 0.28,
      twist: -0.20,
      topSkew: 0.16,
    },
  ];
  for (const spec of sideSpecs) {
    sideRearSails.push(buildBillowingSail(spec));
    const grid = pushSailPanelSeams(sailSeamGeos, spec, sailPanelTotals);
    sailPanelRows.push(grid.rows);
    sailPanelColumns.push(grid.columns);
  }

  const crownSpecs: SailSpec[] = [
    {
      origin: [0.32, 2.38, 0.46],
      yaw: 0.26,
      width: 2.75,
      height: 1.72,
      leanTop: 0.36,
      bellyCurve: 0.44,
      verticalBow: -0.18,
      twist: 0.22,
      topSkew: 0.15,
    },
    {
      origin: [-0.62, 2.42, -0.48],
      yaw: -2.42,
      width: 2.60,
      height: 1.66,
      leanTop: 0.32,
      bellyCurve: 0.40,
      verticalBow: -0.16,
      twist: -0.18,
      topSkew: -0.12,
    },
  ];
  for (const spec of crownSpecs) {
    crownSails.push(buildBillowingSail(spec));
    const grid = pushSailPanelSeams(sailSeamGeos, spec, sailPanelTotals);
    sailPanelRows.push(grid.rows);
    sailPanelColumns.push(grid.columns);
  }

  // Tall vertical glass slot ("crack of glass") rising through the upper Grand Avenue sail above
  // the lobby, bounded by dark steel mullions and five transoms.
  const frontGlassSlot: SailSlotSpec = {
    v0: 0.16,
    v1: 0.74,
    u0Bottom: -0.315,
    u1Bottom: -0.13,
    u0Top: -0.275,
    u1Top: -0.16,
  };
  const glassSlotGeos: Batch = [buildSailGlassSlot(frontSpecs[0], frontGlassSlot) ];
  const glassSlotMullionGeos: Batch = [];
  const slotZ = 0.066;
  const slotPoint = (u: number, v: number) => evalSailPoint(frontSpecs[0], u, v, slotZ);
  const slotRow = (fv: number) => {
    const v = frontGlassSlot.v0 + (frontGlassSlot.v1 - frontGlassSlot.v0) * fv;
    return {
      v,
      u0: frontGlassSlot.u0Bottom + (frontGlassSlot.u0Top - frontGlassSlot.u0Bottom) * fv,
      u1: frontGlassSlot.u1Bottom + (frontGlassSlot.u1Top - frontGlassSlot.u1Bottom) * fv,
    };
  };
  for (let i = 1; i <= 5; i++) {
    const row = slotRow(i / 6);
    glassSlotMullionGeos.push(bar(slotPoint(row.u0, row.v), slotPoint(row.u1, row.v), 0.012, 0.016));
  }
  const slotBottom = slotRow(0);
  const slotTop = slotRow(1);
  const slotFrame = (a: ReturnType<typeof slotRow>, b: ReturnType<typeof slotRow>) => {
    glassSlotMullionGeos.push(bar(slotPoint(a.u0, a.v), slotPoint(b.u0, b.v), 0.014, 0.018));
    glassSlotMullionGeos.push(bar(slotPoint(a.u1, a.v), slotPoint(b.u1, b.v), 0.014, 0.018));
  };
  glassSlotMullionGeos.push(
    bar(slotPoint(slotBottom.u0, slotBottom.v), slotPoint(slotBottom.u1, slotBottom.v), 0.014, 0.018),
    bar(slotPoint(slotTop.u0, slotTop.v), slotPoint(slotTop.u1, slotTop.v), 0.014, 0.018),
  );
  slotFrame(slotBottom, slotTop);
  glassSlotMullionGeos.push(
    bar(
      slotPoint((slotBottom.u0 + slotBottom.u1) / 2, slotBottom.v),
      slotPoint((slotTop.u0 + slotTop.u1) / 2, slotTop.v),
      0.012,
      0.016,
    ),
  );
  const sailGlassSlot = add(
    'c04-foyer-vertical-glass-slot',
    glassSlotGeos,
    lobbyGlass,
    'facade',
    [0.22, 0.44, 0.74],
    'glazing',
  );
  if (sailGlassSlot) {
    sailGlassSlot.userData.slotKind = 'vertical-sail-crack';
    sailGlassSlot.userData.transomCount = 5;
  }
  const slotMullions = add(
    'c04-foyer-slot-mullions',
    glassSlotMullionGeos,
    darkMullion,
    'facade',
    [0.22, 0.44, 0.74],
    'dark',
  );
  if (slotMullions) slotMullions.userData.transomCount = 5;

  // Sculpted mirror-polished stainless-steel Founders Room floral lotus lantern crown on NE shoulder!
  const foundersDome: Batch = [];
  const foundersProfile: Plan[] = [
    [0.64, 0.0],
    [0.72, 0.28],
    [0.64, 0.64],
    [0.44, 0.96],
    [0.18, 1.24],
    [0.04, 1.34],
  ];
  foundersDome.push(lathe(foundersProfile, 1.56, 2.86, -0.82, 24));
  // Recessed-looking standing joints follow the stainless shell between profile breakpoints.
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const shellPoint = ([radius, y]: Plan): Point =>
      [1.56 + Math.cos(a) * (radius + 0.002), 2.86 + y, -0.82 + Math.sin(a) * (radius + 0.002)];
    for (let i = 0; i < foundersProfile.length - 1; i++) {
      foundersDome.push(bar(shellPoint(foundersProfile[i]), shellPoint(foundersProfile[i + 1]), 0.006, 0.006));
    }
  }
  // Eight polished stainless lotus leaves wrap the dome like the petals of the Founders Room crown.
  const foundersLeafGeos: Batch = [];
  for (let p = 0; p < 8; p++) {
    const angle = (p / 8) * Math.PI * 2 + Math.PI / 8;
    foundersLeafGeos.push(
      buildPetalGeometry(
        {
          cx: 1.56,
          cz: -0.82,
          yBase: 2.9,
          baseRadius: 0.5,
          angle,
          length: 0.34,
          width: 0.36,
          lift: 0.3,
          cup: 0.055,
        },
        6,
        5,
      ),
    );
  }
  const foundersLeaves = add(
    'c08-founders-room-lotus-leaves',
    foundersLeafGeos,
    foundersLeafSteel,
    'crown',
    [0.45, 1.25, -0.35],
    'accent',
  );
  if (foundersLeaves) foundersLeaves.userData.petalCount = 8;

  const frontSailMesh = add(
    'c05-grand-ave-billowing-sails',
    frontSails,
    matteSteel,
    'facade',
    [0.15, 0.45, 0.65],
  );
  if (frontSailMesh) {
    frontSailMesh.userData.sailCount = 3;
    frontSailMesh.userData.sailRole = 'grand-avenue-front';
  }
  const sideSailMesh = add(
    'c06-perimeter-flank-and-rear-sails',
    sideRearSails,
    matteSteel,
    'facade',
    [-0.25, 0.40, -0.45],
  );
  if (sideSailMesh) {
    sideSailMesh.userData.sailCount = 4;
    sideSailMesh.userData.sailRole = 'first-street-flanks-and-rear';
  }
  const sailSeams = add('c06-sail-standing-seam-ribs', sailSeamGeos, panelSeam, 'facade', [0, 0.48, 0.15], 'accent');
  if (sailSeams) {
    sailSeams.userData.panelModuleMetres = { width: 3.04, height: 1.21 };
    sailSeams.userData.panelRowsPerSail = sailPanelRows;
    sailSeams.userData.panelColumnsPerSail = sailPanelColumns;
    sailSeams.userData.staggeredVerticalJoints = true;
    sailSeams.userData.verticalJointStaggerFraction = 0.5;
    sailSeams.userData.horizontalJointSegments = sailPanelTotals.horizontalJoints;
    sailSeams.userData.verticalJointSegments = sailPanelTotals.verticalJoints;
  }
  const crownSailMesh = add(
    'c07-upper-acoustic-crown-sails',
    crownSails,
    brightSteel,
    'crown',
    [0, 1.15, 0],
    'accent',
  );
  if (crownSailMesh) {
    crownSailMesh.userData.sailCount = 2;
    crownSailMesh.userData.sailRole = 'upper-acoustic-crown';
  }
  add('c08-founders-room-polished-crown', foundersDome, brightSteel, 'crown', [0.45, 1.25, -0.35], 'accent');
}
