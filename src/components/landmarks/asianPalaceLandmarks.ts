import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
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
} from './architecturalGeometry';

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
        const y0 = yBase + slopeY(v0, absU) + 0.012;
        const y1 = yBase + slopeY(v1, absU) + 0.012;
        ribs.push(bar([x0, y0, z0], [x1, y1, z1], .011, .010));
      }
      if (i > 0 && i < ribCount) {
        const z = cz + side * (halfD + .003);
        const x = cx + s * halfW;
        const y = yBase + slopeY(0, absU) + .011;
        ribs.push(cylinder(.008, .008, .007, 0, 0, 0, 7)
          .rotateX(Math.PI / 2).translate(x, y, z + .004));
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
        ribs.push(bar(hipPoint(s, j * hipTopV / 4, .012), hipPoint(s, (j + 1) * hipTopV / 4, .012), .009, .009));
      }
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
      if (yaw !== 0) {
        const centerY = yBase + (baseH + peakH) / 2;
        const medallion = (r: number, x: number) =>
          cylinder(r, r, .015, 0, 0, 0, 28).rotateZ(-side * Math.PI / 2).translate(cx + gableX + side * x, centerY, cz);
        underTrim.push(medallion(.083, .003));
        gableWalls.push(medallion(.067, .018));
        underTrim.push(medallion(.054, .033));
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
  }

  // Timber rafter soffit & subtle Korean Dancheong painted eave underside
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
    }
  }
  const mount = (name: string, material: THREE.Material, geometry: THREE.BufferGeometry[]) => {
    if (yaw) geometry.forEach(g => g.translate(-cx, 0, -cz).rotateY(yaw).translate(cx, 0, cz));
    const mesh = bunch(ctx, material, geometry, layer, explode);
    if (mesh) mesh.name = `cheong-wa-dae:${id}-${name}`;
  };
  mount('glazed-shell-and-tiles', tileMat, [...tileShells, ...ribs]);
  mount('crest-and-ridge-endcaps', ridgeMat, ridgeParts);
  mount('gables', gableMat, gableWalls);
  mount('soffit-and-ridge-bedding', soffitMat, underTrim);
  mount('painted-rafters', dancheongMat, dancheongBand);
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
  const earth = stone(ctx, 0x6f6751, .96, 0, 'sandstone');
  const bedrock = stone(ctx, 0x61574b, .95, 0, 'masonry');
  const vegetation = stone(ctx, 0x4f5d3d, .97, 0, 'plaster');
  const paving = stone(ctx, 0xb0a28a, .93, .0, 'sandstone');
  const dark = stone(ctx, 0x2f2520, .84, 0, 'timber');
  const fabric = stone(ctx, 0x422c24, .93, .0, 'timber');
  const pema = stone(ctx, 0x512b22, .95, 0, 'timber');
  const stain = stone(ctx, 0xc7bc9d, .97, 0, 'plaster');
  const gilt = pbrMat(ctx, {color: 0xbf8e32, roughness: .32, metalness: .76, surface: 'gildedMetal'});
  const ochre = stone(ctx, 0xba8445, .92, 0, 'plaster');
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
  for (const band of [2, 3, 4]) {
    const ring = slope[band];
    for (let point = 0; point < ring.outline.length; point++) {
      const a = ring.outline[point];
      const b = ring.outline[(point + 1) % ring.outline.length];
      if ((a[1] + b[1]) * .5 < .35) continue;
      slopeTerraceWalls.push(bar([a[0] * 1.006, ring.y + .032, a[1] * 1.006],
        [b[0] * 1.006, ring.y + .032, b[1] * 1.006], .064, .075));
      slopeTerraceCaps.push(bar([a[0] * 1.004, ring.y + .070, a[1] * 1.004],
        [b[0] * 1.004, ring.y + .070, b[1] * 1.004], .030, .036));
    }
    for (let n = 0; n < 5; n++) {
      const point = Math.floor(variation(band * 41 + n * 17) * ring.outline.length);
      const [x, z] = ring.outline[point];
      if (z < .8) continue;
      slopeRockOutcrops.push(new THREE.DodecahedronGeometry(.095 + .045 * variation(n * 29 + band))
        .scale(1.55, .66, .9).translate(x * 1.002, ring.y + .036, z * 1.002));
    }
  }
  add('c01-stone-terraces-and-retaining-walls', white, slopeTerraceWalls, 'foundation', foundation);
  add('c01-terrace-pema-cap-lines', pema, slopeTerraceCaps, 'foundation', foundation);
  add('c01-broken-rock-outcrops', bedrock, slopeRockOutcrops, 'foundation', foundation);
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

  const friezes = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const windowWood = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const windowScreens = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const lintels = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
  const parapets = {white: [] as THREE.BufferGeometry[], red: [] as THREE.BufferGeometry[]};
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
      for (const [row, count] of rows.entries()) {
        const columnScale = block.red ? 1.55 : 1.85;
        const columns = face === 0
          ? Math.max(3, Math.round(count * columnScale))
          : Math.max(4, Math.round(count * span / w * (face === 2 ? .81 : .69) * columnScale));
        const pitch = span / columns;
        const y = bottomOfWindows + row * rowHeight;
        for (let col = 0; col < columns; col++) {
          const left = -span / 2 + pitch * col;
          const center = left + pitch / 2;
          const outside = rectangle(left, y, left + pitch, y + rowHeight);
          const hasWindow = col > 0 && col < columns - 1
            && (col * 5 + row * 7 + face * 3 + salt) % 17 !== 0;
          if (!hasWindow) {
            shells.push(pose(relief(outside, skin)));
            continue;
          }
          const width = Math.min(pitch * .36, .062);
          const sill = y + rowHeight * .20;
          const head = y + rowHeight * .84;
          const opening: Plan[] = [[center - width / 2, sill], [center + width / 2, sill],
            [center + width * .43, head], [center - width * .43, head]];
          shells.push(pose(frameWithHole(outside, opening, skin)));
          const frame: Plan[] = [[center - width * .65, sill - .008], [center + width * .65, sill - .008],
            [center + width * .56, head + .007], [center - width * .56, head + .007]];
          windowWood[color].push(pose(frameWithHole(frame, opening, .026), .064));
          windowScreens[color].push(pose(relief(opening, .016), .010),
            pose(box(.008, head - sill, .013, center, (head + sill) / 2, .030)));
          lintels[color].push(pose(box(width + .033, .015, .083, center, head + .018, .080)),
            pose(box(width + .023, .012, .052, center, sill - .010, .082)));
        }
      }
      friezes[color].push(pose(box(span + .036, .086, .104, 0, height - .042, .040)),
        pose(box(span + .042, .018, .126, 0, height + .004, .045)));
      if (!block.red && bottomOfWindows > .33) {
        for (let j = 2; j < 22; j++) {
          const center = (j / 23 - .5) * span;
          const thin = .0025 + (j % 3) * .0018;
          const y = bottomOfWindows - .042 - (j % 4) * .032;
          drips.push(pose(relief([[center, y], [center + thin, y - .11 - .019 * (j % 5)],
            [center + thin * 2, y + .012]], .0014), .0744));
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
    add(block.name, block.red ? red : white, shells, 'structure', lift);
  }
  add('c06-white-roof-parapets', pema, parapets.white, 'facade', whiteLift);
  add('c06-red-roof-parapets', pema, parapets.red, 'facade', redLift);
  add('c06-white-pema-friezes', pema, friezes.white, 'facade', whiteLift);
  add('c06-red-pema-friezes', pema, friezes.red, 'facade', redLift);
  const whiteWindowMesh = add('c07-white-timber-casings', dark, windowWood.white, 'facade', whiteLift, 'dark');
  if (whiteWindowMesh) {
    whiteWindowMesh.userData.whiteWindowBand = { startFraction: .69, endFraction: 1 };
  }
  add('c07-red-timber-casings', dark, windowWood.red, 'facade', redLift, 'dark');
  add('c07-white-recessed-shutters', fabric, windowScreens.white, 'facade', whiteLift, 'recess');
  add('c07-red-recessed-shutters', fabric, windowScreens.red, 'facade', redLift, 'recess');
  add('c07-white-sills-and-hoods', dark, lintels.white, 'facade', whiteLift, 'dark');
  add('c07-red-sills-and-hoods', pema, lintels.red, 'facade', redLift, 'dark');
  add('c09-lime-finish-vertical-runs', stain, drips, 'facade', whiteLift);

  // The entrance turn at the east edge of the palace opens into a 1,500 m² court.
  const courtX = 2.59;
  const courtZ = 1.43;
  const courtW = 1.37;
  const courtD = 1500 / (28 * 28 * courtW);
  const courtY = 2.074;
  const courtRock: Plan[] = [[1.78, .74], [3.68, .46], [4.00, 1.92], [3.62, 2.18], [1.87, 1.98]];
  const courtLedge: Plan[] = [[1.92, .75], [3.25, .73], [3.32, 1.90], [3.19, 2.07], [1.99, 2.10]];
  add('c01-deyangshar-rock-buttress', bedrock, [loftPlans(courtRock, courtLedge, .50, 1.58)], 'foundation', foundation);
  const guard: THREE.BufferGeometry[] = [
    box(courtW, .556, courtD, courtX, courtY - .287, courtZ),
    box(courtW, .119, .065, courtX, courtY + .056, courtZ + courtD / 2 - .032),
    box(.065, .15, courtD, courtX + courtW / 2 - .033, courtY + .070, courtZ),
    box(.062, .146, .47, courtX - courtW / 2, courtY + .068, courtZ - .44),
  ];
  add('c03-deyangshar-platform-walls', white, guard, 'structure', whiteLift);
  add('c03-deyangshar-ramped-earth-deck', paving, [box(courtW, .024, courtD, courtX, courtY - .011, courtZ)],
    'structure', whiteLift);
  const galleryZ = .91;
  const gateOutline: Plan[] = [[-.33, courtY], [.33, courtY], [.33, 2.489], [-.33, 2.489]];
  const gateHole: Plan[] = [[-.19, courtY + .012], [.19, courtY + .012], [.172, 2.399], [-.172, 2.399]];
  add('c03-east-court-doorway', white, [frameWithHole(gateOutline, gateHole, .139).translate(2.57, 0, galleryZ - .09)],
    'structure', whiteLift);
  const portalTreads: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    portalTreads.push(box(.53, .022 * (i + 1), .047, 2.57, courtY + .011 * (i + 1), 1.458 - .045 * i));
  }
  add('c03-court-treads', dark, portalTreads, 'facade', whiteLift);
  add('c03-court-portal-jamb-and-eave', dark, [
    bar([2.38, courtY, 1.05], [2.395, 2.398, 1.05], .034, .047),
    bar([2.76, courtY, 1.05], [2.745, 2.398, 1.05], .034, .047),
    box(.59, .045, .287, 2.57, 2.418, 1.045),
  ], 'facade', whiteLift);

  const stairs: THREE.BufferGeometry[] = [];
  const stairWalls: THREE.BufferGeometry[] = [];
  const route: Point[] = [[3.90, .27, 2.92], [1.34, .66, 2.68], [3.43, 1.08, 2.45],
    [1.26, 1.50, 2.26], [2.54, 1.89, 1.98], [2.54, 2.075, 1.25]];
  for (let index = 1; index < route.length; index++) {
    const a = new THREE.Vector3(...route[index - 1]);
    const b = new THREE.Vector3(...route[index]);
    const delta = b.clone().sub(a);
    const width = index === 5 ? .178 : .193;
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
  add('c02-south-switchback-tread-surfaces', paving, stairs, 'structure', routeLift);
  add('c02-south-switchback-retaining-cheeks', white, stairWalls, 'structure', routeLift);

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
  add('c10-enclosure-wall-and-south-gate', white, perimeter, 'foundation', foundation);
  add('c10-southeast-and-northwest-corner-towers', white, towers, 'structure', whiteLift);
  add('c10-perimeter-cap-and-gate-timber', pema, caps, 'facade', whiteLift);

  // Low gilded roofs correspond to five documented copper-clad palace buildings.
  const roofSupports: THREE.BufferGeometry[] = [];
  const roofFinials: THREE.BufferGeometry[] = [];
  const pavilionBodies: THREE.BufferGeometry[] = [];
  const pavilionBands: THREE.BufferGeometry[] = [];
  const pavilionWindows: THREE.BufferGeometry[] = [];
  const eaveRails: THREE.BufferGeometry[] = [];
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
      roofFinials.push(cylinder(.014, .008, .047, x + s * ridge, roofBase + rise, z, 12));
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
    add('c08-gilded-canopy-' + (index + 1), gilt, shell, 'crown', roofLift, 'accent');
  }
  const roundels: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    roundels.push(cylinder(.030, .027, .014, 0, 0, 0, 18).rotateX(Math.PI / 2)
      .translate(-1.53 + i * .204, 3.571, .561));
  }
  add('c06-red-frieze-gilt-roundels', gilt, roundels, 'facade', redLift, 'accent');
  const pavilionMesh = add('c08-gold-roof-pavilion-bodies', red, pavilionBodies, 'crown', roofLift);
  if (pavilionMesh) pavilionMesh.userData.pavilionCount = 5;
  add('c08-gold-roof-pavilion-windows', dark, pavilionWindows, 'facade', roofLift, 'dark');
  add('c08-gold-roof-pavilion-ochre-bands', ochre, pavilionBands, 'crown', roofLift);
  add('c08-ochre-support-bands', ochre, roofSupports, 'crown', roofLift);
  add('c08-upturned-gold-eave-rails', gilt, eaveRails, 'crown', roofLift, 'accent');
  add('c08-ridge-caps-and-victory-finials', gilt, roofFinials, 'crown', roofLift, 'accent');
}

