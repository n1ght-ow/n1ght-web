import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  gridSurface,
  pbrMat,
  relief,
  rotate,
  sphere,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

const TAU = Math.PI * 2;
const CARDINALS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];

const ELIZABETH_TOTAL_M = 96.3;
const ELIZABETH_TOTAL_U = 7.7475;
const ELIZABETH_METRES = ELIZABETH_TOTAL_U / ELIZABETH_TOTAL_M;
const DIAL_RADIUS = 3.5 * ELIZABETH_METRES; // 0.28158 u (7.0 m diameter)
const DIAL_Y = 55 * ELIZABETH_METRES; // 4.42484 u (55.0 m center)

// Vertical & horizontal datum constants aligned to 2022-2024 photos and UK Parliament specs.
const PLINTH_TOP_Y = 0.258; // 3.2 m
const SHAFT_W = 0.965; // 12.0 m square shaft
const SHAFT_HALF = SHAFT_W / 2; // 0.4825 u
const SHAFT_TIERS = 5;
const SHAFT_TOP_Y = 3.700; // 46.0 m
const SHAFT_TIER_H = (SHAFT_TOP_Y - PLINTH_TOP_Y) / SHAFT_TIERS; // 0.6884 u

const CORBEL_TOP_Y = 4.038; // 50.2 m
const CLOCK_W = 1.076; // 13.37 m overhanging clock stage
const CLOCK_HALF = CLOCK_W / 2; // 0.538 u
const CLOCK_TOP_Y = 4.755; // 59.1 m
const CLOCK_STONE_FRONT_Z = 0.566; // frameWithHole at z=0.491, depth=0.075

const BELFRY_BOTTOM_Y = 4.907; // 61.0 m (tucked behind parapet)
const BELFRY_TOP_Y = 5.300; // 65.9 m (clears lower frieze bottom bar at 5.300..5.312)
const BELFRY_W = 0.920; // 11.44 m setback belfry (leaves open daylight gap to corner pinnacles)
const BELFRY_HALF = BELFRY_W / 2; // 0.460 u

const LOWER_FRIEZE_Y = 5.336; // center of lower eaves heraldic band
const LOWER_ROOF_RINGS: Array<[number, number]> = [
  [5.374, 0.935],
  [5.486, 0.840],
  [5.602, 0.752],
  [5.720, 0.674],
  [5.838, 0.606],
  [5.950, 0.548],
];

const AYRTON_BASE_Y = 5.950; // 74.0 m
const AYRTON_TOP_Y = 6.460; // 80.3 m
const AYRTON_GALLERY_W = 0.576;
const AYRTON_ARCADE_W = 0.504;
const AYRTON_CORE_W = 0.376;

const UPPER_FRIEZE_Y = 6.488;
const UPPER_SPIRE_RINGS: Array<[number, number]> = [
  [6.510, 0.486],
  [6.630, 0.382],
  [6.762, 0.296],
  [6.894, 0.222],
  [7.026, 0.160],
  [7.158, 0.109],
  [7.290, 0.068],
  [7.420, 0.040],
];

// The opal dial is glazed behind the stone/gilt square frame.
// Stone front is at z=0.566; pane back=0.520, depth=0.009 -> pane front=0.529 (recess = 0.037 u).
const ELIZABETH_DIAL_RECESS = 0.037;
const DIAL_BACK_Z = CLOCK_STONE_FRONT_Z - ELIZABETH_DIAL_RECESS - 0.009; // 0.520
const DIAL_FRONT_Z = DIAL_BACK_Z + 0.009; // 0.529

// Authentic Elizabeth Tower 12-ring pot-opal glazing breakdown = 324 panes/face (142 inner rosette).
const CLOCK_PANE_RINGS = [
  [0, 0.120, 6],
  [0.120, 0.204, 14],
  [0.204, 0.290, 12],
  [0.290, 0.388, 12],
  [0.388, 0.459, 26],
  [0.459, 0.500, 24],
  [0.500, 0.540, 24],
  [0.540, 0.580, 24],
  [0.580, 0.775, 50],
  [0.775, 0.838, 36],
  [0.838, 0.925, 60],
  [0.925, 1.0, 36],
] as const;
const CLOCK_PANE_GAP_INNER = 0.0004;
const CLOCK_PANE_GAP_OUTER = 0.0014;

// Verified lucarne rows from 2022-2023 photos (spire-ayrton-2022.png & spire-finial-2022.jpg).
const LOWER_DORMER_ROWS: Array<[number, number[]]> = [
  [5.495, [-0.270, -0.090, 0.090, 0.270]],
  [5.705, [-0.180, 0, 0.180]],
];
const SPIRE_LUCARNE_ROWS: Array<[number, number[]]> = [
  [6.605, [-0.112, 0, 0.112]],
  [6.790, [-0.056, 0.056]],
  [6.985, [0]],
  [7.165, [0]],
];

/** Diamond-rotated box centered in place before translation (avoids orbiting origin). */
function diamond(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).rotateZ(Math.PI / 4).translate(x, y, z);
}

function pointed(width: number, bottom: number, eave: number, apex: number): Plan[] {
  const half = width / 2;
  const edge = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(half, eave),
    new THREE.Vector2(half * 0.90, eave + (apex - eave) * 0.58),
    new THREE.Vector2(0, apex),
  ).getPoints(7);
  return [
    [-half, bottom],
    [half, bottom],
    ...edge.map((p) => [p.x, p.y] as Plan),
    ...edge
      .slice(0, -1)
      .reverse()
      .map((p) => [-p.x, p.y] as Plan),
  ];
}

function ogeeArch(width: number, bottom: number, spring: number, apex: number): Plan[] {
  const half = width / 2;
  const curve = new THREE.CubicBezierCurve(
    new THREE.Vector2(half, spring),
    new THREE.Vector2(half * 0.92, spring + (apex - spring) * 0.45),
    new THREE.Vector2(half * 0.22, spring + (apex - spring) * 0.62),
    new THREE.Vector2(0, apex),
  ).getPoints(7);
  return [
    [-half, bottom],
    [half, bottom],
    ...curve.map((p) => [p.x, p.y] as Plan),
    ...curve
      .slice(0, -1)
      .reverse()
      .map((p) => [-p.x, p.y] as Plan),
  ];
}

function shieldPlan(w: number, h: number): Plan[] {
  return [
    [-w * 0.5, h * 0.5],
    [w * 0.5, h * 0.5],
    [w * 0.52, -h * 0.04],
    [w * 0.30, -h * 0.32],
    [0, -h * 0.5],
    [-w * 0.30, -h * 0.32],
    [-w * 0.52, -h * 0.04],
  ];
}

function squareLoft(rings: Array<[number, number]>) {
  const points = (y: number, width: number): Point[] => {
    const w = width / 2;
    return [
      [-w, y, -w],
      [-w, y, w],
      [w, y, w],
      [w, y, -w],
    ];
  };
  const faces: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = points(...rings[i]);
    const b = points(...rings[i + 1]);
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      faces.push(
        gridSurface(1, 1, (u, v) => {
          const left = a[k].map((val, d) => THREE.MathUtils.lerp(val, b[k][d], u));
          const right = a[next].map((val, d) => THREE.MathUtils.lerp(val, b[next][d], u));
          return left.map((val, d) => THREE.MathUtils.lerp(val, right[d], v)) as Point;
        }),
      );
    }
  }
  return faces;
}

function widthAt(y: number, rings: Array<[number, number]>): number {
  const i = rings.findIndex(([height]) => height >= y);
  if (i < 1) return rings[0][1];
  const [low, a] = rings[i - 1];
  const [high, b] = rings[i];
  return THREE.MathUtils.lerp(a, b, (y - low) / (high - low));
}

function clockMarks(number: number, radius: number, height: number, z: number) {
  // Official UK Parliament fact: Big Ben displays 4 o'clock as IV (Gothic blackletter V), NOT IIII.
  const labels = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const a = (number * TAU) / 12;
  const label = labels[number];
  const size = 0.041;
  const mark = (start: Plan, end: Plan, thick = 0.0052) => {
    const pt = ([x, y]: Plan): Point => [
      Math.sin(a) * radius + Math.cos(a) * x * size + Math.sin(a) * y * size,
      height + Math.cos(a) * radius - Math.sin(a) * x * size + Math.cos(a) * y * size,
      z,
    ];
    return bar(pt(start), pt(end), thick, 0.006);
  };
  const marks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < label.length; i++) {
    const x = (i - (label.length - 1) / 2) * 0.80;
    if (label[i] === 'I') {
      marks.push(
        mark([x, -0.62], [x, 0.62]),
        mark([x - 0.19, 0.60], [x + 0.19, 0.60], 0.0038),
        mark([x - 0.19, -0.60], [x + 0.19, -0.60], 0.0038),
      );
    }
    if (label[i] === 'V') {
      marks.push(
        mark([x - 0.34, 0.62], [x, -0.62]),
        mark([x + 0.34, 0.62], [x, -0.62]),
        mark([x - 0.44, 0.60], [x - 0.20, 0.60], 0.0036),
        mark([x + 0.20, 0.60], [x + 0.44, 0.60], 0.0036),
      );
    }
    if (label[i] === 'X') {
      marks.push(
        mark([x - 0.33, 0.62], [x + 0.33, -0.62]),
        mark([x + 0.33, 0.62], [x - 0.33, -0.62]),
      );
    }
  }
  return marks;
}

function elizabethClockGlazing() {
  const panes: THREE.BufferGeometry[] = [];
  const leading: THREE.BufferGeometry[] = [];
  let innerPaneCount = 0;
  for (const [inner, outer, count] of CLOCK_PANE_RINGS) {
    const step = TAU / count;
    const rosette = outer <= 0.580;
    const point = (radius: number, angle: number): Plan => [
      Math.sin(angle) * radius * DIAL_RADIUS,
      DIAL_Y + Math.cos(angle) * radius * DIAL_RADIUS,
    ];
    const spacing = rosette ? CLOCK_PANE_GAP_INNER : CLOCK_PANE_GAP_OUTER;
    for (let i = 0; i < count; i++) {
      const a = i * step;
      const outline: Plan[] = [
        point(outer - spacing, a + 0.0015),
        point(outer - spacing, a + step * 0.5),
        point(outer - spacing, a + step - 0.0015),
        point(inner + spacing, a + step - 0.002),
        point(inner + spacing, a + step * 0.5),
        point(inner + spacing, a + 0.002),
      ];
      panes.push(relief(outline, 0.009).translate(0, 0, DIAL_BACK_Z));
      if (rosette) innerPaneCount++;
    }
  }

  // Symmetrical 12-fold / 24-fold Gothic rose-window gilded tracery (replaces crooked staggered brick lines)
  const leadZ = DIAL_FRONT_Z + 0.0018;
  const ptR = (r: number, a: number): Point => [
    Math.sin(a) * r * DIAL_RADIUS,
    DIAL_Y + Math.cos(a) * r * DIAL_RADIUS,
    leadZ,
  ];
  for (const r of [0.120, 0.245, 0.395, 0.505, 0.565]) {
    leading.push(new THREE.TorusGeometry(r * DIAL_RADIUS, 0.0018, 4, 48).translate(0, DIAL_Y, leadZ));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    leading.push(bar(ptR(0.120, a), ptR(0.565, a), 0.0020, 0.0032));
  }
  // 6 inner petals (r = 0.120..0.245)
  for (let i = 0; i < 6; i++) {
    const a0 = (i * TAU) / 6;
    const mid = a0 + TAU / 12;
    const a1 = ((i + 1) * TAU) / 6;
    leading.push(
      bar(ptR(0.120, a0), ptR(0.245, mid), 0.0019, 0.0030),
      bar(ptR(0.120, a1), ptR(0.245, mid), 0.0019, 0.0030),
    );
  }
  // 12 mid Gothic petal arches (r = 0.245..0.395)
  for (let i = 0; i < 12; i++) {
    const a0 = (i * TAU) / 12;
    const mid = a0 + TAU / 24;
    const a1 = ((i + 1) * TAU) / 12;
    leading.push(
      bar(ptR(0.245, a0), ptR(0.395, mid), 0.0019, 0.0030),
      bar(ptR(0.245, a1), ptR(0.395, mid), 0.0019, 0.0030),
    );
  }
  // 24 outer pointed diamond-petal cusps (r = 0.395..0.565)
  for (let i = 0; i < 24; i++) {
    const a0 = (i * TAU) / 24;
    const mid = a0 + TAU / 48;
    const a1 = ((i + 1) * TAU) / 24;
    leading.push(
      bar(ptR(0.395, a0), ptR(0.505, mid), 0.0016, 0.0028),
      bar(ptR(0.395, a1), ptR(0.505, mid), 0.0016, 0.0028),
      bar(ptR(0.505, a0), ptR(0.565, mid), 0.0016, 0.0028),
      bar(ptR(0.505, a1), ptR(0.565, mid), 0.0016, 0.0028),
    );
  }
  return { panes, leading, innerPaneCount };
}

