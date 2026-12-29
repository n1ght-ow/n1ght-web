import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, lathe, semicircularArch, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 32. CHENGQI LOU · FUJIAN TULOU (福建土楼承启楼 · 永定高头)
 * Built 1709 (Kangxi reign), known as the "King of Tulou" (土楼王).
 * Official Yongding / Ministry of Culture & Tourism heritage survey:
 * - Outer circular diameter: ~73.0 m (radius 36.5 m); outer rammed-earth wall height: ~16.4 m (4 stories)
 * - Four concentric architectural rings ("高四层，楼四圈，上上下下四百间"):
 *   1. Outer ring (外环): 4 stories (~16.4 m high, 72 bays), granite cobble flood plinth,
 *      recessed wood-shuttered defense windows with lime-plaster surrounds on floors 3–4 only,
 *      South granite gatehouse with stone drum piers (门枕石), "承启楼" plaque & upper tiled eaves canopy,
 *      East & west small side gates, interior 4-story balustraded timber corridors with 4 symmetric
 *      open timber staircases & exposed roof rafters, sweeping annular clay-tile eaves with radial tile ribs.
 *   2. Second ring (二环): 2 stories (40 bays) grey-brick & timber with 4 cardinal axial gateways
 *      and 4 small gabled gatehouse roofs on the ring ridge.
 *   3. Third ring (三环): 1 story (32 bays) grey-brick & timber with twin historic wells (水井).
 *   4. Center Ancestral Hall (中心祖堂): grey-brick front, "笔花庐" plaque, Fujian upturned ridge.
 * Reality notes for this revision (see artifacts/landmarks/local/fidelity-20261218/chengqi-tulou/audit.md):
 * - South gate "包框墙": three-storey-high dark-red brick-edged lime screen with rose scroll corner
 *   ornaments, ochre 承启楼 plaque read right-to-left, two ink couplets, stepped granite door surround.
 * - Outer corridor's ground floor is divided into 8 trigram sectors by grey-brick arched partition walls.
 * - White lime mortar crests cap the inner ring ridges; red lanterns hang below the outer galleries.
 * Scale: 73 m diameter -> 7.30 world units (UNIT = 0.1 -> 10 m = 1.0 u).
 */
const OUTER_R = 3.65;
const OUTER_H = 1.64;
/** A03 p.173: ground wall thickness 1.5 m, fourth-storey ~0.9 m (1 u = 10 m). */
const WALL_INNER_BOTTOM = 3.50;
const WALL_INNER_TOP = 3.44;
/** A03 p.173: ground-floor inner corridor clear width is 1.65 m (1 u = 10 m). */
const GALLERY_INNER = WALL_INNER_BOTTOM - 0.165;
/** The narrow gallery band that carries the stairs and the trigram partitions. */
const GALLERY_PARTITION_OUTER = 3.505;
const GALLERY_MID = (GALLERY_INNER + GALLERY_PARTITION_OUTER) / 2;
/** A03 p.174: the whole fourth-ring compound (hall + curved front gallery + courtyard) is 33.83 m². */
const HALL_PLAN_SCALE = Math.sqrt(33.83 / (0.94 * 0.74 * 100));
/** South gate clear opening: 3.0 m wide, 4.6 m tall; the upper screen wall continues above it. */
const SOUTH_GATE_HALF_WIDTH = 0.15;
const SOUTH_GATE_HEAD_Y = 0.54;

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

/** Open arc of the same battering annular wall, used where a doorway cuts the ring. */
function annularArc(
  rOutBot: number,
  rOutTop: number,
  rIn: number,
  y0: number,
  y1: number,
  start: number,
  sweep: number,
  segments = 24,
): THREE.BufferGeometry {
  const profile: Plan[] = [
    [rIn, y0],
    [rOutBot, y0],
    [rOutTop, y1],
    [rIn, y1],
    [rIn, y0],
  ];
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
    start,
    sweep,
  );
}

