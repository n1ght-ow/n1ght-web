import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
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
} from './architecturalGeometry';

/**
 * 45. INDEPENDENCE HALL · PHILADELPHIA (独立厅 · 费城)
 * Edmund Woolley & Andrew Hamilton (1732–1753), 1828 wooden clock steeple by William Strickland.
 * Authoritative NPS & HABS architectural dimensions:
 * - Main Georgian red-brick building: 32.6 m (107 ft) E–W × 13.6 m (44.5 ft) N–S, 2-story cornice ~11.2 m
 * - Flemish-bond red brick with soapstone/marble water-table, belt courses, corner quoins, splayed
 *   flat-arch window lintels with projecting white marble keystones, and 12-over-12 white wooden sash muntins
 * - Openwork white wooden rooftop widow's walk balustrade & paired corbeled end chimneys
 * - South projecting brick stair tower housing the monumental arched Venetian/Palladian window (with fluted
 *   pilasters & radial fanlight), openwork brick-tower balustrade, Strickland's 1828 clock stage (4 pedimented
 *   dark dials with golden numerals & hands), open octagonal belfry with sculpted hanging bronze Liberty Bell,
 *   ribbed octagonal slate cupola, and slender Georgian spire + weathervane reaching exact 51.4 m (168.5 ft)
 * - Two symmetrical 2-story flanking red-brick wings linked to the central State House by true semicircular
 *   5-arch red-brick covered arcades with white marble keystones.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Total steeple height = 5.14 world units; total complex width ≈ 7.90 u.
 */
