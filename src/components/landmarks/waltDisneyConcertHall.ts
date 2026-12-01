import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, lathe, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 44. WALT DISNEY CONCERT HALL · LOS ANGELES (华特迪士尼音乐厅 · 洛杉矶)
 * Frank Gehry (2003). Iconic deconstructivist matte-brushed stainless steel sail composition:
 * - Sculptural peak elevation: ~42.7 m (140 ft) above Grand Ave & 1st Street plinth
 * - Signature overlapping doubly-curved billowing Type-316 stainless steel sails articulated with
 *   modular horizontal & vertical standing-seam panel joint ribs across every curved surface
 * - Dramatic recessed canted glass lobby atrium with exposed diagonal steel space-frame trusses,
 *   vertical steel mullions & warm Douglas-fir interior "tree" columns visible inside
 * - Sweeping Grand Ave & 1st St outdoor ceremonial staircase with stainless double handrails +
 *   cantilevered corner entrance marquee
 * - Warm Spanish limestone podium with ashlar course bands, Blue Ribbon Garden roof terrace with
 *   sculpted Lillian Disney Memorial Rose Fountain, and mirror-polished floral Founders Room dome.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Peak height ≈ 4.27 world units, footprint ~7.8 × 6.4 u.
 */
type Batch = THREE.BufferGeometry[];

interface SailSpec {
  origin: [number, number, number];
  yaw: number;
  width: number;
  height: number;
  leanTop: number;
  bellyCurve: number;
  verticalBow: number;
  twist: number;
  topSkew: number;
  thickness?: number;
}

function evalSailPoint(spec: SailSpec, u: number, v: number, zOff: number): Point {
  const cos = Math.cos(spec.yaw);
  const sin = Math.sin(spec.yaw);
  const hAtU = spec.height * (1 + spec.topSkew * u);
  const lx = u * spec.width * (1 + 0.12 * v * Math.sin(v * Math.PI * 0.7));
  const ly = v * hAtU;
  const belly = spec.bellyCurve * (1 - 4 * u * u) * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.85));
  const vBow = spec.verticalBow * Math.sin(v * Math.PI);
  const lean = spec.leanTop * Math.pow(v, 1.25);
  const warp = spec.twist * u * v * 2.0;
  const lz = belly + vBow + lean + warp + zOff;

  return [
    spec.origin[0] + lx * cos + lz * sin,
    spec.origin[1] + ly,
    spec.origin[2] - lx * sin + lz * cos,
  ];
}

