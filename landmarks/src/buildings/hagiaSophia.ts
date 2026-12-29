import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { bar, box, bunch, cylinder, gridSurface, lathe, loftPlans, pbrMat, relief, semicircularArch,
  shape, stone, type Plan, type Point } from '../engine/architecturalGeometry';

const UNIT = 20;
const TURN = Math.PI * 2;
type Geometry = THREE.BufferGeometry;
type Opening = [axis: number, width: number, stem: number, sill: number];

function rectangularProfile(width: number, bottom: number, top: number): Plan[] {
  return [[-width / 2, bottom], [width / 2, bottom], [width / 2, top], [-width / 2, top]];
}

function coveredDome(x: number, z: number, rx: number, rz: number, sill: number, rise: number,
  start: number, sweep: number, panels: number, ribScale = 1) {
  const surface = (a: number, h: number, extra = 0): Point => {
    const r = Math.max(.0001, Math.cos(h));
    return [x + (rx + extra) * r * Math.sin(a), sill + (rise + extra) * Math.sin(h),
      z + (rz + extra) * r * Math.cos(a)];
  };
  const roof = gridSurface(panels * 3, 18, (u, v) => surface(start + sweep * (1 - u), v * Math.PI / 2));
  const seams = Array.from({ length: panels }, (_, i) => gridSurface(2, 16, (u, v) =>
    surface(start + (i + (1 - u) * .10) * sweep / panels, v * Math.PI / 2, .07)));
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < panels; i++) {
    const a = start + (.5 + i) * sweep / panels;
    let previous = surface(a, 0, .085 * ribScale);
    for (let step = 1; step <= 16; step++) {
      const current = surface(a, (step / 16) * Math.PI / 2, .085 * ribScale);
      ribs.push(bar(previous, current, Math.max(.045, (rx + rz) * .0027),
        Math.max(.032, .05 * ribScale)));
      previous = current;
    }
  }
  return { roof, seams, ribs };
}