function elizabethClockHand(
  length: number,
  broad: number,
  counter: number,
  angle: number,
  depth: number,
) {
  const tip = length - counter;
  const outer: Plan[] = [
    [0, tip],
    [broad * 0.30, tip - 0.020],
    [broad * 0.90, tip - 0.056],
    [broad * 0.52, tip - 0.088],
    [broad * 0.38, 0.032],
    [broad * 0.88, -0.010],
    [broad * 0.56, -counter],
    [0, -counter - 0.012],
    [-broad * 0.56, -counter],
    [-broad * 0.88, -0.010],
    [-broad * 0.38, 0.032],
    [-broad * 0.52, tip - 0.088],
    [-broad * 0.90, tip - 0.056],
    [-broad * 0.30, tip - 0.020],
  ];
  const hole: Plan[] = [
    [0, tip - 0.034],
    [broad * 0.38, tip - 0.058],
    [0, tip - 0.092],
    [-broad * 0.38, tip - 0.058],
  ];
  return frameWithHole(outer, hole, 0.010).rotateZ(-angle).translate(0, DIAL_Y, depth);
}

/** Add one framed Gothic Tudor-rose spandrel medallion seated cleanly into the square stone surround. */
function pushCornerMedallion(
  goldTarget: THREE.BufferGeometry[],
  darkTarget: THREE.BufferGeometry[],
  turn: (g: THREE.BufferGeometry) => THREE.BufferGeometry,
  cx: number,
  cy: number,
  stoneFrontZ: number,
) {
  const sx = Math.sign(cx);
  const sy = Math.sign(cy - DIAL_Y);
  const cornerX = cx + sx * 0.058;
  const cornerY = cy + sy * 0.048;
  const armX = cx - sx * 0.118;
  const armY = cy - sy * 0.112;
  const triPlate: Plan[] = [
    [cornerX, cornerY],
    [armX, cornerY],
    [cornerX, armY],
  ];
  darkTarget.push(turn(relief(triPlate, 0.004).translate(0, 0, stoneFrontZ - 0.001)));

  // Framed Gothic spandrel rails hugging corner edges & dial ring curve (embedded solidly in stoneFrontZ)
  goldTarget.push(
    turn(bar([cornerX, cornerY, stoneFrontZ + 0.002], [armX, cornerY, stoneFrontZ + 0.002], 0.0055, 0.008)),
    turn(bar([cornerX, cornerY, stoneFrontZ + 0.002], [cornerX, armY, stoneFrontZ + 0.002], 0.0055, 0.008)),
  );
  const arcPts: Point[] = [];
  for (let s = 0; s <= 4; s++) {
    const t = s / 4;
    const baseAngle = Math.atan2(sx, sy);
    const spanAngle = (TAU / 4) * 0.56;
    const a = baseAngle + (t - 0.5) * spanAngle;
    const r = DIAL_RADIUS + 0.032;
    arcPts.push([Math.sin(a) * r, DIAL_Y + Math.cos(a) * r, stoneFrontZ + 0.002]);
  }
  for (let s = 0; s < arcPts.length - 1; s++) {
    goldTarget.push(turn(bar(arcPts[s], arcPts[s + 1], 0.0045, 0.0075)));
  }

  // Sculpted 5-petal Tudor rose nestled inside the framed spandrel (every island anchored min.z <= stoneFrontZ)
  goldTarget.push(
    turn(new THREE.TorusGeometry(0.036, 0.0052, 5, 18).translate(cx, cy, stoneFrontZ + 0.0030)),
    turn(new THREE.TorusGeometry(0.019, 0.0040, 6, 14).translate(cx, cy, stoneFrontZ + 0.0032)),
    turn(sphere(0.013, cx, cy, stoneFrontZ + 0.0040, 7, 5)),
  );
  for (let i = 0; i < 5; i++) {
    const rot = (i * TAU) / 5 + (sx * sy * 0.15);
    const petal = new THREE.OctahedronGeometry(0.0105, 0)
      .scale(1.15, 0.85, 0.65)
      .rotateZ(rot)
      .translate(cx + Math.cos(rot) * 0.022, cy + Math.sin(rot) * 0.022, stoneFrontZ + 0.0030);
    goldTarget.push(turn(petal));
  }
  // Scrolled corner acanthus buds tucked inside the triangle arms
  for (const [bx, by] of [
    [cx - sx * 0.048, cornerY - sy * 0.016],
    [cornerX - sx * 0.016, cy - sy * 0.046],
  ]) {
    goldTarget.push(turn(sphere(0.0075, bx, by, stoneFrontZ + 0.0025, 5, 4)));
  }
}

