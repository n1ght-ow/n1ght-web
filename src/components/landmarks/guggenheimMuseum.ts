import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, lathe, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 43. SOLOMON R. GUGGENHEIM MUSEUM · NEW YORK (古根海姆博物馆 · 第五大道)
 * Frank Lloyd Wright (1959) + Gwathmey Siegel & Associates Annex Tower (1992).
 * Official Guggenheim & NYC Landmarks Preservation Commission proportions:
 * - Main inverted-ziggurat spiral rotunda: 29.3 m (96 ft) tall to oculus crown,
 *   flaring outward continuously from ~24 m dia at ground to ~31 m dia at the 6th spiral turn
 * - Six continuous helical warm-ivory gunite concrete parapet bands with subtle horizontal expansion-joint
 *   reveals & top drip copings, separated by recessed continuous clerestory glazing ribbons articulated with
 *   36 fine vertical steel mullions & 12 heavy radial structural web piers
 * - 12-spoke glazed geometric dome skylight (oculus) with concentric tension rings & 24 outer radial muntins
 * - Fifth Avenue cantilevered oval entrance canopy with recessed circular soffit light well, circular
 *   terrazzo entry medallion & multi-bay bronze-framed lobby vestibule doors
 * - Smaller 4-story cylindrical Monitor rotunda with mullioned ribbon glazing & triangular rooftop skylight
 * - 10-story 1992 Gwathmey Siegel limestone rectangular annex tower (~42.5 m) with horizontal & vertical
 *   ashlar panel grid reveals, recessed top gallery ribbon window & side glass slots.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1).
 * Main rotunda = 2.93 u high, 1992 limestone annex tower = 4.25 u high.
 */
const UNIT = 0.1;
const ROTUNDA_H = 29.3 * UNIT; // 2.93
const ANNEX_H = 42.5 * UNIT;   // 4.25

type Batch = THREE.BufferGeometry[];

