import * as THREE from 'three';
import type { ArchLayer, ArchitectureBuilderContext } from '../engine/context';
import {
  bar, box, bunch, cylinder, footprint, loftPlans, pbrMat, roundedRectPlan, sphere, stone,
  type Plan, type Point,
} from '../engine/architecturalGeometry';

// Design stationing is in feet. The renderer receives one uniform 200 m unit.
export const BRIDGE_FEET_TO_SCENE = .3048 / 200;
export const BRIDGE_TOWER_STATION = 2100;
export const BRIDGE_END_STATION = BRIDGE_TOWER_STATION + 1125;
export const BRIDGE_TRACK = 90;
const TOWER = BRIDGE_TOWER_STATION;
const END = BRIDGE_END_STATION;
const HALF_TRACK = BRIDGE_TRACK / 2;
const DECK_AT_TOWER = 246.25;
const DECK_AT_MIDSPAN = 266.87;
const PIER_TOP = 44;
const CABLE_AT_TOWER = 746;
const CABLE_SAG = 470;
const CABLE_AT_PYLON = 223;
export const BRIDGE_CABLE_RADIUS = 36.375 / 24;
export const BRIDGE_ROPE_RADIUS = 2.6875 / 24;
const SADDLE_LENGTH = 21 + 7 / 12;
const ANCHOR_OFFSET = { south: 583, north: 215 };
const SIDES = [-1, 1] as const;
// District records: bridge elements repeat on a 12 1/2 ft module (railing
// posts, suspenders, belvederes); the roadway light standards sit 150 ft apart.
export const BRIDGE_RAIL_POST_SPACING = 12.5;
export const BRIDGE_MAIN_CABLE_LIGHT_COUNT = 8;

export function bridgeDeckElevation(x: number) {
  const station = Math.abs(x);
  const rise = DECK_AT_MIDSPAN - DECK_AT_TOWER;
  if (station <= TOWER) return DECK_AT_MIDSPAN - rise * (station / TOWER) ** 2;
  const u = (station - TOWER) / (END - TOWER);
  const tangentDrop = 2 * rise / TOWER * (END - TOWER);
  return DECK_AT_TOWER - tangentDrop * u - (DECK_AT_TOWER - 218.24 - tangentDrop) * u ** 2;
}

function cableSpanElevation(station: number) {
  if (station <= TOWER) return CABLE_AT_TOWER - CABLE_SAG * (1 - (station / TOWER) ** 2);
  const u = (station - TOWER) / (END - TOWER);
  return CABLE_AT_TOWER + (CABLE_AT_PYLON - CABLE_AT_TOWER) * u - 170 * u * (1 - u);
}

export function bridgeCableElevation(x: number) {
  const station = Math.abs(x);
  if (station > END) {
    const u = (station - END) / (x < 0 ? ANCHOR_OFFSET.south : ANCHOR_OFFSET.north);
    return THREE.MathUtils.lerp(CABLE_AT_PYLON, x < 0 ? 118 : 138, u);
  }
  const halfSaddle = SADDLE_LENGTH / 2;
  if (Math.abs(station - TOWER) >= halfSaddle) return cableSpanElevation(station);
  const u = (station - TOWER + halfSaddle) / SADDLE_LENGTH;
  return (1 - u) ** 2 * cableSpanElevation(TOWER - halfSaddle)
    + 2 * (1 - u) * u * CABLE_AT_TOWER
    + u ** 2 * cableSpanElevation(TOWER + halfSaddle);
}

const stations = (count: number, first: number, step: number) =>
  Array.from({ length: count }, (_, i) => first + i * step);

// One band per cable per station holds two ropes. The 50 ft interior grid
// and official total leave a 75 ft gap at each modeled end tie-down.
export const BRIDGE_SUSPENDER_STATIONS = [
  stations(21, -END + 75, 50),
  stations(83, -TOWER + 50, 50),
  stations(21, TOWER + 50, 50),
] as const;

type Geometry = THREE.BufferGeometry;

function group(ctx: ArchitectureBuilderContext, name: string) {
  const result = new THREE.Group();
  result.name = name;
  ctx.root.add(result);
  return result;
}

function batch(ctx: ArchitectureBuilderContext, parent: THREE.Group, name: string, material: THREE.Material,
  parts: Geometry[], layer: ArchLayer, explode: Point, castShadow = true) {
  const mesh = bunch(ctx, material, parts.map((part) =>
    part.scale(BRIDGE_FEET_TO_SCENE, BRIDGE_FEET_TO_SCENE, BRIDGE_FEET_TO_SCENE)), layer, explode);
  if (!mesh) return undefined;
  mesh.name = name;
  mesh.castShadow = castShadow;
  parent.add(mesh);
  return mesh;
}

function oval(length: number, width: number): Plan[] {
  return Array.from({ length: 56 }, (_, i) => {
    const angle = i * Math.PI / 28;
    return [Math.cos(angle) * length / 2, Math.sin(angle) * width / 2];
  });
}

