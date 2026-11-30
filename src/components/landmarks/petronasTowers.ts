import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar, box, bunch, cylinder, footprint, lathe, loftPlans, pbrMat, rotate, roundedRectPlan,
  sphere, stone, type Plan, type Point,
} from './architecturalGeometry';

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
  };

  const plan = starPlan();
  const radius = 27.6;
  const center = SPAN / 2 + innerFace(plan.map((p) => rotate(p, MIRROR_ANGLE))) * radius + .21;
  add('c02-plaza-and-podium', granite, [
    footprint(roundedRectPlan(212, 118, 15, 7), 0, .8),
    footprint(roundedRectPlan(165, 69, 12, 7), .8, 13.4).translate(0, 0, -10),
    footprint(roundedRectPlan(117, 61, 12, 7), 14.2, 11.25).translate(0, 0, -9),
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
    for (const jamb of [-6.0, -2.14, 2.14, 6.0]) {
      entryMetal.push(box(.36, 9.2, .45, x + jamb, 5.8, z + .15));
    }
  }
  add('c11-park-entrance-glazing', darkGlass, lobbyGlazing, 'facade', [0, 4, 9], 'glazing');
  add('c11-three-dimensional-entrance', steel, entryMetal, 'facade', [0, 4, 9]);
  add('c11-entrance-stairs', granite, Array.from({ length: 5 }, (_, i) =>
    box(69 - i * 1.4, .17, 1.26, 0, .82 + i * .17, 42.1 - i * .86)), 'foundation', [0, -6, 0]);

  // Typical 4 m spacings below the sky lobby. Six changes are estimated from
  // the level plans and the published elevation, including the conical crown.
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
    const connectors = [
      box(12.0, floorY(45) - .8, 12.5, 0, (floorY(45) + .8) / 2, 29.3),
      cylinder(10.65, 7.4, 5.3, 0, floorY(45), offset, 28),
    ];
    const bustleLift: Point = [side * 12, 6, 20];
    add('c09-' + label + '-bustle-glass', darkGlass, body.map(place), 'structure', bustleLift, 'glazing');
    add('c09-' + label + '-bustle-visor', steel, bands.map(place), 'structure', bustleLift);
    add('c09-' + label + '-base-posts', granite, posts.map(place), 'structure', bustleLift);
    add('c09-' + label + '-bustle-link-and-cap', steel, connectors.map(place), 'structure', bustleLift);

    const crown: Geometry[] = [];
    const crownMetal: Geometry[] = [];
    const roofBase = floorY(85);
    const crownFloors = [roofBase, floorY(86), floorY(87), floorY(88), floorY(89), PINNACLE_BASE];
    for (let k = 0; k < 5; k++) {
      const y = crownFloors[k];
      const h = crownFloors[k + 1] - y;
      const r0 = THREE.MathUtils.lerp(12.5, 4.0, k / 5);
      const r1 = THREE.MathUtils.lerp(12.5, 4.0, (k + 1) / 5);
      crown.push(cylinder(r0, r1, h, tx, y, 0, 32));
      crownMetal.push(cylinder(r0 + .29, r0 + .13, .54, tx, y, 0, 32));
      for (let f = 0; f < 24; f++) {
        const a = f * TAU / 24;
        crownMetal.push(bar([tx + Math.sin(a) * r0, y, Math.cos(a) * r0],
          [tx + Math.sin(a) * r1, y + h, Math.cos(a) * r1], .14));
      }
    }
    const liftTop: Point = [side * 12, 41, 0];
    add('c10-' + label + '-conical-glass', spandrel, crown, 'crown', liftTop, 'glazing');
    add('c10-' + label + '-crown-lattice', steel, crownMetal, 'crown', liftTop);
    const mast = lathe([[3.87, 0], [3.41, 4], [1.32, 15.7], [.71, 24.5], [.55, 55], [.42, 66.0], [.28, 72.6]],
      tx, PINNACLE_BASE, 0, 22);
    const ringBall: Geometry[] = [];
    const pipeRadii = [1.80, 2.06, 2.35, 2.56, 2.74, 2.84, 2.90];
    for (let k = 0; k < 14; k++) {
      const r = pipeRadii[Math.min(k, 13 - k)];
      ringBall.push(new THREE.TorusGeometry(r, .15, 7, 28)
        .rotateX(Math.PI / 2).translate(tx, PINNACLE_BASE + 22.2 + k * .35, 0));
    }
    add('c10-' + label + '-mast-and-spire-ball', highlight, [
      mast, sphere(.95, tx, TOP - .95, 0, 20, 12),
    ], 'crown', liftTop, 'accent');
    add('c10-' + label + '-14-pinnacle-tubes', highlight, ringBall, 'crown', liftTop, 'accent');
  }

  const steelwork: Geometry[] = [];
  const glazing: Geometry[] = [];
  const yDecks = [DECK, DECK + 4.37, BRIDGE_TOP - .15];
  for (const y of yDecks) {
    for (const s of [-1, 1]) steelwork.push(box(SPAN / 2 - .12, .40, WIDTH, s * SPAN / 4, y + .05, 0));
  }
  for (const z of [-WIDTH / 2, WIDTH / 2]) {
    for (const [bottom, top] of [[DECK + .22, DECK + 4.19], [DECK + 4.6, BRIDGE_TOP - .31]]) {
      glazing.push(box(SPAN - .31, top - bottom, .106, 0, (top + bottom) / 2, z * .96));
      for (let j = 0; j < 26; j++) {
        steelwork.push(box(.116, top - bottom, .25, (j - 12.5) * (SPAN - .48) / 25, (top + bottom) / 2, z));
      }
    }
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
      struts.push(bridgeTube(point, tip, .88, .71));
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
  add('c08-bridge-two-decks-and-frame', steel, steelwork, 'facade', bridgeLift);
  add('c08-bridge-glazing', bridgeGlass, glazing, 'facade', bridgeLift, 'glazing');
  add('c08-four-inclined-tubes', highlight, struts, 'structure', bridgeLift);
  add('c08-spherical-and-slip-bearings', junction, bearings, 'facade', bridgeLift);
}
