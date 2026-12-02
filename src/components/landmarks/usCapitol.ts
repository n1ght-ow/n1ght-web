import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, lathe, relief, shape, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 37. UNITED STATES CAPITOL (美国国会大厦)
 * Official Architect of the Capitol (AOC) published dimensions:
 * - Total North-South length: 751 ft 4 in (229.0 m)
 * - Maximum East-West width: 350 ft (106.7 m)
 * - Total height (East Front Plaza to top of Statue of Freedom): 288 ft (87.8 m)
 * - Cast-iron dome exterior diameter: 135 ft (41.1 m), 36 fluted peristyle columns with
 *   balustraded deck, 36 attic console brackets & arched windows, 36 cupola ribs with bosses,
 *   12-column tholos lantern, 19.5 ft bronze Statue of Freedom (crested helmet, shield, sword)
 * - East Front (3 pedimented Corinthian porticos with sculpted tympanum bas-reliefs) &
 *   West Front (Olmsted marble terrace with arched loggia, balustrades, urns & sweeping stairs)
 * - Alternating triangular & segmental window pediments with 3D sash muntin grids & dentil cornices.
 * Scale: 229.0 m = 10.0 world units (UNIT = 10 / 229 ≈ 0.043668).
 */
const UNIT = 10.0 / 229.0;
const TOTAL_LEN = 229.0 * UNIT; // 10.00
const DOME_TOP_Y = 87.8 * UNIT; // 3.834
const PLAZA_Y = 0.22;

type Batch = THREE.BufferGeometry[];

function addCorinthianColumn(
  x: number,
  y0: number,
  y1: number,
  z: number,
  r: number,
  out: Batch,
) {
  const h = y1 - y0;
  // Plinth + Attic torus base + fluted tapered shaft + Corinthian acanthus bell + abacus
  out.push(
    box(r * 2.75, 0.020, r * 2.75, x, y0 + 0.010, z),
    cylinder(r * 1.24, r * 1.06, 0.018, x, y0 + 0.020, z, 12),
    cylinder(r, r * 0.87, h - 0.075, x, y0 + 0.036, z, 16),
    cylinder(r * 0.90, r * 1.16, 0.018, x, y1 - 0.052, z, 12),
    cylinder(r * 1.04, r * 1.38, 0.026, x, y1 - 0.036, z, 12),
    box(r * 2.85, 0.016, r * 2.85, x, y1 - 0.008, z),
  );
}