function fenderRing(length: number, width: number, thickness: number, foot: number, height: number) {
  const profile = new THREE.Shape(oval(length, width).map(([x, z]) => new THREE.Vector2(x, -z)));
  profile.holes.push(new THREE.Path(oval(length - 2 * thickness, width - 2 * thickness)
    .reverse().map(([x, z]) => new THREE.Vector2(x, -z))));
  return new THREE.ExtrudeGeometry(profile, { depth: height, bevelEnabled: false })
    .rotateX(-Math.PI / 2).translate(-TOWER, foot, 0);
}

function buildFoundations(ctx: ArchitectureBuilderContext, concrete: THREE.Material, trim: THREE.Material,
  section: THREE.Material, pocket: THREE.Material) {
  const found = group(ctx, 'golden-gate-bridge-c02-c03:foundations');
  const crown = roundedRectPlan(65, 134, 3);
  const pier = (x: number, y: number, bottomX: number, bottomZ: number) =>
    [loftPlans(roundedRectPlan(bottomX, bottomZ, 4), crown, y, PIER_TOP).translate(x, 0, 0),
      footprint(crown, PIER_TOP - .2, .2).translate(x, 0, 0)];
  batch(ctx, found, 'south-pier', concrete, pier(-TOWER, -2, 78, 154), 'foundation', [0, -.17, 0]);
  batch(ctx, found, 'south-fender', concrete, [
    fenderRing(155, 300, 11, -2, 15),
    fenderRing(157, 302, 13, 13, 2),
  ], 'foundation', [0, -.24, 0]);
  batch(ctx, found, 'north-pier', concrete, pier(TOWER, -6, 80, 160), 'foundation', [0, -.17, 0]);

  // Both concrete piers show a row of vertical ribs on their long faces in the
  // Battery East reference, plus a thin guard rail around the pier deck.
  for (const side of SIDES) {
    const south = side < 0;
    const name = south ? 'south' : 'north';
    const bottomWidth = south ? 78 : 80;
    const flutes: Geometry[] = [];
    const pockets: Geometry[] = [];
    const halfWidthAt = (y: number) => bottomWidth / 2 + (32.5 - bottomWidth / 2) * (y / PIER_TOP);
    for (const face of SIDES) {
      for (let i = 0; i < 8; i++) {
        const z = (i - 3.5) * 10.4;
        const low = 20;
        const high = 42;
        flutes.push(bar(
          [side * TOWER + face * (halfWidthAt(low) + .45), low, z],
          [side * TOWER + face * (halfWidthAt(high) + .45), high, z],
          1.3, 3.8,
        ));
      }
    }
    batch(ctx, found, `${name}-pier-fluting`, concrete, flutes, 'foundation', [side * .08, -.19, 0]);
    for (const face of SIDES) {
      for (let i = 0; i < 7; i++) {
        const z = (i - 3) * 10.4;
        pockets.push(bar(
          [side * TOWER + face * (halfWidthAt(20) + .05), 20, z],
          [side * TOWER + face * (halfWidthAt(42) + .05), 42, z],
          .15, 6.4,
        ));
      }
    }
    batch(ctx, found, `${name}-pier-flute-pockets`, pocket, pockets, 'foundation', [side * .08, -.19, 0]);
    batch(ctx, found, `${name}-pier-cornice`, concrete, [
      box(68, 1.15, 137, side * TOWER, 42.5, 0),
    ], 'foundation', [side * .08, -.19, 0]);

    const hand: Geometry[] = [];
    const rimX = 31.7;
    const rimZ = 65.7;
    for (const face of SIDES) {
      for (let i = 0; i < 8; i++) {
        hand.push(box(.3, 2.9, .24, side * TOWER + (i - 3.5) * 8, 45.45, face * rimZ));
      }
      hand.push(box(61.5, .24, .26, side * TOWER, 46.9, face * rimZ));
      for (let i = 0; i < 15; i++) {
        hand.push(box(.24, 2.9, .3, side * TOWER + face * rimX, 45.45, (i - 7) * 8));
      }
      hand.push(box(.26, .24, 121.5, side * TOWER + face * rimX, 46.9, 0));
    }
    batch(ctx, found, `${name}-pier-railing`, trim, hand, 'foundation', [side * .08, -.19, 0], false);
  }

  for (const side of SIDES) {
    const south = side < 0;
    const endName = south ? 'south' : 'north';
    const x = side * END;
    const roadway = bridgeDeckElevation(x);
    const pylonFoot = south ? 51 : 104;
    const parts = [box(35, 29, 112, x, roadway - 30, 0), box(37, 6, 100, x, roadway - 13, 0)];
    for (const edge of SIDES) {
      const z = edge * HALF_TRACK;
      parts.push(
        box(50, roadway + 7 - pylonFoot, 25, x, (roadway + 7 + pylonFoot) / 2, z),
        box(40, 13, 19, x, roadway + 11, z),
        box(31, 9, 14, x, roadway + 22, z),
        box(34, 47, 27, x, pylonFoot + 22, z),
      );
    }
    batch(ctx, found, `${endName}-tie-down-pylon`, concrete, parts, 'foundation', [side * .13, -.13, 0]);

    // The coastal structures are separate from the suspended deck. The south
    // housing starts after the omitted Fort Point approach arch.
    const length = south ? 370 : 350;
    const width = south ? 120 : 130;
    const height = south ? 60 : 110;
    const roof = south ? 171 : roadway - 1;
    const nearFace = END + (south ? 320 : 21);
    const center = side * (nearFace + length / 2);
    const bed = roof - height;
    batch(ctx, found, `${endName}-sectioned-footings`, section, [
      box(66, pylonFoot, 118, x, pylonFoot / 2, 0),
      box(length + 16, bed, width + 16, center, bed / 2, 0),
    ], 'foundation', [side * .22, -.23, 0]);
    batch(ctx, found, `${endName}-anchorage-housing`, concrete, [
      box(length, height, width, center, roof - height / 2, 0),
      box(length + 2, 4, width + 3, center, roof - 2, 0),
      box(length - 8, 5, width - 7, center, roof + 2.5, 0),
    ], 'foundation', [side * .22, -.18, 0]);
    batch(ctx, found, `${endName}-cable-entry`, trim, SIDES.map((edge) =>
      box(5, 7, 8, side * (nearFace - 1), bridgeCableElevation(side * nearFace), edge * HALF_TRACK)
    ), 'foundation', [side * .22, -.18, 0]);
  }
}