const UNIT = 0.1;
const TOTAL_H = 51.4 * UNIT; // 5.14
const MAIN_W = 32.6 * UNIT;  // 3.26
const MAIN_D = 13.6 * UNIT;  // 1.36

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

  // Helper: adds a crisp Georgian 12-over-12 sash window with muntin grid, splayed lintel, projecting marble keystone & sill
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
  ) => {
    winBatch.push(box(w, h, 0.032, x, y, zFace + zDir * 0.008));
    // Outer sash frame + 2 vertical × 3 horizontal white wooden muntin bars
    const zM = zFace + zDir * 0.024;
    trimBatch.push(box(w + 0.02, 0.014, 0.014, x, y + h / 2, zM));
    trimBatch.push(box(w + 0.02, 0.014, 0.014, x, y - h / 2, zM));
    trimBatch.push(box(0.014, h, 0.014, x - w / 2, y, zM));
    trimBatch.push(box(0.014, h, 0.014, x + w / 2, y, zM));
    // Meeting rail (thicker mid-sash) + upper/lower horizontal muntins
    trimBatch.push(box(w, 0.012, 0.010, x, y, zM));
    trimBatch.push(box(w, 0.007, 0.008, x, y + h * 0.25, zM));
    trimBatch.push(box(w, 0.007, 0.008, x, y - h * 0.25, zM));
    for (const mx of [-w * 0.25, 0, w * 0.25]) {
      trimBatch.push(box(0.007, h, 0.008, x + mx, y, zM));
    }
    // Splayed flat-arch marble lintel + projecting trapezoidal central keystone + marble sill
    marbleBatch.push(box(w + 0.05, 0.044, 0.044, x, y + h / 2 + 0.024, zFace + zDir * 0.016));
    marbleBatch.push(box(0.052, 0.068, 0.056, x, y + h / 2 + 0.030, zFace + zDir * 0.022));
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

  // 9-bay symmetric Chestnut Street (+Z) North Facade & South Facade windows + pedimented entrance portal
  for (let i = -4; i <= 4; i++) {
    const wx = i * 0.34;
    if (i === 0) {
      // Grand central Chestnut St Georgian doorcase: paired fluted pilasters, arched transom fanlight & triangular pediment
      mainTrim.push(box(0.50, 0.50, 0.065, 0, mainBaseY + 0.27, MAIN_D / 2 + 0.028));
      for (const px of [-0.20, 0.20]) {
        mainTrim.push(box(0.068, 0.48, 0.088, px, mainBaseY + 0.26, MAIN_D / 2 + 0.040));
      }
      // Molded triangular Georgian door pediment
      const pedPts: Plan[] = [
        [-0.29, 0],
        [0.29, 0],
        [0, 0.14],
      ];
      mainTrim.push(relief(pedPts, 0.095).translate(0, mainBaseY + 0.51, MAIN_D / 2 + 0.005));
      // Recessed double door + semicircular fanlight transom with radial muntin spokes
      mainWindows.push(box(0.24, 0.34, 0.08, 0, mainBaseY + 0.21, MAIN_D / 2 + 0.035));
      mainTrim.push(box(0.26, 0.016, 0.086, 0, mainBaseY + 0.34, MAIN_D / 2 + 0.040));
      mainTrim.push(box(0.016, 0.34, 0.086, 0, mainBaseY + 0.21, MAIN_D / 2 + 0.040));
      for (let r = 1; r <= 3; r++) {
        const a = (r / 4) * Math.PI;
        mainTrim.push(
          bar(
            [0, mainBaseY + 0.34, MAIN_D / 2 + 0.072],
            [Math.cos(a) * 0.11, mainBaseY + 0.34 + Math.sin(a) * 0.11, MAIN_D / 2 + 0.072],
            0.008,
            0.010,
          ),
        );
      }
      // 2nd floor central arched Georgian window above main portal
      pushGeorgianWindow(mainWindows, mainTrim, mainMarble, 0, mainBaseY + 0.82, MAIN_D / 2, 1, 0.21, 0.31);
    } else {
      for (const fy of [mainBaseY + 0.31, mainBaseY + 0.81]) {
        pushGeorgianWindow(mainWindows, mainTrim, mainMarble, wx, fy, MAIN_D / 2, 1);
      }
    }
    // South Independence Square (-Z) facade windows flanking the projecting central brick stair tower
    if (Math.abs(i) >= 2) {
      for (const fy of [mainBaseY + 0.31, mainBaseY + 0.81]) {
        pushGeorgianWindow(mainWindows, mainTrim, mainMarble, wx, fy, -MAIN_D / 2, -1);
      }
    }
  }
  // End-wall upper windows on East & West flanks of main hall
  for (const sx of [-1, 1]) {
    for (const wz of [-0.30, 0.30]) {
      mainWindows.push(box(0.03, 0.24, 0.16, sx * (MAIN_W / 2 + 0.01), mainBaseY + 0.81, wz));
      mainMarble.push(box(0.045, 0.045, 0.20, sx * (MAIN_W / 2 + 0.015), mainBaseY + 0.95, wz));
    }
  }

  // Main hipped slate roof + openwork white wooden widow's walk balustrade + 2 corbeled brick chimneys with clay pots
  mainRoof.push(hippedGeorgianRoof(MAIN_W + 0.14, MAIN_D + 0.14, mainTopY + 0.05, 0.44, MAIN_W * 0.58));
  const walkY = mainTopY + 0.49;
  const walkW = MAIN_W * 0.56;
  const walkD = 0.48;
  // Openwork widow's walk rails, corner urn posts & slender vertical balusters
  mainTrim.push(box(walkW, 0.022, 0.026, 0, walkY + 0.09, walkD / 2));
  mainTrim.push(box(walkW, 0.022, 0.026, 0, walkY + 0.09, -walkD / 2));
  mainTrim.push(box(0.026, 0.022, walkD, -walkW / 2, walkY + 0.09, 0));
  mainTrim.push(box(0.026, 0.022, walkD, walkW / 2, walkY + 0.09, 0));
  mainTrim.push(box(walkW, 0.024, walkD, 0, walkY + 0.012, 0));
  for (let b = 0; b <= 14; b++) {
    const bx = -walkW / 2 + (b / 14) * walkW;
    const isPost = b === 0 || b === 7 || b === 14;
    const bw = isPost ? 0.036 : 0.012;
    const bh = isPost ? 0.125 : 0.085;
    mainTrim.push(box(bw, bh, bw, bx, walkY + bh / 2, walkD / 2));
    mainTrim.push(box(bw, bh, bw, bx, walkY + bh / 2, -walkD / 2));
  }
  for (let b = 1; b < 4; b++) {
    const bz = -walkD / 2 + (b / 4) * walkD;
    mainTrim.push(box(0.012, 0.085, 0.012, -walkW / 2, walkY + 0.042, bz));
    mainTrim.push(box(0.012, 0.085, 0.012, walkW / 2, walkY + 0.042, bz));
  }
  // Twin tall paneled corbeled brick end chimneys with clay flue pots
  for (const sx of [-1.24, 1.24]) {
    mainBrick.push(box(0.22, 0.72, 0.30, sx, mainTopY + 0.34, 0));
    mainBrick.push(box(0.26, 0.055, 0.34, sx, mainTopY + 0.68, 0));
    mainMarble.push(box(0.28, 0.035, 0.36, sx, mainTopY + 0.725, 0));
    for (const pz of [-0.075, 0.075]) {
      mainBrick.push(cylinder(0.026, 0.022, 0.065, sx, mainTopY + 0.74, pz, 8));
    }
  }

  add('c02-central-georgian-brick-hall', mainBrick, georgianBrick, 'structure', [0, 0.12, 0]);
  add('c02-marble-belt-courses-and-keystones', mainMarble, marbleBelt, 'facade', [0, 0.15, 0]);
  add('c03-georgian-white-cornices-and-walk', mainTrim, trimWhite, 'facade', [0, 0.24, 0]);
  add('c04-main-hipped-slate-roof', mainRoof, slateRoof, 'crown', [0, 0.65, 0]);

  // ── 3. South Stair Tower, Monumental Palladian Window & 1828 Strickland Steeple (51.4 m / 5.14 u) ──
  const towerBrick: Batch = [];
  const towerMarble: Batch = [];
  const steepleWhite: Batch = [];
  const clockGeos: Batch = [];
  const bellGeos: Batch = [];
  const steepleRoof: Batch = [];
  const finialGeos: Batch = [];

  const towZ = -0.80;
  const towW = 0.98;
  const brickTowH = 2.08;
  towerBrick.push(box(towW, brickTowH, 0.96, 0, mainBaseY + brickTowH / 2, towZ));
  // Belt courses & corner quoins wrapping the brick stair tower
  towerMarble.push(box(towW + 0.055, 0.06, 1.02, 0, mainBaseY + 0.56, towZ));
  towerMarble.push(box(towW + 0.055, 0.06, 1.02, 0, mainBaseY + 1.24, towZ));
  for (const sx of [-1, 1]) {
    pushCornerQuoins(towerMarble, sx * (towW / 2 - 0.01), towZ - 0.47, mainBaseY + 0.10, brickTowH - 0.14, 16);
  }
  // White dentil brick-tower cornice & openwork rooftop balustrade with corner urns at y = 2.18
  const towTopY = mainBaseY + brickTowH;
  steepleWhite.push(box(towW + 0.16, 0.085, 1.12, 0, towTopY + 0.02, towZ));
  const balR = towW / 2 + 0.02;
  steepleWhite.push(box(balR * 2, 0.024, 0.032, 0, towTopY + 0.16, towZ + balR));
  steepleWhite.push(box(balR * 2, 0.024, 0.032, 0, towTopY + 0.16, towZ - balR));
  steepleWhite.push(box(0.032, 0.024, balR * 2, -balR, towTopY + 0.16, towZ));
  steepleWhite.push(box(0.032, 0.024, balR * 2, balR, towTopY + 0.16, towZ));
  for (let b = 0; b <= 6; b++) {
    const off = -balR + (b / 6) * (balR * 2);
    const isCorner = b === 0 || b === 6;
    const bw = isCorner ? 0.052 : 0.016;
    steepleWhite.push(box(bw, 0.12, bw, off, towTopY + 0.10, towZ - balR));
    steepleWhite.push(box(bw, 0.12, bw, off, towTopY + 0.10, towZ + balR));
    if (!isCorner) {
      steepleWhite.push(box(bw, 0.12, bw, -balR, towTopY + 0.10, towZ + off));
      steepleWhite.push(box(bw, 0.12, bw, balR, towTopY + 0.10, towZ + off));
    } else {
      // Corner sculpted wooden urn finials
      steepleWhite.push(sphere(0.034, off, towTopY + 0.21, towZ - balR, 10, 8));
      steepleWhite.push(sphere(0.034, off, towTopY + 0.21, towZ + balR, 10, 8));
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
  pushGeorgianWindow(mainWindows, steepleWhite, towerMarble, 0, mainBaseY + 1.66, towZ - 0.48, -1, 0.20, 0.28);
  // South stair-tower arched doorway below Palladian window
  mainWindows.push(box(0.28, 0.36, 0.05, 0, mainBaseY + 0.26, palZ));
  steepleWhite.push(box(0.38, 0.045, 0.08, 0, mainBaseY + 0.46, palZ - 0.012));
  add('c05-stair-tower-marble-quoins', towerMarble, marbleBelt, 'facade', [0, 0.20, -0.35]);

  // STAGE 2: White Wooden Square Clock Stage (1828 William Strickland design, y = 2.24 -> 3.04)
  const clkY0 = towTopY + 0.06;
  const clkH = 0.78;
  const clkW = 0.74;
  steepleWhite.push(box(clkW, clkH, clkW, 0, clkY0 + clkH / 2, towZ));
  // Paired corner pilasters + cornice + 4 triangular pediments + 4 copper-rimmed clock dials with golden hands!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      steepleWhite.push(box(0.075, clkH, 0.075, sx * (clkW / 2 - 0.01), clkY0 + clkH / 2, towZ + sz * (clkW / 2 - 0.01)));
    }
  }
  steepleWhite.push(box(clkW + 0.14, 0.075, clkW + 0.14, 0, clkY0 + clkH + 0.02, towZ));
  const clkY = clkY0 + clkH * 0.54;
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const dx = Math.sin(a) * (clkW / 2 + 0.015);
    const dz = Math.cos(a) * (clkW / 2 + 0.015);
    // Triangular clock pediment on each face
    const cPed: Plan[] = [
      [-0.36, 0],
      [0.36, 0],
      [0, 0.12],
    ];
    steepleWhite.push(
      relief(cPed, 0.05)
        .translate(0, 0, -0.025)
        .rotateY(a)
        .translate(Math.sin(a) * (clkW / 2 + 0.03), clkY0 + clkH + 0.05, towZ + Math.cos(a) * (clkW / 2 + 0.03)),
    );
    // Dark circular clock face + golden outer bezel rim + 12 golden hour ticks + sculpted hour & minute hands!
    const dial = cylinder(0.165, 0.165, 0.028, 0, 0, 0, 24)
      .rotateX(Math.PI / 2)
      .rotateY(a)
      .translate(dx, clkY, towZ + dz);
    clockGeos.push(dial);
    const bezel = cylinder(0.18, 0.18, 0.016, 0, 0, 0, 24)
      .rotateX(Math.PI / 2)
      .rotateY(a)
      .translate(dx * 0.99, clkY, towZ + dz * 0.99);
    finialGeos.push(bezel);
    const boss = cylinder(0.024, 0.024, 0.038, 0, 0, 0, 10)
      .rotateX(Math.PI / 2)
      .rotateY(a)
      .translate(dx * 1.03, clkY, towZ + dz * 1.03);
    finialGeos.push(boss);
    // Sculpted golden clock hands (hour hand & minute hand)
    finialGeos.push(
      new THREE.BoxGeometry(0.014, 0.115, 0.012)
        .translate(0, 0.048, 0.022)
        .rotateZ(-0.55)
        .rotateY(a)
        .translate(dx, clkY, towZ + dz),
    );
    finialGeos.push(
      new THREE.BoxGeometry(0.016, 0.082, 0.012)
        .translate(0, 0.034, 0.024)
        .rotateZ(0.85)
        .rotateY(a)
        .translate(dx, clkY, towZ + dz),
    );
  }

  // STAGE 3: Open Octagonal Wooden Belfry Drum with Hanging Bronze Liberty Bell (y = 3.08 -> 3.70)
  const belfryY0 = clkY0 + clkH + 0.06;
  const belfryH = 0.62;
  // Lower octagonal paneled parapet & upper octagonal entablature leaving the bell chamber OPEN to view!
  steepleWhite.push(cylinder(0.34, 0.34, 0.16, 0, belfryY0, towZ, 8));
  steepleWhite.push(cylinder(0.38, 0.36, 0.075, 0, belfryY0 + belfryH, towZ, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    // Paired octagonal classical columns around the open bell chamber
    steepleWhite.push(cylinder(0.026, 0.022, belfryH, Math.cos(a) * 0.32, belfryY0, towZ + Math.sin(a) * 0.32, 10));
    steepleWhite.push(cylinder(0.034, 0.030, 0.035, Math.cos(a) * 0.32, belfryY0 + belfryH - 0.035, towZ + Math.sin(a) * 0.32, 10));
  }
  // Sculpted Bronze Liberty Bell hanging from timber headstock yoke right inside the open octagonal belfry!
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
  bellGeos.push(lathe(bellProfile, 0, belfryY0 + 0.21, towZ, 16));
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
  // Octagonal lantern collar + slender tapering spire + gilded sphere & weathervane arrow
  steepleWhite.push(cylinder(0.15, 0.145, 0.14, 0, spireBaseY, towZ, 8));
  steepleWhite.push(cylinder(0.165, 0.16, 0.032, 0, spireBaseY + 0.14, towZ, 8));
  steepleWhite.push(cylinder(0.125, 0.022, spireH - 0.34, 0, spireBaseY + 0.16, towZ, 8));
  finialGeos.push(sphere(0.044, 0, TOTAL_H - 0.18, towZ, 12, 10));
  finialGeos.push(bar([0, TOTAL_H - 0.18, towZ], [0, TOTAL_H, towZ], 0.012, 0.012));
  // Cardinal cross-arms & weathervane arrow banner
  finialGeos.push(bar([-0.09, TOTAL_H - 0.06, towZ], [0.10, TOTAL_H - 0.06, towZ], 0.012, 0.014));
  finialGeos.push(bar([0, TOTAL_H - 0.095, towZ - 0.06], [0, TOTAL_H - 0.095, towZ + 0.06], 0.008, 0.008));

  add('c05-south-brick-stair-tower', towerBrick, georgianBrick, 'structure', [0, 0.25, -0.35]);
  add('c06-strickland-clock-tower-and-belfry', steepleWhite, trimWhite, 'crown', [0, 0.95, -0.35]);
  add('c06-four-clock-dials-and-louvers', clockGeos, copperClock, 'facade', [0, 0.98, -0.35], 'dark');
  add('c06-belfry-liberty-bell', bellGeos, bronzeBell, 'crown', [0, 1.05, -0.35], 'accent');
  add('c07-cupola-roof-and-spire', steepleRoof, slateRoof, 'crown', [0, 1.25, -0.35]);
  add('c07-gilded-weathervane-finial', finialGeos, goldAccent, 'crown', [0, 1.55, -0.35], 'accent');

  // ── 4. True 5-Arch Semicircular Brick Arcades (`frameWithHole`) & Flanking Georgian Wings ──
  const wingBrick: Batch = [];
  const wingTrim: Batch = [];
  const wingMarble: Batch = [];
  const wingRoof: Batch = [];

  for (const sx of [-1, 1]) {
    const arcX0 = sx * 1.63;
    const arcX1 = sx * 2.75;
    const arcMidX = (arcX0 + arcX1) * 0.5;
    const arcLen = Math.abs(arcX1 - arcX0);
    const arcD = 0.62;
    const arcH = 0.54;
    const bayW = arcLen / 5;

    // 5 true semicircular brick arches along BOTH North (+Z) & South (-Z) faces of each covered arcade!
    for (let b = 0; b < 5; b++) {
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
        // Crisp white marble keystone at the crown of every semicircular arcade arch!
        const keyZ = zOff > 0.10 ? zOff + 0.115 : zOff - 0.005;
        wingMarble.push(box(0.042, 0.068, 0.024, bx, mainBaseY + 0.26 + bayW * 0.34, keyZ));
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

    // 5-bay sash windows with muntin grids & marble keystones on North & South faces of each wing
    for (let b = -2; b <= 2; b++) {
      const wx = wingX + b * 0.28;
      for (const fy of [mainBaseY + 0.25, mainBaseY + 0.65]) {
        pushGeorgianWindow(mainWindows, wingTrim, wingMarble, wx, fy, 0.08 + wingD / 2, 1, 0.14, 0.21);
        pushGeorgianWindow(mainWindows, wingTrim, wingMarble, wx, fy, 0.08 - wingD / 2, -1, 0.14, 0.21);
      }
    }
  }

  add('c08-flanking-wings-and-five-arch-arcades', wingBrick, georgianBrick, 'structure', [0, 0.12, 0]);
  add('c08-wing-marble-keystones-and-quoins', wingMarble, marbleBelt, 'facade', [0, 0.15, 0]);
  add('c08-wing-cornices', wingTrim, trimWhite, 'facade', [0, 0.18, 0]);
  add('c08-wing-and-arcade-slate-roofs', wingRoof, slateRoof, 'crown', [0, 0.55, 0]);

  ctx.registerNightGlow(windowGlass, 0xffd28a, 1.05, 0.06);
  add('c03-georgian-sash-and-palladian-windows', mainWindows, windowGlass, 'facade', [0, 0.20, 0], 'glazing');
}
