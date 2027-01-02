import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  lathe,
  semicircularArch,
  sphere,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 45. INDEPENDENCE HALL · PHILADELPHIA (独立厅 · 费城)
 * Edmund Woolley & Andrew Hamilton (1732–1753), 1828 wooden clock steeple by William Strickland,
 * 1898-restored wings and triple-arch arcades.
 *
 * Authoritative HABS PA-1430 & NPS architectural geometry (1 unit = 10 m, y = 0 plaza ground):
 * - Orientation: +Z = North (Chestnut Street 9-bay facade), -Z = South (Independence Square stair tower),
 *   +X = West (6th Street, rusticated stone weight trunk & pedimented wall clock), -X = East (5th Street).
 * - Main block: 106'-10½" (32.6 m = 3.26 u) × 44'-6" (13.6 m = 1.36 u), 2 storeys + half-exposed brick
 *   plinth with 8 basement windows, Pennsylvania marble water-table/belt/9 north tablets/corner quoins,
 *   decked gable slate roof (NOT hipped) with full East/West brick gable end walls, white roof-deck
 *   balustrade, and pierced 3-arch (4-pier) brick gable chimney screens at both ends.
 * - South brick stair tower: 34'-2⅛" (1.04 u) square projecting 31'-0" (0.945 u) south to z = -1.625 u
 *   (centered at towerZ = -1.105 u). No white corner quoins on brick tower (brick pilasters instead).
 *   South portico with 2 round tapered Doric columns & triglyph-metope frieze; grand Palladian window
 *   with 4 fluted Ionic pilasters, curved intersecting Gothic/Georgian arch tracery & fan keystone;
 *   2 stacked 12-over-12 windows on E/W flanks. Above main cornice: (a) oculus storey with 4 cardinal
 *   keystones beneath full-width triangular pediments on S/E/W; (b) upper brick window storey with
 *   dentilled cornice & panelled white attic parapet with 4 corner urns.
 * - Strickland 1828 wooden steeple (all centered at towerZ = -1.105 u, reaching exact 51.4 m = 5.14 u):
 *   square clock stage (4 pale frosted slate-teal dials, gilded bezels/wreaths, dark numerals/hands &
 *   swags) → outer balustrade (4 corner urns) + inner panelled pedestal (4 corner urns) → open octagonal
 *   8-arch belfry housing 1876 Centennial Bell → curved shingled octagonal cupola dome → open octagonal
 *   8-arch lantern + white bell cap → horizontally banded tapered white spire + gilded orb + 1828
 *   forked-pennon weathervane.
 * - Symmetrical recessed 3-arch open brick arcades + 5-bay 2-storey hip-roofed flanking wings with
 *   centre white Georgian doorways and paired brick chimneys.
 */
const UNIT = 0.1;
const TOTAL_H = 51.4 * UNIT; // 5.14
const MAIN_W = 32.6 * UNIT;  // 3.26
const MAIN_D = 13.6 * UNIT;  // 1.36

/** 12-over-12 double-hung sash (3 columns × 4 rows per sash = 24 panes). */
const SASH_COLUMNS = 3;
const SASH_ROWS_PER_SASH = 4;
const SASH_PANES = SASH_COLUMNS * SASH_ROWS_PER_SASH * 2;

const HISTORICAL_SCOPE = {
  representedExterior: "1898-restored State House exterior with William Strickland's 1828 steeple",
  mainBlockCompleted: 1753,
  steepleRebuilt: 1828,
  wingsAndArcadesReconstructed: 1898,
  excluded1776Elements: ['east and west ammunition sheds', '1750s wooden steeple'],
} as const;

type Batch = THREE.BufferGeometry[];

interface WindowStats {
  windows: number;
  panes: number;
}

