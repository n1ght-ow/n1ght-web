import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  gridSurface,
  lathe,
  relief,
  rotate,
  semicircularArch,
  sphere,
  stone,
  variation,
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

export function buildPisaTower(ctx: ArchitectureBuilderContext) {
  // Warm Carrara cream marble + Pisan San Giuliano pale-gray bichrome stone banding.
  const marble = stone(ctx, 0xe2dacb, 0.48, 0.0, 'marble');
  const brightMarble = stone(ctx, 0xf0e9dc, 0.42, 0.0, 'marble');
  const bichromeGray = stone(ctx, 0xa89f92, 0.64, 0.0, 'marble');
  const galleryCore = stone(ctx, 0xb8afa0, 0.82, 0.0, 'masonry');
  const basinStone = stone(ctx, 0x999184, 0.90, 0.0, 'masonry');
  const shadow = stone(ctx, 0x4b433b, 0.86, 0.0, 'masonry');
  const bronze = stone(ctx, 0x786048, 0.34, 0.84, 'bronze');

  // Smooth continuous centerline spline: authentic 3.97° lean on lower floors, gently curving back
  // toward ~2.85° near the belfry (historic medieval builders' vertical correction), with ZERO floor shear!
  const baseTilt = THREE.MathUtils.degToRad(3.97);
  const tiltAt = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - 2.6) / 4.6, 0, 1);
    return baseTilt * (1 - 0.28 * t * t);
  };
  // Integrate x(y) smoothly using midpoint Simpson-like steps so every floor locks seamlessly onto the one below.
  const centerXAt = (y: number): number => {
    const steps = 16;
    const dy = y / steps;
    let x = 0;
    for (let i = 0; i < steps; i++) {
      const ym = (i + 0.5) * dy;
      x -= Math.sin(tiltAt(ym)) * dy;
    }
    return x;
  };
  const leanPart = (g: THREE.BufferGeometry, yRef: number) => {
    const angle = tiltAt(yRef);
    const cx = centerXAt(yRef);
    return g
      .translate(0, -yRef, 0)
      .rotateZ(angle)
      .translate(cx, yRef, 0);
  };

  // 1. Sunken circular marble Catino basin surrounding the tower's foundation (base sinks cleanly inside!).
  const catinoOuter = 1.48;
  const catinoInner = 1.18;
  const catinoRing = (rOut: number, rIn: number, y: number, h: number) => {
    const segs = 64;
    const outer: Plan[] = Array.from({ length: segs }, (_, i) => [
      Math.cos((i * TAU) / segs) * rOut,
      Math.sin((i * TAU) / segs) * rOut,
    ]);
    const inner: Plan[] = Array.from({ length: segs }, (_, i) => [
      Math.cos(((segs - i) * TAU) / segs) * rIn,
      Math.sin(((segs - i) * TAU) / segs) * rIn,
    ]);
    return footprint([...outer, ...inner], y, h);
  };
  bunch(
    ctx,
    basinStone,
    [
      cylinder(catinoOuter + 0.08, catinoOuter + 0.06, 0.05, 0, 0, 0, 64),
      catinoRing(catinoOuter, catinoInner, 0.05, 0.13),
      cylinder(catinoInner + 0.02, catinoInner + 0.02, 0.04, 0, 0.04, 0, 64),
    ],
    'foundation',
  );

  // 2. Ground Story (y = 0.02..1.38): Solid drum with Pisan bichrome banding, 15 blind semicircular arches,
  // diamond marble lozenges, engaged columns & South entrance doorway with carved tympanum lunette.
  const baseMid = 0.70;
  const baseBody: THREE.BufferGeometry[] = [
    cylinder(0.97, 0.96, 1.32, 0, 0.02, 0, 72),
    cylinder(1.03, 1.01, 0.08, 0, 1.28, 0, 72),
    cylinder(1.05, 1.03, 0.055, 0, 1.35, 0, 72),
  ];
  const baseBands: THREE.BufferGeometry[] = [
    cylinder(0.978, 0.976, 0.04, 0, 0.36, 0, 64),
    cylinder(0.975, 0.973, 0.04, 0, 0.64, 0, 64),
    cylinder(0.972, 0.97, 0.04, 0, 0.92, 0, 64),
  ];
  const basePilasters: THREE.BufferGeometry[] = [];
  const baseInlays: THREE.BufferGeometry[] = [];
  const baseDark: THREE.BufferGeometry[] = [];

  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 15;
    const ap = ((i + 0.5) * TAU) / 15;
    const placeBay = (g: THREE.BufferGeometry) => g.translate(0, 0, 0.955).rotateY(ap);
    const placeCol = (g: THREE.BufferGeometry) => g.translate(0, 0, 0.972).rotateY(a);

    // 15 engaged half-columns with Classical Corinthian capitals & bases
    basePilasters.push(
      placeCol(cylinder(0.036, 0.032, 0.88, 0, 0.16, 0, 10)),
      placeCol(box(0.092, 0.045, 0.085, 0, 0.16, 0)),
      placeCol(cylinder(0.034, 0.052, 0.06, 0, 1.02, 0, 10)),
    );
    // Solid blind semicircular arch framing each bay (spandrel cleanly fills the space!)
    const bayW = (TAU * 0.96) / 15;
    const blindSpandrel = frameWithHole(
      [
        [-bayW * 0.52, 1.04],
        [bayW * 0.52, 1.04],
        [bayW * 0.52, 1.28],
        [-bayW * 0.52, 1.28],
      ],
      semicircularArch(bayW * 0.72, 0.02, 1.04, 0, 10),
      0.048,
    );
    basePilasters.push(placeBay(blindSpandrel));

    if (i === 0) {
      // Sculpted main entrance portal with deep rectangular doorway & dark tympanum arch
      baseDark.push(placeBay(box(0.20, 0.56, 0.04, 0, 0.44, -0.008)));
      baseDark.push(placeBay(relief(semicircularArch(0.24, 0.02, 0.74, 0, 10), 0.025)));
      basePilasters.push(placeBay(box(0.28, 0.045, 0.065, 0, 0.73, 0.012)));
    } else {
      // Iconic Pisan recessed marble diamond lozenge inside each blind arch!
      const diamond: Plan[] = [
        [0, 0.66],
        [0.092, 0.79],
        [0, 0.92],
        [-0.092, 0.79],
      ];
      baseInlays.push(placeBay(relief(diamond, 0.022).translate(0, 0, 0.008)));
      // Inner recessed dark diamond frame
      const innerDiamond: Plan[] = [
        [0, 0.71],
        [0.056, 0.79],
        [0, 0.87],
        [-0.056, 0.79],
      ];
      baseDark.push(placeBay(relief(innerDiamond, 0.026).translate(0, 0, 0.012)));
    }
  }
  const baseMove: Point = [0, 0.08, 0];
  bunch(ctx, marble, baseBody.map((g) => leanPart(g, baseMid)), 'structure', baseMove);
  bunch(ctx, bichromeGray, [...baseBands, ...baseInlays].map((g) => leanPart(g, baseMid)), 'facade', baseMove);
  bunch(ctx, brightMarble, basePilasters.map((g) => leanPart(g, baseMid)), 'facade', baseMove);
  bunch(ctx, shadow, baseDark.map((g) => leanPart(g, baseMid)), 'facade', baseMove, 'recess');

  // 3. Six Open 30-Column Romanesque Loggias (y = 1.38..5.94, 0.76 each):
  // Complete solid spandrel arcades above semicircular arches (no empty corner holes!) + bichrome inner drum.
  const floorH = 0.76;
  for (let floor = 0; floor < 6; floor++) {
    const y0 = 1.38 + floor * floorH;
    const yMid = y0 + floorH * 0.5;
    const move: Point = [0, 0.28 + floor * 0.27, 0];
    const slant = (g: THREE.BufferGeometry) => leanPart(g, yMid);

    const drums: THREE.BufferGeometry[] = [
      // Balcony walkway slab
      cylinder(1.02, 1.02, 0.065, 0, y0, 0, 72),
      // Projecting upper gallery cornice & frieze
      cylinder(1.015, 1.035, 0.048, 0, y0 + floorH - 0.085, 0, 72),
      cylinder(1.045, 1.02, 0.042, 0, y0 + floorH - 0.04, 0, 72),
    ];
    const innerCore: THREE.BufferGeometry[] = [
      cylinder(0.755, 0.748, floorH, 0, y0, 0, 64),
    ];
    const innerBands: THREE.BufferGeometry[] = [
      cylinder(0.762, 0.76, 0.032, 0, y0 + floorH * 0.34, 0, 56),
      cylinder(0.76, 0.758, 0.032, 0, y0 + floorH * 0.66, 0, 56),
    ];
    const arcadeCols: THREE.BufferGeometry[] = [];
    const spandrels: THREE.BufferGeometry[] = [];

    const colR = 0.935;
    const bayW = (TAU * colR) / 30;
    const archSpan = bayW * 0.76;
    const spandrelTemplate = frameWithHole(
      [
        [-bayW * 0.53, 0.565],
        [bayW * 0.53, 0.565],
        [bayW * 0.53, 0.69],
        [-bayW * 0.53, 0.69],
      ],
      semicircularArch(archSpan, 0.008, 0.565, 0, 10),
      0.088,
    );

    for (let bay = 0; bay < 30; bay++) {
      const a = (bay * TAU) / 30;
      const ap = ((bay + 0.5) * TAU) / 30;
      const [cx, cz] = rotate([0, colR], a);
      arcadeCols.push(
        cylinder(0.038, 0.032, 0.042, cx, y0 + 0.062, cz, 10),
        cylinder(0.029, 0.025, 0.435, cx, y0 + 0.10, cz, 10),
        cylinder(0.027, 0.044, 0.045, cx, y0 + 0.53, cz, 10),
      );
      spandrels.push(spandrelTemplate.clone().translate(0, y0, colR - 0.044).rotateY(ap));
    }
    spandrelTemplate.dispose();

    bunch(ctx, marble, drums.map(slant), 'structure', move);
    bunch(ctx, galleryCore, innerCore.map(slant), 'structure', move);
    bunch(ctx, bichromeGray, innerBands.map(slant), 'facade', move);
    bunch(ctx, brightMarble, [...arcadeCols, ...spandrels].map(slant), 'facade', move);
    // Small recessed arched stairwell doorway on inner core
    bunch(
      ctx,
      shadow,
      [
        slant(
          relief(semicircularArch(0.13, 0.24, 0.07, 0, 8), 0.018)
            .translate(0, y0, 0.752)
            .rotateY(floor * 0.92 + 0.4),
        ),
      ],
      'facade',
      move,
      'recess',
    );
  }

  // 4. Belfry Chamber (y = 5.94..7.14): Narrower circular drum (r = 0.72) with 12 bays alternating
  // 6 OPEN BELL ARCHES and 6 BLIND NICHES (exact authentic Pisa belfry rhythm!) + 7 graduated bronze bells + parapet!
  const belfryY = 5.94;
  const belfryMid = 6.52;
  const belfryLift: Point = [0, 2.35, 0];
  const bSlant = (g: THREE.BufferGeometry) => leanPart(g, belfryMid);

  const belfryStone: THREE.BufferGeometry[] = [
    // Stepped transition walkway & belfry base plinth
    cylinder(0.95, 0.95, 0.06, 0, belfryY, 0, 64),
    cylinder(0.79, 0.78, 0.11, 0, belfryY + 0.05, 0, 64),
    // Upper crowning entablature & cornice
    cylinder(0.79, 0.81, 0.065, 0, belfryY + 0.96, 0, 64),
    cylinder(0.83, 0.80, 0.055, 0, belfryY + 1.02, 0, 64),
    // Rooftop marble parapet balustrade ring
    catinoRing(0.79, 0.72, belfryY + 1.07, 0.11),
  ];
  const belfryBlind: THREE.BufferGeometry[] = [];
  const belfryBayW = (TAU * 0.73) / 12;

  for (let bay = 0; bay < 12; bay++) {
    const a = (bay * TAU) / 12;
    const ap = ((bay + 0.5) * TAU) / 12;
    const [px, pz] = rotate([0, 0.73], a);
    // Heavy coupled belfry piers
    belfryStone.push(
      cylinder(0.058, 0.048, 0.78, px, belfryY + 0.15, pz, 12),
      cylinder(0.052, 0.072, 0.055, px, belfryY + 0.90, pz, 12),
    );
    // Solid spandrel above each belfry arch
    const bSpandrel = frameWithHole(
      [
        [-belfryBayW * 0.54, belfryY + 0.76],
        [belfryBayW * 0.54, belfryY + 0.76],
        [belfryBayW * 0.54, belfryY + 0.98],
        [-belfryBayW * 0.54, belfryY + 0.98],
      ],
      semicircularArch(belfryBayW * 0.72, 0.01, belfryY + 0.76, 0, 10),
      0.11,
    );
    belfryStone.push(bSpandrel.translate(0, 0, 0.675).rotateY(ap));

    // Alternate bays (odd) are recessed blind marble walls; even bays are OPEN bell arches!
    if (bay % 2 === 1) {
      belfryBlind.push(box(belfryBayW * 0.74, 0.64, 0.06, 0, belfryY + 0.47, 0.69).rotateY(ap));
    }
  }

  // 7 Graduated Historical Bronze Bells suspended cleanly inside the belfry arches
  const bellTemplate = lathe(
    [
      [0.145, 0],
      [0.14, 0.03],
      [0.105, 0.08],
      [0.068, 0.19],
      [0.048, 0.23],
      [0.02, 0.245],
    ],
    0,
    0,
    0,
    28,
  );
  const bells: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const bayIdx = i < 6 ? i * 2 : 0; // 6 bells in the 6 open arches + 7th small bell set slightly inward
    const a = ((bayIdx + 0.5) * TAU) / 12 + (i === 6 ? 0.22 : 0);
    const rBell = i === 6 ? 0.30 : 0.50;
    const scale = 1.0 - i * 0.068;
    bells.push(
      bellTemplate
        .clone()
        .scale(scale, scale, scale)
        .translate(0, belfryY + 0.42 + (1 - scale) * 0.14, rBell)
        .rotateY(a),
    );
    // Bell timber yoke & clapper
    belfryStone.push(box(0.032, 0.032, 0.24, 0, belfryY + 0.68, rBell).rotateY(a));
    bells.push(sphere(0.022 * scale, 0, belfryY + 0.41, rBell, 8, 6).rotateY(a));
  }
  bellTemplate.dispose();

  bunch(ctx, brightMarble, belfryStone.map(bSlant), 'crown', belfryLift);
  bunch(ctx, galleryCore, belfryBlind.map(bSlant), 'crown', belfryLift);
  bunch(ctx, bronze, bells.map(bSlant), 'crown', belfryLift, 'recess');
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
  const size = 0.0112;
  const mark = (start: Plan, end: Plan) => {
    const pt = ([x, y]: Plan): Point => [
      Math.sin(a) * radius + Math.cos(a) * x * size + Math.sin(a) * y * size,
      height + Math.cos(a) * radius - Math.sin(a) * x * size + Math.cos(a) * y * size,
      z,
    ];
    return bar(pt(start), pt(end), 0.0026, 0.0042);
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

export function buildElizabethTower(ctx: ArchitectureBuilderContext) {
  // Authentic honey-gold Anston limestone, restored 2022 Prussian-blue dial metalwork, 24k gold leaf, dark cast-iron spire.
  const stonework = stone(ctx, 0xc3ae87, 0.82, 0.0, 'masonry');
  const brightStone = stone(ctx, 0xd6c39c, 0.74, 0.0, 'masonry');
  const plinthStone = stone(ctx, 0x94846c, 0.88, 0.0, 'masonry');
  const recess = stone(ctx, 0x2c2b28, 0.78, 0.0, 'masonry');
  const castIron = stone(ctx, 0x353d42, 0.42, 0.70, 'wroughtIron');
  const gold = stone(ctx, 0xe6b84c, 0.20, 0.94, 'gildedMetal');
  const enamel = ctx.registerNightGlow(stone(ctx, 0xf2f0e4, 0.22, 0.0, 'glazedCeramic'), 0xcde0f8, 0.92, 0.04);
  const prussianBlue = stone(ctx, 0x1a3c69, 0.28, 0.72, 'wroughtIron');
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
    const body = [box(0.94, h, 0.94, 0, y0 + h / 2, 0)];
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
      for (let b = 0; b <= bayCount; b++) {
        const bx = -span / 2 + b * bayW;
        // Continuous vertical limestone mullion rib
        ribs.push(turn(box(0.024, h, 0.042, bx, y0 + h / 2, 0.478)));
        if (b < bayCount) {
          const cx = bx + bayW / 2;
          // Recessed narrow Gothic lancet light + upper tracery cusps (2 vertical lights per bay)
          recessed.push(turn(box(bayW * 0.56, h * 0.62, 0.016, cx, y0 + h * 0.46, 0.47)));
          ribs.push(
            turn(box(0.011, h * 0.68, 0.024, cx, y0 + h * 0.46, 0.482)),
            // Transom horizontal Gothic tracery bar mid-way & quatrefoil spandrel panel below cornice
            turn(box(bayW * 0.85, 0.022, 0.028, cx, y0 + h * 0.48, 0.482)),
            turn(box(bayW * 0.85, 0.026, 0.028, cx, y0 + h * 0.78, 0.482)),
          );
        }
      }
      // Crisp Gothic stringcourse cornice band between sections
      ribs.push(
        turn(box(0.98, 0.036, 0.068, 0, y0 + h - 0.014, 0.482)),
        turn(box(1.00, 0.022, 0.075, 0, y0 + h - 0.048, 0.484)),
      );
    }
    bunch(ctx, stonework, body, 'structure', move);
    bunch(ctx, brightStone, ribs, 'facade', move);
    bunch(ctx, recess, recessed, 'facade', move, 'recess');
  }

  // 2. Corbelled Overhang + Gilded Royal Shields & Latin Inscription Band beneath Clock Stage (y = 3.76..3.94).
  const dialY = 4.46; // 55m dial center on 96m tower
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
    box(1.06, 1.14, 1.06, 0, dialY, 0),
    box(1.13, 0.065, 1.13, 0, dialY - 0.56, 0),
    box(1.14, 0.07, 1.14, 0, dialY + 0.57, 0),
  ];
  const dials: THREE.BufferGeometry[] = [];
  const goldFrames: THREE.BufferGeometry[] = [];
  const blueWork: THREE.BufferGeometry[] = [];

  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    // Square Gothic recessed clock housing + corner spandrel gilding
    clockCore.push(turn(box(0.84, 0.84, 0.06, 0, dialY, 0.54)));
    for (const sx of [-0.31, 0.31]) {
      for (const sy of [-0.31, 0.31]) {
        goldFrames.push(turn(box(0.16, 0.16, 0.03, sx, dialY + sy, 0.562)));
      }
    }
    // Flanking Gothic pinnacle pilasters on both sides of each clock face
    for (const sx of [-0.46, 0.46]) {
      goldFrames.push(turn(box(0.048, 1.04, 0.06, sx, dialY, 0.54)));
      goldFrames.push(turn(cylinder(0.032, 0.008, 0.14, sx, dialY + 0.52, 0.55, 8)));
    }
    // Opal-glass illuminated clock face disk (r = 0.286)
    dials.push(
      turn(
        cylinder(0.286, 0.286, 0.02, 0, 0, 0, 64)
          .rotateX(Math.PI / 2)
          .translate(0, dialY, 0.568),
      ),
    );
    // Gilded outer Gothic bezel rings
    goldFrames.push(
      turn(new THREE.TorusGeometry(0.305, 0.018, 8, 64).translate(0, dialY, 0.582)),
      turn(new THREE.TorusGeometry(0.282, 0.008, 7, 64).translate(0, dialY, 0.592)),
    );
    // Prussian-blue ironwork chapter rings, radial leaded-glass mullions, 60 minute ticks & Roman numerals!
    for (const r of [0.105, 0.184, 0.254]) {
      blueWork.push(turn(new THREE.TorusGeometry(r, 0.003, 5, 60).translate(0, dialY, 0.586)));
    }
    for (let s = 0; s < 24; s++) {
      const ra = (s * TAU) / 24;
      blueWork.push(turn(box(0.0036, 0.155, 0.003, 0, 0.112, 0).rotateZ(ra).translate(0, dialY, 0.586)));
    }
    for (let i = 0; i < 60; i++) {
      const p = (i * TAU) / 60;
      blueWork.push(
        turn(
          box(0.0042, i % 5 === 0 ? 0.024 : 0.01, 0.0035, 0, 0.258, 0)
            .rotateZ(-p)
            .translate(0, dialY, 0.589),
        ),
      );
      if (i < 12) blueWork.push(...clockMarks(i, 0.228, dialY, 0.592).map(turn));
    }
    // Ornate Victorian Gothic pierced hands (10:10 iconic watchmaker symmetry: slender minute + broad spade hour!)
    const minAng = Math.PI / 3; // 10 min
    const hrAng = -Math.PI / 3; // 10 hr
    blueWork.push(
      turn(bar([0, dialY, 0.606], [Math.sin(minAng) * 0.242, dialY + Math.cos(minAng) * 0.242, 0.606], 0.012, 0.01)),
      turn(bar([0, dialY, 0.606], [-Math.sin(minAng) * 0.05, dialY - Math.cos(minAng) * 0.05, 0.606], 0.016, 0.01)),
      turn(bar([0, dialY, 0.608], [Math.sin(hrAng) * 0.158, dialY + Math.cos(hrAng) * 0.158, 0.608], 0.020, 0.01)),
      // Ornate diamond spade near hour hand tip
      turn(
        new THREE.OctahedronGeometry(0.022, 0)
          .scale(0.85, 1.35, 0.35)
          .rotateZ(-hrAng)
          .translate(Math.sin(hrAng) * 0.112, dialY + Math.cos(hrAng) * 0.112, 0.61),
      ),
    );
    goldFrames.push(
      turn(
        cylinder(0.022, 0.022, 0.014, 0, 0, 0, 16)
          .rotateX(Math.PI / 2)
          .translate(0, dialY, 0.608),
      ),
    );
  }
  bunch(ctx, stonework, clockCore, 'structure', dialMove);
  bunch(ctx, enamel, dials, 'facade', dialMove, 'glazing');
  bunch(ctx, gold, goldFrames, 'facade', dialMove, 'accent');
  bunch(ctx, prussianBlue, blueWork, 'facade', dialMove, 'recess');

  // 4. Belfry Stage (y = 5.04..6.16): Triple pointed Gothic lancet arches per face with acoustic cast-iron louvers behind!
  const belfryMove: Point = [0, 1.88, 0];
  const belfryStone: THREE.BufferGeometry[] = [
    box(0.98, 0.08, 0.98, 0, 6.14, 0),
    box(1.04, 0.045, 1.04, 0, 6.19, 0),
  ];
  const belfryLouvers: THREE.BufferGeometry[] = [];
  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    // 4 vertical Gothic stone piers framing 3 tall lancet arches per face
    for (const px of [-0.44, -0.15, 0.15, 0.44]) {
      belfryStone.push(turn(box(0.072, 1.08, 0.095, px, 5.58, 0.445)));
    }
    // 3 pointed Gothic lancet arch heads across the top of the belfry bays
    for (const ax of [-0.295, 0, 0.295]) {
      const archHead = frameWithHole(
        [
          [-0.145, 5.82],
          [0.145, 5.82],
          [0.145, 6.10],
          [-0.145, 6.10],
        ],
        pointed(0.22, 5.80, 5.92, 6.07),
        0.075,
      );
      belfryStone.push(turn(archHead.translate(ax, 0, 0.41)));
    }
    // Slatted acoustic iron louvers recessed behind the arches
    for (let s = 0; s < 14; s++) {
      belfryLouvers.push(
        turn(
          box(0.84, 0.032, 0.06, 0, 0, 0)
            .rotateX(-0.44)
            .translate(0, 5.10 + s * 0.072, 0.39),
        ),
      );
    }
  }
  bunch(ctx, brightStone, belfryStone, 'structure', belfryMove);
  bunch(ctx, castIron, belfryLouvers, 'facade', belfryMove, 'recess');

  // 5. Authentic TWO-STAGE CAST-IRON SPIRE ROOF (y = 6.20..7.72):
  // Stage A: Lower steep concave slate-gray cast-iron roof studded with 3 rows of gilded Gothic dormer windows (lucarnes)
  //          + 4 tall Gothic corner pinnacle spires!
  // Stage B: Glowing open-arched Ayrton Light lantern gallery (y = 6.96..7.16)!
  // Stage C: Slender upper concave spire + gilded orb & cross finial (y = 7.16..7.72)!
  const crownMove: Point = [0, 2.34, 0];
  const lowerRoofRings: Array<[number, number]> = [
    [6.20, 0.96],
    [6.34, 0.84],
    [6.56, 0.63],
    [6.78, 0.44],
    [6.96, 0.32],
  ];
  const upperSpireRings: Array<[number, number]> = [
    [7.16, 0.29],
    [7.32, 0.16],
    [7.48, 0.075],
    [7.62, 0.025],
  ];
  bunch(
    ctx,
    castIron,
    [...squareLoft(lowerRoofRings), ...squareLoft(upperSpireRings)],
    'crown',
    crownMove,
    'recess',
  );

  const goldTrim: THREE.BufferGeometry[] = [
    // Lantern floor & cornice caps
    box(0.35, 0.036, 0.35, 0, 6.96, 0),
    box(0.34, 0.036, 0.34, 0, 7.16, 0),
    // Final orb & Gothic cross finial at 96m peak
    cylinder(0.022, 0.008, 0.12, 0, 7.60, 0, 10),
    sphere(0.024, 0, 7.66, 0, 10, 8),
    box(0.068, 0.012, 0.012, 0, 7.705, 0),
    box(0.012, 0.065, 0.012, 0, 7.715, 0),
  ];
  const lucarneDark: THREE.BufferGeometry[] = [];
  const lanternGlow: THREE.BufferGeometry[] = [
    cylinder(0.105, 0.105, 0.16, 0, 6.98, 0, 16),
  ];

  for (const a of CARDINALS) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    // Gilded hip-ridge ribs running along all 4 diagonal roof hips
    for (const rings of [lowerRoofRings, upperSpireRings]) {
      for (let i = 0; i < rings.length - 1; i++) {
        const [ya, wa] = rings[i];
        const [yb, wb] = rings[i + 1];
        const [xa, za] = rotate([wa / 2, wa / 2], a);
        const [xb, zb] = rotate([wb / 2, wb / 2], a);
        goldTrim.push(bar([xa, ya, za], [xb, yb, zb], 0.015));
      }
    }
    // 4 Tall Gothic Corner Pinnacle Turrets flanking the lower spire!
    const [cx, cz] = rotate([0.495, 0.495], a);
    goldTrim.push(
      cylinder(0.068, 0.056, 0.28, cx, 6.12, cz, 8),
      cylinder(0.062, 0.014, 0.26, cx, 6.40, cz, 8),
      cylinder(0.014, 0.006, 0.10, cx, 6.66, cz, 6),
    );
    // 3 rows of gilded Gothic dormer windows (lucarnes) studding the steep cast-iron roof!
    const dormerRows: Array<[number, number, number[]]> = [
      [6.33, 0.42, [-0.20, 0, 0.20]],
      [6.55, 0.32, [-0.14, 0, 0.14]],
      [6.76, 0.23, [-0.08, 0.08]],
    ];
    for (const [dy, dz, xs] of dormerRows) {
      for (const dx of xs) {
        goldTrim.push(
          turn(box(0.054, 0.085, 0.055, dx, dy, dz)),
          turn(cylinder(0.036, 0.005, 0.065, dx, dy + 0.045, dz, 4).rotateY(Math.PI / 4)),
        );
        lucarneDark.push(turn(box(0.032, 0.052, 0.015, dx, dy - 0.005, dz + 0.025)));
      }
    }
    // Ayrton Light lantern colonnettes
    for (const lx of [-0.125, 0.125]) {
      goldTrim.push(turn(cylinder(0.014, 0.014, 0.18, lx, 6.97, 0.125, 8)));
    }
  }
  bunch(ctx, gold, goldTrim, 'crown', crownMove, 'accent');
  bunch(ctx, recess, lucarneDark, 'crown', crownMove, 'recess');
  bunch(ctx, ayrtonLight, lanternGlow, 'crown', crownMove, 'glazing');
}

