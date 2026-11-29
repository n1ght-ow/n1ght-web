import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  gridSurface,
  lathe,
  loftPlans,
  redentedCruciformPlan,
  relief,
  rotate,
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

const FACINGS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const TAU = Math.PI * 2;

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
  const limestone = stone(ctx, 0xa89e8a, .87, 0, 'masonry');
  const paleStone = stone(ctx, 0xc2b8a2, .87, 0, 'masonry');
  const weathered = stone(ctx, 0x928571, .94, 0, 'masonry');
  const plaza = stone(ctx, 0x77775c, .95, 0, 'sandstone');
  const interior = stone(ctx, 0x8c7e67, .94, 0, 'masonry');

  function mount(name: string, material: THREE.Material, pieces: THREE.BufferGeometry[],
    layer: 'foundation' | 'structure' | 'facade' | 'crown', move?: Point) {
    const mesh = bunch(ctx, material, pieces, layer, move);
    if (mesh) mesh.name = name;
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
      for (const [i, end] of [[0,.152],[1,.177],[2,.199]]) {
        const line = CASTILLO_DATUM + end;
        carving.push(bar([x + sign * .092,line,z-.110], [x + sign * .116,line-.031+i*.01,z-.037],.010,.014));
      }
    }
  }
  mount('North / two feathered serpent heads and open jaws', paleStone, headStone, 'facade', [0,.26,1.02]);
  mount('North / serpent cheeks, eyes and feather relief', limestone, carving, 'facade', [0,.26,1.02]);

  const ty = CASTILLO_TEMPLE;
  const top = CASTILLO_TOP;
  const templeLift: Point = [0, 2.38, 0];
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
  mount('Temple / four passages, lintels and interior partition', limestone, templeBody, 'crown', templeLift);
  mount('Temple / thresholds', paleStone, doorwayLedges, 'crown', templeLift);
  mount('Temple / interior floor', interior, [box(1.46, .026, 1.46, 0, ty + .013, 0)], 'crown', templeLift);

  mount('Temple / continuous flat roof and double cornice', paleStone, [
    box(1.72, .038, 1.72, 0, ty + .366, 0),
    box(1.66, .047, 1.66, 0, ty + .411, 0),
    box(1.79, .038, 1.79, 0, top - .107, 0),
    box(1.72, .087, 1.72, 0, top - .0435, 0),
  ], 'crown', templeLift);
  mount('Temple / upper stone frieze', limestone, [
    box(1.62, .150, 1.62, 0, ty + .501, 0),
  ], 'crown', templeLift);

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
  mount('Temple / two surviving serpent column shafts', paleStone, pairedPosts, 'crown', templeLift);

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
  mount('Temple / worn frieze courses and lintel edges', weathered, [...trim,...lintels], 'crown', templeLift);
}

