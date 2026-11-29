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
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

const TAU = Math.PI * 2;

function pointedArch(width: number, height: number, base: number, x = 0): Plan[] {
  const left = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(x - width / 2, base + height * 0.52),
    new THREE.Vector2(x - width * 0.48, base + height * 0.8),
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

export function buildTajMahal(ctx: ArchitectureBuilderContext) {
  // Translucent warm ivory Makrana marble + red Agra sandstone lower terrace + dark pietra dura inlay.
  const marble = stone(ctx, 0xeae3d4, 0.38, 0.0, 'marble');
  const brightMarble = stone(ctx, 0xf4eee2, 0.32, 0.0, 'marble');
  const sandstone = stone(ctx, 0xa8614c, 0.86, 0.0, 'sandstone');
  const shadowInset = stone(ctx, 0x382e29, 0.88, 0.0, 'masonry');
  const inlay = stone(ctx, 0x5c4f47, 0.52, 0.0, 'marble');
  const goldBronze = stone(ctx, 0xdfb152, 0.22, 0.92, 'gildedMetal');

  // 1. Lower Red Sandstone Garden Terrace (y=0..0.10) + White Marble Plinth (y=0.10..0.44) with blind arched niches.
  bunch(ctx, sandstone, [box(7.1, 0.1, 7.1, 0, 0.05, 0)], 'foundation');
  const plinthCore: THREE.BufferGeometry[] = [
    box(6.54, 0.32, 6.54, 0, 0.26, 0),
    box(6.62, 0.044, 6.62, 0, 0.432, 0),
  ];
  const plinthNiches: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const bays = 15;
    for (let i = 0; i < bays; i++) {
      if (side === 0 && Math.abs(i - 7) <= 1) continue; // Central South marble entrance stairs
      const x = ((i + 0.5 - bays / 2) * 6.2) / bays;
      plinthNiches.push(
        relief(pointedArch(0.24, 0.22, 0.13, x), 0.025).translate(0, 0, 3.26).rotateY(a),
      );
    }
  }
  // Central South marble stairs ascending onto the plinth
  for (let s = 0; s < 6; s++) {
    plinthCore.push(box(0.86, 0.048, 0.08, 0, 0.12 + s * 0.052, 3.62 - s * 0.068));
  }
  bunch(ctx, marble, plinthCore, 'foundation');
  bunch(ctx, shadowInset, plinthNiches, 'foundation', [0, 0, 0], 'recess');

  // 2. Main Chamfered-Square Mausoleum: Authentic BROAD regal proportion (56.7m wide vs 22m side wall!).
  // Width = 3.84 (half = 1.92), side wall height = 1.84 (y = 0.45..2.29), central Pishtaq rises to y = 2.66.
  const hw = 1.92;
  const ch = 1.38;
  const plan: Plan[] = [
    [-ch, -hw],
    [ch, -hw],
    [hw, -ch],
    [hw, ch],
    [ch, hw],
    [-ch, hw],
    [-hw, ch],
    [-hw, -ch],
  ];
  const baseY = 0.45;
  const wallH = 1.84;
  const roofY = baseY + wallH; // 2.29
  const pishtaqTopY = 2.74;

  bunch(
    ctx,
    marble,
    [
      footprint(
        plan.map(([x, z]) => [x * 0.90, z * 0.90]),
        baseY,
        wallH,
      ),
    ],
    'structure',
  );
  bunch(
    ctx,
    brightMarble,
    [
      footprint(
        plan.map(([x, z]) => [x * 1.02, z * 1.02]),
        baseY,
        0.09,
      ),
      footprint(
        plan.map(([x, z]) => [x * 1.025, z * 1.025]),
        roofY - 0.06,
        0.09,
      ),
    ],
    'structure',
  );

  // 4 Cardinal Facades (deeply recessed vaulted central Pishtaq + twin 2-story flanking alcoves + Guldasta pinnacles)
  const walls: THREE.BufferGeometry[] = [];
  const recesses: THREE.BufferGeometry[] = [];
  const mouldings: THREE.BufferGeometry[] = [];
  const inlays: THREE.BufferGeometry[] = [];

  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const orient = (g: THREE.BufferGeometry, z: number) => g.translate(0, 0, z).rotateY(a);

    // Projecting central Pishtaq frame rising proudly above the roof parapet
    const iwanArch = pointedArch(1.18, 1.84, baseY + 0.04);
    const pishtaqFrame = frameWithHole(
      [
        [-0.86, baseY],
        [0.86, baseY],
        [0.86, pishtaqTopY],
        [-0.86, pishtaqTopY],
      ],
      iwanArch,
      0.34,
    );
    walls.push(orient(pishtaqFrame, 1.66));
    // Pishtaq crown parapet & crenellation band
    mouldings.push(orient(box(1.78, 0.055, 0.39, 0, pishtaqTopY + 0.02, 0), 1.83));
    // Deep recessed dark vaulted back wall of the central Iwan + inner two-story arches
    recesses.push(orient(relief(iwanArch, 0.03), 1.64));
    mouldings.push(
      orient(frameWithHole(pointedArch(0.62, 0.82, baseY + 0.04), pointedArch(0.52, 0.72, baseY + 0.04), 0.06), 1.66),
      orient(frameWithHole(pointedArch(0.56, 0.62, baseY + 0.94), pointedArch(0.46, 0.54, baseY + 0.94), 0.05), 1.66),
    );
    // Dark inlaid Quranic calligraphy border framing the Pishtaq arch
    inlays.push(
      orient(
        frameWithHole(
          [
            [-0.79, baseY + 0.02],
            [0.79, baseY + 0.02],
            [0.79, pishtaqTopY - 0.06],
            [-0.79, pishtaqTopY - 0.06],
          ],
          [
            [-0.73, baseY + 0.06],
            [0.73, baseY + 0.06],
            [0.73, pishtaqTopY - 0.12],
            [-0.73, pishtaqTopY - 0.12],
          ],
          0.02,
        ),
        2.005,
      ),
    );
    // Slender fluted Guldasta corner pinnacles crowning both sides of every Pishtaq
    for (const gx of [-0.84, 0.84]) {
      mouldings.push(
        orient(cylinder(0.036, 0.032, pishtaqTopY - baseY + 0.34, gx, baseY, 0, 12), 1.98),
        orient(sphere(0.044, gx, pishtaqTopY + 0.34, 0, 10, 8), 1.98),
      );
    }

    // Flanking side walls (2-story stacked pointed-arch alcoves)
    walls.push(
      orient(
        frameWithHole(
          [
            [-ch, baseY],
            [ch, baseY],
            [ch, roofY],
            [-ch, roofY],
          ],
          iwanArch,
          0.16,
        ),
        1.74,
      ),
    );
    for (const sx of [-1.11, 1.11]) {
      for (const ny of [baseY + 0.06, baseY + 0.96]) {
        const nook = pointedArch(0.36, 0.72, ny, sx);
        recesses.push(orient(relief(nook, 0.025), 1.88));
        mouldings.push(orient(frameWithHole(pointedArch(0.43, 0.79, ny - 0.02, sx), nook, 0.05), 1.88));
      }
      // Corner Guldasta pinnacles at chamfer junctions
      mouldings.push(
        orient(cylinder(0.028, 0.024, wallH + 0.24, Math.sign(sx) * ch, baseY, 0, 10), 1.88),
        orient(sphere(0.035, Math.sign(sx) * ch, roofY + 0.24, 0, 10, 8), 1.88),
      );
    }
  }

  // 4 Chamfered Diagonal Corner Facades (2-story recessed arches)
  const diagDist = (hw + ch) * Math.SQRT1_2 - 0.14;
  for (let side = 0; side < 4; side++) {
    const a = Math.PI / 4 + (side * Math.PI) / 2;
    const orient = (g: THREE.BufferGeometry, z: number) => g.translate(0, 0, z).rotateY(a);
    walls.push(orient(box(0.76, wallH, 0.14, 0, baseY + wallH / 2, 0), diagDist));
    for (const ny of [baseY + 0.06, baseY + 0.96]) {
      const arch = pointedArch(0.38, 0.72, ny);
      recesses.push(orient(relief(arch, 0.024), diagDist + 0.06));
      mouldings.push(orient(frameWithHole(pointedArch(0.45, 0.79, ny - 0.02), arch, 0.04), diagDist + 0.06));
    }
  }

  bunch(ctx, marble, walls, 'facade', [0, 0.42, 0]);
  bunch(ctx, shadowInset, recesses, 'facade', [0, 0.42, 0], 'recess');
  bunch(ctx, brightMarble, mouldings, 'facade', [0, 0.42, 0]);
  bunch(ctx, inlay, inlays, 'facade', [0, 0.42, 0], 'recess');

  // 3. Central High Cylindrical Drum + Voluptuous Bulbous Double Onion Dome + Inverted Lotus + Kalasha Finial.
  const drumY = roofY;
  const bulbProfile: Plan[] = [
    [0.92, 0],
    [1.04, 0.16],
    [1.16, 0.38],
    [1.22, 0.64],
    [1.20, 0.86],
    [1.10, 1.10],
    [0.92, 1.32],
    [0.68, 1.52],
    [0.42, 1.69],
    [0.20, 1.84],
    [0.09, 1.94],
    [0.002, 2.00],
  ];
  const domeTopY = drumY + 0.56 + 2.00; // ~4.85
  bunch(
    ctx,
    brightMarble,
    [
      cylinder(0.98, 0.96, 0.58, 0, drumY, 0, 64),
      lathe(bulbProfile, 0, drumY + 0.56, 0, 72),
    ],
    'crown',
    [0, 1.52, 0],
  );
  bunch(
    ctx,
    marble,
    [
      cylinder(1.03, 1.01, 0.075, 0, drumY + 0.06, 0, 64),
      cylinder(1.01, 0.99, 0.085, 0, drumY + 0.49, 0, 64),
      // Inverted lotus cap crowning the dome apex
      lathe(
        [
          [0.22, 0],
          [0.24, 0.045],
          [0.18, 0.10],
          [0.08, 0.155],
          [0.02, 0.18],
        ],
        0,
        domeTopY - 0.12,
        0,
        36,
      ),
    ],
    'crown',
    [0, 1.52, 0],
  );
  // Gilded Bronze Kalasha Finial (tiered kumbha spheres + crescent)
  bunch(
    ctx,
    goldBronze,
    [
      cylinder(0.032, 0.012, 0.54, 0, domeTopY + 0.02, 0, 14),
      sphere(0.068, 0, domeTopY + 0.14, 0, 14, 10),
      sphere(0.052, 0, domeTopY + 0.28, 0, 14, 10),
      sphere(0.036, 0, domeTopY + 0.39, 0, 12, 8),
      new THREE.TorusGeometry(0.044, 0.011, 8, 20, Math.PI * 1.25)
        .rotateZ(-Math.PI * 0.625)
        .translate(0, domeTopY + 0.48, 0),
    ],
    'crown',
    [0, 1.98, 0],
    'accent',
  );

  // 4. Four Open Octagonal Chhatris (8 slender columns + overhanging Chhajja eaves + onion cupolas + finials).
  for (const x of [-1.26, 1.26]) {
    for (const z of [-1.26, 1.26]) {
      const chhatri: THREE.BufferGeometry[] = [
        cylinder(0.32, 0.31, 0.08, x, roofY, z, 8),
        // Overhanging sloped chhajja eave
        cylinder(0.39, 0.32, 0.075, x, roofY + 0.46, z, 8),
        cylinder(0.31, 0.29, 0.06, x, roofY + 0.53, z, 16),
        lathe(
          bulbProfile.map(([r, h]) => [r * 0.26, h * 0.25]),
          x,
          roofY + 0.58,
          z,
          32,
        ),
      ];
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        chhatri.push(
          cylinder(0.026, 0.022, 0.42, x + Math.cos(a) * 0.26, roofY + 0.07, z + Math.sin(a) * 0.26, 10),
        );
      }
      bunch(ctx, brightMarble, chhatri, 'crown', [x * 0.18, 1.05, z * 0.18]);
      bunch(
        ctx,
        goldBronze,
        [cylinder(0.016, 0.006, 0.20, x, roofY + 1.07, z, 10)],
        'crown',
        [x * 0.18, 1.05, z * 0.18],
        'accent',
      );
    }
  }

  // 5. Four Corner Minarets on octagonal bases, leaning SUBTLY OUTWARD by 2° (authentic engineering!).
  const outwardTilt = THREE.MathUtils.degToRad(2.0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = sx * 2.90;
      const mz = sz * 2.90;
      const diagAngle = Math.atan2(mz, mx);
      const tiltAxis = new THREE.Vector3(-Math.sin(diagAngle), 0, Math.cos(diagAngle));
      const tiltQuat = new THREE.Quaternion().setFromAxisAngle(tiltAxis, outwardTilt);
      const tiltMat = new THREE.Matrix4().makeRotationFromQuaternion(tiltQuat);
      const placeMinaret = (g: THREE.BufferGeometry) =>
        g.applyMatrix4(tiltMat).translate(mx, 0.44, mz);

      const segs: THREE.BufferGeometry[] = [
        // Octagonal plinth base
        placeMinaret(cylinder(0.26, 0.23, 0.16, 0, 0, 0, 8)),
        // Tapered circular white marble shaft (3 sections)
        placeMinaret(cylinder(0.185, 0.128, 2.52, 0, 0.15, 0, 28)),
      ];
      // Three cantilevered circular balconies with bracketed undersides & railings
      for (const [bi, by] of [0.94, 1.72, 2.52].entries()) {
        const br = 0.24 - bi * 0.014;
        segs.push(
          placeMinaret(cylinder(br * 0.72, br, 0.068, 0, by - 0.05, 0, 24)),
          placeMinaret(cylinder(br, br, 0.055, 0, by + 0.018, 0, 24)),
        );
      }
      // 8-column open Chhatri crown atop each minaret
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        segs.push(
          placeMinaret(cylinder(0.018, 0.016, 0.28, Math.cos(a) * 0.125, 2.58, Math.sin(a) * 0.125, 8)),
        );
      }
      segs.push(
        placeMinaret(cylinder(0.185, 0.15, 0.05, 0, 2.84, 0, 8)),
        placeMinaret(
          lathe(
            bulbProfile.map(([r, h]) => [r * 0.135, h * 0.155]),
            0,
            2.88,
            0,
            28,
          ),
        ),
      );
      bunch(ctx, brightMarble, segs, 'structure', [sx * 0.52, 0.32, sz * 0.52]);
      bunch(
        ctx,
        goldBronze,
        [placeMinaret(cylinder(0.014, 0.005, 0.15, 0, 3.18, 0, 8))],
        'structure',
        [sx * 0.52, 0.32, sz * 0.52],
        'accent',
      );
    }
  }
}

