import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, lathe, loftPlans, pbrMat, relief, semicircularArch, shape, sphere,
  stone, type Plan, type Point } from './architecturalGeometry';

const UNIT = 20;
type Geometry = THREE.BufferGeometry;
type Aperture = [center: number, sill: number, width: number, stem: number, biforium?: boolean];

function frameProfile(width: number, top: number, bottom = 0): Plan[] {
  return [[-width / 2, bottom], [width / 2, bottom], [width / 2, top], [-width / 2, top]];
}

export function buildNeuschwanstein(ctx: ArchitectureBuilderContext) {
  const dolomite = stone(ctx, 0x66695f, .97, 0, 'sandstone');
  const limestone = stone(ctx, 0xd4cdbd, .83, 0, 'sandstone');
  const trimStone = stone(ctx, 0xeee2cf, .86, 0, 'sandstone');
  const brick = stone(ctx, 0xa75440, .88, 0, 'masonry');
  const paving = stone(ctx, 0xaba18e, .88, 0, 'masonry');
  const slate = pbrMat(ctx, { color: 0x3c444d, roughness: .63, metalness: .09, surface: 'masonry' });
  const sheet = pbrMat(ctx, { color: 0x58636b, roughness: .54, metalness: .28 });
  const iron = stone(ctx, 0x443e36, .64, .55, 'wroughtIron');
  const glass = ctx.registerNightGlow(stone(ctx, 0x4d4e51, .32, .07, 'architecturalGlass'), 0xffc987, .57, 0);
  const add = (id: string, material: THREE.Material, geometries: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, material, geometries.map(g => g.scale(1 / UNIT, 1 / UNIT, 1 / UNIT)), layer, lift, role);
    if (mesh) mesh.name = 'neuschwanstein:' + id;
    return mesh;
  };

  // Castle grid follows the gate and courtyard wing. The upper Palas turns
  // away from this axis, as surveyed in the site's longitudinal plan.
  const ridge: Plan[] = [[-74, -.2], [-67, -15], [-47, -22], [-21, -22], [5, -26], [34, -24],
    [65, -27], [76, -15], [75, 8], [60, 30], [38, 34], [15, 26], [-15, 23], [-43, 25], [-67, 21]];
  const slope: Plan[] = [[-65, 2], [-64, -9], [-45, -16], [-20, -16], [4, -20], [34, -19],
    [62, -20], [68, -12], [66, 8], [58, 21], [36, 25], [15, 21], [-20, 16], [-43, 17], [-61, 14]];
  const bed = slope.map(([x, z]): Plan => [x * .975 + 1.1, z * .91]);
  const ledge = slope.map(([x, z], i): Plan => [x + Math.sin(i * 2.3) * 3.7, z * (1.17 + .16 * Math.cos(i * 3.8))]);
  const talus = ridge.map(([x, z], i): Plan => [x - Math.cos(i * 2.3) * 3.2, z * (1.13 + .11 * Math.sin(i * 1.6))]);
  add('c01-pollat-ridge-and-bed', dolomite, [loftPlans(talus, ledge, 0, 5.75), loftPlans(ledge, slope, 5.75, 12.3),
    loftPlans(slope, bed, 12.3, 14.2), footprint(bed, 14.10, .18)], 'foundation', [0, -.32, 0]);

  const masonry: Geometry[] = [];
  const trim: Geometry[] = [];
  const panes: Geometry[] = [];
  const slates: Geometry[] = [];
  const flashings: Geometry[] = [];
  const rails: Geometry[] = [];
  const roofWindows: Geometry[] = [];
  const wall = (into: Geometry[], profile: Plan[], apertures: Aperture[], depth: number,
    place: (g: Geometry) => Geometry, open = false) => {
    const large = shape(profile);
    for (const [u, y, width, stem, paired] of apertures) {
      const hole = semicircularArch(width, stem, y, u, 12);
      large.holes.push(shape(hole));
      const outer = semicircularArch(width + .42, stem + .10, y - .13, u, 12);
      const casing = shape(outer);
      casing.holes.push(shape(hole));
      trim.push(place(new THREE.ExtrudeGeometry(casing, { depth: .22, bevelEnabled: false })
        .translate(0, 0, depth - .03)));
      trim.push(place(box(width + .43, .17, .46, u, y - .08, depth - .04)));
      if (!open) panes.push(place(relief(hole, .10).translate(0, 0, .09)));
      if (paired) {
        const column = stem + width * .37;
        trim.push(place(cylinder(.14, .13, column, u, y, depth - .31, 10)),
          place(box(.32, .22, .37, u, y + column - .14, depth - .31)));
      }
    }
    into.push(place(new THREE.ExtrudeGeometry(large, { depth, bevelEnabled: false })));
  };

  const transform = (x: number, z: number, yaw = 0) => (g: Geometry) => g.rotateY(yaw).translate(x, 0, z);
  const wingRoof = (length: number, width: number, y: number, rise: number, place: (g: Geometry) => Geometry,
    dormers: [number, number] = [0, 0], tileRoof = slates) => {
    const half = width / 2 + .47;
    const breadth = Math.hypot(half, rise);
    const pitch = Math.atan2(rise, half);
    const full = length + .94;
    for (const sign of [-1, 1]) {
      const angle = sign * pitch;
      tileRoof.push(place(box(full, .22, breadth, 0, 0, 0).rotateX(angle).translate(0, y + rise / 2, sign * half / 2)));
      flashings.push(place(box(full, .25, .22, 0, y - .04, sign * half)));
      const count = dormers[sign < 0 ? 0 : 1];
      for (let i = 0; i < count; i++) {
        const x = ((i + .5) / count - .5) * length * .89;
        const z = sign * half * .72;
        const lower = y + rise * .25;
        const placeDormer = (g: Geometry) => place(g.rotateY(sign < 0 ? Math.PI : 0).translate(x, 0, z));
        const aperture = semicircularArch(.88, .61, lower + .31, 0, 9);
        const ds = shape([[-.66, lower], [.66, lower], [.66, lower + 1.23], [0, lower + 1.86], [-.66, lower + 1.23]]);
        ds.holes.push(shape(aperture));
        masonry.push(placeDormer(new THREE.ExtrudeGeometry(ds, { depth: .22, bevelEnabled: false })));
        roofWindows.push(placeDormer(relief(aperture, .09)));
        tileRoof.push(placeDormer(relief([[-.81, lower + 1.16], [0, lower + 1.99], [.81, lower + 1.16],
          [.65, lower + 1.14], [0, lower + 1.79], [-.65, lower + 1.14]], 1.13).translate(0, 0, -.79)));
      }
    }
    flashings.push(place(bar([-length / 2 - .48, y + rise + .07, 0], [length / 2 + .48, y + rise + .07, 0], .16)));
  };

  const palas = [{ id: 'throne', x: -53, z: .7, w: 21.4, l: 22.8, yaw: .235, top: 50.1, rise: 18.5,
    lengths: [5, 3, 5, 5, 6], dormers: [4, 3] as [number, number] },
  { id: 'residence', x: -24.9, z: -1.7, w: 22.6, l: 34.1, yaw: .01, top: 47.9, rise: 18.0,
    lengths: [5, 6, 7, 6, 7], dormers: [5, 5] as [number, number] }];
  const palasRoofPlanes: Geometry[] = [];
  const palasRoofGables: Geometry[] = [];
  const palasGableGlazing: Geometry[] = [];
  const palasGableCaps: Geometry[] = [];
  const palasRidgeCresting: Geometry[] = [];
  const palasGableFinials: Geometry[] = [];
  const palasRidgeTurrets: Geometry[] = [];
  const palasTurretSlates: Geometry[] = [];
  for (const { id, x, z, w, l, yaw, top, rise, lengths, dormers } of palas) {
    const place = transform(x, z, yaw);
    const shell: Geometry[] = [];
    for (const sign of [-1, 1]) {
      const panel = (g: Geometry) => place(g.rotateY(sign < 0 ? Math.PI : 0).translate(0, 0, sign * (w / 2 - 1.20)));
      const holes: Aperture[] = [];
      for (const [index, n] of lengths.entries()) {
        const count = sign > 0 && index === 2 ? n - 1 : n;
        for (let i = 0; i < count; i++) {
          const u = ((i + .5) / count - .5) * (l - 1.7);
          holes.push([u, 19.4 + index * 5.43, index > 1 ? 2.16 : 1.49, index > 1 ? 1.20 : .95, index > 1]);
        }
        trim.push(place(box(l + .35, .24, .33, 0, 18.57 + index * 5.43, sign * (w / 2 - .04))));
      }
      wall(shell, frameProfile(l, top, 12.3), holes, 1.2, panel);
      shell.push(place(box(l - .3, .79, .83, 0, top - .41, sign * (w / 2 - .31))));
    }
    for (const side of [-1, 1]) {
      const panel = (g: Geometry) => place(g.rotateY(side * Math.PI / 2).translate(side * (l / 2 - 1.27), 0, 0));
      const outline: Plan[] = [[-w / 2, 12.35], [w / 2, 12.35], [w / 2, top], [0, top + rise - .54], [-w / 2, top]];
      const holes: Aperture[] = [[-4.1, 37.5, 2.2, 1.9, true], [4.1, 37.5, 2.2, 1.9, true],
        [0, top - .7, 3.15, 2.42, true], [-3.1, top + 3.3, 1.05, 1.03], [3.1, top + 3.3, 1.05, 1.03]];
      wall(shell, outline, holes, 1.27, panel);
    }
    // Keep the wall reveals and a separate set of floor depths in the section.
    for (const floor of [17.5, 23.0, 28.4, 33.8, 39.2, 44.6]) shell.push(place(box(l - 1.4, .34, w - 1.4, 0, floor, 0)));
    add('c02-palas-' + id + '-walls-and-floors', limestone, shell, 'structure', [-.29, .44, 0]);
    const roofPlanes: Geometry[] = [];
    wingRoof(l, w, top, rise, place, dormers, roofPlanes);
    palasRoofPlanes.push(...roofPlanes);

    // The Palas roof is no broad Alpine barn roof: its slate slopes are
    // extremely steep and are broken by tall wall dormers. Those dormers, not
    // the window pattern alone, carry the castle's silhouette.
    for (const side of [-1, 1]) {
      const zFace = side * w / 2;
      const gableDepth = 1.80;
      const outerFace = side * (w / 2 + .90);
      for (const localX of [-.25 * l, .25 * l]) {
        const baseY = top + .10;
        const gableHeight = rise * .57;
        const gableWidth = 4.25;
        const aperture = semicircularArch(1.38, 2.10, baseY + .46, 0, 12);
        const gable = shape([[-gableWidth / 2, baseY], [gableWidth / 2, baseY],
          [0, baseY + gableHeight]]);
        gable.holes.push(shape(aperture));
        const gableStone = new THREE.ExtrudeGeometry(gable, { depth: gableDepth, bevelEnabled: false });
        gableStone.translate(0, 0, -gableDepth / 2);
        if (side < 0) gableStone.rotateY(Math.PI);
        palasRoofGables.push(place(gableStone.translate(localX, 0, zFace)));

        const pane = relief(aperture, .09);
        if (side < 0) pane.rotateY(Math.PI);
        palasGableGlazing.push(place(pane.translate(localX, 0, side * (w / 2 + .895))));

        const finialBase = baseY + gableHeight;
        palasGableFinials.push(place(cylinder(.15, .025, .72, localX, finialBase - .02, outerFace + side * .14, 8)),
          place(sphere(.09, localX, finialBase + .70, outerFace + side * .14, 8, 6)));
        const capRise = .34;
        const capRun = gableWidth / 2 + .24;
        for (const direction of [-1, 1]) {
          const cap = bar([localX + direction * capRun, baseY - .06, outerFace + side * .05],
            [localX, baseY + gableHeight + capRise, outerFace + side * .05], .20, .46);
          palasGableCaps.push(place(cap));
        }
      }
    }

    const ridgeY = top + rise;
    const crestCount = Math.max(9, Math.round(l / 2.15));
    for (let index = 0; index < crestCount; index++) {
      const crestX = THREE.MathUtils.lerp(-l / 2 + .50, l / 2 - .50, index / (crestCount - 1));
      palasRidgeCresting.push(
        place(bar([crestX, ridgeY + .04, 0], [crestX, ridgeY + .48, 0], .052, .048)),
      );
      if (index % 3 === 0) {
        palasRidgeCresting.push(place(sphere(.085, crestX, ridgeY + .53, 0, 8, 6)));
      }
    }

    if (id === 'residence') {
      const turretX = l * .18;
      const turretBase = ridgeY - 1.05;
      palasRidgeTurrets.push(
        place(cylinder(1.27, 1.11, 1.52, turretX, turretBase, 0, 8)),
        place(cylinder(.93, .78, 1.05, turretX, turretBase + 1.47, 0, 8)),
        place(box(.16, .50, .16, turretX, turretBase + 2.77, 0)),
      );
      palasTurretSlates.push(place(cylinder(.84, .055, 4.58, turretX, turretBase + 2.51, 0, 8)),
        place(sphere(.10, turretX, turretBase + 7.18, 0, 8, 6)));
    }
  }
  const palasRoofs = add('c08-palas-steep-roofs', slate, palasRoofPlanes, 'crown', [0, 1.12, 0], 'dark');
  if (palasRoofs) {
    palasRoofs.userData.palasRoofs = palas.map(({ id, w, top, rise, l }) => ({ id, width: w, length: l, eave: top, rise }));
  }
  add('c08-palas-roof-wall-dormers', limestone, palasRoofGables, 'crown', [0, 1.12, 0]);
  add('c08-palas-dormer-glazing', glass, palasGableGlazing, 'crown', [0, 1.12, 0], 'glazing');
  add('c08-palas-dormer-slate-caps', slate, palasGableCaps, 'crown', [0, 1.12, 0], 'dark');
  add('c08-palas-ridge-cresting', iron, palasRidgeCresting, 'crown', [0, 1.12, 0], 'dark');
  add('c08-palas-gable-finials', sheet, palasGableFinials, 'crown', [0, 1.12, 0], 'dark');
  add('c08-palas-ridge-turret', limestone, palasRidgeTurrets, 'crown', [0, 1.12, 0]);
  add('c08-palas-ridge-turret-slate-spire', slate, palasTurretSlates, 'crown', [0, 1.12, 0], 'dark');
  add('c02-palas-oblique-junction', limestone, [footprint([[-44.6, -11], [-41.5, -12.9], [-38.6, -12.86],
    [-38.5, 9.43], [-43.5, 11.21]], 12.3, 35.5)], 'structure', [-.29, .44, 0]);

  const loggia: Geometry[] = [];
  const loggiaPlace = transform(-66.45, 3.37, .235 - Math.PI / 2);
  const arcade: Aperture[] = [];
  for (const [sill, count, width] of [[37.3, 5, 2.48], [42.9, 5, 2.48]]) {
    for (let i = 0; i < count; i++) arcade.push([(i - (count - 1) / 2) * 2.87, sill, width, 1.16]);
    loggia.push(loggiaPlace(box(15.2, .49, 3.8, 0, sill - .19, -.93)));
    rails.push(loggiaPlace(bar([-7.27, sill + .67, 1.1], [7.27, sill + .67, 1.1], .12)));
    for (let i = -14; i <= 14; i++) rails.push(loggiaPlace(box(.065, .62, .11, i * .51, sill + .32, 1.1)));
  }
  wall(loggia, frameProfile(15.45, 47.5, 36.93), arcade, .97, loggiaPlace, true);
  loggia.push(loggiaPlace(box(15.4, 1.4, 3.34, 0, 36.16, -.97)));
  for (const x of [-6.71, -3.40, 0, 3.40, 6.71]) {
    loggia.push(loggiaPlace(relief([[-.49, 34.11], [.49, 34.11], [.61, 36.5], [-.60, 36.5]], 1.51)
      .translate(x, 0, -.53)));
  }
  slates.push(loggiaPlace(box(15.92, .26, 3.50, 0, 47.75, -.63).rotateX(-.08)));
  add('c09-west-two-storey-open-loggia', limestone, loggia, 'structure', [-.52, .52, 0]);

  const court: Geometry[] = [footprint([[-13.0, -12.1], [34.7, -12.1], [35.7, -4.0], [39.3, .75],
    [36.6, 5.25], [34.5, 17.5], [-13, 17.5]], 13.94, 2.45),
  footprint([[34.3, -15.7], [59.6, -15.7], [59.6, 20.2], [35.2, 20.2]], 12.2, 2.22)];
  for (let i = 0; i < 12; i++) {
    const y = 14.31 + i * .172;
    court.push(box(.38, y - 13.84, 6.9, 36.5 - i * .32, (y + 13.84) / 2, 14.14));
  }
  add('c07-upper-and-lower-courts', paving, court, 'foundation', [0, -.20, 0]);
  const enclosure: Geometry[] = [];
  for (const [x, z, length, depth, h] of [[9.7, -17.1, 46.3, 5.8, 14.9], [47.6, -15.2, 24.9, 4.6, 8.5],
    [-6.5, -21.0, 13.7, 11.2, 20.2], [3.3, 14.8, 17.8, 11.1, 14], [11.5, 14.25, 8.0, 9.5, 12.3]]) {
    const place = transform(x, z);
    for (const s of [-1, 1]) {
      const openings: Aperture[] = [];
      const rows = Math.round(h / 5.5);
      const count = Math.max(2, Math.round(length / 4.5));
      for (let floor = 0; floor < rows; floor++) {
        for (let k = 0; k < count; k++) openings.push([((k + .5) / count - .5) * length * .9,
          16.0 + floor * 4.27, 1.27, 1.0, floor === rows - 1 && depth > 8]);
      }
      wall(enclosure, frameProfile(length, 14 + h, 11.9), openings, .81,
        (g) => place(g.rotateY(s < 0 ? Math.PI : 0).translate(0, 0, s * (depth / 2 - .81))));
    }
    enclosure.push(place(box(.95, h + 2.1, depth, -length / 2, 13 + h / 2, 0)),
      place(box(.95, h + 2.1, depth, length / 2, 13 + h / 2, 0)));
    wingRoof(length, depth, 14 + h, depth * .43, place, depth > 8 ? [2, 3] : [0, 0]);
  }
  add('c07-knights-bower-and-connecting-wings', limestone, enclosure, 'structure', [.26, .40, 0]);
  const unbuilt: Plan[] = [[11.5, -4.4], [19.2, -4.4], [23.25, -1.25], [23.25, 3.1], [19.2, 5.8], [11.5, 5.8]];
  const chapelTrace = unbuilt.map(([x, z], i) => {
    const [nx, nz] = unbuilt[(i + 1) % unbuilt.length];
    return bar([x, 16.42, z], [nx, 16.42, nz], .085);
  });
  add('c10-unbuilt-chapel-paving-trace', trimStone, chapelTrace, 'foundation', [0, -.20, 0]);

  const gate: Geometry[] = [];
  const gateDepth = 8.42;
  const gateOuter = 63.1;
  const gateLower = 14.30;
  const gateTop = 28.36;
  const gateWidth = 34.1;
  const gateZ = -.22;
  const stepGable: Plan[] = [[-gateWidth / 2, gateLower], [gateWidth / 2, gateLower], [gateWidth / 2, gateTop]];
  for (let i = 5; i >= 0; i--) {
    const r = 1.25 + i * 1.32;
    const y = gateTop + (6 - i) * .91;
    stepGable.push([r, stepGable[stepGable.length - 1][1]], [r, y]);
  }
  for (let i = 0; i < 6; i++) {
    const r = 1.25 + i * 1.32;
    const y = gateTop + (5 - i) * .91;
    stepGable.push([-r, stepGable[stepGable.length - 1][1]], [-r, y]);
  }
  stepGable.push([-gateWidth / 2, gateTop]);
  const gateHoles: Aperture[] = [[0, gateLower + .06, 4.55, 2.56],
    [-4.8, 22.65, 1.56, 1.2, true], [0, 23.0, 2.26, 1.61, true], [4.8, 22.65, 1.56, 1.2, true],
    [-12.15, 21.65, 1.53, 1.02], [12.15, 21.65, 1.53, 1.02], [0, 28.88, 1.19, .95]];
  const exterior = transform(gateOuter - 1.03, gateZ, Math.PI / 2);
  const interior = transform(gateOuter - gateDepth + 1.03, gateZ, -Math.PI / 2);
  wall(gate, stepGable, gateHoles, 1.03, exterior, true);
  wall(gate, stepGable, gateHoles, 1.03, interior, true);
  for (const [u, y, w, stem] of gateHoles.slice(1)) {
    panes.push(exterior(relief(semicircularArch(w, stem, y, u), .11)));
    panes.push(interior(relief(semicircularArch(w, stem, y, u), .11)));
  }
  gate.push(box(gateDepth, gateTop - gateLower - .01, .95, gateOuter - gateDepth / 2,
    (gateTop + gateLower) / 2, gateZ - gateWidth / 2 + .45),
  box(gateDepth, gateTop - gateLower - .01, .95, gateOuter - gateDepth / 2,
    (gateTop + gateLower) / 2, gateZ + gateWidth / 2 - .45));
  gate.push(box(gateDepth - .15, 4.3, .8, gateOuter - gateDepth / 2, gateLower + 2.16, gateZ - 2.35),
    box(gateDepth - .15, 4.3, .8, gateOuter - gateDepth / 2, gateLower + 2.16, gateZ + 2.35),
    box(gateDepth - .15, .62, 5.2, gateOuter - gateDepth / 2, gateLower + 5.02, gateZ));
  wingRoof(gateWidth - 1.3, gateDepth + .19, gateTop, 4.92,
    transform(gateOuter - gateDepth / 2, gateZ, Math.PI / 2));
  const steps: Plan[] = [[gateOuter - .03, -3.3], [gateOuter + 8.9, -3.3], [gateOuter + 10.5, 0], [gateOuter + 7.2, 3.6],
    [gateOuter - .03, 3.16]];
  add('c06-gatehouse-open-passage', brick, gate, 'structure', [.60, .36, 0]);
  add('c06-approach-and-threshold', paving, [loftPlans(steps, steps, 10.8, 14.28),
    footprint(steps.slice(0, 5), 14.25, .12), box(1.28, .21, 5.42, gateOuter - .34, 14.35, gateZ)], 'foundation', [.38, -.26, 0]);

  const squareX = 34.7;
  const squareZ = -15.45;
  const squareBase = 16.39;
  const squareTip = squareBase + 45;
  const square: Geometry[] = [];
  const faces: Aperture[] = [[-.8, 24, .69, .95], [.8, 33.75, .64, .94], [0, 41.5, .93, 1.10]];
  for (let i = 0; i < 4; i++) {
    const rotate = i * Math.PI / 2;
    wall(square, frameProfile(6.7, 45.5, 12.2), faces, .88, (g) =>
      g.translate(0, 0, 2.47).rotateY(rotate).translate(squareX, 0, squareZ));
    for (let p = -2; p <= 2; p++) {
      const s = 1.30 * p;
      square.push(bar([s, 43.69, 3.1], [s, 49.53, 4.12], .695)
        .rotateY(rotate).translate(squareX, 0, squareZ));
    }
  }
  square.push(box(8.25, .83, 8.26, squareX, 49.58, squareZ),
    cylinder(2.83, 2.91, 4.72, squareX, 49.85, squareZ, 24),
    cylinder(2.91, 3.28, 1.45, squareX, 55.58, squareZ, 24));
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    const lantern = (g: Geometry) => g.translate(0, 0, 2.58).rotateY(a).translate(squareX, 0, squareZ);
    wall(square, frameProfile(1.335, 55.79, 54.47), [[0, 54.56, .46, .66]], .38, lantern);
  }
  slates.push(cylinder(3.28, .14, squareTip - 57.37, squareX, 57.06, squareZ, 24));
  flashings.push(bar([squareX, squareTip - .31, squareZ], [squareX, squareTip, squareZ], .10));
  add('c05-square-tower-and-overhanging-corbels', limestone, square, 'structure', [.33, .66, -.29]);

  const roundTower = (id: string, x: number, z: number, r: number, bottom: number, cone: number,
    tip: number, mat: THREE.Material, collars: number[], dormerCount: number) => {
    const shaftEnd = dormerCount ? cone - 3.62 : cone;
    const bodies: Geometry[] = [cylinder(r * 1.06, r * .96, shaftEnd - bottom, x, bottom, z, 24)];
    if (dormerCount) {
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        const gallery = (g: Geometry) => g.translate(0, 0, r * .855).rotateY(a).translate(x, 0, z);
        wall(bodies, frameProfile(r * .40, cone, shaftEnd), [[0, shaftEnd + .71, .60, 1.4]], .51, gallery);
      }
    }
    const ledge: Geometry[] = [];
    for (const y of collars) {
      bodies.push(lathe([[r * .96, 0], [r * 1.17, 1.13], [r * 1.18, 2.02], [r, 2.21]], x, y, z, 24));
      for (let j = 0; j < 12; j++) {
        ledge.push(bar([0, y + .15, r * .97], [0, y + 1.34, r * 1.14], .23)
          .rotateY(j * Math.PI / 6).translate(x, 0, z));
      }
    }
    const cones: Geometry[] = [cylinder(r * 1.07, .12, tip - cone - .79, x, cone, z, 24)];
    for (let i = 0; i < dormerCount; i++) {
      const a = i * 2 * Math.PI / dormerCount;
      const position = (g: Geometry) => g.translate(0, 0, r * .82).rotateY(a).translate(x, 0, z);
      const hood: Plan[] = [[-.49, cone + 1.0], [.49, cone + 1.0], [.49, cone + 1.81],
        [0, cone + 2.47], [-.49, cone + 1.81]];
      wall(bodies, hood, [[0, cone + 1.09, .59, .57]], .19, position);
      cones.push(position(relief([[-.60, cone + 1.83], [0, cone + 2.63], [.60, cone + 1.83],
        [.47, cone + 1.82], [0, cone + 2.45], [-.47, cone + 1.82]], .78).translate(0, 0, -.51)));
    }
    flashings.push(bar([x, tip - .87, z], [x, tip, z], .105));
    const lift: Point = [x * .012, .59, z * .025];
    add(id + '-shaft-and-taper', mat, bodies, 'structure', lift);
    add(id + '-corbels', trimStone, ledge, 'facade', lift);
    add(id + '-slate-cone', slate, cones, 'crown', lift, 'dark');
  };
  roundTower('c03-north-stair-tower', -46.8, -13.57, 3.91, 12.32, 63.31, 77.32, limestone, [40.3, 52.0, 60.1], 4);
  roundTower('c04-south-stair-tower', -40.32, 7.56, 3.12, 13.61, 52.70, 65.03, limestone, [49.47], 3);
  roundTower('c04-loggia-north-oriel', -66.3, -5.3, 1.89, 36.6, 53.87, 62.80, limestone, [51.49], 0);
  roundTower('c04-loggia-south-oriel', -62.9, 12.43, 1.69, 36.4, 52.72, 59.26, limestone, [50.46], 0);
  roundTower('c04-knights-house', 13.0, -20.67, 2.45, 23.72, 32.69, 38.84, limestone, [30.34], 0);
  roundTower('c06-gate-north', 62.51, -17.58, 2.69, 10.9, 30.96, 36.08, limestone, [29.17], 0);
  roundTower('c06-gate-south', 62.08, 16.60, 2.40, 10.9, 30.38, 35.45, limestone, [28.68], 0);

  add('c11-dormer-limestone', limestone, masonry, 'facade', [0, .54, 0]);
  add('c11-stone-jambs-columns-and-sills', trimStone, trim, 'facade', [0, .47, 0]);
  add('c11-recessed-leaded-glazing', glass, [...panes, ...roofWindows], 'facade', [0, .47, 0], 'glazing');
  add('c09-loggia-ironwork', iron, rails, 'facade', [-.52, .52, 0], 'dark');
  add('c08-slate-roof-planes', slate, slates, 'crown', [0, 1.12, 0], 'dark');
  add('c08-ridge-flashings-and-finials', sheet, flashings, 'crown', [0, 1.12, 0], 'dark');
}
