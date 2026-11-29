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
  shape,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

function pointedArch(width: number, height: number, base: number, x = 0): Plan[] {
  const left = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(x - width / 2, base + height * 0.52),
    new THREE.Vector2(x - width * 0.48, base + height * 0.78),
    new THREE.Vector2(x, base + height),
  );
  const right = left
    .getPoints(12)
    .slice(0, -1)
    .map((p) => [2 * x - p.x, p.y] as Plan)
    .reverse();
  return [
    [x - width / 2, base],
    ...left.getPoints(12).map((p) => [p.x, p.y] as Plan),
    ...right,
    [x + width / 2, base],
  ];
}

function openingFrame(outer: Plan[], inner: Plan[], depth: number) {
  const frame = shape(outer);
  frame.holes.push(shape(inner));
  return new THREE.ExtrudeGeometry(frame, { depth, bevelEnabled: false });
}

export function buildTajMahal(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xd8d0be, 0.68);
  const trim = stone(ctx, 0xe2d8c3, 0.55);
  const panel = stone(ctx, 0xb8a58c, 0.77);
  const inset = stone(ctx, 0x54463b, 0.79);
  const detailing = stone(ctx, 0x806556, 0.64);
  const bronze = stone(ctx, 0x856a43, 0.49, 0.56);
  bunch(ctx, panel, [box(6.66, 0.11, 6.66, 0, 0.055, 0)], 'foundation');
  bunch(ctx, marble, [box(6.42, 0.23, 6.42, 0, 0.221, 0)], 'foundation');
  bunch(ctx, trim, [box(6.48, 0.048, 6.48, 0, 0.343, 0)], 'foundation');

  const plan: Plan[] = [
    [-1.11, -1.57],
    [1.11, -1.57],
    [1.57, -1.11],
    [1.57, 1.11],
    [1.11, 1.57],
    [-1.11, 1.57],
    [-1.57, 1.11],
    [-1.57, -1.11],
  ];
  bunch(
    ctx,
    marble,
    [
      footprint(
        plan.map(([x, z]) => [x * 0.943, z * 0.943]),
        0.374,
        2.27,
      ),
    ],
    'structure',
  );
  bunch(
    ctx,
    trim,
    [
      footprint(
        plan.map(([x, z]) => [x * 1.026, z * 1.026]),
        0.365,
        0.115,
      ),
      footprint(
        plan.map(([x, z]) => [x * 1.028, z * 1.028]),
        2.56,
        0.095,
      ),
    ],
    'structure',
  );

  const walls = [];
  const recesses = [];
  const mouldings = [];
  const screens = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const orient = (g: THREE.BufferGeometry, z: number) => g.translate(0, 0, z).rotateY(a);
    const large = pointedArch(0.96, 1.82, 0.47);
    // Each pishtaq rises above the parapet and projects past the side bays.
    const portal = openingFrame(
      [[-0.73, 0.44], [0.73, 0.44], [0.73, 2.86], [-0.73, 2.86]],
      large, 0.17,
    );
    walls.push(orient(portal, 1.586));
    mouldings.push(orient(box(1.51, 0.046, 0.21, 0, 2.86, 0), 1.67));
    for (const x of [-0.69, 0.69]) {
      mouldings.push(orient(cylinder(0.038, 0.028, 0.225, x, 2.87, 0, 12), 1.70));
      screens.push(orient(box(0.019, 2.30, 0.013, x, 1.65, 0), 1.761));
    }
    walls.push(
      orient(
        openingFrame(
          [
            [-1.12, 0.44],
            [1.12, 0.44],
            [1.12, 2.58],
            [-1.12, 2.58],
          ],
          large,
          0.105,
        ),
        1.49,
      ),
    );
    recesses.push(orient(relief(large, 0.025), 1.523));
    mouldings.push(orient(openingFrame(pointedArch(1.08, 1.97, 0.44), large, 0.035), 1.598));
    mouldings.push(
      orient(
        openingFrame(
          [
            [-0.69, 0.432],
            [0.69, 0.432],
            [0.69, 2.55],
            [-0.69, 2.55],
          ],
          [
            [-0.643, 0.45],
            [0.643, 0.45],
            [0.643, 2.49],
            [-0.643, 2.49],
          ],
          0.028,
        ),
        1.76,
      ),
    );
    mouldings.push(
      orient(openingFrame(pointedArch(0.503, 0.88, 0.48), pointedArch(0.434, 0.8, 0.49), 0.053), 1.537),
    );
    for (const x of [-0.895, 0.895]) {
      for (const y of [0.49, 1.32]) {
        const nook = pointedArch(0.274, 0.61, y, x);
        recesses.push(orient(relief(nook, 0.017), 1.605));
        mouldings.push(orient(openingFrame(pointedArch(0.329, 0.68, y - 0.015, x), nook, 0.033), 1.61));
        for (const offset of [-0.073, 0, 0.073])
          screens.push(orient(box(0.01, 0.25, 0.015, x + offset, y + 0.154, 0), 1.635));
      }
      screens.push(orient(box(0.015, 1.92, 0.016, x * 0.775, 1.48, 0), 1.63));
    }
    for (const x of [-0.351, -0.238, -0.124, 0, 0.124, 0.238, 0.351]) {
      screens.push(orient(box(0.019, 0.27, 0.021, x, 1.55, 0), 1.588));
    }
  }
  for (let side = 0; side < 4; side++) {
    const a = Math.PI / 4 + (side * Math.PI) / 2;
    const orient = (g: THREE.BufferGeometry, z: number) => g.translate(0, 0, z).rotateY(a);
    const upper = pointedArch(0.34, 0.63, 1.26);
    walls.push(
      orient(
        openingFrame(
          [
            [-0.323, 0.445],
            [0.323, 0.445],
            [0.323, 2.56],
            [-0.323, 2.56],
          ],
          upper,
          0.055,
        ),
        1.858,
      ),
    );
    recesses.push(orient(relief(upper, 0.016), 1.883));
    mouldings.push(orient(openingFrame(pointedArch(0.408, 0.7, 1.24), upper, 0.023), 1.916));
  }
  bunch(ctx, marble, walls, 'facade', [0, 0.44, 0]);
  bunch(ctx, inset, recesses, 'facade', [0, 0.44, 0], 'recess');
  bunch(ctx, trim, mouldings, 'facade', [0, 0.44, 0]);
  bunch(ctx, detailing, screens, 'facade', [0, 0.44, 0], 'recess');

  const bulb: Plan[] = [
    [0.77, 0],
    [0.87, 0.13],
    [0.99, 0.31],
    [1.055, 0.55],
    [1.055, 0.71],
    [1.005, 0.91],
    [0.9, 1.08],
    [0.71, 1.25],
    [0.52, 1.39],
    [0.3, 1.55],
    [0.145, 1.68],
    [0.079, 1.76],
    [0.001, 1.8],
  ];
  bunch(
    ctx,
    marble,
    [cylinder(0.835, 0.82, 0.4, 0, 2.6, 0, 64), lathe(bulb, 0, 2.98, 0, 72)],
    'crown',
    [0, 1.63, 0],
  );
  bunch(
    ctx,
    trim,
    [
      cylinder(0.875, 0.862, 0.055, 0, 2.675, 0, 64),
      cylinder(0.852, 0.834, 0.076, 0, 2.935, 0, 64),
      lathe(
        [
          [0.151, 0],
          [0.16, 0.04],
          [0.118, 0.09],
          [0.052, 0.14],
        ],
        0,
        4.69,
        0,
      ),
    ],
    'crown',
    [0, 1.63, 0],
  );
  bunch(
    ctx,
    bronze,
    [
      cylinder(0.033, 0.015, 0.49, 0, 4.78, 0, 12),
      lathe(
        [
          [0.018, 0],
          [0.054, 0.04],
          [0.055, 0.072],
          [0.02, 0.12],
        ],
        0,
        4.88,
        0,
        18,
      ),
      lathe(
        [
          [0.019, 0],
          [0.039, 0.032],
          [0.012, 0.067],
        ],
        0,
        5.03,
        0,
        18,
      ),
    ],
    'crown',
    [0, 2.07, 0],
  );

  for (const x of [-1.08, 1.08])
    for (const z of [-1.08, 1.08]) {
      const legs = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        legs.push(
          cylinder(0.025, 0.021, 0.37, x + Math.cos(a) * 0.225, 2.68, z + Math.sin(a) * 0.225, 10),
        );
      }
      const cupola: Plan[] = bulb.map(([r, y]) => [r * 0.267, y * 0.245]);
      bunch(
        ctx,
        trim,
        [
          ...legs,
          cylinder(0.26, 0.25, 0.075, x, 2.6, z),
          cylinder(0.29, 0.25, 0.062, x, 3.02, z),
          lathe(cupola, x, 3.077, z, 36),
          cylinder(0.022, 0.008, 0.19, x, 3.48, z, 10),
        ],
        'crown',
        [x * 0.19, 1.05, z * 0.19],
      );
    }
  for (const x of [-2.86, 2.86])
    for (const z of [-2.86, 2.86]) {
      const segments: THREE.BufferGeometry[] = [
        cylinder(0.227, 0.199, 0.119, x, 0.365, z),
        cylinder(0.168, 0.123, 2.43, x, 0.48, z, 24),
      ];
      for (const [i, y] of [1.38, 2.14, 2.9].entries()) {
        const r = 0.219 - i * 0.012;
        segments.push(
          cylinder(r * 0.75, r, 0.059, x, y - 0.04, z),
          cylinder(r, r, 0.031, x, y + 0.02, z),
        );
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        segments.push(
          cylinder(0.018, 0.017, 0.238, x + Math.cos(a) * 0.118, 2.958, z + Math.sin(a) * 0.118, 8),
        );
      }
      segments.push(
        cylinder(0.158, 0.143, 0.055, x, 3.195, z),
        lathe(
          bulb.map(([r, y]) => [r * 0.137, y * 0.159]),
          x,
          3.246,
          z,
          32,
        ),
        cylinder(0.013, 0.005, 0.129, x, 3.492, z, 10),
      );
      bunch(ctx, trim, segments, 'structure', [x * 0.19, 0.33, z * 0.19]);
    }
}

