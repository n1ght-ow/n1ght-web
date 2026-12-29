import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, gridSurface, lathe, pbrMat, sphere, stone, type Point } from '../engine/architecturalGeometry';

/**
 * 46. ONE WORLD TRADE CENTER · NEW YORK (世界贸易中心一号楼 / 自由塔)
 * David Childs / Skidmore, Owings & Merrill (SOM, 2014).
 *
 * Authoritative dimensions (SOM / CTBUH / Metals in Construction, Spring 2015 "One World Trade Center Facade"):
 * - Total architectural height: 541.3 m (1,776 ft) — 1,368 ft roof + 408 ft spire.
 * - Roof parapet: 6 ft (1.83 m) metal-and-glass band, upper edge 417.0 m / 1,368 ft,
 *   lower edge 415.1 m / 1,362 ft — the two symbolic heights of the original Twin Towers.
 * - Cubic base: 61.0 m × 61.0 m × 57.0 m (200 ft × 200 ft, 186 ft) clad in >4,000 vertical
 *   laminated low-iron glass fins (13 ft 4 in tall × 2 ft wide) set at varying angles in a regular
 *   pattern over the podium height, on a grid of horizontal 8-inch stainless steel slats;
 *   60-ft (18.3 m) cable-net glazed portals on all four sides, dichroic lobby glass, and
 *   projecting stainless entrance canopies with radial rafters + "ONE WORLD TRADE CENTER" lettering.
 * - Antiprism shaft: 57 m → 417 m, 61 m square base rotating 45° into a 45.7 m square top;
 *   eight isosceles triangular glass faces (4 upright + 4 inverted), 13 ft 4 in (4.06 m) floor-to-floor
 *   glass panels at ~5 ft module, stainless steel corner flutes, two mechanical louver bands
 *   (floors 91–99 below and 103–104 above the 100–102 observation levels; uppermost slab 1,268 ft = 386.6 m).
 * - Crown: three-tier circular communications ring around an 8-section, 134.4 m steel mast
 *   (124.3 m above the 417 m roof, 4.27 m base diameter, 6.70 m max shroud diameter, 4 aramid
 *   cable stays = 8 guy lines) with a crow's nest at ~27% of the spire and a 1,776 ft beacon.
 *
 * Scale: 541.3 m -> 9.7434 world units (UNIT = 0.018 -> 100 m = 1.80 u).
 */
const UNIT = 0.018;
const TOTAL_H = 541.3 * UNIT;  // 9.7434
const ROOF_H = 417.0 * UNIT;   // 7.506
const PODIUM_H = 57.0 * UNIT;  // 1.026
const BASE_W = 61.0 * UNIT;    // 1.098
const TOP_SQ_SIDE = 45.7 * UNIT; // 0.8226

