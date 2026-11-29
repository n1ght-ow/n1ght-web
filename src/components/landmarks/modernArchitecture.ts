import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  gridSurface,
  rotate,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

export function buildEiffelTower(ctx: ArchitectureBuilderContext) {
  const iron = stone(ctx, 0x705943, 0.57, 0.42);
  const braces = stone(ctx, 0x927357, 0.55, 0.35);
  const masonry = stone(ctx, 0xb3aa9b);
  const windows = ctx.registerNightGlow(stone(ctx, 0x333330, 0.48, 0.28), 0xffbb6b, 0.65, 0);
  const decks = [
    [1.36, 1.72],
    [2.75, 0.97],
    [6.51, 0.43],
  ];
  // Heights follow the three public levels at roughly 57, 116 and 276 m.
  const footings = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      footings.push(box(0.49, 0.1, 0.49, sx * 1.43, 0.05, sz * 1.43));
      footings.push(box(0.39, 0.08, 0.39, sx * 1.43, 0.14, sz * 1.43));
    }
  bunch(ctx, masonry, footings, 'foundation');

  const legProfile = [
    [0.16, 1.43, 0.17],
    [0.43, 1.32, 0.167],
    [0.76, 1.19, 0.157],
    [1.07, 1.06, 0.149],
    [1.36, 0.82, 0.13],
    [1.73, 0.68, 0.108],
    [2.12, 0.56, 0.09],
    [2.45, 0.45, 0.078],
    [2.75, 0.38, 0.075],
  ];
  const corners: Plan[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const chords = [];
      const lattice = [];
      const cornersAt = ([y, offset, half]: number[]): Point[] =>
        corners.map(([x, z]) => [sx * offset + x * half, y, sz * offset + z * half]);
      for (let i = 0; i < legProfile.length - 1; i++) {
        const lower = cornersAt(legProfile[i]);
        const upper = cornersAt(legProfile[i + 1]);
        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4;
          chords.push(bar(lower[k], upper[k], 0.048 - i * 0.002));
          lattice.push(bar(lower[k], lower[next], 0.034));
          lattice.push(bar(lower[k], upper[next], 0.023), bar(lower[next], upper[k], 0.02));
        }
      }
      const move: Point = [sx * 0.41, 0.25, sz * 0.41];
      // Inclined lift tracks follow the changing slope inside each pier.
      for (let i = 1; i < legProfile.length; i++) {
        for (const rail of [-0.046, 0.046]) {
          const track = ([y, offset]: number[]): Point => [sx * offset + rail, y, sz * offset - sx * sz * rail];
          chords.push(bar(track(legProfile[i - 1]), track(legProfile[i]), 0.025));
        }
      }
      bunch(ctx, iron, chords, 'structure', move);
      bunch(ctx, braces, lattice, 'structure', move);
    }

  const arches = [];
  for (let direction = 0; direction < 4; direction++) {
    const angle = (direction * Math.PI) / 2;
    // The open trapezoid between the first two platforms is cross-braced.
    for (const [lo, hi] of [[4, 6], [6, 8]]) {
      const corner = (index: number, side: number): Point => {
        const [y, r] = legProfile[index];
        const [x, z] = rotate([side * r, r], angle);
        return [x, y, z];
      };
      for (const sign of [-1, 1]) {
        arches.push(bar(corner(lo, sign), corner(hi, -sign), 0.039));
      }
      arches.push(bar(corner(hi, -1), corner(hi, 1), 0.035));
    }
    const member = (t: number, offset: number): Point => {
      const [x, z] = rotate([t * 1.05, 1.105 - 0.12 * (1 - t * t)], angle);
      return [x, 0.62 + 0.65 * Math.sqrt(Math.max(0, 1 - t * t)) + offset, z];
    };
    for (let i = 0; i < 24; i++) {
      const a = i / 12 - 1;
      const b = (i + 1) / 12 - 1;
      arches.push(bar(member(a, 0), member(b, 0), 0.036));
      arches.push(bar(member(a, 0.099), member(b, 0.099), 0.034));
      if (i % 2 === 0) arches.push(bar(member(a, 0), member(b, 0.099), 0.018));
    }
  }
  bunch(ctx, iron, arches, 'facade', [0, 0.47, 0]);

  for (const [i, [y, size]] of decks.entries()) {
    const platform = [
      box(size, 0.082, size, 0, y, 0),
      box(size * 1.045, 0.035, size * 1.045, 0, y + 0.058, 0),
    ];
    const galleries = [];
    const rails = [];
    for (let side = 0; side < 4; side++)
      for (let bay = 0; bay < (i === 0 ? 12 : 8); bay++) {
        const count = i === 0 ? 12 : 8;
        const x = ((bay + 0.5 - count / 2) * size) / count;
        const angle = (side * Math.PI) / 2;
        galleries.push(
          box((size / count) * 0.73, 0.083, 0.018, x, y + 0.113, size * 0.47).rotateY(angle),
        );
        rails.push(box(0.014, 0.062, 0.014, x, y + 0.182, size * 0.507).rotateY(angle));
      }
    for (let side = 0; side < 4; side++) {
      rails.push(box(size, 0.016, 0.021, 0, y + 0.212, size * 0.507).rotateY((side * Math.PI) / 2));
    }
    const lift: Point = [0, 0.62 + i * 0.52, 0];
    bunch(ctx, iron, [...platform, ...rails], 'facade', lift);
    bunch(ctx, windows, galleries, 'facade', lift, 'recess');
  }

  for (let section = 0; section < 4; section++) {
    const frames = [];
    const diagonals = [];
    const getFrame = (i: number) => {
      const t = i / 32;
      const r = 0.092 + 0.293 * (1 - t) ** 1.5;
      return corners.map(([x, z]): Point => [x * r, 2.78 + 3.75 * t, z * r]);
    };
    for (let i = section * 8; i < (section + 1) * 8; i++) {
      const a = getFrame(i);
      const b = getFrame(i + 1);
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        frames.push(bar(a[k], b[k], 0.035 - i * 0.00053));
        diagonals.push(bar(a[k], a[next], 0.019), bar(a[k], b[next], 0.014), bar(a[next], b[k], 0.012));
      }
    }
    bunch(ctx, iron, frames, 'structure', [0, 0.56 + section * 0.33, 0]);
    bunch(ctx, braces, diagonals, 'structure', [0, 0.56 + section * 0.33, 0]);
  }
  bunch(
    ctx,
    iron,
    [
      box(0.3, 0.27, 0.3, 0, 6.74, 0),
      box(0.35, 0.045, 0.35, 0, 6.91, 0),
      cylinder(0.096, 0.047, 0.18, 0, 6.93, 0, 12),
      cylinder(0.029, 0.013, 0.67, 0, 7.07, 0, 10),
      cylinder(0.016, 0.005, 0.1, 0, 7.72, 0, 8),
    ],
    'crown',
    [0, 2.47, 0],
  );
}

