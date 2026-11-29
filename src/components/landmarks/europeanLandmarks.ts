import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  gridSurface,
  lathe,
  relief,
  rotate,
  shape,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

const TAU = 2 * Math.PI;
const angles = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];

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

function archFrame(outer: Plan[], inner: Plan[], depth: number) {
  const frame = shape(outer);
  frame.holes.push(shape(inner));
  return new THREE.ExtrudeGeometry(frame, { depth, bevelEnabled: false });
}

function archBand(span: number, spring: number, border: number, depth: number) {
  const outer = Array.from({ length: 17 }, (_, i): Plan => {
    const a = (i * Math.PI) / 16;
    return [(span + border) * Math.cos(a), spring + (span + border) * Math.sin(a)];
  });
  const inner = Array.from({ length: 17 }, (_, i): Plan => {
    const a = ((16 - i) * Math.PI) / 16;
    return [span * Math.cos(a), spring + span * Math.sin(a)];
  });
  return relief([...outer, ...inner], depth);
}

export function buildPisaTower(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xd6cfc2, 0.76);
  const white = stone(ctx, 0xe6ddd1, 0.69);
  const gray = stone(ctx, 0xb2a99c, 0.78);
  const galleryWall = stone(ctx, 0xa69d8e, 0.87);
  const shadow = stone(ctx, 0x554b40, 0.83);
  const bronze = stone(ctx, 0x615046, 0.59, 0.47);
  const lean = THREE.MathUtils.degToRad(3.97);
  const leanPart = (g: THREE.BufferGeometry, level: number) => {
    // Higher drums compensate for part of the original lean.
    const correction = 0.027 * Math.max(0, level - 4.7) ** 1.65;
    return g
      .translate(0, -level, 0)
      .rotateZ(lean * (1 - (0.48 * level) / 7.2))
      .translate(-level * Math.tan(lean) + correction, level, 0);
  };
  bunch(
    ctx,
    gray,
    [cylinder(1.21, 1.19, 0.078, 0, 0, 0, 80), cylinder(1.085, 1.064, 0.086, 0, 0.077, 0, 80)],
    'foundation',
  );
  const base = [
    cylinder(0.938, 0.923, 1.125, 0, 0.162, 0, 80),
    cylinder(1.0, 0.992, 0.073, 0, 0.162, 0, 80),
    cylinder(1.02, 1.02, 0.066, 0, 1.233, 0, 80),
    cylinder(1.04, 1.021, 0.075, 0, 1.29, 0, 80),
  ];
  const blind = [];
  const inlays = [];
  const pilasters = [];
  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 15;
    const place = (g: THREE.BufferGeometry) => g.translate(0, 0, 0.932).rotateY(a);
    pilasters.push(
      place(cylinder(0.037, 0.033, 0.83, -0.194, 0.237, 0.015, 12)),
      place(box(0.097, 0.041, 0.106, -0.194, 0.253, 0.018)),
      place(box(0.089, 0.052, 0.088, -0.194, 1.065, 0.015)),
    );
    blind.push(place(archBand(0.144, 0.904, 0.03, 0.036)));
    if (i !== 0) {
      const diamond: Plan[] = [[0, 0.67], [0.086, 0.77], [0, 0.87], [-0.086, 0.77]];
      inlays.push(place(relief(diamond, 0.014).translate(0, 0, 0.012)));
    }
    const inset = pointed(
      i === 0 ? 0.2 : 0.057,
      i === 0 ? 0.228 : 0.638,
      i === 0 ? 0.65 : 0.75,
      i === 0 ? 0.8 : 0.8,
    );
    blind.push(place(relief(inset, 0.008)));
  }
  const baseMove: Point = [0, 0.07, 0];
  bunch(ctx, galleryWall, inlays.map((g) => leanPart(g, 0.68)), 'facade', baseMove);
  bunch(
    ctx,
    marble,
    base.map((g) => leanPart(g, 0.68)),
    'structure',
    baseMove,
  );
  bunch(
    ctx,
    white,
    pilasters.map((g) => leanPart(g, 0.68)),
    'facade',
    baseMove,
  );
  bunch(
    ctx,
    gray,
    blind.map((g) => leanPart(g, 0.68)),
    'facade',
    baseMove,
  );

  for (let floor = 0; floor < 6; floor++) {
    const y = 1.35 + floor * 0.765;
    const move: Point = [0, 0.32 + floor * 0.29, 0];
    const drums = [
      cylinder(1.004, 1.004, 0.069, 0, y, 0, 72),
      cylinder(1.008, 1.018, 0.043, 0, y + 0.688, 0, 72),
      cylinder(1.023, 1.011, 0.036, 0, y + 0.728, 0, 72),
    ];
    const columns = [];
    const arches = [];
    for (let bay = 0; bay < 30; bay++) {
      const a = (bay * TAU) / 30;
      const ap = ((bay + 0.5) * TAU) / 30;
      const [x, z] = rotate([0, 0.904], a);
      columns.push(
        cylinder(0.031, 0.025, 0.49, x, y + 0.096, z, 10),
        cylinder(0.042, 0.037, 0.042, x, y + 0.069, z, 10),
        cylinder(0.027, 0.045, 0.044, x, y + 0.565, z, 10),
      );
      arches.push(archBand(0.069, 0.594, 0.03, 0.092).translate(0, y, 0.849).rotateY(ap));
    }
    const slant = (g: THREE.BufferGeometry) => leanPart(g, y + 0.38);
    bunch(ctx, marble, drums.map(slant), 'structure', move);
    bunch(
      ctx,
      galleryWall,
      [slant(cylinder(0.737, 0.728, 0.746, 0, y, 0, 72))],
      'structure',
      move,
      'glazing',
    );
    bunch(ctx, white, [...columns, ...arches].map(slant), 'facade', move);
    bunch(
      ctx,
      shadow,
      [
        slant(
          relief(pointed(0.131, 0.086, 0.38, 0.464), 0.009)
            .translate(0, y, 0.752)
            .rotateY(floor * 0.83 + 0.32),
        ),
      ],
      'facade',
      move,
      'recess',
    );
  }
  const y = 5.94;
  const crown: THREE.BufferGeometry[] = [
    cylinder(0.831, 0.825, 0.104, 0, y, 0, 64),
    cylinder(0.777, 0.777, 0.076, 0, 6.984, 0, 64),
    cylinder(0.823, 0.794, 0.063, 0, 7.04, 0, 64),
  ];
  for (let bay = 0; bay < 12; bay++) {
    const a = (bay * TAU) / 12;
    const [x, z] = rotate([0, 0.714], a);
    crown.push(
      cylinder(0.061, 0.049, 0.746, x, 6.021, z, 12),
      cylinder(0.057, 0.079, 0.049, x, 6.734, z, 12),
      archBand(0.141, 6.754, 0.049, 0.125)
        .translate(0, 0, 0.644)
        .rotateY(a + Math.PI / 12),
    );
  }
  const bell = lathe(
    [
      [0.16, 0],
      [0.154, 0.034],
      [0.114, 0.087],
      [0.074, 0.209],
      [0.055, 0.244],
      [0.022, 0.258],
    ],
    0,
    6.22,
    0,
    32,
  );
  const bells = [];
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7;
    const scale = 1 - i * 0.062;
    bells.push(bell.clone().translate(0, -6.478, 0).scale(scale, scale, scale)
      .translate(0, 6.56, 0.45).rotateY(a));
    crown.push(box(0.035, 0.035, 0.32, 0, 6.572, 0.56).rotateY(a));
    bells.push(cylinder(0.032 * scale, 0.013, 0.08 * scale, 0, 6.56 - 0.30 * scale, 0.45, 10).rotateY(a));
  }
  bell.dispose();
  const lift: Point = [0, 2.47, 0];
  bunch(
    ctx,
    white,
    crown.map((g) => leanPart(g, 6.51)),
    'crown',
    lift,
  );
  bunch(
    ctx,
    bronze,
    bells.map((g) => leanPart(g, 6.51)),
    'crown',
    lift,
    'recess',
  );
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
          const left = a[k].map((value, d) => THREE.MathUtils.lerp(value, b[k][d], u));
          const right = a[next].map((value, d) => THREE.MathUtils.lerp(value, b[next][d], u));
          return left.map((value, d) => THREE.MathUtils.lerp(value, right[d], v)) as Point;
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
  const size = 0.0106;
  const mark = (start: Plan, end: Plan) => {
    const point = ([x, y]: Plan): Point => [
      Math.sin(a) * radius + Math.cos(a) * x * size + Math.sin(a) * y * size,
      height + Math.cos(a) * radius - Math.sin(a) * x * size + Math.cos(a) * y * size,
      z,
    ];
    return bar(point(start), point(end), 0.0024, 0.004);
  };
  const marks = [];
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
  const stonework = stone(ctx, 0xb7a37e, 0.87);
  const trim = stone(ctx, 0xcbb58e, 0.71);
  const gray = stone(ctx, 0x8c7c62, 0.8);
  const recess = stone(ctx, 0x312f2c, 0.71);
  const lead = stone(ctx, 0x3c4241, 0.67, 0.31);
  const gold = stone(ctx, 0xc89e49, 0.51, 0.5);
  const enamel = ctx.registerNightGlow(stone(ctx, 0xe4e5d6, 0.43), 0xa8c6ed, 0.85, 0.015);
  const bluedIron = stone(ctx, 0x263c58, 0.48, 0.36);
  bunch(
    ctx,
    gray,
    [box(1.18, 0.07, 1.18, 0, 0.035, 0), box(1.06, 0.075, 1.06, 0, 0.103, 0)],
    'foundation',
  );
  for (let section = 0; section < 4; section++) {
    const y = 0.142 + section * 0.897;
    const height = 0.897;
    const move: Point = [0, 0.18 + section * 0.23, 0];
    const body = [box(0.932, height, 0.932, 0, y + height / 2, 0)];
    const piers = [];
    const windows = [];
    const traceries = [];
    for (const a of angles) {
      const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
      for (const x of [-0.446, 0.446]) {
        piers.push(turn(box(0.076, height + 0.01, 0.082, x, y + height / 2, 0.465)));
        piers.push(turn(box(0.119, 0.044, 0.106, x, y + 0.028, 0.463)));
      }
      for (const x of [-0.173, 0, 0.173]) {
        const at = y + 0.176;
        const opening = pointed(0.093, at, at + 0.395, at + 0.535);
        windows.push(turn(relief(opening, 0.017).translate(x, 0, 0.463)));
        traceries.push(
          turn(
            archFrame(pointed(0.137, at - 0.02, at + 0.419, at + 0.584), opening, 0.033).translate(
              x,
              0,
              0.481,
            ),
          ),
        );
        traceries.push(turn(box(0.01, 0.34, 0.02, x, at + 0.183, 0.504)));
      }
      piers.push(
        turn(box(0.947, 0.044, 0.066, 0, y + height - 0.008, 0.476)),
        turn(box(0.967, 0.027, 0.074, 0, y + height - 0.045, 0.475)),
      );
    }
    bunch(ctx, stonework, body, 'structure', move);
    bunch(ctx, trim, [...piers, ...traceries], 'facade', move);
    bunch(ctx, recess, windows, 'facade', move, 'recess');
  }

  const y = 4.453; // 55 m dial centre on the 96 m tower.
  bunch(ctx, stonework, [box(0.953, 0.141, 0.953, 0, y - 0.653, 0)], 'structure', [0, 1.39, 0]);
  const transition = [];
  for (const a of angles) {
    for (const x of [-0.347, -0.23, -0.115, 0, 0.115, 0.23, 0.347]) {
      transition.push(box(0.036, 0.088, 0.034, x, y - 0.657, 0.482).rotateY(a));
    }
    transition.push(box(1.016, 0.026, 0.056, 0, y - 0.615, 0.488).rotateY(a));
  }
  bunch(ctx, trim, transition, 'facade', [0, 1.39, 0]);
  const dials = [];
  const marks = [];
  const bezels = [];
  const goldwork = [];
  const panels = [];
  const movement: Point = [0, 1.58, 0];
  for (const a of angles) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(a);
    panels.push(turn(box(0.951, 1.18, 0.095, 0, y, 0.452)));
    panels.push(turn(box(0.742, 0.74, 0.053, 0, y, 0.516)));
    const ring = new THREE.TorusGeometry(0.303, 0.015, 8, 64).translate(0, y, 0.569);
    for (const radius of [0.106, 0.185, 0.252]) {
      marks.push(turn(new THREE.TorusGeometry(radius, 0.0024, 4, 60).translate(0, y, 0.576)));
    }
    for (let sector = 0; sector < 24; sector++) {
      const a = sector * TAU / 24;
      marks.push(turn(box(0.0035, 0.15, 0.003, 0, 0.115, 0).rotateZ(a).translate(0, y, 0.576)));
    }
    bezels.push(turn(ring), turn(new THREE.TorusGeometry(0.282, 0.007, 7, 64).translate(0, y, 0.584)));
    dials.push(
      turn(
        cylinder(0.28, 0.28, 0.021, 0, 0, 0, 64)
          .rotateX(Math.PI / 2)
          .translate(0, y, 0.552),
      ),
    );
    for (let i = 0; i < 60; i++) {
      const p = (i * TAU) / 60;
      marks.push(
        turn(
          box(0.004, i % 5 === 0 ? 0.023 : 0.01, 0.003, 0, 0.256, 0)
            .rotateZ(-p)
            .translate(0, y, 0.579),
        ),
      );
      if (i < 12) marks.push(...clockMarks(i, 0.226, y, 0.582).map(turn));
    }
    for (const [p, l, w] of [
      [Math.PI / 3, 0.201, 0.017],
      [-Math.PI / 3, 0.14, 0.021],
    ]) {
      const x = Math.sin(p) * l,
        h = Math.cos(p) * l;
      marks.push(turn(bar([0, y, 0.597], [x, y + h, 0.597], w, 0.011)));
    }
    marks.push(
      turn(
        cylinder(0.02, 0.02, 0.011, 0, 0, 0, 18)
          .rotateX(Math.PI / 2)
          .translate(0, y, 0.594),
      ),
    );
    for (const x of [-0.402, 0.402]) {
      goldwork.push(turn(box(0.031, 0.958, 0.044, x, y + 0.04, 0.556)));
      for (const h of [y - 0.52, y + 0.449, y + 0.53]) {
        goldwork.push(
          turn(new THREE.OctahedronGeometry(0.036).scale(0.69, 1, 0.45).translate(x, h, 0.592)),
        );
      }
    }
  }
  bunch(ctx, stonework, [box(0.86, 1.18, 0.86, 0, y, 0), ...panels], 'structure', movement);
  bunch(ctx, enamel, dials, 'facade', movement, 'glazing');
  bunch(ctx, gold, [...bezels, ...goldwork], 'facade', movement);
  bunch(ctx, bluedIron, marks, 'facade', movement, 'recess');
  bunch(
    ctx,
    trim,
    [
      box(1.092, 0.073, 1.092, 0, y - 0.581, 0),
      box(1.104, 0.072, 1.104, 0, y + 0.584, 0),
      box(0.958, 0.09, 0.958, 0, 6.14, 0),
    ],
    'structure',
    [0, 1.86, 0],
  );

  const louvres = [], belfryPiers = [];
  for (const a of angles) {
    for (const x of [-0.426, -0.141, 0.141, 0.426]) {
      belfryPiers.push(box(0.065, 1.06, 0.09, x, 5.59, 0.427).rotateY(a));
    }
    for (let slat = 0; slat < 13; slat++) {
      louvres.push(box(0.82, 0.035, 0.064, 0, 0, 0).rotateX(-0.42)
        .translate(0, 5.105 + slat * 0.078, 0.395).rotateY(a));
    }
  }
  bunch(ctx, trim, belfryPiers, 'structure', [0, 1.86, 0]);
  bunch(ctx, lead, louvres, 'facade', [0, 1.86, 0], 'recess');

  const roofRings: Array<[number, number]> = [
    [6.17, 0.939],
    [6.3, 0.85],
    [6.85, 0.42],
    [7.02, 0.316],
    [7.14, 0.291],
    [7.38, 0.116],
    [7.63, 0.032],
  ];
  bunch(ctx, lead, squareLoft(roofRings), 'crown', [0, 2.24, 0], 'recess');
  const metal = [];
  for (const a of angles) {
    for (let i = 0; i < roofRings.length - 1; i++) {
      const [ya, wa] = roofRings[i],
        [yb, wb] = roofRings[i + 1];
      const [xa, za] = rotate([wa / 2, wa / 2], a),
        [xb, zb] = rotate([wb / 2, wb / 2], a);
      metal.push(bar([xa, ya, za], [xb, yb, zb], 0.014));
    }
    const [x, z] = rotate([0.487, 0.487], a);
    metal.push(
      cylinder(0.073, 0.052, 0.221, x, 5.95, z, 8),
      cylinder(0.061, 0.017, 0.183, x, 6.145, z, 8),
      cylinder(0.017, 0.008, 0.086, x, 6.323, z, 7),
    );
  }
  metal.push(cylinder(0.026, 0.006, 0.142, 0, 7.59, 0, 10));
  bunch(ctx, gold, metal, 'crown', [0, 2.24, 0]);
}

