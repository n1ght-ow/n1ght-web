import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  bar, box, bunch, cylinder, footprint, lathe, loftPlans, pbrMat, rotate, roundedRectPlan,
  sphere, stone, type Plan, type Point,
} from '../engine/architecturalGeometry';

const TOP = 451.9;
const SCALE = 8.22 / TOP;
const SPAN = 58.44;
const DECK = 170;
const WIDTH = 5.29;
const BRIDGE_TOP = DECK + 9.45;
const PINNACLE_BASE = TOP - 73.5;
const MIRROR_ANGLE = 8.5 * Math.PI / 180;
const TAU = 2 * Math.PI;
type Geometry = THREE.BufferGeometry;

// Two squares contribute eight right-angled tips. A semicircle replaces
// part of each inside edge adjacent to the four cardinal points.
function starPlan(): Plan[] {
  const segments: Plan[] = [];
  const at = (a: number, r: number): Plan => [Math.sin(a) * r, Math.cos(a) * r];
  const move = (p: Plan, q: Plan, t: number): Plan =>
    [THREE.MathUtils.lerp(p[0], q[0], t), THREE.MathUtils.lerp(p[1], q[1], t)];
  for (let i = 0; i < 8; i++) {
    const start = at(i * Math.PI / 4, 1);
    const end = at((i + 1) * Math.PI / 4, 1);
    const valley = at((i + .5) * Math.PI / 4, Math.SQRT1_2 / Math.cos(Math.PI / 8));
    const a = i % 2 === 0 ? move(start, valley, .24) : valley;
    const b = i % 2 === 0 ? valley : move(end, valley, .24);
    const midpoint = move(a, b, .5);
    const halfX = (b[0] - a[0]) / 2;
    const halfZ = (b[1] - a[1]) / 2;
    segments.push(start, move(start, a, .5));
    for (let j = 0; j <= 7; j++) {
      const angle = Math.PI * (1 - j / 7);
      segments.push([
        midpoint[0] + Math.cos(angle) * halfX - Math.sin(angle) * halfZ,
        midpoint[1] + Math.cos(angle) * halfZ + Math.sin(angle) * halfX,
      ]);
    }
    segments.push(move(b, end, .5));
  }
  return segments.reverse();
}

function bridgeTube(start: Point, end: Point, radius0: number, radius1: number) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from);
  return new THREE.CylinderGeometry(radius1, radius0, direction.length(), 18)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()))
    .translate(...from.lerp(to, .5).toArray());
}

function innerFace(plan: Plan[]) {
  let inside = 0;
  for (const [i, a] of plan.entries()) {
    const b = plan[(i + 1) % plan.length];
    if (a[1] * b[1] > 0 || a[1] === b[1]) continue;
    const crossing = a[0] + (b[0] - a[0]) * (-a[1] / (b[1] - a[1]));
    inside = Math.max(inside, crossing);
  }
  return inside;
}