export function buildSydneyOperaHouse(ctx: ArchitectureBuilderContext) {
  const granite = stone(ctx, 0x918071, 0.87);
  const steps = stone(ctx, 0xbaa58e, 0.83);
  const ceramic = [0xe2ded1, 0xede9df, 0xd9d6ca].map((color) =>
    ctx.mat(new THREE.MeshStandardMaterial({ color, roughness: 0.49, side: THREE.DoubleSide })),
  );
  const ribs = stone(ctx, 0xc2baaa, 0.72);
  const glass = ctx.registerNightGlow(stone(ctx, 0x766457, 0.19, 0.35), 0xf2a04c, 0.58, 0);
  const mullion = stone(ctx, 0x645747, 0.62, 0.3);
  const plinth: Plan[] = [
    [-4.03, -1.16],
    [-3.7, -2.18],
    [2.99, -2.18],
    [3.91, -1.61],
    [3.91, 1.62],
    [3.17, 2.14],
    [-4.03, 2.14],
  ];
  bunch(
    ctx,
    granite,
    [
      footprint(plinth, 0, 0.19),
      box(5.84, 0.19, 4.05, 0.65, 0.275, 0),
      box(5.5, 0.22, 3.88, 0.57, 0.46, 0),
      box(5.35, 0.055, 3.94, 0.58, 0.59, 0),
    ],
    'foundation',
  );
  const stairs = [];
  for (let i = 0; i < 12; i++) {
    const y = 0.18 + (i + 1) * 0.029;
    stairs.push(box(0.154, y - 0.18, 3.84, -3.32 + i * 0.153, (y + 0.18) / 2, 0.06));
  }
  for (const z of [-2.04, 2.04]) stairs.push(box(5.92, 0.1, 0.12, 0.55, 0.3, z));
  bunch(ctx, steps, stairs, 'foundation');
  const concourse = [], piers = [];
  for (const side of [-1, 1]) {
    for (let bay = 0; bay < 19; bay++) {
      const x = -2.12 + bay * 0.285;
      concourse.push(box(0.256, 0.15, 0.025, x, 0.457, side * 1.946));
      piers.push(box(0.029, 0.2, 0.076, x - 0.142, 0.46, side * 1.954));
    }
  }
  bunch(ctx, glass, concourse, 'foundation', [0, -0.35, 0], 'glazing');
  bunch(ctx, granite, piers, 'foundation');

  const radius = 3.18;
  // A common-radius sphere is cut into paired gores. Each hall ends in an
  // inclined glazed aperture where its two roof halves meet.
  const vault = (
    front: number,
    zCenter: number,
    rise: number,
    halfSpan: number,
    phiEnd: number,
    sign: number,
    stage: number,
  ) => {
    const base = 0.62;
    const centerY = base + rise - radius * Math.sin(phiEnd);
    const phiStart = Math.asin((base - centerY) / radius) + 0.0015;
    const apertureRadius = radius * Math.sin(phiEnd);
    const floorHeight = base - centerY;
    const endAngle = Math.acos(floorHeight / apertureRadius);
    const ridgeFraction = 0.25;
    const ridgeAngle = endAngle * ridgeFraction;
    const edgeSpan = apertureRadius * (Math.sin(endAngle) - Math.sin(ridgeAngle));
    const zScale = halfSpan / edgeSpan;
    const yScale = rise / (apertureRadius * Math.cos(ridgeAngle) - floorHeight);
    const transform = (x: number, y: number, z: number): Point => [
      front + sign * (x + (y - base) * 0.46),
      y,
      zCenter + z * sign,
    ];
    const position = (u: number, v: number): Point => {
      const phi = THREE.MathUtils.lerp(phiStart, phiEnd, u);
      const ringRadius = radius * Math.sin(phi);
      // Two mirrored spherical gores meet along a pointed seam.
      const maxAngle = Math.acos(THREE.MathUtils.clamp(floorHeight / ringRadius, -1, 1));
      const tipAngle = maxAngle * ridgeFraction;
      const section = 2 * v - 1;
      const theta = THREE.MathUtils.lerp(tipAngle, maxAngle, Math.abs(section));
      const y = base + (ringRadius * Math.cos(theta) - floorHeight) * yScale;
      const z = Math.sign(section) * zScale * ringRadius * (Math.sin(theta) - Math.sin(tipAngle));
      return transform(radius * (Math.cos(phiEnd) - Math.cos(phi)), y, z);
    };
    const move: Point = [sign * (0.18 + stage * 0.04), 0.9 + stage * 0.34, zCenter * 0.27];
    const panels = 14;
    for (let band = 0; band < 3; band++) {
      const geometries = [];
      for (let i = band; i < panels; i += 3) {
        const u0 = (i + 0.016) / panels;
        const u1 = (i + 0.984) / panels;
        geometries.push(gridSurface(3, 32, (u, v) => position(THREE.MathUtils.lerp(u0, u1, u), v)));
      }
      bunch(ctx, ceramic[band], geometries, 'crown', move);
    }
    const seams = [];
    // Folded soffit ribs radiate from the springing point under the shell.
    for (let rib = 1; rib < 12; rib++) {
      for (let step = 0; step < 12; step++) {
        const p = position(step / 12, rib / 12);
        const q = position((step + 1) / 12, rib / 12);
        p[1] -= 0.023;
        q[1] -= 0.023;
        seams.push(bar(p, q, 0.023, 0.032));
      }
    }
    for (const meridian of [0, 0.5, 1]) {
      for (let i = 0; i < 26; i++)
        seams.push(
          bar(
            position(i / 26, meridian),
            position((i + 1) / 26, meridian),
            meridian === 0.5 ? 0.018 : 0.03,
          ),
        );
    }
    for (let i = 0; i < 28; i++) seams.push(bar(position(1, i / 28), position(1, (i + 1) / 28), 0.032));
    bunch(ctx, ribs, seams, 'crown', move);

    const aperture = gridSurface(1, 48, (u, v) => {
      const upper = position(1, 1 - v);
      const y = THREE.MathUtils.lerp(base, upper[1], u);
      return transform(-0.029, y, (upper[2] - zCenter) * sign);
    });
    // Duplicate normals are avoided on the glass plane; the two sides have
    // different viewing directions during orbit, so use a two-sided surface.
    glass.side = THREE.DoubleSide;
    const facadeMove: Point = [sign * 0.47, 0.36 + 0.15 * stage, zCenter * 0.18];
    bunch(ctx, glass, [aperture], 'facade', facadeMove, 'glazing');
    const glazing = [];
    // Transoms stop at the curved shell on both edges of the inclined glass wall.
    for (let row = 1; row < Math.ceil(rise / 0.21); row++) {
      const y = base + row * 0.21;
      const theta = Math.acos((floorHeight + (y - base) / yScale) / apertureRadius);
      const reach = apertureRadius * (Math.sin(theta) - Math.sin(ridgeAngle)) * zScale;
      glazing.push(bar(transform(-0.011, y, -reach), transform(-0.011, y, reach), 0.014));
    }
    for (let i = 1; i < 15; i++) {
      const upper = position(1, i / 15);
      const z = (upper[2] - zCenter) * sign;
      glazing.push(bar(transform(-0.016, base, z), transform(-0.016, upper[1] - 0.014, z), 0.023));
    }
    glazing.push(bar(transform(-0.012, base, -halfSpan), transform(-0.012, base, halfSpan), 0.035));
    bunch(ctx, mullion, glazing, 'facade', facadeMove);
  };

  vault(1.84, -0.95, 2.1, 0.94, 1.23, 1, 3);
  vault(0.95, -0.95, 1.61, 0.82, 1.14, 1, 2);
  vault(0.14, -0.95, 1.18, 0.71, 1.02, 1, 1);
  vault(-0.71, -0.95, 1.25, 0.81, 1.02, -1, 1);
  vault(1.49, 0.86, 1.79, 0.84, 1.17, 1, 3);
  vault(0.64, 0.86, 1.31, 0.74, 1.06, 1, 2);
  vault(-0.22, 0.86, 0.88, 0.61, 0.94, 1, 1);
  vault(-1.03, 0.86, 0.97, 0.72, 0.99, -1, 1);
  vault(-1.85, 0.26, 0.68, 0.47, 0.88, -1, 0);
}