function buildBillowingSail(spec: SailSpec, uSegs = 16, vSegs = 14): THREE.BufferGeometry {
  const thick = spec.thickness ?? 0.12;
  const positions: number[] = [];
  const indices: number[] = [];
  const stride = vSegs + 1;
  const frontCount = (uSegs + 1) * stride;

  for (const zOff of [thick / 2, -thick / 2]) {
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs - 0.5;
      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        positions.push(...evalSailPoint(spec, u, v, zOff));
      }
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const i0 = iu * stride + iv;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const i0 = frontCount + iu * stride + iv;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i1, i2, i1, i3, i2);
    }
  }

  const stitchEdge = (getFront: (k: number) => number, count: number, flip: boolean) => {
    for (let k = 0; k < count; k++) {
      const f0 = getFront(k);
      const f1 = getFront(k + 1);
      const b0 = frontCount + f0;
      const b1 = frontCount + f1;
      if (flip) indices.push(f0, b0, f1, f1, b0, b1);
      else indices.push(f0, f1, b0, f1, b1, b0);
    }
  };
  stitchEdge((iu) => iu * stride + vSegs, uSegs, false);
  stitchEdge((iu) => iu * stride, uSegs, true);
  stitchEdge((iv) => iv, vSegs, false);
  stitchEdge((iv) => uSegs * stride + iv, vSegs, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Traces modular horizontal & vertical brushed stainless-steel panel seam ribs across a curved sail face.
 */
function pushSailPanelSeams(target: Batch, spec: SailSpec, hBands = 4, vBands = 4) {
  const zOut = (spec.thickness ?? 0.12) / 2 + 0.008;
  const steps = 8;
  // Horizontal sheet-panel joint lines
  for (let hb = 1; hb <= hBands; hb++) {
    const v = hb / (hBands + 1);
    for (let s = 0; s < steps; s++) {
      const u0 = s / steps - 0.5;
      const u1 = (s + 1) / steps - 0.5;
      target.push(bar(evalSailPoint(spec, u0, v, zOut), evalSailPoint(spec, u1, v, zOut), 0.011, 0.012));
    }
  }
  // Vertical standing-seam joint lines
  for (let vb = 1; vb <= vBands; vb++) {
    const u = vb / (vBands + 1) - 0.5;
    for (let s = 0; s < steps; s++) {
      const v0 = s / steps;
      const v1 = (s + 1) / steps;
      target.push(bar(evalSailPoint(spec, u, v0, zOut), evalSailPoint(spec, u, v1, zOut), 0.010, 0.012));
    }
  }
}

export function buildWaltDisneyConcertHall(ctx: ArchitectureBuilderContext) {
  const matteSteel = stone(ctx, 0xd4dae0, 0.26, 0.84, 'brushedMetal');
  const brightSteel = stone(ctx, 0xe8eef4, 0.14, 0.92, 'brushedMetal');
  const shadowSteel = stone(ctx, 0x949ea8, 0.36, 0.72, 'brushedMetal');
  const spanishLimestone = stone(ctx, 0xd9cbb7, 0.76, 0.03, 'sandstone');
  const limestoneTrim = stone(ctx, 0xc9b9a3, 0.80, 0.03, 'sandstone');
  const plazaGranite = stone(ctx, 0xa8a39b, 0.84, 0.03, 'masonry');
  const lobbyGlass = stone(ctx, 0x3b5468, 0.13, 0.32, 'architecturalGlass');
  const darkMullion = stone(ctx, 0x262c32, 0.40, 0.64, 'wroughtIron');
  const douglasFir = stone(ctx, 0xa46b3e, 0.64, 0.04, 'timber');
  const gardenGreen = stone(ctx, 0x566c4c, 0.90, 0.0, 'plaster');
  const roseCeramic = stone(ctx, 0xd8c8cf, 0.24, 0.18, 'glazedCeramic');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `walt-disney-concert-hall:${name}`;
    return mesh;
  };

  // ── 1. Grand Avenue Limestone Podium, Blue Ribbon Garden & Sweeping Corner Staircase ──
  const plinthGeos: Batch = [];
  const limestoneGeos: Batch = [];
  const limestoneCourseGeos: Batch = [];
  const stairGeos: Batch = [];
  const handrailGeos: Batch = [];
  const gardenGeos: Batch = [];
  const fountainGeos: Batch = [];

  plinthGeos.push(box(7.80, 0.14, 6.40, 0, 0.07, 0));

  // Warm Spanish limestone acoustic podium & terraced garden walls (0.14 -> 0.88)
  limestoneGeos.push(box(5.90, 0.72, 4.70, -0.15, 0.50, -0.10));
  limestoneGeos.push(box(1.55, 0.58, 3.60, -2.95, 0.43, -0.35));
  limestoneGeos.push(box(4.60, 0.34, 1.05, 0.35, 0.31, 2.15));
  // Horizontal limestone ashlar course bands & coping ledges along the base podium
  for (const cy of [0.32, 0.58, 0.84]) {
    limestoneCourseGeos.push(box(5.96, 0.028, 4.76, -0.15, cy, -0.10));
  }
  limestoneCourseGeos.push(box(1.62, 0.045, 3.66, -2.95, 0.73, -0.35));
  limestoneCourseGeos.push(box(4.66, 0.036, 1.10, 0.35, 0.48, 2.15));

  // Blue Ribbon Garden terrace planting beds & sculpted Lillian Disney Memorial Rose Fountain on West terrace (-X)!
  gardenGeos.push(box(1.25, 0.06, 2.75, -2.95, 0.75, -0.35));
  const roseProfile: Plan[] = [
    [0.14, 0.0],
    [0.24, 0.08],
    [0.32, 0.22],
    [0.22, 0.28],
    [0.10, 0.14],
  ];
  fountainGeos.push(lathe(roseProfile, -2.95, 0.76, 0.18, 16));
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    fountainGeos.push(
      new THREE.BoxGeometry(0.16, 0.18, 0.035)
        .rotateX(0.32)
        .rotateY(a)
        .translate(-2.95 + Math.cos(a) * 0.20, 0.94, 0.18 + Math.sin(a) * 0.20),
    );
  }

  // Sweeping Grand Avenue & 1st Street Corner Ceremonial Staircase (14 treads + stainless double handrails)
  const steps = 14;
  for (let s = 0; s < steps; s++) {
    const t = s / steps;
    const h = THREE.MathUtils.lerp(0.16, 0.92, t);
    const sz = THREE.MathUtils.lerp(2.94, 1.72, t);
    const sx = THREE.MathUtils.lerp(2.45, 1.85, t);
    stairGeos.push(box(1.38, h, 0.12, sx, h / 2 + 0.04, sz));
  }
  // Limestone flank wing walls + sleek brushed stainless-steel tubular handrails & center divider rail
  stairGeos.push(bar([3.12, 0.26, 2.95], [2.52, 1.02, 1.72], 0.10, 0.20));
  stairGeos.push(bar([1.78, 0.26, 2.95], [1.18, 1.02, 1.72], 0.10, 0.20));
  for (const [x0, x1] of [
    [3.12, 2.52],
    [2.45, 1.85],
    [1.78, 1.18],
  ] as const) {
    handrailGeos.push(bar([x0, 0.42, 2.95], [x1, 1.18, 1.72], 0.022, 0.022));
    for (let p = 0; p <= 4; p++) {
      const f = p / 4;
      const px = THREE.MathUtils.lerp(x0, x1, f);
      const pz = THREE.MathUtils.lerp(2.95, 1.72, f);
      const py = THREE.MathUtils.lerp(0.24, 1.00, f);
      handrailGeos.push(cylinder(0.010, 0.010, 0.18, px, py, pz, 6));
    }
  }
  // Cantilevered stainless-steel corner entrance marquee hovering above the Grand Ave lobby doors
  handrailGeos.push(box(1.56, 0.055, 0.64, 0.82, 1.24, 2.38));

  add('c01-bunker-hill-plaza-base', plinthGeos, plazaGranite, 'foundation', [0, -0.45, 0]);
  add('c02-spanish-limestone-podium', limestoneGeos, spanishLimestone, 'foundation', [0, -0.25, 0]);
  add('c02-limestone-ashlar-courses', limestoneCourseGeos, limestoneTrim, 'foundation', [0, -0.23, 0]);
  add('c02-blue-ribbon-garden-beds', gardenGeos, gardenGreen, 'foundation', [-0.30, -0.18, 0]);
  add('c02-lillian-disney-rose-fountain', fountainGeos, roseCeramic, 'facade', [-0.35, -0.10, 0.10], 'accent');
  add('c02-grand-ave-corner-staircase', stairGeos, spanishLimestone, 'foundation', [0.30, -0.15, 0.45]);
  add('c02-stair-handrails-and-marquee', handrailGeos, brightSteel, 'facade', [0.32, -0.10, 0.48], 'accent');

  // ── 2. Inner Acoustic Auditorium Core, Douglas-Fir Lobby Columns & Space-Frame Glass Atrium ──
  const coreGeos: Batch = [];
  const lobbyGlassGeos: Batch = [];
  const mullionGeos: Batch = [];
  const firTreeGeos: Batch = [];

  coreGeos.push(box(4.30, 2.55, 3.30, -0.15, 2.05, -0.22));
  coreGeos.push(box(2.80, 0.72, 2.40, -0.10, 3.45, -0.35));

  // Warm Douglas-fir interior sculptural "tree trunk" columns visible right behind the Grand Ave glass atrium!
  for (const [fx, fz] of [
    [0.12, 1.62],
    [1.34, 1.56],
    [1.82, 0.76],
  ] as const) {
    firTreeGeos.push(cylinder(0.11, 0.16, 1.68, fx, 0.54, fz, 12));
  }

  // Grand Avenue (+Z), 1st Street (+X) & BP Hall (-X) recessed canted glass walls
  lobbyGlassGeos.push(new THREE.BoxGeometry(2.55, 1.85, 0.08).rotateX(-0.14).translate(0.75, 1.48, 2.02));
  lobbyGlassGeos.push(new THREE.BoxGeometry(0.08, 1.75, 1.95).rotateZ(0.12).translate(2.24, 1.44, 0.86));
  lobbyGlassGeos.push(box(1.85, 1.25, 0.08, -1.75, 1.24, 1.88));

  // Dense vertical mullions, horizontal transoms & exposed diagonal steel space-frame trusses on Grand Ave & 1st St!
  for (let i = -4; i <= 4; i++) {
    const mx = 0.75 + i * 0.30;
    mullionGeos.push(bar([mx, 0.52, 2.15], [mx, 2.38, 1.88], 0.026, 0.044));
    if (i < 4) {
      const mxNext = 0.75 + (i + 1) * 0.30;
      // Diagonal structural truss brace visible behind upper lobby glass
      mullionGeos.push(bar([mx, 1.45, 2.01], [mxNext, 2.12, 1.91], 0.014, 0.016));
    }
  }
  for (let j = 0; j < 5; j++) {
    const hy = 0.76 + j * 0.38;
    const hz = 2.12 - j * 0.052;
    mullionGeos.push(bar([-0.50, hy, hz], [2.00, hy, hz], 0.022, 0.038));
  }
  // 1st Street (+X) slanted glass atrium mullions & transoms
  for (let k = -3; k <= 3; k++) {
    const mz = 0.86 + k * 0.28;
    mullionGeos.push(bar([2.34, 0.56, mz], [2.14, 2.30, mz], 0.024, 0.038));
  }
  for (let j = 0; j < 4; j++) {
    const hy = 0.84 + j * 0.42;
    const hx = 2.31 - j * 0.05;
    mullionGeos.push(bar([hx, hy, -0.08], [hx, hy, 1.80], 0.020, 0.034));
  }
  // BP Hall West window mullions
  for (let i = -3; i <= 3; i++) {
    mullionGeos.push(box(0.022, 1.26, 0.095, -1.75 + i * 0.28, 1.24, 1.88));
  }

  add('c03-inner-auditorium-core', coreGeos, shadowSteel, 'structure', [0, 0.15, 0], 'dark');
  add('c03-douglas-fir-lobby-columns', firTreeGeos, douglasFir, 'structure', [0.15, 0.18, 0.28]);
  ctx.registerNightGlow(lobbyGlass, 0xffd28a, 1.05, 0.06);
  add('c04-canted-glass-lobby-atrium', lobbyGlassGeos, lobbyGlass, 'facade', [0.22, 0.20, 0.38], 'glazing');
  add('c04-lobby-steel-mullions', mullionGeos, darkMullion, 'facade', [0.24, 0.22, 0.40], 'dark');

  // ── 3. Signature Frank Gehry Billowing Matte Stainless Steel Sails + Standing-Seam Panel Ribs ──
  const frontSails: Batch = [];
  const sideRearSails: Batch = [];
  const crownSails: Batch = [];
  const sailSeamGeos: Batch = [];

  const frontSpecs: SailSpec[] = [
    {
      origin: [1.55, 0.72, 1.72],
      yaw: 0.42,
      width: 2.85,
      height: 3.32,
      leanTop: 0.58,
      bellyCurve: 0.62,
      verticalBow: -0.34,
      twist: 0.28,
      topSkew: 0.16,
    },
    {
      origin: [-0.28, 0.68, 1.88],
      yaw: -0.14,
      width: 2.95,
      height: 2.98,
      leanTop: -0.42,
      bellyCurve: -0.48,
      verticalBow: 0.38,
      twist: -0.22,
      topSkew: -0.18,
    },
    {
      origin: [-2.18, 0.56, 1.48],
      yaw: -0.58,
      width: 2.45,
      height: 2.62,
      leanTop: 0.46,
      bellyCurve: 0.52,
      verticalBow: -0.24,
      twist: 0.24,
      topSkew: 0.14,
    },
  ];
  for (const spec of frontSpecs) {
    frontSails.push(buildBillowingSail(spec));
    pushSailPanelSeams(sailSeamGeos, spec, 5, 4);
  }

  const sideSpecs: SailSpec[] = [
    {
      origin: [2.52, 0.68, -0.35],
      yaw: Math.PI / 2 - 0.12,
      width: 3.40,
      height: 2.86,
      leanTop: 0.44,
      bellyCurve: 0.54,
      verticalBow: -0.26,
      twist: -0.26,
      topSkew: -0.15,
    },
    {
      origin: [-2.68, 0.64, -0.42],
      yaw: -Math.PI / 2 + 0.14,
      width: 3.30,
      height: 2.74,
      leanTop: 0.38,
      bellyCurve: 0.46,
      verticalBow: -0.22,
      twist: 0.20,
      topSkew: 0.16,
    },
    {
      origin: [0.88, 0.66, -2.05],
      yaw: Math.PI - 0.18,
      width: 2.95,
      height: 2.92,
      leanTop: 0.42,
      bellyCurve: 0.48,
      verticalBow: -0.25,
      twist: 0.18,
      topSkew: -0.14,
    },
    {
      origin: [-1.32, 0.62, -1.96],
      yaw: Math.PI + 0.22,
      width: 2.65,
      height: 2.68,
      leanTop: -0.32,
      bellyCurve: 0.42,
      verticalBow: 0.28,
      twist: -0.20,
      topSkew: 0.16,
    },
  ];
  for (const spec of sideSpecs) {
    sideRearSails.push(buildBillowingSail(spec));
    pushSailPanelSeams(sailSeamGeos, spec, 4, 4);
  }

  const crownSpecs: SailSpec[] = [
    {
      origin: [0.32, 2.38, 0.46],
      yaw: 0.26,
      width: 2.75,
      height: 1.72,
      leanTop: 0.36,
      bellyCurve: 0.44,
      verticalBow: -0.18,
      twist: 0.22,
      topSkew: 0.15,
    },
    {
      origin: [-0.62, 2.42, -0.48],
      yaw: -2.42,
      width: 2.60,
      height: 1.66,
      leanTop: 0.32,
      bellyCurve: 0.40,
      verticalBow: -0.16,
      twist: -0.18,
      topSkew: -0.12,
    },
  ];
  for (const spec of crownSpecs) {
    crownSails.push(buildBillowingSail(spec));
    pushSailPanelSeams(sailSeamGeos, spec, 3, 3);
  }

  // Sculpted mirror-polished stainless-steel Founders Room floral lotus lantern crown on NE shoulder!
  const foundersDome: Batch = [];
  const foundersProfile: Plan[] = [
    [0.64, 0.0],
    [0.72, 0.28],
    [0.64, 0.64],
    [0.44, 0.96],
    [0.18, 1.24],
    [0.04, 1.34],
  ];
  foundersDome.push(lathe(foundersProfile, 1.56, 2.86, -0.82, 24));
  // 8 sculpted curved lotus petal ribs & vertical glass slits wrapping the Founders Room dome
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const fx0 = 1.56 + Math.cos(a) * 0.72;
    const fz0 = -0.82 + Math.sin(a) * 0.72;
    const fx1 = 1.56 + Math.cos(a) * 0.46;
    const fz1 = -0.82 + Math.sin(a) * 0.46;
    const fx2 = 1.56 + Math.cos(a) * 0.14;
    const fz2 = -0.82 + Math.sin(a) * 0.14;
    foundersDome.push(bar([fx0, 3.10, fz0], [fx1, 3.82, fz1], 0.052, 0.052));
    foundersDome.push(bar([fx1, 3.82, fz1], [fx2, 4.16, fz2], 0.036, 0.036));
  }

  add('c05-grand-ave-billowing-sails', frontSails, matteSteel, 'facade', [0.15, 0.45, 0.65]);
  add('c06-perimeter-flank-and-rear-sails', sideRearSails, matteSteel, 'facade', [-0.25, 0.40, -0.45]);
  add('c06-sail-standing-seam-ribs', sailSeamGeos, shadowSteel, 'facade', [0, 0.48, 0.15], 'accent');
  add('c07-upper-acoustic-crown-sails', crownSails, brightSteel, 'crown', [0, 1.15, 0], 'accent');
  add('c08-founders-room-polished-crown', foundersDome, brightSteel, 'crown', [0.45, 1.25, -0.35], 'accent');
}
