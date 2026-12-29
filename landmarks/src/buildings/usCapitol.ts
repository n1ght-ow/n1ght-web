import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, lathe, relief, shape, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 37. UNITED STATES CAPITOL (美国国会大厦)
 * Official Architect of the Capitol (AOC) published dimensions:
 * - Total North-South length: 751 ft 4 in (229.0 m)
 * - Maximum East-West width: 350 ft (106.7 m)
 * - Total height (East Front Plaza to top of Statue of Freedom): 288 ft (87.8 m)
 * - Cast-iron dome exterior diameter: 135 ft 5 in (41.1 m), 36 fluted peristyle columns with
 *   balustraded deck, 36 attic console brackets & arched windows, 36 cupola ribs with bosses,
 *   12-column tholos lantern, 19.5 ft bronze Statue of Freedom (crested helmet, shield, sword)
 * - Dome glazing (AOC "Dome by the Numbers"): 108 windows = 36 peristyle + 36 second story
 *   + 36 domed-cupola oculi, plus 12 windows in the tholos lantern.
 * - East Front (3 pedimented Corinthian porticos: the central 160 ft colonnade has 24 columns
 *   in the historic description, its pediment spans only the central 8 bays; the two wing
 *   porticoes run the full 142 ft 8 in east fronts). Measured against the 2013 AOC east front
 *   photograph the current front row shows ~16 (centre) and ~17 (each wing) engaged columns,
 *   with the pediment occupying only the middle half of each colonnade and a rooftop
 *   balustrade on either side. Basement windows of the East Front are round-arched.
 * - Two small drum cupolas stand on the central-block roof either side of the dome, plus one
 *   lantern cupola behind each wing pediment (visible in the same photograph).
 * - West Front (Olmsted marble terrace with arched loggia, balustrades, urns & sweeping stairs)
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

// Round-headed opening: rectangle + semicircular head, bottom at y=0, extruded towards +z.
// Used for the East Front's arched basement windows and the dome's three tiers of windows.
function archedOpening(w: number, rectH: number, depth: number) {
  const profile = new THREE.Shape();
  profile.moveTo(-w / 2, 0);
  profile.lineTo(w / 2, 0);
  profile.lineTo(w / 2, rectH);
  profile.absarc(0, rectH, w / 2, 0, Math.PI, false);
  profile.lineTo(-w / 2, 0);
  profile.closePath();
  return new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: false, curveSegments: 5 });
}

// Arched opening laid on a facade that faces +z (dirZ=1) or -z (dirZ=-1).
function pushArchedWindow(out: Batch, x: number, y0: number, w: number, rectH: number, zFace: number, dirZ: 1 | -1) {
  const g = archedOpening(w, rectH, 0.020);
  if (dirZ === 1) g.translate(x, y0, zFace + 0.004);
  else g.rotateY(Math.PI).translate(-x, y0, zFace - 0.004);
  out.push(g);
}

// Arched opening on the cylindrical dome tiers; `a` is the polar angle around Y.
function pushRadialArchedWindow(out: Batch, a: number, radius: number, y0: number, w: number, rectH: number, depth = 0.020) {
  out.push(archedOpening(w, rectH, depth).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * radius, y0, Math.sin(a) * radius));
}