export function buildGizaPyramid(ctx: ArchitectureBuilderContext) {
  const shells = [0xb89e7d, 0xbda282, 0xc1a98b, 0xb49979, 0xbea381].map((color) =>
    stone(ctx, color, 0.94),
  );
  const platform = stone(ctx, 0xa98c68, 0.97);
  const sandstone = stone(ctx, 0xa89078, 0.92);
  const granite = stone(ctx, 0x826e68, 0.83);
  const chamber = ctx.registerNightGlow(stone(ctx, 0x504036, 0.86), 0xe5a66b, 0.42, 0);
  const height = 3.89;
  const halfBase = (height * 230.3) / 138.5 / 2;
  const courses = 115;
  bunch(
    ctx,
    platform,
    [
      footprint(
        [
          [-3.67, -3.49],
          [3.35, -3.56],
          [3.62, -2.9],
          [3.71, 3.08],
          [3.19, 3.56],
          [-3.62, 3.48],
        ],
        0,
        0.071,
      ),
    ],
    'foundation',
  );
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const stoneCourses: THREE.BufferGeometry[][] = shells.map(() => []);
    for (let row = 0; row < courses; row++) {
      const t = row / courses;
      const ease = t + 0.0019 * Math.sin(row * 0.79) * Math.sin(t * Math.PI);
      const y = 0.067 + ease * height;
      const nextY = 0.067 + ((row + 1) / courses) * height;
      const h = Math.max(0.022, nextY - y);
      // The missing summit leaves a small, flat platform on the original incline.
      const span = halfBase * (1 - t * 138.5 / 146.5);
      const inner = 0.13 + 0.22 * (1 - t);
      const cornerInset = side % 2 === 0 ? 0 : Math.min(inner * 0.75, span * 0.42);
      const edge = span - cornerInset;
      let x = -edge;
      let n = 0;
      while (x < edge - 0.008) {
        const seed = row * 379 + n * 31 + side * 9157;
        const length = Math.min(edge - x, 0.1 + variation(seed) * 0.2);
        const joint = 0.0048 + variation(seed + 19) * 0.0028;
        const erosion = (variation(seed + 37) - 0.5) * 0.021;
        const tone = Math.floor(variation(seed + 81) * shells.length);
        const entrance = side === 0 && row >= 14 && row <= 21 &&
          Math.abs(x + length / 2 - 0.22) < 0.22 - Math.max(0, row - 17) * 0.037;
        if (!entrance) {
          stoneCourses[tone].push(
            box(
              length - joint,
              h - 0.0018,
              inner,
              x + length / 2,
              y + h / 2,
              span - inner / 2 + erosion,
            ).rotateY(angle),
          );
        }
        x += length;
        n++;
      }
    }
    const direction = Math.cos(angle);
    const move: Point = [Math.sin(angle) * 1.65, 0.24 + side * 0.2, direction * 1.65];
    if (side === 0) {
      const zAt = (y: number) => halfBase * (1 - (y - 0.067) / height * 138.5 / 146.5);
      const chevrons = [];
      for (const y of [0.68, 0.78]) {
        for (const sign of [-1, 1]) {
          chevrons.push(bar([0.22 + sign * 0.22, y, zAt(y)], [0.22, y + 0.14, zAt(y + 0.14)], 0.085, 0.12));
        }
      }
      bunch(ctx, sandstone, chevrons, 'facade', move);
    }
    for (const [i, geometries] of stoneCourses.entries())
      bunch(ctx, shells[i], geometries, 'facade', move);
  }
  // A schematic section through the north passage, Grand Gallery and King's
  // Chamber, visible when the four masonry faces move outwards.
  const passage: Point[] = [
    [0.22, 0.66, 2.8],
    [0.22, 0.25, 1.31],
    [0.21, 0.76, 0.65],
    [0.12, 1.28, -0.2],
  ];
  const walls = [];
  for (let i = 0; i < passage.length - 1; i++) {
    const a = passage[i],
      b = passage[i + 1];
    walls.push(bar(a, b, 0.2, 0.18));
    for (const x of [-0.112, 0.112]) {
      walls.push(bar([a[0] + x, a[1] + 0.086, a[2]], [b[0] + x, b[1] + 0.086, b[2]], 0.052, 0.051));
    }
  }
  bunch(ctx, sandstone, walls, 'structure', [0, 0.43, 0]);
  const tank = [
    box(0.8, 0.058, 0.38, -0.21, 1.29, -0.26),
    box(0.8, 0.26, 0.057, -0.21, 1.451, -0.45),
    box(0.057, 0.26, 0.36, -0.6, 1.45, -0.26),
    box(0.057, 0.26, 0.36, 0.18, 1.45, -0.26),
    box(0.8, 0.046, 0.38, -0.21, 1.6, -0.26),
  ];
  for (let i = 0; i < 5; i++)
    tank.push(box(0.82 - i * 0.085, 0.034, 0.37, -0.21, 1.66 + i * 0.062, -0.26));
  bunch(ctx, granite, tank, 'structure', [0, 0.43, 0]);
  bunch(ctx, chamber, [box(0.22, 0.094, 0.075, -0.43, 1.36, -0.3)], 'structure', [0, 0.43, 0], 'recess');
}

