import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, frameWithHole, lathe, loftPlans, pbrMat, relief, sphere, stone, variation, type Plan, type Point } from '../engine/architecturalGeometry';

const platformY = .30;
const qibla = 2.27;
const hallBack = qibla - 2.60;
const roofY = 1.12;
const hallHalf = 2.50;
const courtBack = hallBack - 2.15;

function rect(left: number, bottom: number, right: number, top: number): Plan[] {
  return [[left, bottom], [right, bottom], [right, top], [left, top]];
}

function roundedRect(width: number, depth: number, radius: number): Plan[] {
  const w = width / 2;
  const d = depth / 2;
  const corners: Plan[] = [[w - radius, d - radius], [-w + radius, d - radius],
    [-w + radius, -d + radius], [w - radius, -d + radius]];
  return corners.flatMap(([x, z], index) => Array.from({length: 5}, (_, vertex): Plan => {
    const theta = (index + vertex / 4) * Math.PI / 2;
    return [x + Math.cos(theta) * radius, z + Math.sin(theta) * radius];
  }));
}

// A vertical slot with rounded top and bottom, as seen in the south-wall
// openings of the 2021 reference. The old plain rectangles read as modern
// punched slots, not hand-shaped earthen apertures.
function pill(width: number, bottom: number, top: number): Plan[] {
  const r = width / 2;
  const pts: Plan[] = [];
  for (let i = 0; i <= 4; i++) {
    const a = Math.PI + (i / 4) * Math.PI;
    pts.push([Math.cos(a) * r, bottom + r + Math.sin(a) * r]);
  }
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * Math.PI;
    pts.push([Math.cos(a) * r, top - r + Math.sin(a) * r]);
  }
  return pts;
}

// Djenné's parapet pinnacles are blunt, bulging earth bullets, not needles.
// The 2021 close-up (ref-buttress-cap) shows a broad ovate head with a
// rounded, almost tangent crown. The old power-law cone closed too fast and
// read as a sharp picket from every panorama; a half-ellipse profile keeps
// the shoulder full and lets the tip round over.
function mudBullet(radius: number, rise: number, x: number, y: number, z: number, segments = 16) {
  const profile: Plan[] = Array.from({ length: 10 }, (_, index) => {
    const theta = (index / 9) * Math.PI / 2;
    return [Math.max(.0008, radius * Math.cos(theta)), rise * Math.sin(theta)];
  });
  return lathe(profile, x, y, z, segments);
}

// Hand-trowelled mud never has a machined arris. These small bevels round
// the wall openings, the parapet crest and the fresh repair smears without
// adding a new material or editing the shared geometry helpers.
function bevelRelief(points: Plan[], depth: number, bevel: number, thickness = bevel) {
  const outline = new THREE.Shape();
  points.forEach(([x, y], index) => {
    if (index) outline.lineTo(x, y);
    else outline.moveTo(x, y);
  });
  outline.closePath();
  return new THREE.ExtrudeGeometry(outline, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: thickness,
  });
}

// An irregular, lobed mud patch: the visible trace of the annual replaster
// (S01/S03/S06; 2021 photo shows lighter, roughly trowelled fields). Sizes
// and positions are photo estimates, not surveyed.
function mudPatch(cx: number, cy: number, w: number, h: number, seed: number, angle = 0): Plan[] {
  const n = 14;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return Array.from({ length: n }, (_, index) => {
    const a = (index / n) * Math.PI * 2;
    const wobble = .80 + .26 * variation(seed * 17 + index);
    const px = Math.cos(a) * w * .5 * wobble;
    const py = Math.sin(a) * h * .5 * wobble;
    return [cx + px * c - py * s, cy + px * s + py * c];
  });
}

// Parapet crest that sags in a shallow catenary between buttress pinnacles.
// In the reference the wall never runs flat between the cones.
function scallopedCrest(stops: number[], left: number, right: number, low: number, high: number, depth: number) {
  const sample = 7;
  const xs: number[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    for (let j = 0; j < sample; j++) xs.push(a + (b - a) * (j / sample));
  }
  xs.push(stops[stops.length - 1]);
  const topAt = (x: number) => {
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (x >= a && x <= b) {
        const t = (x - a) / (b - a);
        return low + (high - low) * Math.pow(Math.abs(Math.cos(Math.PI * t)), 1.35);
      }
    }
    return low;
  };
  const outline: Plan[] = [[left, low - .045], [right, low - .045]];
  for (let i = xs.length - 1; i >= 0; i--) outline.push([xs[i], topAt(xs[i])]);
  return bevelRelief(outline, depth, .006).translate(0, 0, -depth + .004);
}

function body(w: number, d: number, topW: number, topD: number, bottom: number, top: number, x: number, z: number) {
  const start = roundedRect(w, d, Math.min(.09, w * .24, d * .24));
  const end = roundedRect(topW, topD, Math.min(.078, topW * .24, topD * .24));
  return [loftPlans(start, end, bottom, top).translate(x, 0, z),
    footprint(end, top - .017, .019).translate(x, 0, z)];
}

function pointedArch(width: number, bottom: number, top: number, rise: number): Plan[] {
  return [[-width / 2, bottom], [width / 2, bottom],
    ...Array.from({ length: 17 }, (_, index): Plan => {
      const fraction = index / 8 - 1;
      return [-fraction * width / 2, top - rise * (1 - Math.sqrt(1 - Math.abs(fraction)))];
    })];
}

