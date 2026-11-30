import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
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
} from './architecturalGeometry';

const TAU = Math.PI * 2;
const CARDINALS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];

function pointed(width: number, bottom: number, eave: number, apex: number): Plan[] {
  const half = width / 2;
  const edge = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(half, eave),
    new THREE.Vector2(half * 0.91, eave + (apex - eave) * 0.56),
    new THREE.Vector2(0, apex),
  ).getPoints(8);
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

function clockMarks(number: number, radius: number, height: number, z: number) {
  const labels = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const a = (number * TAU) / 12;
  const label = labels[number];
  const size = 0.039;
  const mark = (start: Plan, end: Plan) => {
    const pt = ([x, y]: Plan): Point => [
      Math.sin(a) * radius + Math.cos(a) * x * size + Math.sin(a) * y * size,
      height + Math.cos(a) * radius - Math.sin(a) * x * size + Math.cos(a) * y * size,
      z,
    ];
    return bar(pt(start), pt(end), 0.0046, 0.0035);
  };
  const marks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < label.length; i++) {
    const x = (i - (label.length - 1) / 2) * 0.78;
    if (label[i] === 'I') marks.push(mark([x, -0.6], [x, 0.6]));
    if (label[i] === 'V') marks.push(mark([x - 0.33, 0.6], [x, -0.6]), mark([x + 0.33, 0.6], [x, -0.6]));
    if (label[i] === 'X')
      marks.push(mark([x - 0.31, 0.6], [x + 0.31, -0.6]), mark([x + 0.31, 0.6], [x - 0.31, -0.6]));
  }
  return marks;
}

const ELIZABETH_METRES = 7.7475 / 96.3;
const DIAL_RADIUS = 3.5 * ELIZABETH_METRES;
const DIAL_Y = 55 * ELIZABETH_METRES;
// The contractor's key separates rectangular chapter/minute panes from
// the rosette. The inner fragment boundaries are sampled from the small key.
const CLOCK_PANE_RINGS = [
  [0, .120, 6], [.120, .204, 14], [.204, .290, 12], [.290, .388, 12],
  [.388, .459, 26], [.459, .500, 24], [.500, .540, 24], [.540, .580, 24],
  [.580, .775, 50], [.775, .838, 36], [.838, .925, 60], [.925, 1, 36],
] as const;

function elizabethClockGlazing() {
  const panes: THREE.BufferGeometry[] = [];
  const leading: THREE.BufferGeometry[] = [];
  const front = .557;
  for (const [ringIndex, [inner, outer, count]] of CLOCK_PANE_RINGS.entries()) {
    const step = TAU / count;
    const rosette = inner > 0 && outer <= .580;
    const point = (radius: number, angle: number): Plan =>
      [Math.sin(angle) * radius * DIAL_RADIUS, DIAL_Y + Math.cos(angle) * radius * DIAL_RADIUS];
    const spacing = .004;
    for (let i = 0; i < count; i++) {
      const a = (i + (rosette && ringIndex % 2 ? .5 : 0)) * step;
      const well = (outer - inner) * (rosette ? .23 : 0);
      const low = i % 2 === 0 ? inner : inner + well * .45;
      const outline: Plan[] = [
        point(outer - spacing, a + .006), point(outer - spacing - well, a + step * .5),
        point(outer - spacing, a + step - .006),
        point(low + spacing, a + step - .008), point(inner + spacing + well, a + step * .5),
        point(low + spacing, a + .008),
      ];
      panes.push(relief(outline, .009).translate(0, 0, front));
      if (rosette || inner === 0) {
        const edge = outline.map(([x, y]): Point => [x, y, front + .0095]);
        for (const j of [0, 1, 2, 3]) leading.push(bar(edge[j], edge[j + 1], .00155));
      }
    }
  }
  return { panes, leading };
}

function elizabethClockHand(length: number, broad: number, counter: number, angle: number, depth: number) {
  const outer: Plan[] = [[0, length - counter], [broad * .42, length - counter - .025],
    [broad, length - counter - .067], [broad * .47, .028], [broad * .90, -.02], [broad * .62, -counter],
    [-broad * .62, -counter], [-broad * .90, -.02], [-broad * .47, .028], [-broad, length - counter - .067],
    [-broad * .42, length - counter - .025]];
  const hole: Plan[] = [[0, length - counter - .037], [broad * .46, length - counter - .065],
    [0, length - counter - .112], [-broad * .46, length - counter - .065]];
  return frameWithHole(outer, hole, .009).rotateZ(-angle).translate(0, DIAL_Y, depth);
}

