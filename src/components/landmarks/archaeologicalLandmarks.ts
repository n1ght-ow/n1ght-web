import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  footprint,
  gridSurface,
  lathe,
  loftPlans,
  relief,
  rotate,
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

const FACINGS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];

const CASTILLO_WIDTH = 6.5;
// Marquina's plan has a slightly shorter north–south axis. INAH reports
// the longer side as the approximately 55.5 m reference dimension.
const CASTILLO_DEPTH_RATIO = 50.5 / 55.5;
const STAIR_CLEAR_WIDTH = 1.42;
const RAIL_CENTRE = .76;
const CASTILLO_DATUM = .085;
const CASTILLO_RISE = CASTILLO_WIDTH * 24 / 55.5;
const CASTILLO_TEMPLE = CASTILLO_DATUM + CASTILLO_RISE;
const CASTILLO_TOP = CASTILLO_TEMPLE + CASTILLO_WIDTH * 6 / 55.5;
const STAIR_START = 3.43;
const STAIR_END = 1.114;
const TOP_TERRACE_RADIUS = 1.115;
const ARCHIVE_PANEL_COUNTS = [4, 4, 4, 3, 3, 3, 2, 2, 1];
// The east-west temple front measures about 0.65 of the top terrace in the
// restored aerial reference, while the old model roof occupied 0.80.
const TEMPLE_PLAN_SCALE = .9;

function stairZ(heightFraction: number) {
  return THREE.MathUtils.lerp(STAIR_START, STAIR_END, heightFraction);
}

function castilloPlan(radius: number, notchBack: number) {
  const corner = .086;
  const halfCut = STAIR_CLEAR_WIDTH / 2 - .025;
  const edge: Plan[] = [
    [-radius + corner, radius], [-halfCut, radius], [-halfCut, notchBack],
    [halfCut, notchBack], [halfCut, radius], [radius - corner, radius],
    ...[1,2,3].map((i): Plan => [
      radius - corner + corner * Math.sin(i * Math.PI / 8),
      radius - corner + corner * Math.cos(i * Math.PI / 8),
    ]),
  ];
  return FACINGS.flatMap((a) => edge.map((point) => rotate(point, a))).reverse();
}

export function keepCastilloCameraOutside(position: THREE.Vector3) {
  if (position.y >= CASTILLO_TOP + .17) return false;
  const pyramid = position.y < CASTILLO_TEMPLE + .07;
  const extent = pyramid
    ? stairZ(THREE.MathUtils.clamp((position.y - CASTILLO_DATUM) / CASTILLO_RISE, 0, 1)) + .18
    : 1.13;
  const depth = extent * CASTILLO_DEPTH_RATIO;
  if (Math.abs(position.x) >= extent || Math.abs(position.z) >= depth) return false;
  if (!pyramid && position.y > CASTILLO_TOP - .07) {
    position.y = CASTILLO_TOP + .17;
  } else if (Math.abs(position.x) / extent > Math.abs(position.z) / depth) {
    position.x = position.x < 0 ? -extent : extent;
  } else {
    position.z = position.z < 0 ? -depth : depth;
  }
  return true;
}

// Longitudinal sections traced proportionally from the restored north stair
// head. The upper jaw is a solid, independent mass over the open mouth.
const SERPENT_SKULL = [
  [-.19,.047,.045,.145], [-.144,.109,.043,.208], [-.094,.121,.049,.260],
  [-.023,.114,.110,.293], [.055,.101,.184,.312], [.116,.090,.207,.326],
  [.157,.070,.214,.303], [.176,.034,.230,.276], [.182,.001,.251,.254],
] as const;
const SERPENT_JAW = [
  [-.171,.050,.007,.106], [-.117,.111,.008,.133], [-.057,.119,.010,.132],
  [.048,.106,.013,.095], [.114,.085,.014,.088], [.142,.064,.017,.070],
  [.157,.030,.022,.052], [.160,.001,.034,.037],
] as const;

function serpentStone(
  sections: ReadonlyArray<readonly [number, number, number, number]>, x: number,
  z: number, heightScale: number,
) {
  return gridSurface((sections.length - 1) * 4, 24, (u, v) => {
    const along = u * (sections.length - 1);
    const index = Math.min(Math.floor(along), sections.length - 2);
    const left = sections[index];
    const right = sections[index + 1];
    const f = along - index;
    const [pz, width, bottom, top] = left.map((value, i) => THREE.MathUtils.lerp(value, right[i], f));
    const a = Math.PI * 2 * v;
    return [
      x - width * Math.sin(a),
      CASTILLO_DATUM + heightScale * THREE.MathUtils.lerp(bottom, top, (1 + Math.cos(a)) / 2),
      z + pz,
    ];
  });
}

