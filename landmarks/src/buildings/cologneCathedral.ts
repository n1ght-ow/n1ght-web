import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  lathe,
  loftPlans,
  pbrMat,
  relief,
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * Kölner Dom / Cologne Cathedral (1880 completed external state, current restoration patina).
 *
 * Coordinate system (right-handed, Y-up, 1 scene unit = 30 m):
 *   +Z = West facade (three portals, 6-lancet west window, twin openwork spires)
 *   -Z = East choir (4 straight bays, 7/12 polygonal apse, 7 radiating chapels)
 *   -X = North (North tower 157.18 m, North transept, Northeast Sacristy & Sacrament Chapel)
 *   +X = South (South tower 157.22 m, South transept facade & portals)
 *   y = 0 = Domplatte / West portal plaza datum
 *
 * All construction dimensions are authored directly in metres and scaled by M = 1 / 30.
 */
const M = 1 / 30;
const TAU = Math.PI * 2;
type Geo = THREE.BufferGeometry;

// Primary survey dimensions (metres) — Kölner Dom official measurements
const TOTAL_LEN = 144.58; // Z: +72.29 (West) .. -72.29 (East)
const SOUTH_TOWER_H = 157.22;
const NORTH_TOWER_H = 157.18;
const CROSSING_TOWER_H = 109.12;
const TRANSEPT_SPAN = 86.25; // X: -43.125 (North) .. +43.125 (South)
const TRANSEPT_GABLE_H = 69.95;
const TRANSEPT_FACADE_W = 39.95;
const WEST_FACADE_W = 61.54; // X: -30.77 .. +30.77
const ROOF_EAVE_Y = 47.0;
const ROOF_RIDGE_Y = 61.10;
const AISLE_ROOF_EAVE_Y = 21.0;
const AISLE_ROOF_TOP_Y = 24.8;
const TRIFORIUM_TOP_Y = 29.0;

// Plan key Z stations (metres, +Z = West, -Z = East)
const Z_WEST_OUTER = TOTAL_LEN / 2; // +72.29
const Z_WEST_FACE = 68.5;
const Z_TOWER_C = 57.0;
const Z_TOWER_BACK = 45.2;
const BAY = 7.65;
const Z_CROSS = -1.0;
const Z_TRANS_W = Z_CROSS + 15.6; // +14.6 (outer wall of west transept aisle)
const Z_TRANS_E = Z_CROSS - 15.6; // -16.6 (outer wall of east transept aisle)
const Z_APSE_C = Z_TRANS_E - 3 * BAY; // -39.55 (end of 4 straight choir bays)

// Plan key X stations (metres, -X = North, +X = South)
const X_NAVE_HALF = 7.8; // Central nave / choir clerestory outer half-width (15.6 m)
const X_INNER_PIER = 16.0; // Intermediate buttress pier line between inner & outer aisles
const X_OUTER_WALL = 23.4; // Outer side-aisle wall face (5-aisle internal width 45.19 m)
const X_OUTER_PIER = 26.2; // Outer flying-buttress pier centreline
const X_TOWER_C = 18.0; // Twin tower centrelines (x = -18.0 North, +18.0 South)
const X_TRANS_FACE = TRANSEPT_SPAN / 2 - 2.6; // 40.525 m wall plane, buttresses reach 43.125 m

function pointedArchPlan(width: number, bottomY: number, springY: number, apexY: number, steps = 6): Plan[] {
  const hw = width / 2;
  const pts: Plan[] = [[-hw, bottomY], [hw, bottomY]];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = hw * (1 - t);
    const y = springY + (apexY - springY) * Math.sin(t * Math.PI * 0.5) ** 0.78;
    pts.push([x, y]);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    const x = -hw * (1 - t);
    const y = springY + (apexY - springY) * Math.sin(t * Math.PI * 0.5) ** 0.78;
    pts.push([x, y]);
  }
  return pts;
}

function regularPolygon(sides: number, radius: number, rotOffset = 0, cx = 0, cz = 0): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * TAU;
    pts.push([cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]);
  }
  return pts;
}

function rotBox(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): Geo {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry !== 0) g.rotateY(ry);
  return g.translate(x, y, z);
}

/** Prism with triangular pitched roof profile along local Z (length L), centered at (cx, eaveY..ridgeY, cz). */
function pitchedRoofPrism(halfW: number, eaveY: number, ridgeY: number, length: number): Geo {
  const profile: Plan[] = [
    [-halfW, eaveY],
    [halfW, eaveY],
    [0, ridgeY],
  ];
  return relief(profile, length).translate(0, 0, -length / 2);
}

/** Pointed Gothic gable wall / Wimperg with optional triangular openwork cutout. */
function gothicGable(
  halfW: number,
  baseY: number,
  apexY: number,
  depth: number,
  openwork = false,
): Geo {
  const outer: Plan[] = [
    [-halfW, baseY],
    [halfW, baseY],
    [0, apexY],
  ];
  if (!openwork) {
    return relief(outer, depth).translate(0, 0, -depth / 2);
  }
  const margin = Math.max(0.45, halfW * 0.22);
  const innerBase = baseY + Math.max(0.6, (apexY - baseY) * 0.12);
  const innerApex = apexY - Math.max(1.2, (apexY - baseY) * 0.24);
  const innerHw = Math.max(0.4, halfW - margin);
  if (innerApex <= innerBase + 0.4) {
    return relief(outer, depth).translate(0, 0, -depth / 2);
  }
  const inner: Plan[] = [
    [-innerHw, innerBase],
    [innerHw, innerBase],
    [0, innerApex],
  ];
  return frameWithHole(outer, inner, depth).translate(0, 0, -depth / 2);
}

/**
 * Adds a Gothic pinnacle (Fiale): square/octagonal shaft + stepped spirelet + crockets + finial bud.
 * Base embeds 0.45 m below baseY to guarantee zero floating diagnostics.
 */
function pushPinnacle(
  outStone: Geo[],
  outLight: Geo[] | null,
  x: number,
  baseY: number,
  z: number,
  shaftW: number,
  shaftH: number,
  spireH: number,
  withCrockets = true,
  seed = 0,
): void {
  const embed = 0.5;
  const target = outLight && variation(seed) > 0.72 ? outLight : outStone;
  // Square/octagonal lower shaft with moulded cornice
  target.push(box(shaftW, shaftH + embed, shaftW, x, baseY + (shaftH - embed) / 2, z));
  const capY = baseY + shaftH;
  target.push(box(shaftW * 1.18, shaftW * 0.28, shaftW * 1.18, x, capY, z));
  // Steep 4- or 8-sided tapered spirelet
  const rBase = shaftW * 0.52;
  target.push(cylinder(rBase, rBase * 0.08, spireH, x, capY - 0.1, z, 4).rotateY(0));
  // Finial Kreuzblume bud at tip
  const tipY = capY + spireH - 0.1;
  const budR = Math.max(0.16, shaftW * 0.22);
  target.push(box(budR * 2.2, budR * 0.75, budR * 0.75, x, tipY + budR * 0.6, z));
  target.push(box(budR * 0.75, budR * 0.75, budR * 2.2, x, tipY + budR * 0.6, z));
  target.push(cylinder(budR * 0.45, budR * 0.12, budR * 2.0, x, tipY - 0.08, z, 6));

  // Small stepped crockets on larger pinnacles
  if (withCrockets && spireH >= 4.5) {
    const tiers = Math.min(5, Math.max(2, Math.floor(spireH / 2.2)));
    for (let t = 1; t <= tiers; t++) {
      const f = t / (tiers + 1);
      const cy = capY + f * spireH;
      const r = rBase * (1 - f * 0.85) + 0.12;
      const knob = Math.max(0.16, shaftW * 0.14 * (1 - f * 0.35));
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        target.push(box(knob, knob * 0.85, knob, x + Math.cos(a) * r, cy, z + Math.sin(a) * r));
      }
    }
  }
}

/**
 * Adds a Gothic arched flying-buttress strut (Strebebogen) between two points in 3D,
 * with a true curved underside arch and straight sloped upper coping stone.
 */
function pushFlyingArch(
  out: Geo[],
  pOuter: Point,
  pInner: Point,
  thickness: number,
  depth: number,
  segments = 5,
): void {
  const dx = pInner[0] - pOuter[0];
  const dy = pInner[1] - pOuter[1];
  const dz = pInner[2] - pOuter[2];
  // Straight sloped water-channel coping chord on top
  const topA: Point = [pOuter[0], pOuter[1] + depth * 0.55, pOuter[2]];
  const topB: Point = [pInner[0], pInner[1] + depth * 0.55, pInner[2]];
  out.push(bar(topA, topB, thickness, depth * 0.42));

  // Curved structural arch rib underneath
  const archBow = Math.max(1.0, Math.hypot(dx, dz) * 0.16);
  let prev: Point = [pOuter[0], pOuter[1] - depth * 0.35, pOuter[2]];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const lift = Math.sin(t * Math.PI) * archBow;
    const cur: Point = [
      pOuter[0] + dx * t,
      pOuter[1] + dy * t - depth * 0.35 + lift,
      pOuter[2] + dz * t,
    ];
    out.push(bar(prev, cur, thickness * 0.92, depth * 0.48));
    // Vertical spandrel mullion connecting arch rib to sloped coping
    if (i < segments) {
      const topMid: Point = [
        topA[0] + (topB[0] - topA[0]) * t,
        topA[1] + (topB[1] - topA[1]) * t,
        topA[2] + (topB[2] - topA[2]) * t,
      ];
      if (topMid[1] > cur[1] + 0.15) {
        out.push(bar(cur, topMid, thickness * 0.52, thickness * 0.52));
      }
    }
    prev = cur;
  }
}

/**
 * Adds a deeply recessed pointed Gothic window or portal onto a wall plane.
 * Local orientation: centered at (0, 0), facing +Z; caller rotates & translates into place.
 */
function buildPointedOpening(
  width: number,
  bottomY: number,
  springY: number,
  apexY: number,
  recessDepth: number,
  mullions: number,
  includeTraceryOculus: boolean,
): { frame: Geo[]; recess: Geo[]; glass: Geo[] } {
  const frame: Geo[] = [];
  const recess: Geo[] = [];
  const glass: Geo[] = [];

  const hw = width / 2;
  const framePad = Math.max(0.45, width * 0.13);
  const outer: Plan[] = [
    [-hw - framePad, bottomY - 0.15],
    [hw + framePad, bottomY - 0.15],
    [hw + framePad, springY],
    [0, apexY + framePad * 1.15],
    [-hw - framePad, springY],
  ];
  const inner = pointedArchPlan(width, bottomY, springY, apexY, 4);
  const proj = Math.max(0.9, recessDepth * 0.72);
  // Moulded outer jamb/archivolt frame embedded slightly behind wall plane and projecting cleanly outward
  frame.push(frameWithHole(outer, inner, proj + 0.25).translate(0, 0, -0.25));

  // Inner stepped archivolt ring for deep splayed Gothic shadow relief
  const innerArch = pointedArchPlan(width * 0.87, bottomY + 0.1, springY - 0.1, apexY - 0.28, 4);
  frame.push(frameWithHole(inner, innerArch, proj * 0.62).translate(0, 0, 0.04));

  // Deep shadow recess & stained glass pane seated cleanly forward of wall plane (z = 0)
  recess.push(relief(inner, 0.20).translate(0, 0, 0.06));
  const pane = relief(inner, 0.18).translate(0, 0, 0.16);
  glass.push(pane);

  // Vertical stone mullions (Pfosten) standing proud of stained glass
  const mullionW = Math.max(0.18, width * 0.038);
  const mullionZ = Math.min(proj * 0.52, 0.48);
  for (let i = 1; i < mullions; i++) {
    const f = i / mullions;
    const mx = -hw + width * f;
    const distNorm = Math.abs(mx) / hw;
    const topM = springY + (apexY - springY) * Math.max(0.12, Math.sin((1 - distNorm) * Math.PI * 0.5) ** 0.78);
    const h = Math.max(0.6, topM - bottomY);
    frame.push(box(mullionW, h, 0.32, mx, bottomY + h / 2, mullionZ));
  }

  // Horizontal transom bar
  const transomY = bottomY + (springY - bottomY) * 0.48;
  frame.push(box(width * 0.94, mullionW * 1.1, 0.30, 0, transomY, mullionZ));

  // Traceried medallion inside the pointed arch head (not a standalone rose window!)
  if (includeTraceryOculus && apexY - springY > 2.2) {
    const r = Math.min(hw * 0.52, (apexY - springY) * 0.34);
    const cy = springY + (apexY - springY) * 0.42;
    const outerRing = regularPolygon(8, r, 0, 0, 0).map(([px, py]): Plan => [px, cy + py]);
    const innerRing = regularPolygon(8, r * 0.70, 0, 0, 0).map(([px, py]): Plan => [px, cy + py]);
    frame.push(frameWithHole(outerRing, innerRing, 0.30).translate(0, 0, mullionZ - 0.14));
    // Sub-arches under medallion
    frame.push(bar([-hw * 0.48, springY, mullionZ], [0, cy - r * 0.7, mullionZ], mullionW * 0.9, 0.28));
    frame.push(bar([hw * 0.48, springY, mullionZ], [0, cy - r * 0.7, mullionZ], mullionW * 0.9, 0.28));
  }

  return { frame, recess, glass };
}

