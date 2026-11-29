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
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

const FACINGS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const TAU = Math.PI * 2;

export function buildChichenItza(ctx: ArchitectureBuilderContext) {
  const limestone = [0xb7af98, 0xbdb39b, 0xa49a82, 0xc4b9a2].map((color) => stone(ctx, color, 0.91));
  const darker = stone(ctx, 0x6b604e, 0.9);
  const terrace = stone(ctx, 0xa3997f, 0.92);
  const stoneInlay = stone(ctx, 0x97907a, 0.87);
  const ground = stone(ctx, 0x8b8b6e, 0.95);
  const width = 6.6;
  const base = 0.085;
  const towerHeight = 2.87;
  const tierHeight = towerHeight / 9;
  const tierWidths = Array.from({ length: 10 }, (_, i) => width - ((width - 2.11) * i) / 9);
  bunch(
    ctx,
    ground,
    [
      footprint(
        [
          [-3.69, -3.64],
          [3.62, -3.57],
          [3.75, 3.53],
          [-3.53, 3.72],
        ],
        0,
        base,
      ),
    ],
    'foundation',
  );

  const jointSize = 0.003;
  const stairOpening = 0.671;
  const notch = (width: number): Plan[] => {
    const r = width / 2;
    const side: Plan[] = [
      [r, r],
      [stairOpening, r],
      [stairOpening, r - 0.41],
      [-stairOpening, r - 0.41],
      [-stairOpening, r],
    ];
    return FACINGS.flatMap((a) => side.map((p) => rotate(p, -a)));
  };
  for (let tier = 0; tier < 9; tier++) {
    const y = base + tier * tierHeight;
    const w = tierWidths[tier];
    const upper = tierWidths[tier + 1];
    const wallHeight = tierHeight * 0.81;
    const tiers: THREE.BufferGeometry[][] = limestone.map(() => []);
    const cap = [];
    for (const [side, angle] of FACINGS.entries()) {
      const rows = 5;
      for (let row = 0; row < rows; row++) {
        const z = w / 2 - (0.13 * row) / rows;
        const h = wallHeight / rows;
        const edge = z - 0.016;
        const spans = [
          [-edge, -stairOpening],
          [stairOpening, edge],
        ];
        for (const [j, [start, end]] of spans.entries()) {
          let x = start;
          let i = 0;
          while (x < end - 0.012) {
            const seed = tier * 1889 + side * 449 + row * 71 + i * 11 + j * 155;
            const length = Math.min(end - x, 0.095 + variation(seed) * 0.122);
            const tone = Math.floor(variation(seed + 317) * 4);
            const depth = 0.188;
            tiers[tone].push(
              box(
                length - jointSize,
                h - jointSize,
                depth,
                x + length / 2,
                y + (row + 0.5) * h,
                z - depth / 2,
              ).rotateY(angle),
            );
            x += length;
            i++;
          }
        }
      }
      for (const sign of [-1, 1]) {
        const length = (w * 0.939) / 2 - stairOpening;
        const x = sign * (stairOpening + length / 2);
        cap.push(
          box(length, 0.044, 0.229, x, y + wallHeight - 0.004, w / 2 - 0.169).rotateY(angle),
          box(length, 0.039, 0.357, x, y + tierHeight - 0.021, w / 2 - 0.222).rotateY(angle),
        );
      }
    }
    const lift: Point = [0, 0.18 + tier * 0.205, 0];
    bunch(
      ctx,
      terrace,
      [
        footprint(notch(w * 0.917), y, wallHeight),
        footprint(notch(Math.max(upper, w * 0.936)), y + tierHeight - 0.068, 0.068),
        ...cap,
      ],
      'structure',
      lift,
    );
    for (const [i, batch] of tiers.entries()) bunch(ctx, limestone[i], batch, 'facade', lift);
  }

  for (const [side, a] of FACINGS.entries()) {
    const treads: THREE.BufferGeometry[][] = [[], []];
    const start = 3.47,
      end = 1.065;
    const count = 91;
    const run = (start - end) / count;
    const rise = towerHeight / count;
    for (let n = 0; n < count; n++) {
      const z = start - (n + 0.5) * run;
      const h = (n + 1) * rise;
      treads[Math.floor(variation(n * 13 + 87) * 2)].push(
        box(0.987, h, run + 0.002, 0, base + h / 2, z).rotateY(a),
      );
    }
    const rails = [];
    const carvings = [];
    for (const x of [-0.587, 0.587]) {
      const sideProfile: Plan[] = [
        [1.022, base],
        [3.49, base],
        [3.49, base + 0.145],
        [1.022, base + towerHeight + 0.072],
      ];
      rails.push(
        relief(sideProfile, 0.156)
          .rotateY(-Math.PI / 2)
          .translate(x + 0.078, 0, 0)
          .rotateY(a),
      );
      if (side === 0) {
        // The north stair starts beside the two carved serpent heads.
        rails.push(
          new THREE.IcosahedronGeometry(0.156, 1)
            .scale(0.67, 0.95, 1.43)
            .translate(x, base + 0.12, 3.52),
          new THREE.IcosahedronGeometry(0.113, 1)
            .scale(0.77, 0.53, 1.12)
            .translate(x, base + 0.065, 3.61),
        );
        carvings.push(box(0.132, 0.017, 0.026, x, base + 0.093, 3.706));
        for (const sign of [-1, 1]) {
          carvings.push(
            new THREE.SphereGeometry(0.019, 10, 6)
              .scale(0.46, 1, 1)
              .translate(x + sign * 0.096, base + 0.163, 3.568),
          );
        }
      }
    }
    const [dx, dz] = rotate([0, 1.04], a);
    const move: Point = [dx, 0.28, dz];
    for (const [i, batch] of treads.entries()) bunch(ctx, limestone[i], batch, 'facade', move);
    bunch(ctx, limestone[2], rails, 'facade', move);
    bunch(ctx, darker, carvings, 'facade', move, 'recess');
  }

  const y = base + towerHeight;
  const shrine: THREE.BufferGeometry[] = [
    box(1.87, 0.077, 1.79, 0, y + 0.037, 0),
    box(1.12, 0.6, 1.0, 0, y + 0.354, 0),
    box(1.85, 0.073, 1.76, 0, y + 0.65, 0),
    box(1.94, 0.054, 1.83, 0, y + 0.711, 0),
    box(1.88, 0.085, 1.74, 0, y + 0.78, 0),
  ];
  const friezes = [];
  const inside = [];
  for (const a of FACINGS) {
    const face = (g: THREE.BufferGeometry) => g.rotateY(a);
    for (const x of [-0.794, 0.794]) {
      shrine.push(face(box(0.19, 0.597, 0.263, x, y + 0.367, 0.674)));
    }
    if (a === 0) {
      for (const x of [-0.267, 0.267]) {
        shrine.push(cylinder(0.072, 0.059, 0.52, x, y + 0.12, 0.674, 14),
          box(0.15, 0.10, 0.22, x, y + 0.12, 0.706));
      }
    } else {
      for (const x of [-0.53, 0.53]) {
        shrine.push(face(box(0.63, 0.56, 0.20, x, y + 0.36, 0.69)));
      }
    }
    inside.push(face(box(1.12, 0.48, 0.022, 0, y + 0.338, 0.543)));
    for (let i = 0; i < 11; i++) {
      const x = (i - 5) * 0.144;
      friezes.push(
        face(box(0.106, 0.049, 0.025, x, y + 0.778, 0.877)),
        face(box(0.058, 0.021, 0.032, x, y + 0.747, 0.884)),
      );
    }
  }
  bunch(ctx, limestone[1], shrine, 'crown', [0, 2.45, 0]);
  bunch(ctx, stoneInlay, friezes, 'crown', [0, 2.45, 0]);
  bunch(ctx, darker, inside, 'crown', [0, 2.45, 0], 'recess');
}

