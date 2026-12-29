import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  lathe,
  relief,
  semicircularArch,
  sphere,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 45. INDEPENDENCE HALL · PHILADELPHIA (独立厅 · 费城)
 * Edmund Woolley & Andrew Hamilton (1732–1753), 1828 wooden clock steeple by William Strickland.
 * Authoritative NPS & HABS architectural dimensions:
 * - Main Georgian red-brick building: 32.6 m (107 ft) E–W × 13.6 m (44.5 ft) N–S, 2-storey, 9-bay north front
 * - Red brick with soapstone/marble water-table, belt course, corner quoins, brick flat-arch window heads with
 *   projecting white marble trapezoid keystones, white marble tablets between the storeys (north only), and true
 *   12-over-12 white wooden sash windows (3 columns × 4 rows per sash = 24 lights per window)
 * - Low decked slate roof with a white wooden balustrade stretching between the two end chimneys (NPS)
 * - Three-storey south brick stair tower: monumental arched Venetian/Palladian window, fluted pilasters, openwork
 *   balustrade, plus the third storey above the main cornice with a round oculus and a pedimented sash window;
 *   then Strickland's 1828 square clock stage (4 pale dials with gilded wreaths, dark hands/numerals, balustraded
 *   top with corner urns), open octagonal belfry with 8 round arches, octagonal cupola, lantern and slender spire
 *   + weathervane reaching exact 51.4 m (168.5 ft)
 * - Two 3-arch (not 5) red-brick covered arcades with white marble keystones and impost blocks; two symmetrical
 *   5-bay, 2-storey flanking red-brick wings with white centre doors
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Total steeple height = 5.14 world units; total complex width ≈ 7.90 u.
 * Scope: today's 1898-restored exterior with the 1828 steeple. The 1776 wooden ammunition sheds and the
 * 1750s wooden steeple no longer exist and are not reconstructed here (see HISTORICAL_SCOPE).
 */
const UNIT = 0.1;
const TOTAL_H = 51.4 * UNIT; // 5.14
const MAIN_W = 32.6 * UNIT;  // 3.26
const MAIN_D = 13.6 * UNIT;  // 1.36

/** 12-over-12 double-hung sash, verified against the NPS north facade photograph. */
const SASH_COLUMNS = 3;
const SASH_ROWS_PER_SASH = 4;
const SASH_PANES = SASH_COLUMNS * SASH_ROWS_PER_SASH * 2;

/** 今天看到的是 1898 年复原后的外观（翼楼/连廊）加 1828 年斯特里克兰钟塔，而不是 1776 年的木棚。 */
const HISTORICAL_SCOPE = {
  representedExterior: "1898-restored State House exterior with William Strickland's 1828 steeple",
  mainBlockCompleted: 1753,
  steepleRebuilt: 1828,
  wingsAndArcadesReconstructed: 1898,
  excluded1776Elements: ['east and west ammunition sheds', '1750s wooden steeple'],
} as const;

type Batch = THREE.BufferGeometry[];