export function buildElizabethTower(ctx: ArchitectureBuilderContext) {
  // 2022-2024 restored palette: richer honey-ochre Anston limestone, pale silvery-slate painted
  // galvanised cast-iron plates, antique 24k Victorian gold leaf, deep Prussian blue dials,
  // Minton bottle-green heraldic shields, crimson Tudor roses.
  const stonework = pbrMat(ctx, { surface: 'masonry', color: 0x9c7f56, roughness: 0.82, scale: 18, bumpStrength: 0.00038 });
  const brightStone = pbrMat(ctx, { surface: 'masonry', color: 0xb09468, roughness: 0.74, scale: 18, bumpStrength: 0.00028 });
  const plinthStone = stone(ctx, 0x75634a, 0.88, 0.0, 'masonry');
  const recess = stone(ctx, 0x181c23, 0.82, 0.0, 'masonry');
  const mottoRecess = stone(ctx, 0x2b241c, 0.84, 0.04, 'masonry');
  const shieldBackdropMat = stone(ctx, 0x3b3329, 0.86, 0.02, 'masonry');
  const slitGlass = pbrMat(ctx, { surface: 'architecturalGlass', color: 0x16212e, roughness: 0.16, metalness: 0.28 });
  const castIron = pbrMat(ctx, { surface: 'plaster', color: 0x3b424c, roughness: 0.56, metalness: 0.22, scale: 29, bumpStrength: 0.00018 });
  const seamIron = pbrMat(ctx, { surface: 'plaster', color: 0x4b535d, roughness: 0.58, metalness: 0.24 });
  const gold = pbrMat(ctx, { surface: 'gildedMetal', color: 0xd9a834, roughness: 0.30, metalness: 0.84, bumpStrength: 0.00008 });
  const enamel = ctx.registerNightGlow(
    pbrMat(ctx, { surface: 'glazedCeramic', color: 0xedf3f7, roughness: 0.25, metalness: 0, bumpStrength: 0, clearcoat: 0.06 }),
    0xfff0d4,
    0.95,
    0.04,
  );
  const prussianBlue = pbrMat(ctx, { surface: 'plaster', color: 0x123260, roughness: 0.42, metalness: 0.16, bumpStrength: 0.0001 });
  const dialLead = pbrMat(ctx, { surface: 'plaster', color: 0x4a5f75, roughness: 0.58, metalness: 0.14, bumpStrength: 0.00005 });
  const red = stone(ctx, 0xa6201a, 0.48, 0.04, 'plaster');
  const paleShield = pbrMat(ctx, { surface: 'plaster', color: 0xf0ece2, roughness: 0.58, bumpStrength: 0.00008 });
  const mintonGreen = pbrMat(ctx, { surface: 'glazedCeramic', color: 0x175c3b, roughness: 0.28, metalness: 0.16, bumpStrength: 0.0001 });
  const galvanisedCastIronRoof = pbrMat(ctx, {
    surface: 'plaster',
    color: 0x687078,
    roughness: 0.50,
    metalness: 0.28,
    scale: 26,
    bumpStrength: 0.00018,
  });
  galvanisedCastIronRoof.name = 'elizabeth-tower-roof-painted-galvanised-cast-iron';
  const dormerHoodIron = pbrMat(ctx, {
    surface: 'plaster',
    color: 0x4f5760,
    roughness: 0.52,
    metalness: 0.28,
  });
  const ayrtonLight = ctx.registerNightGlow(
    stone(ctx, 0x363b42, 0.18, 0.25, 'architecturalGlass'),
    0xffe08a,
    1.55,
    0.15,
  );

  // ========================================================================
  // 1. Stepped chamfered Westminster plinth (y = 0.000 .. 0.258 u)
  // ========================================================================
  bunch(
    ctx,
    plinthStone,
    [
      box(1.10, 0.090, 1.10, 0, 0.045, 0),
      box(1.03, 0.090, 1.03, 0, 0.135, 0),
      box(SHAFT_W + 0.025, 0.088, SHAFT_W + 0.025, 0, 0.214, 0),
    ],
    'foundation',
  );

  // ========================================================================
  // 2. Five-tier Perpendicular Gothic shaft (y = 0.258 .. 3.700 u)
  //    Each face: corner buttress piers (2 blind slots each) + 7 narrow bays:
  //      | blind(0) | SLIT(1) | SLIT(2) | blind-center(3) | SLIT(4) | SLIT(5) | blind(6) |
  //    Tier 4 terminates in 7 projecting foliated machicolation canopies.
  // ========================================================================
  const slitPanels: THREE.BufferGeometry[] = [];
  const slitMove: Point = [0, 0.34, 0];

  for (let section = 0; section < SHAFT_TIERS; section++) {
    const y0 = PLINTH_TOP_Y + section * SHAFT_TIER_H;
    const h = SHAFT_TIER_H;
    const move: Point = [0, 0.08 + section * 0.13, 0];
    const body: THREE.BufferGeometry[] = [box(0.84, h + 0.004, 0.84, 0, y0 + h / 2, 0)];
    const ribs: THREE.BufferGeometry[] = [];
    const sectionQuatrefoils: THREE.BufferGeometry[] = [];
    const sectionLancetTracery: THREE.BufferGeometry[] = [];

    const baySpan = 0.720;
    const bayCount = 7;
    const bayW = baySpan / bayCount; // ~0.10286 u
    const slitBays = new Set([1, 2, 4, 5]);
    const isGround = section === 0;
    const isTop = section === SHAFT_TIERS - 1;
    const openBase = isGround ? y0 + h * 0.24 : y0 + h * 0.04;
    const openSpring = y0 + h * 0.68;
    const openTop = y0 + h * 0.78;

    for (const a of CARDINALS) {
      const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
      // Heavy corner buttress piers (2 blind vertical slots per pier face)
      for (const side of [-1, 1]) {
        const px = side * 0.422;
        body.push(turn(box(0.122, h + 0.004, 0.115, px, y0 + h / 2, 0.422)));
        ribs.push(
          turn(box(0.022, h + 0.006, 0.036, side * 0.474, y0 + h / 2, 0.472)),
          turn(box(0.018, h + 0.006, 0.032, side * 0.422, y0 + h / 2, 0.474)),
          turn(box(0.020, h + 0.006, 0.032, side * 0.370, y0 + h / 2, 0.472)),
          turn(box(0.126, 0.022, 0.044, px, y0 + 0.020, 0.474)),
          turn(box(0.110, 0.016, 0.022, px, y0 + h * 0.44, 0.474)),
          turn(box(0.110, 0.020, 0.024, px, y0 + h * 0.78, 0.475)),
        );
        // Properly in-place rotated diamond quatrefoil bosses embedded on pier face
        for (const qx of [side * 0.448, side * 0.396]) {
          sectionQuatrefoils.push(turn(diamond(0.016, 0.016, 0.012, qx, y0 + h * 0.855, 0.474)));
        }
      }

      // 7 narrow Perpendicular Gothic bays across baySpan = 0.720
      for (let b = 0; b <= bayCount; b++) {
        const bx = -baySpan / 2 + b * bayW;
        ribs.push(turn(box(0.021, h + 0.004, 0.046, bx, y0 + h / 2, 0.464)));
        if (b >= bayCount) continue;

        const cx = bx + bayW / 2;
        const archMidY = openSpring + (openTop - openSpring) * 0.65;
        if (slitBays.has(b)) {
          const opening = pointed(bayW * 0.38, openBase, openSpring, openTop);
          const wall: Plan[] = [
            [-bayW / 2, y0],
            [bayW / 2, y0],
            [bayW / 2, y0 + h],
            [-bayW / 2, y0 + h],
          ];
          body.push(turn(frameWithHole(wall, opening, 0.068).translate(cx, 0, 0.402)));
          slitPanels.push(turn(relief(opening, 0.012).translate(cx, 0, 0.416)));
          ribs.push(
            turn(box(bayW * 0.68, 0.014, 0.032, cx, openBase, 0.466)),
            turn(box(bayW * 0.76, 0.016, 0.026, cx, y0 + h * 0.44, 0.470)),
          );
          // Upright curved Gothic lancet hood rising cleanly above openTop (never pointing downward)
          sectionLancetTracery.push(
            turn(bar([cx - bayW * 0.25, openSpring, 0.464], [cx - bayW * 0.14, archMidY, 0.464], 0.006, 0.016)),
            turn(bar([cx - bayW * 0.14, archMidY, 0.464], [cx, openTop + 0.014, 0.464], 0.006, 0.016)),
            turn(bar([cx + bayW * 0.25, openSpring, 0.464], [cx + bayW * 0.14, archMidY, 0.464], 0.006, 0.016)),
            turn(bar([cx + bayW * 0.14, archMidY, 0.464], [cx, openTop + 0.014, 0.464], 0.006, 0.016)),
            turn(bar([cx, openTop + 0.010, 0.464], [cx, openTop + 0.032, 0.464], 0.006, 0.014)),
          );
        } else {
          body.push(turn(box(bayW + 0.004, h + 0.002, 0.060, cx, y0 + h / 2, 0.436)));
          ribs.push(
            turn(box(0.010, Math.max(0.08, openSpring - (y0 + h * 0.06)), 0.018, cx, (y0 + h * 0.06 + openSpring) / 2, 0.468)),
            turn(box(bayW * 0.78, 0.016, 0.024, cx, y0 + h * 0.44, 0.470)),
            turn(box(bayW * 0.80, 0.018, 0.024, cx, y0 + h * 0.78, 0.472)),
          );
          sectionLancetTracery.push(
            turn(bar([cx - bayW * 0.25, openSpring, 0.468], [cx - bayW * 0.14, archMidY, 0.468], 0.006, 0.014)),
            turn(bar([cx - bayW * 0.14, archMidY, 0.468], [cx, openTop + 0.014, 0.468], 0.006, 0.014)),
            turn(bar([cx + bayW * 0.25, openSpring, 0.468], [cx + bayW * 0.14, archMidY, 0.468], 0.006, 0.014)),
            turn(bar([cx + bayW * 0.14, archMidY, 0.468], [cx, openTop + 0.014, 0.468], 0.006, 0.014)),
            turn(bar([cx, openTop + 0.010, 0.468], [cx, openTop + 0.032, 0.468], 0.006, 0.012)),
          );
        }

        const qy = y0 + h * 0.86;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
          sectionQuatrefoils.push(
            turn(new THREE.TorusGeometry(0.0075, 0.0024, 4, 6).translate(cx + dx * 0.008, qy + dy * 0.008, 0.472)),
          );
        }
        sectionQuatrefoils.push(turn(sphere(0.0045, cx, qy, 0.474, 5, 4)));

        // Topmost shaft tier: 7 deeply projecting foliated machicolation canopies
        if (isTop) {
          const capY = y0 + h - 0.032;
          ribs.push(
            turn(box(bayW * 0.90, 0.044, 0.062, cx, capY, 0.478)),
            turn(bar([cx - bayW * 0.36, capY - 0.064, 0.460], [cx - bayW * 0.36, capY - 0.008, 0.494], 0.016, 0.022)),
            turn(bar([cx + bayW * 0.36, capY - 0.064, 0.460], [cx + bayW * 0.36, capY - 0.008, 0.494], 0.016, 0.022)),
            turn(bar([cx - bayW * 0.34, capY - 0.018, 0.498], [cx, capY + 0.020, 0.498], 0.012, 0.014)),
            turn(bar([cx + bayW * 0.34, capY - 0.018, 0.498], [cx, capY + 0.020, 0.498], 0.012, 0.014)),
          );
        }
      }

      ribs.push(
        turn(box(SHAFT_W + 0.032, 0.030, 0.068, 0, y0 + h - 0.012, SHAFT_HALF - 0.014)),
        turn(box(SHAFT_W + 0.018, 0.018, 0.052, 0, y0 + h - 0.038, SHAFT_HALF - 0.018)),
      );
      if (isTop) {
        ribs.push(turn(box(SHAFT_W + 0.064, 0.038, 0.088, 0, y0 + h + 0.006, SHAFT_HALF + 0.004)));
        for (let r = -4; r <= 4; r++) {
          sectionQuatrefoils.push(turn(sphere(0.011, r * 0.095, y0 + h + 0.008, SHAFT_HALF + 0.044, 6, 4)));
        }
      }
    }

    const wallMesh = bunch(ctx, stonework, body, 'structure', move);
    if (wallMesh) wallMesh.name = `elizabeth-tower:c03-stone-wall-${section}`;
    bunch(ctx, brightStone, ribs, 'facade', move);
    const quatrefoilMesh = bunch(ctx, brightStone, sectionQuatrefoils, 'facade', move);
    if (quatrefoilMesh) {
      quatrefoilMesh.name = `elizabeth-tower:c03-quatrefoil-spandrels-${section}`;
      quatrefoilMesh.userData = { quatrefoilCount: 28, quatrefoilsPerFace: 7, section };
    }
    const lancetTracery = bunch(ctx, brightStone, sectionLancetTracery, 'facade', move);
    if (lancetTracery) {
      lancetTracery.name = `elizabeth-tower:c03-lancet-y-tracery-${section}`;
      lancetTracery.userData = { slitCount: 16, slitsPerFace: 4, baysPerFace: 7, section };
    }
  }
  bunch(ctx, slitGlass, slitPanels, 'facade', slitMove, 'recess');

  // ========================================================================
  // 3. Corbelled overhang & 7-arch gallery (y = 3.700 .. 4.038 u)
  //    Stepping outward from SHAFT_W (0.965 u) to CLOCK_W (1.076 u).
  //    Arches 0, 2, 4, 6 open to paired dark twin-lancet windows; 1, 3, 5 solid carved blind arches.
  // ========================================================================
  const transMove: Point = [0, 0.84, 0];
  const corbelStone: THREE.BufferGeometry[] = [
    box(SHAFT_W + 0.010, 0.120, SHAFT_W + 0.010, 0, 3.760, 0),
    box(CLOCK_W - 0.036, 0.230, CLOCK_W - 0.036, 0, 3.920, 0),
    box(CLOCK_W + 0.024, 0.044, CLOCK_W + 0.024, 0, 4.022, 0),
  ];
  const corbelGalleryRecess: THREE.BufferGeometry[] = [];
  const mottoBacking: THREE.BufferGeometry[] = [];
  const mottoGold: THREE.BufferGeometry[] = [];

  // Varied glyph strokes suggesting "DOMINE SALVAM FAC REGINAM NOSTRAM VICTORIAM PRIMAM" (7 words)
  const mottoWords: Array<Array<{ x: number; w: number; h: number; tilt?: number; cross?: boolean }>> = [
    [{ x: 0.00, w: 0.007, h: 0.024 }, { x: 0.014, w: 0.009, h: 0.020 }, { x: 0.028, w: 0.011, h: 0.024 }, { x: 0.042, w: 0.005, h: 0.024 }, { x: 0.054, w: 0.008, h: 0.024, tilt: 0.18 }, { x: 0.068, w: 0.007, h: 0.022, cross: true }],
    [{ x: 0.00, w: 0.006, h: 0.024, tilt: -0.2 }, { x: 0.014, w: 0.009, h: 0.025, cross: true }, { x: 0.028, w: 0.005, h: 0.022 }, { x: 0.040, w: 0.008, h: 0.024, tilt: 0.22 }, { x: 0.054, w: 0.008, h: 0.024, cross: true }, { x: 0.068, w: 0.011, h: 0.024 }],
    [{ x: 0.00, w: 0.007, h: 0.025, cross: true }, { x: 0.014, w: 0.008, h: 0.024 }, { x: 0.028, w: 0.007, h: 0.022 }],
    [{ x: 0.00, w: 0.008, h: 0.024, cross: true }, { x: 0.014, w: 0.007, h: 0.022, cross: true }, { x: 0.028, w: 0.009, h: 0.024 }, { x: 0.042, w: 0.005, h: 0.024 }, { x: 0.054, w: 0.009, h: 0.024, tilt: 0.18 }, { x: 0.068, w: 0.008, h: 0.024, cross: true }, { x: 0.082, w: 0.011, h: 0.024 }],
    [{ x: 0.00, w: 0.009, h: 0.024, tilt: 0.2 }, { x: 0.014, w: 0.008, h: 0.020 }, { x: 0.028, w: 0.007, h: 0.025, tilt: -0.18 }, { x: 0.042, w: 0.008, h: 0.026, cross: true }, { x: 0.056, w: 0.008, h: 0.024, cross: true }, { x: 0.070, w: 0.009, h: 0.024 }, { x: 0.084, w: 0.011, h: 0.024 }],
    [{ x: 0.00, w: 0.008, h: 0.025, tilt: -0.22 }, { x: 0.014, w: 0.005, h: 0.024 }, { x: 0.026, w: 0.007, h: 0.022 }, { x: 0.039, w: 0.008, h: 0.026, cross: true }, { x: 0.053, w: 0.009, h: 0.020 }, { x: 0.067, w: 0.008, h: 0.024, cross: true }, { x: 0.081, w: 0.005, h: 0.024 }, { x: 0.094, w: 0.010, h: 0.024, cross: true }],
    [{ x: 0.00, w: 0.008, h: 0.024, cross: true }, { x: 0.014, w: 0.008, h: 0.024 }, { x: 0.028, w: 0.005, h: 0.024 }, { x: 0.042, w: 0.011, h: 0.024 }, { x: 0.058, w: 0.008, h: 0.024, cross: true }, { x: 0.072, w: 0.011, h: 0.024 }],
  ];

  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    const span = 0.742;
    const archCount = 7;
    const archW = span / archCount; // 0.106 u

    // Stepped corner corbel piers flanking the 7 arches (carved solid stone blind pilasters — NO black slits)
    for (const side of [-1, 1]) {
      const px = side * 0.454;
      corbelStone.push(
        turn(box(0.155, 0.30, 0.110, px, 3.88, 0.470)),
        turn(box(0.158, 0.036, 0.072, px, 3.745, 0.494)),
        turn(box(0.160, 0.028, 0.088, px, 3.998, 0.502)),
        // Carved limestone blind-arch molding framing on corner piers
        turn(box(0.016, 0.145, 0.020, px - 0.052, 3.875, 0.520)),
        turn(box(0.014, 0.145, 0.020, px, 3.875, 0.520)),
        turn(box(0.016, 0.145, 0.020, px + 0.052, 3.875, 0.520)),
        // Subtle carved stone frieze molding band aligned with motto height (no orphaned gold bar)
        turn(box(0.120, 0.026, 0.012, px, 4.066, CLOCK_HALF - 0.008)),
      );
      for (const bxOff of [-0.026, 0.026]) {
        const bx = px + bxOff;
        corbelStone.push(
          turn(bar([bx - 0.020, 3.922, 0.524], [bx - 0.010, 3.948, 0.524], 0.007, 0.014)),
          turn(bar([bx - 0.010, 3.948, 0.524], [bx, 3.958, 0.524], 0.007, 0.014)),
          turn(bar([bx + 0.020, 3.922, 0.524], [bx + 0.010, 3.948, 0.524], 0.007, 0.014)),
          turn(bar([bx + 0.010, 3.948, 0.524], [bx, 3.958, 0.524], 0.007, 0.014)),
        );
      }
      corbelStone.push(turn(sphere(0.020, side * 0.520, 4.026, 0.520, 7, 5)));
    }

    // 7 deep corbel arches between corner piers (curved cusped Gothic hoods; 4 twin windows + 3 solid blind)
    for (let i = 0; i < archCount; i++) {
      const cx = -span / 2 + (i + 0.5) * archW;
      const isWindow = i % 2 === 0; // arches 0, 2, 4, 6 -> 4 paired dark twin-lancet windows
      const ribX = -span / 2 + i * archW;
      corbelStone.push(
        turn(bar([ribX, 3.720, 0.486], [ribX, 3.968, 0.530], 0.024, 0.048)),
        turn(box(0.030, 0.040, 0.056, ribX, 3.978, 0.528)),
      );
      if (i === archCount - 1) {
        const rx = span / 2;
        corbelStone.push(
          turn(bar([rx, 3.720, 0.486], [rx, 3.968, 0.530], 0.024, 0.048)),
          turn(box(0.030, 0.040, 0.056, rx, 3.978, 0.528)),
        );
      }
      // 4-segment curved cusped Gothic arch hood & subtle trefoil soffit cusps across all 7 bays
      corbelStone.push(
        turn(box(archW * 0.96, 0.030, 0.048, cx, 3.982, 0.530)),
        turn(bar([cx - archW * 0.39, 3.908, 0.532], [cx - archW * 0.25, 3.952, 0.532], 0.012, 0.022)),
        turn(bar([cx - archW * 0.25, 3.952, 0.532], [cx, 3.974, 0.532], 0.012, 0.022)),
        turn(bar([cx + archW * 0.39, 3.908, 0.532], [cx + archW * 0.25, 3.952, 0.532], 0.012, 0.022)),
        turn(bar([cx + archW * 0.25, 3.952, 0.532], [cx, 3.974, 0.532], 0.012, 0.022)),
        turn(sphere(0.0085, cx - archW * 0.17, 3.946, 0.528, 5, 4)),
        turn(sphere(0.0085, cx + archW * 0.17, 3.946, 0.528, 5, 4)),
        turn(box(archW * 0.94, 0.028, 0.038, cx, 3.782, 0.516)),
      );

      if (isWindow) {
        // Deep recessed dark twin-lancet window tucked cleanly behind the curved arch hood & central mullion
        const archInner = pointed(archW * 0.68, 3.794, 3.912, 3.962);
        corbelGalleryRecess.push(turn(relief(archInner, 0.010).translate(cx, 0, 0.514)));
        corbelStone.push(turn(box(0.012, 0.165, 0.024, cx, 3.876, 0.526)));
      } else {
        // Full-height solid stone blind arch wall with central mullion (zero black apex holes!)
        corbelStone.push(
          turn(box(archW * 0.88, 0.200, 0.026, cx, 3.880, 0.518)),
          turn(box(0.011, 0.172, 0.018, cx, 3.878, 0.526)),
          turn(bar([cx - archW * 0.28, 3.908, 0.526], [cx - archW * 0.15, 3.944, 0.526], 0.007, 0.012)),
          turn(bar([cx - archW * 0.15, 3.944, 0.526], [cx, 3.960, 0.526], 0.007, 0.012)),
          turn(bar([cx + archW * 0.28, 3.908, 0.526], [cx + archW * 0.15, 3.944, 0.526], 0.007, 0.012)),
          turn(bar([cx + archW * 0.15, 3.944, 0.526], [cx, 3.960, 0.526], 0.007, 0.012)),
        );
      }
    }

    // Warm dark-bronze recessed Latin motto channel strictly inside flanking pilasters (width = 0.720)
    mottoBacking.push(turn(box(0.720, 0.056, 0.018, 0, 4.066, CLOCK_HALF - 0.006)));
    mottoGold.push(
      turn(box(0.736, 0.009, 0.016, 0, 4.090, CLOCK_HALF + 0.002)),
      turn(box(0.736, 0.009, 0.016, 0, 4.042, CLOCK_HALF + 0.002)),
    );
    let cursorX = -0.336;
    for (let wi = 0; wi < mottoWords.length; wi++) {
      const word = mottoWords[wi];
      for (const g of word) {
        const gx = cursorX + g.x;
        if (gx > 0.338) break;
        const stroke = new THREE.BoxGeometry(g.w, g.h, 0.008)
          .rotateZ(g.tilt ?? 0)
          .translate(gx, 4.066, CLOCK_HALF + 0.005);
        mottoGold.push(turn(stroke));
        if (g.cross) {
          mottoGold.push(turn(box(g.w * 1.45, 0.0045, 0.008, gx, 4.066 + g.h * 0.34, CLOCK_HALF + 0.005)));
        }
      }
      cursorX += word[word.length - 1].x + 0.014;
      if (wi < mottoWords.length - 1 && cursorX < 0.334) {
        // Gilded Gothic word-divider colon dots
        mottoGold.push(
          turn(sphere(0.0028, cursorX, 4.072, CLOCK_HALF + 0.006, 4, 3)),
          turn(sphere(0.0028, cursorX, 4.060, CLOCK_HALF + 0.006, 4, 3)),
        );
        cursorX += 0.010;
      }
    }
  }
  bunch(ctx, brightStone, corbelStone, 'facade', transMove);
  const corbelArcadeMesh = bunch(ctx, recess, corbelGalleryRecess, 'facade', transMove);
  if (corbelArcadeMesh) {
    corbelArcadeMesh.name = 'elizabeth-tower:c04-clock-stage-blind-arcade';
    corbelArcadeMesh.userData = {
      archCount: 28,
      archesPerFace: 7,
      windowArchesPerFace: 4,
      blindArchesPerFace: 3,
      bandBottom: 3.780,
      bandTop: 3.968,
    };
  }
  bunch(ctx, mottoRecess, mottoBacking, 'facade', transMove, 'recess');
  bunch(ctx, gold, mottoGold, 'facade', transMove, 'accent');

  // ========================================================================
  // 4. Clock stage (y = 4.038 .. 4.755 u, width 1.076 u)
  //    + Parapet (6 St George shields + 6 openwork diamond-quatrefoil gables/face)
  //    + 4 detached corner crocketed pinnacles with curved flying buttress arches
  //    + 4 diagonal sculpted winged stone gargoyles (footprint <= 1.18 u)
  // ========================================================================
  const dialMove: Point = [0, 1.06, 0];
  const clockCore: THREE.BufferGeometry[] = [
    box(CLOCK_W - 0.070, CLOCK_TOP_Y - CORBEL_TOP_Y, CLOCK_W - 0.070, 0, (CLOCK_TOP_Y + CORBEL_TOP_Y) / 2, 0),
    box(CLOCK_W + 0.018, 0.044, CLOCK_W + 0.018, 0, CORBEL_TOP_Y + 0.068, 0),
    box(CLOCK_W + 0.022, 0.046, CLOCK_W + 0.022, 0, CLOCK_TOP_Y - 0.008, 0),
  ];
  const goldFrames: THREE.BufferGeometry[] = [];
  const blueWork: THREE.BufferGeometry[] = [];
  const shields: THREE.BufferGeometry[] = [];
  const crosses: THREE.BufferGeometry[] = [];
  const clockCornerStone: THREE.BufferGeometry[] = [];
  const clockCornerGold: THREE.BufferGeometry[] = [];
  const parapetGables: THREE.BufferGeometry[] = [];
  const parapetGableOrnament: THREE.BufferGeometry[] = [];
  const shieldBackdropRecess: THREE.BufferGeometry[] = [];
  const glazing = elizabethClockGlazing();

  const shieldBandY = 4.798;
  const gableBaseY = 4.844;
  const gableApexY = 4.968;

  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    // Detached outboard corner pinnacle at (0.520, 0.520) -> 0.038 u horizontal open daylight gap to belfry (0.460)
    const px = 0.520;
    const pz = 0.520;
    clockCornerStone.push(
      // Lower parapet pedestal flush with parapet height (y = 4.755..4.940)
      turn(box(0.066, 0.185, 0.066, px, 4.8475, pz)),
      turn(box(0.074, 0.020, 0.074, px, 4.942, pz)),
      // Slender detached shaft above parapet (leaves open air to setback belfry corner)
      turn(box(0.044, 0.200, 0.044, px, 5.040, pz)),
      turn(box(0.052, 0.018, 0.052, px, 5.138, pz)),
      // Octagonal Gothic spirelet cap
      turn(new THREE.ConeGeometry(0.022, 0.175, 8).translate(px, 5.232, pz)),
    );
    // Angular tilted diamond crocket leaves climbing the octagonal spirelet
    for (const cy of [5.168, 5.210, 5.252]) {
      const r = THREE.MathUtils.lerp(0.021, 0.009, (cy - 5.155) / 0.125);
      for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        clockCornerStone.push(
          turn(
            new THREE.OctahedronGeometry(0.0055, 0)
              .scale(0.85, 1.35, 0.85)
              .translate(px + dx * r, cy, pz + dz * r),
          ),
        );
      }
    }
    // 3-segment curved Gothic flying buttress arch bridging detached pinnacle inward to belfry corner
    clockCornerStone.push(
      turn(bar([0.502, 5.005, 0.502], [0.486, 5.085, 0.486], 0.015, 0.016)),
      turn(bar([0.486, 5.085, 0.486], [0.470, 5.148, 0.470], 0.014, 0.015)),
      turn(bar([0.470, 5.148, 0.470], [0.452, 5.182, 0.452], 0.013, 0.015)),
      turn(bar([0.502, 5.075, 0.502], [0.452, 5.205, 0.452], 0.010, 0.012)),
    );
    // Delicate gilded fleur-de-lis tip atop spirelet
    clockCornerGold.push(
      turn(sphere(0.007, px, 5.320, pz, 5, 4)),
      turn(bar([px, 5.318, pz], [px, 5.344, pz], 0.0038, 0.0038)),
      turn(box(0.016, 0.0036, 0.0036, px, 5.332, pz)),
      turn(box(0.0036, 0.0036, 0.016, px, 5.332, pz)),
    );

    // Sculpted winged crouching Gothic stone gargoyle projecting diagonally (max x/z <= 0.590 -> footprint <= 1.18 u)
    const garg = (g: THREE.BufferGeometry) => turn(g.rotateY(Math.PI / 4));
    clockCornerStone.push(
      // Rooted haunch embedded in corner pier
      garg(box(0.036, 0.044, 0.052, 0, 4.768, 0.708)),
      // Curved supporting chest bracket underneath
      garg(bar([0, 4.736, 0.702], [0, 4.762, 0.768], 0.020, 0.022)),
      // Arched tapered body/neck sweeping outward
      garg(bar([0, 4.772, 0.718], [0, 4.762, 0.790], 0.026, 0.028)),
      // Angular horned head & snout/jaw prism
      garg(box(0.024, 0.022, 0.032, 0, 4.766, 0.800)),
      garg(box(0.016, 0.012, 0.022, 0, 4.758, 0.816)),
      // Swept-back folded bat-wings angled diagonally off the body
      garg(bar([-0.016, 4.782, 0.735], [-0.034, 4.800, 0.772], 0.007, 0.022)),
      garg(bar([0.016, 4.782, 0.735], [0.034, 4.800, 0.772], 0.007, 0.022)),
    );
  }

  for (const [face, a] of CARDINALS.entries()) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);

    const leadBacking = bunch(
      ctx,
      dialLead,
      [turn(new THREE.CircleGeometry(DIAL_RADIUS - 0.001, 48).translate(0, DIAL_Y, DIAL_BACK_Z - 0.001))],
      'facade',
      dialMove,
      'glazing',
    );
    if (leadBacking) {
      leadBacking.name = `elizabeth-tower:c05-face-${face}-leaded-backing`;
      leadBacking.userData = {
        face,
        radius: DIAL_RADIUS - 0.001,
        backingDepth: DIAL_BACK_Z - 0.001,
        frontRecess: ELIZABETH_DIAL_RECESS,
      };
    }

    const aperture: Plan[] = Array.from({ length: 64 }, (_, i) => [
      Math.sin((i * TAU) / 64) * DIAL_RADIUS,
      DIAL_Y + Math.cos((i * TAU) / 64) * DIAL_RADIUS,
    ]);
    const square: Plan[] = [
      [-0.365, DIAL_Y - 0.345],
      [0.365, DIAL_Y - 0.345],
      [0.365, DIAL_Y + 0.345],
      [-0.365, DIAL_Y + 0.345],
    ];
    clockCore.push(turn(frameWithHole(square, aperture, 0.075).translate(0, 0, 0.491)));

    // Corner buttress piers outside the clock frame (2 vertical blind panels + IN-PLACE diamond bosses)
    for (const side of [-1, 1]) {
      const pierX = side * 0.456;
      clockCore.push(turn(box(0.160, CLOCK_TOP_Y - CORBEL_TOP_Y, 0.088, pierX, (CLOCK_TOP_Y + CORBEL_TOP_Y) / 2, 0.496)));
      clockCornerStone.push(
        turn(box(0.018, 0.69, 0.024, side * 0.525, 4.41, 0.542)),
        turn(box(0.016, 0.69, 0.022, side * 0.456, 4.41, 0.542)),
        turn(box(0.016, 0.69, 0.022, side * 0.388, 4.41, 0.542)),
      );
      for (const qy of [4.24, 4.43, 4.62]) {
        for (const qx of [side * 0.490, side * 0.422]) {
          clockCornerStone.push(
            turn(diamond(0.028, 0.028, 0.016, qx, qy, 0.540)),
            turn(sphere(0.0085, qx, qy, 0.548, 5, 4)),
          );
        }
      }
      clockCore.push(turn(box(0.130, 0.140, 0.048, side * 0.440, 4.825, 0.506)));
    }

    // Gilded outer bead border (stops cleanly below St George shield band) & 4 framed Tudor-rose spandrels
    goldFrames.push(
      turn(box(0.735, 0.012, 0.016, 0, DIAL_Y + 0.332, CLOCK_STONE_FRONT_Z + 0.004)),
      turn(box(0.735, 0.012, 0.016, 0, DIAL_Y - 0.340, CLOCK_STONE_FRONT_Z + 0.004)),
      turn(box(0.715, 0.008, 0.012, 0, DIAL_Y + 0.314, CLOCK_STONE_FRONT_Z + 0.004)),
      turn(box(0.715, 0.008, 0.012, 0, DIAL_Y - 0.318, CLOCK_STONE_FRONT_Z + 0.004)),
    );
    for (const sx of [-0.278, 0.278]) {
      for (const sy of [-0.264, 0.264]) {
        pushCornerMedallion(goldFrames, blueWork, turn, sx, DIAL_Y + sy, CLOCK_STONE_FRONT_Z);
      }
    }

    // Flanking vertical beaded gilded shafts outboard at sx = ±0.376 (clear of shields #1 and #6!)
    for (const side of [-1, 1]) {
      const sx = side * 0.376;
      clockCore.push(turn(box(0.034, 0.720, 0.056, sx, DIAL_Y, 0.542)));
      goldFrames.push(turn(box(0.010, 0.716, 0.014, sx, DIAL_Y - 0.004, 0.573)));
      for (let b = 0; b < 8; b++) {
        goldFrames.push(turn(box(0.026, 0.014, 0.022, sx, DIAL_Y - 0.315 + b * 0.090, 0.570)));
      }
      clockCornerStone.push(turn(box(0.042, 0.200, 0.044, sx, 4.865, 0.538)));
      clockCornerGold.push(
        turn(cylinder(0.022, 0.015, 0.020, sx, 4.960, 0.538, 8)),
        turn(cylinder(0.018, 0.024, 0.028, sx, 4.978, 0.538, 8)),
        turn(sphere(0.016, sx, 5.022, 0.538, 8, 6)),
        turn(new THREE.ConeGeometry(0.011, 0.038, 6).translate(sx, 5.052, 0.538)),
        turn(box(0.036, 0.005, 0.005, sx, 5.048, 0.538)),
        turn(box(0.005, 0.005, 0.036, sx, 5.048, 0.538)),
      );
    }

    // Soft warm-bronze recessed shadow band behind the 6 bright-white St George shields (strictly inside pilasters)
    clockCore.push(turn(box(0.710, 0.094, 0.044, 0, shieldBandY, 0.506)));
    shieldBackdropRecess.push(turn(box(0.694, 0.078, 0.014, 0, shieldBandY, 0.525)));
    goldFrames.push(
      turn(box(0.710, 0.010, 0.018, 0, shieldBandY - 0.044, 0.536)),
      turn(box(0.710, 0.010, 0.018, 0, shieldBandY + 0.044, 0.536)),
    );

    const shieldSpan = 0.560;
    const shieldStep = shieldSpan / 5; // 0.112 u (outer shield edges at ±0.312 vs pilasters inner ±0.358)
    for (let i = 0; i < 6; i++) {
      const x = -shieldSpan / 2 + i * shieldStep;
      const shape = shieldPlan(0.064, 0.078);
      shields.push(turn(relief(shape, 0.012).translate(x, shieldBandY, 0.528)));
      crosses.push(
        turn(box(0.013, 0.066, 0.008, x, shieldBandY + 0.002, 0.540)),
        turn(box(0.056, 0.013, 0.008, x, shieldBandY + 0.010, 0.540)),
      );
      if (i < 5) {
        // Delicate Gothic vertical mullion pair + small diamond bead between shields
        const mx = x + shieldStep / 2;
        goldFrames.push(
          turn(box(0.005, 0.074, 0.010, mx - 0.009, shieldBandY, 0.532)),
          turn(box(0.005, 0.074, 0.010, mx + 0.009, shieldBandY, 0.532)),
          turn(diamond(0.011, 0.011, 0.009, mx, shieldBandY, 0.534)),
        );
      }
      // Steep openwork pointed gable aligned over each St George shield with gilded diamond quatrefoil
      const gw = 0.050;
      const midY = (gableBaseY + gableApexY) / 2 - 0.006;
      parapetGables.push(
        turn(box(gw * 2.12, 0.020, 0.028, x, gableBaseY, 0.528)),
        turn(bar([x - gw, gableBaseY + 0.004, 0.528], [x, gableApexY, 0.528], 0.013, 0.024)),
        turn(bar([x + gw, gableBaseY + 0.004, 0.528], [x, gableApexY, 0.528], 0.013, 0.024)),
        turn(bar([x - 0.026, midY, 0.530], [x, midY + 0.030, 0.530], 0.0065, 0.016)),
        turn(bar([x + 0.026, midY, 0.530], [x, midY + 0.030, 0.530], 0.0065, 0.016)),
        turn(bar([x - 0.026, midY, 0.530], [x, midY - 0.030, 0.530], 0.0065, 0.016)),
        turn(bar([x + 0.026, midY, 0.530], [x, midY - 0.030, 0.530], 0.0065, 0.016)),
        turn(bar([x - 0.040, gableBaseY + 0.004, 0.528], [x - 0.040, midY + 0.008, 0.528], 0.006, 0.014)),
        turn(bar([x + 0.040, gableBaseY + 0.004, 0.528], [x + 0.040, midY + 0.008, 0.528], 0.006, 0.014)),
        turn(bar([x, gableApexY - 0.006, 0.528], [x, gableApexY + 0.034, 0.528], 0.010, 0.016)),
      );
      parapetGableOrnament.push(
        // Gilded Gothic diamond quatrefoil centerpiece inside each gable
        turn(bar([x - 0.016, midY, 0.536], [x, midY + 0.018, 0.536], 0.0042, 0.006)),
        turn(bar([x + 0.016, midY, 0.536], [x, midY + 0.018, 0.536], 0.0042, 0.006)),
        turn(bar([x - 0.016, midY, 0.536], [x, midY - 0.018, 0.536], 0.0042, 0.006)),
        turn(bar([x + 0.016, midY, 0.536], [x, midY - 0.018, 0.536], 0.0042, 0.006)),
        turn(box(0.019, 0.004, 0.005, x, midY, 0.537)),
        turn(box(0.004, 0.019, 0.005, x, midY, 0.537)),
        turn(sphere(0.005, x, midY, 0.539, 5, 4)),
        // Gilded gable apex cross
        turn(sphere(0.006, x, gableApexY + 0.034, 0.528, 5, 4)),
        turn(box(0.022, 0.0045, 0.005, x, gableApexY + 0.040, 0.528)),
        turn(box(0.0045, 0.022, 0.005, x, gableApexY + 0.042, 0.528)),
      );
    }

    // 324 pot-opal glazing panes per face + symmetrical 12-fold rose-window leading
    const dial = bunch(
      ctx,
      enamel,
      glazing.panes.map((part) => turn(part.clone())),
      'facade',
      dialMove,
      'glazing',
    );
    if (dial) {
      dial.name = `elizabeth-tower:c05-face-${face}-324-panes`;
      dial.userData.paneCount = glazing.panes.length;
      dial.userData.innerPaneCount = glazing.innerPaneCount;
      dial.userData.leadGap = CLOCK_PANE_GAP_OUTER;
      dial.userData.paneRingCount = CLOCK_PANE_RINGS.length;
      dial.userData.rosettePaneCount = glazing.innerPaneCount;
      dial.userData.rosetteRadiusRatio = 0.58;
    }
    goldFrames.push(...glazing.leading.map((part) => turn(part.clone())));
    goldFrames.push(
      turn(new THREE.TorusGeometry(DIAL_RADIUS + 0.006, 0.007, 5, 56).translate(0, DIAL_Y, CLOCK_STONE_FRONT_Z + 0.009)),
      turn(new THREE.TorusGeometry(DIAL_RADIUS + 0.024, 0.0045, 5, 56).translate(0, DIAL_Y, CLOCK_STONE_FRONT_Z + 0.005)),
    );

    const blueRingZ = DIAL_FRONT_Z + 0.002;
    for (const r of [0.565, 0.596, 0.789, 0.816, 0.887, 0.957, 0.993]) {
      blueWork.push(
        turn(new THREE.TorusGeometry(r * DIAL_RADIUS, 0.0032, 4, 52).translate(0, DIAL_Y, blueRingZ)),
      );
    }
    for (let i = 0; i < 60; i++) {
      const p = (i * TAU) / 60;
      const major = i % 5 === 0;
      blueWork.push(
        turn(
          new THREE.BoxGeometry(major ? 0.0052 : 0.0028, major ? 0.049 : 0.028, 0.0045)
            .translate(0, DIAL_RADIUS * 0.914, 0)
            .rotateZ(-p)
            .translate(0, DIAL_Y, blueRingZ + 0.001),
        ),
      );
      if (major) {
        const bx = Math.sin(p) * DIAL_RADIUS * 0.852;
        const by = DIAL_Y + Math.cos(p) * DIAL_RADIUS * 0.852;
        blueWork.push(turn(diamond(0.011, 0.011, 0.005, bx, by, blueRingZ + 0.001)));
      }
      if (i < 12) {
        blueWork.push(...clockMarks(i, DIAL_RADIUS * 0.699, DIAL_Y, blueRingZ + 0.002).map(turn));
      }
    }

    // Pierced Prussian-blue hour (2.7 m) & minute (4.2 m) hands + central hub seated on opal glass
    blueWork.push(
      turn(elizabethClockHand(4.2 * ELIZABETH_METRES, 0.013, 0.062, (TAU * 43) / 60, DIAL_FRONT_Z + 0.002)),
      turn(elizabethClockHand(2.7 * ELIZABETH_METRES, 0.021, 0.045, (TAU * (5 + 43 / 60)) / 12, DIAL_FRONT_Z - 0.001)),
      turn(
        cylinder(0.022, 0.022, 0.022, 0, 0, 0, 14)
          .rotateX(Math.PI / 2)
          .translate(0, DIAL_Y, DIAL_FRONT_Z - 0.001),
      ),
    );
  }
  for (const geometry of [...glazing.panes, ...glazing.leading]) geometry.dispose();

  bunch(ctx, shieldBackdropMat, shieldBackdropRecess, 'facade', dialMove, 'recess');
  const parapetGableMesh = bunch(ctx, brightStone, parapetGables, 'facade', dialMove);
  if (parapetGableMesh) {
    parapetGableMesh.name = 'elizabeth-tower:c05-parapet-gable-cresting';
    parapetGableMesh.userData = {
      gableCount: 24,
      gablesPerFace: 6,
      gableBase: gableBaseY,
      gableApex: gableApexY,
    };
  }
  const clockCornerBase = bunch(ctx, brightStone, clockCornerStone, 'facade', dialMove);
  if (clockCornerBase) {
    clockCornerBase.name = 'elizabeth-tower:c05-clock-corner-pinnacle-bases';
    clockCornerBase.userData = { cornerPinnacleCount: 4, flyingButtressCount: 4, gargoyleCount: 4 };
  }
  const clockCornerGoldMesh = bunch(ctx, gold, clockCornerGold, 'facade', dialMove, 'accent');
  if (clockCornerGoldMesh) {
    clockCornerGoldMesh.name = 'elizabeth-tower:c05-clock-corner-gold-finials';
    clockCornerGoldMesh.userData = { finialCount: 8, cornerTipCount: 4, finialTop: 5.344 };
  }
  goldFrames.push(...parapetGableOrnament);
  const clockWalls = bunch(ctx, stonework, clockCore, 'structure', dialMove);
  if (clockWalls) clockWalls.name = 'elizabeth-tower:c04-recessed-clock-housing';
  const dialGilt = bunch(ctx, gold, goldFrames, 'facade', dialMove, 'accent');
  if (dialGilt) dialGilt.name = 'elizabeth-tower:c05-dial-gilded-ornament';
  const dialBlue = bunch(ctx, prussianBlue, blueWork, 'facade', dialMove, 'recess');
  if (dialBlue) {
    dialBlue.name = 'elizabeth-tower:c05-dial-bluework';
    dialBlue.userData = {
      romanNumeralsPerFace: 12,
      fourGlyph: 'IV',
      minuteTicksPerFace: 60,
      coarseMinuteTicksPerFace: 12,
      minuteRingRadii: [0.789, 0.816, 0.887, 0.957, 0.993],
    };
  }
  const shieldMesh = bunch(ctx, paleShield, shields, 'facade', dialMove);
  if (shieldMesh) {
    shieldMesh.name = 'elizabeth-tower:c05-st-george-shields';
    shieldMesh.userData = { shieldCount: 24, shieldsPerFace: 6, bandCentre: shieldBandY };
  }
  const crossMesh = bunch(ctx, red, crosses, 'facade', dialMove);
  if (crossMesh) {
    crossMesh.name = 'elizabeth-tower:c05-st-george-crosses';
    crossMesh.userData = { crossCount: 48, shieldsPerFace: 6, bandCentre: shieldBandY };
  }

  // ========================================================================
  // 5. Setback Belfry (y = 4.907 .. 5.300 u, width = 0.920 u, sealed piers)
  // ========================================================================
  const belfryMove: Point = [0, 1.28, 0];
  const belfryScreenThickness = 0.048;
  const belfryOpeningWidth = 0.112;
  const belfryScreenBackZ = BELFRY_HALF - belfryScreenThickness; // 0.412
  const belfryStone: THREE.BufferGeometry[] = [
    box(BELFRY_W, 0.044, BELFRY_W, 0, BELFRY_BOTTOM_Y + 0.015, 0),
    // Stepped top cornice capped cleanly at y = 5.300 below lower frieze bottom bar (0.980)
    box(BELFRY_W + 0.024, 0.032, BELFRY_W + 0.024, 0, BELFRY_TOP_Y - 0.016, 0),
    box(BELFRY_W + 0.044, 0.008, BELFRY_W + 0.044, 0, BELFRY_TOP_Y - 0.004, 0),
  ];
  const belfryLouvers: THREE.BufferGeometry[] = [];
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (const side of [-1, 1]) {
      const px = side * 0.422;
      // Overlap outer screen panels (±0.384) cleanly so zero bright corner seams leak
      belfryStone.push(turn(box(0.078, BELFRY_TOP_Y - BELFRY_BOTTOM_Y, 0.082, px, (BELFRY_TOP_Y + BELFRY_BOTTOM_Y) / 2, belfryScreenBackZ + 0.008)));
      belfryStone.push(turn(box(0.018, 0.36, 0.022, side * 0.456, 5.105, BELFRY_HALF + 0.002)));
    }
    const archPitch = 0.128;
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * archPitch;
      const wall: Plan[] = [
        [-archPitch / 2 - 0.001, BELFRY_BOTTOM_Y],
        [archPitch / 2 + 0.001, BELFRY_BOTTOM_Y],
        [archPitch / 2 + 0.001, BELFRY_TOP_Y],
        [-archPitch / 2 - 0.001, BELFRY_TOP_Y],
      ];
      const opening = ogeeArch(belfryOpeningWidth, BELFRY_BOTTOM_Y + 0.025, 5.165, 5.264);
      belfryStone.push(
        turn(frameWithHole(wall, opening, belfryScreenThickness).translate(x, 0, belfryScreenBackZ)),
        // Full-depth bay mullion seated cleanly inside the 0.016 u solid pier (seals vertical light seams)
        turn(box(0.015, BELFRY_TOP_Y - BELFRY_BOTTOM_Y, belfryScreenThickness + 0.016, x - archPitch / 2, (BELFRY_TOP_Y + BELFRY_BOTTOM_Y) / 2, belfryScreenBackZ + belfryScreenThickness / 2 + 0.004)),
        turn(bar([x - belfryOpeningWidth * 0.48, 5.165, BELFRY_HALF + 0.006], [x, 5.272, BELFRY_HALF + 0.006], 0.010, 0.018)),
        turn(bar([x + belfryOpeningWidth * 0.48, 5.165, BELFRY_HALF + 0.006], [x, 5.272, BELFRY_HALF + 0.006], 0.010, 0.018)),
        turn(bar([x, 5.220, belfryScreenBackZ + 0.036], [x - 0.032, 5.176, belfryScreenBackZ + 0.036], 0.007, 0.012)),
        turn(bar([x, 5.220, belfryScreenBackZ + 0.036], [x + 0.032, 5.176, belfryScreenBackZ + 0.036], 0.007, 0.012)),
      );
      if (i === 5) {
        belfryStone.push(
          turn(box(0.015, BELFRY_TOP_Y - BELFRY_BOTTOM_Y, belfryScreenThickness + 0.016, x + archPitch / 2, (BELFRY_TOP_Y + BELFRY_BOTTOM_Y) / 2, belfryScreenBackZ + belfryScreenThickness / 2 + 0.004)),
        );
      }
      belfryLouvers.push(
        turn(box(0.010, 0.360, 0.045, x - belfryOpeningWidth * 0.42, 5.105, 0.372)),
        turn(box(0.010, 0.360, 0.045, x + belfryOpeningWidth * 0.42, 5.105, 0.372)),
      );
      for (let slat = 0; slat < 10; slat++) {
        belfryLouvers.push(
          turn(
            new THREE.BoxGeometry(belfryOpeningWidth * 0.90, 0.014, 0.040)
              .rotateX(-0.42)
              .translate(x, 4.950 + slat * 0.031, 0.378),
          ),
        );
      }
    }
    belfryLouvers.push(turn(box(BELFRY_W - 0.14, 0.39, 0.018, 0, 5.105, 0.345)));
  }
  const belfry = bunch(ctx, brightStone, belfryStone, 'structure', belfryMove);
  if (belfry) {
    belfry.name = 'elizabeth-tower:c06-lancet-stone-screen';
    belfry.userData = {
      screenThickness: belfryScreenThickness,
      screenThicknessMetres: +(belfryScreenThickness / ELIZABETH_METRES).toFixed(2),
      openingWidth: belfryOpeningWidth,
      openingCount: 24,
      openingsPerFace: 6,
      belfryBottomY: BELFRY_BOTTOM_Y,
      belfryTopY: BELFRY_TOP_Y,
    };
  }
  const louvers = bunch(ctx, castIron, belfryLouvers, 'facade', [0, 1.38, 0], 'recess');
  if (louvers) louvers.name = 'elizabeth-tower:c06-recessed-louvers';

  // ========================================================================
  // 6. Lower cast-iron roof, Ayrton Light gilded colonnade, concave upper spire & finial
  // ========================================================================
  const crownMove: Point = [0, 1.56, 0];
  const roof = bunch(
    ctx,
    galvanisedCastIronRoof,
    [...squareLoft(LOWER_ROOF_RINGS), ...squareLoft(UPPER_SPIRE_RINGS)],
    'crown',
    crownMove,
    'recess',
  );
  if (roof) {
    roof.name = 'elizabeth-tower:c08-cast-iron-roof';
    roof.userData = {
      leadCovered: false,
      plateMaterial: 'painted galvanised cast iron',
      galvanised: true,
      castIron: true,
      wroughtIron: true,
      lowerSlopeRings: LOWER_ROOF_RINGS.length,
      spireSlopeRings: UPPER_SPIRE_RINGS.length,
    };
  }

  const goldTrim: THREE.BufferGeometry[] = [];
  const lucarneDark: THREE.BufferGeometry[] = [];
  const dormerHoods: THREE.BufferGeometry[] = [];
  const tileLines: THREE.BufferGeometry[] = [];
  const eaveGreen: THREE.BufferGeometry[] = [];
  const spireGreen: THREE.BufferGeometry[] = [];
  const eaveRed: THREE.BufferGeometry[] = [];
  const spireRed: THREE.BufferGeometry[] = [];
  const friezeWhite: THREE.BufferGeometry[] = [];

  const lanternFrame: THREE.BufferGeometry[] = [
    box(AYRTON_GALLERY_W, 0.032, AYRTON_GALLERY_W, 0, AYRTON_BASE_Y + 0.008, 0),
    box(AYRTON_ARCADE_W + 0.016, 0.026, AYRTON_ARCADE_W + 0.016, 0, 6.448, 0),
    box(AYRTON_CORE_W + 0.014, 0.024, AYRTON_CORE_W + 0.014, 0, AYRTON_BASE_Y + 0.012, 0),
    box(AYRTON_CORE_W + 0.014, 0.022, AYRTON_CORE_W + 0.014, 0, 6.444, 0),
  ];
  const lanternGlow: THREE.BufferGeometry[] = [];

  // Lower eaves heraldic frieze box (strictly above belfry cornice y=5.300, proud ±0.490)
  goldTrim.push(
    box(0.980, 0.012, 0.980, 0, 5.306, 0),
    box(0.980, 0.012, 0.980, 0, 5.366, 0),
  );
  lucarneDark.push(box(0.958, 0.056, 0.958, 0, LOWER_FRIEZE_Y, 0));
  // Upper spire heraldic frieze box (strictly above Ayrton cap y=6.461, proud ±0.264)
  goldTrim.push(
    box(0.528, 0.010, 0.528, 0, 6.466, 0),
    box(0.528, 0.010, 0.528, 0, 6.510, 0),
  );
  lucarneDark.push(box(0.512, 0.038, 0.512, 0, UPPER_FRIEZE_Y, 0));

  let lowerHipCrocketCount = 0;
  let cornerCrocketCount = 0;
  let cornerFinialCount = 0;
  let lowerLucarneCount = 0;
  let spireLucarneCount = 0;
  let eaveCrestingPosts = 0;
  let spireCrestingPosts = 0;
  let lanternCornerPinnacles = 0;

  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);

    // Lower eaves frieze (8 heraldic shields/plaques per face: 6 Minton-green + 2 central gold plaques)
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.104;
      const inner = shieldPlan(0.044, 0.054);
      if (i === 3 || i === 4) {
        goldTrim.push(
          turn(relief(shieldPlan(0.054, 0.062), 0.018).translate(x, LOWER_FRIEZE_Y, 0.478)),
          turn(sphere(0.0085, x, LOWER_FRIEZE_Y, 0.498, 6, 4)),
        );
      } else {
        eaveGreen.push(turn(relief(inner, 0.018).translate(x, LOWER_FRIEZE_Y, 0.478)));
        goldTrim.push(turn(frameWithHole(shieldPlan(0.056, 0.064), inner, 0.010).translate(x, LOWER_FRIEZE_Y, 0.487)));
      }
    }
    // Lower eaves red Tudor-rose roundels proud at corner ends with crisp white inner rose center
    for (const rx of [-0.452, 0.452]) {
      eaveRed.push(
        turn(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 14).rotateX(Math.PI / 2).translate(rx, LOWER_FRIEZE_Y, 0.489)),
      );
      friezeWhite.push(turn(sphere(0.0075, rx, LOWER_FRIEZE_Y, 0.497, 6, 4)));
      goldTrim.push(
        turn(new THREE.TorusGeometry(0.020, 0.0032, 5, 16).translate(rx, LOWER_FRIEZE_Y, 0.497)),
        turn(sphere(0.0038, rx, LOWER_FRIEZE_Y, 0.502, 5, 4)),
      );
    }

    // Lower eaves pierced gilded cresting railing seated cleanly at z = 0.484
    const eaveSpan = 0.904;
    const eavePosts = 14;
    for (let i = 0; i < eavePosts; i++) {
      const x = -eaveSpan / 2 + (eaveSpan * i) / (eavePosts - 1);
      goldTrim.push(
        turn(bar([x, 5.372, 0.484], [x, 5.442, 0.484], 0.0040, 0.0040)),
        turn(sphere(0.0065, x, 5.446, 0.484, 6, 4)),
      );
      eaveCrestingPosts++;
    }
    goldTrim.push(turn(box(eaveSpan + 0.016, 0.0045, 0.006, 0, 5.440, 0.484)));
    for (let i = 0; i < eavePosts - 1; i++) {
      const x0 = -eaveSpan / 2 + (eaveSpan * i) / (eavePosts - 1);
      const x1 = -eaveSpan / 2 + (eaveSpan * (i + 1)) / (eavePosts - 1);
      goldTrim.push(
        turn(bar([x0, 5.376, 0.484], [x1, 5.436, 0.484], 0.0028, 0.0028)),
        turn(bar([x1, 5.376, 0.484], [x0, 5.436, 0.484], 0.0028, 0.0028)),
      );
    }

    // 4 tall gilded corner fleur-de-lis standards on the lower roof eaves
    const [cx, cz] = rotate([0.484, 0.484], a);
    goldTrim.push(
      cylinder(0.018, 0.011, 0.145, cx, 5.360, cz, 8),
      cylinder(0.010, 0.005, 0.175, cx, 5.500, cz, 6),
      sphere(0.013, cx, 5.658, cz, 8, 6),
      bar([cx - 0.044, 5.658, cz], [cx + 0.044, 5.658, cz], 0.006, 0.006),
      bar([cx, 5.658, cz - 0.044], [cx, 5.658, cz + 0.044], 0.006, 0.006),
      bar([cx, 5.648, cz], [cx, 5.732, cz], 0.007, 0.007),
    );
    for (const cy of [5.425, 5.485, 5.545, 5.605]) {
      goldTrim.push(sphere(0.008, cx + Math.sign(cx) * 0.012, cy, cz + Math.sign(cz) * 0.012, 5, 4));
      cornerCrocketCount++;
    }
    cornerFinialCount++;

    // Upper spire base heraldic frieze (6 shields/plaques per face: 4 Minton-green + 2 central gold plaques)
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.070;
      const inner = shieldPlan(0.029, 0.036);
      if (i === 2 || i === 3) {
        goldTrim.push(
          turn(relief(shieldPlan(0.037, 0.044), 0.015).translate(x, UPPER_FRIEZE_Y, 0.255)),
          turn(sphere(0.006, x, UPPER_FRIEZE_Y, 0.271, 6, 4)),
        );
      } else {
        spireGreen.push(turn(relief(inner, 0.015).translate(x, UPPER_FRIEZE_Y, 0.255)));
        goldTrim.push(turn(frameWithHole(shieldPlan(0.039, 0.046), inner, 0.008).translate(x, UPPER_FRIEZE_Y, 0.262)));
      }
    }
    // 4 diagonal 45°-rotated crimson-and-white Tudor-rose corner roundels (verified in check-upper-frieze.png)
    const diagTurn = (g: THREE.BufferGeometry) => g.rotateY(a + Math.PI / 4);
    const diagR = 0.362;
    spireRed.push(
      diagTurn(new THREE.CylinderGeometry(0.015, 0.015, 0.014, 14).rotateX(Math.PI / 2).translate(0, UPPER_FRIEZE_Y, diagR)),
    );
    friezeWhite.push(diagTurn(sphere(0.0065, 0, UPPER_FRIEZE_Y, diagR + 0.008, 6, 4)));
    goldTrim.push(
      diagTurn(new THREE.TorusGeometry(0.017, 0.0028, 5, 14).translate(0, UPPER_FRIEZE_Y, diagR + 0.007)),
      diagTurn(sphere(0.0032, 0, UPPER_FRIEZE_Y, diagR + 0.012, 5, 4)),
    );

    // Upper spire pierced gilded cresting railing seated cleanly at z = 0.258 above top bar y = 6.510
    const spireSpan = 0.464;
    const spirePosts = 8;
    for (let i = 0; i < spirePosts; i++) {
      const x = -spireSpan / 2 + (spireSpan * i) / (spirePosts - 1);
      goldTrim.push(
        turn(bar([x, 6.512, 0.258], [x, 6.566, 0.258], 0.0032, 0.0032)),
        turn(sphere(0.0052, x, 6.570, 0.258, 5, 4)),
      );
      spireCrestingPosts++;
    }
    goldTrim.push(turn(box(spireSpan + 0.012, 0.0036, 0.0045, 0, 6.564, 0.258)));
    for (let i = 0; i < spirePosts - 1; i++) {
      const x0 = -spireSpan / 2 + (spireSpan * i) / (spirePosts - 1);
      const x1 = -spireSpan / 2 + (spireSpan * (i + 1)) / (spirePosts - 1);
      goldTrim.push(
        turn(bar([x0, 6.516, 0.258], [x1, 6.560, 0.258], 0.0024, 0.0024)),
        turn(bar([x1, 6.516, 0.258], [x0, 6.560, 0.258], 0.0024, 0.0024)),
      );
    }

    // Gilded hip-ridge ribs & leaf crockets along both lower roof & concave upper spire
    for (const rings of [LOWER_ROOF_RINGS, UPPER_SPIRE_RINGS]) {
      const isUpper = rings === UPPER_SPIRE_RINGS;
      for (let i = 0; i < rings.length - 1; i++) {
        const [ya, wa] = rings[i];
        const [yb, wb] = rings[i + 1];
        const [xa, za] = rotate([wa / 2, wa / 2], a);
        const [xb, zb] = rotate([wb / 2, wb / 2], a);
        goldTrim.push(bar([xa, ya, za], [xb, yb, zb], isUpper ? 0.0075 : 0.009));
        const steps = isUpper ? 2 : 1;
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          const midY = THREE.MathUtils.lerp(ya, yb, t);
          const midW = THREE.MathUtils.lerp(wa, wb, t);
          goldTrim.push(
            turn(
              new THREE.OctahedronGeometry(isUpper ? 0.010 : 0.012, 0)
                .scale(0.75, 1.35, 0.75)
                .translate(midW / 2 + 0.003, midY, midW / 2 + 0.003),
            ),
          );
          if (!isUpper) lowerHipCrocketCount++;
        }
      }
    }

    // Refined converging vertical standing-seam ribs + subtle horizontal plate lap lines
    for (const [rings, seamCount, lapRows] of [
      [LOWER_ROOF_RINGS, 9, 4],
      [UPPER_SPIRE_RINGS, 7, 5],
    ] as const) {
      for (let s = 1; s < seamCount; s++) {
        const u = s / seamCount - 0.5;
        for (let i = 0; i < rings.length - 1; i++) {
          const [ya, wa] = rings[i];
          const [yb, wb] = rings[i + 1];
          tileLines.push(turn(bar([u * wa, ya, wa / 2 + 0.0012], [u * wb, yb, wb / 2 + 0.0012], 0.0020, 0.0024)));
        }
      }
      for (let r = 1; r <= lapRows; r++) {
        const y = THREE.MathUtils.lerp(rings[0][0], rings[rings.length - 1][0], r / (lapRows + 1));
        const w = widthAt(y, rings);
        tileLines.push(turn(box(w * 0.99, 0.0020, 0.0025, 0, y, w / 2 + 0.0012)));
      }
    }

    // Lower roof dormer lucarnes: 2 staggered rows (4 bottom + 3 top = 7/face, 28 total)
    for (const [dy, xs] of LOWER_DORMER_ROWS) {
      const dz = widthAt(dy, LOWER_ROOF_RINGS) / 2;
      for (const dx of xs) {
        const opening = pointed(0.036, -0.028, 0.018, 0.036);
        const profile = pointed(0.058, -0.040, 0.024, 0.062);
        // Dark interior recess opening only; cast-iron slate hood matches roof plates
        lucarneDark.push(turn(relief(opening, 0.012).translate(dx, dy, dz + 0.022)));
        dormerHoods.push(
          turn(box(0.050, 0.068, 0.062, dx, dy, dz - 0.002)),
          turn(new THREE.ConeGeometry(0.052, 0.060, 4).rotateY(Math.PI / 4).translate(dx, dy + 0.054, dz - 0.008)),
        );
        goldTrim.push(
          turn(frameWithHole(profile, opening, 0.014).translate(dx, dy, dz + 0.024)),
          turn(sphere(0.007, dx, dy + 0.068, dz + 0.028, 5, 4)),
        );
        lowerLucarneCount++;
      }
    }

    // Upper concave spire vents: 4 rows (3 / 2 / 1 / 1 = 7/face, 28 total)
    for (const [dy, xs] of SPIRE_LUCARNE_ROWS) {
      const dz = widthAt(dy, UPPER_SPIRE_RINGS) / 2;
      for (const dx of xs) {
        const opening: Plan[] = [
          [-0.013, -0.015],
          [0.013, -0.015],
          [0, 0.018],
        ];
        const hood: Plan[] = [
          [-0.022, -0.022],
          [0.022, -0.022],
          [0, 0.030],
        ];
        lucarneDark.push(turn(relief(opening, 0.012).translate(dx, dy, dz + 0.008)));
        dormerHoods.push(
          turn(new THREE.ConeGeometry(0.030, 0.038, 4).rotateY(Math.PI / 4).translate(dx, dy + 0.014, dz - 0.008)),
        );
        goldTrim.push(
          turn(frameWithHole(hood, opening, 0.012).translate(dx, dy, dz + 0.012)),
          turn(sphere(0.0055, dx, dy + 0.034, dz + 0.016, 5, 4)),
        );
        spireLucarneCount++;
      }
    }

    // Ayrton Light gallery railing (0.576 u outer deck)
    const gw = AYRTON_GALLERY_W;
    lanternFrame.push(turn(box(gw, 0.010, 0.016, 0, AYRTON_BASE_Y + 0.022, gw / 2 - 0.008)));
    for (let i = 0; i < 12; i++) {
      const rx = ((i - 5.5) * gw) / 12;
      goldTrim.push(turn(bar([rx, AYRTON_BASE_Y + 0.016, gw / 2 - 0.008], [rx, AYRTON_BASE_Y + 0.072, gw / 2 - 0.008], 0.0032, 0.0032)));
    }
    goldTrim.push(turn(box(gw, 0.005, 0.008, 0, AYRTON_BASE_Y + 0.070, gw / 2 - 0.008)));

    // Full-width glittering gilded 6-bay Ayrton Light Gothic arcade (0.504 u)
    const arcadeSpan = 0.440;
    const arcadeStep = arcadeSpan / 6;
    const colZ = AYRTON_ARCADE_W / 2 - 0.012;
    const canopyBaseY = AYRTON_TOP_Y - 0.195;
    // Dark recessed shadow backing band behind upper gilded canopies so glazing never shows behind arches
    lanternFrame.push(
      turn(box(arcadeSpan + 0.016, AYRTON_TOP_Y - (canopyBaseY + 0.038) - 0.012, 0.018, 0, (canopyBaseY + 0.038 + AYRTON_TOP_Y - 0.012) / 2, AYRTON_CORE_W / 2 - 0.002)),
    );
    for (let b = 0; b <= 6; b++) {
      const bx = -arcadeSpan / 2 + b * arcadeStep;
      goldTrim.push(
        turn(bar([bx, AYRTON_BASE_Y + 0.014, colZ], [bx, AYRTON_TOP_Y - 0.014, colZ], 0.010, 0.014)),
        turn(box(0.016, 0.020, 0.022, bx, canopyBaseY, colZ)),
        turn(sphere(0.007, bx, canopyBaseY + 0.014, colZ + 0.008, 5, 4)),
      );
      if (b === 6) continue;
      const mx = bx + arcadeStep / 2;
      const halfStep = arcadeStep / 2;
      // 3-segment curved Gothic ogee arch + delicate finial gablet matching check-upper-frieze.png
      goldTrim.push(
        turn(bar([bx + 0.002, canopyBaseY, colZ + 0.003], [bx + halfStep * 0.36, canopyBaseY + 0.068, colZ + 0.003], 0.0072, 0.012)),
        turn(bar([bx + halfStep * 0.36, canopyBaseY + 0.068, colZ + 0.003], [mx, canopyBaseY + 0.126, colZ + 0.003], 0.0068, 0.012)),
        turn(bar([bx + arcadeStep - 0.002, canopyBaseY, colZ + 0.003], [bx + arcadeStep - halfStep * 0.36, canopyBaseY + 0.068, colZ + 0.003], 0.0072, 0.012)),
        turn(bar([bx + arcadeStep - halfStep * 0.36, canopyBaseY + 0.068, colZ + 0.003], [mx, canopyBaseY + 0.126, colZ + 0.003], 0.0068, 0.012)),
        // Outer steep framing gablet + subtle foliate crockets
        turn(bar([bx + 0.001, canopyBaseY + 0.042, colZ + 0.004], [mx, AYRTON_TOP_Y - 0.026, colZ + 0.004], 0.0052, 0.010)),
        turn(bar([bx + arcadeStep - 0.001, canopyBaseY + 0.042, colZ + 0.004], [mx, AYRTON_TOP_Y - 0.026, colZ + 0.004], 0.0052, 0.010)),
        turn(sphere(0.0048, bx + halfStep * 0.45, canopyBaseY + 0.098, colZ + 0.007, 4, 3)),
        turn(sphere(0.0048, bx + arcadeStep - halfStep * 0.45, canopyBaseY + 0.098, colZ + 0.007, 4, 3)),
        turn(bar([mx, canopyBaseY + 0.124, colZ + 0.004], [mx, AYRTON_TOP_Y - 0.014, colZ + 0.004], 0.0065, 0.009)),
        turn(sphere(0.006, mx, canopyBaseY + 0.088, colZ + 0.006, 5, 4)),
      );
      // Smoked-glass lancet pane terminating cleanly inside the lower arch head (never leaking into upper canopy)
      const paneShape = pointed(0.048, AYRTON_BASE_Y + 0.016, canopyBaseY - 0.025, canopyBaseY + 0.052);
      lanternGlow.push(turn(relief(paneShape, 0.012).translate(mx, 0, AYRTON_CORE_W / 2 - 0.006)));
      lanternFrame.push(
        turn(box(0.010, AYRTON_TOP_Y - AYRTON_BASE_Y - 0.024, 0.018, bx, (AYRTON_BASE_Y + AYRTON_TOP_Y) / 2 - 0.004, AYRTON_CORE_W / 2)),
        // 2 fine horizontal iron transom bars across each glazed lancet bay
        turn(box(arcadeStep - 0.008, 0.0055, 0.014, mx, AYRTON_BASE_Y + 0.115, AYRTON_CORE_W / 2 + 0.003)),
        turn(box(arcadeStep - 0.008, 0.0055, 0.014, mx, AYRTON_BASE_Y + 0.220, AYRTON_CORE_W / 2 + 0.003)),
      );
    }
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 0.252;
      const z = sz * 0.252;
      goldTrim.push(
        cylinder(0.012, 0.007, 0.070, x, AYRTON_TOP_Y - 0.015, z, 8),
        bar([x, AYRTON_TOP_Y + 0.025, z], [x, 6.845, z], 0.0072, 0.0072),
        sphere(0.011, x, 6.765, z, 7, 5),
        bar([x - 0.036, 6.792, z], [x + 0.036, 6.792, z], 0.005, 0.005),
        bar([x, 6.792, z - 0.036], [x, 6.792, z + 0.036], 0.005, 0.005),
        new THREE.ConeGeometry(0.010, 0.056, 6).translate(x, 6.855, z),
      );
      const gx = sx * (AYRTON_GALLERY_W / 2 - 0.012);
      const gz = sz * (AYRTON_GALLERY_W / 2 - 0.012);
      goldTrim.push(
        bar([gx, AYRTON_BASE_Y + 0.010, gz], [gx, 6.265, gz], 0.006, 0.006),
        sphere(0.0085, gx, 6.265, gz, 6, 4),
      );
      lanternCornerPinnacles++;
    }
  }

  lanternFrame.push(box(AYRTON_CORE_W - 0.012, AYRTON_TOP_Y - AYRTON_BASE_Y - 0.024, AYRTON_CORE_W - 0.012, 0, (AYRTON_BASE_Y + AYRTON_TOP_Y) / 2 - 0.004, 0));

  goldTrim.push(
    cylinder(0.038, 0.048, 0.038, 0, 7.406, 0, 8),
    cylinder(0.022, 0.028, 0.034, 0, 7.436, 0, 8),
    cylinder(0.014, 0.007, 0.300, 0, 7.440, 0, 10),
    sphere(0.025, 0, 7.668, 0, 12, 8),
    box(0.012, 0.062, 0.012, 0, 7.7165, 0),
    box(0.048, 0.012, 0.012, 0, 7.716, 0),
  );
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    goldTrim.push(
      turn(box(0.016, 0.018, 0.010, 0, 7.456, 0.040)),
      turn(bar([0, 7.515, 0], [0.068, 7.556, 0], 0.0065, 0.0065)),
      turn(bar([0.068, 7.556, 0], [0.088, 7.590, 0], 0.0055, 0.0055)),
      turn(sphere(0.010, 0.088, 7.590, 0, 6, 4)),
      turn(bar([0, 7.560, 0], [0.056, 7.606, 0], 0.006, 0.006)),
      turn(sphere(0.009, 0.056, 7.606, 0, 6, 4)),
      turn(bar([0, 7.595, 0], [0.036, 7.630, 0], 0.005, 0.005)),
      turn(sphere(0.007, 0.036, 7.630, 0, 5, 4)),
    );
  }

  const crownGilt = bunch(ctx, gold, goldTrim, 'crown', crownMove, 'accent');
  if (crownGilt) {
    crownGilt.name = 'elizabeth-tower:c08-gilded-crown-cresting';
    crownGilt.userData = {
      lowerHipCrocketCount,
      cornerCrocketCount,
      cornerFinialCount,
      lanternLancetFrameCount: 24,
      eaveCrestingPosts,
      eaveCrestingPostsPerFace: eaveCrestingPosts / CARDINALS.length,
      eaveCrestingXBracesPerFace: 13,
      spireCrestingPosts,
      spireCrestingPostsPerFace: spireCrestingPosts / CARDINALS.length,
      spireCrestingXBracesPerFace: 7,
      lanternCornerPinnacles,
      eaveGoldPlaqueCount: 8,
      spireGoldPlaqueCount: 8,
      lowerLucarneCount,
      lowerLucarnesPerFace: lowerLucarneCount / CARDINALS.length,
      spireLucarneCount,
      spireLucarnesPerFace: spireLucarneCount / CARDINALS.length,
      spireLucarneRows: SPIRE_LUCARNE_ROWS.length,
    };
  }
  const eaveGreenMesh = bunch(ctx, mintonGreen, eaveGreen, 'crown', crownMove, 'accent');
  if (eaveGreenMesh) {
    eaveGreenMesh.name = 'elizabeth-tower:c09-lower-eave-minton-shields';
    eaveGreenMesh.userData = { shieldCount: 24, shieldsPerFace: 6, totalHeraldicPerFace: 8, friezeY: LOWER_FRIEZE_Y };
  }
  const spireGreenMesh = bunch(ctx, mintonGreen, spireGreen, 'crown', crownMove, 'accent');
  if (spireGreenMesh) {
    spireGreenMesh.name = 'elizabeth-tower:c09-spire-base-minton-shields';
    spireGreenMesh.userData = { shieldCount: 16, shieldsPerFace: 4, totalHeraldicPerFace: 6, friezeY: UPPER_FRIEZE_Y };
  }
  const eaveRedMesh = bunch(ctx, red, eaveRed, 'crown', crownMove, 'accent');
  if (eaveRedMesh) {
    eaveRedMesh.name = 'elizabeth-tower:c09-lower-eave-red-roundels';
    eaveRedMesh.userData = { roundelCount: 8, roundelsPerFace: 2, friezeY: LOWER_FRIEZE_Y };
  }
  const spireRedMesh = bunch(ctx, red, spireRed, 'crown', crownMove, 'accent');
  if (spireRedMesh) {
    spireRedMesh.name = 'elizabeth-tower:c09-spire-base-red-roundels';
    spireRedMesh.userData = { roundelCount: 4, friezeY: UPPER_FRIEZE_Y };
  }
  bunch(ctx, paleShield, friezeWhite, 'crown', crownMove, 'accent');
  const lucarneDarkMesh = bunch(ctx, recess, lucarneDark, 'crown', crownMove, 'recess');
  if (lucarneDarkMesh) {
    lucarneDarkMesh.name = 'elizabeth-tower:c08-roof-lucarnes-and-plate-joints';
    lucarneDarkMesh.userData = {
      lowerLucarneCount,
      lowerLucarnesPerFace: lowerLucarneCount / CARDINALS.length,
      spireLucarneCount,
      spireLucarnesPerFace: spireLucarneCount / CARDINALS.length,
      spireLucarneRows: SPIRE_LUCARNE_ROWS.length,
    };
  }
  bunch(ctx, dormerHoodIron, dormerHoods, 'crown', crownMove, 'recess');
  bunch(ctx, seamIron, tileLines, 'crown', crownMove, 'recess');
  const ayrton = bunch(ctx, castIron, lanternFrame, 'crown', crownMove);
  if (ayrton) ayrton.name = 'elizabeth-tower:c07-ayrton-frame';
  const ayrtonGlazing = bunch(ctx, ayrtonLight, lanternGlow, 'crown', crownMove, 'glazing');
  if (ayrtonGlazing) {
    ayrtonGlazing.name = 'elizabeth-tower:c07-ayrton-glazing';
    ayrtonGlazing.userData = {
      lancetCount: 24,
      lancetsPerFace: 6,
    };
  }
}
