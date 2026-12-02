import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, gridSurface, shape, stone, type Point } from './architecturalGeometry';

/**
 * 42. FALLINGWATER · KAUFMANN RESIDENCE (流水别墅 · 宾夕法尼亚米尔伦)
 * Frank Lloyd Wright (1935–1939). Authentic organic composition over Bear Run waterfall:
 * - Stratified Pottsville sandstone bedrock cliff, stepped rock ledges, boulders & 9 m Bear Run waterfall
 *   with multi-layered cascading water tongues & plunge pool foam ripples
 * - Vertical rough-laid random-coursed ashlar sandstone central chimney/hearth tower with protruding
 *   horizontal sandstone finger ledges anchoring the house into the hillside
 * - Four tapered bedrock bolster piers & underside structural cantilever beams
 * - Three stacked ochre-cream reinforced concrete cantilevered terraces with bullnose coping lips,
 *   inset Pennsylvania flagstone terrace decks, rooftop open-beam concrete pergola trellis & guest-house
 *   stepped concrete canopy walk
 * - Signature Cherokee-red steel sash ribbon windows, true post-free mitered glass corners, 3-story
 *   vertical glazed stairwell cage, and suspended open-riser "Hatch" staircase hung on vertical red steel
 *   tension rods descending directly to Bear Run stream!
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Total composition ~3.68 u high × ~5.8 u wide.
 */
type Batch = THREE.BufferGeometry[];

