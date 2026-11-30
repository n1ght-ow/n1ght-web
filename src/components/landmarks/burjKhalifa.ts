import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, lathe, rotate, stone, type Plan, type Point } from './architecturalGeometry';

const TURN = Math.PI * 2;
const WING_ANGLE = TURN / 3;
type Geometry = THREE.BufferGeometry;
type Section = [y: number, a: number, b: number, c: number, angle?: number];

// Levels in 100 m units. The profile is calibrated to the published typical
// plans, selected elevations and façade photography. Intermediate levels are
// estimates. Rows 0–26 describe a base section and 26 changes of envelope.
const SECTIONS: Section[] = [
  [.274, .548, .548, .548],
  [.716, .459, .548, .548],
  [.954, .459, .459, .548],
  [1.227, .459, .459, .459],
  [1.501, .371, .459, .459],
  [1.773, .371, .371, .459],
  [2.044, .371, .371, .371],
  [2.325, .282, .371, .371],
  [2.610, .282, .282, .371],
  [2.892, .282, .282, .282],
  [3.180, .194, .282, .282],
  [3.460, .194, .194, .282],
  [3.750, .194, .194, .194],
  [4.002, .113, .194, .194],
  [4.262, .113, .113, .194],
  [4.517, .145, .145, .145, Math.PI / 3],
  [4.785, .100, .145, .145, Math.PI / 3],
  [5.076, .100, .100, .145, Math.PI / 3],
  [5.296, .097, .097, .097, Math.PI / 3],
  [5.55, .069, .097, .097, Math.PI / 3],
  [5.763, .069, .069, .097, Math.PI / 3],
  [6.016, .076, .076, .076],
  [6.260, .045, .076, .076],
  [6.453, .045, .046, .076],
  [6.649, .044, .043, .045, Math.PI / 3],
  [6.872, .022, .044, .043, Math.PI / 3],
  [7.163, .022, .022, .043, Math.PI / 3],
];
const MECHANICAL: [number, number][] = [[.624, .705], [1.539, 1.616], [2.870, 2.950],
  [3.699, 3.775], [4.620, 4.699], [5.161, 5.235], [5.821, 5.897]];
const AZIMUTH = -.092;

function outline(lengths: readonly number[], root: number, angle = 0): Plan[] {
  return lengths.flatMap((length, wing) => {
    const r = Math.min(root * .73, length * .58);
    const cut = root * Math.sqrt(3) * .5;
    const front = length - r * .85;
    const points: Plan[] = [[-cut, root * .5],
      [-r * 1.13, THREE.MathUtils.lerp(root * .5, front, .32)],
      [-r * 1.03, THREE.MathUtils.lerp(root * .5, front, .65)]];
    for (let s = 0; s <= 8; s++) {
      const theta = (s / 8 - .5) * Math.PI;
      points.push([r * Math.sin(theta), front + r * .85 * Math.cos(theta)]);
    }
    points.push([r * 1.03, THREE.MathUtils.lerp(root * .5, front, .65)],
      [r * 1.13, THREE.MathUtils.lerp(root * .5, front, .32)]);
    return points.map(p => rotate(p, AZIMUTH + wing * WING_ANGLE + angle));
  });
}

