import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, gridSurface, shape, stone, type Point } from '../engine/architecturalGeometry';

/**
 * 42. FALLINGWATER · KAUFMANN RESIDENCE (流水别墅 · 宾夕法尼亚米尔伦)
 * Frank Lloyd Wright (1935–1939). Authentic organic composition over Bear Run waterfall:
 * - Stratified Pottsville sandstone bedrock cliff, stepped rock ledges, boulders & 9 m Bear Run waterfall
 *   followed downstream by the lower, smaller sandstone step (~2–3 m) with plunge pools and foam
 * - Segmented random-coursed ashlar sandstone central chimney/hearth tower (18 protruding courses) anchoring
 *   the house into the hillside; top of the chimney is the highest vertical element
 * - Three tapered reinforced-concrete bolsters plus one stone-masonry west pier (A03 p.8/fig.5) anchoring the living-room tray
 * - Three stacked ochre-cream ("dead rhododendron") cantilevered trays with rounded 660 mm parapets,
 *   inset Pennsylvania flagstone terraces, beige gravel roof, and eight east-entry trellis beams (one bows
 *   around a former tree trunk) — there is no trellis on the main roof
 * - Cherokee-red steel-framed tall plate-glass panes with horizontal transoms only in selected bays, true
 *   post-free mitered glass corners, the 3-story 2-column stair window tower (with cut-back floor-slab
 *   edges visible through the glass), and the suspended open-riser "Hatch" stair hung on red steel rods
 *   with round step-end loops descending directly over Bear Run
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
  const beigeRoofGravel = stone(ctx, 0xd9c8a5, 0.98, 0.0, 'sandstone');
  const roofPebbleAccent = stone(ctx, 0xb7a27c, 0.96, 0.0, 'sandstone');
  const lowerCascadeWater = stone(ctx, 0xaec7cb, 0.28, 0.02, 'water');
  const bridgeInlayLight = stone(ctx, 0xffe6b0, 0.30, 0.0, 'plaster');
  ctx.registerNightGlow(bridgeInlayLight, 0xffd28a, 0.9, 0.04);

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
  const lowerFallGeos: Batch = [];
  const lowerFoamGeos: Batch = [];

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
  // Downstream sandstone shelf: Bear Run steps down a second, smaller fall beyond the plunge pool.
  // It spans the stream like a natural bedding ledge (not a free-standing log) and forms the new lip.
  rockGeos.push(ledge(5.20, 0.19, 0.50, 0.05, 0.235, 2.30));
  // Two protruding wet sandstone teeth break up the main crest (the fall lips over bedrock, not a weir).
  // They flank the curtain so the central thread stays open and the crest reads ragged from the front.
  rockGeos.push(
    ledge(0.34, 0.22, 0.36, -0.46, 0.90, 0.90),
    ledge(0.24, 0.17, 0.30, 0.68, 0.87, 0.92),
  );

  // Mossy woodland shoulders & sculpted hillside foliage banks on upper north/east slope
  mossGeos.push(ledge(1.66, 0.10, 0.72, -1.65, 0.98, 0.60));
  mossGeos.push(ledge(1.40, 0.08, 0.65, 1.59, 0.99, 0.51));

  // Upper plunge pool (+Z) ends at the natural downstream sandstone shelf.
  waterGeos.push(box(5.65, 0.09, 1.60, 0, 0.22, 1.34));
  // Lower stilling pool beyond the shelf (lightly lower water level).
  waterGeos.push(box(5.65, 0.09, 0.54, 0, 0.165, 2.80));
  // The stream rolls over a broken ledge and fans out toward the plunge pool.
  const fallPoint = (u: number, v: number): Point => {
    const x = (u - 0.5) * (1.29 + 0.30 * v * v) + 0.09 + 0.022 * Math.sin(v * 9 + u * 18);
    // A ragged crest with soft tongues: the top edge is not a straight line.
    const y = 1.002 - 0.74 * Math.pow(v, 1.48) + 0.019 * Math.sin(u * 17) * (1 - v)
      + 0.014 * Math.sin(u * 31) * Math.pow(1 - v, 3);
    const z = 0.91 + 0.18 * Math.sin(v * Math.PI / 2) + 0.09 * v ** 5
      + (0.035 * Math.cos(u * 23 + v * 1.8) + 0.017 * Math.sin(u * 54)) * Math.sin(v * Math.PI * 0.82)
      + 0.026 * Math.sin(u * 19) * Math.pow(1 - v, 2);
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
  // Aerated froth apron where the curtain hits the plunge pool (a broken white toe, not one straight bar).
  for (let i = 0; i < 6; i++) {
    foamGeos.push(ledge(
      0.22 + 0.05 * (i % 2), 0.010, 0.085 + 0.025 * (i % 3),
      -0.48 + i * 0.205, 0.2705, 1.17 + 0.035 * Math.sin(i * 1.9),
    ));
  }

  // The smaller downstream fall: water slips across the shelf crest and drops into the lower pool.
  const lowerCrest = gridSurface(24, 5, (u, v) => [
    -0.86 + 1.76 * u + 0.018 * Math.sin(v * 5 + u * 21),
    0.338 - 0.003 * v,
    THREE.MathUtils.lerp(2.16, 2.53, v),
  ]);
  const lowerFall = gridSurface(26, 9, (u, v) => {
    const x = -0.74 + u * 1.50 + 0.026 * Math.sin(v * 10 + u * 24);
    const y = 0.3335 - 0.113 * Math.pow(v, 1.32) + 0.007 * Math.sin(u * 41) * (1 - v);
    const z = 2.53 + 0.075 * v + 0.012 * Math.sin(u * 22) * v;
    return [x, y, z];
  });
  lowerFallGeos.push(lowerCrest, lowerFall);
  for (let i = 0; i < 13; i++) {
    const x = -0.63 + 1.27 * ((i * 7) % 13) / 12;
    const z = 2.615 + 0.22 * ((i * 5) % 7) / 6;
    lowerFoamGeos.push(ledge(0.10 + 0.05 * (i % 3), 0.004, 0.042, x, 0.2135, z));
  }

  add('c01-pottsville-bedrock-cliff', rockGeos, cliffRock, 'foundation', [0, -0.55, 0]);
  add('c01-woodland-slope-moss', mossGeos, forestMoss, 'foundation', [0, -0.48, -0.22]);
  add('c02-bear-run-stream-and-pool', waterGeos, streamWater, 'foundation', [0, -0.35, 0.25], 'glazing');
  add('c02-bear-run-waterfall-cascade', fallGeos, cascadeWater, 'foundation', [0, -0.25, 0.42], 'glazing');
  add('c02-bear-run-aerated-water', foamGeos, cascadeFoam, 'foundation', [0, -0.25, 0.42], 'glazing');
  const lowerFallMesh = add('c02-bear-run-lower-step', lowerFallGeos, lowerCascadeWater, 'foundation', [0, -0.25, 0.52], 'glazing');
  if (lowerFallMesh) {
    lowerFallMesh.userData.downstreamFall = true;
    lowerFallMesh.userData.crestY = 0.338;
    lowerFallMesh.userData.lowerPoolY = 0.2135;
    lowerFallMesh.userData.shelfTopY = 0.330;
  }
  add('c02-bear-run-lower-step-foam', lowerFoamGeos, cascadeFoam, 'foundation', [0, -0.25, 0.52], 'glazing');

  // ── 2. Vertical Rough-Laid Ashlar Pottsville Sandstone Core, Chimney Tower & Entrance Bridge ──
  const masonryGeos: Batch = [];
  // Primary supports: three reinforced-concrete bolsters to the east and one
  // stone-masonry pier at the west end (A03 p.8/fig.5: 3 concrete + 1 masonry).
  // The bolster/pier outer envelope remains the exhibition approximation (no measured section yet).
  const concreteBolsterXs = [-0.22, 0.28, 0.78];
  const masonryPierXs = [-0.72];
  const bolsterProfile = shape([[-0.08, 1.36], [-0.80, 1.36], [-0.62, 0.80], [-0.40, 0.80]]);
  const bolsterGeometryAt = (bx: number) =>
    new THREE.ExtrudeGeometry(bolsterProfile, { depth: 0.14, bevelEnabled: false })
      .rotateY(Math.PI / 2)
      .translate(bx - 0.07, 0, 0);
  const bolsterGeos: Batch = concreteBolsterXs.map(bolsterGeometryAt);
  const masonryPierGeos: Batch = masonryPierXs.map(bolsterGeometryAt);
  // Central vertical sandstone hearth & chimney core tower rising through all 3 stories (y = 1.00 -> 3.68)
  masonryGeos.push(box(1.06, 2.68, 1.16, 0.08, 2.34, -0.56));
  // Signature Wright random-coursed protruding Pottsville sandstone ledges: every course is split
  // into offset stone blocks at shifting vertical joints instead of one continuous precast band.
  const chimneyCourseCount = 18;
  let chimneyMasonrySegments = 0;
  let chimneyQuoinCount = 0;
  for (let c = 0; c < chimneyCourseCount; c++) {
    const yBottom = 1.10 + c * 0.142;
    // Beds are thick rough stone slabs (0.086–0.116) with narrow open joints — not thin sticks.
    const courseH = 0.086 + 0.030 * (((c * 7) % 5) / 4);
    const y = yBottom + courseH / 2;
    const wShift = ((c % 3) - 1) * 0.035;
    const totalW = 1.06 + (c % 2 === 0 ? 0.085 : 0.052);
    const extraD = c % 3 === 0 ? 0.095 : 0.055;
    const left = 0.08 + wShift - totalW / 2;
    const joints = [0.29 + 0.07 * Math.sin(c * 1.7), 0.65 + 0.06 * Math.cos(c * 2.1)];
    let previous = 0;
    for (let k = 0; k < 3; k++) {
      const next = k === 2 ? 1 : joints[k];
      const blockW = (next - previous) * totalW;
      if (blockW > 0.06) {
        chimneyMasonrySegments++;
        const blockD = 1.16 + extraD + 0.018 * (((c * 5 + k * 3) % 4) / 3);
        masonryGeos.push(box(
          blockW - 0.012, courseH, blockD,
          left + ((previous + next) / 2) * totalW, y, -0.56,
        ));
      }
      previous = next;
    }
    // Long alternating through-stones bind each course around a chimney corner; they project
    // further than the field stones, exactly as the rough-laid sandstone corner quoins do.
    chimneyQuoinCount++;
    masonryGeos.push(box(
      0.17, courseH + 0.010, 1.16 + extraD + 0.050,
      c % 2 === 0 ? left - 0.035 : left + totalW + 0.035,
      y, -0.56,
    ));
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

  const chimneyMesh = add('c03-sandstone-hearth-chimney-core', masonryGeos, pottsvilleStone, 'structure', [0, 0.12, -0.25]);
  if (chimneyMesh) {
    chimneyMesh.userData.chimneyCourseCount = chimneyCourseCount;
    chimneyMesh.userData.chimneyStoneBlocks = chimneyMasonrySegments;
    chimneyMesh.userData.chimneyQuoinCount = chimneyQuoinCount;
    chimneyMesh.userData.randomCoursedAshlar = true;
  }
  const bolsterMesh = add('c08-three-concrete-bolsters', bolsterGeos, ochreConcrete, 'structure', [0, 0.18, 0.12]);
  if (bolsterMesh) {
    bolsterMesh.userData.bolsterCount = concreteBolsterXs.length;
    bolsterMesh.userData.bolsterXs = concreteBolsterXs;
    bolsterMesh.userData.supportRole = 'primary-support';
    bolsterMesh.userData.topLength = 0.72;
    bolsterMesh.userData.footLength = 0.22;
    bolsterMesh.userData.material = 'reinforced concrete';
  }
  const masonryPierMesh = add('c08-west-masonry-pier', masonryPierGeos, pottsvilleStone, 'structure', [0, 0.18, 0.12]);
  if (masonryPierMesh) {
    masonryPierMesh.userData.supportCount = masonryPierXs.length;
    masonryPierMesh.userData.supportXs = masonryPierXs;
    masonryPierMesh.userData.supportRole = 'primary-support';
    masonryPierMesh.userData.topLength = 0.72;
    masonryPierMesh.userData.footLength = 0.22;
    masonryPierMesh.userData.material = 'stone masonry';
  }

  // Rough-stone planters at both ends of the 28 ft bridge and its central inlaid deck lights.
  const bridgePlanterGeos: Batch = [];
  for (const px of [1.02, 2.66]) {
    bridgePlanterGeos.push(box(0.16, 0.17, 0.30, px, 1.61, -0.62));
    bridgePlanterGeos.push(box(0.11, 0.035, 0.25, px, 1.705, -0.62));
  }
  const bridgePlanterMesh = add('c08-entry-bridge-stone-planters', bridgePlanterGeos, pottsvilleStone, 'facade', [0.10, 0.20, 0.0]);
  if (bridgePlanterMesh) {
    bridgePlanterMesh.userData.planterCount = 2;
    bridgePlanterMesh.userData.atBothBridgeEnds = true;
  }
  const bridgeLightGeos: Batch = [];
  for (const lx of [1.73, 1.91]) {
    for (const lz of [-0.40, -0.24]) {
      bridgeLightGeos.push(box(0.045, 0.010, 0.045, lx, 1.539, lz));
    }
  }
  const bridgeLightMesh = add('c08-entry-bridge-inlaid-deck-lights', bridgeLightGeos, bridgeInlayLight, 'facade', [0.10, 0.20, 0.0], 'accent');
  if (bridgeLightMesh) {
    bridgeLightMesh.userData.deckLightCount = 4;
    bridgeLightMesh.userData.inlaid = true;
  }

  // ── 3. Three Stacked Ochre-Cream Cantilevered Concrete Terraces, Bullnose Lips & Flagstone Decks ──
  const slabGeos: Batch = [];
  const trimGeos: Batch = [];
  const deckGeos: Batch = [];

  // Helper: adds a concrete parapet wall with Wright's rounded bullnose top coping & drip reveal
  const pushParapet = (w: number, h: number, d: number, x: number, yBase: number, z: number) => {
    slabGeos.push(box(w, h, d, x, yBase + h / 2, z));
    trimGeos.push(box(w + 0.022, 0.032, d + 0.022, x, yBase + h + 0.012, z));
    trimGeos.push(box(w + 0.016, 0.020, d + 0.016, x, yBase - 0.008, z));
    // Real 26 in (660 mm) parapets finish in a rounded stucco bullnose — not a square board cap.
    if (w >= d) {
      trimGeos.push(
        new THREE.CylinderGeometry(0.016, 0.016, w + 0.022, 8)
          .rotateZ(Math.PI / 2)
          .translate(x, yBase + h + 0.020, z),
      );
    } else {
      trimGeos.push(
        new THREE.CylinderGeometry(0.016, 0.016, d + 0.022, 8)
          .rotateX(Math.PI / 2)
          .translate(x, yBase + h + 0.020, z),
      );
    }
  };
  // The bridge's rectangular central concrete panel carries four square inlaid lights.
  trimGeos.push(box(0.54, 0.006, 0.34, 1.82, 1.534, -0.32));

  // LEVEL 1: Main Living Room Floor Slab + Dramatic South Cantilever + East & West Terraces (y = 1.42)
  const yL1 = 1.42;
  slabGeos.push(box(2.72, 0.12, 2.38, 0.05, yL1, 0.15));
  // Recessed Pennsylvania flagstone terrace paving on Level 1 South, East & West decks
  deckGeos.push(box(1.62, 0.025, 0.68, 0.12, yL1 + 0.07, 0.96));
  deckGeos.push(box(0.96, 0.025, 1.06, 1.56, yL1 + 0.07, 0.36));
  deckGeos.push(box(1.38, 0.025, 1.08, -1.68, yL1 + 0.13, -0.18));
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
  pushParapet(1.44, 0.28, 0.11, 0.10, yL2 + 0.03, 1.88);
  pushParapet(0.11, 0.28, 1.48, -0.58, yL2 + 0.03, 1.18);
  pushParapet(0.11, 0.28, 1.48, 0.78, yL2 + 0.03, 1.18);
  // Upper living room roof overhang canopy extending east & west
  slabGeos.push(box(2.74, 0.10, 1.48, -0.12, yL2 + 0.04, -0.35));
  trimGeos.push(box(2.78, 0.028, 1.52, -0.12, yL2 + 0.095, -0.35));

  // LEVEL 3: Third-Floor Gallery Terrace (y = 2.72), roof at y = 3.26
  const yL3 = 2.72;
  slabGeos.push(box(2.12, 0.12, 1.72, -0.05, yL3, -0.36));
  deckGeos.push(box(1.22, 0.025, 0.68, -0.22, yL3 + 0.07, 0.12));
  pushParapet(1.38, 0.24, 0.10, -0.22, yL3 + 0.03, 0.48);
  pushParapet(0.10, 0.24, 0.86, -0.86, yL3 + 0.03, 0.08);
  pushParapet(0.10, 0.24, 0.86, 0.42, yL3 + 0.03, 0.08);

  // Top flat reinforced-concrete roof: plain beige gravel finish with rolled perimeter edge.
  // The authentic open-beam trellis is over the east entrance drive (built below), NOT on this roof.
  const yRoof = 3.26;
  slabGeos.push(box(2.06, 0.12, 1.46, 0.02, yRoof, -0.68));
  trimGeos.push(box(2.10, 0.028, 1.50, 0.02, yRoof + 0.066, -0.68));
  for (const [length, x, z, alongX] of [
    [2.10, 0.02, 0.065, true],
    [2.10, 0.02, -1.425, true],
    [1.50, -1.025, -0.68, false],
    [1.50, 1.065, -0.68, false],
  ] as const) {
    trimGeos.push(
      (alongX
        ? new THREE.CylinderGeometry(0.013, 0.013, length, 8).rotateZ(Math.PI / 2)
        : new THREE.CylinderGeometry(0.013, 0.013, length, 8).rotateX(Math.PI / 2))
        .translate(x, yRoof + 0.070, z),
    );
  }

  const roofGravelGeos: Batch = [];
  roofGravelGeos.push(box(1.96, 0.012, 1.36, 0.02, yRoof + 0.063, -0.68));
  // 110 rolled beige river-gravel pebbles in a darker accent tan, left clear of the rolled edge.
  // Separate material so the aggregate actually reads against the light gravel bed.
  const roofPebbleGeos: Batch = [];
  let gravelSpeckCount = 0;
  for (let i = 0; i < 110; i++) {
    const u = ((i * 37 + 11) % 109) / 108;
    const w = ((i * 53 + 7) % 113) / 112;
    const px = -0.92 + u * 1.88;
    const pz = -1.30 + w * 1.24;
    if (px < -0.87 || px > 0.91 || pz < -1.25 || pz > -0.11) continue;
    const gw = 0.020 + 0.030 * (((i * 7) % 5) / 4);
    const gd = 0.014 + 0.024 * (((i * 3) % 5) / 4);
    const gh = 0.006 + 0.006 * (((i * 11) % 4) / 3);
    const pebble = new THREE.BoxGeometry(gw, gh, gd);
    pebble.rotateY(0.9 * Math.sin(i * 2.1));
    pebble.translate(px, yRoof + 0.069 + gh / 2, pz);
    roofPebbleGeos.push(pebble);
    gravelSpeckCount++;
  }

  // The authentic east-entry trellis: eight parallel concrete beams of staggered length spanning the
  // driveway from the house to the cliff, with one beam bowed in plan around the trunk of a former tree.
  const trellisGeos: Batch = [];
  const trellisY = yL2 + 0.10;
  const trellisBeamCount = 8;
  for (let i = 0; i < trellisBeamCount; i++) {
    const z = -0.86 + i * 0.17;
    const x0 = 0.98 + 0.02 * Math.sin(i * 2.3);
    const x1 = 2.70 - 0.11 * (((i * 5) % 4) / 3);
    if (i === 3) {
      // Rounded plan bow around the former tree at (2.02, -0.35): both edges leave the 0.084 m web.
      const cz = z;
      const cx = 2.02;
      const radius = 0.170;
      const half = 0.042;
      const dx = Math.sqrt(radius * radius - half * half);
      const poly: Array<[number, number]> = [[x0, cz - half], [cx - dx, cz - half]];
      for (let s = 0; s <= 12; s++) {
        const a = Math.PI + Math.asin(half / radius) + (s / 12) * (Math.PI - 2 * Math.asin(half / radius));
        poly.push([cx + radius * Math.cos(a), cz + radius * Math.sin(a)]);
      }
      poly.push([x1, cz - half], [x1, cz + half], [cx + dx, cz + half]);
      for (let s = 0; s <= 12; s++) {
        const a = Math.asin(half / radius) + (s / 12) * (Math.PI - 2 * Math.asin(half / radius));
        poly.push([cx + radius * Math.cos(a), cz + radius * Math.sin(a)]);
      }
      poly.push([cx - dx, cz + half], [x0, cz + half]);
      trellisGeos.push(
        new THREE.ExtrudeGeometry(shape(poly.map(([x, zz]) => [x, -zz])), {
          depth: 0.10,
          bevelEnabled: false,
        }).rotateX(-Math.PI / 2).translate(0, trellisY - 0.05, 0),
      );
    } else {
      trellisGeos.push(box(x1 - x0, 0.10, 0.084, (x0 + x1) / 2, trellisY, z));
    }
  }

  // Iconic stepped concrete covered stairway canopy climbing north (-Z) up the hillside toward the Guest House!
  const stairSupportGeos: Batch = [];
  for (let s = 0; s < 5; s++) {
    const sy = 2.52 + s * 0.18;
    const sz = -1.42 - s * 0.22;
    slabGeos.push(box(0.56, 0.065, 0.28, -0.78, sy, sz));
    const rockY = evalCliffY((-1.04 + 2.95) / 5.9, (sz + 2.45) / 3.15).y;
    const pierH = Math.max(0.28, sy - rockY + 0.18);
    // Grounded Pottsville sandstone retaining wall & stepped masonry stairs anchoring the covered canopy walk.
    stairSupportGeos.push(
      box(0.09, sy - rockY, 0.24, -1.04, (sy + rockY) / 2, sz),
      box(0.14, pierH, 0.26, -1.04, sy - pierH / 2, sz),
      box(0.46, Math.max(0.20, sy - 0.54 - rockY + 0.16), 0.24, -0.78, (sy - 0.54 + rockY - 0.16) / 2, sz),
    );
    if (s > 0) slabGeos.push(box(0.56, 0.18, 0.045, -0.78, sy - 0.09, sz + 0.11));
  }

  const terraceMesh = add('c04-ochre-cantilevered-concrete-terraces', slabGeos, ochreConcrete, 'structure', [0, 0.45, 0.38]);
  if (terraceMesh) {
    terraceMesh.userData.terraceLevelCount = 3;
    terraceMesh.userData.terraceDeckLevels = [yL1, yL2, yL3];
    terraceMesh.userData.flatRoofLevel = yRoof;
  }
  const terraceTrimMesh = add('c04-terrace-bullnose-copings', trimGeos, ochreTrim, 'facade', [0, 0.48, 0.40]);
  if (terraceTrimMesh) {
    terraceTrimMesh.userData.bullnoseRollRadius = 0.016;
    terraceTrimMesh.userData.roundedParapetCap = true;
    terraceTrimMesh.userData.parapetHeightMeters = 0.66;
    terraceTrimMesh.userData.rolledRoofEdge = true;
  }
  add('c04-pennsylvania-flagstone-decks', deckGeos, flagstoneDeck, 'facade', [0, 0.42, 0.36]);
  add('c04-stepped-stair-canopy-rock-posts', stairSupportGeos, pottsvilleStone, 'facade', [0, 0.30, -0.20]);
  const roofGravelMesh = add('c07-beige-gravel-roof', roofGravelGeos, beigeRoofGravel, 'crown', [0, 0.62, -0.15]);
  if (roofGravelMesh) {
    roofGravelMesh.userData.gravelFinish = 'beige gravel';
    roofGravelMesh.userData.gravelSpeckCount = gravelSpeckCount;
    roofGravelMesh.userData.pebbleMesh = 'c07-roof-gravel-pebbles';
  }
  const roofPebbleMesh = add('c07-roof-gravel-pebbles', roofPebbleGeos, roofPebbleAccent, 'crown', [0, 0.62, -0.15]);
  if (roofPebbleMesh) {
    roofPebbleMesh.userData.pebbleCount = gravelSpeckCount;
    roofPebbleMesh.userData.aggregate = 'rolled beige river gravel';
    roofPebbleMesh.userData.avoidsRolledEdge = true;
  }
  const trellisMesh = add('c07-east-entry-trellis-beams', trellisGeos, ochreConcrete, 'structure', [0.32, 0.22, 0.0]);
  if (trellisMesh) {
    trellisMesh.userData.trellisRole = 'east-entry-driveway';
    trellisMesh.userData.beamCount = trellisBeamCount;
    trellisMesh.userData.treeCurvedBeamCount = 1;
    trellisMesh.userData.treeBendRadius = 0.17;
  }

  // ── 4. Cherokee-Red Steel Ribbon Windows, Mitered Corner Glass & Suspended Open-Riser Hatch Stair ──
  const redFrameGeos: Batch = [];
  const glassGeos: Batch = [];

  // Level 1 Living Room tall plate glazing wrapping South, East, and West sides.
  // The 2.08 m south sheet now reaches the east return, closing both post-free mitered corners.
  glassGeos.push(box(2.08, 0.56, 0.04, 0.10, yL1 + 0.34, 0.68));
  glassGeos.push(box(0.04, 0.56, 1.24, 1.12, yL1 + 0.34, 0.08));
  glassGeos.push(box(0.04, 0.56, 1.24, -0.92, yL1 + 0.34, 0.08));
  // Tall panes carry vertical steel casings and only head/sill transoms; two east bays keep the
  // intermediate horizontal sashes drawn on the HABS south elevation. No full-width sash grid.
  for (const hy of [yL1 + 0.12, yL1 + 0.58]) {
    redFrameGeos.push(box(2.10, 0.022, 0.055, 0.10, hy, 0.69));
    redFrameGeos.push(box(0.055, 0.022, 1.28, 1.13, hy, 0.08));
    redFrameGeos.push(box(0.055, 0.022, 1.28, -0.93, hy, 0.08));
  }
  for (const hy of [yL1 + 0.30, yL1 + 0.44]) {
    redFrameGeos.push(box(0.56, 0.022, 0.055, 0.66, hy, 0.69));
  }
  for (let i = -3; i <= 3; i++) {
    redFrameGeos.push(box(0.022, 0.58, 0.055, 0.10 + i * 0.28, yL1 + 0.34, 0.69));
  }
  for (let j = -1; j <= 1; j++) {
    redFrameGeos.push(box(0.055, 0.58, 0.022, 1.13, yL1 + 0.34, 0.08 + j * 0.36));
    redFrameGeos.push(box(0.055, 0.58, 0.022, -0.93, yL1 + 0.34, 0.08 + j * 0.36));
  }

  // Level 2 Master Bedroom mitered glass corner & Cherokee-red steel casings
  glassGeos.push(box(1.56, 0.52, 0.04, 0.08, yL2 + 0.32, 0.64));
  glassGeos.push(box(0.04, 0.52, 1.16, 0.86, yL2 + 0.32, 0.08));
  glassGeos.push(box(0.04, 0.52, 1.16, -0.70, yL2 + 0.32, 0.08));
  for (const hy of [yL2 + 0.14, yL2 + 0.55]) {
    redFrameGeos.push(box(1.62, 0.021, 0.055, 0.08, hy, 0.65));
    redFrameGeos.push(box(0.055, 0.021, 1.20, 0.87, hy, 0.08));
    redFrameGeos.push(box(0.055, 0.021, 1.20, -0.71, hy, 0.08));
  }
  for (const hy of [yL2 + 0.28, yL2 + 0.41]) {
    redFrameGeos.push(box(0.44, 0.021, 0.055, 0.64, hy, 0.65));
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
  // Cut-back bedroom floor slab edges, visible through the three-story stair-tower glass.
  const cutbackSlabGeos: Batch = [];
  for (const ey of [yL2 - 0.015, yL3 - 0.015]) {
    cutbackSlabGeos.push(box(0.50, 0.055, 0.40, -0.62, ey, -0.44));
  }

  // Level 3 Gallery ribbon windows with Cherokee-red mullions
  glassGeos.push(box(1.32, 0.44, 0.04, -0.02, yL3 + 0.28, -0.04));
  for (const hy of [yL3 + 0.16, yL3 + 0.44]) {
    redFrameGeos.push(box(1.36, 0.020, 0.055, -0.02, hy, -0.03));
  }
  for (let i = -2; i <= 2; i++) {
    redFrameGeos.push(box(0.020, 0.46, 0.055, -0.02 + i * 0.28, yL3 + 0.28, -0.03));
  }

  // Iconic Suspended Open-Riser "Hatch" Stairway hung on vertical Cherokee-red steel tension rods down to Bear Run!
  const hatchStair: Batch = [];
  const hatchTreadEndGeos: Batch = [];
  const stairSteps = 6;
  for (let s = 0; s < stairSteps; s++) {
    const t = s / (stairSteps - 1);
    const ty = THREE.MathUtils.lerp(yL1 - 0.10, yL1 - 0.42, t);
    const tz = THREE.MathUtils.lerp(0.18, 0.48, t);
    // Individual floating concrete open-riser tread
    hatchStair.push(box(0.34, 0.028, 0.075, 0.04, ty, tz));
    // Rounded nosing along the leading edge of every tread
    hatchStair.push(
      new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8)
        .rotateZ(Math.PI / 2)
        .translate(0.04, ty - 0.004, tz + 0.0325),
    );
    // Detail of the step ends (HABS PA-5346-34): round steel hinge loops at both tread ends.
    // The old centres lay 0.020 u beyond each end of the 0.34 u-wide tread,
    // leaving a 0.011 u air gap between the loop discs and the concrete.
    for (const side of [-1, 1]) {
      const ex = 0.04 + side * (0.34 / 2 - 0.006);
      hatchTreadEndGeos.push(
        new THREE.CylinderGeometry(0.031, 0.031, 0.018, 10)
          .rotateZ(Math.PI / 2)
          .translate(ex, ty + 0.004, tz),
      );
    }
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

  const hatchStairMesh = add('c05-suspended-stream-hatch-stair', hatchStair, ochreConcrete, 'facade', [0, 0.05, 0.45]);
  if (hatchStairMesh) {
    hatchStairMesh.userData.treadCount = stairSteps;
    hatchStairMesh.userData.openRiser = true;
    hatchStairMesh.userData.treadHangerRodCount = stairSteps * 2;
    hatchStairMesh.userData.suspendedAboveStream = true;
  }
  const hatchTreadEndMesh = add('c05-hatch-stair-tread-end-loops', hatchTreadEndGeos, cherokeeRed, 'facade', [0, 0.05, 0.45], 'accent');
  if (hatchTreadEndMesh) hatchTreadEndMesh.userData.treadEndLoopCount = stairSteps * 2;
  const redFrameMesh = add('c06-cherokee-red-steel-mullions', redFrameGeos, cherokeeRed, 'facade', [0, 0.55, 0.22], 'accent');
  if (redFrameMesh) {
    redFrameMesh.userData.windowBayMullions = { living: 7, master: 5, gallery: 5 };
    redFrameMesh.userData.longHorizontalRails = { living: 2, master: 2, gallery: 2 };
    redFrameMesh.userData.selectedBaysKeepHorizontalSashes = true;
    redFrameMesh.userData.stairTowerColumns = 2;
    redFrameMesh.userData.stairTowerRows = 9;
    redFrameMesh.userData.hangingRodCount = 14;
  }
  ctx.registerNightGlow(interiorGlass, 0xffd28a, 1.05, 0.06);
  const glassMesh = add('c06-ribbon-and-corner-glazing', glassGeos, interiorGlass, 'facade', [0, 0.52, 0.20], 'glazing');
  if (glassMesh) {
    glassMesh.userData.postFreeMiteredCorners = 2;
    glassMesh.userData.tallPlatePanes = true;
    glassMesh.userData.stairTowerGlass = true;
  }
  const cutbackMesh = add('c08-cutback-bedroom-slab-edges', cutbackSlabGeos, ochreTrim, 'facade', [0, 0.52, 0.18]);
  if (cutbackMesh) {
    cutbackMesh.userData.slabEdgeCount = 2;
    cutbackMesh.userData.visibleThroughStairTowerGlass = true;
  }
}
