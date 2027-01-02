import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  gridSurface,
  lathe,
  loftPlans,
  pbrMat,
  relief,
  semicircularArch,
  shape,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

const UNIT = 20;
const TURN = Math.PI * 2;
type Geometry = THREE.BufferGeometry;
type Opening = [axis: number, width: number, stem: number, sill: number];

function rectangularProfile(width: number, bottom: number, top: number): Plan[] {
  return [
    [-width / 2, bottom],
    [width / 2, bottom],
    [width / 2, top],
    [-width / 2, top],
  ];
}

/**
 * Generates a ribbed Byzantine lead-covered dome or half-dome without degenerate
 * pole triangles (clamps pole radius to small non-zero collar).
 */
function coveredDome(
  x: number,
  z: number,
  rx: number,
  rz: number,
  sill: number,
  rise: number,
  start: number,
  sweep: number,
  panels: number,
  ribScale = 1,
  radialSteps = 16,
) {
  const maxElev = Math.PI / 2 - 0.012;
  const surface = (a: number, h: number, extra = 0): Point => {
    const r = Math.cos(h);
    return [
      x + (rx + extra) * r * Math.sin(a),
      sill + (rise + extra) * Math.sin(h),
      z + (rz + extra) * r * Math.cos(a),
    ];
  };
  const roof = gridSurface(panels * 2, radialSteps, (u, v) =>
    surface(start + sweep * (1 - u), v * maxElev),
  );
  // Subtle horizontal lead-sheet lap courses + panel seams
  const seams: Geometry[] = [];
  for (const frac of [0.28, 0.56, 0.80]) {
    const h0 = frac * maxElev;
    const dh = 0.016;
    seams.push(
      gridSurface(Math.max(12, panels), 1, (u, v) =>
        surface(start + sweep * (1 - u), h0 + (v - 0.5) * dh, 0.045),
      ),
    );
  }
  const ribs: Geometry[] = [];
  const ribW = Math.max(0.055, (rx + rz) * 0.0034);
  const ribD = Math.max(0.045, 0.068 * ribScale);
  const ribSegs = panels >= 36 ? 14 : 12;
  for (let i = 0; i < panels; i++) {
    const a = start + (0.5 + i) * (sweep / panels);
    let prev = surface(a, 0, 0.075 * ribScale);
    for (let step = 1; step <= ribSegs; step++) {
      const curr = surface(a, (step / ribSegs) * maxElev, 0.075 * ribScale);
      ribs.push(bar(prev, curr, ribW, ribD));
      prev = curr;
    }
  }
  return { roof, seams, ribs };
}

/**
 * Creates a clean faceted Ottoman alem finial (collar + 3 graduated spheres + upward crescent)
 * with zero degenerate pole triangles, seated squarely on the spire tip.
 */
function buildAlemFinial(
  x: number,
  baseY: number,
  z: number,
  totalHeight: number,
  baseRadius: number,
  includeOnionCollar = false,
): Geometry[] {
  const parts: Geometry[] = [];
  const scale = totalHeight / 1.03;
  if (includeOnionCollar) {
    // Gilded ribbed pumpkin/onion collar (kubbe alemi) clearly visible at the main dome crown
    parts.push(
      lathe(
        [
          [baseRadius * 1.15, 0],
          [baseRadius * 1.28, 0.24],
          [baseRadius * 1.18, 0.52],
          [baseRadius * 0.85, 0.82],
          [baseRadius * 0.32, 1.08],
          [baseRadius * 0.22, 1.22],
        ],
        x,
        baseY,
        z,
        20,
      ),
    );
    const stemBase = baseY + 1.12;
    const stemH = totalHeight - 1.12;
    parts.push(
      lathe(
        [
          [0.24, 0],
          [0.14, stemH * 0.14],
          [0.28, stemH * 0.28],
          [0.11, stemH * 0.42],
          [0.22, stemH * 0.56],
          [0.09, stemH * 0.69],
          [0.15, stemH * 0.79],
          [0.055, stemH * 0.90],
        ],
        x,
        stemBase,
        z,
        16,
      ),
    );
    parts.push(
      new THREE.TorusGeometry(0.42, 0.068, 8, 22, Math.PI * 1.52)
        .rotateZ(Math.PI * 0.74)
        .translate(x, baseY + totalHeight - 0.36, z),
    );
  } else {
    // Minaret alem: seated sleeve + 3 small graduated spheres + miniature crescent
    const r0 = Math.max(0.09, baseRadius);
    parts.push(
      lathe(
        [
          [r0, 0],
          [r0 * 0.65, 0.16 * scale],
          [r0 * 1.45, 0.30 * scale],
          [r0 * 0.55, 0.44 * scale],
          [r0 * 1.18, 0.57 * scale],
          [r0 * 0.48, 0.68 * scale],
          [r0 * 0.86, 0.78 * scale],
          [r0 * 0.35, 0.92 * scale],
        ],
        x,
        baseY,
        z,
        12,
      ),
    );
    const cresR = Math.max(0.14, 0.16 * scale);
    parts.push(
      new THREE.TorusGeometry(cresR, Math.max(0.024, cresR * 0.20), 6, 16, Math.PI * 1.48)
        .rotateZ(Math.PI * 0.76)
        .translate(x, baseY + totalHeight - cresR * 0.95, z),
    );
  }
  return parts;
}