export function buildAngkorWat(ctx: ArchitectureBuilderContext) {
  // Weathered Cambodian gray-ochre sandstone + lichen-shaded roof stones + dark sanctuary thresholds.
  const sandstone = [0xa99e87, 0xb2a68f, 0x948976, 0xb8ac94].map((color) => stone(ctx, color, 0.91, 0.0, 'sandstone'));
  const roofStone = stone(ctx, 0x877d6b, 0.86, 0.0, 'masonry');
  const dark = stone(ctx, 0x3f3c33, 0.92, 0.0, 'masonry');
  const soil = stone(ctx, 0x797d65, 0.95, 0.0, 'sandstone');

  const baseY = 0.10;
  bunch(ctx, soil, [box(8.3, 0.10, 7.8, 0, 0.05, 0.12)], 'foundation');

  // 1. THREE CONCENTRIC MOUNT MERU TERRACES (with a genuinely sheer, lofty 3rd Bakan terrace h = 0.84!).
  const podium: THREE.BufferGeometry[] = [];
  const terraceDefs: Array<[number, number, number, number]> = [
    [7.60, 6.80, baseY, 0.22],       // 1st Outer Gallery Terrace (y = 0.10..0.32)
    [5.86, 5.26, 0.32, 0.26],        // 2nd Gallery Terrace (y = 0.32..0.58)
    [3.56, 3.24, 0.58, 0.86],        // 3rd SHEER BAKAN SANCTUARY TERRACE (y = 0.58..1.44 — authentic Mount Meru height!)
  ];
  for (const [i, [w, d, y, h]] of terraceDefs.entries()) {
    podium.push(
      box(w, h, d, 0, y + h / 2, 0),
      // Molded lotus-petal Khmer plinth base & crowning cornice
      box(w + 0.12, 0.06, d + 0.12, 0, y + 0.03, 0),
      box(w + 0.08, 0.05, d + 0.08, 0, y + h * 0.22, 0),
      box(w + 0.11, 0.06, d + 0.11, 0, y + h - 0.04, 0),
    );
    // Pilastered masonry relief panels around the sheer terrace walls
    const coping: THREE.BufferGeometry[] = [];
    for (const [face, a] of FACINGS.entries()) {
      const [len, dep] = face % 2 === 0 ? [w, d] : [d, w];
      const n = Math.round(len / 0.22);
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5 - n / 2) * len) / n;
        if (Math.abs(x) < 0.34 && i > 0) continue;
        coping.push(box(len / n - 0.025, h * 0.56, 0.038, x, y + h * 0.52, dep / 2).rotateY(a));
      }
    }
    bunch(ctx, sandstone[i === 2 ? 2 : 1], coping, 'foundation', [0, -0.12 + i * 0.16, 0]);
  }
  bunch(ctx, sandstone[0], podium, 'foundation');

  // Helper: Continuous Pillared Khmer Gallery with Corbelled Stepped Stone Roof + Corner Pavilions + Cruciform Gopura Gate!
  const buildGalleryRing = (w: number, d: number, y: number, galW: number, liftY: number, hasGopuras: boolean) => {
    const struct: THREE.BufferGeometry[] = [];
    const roofs: THREE.BufferGeometry[] = [];
    const darks: THREE.BufferGeometry[] = [];
    const lift: Point = [0, liftY, 0];

    for (const [side, a] of FACINGS.entries()) {
      const len = side % 2 === 0 ? w : d;
      const centerDist = (side % 2 === 0 ? d : w) / 2 - galW / 2;
      const place = (g: THREE.BufferGeometry) => g.translate(0, 0, centerDist).rotateY(a);
      const bayCount = Math.max(6, Math.round(len / 0.22));
      const bayW = len / bayCount;

      // Full length gallery pillars with zero corner gaps!
      for (let j = 0; j <= bayCount; j++) {
        const x = (j - bayCount / 2) * bayW;
        for (const zOff of [-galW * 0.42, galW * 0.42]) {
          struct.push(
            place(box(0.052, 0.26, 0.058, x, y + 0.13, zOff)),
            place(box(0.072, 0.036, 0.076, x, y + 0.265, zOff)),
          );
        }
      }
      // Dark interior gallery colonnade shadow
      darks.push(place(box(len - 0.18, 0.22, galW * 0.36, 0, y + 0.12, 0)));
      // Continuous entablature & 5-step corbelled barrel roof
      struct.push(place(box(len + 0.06, 0.045, galW + 0.05, 0, y + 0.285, 0)));
      for (let c = 0; c < 5; c++) {
        const s = 1 - c * 0.18;
        roofs.push(place(box(len + 0.06 - c * 0.04, 0.042, galW * s, 0, y + 0.325 + c * 0.038, 0)));
      }

      // Cruciform Multi-Gabled Entrance Gopura Pavilion centered on each side!
      if (hasGopuras) {
        const gw = galW * 1.65;
        struct.push(
          place(box(gw, 0.34, gw, 0, y + 0.17, 0)),
          place(box(gw * 0.65, 0.18, gw * 1.28, 0, y + 0.36, 0)),
        );
        darks.push(place(box(gw * 0.44, 0.26, gw + 0.04, 0, y + 0.13, 0)));
        // Stepped cruciform Khmer tiered Gopura gable roof
        for (let gStep = 0; gStep < 4; gStep++) {
          const gs = 1 - gStep * 0.22;
          roofs.push(
            place(box(gw * gs, 0.055, gw * gs, 0, y + 0.38 + gStep * 0.062, 0)),
            place(box(gw * gs * 0.56, 0.05, gw * gs * 1.32, 0, y + 0.36 + gStep * 0.052, 0)),
          );
        }
      }
    }

    // Corner joining pavilions closing all 4 gallery corners cleanly
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (w / 2 - galW / 2);
        const cz = sz * (d / 2 - galW / 2);
        struct.push(box(galW * 1.25, 0.32, galW * 1.25, cx, y + 0.16, cz));
        for (let c = 0; c < 4; c++) {
          const s = 1.25 - c * 0.24;
          roofs.push(box(galW * s, 0.05, galW * s, cx, y + 0.34 + c * 0.052, cz));
        }
      }
    }

    bunch(ctx, sandstone[0], struct, 'structure', lift);
    bunch(ctx, roofStone, roofs, 'crown', lift);
    bunch(ctx, dark, darks, 'facade', lift, 'recess');
  };

  // Outer 1st gallery, 2nd gallery, and 3rd Bakan gallery surrounding the 5 Prasat towers
  buildGalleryRing(7.24, 6.46, 0.32, 0.38, 0.22, true);
  buildGalleryRing(5.54, 4.94, 0.58, 0.36, 0.52, true);
  buildGalleryRing(3.32, 3.00, 1.44, 0.34, 1.02, false);

  // Inner Cruciform Cloister (Preah Poan) & Twin Freestanding Library Pavilions in the West Courtyard!
  const courtyard: THREE.BufferGeometry[] = [];
  const courtyardRoofs: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    // Twin freestanding Libraries flanking the West approach
    const lx = sx * 2.18;
    const lz = 2.02;
    courtyard.push(box(0.56, 0.26, 0.42, lx, 0.45, lz));
    for (let c = 0; c < 4; c++) {
      courtyardRoofs.push(box(0.62 - c * 0.10, 0.045, 0.48 - c * 0.08, lx, 0.59 + c * 0.045, lz));
    }
  }
  // Cruciform cross-galleries connecting the Central Sanctuary to the 4 Bakan sides
  for (const a of [0, Math.PI / 2]) {
    courtyard.push(box(0.32, 0.28, 2.52, 0, 1.58, 0).rotateY(a));
    courtyardRoofs.push(box(0.36, 0.08, 2.52, 0, 1.75, 0).rotateY(a));
  }
  bunch(ctx, sandstone[1], courtyard, 'structure', [0, 0.68, 0]);
  bunch(ctx, roofStone, courtyardRoofs, 'crown', [0, 0.68, 0]);

  // 2. ULTRA-STEEP 70° AXIAL STAIRCASES climbing the sheer 3rd Bakan Terrace + West Naga Causeway!
  const stairs: THREE.BufferGeometry[] = [];
  for (const a of FACINGS) {
    // Lower staircase 1st -> 2nd terrace
    for (let i = 0; i < 6; i++) {
      const h = (i + 1) * 0.045;
      stairs.push(box(0.46, h, 0.08, 0, 0.32 + h / 2, 2.94 - i * 0.075).rotateY(a));
    }
    // Iconic ultra-steep 70° Bakan staircase climbing from y=0.58 up to y=1.44!
    const steepSteps = 18;
    for (let i = 0; i < steepSteps; i++) {
      const h = ((i + 1) * 0.86) / steepSteps;
      stairs.push(box(0.44, h, 0.045, 0, 0.58 + h / 2, 2.26 - i * 0.042).rotateY(a));
    }
    // Stepped stone stair balustrades
    for (const bx of [-0.28, 0.28]) {
      stairs.push(bar([bx, 0.60, 2.30], [bx, 1.48, 1.50], 0.095, 0.085).rotateY(a));
    }
  }
  // West (+Z) Monumental Causeway with Twin Naga Serpent Balustrades!
  stairs.push(box(0.84, 0.14, 1.10, 0, 0.17, 3.68));
  for (const nx of [-0.46, 0.46]) {
    stairs.push(
      box(0.08, 0.12, 1.08, nx, 0.28, 3.68),
      // Flared multi-headed Naga hood terminal at entrance
      box(0.16, 0.24, 0.09, nx, 0.34, 4.18),
    );
  }
  bunch(ctx, sandstone[1], stairs, 'structure', [0, 0.32, 0]);

  // 3. FIVE AUTHENTIC KHMER REDENTED (20-CORNERED CRUCIFORM) LOTUS-BUD PRASAT TOWERS!
  // Replaces spiky octahedron pineapples with genuine stepped horizontal-corniced redented Khmer tiers!
  const buildPrasat = (x: number, z: number, rBase: number, totalH: number, yBase: number, central: boolean) => {
    const move: Point = [x * 0.28, central ? 1.72 : 1.32, z * 0.28];
    const trunkH = central ? 0.44 : 0.34;
    const baseBody: THREE.BufferGeometry[] = [];
    const darkOpenings: THREE.BufferGeometry[] = [];

    // Redented 20-cornered sanctuary base cella
    const basePlan = redentedCruciformPlan(rBase);
    baseBody.push(
      footprint(basePlan, yBase, trunkH).translate(x, 0, z),
      footprint(redentedCruciformPlan(rBase * 1.08), yBase, 0.06).translate(x, 0, z),
      footprint(redentedCruciformPlan(rBase * 1.10), yBase + trunkH - 0.055, 0.055).translate(x, 0, z),
    );
    // 4 Cardinal projecting sanctuary porch pediments & dark doorway thresholds
    for (const a of FACINGS) {
      const place = (g: THREE.BufferGeometry) => g.rotateY(a).translate(x, 0, z);
      darkOpenings.push(place(box(rBase * 0.42, trunkH * 0.66, 0.03, 0, yBase + trunkH * 0.36, rBase * 0.99)));
      baseBody.push(
        place(
          relief(
            [
              [-rBase * 0.42, yBase + trunkH * 0.72],
              [rBase * 0.42, yBase + trunkH * 0.72],
              [0, yBase + trunkH * 1.18],
            ],
            0.09,
          ).translate(0, 0, rBase * 0.94),
        ),
      );
    }

    // 9 Diminishing Redented Lotus-Bud Tiers (convex Khmer beehive/lotus-bud silhouette!)
    const tierCount = 9;
    const spireH = totalH - trunkH;
    const tierSlice = spireH / tierCount;
    const tierBatches: THREE.BufferGeometry[][] = [[], [], []];
    const corniceCaps: THREE.BufferGeometry[] = [];

    for (let t = 0; t < tierCount; t++) {
      const f0 = t / tierCount;
      const f1 = (t + 1) / tierCount;
      // Convex lotus-bud tapering curve: broad mid-body tapering gracefully to a pointed bud crown!
      const lotusProfile = (f: number) => rBase * (0.14 + 0.84 * Math.pow(Math.cos(f * Math.PI * 0.48), 0.72));
      const r0 = lotusProfile(f0);
      const r1 = lotusProfile(f1);
      const ty0 = yBase + trunkH + t * tierSlice;
      const ty1 = ty0 + tierSlice;

      // Stepped redented cruciform masonry tier
      const plan0 = redentedCruciformPlan(r0);
      const plan1 = redentedCruciformPlan(r1 * 1.02);
      tierBatches[t % 2].push(loftPlans(plan0, plan1, ty0, ty1 - 0.012).translate(x, 0, z));
      // Projecting horizontal cornice rim + cardinal miniature lotus antefixes on every tier!
      corniceCaps.push(footprint(redentedCruciformPlan(r0 * 1.05), ty0, 0.028).translate(x, 0, z));
      for (let k = 0; k < 8; k++) {
        const ka = (k * TAU) / 8;
        const anteR = r0 * (k % 2 === 0 ? 0.98 : 0.78);
        tierBatches[2].push(
          cylinder(r0 * 0.06, 0.005, tierSlice * 0.72, x + Math.cos(ka) * anteR, ty0 + 0.01, z + Math.sin(ka) * anteR, 6),
        );
      }
    }

    // Carved Khmer Lotus-Crown Finial (Kalasha) topping the Prasat
    corniceCaps.push(
      lathe(
        [
          [rBase * 0.22, 0],
          [rBase * 0.19, 0.06],
          [rBase * 0.13, 0.13],
          [rBase * 0.05, 0.20],
          [0.01, 0.26],
        ],
        x,
        yBase + totalH - 0.03,
        z,
        24,
      ),
    );

    bunch(ctx, sandstone[0], baseBody, 'structure', move);
    bunch(ctx, dark, darkOpenings, 'facade', move, 'recess');
    for (const [bi, batch] of tierBatches.entries()) bunch(ctx, sandstone[bi], batch, 'crown', move);
    bunch(ctx, roofStone, corniceCaps, 'crown', move);
  };

  // Four Corner Prasat Towers + Towering Central Mount Meru Prasat (quincunx lotus-bud crown!)
  for (const sx of [-1.42, 1.42]) {
    for (const sz of [-1.26, 1.26]) {
      buildPrasat(sx, sz, 0.44, 1.48, 1.44, false);
    }
  }
  buildPrasat(0, 0, 0.58, 2.26, 1.56, true);
}

