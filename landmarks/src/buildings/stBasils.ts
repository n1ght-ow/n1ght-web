import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import { bar, box, bunch, cylinder, footprint, frameWithHole, gridSurface, pbrMat, relief,
  semicircularArch, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

const TAU = 2 * Math.PI;
type Geometry = THREE.BufferGeometry;
type Pattern = 'spiral' | 'fluted' | 'lozenge' | 'bands';

function loop(radius: number, count: number, rotate = 0): Plan[] {
  return Array.from({ length: count }, (_, i) => {
    const a = rotate + i * TAU / count;
    return [Math.sin(a) * radius, Math.cos(a) * radius];
  });
}

function onion(radius: number, height: number, x: number, y: number, z: number, pattern: Pattern, count: number) {
  const rAt = (v: number) => v < .37
    ? .73 + .27 * Math.sin(v / .37 * Math.PI / 2)
    : (1 + Math.cos(Math.PI * (v - .37) / .63)) * .5;
  const profiles: [Geometry[], Geometry[]] = [[], []];
  const twist = pattern === 'spiral' ? TAU * .23 : 0;
  const rows = pattern === 'lozenge' ? 12 : pattern === 'bands' ? 9 : 1;
  for (let column = 0; column < count; column++) {
    for (let row = 0; row < rows; row++) {
      const colour = pattern === 'bands' ? row % 2 : (column + row) % 2;
      profiles[colour].push(gridSurface(rows > 1 ? 3 : 16, 5, (u, v) => {
        const bandHeight = (row + u) / rows;
        const h = bandHeight + (pattern === 'bands' ? .018 * Math.cos(v * TAU) * Math.sin(bandHeight * Math.PI) : 0);
        const localAngle = (column + v + (pattern === 'lozenge' ? .45 * Math.sin(Math.PI * h * rows) : 0)) * TAU / count;
        const a = -localAngle + h * twist;
        const rib = Math.sin(Math.PI * v) ** 2 * (.072 + (rows > 1 ? .035 : 0)) * Math.sin(Math.PI * h);
        const tile = pattern === 'lozenge' ? 1 + Math.sin(Math.PI * u) * rib : 1 + rib;
        const r = Math.max(.004, radius * rAt(h) * tile);
        return [x + Math.cos(a) * r, y + height * h, z + Math.sin(a) * r];
      }));
    }
  }
  return profiles;
}

function crosses(x: number, y: number, z: number, h: number) {
  return [
    box(h * .041, h, h * .041, x, y + h / 2, z),
    box(h * .46, h * .038, h * .043, x, y + .64 * h, z),
    box(h * .25, h * .035, h * .036, x, y + .82 * h, z),
    box(h * .28, h * .036, h * .036, 0, 0, 0).rotateZ(.31).translate(x, y + .39 * h, z),
  ];
}

// The west stair porches open through two round arches. Both the brick wall
// and its white surround therefore need a shape with two holes.
function frameWithHoles(outer: Plan[], holes: Plan[][], depth: number) {
  const outline = new THREE.Shape();
  outer.forEach(([x, y], i) => {
    if (i === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  });
  outline.closePath();
  for (const hole of holes) {
    const path = new THREE.Path();
    hole.forEach(([x, y], i) => {
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    path.closePath();
    outline.holes.push(path);
  }
  return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
}

export function buildStBasils(ctx: ArchitectureBuilderContext) {
  const brick = stone(ctx, 0xb44731, .86, 0, 'masonry');
  const panel = stone(ctx, 0xd1715a, .82, 0, 'masonry');
  const lime = stone(ctx, 0xe5d7bd, .84, 0, 'masonry');
  const rock = stone(ctx, 0xa79984, .94, 0, 'masonry');
  const bronze = stone(ctx, 0x795a39, .53, .53, 'bronze');
  const glass = ctx.registerNightGlow(stone(ctx, 0x4b4a3a, .28, .07, 'architecturalGlass'), 0xffbe75, .48, 0);
  // The exposed surface is opaque paint on shaped copper sheet.
  const paint = (color: number) => pbrMat(ctx, {
    color, roughness: .39, metalness: .06, clearcoat: .27, clearcoatRoughness: .29,
  });
  const green = paint(0x2e6549);
  const claret = paint(0x932f33);
  const red = paint(0xb0443b);
  const azure = paint(0x286278);
  const ivory = paint(0xe1ddbf);
  const ochre = paint(0xcd962a);
  const gold = stone(ctx, 0xc69d43, .30, .85, 'gildedMetal');
  const ink = stone(ctx, 0x3b352d, .74, .05, 'masonry');
  const iron = stone(ctx, 0x2b2926, .52, .5, 'wroughtIron');
  const add = (id: string, mat: THREE.Material, parts: Geometry[], layer: Parameters<typeof bunch>[3],
    lift: Point = [0, .52, 0], role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, parts, layer, lift, role);
    if (mesh) mesh.name = 'st-basils:' + id;
    return mesh;
  };

  // Roof-level outline read from the protection drawing, local X east and Z south.
  const plan: Plan[] = [
    [-2.01, -2.01], [-1.18, -2.0], [-.58, -2.06], [-.23, -2.42], [.50, -2.42],
    [.93, -2.07], [1.90, -2.07], [1.92, -1.28], [2.16, -.80], [2.56, -.42],
    [2.57, .39], [2.16, .83], [2.14, 1.10], [1.68, 1.12], [1.65, 1.56], [1.22, 1.59],
    [1.21, 2.04], [.83, 2.09], [.50, 2.43], [-.26, 2.43], [-.58, 2.04], [-2.02, 2.03],
    [-2.02, .75], [-2.39, .38], [-2.40, -.37], [-2.02, -.74],
  ];
  const offset = (scale: number) => plan.map(([x, z]): Plan => [x * scale, z * scale]);
  // A01 第40页现行保护对象：两层绕行拱廊，上层有盖、下层部分开敞。
  // Keep a solid podium base and top band; the middle (lower arcade) is built
  // per bay below so that its openings are real holes rather than a solid wall.
  add('c01-plinth-and-solid-vaults', brick, [
    footprint(offset(.963), .093, .152), footprint(offset(1.018), 0, .094),
    footprint(offset(1.017), .660, .11),
  ], 'foundation', [0, -.27, 0]);
  add('c01-limestone-plinth', rock, [footprint(offset(1.008), .086, .08)], 'foundation', [0, -.27, 0]);

  const masonry: Geometry[] = [];
  const facings: Geometry[] = [];
  const galleryPane: Geometry[] = [];
  const galleryFrieze: Geometry[] = [];
  let galleryBays = 0;
  let lowerOpenBays = 0;
  for (const [i, [ax, az]] of plan.entries()) {
    const [bx, bz] = plan[(i + 1) % plan.length];
    const length = Math.hypot(bx - ax, bz - az);
    const angle = Math.atan2(az - bz, bx - ax) + Math.PI;
    const count = Math.max(1, Math.round(length / .31));
    const pitch = length / count;
    const width = pitch * .70;
    const wallProfile: Plan[] = [[-pitch / 2, .764], [pitch / 2, .764], [pitch / 2, 1.335], [-pitch / 2, 1.335]];
    const hole = semicircularArch(width, .19, .896, 0, 8);
    // A01 第40页：下层部分开敞（部分保留拱洞）。The lower arcade reuses the same
    // per-bay plan module as the upper tier; its wall profile sits in the old
    // solid podium (y .245-.705). The west and south faces (where S03 places the
    // surviving open remas) stay unglazed and truly open; other bays get panes.
    const lowerProfile: Plan[] = [[-pitch / 2, .245], [pitch / 2, .245],
      [pitch / 2, .705], [-pitch / 2, .705]];
    const lowerHole = semicircularArch(width, .18, .27, 0, 8);
    const lowerOpen = Math.cos(angle) > .7 || Math.sin(angle) < -.7;
    const place = (g: Geometry, position: number) => g.translate(position, 0, -.061)
      .rotateY(angle).translate((ax + bx) * .5, 0, (az + bz) * .5);
    for (let n = 0; n < count; n++) {
      const x = (n - (count - 1) / 2) * pitch;
      masonry.push(place(frameWithHole(wallProfile, hole, .115), x));
      facings.push(place(frameWithHole(semicircularArch(width + .055, .205, .879), hole, .035)
        .translate(0, 0, .111), x));
      galleryPane.push(place(relief(hole, .014).translate(0, 0, .018), x));
      facings.push(place(box(width + .045, .033, .073, 0, .891, .105), x));
      for (const shift of [-width / 4, 0, width / 4]) {
        facings.push(place(box(.014, .23, .032, shift, 1.005, .073), x));
      }
      masonry.push(place(frameWithHole(lowerProfile, lowerHole, .115), x));
      facings.push(place(frameWithHole(semicircularArch(width + .055, .195, .255), lowerHole, .035)
        .translate(0, 0, .111), x));
      facings.push(place(box(width + .045, .033, .073, 0, .250, .105), x));
      if (!lowerOpen) {
        galleryPane.push(place(relief(lowerHole, .014).translate(0, 0, .018), x));
      } else {
        lowerOpenBays++;
      }
      // White cross motif in every gallery bay, between the window heads
      // and the gallery roof (the real parapet frieze painted white on red).
      galleryBays++;
      galleryFrieze.push(
        place(box(.020, .046, .012, 0, 1.284, .134), x),
        place(box(.050, .016, .012, 0, 1.284, .134), x),
      );
    }
    galleryFrieze.push(
      place(box(length * .97, .010, .022, 0, 1.260, .128), 0),
      place(box(length * .97, .012, .022, 0, 1.312, .128), 0),
    );
  }
  // The eight principal arcade piers are heavier than the secondary window uprights.
  for (const [x, z] of [[-1.94, -1.89], [-1.56, -1.90], [-1.95, 1.89], [-1.54, 1.89],
    [-2.18, -.61], [-2.19, .58], [1.91, -.74], [1.93, .67]]) {
    masonry.push(box(.20, 1.31, .205, x, .658, z));
    facings.push(box(.245, .067, .24, x, .758, z));
  }
  const galleryWall = add('c08-two-tier-gallery-wall-and-piers', brick, masonry, 'structure');
  if (galleryWall) {
    galleryWall.userData.pierCount = 8;
    galleryWall.userData.lowerOpenBays = lowerOpenBays;
  }
  add('c08-arches-sills-and-mullions', lime, facings, 'facade');
  add('c08-recessed-gallery-glass', glass, galleryPane, 'facade', [0, .52, 0], 'glazing');
  const galleryFriezeMesh = add('c08-gallery-white-cross-frieze', lime, galleryFrieze, 'facade');
  if (galleryFriezeMesh) {
    galleryFriezeMesh.userData.bayCount = galleryBays;
    galleryFriezeMesh.userData.motifCount = galleryBays;
  }
  // The gallery roof is a shallow hipped skirt rising from the eaves to the
  // chapel bases, not a flat green table. Four stepped courses give it a real
  // sloping silhouette in the low orbit views.
  add('c08-green-gallery-roof', green, [
    footprint(offset(1.050), 1.325, .022),
    footprint(offset(1.036), 1.345, .022),
    footprint(offset(1.022), 1.365, .022),
    footprint(offset(1.008), 1.385, .022),
    footprint(offset(.993), 1.405, .062),
  ], 'crown', [0, .76, 0]);

  // The central tent is a steep, narrow octagonal spire. The previous broad
  // cone read as a pyramid and hid the layered kokoshnik shoulders visible in
  // the Red Square elevation.
  const mountain: Geometry[] = [
    box(1.25, 1.55, 1.36, 0, 1.51, .01), footprint(loop(.68, 8, Math.PI / 8), 2.257, 1.02),
    cylinder(.66, .170, 2.16, 0, 3.270, 0, 8).rotateY(Math.PI / 8),
    cylinder(.190, .150, .140, 0, 5.430, 0, 10),
  ];
  const centreTrim: Geometry[] = [];
  const centreColor: Geometry[] = [];
  const tentTiers: Geometry[] = [];
  const tentKokoshniki: Geometry[] = [];
  const tentTiles: Geometry[] = [];
  const tentStuds: Geometry[] = [];
  const tentRings: Geometry[] = [];
  const tentTierYs = [3.43, 3.78, 4.13, 4.48, 4.83, 5.17];
  const tentFaceSlope = ((.66 - .17) / 2.16) * Math.cos(Math.PI / 8);
  const tentTilt = Math.atan(tentFaceSlope);
  const tentRelief = (g: Geometry, baseY: number, z0: number) => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - (p.getY(i) - baseY) * tentFaceSlope + z0);
    g.computeVertexNormals();
    return g;
  };
  const tentRadius = (y: number) => .662 + (.194 - .662) * (y - 3.29) / (5.45 - 3.29);
  let tentStudCount = 0;
  for (const [level, y] of tentTierYs.entries()) {
    const r = tentRadius(y);
    const corners = 8;
    tentTiers.push(
      cylinder(r * 1.085, r * 1.025, .025, 0, y - .012, 0, corners).rotateY(Math.PI / 8),
      cylinder(r * 1.045, r * 1.008, .016, 0, y + .013, 0, corners).rotateY(Math.PI / 8),
    );
    tentTiles.push(cylinder(r * 1.102, r * 1.065, .014, 0, y - .031, 0, corners)
      .rotateY(Math.PI / 8));
    for (let k = 0; k < corners; k++) {
      // The eight flat faces of the octagon are centred on multiples of 45°;
      // the kokošnik gables must sit on those faces, while the small white
      // pinnacles belong on the hips between them.
      const a = k * TAU / corners;
      const hip = (k + .5) * TAU / corners;
      const width = r * (.38 - level * .026);
      const form = semicircularArch(width, .022, y + .020, 0, 8);
      const inset = semicircularArch(width * .77, .014, y + .027, 0, 8);
      const baseY = y + .020;
      const wallRadius = .66 + (.17 - .66) * (baseY - 3.27) / 2.16;
      const faceR = wallRadius * Math.cos(Math.PI / 8) - .001;
      tentKokoshniki.push(
        tentRelief(relief(form, .034), baseY, faceR).rotateY(a),
        tentRelief(relief(inset, .012), baseY, faceR + .034).rotateY(a),
      );
      if (level < 5 && (k + level) % 2 === 0) {
        const px = Math.sin(hip) * r * .96;
        const pz = Math.cos(hip) * r * .96;
        tentTiers.push(
          cylinder(.012, .026, .022, px, y + .028, pz, 6),
          cylinder(.002, .018, (5.2 - y) * .16, px, y + .050, pz, 6),
        );
      }
      // Gilded lozenge "eyes" run down each face in three columns between
      // two successive tier cornices, as on the real tent's brick slopes.
      const archTop = y + .020 + .022 + width / 2;
      const nextTier = tentTierYs[level + 1] ?? 5.33;
      const rowCount = level < tentTierYs.length - 1 ? 2 : 1;
      for (let row = 0; row < rowCount; row++) {
        const ty = archTop + .018 + (nextTier - .055 - archTop - .018)
          * (rowCount === 1 ? .45 : row / (rowCount - 1));
        const wallRadius = .66 + (.17 - .66) * (ty - 3.27) / 2.16;
        const tr = wallRadius * Math.cos(Math.PI / 8) + .004;
        for (const column of [-1, 0, 1]) {
          const dx = column * tentRadius(ty) * .20;
          const w = tentRadius(ty) * .074;
          tentStuds.push(box(w * .74, w * 1.18, .012, 0, 0, 0)
            .rotateZ(Math.PI / 4).rotateX(-tentTilt).rotateY(a)
            .translate(Math.sin(a) * tr + Math.cos(a) * dx,
              ty, Math.cos(a) * tr - Math.sin(a) * dx));
          tentStudCount++;
        }
      }
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = k * TAU / 8;
    const ringY = 5.33;
    const rr = tentRadius(ringY) * .94 + .012;
    tentRings.push(new THREE.TorusGeometry(.030, .007, 5, 12)
      .rotateY(a).translate(Math.sin(a) * rr, ringY, Math.cos(a) * rr));
  }
  // S03 «Кокошники» 第4段：中央堂共120个，其中覆盖上层八面体的72个。
  // 72 = 8 octagon faces x 9 rows. The 4 former rows (32) are split into nine
  // smaller rows; the six tent rows (8 each = 48) stay untouched: 72 + 48 = 120.
  const octagonKokoshnikRows = 9;
  for (let i = 0; i < octagonKokoshnikRows; i++) {
    const t = i / (octagonKokoshnikRows - 1);
    const y = 2.28 + t * (3.17 - 2.28);
    const r = .68 * Math.cos(Math.PI / 8) - .001;
    const formWidth = .150 - t * .045;
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8;
      const form = semicircularArch(formWidth, .018, y, 0, 10);
      const inset = semicircularArch(formWidth * .8, .011, y + .006, 0, 10);
      centreTrim.push(relief(form, .037).translate(0, 0, r).rotateY(a));
      centreColor.push(relief(inset, .013).translate(0, 0, r + .037).rotateY(a));
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + Math.PI / 8;
    const at = (r: number, y: number): Point => [r * Math.sin(a), y, r * Math.cos(a)];
    centreTrim.push(bar(at(.662, 3.28), at(.194, 5.45), .025));
    for (let step = 0; step < 11; step++) {
      const t = (step + 1) / 12;
      const r = .662 - .468 * t;
      centreColor.push(box(.075 * (1 - t * .63), .078, .03, 0, 0, r).rotateZ(Math.PI / 4)
        .translate(0, 3.30 + t * 2.15, 0).rotateY(a));
    }
  }
  centreTrim.push(footprint(loop(.698, 8, Math.PI / 8), 3.29, .07), cylinder(.194, .191, .034, 0, 5.44, 0, 10));
  add('c02-central-octagon-and-tent', brick, mountain, 'structure', [0, .92, 0]);
  const tentTierMesh = add('c02-tiered-tent-cornices-and-pinnacles', lime, tentTiers, 'facade', [0, .92, 0]);
  if (tentTierMesh) tentTierMesh.userData.tierCount = tentTierYs.length;
  const tentKokoshnikMesh = add('c02-tiered-tent-kokoshnik-rows', lime, [...tentKokoshniki, ...centreTrim],
    'facade', [0, .92, 0]);
  if (tentKokoshnikMesh) {
    tentKokoshnikMesh.userData.rowCount = tentTierYs.length;
    tentKokoshnikMesh.userData.octagonRowCount = octagonKokoshnikRows;
  }
  const tentStudMesh = add('c02-tent-gilded-diamond-studs', gold, tentStuds, 'facade',
    [0, .92, 0], 'accent');
  if (tentStudMesh) {
    tentStudMesh.userData.studRows = tentTierYs.length;
    tentStudMesh.userData.studCount = tentStudCount;
  }
  const tentRingMesh = add('c02-tent-gold-eye-rings', gold, tentRings, 'facade',
    [0, .92, 0], 'accent');
  if (tentRingMesh) tentRingMesh.userData.ringCount = 8;

  // The tent neck just under the gilded onion carries a miniature white
  // arcade with green spandrel lozenges (visible in the Red Square photos).
  const crownArcade: Geometry[] = [];
  const crownGreen: Geometry[] = [];
  for (let k = 0; k < 8; k++) {
    const a = k * TAU / 8;
    crownArcade.push(relief(semicircularArch(.060, .022, 5.484, 0, 8), .020)
      .translate(0, 0, .176).rotateY(a));
    const ca = (k + .5) * TAU / 8;
    crownGreen.push(box(.026, .032, .012, 0, 0, 0).rotateZ(Math.PI / 4).rotateY(ca)
      .translate(Math.sin(ca) * .176, 5.505, Math.cos(ca) * .176));
  }
  crownArcade.push(cylinder(.183, .180, .010, 0, 5.478, 0, 24),
    cylinder(.176, .170, .008, 0, 5.548, 0, 24));
  const crownArcadeMesh = add('c02-crown-neck-arcade', lime, crownArcade, 'facade', [0, .92, 0]);
  if (crownArcadeMesh) crownArcadeMesh.userData.archCount = 8;
  add('c02-crown-neck-green-corners', green, [...centreColor, ...tentTiles, ...crownGreen],
    'facade', [0, .92, 0]);

  add('c02-gilded-main-crown', gold, [...onion(.192, .27, 0, 5.565, 0, 'fluted', 20).flat(),
    ...crosses(0, 5.82, 0, .18)], 'crown', [0, 1.62, 0], 'accent');

  const chapels: [string, number, number, number, number, number, THREE.Material, THREE.Material, Pattern][] = [
    ['c03-entry-jerusalem', -1.54, -.01, .652, 3.06, .93, green, claret, 'lozenge'],
    ['c03-cyprian-justinia', .04, -1.64, .600, 2.93, .92, azure, ivory, 'fluted'],
    ['c03-holy-trinity', 1.93, .01, .643, 3.15, .92, green, ochre, 'spiral'],
    ['c03-nicholas', .06, 1.69, .655, 3.37, .94, red, ivory, 'bands'],
    ['c04-gregory', -.76, -.99, .452, 2.47, .61, green, ochre, 'lozenge'],
    ['c04-three-patriarchs', 1.33, -.95, .446, 2.35, .66, green, red, 'spiral'],
    ['c04-alexander', 1.33, .93, .444, 2.46, .59, green, ochre, 'spiral'],
    ['c04-varlaam', -.77, .90, .458, 2.48, .69, ochre, green, 'lozenge'],
  ];
  const chapelCorniceBands: Geometry[] = [];
  const chapelGlassRecesses: Geometry[] = [];
  const chapelOtherDrumRibs: Geometry[] = [];
  for (const [id, x, z, radius, domeY, rise, color, accent, pattern] of chapels) {
    const octagonal = id.startsWith('c03');
    const bodyEnd = domeY - .39;
    const drumR = radius * .64;
    const lift: Point = [x * .19, .85, z * .19];
    const bodies: Geometry[] = [
      footprint(loop(radius, octagonal ? 8 : 4, Math.PI / (octagonal ? 8 : 4)), .763,
        bodyEnd - .763).translate(x, 0, z),
      cylinder(drumR * .88, drumR * .85, domeY - bodyEnd, x, bodyEnd, z, 12),
    ];
    const bands: Geometry[] = [];
    const drumRibs: Geometry[] = [];
    const trim: Geometry[] = [];
    const recesses: Geometry[] = [];
    const collar: Geometry[] = [];
    const sawteeth: Geometry[] = [];
    const diamondTiles: Geometry[] = [];
    const greenGables: Geometry[] = [];
    const gableTrim: Geometry[] = [];
    const gableBricks: Geometry[] = [];
    const rosetteFields: Geometry[] = [];
    const rosetteStars: Geometry[] = [];
    for (const y of [1.40, bodyEnd - .265, bodyEnd - .064, domeY - .044]) {
      bands.push(cylinder(y >= bodyEnd ? drumR + .021 : radius + .032,
        y >= bodyEnd ? drumR + .013 : radius + .021, .036, x, y, z, octagonal ? 8 : 12));
    }
    for (let k = 0; k < (octagonal ? 8 : 4); k++) {
      const angle = k * TAU / (octagonal ? 8 : 4);
      const dist = radius * Math.cos(Math.PI / (octagonal ? 8 : 4));
      const place = (g: Geometry) => g.rotateY(angle).translate(x, 0, z);
      const ribAngle = angle + Math.PI / (octagonal ? 8 : 4);
      const ribX = x + Math.sin(ribAngle) * drumR * .91;
      const ribZ = z + Math.cos(ribAngle) * drumR * .91;
      drumRibs.push(bar([ribX, bodyEnd + .015, ribZ], [ribX, domeY + .004, ribZ], .029, .046));
      const signWidth = radius * .46;
      for (const bottom of [1.43, bodyEnd - .36]) {
        const h = bottom < 1.5 ? Math.min(.55, bodyEnd - 1.55) : .212;
        const aperture = semicircularArch(signWidth * .43, h, bottom);
        const frame = semicircularArch(signWidth * .63, h + .012, bottom - .015);
        trim.push(place(frameWithHole(frame, aperture, .054).translate(0, 0, dist + .008)));
        recesses.push(place(relief(aperture, .013).translate(0, 0, dist + .011)));
      }
      const trimH = Math.max(.65, bodyEnd - 1.42);
      for (const s of [-1, 1]) trim.push(place(box(.022, trimH, .031, s * signWidth * .66, 1.415 + trimH / 2, dist + .016)));
      const crest = semicircularArch(signWidth + .063, .029, bodyEnd - .20);
      bands.push(place(relief(crest, .041).translate(0, 0, dist + .025)));
      const win = semicircularArch(.044, .108, bodyEnd + .032, 0, 6);
      const outer = semicircularArch(.074, .120, bodyEnd + .020, 0, 6);
      trim.push(place(frameWithHole(outer, win, .039).translate(0, 0, drumR * .85)));
      recesses.push(place(relief(win, .017).translate(0, 0, drumR * .86)));

      // Ivory kokošnik field, white border and a dark eight-point rosette.
      const fieldW = signWidth * .78;
      const fieldBase = bodyEnd - .188;
      const fieldArch = semicircularArch(fieldW, .020, fieldBase, 0, 12);
      const fieldOuter = semicircularArch(fieldW + .052, .026, fieldBase - .010, 0, 12);
      rosetteFields.push(
        place(frameWithHole(fieldOuter, fieldArch, .020).translate(0, 0, dist + .064)),
        place(relief(fieldArch, .012).translate(0, 0, dist + .066)),
      );
      const starY = fieldBase + .020 + fieldW * .25;
      for (const [deg, len] of [[0, 1], [45, .62], [90, 1], [135, .62]] as const) {
        rosetteStars.push(place(box(fieldW * .80 * len, .016, .012, 0, 0, 0)
          .rotateZ(deg * Math.PI / 180).translate(0, starY, dist + .082)));
      }
      rosetteStars.push(place(sphere(.016, 0, starY, dist + .086, 8, 6)));

      // Green-tiled triangular gable pediments cap every shoulder face.
      const gw = radius * (octagonal ? .60 : .52);
      const gh = octagonal ? .155 : .112;
      const gableBase = bodyEnd - .135;
      const gableGreen: Plan[] = [[-gw * .60, -.006], [gw * .60, -.006], [0, gh + .03]];
      const gableOuter: Plan[] = [[-gw / 2, 0], [gw / 2, 0], [0, gh]];
      const gableInner: Plan[] = [[-gw * .30, .018], [gw * .30, .018], [0, gh * .68]];
      greenGables.push(place(relief(gableGreen, .024).translate(0, gableBase, dist + .012)));
      gableTrim.push(place(frameWithHole(gableOuter, gableInner, .020)
        .translate(0, gableBase, dist + .030)));
      gableBricks.push(place(relief(gableInner, .018).translate(0, gableBase, dist + .040)));
    }
    const sides = octagonal ? 8 : 4;
    // Gold fringe under the painted onion dome, with hanging scallops.
    collar.push(cylinder(drumR * 1.065, drumR * 1.035, .042, x, domeY - .038, z, 24),
      cylinder(drumR * 1.12, drumR * 1.07, .012, x, domeY - .048, z, 24));
    for (let t = 0; t < sides * 3; t++) {
      const a = t * TAU / (sides * 3);
      collar.push(cylinder(0, .013, .030,
        x + Math.sin(a) * drumR * 1.08, domeY - .076, z + Math.cos(a) * drumR * 1.08, 4));
    }
    // White sawtooth frieze around the top of the drum, under the collar.
    sawteeth.push(cylinder(drumR + .018, drumR + .018, .010, x, domeY - .097, z, 24));
    for (let k = 0; k < sides; k++) {
      const a = k * TAU / sides;
      for (const step of [-1, 0, 1]) {
        const off = step * radius * .105;
        sawteeth.push(cylinder(0, .0125, .028,
          x + Math.sin(a) * (drumR + .021) + Math.cos(a) * off,
          domeY - .112,
          z + Math.cos(a) * (drumR + .021) - Math.sin(a) * off, 4));
      }
    }
    // Two white stone lozenge tiles per face on the four large drums.
    if (octagonal) {
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8;
        for (const step of [-1, 1]) {
          const off = step * radius * .098;
          diamondTiles.push(box(.048, .058, .014, 0, 0, 0).rotateZ(Math.PI / 4).rotateY(a)
            .translate(x + Math.sin(a) * drumR * 1.02 + Math.cos(a) * off,
              domeY - .142,
              z + Math.cos(a) * drumR * 1.02 - Math.sin(a) * off));
        }
      }
    }
    const head = crosses(x, domeY + rise - .009, z, octagonal ? .259 : .205);
    const [first, second] = onion(radius * .91, rise, x, domeY, z, pattern, octagonal ? 16 : 14);
    add(id + '-masonry', brick, bodies, 'structure', lift);
    chapelCorniceBands.push(...bands);
    chapelOtherDrumRibs.push(...drumRibs);
    add(id + '-window-reveals', lime, trim, 'facade', lift);
    chapelGlassRecesses.push(...recesses);
    const domeBodyMesh = add(id + '-dome-body', color, first, 'crown', lift, 'accent');
    if (domeBodyMesh) domeBodyMesh.userData.pattern = pattern;
    const domePatternMesh = add(id + '-dome-pattern', accent, second, 'crown', lift, 'accent');
    if (domePatternMesh) domePatternMesh.userData.pattern = pattern;
    add(id + '-cross', gold, head, 'crown', lift, 'accent');
    const collarMesh = add(id + '-gilded-dome-collar', gold, collar, 'crown', lift, 'accent');
    if (collarMesh) collarMesh.userData.scallopCount = sides * 3;
    const sawtoothMesh = add(id + '-drum-sawtooth-frieze', lime, sawteeth, 'facade', lift);
    if (sawtoothMesh) sawtoothMesh.userData.toothCount = sides * 3;
    if (diamondTiles.length) {
      const tileMesh = add(id + '-drum-diamond-tiles', lime, diamondTiles, 'facade', lift);
      if (tileMesh) tileMesh.userData.tileCount = 16;
    }
    const gablesMesh = add(id + '-shoulder-green-gables', green, greenGables, 'crown', lift);
    if (gablesMesh) gablesMesh.userData.gableCount = sides;
    add(id + '-shoulder-gable-trim', lime, gableTrim, 'facade', lift);
    add(id + '-shoulder-gable-bricks', brick, gableBricks, 'facade', lift);
    const rosetteFieldMesh = add(id + '-kokoshnik-rosette-fields', lime, rosetteFields, 'facade', lift);
    if (rosetteFieldMesh) rosetteFieldMesh.userData.rosetteCount = sides;
    const rosetteStarMesh = add(id + '-kokoshnik-rosette-stars', ink, rosetteStars,
      'facade', lift, 'accent');
    if (rosetteStarMesh) {
      rosetteStarMesh.userData.rosetteCount = sides;
      rosetteStarMesh.userData.starPoints = 8;
    }
  }
  add('c03-c04-chapel-cornice-bands', panel, [...chapelCorniceBands, ...chapelOtherDrumRibs], 'facade');
  add('c03-c04-chapel-window-glass', glass, chapelGlassRecesses, 'facade', [0, .52, 0], 'glazing');

  const lowerDoorSills: Geometry[] = [];
  const lowerDeepDoors: Geometry[] = [];
  const lowerLowRoofs: Geometry[] = [];
  const lowerWing = (id: string, x: number, z: number, w: number, h: number, domed: boolean) => {
    const right: Plan[] = [[-w / 2, -.45], [w / 2 - .17, -.45], [w / 2, -.30],
      [w / 2, .30], [w / 2 - .17, .45], [-w / 2, .45]];
    const shell = [footprint(right, .064, h - .064).translate(x, 0, z),
      footprint(right.map(([a, b]): Plan => [a * 1.068, b * 1.055]), h - .036, .075).translate(x, 0, z)];
    const door = semicircularArch(.288, .34, .094);
    const face = (g: Geometry) => g.rotateY(Math.PI / 2).translate(x + w / 2 + .008, 0, z);
    add(id + '-separate-low-masonry', brick, shell, 'structure', [.43, .16, 0]);
    lowerDoorSills.push(face(frameWithHole(semicircularArch(.368, .375, .076), door, .063)),
      face(box(.359, .048, .15, 0, .078, .050)));
    lowerDeepDoors.push(face(relief(door, .017)));
    lowerLowRoofs.push(footprint(right, h + .035, .061).translate(x, 0, z));
    if (domed) {
      const y = h + .19;
      const [main, detail] = onion(.20, .27, x + .14, y, z, 'lozenge', 12);
      add(id + '-dome', green, [cylinder(.145, .125, .12, x + .14, h + .070, z, 12), ...main], 'crown', [.43, .16, 0]);
      add(id + '-dome-accents', claret, detail, 'crown', [.43, .16, 0], 'accent');
      add(id + '-cross', gold, crosses(x + .14, y + .265, z, .12), 'crown', [.43, .16, 0], 'accent');
    }
  };
  lowerWing('c06-basil-1588', 1.98, -1.68, 1.29, .99, true);
  lowerWing('c07-john-1672', 2.14, .89, 1.10, .80, false);
  add('c06-c07-lower-door-and-sills', lime, lowerDoorSills, 'facade', [.43, .16, 0]);
  add('c06-c07-lower-deep-doors', glass, lowerDeepDoors, 'facade', [.43, .16, 0], 'recess');
  add('c07-john-1672-low-roof', green, lowerLowRoofs, 'crown', [.43, .16, 0]);

  // Two west stairs with double tents, plus the more modest north porch.
  const porchTentRibs: Geometry[] = [];
  const porchGildedDetails: Geometry[] = [];
  for (const [idx, [x, z, angle]] of [[-1.75, -2.17, Math.PI], [-1.76, 2.19, 0], [1.52, -2.30, Math.PI]].entries()) {
    const place = (g: Geometry) => g.rotateY(angle).translate(x, 0, z);
    const step: Geometry[] = [];
    const ribs: Geometry[] = [];
    const roof: Geometry[] = [];
    const frames: Geometry[] = [];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const y = .075 + i * (.692 / count);
      const depth = .074;
      step.push(place(box(.780, y, depth + .012, 0, y / 2, 1.12 - i * depth)));
    }
    // A raised porch deck closes the gap between the top tread and podklet.
    step.push(place(box(.780, .080, .72, 0, .727, .105)));
    for (const [i, run] of (idx === 2 ? [.57] : [.22, .77]).entries()) {
      const h = i === 0 ? .73 : .54;
      const spring = h + .35;
      // Make every porch pier a full-height support from the ground to the
      // canopy. Starting the box at y=.24 left its base visually hanging
      // behind the stepped flight in low oblique views.
      const columnHeight = h + .516;
      for (const side of [-1, 1]) {
        ribs.push(place(box(.12, columnHeight, .17, side * .295, columnHeight / 2, run)));
        for (const y of [.29, .48, h + .20]) frames.push(place(box(.12, .023, .188, side * .295, y, run)));
      }
      // The brick arch wall and white stone surround must run continuously to
      // the ground, crossing the stepped flight instead of stopping above it.
      // Extending the legs (and lowering the arch springs by the same amount)
      // keeps every arch head at its previous height while giving the whole
      // portal a grounded base.
      const surround: Plan[] = [[-.368, 0], [.368, 0], [.368, spring + .19], [-.368, spring + .19]];
      if (idx < 2) {
        // The west (Red Square) stairs open through a twin-arch portal with a
        // suspended central mullion; the modest north porch stays single-arched.
        const archSpring = h + .06;
        const bay = .217;
        const left = semicircularArch(bay, archSpring, .02, -.116, 8);
        const right = semicircularArch(bay, archSpring, .02, .116, 8);
        ribs.push(place(frameWithHoles(surround, [left, right], .098).translate(0, 0, run + .19)));
        frames.push(place(frameWithHoles(semicircularArch(.517, h + .079, 0), [left, right], .028)
          .translate(0, 0, run + .282)));
        const archTop = .02 + archSpring + bay / 2;
        frames.push(place(box(.030, archTop - .02, .11, 0, (archTop + .02) / 2, run + .24)));
        frames.push(place(sphere(.022, 0, archSpring + .02 - .045, run + .30, 8, 6)));
      } else {
        const doorway = semicircularArch(.46, h + .06, .02);
        ribs.push(place(frameWithHole(surround, doorway, .098).translate(0, 0, run + .19)));
        frames.push(place(frameWithHole(semicircularArch(.517, h + .079, 0), doorway, .028)
          .translate(0, 0, run + .282)));
      }
      frames.push(place(box(.737, .027, .12, 0, spring + .132, run + .244)),
        place(box(.759, .027, .15, 0, spring + .176, run + .215)));
      roof.push(place(cylinder(.503, .017, .63, 0, spring + .16, 0, 4)
        .rotateY(Math.PI / 4).translate(0, 0, run)));
      // White ribs follow each apex-to-corner hip; a gilded finial crowns the
      // pyramid and a thin gold valance marks the eave (red-square-2009).
      const apex = spring + .79;
      const eave = .503 * Math.SQRT1_2;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        porchTentRibs.push(place(bar([0, apex - .012, run],
          [sx * eave, spring + .16, run + sz * eave], .020)));
      }
      porchGildedDetails.push(
        place(sphere(.026, 0, apex + .022, run, 8, 6)),
        place(cylinder(.004, .010, .095, 0, apex + .035, run, 6)),
        place(box(.69, .020, .026, 0, spring + .158, run + eave - .013)),
        place(box(.69, .020, .026, 0, spring + .158, run - eave + .013)),
        place(box(.026, .020, .69, eave - .013, spring + .158, run)),
        place(box(.026, .020, .69, -eave + .013, spring + .158, run)),
      );
    }
    add('c09-porch-' + idx + '-treads', rock, step, 'structure', [x * .27, .38, z * .22]);
    add('c09-porch-' + idx + '-open-arches', panel, ribs, 'facade', [x * .27, .38, z * .22]);
    add('c09-porch-' + idx + '-stone-frames', lime, frames, 'facade', [x * .27, .38, z * .22]);
    const tentRoofMesh = add('c09-porch-' + idx + '-tent-roofs', green, roof, 'crown',
      [x * .27, .38, z * .22]);
    if (tentRoofMesh) tentRoofMesh.userData.tentCount = idx === 2 ? 1 : 2;
  }
  const porchRibMesh = add('c09-porch-tent-ribs', lime, porchTentRibs, 'crown');
  if (porchRibMesh) porchRibMesh.userData.tentCount = 5;
  const porchGiltMesh = add('c09-porch-gilded-eaves-and-finials', gold, porchGildedDetails,
    'crown', [0, 1.85, 0], 'accent');
  if (porchGiltMesh) porchGiltMesh.userData.finialCount = 5;

  const bx = 2.43;
  const bz = 1.76;
  const turn = (g: Geometry) => g.rotateY(-.23).translate(bx, 0, bz);
  const lower = [turn(box(1.05, .71, 1.03, 0, .40, 0)), turn(box(.85, .67, .89, 0, 1.11, 0)),
    turn(footprint(loop(.53, 8, Math.PI / 8), 1.43, .16))];
  const belfryTrim: Geometry[] = [];
  const belfryRecesses: Geometry[] = [];
  for (let face = 0; face < 4; face++) {
    const angle = face * Math.PI / 2;
    const ground = semicircularArch(.23, .30, .19, 0, 10);
    const groundSurround = semicircularArch(.30, .33, .15, 0, 10);
    const upper = semicircularArch(.15, .17, .94, 0, 9);
    const upperSurround = semicircularArch(.205, .20, .91, 0, 9);
    belfryTrim.push(turn(frameWithHole(groundSurround, ground, .035)
      .rotateY(angle).translate(0, 0, .516)),
    turn(frameWithHole(upperSurround, upper, .028)
      .rotateY(angle).translate(0, 0, .446)));
    belfryRecesses.push(turn(relief(ground, .018).rotateY(angle).translate(0, 0, .506)),
      turn(relief(upper, .016).rotateY(angle).translate(0, 0, .436)));
  }
  const belfryPiers: Geometry[] = [];
  for (const x of [-.485, .485]) {
    for (const z of [-.475, .475]) {
      belfryPiers.push(turn(box(.070, .64, .072, x, .42, z)));
    }
  }
  belfryPiers.push(turn(box(1.08, .040, .075, 0, .765, -.49)),
    turn(box(1.08, .040, .075, 0, .765, .49)),
    turn(box(.075, .040, 1.06, -.51, .765, 0)),
    turn(box(.075, .040, 1.06, .51, .765, 0)),
    turn(box(.88, .036, .065, 0, 1.455, -.415)),
    turn(box(.88, .036, .065, 0, 1.455, .415)),
    turn(box(.065, .036, .90, -.435, 1.455, 0)),
    turn(box(.065, .036, .90, .435, 1.455, 0)));
  const open: Geometry[] = [];
  const coloured: Geometry[] = [];
  const tent: Geometry[] = [];
  const casing: Geometry[] = [];
  const rails: Geometry[] = [];
  const belfryPinnacles: Geometry[] = [];
  const belfryPinnacleTips: Geometry[] = [];
  const belfryTentGilt: Geometry[] = [];
  let belfryLatticeCount = 0;
  const lowerR = .50;
  const upperR = .092;
  const lean = Math.atan2((lowerR - upperR) * Math.cos(Math.PI / 8), 1.17);
  const slant = 1.17 / Math.cos(lean);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    const hole = semicircularArch(.233, .30, 1.57, 0, 9);
    const wall: Plan[] = [[-.172, 1.54], [.172, 1.54], [.172, 2.15], [-.172, 2.15]];
    open.push(turn(frameWithHole(wall, hole, .092).translate(0, 0, .411).rotateY(a)),
      turn(box(.067, .56, .113, .139, 1.84, .45).rotateY(a)));
    // Wrought-iron rails across the bell-floor openings.
    rails.push(
      turn(box(.246, .016, .016, 0, 1.744, .458).rotateY(a)),
      turn(box(.246, .012, .014, 0, 1.612, .458).rotateY(a)),
    );
    for (const dx of [-.088, -.044, 0, .044, .088]) {
      rails.push(turn(box(.010, .126, .010, dx, 1.678, .458).rotateY(a)));
    }
    coloured.push(turn(frameWithHole(semicircularArch(.311, .322, 1.55), hole, .035)
      .translate(0, 0, .503).rotateY(a)));
    const lower = lowerR * Math.sin(Math.PI / 8);
    const upper = upperR * Math.sin(Math.PI / 8);
    const face = (g: Geometry) => turn(g.rotateX(-lean).translate(0, 2.197, lowerR * Math.cos(Math.PI / 8)).rotateY(a));
    const skin = new THREE.Shape([new THREE.Vector2(-lower, 0), new THREE.Vector2(lower, 0),
      new THREE.Vector2(upper, slant), new THREE.Vector2(-upper, slant)]);
    for (const t of [.10, .29, .48]) {
      const y = t * slant;
      const aperture = semicircularArch(.066, .076, y, 0, 8);
      skin.holes.push(new THREE.Path(aperture.map(([x, y]) => new THREE.Vector2(x, y))));
      const outside: Plan[] = [[-.049, y - .012], [.049, y - .012], [.049, y + .096],
        [0, y + .143], [-.049, y + .096]];
      casing.push(face(frameWithHole(outside, aperture, .024).translate(0, 0, .012)));
    }
    tent.push(face(new THREE.ExtrudeGeometry(skin, { depth: .017, bevelEnabled: false })));
    coloured.push(face(bar([-lower, 0, .018], [-upper, slant, .018], .015)));
    // Pale lozenge lattice over the green tent faces (bell-2017 photo).
    for (const t of [.035, .235, .43, .60, .74, .86]) {
      const w = lower + (upper - lower) * t;
      for (const column of [-1, 0, 1]) {
        coloured.push(face(box(w * .21, w * .21, .011, 0, 0, 0)
          .rotateZ(Math.PI / 4).translate(column * w * .48, t * slant, .021)));
        belfryLatticeCount++;
      }
    }
    // Scalloped white kokoshniki wrap the foot of the tent above the arches.
    coloured.push(
      turn(relief(semicircularArch(.30, .135, 2.128, 0, 10), .029).translate(0, 0, .493).rotateY(a)),
      turn(relief(semicircularArch(.19, .105, 2.156, 0, 10), .012).translate(0, 0, .523).rotateY(a)),
    );
    // Gilded arris ribs alternate with the white ones on the tent edges.
    belfryTentGilt.push(face(bar([-lower, .008, .030], [-upper, slant, .030], .012)));
  }
  const pinnacleR = .47 / Math.SQRT2;
  for (const x of [-pinnacleR, pinnacleR]) {
    for (const z of [-pinnacleR, pinnacleR]) {
      belfryPinnacles.push(turn(cylinder(.022, .066, .155, x, 2.123, z, 6)),
        turn(cylinder(.006, .026, .075, x, 2.278, z, 6)));
      belfryPinnacleTips.push(turn(sphere(.032, x, 2.37, z, 8, 6)));
    }
  }
  add('c10-southeast-belfry-base', brick, lower, 'structure', [.59, .62, .42]);
  add('c10-belfry-white-stone-frames', lime, [...belfryTrim, ...belfryPiers], 'facade', [.59, .62, .42]);
  add('c10-belfry-recessed-lower-arches', glass, belfryRecesses, 'facade', [.59, .62, .42], 'recess');
  add('c10-open-bell-arches', panel, open, 'facade', [.59, .62, .42]);
  const railMesh = add('c10-belfry-wrought-iron-rails', iron, rails, 'facade', [.59, .62, .42]);
  if (railMesh) railMesh.userData.sideCount = 8;
  add('c10-belfry-pinnacle-tips', gold, belfryPinnacleTips, 'crown', [.59, .62, .42], 'accent');
  add('c10-bells', bronze, [turn(cylinder(.144, .069, .237, 0, 1.65, 0, 14)),
    turn(bar([0, 1.88, 0], [0, 2.15, 0], .037))], 'facade', [.59, .62, .42]);
  add('c10-belfry-tent-and-flashings', green, [
    turn(footprint(loop(.525, 8, Math.PI / 8), 2.136, .064)),
    ...tent, ...onion(.147, .209, bx, 3.395, bz, 'fluted', 10).flat(),
  ], 'crown', [.59, .62, .42]);

  // The green onion rests on a gilded collar and a tiny white arcaded neck.
  const belfryCollar: Geometry[] = [
    cylinder(.119, .112, .026, bx, 3.360, bz, 20),
    cylinder(.124, .119, .023, bx, 3.376, bz, 20),
  ];
  const belfryCrownArcade: Geometry[] = [
    cylinder(.112, .106, .050, bx, 3.305, bz, 16),
    cylinder(.116, .112, .008, bx, 3.348, bz, 24),
  ];
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    belfryCrownArcade.push(relief(semicircularArch(.055, .018, 3.310, 0, 8), .014)
      .translate(0, 0, .108).rotateY(a).translate(bx, 0, bz));
  }
  const belfryCollarMesh = add('c10-belfry-crown-collar', gold, belfryCollar, 'crown',
    [.59, .62, .42], 'accent');
  if (belfryCollarMesh) belfryCollarMesh.userData.scallopCount = 16;
  const belfryArcadeMesh = add('c10-belfry-crown-arcade', lime, belfryCrownArcade, 'crown',
    [.59, .62, .42]);
  if (belfryArcadeMesh) belfryArcadeMesh.userData.archCount = 8;

  add('c10-lucarne-red-frames', brick, casing, 'crown', [.59, .62, .42]);
  const colouredMesh = add('c10-coloured-lucarnes', lime, [...coloured, ...belfryPinnacles],
    'crown', [.59, .62, .42]);
  if (colouredMesh) {
    colouredMesh.userData.latticeCount = belfryLatticeCount;
    colouredMesh.userData.kokoshnikCount = 8;
    colouredMesh.userData.pinnacleCount = 4;
  }
  const tentGiltMesh = add('c10-belfry-gilded-tent-ribs', gold, belfryTentGilt,
    'crown', [.59, .62, .42], 'accent');
  if (tentGiltMesh) tentGiltMesh.userData.ribCount = 8;
  add('c10-belfry-cross', gold, crosses(bx, 3.594, bz, .168), 'crown', [.59, .62, .42], 'accent');
}
