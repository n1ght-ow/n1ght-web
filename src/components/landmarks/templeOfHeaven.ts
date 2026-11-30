import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, lathe, relief, sphere, stone } from './architecturalGeometry';

const UNIT = 10.36 / 90.3;
const TAU = Math.PI * 2;
const ALTAR_TOP = 5.2 * UNIT;
const HALL_TOP = 36.8 * UNIT;
const STAIRS = 8;
const TREADS = 9;
type Batch = THREE.BufferGeometry[];

export function buildTempleOfHeaven(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xd0c4ac, .77, 0, 'masonry');
  const waist = stone(ctx, 0xbeb19a, .84, 0, 'masonry');
  const paving = stone(ctx, 0xaca599, .91, 0, 'masonry');
  const brick = stone(ctx, 0x8d8172, .90, 0, 'masonry');
  const red = stone(ctx, 0x8b2f22, .50, 0, 'lacquer');
  const darkWood = stone(ctx, 0x582a20, .68, 0, 'timber');
  const blue = stone(ctx, 0x102b51, .46, .02, 'glazedCeramic');
  const green = stone(ctx, 0x246155, .55, 0, 'lacquer');
  const paintedBlue = stone(ctx, 0x22467b, .53, 0, 'lacquer');
  const goldPaint = stone(ctx, 0xc2953d, .5, .28, 'lacquer');
  const gilding = stone(ctx, 0xdba840, .28, .92, 'gildedMetal');
  const add = (name: string, parts: Batch, mat: THREE.Material, layer: ArchLayer, lift = 0) => {
    const mesh = bunch(ctx, mat, parts, layer, [0, lift, 0]);
    if (mesh) mesh.name = `temple-of-heaven:${name}`;
    return mesh;
  };
  add('paving-apron', [cylinder(5.58, 5.58, .042, 0, -.042, 0, 128)], paving, 'foundation');

  const stairHalfWidth = (side: number) => side % 4 === 0 ? .40 : .29;
  for (const [i, diameter] of [90.3, 79.3, 68.2].entries()) {
    const r = diameter * UNIT / 2;
    const h = ALTAR_TOP / 3;
    const base = i * h;
    const top = base + h;
    const plinth = lathe([
      [r, 0], [r, .027], [r - .024, .036], [r - .061, .054],
      [r - .076, .074], [r - .076, .138], [r - .044, .157], [r - .017, .176],
      [r - .017, h], [.001, h],
    ], 0, base, 0, 192);
    add(`c01-platform-${i + 1}`, [plinth], marble, 'foundation', -.22 + i * .10);
    if (i === 2) {
      const south: [number, number][] = Array.from({ length: 65 }, (_, j) => {
        const theta = Math.PI * j / 64;
        return [(r - .08) * Math.cos(theta), (r - .08) * Math.sin(theta)];
      });
      add('c01-south-square-brick-paving', [footprint(south, top + .0005, .002)], brick, 'foundation', -.02);
    }

    const posts: Batch = [];
    const rails: Batch = [];
    const drains: Batch = [];
    const railR = r - .06;
    for (let side = 0; side < STAIRS; side++) {
      const start = side * TAU / STAIRS + Math.asin(stairHalfWidth(side) / railR);
      const end = (side + 1) * TAU / STAIRS - Math.asin(stairHalfWidth(side + 1) / railR);
      const bays = [6, 5, 4][i];
      const pitch = (end - start) / bays;
      for (let j = 0; j <= bays; j++) {
        const angle = start + j * pitch;
        const x = railR * Math.sin(angle);
        const z = railR * Math.cos(angle);
        posts.push(box(.047, .128, .046, 0, top + .064, railR).rotateY(angle));
        posts.push(lathe([[.026, 0], [.030, .011], [.021, .028], [[.016, .013, .010][i], .038]],
          x, top + .128, z, 10));
        const lip = [.019, .022, .027][i];
        drains.push(box(.034, .028, .142, 0, top - .046, r + .023).rotateY(angle));
        drains.push(relief([[-lip, 0], [lip, 0], [lip * .88, lip * 1.12], [0, lip * 1.45], [-lip * .74, lip]],
          .033).translate(0, top - .058, r + .080).rotateY(angle));
        if (j === bays) continue;
        const mid = angle + pitch / 2;
        const chord = railR * Math.cos(pitch / 2);
        const span = 2 * railR * Math.sin(pitch / 2);
        rails.push(
          box(span, .027, .039, 0, top + .014, chord).rotateY(mid),
          box(span - .018, .057, .026, 0, top + .055, chord).rotateY(mid),
          box(span, .023, .040, 0, top + .119, chord).rotateY(mid),
          box(.023, .050, .027, -span * .37, top + .095, chord).rotateY(mid),
          box(.023, .050, .027, span * .37, top + .095, chord).rotateY(mid),
        );
      }

      const yaw = side * TAU / STAIRS;
      const central = side % 4 === 0;
      const halfWidth = stairHalfWidth(side);
      const outer = r + .355;
      const inner = r - .035;
      const stride = (outer - inner) / TREADS;
      const treads: Batch = [];
      const steps = central ? [[-.25, .24], [.25, .24]] : [[0, .52]];
      for (const [x, width] of steps) {
        for (let k = 0; k < TREADS; k++) {
          const height = (k + 1) * h / TREADS;
          treads.push(box(width, height, stride + .002, x, base + height / 2, outer - (k + .5) * stride).rotateY(yaw));
        }
      }
      const trim: Batch = [];
      const edges = central ? [-halfWidth, -.113, .113, halfWidth] : [-halfWidth, halfWidth];
      for (const x of edges) {
        trim.push(bar([x, base + .025, outer], [x, top + .029, inner], .052, .050).rotateY(yaw));
        trim.push(bar([x, base + .105, outer], [x, top + .110, inner], .043, .035).rotateY(yaw));
        trim.push(box(.055, .13, .060, x, base + .065, outer).rotateY(yaw));
      }
      add(`c03-treads-${i + 1}-${side}`, treads, marble, 'foundation', -.22 + i * .1);
      add(`c03-stair-rail-${i + 1}-${side}`, trim, waist, 'foundation', -.22 + i * .1);
      if (central) add(`c03-danbi-${i + 1}-${side}`, [
        bar([0, base + .016, outer], [0, top - .01, inner], .207, .034).rotateY(yaw),
      ], waist, 'foundation', -.22 + i * .1);
    }
    add(`c02-posts-${i + 1}`, posts, marble, 'foundation', -.22 + i * .1);
    add(`c02-rails-${i + 1}`, rails, marble, 'foundation', -.22 + i * .1);
    add(`c02-drains-${i + 1}`, drains, waist, 'foundation', -.22 + i * .1);
  }

  const floor = ALTAR_TOP + .046;
  add('c01-hall-floor', [cylinder(1.54, 1.60, .047, 0, ALTAR_TOP, 0, 96)], marble, 'foundation');
  const roofHeights = [1.515, 2.175, 2.936];
  const hallR = 24.2 * UNIT / 2;
  const rings = [
    { count: 4, r: .53, width: 1.2 * UNIT / 2, h: 19.2 * UNIT, key: 'c04-longjing', lift: .77 },
    { count: 12, r: .91, width: .052, h: 1.38, key: 'c05-jinzhu', lift: .53 },
    { count: 12, r: hallR, width: .043, h: .736, key: 'c06-eave', lift: .33 },
  ];
  for (const ring of rings) {
    const columns: Batch = [];
    const shoes: Batch = [];
    for (let i = 0; i < ring.count; i++) {
      const a = (i + .5) * TAU / ring.count;
      const x = ring.r * Math.sin(a);
      const z = ring.r * Math.cos(a);
      shoes.push(cylinder(ring.width * 1.25, ring.width * 1.42, .041, x, floor, z, 16));
      columns.push(cylinder(ring.width * .94, ring.width, ring.h - .040, x, floor + .04, z, 20));
    }
    add(ring.key + '-column-bases', shoes, marble, 'structure', ring.lift);
    add(ring.key + '-columns', columns, red, 'structure', ring.lift);
  }

  const leaves: Batch = [];
  const frames: Batch = [];
  const muntins: Batch = [];
  const doorTrim: Batch = [];
  const stageY = floor + .036;
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const rotated = (w: number, h: number, d: number, x: number, y: number, r: number) =>
      box(w, h, d, x, y, r).rotateY(a);
    const z = 1.275;
    const width = .679;
    const leaf = width / 4;
    const door = i === 0 || i === 1 || i === 11 || i === 6;
    frames.push(rotated(width + .050, .035, .105, 0, stageY - .015, z));
    frames.push(rotated(width + .038, .044, .080, 0, stageY + .57, z));
    for (const x of [-width / 2, width / 2]) frames.push(rotated(.030, .576, .088, x, stageY + .275, z));
    if (!door) leaves.push(rotated(width, .267, .068, 0, stageY + .124, z));
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * leaf;
      // The three ceremonial bays are shown with an open central pair.
      if ((i === 0 || i === 1 || i === 11) && (j === 1 || j === 2)) continue;
      if (door) leaves.push(rotated(leaf - .01, .247, .053, x, stageY + .124, z));
      frames.push(rotated(.014, .301, .046, x - leaf * .43, stageY + .410, z),
        rotated(.014, .301, .046, x + leaf * .43, stageY + .410, z),
        rotated(leaf - .005, .026, .053, x, stageY + .259, z));
      for (const offset of [-.035, 0, .035]) muntins.push(rotated(.006, .274, .025, x + offset, stageY + .412, z));
      for (let row = 0; row < 5; row++) muntins.push(rotated(leaf * .79, .006, .025, x, stageY + .292 + row * .055, z));
      doorTrim.push(rotated(.013, .029, .008, x, stageY + .19, z + .029));
    }
  }
  add('c08-leaf-and-sill-panels', leaves, red, 'facade', .35);
  add('c08-door-frames-and-threshold', frames, red, 'facade', .35);
  add('c08-recessed-lattice', muntins, darkWood, 'facade', .35);
  add('c08-door-fittings', doorTrim, goldPaint, 'facade', .35);

  // The visible ceiling follows the three column rings. The human-scale
  // doorway now opens into timber structure instead of a continuous dark wall.
  const ceilings = [
    { inner: .885, outer: 1.44, y: 1.367 },
    { inner: .48, outer: .93, y: 2.009 },
    { inner: .26, outer: .54, y: 2.843 },
  ];
  for (const [i, ring] of ceilings.entries()) {
    const ceiling = lathe([[ring.inner, 0], [ring.outer, 0], [ring.outer, .044], [ring.inner, .044], [ring.inner, 0]],
      0, ring.y, 0, 48);
    add(`c07-ceiling-annulus-${i + 1}`, [ceiling], darkWood, 'structure', .42 + .33 * i);
  }
  add('c07-recessed-central-ceiling', [lathe([
    [.26, 0], [.22, .045], [.19, .063], [.14, .083], [.10, .094], [.001, .095],
  ], 0, 2.843, 0, 48)], paintedBlue, 'structure', 1.08);

  const radius = [32.72 * UNIT / 2, 1.55, 1.20];
  const roofTops = [2.021, 2.692, 3.925];
  const beamR = [1.405, 1.14, .878];
  for (let i = 0; i < 3; i++) {
    const eave = roofHeights[i];
    const r = radius[i];
    const lift = .59 + .44 * i;
    const br = beamR[i];
    const topR = i === 2 ? .085 : beamR[i + 1] + .02;
    const crownHeight = roofTops[i] - eave;
    const roofCurve = (t: number) => crownHeight * t ** (i === 2 ? 1.76 : 1.48) + .024 * (1 - t) ** 6;
    // Chinese glazed roofs turn upward at the rim before the concave field
    // climbs to the crown. A straight cone loses that unmistakable silhouette.
    const roofProfile: [number, number][] = [
      [br, -.11], [r - .050, -.050], [r - .015, -.031],
      [r + .014, -.006], [r + .024, .014], [r + .006, .029],
    ];
    for (let j = 0; j <= 24; j++) {
      const t = j / 24;
      const rim = j === 0 ? .003 : 0;
      roofProfile.push([THREE.MathUtils.lerp(r, topR, t) + rim, roofCurve(t) + rim]);
    }
    const shell = add(`c09-roof-shell-${i + 1}`, [lathe(roofProfile, 0, eave, 0, 144)], blue, 'crown', lift);
    if (shell) shell.receiveShadow = false;
    const tiles: Batch = [];
    const ends: Batch = [];
    const rafters: Batch = [];
    const radialRidges: Batch = [];
    const ridgeOrnaments: Batch = [];
    const count = Math.round(r * 75);
    for (let j = 0; j < count; j++) {
      const a = TAU * j / count;
      const point = (t: number) => {
        const p = THREE.MathUtils.lerp(r, topR, t);
        return new THREE.Vector3(p * Math.sin(a), eave + roofCurve(t) + .008 * (1 - t * .55), p * Math.cos(a));
      };
      const samples = Array.from({ length: 13 }, (_, k) => point(k / 12));
      const line = new THREE.CatmullRomCurve3(samples);
      tiles.push(new THREE.TubeGeometry(line, 12, .0044, 4));
      const tip = a + TAU / count / 2;
      ends.push(cylinder(.0105, .0105, .014, 0, 0, 0, 8).rotateX(Math.PI / 2)
        .translate(0, eave + .012, r).rotateY(a));
      ends.push(relief([[-.008, 0], [.008, 0], [0, -.017]], .009)
        .translate(0, eave + .009, r).rotateY(tip));
    }
    const ribs = add(`c09-rounded-tile-courses-${i + 1}`, tiles, blue, 'crown', lift);
    if (ribs) {
      ribs.castShadow = false;
      ribs.receiveShadow = false;
    }
    add(`c09-tile-ends-and-drips-${i + 1}`, ends, blue, 'crown', lift);
    const rafterCount = [96, 72, 60][i];
    for (let j = 0; j < rafterCount; j++) {
      const a = (j + .5) * TAU / rafterCount;
      const inner = br + .028;
      const outer = r - .042;
      rafters.push(bar(
        [inner * Math.sin(a), eave - .141, inner * Math.cos(a)],
        [outer * Math.sin(a), eave - .074, outer * Math.cos(a)],
        .0065, .0095,
      ));
    }
    const eaveRafters = add(`c10-painted-soffit-rafters-${i + 1}`, rafters, green, 'facade', lift - .04);
    if (eaveRafters) eaveRafters.userData.rafterCount = rafterCount;
    const ridgeCount = 12;
    for (let j = 0; j < ridgeCount; j++) {
      const a = j * TAU / ridgeCount;
      const point = (t: number): [number, number, number] => {
        const p = THREE.MathUtils.lerp(r, topR, t);
        return [
          p * Math.sin(a),
          eave + roofCurve(t) + .013 * (1 - t * .60),
          p * Math.cos(a),
        ];
      };
      for (let segment = 0; segment < 12; segment++) {
        radialRidges.push(bar(point(segment / 12), point((segment + 1) / 12),
          .0105 - segment * .00025, .013 - segment * .0003));
      }
      ridgeOrnaments.push(
        sphere(.017, (r - .012) * Math.sin(a), eave + .030, (r - .012) * Math.cos(a), 10, 7),
        bar(
          [(r - .025) * Math.sin(a), eave + .014, (r - .025) * Math.cos(a)],
          [(r + .015) * Math.sin(a), eave + .046, (r + .015) * Math.cos(a)],
          .011, .014,
        ),
      );
    }
    const ridgeMesh = add(`c09-radial-ridge-beams-${i + 1}`, radialRidges, blue, 'crown', lift);
    if (ridgeMesh) ridgeMesh.userData.ridgeCount = ridgeCount;
    const ornamentMesh = add(`c09-gilded-ridge-ends-${i + 1}`, ridgeOrnaments, gilding, 'crown', lift);
    if (ornamentMesh) ornamentMesh.userData.ridgeCount = ridgeCount;
    add(`c10-eave-red-fascia-${i + 1}`, [lathe([
      [r - .049, -.07], [r - .030, -.061], [r - .028, -.026], [r - .050, -.024],
    ], 0, eave, 0, 144)], red, 'facade', lift);
    const paintedFascia: Batch = [];
    const endsPerRing = Math.round(r * 66);
    for (let j = 0; j < endsPerRing; j++) {
      const a = TAU * j / endsPerRing;
      paintedFascia.push(box(.011, .010, .004, 0, eave - .043, r - .027).rotateY(a));
    }
    add(`c10-eave-gilt-fascia-${i + 1}`, paintedFascia, goldPaint, 'facade', lift);

    const beams: Batch = [];
    const brackets: Batch = [];
    const painted: Batch = [];
    const border: Batch = [];
    const start = i === 0 ? floor + .63 : roofTops[i - 1] - .012;
    const span = eave - start;
    const panels = [12, 24, 24][i];
    for (let j = 0; j < panels; j++) {
      const a = j * TAU / panels;
      const w = 2 * br * Math.tan(Math.PI / panels);
      const segment = (b: number, h: number, d: number, x: number, y: number, offset: number) =>
        box(b, h, d, x, y, br + offset).rotateY(a);
      beams.push(segment(w, span * .53, .096, 0, start + span * .266, -.009));
      painted.push(segment(w - .012, span * .34, .050, 0, start + span * .41, .052));
      for (const sx of [-1, 1]) {
        border.push(segment(w * .96, .013, .013, 0, start + span * (.41 + sx * .143), .083));
        border.push(segment(.009, span * .28, .015, sx * w * .45, start + span * .41, .084));
      }
      for (let k = -2; k <= 2; k++) {
        border.push(segment(.015, .021, .009, k * w / 8, start + span * .41, .083));
      }
    }
    const groups = [96, 72, 64][i];
    for (let j = 0; j < groups; j++) {
      const a = (j + .5) * TAU / groups;
      for (let k = 0; k < 4; k++) {
        const y = eave - .163 + k * .040;
        const out = br + .052 + k * .047;
        brackets.push(relief([[-.022, 0], [.022, 0], [.033, .017], [.033, .028],
          [-.033, .028], [-.033, .017]], .060).translate(0, y - .038, out - .031).rotateY(a));
        brackets.push(box(.082 + k * .009, .021, .038, 0, y, out + .015).rotateY(a));
        painted.push(box(.025, .024, .150 + k * .050, 0, y, out - .017).rotateY(a));
        painted.push(box(.065, .024, .038, 0, y + .015, out + .035).rotateY(a));
        border.push(box(.025, .009, .016, 0, y, out + .037).rotateY(a));
      }
    }
    add(`c07-timber-ring-beams-${i + 1}`, beams, red, 'facade', lift - .12);
    const bracketSets = add(`c10-bracket-blocks-and-arms-${i + 1}`, brackets, green, 'facade', lift - .08);
    if (bracketSets) bracketSets.userData.bracketSets = groups;
    add(`c10-painted-panels-and-brackets-${i + 1}`, painted, paintedBlue, 'facade', lift - .08);
    add(`c10-painted-borders-${i + 1}`, border, goldPaint, 'facade', lift - .08);
  }

  // The plaque is mounted on standoffs under the south-facing upper eave.
  const plaqueY = 2.774;
  const plaqueZ = .982;
  add('c11-plaque-mount', [
    box(.052, .038, .104, -.096, plaqueY + .142, plaqueZ - .038),
    box(.052, .038, .104, .096, plaqueY + .142, plaqueZ - .038),
  ], darkWood, 'facade', 1.48);
  add('c11-gilt-plaque-frame', [
    box(.238, .314, .036, 0, plaqueY, plaqueZ),
    box(.261, .032, .041, 0, plaqueY + .148, plaqueZ + .003),
    box(.246, .025, .041, 0, plaqueY - .153, plaqueZ + .003),
  ], gilding, 'facade', 1.48);
  const plaqueCarving: Batch = [];
  for (const side of [-1, 1]) {
    for (const [x, y, scale] of [
      [side * .111, plaqueY + .116, 1], [side * .111, plaqueY - .118, .82],
    ] as const) {
      plaqueCarving.push(
        sphere(.020 * scale, x, y, plaqueZ + .024, 9, 6).scale(1.25, .72, .58),
        bar([x - side * .014, y, plaqueZ + .018], [x - side * .044, y + .019, plaqueZ + .018],
          .007 * scale, .009 * scale),
        bar([x - side * .043, y + .018, plaqueZ + .018], [x - side * .053, y - .002, plaqueZ + .018],
          .006 * scale, .008 * scale),
      );
    }
  }
  add('c11-gilded-cloud-and-dragon-frame', plaqueCarving, gilding, 'facade', 1.48);
  add('c11-blue-plaque', [box(.177, .254, .026, 0, plaqueY, plaqueZ + .02)], paintedBlue, 'facade', 1.48);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 288;
    const ink = canvas.getContext('2d');
    if (ink) {
      ink.fillStyle = '#ddb660';
      ink.font = 'bold 70px KaiTi, STKaiti, SimSun, serif';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      for (const [i, character] of [...'祈年殿'].entries()) ink.fillText(character, 96, 55 + i * 86);
      const map = ctx.texture(new THREE.CanvasTexture(canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      const letters = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
      const plate = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(.168, .243)), ctx.mat(letters), {
        pos: [0, plaqueY, plaqueZ + .035], layer: 'facade', explode: [0, 1.48, 0], maquetteRole: 'accent',
      });
      plate.name = 'temple-of-heaven:c11-plaque-lettering';
    }
  }

  const base = roofTops[2] - .01;
  add('c12-blue-finial-socket', [lathe([[.106, 0], [.101, .031], [.084, .064], [.055, .091]],
    0, base, 0, 40)], blue, 'crown', 1.78);
  const lotus: Batch = [
    lathe([[.050, 0], [.056, .013], [.041, .028], [.038, .049], [.051, .061], [.036, .088]],
      0, base + .084, 0, 36),
  ];
  for (let i = 0; i < 12; i++) {
    lotus.push(sphere(.016, 0, base + .113, .037, 8, 6).scale(.74, 1, 1).rotateY(i * TAU / 12));
  }
  add('c12-lotus-and-neck', lotus, gilding, 'crown', 1.78);
  add('c12-gilt-copper-bulb', [
    lathe([[.037, 0], [.052, .026], [.066, .070], [.062, .101], [.043, .124], [.016, .135], [.001, .138]],
      0, HALL_TOP - .138, 0, 48),
  ], gilding, 'crown', 1.78);
}
