import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, frameWithHole, gridSurface, pbrMat, relief,
  semicircularArch, stone, type Plan, type Point } from './architecturalGeometry';

const TAU = 2 * Math.PI;
type Geometry = THREE.BufferGeometry;
type Pattern = 'spiral' | 'fluted' | 'lozenge' | 'bands';

function loop(radius: number, count: number, rotate = 0): Plan[] {
  return Array.from({ length: count }, (_, i) => {
    const a = rotate + i * TAU / count;
    return [Math.sin(a) * radius, Math.cos(a) * radius];
  });
}

function onion(radius: number, height: number, x: number, y: number, z: number, pattern: Pattern, count: number) {
  const rAt = (v: number) => v < .37
    ? .73 + .27 * Math.sin(v / .37 * Math.PI / 2)
    : (1 + Math.cos(Math.PI * (v - .37) / .63)) * .5;
  const profiles: [Geometry[], Geometry[]] = [[], []];
  const twist = pattern === 'spiral' ? TAU * .23 : 0;
  const rows = pattern === 'lozenge' ? 12 : pattern === 'bands' ? 9 : 1;
  for (let column = 0; column < count; column++) {
    for (let row = 0; row < rows; row++) {
      const colour = pattern === 'bands' ? row % 2 : (column + row) % 2;
      profiles[colour].push(gridSurface(rows > 1 ? 3 : 16, 5, (u, v) => {
        const bandHeight = (row + u) / rows;
        const h = bandHeight + (pattern === 'bands' ? .018 * Math.cos(v * TAU) * Math.sin(bandHeight * Math.PI) : 0);
        const localAngle = (column + v + (pattern === 'lozenge' ? .45 * Math.sin(Math.PI * h * rows) : 0)) * TAU / count;
        const a = -localAngle + h * twist;
        const rib = Math.sin(Math.PI * v) ** 2 * (.105 + (rows > 1 ? .061 : 0)) * Math.sin(Math.PI * h);
        const tile = pattern === 'lozenge' ? 1 + Math.sin(Math.PI * u) * rib : 1 + rib;
        const r = Math.max(.004, radius * rAt(h) * tile);
        return [x + Math.cos(a) * r, y + height * h, z + Math.sin(a) * r];
      }));
    }
  }
  return profiles;
}

function crosses(x: number, y: number, z: number, h: number) {
  return [
    box(h * .041, h, h * .041, x, y + h / 2, z),
    box(h * .46, h * .038, h * .043, x, y + .64 * h, z),
    box(h * .25, h * .035, h * .036, x, y + .82 * h, z),
    box(h * .28, h * .036, h * .036, 0, 0, 0).rotateZ(.31).translate(x, y + .39 * h, z),
  ];
}

