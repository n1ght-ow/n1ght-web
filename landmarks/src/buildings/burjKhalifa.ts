import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, lathe, rotate, stone, type Plan, type Point } from '../engine/architecturalGeometry';

const TURN = Math.PI * 2;
const WING_ANGLE = TURN / 3;
type Geometry = THREE.BufferGeometry;
type Section = [y: number, a: number, b: number, c: number, angle?: number];

// Levels in 100 m units. The profile is calibrated to the published typical
// plans, selected elevations and façade photography. Intermediate levels are
// estimates. Rows 0–17 describe the three-wing sequence; rows 18–26 are the
// single-leaf spine tiers above level 139 (tiers 12–20 in the published
// floor-plate diagram). The upper plan does not rotate: one rounded nose
// survives on the same axis while stepping inward.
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
  [4.517, .113, .113, .113],
  [4.785, .071, .113, .113],
  [5.076, .071, .071, .113],
  [5.296, 0, 0, 0],
  [5.550, 0, 0, 0],
  [5.763, 0, 0, 0],
  [6.016, 0, 0, 0],
  [6.260, 0, 0, 0],
  [6.453, 0, 0, 0],
  [6.649, 0, 0, 0],
  [6.872, 0, 0, 0],
  [7.163, 0, 0, 0],
];
const SPINE_START = 18;
// Exact single-leaf lengths are not published. These estimates keep the
// nine spine tiers monotonic and match the relative plate sizes in the
// dimetric floor diagram (tiers 12–20). The spine axis continues the longest
// arm of the last three-wing tier, so the plan no longer twists 60°.
const SPINE_ANGLE = -.092 + 2 * (Math.PI * 2 / 3);
const SPINE_LENGTHS = [.113, .098, .086, .076, .068, .061, .055, .050, .045];
const MECHANICAL: [number, number][] = [[.624, .705], [1.539, 1.616], [2.870, 2.950],
  [3.699, 3.775], [4.620, 4.699], [5.161, 5.235], [5.821, 5.897]];
const AZIMUTH = -.092;
// The pinnacle is a telescoping mast: five slightly tapered drums, each capped
// by a projecting collar. The mast is the planned 2.1 m steel pipe with its
// architectural cladding, far thinner than the last glass wing below.
// Heights are local to the shaft base at 733.9 m.
const SPIRE_BASE = 7.339;
const SPIRE_SEGMENTS: [h0: number, h1: number, r0: number, r1: number][] = [
  [0, .122, .0124, .0118],
  [.126, .343, .0107, .0103],
  [.348, .588, .0096, .0090],
  [.597, .815, .0080, .0073],
  [.819, .934, .0052, .0043],
];
const SPIRE_PROFILE: Plan[] = SPIRE_SEGMENTS.flatMap(([h0, h1, r0, r1]): Plan[] => [
  [r0, h0], [r1, h1],
]);
const SPIRE_JOINTS: [h: number, radius: number][] = [
  [.234, .0108], [.466, .0095], [.704, .0078], [.893, .0048],
];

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

/**
 * One rounded leaf (the central hexagonal hub plus a single protruding wing)
 * replaces the Y plan above level 139. The hub is drawn with ten-degree steps
 * so the top tier still has enough panel bays for its coping and rail posts.
 */
function spineOutline(length: number, root: number, angle: number): Plan[] {
  const hub = Math.max(root, .031);
  const r = Math.min(hub * .73, length * .58);
  const front = length - r * .85;
  const shoulder = hub * .5;
  const v32 = THREE.MathUtils.lerp(shoulder, front, .32);
  const v65 = THREE.MathUtils.lerp(shoulder, front, .65);
  const points: Plan[] = [];
  for (let deg = 390; deg >= 150; deg -= 10) {
    const a = deg * Math.PI / 180;
    points.push([Math.cos(a) * hub, Math.sin(a) * hub]);
  }
  points.push([-r * 1.13, v32], [-r * 1.03, v65]);
  for (let s = 0; s <= 8; s++) {
    const theta = (s / 8 - .5) * Math.PI;
    points.push([r * Math.sin(theta), front + r * .85 * Math.cos(theta)]);
  }
  points.push([r * 1.03, v65], [r * 1.13, v32]);
  return points.map(p => rotate(p, angle));
}

