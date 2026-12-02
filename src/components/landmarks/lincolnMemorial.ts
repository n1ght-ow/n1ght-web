import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, gridSurface, lathe, pbrMat, relief, shape, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 41. LINCOLN MEMORIAL · WASHINGTON, D.C. (林肯纪念堂)
 * Henry Bacon (1922). Authoritative National Park Service (NPS) & HABS architectural data:
 * - Exterior Doric peristyle footprint: 57.8 m (189.7 ft) N–S × 36.2 m (118.8 ft) E–W
 * - Total height above terraced approach grade: 30.2 m (99 ft)
 * - 36 fluted exterior Doric columns (44 ft / 13.4 m tall, 7.4 ft base dia) — 12 columns along the
 *   East (front) and West (rear) facades, 8 columns along the North and South flanks (36 states in 1865)
 * - 2 additional entrance columns in antis framing the East entry opening
 * - Lower entablature frieze adorned with 36 carved state wreath festoons, triglyphs & lion-head cornice bosses;
 *   stepped upper attic parapet articulated with 48 carved state festoon panels (48 states in 1922)
 * - Tiered Deer Isle granite & Colorado Yule marble terrace with grand ceremonial steps, classical bronze
 *   tripod urns, coffered marble peristyle ceiling, Ionic screen colonnades, and Daniel Chester French's
 *   monumental seated Abraham Lincoln marble sculpture resting on fasces-carved armrests.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1).
 * Colonnade: 5.78 (X) × 3.62 (Z) [facing +Z east front], Total height = 3.02 world units.
 */
const UNIT = 0.1;
const TOTAL_H = 30.2 * UNIT; // 3.02
const COL_W = 57.8 * UNIT;   // 5.78 (long front/rear axis along X)
const COL_D = 36.2 * UNIT;   // 3.62 (depth axis along Z, front entrance faces +Z)

type Batch = THREE.BufferGeometry[];