function addPedimentPortico(
  cx: number,
  yBase: number,
  yRoof: number,
  zFront: number,
  dirZ: 1 | -1,
  width: number,
  depth: number,
  colCount: number,
  pedimentRise: number,
  marbleOut: Batch,
  trimOut: Batch,
  stepsOut: Batch,
) {
  const zBack = zFront - dirZ * depth;
  const colY0 = yBase + 0.28;
  const entablatureY = yRoof;
  // Rusticated basement plinth under portico with recessed carriage arches
  marbleOut.push(box(width, 0.28, depth, cx, yBase + 0.14, (zFront + zBack) / 2));

  // Front Corinthian colonnade + return columns
  for (let i = 0; i < colCount; i++) {
    const x = cx - width / 2 + 0.10 + (i / (colCount - 1)) * (width - 0.20);
    addCorinthianColumn(x, colY0, entablatureY - 0.11, zFront - dirZ * 0.08, 0.032, trimOut);
  }
  for (const sx of [-1, 1]) {
    const rx = cx + sx * (width / 2 - 0.10);
    addCorinthianColumn(rx, colY0, entablatureY - 0.11, zFront - dirZ * (depth * 0.52), 0.032, trimOut);
  }
  // Stepped classical entablature (architrave + frieze + dentil cornice)
  trimOut.push(
    box(width + 0.06, 0.065, depth + 0.06, cx, entablatureY - 0.075, (zFront + zBack) / 2),
    box(width + 0.12, 0.048, depth + 0.12, cx, entablatureY - 0.022, (zFront + zBack) / 2),
  );

  // Recessed triangular tympanum + bold raking cornice + sculpted classical pediment relief figures
  const pedShape: Plan[] = [
    [-width / 2 - 0.05, 0],
    [width / 2 + 0.05, 0],
    [0, pedimentRise],
  ];
  const zExtrudeStart = dirZ === 1 ? zBack : zFront;
  marbleOut.push(relief(pedShape, depth).translate(cx, entablatureY + 0.01, zExtrudeStart));

  const faceZ = zFront + dirZ * 0.04;
  trimOut.push(
    bar([cx - width / 2 - 0.08, entablatureY + 0.01, faceZ], [cx, entablatureY + pedimentRise + 0.03, faceZ], 0.040, 0.048),
    bar([cx + width / 2 + 0.08, entablatureY + 0.01, faceZ], [cx, entablatureY + pedimentRise + 0.03, faceZ], 0.040, 0.048),
    box(width + 0.16, 0.034, 0.056, cx, entablatureY + 0.01, faceZ),
  );
  // Sculpted neoclassical bas-relief figures arrayed across the pediment tympanum (tall central figure tapering toward corners)
  const figCount = 7;
  for (let f = 0; f < figCount; f++) {
    const u = (f / (figCount - 1)) * 2 - 1; // -1..1
    const fx = cx + u * (width * 0.34);
    const maxH = (1 - Math.abs(u) * 0.78) * (pedimentRise * 0.70);
    const ry = entablatureY + 0.027;
    const rz = zFront + dirZ * 0.010;
    const lean = u * 0.037;
    const drape: Plan[] = [
      [-0.045, 0], [0.04, 0], [0.019 + lean, maxH * 0.39], [0.028 + lean, maxH * 0.68],
      [lean, maxH * 0.77], [-0.024 + lean, maxH * 0.64], [-0.016 + lean, maxH * 0.36],
    ];
    trimOut.push(
      relief(drape, 0.022).translate(fx, ry, rz - 0.011),
      sphere(0.018, fx + lean, ry + maxH * 0.80, rz, 8, 6),
      bar([fx - 0.034, ry + maxH * 0.30, rz], [fx + lean, ry + maxH * 0.64, rz + dirZ * 0.012], 0.013),
    );
  }

  // Ceremonial front steps + cheek walls topped with classic stone sculpture pedestals
  const stepCount = 10;
  const stairRun = 0.44;
  for (let s = 0; s < stepCount; s++) {
    const sh = ((s + 1) / stepCount) * 0.28;
    const sz = zFront + dirZ * (stairRun - (s + 0.5) * (stairRun / stepCount));
    stepsOut.push(box(width * 0.84, sh, stairRun / stepCount + 0.006, cx, yBase + sh / 2, sz));
  }
  for (const sx of [-1, 1]) {
    const px = cx + sx * (width * 0.45);
    stepsOut.push(
      box(0.09, 0.30, stairRun + 0.08, px, yBase + 0.15, zFront + dirZ * (stairRun / 2)),
      box(0.14, 0.10, 0.14, px, yBase + 0.33, zFront + dirZ * (stairRun + 0.01)),
    );
  }
}

