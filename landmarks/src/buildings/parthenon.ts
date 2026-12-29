import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, gridSurface, lathe, relief, stone } from '../engine/architecturalGeometry';

const WIDTH = 30.88;
const LENGTH = 69.52;
const SCALE = 3.32 / WIDTH;
const STYLOBATE = 1.78;
const COLUMN = 10.43;
const CORNICE = 13.7;
const PEDIMENT = 3.4;
const HALF_X = WIDTH / 2 - 1.06;
const HALF_Z = LENGTH / 2 - 1.06;

// Side centers rise relative to the corners. Chamber walls use their own floor.
const curve = (x: number, z: number) => (
  .06 * Math.max(0, 1 - (x / HALF_X) ** 2) + .11 * Math.max(0, 1 - (z / HALF_Z) ** 2)
);

function columnAxes(count: number, half: number) {
  const contraction = .47;
  const regular = (2 * half + 2 * contraction) / (count - 1);
  return Array.from({ length: count }, (_, i) => {
    if (i === 0) return -half;
    if (i === count - 1) return half;
    return -half + i * regular - contraction;
  });
}

type Batch = THREE.BufferGeometry[];
type Boundary = (position: number) => [number, number];

export function buildParthenon(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xb7a58e, .81, 0, 'masonry');
  const light = stone(ctx, 0xcdbca2, .78, 0, 'masonry');
  const repairs = stone(ctx, 0xe5dbc8, .71, 0, 'masonry');
  const weathered = stone(ctx, 0xa38f77, .86, 0, 'masonry');
  const limestone = stone(ctx, 0x978873, .94, 0, 'masonry');
  const add = (name: string, parts: Batch, tint: THREE.Material,
    layer: 'foundation' | 'structure' | 'facade' | 'crown', lift = 0) => {
    const mesh = bunch(ctx, tint, parts.map((part) => part.scale(SCALE, SCALE, SCALE)), layer, [0, lift, 0]);
    if (mesh) mesh.name = `parthenon:${name}`;
    return mesh;
  };

  // Quartile elevations outside the steps are representational. Preserve the
  // higher foundation courses on the south and west without modeling the hill.
  add('c01-limestone-foundation', [
    footprint([[-17, -36], [17, -37], [19.2, -31], [18.8, 32],
      [17.5, 37.6], [6, 39], [-17.2, 37], [-18.1, 21]], 0, .31),
    box(34.0, .42, 72.8, .08, .21, .1),
    box(33.4, .27, 72.1, .1, .39, .1),
  ], limestone, 'foundation');

  const stepCourses: Batch[] = [[], [], []];
  const nosings = [1.22, .61, 0];
  for (const [index, extension] of nosings.entries()) {
    const w = WIDTH / 2 + extension;
    const d = LENGTH / 2 + extension;
    const top = STYLOBATE - (2 - index) * .43;
    const course = stepCourses[index];
    course.push(box(2 * w - 1.9, .45, 2 * d - 1.9, 0, top - .225, 0));
    const surround = (length: number, project: Boundary, long: boolean) => {
      const count = Math.round(length / 1.76);
      for (let i = 0; i < count; i++) {
        const pitch = length / count;
        const [x, z] = project(-length / 2 + pitch * (i + .5));
        // Slender joints reveal individual paving stones at grazing angles.
        const h = .45 + curve(x, z);
        course.push(box(long ? 1.16 : pitch - .012, h, long ? pitch - .012 : 1.16,
          x, top - .45 + h / 2, z));
      }
    };
    surround(2 * w, (x) => [x, -d + .58], false);
    surround(2 * w, (x) => [x, d - .58], false);
    surround(2 * (d - 1.16), (z) => [-w + .58, z], true);
    surround(2 * (d - 1.16), (z) => [w - .58, z], true);
    add(`c01-crepidoma-course-${index + 1}`, course, index === 2 ? light : marble, 'foundation');
  }

  const xs = columnAxes(8, HALF_X);
  const zs = columnAxes(17, HALF_Z);
  const southHeights = [1, 1, 1, 1, 1, .60, .28, .12, .04, .56, 1, 1, 1, 1, 1, 1, 1];
  const fluted = (x: number, z: number, base: number, h: number, fraction: number,
    radius: number, drums: number, fresh = false) => {
    const height = (h - radius * .62) * fraction;
    const pitch = height / drums;
    const shafts: Batch = [];
    const paleDrum: Batch = [];
    const inclination = .065 * fraction;
    const useRadius = (t: number, a: number) => radius * (
      1 - .218 * t + .043 * Math.sin(Math.PI * t)
      - .072 * (.5 - .5 * Math.cos(20 * a))
      - .005 * Math.max(0, 1 - t / .08) * Math.cos(40 * a)
    );
    for (let i = 0; i < drums; i++) {
      const last = i === drums - 1;
      const surface = gridSurface(last && fraction < 1 ? 2 : 1, 96, (u, v) => {
        const a = -2 * Math.PI * v;
        const rise = (i + u) * pitch;
        const t = (rise / height) * fraction;
        const r = useRadius(t, a);
        const damagedTop = last && fraction < 1 ? .09 * u ** 4 * (Math.sin(3 * a + z) + .4 * Math.sin(7 * a)) : 0;
        return [x - Math.sign(x) * t * inclination + r * Math.cos(a),
          base + rise + damagedTop - u * .011, z - Math.sign(z) * t * inclination + r * Math.sin(a)];
      });
      (fresh && i === 0 ? paleDrum : shafts).push(surface);
    }
    const dx = x - Math.sign(x) * fraction * inclination;
    const dz = z - Math.sign(z) * fraction * inclination;
    const top = base + height;
    const head = fraction === 1 ? [
      lathe([[.79 * radius, 0], [.83 * radius, .09 * radius], [1.14 * radius, .29 * radius],
        [1.21 * radius, .34 * radius]], dx, top, dz, 48),
      box(2.49 * radius, .28 * radius, 2.49 * radius, dx, top + .48 * radius, dz),
    ] : [cylinder(useRadius(fraction, Math.PI / 20), radius * .81, .11, dx, top - .08, dz, 40)];
    return { shafts, paleDrum, head };
  };

  function outerColumn(x: number, z: number, id: string, standing: number, fresh = false) {
    const corner = Math.abs(x) === HALF_X && Math.abs(z) === HALF_Z;
    const col = fluted(x, z, STYLOBATE + curve(x, z), COLUMN, standing,
      corner ? .97 : .945, Math.max(1, Math.round(11 * standing)), fresh);
    add(`c02-${id}-shaft`, col.shafts, standing === 1 ? marble : weathered, 'structure', .18);
    add(`c02-${id}-capital-or-break`, col.head, marble, 'structure', .18);
    add(`c11-${id}-lower-drum`, col.paleDrum, repairs, 'structure', .18);
  }
  for (const [i, x] of xs.entries()) {
    outerColumn(x, -HALF_Z, `east-${i + 1}`, 1);
    outerColumn(x, HALF_Z, `west-${i + 1}`, 1);
  }
  for (let i = 1; i < zs.length - 1; i++) {
    outerColumn(-HALF_X, zs[i], `north-${i + 1}`, 1);
    outerColumn(HALF_X, zs[i], `south-from-east-${i + 1}`, southHeights[i], i === 4);
  }

  // Full and partial porch shafts sit on their own slightly raised floor.
  // The pronaos order is slightly smaller than the peristyle: 10.08 m vs 10.43 m.
  const PORCH_COLUMN = 10.08;
  const roomFloor = STYLOBATE + .36;
  const porchX = [-9.15, -5.49, -1.83, 1.83, 5.49, 9.15];
  const porchHeights = [[1, .26, .36, 1, 1, .51], [1, 1, .43, .72, .39, 1]];
  for (const [face, z] of [-26.3, 26.3].entries()) {
    for (const [i, x] of porchX.entries()) {
      const portion = porchHeights[face][i];
      const col = fluted(x, z, roomFloor, PORCH_COLUMN, portion, .72,
        Math.max(1, Math.round(10 * portion)), face === 0 && (i === 3 || i === 4));
      add(`c03-${face}-porch-${i + 1}`, [...col.shafts, ...col.head], marble, 'structure', .23);
      add(`c03-${face}-repair-${i + 1}`, col.paleDrum, repairs, 'structure', .23);
    }
  }

  // Courses follow the visible discontinuities. Doorways are negative space
  // between jambs; the cross-wall footings show the room divisions from above.
  add('c04-cella-floor-and-thresholds', [
    box(20.5, .38, 52.0, 0, roomFloor - .19, 0),
    box(4.16, .23, 1.87, 0, roomFloor + .11, -22.8),
    box(3.76, .19, 1.61, 0, roomFloor + .09, 22.2),
  ], light, 'foundation');
  const chamber: Batch[] = [[], []];
  // All surviving marble wall courses of the cella, and all repaired courses,
  // share material and explode semantics; keep them in two batches. This also
  // frees the last mesh slots at the 160-mesh budget for the missing interior
  // colonnade and the profiled raking cornice.
  const cellaMasonry: Batch[] = [[], []];
  function wall(spans: number[], heights: number[], height: number, direction: number,
    locate: Boundary, repairsFrom?: number) {
    for (let course = 0; course < Math.max(...heights); course++) {
      const spansAtCourse = spans.map((s, i) => (
        i === 0 || i === spans.length - 1 ? s : s + (course % 2 ? .37 : 0)
      ));
      for (let i = 0; i < spans.length - 1; i++) {
        if (heights[i] <= course) continue;
        const length = spansAtCourse[i + 1] - spansAtCourse[i];
        const middle = (spansAtCourse[i] + spansAtCourse[i + 1]) / 2;
        const [x, z] = locate(middle);
        const kind = repairsFrom !== undefined && course < 3 && middle > repairsFrom ? 1 : 0;
        cellaMasonry[kind].push(box(length - .021, height - .015, 1.31, 0, 0, 0).rotateY(direction)
          .translate(x, roomFloor + (course + .5) * height, z));
      }
    }
  }
  wall([-23, -20, -16.5, -13, -9.5, -6, -2.5, 1, 4.5, 8, 11.5, 15, 18.5, 22],
    [3, 3, 2, 3, 2, 2, 2, 3, 5, 7, 11, 12, 13], .65, Math.PI / 2, (z) => [-10.0, z], -21);
  wall([-23, -19, -15, -11, -7, -3, 1, 5, 9, 12.5, 16, 19, 22],
    [4, 3, 2, 1, 1, 1, 1, 2, 3, 6, 10, 12], .65, Math.PI / 2, (z) => [10.0, z], -22);
  wall([-10.65, -7, -4.1, -2.08, 2.08, 4.1, 7, 10.65],
    [5, 3, 3, 0, 3, 3, 5], .65, 0, (x) => [x, -22.65]);
  wall([-10.65, -7, -4, -1.88, 1.88, 4, 7, 10.65],
    [12, 12, 12, 0, 12, 12, 12], .65, 0, (x) => [x, 21.8]);
  wall([-10, -6.7, -3.3, 0, 3.3, 6.7, 10], [2, 1, 1, 1, 1, 2], .55, 0, (x) => [x, 8.6]);
  add('c05-cella-walls', cellaMasonry[0], marble, 'structure', .28);
  add('c05-cella-reassembled-courses', cellaMasonry[1], repairs, 'structure', .28);
  // An anta (1.54 m wide) terminates each long cella wall and projects toward
  // both porches. Its 12 surviving courses match the west wall's top course.
  const antaHeight = 12 * .65;
  const antae: Batch = [];
  for (const side of [-1, 1]) {
    for (const z of [-24.0, 24.0]) {
      antae.push(box(1.54, antaHeight, 2.0, side * 10.0, roomFloor + antaHeight / 2, z));
      antae.push(box(1.76, .24, 2.22, side * 10.0, roomFloor + antaHeight + .12, z));
    }
  }
  add('c05-antae-four-piers', antae, marble, 'structure', .28);
  const piAxes: [number, number][] = [];
  for (const side of [-1, 1]) {
    for (const z of [-18.5, -15.5, -12.5, -9.5, -6.5, -3.5, -.5, 2.5, 5.5]) {
      piAxes.push([side * 7.2, z]);
      chamber[0].push(box(1.34, .20, 1.34, side * 7.2, roomFloor + .10, z));
    }
  }
  for (const x of [-4.32, -1.44, 1.44, 4.32]) {
    piAxes.push([x, 5.5]);
    chamber[0].push(box(1.34, .20, 1.34, x, roomFloor + .10, 5.5));
  }
  // Back wall carries replacement blocks of the Ionic west frieze.
  for (let i = 0; i < 9; i++) chamber[1].push(box(2.22, .98, .41, (i - 4) * 2.25, roomFloor + 8.55, 22.68));
  chamber[1].push(box(20.64, .18, .54, 0, roomFloor + 7.98, 22.65));
  add('c04-pi-footing-stones', chamber[0], weathered, 'structure', .07);

  // The naos had a two-storey Π-shaped Doric colonnade: two rows along the
  // long walls return across the west side. The 22 surviving footprint pads
  // locate the lower tier; a more slender upper tier repeats those axes above
  // a floor beam. Individual column counts are not recorded, so the standing
  // two-level order is a schematic completion of the documented structure.
  const piColumns: Batch = [];
  const lowerShaftH = 4.9;
  const lowerRadius = .50;
  const fluteRadius = (radius: number, t: number, a: number) => radius * (
    1 - .2 * t + .03 * Math.sin(Math.PI * t)
    - .05 * (.5 - .5 * Math.cos(20 * a))
  );
  const innerShaft = (x: number, z: number, base: number, height: number, radius: number, drums: number) => {
    const pitch = height / drums;
    for (let d = 0; d < drums; d++) {
      piColumns.push(gridSurface(1, 48, (u, v) => {
        const a = -2 * Math.PI * v;
        const t = (d + u) / drums;
        const rr = fluteRadius(radius, t, a);
        return [x + rr * Math.cos(a), base + (d + u) * pitch, z + rr * Math.sin(a)];
      }));
    }
    const top = base + height;
    piColumns.push(lathe([[.78 * radius, 0], [.82 * radius, .08 * radius],
      [1.12 * radius, .28 * radius], [1.2 * radius, .34 * radius]], x, top, z, 32));
    piColumns.push(box(2.1 * radius, .26 * radius, 2.1 * radius, x, top + .46 * radius, z));
  };
  for (const [x, z] of piAxes) {
    const base = roomFloor + .20;
    innerShaft(x, z, base, lowerShaftH, lowerRadius, 4);
    const pedestalTop = base + lowerShaftH + .59 * lowerRadius + .30;
    piColumns.push(box(.92, .30, .92, x, pedestalTop - .15, z));
    innerShaft(x, z, pedestalTop, 3.9, .44, 3);
  }
  add('c04-pi-two-tier-colonnade', piColumns, marble, 'structure', .07);
  add('c07-west-ionic-frieze-backing', chamber[1], light, 'facade', .31);

  function entablature(name: string, axes: number[], project: Boundary, yaw: number, corniceLimit: number) {
    const block: Batch = [];
    const metopes: Batch = [];
    const glyphs: Batch = [];
    const regulae: Batch = [];
    const guttae: Batch = [];
    const cornice: Batch = [];
    for (let i = 1; i < axes.length; i++) {
      const width = axes[i] - axes[i - 1];
      const [x, z] = project((axes[i] + axes[i - 1]) / 2);
      const y = STYLOBATE + COLUMN + curve(x, z);
      const lay = (w: number, h: number, d: number, s: number, up: number, out: number) =>
        box(w, h, d, s, up, out).rotateY(yaw).translate(x, y, z);
      const endExtension = (i === 1 ? 1 : 0) + (i === axes.length - 1 ? 1 : 0);
      const shift = i === 1 ? -.48 : i === axes.length - 1 ? .48 : 0;
      block.push(lay(width + endExtension * .96 - .013, 1.26, 1.64, shift, .63, 0));
      block.push(lay(width + endExtension * .96 - .012, .16, 1.78, shift, 1.34, 0));
      const frieze = 1.21;
      for (const mark of [-width / 4, width / 4]) {
        metopes.push(lay(width / 2 - .72, frieze - .05, .45, mark, 1.42 + frieze / 2, .58));
      }
      const stops = i === axes.length - 1 ? [-width / 2, 0, width / 2] : [-width / 2, 0];
      for (const stop of stops) {
        glyphs.push(lay(.71, frieze, .70, stop, 1.42 + frieze / 2, .60));
        for (const offset of [-.24, 0, .24]) {
          glyphs.push(lay(.105, frieze - .05, .095, stop + offset, 1.42 + frieze / 2, .991));
        }
        // A regula and its six guttae hang directly below the taenia over each
        // triglyph, as on the surviving east, west and long-side friezes.
        regulae.push(lay(.62, .10, .16, stop, 1.21, .86));
        for (let peg = 0; peg < 6; peg++) {
          guttae.push(lay(.075, .07, .085, stop + (peg - 2.5) * .099, 1.125, .89));
        }
      }
      // The lost eaves leave the exposed frieze top on substantial flank runs.
      if (i <= corniceLimit) {
        const loss = name === 'east' && (i === 3 || i === 4) ? .28 : 0;
        const edge = i === 3 ? -loss / 2 : loss / 2;
        cornice.push(lay(width + endExtension * .96 - .014 - loss, CORNICE - COLUMN - 2.63, 2.18,
          shift + edge, (CORNICE - COLUMN + 2.63) / 2, .06));
        // Mutules hang under the surviving geison, one over every triglyph and
        // metope. Each carries the canonical 3 x 6 guttae on its soffit.
        const mutuleStops = [-width / 2, -width / 4, 0, width / 4];
        if (i === axes.length - 1) mutuleStops.push(width / 2);
        for (const stop of mutuleStops) {
          cornice.push(lay(.40, .12, .66, stop, 2.57, .50));
          for (let row = -1; row <= 1; row++) {
            for (let peg = 0; peg < 6; peg++) {
              cornice.push(lay(.058, .075, .058, stop + (peg - 2.5) * .062,
                2.4725, .50 + row * .205));
            }
          }
        }
      }
    }
    add(`c06-${name}-architrave`, block, marble, 'facade', .37);
    add(`c06-${name}-metope-cores`, metopes, weathered, 'facade', .37);
    add(`c06-${name}-triglyphs`, glyphs, marble, 'facade', .37);
    const mouldings = add(`c06-${name}-regulae-guttae`, [...regulae, ...guttae], light, 'facade', .365);
    if (mouldings) mouldings.userData = { guttaePerRegula: 6 };
    add(`c06-${name}-projecting-cornice`, cornice, light, 'facade', .37);
  }
  entablature('west', xs, (x) => [x, HALF_Z], 0, 7);
  entablature('east', xs, (x) => [-x, -HALF_Z], Math.PI, 7);
  entablature('north', zs.map((z) => -z).reverse(), (z) => [-HALF_X, z], -Math.PI / 2, 2);
  entablature('south-east', zs.slice(0, 4).map((z) => -z).reverse(), (z) => [HALF_X, -z], Math.PI / 2, 1);
  entablature('south-west', zs.slice(10).map((z) => -z).reverse(), (z) => [HALF_X, -z], Math.PI / 2, 0);

  const span = 14.25; // S08: each pediment base is 28.50 m (half-span), see parthenon:52
  const gableY = STYLOBATE + CORNICE + .05;
  const rake = (x: number) => gableY + PEDIMENT * (1 - Math.abs(x) / span);
  // Raking geison: a main corona and a projecting drip, both cut to the slope.
  // The 2026 restoration closed the west gable; on the east only the two
  // corner runs survive and the central apex stays open.
  const rakeGeison = (z: number, leftLimit: number, rightLimit: number): Batch => {
    const out: Batch = [];
    for (const [dir, limit] of [[-1, leftLimit], [1, rightLimit]] as const) {
      const a: [number, number, number] = [dir * span, rake(span), z];
      const b: [number, number, number] = [dir * limit, rake(limit), z];
      out.push(bar([a[0], a[1] + .24, z], [b[0], b[1] + .24, z], .46, 1.52));
      out.push(bar([a[0], a[1] - .06, z], [b[0], b[1] - .06, z], .15, 1.68));
    }
    return out;
  };
  const westZ = HALF_Z + .36;
  const edges = [-span, -13.0, -10.1, -7.0, -4.35, -1.42, 1.03, 3.89, 6.54, 9.53, 12.14, span];
  const heights = [0, .07, .06, .17, .11, .08, .02, .09, .10, .20, .05, 0];
  // Both orthostates installed in 2026 belong to the southern half of the
  // west pediment: one built up from surviving fragments, one entirely new.
  const newOrthostates = new Set([6, 7]);
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i] + .017;
    const b = edges[i + 1] - .017;
    const topA = Math.max(gableY + .05, rake(a) - heights[i]);
    const topB = Math.max(gableY + .05, rake(b) - heights[i + 1]);
    const shape: [number, number][] = [[a, gableY], [b, gableY], [b, topB]];
    if (a < 0 && b > 0) shape.push([0, rake(0)]);
    shape.push([a, topA]);
    const block = relief(shape, .55).translate(0, 0, westZ);
    if (i === 6) {
      add('c12-west-tympanum-7-ancient-fragments', [
        relief([[a + .10, topA - 1.45], [a + 1.08, topA - 1.18], [a + .92, topA - .30],
          [a + .16, topA - .48]], .57)
          .translate(0, 0, westZ + .02),
      ], marble, 'crown', .54);
    }
    add(`c08-west-tympanum-${i + 1}`, [block], newOrthostates.has(i) ? repairs : marble, 'crown', .54);
  }
  add('c08-west-tympanum-backing', [
    relief([[-span, gableY], [span, gableY], [0, rake(0)]], .89).translate(0, 0, westZ - .93),
    ...rakeGeison(westZ, 0, 0),
  ], light, 'crown', .54);
  const eastZ = -HALF_Z - .83;
  add('c08-east-fragmented-tympanum', [
    relief([[-span, gableY], [-7.38, gableY], [-7.68, gableY + .29],
      [-10.2, gableY + 1.08], [-10.46, rake(-10.46)], [-span, rake(-span) + .02]], 1.02)
      .translate(0, 0, eastZ),
    relief([[7.86, gableY], [span, gableY], [span, rake(span) + .02],
      [10.72, rake(10.72)], [8.18, gableY + .24]], 1.02).translate(0, 0, eastZ),
    bar([-span, gableY + .04, eastZ + .51], [-10.35, rake(-10.35), eastZ + .51], .38, 1.48),
    bar([span, gableY + .04, eastZ + .51], [10.55, rake(10.55), eastZ + .51], .38, 1.48),
    box(3.22, .10, .72, -6.11, gableY + .12, eastZ + .42),
    box(3.52, .09, .69, 6.43, gableY + .10, eastZ + .42),
    box(.62, .12, .73, -.62, gableY + .395, eastZ + .40),
  ], marble, 'crown', .54);
  // Keep the restored/profiled raking geison in its own light-marble batch so
  // the old fragmented-tympanum silhouette and its open apex are measurable.
  add('c08-east-raking-geison', rakeGeison(eastZ + .51, 10.35, 10.55), light, 'crown', .54);
}