function rectangle(width: number, depth: number): Plan[] {
  return [
    [-width / 2, -depth / 2],
    [width / 2, -depth / 2],
    [width / 2, depth / 2],
    [-width / 2, depth / 2],
  ];
}

export function buildBurjKhalifa(ctx: ArchitectureBuilderContext) {
  const steel = stone(ctx, 0xbdc8cb, 0.41, 0.62);
  const gray = stone(ctx, 0x687780, 0.54, 0.37);
  const glass = [0x637c8e, 0x7b94a3, 0x526875].map((color) =>
    ctx.registerNightGlow(stone(ctx, color, 0.34, 0.3), 0xf3b878, 0.22, 0),
  );
  const paving = stone(ctx, 0x9c9589);
  const angles = [0.35, 0.35 + (Math.PI * 2) / 3, 0.35 + (Math.PI * 4) / 3];
  const floors: Array<[number, number, number, number]> = [
    [0, 0.77, 0.77, 0.77],
    [0.48, 0.68, 0.77, 0.77],
    [0.87, 0.68, 0.69, 0.77],
    [1.19, 0.68, 0.69, 0.68],
    [1.52, 0.53, 0.69, 0.68],
    [1.86, 0.53, 0.54, 0.68],
    [2.2, 0.53, 0.54, 0.54],
    [2.58, 0.43, 0.54, 0.54],
    [2.93, 0.43, 0.42, 0.54],
    [3.28, 0.43, 0.42, 0.43],
    [3.62, 0.34, 0.42, 0.43],
    [4.0, 0.34, 0.33, 0.43],
    [4.34, 0.34, 0.33, 0.34],
    [4.69, 0.26, 0.33, 0.34],
    [5.03, 0.26, 0.24, 0.34],
    [5.4, 0.26, 0.24, 0.24],
    [5.76, 0.19, 0.24, 0.24],
    [6.11, 0.19, 0.18, 0.24],
    [6.43, 0.15, 0.18, 0.18],
    [6.73, 0.13, 0.13, 0.14],
    [6.99, 0.1, 0.1, 0.1],
    [7.21, 0.075, 0.075, 0.075],
  ];
  bunch(ctx, paving, [cylinder(0.91, 0.87, 0.06, 0, -0.015, 0, 48)], 'foundation');
  for (let i = 0; i < floors.length - 1; i++) {
    const [start, ...lengths] = floors[i];
    const bottom = Math.max(0.045, start);
    const height = floors[i + 1][0] - bottom;
    const width = Math.max(0.041, 0.24 * (1 - bottom / 8.65));
    const lift: Point = [0, 0.32 + i * 0.094, 0];
    const concrete: THREE.BufferGeometry[] = [
      cylinder(width * 0.93, width * 0.86, height, 0, bottom, 0, 18),
    ];
    const fascia = [];
    const panes: THREE.BufferGeometry[][] = [[], [], []];
    for (let wing = 0; wing < 3; wing++) {
      const length = lengths[wing];
      const angle = angles[wing];
      // Rounded noses catch the sky continuously around each setback.
      const noseRadius = width * 0.61;
      const nose: Plan[] = Array.from({ length: 9 }, (_, j) => {
        const a = -Math.PI / 2 + j * Math.PI / 8;
        return [length - noseRadius + noseRadius * Math.cos(a), noseRadius * Math.sin(a)];
      });
      const plan: Plan[] = [
        [0, -width * 0.66],
        ...nose,
        [0, width * 0.66],
      ];
      concrete.push(
        footprint(
          plan.map((p) => rotate(p, angle)),
          bottom,
          height,
        ),
      );
      for (let face = 0; face < plan.length - 1; face++) {
        const [x1, z1] = plan[face],
          [x2, z2] = plan[face + 1];
        const dx = x2 - x1,
          dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        const segments = Math.max(1, Math.round(len / 0.056));
        const tilt = Math.atan2(-dz, dx);
        const facePanel = (w: number, h: number, t: number, y: number, f: number) =>
          box(w, h, 0.008, 0, 0, 0)
            .rotateY(tilt)
            .translate(x1 + dx * t + (dz / len) * f, y, z1 + dz * t - (dx / len) * f)
            .rotateY(angle);
        for (let c = 0; c < segments; c++) {
          const materialIndex = Math.floor(variation(i * 77 + wing * 29 + face * 19 + c) * 3);
          panes[materialIndex].push(
            facePanel(
              (len / segments) * 0.88,
              height - 0.015,
              (c + 0.5) / segments,
              bottom + height / 2,
              0.003,
            ),
          );
          fascia.push(facePanel(Math.min(0.006, len * 0.14), height, c / segments, bottom + height / 2, 0.008));
        }
        const rowCount = Math.max(2, Math.round(height / 0.04));
        for (let row = 0; row <= rowCount; row++) {
          fascia.push(
            facePanel(
              len + 0.007,
              row === rowCount ? 0.012 : 0.005,
              0.5,
              bottom + (row * height) / rowCount,
              0.009,
            ),
          );
        }
      }
    }
    bunch(ctx, gray, concrete, 'structure', lift);
    bunch(ctx, steel, fascia, 'facade', lift);
    for (const [j, batch] of panes.entries()) bunch(ctx, glass[j], batch, 'facade', lift, 'glazing');
  }
  bunch(
    ctx,
    steel,
    [
      cylinder(0.12, 0.104, 0.18, 0, 7.17, 0, 18),
      cylinder(0.092, 0.069, 0.19, 0, 7.34, 0, 16),
      cylinder(0.056, 0.047, 0.21, 0, 7.51, 0, 14),
      cylinder(0.037, 0.014, 0.35, 0, 7.71, 0, 12),
      cylinder(0.014, 0.005, 0.22, 0, 8.06, 0, 10),
    ],
    'crown',
    [0, 2.79, 0],
  );
}

