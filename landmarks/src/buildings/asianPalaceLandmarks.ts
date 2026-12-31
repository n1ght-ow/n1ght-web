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