function transformGeos(geos: Geo[], x: number, y: number, z: number, ry = 0): Geo[] {
  return geos.map((g) => {
    if (ry !== 0) g.rotateY(ry);
    return g.translate(x, y, z);
  });
}

/**
 * Adds a carved cruciform Gothic finial (Kreuzblume) — 9.50 m tall × 4.60 m wide at spire summit.
 */
function pushKreuzblume(out: Geo[], x: number, baseY: number, z: number, totalH = 9.5, spanW = 4.6): void {
  const embed = 0.7;
  // Central octagonal stem
  out.push(cylinder(0.62, 0.36, totalH * 0.82 + embed, x, baseY - embed, z, 8));
  // Lower foliate crown collar (at ~32% height)
  const y1 = baseY + totalH * 0.30;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const armL = spanW * 0.44;
    const pA: Point = [x, y1, z];
    const pB: Point = [x + Math.cos(a) * armL, y1 + 0.55, z + Math.sin(a) * armL];
    out.push(bar(pA, pB, 0.78, 0.95));
    out.push(sphere(0.62, pB[0], pB[1] + 0.15, pB[2], 7, 5));
  }
  // Upper grand cruciform floral cross (at ~62% height, full 4.60 m width)
  const y2 = baseY + totalH * 0.62;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const armL = spanW * 0.50;
    const pA: Point = [x, y2, z];
    const pB: Point = [x + Math.cos(a) * armL, y2 + 0.75, z + Math.sin(a) * armL];
    out.push(bar(pA, pB, 0.86, 1.05));
    out.push(sphere(0.72, pB[0], pB[1] + 0.18, pB[2], 7, 5));
  }
  // Summit floral bud reaching exact baseY + totalH
  const budBase = baseY + totalH * 0.74;
  const budH = totalH * 0.26;
  out.push(
    lathe(
      [
        [0.42, 0],
        [0.82, budH * 0.36],
        [0.72, budH * 0.68],
        [0.32, budH * 0.92],
        [0.06, budH],
      ],
      x,
      budBase,
      z,
      8,
    ),
  );
}

/**
 * Builds one West Tower (North at x = -18.0 m, 157.18 m; South at x = +18.0 m, 157.22 m).
 * Features:
 *   - Stories 1–2 (0–45 m): square tower core with 2 tall bays per face, deep portals & lancets, Wimperge gables
 *   - Story 3 (45–75 m): belfry stage with tall single pointed belfry arch per face & clustered buttresses
 *   - Story 4 (75–105 m): octagonal lantern drum surrounded by 4 detached ~30 m corner pinnacle clusters
 *   - Spire (100–147.7 m): TRUE OPENWORK octagonal Gothic stone lattice (Maßwerkhelm) with 8 crocket-studded
 *     corner ribs, 7 horizontal ring-bands, open diamond/lancet tracery bars, and 9.5 m Kreuzblume finial.
 */