function buildTowers(ctx: ArchitectureBuilderContext, steel: THREE.Material, seams: THREE.Material,
  beacon: THREE.Material) {
  // Existing tower elevation in the District's 2025 drawings, slide 5.
  // The outer plates at Struts 1–4 carry the stepped portal façades.
  const portals = [[706.1, 727], [606, 627.8], [491.9, 522], [361.9, 391.9]];
  const tiers = [
    [44, 76.1, 54, 33], [76.1, 247, 47, 27], [247, 408, 40, 24],
    [408, 536.4, 31, 20], [536.4, 634, 24, 16], [634, 735, 18, 13],
  ];
  for (const side of SIDES) {
    const x = side * TOWER;
    const tower = group(ctx, side < 0 ? 'golden-gate-bridge-c04-c07:south-tower' : 'golden-gate-bridge-c04-c07:north-tower');
    for (const edge of SIDES) {
      const z = edge * HALF_TRACK;
      const leg: Geometry[] = [];
      const covers: Geometry[] = [];
      for (const [low, high, width, depth] of tiers) {
        leg.push(footprint(roundedRectPlan(width, depth, 1.4, 1), low, high - low).translate(x, 0, z));
        covers.push(box(width + 1.1, .38, depth + 1.1, x, low + .25, z));
        // Irving Morrow's vertical fluting: a wide central raised flute and
        // two narrow flanking flutes leave a shadow groove on each face.
        const mid = (low + high) / 2;
        for (const face of SIDES) {
          for (const [share, shift] of [[.34, 0], [.11, .4], [.11, -.4]] as const) {
            covers.push(box(width * share, high - low, .8, x + width * shift, mid, z + face * depth / 2));
            covers.push(box(.9, high - low, depth * share, x + face * width / 2, mid, z + depth * shift));
          }
        }
      }
      batch(ctx, tower, `leg-${edge}`, steel, leg, 'structure', [0, .23, edge * .07]);
      batch(ctx, tower, `faceted-plates-${edge}`, steel, covers, 'facade', [0, .23, edge * .07]);
      const seat = bridgeCableElevation(x);
      // A01 p.90: the tower is 690 ft 4 in from the pier to the base of the
      // saddle casting. Keep the rounded cable seat (its tangent intersection
      // is 746 ft) and only correct the lowest face of the saddle casting.
      const saddleBase = PIER_TOP + 690 + 4 / 12;
      const saddleTop = seat - 2.4;
      batch(ctx, tower, `cast-steel-saddle-${edge}`, steel, [
        box(18, 2, 13, x, saddleBase + 1, z),
        box(SADDLE_LENGTH, saddleTop - saddleBase, 10, x, (saddleTop + saddleBase) / 2, z),
        ...SIDES.flatMap((wing) => [
          box(SADDLE_LENGTH, 2.4, 3.2, x, seat - 1.2, z + wing * 3.4),
          box(SADDLE_LENGTH + .4, .55, 1.6, x, seat + .25, z + wing * 4.35),
        ]),
      ], 'crown', [0, .41, edge * .075]);
    }
    batch(ctx, tower, 'airway-beacon', beacon, [
      cylinder(.9, .82, 4, x, 744, -HALF_TRACK, 8),
      sphere(.85, x, 748, -HALF_TRACK, 10, 6),
    ], 'crown', [0, .41, -.075]);

    portals.forEach(([bottom, top], i) => {
      const depth = 13 + i * 2.7;
      const width = 78 - i * 2.7;
      const height = top - bottom;
      const y = (top + bottom) / 2;
      const parts = [box(depth, height, width, x, y, 0)];
      for (const edge of SIDES) {
        for (let j = 0; j < 5; j++) {
          parts.push(box(depth - j * .9, 2.8, 20 - j * 3, x, bottom - 1.4 - j * 2.8, edge * width / 2));
        }
      }
      batch(ctx, tower, `portal-strut-${i + 1}`, steel, parts, 'structure', [0, .23 + .05 * (4 - i), 0]);

      // The photo shows one recessed field of nine vertical flutes centred on
      // each portal face, not ribs across the whole width.
      const recess: Geometry[] = [];
      const flutes: Geometry[] = [];
      const fieldWidth = width * .56;
      const fieldHeight = height * .54;
      for (const edge of SIDES) {
        recess.push(box(.34, fieldHeight + 1.3, fieldWidth + 1.8, x + edge * (depth / 2 + .17), y, 0));
        for (let j = 0; j < 9; j++) {
          const z = (j - 4) * fieldWidth / 9.4;
          flutes.push(box(.7, fieldHeight, 1.7, x + edge * (depth / 2 + .45), y, z));
        }
      }
      batch(ctx, tower, `portal-strut-${i + 1}:fluted-recess`, seams, recess, 'facade', [0, .23 + .05 * (4 - i), 0]);
      batch(ctx, tower, `portal-strut-${i + 1}:fluted-panels`, steel, flutes, 'facade', [0, .23 + .05 * (4 - i), 0]);
    });

    const underdeck: Geometry[] = [box(23, 9, 74, x, 156.5, 0),
      box(21, 9, 74, x, 76.1, 0)];
    for (const [bottom, top] of [[76.1, 156.5], [156.5, 231]]) {
      for (const edge of SIDES) {
        underdeck.push(
          bar([x, bottom, edge * 39], [x, top, -edge * 39], 8, 7),
          box(13, 14, 12, x, bottom, edge * 39),
          box(13, 14, 12, x, top, -edge * 39),
        );
      }
    }
    const lacing: Geometry[] = [];
    for (const face of SIDES) {
      lacing.push(box(2.5, 2, 75, x + face * 12, 231.5, 0), box(2.5, 2, 75, x + face * 12, 241.5, 0));
      for (let i = -7; i < 7; i++) {
        const start = i % 2 === 0 ? 231.5 : 241.5;
        const end = i % 2 === 0 ? 241.5 : 231.5;
        lacing.push(bar([x + face * 12, start, i * 5], [x + face * 12, end, (i + 1) * 5], 1.15));
      }
    }
    batch(ctx, tower, 'struts-5-7-and-two-cross-braces', steel, underdeck, 'structure', [0, .23, 0]);
    batch(ctx, tower, 'strut-5-lacing', seams, lacing, 'structure', [0, .23, 0]);

    // Low service cages above both saddles and the pipe guard rail along the
    // roof edges of the top portal (clear in the Battery East reference).
    const crownRails: Geometry[] = [];
    for (const edge of SIDES) {
      const z = edge * HALF_TRACK;
      for (const ex of SIDES) for (const ez of SIDES) {
        crownRails.push(box(.42, 3.6, .42, x + ex * 4.6, 748.4, z + ez * 3.4));
      }
      for (const ez of SIDES) {
        crownRails.push(box(9.6, .3, .3, x, 750.1, z + ez * 3.4));
        crownRails.push(box(9.6, .24, .24, x, 748.7, z + ez * 3.4));
      }
      for (const ex of SIDES) crownRails.push(box(.3, .3, 7.0, x + ex * 4.6, 750.1, z));
    }
    for (const face of SIDES) {
      for (let i = -3; i <= 3; i++) {
        crownRails.push(box(.28, 2.7, .28, x + face * 6.1, 728.35, i * 10.5));
      }
      crownRails.push(box(.3, .3, 70, x + face * 6.1, 729.6, 0));
      crownRails.push(box(.22, .22, 70, x + face * 6.1, 728.7, 0));
    }
    batch(ctx, tower, 'tower-crown-service-rails', steel, crownRails, 'crown', [0, .41, 0], false);

    // The saddle crown rounds below the 746 ft tangent datum; give each of the four
    // posts per saddle a short seat block spanning from the saddle wing top to the
    // existing post underside (746.6 ft).  This leaves the rail geometry untouched.
    const crownRailSeats: Geometry[] = [];
    const saddleSeatY = bridgeCableElevation(x);
    for (const edge of SIDES) {
      const z = edge * HALF_TRACK;
      for (const ex of SIDES) for (const ez of SIDES) {
        const top = 746.7;
        const bottom = saddleSeatY - .25;
        crownRailSeats.push(box(
          .56, top - bottom, .56,
          x + ex * 4.6, (top + bottom) / 2, z + ez * 3.4,
        ));
      }
    }
    batch(ctx, tower, 'tower-crown-rail-seats', steel, crownRailSeats, 'crown', [0, .41, 0], false);

    // The Battery East reference shows a large cylindrical drum on the centre
    // of the top portal plus a thin mast. Its purpose is not documented in the
    // consulted District records, so it is modelled only for its visible form.
    const crownDrum: Geometry[] = [
      new THREE.CylinderGeometry(6.8, 6.8, 13.6, 20).rotateX(Math.PI / 2).translate(x, 733.8, 0),
      new THREE.CylinderGeometry(7.15, 7.15, 1.1, 20).rotateX(Math.PI / 2).translate(x, 733.8, 6.3),
      new THREE.CylinderGeometry(7.15, 7.15, 1.1, 20).rotateX(Math.PI / 2).translate(x, 733.8, -6.3),
      cylinder(.16, .16, 9.5, x - 2.2, 739.6, 0, 6),
    ];
    batch(ctx, tower, 'tower-crown-drum', steel, crownDrum, 'crown', [0, .41, 0], false);
  }
}

