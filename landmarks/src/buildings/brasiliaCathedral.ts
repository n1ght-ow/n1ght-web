import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, gridSurface, lathe, pbrMat, relief, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

const grade = .31;
const slab = .30;
const pillarCount = 16;
const sector = 2 * Math.PI / pillarCount;
const front = Math.PI / 2;
const center = -.45;
const floor = .065;

// A01 (Porto 2007) p.8: the roof slab top sits at 25.25 m and is 20 cm thick;
// its central 3.1 m oculus is covered by a 4 cm spherical shell of 6.15 m inner radius.
const roofTop = grade + 25.25 / 12;
const roofThickness = .20 / 12;
const oculusRadius = 3.1 / 2 / 12;
const shellInner = 6.15 / 12;
const shellThickness = .04 / 12;
const shellCentreY = roofTop - Math.sqrt(shellInner ** 2 - oculusRadius ** 2);
const shellTopY = shellCentreY + shellInner + shellThickness;
const glazingTopT = .8318; // section t whose top edge meets roofTop (25.25 m)

// Elevations and radii use 12 metres per model unit. Intermediate sections follow the reference silhouette.
const section = [
  [0, 2.50, .079, .135], [.22, 2.20, .131, .139], [.54, 1.77, .175, .166],
  [.87, 1.31, .209, .181], [1.15, .94, .241, .202], [1.40, .69, .247, .203],
  [1.667, .542, .258, .221], [1.87, .564, .231, .201], [2.055, .663, .171, .151],
  [2.23, .775, .111, .109], [2.50, .958, .028, .030],
] as const;
const curve = new THREE.SplineCurve(section.map(([h, radius]) => new THREE.Vector2(h, radius)));

function position(radius: number, y: number, angle: number): Point {
  return [center + radius * Math.cos(angle), y, radius * Math.sin(angle)];
}

function ring(inner: number, outer: number, y: number, thickness: number, from = 0, to = Math.PI * 2) {
  const perimeter: Plan[] = Array.from({ length: 91 }, (_, index) => {
    const [x, , z] = position(outer, y, THREE.MathUtils.lerp(from, to, index / 90));
    return [x, z];
  });
  const reverse: Plan[] = Array.from({ length: 91 }, (_, index) => {
    const [x, , z] = position(inner, y, THREE.MathUtils.lerp(to, from, index / 90));
    return [x, z];
  });
  return footprint([...perimeter, ...reverse], y, thickness);
}