export function buildAngkorWat(ctx: ArchitectureBuilderContext) {
  const sandstone = [0xa79b84, 0xa99e87, 0x918674, 0xafa28a].map((color) => stone(ctx, color, 0.93));
  const dark = stone(ctx, 0x4a473c, 0.91);
  const cap = stone(ctx, 0x9c907c, 0.87);
  const soil = stone(ctx, 0x81816a, 0.95);
  const shadows = stone(ctx, 0x696653, 0.91);
  const baseY = 0.1;
  bunch(ctx, soil, [box(8.1, 0.1, 7.38, 0, 0.05, 0)], 'foundation');
  const podium = [];
  for (const [i, [w, d, y, h]] of [
    [7.56, 6.77, baseY, 0.2],
    [5.92, 5.3, 0.29, 0.19],
    [3.8, 3.43, 0.48, 0.47],
  ].entries()) {
    podium.push(
      box(w, h, d, 0, y + h / 2, 0),
      box(w + 0.097, 0.052, d + 0.097, 0, y + 0.027, 0),
      box(w + 0.09, 0.051, d + 0.09, 0, y + h - 0.035, 0),
      box(w + 0.012, 0.029, d + 0.012, 0, y + h + 0.009, 0),
    );
    const coping = [];
    for (const [face, a] of FACINGS.entries()) {
      const [length, groundDepth] = face % 2 === 0 ? [w, d] : [d, w];
      for (let j = 0; j < Math.round(length / 0.19); j++) {
        const n = Math.round(length / 0.19);
        const x = ((j + 0.5 - n / 2) * length) / n;
        if (Math.abs(x) < 0.31 && i > 0) continue;
        coping.push(
          box(length / n - 0.014, h * 0.485, 0.033, x, y + h * 0.55, groundDepth / 2).rotateY(a),
        );
      }
    }
    bunch(ctx, sandstone[i === 2 ? 2 : 1], coping, 'foundation', [0, -0.17 + i * 0.17, 0]);
  }
  bunch(ctx, sandstone[0], podium, 'foundation');

  function corridor(
    length: number,
    width: number,
    y: number,
    center: number,
    angle: number,
    lift: Point,
  ) {
    const supporters = [];
    const roofs = [];
    const inset = [];
    const bayCount = Math.max(4, Math.round(length / 0.205));
    const bayWidth = length / bayCount;
    const place = (g: THREE.BufferGeometry) => g.translate(0, 0, center).rotateY(angle);
    for (let j = 0; j <= bayCount; j++) {
      const x = (j - bayCount / 2) * bayWidth;
      for (const z of [-width * 0.44, width * 0.44]) {
        supporters.push(
          place(box(0.053, 0.255, 0.065, x, y + 0.131, z)),
          place(box(0.074, 0.038, 0.082, x, y + 0.26, z)),
        );
      }
    }
    for (let j = 0; j < bayCount; j++) {
      const x = (j + 0.5 - bayCount / 2) * bayWidth;
      if (j % 3 === 1)
        inset.push(place(box(bayWidth * 0.68, 0.206, 0.025, x, y + 0.127, -width * 0.285)));
    }
    supporters.push(place(box(length + 0.064, 0.047, width + 0.05, 0, y + 0.277, 0)));
    for (let course = 0; course < 5; course++) {
      const s = 1 - course * 0.187;
      roofs.push(place(box(length + 0.083, 0.044, width * s, 0, y + 0.32 + course * 0.042, 0)));
      for (const sign of [-1, 1]) {
        roofs.push(
          place(box(length + 0.09, 0.016, 0.024, 0, y + 0.305 + course * 0.042, (sign * width * s) / 2)),
        );
      }
    }
    bunch(ctx, sandstone[0], supporters, 'structure', lift);
    bunch(ctx, cap, roofs, 'crown', lift);
    bunch(ctx, dark, inset, 'facade', lift, 'recess');
  }
  for (const [i, [w, d, y]] of [
    [6.96, 6.16, 0.31],
    [5.33, 4.74, 0.495],
  ].entries()) {
    for (const [side, a] of FACINGS.entries()) {
      const length = side % 2 === 0 ? w : d;
      const radius = (side % 2 === 0 ? d : w) / 2;
      corridor(length - 0.28, 0.39, y, radius - 0.25, a, [0, 0.26 + i * 0.33, 0]);
    }
  }
  for (const [side, a] of FACINGS.entries()) {
    corridor(2.88, 0.37, 0.958, 1.34, a, [0, 0.96, 0]);
    if (side % 2 === 0) corridor(1.95, 0.31, 0.958, 0.328, a + Math.PI / 2, [0, 0.88, 0]);
  }

  const stairs = [];
  for (const a of FACINGS) {
    for (let i = 0; i < 16; i++) {
      const h = 0.045 * (i + 1);
      stairs.push(box(0.46, h, 0.083, 0, 0.31 + h / 2, 2.78 - i * 0.08).rotateY(a));
    }
    for (const x of [-0.295, 0.295]) {
      stairs.push(bar([x, 0.34, 2.84], [x, 1.03, 1.49], 0.11, 0.082).rotateY(a));
    }
  }
  bunch(ctx, sandstone[1], stairs, 'structure', [0, 0.34, 0]);

  function sanctuary(x: number, z: number, r: number, h: number, y: number, central: boolean) {
    const rise = h;
    const trunk = central ? 0.38 : 0.29;
    const move: Point = [x * 0.3, central ? 1.69 : 1.3, z * 0.3];
    const walls: THREE.BufferGeometry[] = [
      box(r * 1.59, trunk, r * 1.59, x, y + trunk / 2, z),
      box(r * 1.71, 0.055, r * 1.71, x, y + 0.026, z),
      box(r * 1.77, 0.049, r * 1.77, x, y + trunk - 0.045, z),
    ];
    const darkOpenings = [];
    for (const a of FACINGS) {
      const face = (g: THREE.BufferGeometry) => g.rotateY(a).translate(x, 0, z);
      darkOpenings.push(face(box(r * 0.54, trunk * 0.67, 0.019, 0, y + trunk * 0.42, r * 0.805)));
      for (const x0 of [-r * 0.37, r * 0.37]) {
        walls.push(face(box(r * 0.15, trunk * 0.8, 0.072, x0, y + trunk * 0.48, r * 0.815)));
      }
      walls.push(face(box(r * 1.06, 0.038, 0.075, 0, y + trunk * 0.94, r * 0.834)));
    }
    bunch(ctx, sandstone[0], walls, 'structure', move);
    bunch(ctx, dark, darkOpenings, 'facade', move, 'recess');
    const roofY = y + trunk;
    const rings = 8;
    const topLayers: THREE.BufferGeometry[][] = sandstone.map(() => []);
    const ribs = [];
    for (let layer = 0; layer < rings; layer++) {
      const t = layer / rings;
      const lotusRadius = (fraction: number) => r * (0.12 + 0.88 * Math.cos(fraction * Math.PI / 2) ** 0.82);
      const size = lotusRadius(t);
      const next = lotusRadius((layer + 1) / rings);
      const floorHeight = (rise - trunk) / rings;
      const at = roofY + layer * floorHeight;
      const face = layer % 2;
      const tier = cylinder(size, next, floorHeight * 0.97, x, at, z, 12);
      topLayers[face].push(tier);
      for (let direction = 0; direction < 12; direction++) {
        const a = (direction * TAU) / 12;
        const petal = new THREE.OctahedronGeometry(1)
          .scale(size * 0.20, floorHeight * 0.92, size * 0.23)
          .translate(0, at + floorHeight * 0.54, size * 0.94)
          .rotateY(a).translate(x, 0, z);
        topLayers[(layer + direction) % 3].push(petal);
        const innerY = at + 0.017;
        ribs.push(
          bar(
            [x + Math.cos(a) * size, innerY, z + Math.sin(a) * size],
            [
              x + Math.cos(a) * (next + 0.007),
              innerY + floorHeight * 0.83,
              z + Math.sin(a) * (next + 0.007),
            ],
            0.026,
          ),
        );
      }
      topLayers[3].push(cylinder(size * 1.012, size * 0.984, 0.029, x, at + 0.008, z, 24));
    }
    for (const [i, group] of topLayers.entries()) bunch(ctx, sandstone[i], group, 'crown', move);
    bunch(
      ctx,
      cap,
      [
        ...ribs,
        lathe(
          [
            [r * 0.177, 0],
            [r * 0.162, 0.07],
            [r * 0.105, 0.118],
            [0.016, 0.176],
          ],
          x,
          y + rise - 0.045,
          z,
          28,
        ),
      ],
      'crown',
      move,
    );
  }
  for (const x of [-1.28, 1.28])
    for (const z of [-1.27, 1.27]) sanctuary(x, z, 0.411, 1.32, 0.961, false);
  sanctuary(0, 0, 0.532, 1.90, 1.103, true);
  bunch(ctx, shadows, [box(0.67, 0.045, 0.92, 0, 0.125, 3.35)], 'foundation');
}

