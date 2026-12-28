import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import { bar, box, bunch, cylinder, gridSurface, lathe, pbrMat, relief, semicircularArch,
  shape, stone, type Plan, type Point } from './architecturalGeometry';

const UNIT = 20;
const TURN = Math.PI * 2;
type Geometry = THREE.BufferGeometry;
type Opening = [axis: number, width: number, stem: number, sill: number];

function rectangularProfile(width: number, bottom: number, top: number): Plan[] {
  return [[-width / 2, bottom], [width / 2, bottom], [width / 2, top], [-width / 2, top]];
}

function coveredDome(x: number, z: number, rx: number, rz: number, sill: number, rise: number,
  start: number, sweep: number, panels: number) {
  const surface = (a: number, h: number, extra = 0): Point => {
    const r = Math.max(.0001, Math.cos(h));
    return [x + (rx + extra) * r * Math.sin(a), sill + (rise + extra) * Math.sin(h),
      z + (rz + extra) * r * Math.cos(a)];
  };
  const roof = gridSurface(panels * 3, 18, (u, v) => surface(start + sweep * (1 - u), v * Math.PI / 2));
  const seams = Array.from({ length: panels }, (_, i) => gridSurface(2, 16, (u, v) =>
    surface(start + (i + (1 - u) * .10) * sweep / panels, v * Math.PI / 2, .07)));
  // Hagia Sophia's lead shell is divided by forty pronounced radial ribs.
  // Thin surface seams disappear at architectural viewing distance, so each
  // division is also built as a shallow raised lead batten.
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < panels; i++) {
    const a = start + (.5 + i) * sweep / panels;
    let previous = surface(a, 0, .105);
    for (let step = 1; step <= 16; step++) {
      const current = surface(a, (step / 16) * Math.PI / 2, .105);
      ribs.push(bar(previous, current, Math.max(.10, (rx + rz) * .0042), .075));
      previous = current;
    }
  }
  return { roof, seams, ribs };
}