function ellipseRing(
  rx: number,
  rz: number,
  width: number,
  a0: number,
  a1: number,
  y: number,
  height: number,
) {
  const count = Math.ceil(Math.abs(a1 - a0) * 20);
  const trace = (r: number, s: number, reverse: boolean): Plan[] =>
    Array.from({ length: count + 1 }, (_, i) => {
      const a = THREE.MathUtils.lerp(a0, a1, reverse ? (count - i) / count : i / count);
      return [r * Math.cos(a), s * Math.sin(a)];
    });
  return footprint([...trace(rx, rz, false), ...trace(rx - width, rz - width, true)], y, height);
}

export function buildColosseum(ctx: ArchitectureBuilderContext) {
  const travertine = [0xc1a582, 0xcdaf8b, 0xb49170, 0xbea080].map((color) => stone(ctx, color, 0.89));
  const brick = stone(ctx, 0x956e56, 0.91);
  const floor = stone(ctx, 0x9a866f, 0.94);
  const near = stone(ctx, 0xac9375, 0.9);
  const tau = Math.PI * 2;
  const rx = 3.94,
    rz = 3.26;
  const bays = 80;
  const dTheta = tau / bays;
  const levelHeights = [0.52, 0.48, 0.47, 0.41];

  bunch(ctx, floor, [cylinder(1, 1, 0.059, 0, 0, 0, 96).scale(rx + 0.08, 1, rz + 0.08)], 'foundation');
  // Receding tiers follow the surviving northern arc. The exposed southern
  // half keeps the internal ring walls and the underground arena partitions.
  for (let tier = 0, y = 0.065; tier < 4; y += levelHeights[tier++]) {
    const h = levelHeights[tier];
    const batches: THREE.BufferGeometry[][] = travertine.map(() => []);
    const masonry = [];
    for (let i = 0; i < bays; i++) {
      const a = (i + 0.5) * dTheta;
      const standing = i >= 39 && i <= 75;
      const shoulder = i >= 28 && i <= 78;
      if (
        (tier === 0 && !shoulder && i % 6 === 0) ||
        (tier === 1 && !shoulder && i % 5 > 1) ||
        (tier === 2 && !standing) ||
        (tier === 3 && (i < 43 || i > 73))
      )
        continue;
      const x = rx * Math.cos(a);
      const z = rz * Math.sin(a);
      const tangentX = -rx * Math.sin(a);
      const tangentZ = rz * Math.cos(a);
      const width = Math.hypot(tangentX, tangentZ) * dTheta * 1.01;
      const yaw = Math.atan2(-tangentZ, tangentX);
      const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, y, z);
      const facade = tier === 3;
      const archRadius = width * 0.32;
      const archSpring = h * 0.52;
      const openingEnd = archSpring + archRadius;
      if (facade) {
        const irregular = i < 46 || i > 70 ? 0.1 + variation(i + 91) * 0.15 : h;
        const face = [
          [-width / 2, 0],
          [width / 2, 0],
          [width / 2, irregular],
          [-width * 0.16, irregular + 0.009],
          [-width / 2, irregular - 0.025],
        ] as Plan[];
        if (irregular > 0.3 && i % 2 === 0) {
          masonry.push(
            place(
              openingFrame(
                face,
                [
                  [-0.04, 0.124],
                  [-0.04, 0.253],
                  [0.04, 0.253],
                  [0.04, 0.124],
                ],
                0.176,
              ).translate(0, 0, -0.083),
            ),
          );
        } else masonry.push(place(relief(face, 0.176).translate(0, 0, -0.083)));
        if (irregular === h) masonry.push(place(box(width + 0.01, 0.035, 0.23, 0, h - 0.01, 0)));
        continue;
      }
      const pier = (width - 2 * archRadius) / 2;
      masonry.push(
        place(box(pier + 0.005, archSpring, 0.187, (-width + pier) / 2, archSpring / 2, 0)),
        place(box(pier + 0.005, archSpring, 0.187, (width - pier) / 2, archSpring / 2, 0)),
      );
      const top = [
        [-width / 2, archSpring],
        [-width / 2, h - 0.021],
        [width / 2, h - 0.021],
        [width / 2, archSpring],
      ];
      for (let k = 0; k <= 12; k++) {
        const p = (k * Math.PI) / 12;
        top.push([Math.cos(p) * (archRadius + 0.036), archSpring + Math.sin(p) * (archRadius + 0.036)]);
      }
      masonry.push(place(relief(top as Plan[], 0.183).translate(0, 0, -0.095)));
      for (let k = 0; k < 9; k++) {
        const p = ((k + 0.037) * Math.PI) / 9;
        const q = ((k + 0.963) * Math.PI) / 9;
        const r = archRadius + 0.044;
        const edge: Plan[] = [
          [Math.cos(p) * archRadius, archSpring + Math.sin(p) * archRadius],
          [Math.cos(p) * r, archSpring + Math.sin(p) * r],
          [Math.cos(q) * r, archSpring + Math.sin(q) * r],
          [Math.cos(q) * archRadius, archSpring + Math.sin(q) * archRadius],
        ];
        batches[(i + k + tier) % travertine.length].push(
          place(relief(edge, 0.202).translate(0, 0, -0.096)),
        );
      }
      if (openingEnd < h) masonry.push(place(box(width + 0.008, 0.031, 0.231, 0, h - 0.012, 0)));
      const pilaster = -width * 0.455;
      batches[(i + tier) % travertine.length].push(
        place(cylinder(0.024, 0.02, h - 0.075, pilaster, 0.025, -0.098, 10)),
        place(box(0.066, 0.033, 0.063, pilaster, h - 0.047, -0.101)),
        place(box(0.06, 0.033, 0.06, pilaster, 0.022, -0.101)),
      );
    }
    const move: Point = [0, 0.1 + tier * 0.64, 0];
    bunch(ctx, travertine[0], masonry, 'structure', move);
    for (const [i, pieces] of batches.entries()) bunch(ctx, travertine[i], pieces, 'structure', move);
  }

  const outerArc = [ellipseRing(3.62, 2.94, 0.23, 0, tau, 0.062, 0.17)];
  // Through the surviving upper arcades the visitor sees a second ring of piers.
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.065 + levelHeights.slice(0, tier).reduce((sum, h) => sum + h, 0);
    const h = levelHeights[tier];
    const gallery: THREE.BufferGeometry[] = [ellipseRing(rx - 0.16, rz - 0.16, 0.45, 40 * dTheta, 74 * dTheta, y, 0.043)];
    for (let bay = 40; bay <= 74; bay++) {
      const a = bay * dTheta;
      gallery.push(box(0.12, h, 0.16, 0, y + h / 2, 0).rotateY(-a)
        .translate((rx - 0.57) * Math.cos(a), 0, (rz - 0.57) * Math.sin(a)));
    }
    bunch(ctx, near, gallery, 'structure', [0, 0.1 + tier * 0.64, 0]);
  }
  const stairs = [];
  const partitions = [];
  for (let i = 0; i < 31; i++) {
    const a = ((i + 0.5) * tau) / 31;
    const gap = i === 5 || i === 20 ? 0.061 : 0.01;
    const a0 = (i * tau) / 31 + gap,
      a1 = ((i + 1) * tau) / 31 - gap;
    for (let step = 0; step < 7; step++) {
      if (i >= 4 && i <= 9 && step > 3) continue;
      const r = 0.137 * step;
      stairs.push(ellipseRing(2.39 + r, 1.65 + r, 0.142, a0, a1, 0.19 + step * 0.096, 0.105));
    }
    const x0 = 2.39 * Math.cos(a),
      z0 = 1.68 * Math.sin(a);
    const x1 = 3.75 * Math.cos(a),
      z1 = 3.05 * Math.sin(a);
    partitions.push(bar([x0, 0.19, z0], [x1, 0.38, z1], 0.112, 0.235));
  }
  bunch(ctx, near, stairs, 'structure', [0, 0.68, 0]);
  bunch(ctx, near, outerArc, 'foundation');
  bunch(ctx, brick, partitions, 'structure', [0, 0.41, 0]);

  const hypogeum = [];
  for (let lane = -5; lane <= 5; lane++) {
    const z = lane * 0.227;
    const span = 2.18 * Math.sqrt(1 - (z / 1.55) ** 2) - 0.07;
    hypogeum.push(box(2 * span, 0.135 + variation(lane + 270) * 0.072, 0.062, 0, 0.141, z));
    for (let x = -span + 0.22; x < span - 0.13; x += 0.38)
      if (Math.abs(lane) % 3 !== 1) {
        hypogeum.push(box(0.057, 0.127, 0.199, x, 0.144, z + 0.105));
      }
  }
  bunch(ctx, brick, hypogeum, 'foundation', [0, -0.24, 0]);
  bunch(ctx, near, [ellipseRing(2.27, 1.52, 0.081, 0, tau, 0.09, 0.19)], 'foundation', [0, -0.18, 0]);
  const restored: Plan[] = [
    [0, -1.41],
    [1.02, -1.29],
    [1.69, -0.915],
    [2.11, -0.39],
    [2.13, 0.22],
    [1.38, 0.22],
    [1.38, -0.79],
    [0, -0.79],
  ];
  bunch(ctx, floor, [footprint(restored, 0.21, 0.067)], 'foundation', [0, -0.16, 0]);
}

