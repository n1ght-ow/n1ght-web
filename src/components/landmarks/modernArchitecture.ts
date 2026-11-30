import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  lathe,
  loftPlans,
  pbrMat,
  rotate,
  roundedRectPlan,
  stone,
  type Plan,
  type Point,
} from './architecturalGeometry';

const EIFFEL_METERS = 1 / 41.25;
const FIRST_EIFFEL_DECK = 57.63 * EIFFEL_METERS;
const SECOND_EIFFEL_DECK = 115.73 * EIFFEL_METERS;
const SERVICE_EIFFEL_DECK = 195.93 * EIFFEL_METERS;
const SUMMIT_EIFFEL_DECK = 276.13 * EIFFEL_METERS;

export function buildEiffelTower(ctx: ArchitectureBuilderContext) {
  const paint = { surface: 'plaster' as const, scale: 48, bumpStrength: .00003, metalness: .09 };
  const iron = pbrMat(ctx, { ...paint, color: 0x765c43, roughness: .52 });
  const latticeIron = pbrMat(ctx, { ...paint, color: 0x876c4d, roughness: .58 });
  const upperIron = pbrMat(ctx, { ...paint, color: 0x9c7f5a, roughness: .54 });
  const darkIron = pbrMat(ctx, { ...paint, color: 0x564739, roughness: .57 });
  const masonry = pbrMat(ctx, { surface: 'masonry', color: 0xb3a899, roughness: .86, scale: 35, bumpStrength: .00018 });
  const windows = ctx.registerNightGlow(stone(ctx, 0x2c3842, 0.10, 0.10, 'architecturalGlass'), 0xffc170, 0.72, 0);
  const deckGlass = pbrMat(ctx, { surface: 'architecturalGlass', color: 0x9ebbc2, roughness: .21,
    transparent: true, opacity: .49, side: THREE.DoubleSide, bumpStrength: .00003 });
  const beacon = ctx.registerNightGlow(stone(ctx, 0xe8e2d2, 0.14, 0.16, 'architecturalGlass'), 0xfff0c4, 1.35, 0.08);

  const base = 2.5 * EIFFEL_METERS;
  const straightEnd = 47 * EIFFEL_METERS;
  const lowerSlope = 1 / Math.tan(THREE.MathUtils.degToRad(65 + 47 / 60 + 49 / 3600));
  const baseCenter = 101.4 / 2 * EIFFEL_METERS;
  const upperJoin = 31.7 / 2 * EIFFEL_METERS;
  const upperLegHalfWidth = 10.41 / 2 * EIFFEL_METERS;
  const corners: Plan[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const towerCorners = [[1, 1, 'north'], [1, -1, 'east'], [-1, -1, 'south'], [-1, 1, 'west']] as const;
  // Eiffel's elevation gives a constant face angle until the lower first-floor
  // belt. Above it a continuous tangent closes the legs into one box frame.
  const legCenter = (y: number): number => {
    if (y <= straightEnd) return baseCenter - (y - base) * lowerSlope;
    const t = (y - straightEnd) / (SECOND_EIFFEL_DECK - straightEnd);
    const atBelt = baseCenter - (straightEnd - base) * lowerSlope;
    const distance = SECOND_EIFFEL_DECK - straightEnd;
    return THREE.MathUtils.lerp(atBelt, upperJoin - upperLegHalfWidth, t)
      + t * (1 - t) * (-lowerSlope * distance + atBelt - (upperJoin - upperLegHalfWidth));
  };
  const legHalfWidth = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - FIRST_EIFFEL_DECK) / (SECOND_EIFFEL_DECK - FIRST_EIFFEL_DECK), 0, 1);
    return THREE.MathUtils.lerp(7.5 * EIFFEL_METERS, upperLegHalfWidth, t);
  };

  const namedBatch = (name: string, material: THREE.Material, geometries: THREE.BufferGeometry[],
    layer: 'foundation' | 'structure' | 'facade' | 'crown', move?: Point) => {
    const part = bunch(ctx, material, geometries, layer, move);
    if (part) part.name = `eiffel:${name}`;
    return part;
  };
  const legLevels = [2.5, 12, 23.5, 35, 47, 51.8, 57.63, 69.8, 81.8, 93.7, 105.4, 110.2, 115.73]
    .map((height) => height * EIFFEL_METERS);

  for (const [sx, sz, name] of towerCorners) {
      const cx = sx * baseCenter;
      const cz = sz * baseCenter;
      const padWidth = (124.9 - 101.4) * EIFFEL_METERS;
      const cap = roundedRectPlan(padWidth - .05, padWidth - .05, .027, 1);
      const anchors = [loftPlans(roundedRectPlan(padWidth, padWidth, .035, 1),
        cap, 0, base * .63).translate(cx, 0, cz),
      footprint(cap, base * .63 - .002, .004).translate(cx, 0, cz)];
      const shoes: THREE.BufferGeometry[] = [];
      for (const [ox, oz] of corners) {
        const x = cx + ox * legHalfWidth(base);
        const z = cz + oz * legHalfWidth(base);
        anchors.push(box(.109, base * .38, .123, x, base * .81, z));
        shoes.push(box(.094, .014, .095, x, base + .006, z), box(.074, .027, .077, x, base + .020, z));
        for (const [ax, az] of corners) {
          shoes.push(cylinder(.006, .006, .01, x + ax * .035, base + .012, z + az * .035, 6));
        }
      }
      namedBatch(`c01-${name}-masonry`, masonry, anchors, 'foundation', [sx * .10, -.18, sz * .10]);
      namedBatch(`c01-${name}-bearing-shoes`, darkIron, shoes, 'foundation', [sx * .14, -.12, sz * .14]);

      const chords: THREE.BufferGeometry[] = [];
      const lattice: THREE.BufferGeometry[] = [];
      const splices: THREE.BufferGeometry[] = [];
      const cornersAt = (y: number): Point[] => {
        const c = legCenter(y);
        const hw = legHalfWidth(y);
        return corners.map(([x, z]) => [sx * c + x * hw, y, sz * c + z * hw]);
      };
      for (let i = 0; i < legLevels.length - 1; i++) {
        const y0 = legLevels[i];
        const y1 = legLevels[i + 1];
        const lower = cornersAt(y0);
        const upper = cornersAt(y1);
        const chordW = 0.043 - i * 0.0015;
        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4;
          chords.push(bar(lower[k], upper[k], chordW));
          chords.push(bar(lower[k], upper[k], chordW * .60, chordW * 1.6));
          lattice.push(bar(lower[k], lower[next], 0.024));
          lattice.push(bar(lower[k], upper[next], 0.017), bar(lower[next], upper[k], 0.016));
          const [x, y, z] = lower[k];
          splices.push(box(chordW * 1.32, .048, chordW * 1.32, x, y + .004, z));
          if (i < 5) {
            for (const dy of [-.013, .012, .032]) {
              splices.push(box(.006, .006, .005, x + sx * chordW * .68, y + dy, z));
            }
          }
        }
      }
      const move: Point = [sx * 0.36, 0.22, sz * 0.36];
      namedBatch(`c02-${name}-chords`, iron, chords, 'structure', move);
      namedBatch(`c02-${name}-lattice`, latticeIron, lattice, 'structure', move);
      namedBatch(`c09-${name}-splices`, darkIron, splices, 'structure', move);

      {
        const tracks: THREE.BufferGeometry[] = [];
        const point = (y: number, offset: number): Point => {
          const c = legCenter(y);
          return [sx * c + offset, y, sz * c - sx * sz * offset];
        };
        const offsets = name === 'south' ? [.074, .109] : [-.045, .045];
        for (let i = 1; i < legLevels.length; i++) {
          const y0 = legLevels[i - 1];
          const y1 = legLevels[i];
          for (const offset of offsets) tracks.push(bar(point(y0, offset), point(y1, offset), .013));
          tracks.push(bar(point(y0, offsets[0] - .014), point(y0, offsets[1] + .014), .01));
        }
        namedBatch(`c10-${name}-lift-tracks`, darkIron, tracks, 'structure', move);
      }
  }

  const stairs: THREE.BufferGeometry[] = [];
  const flights: THREE.BufferGeometry[] = [];
  for (const [low, high, treads, flightsCount] of [[base, FIRST_EIFFEL_DECK, 327, 37],
    [FIRST_EIFFEL_DECK, SECOND_EIFFEL_DECK, 347, 38]]) {
    for (let flight = 0; flight < flightsCount; flight++) {
      const first = Math.floor(flight * treads / flightsCount);
      const last = Math.floor((flight + 1) * treads / flightsCount);
      const startY = THREE.MathUtils.lerp(low, high, first / treads);
      const endY = THREE.MathUtils.lerp(low, high, last / treads);
      const travel = flight % 2 === 0 ? 1 : -1;
      const stairAt = (y: number, t: number, rail: number): Point => {
        const c = -legCenter(y);
        const edge = (t - .5) * travel * .055;
        return [c + edge + rail, y, c - edge + rail];
      };
      for (let i = first; i < last; i++) {
        const y = THREE.MathUtils.lerp(low, high, (i + 1) / treads);
        const [x, , z] = stairAt(y, (i - first + .5) / (last - first), 0);
        stairs.push(new THREE.BoxGeometry(.0075, .003, .028).rotateY(Math.PI / 4).translate(x, y, z));
      }
      for (const rail of [-.012, .012]) {
        const a = stairAt(startY, 0, rail);
        const b = stairAt(endY, 1, rail);
        flights.push(bar(a, b, .0035), bar([a[0], a[1] + .024, a[2]], [b[0], b[1] + .024, b[2]], .0023));
        flights.push(bar(a, [a[0], a[1] + .024, a[2]], .002));
      }
      const [x, , z] = stairAt(endY, 1, 0);
      flights.push(box(.035, .007, .035, x, endY, z));
    }
  }
  namedBatch('c10-south-stair-treads', iron, stairs, 'structure', [-.39, .22, -.39]);
  namedBatch('c10-south-stair-rails-and-landings', darkIron, flights, 'structure', [-.39, .22, -.39]);

  // The four 74 m arcs are ornamental. Their curved chords and webs stay
  // separate from the lower legs and horizontal first-floor belt.
  const archMain: THREE.BufferGeometry[] = [];
  const archWeb: THREE.BufferGeometry[] = [];
  const archTopY = FIRST_EIFFEL_DECK - .12;
  const archSpan = 37 * EIFFEL_METERS;
  const archSpringY = 4.5 * EIFFEL_METERS;
  for (let dir = 0; dir < 4; dir++) {
    const angle = (dir * Math.PI) / 2;
    // Follow the exact outer-plane offset of the pier faces at y ≈ 0.9..1.37.
    const zAtY = (y: number) => legCenter(y) + legHalfWidth(y) * .83;
    const archPt = (t: number, rOff = 0): Point => {
      const theta = Math.PI * (1 - t); // 0 -> left (-x), 1 -> right (+x)
      const x = Math.cos(theta) * (archSpan - rOff);
      const y = archSpringY + Math.sin(theta) * (archSpan - rOff);
      const [rx, rz] = rotate([x, zAtY(y)], angle);
      return [rx, y, rz];
    };
    const steps = 28;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const p0 = archPt(t0, 0);
      const p1 = archPt(t1, 0);
      const q0 = archPt(t0, -.077);
      const q1 = archPt(t1, -.077);
      archMain.push(bar(p0, p1, 0.032, 0.048));
      archMain.push(bar(q0, q1, 0.024, 0.04));
      archWeb.push(bar(p0, q1, 0.013, 0.024));
      // Vertical spandrel struts tying the arch crown & haunches directly up into the 1st-floor girder (no floating gap!).
      if (i >= 2 && i <= steps - 2 && i % 2 === 0) {
        const theta = Math.PI * (1 - t0);
        const x = Math.cos(theta) * (archSpan + 0.075);
        const yBot = archSpringY + Math.sin(theta) * (archSpan + 0.075);
        if (yBot < archTopY - 0.03) {
          const [topX, topZ] = rotate([x, zAtY(archTopY)], angle);
          archWeb.push(bar(q0, [topX, archTopY, topZ], 0.015, 0.026));
          // Diagonal spandrel bracing to neighbor top node.
          if (i < steps - 3) {
            const thetaNext = Math.PI * (1 - (i + 2) / steps);
            const xN = Math.cos(thetaNext) * (archSpan + 0.075);
            const [topXN, topZN] = rotate([xN, zAtY(archTopY)], angle);
            archWeb.push(bar(q0, [topXN, archTopY, topZN], 0.011, 0.018));
          }
        }
      }
    }
    for (const t of [0, 1]) {
      const end = archPt(t, -.077);
      const [x, z] = rotate([(t === 0 ? -1 : 1) * (legCenter(archSpringY) - legHalfWidth(archSpringY)), zAtY(archSpringY)], angle);
      archMain.push(bar(end, [x, archSpringY, z], .042));
    }
  }
  namedBatch('c03-arch-chords', iron, archMain, 'facade', [0, .42, 0]);
  namedBatch('c03-arch-webs-and-spandrels', latticeIron, archWeb, 'facade', [0, .42, 0]);

  // The deck datum is the walking surface. The original lattice belt and
  // modern glazing sit on opposite sides of it.
  {
    const y1 = FIRST_EIFFEL_DECK;
    const size1 = 70.69 * EIFFEL_METERS;
    const aperture = 33.8 * EIFFEL_METERS;
    const ringSlab = (outerW: number, innerW: number, yBot: number, thickness: number) => {
      const ho = outerW / 2;
      const hi = innerW / 2;
      return frameWithHole(
        [
          [-ho, -ho],
          [ho, -ho],
          [ho, ho],
          [-ho, ho],
        ],
        [
          [-hi, -hi],
          [hi, -hi],
          [hi, hi],
          [-hi, hi],
        ],
        thickness,
      )
        .rotateX(-Math.PI / 2)
        .translate(0, yBot, 0);
    };
    const struct1: THREE.BufferGeometry[] = [
      ringSlab(size1, aperture + .15, y1 - .029, .029),
      ringSlab(size1 * .99, size1 * .90, y1 - .070, .029),
      ringSlab(size1 * .92, size1 * .82, y1 - .147, .020),
    ];
    const frieze1: THREE.BufferGeometry[] = [];
    const glass1: THREE.BufferGeometry[] = [];
    const atriumGlass: THREE.BufferGeometry[] = [
      ringSlab(aperture + .15, aperture, y1 - .017, .016),
      ringSlab(aperture + .012, aperture, y1 + .012, .029),
    ];
    const deckFrames: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const bays = 18;
      for (let b = 0; b < bays; b++) {
        const x = ((b + 0.5 - bays / 2) * size1) / bays;
        const step = size1 / bays;
        frieze1.push(box(step * .85, .026, .009, x, y1 - .044, size1 * .496).rotateY(a));
        deckFrames.push(
          bar([x - step / 2, y1 - .136, size1 * .451], [x + step / 2, y1 - .069, size1 * .481], .012).rotateY(a),
          bar([x + step / 2, y1 - .136, size1 * .451], [x - step / 2, y1 - .069, size1 * .481], .012).rotateY(a),
          box(.009, .043, .009, x, y1 + .022, size1 * .49).rotateY(a),
        );
        if (side !== 2 && b >= 3 && b < bays - 3) {
          const height = side === 1 ? .128 : .145;
          const outer = size1 * .447;
          const inner = size1 * .341;
          glass1.push(
            box(step * .96, height, .012, x, y1 + height / 2, outer).rotateY(a),
            box(step * .96, height, .012, x, y1 + height / 2, inner).rotateY(a),
          );
          deckFrames.push(box(.009, height, .019, x + step / 2, y1 + height / 2, outer).rotateY(a),
            box(.009, height, .019, x + step / 2, y1 + height / 2, inner).rotateY(a));
        }
      }
      deckFrames.push(box(size1 * .98, .009, .010, 0, y1 + .045, size1 * .49).rotateY(a));
      if (side !== 2) {
        const height = side === 1 ? .128 : .145;
        struct1.push(box(size1 * .682, .023, size1 * .112, 0, y1 + height + .008, size1 * .394).rotateY(a));
        for (const x of [-size1 / 3, size1 / 3]) {
          glass1.push(box(.012, height, size1 * .106, x, y1 + height / 2, size1 * .394).rotateY(a));
        }
      }
    }
    namedBatch('c04-first-deck', iron, struct1, 'facade', [0, .56, 0]);
    namedBatch('c04-frieze-and-belt', latticeIron, [...frieze1, ...deckFrames], 'facade', [0, .56, 0]);
    namedBatch('c04-pavilion-windows', windows, glass1, 'facade', [0, .56, 0]);
    const glassPart = namedBatch('c04-glass-floor-and-guard', deckGlass, atriumGlass, 'facade', [0, .56, 0]);
    if (glassPart) glassPart.castShadow = false;
  }

  // Both public decks are readable separately at the second floor.
  {
    const y2 = SECOND_EIFFEL_DECK;
    const size2 = 40.96 * EIFFEL_METERS;
    const struct2: THREE.BufferGeometry[] = [
      box(size2, .034, size2, 0, y2 - .017, 0),
      box(size2 * .82, .025, size2 * .82, 0, y2 - .102, 0),
      box(size2 * .93, .041, size2 * .93, 0, y2 + .145, 0),
    ];
    const detail2: THREE.BufferGeometry[] = [];
    const glass2: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const bays = 10;
      for (let b = 0; b < bays; b++) {
        const x = ((b + 0.5 - bays / 2) * size2) / bays;
        glass2.push(box((size2 / bays) * .78, .114, .018, x * .82, y2 + .066, size2 * .369).rotateY(a));
        detail2.push(box(.012, .058, .012, x, y2 + .029, size2 * .496).rotateY(a));
        detail2.push(box(.011, .052, .011, x * .93, y2 + .191, size2 * .461).rotateY(a));
        detail2.push(bar([x, y2 - .105, size2 * .400],
          [x + size2 / (2 * bays), y2 - .033, size2 * .477], .011).rotateY(a));
      }
      detail2.push(box(size2 * .992, .013, .018, 0, y2 + .060, size2 * .496).rotateY(a));
      detail2.push(box(size2 * .922, .012, .018, 0, y2 + .217, size2 * .461).rotateY(a));
    }
    namedBatch('c05-second-deck', iron, struct2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-rails-and-floor-bracing', latticeIron, detail2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-recessed-glazing', windows, glass2, 'facade', [0, 1.05, 0]);
  }

  const upperStations = [115.73, 126.3, 136.8, 147.4, 157.8, 168.1, 178.3, 188.2, 195.93,
    206.5, 217.0, 227.4, 237.5, 247.4, 256.7, 266.7, 272.0, 276.13].map((metres) => metres * EIFFEL_METERS);
  const shaftRadius = (y: number) => {
    const t = (y - SECOND_EIFFEL_DECK) / (SUMMIT_EIFFEL_DECK - SECOND_EIFFEL_DECK);
    return (5 + 10.85 * (1 - t) ** 2.1) * EIFFEL_METERS;
  };
  for (let section = 0; section < 4; section++) {
    const frames: THREE.BufferGeometry[] = [];
    const diagonals: THREE.BufferGeometry[] = [];
    const getFrame = (i: number): Point[] => {
      const y = upperStations[i];
      const r = shaftRadius(y);
      return corners.map(([x, z]): Point => [x * r, y, z * r]);
    };
    for (let i = section * 4; i < Math.min(upperStations.length - 1, (section + 1) * 4 + Number(section === 3)); i++) {
      const a = getFrame(i);
      const b = getFrame(i + 1);
      const chordW = .030 - i * .00058;
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        frames.push(bar(a[k], b[k], chordW));
        diagonals.push(bar(a[k], a[next], 0.018), bar(a[k], b[next], 0.013), bar(a[next], b[k], 0.012));
      }
      for (const z of [-.041, .041]) {
        frames.push(bar([-.028, a[0][1], z], [-.028, b[0][1], z], .008),
          bar([.028, a[0][1], z], [.028, b[0][1], z], .008));
      }
    }
    const lift: Point = [0, 1.25 + section * 0.32, 0];
    namedBatch(`c09-upper-chords-${section + 1}`, section > 1 ? upperIron : latticeIron, frames, 'structure', lift);
    namedBatch(`c09-upper-webs-${section + 1}`, section > 1 ? upperIron : latticeIron, diagonals, 'structure', lift);
  }
  const serviceSize = shaftRadius(SERVICE_EIFFEL_DECK) * 2.18;
  namedBatch('c06-technical-platform', latticeIron, [
    box(serviceSize, .021, serviceSize, 0, SERVICE_EIFFEL_DECK - .011, 0),
    box(serviceSize - .055, .032, serviceSize - .069, 0, SERVICE_EIFFEL_DECK + .014, 0),
  ], 'facade', [0, 1.53, 0]);

  const summitSize = 18.65 * EIFFEL_METERS;
  const s = SUMMIT_EIFFEL_DECK;
  const summitIron: THREE.BufferGeometry[] = [
    box(summitSize, .030, summitSize, 0, s - .015, 0),
    box(summitSize, .021, summitSize, 0, s + .075, 0),
    box(.33, .039, .33, 0, s + .236, 0),
    lathe(
      [
        [0.165, 0],
        [0.162, 0.055],
        [0.142, 0.115],
        [0.102, 0.162],
        [0.052, 0.195],
        [0.038, 0.215],
      ],
      0,
      s + .257,
      0,
      24,
    ),
    cylinder(.095, .095, .022, 0, 300 * EIFFEL_METERS, 0, 16),
    cylinder(.076, .076, .017, 0, 307 * EIFFEL_METERS, 0, 16),
  ];
  for (const [x, z] of corners) {
    summitIron.push(box(.017, .15, .019, x * .134, s + .154, z * .134));
  }
  const summitGlass: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    summitIron.push(box(summitSize, .007, .009, 0, s + .119, summitSize * .491).rotateY(a));
    summitIron.push(box(.32, .010, .013, 0, s + .191, .16).rotateY(a));
    for (let i = -4; i <= 4; i++) {
      const x = i * .038;
      summitGlass.push(box(.034, .061, .009, x, s + .033, .172).rotateY(a));
      summitIron.push(box(.006, .073, .012, x + .018, s + .035, .172).rotateY(a));
      summitIron.push(box(.005, .046, .007, x * 1.31, s + .097, summitSize * .491).rotateY(a));
      if (Math.abs(i) < 4) {
        summitGlass.push(box(.032, .119, .009, x, s + .150, .135).rotateY(a));
        summitIron.push(box(.006, .124, .01, x + .016, s + .15, .136).rotateY(a));
      }
    }
  }
  const antenna: THREE.BufferGeometry[] = [
    cylinder(.036, .023, 14 * EIFFEL_METERS, 0, 295 * EIFFEL_METERS, 0, 12),
    cylinder(.019, .011, 15 * EIFFEL_METERS, 0, 309 * EIFFEL_METERS, 0, 10),
  ];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    antenna.push(
      bar([Math.cos(a) * .075, 294 * EIFFEL_METERS, Math.sin(a) * .075],
        [Math.cos(a) * .032, 309 * EIFFEL_METERS, Math.sin(a) * .032], .012),
      new THREE.BoxGeometry(.011, .159, .018).rotateY(-a).translate(Math.cos(a) * .057, 7.465, Math.sin(a) * .057),
    );
  }
  namedBatch('c07-summit-decks-and-cupola', upperIron, summitIron, 'crown', [0, 2.35, 0]);
  namedBatch('c07-summit-window-panes', windows, summitGlass, 'crown', [0, 2.35, 0]);
  namedBatch('c07-summit-beacon', beacon, [cylinder(.04, .04, .045, 0, s + .455, 0, 16)], 'crown', [0, 2.35, 0]);
  namedBatch('c08-broadcast-mast', darkIron, antenna, 'crown', [0, 2.51, 0]);
  namedBatch('c08-dab-tip-2022', latticeIron, [
    cylinder(.010, .004, 6 * EIFFEL_METERS, 0, 324 * EIFFEL_METERS, 0, 8),
  ], 'crown', [0, 2.7, 0]);
}