export function buildPetraTreasury(ctx: ArchitectureBuilderContext) {
  // Stratified rose-red/terracotta Petra Siq sandstone cliff + carved rose-pink Nabataean facade!
  const bedrock = ctx.mat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
    }),
    'sandstone',
  );
  const facade = stone(ctx, 0xd49270, 0.82, 0.0, 'sandstone');
  const brightTrim = stone(ctx, 0xe0a27e, 0.75, 0.0, 'sandstone');
  const carvedRelief = stone(ctx, 0xb87559, 0.86, 0.0, 'sandstone');
  const deepShadow = stone(ctx, 0x3b221c, 0.92, 0.0, 'sandstone');
  const floorSand = stone(ctx, 0xb28168, 0.94, 0.0, 'sandstone');

  const rockMove: Point = [0, -0.15, -0.82];
  bunch(
    ctx,
    floorSand,
    [
      footprint(
        [
          [-3.28, -1.24],
          [3.24, -1.16],
          [3.38, 1.25],
          [2.86, 1.42],
          [-2.94, 1.42],
          [-3.40, 1.00],
        ],
        0,
        0.075,
      ),
    ],
    'foundation',
  );

  // 1. Stratified Rose-Red Canyon Cliff with deeply carved rectangular alcove bay framing Al-Khazneh!
  const wallPoint = (u: number, v: number): Point => {
    const rawY = u * 6.82;
    const x = (v - 0.5) * (6.24 + 0.24 * u) + 0.10 * Math.sin(rawY * 1.12 + v * 4.2);
    // Crisp projecting rock canyon shoulders flanking the carved rectangular facade bay (|x| < 1.92)
    const shoulder = THREE.MathUtils.smoothstep(Math.abs(x), 1.88, 2.65);
    const fracture =
      0.13 * Math.sin(x * 4.6 + rawY * 0.7) +
      0.07 * Math.cos(x * 11.4 - rawY * 2.2) +
      0.04 * Math.sin(x * 22 + rawY * 7.6);
    const y = rawY + u ** 7 * (Math.cos(x * 3.4) * 0.22 + Math.sin(x * 5.8) * 0.09);
    const z = -0.34 + shoulder * (1.36 + Math.sin(rawY * 1.15 + x) * 0.22) + fracture * (0.12 + shoulder * 1.25);
    return [x, y, z];
  };
  const atBack = (u: number, v: number): Point => {
    const [x, y] = wallPoint(u, v);
    return [x, y, -1.24 + 0.06 * Math.cos(x * 2.8 + y * 1.2)];
  };
  const wall = gridSurface(76, 86, wallPoint);
  const rear = gridSurface(22, 40, (u, v) => atBack(u, 1 - v));
  const sides = [0, 1].map((edge) =>
    gridSurface(52, 10, (u, v) => {
      const front = wallPoint(u, edge);
      const back = atBack(u, edge);
      const t = edge === 1 ? v : 1 - v;
      return [
        front[0] - Math.sin(t * Math.PI) * 0.05 * (edge === 1 ? 1 : -1),
        front[1],
        THREE.MathUtils.lerp(front[2], back[2], t),
      ];
    }),
  );
  const top = gridSurface(10, 86, (u, v) => {
    const front = wallPoint(1, v);
    const back = atBack(1, v);
    return [front[0], front[1] - Math.sin(u * Math.PI) * 0.15, THREE.MathUtils.lerp(front[2], back[2], u)];
  });

  // Rich rose-terracotta sedimentary sandstone bedding strata
  const darkStrata = new THREE.Color(0x9a5c47);
  const roseStrata = new THREE.Color(0xd29172);
  const ochreStrata = new THREE.Color(0xc48058);
  const col = new THREE.Color();
  for (const geo of [wall, rear, top, ...sides]) {
    const pos = geo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const bed = y * 7.2 + Math.sin(x * 1.7 + 0.4) * 0.55 + Math.sin(x * 4.2 + y * 1.3) * 0.22;
      const t1 = THREE.MathUtils.clamp(0.5 + 0.32 * Math.sin(bed) + 0.14 * Math.sin(bed * 2.6), 0, 1);
      const t2 = THREE.MathUtils.clamp(0.5 + 0.4 * Math.cos(bed * 0.65 + x * 0.5), 0, 1);
      col.copy(darkStrata).lerp(roseStrata, t1).lerp(ochreStrata, t2 * 0.35);
      if (z < -0.9) col.multiplyScalar(0.8);
      colors.set([col.r, col.g, col.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  bunch(ctx, bedrock, [wall, rear, top, ...sides], 'structure', rockMove);

  // Helper: Fluted Nabataean Corinthian Column with molded Attic base & bell acanthus capital
  const corinthianCol = (x: number, y0: number, z: number, rBot: number, rTop: number, h: number) => {
    const shaft = gridSurface(10, 36, (u, v) => {
      const a = -v * TAU;
      const flute = rBot * 0.06 * (0.5 - 0.5 * Math.cos(a * 16));
      const r = THREE.MathUtils.lerp(rBot, rTop, u) - flute;
      return [x + r * Math.cos(a), y0 + 0.09 + (h - 0.24) * u, z + r * Math.sin(a)];
    });
    return [
      box(rBot * 2.4, 0.09, rBot * 2.4, x, y0 + 0.045, z),
      shaft,
      cylinder(rTop * 0.96, rTop * 1.48, 0.14, x, y0 + h - 0.16, z, 18),
      box(rTop * 2.7, 0.055, rTop * 2.7, x, y0 + h - 0.015, z),
    ];
  };

  // 2. LOWER ORDER (y = 0.20..3.54): 6 Fluted Corinthian Columns, Recessed Pronaos Doorway with Inner Pediment,
  // Framed Dioscuri Relief Niches & Central 4-Column Triangular Pediment with Dentils!
  const podiumY = 0.20;
  const podiumParts: THREE.BufferGeometry[] = [
    box(3.84, 0.10, 1.04, 0, podiumY - 0.04, 0.18),
    box(3.84, 0.10, 0.84, 0, podiumY + 0.04, 0.12),
  ];
  for (let s = 0; s < 5; s++) {
    podiumParts.push(box(1.16, 0.042, 0.088, 0, 0.095 + s * 0.036, 0.78 - s * 0.08));
  }
  bunch(ctx, brightTrim, podiumParts, 'foundation');

  const frontZ = 0.58;
  const lowerWall: THREE.BufferGeometry[] = [
    // Deep recessed carved back facade wall with central Pronaos doorway opening
    box(3.72, 1.24, 0.34, 0, 2.08, -0.10),
    box(1.42, 1.28, 0.34, -1.15, 0.84, -0.10),
    box(1.42, 1.28, 0.34, 1.15, 0.84, -0.10),
    // Continuous carved Architrave, Frieze & Overhanging Cornice
    box(3.78, 0.16, 0.94, 0, 2.82, 0.25),
    box(3.88, 0.10, 1.00, 0, 2.95, 0.25),
    // Inner monumental Pronaos doorway pediment framing the dark tomb chamber
    box(1.04, 0.11, 0.22, 0, 1.48, 0.16),
    relief(
      [
        [-0.56, 1.54],
        [0.56, 1.54],
        [0, 1.82],
      ],
      0.18,
    ).translate(0, 0, 0.07),
    // Main Triangular Pediment cleanly spanning strictly the INNER 4 COLUMNS (-1.12 to +1.12)!
    relief(
      [
        [-1.16, 3.00],
        [1.16, 3.00],
        [0, 3.58],
      ],
      0.52,
    ).translate(0, 0, 0.19),
    bar([0, 3.59, 0.72], [-1.22, 2.99, 0.72], 0.085, 0.09),
    bar([0, 3.59, 0.72], [1.22, 2.99, 0.72], 0.085, 0.09),
  ];
  const lowerCols: THREE.BufferGeometry[] = [];
  const lowerCarving: THREE.BufferGeometry[] = [];
  const lowerDark: THREE.BufferGeometry[] = [
    // Deep recessed central tomb doorway
    box(0.84, 1.26, 0.04, 0, 0.84, -0.27),
  ];

  // 6 Tall Fluted Corinthian Columns (outer pairs + wide central doorway intercolumniation)
  for (const x of [-1.64, -1.06, -0.52, 0.52, 1.06, 1.64]) {
    lowerCols.push(...corinthianCol(x, 0.25, frontZ, 0.102, 0.086, 2.48));
  }
  // Flanking doorway pilasters
  for (const x of [-0.46, 0.46]) {
    lowerCols.push(box(0.10, 1.24, 0.15, x, 0.86, 0.18));
  }
  // Carved Dentils along lower cornice + Acroteria finial atop central pediment
  for (let i = -9; i <= 9; i++) {
    lowerCarving.push(box(0.095, 0.045, 0.04, i * 0.185, 2.88, 0.74));
  }
  lowerCarving.push(sphere(0.07, 0, 3.64, 0.68, 10, 8));
  // Framed Architectural Dioscuri Relief Niches (sculpted figures in shallow recesses, replacing spiky icosahedrons!)
  for (const sx of [-1.36, 1.36]) {
    lowerDark.push(box(0.32, 0.72, 0.03, sx, 1.12, 0.08));
    lowerCols.push(
      box(0.38, 0.05, 0.08, sx, 1.50, 0.10),
      box(0.38, 0.05, 0.08, sx, 0.74, 0.10),
    );
    lowerCarving.push(
      cylinder(0.062, 0.052, 0.44, sx, 0.80, 0.12, 10),
      sphere(0.058, sx, 1.30, 0.12, 10, 8),
    );
  }

  const lowerMove: Point = [0, 0.28, 0.28];
  bunch(ctx, facade, lowerWall, 'structure', lowerMove);
  bunch(ctx, brightTrim, lowerCols, 'facade', lowerMove);
  bunch(ctx, carvedRelief, lowerCarving, 'facade', lowerMove);
  bunch(ctx, deepShadow, lowerDark, 'facade', lowerMove, 'recess');

  // 3. UPPER ORDER (y = 3.24..6.06): Deeply Molded Inward-Sloping Broken-Pediment Wings cradling
  // the Freestanding 6-Column Circular Tholos Rotunda + Concave Conical Roof + Nabataean Urn!
  const tholosZ = 0.34;
  const upperWall: THREE.BufferGeometry[] = [
    // Attic transition band
    box(3.48, 0.16, 0.42, 0, 3.20, -0.02),
    // Left & right carved wing bays behind the broken-pediment columns
    box(0.94, 1.76, 0.32, -1.28, 4.18, -0.08),
    box(0.94, 1.76, 0.32, 1.28, 4.18, -0.08),
    // Circular Tholos podium & solid carved inner rotunda drum
    cylinder(0.56, 0.56, 0.12, 0, 3.24, tholosZ, 44),
    cylinder(0.35, 0.34, 1.42, 0, 3.36, tholosZ, 44),
  ];
  const upperCols: THREE.BufferGeometry[] = [];
  const upperReliefs: THREE.BufferGeometry[] = [];

  // 4 Fluted Corinthian Columns supporting the two outer Broken-Pediment Wings
  for (const x of [-1.64, -0.92, 0.92, 1.64]) {
    upperCols.push(...corinthianCol(x, 3.28, 0.36, 0.068, 0.056, 1.62));
  }
  // 6 Freestanding Fluted Corinthian Columns ringing the Circular Tholos Rotunda (authentic 6-column arrangement!)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + Math.PI / 6;
    const cx = Math.sin(a) * 0.475;
    const cz = tholosZ + Math.cos(a) * 0.475;
    upperCols.push(...corinthianCol(cx, 3.36, cz, 0.054, 0.044, 1.44));
  }

  // Deeply Molded Inward-Sloping Broken-Pediment Wings + Carved Tyche/Victory Relief Figures
  const wingTopY = 4.94;
  for (const sign of [-1, 1]) {
    const wingGable: Plan[] = [
      [sign * 1.78, wingTopY],
      [sign * 0.86, wingTopY],
      [sign * 0.86, 5.42],
    ];
    upperWall.push(
      box(0.96, 0.10, 0.48, sign * 1.30, wingTopY - 0.02, 0.24),
      relief(wingGable, 0.34).translate(0, 0, 0.16),
      bar([sign * 1.80, wingTopY, 0.50], [sign * 0.84, 5.44, 0.50], 0.075, 0.10),
    );
    // Sculpted Nike/Amazon relief figures in upper niches
    upperReliefs.push(
      cylinder(0.06, 0.048, 0.54, sign * 1.26, 3.74, 0.12, 10),
      sphere(0.055, sign * 1.26, 4.34, 0.12, 10, 8),
    );
  }
  // Central Tyche relief figure on front of Tholos drum
  upperReliefs.push(
    cylinder(0.055, 0.045, 0.50, 0, 3.82, tholosZ + 0.36, 10),
    sphere(0.052, 0, 4.38, tholosZ + 0.36, 10, 8),
  );

  // Tholos Circular Entablature + Graceful Concave Conical Roof + Corinthian Pedestal + Nabataean Stone Urn!
  const tholosCrown: THREE.BufferGeometry[] = [
    cylinder(0.56, 0.55, 0.13, 0, 4.80, tholosZ, 44),
    cylinder(0.59, 0.57, 0.055, 0, 4.92, tholosZ, 44),
    // Concave conical Nabataean tholos roof
    lathe(
      [
        [0.57, 0],
        [0.46, 0.11],
        [0.33, 0.25],
        [0.21, 0.43],
        [0.11, 0.60],
        [0.08, 0.64],
      ],
      0,
      4.96,
      tholosZ,
      48,
    ),
    // Carved Corinthian pedestal + Monumental Nabataean Urn (Al-Khazneh)
    cylinder(0.085, 0.11, 0.08, 0, 5.58, tholosZ, 20),
    lathe(
      [
        [0.075, 0],
        [0.105, 0.06],
        [0.165, 0.15],
        [0.168, 0.24],
        [0.105, 0.34],
        [0.085, 0.40],
        [0.115, 0.44],
        [0.032, 0.48],
      ],
      0,
      5.65,
      tholosZ,
      36,
    ),
  ];

  const topMove: Point = [0, 1.40, 0.40];
  bunch(ctx, facade, upperWall, 'structure', topMove);
  bunch(ctx, brightTrim, [...upperCols, ...tholosCrown], 'crown', topMove);
  bunch(ctx, carvedRelief, upperReliefs, 'facade', topMove);
}