export function buildHagiaSophia(ctx: ArchitectureBuilderContext) {
  // === Authentic Istanbul Hagia Sophia PBR Material Palette ===
  // Derived directly from exterior photography (sw-classic, dome-exterior, east-apse, west-narthex):
  // - Warm dusty salmon/ochre Fossati exterior plaster (not bubblegum pink)
  // - Vivid burnt terracotta inside deep recessed N/S tympanum arches & 3-sided East apse
  // - Weathered ashlar Istanbul limestone on lower massive buttresses, East battered piers & minaret bases
  // - Pale silvery-pewter lead on main dome, semidomes, exedrae & vaults
  // - Dark charcoal-slate lead on the 40-window drum, 40 projecting spurs & stepped shoulder
  const plaster = stone(ctx, 0xbd8a76, 0.87, 0, 'plaster');
  const plasterLight = stone(ctx, 0xc89885, 0.85, 0, 'plaster');
  const plasterOchre = stone(ctx, 0xb06f5a, 0.89, 0, 'plaster');
  const plasterDeep = stone(ctx, 0x925b4b, 0.91, 0, 'plaster');
  const brick = stone(ctx, 0xab4f39, 0.88, 0, 'masonry');
  const byzantineBrick = stone(ctx, 0xb37d68, 0.89, 0, 'masonry');
  const exposedMasonry = stone(ctx, 0x948474, 0.91, 0, 'masonry');
  const ashlar = stone(ctx, 0xb9b0a0, 0.86, 0, 'sandstone');
  const pale = stone(ctx, 0xc9c1b2, 0.83, 0, 'sandstone');
  const weatheredStone = stone(ctx, 0xa29889, 0.90, 0, 'sandstone');
  const seBrick = stone(ctx, 0xa6533b, 0.87, 0, 'masonry');
  const bronze = stone(ctx, 0x4b3d30, 0.62, 0.44, 'bronze');
  const doorBronze = stone(ctx, 0x6b5741, 0.54, 0.48, 'bronze');
  const gold = stone(ctx, 0xd4a63a, 0.26, 0.86, 'gildedMetal');
  // S08 (2026-04-28): northeast minaret restored with timber külah and coated copper alem
  const neKulahTimber = stone(ctx, 0x584638, 0.79, 0, 'timber');
  const neCopperAlem = stone(ctx, 0xb26e41, 0.36, 0.72, 'bronze');
  // Silvery-pewter weathered lead for main dome, semidomes, exedrae & vaulted roofs
  const lead = pbrMat(ctx, {
    color: 0x8b9196,
    roughness: 0.68,
    metalness: 0.25,
    surface: 'wroughtIron',
    side: THREE.DoubleSide,
  });
  // Dark charcoal-slate lead for the 40-window drum piers, window hoods & shoulder corona
  const drumLead = pbrMat(ctx, {
    color: 0x3b4248,
    roughness: 0.73,
    metalness: 0.24,
    surface: 'wroughtIron',
    side: THREE.DoubleSide,
  });
  // Darker pewter for standing-seam dome ribs & roof laps
  const lap = pbrMat(ctx, {
    color: 0x5d646b,
    roughness: 0.72,
    metalness: 0.26,
    surface: 'wroughtIron',
    side: THREE.DoubleSide,
  });
  const vault = pbrMat(ctx, {
    color: 0x997d63,
    roughness: 0.88,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const glass = ctx.registerNightGlow(
    stone(ctx, 0x2a3138, 0.32, 0.10, 'architecturalGlass'),
    0xffcb80,
    0.58,
    0,
  );
  // Subtle weathered dark slate-teal mosaic band under minaret cones
  const tile = stone(ctx, 0x426168, 0.42, 0.08, 'glazedCeramic');

  const add = (
    id: string,
    mat: THREE.Material,
    pieces: Geometry[],
    layer: Parameters<typeof bunch>[3],
    lift: Point,
    role: Parameters<typeof bunch>[5] = 'stone',
  ) => {
    if (!pieces.length) return;
    const mesh = bunch(
      ctx,
      mat,
      pieces.map((g) => g.scale(1 / UNIT, 1 / UNIT, 1 / UNIT)),
      layer,
      lift,
      role,
    );
    if (mesh) mesh.name = 'hagia-sophia:' + id;
  };

  const wallPanel = (
    wall: Geometry[],
    frames: Geometry[],
    panes: Geometry[],
    outer: Plan[],
    openings: Opening[],
    depth: number,
    angle: number,
    x: number,
    z: number,
    margin = 0.42,
    addSill = true,
    addMullion = false,
  ) => {
    const place = (g: Geometry) => g.rotateY(angle).translate(x, 0, z);
    const face = shape(outer);
    for (const [u, w, stem, sill] of openings) {
      const aperture = semicircularArch(w, stem, sill, u, 10);
      face.holes.push(shape(aperture));
      const surround = semicircularArch(w + margin, stem + 0.09, sill - 0.08, u, 10);
      const arch = shape(surround);
      arch.holes.push(shape(aperture));
      frames.push(
        place(
          new THREE.ExtrudeGeometry(arch, { depth: 0.22, bevelEnabled: false }).translate(
            0,
            0,
            depth - 0.04,
          ),
        ),
      );
      if (addSill) {
        frames.push(place(box(w + margin + 0.08, 0.20, 0.64, u, sill - 0.11, depth + 0.06)));
      }
      panes.push(place(relief(aperture, 0.14).translate(0, 0, depth * 0.20)));
      if (addMullion && sill > 3 && w >= 1.25) {
        frames.push(
          place(
            box(0.10, stem + w * 0.43, 0.16, u, sill + (stem + w * 0.43) / 2, depth * 0.22),
          ),
        );
      }
    }
    wall.push(place(new THREE.ExtrudeGeometry(face, { depth, bevelEnabled: false })));
  };

  // =========================================================================
  // 1. GROUNDING PLINTH & SIDE GALLERIES (c01-*, c11-*)
  // Grounded flush at Y = 0.00 (no subterranean slab, minY = 0, belowGround = 0)
  // =========================================================================
  add(
    'c01-footings',
    ashlar,
    [
      // Main stepped stone terrace reaching cleanly under west flying buttresses & east apse
      box(106.5, 0.24, 80.5, -5.6, 0.12, -0.5),
      box(101.6, 0.18, 70.6, -5.0, 0.30, 0),
    ],
    'foundation',
    [0, -0.22, 0],
  );

  const walls: Geometry[] = [];
  const trim: Geometry[] = [];
  const glazing: Geometry[] = [];
  const doors: Geometry[] = [];
  const sideLattice: Geometry[] = [];
  const roofs: Geometry[] = [];
  const seams: Geometry[] = [];
  const baseBands: Geometry[] = [];
  const eaveWeathering: Geometry[] = [];

  for (const sign of [-1, 1]) {
    const angle = sign > 0 ? 0 : Math.PI;
    const runs = [
      [-35.7, -23.7, 15.5],
      [-12.9, 12.5, 15.9],
      [24.2, 36.6, 14.7],
    ];
    for (const [a, b, top] of runs) {
      const middle = (a + b) / 2;
      const count = b - a > 20 ? 6 : 3;
      const holes: Opening[] = [];
      for (let i = 0; i < count; i++) {
        const axis = ((i + 0.5) / count - 0.5) * (b - a);
        holes.push([axis, 1.46, 2.2, 3.1], [axis, 1.78, 2.7, 9.35]);
      }
      wallPanel(
        walls,
        trim,
        glazing,
        rectangularProfile(b - a, 0.24, top),
        holes,
        1.85,
        angle,
        middle,
        sign * 32.9,
      );
      const placeSide = (g: Geometry) => g.rotateY(angle).translate(middle, 0, sign * 32.9);
      for (let i = 0; i < count; i++) {
        const axis = ((i + 0.5) / count - 0.5) * (b - a);
        // Upper gallery transennae (2 verticals + 3 horizontals per window)
        for (const offset of [-1.78 * 0.24, 1.78 * 0.24]) {
          const head = 9.35 + 2.7 + Math.sqrt(Math.max(0, 0.89 ** 2 - offset ** 2));
          sideLattice.push(
            placeSide(box(0.075, head - 9.35, 0.13, axis + offset, (head + 9.35) / 2, 1.85 * 0.30)),
          );
        }
        for (const fraction of [0.32, 0.62, 0.88]) {
          sideLattice.push(
            placeSide(box(1.78 * 0.95, 0.07, 0.13, axis, 9.35 + 2.7 * fraction, 1.85 * 0.30)),
          );
        }
        // Lower aisle transennae
        for (const offset of [-1.46 * 0.24, 1.46 * 0.24]) {
          const head = 3.1 + 2.2 + Math.sqrt(Math.max(0, 0.73 ** 2 - offset ** 2));
          sideLattice.push(
            placeSide(box(0.068, head - 3.1, 0.12, axis + offset, (head + 3.1) / 2, 1.85 * 0.30)),
          );
        }
        for (const fraction of [0.36, 0.72]) {
          sideLattice.push(
            placeSide(box(1.46 * 0.94, 0.066, 0.12, axis, 3.1 + 2.2 * fraction, 1.85 * 0.30)),
          );
        }
      }
      // Molded limestone string courses & weathered masonry dado
      trim.push(box(b - a + 0.22, 0.38, 0.46, middle, 8.48, sign * 34.80));
      trim.push(box(b - a + 0.16, 0.24, 0.36, middle, 2.90, sign * 34.82));
      trim.push(box(b - a + 0.20, 0.28, 0.40, middle, top - 0.36, sign * 34.82));
      eaveWeathering.push(box(b - a - 0.30, 0.54, 0.09, middle, top - 0.96, sign * 34.86));
      baseBands.push(box(b - a - 0.12, 2.50, 0.18, middle, 1.48, sign * 34.84));

      // Gently arched vaulted lead gallery roofs
      const innerY = top + 2.25;
      const outerY = top - 0.14;
      const roofY = (v: number) => innerY + (outerY - innerY) * v + 0.62 * Math.sin(Math.PI * v);
      roofs.push(
        gridSurface(10, 10, (u, v) => [
          a + u * (b - a),
          roofY(v),
          sign * (20.7 + 14.0 * v),
        ]),
      );
      for (let seamX = a + 1.4; seamX < b; seamX += 2.6) {
        seams.push(
          gridSurface(1, 10, (u, v) => [
            seamX + (u - 0.5) * 0.12,
            roofY(v) + 0.05,
            sign * (20.7 + 14.0 * v),
          ]),
        );
      }
      for (const course of [0.30, 0.62]) {
        seams.push(
          gridSurface(8, 1, (u, v) => {
            const t = course + (v - 0.5) * 0.025;
            return [a + u * (b - a), roofY(t) + 0.05, sign * (20.7 + 14.0 * t)];
          }),
        );
      }
    }
    // Inner gallery nave backing walls & cross-bays
    walls.push(box(73.5, 17.5, 1.64, 0.45, 9.0, sign * 20.99));
    walls.push(
      box(12.2, 19.0, 2.0, 18.5, 9.75, sign * 27.3),
      box(10.82, 19.2, 2.0, -18.3, 9.85, sign * 26.7),
    );
  }

  // East end side-aisle walls flanking the polygonal apse + upper arched gallery lunette windows
  for (const sign of [-1, 1]) {
    wallPanel(
      walls,
      trim,
      glazing,
      rectangularProfile(26.4, 0.24, 15.6),
      [
        [-7.1, 1.7, 1.7, 4.9],
        [0, 2.1, 2.1, 9.8],
        [4.4, 1.7, 1.9, 9.8],
      ],
      1.84,
      Math.PI / 2,
      34.7,
      sign * 21.42,
    );
    // Iconic arched triple-window lunettes visible above the East battered limestone piers (east-apse.jpg)
    const lunetteZ = sign * 24.4;
    const lunetteW = 8.4;
    const lunetteArch = semicircularArch(lunetteW, 1.4, 13.8, 0, 16);
    const lunetteFrame = shape(semicircularArch(lunetteW + 1.15, 1.55, 13.6, 0, 16));
    lunetteFrame.holes.push(shape(lunetteArch));
    walls.push(
      new THREE.ExtrudeGeometry(lunetteFrame, { depth: 1.5, bevelEnabled: false })
        .rotateY(Math.PI / 2)
        .translate(35.0, 0, lunetteZ),
    );
    glazing.push(relief(lunetteArch, 0.14).rotateY(Math.PI / 2).translate(35.42, 0, lunetteZ));
    // Two slender stone piers dividing the East side-aisle lunette into 3 bays + crisp white grid
    for (const dz of [-1.45, 1.45]) {
      const h = 1.4 + Math.sqrt(Math.max(0, (lunetteW / 2) ** 2 - dz ** 2));
      trim.push(box(0.32, h, 0.34, 35.85, 13.8 + h / 2, lunetteZ + dz));
    }
    for (let k = -3; k <= 3; k++) {
      const dz = k * 1.02;
      const h = 1.4 + Math.sqrt(Math.max(0, (lunetteW / 2 - 0.15) ** 2 - dz ** 2));
      if (h > 0.6) sideLattice.push(box(0.10, h, 0.08, 35.75, 13.8 + h / 2, lunetteZ + dz));
    }
    for (const dy of [1.2, 2.5, 3.8]) {
      const span = 2 * Math.sqrt(Math.max(0, (lunetteW / 2 - 0.15) ** 2 - Math.max(0, dy - 1.4) ** 2));
      if (span > 1.0) sideLattice.push(box(0.10, 0.08, span, 35.75, 13.8 + dy, lunetteZ));
    }
    // Lead barrel-vault roof running INWARD (-X) behind the East side-aisle lunette arch (never poking outward!)
    roofs.push(
      gridSurface(8, 12, (u, v) => {
        const a = Math.PI * v;
        const r = lunetteW / 2 + 0.52;
        return [36.45 - u * 5.2, 15.15 + Math.sin(a) * r, lunetteZ + Math.cos(a) * r];
      }),
    );
  }

  add('c01-side-gallery-walls', plaster, walls, 'structure', [0, 0.35, 0]);
  add('c01-reveals-and-sills', ashlar, trim, 'facade', [0, 0.35, 0]);
  add('c01-side-gallery-stone-transenna', pale, sideLattice, 'facade', [0, 0.35, 0]);
  add('c01-recessed-glazing', glass, glazing, 'facade', [0, 0.35, 0], 'glazing');
  add('c11-exposed-masonry-bands', exposedMasonry, baseBands, 'facade', [0, 0.35, 0]);
  add('c11-eave-weathering', weatheredStone, eaveWeathering, 'facade', [0, 0.35, 0]);

  // =========================================================================
  // 2. FOUR PRIMARY PIERS, PENDENTIVES, TRANSVERSE ARCHES & N/S BUTTRESS TOWERS (c02-*, c06-*)
  // =========================================================================
  const mainPiers: Geometry[] = [];
  const pendentives: Geometry[] = [];
  const transverseArches: Geometry[] = [];
  const buttresses: [Geometry[], Geometry[]] = [[], []];
  const copings: Geometry[] = [];
  const buttressBases: Geometry[] = [];
  const buttressArcades: Geometry[] = [];
  const buttressArcadeRings: Geometry[] = [];
  const buttressArcadeLattice: Geometry[] = [];
  const buttressLowerStone: Geometry[] = [];
  const buttressRoundels: Record<string, Geometry[]> = {};
  const buttressSlits: Record<string, Geometry[]> = {};

  for (const sign of [-1, 1]) {
    const archCrown: Plan[] = [
      [-17.99, 25.66],
      [-17.99, 41.35],
      [17.99, 41.35],
      [17.99, 25.66],
      ...semicircularArch(30.6, 0, 25.66, 0, 36).slice(1, -1).reverse(),
    ];
    transverseArches.push(
      relief(archCrown, 3.1)
        .rotateY(sign * Math.PI / 2)
        .translate(sign * 13.65, 0, 0),
    );
    for (const end of [-1, 1]) {
      const x = end * 18.6;
      mainPiers.push(
        box(7.5, 25.2, 6.8, x, 12.85, sign * 18.84),
        box(9.4, 1.0, 8.1, x, 25.45, sign * 18.84),
      );
      const a0 = (sign > 0 ? (end > 0 ? 0 : 3) : end > 0 ? 1 : 2) * (Math.PI / 2);
      pendentives.push(
        gridSurface(20, 12, (u, v) => {
          const a = a0 + u * (Math.PI / 2);
          const outer = 15.60 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
          const r = 15.60 + (outer - 15.60) * v;
          return [
            Math.sin(a) * r,
            26 + Math.sqrt(Math.max(0, 2 * 15.6 ** 2 - r * r)),
            Math.cos(a) * r,
          ];
        }),
      );

      // Authentic N/S Monumental Buttress Towers (dome-exterior.jpg & sw-classic.jpg):
      // Massive battered lower ashlar piers -> tall crisp vertical rose-plaster stair towers ->
      // semicircular barrel-vaulted stone-rimmed hoods with carved 8-petal rosette roundel & slim dark slit
      const steps: [number, number, number, number][] =
        sign < 0
          ? [
              [0.24, 13.0, 8.2, 23.0],
              [13.0, 22.8, 7.2, 18.2],
              [22.8, 34.0, 6.0, 11.4],
              [34.0, 41.2, 5.1, 7.8],
            ]
          : [
              [0.24, 14.8, 9.2, 24.8],
              [14.8, 26.8, 8.0, 18.6],
              [26.8, 36.4, 7.0, 11.6],
              [36.4, 41.4, 6.4, 7.8],
            ];

      for (const [stepIndex, [lower, upper, width, depth]] of steps.entries()) {
        const centerZ = sign * (14.5 + depth / 2);
        if (stepIndex === 0) {
          buttressBases.push(box(width + 0.24, 2.30, depth + 0.20, x, 1.38, centerZ));
          // Lower battered pale-limestone facing jacket (cleanly proud by +0.25 m, NO Z-fighting with plaster!)
          const stoneOuterZ = sign * (14.5 + depth + 0.25);
          const zMinB = Math.min(sign * 14.5, stoneOuterZ);
          const zMaxB = Math.max(sign * 14.5, stoneOuterZ);
          const topDepth0 = depth * 0.88;
          const topInner0 = sign * (14.5 + depth + 0.25 - topDepth0);
          buttressLowerStone.push(
            loftPlans(
              [
                [x - width * 0.535, zMinB],
                [x + width * 0.535, zMinB],
                [x + width * 0.535, zMaxB],
                [x - width * 0.535, zMaxB],
              ],
              [
                [x - width * 0.445, Math.min(topInner0, stoneOuterZ)],
                [x + width * 0.445, Math.min(topInner0, stoneOuterZ)],
                [x + width * 0.445, Math.max(topInner0, stoneOuterZ)],
                [x - width * 0.445, Math.max(topInner0, stoneOuterZ)],
              ],
              lower,
              upper,
            ),
          );
          // Recessed arched passage on step 0 sitting cleanly flush on stoneOuterZ
          const arcWidth = width * 0.46;
          const arcStem = 3.2;
          const arcSill = 0.25;
          const aperture = semicircularArch(arcWidth, arcStem, arcSill, 0, 12);
          const angle = sign > 0 ? 0 : Math.PI;
          buttressArcades.push(relief(aperture, 0.22).rotateY(angle).translate(x, 0, stoneOuterZ));
          const ring = shape(semicircularArch(arcWidth + 0.56, arcStem + 0.14, arcSill - 0.01, 0, 12));
          ring.holes.push(shape(aperture));
          buttressArcadeRings.push(
            new THREE.ExtrudeGeometry(ring, { depth: 0.30, bevelEnabled: false })
              .rotateY(angle)
              .translate(x, 0, stoneOuterZ),
          );
          buttressArcadeLattice.push(
            box(arcWidth * 0.88, 0.10, 0.12, 0, arcSill + arcStem, 0)
              .rotateY(angle)
              .translate(x, 0, stoneOuterZ + sign * 0.14),
          );
          copings.push(
            box(width * 0.92, 0.32, topDepth0 + 0.30, x, upper, (topInner0 + stoneOuterZ) / 2),
          );
          // Keep core structural anchor in c06-stepped-buttress-i recessed well inside stoneOuterZ (zero Z-fighting)
          // while extending cleanly beyond the ±34.75 m side-gallery wall line
          const coreDepth = depth - 1.2;
          buttresses[sign > 0 ? 1 : 0].push(
            box(width * 0.72, upper - lower - 0.2, coreDepth, x, (lower + upper) / 2, sign * (14.5 + coreDepth / 2)),
          );
          continue;
        }

        if (stepIndex === steps.length - 1) {
          // Barrel-vaulted upper tower hood (exact silhouette from dome-exterior.jpg)
          const rise = width * 0.46;
          const shoulder = upper - rise;
          const capWidth = width;
          const capDepth = depth * 0.94;
          const outerZ = sign * (14.5 + depth);
          const topInnerZ = sign * (14.5 + depth - capDepth);
          const zMinTop = Math.min(topInnerZ, outerZ);
          const zMaxTop = Math.max(topInnerZ, outerZ);
          const bottomHalf = width * 0.54;
          const bottomPlan: Plan[] = [
            [x - bottomHalf, Math.min(sign * 14.5, outerZ)],
            [x + bottomHalf, Math.min(sign * 14.5, outerZ)],
            [x + bottomHalf, Math.max(sign * 14.5, outerZ)],
            [x - bottomHalf, Math.max(sign * 14.5, outerZ)],
          ];
          const topPlan: Plan[] = [
            [x - capWidth / 2, zMinTop],
            [x + capWidth / 2, zMinTop],
            [x + capWidth / 2, zMaxTop],
            [x - capWidth / 2, zMaxTop],
          ];
          const barrelProfile = semicircularArch(capWidth, 0, shoulder, 0, 24).map(
            ([px, py]) => [px, shoulder + (py - shoulder) * (rise / (capWidth / 2))] as Plan,
          );
          buttresses[sign > 0 ? 1 : 0].push(
            loftPlans(bottomPlan, topPlan, lower, shoulder),
            relief(barrelProfile, capDepth).translate(x, 0, zMinTop),
          );
          // Clean solid curved stone coping hugging the top of the barrel vault (no floating wireframe outline!)
          copings.push(
            gridSurface(16, 2, (u, v) => {
              const a = Math.PI * u;
              const rx = capWidth / 2 + 0.14;
              const ry = rise + 0.14;
              return [
                x + Math.cos(a) * rx,
                shoulder + Math.sin(a) * ry,
                zMinTop + v * capDepth,
              ];
            }),
          );

          // Sculpted 8-petal rosette roundel medallion + dark vertical slit window beneath (dome-exterior.jpg)
          const faceZ = outerZ;
          const key = (sign < 0 ? 'n' : 's') + (end < 0 ? 'w' : 'e');
          const roundel: Geometry[] = [];
          const radius = width * 0.22;
          const roundelY = upper - radius - 0.38;
          roundel.push(
            new THREE.CylinderGeometry(radius, radius, 0.14, 24)
              .rotateX(Math.PI / 2)
              .translate(x, roundelY, faceZ + sign * 0.05),
          );
          roundel.push(
            new THREE.TorusGeometry(radius, 0.085, 6, 24).translate(x, roundelY, faceZ + sign * 0.12),
          );
          roundel.push(
            new THREE.TorusGeometry(radius * 0.56, 0.055, 5, 16).translate(
              x,
              roundelY,
              faceZ + sign * 0.14,
            ),
          );
          // 8 radial rosette ribs (4 crossed diameters at 0°, 45°, 90°, 135°)
          for (let r = 0; r < 4; r++) {
            roundel.push(
              box(radius * 1.65, 0.075, 0.10, 0, 0, 0)
                .rotateZ((r * Math.PI) / 4)
                .translate(x, roundelY, faceZ + sign * 0.14),
            );
          }
          buttressRoundels[key] = roundel;

          const slits: Geometry[] = [];
          // Prominent vertical dark slit right below the roundel + secondary lower slit
          slits.push(box(0.32, 1.85, 0.18, x, shoulder - 0.95, faceZ + sign * 0.08));
          slits.push(box(0.28, 0.95, 0.18, x, lower + (shoulder - lower) * 0.34, faceZ + sign * 0.08));
          buttressSlits[key] = slits;
        } else {
          const outerZ = sign * (14.5 + depth);
          const topDepth = depth * 0.88;
          const topWidth = width * 0.86;
          const bottomHalf = width * 0.52;
          const topInnerZ = sign * (14.5 + depth - topDepth);
          const zMinBottom = Math.min(sign * 14.5, outerZ);
          const zMaxBottom = Math.max(sign * 14.5, outerZ);
          const zMinTop = Math.min(topInnerZ, outerZ);
          const zMaxTop = Math.max(topInnerZ, outerZ);
          const bottomPlan: Plan[] = [
            [x - bottomHalf, zMinBottom],
            [x + bottomHalf, zMinBottom],
            [x + bottomHalf, zMaxBottom],
            [x - bottomHalf, zMaxBottom],
          ];
          const topPlan: Plan[] = [
            [x - topWidth / 2, zMinTop],
            [x + topWidth / 2, zMinTop],
            [x + topWidth / 2, zMaxTop],
            [x - topWidth / 2, zMaxTop],
          ];
          buttresses[sign > 0 ? 1 : 0].push(loftPlans(bottomPlan, topPlan, lower, upper));
          copings.push(
            box(topWidth + 0.30, 0.30, topDepth + 0.28, x, upper, (topInnerZ + outerZ) / 2),
          );
        }
      }
    }
  }

  add('c02-primary-four-piers', plaster, mainPiers, 'structure', [0, 0.72, 0]);
  add('c02-four-pendentives', vault, pendentives, 'structure', [0, 0.72, 0]);
  add('c02-transverse-arches', plaster, transverseArches, 'structure', [0, 0.72, 0]);
  buttresses.forEach((pieces, i) =>
    add('c06-stepped-buttress-' + i, plasterLight, pieces, 'structure', [0, 0.55, i ? 0.34 : -0.34]),
  );
  add('c06-buttress-lower-stone', ashlar, buttressLowerStone, 'structure', [0, 0.55, 0]);
  add('c06-buttress-cap-courses', ashlar, copings, 'facade', [0, 0.58, 0]);
  add('c06-buttress-base-bands', exposedMasonry, buttressBases, 'facade', [0, 0.55, 0]);
  add('c06-buttress-arcade-fills', plasterDeep, buttressArcades, 'facade', [0, 0.55, 0]);
  add('c06-buttress-arcade-rings', pale, buttressArcadeRings, 'facade', [0, 0.55, 0]);
  add('c06-buttress-arcade-lattice', pale, buttressArcadeLattice, 'facade', [0, 0.55, 0]);

  // Battered limestone side buttresses (N/S flanks) + Twin massive East battered limestone piers (east-apse.jpg)
  const sideButtresses: Geometry[] = [];
  const sideButtressCaps: Geometry[] = [];
  const sideButtressBases: Geometry[] = [];
  const sideButtressBelts: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const inner = sign * 34.0;
    const outer = sign * 38.6;
    const zMin = Math.min(inner, outer);
    const zMax = Math.max(inner, outer);
    const stations: [number, number][] = [
      [-35.6, 11.4],
      [-23.72, 14.3],
      [-12.88, 15.0],
      [12.45, 15.0],
      [24.2, 14.2],
      [36.55, 11.6],
    ];
    for (const [x, top] of stations) {
      const bottomPlan: Plan[] = [
        [x - 1.85, zMin],
        [x + 1.85, zMin],
        [x + 1.85, zMax],
        [x - 1.85, zMax],
      ];
      const topPlan: Plan[] = [
        [x - 1.10, zMin],
        [x + 1.10, zMin],
        [x + 1.10, sign * 36.25],
        [x - 1.10, sign * 36.25],
      ];
      sideButtresses.push(loftPlans(bottomPlan, topPlan, 0.24, top));
      sideButtressCaps.push(box(2.44, 0.30, 2.55, x, top + 0.14, sign * 35.15));
      sideButtressBases.push(box(4.20, 1.95, 4.75, x, 1.22, sign * 36.30));
      sideButtressBelts.push(box(2.90, 0.30, 2.85, x, top * 0.52, sign * 35.30));
    }

    // Twin iconic massive battered ashlar-limestone East Buttress Piers flanking the 3-sided East Apse (east-apse.jpg)
    const eastZIn = sign * 9.8;
    const eastZOut = sign * 24.8;
    const ezMin = Math.min(eastZIn, eastZOut);
    const ezMax = Math.max(eastZIn, eastZOut);
    sideButtresses.push(
      loftPlans(
        [
          [35.8, ezMin],
          [42.4, ezMin],
          [42.4, ezMax],
          [35.8, ezMax],
        ],
        [
          [35.8, ezMin + 0.4],
          [39.2, ezMin + 0.4],
          [39.2, ezMax - 0.4],
          [35.8, ezMax - 0.4],
        ],
        0.24,
        13.2,
      ),
    );
    sideButtressCaps.push(box(3.8, 0.36, 14.6, 37.5, 13.36, sign * 17.3));
    sideButtressBases.push(box(7.0, 2.2, 15.6, 39.1, 1.34, sign * 17.3));
  }
  add('c06-side-batter-buttresses', ashlar, sideButtresses, 'structure', [0, 0.46, 0]);
  add('c06-side-buttress-caps', pale, sideButtressCaps, 'facade', [0, 0.46, 0]);
  add('c06-side-buttress-bases', weatheredStone, sideButtressBases, 'structure', [0, 0.46, 0]);
  add('c06-side-buttress-belts', pale, sideButtressBelts, 'facade', [0, 0.46, 0]);

  for (const [key, pieces] of Object.entries(buttressRoundels)) {
    const south = key[0] === 's';
    const explode: Point = [0, 0.66, south ? 0.30 : -0.30];
    add('c06-buttress-roundel-' + key, pale, pieces, 'facade', explode);
    if (buttressSlits[key].length) {
      add('c06-buttress-slit-' + key, bronze, buttressSlits[key], 'facade', explode, 'dark');
    }
  }

  // =========================================================================
  // 3. NORTH & SOUTH GREAT RECESSED TYMPANUM ARCHES (7 LOWER + 5 GRADUATED UPPER WINDOWS)
  // Matches dome-exterior.jpg & sw-classic.jpg
  // =========================================================================
  const tympana: Geometry[] = [];
  const tympanumTrim: Geometry[] = [];
  const tympanumGlass: Geometry[] = [];
  const tympanumLattice: Geometry[] = [];
  const lowerTympana: Geometry[] = [];
  const outerTympana: Geometry[] = [];
  const outerTympanumTrim: Geometry[] = [];
  const outerNiches: Geometry[] = [];
  const outerNicheRings: Geometry[] = [];
  const tympanumRecess: Geometry[] = [];
  const tympanumRecessTrim: Geometry[] = [];
  const tympanumRecessGlass: Geometry[] = [];
  const tympanumRecessLattice: Geometry[] = [];

  for (const sign of [-1, 1]) {
    // Inner structural 12-window tympanum (all 5 upper windows cross y=35 m, graduated in height!)
    const windows: Opening[] = [];
    for (let i = -3; i <= 3; i++) windows.push([i * 3.55, 1.78, 2.95, 25.2]);
    // Graduated upper 5 windows following the great arch curve (center tallest -> outer shortest)
    const upperSpec: [number, number, number, number][] = [
      [-7.4, 1.48, 2.55, 33.2],
      [-3.85, 1.76, 3.85, 32.8],
      [0, 2.02, 4.95, 32.4],
      [3.85, 1.76, 3.85, 32.8],
      [7.4, 1.48, 2.55, 33.2],
    ];
    for (const spec of upperSpec) windows.push(spec);

    // Visible outer burnt-terracotta recessed tympanum wall (dome-exterior.jpg)
    const recessWindows: Opening[] = [];
    for (let i = -3; i <= 3; i++) recessWindows.push([i * 3.45, 1.74, 2.65, 25.2]);
    const recessUpperSpec: [number, number, number, number][] = [
      [-7.2, 1.42, 2.25, 32.6],
      [-3.7, 1.72, 3.65, 32.2],
      [0, 2.04, 4.85, 31.8],
      [3.7, 1.72, 3.65, 32.2],
      [7.2, 1.42, 2.25, 32.6],
    ];
    for (const spec of recessUpperSpec) recessWindows.push(spec);

    const angle = sign > 0 ? 0 : Math.PI;
    const z = sign * 16.75;
    wallPanel(
      tympana,
      tympanumTrim,
      tympanumGlass,
      semicircularArch(31.5, 4.0, 21.8, 0, 36),
      windows,
      2.17,
      angle,
      0,
      z,
    );
    lowerTympana.push(
      new THREE.ExtrudeGeometry(shape(rectangularProfile(31.6, 0.24, 21.8)), {
        depth: 2.17,
        bevelEnabled: false,
      })
        .rotateY(angle)
        .translate(0, 0, z),
    );

    // Deeply cantilevered outer rose-plaster great arch wall (creates deep shadowed arch soffit!)
    const outerFace = shape(rectangularProfile(33.4, 0.24, 41.35));
    outerFace.holes.push(shape(semicircularArch(26.6, 8.8, 17.0, 0, 36)));
    outerTympana.push(
      new THREE.ExtrudeGeometry(outerFace, { depth: 2.55, bevelEnabled: false })
        .rotateY(angle)
        .translate(0, 0, sign * 18.85),
    );
    // Clean limestone arch extrados molding & upper cornice along top of tympanum wall
    const outerRing = shape(semicircularArch(27.3, 8.8, 16.9, 0, 36));
    outerRing.holes.push(shape(semicircularArch(26.6, 8.8, 17.0, 0, 36)));
    outerTympanumTrim.push(
      new THREE.ExtrudeGeometry(outerRing, { depth: 0.24, bevelEnabled: false })
        .translate(0, 0, 2.42)
        .rotateY(angle)
        .translate(0, 0, sign * 18.85),
      box(33.8, 0.45, 2.85, 0, 41.35, sign * 20.12),
    );

    // Deep arched flank niches right beside the buttress towers (visible in dome-exterior.jpg!)
    for (const nicheX of [-14.75, 14.75]) {
      const niche = semicircularArch(2.15, 2.6, 33.4, 0, 12);
      outerNiches.push(relief(niche, 0.55).rotateY(angle).translate(nicheX, 0, sign * 20.95));
      const nicheRing = shape(semicircularArch(2.55, 2.75, 33.25, 0, 12));
      nicheRing.holes.push(shape(niche));
      outerNicheRings.push(
        new THREE.ExtrudeGeometry(nicheRing, { depth: 0.24, bevelEnabled: false })
          .rotateY(angle)
          .translate(nicheX, 0, sign * 21.30),
      );
    }

    // Vivid burnt-terracotta recessed tympanum face inside the deep vaulted soffit
    wallPanel(
      tympanumRecess,
      tympanumRecessTrim,
      tympanumRecessGlass,
      semicircularArch(26.6, 8.8, 17.0, 0, 36),
      recessWindows,
      0.38,
      angle,
      0,
      sign * 19.35,
      0.22,
    );
    for (const [u, w, stem, sill] of recessWindows) {
      const latticeZ = sign * (19.35 + 0.38 * 0.65);
      for (const offset of [-w * 0.24, w * 0.24]) {
        const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
        tympanumRecessLattice.push(box(0.075, top - sill, 0.12, u + offset, (top + sill) / 2, latticeZ));
      }
      for (const fraction of [0.25, 0.50, 0.75, 0.94]) {
        tympanumRecessLattice.push(box(w * 0.94, 0.068, 0.12, u, sill + stem * fraction, latticeZ));
      }
    }
    for (const [u, w, stem, sill] of windows) {
      for (const offset of [-w * 0.24, w * 0.24]) {
        const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
        tympanumLattice.push(box(0.075, top - sill, 0.12, u + offset, (top + sill) / 2, sign * 17.32));
      }
      for (const fraction of [0.28, 0.56, 0.84]) {
        tympanumLattice.push(box(w * 0.94, 0.07, 0.12, u, sill + stem * fraction, sign * 17.32));
      }
    }
    const outerArc = semicircularArch(31.2, 0, 25.4, 0, 32).slice(1, -1);
    const innerArc = semicircularArch(29.8, 0, 25.4, 0, 32).slice(1, -1);
    tympanumTrim.push(
      relief([...outerArc, ...innerArc.reverse()], 1.1)
        .translate(0, 0, 1.75)
        .rotateY(angle)
        .translate(0, 0, z),
      box(31.0, 0.54, 2.6, 0, 41.25, z),
    );
  }
  add('c06-tympana-with-arched-openings', plasterLight, tympana, 'structure', [0, 0.74, 0]);
  add('c06-lower-tympanum-back-wall', plasterOchre, lowerTympana, 'structure', [0, 0.68, 0]);
  add('c06-tympanum-outer-masonry', plasterLight, outerTympana, 'structure', [0, 0.78, 0]);
  add('c06-tympanum-outer-arch-ring', ashlar, outerTympanumTrim, 'facade', [0, 0.78, 0]);
  add('c06-tympanum-outer-niches', plasterDeep, outerNiches, 'facade', [0, 0.78, 0]);
  add('c06-tympanum-niche-rings', ashlar, outerNicheRings, 'facade', [0, 0.78, 0]);
  add('c06-tympanum-recess-wall', brick, tympanumRecess, 'facade', [0, 0.48, 0]);
  add('c06-tympanum-recess-rings', ashlar, tympanumRecessTrim, 'facade', [0, 0.78, 0]);
  add('c06-tympanum-recess-glass', glass, tympanumRecessGlass, 'facade', [0, 0.78, 0], 'glazing');
  add('c06-tympanum-recess-lattice', pale, tympanumRecessLattice, 'facade', [0, 0.78, 0]);
  add('c06-tympana-arch-rings', pale, tympanumTrim, 'facade', [0, 0.74, 0]);
  add('c06-tympana-deep-glass', glass, tympanumGlass, 'facade', [0, 0.74, 0], 'glazing');
  add('c06-tympanum-stone-lattice', pale, tympanumLattice, 'facade', [0, 0.74, 0]);

  // =========================================================================
  // 4. MAIN DOME (55.60 m INNER / 56.85 m OUTER), 40-WINDOW CHARCOAL-LEAD DRUM & GILDED ALEM (c03-*)
  // Authentic proportions from dome-exterior.jpg & sw-classic.jpg:
  // - Dark charcoal-lead 40-window drum (41.15 -> 46.25 m) with boldly projecting sloped spurs
  // - Silvery-pewter ribbed dome rising 10.45 m cleanly above the drum shoulder (46.40 -> 56.85 m)
  // =========================================================================
  const drum: Geometry[] = [];
  const drumTrim: Geometry[] = [];
  const drumGlass: Geometry[] = [];
  const drumRibs: Geometry[] = [];
  const drumX = 16.0;
  const drumZ = 16.52;
  for (let i = 0; i < 40; i++) {
    const angle = (i + 0.5) * (TURN / 40);
    const ribAngle = i * (TURN / 40);
    const center: Plan = [Math.sin(angle) * drumX, Math.cos(angle) * drumZ];
    const pitch =
      2 * Math.tan(Math.PI / 40) * Math.hypot(drumX * Math.sin(angle), drumZ * Math.cos(angle));
    // Open drum bay: sill = 42.05, stem = 2.65, w = 1.06 -> arch crown = 45.23 (y=44.3 passes cleanly!)
    wallPanel(
      drum,
      drumTrim,
      drumGlass,
      rectangularProfile(pitch + 0.16, 41.15, 46.20),
      [[0, 1.06, 2.65, 42.05]],
      0.78,
      angle,
      ...center,
      0.14,
      false,
      false,
    );
    // Crisp pale-stone transenna mullions inside each of the 40 arched drum windows
    for (const offset of [-0.21, 0.21]) {
      const top = 42.05 + 2.65 + Math.sqrt(Math.max(0, 0.53 ** 2 - offset ** 2));
      drumTrim.push(
        box(0.055, top - 42.05, 0.08, offset, (top + 42.05) / 2, 0.78 * 0.30)
          .rotateY(angle)
          .translate(center[0], 0, center[1]),
      );
    }
    for (const fraction of [0.28, 0.56, 0.84]) {
      drumTrim.push(
        box(1.06 * 0.92, 0.055, 0.08, 0, 42.05 + 2.65 * fraction, 0.78 * 0.30)
          .rotateY(angle)
          .translate(center[0], 0, center[1]),
      );
    }
    // Boldly projecting sloped dark-lead buttress spurs between all 40 windows (iconic serrated silhouette!)
    const spur: Plan[] = [
      [0, 41.25],
      [1.06, 41.25],
      [1.02, 44.85],
      [0.72, 45.95],
      [0.36, 46.48],
      [0, 46.55],
    ];
    drumRibs.push(
      relief(spur, 0.78)
        .rotateY(-Math.PI / 2)
        .translate(0.39, 0, 0.14)
        .rotateY(ribAngle)
        .translate(Math.sin(ribAngle) * drumX, 0, Math.cos(ribAngle) * drumZ),
    );
  }

  // Stepped dark-lead shoulder corona tying the 40 projecting spurs cleanly to the pale lead dome foot
  const shoulderProfile: Plan[] = [
    [16.05, 45.55],
    [16.82, 45.78],
    [17.28, 46.06],
    [17.22, 46.32],
    [16.62, 46.58],
  ];
  const drumShoulder = gridSurface(40, 4, (u, v) => {
    const a = u * TURN;
    const f = v * (shoulderProfile.length - 1);
    const k = Math.min(shoulderProfile.length - 2, Math.floor(f));
    const t = f - k;
    const radius = shoulderProfile[k][0] + (shoulderProfile[k + 1][0] - shoulderProfile[k][0]) * t;
    const y = shoulderProfile[k][1] + (shoulderProfile[k + 1][1] - shoulderProfile[k][1]) * t;
    return [Math.sin(a) * radius, y, Math.cos(a) * radius * (drumZ / drumX)];
  });
  const drumBaseProfile: Plan[] = [
    [15.85, 40.95],
    [16.32, 41.05],
    [16.48, 41.22],
    [16.25, 41.36],
  ];
  const drumBase = gridSurface(40, 4, (u, v) => {
    const a = u * TURN;
    const f = v * (drumBaseProfile.length - 1);
    const k = Math.min(drumBaseProfile.length - 2, Math.floor(f));
    const t = f - k;
    const radius = drumBaseProfile[k][0] + (drumBaseProfile[k + 1][0] - drumBaseProfile[k][0]) * t;
    const y = drumBaseProfile[k][1] + (drumBaseProfile[k + 1][1] - drumBaseProfile[k][1]) * t;
    return [Math.sin(a) * radius, y, Math.cos(a) * radius * (drumZ / drumX)];
  });

  // Proud, full silvery-pewter ribbed main dome (46.40 -> 56.85 m, rise = 10.45 m!)
  const mainRoof = coveredDome(0, 0, 16.56, 17.10, 46.40, 10.45, 0, TURN, 40, 0.92, 18);

  add('c03-forty-window-drum', drumLead, drum, 'structure', [0, 1.12, 0]);
  add('c03-drum-base-cornice', drumLead, [drumBase], 'crown', [0, 1.12, 0], 'dark');
  add('c03-drum-shoulder-cornice', drumLead, [drumShoulder], 'crown', [0, 1.12, 0], 'dark');
  add('c03-drum-radial-spurs', drumLead, drumRibs, 'facade', [0, 1.12, 0]);
  add('c03-drum-reveals', pale, drumTrim, 'facade', [0, 1.12, 0]);
  add('c03-drum-recessed-glass', glass, drumGlass, 'facade', [0, 1.12, 0], 'glazing');
  add('c03-main-lead-shell', lead, [mainRoof.roof], 'crown', [0, 1.54, 0], 'dark');
  add('c03-forty-lead-seams', lap, mainRoof.seams, 'crown', [0, 1.54, 0], 'dark');
  add('c03-forty-lead-ribs', lap, mainRoof.ribs, 'crown', [0, 1.54, 0], 'dark');
  // Exact 30.86 x 31.87 m inner dome span, 55.60 m inner crown
  add(
    'c03-interior-dome-shell',
    vault,
    [
      gridSurface(64, 18, (u, v) => {
        const a = TURN * u;
        const h = v * (Math.PI / 2 - 0.01);
        const r = Math.cos(h);
        return [15.43 * r * Math.sin(a), 44.12 + 11.48 * Math.sin(h), 15.935 * r * Math.cos(a)];
      }),
    ],
    'crown',
    [0, 1.54, 0],
  );
  // Sculpted gilded onion collar + 3-sphere + crescent alem finial (56.65 -> 59.75 m, width < 2.0 m)
  add('c03-gilt-alem', gold, buildAlemFinial(0, 56.65, 0, 3.10, 0.72, true), 'crown', [0, 1.54, 0], 'accent');

  // =========================================================================
  // 5. GREAT SEMIDOMES (E/W), FOUR SCULPTURAL CORNER EXEDRAE (c04-*, c05-*) &
  //    3-SIDED POLYGONAL EAST APSE WITH 5-WINDOW UPPER DRUM (c08-*)
  // =========================================================================
  const hemicycle = (
    id: string,
    x: number,
    z: number,
    r: number,
    a: number,
    spring: number,
    rise: number,
    lower: number,
    count: number,
    windows: number,
    lift: Point,
    options: {
      wallMaterial?: THREE.Material;
      ribScale?: number;
      sweep?: number;
      addSpurs?: boolean;
    } = {},
  ) => {
    const sides: Geometry[] = [];
    const rings: Geometry[] = [];
    const panes: Geometry[] = [];
    const lattice: Geometry[] = [];
    const spurs: Geometry[] = [];
    const sweep = Math.PI * (options.sweep ?? 1);
    const arcStart = a + (Math.PI - sweep) / 2;
    const pitch = sweep / count;
    for (let i = 0; i < count; i++) {
      const rot = arcStart + (i + 0.5) * pitch;
      const radius = r * Math.cos(pitch / 2) - 1.02;
      const width = 2 * r * Math.sin(pitch / 2);
      const bay = Math.round(count / windows);
      const highSill = Math.max(lower + 0.6, spring - 3.15);
      const windowWidth = Math.min(width - 0.55, 1.92);
      const highStem = Math.max(0.85, Math.min(1.85, spring - highSill - windowWidth / 2 - 0.25));
      const holes: Opening[] =
        i % bay === Math.floor(bay / 2) ? [[0, windowWidth, highStem, highSill]] : [];
      const px = x + Math.sin(rot) * radius;
      const pz = z + Math.cos(rot) * radius;
      wallPanel(sides, rings, panes, rectangularProfile(width + 0.14, lower, spring), holes, 1.12, rot, px, pz, 0.28);
      const place = (g: Geometry) => g.rotateY(rot).translate(px, 0, pz);
      for (const [axis, w, stem, sill] of holes) {
        for (const offset of [-w * 0.24, w * 0.24]) {
          const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
          lattice.push(place(box(0.08, top - sill, 0.12, axis + offset, (top + sill) / 2, 1.12 * 0.30)));
        }
        for (const fraction of [0.32, 0.62, 0.88]) {
          lattice.push(place(box(w * 0.94, 0.08, 0.12, axis, sill + stem * fraction, 1.12 * 0.30)));
        }
      }
      // Subtle molded cornice (NO ugly white vertical chalk stripes!)
      rings.push(box(width + 0.18, 0.34, 0.54, 0, spring - 0.14, 0.96).rotateY(rot).translate(px, 0, pz));
      // Authentic stepped masonry buttress spurs around great semidome drums (detail-facade.jpg & west-narthex.jpg)
      if (options.addSpurs && i % 2 === 0) {
        const spurH = Math.min(2.6, spring - lower - 0.4);
        spurs.push(
          box(0.82, spurH, 0.86, 0, spring - spurH / 2 + 0.22, 1.24).rotateY(rot).translate(px, 0, pz),
        );
      }
    }
    const top = coveredDome(
      x,
      z,
      r + 0.30,
      r + 0.30,
      spring - 0.12,
      rise,
      arcStart,
      sweep,
      count * 2,
      options.ribScale ?? 0.86,
      12,
    );
    add(id + '-wall', options.wallMaterial ?? plaster, [...sides, ...spurs], 'structure', lift);
    add(id + '-cornice', ashlar, rings, 'facade', lift);
    if (lattice.length) add(id + '-stone-lattice', pale, lattice, 'facade', lift);
    add(id + '-glazing', glass, panes, 'facade', lift, 'glazing');
    add(id + '-lead', lead, [top.roof], 'crown', lift, 'dark');
    add(id + '-seams', lap, top.seams, 'crown', lift, 'dark');
    add(id + '-ribs', lap, top.ribs, 'crown', lift, 'dark');
  };

  for (const end of [-1, 1]) {
    const east = end > 0;
    const a = east ? 0 : Math.PI;
    const suffix = east ? 'east' : 'west';
    // Great East & West Semidomes (with authentic rhythmic drum buttresses, rising cleanly to ~39.5 m)
    hemicycle(
      'c04-' + suffix,
      end * 15.58,
      0,
      east ? 16.05 : 15.84,
      a,
      east ? 28.4 : 28.0,
      east ? 11.2 : 11.0,
      east ? 17.5 : 17.1,
      15,
      5,
      [end * 0.42, 0.80, 0],
      { wallMaterial: east ? plasterOchre : byzantineBrick, ribScale: 0.88, addSpurs: true },
    );
    // Four Corner Exedrae: REBUILT from flat 0.7 m pancakes to proud sculptural 4.2-4.5 m conches!
    for (const side of [-1, 1]) {
      const dir = a - end * side * 0.24;
      hemicycle(
        'c05-' + suffix + '-' + side,
        end * (east ? 25.0 : 24.2),
        side * 15.0,
        east ? 8.85 : 8.50,
        dir,
        east ? 20.6 : 20.2,
        east ? 4.45 : 4.20,
        east ? 13.4 : 13.0,
        9,
        3,
        [end * 0.51, 0.65, side * 0.22],
        { wallMaterial: east ? plasterOchre : byzantineBrick, ribScale: 0.86, sweep: 0.70 },
      );
    }
  }

  // Authentic 3-SIDED POLYGONAL EAST APSE (east-apse.jpg & detail-facade.jpg):
  // Lower terracotta-rose 3-facet polygon (y=0.24 -> 21.8 m, tip at x=+45.0 m) with 2 tiers x 3 arched windows,
  // vertical corner pilasters, plus curved 5-window upper apse drum & ribbed silvery-lead conch roof!
  {
    const apseCx = 36.6;
    const apseCz = -0.24;
    const apseWalls: Geometry[] = [];
    const apsePilasters: Geometry[] = [];
    const apseTrim: Geometry[] = [];
    const apseGlass: Geometry[] = [];
    const apseLattice: Geometry[] = [];
    const apseDrumGlass: Geometry[] = [];
    const apseDrumLattice: Geometry[] = [];

    // 3 flat polygonal outer faces oriented at azimuths -56°, 0° (+X East), +56°
    // Face center distance 6.86 m + 1.12 m wall + 0.42 m pilaster projection -> exact tip at x = 45.00 m (100.00 m datum!)
    const facetAngles = [Math.PI / 2 - 0.96, Math.PI / 2, Math.PI / 2 + 0.96];
    const facetR = 6.86;
    const facetW = 8.65;
    const polyTop = 21.6;
    for (const rot of facetAngles) {
      const px = apseCx + Math.sin(rot) * facetR;
      const pz = apseCz + Math.cos(rot) * facetR;
      // 2 tiers of monumental arched windows (lower tier < 12 m, upper tall tier > 15 m!)
      const holes: Opening[] = [
        [0, 3.05, 4.35, 5.1], // top ~ 10.97 m (< 12 m)
        [0, 3.15, 4.15, 15.35], // bottom 15.35 m (> 15 m), top ~ 21.07 m
      ];
      wallPanel(
        apseWalls,
        apseTrim,
        apseGlass,
        rectangularProfile(facetW, 0.24, polyTop),
        holes,
        1.12,
        rot,
        px,
        pz,
        0.32,
      );
      const place = (g: Geometry) => g.rotateY(rot).translate(px, 0, pz);
      // Stone transenna grids inside all 6 apse windows
      for (const [axis, w, stem, sill] of holes) {
        for (const offset of [-w * 0.28, 0, w * 0.28]) {
          const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
          apseLattice.push(place(box(0.085, top - sill, 0.12, axis + offset, (top + sill) / 2, 1.12 * 0.30)));
        }
        for (const fraction of [0.22, 0.44, 0.66, 0.88]) {
          apseLattice.push(place(box(w * 0.94, 0.08, 0.12, axis, sill + stem * fraction, 1.12 * 0.30)));
        }
      }
      // Crisp projecting vertical terracotta pilasters at the 3 polygonal facet corners (east-apse.jpg)
      for (const edge of [-facetW * 0.48, facetW * 0.48]) {
        apsePilasters.push(place(box(0.76, polyTop - 0.3, 0.56, edge, polyTop / 2 + 0.12, 1.12)));
      }
      // Limestone horizontal cornice & sill belt on each polygonal facet
      apseTrim.push(
        place(box(facetW + 0.35, 0.42, 0.58, 0, polyTop - 0.14, 1.18)),
        place(box(facetW + 0.25, 0.28, 0.42, 0, 14.95, 1.12)),
      );
    }
    // Side cheek walls closing the polygonal apse cleanly back to the East facade
    for (const side of [-1, 1]) {
      apseWalls.push(box(4.8, polyTop - 0.24, 1.4, 36.2, polyTop / 2 + 0.12, apseCz + side * 8.1));
    }

    // Curved 5-window upper apse drum above the 3-sided polygon (21.5 -> 24.4 m, exact match to east-apse.jpg!)
    const upperDrumR = 8.05;
    const upperCount = 5;
    const upperSweep = Math.PI * 0.92;
    const upperStart = (Math.PI - upperSweep) / 2;
    const upperPitch = upperSweep / upperCount;
    for (let i = 0; i < upperCount; i++) {
      const rot = upperStart + (i + 0.5) * upperPitch;
      const rad = upperDrumR * Math.cos(upperPitch / 2) - 0.92;
      const wBay = 2 * upperDrumR * Math.sin(upperPitch / 2);
      const px = apseCx + Math.sin(rot) * rad;
      const pz = apseCz + Math.cos(rot) * rad;
      wallPanel(
        apseWalls,
        apseTrim,
        apseDrumGlass,
        rectangularProfile(wBay + 0.14, 21.3, 24.45),
        [[0, 1.48, 1.15, 22.15]],
        0.95,
        rot,
        px,
        pz,
        0.22,
      );
      const place = (g: Geometry) => g.rotateY(rot).translate(px, 0, pz);
      for (const offset of [-0.34, 0.34]) {
        const top = 22.15 + 1.15 + Math.sqrt(Math.max(0, 0.74 ** 2 - offset ** 2));
        apseDrumLattice.push(place(box(0.07, top - 22.15, 0.10, offset, (top + 22.15) / 2, 0.32)));
      }
      apseDrumLattice.push(place(box(1.38, 0.07, 0.10, 0, 22.80, 0.32)));
      apseTrim.push(place(box(wBay + 0.20, 0.30, 0.48, 0, 24.42, 0.88)));
    }

    const apseRoof = coveredDome(apseCx, apseCz, 8.35, 8.35, 24.35, 4.10, 0, Math.PI, 18, 0.88, 12);
    const apseLift: Point = [0.69, 0.33, 0];
    add('c08-eastern-apse-wall', brick, [...apseWalls, ...apsePilasters], 'structure', apseLift);
    add('c08-eastern-apse-cornice', ashlar, apseTrim, 'facade', apseLift);
    add('c08-eastern-apse-stone-lattice', pale, [...apseLattice, ...apseDrumLattice], 'facade', apseLift);
    add('c08-eastern-apse-glazing', glass, apseGlass, 'facade', apseLift, 'glazing');
    add('c08-eastern-apse-drum-glazing', glass, apseDrumGlass, 'facade', apseLift, 'glazing');
    add('c08-eastern-apse-lead', lead, [apseRoof.roof], 'crown', apseLift, 'dark');
    add('c08-eastern-apse-seams', lap, apseRoof.seams, 'crown', apseLift, 'dark');
    add('c08-eastern-apse-ribs', lap, apseRoof.ribs, 'crown', apseLift, 'dark');
  }

  // Square Pendentive Deck Parapet & E/W Blind Arches (detail-facade.jpg & east-apse.jpg)
  const crownBridges: Geometry[] = [];
  const crownTrim: Geometry[] = [];
  const crownArchRecess: Geometry[] = [];
  for (const end of [-1, 1]) {
    crownBridges.push(box(3.4, 16.5, 33.4, end * 15.2, 33.20, 0));
    crownTrim.push(box(3.8, 0.45, 33.8, end * 15.2, 41.45, 0));
    // Subtle recessed blind arches on outer corners of the E/W pendentive parapet wall (east-apse.jpg)
    for (const zOff of [-12.5, 12.5]) {
      const blind = semicircularArch(2.1, 2.2, 36.2, 0, 12);
      crownArchRecess.push(
        relief(blind, 0.20)
          .rotateY(end > 0 ? Math.PI / 2 : -Math.PI / 2)
          .translate(end * 16.92, 0, zOff),
      );
    }
  }
  add('c04-crown-bridges', plasterLight, crownBridges, 'structure', [0, 0.65, 0]);
  add('c04-crown-bridge-trim', ashlar, crownTrim, 'facade', [0, 0.65, 0]);
  add('c04-crown-bridge-niches', plasterOchre, crownArchRecess, 'facade', [0, 0.65, 0]);

  // =========================================================================
  // 6. WEST LUNETTE WINDOW (25x12 GRILLE + 2 MARBLE COLUMNS), TWIN STAIR TURRETS,
  //    DOUBLE NARTHEX (5/5/9 DOORS) & 4 ICONIC BYZANTINE WEST FLYING BUTTRESSES (c07-*)
  // =========================================================================
  const westScreen: Geometry[] = [];
  const westScreenTrim: Geometry[] = [];
  const westScreenGlass: Geometry[] = [];
  const turretDomes: Geometry[] = [];
  const westArchHood: Geometry[] = [];

  wallPanel(
    westScreen,
    westScreenTrim,
    westScreenGlass,
    rectangularProfile(23.8, 13.7, 29.2),
    [[-0.13, 14.35, 2.0, 19.0]],
    1.44,
    -Math.PI / 2,
    -33.4,
    0,
  );
  // Bold projecting semicircular brick-and-stone archivolt framing the great West lunette (west-narthex.jpg)
  const lunOuter = semicircularArch(15.65, 2.05, 18.95, -0.13, 28);
  const lunInner = semicircularArch(14.35, 2.0, 19.0, -0.13, 28);
  const lunHoodShape = shape(lunOuter);
  lunHoodShape.holes.push(shape(lunInner));
  westArchHood.push(
    new THREE.ExtrudeGeometry(lunHoodShape, { depth: 0.72, bevelEnabled: false })
      .rotateY(-Math.PI / 2)
      .translate(-34.60, 0, 0),
  );
  // Dense 25 x 12 stone transenna lattice + TWO iconic slim marble dividing columns (north-side.jpg)
  for (let i = -12; i <= 12; i++) {
    const z = i * 0.56;
    const h = Math.sqrt(7.16 ** 2 - z ** 2) + 2.0;
    const isColumn = Math.abs(i) === 4; // z = ±2.24 m divides the great lunette into 3 classic bays
    westScreenTrim.push(
      box(isColumn ? 0.34 : 0.15, h, isColumn ? 0.28 : 0.075, -34.49, 19.0 + h / 2, z - 0.13),
    );
  }
  for (let i = 1; i <= 12; i++) {
    const y = i * 0.56;
    const span = 2 * Math.sqrt(7.16 ** 2 - Math.max(0, y - 2.0) ** 2);
    westScreenTrim.push(box(0.15, 0.066, span, -34.49, 19.0 + y, -0.13));
  }
  for (const side of [-1, 1]) {
    const z = side * 10.85;
    // Seat stair turrets firmly down into the inner narthex roof deck (y=16.7 -> 27.6 m)
    westScreen.push(cylinder(3.04, 3.22, 10.9, -32.9, 16.7, z, 20));
    westScreenTrim.push(cylinder(3.32, 3.26, 0.32, -32.9, 27.32, z, 20));
    const stairRoof = coveredDome(-32.9, z, 3.16, 3.16, 27.5, 1.65, 0, TURN, 16, 0.72, 10);
    turretDomes.push(stairRoof.roof);
  }
  add('c07-west-lunette-wall-and-turrets', byzantineBrick, westScreen, 'structure', [-0.51, 0.64, 0]);
  add('c07-west-lunette-arch-hood', plasterOchre, westArchHood, 'facade', [-0.51, 0.64, 0]);
  add('c07-west-lunette-stone-grille', pale, westScreenTrim, 'facade', [-0.51, 0.64, 0]);
  add('c07-west-lunette-inner-glazing', glass, westScreenGlass, 'facade', [-0.51, 0.64, 0], 'glazing');
  add('c07-west-lunette-turret-domes', lead, turretDomes, 'crown', [-0.51, 0.64, 0], 'dark');

  // Double Narthex (outer 5 doors + 4 windows, inner 5 doors + 9 upper windows, nave 9 doors w/ 7.00x5.20 m Imperial Door)
  const narthex: Geometry[] = [];
  const narthexTrim: Geometry[] = [];
  const narthexGlass: Geometry[] = [];
  const narthexLattice: Geometry[] = [];
  const doorRelief: Geometry[] = [];
  const narthexDims: [number, number, number][] = [
    [-53.3, 9.8, 66.6],
    [-46.6, 16.8, 66.1],
    [-36.3, 16.8, 66.1],
  ];
  const narthexBay = 6.53;
  for (const [i, [x, top, width]] of narthexDims.entries()) {
    const holes: Opening[] = [];
    const windowOpenings: Opening[] = [];
    const door = (j: number, wide = false) => {
      const w = wide ? 3.70 : 2.60;
      const stem = wide ? 4.35 : 3.05;
      holes.push([j * narthexBay, w, stem, 0.24]);
      doors.push(
        relief(semicircularArch(w - 0.12, stem - 0.06, 0.24, j * narthexBay), 0.16)
          .rotateY(-Math.PI / 2)
          .translate(x - 0.18, 0, 0),
      );
      const leafW = w - 0.12;
      const leafStem = stem - 0.06;
      const barX = x - 0.36;
      const centerZ = j * narthexBay;
      const topY = 0.24 + leafStem + leafW / 2;
      doorRelief.push(box(0.06, topY - 0.24, 0.09, barX, (topY + 0.24) / 2, centerZ));
      for (const fraction of [0.28, 0.52, 0.76]) {
        doorRelief.push(box(0.06, 0.09, leafW * 0.86, barX, 0.24 + leafStem * fraction, centerZ));
      }
    };
    if (i === 0) {
      for (const j of [-4, -1, 0, 1, 4]) door(j, j === 0);
      for (const j of [-3, -2, 2, 3]) {
        const opening: Opening = [j * narthexBay, 2.28, 2.35, 2.05];
        holes.push(opening);
        windowOpenings.push(opening);
      }
    } else if (i === 1) {
      for (const j of [-4, -2, 0, 2, 4]) door(j, j === 0);
      for (let j = -4; j <= 4; j++) {
        const opening: Opening = [j * narthexBay, 2.65, 2.75, 11.10];
        holes.push(opening);
        windowOpenings.push(opening);
      }
    } else {
      for (let j = -4; j <= 4; j++) {
        holes.push([j * narthexBay, j === 0 ? 5.20 : 2.60, j === 0 ? 4.21 : 3.76, 0.19]);
      }
    }
    wallPanel(
      narthex,
      narthexTrim,
      narthexGlass,
      // Wall base at 0.05 (inside plinth) so door sills at 0.19/0.24 stay strictly inside the shape boundary!
      rectangularProfile(width, 0.05, top),
      holes,
      1.7,
      -Math.PI / 2,
      x,
      0,
    );
    if (i === 0) {
      narthexTrim.push(box(0.36, 0.36, width + 0.24, x - 1.72, 9.65, 0));
    }
    if (i === 1) {
      narthexTrim.push(
        box(0.40, 0.44, width + 0.24, x - 1.72, 10.0, 0),
        box(0.40, 0.38, width + 0.24, x - 1.72, 16.62, 0),
      );
    }
    const latticeX = x - 1.7 * 0.36;
    for (const [u, w, stem, sill] of windowOpenings) {
      for (const offset of [-w * 0.26, 0, w * 0.26]) {
        const topW = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
        narthexLattice.push(box(0.10, topW - sill, 0.075, latticeX, (topW + sill) / 2, u + offset));
      }
      for (const fraction of [0.28, 0.56, 0.84]) {
        narthexLattice.push(box(0.10, 0.07, w * 0.94, latticeX, sill + stem * fraction, u));
      }
    }
  }
  for (const sign of [-1, 1]) {
    narthex.push(box(18.9, 12.6, 2.02, -45.5, 6.54, sign * 32.1));
    narthex.push(box(8.2, 17.0, 11.5, -38.2, 8.74, sign * 31.5));
    roofs.push(box(8.8, 0.38, 12.02, -38.2, 17.30, sign * 31.50));
  }
  // Clean shallow-pitched silvery-lead narthex roofs with low authentic vault crowns (west-narthex.jpg)
  for (const [left, right, y] of [
    [-55.2, -48.35, 9.8],
    [-48.32, -36.17, 16.79],
  ]) {
    roofs.push(
      gridSurface(2, 2, (u, v) => [left + u * (right - left), y + u * 1.15, -33.6 + v * 67.2]),
    );
    for (let n = -32; n <= 32; n += 2.2) {
      seams.push(bar([left, y + 0.05, n], [right, y + 1.20, n], 0.085));
    }
  }
  // Low vaulted lead roof dormers along the inner narthex roof (west-narthex.jpg)
  for (const z of [-22.5, -13.2, 13.2, 22.5]) {
    const lowVault = coveredDome(-42.5, z, 3.8, 3.2, 17.0, 1.45, 0, TURN, 12, 0.65, 8);
    roofs.push(lowVault.roof);
  }

  // FOUR ICONIC BYZANTINE WEST FLYING BUTTRESSES (west-courtyard.jpg & north-side.jpg)
  // Ground-level open semicircular brick-soffit arcade arches + arched flying buttress flyers
  const flyPiers: Geometry[] = [];
  const flyTrim: Geometry[] = [];
  const flyPierZs = [-10.0, -3.35, 3.35, 10.0];
  for (const pz of flyPierZs) {
    // Tall alternating brick-and-stone buttress pier projecting west from outer narthex (x = -54.8 -> -58.5 m)
    flyPiers.push(
      box(3.75, 9.56, 2.05, -56.65, 5.02, pz),
      box(3.30, 6.70, 1.85, -56.40, 13.15, pz),
    );
    // True arched flying buttress spanning cleanly from outer pier top over outer roof into inner narthex!
    const flyerPts: Plan[] = [[-3.5, 11.4], [-3.5, 16.35], [3.6, 16.35], [3.6, 12.2]];
    for (let s = 0; s <= 12; s++) {
      const a = (s / 12) * Math.PI;
      flyerPts.push([Math.cos(a) * 3.1, 10.4 + Math.sin(a) * 3.1]);
    }
    flyPiers.push(
      new THREE.ExtrudeGeometry(shape(flyerPts), { depth: 1.72, bevelEnabled: false })
        .translate(-51.5, 0, pz - 0.86),
    );
    // Crisp ashlar stone plinths, impost cornices & pier caps (west-courtyard.jpg)
    flyTrim.push(
      box(4.15, 0.55, 2.45, -56.65, 0.52, pz),
      box(4.05, 0.34, 2.35, -56.65, 5.45, pz),
      box(4.00, 0.38, 2.30, -56.65, 9.75, pz),
      box(3.60, 0.34, 2.15, -56.40, 16.58, pz),
    );
  }
  // Open semicircular brick-soffit arcade arches connecting the 4 flying buttresses (single closed spandrel polygon!)
  for (let i = 0; i < flyPierZs.length - 1; i++) {
    const zMid = (flyPierZs[i] + flyPierZs[i + 1]) / 2;
    const clearSpan = flyPierZs[i + 1] - flyPierZs[i] - 1.95;
    const halfS = clearSpan / 2;
    const spandrelPts: Plan[] = [
      [-halfS - 0.15, 5.40],
      [-halfS - 0.15, 9.75],
      [halfS + 0.15, 9.75],
      [halfS + 0.15, 5.40],
    ];
    for (let s = 0; s <= 14; s++) {
      const a = (s / 14) * Math.PI;
      spandrelPts.push([Math.cos(a) * halfS, 5.40 + Math.sin(a) * halfS]);
    }
    flyPiers.push(
      new THREE.ExtrudeGeometry(shape(spandrelPts), { depth: 3.45, bevelEnabled: false })
        .rotateY(-Math.PI / 2)
        .translate(-54.9, 0, zMid),
    );
    flyTrim.push(box(3.80, 0.32, clearSpan + 0.4, -56.65, 9.75, zMid));
  }

  add('c07-double-narthex-and-ramp-hulls', byzantineBrick, narthex, 'structure', [-0.66, 0.30, 0]);
  add('c07-west-flying-buttresses', byzantineBrick, flyPiers, 'structure', [-0.72, 0.26, 0]);
  add('c07-west-flying-buttress-trim', ashlar, flyTrim, 'facade', [-0.72, 0.26, 0]);
  add('c07-double-narthex-jambs', pale, narthexTrim, 'facade', [-0.66, 0.30, 0]);
  add('c07-recessed-door-leaves', bronze, doors, 'facade', [-0.66, 0.30, 0], 'dark');
  add('c07-door-panel-relief', doorBronze, doorRelief, 'facade', [-0.66, 0.30, 0]);
  add('c07-narthex-window-lattice', pale, narthexLattice, 'facade', [-0.66, 0.30, 0]);
  add('c07-recessed-windows', glass, narthexGlass, 'facade', [-0.66, 0.30, 0], 'glazing');
  add('c11-gallery-and-porch-roofs', lead, roofs, 'crown', [0, 0.70, 0], 'dark');
  add('c11-lead-laps', lap, seams, 'crown', [0, 0.70, 0], 'dark');

  // =========================================================================
  // 7. FOUR AUTHENTIC DIFFERENTIATED OTTOMAN MINARETS (c10-*)
  // Matches sw-classic.jpg, se-apse.jpg, west-narthex.jpg, nw-classic.jpg:
  // - Tall faceted stone pedestals + dramatically tall chamfered pabuç (Turkish-triangle transition)
  // - Fluted/faceted shafts: SW/NW stout limestone (60 m), NE slender tallest limestone (62.6 m,
  //   timber külah + copper alem), SE terracotta red-brick shaft (57.9 m)
  // - Multi-tiered corbelled muqarnas single balcony (şerefe) with carved parapet & recessed door
  // =========================================================================
  const minarets = [
    { id: 'nw', x: -44.9, z: -37.3, base: 6.2, shaft: 1.90, curb: 40.5, h: 60.0, facets: 20, mat: pale },
    { id: 'sw', x: -43.8, z: 36.2, base: 6.2, shaft: 1.90, curb: 40.5, h: 60.0, facets: 20, mat: pale },
    { id: 'ne', x: 34.3, z: -37.7, base: 4.9, shaft: 1.32, curb: 43.0, h: 62.6, facets: 20, mat: pale },
    { id: 'se', x: 39.0, z: 31.9, base: 5.5, shaft: 1.62, curb: 39.0, h: 57.9, facets: 16, mat: seBrick },
  ];
  for (const { id, x, z, base, shaft, curb, h, facets, mat } of minarets) {
    const lift: Point = [x * 0.014, 0.50, z * 0.014];
    const cone = h - 11.3;
    const isSE = id === 'se';
    const isNE = id === 'ne';
    const pedTop = isSE ? 8.8 : 9.4;
    const pabucTop = isSE ? 15.2 : 16.8;
    const footR = base * 0.64;
    const midPedR = base * 0.54;
    const pabucTopR = shaft * 1.12;

    // Grounded faceted limestone pedestal (kürsü) + tall steeply tapered pabuç transition
    const baseStack: Geometry[] = [
      cylinder(footR * 1.08, footR * 1.04, 1.4, x, 0.12, z, 8),
      cylinder(footR, midPedR, pedTop - 1.4, x, 1.45, z, 8),
      // Tall gracefully tapered Turkish-triangle pabuç transition (clearly prominent in sw-classic & west-narthex!)
      cylinder(midPedR, pabucTopR, pabucTop - pedTop + 0.1, x, pedTop - 0.05, z, 12),
    ];

    const shaftPieces: Geometry[] = [];
    if (isSE) {
      // SE red-brick minaret rises from a weathered pale limestone pedestal & pabuç (sw-classic.jpg!)
      add('c10-se-pedestal', ashlar, baseStack, 'structure', lift);
      shaftPieces.push(
        cylinder(pabucTopR * 0.96, shaft, 0.6, x, pabucTop - 0.2, z, facets),
        cylinder(shaft, shaft * 0.90, curb - pabucTop + 0.2, x, pabucTop, z, facets),
        cylinder(shaft * 0.74, shaft * 0.68, cone - curb + 0.08, x, curb - 0.06, z, facets),
      );
    } else {
      shaftPieces.push(
        ...baseStack,
        cylinder(shaft, shaft * 0.90, curb - pabucTop + 0.1, x, pabucTop - 0.05, z, facets),
        cylinder(shaft * 0.74, shaft * 0.68, cone - curb + 0.08, x, curb - 0.06, z, facets),
      );
    }

    // Authentic Ottoman vertical fluting ribs on shaft (visible in sw-classic, se-apse & west-narthex!)
    const fluteCount = isSE ? 16 : facets;
    for (let i = 0; i < fluteCount; i++) {
      const a = (TURN * i) / fluteCount;
      shaftPieces.push(
        bar([0, pabucTop + 0.3, shaft * 0.99], [0, curb - 2.1, shaft * 0.90], isSE ? 0.08 : 0.095)
          .rotateY(a)
          .translate(x, 0, z),
      );
    }

    // Subtle slim dark-slate-teal collar ring right below cone (authentic subtle band, NOT neon cyan!)
    add(
      id === 'nw' ? 'c10-minaret-tile-bands' : 'c10-' + id + '-tile-band',
      tile,
      [cylinder(shaft * 0.70, shaft * 0.69, 0.44, x, cone - 0.48, z, facets)],
      'facade',
      lift,
    );

    // Molded horizontal stone string courses along pedestal, pabuç top & mid-shaft (move with minaret)
    const stringCourses: Geometry[] = [
      cylinder(midPedR + 0.18, midPedR + 0.18, 0.32, x, pedTop - 0.16, z, 8),
      cylinder(pabucTopR + 0.16, pabucTopR + 0.16, 0.34, x, pabucTop - 0.15, z, facets),
      cylinder(shaft * 0.97 + 0.07, shaft * 0.97 + 0.07, 0.22, x, (pabucTop + curb) * 0.50, z, facets),
      cylinder(shaft * 0.74 + 0.08, shaft * 0.74 + 0.08, 0.20, x, cone - 0.95, z, facets),
    ];

    // Multi-tiered corbelled muqarnas single balcony (şerefe) with carved parapet balustrade
    const balconyLathe = lathe(
      [
        [shaft * 0.88, 0.0],
        [shaft * 0.98, 0.35],
        [shaft * 1.04, 0.42],
        [shaft * 1.14, 0.78],
        [shaft * 1.24, 1.15],
        [shaft * 1.34, 1.48],
        [shaft * 1.42, 1.72],
        [shaft * 1.42, 2.75],
        [shaft * 1.24, 2.75],
        [shaft * 1.24, 1.92],
        [shaft * 0.74, 1.92],
      ],
      x,
      curb - 1.80,
      z,
      facets,
    );
    // Sculpted muqarnas stalactite ribs flaring beneath the balcony deck
    const muqarnasCorbels: Geometry[] = [];
    for (let i = 0; i < facets; i++) {
      const a = (TURN * i) / facets;
      muqarnasCorbels.push(
        bar([0, curb - 1.72, shaft * 0.92], [0, curb - 0.12, shaft * 1.40], 0.17, 0.22)
          .rotateY(a)
          .translate(x, 0, z),
      );
    }
    const balconyRims = [
      new THREE.TorusGeometry(shaft * 1.36, 0.08, 6, facets)
        .rotateX(Math.PI / 2)
        .translate(x, curb + 0.95, z),
      new THREE.TorusGeometry(shaft * 1.39, 0.065, 5, facets)
        .rotateX(Math.PI / 2)
        .translate(x, curb - 0.08, z),
      new THREE.TorusGeometry(shaft * 1.14, 0.055, 5, facets)
        .rotateX(Math.PI / 2)
        .translate(x, curb - 0.98, z),
    ];
    // Recessed arched balcony doorway on the upper petek facing inward toward the basilica
    const doorDir = Math.atan2(-x, -z);
    add(
      'c10-' + id + '-balcony-door',
      bronze,
      [
        box(0.56, 1.75, 0.22, 0, curb + 1.05, shaft * 0.72)
          .rotateY(doorDir)
          .translate(x, 0, z),
      ],
      'facade',
      lift,
      'dark',
    );

    add('c10-' + id + '-shaft', mat, shaftPieces, 'structure', lift);
    add(
      'c10-' + id + '-single-balcony',
      pale,
      [balconyLathe, ...muqarnasCorbels, ...balconyRims, ...stringCourses],
      'facade',
      lift,
    );

    // Tall steep conical külah spire + subtle eaves ring (NE uses timber külah, others use lead)
    const capHeight = h - cone - 1.03;
    const capPieces = [
      cylinder(shaft * 0.74, 0.12, capHeight, x, cone, z, facets),
      cylinder(shaft * 0.77, shaft * 0.75, 0.24, x, cone - 0.02, z, facets),
    ];
    add('c10-' + id + '-lead-cap', isNE ? neKulahTimber : lead, capPieces, 'crown', lift, 'dark');

    // Seated 3-sphere + crescent alem finial (NE uses copper alem, others use gilded bronze)
    add(
      'c10-' + id + '-gilt-finial',
      isNE ? neCopperAlem : gold,
      buildAlemFinial(x, h - 1.03, z, 1.03, 0.10, false),
      'crown',
      lift,
      'accent',
    );
  }
}