export function buildHagiaSophia(ctx: ArchitectureBuilderContext) {
  const plaster = stone(ctx, 0xb9826f, .89, 0, 'plaster');
  const plasterLight = stone(ctx, 0xc28f7d, .87, 0, 'plaster');
  const plasterOchre = stone(ctx, 0xaa6c5b, .92, 0, 'plaster');
  const plasterDeep = stone(ctx, 0x925f53, .94, 0, 'plaster');
  const brick = stone(ctx, 0x955544, .92, 0, 'masonry');
  const exposedMasonry = stone(ctx, 0x876556, .94, 0, 'masonry');
  const ashlar = stone(ctx, 0xafa391, .89, 0, 'sandstone');
  const pale = stone(ctx, 0xbfb19f, .86, 0, 'sandstone');
  const weatheredStone = stone(ctx, 0x8f867c, .93, 0, 'sandstone');
  const bronze = stone(ctx, 0x574737, .63, .43, 'bronze');
  const doorBronze = stone(ctx, 0x766149, .55, .48, 'bronze');
  const gold = stone(ctx, 0xbc9c51, .32, .8, 'gildedMetal');
  // S08 (2026-04-28): the northeast minaret's külah is timber and its alem is copper;
  // the other three towers keep lead caps and gilded-metal finials.
  const neKulahTimber = stone(ctx, 0x6b4a2f, .80, 0, 'timber');
  const neCopperAlem = stone(ctx, 0x9a6a45, .45, .70, 'bronze');
  const lead = pbrMat(ctx, { color: 0x4d5456, roughness: .74, metalness: .24, surface: 'wroughtIron',
    side: THREE.DoubleSide });
  const lap = pbrMat(ctx, { color: 0x31393b, roughness: .82, metalness: .22, side: THREE.DoubleSide });
  const vault = pbrMat(ctx, { color: 0x92765d, roughness: .9, metalness: 0, side: THREE.DoubleSide });
  const glass = ctx.registerNightGlow(stone(ctx, 0x4a4b44, .38, .08, 'architecturalGlass'), 0xffcb80, .54, 0);
  const tile = stone(ctx, 0x2e6f7c, .34, .08, 'glazedCeramic');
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
    openings: Opening[], depth: number, angle: number, x: number, z: number,
    margin = .46, addSill = true, addMullion = true) => {
    const place = (g: Geometry) => g.rotateY(angle).translate(x, 0, z);
    const face = shape(outer);
    for (const [u, w, stem, sill] of openings) {
      const aperture = semicircularArch(w, stem, sill, u, 10);
      face.holes.push(shape(aperture));
      const surround = semicircularArch(w + margin, stem + .10, sill - .08, u, 10);
      const arch = shape(surround);
      arch.holes.push(shape(aperture));
      frames.push(place(new THREE.ExtrudeGeometry(arch, { depth: .23, bevelEnabled: false })
        .translate(0, 0, depth - .05)));
      if (addSill) {
        frames.push(place(box(w + margin + .02, .20, .72, u, sill - .11, depth + .08)));
      }
      panes.push(place(relief(aperture, .13).translate(0, 0, depth * .19)));
      if (addMullion && sill > 3 && w >= 1.25) {
        frames.push(place(box(.11, stem + w * .43, .19, u, sill + (stem + w * .43) / 2, depth * .19)));
      }
    }
    wall.push(place(new THREE.ExtrudeGeometry(face, { depth, bevelEnabled: false })));
  };

  const roofs: Geometry[] = [];
  const seams: Geometry[] = [];
  const baseBands: Geometry[] = [];
  const eaveWeathering: Geometry[] = [];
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
        for (const offset of [-1.46 * .24, 1.46 * .24]) {
          const head = 3.1 + 2.2 + Math.sqrt(Math.max(0, .73 ** 2 - offset ** 2));
          sideLattice.push(placeSide(box(.068, head - 3.1, .12,
            axis + offset, (head + 3.1) / 2, 1.85 * .30)));
        }
        for (const fraction of [.36, .72]) {
          sideLattice.push(placeSide(box(1.46 * .94, .066, .12,
            axis, 3.1 + 2.2 * fraction, 1.85 * .30)));
        }
      }
      trim.push(box(b - a + .2, .42, .5, middle, 8.47, sign * 34.8));
      trim.push(box(b - a + .16, .24, .38, middle, 2.92, sign * 34.82));
      trim.push(box(b - a + .16, .27, .36, middle, top - .44, sign * 34.82));
      eaveWeathering.push(box(b - a - .34, .58, .09, middle, top - 1.02, sign * 34.86));
      baseBands.push(box(b - a - .16, 2.25, .16, middle, 1.24, sign * 34.84));
      const innerY = top + 2.0;
      const outerY = top - .18;
      const roofY = (v: number) => innerY + (outerY - innerY) * v + .48 * Math.sin(Math.PI * v);
      roofs.push(gridSurface(12, 12, (u, v) => {
        const x = a + u * (b - a);
        return [x, roofY(v), sign * (20.7 + 13.9 * v)];
      }));
      for (let seamX = a + 1.25; seamX < b; seamX += 2.55) {
        seams.push(gridSurface(1, 12, (u, v) => [
          seamX + (u - .5) * .14,
          roofY(v) + .055,
          sign * (20.7 + 13.9 * v),
        ]));
      }
      for (const course of [.27, .54, .78]) {
        seams.push(gridSurface(10, 1, (u, v) => {
          const t = course + (v - .5) * .028;
          return [a + u * (b - a), roofY(t) + .055, sign * (20.7 + 13.9 * t)];
        }));
      }
    }
    walls.push(box(73.5, 17.4, 1.64, .45, 9.0, sign * 20.99));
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
  add('c11-exposed-masonry-bands', exposedMasonry, baseBands, 'facade', [0, .35, 0]);
  add('c11-eave-weathering', weatheredStone, eaveWeathering, 'facade', [0, .35, 0]);

  const mainPiers: Geometry[] = [];
  const pendentives: Geometry[] = [];
  const transverseArches: Geometry[] = [];
  const buttresses: [Geometry[], Geometry[]] = [[], []];
  const copings: Geometry[] = [];
  const buttressBases: Geometry[] = [];
  const buttressArcades: Geometry[] = [];
  const buttressArcadeRings: Geometry[] = [];
  const buttressArcadeLattice: Geometry[] = [];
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
        ? [[0, 12.6, 8.0, 23.2], [12.6, 22.1, 7.6, 20.3], [22.1, 34.2, 6.5, 13.2], [34.2, 41.2, 5.1, 7.9]]
        : [[0, 14.8, 9.4, 25.7], [14.8, 27.5, 8.6, 20.9], [27.5, 37.1, 7.5, 12.4], [37.1, 41.4, 6.4, 7.9]];
      for (const [stepIndex, [lower, upper, width, depth]] of steps.entries()) {
        const centerZ = sign * (14.5 + depth / 2);
        const outerFaceZ = centerZ + sign * depth / 2;
        if (stepIndex === 0) {
          buttressBases.push(box(width + .20, 2.25, depth + .16, x, 1.13, centerZ));
        }
        if (stepIndex < 2) {
          const arcWidth = width * .62;
          const arcStem = Math.max(2.3, Math.min(6.4, (upper - lower - arcWidth * .5 - 1.5) * .62));
          const arcSill = lower + 1.05;
          const aperture = semicircularArch(arcWidth, arcStem, arcSill, 0, 14);
          const angle = sign > 0 ? 0 : Math.PI;
          buttressArcades.push(relief(aperture, .22).rotateY(angle).translate(x, 0, outerFaceZ));
          const ring = shape(semicircularArch(arcWidth + .46, arcStem + .12, arcSill - .13, 0, 14));
          ring.holes.push(shape(aperture));
          buttressArcadeRings.push(new THREE.ExtrudeGeometry(ring, { depth: .34, bevelEnabled: false })
            .rotateY(angle).translate(x, 0, outerFaceZ));
          const barFaceZ = outerFaceZ + sign * .13;
          for (const offset of [-arcWidth * .22, arcWidth * .22]) {
            const top = arcSill + arcStem + Math.sqrt(Math.max(0, (arcWidth / 2) ** 2 - offset ** 2));
            buttressArcadeLattice.push(box(.08, top - arcSill, .12, offset, (top + arcSill) / 2, 0)
              .rotateY(angle).translate(x, 0, barFaceZ));
          }
          for (const fraction of [.38, .74]) {
            buttressArcadeLattice.push(box(arcWidth * .94, .08, .12, 0, arcSill + arcStem * fraction, 0)
              .rotateY(angle).translate(x, 0, barFaceZ));
          }
        }
        if (stepIndex === steps.length - 1) {
          const rise = width * .45;
          const shoulder = upper - rise;
          const capWidth = width;
          const capDepth = depth * .92;
          const outerZ = sign * (14.5 + depth);
          const topInnerZ = sign * (14.5 + depth - capDepth);
          const zMinTop = Math.min(topInnerZ, outerZ);
          const zMaxTop = Math.max(topInnerZ, outerZ);
          const bottomHalf = width * .56;
          const bottomPlan: Plan[] = [
            [x - bottomHalf, Math.min(sign * 14.5, outerZ)],
            [x + bottomHalf, Math.min(sign * 14.5, outerZ)],
            [x + bottomHalf, Math.max(sign * 14.5, outerZ)],
            [x - bottomHalf, Math.max(sign * 14.5, outerZ)],
          ];
          const topPlan: Plan[] = [
            [x - capWidth / 2, zMinTop], [x + capWidth / 2, zMinTop],
            [x + capWidth / 2, zMaxTop], [x - capWidth / 2, zMaxTop],
          ];
          buttresses[sign > 0 ? 1 : 0].push(
            loftPlans(bottomPlan, topPlan, lower, shoulder),
            relief(semicircularArch(capWidth, 0, shoulder, 0, 24)
              .map(([px, py]) => [px, shoulder + (py - shoulder) * (rise / (capWidth / 2))] as Plan),
            capDepth).translate(x, 0, zMinTop),
          );
          const faceZ = outerZ;
          const key = (sign < 0 ? 'n' : 's') + (end < 0 ? 'w' : 'e');
          const roundel: Geometry[] = [];
          const radius = width * .20;
          const roundelY = upper - radius - .32;
          roundel.push(new THREE.CylinderGeometry(radius, radius, .18, 20)
            .rotateX(Math.PI / 2).translate(x, roundelY, faceZ + sign * .06));
          roundel.push(new THREE.TorusGeometry(radius, .10, 5, 20)
            .translate(x, roundelY, faceZ + sign * .15));
          roundel.push(new THREE.TorusGeometry(radius * .55, .07, 5, 16)
            .translate(x, roundelY, faceZ + sign * .17));
          roundel.push(box(radius * 1.35, .10, .14, x, roundelY, faceZ + sign * .18));
          roundel.push(box(.10, radius * 1.35, .14, x, roundelY, faceZ + sign * .18));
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
          const outerZ = sign * (14.5 + depth);
          const topDepth = depth * .86;
          const topWidth = width * .82;
          const bottomHalf = width * .53;
          const topInnerZ = sign * (14.5 + depth - topDepth);
          const zMinBottom = Math.min(sign * 14.5, outerZ);
          const zMaxBottom = Math.max(sign * 14.5, outerZ);
          const zMinTop = Math.min(topInnerZ, outerZ);
          const zMaxTop = Math.max(topInnerZ, outerZ);
          const bottomPlan: Plan[] = [
            [x - bottomHalf, zMinBottom], [x + bottomHalf, zMinBottom],
            [x + bottomHalf, zMaxBottom], [x - bottomHalf, zMaxBottom],
          ];
          const topPlan: Plan[] = [
            [x - topWidth / 2, zMinTop], [x + topWidth / 2, zMinTop],
            [x + topWidth / 2, zMaxTop], [x - topWidth / 2, zMaxTop],
          ];
          buttresses[sign > 0 ? 1 : 0].push(loftPlans(bottomPlan, topPlan, lower, upper));
          copings.push(box(topWidth + .26, .30, topDepth + .24, x, upper,
            (topInnerZ + outerZ) / 2));
        }
      }
    }
  }
  add('c02-primary-four-piers', plaster, mainPiers, 'structure', [0, .72, 0]);
  add('c02-four-pendentives', vault, pendentives, 'structure', [0, .72, 0]);
  add('c02-transverse-arches', plaster, transverseArches, 'structure', [0, .72, 0]);
  buttresses.forEach((pieces, i) => add('c06-stepped-buttress-' + i, plaster, pieces, 'structure',
    [0, .55, i ? .34 : -.34]));
  add('c06-buttress-cap-courses', ashlar, copings, 'facade', [0, .58, 0]);
  add('c06-buttress-base-bands', exposedMasonry, buttressBases, 'facade', [0, .55, 0]);
  add('c06-buttress-arcade-fills', plasterOchre, buttressArcades, 'facade', [0, .55, 0]);
  add('c06-buttress-arcade-rings', pale, buttressArcadeRings, 'facade', [0, .55, 0]);
  add('c06-buttress-arcade-lattice', pale, buttressArcadeLattice, 'facade', [0, .55, 0]);
  const sideButtresses: Geometry[] = [];
  const sideButtressCaps: Geometry[] = [];
  const sideButtressBases: Geometry[] = [];
  const sideButtressBelts: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const inner = sign * 34.0;
    const outer = sign * 39.2;
    const zMin = Math.min(inner, outer);
    const zMax = Math.max(inner, outer);
    const stations: [number, number][] = [
      [-35.6, 11.2], [-23.72, 14.3], [-12.88, 15.0],
      [12.45, 15.0], [24.2, 14.2], [36.55, 11.5],
    ];
    for (const [x, top] of stations) {
      const bottomPlan: Plan[] = [[x - 1.95, zMin], [x + 1.95, zMin],
        [x + 1.95, zMax], [x - 1.95, zMax]];
      const topPlan: Plan[] = [[x - 1.12, zMin], [x + 1.12, zMin],
        [x + 1.12, sign * 36.55], [x - 1.12, sign * 36.55]];
      sideButtresses.push(loftPlans(bottomPlan, topPlan, .02, top));
      sideButtressCaps.push(box(2.48, .32, 2.72, x, top + .14, sign * 35.29));
      sideButtressBases.push(box(4.50, 2.05, 5.30, x, 1.06, sign * 36.60));
      sideButtressBelts.push(box(3.05, .34, 2.95, x, top * .52, sign * 35.45));
    }
  }
  add('c06-side-batter-buttresses', weatheredStone, sideButtresses, 'structure', [0, .46, 0]);
  add('c06-side-buttress-caps', plaster, sideButtressCaps, 'facade', [0, .46, 0]);
  add('c06-side-buttress-bases', exposedMasonry, sideButtressBases, 'structure', [0, .46, 0]);
  add('c06-side-buttress-belts', pale, sideButtressBelts, 'facade', [0, .46, 0]);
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
  const lowerTympana: Geometry[] = [];
  const outerTympana: Geometry[] = [];
  const outerTympanumTrim: Geometry[] = [];
  const outerNiches: Geometry[] = [];
  const outerNicheRings: Geometry[] = [];
  const tympanumRecess: Geometry[] = [];
  const tympanumRecessTrim: Geometry[] = [];
  const tympanumRecessGlass: Geometry[] = [];
  const tympanumRecessLattice: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const windows: Opening[] = [];
    for (let i = -3; i <= 3; i++) windows.push([i * 3.55, 1.83, 2.95, 25.4]);
    for (let i = -2; i <= 2; i++) windows.push([i * 3.75, 1.88, 3.27, 34.0]);
    const recessWindows: Opening[] = [];
    for (let i = -3; i <= 3; i++) recessWindows.push([i * 3.55, 1.83, 2.25, 25.4]);
    for (let i = -2; i <= 2; i++) recessWindows.push([i * 3.35, 1.55, 2.05, 32.7]);
    const angle = sign > 0 ? 0 : Math.PI;
    const z = sign * 16.75;
    wallPanel(tympana, tympanumTrim, tympanumGlass, semicircularArch(31.5, 4.0, 21.8, 0, 36),
      windows, 2.17, angle, 0, z);
    lowerTympana.push(new THREE.ExtrudeGeometry(shape(rectangularProfile(31.6, .08, 21.8)),
      { depth: 2.17, bevelEnabled: false }).rotateY(angle).translate(0, 0, z));
    const outerFace = shape(rectangularProfile(33.2, .08, 42.15));
    outerFace.holes.push(shape(semicircularArch(26.4, 8.6, 17.0, 0, 36)));
    outerTympana.push(new THREE.ExtrudeGeometry(outerFace, { depth: 2.35, bevelEnabled: false })
      .rotateY(angle).translate(0, 0, sign * 18.8));
    const outerRing = shape(semicircularArch(27.6, 8.6, 16.85, 0, 36));
    outerRing.holes.push(shape(semicircularArch(26.4, 8.6, 17.0, 0, 36)));
    outerTympanumTrim.push(new THREE.ExtrudeGeometry(outerRing, { depth: .36, bevelEnabled: false })
      .translate(0, 0, 2.28).rotateY(angle).translate(0, 0, sign * 18.8));
    for (const nicheX of [-14.85, 14.85]) {
      const niche = semicircularArch(1.12, 1.82, 28.1, 0, 10);
      outerNiches.push(relief(niche, .18).rotateY(angle).translate(nicheX, 0, sign * 21.15));
      const nicheRing = shape(semicircularArch(1.56, 2.02, 27.94, 0, 10));
      nicheRing.holes.push(shape(niche));
      outerNicheRings.push(new THREE.ExtrudeGeometry(nicheRing, { depth: .3, bevelEnabled: false })
        .rotateY(angle).translate(nicheX, 0, sign * 21.15));
    }
    wallPanel(tympanumRecess, tympanumRecessTrim, tympanumRecessGlass,
      semicircularArch(26.4, 8.6, 17.0, 0, 36),
      recessWindows, .36, angle, 0, sign * 19.45, .24);
    for (const [u, w, stem, sill] of recessWindows) {
      const latticeZ = sign * (19.45 + .36 * .62);
      for (const offset of [-w * .24, w * .24]) {
        const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
        tympanumRecessLattice.push(box(.07, top - sill, .12, u + offset, (top + sill) / 2, latticeZ));
      }
      for (const fraction of [.32, .62, .88]) {
        tympanumRecessLattice.push(box(w * .94, .07, .12, u, sill + stem * fraction, latticeZ));
      }
    }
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
    tympanumTrim.push(box(30.9, .58, 2.65, 0, 42.02, z));
  }
  add('c06-tympana-with-arched-openings', plasterLight, tympana, 'structure', [0, .74, 0]);
  add('c06-lower-tympanum-back-wall', plasterOchre, lowerTympana, 'structure', [0, .68, 0]);
  add('c06-tympanum-outer-masonry', plasterLight, outerTympana, 'structure', [0, .78, 0]);
  add('c06-tympanum-outer-arch-ring', pale, outerTympanumTrim, 'facade', [0, .78, 0]);
  add('c06-tympanum-outer-niches', plasterOchre, outerNiches, 'facade', [0, .78, 0]);
  add('c06-tympanum-niche-rings', pale, outerNicheRings, 'facade', [0, .78, 0]);
  add('c06-tympanum-recess-wall', brick, tympanumRecess, 'facade', [0, .48, 0]);
  add('c06-tympanum-recess-rings', pale, tympanumRecessTrim, 'facade', [0, .78, 0]);
  add('c06-tympanum-recess-glass', glass, tympanumRecessGlass, 'facade', [0, .78, 0], 'glazing');
  add('c06-tympanum-recess-lattice', pale, tympanumRecessLattice, 'facade', [0, .78, 0]);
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
    wallPanel(drum, drumTrim, drumGlass, rectangularProfile(pitch + .16, 41.15, 48.35),
      [[0, 1.06, 2.95, 42.65]], .77, angle, ...center, .16, false, false);
    for (const offset of [-.20, .20]) {
      const top = 42.65 + 2.95 + Math.sqrt(.53 ** 2 - offset ** 2);
      drumTrim.push(box(.055, top - 42.65, .09, offset, (top + 42.65) / 2, .77 * .30)
        .rotateY(angle).translate(center[0], 0, center[1]));
    }
    for (const fraction of [.34, .68]) {
      drumTrim.push(box(1.06 * .92, .06, .09, 0, 42.65 + 2.95 * fraction, .77 * .30)
        .rotateY(angle).translate(center[0], 0, center[1]));
    }
    const rib: Plan[] = [[0, 45.55], [.42, 45.55], [.42, 47.28], [.24, 47.94], [0, 48.05]];
    drumRibs.push(relief(rib, .68).rotateY(-Math.PI / 2).translate(.12, 0, .16)
      .rotateY(ribAngle).translate(Math.sin(ribAngle) * drumX, 0, Math.cos(ribAngle) * drumZ));
  }
  const mainRoof = coveredDome(0, 0, 16.84, 17.36, 48.70, 7.05, 0, TURN, 40, .82);
  // Exterior photographs show the drum as a lead-clad band, not the pinkish
  // rendering of the building walls. The continuous moulded lead corona
  // below is the shoulder that ties the forty-window drum to the dome foot;
  // the model previously jumped from the pale wall straight to 40 loose fins.
  const shoulderProfile: Plan[] = [[16.05, 47.72], [16.78, 47.96], [17.20, 48.24],
    [17.20, 48.46], [16.86, 48.72]];
  const drumShoulder = gridSurface(40, 4, (u, v) => {
    const a = u * TURN;
    const f = v * (shoulderProfile.length - 1);
    const k = Math.min(shoulderProfile.length - 2, Math.floor(f));
    const t = f - k;
    const radius = shoulderProfile[k][0] + (shoulderProfile[k + 1][0] - shoulderProfile[k][0]) * t;
    const y = shoulderProfile[k][1] + (shoulderProfile[k + 1][1] - shoulderProfile[k][1]) * t;
    return [Math.sin(a) * radius, y, Math.cos(a) * radius * (drumZ / drumX)];
  });
  const drumBaseProfile: Plan[] = [[15.95, 40.18], [16.62, 40.42], [17.00, 40.88], [16.54, 41.26]];
  const drumBase = gridSurface(40, 5, (u, v) => {
    const a = u * TURN;
    const f = v * (drumBaseProfile.length - 1);
    const k = Math.min(drumBaseProfile.length - 2, Math.floor(f));
    const t = f - k;
    const radius = drumBaseProfile[k][0] + (drumBaseProfile[k + 1][0] - drumBaseProfile[k][0]) * t;
    const y = drumBaseProfile[k][1] + (drumBaseProfile[k + 1][1] - drumBaseProfile[k][1]) * t;
    return [Math.sin(a) * radius, y, Math.cos(a) * radius * (drumZ / drumX)];
  });
  add('c03-forty-window-drum', lead, drum, 'structure', [0, 1.12, 0]);
  add('c03-drum-base-cornice', lead, [drumBase], 'crown', [0, 1.12, 0], 'dark');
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
    lower: number, count: number, windows: number, lift: Point, lowerSill?: number,
    options: { wallMaterial?: THREE.Material; blindArcade?: boolean; ribScale?: number; sweep?: number } = {}) => {
    const sides: Geometry[] = [];
    const rings: Geometry[] = [];
    const panes: Geometry[] = [];
    const lattice: Geometry[] = [];
    const friezes: Geometry[] = [];
    const blindArches: Geometry[] = [];
    const blindFills: Geometry[] = [];
    const sweep = Math.PI * (options.sweep ?? 1);
    const arcStart = a + (Math.PI - sweep) / 2;
    const pitch = sweep / count;
    for (let i = 0; i < count; i++) {
      const rot = arcStart + (i + .5) * pitch;
      const radius = r * Math.cos(pitch / 2) - 1.02;
      const width = 2 * r * Math.sin(pitch / 2);
      const bay = Math.round(count / windows);
      const highSill = Math.max(lower + .5, spring - 3.05);
      const windowWidth = Math.min(width - .5, 1.95);
      const highStem = Math.max(.85, Math.min(1.75, spring - highSill - windowWidth / 2 - .25));
      const holes: Opening[] = i % bay === Math.floor(bay / 2)
        ? [[0, windowWidth, highStem, highSill]] : [];
      if (lowerSill !== undefined && holes.length) holes.push([0, 1.87, 2.18, lowerSill]);
      const px = x + Math.sin(rot) * radius;
      const pz = z + Math.cos(rot) * radius;
      wallPanel(sides, rings, panes, rectangularProfile(width + .11, lower, spring), holes, 1.12, rot, px, pz);
      const place = (g: Geometry) => g.rotateY(rot).translate(px, 0, pz);
      for (const [axis, w, stem, sill] of holes) {
        for (const offset of [-w * .24, w * .24]) {
          const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
          lattice.push(place(box(.085, top - sill, .12, axis + offset, (top + sill) / 2, 1.12 * .30)));
        }
        for (const fraction of [.32, .62, .88]) {
          lattice.push(place(box(w * .94, .085, .12, axis, sill + stem * fraction, 1.12 * .30)));
        }
      }
      rings.push(box(width + .17, .37, .62, 0, spring - .14, .97)
        .rotateY(rot).translate(px, 0, pz));
      friezes.push(box(width + .12, .17, .25, 0, spring - .54, .99)
        .rotateY(rot).translate(px, 0, pz));
      friezes.push(box(.28, Math.max(1, spring - lower - .34), .38,
        width * .5 - .14, (lower + spring) / 2 - .08, 1.05)
        .rotateY(rot).translate(px, 0, pz));
      if (options.blindArcade) {
        const outer = semicircularArch(width * .72, 0, spring - 1.06, 0, 8);
        const innerArc = semicircularArch(width * .54, 0, spring - .98, 0, 8);
        const frame = shape(outer);
        frame.holes.push(shape(innerArc));
        blindArches.push(place(new THREE.ExtrudeGeometry(frame, { depth: .13, bevelEnabled: false })
          .translate(0, 0, 1.03)));
        blindFills.push(place(relief(innerArc, .09).translate(0, 0, 1.07)));
      }
    }
    const top = coveredDome(x, z, r + .30, r + .30, spring - .11, rise, arcStart, sweep,
      count * 2, options.ribScale ?? .86);
    add(id + '-wall', options.wallMaterial ?? plaster, sides, 'structure', lift);
    add(id + '-cornice', ashlar, rings, 'facade', lift);
    add(id + '-corbel-frieze', pale, friezes, 'facade', lift);
    if (lattice.length) add(id + '-stone-lattice', pale, lattice, 'facade', lift);
    if (blindArches.length) add(id + '-blind-arcade', pale, blindArches, 'facade', lift);
    if (blindFills.length) add(id + '-blind-arcade-fills', plasterDeep, blindFills, 'facade', lift);
    add(id + '-glazing', glass, panes, 'facade', lift, 'glazing');
    add(id + '-lead', lead, [top.roof], 'crown', lift, 'dark');
    add(id + '-seams', lap, top.seams, 'crown', lift, 'dark');
    add(id + '-ribs', lap, top.ribs, 'crown', lift, 'dark');
  };
  for (const end of [-1, 1]) {
    const east = end > 0;
    const a = east ? 0 : Math.PI;
    const suffix = east ? 'east' : 'west';
    hemicycle('c04-' + suffix, end * 15.58, 0, east ? 16.05 : 15.84, a, east ? 27.6 : 27.3,
      east ? 11.8 : 11.5, east ? 17.1 : 16.7, 15, 5, [end * .42, .80, 0], undefined,
      { wallMaterial: east ? plasterOchre : plaster, ribScale: .88 });
    for (const side of [-1, 1]) {
      const dir = a - end * side * .24;
      hemicycle('c05-' + suffix + '-' + side, end * (east ? 25.4 : 24.4), side * 15.2, east ? 9.0 : 8.6,
        dir, east ? 17.2 : 16.9, east ? .8 : .7, east ? 13.5 : 13.1, 9, 3,
        [end * .51, .65, side * .22], undefined,
        { wallMaterial: plasterOchre, blindArcade: true, ribScale: .90, sweep: .62 });
    }
  }
  hemicycle('c08-eastern-apse', 36.6, -.24, 8.4, 0, 16.2, 5.2, .12, 9, 3, [.69, .33, 0], 6.85,
    { wallMaterial: plasterOchre, ribScale: .90 });
  const crownBridges: Geometry[] = [];
  for (const end of [-1, 1]) {
    crownBridges.push(box(2.8, 17.2, 32.0, end * 15.1, 32.55, 0));
  }
  add('c04-crown-bridges', plasterLight, crownBridges, 'structure', [0, .65, 0]);
  const westScreen: Geometry[] = [];
  const westScreenTrim: Geometry[] = [];
  const westScreenGlass: Geometry[] = [];
  const turretDomes: Geometry[] = [];
  wallPanel(westScreen, westScreenTrim, westScreenGlass, rectangularProfile(23.8, 13.7, 29.2),
    [[-.13, 14.35, 2.0, 19.0]], 1.44, -Math.PI / 2, -33.4, 0);
  // A dense transenna fills the great west lunette: photographs read about
  // two dozen fine vertical bars crossed by a dozen rails, not the old 7x6
  // coarse grid. Keep the 7.16 m radius and 16.3 m springing unchanged.
  for (let i = -12; i <= 12; i++) {
    const z = i * .56;
    const h = Math.sqrt(7.16 ** 2 - z ** 2) + 2.0;
    westScreenTrim.push(box(.15, h, .075, -34.49, 19.0 + h / 2, z - .13));
  }
  for (let i = 1; i <= 12; i++) {
    const y = i * .56;
    const span = 2 * Math.sqrt(7.16 ** 2 - Math.max(0, y - 2.0) ** 2);
    westScreenTrim.push(box(.15, .066, span, -34.49, 19.0 + y, -.13));
  }
  for (const side of [-1, 1]) {
    const z = side * 10.85;
    westScreen.push(cylinder(3.02, 3.22, 5.6, -32.9, 21.9, z, 18));
    const stairRoof = coveredDome(-32.9, z, 3.20, 3.20, 27.5, 1.55, 0, TURN, 16);
    turretDomes.push(stairRoof.roof);
  }
  add('c07-west-lunette-wall-and-turrets', plasterLight, westScreen, 'structure', [-.51, .64, 0]);
  add('c07-west-lunette-stone-grille', pale, westScreenTrim, 'facade', [-.51, .64, 0]);
  add('c07-west-lunette-inner-glazing', glass, westScreenGlass, 'facade', [-.51, .64, 0], 'glazing');
  add('c07-west-lunette-turret-domes', lead, turretDomes, 'crown', [-.51, .64, 0], 'dark');

  const narthex: Geometry[] = [];
  const narthexTrim: Geometry[] = [];
  const narthexGlass: Geometry[] = [];
  const narthexLattice: Geometry[] = [];
  const doorRelief: Geometry[] = [];
  const narthexDims: [number, number, number][] = [[-53.3, 9.8, 66.6], [-46.6, 16.8, 66.1], [-36.3, 16.8, 66.1]];
  const narthexBay = 6.53;
  for (const [i, [x, top, width]] of narthexDims.entries()) {
    const holes: Opening[] = [];
    const windowOpenings: Opening[] = [];
    const door = (j: number, wide = false) => {
      const w = wide ? 3.70 : 2.60;
      const stem = wide ? 4.35 : 3.05;
      holes.push([j * narthexBay, w, stem, .19]);
      doors.push(relief(semicircularArch(w - .12, stem - .06, .19, j * narthexBay), .16)
        .rotateY(-Math.PI / 2).translate(x - .18, 0, 0));
      const leafW = w - .12;
      const leafStem = stem - .06;
      const barX = x - .36;
      const centerZ = j * narthexBay;
      const topY = .19 + leafStem + leafW / 2;
      doorRelief.push(box(.06, topY - .19, .09, barX, (topY + .19) / 2, centerZ));
      for (const fraction of [.28, .52, .76]) {
        doorRelief.push(box(.06, .09, leafW * .86, barX, .19 + leafStem * fraction, centerZ));
      }
    };
    if (i === 0) {
      // The exterior west wall has five doors (three in the centre and one at
      // either end) and two pairs of windows between them: five doors plus
      // four windows, not nine identical bays.
      for (const j of [-4, -1, 0, 1, 4]) door(j, j === 0);
      for (const j of [-3, -2, 2, 3]) {
        const opening: Opening = [j * narthexBay, 2.16, 2.30, 2.05];
        holes.push(opening);
        windowOpenings.push(opening);
      }
    } else if (i === 1) {
      // Five equally spaced doors lead into the inner narthex; the tall row
      // of nine windows lights that hall above the outer narthex roof.
      for (const j of [-4, -2, 0, 2, 4]) door(j, j === 0);
      for (let j = -4; j <= 4; j++) {
        const opening: Opening = [j * narthexBay, 2.53, 2.72, 11.13];
        holes.push(opening);
        windowOpenings.push(opening);
      }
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
    const latticeX = x - 1.7 * .36;
    for (const [u, w, stem, sill] of windowOpenings) {
      for (const offset of [-w * .24, w * .24]) {
        const top = sill + stem + Math.sqrt(Math.max(0, (w / 2) ** 2 - offset ** 2));
        narthexLattice.push(box(.10, top - sill, .075,
          latticeX, (top + sill) / 2, u + offset));
      }
      for (const fraction of [.32, .62, .88]) {
        narthexLattice.push(box(.10, .07, w * .94,
          latticeX, sill + stem * fraction, u));
      }
    }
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
  for (const z of [-19.0, 0, 19.0]) {
    const narthexDome = coveredDome(-51.7, z, 3.1, 3.1, 9.88, 2.6, 0, TURN, 14, .85);
    roofs.push(narthexDome.roof);
    seams.push(...narthexDome.ribs);
  }
  add('c07-double-narthex-and-ramp-hulls', plaster, narthex, 'structure', [-.66, .30, 0]);
  add('c07-double-narthex-jambs', pale, narthexTrim, 'facade', [-.66, .30, 0]);
  add('c07-recessed-door-leaves', bronze, doors, 'facade', [-.66, .30, 0], 'dark');
  add('c07-door-panel-relief', doorBronze, doorRelief, 'facade', [-.66, .30, 0]);
  add('c07-narthex-window-lattice', pale, narthexLattice, 'facade', [-.66, .30, 0]);
  add('c07-recessed-windows', glass, narthexGlass, 'facade', [-.66, .30, 0], 'glazing');
  add('c11-gallery-and-porch-roofs', lead, roofs, 'crown', [0, .70, 0], 'dark');
  add('c11-lead-laps', lap, seams, 'crown', [0, .70, 0], 'dark');

  const finials = [lathe([[.70, 0], [.58, .45], [.23, .95], [.12, 2.92]], 0, 55.72, 0, 20),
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
  const minaretTileBands: Geometry[] = [];
  const minaretStringCourses: Geometry[] = [];
  for (const { id, x, z, base, shaft, curb, h, facets, mat } of minarets) {
    const lift: Point = [x * .014, .50, z * .014];
    const cone = h - 11.3;
    const footRadius = base * .68;
    const taperRadius = shaft * 1.17;
    const shape = [cylinder(footRadius, base * .45, 8.0, x, .03, z, 12),
      cylinder(base * .45, taperRadius, 5.2, x, 7.8, z, 12),
      cylinder(shaft, shaft * .89, curb - 13.0, x, 13.0, z, facets),
      // The balcony shaft ends at `curb` (its railing reaches curb + .95);
      // the upper cone used to start at curb + 1.2, leaving the upper shaft and
      // its lead cap hanging about a metre above the balcony. Start it just
      // inside the lower shaft instead and keep the same top datum (cone).
      cylinder(shaft * .74, shaft * .67, cone - curb + .05, x, curb - .05, z, facets)];
    minaretTileBands.push(cylinder(shaft * .70, shaft * .685, .9, x, cone - .96, z, facets));
    minaretStringCourses.push(
      cylinder(taperRadius + .10, taperRadius + .10, .22, x, 12.55, z, facets),
      cylinder(shaft + .05, shaft + .05, .18, x, 24.5, z, facets),
    );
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
    const balconyRims = [
      new THREE.TorusGeometry(shaft * 1.31, .075, 6, 24).rotateX(Math.PI / 2).translate(x, curb + .93, z),
      new THREE.TorusGeometry(shaft * 1.18, .055, 5, 24).rotateX(Math.PI / 2).translate(x, curb - .03, z),
    ];
    add('c10-' + id + '-single-balcony', ashlar, [railing, ...corbels, ...balconyRims], 'facade', lift);
    add('c10-' + id + '-lead-cap', id === 'ne' ? neKulahTimber : lead,
      [cylinder(shaft * .71, .12, h - cone - 1.03, x, cone, z, facets)], 'crown', lift, 'dark');
    add('c10-' + id + '-gilt-finial', id === 'ne' ? neCopperAlem : gold,
      // LatheGeometry is an open surface: a 0.26 m first station was an empty
      // ring around the 0.12 m lead-cap tip. Start at 0.10 m so the finial
      // sleeve actually seats on the cap.
      [lathe([[.10, 0], [.11, .36], [.20, .56], [.06, 1.03]], x, h - 1.03, z, 12)], 'crown', lift, 'accent');
  }
  add('c10-minaret-tile-bands', tile, minaretTileBands, 'facade', [0, .50, 0]);
  add('c10-minaret-string-courses', ashlar, minaretStringCourses, 'facade', [0, .50, 0]);
}