function cableTube(z: number) {
  const southEnd = -END - ANCHOR_OFFSET.south;
  const northEnd = END + ANCHOR_OFFSET.north;
  class CableAxis extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }

    getPoint(t: number, target = new THREE.Vector3()) {
      const x = THREE.MathUtils.lerp(southEnd, northEnd, t);
      return target.set(x, bridgeCableElevation(x), z);
    }
  }
  return new THREE.TubeGeometry(new CableAxis(), 720, BRIDGE_CABLE_RADIUS, 10, false);
}

function buildCables(ctx: ArchitectureBuilderContext, wrap: THREE.Material, rods: THREE.Material,
  steel: THREE.Material, marker: THREE.Material) {
  const cables = group(ctx, 'golden-gate-bridge-c08-c09:cables');
  const spanNames = ['south-side', 'main', 'north-side'];
  for (const side of SIDES) {
    const z = side * HALF_TRACK;
    batch(ctx, cables, `main-cable-${side}`, wrap, [cableTube(z)], 'crown', [0, .45, 0], false);
    for (const [span, spanStations] of BRIDGE_SUSPENDER_STATIONS.entries()) {
      const bands: Geometry[] = [];
      const ropes: Geometry[] = [];
      const shoes: Geometry[] = [];
      const bolts: Geometry[] = [];
      const yokes: Geometry[] = [];
      for (const x of spanStations) {
        const y = bridgeCableElevation(x);
        const slope = Math.atan2(bridgeCableElevation(x + 1) - bridgeCableElevation(x - 1), 2);
        const radius = BRIDGE_CABLE_RADIUS + .25;
        bands.push(new THREE.CylinderGeometry(radius, radius, 2, 10)
          .rotateZ(slope - Math.PI / 2).translate(x, y, z));
        for (const edge of SIDES) {
          const ropeZ = z + edge * (BRIDGE_CABLE_RADIUS + BRIDGE_ROPE_RADIUS);
          const deck = bridgeDeckElevation(x) - 3;
          ropes.push(cylinder(BRIDGE_ROPE_RADIUS, BRIDGE_ROPE_RADIUS, y - deck, x, deck, ropeZ, 5));
          shoes.push(
            box(2.1, .73, .73, x, y - 1.06, ropeZ),
            cylinder(.23, .23, 2, x, deck - .6, ropeZ, 6),
          );
        }
        // Two bolt lugs on the crown of every cast band and a shared yoke
        // under it that collects the paired suspender sockets.
        for (const dx of SIDES) {
          bolts.push(box(.9, .85, 1.25, x + dx * .62, y + radius + .2, z));
        }
        yokes.push(box(2.4, .7, 4.25, x, y - 1.5, z));
      }
      const name = `${spanNames[span]}-${side}`;
      batch(ctx, cables, `${name}:bands`, steel, bands, 'crown', [0, .45, 0], false);
      batch(ctx, cables, `${name}:band-bolts`, steel, bolts, 'crown', [0, .45, 0], false);
      batch(ctx, cables, `${name}:band-yokes`, steel, yokes, 'crown', [0, .45, 0], false);
      batch(ctx, cables, `${name}:paired-ropes`, rods, ropes, 'structure', [0, .32, 0], false);
      batch(ctx, cables, `${name}:shoes-and-sockets`, steel, shoes, 'facade', [0, .32, 0], false);
    }
  }

  // Eight red outline lights per main cable (sixteen total), per the
  // District's roadway/ornamental lighting record. They only glow at night.
  const outline: Geometry[] = [];
  for (const side of SIDES) {
    for (let k = 0; k < BRIDGE_MAIN_CABLE_LIGHT_COUNT / 2; k++) {
      for (const sign of SIDES) {
        const x = sign * (k + .5) * TOWER / 4;
        outline.push(sphere(.5, x, bridgeCableElevation(x) + BRIDGE_CABLE_RADIUS + .32, side * HALF_TRACK, 8, 5));
      }
    }
  }
  batch(ctx, cables, 'main-cable-outline-lights', marker, outline, 'crown', [0, .45, 0], false);
}

