import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar, box, bunch, cylinder, frameWithHole, gridSurface, lathe, relief, shape, sphere, stone,
  type Plan, type Point,
} from '../engine/architecturalGeometry';

const scale = 26;
const TAU = Math.PI * 2;
const width = 268 / scale;
const depth = 123 / scale;
const eastPortal = 1.47 - depth;

function rectangle(x0: number, y0: number, x1: number, y1: number): Plan[] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

function lancet(center: number, bottom: number, width: number, height: number, rise: number): Plan[] {
  const half = width / 2;
  const shoulder = bottom + height - rise;
  const points: Plan[] = [[center - half, bottom], [center + half, bottom]];
  for (let j = 0; j <= 12; j++) {
    const u = j / 6 - 1;
    const t = 1 - Math.abs(u);
    points.push([center - u * half, shoulder + rise * Math.sin(t * Math.PI * .38) / Math.sin(Math.PI * .38)]);
  }
  return points;
}

function roundArch(center: number, bottom: number, width: number, height: number, steps = 14): Plan[] {
  const half = width / 2;
  const spring = bottom + height - half;
  const points: Plan[] = [[center - half, bottom], [center + half, bottom], [center + half, spring]];
  for (let j = 1; j < steps; j++) {
    const angle = j * Math.PI / steps;
    points.push([center + Math.cos(angle) * half, spring + Math.sin(angle) * half]);
  }
  points.push([center - half, spring]);
  return points;
}

function circlePlan(cx: number, cy: number, radius: number, steps = 18): Plan[] {
  return Array.from({ length: steps }, (_, j): Plan => [
    cx + Math.cos(j * TAU / steps) * radius,
    cy + Math.sin(j * TAU / steps) * radius,
  ]);
}

// A stone screen with several independent tracery openings (frameWithHole only takes one hole).
function plateWithHoles(outer: Plan[], holes: Plan[][], depth: number) {
  const outline = shape(outer);
  for (const hole of holes) outline.holes.push(shape(hole));
  return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
}

