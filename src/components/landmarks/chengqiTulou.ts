import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, lathe, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 32. CHENGQI LOU · FUJIAN TULOU (福建土楼承启楼 · 永定高头)
 * Built 1709 (Kangxi reign), known as the "King of Tulou" (土楼王).
 * Official Yongding / Ministry of Culture & Tourism heritage survey:
 * - Outer circular diameter: ~73.0 m (radius 36.5 m); outer rammed-earth wall height: ~16.4 m (4 stories)
 * - Four concentric architectural rings ("高四层，楼四圈，上上下下四百间"):
 *   1. Outer ring (外环): 4 stories (~16.4 m high, 72 bays), granite cobble flood plinth,
 *      recessed wood-shuttered defense windows with timber frames & iron bars on floors 3–4,
 *      South granite gatehouse with stone drum piers (门枕石), "承启楼" plaque & tiled eaves canopy,
 *      interior 4-story balustraded timber corridors with open timber staircases & exposed roof rafters,
 *      sweeping annular clay-tile eaves with radial tile ribs.
 *   2. Second ring (二环): 2 stories (40 bays) with 4 cardinal axial walkways & annular tiled roof.
 *   3. Third ring (三环): 1 story (32 bays) with axial gateways, radial courtyard paving & twin stone wells (水井).
 *   4. Center Ancestral Hall (中心祖堂): Fujian upturned-ridge pavilion with crimson veranda columns & lattice doors.
 * Scale: 73 m diameter -> 7.30 world units (UNIT = 0.1 -> 10 m = 1.0 u).
 */
const OUTER_R = 3.65;
const OUTER_H = 1.64;

type Batch = THREE.BufferGeometry[];

function annularWall(
  rOutBot: number,
  rOutTop: number,
  rIn: number,
  y0: number,
  y1: number,
  segments = 64,
): THREE.BufferGeometry {
  const profile: Plan[] = [
    [rIn, y0],
    [rOutBot, y0],
    [rOutTop, y1],
    [rIn, y1],
    [rIn, y0],
  ];
  return lathe(profile, 0, 0, 0, segments);
}

function annularPitchedRoof(
  rOut: number,
  rRidge: number,
  rIn: number,
  yEaveOut: number,
  yRidge: number,
  yEaveIn: number,
  segments = 64,
): THREE.BufferGeometry {
  const thick = 0.055;
  const profile: Plan[] = [
    [rIn, yEaveIn - thick],
    [rIn, yEaveIn],
    [rRidge, yRidge],
    [rOut, yEaveOut],
    [rOut, yEaveOut - thick],
    [rRidge, yRidge - thick],
    [rIn, yEaveIn - thick],
  ];
  return lathe(profile, 0, 0, 0, segments);
}

