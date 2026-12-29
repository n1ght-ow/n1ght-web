import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, stone, type Point } from '../engine/architecturalGeometry';

/**
 * 34. CCTV HEADQUARTERS · BEIJING (中央电视台总部大楼)
 * OMA (Rem Koolhaas & Ole Scheeren) + Arup (2012). Official OMA & Arup structural geometry:
 * - Continuous 3D structural loop: two leaning towers rising from a shared 9-story L-shaped podium
 *   (~160 m × 160 m plinth), joined at the top by a dramatic 75 m × 67 m cantilevered L-overhang
 * - Tower 1 (East/Taller): 234.0 m high, 52 floors, leans 6° inward along both X and Z axes
 * - Tower 2 (West/Shorter): 194.0 m high, 44 floors, leans 6° inward along opposite X and Z axes
 * - Variable-density exterior steel diagrid exoskeleton + secondary floor mullions + bolted node gussets
 * - Exposed deep diagonal steel truss soffit under the 75 m cantilever WITH the iconic triple
 *   circular glass-floor viewing oculus portals (悬空圆窗), rooftop mechanical louvered penthouses,
 *   perimeter parapet rails, and terraced CBD entrance plaza.
 * Scale: 234 m -> 5.85 world units (UNIT = 0.025 -> 40 m = 1.0 u).
 */