export function buildBurjKhalifa(ctx: ArchitectureBuilderContext) {
  const stonework = stone(ctx, 0xaa9f91, .83, 0, 'sandstone');
  const pale = stone(ctx, 0xc9c0b2, .84, 0, 'sandstone');
  const concrete = stone(ctx, 0x858e95, .84, 0, 'masonry');
  const stainless = stone(ctx, 0xbdcdd2, .30, .73, 'brushedMetal');
  const spandrel = stone(ctx, 0x849aa7, .29, .52, 'brushedMetal');
  const louver = stone(ctx, 0x48545a, .48, .62, 'wroughtIron');
  // The six-storey-tall plant bands read as warm bronze-grey metal leaves in
  // the daylight photographs, not as the black shadow of the deep joints.
  const bandMetal = stone(ctx, 0x6e6459, .46, .50, 'wroughtIron');
  const vision = [0x5e8399, 0x6c8fa2].map(c => ctx.registerNightGlow(
    stone(ctx, c, .13, .08, 'architecturalGlass'), 0xffd394, .39, .005));
  const add = (id: string, mat: THREE.Material, pieces: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, pieces, layer, lift, role);
    if (mesh) mesh.name = 'burj-khalifa:' + id;
  };

  const walk: Plan[] = [[-.98, -.67], [-.87, -.92], [.42, -.96], [.92, -.62], [.96, .57], [.63, .90], [-.90, .90]];
  add('c10-neutral-display-ground', stonework, [footprint(walk, 0, .014)], 'foundation', [0, -.2, 0]);

  type Skin = { backing: Geometry[]; panels: [Geometry[], Geometry[]]; fins: Geometry[]; belts: Geometry[];
    finCaps: Geometry[]; louvres: Geometry[]; bandTrim: Geometry[]; coping: Geometry[] };
  const makeSkin = (): Skin => ({ backing: [], panels: [[], []], fins: [], belts: [], finCaps: [],
    louvres: [], bandTrim: [], coping: [] });
  const envelope = (skin: Skin, plan: Plan[], y0: number, y1: number, index: number, terrace: boolean) => {
    const h = y1 - y0;
    const steelStage = y0 >= 5.821;
    const bands = MECHANICAL
      .map(([bottom, top]) => [Math.max(y0, bottom), Math.min(y1, top)] as const)
      .filter(([bottom, top]) => top - bottom > .0001);
    skin.backing.push(footprint(plan.map(([x, z]): Plan => [x * .986, z * .986]), y0, h));
    // A03 pp.3–4 §5.3: typical storey height 3.2 m. Ordinary tiers place their
    // spandrel lines on one global 3.2 m grid so the rhythm continues across
    // tier boundaries; steel crown tiers keep their calibrated 4.9 m approximation.
    const step = steelStage ? h / Math.max(1, Math.ceil(h / .049)) : .032;
    const levels = steelStage
      ? Math.max(1, Math.ceil(h / .049))
      : Math.max(0, Math.ceil(y1 / step) - Math.ceil(y0 / step));
    const first = steelStage ? y0 + step * .07 : Math.ceil(y0 / step) * step;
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
        // The bright fins are interrupted by every plant band, which is the
        // wide metal leaf wrapping the wing at the photographs' dark belts.
        // Splitting them keeps the band continuous instead of pin-striping it.
        const finRun = (bottom: number, top: number) => {
          const height = top - bottom;
          skin.fins.push(panel(.0014, height, .0037, j / bays, (bottom + top) / 2, .0026));
          // The stainless fins have a wider, rounded "bull-nose" outer bead.
          skin.finCaps.push(panel(.0025, height, .0013, j / bays, (bottom + top) / 2, .0041));
        };
        let cursor = y0;
        for (const [bottom, top] of bands) {
          if (bottom > cursor) finRun(cursor, bottom);
          cursor = Math.max(cursor, top);
        }
        if (cursor < y1) finRun(cursor, y1);
      }
      for (let row = 0; row < levels; row++) {
        const y = first + step * row;
        skin.belts.push(panel(len + .001, step * .178, .0030, .5, y, .0015));
      }
      for (const [bottom, top] of MECHANICAL) {
        const a = Math.max(y0, bottom);
        const b = Math.min(y1, top);
        if (b - a <= .0001) continue;
        // The band is a projecting metal leaf: it stands well outboard of the
        // fins, so light catches its sill and the glass below falls into shade.
        skin.louvres.push(panel(len + .001, b - a, .0040, .5, (a + b) / 2, .0040));
        const count = Math.ceil((b - a) / .0085);
        for (let row = 0; row < count; row++) {
          skin.louvres.push(panel(len + .001, .0019, .0026, .5, a + (row + .5) / count * (b - a), .0051));
        }
        // Mechanical bands are panelled, not one uninterrupted slot: narrow
        // vertical joints divide each flank of the band.
        const joints = Math.max(2, Math.round(len / .024));
        for (let j = 0; j < joints; j++) {
          skin.louvres.push(panel(.0012, b - a, .0032, (j + .5) / joints, (a + b) / 2, .0054));
        }
        // Bright stainless cill and head trims close the top and bottom of
        // the two-storey-tall metal band, as on the photographed elevation.
        if (bottom >= y0 - .0001) skin.bandTrim.push(panel(len + .0017, .0024, .0052, .5, bottom + .0007, .0050));
        if (top <= y1 + .0001) skin.bandTrim.push(panel(len + .0017, .0024, .0052, .5, top - .0007, .0050));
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
    add(id + '-fin-tip-caps', stainless, skin.finCaps, 'facade', lift);
    add(id + '-spandrels', spandrel, skin.belts, 'facade', lift, 'dark');
    add(id + '-louvred-plant-bands', bandMetal, skin.louvres, 'facade', lift, 'dark');
    add(id + '-plant-band-stainless-trims', stainless, skin.bandTrim, 'facade', lift);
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
  const portalRecesses: Geometry[] = [];
  const portalSurrounds: Geometry[] = [];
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
      // Keep all seven posts inside the arched step: at .70 × approach the
      // arch is still ±.45w wide, so the outer columns (|x| = 3w/7.3 = .411w)
      // no longer stand beyond the curved sill.
      podiumTrim.push(place(cylinder(.0032, .0029, roofY - frontY, x, frontY + .004, z + approach * .70, 10)));
      doors.push(place(box(.018, .025, .0019, x, frontY + .016, z + .039)));
      canopies.push(place(box(.0021, .028, .0031, x - .010, frontY + .017, z + .041)));
    }
    podiumTrim.push(place(box(w * .77, .0075, .021, 0, frontY + .037, z + .039)));
    // The three canopy plates used to stand in front of an unbroken glass
    // wall: the seven door leaves sat at their rear edge and were hidden. A
    // stone portal (two piers and a lintel) with a dark lobby plane behind
    // the glazed doors gives each entrance a readable, deep opening inside
    // the canopy instead of a table-like floating slab.
    const pw = w * .45;
    const portalY = (frontY + roofY) / 2;
    const portalH = roofY - frontY - .004;
    portalRecesses.push(place(box(w * .92, roofY - frontY - .003, .0012, 0, portalY, z + .032)));
    for (const side of [-1, 1]) {
      portalSurrounds.push(place(box(.010, portalH, .035, side * pw, portalY - .001, z + .051)));
    }
    portalSurrounds.push(place(box(pw * 2 + .010, .0065, .035, 0, roofY - .007, z + .051)));
  }
  add('c07-three-entry-canopies-and-frames', stainless, canopies, 'crown', [0, .45, 0]);
  add('c07-podium-approaches-posts-and-sills', pale, podiumTrim, 'structure', [0, .32, 0]);
  add('c07-entry-portal-recesses', louver, portalRecesses, 'facade', [0, .32, 0], 'dark');
  add('c07-entry-portal-stone-surrounds', pale, portalSurrounds, 'structure', [0, .32, 0]);
  add('c07-entry-deep-glass', vision[1], doors, 'facade', [0, .32, 0], 'glazing');

  const roots = SECTIONS.map((_, i) => Math.max(.027, .185 - .0212 * Math.floor(i / 3)));
  const plans = SECTIONS.map(([, l0, l1, l2, angle], i) => i >= SPINE_START
    ? spineOutline(SPINE_LENGTHS[i - SPINE_START], roots[i], SPINE_ANGLE)
    : outline([l0, l1, l2], roots[i], angle));
  const clusters = Array.from({ length: 9 }, makeSkin);
  for (const [i, [y0]] of SECTIONS.entries()) {
    const upper = SECTIONS[i + 1]?.[0] ?? 7.339;
    const phase = Math.floor(i / 3);
    // The glass crown of the last tier terminates in the same stainless
    // coping and short parapet posts visible at the base of the spire.
    envelope(clusters[phase], plans[i], y0, upper, i, i === SECTIONS.length - 1);
  }
  clusters.forEach((skin, i) => finishSkin('c03-terraces-' + (i * 3 + 1), skin, [0, .39 + i * .145, 0]));

  const terraces: Geometry[] = [];
  const terraceFascias: Geometry[] = [];
  for (let i = 1; i < SECTIONS.length; i++) {
    const y = SECTIONS[i][0];
    const radius = roots[i - 1];
    // A slab covers the previous footprint; the adjoining upper wall crosses it.
    const plan = plans[i - 1];
    terraces.push(footprint(plan, y - .0031, .0042));
    // A slightly proud brushed-metal rim catches the sun along each exposed
    // terrace edge, instead of leaving the slab as a plain white plate.
    const cx = plan.reduce((sum, [x]) => sum + x, 0) / plan.length;
    const cz = plan.reduce((sum, [, z]) => sum + z, 0) / plan.length;
    const rim: Plan[] = plan.map(([x, z]) => [cx + (x - cx) * 1.008, cz + (z - cz) * 1.008]);
    terraceFascias.push(footprint(rim, y - .0043, .0049));
    const railNose = (yaw: number, previous: number) => {
      for (let k = -3; k < 3; k++) {
        const r = Math.min(radius * .41, previous * .33);
        const endpoint = (s: number): Point => [r * Math.sin(s * Math.PI / 6), y + .009,
          previous - r * (1 - Math.cos(s * Math.PI / 6))];
        terraces.push(bar(endpoint(k), endpoint(k + 1), .0013).rotateY(yaw),
          bar([endpoint(k)[0], y + .0009, endpoint(k)[2]], endpoint(k), .0013).rotateY(yaw));
      }
    };
    if (i < SPINE_START) {
      const [, prev0, prev1, prev2, prevAngle] = SECTIONS[i - 1];
      const [, l0, l1, l2, angle] = SECTIONS[i];
      if ((angle ?? 0) !== (prevAngle ?? 0)) continue;
      for (const [j, length] of [l0, l1, l2].entries()) {
        const previous = [prev0, prev1, prev2][j];
        if (previous - length < .014) continue;
        railNose(AZIMUTH + j * WING_ANGLE + (angle ?? 0), previous);
      }
    } else if (i === SPINE_START) {
      // The single-leaf tier uncovers all three short wing noses below it.
      const [, prev0, prev1, prev2] = SECTIONS[i - 1];
      for (const [j, previous] of [prev0, prev1, prev2].entries()) {
        if (previous > .014) railNose(AZIMUTH + j * WING_ANGLE, previous);
      }
    } else {
      const previous = SPINE_LENGTHS[i - 1 - SPINE_START];
      const length = SPINE_LENGTHS[i - SPINE_START];
      if (previous - length >= .006) railNose(SPINE_ANGLE, previous);
    }
  }
  add('c03-twenty-six-setback-slabs-and-railings', pale, terraces, 'facade', [0, .98, 0]);
  add('c03-setback-terrace-brushed-edge-fascias', stainless, terraceFascias, 'facade', [0, .98, 0]);

  const deckProfile = plans[19];
  const glassDeck: Geometry[] = [];
  for (const [i, p] of deckProfile.entries()) {
    const q = deckProfile[(i + 1) % deckProfile.length];
    glassDeck.push(bar([p[0] * 1.019, 5.554, p[1] * 1.019], [q[0] * 1.019, 5.554, q[1] * 1.019], .005, .0032));
  }
  add('c09-level-148-observation-edge', vision[0], glassDeck, 'facade', [0, 1.34, 0], 'glazing');
  const spire = lathe(SPIRE_PROFILE, 0, SPIRE_BASE, 0, 24);
  const braces: Geometry[] = [];
  for (let i = 0; i < 3; i++) {
    const a = AZIMUTH + i * WING_ANGLE;
    for (let y = 6.06; y < 6.529; y += .085) {
      braces.push(bar([-.020, y, .029], [.019, y + .071, .029], .0024).rotateY(a),
        bar([.020, y, .029], [-.019, y + .071, .029], .0024).rotateY(a));
    }
  }
  add('c08-steel-crown-bracing', stainless, braces, 'structure', [0, 2.20, 0]);
  // Twelve continuous panel ribs run over each drum of the spire. They follow
  // the taper from drum to drum, giving the mast the ribbed silver silhouette
  // of the reference photograph rather than a smooth conical needle.
  const spireRibs: Geometry[] = [];
  for (const [h0, h1, r0, r1] of SPIRE_SEGMENTS) {
    for (let k = 0; k < 12; k++) {
      const a = (k + .5) / 12 * TURN;
      const sx = Math.sin(a), sz = Math.cos(a);
      spireRibs.push(bar(
        [sx * (r0 + .0008), SPIRE_BASE + h0 + .001, sz * (r0 + .0008)],
        [sx * (r1 + .0008), SPIRE_BASE + h1 - .001, sz * (r1 + .0008)],
        .0011, .0014,
      ));
    }
  }
  add('c08-spire-twelve-ribbed-drums', stainless, spireRibs, 'crown', [0, 2.44, 0]);
  // Dark cladding joints at the mid-point of every drum read as the horizontal
  // seam rings of the telescoping mast.
  add('c08-spire-cladding-joint-bands', louver, SPIRE_JOINTS.map(([h, radius]) =>
    cylinder(radius + .0008, radius + .0008, .0022, 0, SPIRE_BASE + h - .0011, 0, 24)),
    'crown', [0, 2.44, 0], 'dark');
  add('c08-installed-pinnacle-and-collars', stainless, [spire,
    cylinder(.0128, .0128, .005, 0, 7.460, 0, 24), cylinder(.0111, .0111, .004, 0, 7.683, 0, 24),
    cylinder(.0098, .0098, .004, 0, 7.931, 0, 24), cylinder(.0081, .0081, .0035, 0, 8.154, 0, 24),
    cylinder(.0056, .0056, .0035, 0, 8.270, 0, 24)], 'crown', [0, 2.44, 0]);
  // The needle does not spring straight out of the roof: in the reference
  // photograph the telescoping mast rises from a wider, stepped crown drum
  // sitting on the last spine tier. Three welded rings step from 5.7 m down
  // to the 2.48 m mast, with dark joints between them.
  add('c08-spire-crown-stepped-pedestal', stainless, [
    cylinder(.0285, .0262, .009, 0, 7.339, 0, 24),
    cylinder(.0216, .0206, .013, 0, 7.348, 0, 24),
    cylinder(.0164, .0160, .014, 0, 7.361, 0, 24),
  ], 'crown', [0, 2.44, 0]);
  add('c08-spire-crown-pedestal-joints', louver, [
    cylinder(.0288, .0288, .0018, 0, 7.343, 0, 24),
    cylinder(.0219, .0219, .0016, 0, 7.3645, 0, 24),
  ], 'crown', [0, 2.44, 0], 'dark');
  const beacon = ctx.registerNightGlow(stone(ctx, 0xc76558, .27, .14), 0xff4334, 1.20, .10);
  add('c09-top-service-cap-and-light', beacon, [cylinder(.0056, .0046, .007, 0, 8.273, 0, 12)], 'crown', [0, 2.44, 0], 'accent');
}