export function buildChengqiTulou(ctx: ArchitectureBuilderContext) {
  const rammedEarth = stone(ctx, 0xc7a377, 0.90, 0.0, 'sandstone');
  const stoneFoundation = stone(ctx, 0x8a837a, 0.86, 0.02, 'masonry');
  const timberCorridor = stone(ctx, 0x6b452e, 0.76, 0.03, 'timber');
  const darkTimber = stone(ctx, 0x3b261b, 0.78, 0.03, 'timber');
  const crimsonHall = stone(ctx, 0x8c2a22, 0.56, 0.04, 'lacquer');
  const clayTile = stone(ctx, 0x555451, 0.82, 0.0, 'sandstone');
  const ridgeGrey = stone(ctx, 0x66615b, 0.86, 0.0, 'sandstone');
  const courtyardStone = stone(ctx, 0xb2a99c, 0.86, 0.02, 'sandstone');
  const plaqueGold = stone(ctx, 0xd9ad45, 0.28, 0.72, 'gildedMetal');
  const warmWindow = stone(ctx, 0x453526, 0.30, 0.12, 'architecturalGlass');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `chengqi-tulou:${name}`;
    return mesh;
  };

  // ── 1. Circular Cobble Courtyard Base, Granite Flood Foundation & Twin Historic Wells (水井) ──
  const baseGeos: Batch = [];
  const cobbleGeos: Batch = [];
  baseGeos.push(cylinder(4.28, 4.24, 0.08, 0, 0, 0, 64));
  // Concentric stone paving curbstones & axial flagstone walkways inside the courtyards
  for (const rCurb of [2.74, 1.88, 1.08]) {
    cobbleGeos.push(annularWall(rCurb + 0.04, rCurb + 0.04, rCurb - 0.04, 0.08, 0.098, 56));
  }
  cobbleGeos.push(
    box(0.46, 0.024, 7.6, 0, 0.092, 0), // North-South axial paved lane
    box(5.6, 0.024, 0.34, 0, 0.092, 0), // East-West axial paved lane
  );

  // Stepped river-cobble & cut-granite flood foundation ring (0.08 -> 0.28)
  cobbleGeos.push(
    annularWall(OUTER_R + 0.08, OUTER_R + 0.05, OUTER_R - 0.56, 0.08, 0.18, 64),
    annularWall(OUTER_R + 0.04, OUTER_R + 0.015, OUTER_R - 0.56, 0.18, 0.27, 64),
  );
  // Paved central ancestral courtyard dais
  cobbleGeos.push(cylinder(0.92, 0.90, 0.12, 0, 0.08, 0, 32));

  // Two authentic historic circular granite courtyard wells (东/西古井) flanking the inner court
  for (const sx of [-1, 1]) {
    const wx = sx * 1.02;
    const wz = 0.52;
    cobbleGeos.push(
      cylinder(0.14, 0.15, 0.03, wx, 0.08, wz, 14),
      annularWall(0.105, 0.105, 0.070, 0.11, 0.24, 14).translate(wx, 0, wz),
    );
  }

  add('c01-courtyard-paving-plinth', baseGeos, courtyardStone, 'foundation', [0, -0.42, 0]);
  add('c01-stone-flood-foundation', cobbleGeos, stoneFoundation, 'foundation', [0, -0.30, 0]);

  // ── 2. Ring 1: Outer 4-Story Rammed-Earth Defensive Ring (外环 73 m dia, 72 bays) ──
  const earthGeos: Batch = [];
  const innerWoodGeos: Batch = [];
  const darkWoodDetailGeos: Batch = [];
  const windowGeos: Batch = [];
  const roofOuterGeos: Batch = [];
  const ridgeGeos: Batch = [];

  const wallRadius = (y: number) => THREE.MathUtils.lerp(OUTER_R, OUTER_R - 0.12, (y - 0.27) / (OUTER_H - 0.27));
  const windowY = (floor: number) => 0.24 + (floor + 0.45) * 0.34;
  const baysOuter = 72;
  const windowAngles = Array.from({ length: baysOuter / 2 }, (_, i) => i * 4 * Math.PI / baysOuter)
    .filter(a => Math.abs(Math.sin(a) - 1) > 0.05);
  const addEarthCourse = (y0: number, y1: number, segments: number, start = 0, sweep = Math.PI * 2) => {
    // Separate the perpendicular faces so shading is continuous across the stacked earth courses.
    const section = [[3.36, y0], [wallRadius(y0), y0], [wallRadius(y1), y1], [3.36, y1], [3.36, y0]];
    for (let j = 0; j < section.length - 1; j++) {
      const points = section.slice(j, j + 2).map(([r, y]) => new THREE.Vector2(r, y));
      earthGeos.push(new THREE.LatheGeometry(points, segments, start, sweep));
    }
  };

  // Form continuous earth courses above and below each row of through-wall shutters.
  const windowHalfH = 0.065;
  const upperLevels = [2, 3];
  let courseY = 0.27;
  for (const floor of upperLevels) {
    const wy = windowY(floor);
    const low = wy - windowHalfH;
    const high = wy + windowHalfH;
    addEarthCourse(courseY, low, 144);
    const halfAngle = 0.055 / wallRadius(wy);
    const angles = windowAngles.map(a => THREE.MathUtils.euclideanModulo(Math.PI / 2 - a, Math.PI * 2)).sort((a, b) => a - b);
    for (let i = 0; i < angles.length; i++) {
      const start = angles[i] + halfAngle;
      const next = (angles[i + 1] ?? angles[0] + Math.PI * 2) - halfAngle;
      addEarthCourse(low, high, Math.ceil((next - start) * 24), start, next - start);
      for (const edge of [angles[i] - halfAngle, angles[i] + halfAngle]) {
        const radius = (wallRadius(wy) + 3.36) / 2;
        earthGeos.push(new THREE.BoxGeometry(0.013, windowHalfH * 2, wallRadius(wy) - 3.36)
          .translate(0, wy, radius).rotateY(edge));
      }
    }
    courseY = high;
  }
  addEarthCourse(courseY, OUTER_H, 144);
  // Horizontal rammed-earth lift seams (夯筑层理)
  for (const h of [0.48, 0.76, 1.24, 1.57]) {
    const rBand = wallRadius(h) + 0.002;
    earthGeos.push(annularWall(rBand, rBand, rBand - 0.009, h, h + 0.008, 144));
  }

  // Interior 4-story open balustraded timber corridor galleries (3.00 .. 3.38)
  for (let floor = 0; floor < 4; floor++) {
    const fy = 0.08 + floor * 0.37;
    innerWoodGeos.push(annularWall(3.38, 3.38, 2.98, fy, fy + 0.044, 72));
    if (floor >= 1) {
      // Top & mid balustrade rails instead of a solid band
      innerWoodGeos.push(
        annularWall(3.015, 3.015, 2.985, fy + 0.135, fy + 0.160, 72),
        annularWall(3.012, 3.012, 2.988, fy + 0.068, fy + 0.086, 72),
      );
    }
  }

  for (let i = 0; i < baysOuter; i++) {
    const a = (i / baysOuter) * Math.PI * 2;
    const cx = Math.cos(a) * 3.005;
    const cz = Math.sin(a) * 3.005;
    innerWoodGeos.push(cylinder(0.016, 0.015, OUTER_H - 0.12, cx, 0.08, cz, 6));

    // Vertical wooden balustrade pickets between columns on stories 2-4
    const aMid = ((i + 0.5) / baysOuter) * Math.PI * 2;
    for (let floor = 1; floor < 4; floor++) {
      const fy = 0.08 + floor * 0.37;
      innerWoodGeos.push(box(0.010, 0.115, 0.010, Math.cos(aMid) * 3.00, fy + 0.10, Math.sin(aMid) * 3.00));
    }

    // Exposed radial ceiling rafters (檐椽) & corbel beams projecting under BOTH outer and inner roof eaves!
    const pOut: Point = [Math.cos(a) * (OUTER_R + 0.18), OUTER_H - 0.075, Math.sin(a) * (OUTER_R + 0.18)];
    const pMid: Point = [Math.cos(a) * 3.36, OUTER_H - 0.015, Math.sin(a) * 3.36];
    const pIn: Point = [Math.cos(a) * 2.76, OUTER_H - 0.095, Math.sin(a) * 2.76];
    darkWoodDetailGeos.push(
      bar(pOut, pMid, 0.016, 0.020),
      bar(pMid, pIn, 0.016, 0.020),
    );

    // Authentic exterior defensive windows ONLY on 3rd & 4th floors with dark timber frame, vertical security bars & rain hood
    if (i % 2 === 0 && Math.abs(Math.sin(a) - 1) > 0.05) {
      for (const fIdx of upperLevels) {
        const wy = windowY(fIdx);
        const wr = wallRadius(wy) - 0.017;
        const wx = Math.cos(a) * wr;
        const wz = Math.sin(a) * wr;
        const rotY = -a + Math.PI / 2;
        windowGeos.push(
          new THREE.BoxGeometry(0.11, 0.13, 0.018).translate(0, 0, -0.075).rotateY(rotY).translate(wx, wy, wz),
        );
        // Timber lintel, sill, jambs, central vertical defense mullion & tiny rain hood
        darkWoodDetailGeos.push(
          new THREE.BoxGeometry(0.145, 0.020, 0.044).translate(0, 0.070, 0.008).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(0.135, 0.018, 0.036).translate(0, -0.068, 0.004).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(0.014, 0.13, 0.034).translate(-0.056, 0, 0.004).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(0.014, 0.13, 0.034).translate(0.056, 0, 0.004).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(0.010, 0.12, 0.032).translate(0, 0, 0.004).rotateY(rotY).translate(wx, wy, wz),
        );
      }
    }
    // Inner courtyard timber room doors & wood framing on all 4 levels
    if (i % 2 === 1) {
      for (let fIdx = 0; fIdx < 4; fIdx++) {
        const wy = 0.22 + fIdx * 0.37;
        const wx = Math.cos(a) * 3.34;
        const wz = Math.sin(a) * 3.34;
        const rotY = -a + Math.PI / 2;
        windowGeos.push(new THREE.BoxGeometry(0.12, 0.20, 0.028).rotateY(rotY).translate(wx, wy, wz));
        darkWoodDetailGeos.push(
          new THREE.BoxGeometry(0.14, 0.018, 0.038).translate(0, 0.10, 0).rotateY(rotY).translate(wx, wy, wz),
        );
      }
    }
  }

  // 4 symmetrical interior timber staircases climbing the 4-story gallery (NW, NE, SW, SE quadrants)
  for (let q = 0; q < 4; q++) {
    const aStart = (q * Math.PI) / 2 + Math.PI / 4;
    for (let floor = 0; floor < 3; floor++) {
      const y0 = 0.12 + floor * 0.37;
      const y1 = y0 + 0.37;
      const a0 = aStart - 0.07;
      const a1 = aStart + 0.07;
      darkWoodDetailGeos.push(
        bar([Math.cos(a0) * 3.16, y0, Math.sin(a0) * 3.16], [Math.cos(a1) * 3.16, y1, Math.sin(a1) * 3.16], 0.09, 0.04),
      );
    }
  }

  // South axial main granite-framed entrance portal (大门 at +Z) with stone jambs, drum piers (门枕石),
  // gilded "承启楼" lintel plaque, iron-strapped double doors & curved tiled gatehouse canopy
  const portalGeos: Batch = [];
  const plaqueGeos: Batch = [];
  portalGeos.push(
    box(0.52, 0.62, 0.36, 0, 0.39, OUTER_R - 0.06),
    box(0.60, 0.08, 0.42, 0, 0.68, OUTER_R - 0.04), // projecting granite lintel header
    // Flanking traditional carved granite drum piers (门枕石)
    cylinder(0.065, 0.072, 0.18, -0.24, 0.08, OUTER_R + 0.16, 10),
    cylinder(0.065, 0.072, 0.18, 0.24, 0.08, OUTER_R + 0.16, 10),
    // Front granite threshold steps
    box(0.76, 0.06, 0.24, 0, 0.11, OUTER_R + 0.18),
    box(0.86, 0.04, 0.34, 0, 0.08, OUTER_R + 0.26),
  );
  plaqueGeos.push(box(0.28, 0.095, 0.032, 0, 0.68, OUTER_R + 0.18)); // "承启楼" stone-framed plaque

  const doorDarkGeos: Batch = [
    box(0.30, 0.46, 0.40, 0, 0.31, OUTER_R - 0.04),
    box(0.018, 0.46, 0.024, 0, 0.31, OUTER_R + 0.165), // central leaf seam
  ];
  // Pitched tiled gatehouse canopy over main portal with ridge bar
  roofOuterGeos.push(
    new THREE.BoxGeometry(0.76, 0.045, 0.36).rotateX(0.24).translate(0, 0.78, OUTER_R + 0.18),
  );
  ridgeGeos.push(box(0.80, 0.042, 0.045, 0, 0.84, OUTER_R + 0.04));

  // Sweeping overhanging annular outer clay-tile roof + dense radial tile ribs (瓦垄)
  const outerRidgeY = 1.98;
  roofOuterGeos.push(annularPitchedRoof(OUTER_R + 0.24, 3.34, 2.74, OUTER_H - 0.04, outerRidgeY, OUTER_H - 0.06, 144));
  ridgeGeos.push(annularWall(3.36, 3.355, 3.32, outerRidgeY - 0.01, outerRidgeY + 0.029, 144));

  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2;
    const pOut: Point = [Math.cos(a) * (OUTER_R + 0.22), OUTER_H - 0.028, Math.sin(a) * (OUTER_R + 0.22)];
    const pMid: Point = [Math.cos(a) * 3.34, outerRidgeY + 0.012, Math.sin(a) * 3.34];
    const pIn: Point = [Math.cos(a) * 2.76, OUTER_H - 0.048, Math.sin(a) * 2.76];
    roofOuterGeos.push(bar(pOut, pMid, 0.011, 0.011), bar(pMid, pIn, 0.011, 0.011));
  }

  add('c02-outer-rammed-earth-wall', earthGeos, rammedEarth, 'structure', [0, 0.15, 0]);
  add('c03-south-granite-portal', portalGeos, stoneFoundation, 'facade', [0, 0.12, 0.35]);
  add('c03-portal-door-recess', doorDarkGeos, darkTimber, 'facade', [0, 0.12, 0.38], 'dark');
  add('c03-portal-plaque', plaqueGeos, plaqueGold, 'facade', [0, 0.15, 0.40], 'accent');
  add('c04-outer-four-story-timber-galleries', innerWoodGeos, timberCorridor, 'facade', [0, 0.32, 0]);
  add('c04-timber-rafters-and-window-frames', darkWoodDetailGeos, darkTimber, 'facade', [0, 0.35, 0]);
  ctx.registerNightGlow(warmWindow, 0xffd28a, 1.05, 0.06);
  add('c04-shutter-and-courtyard-windows', windowGeos, warmWindow, 'facade', [0, 0.25, 0], 'glazing');
  add('c05-outer-annular-tile-roof', roofOuterGeos, clayTile, 'crown', [0, 1.05, 0]);
  add('c05-outer-roof-ridge-and-ribs', ridgeGeos, ridgeGrey, 'crown', [0, 1.12, 0]);

  // ── 3. Ring 2 (2-story, 40 bays) & Ring 3 (1-story, 32 bays) Concentric Inner Rings ──
  const innerRingsWall: Batch = [];
  const innerRingsWood: Batch = [];
  const innerRingsRoof: Batch = [];
  const innerRingsRidge: Batch = [];

  const r2H = 0.82;
  innerRingsWall.push(annularWall(2.44, 2.42, 2.12, 0.08, r2H, 48));
  innerRingsWood.push(
    annularWall(2.14, 2.14, 1.98, 0.44, 0.48, 48),
    annularWall(2.01, 2.01, 1.98, 0.56, 0.585, 48),
  );
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    innerRingsWood.push(
      cylinder(0.015, 0.014, r2H - 0.08, Math.cos(a) * 2.00, 0.08, Math.sin(a) * 2.00, 6),
      bar(
        [Math.cos(a) * 2.52, r2H - 0.055, Math.sin(a) * 2.52],
        [Math.cos(a) * 1.92, r2H - 0.065, Math.sin(a) * 1.92],
        0.013,
        0.016,
      ),
    );
    // Radial roof ribs on Ring 2
    innerRingsRidge.push(
      bar(
        [Math.cos(a) * 2.54, r2H - 0.02, Math.sin(a) * 2.54],
        [Math.cos(a) * 2.26, r2H + 0.23, Math.sin(a) * 2.26],
        0.012,
        0.012,
      ),
      bar(
        [Math.cos(a) * 2.26, r2H + 0.23, Math.sin(a) * 2.26],
        [Math.cos(a) * 1.90, r2H - 0.03, Math.sin(a) * 1.90],
        0.012,
        0.012,
      ),
    );
  }
  innerRingsRoof.push(annularPitchedRoof(2.54, 2.26, 1.90, r2H - 0.03, r2H + 0.22, r2H - 0.04, 48));
  innerRingsRidge.push(annularWall(2.29, 2.27, 2.23, r2H + 0.21, r2H + 0.25, 48));

  const r3H = 0.46;
  innerRingsWall.push(annularWall(1.60, 1.58, 1.32, 0.08, r3H, 40));
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    innerRingsWood.push(cylinder(0.013, 0.013, r3H - 0.08, Math.cos(a) * 1.24, 0.08, Math.sin(a) * 1.24, 6));
    innerRingsRidge.push(
      bar(
        [Math.cos(a) * 1.68, r3H - 0.01, Math.sin(a) * 1.68],
        [Math.cos(a) * 1.44, r3H + 0.17, Math.sin(a) * 1.44],
        0.011,
        0.011,
      ),
      bar(
        [Math.cos(a) * 1.44, r3H + 0.17, Math.sin(a) * 1.44],
        [Math.cos(a) * 1.16, r3H - 0.02, Math.sin(a) * 1.16],
        0.011,
        0.011,
      ),
    );
  }
  innerRingsRoof.push(annularPitchedRoof(1.68, 1.44, 1.16, r3H - 0.02, r3H + 0.16, r3H - 0.03, 40));
  innerRingsRidge.push(annularWall(1.465, 1.45, 1.415, r3H + 0.15, r3H + 0.185, 40));

  // Four cardinal through-passage gateways (穿堂门洞) connecting the concentric courtyard rings
  const axialPassages: Batch = [];
  for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (const rRing of [2.28, 1.46]) {
      axialPassages.push(
        new THREE.BoxGeometry(0.24, 0.34, 0.42)
          .rotateY(ang)
          .translate(Math.sin(ang) * rRing, 0.25, Math.cos(ang) * rRing),
      );
    }
  }

  add('c06-second-and-third-ring-walls', innerRingsWall, rammedEarth, 'structure', [0, 0.35, 0]);
  add('c06-inner-ring-timber-corridors', innerRingsWood, timberCorridor, 'facade', [0, 0.42, 0]);
  add('c06-axial-courtyard-passages', axialPassages, darkTimber, 'facade', [0, 0.36, 0], 'dark');
  add('c07-second-and-third-ring-roofs', innerRingsRoof, clayTile, 'crown', [0, 0.85, 0]);
  add('c07-inner-ring-tile-ribs', innerRingsRidge, ridgeGrey, 'crown', [0, 0.88, 0]);

  // ── 4. Ring 4: Central Ancestral Hall (中心祖堂) with Fujian Swallowtail Upturned Ridge ──
  const hallGeos: Batch = [];
  const hallCols: Batch = [];
  const hallStoneBases: Batch = [];
  const hallRoofGeos: Batch = [];
  const hallRidgeGeos: Batch = [];

  hallGeos.push(
    box(0.94, 0.50, 0.74, 0, 0.20 + 0.25, 0),
  );
  // Two-step granite approach stair descending from ancestral hall plinth rim (avoids coplanar z-fighting at y=0.20)
  hallStoneBases.push(
    box(0.56, 0.06, 0.14, 0, 0.11, 0.72),
    box(0.56, 0.11, 0.14, 0, 0.135, 0.60),
  );
  // Crimson veranda columns with carved granite bases + lattice ancestral screen doors facing south (+Z)
  for (const sx of [-0.42, -0.14, 0.14, 0.42]) {
    hallCols.push(cylinder(0.020, 0.018, 0.475, sx, 0.225, 0.46, 8));
    hallStoneBases.push(cylinder(0.030, 0.028, 0.030, sx, 0.20, 0.46, 8));
  }
  hallCols.push(
    box(0.92, 0.055, 0.055, 0, 0.68, 0.46), // front veranda architrave beam
    box(0.46, 0.36, 0.03, 0, 0.38, 0.38),   // central crimson ancestral doors
  );

  // Authentic pitched tiled hip-gable roof with upturned Fujian swallowtail ridge tips (燕尾脊)
  const hallRidgeY = 0.96;
  hallRoofGeos.push(
    new THREE.BoxGeometry(1.22, 0.048, 0.62).rotateX(0.36).translate(0, 0.78, 0.27),
    new THREE.BoxGeometry(1.22, 0.048, 0.62).rotateX(-0.36).translate(0, 0.78, -0.27),
  );
  hallRidgeGeos.push(
    box(1.24, 0.068, 0.075, 0, hallRidgeY - 0.04, 0),
    // Upturned swallowtail ridge horns at east & west ends
    bar([-0.58, hallRidgeY - 0.03, 0], [-0.74, hallRidgeY + 0.09, 0], 0.042, 0.042),
    bar([0.58, hallRidgeY - 0.03, 0], [0.74, hallRidgeY + 0.09, 0], 0.042, 0.042),
    sphere(0.038, 0, hallRidgeY + 0.02, 0, 8, 6), // central ridge pearl ornament
  );

  add('c08-central-ancestral-hall', hallGeos, darkTimber, 'structure', [0, 0.55, 0]);
  add('c08-ancestral-hall-stone-bases', hallStoneBases, stoneFoundation, 'foundation', [0, 0.45, 0]);
  add('c08-ancestral-hall-veranda', hallCols, crimsonHall, 'facade', [0, 0.58, 0]);
  add('c08-ancestral-hall-tile-roof', hallRoofGeos, clayTile, 'crown', [0, 1.25, 0]);
  add('c08-ancestral-swallowtail-ridge', hallRidgeGeos, ridgeGrey, 'crown', [0, 1.30, 0]);
}
