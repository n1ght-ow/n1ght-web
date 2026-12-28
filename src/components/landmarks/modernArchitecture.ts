import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  pbrMat,
  rotate,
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
  const radomeMat = pbrMat(ctx, { ...paint, color: 0xd8d1c1, roughness: .60, metalness: .06 });
  iron.name = 'eiffel-wrought-iron-lower';
  latticeIron.name = 'eiffel-wrought-iron-middle';
  upperIron.name = 'eiffel-wrought-iron-upper';
  darkIron.name = 'eiffel-wrought-iron-dark';
  masonry.name = 'eiffel-masonry';
  radomeMat.name = 'eiffel-antenna-radome-white';
  const windows = ctx.registerNightGlow(stone(ctx, 0x2c3842, 0.10, 0.10, 'architecturalGlass'), 0xffc170, 0.72, 0);
  const deckGlass = pbrMat(ctx, { surface: 'architecturalGlass', color: 0x9ebbc2, roughness: .21,
    transparent: true, opacity: .49, side: THREE.DoubleSide, bumpStrength: .00003 });
  const beacon = ctx.registerNightGlow(stone(ctx, 0xe8e2d2, 0.14, 0.16, 'architecturalGlass'), 0xfff0c4, 1.35, 0.08);

  const base = 2.5 * EIFFEL_METERS;
  const straightEnd = 47 * EIFFEL_METERS;
  const lowerSlope = 1 / Math.tan(THREE.MathUtils.degToRad(65 + 48 / 60 + 49 / 3600));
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
      const masonryBlocks: THREE.BufferGeometry[] = [];
      const anchorBolts: THREE.BufferGeometry[] = [];
      const shoes: THREE.BufferGeometry[] = [];
      for (const [ox, oz] of corners) {
        const x = cx + ox * legHalfWidth(base);
        const z = cz + oz * legHalfWidth(base);
        // One 5.00 m-square masonry pier per main chord (16 total): the top two
        // 0.50 m courses step in to 4.00 m and 3.00 m square (A01 p.87 §2).
        const course = .50 * EIFFEL_METERS;
        masonryBlocks.push(
          box(5.00 * EIFFEL_METERS, base - course * 2, 5.00 * EIFFEL_METERS, x, (base - course * 2) / 2, z),
          box(4.00 * EIFFEL_METERS, course, 4.00 * EIFFEL_METERS, x, base - course * 1.5, z),
          box(3.00 * EIFFEL_METERS, course, 3.00 * EIFFEL_METERS, x, base - course * .5, z),
        );
        // Two 7.80 m long, 0.10 m diameter anchor bolts are embedded at the
        // centre of every pier (A01 p.87 §1).
        for (const bx of [-.25, .25]) {
          anchorBolts.push(cylinder(.05 * EIFFEL_METERS, .05 * EIFFEL_METERS,
            7.80 * EIFFEL_METERS, x + bx * EIFFEL_METERS, 0, z, 6));
        }
        shoes.push(box(.094, .014, .095, x, base + .006, z), box(.074, .027, .077, x, base + .020, z));
        for (const [ax, az] of corners) {
          shoes.push(cylinder(.006, .006, .01, x + ax * .035, base + .012, z + az * .035, 6));
        }
      }
      const masonryPart = namedBatch(`c01-${name}-masonry`, masonry, masonryBlocks, 'foundation', [sx * .10, -.18, sz * .10]);
      if (masonryPart) masonryPart.userData = { masonryBlocks: 4, footprintMetres: 5.0 };
      const anchorPart = namedBatch(`c01-${name}-anchor-bolts`, darkIron, anchorBolts, 'foundation', [sx * .14, -.12, sz * .14]);
      if (anchorPart) anchorPart.userData = { anchorBolts: 8, lengthMetres: 7.8, diameterMetres: .1 };
      const shoePart = namedBatch(`c01-${name}-bearing-shoes`, darkIron, shoes, 'foundation', [sx * .14, -.12, sz * .14]);
      if (shoePart) shoePart.userData = { shoes: 4 };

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
          // 实景里每个主 X 节间又由中横档分成两个半高 X 格（first-level-and-base /
           // second-floor-2010）；旧模型每格只有一根空荡的大 X。中点落回主弦，
           // 以浅色节点板收口，不再向内另行投放虚构的竖杆。
          const midA: Point = [
            (lower[k][0] + upper[k][0]) / 2,
            (lower[k][1] + upper[k][1]) / 2,
            (lower[k][2] + upper[k][2]) / 2,
          ];
          const midB: Point = [
            (lower[next][0] + upper[next][0]) / 2,
            (lower[next][1] + upper[next][1]) / 2,
            (lower[next][2] + upper[next][2]) / 2,
          ];
          lattice.push(
            bar(lower[k], midB, .011), bar(lower[next], midA, .011),
            bar(midA, upper[next], .012), bar(midB, upper[k], .012),
            bar(midA, midB, .013),
            box(chordW * 1.24, .022, chordW * 1.24, midA[0], midA[1], midA[2]),
          );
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
  const stairTreads = namedBatch('c10-south-stair-treads', iron, stairs, 'structure', [-.39, .22, -.39]);
  if (stairTreads) stairTreads.userData = { lowerSteps: 327, upperSteps: 347 };
  namedBatch('c10-south-stair-rails-and-landings', darkIron, flights, 'structure', [-.39, .22, -.39]);

  // Each of the four faces has two 74 m ornamental arcs: one in the outer leg
  // plane and one in the inner leg plane (A01 p.80 §13 "deux sur chaque face").
  const archMain: THREE.BufferGeometry[] = [];
  const archWeb: THREE.BufferGeometry[] = [];
  const archTopY = FIRST_EIFFEL_DECK - .12;
  const archSpan = 37 * EIFFEL_METERS;
  const archSpringY = 4.5 * EIFFEL_METERS;
  const archPlaneZ = (y: number, side = 1) => legCenter(y) + side * legHalfWidth(y) * .83;
  for (let dir = 0; dir < 4; dir++) {
    const angle = (dir * Math.PI) / 2;
    // One arc on the outer face plane, a mirrored arc on the inner face plane.
    for (const side of [1, -1]) {
      const zAtY = (y: number) => archPlaneZ(y, side);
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
        // 装饰带本身是连续扇形花纹格：用径向分隔条夹在双拱弦之间，
        // 不再让连续折线腹杆切穿牛眼花饰（crop-2017-first-deck-arch）。
        if (i % 2 === 0) archWeb.push(bar(p0, q0, 0.010, 0.018));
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
              // 反向次斜杆与前一根构成完整 X，填满实景中第二层密格拱肩。
              const pNext = archPt((i + 2) / steps, 0);
              archWeb.push(bar(pNext, [topX, archTopY, topZ], 0.010, 0.017));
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
  }
  const archChords = namedBatch('c03-arch-chords', iron, archMain, 'facade', [0, .42, 0]);
  if (archChords) archChords.userData = { arches: 8, perFace: 2, planes: ['outer', 'inner'], spanMetres: 74, springMetres: 4.5 };
  namedBatch('c03-arch-webs-and-spandrels', latticeIron, archWeb, 'facade', [0, .42, 0]);

  // 实景（2017 年特罗卡德罗近照）上，拱背与一层檐壁之间还有一排沿弧线排列的
  // 圆形“牛眼”开口；旧模型只有竖向/斜向腹杆，没有这排可辨认的圆孔花饰。
  {
    const archOculi: THREE.BufferGeometry[] = [];
    const oculiPerArch = 14;
    for (let dir = 0; dir < 4; dir++) {
      const angle = (dir * Math.PI) / 2;
      for (let i = 0; i < oculiPerArch; i++) {
        // 圆环落入内外拱弦之间（中径 = archSpan - .077 / 2），每个径向格一枚；
        // 旧位置在外弦之外悬空约 0.56 m。
        const theta = Math.PI * (1 - (2 * i + 1) / (2 * oculiPerArch));
        const radius = archSpan - .0385;
        const x = Math.cos(theta) * radius;
        const y = archSpringY + Math.sin(theta) * radius;
        archOculi.push(new THREE.TorusGeometry(.019, .0038, 6, 14)
          .translate(x, y, archPlaneZ(y, 1)).rotateY(angle));
      }
    }
    const oculi = namedBatch('c03-arch-oculi', darkIron, archOculi, 'facade', [0, .42, 0]);
    if (oculi) oculi.userData = { arches: 4, oculiPerArch };
  }

  // The deck datum is the walking surface. The original lattice belt and
  // modern glazing sit on opposite sides of it.
  {
    const y1 = FIRST_EIFFEL_DECK;
    const size1 = 70.69 * EIFFEL_METERS;
    const aperture = 29.0 * EIFFEL_METERS;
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
    const nameFrieze1: THREE.BufferGeometry[] = [];
    const friezePilasters1: THREE.BufferGeometry[] = [];
    const balusters1: THREE.BufferGeometry[] = [];
    const glass1: THREE.BufferGeometry[] = [];
    const atriumGlass: THREE.BufferGeometry[] = [
      ringSlab(aperture + .15, aperture, y1 - .017, .016),
      // The guard/upstand starts at the atrium kerb instead of hanging 0.5 m above it.
      // Keep the same visible top (y1 + .041) while seating the glass on the deck.
      ringSlab(aperture + .012, aperture, y1 + .0002, .0408),
    ];
    const deckFrames: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const bays = 18;
      for (let b = 0; b < bays; b++) {
        const x = ((b + 0.5 - bays / 2) * size1) / bays;
        const step = size1 / bays;
        // 72 位法国科学家的名板：每面 18 块；上下压条与分隔短柱各自成组，不再混入梁格。
        nameFrieze1.push(box(step * .80, .022, .010, x, y1 - .046, size1 * .496).rotateY(a));
        friezePilasters1.push(
          box(.012, .042, .014, x - step / 2, y1 - .045, size1 * .496).rotateY(a),
          box(.012, .042, .014, x + step / 2, y1 - .045, size1 * .496).rotateY(a),
          box(step * .98, .006, .016, x, y1 - .026, size1 * .496).rotateY(a),
          box(step * .98, .006, .016, x, y1 - .065, size1 * .496).rotateY(a),
        );
        deckFrames.push(
          bar([x - step / 2, y1 - .136, size1 * .451], [x + step / 2, y1 - .069, size1 * .481], .012).rotateY(a),
          bar([x + step / 2, y1 - .136, size1 * .451], [x - step / 2, y1 - .069, size1 * .481], .012).rotateY(a),
          box(.009, .043, .009, x, y1 + .022, size1 * .49).rotateY(a),
        );
        // 一层观景廊四面连续玻璃围护：实景里没有哪一面整段断空。
        if (b >= 3 && b < bays - 3) {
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
        // 每个开间 4 根细竖杆：每面 72 根，替代原先 18 根稀疏立柱的单薄观感。
        for (let k = 0; k < 4; k++) {
          const bx = ((b + (k + .5) / 4) / bays - .5) * size1;
          balusters1.push(box(.0056, .036, .0056, bx, y1 + .0225, size1 * .49).rotateY(a));
        }
      }
      deckFrames.push(box(size1 * .98, .009, .010, 0, y1 + .045, size1 * .49).rotateY(a));
      const height = side === 1 ? .128 : .145;
      struct1.push(box(size1 * .682, .023, size1 * .112, 0, y1 + height + .008, size1 * .394).rotateY(a));
      for (const x of [-size1 / 3, size1 / 3]) {
        glass1.push(box(.012, height, size1 * .106, x, y1 + height / 2, size1 * .394).rotateY(a));
      }
    }
    namedBatch('c04-first-deck', iron, struct1, 'facade', [0, .56, 0]);
    const nameFrieze = namedBatch('c04-name-frieze', latticeIron, nameFrieze1, 'facade', [0, .56, 0]);
    if (nameFrieze) nameFrieze.userData = { names: 72, plaquesPerSide: 18 };
    namedBatch('c04-frieze-pilasters', darkIron, friezePilasters1, 'facade', [0, .56, 0]);
    const balusterPart = namedBatch('c04-balustrade-balusters', latticeIron, balusters1, 'facade', [0, .56, 0]);
    if (balusterPart) balusterPart.userData = { sides: 4, balustersPerSide: 72 };
    namedBatch('c04-frieze-and-belt', latticeIron, deckFrames, 'facade', [0, .56, 0]);
    namedBatch('c04-pavilion-windows', windows, glass1, 'facade', [0, .56, 0]);
    const glassPart = namedBatch('c04-glass-floor-and-guard', deckGlass, atriumGlass, 'facade', [0, .56, 0]);
    if (glassPart) glassPart.castShadow = false;
  }

  // Both public decks are readable separately at the second floor.
  {
    const y2 = SECOND_EIFFEL_DECK;
    const size2 = 37.90 * EIFFEL_METERS;
    const gallery2 = 36.80 * EIFFEL_METERS;
    const galleryRail = gallery2 * .5 - .003;
    const gallerySpan = gallery2 - .12 * EIFFEL_METERS;
    const struct2: THREE.BufferGeometry[] = [
      box(size2, .034, size2, 0, y2 - .017, 0),
      box(size2 * .82, .025, size2 * .82, 0, y2 - .102, 0),
      box(size2 * .93, .041, size2 * .93, 0, y2 + .145, 0),
    ];
    const detail2: THREE.BufferGeometry[] = [];
    const glass2: THREE.BufferGeometry[] = [];
    const frieze2: THREE.BufferGeometry[] = [];
    const consoles2: THREE.BufferGeometry[] = [];
    const cornerFlare2: THREE.BufferGeometry[] = [];
    const balustradeX2: THREE.BufferGeometry[] = [];
    const balustradeUpper2: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const bays = 10;
      for (let b = 0; b < bays; b++) {
        const x = ((b + 0.5 - bays / 2) * size2) / bays;
        const braceX = ((b + 0.5 - bays / 2) * gallery2) / bays;
        glass2.push(box((size2 / bays) * .78, .114, .018, x * .82, y2 + .066, size2 * .369).rotateY(a));
        detail2.push(box(.012, .058, .012, x, y2 + .029, size2 * .5 - .006).rotateY(a));
        detail2.push(box(.011, .052, .011, x * .93, y2 + .191, size2 * .461).rotateY(a));
        detail2.push(bar([braceX, y2 - .105, size2 * .400],
          [braceX + gallery2 / (2 * bays), y2 - .033, size2 * .477], .011).rotateY(a));
      }
      detail2.push(box(size2 * .992, .013, .018, 0, y2 + .060, size2 * .5 - .009).rotateY(a));
      detail2.push(box(size2 * .922, .012, .018, 0, y2 + .217, size2 * .461).rotateY(a));

      // 二层平台下的深檐壁（2017/2025 实景）：外挑约 40.96 m，由上下压条、壁板与
      // 每面 16 个竖向托架组成；旧模型只有一块光板。
      frieze2.push(
        box(size2 * .988, .086, .012, 0, y2 - .069, size2 * .490).rotateY(a),
        box(size2 * .998, .010, .026, 0, y2 - .115, size2 * .5 - .013).rotateY(a),
        box(size2 * .998, .010, .026, 0, y2 - .021, size2 * .5 - .013).rotateY(a),
      );
      for (let c = 0; c < 16; c++) {
        const x = ((c + .5) / 16 - .5) * size2 * .985;
        consoles2.push(box(.018, .086, .020, x, y2 - .069, size2 * .5 - .010).rotateY(a));
      }
      // 栏板下半段的 X 形格纹（2025 年实景近照清晰可见）。
      for (let b = 0; b < bays; b++) {
        const x0 = ((b - bays / 2) * gallerySpan) / bays;
        const x1 = ((b + 1 - bays / 2) * gallerySpan) / bays;
        balustradeX2.push(
          bar([x0, y2 + .008, galleryRail], [x1, y2 + .058, galleryRail], .006).rotateY(a),
          bar([x1, y2 + .008, galleryRail], [x0, y2 + .058, galleryRail], .006).rotateY(a),
        );
        // X 格以上是密竖杆防护网直到顶扶手（second-floor-2010 / 2025-second-003）；
        // 旧模型在 y2+.058 至顶部扶手之间完全空透，只悬着一根光扶手。
        for (let r = 0; r < 6; r++) {
          const px = ((b + (r + .5) / 6 - bays / 2) * gallery2) / bays;
          balustradeUpper2.push(box(.0046, .153, .0046, px, y2 + .1365, galleryRail).rotateY(a));
        }
      }
      for (const y of [y2 + .130, y2 + .175]) {
        balustradeUpper2.push(box(size2 * .93, .005, .007, 0, y, galleryRail).rotateY(a));
      }
    }
    // 四角逐级内收的扇形贴角托架，把外挑檐壁过渡回塔身。
    for (const [sx, sz] of corners) {
      for (let k = 0; k < 5; k++) {
        const reach = .489 - k * .008;
        const yy = y2 - .022 - k * .018;
        cornerFlare2.push(bar(
          [sx * size2 * (reach - .052), yy, sz * size2 * reach],
          [sx * size2 * reach, yy, sz * size2 * (reach - .052)],
          .014, .026,
        ));
      }
    }
    namedBatch('c05-second-deck', iron, struct2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-rails-and-floor-bracing', latticeIron, detail2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-recessed-glazing', windows, glass2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-frieze-band', iron, frieze2, 'facade', [0, 1.05, 0]);
    const consolePart = namedBatch('c05-cornice-consoles', latticeIron, consoles2, 'facade', [0, 1.05, 0]);
    if (consolePart) consolePart.userData = { sides: 4, consolesPerSide: 16 };
    const cornerPart = namedBatch('c05-corner-flares', upperIron, cornerFlare2, 'facade', [0, 1.05, 0]);
    if (cornerPart) cornerPart.userData = { corners: 4, tiers: 5 };
    const balustradeXPart = namedBatch('c05-balustrade-x-lattice', latticeIron, balustradeX2, 'facade', [0, 1.05, 0]);
    if (balustradeXPart) balustradeXPart.userData = { sides: 4, baysPerSide: 10 };
    const balustradeUpperPart = namedBatch('c05-balustrade-upper-balusters', latticeIron, balustradeUpper2, 'facade', [0, 1.05, 0]);
    if (balustradeUpperPart) balustradeUpperPart.userData = { sides: 4, balustersPerSide: 60, midRailsPerSide: 2 };
  }

  // 二层正下方的“合拢带”：实景为上部 6 个粗大 X 面板，下面一条细密菱格带，
  // 再往下才是两侧塔腿之间的空窗。旧模型在 110–116 m 只有四腿各自的格构，
  // 缺少横贯整面的这两条可辨认腰带。
  {
    const beltX: THREE.BufferGeometry[] = [];
    const beltDiamond: THREE.BufferGeometry[] = [];
    const beltEdge = (topMetres: number, bottomMetres: number) => {
      const yTop = topMetres * EIFFEL_METERS;
      const yBot = bottomMetres * EIFFEL_METERS;
      return {
        yTop,
        yBot,
        topHalf: legCenter(yTop) + legHalfWidth(yTop),
        bottomHalf: legCenter(yBot) + legHalfWidth(yBot),
      };
    };
    const coarse = beltEdge(115.73, 110.2);
    const fine = beltEdge(110.2, 105.4);
    const edgePoint = (edge: ReturnType<typeof beltEdge>, f: number, top: boolean): Point => {
      const half = top ? edge.topHalf : edge.bottomHalf;
      return [(f - .5) * 2 * half, top ? edge.yTop : edge.yBot, half];
    };
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const coarseColumns = 6;
      for (let c = 0; c < coarseColumns; c++) {
        const f0 = c / coarseColumns;
        const f1 = (c + 1) / coarseColumns;
        beltX.push(
          bar(edgePoint(coarse, f0, false), edgePoint(coarse, f1, true), .014, .022).rotateY(a),
          bar(edgePoint(coarse, f1, false), edgePoint(coarse, f0, true), .014, .022).rotateY(a),
        );
      }
      beltX.push(
        bar(edgePoint(coarse, 0, true), edgePoint(coarse, 1, true), .020, .028).rotateY(a),
        bar(edgePoint(coarse, 0, false), edgePoint(coarse, 1, false), .020, .028).rotateY(a),
      );
      const fineColumns = 12;
      for (let c = 0; c < fineColumns; c++) {
        const f0 = c / fineColumns;
        const f1 = (c + 1) / fineColumns;
        beltDiamond.push(
          bar(edgePoint(fine, f0, false), edgePoint(fine, f1, true), .010, .016).rotateY(a),
          bar(edgePoint(fine, f1, false), edgePoint(fine, f0, true), .010, .016).rotateY(a),
        );
      }
    }
    const coarsePart = namedBatch('c05-belt-coarse-x', latticeIron, beltX, 'facade', [0, 1.05, 0]);
    if (coarsePart) coarsePart.userData = { panelsPerSide: 6, bandBottomMetres: 110.2, bandTopMetres: 115.73 };
    const diamondPart = namedBatch('c05-belt-diamond-fretwork', latticeIron, beltDiamond, 'facade', [0, 1.05, 0]);
    if (diamondPart) diamondPart.userData = { cellsPerSide: 12, bandBottomMetres: 105.4, bandTopMetres: 110.2 };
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

  const summitSize = 16.50 * EIFFEL_METERS;
  const summitColumnHalf = 5.00 * EIFFEL_METERS; // four columns enclose a 10.00 m square
  const s = SUMMIT_EIFFEL_DECK;
  const summitRailZ = summitSize * .5 - .0045; // keep guard rails inside the 16.50 m deck edge
  const summitIron: THREE.BufferGeometry[] = [
    box(summitSize, .030, summitSize, 0, s - .015, 0),
    box(summitSize, .021, summitSize, 0, s + .075, 0),
    box(.33, .039, .33, 0, s + .236, 0),
  ];
  for (const [x, z] of corners) {
    summitIron.push(box(.017, .15, .019, x * summitColumnHalf, s + .154, z * summitColumnHalf));
  }
  const summitGlass: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    summitIron.push(box(summitSize, .007, .009, 0, s + .119, summitRailZ).rotateY(a));
    summitIron.push(box(.32, .010, .013, 0, s + .191, .16).rotateY(a));
    // The upper rail ring is a closed square; seat it on the top deck through slim
    // stanchions between the two glazed window rows (z = .16 U).
    for (const px of [-.14, 0, .14]) {
      summitIron.push(box(.006, .1005, .006, px, s + .13575, .16).rotateY(a));
    }
    for (let i = -4; i <= 4; i++) {
      const x = i * .038;
      summitGlass.push(box(.034, .061, .009, x, s + .033, .172).rotateY(a));
      summitIron.push(box(.006, .073, .012, x + .018, s + .035, .172).rotateY(a));
      summitIron.push(box(.005, .046, .007, x * 1.28, s + .097, summitRailZ).rotateY(a));
      if (Math.abs(i) < 4) {
        // The upper row starts .0025 U low so its frame seats on the top deck (s+.0855).
        summitGlass.push(box(.032, .119, .009, x, s + .147, .135).rotateY(a));
        summitIron.push(box(.006, .124, .01, x + .016, s + .147, .136).rotateY(a));
      }
    }
  }
  // 2013–2025 实景的塔顶：观景室屋顶之上不是一块球面穹顶，而是一座下宽上窄的
  // 开放方形灯笼格构（两级，四角主肢 + 横档 + X 撑），再接 295–309 m 的细格构
  // 桅杆。旧模型的（185×215）车削灯泡状穹顶与实景轮廓不符，整段替换。
  const lantern: THREE.BufferGeometry[] = [];
  const mastLattice: THREE.BufferGeometry[] = [];
  const lanternTiers = [
    { bottom: 286.7, top: 295.0, bottomHalf: .081, topHalf: .064, panels: 3, target: lantern },
    { bottom: 295.0, top: 309.3, bottomHalf: .052, topHalf: .036, panels: 4, target: mastLattice },
  ];
  for (const tier of lanternTiers) {
    const target = tier.target;
    const yb = tier.bottom * EIFFEL_METERS;
    const yt = tier.top * EIFFEL_METERS;
    for (const [ix, iz] of corners) {
      target.push(bar([ix * tier.bottomHalf, yb, iz * tier.bottomHalf],
        [ix * tier.topHalf, yt, iz * tier.topHalf], .013));
    }
    for (let p = 0; p <= tier.panels; p++) {
      const t0 = p / tier.panels;
      const y0 = THREE.MathUtils.lerp(yb, yt, t0);
      const h0 = THREE.MathUtils.lerp(tier.bottomHalf, tier.topHalf, t0);
      for (let side = 0; side < 4; side++) {
        const a = (side * Math.PI) / 2;
        target.push(box(2 * h0, .010, .010, 0, y0, h0).rotateY(a));
        if (p < tier.panels) {
          const t1 = (p + 1) / tier.panels;
          const y1 = THREE.MathUtils.lerp(yb, yt, t1);
          const h1 = THREE.MathUtils.lerp(tier.bottomHalf, tier.topHalf, t1);
          target.push(
            bar([-h0, y0, h0], [h1, y1, h1], .009).rotateY(a),
            bar([h0, y0, h0], [-h1, y1, h1], .009).rotateY(a),
          );
        }
      }
    }
  }
  const lanternPart = namedBatch('c07-summit-lantern-cage', upperIron, lantern, 'crown', [0, 2.35, 0]);
  if (lanternPart) lanternPart.userData = { cornerPosts: 4, panels: 3, startMetres: 286.7, endMetres: 295 };
  const mastPart = namedBatch('c08-mast-lattice', upperIron, mastLattice, 'crown', [0, 2.35, 0]);
  if (mastPart) mastPart.userData = { cornerPosts: 4, panels: 4, startMetres: 295, endMetres: 309.3 };

  // 309–324 m 的白色分节天线筒（2013/2015 实景：白筒外有均匀深色接缝）。
  const radome: THREE.BufferGeometry[] = [
    cylinder(.019, .011, 15 * EIFFEL_METERS, 0, 309 * EIFFEL_METERS, 0, 10),
  ];
  for (let k = 0; k < 7; k++) {
    radome.push(cylinder(.0215, .0215, .0028, 0, (311.2 + k * 1.8) * EIFFEL_METERS, 0, 10));
  }
  // Anchor the 309 m radome stack to the four top chord ends of the 309.3 m lattice:
  // a thin seat collar intersects both the mast corners and the radome body.
  radome.push(cylinder(.045, .045, .012, 0, 7.490, 0, 16));
  namedBatch('c08-antenna-radome-stack', radomeMat, radome, 'crown', [0, 2.51, 0]);

  const antenna: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    antenna.push(
      new THREE.BoxGeometry(.011, .159, .018).rotateY(-a).translate(Math.cos(a) * .057, 7.465, Math.sin(a) * .057),
      // 324 m 顶端的一圈水平天线臂与短竖杆（2022 年加装 DAB 之前的旧顶端框架）。
      bar([Math.cos(a) * .012, 323.2 * EIFFEL_METERS, Math.sin(a) * .012],
        [Math.cos(a) * .060, 323.2 * EIFFEL_METERS, Math.sin(a) * .060], .007),
      bar([Math.cos(a) * .060, 323.2 * EIFFEL_METERS, Math.sin(a) * .060],
        [Math.cos(a) * .060, 326.0 * EIFFEL_METERS, Math.sin(a) * .060], .0045),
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