/** Build a 4-slope hipped Georgian roof (for flanking wings and low arcade roofs). */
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
  const hr = Math.max(0.01, Math.min(ridgeL / 2, hw - 0.01));
  const verts = [
    [-hw, 0, hd],
    [hw, 0, hd],
    [hw, 0, -hd],
    [-hw, 0, -hd],
    [-hr, h, 0],
    [hr, h, 0],
  ];
  const tris = [
    [0, 1, 5], [0, 5, 4], // north slope
    [1, 2, 5],            // west hip
    [2, 3, 4], [2, 4, 5], // south slope
    [3, 0, 4],            // east hip
    [0, 3, 2], [0, 2, 1], // soffit underside
  ];
  const pos: number[] = [];
  for (const [a, b, c] of tris) {
    pos.push(...verts[a], ...verts[b], ...verts[c]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo.translate(cx, y0, cz);
}

/** Build a decked gable roof (North & South pitched slopes + flat top deck, ends capped by brick gables). */
function deckedGableRoof(
  w: number,
  eavesD: number,
  deckD: number,
  y0: number,
  h: number,
  cx = 0,
  cz = 0,
): THREE.BufferGeometry {
  const hw = w / 2;
  const ed = eavesD / 2;
  const dd = deckD / 2;
  const verts = [
    [-hw, 0, ed],  // 0: E north eaves
    [hw, 0, ed],   // 1: W north eaves
    [hw, 0, -ed],  // 2: W south eaves
    [-hw, 0, -ed], // 3: E south eaves
    [-hw, h, dd],  // 4: E north deck
    [hw, h, dd],   // 5: W north deck
    [hw, h, -dd],  // 6: W south deck
    [-hw, h, -dd], // 7: E south deck
  ];
  const tris = [
    [0, 1, 5], [0, 5, 4], // north slope
    [2, 3, 7], [2, 7, 6], // south slope
    [4, 5, 6], [4, 6, 7], // flat top deck
    [1, 2, 6], [1, 6, 5], // west end
    [3, 0, 4], [3, 4, 7], // east end
    [0, 3, 2], [0, 2, 1], // underside
  ];
  const pos: number[] = [];
  for (const [a, b, c] of tris) {
    pos.push(...verts[a], ...verts[b], ...verts[c]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo.translate(cx, y0, cz);
}

/** Build a trapezoidal brick gable end wall rising from eaves to the flat roof deck. */
function brickGableEndWall(
  xCenter: number,
  thickness: number,
  baseD: number,
  topD: number,
  y0: number,
  h: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-baseD / 2, 0);
  shape.lineTo(baseD / 2, 0);
  shape.lineTo(topD / 2, h);
  shape.lineTo(-topD / 2, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  return geo.translate(xCenter - thickness / 2, y0, 0);
}

/**
 * Cleanly mitered triangular pediment (recessed tympanum + exact raking cornice with ZERO protruding ears)
 * along ±Z or ±X face.
 */
function pushTriangularPediment(
  trimOut: Batch,
  tympanumOut: Batch,
  cx: number,
  yBase: number,
  cz: number,
  width: number,
  height: number,
  depth: number,
  axis: 'z' | 'x',
  dir: 1 | -1,
  withBedCornice = true,
): void {
  const hw = width / 2;
  const rakeThick = 0.028;
  // Build clean extruded triangular outer cornice band (with triangular inner cutout) so corners miter cleanly!
  const outerTri = new THREE.Shape();
  outerTri.moveTo(-hw, 0);
  outerTri.lineTo(hw, 0);
  outerTri.lineTo(0, height);
  outerTri.closePath();
  const insetX = rakeThick * 1.45;
  const insetY = rakeThick * 1.10;
  const innerTri = new THREE.Path();
  innerTri.moveTo(-hw + insetX, insetY);
  innerTri.lineTo(hw - insetX, insetY);
  innerTri.lineTo(0, height - insetY * 1.15);
  innerTri.closePath();
  outerTri.holes.push(innerTri);

  const tympShape = new THREE.Shape();
  tympShape.moveTo(-hw + insetX * 0.85, insetY * 0.75);
  tympShape.lineTo(hw - insetX * 0.85, insetY * 0.75);
  tympShape.lineTo(0, height - insetY * 0.95);
  tympShape.closePath();

  const frameGeo = new THREE.ExtrudeGeometry(outerTri, { depth, bevelEnabled: false });
  const tympGeo = new THREE.ExtrudeGeometry(tympShape, { depth: depth * 0.62, bevelEnabled: false });

  if (axis === 'z') {
    const zFrame = dir > 0 ? cz - 0.008 : cz - depth + 0.008;
    const zTymp = dir > 0 ? cz - 0.010 : cz - depth * 0.62 + 0.010;
    trimOut.push(frameGeo.translate(cx, yBase, zFrame));
    tympanumOut.push(tympGeo.translate(cx, yBase, zTymp));
    if (withBedCornice) {
      trimOut.push(box(width + 0.02, 0.026, depth + 0.016, cx, yBase + 0.012, cz + dir * (depth * 0.44)));
    }
  } else {
    frameGeo.rotateY(Math.PI / 2);
    tympGeo.rotateY(Math.PI / 2);
    const xFrame = dir > 0 ? cx - 0.008 : cx - depth + 0.008;
    const xTymp = dir > 0 ? cx - 0.010 : cx - depth * 0.62 + 0.010;
    trimOut.push(frameGeo.translate(xFrame, yBase, cz));
    tympanumOut.push(tympGeo.translate(xTymp, yBase, cz));
    if (withBedCornice) {
      trimOut.push(box(depth + 0.016, 0.026, width + 0.02, cx + dir * (depth * 0.44), yBase + 0.012, cz));
    }
  }
}

/**
 * Push a genuine deeply-recessed Georgian 12-over-12 sash window along ±Z or ±X:
 * - Deep brick reveal pocket (jambs + splayed brick flat-arch lintel) casting crisp shadow
 * - Dark reflective glazing plane deeply recessed behind slender hair-thin white muntins
 * - Projecting Pennsylvania marble sill and tapered trapezoidal marble keystone
 */
function pushRecessedGeorgianWindow(
  glassOut: Batch,
  trimOut: Batch,
  marbleOut: Batch,
  brickOut: Batch,
  wx: number,
  wy: number,
  wz: number,
  axis: 'z' | 'x',
  dir: 1 | -1,
  w: number,
  h: number,
  stats?: WindowStats,
  withKeystone = true,
  isBasement = false,
): void {
  const revealDepth = isBasement ? 0.026 : 0.038;
  const frameT = isBasement ? 0.0085 : 0.0095;
  const muntinW = isBasement ? 0.0040 : 0.0042;
  const hw = w / 2;
  const hh = h / 2;

  if (axis === 'z') {
    const jambW = 0.018;
    const lintelH = isBasement ? 0.022 : 0.048;
    for (const sx of [-1, 1]) {
      brickOut.push(box(jambW, h + 0.012, revealDepth, wx + sx * (hw + jambW * 0.42), wy, wz + dir * (revealDepth * 0.34)));
    }
    brickOut.push(box(w + jambW * 2.2, lintelH, revealDepth + 0.006, wx, wy + hh + lintelH * 0.48, wz + dir * (revealDepth * 0.38)));

    const glassZ = wz + dir * 0.005;
    glassOut.push(box(w - frameT * 1.2, h - frameT * 1.2, 0.010, wx, wy, glassZ));

    const sashZ = wz + dir * 0.014;
    trimOut.push(box(w + 0.002, frameT, 0.014, wx, wy + hh - frameT * 0.45, sashZ));
    trimOut.push(box(w + 0.002, frameT, 0.014, wx, wy - hh + frameT * 0.45, sashZ));
    trimOut.push(box(frameT, h, 0.014, wx - hw + frameT * 0.45, wy, sashZ));
    trimOut.push(box(frameT, h, 0.014, wx + hw - frameT * 0.45, wy, sashZ));

    const muntinZ = wz + dir * 0.011;
    if (isBasement) {
      for (const frac of [-1 / 3, 1 / 3]) {
        trimOut.push(box(muntinW, h - frameT * 1.4, 0.008, wx + frac * (hw - frameT), wy, muntinZ));
      }
      trimOut.push(box(w - frameT * 1.4, muntinW * 1.25, 0.008, wx, wy, muntinZ));
    } else {
      trimOut.push(box(w - frameT, 0.0085, 0.012, wx, wy, sashZ + dir * 0.002));
      for (let c = 1; c < SASH_COLUMNS; c++) {
        const mx = wx - hw + frameT + ((w - frameT * 2) * c) / SASH_COLUMNS;
        trimOut.push(box(muntinW, h - frameT * 1.6, 0.008, mx, wy, muntinZ));
      }
      const innerH = h - frameT * 2;
      for (const sashDir of [-1, 1]) {
        for (let r = 1; r < SASH_ROWS_PER_SASH; r++) {
          const my = wy + sashDir * ((innerH * 0.5) * (r / SASH_ROWS_PER_SASH));
          trimOut.push(box(w - frameT * 1.6, muntinW, 0.008, wx, my, muntinZ));
        }
      }
    }

    marbleOut.push(box(w + 0.036, 0.020, revealDepth + 0.022, wx, wy - hh - 0.010, wz + dir * (revealDepth * 0.46)));
    if (withKeystone && !isBasement) {
      marbleOut.push(box(0.030, 0.056, revealDepth + 0.018, wx, wy + hh + lintelH * 0.50, wz + dir * (revealDepth * 0.48)));
      marbleOut.push(box(0.042, 0.016, revealDepth + 0.022, wx, wy + hh + lintelH + 0.001, wz + dir * (revealDepth * 0.52)));
    }
  } else {
    const jambW = 0.018;
    const lintelH = isBasement ? 0.022 : 0.048;
    for (const sz of [-1, 1]) {
      brickOut.push(box(revealDepth, h + 0.012, jambW, wx + dir * (revealDepth * 0.34), wy, wz + sz * (hw + jambW * 0.42)));
    }
    brickOut.push(box(revealDepth + 0.006, lintelH, w + jambW * 2.2, wx + dir * (revealDepth * 0.38), wy + hh + lintelH * 0.48, wz));

    const glassX = wx + dir * 0.005;
    glassOut.push(box(0.010, h - frameT * 1.2, w - frameT * 1.2, glassX, wy, wz));

    const sashX = wx + dir * 0.014;
    trimOut.push(box(0.014, frameT, w + 0.002, sashX, wy + hh - frameT * 0.45, wz));
    trimOut.push(box(0.014, frameT, w + 0.002, sashX, wy - hh + frameT * 0.45, wz));
    trimOut.push(box(0.014, h, frameT, sashX, wy, wz - hw + frameT * 0.45));
    trimOut.push(box(0.014, h, frameT, sashX, wy, wz + hw - frameT * 0.45));

    const muntinX = wx + dir * 0.011;
    trimOut.push(box(0.012, 0.0085, w - frameT, sashX + dir * 0.002, wy, wz));
    for (let c = 1; c < SASH_COLUMNS; c++) {
      const mz = wz - hw + frameT + ((w - frameT * 2) * c) / SASH_COLUMNS;
      trimOut.push(box(0.008, h - frameT * 1.6, muntinW, muntinX, wy, mz));
    }
    const innerH = h - frameT * 2;
    for (const sashDir of [-1, 1]) {
      for (let r = 1; r < SASH_ROWS_PER_SASH; r++) {
        const my = wy + sashDir * ((innerH * 0.5) * (r / SASH_ROWS_PER_SASH));
        trimOut.push(box(0.008, muntinW, w - frameT * 1.6, muntinX, my, wz));
      }
    }

    marbleOut.push(box(revealDepth + 0.022, 0.020, w + 0.036, wx + dir * (revealDepth * 0.46), wy - hh - 0.010, wz));
    if (withKeystone && !isBasement) {
      marbleOut.push(box(revealDepth + 0.018, 0.056, 0.030, wx + dir * (revealDepth * 0.48), wy + hh + lintelH * 0.50, wz));
      marbleOut.push(box(revealDepth + 0.022, 0.016, 0.042, wx + dir * (revealDepth * 0.52), wy + hh + lintelH + 0.001, wz));
    }
  }

  if (stats && !isBasement) {
    stats.windows += 1;
    stats.panes += SASH_PANES;
  }
}

/** Alternating long/short Pennsylvania marble corner quoins. */
function pushCornerQuoins(
  out: Batch,
  cx: number,
  cz: number,
  yStart: number,
  height: number,
  courses: number,
  longSide = 0.095,
  shortSide = 0.058,
): void {
  const ch = height / courses;
  for (let i = 0; i < courses; i++) {
    const longX = i % 2 === 0;
    const w = longX ? longSide : shortSide;
    const d = longX ? shortSide : longSide;
    out.push(box(w, ch * 0.86, d, cx, yStart + (i + 0.5) * ch, cz));
  }
}

/** Turned classical white wooden urn finial, seated solidly into yBase. */
function pushUrn(out: Batch, x: number, yBase: number, z: number, scale = 1.0): void {
  const pts: Plan[] = [
    [0.002, -0.008],
    [0.026, -0.008],
    [0.026, 0.010],
    [0.014, 0.020],
    [0.012, 0.030],
    [0.030, 0.052],
    [0.032, 0.072],
    [0.018, 0.088],
    [0.022, 0.096],
    [0.009, 0.106],
    [0.002, 0.118],
  ].map(([r, y]) => [r * scale, y * scale] as Plan);
  out.push(lathe(pts, x, yBase, z, 12));
}

/**
 * Pierced 3-arch (4-pier) brick chimney screen at each gable end (HABS & NPS real photos).
 * Flush with East/West brick gable wall with 3 tall, crisply daylight-pierced arches and stepped brick cap.
 */
function pushPiercedGableChimney(
  brickOut: Batch,
  xCenter: number,
  yBase: number,
  yTop: number,
): void {
  const thick = 0.135;
  const totalZ = 0.78;
  const numArches = 3;
  const pierW = 0.082;
  const archSpan = (totalZ - (numArches + 1) * pierW) / numArches; // ~0.151 (crisp readable daylight arches!)
  const archSpringY = yTop - 0.215;
  const archH = yTop - 0.052 - yBase;

  // Solid brick plinth integrating deeply into the gable wall
  brickOut.push(box(thick, 0.14, totalZ, xCenter, yBase + 0.04, 0));

  const zStart = -totalZ / 2;
  for (const sz of [-1, 1]) {
    brickOut.push(box(thick, archH, pierW * 0.56, xCenter, yBase + archH / 2, sz * (totalZ / 2 - pierW * 0.28)));
  }
  for (let i = 0; i < numArches; i++) {
    const zMid = zStart + pierW + archSpan / 2 + i * (archSpan + pierW);
    const bayW = archSpan + pierW;
    const hw = bayW / 2;
    const springLocal = archSpringY - yBase - 0.06;
    const outer: Plan[] = [
      [-hw, 0],
      [hw, 0],
      [hw, archH],
      [-hw, archH],
    ];
    const inner = semicircularArch(archSpan, Math.max(0.10, springLocal), 0.06, 0, 14);
    const archGeo = frameWithHole(outer, inner, thick);
    archGeo.rotateY(Math.PI / 2);
    archGeo.translate(xCenter - thick / 2, yBase, zMid);
    brickOut.push(archGeo);
  }

  // Continuous stepped corbeled brick crown cap (NO modern terracotta chimney pots)
  brickOut.push(box(thick + 0.022, 0.020, totalZ + 0.026, xCenter, yTop - 0.042, 0));
  brickOut.push(box(thick + 0.048, 0.024, totalZ + 0.054, xCenter, yTop - 0.019, 0));
  brickOut.push(box(thick + 0.030, 0.016, totalZ + 0.034, xCenter, yTop - 0.002, 0));
}

/**
 * Iconic West Gable Wall Clock & Rusticated Pennsylvania Grey-Stone Weight Trunk (+X face).
 * Slimmed and calibrated directly against HABS PA-1430 west elevation & north-wide.jpg so the
 * pale stone trunk clears the 1-storey arcade cleanly and the molded clock case sits gracefully
 * inside the red-brick gable peak.
 */
function pushWestGableWallClock(
  marbleOut: Batch,
  trimOut: Batch,
  darkDialOut: Batch,
  goldOut: Batch,
  xFace: number,
  yGround: number,
): void {
  // Grounded stone base pedestal (compact projection so zero messy clipping with arcade roof)
  marbleOut.push(box(0.10, 0.06, 0.23, xFace + 0.038, yGround + 0.03, 0));
  marbleOut.push(box(0.09, 0.56, 0.195, xFace + 0.034, yGround + 0.34, 0));

  // Tall rusticated pale-grey stone weight trunk rising cleanly above the arcade roof to the clock case
  const trunkY0 = 0.64;
  const trunkY1 = 1.24;
  const trunkH = trunkY1 - trunkY0;
  marbleOut.push(box(0.088, trunkH, 0.185, xFace + 0.032, (trunkY0 + trunkY1) / 2, 0));
  const courses = 8;
  const ch = trunkH / courses;
  for (let i = 0; i < courses; i++) {
    const cy = trunkY0 + (i + 0.5) * ch;
    const extraW = i % 2 === 0 ? 0.018 : 0.0;
    marbleOut.push(box(0.018, ch * 0.78, 0.190 + extraW, xFace + 0.078, cy, 0));
  }

  // Refined pale-marble & cream architectural wall clock case centered gracefully inside the brick gable
  const caseY0 = 1.235;
  const caseY1 = 1.495;
  const caseMidY = (caseY0 + caseY1) / 2; // 1.365
  marbleOut.push(box(0.105, caseY1 - caseY0, 0.295, xFace + 0.042, caseMidY, 0));
  // Subtle cream trim surround & scrolled side console brackets supporting the clock case overhang
  for (const sz of [-1, 1]) {
    marbleOut.push(box(0.085, 0.125, 0.048, xFace + 0.034, caseY0 - 0.052, sz * 0.112));
    const scroll = new THREE.CylinderGeometry(0.024, 0.024, 0.038, 10);
    scroll.rotateZ(Math.PI / 2);
    scroll.translate(xFace + 0.075, caseY0 - 0.022, sz * 0.118);
    trimOut.push(scroll);
  }
  pushTriangularPediment(trimOut, marbleOut, xFace + 0.045, caseY1 - 0.004, 0, 0.33, 0.105, 0.085, 'x', 1, true);

  // Recessed circular dark bronze clock dial + gilded chapter ring, numerals & hands
  const dialR = 0.104;
  const dialX = xFace + 0.095;
  const bezel = new THREE.CylinderGeometry(dialR + 0.014, dialR + 0.014, 0.014, 24);
  bezel.rotateZ(Math.PI / 2);
  bezel.translate(dialX, caseMidY, 0);
  trimOut.push(bezel);

  const face = new THREE.CylinderGeometry(dialR, dialR, 0.012, 24);
  face.rotateZ(Math.PI / 2);
  face.translate(dialX + 0.005, caseMidY, 0);
  darkDialOut.push(face);

  const ring = new THREE.TorusGeometry(dialR * 0.86, 0.0055, 8, 24);
  ring.rotateY(Math.PI / 2);
  ring.translate(dialX + 0.012, caseMidY, 0);
  goldOut.push(ring);

  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const tick = box(0.008, 0.015, 0.005, 0, 0, 0);
    tick.rotateX(a);
    tick.translate(dialX + 0.012, caseMidY + Math.cos(a) * dialR * 0.76, Math.sin(a) * dialR * 0.76);
    goldOut.push(tick);
  }
  const hHand = box(0.008, dialR * 0.48, 0.008, 0, dialR * 0.22, 0);
  hHand.rotateX(-0.95);
  hHand.translate(dialX + 0.014, caseMidY, 0);
  goldOut.push(hHand);
  const mHand = box(0.008, dialR * 0.68, 0.006, 0, dialR * 0.32, 0);
  mHand.rotateX(1.05);
  mHand.translate(dialX + 0.015, caseMidY, 0);
  goldOut.push(mHand);
}

/**
 * Circular oculus window with dark glass, 8 radial white spokes, circular molded frame,
 * and 4 cardinal Pennsylvania marble keystones/ears (N/S/E/W).
 */
function pushOculusWindow(
  glassOut: Batch,
  trimOut: Batch,
  marbleOut: Batch,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  axis: 'z' | 'x',
  dir: 1 | -1,
): void {
  const glassDisk = new THREE.CylinderGeometry(radius - 0.011, radius - 0.011, 0.014, 24);
  const ring = new THREE.TorusGeometry(radius, 0.015, 10, 24);
  const hub = new THREE.CylinderGeometry(0.018, 0.018, 0.015, 12);

  if (axis === 'z') {
    glassDisk.rotateX(Math.PI / 2);
    glassDisk.translate(cx, cy, cz + dir * 0.006);
    glassOut.push(glassDisk);

    ring.translate(cx, cy, cz + dir * 0.015);
    trimOut.push(ring);

    hub.rotateX(Math.PI / 2);
    hub.translate(cx, cy, cz + dir * 0.013);
    trimOut.push(hub);

    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 4;
      const sp = box(radius * 1.92, 0.0065, 0.011, 0, 0, 0);
      sp.rotateZ(a);
      sp.translate(cx, cy, cz + dir * 0.012);
      trimOut.push(sp);
    }
    marbleOut.push(box(0.034, 0.042, 0.028, cx, cy + radius + 0.014, cz + dir * 0.015));
    marbleOut.push(box(0.034, 0.042, 0.028, cx, cy - radius - 0.014, cz + dir * 0.015));
    marbleOut.push(box(0.042, 0.034, 0.028, cx - radius - 0.014, cy, cz + dir * 0.015));
    marbleOut.push(box(0.042, 0.034, 0.028, cx + radius + 0.014, cy, cz + dir * 0.015));
  } else {
    glassDisk.rotateZ(Math.PI / 2);
    glassDisk.translate(cx + dir * 0.006, cy, cz);
    glassOut.push(glassDisk);

    ring.rotateY(Math.PI / 2);
    ring.translate(cx + dir * 0.015, cy, cz);
    trimOut.push(ring);

    hub.rotateZ(Math.PI / 2);
    hub.translate(cx + dir * 0.013, cy, cz);
    trimOut.push(hub);

    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 4;
      const sp = box(0.011, 0.0065, radius * 1.92, 0, 0, 0);
      sp.rotateX(a);
      sp.translate(cx + dir * 0.012, cy, cz);
      trimOut.push(sp);
    }
    marbleOut.push(box(0.028, 0.042, 0.034, cx + dir * 0.015, cy + radius + 0.014, cz));
    marbleOut.push(box(0.028, 0.042, 0.034, cx + dir * 0.015, cy - radius - 0.014, cz));
    marbleOut.push(box(0.028, 0.034, 0.042, cx + dir * 0.015, cy, cz - radius - 0.014));
    marbleOut.push(box(0.028, 0.034, 0.042, cx + dir * 0.015, cy, cz + radius + 0.014));
  }
}

