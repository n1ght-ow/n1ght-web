import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, stone, type Point } from './architecturalGeometry';

/**
 * 34. CCTV HEADQUARTERS · BEIJING (中央电视台总部大楼)
 * OMA (Rem Koolhaas & Ole Scheeren) + Arup (2012). Official OMA & Arup structural geometry:
 * - Continuous 3D structural loop: two leaning towers rising from a shared 9-story L-shaped podium
 *   (~160 m × 160 m plinth), joined at the top by a dramatic 75 m × 67 m cantilevered L-overhang
 * - Tower 1 (East/Taller): 234.0 m high, 51 floors, leans 6° inward along both X and Z axes
 * - Tower 2 (West/Shorter): 210.0 m high, 44 floors, leans 6° inward along opposite X and Z axes
 * - Variable-density exterior steel diagrid exoskeleton + secondary floor mullions + bolted node gussets
 * - Exposed deep diagonal steel truss soffit under the 75 m cantilever WITH the iconic triple
 *   circular glass-floor viewing oculus portals (悬空圆窗), rooftop mechanical louvered penthouses,
 *   perimeter parapet rails, and terraced CBD entrance plaza.
 * Scale: 234 m -> 5.85 world units (UNIT = 0.025 -> 40 m = 1.0 u).
 */
const UNIT = 0.025;
const TOTAL_H = 234.0 * UNIT; // 5.85
const T2_H = 210.0 * UNIT;    // 5.25
const OVERHANG_BOT_Y = 162.0 * UNIT; // 4.05
const PODIUM_H = 42.0 * UNIT; // 1.05

type Batch = THREE.BufferGeometry[];

interface QuadCorners {
  c0: THREE.Vector3;
  c1: THREE.Vector3;
  c2: THREE.Vector3;
  c3: THREE.Vector3;
}

function buildSlantedVolume(
  bot: QuadCorners,
  top: QuadCorners,
  glassBatch: Batch,
  diagridBatch: Batch,
  mullionBatch: Batch,
  rows: number,
  cols: number,
  denseZones: (u: number, v: number) => boolean,
  capBottom = false,
  capTop = true,
  exposedSpans: Partial<Record<number, readonly [number, number] | false>> = {},
) {
  const bArr = [bot.c0, bot.c1, bot.c2, bot.c3];
  const tArr = [top.c0, top.c1, top.c2, top.c3];

  const pos: number[] = [];
  const idx: number[] = [];
  const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    const base = pos.length / 3;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let side = 0; side < 4; side++) {
    const span = exposedSpans[side] ?? [0, 1];
    if (span === false) continue;
    const next = (side + 1) % 4;
    const [from, to] = span;
    pushQuad(
      bArr[side].clone().lerp(bArr[next], from), bArr[side].clone().lerp(bArr[next], to),
      tArr[side].clone().lerp(tArr[next], to), tArr[side].clone().lerp(tArr[next], from),
    );
  }
  if (capTop) pushQuad(tArr[0], tArr[1], tArr[2], tArr[3]);
  if (capBottom) pushQuad(bArr[3], bArr[2], bArr[1], bArr[0]);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  glassBatch.push(g);

  const ptOnFace = (side: number, u: number, v: number, liftOut = 0.006): Point => {
    const span = exposedSpans[side];
    const faceU = span ? THREE.MathUtils.lerp(span[0], span[1], u) : u;
    const next = (side + 1) % 4;
    const pBot = bArr[side].clone().lerp(bArr[next], faceU);
    const pTop = tArr[side].clone().lerp(tArr[next], faceU);
    const p = pBot.lerp(pTop, v);
    const e1 = bArr[next].clone().sub(bArr[side]);
    const e2 = tArr[side].clone().sub(bArr[side]);
    const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
    p.addScaledVector(n, liftOut);
    return [p.x, p.y, p.z];
  };

  for (let side = 0; side < 4; side++) {
    if (exposedSpans[side] === false) continue;
    // Heavy corner edge box-columns + top/bottom belt chords
    diagridBatch.push(bar(ptOnFace(side, 0, 0), ptOnFace(side, 0, 1), 0.042, 0.042));
    diagridBatch.push(bar(ptOnFace(side, 0, 1), ptOnFace(side, 1, 1), 0.036, 0.036));
    diagridBatch.push(bar(ptOnFace(side, 0, 0), ptOnFace(side, 1, 0), 0.036, 0.036));

    // Fine vertical secondary curtain-wall mullions dividing each structural column bay into glazed panes
    const subCols = cols * 2;
    for (let sc = 1; sc < subCols; sc++) {
      const u = sc / subCols;
      mullionBatch.push(bar(ptOnFace(side, u, 0, 0.008), ptOnFace(side, u, 1, 0.008), 0.009, 0.009));
    }

    for (let r = 0; r < rows; r++) {
      const v0 = r / rows;
      const v1 = (r + 1) / rows;
      const vm = (v0 + v1) * 0.5;
      // Primary floor transfer chord + intermediate horizontal floor-slab spandrel bar
      diagridBatch.push(bar(ptOnFace(side, 0, v1), ptOnFace(side, 1, v1), 0.022, 0.022));
      mullionBatch.push(bar(ptOnFace(side, 0, vm, 0.010), ptOnFace(side, 1, vm, 0.010), 0.011, 0.012));

      for (let c = 0; c < cols; c++) {
        const u0 = c / cols;
        const u1 = (c + 1) / cols;
        const um = (u0 + u1) * 0.5;
        const dense = denseZones(um, vm);
        const wDia = dense ? 0.020 : 0.013;

        // Primary X-diagrid cell + gusset node plate at intersection
        diagridBatch.push(bar(ptOnFace(side, u0, v0), ptOnFace(side, u1, v1), wDia, wDia));
        diagridBatch.push(bar(ptOnFace(side, u1, v0), ptOnFace(side, u0, v1), wDia, wDia));
        const nodeP = ptOnFace(side, um, vm, 0.007);
        diagridBatch.push(box(0.022, 0.022, 0.022, nodeP[0], nodeP[1], nodeP[2]));

        // Authentic Arup stress-adaptive sub-triangulation in high-stress cantilever knees & corners
        if (dense) {
          diagridBatch.push(bar(ptOnFace(side, um, v0), ptOnFace(side, u1, vm), 0.010, 0.010));
          diagridBatch.push(bar(ptOnFace(side, u1, vm), ptOnFace(side, um, v1), 0.010, 0.010));
          diagridBatch.push(bar(ptOnFace(side, um, v1), ptOnFace(side, u0, vm), 0.010, 0.010));
          diagridBatch.push(bar(ptOnFace(side, u0, vm), ptOnFace(side, um, v0), 0.010, 0.010));
        }
      }
    }
  }
}

