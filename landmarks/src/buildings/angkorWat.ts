import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  bar, box, bunch, cylinder, footprint, lathe, relief, stone, variation,
  type Plan, type Point,
} from '../engine/architecturalGeometry';

const METRE = 7.24 / 215;
const SIDES = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const BAKAN_CORNER = 24.5;
type Geometry = THREE.BufferGeometry;

function outerRoof(width: number, y: number, rise: number): Plan[] {
  return [[-width / 2, y], [-width * .465, y + rise * .26], [-width * .34, y + rise * .56],
    [-width * .16, y + rise * .86], [0, y + rise], [width * .16, y + rise * .86],
    [width * .34, y + rise * .56], [width * .465, y + rise * .26], [width / 2, y]];
}

// The inner face of the Khmer barrel vault is not a smooth curve: five stone
// courses project inward in steps and finish under a shallow capstone. These
// treads follow the same shoulder levels as the outer roof so the shell stays
// thin while the ceiling reads as corbelling from inside.
function corbelSoffit(width: number, y: number, rise: number): Plan[] {
  return [
    [-width * .5, y], [-width * .465, y],
    [-width * .465, y + rise * .26], [-width * .34, y + rise * .26],
    [-width * .34, y + rise * .56], [-width * .16, y + rise * .56],
    [-width * .16, y + rise * .86], [-width * .03, y + rise * .86], [0, y + rise],
    [width * .03, y + rise * .86], [width * .16, y + rise * .86],
    [width * .16, y + rise * .56], [width * .34, y + rise * .56],
    [width * .34, y + rise * .26], [width * .465, y + rise * .26],
    [width * .465, y], [width * .5, y],
  ];
}

function roofShell(width: number, y: number, rise: number, length: number, thickness = .40) {
  const outer = outerRoof(width, y, rise);
  return relief([...outer, ...corbelSoffit(width - 1.3 * thickness, y - thickness, rise - .18).reverse()], length);
}

function local(geometry: Geometry, angle: number, distance: number, offsetZ: number) {
  // Gallery components extend along local X and face out along local +Z.
  return geometry.translate(0, 0, distance).rotateY(angle).translate(0, 0, offsetZ);
}

// Proportional lotus-bud (Khmer "sprout") crown. The same eleven stations are
// stretched to the five tower heights so 51 m corner towers keep a 51 m tip.
const BUD_STATIONS: readonly Plan[] = [
  [1, 0], [1.12, .0808], [.98, .1923], [.82, .3327], [.64, .4712], [.46, .5962],
  [.30, .7019], [.18, .7885], [.08, .8692], [.011, .9327], [.001, 1],
];

function bud(collar: number, height: number): Plan[] {
  return BUD_STATIONS.map(([radius, t]) => [collar * radius, height * t] as Plan);
}

// Shallow silhouettes for the narrative frieze and the standing figures along
// the Bakan corridor. Kept as a single closed outline so each figure is one
// extruded relief instead of a pile of boxes.
function standingFigure(height: number): Plan[] {
  return [[-.21, 0], [.21, 0], [.23, .06], [.17, .22], [.24, .44], [.27, .60],
    [.18, .68], [.18, .78], [.21, .84], [.18, .93], [.09, 1], [0, .95], [-.09, 1],
    [-.18, .93], [-.21, .84], [-.18, .78], [-.18, .68], [-.27, .60], [-.24, .44],
    [-.17, .22], [-.23, .06]].map(([x, y]) => [x * height, y * height] as Plan);
}