const UNIT = 0.025;
const TOTAL_H = 234.0 * UNIT; // 5.85
const T2_H = 194.0 * UNIT;    // 4.85
const OVERHANG_TOP_Y = 210.0 * UNIT; // 5.25 (unconfirmed :36 placeholder, not tied to T2_H)
const OVERHANG_BOT_Y = 162.0 * UNIT; // 4.05
const PODIUM_H = 42.0 * UNIT; // 1.05
// Arup Journal 2/2008, p.47: three 3 m diameter circles punched in the Overhang deck
// for glazed viewing platforms. Model radius = 1.5 m / 40 = 0.0375 units.
const OCULUS_RADIUS = 1.5 * UNIT;
// Arup Journal 2/2005 p.8: the column-brace joint is a pair of "butterfly" plates
// threaded through the column flanges, welded to the braces and edge beam.  The
// model simplifies them into one thin rhombic gusset aligned with the two diagonal
// bars (diagonal ~1.4 m; plate ~0.2 m thick instead of the old 0.9 m cube).
const NODE_PLATE_DIAGONAL = 0.034;
const NODE_PLATE_THICKNESS = 0.005;
// Radii of the 3 m deck opening's steel curb.  It drops 1.5 m below the 162 m
// soffit so the punched viewing platform reads with depth from inside the loop.
const OCULUS_COLLAR_INNER = OCULUS_RADIUS + 0.0085;
const OCULUS_COLLAR_OUTER = OCULUS_RADIUS + 0.018;
const OCULUS_COLLAR_DEPTH = 0.038;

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
  denseZones: (u: number, v: number, side: number) => boolean,
  capBottom = false,
  capTop = true,
  exposedSpans: Partial<Record<number, readonly [number, number] | false>> = {},
  fineGrid?: { batch: Batch; storeys: number; baysPerColumn: number },
): { nodes: number; cells: number; denseCells: number } {
  const bArr = [bot.c0, bot.c1, bot.c2, bot.c3];
  const tArr = [top.c0, top.c1, top.c2, top.c3];
  const stats = { nodes: 0, cells: 0, denseCells: 0 };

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
    const spanValue = exposedSpans[side];
    const span: readonly [number, number] = spanValue === false ? [0, 1] : (spanValue ?? [0, 1]);
    // Heavy corner edge box-columns + top/bottom belt chords
    diagridBatch.push(bar(ptOnFace(side, 0, 0), ptOnFace(side, 0, 1), 0.042, 0.042));
    diagridBatch.push(bar(ptOnFace(side, 0, 1), ptOnFace(side, 1, 1), 0.036, 0.036));
    diagridBatch.push(bar(ptOnFace(side, 0, 0), ptOnFace(side, 1, 0), 0.036, 0.036));

    // Fine vertical secondary curtain-wall mullions dividing each structural column bay into glazed panes
    const subCols = cols * 2;
    for (let sc = 1; sc < subCols; sc++) {
      const u = sc / subCols;
      mullionBatch.push(bar(ptOnFace(side, u, 0, 0.0075), ptOnFace(side, u, 1, 0.0075), 0.008, 0.008));
    }

    for (let r = 0; r < rows; r++) {
      const v0 = r / rows;
      const v1 = (r + 1) / rows;
      const vm = (v0 + v1) * 0.5;
      // Primary floor transfer chord + intermediate horizontal floor-slab spandrel bar
      diagridBatch.push(bar(ptOnFace(side, 0, v1), ptOnFace(side, 1, v1), 0.022, 0.022));
      mullionBatch.push(bar(ptOnFace(side, 0, vm, 0.0075), ptOnFace(side, 1, vm, 0.0075), 0.009, 0.009));

      for (let c = 0; c < cols; c++) {
        const u0 = c / cols;
        const u1 = (c + 1) / cols;
        const um = (u0 + u1) * 0.5;
        const dense = denseZones(um, vm, side);
        const wDia = dense ? 0.020 : 0.013;
        stats.cells++;

        // Primary X-diagrid cell + thin rhombic butterfly-plate gusset at intersection.
        diagridBatch.push(bar(ptOnFace(side, u0, v0), ptOnFace(side, u1, v1), wDia, wDia));
        diagridBatch.push(bar(ptOnFace(side, u1, v0), ptOnFace(side, u0, v1), wDia, wDia));
        const nodeA = new THREE.Vector3(...ptOnFace(side, u0, v0, 0.006));
        const nodeB = new THREE.Vector3(...ptOnFace(side, u1, v1, 0.006));
        const nodeC = new THREE.Vector3(...ptOnFace(side, u1, v0, 0.006));
        const nodeD = new THREE.Vector3(...ptOnFace(side, u0, v1, 0.006));
        const nodeCentre = new THREE.Vector3(...ptOnFace(side, um, vm, 0.0115));
        const diagA = nodeB.sub(nodeA);
        const diagB = nodeC.sub(nodeD);
        const nodeBasis = new THREE.Matrix4().makeBasis(
          diagA.clone().normalize().multiplyScalar(NODE_PLATE_DIAGONAL),
          diagB.clone().normalize().multiplyScalar(NODE_PLATE_DIAGONAL),
          new THREE.Vector3().crossVectors(diagB, diagA).normalize().multiplyScalar(NODE_PLATE_THICKNESS),
        );
        nodeBasis.setPosition(nodeCentre);
        diagridBatch.push(new THREE.BoxGeometry(1, 1, 1).applyMatrix4(nodeBasis));
        stats.nodes++;

        // Authentic Arup stress-adaptive sub-triangulation in high-stress cantilever knees & corners
        if (dense) {
          stats.denseCells++;
          diagridBatch.push(bar(ptOnFace(side, um, v0), ptOnFace(side, u1, vm), 0.010, 0.010));
          diagridBatch.push(bar(ptOnFace(side, u1, vm), ptOnFace(side, um, v1), 0.010, 0.010));
          diagridBatch.push(bar(ptOnFace(side, um, v1), ptOnFace(side, u0, vm), 0.010, 0.010));
          diagridBatch.push(bar(ptOnFace(side, u0, vm), ptOnFace(side, um, v0), 0.010, 0.010));
        }
      }
    }

    // Fine window wall: vertical mullions at consistent window-bay spacing plus a
    // horizontal transom at every finished floor. The reference close-ups show the
    // glass subdivided into a tight rectilinear grid behind the large dark diagrid.
    if (fineGrid) {
      const { batch, storeys, baysPerColumn } = fineGrid;
      const bays = cols * baysPerColumn;
      for (let b = 1; b < bays; b++) {
        const absU = b / bays;
        if (absU <= span[0] || absU >= span[1]) continue;
        const relU = (absU - span[0]) / (span[1] - span[0]);
        batch.push(bar(ptOnFace(side, relU, 0, 0.0075), ptOnFace(side, relU, 1, 0.0075), 0.005, 0.005));
      }
      for (let s = 1; s < storeys; s++) {
        const v = s / storeys;
        batch.push(bar(ptOnFace(side, 0, v, 0.0075), ptOnFace(side, 1, v, 0.0075), 0.0055, 0.0055));
      }
    }
  }
  return stats;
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