function buildWestTower(
  cx: number,
  cz: number,
  totalHeight: number,
  isNorth: boolean,
  buckets: {
    shaftMain: Geo[];
    shaftDark: Geo[];
    shaftLight: Geo[];
    recess: Geo[];
    glass: Geo[];
    octagonStone: Geo[];
    cornerTurrets: Geo[];
    cornerTurretsLight: Geo[];
    spireRibs: Geo[];
    spireTracery: Geo[];
    spireCrockets: Geo[];
    finials: Geo[];
  },
): void {
  const seedBase = isNorth ? 100 : 500;
  const halfW = 11.4; // 22.8 m square shaft; corner buttresses reach ±12.77 m (x = ±30.77 m outer facade)

  // === STORIES 1 & 2 (y = 0..45 m) ===
  // Recessed core masonry block
  buckets.shaftDark.push(box(halfW * 1.88, 45.4, halfW * 1.88, cx, 22.7, cz));

  // Heavy stepped corner buttress piers on all 4 corners (reach exact West width 61.54 m & West outer Z = +72.29 m)
  const cornerSigns: Array<[number, number]> = [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ];
  for (const [idx, [sx, sz]] of cornerSigns.entries()) {
    const outerX = (isNorth && sx === -1) || (!isNorth && sx === 1);
    const frontZ = sz === 1;
    const dx = outerX ? 11.2 : 10.6;
    const dz = frontZ ? 12.1 : 10.6;
    const bx = cx + sx * dx;
    const bz = cz + sz * dz;
    // Lower massive pier (0..45 m)
    const pierTarget = (isNorth && idx === 0) ? buckets.shaftLight : buckets.shaftMain;
    pierTarget.push(box(3.15, 45.5, 3.15, bx, 22.75, bz));
    // Projecting outer buttress fin reaching exact envelope (West Z = +72.29, outer X = ±30.77)
    if (frontZ) {
      const zTip = Z_WEST_OUTER;
      const finD = zTip - bz;
      buckets.shaftDark.push(box(2.1, 43.0, finD + 1.0, bx, 21.5, bz + finD / 2));
      pushPinnacle(buckets.shaftMain, buckets.shaftLight, bx, 42.5, bz + finD - 0.5, 1.5, 4.5, 5.2, true, seedBase + idx * 7);
    }
    if (outerX) {
      const xTip = sx * (WEST_FACADE_W / 2);
      const finW = Math.abs(xTip - bx);
      buckets.shaftDark.push(box(finW + 1.0, 43.0, 2.1, bx + sx * (finW / 2), 21.5, bz));
      pushPinnacle(buckets.shaftMain, buckets.shaftLight, bx + sx * (finW - 0.5), 42.5, bz, 1.5, 4.5, 5.2, true, seedBase + idx * 11);
    }
    // Mid-height buttress set-back gables
    buckets.shaftMain.push(box(3.55, 1.4, 3.55, bx, 22.2, bz));
    buckets.shaftMain.push(box(3.45, 1.4, 3.45, bx, 44.8, bz));
  }

  // Mid-face vertical buttress piers separating the 2 bays on West (+Z) and outer flank (±X)
  buckets.shaftDark.push(box(2.2, 46.0, 3.6, cx, 23.0, cz + halfW + 0.6));
  pushPinnacle(buckets.shaftMain, buckets.shaftLight, cx, 45.5, cz + halfW + 1.2, 1.45, 4.2, 5.4, true, seedBase + 21);

  const outerSign = isNorth ? -1 : 1;
  buckets.shaftDark.push(box(3.6, 46.0, 2.2, cx + outerSign * (halfW + 0.6), 23.0, cz));
  pushPinnacle(buckets.shaftMain, buckets.shaftLight, cx + outerSign * (halfW + 1.2), 45.5, cz, 1.45, 4.2, 5.4, true, seedBase + 22);

  // Horizontal stringcourses marking Story 1 (22 m) & Story 2 (45 m)
  buckets.shaftMain.push(box(halfW * 2.14, 1.1, halfW * 2.14, cx, 22.0, cz));
  buckets.shaftMain.push(box(halfW * 2.08, 1.2, halfW * 2.08, cx, 45.0, cz));

  // Two-bay openings on West face (+Z) and Outer flank (±X) for Stories 1 & 2
  const bayOffsets = [-4.6, 4.6];
  for (const [bi, off] of bayOffsets.entries()) {
    // Story 1 West face: inner bay is deeply splayed side portal; outer bay is tall pointed ground window
    const isPortal = (isNorth && bi === 1) || (!isNorth && bi === 0);
    const s1 = buildPointedOpening(
      isPortal ? 5.6 : 5.0,
      isPortal ? 0.8 : 2.2,
      isPortal ? 11.5 : 13.0,
      isPortal ? 17.5 : 18.8,
      isPortal ? 3.2 : 1.8,
      isPortal ? 2 : 3,
      true,
    );
    const frontWallZ = cz + halfW * 0.97;
    buckets.shaftMain.push(...transformGeos(s1.frame, cx + off, 0, frontWallZ, 0));
    buckets.recess.push(...transformGeos(s1.recess, cx + off, 0, frontWallZ, 0));
    if (!isPortal) {
      buckets.glass.push(...transformGeos(s1.glass, cx + off, 0, frontWallZ, 0));
    }
    // Steep crocketed Wimperg gable over each ground bay
    buckets.shaftMain.push(
      gothicGable(3.6, 15.2, 24.4, 0.9, true).translate(cx + off, 0, frontWallZ + 1.45),
    );
    // Story 2 West face: tall pointed lancet window (y = 22.8..43.2 m) + soaring Wimperg gable
    const s2 = buildPointedOpening(5.0, 22.8, 36.2, 42.8, 2.0, 4, true);
    buckets.shaftMain.push(...transformGeos(s2.frame, cx + off, 0, frontWallZ, 0));
    buckets.recess.push(...transformGeos(s2.recess, cx + off, 0, frontWallZ, 0));
    buckets.glass.push(...transformGeos(s2.glass, cx + off, 0, frontWallZ, 0));
    buckets.shaftMain.push(
      gothicGable(3.8, 39.2, 50.2, 0.9, true).translate(cx + off, 0, frontWallZ + 1.15),
    );

    // Outer flank (±X) Stories 1 & 2 openings
    const flankRot = isNorth ? -Math.PI / 2 : Math.PI / 2;
    const flankX = cx + outerSign * (halfW * 0.97);
    const f1 = buildPointedOpening(4.8, 2.4, 13.0, 18.6, 1.8, 3, true);
    buckets.shaftMain.push(...transformGeos(f1.frame, flankX, 0, cz + off, flankRot));
    buckets.recess.push(...transformGeos(f1.recess, flankX, 0, cz + off, flankRot));
    buckets.glass.push(...transformGeos(f1.glass, flankX, 0, cz + off, flankRot));
    buckets.shaftMain.push(
      gothicGable(3.5, 15.4, 24.0, 0.85, true).rotateY(flankRot).translate(flankX + outerSign * 1.1, 0, cz + off),
    );

    const f2 = buildPointedOpening(4.8, 22.8, 36.0, 42.6, 1.8, 4, true);
    buckets.shaftMain.push(...transformGeos(f2.frame, flankX, 0, cz + off, flankRot));
    buckets.recess.push(...transformGeos(f2.recess, flankX, 0, cz + off, flankRot));
    buckets.glass.push(...transformGeos(f2.glass, flankX, 0, cz + off, flankRot));
    buckets.shaftMain.push(
      gothicGable(3.6, 39.2, 49.8, 0.85, true).rotateY(flankRot).translate(flankX + outerSign * 1.1, 0, cz + off),
    );
  }

  // === STORY 3 (Belfry Zone, y = 45..75 m) ===
  const s3Half = 10.2;
  buckets.shaftDark.push(box(s3Half * 1.84, 30.8, s3Half * 1.84, cx, 60.2, cz));
  // Molded cornice at y = 75 m
  buckets.shaftMain.push(box(s3Half * 2.04, 1.3, s3Half * 2.04, cx, 75.0, cz));

  // Four corner buttress clusters stepping inward on Story 3
  for (const [idx, [sx, sz]] of cornerSigns.entries()) {
    const bx = cx + sx * 9.8;
    const bz = cz + sz * 9.8;
    buckets.shaftMain.push(box(3.4, 31.5, 3.4, bx, 60.5, bz));
    // Flanking buttress ribs on the two exterior faces of each corner
    buckets.shaftDark.push(box(1.5, 30.5, 2.2, bx + sx * 1.4, 60.0, bz));
    buckets.shaftDark.push(box(2.2, 30.5, 1.5, bx, 60.0, bz + sz * 1.4));
    // Lower shoulder pinnacles at y = 73 m
    pushPinnacle(buckets.shaftMain, buckets.shaftLight, bx + sx * 1.6, 72.5, bz, 1.25, 3.6, 5.0, true, seedBase + 40 + idx);
    pushPinnacle(buckets.shaftMain, buckets.shaftLight, bx, 72.5, bz + sz * 1.6, 1.25, 3.6, 5.0, true, seedBase + 50 + idx);
  }

  // Single grand tall pointed belfry window on all 4 faces of Story 3 (y = 47..72 m)
  const s3Wall = s3Half * 0.92;
  const faceDirs: Array<{ rot: number; dx: number; dz: number }> = [
    { rot: 0, dx: 0, dz: s3Wall },
    { rot: Math.PI, dx: 0, dz: -s3Wall },
    { rot: Math.PI / 2, dx: s3Wall, dz: 0 },
    { rot: -Math.PI / 2, dx: -s3Wall, dz: 0 },
  ];
  for (const fd of faceDirs) {
    const belfry = buildPointedOpening(6.8, 47.0, 63.5, 71.8, 2.2, 4, true);
    buckets.shaftMain.push(...transformGeos(belfry.frame, cx + fd.dx, 0, cz + fd.dz, fd.rot));
    buckets.recess.push(...transformGeos(belfry.recess, cx + fd.dx, 0, cz + fd.dz, fd.rot));
    buckets.glass.push(...transformGeos(belfry.glass, cx + fd.dx, 0, cz + fd.dz, fd.rot));
    // Tall Wimperg gable crowning each Story 3 belfry window
    buckets.shaftMain.push(
      gothicGable(4.8, 66.8, 79.8, 0.95, true)
        .rotateY(fd.rot)
        .translate(cx + fd.dx * 1.14, 0, cz + fd.dz * 1.14),
    );
  }

  // === STORY 4 (Octagonal Lantern & 4 Detached ~30 m Corner Pinnacle Clusters, y = 75..105 m) ===
  const octBaseY = 74.5;
  const octTopY = 102.5;
  const octR = 8.4;

  // Octagonal lantern pier columns (8 main piers forming open belfry arches)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const px = cx + Math.cos(a) * octR;
    const pz = cz + Math.sin(a) * octR;
    // Main octagonal rib pier with outward fin
    buckets.octagonStone.push(rotBox(1.85, octTopY - octBaseY + 1.0, 2.35, px, (octBaseY + octTopY) / 2, pz, -a));
    // Slender pinnacle capping each octagon corner at spire springing
    pushPinnacle(
      buckets.octagonStone,
      buckets.cornerTurretsLight,
      px + Math.cos(a) * 0.55,
      octTopY - 0.8,
      pz + Math.sin(a) * 0.55,
      1.15,
      4.5,
      7.2,
      true,
      seedBase + 80 + i,
    );

    // Tall pointed arch & gable on each of the 8 lantern faces
    const aMid = a + Math.PI / 8;
    const fx = cx + Math.cos(aMid) * (octR * 0.92);
    const fz = cz + Math.sin(aMid) * (octR * 0.92);
    const faceRot = Math.atan2(Math.cos(aMid), Math.sin(aMid));
    const octWin = buildPointedOpening(4.2, 77.2, 92.5, 98.8, 1.5, 3, true);
    buckets.octagonStone.push(...transformGeos(octWin.frame, fx, 0, fz, faceRot));
    // Deep recessed interior dark ring (partial, leaving upper arches open-looking)
    buckets.recess.push(...transformGeos(octWin.recess, fx, 0, fz, faceRot));
    // Steep openwork gable at base of each spire face (y = 95.5..107.8 m)
    buckets.octagonStone.push(
      gothicGable(3.3, 95.5, 108.2, 0.72, true)
        .rotateY(faceRot)
        .translate(cx + Math.cos(aMid) * (octR * 0.97), 0, cz + Math.sin(aMid) * (octR * 0.97)),
    );
  }
  // Structural octagonal ring-beams tying the 8 piers at base, mid (97.25 m viewing gallery), and spire springing (102 m)
  for (const ringY of [75.6, 86.0, 97.25, 102.0]) {
    const outerP = regularPolygon(8, octR + 0.5, Math.PI / 8, cx, cz);
    const innerP = regularPolygon(8, octR - 1.2, Math.PI / 8, cx, cz);
    const s = new THREE.Shape(outerP.map(([x, z]) => new THREE.Vector2(x, -z)));
    s.holes.push(new THREE.Path(innerP.map(([x, z]) => new THREE.Vector2(x, -z))));
    buckets.octagonStone.push(
      new THREE.ExtrudeGeometry(s, { depth: 1.15, bevelEnabled: false })
        .rotateX(-Math.PI / 2)
        .translate(0, ringY, 0),
    );
  }

  // FOUR DETACHED CORNER PINNACLE CLUSTERS (Eckfialen, ~30 m tall, y = 74..109 m)
  // Physically tied into the Story 3 corner piers below & bridged to the octagon so zero floating!
  for (const [idx, [sx, sz]] of cornerSigns.entries()) {
    const tx = cx + sx * 9.55;
    const tz = cz + sz * 9.55;
    const targetCluster = isNorth && idx === 0 ? buckets.cornerTurretsLight : buckets.cornerTurrets;

    // Connecting stone strut bridge tying detached corner turret to octagon pier at y = 84 m and 96 m
    for (const brY of [84.0, 96.0]) {
      targetCluster.push(bar([cx + sx * 6.0, brY, cz + sz * 6.0], [tx, brY, tz], 0.85, 1.1));
    }

    // Main central turret of the corner cluster (y = 74..110 m, overlapping the lower spire!)
    pushPinnacle(
      targetCluster,
      buckets.cornerTurretsLight,
      tx,
      74.2,
      tz,
      2.65,
      19.5,
      16.2,
      true,
      seedBase + 120 + idx,
    );
    // 4 flanking satellite spirelets clustering around each corner turret (classic Cologne silhouette!)
    const satOffsets: Array<[number, number]> = [
      [sx * 1.45, 0],
      [0, sz * 1.45],
      [sx * 1.15, -sz * 1.15],
      [-sx * 1.15, sz * 1.15],
    ];
    for (const [si, [ox, oz]] of satOffsets.entries()) {
      pushPinnacle(
        targetCluster,
        buckets.cornerTurretsLight,
        tx + ox,
        74.2,
        tz + oz,
        1.15,
        11.5,
        11.5,
        true,
        seedBase + 140 + idx * 5 + si,
      );
    }
  }

  // === OPENWORK OCTAGONAL STONE SPIRE (Maßwerkhelm, y = 100.5 .. totalHeight - 9.5 m) ===
  // CRITICAL REALISM: True openwork Gothic stone lattice so sky is clearly visible through the spire!
  const spireBaseY = 101.2;
  const finialH = 9.50;
  const spireTopY = totalHeight - finialH; // 147.72 m (South) / 147.68 m (North)
  const spireH = spireTopY - spireBaseY; // ~46.5 m
  const rBottom = 7.95; // ~15.9 m octagonal base diameter (matches spec 14–16 m)
  const rTop = 0.68; // tapers cleanly at ~81° slope into Kreuzblume stem
  const tiers = 8;

  const ribPoint = (cornerIdx: number, t: number): Point => {
    const a = (cornerIdx / 8) * TAU + Math.PI / 8;
    // Very slight graceful entasis curve near summit like real stone Maßwerkhelm
    const r = THREE.MathUtils.lerp(rBottom, rTop, t ** 0.96);
    const y = spireBaseY + spireH * t;
    return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  };

  // 1) Eight heavy corner diagonal stone ribs (Gratrippe)
  for (let i = 0; i < 8; i++) {
    for (let s = 0; s < tiers; s++) {
      const t0 = s / tiers;
      const t1 = (s + 1) / tiers;
      const p0 = ribPoint(i, t0);
      const p1 = ribPoint(i, t1);
      const ribThick = THREE.MathUtils.lerp(0.82, 0.34, (t0 + t1) / 2);
      buckets.spireRibs.push(bar(p0, p1, ribThick, ribThick * 1.15));

      // Crockets (Krabben) stepping up every rib!
      const crocketCount = s < 5 ? 3 : 2;
      for (let c = 0; c < crocketCount; c++) {
        const tc = t0 + ((c + 0.5) / crocketCount) * (t1 - t0);
        const a = (i / 8) * TAU + Math.PI / 8;
        const p = ribPoint(i, tc);
        const cSize = THREE.MathUtils.lerp(0.62, 0.28, tc);
        const outR = cSize * 0.72;
        buckets.spireCrockets.push(
          rotBox(
            cSize * 0.65,
            cSize * 0.85,
            cSize * 1.05,
            p[0] + Math.cos(a) * outR,
            p[1] + cSize * 0.15,
            p[2] + Math.sin(a) * outR,
            -a + Math.PI / 2,
          ),
        );
      }
    }
  }

  // 2) Horizontal stone ring-bands (Gurtgesimse) + OPENWORK Gothic diamond/pointed tracery on all 8 faces
  for (let s = 0; s < tiers; s++) {
    const t0 = s / tiers;
    const t1 = (s + 1) / tiers;
    const tMid = (t0 + t1) / 2;
    const ringThick = THREE.MathUtils.lerp(0.50, 0.24, t1);
    const barThick = THREE.MathUtils.lerp(0.30, 0.16, tMid);

    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      const b0 = ribPoint(i, t0);
      const b1 = ribPoint(next, t0);
      const u0 = ribPoint(i, t1);
      const u1 = ribPoint(next, t1);

      // Horizontal band at top of each tier
      buckets.spireRibs.push(bar(u0, u1, ringThick, ringThick * 0.92));

      // Mid-points for authentic Gothic pointed diamond + trefoil openwork tracery
      const botMid: Point = [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2, (b0[2] + b1[2]) / 2];
      const topMid: Point = [(u0[0] + u1[0]) / 2, (u0[1] + u1[1]) / 2, (u0[2] + u1[2]) / 2];
      const leftMid: Point = [(b0[0] + u0[0]) / 2, (b0[1] + u0[1]) / 2, (b0[2] + u0[2]) / 2];
      const rightMid: Point = [(b1[0] + u1[0]) / 2, (b1[1] + u1[1]) / 2, (b1[2] + u1[2]) / 2];

      // Pointed arch chevron rising inside the panel (keeps open sky voids inside!)
      buckets.spireTracery.push(bar(b0, topMid, barThick, barThick));
      buckets.spireTracery.push(bar(b1, topMid, barThick, barThick));
      // Lower diamond/quatrefoil cross-brace on lower 6 tiers
      if (s < 6) {
        buckets.spireTracery.push(bar(botMid, leftMid, barThick * 0.85, barThick * 0.85));
        buckets.spireTracery.push(bar(botMid, rightMid, barThick * 0.85, barThick * 0.85));
        buckets.spireTracery.push(bar(leftMid, topMid, barThick * 0.85, barThick * 0.85));
        buckets.spireTracery.push(bar(rightMid, topMid, barThick * 0.85, barThick * 0.85));
      }
    }
  }

  // 3) Top cap stone & grand 9.50 m Kreuzblume finial reaching EXACT tower height
  buckets.spireRibs.push(cylinder(rTop * 1.15, rTop * 0.85, 1.4, cx, spireTopY - 0.9, cz, 8));
  pushKreuzblume(buckets.finials, cx, spireTopY, cz, finialH, 4.6);
}