function taperedWall(geometry: THREE.BufferGeometry, face: number, yaw: number, x = 0, z = 0) {
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    positions.setZ(i, positions.getZ(i) + face - (positions.getY(i) - platformY) * .079);
  }
  geometry.computeVertexNormals();
  return geometry.rotateY(yaw).translate(x, 0, z);
}

// One earthen wall panel with several openings: the 2007 east elevation shows
// a small square vent under the crest plus one or two tall slit windows in
// each bay. The shared helper only supports a single hole.
function frameWithHoles(outer: Plan[], holes: Plan[][], depth: number) {
  const outline = new THREE.Shape();
  outer.forEach(([x, y], index) => {
    if (index) outline.lineTo(x, y);
    else outline.moveTo(x, y);
  });
  outline.closePath();
  for (const hole of holes) {
    const path = new THREE.Path();
    hole.forEach(([x, y], index) => {
      if (index) path.lineTo(x, y);
      else path.moveTo(x, y);
    });
    path.closePath();
    outline.holes.push(path);
  }
  return new THREE.ExtrudeGeometry(outline, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: .006,
    bevelThickness: .006,
  });
}

// Follow the batter of a tower front: the loft's depth shrinks linearly from
// the platform to the shoulder, so a flat door panel would sink into the wall.
function battered(geometry: THREE.BufferGeometry, face: number, slope: number) {
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    positions.setZ(i, positions.getZ(i) + face - (positions.getY(i) - platformY) * slope);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildGreatMosqueDjenne(ctx: ArchitectureBuilderContext) {
  // The hand-trowelled banco is much coarser than the shared plaster
  // preset. Push the local plaster profile's spatial frequency and bump
  // strength so raking light catches the granular mud skin seen in the
  // 2021 photo, without editing the shared material/shader files.
  const adobe = pbrMat(ctx, { color: 0xa97c4e, roughness: .95, surface: 'plaster', scale: 15.5, bumpStrength: .0095 });
  const roundedAdobe = pbrMat(ctx, { color: 0xb48758, roughness: .93, surface: 'plaster', scale: 13.5, bumpStrength: .008 });
  const compactEarth = stone(ctx, 0x927356, .96, 0, 'sandstone');
  const darkEarth = stone(ctx, 0x765338, .96, 0, 'plaster');
  const timber = stone(ctx, 0x7d674f, .92, 0, 'timber');
  const clay = stone(ctx, 0xa1754d, .87, 0, 'masonry');
  const eggshell = stone(ctx, 0xe5d8b9, .56, 0, 'plaster');
  const fabric = stone(ctx, 0x756b52, .97, 0, 'timber');
  const doorRed = pbrMat(ctx, { color: 0x76382a, roughness: .78, surface: 'timber', scale: 10, bumpStrength: .004 });
  const doorLattice = pbrMat(ctx, { color: 0x975043, roughness: .82, surface: 'timber', scale: 10, bumpStrength: .004 });
  const doorGap = pbrMat(ctx, { color: 0x2e211a, roughness: .98, surface: 'timber' });
  const doorStud = pbrMat(ctx, { color: 0x392d24, roughness: .58, metalness: .3, surface: 'wroughtIron' });
  const baseLift: Point = [0, -.24, 0];
  const wallLift: Point = [0, .23, 0];
  const hallLift: Point = [-.26, .14, -.20];
  const roofLift: Point = [0, 1.2, -.24];
  const towerLift: Point = [0, .49, .50];
  const add = (id: string, mat: THREE.Material, geos: THREE.BufferGeometry[], layer: ArchLayer, lift: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, geos, layer, lift, appearance);
    if (mesh) mesh.name = 'great-mosque-djenne:' + id;
    return mesh;
  };
  // 10 m per unit. +Z faces the market and +X points north.
  const courtYard: Plan[] = [[-3.75, -3.72], [3.25, -3.75], [3.43, -2.38], [3.73, -.38],
    [3.75, 3.70], [-3.44, 3.75], [-3.52, 1.11]];
  const upperYard = courtYard.map(([x, z]): Plan => [x * .986, z * .986]);
  add('c01-banco-platform-and-market-cut', compactEarth, [
    footprint(courtYard.map(([x, z]): Plan => [x * 1.045, z * 1.045]), 0, .04),
    loftPlans(courtYard, upperYard, .034, platformY), footprint(upperYard, platformY - .022, .0225),
  ], 'foundation', baseLift);
  // A01 p.24: four corner pinnacles, roughly one person tall, stand on the
  // earth platform at its four outer corners. Bases are in from the corners.
  const platformCornerPinnacles: THREE.BufferGeometry[] = [];
  for (const [x, z, radius, rise] of [
    [-3.657, -3.628, .055, .165], [3.164, -3.657, .056, .160],
    [3.657, 3.608, .055, .168], [-3.352, 3.657, .056, .162],
  ]) {
    platformCornerPinnacles.push(mudBullet(radius, rise, x, platformY - .004, z, 14));
  }
  add('c01-platform-corner-pinnacles', roundedAdobe, platformCornerPinnacles, 'crown', baseLift);

  const stairs: THREE.BufferGeometry[] = [];
  const stairBeads: THREE.BufferGeometry[] = [];
  for (const [x, z, yaw, width] of [
    [-.05, 3.70, 0, .46], [-3.47, 1.36, -Math.PI / 2, .57], [3.64, 1.43, Math.PI / 2, .53],
    [3.47, -.93, Math.PI / 2, .43], [-3.38, -3.70, Math.PI, .32], [-.40, -3.68, Math.PI, .36],
  ]) {
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    for (let index = 0; index < 15; index++) {
      const height = .036 + .264 * (index + 1) / 15;
      stairs.push(place(box(width, height, .039, 0, height / 2, .454 - index * .031)));
    }
    for (const side of [-1, 1]) {
      stairBeads.push(place(relief([[0, .044], [.49, .044], [.49, .075], [0, .39]], .055)
        .rotateY(-Math.PI / 2).translate(side * (width / 2 + .021), 0, 0)));
      // A01 p.24: the corner points of the stairs also carry mud pinnacles (not balls).
      stairBeads.push(place(mudBullet(.052, .13, side * (width / 2 + .024), .30, .034, 12)));
    }
  }
  add('c08-six-stair-runs-treads', roundedAdobe, stairs, 'structure', baseLift);
  add('c08-stair-cheeks-and-bollards', adobe, stairBeads, 'structure', baseLift);

  const torons: THREE.BufferGeometry[] = [];
  const parapetCaps: THREE.BufferGeometry[] = [];
  const pilasters: THREE.BufferGeometry[] = [];
  const roofSpouts: THREE.BufferGeometry[] = [];
  const parapetCrests: THREE.BufferGeometry[] = [];
  const buttress = (x: number, z: number, yaw: number, height: number, width: number, id: number) => {
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    pilasters.push(...body(width * 1.1, .232, width * .78, .146, platformY, height, 0, .051).map(place));
    // A short mud collar widens the pilaster head up into the bullet base so
    // the cap keeps its full blunt silhouette while actually seating on the wall.
    pilasters.push(place(cylinder(width * .33, width * .65, .055, 0, height - .02, .051, 12)));
    // The mud parapet pinnacles are large, blunt earth bullets: measured
    // against the 2021 reference they bulge past the buttress head and rise
    // roughly 2.5-3x their base radius. The old needle caps under-read badly.
    const capBase = width * .62;
    const capRise = .24 + .024 * variation(id);
    parapetCaps.push(place(mudBullet(capBase, capRise, 0, height - .008, .049, 16)));
    for (let row = 0; row < 4; row++) {
      const y = .69 + row * .107 + .022 * variation(id * 13 + row);
      if (y > height) continue;
      const ox = -.022 + .044 * variation(id + row);
      torons.push(place(bar([ox, y + .004, .083], [ox + .005, y + .012, .196], .018, .022)));
    }
  };
  const sidePilaster = (x: number, z: number, yaw: number, width: number, id: number) => {
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    const top = roofY + .105;
    pilasters.push(...body(width * 1.18, .18, width * .83, .126, platformY, top, 0, .065).map(place));
    pilasters.push(place(cylinder(width * .33, width * .65, .055, 0, top - .02, .065, 12)));
    parapetCaps.push(place(mudBullet(width * .62, .225 + .022 * variation(id), 0, top - .008, .046, 16)));
    for (const row of [0, 1, 2, 3]) {
      const y = top - .055 - row * .112;
      const ox = -.012 + .024 * variation(id * 5 + row);
      torons.push(place(bar([ox, y, .072], [ox + .004, y + .006, .173], .018, .021)));
    }
  };
  const vents: THREE.BufferGeometry[] = [];
  const slitVoidsLow: THREE.BufferGeometry[] = [];
  const slitVoidsHigh: THREE.BufferGeometry[] = [];
  const qiblaWalls: THREE.BufferGeometry[] = [];
  const nicheReveals: THREE.BufferGeometry[] = [];
  const eastButtresses = [-2.34, -2.17, -1.99, -1.80, -1.64, -.99, -.80, -.61, -.44,
    .44, .61, .80, .99, 1.64, 1.80, 1.99, 2.17, 2.34];
  // The east elevation is a run of pierced wall panels between the 18
  // buttresses. The old per-bay openings sat on the buttress axes and were
  // completely hidden; the 2007/2021 photos show the square top vents and the
  // tall slit windows in the clear panel between each pair of pinnacles.
  const eastStops = [-2.495, ...eastButtresses, 2.495];
  const crestLow = 1.158;
  const crestHigh = 1.264;
  const crestGroups: number[][] = [];
  let crestGroup: number[] = [eastStops[0]];
  for (let i = 0; i < eastStops.length - 1; i++) {
    const a = eastStops[i];
    const b = eastStops[i + 1];
    const span = b - a;
    const cx = (a + b) / 2;
    const half = span / 2;
    if (span > .3) {
      // Tower bay: only the tall pointed arch of the mihrab pierces the wall.
      const opening = pointedArch(.143, platformY + .014, .655, .103);
      qiblaWalls.push(taperedWall(frameWithHole(rect(-half, platformY, half, crestLow), opening, .10)
        .translate(cx, 0, -.10), qibla, 0));
      nicheReveals.push(taperedWall(frameWithHole(rect(-.112, platformY, .112, .70), opening, .12)
        .translate(cx, 0, .002), qibla, 0));
      if (crestGroup.length > 1) crestGroups.push(crestGroup);
      crestGroup = [b];
      continue;
    }
    if (i === 0 || i === eastStops.length - 2) {
      // The corner gaps are almost completely swallowed by the larger corner
      // buttress, so they stay as plain wall.
      qiblaWalls.push(taperedWall(relief(rect(-half, platformY, half, crestLow), .1)
        .translate(cx, 0, -.10), qibla, 0));
      crestGroup.push(b);
      continue;
    }
    const topVent = rect(-.021, 1.036, .021, 1.092);
    const lowerSlit = pill(.052, .548, .668);
    const holes: Plan[][] = [topVent, lowerSlit];
    if (i % 2 === 1) holes.push(pill(.046, .704, .842));
    qiblaWalls.push(taperedWall(frameWithHoles(rect(-half, platformY, half, crestLow), holes, .088)
      .translate(cx, 0, -.10), qibla, 0));
    vents.push(box(.036, .050, .012, cx, 1.064, qibla - .1 - (1.064 - platformY) * .079 - .011));
    slitVoidsLow.push(box(.046, .112, .012, cx, .608, qibla - .1 - (.608 - platformY) * .079 - .011));
    if (i % 2 === 1) {
      slitVoidsHigh.push(box(.040, .130, .012, cx, .773, qibla - .1 - (.773 - platformY) * .079 - .011));
    }
    crestGroup.push(b);
  }
  if (crestGroup.length > 1) crestGroups.push(crestGroup);
  for (const stops of crestGroups) {
    parapetCrests.push(taperedWall(
      scallopedCrest(stops, stops[0], stops[stops.length - 1], crestLow, crestHigh, .115), qibla, 0));
  }
  for (const [index, x] of eastButtresses.entries()) {
    buttress(x, qibla - .02, 0, roofY + .076 + .018 * variation(index), .135, index);
  }
  buttress(-2.495, qibla, -.21, roofY + .19, .201, 18);
  buttress(2.495, qibla, .21, roofY + .19, .201, 19);
  for (let row = 0; row < 6; row++) {
    const y = .58 + row * .092;
    if (y > roofY - .03) continue;
    const face = qibla - (y - platformY) * .079;
    // Rows below the tower arch crown cross the three mihrab/tower
    // openings; put those teeth on the jamb ring instead of inside the void.
    const archHalf = y >= .655 ? 0 : y <= .552 ? .0715 : .0715 * (1 - (1 - (.655 - y) / .103) ** 2);
    for (let index = 0; index < 25; index++) {
      let x = -2.39 + index * (4.78 / 24);
      for (const towerX of [-1.31, 0, 1.31]) {
        if (archHalf > 0 && Math.abs(x - towerX) < archHalf + .004) {
          x = towerX + (x >= towerX ? 1 : -1) * (archHalf + .016);
        }
      }
      const reach = .056 + .013 * variation(row * 43 + index);
      torons.push(bar([x, y, face - .022], [x - .004, y + .002, face + reach], .021, .019));
    }
  }
  // Visible fresh mud: a handful of shallow, irregular replaster smears on
  // the clear lower wall panels (below the slit row) and in the gap between
  // the upper slits and the top vents. They follow the same batter as the
  // wall and are deliberately kept away from every opening.
  const wallRepairs: THREE.BufferGeometry[] = [];
  for (const [stopIndex, cy, h] of [
    [2, .402, .105], [4, .474, .090], [6, .410, .112], [8, .492, .075],
    [11, .432, .100], [12, .486, .080], [15, .408, .100], [17, .472, .086],
    [3, .938, .072], [7, .940, .062], [10, .930, .068], [16, .935, .062],
  ] as Array<[number, number, number]>) {
    const bayLeft = eastStops[stopIndex];
    const bayRight = eastStops[stopIndex + 1];
    const cx = (bayLeft + bayRight) / 2;
    const w = (bayRight - bayLeft) * .74;
    const patch = bevelRelief(
      mudPatch(cx, cy, w, h, stopIndex + 5, stopIndex % 2 ? .10 : -.10),
      .001, .007, .001);
    wallRepairs.push(taperedWall(patch, qibla - .003, 0));
  }
  add('c03-1m-east-wall-with-vents', adobe, qiblaWalls, 'structure', wallLift);
  add('c03-qibla-top-vent-voids', darkEarth, vents, 'facade', wallLift, 'recess');
  add('c03-qibla-lower-slit-voids', darkEarth, slitVoidsLow, 'facade', wallLift, 'recess');
  add('c03-qibla-upper-slit-voids', darkEarth, slitVoidsHigh, 'facade', wallLift, 'recess');
  add('c03-qibla-scalloped-parapet-crest', roundedAdobe, parapetCrests, 'crown', wallLift);
  add('c04-three-interior-mihrab-recesses', roundedAdobe, nicheReveals, 'structure', wallLift);
  add('c13-east-qibla-fresh-mud-repairs', roundedAdobe, wallRepairs, 'facade', wallLift);

  const towers: THREE.BufferGeometry[] = [];
  const crown: THREE.BufferGeometry[] = [];
  const eggs: THREE.BufferGeometry[] = [];
  const towerVents: THREE.BufferGeometry[] = [];
  const towerDoors: THREE.BufferGeometry[] = [];
  const towerDoorFrames: THREE.BufferGeometry[] = [];
  const towerDoorScreens: THREE.BufferGeometry[] = [];
  const towerDoorStuds: THREE.BufferGeometry[] = [];
  const towerDoorVoids: THREE.BufferGeometry[] = [];
  const towerDoorSteps: THREE.BufferGeometry[] = [];
  const towerRepairs: THREE.BufferGeometry[] = [];
  for (const [index, x, height, width] of [[0, -1.31, 1.73, .79], [1, 0, 1.90, .94], [2, 1.31, 1.757, .81]]) {
    const z = qibla + .025;
    const shoulder = height - .41;
    const levels = [platformY, .69, .84, shoulder];
    const sections = levels.map((y) => {
      const fraction = (y - platformY) / (shoulder - platformY);
      const plan = roundedRect(width * (1 - .25 * fraction), .73 - .16 * fraction, .078);
      return plan.map(([px, pz]): Plan => [x + px, y <= .69 ? Math.max(z + pz, qibla + .11) : z + pz]);
    });
    for (let level = 1; level < levels.length; level++) {
      towers.push(loftPlans(sections[level - 1], sections[level], levels[level - 1], levels[level]));
    }
    towers.push(footprint(sections[3], shoulder - .018, .018),
      ...body(width * .74, .56, width * .60, .39, shoulder - .014, shoulder + .18, x, z - .018));
    const tip = shoulder + .18;
    crown.push(lathe([[.102, 0], [.095, .043], [.074, .097], [.053, .154], [.028, .204], [.010, .214]],
      x, tip - .006, z - .018, 14));
    eggs.push(sphere(.025, 0, 0, 0, 12, 8).scale(.88, 1.33, .88).translate(x, height - .026, z - .018));
    for (const edge of [-1, 1]) {
      const offset = edge * width * .37;
      towers.push(...body(width * .18, .174, width * .119, .095, platformY, shoulder + .023, x + offset, z + .285));
      crown.push(lathe([[.044, 0], [.037, .033], [.024, .079], [.006, .109]], x + offset, shoulder,
        z + .283, 10));
    }
    // Three red studded doors, one at the foot of each qibla tower. The 2007
    // reference shows leather-red leaves with iron studs, a tapered red
    // lattice screen over the lintel and a low earthen step in front.
    const faceSlope = .08 / (shoulder - platformY);
    const faceAt = (g: THREE.BufferGeometry) => battered(g, z + .365, faceSlope);
    const doorBase = platformY + .007;
    const doorTop = .646;
    const screenTop = .782;
    const openLeaf = index === 0;
    const leafWidth = openLeaf ? .080 : .130;
    const leafCenter = x + (openLeaf ? -.030 : 0);
    towerDoors.push(faceAt(box(leafWidth, doorTop - doorBase, .022, leafCenter, (doorTop + doorBase) / 2, .014)));
    towerDoorVoids.push(faceAt(box(.152, doorTop - doorBase + .004, .012, x, (doorTop + doorBase) / 2, -.004)));
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 4; c++) {
        const sx = leafCenter + ((c + .5) / 4 - .5) * leafWidth * .72;
        const sy = doorBase + .048 + r * (doorTop - doorBase - .096) / 6;
        towerDoorStuds.push(faceAt(sphere(.0054, 0, 0, 0, 6, 4).scale(1, 1, .6).translate(sx, sy, .026)));
      }
    }
    for (const side of [-1, 1]) {
      towerDoorFrames.push(faceAt(box(.020, doorTop - doorBase + .030, .034, x + side * .078,
        (doorTop + doorBase) / 2 + .012, .016)));
    }
    towerDoorFrames.push(faceAt(box(.176, .020, .034, x, doorTop + .012, .016)));
    towerDoorScreens.push(faceAt(relief([[-.089, doorTop + .012], [.089, doorTop + .012], [.064, screenTop], [-.064, screenTop]], .024)
      .translate(x, 0, .012)));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const sy = doorTop + .042 + r * .036;
        const halfSpan = THREE.MathUtils.lerp(.058, .042, r / 2);
        const sx = x + ((c + .5) / 5 - .5) * 2 * halfSpan;
        towerDoorVoids.push(faceAt(box(.013, .019, .008, sx, sy, .032)));
      }
    }
    towerDoorSteps.push(box(.228, .034, .120, x, platformY + .018, z + .365 + .052));
    for (let k = -1; k <= 1; k++) {
      const vy = shoulder + .132;
      const zHalf = THREE.MathUtils.lerp(.56, .39, (vy - (shoulder - .014)) / .194) / 2;
      towerVents.push(box(.038, .080, .018, x + k * width * .20, vy, z - .018 + zHalf - .007));
    }
    for (let row = 0; row < (index === 1 ? 9 : 8); row++) {
      const y = .57 + .093 * row;
      const fraction = (y - platformY) / (shoulder - platformY);
      const zFace = z + THREE.MathUtils.lerp(.365, .285, fraction);
      const count = row >= 6 ? 3 : 5;
      for (let col = 0; col < count; col++) {
        const px = x + (col / (count - 1) - .5) * width * (1 - .27 * fraction) * .81;
        if (count === 5 && col === 2 && y < screenTop + .035) {
          // The low middle peg used to run straight across the red leaf and
          // the lattice screen. The reference shows pegs flanking the door
          // and starting early on the tower flank, so move that peg to the
          // side (same row, same count) instead of deleting it.
          const side = index === 1 ? -1 : 1;
          const dx = x + side * width * .5 * (1 - .25 * fraction);
          torons.push(bar([dx - side * .020, y, z + .12], [dx + side * .072, y + .004, z + .108], .023, .019));
          continue;
        }
        const projection = .053 + .017 * variation(index * 90 + row * 7 + col);
        torons.push(bar([px, y - .003, zFace - .028], [px - .008, y + .011, zFace + projection], .023, .019));
      }
      // Rows of dark slot vents in each tier of every tower, tucked below the
      // beam lines as in the 2007 east-elevation close-up.
      for (const col of count === 5 ? [0, 2, 4] : [0, 1, 2]) {
        const px = x + (col / (count - 1) - .5) * width * (1 - .27 * fraction) * .81;
        towerVents.push(box(.042, .092, .018, px, y - .060, zFace - .007));
      }
      if (row > 2) {
        for (const side of [-1, 1]) {
          const dx = x + side * width * .5 * (1 - .25 * fraction);
          torons.push(bar([dx - side * .023, y, z + .11], [dx + side * .060, y + .003, z + .097], .019));
        }
      }
    }
    for (let row = 0; row < 2; row++) {
      const y = shoulder + .079 + row * .159;
      torons.push(bar([x, y, z - .03], [x, y + .01, z + (row ? .13 : .276)], .023));
    }
    // Fresh mud smears on the clear foot of each tower: kept below the first
    // vent row and outside the door frames / flanking engaged buttresses.
    for (const [side, pad, pw, ph, py, angle] of [
      [-1, .20, .100, .086, .372, -.22], [1, .20, .090, .072, .356, .26],
    ] as Array<[number, number, number, number, number, number]>) {
      const patch = bevelRelief(
        mudPatch(x + side * width * pad, py, width * pw, ph, index * 41 + (side > 0 ? 9 : 3), angle),
        .001, .007, .001);
      towerRepairs.push(battered(patch, z + .3665, faceSlope));
    }
  }
  add('c04-three-projecting-battered-towers', adobe, towers, 'structure', towerLift);
  add('c05-earthen-spire-caps', roundedAdobe, crown, 'crown', towerLift);
  add('c05-three-ostrich-egg-finials', eggshell, eggs, 'crown', towerLift, 'accent');
  add('c04-tower-vent-slots', darkEarth, towerVents, 'facade', towerLift, 'recess');
  add('c04-qibla-tower-doors', doorRed, towerDoors, 'facade', towerLift);
  add('c04-qibla-tower-door-frames-and-screens', doorLattice, [...towerDoorFrames, ...towerDoorScreens], 'facade', towerLift);
  add('c04-qibla-tower-door-studs', doorStud, towerDoorStuds, 'facade', towerLift);
  add('c04-qibla-tower-door-voids', doorGap, towerDoorVoids, 'facade', towerLift, 'recess');
  add('c04-qibla-tower-door-steps', roundedAdobe, towerDoorSteps, 'structure', towerLift);
  add('c13-tower-fresh-mud-repairs', roundedAdobe, towerRepairs, 'facade', towerLift);

  const perimeter: THREE.BufferGeometry[] = [];
  const portals: THREE.BufferGeometry[] = [];
  const doorLeaves: THREE.BufferGeometry[] = [];
  const northGatePilasters: THREE.BufferGeometry[] = [];
  const northGateMitres: THREE.BufferGeometry[] = [];
  const northGateBeams: THREE.BufferGeometry[] = [];
  const northGateTorons: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const yaw = side * Math.PI / 2;
    const mid = (qibla + courtBack) / 2;
    const place = (g: THREE.BufferGeometry) => taperedWall(g, hallHalf, yaw, 0, mid);
    const panelWidth = (qibla - courtBack) / 14;
    for (let i = 0; i < 14; i++) {
      const left = (i - 7) * panelWidth;
      const x = left + panelWidth / 2;
      const wall = rect(left, platformY, left + panelWidth, roofY + .073);
      const isGate = side === 1 ? i === 3 || i === 9 : i === 4 || i === 10;
      const isNorthEntry = side === 1 && i === 3;
      const isTallWindow = side === -1 && (i === 1 || i === 3 || i === 6 || i === 9);
      let hole = isTallWindow ? rect(-.025, .58, .025, .725) : rect(-.029, .835, .029, .928);
      if (isGate) {
        hole = isNorthEntry ? pointedArch(.218, platformY + .012, .73, .104)
          : rect(-.080, platformY + .011, .080, .65);
      }
      perimeter.push(place(frameWithHole(wall, hole.map(([u, y]) => [x + u, y]), .152).translate(0, 0, -.152)));
      if (isGate) {
        const reveal = isNorthEntry ? pointedArch(.261, platformY + .004, .762, .103)
          : rect(-.101, platformY + .005, .101, .674);
        portals.push(place(frameWithHole(reveal, hole, .047).translate(x, 0, -.008)));
        if (isNorthEntry) {
          // A01 p.26: three pilasters frame the north entry, carry one palm
          // beam with a row of toron and seven mitre-shaped elements (sarafar
          // idye), forming the Soudangevel.  The gate is i=3 on the +X wall:
          // world x=2.50-(y-.30)*.079, world z=mid-x_local=1.0825.
          const gpil = (ox: number) => place(relief(rect(x + ox - .026, .76, x + ox + .026, 1.03), .052));
          for (const ox of [-.16, 0, .16]) northGatePilasters.push(gpil(ox));
          northGateBeams.push(place(box(.40, .035, .060, x, 1.048, .030)));
          for (let k = 0; k < 6; k++) {
            const ox = (k - 2.5) * .052;
            northGateTorons.push(place(bar([x + ox, 1.075, .004], [x + ox, 1.078, .16], .019)));
          }
          for (const ox of [-.15, -.10, -.05, 0, .05, .10, .15]) {
            northGateMitres.push(place(relief(pointedArch(.042, 1.070, 1.160, .052), .050).translate(x + ox, 0, .002)));
          }
        }
        if (side === -1) {
          doorLeaves.push(place(box(.024, .325, .12, x - .064, .474, -.066)),
            place(relief([[-.102, .664], [.102, .664], [.065, .728], [-.065, .728]], .027).translate(x, 0, .012)));
        }
      } else {
        portals.push(place(isTallWindow ? box(.055, .151, .012, x, .651, -.146) : box(.061, .092, .012, x, .880, -.146)));
      }
    }
    for (let index = 1; index < 13; index += 2) {
      const z = courtBack + index * panelWidth;
      // The generic side pilaster at z~1.264 would bury the east end pilaster and
      // mitre of the north-entry Soudangevel; the gate's three pilasters
      // replace it (A01 p.26).
      if (side === 1 && index === 11) continue;
      sidePilaster(side * 2.49, z + .012, yaw, .185, index + 28);
    }
    // The long side walls carry aligned rows of projecting palm beams. Their
    // square ends create the dense horizontal texture visible in the
    // southeast reference; modelling them only on the buttresses is wrong.
    for (let row = 0; row < 4; row++) {
      const y = .57 + row * .142;
      if (y > roofY - .035) continue;
      const face = side * (2.49 - (y - platformY) * .079);
      for (let index = 0; index < 10; index++) {
        const zBase = courtBack + .18 + index * ((qibla - courtBack - .36) / 9);
        // Index 7 lands inside the north-entry gate arch and index 9 on a
        // top-vent hole; nudge those two rows clear of the openings.
        const z = index === 7 ? zBase + .10 : index === 9 ? zBase - .05 : zBase;
        const reach = .054 + .014 * variation(side * 1000 + row * 37 + index);
        torons.push(bar([face, y, z], [face + side * reach, y + .002, z + .004], .022, .019));
      }
    }
  }
  add('c06-recessed-south-door-leaves-and-screens', timber, doorLeaves, 'facade', wallLift, 'dark');
  const rearBays = 11;
  for (let i = 0; i < rearBays; i++) {
    const dx = 5 / rearBays;
    const x = (i - 5) * dx;
    const place = (g: THREE.BufferGeometry) => taperedWall(g.translate(x, 0, -.139), -courtBack, Math.PI);
    const wall = rect(-dx / 2, platformY, dx / 2, roofY + .046);
    const cut = i === 4 || i === 6 ? pointedArch(.22, .321, .71, .084) : rect(-.028, .82, .028, .925);
    perimeter.push(place(frameWithHole(wall, cut, .139)));
    buttress(-x, courtBack, Math.PI, roofY + .047, .153, i + 62);
  }
  add('c07-c12-west-and-side-walls-with-deep-openings', adobe, perimeter, 'structure', wallLift);
  for (let k = 0; k < northGatePilasters.length; k++) add(`c12-north-gate-pilaster-${k + 1}`, roundedAdobe, [northGatePilasters[k]], 'facade', wallLift);
  add('c12-north-gate-palm-beam', roundedAdobe, northGateBeams, 'facade', wallLift);
  add('c12-north-gate-toron-row', roundedAdobe, northGateTorons, 'facade', wallLift);
  for (let k = 0; k < northGateMitres.length; k++) add(`c12-north-gate-mitre-${k + 1}`, roundedAdobe, [northGateMitres[k]], 'facade', wallLift);
  add('c12-northern-and-side-portals-and-vents', darkEarth, portals, 'facade', wallLift);
  add('c03-c07-buttresses-and-parapet-tips', roundedAdobe, pilasters, 'facade', wallLift);
  const buttressCapMesh = add('c03-rounded-mud-buttress-caps', adobe, parapetCaps, 'facade', wallLift);
  if (buttressCapMesh) buttressCapMesh.userData.eastButtressAxes = eastButtresses;
  add('c06-palm-toron-wall-and-tower-batches', timber, torons, 'facade', towerLift, 'dark');

  const pillars: THREE.BufferGeometry[] = [];
  const arches: THREE.BufferGeometry[] = [];
  const rafters: THREE.BufferGeometry[] = [];
  for (let row = 0; row < 9; row++) {
    const z = hallBack + .14 + row * .285;
    for (let col = 0; col < 10; col++) {
      const x = (col - 4.5) * .502;
      pillars.push(...body(.207, .203, .163, .168, platformY, .92, x, z));
      rafters.push(bar([x, .993, z - .15], [x, 1.014, z + .15], .044));
      if (col === 9) continue;
      const inner = pointedArch(.305, platformY + .016, .879, .153);
      arches.push(frameWithHole(rect(-.251, platformY, .251, 1.04), inner, .123).translate(x + .251, 0, z - .0615));
    }
  }
  const pierMesh = add('c02-ninety-rectangular-interior-piers', adobe, pillars, 'structure', hallLift);
  if (pierMesh) pierMesh.userData.pierCount = 90;
  add('c02-nine-arcade-walls-with-pointed-openings', roundedAdobe, arches, 'structure', hallLift);
  add('c02-palm-purlins-below-the-roof', timber, rafters, 'facade', hallLift, 'dark');

  const arcades: THREE.BufferGeometry[] = [];
  const gallery = (span: number, depth: number, n: number, yaw: number, x: number, z: number) => {
    const pitch = span / n;
    for (let index = 0; index < n; index++) {
      const outer = rect(-pitch * .5, platformY, pitch * .5, roofY);
      const cut = pointedArch(Math.min(.27, pitch * .76), platformY + .014, .869, .132);
      arcades.push(frameWithHole(outer, cut, depth).translate((index + .5 - n / 2) * pitch, 0, -depth / 2)
        .rotateY(yaw).translate(x, 0, z));
    }
  };
  gallery(4.6, .126, 13, 0, 0, courtBack + .38);
  for (const side of [-1, 1]) gallery(1.84, .124, 6, side * Math.PI / 2, side * 2.09, (courtBack + hallBack) / 2);
  add('c07-three-courtyard-arcades', adobe, arcades, 'structure', wallLift);
  add('c07-open-courtyard-and-prayer-hall-floors', fabric, [
    box(4.62, .016, 1.991, 0, platformY + .005, (hallBack + courtBack) / 2),
    box(4.87, .017, 2.52, 0, platformY + .008, (hallBack + qibla) / 2),
  ], 'foundation', baseLift);

  const stairHouses: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-2.20, courtBack + .40], [2.19, hallBack + .10]]) {
    stairHouses.push(...body(.46, .53, .39, .46, platformY, roofY + .19, x, z));
    stairHouses.push(box(.21, .21, .014, x, roofY + .045, z + .248));
  }
  add('c09-two-roof-stair-enclosures', roundedAdobe, stairHouses, 'structure', wallLift);

  const roofDecks: THREE.BufferGeometry[] = [box(4.99, .079, qibla - hallBack, 0, roofY, (qibla + hallBack) / 2),
    box(4.96, .068, .42, 0, roofY - .012, courtBack + .21)];
  for (const side of [-1, 1]) roofDecks.push(box(.49, .068, hallBack - courtBack, side * 2.26, roofY - .012, (courtBack + hallBack) / 2));
  add('c10-flat-earthen-roof-and-side-galleries', adobe, roofDecks, 'crown', roofLift);
  // A01 pp.26-27: covers follow the colonnade grid; each covers a hole made
  // by a bottomless pot set through the roof, with a slightly raised seat.
  // "One per column" (10 x 9 = 90) is a model estimate; A01 only says dozens.
  const ventCovers: THREE.BufferGeometry[] = [];
  const ventPots: THREE.BufferGeometry[] = [];
  const ventSeats: THREE.BufferGeometry[] = [];
  const ventVoids: THREE.BufferGeometry[] = [];
  const roofTop = roofY + .0395;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 10; col++) {
      const x = (col - 4.5) * .502;
      const z = hallBack + .14 + row * .285;
      ventSeats.push(lathe([[.028, 0], [.056, 0], [.062, .008], [.060, .020], [.034, .020], [.030, .016]],
        x, roofTop, z, 12));
      ventPots.push(lathe([[.034, 0], [.036, .016], [.038, .046], [.034, .054], [.027, .054], [.024, .034], [.024, .006]],
        x, roofTop, z, 12));
      ventVoids.push(new THREE.CylinderGeometry(.022, .022, .004, 12).translate(x, roofTop + .002, z));
      ventCovers.push(lathe([[.034, 0], [.048, .010], [.039, .032], [.022, .044], [.009, .045]],
        x, roofTop + .050, z, 10));
    }
  }
  for (const side of [-1, 1]) {
    for (let index = 0; index < 7; index++) {
      const z = hallBack - .15 - index * .296;
      const x = 2.35 * side;
      roofSpouts.push(new THREE.CylinderGeometry(.022, .020, .23, 9, 1, true, 0, Math.PI)
        .rotateZ(-side * Math.PI / 2).translate(x, roofY - .006, z));
    }
  }
  add('c10-terracotta-vent-seats', clay, ventSeats, 'crown', roofLift);
  add('c10-terracotta-vent-pots', clay, ventPots, 'crown', roofLift);
  add('c10-terracotta-vent-voids', darkEarth, ventVoids, 'crown', roofLift, 'recess');
  add('c10-terracotta-vent-caps', clay, ventCovers, 'crown', roofLift);
  add('c11-open-ceramic-runoff-spouts', clay, roofSpouts, 'crown', roofLift);
}
