import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, gridSurface, lathe, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 46. ONE WORLD TRADE CENTER · NEW YORK (世界贸易中心一号楼 / 自由塔)
 * David Childs / Skidmore, Owings & Merrill (SOM, 2014).
 * Authoritative SOM & CTBUH symbolic dimensions:
 * - Total architectural height: 541.3 m (exact 1,776 ft — Declaration of Independence year)
 * - Roof parapet height: 417.0 m (1,368 ft — exact height of original WTC North Tower)
 * - Broadcast spire height: 124.3 m (408 ft) above roof parapet (417.0 m -> 541.3 m)
 * - Cubic base podium: 61.0 m × 61.0 m rising to 57.0 m, clad in dense vertical laminated prismatic
 *   glass fins, horizontal stainless trim bands & triple-height cantilevered glass entrance canopies
 * - Chamfered Antiprism Shaft (57 m -> 417 m): exact geometric transition from 61 m base square to
 *   45°-rotated 45.7 m top square via 8 alternating isosceles triangular glass facets articulated with
 *   triple-channel brushed stainless chamfer edge flutes, dense horizontal floor spandrel bands +
 *   vertical curtain-wall mullions, and dual louvered sky-mechanical bands (Floors 91–93 & 103–104)
 * - 45°-rotated translucent rooftop glass parapet, multi-deck trussed circular communications ring,
 *   and 124.3 m stepped broadcast spire with diagonal base struts & glowing 1,776 ft aviation beacon.
 * Scale: 541.3 m -> 9.7434 world units (UNIT = 0.018 -> 100 m = 1.80 u).
 * Base podium = 1.098 u wide × 1.026 u tall; Parapet = 7.506 u; Spire tip = 9.7434 u.
 */
const UNIT = 0.018;
const TOTAL_H = 541.3 * UNIT;  // 9.7434
const ROOF_H = 417.0 * UNIT;   // 7.506
const PODIUM_H = 57.0 * UNIT;  // 1.026
const BASE_W = 61.0 * UNIT;    // 1.098
const TOP_SQ_SIDE = 45.7 * UNIT; // 0.8226

type Batch = THREE.BufferGeometry[];

function buildChamferedShaft(y0: number, y1: number, scale = 1.0): {
  geo: THREE.BufferGeometry;
  botCorners: THREE.Vector3[];
  topCorners: THREE.Vector3[];
} {
  const hb = (BASE_W / 2) * scale;
  const rTop = (TOP_SQ_SIDE / Math.SQRT2) * scale;

  const botCorners = [
    new THREE.Vector3(hb, y0, hb),
    new THREE.Vector3(hb, y0, -hb),
    new THREE.Vector3(-hb, y0, -hb),
    new THREE.Vector3(-hb, y0, hb),
  ];

  const topCorners = [
    new THREE.Vector3(rTop, y1, 0),
    new THREE.Vector3(0, y1, -rTop),
    new THREE.Vector3(-rTop, y1, 0),
    new THREE.Vector3(0, y1, rTop),
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const base = pos.length / 3;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    idx.push(base, base + 1, base + 2);
  };

  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    pushTri(botCorners[i], botCorners[next], topCorners[i]);
    pushTri(topCorners[i], botCorners[next], topCorners[next]);
  }
  pushTri(topCorners[0], topCorners[1], topCorners[2]);
  pushTri(topCorners[0], topCorners[2], topCorners[3]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  return { geo, botCorners, topCorners };
}