export function buildHungarianParliament(ctx: ArchitectureBuilderContext) {
  // The long axis is X. The river is +Z, the square and the public entrance are -Z.
  const wall = stone(ctx, 0xada08f, .89, 0, 'sandstone');
  const frame = stone(ctx, 0xc2b5a2, .86, 0, 'sandstone');
  const base = stone(ctx, 0x948775, .94, 0, 'masonry');
  const brick = stone(ctx, 0xb6987b, .92, 0, 'masonry');
  // 2025 photographs: the broad roofs read as dark brown-grey slate, while the
  // ribbed central cupola keeps a distinctly warmer russet tone.
  const roof = stone(ctx, 0x4a4540, .82, .04, 'masonry');
  const dome = stone(ctx, 0x6c473a, .70, .12, 'masonry');
  const crest = stone(ctx, 0x363732, .54, .43, 'wroughtIron');
  const bronze = stone(ctx, 0x776b58, .56, .48, 'bronze');
  const glass = ctx.registerNightGlow(stone(ctx, 0x40474a, .25, .10, 'architecturalGlass'), 0xffcd89, .85, .02);
  const water = stone(ctx, 0x334851, .25, .10, 'water');
  const baseLift: Point = [0, -.25, .05];
  const bodyLift: Point = [0, .37, 0];
  const roofLift: Point = [0, .89, 0];
  const domeLift: Point = [0, 1.35, 0];
  const entryLift: Point = [0, .12, -.44];
  const add = (id: string, mat: THREE.Material, geos: THREE.BufferGeometry[], layer: ArchLayer, lift: Point,
    role: Parameters<typeof bunch>[5] = 'stone', meta?: Record<string, unknown>) => {
    const mesh = bunch(ctx, mat, geos, layer, lift, role);
    if (mesh) {
      mesh.name = 'hungarian-parliament:' + id;
      if (meta) Object.assign(mesh.userData, meta);
    }
    return mesh;
  };

  add('c01-embankment-and-square', base, [
    box(width + .54, .08, 5.71, 0, .04, -.44),
    box(width + .38, .080, .72, 0, -.004, 2.12),
    box(width + .42, .066, .72, 0, .034, 1.97),
    box(width + .34, .083, .72, 0, .072, 1.82),
    box(width + .22, .022, .71, 0, .089, eastPortal - .08),
  ], 'foundation', baseLift);
  add('c01-danube-cut-water-edge', water, [box(width + .54, .031, .66, 0, -.036, 2.73)],
    'foundation', baseLift, 'glazing');

  const shells: THREE.BufferGeometry[] = [];
  const mouldings: THREE.BufferGeometry[] = [];
  const glazing: THREE.BufferGeometry[] = [];
  const yardWalls: THREE.BufferGeometry[] = [];
  const yardPanes: THREE.BufferGeometry[] = [];
  const roofs: THREE.BufferGeometry[] = [];
  const roofSeams: THREE.BufferGeometry[] = [];
  const towers: THREE.BufferGeometry[] = [];
  const spires: THREE.BufferGeometry[] = [];
  const gablets: THREE.BufferGeometry[] = [];
  const statues: THREE.BufferGeometry[] = [];
  const niches: THREE.BufferGeometry[] = [];
  const sill = .09;
  const galleryRibs: THREE.BufferGeometry[] = [];
  const crownGallery: THREE.BufferGeometry[] = [];
  const balustrades: THREE.BufferGeometry[] = [];
  const shields: THREE.BufferGeometry[] = [];
  const ridgeCrest: THREE.BufferGeometry[] = [];
  const spireCrockets: THREE.BufferGeometry[] = [];
  let spireCount = 0;
  const greatLoggia: THREE.BufferGeometry[] = [];
  const greatLoggiaGlass: THREE.BufferGeometry[] = [];
  const deepEntranceLiners: THREE.BufferGeometry[] = [];
  let pairedWindowBays = 0;
  let sideEntranceBays = 0;
  const facade = (x: number, z: number, span: number, yaw: number, bays: number, high: number,
    grand = false, openArcade = false, grandLoggia = false, entranceBay = -1) => {
    const pose = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    const spacing = span / bays;
    // Only the tall river-facing central block (and its corner returns) carries
    // the great round-arched loggia seen in the Danube and Kossuth photographs.
    const great = grandLoggia;
    const tiers = grand ? [.09, .31, .53, 1.02, high] : [.09, .31, .53, .91, high];
    for (const y of [sill + .027, .31, .53, tiers[3], high]) {
      // A side-arch bay must stay open: split the string courses that would
      // otherwise cross the arch, keeping the sill/entablature bands intact.
      if (entranceBay >= 0 && y < tiers[3] - .02) {
        const gapStart = -span / 2 + entranceBay * spacing;
        const gapEnd = gapStart + spacing;
        if (gapStart > -span / 2) {
          mouldings.push(pose(box(gapStart + span / 2, .026, .096, (gapStart - span / 2) / 2, y, .012)));
        }
        if (gapEnd < span / 2) {
          mouldings.push(pose(box(span / 2 - gapEnd, .026, .096, (gapEnd + span / 2) / 2, y, .012)));
        }
      } else {
        mouldings.push(pose(box(span + .019, .026, .096, 0, y, .012)));
      }
    }
    for (let i = 0; i <= bays; i++) {
      const px = i * spacing - span / 2;
      mouldings.push(pose(box(.045, high - .14, .064, px, (.14 + high) / 2, .040)),
        pose(box(.067, .137, .074, px, .179, .05)), pose(box(.063, .025, .073, px, high - .086, .049)));
      if (i % 2 === 0 && i > 0 && i < bays) {
        towers.push(pose(cylinder(.031, .007, .156, px, high + .021, .034, 6)));
      }
      if (i === bays) continue;
      const wx = px + spacing / 2;
      for (let j = 0; j < 4; j++) {
        const a = tiers[j];
        const b = tiers[j + 1];
        if (entranceBay === i && j < 3) {
          // The Kossuth Square photograph shows one tall round-arched side
          // entrance at the outer bay each side of the central portal: a real
          // opening through the three lower tiers, not a glazed window.
          if (j === 0) {
            const archBottom = .105;
            const archTop = tiers[3] - .006;
            const archWidth = spacing * .86;
            const archHeight = archTop - archBottom;
            const arch = roundArch(wx, archBottom, archWidth, archHeight, 16);
            shells.push(pose(frameWithHole(rectangle(px, a, px + spacing, tiers[3]), arch, .106)
              .translate(0, 0, -.106)));
            mouldings.push(
              pose(frameWithHole(roundArch(wx, archBottom - .012, archWidth + .032, archHeight + .022, 16),
                arch, .026).translate(0, 0, .002)),
              pose(box(archWidth + .040, .017, .060, wx, archBottom - .012, .004)),
              // A recessed rere-arch and twin colonnettes give the opening depth.
              pose(frameWithHole(roundArch(wx, archBottom, archWidth * .84, archHeight * .94, 16),
                roundArch(wx, archBottom, archWidth * .68, archHeight * .84, 16), .026).translate(0, 0, -.058)),
            );
            for (const side of [-1, 1]) {
              const sx = wx + side * archWidth * .26;
              mouldings.push(
                pose(cylinder(.013, .011, archHeight * .56, sx, archBottom, -.088, 10)),
                pose(box(.032, .012, .032, sx, archBottom + .006, -.088)),
                pose(box(.036, .014, .036, sx, archBottom + archHeight * .56, -.088)),
              );
            }
            deepEntranceLiners.push(pose(relief(arch, .016).translate(0, 0, -.102)));
            sideEntranceBays++;
          }
          continue;
        }
        if (great && j === 3) {
          const archBottom = a + (b - a) * .10;
          const archWidth = spacing * .84;
          const archHeight = (b - a) * .79;
          const arch = roundArch(wx, archBottom, archWidth, archHeight, 14);
          shells.push(pose(frameWithHole(rectangle(px, a, px + spacing, b), arch, .106).translate(0, 0, -.106)));
          mouldings.push(
            pose(frameWithHole(roundArch(wx, archBottom - .008, archWidth + .028, archHeight + .036, 14), arch, .021)
              .translate(0, 0, .002)),
            pose(box(archWidth + .05, .014, .05, wx, archBottom - .008, .004)),
          );
          // Two tall lancets and a rose oculus fill each round-headed bay.
          const twinW = spacing * .145;
          const twinH = (b - a) * .435;
          const twinRise = twinW * .58;
          const twinY = archBottom + (b - a) * .07;
          const twinOffset = spacing * .025 + twinW / 2;
          const left = lancet(wx - twinOffset, twinY, twinW, twinH, twinRise);
          const right = lancet(wx + twinOffset, twinY, twinW, twinH, twinRise);
          const roseRadius = spacing * .135;
          const roseY = twinY + twinH + (b - a) * .07;
          const rose = circlePlan(wx, roseY, roseRadius, 18);
          greatLoggia.push(pose(plateWithHoles(arch, [left, right, rose], .032).translate(0, 0, -.066)));
          greatLoggiaGlass.push(
            pose(relief(left, .014).translate(0, 0, -.066)),
            pose(relief(right, .014).translate(0, 0, -.066)),
            pose(relief(circlePlan(wx, roseY, roseRadius * 1.02, 18), .014).translate(0, 0, -.066)),
          );
          greatLoggia.push(
            pose(box(spacing * .022, twinH - twinRise * .35, .026, wx,
              twinY + (twinH - twinRise * .35) / 2, -.046)),
            pose(box(spacing * .09, .008, .022, wx, roseY + roseRadius + .008, -.034)),
          );
          for (const side of [-1, 1]) {
            const shaftX = wx + side * spacing * .182;
            greatLoggia.push(
              pose(cylinder(.0075, .0070, (b - a) * .50, shaftX, archBottom + (b - a) * .04, .014, 8)),
              pose(box(.026, .012, .026, shaftX, archBottom + (b - a) * .555, .014)),
              pose(box(.022, .010, .024, shaftX, archBottom + (b - a) * .04, .014)),
            );
          }
          continue;
        }
        const h = (b - a) * (j === 2 ? .83 : .62);
        const open = openArcade && j === 2;
        const w = Math.min(spacing * (open ? .82 : j === 2 ? .64 : .52), .175);
        const y = a + (b - a) * .16;
        const arch = j === 2 ? h * .32 : h * .30;
        const inner = lancet(wx, y, w, h, arch);
        shells.push(pose(frameWithHole(rectangle(px, a, px + spacing, b), inner, .106).translate(0, 0, -.106)));
        mouldings.push(pose(frameWithHole(lancet(wx, y - .010, w + .029, h + .024, arch + .009), inner, .021)
          .translate(0, 0, .002)),
          pose(box(w + .032, .015, .05, wx, y - .012, .005)));
        if (open) {
          const post = x + px;
          galleryRibs.push(cylinder(.019, .016, h - arch + .014, post, y, z + .026),
            cylinder(.025, .023, .021, post, y + h - arch - .008, z + .026));
          for (let k = 2; k < inner.length; k++) {
            const [u, v] = inner[k - 1];
            const [p, q] = inner[k];
            if (u !== p || v !== q) galleryRibs.push(bar([x + u, v, z - .114], [x + p, q, z - .114], .018, .017));
          }
          continue;
        }
        if (j === 2 || j === 3) {
          // 2025 facade photographs: the two upper tiers are biforate, i.e.
          // two separate lights under one pointed hood, not one lancet with a
          // thin applied mullion. Cut both openings through the wall screen.
          const gap = w * .20;
          const lightW = (w - gap) / 2;
          const offset = (lightW + gap) / 2;
          const lightH = h * .985;
          const left = lancet(wx - offset, y, lightW, lightH, arch);
          const right = lancet(wx + offset, y, lightW, lightH, arch);
          shells.push(pose(plateWithHoles(rectangle(px, a, px + spacing, b), [left, right], .106)
            .translate(0, 0, -.106)));
          mouldings.push(
            pose(frameWithHole(lancet(wx, y - .010, w + .029, h + .024, arch + .009),
              lancet(wx, y - .003, w + .004, h + .006, arch), .021).translate(0, 0, .002)),
            pose(box(w + .032, .015, .05, wx, y - .012, .005)),
            pose(box(.010, lightH - arch * .66, .030, wx, y + (lightH - arch * .66) / 2, -.036)),
          );
          glazing.push(
            pose(relief(left, .012).translate(0, 0, -.084)),
            pose(relief(right, .012).translate(0, 0, -.084)),
          );
          pairedWindowBays++;
          continue;
        }
        mouldings.push(pose(box(.011, h - arch * .63, .035, wx, y + (h - arch * .63) / 2, -.031)));
        if (j === 2) {
          mouldings.push(pose(box(w * .98, .012, .033, wx, y + .56 * h, -.03)));
          for (const sign of [-1, 1]) {
            mouldings.push(pose(bar([wx + sign * w * .31, y + h * .56, -.014],
              [wx, y + h * .84, -.014], .010, .013)));
          }
        }
        glazing.push(pose(relief(inner, .012).translate(0, 0, -.084)));
      }
      // A carved balustrade runs across the sill of the great upper windows.
      const railBase = tiers[3] + .008;
      const balusterHeight = .019;
      for (let k = 1; k <= 6; k++) {
        balustrades.push(pose(box(.010, balusterHeight, .019,
          px + spacing * k / 7, railBase + balusterHeight / 2, .046)));
      }
      balustrades.push(pose(box(spacing - .006, .008, .030, wx,
        railBase + balusterHeight + .005, .044)));
      // A heraldic shield sits in every spandrel under the balustrade.
      const shieldW = Math.min(.040, spacing * .42);
      const shieldY = tiers[3] - .049;
      // An open arcade has no wall behind the bay-centre spandrel; seat those
      // shields on the pier that carries the arch instead of in the void.
      const shieldX = openArcade ? px : wx;
      shields.push(pose(relief([
        [shieldX - shieldW / 2, shieldY + shieldW * .48], [shieldX + shieldW / 2, shieldY + shieldW * .48],
        [shieldX + shieldW * .46, shieldY - shieldW * .08], [shieldX, shieldY - shieldW * .55],
        [shieldX - shieldW * .46, shieldY - shieldW * .08],
      ], .012).translate(0, 0, 0)));
      if (!grand) {
        // The real parapet is a pierced Gothic gallery, not a flat cornice.
        const galleryY = high + .008;
        const galleryH = .108;
        const arch = lancet(wx, galleryY + .018, spacing * .56, galleryH - .024, .032);
        crownGallery.push(
          pose(frameWithHole(rectangle(px, galleryY, px + spacing, galleryY + galleryH), arch, .032)
            .translate(0, 0, -.036)),
          pose(box(.008, galleryH - .026, .026, wx, galleryY + galleryH / 2, 0)),
        );
      }
    }
    if (!grand) {
      crownGallery.push(
        pose(box(span + .019, .011, .060, 0, high + .014, .012)),
        pose(box(span + .019, .011, .060, 0, high + .116, .012)),
      );
    }
    if (openArcade) shells.push(pose(box(span, .024, .227, 0, .556, -.121)),
      pose(box(span, .024, .227, 0, .847, -.121)), pose(box(span, .297, .045, 0, .700, -.233)));
  };

  const half = width / 2;
  const naveHigh = 1.105;
  const chamber = 2.41;
  const chamberHigh = 1.365;
  const sideEnds = 4.65;
  for (const sign of [-1, 1]) {
    facade(sign * 4.59, 1.12, 1.13, 0, 5, 1.26);
    facade(sign * 3.55, .912, .97, 0, 6, naveHigh, false, true);
    facade(sign * chamber, 1.085, 1.31, 0, 5, chamberHigh, true);
    facade(sign * 1.36, .915, .79, 0, 5, naveHigh, false, true);
    facade(sign * 4.59, -.782, 1.13, Math.PI, 5, 1.26);
    facade(sign * 3.56, -.64, .99, Math.PI, 6, naveHigh);
    facade(sign * chamber, -.858, 1.32, Math.PI, 5, chamberHigh, true);
    facade(sign * 1.434, -.687, .628, Math.PI, 4, naveHigh);
    facade(sign * (half - .035), .13, 1.91, sign * Math.PI / 2, 9, 1.214);
    for (const [x, length, z, b, t] of [
      [1.023, .95, -1.187, 5, naveHigh], [1.044, .77, -2.083, 5, 1.18], [1.36, .82, -2.76, 5, 1.25],
      [4.025, .204, 1.016, 1, 1.25], [3.067, .174, .997, 1, chamberHigh], [1.757, .17, .999, 1, chamberHigh],
    ]) facade(sign * x, z, length, sign * Math.PI / 2, b, t);
    facade(sign * .949, eastPortal + .137, .836, Math.PI, 3, 1.29, false, false, false, sign > 0 ? 0 : 2);
  }
  facade(0, 1.41, 1.93, 0, 7, 1.414, true, false, true);
  facade(0, 1.065, 1.93, Math.PI, 7, 1.23, true);
  facade(.965, 1.24, .348, Math.PI / 2, 2, 1.414, true, false, true);
  facade(-.965, 1.24, .348, -Math.PI / 2, 2, 1.414, true, false, true);

  // Ten open courts read from the first-floor plan and its documented courtyard total.
  const courtyards: Plan[][] = [];
  for (const sign of [-1, 1]) {
    for (const [cx, cz, w, d] of [
      [3.67, .205, .91, .93], [2.48, .63, .44, .25], [2.48, -.515, .44, .23],
      [1.39, -.209, .45, .57], [.611, -1.59, .40, 1.11],
    ]) {
      const x = cx * sign;
      const plan = rectangle(x - w / 2, cz - d / 2, x + w / 2, cz + d / 2);
      courtyards.push(plan);
      yardWalls.push(box(w + .07, .034, d + .07, x, .136, cz));
      for (let face = 0; face < 4; face++) {
        const span = face % 2 ? d : w;
        const offset = (face % 2 ? w : d) / 2;
        const yaw = Math.PI * face / 2;
        const pose = (g: THREE.BufferGeometry) => g.translate(0, 0, -offset).rotateY(yaw).translate(x, 0, cz);
        const bays = Math.max(2, Math.round(span * 6));
        const spacing = span / bays;
        for (let col = 0; col < bays; col++) {
          const left = -span / 2 + spacing * col;
          for (let row = 0; row < 3; row++) {
            const y = .153 + row * .285;
            const hole = lancet(left + spacing / 2, y + .065, spacing * .51, .161, .041);
            yardWalls.push(pose(frameWithHole(rectangle(left, y, left + spacing, y + .285), hole, .049)
              .translate(0, 0, -.049)));
            yardPanes.push(pose(relief(hole, .012).translate(0, 0, -.045)));
          }
        }
      }
    }
  }
  const mainPlan: Plan[] = [[-half, -.81], [-1.015, -.81], [-1.015, eastPortal + .63], [-1.36, eastPortal + .63],
    [-1.36, eastPortal + .13], [1.36, eastPortal + .13], [1.36, eastPortal + .63], [1.015, eastPortal + .63],
    [1.015, -.81], [half, -.81], [half, 1.10], [.965, 1.10], [.965, 1.41], [-.965, 1.41], [-.965, 1.1], [-half, 1.1]];
  const floor = shape(mainPlan.map(([x, z]): Plan => [x, -z]));
  for (const court of courtyards) floor.holes.push(shape(court.map(([x, z]): Plan => [x, -z])));
  shells.push(new THREE.ExtrudeGeometry(floor, {depth: .046, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, sill, 0),
    new THREE.ExtrudeGeometry(floor, {depth: .026, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, 1.009, 0));
  add('c02-four-storey-envelope-and-courtyard-outline', wall, shells, 'structure', bodyLift);
  add('c02-open-court-brick-walls', brick, yardWalls, 'structure', bodyLift);
  add('c03-c09-lancet-frames-tracery-and-sills', frame, mouldings, 'facade', bodyLift, 'stone', {
    pairedWindowGroups: pairedWindowBays,
    sideEntrances: sideEntranceBays,
  });
  add('c03-riverside-open-loggia-columns-and-vault-ribs', frame, galleryRibs, 'facade', bodyLift);
  add('c09-inset-glazing', glass, [...glazing, ...yardPanes], 'facade', bodyLift, 'glazing');
  add('c04-east-side-arch-voids', crest, deepEntranceLiners, 'facade', bodyLift, 'dark', {
    sideEntrances: sideEntranceBays,
  });
  add('c03-riverside-great-loggia', frame, greatLoggia, 'facade', bodyLift, 'stone', {
    greatLoggiaBays: 11,
    riverFacingBays: 7,
    twinLightsPerBay: 2,
    roseOculiPerBay: 1,
    roundArches: true,
  });
  add('c09-riverside-great-loggia-glazing', glass, greatLoggiaGlass, 'facade', bodyLift, 'glazing');
  add('c03-c08-openwork-roof-gallery', frame, crownGallery, 'crown', bodyLift);
  add('c03-upper-window-balustrades', frame, balustrades, 'facade', bodyLift);
  add('c10-facade-spandrel-shields', frame, shields, 'facade', bodyLift);
  add('c05-c08-roof-deck-with-courtyard-openings', roof, [
    new THREE.ExtrudeGeometry(floor, { depth: .016, bevelEnabled: false })
      .rotateX(-Math.PI / 2).translate(0, 1.032, 0),
  ], 'crown', roofLift);

  function hip(x: number, z: number, ground: number, w: number, d: number, rise: number, ridgeSpan: number, yaw = 0) {
    const pose = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, ground, z);
    const faces: Point[][] = [
      [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [ridgeSpan / 2, rise, 0], [-ridgeSpan / 2, rise, 0]],
      [[w / 2, 0, -d / 2], [-w / 2, 0, -d / 2], [-ridgeSpan / 2, rise, 0], [ridgeSpan / 2, rise, 0]],
      [[w / 2, 0, d / 2], [w / 2, 0, -d / 2], [ridgeSpan / 2, rise, 0], [ridgeSpan / 2, rise, 0]],
      [[-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [-ridgeSpan / 2, rise, 0], [-ridgeSpan / 2, rise, 0]],
    ];
    const lerp = (a: Point, b: Point, t: number): Point => a.map((v, i) => THREE.MathUtils.lerp(v, b[i], t)) as Point;
    for (const [a, b, c, d0] of faces) {
      roofs.push(pose(gridSurface(8, 8, (u, v) => lerp(lerp(a, b, u), lerp(d0, c, u), v))));
      roofSeams.push(pose(bar(a, d0, .012, .012)));
    }
    roofSeams.push(pose(bar([-ridgeSpan / 2, rise, 0], [ridgeSpan / 2, rise, 0], .015, .014)));
    const crestSteps = Math.max(2, Math.round(ridgeSpan / .060));
    for (let k = 0; k <= crestSteps; k++) {
      const px = (k / crestSteps - .5) * ridgeSpan;
      ridgeCrest.push(pose(cylinder(.0034, .0011, .061, px, rise + .004, 0, 5)));
      if (k < crestSteps) {
        const qx = ((k + 1) / crestSteps - .5) * ridgeSpan;
        ridgeCrest.push(pose(bar([px, rise + .064, 0], [qx, rise + .064, 0], .0038, .0038)));
      }
      if (k % 4 === 0) {
        ridgeCrest.push(
          pose(sphere(.0072, px, rise + .073, 0, 6, 5)),
          pose(bar([px - .013, rise + .081, 0], [px + .013, rise + .081, 0], .0036, .0036)),
        );
      }
    }
    // The broad eave plate belongs to the roof finish; it must not read as a
    // pale stone terrace between the red roof planes.
    roofs.push(pose(box(w, .030, d, 0, -.010, 0)));
  }

  const stonePin = (x: number, z: number, start: number, shoulder: number, tip: number, radius: number, roofed: boolean) => {
    towers.push(box(radius * 2.15, shoulder - start, radius * 2.15, x, (start + shoulder) / 2, z),
      cylinder(radius * 1.33, radius * 1.25, .056, x, shoulder - .048, z, 8),
      cylinder(radius * .86, radius * .80, .08, x, shoulder, z, 8));
    const spireStart = shoulder + .060;
    const spireHeight = tip - shoulder - .067;
    (roofed ? spires : towers).push(cylinder(radius, .005, spireHeight, x, spireStart, z, 8));
    // Crocketed edges: the tall photographs show every needle spire serrated
    // by little stone buds, not a smooth cone.
    for (let k = 1; k <= 4; k++) {
      const t = k / 4.6;
      const r = THREE.MathUtils.lerp(radius, .005, t) + .002;
      for (let q = 0; q < 4; q++) {
        const angle = q * Math.PI / 2 + Math.PI / 4;
        spireCrockets.push(cylinder(.0065 * (1 - t * .45), .0008, .020,
          x + Math.cos(angle) * r, spireStart + spireHeight * t, z + Math.sin(angle) * r, 4));
      }
    }
    spireCount++;
    roofSeams.push(cylinder(.009, .003, .106, x, tip - .023, z, 8));
  };
  for (const s of [-1, 1]) {
    hip(s * chamber, .09, chamberHigh, 1.91, 1.33, .599, 1.17, Math.PI / 2);
    hip(s * sideEnds, .16, 1.263, 1.79, .98, .38, 1.16, Math.PI / 2);
    hip(s * 3.60, .674, naveHigh, .97, .43, .21, .79);
    hip(s * 3.60, -.589, naveHigh, .97, .36, .22, .78);
    hip(s * 1.38, .613, naveHigh, .77, .56, .21, .63);
    hip(s * 1.38, -.545, naveHigh, .76, .34, .18, .60);
    hip(s * .905, -1.64, 1.113, .233, 1.49, .26, 1.28, Math.PI / 2);
    for (const [x, z, b, h, t, r] of [
      [chamber - .57, 1.035, .86, 1.74, 2.44, .066], [chamber + .57, 1.035, .86, 1.74, 2.44, .066],
      [chamber - .57, -.767, .86, 1.68, 2.36, .058], [chamber + .57, -.767, .86, 1.68, 2.36, .058],
      [5.042, 1.071, .72, 1.38, 1.95, .057], [4.13, 1.02, .77, 1.43, 1.95, .056],
      [5.042, -.763, .72, 1.37, 1.91, .057], [4.13, -.687, .77, 1.37, 1.91, .056],
      [.914, 1.337, .48, 1.94, 2.99, .081], [.914, .995, 1.16, 1.83, 2.55, .062],
      [.659, eastPortal + .077, .42, 1.465, 2.07, .071], [1.309, eastPortal + .184, .53, 1.44, 1.86, .063],
    ]) stonePin(s * x, z, b, h, t, r, t < 2.8);
  }
  hip(0, -2.24, 1.26, 1.28, 1.58, .435, 1.08, Math.PI / 2);
  hip(0, 1.181, 1.415, 1.68, .439, .22, 1.34);

  const roofGable = (x: number, z: number, baseY: number, span: number, rise: number, yaw: number) => {
    const triangle: Plan[] = [[-span / 2, baseY], [span / 2, baseY], [0, baseY + rise]];
    const rose: Plan[] = Array.from({ length: 18 }, (_, index): Plan => [
      Math.cos(index * TAU / 18) * span * .105,
      baseY + rise * .36 + Math.sin(index * TAU / 18) * span * .105,
    ]);
    const face = frameWithHole(triangle, rose, .075).rotateY(yaw).translate(x, 0, z);
    gablets.push(face,
      relief(triangle, .035).rotateY(yaw).translate(x, 0, z - Math.cos(yaw) * .041),
      bar([x - span * .51, baseY, z], [x, baseY + rise + .052, z], .025, .042),
      bar([x, baseY + rise + .052, z], [x + span * .51, baseY, z], .025, .042));
    for (const side of [-1, 1]) {
      statues.push(cylinder(span * .021, span * .035, .112, x + side * span * .34, baseY + .032, z, 7),
        sphere(span * .027, x + side * span * .34, baseY + .116, z, 8, 6));
    }
    const apexY = baseY + rise;
    gablets.push(
      cylinder(.010, .002, .090, x, apexY + .052, z, 6),
      sphere(.010, x, apexY + .146, z, 7, 5),
    );
    for (const side of [-1, 1]) {
      for (let k = 1; k <= 3; k++) {
        const t = .25 + k * .19;
        gablets.push(sphere(.0085, x + side * span * .51 * (1 - t),
          baseY + (rise + .052) * t, z, 6, 4));
      }
    }
  };
  for (const yaw of [0, Math.PI]) {
    const z = yaw === 0 ? 1.102 : -.812;
    for (const x of [-4.28, -3.25, -1.72, 1.72, 3.25, 4.28]) {
      roofGable(x, z, yaw === 0 ? 1.13 : 1.11, .48, .31, yaw);
    }
  }
  // Seven rosetted gables crown the river-front great loggia, in front of the
  // 16-sided drum (the 2025 Danube elevation shows the full row of seven).
  for (let i = 0; i < 7; i++) {
    const x = -.965 + (i + .5) * (1.93 / 7);
    roofGable(x, 1.412, 1.414, (1.93 / 7) * .96, .175, 0);
  }
  add('c05-c08-assemblies-and-hipped-roof-sections', roof, [...roofs, ...spires], 'crown', roofLift);
  add('c03-c08-piers-turrets-and-roof-eaves', frame, towers, 'facade', bodyLift);
  add('c08-spire-crockets', frame, spireCrockets, 'facade', bodyLift, 'stone', {
    spires: spireCount,
    crocketsPerSpire: 16,
  });
  add('c08-ridge-flashing-and-finials', crest, roofSeams, 'crown', roofLift, 'dark');
  add('c08-roof-ridge-cresting-and-cross-finials', crest, ridgeCrest, 'crown', roofLift, 'dark');
  add('c08-roof-gablets-rosettes-and-parapet-statues', frame, [...gablets, ...statues], 'crown', roofLift, 'stone', {
    rosetteGables: 19,
    riverFrontCentralGables: 7,
    parapetStatues: 38,
  });

  const stair: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const step = .023 * (i + 1);
    stair.push(box(1.185, step, .062, 0, .088 + step / 2, eastPortal - .425 + i * .058));
  }
  const portals: THREE.BufferGeometry[] = [];
  const ironwork: THREE.BufferGeometry[] = [];
  const land = .268;
  const eastPanes: THREE.BufferGeometry[] = [];
  const eastTrim: THREE.BufferGeometry[] = [];
  for (const [x, w, h] of [[-.366, .285, .561], [0, .303, .595], [.366, .285, .561]]) {
    const outline = lancet(x, land, w, h, .26 * h);
    portals.push(frameWithHole(rectangle(x - .184, land - .004, x + .184, 1.022), outline, .191).translate(0, 0, eastPortal + .023),
      frameWithHole(lancet(x, land - .012, w + .048, h + .039, h * .28), outline, .030).translate(0, 0, eastPortal - .002));
    // In the Kossuth Square elevation the portal gables are low pediments over
    // the three arches; the tall paired windows above them stay fully visible.
    eastTrim.push(
      relief([[x - .198, .858], [x + .198, .858], [x, .992]], .112).translate(0, 0, eastPortal - .072),
      bar([x - .198, .858, eastPortal - .079], [x, .992, eastPortal - .079], .018, .028),
      bar([x, .992, eastPortal - .079], [x + .198, .858, eastPortal - .079], .018, .028),
      sphere(.033, x, 1.003, eastPortal - .101, 8, 6),
    );
    for (const side of [-1, 1]) {
      for (let leaf = 0; leaf < 3; leaf++) {
        const t = (leaf + 1) / 4;
        eastTrim.push(sphere(.012, x + side * .198 * (1 - t), .858 + .134 * t,
          eastPortal - .079, 7, 5));
      }
    }
    ironwork.push(relief(outline, .021).translate(0, 0, eastPortal + .188));
    for (let i = -3; i <= 3; i++) {
      ironwork.push(box(.008, .78 * h, .017, x + i * w / 8, land + .39 * h, eastPortal + .165));
    }
    // Three paired upper windows sit above the portal gables in the reference
    // elevation; they must clear the reduced pediments and read as two lights.
    const upperGap = .235 * .20;
    const upperLightW = (.235 - upperGap) / 2;
    const upperOffset = (upperLightW + upperGap) / 2;
    const upperLightH = .300 * .985;
    const upperLeft = lancet(x - upperOffset, 1.035, upperLightW, upperLightH, .081);
    const upperRight = lancet(x + upperOffset, 1.035, upperLightW, upperLightH, .081);
    portals.push(plateWithHoles(rectangle(x - .183, .974, x + .183, 1.374), [upperLeft, upperRight], .169)
      .translate(0, 0, eastPortal + .026));
    eastPanes.push(
      relief(upperLeft, .017).translate(0, 0, eastPortal + .155),
      relief(upperRight, .017).translate(0, 0, eastPortal + .155),
    );
    eastTrim.push(frameWithHole(lancet(x, 1.028, .271, .312, .100),
      lancet(x, 1.033, .239, .306, .081), .029).translate(0, 0, eastPortal - .005),
      box(.010, upperLightH - .081 * .66, .140, x, 1.035 + (upperLightH - .081 * .66) / 2, eastPortal + .125));
  }
  portals.push(box(1.19, .06, .42, 0, land - .03, eastPortal + .111),
    box(1.65, .041, .060, 0, 1.375, eastPortal + .024));
  for (let i = -2; i <= 2; i++) {
    const x = i * .333;
    const top = 1.65 + (i === 0 ? .055 : 0);
    portals.push(relief([[x - .165, 1.383], [x + .165, 1.383], [x, top]], .140)
      .translate(0, 0, eastPortal + .025));
    eastTrim.push(bar([x - .165, 1.383, eastPortal + .012], [x, top, eastPortal + .012], .032, .045),
      bar([x + .165, 1.383, eastPortal + .012], [x, top, eastPortal + .012], .032, .045));
    if (i !== 0) {
      eastTrim.push(cylinder(.062, .062, .028, 0, 0, 0, 21).rotateX(-Math.PI / 2)
        .translate(x, 1.485, eastPortal + .022));
    }
  }
  for (const x of [-.548, -.183, .183, .548]) {
    eastTrim.push(cylinder(.039, .030, .444, x, land, eastPortal - .027, 16),
      cylinder(.048, .045, .025, x, land, eastPortal - .024, 16),
      cylinder(.036, .050, .037, x, land + .426, eastPortal - .026, 16));
  }
  const lions: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = s * .69;
    const z = eastPortal - .275;
    stair.push(box(.196, .120, .276, x, .145, z), box(.213, .024, .285, x, .207, z));
    lions.push(
      sphere(1, 0, 0, 0, 14, 10).scale(.108, .062, .139).translate(x, .297, z + .012),
      sphere(1, 0, 0, 0, 12, 9).scale(.071, .070, .073).translate(x, .300, z + .085),
      sphere(1, 0, 0, 0, 12, 9).scale(.061, .087, .071).translate(x, .319, z - .072),
      sphere(1, 0, 0, 0, 14, 10).scale(.072, .078, .074).translate(x, .360, z - .108),
      sphere(1, 0, 0, 0, 10, 7).scale(.043, .036, .056).translate(x, .351, z - .166),
      box(.030, .044, .061, x - .044, .241, z - .112),
      box(.030, .044, .061, x + .044, .241, z - .112),
      box(.043, .026, .082, x - .047, .219, z - .121),
      box(.043, .026, .082, x + .047, .219, z - .121),
      box(.037, .044, .055, x - .047, .241, z + .082),
      box(.037, .044, .055, x + .047, .241, z + .082),
      bar([x + .051, .292, z + .070], [x + .088, .258, z + .025], .025, .030),
      bar([x + .088, .258, z + .025], [x + .082, .238, z - .036], .021, .026),
      sphere(.019, x - .038, .395, z - .103, 8, 6),
      sphere(.019, x + .038, .395, z - .103, 8, 6),
      ...Array.from({ length: 10 }, (_, tuft) => {
        const a = tuft * Math.PI * 2 / 10;
        return sphere(.017, x + Math.cos(a) * .064, .365 + Math.sin(a) * .058,
          z - .095, 7, 5);
      }),
    );
  }
  const shield: Plan[] = [[-.067, 1.533], [.067, 1.533], [.063, 1.459], [0, 1.430], [-.063, 1.459]];
  niches.push(relief(shield, .027).translate(0, 0, eastPortal - .001));
  // S10 p.22: two carved angels carry the coat of arms in the gable over the
  // main entrance. Keep them inside the shield's relief mesh (same sandstone)
  // so the existing 40-mesh budget, 38 parapet statues and 285 paired window
  // groups stay untouched. Each figure is a slim standing angel: robe, head,
  // hem, two raised wings and one arm reaching to the shield. They sit in the
  // free half-width between the shield edge (x=.067) and the gable slope.
  for (const side of [-1, 1]) {
    const ax = side * .083;
    niches.push(
      cylinder(.017, .010, .040, ax, 1.450, eastPortal + .008, 8),
      sphere(.0095, ax - side * .001, 1.4965, eastPortal + .0155, 9, 7),
      box(.030, .008, .025, ax, 1.448, eastPortal + .015),
      bar([ax + side * .004, 1.472, eastPortal + .017], [ax + side * .014, 1.506, eastPortal + .017], .010, .018),
      bar([ax - side * .002, 1.476, eastPortal + .015], [ax + side * .003, 1.501, eastPortal + .015], .008, .016),
      bar([ax - side * .011, 1.476, eastPortal + .012], [ax - side * .020, 1.487, eastPortal + .012], .0075, .013),
    );
  }
  add('c04-c12-east-grand-stair-and-plinths', frame, stair, 'facade', entryLift);
  add('c04-three-east-portal-reveals', frame, portals, 'structure', entryLift);
  add('c04-east-portal-columns-and-gables', frame, eastTrim, 'facade', entryLift);
  add('c04-east-upper-inset-glazing', glass, eastPanes, 'facade', entryLift, 'glazing', {
    twoLightGroups: 3,
    lightsPerGroup: 2,
  });
  add('c04-east-wrought-iron-gates', crest, ironwork, 'facade', entryLift, 'dark');
  add('c10-c12-east-lion-silhouettes', bronze, lions, 'facade', entryLift, 'dark');
  add('c10-east-pediment-heraldic-relief', frame, niches, 'facade', entryLift, 'stone', { angels: 2 });

  const drumR = .612;
  const drumBottom = 1.59;
  const drumTop = 2.39;
  const pDrum: THREE.BufferGeometry[] = [cylinder(.755, .751, .392, 0, 1.035, 0, 16),
    cylinder(.751, .622, .18, 0, 1.425, 0, 16),
    cylinder(.63, .63, .065, 0, drumTop - .028, 0, 16)];
  const oculi: THREE.BufferGeometry[] = [];
  const smallSpurs: THREE.BufferGeometry[] = [];
  const domeButtresses: THREE.BufferGeometry[] = [];
  const drumRoses: THREE.BufferGeometry[] = [];
  const drumRoseGlass: THREE.BufferGeometry[] = [];
  const drumCrownArcade: THREE.BufferGeometry[] = [];
  const drumCrownGlass: THREE.BufferGeometry[] = [];
  const domeBaseFinials: THREE.BufferGeometry[] = [];
  const halfFace = drumR * Math.sin(Math.PI / 16);
  const drumApothem = drumR * Math.cos(Math.PI / 16);
  for (let i = 0; i < 16; i++) {
    const yaw = (i + .5) * Math.PI / 8;
    const place = (g: THREE.BufferGeometry) => g.translate(0, 0, drumApothem).rotateY(yaw);
    const profile = lancet(0, 1.742, .148, .318, .100);
    pDrum.push(place(frameWithHole(rectangle(-halfFace, drumBottom, halfFace, drumTop), profile, .073).translate(0, 0, -.073)),
      place(frameWithHole(lancet(0, 1.729, .188, .354, .121), profile, .028)),
      place(box(.018, .272, .028, 0, 1.866, -.023)),
      place(box(.206, .022, .091, 0, 1.716, .019)),
      place(box(.190, .012, .050, 0, 2.066, .008)));
    oculi.push(place(relief(profile, .015).translate(0, 0, -.054)));

    // Three drum tiers seen in the Danube photograph: lancets, roses in square
    // panels, then a lace-like crown arcade under the cornice.
    const roseY = 2.136;
    drumRoses.push(place(frameWithHole(rectangle(-.076, roseY - .076, .076, roseY + .076),
      circlePlan(0, roseY, .048, 18), .050).translate(0, 0, -.024)));
    drumRoseGlass.push(place(relief(circlePlan(0, roseY, .046, 18), .014).translate(0, 0, -.026)));
    const arcadeBottom = 2.236;
    const arcadeTop = 2.332;
    const miniBays = 4;
    const miniWidth = (halfFace * 2) / miniBays;
    const openings: Plan[][] = [];
    for (let k = 0; k < miniBays; k++) {
      const cx = -halfFace + (k + .5) * miniWidth;
      openings.push(lancet(cx, arcadeBottom + .016, miniWidth * .60,
        (arcadeTop - arcadeBottom) * .74, .014));
    }
    drumCrownArcade.push(
      place(plateWithHoles(rectangle(-halfFace, arcadeBottom, halfFace, arcadeTop), openings, .046)
        .translate(0, 0, -.010)),
      place(box(.204, .012, .060, 0, arcadeBottom, .010)),
      place(box(.204, .012, .060, 0, arcadeTop, .010)),
    );
    for (const opening of openings) {
      drumCrownGlass.push(place(relief(opening, .010).translate(0, 0, -.022)));
    }
    const angle = i * Math.PI / 8;
    const radial = (r: number, y: number): Point => [Math.sin(angle) * r, y, Math.cos(angle) * r];
    const [x, , z] = radial(.804, 0);
    const [buttressX, buttressY, buttressZ] = radial(.936, 1.178);
    domeBaseFinials.push(
      cylinder(.016, .002, .086, Math.sin(angle) * .628, 2.376, Math.cos(angle) * .628, 6),
      sphere(.010, Math.sin(angle) * .628, 2.466, Math.cos(angle) * .628, 6, 4),
    );
    smallSpurs.push(cylinder(.059, .044, .483, x, 1.537, z, 8),
      cylinder(.070, .002, .263, x, 2.000, z, 8),
      bar(radial(.810, 1.976), radial(.725, 2.021), .048, .053),
      bar(radial(.725, 2.021), radial(.670, 2.154), .044, .052),
      bar(radial(.670, 2.154), radial(.614, 2.244), .041, .047));
    domeButtresses.push(
      bar(radial(.935, 1.306), radial(.842, 1.738), .036, .050),
      bar(radial(.842, 1.738), radial(.724, 2.028), .034, .045),
      bar(radial(.724, 2.028), radial(.646, 2.198), .030, .039),
      bar(radial(.901, 1.335), radial(.865, 1.659), .025, .034),
      cylinder(.035, .026, .226, buttressX, buttressY, buttressZ, 8),
    );
  }
  const profile: Plan[] = [[.627, 0], [.621, .111], [.591, .255], [.529, .389], [.435, .512],
    [.311, .608], [.208, .678], [.122, .721]];
  const ribbing: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    for (let j = 1; j < profile.length; j++) {
      const [r0, y0] = profile[j - 1];
      const [r1, y1] = profile[j];
      ribbing.push(bar([Math.sin(a) * (r0 + .010), drumTop + y0, Math.cos(a) * (r0 + .010)],
        [Math.sin(a) * (r1 + .010), drumTop + y1, Math.cos(a) * (r1 + .010)], .010, .009));
      if (j >= 2) {
        // Small leafy crockets sitting on the dark copper ribs.
        ribbing.push(sphere(.0085, Math.sin(a) * (r1 + .018), drumTop + y1,
          Math.cos(a) * (r1 + .018), 6, 4));
      }
    }
  }
  const finial = 96 / scale;
  add('c06-sixteen-sided-open-drum', frame, pDrum, 'crown', domeLift, 'stone', { lancetBays: 16 });
  add('c06-drum-recessed-lancet-glass', glass, oculi, 'crown', domeLift, 'glazing');
  add('c06-drum-rose-windows', frame, drumRoses, 'crown', domeLift, 'stone', { roseWindows: 16 });
  add('c09-drum-rose-glazing', glass, drumRoseGlass, 'crown', domeLift, 'glazing');
  add('c06-drum-crown-arcade', frame, drumCrownArcade, 'crown', domeLift, 'stone', {
    bays: 16,
    openingsPerBay: 4,
    openings: 64,
  });
  add('c09-drum-crown-arcade-glazing', glass, drumCrownGlass, 'crown', domeLift, 'glazing');
  add('c06-dome-base-pinnacles', frame, domeBaseFinials, 'crown', domeLift, 'stone', { pinnacles: 16 });
  add('c07-detached-pinnacles-and-flying-links', frame, smallSpurs, 'crown', domeLift);
  add('c07-dome-flying-buttress-ring', frame, domeButtresses, 'crown', domeLift);
  add('c06-russet-ribbed-cupola', dome, [lathe(profile, 0, drumTop, 0, 16)], 'crown', domeLift);
  add('c06-cupola-copper-ribs', crest, ribbing, 'crown', domeLift, 'dark', {
    ribs: 16,
    crockets: 96,
  });
  add('c06-copper-ribs-lantern-and-spire', crest, [
    cylinder(.124, .095, .156, 0, 3.091, 0, 12), cylinder(.098, .036, .198, 0, 3.245, 0, 12),
    cylinder(.020, .014, .056, 0, 3.437, 0, 10), sphere(.028, 0, 3.498, 0, 12, 9),
    cylinder(.015, .003, finial - 3.502, 0, 3.502, 0, 9),
  ], 'crown', domeLift, 'dark');
  const lanternCrown: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const sx = Math.sin(a), cz = Math.cos(a);
    lanternCrown.push(
      cylinder(.0085, .0025, .086, sx * .140, 3.170, cz * .140, 6),
      cylinder(.005, .007, .094, sx * .140, 3.074, cz * .140, 6),
    );
  }
  lanternCrown.push(
    cylinder(.148, .148, .012, 0, 3.066, 0, 16),
    cylinder(.130, .130, .010, 0, 3.158, 0, 16),
  );
  for (let i = 0; i < 7; i++) {
    const y = 3.252 + i * .022;
    const radius = .098 - (y - 3.245) * (.062 / .198) + .004;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + (i % 2) * Math.PI / 4;
      lanternCrown.push(sphere(.0085 - i * .0005, Math.sin(a) * radius, y,
        Math.cos(a) * radius, 6, 4));
    }
  }
  lanternCrown.push(
    cylinder(.0028, .0028, .022, 0, 3.670, 0, 5),
    box(.041, .004, .004, 0, 3.668, 0),
  );
  add('c06-lantern-crown-spire-crockets-and-cross', crest, lanternCrown, 'crown', domeLift, 'dark');
}