export function buildSagradaFamilia(ctx: ArchitectureBuilderContext) {
  const masonry = stone(ctx, 0xb4a087, 0.91);
  const trims = stone(ctx, 0xd5bea0, 0.79);
  const aging = stone(ctx, 0x948573, 0.93);
  const upper = stone(ctx, 0xeee1ca, 0.77);
  const roof = stone(ctx, 0x858677, 0.8);
  const panes = [0x3b504a, 0x3b4b58, 0x5c463a].map((c) => stone(ctx, c, 0.4, 0.14));
  const mosaic = [0x8c4235, 0x527775, 0xd3a848].map((c) => stone(ctx, c, 0.45));
  const distant: Plan[] = [
    [-1.32, -1.54],
    [-1.17, -2.03],
    [-0.72, -2.41],
    [0, -2.59],
    [0.72, -2.41],
    [1.17, -2.03],
    [1.32, -1.54],
    [1.32, 2.28],
    [-1.32, 2.28],
  ];
  bunch(ctx, aging, [box(4.96, 0.1, 5.66, 0, 0.05, -0.11)], 'foundation');
  bunch(
    ctx,
    masonry,
    [
      footprint(distant, 0.1, 1.51),
      box(4.08, 1.62, 2.04, 0, 0.91, -0.18),
      box(2.1, 0.66, 4.18, 0, 1.66, -0.21),
      box(1.72, 0.63, 1.74, 0, 2.0, -0.29),
    ],
    'structure',
  );

  const lead = [];
  const columns = [];
  const interiorPanes: THREE.BufferGeometry[][] = [[], [], []];
  for (const sign of [-1, 1]) {
    for (let bay = 0; bay < 7; bay++) {
      const z = -1.52 + bay * 0.498;
      const a = (sign * Math.PI) / 2;
      const side = (g: THREE.BufferGeometry) => g.rotateY(a).translate(sign * 1.335, 0, z);
      const inner = pointed(0.258, 0.42, 1.28, 1.49);
      const outer = pointed(0.312, 0.382, 1.325, 1.565);
      interiorPanes[bay % 3].push(side(relief(inner, 0.015)));
      columns.push(side(archFrame(outer, inner, 0.027)), side(box(0.019, 0.801, 0.032, 0, 0.84, 0.028)));
      columns.push(
        box(0.12, 1.71, 0.103, sign * 1.37, 0.96, z - 0.235),
        cylinder(0.064, 0.041, 0.242, sign * 1.396, 1.83, z - 0.235, 8),
      );
    }
  }
  for (let bay = 0; bay < 7; bay++) {
    const a = (Math.PI * bay) / 6;
    const x = 1.28 * Math.cos(a);
    const z = -1.47 - 1.1 * Math.sin(a);
    const rotation = Math.atan2(x, -1.1 * Math.sin(a));
    const place = (g: THREE.BufferGeometry) => g.rotateY(rotation).translate(x, 0, z);
    const aperture = pointed(0.191, 0.32, 1.13, 1.4);
    columns.push(
      place(archFrame(pointed(0.249, 0.284, 1.19, 1.49), aperture, 0.034)),
      place(box(0.016, 0.85, 0.019, 0, 0.81, 0.041)),
    );
    interiorPanes[bay % 3].push(place(relief(aperture, 0.012)));
    const outset = a + 0.16;
    const vx = Math.cos(outset),
      vz = -Math.sin(outset);
    const buttressX = vx * 1.43,
      buttressZ = -1.47 + vz * 1.22;
    columns.push(
      cylinder(0.078, 0.056, 1.43, buttressX, 0.176, buttressZ, 10),
      cylinder(0.077, 0.009, 0.399, buttressX, 1.605, buttressZ, 9),
      bar([buttressX, 1.45, buttressZ], [vx * 1.02, 1.94, -1.47 + vz * 0.94], 0.065),
    );
  }
  const roofLoft = (w: number, depth: number, start: number, y: number) => [
    relief(
      [
        [-w / 2, y],
        [w / 2, y],
        [0, y + 0.39],
      ],
      depth,
    ).translate(0, 0, start),
    box(w + 0.09, 0.064, depth, 0, y + 0.013, start + depth / 2),
  ];
  lead.push(...roofLoft(2.02, 4.0, -2.21, 1.99));
  lead.push(
    ...roofLoft(1.8, 3.82, -1.91, 1.86).map((g) => g.rotateY(Math.PI / 2).translate(0, 0, -0.18)),
  );
  bunch(ctx, roof, lead, 'structure', [0, 0.38, 0]);
  bunch(ctx, trims, columns, 'facade', [0, 0.47, 0]);
  for (const [i, windows] of interiorPanes.entries())
    bunch(ctx, panes[i], windows, 'facade', [0, 0.47, 0], 'glazing');

  for (const sign of [-1, 1]) {
    const nativity = sign === 1;
    const a = (sign * Math.PI) / 2;
    const face = (g: THREE.BufferGeometry) => g.rotateY(a).translate(sign * 2.048, 0, -0.15);
    const framing = [];
    const doors = [];
    const ornament = [];
    for (const [i, x] of [-0.69, 0, 0.69].entries()) {
      const central = i === 1;
      const peak = central ? 1.69 : 1.29;
      const w = central ? 0.53 : 0.41;
      const inner = pointed(w, 0.155, peak * 0.68, peak - 0.13);
      doors.push(face(relief(inner, 0.021).translate(x, 0, 0.024)));
      framing.push(
        face(
          archFrame(pointed(w + 0.15, 0.108, peak * 0.73, peak), inner, 0.087).translate(x, 0, 0.013),
        ),
      );
      if (nativity) {
        for (let n = 0; n < 11; n++) {
          const t = n / 10;
          for (const side of [-1, 1]) {
            const mx = x + side * (w * 0.62 + Math.sin(t * 8.1) * 0.037) * (1 - t ** 3);
            const mh = 0.33 + t * (peak - 0.15);
            const size = 0.064 + variation(n * 19 + i * 14) * 0.043;
            ornament.push(
              face(
                new THREE.IcosahedronGeometry(size, 0).scale(0.82, 1.5, 0.89).translate(mx, mh, 0.103),
              ),
            );
          }
        }
      } else {
        for (const side of [-1, 1]) {
          framing.push(
            face(
              bar([x + side * w * 0.68, 0.16, 0.31], [x + side * w * 0.59, peak + 0.24, 0.034], 0.062),
            ),
          );
        }
      }
    }
    if (nativity) {
      ornament.push(
        face(
          lathe(
            [
              [0.071, 0],
              [0.069, 0.16],
              [0.08, 0.23],
              [0.054, 0.43],
              [0.011, 0.64],
            ],
            0,
            1.35,
            0.13,
            15,
          ),
        ),
      );
    } else {
      framing.push(
        face(bar([-1.04, 1.37, 0.29], [0, 2.08, 0.18], 0.074)),
        face(bar([0, 2.08, 0.18], [1.04, 1.37, 0.29], 0.074)),
      );
    }
    const display: Point = [sign * 0.47, 0.63, 0];
    bunch(ctx, trims, framing, 'facade', display);
    bunch(ctx, panes[sign === 1 ? 0 : 2], doors, 'facade', display, 'recess');
    bunch(ctx, aging, ornament, 'facade', display);
  }

  const spire = (
    x: number,
    z: number,
    y: number,
    top: number,
    radius: number,
    kind: 'apostle' | 'crossing' | 'mary' | 'evangelist',
    n: number,
  ) => {
    const h = top - y;
    const radial = kind === 'apostle'
      ? [1, 0.99, 0.96, 0.91, 0.84, 0.76, 0.67, 0.57, 0.43, 0.24]
      : [1, 0.97, 0.89, 0.8, 0.69, 0.57, 0.46, 0.35, 0.27, 0.18];
    const body = gridSurface(radial.length - 1, 36, (u, v) => {
      const r = radial[Math.round(u * (radial.length - 1))] * radius;
      const a = -v * TAU;
      return [
        x + r * Math.cos(a) * (1 + 0.055 * Math.cos(a * 9)),
        y + u * h,
        z + r * Math.sin(a) * (1 + 0.055 * Math.cos(a * 9)),
      ];
    });
    const ribs = [];
    const openings = [];
    for (let sector = 0; sector < 9; sector++) {
      const a = (sector * TAU) / 9;
      for (let i = 0; i < radial.length - 1; i++) {
        const course = h / (radial.length - 1);
        const p = (index: number): Point => [
          x + Math.sin(a) * radial[index] * radius * 1.028,
          y + index * course,
          z + Math.cos(a) * radial[index] * radius * 1.028,
        ];
        ribs.push(bar(p(i), p(i + 1), 0.018 + radius * 0.03));
        if (kind === 'apostle' ? i > 1 && i < 8 : i % 2 === 1 && i < 7) {
          const r = ((radius * (radial[i] + radial[i + 1])) / 2) * (1 + 0.055 * Math.cos((Math.PI / 2 - a) * 9));
          const aperture = pointed(radius * (kind === 'apostle' ? 0.24 : 0.138), -course * 0.35, course * 0.23, course * 0.4);
          openings.push(
            relief(aperture, 0.012)
              .rotateX(-Math.atan2(radius * (radial[i] - radial[i + 1]), course))
              .translate(0, y + (i + 0.53) * course, r)
              .rotateY(a)
              .translate(x, 0, z),
          );
        }
      }
    }
    const lift: Point = [x * 0.28, kind === 'apostle' ? 0.89 : 1.18, z * 0.28];
    bunch(ctx, kind === 'apostle' ? masonry : trims, [body], 'structure', lift);
    bunch(ctx, kind === 'apostle' ? aging : upper, ribs, 'facade', lift);
    bunch(ctx, panes[n % 3], openings, 'facade', lift, 'recess');
    const terminal = [];
    const tipLift: Point = [lift[0], lift[1] + 0.48, lift[2]];
    if (kind === 'apostle') {
      terminal.push(
        lathe(
          [
            [radius * 0.28, 0],
            [radius * 0.43, 0.09],
            [radius * 0.41, 0.17],
            [radius * 0.24, 0.23],
            [0.003, 0.3],
          ],
          x,
          top - 0.016,
          z,
          24,
        ),
      );
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        terminal.push(
          new THREE.OctahedronGeometry(radius * 0.151).translate(
            x + Math.cos(a) * radius * 0.31,
            top + 0.103,
            z + Math.sin(a) * radius * 0.31,
          ),
        );
      }
      bunch(ctx, mosaic[n % 3], terminal, 'crown', tipLift);
    } else if (kind === 'mary') {
      // Twelve pentagonal glass pyramids radiate from a dodecahedral core.
      const phi = (1 + Math.sqrt(5)) / 2;
      const up = new THREE.Vector3(0, 1, 0);
      for (const i of [-1, 1]) for (const j of [-phi, phi]) {
        for (const ray of [[0, i, j], [i, j, 0], [j, 0, i]]) {
          const direction = new THREE.Vector3(...ray).normalize();
          terminal.push(new THREE.ConeGeometry(0.062, 0.155, 5).translate(0, 0.12, 0)
            .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction)).translate(x, top + 0.16, z));
        }
      }
      terminal.push(new THREE.DodecahedronGeometry(0.076).translate(x, top + 0.16, z));
      bunch(ctx, upper, terminal, 'crown', tipLift);
    } else if (kind === 'crossing') {
      terminal.push(
        cylinder(0.068, 0.064, 0.472, x, top, z, 8),
        box(0.453, 0.097, 0.091, x, top + 0.304, z),
        box(0.091, 0.097, 0.453, x, top + 0.304, z),
      );
      for (const sign of [-1, 1]) {
        terminal.push(
          new THREE.OctahedronGeometry(0.071).translate(x + sign * 0.254, top + 0.304, z),
          new THREE.OctahedronGeometry(0.071).translate(x, top + 0.304, z + sign * 0.254),
        );
      }
      bunch(ctx, upper, terminal, 'crown', tipLift);
    } else {
      terminal.push(
        new THREE.OctahedronGeometry(0.113).scale(0.85, 1.18, 0.68).translate(x, top + 0.086, z),
      );
      bunch(ctx, upper, terminal, 'crown', tipLift);
    }
  };

  for (const sign of [-1, 1])
    for (let i = 0; i < 4; i++) {
      spire(sign * 1.67, -1.18 + i * 0.71, 0.96, i === 0 || i === 3 ? 4.83 : 5.25, 0.32, 'apostle', i);
    }
  for (const x of [-0.58, 0.58])
    for (const z of [-0.96, 0.52]) {
      spire(x, z, 2.08, 6.2, 0.364, 'evangelist', 1);
    }
  spire(0, -1.53, 1.91, 6.44, 0.385, 'mary', 1);
  spire(0, -0.26, 2.39, 7.82, 0.5, 'crossing', 1);
  const bridges = [];
  for (const x of [-0.58, 0.58]) for (const z of [-0.96, 0.52]) {
    bridges.push(bar([x, 4.10, z], [0, 4.10, -0.26], 0.145, 0.14));
  }
  bunch(ctx, trims, bridges, 'structure', [0, 1.18, 0]);
  bunch(
    ctx,
    aging,
    [box(1.98, 0.52, 0.28, 0, 0.36, 2.24), box(1.12, 0.5, 0.24, 0, 1.5, 2.21)],
    'facade',
    [0, 0.54, 0.32],
  );
}