export function buildUsCapitol(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xeeeae1, 0.70, 0.0, 'marble');
  const domeIron = stone(ctx, 0xf3f1eb, 0.52, 0.12, 'plaster');
  const sandstone = stone(ctx, 0xe4dfd4, 0.76, 0.0, 'sandstone');
  const graniteBase = stone(ctx, 0xcbc7be, 0.84, 0.0, 'masonry');
  const roofSlate = stone(ctx, 0x5f686c, 0.76, 0.06, 'masonry');
  const bronze = stone(ctx, 0x3b443e, 0.40, 0.74, 'bronze');
  const recessDark = stone(ctx, 0x32363a, 0.86, 0.0, 'masonry');
  const glass = ctx.registerNightGlow(stone(ctx, 0x2c3742, 0.16, 0.12, 'architecturalGlass'), 0xffd592, 0.95, 0.04);

  const add = (
    id: string,
    parts: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    lift: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, parts, layer, lift, appearance);
    if (mesh) mesh.name = `us-capitol:${id}`;
    return mesh;
  };

  // 1. WEST FRONT OLMSTED MARBLE TERRACE (with arched retaining loggia, urns & stairs) & EAST PLAZA APRON
  const terraceBase: Batch = [
    box(TOTAL_LEN + 0.7, PLAZA_Y, 2.35, 0, PLAZA_Y / 2, 1.05),
    box(TOTAL_LEN + 0.5, PLAZA_Y, 2.55, 0, PLAZA_Y / 2, -1.18),
  ];
  const westStairs: Batch = [];
  const westArches: Batch = [];
  for (const sx of [-1, 1]) {
    for (let s = 0; s < 8; s++) {
      const sh = ((s + 1) / 8) * PLAZA_Y;
      westStairs.push(box(0.56, sh, 0.06, sx * 2.15, sh / 2, -2.86 + s * 0.055));
    }
    westStairs.push(
      box(2.05, 0.075, 0.045, sx * 3.5, PLAZA_Y + 0.038, -2.42),
      // Classic sculpted marble balustrade urn piers on the Olmsted terrace
      box(0.11, 0.14, 0.11, sx * 2.48, PLAZA_Y + 0.07, -2.86),
      sphere(0.042, sx * 2.48, PLAZA_Y + 0.17, -2.86, 8, 6),
      box(0.11, 0.14, 0.11, sx * 1.82, PLAZA_Y + 0.07, -2.86),
      sphere(0.042, sx * 1.82, PLAZA_Y + 0.17, -2.86, 8, 6),
    );
  }
  westStairs.push(box(4.7, 0.075, 0.045, 0, PLAZA_Y + 0.038, -2.84));
  // Recessed basement grotto arches along the central West Terrace retaining wall.
  const wall = shape([[-2.40, 0], [2.40, 0], [2.40, PLAZA_Y], [-2.40, PLAZA_Y]]);
  for (let a = -4; a <= 4; a++) {
    const x = a * 0.34;
    const hole = new THREE.Path();
    hole.moveTo(x - 0.091, 0.026);
    hole.lineTo(x - 0.091, 0.085);
    hole.absarc(x, 0.085, 0.091, Math.PI, 0, true);
    hole.lineTo(x + 0.091, 0.026);
    hole.closePath();
    wall.holes.push(hole);
    westArches.push(box(0.20, 0.175, 0.03, x, 0.10, -2.75));
  }
  terraceBase.push(new THREE.ExtrudeGeometry(wall, { depth: 0.11, bevelEnabled: false }).translate(0, 0, -2.89));
  terraceBase.push(box(4.8, 0.042, 0.63, 0, PLAZA_Y - 0.021, -2.56));
  add('c01-terrace-and-plaza', terraceBase, graniteBase, 'foundation', [0, -0.35, 0]);
  add('c01-west-terrace-stairs', westStairs, marble, 'foundation', [0, -0.25, 0]);
  add('c01-west-terrace-arches', westArches, recessDark, 'foundation', [0, -0.25, 0], 'dark');

  // 2. MAIN BUILDING MASSING: CENTRAL BLOCK + CONNECTING CORRIDORS + HOUSE & SENATE WINGS
  const corniceY = PLAZA_Y + 0.96;
  const centralW = 3.55;
  const centralD = 1.92;
  const wingW = 2.30;
  const wingD = 3.24;
  const wingCenterX = TOTAL_LEN / 2 - wingW / 2; // 3.85

  const mainMasonry: Batch = [
    box(centralW, corniceY - PLAZA_Y, centralD, 0, (PLAZA_Y + corniceY) / 2, 0),
    box(1.10, corniceY - PLAZA_Y - 0.04, 1.38, -2.28, (PLAZA_Y + corniceY - 0.04) / 2, 0),
    box(1.10, corniceY - PLAZA_Y - 0.04, 1.38, 2.28, (PLAZA_Y + corniceY - 0.04) / 2, 0),
  ];
  const wingMasonry: Batch = [
    box(wingW, corniceY - PLAZA_Y, wingD, -wingCenterX, (PLAZA_Y + corniceY) / 2, 0),
    box(wingW, corniceY - PLAZA_Y, wingD, wingCenterX, (PLAZA_Y + corniceY) / 2, 0),
    box(1.96, corniceY - PLAZA_Y, 0.44, 0, (PLAZA_Y + corniceY) / 2, -centralD / 2 - 0.22),
  ];

  // Detailed classical windows (3D sash muntin crossbars, alternating triangular & segmental pediments,
  // rusticated basement stringcourse & Corinthian pilasters)
  const windows: Batch = [];
  const trim: Batch = [];
  const addWindowGrid = (x0: number, x1: number, zFace: number, dirZ: 1 | -1, cols: number) => {
    // Rusticated ground-story belt stringcourse separating basement from Piano Nobile
    trim.push(box(Math.abs(x1 - x0) + 0.24, 0.024, 0.036, (x0 + x1) * 0.5, PLAZA_Y + 0.26, zFace + dirZ * 0.015));

    for (let i = 0; i < cols; i++) {
      const wx = THREE.MathUtils.lerp(x0, x1, cols === 1 ? 0.5 : i / (cols - 1));
      const levels: [number, number, number, boolean][] = [
        [PLAZA_Y + 0.13, 0.13, 0.09, false],
        [PLAZA_Y + 0.46, 0.22, 0.115, true], // Piano Nobile tall pedimented window
        [PLAZA_Y + 0.74, 0.13, 0.09, false],
      ];
      for (const [wy, wh, ww, isPianoNobile] of levels) {
        windows.push(box(ww, wh, 0.024, wx, wy, zFace + dirZ * 0.005));
        // Window frame jambs, sill, lintel + 3D sash muntin crossbars!
        trim.push(
          box(ww + 0.04, 0.016, 0.042, wx, wy + wh / 2 + 0.012, zFace + dirZ * 0.016),
          box(ww + 0.036, 0.014, 0.038, wx, wy - wh / 2 - 0.009, zFace + dirZ * 0.014),
          box(0.012, wh, 0.028, wx - ww / 2 - 0.004, wy, zFace + dirZ * 0.012),
          box(0.012, wh, 0.028, wx + ww / 2 + 0.004, wy, zFace + dirZ * 0.012),
          // 3D sash muntins
          box(0.008, wh, 0.018, wx, wy, zFace + dirZ * 0.016),
          box(ww, 0.008, 0.018, wx, wy + wh * 0.14, zFace + dirZ * 0.016),
          box(ww, 0.008, 0.018, wx, wy - wh * 0.18, zFace + dirZ * 0.016),
        );
        // Alternating triangular & segmental classical window pediments above Piano Nobile windows!
        if (isPianoNobile) {
          if (i % 2 === 0) {
            trim.push(
              bar([wx - ww * 0.65, wy + wh / 2 + 0.02, zFace + dirZ * 0.022], [wx, wy + wh / 2 + 0.062, zFace + dirZ * 0.022], 0.016, 0.018),
              bar([wx + ww * 0.65, wy + wh / 2 + 0.02, zFace + dirZ * 0.022], [wx, wy + wh / 2 + 0.062, zFace + dirZ * 0.022], 0.016, 0.018),
            );
          } else {
            trim.push(box(ww + 0.055, 0.024, 0.044, wx, wy + wh / 2 + 0.032, zFace + dirZ * 0.020));
          }
        }
      }
      if (i < cols - 1) {
        const px = wx + (x1 - x0) / Math.max(1, cols - 1) / 2;
        trim.push(
          box(0.038, corniceY - PLAZA_Y - 0.30, 0.034, px, PLAZA_Y + 0.28 + (corniceY - PLAZA_Y - 0.30) / 2, zFace + dirZ * 0.014),
          box(0.052, 0.028, 0.044, px, corniceY - 0.09, zFace + dirZ * 0.018), // pilaster capital
        );
      }
    }
  };

  addWindowGrid(-1.60, -0.78, centralD / 2, 1, 5);
  addWindowGrid(0.78, 1.60, centralD / 2, 1, 5);
  addWindowGrid(-1.60, -1.08, -centralD / 2, -1, 3);
  addWindowGrid(1.08, 1.60, -centralD / 2, -1, 3);
  for (const sx of [-1, 1]) {
    addWindowGrid(sx * 1.92, sx * 2.62, 0.69, 1, 4);
    addWindowGrid(sx * 1.92, sx * 2.62, -0.69, -1, 4);
    addWindowGrid(sx * (wingCenterX - 0.92), sx * (wingCenterX + 0.92), wingD / 2, 1, 9);
    addWindowGrid(sx * (wingCenterX - 0.92), sx * (wingCenterX + 0.92), -wingD / 2, -1, 9);
  }
  for (const sx of [-1, 1]) {
    const endX = sx * (TOTAL_LEN / 2);
    for (let i = 0; i < 10; i++) {
      const wz = THREE.MathUtils.lerp(-wingD / 2 + 0.22, wingD / 2 - 0.22, i / 9);
      addCorinthianColumn(endX + sx * 0.08, PLAZA_Y + 0.28, corniceY - 0.10, wz, 0.026, trim);
      windows.push(
        box(0.026, 0.22, 0.11, endX + sx * 0.005, PLAZA_Y + 0.46, wz),
        box(0.026, 0.13, 0.09, endX + sx * 0.005, PLAZA_Y + 0.74, wz),
      );
    }
    trim.push(box(0.24, 0.11, wingD + 0.08, endX + sx * 0.08, corniceY - 0.05, 0));
  }

  // Roofline entablature cornices, dentil blocks, open-baluster parapets & low pitched roofs
  const roofs: Batch = [
    box(centralW - 0.06, 0.09, centralD - 0.06, 0, corniceY + 0.045, 0),
    box(wingW - 0.08, 0.12, wingD - 0.08, -wingCenterX, corniceY + 0.06, 0),
    box(wingW - 0.08, 0.12, wingD - 0.08, wingCenterX, corniceY + 0.06, 0),
  ];
  trim.push(
    box(centralW + 0.12, 0.08, centralD + 0.12, 0, corniceY - 0.02, 0),
    box(wingW + 0.14, 0.08, wingD + 0.14, -wingCenterX, corniceY - 0.02, 0),
    box(wingW + 0.14, 0.08, wingD + 0.14, wingCenterX, corniceY - 0.02, 0),
  );
  // Wing & central roofline balustrades with corner die-piers & top rail
  for (const wxCenter of [-wingCenterX, wingCenterX]) {
    for (const sz of [-1, 1]) {
      trim.push(
        box(wingW + 0.04, 0.022, 0.042, wxCenter, corniceY + 0.095, sz * (wingD / 2)),
        box(wingW + 0.04, 0.022, 0.042, wxCenter, corniceY + 0.032, sz * (wingD / 2)),
      );
      for (let p = -4; p <= 4; p++) {
        const px = wxCenter + (p / 4) * (wingW * 0.48);
        trim.push(box(p % 2 === 0 ? 0.052 : 0.018, 0.078, 0.044, px, corniceY + 0.064, sz * (wingD / 2)));
      }
    }
  }

  // 3. EAST FRONT MONUMENTAL PORTICOS (Central + House + Senate) & WEST FRONT LOGGIA
  const porticoMarble: Batch = [];
  const porticoTrim: Batch = [];
  const porticoSteps: Batch = [];
  addPedimentPortico(0, PLAZA_Y, corniceY, centralD / 2 + 0.48, 1, 1.48, 0.48, 8, 0.34, porticoMarble, porticoTrim, porticoSteps);
  addPedimentPortico(-wingCenterX, PLAZA_Y, corniceY, wingD / 2 + 0.46, 1, 1.42, 0.46, 8, 0.32, porticoMarble, porticoTrim, porticoSteps);
  addPedimentPortico(wingCenterX, PLAZA_Y, corniceY, wingD / 2 + 0.46, 1, 1.42, 0.46, 8, 0.32, porticoMarble, porticoTrim, porticoSteps);
  addPedimentPortico(0, PLAZA_Y, corniceY, -centralD / 2 - 0.68, -1, 1.38, 0.34, 6, 0.28, porticoMarble, porticoTrim, porticoSteps);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const cx = sx * wingCenterX - 0.72 + (i / 7) * 1.44;
      addCorinthianColumn(cx, PLAZA_Y + 0.28, corniceY - 0.10, -wingD / 2 - 0.18, 0.026, porticoTrim);
    }
    porticoTrim.push(box(1.56, 0.11, 0.26, sx * wingCenterX, corniceY - 0.05, -wingD / 2 - 0.13));
  }

  add('c02-central-block-sandstone', mainMasonry, sandstone, 'structure', [0, 0.25, 0]);
  add('c03-house-senate-wings', wingMasonry, marble, 'structure', [0, 0.25, 0]);
  add('c04-porticos-and-pediments', porticoMarble, marble, 'facade', [0, 0.35, 0.32]);
  add('c04-portico-columns-and-cornices', porticoTrim, marble, 'facade', [0, 0.35, 0.32]);
  add('c04-east-ceremonial-steps', porticoSteps, graniteBase, 'foundation', [0, -0.10, 0.25]);
  add('c05-facade-trim-and-pilasters', trim, marble, 'facade', [0, 0.30, 0]);
  add('c05-recessed-windows', windows, glass, 'facade', [0, 0.30, 0], 'glazing');
  add('c06-wing-roofs', roofs, roofSlate, 'crown', [0, 0.72, 0], 'dark');

  // 4. CAST-IRON CAPITOL DOME (Exterior Ø 41.1m -> R=0.897; total top at 4.054)
  const domeR = (41.1 * UNIT) / 2;
  const domeBaseY = corniceY + 0.04;
  const domeTopY = PLAZA_Y + DOME_TOP_Y;

  const drumParts: Batch = [];
  const domeCols: Batch = [];
  const domeWindows: Batch = [];
  const cupolaParts: Batch = [];
  const cupolaRibs: Batch = [];
  const tholosParts: Batch = [];

  drumParts.push(
    box(domeR * 2.15, 0.16, domeR * 2.15, 0, domeBaseY + 0.08, 0),
    cylinder(domeR * 1.05, domeR * 1.02, 0.14, 0, domeBaseY + 0.14, 0, 48),
  );

  // Peristyle Tier: 36 Corinthian columns + perimeter observation balustrade ring + framed drum windows
  const periY0 = domeBaseY + 0.28;
  const periY1 = periY0 + 0.66;
  drumParts.push(
    cylinder(domeR * 0.83, domeR * 0.83, 0.68, 0, periY0, 0, 48),
    cylinder(domeR * 1.02, domeR * 1.03, 0.095, 0, periY1, 0, 48),
    cylinder(domeR * 1.01, domeR * 1.01, 0.022, 0, periY1 + 0.13, 0, 48), // upper peristyle handrail ring
  );
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const x = Math.cos(a) * (domeR * 0.95);
    const z = Math.sin(a) * (domeR * 0.95);
    addCorinthianColumn(x, periY0, periY1, z, 0.025, domeCols);
    // Balustrade pier post perched atop peristyle cornice directly above each column
    drumParts.push(box(0.028, 0.068, 0.028, Math.cos(a) * (domeR * 0.995), periY1 + 0.11, Math.sin(a) * (domeR * 0.995)));

    const wa = a + Math.PI / 36;
    const wx = Math.cos(wa) * (domeR * 0.838);
    const wz = Math.sin(wa) * (domeR * 0.838);
    domeWindows.push(
      new THREE.BoxGeometry(0.058, 0.34, 0.026).rotateY(-wa + Math.PI / 2).translate(wx, periY0 + 0.34, wz),
    );
    drumParts.push(
      new THREE.BoxGeometry(0.078, 0.020, 0.036).rotateY(-wa + Math.PI / 2).translate(wx, periY0 + 0.52, wz),
      new THREE.BoxGeometry(0.072, 0.016, 0.034).rotateY(-wa + Math.PI / 2).translate(wx, periY0 + 0.16, wz),
    );
  }

  // Attic Story (36 sculpted scrolled console brackets + arched attic windows + cornice ring)
  const atticY0 = periY1 + 0.10;
  const atticY1 = atticY0 + 0.34;
  drumParts.push(
    cylinder(domeR * 0.82, domeR * 0.80, 0.34, 0, atticY0, 0, 48),
    cylinder(domeR * 0.87, domeR * 0.87, 0.06, 0, atticY1 - 0.03, 0, 48),
  );
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const bx = Math.cos(a) * (domeR * 0.832);
    const bz = Math.sin(a) * (domeR * 0.832);
    drumParts.push(
      new THREE.BoxGeometry(0.028, 0.27, 0.072).rotateY(-a + Math.PI / 2).translate(bx, atticY0 + 0.16, bz),
      sphere(0.018, Math.cos(a) * (domeR * 0.86), atticY0 + 0.26, Math.sin(a) * (domeR * 0.86), 6, 5),
    );
    const wa = a + Math.PI / 36;
    domeWindows.push(
      new THREE.BoxGeometry(0.048, 0.17, 0.024)
        .rotateY(-wa + Math.PI / 2)
        .translate(Math.cos(wa) * (domeR * 0.818), atticY0 + 0.16, Math.sin(wa) * (domeR * 0.818)),
    );
  }

  // Ribbed Cast-Iron Cupola Shell + 36 prominent cast-iron ribs + horizontal coffer belt rings
  const cupY0 = atticY1 + 0.02;
  const cupH = 0.72;
  const cupR0 = domeR * 0.79;
  const cupRTop = domeR * 0.22;
  const cupolaProfile: Plan[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const theta = t * (Math.PI * 0.46);
    const r = THREE.MathUtils.lerp(cupRTop, cupR0, Math.cos(theta));
    const y = cupH * Math.pow(Math.sin(theta), 0.92);
    cupolaProfile.push([r, y]);
  }
  cupolaParts.push(lathe(cupolaProfile, 0, cupY0, 0, 48));

  // Subtle concentric cast-iron panel ring bands across cupola ribs
  for (const tBand of [0.22, 0.48, 0.74]) {
    const th = tBand * (Math.PI * 0.46);
    const r = THREE.MathUtils.lerp(cupRTop, cupR0, Math.cos(th)) + 0.012;
    const y = cupY0 + cupH * Math.pow(Math.sin(th), 0.92);
    cupolaRibs.push(cylinder(r, r, 0.018, 0, y, 0, 40));
  }

  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let s = 0; s < 10; s++) {
      const t0 = s / 10;
      const t1 = (s + 1) / 10;
      const pAt = (t: number): Point => {
        const th = t * (Math.PI * 0.46);
        const r = THREE.MathUtils.lerp(cupRTop, cupR0, Math.cos(th)) + 0.015;
        const y = cupY0 + cupH * Math.pow(Math.sin(th), 0.92);
        return [ca * r, y, sa * r];
      };
      cupolaRibs.push(bar(pAt(t0), pAt(t1), 0.020, 0.024));
    }
  }

  // Tholos Lantern (12 Corinthian columns + balustrade + cupola cap + inscribed globe + Statue of Freedom)
  const tholosY0 = cupY0 + cupH - 0.02;
  const tholosH = 0.27;
  const tholosR = domeR * 0.23;
  tholosParts.push(
    cylinder(tholosR * 1.22, tholosR * 1.15, 0.045, 0, tholosY0, 0, 24),
    cylinder(tholosR * 0.68, tholosR * 0.68, tholosH, 0, tholosY0 + 0.04, 0, 20),
    cylinder(tholosR * 1.14, tholosR * 1.18, 0.042, 0, tholosY0 + tholosH + 0.03, 0, 24),
    lathe(
      [[tholosR * 1.06, 0], [tholosR * 0.86, 0.06], [tholosR * 0.45, 0.11], [tholosR * 0.28, 0.14]],
      0,
      tholosY0 + tholosH + 0.07,
      0,
      24,
    ),
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addCorinthianColumn(Math.cos(a) * (tholosR * 0.96), tholosY0 + 0.04, tholosY0 + tholosH + 0.03, Math.sin(a) * (tholosR * 0.96), 0.015, tholosParts);
  }
  domeWindows.push(cylinder(tholosR * 0.72, tholosR * 0.72, tholosH * 0.75, 0, tholosY0 + 0.07, 0, 20));

  // Statue of Freedom Pedestal & Sculpted Bronze Statue of Freedom (crested helmet, draped cloak, shield & sword)
  const statueH = 5.94 * UNIT;
  const statueBaseY = domeTopY - statueH;
  const pedStartY = tholosY0 + tholosH + 0.20;
  tholosParts.push(
    cylinder(0.072, 0.058, Math.max(0.08, statueBaseY - pedStartY), 0, pedStartY, 0, 16),
    sphere(0.054, 0, statueBaseY - 0.02, 0, 12, 8),
  );
  const statueParts: Batch = [
    cylinder(0.038, 0.025, statueH * 0.52, 0, statueBaseY, 0, 12), // Draped robes
    cylinder(0.030, 0.022, statueH * 0.28, 0, statueBaseY + statueH * 0.50, 0, 12), // Torso
    // Outstretched left shield & right resting sword
    box(0.014, statueH * 0.26, 0.032, -0.036, statueBaseY + statueH * 0.34, 0.012),
    bar([0.026, statueBaseY + statueH * 0.56, 0.01], [0.036, statueBaseY + 0.02, 0.02], 0.008, 0.008),
    sphere(0.020, 0, statueBaseY + statueH * 0.82, 0, 10, 8), // Head
    cylinder(0.007, 0.024, statueH * 0.16, 0, statueBaseY + statueH * 0.84, 0, 8), // Crested eagle helmet reaching domeTopY
  ];

  add('c07-dome-drum-and-attic', drumParts, domeIron, 'crown', [0, 1.05, 0]);
  const periMesh = add('c07-dome-36-peristyle-columns', domeCols, domeIron, 'crown', [0, 1.10, 0]);
  if (periMesh) periMesh.userData.columnCount = 36;
  add('c07-dome-glazing', domeWindows, glass, 'crown', [0, 1.12, 0], 'glazing');
  add('c08-cast-iron-cupola', cupolaParts, domeIron, 'crown', [0, 1.48, 0]);
  const ribsMesh = add('c08-cupola-36-ribs', cupolaRibs, domeIron, 'crown', [0, 1.52, 0]);
  if (ribsMesh) ribsMesh.userData.ribCount = 36;
  const tholosMesh = add('c09-tholos-lantern-12-columns', tholosParts, domeIron, 'crown', [0, 1.85, 0]);
  if (tholosMesh) tholosMesh.userData.columnCount = 12;
  add('c10-statue-of-freedom', statueParts, bronze, 'crown', [0, 2.15, 0], 'accent');
}