export function buildGizaPyramid(ctx: ArchitectureBuilderContext) {
  const shells = [0xc2a885, 0xc8ae8c, 0xceb594, 0xba9f7d, 0xc5ab87].map((color) => stone(ctx, color, 0.92, 0.0, 'masonry'));
  const turaCasing = stone(ctx, 0xe0d6c2, 0.72, 0.0, 'masonry');
  const desertPlateau = stone(ctx, 0xb09470, 0.95, 0.0, 'sandstone');
  const basalt = stone(ctx, 0x4b4744, 0.82, 0.0, 'masonry');
  const innerLimestone = stone(ctx, 0xb0987e, 0.90, 0.0, 'masonry');
  const granite = stone(ctx, 0x7e6862, 0.72, 0.0, 'masonry');
  const chamberGlow = ctx.registerNightGlow(stone(ctx, 0x524035, 0.84, 0.0, 'masonry'), 0xf0ad69, 0.52, 0);
  const woodPole = stone(ctx, 0x594230, 0.84, 0.0, 'timber');

  // Exact Great Pyramid proportions: 230.33m base, 138.5m current truncated height (146.5m original apex -> 51°50'40").
  const height = 3.89;
  const halfBase = (height * 230.33) / 138.5 / 2; // 3.235
  const truncateRatio = 138.5 / 146.5;
  const topHalf = halfBase * (1 - truncateRatio); // ~0.177

  // Giza limestone bedrock plateau + East Mortuary Temple black basalt paving remnants.
  bunch(
    ctx,
    desertPlateau,
    [
      footprint(
        [
          [-3.72, -3.55],
          [3.65, -3.6],
          [3.88, -2.92],
          [3.92, 3.12],
          [3.35, 3.62],
          [-3.68, 3.55],
        ],
        0,
        0.075,
      ),
    ],
    'foundation',
  );
  bunch(ctx, basalt, [box(0.76, 0.032, 2.2, 3.58, 0.088, 0.05)], 'foundation');

  // SEALED INNER STEPPED PYRAMID CORE (prevents any corner gaps or open summit hole!).
  // Moves downward slightly when exploded so the interior passage anatomy shines clearly.
  const coreBlocks: THREE.BufferGeometry[] = [];
  const coreSteps = 22;
  for (let i = 0; i < coreSteps; i++) {
    const t0 = i / coreSteps;
    const t1 = (i + 1) / coreSteps;
    const y0 = 0.075 + t0 * (height - 0.04);
    const y1 = 0.075 + t1 * (height - 0.04);
    const half = halfBase * (1 - t0 * truncateRatio) - 0.12;
    if (half > 0.04) {
      coreBlocks.push(box(half * 2, y1 - y0 + 0.01, half * 2, 0, (y0 + y1) / 2, 0));
    }
  }
  // Sealed flat truncated summit platform + 19th-century survey triangulation mast at the peak!
  const summitY = 0.075 + height;
  coreBlocks.push(box(topHalf * 2.15, 0.06, topHalf * 2.15, 0, summitY - 0.02, 0));
  bunch(ctx, shells[0], coreBlocks, 'foundation', [0, -2.6, 0]);
  bunch(
    ctx,
    woodPole,
    [
      cylinder(0.012, 0.008, 0.24, 0, summitY + 0.01, 0, 8),
      bar([-0.08, summitY + 0.01, 0], [0, summitY + 0.18, 0], 0.008),
      bar([0.08, summitY + 0.01, 0], [0, summitY + 0.18, 0], 0.008),
    ],
    'crown',
    [0, 0.65, 0],
  );

  // Four interlocking outer stepped-limestone masonry faces (96 crisp courses).
  const courses = 96;
  const zAt = (y: number) => halfBase * (1 - ((y - 0.075) / height) * truncateRatio);
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const stoneCourses: THREE.BufferGeometry[][] = shells.map(() => []);
    for (let row = 0; row < courses; row++) {
      const t = row / courses;
      const y = 0.075 + t * height;
      const nextY = 0.075 + ((row + 1) / courses) * height;
      const h = nextY - y;
      const span = halfBase * (1 - t * truncateRatio);
      const blockDepth = 0.15 + 0.16 * (1 - t);
      const edge = span - (side % 2 === 0 ? 0 : Math.min(blockDepth * 0.45, span * 0.3));
      let x = -edge;
      let n = 0;
      while (x < edge - 0.006) {
        const seed = row * 383 + n * 31 + side * 9157;
        const length = Math.min(edge - x, 0.12 + variation(seed) * 0.22);
        const joint = 0.004 + variation(seed + 19) * 0.0025;
        const erosion = (variation(seed + 37) - 0.5) * 0.018;
        const tone = Math.floor(variation(seed + 81) * shells.length);
        // Authentic North-face original entrance (17m up, 7.3m east of axis -> x ≈ 0.20)
        const isOrigEntrance =
          side === 0 &&
          row >= 11 &&
          row <= 17 &&
          Math.abs(x + length / 2 - 0.2) < 0.22 - Math.max(0, row - 14) * 0.04;
        // Al-Ma'mun's robbers' tunnel breach below it
        const isMamunBreach =
          side === 0 && row >= 3 && row <= 6 && Math.abs(x + length / 2 - 0.02) < 0.10;
        if (!isOrigEntrance && !isMamunBreach) {
          stoneCourses[tone].push(
            box(
              Math.max(0.015, length - joint),
              h - 0.0016,
              blockDepth,
              x + length / 2,
              y + h / 2,
              span - blockDepth / 2 + erosion,
            ).rotateY(angle),
          );
        }
        x += length;
        n++;
      }
    }

    const move: Point = [Math.sin(angle) * 1.85, 0.16 + side * 0.14, Math.cos(angle) * 1.85];
    if (side === 0) {
      // Iconic double-layered giant limestone gable chevron beams over the North entrance!
      const chevrons: THREE.BufferGeometry[] = [];
      for (const yOff of [0.56, 0.67]) {
        for (const sign of [-1, 1]) {
          chevrons.push(
            bar(
              [0.2 + sign * 0.25, yOff, zAt(yOff) + 0.02],
              [0.2, yOff + 0.17, zAt(yOff + 0.17) + 0.02],
              0.095,
              0.15,
            ),
          );
        }
      }
      // Surviving smooth white Tura limestone casing blocks along the central North base!
      const casing: THREE.BufferGeometry[] = [];
      for (let c = -3; c <= 3; c++) {
        if (c === 0) continue;
        const cx = c * 0.17 - 0.35;
        casing.push(
          bar([cx, 0.075, halfBase + 0.03], [cx, 0.24, zAt(0.24) + 0.03], 0.155, 0.12),
        );
      }
      const entranceDark: THREE.BufferGeometry[] = [
        box(0.22, 0.22, 0.12, 0.2, 0.61, zAt(0.61) - 0.08),
        box(0.16, 0.14, 0.12, 0.02, 0.24, zAt(0.24) - 0.08),
      ];
      bunch(ctx, innerLimestone, chevrons, 'facade', move);
      bunch(ctx, turaCasing, casing, 'facade', move);
      bunch(ctx, chamberGlow, entranceDark, 'facade', move, 'recess');
    }
    for (const [i, geometries] of stoneCourses.entries()) {
      bunch(ctx, shells[i], geometries, 'facade', move);
    }
  }

  // Authentic Interior Passage & Chamber System (revealed when Explode slider opens the 4 faces!).
  const internalStone: THREE.BufferGeometry[] = [];
  // Descending Passage -> Subterranean Chamber
  internalStone.push(
    bar([0.2, 0.62, 2.75], [0.2, 0.08, 0.22], 0.14, 0.14),
    box(0.46, 0.16, 0.32, 0.05, 0.09, -0.02),
    // Ascending Passage -> Horizontal Passage -> Queen's Chamber (with gabled roof)
    bar([0.2, 0.36, 1.56], [0.2, 0.78, 0.72], 0.14, 0.14),
    bar([0.2, 0.78, 0.72], [0.06, 0.78, -0.02], 0.13, 0.13),
    box(0.44, 0.26, 0.34, 0.04, 0.84, -0.10),
    // Tall corbelled Grand Gallery rising from (0.2, 0.78, 0.72) to Antechamber (0.14, 1.38, -0.18)
    bar([0.2, 0.88, 0.72], [0.14, 1.48, -0.18], 0.18, 0.36),
    // 4 slender angled "star/air shafts" radiating from King's and Queen's chambers
    bar([-0.16, 1.46, -0.28], [-0.16, 2.42, 1.28], 0.032, 0.032),
    bar([-0.16, 1.46, -0.28], [-0.16, 2.52, -1.35], 0.032, 0.032),
    bar([0.04, 0.88, -0.10], [0.04, 1.72, 1.15], 0.026, 0.026),
    bar([0.04, 0.88, -0.10], [0.04, 1.72, -1.25], 0.026, 0.026),
  );
  bunch(ctx, innerLimestone, internalStone, 'structure', [0, 0.36, 0]);

  // King's Chamber (red Aswan granite) + 5 Granite Relieving Chambers + pitched limestone gable cap!
  const kingsGranite: THREE.BufferGeometry[] = [
    box(0.84, 0.06, 0.42, -0.18, 1.34, -0.30),
    box(0.84, 0.30, 0.06, -0.18, 1.52, -0.48),
    box(0.06, 0.30, 0.40, -0.57, 1.52, -0.30),
    box(0.06, 0.30, 0.40, 0.21, 1.52, -0.30),
    box(0.84, 0.055, 0.42, -0.18, 1.68, -0.30),
  ];
  // 5 stacked granite relieving beams + pitched gable roof
  for (let i = 0; i < 5; i++) {
    kingsGranite.push(box(0.84 - i * 0.04, 0.042, 0.40, -0.18, 1.76 + i * 0.072, -0.30));
  }
  kingsGranite.push(
    bar([-0.54, 2.10, -0.30], [-0.18, 2.34, -0.30], 0.08, 0.42),
    bar([0.18, 2.10, -0.30], [-0.18, 2.34, -0.30], 0.08, 0.42),
  );
  bunch(ctx, granite, kingsGranite, 'structure', [0, 0.36, 0]);
  // Granite sarcophagus inside King's Chamber
  bunch(
    ctx,
    chamberGlow,
    [box(0.24, 0.11, 0.10, -0.40, 1.42, -0.30)],
    'structure',
    [0, 0.36, 0],
    'recess',
  );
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
  const count = Math.max(8, Math.ceil(Math.abs(a1 - a0) * 18));
  const trace = (r: number, s: number, reverse: boolean): Plan[] =>
    Array.from({ length: count + 1 }, (_, i) => {
      const a = THREE.MathUtils.lerp(a0, a1, reverse ? (count - i) / count : i / count);
      return [r * Math.cos(a), s * Math.sin(a)];
    });
  return footprint([...trace(rx, rz, false), ...trace(rx - width, rz - width, true)], y, height);
}

