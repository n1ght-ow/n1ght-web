import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  bar, box, bunch, cylinder, footprint, frameWithHole, gridSurface, lathe,
  loftPlans, relief, sphere, stone, type Plan, type Point,
} from '../engine/architecturalGeometry';

const METRE = 8.2 / 172.5;
const TAU = 2 * Math.PI;
type Geometry = THREE.BufferGeometry;

function lancet(width: number, bottom: number, spring: number, top: number): Plan[] {
  const x = width / 2;
  const crown = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(x, spring), new THREE.Vector2(x * .84, top - .22 * (top - spring)),
    new THREE.Vector2(0, top),
  ).getPoints(5);
  return [[-x, bottom], [x, bottom], ...crown.map(({ x, y }): Plan => [x, y]),
    ...crown.slice(0, -1).reverse().map(({ x, y }): Plan => [-x, y])];
}

function mount(geo: Geometry, centre: Plan, angle: number) {
  return geo.rotateY(angle).translate(centre[0], 0, centre[1]);
}

export function buildSagradaFamilia(ctx: ArchitectureBuilderContext) {
  const aged = stone(ctx, 0x988271, .88, 0, 'sandstone');
  const wall = stone(ctx, 0xb5a28c, .84, 0, 'masonry');
  const light = stone(ctx, 0xcebaa0, .8, 0, 'masonry');
  const roof = stone(ctx, 0xb1a38e, .84, 0, 'masonry');
  const white = stone(ctx, 0xe7e0d1, .29, 0, 'glazedCeramic');
  const bronze = stone(ctx, 0x626653, .55, .53, 'bronze');
  const green = stone(ctx, 0x3b6148, .35, 0, 'glazedCeramic');
  const blue = stone(ctx, 0x36678a, .3, 0, 'glazedCeramic');
  const amber = stone(ctx, 0xb97d2d, .3, 0, 'glazedCeramic');
  const red = stone(ctx, 0x9f4432, .3, 0, 'glazedCeramic');
  const glass = ctx.registerNightGlow(stone(ctx, 0x455850, .26, .1, 'architecturalGlass'), 0xe7b76a, .55, 0);
  const star = ctx.registerNightGlow(stone(ctx, 0xd2dfe4, .15, .12, 'architecturalGlass'), 0xf1e7ce, 1.25, .16);

  const add = (name: string, mat: THREE.Material, geos: Geometry[],
    layer: Parameters<typeof bunch>[3], lift: Point = [0, 9, 0], role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, geos.map((g) => g.scale(METRE, METRE, METRE)), layer,
      new THREE.Vector3(...lift).multiplyScalar(METRE).toArray(), role);
    if (mesh) mesh.name = 'sagrada-familia:' + name;
    return mesh;
  };
  const bays: Geometry[] = [];
  const pane: Geometry[] = [];
  const tops: Geometry[] = [];
  const crockets: Geometry[] = [];
  const windowBay = (centre: Plan, angle: number, span: number, y: number, eave: number, peak: number) => {
    const width = span * .72;
    const opening = lancet(width, y + .72, eave - 3, peak - 1.85);
    const outside: Plan[] = [[-span / 2, y], [span / 2, y],
      [span / 2, eave], [0, peak], [-span / 2, eave]];
    const place = (g: Geometry) => mount(g, centre, angle);
    bays.push(place(frameWithHole(outside, opening, .9)));
    pane.push(place(relief(opening, .10).translate(0, 0, -.23)));
    for (const x of [-.23 * width, 0, .23 * width]) {
      bays.push(place(box(.12, eave - y - 2, .28, x, (y + eave) / 2 - .16, .10)));
    }
    bays.push(place(box(width + .22, .22, .44, 0, y + .72, .86)));
  };
  const roseWindow = (centre: Plan, angle: number, y: number, r: number) => {
    const place = (g: Geometry) => mount(g, centre, angle);
    for (let i = 0; i < 14; i++) {
      const a = i * TAU / 14;
      const leaf: Point = [Math.cos(a) * r * .74, y + Math.sin(a) * r * .74, 1.06];
      bays.push(place(bar([0, y, 1.06], leaf, .085)));
    }
    bays.push(place(new THREE.TorusGeometry(r, .082, 5, 28).translate(0, y, 1.06)),
      place(new THREE.TorusGeometry(r * .74, .07, 5, 28).translate(0, y, 1.06)));
  };

  // Axes follow the crossing. The long interior arm is 90 m and the transverse one 60 m.
  add('c01-plinth', aged, [footprint([
    [-43, -16], [-36, -16], [-36, -42], [-20, -42], [-12, -46.8], [12, -46.8],
    [24, -36], [35, -31], [35, 22], [25, 22], [25, 47], [10, 50],
    [-10, 50], [-25, 47], [-25, 22], [-43, 22],
  ], 0, .72)], 'foundation', [0, -1.5, 0]);
  add('c01-nave-and-crossing', wall, [
    box(43.5, 29, 68, 0, 15.2, 9.1),
    box(59.8, 38, 21.8, 0, 19.2, 0),
    box(23.8, 21, 56, 0, 39.1, 15.1),
    // The tower cluster rises from a stepped saddle roof. Keeping a 66 m
    // rectangular deck here exposed a flat block from above.
    box(24.8, 22, 23, 0, 49, 0),
  ], 'structure');

  const roofSlopes: Geometry[] = [];
  const roofRibs: Geometry[] = [];
  const roofCourses: Geometry[] = [];
  const roofCrests: Geometry[] = [];
  const roofFinials: Geometry[] = [];
  const roofFinialBases: Geometry[] = [];

  // Low aisle roofs climb from the 30 m aisle cornice to the clerestory.
  // Their pitch, not a flat extrusion cap, defines the stepped silhouette in
  // the east/southeast photograph.
  for (const side of [-1, 1]) {
    const inner = side * 11.85;
    const outer = side * 21.78;
    roofSlopes.push(relief([
      [inner, 49.0], [outer, 30.25], [outer, 29.48], [inner, 48.18],
    ], 68).translate(0, 0, -24.9));
    roofCrests.push(box(.15, .13, 68, outer, 30.24, 9.1));
    for (let z = -24.2; z <= 42.7; z += 1.15) {
      roofRibs.push(bar([inner, 48.95, z], [outer, 30.30, z], .082, .058));
    }
    for (let step = 1; step < 18; step++) {
      const t = step / 18;
      roofCourses.push(bar([
        THREE.MathUtils.lerp(inner, outer, t),
        THREE.MathUtils.lerp(48.95, 30.30, t),
        -24.6,
      ], [
        THREE.MathUtils.lerp(inner, outer, t),
        THREE.MathUtils.lerp(48.95, 30.30, t),
        42.8,
      ], .048, .035));
    }
    for (let z = -21; z <= 41; z += 6.8) {
      roofFinialBases.push(cylinder(.46, .29, 1.35, outer, 30.25, z, 8));
      roofFinials.push(sphere(.50, outer, 31.57, z, 8, 6));
    }
  }

  // The high nave is a genuinely pitched stone roof with a continuous ridge.
  const naveEave = 49.6;
  const naveRidge = 56.25;
  roofSlopes.push(relief([
    [-11.92, naveEave], [11.92, naveEave], [0, naveRidge],
  ], 56).translate(0, 0, -12.9));
  roofCrests.push(box(1.10, .34, 56, 0, naveRidge + .05, 15.1));
  for (const side of [-1, 1]) {
    for (let z = -12.2; z <= 42.5; z += 1.15) {
      roofRibs.push(bar([side * 11.86, naveEave, z], [0, naveRidge, z], .085, .060));
    }
    for (let step = 1; step < 9; step++) {
      const t = step / 9;
      roofCourses.push(bar([
        side * 11.86 * (1 - t),
        THREE.MathUtils.lerp(naveEave, naveRidge, t),
        -12.5,
      ], [
        side * 11.86 * (1 - t),
        THREE.MathUtils.lerp(naveEave, naveRidge, t),
        42.7,
      ], .052, .038));
    }
  }
  for (let z = -10; z <= 41; z += 7.1) {
    roofFinialBases.push(cylinder(.72, .46, 2.2, 0, naveRidge + .23, z, 8));
    roofFinials.push(sphere(.84, 0, naveRidge + 2.55, z, 8, 6));
  }

  // Both transept arms resolve into a saddle roof. The crossing skirt covers
  // the former square deck and carries the central tower without a visible gap.
  for (const side of [-1, 1]) {
    const profile: Plan[] = [[-10.86, 38.28], [0, 45.12], [10.86, 38.28]];
    roofSlopes.push(relief(profile, 17.5).rotateY(Math.PI / 2)
      .translate(side < 0 ? -29.9 : 12.4, 0, 0));
    for (let x = side < 0 ? -29.2 : 13.1; x <= (side < 0 ? -13.1 : 29.2); x += 1.15) {
      roofRibs.push(
        bar([x, 38.34, -10.80], [x, 45.08, 0], .080, .058),
        bar([x, 45.08, 0], [x, 38.34, 10.80], .080, .058),
      );
    }
    for (const zSign of [-1, 1]) {
      for (let step = 1; step < 7; step++) {
        const t = step / 7;
        const z = zSign * 10.86 * (1 - t);
        const y = THREE.MathUtils.lerp(38.34, 45.08, t);
        roofCourses.push(bar([
          side < 0 ? -29.5 : 12.5, y, z,
        ], [
          side < 0 ? -12.5 : 29.5, y, z,
        ], .050, .036));
      }
    }
  }
  roofCrests.push(box(59.8, .32, 1.05, 0, 45.16, 0));

  const crossingOuter: Plan[] = [[-12.4, -11.5], [12.4, -11.5], [12.4, 11.5], [-12.4, 11.5]];
  const crossingInner: Plan[] = [[-6.55, -6.15], [6.55, -6.15], [6.55, 6.15], [-6.55, 6.15]];
  roofSlopes.push(loftPlans(crossingOuter, crossingInner, 60, 65.5));
  for (const [x, z] of crossingOuter) {
    roofCrests.push(bar([x, 60.08, z], [x * .53, 65.46, z * .535], .15, .12));
    roofFinialBases.push(cylinder(.50, .28, 1.65, x * .96, 60.18, z * .96, 8));
    roofFinials.push(sphere(.55, x * .96, 62.0, z * .96, 8, 6));
  }
  for (let z = -9.8; z <= 9.8; z += 2.45) {
    for (const side of [-1, 1]) {
      roofRibs.push(bar([side * 12.3, 60.12, z], [side * 6.5, 65.38, z * .535], .073, .052));
    }
  }
  add('c02-aisle-and-transept-stone-roofs', roof, roofSlopes, 'structure', [0, 8, 0]);
  add('c02-radial-roof-tile-ribs', roof, roofRibs, 'structure', [0, 8, 0]);
  add('c02-roof-tile-courses', roof, roofCourses, 'structure', [0, 8, 0]);
  add('c02-nave-and-transept-ridges', light, roofCrests, 'structure', [0, 9, 0]);
  add('c02-ridge-finial-bases', wall, roofFinialBases, 'crown', [0, 11, 0]);
  add('c02-trencadis-ridge-fruit', amber, roofFinials, 'crown', [0, 11, 0], 'accent');

  for (const side of [-1, 1]) {
    for (const z of [15, 22.5, 30, 37.5]) {
      windowBay([side * 22.20, z], side * Math.PI / 2, 7.5, 2, 29, 35);
      windowBay([side * 12.20, z], side * Math.PI / 2, 7.5, 33.6, 49, 55);
      roseWindow([side * 22.20, z], side * Math.PI / 2, 18.2, 1.80);
      roseWindow([side * 12.20, z], side * Math.PI / 2, 46.0, 1.53);
      bays.push(box(1.4, 31.8, 1.36, side * 22.4, 16.6, z - 3.75));
      tops.push(cylinder(.68, .16, 3.6, side * 22.9, 34.7, z, 8),
        cylinder(.59, .12, 4.2, side * 12.8, 53.3, z, 8));
      const ridge: Plan[] = [[-3.67, 28.5], [3.67, 28.5], [0, 35]];
      tops.push(mount(relief(ridge, 10.1), [side * 12.25, z], side * Math.PI / 2));
      for (const offset of [-2.7, 2.7]) {
        bays.push(bar([side * 22.7, 29.5, z + offset], [side * 12.8, 45.5, z + offset], .66, .9));
      }
      crockets.push(sphere(.62, side * 22.9, 38.15, z, 10, 6));
    }
    for (const x of [-26.25, -18.75, 18.75, 26.25]) {
      windowBay([x, side * 11.4], side < 0 ? Math.PI : 0, 7.5, 7, 36.5, 44);
    }
  }

  for (const [width, eave, ridge, start, length] of [
    [24.8, 48.8, 54.2, 10.7, 33.2],
    [23.2, 37.9, 49, -29.8, 59.6],
  ]) {
    const pitched = relief([[-width / 2, eave], [width / 2, eave], [0, ridge]], length);
    tops.push(width === 24.8 ? pitched.translate(0, 0, start) : pitched.rotateY(Math.PI / 2).translate(start, 0, 0));
  }

  // Seven polygonal chapel bays share the apse; converging buttresses remain in front of the glass.
  const apseZ = -24;
  const apseR = 21;
  const apseMosaic: Geometry[][] = [[], [], [], []];
  const apseFigures: Geometry[] = [];
  const boundary: Plan[] = Array.from({ length: 8 }, (_, index) => {
    const a = Math.PI * index / 7;
    return [apseR * Math.cos(a), apseZ - apseR * Math.sin(a)];
  });
  const apse: Geometry[] = [footprint(boundary.map(([x, z]) => [x * .95, apseZ + (z - apseZ) * .95]), .74, 27)];
  for (let index = 0; index < 7; index++) {
    const a = Math.PI * (index + .5) / 7;
    const angle = Math.PI / 2 + a;
    const r = apseR * Math.cos(Math.PI / 14);
    const centre: Plan = [r * Math.cos(a), apseZ - r * Math.sin(a)];
    windowBay(centre, angle, 2 * apseR * Math.sin(Math.PI / 14), 2, 26.7, 32.5);
    const inner: Plan = [centre[0] * .65, apseZ + (centre[1] - apseZ) * .65];
    windowBay(inner, angle, 6.2, 28, 48, 54.8);
    // Trencadís triangle fields on the apse gables (north-apse photograph,
    // 2025). Without them the seven gables read as a blank stone cone.
    for (const [shardX, shardY, shardW, shardH, up, colour] of [
      [-2.68, 46.4, .72, 1.0, 1, 0], [2.68, 46.4, .72, 1.0, 1, 1],
      [-2.62, 47.9, .64, .96, 0, 2], [2.62, 47.9, .64, .96, 0, 3],
      [0, 53.1, .88, .95, 1, 1],
    ] as const) {
      const tri: Plan[] = up
        ? [[shardX - shardW / 2, shardY], [shardX + shardW / 2, shardY], [shardX, shardY + shardH]]
        : [[shardX - shardW / 2, shardY + shardH], [shardX + shardW / 2, shardY + shardH], [shardX, shardY]];
      apseMosaic[colour].push(mount(relief(tri, .16).translate(0, 0, .95), inner, angle));
    }
    const [px, pz] = [centre[0] * 1.05, apseZ + (centre[1] - apseZ) * 1.05];
    apse.push(
      cylinder(.89, .57, 27, px, .72, pz, 7),
      cylinder(.66, .08, 7, px, 27.7, pz, 7),
      bar([px, 25.2, pz], [inner[0], 39.6, inner[1]], .95, 1.65),
      bar([px, 30.8, pz], [inner[0], 43.2, inner[1]], .46, .76),
    );
    crockets.push(sphere(.48, px, 34.9, pz, 8, 5));
    const fan: Plan[] = [boundary[index], boundary[index + 1], [0, apseZ]];
    tops.push(footprint(fan.map(([x, z]) => [x * .93, apseZ + (z - apseZ) * .93]), 30, .65));
    // North-apse photograph: a white figure crowns each upper gable. Add a
    // representative standing figure (body + head + arms) on the 54.8 m apex.
    apseFigures.push(
      lathe([[.34, 0], [.40, .38], [.31, 1.05], [.20, 1.52], [.09, 1.78]],
        inner[0], 54.86, inner[1], 10),
      sphere(.25, inner[0], 54.86 + 2.02, inner[1], 10, 8),
      bar([inner[0] - .27, 55.95, inner[1]], [inner[0] - .55, 55.55, inner[1]], .12, .15),
      bar([inner[0] + .27, 55.95, inner[1]], [inner[0] + .52, 55.6, inner[1]], .12, .15),
    );
  }
  apse.push(footprint(boundary.map(([x, z]) => [x * .59, apseZ + (z - apseZ) * .59]), 24, 45));
  const apseMesh = add('c01-seven-apse-chapels', wall, apse, 'structure');
  if (apseMesh) {
    apseMesh.userData.chapelCount = 7;
    apseMesh.userData.radialBays = boundary.length - 1;
  }
  add('c02-apse-trencadis-blue', blue, apseMosaic[0], 'facade', [0, 10, 0], 'accent');
  add('c02-apse-trencadis-amber', amber, apseMosaic[1], 'facade', [0, 10, 0], 'accent');
  add('c02-apse-trencadis-green', green, apseMosaic[2], 'facade', [0, 10, 0], 'accent');
  add('c02-apse-trencadis-red', red, apseMosaic[3], 'facade', [0, 10, 0], 'accent');
  add('c02-bays-and-reveals', light, bays, 'facade', [0, 10, 0]);
  add('c02-setback-glass', glass, pane, 'facade', [0, 10, 0], 'glazing');
  add('c02-roof-slopes-and-pinnacles', roof, tops, 'structure', [0, 13, 0]);
  add('c02-mosaic-fruit', amber, crockets, 'crown', [0, 13, 0], 'accent');
  add('c02-apse-gable-figures', white, apseFigures, 'crown', [0, 13, 0], 'accent');

  // Nativity: the portal axes are north (Hope), centre (Charity), and south (Faith).
  {
    const place = (g: Geometry) => mount(g, [30, 0], Math.PI / 2);
    const frames: Geometry[] = [];
    const backing: Geometry[] = [];
    const figures: Geometry[] = [];
    const portalTrim: Geometry[] = [];
    const portalSculpture: Geometry[] = [];
    let voussoirCount = 0;
    let figureCount = 0;
    for (const [localX, span, top] of [[15, 9.8, 28.4], [0, 13.6, 38.5], [-15, 9.2, 26.8]]) {
      const opening = lancet(span * .63, .80, 6.2, top * .38);
      const upper = lancet(span * .47, top * .46, top * .65, top * .81);
      const outer = lancet(span, .66, top * .64, top);
      const stonework = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
      for (const hole of [opening, upper]) {
        stonework.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
      }
      frames.push(place(new THREE.ExtrudeGeometry(stonework, { depth: 3.4, bevelEnabled: false }).translate(localX, 0, .08)));
      backing.push(place(relief(opening, .19).translate(localX, 0, .10)));
      backing.push(place(relief(upper, .14).translate(localX, 0, .55)));
      const openingSill = top * .46;
      frames.push(place(box(span * .47, .32, .53, localX, openingSill, 3.25)),
        place(box(.24, top * .25, .51, localX, openingSill + top * .125, 3.06)));
      const voussoirs = opening.slice(2, -2);
      for (let i = 0; i < voussoirs.length - 1; i++) {
        const [ax, ay] = voussoirs[i];
        const [bx, by] = voussoirs[i + 1];
        portalTrim.push(place(bar([ax, ay, 3.43], [bx, by, 3.43],
          .25 + .035 * (i % 2), .49)));
        voussoirCount++;
      }
      const topPoint = opening.reduce((best, point) => point[1] > best[1] ? point : best, opening[0]);
      portalTrim.push(place(box(.48, .58, .64, topPoint[0], topPoint[1] - .20, 3.48)));
      for (const side of [-1, 1]) {
        const sx = localX + side * span * .35;
        const sy = openingSill + .72;
        portalTrim.push(place(new THREE.TorusGeometry(.42, .075, 6, 20)
          .translate(sx, sy, 3.52)));
        for (let spoke = 0; spoke < 8; spoke++) {
          const a = spoke * TAU / 8;
          portalTrim.push(place(bar([sx, sy, 3.47],
            [sx + Math.cos(a) * .47, sy + Math.sin(a) * .47, 3.47], .055, .10)));
        }
      }
      for (const side of [-1, 1]) {
        const fx = localX + side * span * .34;
        const fy = openingSill + 1.15;
        portalSculpture.push(
          place(lathe([[.23, 0], [.29, .44], [.27, .94], [.20, 1.32],
            [.12, 1.61], [.035, 1.77]], fx, fy, 3.57, 10)),
          place(sphere(.185, fx, fy + 1.94, 3.57, 9, 7)),
          place(bar([fx - .10, fy + 1.48, 3.57], [fx - .42, fy + 1.10, 3.57], .085, .11)),
          place(bar([fx + .10, fy + 1.48, 3.57], [fx + .38, fy + 1.28, 3.57], .080, .10)),
        );
        figureCount++;
        for (let grape = 0; grape < 5; grape++) {
          const gx = fx + (grape - 2) * .19;
          const gy = fy - .34 + Math.abs(grape - 2) * .11;
          portalSculpture.push(place(sphere(.12, gx, gy, 3.68, 8, 6)));
        }
      }
      for (const s of [-1, 1]) {
        frames.push(place(cylinder(.70, .52, top * .36, localX + s * span * .35, .75, 3.13, 9)));
        for (let n = 0; n < 13; n++) {
          const t = n / 12;
          const radius = .66 + .2 * Math.cos(n * 2.1);
          const x = localX + s * span * (.42 - .39 * t ** 1.8);
          const bulge = 3.5 + .9 * Math.sin(Math.PI * t);
          figures.push(place(new THREE.DodecahedronGeometry(radius).scale(1.02, 1.7, .78)
            .translate(x, 3.5 + (top - 3.5) * t, bulge)));
        }
      }
    }
    // Booklet 6 p.2: the outer portals are not free-standing screens. Each is
    // set in the continuous stone massif of the Nativity facade. The model's
    // 3.4 m extruded portal frames for Faith and Hope stood 8 m in front of the
    // nave wall; these deep buttress returns tie the piers back to that wall,
    // keeping the existing aisle window bays open behind the portals.
    const massif: Geometry[] = [];
    for (const [localX, span, top] of [[15, 9.8, 28.4], [-15, 9.2, 26.8]] as const) {
      const outline = lancet(span, .66, top * .64, top);
      const shoulder = (dx: number) => {
        let y = .66;
        for (let i = 0; i < outline.length; i++) {
          const [ax, ay] = outline[i];
          const [bx, by] = outline[(i + 1) % outline.length];
          if (dx < Math.min(ax, bx) - 1e-6 || dx > Math.max(ax, bx) + 1e-6) continue;
          const t = Math.abs(bx - ax) < 1e-6 ? 0 : (dx - ax) / (bx - ax);
          y = Math.max(y, ay + (by - ay) * t);
        }
        return y;
      };
      for (const [x0, x1] of [[localX - span / 2, localX - 2.7], [localX + 2.7, localX + span / 2]]) {
        massif.push(place(relief([[x0, .66], [x1, .66], [x1, shoulder(x1 - localX)],
          [x0, shoulder(x0 - localX)]], 8.5).translate(0, 0, -8.3)));
      }
      massif.push(place(relief([[localX - 2.7, .66], [localX + 2.7, .66],
        [localX + 2.7, 1.98], [localX - 2.7, 1.98]], 8.5).translate(0, 0, -8.3)));
    }
    add('c03-nativity-facade-massif', wall, massif, 'facade', [10, 10, 0]);
    const cypress = place(lathe([[.48, 0], [1.95, 1], [2.08, 4], [1.32, 9], [.48, 13], [.05, 14.4]],
      0, 37.5, 3.1, 20));
    add('c03-nativity-portals', aged, [...frames, ...figures], 'facade', [10, 10, 0]);
    add('c03-nativity-recesses', bronze, backing, 'facade', [10, 10, 0], 'recess');
    const voussoirMesh = add('c03-nativity-archivolts-rosettes-and-keystones', light,
      portalTrim, 'facade', [10, 10, 0]);
    if (voussoirMesh) voussoirMesh.userData.voussoirCount = voussoirCount;
    const sculptureMesh = add('c03-nativity-sculpture-frieze-and-grapes', light,
      portalSculpture, 'facade', [10, 10, 0]);
    if (sculptureMesh) sculptureMesh.userData.figureCount = figureCount;
    add('c03-tree-of-life', green, [cypress], 'crown', [11, 13, 0], 'accent');
    const birds: Geometry[] = [];
    for (const [x, y, z] of [[-1.25, 41.5, 4.32], [1.28, 43.1, 4.5], [-.95, 45.2, 4.26], [.7, 47, 4.06], [-.36, 49, 3.8]]) {
      birds.push(place(sphere(.27, x, y, z, 8, 6)),
        place(bar([x - .44, y + .19, z], [x + .43, y + .14, z], .12, .18)));
    }
    birds.push(place(box(2.2, .30, .30, 0, 52.22, 3.10)), place(box(.31, 2.2, .28, 0, 52.13, 3.1)));
    add('c03-cypress-birds-and-cross', white, birds, 'crown', [11, 13, 0], 'accent');
    // Booklet 6 p.2: the central portal ends with the cypress (already there);
    // the sea end has a rock from Montserrat and the northern end Eucharistic
    // sprigs with the all-seeing eye and the all-powerful hand.
    const portalFinials: Geometry[] = [];
    for (const [rx, ry, rz, s] of [[-.35, 27.5, 1.6, 1.02], [.62, 27.8, 1.55, .78],
      [-.05, 28.75, 1.62, .62], [-.7, 28.85, 1.56, .52], [.62, 28.7, 1.5, .56]] as const) {
      portalFinials.push(place(new THREE.DodecahedronGeometry(s).scale(1.12, 1.25, .92)
        .translate(-15 + rx, ry + .55, rz + 2.8)));
    }
    portalFinials.push(place(new THREE.ConeGeometry(.34, 1.35, 6).translate(-15.05, 29.9, 4.4)));
    // the towers begin directly behind the outer portals; the symbolic finials
    // stand on corbels on the facade plane so they read in front of the shafts
    portalFinials.push(place(box(2.1, .42, 1.5, -15, 27.05, 3.75)));
    portalFinials.push(
      place(box(1.25, .4, 1.35, 15, 28.25, 3.95)),
      place(bar([15, 28.5, 4.6], [15, 30.65, 4.6], .19, .24)),
      place(new THREE.CylinderGeometry(.42, .42, .12, 16).rotateX(Math.PI / 2).translate(15, 30.88, 4.66)),
    );
    for (const s of [-1, 1]) {
      portalFinials.push(place(bar([15 + s * .18, 30.55, 4.58], [15 + s * .72, 32.2, 4.58], .085, .1)));
      for (let g = 0; g < 4; g++) {
        const t = .25 + g * .2;
        portalFinials.push(place(sphere(.115, 15 + s * (.18 + .54 * t), 30.58 + 1.63 * t, 4.6, 6, 5)));
      }
    }
    portalFinials.push(
      place(new THREE.TorusGeometry(.36, .075, 6, 24).translate(15, 32.92, 4.66)),
      place(sphere(.11, 15, 32.92, 4.66, 8, 6)),
      place(box(.42, .46, .16, 15, 33.62, 4.66)),
    );
    for (const [f, lean] of [[-.24, -.22], [-.08, -.07], [.08, .07], [.24, .22]] as const) {
      portalFinials.push(place(bar([15 + f, 33.8, 4.66], [15 + f + lean, 34.32, 4.66], .085, .12)));
    }
    add('c03-nativity-portal-finials', light, portalFinials, 'crown', [11, 13, 0], 'accent');
  }

  // Passion: six large supports, each taking three upper ribs.
  {
    const place = (g: Geometry) => mount(g, [-30, 0], -Math.PI / 2);
    const columns: Geometry[] = [];
    const upper: Geometry[] = [];
    const entablature: Geometry[] = [
      place(box(44, 1.05, 3.5, 0, 17.9, 6.65)),
      place(box(44, .4, 5.0, 0, 18.5, 2.5)),
      place(bar([-22, 24, 6.25], [0, 35.1, 6.25], .82, 1.32)),
      place(bar([22, 24, 6.25], [0, 35.1, 6.25], .82, 1.32)),
    ];
    for (const x of [-20, -12.7, -4.7, 4.7, 12.7, 20]) {
      const head = x * .89;
      columns.push(place(cylinder(1.24, 1.11, 1.15, x, .7, 11.2, 8)),
        place(bar([x, 1.6, 11.2], [head, 17.35, 7.15], 1.43, 1.61)));
      for (const offset of [-1.1, 0, 1.1]) {
        const top = (head + offset) * .96;
        upper.push(place(bar([head + offset, 18.40, 7.25], [top, 34.7 - .49 * Math.abs(top), 6.24], .38, .55)));
      }
    }
    const doors: Geometry[] = [];
    for (const x of [-12.8, 0, 12.9]) {
      const w = x ? 5.2 : 7.8;
      const h = x ? 8.2 : 9.6;
      const opening: Plan[] = [[-w / 2, .72], [w / 2, .72], [w / 2, h], [-w / 2, h]];
      entablature.push(place(frameWithHole([[-w / 2 - 1.05, .7], [w / 2 + 1.05, .7],
        [w / 2 + 1.05, h + 2], [-w / 2 - 1.05, h + 2]], opening, 1.85).translate(x, 0, 0)));
      for (const s of [-1, 1]) {
        doors.push(place(box(w / 2 - .09, h - .74, .15, x + s * w / 4, (h + .74) / 2, .25)));
      }
    }
    // Booklet 7: the Passion façade is the only one with a pediment. It is a
    // closed tympanum held behind the eighteen columns, plus the Chi-Rho and
    // INRI tablet on the centre. The old model only had two raking beams and
    // let the sky show through the gable.
    const pediment: Geometry[] = [
      place(relief([[-22.1, 23.95], [22.1, 23.95], [0, 35.12]], 1.2).translate(0, 0, 4.75)),
      place(box(45.0, .66, 1.7, 0, 24.05, 5.35)),
      place(box(35.0, .30, 1.2, 0, 26.45, 5.34)),
    ];
    const pedimentSymbols: Geometry[] = [
      place(new THREE.TorusGeometry(1.7, .2, 6, 28).translate(0, 29.4, 5.98)),
      place(box(.34, 3.35, .26, 0, 29.4, 6.02)),
      place(box(2.45, .34, .26, 0, 29.4, 6.02)),
      place(box(4.9, .92, .38, 0, 32.75, 5.99)),
      place(box(3.2, .2, .42, 0, 32.60, 6.04)),
      place(box(1.9, .2, .42, 0, 32.94, 6.04)),
    ];
    const lowerColumns = add('c04-six-passion-columns', light, columns, 'facade', [-12, 12, 0]);
    if (lowerColumns) lowerColumns.userData.columnCount = 6;
    const upperColumns = add('c04-eighteen-pediment-columns', light, upper, 'facade', [-12, 12, 0]);
    if (upperColumns) upperColumns.userData.columnCount = 18;
    add('c04-passion-beams-and-jambs', wall, entablature, 'facade', [-12, 12, 0]);
    add('c04-bronze-doors', bronze, doors, 'facade', [-12, 12, 0], 'recess');
    add('c04-passion-pediment-tympanum', wall, pediment, 'facade', [-12, 12, 0]);
    const pedimentSymbolMesh = add('c04-passion-pediment-chi-rho-inri', light,
      pedimentSymbols, 'facade', [-12, 12, 0]);
    if (pedimentSymbolMesh) pedimentSymbolMesh.userData.symbol = 'chi-rho + INRI';
    add('c04-pediment-cross', light, [place(box(1.1, 7.5, .9, 0, 38.85, 6.25)),
      place(box(4.25, .83, .9, 0, 40.37, 6.25))], 'crown', [-12, 12, 0]);
    // Booklet 7 p.3: three angels stand at the foot of the gable cross.
    const crossAngels: Geometry[] = [];
    const angelFigure = (x: number, y: number, z: number, scale: number) => {
      crossAngels.push(
        place(lathe([[.20, 0], [.28, .34], [.29, .82], [.20, 1.12], [.08, 1.28]]
          .map(([r, h]): Plan => [r * scale, h * scale]), x, y, z, 9)),
        place(sphere(.16 * scale, x, y + 1.46 * scale, z, 8, 6)),
      );
      for (const side of [-1, 1]) {
        crossAngels.push(place(bar(
          [x + side * .15 * scale, y + 1.03 * scale, z],
          [x + side * .43 * scale, y + .90 * scale, z], .06 * scale, .085 * scale)));
      }
    };
    angelFigure(0, 35.12, 6.95, 1.28);
    angelFigure(-1.35, 34.44, 6.55, 1.16);
    angelFigure(1.35, 34.44, 6.55, 1.16);
    const crossAngelsMesh = add('c04-pediment-cross-angels', light, crossAngels, 'crown', [-12, 12, 0]);
    if (crossAngelsMesh) crossAngelsMesh.userData.figureCount = 3;
    // Booklet 7 pp.2-4: behind the eighteen columns the pediment gallery has
    // the Empty Tomb group in front of the central Resurrection stained-glass
    // window. Before this round the gallery read as a blank wall.
    const resurrectionStone: Geometry[] = [];
    const resurrectionGlass: Geometry[] = [];
    const resurrectOuter = lancet(4.6, 18.95, 21.8, 23.78);
    const resurrectInner = lancet(3.85, 19.25, 21.66, 23.42);
    resurrectionStone.push(place(frameWithHole(resurrectOuter, resurrectInner, .3).translate(0, 0, -.12)));
    resurrectionGlass.push(place(relief(resurrectInner, .08).translate(0, 0, .02)));
    for (const x of [-.66, .66]) {
      resurrectionStone.push(place(box(.12, 2.55, .18, x, 20.28, .12)));
    }
    resurrectionStone.push(place(box(3.86, .13, .18, 0, 21.62, .12)),
      place(new THREE.TorusGeometry(.62, .07, 5, 22).translate(0, 22.45, .12)),
      place(box(.11, 1.16, .16, 0, 22.45, .12)),
    );
    add('c04-passion-resurrection-window', light, resurrectionStone, 'facade', [-12, 12, 0]);
    add('c04-passion-resurrection-glazing', glass, resurrectionGlass, 'facade', [-12, 12, 0], 'glazing');

    const emptyTomb: Geometry[] = [];
    emptyTomb.push(place(box(2.55, .85, 1.25, -.7, 19.13, 1.25)),
      place(new THREE.CylinderGeometry(.8, .8, .42, 18).rotateX(Math.PI / 2).translate(1.18, 19.6, 1.35)));
    // the angel seated on the rolled stone
    emptyTomb.push(place(lathe([[.22, 0], [.31, .45], [.3, 1.05], [.2, 1.45], [.08, 1.72]],
      1.18, 20.38, 1.3, 10)),
      place(sphere(.235, 1.18, 22.33, 1.3, 10, 8)));
    for (const s of [-1, 1]) {
      emptyTomb.push(place(new THREE.DodecahedronGeometry(.62).scale(.42, 1.5, .92)
        .rotateZ(s * .55).translate(1.18 + s * .62, 21.55, 1.2)));
    }
    // the three women bringing spices
    for (const [fx, fh] of [[-1.72, 1.86], [-.8, 2.0], [.08, 1.74]] as const) {
      emptyTomb.push(place(lathe([[.2, 0], [.3, .42], [.27, fh * .62], [.17, fh * .84], [.07, fh]],
        fx, 18.72, 2.5, 10)),
        place(sphere(.225, fx, 18.72 + fh + .22, 2.5, 10, 8)));
    }
    const emptyTombMesh = add('c04-passion-empty-tomb', light, emptyTomb, 'facade', [-12, 12, 0]);
    if (emptyTombMesh) {
      emptyTombMesh.userData.figureCount = 4;
      emptyTombMesh.userData.sculptureGroup = 'Empty Tomb';
    }
  }

  // Remaining Glory-facing stonework and the construction boundary.
  {
    const geos: Geometry[] = [];
    const lintels: Geometry[] = [];
    for (const side of [-1, 1]) {
      geos.push(box(6.5, 19.8, 3.2, side * 18.5, 10.62, 45.3),
        box(4.2, 11.5, 1.8, side * 9.6, 6.47, 46.1),
        box(6.6, 5.6, 2.4, side * 13.15, 3.52, 47.1));
      lintels.push(box(6.6, 1.05, 3.48, side * 18.5, 20.55, 45.3));
    }
    geos.push(box(15, 8.7, 1.8, 0, 13.05, 44.9), box(15.5, 2.5, 2.6, 0, 2.12, 46.3));
    for (let i = 0; i < 4; i++) lintels.push(box(18 - i, .26, .62, 0, .44 + i * .23, 49 - i * .49));
    add('c05-glory-construction', light, geos, 'facade', [0, 6, 8]);
    add('c05-glory-sills-and-steps', aged, lintels, 'facade', [0, 6, 8]);
  }

  const bellStone = [[], []] as Geometry[][];
  const bellRib = [[], []] as Geometry[][];
  const bellFinial = [[], []] as Geometry[][];
  const bellMosaic = [[], []] as Geometry[][];
  const bellCrownPinnacles = [[], []] as Geometry[][];
  for (const side of [-1, 1]) {
    const index = side === 1 ? 1 : 0;
    const ribCount = side === 1 ? 12 : 14;
    const heights = side === 1 ? [99, 107, 107, 100] : [107, 112, 112, 107];
    for (const [n, top] of heights.entries()) {
      const x = side * (n === 0 || n === 3 ? 29.7 : 29.05);
      const z = -14.6 + n * 9.7;
      const shoulder = 27;
      const neck = top - 9.3;
      const courses = 23;
      const radiusAt = (t: number) => 4.5 * Math.pow(1 - .89 * t, .64);
      const point = (t: number, a: number, inset = 0): Point => {
        const square = Math.max(0, 1 - 4.5 * t);
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        const bend = (1 + square * (1 / Math.max(Math.abs(dx), Math.abs(dz)) - 1));
        const r = (radiusAt(t) - inset) * bend;
        return [x + r * dx, shoulder + (neck - shoulder) * t, z + r * dz];
      };
      bellStone[index].push(footprint([[x - 4.4, z - 4.4], [x + 4.4, z - 4.4],
        [x + 4.4, z + 4.4], [x - 4.4, z + 4.4]], 19, 8.04));
      for (let rib = 0; rib < ribCount; rib++) {
        const ang = -TAU * rib / ribCount;
        const step = TAU / ribCount;
        bellRib[index].push(gridSurface(courses, 4, (u, v) => point(u, ang - step * (v - .5) * .27)));
        for (let row = 0; row < courses; row++) {
          if (row >= courses - 2 || (row < 3 && rib % 2 === 1)) {
            bellStone[index].push(gridSurface(1, 4, (u, v) => point((row + u) / courses, ang - step * v)));
          } else {
            bellStone[index].push(gridSurface(1, 4, (u, v) =>
              point((row + .57 * u) / courses, ang - step * v, (1 - u) * .64)));
          }
        }
      }
      bellFinial[index].push(cylinder(1.05, .79, 4, x, neck, z, 10),
        cylinder(.78, 1.23, 2.3, x, top - 5.32, z, 10),
        sphere(1.22, x, top - 2.39, z, 12, 9),
        box(.27, 1.4, .27, x, top - .7, z),
        box(1.25, .26, .27, x, top - .55, z));
      for (let k = 0; k < 8; k++) {
        const a = TAU * k / 8;
        bellMosaic[index].push(sphere(.36, x + 1.10 * Math.cos(a), top - 2.25, z + 1.10 * Math.sin(a), 8, 6));
      }
      for (const [dx, dz] of [[-3.15, 0], [3.15, 0], [0, -3.15], [0, 3.15]]) {
        bellCrownPinnacles[index].push(
          new THREE.ConeGeometry(.34, 4.15, 7).translate(x + dx, top - 3.20, z + dz),
          cylinder(.08, .26, .44, x + dx, top - 1.16, z + dz, 7),
        );
      }
      // The four crown pinnacles stand on a square stone table that also
      // bears against the tower's tapered crown drum.
      bellCrownPinnacles[index].push(box(6.68, .12, 6.68, x, top - 5.255, z));
    }
    const name = side === 1 ? 'nativity' : 'passion';
    const lift: Point = [side * 14, 16, 0];
    add('c06-' + name + '-inclined-louvres', side === 1 ? aged : wall, bellStone[index], 'structure', lift);
    const towerRibs = add('c06-' + name + '-vertical-ribs', side === 1 ? aged : light,
      bellRib[index], 'structure', lift);
    if (towerRibs) {
      towerRibs.userData.ribCount = ribCount;
      towerRibs.userData.towerCount = heights.length;
      towerRibs.userData.towerTops = heights.slice();
    }
    add('c06-' + name + '-mitres', white, bellFinial[index], 'crown', lift, 'accent');
    add('c06-' + name + '-trencadis', side === 1 ? red : amber, bellMosaic[index], 'crown', lift, 'accent');
    const pinnacleMesh = add('c06-' + name + '-crown-pinnacles', white,
      bellCrownPinnacles[index], 'crown', lift, 'accent');
    if (pinnacleMesh) pinnacleMesh.userData.pinnacleCount = heights.length * 4;
  }

  // Each lantern is split into the documented count of intersecting curved surfaces.
  // The parabolic section and openings use representative geometry pending panel surveys.
  const lantern = (id: string, x: number, z: number, y0: number, top: number,
    radius0: number, radius1: number, fields: number, courses: number, panelMaterial = light) => {
    const panels: Geometry[] = [];
    const jambs: Geometry[] = [];
    const infill: Geometry[] = [];
    const ribs: Geometry[] = [];
    const point = (i: number, u: number, v: number, inset = 0): Point => {
      const angle = -(i + v) * TAU / fields;
      const taper = Math.sqrt(1 - .94 * u * u);
      const r = radius1 + (radius0 - radius1) * THREE.MathUtils.smoothstep(taper, .24, 1);
      const field = Math.sin(Math.PI * v);
      const offset = r - field * (.34 + r * .066) - inset;
      return [x + Math.cos(angle) * offset, y0 + u * (top - y0), z + Math.sin(angle) * offset];
    };
    const patch = (i: number, u0: number, u1: number, v0: number, v1: number, inset = 0) =>
      gridSurface(2, 4, (u, v) => point(i, THREE.MathUtils.lerp(u0, u1, u), THREE.MathUtils.lerp(v0, v1, v), inset));
    for (let i = 0; i < fields; i++) {
      for (let row = 0; row < courses; row++) {
        const lo = row / courses;
        const hi = (row + 1) / courses;
        const sill = lo + (hi - lo) * .27;
        const head = lo + (hi - lo) * .83;
        const j = .37;
        panels.push(patch(i, lo, sill, 0, 1), patch(i, head, hi - .0004, 0, 1),
          patch(i, sill, head, 0, j), patch(i, sill, head, 1 - j, 1));
        infill.push(patch(i, sill, head, j, 1 - j, .40));
        for (const side of [j, 1 - j]) {
          jambs.push(gridSurface(2, 1, (u, v) =>
            point(i, THREE.MathUtils.lerp(sill, head, u), side, (side === j ? v : 1 - v) * .42)));
        }
        jambs.push(gridSurface(1, 4, (u, v) => point(i, sill, THREE.MathUtils.lerp(j, 1 - j, v), u * .4)));
        jambs.push(gridSurface(1, 4, (u, v) => point(i, head, THREE.MathUtils.lerp(j, 1 - j, v), (1 - u) * .4)));
      }
      // Every parabolic field is separated by a continuous projecting stone
      // rib. These ribs are what make the tower read as a carved mass rather
      // than a smooth, needle-like cone from the east.
      let previous = point(i, 0, 0, .16);
      for (let step = 1; step <= 16; step++) {
        const current = point(i, step / 16, 0, .16);
        ribs.push(bar(previous, current, .225, .175));
        previous = current;
      }
      for (const row of [.34, .67]) {
        ribs.push(bar(point(i, row, 0, .15), point(i, row, 1, .15), .145, .115));
      }
    }
    const lift: Point = [x * .5, 26, z * .35];
    add(id + '-stone-panels', panelMaterial, panels, 'structure', lift);
    add(id + '-reveals', wall, jambs, 'facade', lift);
    add(id + '-glazing', glass, infill, 'facade', lift, 'glazing');
    const ribMesh = add(id + '-sculpted-stone-ribs', light, ribs, 'facade', lift);
    if (ribMesh) ribMesh.userData.towerFields = fields;
  };

  const evangelists: { name: string; x: number; z: number; silhouette: number }[] = [
    { name: 'mark', x: -11.3, z: -11.4, silhouette: 0 },
    { name: 'matthew', x: -11.3, z: 11.4, silhouette: 1 },
    { name: 'luke', x: 11.3, z: -11.4, silhouette: 2 },
    { name: 'john', x: 11.3, z: 11.4, silhouette: 3 },
  ];
  const bridges: Geometry[] = [];
  for (const { name, x, z, silhouette } of evangelists) {
    add('c07-' + name + '-base', light, [cylinder(5.10, 4.76, 29, x, 45, z, 8)], 'structure', [x * .5, 22, z * .35]);
    lantern('c07-' + name, x, z, 74, 112.5, 4.76, 2.42, 8, 10);
    const direction = Math.atan2(x, z);
    const place = (g: Geometry) => mount(g, [x, z], direction);
    const crest: Geometry[] = [
      cylinder(2.16, 1.73, 5.3, x, 112.5, z, 8),
      place(new THREE.IcosahedronGeometry(1.9).translate(0, 118.35, .15)),
      place(box(3.34, 3.13, 2.79, 0, 121.0, .15)),
      place(sphere(silhouette === 3 ? .82 : 1.08, 0, 125.1, .87, 9, 7)),
    ];
    for (const side of [-1, 1]) {
      crest.push(place(relief([[side * .76, 120.5], [side * 2.9, 126.8], [side * 3.25, 135],
        [side * 1.75, 131.7], [side * 1.45, 125.1]], .61).translate(0, 0, -.58)));
    }
    if (silhouette === 0) crest.push(place(sphere(1.45, 0, 124.4, .44, 9, 7)));
    if (silhouette === 2) {
      for (const s of [-1, 1]) crest.push(place(bar([s * .65, 125.5, .72], [s * 1.58, 127.1, .86], .34)));
    }
    if (silhouette === 3) crest.push(place(bar([0, 125.08, 1.22], [0, 124.75, 2.06], .47, .61)));
    add('c07-' + name + '-pinnacle', white, crest, 'crown', [x * .5, 26, z * .35], 'accent');

    const length = Math.hypot(x, z);
    const inner = 8.25;
    const outer = length - 3.25;
    const mid = (inner + outer) / 2;
    for (const y of [84.70, 85.98]) {
      for (const edge of y < 85 ? [0] : [-1.06, 1.06]) {
        bridges.push(box(y < 85 ? 2.4 : .17, y < 85 ? .6 : .21, outer - inner,
          edge, y, mid).rotateY(direction));
      }
    }
    for (const edge of [-1.06, 1.06]) {
      for (const t of [0, .25, .50, .75, 1]) {
        bridges.push(box(.16, 1, .17, edge, 85.42, THREE.MathUtils.lerp(inner, outer, t)).rotateY(direction));
      }
    }
  }
  const bridgeMesh = add('c10-four-85m-bridges', light, bridges, 'structure', [0, 18, 0]);
  if (bridgeMesh) {
    bridgeMesh.userData.bridgeCount = 4;
    bridgeMesh.userData.deckHeightMetres = 85;
  }

  lantern('c08-mary', 0, -23.5, 68, 108, 7.82, 3.54, 14, 10);
  add('c08-mary-star-collar', light, [cylinder(3.21, 2.65, 6, 0, 108, -23.5, 14)], 'structure', [0, 26, -8]);
  lantern('c08-mary-mosaic-shaft', 0, -23.5, 114, 132, 2.66, .45, 12, 5, blue);
  {
    const arms: Geometry[] = [];
    const phi = (1 + Math.sqrt(5)) / 2;
    const up = new THREE.Vector3(0, 1, 0);
    const directions: THREE.Vector3[] = [];
    for (const a of [-1, 1]) {
      for (const b of [-phi, phi]) {
        directions.push(new THREE.Vector3(0, a, b).normalize(),
          new THREE.Vector3(a, b, 0).normalize(), new THREE.Vector3(b, 0, a).normalize());
      }
    }
    const reach = 3.75;
    const starCentre = 138 - reach * Math.max(...directions.map(({ y }) => y));
    for (const direction of directions) {
      arms.push(new THREE.ConeGeometry(.86, reach - .17, 5).translate(0, reach / 2 + .085, 0)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction)).translate(0, starCentre, -23.5));
    }
    add('c08-mary-twelve-point-star', star, arms, 'crown', [0, 26, -8], 'glazing');
    // The twelve arms have no central mass of their own. Carry them on a
    // tapered stone mast that passes through the open top of the blue shaft
    // (rim radius 0.45 m at 132 m) and ends in a hub inside the cone bases.
    // Without this stem the whole star floated 0.83 m clear of the shaft.
    add('c08-mary-star-stem', light, [
      cylinder(.60, .10, starCentre - 131 + .45, 0, 131, -23.5, 12),
      sphere(.22, 0, starCentre - .02, -23.5, 12, 8),
    ], 'crown', [0, 26, -8]);
    // A03: twelve wrought-iron stars wrap the lower shaft on an ascending diagonal.
    const ironStars: Geometry[] = [];
    const shaftRadius = (u: number) => {
      const taper = Math.sqrt(1 - .94 * u * u);
      return .45 + (2.66 - .45) * THREE.MathUtils.smoothstep(taper, .24, 1);
    };
    for (let i = 0; i < 12; i++) {
      const y = 115.5 + (128 - 115.5) * (i / 11);
      const u = (y - 114) / 18;
      const angle = i * TAU / 12;
      const radius = shaftRadius(u) + .10;
      const cx = Math.sin(angle) * radius;
      const cz = -23.5 + Math.cos(angle) * radius;
      const tangentX = Math.cos(angle);
      const tangentZ = -Math.sin(angle);
      for (let spoke = 0; spoke < 3; spoke++) {
        const direction = spoke * Math.PI / 3;
        const dy = Math.cos(direction) * .45;
        const dt = Math.sin(direction) * .45;
        ironStars.push(bar(
          [cx - tangentX * dt, y - dy, cz - tangentZ * dt],
          [cx + tangentX * dt, y + dy, cz + tangentZ * dt], .055, .055));
      }
    }
    const ironStarMesh = add('c08-mary-wrought-iron-stars', bronze, ironStars, 'crown', [0, 26, -8], 'accent');
    if (ironStarMesh) ironStarMesh.userData.starCount = 12;
  }

  lantern('c09-jesus', 0, 0, 65.5, 143.5, 10.82, 3.86, 12, 17);
  // The lower lantern ends at 143.5 m with radius 3.86 m. Starting the next
  // lantern at 3.18 m left a 0.68 m annular step and a 0.38 m air gap; keep the
  // same foot radius so the two stone-panel rings meet at the 143.5 m seam.
  lantern('c09-jesus-pinnacle-base', 0, 0, 143.5, 155.5, 3.86, 2.22, 12, 3);
  {
    // Seven lifted pieces. Each arm transitions from its octagonal core joint to a square tip.
    const cross: Geometry[] = [];
    const centre = 164.75;
    const halfSpan = 6.75;
    const joint = 2.31;
    const section = (length: number, junction: number, end: number) => gridSurface(8, 24, (u, v) => {
      const angle = -v * TAU;
      const cx = Math.cos(angle);
      const cz = Math.sin(angle);
      const twist = 1 + .09 * Math.sin(Math.PI * u) * Math.cos(8 * angle);
      const edge = 1 / Math.max(Math.abs(cx), Math.abs(cz), .71 + .70 * Math.min(Math.abs(cx), Math.abs(cz)) * (1 - u));
      const r = edge * twist * THREE.MathUtils.lerp(junction, end, u);
      return [r * cx, length * u, r * cz];
    });
    cross.push(box(2 * joint, 4.5, 2 * joint, 0, centre, 0),
      section(7.25, 2.11, 1.98).translate(0, 155.5, 0),
      // The centre block ends at 167.0 m. The upper arm used to start at 167.6
      // (0.6 m of sky) and 4.9 m high; start it at 167.0 and lengthen it to
      // 5.5 m so its top still meets the 172.455 m cap plate.
      section(5.50, 1.96, 2.24).translate(0, 167.0, 0),
      box(4.49, .09, 4.49, 0, 172.455, 0));
    for (let k = 0; k < 4; k++) {
      const angle = k * Math.PI / 2;
      cross.push(section(halfSpan - joint, 1.95, 2.23).rotateZ(-Math.PI / 2)
        .translate(joint, centre, 0).rotateY(angle));
      cross.push(box(.09, 4.46, 4.46, halfSpan - .045, centre, 0).rotateY(angle));
    }
    const crossMesh = add('c09-cross-seven-pieces', white, cross, 'crown', [0, 32, 0], 'accent');
    if (crossMesh) crossMesh.userData.pieceCount = 7;
    add('c09-cross-glazed-core', star, [new THREE.CylinderGeometry(.82, .82, .16, 12)
      .rotateX(Math.PI / 2).translate(0, centre - .28, 2.34)], 'crown', [0, 32, 0], 'glazing');
  }

  // Built sacristy is at the Provença/Sardenya corner, beside the apse.
  const sx = -25.2;
  const sz = -30.65;
  add('c11-sacristy-square-base', wall, [box(18.55, 13.8, 18.55, sx, 7.42, sz)], 'structure', [-12, 9, -7]);
  lantern('c11-sacristy-dome', sx, sz, 14, 38, 9.1, .59, 12, 6);
  add('c11-sacristy-bronze-crown', bronze, [cylinder(.68, .12, 2, sx, 38, sz, 10)], 'crown', [-12, 9, -7], 'accent');
  // Booklet 10 p.7: four 1.6 m glazed medallions (Harvester and Lamb) on top of the dome.
  const medallions: Geometry[] = [];
  const medallionY = 36.5;
  const medallionU = (medallionY - 14) / (38 - 14);
  const medallionTaper = Math.sqrt(1 - .94 * medallionU * medallionU);
  const medallionRadius = .59 + (9.1 - .59) * THREE.MathUtils.smoothstep(medallionTaper, .24, 1);
  for (let k = 0; k < 4; k++) {
    const angle = k * Math.PI / 2;
    medallions.push(new THREE.CylinderGeometry(.80, .80, .16, 24)
      .rotateX(Math.PI / 2).rotateY(angle)
      .translate(sx + Math.sin(angle) * (medallionRadius + .02), medallionY,
        sz + Math.cos(angle) * (medallionRadius + .02)));
  }
  const medallionMesh = add('c11-sacristy-medallions', blue, medallions, 'crown', [-12, 9, -7], 'accent');
  if (medallionMesh) medallionMesh.userData.medallionCount = 4;
  const cloister: Geometry[] = [];
  const cloisterGlass: Geometry[] = [];
  for (const orient of [-1, 1]) {
    for (const z of [-18.6, -22.9, -27.2]) {
      const angle = orient * Math.PI / 2;
      const centre: Plan = [orient * 32.4, z];
      const hole = lancet(2.65, 2.38, 7.2, 9.25);
      const frame: Plan[] = [[-2.15, .72], [2.15, .72], [2.15, 8.15], [0, 10.3], [-2.15, 8.15]];
      cloister.push(mount(frameWithHole(frame, hole, 1.3), centre, angle));
      cloisterGlass.push(mount(relief(hole, .12), centre, angle));
    }
  }
  add('c11-cloister-frames', wall, cloister, 'facade', [-12, 9, -7]);
  add('c11-cloister-glazing', glass, cloisterGlass, 'facade', [-12, 9, -7], 'glazing');
}