export function buildEmpireState(ctx: ArchitectureBuilderContext) {
  const limestone = stone(ctx, 0xb3a695, 0.76);
  const piers = stone(ctx, 0xc6baa5, 0.73);
  const aluminum = stone(ctx, 0x929b9f, 0.39, 0.58);
  const shafts = [0x393e41, 0x525958, 0x6b7170].map((color) =>
    ctx.registerNightGlow(stone(ctx, color, 0.37, 0.25), 0xf5bd80, 0.49, 0),
  );
  const tiers: Array<[number, number, number, number, number, number]> = [
    [0.02, 0.52, 2.4, 1.51, 14, 9],
    [0.54, 0.64, 2.2, 1.37, 14, 9],
    [1.18, 0.57, 1.91, 1.29, 12, 8],
    [1.75, 0.64, 1.64, 1.18, 10, 8],
    [2.39, 2.91, 1.39, 1.04, 10, 7],
    [5.3, 0.63, 1.32, 0.98, 9, 7],
    [5.93, 0.34, 1.19, 0.87, 9, 7],
    [6.27, 0.28, 1.09, 0.78, 8, 6],
    [6.55, 0.39, 0.82, 0.63, 6, 4],
  ];
  bunch(ctx, limestone, [box(2.51, 0.045, 1.62, 0, 0.002, 0)], 'foundation');
  for (const [i, [y, h, w, d, frontCount, sideCount]] of tiers.entries()) {
    const movement: Point = [0, 0.25 + i * 0.25, 0];
    const block = [footprint(rectangle(w, d), y, h)];
    const ribs = [];
    const windows: THREE.BufferGeometry[][] = [[], [], []];
    for (let side = 0; side < 4; side++) {
      const [a, b] = side % 2 === 0 ? [w, d] : [d, w];
      const axis = (side * Math.PI) / 2;
      const count = side % 2 === 0 ? frontCount : sideCount;
      const bay = a / count;
      const rows = Math.max(2, Math.round(h / 0.073));
      const orient = (g: THREE.BufferGeometry) => g.rotateY(axis);
      for (let c = 0; c <= count; c++) {
        const x = -a / 2 + c * bay;
        const strong = c === 0 || c === count || c % 3 === 0;
        ribs.push(
          orient(
            box(bay * (strong ? 0.32 : 0.16), h - 0.013, strong ? 0.03 : 0.017, x, y + h / 2, b / 2),
          ),
        );
        if (c === count) continue;
        for (let r = 0; r < rows; r++) {
          const floorH = h / rows;
          const group = Math.round(variation(i * 90 + c * 34 + r * 13 + side * 79) * 2);
          windows[group].push(
            orient(
              box(
                bay * 0.61,
                floorH * 0.61,
                0.009,
                x + bay * 0.5,
                y + floorH * (r + 0.52),
                b / 2 + 0.004,
              ),
            ),
          );
        }
      }
      ribs.push(orient(box(a + 0.01, 0.031, 0.03, 0, y + h - 0.013, b / 2 + 0.008)));
      // Stepped limestone parapets conceal the flat service roofs.
      ribs.push(orient(box(a, 0.052, 0.026, 0, y + h + 0.018, b / 2 - 0.015)));
      if (i === 0) {
        for (const x of [-0.142, 0, 0.142]) {
          windows[0].push(orient(box(0.104, 0.25, 0.018, x, 0.162, b / 2 + 0.014)));
          ribs.push(orient(box(0.111, 0.035, 0.037, x, 0.31, b / 2 + 0.026)));
        }
      }
    }
    bunch(ctx, limestone, block, 'structure', movement);
    bunch(ctx, piers, ribs, 'facade', movement);
    for (const [j, batch] of windows.entries())
      bunch(ctx, shafts[j], batch, 'facade', movement, 'glazing');
  }
  const crown = [
    box(0.55, 0.13, 0.46, 0, 6.99, 0),
    box(0.45, 0.133, 0.37, 0, 7.12, 0),
    cylinder(0.22, 0.18, 0.13, 0, 7.15, 0, 12),
    cylinder(0.157, 0.106, 0.16, 0, 7.28, 0, 12),
    cylinder(0.062, 0.047, 0.19, 0, 7.44, 0, 10),
    cylinder(0.032, 0.017, 0.37, 0, 7.62, 0, 10),
    cylinder(0.022, 0.009, 0.1, 0, 7.99, 0, 10),
  ];
  // The open-air observation terrace wraps the base of the mooring mast.
  const observationFence = [];
  for (let side = 0; side < 4; side++) {
    const angle = side * Math.PI / 2;
    const span = side % 2 ? 0.72 : 1.02;
    const face = side % 2 ? 0.51 : 0.36;
    for (let post = 0; post <= 12; post++) {
      observationFence.push(box(0.011, 0.105, 0.011, span * (post / 12 - 0.5), 6.606, face).rotateY(angle));
    }
    observationFence.push(box(span, 0.012, 0.015, 0, 6.659, face).rotateY(angle));
  }
  bunch(ctx, aluminum, observationFence, 'facade', [0, 0.25 + 7 * 0.25, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    crown.push(
      bar(
        [Math.cos(a) * 0.26, 6.94, Math.sin(a) * 0.22],
        [Math.cos(a) * 0.13, 7.35, Math.sin(a) * 0.13],
        0.024,
      ),
    );
  }
  bunch(ctx, aluminum, crown, 'crown', [0, 2.73, 0]);
}