export function buildCheongWaDae(ctx: ArchitectureBuilderContext) {
  const glazed = (color: number) => pbrMat(ctx, {
    color, roughness: .42, metalness: .01, surface: 'glazedCeramic', clearcoat: .35, clearcoatRoughness: .38,
  });
  const blue = glazed(0x214d5b);
  const blueRidge = glazed(0x2b6572);
  const porchTile = glazed(0x245850);
  const granite = stone(ctx, 0xc9c8be, .83, 0, 'sandstone');
  const pale = stone(ctx, 0xe3ded0, .85, 0, 'sandstone');
  const darkGranite = stone(ctx, 0x9b9b91, .92, 0, 'masonry');
  const grass = stone(ctx, 0x465a36, .98, 0, 'plaster');
  const timber = stone(ctx, 0x603c31, .74, 0, 'timber');
  const green = stone(ctx, 0x3b6c60, .58, 0, 'lacquer');
  const indigo = stone(ctx, 0x327182, .61, 0, 'lacquer');
  const red = stone(ctx, 0xad6851, .62, 0, 'lacquer');
  const bronze = stone(ctx, 0x554639, .48, .56, 'bronze');
  const glass = ctx.registerNightGlow(stone(ctx, 0x3f4744, .19, .08, 'architecturalGlass'), 0xffd6a0, .57, 0);
  const add = (id: string, mat: THREE.Material, pieces: THREE.BufferGeometry[], layer: ArchLayer, lift: Point,
    role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, pieces, layer, lift, role);
    if (mesh) mesh.name = 'cheong-wa-dae:' + id;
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
  add('c01-approach-and-ceremonial-treads', pale, steps, 'foundation', f);
  add('c01-lawn-and-slope', grass, [
    footprint([[-4.58, 1.72], [-1.17, 1.72], [-.69, 2.7], [-.47, 3.02], [-4.64, 3.07]], .05, .026),
    footprint([[1.17, 1.72], [4.62, 1.72], [4.64, 3.07], [.47, 3.02], [.69, 2.7]], .05, .026),
  ], 'foundation', f);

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
  const main: THREE.BufferGeometry[] = [];
  const mainPiers: THREE.BufferGeometry[] = [];
  const glassPanes: THREE.BufferGeometry[] = [];
  const metalFrames: THREE.BufferGeometry[] = [];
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
      frame(panes, mullions, x, .668, 1.004, .31, wallZ - .13, 4);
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
    mainPiers.push(place(box(hall.w + .09, .054, .21, 0, .616, wallZ - .062)),
      place(box(hall.w + .15, .036, .26, 0, 1.073, wallZ - .056)));
    main.push(box(.13, .938, hall.d - .055, sign * (hall.w / 2 - .036), .618, hall.z));
  }
  main.push(box(hall.w, .042, hall.d, 0, .596, hall.z), box(hall.w, .047, hall.d, 0, .171, hall.z),
    box(hall.w, .112, hall.d, 0, 1.060, hall.z));
  add('c02-two-storey-hall-and-wall-reveals', granite, main, 'structure', h);
  add('c05-granite-piers-and-flat-string-course', pale, mainPiers, 'structure', h);
  add('c09-hall-recessed-panes', glass, glassPanes, 'facade', h, 'glazing');
  add('c09-hall-bronze-mullions', bronze, metalFrames, 'facade', h);
  add('c09-blue-lacquer-window-bands', indigo, paintedBands, 'facade', h, 'accent');

  buildKoreanPaljakRoof(ctx, blue, blueRidge, timber, pale, green, {
    id: 'c03-main-roof', cx: 0, cz: hall.z, yBase: hall.eave, w: 5.18, d: 3.72, ridgeW: 3.14, rise: .53,
    cornerLift: .150, ridgeCurve: .050, layer: 'crown', explode: [0, 1.12, 0],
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
  add('c04-four-round-porch-columns', pale, porch, 'structure', porchLift);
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
  buildKoreanPaljakRoof(ctx, porchTile, green, timber, pale, green, {
    id: 'c04-porch-roof', cx: 0, cz: 1.80, yBase: .681, w: 2.42, d: 1.01, ridgeW: .96, rise: .282,
    cornerLift: .087, ridgeCurve: .029, layer: 'crown', explode: porchLift,
  });

  const ornaments = (prefix: string, width: number, base: number, depth: number, count: number, lift: Point) => {
    const heels: THREE.BufferGeometry[] = [];
    const heads: THREE.BufferGeometry[] = [];
    const detail: THREE.BufferGeometry[] = [];
    for (let i = 0; i < count; i++) {
      const x = ((i + .5) / count - .5) * width;
      heels.push(box(.043, .035, .092, x, base - .123, depth - .087));
      for (let tier = 0; tier < 4; tier++) {
        heads.push(box(.059 - tier * .004, .019, .079 + tier * .033, x, base - .100 + tier * .022, depth - .067 + tier * .018));
        detail.push(box(.039, .008, .005, x, base - .100 + tier * .022, depth - .023 + tier * .035));
      }
    }
    add(prefix + '-bearing-blocks', pale, heels, 'facade', lift);
    add(prefix + '-layered-brackets-and-rafter-heads', green, heads, 'facade', lift);
    add(prefix + '-pigment-bands', indigo, detail, 'facade', lift);
  };
  ornaments('c08-main-eave', 4.37, 1.184, 1.57, 37, [0, 1.12, 0]);
  ornaments('c08-porch-eave', 2.16, .693, 2.24, 16, porchLift);
  add('c08-entry-painted-beam', red, [box(1.85, .026, .051, 0, .637, 2.159),
    box(1.68, .018, .049, 0, .662, 2.178)], 'facade', porchLift);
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
      box(1.80, .078, 2.54, x, .104, z), box(1.67, .55, 2.30, x, .43, z - .055),
    ];
    const panes: THREE.BufferGeometry[] = [];
    const frames: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 4; i++) {
      const px = x + (i / 4 - .5) * 1.68;
      masonry.push(box(.081, .555, .11, px, .421, z + 1.192), box(.114, .028, .136, px, .159, z + 1.191));
      if (i < 4) frame(panes, frames, px + .213, .199, .644, .316, z + 1.109, 3);
    }
    add('c06-'+id+'-wing-piers-and-base', granite, masonry, 'structure', wingLift);
    add('c06-'+id+'-wing-recessed-doors', glass, panes, 'facade', wingLift, 'glazing');
    add('c06-'+id+'-wing-window-frames', bronze, frames, 'facade', wingLift);
    buildKoreanPaljakRoof(ctx, blue, blueRidge, timber, pale, green, {
      id: 'c06-' + id + '-wing-roof', cx: x, cz: z, yBase: .722, w: 2.92, d: 2.16, ridgeW: 1.79,
      rise: .280, cornerLift: .060, ridgeCurve: .025, yaw: Math.PI / 2, layer: 'crown', explode: wingLift,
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
