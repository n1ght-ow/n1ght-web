import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, frameWithHole, lathe, loftPlans, relief, stone, type Plan, type Point } from './architecturalGeometry';

const halfWidth = 2.56;
const halfDepth = 1.305;
const southCenter = 1.27;
const southRadius = 1.03;
const northEdge = -2.33;
const terrace = .52;
const mainCornice = 1.895;
const balcony = 1.225;
const bayPositions = [-2.27, -1.88, -1.48, -1.10, -.58, 0, .58, 1.10, 1.48, 1.88, 2.27];

function rectangle(left: number, bottom: number, right: number, top: number): Plan[] {
  return [[left, bottom], [right, bottom], [right, top], [left, top]];
}

function opening(width: number, bottom: number, top: number, archRise: number): Plan[] {
  if (!archRise) return rectangle(-width / 2, bottom, width / 2, top);
  return [[-width / 2, bottom], [width / 2, bottom],
    ...Array.from({ length: 13 }, (_, index): Plan => [
      width / 2 * Math.cos(index * Math.PI / 12), top - archRise + archRise * Math.sin(index * Math.PI / 12),
    ])];
}

function southArc(radius: number, angle: number): Plan {
  return [radius * Math.sin(angle), southCenter + radius * Math.cos(angle)];
}

export function buildWhiteHouse(ctx: ArchitectureBuilderContext) {
  const limestone = stone(ctx, 0xeeeae0, .78, 0, 'sandstone');
  const trim = stone(ctx, 0xf0eee7, .68, 0, 'plaster');
  const foundation = stone(ctx, 0xd9d4c8, .89, 0, 'masonry');
  const slate = stone(ctx, 0x66706d, .77, .04, 'masonry');
  const iron = stone(ctx, 0x262a28, .56, .32, 'wroughtIron');
  const grass = stone(ctx, 0x4d6043, .95, 0, 'plaster');
  const glass = ctx.registerNightGlow(stone(ctx, 0x343c42, .18, .08, 'architecturalGlass'), 0xffd292, .69, .02);
  const lampGlass = ctx.registerNightGlow(stone(ctx, 0x211f1a, .16, .10, 'architecturalGlass'), 0xffbd72, 1.25, .02);
  const add = (id: string, mat: THREE.Material, geometry: THREE.BufferGeometry[], layer: ArchLayer, lift: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, geometry, layer, lift, appearance);
    if (mesh) mesh.name = 'white-house:' + id;
    return mesh;
  };
  const baseLift: Point = [0, -.25, 0];
  const wallLift: Point = [0, .3, 0];
  const southLift: Point = [0, .15, .52];
  const northLift: Point = [0, .15, -.58];
  const roofLift: Point = [0, .9, 0];
  add('c01-site-south-lawn', grass, [box(8.55, .07, 5.75, 0, .035, .08)], 'foundation', baseLift);
  add('c01-north-drive-and-grade', foundation, [
    box(8.3, .12, 1.74, 0, .12, -1.98),
    box(5.16, .12, 2.62, 0, .117, 0),
    footprint([[-2.65, .04], [-2.65, -1.45], [-3.16, -1.83], [-3.16, -.76]], .086, .044),
    footprint([[2.65, .04], [3.16, -.76], [3.16, -1.83], [2.65, -1.45]], .086, .044),
  ], 'foundation', baseLift);

  const reveals: THREE.BufferGeometry[] = [];
  const profiles: THREE.BufferGeometry[] = [];
  const panes: THREE.BufferGeometry[] = [];
  const sash: THREE.BufferGeometry[] = [];
  const dentils: THREE.BufferGeometry[] = [];
  const stoneBands: THREE.BufferGeometry[] = [];
  const triangularPediments: THREE.BufferGeometry[] = [];
  const segmentalPediments: THREE.BufferGeometry[] = [];
  const pedimentCounts: Record<'south' | 'north' | 'side', { triangular: number; segmental: number }> = {
    south: { triangular: 0, segmental: 0 },
    north: { triangular: 0, segmental: 0 },
    side: { triangular: 0, segmental: 0 },
  };
  const pedimentSequences: Record<'south' | 'north' | 'side', string[]> = {
    south: [], north: [], side: [],
  };
  const facade = (centers: number[], span: number, yaw: number, normal: number, kind: 'north' | 'south' | 'side') => {
    const place = (geometry: THREE.BufferGeometry) => geometry.translate(0, 0, normal).rotateY(yaw);
    const tiers = [kind === 'north' ? .36 : .17, terrace, balcony, mainCornice];
    for (const [index, center] of centers.entries()) {
      const left = index ? (center + centers[index - 1]) / 2 : -span / 2;
      const right = index + 1 < centers.length ? (center + centers[index + 1]) / 2 : span / 2;
      for (let level = 0; level < 3; level++) {
        const low = tiers[level];
        const high = tiers[level + 1];
        const centerDoor = kind === 'north' && index === 5 && level === 1;
        const width = centerDoor ? .265 : level === 0 ? .152 : .185;
        const bottom = low + (centerDoor ? .008 : level === 0 ? .045 : .102);
        const top = high - (level === 1 ? .175 : level === 0 ? .045 : .097);
        const arched = centerDoor || (kind === 'side' && index === 2 && level === 2) ? .074 : level === 0 ? .034 : 0;
        const outer = rectangle(left - center, low, right - center, high);
        const inner = opening(width, bottom, top, arched);
        if (kind === 'south' && index >= 4 && index <= 6 && level === 0) {
          reveals.push(place(relief(outer, .14).translate(center, 0, -.14)));
          continue;
        }
        reveals.push(place(frameWithHole(outer, inner, .14).translate(center, 0, -.14)));
        profiles.push(place(frameWithHole(opening(width + .043, bottom - .013, top + .018, arched + (arched ? .01 : 0)),
          inner, .025).translate(center, 0, -.005)));
        panes.push(place(relief(inner, .010).translate(center, 0, -.095)));
        profiles.push(place(box(width + .064, .022, .073, center, bottom - .014, .013)));
        if (level === 1 && !centerDoor) {
          const pediment: Plan[] = [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map((t): Plan => [
            center + t * .139,
            top + .061 + .044 * (index % 2 ? Math.pow(1 - t * t, .72) : 1 - Math.abs(t)),
          ]);
          const curved = index % 2 === 1;
          const pedimentTarget = curved ? segmentalPediments : triangularPediments;
          pedimentCounts[kind][curved ? 'segmental' : 'triangular']++;
          pedimentSequences[kind].push(curved ? 'segmental' : 'triangular');
          pedimentTarget.push(place(relief([[center - .139, top + .045], [center + .139, top + .045],
            ...[...pediment].reverse()], .022)));
          for (let segment = 1; segment < pediment.length; segment++) {
            const [ax, ay] = pediment[segment - 1];
            const [bx, by] = pediment[segment];
            pedimentTarget.push(place(bar([ax, ay, .029], [bx, by, .029], .008, .014)));
          }
          for (let block = -4; block <= 4; block++) {
            const t = block / 4;
            dentils.push(place(box(.013, .011, .024,
              center + t * .112, top + .039 - .010 * Math.abs(t), .037)));
          }
        } else if (!arched) {
          profiles.push(place(box(width + .06, .027, .057, center, top + .042, .012)));
        }
        for (const fraction of [-1 / 6, 1 / 6]) {
          sash.push(place(box(.0065, top - bottom - arched * .55, .014, center + width * fraction,
            (top + bottom - arched * .55) / 2, -.078)));
        }
        const windowHeight = top - bottom - arched * .65;
        for (let row = 1; row < 4; row++) {
          sash.push(place(box(width, row === 2 ? .012 : .0065, .013,
            center, bottom + row * windowHeight / 4, -.078)));
        }
      }
    }
    for (const [y, h, depth] of [[.173, .025, .079], [.51, .044, .087], [1.867, .033, .107], [1.918, .044, .146]]) {
      stoneBands.push(place(box(span + .11, h, depth, 0, y, .008)));
    }
    for (let x = -.5 * span + .025; x < .5 * span; x += .057) {
      stoneBands.push(place(box(.023, .027, .041, x, 1.883, .061)));
    }
  };
  facade(bayPositions, halfWidth * 2, 0, halfDepth, 'south');
  facade(bayPositions, halfWidth * 2, Math.PI, halfDepth, 'north');
  for (const direction of [-1, 1]) {
    facade([-1, -.53, 0, .53, 1], halfDepth * 2, direction * Math.PI / 2, halfWidth, 'side');
  }
  const residenceOpenings = add('c02-c07-residence-openings-and-stone-reveals', limestone, reveals,
    'structure', wallLift);
  if (residenceOpenings) {
    residenceOpenings.userData.bayCount = bayPositions.length;
    residenceOpenings.userData.eastWestBayCount = 5;
    residenceOpenings.userData.eastWestCenterArchLevel = 2;
  }
  add('c07-window-surrounds-and-pediments', trim, profiles, 'facade', wallLift);
  const triangularPedimentBatch = add('c07-triangular-window-pediments', trim, triangularPediments,
    'facade', wallLift);
  if (triangularPedimentBatch) {
    triangularPedimentBatch.userData = {
      pedimentStyle: 'triangular',
      count: pedimentCounts.south.triangular + pedimentCounts.north.triangular + pedimentCounts.side.triangular,
      geometryParts: triangularPediments.length,
      byFacade: {
        south: pedimentCounts.south.triangular,
        north: pedimentCounts.north.triangular,
        eastWest: pedimentCounts.side.triangular,
      },
      sequences: pedimentSequences,
      level: 'state-floor',
    };
  }
  const segmentalPedimentBatch = add('c07-segmental-window-pediments', trim, segmentalPediments,
    'facade', wallLift);
  if (segmentalPedimentBatch) {
    segmentalPedimentBatch.userData = {
      pedimentStyle: 'segmental',
      count: pedimentCounts.south.segmental + pedimentCounts.north.segmental + pedimentCounts.side.segmental,
      geometryParts: segmentalPediments.length,
      byFacade: {
        south: pedimentCounts.south.segmental,
        north: pedimentCounts.north.segmental,
        eastWest: pedimentCounts.side.segmental,
      },
      sequences: pedimentSequences,
      level: 'state-floor',
    };
  }
  add('c07-recessed-glazing', glass, panes, 'facade', wallLift, 'glazing');
  const sashBatch = add('c07-sash-muntins', trim, sash, 'facade', wallLift);
  if (sashBatch) {
    sashBatch.userData.windowLayout = {
      columns: 3,
      rows: 4,
      panesPerWindow: 12,
      doubleHungMeetingRail: true,
    };
  }
  const dentilBatch = add('c07-window-dentils', trim, dentils, 'facade', wallLift);
  if (dentilBatch) dentilBatch.userData.dentilCount = dentils.length;
  add('c08-dentils-and-stringcourses', trim, stoneBands, 'facade', wallLift);

  const column = (x: number, z: number, bottom: number, top: number, rotation: number) => {
    const height = top - bottom;
    const place = (geometry: THREE.BufferGeometry) => geometry.rotateY(rotation).translate(x, bottom, z);
    const positions: number[] = [];
    const indices: number[] = [];
    for (let level = 0; level <= 5; level++) {
      for (let segment = 0; segment < 72; segment++) {
        const angle = segment / 72 * Math.PI * 2;
        const radius = .057 - .009 * level / 5 - .0038 * (1 - Math.cos(angle * 24)) / 2;
        positions.push(radius * Math.sin(angle), .025 + (height - .095) * level / 5, radius * Math.cos(angle));
        const current = level * 72 + segment;
        const next = level * 72 + (segment + 1) % 72;
        if (level < 5) indices.push(current, next, next + 72, current, next + 72, current + 72);
      }
    }
    const shaft = new THREE.BufferGeometry();
    shaft.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    shaft.setIndex(indices);
    shaft.computeVertexNormals();
    const capitals = [-.058, .058].map((offset) =>
      place(new THREE.TorusGeometry(.022, .006, 6, 18).translate(offset, height - .031, .042)));
    return [place(box(.148, .018, .148, 0, .009, 0)),
      place(lathe([[.072, .014], [.073, .024], [.059, .032]], 0, 0, 0, 32)),
      place(shaft), place(box(.162, .020, .114, 0, height - .009, 0)),
      place(cylinder(.056, .070, .045, 0, height - .064, 0, 28)), ...capitals];
  };
  const sector = (radius: number) => [
    ...Array.from({ length: 37 }, (_, i) => southArc(radius, (i / 36 - .5) * Math.PI)),
    [radius, halfDepth - .015] as Plan, [-radius, halfDepth - .015] as Plan,
  ];
  const southStone: THREE.BufferGeometry[] = [
    footprint(sector(1.08), terrace - .047, .047),
    footprint(sector(.99), balcony - .033, .033),
    footprint(sector(1.075), 1.77, .124),
    footprint(sector(1.10), 1.879, .049),
  ];
  const southDentils: THREE.BufferGeometry[] = [];
  for (let index = 0; index <= 30; index++) {
    const angle = (index / 30 - .5) * Math.PI;
    const [x, z] = southArc(1.091, angle);
    const tangent = Math.atan2(
      southArc(1.091, angle + .002)[0] - southArc(1.091, angle - .002)[0],
      southArc(1.091, angle + .002)[1] - southArc(1.091, angle - .002)[1],
    );
    southDentils.push(box(.014, .025, .021, 0, 0, 0)
      .rotateY(tangent).translate(x, 1.751, z));
  }
  const southDoors: THREE.BufferGeometry[] = [];
  const southFrames: THREE.BufferGeometry[] = [];
  const arcCount = 7;
  for (let index = 0; index < arcCount; index++) {
    const a0 = (index / arcCount - .5) * Math.PI;
    const a1 = ((index + 1) / arcCount - .5) * Math.PI;
    const angle = (a0 + a1) / 2;
    const [x, z] = southArc(southRadius * Math.cos((a1 - a0) / 2), angle);
    const width = 2 * southRadius * Math.sin((a1 - a0) / 2);
    const place = (geometry: THREE.BufferGeometry) => geometry.rotateY(angle).translate(x, 0, z);
    const arch = opening(index === 3 ? .21 : .144, .087, .395, .076);
    southStone.push(place(index >= 2 && index <= 4
      ? frameWithHole(rectangle(-width / 2, .07, width / 2, terrace), arch, .14).translate(0, 0, -.14)
      : box(width, terrace - .07, .14, 0, (terrace + .07) / 2, -.07)));
    if (index >= 2 && index <= 4) southDoors.push(place(relief(arch, .012).translate(0, 0, -.118)));
    for (const y of [.157, .217, .281, .46]) {
      const sideRun = index >= 2 && index <= 4 && y < .40;
      for (const sign of sideRun ? [-1, 1] : [0]) {
        southFrames.push(place(box(sideRun ? .085 : width, .010, .016, sign * .162, y, .004)));
      }
    }
  }
  const bayWall: THREE.BufferGeometry[] = [];
  const southBowPediments: THREE.BufferGeometry[] = [];
  for (let index = 0; index < 5; index++) {
    const angle = (index - 2) * .26;
    const [x, z] = southArc(.66, angle);
    const place = (geometry: THREE.BufferGeometry) => geometry.rotateY(angle).translate(x, 0, z);
    for (const tier of [0, 1]) {
      const lower = tier === 0 ? terrace : balcony;
      const upper = tier === 0 ? balcony : 1.78;
      const sill = lower + (tier === 0 ? .038 : .05);
      const head = upper - .092;
      const door = rectangle(-.0555, sill, .0555, head);
      bayWall.push(place(frameWithHole(rectangle(-.092, lower, .092, upper), door, .08)));
      southDoors.push(place(relief(door, .012).translate(0, 0, .023)));
      for (const dx of [-.031, .031]) {
        southFrames.push(place(box(.006, upper - lower - .142, .018, dx, (lower + upper - .056) / 2, .049)));
      }
      for (let row = 1; row <= 3; row++) {
        southFrames.push(place(box(.103, .006, .018, 0, lower + .05 + row / 4 * (upper - lower - .16), .048)));
      }
      southFrames.push(place(box(.128, .012, .028, 0, sill - .012, .086)));
      if (tier === 0) {
        const halfSpan = .078;
        const baseline = head + .014;
        const rise = .026;
        const curved = index % 2 === 0;
        const pediment: Plan[] = [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map((t): Plan => [
          t * halfSpan,
          baseline + .010 + rise * (curved ? Math.pow(1 - t * t, .72) : 1 - Math.abs(t)),
        ]);
        southBowPediments.push(place(relief([[-halfSpan, baseline], [halfSpan, baseline],
          ...[...pediment].reverse()], .022).translate(0, 0, .082)));
        for (let segment = 1; segment < pediment.length; segment++) {
          const [ax, ay] = pediment[segment - 1];
          const [bx, by] = pediment[segment];
          southBowPediments.push(place(bar([ax, ay, .095], [bx, by, .095], .007, .012)));
        }
      } else {
        southFrames.push(place(box(.128, .020, .034, 0, head + .012, .084)));
      }
    }
  }
  southStone.push(...bayWall);
  const southBowPedimentBatch = add('c04-south-bow-window-pediments', trim, southBowPediments,
    'facade', southLift);
  if (southBowPedimentBatch) {
    southBowPedimentBatch.userData = {
      bayCount: 5,
      styleSequence: ['segmental', 'triangular', 'segmental', 'triangular', 'segmental'],
      windowHead: 'flat',
    };
  }
  const southColumns: THREE.BufferGeometry[] = [];
  const baluster = [[.016, 0], [.017, .02], [.011, .049], [.015, .066], [.009, .094], [.014, .135]] satisfies Plan[];
  const southColumnAngles: number[] = [];
  for (let index = 0; index < 6; index++) {
    const angle = (index / 5 - .5) * Math.PI * .90;
    southColumnAngles.push(angle);
    const [x, z] = southArc(.96, angle);
    southColumns.push(box(.18, .13, .16, 0, 0, 0).rotateY(angle).translate(x, terrace + .065, z),
      ...column(x, z, terrace + .13, 1.776, angle));
  }
  // White stone parapet on the south terrace between the six column pedestals.
  // The 1948 Truman balcony is the dark iron rail above this; the terrace rail
  // is the one visible at state-floor sill height behind the flower boxes.
  const terraceBaluster = baluster.map(([radius, height]): Plan => [radius * .56, height * .54]);
  const southTerraceBalustrade: THREE.BufferGeometry[] = [];
  let terraceBalusterCount = 0;
  for (let bay = 0; bay < 5; bay++) {
    const start = southColumnAngles[bay] + .10;
    const end = southColumnAngles[bay + 1] - .10;
    const nodes = Array.from({ length: 7 }, (_, step) => start + (end - start) * step / 6);
    for (let step = 0; step < 6; step++) {
      const [ax, az] = southArc(.99, nodes[step]);
      const [bx, bz] = southArc(.99, nodes[step + 1]);
      southTerraceBalustrade.push(
        bar([ax, terrace + .026, az], [bx, terrace + .026, bz], .018, .016),
        bar([ax, terrace + .100, az], [bx, terrace + .100, bz], .016, .014),
      );
    }
    for (let step = 0; step < 6; step++) {
      const [bx, bz] = southArc(.99, nodes[step]);
      southTerraceBalustrade.push(lathe(terraceBaluster, bx, terrace + .032, bz, 9));
      terraceBalusterCount++;
    }
  }
  const rail: THREE.BufferGeometry[] = [];
  const steps: THREE.BufferGeometry[] = [];
  const stairPoint = (side: number, fraction: number): Point => [
    side * (.92 + .93 * fraction), terrace - .405 * fraction, 1.71 + .35 * Math.sin(Math.PI * fraction * .88),
  ];
  for (const side of [-1, 1]) {
    const stepCount = 22;
    for (let index = 0; index < stepCount; index++) {
      const [x, y, z] = stairPoint(side, (index + .5) / stepCount);
      const [qx, , qz] = stairPoint(side, (index + 1) / stepCount);
      const yaw = Math.atan2(qx - x, qz - z);
      steps.push(box(.278, .11, .061, 0, 0, 0).rotateY(yaw).translate(x, y - .047, z));
      for (const edge of [-.14, .14]) {
        const dx = edge * Math.cos(yaw);
        const dz = -edge * Math.sin(yaw);
        rail.push(bar([x + dx, y + .103, z + dz], [qx + dx, y + .093, qz + dz], .009));
        if (index % 2 === 0) rail.push(box(.009, .109, .009, x + dx, y + .052, z + dz));
      }
    }
  }
  for (let index = 0; index <= 38; index++) {
    const angle = (index / 38 - .5) * Math.PI;
    const [x, z] = southArc(.980, angle);
    rail.push(box(.009, .114, .009, x, balcony + .055, z));
    if (index < 38) {
      const [nx, nz] = southArc(.980, angle + Math.PI / 38);
      rail.push(bar([x, balcony + .111, z], [nx, balcony + .111, nz], .010));
    }
  }
  add('c04-south-portico-masonry-and-arches', limestone, southStone, 'structure', southLift);
  add('c04-south-portico-dentil-course', trim, southDentils, 'facade', southLift);
  const southTerraceBalustradeBatch = add('c04-south-terrace-stone-balustrade', trim,
    southTerraceBalustrade, 'facade', southLift);
  if (southTerraceBalustradeBatch) {
    southTerraceBalustradeBatch.userData = {
      bayCount: 5,
      balusterCount: terraceBalusterCount,
      level: 'terrace',
      style: 'open stone balustrade between column pedestals',
    };
  }
  const southColumnBatch = add('c04-six-ionic-columns', trim, southColumns, 'structure', southLift);
  if (southColumnBatch) {
    southColumnBatch.userData.columnCount = 6;
    southColumnBatch.userData.columnOrder = 'Ionic';
    southColumnBatch.userData.arc = 'semicircular';
  }
  const ironworkBatch = add('c05-curved-truman-balcony-and-stair-ironwork', iron, rail,
    'facade', southLift, 'dark');
  if (ironworkBatch) {
    ironworkBatch.userData = {
      balcony: 'Truman',
      balconyArcDegrees: 180,
      stairRailFlights: 2,
      finish: 'dark wrought iron',
    };
  }
  const stairBatch = add('c06-two-south-stair-flights', trim, steps, 'structure', southLift);
  if (stairBatch) stairBatch.userData = { flights: 2, stepsPerFlight: 22 };
  const southInfillBatch = add('c04-south-portal-and-window-infill', glass, southDoors,
    'facade', southLift, 'glazing');
  if (southInfillBatch) southInfillBatch.userData = { groundFloorArches: 3, southBowWindowBays: 5 };
  const southJointBatch = add('c04-south-stone-joints-and-sashes', trim, southFrames,
    'facade', southLift);
  if (southJointBatch) {
    southJointBatch.userData = {
      southBowBays: 5,
      southBowWindowHead: 'flat',
      southBowSashGrid: { columns: 3, rows: 4 },
    };
  }

  const southLanternIron: THREE.BufferGeometry[] = [];
  const southLanternGlass: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const angle = side * Math.PI / 14;
    const [lx, lz] = southArc(1.10, angle);
    const place = (g: THREE.BufferGeometry) => g.rotateY(angle).translate(lx, 0, lz);
    southLanternIron.push(place(box(.036, .112, .022, 0, .435, -.010)),
      place(bar([0, .478, -.012], [0, .478, .048], .009)),
      place(bar([0, .478, .048], [0, .458, .048], .008)),
      place(box(.066, .009, .066, 0, .447, .048)),
      place(new THREE.ConeGeometry(.050, .042, 4).rotateY(Math.PI / 4).translate(0, .468, .048)),
      place(box(.060, .008, .060, 0, .330, .048)),
      place(cylinder(.007, .005, .024, 0, .488, .048, 10)));
    for (const dx of [-.025, .025]) {
      for (const dz of [-.025, .025]) {
        southLanternIron.push(place(box(.006, .102, .006, dx, .385, .048 + dz)));
      }
    }
    southLanternGlass.push(place(box(.044, .096, .044, 0, .385, .048)));
  }
  const southLanternBatch = add('c04-south-entry-lanterns', iron, southLanternIron,
    'facade', southLift, 'dark');
  if (southLanternBatch) southLanternBatch.userData = { count: 2, placement: 'flanking central arch' };
  const southLanternGlassBatch = add('c04-south-entry-lantern-glazing', lampGlass, southLanternGlass,
    'facade', southLift, 'glazing');
  if (southLanternGlassBatch) southLanternGlassBatch.userData = { count: 2 };

  const northTrim: THREE.BufferGeometry[] = [
    box(1.64, .075, 1.063, 0, .483, northEdge + .50),
    box(1.66, .139, 1.048, 0, 1.899, northEdge + .51),
    relief([[-.86, 1.963], [.86, 1.963], [0, 2.315]], .98).translate(0, 0, northEdge),
    bar([-.88, 1.972, northEdge - .014], [0, 2.330, northEdge - .014], .041, .053),
    bar([.88, 1.972, northEdge - .014], [0, 2.330, northEdge - .014], .041, .053),
    box(1.74, .032, .075, 0, 1.970, northEdge),
  ];
  const northDentils: THREE.BufferGeometry[] = [];
  for (let index = 0; index <= 24; index++) {
    const x = (index / 24 - .5) * 1.66;
    northDentils.push(box(.015, .024, .026, x, 1.944, northEdge - .026));
  }
  for (const side of [-1, 1]) {
    for (let index = 1; index <= 10; index++) {
      const t = index / 11;
      northDentils.push(box(.014, .022, .025,
        side * .86 * (1 - t), 1.963 + .352 * t, northEdge - .026));
    }
  }
  const northColumns: THREE.BufferGeometry[] = [];
  for (const x of [-.755, -.251, .251, .755]) northColumns.push(...column(x, northEdge + .076, terrace, 1.830, Math.PI));
  for (const x of [-.755, .755]) {
    northColumns.push(...column(x, -1.77, terrace, 1.830, Math.PI / 2));
    northTrim.push(box(.105, 1.31, .076, x, 1.175, -halfDepth - .026));
  }
  // The north entrance flight was five floating treads starting 0.2 above the
  // carriage drive. Build a solid 17-riser stone stair that now lands on the
  // drive and meets the north portico platform without a gap.
  const northStairRisers = 17;
  const northStairGround = .18;
  const northStairTop = .5205;
  const northStairFront = -2.85;
  const northStairBack = -2.36;
  const northStairRise = (northStairTop - northStairGround) / northStairRisers;
  const northStairRun = (northStairBack - northStairFront) / northStairRisers;
  for (let index = 0; index < northStairRisers; index++) {
    const top = northStairGround + (index + 1) * northStairRise;
    const front = northStairFront + index * northStairRun;
    northTrim.push(box(1.32, top - .176, northStairBack - front, 0, (top + .176) / 2,
      (northStairBack + front) / 2));
  }
  for (const side of [-1, 1]) {
    northTrim.push(bar([side * .678, northStairGround + .008, northStairFront],
      [side * .678, northStairTop + .004, northStairBack], .026, .050));
  }
  for (const x of [-.36, .36]) {
    northTrim.push(bar([x, 1.825, -1.62], [x, 1.649, -1.62], .010),
      cylinder(.038, .030, .062, x, 1.592, -1.62, 8));
  }
  const fanlightRadius = .132;
  const fanlightY = 1.095;
  const fanlightZ = -halfDepth - .022;
  const fanlightGlass: THREE.BufferGeometry[] = [
    new THREE.CircleGeometry(fanlightRadius, 24, 0, Math.PI)
      .rotateY(Math.PI).translate(0, fanlightY, fanlightZ),
  ];
  northTrim.push(new THREE.TorusGeometry(fanlightRadius + .018, .018, 6, 24, Math.PI)
    .rotateY(Math.PI).translate(0, fanlightY, fanlightZ - .006));
  for (const angle of [Math.PI / 6, Math.PI / 3, Math.PI / 2, Math.PI * 2 / 3, Math.PI * 5 / 6]) {
    northTrim.push(bar([0, fanlightY, fanlightZ - .013],
      [Math.cos(angle) * fanlightRadius * .96, fanlightY + Math.sin(angle) * fanlightRadius * .96,
        fanlightZ - .013], .008, .009));
  }
  const porticoLamp: THREE.BufferGeometry[] = [];
  const porticoLampGlass: THREE.BufferGeometry[] = [];
  const lampZ = (northEdge - halfDepth) / 2;
  porticoLamp.push(bar([0, 1.885, lampZ], [0, 1.035, lampZ], .010, .010),
    box(.145, .021, .145, 0, 1.034, lampZ), box(.164, .025, .164, 0, .826, lampZ));
  for (const [dx, dz] of [[-.061, -.061], [-.061, .061], [.061, -.061], [.061, .061]]) {
    porticoLamp.push(box(.012, .205, .012, dx, .930, lampZ + dz));
  }
  porticoLamp.push(new THREE.ConeGeometry(.105, .085, 4).rotateY(Math.PI / 4).translate(0, 1.035, lampZ));
  porticoLampGlass.push(box(.112, .178, .112, 0, .930, lampZ));
  const northPorticoBatch = add('c03-north-pediment-porte-cochere-and-steps', trim, northTrim,
    'structure', northLift);
  if (northPorticoBatch) {
    northPorticoBatch.userData.northEntranceStair = {
      risers: northStairRisers,
      topY: northStairTop,
      groundY: northStairGround,
      solid: true,
    };
  }
  add('c03-north-portico-dentil-course', trim, northDentils, 'facade', northLift);
  const northColumnBatch = add('c03-north-four-front-and-two-return-columns', trim, northColumns,
    'structure', northLift);
  if (northColumnBatch) {
    northColumnBatch.userData.frontColumns = 4;
    northColumnBatch.userData.returnColumns = 2;
  }
  const fanlightBatch = add('c03-north-fanlight-glazing', glass, fanlightGlass,
    'facade', northLift, 'glazing');
  if (fanlightBatch) {
    fanlightBatch.userData = { radius: fanlightRadius, spokes: 5, flatBase: true };
  }
  const porticoLanternBatch = add('c03-portico-hanging-lantern-and-chain', iron, porticoLamp,
    'facade', northLift, 'dark');
  if (porticoLanternBatch) {
    porticoLanternBatch.userData = { lanternCount: 1, suspendedFromEntablature: true };
  }
  add('c03-portico-lantern-glazing', lampGlass, porticoLampGlass, 'facade', northLift, 'glazing');

  const balustrade: THREE.BufferGeometry[] = [];
  let balusterCount = 0;
  let pierCount = 0;
  const railLine = (start: Plan, end: Plan, count: number) => {
    balustrade.push(bar([start[0], 1.933, start[1]], [end[0], 1.933, end[1]], .039, .070),
      bar([start[0], 2.103, start[1]], [end[0], 2.103, end[1]], .036, .078));
    for (let index = 0; index <= count; index++) {
      const x = THREE.MathUtils.lerp(start[0], end[0], index / count);
      const z = THREE.MathUtils.lerp(start[1], end[1], index / count);
      if (index % 8) {
        balusterCount++;
        balustrade.push(lathe(baluster, x, 1.951, z, 9));
      } else {
        pierCount++;
        balustrade.push(box(.086, .142, .082, x, 2.020, z));
      }
    }
  };
  railLine([-2.55, -1.30], [2.55, -1.30], 72);
  for (const side of [-1, 1]) {
    railLine([side * 2.55, -1.30], [side * 2.55, 1.30], 32);
    railLine([side * 1.067, 1.30], [side * 2.55, 1.30], 24);
  }
  for (let index = 0; index < 32; index++) {
    const angle = (index / 32 - .5) * Math.PI;
    const [x, z] = southArc(1.067, angle);
    const [nx, nz] = southArc(1.067, angle + Math.PI / 32);
    balusterCount++;
    balustrade.push(bar([x, 2.103, z], [nx, 2.103, nz], .036, .078),
      lathe(baluster, x, 1.943, z, 9));
  }
  const roofBase = rectangle(-2.51, -1.25, 2.51, 1.25);
  const roofTop = rectangle(-1.93, -.70, 1.93, .70);
  const roof = [loftPlans(roofBase, roofTop, 1.911, 2.23), footprint(roofTop, 2.221, .012),
    footprint(sector(.68), 2.236, .025)];
  const stacks: THREE.BufferGeometry[] = [];
  for (const face of [-1, 1]) {
    for (const [index, x] of [-2.32, -1.54, -.57, .58, 1.54, 2.32].entries()) {
      const z = face * (index % 3 === 0 ? .73 : .89);
      const cap = index % 3 === 0 ? 2.28 : 2.415;
      stacks.push(box(.145, cap - 2.02, .119, x, (cap + 2.02) / 2, z),
        box(.178, .031, .151, x, cap, z), cylinder(.025, .021, .047, x, cap + .015, z, 14));
    }
  }
  const balustradeBatch = add('c08-open-stone-balustrade', trim, balustrade, 'facade', roofLift);
  if (balustradeBatch) {
    balustradeBatch.userData = {
      balusterCount,
      pierCount,
      pierced: true,
      wrapsSouthBow: true,
    };
  }
  add('c08-hipped-roof-and-south-terrace-cover', slate, roof, 'crown', roofLift, 'dark');
  const chimneyBatch = add('c09-roof-chimneys', limestone, stacks, 'crown', roofLift);
  if (chimneyBatch) {
    chimneyBatch.userData = { chimneyCount: 12, perFace: 6, alternatingCapHeights: true };
  }
  add('c09-flagpole', iron, [cylinder(.011, .008, .73, 0, 2.256, .1, 12)], 'crown', roofLift, 'dark');

  const flagTop = 2.966;
  const flagBottom = 2.792;
  const flagLeft = .012;
  const flagWidth = .298;
  const flagStripe = (flagTop - flagBottom) / 13;
  const flagZ = .10;
  const redStripes: THREE.BufferGeometry[] = [];
  const whiteStripes: THREE.BufferGeometry[] = [];
  for (let stripe = 0; stripe < 13; stripe++) {
    const y = flagTop - (stripe + .5) * flagStripe;
    const geometry = box(flagWidth, flagStripe + .0008, .006,
      flagLeft + flagWidth / 2, y, flagZ);
    (stripe % 2 === 0 ? redStripes : whiteStripes).push(geometry);
  }
  const cantonWidth = flagWidth * .40;
  const cantonHeight = flagStripe * 7;
  const stars: THREE.BufferGeometry[] = [];
  for (let row = 0; row < 9; row++) {
    const count = row % 2 === 0 ? 6 : 5;
    const y = flagTop - (row + .5) * cantonHeight / 9;
    for (let column = 0; column < count; column++) {
      const offset = count === 6 ? (column + .5) / 6 : (column + 1) / 6;
      stars.push(box(.006, .006, .016, flagLeft + offset * cantonWidth, y, flagZ));
    }
  }
  const flagRed = stone(ctx, 0xa92c36, .82, 0, 'plaster');
  const flagWhite = stone(ctx, 0xf2eee4, .82, 0, 'plaster');
  const flagBlue = stone(ctx, 0x273456, .82, 0, 'plaster');
  const flagStar = stone(ctx, 0xf1ede1, .72, 0, 'plaster');
  const redStripeBatch = add('c09-flag-red-stripes', flagRed, redStripes, 'crown', roofLift, 'accent');
  if (redStripeBatch) redStripeBatch.userData = { stripeCount: 7, topAndBottomRed: true };
  const whiteStripeBatch = add('c09-flag-white-stripes', flagWhite, whiteStripes,
    'crown', roofLift, 'accent');
  if (whiteStripeBatch) whiteStripeBatch.userData = { stripeCount: 6 };
  const cantonBatch = add('c09-flag-canton', flagBlue,
    [box(cantonWidth, cantonHeight, .012, flagLeft + cantonWidth / 2,
      flagTop - cantonHeight / 2, flagZ)], 'crown', roofLift, 'accent');
  if (cantonBatch) cantonBatch.userData = { stripeHeightCanton: 7, hoistSide: true };
  const starBatch = add('c09-flag-stars', flagStar, stars, 'crown', roofLift, 'accent');
  if (starBatch) starBatch.userData = { starCount: stars.length, rows: 9 };

  for (const side of [-1, 1]) {
    const x = side * 3.365;
    const length = 1.65;
    const depth = .72;
    const openZ = .51;
    // The HABS / Rose Garden references show a solid attic parapet with raised
    // pedestals over the bays, not a bare flat roof slab.
    const parapetBase = .733;
    const roof = add('c10-open-colonnade-' + side + '-roof-floor', limestone, [
      box(length, .105, depth, x, .138, .20),
      box(length + .08, .074, depth + .08, x, .675, .20),
      box(length + .11, .042, .13, x, .712, openZ - .015),
      box(length + .08, .048, .03, x, parapetBase + .024, .20 - (depth + .08) / 2 + .015),
      box(length + .08, .048, .03, x, parapetBase + .024, .20 + (depth + .08) / 2 - .015),
      box(.03, .048, depth + .08, x - (length + .08) / 2 + .015, parapetBase + .024, .20),
      box(.03, .048, depth + .08, x + (length + .08) / 2 - .015, parapetBase + .024, .20),
      ...Array.from({ length: 7 }, (_, index) => box(.068, .072, .085,
        x + (index - 3) * (length - .17) / 6, parapetBase + .036,
        .20 + (depth + .08) / 2 - .027)),
    ], 'structure', [side * .40, .18, 0]);
    const columns: THREE.BufferGeometry[] = [];
    for (let index = 0; index < 7; index++) {
      const cx = x + (index - 3) * (length - .17) / 6;
      columns.push(cylinder(.034, .026, .462, cx, .183, openZ, 20),
        box(.083, .026, .083, cx, .654, openZ), box(.074, .022, .074, cx, .176, openZ));
    }
    const openColumns = add('c10-open-colonnade-' + side + '-columns', trim, columns,
      'structure', [side * .40, .18, 0]);
    if (openColumns) {
      openColumns.userData.columnCount = 7;
      openColumns.userData.bayCount = 6;
      openColumns.userData.axisZ = openZ;
      openColumns.userData.axisX = x;
      openColumns.userData.bayPitch = (length - .17) / 6;
    }
    if (roof) {
      roof.userData.bayCount = 6;
      roof.userData.parapet = 'solid attic with raised pedestals';
      roof.userData.parapetPedestals = 7;
    }

    const recess: THREE.BufferGeometry[] = [];
    const recessGlass: THREE.BufferGeometry[] = [];
    const recessTrim: THREE.BufferGeometry[] = [];
    for (let index = 0; index < 6; index++) {
      const cx = x + (index - 2.5) * (length - .17) / 6;
      const isDoor = index === 2 || index === 3;
      const bayWidth = (length - .17) / 6 - .038;
      const sill = isDoor ? .135 : .315;
      const top = isDoor ? .585 : .575;
      recess.push(box(bayWidth, .638 - .125, .095, cx, ((.638 + .125) / 2), -.055));
      recessGlass.push(box(bayWidth - .047, top - sill, .018, cx, (top + sill) / 2, -.107));
      recessTrim.push(box(.023, top - .122, .035, cx - bayWidth / 2 + .011, (top + .122) / 2, -.108),
        box(.023, top - .122, .035, cx + bayWidth / 2 - .011, (top + .122) / 2, -.108),
        box(bayWidth, .024, .037, cx, top, -.108));
      if (!isDoor) recessTrim.push(box(bayWidth, .025, .039, cx, sill, -.108));
      for (const dx of [-.031, .031]) {
        recessTrim.push(box(.006, top - sill - .018, .022, cx + dx, (top + sill) / 2, -.118));
      }
    }
    add('c10-open-colonnade-' + side + '-inner-wall-piers', trim, recess, 'structure',
      [side * .40, .18, 0]);
    add('c10-open-colonnade-' + side + '-recessed-doors-and-windows', glass, recessGlass,
      'facade', [side * .40, .18, 0], 'glazing');
    add('c10-open-colonnade-' + side + '-jambs-and-sills', trim, recessTrim,
      'facade', [side * .40, .18, 0]);
  }
}