export function buildPetraTreasury(ctx: ArchitectureBuilderContext) {
  const bedrock = ctx.mat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.96,
    }),
  );
  const facade = stone(ctx, 0xca8b6a, 0.84);
  const trim = stone(ctx, 0xd59a77, 0.78);
  const aged = stone(ctx, 0xab6b54, 0.89);
  const shadows = stone(ctx, 0x482b24, 0.91);
  const floor = stone(ctx, 0xa77861, 0.95);
  const rockMove: Point = [0, -0.16, -0.78];
  const base = footprint(
    [
      [-3.22, -1.19],
      [3.2, -1.12],
      [3.32, 1.19],
      [2.81, 1.35],
      [-2.9, 1.35],
      [-3.35, 0.95],
    ],
    0,
    0.071,
  );
  bunch(ctx, floor, [base], 'foundation');

  const wallPoint = (u: number, v: number): Point => {
    const rawY = u * 6.68;
    const x = (v - 0.5) * (6.06 + 0.26 * u) + 0.12 * Math.sin(rawY * 1.16 + v * 4.4);
    const shoulder = THREE.MathUtils.smoothstep(Math.abs(x), 1.77, 3.1);
    const fracture =
      0.15 * Math.sin(x * 4.82 + rawY * 0.71) +
      0.079 * Math.cos(x * 11.7 - rawY * 2.3) +
      0.046 * Math.sin(x * 23 + rawY * 7.8);
    const y = rawY + u ** 7 * (Math.cos(x * 3.43) * 0.23 + Math.sin(x * 5.77) * 0.094);
    const z =
      -0.305 +
      shoulder * (1.23 + Math.sin(rawY * 1.18 + x) * 0.24) +
      fracture * (0.14 + shoulder * 1.31);
    return [x, y, z];
  };
  const atBack = (u: number, v: number): Point => {
    const [x, y] = wallPoint(u, v);
    return [x, y, -1.18 + 0.064 * Math.cos(x * 2.8 + y * 1.24)];
  };
  const wall = gridSurface(82, 90, wallPoint);
  const rear = gridSurface(24, 43, (u, v) => atBack(u, 1 - v));
  const sides = [0, 1].map((edge) =>
    gridSurface(58, 11, (u, v) => {
      const front = wallPoint(u, edge);
      const back = atBack(u, edge);
      const t = edge === 1 ? v : 1 - v;
      return [
        front[0] - Math.sin(t * Math.PI) * 0.058 * (edge === 1 ? 1 : -1),
        front[1],
        THREE.MathUtils.lerp(front[2], back[2], t),
      ];
    }),
  );
  const top = gridSurface(12, 90, (u, v) => {
    const front = wallPoint(1, v);
    const back = atBack(1, v);
    return [
      front[0],
      front[1] - Math.sin(u * Math.PI) * 0.16,
      THREE.MathUtils.lerp(front[2], back[2], u),
    ];
  });

  const darkRock = new THREE.Color(0x9f6550);
  const lightRock = new THREE.Color(0xbd896b);
  const color = new THREE.Color();
  for (const geometry of [wall, rear, top, ...sides]) {
    const pos = geometry.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const bedding = y * 6.9 + Math.sin(x * 1.82 + 0.5) * 0.58 + Math.sin(x * 4.1 + y * 1.2) * 0.24;
      const shade =
        0.53 +
        0.19 * Math.sin(bedding) +
        0.09 * Math.sin(bedding * 2.72) +
        0.074 * Math.sin(x * 18 + y * 8.5 + z * 23);
      color
        .copy(darkRock)
        .lerp(lightRock, shade)
        .multiplyScalar(z < -0.85 ? 0.8 : 1);
      colors.set([color.r, color.g, color.b], i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  bunch(ctx, bedrock, [wall, rear, top, ...sides], 'structure', rockMove);

  const y = 0.21;
  const bottom = [box(3.74, 0.093, 0.99, 0, y - 0.044, 0.18), box(3.74, 0.098, 0.8, 0, y + 0.037, 0.11)];
  for (let i = 0; i < 5; i++) {
    bottom.push(box(1.18, 0.041, 0.086, 0, 0.095 + i * 0.036, 0.75 - i * 0.078));
  }
  bunch(ctx, trim, bottom, 'foundation');
  const frontZ = 0.58;
  const lower: THREE.BufferGeometry[] = [
    box(3.625, 1.24, 0.334, 0, 2.07, -0.09),
    ...[-1, 1].map((sign) => box(1.4, 1.25, 0.334, sign * 1.1125, 0.825, -0.09)),
    box(3.704, 0.15, 0.91, 0, 2.80, 0.245),
    box(3.792, 0.097, 0.95, 0, 2.92, 0.245),
  ];
  const columns = [];
  const carving = [];
  for (const x of [-1.62, -1.04, -0.51, 0.51, 1.04, 1.62]) {
    columns.push(
      box(0.228, 0.085, 0.24, x, 0.285, frontZ),
      cylinder(0.104, 0.089, 2.2, x, 0.33, frontZ, 20),
      cylinder(0.095, 0.139, 0.118, x, 2.538, frontZ, 20),
      box(0.245, 0.07, 0.235, x, 2.698, frontZ),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      carving.push(
        new THREE.IcosahedronGeometry(0.044, 0)
          .scale(1, 1.4, 0.8)
          .translate(x + Math.cos(a) * 0.096, 2.626, frontZ + Math.sin(a) * 0.095),
      );
    }
  }
  const portal = [box(0.86, 1.25, 0.035, 0, 0.825, -0.253)];
  lower.push(box(1.05, 0.126, 0.22, 0, 1.431, 0.204), box(1.035, 0.073, 0.245, 0, 1.518, 0.192));
  for (const x of [-0.467, 0.467]) columns.push(box(0.098, 1.23, 0.149, x, 0.837, 0.21));
  for (const x of [-1.405, 1.405]) {
    portal.push(box(0.27, 0.59, 0.031, x, 0.96, 0.091));
    carving.push(
      new THREE.IcosahedronGeometry(0.105, 1).scale(0.45, 2.04, 0.39).translate(x, 0.96, 0.124),
    );
  }
  lower.push(
    relief(
      [
        [-1.173, 2.973],
        [1.173, 2.973],
        [0, 3.545],
      ],
      0.47,
    ).translate(0, 0, 0.205),
  );
  for (const sign of [-1, 1]) {
    lower.push(bar([0, 3.541, 0.684], [sign * 1.231, 2.953, 0.684], 0.082, 0.079));
  }
  for (let i = 0; i < 19; i++) {
    carving.push(box(0.108, 0.046, 0.035, (i - 9) * 0.182, 2.862, 0.70));
  }
  const lowerMove: Point = [0, 0.29, 0.29];
  bunch(ctx, facade, lower, 'structure', lowerMove);
  bunch(ctx, trim, columns, 'facade', lowerMove);
  bunch(ctx, aged, carving, 'facade', lowerMove);
  bunch(ctx, shadows, portal, 'facade', lowerMove, 'recess');

  const center = 0.327;
  const upstairs: THREE.BufferGeometry[] = [
    box(3.28, 0.12, 0.36, 0, 3.2, -0.04),
    box(0.925, 1.8, 0.29, -1.25, 4.194, -0.08),
    box(0.925, 1.8, 0.29, 1.25, 4.194, -0.08),
    cylinder(0.569, 0.57, 0.102, 0, 3.23, center, 44),
    cylinder(0.345, 0.34, 1.38, 0, 3.43, center, 44),
  ];
  const upperColumns = [];
  const upperCarving = [];
  for (const x of [-1.638, -0.915, 0.915, 1.638]) {
    upperColumns.push(
      box(0.155, 0.073, 0.139, x, 3.327, 0.36),
      cylinder(0.067, 0.057, 1.516, x, 3.357, 0.353, 16),
      cylinder(0.054, 0.096, 0.094, x, 4.819, 0.35, 16),
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    const x = Math.sin(a) * 0.484;
    const z = center + Math.cos(a) * 0.482;
    upperColumns.push(
      cylinder(0.057, 0.041, 1.326, x, 3.436, z, 12),
      cylinder(0.042, 0.074, 0.096, x, 4.664, z, 12),
    );
  }
  const porchTop = 4.957;
  for (const sign of [-1, 1]) {
    const face: Plan[] = [
      [sign * 1.75, porchTop],
      [sign * 0.883, porchTop],
      [sign * 0.883, 5.36],
    ];
    upstairs.push(
      relief(face, 0.251).translate(0, 0, 0.19),
      bar([sign * 1.75, porchTop, 0.465], [sign * 0.883, 5.36, 0.465], 0.069),
    );
    upperCarving.push(
      new THREE.IcosahedronGeometry(0.116, 1)
        .scale(0.58, 2.51, 0.41)
        .translate(sign * 1.216, 4.024, 0.145),
    );
  }
  const roof = [
    cylinder(0.552, 0.546, 0.123, 0, 4.815, center, 48),
    lathe(
      [
        [0.56, 0],
        [0.482, 0.109],
        [0.355, 0.233],
        [0.231, 0.41],
        [0.118, 0.585],
        [0.079, 0.608],
      ],
      0,
      4.938,
      center,
      48,
    ),
    lathe(
      [
        [0.084, 0],
        [0.092, 0.062],
        [0.151, 0.13],
        [0.155, 0.233],
        [0.102, 0.319],
        [0.87 * 0.1, 0.391],
        [0.105, 0.425],
        [0.036, 0.452],
      ],
      0,
      5.545,
      center,
      35,
    ),
  ];
  const topMove: Point = [0, 1.43, 0.42];
  bunch(ctx, facade, upstairs, 'structure', topMove);
  bunch(ctx, trim, [...upperColumns, ...roof], 'crown', topMove);
  bunch(ctx, aged, upperCarving, 'facade', topMove);
}