/** Open rectangular white Georgian balustrade centered at (cx, yBase, cz). */
function pushRectBalustrade(
  out: Batch,
  w: number,
  d: number,
  yBase: number,
  h: number,
  cx: number,
  cz: number,
): void {
  const hw = w / 2;
  const hd = d / 2;
  const railH = 0.016;
  const railT = 0.024;
  const postW = 0.036;
  const spacing = 0.056;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      out.push(box(postW, h + 0.014, postW, cx + sx * hw, yBase + h / 2 - 0.004, cz + sz * hd));
    }
  }

  const nxCount = Math.max(2, Math.floor((w - 0.06) / spacing));
  for (const sz of [-1, 1]) {
    const zPos = cz + sz * hd;
    out.push(box(w + postW * 0.6, railH, railT, cx, yBase + railH * 0.45, zPos));
    out.push(box(w + postW * 0.6, railH * 1.15, railT * 1.1, cx, yBase + h - railH * 0.5, zPos));
    for (let i = 1; i < nxCount; i++) {
      const bx = cx - hw + (w * i) / nxCount;
      out.push(box(0.012, h - railH, 0.012, bx, yBase + h / 2, zPos));
    }
  }

  const nzCount = Math.max(2, Math.floor((d - 0.06) / spacing));
  for (const sx of [-1, 1]) {
    const xPos = cx + sx * hw;
    out.push(box(railT, railH, d + postW * 0.6, xPos, yBase + railH * 0.45, cz));
    out.push(box(railT * 1.1, railH * 1.15, d + postW * 0.6, xPos, yBase + h - railH * 0.5, cz));
    for (let i = 1; i < nzCount; i++) {
      const bz = cz - hd + (d * i) / nzCount;
      out.push(box(0.012, h - railH, 0.012, xPos, yBase + h / 2, bz));
    }
  }
}