export function buildSagradaFamilia(ctx: ArchitectureBuilderContext) {
  // Authentic Montjuïc warm sandstone (aged darker on older Nativity side, brighter honey-cream on newer 2026 central towers!).
  const nativityStone = stone(ctx, 0xa8947b, 0.90, 0.0, 'sandstone');
  const naveStone = stone(ctx, 0xc4ae91, 0.84, 0.0, 'masonry');
  const brightStone = stone(ctx, 0xdfd0b7, 0.76, 0.0, 'masonry');
  const whiteCeramic = stone(ctx, 0xf3eee3, 0.18, 0.0, 'glazedCeramic');
  const roofSlate = stone(ctx, 0x7b7e72, 0.76, 0.0, 'masonry');
  const cypressGreen = stone(ctx, 0x3b694a, 0.42, 0.0, 'glazedCeramic');
  const towerRecess = ctx.registerNightGlow(stone(ctx, 0x31363c, 0.20, 0.10, 'architecturalGlass'), 0xf2be74, 0.42, 0);
  const stainedGlass = [0x3b4d54, 0x52453d, 0x454e4b].map((c) =>
    ctx.registerNightGlow(stone(ctx, c, 0.12, 0.10, 'architecturalGlass'), 0xf0bd72, 0.48, 0),
  );
  // Trencadís Venetian-glass mosaic pinnacle colors (gold, crimson, azure, emerald)
  const mosaic = [0xd6a536, 0xa84130, 0x2f6c8e, 0x3f7b62].map((c) => stone(ctx, c, 0.16, 0.04, 'glazedCeramic'));
  const morningStarMat = ctx.registerNightGlow(stone(ctx, 0xf7f2df, 0.10, 0.14, 'architecturalGlass'), 0xffe49c, 1.35, 0.22);

  // 1. Basilica Plinth & Latin-Cross Main Body + 7-Chapel Apse
  const navePlan: Plan[] = [
    [-1.34, -1.52],
    [-1.18, -2.05],
    [-0.72, -2.44],
    [0, -2.62],
    [0.72, -2.44],
    [1.18, -2.05],
    [1.34, -1.52],
    [1.34, 2.26],
    [-1.34, 2.26],
  ];
  bunch(ctx, nativityStone, [box(5.04, 0.1, 5.74, 0, 0.05, -0.11)], 'foundation');
  bunch(
    ctx,
    naveStone,
    [
      footprint(navePlan, 0.1, 1.50),
      // Wide Transept arms spanning Nativity (+X) to Passion (-X)
      box(4.12, 1.66, 2.08, 0, 0.93, -0.18),
      // High Central Clerestory Nave volume
      box(1.62, 0.74, 4.10, 0, 1.88, -0.16),
      // Central Crossing Drum supporting Jesus Christ Tower
      box(1.58, 0.62, 1.58, 0, 2.18, -0.26),
    ],
    'structure',
  );

  // Double-tier sawtooth gabled clerestory nave roofs + colorful trencadís fruit-basket pinnacles!
  const roofGeos: THREE.BufferGeometry[] = [];
  const facadeTrims: THREE.BufferGeometry[] = [];
  const fruitPinnacles: THREE.BufferGeometry[][] = mosaic.map(() => []);
  const naveGlass: THREE.BufferGeometry[][] = [[], [], []];

  for (const sign of [-1, 1]) {
    for (let bay = 0; bay < 7; bay++) {
      const z = -1.48 + bay * 0.50;
      const a = (sign * Math.PI) / 2;
      const side = (g: THREE.BufferGeometry) => g.rotateY(a).translate(sign * 1.35, 0, z);
      const inner = pointed(0.28, 0.42, 1.24, 1.48);
      const outer = pointed(0.34, 0.38, 1.29, 1.56);
      naveGlass[bay % 3].push(side(relief(inner, 0.018)));
      facadeTrims.push(
        side(frameWithHole(outer, inner, 0.032)),
        side(box(0.02, 0.82, 0.034, 0, 0.84, 0.028)),
        // Clerestory rose & lancet upper window bay
        box(0.11, 1.66, 0.11, sign * 1.38, 0.96, z - 0.24),
        // Sawtooth triangular gable crown above each nave bay (signature Gaudí roofline!)
        relief(
          [
            [-0.22, 1.60],
            [0.22, 1.60],
            [0, 1.98],
          ],
          0.08,
        )
          .rotateY(a)
          .translate(sign * 1.33, 0, z),
        // Upper clerestory sawtooth gable
        relief(
          [
            [-0.21, 2.18],
            [0.21, 2.18],
            [0, 2.52],
          ],
          0.07,
        )
          .rotateY(a)
          .translate(sign * 0.80, 0, z),
      );
      // Colorful trencadís fruit-basket pinnacles topping every gable along the nave!
      fruitPinnacles[bay % mosaic.length].push(
        sphere(0.068, sign * 1.37, 2.04, z, 10, 8),
        sphere(0.062, sign * 0.82, 2.58, z, 10, 8),
      );
    }
  }

  // 7-Chapel Radial Apse (-Z) with tall slender Gothic-modernist pinnacles & flying buttresses
  for (let bay = 0; bay < 7; bay++) {
    const a = (Math.PI * bay) / 6;
    const x = 1.30 * Math.cos(a);
    const z = -1.48 - 1.12 * Math.sin(a);
    const rot = Math.atan2(x, -1.12 * Math.sin(a));
    const place = (g: THREE.BufferGeometry) => g.rotateY(rot).translate(x, 0, z);
    const win = pointed(0.20, 0.34, 1.14, 1.42);
    facadeTrims.push(
      place(frameWithHole(pointed(0.26, 0.30, 1.20, 1.50), win, 0.036)),
      place(box(0.018, 0.84, 0.022, 0, 0.82, 0.04)),
    );
    naveGlass[bay % 3].push(place(relief(win, 0.015)));
    // Tall slender radial apse pinnacle spires (authentic Gaudí crown around the Virgin Mary base!)
    const px = Math.cos(a + 0.14) * 1.42;
    const pz = -1.48 - Math.sin(a + 0.14) * 1.24;
    facadeTrims.push(
      cylinder(0.075, 0.052, 1.54, px, 0.14, pz, 10),
      cylinder(0.068, 0.010, 0.56, px, 1.68, pz, 8),
      bar([px, 1.48, pz], [Math.cos(a + 0.14) * 0.96, 2.02, -1.48 - Math.sin(a + 0.14) * 0.90], 0.06),
    );
    fruitPinnacles[bay % mosaic.length].push(sphere(0.048, px, 2.25, pz, 8, 6));
  }

  // Main pitched nave & transept roof slabs
  roofGeos.push(
    relief(
      [
        [-0.84, 2.20],
        [0.84, 2.20],
        [0, 2.60],
      ],
      3.96,
    ).translate(0, 0, -2.14),
    relief(
      [
        [-0.86, 1.92],
        [0.86, 1.92],
        [0, 2.34],
      ],
      3.92,
    )
      .rotateY(Math.PI / 2)
      .translate(-1.96, 0, -0.18),
  );
  bunch(ctx, roofSlate, roofGeos, 'structure', [0, 0.38, 0]);
  bunch(ctx, brightStone, facadeTrims, 'facade', [0, 0.45, 0]);
  for (const [i, batch] of naveGlass.entries()) bunch(ctx, stainedGlass[i], batch, 'facade', [0, 0.45, 0], 'glazing');
  for (const [i, batch] of fruitPinnacles.entries()) bunch(ctx, mosaic[i], batch, 'crown', [0, 0.65, 0], 'accent');

  // 2. NATIVITY FACADE (+X, East): Organic Gaudí cave-like triple portals + Green Cypress Tree of Life!
  {
    const face = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2).translate(2.07, 0, -0.18);
    const portals: THREE.BufferGeometry[] = [];
    const doors: THREE.BufferGeometry[] = [];
    const organicCarving: THREE.BufferGeometry[] = [];
    const cypress: THREE.BufferGeometry[] = [];

    for (const [i, x] of [-0.68, 0, 0.68].entries()) {
      const central = i === 1;
      const peak = central ? 1.88 : 1.38;
      const w = central ? 0.56 : 0.42;
      const inner = pointed(w, 0.14, peak * 0.62, peak - 0.18);
      doors.push(face(relief(inner, 0.025).translate(x, 0, 0.02)));
      portals.push(face(frameWithHole(pointed(w + 0.18, 0.10, peak * 0.68, peak + 0.12), inner, 0.11).translate(x, 0, 0.01)));
      // Cascading organic stalactite/floral stone relief framing each Nativity portal gable
      for (let n = 0; n < 12; n++) {
        const t = n / 11;
        for (const side of [-1, 1]) {
          const mx = x + side * (w * 0.62 + Math.sin(t * 7.5) * 0.032) * (1 - t ** 2.4);
          const mh = 0.28 + t * (peak - 0.08);
          const sz = 0.055 + variation(n * 19 + i * 13) * 0.038;
          organicCarving.push(
            face(new THREE.DodecahedronGeometry(sz, 0).scale(0.85, 1.45, 0.85).translate(mx, mh, 0.12)),
          );
        }
      }
      // Tall slender spire crown atop each of the 3 Nativity portal gables
      organicCarving.push(face(cylinder(0.065, 0.012, 0.42, x, peak + 0.06, 0.09, 8)));
    }
    // Iconic Green Ceramic Cypress Tree of Life rising above the central Charity Portal!
    cypress.push(
      face(
        lathe(
          [
            [0.082, 0],
            [0.098, 0.16],
            [0.086, 0.36],
            [0.055, 0.54],
            [0.012, 0.72],
          ],
          0,
          1.78,
          0.14,
          16,
        ),
      ),
    );
    const natMove: Point = [0.50, 0.56, 0];
    bunch(ctx, nativityStone, [...portals, ...organicCarving], 'facade', natMove);
    bunch(ctx, stainedGlass[0], doors, 'facade', natMove, 'recess');
    bunch(ctx, cypressGreen, cypress, 'facade', natMove, 'accent');
  }

  // 3. PASSION FACADE (-X, West): Stark Subirachs Portico with 6 leaning bone-like diagonal columns & crisp triangular pediment!
  {
    const face = (g: THREE.BufferGeometry) => g.rotateY(-Math.PI / 2).translate(-2.07, 0, -0.18);
    const starkStone: THREE.BufferGeometry[] = [];
    const doors: THREE.BufferGeometry[] = [];

    // 6 monumental leaning bone-like diagonal portico columns supporting a sharp inclined cornice!
    const colXs = [-0.94, -0.58, -0.22, 0.22, 0.58, 0.94];
    for (const cx of colXs) {
      starkStone.push(face(bar([cx * 1.04, 0.10, 0.44], [cx * 0.92, 1.58, 0.14], 0.082, 0.095)));
      // Diagonal upper rib struts fanning into the stark triangular pediment
      starkStone.push(face(bar([cx * 0.92, 1.54, 0.16], [cx * 0.62, 2.02, 0.06], 0.052, 0.06)));
    }
    // Sharp horizontal bone-beam lintel & bold triangular Subirachs pediment
    starkStone.push(
      face(box(2.14, 0.12, 0.24, 0, 1.58, 0.20)),
      face(bar([-1.08, 1.58, 0.26], [0, 2.28, 0.14], 0.092, 0.12)),
      face(bar([1.08, 1.58, 0.26], [0, 2.28, 0.14], 0.092, 0.12)),
    );
    for (const x of [-0.62, 0, 0.62]) {
      doors.push(face(box(0.36, 0.92, 0.04, x, 0.60, 0.02)));
    }
    const pasMove: Point = [-0.50, 0.56, 0];
    bunch(ctx, brightStone, starkStone, 'facade', pasMove);
    bunch(ctx, stainedGlass[1], doors, 'facade', pasMove, 'recess');
  }

  // 4. EIGHT APOSTLE BELL TOWERS (4 Nativity + 4 Passion):
  // Square base transitioning smoothly into parabolic circular honeycomb profile, dense horizontal acoustic louver slots,
  // and vibrant Venetian-glass spherical-miter finials!
  const buildApostleTower = (x: number, z: number, yStart: number, yTop: number, rBase: number, idx: number, isNativity: boolean) => {
    const h = yTop - yStart;
    const segs = 12;
    const body = gridSurface(segs, 32, (u, v) => {
      const a = -v * TAU;
      // Smooth square-to-circle cross section transition (square near bottom u=0, circular ribbed cone above u=0.28!)
      const sqBlend = Math.max(0, 1 - u * 3.2);
      const rParabolic = rBase * Math.pow(1 - u * 0.72, 0.78);
      const sqR = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const fluting = 1 + (1 - sqBlend) * 0.045 * Math.cos(a * 12);
      const r = rParabolic * THREE.MathUtils.lerp(fluting, Math.min(sqR, 1.24), sqBlend);
      return [x + r * Math.cos(a), yStart + u * h, z + r * Math.sin(a)];
    });

    const louvers: THREE.BufferGeometry[] = [];
    const ribs: THREE.BufferGeometry[] = [];
    // Dense horizontal acoustic louver bands perforating all 8 Apostle towers (signature honeycomb texture!)
    for (let row = 2; row < 14; row++) {
      const u = row / 15;
      const ry = yStart + u * h;
      const r = rBase * Math.pow(1 - u * 0.72, 0.78);
      for (let k = 0; k < 8; k++) {
        const a = (k * TAU) / 8;
        louvers.push(
          box(r * 0.42, 0.055, 0.024, 0, 0, 0)
            .translate(0, ry, r * 0.99)
            .rotateY(a)
            .translate(x, 0, z),
        );
      }
    }
    // Vertical stone ribs converging to pinnacle neck
    for (let k = 0; k < 8; k++) {
      const a = (k * TAU) / 8;
      ribs.push(
        bar(
          [x + Math.cos(a) * rBase * 0.96, yStart + h * 0.2, z + Math.sin(a) * rBase * 0.96],
          [x + Math.cos(a) * rBase * 0.38, yTop, z + Math.sin(a) * rBase * 0.38],
          0.02,
        ),
      );
    }

    const lift: Point = [x * 0.26, 0.85, z * 0.26];
    bunch(ctx, isNativity ? nativityStone : brightStone, [body], 'structure', lift);
    bunch(ctx, isNativity ? naveStone : whiteCeramic, ribs, 'facade', lift);
    bunch(ctx, towerRecess, louvers, 'facade', lift, 'recess');

    // Venetian-glass spherical-miter trencadís pinnacle finial (ball cluster + pointed bishop's miter!)
    const finial: THREE.BufferGeometry[] = [
      cylinder(rBase * 0.36, rBase * 0.28, 0.16, x, yTop - 0.02, z, 12),
      sphere(rBase * 0.44, x, yTop + 0.16, z, 12, 10),
      cylinder(rBase * 0.34, 0.015, 0.26, x, yTop + 0.28, z, 10),
    ];
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6;
      finial.push(sphere(rBase * 0.15, x + Math.cos(a) * rBase * 0.38, yTop + 0.14, z + Math.sin(a) * rBase * 0.38, 8, 6));
    }
    bunch(ctx, mosaic[idx % mosaic.length], finial, 'crown', [lift[0], lift[1] + 0.45, lift[2]], 'accent');
  };

  for (const sign of [-1, 1]) {
    const isNativity = sign === 1;
    for (let i = 0; i < 4; i++) {
      const isInner = i === 1 || i === 2;
      buildApostleTower(
        sign * 1.68,
        -1.18 + i * 0.67,
        1.10,
        isInner ? 5.26 : 4.78,
        isInner ? 0.31 : 0.285,
        i + (isNativity ? 0 : 2),
        isNativity,
      );
    }
  }

  // 5. SIX CENTRAL TOWERS (2026 Inauguration Architecture: 12-sided Hyperboloid Stone & Triangular Window Lattice!)
  const buildCentralTower = (
    x: number,
    z: number,
    yStart: number,
    yTop: number,
    rBase: number,
    kind: 'crossing' | 'mary' | 'evangelist',
    evangIdx = 0,
  ) => {
    const h = yTop - yStart;
    const sides = 12;
    const levels = 12;
    const radiusAt = (u: number) => rBase * Math.pow(1 - u * 0.64, 0.72);
    const body = gridSurface(levels, sides * 2, (u, v) => {
      const a = -v * TAU;
      const r = radiusAt(u) * (1 + 0.035 * Math.cos(a * sides));
      return [x + r * Math.cos(a), yStart + u * h, z + r * Math.sin(a)];
    });
    const ribs: THREE.BufferGeometry[] = [];
    const windows: THREE.BufferGeometry[] = [];
    for (let s = 0; s < sides; s++) {
      const a = (s * TAU) / sides;
      for (let i = 0; i < levels; i++) {
        const u0 = i / levels;
        const u1 = (i + 1) / levels;
        const r0 = radiusAt(u0) * 1.03;
        const r1 = radiusAt(u1) * 1.03;
        ribs.push(
          bar(
            [x + Math.cos(a) * r0, yStart + u0 * h, z + Math.sin(a) * r0],
            [x + Math.cos(a) * r1, yStart + u1 * h, z + Math.sin(a) * r1],
            0.022 + rBase * 0.032,
          ),
        );
        // Recessed narrow dark window apertures nestled cleanly behind the 12-sided hyperboloid stone ribs
        if (i >= 1 && i < levels - 1) {
          const rm = (r0 + r1) * 0.485;
          const ym = yStart + (u0 + u1) * 0.5 * h;
          const am = a + Math.PI / sides;
          windows.push(
            box(rBase * 0.17, (h / levels) * 0.48, 0.016, 0, 0, 0)
              .translate(0, ym, rm)
              .rotateY(am)
              .translate(x, 0, z),
          );
        }
      }
    }

    const lift: Point = [x * 0.24, kind === 'crossing' ? 1.38 : 1.15, z * 0.24];
    bunch(ctx, brightStone, [body], 'structure', lift);
    bunch(ctx, kind === 'mary' ? whiteCeramic : brightStone, ribs, 'facade', lift);
    bunch(ctx, towerRecess, windows, 'facade', lift, 'recess');

    const tipLift: Point = [lift[0], lift[1] + 0.52, lift[2]];
    if (kind === 'crossing') {
      // TOWER OF JESUS CHRIST (172.5m): Upper glazed lantern gallery + monumental 17m white ceramic/glass 4-ARMS 3D CROSS!
      const crossParts: THREE.BufferGeometry[] = [
        // Pedestal crown & panoramic glass lantern neck
        cylinder(rBase * 0.44, rBase * 0.34, 0.26, x, yTop - 0.04, z, 12),
        // Vertical 4-faced tapered cross shaft
        cylinder(0.088, 0.072, 0.64, x, yTop + 0.18, z, 8),
        // 4 monumental horizontal cross arms radiating symmetrically along +X, -X, +Z, -Z!
        box(0.56, 0.115, 0.11, x, yTop + 0.52, z),
        box(0.11, 0.115, 0.56, x, yTop + 0.52, z),
        // Flared terminal finials on all 4 arms + top apex
        sphere(0.072, x + 0.28, yTop + 0.52, z, 10, 8),
        sphere(0.072, x - 0.28, yTop + 0.52, z, 10, 8),
        sphere(0.072, x, yTop + 0.52, z + 0.28, 10, 8),
        sphere(0.072, x, yTop + 0.52, z - 0.28, 10, 8),
        sphere(0.072, x, yTop + 0.82, z, 10, 8),
      ];
      bunch(ctx, whiteCeramic, crossParts, 'crown', tipLift, 'accent');
    } else if (kind === 'mary') {
      // TOWER OF THE VIRGIN MARY (138m): Iconic luminous 12-POINTED GLASS MORNING STAR!
      const starParts: THREE.BufferGeometry[] = [
        new THREE.DodecahedronGeometry(0.10).translate(x, yTop + 0.22, z),
      ];
      const phi = (1 + Math.sqrt(5)) / 2;
      const up = new THREE.Vector3(0, 1, 0);
      for (const i of [-1, 1]) {
        for (const j of [-phi, phi]) {
          for (const ray of [
            [0, i, j],
            [i, j, 0],
            [j, 0, i],
          ]) {
            const dir = new THREE.Vector3(...ray).normalize();
            starParts.push(
              new THREE.ConeGeometry(0.068, 0.21, 5)
                .translate(0, 0.16, 0)
                .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir))
                .translate(x, yTop + 0.22, z),
            );
          }
        }
      }
      // Blue-white trencadís collar beneath the Morning Star
      bunch(ctx, mosaic[2], [cylinder(rBase * 0.46, rBase * 0.30, 0.16, x, yTop - 0.02, z, 12)], 'crown', tipLift, 'accent');
      bunch(ctx, morningStarMat, starParts, 'crown', tipLift, 'glazing');
    } else {
      // 4 EVANGELIST TOWERS (135m): Open Gospel Book pedestal + sculpted WINGED TETRAMORPH finials!
      const tetramorph: THREE.BufferGeometry[] = [
        cylinder(rBase * 0.42, rBase * 0.36, 0.12, x, yTop - 0.02, z, 12),
        // Open Gospel book pedestal
        box(0.20, 0.06, 0.15, x, yTop + 0.12, z),
        // Central sculpted figure torso (Angel / Lion / Ox / Eagle)
        cylinder(0.055, 0.042, 0.22, x, yTop + 0.15, z, 10),
        sphere(0.058, x, yTop + 0.38, z, 10, 8),
        // Sweeping outstretched sculpted wings on both sides!
        bar([x, yTop + 0.22, z], [x + 0.18 * (evangIdx % 2 === 0 ? 1 : -1), yTop + 0.44, z + 0.08], 0.04, 0.11),
        bar([x, yTop + 0.22, z], [x - 0.18 * (evangIdx % 2 === 0 ? 1 : -1), yTop + 0.44, z - 0.08], 0.04, 0.11),
      ];
      bunch(ctx, whiteCeramic, tetramorph, 'crown', tipLift, 'accent');
    }
  };

  // Tower of Jesus Christ (172.5m -> top of cross ≈ 8.20)
  buildCentralTower(0, -0.26, 2.38, 7.36, 0.56, 'crossing');
  // Tower of the Virgin Mary (138m -> star tip ≈ 6.56)
  buildCentralTower(0, -1.56, 1.96, 6.18, 0.41, 'mary');
  // Four Evangelist Towers (135m -> wing tips ≈ 6.38) + 4 radial stone sky-bridges linking them to Jesus Christ Tower!
  const evangCoords: Plan[] = [
    [-0.64, -0.96],
    [0.64, -0.96],
    [-0.64, 0.46],
    [0.64, 0.46],
  ];
  const bridges: THREE.BufferGeometry[] = [];
  for (const [idx, [ex, ez]] of evangCoords.entries()) {
    buildCentralTower(ex, ez, 2.08, 5.96, 0.37, 'evangelist', idx);
    bridges.push(bar([ex, 4.18, ez], [0, 4.18, -0.26], 0.14, 0.15));
  }
  bunch(ctx, brightStone, bridges, 'structure', [0, 1.18, 0]);

  // Glory Facade (+Z) emerging lower plinth construction massing (authentic 2026 state)
  bunch(
    ctx,
    naveStone,
    [box(2.04, 0.54, 0.30, 0, 0.37, 2.26), box(1.18, 0.52, 0.26, 0, 1.50, 2.24)],
    'facade',
    [0, 0.52, 0.32],
  );
}