export function buildStBasils(ctx: ArchitectureBuilderContext) {
  const brick = stone(ctx, 0xaa4432, .86, 0, 'masonry');
  const panel = stone(ctx, 0xc56c58, .82, 0, 'masonry');
  const lime = stone(ctx, 0xe5d7bd, .84, 0, 'masonry');
  const rock = stone(ctx, 0xa79984, .94, 0, 'masonry');
  const bronze = stone(ctx, 0x795a39, .53, .53, 'bronze');
  const glass = ctx.registerNightGlow(stone(ctx, 0x4b4a3a, .28, .07, 'architecturalGlass'), 0xffbe75, .48, 0);
  // The exposed surface is opaque paint on shaped copper sheet.
  const paint = (color: number) => pbrMat(ctx, {
    color, roughness: .39, metalness: .06, clearcoat: .27, clearcoatRoughness: .29,
  });
  const green = paint(0x2e6549);
  const claret = paint(0x932f33);
  const red = paint(0xb0443b);
  const azure = paint(0x286278);
  const ivory = paint(0xe1ddbf);
  const ochre = paint(0xcd962a);
  const gold = stone(ctx, 0xc69d43, .30, .85, 'gildedMetal');
  const add = (id: string, mat: THREE.Material, parts: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point = [0, .52, 0], role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, parts, layer, lift, role);
    if (mesh) mesh.name = 'st-basils:' + id;
  };

  // Roof-level outline read from the protection drawing, local X east and Z south.
  const plan: Plan[] = [
    [-2.01, -2.01], [-1.18, -2.0], [-.58, -2.06], [-.23, -2.42], [.50, -2.42],
    [.93, -2.07], [1.90, -2.07], [1.92, -1.28], [2.16, -.80], [2.56, -.42],
    [2.57, .39], [2.16, .83], [2.14, 1.10], [1.68, 1.12], [1.65, 1.56], [1.22, 1.59],
    [1.21, 2.04], [.83, 2.09], [.50, 2.43], [-.26, 2.43], [-.58, 2.04], [-2.02, 2.03],
    [-2.02, .75], [-2.39, .38], [-2.40, -.37], [-2.02, -.74],
  ];
  const offset = (scale: number) => plan.map(([x, z]): Plan => [x * scale, z * scale]);
  add('c01-plinth-and-solid-vaults', brick, [
    footprint(offset(.963), .093, .62), footprint(offset(1.018), 0, .094),
    footprint(offset(1.017), .660, .11),
  ], 'foundation', [0, -.27, 0]);
  add('c01-limestone-plinth', rock, [footprint(offset(1.008), .086, .08)], 'foundation', [0, -.27, 0]);

  const masonry: Geometry[] = [];
  const facings: Geometry[] = [];
  const galleryPane: Geometry[] = [];
  for (const [i, [ax, az]] of plan.entries()) {
    const [bx, bz] = plan[(i + 1) % plan.length];
    const length = Math.hypot(bx - ax, bz - az);
    const angle = Math.atan2(az - bz, bx - ax) + Math.PI;
    const count = Math.max(1, Math.round(length / .31));
    const pitch = length / count;
    const width = pitch * .70;
    const wallProfile: Plan[] = [[-pitch / 2, .764], [pitch / 2, .764], [pitch / 2, 1.335], [-pitch / 2, 1.335]];
    const hole = semicircularArch(width, .19, .896, 0, 8);
    const place = (g: Geometry, position: number) => g.translate(position, 0, -.061)
      .rotateY(angle).translate((ax + bx) * .5, 0, (az + bz) * .5);
    for (let n = 0; n < count; n++) {
      const x = (n - (count - 1) / 2) * pitch;
      masonry.push(place(frameWithHole(wallProfile, hole, .115), x));
      facings.push(place(frameWithHole(semicircularArch(width + .055, .205, .879), hole, .035)
        .translate(0, 0, .111), x));
      galleryPane.push(place(relief(hole, .014).translate(0, 0, .018), x));
      facings.push(place(box(width + .045, .033, .073, 0, .891, .105), x));
      for (const shift of [-width / 4, 0, width / 4]) {
        facings.push(place(box(.014, .23, .032, shift, 1.005, .073), x));
      }
    }
  }
  // The eight principal arcade piers are heavier than the secondary window uprights.
  for (const [x, z] of [[-1.94, -1.89], [-1.56, -1.90], [-1.95, 1.89], [-1.54, 1.89],
    [-2.18, -.61], [-2.19, .58], [1.91, -.74], [1.93, .67]]) {
    masonry.push(box(.20, 1.31, .205, x, .658, z));
    facings.push(box(.245, .067, .24, x, .758, z));
  }
  add('c08-two-tier-gallery-wall-and-piers', brick, masonry, 'structure');
  add('c08-arches-sills-and-mullions', lime, facings, 'facade');
  add('c08-recessed-gallery-glass', glass, galleryPane, 'facade', [0, .52, 0], 'glazing');
  add('c08-green-gallery-roof', green, [footprint(offset(1.035), 1.325, .055),
    footprint(offset(.993), 1.38, .06)], 'crown', [0, .76, 0]);

  const mountain: Geometry[] = [
    box(1.25, 1.55, 1.36, 0, 1.51, .01), footprint(loop(.78, 8, Math.PI / 8), 2.257, 1.12),
    cylinder(.704, .193, 1.91, 0, 3.345, 0, 8).rotateY(Math.PI / 8),
    cylinder(.219, .174, .303, 0, 5.255, 0, 10),
  ];
  const centreTrim: Geometry[] = [];
  const centreColor: Geometry[] = [];
  for (const [i, y] of [2.28, 2.58, 2.91, 3.23].entries()) {
    const r = .76 - .026 * i;
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8;
      const form = semicircularArch(.35 - i * .026, .035, y, 0, 10);
      const inset = semicircularArch(.284 - i * .025, .022, y + .009, 0, 10);
      centreTrim.push(relief(form, .037).translate(0, 0, r).rotateY(a));
      centreColor.push(relief(inset, .013).translate(0, 0, r + .037).rotateY(a));
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + Math.PI / 8;
    const at = (r: number, y: number): Point => [r * Math.sin(a), y, r * Math.cos(a)];
    centreTrim.push(bar(at(.706, 3.36), at(.196, 5.25), .025));
    for (let step = 0; step < 11; step++) {
      const t = (step + 1) / 12;
      const r = .712 - .519 * t;
      centreColor.push(box(.075 * (1 - t * .63), .078, .03, 0, 0, r).rotateZ(Math.PI / 4)
        .translate(0, 3.35 + t * 1.91, 0).rotateY(a));
    }
  }
  centreTrim.push(footprint(loop(.758, 8, Math.PI / 8), 3.33, .07), cylinder(.219, .216, .034, 0, 5.24, 0, 10));
  add('c02-central-octagon-and-tent', brick, mountain, 'structure', [0, .92, 0]);
  add('c02-kokoshniks-and-ribs', lime, centreTrim, 'facade', [0, .92, 0]);
  add('c02-green-tile-insets', green, centreColor, 'facade', [0, .92, 0]);
  add('c02-gilded-main-crown', gold, [...onion(.203, .26, 0, 5.55, 0, 'fluted', 20).flat(),
    ...crosses(0, 5.81, 0, .19)], 'crown', [0, 1.62, 0], 'accent');

  const chapels: [string, number, number, number, number, number, THREE.Material, THREE.Material, Pattern][] = [
    ['c03-entry-jerusalem', -1.54, -.01, .652, 3.06, .93, green, claret, 'lozenge'],
    ['c03-cyprian-justinia', .04, -1.64, .600, 2.93, .92, azure, ivory, 'fluted'],
    ['c03-holy-trinity', 1.93, .01, .643, 3.15, .92, green, ochre, 'spiral'],
    ['c03-nicholas', .06, 1.69, .655, 3.37, .94, red, ivory, 'bands'],
    ['c04-gregory', -.76, -.99, .452, 2.47, .61, green, ochre, 'lozenge'],
    ['c04-three-patriarchs', 1.33, -.95, .446, 2.35, .66, green, red, 'spiral'],
    ['c04-alexander', 1.33, .93, .444, 2.46, .59, green, ochre, 'spiral'],
    ['c04-varlaam', -.77, .90, .458, 2.48, .69, ochre, green, 'lozenge'],
  ];
  for (const [id, x, z, radius, domeY, rise, color, accent, pattern] of chapels) {
    const octagonal = id.startsWith('c03');
    const bodyEnd = domeY - .39;
    const drumR = radius * .64;
    const lift: Point = [x * .19, .85, z * .19];
    const bodies: Geometry[] = [
      footprint(loop(radius, octagonal ? 8 : 4, Math.PI / (octagonal ? 8 : 4)), .763,
        bodyEnd - .763).translate(x, 0, z),
      cylinder(drumR * .88, drumR * .85, domeY - bodyEnd, x, bodyEnd, z, 12),
    ];
    const bands: Geometry[] = [];
    const trim: Geometry[] = [];
    const recesses: Geometry[] = [];
    for (const y of [1.40, bodyEnd - .265, bodyEnd - .064, domeY - .044]) {
      bands.push(cylinder(y >= bodyEnd ? drumR + .021 : radius + .032,
        y >= bodyEnd ? drumR + .013 : radius + .021, .036, x, y, z, octagonal ? 8 : 12));
    }
    for (let k = 0; k < (octagonal ? 8 : 4); k++) {
      const angle = k * TAU / (octagonal ? 8 : 4);
      const dist = radius * Math.cos(Math.PI / (octagonal ? 8 : 4));
      const place = (g: Geometry) => g.rotateY(angle).translate(x, 0, z);
      const signWidth = radius * .46;
      for (const bottom of [1.43, bodyEnd - .36]) {
        const h = bottom < 1.5 ? Math.min(.55, bodyEnd - 1.55) : .212;
        const aperture = semicircularArch(signWidth * .43, h, bottom);
        const frame = semicircularArch(signWidth * .63, h + .012, bottom - .015);
        trim.push(place(frameWithHole(frame, aperture, .054).translate(0, 0, dist + .008)));
        recesses.push(place(relief(aperture, .013).translate(0, 0, dist + .011)));
      }
      const trimH = Math.max(.65, bodyEnd - 1.42);
      for (const s of [-1, 1]) trim.push(place(box(.022, trimH, .031, s * signWidth * .66, 1.415 + trimH / 2, dist + .016)));
      const crest = semicircularArch(signWidth + .063, .029, bodyEnd - .20);
      bands.push(place(relief(crest, .041).translate(0, 0, dist + .025)));
      const win = semicircularArch(.044, .174, bodyEnd + .102, 0, 6);
      const outer = semicircularArch(.074, .188, bodyEnd + .089, 0, 6);
      trim.push(place(frameWithHole(outer, win, .039).translate(0, 0, drumR * .85)));
      recesses.push(place(relief(win, .017).translate(0, 0, drumR * .86)));
    }
    const head = crosses(x, domeY + rise - .009, z, octagonal ? .259 : .205);
    const [first, second] = onion(radius * .91, rise, x, domeY, z, pattern, octagonal ? 16 : 14);
    add(id + '-masonry', brick, bodies, 'structure', lift);
    add(id + '-cornices-and-arches', panel, bands, 'facade', lift);
    add(id + '-window-reveals', lime, trim, 'facade', lift);
    add(id + '-recessed-window-glass', glass, recesses, 'facade', lift, 'glazing');
    add(id + '-dome-body', color, first, 'crown', lift, 'accent');
    add(id + '-dome-pattern', accent, second, 'crown', lift, 'accent');
    add(id + '-cross', gold, head, 'crown', lift, 'accent');
  }

  const lowerWing = (id: string, x: number, z: number, w: number, h: number, domed: boolean) => {
    const right: Plan[] = [[-w / 2, -.45], [w / 2 - .17, -.45], [w / 2, -.30],
      [w / 2, .30], [w / 2 - .17, .45], [-w / 2, .45]];
    const shell = [footprint(right, .064, h - .064).translate(x, 0, z),
      footprint(right.map(([a, b]): Plan => [a * 1.068, b * 1.055]), h - .036, .075).translate(x, 0, z)];
    const door = semicircularArch(.288, .34, .094);
    const face = (g: Geometry) => g.rotateY(Math.PI / 2).translate(x + w / 2 + .008, 0, z);
    add(id + '-separate-low-masonry', brick, shell, 'structure', [.43, .16, 0]);
    add(id + '-door-and-sills', lime, [face(frameWithHole(semicircularArch(.368, .375, .076), door, .063)),
      face(box(.359, .048, .15, 0, .078, .050))], 'facade', [.43, .16, 0]);
    add(id + '-deep-door', glass, [face(relief(door, .017))], 'facade', [.43, .16, 0], 'recess');
    add(id + '-low-roof', green, [footprint(right, h + .035, .061).translate(x, 0, z)], 'crown', [.43, .16, 0]);
    if (domed) {
      const y = h + .19;
      const [main, detail] = onion(.20, .27, x + .14, y, z, 'lozenge', 12);
      add(id + '-dome', green, [cylinder(.145, .125, .12, x + .14, h + .070, z, 12), ...main], 'crown', [.43, .16, 0]);
      add(id + '-dome-accents', claret, detail, 'crown', [.43, .16, 0], 'accent');
      add(id + '-cross', gold, crosses(x + .14, y + .265, z, .12), 'crown', [.43, .16, 0], 'accent');
    }
  };
  lowerWing('c06-basil-1588', 1.98, -1.68, 1.29, .99, true);
  lowerWing('c07-john-1672', 2.14, .89, 1.10, .80, false);

  // Two west stairs with double tents, plus the more modest north porch.
  for (const [idx, [x, z, angle]] of [[-1.75, -2.17, Math.PI], [-1.76, 2.19, 0], [1.52, -2.30, Math.PI]].entries()) {
    const place = (g: Geometry) => g.rotateY(angle).translate(x, 0, z);
    const step: Geometry[] = [];
    const ribs: Geometry[] = [];
    const roof: Geometry[] = [];
    const frames: Geometry[] = [];
    const count = idx === 2 ? 12 : 16;
    for (let i = 0; i < count; i++) {
      const y = .075 + i * (.692 / count);
      const depth = .074;
      step.push(place(box(.522, y, depth + .012, 0, y / 2, 1.12 - i * depth)));
    }
    for (const [i, run] of (idx === 2 ? [.57] : [.22, .77]).entries()) {
      const h = i === 0 ? .73 : .54;
      const spring = h + .35;
      for (const side of [-1, 1]) {
        ribs.push(place(box(.12, h, .17, side * .295, h / 2 + .24, run)));
        for (const y of [.29, .48, h + .20]) frames.push(place(box(.12, .023, .188, side * .295, y, run)));
      }
      const doorway = semicircularArch(.46, h - .23, .31);
      const surround: Plan[] = [[-.368, .27], [.368, .27], [.368, spring + .19], [-.368, spring + .19]];
      ribs.push(place(frameWithHole(surround, doorway, .098).translate(0, 0, run + .19)));
      frames.push(place(frameWithHole(semicircularArch(.517, h - .213, .292), doorway, .028)
        .translate(0, 0, run + .282)));
      frames.push(place(box(.737, .027, .12, 0, spring + .132, run + .244)),
        place(box(.759, .027, .15, 0, spring + .176, run + .215)));
      roof.push(place(cylinder(.503, .017, .63, 0, spring + .16, 0, 4)
        .rotateY(Math.PI / 4).translate(0, 0, run)));
    }
    add('c09-porch-' + idx + '-treads', rock, step, 'structure', [x * .27, .38, z * .22]);
    add('c09-porch-' + idx + '-open-arches', panel, ribs, 'facade', [x * .27, .38, z * .22]);
    add('c09-porch-' + idx + '-stone-frames', lime, frames, 'facade', [x * .27, .38, z * .22]);
    add('c09-porch-' + idx + '-tent-roofs', green, roof, 'crown', [x * .27, .38, z * .22]);
  }

  const bx = 2.43;
  const bz = 1.76;
  const turn = (g: Geometry) => g.rotateY(-.23).translate(bx, 0, bz);
  const lower = [turn(box(1.05, .71, 1.03, 0, .40, 0)), turn(box(.85, .67, .89, 0, 1.11, 0)),
    turn(footprint(loop(.53, 8, Math.PI / 8), 1.43, .16))];
  const open: Geometry[] = [];
  const coloured: Geometry[] = [];
  const tent: Geometry[] = [];
  const casing: Geometry[] = [];
  const lowerR = .50;
  const upperR = .092;
  const lean = Math.atan2((lowerR - upperR) * Math.cos(Math.PI / 8), 1.17);
  const slant = 1.17 / Math.cos(lean);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    const hole = semicircularArch(.233, .30, 1.57, 0, 9);
    const wall: Plan[] = [[-.172, 1.54], [.172, 1.54], [.172, 2.15], [-.172, 2.15]];
    open.push(turn(frameWithHole(wall, hole, .092).translate(0, 0, .411).rotateY(a)),
      turn(box(.067, .56, .113, .139, 1.84, .45).rotateY(a)));
    coloured.push(turn(frameWithHole(semicircularArch(.311, .322, 1.55), hole, .035)
      .translate(0, 0, .503).rotateY(a)));
    const lower = lowerR * Math.sin(Math.PI / 8);
    const upper = upperR * Math.sin(Math.PI / 8);
    const face = (g: Geometry) => turn(g.rotateX(-lean).translate(0, 2.197, lowerR * Math.cos(Math.PI / 8)).rotateY(a));
    const skin = new THREE.Shape([new THREE.Vector2(-lower, 0), new THREE.Vector2(lower, 0),
      new THREE.Vector2(upper, slant), new THREE.Vector2(-upper, slant)]);
    for (const t of [.10, .29, .48]) {
      const y = t * slant;
      const aperture = semicircularArch(.066, .076, y, 0, 8);
      skin.holes.push(new THREE.Path(aperture.map(([x, y]) => new THREE.Vector2(x, y))));
      const outside: Plan[] = [[-.049, y - .012], [.049, y - .012], [.049, y + .096],
        [0, y + .143], [-.049, y + .096]];
      casing.push(face(frameWithHole(outside, aperture, .024).translate(0, 0, .012)));
    }
    tent.push(face(new THREE.ExtrudeGeometry(skin, { depth: .017, bevelEnabled: false })));
    coloured.push(face(bar([-lower, 0, .018], [-upper, slant, .018], .015)));
  }
  add('c10-southeast-belfry-base', brick, lower, 'structure', [.59, .62, .42]);
  add('c10-open-bell-arches', panel, open, 'facade', [.59, .62, .42]);
  add('c10-bells', bronze, [turn(cylinder(.144, .069, .237, 0, 1.65, 0, 14)),
    turn(bar([0, 1.88, 0], [0, 2.15, 0], .037))], 'facade', [.59, .62, .42]);
  add('c10-belfry-tent-and-flashings', green, [
    turn(footprint(loop(.525, 8, Math.PI / 8), 2.136, .064)),
    ...tent, ...onion(.147, .209, bx, 3.395, bz, 'fluted', 10).flat(),
  ], 'crown', [.59, .62, .42]);
  add('c10-lucarne-red-frames', brick, casing, 'crown', [.59, .62, .42]);
  add('c10-coloured-lucarnes', lime, coloured, 'crown', [.59, .62, .42]);
  add('c10-belfry-cross', gold, crosses(bx, 3.594, bz, .168), 'crown', [.59, .62, .42], 'accent');
}