function addPedimentPortico(
  cx: number,
  yBase: number,
  yRoof: number,
  zFront: number,
  dirZ: 1 | -1,
  colonnadeWidth: number,
  pedimentWidth: number,
  depth: number,
  colCount: number,
  pedimentRise: number,
  marbleOut: Batch,
  trimOut: Batch,
  stepsOut: Batch,
  stepCount = 16,
  coupledPairs = false,
) {
  const zBack = zFront - dirZ * depth;
  const colY0 = yBase + 0.28;
  const entablatureY = yRoof;
  const colR = 0.030;
  // Rusticated basement plinth under the portico
  marbleOut.push(box(colonnadeWidth, 0.28, depth, cx, yBase + 0.14, (zFront + zBack) / 2));

  // Full-width front colonnade (the AOC east front actually carries ~16/17 columns across the
  // whole block front, not just under the pediment) + deep return columns at both ends.
  const frontSpan = colonnadeWidth - 0.20;
  if (coupledPairs) {
    // West Front: Roose's Companion and Guide to Washington (1880s) describes the recessed
    // central portico as a 100 ft colonnade of ten columns, "eight of which are coupled".
    // Four doubled columns sit at the two ends + two inner bays, with two single columns between.
    const coupledLayout = [0, 0.065, 0.19, 0.36, 0.425, 0.575, 0.64, 0.81, 0.935, 1];
    for (let i = 0; i < coupledLayout.length; i++) {
      const x = cx - frontSpan / 2 + coupledLayout[i] * frontSpan;
      addCorinthianColumn(x, colY0, entablatureY - 0.11, zFront - dirZ * 0.08, colR, trimOut);
    }
  } else {
    for (let i = 0; i < colCount; i++) {
      const x = cx - frontSpan / 2 + (i / (colCount - 1)) * frontSpan;
      addCorinthianColumn(x, colY0, entablatureY - 0.11, zFront - dirZ * 0.08, colR, trimOut);
    }
  }
  for (const sx of [-1, 1]) {
    const rx = cx + sx * (colonnadeWidth / 2 - 0.10);
    addCorinthianColumn(rx, colY0, entablatureY - 0.11, zFront - dirZ * (depth * 0.42), colR, trimOut);
    addCorinthianColumn(rx, colY0, entablatureY - 0.11, zFront - dirZ * (depth * 0.82), colR, trimOut);
  }
  // Stepped classical entablature running the full colonnade width (architrave + frieze + dentil cornice)
  trimOut.push(
    box(colonnadeWidth + 0.06, 0.065, depth + 0.06, cx, entablatureY - 0.075, (zFront + zBack) / 2),
    box(colonnadeWidth + 0.12, 0.048, depth + 0.12, cx, entablatureY - 0.022, (zFront + zBack) / 2),
  );

  // Recessed triangular tympanum + bold raking cornice. Only the central part of the colonnade
  // carries the pediment; the wings of the portico roof keep an open stone balustrade.
  const pedShape: Plan[] = [
    [-pedimentWidth / 2 - 0.05, 0],
    [pedimentWidth / 2 + 0.05, 0],
    [0, pedimentRise],
  ];
  const zExtrudeStart = dirZ === 1 ? zBack : zFront;
  marbleOut.push(relief(pedShape, depth).translate(cx, entablatureY + 0.01, zExtrudeStart));

  const faceZ = zFront + dirZ * 0.04;
  trimOut.push(
    bar([cx - pedimentWidth / 2 - 0.08, entablatureY + 0.01, faceZ], [cx, entablatureY + pedimentRise + 0.03, faceZ], 0.040, 0.048),
    bar([cx + pedimentWidth / 2 + 0.08, entablatureY + 0.01, faceZ], [cx, entablatureY + pedimentRise + 0.03, faceZ], 0.040, 0.048),
    box(pedimentWidth + 0.16, 0.034, 0.056, cx, entablatureY + 0.01, faceZ),
  );
  // Sculpted neoclassical bas-relief figures arrayed across the pediment tympanum (tall central figure tapering toward corners)
  const figCount = 9;
  for (let f = 0; f < figCount; f++) {
    const u = (f / (figCount - 1)) * 2 - 1; // -1..1
    const fx = cx + u * (pedimentWidth * 0.34);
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

  // Roof balustrade flanking the pediment (open baluster rails seen either side of every pediment)
  for (const sx of [-1, 1]) {
    const inner = pedimentWidth / 2 + 0.09;
    const outer = colonnadeWidth / 2 + 0.02;
    const len = outer - inner;
    const bx = cx + sx * (inner + len / 2);
    const balZ = zFront - dirZ * 0.10;
    const balBase = entablatureY + 0.002;
    trimOut.push(
      box(len, 0.018, 0.038, bx, balBase + 0.012, balZ),
      box(len, 0.018, 0.038, bx, balBase + 0.108, balZ),
    );
    for (let p = 0; p <= Math.max(2, Math.round(len / 0.055)); p++) {
      const px = bx - len / 2 + (len * p) / Math.max(2, Math.round(len / 0.055));
      trimOut.push(box(p === 0 || p === Math.max(2, Math.round(len / 0.055)) ? 0.040 : 0.016, 0.082, 0.026, px, balBase + 0.062, balZ));
    }
  }

  // Ceremonial front steps + cheek walls topped with classic stone sculpture pedestals
  const stairRun = 0.44;
  const stairW = pedimentWidth * 0.84;
  for (let s = 0; s < stepCount; s++) {
    const sh = ((s + 1) / stepCount) * 0.28;
    const sz = zFront + dirZ * (stairRun - (s + 0.5) * (stairRun / stepCount));
    stepsOut.push(box(stairW, sh, stairRun / stepCount + 0.006, cx, yBase + sh / 2, sz));
  }
  for (const sx of [-1, 1]) {
    const px = cx + sx * (pedimentWidth * 0.45);
    stepsOut.push(
      box(0.075, 0.30, stairRun + 0.08, px, yBase + 0.15, zFront + dirZ * (stairRun / 2)),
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
    box(TOTAL_LEN, PLAZA_Y, 2.35, 0, PLAZA_Y / 2, 1.05),
    box(TOTAL_LEN, PLAZA_Y, 2.55, 0, PLAZA_Y / 2, -1.18),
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
  // Olmsted terrace edge balustrade with urn piers (west front, outer segments either side of the stairs)
  const westBalustrade: Batch = [];
  for (const sx of [-1, 1]) {
    const xa = sx * 1.00;
    const xb = sx * 2.34;
    const lbx = (xa + xb) / 2;
    const llen = Math.abs(xb - xa);
    westBalustrade.push(
      box(llen, 0.020, 0.044, lbx, PLAZA_Y + 0.020, -2.43),
      box(llen, 0.020, 0.044, lbx, PLAZA_Y + 0.112, -2.43),
    );
    for (let p = 1; p < 14; p++) {
      westBalustrade.push(box(0.018, 0.070, 0.026, xa + ((xb - xa) * p) / 14, PLAZA_Y + 0.066, -2.43));
    }
    westBalustrade.push(
      box(0.095, 0.17, 0.095, sx * 2.34, PLAZA_Y + 0.085, -2.43),
      sphere(0.042, sx * 2.34, PLAZA_Y + 0.195, -2.43, 10, 8),
    );
  }
  const westBalustradeMesh = add('c01-west-terrace-balustrade', westBalustrade, marble, 'foundation', [0, -0.25, 0]);
  if (westBalustradeMesh) westBalustradeMesh.userData.balusterCount = 26;

  add('c01-terrace-and-plaza', terraceBase, graniteBase, 'foundation', [0, -0.35, 0]);
  add('c01-west-terrace-stairs', westStairs, marble, 'foundation', [0, -0.25, 0]);
  const westArchesMesh = add('c01-west-terrace-arches', westArches, recessDark, 'foundation', [0, -0.25, 0], 'dark');
  if (westArchesMesh) westArchesMesh.userData.archCount = 9;

  // 2. MAIN BUILDING MASSING: CENTRAL BLOCK + CONNECTING CORRIDORS + HOUSE & SENATE WINGS
  // AOC: main (central) building 352 ft 4 in long, each extension 142 ft 8 in, corridors 44 ft.
  // In the 10-unit model this puts the central block at ~46.9 % of the 229 m length (was 35.5 %).
  const corniceY = PLAZA_Y + 0.96;
  const centralW = 4.69;
  const centralD = 1.92;
  const wingW = 2.055;
  const wingD = 3.24;
  const connectorW = 0.60;
  const connectorCenterX = centralW / 2 + connectorW / 2; // 2.645
  const wingCenterX = TOTAL_LEN / 2 - wingW / 2; // 3.9725

  const mainMasonry: Batch = [
    box(centralW, corniceY - PLAZA_Y, centralD, 0, (PLAZA_Y + corniceY) / 2, 0),
    box(connectorW, corniceY - PLAZA_Y - 0.04, 1.38, -connectorCenterX, (PLAZA_Y + corniceY - 0.04) / 2, 0),
    box(connectorW, corniceY - PLAZA_Y - 0.04, 1.38, connectorCenterX, (PLAZA_Y + corniceY - 0.04) / 2, 0),
  ];
  const wingMasonry: Batch = [
    box(wingW, corniceY - PLAZA_Y, wingD, -wingCenterX, (PLAZA_Y + corniceY) / 2, 0),
    box(wingW, corniceY - PLAZA_Y, wingD, wingCenterX, (PLAZA_Y + corniceY) / 2, 0),
    box(2.40, corniceY - PLAZA_Y, 0.44, 0, (PLAZA_Y + corniceY) / 2, -centralD / 2 - 0.22),
  ];

  // Detailed classical windows (3D sash muntin crossbars, alternating triangular & segmental pediments,
  // rusticated basement stringcourse & Corinthian pilasters)
  const windows: Batch = [];
  const archedWindows: Batch = [];
  const trim: Batch = [];
  let archedBasementCount = 0;
  const addWindowGrid = (x0: number, x1: number, zFace: number, dirZ: 1 | -1, cols: number, archBase = false) => {
    // Rusticated ground-story belt stringcourse separating basement from Piano Nobile
    trim.push(box(Math.abs(x1 - x0) + 0.24, 0.024, 0.036, (x0 + x1) * 0.5, PLAZA_Y + 0.26, zFace + dirZ * 0.015));

    for (let i = 0; i < cols; i++) {
      const wx = THREE.MathUtils.lerp(x0, x1, cols === 1 ? 0.5 : i / (cols - 1));
      const levels: [number, number, number, boolean][] = [
        [PLAZA_Y + 0.13, 0.13, 0.09, false],
        [PLAZA_Y + 0.46, 0.22, 0.115, true], // Piano Nobile tall pedimented window
        [PLAZA_Y + 0.74, 0.13, 0.09, false],
      ];
      for (let li = 0; li < levels.length; li++) {
        const [wy, wh, ww, isPianoNobile] = levels[li];
        if (li === 0 && archBase) {
          // East Front ground story of the 1850s extensions: round-arched basement windows.
          pushArchedWindow(archedWindows, wx, PLAZA_Y + 0.052, 0.086, 0.082, zFace, dirZ);
          archedBasementCount++;
          trim.push(
            box(ww + 0.05, 0.014, 0.040, wx, PLAZA_Y + 0.052, zFace + dirZ * 0.014),
            box(0.011, 0.084, 0.026, wx - ww / 2 - 0.003, PLAZA_Y + 0.10, zFace + dirZ * 0.012),
            box(0.011, 0.084, 0.026, wx + ww / 2 + 0.003, PLAZA_Y + 0.10, zFace + dirZ * 0.012),
          );
          continue;
        }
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

  // Central block: five bays each side of the 160 ft east colonnade (now 4.55 u wide)
  addWindowGrid(-2.16, -1.16, centralD / 2, 1, 5, true);
  addWindowGrid(1.16, 2.16, centralD / 2, 1, 5, true);
  addWindowGrid(-2.16, -1.16, -centralD / 2, -1, 5);
  addWindowGrid(1.16, 2.16, -centralD / 2, -1, 5);
  for (const sx of [-1, 1]) {
    addWindowGrid(sx * (connectorCenterX - connectorW / 2 + 0.07), sx * (connectorCenterX + connectorW / 2 - 0.05), 0.69, 1, 3, true);
    addWindowGrid(sx * (connectorCenterX - connectorW / 2 + 0.07), sx * (connectorCenterX + connectorW / 2 - 0.05), -0.69, -1, 3);
    addWindowGrid(sx * (wingCenterX - 0.92), sx * (wingCenterX + 0.92), wingD / 2, 1, 9, true);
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
  // Wing, central-block and connecting-corridor roofline balustrades with corner die-piers & top rail
  const addParapet = (px: number, width: number, pz: number) => {
    trim.push(
      box(width + 0.04, 0.022, 0.042, px, corniceY + 0.095, pz),
      box(width + 0.04, 0.022, 0.042, px, corniceY + 0.032, pz),
    );
    for (let p = -4; p <= 4; p++) {
      const bx = px + (p / 4) * (width * 0.48);
      trim.push(box(p % 2 === 0 ? 0.052 : 0.018, 0.078, 0.044, bx, corniceY + 0.064, pz));
    }
  };
  for (const wxCenter of [-wingCenterX, wingCenterX]) {
    for (const sz of [-1, 1]) addParapet(wxCenter, wingW, sz * (wingD / 2));
  }
  for (const sz of [-1, 1]) addParapet(0, centralW, sz * (centralD / 2));

  // Small round roof lanterns: two on the central block roof either side of the dome plus one
  // behind each wing pediment (all four clearly visible in the 2013 east front photograph).
  const centerCupola: Batch = [];
  const wingCupola: Batch = [];
  const cupolaWindows: Batch = [];
  const addRoofCupola = (out: Batch, x: number, z: number, r: number, y0: number) => {
    out.push(
      cylinder(r, r, 0.070, x, y0, z, 16),
      cylinder(r * 1.16, r * 1.16, 0.012, x, y0 + 0.070, z, 16),
      cylinder(r * 0.96, r * 0.96, 0.026, x, y0 + 0.082, z, 16),
      lathe(
        [[r * 0.90, 0], [r * 1.16, 0], [r * 1.02, 0.018], [r * 0.66, 0.040], [r * 0.28, 0.054], [0.006, 0.062]],
        x,
        y0 + 0.108,
        z,
        16,
      ),
      sphere(0.010, x, y0 + 0.178, z, 8, 6),
    );
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      cupolaWindows.push(
        new THREE.BoxGeometry(0.034, 0.040, 0.012)
          .rotateY(Math.PI / 2 - a)
          .translate(x + Math.cos(a) * (r * 0.94), y0 + 0.036, z + Math.sin(a) * (r * 0.94)),
      );
    }
  };
  for (const sx of [-1, 1]) addRoofCupola(centerCupola, sx * 1.35, 0.12, 0.100, corniceY + 0.090);
  for (const sx of [-1, 1]) addRoofCupola(wingCupola, sx * wingCenterX, 0.20, 0.092, corniceY + 0.120);

  // 3. EAST FRONT MONUMENTAL PORTICOS (Central + House + Senate) & WEST FRONT LOGGIA
  // Each portico is built as its own mesh trio so the column count, colonnade width and pediment
  // width relationships stay inspectable (and so the east front reads as three separate orders).
  const porticoes: Array<{
    key: string;
    cx: number;
    zFront: number;
    dirZ: 1 | -1;
    colonnadeWidth: number;
    pedimentWidth: number;
    depth: number;
    cols: number;
    rise: number;
    lift: Point;
    coupledPairs?: boolean;
  }> = [
    { key: 'east-center', cx: 0, zFront: centralD / 2 + 0.48, dirZ: 1, colonnadeWidth: 2.13, pedimentWidth: 1.065, depth: 0.48, cols: 16, rise: 0.34, lift: [0, 0.35, 0.32] },
    { key: 'east-wing-north', cx: -wingCenterX, zFront: wingD / 2 + 0.46, dirZ: 1, colonnadeWidth: wingW - 0.14, pedimentWidth: 1.10, depth: 0.46, cols: 17, rise: 0.32, lift: [-0.35, 0.32, 0.32] },
    { key: 'east-wing-south', cx: wingCenterX, zFront: wingD / 2 + 0.46, dirZ: 1, colonnadeWidth: wingW - 0.14, pedimentWidth: 1.10, depth: 0.46, cols: 17, rise: 0.32, lift: [0.35, 0.32, 0.32] },
    { key: 'west-center', cx: 0, zFront: -centralD / 2 - 0.68, dirZ: -1, colonnadeWidth: 1.38, pedimentWidth: 1.10, depth: 0.34, cols: 10, rise: 0.28, lift: [0, 0.35, -0.32], coupledPairs: true },
  ];
  for (const p of porticoes) {
    const pMarble: Batch = [];
    const pTrim: Batch = [];
    const pSteps: Batch = [];
    addPedimentPortico(p.cx, PLAZA_Y, corniceY, p.zFront, p.dirZ, p.colonnadeWidth, p.pedimentWidth, p.depth, p.cols, p.rise, pMarble, pTrim, pSteps, 16, p.coupledPairs === true);
    const bodyMesh = add(`c04-${p.key}-portico-body`, pMarble, marble, 'facade', p.lift);
    const orderMesh = add(`c04-${p.key}-portico-order`, pTrim, marble, 'facade', p.lift);
    const stepMesh = add(`c04-${p.key}-portico-steps`, pSteps, graniteBase, 'foundation', [p.lift[0], -0.10, p.lift[2]]);
    if (orderMesh) {
      orderMesh.userData.frontColumnCount = p.cols;
      orderMesh.userData.colonnadeWidth = p.colonnadeWidth;
      orderMesh.userData.pedimentWidth = p.pedimentWidth;
      orderMesh.userData.cornerReturnColumns = 4;
      if (p.coupledPairs) orderMesh.userData.coupledPairCount = 4;
    }
    if (bodyMesh) {
      bodyMesh.userData.pedimented = true;
      bodyMesh.userData.pedimentWidth = p.pedimentWidth;
      bodyMesh.userData.colonnadeWidth = p.colonnadeWidth;
    }
    if (stepMesh) stepMesh.userData.stepCount = 16;
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const cx = sx * wingCenterX - 0.72 + (i / 7) * 1.44;
      addCorinthianColumn(cx, PLAZA_Y + 0.28, corniceY - 0.10, -wingD / 2 - 0.18, 0.026, trim);
    }
    trim.push(box(1.56, 0.11, 0.26, sx * wingCenterX, corniceY - 0.05, -wingD / 2 - 0.13));
  }

  const centralMesh = add('c02-central-block-sandstone', mainMasonry, sandstone, 'structure', [0, 0.25, 0]);
  if (centralMesh) {
    centralMesh.userData.centralBlockWidth = centralW;
    centralMesh.userData.connectorWidth = connectorW;
    centralMesh.userData.wingWidth = wingW;
    centralMesh.userData.totalLength = TOTAL_LEN;
  }
  add('c03-house-senate-wings', wingMasonry, marble, 'structure', [0, 0.25, 0]);
  add('c05-facade-trim-and-pilasters', trim, marble, 'facade', [0, 0.30, 0]);
  const archedMesh = add('c05-east-front-arched-basement-windows', archedWindows, glass, 'facade', [0, 0.30, 0], 'glazing');
  if (archedMesh) archedMesh.userData.windowCount = archedBasementCount;
  add('c05-recessed-windows', windows, glass, 'facade', [0, 0.30, 0], 'glazing');
  add('c06-wing-roofs', roofs, roofSlate, 'crown', [0, 0.72, 0], 'dark');
  const centerCupolaMesh = add('c06-central-roof-cupolas', centerCupola, marble, 'crown', [0, 0.86, 0]);
  if (centerCupolaMesh) centerCupolaMesh.userData.cupolaCount = 2;
  const wingCupolaMesh = add('c06-wing-roof-cupolas', wingCupola, marble, 'crown', [0, 0.86, 0]);
  if (wingCupolaMesh) wingCupolaMesh.userData.cupolaCount = 2;
  const cupolaWindowMesh = add('c06-roof-cupola-windows', cupolaWindows, glass, 'crown', [0, 0.86, 0], 'glazing');
  if (cupolaWindowMesh) cupolaWindowMesh.userData.windowCount = 32;

  // 4. CAST-IRON CAPITOL DOME (Exterior Ø 41.1m -> R=0.897; total top at 4.054)
  const domeR = (41.1 * UNIT) / 2;
  const domeBaseY = corniceY + 0.04;
  const domeTopY = PLAZA_Y + DOME_TOP_Y;

  const drumParts: Batch = [];
  const domeCols: Batch = [];
  const peristyleGlazing: Batch = [];
  const atticGlazing: Batch = [];
  const cupolaGlazing: Batch = [];
  const tholosGlazing: Batch = [];
  const cupolaParts: Batch = [];
  const cupolaRibs: Batch = [];
  const tholosParts: Batch = [];

  // The drum rests on a stepped circular cast-iron plinth concentric with the peristyle.
  // (East front / dome photographs show concentric rings around the drum, no square podium.)
  // Outer radius stays inside the central-block depth (z ±0.96) so the ring never overhangs.
  drumParts.push(
    cylinder(domeR * 1.055, domeR * 1.045, 0.09, 0, domeBaseY, 0, 48),
    cylinder(domeR * 1.038, domeR * 1.024, 0.10, 0, domeBaseY + 0.06, 0, 48),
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
    // Turned stone balusters between the pier posts (3 per bay => 108 balusters around the deck)
    for (let b = 1; b < 4; b++) {
      const ba = a + (b / 4) * (Math.PI * 2 / 36);
      drumParts.push(box(0.013, 0.070, 0.013, Math.cos(ba) * (domeR * 1.004), periY1 + 0.085, Math.sin(ba) * (domeR * 1.004)));
    }

    const wa = a + Math.PI / 36;
    // 36 tall round-headed peristyle windows (AOC: 36 windows in the peristyle)
    pushRadialArchedWindow(peristyleGlazing, wa, domeR * 0.833, periY0 + 0.105, 0.050, 0.270);
    drumParts.push(
      new THREE.BoxGeometry(0.078, 0.018, 0.030).rotateY(-wa + Math.PI / 2).translate(Math.cos(wa) * domeR * 0.838, periY0 + 0.505, Math.sin(wa) * domeR * 0.838),
      new THREE.BoxGeometry(0.080, 0.016, 0.036).rotateY(-wa + Math.PI / 2).translate(Math.cos(wa) * domeR * 0.838, periY0 + 0.096, Math.sin(wa) * domeR * 0.838),
    );
  }

  // Attic Story (36 sculpted scrolled console brackets + round-headed attic windows + cornice ring)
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
    // 36 "second story" (attic) windows, round-headed too (AOC: 36 windows in second story)
    pushRadialArchedWindow(atticGlazing, wa, domeR * 0.812, atticY0 + 0.072, 0.042, 0.128);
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

  // 36 cast-iron ribs, with 36 round-headed cupola windows (oculi) in the bays between them
  const ocT = 0.18;
  const ocTheta = ocT * (Math.PI * 0.46);
  const ocR = THREE.MathUtils.lerp(cupRTop, cupR0, Math.cos(ocTheta));
  const ocY = cupY0 + cupH * Math.pow(Math.sin(ocTheta), 0.92);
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
    const ocA = a + Math.PI / 36;
    pushRadialArchedWindow(cupolaGlazing, ocA, ocR - 0.006, ocY - 0.040, 0.046, 0.034, 0.024);
  }

  // Tholos Lantern (12 Corinthian columns + 12 windows + balustrade) and the dark cast-iron
  // crown above it (bell-shaped cap + acanthus pedestal + globe + Statue of Freedom).
  const tholosY0 = cupY0 + cupH - 0.02;
  const tholosH = 0.27;
  const tholosR = domeR * 0.23;
  tholosParts.push(
    cylinder(tholosR * 1.22, tholosR * 1.15, 0.045, 0, tholosY0, 0, 24),
    cylinder(tholosR * 0.68, tholosR * 0.68, tholosH, 0, tholosY0 + 0.04, 0, 20),
    cylinder(tholosR * 1.14, tholosR * 1.18, 0.042, 0, tholosY0 + tholosH + 0.03, 0, 24),
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addCorinthianColumn(Math.cos(a) * (tholosR * 0.96), tholosY0 + 0.04, tholosY0 + tholosH + 0.03, Math.sin(a) * (tholosR * 0.96), 0.015, tholosParts);
    // 12 separate lantern windows between the 12 tholos columns
    const wa = a + Math.PI / 12;
    pushRadialArchedWindow(tholosGlazing, wa, tholosR * 0.67, tholosY0 + 0.095, 0.034, 0.110, 0.016);
  }

  // The lantern's bell cap, ribs and pedestal are dark iron/bronze in the AOC dome photograph:
  // the white Corinthian colonnade stops at the entablature, above which the silhouette turns
  // dark. Cap runs y 3.632..3.727, a waisted pedestal 3.727..3.769 and the globe tops out at
  // the statue's feet (statueBaseY = 3.7947) so the 5.94 m bronze figure is fully 5.94 m tall.
  // (Keim's Illustrated Guide 1880s: "top of the lantern" + 19.5 ft statue = 288 ft.)
  const lanternCapY = tholosY0 + tholosH + 0.042;
  const lanternCrown: Batch = [];
  const lanternCapProfile: Plan[] = [
    [tholosR * 1.06, 0],
    [tholosR * 0.86, 0.038],
    [tholosR * 0.45, 0.070],
    [tholosR * 0.30, 0.095],
  ];
  lanternCrown.push(lathe(lanternCapProfile, 0, lanternCapY, 0, 24));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let s = 0; s < lanternCapProfile.length - 1; s++) {
      const [r0, h0] = lanternCapProfile[s];
      const [r1, h1] = lanternCapProfile[s + 1];
      lanternCrown.push(
        bar(
          [Math.cos(a) * (r0 + 0.003), lanternCapY + h0, Math.sin(a) * (r0 + 0.003)],
          [Math.cos(a) * (r1 + 0.003), lanternCapY + h1, Math.sin(a) * (r1 + 0.003)],
          0.007,
          0.007,
        ),
      );
    }
  }
  const statueH = 5.94 * UNIT;
  const statueBaseY = domeTopY - statueH;
  const pedBottomY = lanternCapY + 0.095;
  lanternCrown.push(
    lathe(
      [[0.060, 0], [0.074, 0.012], [0.050, 0.031], [0.038, 0.039], [0.016, 0.043]],
      0,
      lanternCapY + 0.090,
      0,
      16,
    ),
  );
  const globeR = Math.max(0.01, (statueBaseY - (pedBottomY + 0.030)) / 2);
  const globeY = statueBaseY - globeR;
  lanternCrown.push(
    sphere(globeR, 0, globeY, 0, 14, 10),
    new THREE.TorusGeometry(globeR + 0.0015, 0.0035, 5, 20)
      .rotateX(Math.PI / 2)
      .translate(0, globeY, 0),
  );

  // Sculpted bronze Statue of Freedom: draped robe, shoulders, arms, crested eagle helmet,
  // sheathed sword in the right hand and the striped US shield on the left.
  const sy = (v: number) => statueBaseY + statueH * v;
  const statueParts: Batch = [
    // Full-length drapery: widest at the falling hem, columnar through the body, narrowing to
    // the shoulders and neck. (No separate shoulder lathe: one continuous silhouette.)
    lathe(
      [
        [0.030, 0], [0.045, 0.05], [0.047, 0.16], [0.043, 0.30], [0.038, 0.46],
        [0.039, 0.58], [0.033, 0.70], [0.026, 0.78], [0.022, 0.80], [0.030, 0.818],
        [0.024, 0.840], [0.012, 0.852],
      ].map(([r, h]) => [r, h * statueH] as Plan),
      0,
      statueBaseY,
      0,
      14,
    ),
    sphere(0.0165, 0, sy(0.878), 0, 12, 9), // head
    // Helmet dome + tapering eagle-feather crest (crest cylinder reaches exactly 1.0 H).
    lathe(
      [[0.0185, 0.865], [0.020, 0.895], [0.016, 0.915], [0.006, 0.928]].map(([r, h]) => [r, h * statueH] as Plan),
      0,
      statueBaseY,
      0,
      12,
    ),
    cylinder(0.010, 0.004, statueH * 0.07, 0, sy(0.93), -0.012, 8),
    sphere(0.006, 0, sy(0.978), -0.018, 8, 6), // eagle head at the crest
    // Arms hanging at the sides.
    bar([-0.030, sy(0.805), 0.002], [-0.047, sy(0.56), 0.016], 0.015, 0.016),
    bar([0.030, sy(0.805), 0.002], [0.047, sy(0.56), 0.016], 0.015, 0.016),
    sphere(0.011, -0.048, sy(0.555), 0.017, 8, 6),
    sphere(0.011, 0.048, sy(0.555), 0.017, 8, 6),
    // US shield (flat disc with raised rim) on the left.
    new THREE.CylinderGeometry(0.036, 0.036, 0.011, 16)
      .rotateZ(Math.PI / 2)
      .translate(-0.058, sy(0.47), 0.021),
    new THREE.TorusGeometry(0.036, 0.004, 5, 18)
      .rotateY(Math.PI / 2)
      .translate(-0.064, sy(0.47), 0.021),
    // Sheathed sword held upright/down in the right hand.
    bar([0.047, sy(0.56), 0.018], [0.057, sy(0.06), 0.030], 0.008, 0.009),
    bar([0.047, sy(0.56), 0.018], [0.040, sy(0.62), 0.014], 0.009, 0.010),
  ];

  const drumMesh = add('c07-dome-drum-and-attic', drumParts, domeIron, 'crown', [0, 1.05, 0]);
  if (drumMesh) drumMesh.userData.peristyleBalusterCount = 108;
  const periMesh = add('c07-dome-36-peristyle-columns', domeCols, domeIron, 'crown', [0, 1.10, 0]);
  if (periMesh) periMesh.userData.columnCount = 36;
  const periWinMesh = add('c07-dome-peristyle-36-windows', peristyleGlazing, glass, 'crown', [0, 1.12, 0], 'glazing');
  if (periWinMesh) {
    periWinMesh.userData.windowCount = 36;
    periWinMesh.userData.archTop = 36;
  }
  const atticWinMesh = add('c07-dome-attic-36-windows', atticGlazing, glass, 'crown', [0, 1.14, 0], 'glazing');
  if (atticWinMesh) {
    atticWinMesh.userData.windowCount = 36;
    atticWinMesh.userData.archTop = 36;
  }
  add('c08-cast-iron-cupola', cupolaParts, domeIron, 'crown', [0, 1.48, 0]);
  const oculiMesh = add('c08-dome-cupola-36-oculi', cupolaGlazing, glass, 'crown', [0, 1.50, 0], 'glazing');
  if (oculiMesh) {
    oculiMesh.userData.windowCount = 36;
    oculiMesh.userData.archTop = 36;
  }
  const ribsMesh = add('c08-cupola-36-ribs', cupolaRibs, domeIron, 'crown', [0, 1.52, 0]);
  if (ribsMesh) ribsMesh.userData.ribCount = 36;
  const tholosMesh = add('c09-tholos-lantern-12-columns', tholosParts, domeIron, 'crown', [0, 1.85, 0]);
  if (tholosMesh) tholosMesh.userData.columnCount = 12;
  const lanternCrownMesh = add('c09-lantern-cap-and-pedestal', lanternCrown, bronze, 'crown', [0, 1.98, 0], 'accent');
  if (lanternCrownMesh) lanternCrownMesh.userData.lanternCapRibCount = 12;
  const tholosWinMesh = add('c09-tholos-12-windows', tholosGlazing, glass, 'crown', [0, 1.87, 0], 'glazing');
  if (tholosWinMesh) tholosWinMesh.userData.windowCount = 12;
  add('c10-statue-of-freedom', statueParts, bronze, 'crown', [0, 2.15, 0], 'accent');
}