export function buildBurjKhalifa(ctx: ArchitectureBuilderContext) {
  const stonework = stone(ctx, 0xaa9f91, .83, 0, 'sandstone');
  const pale = stone(ctx, 0xc9c0b2, .84, 0, 'sandstone');
  const concrete = stone(ctx, 0x858e95, .84, 0, 'masonry');
  const stainless = stone(ctx, 0xbdcdd2, .30, .73, 'brushedMetal');
  const spandrel = stone(ctx, 0x849aa7, .29, .52, 'brushedMetal');
  const louver = stone(ctx, 0x48545a, .48, .62, 'wroughtIron');
  const vision = [0x6792ab, 0x749bab].map(c => ctx.registerNightGlow(
    stone(ctx, c, .13, .08, 'architecturalGlass'), 0xffd394, .39, .005));
  const add = (id: string, mat: THREE.Material, pieces: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, pieces, layer, lift, role);
    if (mesh) mesh.name = 'burj-khalifa:' + id;
  };

  const walk: Plan[] = [[-.98, -.67], [-.87, -.92], [.42, -.96], [.92, -.62], [.96, .57], [.63, .90], [-.90, .90]];
  add('c10-neutral-display-ground', stonework, [footprint(walk, 0, .014)], 'foundation', [0, -.2, 0]);

  type Skin = { backing: Geometry[]; panels: [Geometry[], Geometry[]]; fins: Geometry[]; belts: Geometry[];
    louvres: Geometry[]; coping: Geometry[] };
  const makeSkin = (): Skin => ({ backing: [], panels: [[], []], fins: [], belts: [], louvres: [], coping: [] });
  const envelope = (skin: Skin, plan: Plan[], y0: number, y1: number, index: number, terrace: boolean) => {
    const h = y1 - y0;
    const steelStage = y0 >= 5.821;
    skin.backing.push(footprint(plan.map(([x, z]): Plan => [x * .986, z * .986]), y0, h));
    const levels = Math.ceil(h / (steelStage ? .049 : .039));
    for (const [i, [x0, z0]] of plan.entries()) {
      const [x1, z1] = plan[(i + 1) % plan.length];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < .0008) continue;
      const a = Math.atan2(-dz, dx);
      const panel = (w: number, height: number, d: number, t: number, y: number, projection: number) =>
        box(w, height, d, 0, 0, 0).rotateY(a)
          .translate(x0 + t * dx - projection * dz / len, y, z0 + t * dz + projection * dx / len);
      const bays = Math.max(1, Math.round(len / .014));
      const pitch = len / bays;
      for (let j = 0; j < bays; j++) {
        const t = (j + .5) / bays;
        const pieces = steelStage ? skin.belts : skin.panels[Math.floor((i + j + index) / 3) % 2];
        pieces.push(panel(pitch * .984, h, .0015, t, y0 + h / 2, .001));
        skin.fins.push(panel(.0014, h + .0008, .0037, j / bays, y0 + h / 2, .0026));
      }
      for (let row = 0; row < levels; row++) {
        const y = y0 + h * (row + .50) / levels;
        skin.belts.push(panel(len + .001, (h / levels) * .178, .0030, .5, y - (h / levels) * .43, .0015));
      }
      for (const [bottom, top] of MECHANICAL) {
        const a = Math.max(y0, bottom);
        const b = Math.min(y1, top);
        if (b - a <= .0001) continue;
        skin.louvres.push(panel(len + .001, b - a, .0020, .5, (a + b) / 2, .002));
        const count = Math.ceil((b - a) / .0085);
        for (let row = 0; row < count; row++) {
          skin.louvres.push(panel(len + .001, .0019, .0034, .5, a + (row + .5) / count * (b - a), .003));
        }
      }
      if (terrace) {
        skin.coping.push(panel(len + .0015, .0029, .0054, .5, y1 - .0007, .0017),
          panel(len + .001, .0022, .0019, .5, y1 + .010, .0018));
        for (let j = 0; j < bays; j += 2) skin.coping.push(panel(.0010, .010, .0018, j / bays, y1 + .0046, .0017));
      }
    }
  };
  const finishSkin = (id: string, skin: Skin, lift: Point) => {
    add(id + '-backing', concrete, skin.backing, 'structure', lift);
    skin.panels.forEach((panels, i) => add(id + '-vision-' + i, vision[i], panels, 'facade', lift, 'glazing'));
    add(id + '-vertical-fins', stainless, skin.fins, 'facade', lift);
    add(id + '-spandrels', spandrel, skin.belts, 'facade', lift, 'dark');
    add(id + '-louvred-plant-bands', louver, skin.louvres, 'facade', lift, 'dark');
    add(id + '-terrace-edges', stainless, skin.coping, 'facade', lift);
  };

  const podium = makeSkin();
  for (const [y0, y1, extent, root] of [[.012, .12, .89, .339], [.12, .20, .725, .273], [.20, .274, .628, .224]]) {
    envelope(podium, outline([extent, extent, extent], root), y0, y1, 0, true);
  }
  finishSkin('c07-direct-podium', podium, [0, .31, 0]);
  const canopies: Geometry[] = [];
  const podiumTrim: Geometry[] = [];
  const doors: Geometry[] = [];
  for (const [i, angle] of [AZIMUTH + Math.PI / 3, AZIMUTH + Math.PI, AZIMUTH + Math.PI * 5 / 3].entries()) {
    const place = (g: Geometry) => g.rotateY(angle);
    const z = [.336, .318, .338][i];
    const approach = [.19, .17, .16][i];
    const roofY = [.058, .104, .056][i];
    const w = [.249, .235, .206][i];
    const frontY = i === 1 ? .050 : .013;
    const arch: Plan[] = [[-w * .5, z + .029], [-w * .45, z + approach * .70], [-w * .26, z + approach],
      [0, z + approach * 1.09], [w * .26, z + approach], [w * .45, z + approach * .70], [w * .5, z + .029]];
    canopies.push(place(footprint(arch, roofY, .0046)));
    podiumTrim.push(place(footprint(arch, frontY - .001, .0048)));
    for (const j of [-3, -2, -1, 0, 1, 2, 3]) {
      const x = j * w / 7.3;
      podiumTrim.push(place(cylinder(.0032, .0029, roofY - frontY, x, frontY + .004, z + approach * .81, 10)));
      doors.push(place(box(.018, .025, .0019, x, frontY + .016, z + .039)));
      canopies.push(place(box(.0021, .028, .0031, x - .010, frontY + .017, z + .041)));
    }
    podiumTrim.push(place(box(w * .77, .0075, .021, 0, frontY + .037, z + .039)));
  }
  add('c07-three-entry-canopies-and-frames', stainless, canopies, 'crown', [0, .45, 0]);
  add('c07-podium-approaches-posts-and-sills', pale, podiumTrim, 'structure', [0, .32, 0]);
  add('c07-entry-deep-glass', vision[1], doors, 'facade', [0, .32, 0], 'glazing');

  const clusters = Array.from({ length: 9 }, makeSkin);
  for (const [i, [y0, l0, l1, l2, angle]] of SECTIONS.entries()) {
    const upper = SECTIONS[i + 1]?.[0] ?? 7.339;
    const phase = Math.floor(i / 3);
    const root = Math.max(.027, .185 - .0212 * phase);
    const profile = outline([l0, l1, l2], root, angle);
    envelope(clusters[phase], profile, y0, upper, i, false);
  }
  clusters.forEach((skin, i) => finishSkin('c03-terraces-' + (i * 3 + 1), skin, [0, .39 + i * .145, 0]));

  const terraces: Geometry[] = [];
  for (const [i, [y, l0, l1, l2, angle]] of SECTIONS.entries()) {
    if (i === 0) continue;
    const [, prev0, prev1, prev2, prevAngle] = SECTIONS[i - 1];
    const radius = Math.max(.027, .185 - .0212 * Math.floor((i - 1) / 3));
    // A slab covers the previous footprint; the adjoining upper wall crosses it.
    const plan = outline([prev0, prev1, prev2], radius, prevAngle);
    terraces.push(footprint(plan, y - .0031, .0042));
    if (angle !== prevAngle) continue;
    for (const [j, length] of [l0, l1, l2].entries()) {
      const previous = [prev0, prev1, prev2][j];
      if (previous - length < .014) continue;
      const yaw = AZIMUTH + j * WING_ANGLE + (angle ?? 0);
      for (let k = -3; k < 3; k++) {
        const r = Math.min(radius * .41, previous * .33);
        const endpoint = (s: number): Point => [r * Math.sin(s * Math.PI / 6), y + .009,
          previous - r * (1 - Math.cos(s * Math.PI / 6))];
        terraces.push(bar(endpoint(k), endpoint(k + 1), .0013).rotateY(yaw),
          bar([endpoint(k)[0], y + .0009, endpoint(k)[2]], endpoint(k), .0013).rotateY(yaw));
      }
    }
  }
  add('c03-twenty-six-setback-slabs-and-railings', pale, terraces, 'facade', [0, .98, 0]);

  const deckProfile = outline([.069, .092, .092], .056, Math.PI / 3);
  const glassDeck: Geometry[] = [];
  for (const [i, p] of deckProfile.entries()) {
    const q = deckProfile[(i + 1) % deckProfile.length];
    glassDeck.push(bar([p[0] * 1.019, 5.554, p[1] * 1.019], [q[0] * 1.019, 5.554, q[1] * 1.019], .005, .0032));
  }
  add('c09-level-148-observation-edge', vision[0], glassDeck, 'facade', [0, 1.34, 0], 'glazing');
  const spire = lathe([[.0234, 0], [.0206, .122], [.0170, .126], [.0169, .343],
    [.0138, .348], [.0133, .588], [.0118, .597], [.0107, .815], [.0075, .819], [.0064, .934]],
  0, 7.339, 0, 24);
  const braces: Geometry[] = [];
  for (let i = 0; i < 3; i++) {
    const a = AZIMUTH + i * WING_ANGLE;
    for (let y = 6.06; y < 6.529; y += .085) {
      braces.push(bar([-.020, y, .029], [.019, y + .071, .029], .0024).rotateY(a),
        bar([.020, y, .029], [-.019, y + .071, .029], .0024).rotateY(a));
    }
  }
  add('c08-steel-crown-bracing', stainless, braces, 'structure', [0, 2.20, 0]);
  add('c08-installed-pinnacle-and-collars', stainless, [spire,
    cylinder(.0238, .0238, .005, 0, 7.460, 0, 24), cylinder(.0175, .0175, .004, 0, 7.683, 0, 24),
    cylinder(.0144, .0144, .004, 0, 7.931, 0, 24)], 'crown', [0, 2.44, 0]);
  const beacon = ctx.registerNightGlow(stone(ctx, 0xc76558, .27, .14), 0xff4334, 1.20, .10);
  add('c09-top-service-cap-and-light', beacon, [cylinder(.0072, .0059, .007, 0, 8.273, 0, 12)], 'crown', [0, 2.44, 0], 'accent');
}
