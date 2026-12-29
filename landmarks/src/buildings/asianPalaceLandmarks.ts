import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  gridSurface,
  loftPlans,
  pbrMat,
  relief,
  stone,
  variation,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

const TAU = Math.PI * 2;

function buildKoreanPaljakRoof(
  ctx: ArchitectureBuilderContext,
  tileMat: THREE.Material,
  ridgeMat: THREE.Material,
  gableMat: THREE.Material,
  soffitMat: THREE.Material,
  dancheongMat: THREE.Material,
  opts: {
    cx: number;
    cz: number;
    yBase: number;
    w: number;
    d: number;
    ridgeW: number;
    rise: number;
    cornerLift: number;
    ridgeCurve?: number;
    hasGables?: boolean;
    yaw?: number;
    id: string;
    layer: ArchLayer;
    explode: Point;
    /** 韩式 양성: ridge/hip ridge rolls are white lime plaster, not blue tile. */
    ridgeEndMat?: THREE.Material;
    /** The Dancheong roundel on a hapgak gable is only evidenced on the wings. */
    gableMedallion?: boolean;
  },
) {
  const {
    cx,
    cz,
    yBase,
    w,
    d,
    ridgeW,
    rise,
    cornerLift,
    ridgeCurve = 0.055,
    hasGables = true,
    yaw = 0,
    id,
    layer,
    explode,
    ridgeEndMat = ridgeMat,
    gableMedallion = false,
  } = opts;

  const halfW = w / 2;
  const halfD = d / 2;
  const halfRidge = ridgeW / 2;

  // Front (+Z) & Back (-Z) sweeping concave roof slopes with graceful catenary ridge & upturned corners
  const tileShells: THREE.BufferGeometry[] = [];
  const ribs: THREE.BufferGeometry[] = [];
  const ridgeParts: THREE.BufferGeometry[] = [];
  const gableWalls: THREE.BufferGeometry[] = [];
  const underTrim: THREE.BufferGeometry[] = [];
  const ridgeEnds: THREE.BufferGeometry[] = [];
  const eaveEndTiles: THREE.BufferGeometry[] = [];
  const rafterEnds: THREE.BufferGeometry[] = [];
  let gableMedallionCount = 0;
  let ridgeEndFinialCount = 0;
  let cornerDragonHeadCount = 0;

  const hipTopV = hasGables ? 0.48 : 1.0;
  const absGableX = hasGables ? halfRidge * 0.84 + halfW * 0.16 : halfRidge;

  // Exact unified X half-width profile along slope parameter v (0 = eave, 1 = ridge)
  // Guarantees zero seam gap between Front/Back slopes, Left/Right hip slopes, and Hapgak gables!
  const halfXAtV = (v: number) => {
    if (!hasGables) return THREE.MathUtils.lerp(halfW, halfRidge, v);
    if (v <= hipTopV) {
      return THREE.MathUtils.lerp(halfW, absGableX, v / hipTopV);
    }
    return absGableX;
  };

  const slopeY = (v: number, absU: number) => {
    // v = 0 at eave edge, v = 1 at ridge
    const baseConcave = rise * Math.pow(Math.max(0, v), 1.52);
    const cornerFlare = cornerLift * Math.pow(absU, 2.8) * Math.pow(Math.max(0, 1 - v), 1.65);
    const catenaryEnd = ridgeCurve * Math.pow(absU, 2.2) * Math.pow(Math.max(0, v), 1.15);
    return baseConcave + cornerFlare + catenaryEnd;
  };

  for (const side of [-1, 1]) {
    // Main Front/Back slopes
    const mainSlope = gridSurface(36, 20, (u, v) => {
      const s = u * 2 - 1; // -1..+1 along X
      const absU = Math.abs(s);
      const x = s * halfXAtV(v);
      const z = side * halfD * (1 - v);
      const y = slopeY(v, absU);
      return [cx + (side > 0 ? x : -x), yBase + y, cz + z];
    });
    tileShells.push(mainSlope);

    // Dense fluted cobalt-blue ceramic tile ribs (기왓골) down front & back slopes
    const ribCount = Math.max(12, Math.round(w * 24));
    for (let i = 0; i <= ribCount; i++) {
      const s = (i / ribCount) * 2 - 1;
      const absU = Math.abs(s);
      for (let seg = 0; seg < 7; seg++) {
        const v0 = seg / 7;
        const v1 = (seg + 1) / 7;
        const x0 = cx + s * halfXAtV(v0);
        const x1 = cx + s * halfXAtV(v1);
        const z0 = cz + side * halfD * (1 - v0);
        const z1 = cz + side * halfD * (1 - v1);
        const y0 = yBase + slopeY(v0, absU) + .0045;
        const y1 = yBase + slopeY(v1, absU) + .0045;
        ribs.push(bar([x0, y0, z0], [x1, y1, z1], .011, .010));
      }
      if (i > 0 && i < ribCount) {
        const x = cx + s * halfW;
        const y = yBase + slopeY(0, absU) + .010;
        // A full round 수막새 at every tile run. The real eave reads as a
        // continuous scalloped teal band, so these are much larger than a
        // simple bead and sit proud of the white fascia below.
        eaveEndTiles.push(new THREE.CylinderGeometry(.0145, .0145, .012, 8)
          .rotateX(Math.PI / 2).translate(x, y, cz + side * (halfD + .002)));
      }
    }

    // Left (-X) & Right (+X) hip skirts stitched exactly to mainSlope's outer hip edge!
    const gableX = side * absGableX;
    const hipSlope = gridSurface(22, 14, (u, v) => {
      const s = u * 2 - 1; // -1..+1 along Z
      const vEff = v * hipTopV;
      const x = side * halfXAtV(vEff);
      const z = s * halfD * (1 - vEff);
      // Match corner/edge height identically along s = ±1 (where |s| = 1 meets mainSlope's absU = 1)
      const absBlend = Math.max(Math.abs(s), 1 - (1 - Math.abs(s)) * (1 - vEff * 0.4));
      const y = slopeY(vEff, absBlend);
      return [cx + x, yBase + y, cz + (side > 0 ? -z : z)];
    });
    tileShells.push(hipSlope);

    // Hip tile ribs on East/West slopes
    const hipPoint = (s: number, v: number, lift: number): Point => [
      cx + side * halfXAtV(v),
      yBase + slopeY(v, Math.max(Math.abs(s), 1 - (1 - Math.abs(s)) * (1 - v * .4))) + lift,
      cz + s * halfD * (1 - v),
    ];
    const sideRibs = Math.max(8, Math.round(d * 15));
    for (let i = 1; i < sideRibs; i++) {
      const s = (i / sideRibs) * 2 - 1;
      for (let j = 0; j < 4; j++) {
        ribs.push(bar(hipPoint(s, j * hipTopV / 4, .0045), hipPoint(s, (j + 1) * hipTopV / 4, .0045), .009, .009));
      }
    }
    // The scalloped round tile ends (수막새) also run along the bottom of the
    // east/west hip slopes; the 2024 close views show the tile band rounding
    // the corner continuously, not stopping at the front and back eaves.
    const sideEaveTiles = Math.max(8, Math.round(d * 24));
    for (let i = 1; i < sideEaveTiles; i++) {
      const s = (i / sideEaveTiles) * 2 - 1;
      const y = yBase + slopeY(0, Math.abs(s)) + .010;
      eaveEndTiles.push(new THREE.CylinderGeometry(.0145, .0145, .012, 8)
        .rotateZ(Math.PI / 2).translate(cx + side * (halfW + .002), y, cz + s * halfD));
    }

    // Corner diagonal hip ridges (추녀 / 내림마루)
    for (const zSign of [-1, 1]) {
      const pCorner: Point = [cx + side * halfW, yBase + cornerLift + 0.025, cz + zSign * halfD];
      const pMid: Point = [
        cx + gableX,
        yBase + slopeY(hipTopV, 1.0) + 0.030,
        cz + zSign * halfD * (1 - hipTopV),
      ];
      const pPeak: Point = [cx + gableX, yBase + rise + ridgeCurve + 0.04, cz];
      ridgeParts.push(bar(pCorner, pMid, 0.042, 0.038));
      if (hasGables) {
        ridgeParts.push(bar(pMid, pPeak, 0.046, 0.040));
      }
    }

    // Authentic recessed triangular Hapgak (합각) gable wall on East & West ends
    if (hasGables) {
      const baseZ = halfD * (1 - hipTopV);
      const baseH = slopeY(hipTopV, 0.92);
      const peakH = rise + ridgeCurve * 0.95;
      const tri: Plan[] = [
        [-baseZ, baseH],
        [baseZ, baseH],
        [0, peakH],
      ];
      const gableGeo = relief(tri, 0.06)
        .rotateY(Math.PI / 2)
        .translate(cx + side * (Math.abs(gableX) - (side > 0 ? 0.06 : 0)), yBase, cz);
      gableWalls.push(gableGeo);
      // 양성(white lime plaster) band returning along the foot of the 합각 wall.
      ridgeParts.push(bar([cx + gableX, yBase + baseH, cz - baseZ],
        [cx + gableX, yBase + baseH, cz + baseZ], .046, .048));
      // The gable field is brick-red with fine pale mortar courses in the
      // 2024 close view; keep the lines clipped to the triangle silhouette.
      for (let course = 1; course <= 6; course++) {
        const t = course / 7;
        const yy = yBase + baseH + (peakH - baseH) * t;
        const span = baseZ * (1 - t) - .018;
        if (span > .04) {
          ridgeParts.push(bar([cx + gableX + side * .004, yy, cz - span],
            [cx + gableX + side * .004, yy, cz + span], .0055, .0032));
        }
      }
      if (yaw !== 0 || gableMedallion) {
        const centerY = yBase + (baseH + peakH) / 2;
        const medallion = (r: number, x: number) =>
          cylinder(r, r, .015, 0, 0, 0, 28).rotateZ(-side * Math.PI / 2).translate(cx + gableX + side * x, centerY, cz);
        underTrim.push(medallion(.083, .003));
        gableWalls.push(medallion(.067, .018));
        underTrim.push(medallion(.054, .033));
        ridgeEnds.push(cylinder(.024, .024, .018, 0, 0, 0, 20).rotateZ(-side * Math.PI / 2)
          .translate(cx + gableX + side * .038, centerY, cz));
        gableMedallionCount++;
      }
      // Dark timber bargeboard framing the gable triangle
      ridgeParts.push(
        bar([cx + gableX, yBase + baseH, cz - baseZ], [cx + gableX, yBase + peakH + 0.02, cz], 0.045, 0.045),
        bar([cx + gableX, yBase + baseH, cz + baseZ], [cx + gableX, yBase + peakH + 0.02, cz], 0.045, 0.045),
      );
    }
  }

  // Gently sweeping catenary main ridge beam (용마루) + upturned end finials (치미 / 망와)
  const ridgeSegs = 12;
  const rSpan = absGableX;
  for (let i = 0; i < ridgeSegs; i++) {
    const s0 = (i / ridgeSegs) * 2 - 1;
    const s1 = ((i + 1) / ridgeSegs) * 2 - 1;
    const y0 = yBase + rise + ridgeCurve * Math.pow(Math.abs(s0), 2.2) + 0.045;
    const y1 = yBase + rise + ridgeCurve * Math.pow(Math.abs(s1), 2.2) + 0.045;
    ridgeParts.push(bar([cx + s0 * rSpan, y0, cz], [cx + s1 * rSpan, y1, cz], .034, .042));
    underTrim.push(bar([cx + s0 * rSpan, y0 - .025, cz], [cx + s1 * rSpan, y1 - .025, cz], .052, .035));
  }
  for (const side of [-1, 1]) {
    const ry = yBase + rise + ridgeCurve + 0.095;
    ridgeParts.push(box(.044, .080, .053, cx + side * (rSpan + .013), ry - .035, cz));
    // 치두: the dark glazed ridge-end ornament curls up above the white 양성.
    ridgeEnds.push(
      box(.052, .034, .060, cx + side * (rSpan + .014), ry - .020, cz),
      bar([cx + side * (rSpan + .004), ry - .016, cz],
        [cx + side * (rSpan + .072), ry + .002, cz], .034, .050),
      new THREE.SphereGeometry(.020, 8, 6).translate(cx + side * (rSpan + .046), ry - .004, cz),
    );
    ridgeEndFinialCount++;
  }

  // 토수: glazed dragon heads at the four upturned eave corners.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = cx + sx * (halfW - .010);
      const py = yBase + cornerLift * .93;
      const pz = cz + sz * halfD;
      ridgeEnds.push(
        box(.044, .040, .062, px + sx * .002, py - .012, pz + sz * .020),
        new THREE.SphereGeometry(.030, 8, 6).scale(.95, .86, 1.30)
          .translate(px + sx * .006, py - .004, pz + sz * .050),
        bar([px, py + .010, pz + sz * .030],
          [px + sx * .024, py + .056, pz + sz * .070], .021, .024),
      );
      cornerDragonHeadCount++;
    }
  }

  // GRC rafter soffit (A06) & subtle Korean Dancheong painted eave underside
  underTrim.push(box(w * .975, .031, d * .955, cx, yBase - .018, cz));
  const dancheongBand: THREE.BufferGeometry[] = [
    box(w * .865, .042, d * .79, cx, yBase - .041, cz),
  ];
  for (const sign of [-1, 1]) {
    const count = Math.round(w * 8.5);
    for (let col = 0; col <= count; col++) {
      const x = cx + (col / count - .5) * w * .93;
      const y = yBase + cornerLift * Math.pow(Math.abs((x - cx) / halfW), 2.8) * .65;
      dancheongBand.push(bar([x, y - .055, cz + sign * halfD * .70],
        [x, y - .017, cz + sign * halfD * .966], .018, .021));
      // White circular rafter ends (서까래 ends) sit under the white fascia.
      rafterEnds.push(cylinder(.0125, .0125, .011, 0, 0, 0, 8).rotateX(Math.PI / 2)
        .translate(x, y - .017, cz + sign * halfD * .966 - .0055));
    }
  }
  const mount = (name: string, material: THREE.Material, geometry: THREE.BufferGeometry[]) => {
    if (yaw) geometry.forEach(g => g.translate(-cx, 0, -cz).rotateY(yaw).translate(cx, 0, cz));
    const mesh = bunch(ctx, material, geometry, layer, explode);
    if (mesh) mesh.name = `cheong-wa-dae:${id}-${name}`;
    return mesh;
  };
  mount('glazed-shell-and-tiles', tileMat, [...tileShells, ...ribs]);
  mount('crest-and-ridge-endcaps', ridgeMat, ridgeParts);
  mount('gables', gableMat, gableWalls);
  mount('soffit-and-ridge-bedding', soffitMat, underTrim);
  mount('painted-rafters', dancheongMat, dancheongBand);
  const eaveEndMesh = mount('eave-tile-ends', tileMat, eaveEndTiles);
  if (eaveEndMesh) eaveEndMesh.userData.eaveTileEndCount = eaveEndTiles.length;
  const rafterEndMesh = mount('rafter-end-discs', soffitMat, rafterEnds);
  if (rafterEndMesh) rafterEndMesh.userData.rafterEndCount = rafterEnds.length;
  const ridgeEndMesh = mount('ridge-and-corner-ornaments', ridgeEndMat, ridgeEnds);
  if (ridgeEndMesh) {
    ridgeEndMesh.userData.ridgeEndFinialCount = ridgeEndFinialCount;
    ridgeEndMesh.userData.cornerDragonHeadCount = cornerDragonHeadCount;
    ridgeEndMesh.userData.gableMedallionCount = gableMedallionCount;
  }
}