export function buildColosseum(ctx: ArchitectureBuilderContext) {
  const travertine = [0xc9ae8b, 0xd4ba96, 0xbc9d7c, 0xc3a685].map((color) => stone(ctx, color, 0.86, 0.0, 'masonry'));
  const brick = stone(ctx, 0x9b6e55, 0.89, 0.0, 'masonry');
  const darkBrick = stone(ctx, 0x7a5440, 0.91, 0.0, 'masonry');
  const floor = stone(ctx, 0x9d8a73, 0.93, 0.0, 'sandstone');
  const timber = stone(ctx, 0xb89c78, 0.80, 0.0, 'timber');
  const bronze = stone(ctx, 0x9c7b4c, 0.34, 0.84, 'bronze');

  // Authentic Colosseum proportions: 189m × 156m × 48.5m -> rx=3.94, rz=3.26, totalH=2.06.
  // Story heights: Ground Doric 0.45, 2nd Ionic 0.49, 3rd Corinthian 0.49, 4th Attic 0.61 (~30% of total!).
  const rx = 3.94;
  const rz = 3.26;
  const bays = 80;
  const dTheta = TAU / bays;
  const levelHeights = [0.45, 0.49, 0.49, 0.61];

  // Oval travertine piazza base
  bunch(ctx, floor, [cylinder(1, 1, 0.065, 0, 0, 0, 96).scale(rx + 0.14, 1, rz + 0.14)], 'foundation');

  // Helper to build a single arched travertine bay cleanly (solid spandrel + voussoirs + engaged half-column).
  const addArchedRing = (
    ringRx: number,
    ringRz: number,
    ringDepth: number,
    tier: number,
    y: number,
    h: number,
    bayPredicate: (i: number) => boolean,
    withAttic: boolean,
    explodeY: number,
  ) => {
    const batches: THREE.BufferGeometry[][] = travertine.map(() => []);
    const masonry: THREE.BufferGeometry[] = [];
    const shields: THREE.BufferGeometry[] = [];

    for (let i = 0; i < bays; i++) {
      if (!bayPredicate(i)) continue;
      const a = (i + 0.5) * dTheta;
      const x = ringRx * Math.cos(a);
      const z = ringRz * Math.sin(a);
      const tx = -ringRx * Math.sin(a);
      const tz = ringRz * Math.cos(a);
      const width = Math.hypot(tx, tz) * dTheta * 1.015;
      const yaw = Math.atan2(-tz, tx);
      const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, y, z);

      if (withAttic && tier === 3) {
        // Properly tall 4th-story solid Corinthian pilaster attic with alternating windows, shields & velarium corbels!
        const outerRect: Plan[] = [
          [-width / 2, 0],
          [width / 2, 0],
          [width / 2, h - 0.03],
          [-width / 2, h - 0.03],
        ];
        if (i % 2 === 0) {
          masonry.push(
            place(
              frameWithHole(
                outerRect,
                [
                  [-width * 0.22, h * 0.24],
                  [-width * 0.22, h * 0.54],
                  [width * 0.22, h * 0.54],
                  [width * 0.22, h * 0.24],
                ],
                ringDepth,
              ).translate(0, 0, -ringDepth / 2),
            ),
          );
        } else {
          masonry.push(place(relief(outerRect, ringDepth).translate(0, 0, -ringDepth / 2)));
          // Gilded bronze clipeus shield centered on solid alternate bays
          shields.push(
            place(
              cylinder(0.056, 0.056, 0.022, 0, 0, 0, 14)
                .rotateX(Math.PI / 2)
                .translate(0, h * 0.4, -ringDepth * 0.52),
            ),
          );
        }
        // Flat Corinthian pilaster + deep crowning entablature cornice + 3 velarium mast corbel brackets per bay
        batches[i % travertine.length].push(
          place(box(0.05, h - 0.05, 0.045, -width * 0.46, h * 0.48, -ringDepth * 0.52)),
        );
        masonry.push(place(box(width + 0.012, 0.052, ringDepth + 0.07, 0, h - 0.022, 0)));
        for (const cx of [-0.28, 0, 0.28]) {
          batches[(i + 1) % travertine.length].push(
            place(box(0.024, 0.045, 0.042, cx * width, h * 0.76, -ringDepth * 0.54)),
          );
        }
        continue;
      }

      const archR = width * 0.31;
      const archSpring = h * 0.54;
      const pier = (width - 2 * archR) / 2;
      masonry.push(
        place(box(pier + 0.008, archSpring, ringDepth, (-width + pier) / 2, archSpring / 2, 0)),
        place(box(pier + 0.008, archSpring, ringDepth, (width - pier) / 2, archSpring / 2, 0)),
      );
      // Solid spandrel above semicircular arch
      const spandrel: Plan[] = [
        [-width / 2, archSpring],
        [-width / 2, h - 0.024],
        [width / 2, h - 0.024],
        [width / 2, archSpring],
      ];
      for (let k = 0; k <= 12; k++) {
        const p = (k * Math.PI) / 12;
        spandrel.push([Math.cos(p) * archR, archSpring + Math.sin(p) * archR]);
      }
      masonry.push(place(relief(spandrel, ringDepth).translate(0, 0, -ringDepth / 2)));
      // Stringcourse / entablature band at top of each tier
      masonry.push(place(box(width + 0.01, 0.042, ringDepth + 0.055, 0, h - 0.018, 0)));
      // Engaged half-column (Doric / Ionic / Corinthian) on outer face
      const px = -width * 0.46;
      batches[(i + tier) % travertine.length].push(
        place(cylinder(0.025, 0.021, h - 0.08, px, 0.024, -ringDepth * 0.52, 10)),
        place(box(0.068, 0.032, 0.058, px, h - 0.052, -ringDepth * 0.53)),
        place(box(0.062, 0.028, 0.056, px, 0.02, -ringDepth * 0.53)),
      );
    }
    const move: Point = [0, explodeY, 0];
    bunch(ctx, travertine[0], masonry, 'structure', move);
    for (const [k, pieces] of batches.entries()) bunch(ctx, travertine[k], pieces, 'structure', move);
    if (shields.length) bunch(ctx, bronze, shields, 'facade', move, 'accent');
  };

  // 1. SURVIVING NORTH OUTER 4-STORY CRESCENT WALL (31 consecutive bays: 40..70, ZERO floating deleted gaps!).
  const outerStart = 40;
  const outerEnd = 70;
  for (let tier = 0, y = 0.065; tier < 4; y += levelHeights[tier++]) {
    addArchedRing(
      rx,
      rz,
      0.19,
      tier,
      y,
      levelHeights[tier],
      (i) => i >= outerStart && i <= outerEnd,
      true,
      0.14 + tier * 0.58,
    );
  }

  // Iconic Valadier (West end, bay 40) & Stern (East end, bay 70) massive triangular brick buttresses propping up the cut edges!
  const buttresses: THREE.BufferGeometry[] = [];
  const totalWallH = levelHeights.reduce((s, v) => s + v, 0);
  for (const [bayEdge, dirSign] of [
    [outerStart, -1],
    [outerEnd + 1, 1],
  ] as const) {
    const a = bayEdge * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const yaw = Math.atan2(-tz, tx);
    const wedge: Plan[] = [
      [0, 0.065],
      [dirSign * 0.52, 0.065],
      [dirSign * 0.08, 0.065 + totalWallH * 0.94],
      [0, 0.065 + totalWallH * 0.94],
    ];
    buttresses.push(
      relief(wedge, 0.21)
        .translate(0, 0, -0.105)
        .rotateY(yaw)
        .translate(x, 0, z),
    );
  }
  bunch(ctx, brick, buttresses, 'structure', [0, 0.72, 0]);

  // 2. COMPLETE 360° INTACT 3-STORY INNER OVAL RING WALL (the iconic lower step seen around the South half!).
  for (let tier = 0, y = 0.065; tier < 3; y += levelHeights[tier++]) {
    addArchedRing(
      rx - 0.42,
      rz - 0.42,
      0.17,
      tier,
      y,
      levelHeights[tier],
      () => true,
      false,
      0.10 + tier * 0.45,
    );
    // Ambulatory gallery floor slab between outer wall and inner ring along the surviving North arc
    bunch(
      ctx,
      travertine[2],
      [ellipseRing(rx - 0.08, rz - 0.08, 0.38, outerStart * dTheta, (outerEnd + 1) * dTheta, y + levelHeights[tier] - 0.04, 0.045)],
      'structure',
      [0, 0.14 + tier * 0.58, 0],
    );
  }

  // 3. Radial Barrel-Vaulted Brick Substructure & Sloped Cavea Seating Tiers sweeping smoothly around the arena.
  const cavea: THREE.BufferGeometry[] = [];
  const radialWalls: THREE.BufferGeometry[] = [];
  const sectors = 36;
  for (let i = 0; i < sectors; i++) {
    const a = ((i + 0.5) * TAU) / sectors;
    const gap = 0.012;
    const a0 = (i * TAU) / sectors + gap;
    const a1 = ((i + 1) * TAU) / sectors - gap;
    for (let step = 0; step < 8; step++) {
      const rOff = 0.132 * step;
      cavea.push(ellipseRing(2.38 + rOff, 1.70 + rOff, 0.135, a0, a1, 0.24 + step * 0.125, 0.12));
    }
    const x0 = 2.34 * Math.cos(a);
    const z0 = 1.66 * Math.sin(a);
    const x1 = (rx - 0.48) * Math.cos(a);
    const z1 = (rz - 0.48) * Math.sin(a);
    radialWalls.push(bar([x0, 0.22, z0], [x1, 0.72, z1], 0.085, 0.34));
  }
  bunch(ctx, travertine[1], cavea, 'structure', [0, 0.62, 0]);
  bunch(ctx, brick, radialWalls, 'structure', [0, 0.38, 0]);

  // 4. Authentic HYPOGEUM: Central axial service corridor + CONCENTRIC ELLIPTICAL CURVED BRICK WALLS!
  const hypogeum: THREE.BufferGeometry[] = [];
  // Arena podium perimeter wall
  hypogeum.push(ellipseRing(2.34, 1.64, 0.09, 0, TAU, 0.065, 0.24));
  // Central axial east-west corridor walls
  for (const sz of [-0.14, 0.14]) {
    hypogeum.push(box(4.1, 0.19, 0.045, 0, 0.16, sz));
  }
  // 4 Concentric elliptical curved hypogeum walls on both North & South halves (authentic curved Roman layout!)
  for (const [hrx, hrz] of [
    [2.05, 1.38],
    [1.76, 1.12],
    [1.46, 0.86],
    [1.15, 0.58],
  ]) {
    for (const [aStart, aEnd] of [
      [0.24, Math.PI - 0.24],
      [Math.PI + 0.24, TAU - 0.24],
    ]) {
      hypogeum.push(ellipseRing(hrx, hrz, 0.045, aStart, aEnd, 0.065, 0.175));
    }
  }
  bunch(ctx, darkBrick, hypogeum, 'foundation', [0, -0.22, 0]);

  // Clean crescent-shaped modern restored wooden arena deck covering the East third (+X side).
  const arenaDeckPts: Plan[] = [];
  const deckArcSteps = 22;
  for (let i = 0; i <= deckArcSteps; i++) {
    const a = THREE.MathUtils.lerp(-Math.PI * 0.42, Math.PI * 0.42, i / deckArcSteps);
    arenaDeckPts.push([2.26 * Math.cos(a), 1.56 * Math.sin(a)]);
  }
  arenaDeckPts.push([0.55, 1.51], [0.55, -1.51]);
  bunch(ctx, timber, [footprint(arenaDeckPts, 0.26, 0.055)], 'foundation', [0, -0.14, 0]);
}

