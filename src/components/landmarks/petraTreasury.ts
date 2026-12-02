import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, gridSurface, lathe, relief,
  shape, sphere, stone, type Plan, type Point } from './architecturalGeometry';

const UNIT = 6.5;
const TURN = Math.PI * 2;
type Geometry = THREE.BufferGeometry;

function rect(x0: number, x1: number, y0: number, y1: number): Plan[] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

export function buildPetraTreasury(ctx: ArchitectureBuilderContext) {
  const rock = ctx.mat(new THREE.MeshStandardMaterial({
    vertexColors: true, color: 0xffffff, roughness: .985, metalness: 0, side: THREE.DoubleSide,
  }), 'sandstone');
  const cut = stone(ctx, 0xb9977c, .94, 0, 'sandstone');
  const accent = stone(ctx, 0xc6a284, .95, 0, 'sandstone');
  const repair = stone(ctx, 0xad927e, .96, 0, 'sandstone');
  const shadow = stone(ctx, 0x65483d, .94, 0, 'sandstone');
  const weatheredRock = stone(ctx, 0x8d7560, .99, 0, 'sandstone');
  const sootRock = stone(ctx, 0x5e4b3e, .99, 0, 'sandstone');
  const carvedBack = stone(ctx, 0x665144, .975, 0, 'sandstone');
  const add = (id: string, mat: THREE.Material, pieces: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, pieces.map(g => g.scale(1 / UNIT, 1 / UNIT, 1 / UNIT)), layer, lift, role);
    if (mesh) mesh.name = 'petra-treasury:' + id;
  };
  const baseLift: Point = [0, -.27, 0];
  const rockLift: Point = [0, -.12, -.58];
  const lowerLift: Point = [0, .23, .22];
  const upperLift: Point = [0, .87, .28];
  const rockTop = (x: number) => 43.05 + 1.28 * Math.sin(x * .20) + .58 * Math.cos(x * .57 + 1)
    + .43 * Math.sin(x * 1.37 + .72) + .21 * Math.cos(x * 2.61 - .33);
  const rearZ = (x: number, v: number) => -15.1 + .76 * Math.sin(x * .23 + v * 7.5);
  const frontZ = (x: number, y: number) => {
    const a = Math.abs(x);
    const slot = THREE.MathUtils.smoothstep(a, 12.45, 17.15);
    const shoulder = THREE.MathUtils.smoothstep(a, 17.15, 21.5);
    const canopy = Math.max(0, 1 - (a / 12.45) ** 6);
    const stratum = .36 * Math.sin(y * 1.01 + x * .51) + .26 * Math.sin(y * .371 - x * 1.83)
      + .13 * Math.sin(y * 2.73 + x * .97) + .08 * Math.cos(y * 6.11 - x * .42);
    const erosion = (.10 * Math.sin(y * 4.73 + x * 3.17) + .06 * Math.cos(y * 8.91 - x * 4.52)
      + .035 * Math.sin(y * 15.7 + x * 9.3)) * (.25 + slot * .22 + shoulder * .53);
    return -4.70 + slot * 4.94 + shoulder * 4.2 + canopy * 5.72
      + (slot * .40 + shoulder * .60) * stratum + shoulder * Math.sin(x * 2.8 + y * .43) * .46
      + erosion;
  };
  const ground = footprint([[-24.9, -16.4], [26.3, -15.8], [26.6, 8.3], [17.6, 11.1], [-21, 10.6],
    [-25.7, 7.1]], 0, .18);
  const rear = gridSurface(33, 35, (u, v) => {
    const x = -25 + 50.9 * u;
    return [x, v * rockTop(x), rearZ(x, v)];
  });
  const cap = gridSurface(37, 22, (u, v) => {
    const x = -25 + 50.9 * u;
    const y = rockTop(x);
    return [x, y + Math.sin(v * Math.PI) * Math.cos(x * .3) * .63,
      THREE.MathUtils.lerp(rearZ(x, 1), frontZ(x, y), v)];
  });
  const rockFace = (sign: number) => gridSurface(36, 58, (u, v) => {
    const a = 12.45 + (sign < 0 ? u : 1 - u) * (sign < 0 ? 12.55 : 13.45);
    const x = sign * a;
    const y = v * rockTop(x);
    return [x, y, frontZ(x, y)];
  });
  const sides = [-1, 1].map(sign => gridSurface(25, 25, (u, v) => {
    const x = sign < 0 ? -25 : 25.9;
    const front = sign > 0 ? u : 1 - u;
    const y = rockTop(x) * v;
    return [x + Math.sin(front * Math.PI) * sign * 1.13 * Math.sin(v * Math.PI), y,
      THREE.MathUtils.lerp(rearZ(x, v), frontZ(x, y), front)];
  }));
  const overhang = gridSurface(46, 12, (u, v) => {
    const x = 12.48 - u * 24.96;
    const roof = rockTop(x);
    return [x, (39.44 + .20 * Math.sin(x * .21)) * (1 - v) + roof * v,
      THREE.MathUtils.lerp(-4.70, frontZ(x, roof), v)];
  });
  const sandstone = [ground, rear, cap, overhang, rockFace(1), rockFace(-1), ...sides];
  const dark = new THREE.Color(0x786354);
  const light = new THREE.Color(0xb99c83);
  const tone = new THREE.Color();
  for (const g of sandstone) {
    const pos = g.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const band = y * 1.21 + .16 * Math.sin(x * .48) + .42 * Math.sin(x * .116);
      const ratio = THREE.MathUtils.clamp(.57 + .23 * Math.sin(band) + .11 * Math.sin(2.34 * band), 0, 1);
      tone.copy(dark).lerp(light, ratio);
      colors.set([tone.r, tone.g, tone.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  add('c01-continuous-cliff-and-side-cuts', rock, sandstone, 'foundation', rockLift);

  const strata: Geometry[] = [];
  const fissures: Geometry[] = [];
  const hash = (value: number) => {
    const x = Math.sin(value * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  for (const sign of [-1, 1]) {
    for (let row = 0; row < 11; row++) {
      const y = 7.2 + row * 3.08 + (hash(row + 61) - .5) * .52;
      const top = y + .11 + .08 * hash(row * 13 + sign);
      strata.push(gridSurface(14, 1, (u, v) => {
        const x = sign * (13.25 + u * 11.2);
        return [x, THREE.MathUtils.lerp(y, top, v), frontZ(x, y) + .035 + .026 * hash(row * 19 + u * 7)];
      }));
      fissures.push(gridSurface(14, 1, (u, v) => {
        const x = sign * (13.35 + u * 11.1);
        return [x, y - .045 - v * (.14 + .08 * hash(row * 11 + u)), frontZ(x, y) + .026];
      }));
    }
    for (let row = 0; row < 4; row++) {
      const x = sign * (14.8 + row * 2.72);
      const baseY = 11.4 + 6.9 * hash(row * 37 + sign);
      fissures.push(box(.07 + .025 * hash(row * 9), 2.1 + 3.4 * hash(row * 23),
        .09, x, baseY, frontZ(x, baseY) + .055));
    }
  }
  add('c01-stratified-sandstone-ledges', weatheredRock, strata, 'foundation', rockLift);
  add('c01-deep-weathering-fissures', sootRock, fissures, 'foundation', rockLift);

  const vest: Geometry[] = [
    box(14.0, .52, 5.93, 0, .79, -2.99),
    box(5.45, 13.65, 6.01, -9.72, 7.2, -3.05),
    box(5.45, 13.65, 6.01, 9.72, 7.2, -3.05),
    box(24.9, .79, 6.32, 0, 13.92, -3.14),
  ];
  // Three portal openings are surrounded by continuous, recessed rock walls.
  const back = shape(rect(-7, 7, .6, 13.8));
  const door = rect(-2.55, 2.55, 2.55, 10.45);
  back.holes.push(shape(door));
  vest.push(new THREE.ExtrudeGeometry(back, { depth: 1.13, bevelEnabled: false }).translate(0, 0, -7.13),
    box(24.9, 39.27, 5.80, 0, 19.77, -10.72));
  const openingTrim: Geometry[] = [];
  const openingRecess: Geometry[] = [relief(rect(-2.94, 2.94, 2.80, 10.74), .10).translate(0, 0, -7.78)];
  for (const sign of [-1, 1]) {
    const z = -4.51;
    const sideOpening = shape(rect(-2.8, 2.7, .56, 8.9));
    const aperture = rect(-1.28, 1.12, 1.18, 6.45);
    sideOpening.holes.push(shape(aperture));
    const place = (g: Geometry) => g.rotateY(-sign * Math.PI / 2).translate(sign * 6.39, 0, z);
    // Carve the adjacent side doors into the vestibule flank before the backing mass.
    vest.push(place(new THREE.ExtrudeGeometry(sideOpening, { depth: .61, bevelEnabled: false })));
    openingRecess.push(place(relief(aperture, .05).translate(0, 0, -.16)));
    for (const j of [-1, 1]) openingTrim.push(place(box(.23, 5.55, .37, j * 1.21, 3.9, .69)));
    openingTrim.push(place(box(2.95, .48, .44, -.08, 6.75, .68)));
  }
  const portalTrim = [[5.75, .22, 10.60, .36], [6.38, .32, 10.85, .52],
    [6.71, .31, 11.13, .67], [6.94, .17, 11.41, .78]];
  for (const [width, height, y, depth] of portalTrim) openingTrim.push(box(width, height, depth, 0, y, -6 + depth / 2));
  for (const sign of [-1, 1]) openingTrim.push(box(.36, 7.59, .48, sign * 2.77, 6.65, -5.83));
  openingTrim.push(relief([[-3.43, 11.48], [3.43, 11.48], [.14, 12.85], [-.16, 12.86]], .67).translate(0, 0, -6.10));
  add('c03-vestibule-and-rock-reveals', cut, vest, 'structure', rockLift);
  add('c03-portal-mouldings', accent, openingTrim, 'facade', lowerLift);
  add('c03-portal-dark-returns', shadow, openingRecess, 'facade', rockLift, 'recess');

  // Petra is not a building placed in front of a cliff: the orders are cut
  // directly into a continuous, solid rock face. A separate shadowed backing
  // closes the lower storey behind the six columns while the existing vestibule
  // still supplies the deep portal through it.
  const lowerFace = shape(rect(-12.45, 12.45, .52, 14.22));
  lowerFace.holes.push(shape(rect(-2.55, 2.55, 2.55, 10.45)));
  const lowerBacking = new THREE.ExtrudeGeometry(lowerFace, { depth: 2.18, bevelEnabled: false })
    .translate(0, 0, -2.41);
  const wallJoints: Geometry[] = [];
  for (let y = 1.38; y < 13.9; y += 1.16) {
    wallJoints.push(box(24.62, .022 + .009 * hash(y * 17), .022, 0, y, -.224),
      box(.020, .024, .021, -12.21, y + .04, -.222),
      box(.020, .024, .021, 12.21, y + .04, -.222));
  }
  add('c03-carved-continuous-lower-wall', carvedBack, [lowerBacking], 'structure', rockLift);
  add('c03-bedding-joints-behind-the-orders', sootRock, wallJoints, 'facade', rockLift, 'recess');

  // The upper mass already has depth, but its front face was too light to read
  // as a solid carving. A slightly warmer back plane and three broad ledger
  // courses give the pavilions a measurable rock wall behind them.
  const upperFace = shape(rect(-12.38, 12.38, 14.12, 31.02));
  add('c03-carved-continuous-upper-wall', carvedBack, [
    new THREE.ExtrudeGeometry(upperFace, { depth: .31, bevelEnabled: false }).translate(0, 0, -4.46),
  ], 'structure', rockLift);
  add('c03-upper-wall-bedding-courses', weatheredRock, [
    ...Array.from({ length: 6 }, (_, row) =>
      box(24.56, .038 + .012 * (row % 2), .032, 0, 15.4 + row * 2.36, -4.135)),
  ], 'facade', rockLift);

  const steps: Geometry[] = [];
  for (let i = 0; i < 4; i++) steps.push(box(3.92, .24 * (i + 1), .32, 0,
    .18 + .12 * (i + 1), 1.45 - .31 * i));
  for (let i = 0; i < 7; i++) steps.push(box(5.52, .253 * (i + 1), .385, 0,
    1.05 + .1265 * (i + 1), -3.21 - .38 * i));
  const threshold = shape(rect(-2.84, 2.84, 5.88, 6.49));
  const cavity = Array.from({ length: 32 }, (_, i): Plan => [.165 * Math.cos(i * TURN / 32),
    6.13 + .165 * Math.sin(i * TURN / 32)]);
  threshold.holes.push(shape(cavity));
  steps.push(new THREE.ExtrudeGeometry(threshold, { depth: .24, bevelEnabled: false })
    .rotateX(-Math.PI / 2).translate(0, 2.59, 0));
  steps.push(box(.57, .13, .07, 3.52, 1.10, -4.77), box(.57, .13, .07, 3.52, 1.10, -5.22),
    box(.07, .13, .45, 3.23, 1.10, -5.0), box(.07, .13, .45, 3.81, 1.10, -5.0),
    box(.76, .017, .082, 3.13, 1.058, -4.98));
  add('c03-four-vestibule-and-seven-portal-treads', accent, steps, 'structure', baseLift);

  const orderTrim: Geometry[] = [];
  const leafwork: Geometry[] = [];
  const column = (x: number, z: number, base: number, top: number, r: number, kind: 'full' | 'three-quarter' | 'quarter', rot = 0) => {
    const sweep = { full: TURN, 'three-quarter': TURN * .75, quarter: TURN * .25 }[kind];
    const start = -sweep / 2 + rot;
    const chamfer = r * .75;
    const plinth = r * .36;
    const crown = r * 1.52;
    const shaft = gridSurface(13, kind === 'quarter' ? 24 : 96, (u, v) => {
      const a = start + sweep * v;
      const entasis = 1.0 - .137 * u + Math.sin(Math.PI * u) * .012;
      const flutes = 1 - .030 * (.5 - .5 * Math.cos(24 * a)) - .004 * Math.sin(u * 15 + a * 2);
      const volume = r * entasis * flutes;
      return [x + volume * Math.sin(a), base + chamfer + u * (top - base - chamfer - crown), z + volume * Math.cos(a)];
    });
    orderTrim.push(box(r * 2.66, plinth, r * 2.7, x, base + plinth / 2, z),
      lathe([[r * 1.23, 0], [r * 1.22, r * .16], [r * .98, r * .22], [r * .95, r * .28], [r, r * .39]],
        x, base + plinth, z, 24),
      lathe([[r * .84, 0], [r * 1.02, crown * .45], [r * 1.22, crown * .78], [r * 1.26, crown]],
        x, top - crown, z, 24),
      box(r * 2.74, r * .195, r * 2.72, x, top - r * .056, z));
    for (let i = 0; i < 9; i++) {
      const a = start + (i + .5) * sweep / 9;
      const leaf: Plan[] = [[-.20, top - crown * .83], [.20, top - crown * .83], [.36, top - crown * .37],
        [.18, top - crown * .18], [0, top - crown * .13], [-.19, top - crown * .29], [-.29, top - crown * .53]];
      leafwork.push(relief(leaf, r * .21).translate(0, 0, r * .92)
        .rotateY(a).translate(x, 0, z));
    }
    return shaft;
  };
  const lowerShafts: Geometry[] = [];
  const attachments: Geometry[] = [];
  for (const [i, x] of [-11.39, -6.83, -2.91, 3.08, 6.91, 11.46].entries()) {
    const outside = i === 0 || i === 5;
    lowerShafts.push(column(x, -.12, 1.02, 14.10, .725, outside ? 'three-quarter' : 'full'));
    if ([0, 1, 4, 5].includes(i)) attachments.push(box(outside ? 1.48 : .47, 12.79, outside ? 1.77 : 1.02,
      x, 7.47, outside ? -.91 : -.74));
  }
  add('c02-six-lower-shafts', cut, lowerShafts, 'structure', lowerLift);
  add('c02-outer-shafts-and-four-rock-returns', cut, attachments, 'structure', lowerLift);
  add('c02-third-shaft-1962-patch', repair, [gridSurface(5, 13, (u, v) => {
    const a = -.93 + v * 1.84;
    const r = .708;
    return [-2.91 + r * Math.sin(a), 4.17 + 1.55 * u, -.12 + r * Math.cos(a)];
  })], 'facade', lowerLift);
  const niches = [-9.16, 9.16].map(x => box(3.4, 9.1, 1.08, x, 6.3, -1.04));
  add('c05-weathered-relief-bays', cut, niches, 'facade', lowerLift);
  const dioscuri: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const x = sign * 9.16;
    const reach = -sign;
    dioscuri.push(
      sphere(1, x, 3.88, -.42, 14, 10).scale(.94, .52, .28),
      bar([x + reach * .38, 4.10, -.42], [x + reach * .72, 5.02, -.42], .32, .24),
      sphere(.28, x + reach * .78, 5.19, -.42, 10, 7).scale(.82, 1.2, .62),
      bar([x - .34, 3.72, -.42], [x - .42, 2.68, -.42], .13, .12),
      bar([x - .06, 3.66, -.42], [x - .12, 2.54, -.42], .12, .11),
      bar([x + .28, 3.65, -.42], [x + .35, 2.56, -.42], .13, .12),
      bar([x + .54, 3.68, -.42], [x + .63, 2.61, -.42], .12, .11),
      cylinder(.15, .19, .83, x + reach * .08, 4.25, -.36, 9),
      sphere(.23, x + reach * .08, 5.22, -.36, 10, 7),
      bar([x + reach * .10, 4.75, -.28], [x + reach * .62, 5.06, -.27], .075, .09),
      bar([x + reach * .55, 5.12, -.29], [x + reach * .92, 5.43, -.29], .085, .10),
      sphere(.11, x + reach * .35, 5.48, -.30, 8, 6),
      box(.11, .85, .07, x + reach * .05, 4.55, -.35),
    );
  }
  for (const geometry of dioscuri) geometry.translate(0, 4.0, 0);
  add('c05-dioscuri-horse-and-rider-reliefs', accent, dioscuri, 'facade', lowerLift);

  const lowerCrown: Geometry[] = [];
  for (const [w, h, y, z] of [[24.9, .37, 14.32, .49], [24.67, .69, 14.84, .48], [24.74, .53, 15.46, .67],
    [25.02, .30, 15.89, .82], [24.93, .22, 16.10, .93], [24.86, .32, 16.36, .78]]) {
    lowerCrown.push(box(w, h, z + 1.69, 0, y, (z - 1.69) / 2));
  }
  for (let i = -26; i <= 26; i++) lowerCrown.push(box(.17, .165, .21, i * .46, 15.81, .82));
  lowerCrown.push(relief([[-7.31, 16.48], [7.31, 16.48], [-.14, 19.05]], 1.22).translate(0, 0, -.60));
  for (const [x, y] of [[-4.85, 17.31], [0, 17.83], [4.85, 17.31]] as const) {
    lowerCrown.push(cylinder(.34, .34, .10, 0, 0, 0, 24).rotateX(Math.PI / 2).translate(x, y, -.42));
    for (let petal = 0; petal < 8; petal++) {
      const a = petal * TURN / 8;
      lowerCrown.push(sphere(.10, x + Math.cos(a) * .39, y + Math.sin(a) * .39, -.40, 8, 6));
    }
  }
  for (const x of [-7.58, 7.58]) {
    lowerCrown.push(sphere(.21, x, 16.72, -.43, 10, 7), sphere(.13, x, 16.96, -.43, 8, 6));
  }
  for (const sign of [-1, 1]) {
    for (const [dy, z, w] of [[0, .65, .27], [.19, .78, .21], [.29, .85, .12]]) {
      lowerCrown.push(bar([-.14, 19.05 + dy, z], [sign * 7.58, 16.47 + dy, z], w, .28));
    }
  }
  add('c06-lower-entablature-dentils-and-pediment', accent, lowerCrown, 'crown', lowerLift);
  add('c02-lower-bases-capitals-and-abaci', accent, orderTrim.splice(0), 'facade', lowerLift);
  add('c02-lower-worn-acanthus', cut, leafwork.splice(0), 'facade', lowerLift);

  const upper: Geometry[] = [box(24.90, .81, 4.9, 0, 19.82, -2.18),
    box(24.90, 25.56, 2.12, 0, 27.0, -5.62)];
  const wings: Geometry[] = [];
  const upperShafts: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const x = sign * 8.88;
    upper.push(box(6.05, 11.82, 3.05, x, 25.94, -1.97));
    upperShafts.push(column(sign * 11.54, -.36, 20.39, 30.05, .52, 'three-quarter'),
      column(sign * 6.7, -.34, 20.40, 30.05, .56, 'quarter', -sign * .42));
    wings.push(box(6.55, .74, 2.27, x, 30.46, -1.23),
      box(6.75, .31, 2.57, x, 31.0, -1.13),
      // The two upper pediments survive as separate outer and inner fragments.
      // Their central tympana and the shared apex are lost, so a full triangle
      // would make the ruin look restored.
      relief([[sign * 12.29, 31.06], [sign * 9.54, 31.06], [sign * 11.08, 32.14]], 2.48)
        .translate(0, 0, -2.63),
      relief([[sign * 7.46, 31.06], [sign * 5.89, 31.06], [sign * 5.79, 34.1],
        [sign * 6.72, 33.46]], 2.48).translate(0, 0, -2.63),
      cylinder(.46, .46, .12, 0, 0, 0, 24).rotateX(Math.PI / 2).translate(sign * 8.72, 31.95, -1.34),
      ...Array.from({ length: 8 }, (_, petal) => {
        const a = petal * TURN / 8;
        return sphere(.11, sign * 8.72 + Math.cos(a) * .52, 31.95 + Math.sin(a) * .52, -1.32, 8, 6);
      }),
      sphere(.23, sign * 12.26, 31.28, -1.36, 8, 6),
      bar([sign * 12.54, 31.20, -.04], [sign * 9.38, 32.02, -.04], .31, .39),
      bar([sign * 7.30, 33.24, -.04], [sign * 5.76, 34.28, -.04], .31, .39));
  }
  const tholosZ = -2.04;
  upper.push(cylinder(3.34, 3.15, 10.0, 0, 20.35, tholosZ, 56));
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * .65;
    upperShafts.push(column(3.48 * Math.sin(a), tholosZ + 3.48 * Math.cos(a), 20.58, 30.37,
      .47, 'three-quarter', a));
  }
  const roof: Geometry[] = [
    cylinder(4.09, 4.16, .78, 0, 30.39, tholosZ, 56),
    cylinder(4.28, 4.20, .28, 0, 31.16, tholosZ, 56),
    lathe([[4.15, 0], [3.57, .63], [2.87, 1.48], [1.91, 2.67], [1.04, 3.43], [.86, 3.61]],
      0, 31.45, tholosZ, 56),
    cylinder(.85, 1.07, .22, 0, 35.06, tholosZ, 24),
    gridSurface(26, 44, (u, v) => {
      const a = TURN * v;
      const r = .56 + .53 * Math.sin(Math.PI * u) - .30 * u;
      const erosion = .19 * Math.pow(Math.max(0, Math.sin(a * 3 + 2) * Math.cos(u * 13)), 3);
      const edge = r * (1 - erosion);
      return [edge * Math.sin(a), 35.27 + 3.5 * u, tholosZ + edge * Math.cos(a)];
    }),
  ];
  const urnPocks: Geometry[] = [];
  for (const [x, y, z, r] of [
    [-.21, 36.20, -.91, .055],
    [.18, 36.55, -.89, .043],
    [.04, 37.01, -.82, .036],
    [-.30, 36.72, -.88, .028],
    [.28, 35.93, -.93, .031],
  ] as const) {
    urnPocks.push(sphere(r, x, y, tholosZ + z, 10, 8).scale(1.1, .82, .36));
  }
  add('c08-five-urn-pockmarks', shadow, urnPocks, 'crown', upperLift, 'recess');
  add('c01-upper-mass-cut-from-the-cliff', cut, upper, 'structure', rockLift);
  add('c07-broken-pediment-wings', accent, wings, 'crown', upperLift);
  add('c08-engaged-tholos-and-wing-columns', cut, upperShafts, 'facade', upperLift);
  add('c08-tholos-roof-and-eroded-urn', accent, roof, 'crown', upperLift);
  add('c08-upper-bases-capitals-and-abaci', accent, orderTrim, 'facade', upperLift);
  add('c08-upper-worn-acanthus', cut, leafwork, 'facade', upperLift);
}