interface PotalaBlock {
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  base: number;
  top: number;
  rows: readonly number[];
  red?: boolean;
}

export function buildPotalaPalace(ctx: ArchitectureBuilderContext) {
  // 28 m per unit, model datum at the foot of Marpo Ri, +Z faces south.
  const white = stone(ctx, 0xdfd7b9, .93, 0, 'plaster');
  const red = stone(ctx, 0x7d342c, .92, 0, 'plaster');
  const earth = stone(ctx, 0x857151, .96, 0, 'sandstone');
  const bedrock = stone(ctx, 0x61574b, .95, 0, 'masonry');
  const vegetation = stone(ctx, 0x4f5d3d, .97, 0, 'plaster');
  const paving = stone(ctx, 0xb0a28a, .93, .0, 'sandstone');
  const dark = stone(ctx, 0x2f2520, .84, 0, 'timber');
  const fabric = stone(ctx, 0x422c24, .93, .0, 'timber');
  const pema = stone(ctx, 0x4f2b22, .95, 0, 'timber');
  const stain = stone(ctx, 0xc7bc9d, .97, 0, 'plaster');
  const gilt = pbrMat(ctx, {color: 0xa97a2d, roughness: .35, metalness: .72, surface: 'gildedMetal'});
  const ochre = stone(ctx, 0x996a2b, .92, 0, 'plaster');
  const treadStone = stone(ctx, 0x918573, .95, 0, 'sandstone');
  const foundation: Point = [0, -.42, 0];
  const whiteLift: Point = [.22, .31, .03];
  const redLift: Point = [-.15, .68, -.10];
  const roofLift: Point = [-.15, 1.11, -.1];
  const routeLift: Point = [0, .22, .44];
  const add = (id: string, mat: THREE.Material, geos: THREE.BufferGeometry[], layer: ArchLayer, lift: Point,
    role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, geos, layer, lift, role);
    if (mesh) mesh.name = 'potala-palace:' + id;
    return mesh;
  };

  const contour = (cx: number, cz: number, w: number, d: number, roughness: number): Plan[] =>
    Array.from({length: 48}, (_, i) => {
      const theta = i * TAU / 48;
      const r = 1 + roughness * (.51 * Math.sin(theta * 5 + .8) + .29 * Math.sin(theta * 11) + .20 * Math.cos(theta * 17));
      return [cx + Math.cos(theta) * w * r / 2, cz + Math.sin(theta) * d * r / 2];
    });
  const slope = [
    {y: .02, outline: contour(-.40, -.44, 11.06, 6.64, .08)},
    {y: .34, outline: contour(-.68, -.49, 10.45, 5.83, .08)},
    {y: .73, outline: contour(-.88, -.63, 9.95, 5.17, .09)},
    {y: 1.14, outline: contour(-.76, -.61, 9.37, 4.53, .10)},
    {y: 1.62, outline: contour(-.55, -.66, 8.30, 3.81, .09)},
    {y: 1.97, outline: contour(-.72, -.71, 7.62, 3.46, .07)},
    {y: 2.15, outline: contour(-.95, -.78, 6.74, 3.27, .06)},
  ];
  const hill: THREE.BufferGeometry[] = [];
  for (let i = 1; i < slope.length; i++) {
    const a = slope[i - 1];
    const b = slope[i];
    hill.push(loftPlans(a.outline, b.outline, a.y, b.y));
  }
  hill.push(footprint(slope.at(-1)!.outline, 2.15, .014));
  add('c01-marpo-ri-hill', earth, hill, 'foundation', foundation);
  const ledges: THREE.BufferGeometry[] = [];
  for (let i = 2; i < 6; i++) {
    const a = slope[i - 1];
    const b = slope[i];
    for (const j of [5, 21, 24, 27, 33, 36, 40]) {
      const lower = a.outline[j];
      const upper = b.outline[j + (i % 2)];
      ledges.push(bar([lower[0] * 1.015, a.y - .047, lower[1] * 1.021],
        [upper[0] * 1.015, b.y + .024, upper[1] * 1.021], .17 + (j % 3) * .036, .08));
    }
  }
  add('c01-exposed-ledge-faces', bedrock, ledges, 'foundation', foundation);
  const slopeVegetation: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 104; i++) {
    const band = 2 + (i % 4);
    const ring = slope[band];
    const at = ring.outline[(i * 11 + band * 7) % ring.outline.length];
    const size = .058 + .052 * variation(i * 53 + band);
    slopeVegetation.push(new THREE.IcosahedronGeometry(size, 0)
      .scale(1.35 + variation(i * 19) * .55, .62, 1 + variation(i * 29) * .55)
      .translate(at[0] * 1.006, ring.y + .028, at[1] * 1.006));
  }
  add('c01-north-slope-scrub', vegetation, slopeVegetation, 'foundation', foundation);
  const slopeTerraceWalls: THREE.BufferGeometry[] = [];
  const slopeTerraceCaps: THREE.BufferGeometry[] = [];
  const slopeRockOutcrops: THREE.BufferGeometry[] = [];
  // The south face is not ringed by one continuous white contour. Reference
  // photographs show broken retaining runs on the heavier west and east
  // shoulders, with exposed ochre rock and shrubs between them. Keep each run
  // short, give it a real battered face, and return both ends into the slope.
  // Contour index 0 is east, 12 south, 24 west and 36 north. The white
  // retaining runs exist only on the side the stair approaches (south), split
  // into two shoulders by broken rock. Keeping the arcs inside indices 3..21
  // stops the old returns from wrapping around to the north elevation, where
  // the rear photograph shows bare rock and scrub instead of terracing.
  const terraceArcs: Record<number, Array<[number, number]>> = {
    2: [[3, 8], [15, 21]],
    3: [[4, 10], [13, 19]],
    4: [[5, 10], [13, 18]],
  };
  let terraceRunCount = 0;
  let terraceReturnCount = 0;
  let terraceSegmentCount = 0;
  for (const band of [2, 3, 4]) {
    const ring = slope[band];
    const lower = slope[band - 1];
    for (const [start, end] of terraceArcs[band]) {
      terraceRunCount++;
      for (let point = start; point <= end; point++) {
        const a = ring.outline[point];
        const b = ring.outline[(point + 1) % ring.outline.length];
        if ((a[1] + b[1]) * .5 < .22) continue;
        slopeTerraceWalls.push(bar([a[0] * 1.009, ring.y + .032, a[1] * 1.011],
          [b[0] * 1.009, ring.y + .032, b[1] * 1.011], .074, .094));
        slopeTerraceCaps.push(bar([a[0] * 1.008, ring.y + .082, a[1] * 1.008],
          [b[0] * 1.008, ring.y + .082, b[1] * 1.009], .092, .033));
        terraceSegmentCount++;
      }
      for (const point of [start, (end + 1) % ring.outline.length]) {
        const top = ring.outline[point];
        const foot = lower.outline[point];
        if (top[1] < .22 || foot[1] < .22) continue;
        slopeTerraceWalls.push(bar([top[0] * 1.009, ring.y + .032, top[1] * 1.011],
          [foot[0] * 1.008, lower.y - .022, foot[1] * 1.010], .058, .094));
        terraceReturnCount++;
      }
    }
  }
  const terraceMesh = add('c01-stone-terraces-and-retaining-walls', white, slopeTerraceWalls, 'foundation', foundation);
  if (terraceMesh) {
    terraceMesh.userData.terraceRunCount = terraceRunCount;
    terraceMesh.userData.terraceReturnCount = terraceReturnCount;
    terraceMesh.userData.terraceSegmentCount = terraceSegmentCount;
    terraceMesh.userData.terraceFace = 'south';
  }
  add('c01-terrace-pema-cap-lines', pema, slopeTerraceCaps, 'foundation', foundation);

  for (const band of [1, 2, 3, 4, 5]) {
    const ring = slope[band];
    for (let n = 0; n < 11; n++) {
      const point = Math.floor(variation(band * 41 + n * 17) * ring.outline.length);
      const [x, z] = ring.outline[point];
      if (z < .46) continue;
      const lump = .082 + .052 * variation(n * 29 + band * 13);
      slopeRockOutcrops.push(new THREE.DodecahedronGeometry(lump)
        .scale(1.65, .58 + .17 * variation(n * 11 + band), .93)
        .rotateY((variation(n * 13 + band * 7) - .5) * 1.2)
        .translate(x * 1.002, ring.y + .018, z * 1.002));
    }
  }
  add('c01-broken-rock-outcrops', bedrock, slopeRockOutcrops, 'foundation', foundation);

  // Real photograph: the south face between the white terraces is a broken
  // grey-brown rock wall, not a clean sand slope. Add dipping strata shelves
  // and chunkier outcrops on the south half only; the rear (north) face is
  // largely bare rock with scrub instead of these formal ledges.
  const southStrata: THREE.BufferGeometry[] = [];
  let southStratumCount = 0;
  for (const band of [1, 2, 3, 4, 5]) {
    const ring = slope[band];
    for (let n = 0; n < 12; n++) {
      const point = 4 + Math.floor(variation(band * 43 + n * 29) * 14); // 4..17
      const a = ring.outline[point];
      const b = ring.outline[point + 1];
      if (a[1] < .30 || b[1] < .30) continue;
      const thick = .034 + .030 * variation(n * 17 + band * 5);
      const reach = .075 + .085 * variation(n * 13 + band * 11);
      southStrata.push(bar(
        [a[0] * 1.004, ring.y + .020, a[1] * 1.004],
        [b[0] * 1.004, ring.y + .006, b[1] * 1.004], thick, reach));
      southStratumCount++;
    }
    for (let n = 0; n < 6; n++) {
      const point = 4 + Math.floor(variation(band * 61 + n * 37) * 15); // 4..18
      const [x, z] = ring.outline[point];
      if (z < .32) continue;
      const lump = .085 + .060 * variation(n * 23 + band * 9);
      southStrata.push(new THREE.DodecahedronGeometry(lump)
        .scale(1.25 + variation(n * 7) * .6, .52 + .22 * variation(n * 11 + band), .92)
        .rotateY((variation(n * 19 + band * 5) - .5) * 1.4)
        .translate(x * 1.004, ring.y + .026, z * 1.004));
      southStratumCount++;
    }
  }
  const southStrataMesh = add('c01-south-rock-strata', bedrock, southStrata, 'foundation', foundation);
  if (southStrataMesh) southStrataMesh.userData.stratumCount = southStratumCount;

  // Extra juniper clumps on the south half keep the rock from reading as a
  // bare ramp. They use the existing vegetation material and stay off the
  // zigzag stair corridor.
  const southScrub: THREE.BufferGeometry[] = [];
  let southScrubCount = 0;
  for (let i = 0; i < 88; i++) {
    const band = 2 + (i % 4);
    const ring = slope[band];
    const point = 4 + Math.floor(variation(i * 41 + band * 23) * 15); // 4..18
    const [x, z] = ring.outline[point];
    if (z < .30) continue;
    const size = .058 + .060 * variation(i * 53 + band * 7);
    southScrub.push(new THREE.IcosahedronGeometry(size, 0)
      .scale(1.35 + variation(i * 29) * .6, .60, 1 + variation(i * 31) * .55)
      .translate(x * 1.006, ring.y + .032, z * 1.006));
    southScrubCount++;
  }
  const southScrubMesh = add('c01-south-slope-juniper', vegetation, southScrub, 'foundation', foundation);
  if (southScrubMesh) southScrubMesh.userData.clumpCount = southScrubCount;

  // The rear (north) photograph shows a broken, ledge-covered rock face too,
  // not a smooth sand slope. The south strata stay on the south; add separate
  // irregular outcrops and dipping shelves on the north half only, so the
  // retaining walls and formal ledges remain a south-slope feature.
  const northRock: THREE.BufferGeometry[] = [];
  let northRockCount = 0;
  for (const band of [1, 2, 3, 4, 5]) {
    const ring = slope[band];
    for (let n = 0; n < 15; n++) {
      const point = 25 + Math.floor(variation(band * 71 + n * 43) * 22); // 25..46, north half
      const [x, z] = ring.outline[point];
      if (z > -.30) continue;
      const lump = .070 + .085 * variation(n * 31 + band * 17);
      northRock.push(new THREE.DodecahedronGeometry(lump)
        .scale(1.2 + variation(n * 7 + band) * .7, .45 + .22 * variation(n * 13 + band * 3), .9 + variation(n * 5) * .25)
        .rotateY((variation(n * 19 + band * 5) - .5) * 1.5)
        .translate(x * 1.003, ring.y + .018, z * 1.003));
      northRockCount++;
    }
    for (let n = 0; n < 6; n++) {
      const point = 25 + Math.floor(variation(band * 53 + n * 23) * 21);
      const a = ring.outline[point];
      const b = ring.outline[point + 1];
      if (a[1] > -.30 || b[1] > -.30) continue;
      northRock.push(bar(
        [a[0] * 1.003, ring.y + .010, a[1] * 1.003],
        [b[0] * 1.003, ring.y - .012, b[1] * 1.003],
        .050 + .030 * variation(n * 7 + band),
        .060 + .060 * variation(n * 3 + band * 5)));
      northRockCount++;
    }
  }
  const northRockMesh = add('c01-north-rock-outcrops', bedrock, northRock, 'foundation', foundation);
  if (northRockMesh) northRockMesh.userData.rockCount = northRockCount;
  if (northRockMesh) northRockMesh.userData.slopeFace = 'north';

  add('c01-cut-display-base', paving, [box(11.48, .05, 7.10, -.27, .025, -.28)], 'foundation', foundation);

  const blocks: PotalaBlock[] = [
    {name: 'c04-west-flank', x: -2.86, z: -.68, w: 2.67, d: 3.13, base: 1.69, top: 2.78, rows: [10, 9, 8]},
    {name: 'c04-west-upper', x: -3.06, z: -.82, w: 1.52, d: 1.86, base: 2.65, top: 3.18, rows: [5, 4]},
    {name: 'c04-central-retaining', x: -.13, z: -.23, w: 3.84, d: 3.06, base: 1.62, top: 2.62, rows: [18, 15]},
    {name: 'c04-westerly-wing', x: -1.94, z: -.12, w: 1.36, d: 2.16, base: 2.43, top: 2.99, rows: [5, 5, 4]},
    {name: 'c04-east-palace', x: 1.98, z: -.56, w: 2.42, d: 2.91, base: 1.70, top: 3.02, rows: [10, 9, 11, 9]},
    {name: 'c04-east-residential-wing', x: 3.09, z: -.75, w: 1.50, d: 2.28, base: 1.46, top: 2.77, rows: [6, 7, 6]},
    {name: 'c04-north-return', x: .47, z: -1.87, w: 2.59, d: 1.37, base: 1.64, top: 3.16, rows: [8, 9, 8, 7]},
    {name: 'c04-northeast-return', x: 2.39, z: -1.63, w: 1.66, d: 1.56, base: 1.48, top: 3.12, rows: [6, 6, 6]},
    {name: 'c04-northwest-return', x: -1.66, z: -1.83, w: 1.81, d: 1.44, base: 1.73, top: 3.10, rows: [6, 6, 6]},
    {name: 'c05-red-hall', x: -.37, z: -.61, w: 2.83, d: 2.47, base: 2.60, top: 3.61, rows: [12, 11, 10, 11], red: true},
    {name: 'c05-red-west-chapels', x: -1.89, z: -.87, w: 1.35, d: 1.85, base: 2.77, top: 3.47, rows: [5, 5, 6], red: true},
    {name: 'c05-red-east-chapels', x: 1.15, z: -.76, w: 1.35, d: 1.76, base: 2.68, top: 3.45, rows: [5, 6, 5], red: true},
    {name: 'c05-red-upper', x: -.46, z: -.84, w: 1.51, d: 1.64, base: 3.48, top: 3.80, rows: [6, 6], red: true},
  ];

  // The rounded southwest white bastion is one of the clearest silhouettes in
  // the front photograph: a two-stage battered drum that wraps the corner of
  // the west flank and stops just under the red palace skyline. It is kept as
  // local geometry rather than changing the shared block/收分 builder.
  const bastionX = -4.06;
  const bastionZ = .24;
  const bastionBaseY = 1.28;
  const bastionWaistY = 2.23;
  const bastionTopY = 3.08;
  const bastionBottomR = .82;
  const bastionWaistR = .715;
  const bastionTopR = .61;
  const bastionMesh = add('c04-southwest-battered-round-bastion', white, [
    cylinder(bastionBottomR, bastionWaistR, bastionWaistY - bastionBaseY + .035,
      bastionX, bastionBaseY, bastionZ, 40),
    cylinder(bastionWaistR, bastionTopR, bastionTopY - bastionWaistY + .035,
      bastionX, bastionWaistY - .035, bastionZ, 40),
  ], 'structure', whiteLift);
  if (bastionMesh) {
    bastionMesh.userData.bastionCenter = [bastionX, bastionZ];
    bastionMesh.userData.bastionBaseY = bastionBaseY;
    bastionMesh.userData.bastionTopY = bastionTopY;
    bastionMesh.userData.bastionBottomRadius = bastionBottomR;
    bastionMesh.userData.bastionTopRadius = bastionTopR;
    bastionMesh.userData.bastionStages = 2;
  }
  const bastionCollar = add('c04-west-bastion-pema-collar-and-cap', pema, [
    new THREE.TorusGeometry(bastionTopR + .016, .050, 8, 40)
      .rotateX(Math.PI / 2).translate(bastionX, bastionTopY - .004, bastionZ),
    cylinder(bastionTopR * .965, bastionTopR * .925, .034,
      bastionX, bastionTopY + .006, bastionZ, 40),
  ], 'facade', whiteLift);
  if (bastionCollar) {
    bastionCollar.userData.collarRadius = bastionTopR + .016;
    bastionCollar.userData.wrapsBastionTop = true;
  }

  const friezes = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const windowWood = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const windowScreens = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const lintels = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const parapets = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const parapetFinials: THREE.BufferGeometry[] = [];
  const windowFaceGrids: Record<'white' | 'red', Array<{block: string; face: number; columns: number; rowCenters: number[]}>> = {
    white: [],
    red: [],
  };
  let parapetFinialCount = 0;
  let dripRunCount = 0;
  const windowCounts = {white: 0, red: 0};
  const drips: THREE.BufferGeometry[] = [];
  for (const block of blocks) {
    const {x, z, w, d, base, top, rows} = block;
    const height = top - base;
    const batter = .11;
    const color = block.red ? 'red' : 'white';
    const lift = block.red ? redLift : whiteLift;
    const shells: THREE.BufferGeometry[] = [box(w - height * .219, .039, d - height * .219, x, top - .013, z)];
    for (let face = 0; face < 4; face++) {
      const span = face % 2 ? d : w;
      const depth = face % 2 ? w : d;
      const skin = .074;
      const pose = (geometry: THREE.BufferGeometry, outward = 0) => {
        const verts = geometry.getAttribute('position');
        for (let i = 0; i < verts.count; i++) {
          const dy = verts.getY(i);
          verts.setXYZ(i, verts.getX(i) * (1 - (2 * batter * dy) / span), base + dy,
            verts.getZ(i) + depth / 2 - skin - dy * batter + outward);
        }
        geometry.computeVertexNormals();
        return geometry.rotateY(face * Math.PI / 2).translate(x, 0, z);
      };
      const bottomOfWindows = height * (
        block.name === 'c04-central-retaining' ? .72 : block.red ? .23 : .69
      );
      const rowHeight = (height - bottomOfWindows - .083) / rows.length;
      const salt = [...block.name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
      const rectangle = (left: number, bottom: number, right: number, high: number): Plan[] =>
        [[left, bottom], [right, bottom], [right, high], [left, high]];
      shells.push(pose(relief(rectangle(-span / 2, 0, span / 2, bottomOfWindows), skin)));
      // One bay grid per face. Photographs (white-window-rows-zoom,
      // rear-north) show the Tibetan window openings stacked in vertical
      // columns; using the per-row column hints as separate pitches made the
      // courses stagger like brickwork.
      const columnScale = block.red ? 1.55 : 1.85;
      const meanBays = rows.reduce((sum, count) => sum + count, 0) / rows.length;
      const columns = face === 0
        ? Math.max(3, Math.round(meanBays * columnScale))
        : Math.max(4, Math.round(meanBays * span / w * (face === 2 ? .81 : .69) * columnScale));
      const pitch = span / columns;
      windowFaceGrids[color].push({
        block: block.name,
        face,
        columns,
        rowCenters: Array.from({length: columns}, (_, col) => -span / 2 + pitch * (col + .5)),
      });
      for (const [row] of rows.entries()) {
        const y = bottomOfWindows + row * rowHeight;
        for (let col = 0; col < columns; col++) {
          const left = -span / 2 + pitch * col;
          const center = left + pitch / 2;
          const outside = rectangle(left, y, left + pitch, y + rowHeight);
          // A06: the centre of the Red Palace south facade has a tall vertical
          // window bay running through seven storeys. Leave that one bay
          // blank here (the wall is filled in below) and build the seven-tier
          // bay separately after the block loop instead of four generic small
          // windows.
          const isSevenTierCentralBay = block.name === 'c05-red-hall' && face === 0
            && col === Math.floor(columns / 2);
          const hasWindow = col > 0 && col < columns - 1 && !isSevenTierCentralBay
            && (col * 5 + row * 7 + face * 3 + salt) % 17 !== 0;
          if (!hasWindow) {
            shells.push(pose(relief(outside, skin)));
            continue;
          }
          // Tall, narrow openings (about 1.5:1 on the white walls): the wide
          // squat casings read like modern punched windows instead of the
          // slit-like Tibetan timber windows in the 2006/2005 photographs.
          const width = Math.min(pitch * .28, .046);
          const sill = y + rowHeight * .13;
          const head = y + rowHeight * .87;
          // Tibetan window surrounds flare upward (the black trapezoid is
          // wider at the lintel than at the sill). They are painted almost
          // flush into the thick plaster wall, not bolted on as deep boxes.
          const opening: Plan[] = [[center - width * .40, sill], [center + width * .40, sill],
            [center + width * .50, head], [center - width * .50, head]];
          shells.push(pose(frameWithHole(outside, opening, skin)));
          const frame: Plan[] = [[center - width * .66, sill - .007], [center + width * .66, sill - .007],
            [center + width * .84, head + .009], [center - width * .84, head + .009]];
          windowWood[color].push(pose(frameWithHole(frame, opening, .018), .068));
          windowScreens[color].push(pose(relief(opening, .012), .040),
            pose(box(.006, head - sill - .004, .010, center, (head + sill) / 2, .018), .040));
          lintels[color].push(pose(box(width * 1.90, .015, .030, center, head + .020, .017), .068),
            pose(box(width * 1.50, .007, .020, center, sill - .013, .016), .068));
          windowCounts[color]++;
        }
      }
      // The pema (柽柳枝) parapet is a deep, projecting band, not a painted
      // hairline. Its bottom stays at the original window-clearance line,
      // while the added thickness rises above the roof edge as a real frieze.
      friezes[color].push(
        pose(box(span + .046, .112, .112, 0, height - .029, .042)),
        pose(box(span + .058, .020, .132, 0, height + .035, .048)),
      );
      if (!block.red && bottomOfWindows > .33) {
        for (let j = 2; j < 22; j++) {
          const center = (j / 23 - .5) * span;
          const thin = .0025 + (j % 3) * .0018;
          const y = bottomOfWindows - .042 - (j % 4) * .032;
          drips.push(pose(relief([[center, y], [center + thin, y - .11 - .019 * (j % 5)],
            [center + thin * 2, y + .012]], .0014), .0744));
          dripRunCount++;
        }
      }
    }
    const topWidth = w - height * .219;
    const topDepth = d - height * .219;
    parapets[color].push(
      box(topWidth, .040, .048, x, top + .026, z - topDepth / 2),
      box(topWidth, .040, .048, x, top + .026, z + topDepth / 2),
      box(.048, .040, topDepth, x - topWidth / 2, top + .026, z),
      box(.048, .040, topDepth, x + topWidth / 2, top + .026, z),
    );
    // Rows of gilded pinnacles stand on the pema parapet of the real palace;
    // they read as a finely serrated gold skyline above the dark twig band.
    const finialSalt = [...block.name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const finialBase = top + .044;
    const finialX = topWidth - .11;
    const finialZ = topDepth - .11;
    const finialAt = (fx: number, fz: number, phase: number) => {
      if (phase % 4 === 0) {
        // Bumpa: a gilded vase with a bulb and a needle.
        parapetFinials.push(
          cylinder(.011, .013, .009, fx, finialBase, fz, 8),
          new THREE.SphereGeometry(.011, 8, 5).translate(fx, finialBase + .017, fz),
          cylinder(.004, .0008, .030, fx, finialBase + .025, fz, 6),
        );
      } else {
        // Dhvaja-like slender spike.
        parapetFinials.push(
          cylinder(.008, .010, .008, fx, finialBase, fz, 8),
          cylinder(.006, .0008, .040, fx, finialBase + .008, fz, 6),
        );
      }
      parapetFinialCount++;
    };
    const frontCount = Math.max(3, Math.round(finialX / .28));
    for (let i = 0; i < frontCount; i++) {
      const fx = x - finialX / 2 + (i + .5) * finialX / frontCount;
      finialAt(fx, z + finialZ / 2, finialSalt + i);
      finialAt(fx, z - finialZ / 2, finialSalt + i + 2);
    }
    if (block.red || block.top >= 2.77) {
      const sideCount = Math.max(2, Math.round(finialZ / .30));
      for (let i = 0; i < sideCount; i++) {
        const fz = z - finialZ / 2 + (i + .5) * finialZ / sideCount;
        finialAt(x - finialX / 2, fz, finialSalt + i + 1);
        finialAt(x + finialX / 2, fz, finialSalt + i + 3);
      }
    }
    add(block.name, block.red ? red : white, shells, 'structure', lift);
  }
  // The pema band is a dark frieze, not the top finish: both palaces carry a
  // white lime-plastered parapet rim above it (front/rear photographs show the
  // thin white edge above the maroon band, also at the west end).
  add('c06-white-roof-parapets', white, parapets.white, 'facade', whiteLift);
  add('c06-red-roof-parapets', white, parapets.red, 'facade', redLift);
  const parapetFinialMesh = add('c06-gilded-parapet-finials', gilt, parapetFinials, 'crown', whiteLift, 'accent');
  if (parapetFinialMesh) {
    parapetFinialMesh.userData.finialCount = parapetFinialCount;
    parapetFinialMesh.userData.finialTypes = ['bumpa-vase', 'slender-spike'];
  }
  const whiteFriezeMesh = add('c06-white-pema-friezes', pema, friezes.white, 'facade', whiteLift);
  const redFriezeMesh = add('c06-red-pema-friezes', pema, friezes.red, 'facade', redLift);
  for (const [mesh, color] of [[whiteFriezeMesh, 'white'], [redFriezeMesh, 'red']] as const) {
    if (!mesh) continue;
    mesh.userData.pemaBand = color;
    mesh.userData.pemaBandHeight = .132;
    mesh.userData.pemaTopExtension = .045;
    mesh.userData.pemaOverhang = .132;
  }
  const whiteWindowMesh = add('c07-white-timber-casings', dark, windowWood.white, 'facade', whiteLift, 'dark');
  if (whiteWindowMesh) {
    whiteWindowMesh.userData.whiteWindowBand = { startFraction: .69, endFraction: 1 };
    whiteWindowMesh.userData.windowCount = windowCounts.white;
    whiteWindowMesh.userData.trapezoidTopToSillWidthRatio = 1.25;
    whiteWindowMesh.userData.maxWallProjection = .012;
    whiteWindowMesh.userData.windowFaceGrids = windowFaceGrids.white;
  }
  const redWindowMesh = add('c07-red-timber-casings', dark, windowWood.red, 'facade', redLift, 'dark');
  if (redWindowMesh) {
    redWindowMesh.userData.windowCount = windowCounts.red;
    redWindowMesh.userData.trapezoidTopToSillWidthRatio = 1.25;
    redWindowMesh.userData.maxWallProjection = .012;
    redWindowMesh.userData.windowFaceGrids = windowFaceGrids.red;
  }
  add('c07-white-recessed-shutters', fabric, windowScreens.white, 'facade', whiteLift, 'recess');
  add('c07-red-recessed-shutters', fabric, windowScreens.red, 'facade', redLift, 'recess');
  const whiteHoodMesh = add('c07-white-sills-and-hoods', dark, lintels.white, 'facade', whiteLift, 'dark');
  if (whiteHoodMesh) whiteHoodMesh.userData.maxWallProjection = .026;
  add('c07-red-sills-and-hoods', pema, lintels.red, 'facade', redLift, 'dark');
  // A06: replace the generic four small windows in the centre of the Red
  // Palace south facade with one vertical seven-tier bay. The bay spans the
  // same window band; each tier is a small trapezoid-free timber frame so the
  // vertical ration reads as a continuous seven-storey window screen.
  {
    const redHall = blocks.find((block) => block.name === 'c05-red-hall');
    if (redHall) {
      const bayX = redHall.x;
      const bayBottom = redHall.base + (redHall.top - redHall.base) * .23;
      const bayTop = redHall.top - .083;
      const tierGap = .018;
      const tierHeight = (bayTop - bayBottom - tierGap * 6) / 7;
      const bayHalfWidth = .041;
      const openingHalfWidth = .026;
      const redHallSkin = .074;
      const southernFaceZ = (y: number, outward: number) => redHall.z
        + redHall.d / 2 - redHallSkin - (y - redHall.base) * .11 + outward;
      const settleOnSouthFace = (geometry: THREE.BufferGeometry, outward: number) => {
        const p = geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          p.setZ(i, p.getZ(i) + redHall.z + redHall.d / 2 - redHallSkin
            - (p.getY(i) - redHall.base) * .11 + outward);
        }
        geometry.computeVertexNormals();
        return geometry;
      };
      const bayWood: THREE.BufferGeometry[] = [];
      const bayShutters: THREE.BufferGeometry[] = [];
      for (let tier = 0; tier < 7; tier++) {
        const y0 = bayBottom + tier * (tierHeight + tierGap);
        const y1 = y0 + tierHeight;
        const outer: Plan[] = [[bayX - bayHalfWidth, y0], [bayX + bayHalfWidth, y0],
          [bayX + bayHalfWidth, y1], [bayX - bayHalfWidth, y1]];
        const opening: Plan[] = [[bayX - openingHalfWidth, y0 + .006], [bayX + openingHalfWidth, y0 + .006],
          [bayX + openingHalfWidth, y1 - .006], [bayX - openingHalfWidth, y1 - .006]];
        bayWood.push(settleOnSouthFace(frameWithHole(outer, opening, .018), .068));
        bayShutters.push(settleOnSouthFace(relief(opening, .012), .062));
      }
      // Three continuous vertical timber stiles hold all seven tiers into one
      // window screen; the middle one runs down the facade axis.
      for (const dx of [-.032, 0, .032]) {
        const x = bayX + dx;
        bayWood.push(bar([x, bayBottom, southernFaceZ(bayBottom, .068)],
          [x, bayTop, southernFaceZ(bayTop, .068)], .009, .012));
      }
      const bayMesh = add('c07-red-central-seven-tier-windows', dark, bayWood, 'facade', redLift, 'dark');
      if (bayMesh) {
        bayMesh.userData.sevenTierCount = 7;
        bayMesh.userData.axisX = bayX;
        bayMesh.userData.face = 0;
        bayMesh.userData.bayBottom = bayBottom;
        bayMesh.userData.bayTop = bayTop;
        bayMesh.userData.tierHeight = tierHeight;
        bayMesh.userData.tierGap = tierGap;
      }
      const bayShutterMesh = add('c07-red-central-seven-tier-window-shutters', fabric, bayShutters, 'facade', redLift, 'recess');
      if (bayShutterMesh) bayShutterMesh.userData.sevenTierCount = 7;
    }
  }
  const dripMesh = add('c09-lime-finish-vertical-runs', stain, drips, 'facade', whiteLift);
  if (dripMesh) {
    dripMesh.userData.runCount = dripRunCount;
    dripMesh.userData.startsBelowWindowBand = true;
  }

  // The entrance turn at the east edge of the palace opens into a 1,500 m² court.
  const courtX = 2.59;
  const courtZ = 1.43;
  const courtW = 1.37;
  const courtD = 1500 / (28 * 28 * courtW);
  const courtY = 2.074;
  const courtLeft = courtX - courtW / 2;
  const courtRight = courtX + courtW / 2;
  const courtBack = courtZ - courtD / 2;
  const courtFront = courtZ + courtD / 2;
  // The upper flight ends at z = 1.25, inside the old solid block. Splitting
  // the retaining podium, earth deck and front parapet around this stair
  // throat restores the actual connection from the zigzag approach to the
  // 1,500 m² De Yangshar terrace.
  const stairMouthCenter = 2.54;
  const stairMouthHalfWidth = .145;
  const stairMouthLeft = stairMouthCenter - stairMouthHalfWidth;
  const stairMouthRight = stairMouthCenter + stairMouthHalfWidth;
  const stairMouthBack = 1.275;
  const courtRock: Plan[] = [[1.78, .74], [3.68, .46], [4.00, 1.92], [3.62, 2.18], [1.87, 1.98]];
  const courtLedge: Plan[] = [[1.92, .75], [3.25, .73], [3.32, 1.90], [3.19, 2.07], [1.99, 2.10]];
  add('c01-deyangshar-rock-buttress', bedrock, [loftPlans(courtRock, courtLedge, .50, 1.58)], 'foundation', foundation);
  const guard: THREE.BufferGeometry[] = [
    box(stairMouthLeft - courtLeft, .556, courtD,
      (courtLeft + stairMouthLeft) / 2, courtY - .287, courtZ),
    box(courtRight - stairMouthRight, .556, courtD,
      (stairMouthRight + courtRight) / 2, courtY - .287, courtZ),
    box(stairMouthRight - stairMouthLeft, .556, stairMouthBack - courtBack,
      stairMouthCenter, courtY - .287, (courtBack + stairMouthBack) / 2),
    box(stairMouthLeft - courtLeft, .119, .065,
      (courtLeft + stairMouthLeft) / 2, courtY + .056, courtFront - .032),
    box(courtRight - stairMouthRight, .119, .065,
      (stairMouthRight + courtRight) / 2, courtY + .056, courtFront - .032),
    box(.065, .15, courtD, courtX + courtW / 2 - .033, courtY + .070, courtZ),
    box(.062, .146, .47, courtX - courtW / 2, courtY + .068, courtZ - .44),
    box(.062, .146, .085, stairMouthLeft + .030, courtY + .060, courtFront - .035),
    box(.062, .146, .085, stairMouthRight - .030, courtY + .060, courtFront - .035),
  ];
  const courtWalls = add('c03-deyangshar-platform-walls', white, guard, 'structure', whiteLift);
  if (courtWalls) {
    courtWalls.userData.stairMouth = {
      centerX: stairMouthCenter,
      width: stairMouthHalfWidth * 2,
      backZ: stairMouthBack,
      frontZ: courtFront,
    };
    courtWalls.userData.retainingPierCount = 2;
  }
  add('c03-deyangshar-ramped-earth-deck', paving, [
    box(stairMouthLeft - courtLeft, .024, courtD,
      (courtLeft + stairMouthLeft) / 2, courtY - .011, courtZ),
    box(courtRight - stairMouthRight, .024, courtD,
      (stairMouthRight + courtRight) / 2, courtY - .011, courtZ),
    box(stairMouthRight - stairMouthLeft, .024, stairMouthBack - courtBack,
      stairMouthCenter, courtY - .011, (courtBack + stairMouthBack) / 2),
  ],
    'structure', whiteLift);
  const mouthCaps = add('c03-deyangshar-stair-mouth-pema-caps', pema, [
    box(.074, .034, .098, stairMouthLeft + .030, courtY + .142, courtFront - .035),
    box(.074, .034, .098, stairMouthRight - .030, courtY + .142, courtFront - .035),
  ], 'facade', whiteLift);
  if (mouthCaps) {
    mouthCaps.userData.newelCount = 2;
    mouthCaps.userData.stairMouthWidth = stairMouthHalfWidth * 2;
  }
  const galleryZ = .91;
  const gateOutline: Plan[] = [[-.33, courtY], [.33, courtY], [.33, 2.489], [-.33, 2.489]];
  const gateHole: Plan[] = [[-.19, courtY + .012], [.19, courtY + .012], [.172, 2.399], [-.172, 2.399]];
  add('c03-east-court-doorway', white, [frameWithHole(gateOutline, gateHole, .139).translate(2.57, 0, galleryZ - .09)],
    'structure', whiteLift);
  const portalTreads: THREE.BufferGeometry[] = [];
  // A05: three steep timber stair flights in front of the White Palace
  // (centre for the Dalai Lama, the side flights for monks and lay people).
  // Split the old single wide flight into three lanes without changing the
  // doorway or its nine existing roughly-steep risers.
  const ladderLaneWidth = .154;
  const ladderLaneGap = .023;
  const ladderLaneCenters = [-.177, 0, .177].map((dx) => 2.57 + dx);
  for (const laneX of ladderLaneCenters) {
    for (let i = 0; i < 9; i++) {
      portalTreads.push(box(ladderLaneWidth, .022 * (i + 1), .047, laneX, courtY + .011 * (i + 1), 1.458 - .045 * i));
    }
  }
  const ladderTreads = add('c03-court-treads', dark, portalTreads, 'facade', whiteLift);
  if (ladderTreads) {
    ladderTreads.userData.ladderRunCount = 3;
    ladderTreads.userData.ladderLaneCentersX = ladderLaneCenters;
    ladderTreads.userData.ladderLaneWidth = ladderLaneWidth;
    ladderTreads.userData.ladderLaneGap = ladderLaneGap;
  }
  add('c03-court-portal-jamb-and-eave', dark, [
    bar([2.38, courtY, 1.05], [2.395, 2.398, 1.05], .034, .047),
    bar([2.76, courtY, 1.05], [2.745, 2.398, 1.05], .034, .047),
    box(.59, .045, .287, 2.57, 2.418, 1.045),
  ], 'facade', whiteLift);

  const stairs: THREE.BufferGeometry[] = [];
  const stairWalls: THREE.BufferGeometry[] = [];
  // A06: the widest point is "10-odd metres". Widening the lower four
  // flights to .336 u needs the hairpin centre lines spread apart, otherwise
  // the now-wider flights would touch each other. Keep the same six route
  // points, x sequence, heights, five legs and the top landing at the
  // De Yangshar mouth; only pull the intermediate hairpins down the slope.
  const route: Point[] = [[3.90, .27, 3.02], [1.34, .66, 2.94], [3.43, 1.08, 2.18],
    [1.26, 1.50, 2.10], [2.54, 1.89, 1.34], [2.54, 2.075, 1.25]];
  for (let index = 1; index < route.length; index++) {
    const a = new THREE.Vector3(...route[index - 1]);
    const b = new THREE.Vector3(...route[index]);
    const delta = b.clone().sub(a);
    const width = index === 5 ? .178 : .355;
    const steps = Math.ceil(delta.y / .014);
    const run = Math.hypot(delta.x, delta.z);
    const heading = Math.atan2(delta.x, delta.z);
    const side = new THREE.Vector3(delta.z / run, 0, -delta.x / run);
    const retainingFace: Plan[] = [[0, .048], [run, .048], [run, b.y - .034], [0, a.y - .034]];
    stairWalls.push(relief(retainingFace, width * .83)
      .rotateY(heading - Math.PI / 2)
      .translate(a.x - side.x * width * .415, 0, a.z - side.z * width * .415));
    for (let i = 0; i < steps; i++) {
      const p = a.clone().lerp(b, (i + .5) / steps);
      stairs.push(box(width - .035, .026, run / steps + .005, 0, 0, 0)
        .rotateY(heading).translate(p.x, p.y - .008, p.z));
    }
    for (const sign of [-1, 1]) {
      const offset = side.clone().multiplyScalar(sign * .5 * width);
      const lo = a.clone().add(offset);
      const hi = b.clone().add(offset);
      stairWalls.push(bar([lo.x, lo.y - .056, lo.z], [hi.x, hi.y - .056, hi.z], .039, .204),
        bar([lo.x, lo.y + .047, lo.z], [hi.x, hi.y + .047, hi.z], .047, .018));
    }
    stairs.push(box(width + .054, .047, width + .059, b.x, b.y - .022, b.z));
  }
  const stairTreads = add('c02-south-switchback-tread-surfaces', treadStone, stairs, 'structure', routeLift);
  const stairCheeks = add('c02-south-switchback-retaining-cheeks', white, stairWalls, 'structure', routeLift);
  for (const mesh of [stairTreads, stairCheeks]) {
    if (!mesh) continue;
    mesh.userData.switchbackLegCount = route.length - 1;
    mesh.userData.routePoints = route;
    mesh.userData.topLanding = route.at(-1);
    mesh.userData.connectsToDeYangsharMouth = true;
  }
  if (stairCheeks) {
    stairCheeks.userData.cheekAboveTread = .046;
    stairCheeks.userData.wallThickness = .204;
  }

  const perimeter: THREE.BufferGeometry[] = [
    box(3.49, .247, .128, -1.48, .157, 3.03), box(3.78, .247, .128, 2.53, .157, 3.03),
    box(.131, .231, 1.54, 4.42, .151, 2.32), box(.131, .26, 1.87, 4.37, .165, .40),
    box(.130, .238, 1.32, -3.24, .152, 2.40), box(.125, .27, 1.66, -3.40, .169, .672),
  ];
  const outer: Plan[] = [[-.28, .05], [.28, .05], [.28, .414], [-.28, .414]];
  const opening: Plan[] = [[-.13, .058], [.13, .058], [.116, .292], [-.116, .292]];
  const sideOuter: Plan[] = [[-.30, .044], [.30, .044], [.30, .333], [-.30, .333]];
  const sideOpening: Plan[] = [[-.13, .049], [.13, .049], [.115, .24], [-.115, .24]];
  perimeter.push(frameWithHole(outer, opening, .20).translate(.42, 0, 2.96));
  perimeter.push(frameWithHole(sideOuter, sideOpening, .155).rotateY(Math.PI / 2).translate(4.32, 0, 1.54),
    frameWithHole(sideOuter, sideOpening, .155).rotateY(-Math.PI / 2).translate(-3.28, 0, 1.59));
  const towers: THREE.BufferGeometry[] = [];
  const caps: THREE.BufferGeometry[] = [box(.62, .060, .29, .42, .415, 3.058)];
  for (const [x, z, y] of [[4.41, 2.53, .045], [-3.49, -1.81, 1.35]]) {
    towers.push(cylinder(.265, .219, .495, x, y, z, 24));
    caps.push(cylinder(.24, .24, .056, x, y + .474, z, 24));
  }
  const enclosureMesh = add('c10-enclosure-wall-and-south-gate', white, perimeter, 'foundation', foundation);
  if (enclosureMesh) enclosureMesh.userData.gateCount = 3;
  const cornerTowerMesh = add('c10-southeast-and-northwest-corner-towers', white, towers, 'structure', whiteLift);
  if (cornerTowerMesh) {
    cornerTowerMesh.userData.cornerTowerCount = 2;
    cornerTowerMesh.userData.towerCenters = [[4.41, 2.53], [-3.49, -1.81]];
  }
  add('c10-perimeter-cap-and-gate-timber', pema, caps, 'facade', whiteLift);

  // Low gilded roofs correspond to five documented copper-clad palace buildings.
  const roofSupports: THREE.BufferGeometry[] = [];
  const roofFinials: THREE.BufferGeometry[] = [];
  const pavilionBodies: THREE.BufferGeometry[] = [];
  const pavilionBands: THREE.BufferGeometry[] = [];
  const pavilionWindows: THREE.BufferGeometry[] = [];
  const eaveRails: THREE.BufferGeometry[] = [];
  let ridgeEndFinialCount = 0;
  let centralFinialCount = 0;
  for (const [index, roof] of [
    [-.46, -.84, 3.80, .89, .69, .18, .08],
    [-1.81, -.99, 3.474, .58, .44, .14, .10],
    [.58, -.93, 3.614, .53, .44, .145, .10],
    [-.98, -.02, 3.61, .58, .45, .13, .10],
    [.41, .064, 3.61, .50, .40, .128, .10],
  ].entries()) {
    const [x, z, deckY, width, depth, rise, pavilionH] = roof;
    const roofBase = deckY + pavilionH;
    const ridge = width * .29;
    const shape = (x0: number, z0: number, x1: number, z1: number, t: number): Point => [
      x + THREE.MathUtils.lerp(x0, x1, t),
      roofBase + rise * t ** 1.7 + .026 * (1 - t) * (Math.abs(x0) / (width / 2)) ** 2.8,
      z + THREE.MathUtils.lerp(z0, z1, t),
    ];
    const shell: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      shell.push(gridSurface(16, 9, (u, v) => {
        const ratio = s * (u * 2 - 1);
        return shape(ratio * width / 2, s * depth / 2, ratio * ridge, 0, v);
      }), gridSurface(11, 8, (u, v) =>
        shape(s * width / 2, -s * (u - .5) * depth, s * ridge, 0, v)));
      for (let a = -11; a <= 11; a++) {
        const u = a / 11;
        for (let j = 0; j < 4; j++) {
          const p = shape(u * width / 2, s * depth / 2, u * ridge, 0, j / 4);
          const q = shape(u * width / 2, s * depth / 2, u * ridge, 0, (j + 1) / 4);
          shell.push(bar([p[0], p[1] + .005, p[2]], [q[0], q[1] + .005, q[2]], .008, .011));
        }
      }
      eaveRails.push(
        box(width * 1.06, .020, .035, x, roofBase - .012, z + s * depth * .515),
        box(.035, .020, depth * 1.06, x + s * width * .515, roofBase - .012, z),
      );
      for (const sx of [-1, 1]) {
        const tipX = x + sx * width * .53;
        const tipZ = z + s * depth * .535;
        eaveRails.push(bar([tipX, roofBase - .008, tipZ],
          [tipX + sx * .035, roofBase + .028, tipZ + s * .03], .020, .018));
      }
      roofFinials.push(
        cylinder(.018, .012, .010, x + s * ridge, roofBase + rise, z, 10),
        new THREE.SphereGeometry(.012, 8, 5).translate(x + s * ridge, roofBase + rise + .018, z),
        cylinder(.005, .001, .030, x + s * ridge, roofBase + rise + .025, z, 8),
      );
      ridgeEndFinialCount++;
    }
    roofSupports.push(box(width * .87, .032, depth * .74, x, roofBase - .016, z));
    const bodyWidth = width * .78;
    const bodyDepth = depth * .64;
    pavilionBodies.push(
      box(bodyWidth, pavilionH, bodyDepth, x, deckY + pavilionH / 2, z),
    );
    pavilionBands.push(
      box(bodyWidth * 1.04, .014, bodyDepth * 1.04, x, deckY + pavilionH - .018, z),
      box(bodyWidth * 1.07, .012, bodyDepth * 1.07, x, deckY + pavilionH * .72, z),
    );
    const winY = deckY + pavilionH * .50;
    for (const side of [-1, 1]) {
      for (const at of [-.27, 0, .27]) {
        pavilionWindows.push(
          box(bodyWidth * .105, pavilionH * .34, .016,
            x + at * bodyWidth, winY, z + side * (bodyDepth / 2 + .010)),
          box(.016, pavilionH * .34, bodyDepth * .14,
            x + side * (bodyWidth / 2 + .010), winY, z + at * bodyDepth),
        );
      }
    }
    roofFinials.push(box(2 * ridge + .023, .020, .026, x, roofBase + rise + .006, z),
      cylinder(.020, .011, index === 0 ? Math.max(.028, 115.703 / 28 - roofBase - rise) : .078,
        x, roofBase + rise, z, 14));
    // A tiered lotus base / bulb / spike turns each plain rod into the
    // gilded victory finial seen over every pavilion roof.
    roofFinials.push(
      cylinder(.022, .016, .010, x, roofBase + rise + .004, z, 12),
      new THREE.SphereGeometry(.015, 8, 5).translate(x, roofBase + rise + .028, z),
      cylinder(.008, .002, .018, x, roofBase + rise + .038, z, 10),
    );
    centralFinialCount++;
    add('c08-gilded-canopy-' + (index + 1), gilt, shell, 'crown', roofLift, 'accent');
  }
  // A01/A10: the top storey has seven gilded roofs: five shan/hipped-rectangle
  // roofs (the five above) plus two hexagonal pyramidal pavilions. A01 gives
  // no per-pavilion coordinates; these two centres are the empty bays of the
  // red-hall roof visible in the south/east references, so the placement is a
  // modelling estimate rather than a survey coordinate.
  const hexCanopies = [
    { cx: -1.22, cz: -.55, deckY: 3.61, eaveR: .23, rise: .14, pavilionH: .10 },
    { cx: .70, cz: -.40, deckY: 3.61, eaveR: .23, rise: .14, pavilionH: .10 },
  ];
  for (const [hexIndex, hex] of hexCanopies.entries()) {
    const { cx, cz, deckY, eaveR, rise, pavilionH } = hex;
    const roofBase = deckY + pavilionH;
    const corners = Array.from({ length: 6 }, (_, k) => {
      const angle = Math.PI / 6 + k * Math.PI / 3;
      return [cx + Math.cos(angle) * eaveR, cz + Math.sin(angle) * eaveR] as [number, number];
    });
    const hexPoint = (a: [number, number], b: [number, number], u: number, v: number): Point => {
      const eaveX = THREE.MathUtils.lerp(a[0], b[0], u);
      const eaveZ = THREE.MathUtils.lerp(a[1], b[1], u);
      const cornerLift = .022 * Math.pow(Math.abs(2 * u - 1), 2.6) * Math.pow(1 - v, 1.6);
      return [
        THREE.MathUtils.lerp(eaveX, cx, v),
        roofBase + rise * Math.pow(v, 1.65) + cornerLift,
        THREE.MathUtils.lerp(eaveZ, cz, v),
      ];
    };
    const hexShell: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) {
      const a = corners[k];
      const b = corners[(k + 1) % 6];
      // 44 x 22 grid per facet plus tile ribs gives the new crowns the same
      // visual density as the five existing 9,408-vertex roof shells.
      hexShell.push(gridSurface(44, 22, (u, v) => hexPoint(a, b, u, v)));
      for (let rib = 0; rib < 9; rib++) {
        const u = (rib + .5) / 9;
        for (let j = 0; j < 4; j++) {
          const p = hexPoint(a, b, u, j / 4);
          const q = hexPoint(a, b, u, (j + 1) / 4);
          hexShell.push(bar([p[0], p[1] + .005, p[2]], [q[0], q[1] + .005, q[2]], .008, .011));
        }
      }
      eaveRails.push(bar([a[0], roofBase - .012, a[1]], [b[0], roofBase - .012, b[1]], .020, .030));
    }
    for (const [vx, vz] of corners) {
      const ox = vx - cx;
      const oz = vz - cz;
      eaveRails.push(bar([vx, roofBase - .008, vz],
        [vx + ox * .16, roofBase + .030, vz + oz * .16], .020, .018));
    }
    roofSupports.push(cylinder(eaveR * .72, eaveR * .72, .032, cx, roofBase - .032, cz, 6));
    const bodyR = eaveR * .62;
    pavilionBodies.push(cylinder(bodyR, bodyR * .93, pavilionH, cx, deckY, cz, 6));
    pavilionBands.push(
      cylinder(bodyR * 1.04, bodyR * 1.04, .014, cx, deckY + pavilionH - .025, cz, 6),
      cylinder(bodyR * 1.07, bodyR * 1.07, .012, cx, deckY + pavilionH * .72 - .006, cz, 6),
    );
    const winY = deckY + pavilionH * .5;
    for (let k = 0; k < 6; k++) {
      const angle = k * Math.PI / 3;
      const faceDistance = bodyR * .866 * .985;
      pavilionWindows.push(new THREE.BoxGeometry(bodyR * .44, pavilionH * .34, .012)
        .rotateY(angle)
        .translate(cx + Math.sin(angle) * faceDistance, winY, cz + Math.cos(angle) * faceDistance));
    }
    roofFinials.push(
      cylinder(.020, .011, .078, cx, roofBase + rise, cz, 12),
      cylinder(.022, .016, .010, cx, roofBase + rise + .004, cz, 12),
      new THREE.SphereGeometry(.015, 8, 5).translate(cx, roofBase + rise + .028, cz),
      cylinder(.008, .002, .018, cx, roofBase + rise + .038, cz, 10),
    );
    centralFinialCount++;
    add('c08-gilded-canopy-' + (6 + hexIndex), gilt, hexShell, 'crown', roofLift, 'accent');
  }
  const roundels: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    roundels.push(cylinder(.030, .027, .014, 0, 0, 0, 18).rotateX(Math.PI / 2)
      .translate(-1.53 + i * .204, 3.571, .545));
  }
  const roundelMesh = add('c06-red-frieze-gilt-roundels', gilt, roundels, 'facade', redLift, 'accent');
  if (roundelMesh) roundelMesh.userData.roundelCount = 12;
  // The real frieze above the red hall carries a gilded ornament tablet
  // between the two groups of medallions.
  const friezePlaque: THREE.BufferGeometry[] = [
    box(.44, .056, .022, -.37, 3.632, .548),
  ];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 7; col++) {
      friezePlaque.push(cylinder(.0085, .0075, .010, 0, 0, 0, 12).rotateX(Math.PI / 2)
        .translate(-.37 + (col - 3) * .056, 3.621 + row * .023, .5595));
    }
  }
  const friezePlaqueMesh = add('c06-red-frieze-gilded-ornament-tablet', gilt, friezePlaque, 'facade', redLift, 'accent');
  if (friezePlaqueMesh) friezePlaqueMesh.userData.bossCount = 14;
  const pavilionMesh = add('c08-gold-roof-pavilion-bodies', red, pavilionBodies, 'crown', roofLift);
  if (pavilionMesh) pavilionMesh.userData.pavilionCount = 7;
  add('c08-gold-roof-pavilion-windows', dark, pavilionWindows, 'facade', roofLift, 'dark');
  add('c08-gold-roof-pavilion-ochre-bands', ochre, pavilionBands, 'crown', roofLift);
  add('c08-ochre-support-bands', ochre, roofSupports, 'crown', roofLift);
  add('c08-upturned-gold-eave-rails', gilt, eaveRails, 'crown', roofLift, 'accent');
  const ridgeFinialsMesh = add('c08-ridge-caps-and-victory-finials', gilt, roofFinials, 'crown', roofLift, 'accent');
  if (ridgeFinialsMesh) {
    ridgeFinialsMesh.userData.ridgeEndFinialCount = ridgeEndFinialCount;
    ridgeFinialsMesh.userData.centralFinialCount = centralFinialCount;
    ridgeFinialsMesh.userData.goldRoofCount = 7;
    ridgeFinialsMesh.userData.hexRoofCount = 2;
  }
}