export function buildParthenon(ctx: ArchitectureBuilderContext) {
  const marble = [0xc8b99e, 0xd5c4a7, 0xbca98a, 0xc9b598].map((color) => stone(ctx, color, 0.86));
  const foundation = stone(ctx, 0xbca98f, 0.93);
  const depth = 7.22,
    width = 3.28;
  const courses = [];
  for (let step = 0; step < 3; step++) {
    const w = width - step * 0.14,
      d = depth - step * 0.14,
      y = 0.066 + step * 0.112;
    courses.push(box(w, 0.105, d, 0, y, 0));
  }
  bunch(ctx, foundation, courses, 'foundation');
  const colY = 0.343;
  const halfW = 1.39,
    halfD = 3.34;
  // Doric shaft with twenty real flutes, shallow entasis and drum joints.
  const shaft = (x: number, z: number, start: number, height: number, damaged: boolean) => {
    return gridSurface(damaged ? 9 : 16, 80, (u, v) => {
      const a = -v * Math.PI * 2;
      const fluting = 0.012 * (0.5 - 0.5 * Math.cos(a * 20));
      const taper = 0.103 - 0.021 * u + Math.sin(u * Math.PI) * 0.005;
      const joint = Math.abs(Math.sin(u * (damaged ? 3 : 4) * Math.PI)) < 0.12 ? 0.003 : 0;
      const chip = damaged && u > 0.82 ? 0.032 * Math.sin(a * 3.0 + z) * u : 0;
      const r = taper - fluting - joint;
      return [x + r * Math.cos(a), start + height * u + chip, z + r * Math.sin(a)];
    });
  };
  const columns: THREE.BufferGeometry[][] = [[], [], [], []];
  const broken: THREE.BufferGeometry[][] = [[], [], [], []];
  const capitals: THREE.BufferGeometry[] = [];
  const placeColumn = (x: number, z: number, index: number, short = false) => {
    const height = short ? 0.29 + variation(index) * 0.49 : 0.99;
    (short ? broken : columns)[Math.floor(variation(index + 3) * 4)].push(
      shaft(x, z, colY, height, short),
    );
    if (!short)
      capitals.push(
        cylinder(0.082, 0.122, 0.047, x, 1.319, z, 24),
        box(0.245, 0.058, 0.245, x, 1.391, z),
      );
    else {
      const stones = broken[index % 4];
      stones.push(cylinder(0.09, 0.083, 0.035, x, colY + height - 0.03, z, 16));
    }
  };
  for (let i = 0; i < 8; i++) {
    const x = THREE.MathUtils.lerp(-halfW, halfW, i / 7);
    placeColumn(x, -halfD, i + 11, i === 5);
    placeColumn(x, halfD, i + 42, i === 2);
  }
  for (let i = 1; i < 16; i++) {
    const z = THREE.MathUtils.lerp(-halfD, halfD, i / 16);
    placeColumn(-halfW, z, i + 72, i === 7 || i === 8 || i === 13);
    placeColumn(halfW, z, i + 96, i === 5 || i === 6 || i === 7 || i === 12);
  }
  for (const [i, batch] of columns.entries()) bunch(ctx, marble[i], batch, 'structure', [0, 0.37, 0]);
  for (const [i, batch] of broken.entries()) bunch(ctx, marble[i], batch, 'structure', [0, 0.26, 0]);
  bunch(ctx, marble[1], capitals, 'structure', [0, 0.37, 0]);

  const entablature = [];
  const frieze = [];
  const beamRuns: Array<[number, number, number, number]> = [
    [0, halfD, 2.97, 0.253],
    [0, -halfD, 2.97, 0.253],
    [-halfW, -1.71, 0.24, 3.4],
    [-halfW, 1.74, 0.24, 2.32],
    [halfW, -2.5, 0.24, 1.72],
    [halfW, 2.5, 0.24, 1.72],
  ];
  for (const [x, z, w, d] of beamRuns) {
    entablature.push(box(w, 0.103, d, x, 1.47, z), box(w + 0.05, 0.037, d + 0.045, x, 1.557, z));
    const longitudinal = d > w;
    const n = Math.round(Math.max(w, d) / 0.17);
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 - n / 2) * (longitudinal ? d : w)) / n;
      const g = longitudinal
        ? box(0.021, 0.059, 0.059, x + Math.sign(x) * (w / 2 + 0.008), 1.524, z + a)
        : box(0.059, 0.059, 0.021, x + a, 1.524, z + Math.sign(z) * (d / 2 + 0.008));
      frieze.push(g);
    }
  }
  bunch(ctx, marble[0], entablature, 'facade', [0, 0.96, 0]);
  bunch(ctx, marble[2], frieze, 'facade', [0, 0.96, 0]);
  for (const z of [-halfD, halfD]) {
    const pediment: Plan[] = [
      [-1.55, 1.571],
      [-0.92, 1.703],
      [-0.52, 1.784],
      [-0.34, 1.779],
      [-0.3, 1.68],
      [0.48, 1.571],
    ];
    const pedimentRight: Plan[] = [
      [0.77, 1.571],
      [0.81, 1.715],
      [1.16, 1.655],
      [1.56, 1.571],
    ];
    const mirror = z < 0 ? -1 : 1;
    bunch(
      ctx,
      marble[z < 0 ? 1 : 0],
      [
        relief(pediment, 0.22)
          .rotateY(mirror < 0 ? Math.PI : 0)
          .translate(0, 0, z - 0.11 * mirror),
        relief(pedimentRight, 0.22)
          .rotateY(mirror < 0 ? Math.PI : 0)
          .translate(0, 0, z - 0.11 * mirror),
      ],
      'crown',
      [0, 1.26, 0],
    );
  }
  const cella: THREE.BufferGeometry[][] = [[], [], [], []];
  const walls: Array<[number, number, number, number]> = [
    [-0.97, -1.63, 2.58, Math.PI / 2],
    [-0.97, 1.36, 1.8, Math.PI / 2],
    [0.97, -1.85, 2.25, Math.PI / 2],
    [0.97, 1.72, 1.46, Math.PI / 2],
    [0, -2.77, 1.92, 0],
  ];
  for (const [j, [x, z, len, angle]] of walls.entries()) {
    for (let layer = 0; layer < 8; layer++) {
      const count = Math.ceil(len / 0.29);
      for (let i = 0; i < count; i++) {
        const seed = j * 811 + layer * 127 + i;
        if (layer > 5 && variation(seed + 857) < 0.44) continue;
        const a = -len / 2 + (len * (i + 0.5)) / count;
        const g = box(len / count - 0.008, 0.104, 0.188, a, 0.394 + layer * 0.105, 0)
          .rotateY(angle)
          .translate(x, 0, z);
        cella[Math.floor(variation(seed + 7) * 4)].push(g);
      }
    }
  }
  for (const [i, batch] of cella.entries()) bunch(ctx, marble[i], batch, 'structure', [0, 0.14, 0]);
}
