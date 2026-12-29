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
const CLOCK_PANE_GAP = .0022;
// The opal dial is glazed behind the stone/gilt square frame: the whole glass
// plane (panes, leading, bluework and hands) sits this far behind the frame
// face. Values are builder units (1 u = 12.43 m); .03 u ≈ 0.37 m. The gilded
// rim torus stays on the front plane and therefore reads as the outer bead
// around a genuine recess instead of a shuffle of coplanar ornaments.
const ELIZABETH_DIAL_RECESS = .03;

function elizabethClockGlazing() {
  const panes: THREE.BufferGeometry[] = [];
  const leading: THREE.BufferGeometry[] = [];
  let innerPaneCount = 0;
  const front = .557 - ELIZABETH_DIAL_RECESS;
  for (const [ringIndex, [inner, outer, count]] of CLOCK_PANE_RINGS.entries()) {
    const step = TAU / count;
    const rosette = inner > 0 && outer <= .580;
    const point = (radius: number, angle: number): Plan =>
      [Math.sin(angle) * radius * DIAL_RADIUS, DIAL_Y + Math.cos(angle) * radius * DIAL_RADIUS];
    const spacing = CLOCK_PANE_GAP;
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
      if (outer <= .580) innerPaneCount++;
      if (rosette || inner === 0) {
        const edge = outline.map(([x, y]): Point => [x, y, front + .0095]);
        for (const j of [0, 1, 2, 3]) leading.push(bar(edge[j], edge[j + 1], .00155));
      }
    }
  }
  return { panes, leading, innerPaneCount };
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
  const stonework = pbrMat(ctx, { surface: 'masonry', color: 0x9c825f, roughness: .82, scale: 18, bumpStrength: .00035 });
  const brightStone = pbrMat(ctx, { surface: 'masonry', color: 0xb39a70, roughness: .74, scale: 18, bumpStrength: .00025 });
  const plinthStone = stone(ctx, 0x7b6b54, 0.88, 0.0, 'masonry');
  const recess = stone(ctx, 0x2c2b28, 0.78, 0.0, 'masonry');
  const castIron = pbrMat(ctx, { surface: 'plaster', color: 0x303238, roughness: .56, metalness: .18, scale: 29, bumpStrength: .00018 });
  const gold = pbrMat(ctx, { surface: 'gildedMetal', color: 0xd4a63c, roughness: .34, metalness: .8, bumpStrength: .00008 });
  const enamel = ctx.registerNightGlow(pbrMat(ctx, { surface: 'glazedCeramic', color: 0xdbe5ec, roughness: .27,
    metalness: 0, bumpStrength: 0, clearcoat: .05 }), 0xcde0f8, 0.92, 0.04);
  const prussianBlue = pbrMat(ctx, { surface: 'plaster', color: 0x183151, roughness: .48, metalness: .14, bumpStrength: .0001 });
  const dialLead = pbrMat(ctx, { surface: 'plaster', color: 0x26394d, roughness: .62, metalness: .14, bumpStrength: .00006 });
  const red = stone(ctx, 0x922f22, .57, .03, 'plaster');
  const paleShield = pbrMat(ctx, { surface: 'plaster', color: 0xdedbd1, roughness: .66, bumpStrength: .0001 });
  // Restoration colours: the eaves carry Minton-style green enamel heraldic
  // shields inside gilded iron friezes, and the painted galvanised cast-iron
  // roof plates read as a pale warm grey, much lighter than the lantern iron.
  const mintonGreen = pbrMat(ctx, { surface: 'glazedCeramic', color: 0x1e4c37, roughness: .3, metalness: .16, bumpStrength: .0001 });
  const galvanisedCastIronRoof = pbrMat(ctx, { surface: 'plaster', color: 0x5d656b, roughness: .56, metalness: .26, scale: 26, bumpStrength: .00018 });
  galvanisedCastIronRoof.name = 'elizabeth-tower-roof-painted-galvanised-cast-iron';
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
    const sectionQuatrefoils: THREE.BufferGeometry[] = [];
    const sectionLancetTracery: THREE.BufferGeometry[] = [];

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
          // Perpendicular Gothic Y-tracery: the central mullion forks toward
          // the ogee shoulders, leaving two readable lancet lights in every bay.
          const cusp = opening[6];
          sectionLancetTracery.push(
            turn(bar([cx, openingSpring + .012, .463], [cx + cusp[0], cusp[1], .463], .0070, .020)),
            turn(bar([cx, openingSpring + .012, .463], [cx - cusp[0], cusp[1], .463], .0070, .020)),
            turn(bar([cx, openingSpring + .012, .463], [cx, openingTop - .012, .463], .0075, .019)),
          );
          // Four-lobed carved spandrel panel under each stringcourse. It replaces
          // the previous plain box implied by the "quatrefoil" comment.
          const quatrefoilY = y0 + h * .817;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
            sectionQuatrefoils.push(
              turn(new THREE.TorusGeometry(.009, .0028, 4, 10)
                .translate(cx + dx * .009, quatrefoilY + dy * .009, .482)),
            );
          }
          sectionQuatrefoils.push(turn(sphere(.0052, cx, quatrefoilY, .484, 6, 4)));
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
    const quatrefoilMesh = bunch(ctx, brightStone, sectionQuatrefoils, 'facade', move);
    if (quatrefoilMesh) {
      quatrefoilMesh.name = `elizabeth-tower:c03-quatrefoil-spandrels-${section}`;
      quatrefoilMesh.userData = { quatrefoilCount: 20, quatrefoilsPerFace: 5, section };
    }
    const lancetTracery = bunch(ctx, brightStone, sectionLancetTracery, 'facade', move);
    if (lancetTracery) {
      lancetTracery.name = `elizabeth-tower:c03-lancet-y-tracery-${section}`;
      lancetTracery.userData = { cuspedLancetCount: 20, lancetsPerFace: 5, section };
    }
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
  const shieldBandY = dialY + .480;
  const clockCornerStone: THREE.BufferGeometry[] = [];
  const clockCornerGold: THREE.BufferGeometry[] = [];
  const parapetGables: THREE.BufferGeometry[] = [];
  const parapetGableOrnament: THREE.BufferGeometry[] = [];
  const blindArcade: THREE.BufferGeometry[] = [];

  // Below each dial, between the gilded inscription and the corbelled clock
  // stage, the restored stonework carries a blind arcade of small pointed
  // arches. It is a single dark band of lights, not another row of big windows.
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (let i = 0; i < 11; i++) {
      const x = (i - 5) * .069;
      const arch = pointed(.046, 3.922, 3.941, 3.958);
      blindArcade.push(turn(relief(arch, .006).translate(x, 0, .494)));
    }
  }

  // Four gilded finials stand on the angles of the clock stage, and a row of
  // crocketed stone gables (with gilded bosses) crowns the St George frieze.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * .497;
      const z = sz * .497;
      clockCornerStone.push(box(.066, .062, .066, x, 4.936, z));
      clockCornerGold.push(
        cylinder(.025, .017, .020, x, 4.967, z, 8),
        cylinder(.012, .007, .054, x, 4.979, z, 8),
        sphere(.0165, x, 5.048, z, 10, 6),
        new THREE.ConeGeometry(.013, .042, 8).translate(x, 5.079, z),
        box(.046, .006, .006, x, 5.034, z),
        box(.006, .006, .046, x, 5.034, z),
      );
    }
  }
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * .082;
      const gable: Plan[] = [[x - .030, 4.956], [x + .030, 4.956], [x, 5.006]];
      parapetGables.push(turn(relief(gable, .007).translate(0, 0, .490)));
      parapetGableOrnament.push(
        turn(sphere(.0055, x, 5.009, .498, 6, 4)),
        turn(sphere(.0065, x, 4.972, .503, 6, 4)),
      );
    }
  }

  for (const [face, a] of CARDINALS.entries()) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    // The cames must read as blue-black metal, not as sunlit stone showing
    // through the joints. A thin leaded backing sits immediately behind the
    // opal glass, so the 324-pane layout stays legible from the viewing deck.
    const leadBacking = bunch(
      ctx,
      dialLead,
      [turn(new THREE.CircleGeometry(DIAL_RADIUS - .0015, 64)
        .translate(0, dialY, .555 - ELIZABETH_DIAL_RECESS))],
      'facade',
      dialMove,
      'glazing',
    );
    if (leadBacking) {
      leadBacking.name = `elizabeth-tower:c05-face-${face}-leaded-backing`;
      leadBacking.userData = {
        face,
        radius: DIAL_RADIUS - .0015,
        backingDepth: .555 - ELIZABETH_DIAL_RECESS,
        frontRecess: ELIZABETH_DIAL_RECESS,
      };
    }
    const aperture: Plan[] = Array.from({ length: 96 }, (_, i) =>
      [Math.sin(i * TAU / 96) * DIAL_RADIUS, dialY + Math.cos(i * TAU / 96) * DIAL_RADIUS]);
    const square: Plan[] = [[-.481, dialY - .442], [.481, dialY - .442],
      [.481, dialY + .442], [-.481, dialY + .442]];
    clockCore.push(turn(frameWithHole(square, aperture, .075).translate(0, 0, .491)));
    for (const sx of [-.327, .327]) {
      for (const sy of [-.327, .327]) {
        // frameWithHole extrudes z=0..+.075, so after translate(.491) the
        // square stone frame's front face is at z=.566 (not .5285/glass).
        // Seat the torus (tube r=.006) and spheres (r=.013) into that face
        // while leaving them visibly proud of it.
        goldFrames.push(turn(new THREE.TorusGeometry(.053, .006, 6, 22).translate(sx, dialY + sy, .5703)));
        for (let i = 0; i < 8; i++) {
          const rotation = i * TAU / 8;
          const px = sx + Math.cos(rotation) * .028;
          const py = dialY + sy + Math.sin(rotation) * .028;
          goldFrames.push(turn(sphere(.013, px, py, .5773, 6, 4)));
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
    // Six restored St George shields are a frieze above the square clock
    // surround, not ornament on the opal glass. They sit on the top string
    // course, immediately below the first belfry lights.
    const shieldY = shieldBandY;
    goldFrames.push(
      turn(box(.92, .010, .018, 0, shieldY - .042, .579)),
      turn(box(.92, .010, .018, 0, shieldY + .042, .579)),
    );
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * .142;
      const shape: Plan[] = [[-.031, .036], [.031, .036], [.030, -.014], [0, -.041], [-.030, -.014]];
      shields.push(turn(relief(shape, .008).translate(x, shieldY, .573)));
      crosses.push(turn(box(.011, .062, .004, x, shieldY + .001, .584)),
        turn(box(.053, .011, .004, x, shieldY + .010, .584)));
    }
    const dial = bunch(ctx, enamel, glazing.panes.map((part) => turn(part.clone())), 'facade', dialMove, 'glazing');
    if (dial) {
      dial.name = `elizabeth-tower:c05-face-${face}-324-panes`;
      dial.userData.paneCount = glazing.panes.length;
      dial.userData.innerPaneCount = glazing.innerPaneCount;
      dial.userData.leadGap = CLOCK_PANE_GAP;
      dial.userData.paneRingCount = CLOCK_PANE_RINGS.length;
      dial.userData.rosettePaneCount = glazing.innerPaneCount;
      dial.userData.rosetteRadiusRatio = .58;
    }
    goldFrames.push(...glazing.leading.map((part) => turn(part.clone())));
    goldFrames.push(
      turn(new THREE.TorusGeometry(DIAL_RADIUS + .010, .005, 6, 92).translate(0, dialY, .572)),
      turn(new THREE.TorusGeometry(DIAL_RADIUS + .029, .0035, 6, 92).translate(0, dialY, .564)),
    );
    for (const r of [.565, .596, .789, .816, .887, .957, .993]) {
      blueWork.push(turn(new THREE.TorusGeometry(r * DIAL_RADIUS, .0026, 5, 68)
        .translate(0, dialY, .568 - ELIZABETH_DIAL_RECESS)));
    }
    for (let i = 0; i < 60; i++) {
      const p = (i * TAU) / 60;
      blueWork.push(
        turn(
          box(i % 5 === 0 ? .0046 : .0026, i % 5 === 0 ? .047 : .027, .0035, 0, DIAL_RADIUS * .914, 0)
            .rotateZ(-p)
            .translate(0, dialY, .571 - ELIZABETH_DIAL_RECESS),
        ),
      );
      if (i < 12) blueWork.push(...clockMarks(i, DIAL_RADIUS * .699, dialY, .572 - ELIZABETH_DIAL_RECESS).map(turn));
    }
    // Shared display pose. The advertised hand lengths include the counterweights.
    // The opal panes are extruded from `front` to `front + .009`; the hands sit
    // on that glazed face (not on the recessed backing plane), and the hub
    // overlaps both hands so the whole train reads as one assembly.
    blueWork.push(
      turn(elizabethClockHand(4.2 * ELIZABETH_METRES, .013, .062, TAU * 43 / 60, .568 - ELIZABETH_DIAL_RECESS)),
      turn(elizabethClockHand(2.7 * ELIZABETH_METRES, .023, .045, TAU * (5 + 43 / 60) / 12, .566 - ELIZABETH_DIAL_RECESS)),
      turn(cylinder(.023, .023, .021, 0, 0, 0, 16).rotateX(Math.PI / 2)
        .translate(0, dialY, .568 - ELIZABETH_DIAL_RECESS)),
    );
  }
  for (const geometry of [...glazing.panes, ...glazing.leading]) geometry.dispose();
  const parapetGableMesh = bunch(ctx, brightStone, parapetGables, 'facade', dialMove);
  if (parapetGableMesh) {
    parapetGableMesh.name = 'elizabeth-tower:c05-parapet-gable-cresting';
    parapetGableMesh.userData = { gableCount: 36, gablesPerFace: 9, gableBase: 4.956, gableApex: 5.006 };
  }
  const clockCornerBase = bunch(ctx, brightStone, clockCornerStone, 'facade', dialMove);
  if (clockCornerBase) clockCornerBase.name = 'elizabeth-tower:c05-clock-corner-pinnacle-bases';
  const clockCornerGoldMesh = bunch(ctx, gold, clockCornerGold, 'facade', dialMove, 'accent');
  if (clockCornerGoldMesh) {
    clockCornerGoldMesh.name = 'elizabeth-tower:c05-clock-corner-gold-finials';
    clockCornerGoldMesh.userData = { finialCount: 4, finialTop: 5.079 };
  }
  const blindArcadeMesh = bunch(ctx, recess, blindArcade, 'facade', dialMove);
  if (blindArcadeMesh) {
    blindArcadeMesh.name = 'elizabeth-tower:c04-clock-stage-blind-arcade';
    blindArcadeMesh.userData = { archCount: 44, archesPerFace: 11, bandBottom: 3.922, bandTop: 3.958 };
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
      fourGlyph: 'IIII',
      minuteTicksPerFace: 60,
      coarseMinuteTicksPerFace: 12,
      minuteRingRadii: [.789, .816, .887, .957, .993],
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
      const opening = pointed(.116, 5.14, 5.94, 6.075);
      belfryStone.push(
        turn(frameWithHole(wall, opening, .050).translate(x, 0, .447)),
        turn(box(.012, .83, .022, x + .065, 5.58, .504)),
        turn(bar([x - .055, 5.82, .504], [x, 6.00, .504], .010)),
        turn(bar([x + .055, 5.82, .504], [x, 6.00, .504], .010)),
        turn(bar([x, 5.87, .502], [x, 5.45, .502], .012)),
      );
      // Each cusped opening carries a crocketed stone gable, as on the
      // restored belfry lights. These sit below the gilded eave frieze.
      const gable: Plan[] = [[x - .052, 6.060], [x + .052, 6.060], [x, 6.158]];
      belfryStone.push(
        turn(relief(gable, .014).translate(0, 0, .480)),
        turn(sphere(.0085, x, 6.104, .496, 6, 4)),
      );
      for (let slat = 0; slat < 12; slat++) {
        belfryLouvers.push(turn(new THREE.BoxGeometry(.107, .018, .045).rotateX(-.40)
          .translate(x, 5.16 + slat * .063, .414)));
      }
    }
    // A dark, unmodelled bell-chamber interior lies behind the louvres; it
    // stops the thin screen from showing sky through the open gable heads.
    belfryLouvers.push(turn(box(.88, .98, .012, 0, 5.52, .365)));
  }
  const alignBelfry = (parts: THREE.BufferGeometry[]) => parts.map((part) =>
    part.translate(0, -5.03, 0).scale(1, .38, 1).translate(0, 4.87, 0));
  const belfry = bunch(ctx, brightStone, alignBelfry(belfryStone), 'structure', belfryMove);
  if (belfry) {
    belfry.name = 'elizabeth-tower:c06-lancet-stone-screen';
    belfry.userData = {
      screenThickness: .050,
      screenThicknessMetres: +(.050 * 12.43).toFixed(2),
      openingWidth: .116,
      openingCount: 24,
      openingsPerFace: 6,
      gableCount: 24,
      gablesPerFace: 6,
      gableBase: 6.06,
      gableApex: 6.158,
    };
  }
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
    galvanisedCastIronRoof,
    [...squareLoft(lowerRoofRings), ...squareLoft(upperSpireRings)],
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
      lowerSlopeRings: lowerRoofRings.length,
      spireSlopeRings: upperSpireRings.length,
    };
  }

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
  // The inner glazed lantern (floor plate, 24 lancets and top plate) spans
  // between the two anchored plate rings; it previously hovered .0405u above
  // the lower plate and stopped .0588u below the upper plate.
  const lanternBottom = lanternBase;
  const lanternWidth = 2.7 * ELIZABETH_METRES;
  const lanternTop = lanternRoof;
  const lanternFrame: THREE.BufferGeometry[] = [
    box(.56, .035, .56, 0, lanternBase, 0),
    box(.545, .026, .545, 0, lanternRoof, 0),
    box(.245, .024, .245, 0, lanternBottom, 0),
    box(.237, .021, .237, 0, lanternTop, 0),
  ];
  const lanternGlow: THREE.BufferGeometry[] = [];
  const tileLines: THREE.BufferGeometry[] = [];
  const lanternLancetXs = [-2.5, -1.5, -.5, .5, 1.5, 2.5].map((i) => i * .030);
  let lowerHipCrocketCount = 0;
  let cornerCrocketCount = 0;
  let cornerFinialCount = 0;
  let spireLucarneCount = 0;
  // The upper cast-iron spire carries its own smaller gabled lucarnes, in
  // four descending rows (4/4/3/2 per face on this regularised count). They
  // run from just above the eave gallery to about 2/3 of the spire height;
  // the source photographs show the same dense field on all four faces.
  const spireLucarneRows: Array<[number, number[]]> = [
    [6.385, [-.158, -.053, .053, .158]],
    [6.525, [-.128, -.043, .043, .128]],
    [6.660, [-.085, 0, .085]],
    [6.800, [-.050, .050]],
  ];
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
    // The lower cast-iron roof has gilded leaf crockets climbing all four hips.
    // They are absent from the otherwise smooth hip ribs of the previous model.
    for (let i = 0; i < lowerRoofRings.length - 1; i++) {
      const [ya, wa] = lowerRoofRings[i];
      const [yb, wb] = lowerRoofRings[i + 1];
      const [midY, midW] = [(ya + yb) / 2, (wa + wb) / 2];
      goldTrim.push(turn(new THREE.OctahedronGeometry(.0105, 0)
        .scale(.72, 1.42, .72)
        .translate(midW / 2 + .005, midY, midW / 2 + .005)));
      lowerHipCrocketCount++;
    }
    const [cx, cz] = rotate([0.495, 0.495], a);
    goldTrim.push(
      cylinder(.023, .012, .17, cx, 5.40, cz, 8),
      cylinder(.011, .004, .14, cx, 5.57, cz, 6),
      sphere(.011, cx, 5.72, cz, 8, 5),
    );
    const signX = Math.sign(cx);
    const signZ = Math.sign(cz);
    for (const y of [5.435, 5.485, 5.535, 5.585, 5.635]) {
      goldTrim.push(sphere(.0085, cx + signX * .014, y, cz + signZ * .014, 6, 4));
      cornerCrocketCount++;
    }
    // Crocketed corner standards terminate in a three-dimensional gilded cross,
    // echoing the fleur-de-lis/rod standards visible at the roof corners.
    goldTrim.push(
      bar([cx, 5.686, cz], [cx, 5.786, cz], .0065, .0065),
      bar([cx - .035, 5.745, cz], [cx + .035, 5.745, cz], .0055, .0055),
      bar([cx, 5.745, cz - .035], [cx, 5.745, cz + .035], .0055, .0055),
    );
    cornerFinialCount++;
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
    for (const [dy, xs] of spireLucarneRows) {
      const dz = widthAt(dy, upperSpireRings) / 2;
      for (const dx of xs) {
        const opening = pointed(.025, -.020, .013, .032);
        const profile = pointed(.040, -.030, .016, .050);
        goldTrim.push(turn(frameWithHole(profile, opening, .010).translate(dx, dy, dz + .018)));
        lucarneDark.push(turn(relief(opening, .009).translate(dx, dy, dz + .014)),
          turn(new THREE.ConeGeometry(.042, .040, 4).rotateY(Math.PI / 4).translate(dx, dy + .028, dz - .012)));
        spireLucarneCount++;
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
    // The restored Ayrton Light is an open, many-light Gothic lantern. Six
    // narrow opal lancets per face with gilded cusped surrounds replace the
    // three broad white panels that read as a modern window.
    for (const x of lanternLancetXs) {
      const glazing = pointed(.022, lanternBottom + .021, lanternTop - .07, lanternTop - .023);
      lanternGlow.push(turn(relief(glazing, .008).translate(x, 0, lanternWidth * .47)));
      const surround = pointed(.031, lanternBottom + .021, lanternTop - .07, lanternTop - .023);
      goldTrim.push(turn(frameWithHole(surround, glazing, .008).translate(x, 0, lanternWidth * .47 + .003)));
    }
  }

  // ------------------------------------------------------------------------
  // 2022 restoration polychromy: Minton-green heraldic shields alternate with
  // gilded plaques on the lower-roof frieze and again around the spire foot.
  // Both friezes are framed by pierced gold iron cresting, and four thin gold
  // standards rise from the angles of the Ayrton lantern.
  // ------------------------------------------------------------------------
  const eaveGreen: THREE.BufferGeometry[] = [];
  const spireGreen: THREE.BufferGeometry[] = [];
  const eaveRed: THREE.BufferGeometry[] = [];
  const shieldPlan = (w: number, h: number): Plan[] => [
    [-w * .5, h * .5], [w * .5, h * .5], [w * .52, -h * .04], [w * .30, -h * .32],
    [0, -h * .5], [-w * .30, -h * .32], [-w * .52, -h * .04],
  ];
  goldTrim.push(box(1.058, .036, 1.058, 0, 5.300, 0));
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * .142;
      const inner = shieldPlan(.040, .050);
      eaveGreen.push(turn(relief(inner, .008).translate(x, 5.300, .532)));
      goldTrim.push(turn(frameWithHole(shieldPlan(.051, .061), inner, .006).translate(x, 5.300, .530)));
    }
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * .142;
      goldTrim.push(
        turn(box(.045, .045, .008, x, 5.300, .532)),
        turn(sphere(.0065, x, 5.300, .541, 6, 4)),
      );
    }
    for (const x of [-.445, .445]) {
      eaveRed.push(turn(new THREE.CylinderGeometry(.019, .019, .007, 18)
        .rotateX(Math.PI / 2).translate(x, 5.300, .533)));
      goldTrim.push(
        turn(new THREE.TorusGeometry(.021, .003, 5, 20).translate(x, 5.300, .536)),
        turn(new THREE.TorusGeometry(.010, .0025, 5, 14).translate(x, 5.300, .538)),
      );
    }
  }
  goldTrim.push(box(.558, .024, .558, 0, 6.302, 0));
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * .060;
      const inner = shieldPlan(.024, .031);
      spireGreen.push(turn(relief(inner, .006).translate(x, 6.302, .283)));
      goldTrim.push(turn(frameWithHole(shieldPlan(.031, .038), inner, .005).translate(x, 6.302, .281)));
    }
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * .060;
      goldTrim.push(
        turn(box(.028, .028, .006, x, 6.302, .283)),
        turn(sphere(.005, x, 6.302, .289, 6, 4)),
      );
    }
  }
  let eaveCrestingPosts = 0;
  let spireCrestingPosts = 0;
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    const posts = 14;
    const span = .91;
    for (let i = 0; i < posts; i++) {
      const x = -span / 2 + span * i / (posts - 1);
      goldTrim.push(
        turn(bar([x, 5.318, .500], [x, 5.392, .500], .0030, .0030)),
        turn(sphere(.0055, x, 5.397, .500, 6, 4)),
      );
      eaveCrestingPosts++;
    }
    goldTrim.push(turn(box(span + .014, .0035, .0045, 0, 5.392, .500)));
    for (let i = 0; i < posts - 1; i++) {
      const x0 = -span / 2 + span * i / (posts - 1);
      const x1 = -span / 2 + span * (i + 1) / (posts - 1);
      goldTrim.push(
        turn(bar([x0, 5.323, .500], [x1, 5.385, .500], .0022, .0022)),
        turn(bar([x1, 5.323, .500], [x0, 5.385, .500], .0022, .0022)),
      );
    }
    const spirePosts = 8;
    const spireSpan = .47;
    for (let i = 0; i < spirePosts; i++) {
      const x = -spireSpan / 2 + spireSpan * i / (spirePosts - 1);
      goldTrim.push(
        turn(bar([x, 6.320, .283], [x, 6.376, .283], .0026, .0026)),
        turn(sphere(.0045, x, 6.380, .283, 6, 4)),
      );
      spireCrestingPosts++;
    }
    goldTrim.push(turn(box(spireSpan + .012, .0030, .0040, 0, 6.376, .283)));
    for (let i = 0; i < spirePosts - 1; i++) {
      const x0 = -spireSpan / 2 + spireSpan * i / (spirePosts - 1);
      const x1 = -spireSpan / 2 + spireSpan * (i + 1) / (spirePosts - 1);
      goldTrim.push(
        turn(bar([x0, 6.324, .283], [x1, 6.372, .283], .0020, .0020)),
        turn(bar([x1, 6.324, .283], [x0, 6.372, .283], .0020, .0020)),
      );
    }
  }
  let lanternCornerPinnacles = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * .272;
      const z = sz * .272;
      goldTrim.push(
        cylinder(.008, .005, .055, x, 6.285, z, 8),
        bar([x, 6.335, z], [x, 6.690, z], .0062, .0062),
        sphere(.010, x, 6.630, z, 8, 5),
        bar([x - .034, 6.655, z], [x + .034, 6.655, z], .0045, .0045),
        bar([x, 6.655, z - .034], [x, 6.655, z + .034], .0045, .0045),
        new THREE.ConeGeometry(.010, .055, 6).translate(x, 6.705, z),
      );
      lanternCornerPinnacles++;
    }
  }
  const crownGilt = bunch(ctx, gold, goldTrim, 'crown', crownMove, 'accent');
  if (crownGilt) {
    crownGilt.name = 'elizabeth-tower:c08-gilded-crown-cresting';
    crownGilt.userData = {
      lowerHipCrocketCount,
      cornerCrocketCount,
      cornerFinialCount,
      lanternLancetFrameCount: lanternLancetXs.length * CARDINALS.length,
      eaveCrestingPosts,
      eaveCrestingPostsPerFace: eaveCrestingPosts / CARDINALS.length,
      eaveCrestingXBracesPerFace: 13,
      spireCrestingPosts,
      spireCrestingPostsPerFace: spireCrestingPosts / CARDINALS.length,
      spireCrestingXBracesPerFace: 7,
      lanternCornerPinnacles,
      eaveGoldPlaqueCount: 20,
      spireGoldPlaqueCount: 12,
      spireLucarneCount,
      spireLucarnePerFace: spireLucarneCount / CARDINALS.length,
      spireLucarneRows: spireLucarneRows.length,
    };
  }
  const eaveGreenMesh = bunch(ctx, mintonGreen, eaveGreen, 'crown', crownMove, 'accent');
  if (eaveGreenMesh) {
    eaveGreenMesh.name = 'elizabeth-tower:c09-lower-eave-minton-shields';
    eaveGreenMesh.userData = { shieldCount: 24, shieldsPerFace: 6, friezeY: 5.300 };
  }
  const spireGreenMesh = bunch(ctx, mintonGreen, spireGreen, 'crown', crownMove, 'accent');
  if (spireGreenMesh) {
    spireGreenMesh.name = 'elizabeth-tower:c09-spire-base-minton-shields';
    spireGreenMesh.userData = { shieldCount: 16, shieldsPerFace: 4, friezeY: 6.302 };
  }
  const eaveRedMesh = bunch(ctx, red, eaveRed, 'crown', crownMove, 'accent');
  if (eaveRedMesh) {
    eaveRedMesh.name = 'elizabeth-tower:c09-lower-eave-red-roundels';
    eaveRedMesh.userData = { roundelCount: 8, roundelsPerFace: 2, friezeY: 5.300 };
  }
  const lucarneDarkMesh = bunch(ctx, recess, lucarneDark, 'crown', crownMove, 'recess');
  if (lucarneDarkMesh) {
    lucarneDarkMesh.name = 'elizabeth-tower:c08-roof-lucarnes-and-plate-joints';
    lucarneDarkMesh.userData = {
      lowerLucarneCount: 44,
      lowerLucarnesPerFace: 11,
      spireLucarneCount,
      spireLucarnesPerFace: spireLucarneCount / CARDINALS.length,
      spireLucarneRows: spireLucarneRows.length,
    };
  }
  bunch(ctx, recess, tileLines, 'crown', crownMove, 'recess');
  const ayrton = bunch(ctx, castIron, lanternFrame, 'crown', crownMove);
  if (ayrton) ayrton.name = 'elizabeth-tower:c07-ayrton-frame';
  const ayrtonGlazing = bunch(ctx, ayrtonLight, lanternGlow, 'crown', crownMove, 'glazing');
  if (ayrtonGlazing) {
    ayrtonGlazing.name = 'elizabeth-tower:c07-ayrton-glazing';
    ayrtonGlazing.userData = {
      lancetCount: lanternLancetXs.length * CARDINALS.length,
      lancetsPerFace: lanternLancetXs.length,
    };
  }
}