export function buildCheongWaDae(ctx: ArchitectureBuilderContext) {
  const glazed = (color: number) => pbrMat(ctx, {
    color, roughness: .42, metalness: .01, surface: 'glazedCeramic', clearcoat: .35, clearcoatRoughness: .38,
  });
  const blue = glazed(0x214d5b);
  const blueRidge = glazed(0x2b6572);
  const porchTile = glazed(0x245850);
  // 양성: the load-bearing ridge and hip rolls are finished in white lime
  // plaster, clearly distinct from the cobalt glazed tiles in every 2024 view.
  const ridgeWhite = stone(ctx, 0xe8e4d8, .88, 0, 'plaster');
  const granite = stone(ctx, 0xc9c8be, .83, 0, 'sandstone');
  const pale = stone(ctx, 0xe3ded0, .85, 0, 'sandstone');
  // A06: eave rafters (서까래) and flying rafters (부연) are GRC assemblies, not timber or stone.
  // Keep the unconfirmed bracket bodies (공포) on the original pale stone.
  const grc = stone(ctx, 0xd9d6ca, .86, 0, 'plaster');
  grc.name = 'cheong-wa-dae-grc';
  const darkGranite = stone(ctx, 0x9b9b91, .92, 0, 'masonry');
  const grass = stone(ctx, 0x465a36, .98, 0, 'plaster');
  const timber = stone(ctx, 0x603c31, .74, 0, 'timber');
  const green = stone(ctx, 0x3b6c60, .58, 0, 'lacquer');
  const indigo = stone(ctx, 0x327182, .61, 0, 'lacquer');
  const red = stone(ctx, 0xad6851, .62, 0, 'lacquer');
  const bronze = stone(ctx, 0x554639, .48, .56, 'bronze');
  const gold = stone(ctx, 0xb39654, .46, .50, 'gildedMetal');
  const glass = ctx.registerNightGlow(stone(ctx, 0x3f4744, .19, .08, 'architecturalGlass'), 0xffd6a0, .57, 0);
  const add = (id: string, mat: THREE.Material, pieces: THREE.BufferGeometry[], layer: ArchLayer, lift: Point,
    role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, pieces, layer, lift, role);
    if (mesh) mesh.name = 'cheong-wa-dae:' + id;
    return mesh;
  };
  const f: Point = [0, -.21, 0];
  const h: Point = [0, .35, 0];
  const plinth: THREE.BufferGeometry[] = [
    box(9.38, .048, 5.51, 0, .024, .41),
    box(8.66, .084, 3.71, 0, .068, -.13),
    box(4.47, .101, 3.36, 0, .102, -.18),
  ];
  const steps: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const rise = .023 * (i + 1);
    steps.push(box(1.97, rise, .116, 0, .052 + rise / 2, 2.57 - .112 * i));
  }
  steps.push(box(2.10, .064, .53, 0, .138, 1.91), box(2.32, .022, .094, 0, .062, 2.681),
    box(.13, .088, .59, 1.09, .092, 2.34), box(.13, .088, .59, -1.09, .092, 2.34),
    box(.78, .015, .84, 0, .054, 2.85));
  add('c01-raised-granite-platform', darkGranite, plinth, 'foundation', f);
  const treadMesh = add('c01-approach-and-ceremonial-treads', pale, steps, 'foundation', f);
  if (treadMesh) {
    treadMesh.userData.stepCount = 5;
    treadMesh.userData.landingTop = .170;
    treadMesh.userData.stairWidth = 1.97;
  }
  add('c01-lawn-and-slope', grass, [
    footprint([[-4.58, 1.72], [-1.17, 1.72], [-.69, 2.7], [-.47, 3.02], [-4.64, 3.07]], .05, .026),
    footprint([[1.17, 1.72], [4.62, 1.72], [4.64, 3.07], [.47, 3.02], [.69, 2.7]], .05, .026),
  ], 'foundation', f);
  // The 2024 landing views show a pair of seated granite guardian lions on
  // the top tread, just outside the centre bay.
  const guardianParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const gx = sx * .52;
    const gy = .170;
    const gz = 2.055;
    guardianParts.push(
      box(.118, .028, .118, gx, gy + .014, gz),
      new THREE.SphereGeometry(.046, 10, 8).scale(.86, 1.0, 1.22).translate(gx, gy + .078, gz - .004),
      new THREE.SphereGeometry(.040, 10, 8).scale(.98, 1.0, .92).translate(gx, gy + .132, gz + .014),
      new THREE.SphereGeometry(.016, 8, 6).translate(gx - .026, gy + .155, gz + .008),
      new THREE.SphereGeometry(.016, 8, 6).translate(gx + .026, gy + .155, gz + .008),
      new THREE.SphereGeometry(.015, 8, 6).scale(.9, .8, .8).translate(gx, gy + .128, gz + .050),
      new THREE.SphereGeometry(.017, 8, 6).scale(.85, .8, 1.1).translate(gx - .023, gy + .046, gz + .040),
      new THREE.SphereGeometry(.017, 8, 6).scale(.85, .8, 1.1).translate(gx + .023, gy + .046, gz + .040),
      bar([gx + sx * .028, gy + .058, gz - .040], [gx + sx * .050, gy + .128, gz - .030], .016, .016),
    );
  }
  const guardianMesh = add('c01-stair-guardian-lions', pale, guardianParts, 'foundation', f);
  if (guardianMesh) {
    guardianMesh.userData.guardianCount = 2;
    guardianMesh.userData.guardianCenters = [[-.52, 2.055], [.52, 2.055]];
    guardianMesh.userData.atLandingTop = .170;
  }
  // The two carved pale granite pillars on stepped bases flank the stair at
  // lawn level (clearly visible left and right of the porch in south-2024).
  const stonePillarParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const px = sx * 1.40;
    const pz = 2.52;
    const y0 = .052;
    stonePillarParts.push(
      box(.30, .052, .30, px, y0 + .026, pz),
      box(.24, .040, .24, px, y0 + .072, pz),
      box(.19, .05, .19, px, y0 + .117, pz),
      cylinder(.058, .048, .045, px, y0 + .142, pz, 16),
      cylinder(.042, .036, .24, px, y0 + .187, pz, 16),
      cylinder(.060, .050, .026, px, y0 + .427, pz, 16),
      cylinder(.046, .030, .04, px, y0 + .453, pz, 16),
      new THREE.SphereGeometry(.035, 10, 7).scale(.80, 1.22, .80).translate(px, y0 + .525, pz),
      cylinder(.013, .001, .050, px, y0 + .558, pz, 8),
      new THREE.SphereGeometry(.020, 8, 6).scale(1.0, .72, .62).translate(px, y0 + .235, pz + .040),
      new THREE.SphereGeometry(.017, 8, 6).scale(.9, .82, .60)
        .translate(px + sx * .008, y0 + .305, pz + .038),
      new THREE.SphereGeometry(.014, 8, 6).scale(.85, .85, .60)
        .translate(px - sx * .008, y0 + .365, pz + .034),
    );
  }
  const pillarMesh = add('c01-stair-flanking-stone-pillars', pale, stonePillarParts, 'foundation', f);
  if (pillarMesh) {
    pillarMesh.userData.pillarCount = 2;
    pillarMesh.userData.pillarCenters = [[-1.40, 2.52], [1.40, 2.52]];
    pillarMesh.userData.flankingStair = true;
  }

  // The 2024 stair photograph shows a pale granite balustrade with short
  // square newel posts, turned balusters and a heavy handrail: it descends
  // both sides of the five ceremonial treads, turns at the stair head and
  // continues along the top of the retaining wall. The earlier model had
  // only the two free-standing carved pillars and no stair edge protection.
  const balustrade: THREE.BufferGeometry[] = [];
  let balusterCount = 0;
  let balusterPostCount = 0;
  const addBalusterPost = (x: number, yBase: number, z: number) => {
    balustrade.push(
      box(.068, .020, .068, x, yBase + .010, z),
      box(.050, .196, .050, x, yBase + .098, z),
      box(.066, .014, .066, x, yBase + .203, z),
      new THREE.SphereGeometry(.023, 8, 6).scale(1, 1.12, 1).translate(x, yBase + .238, z),
    );
    balusterPostCount++;
  };
  const addBaluster = (x: number, yBase: number, z: number, height: number) => {
    balustrade.push(cylinder(.014, .010, height, x, yBase, z, 8));
    balusterCount++;
  };
  for (const sx of [-1, 1]) {
    // Horizontal run along the lawn-side terrace edge at the stair head.
    const terraceZ = 2.16;
    const terraceBase = .072;
    const xa = 1.00 * sx;
    const xb = 2.34 * sx;
    const span = Math.abs(xb - xa);
    const mid = (xa + xb) / 2;
    balustrade.push(
      box(span, .022, .046, mid, terraceBase + .011, terraceZ),
      box(span, .030, .054, mid, terraceBase + .171, terraceZ),
    );
    addBalusterPost(sx * 1.72, terraceBase, terraceZ);
    addBalusterPost(sx * 2.34, terraceBase, terraceZ);
    for (let x = 1.16; x < 2.30; x += .086) {
      if (Math.abs(x - 1.72) < .05 || Math.abs(x - 2.34) < .05) continue;
      addBaluster(sx * x, terraceBase + .024, terraceZ, .130);
    }
    // Sloping run down the side of the staircase.
    const zHi = 2.16;
    const zLo = 2.63;
    const yHi = .170;
    const yLo = .058;
    const rx = 1.00 * sx;
    balustrade.push(
      bar([rx, yLo + .150, zLo], [rx, yHi + .150, zHi], .040, .050),
      bar([rx, yLo + .014, zLo], [rx, yHi + .014, zHi], .052, .042),
    );
    addBalusterPost(rx, yHi, zHi);
    addBalusterPost(rx, yLo, zLo);
    addBalusterPost(rx, (yHi + yLo) / 2, (zHi + zLo) / 2);
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      addBaluster(rx, yHi + (yLo - yHi) * t + .030, zHi + (zLo - zHi) * t, .118);
    }
  }
  const balustradeMesh = add('c01-stair-and-terrace-stone-balustrade', pale, balustrade, 'foundation', f);
  if (balustradeMesh) {
    balustradeMesh.userData.balusterCount = balusterCount;
    balustradeMesh.userData.balusterPostCount = balusterPostCount;
    balustradeMesh.userData.stairRuns = 2;
    balustradeMesh.userData.terraceRuns = 2;
    balustradeMesh.userData.centreBayClearWidth = 1.93;
  }

  const frame = (panes: THREE.BufferGeometry[], mullions: THREE.BufferGeometry[], center: number, low: number,
    high: number, width: number, z: number, number: number) => {
    const height = high - low;
    const middle = (low + high) / 2;
    panes.push(box(width, height, .019, center, middle, z));
    for (let i = 0; i <= number; i++) mullions.push(box(.012, height + .018, .026,
      center + (i / number - .5) * width, middle, z + .013));
    for (const y of [low, low + height * .77, high]) {
      mullions.push(box(width + .018, .014, .027, center, y, z + .012));
    }
  };
  const diagonalLattice = (center: number, low: number, high: number, width: number, z: number,
    spacing: number, thick: number, depth: number) => {
    const out: THREE.BufferGeometry[] = [];
    const half = width / 2;
    const halfH = (high - low) / 2;
    const cy = (low + high) / 2;
    for (const slope of [1, -1]) {
      for (let d = -(half + halfH) + spacing * .5; d < half + halfH; d += spacing) {
        let x0: number;
        let x1: number;
        if (slope === 1) {
          x0 = Math.max(-half, -halfH - d);
          x1 = Math.min(half, halfH - d);
        } else {
          x0 = Math.max(-half, d - halfH);
          x1 = Math.min(half, d + halfH);
        }
        if (x1 - x0 < .016) continue;
        out.push(bar(
          [center + x0, cy + (slope === 1 ? x0 + d : -x0 + d), z],
          [center + x1, cy + (slope === 1 ? x1 + d : -x1 + d), z], thick, depth));
      }
    }
    return out;
  };
  const main: THREE.BufferGeometry[] = [];
  const mainPiers: THREE.BufferGeometry[] = [];
  const glassPanes: THREE.BufferGeometry[] = [];
  const metalFrames: THREE.BufferGeometry[] = [];
  const upperLattices: THREE.BufferGeometry[] = [];
  // The photo elevation gives the roof a dominant share of the two-storey
  // facade. Keep the 10-bay wall grid, but put the eave lower and let the
  // 八作 roof carry the silhouette instead of a deep parapet band.
  const hall = { w: 4.32, d: 3.18, z: -.18, eave: 1.17 };
  const paintedBands: THREE.BufferGeometry[] = [];
  for (const sign of [-1, 1]) {
    const wallZ = hall.d / 2;
    const place = (g: THREE.BufferGeometry) => g.rotateY(sign < 0 ? Math.PI : 0).translate(0, 0, hall.z);
    const panes: THREE.BufferGeometry[] = [];
    const mullions: THREE.BufferGeometry[] = [];
    const lattices: THREE.BufferGeometry[] = [];
    const bays = sign === 1 ? 10 : 8;
    const pitch = hall.w / bays;
    for (let i = 0; i < bays; i++) {
      const x = (i + .5 - bays / 2) * pitch;
      const outer: Plan[] = [[-pitch / 2, .15], [pitch / 2, .15], [pitch / 2, 1.092], [-pitch / 2, 1.092]];
      const hole: Plan[] = [[-.147, .237], [.147, .237], [.147, .531], [-.147, .531]];
      const upper: Plan[] = [[-.155, .668], [.155, .668], [.155, 1.004], [-.155, 1.004]];
      main.push(place(frameWithHole(outer.map(([u, y]): Plan => [u, Math.min(y, .618)]), hole, .066)
        .translate(x, 0, wallZ - .142)),
      place(frameWithHole(outer.map(([u, y]): Plan => [u, Math.max(y, .618)]), upper, .066)
        .translate(x, 0, wallZ - .142)));
      frame(panes, mullions, x, .237, .531, .294, wallZ - .13, 3);
      frame(panes, mullions, x, .668, 1.004, .31, wallZ - .13, 2);
      // 2024 close view: the upper-storey lights are dark bronze diamond
      // lattice screens with a narrow transom, not clear glazing.
      mullions.push(box(.318, .012, .028, x, .931, wallZ - .116));
      lattices.push(
        ...diagonalLattice(x, .672, .925, .30, wallZ - .116, .062, .0055, .006),
        ...diagonalLattice(x, .936, 1.000, .30, wallZ - .116, .030, .0045, .006),
        // A08: the lower storey high windows carry the same dark lattice screen.
        ...diagonalLattice(x, .241, .459, .294, wallZ - .116, .052, .0055, .006),
      );
      paintedBands.push(place(box(pitch * .88, .034, .018, x, .645, wallZ - .087)),
        place(box(pitch * .88, .026, .018, x, 1.020, wallZ - .087)));
    }
    for (let i = 0; i <= bays; i++) {
      const x = (i / bays - .5) * hall.w;
      mainPiers.push(place(box(.104, .442, .142, x, .371, wallZ - .016)),
        place(box(.139, .034, .161, x, .173, wallZ - .015)),
        place(box(.096, .412, .087, x, .861, wallZ - .035)));
    }
    glassPanes.push(...panes.map(place));
    metalFrames.push(...mullions.map(place));
    upperLattices.push(...lattices.map(place));
    mainPiers.push(place(box(hall.w + .09, .054, .21, 0, .616, wallZ - .062)),
      place(box(hall.w + .15, .036, .26, 0, 1.073, wallZ - .056)));
    main.push(box(.13, .938, hall.d - .055, sign * (hall.w / 2 - .036), .618, hall.z));
  }
  main.push(box(hall.w, .042, hall.d, 0, .596, hall.z), box(hall.w, .047, hall.d, 0, .171, hall.z),
    box(hall.w, .112, hall.d, 0, 1.060, hall.z));
  add('c02-two-storey-hall-and-wall-reveals', granite, main, 'structure', h);
  add('c05-granite-piers-and-flat-string-course', pale, mainPiers, 'structure', h);
  const hallPanesMesh = add('c09-hall-recessed-panes', glass, glassPanes, 'facade', h, 'glazing');
  if (hallPanesMesh) {
    hallPanesMesh.userData.frontBayCount = 10;
    hallPanesMesh.userData.rearBayCount = 8;
    hallPanesMesh.userData.storeys = 2;
  }
  add('c09-hall-bronze-mullions', bronze, metalFrames, 'facade', h);
  add('c09-blue-lacquer-window-bands', indigo, paintedBands, 'facade', h, 'accent');
  const windowLatticeMesh = add('c09-window-diamond-lattices', bronze, upperLattices, 'facade', h);
  if (windowLatticeMesh) {
    windowLatticeMesh.userData.latticeBarCount = upperLattices.length;
    windowLatticeMesh.userData.latticeFamily = 'diamond';
    windowLatticeMesh.userData.coversUpperStorey = true;
    windowLatticeMesh.userData.coversLowerStorey = true;
    windowLatticeMesh.userData.storeysCovered = 2;
  }

  buildKoreanPaljakRoof(ctx, blue, ridgeWhite, timber, grc, green, {
    id: 'c03-main-roof', cx: 0, cz: hall.z, yBase: hall.eave, w: 5.18, d: 3.72, ridgeW: 3.14, rise: .53,
    cornerLift: .150, ridgeCurve: .050, layer: 'crown', explode: [0, 1.12, 0], ridgeEndMat: blueRidge,
  });

  const porchLift: Point = [0, .43, .43];
  const porch: THREE.BufferGeometry[] = [];
  const porchY = .169;
  const porchZ = 2.011;
  for (const x of [-.79, -.29, .29, .79]) {
    porch.push(cylinder(.059, .052, .445, x, porchY + .026, porchZ, 24),
      cylinder(.076, .061, .028, x, porchY, porchZ, 24),
      box(.16, .02, .16, x, porchY + .009, porchZ),
      cylinder(.065, .077, .034, x, .616, porchZ, 20));
  }
  porch.push(box(1.73, .042, .155, 0, .662, porchZ));
  const porchColumnMesh = add('c04-four-round-porch-columns', pale, porch, 'structure', porchLift);
  if (porchColumnMesh) {
    porchColumnMesh.userData.columnCount = 4;
    porchColumnMesh.userData.columnCentersX = [-.79, -.29, .29, .79];
    porchColumnMesh.userData.bayCount = 3;
  }
  const entryPanes: THREE.BufferGeometry[] = [];
  const entryMullions: THREE.BufferGeometry[] = [];
  for (const [x, w, n] of [[-.51, .34, 2], [0, .60, 4], [.51, .34, 2]]) {
    frame(entryPanes, entryMullions, x, .183, .612, w, 1.474, n);
    for (const dx of [-.039, .039]) {
      entryMullions.push(box(.009, .063, .021, x + dx, .366, 1.496));
    }
  }
  add('c09-porch-recessed-glass', glass, entryPanes, 'facade', porchLift, 'glazing');
  add('c09-porch-door-frames-and-handles', bronze, entryMullions, 'facade', porchLift);
  buildKoreanPaljakRoof(ctx, porchTile, ridgeWhite, timber, grc, green, {
    id: 'c04-porch-roof', cx: 0, cz: 1.80, yBase: .681, w: 2.42, d: 1.01, ridgeW: .96, rise: .282,
    cornerLift: .087, ridgeCurve: .029, layer: 'crown', explode: porchLift, ridgeEndMat: blueRidge,
  });

  // A bracket run is built once in local coords (u along the wall, +z outward
  // from the roof centre) and turned to face its eave. The main hall needs
  // all four runs: the rear and side eaves carry the same 공포 / painted
  // bands as the south front in every exterior view, but the old builder
  // only placed the front run (the north elevation was left bare).
  type BracketRun = { yaw: number; span: number; count: number; out: number; cx: number; cz: number };
  const ornaments = (prefix: string, base: number, runs: BracketRun[], lift: Point) => {
    const heels: THREE.BufferGeometry[] = [];
    const heads: THREE.BufferGeometry[] = [];
    const detail: THREE.BufferGeometry[] = [];
    const edges: THREE.BufferGeometry[] = [];
    for (const run of runs) {
      const place = (g: THREE.BufferGeometry, z: number) => {
        g.translate(0, 0, z).rotateY(run.yaw).translate(run.cx, 0, run.cz);
        return g;
      };
      for (let i = 0; i < run.count; i++) {
        const x = ((i + .5) / run.count - .5) * run.span;
        heels.push(place(box(.043, .035, .092, x, base - .123, 0), run.out));
        for (let tier = 0; tier < 4; tier++) {
          const bw = .059 - tier * .004;
          const bd = .079 + tier * .033;
          const by = base - .100 + tier * .022;
          const bz = .020 + tier * .018;
          heads.push(place(box(bw, .019, bd, x, by, bz), run.out));
          detail.push(place(box(.039, .008, .005, x, base - .100 + tier * .022, .064 + tier * .035), run.out));
          // 공포 are pale granite with fine green painted edges. The old solid
          // teal blocks read far too heavy against the 2024 eave photographs.
          edges.push(
            place(box(bw + .004, .005, bd + .004, x, by + .0115, bz), run.out),
            place(box(bw + .004, .011, .004, x, by, bz + bd / 2 + .002), run.out),
          );
        }
      }
    }
    add(prefix + '-bearing-blocks', pale, heels, 'facade', lift);
    add(prefix + '-layered-brackets-and-rafter-heads', pale, heads, 'facade', lift);
    add(prefix + '-pigment-bands', indigo, detail, 'facade', lift);
    add(prefix + '-painted-edges', green, edges, 'facade', lift);
  };
  ornaments('c08-main-eave', 1.184, [
    { yaw: 0, span: 4.37, count: 37, out: 1.663, cx: 0, cz: hall.z },
    { yaw: Math.PI, span: 4.37, count: 37, out: 1.663, cx: 0, cz: hall.z },
    { yaw: Math.PI / 2, span: 3.23, count: 27, out: 2.25, cx: 0, cz: hall.z },
    { yaw: -Math.PI / 2, span: 3.23, count: 27, out: 2.25, cx: 0, cz: hall.z },
  ], [0, 1.12, 0]);
  ornaments('c08-porch-eave', .693, [
    { yaw: 0, span: 2.16, count: 16, out: .353, cx: 0, cz: 1.8 },
  ], porchLift);
  add('c08-entry-painted-beam', red, [box(1.85, .026, .051, 0, .637, 2.159),
    box(1.68, .018, .049, 0, .662, 2.178)], 'facade', porchLift);
  // Green / indigo Dancheong frieze panels above the three porch bays, with
  // the dark-green gilt-lettered nameboard centred over the entrance.
  const friezeFields: THREE.BufferGeometry[] = [];
  const friezeBorders: THREE.BufferGeometry[] = [];
  const friezeLozenges: THREE.BufferGeometry[] = [];
  for (const [cx0, w, motif] of [[-.54, .40, true], [.54, .40, true], [0, .50, false]] as const) {
    friezeFields.push(box(w, .044, .016, cx0, .648, 2.202));
    for (const dy of [-.027, .027]) friezeBorders.push(box(w + .012, .0055, .020, cx0, .648 + dy, 2.204));
    for (const dx of [-w / 2 - .003, w / 2 + .003]) friezeBorders.push(box(.0065, .057, .020, cx0 + dx, .648, 2.204));
    if (motif) {
      for (const m of [-1, 0, 1]) {
        friezeLozenges.push(box(.030, .030, .013, 0, 0, 0).rotateZ(Math.PI / 4)
          .translate(cx0 + m * .112, .648, 2.212));
        friezeLozenges.push(box(.016, .016, .014, 0, 0, 0).rotateZ(Math.PI / 4)
          .translate(cx0 + m * .112, .648, 2.216));
      }
    }
  }
  add('c08-porch-frieze-painted-panels', green, friezeFields, 'facade', porchLift);
  add('c08-porch-frieze-borders', pale, friezeBorders, 'facade', porchLift);
  const lozengeMesh = add('c08-porch-frieze-lozenges', indigo, friezeLozenges, 'facade', porchLift, 'accent');
  if (lozengeMesh) lozengeMesh.userData.lozengeCount = friezeLozenges.length;
  const plaqueFrame: THREE.BufferGeometry[] = [];
  const plaqueField: THREE.BufferGeometry[] = [];
  const plaqueMarks: THREE.BufferGeometry[] = [];
  plaqueFrame.push(box(.49, .056, .021, 0, .648, 2.209));
  plaqueField.push(box(.425, .041, .024, 0, .648, 2.213));
  for (let m = 0; m < 4; m++) {
    plaqueMarks.push(box(.028, .025, .012, -.132 + m * .088, .648, 2.228));
  }
  add('c08-porch-signboard-gold-frame', gold, plaqueFrame, 'facade', porchLift, 'accent');
  add('c08-porch-signboard-plaque', indigo, plaqueField, 'facade', porchLift);
  add('c08-porch-signboard-gilt-marks', gold, plaqueMarks, 'facade', porchLift, 'accent');
  const armProfile: Plan[] = [[-.035, .01], [.012, .005], [.045, .029], [.065, .061],
    [.101, .084], [.140, .075], [.169, .055], [.154, .082], [.117, .102], [.069, .095], [.028, .069], [-.032, .04]];
  const paintedArms: THREE.BufferGeometry[] = [];
  for (const x of [-.79, -.29, .29, .79]) {
    for (const y of [.597, .625]) {
      paintedArms.push(relief(armProfile, .034).rotateY(-Math.PI / 2).translate(x + .017, y, 2.057));
    }
  }
  add('c08-porch-curved-console-arms', green, paintedArms, 'facade', porchLift);

  for (const side of [-1, 1]) {
    const x = side * 3.62;
    const z = .59;
    const id = side < 0 ? 'sejong' : 'chungmu';
    const wingLift: Point = [side * .39, .32, 0];
    const masonry: THREE.BufferGeometry[] = [
      box(1.80, .078, 2.54, x, .104, z),
      // Stop the solid core behind the glazing; the old box reached z+1.685
      // and left the "recessed" doors floating 1.4 cm IN FRONT of its face.
      box(1.67, .55, 2.035, x, .43, z - .1875),
      // Close the new pocket at its two ends.
      box(.022, .55, .255, x - .835, .43, z + .9575),
      box(.022, .55, .255, x + .835, .43, z + .9575),
    ];
    const panes: THREE.BufferGeometry[] = [];
    const frames: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 4; i++) {
      const px = x + (i / 4 - .5) * 1.68;
      masonry.push(box(.081, .555, .11, px, .421, z + 1.192), box(.114, .028, .136, px, .159, z + 1.191));
      if (i < 4) {
        // A real wall-with-hole at the façade plane, with the bronze frames
        // and dark glass set 0.075 behind its outer face.
        const bay = px + .21;
        const bayOuter: Plan[] = [[-.21, .155], [.21, .155], [.21, .705], [-.21, .705]];
        const bayHole: Plan[] = [[-.158, .199], [.158, .199], [.158, .644], [-.158, .644]];
        masonry.push(frameWithHole(bayOuter, bayHole, .075).translate(bay, 0, z + 1.01));
        frame(panes, frames, bay, .199, .644, .316, z + 1.00, 3);
      }
    }
    add('c06-'+id+'-wing-piers-and-base', granite, masonry, 'structure', wingLift);
    add('c06-'+id+'-wing-recessed-doors', glass, panes, 'facade', wingLift, 'glazing');
    add('c06-'+id+'-wing-window-frames', bronze, frames, 'facade', wingLift);
    buildKoreanPaljakRoof(ctx, blue, ridgeWhite, timber, grc, green, {
      id: 'c06-' + id + '-wing-roof', cx: x, cz: z, yBase: .722, w: 2.92, d: 2.16, ridgeW: 1.79,
      rise: .280, cornerLift: .060, ridgeCurve: .025, yaw: Math.PI / 2, layer: 'crown', explode: wingLift,
      ridgeEndMat: blueRidge, gableMedallion: true,
    });
    const linkX = side * 2.50;
    add('c07-'+id+'-lower-connector', granite, [
      box(.76, .354, 1.73, linkX, .286, -.289), box(.82, .051, 1.80, linkX, .471, -.289),
    ], 'structure', wingLift);
    add('c07-'+id+'-connector-glazing', glass, [
      box(.38, .250, .019, linkX, .284, .581),
      box(.397, .193, .022, linkX, .299, -1.169),
    ], 'facade', wingLift, 'glazing');
  }
}