function rectQuad(cx: number, cz: number, w: number, d: number, y: number): QuadCorners {
  const hw = w / 2;
  const hd = d / 2;
  return {
    c0: new THREE.Vector3(cx - hw, y, cz + hd),
    c1: new THREE.Vector3(cx + hw, y, cz + hd),
    c2: new THREE.Vector3(cx + hw, y, cz - hd),
    c3: new THREE.Vector3(cx - hw, y, cz - hd),
  };
}

export function buildCctvHeadquarters(ctx: ArchitectureBuilderContext) {
  const curtainGlass = stone(ctx, 0x4b5c6e, 0.16, 0.34, 'architecturalGlass');
  const oculusGlass = stone(ctx, 0x7cb0cf, 0.10, 0.38, 'architecturalGlass');
  const diagridSteel = stone(ctx, 0x262d35, 0.34, 0.74, 'brushedMetal');
  const mullionSilver = stone(ctx, 0x606b76, 0.32, 0.66, 'brushedMetal');
  const overhangUnder = stone(ctx, 0x3b444e, 0.42, 0.58, 'brushedMetal');
  const plazaGranite = stone(ctx, 0xa2a09a, 0.82, 0.04, 'masonry');
  const podiumRoof = stone(ctx, 0x767c82, 0.74, 0.12, 'masonry');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `cctv-headquarters:${name}`;
    return mesh;
  };

  // ── 1. Grounded CBD Plinth, Terraced Plaza Steps & 9-Story Shared L-Shaped Base Podium ──
  const plazaGeos: Batch = [];
  const podiumGlass: Batch = [];
  const podiumDiagrid: Batch = [];
  const podiumMullions: Batch = [];
  const roofCapGeos: Batch = [];

  plazaGeos.push(
    box(4.92, 0.06, 4.92, 0, 0.03, 0),
    box(4.64, 0.045, 4.64, 0, 0.082, 0),
    // Stepped courtyard amphitheater terraces on the open NW landscaped square
    box(1.75, 0.035, 1.75, -1.05, 0.118, -1.05),
    box(1.30, 0.035, 1.30, -1.05, 0.150, -1.05),
  );

  const podA_bot = rectQuad(1.18, 0.0, 1.48, 3.60, 0.10);
  const podA_top = rectQuad(1.18, 0.0, 1.44, 3.56, PODIUM_H);
  buildSlantedVolume(podA_bot, podA_top, podiumGlass, podiumDiagrid, podiumMullions, 2, 5, () => false, false, true);

  const podB_bot = rectQuad(-0.26, 1.18, 3.20, 1.24, 0.10);
  const podB_top = rectQuad(-0.26, 1.18, 3.16, 1.20, PODIUM_H);
  buildSlantedVolume(podB_bot, podB_top, podiumGlass, podiumDiagrid, podiumMullions, 2, 5, () => false, false, true);

  // Recessed grand lobby canopy & perimeter rooftop parapet on shared podium
  roofCapGeos.push(
    box(1.48, 0.055, 3.60, 1.18, PODIUM_H + 0.027, 0),
    box(3.20, 0.055, 1.24, -0.26, PODIUM_H + 0.027, 1.18),
    box(0.84, 0.036, 0.34, 0.28, 0.38, -0.15), // West courtyard cantilevered entrance marquee
  );

  add('c01-cbd-granite-plaza', plazaGeos, plazaGranite, 'foundation', [0, -0.45, 0]);
  ctx.registerNightGlow(curtainGlass, 0xffd28a, 1.05, 0.06);
  add('c02-nine-story-shared-podium', podiumGlass, curtainGlass, 'foundation', [0, -0.22, 0], 'glazing');
  add('c02-podium-diagrid-frame', podiumDiagrid, diagridSteel, 'foundation', [0, -0.18, 0], 'dark');
  add('c02-podium-curtain-mullions', podiumMullions, mullionSilver, 'foundation', [0, -0.20, 0]);
  add('c02-podium-roof-coping', roofCapGeos, podiumRoof, 'foundation', [0, -0.14, 0]);

  // ── 2. Tower 1 (234 m, East-North Leg) & Tower 2 (210 m, West-South Leg) Leaning 6° Inward ──
  const t1Glass: Batch = [];
  const t1Diagrid: Batch = [];
  const t1Mullions: Batch = [];
  const t2Glass: Batch = [];
  const t2Diagrid: Batch = [];
  const t2Mullions: Batch = [];

  const t1Bot = rectQuad(1.22, -1.14, 1.32, 1.24, 0.10);
  const t1Top = rectQuad(0.62, -0.56, 1.18, 1.16, TOTAL_H);
  buildSlantedVolume(
    t1Bot,
    t1Top,
    t1Glass,
    t1Diagrid,
    t1Mullions,
    10,
    3,
    (_u, v) => v > 0.62 || v < 0.22,
    false,
    true,
  );

  const t2Bot = rectQuad(-1.22, 1.14, 1.18, 1.18, 0.10);
  const t2Top = rectQuad(-0.66, 0.62, 1.10, 1.12, T2_H);
  buildSlantedVolume(
    t2Bot,
    t2Top,
    t2Glass,
    t2Diagrid,
    t2Mullions,
    9,
    3,
    (_u, v) => v > 0.65 || v < 0.22,
    false,
    true,
  );

  add('c03-tower1-leaning-234m', t1Glass, curtainGlass, 'structure', [0.42, 0.18, -0.35], 'glazing');
  add('c03-tower1-diagrid', t1Diagrid, diagridSteel, 'facade', [0.46, 0.20, -0.38], 'dark');
  add('c03-tower1-curtain-mullions', t1Mullions, mullionSilver, 'facade', [0.44, 0.19, -0.36]);

  add('c04-tower2-leaning-210m', t2Glass, curtainGlass, 'structure', [-0.42, 0.14, 0.35], 'glazing');
  add('c04-tower2-diagrid', t2Diagrid, diagridSteel, 'facade', [-0.46, 0.16, 0.38], 'dark');
  add('c04-tower2-curtain-mullions', t2Mullions, mullionSilver, 'facade', [-0.44, 0.15, 0.36]);

  // ── 3. Iconic 75 m × 67 m Top Cantilevered L-Overhang Loop + Triple Glass-Floor Oculus + Rooftop Penthouses ──
  const overGlass: Batch = [];
  const overDiagrid: Batch = [];
  const overMullions: Batch = [];
  const overBelly: Batch = [];
  const oculusGeos: Batch = [];

  const arm1Bot: QuadCorners = {
    c0: new THREE.Vector3(-1.22, OVERHANG_BOT_Y, 0.02),
    c1: new THREE.Vector3(0.76, OVERHANG_BOT_Y, 0.02),
    c2: new THREE.Vector3(0.76, OVERHANG_BOT_Y, -1.14),
    c3: new THREE.Vector3(-1.22, OVERHANG_BOT_Y, -1.14),
  };
  const arm1Top: QuadCorners = {
    c0: new THREE.Vector3(-1.22, T2_H, 0.02),
    c1: new THREE.Vector3(0.76, T2_H, 0.02),
    c2: new THREE.Vector3(0.76, T2_H, -1.14),
    c3: new THREE.Vector3(-1.22, T2_H, -1.14),
  };
  buildSlantedVolume(
    arm1Bot, arm1Top, overGlass, overDiagrid, overMullions, 4, 5,
    (u) => u > 0.25 && u < 0.85, true, true, { 0: [1.12 / 1.98, 1] },
  );

  const arm2Bot = rectQuad(-0.66, 0.49, 1.12, 0.94, OVERHANG_BOT_Y);
  const arm2Top = rectQuad(-0.66, 0.49, 1.12, 0.94, T2_H);
  buildSlantedVolume(arm2Bot, arm2Top, overGlass, overDiagrid, overMullions, 3, 4, () => true, true, true, { 2: false });

  // Exposed structural steel belly coffer truss grid & iconic triple circular glass-floor viewing oculus portals (悬空圆窗)!
  overBelly.push(box(1.12, 0.055, 1.12, -0.66, OVERHANG_BOT_Y - 0.028, -0.56));
  for (let i = -2; i <= 2; i++) {
    overBelly.push(box(1.96, 0.065, 0.042, -0.22, OVERHANG_BOT_Y - 0.032, -0.56 + i * 0.24));
    overBelly.push(box(0.042, 0.065, 1.86, -0.66 + i * 0.24, OVERHANG_BOT_Y - 0.032, 0.02));
  }
  // Diagonal soffit steel truss braces radiating across the underside of the floating corner
  overBelly.push(
    bar([-1.20, OVERHANG_BOT_Y - 0.035, -1.12], [-0.10, OVERHANG_BOT_Y - 0.035, 0.00], 0.048, 0.058),
    bar([-1.20, OVERHANG_BOT_Y - 0.035, 0.00], [-0.10, OVERHANG_BOT_Y - 0.035, -1.12], 0.048, 0.058),
  );
  // Three signature circular glass-floor viewing oculus windows embedded in the NW floating soffit!
  const oculusCoords: [number, number][] = [
    [-0.92, -0.84],
    [-0.58, -0.84],
    [-0.92, -0.50],
  ];
  for (const [ox, oz] of oculusCoords) {
    overBelly.push(cylinder(0.115, 0.115, 0.032, ox, OVERHANG_BOT_Y - 0.072, oz, 18));
    oculusGeos.push(cylinder(0.092, 0.092, 0.038, ox, OVERHANG_BOT_Y - 0.076, oz, 18));
  }

  // Rooftop mechanical louvered penthouse enclosures & parapet maintenance tracks on Tower 1 & Overhang roof
  overBelly.push(
    box(0.68, 0.12, 0.62, 0.62, TOTAL_H - 0.04, -0.56), // Tower 1 recessed roof mechanical penthouse (keeps max.y = TOTAL_H)
    box(0.54, 0.09, 0.92, -0.66, T2_H + 0.045, -0.32), // Overhang louvered mechanical bay
    box(1.16, 0.04, 0.035, 0.62, TOTAL_H - 0.01, -1.12), // Perimeter roof parapet coping rails
    box(1.16, 0.04, 0.035, 0.62, TOTAL_H - 0.01, 0.00),
  );

  add('c05-cantilever-overhang-loop', overGlass, curtainGlass, 'crown', [-0.25, 0.95, -0.25], 'glazing');
  add('c06-dense-cantilever-diagrid', overDiagrid, diagridSteel, 'crown', [-0.28, 1.00, -0.28], 'dark');
  add('c06-cantilever-curtain-mullions', overMullions, mullionSilver, 'crown', [-0.26, 0.98, -0.26]);
  add('c07-overhang-soffit-truss-belly', overBelly, overhangUnder, 'crown', [-0.25, 0.86, -0.25], 'dark');
  ctx.registerNightGlow(oculusGlass, 0xa8e0ff, 1.25, 0.12);
  add('c07-cantilever-viewing-oculus', oculusGeos, oculusGlass, 'crown', [-0.25, 0.84, -0.25], 'glazing');
}
