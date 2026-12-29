import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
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
} from '../engine/architecturalGeometry';

const EIFFEL_METERS = 1 / 41.25;
const FIRST_EIFFEL_DECK = 57.63 * EIFFEL_METERS;
const SECOND_EIFFEL_DECK = 115.73 * EIFFEL_METERS;
const SERVICE_EIFFEL_DECK = 195.93 * EIFFEL_METERS;
const SUMMIT_EIFFEL_DECK = 276.13 * EIFFEL_METERS;

export function buildEiffelTower(ctx: ArchitectureBuilderContext) {
  const paint = { surface: 'plaster' as const, scale: 48, bumpStrength: .00003, metalness: .09 };
  const iron = pbrMat(ctx, { ...paint, color: 0x584637, roughness: .62 });
  const latticeIron = pbrMat(ctx, { ...paint, color: 0x6c5843, roughness: .65 });
  const upperIron = pbrMat(ctx, { ...paint, color: 0x826a50, roughness: .60 });
  const darkIron = pbrMat(ctx, { ...paint, color: 0x3c3027, roughness: .66 });
  const masonry = pbrMat(ctx, { surface: 'masonry', color: 0x877d70, roughness: .93, scale: 35, bumpStrength: .00018 });
  const radomeMat = pbrMat(ctx, { ...paint, color: 0xd6d1c5, roughness: .62, metalness: .06 });
  iron.name = 'eiffel-wrought-iron-lower';
  latticeIron.name = 'eiffel-wrought-iron-middle';
  upperIron.name = 'eiffel-wrought-iron-upper';
  darkIron.name = 'eiffel-wrought-iron-dark';
  masonry.name = 'eiffel-masonry';
  radomeMat.name = 'eiffel-antenna-radome-white';
  const windowMat = pbrMat(ctx, {
    surface: 'architecturalGlass', color: 0x40545b, roughness: .17, metalness: .30,
    transparent: true, opacity: .64, side: THREE.DoubleSide, bumpStrength: .00003,
  });
  windowMat.depthWrite = false;
  const windows = ctx.registerNightGlow(windowMat, 0xffc170, 0.72, 0);
  const deckGlass = pbrMat(ctx, { surface: 'architecturalGlass', color: 0xc1cfd1, roughness: .17,
    transparent: true, opacity: .30, side: THREE.DoubleSide, bumpStrength: .00003 });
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
        // 每根主弦落在一座独立石墩上（四腿共 16 座）：底 5.00 m、上两层收至
        // 4.00/3.00 m（A01 p.87 §2）。采用八角凿面并轻微扭转，避免现代混凝土方墩观感。
        const course = .50 * EIFFEL_METERS;
        const stonePrism = (widthMetres: number, height: number, yCentre: number, twist: number) => {
          const width = widthMetres * EIFFEL_METERS;
          const radius = width / (2 * Math.cos(Math.PI / 8));
          return new THREE.CylinderGeometry(radius, radius, height, 8)
            .rotateY(twist + Math.PI / 8)
            .translate(x, yCentre, z);
        };
        const pedestalH = .008;
        const pedestalBottom = 2.65 * EIFFEL_METERS;
        const pedestalTop = 1.95 * EIFFEL_METERS;
        masonryBlocks.push(
          stonePrism(5.00, base - course * 2, (base - course * 2) / 2, 0),
          stonePrism(4.00, course, base - course * 1.5, THREE.MathUtils.degToRad(4)),
          stonePrism(3.00, course, base - course * .5, THREE.MathUtils.degToRad(-5)),
          new THREE.CylinderGeometry(
            pedestalTop / (2 * Math.cos(Math.PI / 8)),
            pedestalBottom / (2 * Math.cos(Math.PI / 8)),
            pedestalH,
            8,
          ).rotateY(Math.PI / 8).translate(x, base + pedestalH / 2, z),
        );
        // Two 7.80 m long, 0.10 m diameter anchor bolts are embedded at the
        // centre of every pier (A01 p.87 §1).
        for (const bx of [-.25, .25]) {
          anchorBolts.push(cylinder(.05 * EIFFEL_METERS, .05 * EIFFEL_METERS,
            7.80 * EIFFEL_METERS, x + bx * EIFFEL_METERS, 0, z, 6));
        }
        // A01 p.87 §1：铸铁下鞋约 1.80 m 见方、高 0.915 m，上叠铸钢对鞋；
        // 旧模型鞋被放大到约 3.9 m，失去石墩—鞋—主弦的清晰层级。
        const shoeBase = base + pedestalH;
        shoes.push(
          box(.0436, .016, .0436, x, shoeBase + .008, z),
          box(.036, .013, .036, x, shoeBase + .022, z),
        );
        for (const side of [-1, 1]) {
          shoes.push(
            box(.0055, .026, .032, x + side * .020, shoeBase + .012, z),
            box(.032, .026, .0055, x, shoeBase + .012, z + side * .020),
          );
        }
        for (const [ax, az] of corners) {
          shoes.push(cylinder(.0055, .0055, .007, x + ax * .013, shoeBase + .028, z + az * .013, 8));
        }
      }
      const masonryPart = namedBatch(`c01-${name}-masonry`, masonry, masonryBlocks, 'foundation', [sx * .10, -.18, sz * .10]);
      if (masonryPart) masonryPart.userData = { masonryBlocks: 4, footprintMetres: 5.0, twistsDeg: [0, 4, -5] };
      const anchorPart = namedBatch(`c01-${name}-anchor-bolts`, darkIron, anchorBolts, 'foundation', [sx * .14, -.12, sz * .14]);
      if (anchorPart) anchorPart.userData = { anchorBolts: 8, lengthMetres: 7.8, diameterMetres: .1 };
      const shoePart = namedBatch(`c01-${name}-bearing-shoes`, darkIron, shoes, 'foundation', [sx * .14, -.12, sz * .14]);
      if (shoePart) shoePart.userData = { shoes: 4, footprintMetres: 1.8, shoeHeightMetres: .915 };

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
          splices.push(box(chordW * 1.18, .032, chordW * 1.18, x, y + .002, z));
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
      namedBatch(`c09-${name}-splices`, iron, splices, 'structure', move);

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
  // A01 p.362：1900 年南腿新梯自地面至一层 364 级、一层至二层 381 级，
  // 共 745 级，每转 24 级、下段宽 1.00 m / 上段宽 1.50 m。
  for (const [low, high, treads, flightsCount, width] of [[base, FIRST_EIFFEL_DECK, 364, 16, .026],
    [FIRST_EIFFEL_DECK, SECOND_EIFFEL_DECK, 381, 16, .036]] as const) {
    for (let flight = 0; flight < flightsCount; flight++) {
      const first = Math.floor(flight * treads / flightsCount);
      const last = Math.floor((flight + 1) * treads / flightsCount);
      const startY = THREE.MathUtils.lerp(low, high, first / treads);
      const endY = THREE.MathUtils.lerp(low, high, last / treads);
      const travel = flight % 2 === 0 ? 1 : -1;
      const stairAt = (y: number, t: number, rail: number): Point => {
        const c = -legCenter(y);
        // 南腿梯的钢梯箱贴在南腿朝中庭的内立面上，沿立面宽度往复折返；
        // 这样既不穿入主弦，也能从庭院侧读出梯段、休息平台和护网。
        const faceX = c + legHalfWidth(y) + .045 + width / 2;
        const edge = (t - .5) * travel * .055;
        return [faceX + rail, y, c + edge];
      };
      for (let i = first; i < last; i++) {
        const y = THREE.MathUtils.lerp(low, high, (i + 1) / treads);
        const [x, , z] = stairAt(y, (i - first + .5) / (last - first), 0);
        stairs.push(new THREE.BoxGeometry(width, .0034, .0068).translate(x, y, z));
      }
      const railHalf = width / 2;
      for (const rail of [-railHalf, railHalf]) {
        const a = stairAt(startY, 0, rail);
        const b = stairAt(endY, 1, rail);
        flights.push(bar(a, b, .0042), bar([a[0], a[1] + .024, a[2]], [b[0], b[1] + .024, b[2]], .0028));
        flights.push(bar(a, [a[0], a[1] + .024, a[2]], .0022), bar(b, [b[0], b[1] + .024, b[2]], .0022));
        for (const f of [.35, .65]) {
          const m = stairAt(THREE.MathUtils.lerp(startY, endY, f), f, rail);
          flights.push(bar([m[0], m[1] + .002, m[2]], [m[0], m[1] + .024, m[2]], .0018));
        }
        // 每转梯段的钢丝护网以三道细横杆示意，避免近景只剩光滑斜杆。
        for (const lift of [.008, .015, .021]) {
          flights.push(bar([a[0], a[1] + lift, a[2]], [b[0], b[1] + lift, b[2]], .0012));
        }
      }
      const [x, , z] = stairAt(endY, 1, 0);
      const face = -legCenter(endY) + legHalfWidth(endY);
      const outerEdge = x + width / 2;
      flights.push(
        // 每层折返休息平台向主弦面挑出一段并加两根斜撑，让梯段路径有真实承托。
        box(outerEdge - face + .008, .008, .046, (face + outerEdge) / 2, endY, z),
        bar([face, endY - .014, z - .014], [outerEdge, endY - .003, z - .014], .0035, .0035),
        bar([face, endY - .014, z + .014], [outerEdge, endY - .003, z + .014], .0035, .0035),
      );
    }
  }
  const stairTreads = namedBatch('c10-south-stair-treads', iron, stairs, 'structure', [-.39, .22, -.39]);
  if (stairTreads) stairTreads.userData = {
    lowerSteps: 364, upperSteps: 381, totalSteps: 745,
    flightsPerStage: 16, turnSteps: 24, widthsMetres: [1.0, 1.5], cantileverLandings: true,
  };
  namedBatch('c10-south-stair-rails-and-landings', darkIron, flights, 'structure', [-.39, .22, -.39]);

  // Each of the four faces has two 74 m ornamental arcs: one in the outer leg
  // plane and one in the inner leg plane (A01 p.80 §13 "deux sur chaque face").
  const archMain: THREE.BufferGeometry[] = [];
  const archWeb: THREE.BufferGeometry[] = [];
  const archTopY = FIRST_EIFFEL_DECK - .12;
  const archSpan = 37 * EIFFEL_METERS;
  const archChordGap = .0805; // 600 mm 弦高 + 2.72 m 净距（A01 p.80）
  const archSpringY = 4.5 * EIFFEL_METERS;
  // 实景的双拱位于塔腿同一立面的内外两条主弦平面上；拱脚直接收在主弦节点，
  // 不能退进到腿腹内部形成悬空端头。
  const archPlaneZ = (y: number, side = 1) => legCenter(y) + side * legHalfWidth(y);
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
        const q0 = archPt(t0, archChordGap);
        const q1 = archPt(t1, archChordGap);
        // A01 p.80：双箱形弧弦各高约 600 mm，净距约 2.72 m；旧模型弦厚近 2 m，
        // 会把中间的花饰圆环挤到弦外，读成外挂的链环。
        archMain.push(bar(p0, p1, 0.018, 0.0145));
        archMain.push(bar(q0, q1, 0.014, 0.0145));
        // 装饰带本身是连续扇形花纹格：用径向分隔条夹在双拱弦之间，
        // 不再让连续折线腹杆切穿牛眼花饰（crop-2017-first-deck-arch）。
        if (i % 2 === 0) archWeb.push(bar(p0, q0, 0.010, 0.018));
        if (i % 2 === 0) {
          // 券板并非裸环：每枚圆心加 1.5 圈卷涡、中心腹杆与上下径向连杆，
          // 把圆环真正接到内外弦的每个扇形格。
          const oiTheta = Math.PI * (1 - (i + 1) / 28);
          const ringR = archSpan - archChordGap / 2;
          const localPolar = (r: number, theta: number): Point => {
            const x = Math.cos(theta) * r;
            const y = archSpringY + Math.sin(theta) * r;
            return [x, y, zAtY(y)];
          };
          const rotatePoint = (p: Point): Point => {
            const [rx, rz] = rotate([p[0], p[2]], angle);
            return [rx, p[1], rz];
          };
          const ringCenter = localPolar(ringR, oiTheta);
          archWeb.push(
            bar(rotatePoint(ringCenter), rotatePoint(localPolar(archSpan - .008, oiTheta)), .005, .007),
            bar(rotatePoint(ringCenter), rotatePoint(localPolar(archSpan - archChordGap + .008, oiTheta)), .005, .007),
            bar(rotatePoint(ringCenter), rotatePoint(localPolar(ringR - .0195, oiTheta)), .0045, .0055),
            new THREE.TorusGeometry(.0102, .0026, 5, 12, Math.PI * 1.55)
              .rotateZ(oiTheta * 1.7)
              .translate(ringCenter[0], ringCenter[1], ringCenter[2])
              .rotateY(angle),
          );
          if (side === -1) {
            archWeb.push(new THREE.TorusGeometry(.024, .0045, 6, 14)
              .translate(ringCenter[0], ringCenter[1], ringCenter[2])
              .rotateY(angle));
          }
        }
        // Vertical spandrel struts tying the arch crown & haunches directly up into the 1st-floor girder (no floating gap!).
        if (i >= 2 && i <= steps - 2 && i % 2 === 0) {
          const theta = Math.PI * (1 - t0);
          const x = Math.cos(theta) * archSpan;
          const yBot = archSpringY + Math.sin(theta) * archSpan;
          if (yBot < archTopY - 0.03) {
            const [topX, topZ] = rotate([x, zAtY(archTopY)], angle);
            archWeb.push(bar(p0, [topX, archTopY, topZ], 0.015, 0.026));
            // Diagonal spandrel bracing to neighbor top node.
            if (i < steps - 3) {
              const thetaNext = Math.PI * (1 - (i + 2) / steps);
              const xN = Math.cos(thetaNext) * archSpan;
              const [topXN, topZN] = rotate([xN, zAtY(archTopY)], angle);
              archWeb.push(bar(p0, [topXN, archTopY, topZN], 0.011, 0.018));
              // 反向次斜杆与前一根构成完整 X，填满实景中第二层密格拱肩。
              const pNext = archPt((i + 2) / steps, 0);
              archWeb.push(bar(pNext, [topX, archTopY, topZ], 0.010, 0.017));
            }
          }
        }
      }
      for (const t of [0, 1]) {
        const end = archPt(t, archChordGap);
        const [x, z] = rotate([(t === 0 ? -1 : 1) * (legCenter(archSpringY) - legHalfWidth(archSpringY)), zAtY(archSpringY)], angle);
        archMain.push(bar(end, [x, archSpringY, z], .024, .022));
      }
    }
  }
  const archChords = namedBatch('c03-arch-chords', iron, archMain, 'facade', [0, .42, 0]);
  if (archChords) archChords.userData = {
    arches: 8, perFace: 2, planes: ['outer', 'inner'], spanMetres: 74, springMetres: 4.5,
    chordHeightMetres: .6, clearSpacingMetres: 2.72, chordCentreGapMetres: archChordGap * 41.25,
  };
  const archWebPart = namedBatch('c03-arch-webs-and-spandrels', latticeIron, archWeb, 'facade', [0, .42, 0]);
  if (archWebPart) archWebPart.userData = { innerArchesRings: 56, scrollCurls: 112 };

  // 实景（2017 年特罗卡德罗近照）上，拱背与一层檐壁之间还有一排沿弧线排列的
  // 圆形“牛眼”开口；旧模型只有竖向/斜向腹杆，没有这排可辨认的圆孔花饰。
  {
    const archOculi: THREE.BufferGeometry[] = [];
    const oculiPerArch = 14;
    for (let dir = 0; dir < 4; dir++) {
      const angle = (dir * Math.PI) / 2;
      for (let i = 0; i < oculiPerArch; i++) {
        // 圆环落入内外拱弦之间（中径 = archSpan - archChordGap / 2），每个径向格一枚；
        // 旧位置在外弦之外悬空约 0.56 m。
        const theta = Math.PI * (1 - (2 * i + 1) / (2 * oculiPerArch));
        const radius = archSpan - archChordGap / 2;
        const x = Math.cos(theta) * radius;
        const y = archSpringY + Math.sin(theta) * radius;
        archOculi.push(new THREE.TorusGeometry(.024, .0045, 6, 14)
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
      // A01 p.212：一层 29.00 m 中央开口四角削角（不是直角方洞）；削角同时
      // 带入玻璃地板环与中庭护栏，保证对角线处的内缘可读。
      const cut = innerW * .085;
      return frameWithHole(
        [
          [-ho, -ho],
          [ho, -ho],
          [ho, ho],
          [-ho, ho],
        ],
        [
          [-hi + cut, -hi],
          [hi - cut, -hi],
          [hi, -hi + cut],
          [hi, hi - cut],
          [hi - cut, hi],
          [-hi + cut, hi],
          [-hi, hi - cut],
          [-hi, -hi + cut],
        ],
        thickness,
      )
        .rotateX(-Math.PI / 2)
        .translate(0, yBot, 0);
    };
    const glassBand = .045; // 内外径差 1.85 m，沿口透明玻璃带宽约 0.93 m。
    const apertureDeck = aperture + glassBand;
    const struct1: THREE.BufferGeometry[] = [
      ringSlab(size1, apertureDeck, y1 - .029, .029),
      ringSlab(size1 * .99, size1 * .90, y1 - .070, .029),
      ringSlab(size1 * .92, size1 * .82, y1 - .147, .020),
    ];
    const nameFrieze1: THREE.BufferGeometry[] = [];
    const nameLettering: THREE.BufferGeometry[] = [];
    const friezePilasters1: THREE.BufferGeometry[] = [];
    const balusters1: THREE.BufferGeometry[] = [];
    const glass1: THREE.BufferGeometry[] = [];
    const atriumGlass: THREE.BufferGeometry[] = [
      ringSlab(apertureDeck, aperture, y1 - .017, .016),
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
        for (let g = 0; g < 6; g++) {
          const gx = x + ((g + .5) / 6 - .5) * step * .62;
          const glyphH = g % 3 === 0 ? .012 : .008;
          nameLettering.push(
            box(.0024, glyphH, .0022, gx, y1 - .047, size1 * .5015 + (g % 2) * .0012).rotateY(a),
          );
        }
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
          deckFrames.push(
            box(.0055, height, .016, x, y1 + height / 2, outer).rotateY(a),
            box(.0055, height, .016, x, y1 + height / 2, inner).rotateY(a),
            box(step * .955, .005, .016, x, y1 + height * .52, outer).rotateY(a),
            box(step * .955, .005, .016, x, y1 + height * .52, inner).rotateY(a),
          );
        }
        // 每个开间 4 根细竖杆：每面 72 根，替代原先 18 根稀疏立柱的单薄观感。
        for (let k = 0; k < 4; k++) {
          const bx = ((b + (k + .5) / 4) / bays - .5) * size1;
          balusters1.push(box(.0056, .036, .0056, bx, y1 + .0225, size1 * .49).rotateY(a));
        }
      }
      for (let g = 0; g < 12; g++) {
        const gx = ((g + .5) / 12 - .5) * size1 * .86;
        deckFrames.push(
          bar([gx, y1 - .010, aperture / 2], [gx, y1 - .010, apertureDeck / 2], .0035, .0035).rotateY(a),
        );
      }
      deckFrames.push(box(size1 * .98, .009, .010, 0, y1 + .045, size1 * .49).rotateY(a));
      const height = side === 1 ? .128 : .145;
      struct1.push(box(size1 * .682, .023, size1 * .112, 0, y1 + height + .008, size1 * .394).rotateY(a));
      for (const x of [-size1 / 3, size1 / 3]) {
        glass1.push(box(.012, height, size1 * .106, x, y1 + height / 2, size1 * .394).rotateY(a));
      }
    }
    namedBatch('c04-first-deck', iron, struct1, 'facade', [0, .56, 0]);
    const nameFrieze = namedBatch('c04-name-frieze', iron, nameFrieze1, 'facade', [0, .56, 0]);
    if (nameFrieze) nameFrieze.userData = { names: 72, plaquesPerSide: 18 };
    const letteringPart = namedBatch('c04-name-lettering', darkIron, nameLettering, 'facade', [0, .56, 0]);
    if (letteringPart) letteringPart.userData = { plaques: 72, strokesPerPlaque: 6 };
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
    const underDeckBrackets: THREE.BufferGeometry[] = [];
    const cornerFlare2: THREE.BufferGeometry[] = [];
    const balustradeX2: THREE.BufferGeometry[] = [];
    const balustradeUpper2: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const bays = 10;
      for (let b = 0; b < bays; b++) {
        const x = ((b + 0.5 - bays / 2) * size2) / bays;
        glass2.push(box((size2 / bays) * .92, .114, .018, x * .82, y2 + .066, size2 * .369).rotateY(a));
        detail2.push(box(.012, .046, .012, x, y2 + .023, size2 * .5 - .006).rotateY(a));
        detail2.push(box(.011, .044, .010, x * .93, y2 + .025, size2 * .461).rotateY(a));
      }
      detail2.push(box(size2 * .992, .009, .016, 0, y2 + .024, size2 * .5 - .008).rotateY(a));
      detail2.push(box(size2 * .922, .004, .014, 0, y2 + .045, size2 * .461).rotateY(a));

      // 二层平台下的深檐壁（2017/2025 实景）：外挑约 40.96 m，由上下压条、壁板与
      // 每面 16 个竖向托架组成；旧模型只有一块光板。
      frieze2.push(
        box(size2 * .988, .086, .012, 0, y2 - .069, size2 * .490).rotateY(a),
        box(size2 * .998, .010, .026, 0, y2 - .115, size2 * .5 - .013).rotateY(a),
        box(size2 * .998, .010, .026, 0, y2 - .021, size2 * .5 - .013).rotateY(a),
      );
      for (let c = 0; c < 16; c++) {
        const x = ((c + .5) / 16 - .5) * size2 * .985;
        consoles2.push(
          box(.024, .086, .022, x, y2 - .069, size2 * .5 - .011).rotateY(a),
        );
        // 四段折线近似弧形悬挑托架：自檐壁外下缘向塔腿弧形收进，完整露出在檐下。
        const corbelPts: Point[] = [
          [x, y2 - .108, size2 * .497],
          [x, y2 - .142, size2 * .490],
          [x, y2 - .170, size2 * .462],
          [x, y2 - .190, size2 * .420],
        ];
        for (let j = 0; j < corbelPts.length - 1; j++) {
          underDeckBrackets.push(bar(corbelPts[j], corbelPts[j + 1], .022, .028).rotateY(a));
        }
      }
      for (let b = 0; b <= bays; b++) {
        const mx = ((b - bays / 2) * size2 / bays) * .82;
        detail2.push(box(.006, .118, .010, mx, y2 + .066, size2 * .369).rotateY(a));
      }
      detail2.push(
        box(size2 * .82 * .94, .006, .010, 0, y2 + .014, size2 * .369).rotateY(a),
        box(size2 * .82 * .94, .006, .010, 0, y2 + .118, size2 * .369).rotateY(a),
      );
      // 栏板下半段的 X 形格纹（2025 年实景近照清晰可见）。
      for (let b = 0; b < bays; b++) {
        const x0 = ((b - bays / 2) * gallerySpan) / bays;
        const x1 = ((b + 1 - bays / 2) * gallerySpan) / bays;
        balustradeX2.push(
          bar([x0, y2 + .004, galleryRail], [x1, y2 + .024, galleryRail], .005).rotateY(a),
          bar([x1, y2 + .004, galleryRail], [x0, y2 + .024, galleryRail], .005).rotateY(a),
        );
        // X 格以上是密竖杆防护网直到顶扶手（second-floor-2010 / 2025-second-003）；
        // 旧模型在 y2+.058 至顶部扶手之间完全空透，只悬着一根光扶手。
        for (let r = 0; r < 12; r++) {
          const px = ((b + (r + .5) / 12 - bays / 2) * gallery2) / bays;
          balustradeUpper2.push(box(.0022, .023, .0022, px, y2 + .035, galleryRail).rotateY(a));
        }
      }
      for (let b = 0; b <= bays; b++) {
        const px = ((b - bays / 2) * (gallery2 - .006)) / bays;
        balustradeUpper2.push(box(.006, .045, .006, px, y2 + .0235, galleryRail).rotateY(a));
      }
      for (const dy of [.027, .032, .037, .042]) {
        balustradeUpper2.push(box(gallery2 - .0031, .0028, .0046, 0, y2 + dy, galleryRail).rotateY(a));
      }
    }
    // 四角逐级内收的扇形贴角托架，把外挑檐壁过渡回塔身。
    for (const [sx, sz] of corners) {
      for (let k = 0; k < 7; k++) {
        const reach = .492 - k * .0065;
        const yy = y2 - .114 - k * .010;
        const span = .072 - k * .004;
        cornerFlare2.push(bar(
          [sx * size2 * (reach - span), yy, sz * size2 * reach],
          [sx * size2 * reach, yy, sz * size2 * (reach - span)],
          .022, .034,
        ));
      }
    }
    namedBatch('c05-second-deck', iron, struct2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-rails-and-floor-bracing', latticeIron, detail2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-recessed-glazing', windows, glass2, 'facade', [0, 1.05, 0]);
    namedBatch('c05-frieze-band', iron, frieze2, 'facade', [0, 1.05, 0]);
    const consolePart = namedBatch('c05-cornice-consoles', latticeIron, consoles2, 'facade', [0, 1.05, 0]);
    if (consolePart) consolePart.userData = { sides: 4, consolesPerSide: 16 };
    const bracketPart = namedBatch('c05-underdeck-brackets', upperIron, underDeckBrackets, 'facade', [0, 1.05, 0]);
    if (bracketPart) bracketPart.userData = { sides: 4, bracketsPerSide: 16 };
    const cornerPart = namedBatch('c05-corner-flares', upperIron, cornerFlare2, 'facade', [0, 1.05, 0]);
    if (cornerPart) cornerPart.userData = { corners: 4, tiers: 7 };
    const balustradeXPart = namedBatch('c05-balustrade-x-lattice', latticeIron, balustradeX2, 'facade', [0, 1.05, 0]);
    if (balustradeXPart) balustradeXPart.userData = { sides: 4, baysPerSide: 10 };
    const balustradeUpperPart = namedBatch('c05-balustrade-upper-balusters', latticeIron, balustradeUpper2, 'facade', [0, 1.05, 0]);
    if (balustradeUpperPart) balustradeUpperPart.userData = {
      sides: 4, balustersPerSide: 120, midRailsPerSide: 4, bayPostsPerSide: 11,
    };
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
        // 二层以上每面并非一整根巨 X：实拍由中部一根通高竖柱分成左右两个开间，
        // 每开间各有独立的半高 X 撑（2025-second-003 top / second-floor-2010）。
        const midA: Point = [
          (a[k][0] + a[next][0]) / 2, a[k][1], (a[k][2] + a[next][2]) / 2,
        ];
        const midB: Point = [
          (b[k][0] + b[next][0]) / 2, b[k][1], (b[k][2] + b[next][2]) / 2,
        ];
        frames.push(bar(midA, midB, chordW * .56));
        diagonals.push(
          bar(a[k], a[next], 0.016),
          bar(a[k], midB, 0.011), bar(midA, b[next], 0.011),
          bar(a[next], midB, 0.010), bar(midA, b[k], 0.010),
        );
      }
      for (const z of [-.041, .041]) {
        frames.push(bar([-.028, a[0][1], z], [-.028, b[0][1], z], .008),
          bar([.028, a[0][1], z], [.028, b[0][1], z], .008));
      }
    }
    const lift: Point = [0, 1.25 + section * 0.32, 0];
    namedBatch(`c09-upper-chords-${section + 1}`, section > 1 ? upperIron : latticeIron, frames, 'structure', lift);
    const webPart = namedBatch(`c09-upper-webs-${section + 1}`, section > 1 ? upperIron : latticeIron, diagonals, 'structure', lift);
    if (webPart) webPart.userData = { baysPerFace: 2, halfHeightX: true };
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
          // 每面由中竖杆分成两跨，两跨各有半高 X；比整面一根巨 X 更接近实拍灯笼格构。
          target.push(
            bar([0, y0, h0], [0, y1, h1], .007).rotateY(a),
            bar([-h0, y0, h0], [0, y1, h1], .0075).rotateY(a),
            bar([0, y0, h0], [h1, y1, h1], .0075).rotateY(a),
            bar([h0, y0, h0], [0, y1, h1], .0062).rotateY(a),
            bar([0, y0, h0], [-h1, y1, h1], .0062).rotateY(a),
          );
        }
      }
    }
  }
  // 观景室平屋顶与灯笼格构之间的折肩：由 10.6 m 屋顶边收至 6.7 m 灯笼底，
  // 打破“方盒直接坐在平板上”的生硬轮廓。
  const roofCapY = s + .257;
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    summitIron.push(box(2 * .132, .010, .012, 0, roofCapY, .140).rotateY(a));
  }
  for (const [sx, sz] of corners) {
    summitIron.push(
      bar([sx * .145, roofCapY, sz * .145], [sx * .081, 286.7 * EIFFEL_METERS, sz * .081], .010, .014),
    );
  }
  // 实拍顶部在 295 m 与 309 m 并非简单断开的方框：各层交界有外挑检修平台、
  // 角部斜撑和成组板状广播天线，形成比细桅杆宽一档的塔冠轮廓。
  const tierHalfAt = (tier: (typeof lanternTiers)[number], y: number) => {
    const t = THREE.MathUtils.clamp((y - tier.bottom * EIFFEL_METERS)
      / ((tier.top - tier.bottom) * EIFFEL_METERS), 0, 1);
    return THREE.MathUtils.lerp(tier.bottomHalf, tier.topHalf, t);
  };
  const addServiceGallery = (target: THREE.BufferGeometry[], yMetres: number, half: number, overhang: number) => {
    const y = yMetres * EIFFEL_METERS;
    const outer = half + overhang;
    for (const [sx, sz] of corners) {
      target.push(
        box(.022, .012, .022, sx * outer, y, sz * outer),
        bar([sx * half, y, sz * half], [sx * outer * 1.05, y, sz * outer * 1.05], .007, .010),
      );
    }
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      target.push(box(2 * outer, .010, .014, 0, y, outer).rotateY(a));
    }
  };
  addServiceGallery(lantern, 295.0, 0.064, 0.016);
  addServiceGallery(mastLattice, 309.3, 0.036, 0.014);
  // 295–309 m 的广播天线层沿每个面挂两列板状天线，直接锚在既有横档上。
  const mastTier = lanternTiers[1];
  for (let panelRow = 1; panelRow <= 3; panelRow++) {
    const yMetres = THREE.MathUtils.lerp(mastTier.bottom, mastTier.top, panelRow / 4);
    const y = yMetres * EIFFEL_METERS;
    const half = tierHalfAt(mastTier, y);
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      for (const px of [-.021, .021]) {
        mastLattice.push(
          box(.012, .037, .007, px, y, half + .010).rotateY(a),
          box(.006, .007, .020, px, y, half + .005).rotateY(a),
        );
      }
    }
  }
  const lanternPart = namedBatch('c07-summit-lantern-cage', upperIron, lantern, 'crown', [0, 2.35, 0]);
  if (lanternPart) lanternPart.userData = {
    cornerPosts: 4, panels: 3, startMetres: 286.7, endMetres: 295,
    serviceGallery: true, serviceGalleryMetres: 295,
  };
  const mastPart = namedBatch('c08-mast-lattice', upperIron, mastLattice, 'crown', [0, 2.35, 0]);
  if (mastPart) mastPart.userData = {
    cornerPosts: 4, panels: 4, startMetres: 295, endMetres: 309.3,
    serviceGallery: true, serviceGalleryMetres: 309.3, antennaPanels: 24,
  };

  // 309–324 m 的白色分节天线筒（2013/2015 实景：白筒外有均匀深色接缝）。
  const radome: THREE.BufferGeometry[] = [
    cylinder(.019, .011, 15 * EIFFEL_METERS, 0, 309 * EIFFEL_METERS, 0, 10),
  ];
  const radomeSeams: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    const yMetres = 311.2 + k * 1.8;
    const seamRadius = .019 - ((yMetres - 309) / 15) * .008 + .0022;
    radomeSeams.push(cylinder(seamRadius, seamRadius, .0024, 0, yMetres * EIFFEL_METERS, 0, 12));
  }
  // Anchor the 309 m radome stack to the four top chord ends of the 309.3 m lattice:
  // a thin seat collar intersects both the mast corners and the radome body.
  radome.push(cylinder(.045, .045, .012, 0, 7.490, 0, 16));
  namedBatch('c08-antenna-radome-stack', radomeMat, radome, 'crown', [0, 2.51, 0]);
  const seamPart = namedBatch('c08-antenna-radome-seams', darkIron, radomeSeams, 'crown', [0, 2.51, 0]);
  if (seamPart) seamPart.userData = { rings: 7, whiteSectionMetres: [309, 324] };

  const antenna: THREE.BufferGeometry[] = [];
  const crownAntenna: THREE.BufferGeometry[] = [];
  const crownY = 324.0 * EIFFEL_METERS;
  const crownRadius = .072;
  const crownAngles = Array.from({ length: 8 }, (_, index) => Math.PI / 8 + index * Math.PI / 4);
  for (let index = 0; index < 8; index++) {
    const a0 = crownAngles[index];
    const a1 = crownAngles[(index + 1) % 8];
    crownAntenna.push(
      // 八边形广播天线工作环台：把 330 m 顶端从“四叉”改成可辨的环形天线盘。
      bar([Math.cos(a0) * crownRadius, crownY, Math.sin(a0) * crownRadius],
        [Math.cos(a1) * crownRadius, crownY, Math.sin(a1) * crownRadius], .0055, .0065),
      bar([Math.cos(a0) * crownRadius, crownY, Math.sin(a0) * crownRadius],
        [Math.cos(a0) * crownRadius, 325.45 * EIFFEL_METERS, Math.sin(a0) * crownRadius], .0034),
    );
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    antenna.push(
      new THREE.BoxGeometry(.011, .159, .018).rotateY(-a).translate(Math.cos(a) * .057, 7.465, Math.sin(a) * .057),
    );
    crownAntenna.push(
      // 324 m 顶端的斜撑从白色筒顶张力环接到八边形工作环台。
      bar([Math.cos(a) * .015, (324.0 - .2) * EIFFEL_METERS, Math.sin(a) * .015],
        [Math.cos(a) * crownRadius, crownY, Math.sin(a) * crownRadius], .0042, .0052),
    );
  }
  crownAntenna.push(
    bar([Math.cos(crownAngles[0]) * .066, 325.25 * EIFFEL_METERS, Math.sin(crownAngles[0]) * .066],
      [Math.cos(crownAngles[4]) * .066, 325.25 * EIFFEL_METERS, Math.sin(crownAngles[0] + Math.PI) * .066], .0034),
    bar([Math.cos(crownAngles[2]) * .066, 325.25 * EIFFEL_METERS, Math.sin(crownAngles[2]) * .066],
      [Math.cos(crownAngles[6]) * .066, 325.25 * EIFFEL_METERS, Math.sin(crownAngles[2] + Math.PI) * .066], .0034),
  );
  namedBatch('c07-summit-decks-and-cupola', upperIron, summitIron, 'crown', [0, 2.35, 0]);
  namedBatch('c07-summit-window-panes', windows, summitGlass, 'crown', [0, 2.35, 0]);
  namedBatch('c07-summit-beacon', beacon, [cylinder(.04, .04, .045, 0, s + .455, 0, 16)], 'crown', [0, 2.35, 0]);
  namedBatch('c08-broadcast-mast', darkIron, antenna, 'crown', [0, 2.51, 0]);
  const crownPart = namedBatch('c08-antenna-crown-ring', darkIron, crownAntenna, 'crown', [0, 2.51, 0]);
  if (crownPart) crownPart.userData = { crownSegments: 8, crownWhisps: 8, crownMetres: 324.0 };
  namedBatch('c08-dab-tip-2022', latticeIron, [
    cylinder(.010, .004, 6 * EIFFEL_METERS, 0, 324 * EIFFEL_METERS, 0, 8),
  ], 'crown', [0, 2.7, 0]);
}