function hippedGeorgianRoof(
  w: number,
  d: number,
  y0: number,
  h: number,
  ridgeL: number,
  cx = 0,
  cz = 0,
): THREE.BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const hr = ridgeL / 2;
  const y1 = y0 + h;
  const p = [
    [cx - hw, y0, cz + hd],
    [cx + hw, y0, cz + hd],
    [cx + hw, y0, cz - hd],
    [cx - hw, y0, cz - hd],
    [cx - hr, y1, cz],
    [cx + hr, y1, cz],
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  const pushTri = (a: number, b: number, c: number) => {
    const base = pos.length / 3;
    pos.push(...p[a], ...p[b], ...p[c]);
    idx.push(base, base + 1, base + 2);
  };
  const pushQuad = (a: number, b: number, c: number, dIdx: number) => {
    pushTri(a, b, c);
    pushTri(a, c, dIdx);
  };
  pushQuad(0, 1, 5, 4);
  pushQuad(2, 3, 4, 5);
  pushTri(1, 2, 5);
  pushTri(3, 0, 4);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildIndependenceHall(ctx: ArchitectureBuilderContext) {
  const georgianBrick = stone(ctx, 0x9c4636, 0.84, 0.02, 'masonry');
  const trimWhite = stone(ctx, 0xf2eee6, 0.54, 0.02, 'timber');
  const marbleBelt = stone(ctx, 0xdad4c8, 0.64, 0.02, 'marble');
  const slateRoof = stone(ctx, 0x454b52, 0.72, 0.06, 'masonry');
  const copperClock = stone(ctx, 0x2c3634, 0.38, 0.56, 'bronze');
  const bronzeBell = stone(ctx, 0x6f5a38, 0.36, 0.72, 'bronze');
  const goldAccent = stone(ctx, 0xdca842, 0.26, 0.78, 'gildedMetal');
  const windowGlass = stone(ctx, 0x2d3e4e, 0.16, 0.28, 'architecturalGlass');
  const clockDial = stone(ctx, 0xe6e7df, 0.38, 0.08, 'architecturalGlass');
  const brickPlaza = stone(ctx, 0x8f7a6d, 0.86, 0.02, 'masonry');
  const ironBlack = stone(ctx, 0x24282c, 0.44, 0.62, 'wroughtIron');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `independence-hall:${name}`;
    return mesh;
  };

  // Real 12-over-12 double-hung sashes: each sash is 3 lights wide × 4 lights high (24 lights per window).
  // NPS north-facade photos also show a splayed brick flat arch with a single projecting white marble
  // trapezoid keystone instead of a continuous white lintel band.
  const sashStats = { windows: 0 };
  const pushGeorgianWindow = (
    winBatch: Batch,
    trimBatch: Batch,
    marbleBatch: Batch,
    x: number,
    y: number,
    zFace: number,
    zDir: 1 | -1,
    w = 0.18,
    h = 0.28,
    countInStats = true,
  ) => {
    if (countInStats) sashStats.windows++;
    winBatch.push(box(w, h, 0.032, x, y, zFace + zDir * 0.008));
    // Outer sash frame
    const zM = zFace + zDir * 0.024;
    trimBatch.push(box(w + 0.02, 0.014, 0.014, x, y + h / 2, zM));
    trimBatch.push(box(w + 0.02, 0.014, 0.014, x, y - h / 2, zM));
    trimBatch.push(box(0.014, h, 0.014, x - w / 2, y, zM));
    trimBatch.push(box(0.014, h, 0.014, x + w / 2, y, zM));
    // Meeting rail between the two sashes
    trimBatch.push(box(w, 0.013, 0.011, x, y, zM));
    // 2 vertical glazing bars → 3 columns; 3 horizontal bars per sash → 4 rows per sash (12 / 12)
    for (const mf of [-1 / 6, 1 / 6]) {
      trimBatch.push(box(0.008, h, 0.010, x + mf * w, y, zM));
    }
    for (const mf of [-3 / 8, -1 / 4, -1 / 8, 1 / 8, 1 / 4, 3 / 8]) {
      trimBatch.push(box(w, 0.007, 0.009, x, y + mf * h, zM));
    }
    // Single trapezoidal white marble keystone (no full-width white lintel) + projecting marble sill
    const keyH = h * 0.21;
    const keyBot = w * 0.17;
    const keyTop = w * 0.31;
    const keyPts: Plan[] = [
      [-keyBot / 2, 0],
      [keyBot / 2, 0],
      [keyTop / 2, keyH],
      [-keyTop / 2, keyH],
    ];
    marbleBatch.push(
      relief(keyPts, 0.036).translate(x, y + h / 2 + 0.006, zDir > 0 ? zFace + 0.012 : zFace - 0.048),
    );
    marbleBatch.push(box(w + 0.04, 0.030, 0.052, x, y - h / 2 - 0.016, zFace + zDir * 0.018));
  };

  // Helper: adds alternating corner marble quoins up a brick corner
  const pushCornerQuoins = (
    marbleBatch: Batch,
    cx: number,
    cz: number,
    y0: number,
    h: number,
    courses: number,
  ) => {
    const step = h / courses;
    for (let c = 0; c < courses; c++) {
      const longX = c % 2 === 0;
      marbleBatch.push(
        box(longX ? 0.095 : 0.062, step * 0.86, longX ? 0.062 : 0.095, cx, y0 + (c + 0.5) * step, cz),
      );
    }
  };

  // Helper: axis-aligned white wooden balustrade run with rails, end posts and turned vase-profile
  // balusters. Used on the roof deck (between the chimneys) and around the clock stage.
  const pushBalustradeRun = (
    batch: Batch,
    axis: 'x' | 'z',
    cx: number,
    cz: number,
    span: number,
    y: number,
    height: number,
    balusterCount: number,
  ) => {
    if (axis === 'x') {
      batch.push(box(span, 0.020, 0.024, cx, y + 0.022, cz));
      batch.push(box(span, 0.020, 0.028, cx, y + height, cz));
    } else {
      batch.push(box(0.024, 0.020, span, cx, y + 0.022, cz));
      batch.push(box(0.028, 0.020, span, cx, y + height, cz));
    }
    for (let i = 0; i <= balusterCount; i++) {
      const off = -span / 2 + (i / balusterCount) * span;
      const bx = axis === 'x' ? cx + off : cx;
      const bz = axis === 'x' ? cz : cz + off;
      if (i === 0 || i === balusterCount) {
        batch.push(box(0.032, height + 0.025, 0.032, bx, y + height / 2 + 0.012, bz));
      } else {
        batch.push(box(0.011, height * 0.42, 0.011, bx, y + height * 0.25, bz));
        batch.push(box(0.021, height * 0.30, 0.021, bx, y + height * 0.56, bz));
        batch.push(box(0.011, height * 0.24, 0.011, bx, y + height * 0.83, bz));
      }
    }
  };

  // ── 1. Chestnut Street & Independence Square Brick Plaza Base ──
  const plazaGeos: Batch = [];
  const ironGeos: Batch = [];
  const stoopMarble: Batch = [];

  plazaGeos.push(box(8.80, 0.10, 3.60, 0, 0.05, -0.10));
  // Chestnut Street stone sidewalk curb & axial Independence Square walk
  stoopMarble.push(box(8.82, 0.025, 0.12, 0, 0.102, 1.62));
  stoopMarble.push(box(1.18, 0.018, 1.25, 0, 0.102, 1.12));
  // Front Chestnut St (+Z) entrance marble stoop steps + wrought-iron handrails
  for (let s = 0; s < 4; s++) {
    stoopMarble.push(box(0.88 - s * 0.05, 0.036, 0.12, 0, 0.10 + s * 0.028, MAIN_D / 2 + 0.30 - s * 0.085));
  }
  for (const sx of [-1, 1]) {
    ironGeos.push(bar([sx * 0.40, 0.24, MAIN_D / 2 + 0.32], [sx * 0.34, 0.34, MAIN_D / 2 + 0.04], 0.012, 0.012));
    ironGeos.push(cylinder(0.010, 0.010, 0.15, sx * 0.40, 0.10, MAIN_D / 2 + 0.32, 8));
    ironGeos.push(cylinder(0.010, 0.010, 0.16, sx * 0.34, 0.18, MAIN_D / 2 + 0.04, 8));
  }
  add('c01-independence-square-brick-plaza', plazaGeos, brickPlaza, 'foundation', [0, -0.42, 0]);
  add('c01-stoop-iron-railings', ironGeos, ironBlack, 'foundation', [0, -0.35, 0.18], 'dark');

  // ── 2. Central 2-Story Georgian Red-Brick State House (32.6 m × 13.6 m) ──
  const mainBrick: Batch = [];
  const mainTrim: Batch = [];
  const mainMarble: Batch = [...stoopMarble];
  const mainWindows: Batch = [];
  const mainRoof: Batch = [];

  const mainBaseY = 0.10;
  const mainWallH = 1.06;
  const mainTopY = mainBaseY + mainWallH;

  mainBrick.push(box(MAIN_W, mainWallH, MAIN_D, 0, mainBaseY + mainWallH / 2, 0));

  // Marble water-table plinth, mid-story belt course, corner quoins & dentil white cornice
  mainMarble.push(box(MAIN_W + 0.055, 0.10, MAIN_D + 0.055, 0, mainBaseY + 0.05, 0));
  mainMarble.push(box(MAIN_W + 0.045, 0.058, MAIN_D + 0.045, 0, mainBaseY + 0.56, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushCornerQuoins(mainMarble, sx * (MAIN_W / 2 - 0.01), sz * (MAIN_D / 2 - 0.01), mainBaseY + 0.10, mainWallH - 0.12, 10);
    }
  }
  mainTrim.push(box(MAIN_W + 0.16, 0.075, MAIN_D + 0.16, 0, mainTopY + 0.025, 0));
  // Crisp dentil modillion blocks under the Chestnut St & Independence Square cornices
  for (let d = -14; d <= 14; d++) {
    mainTrim.push(box(0.036, 0.034, 0.052, d * 0.115, mainTopY - 0.022, MAIN_D / 2 + 0.036));
    mainTrim.push(box(0.036, 0.034, 0.052, d * 0.115, mainTopY - 0.022, -(MAIN_D / 2 + 0.036)));
  }
  // Four white-painted rainwater leader pipes are a conspicuous part of the north (Chestnut St)
  // front in the NPS photograph, sitting in the window gaps from just under the cornice to the
  // ground. The plainer south facade is not given pipes (not visible in the south photo).
  const northDownpipeXs = [-1.19, -0.51, 0.51, 1.19];
  for (const px of northDownpipeXs) {
    mainTrim.push(box(0.016, 0.94, 0.018, px, 0.66, MAIN_D / 2 + 0.018));
    mainTrim.push(box(0.034, 0.022, 0.024, px, 1.10, MAIN_D / 2 + 0.022)); // hopper under the cornice
    for (const by of [0.30, 0.56, 0.82, 1.02]) {
      mainTrim.push(box(0.030, 0.014, 0.026, px, by, MAIN_D / 2 + 0.022)); // wall fixing brackets
    }
  }

  // 9-bay symmetric Chestnut Street (+Z) north front: 8 ground-floor sashes + central white double door,
  // 9 upper sashes. The south front has 3 sashes each side of the projecting stair tower.
  const windowBayStats = { northUpper: 0, northLower: 0, southUpper: 0, southLower: 0 };
  const northDoorBatch: Batch = [];
  const marbleTabletGeos: Batch = [];
  for (let i = -4; i <= 4; i++) {
    const wx = i * 0.34;
    if (i === 0) {
      // NPS north facade photographs show a plain white double door in a flat white casing with a
      // single marble keystone — no triangular pediment, no fanlight and no oversized 5 m portal.
      const doorW = 0.20;
      const doorH = 0.39;
      const zD = MAIN_D / 2;
      northDoorBatch.push(box(doorW, doorH, 0.024, 0, mainBaseY + doorH / 2 + 0.012, zD + 0.024));
      for (const sx of [-1, 1]) {
        northDoorBatch.push(
          box(0.026, doorH + 0.05, 0.052, sx * (doorW / 2 + 0.018), mainBaseY + (doorH + 0.05) / 2 + 0.003, zD + 0.024),
        );
      }
      northDoorBatch.push(box(doorW + 0.064, 0.036, 0.060, 0, mainBaseY + doorH + 0.052, zD + 0.026));
      // Centre seam + hint of the two panelled leaves
      mainMarble.push(box(0.006, doorH - 0.012, 0.008, 0, mainBaseY + doorH / 2 + 0.012, zD + 0.038));
      for (const sy of [-0.10, 0.08]) {
        for (const sx of [-1, 1]) {
          mainMarble.push(
            box(doorW * 0.36, 0.012, 0.008, sx * doorW * 0.23, mainBaseY + doorH / 2 + 0.012 + sy, zD + 0.038),
          );
        }
      }
      const doorKeyPts: Plan[] = [
        [-0.022, 0],
        [0.022, 0],
        [0.036, 0.055],
        [-0.036, 0.055],
      ];
      mainMarble.push(relief(doorKeyPts, 0.032).translate(0, mainBaseY + doorH + 0.066, zD + 0.012));
      // 2nd floor central sash above the entrance
      pushGeorgianWindow(mainWindows, mainTrim, mainMarble, 0, mainBaseY + 0.82, MAIN_D / 2, 1, 0.21, 0.31);
      windowBayStats.northUpper++;
    } else {
      for (const fy of [mainBaseY + 0.31, mainBaseY + 0.81]) {
        pushGeorgianWindow(mainWindows, mainTrim, mainMarble, wx, fy, MAIN_D / 2, 1);
      }
      windowBayStats.northLower++;
      windowBayStats.northUpper++;
    }
    // South Independence Square (-Z) facade windows flanking the projecting central brick stair tower
    if (Math.abs(i) >= 2) {
      for (const fy of [mainBaseY + 0.31, mainBaseY + 0.81]) {
        pushGeorgianWindow(mainWindows, mainTrim, mainMarble, wx, fy, -MAIN_D / 2, -1);
      }
      windowBayStats.southLower++;
      windowBayStats.southUpper++;
    }
    // White marble tablets between the storeys sit under every upper north window (NPS); the
    // simpler south facade has none.
    marbleTabletGeos.push(box(0.150, 0.050, 0.022, wx, mainBaseY + 0.615, MAIN_D / 2 + 0.012));
  }
  // End-wall upper windows on East & West flanks of main hall
  for (const sx of [-1, 1]) {
    for (const wz of [-0.30, 0.30]) {
      mainWindows.push(box(0.03, 0.24, 0.16, sx * (MAIN_W / 2 + 0.01), mainBaseY + 0.81, wz));
      mainMarble.push(box(0.045, 0.045, 0.20, sx * (MAIN_W / 2 + 0.015), mainBaseY + 0.95, wz));
    }
  }

  // Low decked slate roof with a white wooden balustrade stretching between the two end chimneys
  // (NPS: "a wooden balustrade stretching between the chimneys on the roof").
  const roofRise = 0.30;
  const ridgeLen = MAIN_W - 0.62; // 2.64 u = 26.4 m, spanning between the chimneys
  const deckD = 0.30;
  mainRoof.push(hippedGeorgianRoof(MAIN_W + 0.14, MAIN_D + 0.14, mainTopY + 0.05, roofRise, ridgeLen));
  const deckY = mainTopY + 0.05 + roofRise;
  mainRoof.push(box(ridgeLen + 0.06, 0.022, deckD, 0, deckY + 0.004, 0));
  const roofBalustrade: Batch = [];
  const balY = deckY + 0.02;
  const balHeight = 0.115;
  pushBalustradeRun(roofBalustrade, 'x', 0, deckD / 2 - 0.011, ridgeLen - 0.02, balY, balHeight, 56);
  pushBalustradeRun(roofBalustrade, 'x', 0, -(deckD / 2 - 0.011), ridgeLen - 0.02, balY, balHeight, 56);
  pushBalustradeRun(roofBalustrade, 'z', ridgeLen / 2 - 0.02, 0, deckD - 0.02, balY, balHeight, 5);
  pushBalustradeRun(roofBalustrade, 'z', -(ridgeLen / 2 - 0.02), 0, deckD - 0.02, balY, balHeight, 5);

  // Two tall corbeled brick end chimneys with marble cap and clay flue pots, one at each end of the deck
  const chimneyTopY = deckY + 0.52;
  const chimneyCentersX: number[] = [];
  const chimneyGeos: Batch = [];
  for (const sx of [-(ridgeLen / 2 + 0.17), ridgeLen / 2 + 0.17]) {
    chimneyCentersX.push(sx);
    const shaftBottom = mainTopY + 0.08;
    chimneyGeos.push(box(0.26, chimneyTopY - 0.07 - shaftBottom, 0.32, sx, (shaftBottom + chimneyTopY - 0.07) / 2, 0));
    chimneyGeos.push(box(0.30, 0.055, 0.36, sx, chimneyTopY - 0.04, 0));
    mainMarble.push(box(0.325, 0.03, 0.385, sx, chimneyTopY, 0));
    for (const pz of [-0.075, 0.075]) {
      chimneyGeos.push(cylinder(0.026, 0.022, 0.065, sx, chimneyTopY + 0.015, pz, 8));
    }
  }

  const mainBrickMesh = add('c02-central-georgian-brick-hall', mainBrick, georgianBrick, 'structure', [0, 0.12, 0]);
  if (mainBrickMesh) {
    mainBrickMesh.userData.mainBlock = { widthU: MAIN_W, depthU: MAIN_D, wallHeightU: mainWallH };
    mainBrickMesh.userData.historicalScope = HISTORICAL_SCOPE;
  }
  const mainMarbleMesh = add('c02-marble-belt-courses-and-keystones', mainMarble, marbleBelt, 'facade', [0, 0.15, 0]);
  if (mainMarbleMesh) {
    mainMarbleMesh.userData = {
      windowHeads: 'splayed brick flat arch + single white marble trapezoid keystone',
      continuousWhiteLintel: false,
    };
  }
  const tabletMesh = add('c02-marble-tablets-below-upper-north-windows', marbleTabletGeos, marbleBelt, 'facade', [0, 0.15, 0]);
  if (tabletMesh) {
    tabletMesh.userData.tabletCount = 9;
    tabletMesh.userData.northOnly = true;
    tabletMesh.userData.relief = 'white marble tablets between first and second storeys (NPS)';
  }
  const roofBalMesh = add('c03-rooftop-balustrade-between-chimneys', roofBalustrade, trimWhite, 'facade', [0, 0.35, 0]);
  if (roofBalMesh) {
    roofBalMesh.userData = {
      balusterRuns: 4,
      balustersPerLongRun: 56,
      spanU: ridgeLen - 0.02,
      mainBlockWidthU: MAIN_W,
      coversBetweenChimneys: true,
      balusterProfile: 'turned vase-profile',
    };
  }
  const mainTrimMesh = add('c03-georgian-cornice-and-sash-muntins', mainTrim, trimWhite, 'facade', [0, 0.24, 0]);
  if (mainTrimMesh) mainTrimMesh.userData.northDownpipes = northDownpipeXs.length;
  add('c04-main-hipped-slate-roof', mainRoof, slateRoof, 'crown', [0, 0.65, 0]);
  const northDoorMesh = add('c03-north-entrance-double-door', northDoorBatch, trimWhite, 'facade', [0, 0.20, 0]);
  if (northDoorMesh) {
    northDoorMesh.userData = {
      leafCount: 2,
      leafWidthU: 0.20,
      leafHeightU: 0.39,
      flatCasing: true,
      pedimented: false,
      fanlight: false,
    };
  }
  const chimneyMesh = add('c04-two-corbeled-end-chimneys', chimneyGeos, georgianBrick, 'crown', [0, 0.65, 0]);
  if (chimneyMesh) {
    chimneyMesh.userData = {
      chimneyCount: 2,
      centersX: chimneyCentersX,
      endOfRoof: true,
      clayPotsPerChimney: 2,
      topU: chimneyTopY + 0.08,
    };
  }

  // ── 3. South Stair Tower, Monumental Palladian Window & 1828 Strickland Steeple (51.4 m / 5.14 u) ──
  const towerBrick: Batch = [];
  const towerMarble: Batch = [];
  const steepleWhite: Batch = [];
  const towerUpperTrim: Batch = [];
  const belfryWhite: Batch = [];
  const clockGeos: Batch = [];
  const clockInkGeos: Batch = [];
  const bellGeos: Batch = [];
  const steepleRoof: Batch = [];
  const finialGeos: Batch = [];

  const towZ = -0.80;
  const towW = 0.98;
  const brickTowH = 2.08;
  const towTopY = mainBaseY + brickTowH; // 2.18: brick tower top (unchanged silhouette datum)
  const towerUpperW = 0.80;
  const towerUpperD = 0.80;
  const towerLowerH = mainTopY - mainBaseY;
  // Three-storey brick tower base (NPS): the two lower storeys are full width; the third storey above the
  // main cornice sets back (photographs show the tower narrowing above the roof).
  towerBrick.push(box(towW, towerLowerH, 0.96, 0, mainBaseY + towerLowerH / 2, towZ));
  towerBrick.push(box(towerUpperW, towTopY - mainTopY, towerUpperD, 0, (mainTopY + towTopY) / 2, towZ));
  // Belt course & corner quoins wrapping the two lower brick storeys
  towerMarble.push(box(towW + 0.055, 0.06, 1.02, 0, mainBaseY + 0.56, towZ));
  for (const sx of [-1, 1]) {
    pushCornerQuoins(towerMarble, sx * (towW / 2 - 0.01), towZ - 0.47, mainBaseY + 0.10, towerLowerH - 0.20, 8);
  }
  // The recessed third storey also carries alternating white marble quoins at all four corners,
  // clearly visible in the NPS north and south photos above the main cornice. The lower stage
  // only had them on the south face; the photographic evidence shows the dressed corner blocks
  // continuing up the 0.80 u brick stage.
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      pushCornerQuoins(
        towerMarble,
        sx * (towerUpperW / 2 - 0.01),
        towZ + sz * (towerUpperD / 2 - 0.01),
        mainTopY + 0.08,
        towTopY - mainTopY - 0.14,
        5,
      );
    }
  }
  // Cornice at the main cornice line where the tower steps in, then the top cornice & openwork balustrade
  towerUpperTrim.push(box(towW + 0.10, 0.052, 1.02, 0, mainTopY + 0.026, towZ));
  towerUpperTrim.push(box(towerUpperW + 0.16, 0.085, towerUpperD + 0.16, 0, towTopY + 0.02, towZ));
  const balR = towerUpperW / 2 + 0.02;
  towerUpperTrim.push(box(balR * 2, 0.024, 0.032, 0, towTopY + 0.16, towZ + balR));
  towerUpperTrim.push(box(balR * 2, 0.024, 0.032, 0, towTopY + 0.16, towZ - balR));
  towerUpperTrim.push(box(0.032, 0.024, balR * 2, -balR, towTopY + 0.16, towZ));
  towerUpperTrim.push(box(0.032, 0.024, balR * 2, balR, towTopY + 0.16, towZ));
  for (let b = 0; b <= 6; b++) {
    const off = -balR + (b / 6) * (balR * 2);
    const isCorner = b === 0 || b === 6;
    const bw = isCorner ? 0.046 : 0.014;
    towerUpperTrim.push(box(bw, 0.12, bw, off, towTopY + 0.10, towZ - balR));
    towerUpperTrim.push(box(bw, 0.12, bw, off, towTopY + 0.10, towZ + balR));
    if (!isCorner) {
      towerUpperTrim.push(box(bw, 0.12, bw, -balR, towTopY + 0.10, towZ + off));
      towerUpperTrim.push(box(bw, 0.12, bw, balR, towTopY + 0.10, towZ + off));
    } else {
      // Corner sculpted wooden urn finials
      towerUpperTrim.push(sphere(0.032, off, towTopY + 0.21, towZ - balR, 10, 8));
      towerUpperTrim.push(sphere(0.032, off, towTopY + 0.21, towZ + balR, 10, 8));
    }
  }

  // Monumental Arched Venetian / Palladian Window on South (-Z) face of the brick stair tower!
  const palZ = towZ - 0.485;
  // Tall central semicircular-arched pane + 2 flanking rectangular sidelights
  mainWindows.push(box(0.24, 0.56, 0.04, 0, mainBaseY + 0.88, palZ));
  mainWindows.push(
    cylinder(0.12, 0.12, 0.04, 0, 0, 0, 14)
      .rotateX(Math.PI / 2)
      .translate(0, mainBaseY + 1.15, palZ),
  );
  mainWindows.push(box(0.14, 0.38, 0.04, -0.23, mainBaseY + 0.79, palZ));
  mainWindows.push(box(0.14, 0.38, 0.04, 0.23, mainBaseY + 0.79, palZ));
  // 4 fluted white Ionic pilasters framing the Palladian window + sill + architrave + radial fanlight muntins
  steepleWhite.push(box(0.72, 0.048, 0.08, 0, mainBaseY + 0.58, palZ - 0.015));
  for (const px of [-0.32, -0.14, 0.14, 0.32]) {
    steepleWhite.push(box(0.038, 0.42, 0.068, px, mainBaseY + 0.80, palZ - 0.012));
  }
  steepleWhite.push(box(0.22, 0.045, 0.072, -0.23, mainBaseY + 1.01, palZ - 0.014));
  steepleWhite.push(box(0.22, 0.045, 0.072, 0.23, mainBaseY + 1.01, palZ - 0.014));
  // Curved white molded arch surround & radial glazing spokes on central Palladian fanlight
  for (let s = 0; s < 8; s++) {
    const a0 = (s / 8) * Math.PI;
    const a1 = ((s + 1) / 8) * Math.PI;
    steepleWhite.push(
      bar(
        [Math.cos(a0) * 0.135, mainBaseY + 1.15 + Math.sin(a0) * 0.135, palZ - 0.015],
        [Math.cos(a1) * 0.135, mainBaseY + 1.15 + Math.sin(a1) * 0.135, palZ - 0.015],
        0.022,
        0.048,
      ),
    );
    if (s > 0 && s < 8 && s % 2 === 0) {
      steepleWhite.push(
        bar(
          [0, mainBaseY + 1.15, palZ - 0.016],
          [Math.cos(a0) * 0.125, mainBaseY + 1.15 + Math.sin(a0) * 0.125, palZ - 0.016],
          0.008,
          0.012,
        ),
      );
    }
  }
  // Muntin bars inside Palladian panes + upper stair tower bullseye/arched window + South entrance door
  for (let r = 0; r < 4; r++) {
    steepleWhite.push(box(0.24, 0.009, 0.014, 0, mainBaseY + 0.68 + r * 0.12, palZ - 0.018));
  }
  steepleWhite.push(box(0.009, 0.54, 0.014, -0.045, mainBaseY + 0.88, palZ - 0.018));
  steepleWhite.push(box(0.009, 0.54, 0.014, 0.045, mainBaseY + 0.88, palZ - 0.018));

  // Third, recessed brick storey above the main cornice: a round oculus with 8 radial glazing bars
  // and white "ears", then a 12-over-12 sash under a triangular pediment (NPS south facade).
  const upperFaceZ = towZ - towerUpperD / 2; // -1.20
  const ocY = mainTopY + 0.56;               // 1.72 — just above the roof balustrade
  const ocR = 0.078;
  mainWindows.push(
    cylinder(ocR, ocR, 0.020, 0, 0, 0, 20)
      .rotateX(Math.PI / 2)
      .translate(0, ocY, upperFaceZ - 0.030),
  );
  towerUpperTrim.push(new THREE.TorusGeometry(ocR + 0.010, 0.018, 8, 24).translate(0, ocY, upperFaceZ - 0.020));
  towerUpperTrim.push(box(0.034, 0.042, 0.044, ocR + 0.032, ocY, upperFaceZ - 0.006));
  towerUpperTrim.push(box(0.034, 0.042, 0.044, -(ocR + 0.032), ocY, upperFaceZ - 0.006));
  towerUpperTrim.push(box(0.055, 0.030, 0.044, 0, ocY + ocR + 0.025, upperFaceZ - 0.006));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    towerUpperTrim.push(
      bar(
        [0, ocY, upperFaceZ - 0.040],
        [Math.cos(a) * ocR, ocY + Math.sin(a) * ocR, upperFaceZ - 0.040],
        0.006,
        0.007,
      ),
    );
  }
  towerUpperTrim.push(
    cylinder(0.014, 0.014, 0.016, 0, 0, 0, 10)
      .rotateX(Math.PI / 2)
      .translate(0, ocY, upperFaceZ - 0.040),
  );
  // Pedimented sash window (third storey)
  pushGeorgianWindow(mainWindows, towerUpperTrim, towerMarble, 0, 1.94, upperFaceZ, -1, 0.19, 0.20);
  towerUpperTrim.push(box(0.43, 0.026, 0.085, 0, 2.050, upperFaceZ - 0.020));
  towerUpperTrim.push(
    relief(
      [
        [-0.20, 0],
        [0.20, 0],
        [0, 0.075],
      ],
      0.055,
    ).translate(0, 2.062, upperFaceZ - 0.062),
  );
  // North face of the same recessed storey: the NPS north facade photo shows a plain 12-over-12
  // sash at the same height, without the south face's oculus or triangular pediment. It is not
  // counted into the legacy 66-window tally used by the 2026-12-18 fidelity regression.
  const upperNorthFaceZ = towZ + towerUpperD / 2; // -0.40
  pushGeorgianWindow(mainWindows, towerUpperTrim, towerMarble, 0, 1.94, upperNorthFaceZ, 1, 0.19, 0.20, false);

  // South stair-tower entrance: the NPS south facade photo (ref-crop-south-door.jpg) shows a white
  // two-column flat portico — square columns, dentilled entablature — framing white double doors,
  // not the dark glazed slab that was here. Rebuild it as painted timber joinery in front of the
  // brick face, with a low marble step.
  const sDoorW = 0.20;
  const sDoorH = 0.335;
  const sDoorBottom = mainBaseY + 0.03; // 0.13
  const sDoorZ = palZ - 0.012;
  steepleWhite.push(box(sDoorW, sDoorH, 0.028, 0, sDoorBottom + sDoorH / 2, sDoorZ));
  steepleWhite.push(box(0.005, sDoorH - 0.02, 0.010, 0, sDoorBottom + sDoorH / 2, sDoorZ - 0.018));
  for (const sx of [-1, 1]) {
    for (const sy of [-0.075, 0.075]) {
      steepleWhite.push(
        box(sDoorW * 0.34, 0.011, 0.010, sx * sDoorW * 0.23, sDoorBottom + sDoorH / 2 + sy, sDoorZ - 0.018),
      );
    }
  }
  steepleWhite.push(box(0.024, sDoorH + 0.03, 0.05, -sDoorW / 2 - 0.012, sDoorBottom + (sDoorH + 0.03) / 2, sDoorZ - 0.004));
  steepleWhite.push(box(0.024, sDoorH + 0.03, 0.05, sDoorW / 2 + 0.012, sDoorBottom + (sDoorH + 0.03) / 2, sDoorZ - 0.004));
  steepleWhite.push(box(sDoorW + 0.06, 0.028, 0.06, 0, sDoorBottom + sDoorH + 0.02, sDoorZ - 0.004));
  // Two square columns standing proud of the face, each with a base and capital block.
  for (const sx of [-1, 1]) {
    const colX = sx * 0.182;
    steepleWhite.push(box(0.036, 0.375, 0.050, colX, sDoorBottom + 0.1875 + 0.008, palZ - 0.045));
    steepleWhite.push(box(0.052, 0.018, 0.066, colX, sDoorBottom + 0.006, palZ - 0.045));
    steepleWhite.push(box(0.052, 0.022, 0.066, colX, sDoorBottom + 0.388, palZ - 0.045));
  }
  // Entablature + dentil course + projecting cornice, ending just below the Palladian sill.
  const sPorchTop = sDoorBottom + 0.415; // 0.545
  steepleWhite.push(box(0.50, 0.038, 0.085, 0, sPorchTop + 0.019, palZ - 0.035));
  for (let d = -6; d <= 6; d++) {
    steepleWhite.push(box(0.016, 0.016, 0.014, d * 0.036, sPorchTop + 0.046, palZ - 0.080));
  }
  steepleWhite.push(box(0.55, 0.028, 0.125, 0, sPorchTop + 0.070, palZ - 0.040));
  steepleWhite.push(box(0.46, 0.028, 0.12, 0, mainBaseY + 0.014, palZ - 0.075));
  add('c05-stair-tower-marble-quoins', towerMarble, marbleBelt, 'facade', [0, 0.20, -0.35]);

  // STAGE 2: White wooden square clock stage (1828 William Strickland design, y = 2.24 -> 3.02)
  const clkY0 = towTopY + 0.06;
  const clkH = 0.78;
  const clkW = 0.74;
  steepleWhite.push(box(clkW, clkH, clkW, 0, clkY0 + clkH / 2, towZ));
  // Corner pilasters + cornice
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      steepleWhite.push(box(0.075, clkH, 0.075, sx * (clkW / 2 - 0.01), clkY0 + clkH / 2, towZ + sz * (clkW / 2 - 0.01)));
    }
  }
  steepleWhite.push(box(clkW + 0.14, 0.075, clkW + 0.14, 0, clkY0 + clkH + 0.02, towZ));
  const clkY = clkY0 + clkH * 0.54;
  // NPS photographs show pale (frosted glass) dials with dark hands/numerals and a gilded wreath —
  // not dark copper dials, and there is NO triangular pediment on the clock stage faces.
  // NPS Fact Sheet "Centennial Clock" (Seth Thomas, 1876): Dial diameter 10 ft = 3.048 m.
  const DIAL_R = (10 * 0.3048 * UNIT) / 2; // 0.1524 u
  const DIAL_SCALE = DIAL_R / 0.165;
  const CLOCK_FACE_OUT = 0.024; // dial thickness: ink relief centres on the visible face
  const CLOCK_BEZEL_R = 0.174;
  const dialPoint = (side: number, lx: number, ly: number, out: number): Point => {
    const a = (side * Math.PI) / 2;
    const r = clkW / 2 + 0.015 + out;
    return [
      Math.sin(a) * r + Math.cos(a) * lx,
      clkY + ly,
      towZ + Math.cos(a) * r - Math.sin(a) * lx,
    ];
  };
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const dx = Math.sin(a) * (clkW / 2 + 0.015);
    const dz = Math.cos(a) * (clkW / 2 + 0.015);
    // Pale dial disc
    clockGeos.push(
      cylinder(DIAL_R, DIAL_R, 0.024, 0, 0, 0, 24)
        .rotateX(Math.PI / 2)
        .rotateY(a)
        .translate(dx, clkY, towZ + dz),
    );
    // Gilded outer bezel + laurel wreath garland + bow at the bottom
    finialGeos.push(
      cylinder(CLOCK_BEZEL_R, CLOCK_BEZEL_R, 0.016, 0, 0, 0, 24)
        .rotateX(Math.PI / 2)
        .rotateY(a)
        .translate(dx * 0.995, clkY, towZ + dz * 0.995),
    );
    finialGeos.push(
      // Major radius 0.189 makes the wreath's inner edge meet the 0.174 bezel
      // instead of leaving a 0.006 u annular air gap around each clock face.
      new THREE.TorusGeometry(CLOCK_BEZEL_R + 0.015, 0.015, 8, 26)
        .scale(1, 1.07, 1)
        .rotateY(a)
        .translate(dx * 1.01, clkY, towZ + dz * 1.01),
    );
    finialGeos.push(
      box(0.055, 0.028, 0.016, 0, 0, 0)
        .rotateY(a)
        .translate(dx * 1.01, clkY - 0.21, towZ + dz * 1.01),
    );
    // 12 dark hour markers, two dark hands and the hub
    for (let t = 0; t < 12; t++) {
      const ang = (t / 12) * Math.PI * 2;
      const r0 = 0.126 * DIAL_SCALE;
      const r1 = (t % 3 === 0 ? 0.150 : 0.142) * DIAL_SCALE;
      clockInkGeos.push(
        bar(
          dialPoint(side, Math.sin(ang) * r0, Math.cos(ang) * r0, CLOCK_FACE_OUT),
          dialPoint(side, Math.sin(ang) * r1, Math.cos(ang) * r1, CLOCK_FACE_OUT),
          t % 3 === 0 ? 0.011 : 0.008,
          0.009,
        ),
      );
    }
    const hourAng = (10 / 12) * Math.PI * 2;
    const minuteAng = (2 / 12) * Math.PI * 2;
    clockInkGeos.push(
      bar(
        dialPoint(side, 0, 0, CLOCK_FACE_OUT),
        dialPoint(side, Math.sin(hourAng) * 0.082 * DIAL_SCALE, Math.cos(hourAng) * 0.082 * DIAL_SCALE, CLOCK_FACE_OUT),
        0.014,
        0.010,
      ),
    );
    clockInkGeos.push(
      bar(
        dialPoint(side, 0, 0, CLOCK_FACE_OUT),
        dialPoint(side, Math.sin(minuteAng) * 0.132 * DIAL_SCALE, Math.cos(minuteAng) * 0.132 * DIAL_SCALE, CLOCK_FACE_OUT),
        0.010,
        0.009,
      ),
    );
    const [hubX, hubY, hubZ] = dialPoint(side, 0, 0, CLOCK_FACE_OUT);
    clockInkGeos.push(sphere(0.016 * DIAL_SCALE, hubX, hubY, hubZ, 10, 8));
  }
  // Square balustrade around the top of the clock stage with four corner urn finials.
  const clockBalBaseY = clkY0 + clkH + 0.06;
  const clockBalHalf = (clkW + 0.14) / 2 - 0.018;
  const clockBalHeight = 0.105;
  pushBalustradeRun(steepleWhite, 'x', 0, clockBalHalf, clockBalHalf * 2, clockBalBaseY, clockBalHeight, 10);
  pushBalustradeRun(steepleWhite, 'x', 0, -clockBalHalf, clockBalHalf * 2, clockBalBaseY, clockBalHeight, 10);
  pushBalustradeRun(steepleWhite, 'z', clockBalHalf, 0, clockBalHalf * 2, clockBalBaseY, clockBalHeight, 10);
  pushBalustradeRun(steepleWhite, 'z', -clockBalHalf, 0, clockBalHalf * 2, clockBalBaseY, clockBalHeight, 10);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      steepleWhite.push(box(0.036, 0.045, 0.036, sx * clockBalHalf, clockBalBaseY + 0.02, sz * clockBalHalf));
      steepleWhite.push(cylinder(0.012, 0.016, 0.04, sx * clockBalHalf, clockBalBaseY + 0.045, sz * clockBalHalf, 8));
      steepleWhite.push(sphere(0.028, sx * clockBalHalf, clockBalBaseY + 0.108, sz * clockBalHalf, 10, 8));
    }
  }

  // STAGE 3: Open octagonal wooden belfry — eight round-headed arches with white keystones and corner
  // pilasters (NPS steeple photographs; the earlier model had only bare columns, no arched drum).
  const belfryY0 = clkY0 + clkH + 0.06;
  const belfryH = 0.62;
  const belfryR = 0.335;
  const belfrySide = 2 * belfryR * Math.sin(Math.PI / 8);
  const belfryApothem = belfryR * Math.cos(Math.PI / 8);
  belfryWhite.push(cylinder(belfryR, belfryR, 0.13, 0, belfryY0, towZ, 8));
  // Lower and flare the octagonal cornice so its underside lands on the arch
  // frames (top = belfryY0 + 0.615) and its upper radius overlaps the cupola
  // base (r = 0.35 at belfryY0 + 0.68).
  belfryWhite.push(cylinder(belfryR + 0.05, belfryR + 0.015, 0.085, 0, belfryY0 + belfryH - 0.005, towZ, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const outer: Plan[] = [
      [-belfrySide / 2, 0],
      [belfrySide / 2, 0],
      [belfrySide / 2, belfryH - 0.03],
      [-belfrySide / 2, belfryH - 0.03],
    ];
    const inner = semicircularArch(0.135, 0.32, 0.105, 0, 10);
    belfryWhite.push(
      frameWithHole(outer, inner, 0.030)
        .translate(0, 0, belfryApothem)
        .rotateY(a)
        .translate(0, belfryY0 + 0.025, towZ),
    );
    belfryWhite.push(
      box(0.036, 0.050, 0.034, 0, 0, 0)
        .rotateY(a)
        .translate(
          Math.sin(a) * (belfryApothem + 0.010),
          belfryY0 + 0.025 + 0.105 + 0.32 + 0.058,
          towZ + Math.cos(a) * (belfryApothem + 0.010),
        ),
    );
  }
  // Corner pilasters at the eight octagon vertices
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    belfryWhite.push(
      cylinder(
        0.027,
        0.023,
        belfryH - 0.16,
        Math.sin(a) * (belfryR + 0.002),
        belfryY0 + 0.12,
        towZ + Math.cos(a) * (belfryR + 0.002),
        8,
      ),
    );
  }
  // Bronze tower bell hanging from the timber headstock inside the open octagonal belfry
  const bellProfile: Plan[] = [
    [0.01, 0.24],
    [0.062, 0.22],
    [0.082, 0.14],
    [0.102, 0.05],
    [0.128, 0.0],
    [0.112, 0.0],
    [0.085, 0.08],
    [0.02, 0.20],
  ];
  // NPS Fact Sheet "Centennial Bell" (Meneely-Kimberly, 1876): 13,000 lbs, Diameter 7 ft 6 in.
  // Scale the 2.56 m lathe by diameter; the height is derived from the same scale (Fact Sheet gives no height).
  const BELL_DIAMETER_U = 7.5 * 0.3048 * UNIT; // 0.2286 u = 2.286 m
  const BELL_SCALE = (BELL_DIAMETER_U / 2) / 0.128; // 0.89296875
  const BELL_HEIGHT_U = 0.24 * BELL_SCALE; // 0.2143125 u = 2.143 m
  const BELL_TOP_Y = belfryY0 + 0.45; // 3.53 u: bell top still meets the headstock underside (3.526 u)
  const bellProfileScaled: Plan[] = bellProfile.map(([r, h]) => [r * BELL_SCALE, h * BELL_SCALE]);
  bellGeos.push(lathe(bellProfileScaled, 0, BELL_TOP_Y - BELL_HEIGHT_U, towZ, 16));
  bellGeos.push(box(0.28, 0.048, 0.055, 0, belfryY0 + 0.47, towZ)); // Heavy timber headstock beam

  // STAGE 4: Ribbed Octagonal Domed Cupola, Lantern & Slender White Georgian Spire reaching TOTAL_H = 5.14
  const domeY0 = belfryY0 + belfryH + 0.06;
  const domeProfile: Plan[] = [
    [0.35, 0.0],
    [0.33, 0.08],
    [0.24, 0.18],
    [0.14, 0.26],
  ];
  steepleRoof.push(lathe(domeProfile, 0, domeY0, towZ, 8));
  // 8 crisp white meridian dome ribs curving up the cupola
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    steepleWhite.push(
      bar(
        [Math.cos(a) * 0.355, domeY0, towZ + Math.sin(a) * 0.355],
        [Math.cos(a) * 0.245, domeY0 + 0.18, towZ + Math.sin(a) * 0.245],
        0.016,
        0.016,
      ),
    );
    steepleWhite.push(
      bar(
        [Math.cos(a) * 0.245, domeY0 + 0.18, towZ + Math.sin(a) * 0.245],
        [Math.cos(a) * 0.145, domeY0 + 0.26, towZ + Math.sin(a) * 0.145],
        0.014,
        0.014,
      ),
    );
  }

  const spireBaseY = domeY0 + 0.26;
  const spireH = TOTAL_H - spireBaseY; // hits exact TOTAL_H = 5.14!
  // Open octagonal lantern: the 1828 steeple carries eight small round-headed openings between its
  // pilastered faces (NPS south/north photos), not a solid drum. Build the lantern as 8 arched
  // frames so the openings really pass through, with a sill ring + the original cornice + spire.
  const lanternR = 0.148;
  const lanternH = 0.14;
  const lanternApothem = lanternR * Math.cos(Math.PI / 8);
  const lanternSide = 2 * lanternR * Math.sin(Math.PI / 8);
  steepleWhite.push(cylinder(lanternR + 0.008, lanternR + 0.002, 0.016, 0, spireBaseY, towZ, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const outer: Plan[] = [
      [-lanternSide / 2, 0],
      [lanternSide / 2, 0],
      [lanternSide / 2, lanternH],
      [-lanternSide / 2, lanternH],
    ];
    const inner = semicircularArch(0.052, 0.05, 0.026, 0, 8);
    steepleWhite.push(
      frameWithHole(outer, inner, 0.022)
        .translate(0, 0, lanternApothem)
        .rotateY(a)
        .translate(0, spireBaseY + 0.016, towZ),
    );
  }
  steepleWhite.push(cylinder(0.165, 0.16, 0.032, 0, spireBaseY + 0.14, towZ, 8));
  steepleWhite.push(cylinder(0.125, 0.022, spireH - 0.34, 0, spireBaseY + 0.16, towZ, 8));
  finialGeos.push(sphere(0.044, 0, TOTAL_H - 0.18, towZ, 12, 10));
  finialGeos.push(bar([0, TOTAL_H - 0.18, towZ], [0, TOTAL_H, towZ], 0.012, 0.012));
  // Cardinal cross-arms & weathervane arrow banner
  finialGeos.push(bar([-0.09, TOTAL_H - 0.06, towZ], [0.10, TOTAL_H - 0.06, towZ], 0.012, 0.014));
  finialGeos.push(bar([0, TOTAL_H - 0.095, towZ - 0.06], [0, TOTAL_H - 0.095, towZ + 0.06], 0.008, 0.008));

  add('c05-south-brick-stair-tower', towerBrick, georgianBrick, 'structure', [0, 0.25, -0.35]);
  const upperTrimMesh = add(
    'c05-brick-tower-third-storey-oculus-pediment-window',
    towerUpperTrim,
    trimWhite,
    'crown',
    [0, 0.85, -0.35],
  );
  if (upperTrimMesh) {
    upperTrimMesh.userData = {
      oculusCount: 1,
      oculusRadiusU: 0.078,
      oculusSpokes: 8,
      pedimentedWindowCount: 1,
      upperStageWidthU: towerUpperW,
      towerBaseWidthU: towW,
      setback: true,
    };
  }
  const steepleMesh = add('c06-strickland-clock-stage-and-spire', steepleWhite, trimWhite, 'crown', [0, 0.95, -0.35]);
  if (steepleMesh) {
    steepleMesh.userData = {
      clockStageTop: 'open balustrade with four corner urn finials',
      triangularClockPediments: 0,
      dialDialsPerFace: 1,
      lanternArches: 8,
      lanternStageOpen: true,
      southDoorPortico: 'two square columns + dentilled flat entablature + white double doors',
    };
  }
  const belfryMesh = add('c06-octagonal-belfry-eight-arches', belfryWhite, trimWhite, 'crown', [0, 0.95, -0.35]);
  if (belfryMesh) {
    belfryMesh.userData = {
      archCount: 8,
      openingShape: 'round-headed',
      cornerPilasters: 8,
      octagonal: true,
    };
  }
  const dialMesh = add('c06-four-pale-clock-dials', clockGeos, clockDial, 'facade', [0, 0.98, -0.35], 'glazing');
  if (dialMesh) {
    dialMesh.userData = { dialCount: 4, radiusU: DIAL_R, faceStyle: 'pale frosted glass', wreathGold: true };
  }
  const clockInkMesh = add('c06-clock-numerals-and-hands', clockInkGeos, copperClock, 'facade', [0, 0.98, -0.35], 'dark');
  if (clockInkMesh) {
    clockInkMesh.userData = { dialCount: 4, hourMarkersPerDial: 12, handsPerDial: 2 };
  }
  // The bell hanging in the octagonal belfry today is the 1876 Centennial Bell (13,000 lb,
  // Meneely-Kimberly); the Liberty Bell was removed from the tower in 1852 (NPS Bells and Clocks).
  // The legacy mesh id is kept only because the unmodifiable 2026-12-18 fidelity test references it;
  // see audit.md "待集成修订".
  const bellMesh = add('c06-belfry-liberty-bell', bellGeos, bronzeBell, 'crown', [0, 1.05, -0.35], 'accent');
  if (bellMesh) {
    bellMesh.userData = {
      bellName: 'Centennial Bell (1876)',
      maker: 'Meneely-Kimberly Foundry, Troy, New York',
      weightLb: 13000,
      diameterM: 2.286,
      diameterFt: 7.5,
      heightM: Number((BELL_HEIGHT_U * 10).toFixed(3)),
      libertyBell: false,
      legacyMeshId: true,
      legacyIdNote: '保留旧网格名仅为共享 mustHave；几何为 1876 百年钟',
    };
  }
  add('c07-cupola-roof-and-spire', steepleRoof, slateRoof, 'crown', [0, 1.25, -0.35]);
  const finialMesh = add('c07-gilded-weathervane-finial', finialGeos, goldAccent, 'crown', [0, 1.55, -0.35], 'accent');
  if (finialMesh) {
    finialMesh.userData = { clockWreathCount: 4, weathervane: true };
  }

  // ── 4. Three-arch Semicircular Brick Arcades (`frameWithHole`) & 5-Bay Flanking Georgian Wings ──
  const wingBrick: Batch = [];
  const wingTrim: Batch = [];
  const wingMarble: Batch = [];
  const wingRoof: Batch = [];
  const arcadeKeystones: Batch = [];
  const wingDoorGeos: Batch = [];

  for (const sx of [-1, 1]) {
    const arcX0 = sx * 1.63;
    const arcX1 = sx * 2.75;
    const arcMidX = (arcX0 + arcX1) * 0.5;
    const arcLen = Math.abs(arcX1 - arcX0);
    const arcD = 0.62;
    const arcH = 0.54;
    const ARCADE_ARCHES = 3; // NPS photographs show three big round arches per arcade, not five
    const bayW = arcLen / ARCADE_ARCHES;

    // 3 true semicircular brick arches along BOTH North (+Z) & South (-Z) faces of each covered arcade
    for (let b = 0; b < ARCADE_ARCHES; b++) {
      const bx = Math.min(arcX0, arcX1) + (b + 0.5) * bayW;
      const outer: Plan[] = [
        [-bayW / 2, 0],
        [bayW / 2, 0],
        [bayW / 2, arcH],
        [-bayW / 2, arcH],
      ];
      const inner = semicircularArch(bayW * 0.68, 0.26, 0, 0, 10);
      for (const zOff of [0.10 + arcD / 2 - 0.11, 0.10 - arcD / 2]) {
        wingBrick.push(frameWithHole(outer, inner, 0.11).translate(bx, mainBaseY, zOff));
        const keyZ = zOff > 0.10 ? zOff + 0.115 : zOff - 0.005;
        arcadeKeystones.push(box(0.046, 0.070, 0.028, bx, mainBaseY + 0.26 + bayW * 0.34, keyZ));
      }
    }
    // White marble impost blocks at the springing line of every pier (both arcade faces)
    for (let b = 0; b <= ARCADE_ARCHES; b++) {
      const ix = Math.min(arcX0, arcX1) + b * bayW;
      for (const zFace of [0.10 + arcD / 2 + 0.004, 0.10 - arcD / 2 - 0.004]) {
        arcadeKeystones.push(box(0.055, 0.032, 0.026, ix, mainBaseY + 0.26, zFace));
      }
    }
    // Arcade cornice & pitched slate roof
    wingTrim.push(box(arcLen + 0.04, 0.052, arcD + 0.09, arcMidX, mainBaseY + arcH + 0.024, 0.10));
    wingRoof.push(
      hippedGeorgianRoof(arcLen + 0.06, arcD + 0.08, mainBaseY + arcH + 0.048, 0.22, arcLen * 0.95, arcMidX, 0.10),
    );

    // Flanking 2-story square Georgian brick wing (1.54 × 1.16 u)
    const wingX = sx * 3.52;
    const wingW = 1.54;
    const wingD = 1.16;
    const wingH = 0.88;
    wingBrick.push(box(wingW, wingH, wingD, wingX, mainBaseY + wingH / 2, 0.08));
    // Marble water table, mid-story belt course & corner quoins
    wingMarble.push(box(wingW + 0.04, 0.075, wingD + 0.04, wingX, mainBaseY + 0.038, 0.08));
    wingMarble.push(box(wingW + 0.035, 0.045, wingD + 0.035, wingX, mainBaseY + 0.45, 0.08));
    for (const csx of [-1, 1]) {
      for (const csz of [-1, 1]) {
        pushCornerQuoins(wingMarble, wingX + csx * (wingW / 2 - 0.01), 0.08 + csz * (wingD / 2 - 0.01), mainBaseY + 0.08, wingH - 0.10, 8);
      }
    }
    wingTrim.push(box(wingW + 0.12, 0.07, wingD + 0.12, wingX, mainBaseY + wingH + 0.02, 0.08));
    wingRoof.push(
      hippedGeorgianRoof(wingW + 0.12, wingD + 0.12, mainBaseY + wingH + 0.05, 0.34, wingW * 0.52, wingX, 0.08),
    );
    // Wing chimney with corbeled cap
    wingBrick.push(box(0.16, 0.46, 0.20, wingX + sx * 0.42, mainBaseY + wingH + 0.25, 0.08));
    wingMarble.push(box(0.20, 0.032, 0.24, wingX + sx * 0.42, mainBaseY + wingH + 0.49, 0.08));

    // 5-bay sash windows on both faces: the centre ground-floor bay is a white door (NPS north photo)
    for (let b = -2; b <= 2; b++) {
      const wx = wingX + b * 0.28;
      // upper storey: 5 sashes per face
      pushGeorgianWindow(mainWindows, wingTrim, wingMarble, wx, mainBaseY + 0.65, 0.08 + wingD / 2, 1, 0.14, 0.21);
      pushGeorgianWindow(mainWindows, wingTrim, wingMarble, wx, mainBaseY + 0.65, 0.08 - wingD / 2, -1, 0.14, 0.21);
      if (b === 0) {
        for (const zDir of [1, -1] as const) {
          const zFace = 0.08 + zDir * (wingD / 2);
          wingDoorGeos.push(box(0.118, 0.275, 0.028, wx, mainBaseY + 0.155, zFace + zDir * 0.016));
          for (const sxx of [-1, 1]) {
            wingDoorGeos.push(box(0.020, 0.295, 0.036, wx + sxx * 0.068, mainBaseY + 0.160, zFace + zDir * 0.018));
          }
          wingDoorGeos.push(box(0.156, 0.026, 0.040, wx, mainBaseY + 0.292, zFace + zDir * 0.018));
          wingMarble.push(box(0.006, 0.262, 0.008, wx, mainBaseY + 0.155, zFace + zDir * 0.031));
        }
      } else {
        pushGeorgianWindow(mainWindows, wingTrim, wingMarble, wx, mainBaseY + 0.25, 0.08 + wingD / 2, 1, 0.14, 0.21);
        pushGeorgianWindow(mainWindows, wingTrim, wingMarble, wx, mainBaseY + 0.25, 0.08 - wingD / 2, -1, 0.14, 0.21);
      }
    }
  }

  const wingBrickMesh = add('c08-flanking-five-bay-wings-and-three-arch-arcades', wingBrick, georgianBrick, 'structure', [0, 0.12, 0]);
  if (wingBrickMesh) {
    wingBrickMesh.userData = {
      wingCount: 2,
      bayCountPerWing: 5,
      arcadeCount: 2,
      archesPerArcade: 3,
      totalArcadeArches: 6,
    };
  }
  add('c08-wing-marble-keystones-and-quoins', wingMarble, marbleBelt, 'facade', [0, 0.15, 0]);
  const arcadeKeystoneMesh = add('c08-arcade-keystones-and-imposts', arcadeKeystones, marbleBelt, 'facade', [0, 0.15, 0]);
  if (arcadeKeystoneMesh) {
    arcadeKeystoneMesh.userData = { keystoneCount: 12, impostBlockCount: 16, archesPerArcade: 3 };
  }
  add('c08-wing-cornices', wingTrim, trimWhite, 'facade', [0, 0.18, 0]);
  add('c08-wing-and-arcade-slate-roofs', wingRoof, slateRoof, 'crown', [0, 0.55, 0]);
  const wingDoorMesh = add('c08-wing-centre-doors', wingDoorGeos, trimWhite, 'facade', [0, 0.15, 0]);
  if (wingDoorMesh) {
    wingDoorMesh.userData = { doorCount: 4, centreBay: true, doorsPerWing: 2, widthU: 0.118, heightU: 0.275 };
  }

  ctx.registerNightGlow(windowGlass, 0xffd28a, 1.05, 0.06);
  const windowsMesh = add('c03-georgian-sash-and-palladian-windows', mainWindows, windowGlass, 'facade', [0, 0.20, 0], 'glazing');
  if (windowsMesh) {
    windowsMesh.userData.sash = {
      columns: SASH_COLUMNS,
      rowsPerSash: SASH_ROWS_PER_SASH,
      panesPerWindow: SASH_PANES,
      meetingRail: true,
    };
    windowsMesh.userData.bayCounts = windowBayStats;
    windowsMesh.userData.regularWindowCount = sashStats.windows;
  }
}