/**
 * Builds the iconic 19th-century iron-and-lead Crossing Tower (Vierungsturm)
 * rising from the 61.10 m ridge intersection to the gilded star at 109.12 m.
 */
function buildCrossingTower(
  cz: number,
  ironOut: Geo[],
  leadOut: Geo[],
  gildedOut: Geo[],
): void {
  const baseY = 51.0; // Anchored solidly inside crossing masonry/roof below ridge (zero floating!)
  const drumBaseY = 60.2;
  const drumTopY = 74.5;
  const spireBaseY = 74.2;
  const spireTopY = 104.2;
  const octR = 4.4; // ~8.8 m diameter per spec

  // Hidden square steel/masonry seat inside roof crossing (12.8 m square)
  ironOut.push(box(11.6, drumBaseY - baseY + 1.0, 11.6, 0, (baseY + drumBaseY) / 2, cz));

  // Octagonal moulded lead plinth above roof ridge
  leadOut.push(cylinder(octR * 1.14, octR * 1.06, 2.4, 0, drumBaseY - 0.8, cz, 8));

  // Open octagonal lantern drum: 8 slender iron-and-lead columns + pointed open arches + 8 corner spirelets
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const nextA = ((i + 1) / 8) * TAU + Math.PI / 8;
    const px = Math.cos(a) * octR;
    const pz = cz + Math.sin(a) * octR;
    const nx = Math.cos(nextA) * octR;
    const nz = cz + Math.sin(nextA) * octR;

    // Corner column
    ironOut.push(cylinder(0.42, 0.38, drumTopY - drumBaseY + 1.0, px, drumBaseY, pz, 6));
    // Slender exterior pinnacle at cornice (angel figure pedestal + needle spirelet)
    leadOut.push(cylinder(0.36, 0.14, 7.6, px * 1.14, drumTopY - 1.2, cz + Math.sin(a) * octR * 1.14, 6));
    // Small gilded/lead angel figure silhouette at drum cornice
    gildedOut.push(cylinder(0.22, 0.16, 1.9, px * 1.07, drumTopY - 0.5, cz + Math.sin(a) * octR * 1.07, 6));

    // Pointed arch lintel connecting adjacent lantern piers
    const midX = (px + nx) / 2;
    const midZ = (pz + nz) / 2;
    ironOut.push(bar([px, drumTopY - 2.6, pz], [midX, drumTopY - 0.4, midZ], 0.36, 0.42));
    ironOut.push(bar([nx, drumTopY - 2.6, nz], [midX, drumTopY - 0.4, midZ], 0.36, 0.42));
    // Small gablet crowning each lantern face
    leadOut.push(bar([px, drumTopY - 0.4, pz], [midX, drumTopY + 3.4, midZ], 0.28, 0.34));
    leadOut.push(bar([nx, drumTopY - 0.4, nz], [midX, drumTopY + 3.4, midZ], 0.28, 0.34));
  }

  // Drum ring cornice
  leadOut.push(cylinder(octR * 1.08, octR * 1.02, 1.2, 0, drumTopY - 0.8, cz, 8));

  // Slender octagonal spire (lead-clad core ribs + open iron-lattice upper spire + crockets)
  const spireTiers = 7;
  const r0 = octR * 0.88;
  const r1 = 0.28;
  const pt = (i: number, t: number): Point => {
    const a = (i / 8) * TAU + Math.PI / 8;
    const r = THREE.MathUtils.lerp(r0, r1, t);
    return [Math.cos(a) * r, spireBaseY + (spireTopY - spireBaseY) * t, cz + Math.sin(a) * r];
  };
  // Inner slender dark-lead core shaft for solidity & contrast
  leadOut.push(cylinder(r0 * 0.72, r1 * 0.7, spireTopY - spireBaseY, 0, spireBaseY, cz, 8));

  for (let i = 0; i < 8; i++) {
    const next = (i + 1) % 8;
    for (let s = 0; s < spireTiers; s++) {
      const t0 = s / spireTiers;
      const t1 = (s + 1) / spireTiers;
      const p0 = pt(i, t0);
      const p1 = pt(i, t1);
      const q1 = pt(next, t1);
      const thick = THREE.MathUtils.lerp(0.32, 0.14, t1);
      ironOut.push(bar(p0, p1, thick, thick));
      ironOut.push(bar(p1, q1, thick * 0.85, thick * 0.85));
      // Small crocket on outer rib
      const a = (i / 8) * TAU + Math.PI / 8;
      const pm = pt(i, (t0 + t1) / 2);
      const cSz = THREE.MathUtils.lerp(0.36, 0.18, (t0 + t1) / 2);
      leadOut.push(box(cSz, cSz, cSz, pm[0] + Math.cos(a) * cSz * 0.65, pm[1], pm[2] + Math.sin(a) * cSz * 0.65));
    }
  }

  // Finial stem & GILDED STAR at exact 109.12 m summit (critical realism rule #6!)
  const starCenterY = CROSSING_TOWER_H - 1.35; // 107.77 m; top ray reaches exact 109.12 m
  gildedOut.push(cylinder(0.18, 0.11, starCenterY - spireTopY + 1.2, 0, spireTopY - 0.8, cz, 8));
  // Horizontal crossbar beneath the star (visible in crossing.jpg!)
  gildedOut.push(box(2.3, 0.22, 0.22, 0, spireTopY + 1.9, cz));
  gildedOut.push(box(0.22, 0.22, 2.3, 0, spireTopY + 1.9, cz));
  // 8-pointed gilded Star (Vergoldeter Stern)
  gildedOut.push(sphere(0.45, 0, starCenterY, cz, 8, 6));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const rayL = k % 2 === 0 ? 1.35 : 0.95;
    gildedOut.push(
      bar(
        [0, starCenterY, cz],
        [Math.sin(a) * rayL, starCenterY + Math.cos(a) * rayL, cz],
        0.16,
        0.16,
      ),
    );
    gildedOut.push(
      bar(
        [0, starCenterY, cz],
        [0, starCenterY + Math.cos(a) * rayL, cz + Math.sin(a) * rayL],
        0.16,
        0.16,
      ),
    );
  }
}