function rib(angle: number) {
  const points: number[] = [];
  const indices: number[] = [];
  const sectionCount = 70;
  const interpolate = (part: number, dimension: 2 | 3) => {
    const t = part * (section.length - 1);
    const index = Math.min(section.length - 2, Math.floor(t));
    return THREE.MathUtils.lerp(section[index][dimension], section[index + 1][dimension], t - index);
  };
  for (let index = 0; index <= sectionCount; index++) {
    const t = index / sectionCount;
    const { x: y, y: outer } = curve.getPoint(t);
    const reach = interpolate(t, 2);
    const depth = interpolate(t, 3);
    for (const [r, side] of [[outer, -.52], [outer, .52], [outer - depth, 0]]) {
      // The rib foot lands on the lower tension ring at pool level, ~0.28 m below
      // the plaza; the lowest ring was previously left hovering above the ring.
      const yFoot = index === 0 ? slab + y - .023 : slab + y;
      const [x, height, z] = position(r, yFoot, angle);
      points.push(x - Math.sin(angle) * side * reach, height, z + Math.cos(angle) * side * reach);
    }
    if (index === sectionCount) continue;
    for (let face = 0; face < 3; face++) {
      const a = index * 3 + face;
      const b = index * 3 + (face + 1) % 3;
      indices.push(a, a + 3, b + 3, a, b + 3, b);
    }
  }
  indices.push(0, 1, 2, sectionCount * 3, sectionCount * 3 + 2, sectionCount * 3 + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildBrasiliaCathedral(ctx: ArchitectureBuilderContext) {
  const concrete = stone(ctx, 0xf2f1eb, .65, 0, 'plaster');
  const ringConcrete = stone(ctx, 0xb6b6ad, .78, 0, 'masonry');
  const paving = stone(ctx, 0xb4a48b, .88, 0, 'sandstone');
  const rampConcrete = stone(ctx, 0xc5c6be, .82, 0, 'plaster');
  const tunnelDark = stone(ctx, 0x1d1d1b, .92, 0, 'plaster');
  const metal = stone(ctx, 0x36464c, .56, .63, 'wroughtIron');
  const pole = stone(ctx, 0x8e9897, .40, .65, 'brushedMetal');
  const bronze = stone(ctx, 0x584736, .58, .64, 'bronze');
  const water = pbrMat(ctx, { color: 0x687678, roughness: .29, metalness: .03, surface: 'water', clearcoat: .30 });
  const shellGlass = pbrMat(ctx, { color: 0x405c78, roughness: .20, metalness: .10, surface: 'architecturalGlass',
    clearcoat: .62, transparent: true, opacity: .26, side: THREE.DoubleSide });
  const crownGlass = pbrMat(ctx, { color: 0x172840, roughness: .22, metalness: .08, surface: 'architecturalGlass',
    side: THREE.DoubleSide });
  ctx.registerNightGlow(crownGlass, 0x2a4165, .55, .02);
  const glassColors = [0x253e73, 0x345e81, 0x225753, 0x4f7f87, 0xa1aca0, 0x777c83, 0x33466a];
  const lightGlass = glassColors.map((color) => ctx.registerNightGlow(
    pbrMat(ctx, { color, roughness: .24, metalness: .06, surface: 'architecturalGlass', side: THREE.DoubleSide }),
    color, .78, .02,
  ));
  const add = (id: string, mat: THREE.Material, objects: THREE.BufferGeometry[], layer: ArchLayer, lift: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, objects, layer, lift, appearance);
    if (mesh) mesh.name = 'brasilia-cathedral:' + id;
    return mesh;
  };
  const baseLift: Point = [0, -.21, 0];
  const roofLift: Point = [0, .62, 0];
  const fittingLift: Point = [0, .92, 0];
  const annexLift: Point = [0.46, .22, 0];

  const edge = 3.49;
  const mouthHalfAngle = .113;
  const mouthZ = edge * Math.cos(mouthHalfAngle);
  const mouthWidth = edge * Math.sin(mouthHalfAngle);
  const dish = Array.from({ length: 100 }, (_, i): Plan => {
    const a = front - mouthHalfAngle - i / 99 * (Math.PI * 2 - 2 * mouthHalfAngle);
    const [x, , z] = position(edge, grade, a);
    return [x, z];
  });
  const deck: Plan[] = [[-4.1, -4], [5, -4], [5, 4.52], [center + mouthWidth, 4.52],
    ...dish, [center - mouthWidth, 4.52], [-4.1, 4.52]];
  add('c01-cut-plaza-and-paving', paving, [
    footprint(deck, 0, grade),
    box(9.1, .039, 8.52, .45, .0195, .26),
  ], 'foundation', baseLift);
  const arcStart = front + mouthHalfAngle;
  const arcEnd = front + Math.PI * 2 - mouthHalfAngle;
  const apron = [ring(edge - .034, edge, grade - .09, .09, arcStart, arcEnd),
    ring(2.49, 2.545, .255, .054, arcStart, arcEnd)];
  add('c01-annular-pool-basin-coping', ringConcrete, apron, 'foundation', baseLift);
  add('c01-annular-water', water, [ring(2.54, edge - .041, .261, .012, arcStart, arcEnd)], 'foundation', baseLift, 'glazing');

  const columns = Array.from({ length: pillarCount }, (_, index) => rib(front + index * sector));
  const columnMesh = add('c02-sixteen-triangular-concrete-pillars', concrete, columns, 'structure', roofLift);
  if (columnMesh) columnMesh.userData.pillarCount = pillarCount;
  add('c03-lower-tension-ring-and-seats', ringConcrete, [
    ring(2.33, 2.53, .13, .147, front + .18, front + Math.PI * 2 - .18),
    ring(2.33, 2.53, .060, .061, front - .18, front + .18),
    ...Array.from({length: 15}, (_, i) => {
      const [x, , z] = position(2.46, .27, front + (i + 1) * sector);
      return box(.144, .026, .130, x, .284, z);
    }),
    box(.25, .026, .19, center, .284, 2.46),
  ], 'structure', [.0, .26, 0]);
  add('c04-concealed-compression-ring', ringConcrete, [ring(.283, .362, slab + 1.663, .118)], 'structure', roofLift);
  add('c08-top-oculus-rim-and-cover', concrete, [ring(oculusRadius, .638, roofTop - roofThickness, roofThickness)], 'crown', fittingLift);
  const capProfile: Plan[] = [];
  for (let i = 0; i <= 12; i++) {
    const r = oculusRadius * i / 12;
    capProfile.push([r, shellCentreY + Math.sqrt(shellInner ** 2 - r ** 2)]);
  }
  for (let i = 12; i >= 0; i--) {
    const r = oculusRadius * i / 12;
    capProfile.push([r, shellCentreY + Math.sqrt((shellInner + shellThickness) ** 2 - r ** 2)]);
  }
  add('c08-top-oculus-glazing', lightGlass[1], [lathe(capProfile, center, 0, 0, 48)], 'crown', fittingLift, 'glazing');

  // Above the circular roof slab the 16 rib gaps open out into V-shaped lantern windows.
  // They are clearly glazed in the photographs (dark blue/black panes behind the white tips).
  const crownWindowBays: THREE.BufferGeometry[] = [];
  for (let bay = 0; bay < pillarCount; bay++) {
    const angle = front + bay * sector;
    crownWindowBays.push(gridSurface(8, 12, (u, v) => {
      const t = THREE.MathUtils.lerp(glazingTopT, .94, v);
      const { x: height, y: outer } = curve.getPoint(t);
      const part = t * (section.length - 1);
      const index = Math.min(section.length - 2, Math.floor(part));
      const reach = THREE.MathUtils.lerp(section[index][2], section[index + 1][2], part - index);
      const halfWidth = Math.asin(Math.min(.98, .52 * reach / outer));
      // The photography shows a narrow inverted triangle (wide at the header,
      // tapering to a point on the roof rim) rather than a full-width band.
      const taper = THREE.MathUtils.lerp(.10, .40, v);
      const a = angle + sector / 2 + (u - .5) * (sector - 2 * halfWidth) * taper;
      // The bottom of each lantern V meets the circular roof slab: pull the
      // lowest rows inward so the sill lands on the oculus rim instead of
      // hovering just outside its outer edge. The upper V stays narrow.
      const sillInset = .014 * Math.pow(1 - v, 4);
      return position(outer - .048 - sillInset, slab + height + .006, a);
    }));
  }
  const crownWindowMesh = add('c08-crown-lancet-glazing', crownGlass, crownWindowBays, 'crown', fittingLift, 'glazing');
  if (crownWindowMesh) crownWindowMesh.userData.crownWindowCount = pillarCount;
  const crownLintels: THREE.BufferGeometry[] = [];
  for (let bay = 0; bay < pillarCount; bay++) {
    const angle = front + bay * sector + sector / 2;
    const t = .94;
    const { x: height, y: outer } = curve.getPoint(t);
    const part = t * (section.length - 1);
    const index = Math.min(section.length - 2, Math.floor(part));
    const reach = THREE.MathUtils.lerp(section[index][2], section[index + 1][2], part - index);
    const halfWidth = Math.asin(Math.min(.98, .52 * reach / outer));
    // Span the full opening at the lintel's radius and bury each end in the
    // neighbouring concrete ribs (.5 × halfWidth leaves a clear embed margin
    // beyond the rib's inner face instead of stopping short of it).
    const lintelHalfSpan = Math.PI / pillarCount - halfWidth * .5;
    crownLintels.push(bar(position(outer - .018, slab + height, angle - lintelHalfSpan),
      position(outer - .018, slab + height, angle + lintelHalfSpan), .016, .034));
  }
  add('c08-crown-lintels', concrete, crownLintels, 'crown', fittingLift);

  const pitch = 13;
  const heightBands = 23;
  const panelBatches: THREE.BufferGeometry[][] = glassColors.map(() => []);
  const outerSkin: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const panelPoint = (angle: number, u: number, v: number, offset: number) => {
    const sectionT = v * glazingTopT;
    const {x: height, y: radius} = curve.getPoint(sectionT);
    const a = angle + THREE.MathUtils.lerp(.016, sector - .016, u);
    return position(radius - .050 + offset, slab + height + .006, a);
  };
  for (let bay = 0; bay < pillarCount; bay++) {
    const angle = front + bay * sector;
    outerSkin.push(gridSurface(9, 24, (u, v) => panelPoint(angle, u, v, .012)));
    // A dark metal sill shoe carries the bottom edge of the coloured glass.
    // Every reference shows this continuous dark band (~0.4 m) above the plaza.
    const sillBand = gridSurface(10, 2, (u, v) => {
      const t = THREE.MathUtils.lerp(.0005, .023, v);
      const { x: height, y: radius } = curve.getPoint(t);
      const a = angle + THREE.MathUtils.lerp(.016, sector - .016, u);
      return position(radius - .050 + .014, slab + height, a);
    }, (u, v) => [u, v]);
    // Match the indexed primitive layout of the steel bars so the batch stays indexed.
    sillBand.deleteAttribute('pbrUv');
    steel.push(sillBand);
    for (let row = 0; row < heightBands; row++) {
      for (let col = 0; col < pitch; col++) {
        const u = col / pitch;
        const v = row / heightBands;
        const nextU = (col + 1) / pitch;
        const nextV = (row + 1) / heightBands;
        const wave = .5 + .24 * Math.sin(v * 8.1 + bay * 1.43) + .16 * Math.cos(u * 10.2 - v * 6.9 + bay * .47);
        const index = Math.min(glassColors.length - 1, Math.floor(wave * glassColors.length));
        panelBatches[index].push(gridSurface(1, 1, (s, t) => panelPoint(angle,
          THREE.MathUtils.lerp(u + .002, nextU - .002, s), THREE.MathUtils.lerp(v + .001, nextV - .001, t), -.024)));
        if (row % 2 === 0) steel.push(bar(panelPoint(angle, u, v, -.012), panelPoint(angle, nextU, v, -.012), .0031));
        if (col % 2 === 0) steel.push(bar(panelPoint(angle, u, v, -.011), panelPoint(angle, u, nextV, -.011), .0030));
      }
    }
  }
  const outerGlassMesh = add('c06-separate-exterior-glazed-roof-gore-set', shellGlass, outerSkin, 'facade', [0, 1.15, 0], 'glazing');
  if (outerGlassMesh) outerGlassMesh.userData.glazingBayCount = pillarCount;
  for (const [index, batch] of panelBatches.entries()) {
    add('c07-inner-coloured-panels-' + index, lightGlass[index], batch, 'facade', fittingLift, 'glazing');
  }
  add('c06-sash-and-secondary-steel-grid', metal, steel, 'facade', fittingLift, 'dark');

  const crossBase = shellTopY;
  const cross = [bar([center, crossBase, 0], [center, crossBase + .94, 0], .026, .023),
    bar([center - .333, crossBase + .69, 0], [center + .333, crossBase + .69, 0], .022)];
  for (let index = 0; index < 8; index++) {
    const a = (index + .5) / 8 * Math.PI * 2;
    cross.push(bar([center, crossBase + .69, 0], [center + Math.cos(a) * .132, crossBase + .69 + Math.sin(a) * .132, 0], .009));
  }
  const crossMesh = add('c05-metal-cross-and-rays', pole, cross, 'crown', [0, 1.37, 0], 'accent');
  if (crossMesh) crossMesh.userData.rayCount = 8;

  const hall = cylinder(2.43, 2.43, .031, center, floor - .03, 0, 96);
  const ramp = relief([[2.12, floor], [4.52, grade], [4.52, grade - .044], [2.12, floor - .033]], .67)
    .rotateY(-Math.PI / 2).translate(center + .335, 0, 0);
  add('c12-sunken-nave-and-sloping-tread', paving, [hall, ramp], 'structure', [0, -.11, .21]);

  // The real approach is a sunken, open ramp between smooth pale-concrete cheeks.  Wide
  // horizontal coping slabs cantilever over both sides at about waist height like benches.
  const walls: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = center + side * .361;
    walls.push(box(.069, .31, 2.30, x, .155, 3.37));
    const benchX = center + side * .516;
    walls.push(box(.216, .036, 1.02, benchX, .377, 3.99),
      box(.135, .049, .19, benchX, .3335, 4.37),
      box(.135, .049, .19, benchX, .3335, 3.66));
  }
  add('c12-passage-concrete-cheeks-and-coping-benches', rampConcrete, walls, 'structure', [0, .37, .43]);

  // Lower the tunnel lid back down to plaza level.  The previous thick black slab stood
  // 2.1 m above the paving and made the entrance read like a dark canopy/bus; the real
  // white headwall simply frames the shadowed mouth under the pool.
  const tunnelRoof = [box(.817, .022, mouthZ - 2.23, center, .332, (mouthZ + 2.23) / 2),
    box(.817, .054, .028, center, .317, mouthZ - .03)];
  add('c12-tunnel-roof-and-lintel', rampConcrete, tunnelRoof, 'structure', [0, .37, .43]);

  // Only the interior of the covered underpass goes dark (the promenade's dark-to-light
  // sequence); the exterior cheeks stay white.  Thin liners sit just inside the cheeks.
  const tunnelLining = [
    ...[-1, 1].map((side) => box(.012, .24, 1.20, center + side * .3205, .176, 2.835)),
    box(.646, .012, 1.20, center, .316, 2.835),
  ];
  const tunnelLiningMesh = add('c12-tunnel-dark-lining', tunnelDark, tunnelLining, 'structure', [0, .37, .43], 'dark');
  if (tunnelLiningMesh) tunnelLiningMesh.userData.tunnelInterior = true;
  add('c12-tunnel-ceiling-ribs', ringConcrete, Array.from({length: 8}, (_, i) =>
    box(.61, .012, .020, center, .304, 2.36 + i * .14)), 'facade', [0, .37, .43]);

  const bellX = 3.33;
  const bellZ = 1.31;
  const halfWidth = new THREE.SplineCurve([[.64, grade], [.42, .37], [.23, .54], [.13, .79],
    [.073, 1.10], [.050, 1.42], [.050, 1.75]].map(([x, y]) => new THREE.Vector2(x, y)));
  const rightEdge: Plan[] = halfWidth.getPoints(26).map(({x, y}) => [x, y]);
  const blade = relief([...rightEdge, ...rightEdge.slice().reverse().map(([x, y]): Plan => [-x, y])], .066)
    .rotateY(-.21).translate(bellX, 0, bellZ);
  const bellSeat = box(.699, .059, .065, 0, 1.738, -.119).rotateY(-.21).translate(bellX, 0, bellZ);
  const seatConnection = box(.065, .060, .154, 0, 1.724, -.041).rotateY(-.21).translate(bellX, 0, bellZ);
  const towerBladeMesh = add('c09-campanario-concrete-blade', concrete, [blade, bellSeat, seatConnection], 'structure', annexLift);
  if (towerBladeMesh) towerBladeMesh.userData.towerHeightMetres = 20;
  const hoods: THREE.BufferGeometry[] = [];
  const bells: THREE.BufferGeometry[] = [];
  for (let index = 0; index < 4; index++) {
    const x = (index - 1.5) * .175;
    const place = (g: THREE.BufferGeometry) => g.translate(x, 0, 0).rotateY(-.21).translate(bellX, 0, bellZ);
    const shell = gridSurface(16, 4, (u, v) => {
      const a = Math.PI * u;
      return [Math.cos(a) * .084, 1.98 - .30 * Math.pow(Math.sin(a), .6), THREE.MathUtils.lerp(-.12, .105, v)];
    });
    const liner = shell.clone().scale(-1, .975, 1).translate(0, .043, 0);
    hoods.push(place(shell), place(liner),
      place(box(.167, .267, .022, 0, 1.848, -.12)),
      place(box(.171, .021, .218, 0, 1.97, -.005)));
    const r = .041 + index * .005;
    const y = 1.755 - .009 * index;
    bells.push(place(lathe([[r, 0], [r * .94, .016], [r * .62, .041], [r * .46, .080], [.008, .098]], 0, y, 0, 22)),
      place(cylinder(.0033, .0033, .116, 0, y - .018, 0, 10)),
      place(sphere(.009, 0, y - .012, 0, 10, 7)),
      place(box(.016, 1.961 - y - .098, .018, 0, (1.961 + y + .098) / 2, 0)));
  }
  const bellHoodMesh = add('c09-four-open-bell-hoods', concrete, hoods, 'structure', annexLift);
  if (bellHoodMesh) bellHoodMesh.userData.hoodCount = 4;
  const bellMesh = add('c09-four-bronze-bells-and-clappers', bronze, bells, 'facade', annexLift, 'accent');
  if (bellMesh) {
    bellMesh.userData.bellCount = 4;
    bellMesh.userData.bellDiametersMetres = [.041, .046, .051, .056].map((r) => r * 2 * 12);
    bellMesh.userData.bellNames = ['Santa Maria', 'Pinta', 'Nina', 'Pilarica'];
  }

  const baptX = -3.16;
  const baptZ = 3.42;
  const bapt = [lathe([[.51, grade], [.66, .339], [.756, .392], [.77, .438], [.734, .489],
    [.60, .537], [.37, .565], [.16, .582], [0, .585]], 0, 0, 0, 64)
    .scale(1.18, 1, .77).rotateY(.23).translate(baptX, 0, baptZ),
  lathe([[.186, 0], [.186, .087], [.145, .087], [.145, 0]], baptX + .69, grade, baptZ + .45, 40)];
  const baptisteryMesh = add('c10-baptistery-low-white-vault-and-rim', concrete, bapt, 'structure', annexLift);
  if (baptisteryMesh) baptisteryMesh.userData.ovalDome = true;

  const figures: THREE.BufferGeometry[] = [];
  const supports: THREE.BufferGeometry[] = [];
  const apostleBases: Array<[number, number]> = [[-.92, 4.15], [-.90, 3.83], [-.86, 3.48], [.76, 3.89]];
  for (const [index, [offset, z]] of apostleBases.entries()) {
    const x = center + offset;
    const ground = grade + .049;
    const h = .208 + .008 * index;
    supports.push(box(.118, .049, .105, x, grade + .0245, z));
    const robe = lathe([[.040, 0], [.033, .056], [.038, .102], [.033, .174], [.022, .203]], x, ground, z, 12);
    figures.push(robe, cylinder(.013, .016, h - .203, x + .003, ground + (.203 + h) / 2 - .009, z, 10),
      sphere(.023, x + .006, ground + h - .018, z + .003, 12, 10),
      bar([x - .027, ground + .175, z + .007], [x - .019, ground + .101, z + .034], .026),
      bar([x + .030, ground + .176, z + .005], [x + .023, ground + .133, z + .035], .024),
      box(.056, .038, .014, x, ground + .130, z + .046));
  }
  const evangelistMesh = add('c11-four-evangelist-bronze-masses', bronze, figures, 'facade', [0, .27, .46], 'accent');
  if (evangelistMesh) {
    evangelistMesh.userData.figureCount = 4;
    evangelistMesh.userData.leftCount = 3;
    evangelistMesh.userData.rightCount = 1;
  }
  const plinthMesh = add('c11-evangelist-plinths', concrete, supports, 'facade', [0, .27, .46]);
  if (plinthMesh) plinthMesh.userData.plinthCount = 4;
}