export function buildAngkorWat(ctx: ArchitectureBuilderContext) {
  const sand = stone(ctx, 0x938572, .87, 0, 'sandstone');
  const dark = stone(ctx, 0x716655, .92, 0, 'sandstone');
  const inset = stone(ctx, 0x71644f, .91, 0, 'sandstone');
  const worn = stone(ctx, 0x9a896d, .91, 0, 'sandstone');
  const cap = stone(ctx, 0x938771, .91, 0, 'masonry');
  const soil = stone(ctx, 0x72765e, .96, 0, 'sandstone');
  const add = (id: string, mat: THREE.Material, parts: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point = [0, 6, 0]) => {
    const mesh = bunch(ctx, mat, parts.map((part) => part.scale(METRE, METRE, METRE)), layer,
      new THREE.Vector3(...lift).multiplyScalar(METRE).toArray());
    if (mesh) mesh.name = 'angkor-wat:' + id;
    return mesh;
  };

  // EFEO and INDELEC plans put Bakan east of the third-enclosure centre.
  const third = { x: 187, z: 215, centre: 15.5, floor: 3.2, ridge: 13.5, depth: 7.2 };
  const second = { x: 100, z: 115, centre: 6, floor: 9.2, ridge: 18.8, depth: 4.2 };
  const bakan = { x: 60, z: 60, centre: 0, floor: 20.2, ridge: 32, depth: 4.9 };
  add('c01-outer-ground', soil, [footprint([
    [-101, -98], [101, -98], [101, 128], [13, 128], [13, 154], [-13, 154], [-13, 128], [-101, 128],
  ], 0, .15)], 'foundation', [0, -3, 0]);

  for (const [id, plane, base] of [['c02', third, .15], ['c05', second, 3.2], ['c06', bakan, 9.2]] as const) {
    const height = plane.floor - base;
    const foundation = [
      box(plane.x, height - .32, plane.z, 0, base + (height - .32) / 2, plane.centre),
      box(plane.x + 1.0, .32, plane.z + 1.0, 0, plane.floor - .16, plane.centre),
    ];
    const bands: Geometry[] = [];
    const breaks = [.024, .12, .20, .40, .58, .76, .89, .96];
    for (const [index, fraction] of breaks.entries()) {
      const reach = height * (1 - fraction) * .46 + .25;
      const thick = index % 3 === 0 ? .30 : .19;
      const y = base + .16 + fraction * (height - .34);
      if (id === 'c06') {
        const gap = 2.62;
        const face = (extent: number, y0: number, h: number, output: Geometry[]) => {
          const limit = 30 + extent;
          const ends = [-limit, -BAKAN_CORNER - gap, -BAKAN_CORNER + gap, -gap, gap,
            BAKAN_CORNER - gap, BAKAN_CORNER + gap, limit];
          for (const a of SIDES) {
            for (let j = 0; j < ends.length; j += 2) {
              const left = ends[j];
              const right = ends[j + 1];
              output.push(footprint([[Math.max(-30, left), 30], [Math.min(30, right), 30],
                [right, limit], [left, limit]], y0, h).rotateY(a));
            }
          }
        };
        const bed = index === 0 ? base : base + .16 + breaks[index - 1] * (height - .34);
        face(reach, y - thick * .5, thick, bands);
        face(Math.max(.14, reach - .27), bed, y - bed, foundation);
      } else {
        bands.push(box(plane.x + reach * 2, thick, plane.z + reach * 2, 0, y, plane.centre));
      }
    }
    add(id + '-terrace', id === 'c02' ? worn : sand, foundation, 'foundation', [0, base * .36 - 2, 0]);
    add(id + '-mouldings', dark, bands, 'foundation', [0, base * .36 - 2, 0]);
  }

  const stairs = (bottom: number, top: number, width: number, run: number, n: number, offset: number) => {
    const geos: Geometry[] = [];
    const rise = (top - bottom) / n;
    const going = run / n;
    const profile: Plan[] = [[0, bottom], [run, bottom]];
    for (let j = 0; j < n; j++) {
      profile.push([run - j * going, bottom + (j + 1) * rise],
        [run - (j + 1) * going, bottom + (j + 1) * rise]);
    }
    geos.push(relief(profile, width).rotateY(-Math.PI / 2).translate(offset + width / 2, 0, -.18));
    for (const s of [-1, 1]) {
      const wall: Plan[] = [[0, bottom], [run, bottom], [run, bottom + .65], [0, top + .42]];
      geos.push(relief(wall, .64).rotateY(-Math.PI / 2).translate(offset + s * (width / 2 + .32) + .32, 0, -.18));
    }
    return geos;
  };

  const broadStations: readonly number[][] = [
    [-88.4, -26.4, 0, 26.4, 88.4], [-101, 0, 101],
    [-88.4, -26.4, 0, 26.4, 88.4], [-101, 0, 101],
  ];
  const sideDepth = (face: number, ring: typeof third) => (face % 2 ? ring.x : ring.z) / 2;
  const sideSpan = (face: number, ring: typeof third) => face % 2 ? ring.z : ring.x;
  for (const [side, angle] of SIDES.entries()) {
    const run = side === 0 ? 6.3 : 4.4;
    const thirdStairs = broadStations[side].flatMap((offset) => stairs(.15, third.floor, offset === 0 ? 7 : 4.6, run, 12, offset));
    const outerStairMesh = add('c04-outer-stairs-' + side, sand,
      thirdStairs.map((g) => local(g, angle, sideDepth(side, third), third.centre)), 'structure');
    if (outerStairMesh) outerStairMesh.userData.stairFlights = broadStations[side].length;
    const middleStairs = [-sideSpan(side, second) / 2 + 5, 0, sideSpan(side, second) / 2 - 5]
      .flatMap((x) => stairs(3.2, second.floor, x ? 3.7 : 5.4, 5.35, 20, x));
    const middleStairMesh = add('c05-middle-stairs-' + side, sand,
      middleStairs.map((g) => local(g, angle, sideDepth(side, second), second.centre)), 'structure');
    if (middleStairMesh) middleStairMesh.userData.stairFlights = 3;
    const slope = (side === 0 ? 50 : 70) * Math.PI / 180;
    const flights = (offsets: number[], run: number) => offsets.flatMap((x) =>
      stairs(second.floor, bakan.floor, x ? 3.65 : 4.4, run, 35, x)
        .map((g) => local(g, angle, 29.8, 0)));
    add('c07-bakan-corner-pair-' + side, sand, flights([-BAKAN_CORNER, BAKAN_CORNER], 11 / Math.tan(70 * Math.PI / 180)), 'structure', [0, 8, 0]);
    add('c07-bakan-axial-' + side, worn, flights([0], 11 / Math.tan(slope)), 'structure', [0, 8, 0]);
  }

  const spindle = (x: number, y: number, z: number, h: number) =>
    lathe([[.23, 0], [.21, .07 * h], [.155, .13 * h], [.26, .29 * h], [.17, .34 * h], [.225, .50 * h],
      [.17, .64 * h], [.26, .72 * h], [.16, .80 * h], [.22, .91 * h], [.21, h]], x, y, z, 8);

  const gallery = (id: string, ring: typeof third, level: number) => {
    const pillars: Geometry[] = [];
    const wall: Geometry[] = [];
    const panels: Geometry[] = [];
    const profiles: Geometry[] = [];
    const ribs: Geometry[] = [];
    const casings: Geometry[] = [];
    const figures: Geometry[] = [];
    const frieze: Geometry[] = [];
    const bays: Array<{ side: number; half: number; n: number }> = [];
    let windowCount = 0;
    let reliefBandLength = 0;
    let friezeCount = 0;
    let sillMetres = 0;
    let headMetres = 0;
    const eave = ring.floor + (ring.ridge - ring.floor) * .68;
    for (const [side, angle] of SIDES.entries()) {
      const transverse = side % 2 === 0;
      const span = sideSpan(side, ring);
      const dist = sideDepth(side, ring) - ring.depth / 2;
      const place = (g: Geometry) => local(g, angle, dist, ring.centre);
      const gate = level === 0 ? 8.5 : 5.7;
      const ends = level === 0 ? 6.4 : 5.4;
      const ranges: [number, number][] = [[-span / 2 + ends, -gate], [gate, span / 2 - ends]];
      for (const [half, [start, end]] of ranges.entries()) {
        const length = end - start;
        const middle = (start + end) / 2;
        const n = level === 0 && transverse
          ? ((side === 0 && half === 0) || (side === 2 && half === 1) ? 20 : 18)
          : Math.max(3, Math.round(length / (level === 0 ? 4.45 : 2.90)));
        const bay = length / (n + 1);
        const roomZ = -ring.depth * .39;
        const windowZ = level === 2 ? ring.depth * .10 : roomZ;
        windowCount += n;
        if (level === 0) bays.push({ side, half, n });
        profiles.push(place(roofShell(ring.depth, eave, ring.ridge - eave, length)
          .rotateY(Math.PI / 2).translate(start, 0, 0)));
        for (let t = start + 3.8; t < end - .35; t += 3.8) {
          profiles.push(place(roofShell(ring.depth + .11, eave, ring.ridge - eave + .07, .18, .10)
            .rotateY(Math.PI / 2).translate(t, 0, 0)));
        }
        // The stone ceiling between the facing walls is an open corbelled
        // vault. Keep only the architrave beams on the wall and pillar lines
        // so the stepped soffit of the roof shell stays visible from inside.
        const beamZ = level === 1
          ? [roomZ, ring.depth * .42]
          : level === 2
            ? [roomZ, windowZ, ring.depth * .36, ring.depth * .59]
            : [-ring.depth * .29, ring.depth * .36, ring.depth * .59];
        for (const z of beamZ) ribs.push(place(box(length, .32, .58, middle, eave - .08, z)));
        for (let index = 1; index <= n; index++) {
          const x = start + index * bay;
          const y = ring.floor;
          const h = eave - y;
          if (level !== 1) {
            for (const z of [ring.depth * .36, ring.depth * .59]) {
              const pierH = z > ring.depth * .5 ? h * .71 : h;
              pillars.push(place(box(.70, pierH, .77, x, y + pierH / 2, z)),
                place(box(.96, .36, .95, x, y + .22, z)),
                place(box(.99, .34, .92, x, y + pierH - .26, z)));
            }
          }
          const windowW = bay * .57;
          const sill = y + h * .22;
          const head = y + h * .75;
          // The Bakan has two parallel passages. Its balustered windows sit
          // in the outer wall of the inner passage, between the ambulatory's
          // solid relief wall and the open outer colonnade. The second
          // gallery's windows instead open in its inner wall.
          const mullionZ = windowZ - (level === 2 ? .10 : .27);
          if (level !== 0) {
            sillMetres = sill;
            headMetres = head;
          }
          if (level !== 0) {
            wall.push(place(box(bay - windowW, h, .63, x - bay / 2, y + h / 2, windowZ)),
              place(box(windowW, sill - y, .63, x, (y + sill) / 2, windowZ)),
              place(box(windowW, eave - head, .63, x, (eave + head) / 2, windowZ)));
          }
          for (let k = -2; k <= 2; k++) {
            pillars.push(place(spindle(x + k * windowW / 5.8, sill, mullionZ, head - sill)));
          }
          ribs.push(place(box(windowW + .26, .22, .82, x, sill, windowZ)),
            place(box(windowW + .3, .24, .88, x, head, windowZ)));
          if (level !== 0) {
            for (const s of [-1, 1]) {
              casings.push(place(box(.28, head - sill + .46, .86,
                x + s * (windowW / 2 + .14), (sill + head) / 2, windowZ)));
            }
            casings.push(place(box(windowW + .56, .13, .90, x, sill - .065, windowZ)),
              place(box(windowW + .56, .15, .92, x, head + .075, windowZ)));
            if (level === 2) {
              casings.push(place(relief(outerRoof(windowW * 1.34, head + .2, .62), .26)
                .translate(x, 0, windowZ + .31)));
            }
          }
          if (level === 2) {
            const fx = x - bay / 2;
            const fz = roomZ + .32;
            figures.push(place(box(.66, .18, .40, fx, ring.floor + .09, fz + .1)),
              place(relief(standingFigure(1.32 + .14 * variation(index * 31 + side * 7)), .16)
                .translate(fx, ring.floor + .18, fz)));
          }
        }
        // Solid inner wall behind the Bakan figures, now opposite the
        // relocated outer window wall.
        if (level === 2) {
          wall.push(place(box(length, eave - ring.floor, .63, middle, (eave + ring.floor) / 2, roomZ)));
        }
        if (level === 0) {
          const y = ring.floor;
          const sideDoor = Math.sign(middle) * 26.4;
          const stretches = transverse ? [[start, sideDoor - 2.05], [sideDoor + 2.05, end]] : [[start, end]];
          for (const [left, right] of stretches) {
            const midpoint = (left + right) / 2;
            const panelWidth = right - left;
            reliefBandLength += panelWidth;
            wall.push(place(box(panelWidth, eave - y, .61, midpoint, (eave + y) / 2, -ring.depth * .29)));
            panels.push(place(box(panelWidth, 2, .095, midpoint, y + 2.05, -ring.depth * .29 + .34)));
            ribs.push(place(box(panelWidth, .18, .25, midpoint, y + 1.04, -ring.depth * .29 + .44)),
              place(box(panelWidth, .20, .26, midpoint, y + 3.13, -ring.depth * .29 + .44)));
            // The 2 m relief bed is not blank stone: shallow silhouettes in
            // two registers suggest the narrative figures carved over 600 m.
            const bandFace = -ring.depth * .29 + .34 + .0475;
            for (let t = left + .95; t + 1.3 < right; t += 1.5) {
              const figureHeight = 1.32 + .16 * variation(friezeCount * 53 + side * 11);
              frieze.push(place(relief(standingFigure(figureHeight), .11).translate(t, y + 1.3, bandFace)));
              friezeCount++;
            }
          }
          // Thin stone half-vault above the secondary outer aisle.
          const z = ring.depth / 2;
          const section: Plan[] = [[z * .62, eave - .06], [z * .84, eave - .37], [z * 1.15, eave - .91],
            [z * 1.35, eave - 1.73], [z * 1.35, eave - 2.11], [z * 1.08, eave - 1.34],
            [z * .80, eave - .76], [z * .62, eave - .51]];
          profiles.push(place(relief(section, length).rotateY(-Math.PI / 2).translate(end, 0, 0)));
        }
        if (level === 1) wall.push(place(box(length, eave - ring.floor, .66, middle, (eave + ring.floor) / 2, ring.depth * .42)));
      }
    }
    const lift: Point = [0, 5.5 + level * 4, 0];
    const pillarMesh = add(id + '-pillars-and-balusters', sand, pillars, 'facade', lift);
    if (pillarMesh) {
      pillarMesh.userData.turnedBalustersPerWindow = 5;
      pillarMesh.userData.balusterWindowCount = windowCount;
      pillarMesh.userData.pillarBays = bays;
    }
    add(id + '-gallery-wall', worn, wall, 'structure', lift);
    add(id + '-stone-architrave', dark, ribs, 'facade', lift);
    add(id + '-roof-shell', cap, profiles, 'crown', lift);
    const panelMesh = add(id + '-two-metre-relief-bed', inset, panels, 'facade', lift);
    if (panelMesh && level === 0) {
      panelMesh.userData.reliefBandHeightMeters = 2;
      panelMesh.userData.reliefBandLengthMeters = reliefBandLength;
    }
    if (level !== 0) {
      const casingMesh = add(id + '-window-casings', worn, casings, 'facade', lift);
      if (casingMesh) {
        casingMesh.userData.windowCasingCount = windowCount;
        casingMesh.userData.pedimentCount = level === 2 ? windowCount : 0;
        casingMesh.userData.windowSillMeters = sillMetres;
        casingMesh.userData.windowHeadMeters = headMetres;
      }
    }
    if (level === 2) {
      const figureMesh = add(id + '-bakan-standing-figures', worn, figures, 'facade', lift);
      if (figureMesh) figureMesh.userData.figureCount = windowCount;
    }
    if (level === 0) {
      const friezeMesh = add(id + '-bas-relief-frieze', dark, frieze, 'facade', lift);
      if (friezeMesh) friezeMesh.userData.figureCount = friezeCount;
    }
  };
  gallery('c03-c12', third, 0);
  gallery('c05', second, 1);
  gallery('c06', bakan, 2);

  const gopura = (x: number, z: number, floor: number, peak: number, width: number,
    main = false, truncated = false) => {
    const parts: Geometry[] = [];
    const lintel = floor + (peak - floor) * .44;
    const door = width * .29;
    const stem = width * .39;
    for (const a of SIDES) {
      const turn = (g: Geometry) => g.rotateY(a).translate(x, 0, z);
      const frontZ = width * .49;
      parts.push(turn(box(stem, lintel - floor, frontZ, -(stem + door) / 2, (floor + lintel) / 2, frontZ * .75)),
        turn(box(stem, lintel - floor, frontZ, (stem + door) / 2, (floor + lintel) / 2, frontZ * .75)),
        turn(box(width * .95, .78, .93, 0, lintel, frontZ * 1.03)),
        turn(relief(outerRoof(width * .97, lintel + .2, (peak - lintel) * .55), .93).translate(0, 0, frontZ)));
      for (const s of [-1, 1]) {
        parts.push(turn(box(.40, lintel - floor + .07, .46, s * (door / 2 + .18), (floor + lintel) / 2, frontZ * 1.02)));
      }
    }
    const tiers = main ? 5 : 4;
    const finialH = Math.max(1.1, Math.min(width * .34, (peak - lintel) * .30));
    const tiersTop = truncated ? peak : peak - finialH;
    const tierH = (tiersTop - lintel) / tiers;
    for (let k = 0; k < tiers; k++) {
      const span = width * (.81 - k * .54 / tiers);
      const y = lintel + tierH * k;
      if (truncated && k === tiers - 1) {
        // INDELEC's "Second Gallery—Truncated Towers" and the surviving
        // Angkor Wat state records: the summit storey is broken, with only
        // offset remnants remaining. Keep the surveyed 30 m crest but do not
        // invent an intact lotus-bud finial on these ruined towers.
        parts.push(box(span * .92, tierH * .46, span * .93, x, y + tierH * .23, z),
          box(span * .58, tierH * .54, span * .86, x - span * .19, peak - tierH * .27, z),
          box(span * .25, tierH * .23, span * .52, x + span * .29, peak - tierH * .425, z + span * .13),
          box(span * .31, tierH * .31, span * .45, x + span * .27, peak - tierH * .155, z + span * .17));
        continue;
      }
      parts.push(box(span, tierH * .72, span, x, y + tierH / 2, z),
        box(span * 1.055, tierH * .19, span * 1.055, x, y + tierH * .89, z));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        parts.push(box(tierH * .42, tierH * .34, tierH * .42,
          x + sx * span * .49, y + tierH * .58, z + sz * span * .49));
      }
    }
    // Gopura and library towers end in the same Khmer lotus-bud finial as
    // the five sanctuary towers, not in a flat rectangular cap.
    if (!truncated) {
      const collar = width * .16;
      parts.push(lathe(bud(collar, finialH), x, tiersTop, z, 12));
      for (const [fraction, scale] of [[.2, 1.05], [.42, .86], [.62, .62], [.8, .34]] as const) {
        parts.push(cylinder(collar * scale, collar * scale, Math.max(.04, finialH * .035),
          x, tiersTop + finialH * fraction, z, 12));
      }
    }
    return parts;
  };

  type GopuraRecord = { kind: string; side: number; x: number; z: number; peak: number; width: number; tiers: number; truncated?: boolean };
  for (const [id, ring, corner, central] of [
    ['c02', third, 17.4, 24], ['c05', second, 30, 23.3], ['c06', bakan, 0, 33.5],
  ] as const) {
    const structures: Geometry[] = [];
    const records: GopuraRecord[] = [];
    for (const [side, a] of SIDES.entries()) {
      const dist = sideDepth(side, ring) - 3.7;
      const x = dist * Math.sin(a);
      const z = ring.centre + dist * Math.cos(a);
      const axialPeak = side === 0 ? central : Math.min(central, ring.ridge + 4);
      const axialWidth = id === 'c02' ? 14.3 : 8.5;
      structures.push(...gopura(x, z, ring.floor, axialPeak, axialWidth, side === 0));
      records.push({ kind: side === 0 ? 'axial-main' : 'axial', side, x, z, peak: axialPeak,
        width: axialWidth, tiers: side === 0 ? 5 : 4 });
      if (id === 'c02' && side % 2 === 0) {
        for (const offset of [-26.4, 26.4]) {
          structures.push(...gopura(offset, z, ring.floor, 18.8, 8.2));
          records.push({ kind: 'flanking', side, x: offset, z, peak: 18.8, width: 8.2, tiers: 4 });
        }
      }
    }
    if (corner) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = sx * (ring.x / 2 - 4.7);
        const cz = ring.centre + sz * (ring.z / 2 - 4.7);
        const cornerWidth = id === 'c02' ? 11.5 : 9.4;
        const truncated = id === 'c05';
        structures.push(...gopura(cx, cz, ring.floor, corner, cornerWidth, false, truncated));
        records.push({ kind: 'corner', side: -1, x: cx, z: cz, peak: corner, width: cornerWidth, tiers: 4, truncated });
      }
    }
    const gopuraMesh = add(id + '-gopuras-and-pavilions', sand, structures, 'structure', [0, ring.floor * .38 + 4, 0]);
    if (gopuraMesh) {
      gopuraMesh.userData.gopuraTowers = records;
      gopuraMesh.userData.finial = id === 'c05' ? 'lotus-bud-and-truncated-corners' : 'lotus-bud';
    }
  }

  const court: Geometry[] = [];
  const courtRoof: Geometry[] = [];
  for (const x of [-69, 69]) {
    const z = 94.4;
    // JSA 2005 p.451 §4.2: the bottom platform is about 41.5 m (E-W) × 25.5 m, the
    // two-tier foundation rises 2.1 m above the foundation masonry top, and the
    // surviving large ridge is about 10.3 m above that same datum.
    const libraryFloor = third.floor + 2.1;
    court.push(
      box(25.5, 1.05, 41.5, x, third.floor + .525, z),
      box(24.5, 1.05, 40.5, x, third.floor + 1.05 + .525, z), // upper foundation, 0.5 m inset (not surveyed)
      ...gopura(x, z, libraryFloor, third.floor + 10.3, 10.75, true));
    courtRoof.push(roofShell(8.1, 8.6, 4.4, 17.0).translate(x, 0, z - 8.5));
  }
  add('c10-libraries', sand, court, 'structure', [0, 5, 4]);
  add('c10-library-vaults', cap, courtRoof, 'crown', [0, 5, 4]);
  const cloister: Geometry[] = [];
  const cloisterRoof: Geometry[] = [];
  // Four cells below the crossing cloister remain open at the top.
  for (const x of [-18.5, 0, 18.5]) {
    for (const z of [67, 76, 85, 94, 103, 111]) cloister.push(box(.91, 5, .91, x, 5.76, z));
    cloisterRoof.push(roofShell(4.3, 8.24, 2.7, 49).translate(x, 0, 63));
  }
  for (const z of [66, 89, 111]) {
    for (const x of [-13, -8, -3, 3, 8, 13]) cloister.push(box(.84, 5, .84, x, 5.76, z));
    cloisterRoof.push(roofShell(4.6, 8.26, 2.75, 37).rotateY(Math.PI / 2).translate(-18.5, 0, z));
  }
  add('c11-crossing-cloister', worn, cloister, 'structure', [0, 5, 4]);
  add('c11-crossing-vaults', cap, cloisterRoof, 'crown', [0, 5, 4]);

  const c = BAKAN_CORNER;
  const crownLevels = [0, .10, .19, .28, .37, .46, .54, .62, .69, .75, .81, .86, .91, .95, 1];
  // The central tower stands 42 m above the Bakan courtyard floor (Willetts 2017 p.110),
  // not 44.8 m above it: 20.2 m Bakan top + 42 m = 62.2 m above surrounding ground.
  for (const [index, [x, z, peak, width]] of [[0, 0, 62.2, 15.5],
    [-c, -c, 51, 10.8], [c, -c, 51, 10.8], [-c, c, 51, 10.8], [c, c, 51, 10.8]].entries()) {
    const stem = bakan.floor + (index === 0 ? 1.8 : 1.0);
    const porch = gopura(x, z, stem, stem + (index === 0 ? 13 : 10), width, true);
    const plinth = box(width * 1.065, stem - bakan.floor, width * 1.065, x, (stem + bakan.floor) / 2, z);
    const upper: Geometry[] = [];
    const joints: Geometry[] = [];
    const cornerSpires: Geometry[] = [];
    const y0 = stem + (index === 0 ? 10.5 : 7.8);
    const budHeight = index === 0 ? 5.2 : 3.8;
    const crownTop = peak - budHeight;
    const profile = (t: number) => width * (.82 * Math.pow(1 - t, .79) + .045);
    const planAt = (size: number, inset: number): Plan[] => {
      const o = size / 2;
      const j = inset / 2;
      return [[-o, -j], [-j, -j], [-j, -o], [j, -o], [j, -j], [o, -j],
        [o, j], [j, j], [j, o], [-j, o], [-j, j], [-o, j]];
    };
    for (let k = 0; k < crownLevels.length - 1; k++) {
      const t0 = crownLevels[k];
      const t1 = crownLevels[k + 1];
      const y = y0 + (crownTop - y0) * t0;
      const h = (crownTop - y0) * (t1 - t0);
      const w = Math.max(.82, profile((t0 + t1) * .5));
      const insetW = w * .66;
      const outline = planAt(w, insetW);
      const course = (scale: number, cy: number, ch: number) =>
        footprint(outline.map(([px, pz]): Plan => [x + scale * px, z + scale * pz]), cy, ch);
      upper.push(course(.92, y + h * .08, h * .72),
        course(1.055, y + h * .78, h * .105),
        course(.84, y + h * .875, h * .125));
      joints.push(course(1.10, y + h * .08, h * .055),
        course(1.025, y + h * .63, h * .075),
        course(.80, y + h * .94, h * .045));
      const o = w / 2;
      for (const a of SIDES) {
        const face = (g: Geometry) => g.rotateY(a).translate(x, 0, z);
        if (k < 9) {
          const nicheW = Math.min(w * .27, 3.6);
          const archY = y + h * .16;
          const architect = outerRoof(nicheW * 2.1, archY, h * .50);
          joints.push(face(relief(architect, .26).translate(0, 0, o + .14)),
            face(box(nicheW, h * .35, .34, 0, y + h * .34, o + .10)));
          if (k < 6) {
            const figureX = nicheW * .24;
            joints.push(face(box(figureX, h * .23, .38, 0, y + h * .25, o + .19)));
          }
        }
        if ((k + index) % 3 === 0) {
          joints.push(face(box(Math.max(.34, w * .08), h * .22, .20, w * .29, y + h * .74, o + .08)));
        }
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = x + sx * o * .91;
          const pz = z + sz * (insetW / 2) * .91;
          const spireH = h * (.50 + .10 * variation(index * 103 + k * 17 + sx * 3 + sz));
          upper.push(cylinder(Math.max(.12, w * .012), Math.max(.09, w * .021), spireH,
            px, y + h * .44, pz, 6));
          cornerSpires.push(cylinder(Math.max(.06, w * .006), Math.max(.03, w * .010), h * .28,
            px, y + h * .76, pz, 6));
        }
      }
    }

    const budY = crownTop;
    const collar = width * .112;
    const budProfile = bud(collar, budHeight);
    // The bud collar (width * .112 = 1.74 m at the central tower) is wider than
    // the topmost stepped course (about 0.59 m half-width), so the whole
    // lotus-bud crown used to begin in mid-air above the summit. Add a short
    // solid lotus seat: its foot (.20 collar) sits inside the top course's
    // central square, and its top (1.06 collar) passes through the top face at
    // crownTop to receive the bud's bottom ring.
    const seatHeight = Math.max(.04, budHeight * .05);
    upper.push(cylinder(collar * .20, collar * 1.06, seatHeight, x, budY - seatHeight, z, 12));
    upper.push(lathe(budProfile, x, budY, z, 14));
    for (const [fraction, scale] of [[.12, 1.05], [.28, .88], [.44, .72], [.59, .54], [.73, .36], [.85, .19]]) {
      const radius = collar * scale;
      upper.push(cylinder(radius, radius, Math.max(.035, budHeight * .012),
        x, budY + budHeight * fraction, z, 14));
    }

    if (index === 0) {
      for (const side of [0, 1, 2, 3]) {
        const a = SIDES[side];
        const lintelY = stem + 5;
        if (side !== 1) {
          porch.push(box(width * .30, 4.94, .38, 0, stem + 2.49, width * .50).rotateY(a));
        }
        porch.push(box(width * .36, .41, 1.3, 0, lintelY, width * .51).rotateY(a));
      }
    }
    const lift: Point = [x * .13, 10, z * .13];
    const name = index ? 'c09-corner-' + index : 'c08-central';
    add(name + '-sanctuary-and-doorways', sand, [plinth, ...porch], 'structure', lift);
    const tower = add(name + '-stepped-tower', cap, upper, 'crown', lift);
    if (tower) {
      tower.userData.peakMeters = peak;
      tower.userData.tiers = crownLevels.length - 1;
      tower.userData.baseWidthMeters = width;
      tower.userData.budHeightMeters = budHeight;
    }
    add(name + '-pediments-and-joints', dark, joints, 'facade', lift);
    add(name + '-corner-acroteria', cap, cornerSpires, 'crown', lift);
  }

  const links: Geometry[] = [];
  for (const a of SIDES) {
    links.push(roofShell(5.3, 26.3, 3.5, 14).translate(0, 0, 10).rotateY(a));
    for (const z of [11, 14.5, 18, 21.5, 24]) for (const x of [-2.13, 2.13]) {
      links.push(box(.72, 6.15, .74, x, 23.275, z).rotateY(a));
    }
  }
  add('c06-axial-gallery', sand, links, 'structure', [0, 10, 0]);

  const way = [box(15, 1.48, 29.0, 0, .74, 138.5), box(20.5, .35, 7.8, 0, 1.68, 127.6),
    ...stairs(1.85, 3.2, 5.6, 2.6, 7, 0).map((g) => g.translate(0, 0, 123.1))];
  // The causeway balustrade is a naga body: a segmented rounded beam resting
  // on lathe-turned balusters, not a thin box rail on box posts.
  const nagaBody = (x: number) => {
    const parts: Geometry[] = [];
    const z0 = 126.5;
    const z1 = 152.45;
    const segment = (z1 - z0) / 20;
    for (let i = 0; i < 20; i++) {
      parts.push(new THREE.CylinderGeometry(.23, .245, segment + .02, 8).rotateX(Math.PI / 2)
        .translate(x, 2.44, z0 + i * segment + segment / 2));
    }
    for (let i = 1; i < 20; i++) {
      parts.push(new THREE.CylinderGeometry(.265, .265, .07, 8).rotateX(Math.PI / 2)
        .translate(x, 2.44, z0 + i * segment));
    }
    return parts;
  };
  let balusterCount = 0;
  for (const x of [-6.95, 6.95]) {
    way.push(...nagaBody(x), box(.92, .10, 25.9, x, 1.53, 139.45));
    for (let z = 126.9; z <= 151.5; z += 2.42) {
      way.push(box(.62, .12, .62, x, 1.54, z),
        lathe([[.21, 0], [.235, .05], [.19, .10], [.185, .16], [.26, .23], [.235, .29],
          [.175, .35], [.17, .40], [.235, .46], [.205, .52], [.19, .58]], x, 1.60, z, 8),
        box(.56, .10, .56, x, 2.23, z));
      balusterCount++;
    }
  }
  const wayMesh = add('c01-c13-causeway-and-balustrade', worn, way, 'foundation', [0, -.7, 2.2]);
  if (wayMesh) {
    wayMesh.userData.balusterCount = balusterCount;
    wayMesh.userData.nagaBodySegments = 40;
    wayMesh.userData.causewayWidthMeters = 15;
  }
  const paving: Geometry[] = [];
  let pavingJointCount = 0;
  for (let z = 131.9; z < 152.4; z += 2.55) {
    paving.push(box(13.9, .018, .055, 0, 1.487, z));
    pavingJointCount++;
  }
  for (const x of [-4.62, -2.31, 0, 2.31, 4.62]) {
    paving.push(box(.055, .018, 20.6, x, 1.487, 142.0));
    pavingJointCount++;
  }
  const pavingMesh = add('c01-c13-causeway-paving-joints', dark, paving, 'foundation', [0, -.7, 2.2]);
  if (pavingMesh) pavingMesh.userData.jointCount = pavingJointCount;
  const join: Geometry[] = [];
  for (const x of [-7.1, 7.1]) {
    join.push(bar([x, 2.16, 150.4], [x, 2.94, 152.6], .45));
    for (let n = -3; n <= 3; n++) {
      join.push(bar([x, 2.57, 152.25], [x + n * .22, 3.22 - .09 * Math.abs(n), 152.77], .20));
    }
  }
  const nagaMesh = add('c13-naga-terminals', sand, join, 'facade', [0, 3, 4]);
  if (nagaMesh) {
    nagaMesh.userData.terminalCount = 2;
    nagaMesh.userData.headsPerTerminal = 7;
  }
}