export function buildParthenon(ctx: ArchitectureBuilderContext) {
  const marble = [0xd6c8af, 0xe0d2b8, 0xc7b69b, 0xd0c0a5].map((color) => stone(ctx, color, 0.68, 0.0, 'marble'));
  const bedrock = stone(ctx, 0x998c7a, 0.94, 0.0, 'sandstone');
  const stylobateMat = stone(ctx, 0xc8b9a0, 0.78, 0.0, 'masonry');

  // Authentic Parthenon proportions: 30.88m × 69.5m stylobate (4:9), column H = 10.43m, entablature = 3.3m, pediment = 3.4m.
  // Scale: width = 3.32, depth = 7.46 -> column H = 1.12, entablature H = 0.34, pediment H = 0.36.
  const width = 3.32;
  const depth = 7.46;

  // Uneven Acropolis limestone bedrock plinth beneath the 3-step Crepidoma.
  bunch(
    ctx,
    bedrock,
    [
      footprint(
        [
          [-2.05, -4.08],
          [1.96, -4.12],
          [2.12, 4.02],
          [-1.98, 4.10],
        ],
        0,
        0.09,
      ),
    ],
    'foundation',
  );

  // 3-step marble Crepidoma & Stylobate
  const steps: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 3; s++) {
    steps.push(box(width - s * 0.15, 0.095, depth - s * 0.15, 0, 0.135 + s * 0.095, 0));
  }
  bunch(ctx, stylobateMat, steps, 'foundation');

  const colY = 0.372;
  const colH = 1.12;
  const halfW = 1.38;
  const halfD = 3.42;

  // Authentic 20-fluted Doric column shaft with gentle entasis & drum joints.
  const doricShaft = (x: number, z: number, height: number, rBase: number, damaged: boolean) =>
    gridSurface(damaged ? 8 : 14, 60, (u, v) => {
      const a = -v * TAU;
      const flute = rBase * 0.11 * (0.5 - 0.5 * Math.cos(a * 20));
      const taper = rBase * (1 - 0.21 * u) + Math.sin(u * Math.PI) * rBase * 0.045;
      const drumJoint = Math.abs(Math.sin(u * 5 * Math.PI)) < 0.08 ? 0.0025 : 0;
      const chip = damaged && u > 0.85 ? 0.028 * Math.sin(a * 3 + z) * u : 0;
      const r = taper - flute - drumJoint;
      return [x + r * Math.cos(a), colY + height * u + chip, z + r * Math.sin(a)];
    });

  const standingCols: THREE.BufferGeometry[][] = [[], [], [], []];
  const ruinedCols: THREE.BufferGeometry[][] = [[], [], [], []];
  const capitals: THREE.BufferGeometry[] = [];

  const placeColumn = (x: number, z: number, idx: number, rBase = 0.104, shortHeight?: number) => {
    const tone = Math.floor(variation(idx * 17 + 3) * 4);
    if (shortHeight === undefined) {
      standingCols[tone].push(doricShaft(x, z, colH, rBase, false));
      // Authentic flared Doric Echinus + square Abacus
      capitals.push(
        cylinder(rBase * 0.79, rBase * 1.24, 0.055, x, colY + colH - 0.005, z, 20),
        box(rBase * 2.55, 0.056, rBase * 2.55, x, colY + colH + 0.072, z),
      );
    } else {
      ruinedCols[tone].push(doricShaft(x, z, shortHeight, rBase, true));
      ruinedCols[tone].push(cylinder(rBase * 0.9, rBase * 0.86, 0.032, x, colY + shortHeight - 0.02, z, 16));
    }
  };

  // Authentic Anastylosis State:
  // ALL 8 West (+Z) and ALL 8 East (-Z) facade columns stand full height!
  for (let i = 0; i < 8; i++) {
    const x = THREE.MathUtils.lerp(-halfW, halfW, i / 7);
    placeColumn(x, halfD, i + 10);
    placeColumn(x, -halfD, i + 30);
  }
  // ALL 17 North (-X) flank columns stand full height; historic 1687 blast gap is concentrated on middle South (+X) flank (cols 5..10)!
  const southDamage: Record<number, number> = {
    5: 0.76,
    6: 0.42,
    7: 0.28,
    8: 0.34,
    9: 0.56,
    10: 0.78,
  };
  for (let i = 1; i < 16; i++) {
    const z = THREE.MathUtils.lerp(-halfD, halfD, i / 16);
    placeColumn(-halfW, z, i + 60); // Full North colonnade
    placeColumn(halfW, z, i + 90, 0.104, southDamage[i]);
  }

  // Inner Hexastyle Porches (6 slightly slimmer Doric columns at both Pronaos & Opisthodomos!).
  for (const zPorch of [-2.82, 2.82]) {
    for (let i = 0; i < 6; i++) {
      const x = THREE.MathUtils.lerp(-0.98, 0.98, i / 5);
      // One central-south inner column slightly weathered
      const damaged = zPorch < 0 && i === 4 ? 0.68 : undefined;
      placeColumn(x, zPorch, i + (zPorch > 0 ? 140 : 160), 0.088, damaged);
    }
  }

  // Fallen fluted marble column drums resting realistically near the South blast breach
  for (const [dx, dz, rot] of [
    [1.76, -0.35, 0.5],
    [1.82, 0.18, 1.1],
    [1.68, 0.62, -0.4],
  ]) {
    ruinedCols[2].push(
      cylinder(0.095, 0.095, 0.14, 0, 0, 0, 18).rotateZ(Math.PI / 2).rotateY(rot).translate(dx, 0.18, dz),
    );
  }

  for (const [i, batch] of standingCols.entries()) bunch(ctx, marble[i], batch, 'structure', [0, 0.36, 0]);
  for (const [i, batch] of ruinedCols.entries()) bunch(ctx, marble[i], batch, 'structure', [0, 0.24, 0]);
  bunch(ctx, marble[1], capitals, 'structure', [0, 0.36, 0]);

  // Properly Proportioned Classical Doric Entablature (h = 0.34: Architrave + Taenia + 3-grooved Triglyphs + Metopes + Geison)!
  const entabY = colY + colH + 0.10; // 1.592
  const entablature: THREE.BufferGeometry[] = [];
  const triglyphs: THREE.BufferGeometry[] = [];
  const beamRuns: Array<[number, number, number, number]> = [
    [0, halfD, 3.04, 0.28],       // Full West facade
    [0, -halfD, 3.04, 0.28],      // Full East facade
    [-halfW, 0, 0.28, 7.12],      // Full North flank
    [halfW, -2.42, 0.28, 2.28],   // Intact East-South flank
    [halfW, 2.22, 0.28, 2.68],    // Intact West-South flank
    // Inner hexastyle architraves
    [0, 2.82, 2.18, 0.21],
    [0, -2.82, 2.18, 0.21],
  ];
  for (const [bx, bz, bw, bd] of beamRuns) {
    // Architrave (0.14) + Taenia (0.025) + Frieze backing (0.13) + Overhanging Geison cornice (0.055)
    entablature.push(
      box(bw, 0.14, bd, bx, entabY + 0.07, bz),
      box(bw + 0.03, 0.025, bd + 0.03, bx, entabY + 0.15, bz),
      box(bw - 0.02, 0.13, bd - 0.02, bx, entabY + 0.225, bz),
      box(bw + 0.085, 0.055, bd + 0.085, bx, entabY + 0.315, bz),
    );
    // Authentic 3-grooved Doric Triglyphs along outer faces
    const isOuter = Math.abs(bx) > 1.2 || Math.abs(bz) > 3.1;
    if (!isOuter) continue;
    const longitudinal = bd > bw;
    const span = longitudinal ? bd : bw;
    const count = Math.round(span / 0.21);
    for (let i = 0; i < count; i++) {
      const offset = ((i + 0.5 - count / 2) * span) / count;
      for (const glyph of [-0.018, 0, 0.018]) {
        const g = longitudinal
          ? box(0.024, 0.12, 0.011, bx + Math.sign(bx) * (bw / 2 + 0.004), entabY + 0.225, bz + offset + glyph)
          : box(0.011, 0.12, 0.024, bx + offset + glyph, entabY + 0.225, bz + Math.sign(bz) * (bd / 2 + 0.004));
        triglyphs.push(g);
      }
    }
  }
  bunch(ctx, marble[0], entablature, 'facade', [0, 0.94, 0]);
  bunch(ctx, marble[2], triglyphs, 'facade', [0, 0.94, 0]);

  // Properly Tall Triangular Pediments (h = 0.36): West (+Z) nearly intact with raking cornice; East (-Z) weathered corners!
  const pedY = entabY + 0.342; // 1.934
  const pedH = 0.36;
  // West Pediment (+Z): nearly complete classic triangular silhouette with slight central weathering
  const westTympanum: Plan[] = [
    [-1.56, pedY],
    [1.56, pedY],
    [0.24, pedY + pedH * 0.85],
    [0, pedY + pedH],
    [-0.18, pedY + pedH * 0.9],
  ];
  const westPed: THREE.BufferGeometry[] = [
    relief(westTympanum, 0.24).translate(0, 0, halfD - 0.12),
    // Raking Geison cornice moldings
    bar([-1.62, pedY, halfD], [0, pedY + pedH + 0.03, halfD], 0.058, 0.34),
    bar([1.62, pedY, halfD], [0, pedY + pedH + 0.03, halfD], 0.058, 0.34),
  ];
  bunch(ctx, marble[0], westPed, 'crown', [0, 1.32, 0]);

  // East Pediment (-Z): authentic surviving left & right triangular wings with weathered open center
  const eastLeft: Plan[] = [
    [-1.56, pedY],
    [-0.45, pedY],
    [-0.48, pedY + pedH * 0.68],
    [-0.95, pedY + pedH * 0.40],
  ];
  const eastRight: Plan[] = [
    [0.62, pedY],
    [1.56, pedY],
    [0.82, pedY + pedH * 0.46],
    [0.65, pedY + pedH * 0.52],
  ];
  const eastPed: THREE.BufferGeometry[] = [
    relief(eastLeft, 0.24).translate(0, 0, -halfD - 0.12),
    relief(eastRight, 0.24).translate(0, 0, -halfD - 0.12),
    bar([-1.62, pedY, -halfD], [-0.46, pedY + pedH * 0.72, -halfD], 0.055, 0.33),
    bar([1.62, pedY, -halfD], [0.64, pedY + pedH * 0.56, -halfD], 0.055, 0.33),
  ];
  bunch(ctx, marble[1], eastPed, 'crown', [0, 1.32, 0]);

  // Inner Cella / Naos Sanctuary Walls (intact West Opisthodomos wall & North wall, blasted middle South wall).
  const cella: THREE.BufferGeometry[][] = [[], [], [], []];
  const cellaWalls: Array<[number, number, number, number, number]> = [
    [-0.96, 0.0, 4.72, Math.PI / 2, 10], // Tall North Cella wall
    [0.96, -1.62, 1.54, Math.PI / 2, 7], // South-East wall
    [0.96, 1.62, 1.54, Math.PI / 2, 9],  // South-West wall
    [0, 2.32, 1.96, 0, 10],              // West cross wall
    [0, 0.85, 1.96, 0, 6],               // Inner partition dividing Parthenon treasury & Athena Naos
    [0, -2.32, 1.96, 0, 8],              // East cross wall (with monumental doorway gap)
  ];
  for (const [j, [wx, wz, len, rot, maxLayers]] of cellaWalls.entries()) {
    const count = Math.max(4, Math.ceil(len / 0.28));
    for (let layer = 0; layer < maxLayers; layer++) {
      for (let i = 0; i < count; i++) {
        // Leave central monumental doorway open on East & West cross walls
        if ((j === 3 || j === 5) && Math.abs(i - (count - 1) / 2) < 0.9 && layer < 7) continue;
        const seed = j * 811 + layer * 127 + i;
        if (layer >= maxLayers - 2 && variation(seed + 857) < 0.38) continue;
        const offset = -len / 2 + (len * (i + 0.5)) / count;
        const g = box(len / count - 0.008, 0.11, 0.18, offset, colY + 0.055 + layer * 0.112, 0)
          .rotateY(rot)
          .translate(wx, 0, wz);
        cella[Math.floor(variation(seed + 7) * 4)].push(g);
      }
    }
  }
  for (const [i, batch] of cella.entries()) bunch(ctx, marble[i], batch, 'structure', [0, 0.16, 0]);
}