/** Split a straight soffit line so it stops clear of the three circular viewing openings. */
function segmentsClearOfOculi(
  a: number,
  b: number,
  line: number,
  alongX: boolean,
  centers: readonly [number, number][],
  clearance: number,
): Array<[number, number]> {
  const blocked: Array<[number, number]> = [];
  for (const [cx, cz] of centers) {
    const d = alongX ? Math.abs(cz - line) : Math.abs(cx - line);
    if (d >= clearance) continue;
    const c = alongX ? cx : cz;
    const half = Math.sqrt(clearance * clearance - d * d);
    blocked.push([c - half, c + half]);
  }
  blocked.sort((p, q) => p[0] - q[0]);
  const out: Array<[number, number]> = [];
  let start = a;
  for (const [lo, hi] of blocked) {
    if (lo > start) out.push([start, Math.min(lo, b)]);
    start = Math.max(start, hi);
    if (start >= b) break;
  }
  if (start < b) out.push([start, b]);
  return out.filter(([lo, hi]) => hi - lo > 0.02);
}

function distanceToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/**
 * Closed annular steel curb hanging below the 162 m deck.  Arup Journal 2/2008
 * p.47 describes the three circular glazed viewing platforms punched through the
 * bottom level; the photo close-ups show the dark, deep circular reveals around
 * them.  This builds outer + inner walls plus top/bottom annuli so it is readable
 * from below, obliquely and from inside the loop without double-sided materials.
 */