function buildDeck(ctx: ArchitectureBuilderContext, steel: THREE.Material, road: THREE.Material,
  paving: THREE.Material, marking: THREE.Material, lamp: THREE.Material, lattice: THREE.Material) {
  const deck = group(ctx, 'golden-gate-bridge-c10-c12:deck');
  const bays = [-END, -TOWER, TOWER, END];
  // The footway diverts around each tower shaft instead of intersecting it.
  const sidewalkOffset = (x: number) => 26 * THREE.MathUtils.smoothstep(68 - Math.abs(Math.abs(x) - TOWER), 0, 45);
  for (let span = 0; span < bays.length - 1; span++) {
    const start = bays[span];
    const finish = bays[span + 1];
    const truss: Geometry[] = [];
    const floors: Geometry[] = [];
    const roadway: Geometry[] = [];
    const walks: Geometry[] = [];
    const rails: Geometry[] = [];
    const marks: Geometry[] = [];
    const lateral: Geometry[] = [];
    for (let x = start; x < finish; x += 25) {
      const next = x + 25;
      const a = bridgeDeckElevation(x);
      const b = bridgeDeckElevation(next);
      const middle = (x + next) / 2;
      const grade = Math.atan2(b - a, 25);
      const slab = (width: number, thick: number, z: number, relativeY: number, length = 25.07) =>
        new THREE.BoxGeometry(length, thick, width).rotateZ(grade)
          .translate(middle, (a + b) / 2 + relativeY, z);
      roadway.push(slab(60, 1.1, 0, -.55));
      for (const side of SIDES) {
        const z = side * HALF_TRACK;
        const top = (s: number, y: number): Point => [s, y - 2, z];
        const bottom = (s: number, y: number): Point => [s, y - 27, z];
        truss.push(
          bar(top(x, a), top(next, b), 2.4, 2.3),
          bar(bottom(x, a), bottom(next, b), 2.1, 2.1),
          bar(top(x, a), bottom(x, a), 1.36, 1.55),
          x % 50 === 0 ? bar(top(x, a), bottom(next, b), 1.7, 1.55)
            : bar(bottom(x, a), top(next, b), 1.7, 1.55),
        );
        walks.push(slab(.8, 1.4, side * 30.3, .35));
        walks.push(slab(4.9, .8, side * 32.45, -.34));
        const walkStep = Math.min(Math.abs(Math.abs(x) - TOWER), Math.abs(Math.abs(next) - TOWER)) < 100 ? 5 : 25;
        for (let u = x; u < next; u += walkStep) {
          const v = u + walkStep;
          const offset0 = side * sidewalkOffset(u);
          const offset1 = side * sidewalkOffset(v);
          const centerY = (bridgeDeckElevation(u) + bridgeDeckElevation(v)) / 2;
          const pathPart = (width: number, thick: number, offsetZ: number, y: number) => {
            const geo = new THREE.BoxGeometry(walkStep + .04, thick, width);
            const vertices = geo.getAttribute('position');
            for (let i = 0; i < vertices.count; i++) {
              vertices.setZ(i, vertices.getZ(i) + (vertices.getX(i) < 0 ? offset0 : offset1));
            }
            geo.computeVertexNormals();
            return geo.rotateZ(grade).translate((u + v) / 2, centerY + y, offsetZ * side);
          };
          walks.push(pathPart(10, 1.2, 39.8, .03));
          rails.push(
            pathPart(.26, .24, 44.7, 3.6), pathPart(.16, .18, 44.7, 1.95),
            pathPart(.22, .18, 44.7, .48),
          );
          if (offset0 !== 0 || offset1 !== 0) {
            floors.push(bar([u, bridgeDeckElevation(u) - 1.35, z],
              [u, bridgeDeckElevation(u) - 1.35, side * 44 + offset0], 1.1));
          }
        }
      }
      // Inner handrail on the roadway-side curb (separate from the outer
      // public-safety railing); both post families share the 12 1/2 ft module.
      for (const side of SIDES) {
        // The 2001-03 public safety railing between roadway and sidewalk is
        // 4 ft 6 in high, not the 3 ft 1 in low rail of the fidelity pass.
        rails.push(slab(.26, .2, side * 31.0, 4.4), slab(.14, .16, side * 31.0, 1.86));
      }
      // A01 p.108: floorbeams occur at every panel point, 25 ft apart.
      floors.push(
        box(.48, 8.5, 90, x, a - 5.5, 0),
        box(2.1, .45, 90, x, a - 1.48, 0),
        box(2.1, .45, 90, x, a - 9.52, 0),
      );
      for (const side of SIDES) {
        floors.push(bar([x, a - 26, side * HALF_TRACK], [x, a - 9, side * 29], 1.4));
      }
      for (const z of [-20, -10, 0, 10, 20]) marks.push(slab(.24, .025, z, .024, 9));
    }

    // Lower lateral bracing system added in 1953-54 across the bottom chords
    // of each stiffening truss ("new bracing across the bottom"), a visible
    // X in every 50 ft floor-beam bay and in the short end panels.
    const bracingStops = [start];
    for (let x = start; x < finish; x += 25) {
      if (x % 50 === 0 && x > start + .01 && x < finish - .01) bracingStops.push(x);
    }
    bracingStops.push(finish);
    for (let i = 0; i < bracingStops.length - 1; i++) {
      const x0 = bracingStops[i];
      const x1 = bracingStops[i + 1];
      const y0 = bridgeDeckElevation(x0) - 27;
      const y1 = bridgeDeckElevation(x1) - 27;
      // One bar sits slightly above the other so the two diagonals cross
      // through their own depths instead of z-fighting on a shared plane.
      lateral.push(
        bar([x0, y0 + .6, -HALF_TRACK], [x1, y1 + .6, HALF_TRACK], 1.12, 1.12),
        bar([x0, y0 - .6, HALF_TRACK], [x1, y1 - .6, -HALF_TRACK], 1.12, 1.12),
      );
    }

    // Horizontal cable infill of the public safety railing. A 50 ft straight
    // segment follows the deck elevation to well below one pixel; splitting
    // it at every 25 ft panel only adds triangles without visible benefit.
    const safetyCables: Geometry[] = [];
    for (let x = start; x < finish; x += 50) {
      const next = Math.min(x + 50, finish);
      const a = bridgeDeckElevation(x);
      const b = bridgeDeckElevation(next);
      const grade = Math.atan2(b - a, next - x);
      for (const side of SIDES) {
        for (const height of [0.85, 2.65, 3.55]) {
          safetyCables.push(new THREE.BoxGeometry(next - x + .04, .12, .12)
            .rotateZ(grade).translate((x + next) / 2, (a + b) / 2 + height, side * 31.0));
        }
      }
    }
    batch(ctx, deck, `span-${span}:chords-webs-and-verticals`, steel, truss, 'structure', [0, .09, 0]);
    batch(ctx, deck, `span-${span}:floorbeams-and-knee-braces`, steel, floors, 'structure', [0, .09, 0]);
    batch(ctx, deck, `span-${span}:lower-lateral-bracing`, steel, lateral, 'structure', [0, .09, 0]);
    // A01 p.108 places the lateral bracing in the top-chord plane. One
    // symmetric X per 25 ft panel; the 1.12 ft bars are schematic like the
    // existing lower lateral system, and sit just above/below that plane so
    // the two diagonals do not share a face at the crossing.
    const upperLateral: Geometry[] = [];
    for (let x = start; x < finish; x += 25) {
      const next = x + 25;
      const a = bridgeDeckElevation(x);
      const b = bridgeDeckElevation(next);
      upperLateral.push(
        bar([x, a - 2 + .6, -HALF_TRACK], [next, b - 2 + .6, HALF_TRACK], 1.12, 1.12),
        bar([x, a - 2 - .6, HALF_TRACK], [next, b - 2 - .6, -HALF_TRACK], 1.12, 1.12),
      );
    }
    batch(ctx, deck, `span-${span}:upper-lateral-bracing`, steel, upperLateral, 'structure', [0, .09, 0]);
    batch(ctx, deck, `span-${span}:roadway`, road, roadway, 'facade', [0, .19, 0]);
    batch(ctx, deck, `span-${span}:sidewalks-and-curbs`, paving, walks, 'facade', [0, .19, 0]);
    batch(ctx, deck, `span-${span}:railings`, steel, rails, 'facade', [0, .19, 0], false);
    batch(ctx, deck, `span-${span}:public-safety-cables`, steel, safetyCables, 'facade', [0, .19, 0], false);
    batch(ctx, deck, `span-${span}:lane-markings`, marking, marks, 'facade', [0, .19, 0], false);
  }

  const outerPosts: Geometry[] = [];
  const handPosts: Geometry[] = [];
  const pickets: Geometry[] = [];
  for (const side of SIDES) {
    for (let x = -END; x <= END + .01; x += BRIDGE_RAIL_POST_SPACING) {
      const y = bridgeDeckElevation(x);
      outerPosts.push(box(.3, 3.55, .27, x, y + 1.78, side * (44.7 + sidewalkOffset(x))));
      handPosts.push(box(.24, 4.5, .2, x, y + 2.25, side * 31.0));
    }
    for (let x = -END; x < END - .01; x += BRIDGE_RAIL_POST_SPACING) {
      for (let k = 1; k < 5; k++) {
        const px = x + k * BRIDGE_RAIL_POST_SPACING / 5;
        pickets.push(new THREE.PlaneGeometry(.17, 3.02)
          .translate(px, bridgeDeckElevation(px) + 2.06, side * (44.7 + sidewalkOffset(px))));
      }
    }
  }
  batch(ctx, deck, 'sidewalk-railing-posts', steel, outerPosts, 'facade', [0, .19, 0], false);
  batch(ctx, deck, 'sidewalk-handrail-posts', steel, handPosts, 'facade', [0, .19, 0], false);
  batch(ctx, deck, 'sidewalk-safety-pickets', lattice, pickets, 'facade', [0, .19, 0], false);

  const lights: Geometry[] = [];
  const poles: Geometry[] = [];
  const goosenecks: Geometry[] = [];
  const hoods: Geometry[] = [];
  for (let x = -3150; x <= 3150; x += 150) {
    const y = bridgeDeckElevation(x);
    for (const side of SIDES) {
      const z = side * 44;
      const bend = 2.8;
      poles.push(cylinder(.32, .18, 18, x, y, z, 8));
      goosenecks.push(new THREE.TorusGeometry(bend, .19, 5, 8, Math.PI / 2)
        .rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2)
        .translate(x, y + 18, side * (44 - bend)));
      const headZ = side * (44 - bend - 1.55);
      hoods.push(new THREE.SphereGeometry(1, 10, 6).scale(.46, .26, 1.65).translate(x, y + 20.65, headZ));
      lights.push(new THREE.SphereGeometry(1, 8, 5).scale(.3, .1, 1.12).translate(x, y + 20.42, headZ));
    }
  }
  batch(ctx, deck, 'lighting-poles', steel, poles, 'facade', [0, .19, 0], false);
  batch(ctx, deck, 'lighting-goosenecks', steel, goosenecks, 'facade', [0, .19, 0], false);
  batch(ctx, deck, 'lighting-hoods', steel, hoods, 'facade', [0, .19, 0], false);
  batch(ctx, deck, 'lighting-heads', lamp, lights, 'facade', [0, .19, 0], false);
}