export function buildCologneCathedral(ctx: ArchitectureBuilderContext): void {
  // === PBR MATERIALS (calibrated to Kölner Dom Drachenfels Trachyt + Sandstein + Bleidach) ===
  const trachytDark = stone(ctx, 0x4c4843, 0.89, 0.0, 'masonry');
  const sandstoneMain = stone(ctx, 0x756d62, 0.85, 0.0, 'sandstone');
  const sandstoneLight = stone(ctx, 0xa89f8d, 0.80, 0.0, 'sandstone');
  const plazaStone = stone(ctx, 0x57544e, 0.91, 0.0, 'masonry');
  const recessShadow = stone(ctx, 0x18171a, 0.96, 0.0, 'masonry');
  const leadRoof = pbrMat(ctx, {
    color: 0x5c6773,
    roughness: 0.64,
    metalness: 0.34,
    surface: 'brushedMetal',
  });
  const crossingIron = pbrMat(ctx, {
    color: 0x434d57,
    roughness: 0.45,
    metalness: 0.58,
    surface: 'wroughtIron',
  });
  const gildedGold = ctx.registerNightGlow(
    pbrMat(ctx, {
      color: 0xdcb45a,
      roughness: 0.24,
      metalness: 0.92,
      surface: 'gildedMetal',
    }),
    0xffcf6e,
    0.85,
    0.04,
  );
  const stainedGlass = ctx.registerNightGlow(
    pbrMat(ctx, {
      color: 0x2c3b4c,
      roughness: 0.18,
      metalness: 0.12,
      surface: 'architecturalGlass',
    }),
    0xdca452,
    1.35,
    0.05,
  );

  const emit = (
    name: string,
    geos: Geo[],
    mat: THREE.Material,
    layer: ArchLayer,
    explode?: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    if (!geos.length) return;
    for (const g of geos) g.scale(M, M, M);
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `cologne-cathedral:${name}`;
  };

  // === 1. FOUNDATION PLINTH & PORTAL STEPS (Domplatte tight cathedral seat, y = 0..1.4 m) ===
  const plinthGeos: Geo[] = [];
  // Main cruciform stepped plinth following cathedral footprint cleanly
  plinthGeos.push(box(WEST_FACADE_W + 1.6, 1.1, 29.0, 0, 0.55, Z_TOWER_C + 1.2));
  plinthGeos.push(box(X_OUTER_PIER * 2 + 2.4, 1.1, 86.0, 0, 0.55, 2.0));
  plinthGeos.push(box(TRANSEPT_SPAN + 0.3, 1.1, TRANSEPT_FACADE_W + 0.8, 0, 0.55, Z_CROSS));
  // Apse & radiating chapels circular-polygonal podium
  plinthGeos.push(cylinder(32.5, 32.1, 1.1, 0, 0, Z_APSE_C, 16));
  // Northeast Sacristy podium (tucked inside North Transept line)
  plinthGeos.push(box(19.0, 1.1, 25.0, -30.5, 0.55, -28.5));
  // West portal entrance steps (+Z)
  for (let s = 0; s < 3; s++) {
    plinthGeos.push(box(28.0 - s * 1.0, 0.36, 1.8 - s * 0.45, 0, 0.18 + s * 0.36, Z_WEST_FACE + 2.2 - s * 0.55));
  }
  // South transept steps (+X) & North transept steps (-X)
  for (const sx of [1, -1]) {
    for (let s = 0; s < 3; s++) {
      plinthGeos.push(
        box(1.8 - s * 0.45, 0.36, 24.0 - s * 1.0, sx * (X_TRANS_FACE + 2.1 - s * 0.55), 0.18 + s * 0.36, Z_CROSS),
      );
    }
  }
  emit('c01-cathedral-plinth-and-steps', plinthGeos, plazaStone, 'foundation', [0, -0.35, 0], 'dark');

  // === 2. NAVE, CHOIR & TRANSEPT STRUCTURAL BODY (5-aisle nave, 3-aisle transept, 4-bay choir) ===
  const lowerWallDark: Geo[] = [];
  const lowerWallMain: Geo[] = [];
  const clerestoryMain: Geo[] = [];
  const clerestoryLight: Geo[] = [];
  const glassGeos: Geo[] = [];
  const recessGeos: Geo[] = [];
  const roofGeos: Geo[] = [];
  const roofTrimGeos: Geo[] = [];

  // Central Nave & Choir Clerestory Box (from West towers Z_TOWER_BACK = +45.2 to Apse Z_APSE_C = -39.55)
  const centralLen = Z_TOWER_BACK - Z_APSE_C; // 84.75 m
  const centralMidZ = (Z_TOWER_BACK + Z_APSE_C) / 2;
  lowerWallDark.push(box(X_NAVE_HALF * 2, TRIFORIUM_TOP_Y, centralLen, 0, TRIFORIUM_TOP_Y / 2, centralMidZ));
  clerestoryMain.push(
    box(X_NAVE_HALF * 2, ROOF_EAVE_Y - TRIFORIUM_TOP_Y + 0.6, centralLen, 0, (ROOF_EAVE_Y + TRIFORIUM_TOP_Y) / 2, centralMidZ),
  );
  // Roof walkway parapet (Dachumgang at 47.0 m)
  clerestoryLight.push(box(X_NAVE_HALF * 2 + 0.9, 1.5, centralLen + 0.4, 0, ROOF_EAVE_Y + 0.45, centralMidZ));

  // Double side-aisle lower volume along Nave (4 free bays + bay under transept merge) & Straight Choir (3 free bays)
  const naveFreeLen = Z_TOWER_BACK - Z_TRANS_W; // 30.6 m
  const naveFreeMidZ = (Z_TOWER_BACK + Z_TRANS_W) / 2;
  const choirFreeLen = Z_TRANS_E - Z_APSE_C; // 22.95 m
  const choirFreeMidZ = (Z_TRANS_E + Z_APSE_C) / 2;

  for (const sx of [-1, 1]) {
    // Nave double aisle block (x = 7.8..23.4 m)
    const aisleW = X_OUTER_WALL - X_NAVE_HALF;
    const aisleCx = sx * (X_NAVE_HALF + aisleW / 2);
    lowerWallDark.push(box(aisleW + 0.5, AISLE_ROOF_EAVE_Y, naveFreeLen + 1.0, aisleCx, AISLE_ROOF_EAVE_Y / 2, naveFreeMidZ));
    // Clean sloped lead aisle roof prisms (inner + outer aisle)
    const slopePrism = (xInner: number, xOuter: number, z0: number, z1: number, yLow: number, yHigh: number): Geo => {
      const sign = xOuter > xInner ? 1 : -1;
      const w = Math.abs(xOuter - xInner);
      const pts: Plan[] = sign > 0
        ? [[0, yLow], [w, yLow], [0, yHigh]]
        : [[-w, yLow], [0, yLow], [0, yHigh]];
      return relief(pts, Math.abs(z1 - z0)).translate(xInner, 0, Math.min(z0, z1));
    };
    roofGeos.push(slopePrism(sx * X_NAVE_HALF, sx * (X_OUTER_WALL + 0.35), Z_TRANS_W - 0.4, Z_TOWER_BACK + 0.4, AISLE_ROOF_EAVE_Y - 0.2, AISLE_ROOF_TOP_Y));
    // Straight Choir double aisle block + sloped lead roof
    lowerWallDark.push(box(aisleW + 0.5, AISLE_ROOF_EAVE_Y, choirFreeLen + 1.0, aisleCx, AISLE_ROOF_EAVE_Y / 2, choirFreeMidZ));
    roofGeos.push(slopePrism(sx * X_NAVE_HALF, sx * (X_OUTER_WALL + 0.35), Z_APSE_C - 0.4, Z_TRANS_E + 0.4, AISLE_ROOF_EAVE_Y - 0.2, AISLE_ROOF_TOP_Y));

    // Aisle outer windows & Clerestory high windows along Nave (4 bays) & Choir (3 bays)
    const wallRot = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    const naveBayCenters = Array.from({ length: 4 }, (_, i) => Z_TOWER_BACK - (i + 0.5) * BAY);
    const choirBayCenters = Array.from({ length: 3 }, (_, i) => Z_TRANS_E - (i + 0.5) * BAY);
    for (const [bi, bz] of [...naveBayCenters, ...choirBayCenters].entries()) {
      // Skip North choir aisle window where NE Sacristy attaches
      const coveredBySacristy = sx < 0 && bz < Z_TRANS_E;
      if (!coveredBySacristy) {
        const aw = buildPointedOpening(4.4, 3.2, 13.8, 19.2, 1.35, 3, true);
        lowerWallMain.push(...transformGeos(aw.frame, sx * (X_OUTER_WALL + 0.12), 0, bz, wallRot));
        recessGeos.push(...transformGeos(aw.recess, sx * (X_OUTER_WALL + 0.12), 0, bz, wallRot));
        glassGeos.push(...transformGeos(aw.glass, sx * (X_OUTER_WALL + 0.12), 0, bz, wallRot));
        // Small aisle roof gablet
        lowerWallMain.push(
          gothicGable(3.1, AISLE_ROOF_EAVE_Y - 0.8, AISLE_ROOF_EAVE_Y + 4.8, 0.75, false)
            .rotateY(wallRot)
            .translate(sx * (X_OUTER_WALL + 0.25), 0, bz),
        );
      }

      // Clerestory high window (y = 29.2..45.8 m, height ~16.6 m) + pointed stone gablet along roof walkway
      const cw = buildPointedOpening(5.2, 29.2, 40.5, 45.8, 1.5, 4, true);
      clerestoryMain.push(...transformGeos(cw.frame, sx * (X_NAVE_HALF + 0.12), 0, bz, wallRot));
      recessGeos.push(...transformGeos(cw.recess, sx * (X_NAVE_HALF + 0.12), 0, bz, wallRot));
      glassGeos.push(...transformGeos(cw.glass, sx * (X_NAVE_HALF + 0.12), 0, bz, wallRot));
      clerestoryLight.push(
        gothicGable(3.6, 44.2, 51.2, 0.75, true)
          .rotateY(wallRot)
          .translate(sx * (X_NAVE_HALF + 0.4), 0, bz),
      );
      // Small roof-walkway pinnacle between clerestory gables
      pushPinnacle(
        clerestoryMain,
        clerestoryLight,
        sx * (X_NAVE_HALF + 0.35),
        46.5,
        bz + BAY / 2,
        0.95,
        3.2,
        4.4,
        false,
        300 + bi,
      );
    }
  }

  // Transept Central Volume (3-aisle transept spanning X = -40.525..+40.525 m, centered at Z_CROSS = -1.0 m)
  const transCentralW = 15.2; // matches nave/choir width
  const transArmLen = X_TRANS_FACE * 2; // 81.05 m wall-to-wall
  lowerWallDark.push(box(transArmLen, TRIFORIUM_TOP_Y, transCentralW, 0, TRIFORIUM_TOP_Y / 2, Z_CROSS));
  clerestoryMain.push(
    box(transArmLen, ROOF_EAVE_Y - TRIFORIUM_TOP_Y + 0.6, transCentralW, 0, (ROOF_EAVE_Y + TRIFORIUM_TOP_Y) / 2, Z_CROSS),
  );
  clerestoryLight.push(box(transArmLen + 0.4, 1.5, transCentralW + 0.9, 0, ROOF_EAVE_Y + 0.45, Z_CROSS));

  // Transept West & East Side Aisles (each extending from |x| = 15 m out to X_TRANS_FACE = 40.525 m)
  for (const sx of [-1, 1]) {
    const armStart = X_NAVE_HALF;
    const armEnd = X_TRANS_FACE;
    const armSpan = armEnd - armStart;
    const armCx = sx * (armStart + armSpan / 2);
    for (const sz of [-1, 1]) {
      const zInner = Z_CROSS + sz * (transCentralW / 2);
      const zOuter = Z_CROSS + sz * 15.6;
      const aisleD = Math.abs(zOuter - zInner);
      const zMid = (zInner + zOuter) / 2;
      lowerWallDark.push(box(armSpan, AISLE_ROOF_EAVE_Y, aisleD, armCx, AISLE_ROOF_EAVE_Y / 2, zMid));
      // Sloped lead roof over transept aisle
      const profile: Plan[] = sz > 0
        ? [[0, AISLE_ROOF_EAVE_Y - 0.2], [aisleD + 0.3, AISLE_ROOF_EAVE_Y - 0.2], [0, AISLE_ROOF_TOP_Y]]
        : [[-aisleD - 0.3, AISLE_ROOF_EAVE_Y - 0.2], [0, AISLE_ROOF_EAVE_Y - 0.2], [0, AISLE_ROOF_TOP_Y]];
      roofGeos.push(
        relief(profile, armSpan)
          .rotateY(-Math.PI / 2)
          .translate(sx > 0 ? armEnd : armStart, 0, zInner),
      );

      // 2 bays of transept side-aisle windows & clerestory windows on each transept flank
      const flankRot = sz > 0 ? 0 : Math.PI;
      for (let tb = 0; tb < 2; tb++) {
        const tx = sx * (X_OUTER_WALL + (tb + 0.5) * 7.8);
        if (Math.abs(tx) > X_TRANS_FACE - 2.2) continue;
        // Skip North-East transept lower flank if adjacent to Sacristy
        const nearSac = sx < 0 && sz < 0 && tb === 0;
        if (!nearSac) {
          const aw = buildPointedOpening(4.4, 3.2, 13.8, 19.2, 1.3, 3, true);
          lowerWallMain.push(...transformGeos(aw.frame, tx, 0, zOuter + sz * 0.12, flankRot));
          recessGeos.push(...transformGeos(aw.recess, tx, 0, zOuter + sz * 0.12, flankRot));
          glassGeos.push(...transformGeos(aw.glass, tx, 0, zOuter + sz * 0.12, flankRot));
        }
        const cw = buildPointedOpening(5.0, 29.2, 40.5, 45.8, 1.4, 4, true);
        clerestoryMain.push(...transformGeos(cw.frame, tx, 0, zInner + sz * 0.12, flankRot));
        recessGeos.push(...transformGeos(cw.recess, tx, 0, zInner + sz * 0.12, flankRot));
        glassGeos.push(...transformGeos(cw.glass, tx, 0, zInner + sz * 0.12, flankRot));
        clerestoryLight.push(
          gothicGable(3.5, 44.2, 51.0, 0.72, true)
            .rotateY(flankRot)
            .translate(tx, 0, zInner + sz * 0.35),
        );
      }
    }
  }

  // === 3. EAST END: 7/12 POLYGONAL APSE, AMBULATORY & 7 RADIATING CHAPELS (Kapellenkranz) ===
  const apseDark: Geo[] = [];
  const apseMain: Geo[] = [];
  const apseLight: Geo[] = [];

  // Inner 7/12 dodecagonal apse choir clerestory (radius 7.9 m around (0, Z_APSE_C))
  const apseHalfSpan = 7; // 7 faces spanning -90°..+90° around -Z (every 30°: -90°, -60°, -30°, 0°, +30°, +60°, +90°)
  const apseRadius = X_NAVE_HALF; // 7.8 m
  const ambRadius = 16.0; // Ambulatory roof radius
  const chapelCenterR = 23.2; // Distance from Z_APSE_C to each of the 7 radiating chapel centres
  const chapelR = 6.2; // Each chapel polygonal radius -> outer face reaches 29.4 m, buttress reaches 32.74 m (-72.29 m!)

  // Inner polygonal choir prism (0..47 m)
  const apsePolyPts: Plan[] = [[apseRadius, Z_APSE_C + 1.0]];
  for (let i = 0; i <= apseHalfSpan; i++) {
    // Angle from -Z axis: -105° to +105° in 30° steps (7 faces centered at -90, -60, -30, 0, +30, +60, +90)
    const ang = ((-105 + i * 30) * Math.PI) / 180;
    apsePolyPts.push([Math.sin(ang) * apseRadius, Z_APSE_C - Math.cos(ang) * apseRadius]);
  }
  apsePolyPts.push([-apseRadius, Z_APSE_C + 1.0]);
  apseDark.push(footprint(apsePolyPts, 0, TRIFORIUM_TOP_Y));
  apseMain.push(footprint(apsePolyPts, TRIFORIUM_TOP_Y - 0.5, ROOF_EAVE_Y - TRIFORIUM_TOP_Y + 1.0));
  // Ambulatory lower drum (y = 0..22.5 m)
  const ambPts: Plan[] = [[ambRadius, Z_APSE_C + 1.0]];
  for (let i = 0; i <= apseHalfSpan; i++) {
    const ang = ((-105 + i * 30) * Math.PI) / 180;
    ambPts.push([Math.sin(ang) * ambRadius, Z_APSE_C - Math.cos(ang) * ambRadius]);
  }
  ambPts.push([-ambRadius, Z_APSE_C + 1.0]);
  apseDark.push(footprint(ambPts, 0, AISLE_ROOF_EAVE_Y + 0.5));
  // Sloped ambulatory lead roof ring
  const ambRoofBot: Plan[] = [];
  const ambRoofTop: Plan[] = [];
  for (let i = 0; i <= 12; i++) {
    const ang = ((-105 + (i / 12) * 210) * Math.PI) / 180;
    ambRoofBot.push([Math.sin(ang) * (ambRadius + 0.4), Z_APSE_C - Math.cos(ang) * (ambRadius + 0.4)]);
    ambRoofTop.push([Math.sin(ang) * (apseRadius - 0.2), Z_APSE_C - Math.cos(ang) * (apseRadius - 0.2)]);
  }
  roofGeos.push(loftPlans(ambRoofBot, ambRoofTop, AISLE_ROOF_EAVE_Y - 0.2, AISLE_ROOF_TOP_Y + 0.4));

  // Conical polygonal apse main roof cap meeting choir ridge at 61.10 m
  const apseRoofBot: Plan[] = [];
  const apseRoofTop: Plan[] = [];
  for (let i = 0; i <= 7; i++) {
    const ang = ((-105 + i * 30) * Math.PI) / 180;
    apseRoofBot.push([Math.sin(ang) * (apseRadius + 0.45), Z_APSE_C - Math.cos(ang) * (apseRadius + 0.45)]);
    apseRoofTop.push([Math.sin(ang) * 0.25, Z_APSE_C - Math.cos(ang) * 0.25]);
  }
  roofGeos.push(loftPlans(apseRoofBot, apseRoofTop, ROOF_EAVE_Y - 0.2, ROOF_RIDGE_Y));
  // Iconic gilded East Apse Ridge Cross / Pinnacle visible in east.jpg & northeast.jpg!
  const eastCrossGeos: Geo[] = [];
  eastCrossGeos.push(cylinder(0.26, 0.14, 7.2, 0, ROOF_RIDGE_Y - 0.6, Z_APSE_C, 8));
  eastCrossGeos.push(box(2.2, 0.24, 0.24, 0, ROOF_RIDGE_Y + 4.8, Z_APSE_C));
  eastCrossGeos.push(box(0.24, 0.24, 2.2, 0, ROOF_RIDGE_Y + 4.8, Z_APSE_C));
  eastCrossGeos.push(sphere(0.42, 0, ROOF_RIDGE_Y + 6.6, Z_APSE_C, 8, 6));

  // SEVEN RADIATING POLYGONAL CHAPELS (Kapellenkranz: axial chapel at 0°, 3 north, 3 south at ±30°, ±60°, ±90°)
  const chapelAnglesDeg = [-90, -60, -30, 0, 30, 60, 90];
  for (const [ci, deg] of chapelAnglesDeg.entries()) {
    const ang = (deg * Math.PI) / 180;
    const dirX = Math.sin(ang);
    const dirZ = -Math.cos(ang);
    const chX = dirX * chapelCenterR;
    const chZ = Z_APSE_C + dirZ * chapelCenterR;
    const isAxial = deg === 0;
    const localR = isAxial ? chapelR * 1.12 : chapelR;
    const chapelH = AISLE_ROOF_EAVE_Y + (isAxial ? 1.2 : 0.4);

    // Polygonal chapel masonry volume (7-sided apsidal projection overlapping ambulatory)
    const chPoly = regularPolygon(7, localR, ang, chX, chZ);
    apseDark.push(footprint(chPoly, 0, chapelH));
    // Connector bridge neck to ambulatory (ensures solid masonry seating)
    apseDark.push(
      rotBox(localR * 1.45, chapelH, 9.5, dirX * (chapelCenterR - 4.2), chapelH / 2, Z_APSE_C + dirZ * (chapelCenterR - 4.2), -ang),
    );
    // Pitched polygonal lead roof over each chapel
    roofGeos.push(cylinder(localR * 1.03, 0.25, 4.4, chX, chapelH - 0.2, chZ, 7).rotateY(0));

    // Three tall lancet chapel windows facing outward around each chapel's outer facets
    for (const subDeg of [-38, 0, 38]) {
      const sa = ang + (subDeg * Math.PI) / 180;
      const wx = chX + Math.sin(sa) * (localR * 0.91);
      const wz = chZ - Math.cos(sa) * (localR * 0.91);
      const wRot = Math.atan2(Math.sin(sa), -Math.cos(sa));
      const win = buildPointedOpening(2.4, 3.0, 14.5, 19.2, 1.1, 2, true);
      apseMain.push(...transformGeos(win.frame, wx, 0, wz, wRot));
      recessGeos.push(...transformGeos(win.recess, wx, 0, wz, wRot));
      glassGeos.push(...transformGeos(win.glass, wx, 0, wz, wRot));
    }

    // Radiating exterior buttress pier at chapel ribs (axial chapel outer buttress reaches exact z = -72.29 m!)
    const outerPierR = isAxial ? TOTAL_LEN / 2 + Z_APSE_C - 1.2 : chapelCenterR + localR + 1.15;
    // Note: Z_APSE_C = -39.55, so distance to -72.29 is 32.74 m. Pier half-depth 1.2 -> center at 31.54 m!
    const actualOuterR = isAxial ? 31.54 : outerPierR;
    const pOutX = dirX * actualOuterR;
    const pOutZ = Z_APSE_C + dirZ * actualOuterR;
    const pMidX = dirX * 16.8;
    const pMidZ = Z_APSE_C + dirZ * 16.8;
    const pInX = dirX * (apseRadius - 0.4);
    const pInZ = Z_APSE_C + dirZ * (apseRadius - 0.4);

    // Outer radiating buttress pier + tall pinnacle
    apseMain.push(rotBox(2.2, 34.0, 2.4, pOutX, 17.0, pOutZ, -ang));
    pushPinnacle(apseMain, apseLight, pOutX, 33.8, pOutZ, 1.65, 6.2, 9.2, true, 700 + ci);

    // Intermediate radiating pier on ambulatory line + tall pinnacle
    apseMain.push(rotBox(2.0, 41.0, 2.2, pMidX, 20.5, pMidZ, -ang));
    pushPinnacle(apseMain, apseLight, pMidX, 40.8, pMidZ, 1.5, 5.5, 8.6, true, 720 + ci);

    // Double-span, double-tier radiating flying buttresses (4 arches per radial axis!)
    pushFlyingArch(apseMain, [pOutX, 24.5, pOutZ], [pMidX, 29.8, pMidZ], 0.95, 1.45, 4);
    pushFlyingArch(apseMain, [pOutX, 31.8, pOutZ], [pMidX, 37.6, pMidZ], 0.95, 1.45, 4);
    pushFlyingArch(apseMain, [pMidX, 29.8, pMidZ], [pInX, 35.0, pInZ], 0.95, 1.45, 4);
    pushFlyingArch(apseMain, [pMidX, 37.6, pMidZ], [pInX, 43.8, pInZ], 0.95, 1.45, 4);

    // High clerestory window on each of the 7 apse facets (y = 29.2..45.8 m)
    const cxW = dirX * (apseRadius + 0.1);
    const czW = Z_APSE_C + dirZ * (apseRadius + 0.1);
    const cRot = Math.atan2(dirX, dirZ);
    const cWin = buildPointedOpening(3.4, 29.2, 40.6, 45.8, 1.3, 3, true);
    apseMain.push(...transformGeos(cWin.frame, cxW, 0, czW, cRot));
    recessGeos.push(...transformGeos(cWin.recess, cxW, 0, czW, cRot));
    glassGeos.push(...transformGeos(cWin.glass, cxW, 0, czW, cRot));
    apseLight.push(
      gothicGable(2.4, 44.2, 50.8, 0.65, true)
        .rotateY(cRot)
        .translate(dirX * (apseRadius + 0.35), 0, Z_APSE_C + dirZ * (apseRadius + 0.35)),
    );
  }

  // === 4. NORTHEAST ANNEX: SACRISTY & SACRAMENT CHAPEL (Domsakristei, -X, -Z, tucked inside North Transept line) ===
  const sacWall: Geo[] = [];
  const sacTrim: Geo[] = [];
  const sacX0 = -39.2;
  const sacX1 = -21.5;
  const sacZ0 = -41.0;
  const sacZ1 = -16.5;
  const sacW = sacX1 - sacX0; // 17.7 m
  const sacD = sacZ1 - sacZ0; // 24.5 m
  const sacCx = (sacX0 + sacX1) / 2;
  const sacCz = (sacZ0 + sacZ1) / 2;
  const sacWallH = 14.8;
  const sacRidgeH = 22.8;

  // Main sacristy hall (notice warmer sandstone tone in northeast.jpg!)
  sacWall.push(box(sacW, sacWallH, sacD, sacCx, sacWallH / 2, sacCz));
  // Steep lead hip/gable roof over sacristy + small roof dormers
  roofGeos.push(
    pitchedRoofPrism(sacW * 0.51, sacWallH - 0.2, sacRidgeH, sacD + 0.6).translate(sacCx, 0, sacCz),
  );
  // Roof dormers on East & North slopes (visible in northeast.jpg)
  for (const dz of [-6.0, 0, 6.0]) {
    roofGeos.push(box(2.2, 2.4, 1.8, sacCx - sacW * 0.22, sacWallH + 2.8, sacCz + dz));
    roofGeos.push(box(2.2, 2.4, 1.8, sacCx + sacW * 0.22, sacWallH + 2.8, sacCz + dz));
  }
  // Small octagonal north turret / stair pavilion on Northeast annex edge (visible in northeast.jpg!)
  sacTrim.push(cylinder(2.2, 2.2, 12.2, sacX0 - 0.5, 0, sacCz + 2.5, 8));
  roofGeos.push(cylinder(2.45, 0.2, 4.4, sacX0 - 0.5, 12.0, sacCz + 2.5, 8));

  // Sacristy gothic pointed windows on East (-Z) and North (-X) faces
  for (let i = 0; i < 3; i++) {
    const wz = sacZ0 + 4.5 + i * 7.8;
    const sw = buildPointedOpening(3.8, 3.0, 9.6, 12.8, 1.1, 3, true);
    sacTrim.push(...transformGeos(sw.frame, sacX0 - 0.08, 0, wz, -Math.PI / 2));
    recessGeos.push(...transformGeos(sw.recess, sacX0 - 0.08, 0, wz, -Math.PI / 2));
    glassGeos.push(...transformGeos(sw.glass, sacX0 - 0.08, 0, wz, -Math.PI / 2));
  }
  for (let i = 0; i < 2; i++) {
    const wx = sacX0 + 5.2 + i * 8.6;
    const sw = buildPointedOpening(3.8, 3.0, 9.6, 12.8, 1.1, 3, true);
    sacTrim.push(...transformGeos(sw.frame, wx, 0, sacZ0 - 0.08, Math.PI));
    recessGeos.push(...transformGeos(sw.recess, wx, 0, sacZ0 - 0.08, Math.PI));
    glassGeos.push(...transformGeos(sw.glass, wx, 0, sacZ0 - 0.08, Math.PI));
  }
  // Corner buttresses & small parapet pinnacles on Sacristy
  for (const [bx, bz] of [
    [sacX0, sacZ0],
    [sacX0, sacZ1 - 1.5],
    [sacX0 + 9.5, sacZ0],
  ]) {
    sacTrim.push(box(1.9, sacWallH + 1.0, 1.9, bx, (sacWallH + 1.0) / 2, bz));
    pushPinnacle(sacTrim, null, bx, sacWallH + 0.8, bz, 1.1, 2.4, 3.2, false, 810);
  }

  // === 5. DOUBLE-SPAN, DOUBLE-TIER FLYING BUTTRESSES (Strebewerk — Nave & Choir & Transept) ===
  const buttressDark: Geo[] = [];
  const buttressMain: Geo[] = [];
  const buttressLight: Geo[] = [];

  // Nave pier Z lines (5 pier lines framing the 4 free nave bays) + Choir pier Z lines (3 pier lines)
  const navePierZs = Array.from({ length: 5 }, (_, i) => Z_TOWER_BACK - i * BAY);
  const choirPierZs = Array.from({ length: 3 }, (_, i) => Z_TRANS_E - (i + 1) * BAY);

  for (const sx of [-1, 1]) {
    for (const [pi, pz] of [...navePierZs, ...choirPierZs].entries()) {
      const isNorthChoir = sx < 0 && pz < Z_TRANS_E - 0.5;
      // Outer buttress pier (Außenpfeiler at |x| = 26.2 m, y = 0..34 m + grand multi-tier pinnacle to 48 m)
      const outerX = sx * X_OUTER_PIER;
      const midX = sx * X_INNER_PIER;
      const innerX = sx * (X_NAVE_HALF - 0.3);

      // Anchor outer pier into ground (or through sacristy roof on NE choir side)
      buttressDark.push(box(3.4, 34.0, 2.4, outerX, 17.0, pz));
      // Decorative stepped plinth & weathering offsets on outer pier
      buttressMain.push(box(3.9, 1.2, 2.8, outerX, 21.5, pz));
      buttressMain.push(box(3.6, 1.2, 2.6, outerX, 33.8, pz));
      // Grand tabernacle pinnacle cluster atop outer pier
      pushPinnacle(buttressMain, buttressLight, outerX, 33.8, pz, 2.1, 6.2, 9.2, true, 900 + pi + (sx > 0 ? 50 : 0));
      // Flanking miniature pinnacles on outer buttress shoulders
      pushPinnacle(buttressMain, buttressLight, outerX + sx * 1.1, 22.0, pz, 1.0, 4.0, 5.0, false, 960 + pi);

      // Intermediate pier (Zwischenpfeiler at |x| = 16.0 m, anchored down through aisle roof to y = 0)
      buttressDark.push(box(2.4, 41.2, 2.1, midX, 20.6, pz));
      pushPinnacle(buttressMain, buttressLight, midX, 41.0, pz, 1.65, 5.8, 8.8, true, 980 + pi + (sx > 0 ? 50 : 0));

      // FOUR FLYING ARCHES per pier (2 spans × 2 tiers), preserving open daylight gaps above the aisle roof!
      if (!isNorthChoir || pz < Z_TRANS_E - 2.0) {
        // Outer span (outer pier -> intermediate pier)
        pushFlyingArch(buttressMain, [outerX, 24.4, pz], [midX, 29.8, pz], 0.95, 1.5, 4);
        pushFlyingArch(buttressMain, [outerX, 31.8, pz], [midX, 37.8, pz], 0.95, 1.5, 4);
        // Inner span (intermediate pier -> clerestory wall)
        pushFlyingArch(buttressMain, [midX, 29.8, pz], [innerX, 35.0, pz], 0.95, 1.5, 4);
        pushFlyingArch(buttressMain, [midX, 37.8, pz], [innerX, 43.8, pz], 0.95, 1.5, 4);
      }
    }

    // Transept side flying buttresses (single-span double-tier along the 3-aisle transept arms!)
    for (const sz of [-1, 1]) {
      for (const tx of [sx * 24.5, sx * 32.5]) {
        const zOut = Z_CROSS + sz * 17.8;
        const zIn = Z_CROSS + sz * (transCentralW / 2 - 0.3);
        buttressDark.push(box(2.3, 35.5, 3.0, tx, 17.75, zOut));
        pushPinnacle(buttressMain, buttressLight, tx, 35.4, zOut, 1.75, 5.5, 8.5, true, 1040 + Math.round(tx));
        pushFlyingArch(buttressMain, [tx, 27.5, zOut], [tx, 34.8, zIn], 0.92, 1.45, 4);
        pushFlyingArch(buttressMain, [tx, 34.6, zOut], [tx, 43.4, zIn], 0.92, 1.45, 4);
      }
    }
  }

  // === 6. MAIN STEEP 60° LEAD ROOFS & RIDGE CRESTING (Bleidach, eave 47.0 m -> ridge 61.10 m) ===
  // Nave + Choir main roof
  roofGeos.push(
    pitchedRoofPrism(X_NAVE_HALF + 0.45, ROOF_EAVE_Y - 0.3, ROOF_RIDGE_Y, centralLen + 0.5).translate(0, 0, centralMidZ),
  );
  // Transept cross roof
  roofGeos.push(
    pitchedRoofPrism(transCentralW / 2 + 0.45, ROOF_EAVE_Y - 0.3, ROOF_RIDGE_Y, transArmLen + 0.5)
      .rotateY(Math.PI / 2)
      .translate(0, 0, Z_CROSS),
  );
  // Standing seam lead ribs & Gothic ridge cresting along Nave/Choir & Transept ridges
  roofTrimGeos.push(box(0.45, 0.95, centralLen, 0, ROOF_RIDGE_Y + 0.32, centralMidZ));
  roofTrimGeos.push(box(transArmLen, 0.95, 0.45, 0, ROOF_RIDGE_Y + 0.32, Z_CROSS));
  // Subtle lead standing-seam battens across the roof slopes (matching lead material, not heavy dark cage bars)
  for (let z = Z_APSE_C + 4; z <= Z_TOWER_BACK - 4; z += 6.0) {
    for (const sx of [-1, 1]) {
      roofGeos.push(
        bar([sx * (X_NAVE_HALF + 0.32), ROOF_EAVE_Y, z], [0, ROOF_RIDGE_Y, z], 0.13, 0.15),
      );
    }
  }
  for (let x = -X_TRANS_FACE + 4.5; x <= X_TRANS_FACE - 4.5; x += 6.2) {
    if (Math.abs(x) < 7.8) continue;
    for (const sz of [-1, 1]) {
      roofGeos.push(
        bar([x, ROOF_EAVE_Y, Z_CROSS + sz * (transCentralW / 2 + 0.32)], [x, ROOF_RIDGE_Y, Z_CROSS], 0.13, 0.15),
      );
    }
  }

  // === 7. WEST CENTRAL BAY: MAIN PORTAL, 6-LANCET WEST WINDOW & GRAND WEST GABLE ===
  const westMain: Geo[] = [];
  const westLight: Geo[] = [];
  const westZ = Z_WEST_FACE;

  // Connecting central nave front wall between the two towers (outer face at exact westZ)
  westMain.push(box(14.8, 46.2, 5.2, 0, 23.1, westZ - 2.6));

  // Grand Central West Portal (St. Peter / Virgin Portal: width ~9.3 m, height with gable > 28 m)
  const mainPortal = buildPointedOpening(8.4, 0.8, 12.2, 19.6, 3.4, 2, true);
  westMain.push(...transformGeos(mainPortal.frame, 0, 0, westZ, 0));
  recessGeos.push(...transformGeos(mainPortal.recess, 0, 0, westZ, 0));
  // Soaring crocketed portal Wimperg gable rising to 29.2 m
  westLight.push(gothicGable(5.6, 16.5, 29.2, 1.0, true).translate(0, 0, westZ + 2.15));
  // Central trumeau pier & carved tympanum lintel forward of dark portal recess
  westMain.push(box(0.85, 11.2, 0.85, 0, 6.4, westZ + 0.65));
  westMain.push(box(8.0, 0.85, 0.85, 0, 12.0, westZ + 0.65));

  // Grand 6-Lancet West Window (y = 23.5..45.2 m, width ~8.8 m, height ~21.7 m, 6-light tracery, NO standalone rose!)
  const westWin = buildPointedOpening(8.8, 23.5, 37.8, 45.2, 2.2, 6, true);
  westMain.push(...transformGeos(westWin.frame, 0, 0, westZ, 0));
  recessGeos.push(...transformGeos(westWin.recess, 0, 0, westZ, 0));
  glassGeos.push(...transformGeos(westWin.glass, 0, 0, westZ, 0));

  // Grand West Nave Gable (y = 45.0..63.2 m) bridging between the two towers with openwork tracery & finial
  westMain.push(gothicGable(7.8, 45.0, 62.8, 1.35, true).translate(0, 0, westZ + 0.25));
  for (const gx of [-3.6, -1.8, 0, 1.8, 3.6]) {
    const topY = 62.0 - Math.abs(gx) * 2.15;
    if (topY > 46.8) {
      westMain.push(box(0.32, topY - 46.0, 0.48, gx, (topY + 46.0) / 2, westZ + 0.25));
    }
  }
  // Crockets along the West Gable rakes
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const gx = 7.8 * (1 - t);
    const gy = 45.0 + (62.8 - 45.0) * t;
    westLight.push(box(0.65, 0.75, 0.85, gx + 0.25, gy + 0.25, westZ + 0.25));
    westLight.push(box(0.65, 0.75, 0.85, -gx - 0.25, gy + 0.25, westZ + 0.25));
  }
  pushPinnacle(westLight, null, 0, 62.2, westZ + 0.25, 0.95, 1.8, 3.8, false, 1100);
  // Roof section bridging from West Gable back to Nave roof between towers
  roofGeos.push(pitchedRoofPrism(X_NAVE_HALF + 0.2, ROOF_EAVE_Y - 0.3, ROOF_RIDGE_Y, westZ - Z_TOWER_BACK).translate(0, 0, (westZ + Z_TOWER_BACK) / 2));

  // === 8. SOUTH (+X) & NORTH (-X) TRANSEPT FACADES (39.95 m wide, gable apex 69.95 m, 3 portals, big window, flanking turrets) ===
  const transeptMain: Geo[] = [];
  const transeptLight: Geo[] = [];
  for (const sx of [1, -1]) {
    const isSouth = sx > 0;
    const faceX = sx * X_TRANS_FACE;
    const outerButtX = sx * (TRANSEPT_SPAN / 2 - 1.15); // Outer face reaches exact ±43.125 m!
    const rot = isSouth ? Math.PI / 2 : -Math.PI / 2;
    const detailMult = isSouth ? 1.0 : 0.85; // Spec: North facade sculpture slightly simpler

    // Backing transept facade wall (outer face sits cleanly at exact faceX!)
    transeptMain.push(box(4.2, 47.2, 33.4, faceX - sx * 2.1, 23.6, Z_CROSS));

    // Four vertical facade buttress piers framing the 3 portals (outer pair reaches exact width 39.95 m!)
    const zPiers = [
      Z_CROSS - (TRANSEPT_FACADE_W / 2 - 1.4),
      Z_CROSS - 7.8,
      Z_CROSS + 7.8,
      Z_CROSS + (TRANSEPT_FACADE_W / 2 - 1.4),
    ];
    for (const [pi, zp] of zPiers.entries()) {
      const isInner = pi === 1 || pi === 2;
      const pierH = isInner ? 50.5 : 37.0;
      transeptMain.push(box(4.2, pierH, 2.8, outerButtX - sx * 0.9, pierH / 2, zp));
      if (isInner) {
        // Soaring octagonal flanking turrets beside the main transept gable (visible in transept.png & south.jpg!)
        pushPinnacle(
          transeptMain,
          transeptLight,
          outerButtX - sx * 0.8,
          50.2,
          zp,
          2.6,
          10.5,
          12.5 * detailMult,
          isSouth,
          1200 + pi + (isSouth ? 20 : 0),
        );
      } else {
        // Outer corner pinnacle turrets + double-tier side flying arches gripping the transept gable
        pushPinnacle(
          transeptMain,
          transeptLight,
          outerButtX - sx * 0.8,
          36.8,
          zp,
          2.3,
          6.8,
          10.4,
          isSouth,
          1230 + pi,
        );
        const targetZ = pi === 0 ? zPiers[1] : zPiers[2];
        pushFlyingArch(transeptMain, [outerButtX - sx * 0.8, 28.5, zp], [outerButtX - sx * 0.8, 35.8, targetZ], 0.95, 1.4, 4);
        pushFlyingArch(transeptMain, [outerButtX - sx * 0.8, 35.5, zp], [outerButtX - sx * 0.8, 44.2, targetZ], 0.95, 1.4, 4);
      }
    }

    // THREE POINTED TRANSEPT PORTALS (central large + two flanking side portals, seated cleanly at faceX!)
    const centerPortal = buildPointedOpening(7.6, 0.8, 11.4, 18.2, 3.0, 2, true);
    transeptMain.push(...transformGeos(centerPortal.frame, faceX, 0, Z_CROSS, rot));
    recessGeos.push(...transformGeos(centerPortal.recess, faceX, 0, Z_CROSS, rot));
    transeptLight.push(
      gothicGable(5.4, 15.8, 28.4, 0.95, true)
        .rotateY(rot)
        .translate(faceX + sx * 1.95, 0, Z_CROSS),
    );
    for (const sz of [-1, 1]) {
      const sidePortal = buildPointedOpening(4.8, 0.8, 9.8, 14.8, 2.5, 2, true);
      transeptMain.push(...transformGeos(sidePortal.frame, faceX, 0, Z_CROSS + sz * 13.0, rot));
      recessGeos.push(...transformGeos(sidePortal.recess, faceX, 0, Z_CROSS + sz * 13.0, rot));
      transeptLight.push(
        gothicGable(3.8, 12.6, 22.8, 0.85, true)
          .rotateY(rot)
          .translate(faceX + sx * 1.65, 0, Z_CROSS + sz * 13.0),
      );
    }

    // GRAND POINTED TRANSEPT WINDOW (y = 24.0..46.8 m, 6-lancet + tracery medallion inside pointed head — NO standalone rose!)
    const tWin = buildPointedOpening(9.6, 24.0, 39.2, 46.8, 2.2, 6, true);
    transeptMain.push(...transformGeos(tWin.frame, faceX, 0, Z_CROSS, rot));
    recessGeos.push(...transformGeos(tWin.recess, faceX, 0, Z_CROSS, rot));
    glassGeos.push(...transformGeos(tWin.glass, faceX, 0, Z_CROSS, rot));

    // SOARING OPENWORK TRANSEPT GABLE rising to exact 69.95 m (official survey height!)
    const gableApex = TRANSEPT_GABLE_H - 3.95; // 66.0 m stone gable peak + 3.95 m finial -> exact 69.95 m!
    transeptMain.push(
      gothicGable(8.6, 46.2, gableApex, 1.35, true)
        .rotateY(rot)
        .translate(faceX + sx * 0.25, 0, Z_CROSS),
    );
    // Vertical Gothic openwork tracery mullions inside the transept gable
    for (const gz of [-4.2, -2.1, 0, 2.1, 4.2]) {
      const topY = gableApex - 1.2 - Math.abs(gz) * 2.1;
      if (topY > 48.0) {
        transeptMain.push(box(0.55, topY - 47.4, 0.34, faceX + sx * 0.25, (topY + 47.4) / 2, Z_CROSS + gz));
      }
    }
    // Secondary decorative inner gablet over window arch
    transeptLight.push(
      gothicGable(6.2, 43.2, 56.5, 0.90, true)
        .rotateY(rot)
        .translate(faceX + sx * 1.15, 0, Z_CROSS),
    );
    // Crockets along main transept gable rakes
    if (isSouth) {
      for (let i = 1; i <= 7; i++) {
        const t = i / 8;
        const gz = 8.6 * (1 - t);
        const gy = 46.2 + (gableApex - 46.2) * t;
        transeptLight.push(box(0.85, 0.8, 0.7, faceX + sx * 0.35, gy + 0.3, Z_CROSS + gz));
        transeptLight.push(box(0.85, 0.8, 0.7, faceX + sx * 0.35, gy + 0.3, Z_CROSS - gz));
      }
    }
    // Summit Kreuzblume finial on transept gable reaching exact 69.95 m!
    const fBase = gableApex - 0.3;
    const fH = TRANSEPT_GABLE_H - fBase; // 4.25 m
    transeptLight.push(cylinder(0.45, 0.2, fH, faceX + sx * 0.3, fBase, Z_CROSS, 6));
    transeptLight.push(box(0.5, 0.45, 2.2, faceX + sx * 0.3, fBase + fH * 0.62, Z_CROSS));
    transeptLight.push(box(2.2, 0.45, 0.5, faceX + sx * 0.3, fBase + fH * 0.62, Z_CROSS));
  }

  // === 9. TWIN WEST TOWERS (North -X = 157.18 m, South +X = 157.22 m) ===
  const towerBuckets = {
    shaftMain: [] as Geo[],
    shaftDark: [] as Geo[],
    shaftLight: [] as Geo[],
    recess: recessGeos,
    glass: glassGeos,
    octagonStone: [] as Geo[],
    cornerTurrets: [] as Geo[],
    cornerTurretsLight: [] as Geo[],
    spireRibs: [] as Geo[],
    spireTracery: [] as Geo[],
    spireCrockets: [] as Geo[],
    finials: [] as Geo[],
  };
  buildWestTower(-X_TOWER_C, Z_TOWER_C, NORTH_TOWER_H, true, towerBuckets);
  buildWestTower(X_TOWER_C, Z_TOWER_C, SOUTH_TOWER_H, false, towerBuckets);

  // === 10. IRON-AND-LEAD CROSSING TOWER (Vierungsturm, summit 109.12 m with gilded Star) ===
  const crossingIronGeos: Geo[] = [];
  const crossingLeadGeos: Geo[] = [];
  const crossingGoldGeos: Geo[] = [...eastCrossGeos];
  buildCrossingTower(Z_CROSS, crossingIronGeos, crossingLeadGeos, crossingGoldGeos);

  // === EMIT WELL-BATCHED NAMED MESHES ACROSS EXPLODE LAYERS ===
  // Structure layer
  emit('c02-nave-transept-lower-walls', lowerWallDark, trachytDark, 'structure', [0, 0.18, 0], 'dark');
  emit('c02-nave-aisle-window-frames', lowerWallMain, sandstoneMain, 'structure', [0, 0.25, 0], 'stone');
  emit('c03-clerestory-walls-and-tracery', clerestoryMain, sandstoneMain, 'structure', [0, 0.58, 0], 'stone');
  emit('c03-clerestory-parapet-and-gables', clerestoryLight, sandstoneLight, 'structure', [0, 0.68, 0], 'stone');
  emit('c04-east-apse-and-seven-chapels-base', apseDark, trachytDark, 'structure', [0, 0.22, -0.42], 'dark');
  emit('c04-east-apse-buttresses-and-tracery', apseMain, sandstoneMain, 'structure', [0, 0.42, -0.48], 'stone');
  emit('c04-east-apse-restored-pinnacles', apseLight, sandstoneLight, 'structure', [0, 0.55, -0.52], 'stone');
  emit('c05-northeast-sacristy-walls', sacWall, sandstoneLight, 'structure', [-0.45, 0.20, -0.35], 'stone');
  emit('c05-northeast-sacristy-trim-and-turret', sacTrim, sandstoneMain, 'structure', [-0.48, 0.28, -0.38], 'stone');
  emit('c06-flying-buttress-piers', buttressDark, trachytDark, 'structure', [0, 0.30, 0], 'dark');
  emit('c06-flying-buttress-arches-and-pinnacles', buttressMain, sandstoneMain, 'structure', [0, 0.52, 0], 'stone');
  emit('c06-flying-buttress-restored-fialen', buttressLight, sandstoneLight, 'structure', [0, 0.65, 0], 'stone');

  // Facade layer
  emit('c07-west-portal-and-six-lancet-window', westMain, sandstoneMain, 'facade', [0, 0.55, 0.42], 'stone');
  emit('c07-west-gables-and-restored-stone', westLight, sandstoneLight, 'facade', [0, 0.68, 0.46], 'stone');
  emit('c08-transept-facades-and-portals', transeptMain, sandstoneMain, 'facade', [0, 0.58, 0], 'stone');
  emit('c08-transept-gables-and-finials', transeptLight, sandstoneLight, 'facade', [0, 0.72, 0], 'stone');
  emit('c09-west-tower-shafts-dark-trachyte', towerBuckets.shaftDark, trachytDark, 'facade', [0, 0.45, 0.36], 'dark');
  emit('c09-west-tower-shafts-sandstone', towerBuckets.shaftMain, sandstoneMain, 'facade', [0, 0.52, 0.40], 'stone');
  emit('c09-west-tower-restored-courses', towerBuckets.shaftLight, sandstoneLight, 'facade', [0, 0.58, 0.42], 'stone');
  emit('c10-stained-glass-windows', glassGeos, stainedGlass, 'facade', [0, 0.48, 0], 'glazing');
  emit('c10-portal-and-window-recesses', recessGeos, recessShadow, 'facade', [0, 0.44, 0], 'recess');

  // Crown layer
  emit('c11-steep-lead-roofs', roofGeos, leadRoof, 'crown', [0, 1.35, 0], 'accent');
  emit('c11-lead-roof-standing-seams-and-crests', roofTrimGeos, crossingIron, 'crown', [0, 1.45, 0], 'dark');
  emit('c12-crossing-tower-iron-frame', crossingIronGeos, crossingIron, 'crown', [0, 1.95, 0], 'dark');
  emit('c12-crossing-tower-lead-spire', crossingLeadGeos, leadRoof, 'crown', [0, 2.02, 0], 'accent');
  emit('c12-crossing-tower-gilded-star-and-apse-cross', crossingGoldGeos, gildedGold, 'crown', [0, 2.15, 0], 'accent');
  emit('c13-west-tower-octagonal-lanterns', towerBuckets.octagonStone, sandstoneMain, 'crown', [0, 1.35, 0.42], 'stone');
  emit('c13-west-tower-detached-corner-pinnacles', towerBuckets.cornerTurrets, trachytDark, 'crown', [0, 1.48, 0.45], 'dark');
  emit('c13-west-tower-restored-corner-pinnacles', towerBuckets.cornerTurretsLight, sandstoneLight, 'crown', [0, 1.54, 0.48], 'stone');
  emit('c14-openwork-spire-ribs-and-rings', towerBuckets.spireRibs, trachytDark, 'crown', [0, 2.15, 0.48], 'dark');
  emit('c14-openwork-spire-tracery-lattice', towerBuckets.spireTracery, sandstoneMain, 'crown', [0, 2.22, 0.50], 'stone');
  emit('c14-openwork-spire-crockets', towerBuckets.spireCrockets, sandstoneLight, 'crown', [0, 2.28, 0.52], 'stone');
  emit('c14-twin-spire-kreuzblumen-finials', towerBuckets.finials, sandstoneLight, 'crown', [0, 2.45, 0.54], 'accent');
}