function buildHelicalParapetBand(
  turns: number,
  stepsPerTurn: number,
  yStart: number,
  yEnd: number,
  rStart: number,
  rEnd: number,
  bandHeight: number,
  wallThick: number,
  cx: number,
  cz: number,
  flare = 0.068,
): THREE.BufferGeometry {
  const totalSteps = Math.round(turns * stepsPerTurn);
  const positions: number[] = [];
  const indices: number[] = [];

  const ringPts: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];
  for (let i = 0; i <= totalSteps; i++) {
    const t = i / totalSteps;
    const angle = t * turns * Math.PI * 2 + 0.45;
    const y0 = THREE.MathUtils.lerp(yStart, yEnd, t);
    const rBot = THREE.MathUtils.lerp(rStart, rEnd, t);
    const rTop = rBot + flare;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    ringPts.push([
      new THREE.Vector3(cx + cos * rBot, y0, cz + sin * rBot),
      new THREE.Vector3(cx + cos * rTop, y0 + bandHeight, cz + sin * rTop),
      new THREE.Vector3(cx + cos * (rTop - wallThick), y0 + bandHeight, cz + sin * (rTop - wallThick)),
      new THREE.Vector3(cx + cos * (rBot - wallThick), y0, cz + sin * (rBot - wallThick)),
    ]);
  }

  for (let i = 0; i < totalSteps; i++) {
    const r0 = ringPts[i];
    const r1 = ringPts[i + 1];
    for (let f = 0; f < 4; f++) {
      const fn = (f + 1) % 4;
      const base = positions.length / 3;
      const p0 = r0[f];
      const p1 = r1[f];
      const p2 = r1[fn];
      const p3 = r0[fn];
      positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildGuggenheimMuseum(ctx: ArchitectureBuilderContext) {
  const wrightCream = stone(ctx, 0xf2ebe0, 0.54, 0.02, 'plaster');
  const warmAccent = stone(ctx, 0xe2d8c7, 0.64, 0.02, 'sandstone');
  const annexLimestone = stone(ctx, 0xd8cec0, 0.72, 0.02, 'sandstone');
  const sidewalkGranite = stone(ctx, 0x9c9892, 0.84, 0.03, 'masonry');
  const terrazzoTrim = stone(ctx, 0xc8bead, 0.58, 0.04, 'marble');
  const darkMullion = stone(ctx, 0x2c3035, 0.42, 0.56, 'wroughtIron');
  const bronzeTrim = stone(ctx, 0x6b583d, 0.36, 0.68, 'bronze');
  const skylightGlass = stone(ctx, 0x4b6476, 0.13, 0.30, 'architecturalGlass');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `guggenheim-museum:${name}`;
    return mesh;
  };

  const rotX = -0.68;
  const rotZ = 0.28;
  const monX = 1.66;
  const monZ = 0.18;

  // ── 1. Fifth Avenue Sidewalk Plinth, Curved Base Wall, Entry Canopy & Circular Terrazzo Medallion ──
  const plazaGeos: Batch = [];
  const terrazzoGeos: Batch = [];
  const baseWallGeos: Batch = [];
  const entryGlassGeos: Batch = [];
  const entryTrimGeos: Batch = [];

  plazaGeos.push(box(5.65, 0.08, 4.45, 0.15, 0.04, -0.25));
  // Fifth Avenue sidewalk paving score lines & Wright's signature circular terrazzo entry medallions
  for (let s = -4; s <= 4; s++) {
    terrazzoGeos.push(box(0.018, 0.012, 0.62, 0.15 + s * 0.58, 0.082, 1.80));
  }
  terrazzoGeos.push(cylinder(0.42, 0.42, 0.014, 0.45, 0.08, 1.18, 28));
  terrazzoGeos.push(cylinder(0.28, 0.28, 0.016, rotX, 0.08, 1.48, 24));

  // Ground-floor recessed cylindrical drum under the overhanging spiral rotunda (0.08 -> 0.62)
  baseWallGeos.push(cylinder(1.16, 1.18, 0.54, rotX, 0.08, rotZ, 48));
  // Horizontal linking bridge pavilion between Main Rotunda and Monitor (2 stories: 0.08 -> 0.96)
  baseWallGeos.push(box(2.15, 0.84, 1.18, 0.52, 0.50, 0.16));
  // Iconic Fifth Avenue cantilevered white concrete oval entrance canopy + upper cornice brow + frieze rail
  baseWallGeos.push(box(2.12, 0.12, 0.90, 0.45, 0.58, 0.88));
  baseWallGeos.push(cylinder(0.45, 0.45, 0.12, -0.58, 0.52, 0.88, 24));
  baseWallGeos.push(cylinder(0.45, 0.45, 0.12, 1.48, 0.52, 0.88, 24));
  baseWallGeos.push(box(2.22, 0.10, 0.64, 0.45, 0.94, 0.72));
  // Signature bronze lettered fascia trim & circular soffit oculus ring beneath the Fifth Ave canopy
  entryTrimGeos.push(box(1.75, 0.032, 0.025, 0.45, 0.59, 1.335));
  entryTrimGeos.push(cylinder(0.22, 0.22, 0.020, 0.45, 0.51, 1.02, 20));
  // Curved Fifth Avenue low concrete planter/bench wall with bronze top edge rail
  baseWallGeos.push(box(4.88, 0.17, 0.15, 0.15, 0.165, 1.72));
  entryTrimGeos.push(box(4.90, 0.022, 0.165, 0.15, 0.258, 1.72));

  // Recessed Fifth Avenue lobby glass vestibule doors & 2nd-floor bridge ribbon window with crisp mullions
  entryGlassGeos.push(box(1.58, 0.44, 0.06, 0.45, 0.30, 0.76));
  entryGlassGeos.push(box(1.46, 0.24, 0.06, 0.45, 0.76, 0.76));
  for (let m = -4; m <= 4; m++) {
    entryTrimGeos.push(box(0.018, 0.45, 0.08, 0.45 + m * 0.19, 0.30, 0.76));
  }
  entryTrimGeos.push(box(1.60, 0.022, 0.08, 0.45, 0.36, 0.76)); // Door transom bar
  for (let m = -5; m <= 5; m++) {
    entryTrimGeos.push(box(0.015, 0.25, 0.075, 0.45 + m * 0.14, 0.76, 0.76));
  }

  add('c01-fifth-avenue-plinth', plazaGeos, sidewalkGranite, 'foundation', [0, -0.45, 0]);
  add('c01-terrazzo-sidewalk-medallions', terrazzoGeos, terrazzoTrim, 'foundation', [0, -0.42, 0.10]);
  add('c02-base-drum-and-entry-canopy', baseWallGeos, wrightCream, 'foundation', [0, -0.20, 0.20]);
  add('c02-entrance-vestibule-bronze-frames', entryTrimGeos, bronzeTrim, 'facade', [0, -0.14, 0.26], 'accent');
  ctx.registerNightGlow(skylightGlass, 0xffd28a, 1.05, 0.06);
  add('c02-lobby-entrance-glazing', entryGlassGeos, skylightGlass, 'facade', [0, -0.15, 0.25], 'glazing');

  // ── 2. Iconic Inverted-Ziggurat Spiral Rotunda (29.3 m / 6 Helical Turns + Score Seams & Mullions) ──
  const spiralWallGeos: Batch = [];
  const spiralSeamGeos: Batch = [];
  const clerestoryGlass: Batch = [];
  const structuralWebs: Batch = [];

  spiralWallGeos.push(
    buildHelicalParapetBand(4.95, 54, 0.48, 2.26, 1.22, 1.565, 0.31, 0.18, rotX, rotZ),
  );
  // Crisp helical top drip-lip trim running smoothly along the entire spiral crest!
  spiralSeamGeos.push(
    buildHelicalParapetBand(4.95, 54, 0.781, 2.561, 1.291, 1.636, 0.012, 0.024, rotX, rotZ, 0.002),
  );
  // Subtle concrete expansion-joint vertical score lines spaced around the spiraling outer parapet skin
  const scoreSteps = 48;
  for (let i = 0; i < scoreSteps; i++) {
    const t = (i + 0.5) / scoreSteps;
    const angle = t * 4.95 * Math.PI * 2 + 0.45;
    const y0 = THREE.MathUtils.lerp(0.48, 2.26, t);
    const rBot = THREE.MathUtils.lerp(1.22, 1.565, t) + 0.0015;
    const rTop = rBot + 0.068;
    spiralSeamGeos.push(
      bar(
        [rotX + Math.cos(angle) * rBot, y0, rotZ + Math.sin(angle) * rBot],
        [rotX + Math.cos(angle) * rTop, y0 + 0.295, rotZ + Math.sin(angle) * rTop],
        0.003,
        0.004,
      ),
    );
  }

  // Crowning top horizontal 6th-level parapet drum (y = 2.34 -> 2.74, r = 1.60 -> 1.675) proud of the spiral turn
  const topCapProfile: Plan[] = [
    [1.40, 2.34],
    [1.60, 2.34],
    [1.675, 2.74],
    [1.44, 2.74],
    [1.40, 2.34],
  ];
  spiralWallGeos.push(lathe(topCapProfile, rotX, 0, rotZ, 64));
  spiralSeamGeos.push(cylinder(1.68, 1.68, 0.026, rotX, 2.725, rotZ, 64));

  // Recessed continuous glazed clerestory drum tucked inside the white concrete spiral bands
  clerestoryGlass.push(cylinder(1.06, 1.40, 1.98, rotX, 0.54, rotZ, 48));

  // 12 heavy radial structural web piers + 36 fine intermediate vertical steel clerestory mullions!
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const isMajorWeb = i % 3 === 0;
    const rB = 1.064;
    const rT = 1.404;
    const pBot: Point = [rotX + Math.cos(a) * rB, 0.54, rotZ + Math.sin(a) * rB];
    const pTop: Point = [rotX + Math.cos(a) * rT, 2.52, rotZ + Math.sin(a) * rT];
    structuralWebs.push(bar(pBot, pTop, isMajorWeb ? 0.021 : 0.008, isMajorWeb ? 0.018 : 0.011));
  }

  // Sculpted cylindrical stairwell/elevator core drum tucked behind the main spiral with horizontal reveal bands
  spiralWallGeos.push(cylinder(0.42, 0.42, 2.58, rotX - 0.92, 0.08, rotZ - 0.88, 28));
  spiralSeamGeos.push(cylinder(0.435, 0.435, 0.032, rotX - 0.92, 2.64, rotZ - 0.88, 28));
  for (const ry of [0.85, 1.45, 2.05]) {
    spiralSeamGeos.push(cylinder(0.43, 0.43, 0.018, rotX - 0.92, ry, rotZ - 0.88, 28));
  }

  add('c03-inverted-ziggurat-spiral-rotunda', spiralWallGeos, wrightCream, 'structure', [-0.25, 0.35, 0.20]);
  add('c03-spiral-expansion-joints', spiralSeamGeos, warmAccent, 'facade', [-0.25, 0.36, 0.20]);
  add('c04-continuous-clerestory-ribbons', clerestoryGlass, skylightGlass, 'facade', [-0.25, 0.35, 0.20], 'glazing');
  add('c04-radial-structural-webs', structuralWebs, darkMullion, 'structure', [-0.25, 0.38, 0.20], 'dark');

  // ── 3. Twelve-Spoke Glazed Geometric Oculus Dome Skylight (reaches ROTUNDA_H = 2.93) ──
  const oculusGlassGeos: Batch = [];
  const oculusFrameGeos: Batch = [];
  const oculusMullionGeos: Batch = [];
  const domeBaseY = 2.66;
  const domePeakY = ROTUNDA_H;

  const domeProfile: Plan[] = [
    [1.36, 0.0],
    [1.10, 0.14],
    [0.65, 0.23],
    [0.04, domePeakY - domeBaseY],
  ];
  oculusGlassGeos.push(lathe(domeProfile, rotX, domeBaseY, rotZ, 72));
  oculusFrameGeos.push(lathe([[1.33, 0.012], [1.44, 0.08], [1.46, 0.08]], rotX, domeBaseY, rotZ, 72));

  // 12 primary radial arched concrete ribs + 24 intermediate outer radial glass glazing muntins
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const major = i % 2 === 0;
    const onDome = ([r, y]: Plan): Point => [rotX + Math.cos(a) * r, domeBaseY + y + 0.005, rotZ + Math.sin(a) * r];
    for (let j = 0; j < (major ? 3 : 2); j++) {
      const member = bar(onDome(domeProfile[j]), onDome(domeProfile[j + 1]), major ? 0.020 : 0.008, major ? 0.020 : 0.008);
      (major ? oculusFrameGeos : oculusMullionGeos).push(member);
    }
  }
  // 3 concentric structural tension rings (outer ring, mid-span web ring, inner lantern ring)
  for (const [ringR, ringY, w] of [
    [1.10, domeBaseY + 0.145, 0.018],
    [0.65, domeBaseY + 0.235, 0.017],
    [0.24, domePeakY - 0.008, 0.016],
  ] as const) {
    for (let s = 0; s < 24; s++) {
      const a0 = (s / 24) * Math.PI * 2;
      const a1 = ((s + 1) / 24) * Math.PI * 2;
      oculusFrameGeos.push(
        bar(
          [rotX + Math.cos(a0) * ringR, ringY, rotZ + Math.sin(a0) * ringR],
          [rotX + Math.cos(a1) * ringR, ringY, rotZ + Math.sin(a1) * ringR],
          w,
          w,
        ),
      );
    }
  }

  add('c05-oculus-dome-skylight', oculusGlassGeos, skylightGlass, 'crown', [-0.25, 1.10, 0.20], 'glazing');
  add('c05-twelve-spoke-oculus-ribs', oculusFrameGeos, wrightCream, 'crown', [-0.25, 1.18, 0.20]);
  add('c05-oculus-secondary-mullions', oculusMullionGeos, darkMullion, 'crown', [-0.25, 1.15, 0.20], 'dark');

  // ── 4. Small Monitor Rotunda (North Administration / Thannhauser Wing, 4 levels + Triangular Skylight) ──
  const monitorGeos: Batch = [];
  const monitorGlass: Batch = [];
  const monitorTrim: Batch = [];

  monitorGeos.push(cylinder(0.68, 0.68, 0.56, monX, 0.08, monZ, 36));
  for (let lv = 0; lv < 3; lv++) {
    const y0 = 0.64 + lv * 0.34;
    const r = 0.76 + lv * 0.04;
    monitorGeos.push(cylinder(r, r + 0.02, 0.22, monX, y0, monZ, 36));
    monitorGlass.push(cylinder(r - 0.04, r - 0.04, 0.12, monX, y0 + 0.22, monZ, 36));
    // 18 crisp vertical dark steel mullions inside each Monitor ribbon window band
    for (let m = 0; m < 18; m++) {
      const a = (m / 18) * Math.PI * 2;
      monitorTrim.push(
        bar(
          [monX + Math.cos(a) * (r - 0.032), y0 + 0.22, monZ + Math.sin(a) * (r - 0.032)],
          [monX + Math.cos(a) * (r - 0.032), y0 + 0.34, monZ + Math.sin(a) * (r - 0.032)],
          0.012,
          0.014,
        ),
      );
    }
  }
  monitorGeos.push(cylinder(0.88, 0.88, 0.14, monX, 1.66, monZ, 36));
  // Wright's triangular/polygonal rooftop monitor skylight lantern crowning the small rotunda
  monitorGlass.push(cylinder(0.46, 0.12, 0.16, monX, 1.80, monZ, 6));
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    monitorTrim.push(
      bar(
        [monX + Math.cos(a) * 0.47, 1.80, monZ + Math.sin(a) * 0.47],
        [monX + Math.cos(a) * 0.12, 1.96, monZ + Math.sin(a) * 0.12],
        0.018,
        0.020,
      ),
    );
  }

  add('c06-monitor-small-rotunda', monitorGeos, warmAccent, 'structure', [0.45, 0.28, 0.15]);
  add('c06-monitor-ribbon-windows', monitorGlass, skylightGlass, 'facade', [0.45, 0.28, 0.15], 'glazing');
  add('c06-monitor-window-mullions', monitorTrim, darkMullion, 'facade', [0.45, 0.30, 0.15], 'dark');

  // ── 5. 1992 Gwathmey Siegel 10-Story Limestone Annex Tower (42.5 m backdrop slab with full grid) ──
  const annexGeos: Batch = [];
  const annexGlassGeos: Batch = [];
  const annexGridGeos: Batch = [];
  const annexTrimGeos: Batch = [];

  const ax = 0.28;
  const az = -1.62;
  const aw = 3.55;
  const ad = 1.02;
  annexGeos.push(box(aw, ANNEX_H - 0.08, ad, ax, 0.08 + (ANNEX_H - 0.08) / 2, az));
  // Recessed rooftop parapet coping rim & penthouse mechanical screen
  annexGeos.push(box(aw + 0.05, 0.05, ad + 0.05, ax, ANNEX_H - 0.025, az));
  annexTrimGeos.push(box(2.15, 0.16, 0.56, ax, ANNEX_H + 0.08, az));

  // Crisp horizontal AND vertical ashlar limestone panel reveal grid across all 10 stories!
  for (let row = 1; row <= 10; row++) {
    const fy = 0.08 + (row / 11) * (ANNEX_H - 0.16);
    annexGridGeos.push(box(aw + 0.022, 0.020, ad + 0.022, ax, fy, az));
  }
  for (let col = -4; col <= 4; col++) {
    const cx = ax + col * 0.38;
    annexGridGeos.push(box(0.018, ANNEX_H - 0.12, ad + 0.022, cx, 0.08 + (ANNEX_H - 0.12) / 2, az));
  }

  // Top gallery recessed ribbon window + tall East/West corner glazing slots with crisp mullions
  annexGlassGeos.push(box(2.28, 0.28, 0.04, ax + 0.25, ANNEX_H - 0.42, az + ad / 2 + 0.01));
  for (let m = -4; m <= 4; m++) {
    annexTrimGeos.push(box(0.018, 0.29, 0.055, ax + 0.25 + m * 0.26, ANNEX_H - 0.42, az + ad / 2 + 0.015));
  }
  annexGlassGeos.push(box(0.04, ANNEX_H - 0.85, 0.46, ax + aw / 2 + 0.01, 0.48 + (ANNEX_H - 0.85) / 2, az));
  annexGlassGeos.push(box(0.04, ANNEX_H - 0.85, 0.46, ax - aw / 2 - 0.01, 0.48 + (ANNEX_H - 0.85) / 2, az));
  for (let row = 1; row <= 8; row++) {
    const ty = 0.48 + (row / 9) * (ANNEX_H - 0.85);
    annexTrimGeos.push(box(0.055, 0.022, 0.48, ax + aw / 2 + 0.015, ty, az));
    annexTrimGeos.push(box(0.055, 0.022, 0.48, ax - aw / 2 - 0.015, ty, az));
  }

  add('c07-1992-limestone-annex-tower', annexGeos, annexLimestone, 'structure', [0, 0.55, -0.65]);
  add('c07-annex-stone-grid-courses', annexGridGeos, warmAccent, 'facade', [0, 0.55, -0.65]);
  add('c07-annex-window-mullions', annexTrimGeos, darkMullion, 'facade', [0, 0.58, -0.68], 'dark');
  add('c07-annex-gallery-glazing', annexGlassGeos, skylightGlass, 'facade', [0, 0.58, -0.68], 'glazing');
}