export function buildGoldenGateBridge(ctx: ArchitectureBuilderContext) {
  // Dielectric paint over steel: high spatial frequencies must have very
  // shallow bump at the 200 m scene scale to avoid shimmering in an orbit.
  const coated = { surface: 'plaster' as const, scale: 150, bumpStrength: .000012 };
  // Official International Orange is #C0362C (RGB 192, 54, 44).
  const steel = pbrMat(ctx, { ...coated, color: 0xc0362c, roughness: .53, metalness: .07 });
  const seams = pbrMat(ctx, { ...coated, color: 0xa93326, roughness: .61, metalness: .10 });
  const wrap = pbrMat(ctx, { ...coated, color: 0xc33e2c, roughness: .49, metalness: .11 });
  const ropes = pbrMat(ctx, { ...coated, color: 0xb04735, roughness: .57, metalness: .12 });
  const lattice = pbrMat(ctx, { ...coated, color: 0xc0362c, roughness: .57, metalness: .06 });
  lattice.side = THREE.DoubleSide;
  const concrete = pbrMat(ctx, { ...coated, color: 0xaaa092, roughness: .88, scale: 80, bumpStrength: .0001 });
  const pocket = pbrMat(ctx, { ...coated, color: 0x7b746b, roughness: .95, scale: 80 });
  const section = stone(ctx, 0x50545c, .95, 0, 'plaster');
  const road = pbrMat(ctx, { ...coated, color: 0x494747, roughness: .93, scale: 240, bumpStrength: .00002 });
  const marking = pbrMat(ctx, { ...coated, color: 0xc4bdb0, roughness: .83 });
  const beacon = ctx.registerNightGlow(pbrMat(ctx, { ...coated, color: 0x912a24, roughness: .43 }), 0xff2817, 1.6, .08);
  const lamp = ctx.registerNightGlow(pbrMat(ctx, { ...coated, color: 0xbab2a3, roughness: .44 }), 0xffcf84, 1.3, 0);
  const marker = ctx.registerNightGlow(pbrMat(ctx, { ...coated, color: 0x782b20, roughness: .45 }), 0xff372a, 1.9, .04);

  buildFoundations(ctx, concrete, seams, section, pocket);
  buildTowers(ctx, steel, seams, beacon);
  buildCables(ctx, wrap, ropes, steel, marker);
  buildDeck(ctx, steel, road, concrete, marking, lamp, lattice);
}