export function buildLincolnMemorial(ctx: ArchitectureBuilderContext) {
  const yuleMarble = stone(ctx, 0xf0ebe2, 0.42, 0.02, 'marble');
  const warmMarble = stone(ctx, 0xe2dbd0, 0.48, 0.02, 'marble');
  const reliefMarble = stone(ctx, 0xe1dbcf, 0.60, 0.0, 'marble');
  const graniteTerrace = stone(ctx, 0xb8b2a8, 0.78, 0.03, 'masonry');
  const darkRecess = stone(ctx, 0x3b3835, 0.82, 0.04, 'sandstone');
  const bronzeAccent = stone(ctx, 0x52493b, 0.40, 0.62, 'bronze');
  const chamberGlow = stone(ctx, 0xd8c9a8, 0.30, 0.08, 'architecturalGlass');
  const sculptureMarble = pbrMat(ctx, { color: 0xe9e4d7, roughness: 0.61, surface: 'marble', scale: 2.4, bumpStrength: 0.011 });

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `lincoln-memorial:${name}`;
    return mesh;
  };

  // ── 1. Tiered Granite Retaining Terrace, Stepped Stylobate & Classical Bronze Tripod Urns ──
  const terraceGeos: Batch = [];
  const stylobateGeos: Batch = [];
  const urnGeos: Batch = [];

  // Broad lower granite retaining terrace (0.00 -> 0.48) with stepped base plinth & ashlar coping
  const terraceH = 0.48;
  terraceGeos.push(box(7.80, terraceH, 5.80, 0, terraceH / 2, 0));
  terraceGeos.push(box(7.92, 0.09, 5.92, 0, 0.045, 0));
  terraceGeos.push(box(7.88, 0.045, 5.88, 0, terraceH - 0.025, 0));
  // Low stone terrace parapet coping along West, North, South & split East sides with rhythmic coping blocks
  terraceGeos.push(box(7.86, 0.095, 0.17, 0, terraceH + 0.047, -2.82));
  terraceGeos.push(box(0.17, 0.095, 5.80, -3.82, terraceH + 0.047, 0));
  terraceGeos.push(box(0.17, 0.095, 5.80, 3.82, terraceH + 0.047, 0));
  terraceGeos.push(box(2.52, 0.095, 0.17, -2.64, terraceH + 0.047, 2.82));
  terraceGeos.push(box(2.52, 0.095, 0.17, 2.64, terraceH + 0.047, 2.82));
  // Corner pedestal piers along the lower granite parapet
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      terraceGeos.push(box(0.28, 0.16, 0.28, sx * 3.82, terraceH + 0.08, sz * 2.82));
    }
  }

  // Lower Reflecting Pool approach staircase (ascending from z = 3.65 to z = 2.82, y = 0 -> 0.48)
  const lowerSteps = 12;
  for (let s = 0; s < lowerSteps; s++) {
    const t = s / lowerSteps;
    const h = THREE.MathUtils.lerp(0.045, terraceH, t);
    const sz = THREE.MathUtils.lerp(3.64, 2.85, t);
    terraceGeos.push(box(2.68, h, 0.085, 0, h / 2, sz));
  }
  // Flanking granite cheek walls + stepped pedestal piers on lower approach
  for (const sx of [-1, 1]) {
    terraceGeos.push(box(0.32, 0.56, 0.98, sx * 1.48, 0.28, 3.24));
    terraceGeos.push(box(0.38, 0.06, 1.04, sx * 1.48, 0.58, 3.24));
    terraceGeos.push(box(0.36, 0.16, 0.36, sx * 1.48, 0.62, 3.60));
  }

  // Upper stepped marble stylobate (3 broad Greek crepidoma steps + podium plinth: 0.48 -> 0.98)
  const styloBaseY = terraceH;
  const styloTopY = 0.98;
  stylobateGeos.push(box(COL_W + 0.98, 0.18, COL_D + 0.98, 0, styloBaseY + 0.09, 0));
  stylobateGeos.push(box(COL_W + 0.64, 0.16, COL_D + 0.64, 0, styloBaseY + 0.26, 0));
  stylobateGeos.push(box(COL_W + 0.30, 0.16, COL_D + 0.30, 0, styloBaseY + 0.42, 0));
  // Subtle perimeter water-table step molding right under the Doric colonnade
  stylobateGeos.push(box(COL_W + 0.16, 0.035, COL_D + 0.16, 0, styloTopY - 0.017, 0));

  // Grand upper ceremonial marble staircase climbing from terrace (z = 2.74) to colonnade deck (z = 1.92)
  const upperSteps = 14;
  for (let s = 0; s < upperSteps; s++) {
    const t = s / upperSteps;
    const h = THREE.MathUtils.lerp(0.05, styloTopY - styloBaseY, t);
    const sz = THREE.MathUtils.lerp(2.74, 1.90, t);
    stylobateGeos.push(box(2.34, h, 0.075, 0, styloBaseY + h / 2, sz));
  }
  // Upper marble flanking buttress cheek walls & carved classical bronze tripod urns
  const urnProfile: Plan[] = [
    [0.095, 0.0],
    [0.085, 0.025],
    [0.042, 0.045],
    [0.036, 0.10],
    [0.105, 0.145],
    [0.118, 0.185],
    [0.095, 0.205],
    [0.082, 0.185],
  ];
  for (const sx of [-1, 1]) {
    stylobateGeos.push(box(0.28, 0.62, 0.98, sx * 1.30, styloBaseY + 0.31, 2.34));
    stylobateGeos.push(box(0.32, 0.05, 1.02, sx * 1.30, styloBaseY + 0.64, 2.34));
    stylobateGeos.push(box(0.36, 0.18, 0.36, sx * 1.30, styloBaseY + 0.72, 2.68));
    stylobateGeos.push(box(0.40, 0.04, 0.40, sx * 1.30, styloBaseY + 0.82, 2.68));
    // Sculpted bronze classical tripod urn atop each marble stair pier
    const urnY = styloBaseY + 0.84;
    urnGeos.push(lathe(urnProfile, sx * 1.30, urnY, 2.68, 16));
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg / 3) * Math.PI * 2 + Math.PI / 6;
      const lx0 = sx * 1.30 + Math.cos(a) * 0.085;
      const lz0 = 2.68 + Math.sin(a) * 0.085;
      const lx1 = sx * 1.30 + Math.cos(a) * 0.108;
      const lz1 = 2.68 + Math.sin(a) * 0.108;
      urnGeos.push(bar([lx0, urnY + 0.015, lz0], [lx1, urnY + 0.16, lz1], 0.018, 0.018));
    }
  }

  add('c01-granite-retaining-terrace', terraceGeos, graniteTerrace, 'foundation', [0, -0.58, 0]);
  add('c02-stepped-marble-stylobate-and-stairs', stylobateGeos, warmMarble, 'foundation', [0, -0.32, 0.28]);
  add('c02-bronze-approach-tripod-urns', urnGeos, bronzeAccent, 'facade', [0, -0.18, 0.42], 'accent');

  // ── 2. Exact 36 Fluted Exterior Doric Columns + 2 Entrance Columns in Antis ──
  const colGeos: Batch = [];
  const capGeos: Batch = [];
  const colH = 1.34; // 44 ft = 13.4 m -> 1.34 u
  const colRBot = 0.112; // 7.4 ft / 2 = 1.13 m -> 0.112 u
  const colRTop = 0.088;

  const addDoricColumn = (x: number, z: number) => {
    // Tapered Doric shaft with subtle entasis (sits directly on stylobate without Attic base)
    const shaftH = colH - 0.105;
    colGeos.push(cylinder(colRBot, colRTop, shaftH, x, styloTopY, z, 20));
    // 8 crisp vertical Doric flute arris ribs catching close-up specular light along the shaft
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2;
      const bPt: Point = [x + Math.cos(a) * (colRBot - 0.002), styloTopY + 0.01, z + Math.sin(a) * (colRBot - 0.002)];
      const tPt: Point = [x + Math.cos(a) * (colRTop - 0.002), styloTopY + shaftH - 0.01, z + Math.sin(a) * (colRTop - 0.002)];
      colGeos.push(bar(bPt, tPt, 0.012, 0.012));
    }
    // Triple Doric necking annulet rings (hypotrachelion) + flared convex echinus + square abacus
    const neckY = styloTopY + shaftH;
    capGeos.push(cylinder(colRTop * 1.04, colRTop * 1.04, 0.012, x, neckY, z, 20));
    capGeos.push(cylinder(colRTop * 1.08, colRTop * 1.08, 0.010, x, neckY + 0.013, z, 20));
    capGeos.push(cylinder(colRTop * 1.02, colRBot * 1.14, 0.042, x, neckY + 0.022, z, 20));
    capGeos.push(box(colRBot * 2.38, 0.044, colRBot * 2.38, x, styloTopY + colH - 0.022, z));
  };

  const xSpan = COL_W - 0.24; // 5.54
  const zSpan = COL_D - 0.24; // 3.38
  const hx = xSpan / 2;
  const hz = zSpan / 2;

  // 12 columns along East (+Z) front & 12 along West (-Z) rear -> 24 columns
  for (let i = 0; i < 12; i++) {
    const x = -hx + (i / 11) * xSpan;
    addDoricColumn(x, hz);
    addDoricColumn(x, -hz);
  }
  // 6 intermediate columns along North/South flanks -> 6 × 2 = 12 columns -> Exact 36 exterior Doric columns!
  for (let j = 1; j <= 6; j++) {
    const z = -hz + (j / 7) * zSpan;
    addDoricColumn(-hx, z);
    addDoricColumn(hx, z);
  }
  // 2 entrance columns in antis framing the East entry hall opening
  addDoricColumn(-0.46, 1.18);
  addDoricColumn(0.46, 1.18);

  const colsMesh = add('c03-thirty-six-doric-columns', colGeos, yuleMarble, 'structure', [0, 0.20, 0]);
  if (colsMesh) colsMesh.userData.exteriorColumnCount = 36;
  add('c03-doric-echinus-capitals', capGeos, yuleMarble, 'facade', [0, 0.28, 0]);

  // ── 3. Recessed Inner Marble Sanctuary, Coffered Peristyle Ceiling, Ionic Screen & Seated Lincoln ──
  const cellaGeos: Batch = [];
  const cofferGeos: Batch = [];
  const statueGeos: Batch = [];
  const chamberLightGeos: Batch = [];

  const cellaW = 4.46;
  const cellaD = 2.46;
  const cellaH = colH + 0.08;
  // Back wall (-Z), North & South flank walls (-X, +X)
  cellaGeos.push(box(cellaW, cellaH, 0.24, 0, styloTopY + cellaH / 2, -cellaD / 2));
  cellaGeos.push(box(0.24, cellaH, cellaD, -cellaW / 2, styloTopY + cellaH / 2, 0));
  cellaGeos.push(box(0.24, cellaH, cellaD, cellaW / 2, styloTopY + cellaH / 2, 0));
  // Front (+Z) sanctuary flank walls leaving grand central entry opening (1.55 u wide)
  cellaGeos.push(box(1.46, cellaH, 0.24, -1.50, styloTopY + cellaH / 2, cellaD / 2));
  cellaGeos.push(box(1.46, cellaH, 0.24, 1.50, styloTopY + cellaH / 2, cellaD / 2));
  // Classical anta corner pilasters & horizontal base/cornice wall trim on the inner sanctuary walls
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cellaGeos.push(box(0.32, cellaH, 0.32, sx * (cellaW / 2), styloTopY + cellaH / 2, sz * (cellaD / 2)));
    }
    // Entry jamb anta pilasters flanking the grand East doorway
    cellaGeos.push(box(0.18, cellaH, 0.30, sx * 0.78, styloTopY + cellaH / 2, cellaD / 2));
  }
  cellaGeos.push(box(cellaW + 0.10, 0.08, cellaD + 0.10, 0, styloTopY + 0.04, 0));

  // Coffered marble ceiling beams visible under the peristyle colonnade ambulatory!
  const ceilY = styloTopY + colH - 0.03;
  // Cross beams linking each exterior column inward to the sanctuary cella wall
  for (let i = 0; i < 12; i++) {
    const x = -hx + (i / 11) * xSpan;
    cofferGeos.push(box(0.08, 0.06, 0.56, x, ceilY, (hz + cellaD / 2) * 0.5));
    cofferGeos.push(box(0.08, 0.06, 0.56, x, ceilY, -(hz + cellaD / 2) * 0.5));
  }
  for (let j = 1; j <= 6; j++) {
    const z = -hz + (j / 7) * zSpan;
    cofferGeos.push(box(0.60, 0.06, 0.08, (hx + cellaW / 2) * 0.5, ceilY, z));
    cofferGeos.push(box(0.60, 0.06, 0.08, -(hx + cellaW / 2) * 0.5, ceilY, z));
  }
  // Longitudinal coffer tie-ribs inside the ambulatory ceiling
  cofferGeos.push(box(COL_W - 0.30, 0.05, 0.07, 0, ceilY, (hz + cellaD / 2) * 0.5));
  cofferGeos.push(box(COL_W - 0.30, 0.05, 0.07, 0, ceilY, -(hz + cellaD / 2) * 0.5));

  // Inner Ionic screen colonnades (4 columns × 2 sides = 8 columns) with Attic bases & volute scroll capitals
  for (const sx of [-0.96, 0.96]) {
    for (let k = 0; k < 4; k++) {
      const cz = -0.78 + (k / 3) * 1.56;
      const iColH = cellaH - 0.16;
      // Attic torus base
      cellaGeos.push(box(0.145, 0.03, 0.145, sx, styloTopY + 0.015, cz));
      cellaGeos.push(cylinder(0.068, 0.062, 0.025, sx, styloTopY + 0.03, cz, 12));
      // Slender Ionic shaft
      cellaGeos.push(cylinder(0.058, 0.050, iColH - 0.09, sx, styloTopY + 0.055, cz, 14));
      // Paired Ionic volute scroll bolsters
      const volY = styloTopY + iColH - 0.02;
      cellaGeos.push(box(0.14, 0.032, 0.11, sx, volY, cz));
      for (const vs of [-1, 1]) {
        cellaGeos.push(
          cylinder(0.024, 0.024, 0.115, 0, 0, 0, 10)
            .rotateX(Math.PI / 2)
            .translate(sx + vs * 0.064, volY - 0.008, cz),
        );
      }
    }
    // Interior architrave beam above the Ionic screen
    cellaGeos.push(box(0.18, 0.10, cellaD - 0.24, sx, styloTopY + cellaH - 0.11, 0));
  }

  // Inscribed marble tablet frame behind Lincoln & warm glowing skylight panel
  cellaGeos.push(box(1.56, 0.42, 0.05, 0, styloTopY + 0.96, -1.07));
  chamberLightGeos.push(box(1.48, 0.34, 0.03, 0, styloTopY + 0.96, -1.04));
  chamberLightGeos.push(box(1.70, 0.04, 1.56, 0, styloTopY + cellaH - 0.06, -0.10));

  // Daniel Chester French's monumental seated Abraham Lincoln statue (19 ft tall + 10 ft pedestal = ~0.92 u)
  const pedY = styloTopY;
  // Multi-tiered Georgia marble pedestal with plinth, recessed dado & cornice cap
  statueGeos.push(box(1.04, 0.020, 0.85, 0, pedY + 0.010, -0.34));
  statueGeos.push(box(0.68, 0.06, 0.62, 0, pedY + 0.03, -0.34));
  statueGeos.push(box(0.58, 0.21, 0.52, 0, pedY + 0.165, -0.34));
  statueGeos.push(box(0.64, 0.045, 0.58, 0, pedY + 0.292, -0.34));
  const seatBaseY = pedY + 0.315;
  // Classical marble armchair with carved backrest, American flag drapery fold & paired Roman fasces arm posts!
  statueGeos.push(box(0.46, 0.40, 0.08, 0, seatBaseY + 0.20, -0.54)); // High carved chair back
  statueGeos.push(box(0.48, 0.04, 0.10, 0, seatBaseY + 0.41, -0.54)); // Chair back cornice crest
  statueGeos.push(box(0.44, 0.18, 0.34, 0, seatBaseY + 0.09, -0.36)); // Seat block
  for (const sx of [-1, 1]) {
    // Side armchair panels & top armrests
    statueGeos.push(box(0.065, 0.28, 0.34, sx * 0.20, seatBaseY + 0.14, -0.36));
    statueGeos.push(box(0.085, 0.035, 0.38, sx * 0.20, seatBaseY + 0.285, -0.35));
    // Vertical carved Roman fasces bundle column on the front corner of each armrest
    statueGeos.push(cylinder(0.032, 0.032, 0.28, sx * 0.20, seatBaseY, -0.18, 10));
    statueGeos.push(cylinder(0.038, 0.038, 0.022, sx * 0.20, seatBaseY + 0.25, -0.18, 10));
    for (let rod = 0; rod < 9; rod++) {
      const a = rod * Math.PI * 2 / 9;
      statueGeos.push(cylinder(0.006, 0.006, 0.232,
        sx * 0.20 + 0.030 * Math.cos(a), seatBaseY + 0.018, -0.18 + 0.030 * Math.sin(a), 6));
    }
  }
  const carve = (radii: Point, origin: Point, pitch = 0, yaw = 0) =>
    new THREE.SphereGeometry(1, 18, 12).scale(...radii).rotateX(pitch).rotateY(yaw)
      .translate(origin[0], seatBaseY + origin[1], origin[2]);
  const drape = (centres: Point[], sections: Plan[]) => {
    const contour = new THREE.CatmullRomCurve3(centres.map(p => new THREE.Vector3(...p)));
    return gridSurface(28, 36, (u, v) => {
      const centre = contour.getPoint(v);
      const tangent = contour.getTangent(v);
      const rotation = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), tangent).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, rotation);
      const level = v * (sections.length - 1);
      const previous = Math.min(sections.length - 2, Math.floor(level));
      const [w0, d0] = sections[previous];
      const [w1, d1] = sections[previous + 1];
      const a = u * Math.PI * 2;
      const fold = 1 + 0.095 * Math.sin(a * 4 + v * 8) + 0.055 * Math.cos(a * 7 - v * 12);
      centre.addScaledVector(side, Math.cos(a) * fold * THREE.MathUtils.lerp(w0, w1, level - previous));
      centre.addScaledVector(rotation, Math.sin(a) * fold * THREE.MathUtils.lerp(d0, d1, level - previous));
      return [centre.x, seatBaseY + centre.y, centre.z];
    });
  };
  statueGeos.push(
    // American flag draped across the marble chair back behind Lincoln
    gridSurface(18, 8, (u, v) => [
      (u - 0.5) * 0.44,
      seatBaseY + 0.41 - 0.21 * v - 0.020 * Math.sin(u * Math.PI),
      -0.487 + 0.015 * Math.cos(u * Math.PI * 11) * v,
    ]),
    // Lean, dignified seated torso: tapered waist, tailored frock-coat chest & broad classical shoulders
    drape(
      [[0, 0.19, -0.375], [0, 0.27, -0.378], [0, 0.355, -0.372], [0, 0.435, -0.365]],
      [[0.088, 0.058], [0.082, 0.054], [0.098, 0.062], [0.114, 0.058]],
    ),
    carve([0.118, 0.044, 0.056], [0, 0.432, -0.368], -0.08), // Broad draped frock-coat shoulders
    // Open coat-tail drapery descending between knees and chair seat
    box(0.145, 0.11, 0.12, 0, seatBaseY + 0.215, -0.32),
    // Vest waistcoat front & bow-tie cravat collar
    carve([0.052, 0.082, 0.030], [0, 0.355, -0.324], -0.10),
    carve([0.028, 0.013, 0.016], [0, 0.446, -0.332]),
  );
  for (const sx of [-1, 1]) {
    const forward = sx > 0 ? 0.024 : 0;
    const lapel: Plan[] = [[0.022, 0.456], [0.072, 0.428], [0.046, 0.394], [0.068, 0.382], [0.018, 0.302]];
    const shoe = shape([[-0.057, 0.005], [0.061, 0.005], [0.071, 0.020],
      [0.044, 0.033], [0.003, 0.050], [-0.046, 0.041]]);
    statueGeos.push(
      drape(
        [[sx * 0.076, 0.039, -0.171 + forward], [sx * 0.075, 0.127, -0.172 + forward],
          [sx * 0.078, 0.215, -0.181 + forward], [sx * 0.072, 0.232, -0.244],
          [sx * 0.058, 0.228, -0.340]],
        [[0.031, 0.028], [0.038, 0.039], [0.046, 0.042], [0.050, 0.044], [0.040, 0.034]],
      ),
      new THREE.ExtrudeGeometry(shoe, { depth: 0.069, bevelThickness: 0.005, bevelSize: 0.006, bevelSegments: 2 })
        .translate(0, 0, -0.0345).rotateY(-Math.PI / 2 + sx * 0.14)
        .translate(sx * 0.076, seatBaseY, -0.144 + forward),
      drape(
        [[sx * 0.194, 0.312, -0.192], [sx * 0.170, 0.310, -0.264],
          [sx * 0.156, 0.330, -0.335], [sx * 0.114, 0.425, -0.365]],
        [[0.020, 0.024], [0.026, 0.029], [0.033, 0.035], [0.037, 0.041]],
      ),
      relief(lapel.map(([x, y]): Plan => [sx * x, y]), 0.012).translate(0, seatBaseY, -0.312),
      carve([0.021, sx > 0 ? 0.018 : 0.023, 0.022], [sx * 0.194, 0.314, -0.176]),
    );
    if (sx < 0) {
      for (let finger = 0; finger < 4; finger++) {
        statueGeos.push(carve([0.0045, 0.007, 0.016], [sx * 0.194 + (finger - 1.5) * 0.009, 0.306, -0.151], -0.18));
      }
    }
  }
  // Contemplative, lean, bearded Lincoln head with sculpted cheekbones, chin beard, brow & swept hair
  statueGeos.push(
    carve([0.025, 0.042, 0.024], [0, 0.474, -0.354]), // Elongated neck
    carve([0.040, 0.054, 0.038], [0, 0.542, -0.350], 0.14), // Lean cranium & face
    carve([0.029, 0.026, 0.025], [0, 0.506, -0.332], 0.28), // Sculpted chin beard
    carve([0.042, 0.024, 0.039], [-0.004, 0.576, -0.358], 0.10, 0.12), // Swept hair volume
    carve([0.009, 0.017, 0.012], [0, 0.532, -0.311], -0.26), // Aquiline nose bridge
    carve([0.020, 0.005, 0.008], [0, 0.517, -0.310]), // Mouth line
  );
  for (const sx of [-1, 1]) {
    statueGeos.push(
      carve([0.018, 0.006, 0.007], [sx * 0.020, 0.547, -0.317], 0, sx * 0.10),
      carve([0.008, 0.017, 0.011], [sx * 0.039, 0.533, -0.350], -0.10),
    );
  }

  add('c04-inner-sanctuary-cella', cellaGeos, warmMarble, 'facade', [0, 0.15, -0.25]);
  add('c04-peristyle-coffered-ceiling', cofferGeos, reliefMarble, 'facade', [0, 0.55, 0]);
  add('c05-seated-lincoln-monument', statueGeos, sculptureMarble, 'facade', [0, 0.30, 0.15]);
  ctx.registerNightGlow(chamberGlow, 0xffd28a, 1.05, 0.06);
  add('c04-chamber-warm-backdrop', chamberLightGeos, chamberGlow, 'facade', [0, 0.18, -0.28], 'glazing');

  // ── 4. Classical Doric Entablature (36-State Wreaths, Triglyphs, Lion-Head Bosses) & 48-State Attic ──
  const entabGeos: Batch = [];
  const reliefGeos: Batch = [];
  const atticGeos: Batch = [];
  const ornamentGeos: Batch = [];

  const entabY0 = styloTopY + colH; // 2.32
  const architraveH = 0.16;
  const friezeH = 0.18;
  const corniceH = 0.11;
  const entabTop = entabY0 + architraveH + friezeH + corniceH; // 2.77

  // Architrave + projecting taenia molding strip + frieze + stepped overhanging dentil cornice
  entabGeos.push(box(COL_W + 0.08, architraveH, COL_D + 0.08, 0, entabY0 + architraveH / 2, 0));
  entabGeos.push(box(COL_W + 0.15, 0.025, COL_D + 0.15, 0, entabY0 + architraveH - 0.012, 0));
  entabGeos.push(box(COL_W + 0.12, friezeH, COL_D + 0.12, 0, entabY0 + architraveH + friezeH / 2, 0));
  entabGeos.push(box(COL_W + 0.24, 0.038, COL_D + 0.24, 0, entabY0 + architraveH + friezeH + 0.019, 0));
  entabGeos.push(box(COL_W + 0.36, 0.052, COL_D + 0.36, 0, entabY0 + architraveH + friezeH + 0.064, 0));
  entabGeos.push(box(COL_W + 0.40, 0.024, COL_D + 0.40, 0, entabTop - 0.012, 0));

  const friezeMidY = entabY0 + architraveH + friezeH * 0.50;
  const corniceBossY = entabTop - 0.026;
  const placeRelief = (geometry: THREE.BufferGeometry, x: number, y: number, z: number, rotY: number) =>
    ornamentGeos.push(geometry.rotateY(rotY).translate(x, y, z));
  const pushWreath = (cx: number, cy: number, cz: number, rotY: number) => {
    placeRelief(new THREE.TorusGeometry(0.041, 0.006, 6, 28).scale(0.90, 1, 0.72), cx, cy, cz, rotY);
    for (let s = 0; s < 16; s++) {
      const angle = s * Math.PI / 8;
      const x = Math.cos(angle) * 0.038;
      const y = Math.sin(angle) * 0.042;
      placeRelief(
        new THREE.SphereGeometry(1, 6, 4).scale(0.0055, 0.010, 0.004)
          .rotateZ(angle + (s % 2 ? 0.56 : -0.56)).translate(x, y, 0.003),
        cx, cy, cz, rotY,
      );
    }
    for (const sign of [-1, 1]) {
      placeRelief(bar([0, -0.039, 0], [sign * 0.019, -0.059, 0], 0.007, 0.006), cx, cy, cz, rotY);
    }
  };
  const pushSwag = (x: number, y: number, z: number, rotY: number) => {
    const points = Array.from({ length: 9 }, (_, index) => {
      const u = index / 4 - 1;
      return new THREE.Vector3(u * 0.057, 0.012 - 0.027 * (1 - u * u), 0);
    });
    const curve = new THREE.CatmullRomCurve3(points);
    placeRelief(new THREE.TubeGeometry(curve, 12, 0.006, 6), x, y, z, rotY);
    for (const sign of [-1, 1]) {
      placeRelief(bar([sign * 0.057, 0.012, 0], [sign * 0.064, -0.013, 0], 0.007), x, y, z, rotY);
    }
  };

  // 36 Carved State Wreath Festoons aligned above all 36 exterior columns + intermediate regulae & lion-head cornice bosses
  for (let i = 0; i < 12; i++) {
    const x = -hx + (i / 11) * xSpan;
    for (const sz of [-1, 1]) {
      pushWreath(x, friezeMidY, sz * (COL_D / 2 + 0.063), sz > 0 ? 0 : Math.PI);
      // Regula guttae cleat under taenia
      reliefGeos.push(box(0.095, 0.020, 0.022, x, entabY0 + architraveH - 0.028, sz * (COL_D / 2 + 0.072)));
      // Carved lion-head water-spout boss along cornice sima
      reliefGeos.push(box(0.042, 0.036, 0.032, x, corniceBossY, sz * (COL_D / 2 + 0.205)));
      // Intermediate bay inscribed state-name plaque & triglyph rib between columns
      if (i < 11) {
        const mx = x + (xSpan / 11) * 0.5;
        reliefGeos.push(box(0.22, 0.042, 0.016, mx, friezeMidY + 0.022, sz * (COL_D / 2 + 0.064)));
        reliefGeos.push(box(0.034, 0.028, 0.030, mx, corniceBossY, sz * (COL_D / 2 + 0.205)));
      }
    }
  }
  for (let j = 1; j <= 6; j++) {
    const z = -hz + (j / 7) * zSpan;
    for (const sx of [-1, 1]) {
      pushWreath(sx * (COL_W / 2 + 0.063), friezeMidY, z, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
      reliefGeos.push(box(0.022, 0.020, 0.095, sx * (COL_W / 2 + 0.072), entabY0 + architraveH - 0.028, z));
      reliefGeos.push(box(0.032, 0.036, 0.042, sx * (COL_W / 2 + 0.205), corniceBossY, z));
    }
  }
  // Intermediate flank plaques & cornice bosses on North/South ends
  for (let j = 0; j < 7; j++) {
    const mz = -hz + ((j + 0.5) / 7) * zSpan;
    for (const sx of [-1, 1]) {
      reliefGeos.push(box(0.016, 0.042, 0.22, sx * (COL_W / 2 + 0.064), friezeMidY + 0.022, mz));
      reliefGeos.push(box(0.030, 0.028, 0.034, sx * (COL_W / 2 + 0.205), corniceBossY, mz));
    }
  }

  // Iconic stepped upper 48-State Attic Parapet Wall (48 states in 1922) crowning the roof up to exact TOTAL_H = 3.02
  const atticH = TOTAL_H - entabTop; // 0.25
  const atticW = COL_W - 0.86; // 4.92
  const atticD = COL_D - 0.86; // 2.76
  atticGeos.push(box(atticW + 0.06, 0.035, atticD + 0.06, 0, entabTop + 0.017, 0));
  atticGeos.push(box(atticW, atticH - 0.055, atticD, 0, entabTop + (atticH - 0.055) / 2 + 0.015, 0));
  atticGeos.push(box(atticW + 0.16, 0.046, atticD + 0.16, 0, TOTAL_H - 0.023, 0));

  // Exact 48 carved state festoon panels around the Attic Parapet (16 E + 16 W + 8 N + 8 S = 48!)
  const atticMidY = entabTop + atticH * 0.48;
  for (let i = 0; i < 16; i++) {
    const px = -atticW / 2 + ((i + 0.5) / 16) * atticW;
    for (const sz of [-1, 1]) {
      // Draped festoon swag tablet + vertical pilaster divider between states
      reliefGeos.push(box(0.18, 0.075, 0.022, px, atticMidY, sz * (atticD / 2 + 0.01)));
      pushSwag(px, atticMidY - 0.005, sz * (atticD / 2 + 0.023), sz > 0 ? 0 : Math.PI);
      if (i > 0) {
        const divX = -atticW / 2 + (i / 16) * atticW;
        atticGeos.push(box(0.028, atticH - 0.06, 0.028, divX, atticMidY, sz * (atticD / 2 + 0.01)));
      }
    }
  }
  for (let j = 0; j < 8; j++) {
    const pz = -atticD / 2 + ((j + 0.5) / 8) * atticD;
    for (const sx of [-1, 1]) {
      reliefGeos.push(box(0.022, 0.075, 0.18, sx * (atticW / 2 + 0.01), atticMidY, pz));
      pushSwag(sx * (atticW / 2 + 0.023), atticMidY - 0.005, pz, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
      if (j > 0) {
        const divZ = -atticD / 2 + (j / 8) * atticD;
        atticGeos.push(box(0.028, atticH - 0.06, 0.028, sx * (atticW / 2 + 0.01), atticMidY, divZ));
      }
    }
  }

  // Subtle recessed skylight roof well & skylight frame ribs inside the attic parapet
  const roofRecess: Batch = [box(atticW - 0.36, 0.04, atticD - 0.36, 0, TOTAL_H - 0.042, 0)];
  for (let r = -3; r <= 3; r++) {
    atticGeos.push(box(0.04, 0.028, atticD - 0.36, r * 0.62, TOTAL_H - 0.026, 0));
  }

  add('c06-doric-entablature-and-cornice', entabGeos, yuleMarble, 'crown', [0, 0.82, 0]);
  add('c06-entablature-carved-reliefs', reliefGeos, reliefMarble, 'facade', [0, 0.84, 0]);
  add('c06-thirty-six-state-festoons', ornamentGeos, reliefMarble, 'facade', [0, 0.84, 0]);
  add('c07-forty-eight-state-attic-parapet', atticGeos, yuleMarble, 'crown', [0, 1.25, 0]);
  add('c07-roof-skylight-recess', roofRecess, darkRecess, 'crown', [0, 1.32, 0], 'dark');
}