export function buildElizabethTower(ctx: ArchitectureBuilderContext) {
  // Authentic honey-gold Anston limestone, restored 2022 Prussian-blue dial metalwork, 24k gold leaf, dark cast-iron spire.
  const stonework = pbrMat(ctx, { surface: 'masonry', color: 0xb69c75, roughness: .82, scale: 18, bumpStrength: .00035 });
  const brightStone = pbrMat(ctx, { surface: 'masonry', color: 0xc6ad81, roughness: .74, scale: 18, bumpStrength: .00025 });
  const plinthStone = stone(ctx, 0x94846c, 0.88, 0.0, 'masonry');
  const recess = stone(ctx, 0x2c2b28, 0.78, 0.0, 'masonry');
  const castIron = pbrMat(ctx, { surface: 'plaster', color: 0x303238, roughness: .56, metalness: .18, scale: 29, bumpStrength: .00018 });
  const gold = pbrMat(ctx, { surface: 'gildedMetal', color: 0xd4a63c, roughness: .34, metalness: .8, bumpStrength: .00008 });
  const enamel = ctx.registerNightGlow(pbrMat(ctx, { surface: 'glazedCeramic', color: 0xdbe5ec, roughness: .27,
    metalness: 0, bumpStrength: 0, clearcoat: .05 }), 0xcde0f8, 0.92, 0.04);
  const prussianBlue = pbrMat(ctx, { surface: 'plaster', color: 0x183151, roughness: .48, metalness: .14, bumpStrength: .0001 });
  const red = stone(ctx, 0x922f22, .57, .03, 'plaster');
  const paleShield = pbrMat(ctx, { surface: 'plaster', color: 0xdedbd1, roughness: .66, bumpStrength: .0001 });
  const ayrtonLight = ctx.registerNightGlow(stone(ctx, 0xfff0c8, 0.12, 0.12, 'architecturalGlass'), 0xffe49e, 1.55, 0.15);

  // Base Westminster plinth
  bunch(
    ctx,
    plinthStone,
    [box(1.22, 0.08, 1.22, 0, 0.04, 0), box(1.08, 0.08, 1.08, 0, 0.12, 0)],
    'foundation',
  );

  // 1. Authentic Perpendicular Gothic 5-BAY VERTICAL PINSTRIPE SHAFT (y = 0.16..3.76)!
  // Each face has strong corner buttresses + 5 crisp narrow vertical Gothic tracery bays + horizontal spandrel bands.
  for (let section = 0; section < 4; section++) {
    const y0 = 0.16 + section * 0.90;
    const h = 0.90;
    const move: Point = [0, 0.16 + section * 0.22, 0];
    const body: THREE.BufferGeometry[] = [box(.69, h, .69, 0, y0 + h / 2, 0)];
    const ribs: THREE.BufferGeometry[] = [];
    const recessed: THREE.BufferGeometry[] = [];

    for (const a of CARDINALS) {
      const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
      // Chamfered corner Gothic buttresses
      for (const sx of [-0.455, 0.455]) {
        ribs.push(turn(box(0.075, h + 0.01, 0.085, sx, y0 + h / 2, 0.47)));
        ribs.push(turn(box(0.105, 0.038, 0.105, sx, y0 + 0.025, 0.475)));
      }
      // 5 vertical Perpendicular Gothic pinstripe bays per facade!
      const bayCount = 5;
      const span = 0.78;
      const bayW = span / bayCount;
      const openingBase = y0 + h * .14;
      const openingSpring = y0 + h * .66;
      const openingTop = y0 + h * .79;
      for (let b = 0; b <= bayCount; b++) {
        const bx = -span / 2 + b * bayW;
        // Continuous vertical limestone mullion rib
        ribs.push(turn(box(0.024, h, 0.042, bx, y0 + h / 2, 0.478)));
        if (b < bayCount) {
          const cx = bx + bayW / 2;
          // Recessed narrow Gothic lancet light + upper tracery cusps (2 vertical lights per bay)
          const opening = pointed(bayW * .61, openingBase, openingSpring, openingTop);
          const wall: Plan[] = [[-bayW / 2, y0], [bayW / 2, y0], [bayW / 2, y0 + h], [-bayW / 2, y0 + h]];
          body.push(turn(frameWithHole(wall, opening, .109).translate(cx, 0, .358)));
          recessed.push(turn(relief(opening, .012).translate(cx, 0, .372)));
          ribs.push(
            turn(box(.011, openingSpring - openingBase, .017, cx, (openingSpring + openingBase) / 2, .455)),
            turn(box(bayW * .76, .016, .036, cx, openingBase - .002, .470)),
            // Transom horizontal Gothic tracery bar mid-way & quatrefoil spandrel panel below cornice
            turn(box(bayW * 0.85, 0.022, 0.028, cx, y0 + h * 0.48, 0.482)),
            turn(box(bayW * 0.85, 0.026, 0.028, cx, y0 + h * 0.78, 0.482)),
          );
        }
      }
      for (const side of [-1, 1]) {
        body.push(turn(box(.082, h, .13, side * .43, y0 + h / 2, .403)));
      }
      // Crisp Gothic stringcourse cornice band between sections
      ribs.push(
        turn(box(0.98, 0.036, 0.068, 0, y0 + h - 0.014, 0.482)),
        turn(box(1.00, 0.022, 0.075, 0, y0 + h - 0.048, 0.484)),
      );
    }
    const wallMesh = bunch(ctx, stonework, body, 'structure', move);
    if (wallMesh) wallMesh.name = `elizabeth-tower:c03-stone-wall-${section}`;
    bunch(ctx, brightStone, ribs, 'facade', move);
    bunch(ctx, recess, recessed, 'facade', move, 'recess');
  }

  // 2. Corbelled Overhang + Gilded Royal Shields & Latin Inscription Band beneath Clock Stage (y = 3.76..3.94).
  const dialY = DIAL_Y;
  const transMove: Point = [0, 1.32, 0];
  const corbels: THREE.BufferGeometry[] = [box(0.98, 0.16, 0.98, 0, 3.84, 0)];
  const shieldsGold: THREE.BufferGeometry[] = [];
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (let i = -3; i <= 3; i++) {
      corbels.push(turn(box(0.044, 0.11, 0.065, i * 0.125, 3.82, 0.50)));
    }
    corbels.push(turn(box(1.10, 0.045, 0.08, 0, 3.91, 0.51)));
    // Gilded Latin motto plaque ("DOMINE SALVAM FAC REGINAM...") + St George shields below each clock face
    shieldsGold.push(turn(box(0.76, 0.042, 0.026, 0, 3.98, 0.545)));
    for (let s = -2; s <= 2; s++) {
      shieldsGold.push(turn(box(0.045, 0.055, 0.024, s * 0.145, 4.04, 0.548)));
    }
  }
  bunch(ctx, brightStone, corbels, 'facade', transMove);
  bunch(ctx, gold, shieldsGold, 'facade', transMove, 'accent');

  // 3. Clock Stage (y = 3.92..5.08): Square gilded Gothic frames, opal glass dials, Prussian-blue numerals & ornate pierced hands!
  const dialMove: Point = [0, 1.56, 0];
  const clockCore: THREE.BufferGeometry[] = [
    box(.98, 1.035, .98, 0, dialY - .0525, 0),
    box(1.13, 0.065, 1.13, 0, dialY - 0.56, 0),
    box(1.14, .044, 1.14, 0, dialY + .485, 0),
  ];
  const goldFrames: THREE.BufferGeometry[] = [];
  const blueWork: THREE.BufferGeometry[] = [];
  const shields: THREE.BufferGeometry[] = [];
  const crosses: THREE.BufferGeometry[] = [];
  const glazing = elizabethClockGlazing();

  for (const [face, a] of CARDINALS.entries()) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    const aperture: Plan[] = Array.from({ length: 96 }, (_, i) =>
      [Math.sin(i * TAU / 96) * DIAL_RADIUS, dialY + Math.cos(i * TAU / 96) * DIAL_RADIUS]);
    const square: Plan[] = [[-.481, dialY - .442], [.481, dialY - .442],
      [.481, dialY + .442], [-.481, dialY + .442]];
    clockCore.push(turn(frameWithHole(square, aperture, .075).translate(0, 0, .491)));
    for (const sx of [-.327, .327]) {
      for (const sy of [-.327, .327]) {
        goldFrames.push(turn(new THREE.TorusGeometry(.053, .006, 6, 22).translate(sx, dialY + sy, .574)));
        for (let i = 0; i < 8; i++) {
          const rotation = i * TAU / 8;
          const px = sx + Math.cos(rotation) * .028;
          const py = dialY + sy + Math.sin(rotation) * .028;
          goldFrames.push(turn(sphere(.013, px, py, .583, 6, 4)));
        }
      }
    }
    for (const sx of [-.460, .460]) {
      clockCore.push(turn(box(.040, .91, .055, sx, dialY, .556)));
      goldFrames.push(turn(box(.006, .91, .009, sx, dialY, .588)));
      for (let i = 0; i < 9; i++) {
        goldFrames.push(turn(box(.032, .014, .022, sx, dialY - .4 + i * .10, .585)));
      }
    }
    const shieldY = dialY + .396;
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * .142;
      const shape: Plan[] = [[-.031, .036], [.031, .036], [.030, -.014], [0, -.041], [-.030, -.014]];
      shields.push(turn(relief(shape, .008).translate(x, shieldY, .575)));
      crosses.push(turn(box(.011, .062, .004, x, shieldY + .001, .585)),
        turn(box(.053, .011, .004, x, shieldY + .010, .585)));
    }
    const dial = bunch(ctx, enamel, glazing.panes.map((part) => turn(part.clone())), 'facade', dialMove, 'glazing');
    if (dial) {
      dial.name = `elizabeth-tower:c05-face-${face}-324-panes`;
      dial.userData.paneCount = glazing.panes.length;
    }
    goldFrames.push(...glazing.leading.map((part) => turn(part.clone())));
    goldFrames.push(
      turn(new THREE.TorusGeometry(DIAL_RADIUS + .010, .005, 6, 92).translate(0, dialY, .572)),
      turn(new THREE.TorusGeometry(DIAL_RADIUS + .029, .0035, 6, 92).translate(0, dialY, .564)),
    );
    for (const r of [.565, .596, .789, .816, .887, .957, .993]) {
      blueWork.push(turn(new THREE.TorusGeometry(r * DIAL_RADIUS, .0026, 5, 68).translate(0, dialY, .568)));
    }
    for (let i = 0; i < 60; i++) {
      const p = (i * TAU) / 60;
      blueWork.push(
        turn(
          box(i % 5 === 0 ? .0046 : .0026, i % 5 === 0 ? .047 : .027, .0035, 0, DIAL_RADIUS * .914, 0)
            .rotateZ(-p)
            .translate(0, dialY, .571),
        ),
      );
      if (i < 12) blueWork.push(...clockMarks(i, DIAL_RADIUS * .699, dialY, .572).map(turn));
    }
    // Shared display pose. The advertised hand lengths include the counterweights.
    blueWork.push(
      turn(elizabethClockHand(4.2 * ELIZABETH_METRES, .013, .062, TAU * 43 / 60, .592)),
      turn(elizabethClockHand(2.7 * ELIZABETH_METRES, .023, .045, TAU * (5 + 43 / 60) / 12, .580)),
      turn(cylinder(.023, .023, .021, 0, 0, 0, 16).rotateX(Math.PI / 2).translate(0, dialY, .606)),
    );
  }
  for (const geometry of [...glazing.panes, ...glazing.leading]) geometry.dispose();
  const clockWalls = bunch(ctx, stonework, clockCore, 'structure', dialMove);
  if (clockWalls) clockWalls.name = 'elizabeth-tower:c04-recessed-clock-housing';
  bunch(ctx, gold, goldFrames, 'facade', dialMove, 'accent');
  bunch(ctx, prussianBlue, blueWork, 'facade', dialMove, 'recess');
  bunch(ctx, paleShield, shields, 'facade', dialMove);
  bunch(ctx, red, crosses, 'facade', dialMove);

  // The exterior screen and recessed louvers separate when the belfry explodes.
  const belfryMove: Point = [0, 1.88, 0];
  const belfryStone: THREE.BufferGeometry[] = [
    box(0.98, 0.08, 0.98, 0, 6.14, 0),
    box(1.04, 0.045, 1.04, 0, 6.19, 0),
  ];
  const belfryLouvers: THREE.BufferGeometry[] = [];
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (const x of [-.462, .462]) {
      belfryStone.push(turn(box(.06, 1.08, .117, x, 5.58, .445)));
    }
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * .144;
      const wall: Plan[] = [[-.072, 5.03], [.072, 5.03], [.072, 6.13], [-.072, 6.13]];
      const opening = pointed(.105, 5.14, 5.94, 6.075);
      belfryStone.push(
        turn(frameWithHole(wall, opening, .086).translate(x, 0, .411)),
        turn(box(.016, .83, .022, x + .059, 5.58, .504)),
        turn(bar([x - .05, 5.82, .504], [x, 6.00, .504], .010)),
        turn(bar([x + .05, 5.82, .504], [x, 6.00, .504], .010)),
        turn(bar([x, 5.87, .502], [x, 5.45, .502], .012)),
      );
      for (let slat = 0; slat < 12; slat++) {
        belfryLouvers.push(turn(new THREE.BoxGeometry(.107, .018, .045).rotateX(-.40)
          .translate(x, 5.16 + slat * .063, .414)));
      }
    }
  }
  const alignBelfry = (parts: THREE.BufferGeometry[]) => parts.map((part) =>
    part.translate(0, -5.03, 0).scale(1, .38, 1).translate(0, 4.87, 0));
  const belfry = bunch(ctx, brightStone, alignBelfry(belfryStone), 'structure', belfryMove);
  if (belfry) belfry.name = 'elizabeth-tower:c06-lancet-stone-screen';
  const louvers = bunch(ctx, castIron, alignBelfry(belfryLouvers), 'facade', [0, 2.02, 0], 'recess');
  if (louvers) louvers.name = 'elizabeth-tower:c06-recessed-louvers';

  // The exterior lantern gallery is wider than the glazed Ayrton housing.
  // Roof break heights are estimates from the restored lantern and facade.
  const crownMove: Point = [0, 2.34, 0];
  const lowerRoofRings: Array<[number, number]> = [
    [5.31, .98], [5.47, .85], [5.62, .73], [5.75, .59], [5.86, .51],
  ];
  const upperSpireRings: Array<[number, number]> = [
    [6.31, .525], [6.52, .396], [6.72, .282], [6.94, .179], [7.12, .097], [7.245, .032],
  ];
  const roof = bunch(
    ctx,
    castIron,
    [...squareLoft(lowerRoofRings), ...squareLoft(upperSpireRings)],
    'crown',
    crownMove,
    'recess',
  );
  if (roof) roof.name = 'elizabeth-tower:c08-cast-iron-roof';

  const goldTrim: THREE.BufferGeometry[] = [
    cylinder(.017, .008, .415, 0, 7.242, 0, 10),
    cylinder(.028, .039, .051, 0, 7.331, 0, 8),
    cylinder(.039, .017, .061, 0, 7.382, 0, 8),
    sphere(.025, 0, 7.662, 0, 12, 8),
    box(.126, .016, .012, 0, 7.587, 0),
    box(.012, .016, .126, 0, 7.587, 0),
    box(.012, .083, .012, 0, 7.706, 0),
  ];
  const lucarneDark: THREE.BufferGeometry[] = [];
  const lanternBase = 5.86;
  const lanternRoof = 6.31;
  const lanternBottom = 5.93;
  const lanternWidth = 2.7 * ELIZABETH_METRES;
  const lanternTop = lanternBottom + 3.7 * ELIZABETH_METRES;
  const lanternFrame: THREE.BufferGeometry[] = [
    box(.56, .035, .56, 0, lanternBase, 0),
    box(.545, .026, .545, 0, lanternRoof, 0),
    box(.245, .024, .245, 0, lanternBottom, 0),
    box(.237, .021, .237, 0, lanternTop, 0),
  ];
  const lanternGlow: THREE.BufferGeometry[] = [];
  const tileLines: THREE.BufferGeometry[] = [];
  const widthAt = (y: number, rings: Array<[number, number]>) => {
    const i = rings.findIndex(([height]) => height >= y);
    if (i < 1) return rings[0][1];
    const [low, a] = rings[i - 1];
    const [high, b] = rings[i];
    return THREE.MathUtils.lerp(a, b, (y - low) / (high - low));
  };

  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    // Gilded hip-ridge ribs running along all 4 diagonal roof hips
    for (const rings of [lowerRoofRings, upperSpireRings]) {
      for (let i = 0; i < rings.length - 1; i++) {
        const [ya, wa] = rings[i];
        const [yb, wb] = rings[i + 1];
        const [xa, za] = rotate([wa / 2, wa / 2], a);
        const [xb, zb] = rotate([wb / 2, wb / 2], a);
        goldTrim.push(bar([xa, ya, za], [xb, yb, zb], .008));
      }
    }
    const [cx, cz] = rotate([0.495, 0.495], a);
    goldTrim.push(
      cylinder(.023, .012, .17, cx, 5.40, cz, 8),
      cylinder(.011, .004, .14, cx, 5.57, cz, 6),
      sphere(.011, cx, 5.72, cz, 8, 5),
    );
    lucarneDark.push(box(.066, .082, .066, cx, 5.34, cz),
      cylinder(.046, .023, .047, cx, 5.38, cz, 8));
    const dormerRows: Array<[number, number, number[]]> = [
      [5.40, .457, [-.27, -.09, .09, .27]],
      [5.55, .398, [-.235, -.078, .078, .235]],
      [5.69, .33, [-.17, 0, .17]],
    ];
    for (const [dy, dz, xs] of dormerRows) {
      for (const dx of xs) {
        const opening = pointed(.031, -.025, .018, .039);
        const profile = pointed(.051, -.037, .022, .062);
        goldTrim.push(turn(frameWithHole(profile, opening, .013).translate(dx, dy, dz + .020)));
        lucarneDark.push(turn(relief(opening, .011).translate(dx, dy, dz + .016)),
          turn(new THREE.ConeGeometry(.052, .057, 4).rotateY(Math.PI / 4).translate(dx, dy + .055, dz - .013)));
      }
    }
    for (const [floor, w] of [[5.329, .999], [5.872, .57], [6.315, .536]]) {
      lanternFrame.push(turn(box(w, .011, .019, 0, floor, w / 2)));
      for (let i = 0; i < 14; i++) {
        const x = (i - 6.5) * w / 14;
        goldTrim.push(turn(bar([x - .010, floor + .013, w / 2], [x + .010, floor + .047, w / 2], .004)));
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * .056;
      for (const y of [lanternBase + .018, lanternRoof - .027]) {
        goldTrim.push(turn(new THREE.TorusGeometry(.015, .003, 5, 11).translate(x, y, .266)));
      }
      lanternFrame.push(turn(box(.010, lanternRoof - lanternBase, .020, x, (lanternRoof + lanternBase) / 2, .252)));
      goldTrim.push(turn(box(.003, .38, .004, x, (lanternRoof + lanternBase) / 2, .263)));
    }
    for (let i = 0; i < 12; i++) {
      const y = 6.36 + i * .074;
      const edge = widthAt(y, upperSpireRings) / 2;
      const [x, z] = rotate([edge + .006, edge + .006], a);
      goldTrim.push(sphere(.008, x, y, z, 6, 4));
    }
    for (const rings of [lowerRoofRings, upperSpireRings]) {
      const start = rings[0][0];
      const end = rings[rings.length - 1][0];
      const rows = Math.max(8, Math.round((end - start) * 38));
      for (let i = 1; i < rows; i++) {
        const y = THREE.MathUtils.lerp(start, end, i / rows);
        const w = widthAt(y, rings);
        tileLines.push(turn(box(w * .97, .0030, .0045, 0, y, w / 2 + .002)));
        const nextY = THREE.MathUtils.lerp(start, end, (i + 1) / rows);
        const nextW = widthAt(nextY, rings);
        const count = Math.max(2, Math.round(w / .021));
        for (let j = 1; j < count; j++) {
          const u = (j + (i % 2 ? -.35 : 0)) / count - .5;
          tileLines.push(turn(bar([u * w, y, w / 2 + .002], [u * nextW, nextY, nextW / 2 + .002], .0023)));
        }
      }
    }
    for (const lx of [-.46, -.155, .155, .46]) {
      lanternFrame.push(turn(box(.009, lanternTop - lanternBottom, .014, lx * lanternWidth,
        (lanternBottom + lanternTop) / 2, lanternWidth * .487)));
    }
    for (const x of [-.064, 0, .064]) {
      const glazing = pointed(.057, lanternBottom + .021, lanternTop - .07, lanternTop - .023);
      lanternGlow.push(turn(relief(glazing, .008).translate(x, 0, lanternWidth * .47)));
    }
  }
  bunch(ctx, gold, goldTrim, 'crown', crownMove, 'accent');
  bunch(ctx, recess, lucarneDark, 'crown', crownMove, 'recess');
  bunch(ctx, recess, tileLines, 'crown', crownMove, 'recess');
  const ayrton = bunch(ctx, castIron, lanternFrame, 'crown', crownMove);
  if (ayrton) ayrton.name = 'elizabeth-tower:c07-ayrton-frame';
  bunch(ctx, ayrtonLight, lanternGlow, 'crown', crownMove, 'glazing');
}