function oculusCollar(
  cx: number,
  cz: number,
  innerR: number,
  outerR: number,
  y0: number,
  y1: number,
  segments = 24,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const o0b = [cx + outerR * c0, y0, cz + outerR * s0];
    const o1b = [cx + outerR * c1, y0, cz + outerR * s1];
    const o0t = [cx + outerR * c0, y1, cz + outerR * s0];
    const o1t = [cx + outerR * c1, y1, cz + outerR * s1];
    const i0b = [cx + innerR * c0, y0, cz + innerR * s0];
    const i1b = [cx + innerR * c1, y0, cz + innerR * s1];
    const i0t = [cx + innerR * c0, y1, cz + innerR * s0];
    const i1t = [cx + innerR * c1, y1, cz + innerR * s1];
    quad(o0b, o0t, o1t, o1b); // outer wall, facing radially out
    quad(i0b, i1b, i1t, i0t); // inner wall, facing the glazed platform
    quad(i0t, i1t, o1t, o0t); // upper annulus against the deck
    quad(i0b, o0b, o1b, i1b); // lower annulus facing down
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildCctvHeadquarters(ctx: ArchitectureBuilderContext) {
  const curtainGlass = stone(ctx, 0x4b5c6e, 0.16, 0.34, 'architecturalGlass');
  // Photo close-ups (reverse-soffit-oculi.png) show the deck oculi as deep, dark
  // reflective circles read as punched openings, not luminous pale-blue discs.
  const oculusGlass = stone(ctx, 0x2f4657, 0.12, 0.42, 'architecturalGlass');
  const diagridSteel = stone(ctx, 0x262d35, 0.34, 0.74, 'brushedMetal');
  const mullionSilver = stone(ctx, 0x606b76, 0.32, 0.66, 'brushedMetal');
  const overhangUnder = stone(ctx, 0x3b444e, 0.42, 0.58, 'brushedMetal');
  const soffitGlazing = stone(ctx, 0x56646e, 0.24, 0.42, 'architecturalGlass');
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
  const podiumFine: Batch = [];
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
  buildSlantedVolume(podA_bot, podA_top, podiumGlass, podiumDiagrid, podiumMullions, 2, 5, () => false, false, true, {}, { batch: podiumFine, storeys: 9, baysPerColumn: 4 });

  const podB_bot = rectQuad(-0.26, 1.18, 3.20, 1.24, 0.10);
  const podB_top = rectQuad(-0.26, 1.18, 3.16, 1.20, PODIUM_H);
  buildSlantedVolume(podB_bot, podB_top, podiumGlass, podiumDiagrid, podiumMullions, 2, 5, () => false, false, true, {}, { batch: podiumFine, storeys: 9, baysPerColumn: 4 });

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
  const podiumFineMesh = add('c02-podium-glazing-grid', podiumFine, mullionSilver, 'foundation', [0, -0.20, 0]);
  if (podiumFineMesh) Object.assign(podiumFineMesh.userData, { storeys: 9, baysPerColumn: 4 });
  add('c02-podium-roof-coping', roofCapGeos, podiumRoof, 'foundation', [0, -0.14, 0]);

  // ── 2. Tower 1 (234 m, East-North Leg) & Tower 2 (194 m, West-South Leg) Leaning 6° Inward ──
  const t1Glass: Batch = [];
  const t1Diagrid: Batch = [];
  const t1Mullions: Batch = [];
  const t1Fine: Batch = [];
  const t2Glass: Batch = [];
  const t2Diagrid: Batch = [];
  const t2Mullions: Batch = [];
  const t2Fine: Batch = [];

  const t1Bot = rectQuad(1.22, -1.14, 1.45, 1.075, 0.10); // 43 x 58 m (:19; long side along X)
  const t1Top = rectQuad(0.62, -0.56, 1.18, 1.16, TOTAL_H);
  const t1Stats = buildSlantedVolume(
    t1Bot,
    t1Top,
    t1Glass,
    t1Diagrid,
    t1Mullions,
    26,
    3,
    (u, v, side) => {
      if (v > 0.62 || v < 0.22) return true;
      // Photographs (cctv-front.jpg, front-facade-zoom.png) show the diamond field
      // tightening around the concave inner corner below the overhang bend, where
      // the loop transfers into the cantilever (Arup 2005 p.6: braces added locally).
      const innerCorner = (side === 0 && u < 1 / 3) || (side === 3 && u > 2 / 3);
      return innerCorner && v > 0.42;
    },
    false,
    true,
    {},
    { batch: t1Fine, storeys: 52, baysPerColumn: 6 },
  );

  const t2Bot = rectQuad(-1.22, 1.14, 1.25, 1.075, 0.10); // 43 x 50 m (:27; long side along X)
  // T2_H 194 m (4.75u above the 0.10 deck): keeping A01/A07's 6° in both axes means the
  // centre offset is 4.75*tan(6°)=0.499245u in X and Z (was -0.66,0.62 for the 5.15u shaft).
  const t2Top = rectQuad(-0.720755, 0.640755, 1.10, 1.12, T2_H);
  const t2Stats = buildSlantedVolume(
    t2Bot,
    t2Top,
    t2Glass,
    t2Diagrid,
    t2Mullions,
    22,
    3,
    (u, v, side) => {
      if (v > 0.65 || v < 0.22) return true;
      const innerCorner = (side === 1 && u > 2 / 3) || (side === 2 && u < 1 / 3);
      return innerCorner && v > 0.42;
    },
    false,
    true,
    {},
    { batch: t2Fine, storeys: 44, baysPerColumn: 6 },
  );

  add('c03-tower1-leaning-234m', t1Glass, curtainGlass, 'structure', [0.42, 0.18, -0.35], 'glazing');
  const t1DiagridMesh = add('c03-tower1-diagrid', t1Diagrid, diagridSteel, 'facade', [0.46, 0.20, -0.38], 'dark');
  if (t1DiagridMesh) Object.assign(t1DiagridMesh.userData, {
    diagridRows: 26, diagridColumns: 3, diagridNodes: t1Stats.nodes, diagridCells: t1Stats.cells, denseCells: t1Stats.denseCells,
    nodePlateDiagonalM: Number((NODE_PLATE_DIAGONAL * 40).toFixed(1)),
    nodePlateThicknessM: Number((NODE_PLATE_THICKNESS * 40).toFixed(1)),
  });
  add('c03-tower1-curtain-mullions', t1Mullions, mullionSilver, 'facade', [0.44, 0.19, -0.36]);
  const t1FineMesh = add('c03-tower1-glazing-grid', t1Fine, mullionSilver, 'facade', [0.44, 0.19, -0.36]);
  if (t1FineMesh) Object.assign(t1FineMesh.userData, { storeys: 52, baysPerColumn: 6 });

  add('c04-tower2-leaning-210m', t2Glass, curtainGlass, 'structure', [-0.42, 0.14, 0.35], 'glazing');
  const t2DiagridMesh = add('c04-tower2-diagrid', t2Diagrid, diagridSteel, 'facade', [-0.46, 0.16, 0.38], 'dark');
  if (t2DiagridMesh) Object.assign(t2DiagridMesh.userData, {
    diagridRows: 22, diagridColumns: 3, diagridNodes: t2Stats.nodes, diagridCells: t2Stats.cells, denseCells: t2Stats.denseCells,
    nodePlateDiagonalM: Number((NODE_PLATE_DIAGONAL * 40).toFixed(1)),
    nodePlateThicknessM: Number((NODE_PLATE_THICKNESS * 40).toFixed(1)),
  });
  add('c04-tower2-curtain-mullions', t2Mullions, mullionSilver, 'facade', [-0.44, 0.15, 0.36]);
  const t2FineMesh = add('c04-tower2-glazing-grid', t2Fine, mullionSilver, 'facade', [-0.44, 0.15, 0.36]);
  if (t2FineMesh) Object.assign(t2FineMesh.userData, { storeys: 44, baysPerColumn: 6 });

  // ── 3. Iconic 75 m × 67 m Top Cantilevered L-Overhang Loop + Triple Glass-Floor Oculus + Rooftop Penthouses ──
  const overGlass: Batch = [];
  const overDiagrid: Batch = [];
  const overMullions: Batch = [];
  const overFine: Batch = [];
  const overBelly: Batch = [];
  const soffitPanels: Batch = [];
  const soffitPanelGrid: Batch = [];
  const oculusRims: Batch = [];

  const arm1Bot: QuadCorners = {
    c0: new THREE.Vector3(-1.22, OVERHANG_BOT_Y, 0.02),
    c1: new THREE.Vector3(0.76, OVERHANG_BOT_Y, 0.02),
    c2: new THREE.Vector3(0.76, OVERHANG_BOT_Y, -1.14),
    c3: new THREE.Vector3(-1.22, OVERHANG_BOT_Y, -1.14),
  };
  const arm1Top: QuadCorners = {
    c0: new THREE.Vector3(-1.22, OVERHANG_TOP_Y, 0.02),
    c1: new THREE.Vector3(0.76, OVERHANG_TOP_Y, 0.02),
    c2: new THREE.Vector3(0.76, OVERHANG_TOP_Y, -1.14),
    c3: new THREE.Vector3(-1.22, OVERHANG_TOP_Y, -1.14),
  };
  buildSlantedVolume(
    arm1Bot, arm1Top, overGlass, overDiagrid, overMullions, 4, 5,
    (u) => u > 0.25 && u < 0.85, true, true, { 0: [1.12 / 1.98, 1] },
    { batch: overFine, storeys: 13, baysPerColumn: 6 },
  );

  const arm2Bot = rectQuad(-0.66, 0.49, 1.12, 0.94, OVERHANG_BOT_Y);
  const arm2Top = rectQuad(-0.66, 0.49, 1.12, 0.94, OVERHANG_TOP_Y);
  buildSlantedVolume(
    arm2Bot, arm2Top, overGlass, overDiagrid, overMullions, 3, 4, () => true, true, true, { 2: false },
    { batch: overFine, storeys: 13, baysPerColumn: 6 },
  );

  // Full L-shaped underside of the 162 m viewing-deck level. Close-up photographs show a
  // glazed / panelled soffit, not a bare frame: tight joints run across both arms behind
  // the big triangular steel trusses.
  soffitPanels.push(
    box(1.98, 0.022, 1.16, -0.23, OVERHANG_BOT_Y - 0.011, -0.56),
    box(1.12, 0.022, 0.94, -0.66, OVERHANG_BOT_Y - 0.011, 0.49),
  );
  const soffitGridY = OVERHANG_BOT_Y - 0.024;
  const soffitGridNx = 27;
  const soffitGridNz = 28;
  const oculusCoords: [number, number][] = [
    [-0.92, -0.84],
    [-0.58, -0.84],
    [-0.92, -0.50],
  ];
  const OCULUS_CLEAR = OCULUS_RADIUS + 0.012;
  for (let i = 0; i <= soffitGridNz; i++) {
    const z = -1.14 + (2.10 * i) / soffitGridNz;
    const x1 = z < 0.021 ? 0.76 : -0.10;
    for (const [lo, hi] of segmentsClearOfOculi(-1.22, x1, z, true, oculusCoords, OCULUS_CLEAR)) {
      soffitPanelGrid.push(box(hi - lo, 0.004, 0.004, (lo + hi) / 2, soffitGridY, z));
    }
  }
  for (let i = 0; i <= soffitGridNx; i++) {
    const x = -1.22 + (1.98 * i) / soffitGridNx;
    const z1 = x < -0.099 ? 0.96 : 0.02;
    for (const [lo, hi] of segmentsClearOfOculi(-1.14, z1, x, false, oculusCoords, OCULUS_CLEAR)) {
      soffitPanelGrid.push(box(0.004, 0.004, hi - lo, x, soffitGridY, (lo + hi) / 2));
    }
  }

  // Exposed structural steel belly truss grid. Alternating diagonals make the large
  // triangular cells seen on the underside of the floating corner; the previous
  // solution only crossed two full diagonals over a small square slab.
  const trussY = OVERHANG_BOT_Y - 0.045;
  const trussXs = [-1.20, -0.96, -0.72, -0.48, -0.24, 0.0, 0.24, 0.48, 0.72];
  const trussZs = [-1.12, -0.88, -0.64, -0.40, -0.16, 0.02, 0.26, 0.50, 0.74, 0.94];
  for (const z of trussZs) {
    const x1 = z < 0.021 ? 0.75 : -0.12;
    for (const [lo, hi] of segmentsClearOfOculi(-1.20, x1, z, true, oculusCoords, OCULUS_CLEAR)) {
      overBelly.push(box(hi - lo, 0.06, 0.04, (lo + hi) / 2, trussY, z));
    }
  }
  for (const x of trussXs) {
    const z1 = x > -0.11 ? 0.02 : 0.93;
    for (const [lo, hi] of segmentsClearOfOculi(-1.12, z1, x, false, oculusCoords, OCULUS_CLEAR)) {
      overBelly.push(box(0.04, 0.06, hi - lo, x, trussY, (lo + hi) / 2));
    }
  }
  for (let i = 0; i < trussXs.length - 1; i++) {
    for (let j = 0; j < trussZs.length - 1; j++) {
      const inEastArm = j <= 4;
      const inSouthArm = j >= 5 && trussXs[i + 1] <= -0.1;
      if (!inEastArm && !inSouthArm) continue;
      const flip = (i + j) % 2 === 0;
      const ax = flip ? trussXs[i] : trussXs[i + 1];
      const bx = flip ? trussXs[i + 1] : trussXs[i];
      if (oculusCoords.some(([cx, cz]) => distanceToSegment(cx, cz, ax, trussZs[j], bx, trussZs[j + 1]) < OCULUS_CLEAR)) {
        continue;
      }
      overBelly.push(bar([ax, trussY, trussZs[j]], [bx, trussY, trussZs[j + 1]], 0.032, 0.045));
    }
  }

  // Three signature 3 m diameter circular glass-floor viewing platforms punched through
  // the deck at the overhang's bottom level (Arup Journal 2/2008 p.47). The previous
  // versions were 9.2 m discs; each smaller glow is now framed by a raised steel rim.
  oculusCoords.forEach(([ox, oz], index) => {
    const oculus = add(
      `c07-cantilever-viewing-oculus-${index + 1}`,
      [cylinder(OCULUS_RADIUS, OCULUS_RADIUS, 0.008, ox, OVERHANG_BOT_Y - 0.032, oz, 24)],
      oculusGlass,
      'crown',
      [-0.25, 0.84, -0.25],
      'glazing',
    );
    if (oculus) oculus.userData.oculusDiameterM = 3;
    oculusRims.push(
      new THREE.TorusGeometry(OCULUS_RADIUS + 0.005, 0.0045, 8, 24)
        .rotateX(Math.PI / 2)
        .translate(ox, OVERHANG_BOT_Y - 0.025, oz),
      oculusCollar(
        ox, oz, OCULUS_COLLAR_INNER, OCULUS_COLLAR_OUTER,
        OVERHANG_BOT_Y - OCULUS_COLLAR_DEPTH, OVERHANG_BOT_Y, 24,
      ),
    );
  });
  const rimMesh = add('c07-cantilever-oculus-rims', oculusRims, diagridSteel, 'crown', [-0.25, 0.84, -0.25], 'dark');
  if (rimMesh) {
    rimMesh.userData.rimCount = 3;
    rimMesh.userData.collarDepthM = Number((OCULUS_COLLAR_DEPTH * 40).toFixed(1));
    rimMesh.userData.collarOuterDiameterM = Number((OCULUS_COLLAR_OUTER * 2 * 40).toFixed(2));
  }

  // Rooftop mechanical louvered penthouse enclosures & parapet maintenance tracks on Tower 1 & Overhang roof
  overBelly.push(
    box(0.68, 0.12, 0.62, 0.62, TOTAL_H - 0.04, -0.56), // Tower 1 recessed roof mechanical penthouse (keeps max.y = TOTAL_H)
    box(0.54, 0.09, 0.92, -0.66, OVERHANG_TOP_Y + 0.045, -0.32), // Overhang louvered mechanical bay
    box(1.16, 0.04, 0.035, 0.62, TOTAL_H - 0.01, -1.12), // Perimeter roof parapet coping rails
    box(1.16, 0.04, 0.035, 0.62, TOTAL_H - 0.01, 0.00),
  );

  add('c05-cantilever-overhang-loop', overGlass, curtainGlass, 'crown', [-0.25, 0.95, -0.25], 'glazing');
  add('c06-dense-cantilever-diagrid', overDiagrid, diagridSteel, 'crown', [-0.28, 1.00, -0.28], 'dark');
  add('c06-cantilever-curtain-mullions', overMullions, mullionSilver, 'crown', [-0.26, 0.98, -0.26]);
  const overFineMesh = add('c06-overhang-glazing-grid', overFine, mullionSilver, 'crown', [-0.26, 0.98, -0.26]);
  if (overFineMesh) Object.assign(overFineMesh.userData, { storeys: 13, baysPerColumn: 6 });
  add('c07-overhang-soffit-paneling', soffitPanels, soffitGlazing, 'crown', [-0.25, 0.86, -0.25], 'glazing');
  const soffitGridMesh = add('c07-overhang-soffit-panel-grid', soffitPanelGrid, mullionSilver, 'crown', [-0.25, 0.86, -0.25]);
  if (soffitGridMesh) {
    soffitGridMesh.userData.panelSpacingM = ((1.98 / soffitGridNx + 2.10 / soffitGridNz) / 2) * 40;
  }
  add('c07-overhang-soffit-truss-belly', overBelly, overhangUnder, 'crown', [-0.25, 0.86, -0.25], 'dark');
  ctx.registerNightGlow(oculusGlass, 0xa8e0ff, 1.25, 0.12);
}
