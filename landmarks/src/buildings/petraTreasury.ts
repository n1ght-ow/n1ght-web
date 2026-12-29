import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, gridSurface, lathe, relief,
  shape, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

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
  // The crest read as a row of dunes: four high-frequency sines added together.
  // Real cliff tops above the Treasury are broader, so keep long swell only.
  const rockTop = (x: number) => 44.28 + 1.05 * Math.sin(x * .17 + .4) + .42 * Math.cos(x * .37 + 1.2)
    + .16 * Math.sin(x * .79 + .72) + .07 * Math.cos(x * 1.51 - .33);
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
    const swell = (.22 + .10 * Math.sin(x * .23 + .7)) * Math.sin(v * Math.PI);
    const pan = -.85 * Math.exp(-Math.pow((x - 18.5) / 5.2, 2)) * Math.sin(v * Math.PI);
    return [x, y + swell + pan,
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
    // Continuous podium from the ground to the 1.05 m forecourt. It now also
    // carries the two three-quarter shafts beyond the 14 m approach stairs.
    box(24.9, .87, 5.93, 0, .615, -2.99),
    box(5.45, 13.65, 4.715, -9.72, 7.2, -3.6975),
    box(5.45, 13.65, 4.715, 9.72, 7.2, -3.6975),
    box(24.9, .79, 6.32, 0, 13.92, -3.14),
  ];
  // Three portal openings are surrounded by continuous, recessed rock walls.
  const back = shape(rect(-7, 7, .6, 13.8));
  // A02 p.103: below 4.05 m, above 3.85 m wide, 7.95 m high; retaining the
  // 2.55 m sill this puts the head at 10.50 m.
  const portalOpening: Plan[] = [[-2.025, 2.55], [2.025, 2.55], [1.925, 10.50], [-1.925, 10.50]];
  back.holes.push(shape(portalOpening));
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
  // directly into a continuous, solid rock face. The old backing face at
  // z=-0.23 ran through the shafts, hiding the whole rear half of every
  // column (and the 0.47 m returns entirely). Set it 1.09 m further back,
  // which leaves the four round shafts standing clear and turns the 2nd/5th
  // axes into visible rock bands again; the vestibule behind still closes the
  // deep portal.
  const lowerFace = shape(rect(-12.45, 12.45, .52, 14.22));
  lowerFace.holes.push(shape(portalOpening));
  const lowerBacking = new THREE.ExtrudeGeometry(lowerFace, { depth: 2.18, bevelEnabled: false })
    .translate(0, 0, -3.50);
  const wallJoints: Geometry[] = [];
  for (let y = 1.38; y < 13.9; y += 1.16) {
    wallJoints.push(box(24.62, .022 + .009 * hash(y * 17), .022, 0, y, -1.314),
      box(.020, .024, .021, -12.21, y + .04, -1.312),
      box(.020, .024, .021, 12.21, y + .04, -1.312));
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
  // The four approach steps to the 14 x 6 m vestibule run the full width of
  // the terrace (Universes, lower level); only the seven portal steps narrow.
  for (let i = 0; i < 4; i++) steps.push(box(14.0, .24 * (i + 1), .32, 0,
    .18 + .12 * (i + 1), 1.45 - .31 * i));
  // The rear of the top approach tread stopped at z=0.36 while the forecourt
  // started at z=-0.025: a 0.385 m wide hole fell straight to the ground.
  steps.push(box(14.0, .87, .385, 0, .615, .1675));
  for (let i = 0; i < 7; i++) steps.push(box(5.52, .253 * (i + 1), .385, 0,
    1.05 + .1265 * (i + 1), -3.21 - .38 * i));
  // Extend the threshold plate forward to meet the last portal step; the old
  // 0.20 m slot between them dropped 1.77 m to the vestibule floor.
  const threshold = shape(rect(-2.84, 2.84, 5.68, 6.49));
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
  const column = (x: number, z: number, base: number, top: number, r: number,
    kind: 'full' | 'three-quarter' | 'quarter', rot = 0,
    style: { crown?: number; topRatio?: number; plinth?: boolean; base?: 'two-tori' | 'one-torus' } = {}) => {
    const sweep = { full: TURN, 'three-quarter': TURN * .75, quarter: TURN * .25 }[kind];
    const start = -sweep / 2 + rot;
    // A02 pp.102-106: lower shafts 1.40->1.30 m with no entasis and a 1.40 m
    // capital; upper shafts 1.10->1.00 m and a ~0.75 m capital. Both bases are
    // round mouldings only (no square plinths); the upper base is one torus
    // and an astragal.
    const plinth = style.plinth ?? false;
    const baseHeight = r * (plinth ? .75 : .39);
    const crown = style.crown ?? r * 1.52;
    const topRatio = style.topRatio ?? .863;
    const shaftTop = top - crown;
    const shaft = gridSurface(13, kind === 'quarter' ? 24 : 96, (u, v) => {
      const a = start + sweep * v;
      const taper = 1 - (1 - topRatio) * u;
      const flutes = 1 - .030 * (.5 - .5 * Math.cos(24 * a)) - .004 * Math.sin(u * 15 + a * 2);
      const volume = r * taper * flutes;
      return [x + volume * Math.sin(a), base + baseHeight + u * (shaftTop - base - baseHeight), z + volume * Math.cos(a)];
    });
    if (plinth) orderTrim.push(box(r * 2.66, r * .36, r * 2.7, x, base + r * .18, z));
    orderTrim.push(
      style.base === 'one-torus'
        ? lathe([[r * 1.24, 0], [r * 1.22, r * .12], [r * 1.04, r * .20], [r * 1.12, r * .27], [r, r * .39]],
            x, base, z, 24)
        : lathe([[r * 1.10, 0], [r * 1.22, r * .05], [r * 1.26, r * .13], [r * 1.09, r * .20],
            [r * 1.23, r * .31], [r * 1.24, r * .35], [r, r * .39]],
            x, base + (plinth ? r * .36 : 0), z, 24),
      lathe([[r * .84, 0], [r * 1.02, crown * .45], [r * 1.22, crown * .78], [r * 1.26, crown]],
        x, shaftTop, z, 24),
      box(r * 2.74, r * .195, r * 2.72, x, top - r * .0975, z));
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
    lowerShafts.push(column(x, -.12, 1.02, 13.67, .70, outside ? 'three-quarter' : 'full', 0,
      { crown: 1.40, topRatio: 1.30 / 1.40, base: 'two-tori', plinth: false }));
    // Returns reach the recessed rock face (z=-1.32) from inside the shaft.
    // The narrow inner pair was previously buried flush behind the old face.
    if ([0, 1, 4, 5].includes(i)) attachments.push(box(outside ? 1.48 : .47, 12.65, 1.05,
      x, 7.345, -.79));
  }
  add('c02-six-lower-shafts', cut, lowerShafts, 'structure', lowerLift);
  add('c02-outer-shafts-and-four-rock-returns', cut, attachments, 'structure', lowerLift);
  add('c02-third-shaft-1962-patch', repair, [gridSurface(5, 13, (u, v) => {
    const a = -.93 + v * 1.84;
    const r = .684;
    return [-2.91 + r * Math.sin(a), 4.17 + 1.55 * u, -.12 + r * Math.cos(a)];
  })], 'facade', lowerLift);
  const niches = [-9.16, 9.16].map(x => box(3.4, 9.1, 1.08, x, 6.3, -2.13));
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
  for (const geometry of dioscuri) geometry.translate(0, 4.0, -1.09);
  add('c05-dioscuri-horse-and-rider-reliefs', accent, dioscuri, 'facade', lowerLift);

  const lowerCrown: Geometry[] = [];
  for (const [w, h, y, z] of [[24.9, .465, 13.9025, .49], [24.9, .37, 14.32, .49], [24.67, .69, 14.84, .48],
    [24.74, .53, 15.46, .67], [25.02, .30, 15.89, .82], [24.93, .22, 16.10, .93], [24.86, .34, 16.37, .78]]) {
    lowerCrown.push(box(w, h, z + 1.69, 0, y, (z - 1.69) / 2));
  }
  for (let i = -26; i <= 26; i++) lowerCrown.push(box(.17, .165, .21, i * .46, 15.81, .82));
  lowerCrown.push(relief([[-7.31, 16.48], [7.31, 16.48], [-.14, 19.05]], 1.22).translate(0, 0, -.60));
  // The three wreath medallions sit on the front face of the lower pediment
  // (z=0.62). Rotate the disc before translating it, otherwise it drifts off
  // the facade; inset the side wreaths slightly so the petals stay in the
  // triangular tympanum.
  for (const [x, y] of [[-4.42, 17.31], [0, 17.83], [4.42, 17.31]] as const) {
    lowerCrown.push(cylinder(.34, .34, .10, 0, 0, 0, 24).rotateX(Math.PI / 2).translate(x, y, .67));
    for (let petal = 0; petal < 8; petal++) {
      const a = petal * TURN / 8;
      lowerCrown.push(sphere(.10, x + Math.cos(a) * .39, y + Math.sin(a) * .39, .69, 8, 6));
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

  // A02 p.105 §7: the lower frieze repeats canthari between winged panthers
  // ending in scrollwork seven times, with Medusa blocks at the ends; the
  // attic terminates with a single band of 32 rosettes. Keep these as simple
  // low-relief silhouettes and counts rather than inventing the lost carving.
  const friezeRepeats: Geometry[] = [];
  for (let k = 0; k < 7; k++) {
    const cx = -12.45 + 24.9 * (k + .5) / 7;
    friezeRepeats.push(
      relief([[cx - .34, 15.34], [cx + .34, 15.34], [cx + .24, 15.57], [cx - .24, 15.57]], .055)
        .translate(0, 0, .67),
      relief([[cx - .05, 15.15], [cx + .05, 15.15], [cx + .08, 15.35], [cx - .08, 15.35]], .045)
        .translate(0, 0, .67));
    for (const s of [-1, 1]) {
      friezeRepeats.push(relief([[cx + s * .38, 15.47], [cx + s * 1.25, 15.57],
        [cx + s * 1.35, 15.43], [cx + s * .62, 15.34]], .045).translate(0, 0, .655));
    }
  }
  for (const s of [-1, 1]) {
    friezeRepeats.push(relief([[s * 12.05, 15.32], [s * 12.4, 15.32], [s * 12.4, 15.58],
      [s * 12.05, 15.58]], .08).translate(0, 0, .66));
  }
  add('c06-lower-frieze-seven-repeats', accent, friezeRepeats, 'facade', lowerLift);

  const rosettes: Geometry[] = [];
  for (let k = 0; k < 32; k++) {
    const cx = -12.45 + 24.9 * (k + .5) / 32;
    const petals: Plan[] = Array.from({ length: 16 }, (_, j): Plan => {
      const a = j * TURN / 16;
      const rr = j % 2 ? .055 : .115;
      return [cx + Math.cos(a) * rr, 19.82 + Math.sin(a) * rr];
    });
    rosettes.push(relief(petals, .055).translate(0, 0, .27));
  }
  add('c06-attic-rosettes-thirty-two', accent, rosettes, 'facade', lowerLift);

  const upper: Geometry[] = [box(24.90, .81, 4.9, 0, 19.82, -2.18),
    box(24.90, 25.56, 2.12, 0, 27.0, -5.62)];
  const wings: Geometry[] = [];
  const upperShafts: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const x = sign * 8.88;
    // Stop the wing mass under the frieze. The earlier block rose above the
    // pediment base and silently filled the central break of the ruined
    // pediment; the frieze and raking fragments are separate pieces above it.
    upper.push(box(6.05, 10.06, 3.05, x, 25.06, -1.97));
    upperShafts.push(
      column(sign * 11.54, -.36, 20.39, 30.05, .55, 'three-quarter', 0,
        { crown: .75, topRatio: 1.00 / 1.10, base: 'one-torus', plinth: false }),
      column(sign * 6.7, -.34, 20.40, 30.05, .55, 'quarter', -sign * .42,
        { crown: .75, topRatio: 1.00 / 1.10, base: 'one-torus', plinth: false }));
    wings.push(box(6.55, .74, 2.27, x, 30.46, -1.23),
      box(6.75, .31, 2.57, x, 31.0, -1.13),
      // The two upper pediments survive as separate outer and inner fragments.
      // Their central tympana and the shared apex are lost, so a full triangle
      // would make the ruin look restored.
      relief([[sign * 12.29, 31.06], [sign * 9.54, 31.06], [sign * 11.08, 32.14]], 2.48)
        .translate(0, 0, -2.63),
      relief([[sign * 7.46, 31.06], [sign * 5.89, 31.06], [sign * 5.79, 34.1],
        [sign * 6.72, 33.46]], 2.48).translate(0, 0, -2.63),
      // The centre of each upper pediment is broken away, so no wreath is
      // placed in the missing tympanum. Only the corner acroterion survives.
      sphere(.23, sign * 12.26, 31.28, -.20, 8, 6),
      bar([sign * 12.54, 31.20, -.04], [sign * 9.38, 32.02, -.04], .31, .39),
      bar([sign * 7.30, 33.24, -.04], [sign * 5.76, 34.28, -.04], .31, .39));
  }
  // A block dentil course follows the underside of each surviving raking
  // cornice (clearly visible in the right-hand wing on the forecourt photo).
  const rakingDentils = [
    [9.54, 31.06, 11.08, 32.14, .575, -.82],
    [11.08, 32.14, 12.29, 31.06, -.667, -.747],
    [5.89, 31.06, 5.79, 34.1, .999, .033],
    [7.46, 31.06, 6.72, 33.46, -.956, -.295],
  ] as const;
  for (const sign of [-1, 1]) {
    for (const [x0, y0, x1, y1, nx, ny] of rakingDentils) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const count = Math.floor(len / .19);
      for (let i = 0; i < count; i++) {
        const t = (i + .5) / count;
        wings.push(box(.11, .11, .22, 0, 0, 0)
          .rotateZ(sign * Math.atan2(y1 - y0, x1 - x0))
          .translate(sign * (x0 + (x1 - x0) * t + nx * .22),
            y0 + (y1 - y0) * t + ny * .22, -.12));
      }
    }
  }
  const tholosZ = -2.04;
  // A02 p.101 §3: the round pavilion is 4.70 m across without its columns.
  // Shrink the drum to r=2.35 and carry the column ring, roof and cornice in
  // with the same relative overhang (column axis 2.35 + .33 = 2.68).
  const THOLOS_RING = 2.68;
  const ROOF_SCALE = THOLOS_RING / 3.48;
  upper.push(cylinder(2.35, 2.35, 10.0, 0, 20.35, tholosZ, 56));
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * .65;
    upperShafts.push(column(THOLOS_RING * Math.sin(a), tholosZ + THOLOS_RING * Math.cos(a), 20.58, 30.37,
      .55, 'three-quarter', a,
      { crown: .75, topRatio: 1.00 / 1.10, base: 'one-torus', plinth: false }));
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
  for (const g of roof) g.translate(0, 0, -tholosZ).scale(ROOF_SCALE, 1, ROOF_SCALE).translate(0, 0, tholosZ);
  // Five illustrative pockmarks only: the sources give neither a count nor a
  // diameter (row :37 stays deferred). They sit on the front of the urn body
  // at the measured surface z. Scale about the sphere's own centre first,
  // then translate; scaling already-translated world coordinates was the
  // r01 bug that put them on the capital.
  const urnPocks: Geometry[] = [];
  for (const [x, y, z, r] of [
    [-.21, 36.20, -1.403, .055],
    [.18, 36.55, -1.346, .043],
    [.04, 37.01, -1.390, .036],
    [-.30, 36.72, -1.388, .028],
    [.28, 35.93, -1.496, .031],
  ] as const) {
    urnPocks.push(sphere(r, 0, 0, 0, 10, 8).scale(1.1, .82, .36).translate(x, y, z));
  }
  add('c08-five-urn-pockmarks', shadow, urnPocks, 'crown', upperLift, 'recess');

  // ---------------------------------------------------------------------
  // Upper-order figures (Universes in Universe, Isis / Amazons / Nikes).
  // Every upper relief is set like a statue on its own pedestal: dancing
  // Amazons in the two wing niches, winged Nikes on the dark backs of the
  // two slots beside the tholos, and Isis in the central tholos.
  // ---------------------------------------------------------------------
  const circlePlan = (cx0: number, cy0: number, r: number, n = 14): Plan[] =>
    Array.from({ length: n }, (_, i): Plan => {
      const a = i * TURN / n;
      return [cx0 + Math.cos(a) * r, cy0 + Math.sin(a) * r];
    });
  const carvedFigure = (target: Geometry[], cx: number, base: number, z: number, mirror: number,
    points: Plan[], depth = .22) => {
    target.push(relief(points.map(([px, py]) => [cx + mirror * px, base + py]), depth)
      .translate(0, 0, z));
  };
  const amazonRelief: Geometry[] = [];
  const amazonPedestal: Geometry[] = [];
  const amazonShield: Geometry[] = [];
  const nikeRelief: Geometry[] = [];
  const nikePedestal: Geometry[] = [];
  const isisRelief: Geometry[] = [];
  const isisPedestal: Geometry[] = [];
  const isisNiche: Geometry[] = [];
  const tholosSideAmazons: Geometry[] = [];
  const tholosSidePedestals: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const cx = sign * 9.08;
    const base = 22.27;
    const reliefStart = amazonRelief.length;
    const pedestalStart = amazonPedestal.length;
    amazonPedestal.push(
      box(2.1, .72, .44, cx, 21.3, -.26),
      box(2.46, .26, .54, cx, 21.79, -.22),
      box(1.84, .34, .4, cx, 22.1, -.28),
    );
    // Long pleated chiton, turned torso and a featureless head. The faces
    // were deliberately destroyed and are not restored here.
    carvedFigure(amazonRelief, cx, base, -.44, sign,
      [[-.34, 0], [.34, 0], [.47, 1.12], [.36, 1.99], [-.36, 1.99], [-.47, 1.12]]);
    carvedFigure(amazonRelief, cx, base, -.44, sign,
      [[-.31, 1.93], [.31, 1.93], [.43, 3.05], [.2, 3.49], [-.2, 3.49], [-.43, 3.05]]);
    carvedFigure(amazonRelief, cx, base, -.43, sign, circlePlan(0, 3.72, .22), .2);
    // Both arms are raised to swing an axe above the head.
    amazonRelief.push(
      bar([cx + sign * .35, base + 3.2, -.33], [cx + sign * .8, base + 4.18, -.33], .16, .2),
      bar([cx + sign * .8, base + 4.18, -.33], [cx + sign * .12, base + 4.42, -.33], .15, .2),
      bar([cx - sign * .35, base + 3.18, -.33], [cx - sign * .64, base + 2.56, -.33], .15, .18),
    );
    carvedFigure(amazonRelief, cx, base, -.41, sign,
      [[.1, 4.26], [.47, 4.16], [.38, 4.78], [.08, 4.62]], .19);
    if (sign > 0) {
      // Only the right-hand Amazon carries the long shield with cut ends.
      carvedFigure(amazonShield, cx, base, -.4, sign,
        [[-.88, 1.28], [-.42, 1.28], [-.32, 1.52], [-.32, 2.72], [-.42, 2.98],
          [-.78, 2.98], [-.88, 2.72], [-.88, 1.52]], .24);
    }
    // A02 p.106 §8 counts four wing Amazons (two per side pavilion) and two
    // at the sides of the central pavilion. S05 locates the extra wing pair
    // on the side walls of the two niches. Reuse the same relief group rather
    // than inventing another figure type.
    const reliefEnd = amazonRelief.length;
    const pedestalEnd = amazonPedestal.length;
    for (let j = reliefStart; j < reliefEnd; j++) {
      const g = amazonRelief[j].clone().translate(-cx, 0, .33)
        .rotateY(-sign * Math.PI / 2).translate(sign * 5.86, 0, -1.9);
      amazonRelief.push(g);
      tholosSideAmazons.push(amazonRelief[j].clone().translate(sign * 1.5 - cx, 0, .43));
    }
    for (let j = pedestalStart; j < pedestalEnd; j++) {
      const g = amazonPedestal[j].clone().translate(-cx, 0, .33)
        .rotateY(-sign * Math.PI / 2).translate(sign * 5.86, 0, -1.9);
      amazonPedestal.push(g);
      tholosSidePedestals.push(amazonPedestal[j].clone().translate(sign * 1.5 - cx, 0, .38));
    }
  }
  for (const sign of [-1, 1]) {
    const nx = sign * 5.05;
    const base = 22.3;
    nikePedestal.push(
      box(1.5, .62, .46, nx, 21.5, -3.93),
      box(1.72, .24, .54, nx, 21.93, -3.89),
      box(1.28, .3, .4, nx, 22.19, -3.97),
    );
    carvedFigure(nikeRelief, nx, base, -4.17, sign,
      [[-.3, 0], [.3, 0], [.44, 1.55], [.34, 2.55], [-.34, 2.55], [-.44, 1.55]]);
    carvedFigure(nikeRelief, nx, base, -4.17, sign,
      [[-.25, 2.5], [.25, 2.5], [.34, 3.3], [.12, 3.56], [-.12, 3.56], [-.34, 3.3]]);
    carvedFigure(nikeRelief, nx, base, -4.18, sign, circlePlan(0, 3.82, .19), .18);
    carvedFigure(nikeRelief, nx, base, -4.17, sign,
      [[-.24, 3.22], [-.95, 3.55], [-1.18, 4.48], [-.78, 4.05], [-.42, 3.82], [-.2, 3.6]]);
    carvedFigure(nikeRelief, nx, base, -4.17, sign,
      [[.24, 3.22], [.95, 3.55], [1.18, 4.48], [.78, 4.05], [.42, 3.82], [.2, 3.6]]);
    nikeRelief.push(
      bar([nx + sign * .42, base + 3.74, -4.04], [nx + sign * 1.02, base + 4.08, -4.04], .07, .14),
      bar([nx + sign * .42, base + 3.44, -4.04], [nx + sign * .96, base + 3.74, -4.04], .07, .14),
    );
  }
  isisNiche.push(box(1.3, 4.75, .08, 0, 24.75, 1.33));
  isisPedestal.push(
    box(1.44, .62, .5, 0, 21.7, 1.14),
    box(1.62, .24, .58, 0, 22.12, 1.16),
    box(1.14, .3, .42, 0, 22.4, 1.2),
  );
  const isisBase = 22.55;
  carvedFigure(isisRelief, 0, isisBase, 1.34, 1,
    [[-.34, 0], [.34, 0], [.38, 1.45], [.42, 2.7], [.34, 3.15], [-.34, 3.15], [-.42, 2.7], [-.38, 1.45]], .2);
  carvedFigure(isisRelief, 0, isisBase, 1.34, 1,
    [[-.3, 3.1], [.3, 3.1], [.42, 4.05], [.22, 4.36], [-.22, 4.36], [-.42, 4.05]], .2);
  carvedFigure(isisRelief, 0, isisBase, 1.35, 1, circlePlan(0, 4.62, .2), .19);
  isisRelief.push(
    box(.3, .32, .22, 0, isisBase + 4.98, 1.45), // kalathos basket
    bar([-.34, isisBase + 4.0, 1.45], [-.78, isisBase + 4.72, 1.45], .15, .18),
    bar([-.78, isisBase + 4.72, 1.45], [-.92, isisBase + 4.55, 1.45], .2, .18),
    bar([.34, isisBase + 4.0, 1.45], [.48, isisBase + 3.0, 1.45], .13, .16),
    box(.26, .36, .2, .5, isisBase + 2.84, 1.43), // situla
  );
  // The smaller r=2.35 drum puts its front face at z=0.31 (was 1.30); pull
  // the Isis niche/pedestal/relief back with it so the group stays on the
  // tholos instead of floating in front.
  for (const g of [...isisNiche, ...isisPedestal, ...isisRelief]) g.translate(0, 0, -1.0);
  add('c07-upper-amazon-reliefs', accent, amazonRelief, 'facade', upperLift);
  add('c07-upper-amazon-pedestals', cut, amazonPedestal, 'facade', upperLift);
  add('c07-upper-amazon-shield-right', accent, amazonShield, 'facade', upperLift);
  add('c07-upper-nike-reliefs', accent, nikeRelief, 'facade', upperLift);
  add('c07-upper-nike-pedestals', cut, nikePedestal, 'facade', upperLift);
  add('c08-tholos-side-amazons', accent, tholosSideAmazons, 'facade', upperLift);
  add('c08-tholos-side-amazon-pedestals', cut, tholosSidePedestals, 'facade', upperLift);
  add('c08-tholos-isis-relief', accent, isisRelief, 'facade', upperLift);
  add('c08-tholos-isis-pedestal', cut, isisPedestal, 'facade', upperLift);
  add('c08-tholos-isis-niche', shadow, isisNiche, 'facade', upperLift, 'recess');

  // A crown of small pointed leaves runs around the top rim of the tholos
  // cornice, just below the conical roof (Haupt & Binder photo, upper order).
  const crest: Geometry[] = [];
  for (let i = 0; i < 30; i++) {
    const a = i * TURN / 30;
    crest.push(box(.3, .34, .36, 0, 31.48, 4.24 * ROOF_SCALE).rotateY(a).translate(0, 0, tholosZ));
  }
  add('c08-tholos-cornice-cresting', accent, crest, 'crown', upperLift);

  // Frieze of the two upper wings: laurel swags hanging between three masks.
  const garlands: Geometry[] = [];
  // Front face of the wing frieze box built above: centre z -1.23, depth 2.27.
  // The masks and swags used to sit at -0.03 / -0.02, i.e. 6.5 cm in front of
  // this face, so the whole band read as a floating applique. Set their backs
  // 1 mm into the stone instead.
  const wingFriezeFaceZ = -1.23 + 2.27 / 2;
  for (const sign of [-1, 1]) {
    const cx = sign * 8.88;
    for (const dx of [-2.34, 0, 2.34]) {
      garlands.push(cylinder(.19, .19, .1, 0, 0, 0, 12).rotateX(Math.PI / 2)
        .translate(cx + dx, 30.47, wingFriezeFaceZ - .001));
    }
    for (const dx of [-1.17, 1.17]) {
      garlands.push(gridSurface(12, 1, (u, v) => [
        cx + dx + (u - .5) * 2,
        30.5 - .25 * Math.sin(Math.PI * u) - .09 + v * .18,
        // Zero-thickness cloth: keep it 1 mm proud of the stone so it stays
        // visible while still counting as seated on the frieze face.
        wingFriezeFaceZ + .001,
      ]));
    }
  }
  add('c08-upper-frieze-garlands-and-masks', accent, garlands, 'crown', upperLift);

  // Pine-cone bosses in serrated leaves on the long side of every upper
  // abacus (six on the tholos, four on the wings).
  const pinecones: Geometry[] = [];
  const pinecone = (x: number, y: number, z: number) => {
    pinecones.push(lathe([[.001, 0], [.13, .05], [.17, .18], [.13, .33],
      [.07, .44], [.001, .52]], x, y, z, 9));
  };
  for (const [x, z, r] of [[-11.54, -.36, .55], [11.54, -.36, .55],
    [6.7, -.34, .55], [-6.7, -.34, .55]] as const) {
    pinecone(x, 30.03, z + r * 1.36 + .01);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * .65;
    pinecone(THOLOS_RING * Math.sin(a), 30.35, tholosZ + THOLOS_RING * Math.cos(a) + .55 * 1.36 + .01);
  }
  add('c08-upper-pinecone-abacus-bosses', accent, pinecones, 'facade', upperLift);

  // A01 (2007): 59 slots on the left wall and 30 on the right, one vertical
  // column per side. They start 12 m above the floor, are spaced 15-40 cm
  // apart, alternate laterally by 20-35 cm, and are wedge-shaped (deeper at
  // the bottom, zero depth at the top). Positions come from a deterministic
  // pseudo-random walk inside the measured ranges.
  const socketGrid: Geometry[] = [];
  for (const [sign, count] of [[-1, 59], [1, 30]] as const) {
    const wMin = sign < 0 ? .20 : .15;
    const dMin = sign < 0 ? .08 : .09;
    const dSpan = sign < 0 ? .12 : .05;
    const stepSpan = sign < 0 ? .10 : .15;
    const pitchMin = sign < 0 ? .30 : .22;
    const pitchSpan = sign < 0 ? .05 : .18;
    let cy = 0;
    let ax = 13.78;
    let direction = 1;
    for (let i = 0; i < count; i++) {
      const s = (k: number) => hash(i * 17.17 + k * 43.7 + sign * 101.3 + 7.1);
      const h = .15 + .25 * s(1);
      if (i === 0) cy = 12 + h / 2;
      else cy += pitchMin + pitchSpan * s(5);
      const w = wMin + .20 * s(2);
      const depth = dMin + dSpan * s(3);
      const dx = .20 + stepSpan * s(4);
      if (ax + direction * dx > 14.55 || ax + direction * dx < 13.25) direction = -direction;
      ax += direction * dx;
      const x = sign * ax;
      const z0 = frontZ(x, cy) + .015;
      socketGrid.push(gridSurface(1, 1, (u, v) => [
        x + (v - .5) * w,
        cy - h / 2 + u * h,
        z0 - depth * (1 - u),
      ]));
    }
  }
  add('c01-scaffold-socket-grids-both-sides', sootRock, socketGrid, 'foundation', rockLift);

  add('c01-upper-mass-cut-from-the-cliff', cut, upper, 'structure', rockLift);
  add('c07-broken-pediment-wings', accent, wings, 'crown', upperLift);
  add('c08-engaged-tholos-and-wing-columns', cut, upperShafts, 'facade', upperLift);
  add('c08-tholos-roof-and-eroded-urn', accent, roof, 'crown', upperLift);
  add('c08-upper-bases-capitals-and-abaci', accent, orderTrim, 'facade', upperLift);
  add('c08-upper-worn-acanthus', cut, leafwork, 'facade', upperLift);
}