function serpentCheek(x: number, sign: number, z: number) {
  const points: Point[] = [];
  const segments = 21;
  for (let i = 0; i <= segments; i++) {
    const angle = i / segments * Math.PI * 2.1;
    const radius = .013 + .037 * (i / segments);
    points.push([x + sign * (.108 + i / segments * .012), CASTILLO_DATUM + .125 + Math.cos(angle) * radius,
      z - .052 + Math.sin(angle) * radius]);
  }
  return points.slice(1).map((point, i) => bar(points[i], point, .010, .012));
}

export function buildChichenItza(ctx: ArchitectureBuilderContext) {
  ctx.root.scale.z = CASTILLO_DEPTH_RATIO;
  const limestone = stone(ctx, 0x87867b, .92, 0, 'masonry');
  const paleStone = stone(ctx, 0xa3a194, .91, 0, 'masonry');
  const weathered = stone(ctx, 0x727166, .97, 0, 'masonry');
  const plaza = stone(ctx, 0x8d8264, .96, 0, 'sandstone');
  const interior = stone(ctx, 0x615e55, .97, 0, 'masonry');
  const serpentShadow = stone(ctx, 0x403d36, .96, 0, 'masonry');

  function mount(name: string, material: THREE.Material, pieces: THREE.BufferGeometry[],
    layer: 'foundation' | 'structure' | 'facade' | 'crown', move?: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone') {
    const mesh = bunch(ctx, material, pieces, layer, move, appearance);
    if (mesh) mesh.name = name;
    return mesh;
  }

  mount('Plaza / exhibit ground', plaza, [
    footprint([[-3.74, -3.68], [3.68, -3.62], [3.78, 3.80], [-3.60, 3.86]], .02, .065),
  ], 'foundation');

  for (let tier = 0; tier < ARCHIVE_PANEL_COUNTS.length; tier++) {
    const bottomFraction = tier / 9;
    const topFraction = (tier + 1) / 9;
    const y0 = CASTILLO_DATUM + CASTILLO_RISE * bottomFraction;
    const y1 = CASTILLO_DATUM + CASTILLO_RISE * topFraction;
    const h = y1 - y0;
    const faceBottom = THREE.MathUtils.lerp(CASTILLO_WIDTH / 2, TOP_TERRACE_RADIUS, bottomFraction) + (tier ? -.087 : 0);
    const faceTop = THREE.MathUtils.lerp(CASTILLO_WIDTH / 2, TOP_TERRACE_RADIUS, topFraction);
    const slope = (faceTop - faceBottom) / (h - .018);
    const bottom = castilloPlan(faceBottom, Math.min(faceBottom - .04, stairZ(bottomFraction) - .135));
    const top = castilloPlan(faceTop, Math.min(faceTop - .04, stairZ(topFraction) - .135));
    const notch = Math.min(faceTop - .04, stairZ(topFraction) - .135);
    const trimTop = castilloPlan(faceTop + .019, notch);
    const trimBottom = castilloPlan(faceTop + .036, notch);
    const move: Point = [0, .15 + tier * .18, 0];

    mount(`Terrace ${tier + 1} / battered masonry and stair recesses`, limestone, [
      loftPlans(bottom, top, y0, y1 - .018),
      footprint(top, y1 - .018, .018),
    ], 'structure', move);
    mount(`Terrace ${tier + 1} / projecting upper course`, paleStone, [
      loftPlans(trimBottom, trimTop, y1 - .041, y1),
    ], 'facade', move);

    const cleanPanels: THREE.BufferGeometry[] = [];
    const residualPanels: THREE.BufferGeometry[] = [];
    const wallZ = (y: number) => faceBottom + slope * (y - y0);
    const pitch = Math.atan(slope);
    for (const [side, angle] of FACINGS.entries()) {
      const restored = side === 0 || side === 1;
      const count = ARCHIVE_PANEL_COUNTS[tier];
      const left = RAIL_CENTRE + .088;
      const right = faceTop - .13;
      const width = (right - left) / count;
      const rowY = y0 + h * .49;
      for (const sign of [-1, 1]) {
        for (let panel = 0; panel < count; panel++) {
          const x = sign * (left + width * (panel + .50));
          const eroded = side === 2 && sign < 0 && tier < 6;
          const reliefHeight = restored ? .022 : eroded ? .004 : .013;
          const out = restored ? cleanPanels : residualPanels;
          const w = width * (eroded ? .32 : .41);
          // The projecting stone panel is continuous with its upper course.
          // Its narrower lower edge creates the stepped outline on the battered face.
          const panelShape: Plan[] = [
            [-w, .114], [w, .114], [w, .038], [w * .85, .038], [w * .85, -.080],
            [-w * .85, -.080], [-w * .85, .038], [-w, .038],
          ];
          const erodedProfile: Plan[] = [[-w,.085],[w,.090],[w*.84,.044],[w*.42,.024],[-w*.77,.029]];
          out.push(relief(eroded ? erodedProfile : panelShape, reliefHeight + .005).rotateX(pitch)
            .translate(x, rowY, wallZ(rowY) - .006).rotateY(angle));
        }
      }
    }
    mount(`Terrace ${tier + 1} / restored panel courses`, paleStone, cleanPanels, 'facade', move);
    mount(`Terrace ${tier + 1} / weathered panel courses`, weathered, residualPanels, 'facade', move);
  }

  for (const [side, a] of FACINGS.entries()) {
    const treads: THREE.BufferGeometry[][] = [[], []];
    const count = 91;
    const run = (STAIR_START - STAIR_END) / count;
    const rise = CASTILLO_RISE / count;
    for (let n = 0; n < count; n++) {
      const z = STAIR_START - (n + .5) * run;
      const y = CASTILLO_DATUM + (n + 1) * rise;
      const pieces = treads[Math.floor(variation(n * 17 + side * 41) * 2)];
      pieces.push(box(STAIR_CLEAR_WIDTH, rise + .061, run + .001, 0, y - (rise + .061) / 2, z).rotateY(a));
    }

    const stairFill: Plan[] = [
      [STAIR_START, CASTILLO_DATUM], [STAIR_END-.20, CASTILLO_DATUM],
      [STAIR_END-.20, CASTILLO_TEMPLE-.025], [STAIR_END, CASTILLO_TEMPLE-.025],
    ];
    const backingWidth = STAIR_CLEAR_WIDTH - .028;
    const backing = relief(stairFill, backingWidth).rotateY(-Math.PI / 2)
      .translate(backingWidth / 2, 0, 0).rotateY(a);
    const rails: THREE.BufferGeometry[] = [];
    for (const x of [-RAIL_CENTRE, RAIL_CENTRE]) {
      const crown: Plan[] = side < 2
        ? [[STAIR_END - .023, CASTILLO_TEMPLE + .029]]
        : [.14, .27, .38, .55, .67, .82, .93, 1].map((fraction, index) => [
            stairZ(fraction),
            CASTILLO_DATUM + CASTILLO_RISE * fraction + .043 -
              variation(side * 47 + index * 7 + (x > 0 ? 3 : 0)) * .037,
          ]);
      const alfarda: Plan[] = [
        [STAIR_END - .023, CASTILLO_TEMPLE - .061],
        [STAIR_START + .015, CASTILLO_DATUM],
        [STAIR_START + .015, CASTILLO_DATUM + .062],
        ...crown,
      ];
      rails.push(relief(alfarda, .151).rotateY(-Math.PI / 2).translate(x + .0755, 0, 0).rotateY(a));
    }
    const [dx,dz] = rotate([0, 1.02], a);
    const move: Point = [dx, .26, dz];
    const direction = ['North','West','South','East'][side];
    mount(`${direction} / 91 exposed stair treads`, side < 2 ? limestone : weathered, treads[0], 'facade', move);
    mount(`${direction} / stair stone variations`, side < 2 ? paleStone : limestone, treads[1], 'facade', move);
    mount(`${direction} / alfardas and stair backing`, side < 2 ? paleStone : weathered,
      [backing, ...rails], 'facade', move);
  }

  const headStone: THREE.BufferGeometry[] = [];
  const carving: THREE.BufferGeometry[] = [];
  const serpentInlay: THREE.BufferGeometry[] = [];
  const serpentCrest: THREE.BufferGeometry[] = [];
  for (const x of [-RAIL_CENTRE, RAIL_CENTRE]) {
    const z = 3.477 + (x > 0 ? .016 : 0);
    const scale = x > 0 ? 1 : .91;
    headStone.push(serpentStone(SERPENT_SKULL, x, z, scale), serpentStone(SERPENT_JAW, x, z, scale));
    headStone.push(loftPlans(
      [[x-.084,z+.130],[x+.090,z+.127],[x+.080,z+.281],[x-.045,z+.306]],
      [[x-.076,z+.132],[x+.075,z+.136],[x+.068,z+.268],[x-.038,z+.292]],
      CASTILLO_DATUM + .009, CASTILLO_DATUM + .048,
    ));
    for (const sign of [-1,1]) {
      carving.push(...serpentCheek(x, sign, z));
      carving.push(sphere(.045, 0, 0, 0, 14, 9).scale(.58,.45,1.31).translate(x + sign * .082, CASTILLO_DATUM + scale * .243, z - .020));
      serpentInlay.push(
        sphere(.014, 0, 0, 0, 10, 7).scale(.72, .46, 1.16)
          .translate(x + sign * .100, CASTILLO_DATUM + scale * .247, z - .013),
        sphere(.008, 0, 0, 0, 8, 6).scale(1.25, .72, .75)
          .translate(x + sign * .041, CASTILLO_DATUM + scale * .174, z + .157),
        box(.030, .010, .074, x + sign * .046, CASTILLO_DATUM + scale * .100, z + .187),
      );
      for (const tooth of [-1, 0, 1]) {
        carving.push(bar(
          [x + sign * (.030 + tooth * .020), CASTILLO_DATUM + scale * .090, z + .185],
          [x + sign * (.034 + tooth * .022), CASTILLO_DATUM + scale * .146, z + .174],
          .0048, .0060,
        ));
      }
      for (let feather = 0; feather < 3; feather++) {
        const fx = x + sign * (.035 + feather * .043);
        serpentCrest.push(
          sphere(.050, 0, 0, 0, 10, 7).scale(1.20, .30, .52)
            .translate(fx, CASTILLO_DATUM + scale * (.174 + feather * .030), z - .168),
          bar(
            [fx - .035, CASTILLO_DATUM + scale * .152, z - .158],
            [fx + .033, CASTILLO_DATUM + scale * (.196 + feather * .026), z - .170],
            .0065, .010,
          ),
        );
      }
      for (const [i, end] of [[0,.152],[1,.177],[2,.199]]) {
        const line = CASTILLO_DATUM + end;
        carving.push(bar([x + sign * .092,line,z-.110], [x + sign * .116,line-.031+i*.01,z-.037],.010,.014));
      }
    }
  }
  mount('North / two feathered serpent heads and open jaws', paleStone, headStone, 'facade', [0,.26,1.02]);
  mount('North / serpent cheeks, eyes and feather relief', limestone, carving, 'facade', [0,.26,1.02]);
  mount('North / serpent eye sockets, nostrils and tongues', serpentShadow, serpentInlay, 'facade', [0,.26,1.02], 'recess');
  mount('North / serpent feather collars and incised ribs', paleStone, serpentCrest, 'facade', [0,.26,1.02]);

  const ty = CASTILLO_TEMPLE;
  const top = CASTILLO_TOP;
  const templeLift: Point = [0, 2.38, 0];
  const scaleTemplePlan = (pieces: THREE.BufferGeometry[]) =>
    pieces.map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE));
  const templeBody: THREE.BufferGeometry[] = [];
  const doorwayLedges: THREE.BufferGeometry[] = [];
  // Four outer accesses. The north portico is wider and opens toward a recessed
  // partition with its own passage. Side/rear doors open into the inner room.
  for (const [side, a] of FACINGS.entries()) {
    const door = side === 0 ? 1.171 : .209;
    const jamb = (1.60 - door) / 2;
    const lintelY = side === 0 ? ty + .300 : ty + .235;
    for (const sign of [-1,1]) {
      templeBody.push(box(jamb + .058, lintelY - ty, .212,
        sign * (door / 2 + jamb / 2), (lintelY + ty) / 2, .682).rotateY(a));
    }
    const lintelH = ty + .358 - lintelY;
    templeBody.push(box(1.64, lintelH, .212, 0, lintelY + lintelH / 2, .682).rotateY(a));
    doorwayLedges.push(box(door + .028, .022, .244, 0, ty + .011, .697).rotateY(a));
  }
  for (const side of [-1,1]) {
    templeBody.push(box(.46, .313, .121, side * .34, ty + .1565, .182));
  }
  templeBody.push(box(.24, .061, .121, 0, ty + .284, .182));
  const templeMesh = mount('Temple / four passages, lintels and interior partition', limestone,
    scaleTemplePlan(templeBody), 'crown', templeLift);
  if (templeMesh) {
    templeMesh.userData.planScale = TEMPLE_PLAN_SCALE;
    templeMesh.userData.topTerraceWidth = TOP_TERRACE_RADIUS * 2;
  }
  mount('Temple / thresholds', paleStone, scaleTemplePlan(doorwayLedges), 'crown', templeLift);
  mount('Temple / interior floor', interior,
    scaleTemplePlan([box(1.46, .026, 1.46, 0, ty + .013, 0)]), 'crown', templeLift);

  const templeRoof = mount('Temple / continuous flat roof and double cornice', paleStone, [
    box(1.72, .038, 1.72, 0, ty + .366, 0),
    box(1.66, .047, 1.66, 0, ty + .411, 0),
    box(1.79, .038, 1.79, 0, top - .107, 0),
    box(1.72, .087, 1.72, 0, top - .0435, 0),
  ].map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE)), 'crown', templeLift);
  if (templeRoof) {
    templeRoof.userData.topTerraceWidth = TOP_TERRACE_RADIUS * 2;
    templeRoof.userData.planScale = TEMPLE_PLAN_SCALE;
  }
  mount('Temple / upper stone frieze', limestone, [
    box(1.62, .150, 1.62, 0, ty + .501, 0),
  ].map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE)), 'crown', templeLift);
  mount('Temple / low roof parapet', paleStone, [
    box(1.64, .030, .052, 0, top + .024, .835),
    box(1.64, .030, .052, 0, top + .024, -.835),
    box(.052, .030, 1.64, .835, top + .024, 0),
    box(.052, .030, 1.64, -.835, top + .024, 0),
  ].map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE)), 'crown', templeLift);

  // 0.70 m shaft diameter, about 2.50 m of surviving column. The missing
  // heads are omitted from the portico; they are distinct from the stair sculptures.
  const columnRadius = CASTILLO_WIDTH / 55.5 * .35;
  const shaftHeight = CASTILLO_WIDTH / 55.5 * 2.50;
  const pairedPosts: THREE.BufferGeometry[] = [];
  for (const x of [-.254,.254]) {
    const base = ty + .018;
    pairedPosts.push(lathe([
      [columnRadius*.83,base],[columnRadius,base+.035],[columnRadius*.98,base+.077],
      [columnRadius*.91,base+.083],[columnRadius*.98,base+.091],[columnRadius*.99,base+.168],
      [columnRadius*.90,base+.177],[columnRadius*.94,base+.190],[columnRadius*.89,base+shaftHeight],
    ], x, 0, .736, 18));
    const upper: Plan[] = [
      [-.064,-.059],[.048,-.060],[.066,-.033],[.062,.049],[-.015,.064],[-.060,.035],
    ];
    pairedPosts.push(footprint(upper, ty+.236, .078).translate(x,0,.720));
  }
  pairedPosts.push(
    serpentStone([[-.044,.030,.001,.071],[-.008,.036,.001,.086],[.025,.027,.001,.063],
      [.050,.009,.003,.033]], -.254, .762, .82).translate(0,ty-CASTILLO_DATUM+.018,0),
  );
  mount('Temple / two surviving serpent column shafts', paleStone,
    scaleTemplePlan(pairedPosts), 'crown', templeLift);

  const trim: THREE.BufferGeometry[] = [];
  const lintels: THREE.BufferGeometry[] = [];
  for (const [side, a] of FACINGS.entries()) {
    const cornerLengths = side === 2 ? [-1,1] : [-1,0,1];
    for (const sign of cornerLengths) {
      // Panel borders survive as shallow interrupted runs, with the central
      // north carving above the lintel mostly worn away.
      trim.push(box(.326, .017, .024, sign * .42, ty + .443, .815).rotateY(a));
      trim.push(box(.29, .015, .019, sign * .42, ty + .563, .817).rotateY(a));
    }
    const opening = side === 0 ? 1.17 : .225;
    lintels.push(box(opening, .031, .035, 0, ty + (side === 0 ? .315 : .251), .794).rotateY(a));
  }
  mount('Temple / worn frieze courses and lintel edges', weathered,
    scaleTemplePlan([...trim,...lintels]), 'crown', templeLift);
}