// Real-world elevations used by the crown detail.
const OFFICE_TOP = 345.0 * UNIT;        // top of the 90th (last office) floor
const OBSERVATORY_BOTTOM = 373.0 * UNIT; // first observation level (floors 100–102)
const OBSERVATORY_TOP = 386.6 * UNIT;    // 1,268 ft top floor slab
// Exact 6 ft (1.8288 m) band: 1,362 ft = 415.1376 m, 1,368 ft = 416.9664 m (A02 pp.24-25).
const PARAPET_BOTTOM = 1362 * 0.3048 * UNIT; // 1,362 ft
const PARAPET_TOP = 1368 * 0.3048 * UNIT;    // 1,368 ft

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
  const skyGlass = stone(ctx, 0x5b7c98, 0.10, 0.50, 'architecturalGlass');
  const podiumFinGlass = stone(ctx, 0x9cb8cc, 0.16, 0.50, 'architecturalGlass');
  const louverGlass = stone(ctx, 0x7d9db5, 0.17, 0.42, 'architecturalGlass');
  const observatoryGlass = stone(ctx, 0x92bfd9, 0.09, 0.46, 'architecturalGlass');
  const curtainJointMetal = stone(ctx, 0x93a9bd, 0.30, 0.58, 'brushedMetal');
  const stainlessFlute = stone(ctx, 0xdce4ec, 0.22, 0.86, 'brushedMetal');
  const darkMechanical = stone(ctx, 0x38414b, 0.42, 0.58, 'brushedMetal');
  const facadeLouver = stone(ctx, 0x3d5264, 0.42, 0.32, 'brushedMetal');
  const spireSteel = stone(ctx, 0x7f8992, 0.34, 0.76, 'brushedMetal');
  // A03 column 3: the stays are aramid (chosen so they do not obstruct broadcast signals),
  // not steel. Dark matte finish is a visual approximation; the source gives no finish.
  const aramidCable = stone(ctx, 0x30343a, 0.62, 0.0, 'plaster');
  const plazaGranite = stone(ctx, 0xa8a59e, 0.82, 0.04, 'masonry');
  const portalDark = stone(ctx, 0x222a33, 0.34, 0.52, 'wroughtIron');
  // A02 p.25: the glass over the lobby entrances has a dichroic coating; red, purple and
  // green casts depend on the viewing angle. A thin-film iridescent physical material
  // represents that angle-dependent coating; no fixed three-colour strip sequence is stored.
  // The exact film values below come from r02 WebGL probe tuning of the visible casts
  // (deep base, no white clearcoat, stronger IOR, thinner film range), not new historical data.
  // Roughness 0.04 matches the r02 runtime sweep (0.03 and 0.04 read the same) and the shared
  // physical-range guard (0.04-0.99).
  const dichroicFilm = pbrMat(ctx, {
    color: 0x4d5c70,
    roughness: 0.04,
    metalness: 0.0,
    surface: 'architecturalGlass',
    clearcoat: 0.0,
    clearcoatRoughness: 0.05,
    ior: 1.5,
  }) as THREE.MeshPhysicalMaterial;
  // The shared glass profile fills a white clearcoat and has its own roughness floor;
  // restore the WebGL-validated dichroic values after registration. ior keeps this physical.
  dichroicFilm.roughness = 0.04;
  dichroicFilm.clearcoat = 0;
  dichroicFilm.clearcoatRoughness = 0.05;
  dichroicFilm.iridescence = 1.0;
  dichroicFilm.iridescenceIOR = 1.8;
  dichroicFilm.iridescenceThicknessMinimum = 100;
  dichroicFilm.iridescenceThicknessMaximum = 450;
  dichroicFilm.needsUpdate = true;
  const podiumBackingGlass = stone(ctx, 0x83a4bb, 0.15, 0.46, 'architecturalGlass');
  const signSteel = stone(ctx, 0x566472, 0.30, 0.72, 'brushedMetal');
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
  const slatGeos: Batch = [];
  const portalGeos: Batch = [];
  const canopyGeos: Batch = [];
  const signGeos: Batch = [];
  const spiderGeos: Batch = [];
  const cableNetGeos: Batch = [];
  const podiumBackingGeos: Batch = [];
  const lobbyGlassGeos: Batch = [];
  const hb = BASE_W / 2;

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
  // Reflective glass curtain wall behind the fins (the dark concrete core should not show through).
  const backingH = PODIUM_H - 0.095;
  for (const s of [-1, 1]) {
    podiumBackingGeos.push(box(BASE_W - 0.02, backingH, 0.004, 0, 0.08 + backingH / 2, s * (hb - 0.003)));
    podiumBackingGeos.push(box(0.004, backingH, BASE_W - 0.02, s * (hb - 0.003), 0.08 + backingH / 2, 0));
  }

  // 13 rows × 30 fins per side (staggered every other row) of 13 ft 4 in × 2 ft glass fins.
  // The real façade has >4,000 fins at varying angles forming a regular pattern; this model
  // keeps the pattern (varying tilt + half-bay stagger) at a simplified fin count.
  const FIN_ROWS = 13;
  const FINS_PER_SIDE = 30;
  const finBaseY = 0.086;
  const finTopY = 1.010;
  const finRowH = (finTopY - finBaseY) / FIN_ROWS;
  const finWidth = 0.011;  // 2 ft
  const finDepth = 0.022;
  const finAngles = [-0.34, -0.22, -0.08, 0.10, 0.26, 0.15, -0.12, 0.30, -0.26, 0.03, 0.20, -0.18, 0.08, -0.30];
  let modeledFinCount = 0;
  for (let r = 0; r < FIN_ROWS; r++) {
    const y = finBaseY + (r + 0.5) * finRowH;
    const stagger = r % 2 === 0 ? 0 : 0.5;
    for (let i = 0; i < FINS_PER_SIDE; i++) {
      const u = ((i + stagger + 0.5) / FINS_PER_SIDE) * 2 - 1;
      // 60 ft tall glazed portals on all four faces: no fins across the opening itself.
      if (y < 0.405 && Math.abs(u) < 0.34) continue;
      const pos = u * (hb - 0.035);
      const angle = finAngles[(i + r * 5) % finAngles.length];
      for (const s of [-1, 1]) {
        podiumFinGeos.push(
          new THREE.BoxGeometry(finWidth, finRowH * 0.96, finDepth)
            .rotateY(angle)
            .translate(pos, y, s * (hb + 0.012)),
        );
        podiumFinGeos.push(
          new THREE.BoxGeometry(finDepth, finRowH * 0.96, finWidth)
            .rotateY(angle)
            .translate(s * (hb + 0.012), y, pos),
        );
        modeledFinCount += 2;
      }
    }
  }
  // Corner return fins: publication-3 / pub3-podium show the fin field wrapping all the way to
  // the 90° corner. Without these the dark podium core showed as a ~2.7 m black strip.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cornerAngle = Math.atan2(sx, sz);
      for (let r = 0; r < FIN_ROWS; r++) {
        const y = finBaseY + (r + 0.5) * finRowH;
        podiumFinGeos.push(
          new THREE.BoxGeometry(0.030, finRowH * 0.96, finDepth)
            .rotateY(cornerAngle)
            // Centred on the corner plane: the rotated depth then wraps past the core
            // (retreating 0.008 left the fin ~0.0003 u behind the core on the diagonal).
            .translate(sx * hb, y, sz * hb),
        );
        modeledFinCount++;
      }
    }
  }
  // 8-inch (0.20 m) horizontal embossed stainless steel slats on every fin-row boundary.
  const slatRows = FIN_ROWS + 1;
  const portalGapHalf = 0.34 * (hb - 0.035); // same half-width used to cut the fins at the portal
  for (let r = 0; r <= FIN_ROWS; r++) {
    const y = finBaseY + r * finRowH;
    for (const s of [-1, 1]) {
      if (y < 0.405) {
        // The 60 ft cable-net portal is a clean opening: the fin-row slats stop at its jambs.
        const segW = hb + 0.015 - portalGapHalf;
        const segCenter = (hb + 0.015 + portalGapHalf) / 2;
        for (const dir of [-1, 1]) {
          slatGeos.push(box(segW, 0.0036, 0.008, dir * segCenter, y, s * (hb + 0.018)));
          slatGeos.push(box(0.008, 0.0036, segW, s * (hb + 0.018), y, dir * segCenter));
        }
      } else {
        slatGeos.push(box(BASE_W + 0.030, 0.0036, 0.008, 0, y, s * (hb + 0.018)));
        slatGeos.push(box(0.008, 0.0036, BASE_W + 0.030, s * (hb + 0.018), y, 0));
      }
    }
  }
  // 4 horizontal brushed stainless-steel structural podium belt bands (portal head + mechanical floors + top).
  for (const by of [0.41, 0.62, 0.83, PODIUM_H]) {
    podiumTrimGeos.push(box(BASE_W + 0.034, by === PODIUM_H ? 0.030 : 0.008, BASE_W + 0.034, 0, by, 0));
  }

  for (const s of [-1, 1]) {
    // Deep recessed triple-height glazed entrance portals (60 ft / 18.3 m tall) on every side
    portalGeos.push(box(0.36, 0.32, 0.05, 0, 0.25, s * (hb + 0.004)));
    portalGeos.push(box(0.05, 0.32, 0.36, s * (hb + 0.004), 0.25, 0));
    // Horizontal transom + vertical steel door mullions
    portalGeos.push(box(0.36, 0.008, 0.018, 0, 0.245, s * (hb + 0.035)));
    portalGeos.push(box(0.018, 0.008, 0.36, s * (hb + 0.035), 0.245, 0));
    for (const m of [-0.11, 0, 0.11]) {
      portalGeos.push(box(0.012, 0.32, 0.065, m, 0.25, s * (hb + 0.01)));
      portalGeos.push(box(0.065, 0.32, 0.012, s * (hb + 0.01), 0.25, m));
    }

    // Dichroic lobby glazing: one continuous glass band per face, coated with the thin-film
    // material above (the viewing angle supplies the colour shift, not a fixed strip pattern).
    lobbyGlassGeos.push(box(0.36, 0.298, 0.005, 0, 0.2525, s * (hb + 0.032)));
    lobbyGlassGeos.push(box(0.005, 0.298, 0.36, s * (hb + 0.032), 0.2525, 0));

    // Projecting stainless steel entrance canopy with radial rafters (engineer-ground.jpg).
    canopyGeos.push(box(0.46, 0.014, 0.15, 0, 0.413, s * (hb + 0.078)));
    canopyGeos.push(box(0.15, 0.014, 0.46, s * (hb + 0.078), 0.413, 0));
    canopyGeos.push(box(0.46, 0.030, 0.010, 0, 0.413, s * (hb + 0.153)));
    canopyGeos.push(box(0.010, 0.030, 0.46, s * (hb + 0.153), 0.413, 0));
    for (let k = 0; k < 11; k++) {
      const q = -0.19 + k * 0.038;
      canopyGeos.push(bar([q, 0.398, s * (hb + 0.008)], [q, 0.407, s * (hb + 0.150)], 0.006, 0.008));
      canopyGeos.push(bar([s * (hb + 0.008), 0.398, q], [s * (hb + 0.150), 0.407, q], 0.008, 0.006));
    }

    // "ONE WORLD TRADE CENTER" lettering floating above the canopy (19 letters + 2 word gaps).
    let letterCursor = -0.205;
    for (const ch of 'ONE WORLD TRADE CENTER') {
      if (ch !== ' ') {
        // Seat the lettering on the prismatic fin tips (fin face ≈ hb + .023)
        // instead of leaving it 0.576 m off the podium above the canopy.
        signGeos.push(box(0.012, 0.016, 0.003, letterCursor + 0.006, 0.451, s * (hb + 0.0245)));
        signGeos.push(box(0.003, 0.016, 0.012, s * (hb + 0.0245), 0.451, letterCursor + 0.006));
      }
      letterCursor += 0.0195;
    }
    // Continuous carrier rail behind each of the two letter faces on this
    // side. The rail overlaps the fin tips and every letter, so the sign is a
    // mounted assembly rather than 19 unattached glyphs per face.
    signGeos.push(
      box(0.4415, 0.018, 0.003, 0.00575, 0.451, s * (hb + 0.0225)),
      box(0.003, 0.018, 0.4415, s * (hb + 0.0225), 0.451, 0.00575),
    );

    // Point-supported "spider" fittings on the cable-net portal glazing (8 × 6 nodes per face).
    for (let c = 0; c < 8; c++) {
      for (let r = 0; r < 6; r++) {
        const x = -0.16 + c * (0.32 / 7);
        const y = 0.13 + r * (0.26 / 5);
        const arm = 0.006;
        for (const d of [1, -1]) {
          spiderGeos.push(bar([x - arm, y - d * arm, s * (hb + 0.036)], [x + arm, y + d * arm, s * (hb + 0.036)], 0.0012, 0.0012));
          spiderGeos.push(bar([s * (hb + 0.036), y - d * arm, x - arm], [s * (hb + 0.036), y + d * arm, x + arm], 0.0012, 0.0012));
        }
      }
    }

    // Cable net: 8 vertical + 6 horizontal stainless tension cables threading the X fittings
    // (engineer-ground.jpg shows the fine cable net across the 60 ft lobby glass).
    for (let c = 0; c < 8; c++) {
      const x = -0.16 + c * (0.32 / 7);
      cableNetGeos.push(bar([x, 0.13, s * (hb + 0.036)], [x, 0.39, s * (hb + 0.036)], 0.0014, 0.0014));
      cableNetGeos.push(bar([s * (hb + 0.036), 0.13, x], [s * (hb + 0.036), 0.39, x], 0.0014, 0.0014));
    }
    for (let r = 0; r < 6; r++) {
      const y = 0.13 + r * (0.26 / 5);
      cableNetGeos.push(bar([-0.16, y, s * (hb + 0.036)], [0.16, y, s * (hb + 0.036)], 0.0014, 0.0014));
      cableNetGeos.push(bar([s * (hb + 0.036), y, -0.16], [s * (hb + 0.036), y, 0.16], 0.0014, 0.0014));
    }
  }

  add('c01-wtc-granite-plaza', plazaGeos, plazaGranite, 'foundation', [0, -0.45, 0]);
  add('c02-cubic-57m-podium-core', podiumCoreGeos, darkMechanical, 'foundation', [0, -0.25, 0], 'dark');
  const backingMesh = add('c02-podium-reflective-curtain-wall-backing', podiumBackingGeos, podiumBackingGlass, 'facade', [0, -0.215, 0], 'glazing');
  if (backingMesh) backingMesh.userData.sideCount = 4;
  ctx.registerNightGlow(podiumFinGlass, 0xffd28a, 1.05, 0.06);
  const finMesh = add('c02-prismatic-glass-fin-facade', podiumFinGeos, podiumFinGlass, 'facade', [0, -0.22, 0], 'glazing');
  if (finMesh) {
    finMesh.userData.finRowCount = FIN_ROWS;
    finMesh.userData.finColumnCountPerSide = FINS_PER_SIDE;
    finMesh.userData.finCount = modeledFinCount;
    finMesh.userData.finHeightMetres = Number((finRowH / UNIT).toFixed(2));
    finMesh.userData.finWidthMetres = Number((finWidth / UNIT).toFixed(2));
    finMesh.userData.staggeredRows = true;
    finMesh.userData.tiltAngleRadians = finAngles;
  }
  const slatMesh = add('c02-embossed-stainless-slat-grid', slatGeos, stainlessFlute, 'facade', [0, -0.21, 0], 'accent');
  if (slatMesh) {
    slatMesh.userData.slatRowCount = slatRows;
    slatMesh.userData.slatSpacingMetres = Number((finRowH / UNIT).toFixed(2));
    slatMesh.userData.slatWidthMetres = 0.2;
  }
  add('c02-podium-stainless-bands-and-canopies', podiumTrimGeos, stainlessFlute, 'facade', [0, -0.21, 0], 'accent');
  const portalMesh = add('c02-lobby-entrance-portals', portalGeos, portalDark, 'facade', [0, -0.20, 0], 'dark');
  if (portalMesh) {
    portalMesh.userData.portalSideCount = 4;
    portalMesh.userData.portalHeightMetres = 18.3;
  }
  const dichroicMesh = add('c02-dichroic-lobby-glass', lobbyGlassGeos, dichroicFilm, 'facade', [0, -0.20, 0], 'glazing');
  if (dichroicMesh) {
    dichroicMesh.userData.dichroicCoating = 'thin-film';
    dichroicMesh.userData.viewDependentColor = true;
  }
  const canopyMesh = add('c02-stainless-entry-canopies-and-rakers', canopyGeos, stainlessFlute, 'facade', [0, -0.20, 0], 'accent');
  if (canopyMesh) {
    canopyMesh.userData.rakerCount = 44;
    canopyMesh.userData.rakerPerSide = 11;
  }
  const signMesh = add('c02-one-world-trade-center-sign-lettering', signGeos, signSteel, 'facade', [0, -0.20, 0], 'accent');
  if (signMesh) {
    signMesh.userData.signText = 'ONE WORLD TRADE CENTER';
    signMesh.userData.letterCount = 19;
  }
  const spiderMesh = add('c02-cable-net-spider-fittings', spiderGeos, stainlessFlute, 'facade', [0, -0.20, 0], 'accent');
  if (spiderMesh) {
    spiderMesh.userData.spiderFittingCount = 192;
    spiderMesh.userData.nodesPerFace = 48;
  }
  const cableNetMesh = add('c02-cable-net-tension-cables', cableNetGeos, stainlessFlute, 'facade', [0, -0.20, 0], 'accent');
  if (cableNetMesh) {
    cableNetMesh.userData.cableCount = 56;
    cableNetMesh.userData.verticalCablesPerFace = 8;
    cableNetMesh.userData.horizontalCablesPerFace = 6;
  }

  // ── 2. Iconic 8-Triangle Chamfered Antiprism Glass Shaft (57 m -> 417 m / ROOF_H = 7.506) ──
  // CRITICAL TEST INVARIANT: Keep /c03-eight-triangle-chamfered-shaft/ exact single mesh with max.y = 7.506!
  const { geo: shaftGeo, botCorners, topCorners } = buildChamferedShaft(PODIUM_H, ROOF_H, 1.0);
  ctx.registerNightGlow(skyGlass, 0xffd28a, 1.05, 0.06);
  add('c03-eight-triangle-chamfered-shaft', [shaftGeo], skyGlass, 'structure', [0, 0.25, 0], 'glazing');

  // ── 3. Fluted Stainless Chamfer Edges, Dense Floor Panels, Mullions, Mechanical Bands, Parapet ──
  const fluteGeos: Batch = [];
  const spandrelGeos: Batch = [];
  const mechGeos: Batch = [];
  const mechGlassGeos: Batch = [];
  const observatoryGeos: Batch = [];
  const parapetGlassGeos: Batch = [];
  const parapetCapGeos: Batch = [];

  const floorBands = 88;   // (417 - 57) m / 4.06 m ≈ 88 panels of 13 ft 4 in
  const mullionCols = 40;  // 61 m / 40 ≈ 1.52 m = 5 ft panel width
  const mechSlotCount = 20;
  // A02 p.25: the short mechanical-zone glass stops "just over a foot" short of the typical
  // 5 ft-wide IGU. Estimate: glass/pitch 0.72-0.80 (mid 0.76), opening ~24% of the pitch.
  const mechSlotGlassRatio = 0.76;
  const mechSpans: Array<[number, number]> = [
    [OFFICE_TOP, OBSERVATORY_BOTTOM],
    [OBSERVATORY_TOP, PARAPET_BOTTOM],
  ];
  let fluteBarCount = 0;

  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    const b0 = botCorners[i];
    const b1 = botCorners[next];
    const t0 = topCorners[i];
    const t1 = topCorners[next];

    // Triple-channel stainless steel flutes following each of the 8 prismatic corner edges.
    const pushChamferFlute = (pA: THREE.Vector3, pB: THREE.Vector3) => {
      const dx = pB.x - pA.x;
      const dz = pB.z - pA.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      for (const [off, width] of [[-0.008, 0.0040], [0, 0.0075], [0.008, 0.0040]] as const) {
        fluteGeos.push(bar(
          [pA.x * 1.003 + nx * off, pA.y, pA.z * 1.003 + nz * off],
          [pB.x * 1.003 + nx * off, pB.y - 0.008, pB.z * 1.003 + nz * off],
          width,
          0.011,
        ));
        fluteBarCount++;
      }
    };
    pushChamferFlute(b0, t0);
    pushChamferFlute(b1, t0);

    // Horizontal top-square bands. Using simple rotated boxes here keeps the 6 ft parapet
    // exactly between its documented elevations instead of inflating a bar's cross-section.
    const edgeLen = Math.hypot(t1.x - t0.x, t1.z - t0.z);
    const edgeAngle = -Math.atan2(t1.z - t0.z, t1.x - t0.x);
    const edgeMidX = (t0.x + t1.x) / 2;
    const edgeMidZ = (t0.z + t1.z) / 2;
    const edgeBand = (height: number, thickness: number, centerY: number) =>
      new THREE.BoxGeometry(edgeLen, height, thickness).rotateY(edgeAngle).translate(edgeMidX, centerY, edgeMidZ);

    // 45°-rotated top cornice rail, kept inside the 417 m parapet top.
    fluteGeos.push(edgeBand(0.012, 0.024, ROOF_H - 0.006));
    fluteBarCount++;

    // 6 ft (1.86 m) metal-and-glass roof parapet band: 415.14 m (1,362 ft) -> 417.0 m (1,368 ft).
    const glassHi = PARAPET_TOP - 0.006;
    const glassLo = PARAPET_BOTTOM + 0.004;
    parapetGlassGeos.push(edgeBand(glassHi - glassLo, 0.011, (glassHi + glassLo) / 2));
    parapetCapGeos.push(edgeBand(0.006, 0.018, PARAPET_TOP - 0.003));
    parapetCapGeos.push(edgeBand(0.004, 0.016, PARAPET_BOTTOM + 0.002));

    // Fine horizontal floor joints across both upright and inverted triangles (88 × 13'4" panels).
    for (let r = 1; r < floorBands; r++) {
      const f = r / floorBands;
      const uL = b0.clone().lerp(t0, f);
      const uR = b1.clone().lerp(t0, f);
      spandrelGeos.push(bar([uL.x * 1.003, uL.y, uL.z * 1.003], [uR.x * 1.003, uR.y, uR.z * 1.003], 0.0022, 0.0022));
      const dL = b1.clone().lerp(t0, f);
      const dR = b1.clone().lerp(t1, f);
      spandrelGeos.push(bar([dL.x * 1.003, dL.y, dL.z * 1.003], [dR.x * 1.003, dR.y, dR.z * 1.003], 0.0022, 0.0022));
    }

    // 40 vertical curtain-wall mullions per triangle (5 ft module at the 61 m base).
    for (let c = 1; c < mullionCols; c++) {
      const uFrac = c / mullionCols;
      const pBot = b0.clone().lerp(b1, uFrac);
      const edgeT = uFrac <= 0.5 ? uFrac * 2 : (1 - uFrac) * 2;
      const pTopEdge = (uFrac <= 0.5 ? b0 : b1).clone().lerp(t0, edgeT);
      spandrelGeos.push(
        bar([pBot.x * 1.004, pBot.y, pBot.z * 1.004], [pTopEdge.x * 1.004, pTopEdge.y, pTopEdge.z * 1.004], 0.0036, 0.0036),
      );
      const pTop = t0.clone().lerp(t1, uFrac);
      const pBotEdge = b1.clone().lerp(uFrac <= 0.5 ? t0 : t1, 1 - edgeT);
      spandrelGeos.push(
        bar([pTop.x * 1.004, pTop.y, pTop.z * 1.004], [pBotEdge.x * 1.004, pBotEdge.y, pBotEdge.z * 1.004], 0.0036, 0.0036),
      );
    }

    const faces: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
      [b0, t0, b1, t0],
      [b1, t0, b1, t1],
    ];
    const facePoint = (
      face: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3],
      y: number,
      u: number,
      scale = 1.006,
    ): Point => {
      const [lb, lt, rb, rt] = face;
      const f = (y - PODIUM_H) / (ROOF_H - PODIUM_H);
      const p = rb.clone().lerp(rt, f).lerp(lb.clone().lerp(lt, f), u);
      return [p.x * scale, p.y, p.z * scale];
    };

    // Two mechanical louver bands: floors 91–99 below, floors 103–104 above the observation levels.
    for (const [y0, y1] of mechSpans) {
      for (const face of faces) {
        mechGeos.push(gridSurface(1, 1, (u, v) => facePoint(face, y0 + (y1 - y0) * v, u)));
        // The exterior shows tall empty vertical vent slots between narrower curtain-wall panels.
        for (let c = 0; c < mechSlotCount; c++) {
          const u0 = 0.03 + (0.94 * c) / mechSlotCount;
          const u1 = u0 + (0.94 / mechSlotCount) * mechSlotGlassRatio;
          mechGlassGeos.push(
            gridSurface(1, 1, (u, v) => facePoint(face, y0 + 0.004 + (y1 - y0 - 0.008) * v, u0 + (u1 - u0) * u, 1.009)),
          );
        }
      }
    }

    // Three-level observation band (floors 100–102, top slab 386.6 m / 1,268 ft) in brighter glass.
    for (const face of faces) {
      observatoryGeos.push(
        gridSurface(1, 1, (u, v) => facePoint(face, OBSERVATORY_BOTTOM + (OBSERVATORY_TOP - OBSERVATORY_BOTTOM) * v, u, 1.008)),
      );
      for (const k of [1, 2]) {
        const y = OBSERVATORY_BOTTOM + ((OBSERVATORY_TOP - OBSERVATORY_BOTTOM) * k) / 3;
        spandrelGeos.push(bar(facePoint(face, y, 0, 1.011), facePoint(face, y, 1, 1.011), 0.0034, 0.0034));
      }
      // The observation band uses the same 5 ft IGU module: its bright glazing (1.008x) was
      // covering the 1.004x mullions, so add 39 vertical joints at 1.010x on each of the 8 faces.
      for (let c = 1; c < mullionCols; c++) {
        const u = c / mullionCols;
        spandrelGeos.push(
          bar(
            facePoint(face, OBSERVATORY_BOTTOM, u, 1.010),
            facePoint(face, OBSERVATORY_TOP, u, 1.010),
            0.0032,
            0.0032,
          ),
        );
      }
    }
  }

  const fluteMesh = add('c04-stainless-steel-corner-flutes', fluteGeos, stainlessFlute, 'facade', [0, 0.45, 0], 'accent');
  if (fluteMesh) {
    fluteMesh.userData.cornerFluteCount = 8;
    fluteMesh.userData.channelsPerFlute = 3;
    fluteMesh.userData.fluteSegmentCount = fluteBarCount;
    fluteMesh.userData.chamferRunsBaseToTop = true;
  }
  const spandrelMesh = add('c04-curtain-wall-spandrel-grid', spandrelGeos, curtainJointMetal, 'facade', [0, 0.40, 0]);
  if (spandrelMesh) {
    spandrelMesh.userData.floorBandCount = floorBands;
    spandrelMesh.userData.floorPanelHeightMetres = Number(((ROOF_H - PODIUM_H) / floorBands / UNIT).toFixed(2));
    spandrelMesh.userData.mullionBayCountPerTriangle = mullionCols;
    spandrelMesh.userData.basePanelWidthMetres = Number((BASE_W / mullionCols / UNIT).toFixed(2));
    spandrelMesh.userData.observatoryMullionCount = (mullionCols - 1) * 8;
  }
  const mechMesh = add('c05-upper-mechanical-louver-band', mechGeos, facadeLouver, 'facade', [0, 0.52, 0], 'dark');
  if (mechMesh) {
    mechMesh.userData.mechanicalBandCount = 2;
    mechMesh.userData.mechanicalBandSpansMetres = [[345.0, 373.0], [386.6, 415.14]];
    mechMesh.userData.mechanicalFloorNumbers = [[91, 99], [103, 104]];
  }
  const slotMesh = add('c05-mechanical-vent-slot-glazing', mechGlassGeos, louverGlass, 'facade', [0, 0.52, 0], 'glazing');
  if (slotMesh) {
    slotMesh.userData.slotBandCount = 2;
    slotMesh.userData.slotCountPerTriangleBand = mechSlotCount;
    slotMesh.userData.slotWidthRatio = mechSlotGlassRatio;
    slotMesh.userData.slotWidthRatioEstimated = true;
  }
  const observatoryMesh = add('c05-observatory-three-level-glass-band', observatoryGeos, observatoryGlass, 'facade', [0, 0.52, 0], 'glazing');
  if (observatoryMesh) {
    observatoryMesh.userData.floorCount = 3;
    observatoryMesh.userData.floorNumbers = [100, 101, 102];
    observatoryMesh.userData.topSlabMetres = 386.6;
    observatoryMesh.userData.bottomMetres = 373.0;
  }
  const parapetMesh = add('c05-rooftop-glass-parapet', parapetGlassGeos, podiumFinGlass, 'crown', [0, 0.85, 0], 'glazing');
  if (parapetMesh) {
    parapetMesh.userData.parapetTopMetres = 417.0;
    parapetMesh.userData.parapetBottomMetres = 415.14;
    parapetMesh.userData.parapetTopFeet = 1368;
    parapetMesh.userData.parapetBottomFeet = 1362;
    parapetMesh.userData.parapetTopExactMetres = Number((PARAPET_TOP / UNIT).toFixed(4));
    parapetMesh.userData.parapetBottomExactMetres = Number((PARAPET_BOTTOM / UNIT).toFixed(4));
    parapetMesh.userData.bandHeightMetres = 1.8288;
    parapetMesh.userData.isMetalAndGlassBand = true;
  }
  add('c05-stainless-parapet-rails', parapetCapGeos, stainlessFlute, 'crown', [0, 0.85, 0], 'accent');
  const roofDeckGeos: Batch = [
    new THREE.BoxGeometry(TOP_SQ_SIDE - 0.04, 0.004, TOP_SQ_SIDE - 0.04)
      .rotateY(Math.PI / 4)
      .translate(0, ROOF_H + 0.0005, 0),
  ];
  const roofDeckMesh = add('c05-rooftop-deck', roofDeckGeos, darkMechanical, 'crown', [0, 0.85, 0], 'dark');
  if (roofDeckMesh) roofDeckMesh.userData.isRooftopDeck = true;

  // ── 4. Three-Tier Communications Ring & 124.3 m Broadcast Spire (417 m -> 541.3 m / 9.7434 u) ──
  const ringGeos: Batch = [];
  const spireGeos: Batch = [];
  const stayGeos: Batch = [];
  const beaconGeos: Batch = [];

  const ringY0 = ROOF_H;
  const spireH = TOTAL_H - ROOF_H; // 2.2374 u = 124.3 m
  const spireVisibleMetres = 124.3;
  const crownFraction = 0.27;
  const crownY = ROOF_H + spireH * crownFraction;
  const mastBaseR = (4.27 / 2) * UNIT; // 2.135 m radius → 4.27 m diameter
  const maxShroudR = (6.70 / 2) * UNIT; // 3.35 m radius → 6.70 m shroud diameter

  // Small central support hub — the old model's solid 0.28-radius drum was far too massive.
  ringGeos.push(cylinder(0.078, 0.066, 0.170, 0, ringY0, 0, 20));

  // Three stacked circular platform tiers around the mast (WikiArquitectura: a communications
  // platform in a ring with three levels surrounding the needle).
  const ringSegs = 36;
  const ringTierOffsets = [0.036, 0.078, 0.120];
  const ringTierRadii = [0.310, 0.298, 0.278];
  let radialStrutCount = 0;
  for (let t = 0; t < ringTierOffsets.length; t++) {
    const y = ringY0 + ringTierOffsets[t];
    const R = ringTierRadii[t];
    for (let s = 0; s < ringSegs; s++) {
      const a0 = (s / ringSegs) * Math.PI * 2;
      const a1 = ((s + 1) / ringSegs) * Math.PI * 2;
      // Outer rim chord and inner chord (lattice ring, not a solid disc)
      ringGeos.push(bar([Math.cos(a0) * R, y, Math.sin(a0) * R], [Math.cos(a1) * R, y, Math.sin(a1) * R], 0.028, 0.013));
      ringGeos.push(bar(
        [Math.cos(a0) * (R - 0.040), y + 0.006, Math.sin(a0) * (R - 0.040)],
        [Math.cos(a1) * (R - 0.040), y + 0.006, Math.sin(a1) * (R - 0.040)],
        0.010,
        0.009,
      ));
      if (s % 3 === 0) {
        ringGeos.push(bar(
          [Math.cos(a0) * 0.072, y + 0.003, Math.sin(a0) * 0.072],
          [Math.cos(a0) * R, y + 0.003, Math.sin(a0) * R],
          0.009,
          0.008,
        ));
        radialStrutCount++;
      }
      if (s % 2 === 0) {
        // alternating diagonal web between adjacent chords
        ringGeos.push(bar(
          [Math.cos(a0) * R, y - 0.012, Math.sin(a0) * R],
          [Math.cos(a1) * R, y + 0.012, Math.sin(a1) * R],
          0.006,
          0.006,
        ));
      }
    }
  }
  // Vertical posts stitching the three tiers together.
  for (let t = 0; t < 2; t++) {
    for (let s = 0; s < ringSegs; s += 4) {
      const a = (s / ringSegs) * Math.PI * 2;
      ringGeos.push(bar(
        [Math.cos(a) * (ringTierRadii[t] - 0.010), ringY0 + ringTierOffsets[t], Math.sin(a) * (ringTierRadii[t] - 0.010)],
        [Math.cos(a) * (ringTierRadii[t + 1] - 0.010), ringY0 + ringTierOffsets[t + 1], Math.sin(a) * (ringTierRadii[t + 1] - 0.010)],
        0.007,
        0.007,
      ));
    }
  }

  // ── Spire: open lattice base (roof → crow's nest), 8 stacked tapered mast sections, 7 collar rings ──
  const latticeLevels = 6;
  for (let l = 0; l < 8; l++) {
    const a0 = (l / 8) * Math.PI * 2;
    const a1 = ((l + 1) / 8) * Math.PI * 2;
    for (let k = 0; k <= latticeLevels; k++) {
      const f = k / latticeLevels;
      const r = THREE.MathUtils.lerp(mastBaseR, 0.026, f);
      const y = ROOF_H + 0.01 + (crownY - ROOF_H - 0.01) * f;
      if (k < latticeLevels) {
        const f1 = (k + 1) / latticeLevels;
        const r1 = THREE.MathUtils.lerp(mastBaseR, 0.026, f1);
        const y1 = ROOF_H + 0.01 + (crownY - ROOF_H - 0.01) * f1;
        spireGeos.push(bar([Math.cos(a0) * r, y, Math.sin(a0) * r], [Math.cos(a0) * r1, y1, Math.sin(a0) * r1], 0.0046, 0.0046));
        // One diagonal per bay, alternating direction (reads as the open lattice mast in engineer-roof.jpg).
        const dFrom = k % 2 === 0 ? a0 : a1;
        const dTo = k % 2 === 0 ? a1 : a0;
        spireGeos.push(bar(
          [Math.cos(dFrom) * r, y, Math.sin(dFrom) * r],
          [Math.cos(dTo) * r1, y1, Math.sin(dTo) * r1],
          0.0026,
          0.0026,
        ));
      }
      spireGeos.push(bar([Math.cos(a0) * r, y, Math.sin(a0) * r], [Math.cos(a1) * r, y, Math.sin(a1) * r], 0.0034, 0.0034));
    }
  }
  // Crow's nest: the wide maintenance platform at ~27% of the spire, anchorage of the Kevlar stays.
  spireGeos.push(cylinder(0.0603, 0.0603, 0.014, 0, crownY - 0.010, 0, 16));
  spireGeos.push(cylinder(0.044, 0.044, 0.050, 0, crownY - 0.042, 0, 12));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    spireGeos.push(bar(
      [Math.cos(a) * 0.044, crownY - 0.014, Math.sin(a) * 0.044],
      [Math.cos(a) * 0.062, crownY - 0.002, Math.sin(a) * 0.062],
      0.007,
      0.007,
    ));
  }

  const mastEnds = [0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.80, 0.88, 0.95];
  const mastRadiusAt = (f: number) =>
    THREE.MathUtils.lerp(0.028, 0.0052, Math.pow(Math.max(0, (f - 0.27) / 0.68), 0.92));
  let collarCount = 0;
  for (let s = 0; s < mastEnds.length - 1; s++) {
    const f0 = mastEnds[s];
    const f1 = mastEnds[s + 1];
    const y0 = ROOF_H + spireH * f0;
    const y1 = ROOF_H + spireH * f1;
    const r0 = mastRadiusAt(f0);
    const r1 = mastRadiusAt(f1);
    spireGeos.push(lathe([[r0, 0], [r1, y1 - y0]], 0, y0, 0, 12));
    if (s > 0) {
      const collarR = Math.min(maxShroudR, Math.max(r0 * 1.55, 0.009));
      spireGeos.push(cylinder(collarR, collarR, 0.011, 0, y0 - 0.0055, 0, 14));
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        spireGeos.push(bar(
          [Math.cos(a) * collarR * 0.9, y0 + 0.001, Math.sin(a) * collarR * 0.9],
          [Math.cos(a) * (collarR + 0.014), y0 + 0.001, Math.sin(a) * (collarR + 0.014)],
          0.005,
          0.005,
        ));
      }
      collarCount++;
    }
  }
  // Top needle above the last section, reaching the beacon lantern on top of the 1,776 ft tip.
  spireGeos.push(lathe([[0.0052, 0], [0.0042, 0.025], [0.0028, 0.052], [0.0016, 0.0695]], 0, ROOF_H + spireH * 0.95, 0, 10));
  spireGeos.push(cylinder(0.0085, 0.0085, 0.010, 0, ROOF_H + spireH * 0.95 - 0.005, 0, 12));

  // 4 aramid cable stays (8 guy lines in visually paired lines — Phillystran supplied 8 × 6 inch lines).
  for (let c = 0; c < 4; c++) {
    const corner = Math.PI / 4 + (c * Math.PI) / 2;
    for (const delta of [-0.12, 0.12]) {
      stayGeos.push(bar(
        [Math.cos(corner) * 0.050, crownY + 0.004, Math.sin(corner) * 0.050],
        [Math.cos(corner + delta) * ringTierRadii[2], ringY0 + ringTierOffsets[2] + 0.006, Math.sin(corner + delta) * ringTierRadii[2]],
        0.0034,
        0.0034,
      ));
    }
  }

  // Glowing 1,776 ft LED aviation beacon lantern crowning the exact spire tip (TOTAL_H = 9.7434)
  beaconGeos.push(sphere(0.022, 0, TOTAL_H - 0.022, 0, 12, 10));

  const ringMesh = add('c06-rooftop-communications-ring', ringGeos, darkMechanical, 'crown', [0, 1.05, 0], 'dark');
  if (ringMesh) {
    ringMesh.userData.platformTierCount = 3;
    ringMesh.userData.platformTierYOffsetsU = ringTierOffsets;
    ringMesh.userData.platformRadiusMetres = Number((ringTierRadii[0] / UNIT).toFixed(1));
    ringMesh.userData.centralHubRadiusMetres = Number((0.078 / UNIT).toFixed(1));
    ringMesh.userData.radialStrutCount = radialStrutCount;
  }
  const spireMesh = add('c07-124m-broadcast-spire-1776ft', spireGeos, spireSteel, 'crown', [0, 1.65, 0], 'accent');
  if (spireMesh) {
    spireMesh.userData.spireHeightMetres = spireVisibleMetres;
    spireMesh.userData.mastTotalLengthMetres = 134.4;
    spireMesh.userData.sectionCount = 8;
    spireMesh.userData.collarCount = collarCount;
    spireMesh.userData.mastBaseDiameterMetres = 4.27;
    spireMesh.userData.maxShroudDiameterMetres = 6.7;
    spireMesh.userData.crowNestFractionOfSpire = crownFraction;
    spireMesh.userData.latticeLegCount = 8;
    spireMesh.userData.latticeBayLevels = latticeLevels;
  }
  const stayMesh = add('c07-aramid-guy-cables', stayGeos, aramidCable, 'crown', [0, 1.6, 0], 'accent');
  if (stayMesh) {
    stayMesh.userData.primaryCableCount = 4;
    stayMesh.userData.guyLineCount = 8;
    stayMesh.userData.cableDiameterMetres = 0.15;
  }
  ctx.registerNightGlow(beaconLight, 0xffffff, 1.8, 0.30);
  add('c07-1776ft-spire-beacon-lantern', beaconGeos, beaconLight, 'crown', [0, 1.72, 0], 'accent');
}