export function buildPetronasTowers(ctx: ArchitectureBuilderContext) {
  const steel = pbrMat(ctx, { color: 0xbcc6cb, roughness: .30, metalness: .85, surface: 'brushedMetal' });
  const highlight = pbrMat(ctx, { color: 0xd5e0e5, roughness: .23, metalness: .92, surface: 'brushedMetal' });
  const junction = pbrMat(ctx, { color: 0x526068, roughness: .42, metalness: .75, surface: 'brushedMetal' });
  const granite = stone(ctx, 0xb6b6ad, .67, 0, 'masonry');
  const darkGlass = ctx.registerNightGlow(pbrMat(ctx, {
    color: 0x3b5556, roughness: .13, metalness: .13, surface: 'architecturalGlass',
    clearcoat: .73, clearcoatRoughness: .12,
  }), 0xe9d4a4, .43, .008);
  const spandrel = pbrMat(ctx, { color: 0x596d70, roughness: .24, metalness: .25, surface: 'architecturalGlass' });
  const bridgeGlass = ctx.registerNightGlow(pbrMat(ctx, {
    color: 0x577273, roughness: .15, transparent: true, opacity: .72,
    metalness: .08, surface: 'architecturalGlass',
  }), 0xb0d7df, .33, .005);

  const add = (name: string, mat: THREE.Material, list: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point = [0, 25, 0], role: Parameters<typeof bunch>[5] = 'stone') => {
    const part = bunch(ctx, mat, list.map((g) => g.scale(SCALE, SCALE, SCALE)), layer,
      new THREE.Vector3(...lift).multiplyScalar(SCALE).toArray(), role);
    if (part) part.name = 'petronas-towers:' + name;
    return part;
  };

  const plan = starPlan();
  const scaledPlan = (scale: number): Plan[] => plan.map(([x, z]) => [x * scale, z * scale]);
  const radius = 27.6;
  const center = SPAN / 2 + innerFace(plan.map((p) => rotate(p, MIRROR_ANGLE))) * radius + .21;
  add('c02-plaza-and-podium', granite, [
    footprint(roundedRectPlan(212, 118, 15, 7), 0, .8),
    footprint(roundedRectPlan(165, 69, 12, 7), .8, 13.4).translate(0, 0, -10),
    footprint(roundedRectPlan(117, 61, 12, 7), 14.2, 18.8).translate(0, 0, -9),
    footprint(roundedRectPlan(101, 28, 9, 9), 13.8, 4.2).translate(0, 0, 26.8),
  ], 'foundation', [0, -6, 0]);
  const lobbyGlazing: Geometry[] = [];
  const entryMetal: Geometry[] = [];
  const arc = Array.from({ length: 19 }, (_, i): Plan => {
    const x = -45 + i * 5;
    return [x, 44 - 8.8 * (x / 45) ** 2];
  });
  const canopy: Plan[] = [...arc, ...arc.map(([x, z]): Plan => [x, z - 7.3]).reverse()];
  entryMetal.push(footprint(canopy, 15.60, 3.65),
    footprint(canopy.map(([x, z]): Plan => [x * 1.016, z + .26]), 15.46, .32),
    footprint(canopy.map(([x, z]): Plan => [x * .994, z - .01]), 18.90, .27));
  for (const [i, [x, z]] of arc.entries()) {
    entryMetal.push(box(.14, 3.21, .18, x, 17.45, z + .068));
    if ([2, 6, 12, 16].includes(i)) entryMetal.push(cylinder(.82, .74, 15.18, x, .80, z - 2.8, 16));
  }
  for (const y of [16.61, 17.94]) {
    for (let i = 1; i < arc.length; i++) {
      entryMetal.push(bar([arc[i - 1][0], y, arc[i - 1][1] + .065], [arc[i][0], y, arc[i][1] + .065], .12));
    }
  }
  for (const x of [-28, -13.5, 0, 13.5, 28]) {
    const z = 36.5 - 3.7 * (x / 28) ** 2;
    lobbyGlazing.push(box(12.75, 9.4, .25, x, 5.8, z));
    entryMetal.push(box(13.45, .55, 4.7, x, 10.45, z + .94));
    // Continuous entrance plinth: bottom overlaps the 0.8 m plaza top and the top
    // overlaps the 1.1 m glass sill / meets the 1.2 m jamb feet.
    entryMetal.push(box(13.2, .412, .78, x, .999, z + .08));
    for (const jamb of [-6.0, -2.14, 2.14, 6.0]) {
      entryMetal.push(box(.36, 9.2, .45, x + jamb, 5.8, z + .15));
    }
  }
  const lobby = add('c11-park-entrance-glazing', darkGlass, lobbyGlazing, 'facade', [0, 4, 9], 'glazing');
  if (lobby) lobby.userData = { ...lobby.userData, glazingBays: 5 };
  const entrance = add('c11-three-dimensional-entrance', steel, entryMetal, 'facade', [0, 4, 9]);
  if (entrance) entrance.userData = { ...entrance.userData, canopySpanMeters: 90, columnCount: 4 };
  const stairs = add('c11-entrance-stairs', granite, Array.from({ length: 5 }, (_, i) =>
    box(69 - i * 1.4, .17, 1.26, 0, .82 + i * .17, 42.1 - i * .86)), 'foundation', [0, -6, 0]);
  if (stairs) stairs.userData = { ...stairs.userData, stepCount: 5 };

  // Typical 4 m spacings below the sky lobby. Six changes are estimated from
  // the level plans and the published elevation; the crown keeps the star plan.
  const floorY = (level: number) => {
    if (level === 1) return .80;
    if (level <= 41) return DECK - (41 - level) * 4;
    // The CTBUH reference locates the highest occupied floor at 375 m.
    if (level >= 88) return 375 + (level - 88) * 2.55;
    return DECK + (375 - DECK) * ((level - 41) / 47);
  };
  const setback = [[1, 27.6], [45, 26.25], [61, 23.7], [70, 21.75],
    [76, 19.05], [82, 15.4], [85, 12.5]];
  for (const side of [-1, 1]) {
    const tx = side * center;
    const phi = -side * MIRROR_ANGLE;
    const label = side === -1 ? 'west' : 'east';
    const place = (g: Geometry) => g.rotateY(phi).translate(tx, 0, 0);
    const lift: Point = [side * 16, 10, 0];
    for (const [n, [start, r]] of setback.slice(0, -1).entries()) {
      const end = setback[n + 1][0];
      const face: Geometry[] = [];
      const silver: Geometry[] = [];
      const basePanels: Geometry[] = [];
      const darkPanels: Geometry[] = [];
      const fascia = (scale: number) => plan.map(([x, z]): Plan => [x * scale, z * scale]);
      const ring = (r0: number, r1: number, h0: number, h1: number) => loftPlans(fascia(r0), fascia(r1), h0, h1);
      const atFloor = (floor: number) => r - Math.max(0, n - 1) * .041 * (floor - start);
      for (let floor = start; floor < end; floor++) {
        const y = floorY(floor);
        const next = floorY(floor + 1);
        const span = next - y;
        const levelR = atFloor(floor);
        const nextR = atFloor(floor + 1);
        face.push(ring(levelR - .11, nextR - .11, y, next - .05));
        const skirt = floor <= 7 ? basePanels : darkPanels;
        skirt.push(ring(levelR + .015, levelR - .01, y + .19, y + Math.min(1.05, span * .34)));
        silver.push(ring(levelR + .12, levelR + .55, y + 1.02, y + 1.18),
          ring(levelR + .55, levelR + .59, y + 1.18, y + 1.34),
          ring(levelR + .59, levelR + .22, y + 1.34, y + 1.52));
        for (const [x, z] of plan) {
          const pointR = levelR - .025;
          silver.push(box(.106, span - .12, .145, 0, y + span * .5, 0)
            .rotateY(Math.atan2(x, z)).translate(x * pointR, 0, z * pointR));
        }
      }
      silver.push(footprint(fascia(atFloor(end) + .069), floorY(end) - .085, .085));
      add('c06-' + label + '-vision-' + start, darkGlass, face.map(place), 'facade', lift, 'glazing');
      add('c06-' + label + '-visor-frame-' + start, steel, silver.map(place), 'facade', lift);
      add('c06-' + label + '-stone-spandrel-' + start, granite, basePanels.map(place), 'facade', lift);
      add('c06-' + label + '-glass-spandrel-' + start, spandrel, darkPanels.map(place), 'facade', lift, 'glazing');
    }

    // Bustle sits on the park side of both towers; the feet are mirrored in plan.
    const offset = 39.7;
    const bustleR = 10.6;
    const body: Geometry[] = [];
    const bands: Geometry[] = [];
    const posts: Geometry[] = [];
    for (let floor = 1; floor <= 44; floor++) {
      const y = floorY(floor);
      const h = floorY(floor + 1) - y;
      body.push(cylinder(bustleR, bustleR, h, 0, y, offset, 28));
      bands.push(cylinder(bustleR + .31, bustleR + .24, .47, 0, y + 1.0, offset, 28));
      // The neck to the main tower shares the annex's storey rhythm, so its
      // visor bands are carried across the link at the same heights.
      bands.push(box(12.50, .34, 13.00, 0, y + 1.10, 29.3));
      for (let k = 0; k < 28; k++) {
        const a = k * TAU / 28;
        bands.push(box(.12, h - .15, .16, Math.sin(a) * bustleR, y + h / 2, offset + Math.cos(a) * bustleR));
      }
    }
    for (let k = 0; k < 12; k++) {
      const a = k * TAU / 12;
      posts.push(cylinder(.40, .37, 11.7, Math.sin(a) * (bustleR - .55), .80,
        offset + Math.cos(a) * (bustleR - .55), 12));
    }
    // The 44-storey bustle joins the main tower through a glass-clad neck. A
    // full-height solid steel block there read as a blank white slab from the
    // park side; the real link is glazed like the rest of the annex and only
    // its tapered metal cap is solid.
    body.push(box(12.0, floorY(45) - .8, 12.5, 0, (floorY(45) + .8) / 2, 29.3));
    const connectors = [cylinder(10.65, 7.4, 5.3, 0, floorY(45), offset, 28)];
    const bustleLift: Point = [side * 12, 6, 20];
    const bustle = add('c09-' + label + '-bustle-glass', darkGlass, body.map(place), 'structure', bustleLift, 'glazing');
    if (bustle) bustle.userData = { ...bustle.userData, floors: 44, side: 'park' };
    add('c09-' + label + '-bustle-visor', steel, bands.map(place), 'structure', bustleLift);
    const bustlePosts = add('c09-' + label + '-base-posts', granite, posts.map(place), 'structure', bustleLift);
    if (bustlePosts) bustlePosts.userData = { ...bustlePosts.userData, postCount: 12 };
    add('c09-' + label + '-bustle-link-and-cap', steel, connectors.map(place), 'structure', bustleLift);

    // Above the last shaft setback the reference crown keeps the eight-point
    // star / semicircular lobe plan. It is five battered star drums, each with
    // a projecting stainless cornice and a sloped metal cap that steps in to
    // the next smaller tier -- not five plain circular cones.
    const crown: Geometry[] = [];
    const crownMetal: Geometry[] = [];
    const roofBase = floorY(85);
    const crownFloors = [roofBase, floorY(86), floorY(87), floorY(88), floorY(89), PINNACLE_BASE];
    const crownRadii = [12.5, 10.8, 9.1, 7.4, 5.7, 4.0];
    for (let k = 0; k < 5; k++) {
      const y = crownFloors[k];
      const h = crownFloors[k + 1] - y;
      const r0 = crownRadii[k];
      const r1 = crownRadii[k + 1];
      const drumH = h * .62;
      const drumTop = y + drumH;
      const skinTop = r0 * .945;
      crown.push(loftPlans(scaledPlan(r0), scaledPlan(skinTop), y, drumTop));
      crownMetal.push(
        loftPlans(scaledPlan(skinTop + .05), scaledPlan(skinTop + .44), drumTop, drumTop + h * .07),
        loftPlans(scaledPlan(skinTop + .44), scaledPlan(skinTop + .46), drumTop + h * .07, drumTop + h * .14),
        loftPlans(scaledPlan(skinTop + .46), scaledPlan(skinTop + .22), drumTop + h * .14, drumTop + h * .22),
        footprint(scaledPlan(skinTop + .02), drumTop, .10),
        loftPlans(scaledPlan(skinTop + .22), scaledPlan(r1 + .02), drumTop + h * .22, y + h),
      );
      // The four lower tiers carry a stainless terrace balustrade: posts at
      // the plan vertices and a continuous top rail, as seen in the crown
      // close-ups. The shallow fifth tier has no room for a rail.
      if (k < 4) {
        const railR = skinTop + .455;
        const railBase = drumTop + h * .16;
        const railTop = railBase + Math.min(.62, h * .26);
        crownMetal.push(footprint(scaledPlan(railR), railTop, .055));
        for (const [x, z] of plan) {
          crownMetal.push(box(.06, railTop - railBase, .06, x * railR, (railTop + railBase) / 2, z * railR));
        }
      }
      for (const [x, z] of plan) {
        crownMetal.push(bar([x * r0 * .985, y, z * r0 * .985],
          [x * skinTop * .985, drumTop, z * skinTop * .985], .17, .17));
      }
    }
    const liftTop: Point = [side * 12, 41, 0];
    const crownGlass = add('c10-' + label + '-conical-glass', spandrel, crown.map(place), 'crown', liftTop, 'glazing');
    if (crownGlass) crownGlass.userData = { ...crownGlass.userData, tiers: 5, plan: 'rub-el-hizb-lobes' };
    const crownLattice = add('c10-' + label + '-crown-lattice', steel, crownMetal.map(place), 'crown', liftTop);
    if (crownLattice) crownLattice.userData = { ...crownLattice.userData, tiers: 5, cornices: 5, starRibs: true };
    // Reference close-ups show a slender steel shaft above a short base
    // flange, not a 16 m tall cone. The flange keeps the 3.87 m seat radius
    // that meets the crown cap; above 0.4 m the shaft is about 1.1-1.4 m
    // across all the way up to the 14-ring ball.
    const mast = lathe([
      [3.87, 0], [3.87, .10], [1.08, .34], [.74, 1.6], [.60, 6.0], [.54, 15.7],
      [.50, 24.5], [.42, 55], [.34, 66.0], [.22, 72.6],
    ], tx, PINNACLE_BASE, 0, 22);
    const ringBall: Geometry[] = [];
    const pipeRadii = [1.80, 2.06, 2.35, 2.56, 2.74, 2.84, 2.90];
    for (let k = 0; k < 14; k++) {
      const r = pipeRadii[Math.min(k, 13 - k)];
      ringBall.push(new THREE.TorusGeometry(r, .15, 7, 28)
        .rotateX(Math.PI / 2).translate(tx, PINNACLE_BASE + 22.2 + k * .35, 0));
    }
    const mastAndBall = add('c10-' + label + '-mast-and-spire-ball', highlight, [
      mast, sphere(.95, tx, TOP - .95, 0, 20, 12),
    ], 'crown', liftTop, 'accent');
    if (mastAndBall) mastAndBall.userData = { ...mastAndBall.userData, pinnacleMeters: TOP - PINNACLE_BASE, topBallDiameterMeters: 1.9 };
    const tubes = add('c10-' + label + '-14-pinnacle-tubes', highlight, ringBall, 'crown', liftTop, 'accent');
    if (tubes) tubes.userData = { ...tubes.userData, ringCount: 14, tubeDiameterMeters: .30, maxRingRadiusMeters: 2.90 };
  }

  const steelwork: Geometry[] = [];
  const glazing: Geometry[] = [];
  const yDecks = [DECK, DECK + 4.37, BRIDGE_TOP - .15];
  const JOINT_GAP = .50;
  for (const y of yDecks) {
    for (const s of [-1, 1]) steelwork.push(box(SPAN / 2 - .12, .40, WIDTH, s * SPAN / 4, y + .05, 0));
  }
  for (const z of [-WIDTH / 2, WIDTH / 2]) {
    for (const [bottom, top] of [[DECK + .22, DECK + 4.19], [DECK + 4.6, BRIDGE_TOP - .31]]) {
      // The two halves of the bridge meet at a real centre joint. Split the
      // glazing so that the stainless hinge block is visible, rather than
      // running one continuous glass wall across the pin.
      const half = (SPAN - .31 - JOINT_GAP) / 2;
      for (const s of [-1, 1]) {
        glazing.push(box(half, top - bottom, .106, s * (JOINT_GAP / 2 + half / 2),
          (top + bottom) / 2, z * .96));
      }
      for (let j = 0; j < 26; j++) {
        steelwork.push(box(.116, top - bottom, .25, (j - 12.5) * (SPAN - .48) / 25, (top + bottom) / 2, z));
      }
    }
  }
  // Each glazed link terminates in a deep steel portal at the tower face:
  // head, sill and two jambs frame the opening and give the slip bearing a
  // readable seat. Previously the glass simply ran into the shaft.
  for (const side of [-1, 1]) {
    const faceX = side * (SPAN / 2 - .17);
    // Keep the portal inside the documented 5.29 × 9.45 m bridge envelope and
    // inside the existing mullion/slip-bearing cage, so it frames the glazing
    // without enlarging the measured span, width or height.
    for (const zSide of [-1, 1]) {
      steelwork.push(box(.42, BRIDGE_TOP - DECK + .08, .14, faceX,
        (BRIDGE_TOP + DECK) / 2, zSide * (WIDTH / 2 + .045)));
    }
    steelwork.push(box(.44, .26, WIDTH + .22, faceX, BRIDGE_TOP - .13, 0));
    steelwork.push(box(.44, .24, WIDTH + .22, faceX, DECK + .10, 0));
  }

  const struts: Geometry[] = [];
  const bearings: Geometry[] = [];
  for (const side of [-1, 1]) {
    const footY = floorY(29);
    const footX = side * 29.55;
    const topY = DECK - 1.08;
    const tipX = side * (Math.abs(footX) - (topY - footY) / Math.tan(63 * Math.PI / 180));
    for (const z of [-2.06, 2.06]) {
      const point: Point = [footX, footY, z];
      const tip: Point = [tipX, topY, z * .91];
      struts.push(bridgeTube(point, tip, .5334, .5334)); // 3½ ft = 1.0668 m diameter (A03 print p.98)
      bearings.push(sphere(.97, ...point, 14, 9),
        box(2.25, 2.86, 2.26, footX + side * .82, footY, z));
      steelwork.push(bar([tipX, topY, z * .91], [0, topY + .32, z * .9], .42, .57));
    }
    bearings.push(box(.64, 1.00, WIDTH - .1, side * (SPAN / 2 - .14), DECK - .37, 0),
      box(1.02, .21, WIDTH + .13, side * (SPAN / 2 + .43), DECK + 4.35, 0),
      box(.32, BRIDGE_TOP - DECK - .51, .42, side * (SPAN / 2 - .02), (BRIDGE_TOP + DECK) / 2, WIDTH / 2));
  }
  bearings.push(new THREE.CylinderGeometry(.68, .68, WIDTH - .26, 18)
    .rotateX(Math.PI / 2).translate(0, DECK - .69, 0));
  const bridgeLift: Point = [0, 26, 14];
  const bridgeFrame = add('c08-bridge-two-decks-and-frame', steel, steelwork, 'facade', bridgeLift);
  if (bridgeFrame) bridgeFrame.userData = {
    ...bridgeFrame.userData, spanMeters: SPAN, widthMeters: WIDTH,
    heightMeters: BRIDGE_TOP - DECK, deckCount: 2, floorRange: [41, 42],
  };
  const bridgeGlazing = add('c08-bridge-glazing', bridgeGlass, glazing, 'facade', bridgeLift, 'glazing');
  if (bridgeGlazing) bridgeGlazing.userData = {
    ...bridgeGlazing.userData, storeys: 2, midspanGapMeters: JOINT_GAP,
  };
  const inclinedTubes = add('c08-four-inclined-tubes', highlight, struts, 'structure', bridgeLift);
  if (inclinedTubes) inclinedTubes.userData = {
    ...inclinedTubes.userData, tubeCount: 4, angleDegrees: 63, bearingFloor: 29,
    bearingMeters: floorY(29),
  };
  const bridgeBearings = add('c08-spherical-and-slip-bearings', junction, bearings, 'facade', bridgeLift);
  if (bridgeBearings) bridgeBearings.userData = {
    ...bridgeBearings.userData, sphericalBearings: 4, slipBearings: 2, centrePin: true,
  };
  const hinge: Geometry[] = [
    box(JOINT_GAP, BRIDGE_TOP - DECK, WIDTH + .34, 0, (BRIDGE_TOP + DECK) / 2, 0),
    box(JOINT_GAP + .30, .26, WIDTH + .50, 0, BRIDGE_TOP - .14, 0),
    box(JOINT_GAP + .30, .26, WIDTH + .50, 0, DECK + .14, 0),
  ];
  const bridgeHinge = add('c08-bridge-midspan-hinge-joint', steel, hinge, 'facade', bridgeLift);
  if (bridgeHinge) bridgeHinge.userData = {
    ...bridgeHinge.userData, jointGapMeters: JOINT_GAP, kind: 'midspan-hinge',
  };
}