export function buildFallingwater(ctx: ArchitectureBuilderContext) {
  const ochreConcrete = stone(ctx, 0xe5c99d, 0.65, 0.0, 'plaster');
  const ochreTrim = stone(ctx, 0xf0e1c4, 0.52, 0.02, 'plaster');
  const flagstoneDeck = stone(ctx, 0x9b8c78, 0.84, 0.02, 'sandstone');
  const pottsvilleStone = stone(ctx, 0x8f7d67, 0.90, 0.02, 'sandstone');
  const cliffRock = stone(ctx, 0x6b6257, 0.92, 0.0, 'sandstone');
  const cherokeeRed = stone(ctx, 0x992b24, 0.42, 0.28, 'wroughtIron');
  const streamWater = stone(ctx, 0x386978, 0.12, 0.24, 'water');
  const cascadeWater = stone(ctx, 0x9cbbc0, 0.30, 0.02, 'water');
  cascadeWater.vertexColors = true;
  const cascadeFoam = stone(ctx, 0xc3d9d9, 0.49, 0.0, 'water');
  cascadeFoam.transparent = true;
  cascadeFoam.opacity = 0.68;
  cascadeFoam.depthWrite = false;
  const interiorGlass = stone(ctx, 0x455860, 0.14, 0.28, 'architecturalGlass');
  const forestMoss = stone(ctx, 0x4d6044, 0.92, 0.0, 'plaster');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `fallingwater:${name}`;
    return mesh;
  };

  // ── 1. Stratified Pottsville Sandstone Cliff, Bear Run Plunge Pool & Multi-Layered Waterfall ──
  const rockGeos: Batch = [];
  const mossGeos: Batch = [];
  const waterGeos: Batch = [];
  const foamGeos: Batch = [];
  const fallGeos: Batch = [];

  const ledge = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const phase = x * 5 + z * 7;
    const plan = shape(Array.from({ length: 12 }, (_, i) => {
      const angle = i * Math.PI / 6;
      const radius = 0.87 + 0.10 * Math.sin(i * 2.2 + phase) + 0.07 * Math.cos(i * 3.5 - phase);
      return [w * 0.5 * Math.cos(angle) * radius, d * 0.5 * Math.sin(angle) * radius];
    }));
    const bevel = Math.min(0.055, h * 0.22);
    return new THREE.ExtrudeGeometry(plan, {
      depth: h - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1,
    }).rotateX(-Math.PI / 2).translate(x, y - h / 2 + bevel, z);
  };

  rockGeos.push(box(6.2, 0.18, 5.8, 0, 0.09, 0.2));

  cliffRock.side = THREE.DoubleSide;
  const evalCliffY = (u: number, v: number) => {
    const x = THREE.MathUtils.lerp(-2.95, 2.95, u);
    const z = THREE.MathUtils.lerp(-2.45, 0.70, v);
    const northRise = Math.pow(1 - v, 1.45) * 1.16;
    const eastRidge = Math.max(0, (x + 0.6) / 3.6) * 0.52 * (1 - 0.35 * v);
    const streamCarve = Math.exp(-Math.pow((x - 0.15) / 1.15, 2)) * 0.42 * v;
    const ledgeRipple = 0.08 * Math.sin(x * 3.1 + z * 2.2) + 0.05 * Math.cos(z * 5.0);
    return { x, z, y: Math.max(0.18, 0.96 + northRise + eastRidge - streamCarve + ledgeRipple) };
  };

  rockGeos.push(
    gridSurface(22, 18, (u, v) => {
      const p = evalCliffY(u, v);
      return [p.x, p.y, p.z];
    }),
  );

  const makeCliffSkirt = (isVEdge: boolean, fixed: number) => {
    const steps = isVEdge ? 22 : 18;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = isVEdge ? i / steps : fixed;
      const v = isVEdge ? fixed : i / steps;
      const p = evalCliffY(u, v);
      pos.push(p.x, p.y, p.z, p.x, 0.18, p.z);
      if (i < steps) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    rockGeos.push(g);
  };
  makeCliffSkirt(true, 0);
  makeCliffSkirt(true, 1);
  makeCliffSkirt(false, 0);
  makeCliffSkirt(false, 1);

  // Horizontal stratified sandstone rock ledges forming the waterfall lip & plunge-pool boulders
  rockGeos.push(
    ledge(3.0, 0.79, 1.49, -1.48, 0.60, 0.25),
    ledge(2.4, 0.85, 1.48, 1.58, 0.62, 0.21),
    ledge(2.35, 0.72, 1.35, 0.05, 0.55, 0.28),
  );
  // Layered overhanging sandstone strata slabs protruding at the waterfall cliff edge
  for (const side of [-1, 1]) {
    for (let stratum = 0; stratum < 5; stratum++) {
      rockGeos.push(ledge(
        1.72 + 0.31 * Math.sin(stratum * 1.7 + side), 0.109 + (stratum % 2) * 0.032,
        0.72 + stratum * 0.025, side * (1.53 + 0.08 * Math.cos(stratum * 2.1)),
        0.37 + stratum * 0.142, 0.64 + 0.09 * Math.sin(stratum * 2.8),
      ));
    }
  }
  // Natural scattered sandstone boulders in Bear Run plunge pool (+Z)
  rockGeos.push(
    ledge(0.86, 0.28, 0.61, -1.61, 0.28, 1.51),
    ledge(0.47, 0.16, 0.39, -1.15, 0.27, 1.92),
    ledge(0.71, 0.21, 0.58, 1.48, 0.27, 1.78),
    ledge(0.47, 0.13, 0.40, 1.05, 0.26, 2.24),
    ledge(0.95, 0.34, 0.67, -2.15, 0.36, 0.96),
  );

  // Mossy woodland shoulders & sculpted hillside foliage banks on upper north/east slope
  mossGeos.push(ledge(1.66, 0.10, 0.72, -1.65, 0.98, 0.60));
  mossGeos.push(ledge(1.40, 0.08, 0.65, 1.59, 0.99, 0.51));

  // Lower Bear Run plunge pool (+Z, y = 0.22)
  waterGeos.push(box(5.65, 0.09, 2.48, 0, 0.22, 1.78));
  // The stream rolls over a broken ledge and fans out toward the plunge pool.
  const fallPoint = (u: number, v: number): Point => {
    const x = (u - 0.5) * (1.29 + 0.30 * v * v) + 0.09 + 0.022 * Math.sin(v * 9 + u * 18);
    const y = 1.002 - 0.74 * Math.pow(v, 1.48) + 0.019 * Math.sin(u * 17) * (1 - v);
    const z = 0.91 + 0.18 * Math.sin(v * Math.PI / 2) + 0.09 * v ** 5
      + (0.035 * Math.cos(u * 23 + v * 1.8) + 0.017 * Math.sin(u * 54)) * Math.sin(v * Math.PI * 0.82);
    return [x, y, z];
  };
  cascadeWater.side = THREE.DoubleSide;
  cascadeFoam.side = THREE.DoubleSide;
  // Join the upper channel directly to the irregular crest without an exposed slab edge.
  waterGeos.push(gridSurface(42, 14, (u, v) => {
    const [x, y, z] = fallPoint(u, 0);
    return [x + (u - 0.5) * 0.25 * (1 - v), y + 0.015 * (1 - v), THREE.MathUtils.lerp(-1.48, z, v)];
  }));
  const across = 64;
  const down = 36;
  const waterfall = gridSurface(across, down, fallPoint);
  const waterTint: number[] = [];
  for (let i = 0; i <= across; i++) {
    const u = i / across;
    for (let j = 0; j <= down; j++) {
      const v = j / down;
      const streak = 0.5 + 0.5 * Math.cos(u * 106 + 2.7 * Math.sin(u * 15 + v * 5));
      const foam = Math.pow(streak, 2.6) * (0.30 + 0.39 * Math.sin(v * Math.PI * 0.78));
      waterTint.push(0.70 + foam * 0.43, 0.80 + foam * 0.27, 0.87 + foam * 0.17);
    }
  }
  waterfall.setAttribute('color', new THREE.Float32BufferAttribute(waterTint, 3));
  fallGeos.push(waterfall);
  for (let i = 0; i < 21; i++) {
    const x = 0.09 + 0.74 * Math.sin(i * 2.4);
    const z = 1.14 + 0.37 * ((i * 8) % 21) / 21 + 0.18 * (i / 21);
    foamGeos.push(ledge(0.14 + 0.08 * (i % 3), 0.004, 0.048, x, 0.266, z));
  }

  add('c01-pottsville-bedrock-cliff', rockGeos, cliffRock, 'foundation', [0, -0.55, 0]);
  add('c01-woodland-slope-moss', mossGeos, forestMoss, 'foundation', [0, -0.48, -0.22]);
  add('c02-bear-run-stream-and-pool', waterGeos, streamWater, 'foundation', [0, -0.35, 0.25], 'glazing');
  add('c02-bear-run-waterfall-cascade', fallGeos, cascadeWater, 'foundation', [0, -0.25, 0.42], 'glazing');
  add('c02-bear-run-aerated-water', foamGeos, cascadeFoam, 'foundation', [0, -0.25, 0.42], 'glazing');

  // ── 2. Vertical Rough-Laid Ashlar Pottsville Sandstone Core, Chimney Tower & Entrance Bridge ──
  const masonryGeos: Batch = [];
  // Four tapered structural bolster piers anchored directly into Bear Run bedrock supporting main living room cantilever
  for (const bx of [-0.72, -0.22, 0.28, 0.78]) {
    masonryGeos.push(box(0.15, 0.54, 0.64, bx, 1.15, 0.16));
    // Sloped bolster bracket nose extending south toward the cantilever
    masonryGeos.push(bar([bx, 1.02, 0.36], [bx, 1.38, 0.68], 0.14, 0.16));
  }
  // Central vertical sandstone hearth & chimney core tower rising through all 3 stories (y = 1.00 -> 3.68)
  masonryGeos.push(box(1.06, 2.68, 1.16, 0.08, 2.34, -0.56));
  // Signature Wright random-coursed protruding horizontal Pottsville sandstone stone finger ledges!
  for (let c = 0; c < 18; c++) {
    const y = 1.12 + c * 0.142;
    const wShift = ((c % 3) - 1) * 0.035;
    const extraW = c % 2 === 0 ? 0.085 : 0.052;
    const extraD = c % 3 === 0 ? 0.095 : 0.055;
    masonryGeos.push(box(1.06 + extraW, 0.044, 1.16 + extraD, 0.08 + wShift, y, -0.56));
  }
  // Chimney flue coping cap at top of sandstone tower (y = 3.68)
  masonryGeos.push(box(1.14, 0.06, 1.24, 0.08, 3.68, -0.56));
  // Rear stone entry wall & north-west / north-east retaining masses with horizontal stone courses
  masonryGeos.push(box(1.65, 1.48, 0.64, -1.18, 2.02, -1.06));
  masonryGeos.push(box(1.22, 1.85, 0.72, 1.18, 2.18, -1.12));
  for (let c = 0; c < 8; c++) {
    const y = 1.40 + c * 0.175;
    masonryGeos.push(box(1.72, 0.042, 0.70, -1.18, y, -1.06));
    masonryGeos.push(box(1.28, 0.042, 0.78, 1.18, y + 0.06, -1.12));
  }

  // Rear concrete-and-stone entrance bridge spanning Bear Run stream at East approach (+X) with coping & piers
  masonryGeos.push(box(1.56, 0.14, 0.68, 1.82, 1.46, -0.32));
  masonryGeos.push(box(1.56, 0.20, 0.09, 1.82, 1.63, 0.00));
  masonryGeos.push(box(1.56, 0.20, 0.09, 1.82, 1.63, -0.64));
  masonryGeos.push(box(0.24, 0.54, 0.68, 1.14, 1.18, -0.32));
  masonryGeos.push(box(0.24, 0.54, 0.68, 2.48, 1.18, -0.32));

  add('c03-sandstone-hearth-chimney-core', masonryGeos, pottsvilleStone, 'structure', [0, 0.12, -0.25]);

  // ── 3. Three Stacked Ochre-Cream Cantilevered Concrete Terraces, Bullnose Lips & Flagstone Decks ──
  const slabGeos: Batch = [];
  const trimGeos: Batch = [];
  const deckGeos: Batch = [];

  // Helper: adds a concrete parapet wall with Wright's rounded bullnose top coping & drip reveal
  const pushParapet = (w: number, h: number, d: number, x: number, yBase: number, z: number) => {
    slabGeos.push(box(w, h, d, x, yBase + h / 2, z));
    trimGeos.push(box(w + 0.022, 0.032, d + 0.022, x, yBase + h + 0.012, z));
    trimGeos.push(box(w + 0.016, 0.020, d + 0.016, x, yBase - 0.008, z));
  };

  // LEVEL 1: Main Living Room Floor Slab + Dramatic South Cantilever + East & West Terraces (y = 1.42)
  const yL1 = 1.42;
  slabGeos.push(box(2.72, 0.12, 2.38, 0.05, yL1, 0.15));
  // Recessed Pennsylvania flagstone terrace paving on Level 1 South, East & West decks
  deckGeos.push(box(1.62, 0.025, 0.68, 0.12, yL1 + 0.07, 0.96));
  deckGeos.push(box(0.96, 0.025, 1.06, 1.56, yL1 + 0.07, 0.36));
  deckGeos.push(box(1.38, 0.025, 1.08, -1.68, yL1 + 0.13, -0.18));
  // Exposed underside concrete cantilever bolster beams under the South Living Room tray!
  for (const bx of [-0.62, -0.14, 0.34, 0.82]) {
    slabGeos.push(box(0.085, 0.065, 0.92, bx, yL1 - 0.085, 0.84));
  }
  // South Living Room cantilever parapet tray hovering right over the waterfall
  pushParapet(1.80, 0.26, 0.10, 0.12, yL1 + 0.03, 1.32);
  pushParapet(0.10, 0.26, 1.06, -0.74, yL1 + 0.03, 0.82);
  pushParapet(0.10, 0.26, 1.06, 0.98, yL1 + 0.03, 0.82);
  // East terrace wing projecting over upper stream
  slabGeos.push(box(1.06, 0.12, 1.18, 1.56, yL1, 0.36));
  pushParapet(1.08, 0.24, 0.09, 1.56, yL1 + 0.03, 0.92);
  pushParapet(0.09, 0.24, 1.18, 2.06, yL1 + 0.03, 0.36);
  // West Terrace cantilevered far left (-X = -2.40) balancing the composition
  slabGeos.push(box(1.52, 0.12, 1.24, -1.68, yL1 + 0.06, -0.18));
  pushParapet(1.54, 0.26, 0.10, -1.68, yL1 + 0.09, 0.40);
  pushParapet(0.10, 0.26, 1.24, -2.40, yL1 + 0.09, -0.18);
  pushParapet(1.54, 0.26, 0.10, -1.68, yL1 + 0.09, -0.76);

  // LEVEL 2: Master Bedroom Cross-Cantilever Terrace (y = 2.08) — projects FARTHER south (+Z = 1.88)!
  const yL2 = 2.08;
  slabGeos.push(box(2.34, 0.12, 2.94, 0.10, yL2, 0.44));
  deckGeos.push(box(1.26, 0.025, 1.22, 0.10, yL2 + 0.07, 1.24));
  // Underside concrete cantilever ribs under Level 2 Master Bedroom terrace
  for (const bx of [-0.42, 0.10, 0.62]) {
    slabGeos.push(box(0.08, 0.055, 1.18, bx, yL2 - 0.082, 1.26));
  }
  pushParapet(1.44, 0.28, 0.11, 0.10, yL2 + 0.03, 1.88);
  pushParapet(0.11, 0.28, 1.48, -0.58, yL2 + 0.03, 1.18);
  pushParapet(0.11, 0.28, 1.48, 0.78, yL2 + 0.03, 1.18);
  // Upper living room roof overhang canopy extending east & west
  slabGeos.push(box(2.74, 0.10, 1.48, -0.12, yL2 + 0.04, -0.35));
  trimGeos.push(box(2.78, 0.028, 1.52, -0.12, yL2 + 0.095, -0.35));

  // LEVEL 3: Third-Floor Gallery Terrace & Iconic Open Concrete Trellis Canopy (y = 2.72 & y = 3.26)
  const yL3 = 2.72;
  slabGeos.push(box(2.12, 0.12, 1.72, -0.05, yL3, -0.36));
  deckGeos.push(box(1.22, 0.025, 0.68, -0.22, yL3 + 0.07, 0.12));
  pushParapet(1.38, 0.24, 0.10, -0.22, yL3 + 0.03, 0.48);
  pushParapet(0.10, 0.24, 0.86, -0.86, yL3 + 0.03, 0.08);
  pushParapet(0.10, 0.24, 0.86, 0.42, yL3 + 0.03, 0.08);

  // Top flat concrete roof slab & signature open-beam concrete pergola trellis extending over the terrace/drive
  const yRoof = 3.26;
  slabGeos.push(box(2.06, 0.12, 1.46, 0.02, yRoof, -0.68));
  trimGeos.push(box(2.10, 0.028, 1.50, 0.02, yRoof + 0.066, -0.68));
  for (let i = 0; i < 7; i++) {
    const bx = -0.86 + i * 0.295;
    slabGeos.push(box(0.072, 0.095, 0.72, bx, yRoof, 0.26));
  }
  slabGeos.push(box(1.96, 0.095, 0.09, 0.02, yRoof, 0.59));
  slabGeos.push(box(1.96, 0.065, 0.06, 0.02, yRoof + 0.01, 0.26));

  // Iconic stepped concrete covered stairway canopy climbing north (-Z) up the hillside toward the Guest House!
  const canopyPierGeos: Batch = [];
  for (let s = 0; s < 5; s++) {
    const sy = 2.52 + s * 0.18;
    const sz = -1.42 - s * 0.22;
    slabGeos.push(box(0.56, 0.065, 0.28, -0.78, sy, sz));
    const rockY = evalCliffY((-1.04 + 2.95) / 5.9, Math.max(0, (sz + 2.45) / 3.15)).y;
    const pierH = Math.max(0.28, sy - rockY + 0.18);
    // Grounded Pottsville sandstone retaining wall & stepped masonry stairs anchoring the covered canopy walk
    canopyPierGeos.push(
      box(0.14, pierH, 0.26, -1.04, sy - pierH / 2, sz),
      box(0.46, Math.max(0.20, sy - 0.54 - rockY + 0.16), 0.24, -0.78, (sy - 0.54 + rockY - 0.16) / 2, sz),
    );
    if (s > 0) slabGeos.push(box(0.56, 0.18, 0.045, -0.78, sy - 0.09, sz + 0.11));
  }

  add('c03-canopy-walk-sandstone-piers', canopyPierGeos, pottsvilleStone, 'structure', [0, 0.15, -0.25]);
  add('c04-ochre-cantilevered-concrete-terraces', slabGeos, ochreConcrete, 'structure', [0, 0.45, 0.38]);
  add('c04-terrace-bullnose-copings', trimGeos, ochreTrim, 'facade', [0, 0.48, 0.40]);
  add('c04-pennsylvania-flagstone-decks', deckGeos, flagstoneDeck, 'facade', [0, 0.42, 0.36]);

  // ── 4. Cherokee-Red Steel Ribbon Windows, Mitered Corner Glass & Suspended Open-Riser Hatch Stair ──
  const redFrameGeos: Batch = [];
  const glassGeos: Batch = [];

  // Level 1 Living Room ribbon glazing wrapping South, East, and West sides (post-free mitered SE & SW corners!)
  glassGeos.push(box(2.05, 0.56, 0.04, 0.10, yL1 + 0.34, 0.68));
  glassGeos.push(box(0.04, 0.56, 1.24, 1.12, yL1 + 0.34, 0.08));
  glassGeos.push(box(0.04, 0.56, 1.24, -0.92, yL1 + 0.34, 0.08));
  // Dense Cherokee-red horizontal sash muntin rails & fine vertical steel mullions (stopping short of mitered glass corners!)
  for (const hy of [yL1 + 0.12, yL1 + 0.26, yL1 + 0.42, yL1 + 0.58]) {
    redFrameGeos.push(box(2.10, 0.022, 0.055, 0.10, hy, 0.69));
    redFrameGeos.push(box(0.055, 0.022, 1.28, 1.13, hy, 0.08));
    redFrameGeos.push(box(0.055, 0.022, 1.28, -0.93, hy, 0.08));
  }
  for (let i = -3; i <= 3; i++) {
    redFrameGeos.push(box(0.022, 0.58, 0.055, 0.10 + i * 0.28, yL1 + 0.34, 0.69));
  }
  for (let j = -1; j <= 1; j++) {
    redFrameGeos.push(box(0.055, 0.58, 0.022, 1.13, yL1 + 0.34, 0.08 + j * 0.36));
    redFrameGeos.push(box(0.055, 0.58, 0.022, -0.93, yL1 + 0.34, 0.08 + j * 0.36));
  }

  // Level 2 Master Bedroom mitered glass corner & horizontal Cherokee-red steel sashes
  glassGeos.push(box(1.56, 0.52, 0.04, 0.08, yL2 + 0.32, 0.64));
  glassGeos.push(box(0.04, 0.52, 1.16, 0.86, yL2 + 0.32, 0.08));
  glassGeos.push(box(0.04, 0.52, 1.16, -0.70, yL2 + 0.32, 0.08));
  for (const hy of [yL2 + 0.14, yL2 + 0.28, yL2 + 0.42, yL2 + 0.55]) {
    redFrameGeos.push(box(1.62, 0.021, 0.055, 0.08, hy, 0.65));
    redFrameGeos.push(box(0.055, 0.021, 1.20, 0.87, hy, 0.08));
    redFrameGeos.push(box(0.055, 0.021, 1.20, -0.71, hy, 0.08));
  }
  for (let i = -2; i <= 2; i++) {
    redFrameGeos.push(box(0.020, 0.54, 0.055, 0.08 + i * 0.30, yL2 + 0.32, 0.65));
  }

  // Iconic 3-story vertical glazed stairwell window tower (horizontal Cherokee-red steel cage flanking sandstone chimney!)
  glassGeos.push(box(0.46, 1.74, 0.44, -0.62, 2.34, -0.44));
  for (let y = 1.54; y <= 3.16; y += 0.18) {
    redFrameGeos.push(box(0.51, 0.022, 0.49, -0.62, y, -0.44));
  }
  // Vertical window tower mullions (set slightly back from the mitered SW corner glass!)
  redFrameGeos.push(box(0.024, 1.76, 0.024, -0.62, 2.34, -0.21));
  redFrameGeos.push(box(0.024, 1.76, 0.024, -0.85, 2.34, -0.44));
  redFrameGeos.push(box(0.024, 1.76, 0.024, -0.39, 2.34, -0.21));

  // Level 3 Gallery ribbon windows with Cherokee-red mullions
  glassGeos.push(box(1.32, 0.44, 0.04, -0.02, yL3 + 0.28, -0.04));
  for (const hy of [yL3 + 0.16, yL3 + 0.30, yL3 + 0.44]) {
    redFrameGeos.push(box(1.36, 0.020, 0.055, -0.02, hy, -0.03));
  }
  for (let i = -2; i <= 2; i++) {
    redFrameGeos.push(box(0.020, 0.46, 0.055, -0.02 + i * 0.28, yL3 + 0.28, -0.03));
  }

  // Iconic Suspended Open-Riser "Hatch" Stairway hung on vertical Cherokee-red steel tension rods down to Bear Run!
  const hatchStair: Batch = [];
  const stairSteps = 6;
  for (let s = 0; s < stairSteps; s++) {
    const t = s / (stairSteps - 1);
    const ty = THREE.MathUtils.lerp(yL1 - 0.10, yL1 - 0.42, t);
    const tz = THREE.MathUtils.lerp(0.18, 0.48, t);
    // Individual floating concrete open-riser tread
    hatchStair.push(box(0.34, 0.028, 0.075, 0.04, ty, tz));
    // Paired vertical Cherokee-red steel tension hanger rods suspending every tread from the living room slab!
    for (const sx of [-0.12, 0.20]) {
      redFrameGeos.push(cylinder(0.008, 0.008, yL1 - 0.04 - ty, sx, ty, tz, 6));
    }
  }
  // Hovering lower concrete viewing platform suspended just above Bear Run stream surface
  hatchStair.push(box(0.42, 0.045, 0.36, 0.04, yL1 - 0.43, 0.62));
  for (const sx of [-0.14, 0.22]) {
    redFrameGeos.push(cylinder(0.009, 0.009, 0.40, sx, yL1 - 0.43, 0.76, 6));
    redFrameGeos.push(bar([sx, yL1 - 0.05, 0.18], [sx, yL1 - 0.36, 0.50], 0.015, 0.015));
  }

  add('c05-suspended-stream-hatch-stair', hatchStair, ochreConcrete, 'facade', [0, 0.05, 0.45]);
  add('c06-cherokee-red-steel-mullions', redFrameGeos, cherokeeRed, 'facade', [0, 0.55, 0.22], 'accent');
  ctx.registerNightGlow(interiorGlass, 0xffd28a, 1.05, 0.06);
  add('c06-ribbon-and-corner-glazing', glassGeos, interiorGlass, 'facade', [0, 0.52, 0.20], 'glazing');
}