export function buildHagiaSophia(ctx: ArchitectureBuilderContext) {
  const plaster = stone(ctx, 0xbfa18f, .88, 0, 'plaster');
  const brick = stone(ctx, 0x965341, .90, 0, 'masonry');
  const ashlar = stone(ctx, 0xb9ad99, .86, 0, 'sandstone');
  const pale = stone(ctx, 0xc3b19e, .83, 0, 'masonry');
  const bronze = stone(ctx, 0x574737, .63, .43, 'bronze');
  const gold = stone(ctx, 0xbc9c51, .32, .8, 'gildedMetal');
  // S08 (2026-04-28): the northeast minaret's külah is timber and its alem is copper;
  // the other three towers keep lead caps and gilded-metal finials.
  const neKulahTimber = stone(ctx, 0x6b4a2f, .80, 0, 'timber');
  const neCopperAlem = stone(ctx, 0x9a6a45, .45, .70, 'bronze');
  const lead = pbrMat(ctx, { color: 0x5d6465, roughness: .78, metalness: .2, surface: 'wroughtIron',
    side: THREE.DoubleSide });
  const lap = pbrMat(ctx, { color: 0x474f51, roughness: .8, metalness: .18, side: THREE.DoubleSide });
  const vault = pbrMat(ctx, { color: 0xa68966, roughness: .9, metalness: 0, side: THREE.DoubleSide });
  const glass = ctx.registerNightGlow(stone(ctx, 0x4a4b44, .38, .08, 'architecturalGlass'), 0xffcb80, .54, 0);
  const add = (id: string, mat: THREE.Material, pieces: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, pieces.map(g => g.scale(1 / UNIT, 1 / UNIT, 1 / UNIT)), layer, lift, role);
    if (mesh) mesh.name = 'hagia-sophia:' + id;
  };

  const walls: Geometry[] = [];
  const trim: Geometry[] = [];
  const glazing: Geometry[] = [];
  const doors: Geometry[] = [];
  const sideLattice: Geometry[] = [];
  const wallPanel = (wall: Geometry[], frames: Geometry[], panes: Geometry[], outer: Plan[],
    openings: Opening[], depth: number, angle: number, x: number, z: number) => {
    const place = (g: Geometry) => g.rotateY(angle).translate(x, 0, z);
    const face = shape(outer);
    for (const [u, w, stem, sill] of openings) {
      const aperture = semicircularArch(w, stem, sill, u, 10);
      face.holes.push(shape(aperture));
      const surround = semicircularArch(w + .46, stem + .12, sill - .13, u, 10);
      const arch = shape(surround);
      arch.holes.push(shape(aperture));
      frames.push(place(new THREE.ExtrudeGeometry(arch, { depth: .23, bevelEnabled: false })
        .translate(0, 0, depth - .05)));
      frames.push(place(box(w + .48, .20, .72, u, sill - .11, depth + .08)));
      panes.push(place(relief(aperture, .13).translate(0, 0, depth * .19)));
      if (sill > 3 && w >= 1.25) {
        frames.push(place(box(.11, stem + w * .43, .19, u, sill + (stem + w * .43) / 2, depth * .19)));
      }
    }
    wall.push(place(new THREE.ExtrudeGeometry(face, { depth, bevelEnabled: false })));
  };

  const roofs: Geometry[] = [];
  const seams: Geometry[] = [];
  // In plan, the 69.5 m basilica includes its two lateral galleries. The 100 m
  // east-west datum runs from the outer narthex to the tip of the apse.
  add('c01-footings', ashlar, [box(101, .75, 70.1, -5, -.27, 0),
    box(103, .35, 72, -4.8, -.62, 0)], 'foundation', [0, -.22, 0]);
  for (const sign of [-1, 1]) {
    const angle = sign > 0 ? 0 : Math.PI;
    const runs = [[-35.7, -23.7, 15.5], [-12.9, 12.5, 15.9], [24.2, 36.6, 14.7]];
    for (const [a, b, top] of runs) {
      const middle = (a + b) / 2;
      const count = b - a > 20 ? 6 : 3;
      const holes: Opening[] = [];
      for (let i = 0; i < count; i++) {
        const axis = ((i + .5) / count - .5) * (b - a);
        holes.push([axis, 1.46, 2.2, 3.1], [axis, 1.78, 2.7, 9.35]);
      }
      wallPanel(walls, trim, glazing, rectangularProfile(b - a, .1, top), holes, 1.85, angle, middle, sign * 32.9);
      // The tall high-gallery windows carry pierced stone transennae. Exterior
      // photographs read as pale grids against the recessed glass; before this
      // only the tympanum windows above had a full tracery.
      const placeSide = (g: Geometry) => g.rotateY(angle).translate(middle, 0, sign * 32.9);
      for (let i = 0; i < count; i++) {
        const axis = ((i + .5) / count - .5) * (b - a);
        for (const offset of [-1.78 * .24, 1.78 * .24]) {
          const head = 9.35 + 2.7 + Math.sqrt(Math.max(0, .89 ** 2 - offset ** 2));
          sideLattice.push(placeSide(box(.075, head - 9.35, .13,
            axis + offset, (head + 9.35) / 2, 1.85 * .30)));
        }
        for (const fraction of [.32, .62, .88]) {
          sideLattice.push(placeSide(box(1.78 * .95, .07, .13,
            axis, 9.35 + 2.7 * fraction, 1.85 * .30)));
        }
      }
      trim.push(box(b - a + .2, .42, .5, middle, 8.47, sign * 34.8));
      roofs.push(box(b - a + .34, .52, 13.1, middle, top, sign * 28.26));
    }
    walls.push(box(73.5, 8.85, 1.64, .45, 4.58, sign * 20.99));
    walls.push(box(12.2, 19, 2, 18.5, 9.6, sign * 27.3), box(10.82, 19.3, 2, -18.3, 9.78, sign * 26.7));
  }
  for (const sign of [-1, 1]) {
    // The end bays are outside the projected semicircle of the apse.
    wallPanel(walls, trim, glazing, rectangularProfile(26.4, .1, 15.3),
      [[-7.1, 1.7, 1.7, 4.9], [0, 2.0, 2, 9.9], [4.2, 1.7, 1.9, 9.9]],
      1.84, Math.PI / 2, 34.7, sign * 21.42);
  }
  add('c01-side-gallery-walls', plaster, walls, 'structure', [0, .35, 0]);
  add('c01-reveals-and-sills', ashlar, trim, 'facade', [0, .35, 0]);
  add('c01-side-gallery-stone-transenna', pale, sideLattice, 'facade', [0, .35, 0]);
  add('c01-recessed-glazing', glass, glazing, 'facade', [0, .35, 0], 'glazing');

  const mainPiers: Geometry[] = [];
  const pendentives: Geometry[] = [];
  const transverseArches: Geometry[] = [];
  const buttresses: [Geometry[], Geometry[]] = [[], []];
  const copings: Geometry[] = [];
  const buttressRoundels: Record<string, Geometry[]> = {};
  const buttressSlits: Record<string, Geometry[]> = {};
  for (const sign of [-1, 1]) {
    // Use the portion above the opening as the masonry joining each half-dome
    // to the central pendentives. The arches bear directly on the four piers.
    const archCrown: Plan[] = [[-17.99, 25.66], [-17.99, 42.93], [17.99, 42.93], [17.99, 25.66],
      ...semicircularArch(30.6, 0, 25.66, 0, 40).slice(1, -1).reverse()];
    transverseArches.push(relief(archCrown, 3.1).rotateY(sign * Math.PI / 2).translate(sign * 13.65, 0, 0));
    for (const end of [-1, 1]) {
      const x = end * 18.6;
      mainPiers.push(box(7.5, 25.4, 6.8, x, 12.79, sign * 18.84),
        box(9.4, 1.0, 8.1, x, 25.45, sign * 18.84));
      const a0 = (sign > 0 ? (end > 0 ? 0 : 3) : (end > 0 ? 1 : 2)) * Math.PI / 2;
      pendentives.push(gridSurface(22, 14, (u, v) => {
        const a = a0 + u * Math.PI / 2;
        const outer = 15.60 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
        const r = 15.60 + (outer - 15.60) * v;
        return [Math.sin(a) * r, 26 + Math.sqrt(Math.max(0, 2 * 15.6 ** 2 - r * r)), Math.cos(a) * r];
      }));
      const steps: [number, number, number, number][] = sign < 0
        ? [[0, 12.6, 9.3, 23.2], [12.6, 22.1, 8.2, 20.3], [22.1, 34.2, 6.91, 13.2], [34.2, 41.2, 5.1, 7.9]]
        : [[0, 14.8, 11.6, 25.7], [14.8, 27.5, 9.8, 20.9], [27.5, 37.1, 8.1, 12.4], [37.1, 41.4, 6.4, 7.9]];
      for (const [stepIndex, [lower, upper, width, depth]] of steps.entries()) {
        const centerZ = sign * (14.5 + depth / 2);
        if (stepIndex === steps.length - 1) {
          // The great north and south buttresses end in a shallow arched gable
          // with a carved roundel, not a flat-topped ziggurat step. The
          // roundel sits inside the crown, and two narrow slots puncture the
          // face below it (Hagia Sophia northwest / south exterior photos).
          const rise = width * .30;
          const shoulder = upper - rise;
          buttresses[sign > 0 ? 1 : 0].push(
            box(width, shoulder - lower, depth, x, (lower + shoulder) / 2, centerZ),
            relief(semicircularArch(width, 0, shoulder, 0, 24)
              .map(([px, py]) => [px, shoulder + (py - shoulder) * (rise / (width / 2))] as Plan),
            depth).translate(x, 0, centerZ - depth / 2),
          );
          const faceZ = centerZ + sign * depth / 2;
          const key = (sign < 0 ? 'n' : 's') + (end < 0 ? 'w' : 'e');
          const roundel: Geometry[] = [];
          const radius = width * .20;
          const roundelY = upper - radius - .28;
          roundel.push(new THREE.CylinderGeometry(radius, radius, .18, 20)
            .rotateX(Math.PI / 2).translate(x, roundelY, faceZ + sign * .10));
          roundel.push(new THREE.TorusGeometry(radius, .10, 5, 20)
            .translate(x, roundelY, faceZ + sign * .22));
          roundel.push(new THREE.TorusGeometry(radius * .55, .07, 5, 16)
            .translate(x, roundelY, faceZ + sign * .24));
          roundel.push(box(radius * 1.35, .10, .14, x, roundelY, faceZ + sign * .25));
          roundel.push(box(.10, radius * 1.35, .14, x, roundelY, faceZ + sign * .25));
          buttressRoundels[key] = roundel;
          const slits: Geometry[] = [];
          const slotHeight = Math.min(1.15, (shoulder - lower) * .36);
          if (slotHeight > .5) {
            for (const fraction of [.35, .68]) {
              slits.push(box(.34, slotHeight, .18, x,
                lower + (shoulder - lower) * fraction, faceZ + sign * .10));
            }
          }
          buttressSlits[key] = slits;
        } else {
          buttresses[sign > 0 ? 1 : 0].push(box(width, upper - lower, depth, x, (lower + upper) / 2, centerZ));
          copings.push(box(width + .30, .34, depth + .29, x, upper, centerZ));
        }
      }
    }
  }
  add('c02-primary-four-piers', ashlar, mainPiers, 'structure', [0, .72, 0]);
  add('c02-four-pendentives', vault, pendentives, 'structure', [0, .72, 0]);
  add('c02-transverse-arches', plaster, transverseArches, 'structure', [0, .72, 0]);
  buttresses.forEach((pieces, i) => add('c06-stepped-buttress-' + i, i ? plaster : pale, pieces, 'structure',
    [0, .55, i ? .34 : -.34]));
  add('c06-buttress-cap-courses', ashlar, copings, 'facade', [0, .58, 0]);
  for (const [key, pieces] of Object.entries(buttressRoundels)) {
    const south = key[0] === 's';
    const explode: Point = [0, .66, south ? .30 : -.30];
    add('c06-buttress-roundel-' + key, pale, pieces, 'facade', explode);
    if (buttressSlits[key].length) {
      add('c06-buttress-slit-' + key, bronze, buttressSlits[key], 'facade', explode, 'dark');
    }
  }

  const tympana: Geometry[] = [];
  const tympanumTrim: Geometry[] = [];
  const tympanumGlass: Geometry[] = [];
  const tympanumLattice: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const windows: Opening[] = [];
    for (let i = -3; i <= 3; i++) windows.push([i * 3.55, 1.83, 2.95, 25.4]);
    for (let i = -2; i <= 2; i++) windows.push([i * 3.75, 1.88, 3.27, 34.0]);
    const angle = sign > 0 ? 0 : Math.PI;
    const z = sign * 16.75;
    wallPanel(tympana, tympanumTrim, tympanumGlass, semicircularArch(31.5, 4.0, 21.8, 0, 36),
      windows, 2.17, angle, 0, z);
    // The twelve large tympanum windows are fitted with stone transennae,
    // seen in exterior photographs as a fine white grid against the glass.
    for (const [u, w, stem, sill] of windows) {
      for (const offset of [-w * .24, w * .24]) {
        const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
        tympanumLattice.push(box(.07, top - sill, .12, u + offset, (top + sill) / 2, sign * 17.32));
      }
      for (const fraction of [.32, .62, .88]) {
        tympanumLattice.push(box(w * .94, .07, .12, u, sill + stem * fraction, sign * 17.32));
      }
    }
    const outerArc = semicircularArch(34, 0, 25.8, 0, 36).slice(1, -1);
    const innerArc = semicircularArch(31.38, 0, 25.8, 0, 36).slice(1, -1);
    tympanumTrim.push(relief([...outerArc, ...innerArc.reverse()], 1.15)
      .translate(0, 0, 1.75).rotateY(angle).translate(0, 0, z));
  }
  add('c06-tympana-with-arched-openings', brick, tympana, 'structure', [0, .74, 0]);
  add('c06-tympana-arch-rings', pale, tympanumTrim, 'facade', [0, .74, 0]);
  add('c06-tympana-deep-glass', glass, tympanumGlass, 'facade', [0, .74, 0], 'glazing');
  add('c06-tympanum-stone-lattice', pale, tympanumLattice, 'facade', [0, .74, 0]);

  const drum: Geometry[] = [];
  const drumTrim: Geometry[] = [];
  const drumGlass: Geometry[] = [];
  const drumRibs: Geometry[] = [];
  const drumX = 16;
  const drumZ = 16.52;
  for (let i = 0; i < 40; i++) {
    const angle = (i + .5) * TURN / 40;
    const ribAngle = i * TURN / 40;
    const center: Plan = [Math.sin(angle) * drumX, Math.cos(angle) * drumZ];
    const pitch = 2 * Math.tan(Math.PI / 40) * Math.hypot(drumX * Math.sin(angle), drumZ * Math.cos(angle));
    wallPanel(drum, drumTrim, drumGlass, rectangularProfile(pitch + .16, 41.15, 45.02),
      [[0, 1.10, 1.68, 41.74]], .77, angle, ...center);
    const rib: Plan[] = [[0, 41.05], [2.35, 41.05], [1.54, 44.07], [.74, 44.45], [0, 44.45]];
    drumRibs.push(relief(rib, .70).rotateY(-Math.PI / 2).translate(.35, 0, .16)
      .rotateY(ribAngle).translate(Math.sin(ribAngle) * drumX, 0, Math.cos(ribAngle) * drumZ));
  }
  const mainRoof = coveredDome(0, 0, 16.84, 17.36, 44.46, 11.79, 0, TURN, 40);
  // Exterior photographs show the drum as a lead-clad band, not the pinkish
  // rendering of the building walls. The continuous moulded lead corona
  // below is the shoulder that ties the forty-window drum to the dome foot;
  // the model previously jumped from the pale wall straight to 40 loose fins.
  const shoulderProfile: Plan[] = [[16.05, 44.14], [16.78, 44.38], [17.20, 44.62],
    [17.20, 44.82], [16.86, 44.98]];
  const drumShoulder = gridSurface(40, 4, (u, v) => {
    const a = u * TURN;
    const f = v * (shoulderProfile.length - 1);
    const k = Math.min(shoulderProfile.length - 2, Math.floor(f));
    const t = f - k;
    const radius = shoulderProfile[k][0] + (shoulderProfile[k + 1][0] - shoulderProfile[k][0]) * t;
    const y = shoulderProfile[k][1] + (shoulderProfile[k + 1][1] - shoulderProfile[k][1]) * t;
    return [Math.sin(a) * radius, y, Math.cos(a) * radius * (drumZ / drumX)];
  });
  add('c03-forty-window-drum', lead, drum, 'structure', [0, 1.12, 0]);
  add('c03-drum-shoulder-cornice', lead, [drumShoulder], 'crown', [0, 1.12, 0], 'dark');
  // The ring of teeth above the forty windows is dark lead, continuous with
  // the lead corona at the foot of the dome (seen in all exterior photos).
  add('c03-drum-radial-spurs', lead, drumRibs, 'facade', [0, 1.12, 0]);
  add('c03-drum-reveals', ashlar, drumTrim, 'facade', [0, 1.12, 0]);
  add('c03-drum-recessed-glass', glass, drumGlass, 'facade', [0, 1.12, 0], 'glazing');
  add('c03-main-lead-shell', lead, [mainRoof.roof], 'crown', [0, 1.54, 0], 'dark');
  add('c03-forty-lead-seams', lap, mainRoof.seams, 'crown', [0, 1.54, 0], 'dark');
  add('c03-forty-lead-ribs', lap, mainRoof.ribs, 'crown', [0, 1.54, 0], 'dark');
  add('c03-interior-dome-shell', vault, [gridSurface(96, 22, (u, v) => {
    const a = TURN * u;
    const h = v * Math.PI / 2;
    const r = Math.max(.0001, Math.cos(h));
    return [15.43 * r * Math.sin(a), 44.12 + 11.48 * Math.sin(h), 15.935 * r * Math.cos(a)];
  })], 'crown', [0, 1.54, 0]);

  const hemicycle = (id: string, x: number, z: number, r: number, a: number, spring: number, rise: number,
    lower: number, count: number, windows: number, lift: Point, lowerSill?: number) => {
    const sides: Geometry[] = [];
    const rings: Geometry[] = [];
    const panes: Geometry[] = [];
    const pitch = Math.PI / count;
    for (let i = 0; i < count; i++) {
      const rot = a + (i + .5) * pitch;
      const radius = r * Math.cos(pitch / 2) - 1.02;
      const width = 2 * r * Math.sin(pitch / 2);
      const holes: Opening[] = i % Math.round(count / windows) === Math.floor((count / windows) / 2)
        ? [[0, Math.min(width - .5, 1.95), 1.85, spring - 3.34]] : [];
      if (lowerSill !== undefined && holes.length) holes.push([0, 1.87, 2.18, lowerSill]);
      wallPanel(sides, rings, panes, rectangularProfile(width + .11, lower, spring), holes, 1.12, rot,
        x + Math.sin(rot) * radius, z + Math.cos(rot) * radius);
      rings.push(box(width + .17, .37, .62, 0, spring - .14, .97)
        .rotateY(rot).translate(x + Math.sin(rot) * radius, 0, z + Math.cos(rot) * radius));
    }
    const top = coveredDome(x, z, r + .30, r + .30, spring - .11, rise, a, Math.PI, count * 2);
    add(id + '-wall', brick, sides, 'structure', lift);
    add(id + '-cornice', ashlar, rings, 'facade', lift);
    add(id + '-glazing', glass, panes, 'facade', lift, 'glazing');
    add(id + '-lead', lead, [top.roof], 'crown', lift, 'dark');
    add(id + '-seams', lap, top.seams, 'crown', lift, 'dark');
    add(id + '-ribs', lap, top.ribs, 'crown', lift, 'dark');
  };
  for (const end of [-1, 1]) {
    const east = end > 0;
    const a = east ? 0 : Math.PI;
    const suffix = east ? 'east' : 'west';
    hemicycle('c04-' + suffix, end * 15.58, 0, east ? 16.05 : 15.84, a, east ? 27.74 : 27.52,
      east ? 12.89 : 12.56, 18.15, 15, 5, [end * .42, .80, 0]);
    for (const side of [-1, 1]) {
      const dir = a - end * side * .24;
      hemicycle('c05-' + suffix + '-' + side, end * (east ? 25.8 : 24.5), side * 12.6, east ? 7.5 : 7.15,
        dir, east ? 22.9 : 22.4, 6.2, 13.5, 9, 3, [end * .51, .65, side * .22]);
    }
  }
  hemicycle('c08-eastern-apse', 36.6, -.24, 8.4, 0, 19.4, 6.7, .12, 9, 3, [.69, .33, 0], 6.85);
  const westScreen: Geometry[] = [];
  const westScreenTrim: Geometry[] = [];
  const westScreenGlass: Geometry[] = [];
  const turretDomes: Geometry[] = [];
  wallPanel(westScreen, westScreenTrim, westScreenGlass, rectangularProfile(23.8, 13.7, 27.1),
    [[-.13, 14.35, 1.10, 15.2]], 1.44, -Math.PI / 2, -33.4, 0);
  // A dense transenna fills the great west lunette: photographs read about
  // two dozen fine vertical bars crossed by a dozen rails, not the old 7x6
  // coarse grid. Keep the 7.16 m radius and 16.3 m springing unchanged.
  for (let i = -12; i <= 12; i++) {
    const z = i * .56;
    const h = Math.sqrt(7.16 ** 2 - z ** 2) + 1.10;
    westScreenTrim.push(box(.15, h, .075, -34.49, 15.2 + h / 2, z - .13));
  }
  for (let i = 1; i <= 12; i++) {
    const y = i * .56;
    const span = 2 * Math.sqrt(7.16 ** 2 - Math.max(0, y - 1.10) ** 2);
    westScreenTrim.push(box(.15, .066, span, -34.49, 15.2 + y, -.13));
  }
  for (const side of [-1, 1]) {
    const z = side * 10.85;
    // Flare the stair turret to 2.44 m at the top so the lead dome bears on
    // it; stop 1 mm inside the 27.64 m dome eave so the brick cap cannot
    // poke through the lead roof.
    westScreen.push(cylinder(2.31, 2.44, 8.239, -33.2, 19.4, z, 18));
    const stairRoof = coveredDome(-33.2, z, 2.44, 2.44, 27.64, 1.50, 0, TURN, 16);
    turretDomes.push(stairRoof.roof);
  }
  add('c07-west-lunette-wall-and-turrets', brick, westScreen, 'structure', [-.51, .64, 0]);
  add('c07-west-lunette-stone-grille', pale, westScreenTrim, 'facade', [-.51, .64, 0]);
  add('c07-west-lunette-inner-glazing', glass, westScreenGlass, 'facade', [-.51, .64, 0], 'glazing');
  add('c07-west-lunette-turret-domes', lead, turretDomes, 'crown', [-.51, .64, 0], 'dark');

  const narthex: Geometry[] = [];
  const narthexTrim: Geometry[] = [];
  const narthexGlass: Geometry[] = [];
  const narthexDims: [number, number, number][] = [[-53.3, 9.8, 66.6], [-46.6, 16.8, 66.1], [-36.3, 16.8, 66.1]];
  const narthexBay = 6.53;
  for (const [i, [x, top, width]] of narthexDims.entries()) {
    const holes: Opening[] = [];
    const door = (j: number, wide = false) => {
      const w = wide ? 3.70 : 2.60;
      const stem = wide ? 4.35 : 3.05;
      holes.push([j * narthexBay, w, stem, .19]);
      doors.push(relief(semicircularArch(w - .12, stem - .06, .19, j * narthexBay), .16)
        .rotateY(-Math.PI / 2).translate(x - .18, 0, 0));
    };
    if (i === 0) {
      // The exterior west wall has five doors (three in the centre and one at
      // either end) and two pairs of windows between them: five doors plus
      // four windows, not nine identical bays.
      for (const j of [-4, -1, 0, 1, 4]) door(j, j === 0);
      for (const j of [-3, -2, 2, 3]) holes.push([j * narthexBay, 2.16, 2.30, 2.05]);
    } else if (i === 1) {
      // Five equally spaced doors lead into the inner narthex; the tall row
      // of nine windows lights that hall above the outer narthex roof.
      for (const j of [-4, -2, 0, 2, 4]) door(j, j === 0);
      for (let j = -4; j <= 4; j++) holes.push([j * narthexBay, 2.53, 2.72, 11.13]);
    } else {
      // Nine doors open from the inner narthex into the nave; the central
      // Imperial Door is wider than the four paired side doors.
      for (let j = -4; j <= 4; j++) {
        holes.push([j * narthexBay, j === 0 ? 5.20 : 2.60, j === 0 ? 4.21 : 3.76, .19]);
      }
    }
    wallPanel(narthex, narthexTrim, narthexGlass, rectangularProfile(width, .01, top), holes,
      1.7, -Math.PI / 2, x, 0);
    if (i === 1) narthexTrim.push(box(.38, .46, width + .22, x - 1.7, 9.97, 0));
  }
  for (const sign of [-1, 1]) {
    narthex.push(box(18.9, 12.8, 2.02, -45.5, 6.5, sign * 32.1));
    narthex.push(box(8.2, 17.25, 11.5, -38.2, 8.70, sign * 31.5));
    roofs.push(box(8.8, .38, 12.02, -38.2, 17.33, sign * 31.50));
  }
  for (const [left, right, y] of [[-55.2, -48.35, 9.8], [-48.32, -36.17, 16.79]]) {
    roofs.push(gridSurface(2, 2, (u, v) => [left + u * (right - left), y + u * 1.13, -33.6 + v * 67.2]));
    for (let n = -32; n <= 32; n += 2) seams.push(bar([left, y + .05, n], [right, y + 1.18, n], .09));
  }
  add('c07-double-narthex-and-ramp-hulls', plaster, narthex, 'structure', [-.66, .30, 0]);
  add('c07-double-narthex-jambs', pale, narthexTrim, 'facade', [-.66, .30, 0]);
  add('c07-recessed-door-leaves', bronze, doors, 'facade', [-.66, .30, 0], 'dark');
  add('c07-recessed-windows', glass, narthexGlass, 'facade', [-.66, .30, 0], 'glazing');
  add('c11-gallery-and-porch-roofs', lead, roofs, 'crown', [0, .70, 0], 'dark');
  add('c11-lead-laps', lap, seams, 'crown', [0, .70, 0], 'dark');

  const finials = [lathe([[.70, 0], [.58, .45], [.23, .82], [.12, 2.46]], 0, 56.17, 0, 20),
    new THREE.TorusGeometry(.47, .065, 7, 24, Math.PI * 1.55).rotateZ(Math.PI * .65).translate(0, 58.67, 0)];
  add('c03-gilt-alem', gold, finials, 'crown', [0, 1.54, 0], 'accent');

  // The slender northeast masonry tower and the southeast brick tower differ
  // in section and plinth. The two stout west towers share the 60 m datum.
  const minarets = [
    { id: 'nw', x: -44.9, z: -37.3, base: 6.4, shaft: 1.84, curb: 40.5, h: 60, facets: 20, mat: ashlar },
    { id: 'sw', x: -43.8, z: 36.2, base: 6.4, shaft: 1.84, curb: 40.5, h: 60, facets: 20, mat: ashlar },
    { id: 'ne', x: 34.3, z: -37.7, base: 4.75, shaft: 1.30, curb: 43.0, h: 62.6, facets: 20, mat: pale },
    { id: 'se', x: 39.0, z: 31.9, base: 5.65, shaft: 1.69, curb: 39.0, h: 57.9, facets: 16, mat: brick },
  ];
  for (const { id, x, z, base, shaft, curb, h, facets, mat } of minarets) {
    const lift: Point = [x * .014, .50, z * .014];
    const cone = h - 11.3;
    const shape = [box(base, 8.8, base, x, 4.48, z),
      cylinder(base * .54, shaft * 1.13, 4.3, x, 8.79, z, 8),
      cylinder(shaft, shaft * .89, curb - 13.0, x, 13.0, z, facets),
      // The balcony shaft ends at `curb` (its railing reaches curb + .95);
      // the upper cone used to start at curb + 1.2, leaving the upper shaft and
      // its lead cap hanging about a metre above the balcony. Start it just
      // inside the lower shaft instead and keep the same top datum (cone).
      cylinder(shaft * .74, shaft * .67, cone - curb + .05, x, curb - .05, z, facets)];
    const railing = lathe([[shaft * .85, 0], [shaft * 1.31, 1.2], [shaft * 1.37, 1.41],
      [shaft * 1.37, 2.35], [shaft * 1.18, 2.35], [shaft * 1.18, 1.58], [shaft * .74, 1.58]],
    x, curb - 1.4, z, facets);
    const corbels = Array.from({ length: facets }, (_, i) => {
      const a = TURN * i / facets;
      return bar([0, curb - 1.32, shaft * .88], [0, curb - .03, shaft * 1.33], .23)
        .rotateY(a).translate(x, 0, z);
    });
    const vertical: Geometry[] = [];
    if (id !== 'se') for (let i = 0; i < facets; i++) {
      const a = TURN * i / facets;
      vertical.push(bar([0, 13.5, shaft], [0, curb - 1.55, shaft * .89], .094).rotateY(a).translate(x, 0, z));
    }
    add('c10-' + id + '-shaft', mat, [...shape, ...vertical], 'structure', lift);
    add('c10-' + id + '-single-balcony', ashlar, [railing, ...corbels], 'facade', lift);
    add('c10-' + id + '-lead-cap', id === 'ne' ? neKulahTimber : lead,
      [cylinder(shaft * .71, .12, h - cone - 1.03, x, cone, z, facets)], 'crown', lift, 'dark');
    add('c10-' + id + '-gilt-finial', id === 'ne' ? neCopperAlem : gold,
      // LatheGeometry is an open surface: a 0.26 m first station was an empty
      // ring around the 0.12 m lead-cap tip. Start at 0.10 m so the finial
      // sleeve actually seats on the cap.
      [lathe([[.10, 0], [.11, .36], [.20, .56], [.06, 1.03]], x, h - 1.03, z, 12)], 'crown', lift, 'accent');
  }
}