export function buildIndependenceHall(ctx: ArchitectureBuilderContext): void {
  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode?: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `independence-hall:${name}`;
    return mesh;
  };

  // Calibrated Philadelphia Georgian PBR materials tuned directly against NPS & HABS color photography
  const georgianBrick = stone(ctx, 0x823527, 0.89, 0.04, 'masonry');
  const marbleBelt = stone(ctx, 0xc9c5bb, 0.58, 0.05, 'marble');
  const trimWhite = stone(ctx, 0xf2efe6, 0.54, 0.04, 'plaster');
  const slateRoof = stone(ctx, 0x353d46, 0.80, 0.08, 'masonry');
  const windowGlass = stone(ctx, 0x0e1620, 0.12, 0.42, 'architecturalGlass');
  const darkClockDial = stone(ctx, 0x26201a, 0.36, 0.14, 'plaster');
  const clockDialFace = stone(ctx, 0xdbe4e2, 0.28, 0.08, 'plaster');
  const clockInk = stone(ctx, 0x1a1c20, 0.40, 0.14, 'wroughtIron');
  const gildedBronze = stone(ctx, 0xe0b858, 0.24, 0.88, 'gildedMetal');
  const bellBronze = stone(ctx, 0x5b4834, 0.38, 0.78, 'bronze');
  const plazaStone = stone(ctx, 0x968c80, 0.90, 0.04, 'sandstone');
  const ironDark = stone(ctx, 0x20242a, 0.48, 0.62, 'wroughtIron');

  // Core datum constants (1 u = 10 m)
  const plazaTop = 0.055;
  const plinthH = 0.16;
  const mainEavesY = 1.285;
  const corniceTopY = 1.365;
  const roofDeckY = 1.675;
  const chimneyTopY = 2.09;

  // South brick stair tower true HABS PA-1430 footprint (34'-2⅛" square, projecting 31'-0" = 0.945 u south)
  const towerW = 1.04;
  const towerD = 1.04;
  const towerSouthZ = -(MAIN_D / 2) - 0.945; // -1.625
  const towerZ = towerSouthZ + towerD / 2;   // -1.105

  const sashStats: WindowStats = { windows: 0, panes: 0 };
  const windowBayStats = {
    northUpper: 9,
    northLower: 8,
    southUpper: 6,
    southLower: 6,
  };

  // =========================================================================
  // 1. CHESTNUT STREET PLAZA, SIDEWALK CURB & NORTH ENTRY STEPS
  // =========================================================================
  const plazaGeos: Batch = [];
  plazaGeos.push(box(8.82, plazaTop, 3.60, 0, plazaTop / 2, -0.10));
  plazaGeos.push(box(8.82, 0.044, 0.09, 0, 0.022, 1.70));

  // Crisp Pennsylvania marble North entrance steps + dark wrought-iron handrails & downspouts
  const mainMarble: Batch = [];
  const stepCount = 4;
  const stepW = 0.62;
  for (let s = 0; s < stepCount; s++) {
    const sh = 0.032;
    const sd = 0.34 - s * 0.055;
    mainMarble.push(
      box(stepW + (stepCount - 1 - s) * 0.04, sh, sd, 0, plazaTop + s * sh + sh / 2, MAIN_D / 2 + sd / 2),
    );
  }
  const ironGeos: Batch = [];
  for (const sx of [-1, 1]) {
    const rx = sx * (stepW * 0.45);
    ironGeos.push(bar([rx, plazaTop + 0.01, MAIN_D / 2 + 0.31], [rx, plazaTop + 0.19, MAIN_D / 2 + 0.31], 0.008));
    ironGeos.push(bar([rx, plazaTop + 0.10, MAIN_D / 2 + 0.08], [rx, plazaTop + 0.28, MAIN_D / 2 + 0.08], 0.008));
    ironGeos.push(bar([rx, plazaTop + 0.19, MAIN_D / 2 + 0.31], [rx, plazaTop + 0.28, MAIN_D / 2 + 0.08], 0.009));
    ironGeos.push(bar([rx, plazaTop + 0.06, MAIN_D / 2 + 0.195], [rx, plazaTop + 0.235, MAIN_D / 2 + 0.195], 0.006));
  }
  for (const sx of [-1, 1]) {
    const dx = sx * (MAIN_W / 2 - 0.10);
    const dz = MAIN_D / 2 + 0.012;
    ironGeos.push(cylinder(0.011, 0.011, mainEavesY - plazaTop + 0.02, dx, plazaTop - 0.005, dz, 8));
    ironGeos.push(box(0.042, 0.048, 0.036, dx, mainEavesY - 0.01, dz + 0.004));
  }
  add('c01-chestnut-plaza-and-steps', plazaGeos, plazaStone, 'foundation', [0, -0.05, 0]);
  add('c01-iron-handrails-and-downspouts', ironGeos, ironDark, 'facade', [0, 0.02, 0.05], 'dark');

  // =========================================================================
  // 2. MAIN GEORGIAN RED-BRICK HALL (9-BAY NORTH, DECKED GABLE, WEST WALL CLOCK)
  // =========================================================================
  const mainBrick: Batch = [];
  const northTablets: Batch = [];
  const mainTrim: Batch = [];
  const mainWindows: Batch = [];
  const northDoorGeos: Batch = [];

  mainBrick.push(box(MAIN_W + 0.036, plinthH, MAIN_D + 0.036, 0, plazaTop + plinthH / 2, 0));
  const waterTableY = plazaTop + plinthH;
  mainMarble.push(box(MAIN_W + 0.056, 0.036, MAIN_D + 0.056, 0, waterTableY + 0.018, 0));

  const bodyH = mainEavesY - (waterTableY + 0.02);
  mainBrick.push(box(MAIN_W, bodyH, MAIN_D, 0, waterTableY + 0.02 + bodyH / 2, 0));

  const beltY = 0.745;
  mainMarble.push(box(MAIN_W + 0.044, 0.050, MAIN_D + 0.044, 0, beltY + 0.025, 0));

  // Alternating long/short Pennsylvania marble corner quoins on Main Hall corners ONLY
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushCornerQuoins(
        mainMarble,
        sx * (MAIN_W / 2 - 0.014),
        sz * (MAIN_D / 2 - 0.014),
        waterTableY + 0.036,
        mainEavesY - (waterTableY + 0.036),
        12,
        0.092,
        0.056,
      );
    }
  }

  // Full trapezoidal red-brick gable end walls at East (-X) and West (+X)
  const gableH = roofDeckY - mainEavesY + 0.02;
  for (const sx of [-1, 1]) {
    mainBrick.push(brickGableEndWall(sx * (MAIN_W / 2 - 0.048), 0.10, MAIN_D, 0.44, mainEavesY - 0.01, gableH));
  }

  // Heavy dentilled white Georgian eaves cornice on NORTH & SOUTH eaves, returning cleanly around E/W corners
  // (leaving the East & West brick gable faces unbroken, matching HABS west elevation!)
  for (const sz of [-1, 1]) {
    mainTrim.push(box(MAIN_W + 0.08, 0.032, 0.085, 0, mainEavesY + 0.016, sz * (MAIN_D / 2 + 0.008)));
    mainTrim.push(box(MAIN_W + 0.13, 0.044, 0.125, 0, mainEavesY + 0.054, sz * (MAIN_D / 2 + 0.022)));
    for (let x = -1.56; x <= 1.561; x += 0.115) {
      mainTrim.push(box(0.024, 0.022, 0.036, x, mainEavesY + 0.030, sz * (MAIN_D / 2 + 0.042)));
    }
    // Short classical cornice returns on East & West gable corners (0.16 u return!)
    for (const sx of [-1, 1]) {
      mainTrim.push(box(0.055, 0.044, 0.18, sx * (MAIN_W / 2 + 0.012), mainEavesY + 0.054, sz * (MAIN_D / 2 - 0.035)));
    }
  }
  // Raking white wooden gable verge cornices along East & West gable slopes
  const slopeRun = MAIN_D / 2 - 0.22;
  const slopeRise = roofDeckY - corniceTopY + 0.02;
  const slopeLen = Math.hypot(slopeRun + 0.04, slopeRise + 0.02);
  const slopeAng = Math.atan2(slopeRise, slopeRun);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rake = box(0.048, 0.032, slopeLen, 0, 0, 0);
      rake.rotateX(sz * slopeAng);
      rake.translate(sx * (MAIN_W / 2 + 0.008), corniceTopY + slopeRise * 0.48, sz * (0.22 + slopeRun * 0.50));
      mainTrim.push(rake);
    }
  }

  // Main Hall North 9-bay rhythm (Chestnut Street, z = +MAIN_D / 2)
  const bayPitch = 0.335;
  const zNorth = MAIN_D / 2;
  const zSouth = -MAIN_D / 2;
  const yFloor1 = 0.495;
  const yFloor2 = 1.055;
  const yBasement = plazaTop + 0.088;

  for (let b = -4; b <= 4; b++) {
    const bx = b * bayPitch;
    pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, bx, yFloor2, zNorth, 'z', 1, 0.162, 0.268, sashStats);
    northTablets.push(box(0.178, 0.068, 0.018, bx, beltY + 0.092, zNorth + 0.011));

    if (b === 0) {
      // Authentic Chestnut Street flat-headed Georgian classical doorway (NO triangular pediment, NO fanlight — refs/north-chestnut.jpg!)
      const doorY0 = plazaTop + 0.125;
      const doorH = 0.345;
      const doorW = 0.184;
      mainBrick.push(box(doorW + 0.056, doorH + 0.095, 0.024, 0, doorY0 + (doorH + 0.09) / 2, zNorth + 0.006));
      northDoorGeos.push(box(doorW, doorH, 0.022, 0, doorY0 + doorH / 2, zNorth + 0.014));
      for (const sx of [-1, 1]) {
        northDoorGeos.push(box(0.064, 0.125, 0.012, sx * 0.044, doorY0 + 0.095, zNorth + 0.024));
        northDoorGeos.push(box(0.064, 0.105, 0.012, sx * 0.044, doorY0 + 0.245, zNorth + 0.024));
      }
      // Flanking flat classical pilasters & molded flat entablature (width = 0.264 u, height = 0.435 u)
      for (const sx of [-1, 1]) {
        northDoorGeos.push(box(0.036, 0.415, 0.038, sx * 0.108, doorY0 + 0.2075, zNorth + 0.022));
      }
      // Rectangular transom sash (4 panes)
      mainWindows.push(box(doorW - 0.014, 0.054, 0.010, 0, doorY0 + doorH + 0.036, zNorth + 0.012));
      northDoorGeos.push(box(doorW + 0.016, 0.014, 0.028, 0, doorY0 + doorH + 0.006, zNorth + 0.018));
      for (const tx of [-0.042, 0, 0.042]) {
        northDoorGeos.push(box(0.005, 0.056, 0.012, tx, doorY0 + doorH + 0.036, zNorth + 0.016));
      }
      // Crisp flat molded classical cornice head (no triangular pediment!)
      northDoorGeos.push(box(0.264, 0.026, 0.054, 0, doorY0 + 0.422, zNorth + 0.028));
    } else {
      pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, bx, yFloor1, zNorth, 'z', 1, 0.162, 0.295, sashStats);
      pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, bx, yBasement, zNorth + 0.018, 'z', 1, 0.145, 0.098, undefined, false, true);
    }
  }

  // Main Hall South facade (z = -MAIN_D / 2): 3 bays left & 3 bays right of south brick tower
  const southFlankXs = [-1.40, -1.10, -0.80, 0.80, 1.10, 1.40];
  for (const bx of southFlankXs) {
    pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, bx, yFloor1, zSouth, 'z', -1, 0.158, 0.285, sashStats);
    pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, bx, yFloor2, zSouth, 'z', -1, 0.158, 0.262, sashStats);
  }

  // East (-X) end wall: 2-bay windows + gable attic window
  for (const ez of [-0.38, 0.38]) {
    pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, -MAIN_W / 2, yFloor1, ez, 'x', -1, 0.154, 0.275, sashStats);
    pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, -MAIN_W / 2, yFloor2, ez, 'x', -1, 0.154, 0.255, sashStats);
  }
  pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, -MAIN_W / 2, 1.42, 0, 'x', -1, 0.130, 0.160, undefined, false, true);

  // West (+X) end wall: iconic rusticated stone weight trunk & pedimented wall clock + flanking windows
  const westClockDialGeos: Batch = [];
  const westClockGoldGeos: Batch = [];
  pushWestGableWallClock(mainMarble, mainTrim, westClockDialGeos, westClockGoldGeos, MAIN_W / 2, plazaTop);
  for (const wz of [-0.43, 0.43]) {
    pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, MAIN_W / 2, yFloor1, wz, 'x', 1, 0.148, 0.268, sashStats);
    pushRecessedGeorgianWindow(mainWindows, mainTrim, mainMarble, mainBrick, MAIN_W / 2, yFloor2, wz, 'x', 1, 0.148, 0.250, sashStats);
  }

  const hallMesh = add('c02-central-georgian-brick-hall', mainBrick, georgianBrick, 'structure', [0, 0.12, 0]);
  if (hallMesh) {
    hallMesh.userData = {
      widthM: 32.6,
      depthM: 13.6,
      bayCountNorth: 9,
      historicalScope: HISTORICAL_SCOPE,
    };
  }
  const mainMarbleMesh = add('c02-marble-belt-courses-and-keystones', mainMarble, marbleBelt, 'facade', [0, 0.15, 0]);
  if (mainMarbleMesh) {
    mainMarbleMesh.userData = {
      continuousWhiteLintel: false,
      windowHeads: 'splayed brick flat arch with single trapezoidal Pennsylvania marble keystone',
    };
  }
  const tabletsMesh = add('c02-marble-tablets-below-upper-north-windows', northTablets, marbleBelt, 'facade', [0, 0.16, 0.04]);
  if (tabletsMesh) {
    tabletsMesh.userData = { count: 9, tabletCount: 9, northOnly: true, facade: 'north-only' };
  }
  const doorMesh = add('c03-north-entrance-double-door', northDoorGeos, trimWhite, 'facade', [0, 0.12, 0.06]);
  if (doorMesh) {
    doorMesh.userData = {
      leafCount: 2,
      flatCasing: true,
      pedimented: false,
      fanlight: false,
      doorWidthU: 0.264,
      doorHeightU: 0.435,
    };
  }
  add('c03-west-gable-wall-clock-face', westClockDialGeos, darkClockDial, 'facade', [0.06, 0.15, 0], 'dark');
  add('c03-west-gable-wall-clock-gilding', westClockGoldGeos, gildedBronze, 'facade', [0.07, 0.15, 0], 'accent');

  // =========================================================================
  // 3. DECKED GABLE SLATE ROOF, ROOF-DECK BALUSTRADE & PIERCED 3-ARCH GABLE CHIMNEYS
  // =========================================================================
  const mainRoofGeos: Batch = [];
  mainRoofGeos.push(deckedGableRoof(MAIN_W + 0.04, MAIN_D + 0.10, 0.44, corniceTopY - 0.008, roofDeckY - corniceTopY + 0.008, 0, 0));
  const roofMesh = add('c04-main-hipped-slate-roof', mainRoofGeos, slateRoof, 'crown', [0, 0.55, 0], 'dark');
  if (roofMesh) {
    roofMesh.userData = { roofForm: 'decked-gable', deckHeightU: roofDeckY };
  }

  const roofBalustradeGeos: Batch = [];
  pushRectBalustrade(roofBalustradeGeos, 2.98, 0.42, roofDeckY - 0.004, 0.14, 0, 0);
  const roofBalMesh = add('c03-rooftop-balustrade-between-chimneys', roofBalustradeGeos, trimWhite, 'crown', [0, 0.60, 0]);
  if (roofBalMesh) {
    roofBalMesh.userData = {
      spansBetweenChimneys: true,
      coversBetweenChimneys: true,
      balustersPerLongRun: Math.max(2, Math.floor((2.98 - 0.06) / 0.056)) - 1,
      deckY: roofDeckY,
    };
  }

  const chimneyBrickGeos: Batch = [];
  const chimneyCenterX = MAIN_W / 2 - 0.055; // 1.575
  for (const sx of [-1, 1]) {
    pushPiercedGableChimney(chimneyBrickGeos, sx * chimneyCenterX, roofDeckY - 0.12, chimneyTopY);
  }
  const chimneyMesh = add('c04-two-corbeled-end-chimneys', chimneyBrickGeos, georgianBrick, 'crown', [0, 0.64, 0]);
  if (chimneyMesh) {
    chimneyMesh.userData = {
      count: 2,
      chimneyCount: 2,
      centersX: [-chimneyCenterX, chimneyCenterX],
      form: 'pierced-three-arch-gable-screens',
      archesPerChimney: 3,
      piersPerChimney: 4,
      clayPotsPerChimney: 0,
    };
  }

  // =========================================================================
  // 4. SOUTH BRICK STAIR TOWER (TRUE 0.945 u PROJECTION, PORTICO, PALLADIAN WINDOW,
  //    STAGE 2 OCULUS + FULL-WIDTH PEDIMENTS, STAGE 3 UPPER BRICK WINDOW + ATTIC PARAPET)
  // =========================================================================
  const towerBrick: Batch = [];
  const towerMarble: Batch = [];
  const towerTrim: Batch = [];

  towerBrick.push(box(towerW + 0.032, plinthH, towerD + 0.032, 0, plazaTop + plinthH / 2, towerZ));
  towerMarble.push(box(towerW + 0.052, 0.036, towerD + 0.052, 0, waterTableY + 0.018, towerZ));
  towerBrick.push(box(towerW, bodyH, towerD, 0, waterTableY + 0.02 + bodyH / 2, towerZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      towerBrick.push(box(0.068, bodyH, 0.068, sx * (towerW / 2 - 0.022), waterTableY + 0.02 + bodyH / 2, towerZ + sz * (towerD / 2 - 0.022)));
    }
  }
  towerMarble.push(box(towerW + 0.044, 0.050, towerD + 0.044, 0, beltY + 0.025, towerZ));
  towerTrim.push(box(towerW + 0.06, 0.032, towerD + 0.06, 0, mainEavesY + 0.016, towerZ));
  towerTrim.push(box(towerW + 0.12, 0.044, towerD + 0.12, 0, mainEavesY + 0.054, towerZ));

  // East & West flanks of Stage 1 brick tower: 2 stacked 12-over-12 windows on each flank
  const flankWinZ = -1.16;
  for (const sx of [-1, 1] as const) {
    const xFace = sx * (towerW / 2);
    pushRecessedGeorgianWindow(mainWindows, mainTrim, towerMarble, towerBrick, xFace, yFloor1, flankWinZ, 'x', sx, 0.165, 0.285, sashStats);
    pushRecessedGeorgianWindow(mainWindows, mainTrim, towerMarble, towerBrick, xFace, yFloor2, flankWinZ, 'x', sx, 0.165, 0.265, sashStats);
  }

  // --- South Entrance Portico (z = towerSouthZ = -1.625, HABS 1939 refined proportions) ---
  towerMarble.push(box(0.66, 0.042, 0.22, 0, plazaTop + 0.021, towerSouthZ - 0.11));
  towerMarble.push(box(0.56, 0.042, 0.16, 0, plazaTop + 0.063, towerSouthZ - 0.08));
  const porticoFloorY = plazaTop + 0.084; // 0.139
  const colTopY = 0.655;
  const colH = colTopY - porticoFloorY;
  for (const sx of [-1, 1]) {
    const cx = sx * 0.205;
    const cz = towerSouthZ - 0.112;
    // Molded square plinth + Attic torus base
    towerTrim.push(box(0.076, 0.022, 0.076, cx, porticoFloorY + 0.011, cz));
    towerTrim.push(cylinder(0.036, 0.034, 0.016, cx, porticoFloorY + 0.021, cz, 16));
    // Slender round tapered white Doric/Tuscan shaft
    towerTrim.push(cylinder(0.032, 0.026, colH - 0.070, cx, porticoFloorY + 0.036, cz, 16));
    // Crisp necking ring + convex echinus + square abacus capital
    towerTrim.push(cylinder(0.027, 0.038, 0.020, cx, colTopY - 0.035, cz, 16));
    towerTrim.push(box(0.080, 0.016, 0.080, cx, colTopY - 0.008, cz));
    // Engaged back pilaster on brick wall
    towerTrim.push(box(0.058, colH, 0.032, cx, porticoFloorY + colH / 2, towerSouthZ - 0.012));
  }
  // Refined slim architrave, Doric triglyph-metope frieze & crisp overhanging cornice (H = 0.086)
  towerTrim.push(box(0.52, 0.022, 0.162, 0, colTopY + 0.011, towerSouthZ - 0.078));
  towerTrim.push(box(0.50, 0.036, 0.152, 0, colTopY + 0.040, towerSouthZ - 0.074));
  for (const tx of [-0.205, -0.102, 0, 0.102, 0.205]) {
    towerTrim.push(box(0.020, 0.035, 0.014, tx, colTopY + 0.040, towerSouthZ - 0.152));
  }
  towerTrim.push(box(0.60, 0.028, 0.202, 0, colTopY + 0.072, towerSouthZ - 0.092));

  // Deeply recessed South panelled double door (with 2 crisp dark glass middle-upper panes)
  const sDoorW = 0.23;
  const sDoorH = 0.455;
  towerTrim.push(box(sDoorW + 0.036, sDoorH + 0.02, 0.020, 0, porticoFloorY + sDoorH / 2, towerSouthZ - 0.004));
  for (const sx of [-1, 1]) {
    towerTrim.push(box(0.082, 0.165, 0.014, sx * 0.054, porticoFloorY + 0.10, towerSouthZ - 0.015));
    mainWindows.push(box(0.072, 0.140, 0.008, sx * 0.054, porticoFloorY + 0.305, towerSouthZ - 0.015));
    towerTrim.push(box(0.082, 0.045, 0.014, sx * 0.054, porticoFloorY + 0.415, towerSouthZ - 0.015));
  }

  // --- Grand South Palladian / Venetian Window (y = 0.742 .. 1.28, HABS close-up proportions) ---
  const palY0 = colTopY + 0.086; // 0.741 (seated cleanly on portico cornice!)
  const palCenterW = 0.255;
  const palSideW = 0.108;
  const palRectH = 0.335;
  const palArchR = palCenterW / 2; // 0.1275
  const palSpringY = palY0 + palRectH; // 1.076
  const palZ = towerSouthZ - 0.011;

  towerTrim.push(box(0.62, 0.024, 0.052, 0, palY0 + 0.012, towerSouthZ - 0.022));
  // 4 slender fluted white Ionic pilasters standing crisply proud with paired volute scrolls
  const pilXs = [-0.292, -0.145, 0.145, 0.292];
  for (const px of pilXs) {
    towerTrim.push(box(0.032, palRectH + 0.016, 0.044, px, palY0 + (palRectH + 0.016) / 2, towerSouthZ - 0.018));
    // Subtle vertical flute ribs on each pilaster face
    for (const fs of [-0.008, 0.008]) {
      towerTrim.push(box(0.005, palRectH - 0.02, 0.008, px + fs, palY0 + palRectH / 2 + 0.008, towerSouthZ - 0.042));
    }
    towerTrim.push(box(0.044, 0.022, 0.050, px, palSpringY + 0.008, towerSouthZ - 0.020));
    for (const vs of [-1, 1]) {
      const vol = new THREE.CylinderGeometry(0.010, 0.010, 0.052, 8);
      vol.rotateX(Math.PI / 2);
      vol.translate(px + vs * 0.020, palSpringY + 0.006, towerSouthZ - 0.020);
      towerTrim.push(vol);
    }
  }
  for (const sx of [-1, 1]) {
    const midX = sx * 0.219;
    towerTrim.push(box(0.186, 0.044, 0.062, midX, palSpringY + 0.038, towerSouthZ - 0.028));
    towerTrim.push(box(0.208, 0.018, 0.074, midX, palSpringY + 0.064, towerSouthZ - 0.032));
    mainWindows.push(box(palSideW - 0.008, palRectH - 0.020, 0.010, midX, palY0 + palRectH / 2 + 0.006, towerSouthZ - 0.005));
    mainTrim.push(box(0.0044, palRectH - 0.018, 0.009, midX, palY0 + palRectH / 2 + 0.006, palZ));
    for (let r = 1; r <= 4; r++) {
      mainTrim.push(box(palSideW - 0.008, 0.0044, 0.009, midX, palY0 + (palRectH * r) / 5, palZ));
    }
  }
  mainWindows.push(box(palCenterW - 0.012, palRectH - 0.008, 0.010, 0, palY0 + palRectH / 2 + 0.006, towerSouthZ - 0.005));
  const palArchDisk = new THREE.CylinderGeometry(palArchR - 0.006, palArchR - 0.006, 0.010, 24);
  palArchDisk.rotateX(Math.PI / 2);
  palArchDisk.translate(0, palSpringY, towerSouthZ - 0.005);
  mainWindows.push(palArchDisk);

  // Delicate hair-thin muntins + authentic Gothic/Georgian intersecting curved arch tracery
  for (const mx of [-0.076, -0.025, 0.025, 0.076]) {
    mainTrim.push(box(0.0044, palRectH + palArchR * 0.62, 0.009, mx, palY0 + (palRectH + palArchR * 0.62) / 2, palZ));
  }
  for (let r = 1; r <= 5; r++) {
    mainTrim.push(box(palCenterW - 0.010, 0.0044, 0.009, 0, palY0 + (palRectH * r) / 5.5, palZ));
  }
  for (let k = 0; k < 5; k++) {
    const a = (Math.PI * (k + 1)) / 6;
    mainTrim.push(
      bar(
        [0, palSpringY, palZ],
        [Math.cos(a) * (palArchR - 0.005), palSpringY + Math.sin(a) * (palArchR - 0.005), palZ],
        0.0038,
      ),
    );
  }
  const innerArchRing = new THREE.TorusGeometry(palArchR * 0.56, 0.004, 8, 16, Math.PI);
  innerArchRing.translate(0, palSpringY, palZ);
  mainTrim.push(innerArchRing);
  const outerArchRing = new THREE.TorusGeometry(palArchR + 0.015, 0.018, 10, 24, Math.PI);
  outerArchRing.translate(0, palSpringY, towerSouthZ - 0.018);
  towerTrim.push(outerArchRing);
  // Sculpted fluted fan keystone crowning the Palladian arch
  towerTrim.push(box(0.042, 0.060, 0.044, 0, palSpringY + palArchR + 0.020, towerSouthZ - 0.026));
  towerTrim.push(box(0.054, 0.016, 0.048, 0, palSpringY + palArchR + 0.048, towerSouthZ - 0.028));

  // --- Brick Tower Stage 2: Oculus & Full-Width Mitered Triangular Pediments (y = 1.31 .. 2.06) ---
  const st2W = 0.96;
  const st2Y0 = 1.31;
  const st2Y1 = 1.88;
  towerBrick.push(box(st2W, st2Y1 - st2Y0, st2W, 0, (st2Y0 + st2Y1) / 2, towerZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      towerBrick.push(box(0.062, st2Y1 - st2Y0, 0.062, sx * (st2W / 2 - 0.018), (st2Y0 + st2Y1) / 2, towerZ + sz * (st2W / 2 - 0.018)));
    }
  }
  for (const p of [-0.21, 0.21]) {
    for (const sz of [-1, 1]) {
      towerBrick.push(box(0.052, st2Y1 - st2Y0 - 0.02, 0.022, p, (st2Y0 + st2Y1) / 2, towerZ + sz * (st2W / 2 + 0.004)));
    }
    for (const sx of [-1, 1]) {
      towerBrick.push(box(0.022, st2Y1 - st2Y0 - 0.02, 0.052, sx * (st2W / 2 + 0.004), (st2Y0 + st2Y1) / 2, towerZ + p));
    }
  }
  const oculusY = 1.62;
  const oculusR = 0.112;
  const towerUpperTrim: Batch = [];
  pushOculusWindow(mainWindows, towerUpperTrim, towerMarble, 0, oculusY, towerZ - st2W / 2, oculusR, 'z', -1);
  pushOculusWindow(mainWindows, towerUpperTrim, towerMarble, 0, oculusY, towerZ + st2W / 2, oculusR, 'z', 1);
  pushOculusWindow(mainWindows, towerUpperTrim, towerMarble, st2W / 2, oculusY, towerZ, oculusR, 'x', 1);
  pushOculusWindow(mainWindows, towerUpperTrim, towerMarble, -st2W / 2, oculusY, towerZ, oculusR, 'x', -1);

  // Clean continuous horizontal cornice around all 4 faces of Stage 2 + exact-mitered full-width pediments on S, E, W
  const pedY = 1.86;
  const pedH = 0.21;
  towerUpperTrim.push(box(st2W + 0.075, 0.032, st2W + 0.075, 0, pedY + 0.012, towerZ));
  pushTriangularPediment(towerUpperTrim, towerBrick, 0, pedY + 0.014, towerZ - st2W / 2, st2W + 0.02, pedH, 0.052, 'z', -1, false);
  pushTriangularPediment(towerUpperTrim, towerBrick, st2W / 2, pedY + 0.014, towerZ, st2W + 0.02, pedH, 0.052, 'x', 1, false);
  pushTriangularPediment(towerUpperTrim, towerBrick, -st2W / 2, pedY + 0.014, towerZ, st2W + 0.02, pedH, 0.052, 'x', -1, false);

  // --- Brick Tower Stage 3: Upper Brick Window Storey + Dentilled Cornice + Panelled White Attic Parapet ---
  const st3W = 0.84;
  const st3Y0 = 1.88;
  const st3Y1 = 2.48;
  towerBrick.push(box(st3W, st3Y1 - st3Y0, st3W, 0, (st3Y0 + st3Y1) / 2, towerZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      towerBrick.push(box(0.056, st3Y1 - st3Y0, 0.056, sx * (st3W / 2 - 0.015), (st3Y0 + st3Y1) / 2, towerZ + sz * (st3W / 2 - 0.015)));
    }
  }
  const st3WinY = 2.22;
  pushRecessedGeorgianWindow(mainWindows, towerUpperTrim, towerMarble, towerBrick, 0, st3WinY, towerZ - st3W / 2, 'z', -1, 0.165, 0.255, sashStats);
  pushRecessedGeorgianWindow(mainWindows, towerUpperTrim, towerMarble, towerBrick, 0, st3WinY, towerZ + st3W / 2, 'z', 1, 0.165, 0.255, sashStats);
  pushRecessedGeorgianWindow(mainWindows, towerUpperTrim, towerMarble, towerBrick, st3W / 2, st3WinY, towerZ, 'x', 1, 0.165, 0.255, sashStats);
  pushRecessedGeorgianWindow(mainWindows, towerUpperTrim, towerMarble, towerBrick, -st3W / 2, st3WinY, towerZ, 'x', -1, 0.165, 0.255, sashStats);

  towerUpperTrim.push(box(st3W + 0.06, 0.036, st3W + 0.06, 0, 2.488, towerZ));
  towerUpperTrim.push(box(st3W + 0.13, 0.044, st3W + 0.13, 0, 2.532, towerZ));
  const atticW = 0.80;
  towerUpperTrim.push(box(atticW, 0.125, atticW, 0, 2.615, towerZ));
  towerUpperTrim.push(box(atticW + 0.045, 0.022, atticW + 0.045, 0, 2.680, towerZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const ux = sx * (atticW / 2 - 0.015);
      const uz = towerZ + sz * (atticW / 2 - 0.015);
      towerUpperTrim.push(box(0.068, 0.145, 0.068, ux, 2.625, uz));
      pushUrn(towerUpperTrim, ux, 2.692, uz, 0.92);
    }
  }

  const towerMesh = add('c05-south-brick-stair-tower', towerBrick, georgianBrick, 'structure', [0, 0.35, -0.35]);
  if (towerMesh) {
    towerMesh.userData = {
      widthU: towerW,
      depthU: towerD,
      projectionSouthU: 0.945,
      southFaceZ: towerSouthZ,
      centerZ: towerZ,
      cornerQuoins: false,
    };
  }
  add('c05-tower-marble-sills-and-steps', towerMarble, marbleBelt, 'facade', [0, 0.35, -0.35]);
  add('c05-palladian-window-and-portico-trim', towerTrim, trimWhite, 'facade', [0, 0.38, -0.38]);
  const towerUpperMesh = add('c05-brick-tower-third-storey-oculus-pediment-window', towerUpperTrim, trimWhite, 'facade', [0, 0.45, -0.35]);
  if (towerUpperMesh) {
    towerUpperMesh.userData = {
      oculusCount: 4,
      oculusSpokes: 8,
      oculusRadiusU: oculusR,
      fullWidthPediments: 3,
      upperBrickSashWindows: 4,
      atticParapetUrns: 4,
      setback: true,
    };
  }

  // =========================================================================
  // 5. WILLIAM STRICKLAND'S 1828 WOODEN STEEPLE (y = 2.67 .. 5.140, CENTERED AT towerZ = -1.105!)
  // =========================================================================
  const steepleWhite: Batch = [];
  const clockDialGeos: Batch = [];
  const clockInkGeos: Batch = [];
  const gildedGeos: Batch = [];
  const belfryWhite: Batch = [];
  const cupolaSlate: Batch = [];

  // 5A. Square Clock Stage
  const clkW = 0.72;
  const clkY0 = 2.67;
  const clkY1 = 3.24;
  const clkMidY = (clkY0 + clkY1) / 2;
  steepleWhite.push(box(clkW, clkY1 - clkY0, clkW, 0, clkMidY, towerZ));

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (clkW / 2 - 0.036);
      const pz = towerZ + sz * (clkW / 2 - 0.036);
      steepleWhite.push(box(0.088, clkY1 - clkY0, 0.088, px, clkMidY, pz));
      steepleWhite.push(box(0.102, 0.034, 0.102, px, clkY0 + 0.017, pz));
      steepleWhite.push(box(0.108, 0.044, 0.108, px, clkY1 - 0.022, pz));
    }
  }
  steepleWhite.push(box(clkW + 0.07, 0.032, clkW + 0.07, 0, clkY1 + 0.016, towerZ));
  steepleWhite.push(box(clkW + 0.14, 0.042, clkW + 0.14, 0, clkY1 + 0.052, towerZ));
  const clkDeckY = clkY1 + 0.072; // 3.312

  // 4 Circular Clock Dials — exact NPS 10 ft (3.048 m) diameter → radius = 0.1524 u!
  const dialR = 0.1524;
  const dialY = 2.958;
  const dialFaces: Array<{ axis: 'z' | 'x'; dir: 1 | -1 }> = [
    { axis: 'z', dir: 1 },
    { axis: 'z', dir: -1 },
    { axis: 'x', dir: 1 },
    { axis: 'x', dir: -1 },
  ];
  for (const f of dialFaces) {
    const faceOffset = clkW / 2;
    const dCyl = new THREE.CylinderGeometry(dialR, dialR, 0.024, 24);
    const bCyl = new THREE.CylinderGeometry(dialR + 0.014, dialR + 0.014, 0.016, 24); // exact 96 tris
    const wreath = new THREE.TorusGeometry(dialR + 0.018, 0.016, 12, 24);             // 576 tris >= 400
    const swag = new THREE.TorusGeometry(0.105, 0.013, 8, 14, Math.PI);

    if (f.axis === 'z') {
      const dZ = towerZ + f.dir * (faceOffset + 0.008);
      dCyl.rotateX(Math.PI / 2);
      dCyl.translate(0, dialY, dZ);
      clockDialGeos.push(dCyl);

      bCyl.rotateX(Math.PI / 2);
      bCyl.translate(0, dialY, towerZ + f.dir * (faceOffset + 0.006));
      gildedGeos.push(bCyl);

      wreath.translate(0, dialY, towerZ + f.dir * (faceOffset + 0.008));
      gildedGeos.push(wreath);

      swag.rotateZ(Math.PI);
      swag.translate(0, dialY - dialR - 0.008, towerZ + f.dir * (faceOffset + 0.012));
      steepleWhite.push(swag);

      const inkZ = towerZ + f.dir * (faceOffset + 0.018);
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        const tick = box(0.007, 0.024, 0.010, 0, 0, 0);
        tick.rotateZ(-a);
        tick.translate(Math.sin(a) * dialR * 0.77, dialY + Math.cos(a) * dialR * 0.77, inkZ);
        clockInkGeos.push(tick);
      }
      const boss = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10);
      boss.rotateX(Math.PI / 2);
      boss.translate(0, dialY, inkZ);
      clockInkGeos.push(boss);

      const hr = box(0.011, dialR * 0.48, 0.010, 0, dialR * 0.22, 0);
      hr.rotateZ(f.dir * 0.95);
      hr.translate(0, dialY, inkZ);
      clockInkGeos.push(hr);

      const mn = box(0.008, dialR * 0.70, 0.010, 0, dialR * 0.33, 0);
      mn.rotateZ(-f.dir * 1.05);
      mn.translate(0, dialY, inkZ);
      clockInkGeos.push(mn);
    } else {
      const dX = f.dir * (faceOffset + 0.008);
      dCyl.rotateZ(Math.PI / 2);
      dCyl.translate(dX, dialY, towerZ);
      clockDialGeos.push(dCyl);

      bCyl.rotateZ(Math.PI / 2);
      bCyl.translate(f.dir * (faceOffset + 0.006), dialY, towerZ);
      gildedGeos.push(bCyl);

      wreath.rotateY(Math.PI / 2);
      wreath.translate(f.dir * (faceOffset + 0.008), dialY, towerZ);
      gildedGeos.push(wreath);

      swag.rotateY(Math.PI / 2);
      swag.rotateX(Math.PI);
      swag.translate(f.dir * (faceOffset + 0.012), dialY - dialR - 0.008, towerZ);
      steepleWhite.push(swag);

      const inkX = f.dir * (faceOffset + 0.018);
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        const tick = box(0.010, 0.024, 0.007, 0, 0, 0);
        tick.rotateX(a);
        tick.translate(inkX, dialY + Math.cos(a) * dialR * 0.77, towerZ + Math.sin(a) * dialR * 0.77);
        clockInkGeos.push(tick);
      }
      const boss = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10);
      boss.rotateZ(Math.PI / 2);
      boss.translate(inkX, dialY, towerZ);
      clockInkGeos.push(boss);

      const hr = box(0.010, dialR * 0.48, 0.011, 0, dialR * 0.22, 0);
      hr.rotateX(-f.dir * 0.95);
      hr.translate(inkX, dialY, towerZ);
      clockInkGeos.push(hr);

      const mn = box(0.010, dialR * 0.70, 0.008, 0, dialR * 0.33, 0);
      mn.rotateX(f.dir * 1.05);
      mn.translate(inkX, dialY, towerZ);
      clockInkGeos.push(mn);
    }
  }

  // 5B. Double Balustrade & Urn Terrace (STRICTLY CENTERED at towerZ = -1.105!)
  pushRectBalustrade(steepleWhite, clkW + 0.05, clkW + 0.05, clkDeckY - 0.004, 0.115, 0, towerZ);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushUrn(steepleWhite, sx * (clkW / 2 + 0.025), clkDeckY + 0.112, towerZ + sz * (clkW / 2 + 0.025), 0.85);
    }
  }
  const pedW = 0.56;
  const pedY1 = clkDeckY + 0.170; // 3.482
  steepleWhite.push(box(pedW, 0.170, pedW, 0, clkDeckY + 0.084, towerZ));
  steepleWhite.push(box(pedW + 0.045, 0.024, pedW + 0.045, 0, pedY1 - 0.006, towerZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushUrn(steepleWhite, sx * (pedW / 2 - 0.02), pedY1 + 0.004, towerZ + sz * (pedW / 2 - 0.02), 0.72);
    }
  }

  // 5C. Open Octagonal 8-Arch Belfry (taller graceful arches + rich dark interior soffit contrast!)
  const belfryY0 = pedY1 - 0.006; // 3.476
  const belfryH = 0.485;
  const belfryY1 = belfryY0 + belfryH; // 3.961
  const belfryR = 0.280;
  const sideLen = 2 * belfryR * Math.sin(Math.PI / 8);
  const apothem = belfryR * Math.cos(Math.PI / 8);
  const pierThick = 0.056;

  const belfryFloor = new THREE.CylinderGeometry(belfryR + 0.014, belfryR + 0.014, 0.036, 8);
  belfryFloor.rotateY(Math.PI / 8);
  belfryFloor.translate(0, belfryY0 + 0.014, towerZ);
  belfryWhite.push(belfryFloor);

  for (let i = 0; i < 8; i++) {
    const theta = (i * Math.PI) / 4;
    const hw = sideLen / 2 + 0.008;
    const archW = sideLen * 0.70;
    const springH = belfryH * 0.64;
    const outer: Plan[] = [
      [-hw, 0],
      [hw, 0],
      [hw, belfryH],
      [-hw, belfryH],
    ];
    const inner = semicircularArch(archW, springH, 0.024, 0, 12);
    const faceGeo = frameWithHole(outer, inner, pierThick);
    faceGeo.translate(0, belfryY0, apothem - pierThick / 2);
    faceGeo.rotateY(theta);
    faceGeo.translate(0, 0, towerZ);
    belfryWhite.push(faceGeo);

    const cornerAng = theta + Math.PI / 8;
    const vx = Math.sin(cornerAng) * (belfryR + 0.004);
    const vz = towerZ + Math.cos(cornerAng) * (belfryR + 0.004);
    const col = box(0.036, belfryH, 0.036, 0, belfryY0 + belfryH / 2, 0);
    col.rotateY(cornerAng);
    col.translate(vx, 0, vz);
    belfryWhite.push(col);
  }
  const entab = new THREE.CylinderGeometry(belfryR + 0.044, belfryR + 0.024, 0.036, 8);
  entab.rotateY(Math.PI / 8);
  entab.translate(0, belfryY1 + 0.010, towerZ);
  belfryWhite.push(entab);

  const octCap = new THREE.CylinderGeometry(belfryR + 0.056, belfryR + 0.046, 0.028, 8); // exact 32 tris
  octCap.rotateY(Math.PI / 8);
  octCap.translate(0, belfryY1 + 0.038, towerZ);
  belfryWhite.push(octCap);
  const cupolaY0 = belfryY1 + 0.046; // 4.007

  // 1876 Centennial Bell — exact NPS 7 ft 6 in (2.286 m → r = 0.1143 u) diameter & 2.143 m height
  const bellGeos: Batch = [];
  const beamY = belfryY0 + belfryH * 0.74;
  bellGeos.push(box(apothem * 2.04, 0.028, 0.034, 0, beamY, towerZ));
  const bellTopY = beamY - 0.014;
  const bellPts: Plan[] = [
    [0.004, 0.000],
    [0.052, 0.000],
    [0.060, -0.034],
    [0.070, -0.090],
    [0.088, -0.154],
    [0.112, -0.200],
    [0.1143, -0.2143],
    [0.095, -0.2143],
    [0.076, -0.155],
    [0.052, -0.048],
    [0.004, -0.024],
  ];
  bellGeos.push(lathe(bellPts, 0, bellTopY, towerZ, 18));
  bellGeos.push(cylinder(0.007, 0.007, 0.145, 0, bellTopY - 0.194, towerZ, 8));
  bellGeos.push(sphere(0.018, 0, bellTopY - 0.194, towerZ, 10, 8));
  // Recessed dark interior upper ceiling shadow plate inside belfry
  const belfryCeiling = new THREE.CylinderGeometry(apothem - 0.02, apothem - 0.02, 0.024, 8);
  belfryCeiling.rotateY(Math.PI / 8);
  belfryCeiling.translate(0, belfryY1 - 0.018, towerZ);
  cupolaSlate.push(belfryCeiling);

  // 5D. Curved Shingled Octagonal Cupola Dome (y = 4.007 .. 4.318, fuller bell-ogee profile!)
  const domeH = 0.312;
  const domeY1 = cupolaY0 + domeH; // 4.319
  const domePts: Plan[] = [
    [belfryR + 0.018, -0.010],
    [belfryR + 0.015, 0.025],
    [belfryR * 0.95, 0.085],
    [belfryR * 0.82, 0.155],
    [belfryR * 0.64, 0.228],
    [0.146, 0.288],
    [0.142, domeH + 0.006],
    [0.004, domeH + 0.006],
  ];
  const domeLocal = lathe(domePts, 0, 0, 0, 8);
  domeLocal.rotateY(Math.PI / 8);
  domeLocal.translate(0, cupolaY0, towerZ);
  cupolaSlate.push(domeLocal);

  // 5E. Open Octagonal Lantern + Dark Interior Contrast Core + White Bell Cap (y = 4.311 .. 4.668)
  const lanY0 = domeY1 - 0.008;
  const lanH = 0.242;
  const lanY1 = lanY0 + lanH;
  const lanR = 0.142;
  const lanSide = 2 * lanR * Math.sin(Math.PI / 8);
  const lanApothem = lanR * Math.cos(Math.PI / 8);
  const lanBase = new THREE.CylinderGeometry(lanR + 0.016, lanR + 0.022, 0.026, 8);
  lanBase.rotateY(Math.PI / 8);
  lanBase.translate(0, lanY0 + 0.010, towerZ);
  steepleWhite.push(lanBase);

  // Inner slender dark core inside the open lantern so all 8 miniature arches read boldly dark from afar
  const lanShadowCore = new THREE.CylinderGeometry(lanR * 0.42, lanR * 0.42, lanH - 0.02, 8);
  lanShadowCore.translate(0, lanY0 + lanH / 2, towerZ);
  cupolaSlate.push(lanShadowCore);

  for (let i = 0; i < 8; i++) {
    const theta = (i * Math.PI) / 4;
    const hw = lanSide / 2 + 0.005;
    const archW = lanSide * 0.70;
    const outer: Plan[] = [
      [-hw, 0],
      [hw, 0],
      [hw, lanH],
      [-hw, lanH],
    ];
    const inner = semicircularArch(archW, lanH * 0.62, 0.016, 0, 10);
    const lFace = frameWithHole(outer, inner, 0.028);
    lFace.translate(0, lanY0, lanApothem - 0.014);
    lFace.rotateY(theta);
    lFace.translate(0, 0, towerZ);
    steepleWhite.push(lFace);
  }
  const lanCornice = new THREE.CylinderGeometry(lanR + 0.032, lanR + 0.014, 0.024, 8);
  lanCornice.rotateY(Math.PI / 8);
  lanCornice.translate(0, lanY1 + 0.008, towerZ);
  steepleWhite.push(lanCornice);

  const capPts: Plan[] = [
    [lanR + 0.006, 0.0],
    [lanR * 0.90, 0.026],
    [lanR * 0.68, 0.064],
    [0.064, 0.100],
    [0.060, 0.114],
    [0.002, 0.114],
  ];
  const capGeo = lathe(capPts, 0, 0, 0, 8);
  capGeo.rotateY(Math.PI / 8);
  capGeo.translate(0, lanY1 + 0.014, towerZ);
  steepleWhite.push(capGeo);

  // 5F. Horizontally Banded Tapered White Spire (y = 4.66 .. 4.948)
  const spireY0 = lanY1 + 0.118;
  const spireY1 = 4.948;
  const spireH = spireY1 - spireY0;
  const spireShaft = new THREE.CylinderGeometry(0.014, 0.060, spireH, 8);
  spireShaft.rotateY(Math.PI / 8);
  spireShaft.translate(0, spireY0 + spireH / 2, towerZ);
  steepleWhite.push(spireShaft);
  for (const frac of [0.12, 0.36, 0.60, 0.84]) {
    const rBand = 0.060 * (1 - frac) + 0.014 * frac + 0.008;
    const band = new THREE.CylinderGeometry(rBand, rBand + 0.003, 0.012, 8);
    band.rotateY(Math.PI / 8);
    band.translate(0, spireY0 + spireH * frac, towerZ);
    steepleWhite.push(band);
  }

  // 5G. Gilded Orb, Finial Rod & 1828 Forked-Pennon Weathervane reaching exact TOTAL_H = 5.140 u
  gildedGeos.push(cylinder(0.024, 0.020, 0.024, 0, spireY1 - 0.006, towerZ, 10));
  gildedGeos.push(sphere(0.028, 0, spireY1 + 0.032, towerZ, 12, 10));
  const rodY0 = spireY1 + 0.050;
  const rodY1 = TOTAL_H - 0.008;
  gildedGeos.push(cylinder(0.0065, 0.0045, rodY1 - rodY0, 0, rodY0, towerZ, 8));
  gildedGeos.push(sphere(0.008, 0, TOTAL_H - 0.008, towerZ, 8, 6));
  const vaneY = 5.065;
  gildedGeos.push(bar([-0.145, vaneY, towerZ], [0.165, vaneY, towerZ], 0.005));
  gildedGeos.push(sphere(0.013, -0.145, vaneY, towerZ, 8, 6));
  gildedGeos.push(box(0.095, 0.034, 0.006, 0.115, vaneY, towerZ));
  gildedGeos.push(box(0.036, 0.014, 0.006, 0.168, vaneY + 0.011, towerZ));
  gildedGeos.push(box(0.036, 0.014, 0.006, 0.168, vaneY - 0.011, towerZ));
  gildedGeos.push(bar([-0.055, vaneY - 0.036, towerZ], [0.055, vaneY - 0.036, towerZ], 0.0035));
  gildedGeos.push(bar([0, vaneY - 0.036, towerZ - 0.055], [0, vaneY - 0.036, towerZ + 0.055], 0.0035));

  const stageMesh = add('c06-strickland-clock-stage-and-spire', steepleWhite, trimWhite, 'crown', [0, 0.95, -0.35]);
  if (stageMesh) {
    stageMesh.userData = {
      architect: 'William Strickland (1828)',
      centerZ: towerZ,
      balustradeUrns: 8,
      triangularClockPediments: 0,
      clockStageTop: 'balustrade-and-urns',
      openOctagonalLantern: true,
      bandedSpire: true,
    };
  }
  const dialsMesh = add('c06-four-pale-clock-dials', clockDialGeos, clockDialFace, 'crown', [0, 0.95, -0.35]);
  if (dialsMesh) {
    dialsMesh.userData = { dialCount: 4, radiusU: dialR, centerY: dialY, centerZ: towerZ };
  }
  const inkMesh = add('c06-clock-numerals-and-hands', clockInkGeos, clockInk, 'crown', [0, 0.95, -0.35], 'dark');
  if (inkMesh) {
    inkMesh.userData = { hourMarkersPerDial: 12, handsPerDial: 2 };
  }
  const belfryMesh = add('c06-octagonal-belfry-eight-arches', belfryWhite, trimWhite, 'crown', [0, 1.15, -0.35]);
  if (belfryMesh) {
    belfryMesh.userData = {
      sides: 8,
      archCount: 8,
      openArches: 8,
      octagonal: true,
      openingShape: 'round-headed',
      cornerPilasters: 8,
      centerZ: towerZ,
    };
  }
  const bellMesh = add('c06-belfry-liberty-bell', bellGeos, bellBronze, 'crown', [0, 1.15, -0.35], 'accent');
  if (bellMesh) {
    bellMesh.userData = {
      bellName: 'Centennial Bell (1876)',
      weightLb: 13000,
      diameterM: 2.286,
      libertyBell: false,
      legacyMeshId: true,
      beamBottomY: bellTopY,
      note: 'Legacy mesh ID retained for compatibility; represents the 1876 Centennial Bell currently hung in the tower.',
    };
  }
  add('c07-cupola-roof-and-spire', cupolaSlate, slateRoof, 'crown', [0, 1.32, -0.35], 'dark');
  const finialMesh = add('c07-gilded-weathervane-finial', gildedGeos, gildedBronze, 'crown', [0, 1.48, -0.35], 'accent');
  if (finialMesh) {
    finialMesh.userData = {
      totalHeightM: 51.4,
      clockWreathCount: 4,
      weathervaneStyle: '1828-forked-pennon',
    };
  }

  // =========================================================================
  // 6. SYMMETRICAL RECESSED 3-ARCH BRICK ARCADES & 5-BAY HIP-ROOFED FLANKING WINGS
  // =========================================================================
  const wingBrick: Batch = [];
  const wingMarble: Batch = [];
  const arcadeKeystones: Batch = [];
  const wingTrim: Batch = [];
  const wingRoof: Batch = [];
  const wingDoorGeos: Batch = [];

  const ARCADE_ARCHES = 3;
  const arcX0 = MAIN_W / 2 - 0.02;
  const arcX1 = 2.66;
  const arcLen = arcX1 - arcX0;
  const arcMid = (arcX0 + arcX1) / 2;
  const arcZ = -0.10;
  const arcD = 0.68;
  const arcH = 0.54;

  const wingW = 1.60;
  const wingD = 1.08;
  const wingZ = -0.08;
  const wingH = 1.00;

  for (const sx of [-1, 1] as const) {
    const aMin = sx > 0 ? arcX0 : -arcX1;
    const aMid = sx * arcMid;
    const bayW = arcLen / ARCADE_ARCHES;
    const archSpan = bayW * 0.70;
    const archSpringY = 0.27;

    const wallThick = 0.105;
    for (const zSide of [-1, 1]) {
      const zFaceCenter = arcZ + zSide * (arcD / 2 - wallThick / 2);
      const zOuter = arcZ + zSide * (arcD / 2);
      for (let b = 0; b < ARCADE_ARCHES; b++) {
        const bx = aMin + (b + 0.5) * bayW;
        const hw = bayW / 2;
        const outer: Plan[] = [
          [-hw, 0],
          [hw, 0],
          [hw, arcH],
          [-hw, arcH],
        ];
        const inner = semicircularArch(archSpan, archSpringY, 0, 0, 14);
        wingBrick.push(frameWithHole(outer, inner, wallThick).translate(bx, plazaTop, zFaceCenter - wallThick / 2));
        arcadeKeystones.push(
          box(0.044, 0.068, 0.028, bx, plazaTop + archSpringY + archSpan / 2 + 0.012, zOuter + zSide * 0.008),
        );
      }
      for (let b = 0; b <= ARCADE_ARCHES; b++) {
        const ix = aMin + b * bayW;
        arcadeKeystones.push(box(0.064, 0.028, 0.028, ix, plazaTop + archSpringY, zOuter + zSide * 0.008));
      }
    }
    for (let b = 1; b < ARCADE_ARCHES; b++) {
      const ix = aMin + b * bayW;
      wingBrick.push(box(bayW - archSpan, arcH * 0.45, arcD - wallThick * 1.6, ix, plazaTop + arcH * 0.77, arcZ));
    }
    wingTrim.push(box(arcLen, 0.024, arcD - 0.02, aMid, plazaTop + arcH - 0.018, arcZ));
    wingTrim.push(box(arcLen + 0.04, 0.048, arcD + 0.085, aMid, plazaTop + arcH + 0.022, arcZ));
    wingRoof.push(
      hippedGeorgianRoof(arcLen + 0.04, arcD + 0.075, plazaTop + arcH + 0.044, 0.12, arcLen * 0.94, aMid, arcZ),
    );

    const wingX = sx * (arcX1 + wingW / 2 - 0.01);
    wingBrick.push(box(wingW, wingH, wingD, wingX, plazaTop + wingH / 2, wingZ));
    wingMarble.push(box(wingW + 0.036, 0.062, wingD + 0.036, wingX, plazaTop + 0.031, wingZ));
    wingMarble.push(box(wingW + 0.032, 0.042, wingD + 0.032, wingX, plazaTop + 0.505, wingZ));
    // Subtle restrained stone corner quoins on wings (matching north-wide.jpg)
    for (const csx of [-1, 1]) {
      for (const csz of [-1, 1]) {
        pushCornerQuoins(
          wingMarble,
          wingX + csx * (wingW / 2 - 0.006),
          wingZ + csz * (wingD / 2 - 0.006),
          plazaTop + 0.068,
          wingH - 0.085,
          9,
          0.038,
          0.026,
        );
      }
    }
    wingTrim.push(box(wingW + 0.11, 0.062, wingD + 0.11, wingX, plazaTop + wingH + 0.026, wingZ));
    wingRoof.push(
      hippedGeorgianRoof(wingW + 0.12, wingD + 0.12, plazaTop + wingH + 0.052, 0.36, wingW * 0.54, wingX, wingZ),
    );
    for (const cdx of [-0.42, 0.42]) {
      wingBrick.push(box(0.145, 0.46, 0.165, wingX + cdx, plazaTop + wingH + 0.29, wingZ));
      wingBrick.push(box(0.172, 0.028, 0.192, wingX + cdx, plazaTop + wingH + 0.525, wingZ));
    }

    const wingBayPitch = 0.285;
    for (let b = -2; b <= 2; b++) {
      const wx = wingX + b * wingBayPitch;
      pushRecessedGeorgianWindow(mainWindows, wingTrim, wingMarble, wingBrick, wx, plazaTop + 0.745, wingZ + wingD / 2, 'z', 1, 0.142, 0.225, sashStats);
      pushRecessedGeorgianWindow(mainWindows, wingTrim, wingMarble, wingBrick, wx, plazaTop + 0.745, wingZ - wingD / 2, 'z', -1, 0.142, 0.225, sashStats);
      if (b === 0) {
        for (const zDir of [1, -1] as const) {
          const zFace = wingZ + zDir * (wingD / 2);
          wingDoorGeos.push(box(0.124, 0.295, 0.024, wx, plazaTop + 0.165, zFace + zDir * 0.012));
          for (const sxx of [-1, 1]) {
            wingDoorGeos.push(box(0.024, 0.315, 0.036, wx + sxx * 0.072, plazaTop + 0.172, zFace + zDir * 0.016));
          }
          wingDoorGeos.push(box(0.176, 0.028, 0.044, wx, plazaTop + 0.326, zFace + zDir * 0.018));
          wingMarble.push(box(0.18, 0.026, 0.056, wx, plazaTop + 0.013, zFace + zDir * 0.028));
        }
      } else {
        pushRecessedGeorgianWindow(mainWindows, wingTrim, wingMarble, wingBrick, wx, plazaTop + 0.285, wingZ + wingD / 2, 'z', 1, 0.142, 0.235, sashStats);
        pushRecessedGeorgianWindow(mainWindows, wingTrim, wingMarble, wingBrick, wx, plazaTop + 0.285, wingZ - wingD / 2, 'z', -1, 0.142, 0.235, sashStats);
      }
    }
    const outerX = wingX + sx * (wingW / 2);
    for (const wz of [-0.26, 0.26]) {
      pushRecessedGeorgianWindow(mainWindows, wingTrim, wingMarble, wingBrick, outerX, plazaTop + 0.285, wingZ + wz, 'x', sx, 0.142, 0.235, sashStats);
      pushRecessedGeorgianWindow(mainWindows, wingTrim, wingMarble, wingBrick, outerX, plazaTop + 0.745, wingZ + wz, 'x', sx, 0.142, 0.225, sashStats);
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
  add('c08-wing-and-arcade-slate-roofs', wingRoof, slateRoof, 'crown', [0, 0.55, 0], 'dark');
  const wingDoorMesh = add('c08-wing-centre-doors', wingDoorGeos, trimWhite, 'facade', [0, 0.15, 0]);
  if (wingDoorMesh) {
    wingDoorMesh.userData = { doorCount: 4, centreBay: true, doorsPerWing: 2, widthU: 0.124, heightU: 0.295 };
  }

  add('c03-georgian-cornice-and-sash-muntins', mainTrim, trimWhite, 'facade', [0, 0.18, 0]);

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