/** Double-sided flat facet helper for the hip-and-gable ancestral hall roof. */
function facetGeometry(tris: [Point, Point, Point][]): THREE.BufferGeometry {
  const coords: number[] = [];
  for (const [a, b, c] of tris) {
    coords.push(...a, ...b, ...c, ...a, ...c, ...b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Zero-based floor index: 2 = third storey (larger bedroom window), 3 = fourth storey (small defense window). */
function windowOpening(floor: number): { halfWidth: number; halfHeight: number } {
  return floor === 2
    ? { halfWidth: 0.066, halfHeight: 0.076 }
    : { halfWidth: 0.048, halfHeight: 0.052 };
}

export function buildChengqiTulou(ctx: ArchitectureBuilderContext) {
  const rammedEarth = stone(ctx, 0xc7a377, 0.90, 0.0, 'sandstone');
  const greyBrick = stone(ctx, 0x8a8a82, 0.92, 0.02, 'masonry');
  const limeMortar = stone(ctx, 0xd8d2c2, 0.94, 0.0, 'plaster');
  const brickRed = stone(ctx, 0x81413b, 0.86, 0.02, 'masonry');
  const scrollRose = stone(ctx, 0xa9746c, 0.82, 0.0, 'plaster');
  const plaqueField = stone(ctx, 0xc6a049, 0.58, 0.12, 'timber');
  const lanternRed = stone(ctx, 0xb3221d, 0.5, 0.03, 'lacquer');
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
  const wellGeos: Batch = [];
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
  const southGateGap = SOUTH_GATE_HALF_WIDTH / 3.58;
  // LatheGeometry measures phi from +Z, so this cut is centred on the south gate.
  const southGateCutStart = southGateGap;
  cobbleGeos.push(
    annularArc(OUTER_R + 0.08, OUTER_R + 0.05, OUTER_R - 0.56, 0.08, 0.18, southGateCutStart, Math.PI * 2 - 2 * southGateGap, 62),
    annularArc(OUTER_R + 0.04, OUTER_R + 0.015, OUTER_R - 0.56, 0.18, 0.27, southGateCutStart, Math.PI * 2 - 2 * southGateGap, 62),
  );
  // Paved central ancestral courtyard dais
  cobbleGeos.push(cylinder(0.92, 0.90, 0.12, 0, 0.08, 0, 32));

  // Two authentic historic circular granite courtyard wells (东/西古井) flanking the inner court
  for (const sx of [-1, 1]) {
    const wx = sx * 1.02;
    const wz = 0.52;
    wellGeos.push(
      cylinder(0.14, 0.15, 0.03, wx, 0.08, wz, 14),
      annularWall(0.105, 0.105, 0.070, 0.11, 0.24, 14).translate(wx, 0, wz),
    );
  }

  add('c01-courtyard-paving-plinth', baseGeos, courtyardStone, 'foundation', [0, -0.42, 0]);
  add('c01-stone-flood-foundation', cobbleGeos, stoneFoundation, 'foundation', [0, -0.30, 0]);
  const wellsMesh = add('c01-twin-historic-courtyard-wells', wellGeos, stoneFoundation, 'foundation', [0, -0.30, 0]);
  if (wellsMesh) wellsMesh.userData.wellCount = 2;

  // ── 2. Ring 1: Outer 4-Story Rammed-Earth Defensive Ring (外环 73 m dia, 72 bays) ──
  const earthGeos: Batch = [];
  const innerWoodGeos: Batch = [];
  const darkWoodDetailGeos: Batch = [];
  const stairGeos: Batch = [];
  const exteriorWindowGeos: Batch = [];
  const courtyardWindowGeos: Batch = [];
  const windowSurroundGeos: Batch = [];
  const roofOuterGeos: Batch = [];
  const ridgeGeos: Batch = [];

  const wallRadius = (y: number) => THREE.MathUtils.lerp(OUTER_R, OUTER_R - 0.12, (y - 0.27) / (OUTER_H - 0.27));
  const wallInnerRadius = (y: number) => {
    const t = THREE.MathUtils.clamp((y - 0.27) / (OUTER_H - 0.27), 0, 1);
    return THREE.MathUtils.lerp(WALL_INNER_BOTTOM, WALL_INNER_TOP, t);
  };
  const windowY = (floor: number) => 0.24 + (floor + 0.45) * 0.34;
  const baysOuter = 72;
  const windowAngles = Array.from({ length: baysOuter / 2 }, (_, i) => i * 4 * Math.PI / baysOuter)
    .filter(a => Math.abs(Math.sin(a) - 1) > 0.05);
  const addEarthCourse = (y0: number, y1: number, segments: number, start = 0, sweep = Math.PI * 2) => {
    // Separate the perpendicular faces so shading is continuous across the stacked earth courses.
    const section = [
      [wallInnerRadius(y0), y0],
      [wallRadius(y0), y0],
      [wallRadius(y1), y1],
      [wallInnerRadius(y1), y1],
      [wallInnerRadius(y0), y0],
    ];
    for (let j = 0; j < section.length - 1; j++) {
      const points = section.slice(j, j + 2).map(([r, y]) => new THREE.Vector2(r, y));
      earthGeos.push(new THREE.LatheGeometry(points, segments, start, sweep));
    }
  };

  // Form continuous earth courses above and below each row of through-wall shutters.
  const upperLevels = [2, 3];
  let courseY = 0.27;
  for (const floor of upperLevels) {
    const wy = windowY(floor);
    const opening = windowOpening(floor);
    const low = wy - opening.halfHeight;
    const high = wy + opening.halfHeight;
    if (floor === 2) {
      // Ground-floor south gate: a real opening through both the cobble plinth and the earth wall.
      addEarthCourse(courseY, SOUTH_GATE_HEAD_Y, 140, southGateCutStart, Math.PI * 2 - 2 * southGateGap);
      addEarthCourse(SOUTH_GATE_HEAD_Y, low, 144);
    } else {
      addEarthCourse(courseY, low, 144);
    }
    const halfAngle = opening.halfWidth / wallRadius(wy);
    const angles = windowAngles.map(a => THREE.MathUtils.euclideanModulo(Math.PI / 2 - a, Math.PI * 2)).sort((a, b) => a - b);
    for (let i = 0; i < angles.length; i++) {
      const start = angles[i] + halfAngle;
      const next = (angles[i + 1] ?? angles[0] + Math.PI * 2) - halfAngle;
      addEarthCourse(low, high, Math.ceil((next - start) * 24), start, next - start);
      for (const edge of [angles[i] - halfAngle, angles[i] + halfAngle]) {
        const radius = (wallRadius(wy) + wallInnerRadius(wy)) / 2;
        earthGeos.push(new THREE.BoxGeometry(0.013, opening.halfHeight * 2, wallRadius(wy) - wallInnerRadius(wy))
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

  // Interior 4-story open balustraded timber corridor galleries (3.335 .. wall inner face)
  for (let floor = 0; floor < 4; floor++) {
    const fy = 0.08 + floor * 0.37;
    // The gallery boards reach the new inner wall face (wall thickness 1.5 -> 0.9 m).
    innerWoodGeos.push(annularWall(wallInnerRadius(fy + 0.044) + 0.012, wallInnerRadius(fy + 0.044) + 0.012, GALLERY_INNER, fy, fy + 0.044, 72));
    if (floor >= 1) {
      // Top & mid balustrade rails instead of a solid band
      innerWoodGeos.push(
        annularWall(GALLERY_INNER + 0.015, GALLERY_INNER + 0.015, GALLERY_INNER - 0.015, fy + 0.135, fy + 0.160, 72),
        annularWall(GALLERY_INNER + 0.012, GALLERY_INNER + 0.012, GALLERY_INNER - 0.012, fy + 0.068, fy + 0.086, 72),
      );
    }
  }

  let exteriorWindowCount = 0;
  for (let i = 0; i < baysOuter; i++) {
    const a = (i / baysOuter) * Math.PI * 2;
    // The four cardinal bays are doorways: the frame column sits at the bay edge so it does not
    // block the south main gate or the two side gates. It stays in the same 5° bay bin.
    const columnA = i % (baysOuter / 4) === 0 ? a + 0.041 : a;
    const cx = Math.cos(columnA) * GALLERY_INNER;
    const cz = Math.sin(columnA) * GALLERY_INNER;
    innerWoodGeos.push(cylinder(0.016, 0.015, OUTER_H - 0.12, cx, 0.08, cz, 6));

    // Vertical wooden balustrade pickets between columns on stories 2-4
    const aMid = ((i + 0.5) / baysOuter) * Math.PI * 2;
    for (let floor = 1; floor < 4; floor++) {
      const fy = 0.08 + floor * 0.37;
      innerWoodGeos.push(box(0.010, 0.115, 0.010, Math.cos(aMid) * (GALLERY_INNER + 0.02), fy + 0.10, Math.sin(aMid) * (GALLERY_INNER + 0.02)));
    }

    // Exposed radial ceiling rafters (檐椽) & corbel beams projecting under BOTH outer and inner roof eaves!
    const pOut: Point = [Math.cos(a) * (OUTER_R + 0.18), OUTER_H - 0.075, Math.sin(a) * (OUTER_R + 0.18)];
    const pMid: Point = [Math.cos(a) * 3.36, OUTER_H - 0.015, Math.sin(a) * 3.36];
    const pIn: Point = [Math.cos(a) * 2.76, OUTER_H - 0.095, Math.sin(a) * 2.76];
    darkWoodDetailGeos.push(
      bar(pOut, pMid, 0.016, 0.020),
      bar(pMid, pIn, 0.016, 0.020),
    );

    // Authentic exterior defensive windows ONLY on 3rd & 4th floors with dark timber frame,
    // white lime-plaster surrounds, iron mullion & tiny rain hood. The 3rd-storey openings are larger.
    if (i % 2 === 0 && Math.abs(Math.sin(a) - 1) > 0.05) {
      for (const fIdx of upperLevels) {
        const opening = windowOpening(fIdx);
        const halfW = opening.halfWidth;
        const halfH = opening.halfHeight;
        const wy = windowY(fIdx);
        const wr = wallRadius(wy) - 0.017;
        const wx = Math.cos(a) * wr;
        const wz = Math.sin(a) * wr;
        const rotY = -a + Math.PI / 2;
        exteriorWindowGeos.push(
          new THREE.BoxGeometry(halfW * 2, halfH * 2, 0.018).translate(0, 0, -0.075).rotateY(rotY).translate(wx, wy, wz),
        );
        // Timber lintel, sill, jambs, central vertical defense mullion & tiny rain hood
        darkWoodDetailGeos.push(
          new THREE.BoxGeometry(halfW * 2 + 0.035, 0.020, 0.044).translate(0, halfH + 0.008, 0.008).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(halfW * 2 + 0.025, 0.018, 0.036).translate(0, -halfH - 0.006, 0.004).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(0.014, halfH * 2, 0.034).translate(-(halfW + 0.005), 0, 0.004).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(0.014, halfH * 2, 0.034).translate(halfW + 0.005, 0, 0.004).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(0.010, halfH * 2 - 0.01, 0.032).translate(0, 0, 0.004).rotateY(rotY).translate(wx, wy, wz),
        );
        // The literature records a white lime-plaster rim around every exterior window opening.
        const outerW = halfW + 0.024;
        const outerH = halfH + 0.024;
        const rim = 0.016;
        windowSurroundGeos.push(
          new THREE.BoxGeometry(outerW * 2, rim, 0.018).translate(0, outerH - rim / 2, 0.002).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(outerW * 2, rim, 0.018).translate(0, -(outerH - rim / 2), 0.002).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(rim, outerH * 2, 0.018).translate(-(outerW - rim / 2), 0, 0.002).rotateY(rotY).translate(wx, wy, wz),
          new THREE.BoxGeometry(rim, outerH * 2, 0.018).translate(outerW - rim / 2, 0, 0.002).rotateY(rotY).translate(wx, wy, wz),
        );
        exteriorWindowCount++;
      }
    }
    // Inner courtyard timber room doors & wood framing on all 4 levels
    if (i % 2 === 1) {
      for (let fIdx = 0; fIdx < 4; fIdx++) {
        const wy = 0.22 + fIdx * 0.37;
        const courtyardFace = wallInnerRadius(wy) - 0.019;
        const wx = Math.cos(a) * courtyardFace;
        const wz = Math.sin(a) * courtyardFace;
        const rotY = -a + Math.PI / 2;
        courtyardWindowGeos.push(new THREE.BoxGeometry(0.12, 0.20, 0.028).rotateY(rotY).translate(wx, wy, wz));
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
      stairGeos.push(
        bar([Math.cos(a0) * GALLERY_MID, y0, Math.sin(a0) * GALLERY_MID], [Math.cos(a1) * GALLERY_MID, y1, Math.sin(a1) * GALLERY_MID], 0.09, 0.04),
      );
    }
  }

  // ── South axial main gate: the three-storey-high "包框墙" screen wall ──
  // Reference photos (audit refs 01/03/04): dark-red brick border, pink-white lime field with rose
  // scroll corners, ochre "承启楼" plaque read right-to-left, white ink couplets, stepped granite
  // door surround, drum piers (门枕石) and flood steps. The old flat grey portal block is gone.
  const portalGeos: Batch = [];
  const doorDarkGeos: Batch = [];
  const baokuangBrickGeos: Batch = [];
  const baokuangPlasterGeos: Batch = [];
  const plaqueFrameGeos: Batch = [];
  const plaqueFieldGeos: Batch = [];
  const plaqueCharGeos: Batch = [];
  const coupletPaperGeos: Batch = [];
  const coupletInkGeos: Batch = [];
  const scrollGeos: Batch = [];
  const subPlaqueFrameGeos: Batch = [];
  const subPlaqueFieldGeos: Batch = [];

  const gateFaceR = (y: number, offset = 0) => wallRadius(y) + offset;
  const gateBand = (
    y0: number,
    y1: number,
    offset: number,
    phiStart: number,
    phiLength: number,
    thick = 0.012,
    segments = 24,
  ) => {
    // Lathe phi=0 is +Z (south), so the gate screen is a sector-curved band that follows the wall batter.
    const profile: Plan[] = [
      [gateFaceR(y0, offset) - thick, y0],
      [gateFaceR(y0, offset), y0],
      [gateFaceR(y1, offset), y1],
      [gateFaceR(y1, offset) - thick, y1],
      [gateFaceR(y0, offset) - thick, y0],
    ];
    return new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      segments,
      phiStart,
      phiLength,
    );
  };

  // Three-storey screen: y 0.10..1.32 (12.2 m), about three bays wide (≈9.2 m).
  // Leave the real door opening open in the brick frame too (photo 10 / E-gate-front-close).
  baokuangBrickGeos.push(
    gateBand(0.60, 1.32, 0.018, -0.127, 0.254, 0.015, 32),
    gateBand(0.10, 0.60, 0.018, 0.052, 0.075, 0.015, 12),
    gateBand(0.10, 0.60, 0.018, -0.127, 0.075, 0.015, 12),
  );
  // Pink-white lime field: upper band + two side bands left open around the stone doorway.
  baokuangPlasterGeos.push(
    gateBand(0.60, 1.25, 0.028, -0.115, 0.230, 0.010, 32),
    gateBand(0.15, 0.60, 0.028, 0.052, 0.063, 0.010, 12),
    gateBand(0.15, 0.60, 0.028, -0.115, 0.063, 0.010, 12),
  );

  // Ochre "承启楼" plaque (right-to-left) inside a dark-red nested frame.
  const plaqueY = 1.085;
  const plaqueZ = gateFaceR(plaqueY, 0.042);
  plaqueFrameGeos.push(box(0.40, 0.165, 0.030, 0, plaqueY, plaqueZ));
  plaqueFieldGeos.push(box(0.33, 0.105, 0.022, 0, plaqueY, plaqueZ + 0.019));
  for (let i = 0; i < 3; i++) {
    // +X is the viewer's right when facing the south gate: 承 · 启 · 楼 in right-to-left order.
    plaqueCharGeos.push(box(0.052, 0.078, 0.012, 0.092 - i * 0.092, plaqueY, plaqueZ + 0.036));
  }

  // Secondary framed panel below the name plaque (visible in reference photo 04).
  const subY = 0.925;
  const subZ = gateFaceR(subY, 0.042);
  subPlaqueFrameGeos.push(box(0.26, 0.085, 0.026, 0, subY, subZ));
  subPlaqueFieldGeos.push(box(0.20, 0.048, 0.018, 0, subY, subZ + 0.016));

  // Vertical couplets: viewer-right (+X) is the upper line 承前祖德勤和俭.
  const coupletY = 0.43;
  const coupletZ = gateFaceR(coupletY, 0.048);
  for (const sx of [-1, 1]) {
    const cx = sx * 0.292;
    coupletPaperGeos.push(box(0.070, 0.46, 0.014, cx, coupletY, coupletZ));
    // A01 / A06: each couplet is seven characters (14 glyphs in total).
    for (let k = 0; k < 7; k++) {
      coupletInkGeos.push(box(0.036, 0.034, 0.008, cx, coupletY + 0.186 - k * 0.062, coupletZ + 0.010));
    }
  }

  // Symmetric rose-painted scroll ornaments in the two top corners of the lime field.
  for (const sx of [-1, 1]) {
    const cy = 1.175;
    const cx = sx * 0.315;
    const scrollZ = (x: number, y: number) => {
      const rScroll = gateFaceR(y, 0.033);
      return Math.sqrt(Math.max(0, rScroll * rScroll - x * x));
    };
    let prev: Point | null = null;
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      const ang = Math.PI * 0.45 + t * Math.PI * 1.6;
      const rad = 0.041 * (1 - 0.58 * t);
      const px = cx + sx * Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      const pt: Point = [px, py, scrollZ(px, py)];
      if (prev) scrollGeos.push(bar(prev, pt, 0.011, 0.010));
      prev = pt;
    }
    const startX = cx - sx * 0.03;
    const endX = cx - sx * 0.10;
    const startY = cy - 0.005;
    const endY = cy + 0.02;
    scrollGeos.push(bar(
      [startX, startY, scrollZ(startX, startY)],
      [endX, endY, scrollZ(endX, endY)],
      0.013,
      0.010,
    ));
  }

  // Stepped granite door surround + threshold, jambs, two-step lintel, drum piers and flood steps.
  portalGeos.push(
    box(0.072, 0.50, 0.12, -0.186, 0.30, 3.675),
    box(0.072, 0.50, 0.12, 0.186, 0.30, 3.675),
    box(0.53, 0.07, 0.14, 0, 0.585, 3.675),
    box(0.44, 0.05, 0.11, 0, 0.645, 3.675),
    cylinder(0.065, 0.072, 0.18, -0.255, 0.08, 3.79, 10),
    cylinder(0.065, 0.072, 0.18, 0.255, 0.08, 3.79, 10),
    box(0.76, 0.06, 0.26, 0, 0.11, 3.82),
    box(0.90, 0.045, 0.34, 0, 0.077, 3.85),
    // Door reveal through the 1.5 m earth wall and the cobble plinth (photo 10).
    box(0.028, 0.27, 0.21, -0.158, 0.405, 3.565),
    box(0.028, 0.27, 0.21, 0.158, 0.405, 3.565),
    box(0.028, 0.19, 0.64, -0.158, 0.175, 3.41),
    box(0.028, 0.19, 0.64, 0.158, 0.175, 3.41),
    box(0.30, 0.04, 0.23, 0, 0.56, 3.56),
  );
  // Two timber leaves swung inward (reference photo 10); the passage itself stays clear.
  for (const sx of [-1, 1]) {
    const hingeX = sx * SOUTH_GATE_HALF_WIDTH;
    doorDarkGeos.push(
      new THREE.BoxGeometry(0.135, 0.44, 0.022).translate(-sx * 0.0675, 0, 0).rotateY(-sx * 1.15).translate(hingeX, 0.30, 3.60),
      new THREE.BoxGeometry(0.098, 0.020, 0.028).translate(-sx * 0.0675, 0.10, 0).rotateY(-sx * 1.15).translate(hingeX, 0.30, 3.60),
    );
  }

  // East & west small side gates ("南侧开大门，东西面各开一个小门" — 福建土楼博物馆).
  const sideGateStone: { east: Batch; west: Batch } = { east: [], west: [] };
  const sideGateDoors: Batch = [];
  const sideGateCanopies: Batch = [];
  const sideGateCouplets: Batch = [];
  const makeSideGate = (side: 1 | -1) => {
    const rotY = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    const finish = (geo: THREE.BufferGeometry) => geo.rotateY(rotY);
    const stone: Batch = [
      box(0.055, 0.43, 0.13, -0.128, 0.275, 3.675),
      box(0.055, 0.43, 0.13, 0.128, 0.275, 3.675),
      box(0.35, 0.06, 0.14, 0, 0.515, 3.675),
      box(0.48, 0.045, 0.22, 0, 0.078, 3.745),
    ].map(finish);
    const leaf = [box(0.225, 0.40, 0.08, 0, 0.28, 3.635)].map(finish);
    const canopy: Batch = [
      new THREE.BoxGeometry(0.42, 0.024, 0.14).rotateX(0.30).translate(0, 0.60, 3.705),
      new THREE.BoxGeometry(0.42, 0.024, 0.14).rotateX(-0.30).translate(0, 0.60, 3.615),
      box(0.44, 0.034, 0.045, 0, 0.625, 3.66),
    ].map(finish);
    const couplets: Batch = [
      box(0.028, 0.22, 0.012, -0.095, 0.33, 3.682),
      box(0.028, 0.22, 0.012, 0.095, 0.33, 3.682),
    ].map(finish);
    if (side === 1) {
      sideGateStone.east.push(...stone);
    } else {
      sideGateStone.west.push(...stone);
    }
    sideGateDoors.push(...leaf);
    sideGateCanopies.push(...canopy);
    sideGateCouplets.push(...couplets);
  };
  makeSideGate(1);
  makeSideGate(-1);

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

  const earthMesh = add('c02-outer-rammed-earth-wall', earthGeos, rammedEarth, 'structure', [0, 0.15, 0]);
  if (earthMesh) {
    earthMesh.userData.wallThicknessBottom = OUTER_R - WALL_INNER_BOTTOM;
    earthMesh.userData.wallThicknessTop = OUTER_R - 0.12 - WALL_INNER_TOP;
  }
  const portalMesh = add('c03-south-granite-portal', portalGeos, stoneFoundation, 'facade', [0, 0.12, 0.35]);
  if (portalMesh) portalMesh.userData.doorDrumPiers = 2;
  const gateDoorMesh = add('c03-portal-door-recess', doorDarkGeos, darkTimber, 'facade', [0, 0.12, 0.38], 'dark');
  if (gateDoorMesh) {
    gateDoorMesh.userData.doorLeafCount = 2;
    gateDoorMesh.userData.doorClearWidth = SOUTH_GATE_HALF_WIDTH * 2;
    gateDoorMesh.userData.passageThroughWall = true;
  }
  add('c03-south-gate-baokuang-frame', baokuangBrickGeos, brickRed, 'facade', [0, 0.15, 0.33]);
  add('c03-south-gate-baokuang-plaster', baokuangPlasterGeos, limeMortar, 'facade', [0, 0.15, 0.33]);
  add('c03-south-gate-plaque-frame', plaqueFrameGeos, brickRed, 'facade', [0, 0.16, 0.37], 'accent');
  const plaqueFieldMesh = add('c03-south-gate-plaque-field', plaqueFieldGeos, plaqueField, 'facade', [0, 0.16, 0.37], 'accent');
  if (plaqueFieldMesh) {
    plaqueFieldMesh.userData.plaqueText = '承启楼';
    plaqueFieldMesh.userData.readingDirection = 'right-to-left';
    plaqueFieldMesh.userData.glyphCount = 3;
  }
  add('c03-south-gate-plaque-characters', plaqueCharGeos, darkTimber, 'facade', [0, 0.16, 0.38], 'dark');
  add('c03-south-gate-sub-plaque-frame', subPlaqueFrameGeos, brickRed, 'facade', [0, 0.16, 0.36], 'accent');
  add('c03-south-gate-sub-plaque-field', subPlaqueFieldGeos, limeMortar, 'facade', [0, 0.16, 0.36]);
  const coupletPaperMesh = add('c03-south-gate-couplet-papers', coupletPaperGeos, limeMortar, 'facade', [0, 0.16, 0.38]);
  if (coupletPaperMesh) {
    coupletPaperMesh.userData.rightText = '承前祖德勤和俭';
    coupletPaperMesh.userData.leftText = '启后孙谋读与耕';
    coupletPaperMesh.userData.rightSide = 'east(+X)';
  }
  const coupletInkMesh = add('c03-south-gate-couplet-ink', coupletInkGeos, darkTimber, 'facade', [0, 0.16, 0.39], 'dark');
  if (coupletInkMesh) {
    coupletInkMesh.userData.glyphCount = 14;
    coupletInkMesh.userData.glyphsPerCouplet = 7;
  }
  add('c03-south-gate-scroll-ornaments', scrollGeos, scrollRose, 'facade', [0, 0.16, 0.39]);
  add('c03-east-side-gate', sideGateStone.east, stoneFoundation, 'facade', [0.2, 0.12, 0]);
  add('c03-west-side-gate', sideGateStone.west, stoneFoundation, 'facade', [-0.2, 0.12, 0]);
  add('c03-side-gate-doors', sideGateDoors, timberCorridor, 'facade', [0, 0.12, 0]);
  const sideGateCanopyMesh = add('c03-side-gate-tile-canopies', sideGateCanopies, clayTile, 'crown', [0, 0.22, 0]);
  if (sideGateCanopyMesh) sideGateCanopyMesh.userData.sideGateCount = 2;
  add('c03-side-gate-couplets', sideGateCouplets, limeMortar, 'facade', [0, 0.12, 0]);

  const galleryMesh = add('c04-outer-four-story-timber-galleries', innerWoodGeos, timberCorridor, 'facade', [0, 0.32, 0]);
  if (galleryMesh) {
    galleryMesh.userData.outerBayCount = 72;
    galleryMesh.userData.galleryStoreys = 4;
    galleryMesh.userData.galleryInnerRadius = GALLERY_INNER;
    galleryMesh.userData.corridorClearWidthGroundM = 1.65;
  }
  add('c04-timber-rafters-and-window-frames', darkWoodDetailGeos, darkTimber, 'facade', [0, 0.35, 0]);
  const stairMesh = add('c04-four-symmetric-timber-staircases', stairGeos, darkTimber, 'facade', [0, 0.35, 0]);
  if (stairMesh) stairMesh.userData.stairCount = 4;

  const windowStoreys = upperLevels.map((floor) => floor + 1);
  const exteriorWindowMesh = add('c04-exterior-defensive-windows', exteriorWindowGeos, warmWindow, 'facade', [0, 0.25, 0], 'glazing');
  if (exteriorWindowMesh) {
    exteriorWindowMesh.userData.windowCount = exteriorWindowCount;
    exteriorWindowMesh.userData.windowsPerStorey = exteriorWindowCount / windowStoreys.length;
    exteriorWindowMesh.userData.windowStoreys = windowStoreys;
  }
  add('c04-courtyard-doors-and-windows', courtyardWindowGeos, warmWindow, 'facade', [0, 0.25, 0], 'glazing');
  const windowSurroundMesh = add('c04-lime-window-surrounds', windowSurroundGeos, limeMortar, 'facade', [0, 0.25, 0]);
  if (windowSurroundMesh) windowSurroundMesh.userData.surroundCount = exteriorWindowCount;
  ctx.registerNightGlow(warmWindow, 0xffd28a, 1.05, 0.06);
  add('c05-outer-annular-tile-roof', roofOuterGeos, clayTile, 'crown', [0, 1.05, 0]);
  add('c05-outer-roof-ridge-and-ribs', ridgeGeos, ridgeGrey, 'crown', [0, 1.12, 0]);

  // ── 3. Ring 2 (2-story, 40 bays) & Ring 3 (1-story, 32 bays) Grey-Brick Inner Rings ──
  const innerRingsWall: Batch = [];
  const innerRingsWood: Batch = [];
  const innerRingsRoof: Batch = [];
  const innerRingsRibs: Batch = [];
  const innerRingsLime: Batch = [];
  const innerRingDoorGeos: Batch = [];

  // Four cardinal 穿堂门 are real openings through the brick rings, not painted dark panels.
  const ringDoorCenters = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
  const ringDoorHalfWidth = 0.12;
  const ringDoorTop = 0.42;
  const cutRingWall = (
    rOutBot: number,
    rOutTop: number,
    rIn: number,
    y0: number,
    y1: number,
    segments: number,
  ) => {
    const midR = (rOutBot + rIn) / 2;
    const halfAngle = Math.asin(ringDoorHalfWidth / midR);
    const headerOut = rOutBot + ((rOutTop - rOutBot) * (ringDoorTop - y0)) / (y1 - y0);
    for (let i = 0; i < ringDoorCenters.length; i++) {
      const center = ringDoorCenters[i];
      const next = ringDoorCenters[(i + 1) % ringDoorCenters.length] + (i === ringDoorCenters.length - 1 ? Math.PI * 2 : 0);
      const start = center + halfAngle;
      const end = next - halfAngle;
      const arcSegs = Math.max(2, Math.round((segments * (end - start)) / (Math.PI * 2)));
      innerRingsWall.push(annularArc(rOutBot, rOutTop, rIn, y0, y1, start, end - start, arcSegs));
      // Header over the doorway itself, between the two full-height wall arcs.
      innerRingsWall.push(annularArc(headerOut, rOutTop, rIn, ringDoorTop, y1, center - halfAngle, halfAngle * 2, 2));
      // Brick jamb reveals close the cut ends of each arc and show the wall's real thickness.
      for (const phiEdge of [center - halfAngle, center + halfAngle]) {
        const edge = Math.PI / 2 - phiEdge; // lathe phi -> azimuth from +X
        innerRingsWall.push(
          new THREE.BoxGeometry(rOutBot - rIn + 0.02, y1 - y0, 0.02)
            .translate(midR, (y0 + y1) / 2, 0)
            .rotateY(-edge),
        );
      }
    }
  };

  const r2H = 0.82;
  cutRingWall(2.44, 2.42, 2.12, 0.08, r2H, 48);
  innerRingsWood.push(
    annularWall(2.14, 2.14, 1.98, 0.44, 0.48, 48),
    annularWall(2.01, 2.01, 1.98, 0.56, 0.585, 48),
  );
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const columnA = i % 10 === 0 ? a + 0.0716 : a; // move the axis column to the 穿堂门 edge
    innerRingsWood.push(
      cylinder(0.015, 0.014, r2H - 0.08, Math.cos(columnA) * 2.00, 0.08, Math.sin(columnA) * 2.00, 6),
      bar(
        [Math.cos(a) * 2.52, r2H - 0.055, Math.sin(a) * 2.52],
        [Math.cos(a) * 1.92, r2H - 0.065, Math.sin(a) * 1.92],
        0.013,
        0.016,
      ),
    );
    // Radial roof ribs on Ring 2
    innerRingsRibs.push(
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
  // White lime mortar crest along the ring ridge (widely visible in reference photo 07).
  innerRingsLime.push(annularWall(2.29, 2.27, 2.23, r2H + 0.21, r2H + 0.25, 48));

  const r3H = 0.46;
  cutRingWall(1.60, 1.58, 1.32, 0.08, r3H, 40);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const columnA = i % 8 === 0 ? a + 0.0974 : a; // move the axis column to the 穿堂门 edge
    innerRingsWood.push(cylinder(0.013, 0.013, r3H - 0.08, Math.cos(columnA) * 1.24, 0.08, Math.sin(columnA) * 1.24, 6));
    innerRingsRibs.push(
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
  innerRingsLime.push(annularWall(1.465, 1.45, 1.415, r3H + 0.15, r3H + 0.185, 40));

  // Repeat timber door leaves at the 40 / 32 bays of both inner rings (outer face); four axial
  // gateways (穿堂门) at the cardinal directions are left open.
  const addInnerRingDoors = (bays: number, radius: number) => {
    for (let i = 0; i < bays; i++) {
      if (i % (bays / 4) === 0) continue;
      const a = (i / bays) * Math.PI * 2;
      const rotY = Math.PI / 2 - a;
      innerRingDoorGeos.push(
        new THREE.BoxGeometry(0.14, 0.25, 0.026)
          .rotateY(rotY)
          .translate(Math.cos(a) * radius, 0.215, Math.sin(a) * radius),
      );
    }
  };
  addInnerRingDoors(40, 2.452);
  addInnerRingDoors(32, 1.612);

  // Four cardinal through-passage gateways (穿堂门洞) connecting the concentric courtyard rings
  const axialPassages: Batch = [];
  for (const ang of ringDoorCenters) {
    for (const [rIn, rOut] of [[2.12, 2.44], [1.32, 1.60]] as const) {
      const midR = (rIn + rOut) / 2;
      const depth = rOut - rIn + 0.05;
      const orient = (geo: THREE.BufferGeometry) =>
        geo.rotateY(Math.PI / 2 - ang).translate(Math.cos(ang) * midR, 0, Math.sin(ang) * midR);
      axialPassages.push(
        orient(new THREE.BoxGeometry(0.28, 0.036, depth).translate(0, ringDoorTop + 0.016, 0)),
        orient(new THREE.BoxGeometry(0.26, 0.018, depth - 0.04).translate(0, 0.085, 0)),
      );
    }
  }

  // Four small gabled gatehouse roofs above the Ring 2 axial passages (visible in reference photo 07).
  const gatehouseRoofGeos: Batch = [];
  for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (const side of [-1, 1]) {
      gatehouseRoofGeos.push(
        new THREE.BoxGeometry(0.26, 0.024, 0.58)
          .rotateZ(-side * 0.58)
          .translate(side * 0.105, 1.06, 2.22)
          .rotateY(ang),
      );
    }
    gatehouseRoofGeos.push(
      new THREE.BoxGeometry(0.05, 0.035, 0.64).translate(0, 1.135, 2.22).rotateY(ang),
    );
  }

  // 8 trigram-boundary grey-brick partition walls with semicircular archways on the outer ring's
  // ground-floor inner corridor ("外环卦与卦之间的分界线最为明显，底层的内通廊以开有拱门的青砖墙相隔").
  const partitionGeos: Batch = [];
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    const r0 = GALLERY_INNER;
    const r1 = GALLERY_PARTITION_OUTER;
    const y0 = 0.08;
    const y1 = 0.45;
    const outer = new THREE.Shape();
    outer.moveTo(r0, y0);
    outer.lineTo(r1, y0);
    outer.lineTo(r1, y1);
    outer.lineTo(r0, y1);
    outer.closePath();
    const arch = semicircularArch(0.12, 0.17, y0 + 0.008, GALLERY_MID, 10);
    const hole = new THREE.Path();
    arch.forEach(([px, py], idx) => (idx === 0 ? hole.moveTo(px, py) : hole.lineTo(px, py)));
    hole.closePath();
    outer.holes.push(hole);
    partitionGeos.push(
      new THREE.ExtrudeGeometry(outer, { depth: 0.045, bevelEnabled: false })
        .translate(0, 0, -0.0225)
        .rotateY(-a),
    );
  }

  const innerWallMesh = add('c06-second-and-third-ring-walls', innerRingsWall, greyBrick, 'structure', [0, 0.35, 0]);
  if (innerWallMesh) {
    innerWallMesh.userData.secondRingBays = 40;
    innerWallMesh.userData.thirdRingBays = 32;
    innerWallMesh.userData.secondRingStoreys = 2;
    innerWallMesh.userData.thirdRingStoreys = 1;
  }
  const innerDoorMesh = add('c06-inner-ring-timber-doors', innerRingDoorGeos, timberCorridor, 'facade', [0, 0.42, 0]);
  if (innerDoorMesh) {
    innerDoorMesh.userData.doorCount = 64;
    innerDoorMesh.userData.secondRingDoors = 36;
    innerDoorMesh.userData.thirdRingDoors = 28;
  }
  add('c06-inner-ring-timber-corridors', innerRingsWood, timberCorridor, 'facade', [0, 0.42, 0]);
  const axialPassageMesh = add('c06-axial-courtyard-passages', axialPassages, darkTimber, 'facade', [0, 0.36, 0], 'dark');
  if (axialPassageMesh) axialPassageMesh.userData.axialPassageCount = 4;
  add('c07-second-and-third-ring-roofs', innerRingsRoof, clayTile, 'crown', [0, 0.85, 0]);
  add('c07-inner-ring-tile-ribs', innerRingsRibs, ridgeGrey, 'crown', [0, 0.88, 0]);
  add('c07-limewashed-ring-ridge-crests', innerRingsLime, limeMortar, 'crown', [0, 0.89, 0]);
  const gatehouseMesh = add('c07-axis-gatehouse-roofs', gatehouseRoofGeos, clayTile, 'crown', [0, 0.92, 0]);
  if (gatehouseMesh) gatehouseMesh.userData.gatehouseCount = 4;
  const partitionMesh = add('c04-trigram-arched-brick-partitions', partitionGeos, greyBrick, 'facade', [0, 0.22, 0]);
  if (partitionMesh) {
    partitionMesh.userData.partitionCount = 8;
    partitionMesh.userData.archOpeningWidth = 0.12;
  }

  // ── 4. Ring 4: Central Ancestral Hall (中心祖堂) with grey-brick front & upturned swallowtail ridge ──
  const hallGeos: Batch = [];
  const hallCols: Batch = [];
  const hallStoneBases: Batch = [];
  const hallRoofGeos: Batch = [];
  const hallRidgeGeos: Batch = [];
  const hallBrickGeos: Batch = [];
  const hallPanelGeos: Batch = [];
  const hallPlaqueFieldGeos: Batch = [];
  const hallPlaqueCharGeos: Batch = [];

  hallGeos.push(
    box(0.94, 0.50, 0.74, 0, 0.20 + 0.25, 0),
  );
  // Grey-brick front screen wall behind the crimson veranda posts (reference photo 08).
  hallBrickGeos.push(
    box(0.30, 0.50, 0.035, -0.32, 0.45, 0.386),
    box(0.30, 0.50, 0.035, 0.32, 0.45, 0.386),
    box(0.34, 0.10, 0.035, 0, 0.65, 0.386),
  );
  // Pale framed ceramic relief panels either side of the doorway.
  hallPanelGeos.push(
    box(0.15, 0.25, 0.018, -0.32, 0.47, 0.410),
    box(0.15, 0.25, 0.018, 0.32, 0.47, 0.410),
  );
  // White plaque "笔花庐" (written right-to-left) above the doorway.
  hallPlaqueFieldGeos.push(box(0.36, 0.085, 0.024, 0, 0.635, 0.430));
  for (let i = 0; i < 3; i++) {
    hallPlaqueCharGeos.push(box(0.048, 0.062, 0.012, 0.086 - i * 0.086, 0.635, 0.448));
  }
  // Two-step granite approach stair descending from the ancestral hall plinth rim;
  // the upper step meets the veranda floor instead of coplanar z-fighting at y=0.20.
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
  // 歇山顶 (A03 p.174; photo 07): a shorter upper gable roof over a four-sided hipped skirt,
  // with vertical 山花 triangles above the east and west hip ends.
  const roofR = hallRidgeY;
  const roofS = 0.775;
  const roofE = 0.665;
  const roofHalfW = 0.61;
  const gableHalfW = 0.44;
  const shoulderZ = 0.5;
  const eaveZ = 0.56;
  const hallRoofTris: [Point, Point, Point][] = [];
  for (const sz of [-1, 1]) {
    hallRoofTris.push(
      [[-gableHalfW, roofR, 0], [gableHalfW, roofR, 0], [gableHalfW, roofS, sz * shoulderZ]],
      [[-gableHalfW, roofR, 0], [gableHalfW, roofS, sz * shoulderZ], [-gableHalfW, roofS, sz * shoulderZ]],
      [[-gableHalfW, roofS, sz * shoulderZ], [gableHalfW, roofS, sz * shoulderZ], [roofHalfW, roofE, sz * eaveZ]],
      [[-gableHalfW, roofS, sz * shoulderZ], [roofHalfW, roofE, sz * eaveZ], [-roofHalfW, roofE, sz * eaveZ]],
    );
  }
  for (const sx of [-1, 1]) {
    const gx = sx * gableHalfW;
    hallRoofTris.push(
      [[gx, roofR, 0], [gx, roofS, shoulderZ], [gx, roofS, -shoulderZ]],
      [[gx, roofS, -shoulderZ], [gx, roofS, shoulderZ], [sx * roofHalfW, roofE, eaveZ]],
      [[gx, roofS, -shoulderZ], [sx * roofHalfW, roofE, eaveZ], [sx * roofHalfW, roofE, -eaveZ]],
    );
  }
  hallRoofGeos.push(
    facetGeometry(hallRoofTris),
    box(roofHalfW * 2, 0.024, 0.028, 0, roofE - 0.006, eaveZ - 0.012),
    box(roofHalfW * 2, 0.024, 0.028, 0, roofE - 0.006, -eaveZ + 0.012),
    box(0.028, 0.024, eaveZ * 2 - 0.024, roofHalfW - 0.012, roofE - 0.006, 0),
    box(0.028, 0.024, eaveZ * 2 - 0.024, -roofHalfW + 0.012, roofE - 0.006, 0),
  );
  hallRidgeGeos.push(
    box(0.90, 0.068, 0.075, 0, hallRidgeY - 0.04, 0),
    // Upturned swallowtail ridge horns at east & west ends
    bar([-0.45, hallRidgeY - 0.03, 0], [-0.74, hallRidgeY + 0.09, 0], 0.042, 0.042),
    bar([0.45, hallRidgeY - 0.03, 0], [0.74, hallRidgeY + 0.09, 0], 0.042, 0.042),
    sphere(0.038, 0, hallRidgeY + 0.02, 0, 8, 6), // central ridge pearl ornament
  );

  // A03 p.174: 第四环祖堂（厅堂 + 正面两侧弧形回廊 + 中天井）总占地 33.83 m²；
  // 现主厅盒 9.4×7.4 m=69.56 m² 超总占地。整体平面绕圆心缩至 33.83 m²，y 不变（高度问题另见 :77 defer）。
  for (const geos of [hallGeos, hallBrickGeos, hallPanelGeos, hallPlaqueFieldGeos, hallPlaqueCharGeos, hallCols, hallStoneBases, hallRoofGeos, hallRidgeGeos]) {
    for (const geo of geos) geo.scale(HALL_PLAN_SCALE, 1, HALL_PLAN_SCALE);
  }

  const hallMainMesh = add('c08-central-ancestral-hall', hallGeos, darkTimber, 'structure', [0, 0.55, 0]);
  if (hallMainMesh) {
    hallMainMesh.userData.planScale = HALL_PLAN_SCALE;
    hallMainMesh.userData.footprintM2 = 33.83;
  }
  add('c08-ancestral-hall-brick-facade', hallBrickGeos, greyBrick, 'facade', [0, 0.55, 0]);
  add('c08-ancestral-hall-ceramic-panels', hallPanelGeos, limeMortar, 'facade', [0, 0.56, 0]);
  const hallPlaqueMesh = add('c08-ancestral-hall-plaque', hallPlaqueFieldGeos, limeMortar, 'facade', [0, 0.58, 0]);
  if (hallPlaqueMesh) {
    hallPlaqueMesh.userData.plaqueText = '笔花庐';
    hallPlaqueMesh.userData.readingDirection = 'right-to-left';
    hallPlaqueMesh.userData.glyphCount = 3;
  }
  add('c08-ancestral-hall-plaque-characters', hallPlaqueCharGeos, darkTimber, 'facade', [0, 0.58, 0], 'dark');
  add('c08-ancestral-hall-veranda', hallCols, crimsonHall, 'facade', [0, 0.58, 0]);
  add('c08-ancestral-hall-stone-bases', hallStoneBases, stoneFoundation, 'foundation', [0, 0.45, 0]);
  add('c08-ancestral-hall-tile-roof', hallRoofGeos, clayTile, 'crown', [0, 1.25, 0]);
  add('c08-ancestral-swallowtail-ridge', hallRidgeGeos, ridgeGrey, 'crown', [0, 1.30, 0]);

  // ── 5. Hanging red lanterns (visible in all interior reference photos 06/07/11) ──
  const lanternGeos: Batch = [];
  const lanternTrimGeos: Batch = [];
  let outerRingLanterns = 0;
  let secondRingLanterns = 0;
  let hallLanterns = 0;
  const addLantern = (x: number, y: number, z: number) => {
    lanternGeos.push(new THREE.SphereGeometry(0.034, 8, 6).scale(1, 1.1, 1).translate(x, y, z));
    lanternTrimGeos.push(
      cylinder(0.011, 0.011, 0.014, x, y + 0.035, z, 6), // top cap
      cylinder(0.006, 0.006, 0.040, x, y - 0.075, z, 5), // tassel
    );
  };
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    addLantern(Math.cos(a) * (GALLERY_INNER + 0.04), 1.49, Math.sin(a) * (GALLERY_INNER + 0.04));
    outerRingLanterns++;
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    addLantern(Math.cos(a) * 1.94, 0.70, Math.sin(a) * 1.94);
    secondRingLanterns++;
  }
  addLantern(-0.30, 0.61, 0.49);
  addLantern(0.30, 0.61, 0.49);
  hallLanterns += 2;
  const lanternMesh = add('c04-hanging-red-lanterns', lanternGeos, lanternRed, 'facade', [0, 0.40, 0]);
  if (lanternMesh) {
    lanternMesh.userData.lanternCount = outerRingLanterns + secondRingLanterns + hallLanterns;
    lanternMesh.userData.outerRingLanterns = outerRingLanterns;
    lanternMesh.userData.secondRingLanterns = secondRingLanterns;
    lanternMesh.userData.hallLanterns = hallLanterns;
  }
  add('c04-lantern-gold-trims', lanternTrimGeos, plaqueGold, 'facade', [0, 0.41, 0], 'accent');
  ctx.registerNightGlow(lanternRed, 0xff5c38, 0.9, 0.12);
}