export function buildOneWorldTradeCenter(ctx: ArchitectureBuilderContext) {
  const skyGlass = stone(ctx, 0x6f94b2, 0.11, 0.44, 'architecturalGlass');
  const podiumFinGlass = stone(ctx, 0x9cb8cc, 0.16, 0.50, 'architecturalGlass');
  const stainlessFlute = stone(ctx, 0xdce4ec, 0.22, 0.86, 'brushedMetal');
  const darkMechanical = stone(ctx, 0x38414b, 0.42, 0.58, 'brushedMetal');
  const facadeLouver = stone(ctx, 0x4b657a, 0.38, 0.35, 'brushedMetal');
  const spireSteel = stone(ctx, 0x7f8992, 0.34, 0.76, 'brushedMetal');
  const plazaGranite = stone(ctx, 0xa8a59e, 0.82, 0.04, 'masonry');
  const portalDark = stone(ctx, 0x222a33, 0.34, 0.52, 'wroughtIron');
  const beaconLight = stone(ctx, 0xf2f6ff, 0.18, 0.15, 'architecturalGlass');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `one-world-trade-center:${name}`;
    return mesh;
  };

  // ── 1. Lower Manhattan Plaza Plinth & 57 m Cubic Prismatic Glass-Fin Podium ──
  const plazaGeos: Batch = [];
  const podiumCoreGeos: Batch = [];
  const podiumFinGeos: Batch = [];
  const podiumTrimGeos: Batch = [];
  const portalGeos: Batch = [];

  plazaGeos.push(box(2.70, 0.08, 2.70, 0, 0.04, 0));
  plazaGeos.push(box(1.56, 0.03, 1.56, 0, 0.095, 0));
  // Subtle perimeter security bollards ringing the plaza deck
  for (let b = -4; b <= 4; b++) {
    const off = b * 0.24;
    for (const s of [-1, 1]) {
      podiumTrimGeos.push(cylinder(0.014, 0.014, 0.05, off, 0.08, s * 1.12, 8));
      podiumTrimGeos.push(cylinder(0.014, 0.014, 0.05, s * 1.12, 0.08, off, 8));
    }
  }

  // Solid 61 m × 61 m cubic podium mass (0.08 -> PODIUM_H = 1.026)
  podiumCoreGeos.push(box(BASE_W, PODIUM_H - 0.08, BASE_W, 0, 0.08 + (PODIUM_H - 0.08) / 2, 0));

  // 24 dense vertical laminated prismatic glass fins per side (96 fins total) wrapping the 57 m podium cube!
  const finsPerSide = 42;
  const hb = BASE_W / 2;
  for (let i = 0; i < finsPerSide; i++) {
    const u = ((i + 0.5) / finsPerSide) * 2 - 1;
    const pos = u * (hb - 0.032);
    const isPortal = Math.abs(u) < 0.28;
    const finH = isPortal ? PODIUM_H - 0.44 : PODIUM_H - 0.11;
    const finY = isPortal ? 0.42 + finH / 2 : 0.09 + finH / 2;
    for (const s of [-1, 1]) {
      const bevel = (i % 2 === 0 ? 1 : -1) * 0.16;
      podiumFinGeos.push(new THREE.BoxGeometry(0.010, finH, 0.026).rotateY(bevel)
        .translate(pos, finY, s * (hb + 0.008)));
      podiumFinGeos.push(new THREE.BoxGeometry(0.026, finH, 0.010).rotateY(bevel)
        .translate(s * (hb + 0.008), finY, pos));
    }
  }
  // 4 horizontal brushed stainless-steel structural podium belt bands + triple-height cantilevered entry canopies!
  for (const by of [0.41, 0.62, 0.83, PODIUM_H]) {
    podiumTrimGeos.push(box(BASE_W + 0.034, by === PODIUM_H ? 0.030 : 0.008, BASE_W + 0.034, 0, by, 0));
  }
  for (const s of [-1, 1]) {
    // Deep recessed triple-height glazed entrance portals + vertical steel door mullions + cantilevered steel canopies
    portalGeos.push(box(0.36, 0.32, 0.05, 0, 0.25, s * (hb + 0.004)));
    portalGeos.push(box(0.05, 0.32, 0.36, s * (hb + 0.004), 0.25, 0));
    podiumTrimGeos.push(box(0.42, 0.022, 0.14, 0, 0.41, s * (hb + 0.065)));
    podiumTrimGeos.push(box(0.14, 0.022, 0.42, s * (hb + 0.065), 0.41, 0));
    for (const m of [-0.11, 0, 0.11]) {
      podiumTrimGeos.push(box(0.012, 0.32, 0.065, m, 0.25, s * (hb + 0.01)));
      podiumTrimGeos.push(box(0.065, 0.32, 0.012, s * (hb + 0.01), 0.25, m));
    }
  }

  add('c01-wtc-granite-plaza', plazaGeos, plazaGranite, 'foundation', [0, -0.45, 0]);
  add('c02-cubic-57m-podium-core', podiumCoreGeos, darkMechanical, 'foundation', [0, -0.25, 0], 'dark');
  ctx.registerNightGlow(podiumFinGlass, 0xffd28a, 1.05, 0.06);
  add('c02-prismatic-glass-fin-facade', podiumFinGeos, podiumFinGlass, 'facade', [0, -0.22, 0], 'glazing');
  add('c02-podium-stainless-bands-and-canopies', podiumTrimGeos, stainlessFlute, 'facade', [0, -0.21, 0], 'accent');
  add('c02-lobby-entrance-portals', portalGeos, portalDark, 'facade', [0, -0.20, 0], 'dark');

  // ── 2. Iconic 8-Triangle Chamfered Antiprism Glass Shaft (57 m -> 417 m / ROOF_H = 7.506) ──
  // CRITICAL TEST INVARIANT: Keep /c03-eight-triangle-chamfered-shaft/ exact single mesh with max.y = 7.506!
  const { geo: shaftGeo, botCorners, topCorners } = buildChamferedShaft(PODIUM_H, ROOF_H, 1.0);
  ctx.registerNightGlow(skyGlass, 0xffd28a, 1.05, 0.06);
  add('c03-eight-triangle-chamfered-shaft', [shaftGeo], skyGlass, 'structure', [0, 0.25, 0], 'glazing');

  // ── 3. Fluted Stainless Chamfer Edges, Dense Floor Spandrels, Vertical Mullions & Dual Sky-Mechanical Bands ──
  const fluteGeos: Batch = [];
  const spandrelGeos: Batch = [];
  const mechGeos: Batch = [];
  const parapetGlassGeos: Batch = [];

  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    const b0 = botCorners[i];
    const b1 = botCorners[next];
    const t0 = topCorners[i];
    const t1 = topCorners[next];

    // The shallow junction profile follows the edges of the eight glazed triangles.
    const pushChamferFlute = (pA: THREE.Vector3, pB: THREE.Vector3) => {
      fluteGeos.push(bar([pA.x * 1.003, pA.y, pA.z * 1.003], [pB.x * 1.003, pB.y, pB.z * 1.003], 0.010, 0.010));
    };
    pushChamferFlute(b0, t0);
    pushChamferFlute(b1, t0);

    // 45°-rotated top parapet cornice rail + translucent rooftop glass balustrade rising slightly above 417 m edge
    fluteGeos.push(bar([t0.x, t0.y, t0.z], [t1.x, t1.y, t1.z], 0.038, 0.046));
    parapetGlassGeos.push(bar([t0.x * 0.985, t0.y + 0.048, t0.z * 0.985], [t1.x * 0.985, t1.y + 0.048, t1.z * 0.985], 0.014, 0.082));

    // Fine horizontal floor joints across both upright and inverted triangles.
    const bands = 84;
    for (let r = 1; r < bands; r++) {
      const f = r / bands;
      const uL = b0.clone().lerp(t0, f);
      const uR = b1.clone().lerp(t0, f);
      spandrelGeos.push(bar([uL.x * 1.003, uL.y, uL.z * 1.003], [uR.x * 1.003, uR.y, uR.z * 1.003], 0.003, 0.003));
      const dL = b1.clone().lerp(t0, f);
      const dR = b1.clone().lerp(t1, f);
      spandrelGeos.push(bar([dL.x * 1.003, dL.y, dL.z * 1.003], [dR.x * 1.003, dR.y, dR.z * 1.003], 0.003, 0.003));
    }

    // Crisp vertical glass curtain-wall mullions inside every upright & inverted isosceles triangle!
    const vCols = 12;
    for (let c = 1; c < vCols; c++) {
      const uFrac = c / vCols; // 0.2 .. 0.8 along base
      // Upright triangle: vertical line rises from base edge b0->b1 up to slanted chamfer edge
      const pBot = b0.clone().lerp(b1, uFrac);
      const edgeT = uFrac <= 0.5 ? uFrac * 2 : (1 - uFrac) * 2;
      const pTopEdge = (uFrac <= 0.5 ? b0 : b1).clone().lerp(t0, edgeT);
      spandrelGeos.push(
        bar([pBot.x * 1.004, pBot.y, pBot.z * 1.004], [pTopEdge.x * 1.004, pTopEdge.y, pTopEdge.z * 1.004], 0.006, 0.006),
      );
      // Inverted triangle: vertical line descends from top edge t0->t1 down to slanted chamfer edge
      const pTop = t0.clone().lerp(t1, uFrac);
      const pBotEdge = b1.clone().lerp(uFrac <= 0.5 ? t0 : t1, 1 - edgeT);
      spandrelGeos.push(
        bar([pTop.x * 1.004, pTop.y, pTop.z * 1.004], [pBotEdge.x * 1.004, pBotEdge.y, pBotEdge.z * 1.004], 0.006, 0.006),
      );
    }

    // Curtain-wall infill with a louvered sheen in the upper mechanical zones.
    for (const [mY, mThick] of [
      [ROOF_H - 0.82, 0.34],
      [ROOF_H - 0.10, 0.076],
    ] as const) {
      for (const [leftBottom, leftTop, rightBottom, rightTop] of [
        [b0, t0, b1, t0],
        [b1, t0, b1, t1],
      ]) {
        mechGeos.push(gridSurface(1, 1, (u, v) => {
          const y = mY + (v - 0.5) * mThick;
          const f = (y - PODIUM_H) / (ROOF_H - PODIUM_H);
          const p = rightBottom.clone().lerp(rightTop, f).lerp(leftBottom.clone().lerp(leftTop, f), u);
          return [p.x * 1.006, p.y, p.z * 1.006];
        }));
      }
    }
  }

  add('c04-stainless-steel-corner-flutes', fluteGeos, stainlessFlute, 'facade', [0, 0.45, 0], 'accent');
  add('c04-curtain-wall-spandrel-grid', spandrelGeos, stainlessFlute, 'facade', [0, 0.40, 0]);
  add('c05-upper-mechanical-louver-band', mechGeos, facadeLouver, 'facade', [0, 0.52, 0], 'dark');
  add('c05-rooftop-glass-parapet', parapetGlassGeos, podiumFinGlass, 'crown', [0, 0.85, 0], 'glazing');

  // ── 4. Multi-Deck Trussed Communications Ring & 124.3 m Broadcast Spire (417 m -> 541.3 m / 9.7434 u) ──
  const ringGeos: Batch = [];
  const spireGeos: Batch = [];
  const beaconGeos: Batch = [];

  const ringY0 = ROOF_H;
  // Louvered central circular rooftop mechanical drum + collar cap
  ringGeos.push(cylinder(0.28, 0.26, 0.24, 0, ringY0, 0, 28));
  ringGeos.push(cylinder(0.30, 0.30, 0.022, 0, ringY0 + 0.12, 0, 28));
  ringGeos.push(cylinder(0.29, 0.29, 0.022, 0, ringY0 + 0.23, 0, 28));

  // Iconic SOM circular twin-chord steel communications ring with radial struts & truss bracing
  const ringSegs = 32;
  const ringR = 0.38;
  for (let i = 0; i < ringSegs; i++) {
    const a0 = (i / ringSegs) * Math.PI * 2;
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
    // Lower & upper circular steel ring chords + vertical truss web posts
    ringGeos.push(
      bar(
        [Math.cos(a0) * ringR, ringY0 + 0.13, Math.sin(a0) * ringR],
        [Math.cos(a1) * ringR, ringY0 + 0.13, Math.sin(a1) * ringR],
        0.024,
        0.032,
      ),
    );
    ringGeos.push(
      bar(
        [Math.cos(a0) * ringR, ringY0 + 0.21, Math.sin(a0) * ringR],
        [Math.cos(a1) * ringR, ringY0 + 0.21, Math.sin(a1) * ringR],
        0.024,
        0.032,
      ),
    );
    if (i % 2 === 0) {
      ringGeos.push(
        bar(
          [Math.cos(a0) * ringR, ringY0 + 0.13, Math.sin(a0) * ringR],
          [Math.cos(a0) * ringR, ringY0 + 0.21, Math.sin(a0) * ringR],
          0.014,
          0.014,
        ),
      );
      ringGeos.push(
        bar(
          [Math.cos(a0) * ringR, ringY0 + 0.13, Math.sin(a0) * ringR],
          [Math.cos(a1) * ringR, ringY0 + 0.21, Math.sin(a1) * ringR],
          0.010,
          0.010,
        ),
      );
    }
    if (i % 4 === 0) {
      // Radial support arm + angled diagonal stay tying the communications ring to the spire mast base!
      ringGeos.push(
        bar(
          [Math.cos(a0) * 0.22, ringY0 + 0.04, Math.sin(a0) * 0.22],
          [Math.cos(a0) * ringR, ringY0 + 0.14, Math.sin(a0) * ringR],
          0.020,
          0.020,
        ),
      );
      spireGeos.push(
        bar(
          [Math.cos(a0) * 0.24, ringY0 + 0.21, Math.sin(a0) * 0.24],
          [Math.cos(a0) * 0.085, ringY0 + 0.56, Math.sin(a0) * 0.085],
          0.014,
          0.014,
        ),
      );
    }
  }

  // Segmented tapered 124.3 m (408 ft) broadcast spire reaching exact 541.3 m (9.7434 u)
  const spireBaseY = ROOF_H + 0.20;
  const spireH = TOTAL_H - spireBaseY; // ~2.0374 u -> hits exact TOTAL_H = 9.7434
  const spireProfile: Plan[] = [
    [0.105, 0.0],
    [0.092, spireH * 0.18],
    [0.072, spireH * 0.20],
    [0.062, spireH * 0.44],
    [0.044, spireH * 0.46],
    [0.036, spireH * 0.72],
    [0.022, spireH * 0.74],
    [0.015, spireH * 0.92],
    [0.008, spireH - 0.025],
  ];
  spireGeos.push(lathe(spireProfile, 0, spireBaseY, 0, 16));
  // 4 broadcast antenna maintenance collar rings + vertical coaxial cable conduits
  for (const frac of [0.19, 0.45, 0.73, 0.91]) {
    const rCol = THREE.MathUtils.lerp(0.118, 0.034, frac);
    spireGeos.push(cylinder(rCol, rCol, 0.026, 0, spireBaseY + spireH * frac, 0, 16));
  }
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    spireGeos.push(
      bar(
        [Math.cos(a) * 0.098, spireBaseY + 0.02, Math.sin(a) * 0.098],
        [Math.cos(a) * 0.038, spireBaseY + spireH * 0.73, Math.sin(a) * 0.038],
        0.008,
        0.008,
      ),
    );
  }
  // Glowing 1,776 ft LED aviation beacon lantern crowning the exact spire tip (TOTAL_H = 9.7434)
  beaconGeos.push(sphere(0.022, 0, TOTAL_H - 0.022, 0, 12, 10));

  add('c06-rooftop-communications-ring', ringGeos, darkMechanical, 'crown', [0, 1.05, 0], 'dark');
  add('c07-124m-broadcast-spire-1776ft', spireGeos, spireSteel, 'crown', [0, 1.65, 0], 'accent');
  ctx.registerNightGlow(beaconLight, 0xffffff, 1.8, 0.30);
  add('c07-1776ft-spire-beacon-lantern', beaconGeos, beaconLight, 'crown', [0, 1.72, 0], 'accent');
}
