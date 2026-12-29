import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, frameWithHole, lathe, relief, roundedRectPlan, sphere, stone } from '../engine/architecturalGeometry';

const UNIT = 10.36 / 90.3;
const TAU = Math.PI * 2;
const ALTAR_TOP = 5.2 * UNIT;
const HALL_TOP = 36.8 * UNIT;
const STAIRS = 8;
// 《钦定大清会典》卷七十一：「上成、二成各九级，三成十级」。
// 三成即最下一层坛台（i=0），上两层各九级。研究包 README 的「每处九级」
// 与这条一手会典文冲突，本轮按会典分列并在 audit 中记录。
const TREADS_BY_TIER = [10, 9, 9];
// 宝顶顶面至瓦面收口约 5 米，与实景中宝顶/上檐宽度约 0.2 的比例吻合；
// 屋顶总高仍止于 36.8 m 的官方通高，因此把多出的高度从上层攒尖屋顶让给宝顶。
const FINIAL_HEIGHT = .55;
// 北京市文物局资料：祈谷坛“每层栏板数均为一百零八块”。八出陛把每层分成八段，
// 108 = 4×14 + 4×13（正方向四段 14 块，斜向四段 13 块）。
const RAIL_PANELS = 108;
// 八出陛的真实平面方位（A01 刊印页60；A02 卷58）：南北两面各三出、东西两面各一出。
// 开口按方位角升序编号，0=南中、4=北中；±22.5° 的侧陛角距与 5/22 分段是估算。
const STAIR_AZIMUTH_DEG = [0, 22.5, 90, 157.5, 180, 202.5, 270, 337.5];
const STAIR_AZIMUTH = STAIR_AZIMUTH_DEG.map((degrees) => degrees * Math.PI / 180);
const STAIR_HALF_WIDTH = [.40, .29, .29, .29, .40, .29, .29, .29];
// gap i = 开口 i → i+1 之间的栏板数；四个短段 5、四个长段 22，合 108 块/层。
const GAP_BAYS = [5, 22, 22, 5, 5, 22, 22, 5];
const POST_HEAD_MOTIFS = ['cloud', 'phoenix', 'dragon'];
const DRAIN_HEAD_MOTIFS = ['cloud', 'phoenix', 'dragon'];
const DANBI_MOTIFS = ['clouds', 'phoenixes', 'dragons'];
type Batch = THREE.BufferGeometry[];

// 栏板云纹：一个扁平的如意云头，用于望柱之间的透空与浅浮雕。
function cloudPlan(): [number, number][] {
  return [
    [-1, -.2], [-.62, .34], [-.16, .26], [.08, .56], [.52, .42], [1, -.1],
    [.56, -.36], [.1, -.44], [-.36, -.3], [-.72, -.42],
  ];
}

function ellipsoid(
  rx: number, ry: number, rz: number, x: number, y: number, z: number,
  widthSegments = 6, heightSegments = 4,
) {
  return new THREE.SphereGeometry(1, widthSegments, heightSegments).scale(rx, ry, rz).translate(x, y, z);
}

// 望柱头三层各一套轮廓：下层朵云、中层凤首、上层盘龙，顶端高度逐层抬升。
const POST_HEAD_PROFILES: [number, number][][] = [
  [[.027, 0], [.031, .014], [.019, .034], [.014, .045], [.001, .052]],
  [[.026, 0], [.029, .016], [.014, .042], [.019, .056], [.005, .082], [.001, .090]],
  [[.026, 0], [.030, .018], [.024, .036], [.022, .054], [.012, .072], [.001, .096]],
];

// 望柱下排水嘴：下层朵云、中层凤首、上层螭首（龙头），三层轮廓各不相同。
function drainHeadPlan(lip: number, tier: number): [number, number][] {
  if (tier === 2) {
    return [
      [-lip, 0], [lip, 0], [lip * .94, lip * .86], [lip * .62, lip * 1.2],
      [lip * .5, lip * 1.62], [lip * .2, lip * 1.25], [-lip * .08, lip * 1.72],
      [-lip * .3, lip * 1.16], [-lip * .72, lip * 1.0], [-lip, lip * .5],
    ];
  }
  if (tier === 1) {
    return [
      [-lip, 0], [lip, 0], [lip * .8, lip * .84], [lip * .32, lip * 1.16],
      [lip * .08, lip * 1.62], [-lip * .28, lip * 1.2], [-lip * .84, lip * .92], [-lip, lip * .4],
    ];
  }
  return [
    [-lip, 0], [lip, 0], [lip * .9, lip * .96], [lip * .46, lip * 1.24],
    [0, lip * 1.36], [-lip * .46, lip * 1.24], [-lip * .9, lip * .96],
  ];
}

export function buildTempleOfHeaven(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xbeb097, .82, 0, 'masonry');
  const waist = stone(ctx, 0xad9f86, .87, 0, 'masonry');
  const paving = stone(ctx, 0xa39885, .92, 0, 'masonry');
  const brick = stone(ctx, 0x8d8172, .90, 0, 'masonry');
  const red = stone(ctx, 0x77251d, .52, 0, 'lacquer');
  const darkWood = stone(ctx, 0x582a20, .68, 0, 'timber');
  const interiorBacking = stone(ctx, 0x3b2119, .94, 0, 'timber');
  const blue = stone(ctx, 0x122b43, .48, .04, 'glazedCeramic');
  const green = stone(ctx, 0x1c5148, .56, 0, 'lacquer');
  const paintedBlue = stone(ctx, 0x1c3e70, .55, 0, 'lacquer');
  const goldPaint = stone(ctx, 0xb98931, .46, .34, 'lacquer');
  const gilding = stone(ctx, 0xdba840, .28, .92, 'gildedMetal');
  const add = (name: string, parts: Batch, mat: THREE.Material, layer: ArchLayer, lift = 0) => {
    const mesh = bunch(ctx, mat, parts, layer, [0, lift, 0]);
    if (mesh) mesh.name = `temple-of-heaven:${name}`;
    return mesh;
  };
  // 只保留贴坛脚的一圈窄石沿，避免把不属于本栋范围的坛外广场算进总包围。
  add('ground-apron', [cylinder(5.195, 5.195, .02, 0, -.01, 0, 128)], paving, 'foundation');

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
    // 乾隆朝坛面满铺金砖：三层各有一圈完整的砖环，不是只铺南半圈。
    const pavingInner = i === 2 ? 1.60 : [79.3, 68.2][i] * UNIT / 2 + .012;
    const pavingOuter = r - .058;
    const brickRing = add(`c01-gold-brick-paving-${i + 1}`, [lathe([
      [pavingInner, 0], [pavingOuter, 0], [pavingOuter, .0016], [pavingInner, .0016], [pavingInner, 0],
    ], 0, top + .0008, 0, 160)], brick, 'foundation', -.02 + i * .10);
    if (brickRing) brickRing.userData = {
      fullCircle: true, innerRadius: pavingInner, outerRadius: pavingOuter, tier: i + 1,
    };

    const posts: Batch = [];
    const rails: Batch = [];
    const drains: Batch = [];
    const carvings: Batch = [];
    const railR = r - .06;
    // 栏板/望柱按「开口 i → 开口 i+1」的 8 个 gap 铺开；对角方向因此没有陛口。
    for (let gap = 0; gap < STAIRS; gap++) {
      const start = STAIR_AZIMUTH[gap] + Math.asin(STAIR_HALF_WIDTH[gap] / railR);
      const end = STAIR_AZIMUTH[(gap + 1) % STAIRS]
        + (gap === STAIRS - 1 ? TAU : 0)
        - Math.asin(STAIR_HALF_WIDTH[(gap + 1) % STAIRS] / railR);
      const bays = GAP_BAYS[gap];
      const pitch = (end - start) / bays;
      for (let j = 0; j <= bays; j++) {
        const angle = start + j * pitch;
        const x = railR * Math.sin(angle);
        const z = railR * Math.cos(angle);
        posts.push(box(.047, .128, .046, 0, top + .064, railR).rotateY(angle));
        // 上层望柱盘龙、中层翔凤、下层朵云：三层望柱头用不同的曲线轮廓与高度区分。
        posts.push(lathe(POST_HEAD_PROFILES[i], x, top + .128, z, 8));
        const lip = [.019, .022, .027][i];
        drains.push(box(.034, .028, .142, 0, top - .046, r + .023).rotateY(angle));
        drains.push(relief(drainHeadPlan(lip, i),
          .033).translate(0, top - .058, r + .080).rotateY(angle));
        if (j === bays) continue;
        const mid = angle + pitch / 2;
        const chord = railR * Math.cos(pitch / 2);
        const span = 2 * railR * Math.sin(pitch / 2);
        rails.push(
          // 土衬 + 华板下段 + 寻杖，三者之间留出真实通长透空槽。
          box(span, .018, .042, 0, top + .009, chord).rotateY(mid),
          box(span - .020, .036, .028, 0, top + .039, chord).rotateY(mid),
          box(span, .018, .034, 0, top + .119, chord).rotateY(mid),
        );
        // 寻杖下每枚栏板立两根净瓶短柱，柱间与两端均为可透视后层的长条开口。
        const vaseBase = top + .057;
        for (const vaseX of [-span * .26, span * .26]) {
          rails.push(lathe([
            [.011, 0], [.016, .006], [.013, .015], [.010, .026],
            [.010, .033], [.015, .042], [.012, .049], [.008, .054],
          ], vaseX, vaseBase, chord, 8).rotateY(mid));
        }
        // 华板下段浅浮雕云头，不再用云片填死上部透空槽。
        const reliefWidth = Math.min(span * .46, .12);
        carvings.push(relief(cloudPlan().map(([x, y]) => [x * reliefWidth / 2, y * .021] as [number, number]), .008)
          .translate(0, top + .040, chord + .012).rotateY(mid));
      }
    }

    for (let side = 0; side < STAIRS; side++) {
      const yaw = STAIR_AZIMUTH[side];
      const central = side === 0 || side === 4;
      const halfWidth = STAIR_HALF_WIDTH[side];
      const outer = r + .355;
      const inner = r - .035;
      const treadsInTier = TREADS_BY_TIER[i];
      const stride = (outer - inner) / treadsInTier;
      const treads: Batch = [];
      const steps = central ? [[-.25, .24], [.25, .24]] : [[0, .52]];
      for (const [x, width] of steps) {
        for (let k = 0; k < treadsInTier; k++) {
          const height = (k + 1) * h / treadsInTier;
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
      const balusters: Batch = [];
      for (const x of edges) {
        for (const t of [.06, .50, .94]) {
          const y = THREE.MathUtils.lerp(base + .025, top + .029, t);
          const z = THREE.MathUtils.lerp(outer, inner, t);
          balusters.push(box(.027, .066, .027, x, y + .033, z).rotateY(yaw));
          balusters.push(lathe([[.017, 0], [.022, .011], [.015, .024], [.001, .036]], x, y + .066, z, 8).rotateY(yaw));
        }
      }
      const treadMesh = add(`c03-treads-${i + 1}-${side}`, treads, marble, 'foundation', -.22 + i * .1);
      if (treadMesh) treadMesh.userData = {
        treads: treadsInTier, flights: steps.length, azimuthDeg: STAIR_AZIMUTH_DEG[side],
      };
      add(`c03-stair-rail-${i + 1}-${side}`, trim, waist, 'foundation', -.22 + i * .1);
      const balusterMesh = add(`c03-stair-balusters-${i + 1}-${side}`, balusters, marble, 'foundation', -.22 + i * .1);
      if (balusterMesh) balusterMesh.userData = { postCount: edges.length * 3, edges: edges.length };
      if (central) {
        add(`c03-danbi-${i + 1}-${side}`, [
          bar([0, base + .016, outer], [0, top - .01, inner], .207, .034).rotateY(yaw),
        ], waist, 'foundation', -.22 + i * .1);
        // 丹陛石雕只设南北正中：上层双龙山海、中层双凤山海、下层祥云山海。
        const ramp = (t: number, lateral: number, lift = .021): [number, number, number] => [
          lateral,
          THREE.MathUtils.lerp(base + .016, top - .01, t) + lift,
          THREE.MathUtils.lerp(outer, inner, t),
        ];
        const carving: Batch = [];
        if (i === 2) {
          for (const sign of [-1, 1]) {
            const body: [number, number][] = [
              [.26, .052], [.33, .022], [.40, .054], [.47, .024], [.54, .05], [.61, .02], [.67, .042],
            ];
            for (let k = 0; k + 1 < body.length; k++) {
              carving.push(bar(ramp(body[k][0], sign * body[k][1]), ramp(body[k + 1][0], sign * body[k + 1][1]), .0125, .011));
            }
            carving.push(sphere(.0125, sign * .052, ramp(.71, 0)[1], ramp(.71, 0)[2], 8, 6));
            carving.push(bar(ramp(.71, sign * .052), ramp(.755, sign * .02), .006, .006));
          }
          carving.push(sphere(.010, 0, ramp(.50, 0)[1], ramp(.50, 0)[2], 8, 6));
        } else if (i === 1) {
          for (const sign of [-1, 1]) {
          carving.push(ellipsoid(.0121, .0089, .0084, sign * .032, ramp(.46, 0)[1], ramp(.46, 0)[2], 6, 4));
            carving.push(bar(ramp(.50, sign * .032), ramp(.62, sign * .06), .0085, .007));
            carving.push(bar(ramp(.44, sign * .032), ramp(.48, sign * .065), .007, .006));
            carving.push(bar(ramp(.44, sign * .032), ramp(.40, sign * .018), .006, .006));
          }
        } else {
          for (const [t, off] of [[.34, -.04], [.50, .04], [.66, -.04]] as const) {
            carving.push(ellipsoid(.0286, .00715, .0104, off, ramp(t, 0)[1], ramp(t, 0)[2], 6, 4));
          }
        }
        const carvingMesh = add(`c03-danbi-carving-${i + 1}-${side}`, carving, marble, 'foundation', -.22 + i * .1);
        if (carvingMesh) carvingMesh.userData = { motif: DANBI_MOTIFS[i], tier: i + 1, side };
      }
    }
    const postsMesh = add(`c02-posts-${i + 1}`, posts, marble, 'foundation', -.22 + i * .1);
    if (postsMesh) postsMesh.userData = {
      postCount: RAIL_PANELS + STAIRS, postHead: POST_HEAD_MOTIFS[i],
      headHeight: POST_HEAD_PROFILES[i][POST_HEAD_PROFILES[i].length - 1][1],
    };
    const railsMesh = add(`c02-rails-${i + 1}`, rails, marble, 'foundation', -.22 + i * .1);
    if (railsMesh) railsMesh.userData = {
      bayCount: RAIL_PANELS, baysPerSide: GAP_BAYS, openingAzimuthDeg: STAIR_AZIMUTH_DEG,
      vaseBalustersPerBay: 2, openSlot: true, slotBottom: .057, slotTop: .110,
    };
    const drainsMesh = add(`c02-drains-${i + 1}`, drains, waist, 'foundation', -.22 + i * .1);
    if (drainsMesh) drainsMesh.userData = { count: RAIL_PANELS + STAIRS, head: DRAIN_HEAD_MOTIFS[i] };
    const carvingsMesh = add(`c02-balustrade-carvings-${i + 1}`, carvings, marble, 'foundation', -.22 + i * .1);
    if (carvingsMesh) carvingsMesh.userData = {
      bayCount: RAIL_PANELS, panelReliefPerBay: 1, openworkPerBay: 0, openSlot: true,
    };
  }

  const floor = ALTAR_TOP + .046;
  add('c01-hall-floor', [cylinder(1.54, 1.60, .047, 0, ALTAR_TOP, 0, 96)], marble, 'foundation');
  // 独立复核以已证下檐 32.72m 定标：坛顶至下檐约 6.5m，下/中/上檐两两相距约 7.0m，
  // 上檐口至宝顶约 11.1m（36.8m 总高不变）。当前坐标按坛顶 .5966u + 6.5m≈.7457u 起算。
  const roofHeights = [1.342, 2.146, 2.95];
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
    const columnMesh = add(ring.key + '-columns', columns, red, 'structure', ring.lift);
    if (columnMesh) columnMesh.userData = {
      columnCount: ring.count, ringRadius: ring.r, columnHeight: ring.h - .040,
    };
  }

  const leaves: Batch = [];
  const frames: Batch = [];
  const muntins: Batch = [];
  const backing: Batch = [];
  const doorTrim: Batch = [];
  const doorBays: number[] = [];
  let doorLeafCount = 0;
  let windowSillCount = 0;
  const stageY = floor + .036;
  const facadeTop = floor + .30;
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const rotated = (w: number, h: number, d: number, x: number, y: number, r: number) =>
      box(w, h, d, x, y, r).rotateY(a);
    const z = 1.275;
    const width = .679;
    const leaf = width / 4;
    const door = i === 0 || i === 1 || i === 11;
    if (door) doorBays.push(i);
    const pushDiamond = (cx: number, cy: number, halfW: number, halfH: number, shelf: number) => {
      for (let c = -halfW - halfH + shelf * .35; c < halfW + halfH; c += shelf) {
        const x0 = Math.max(-halfW, c - halfH);
        const x1 = Math.min(halfW, c + halfH);
        if (x1 - x0 > .016) {
          muntins.push(bar(
            [cx + x0, cy + (c - x0), z + .011],
            [cx + x1, cy + (c - x1), z + .011],
            .0042, .006,
          ).rotateY(a));
        }
      }
      for (let d = -halfW - halfH + shelf * .35; d < halfW + halfH; d += shelf) {
        const x0 = Math.max(-halfW, d - halfH);
        const x1 = Math.min(halfW, d + halfH);
        if (x1 - x0 > .016) {
          muntins.push(bar(
            [cx + x0, cy + (x0 - d), z + .012],
            [cx + x1, cy + (x1 - d), z + .012],
            .0042, .006,
          ).rotateY(a));
        }
      }
    };

    // 每间一个通高大框：下排门/槛窗 + 上排横披窗，上下两排各自金框菱花。
    frames.push(rotated(width + .050, .032, .105, 0, stageY - .014, z));
    frames.push(rotated(width + .030, .022, .080, 0, facadeTop - .011, z));
    for (const x of [-width / 2, width / 2]) {
      frames.push(rotated(.028, facadeTop - stageY + .020, .088, x, stageY + (facadeTop - stageY) / 2 - .001, z));
    }
    frames.push(rotated(width + .012, .014, .074, 0, stageY + .166, z));

    if (door) {
      // 南面明三间：四扇五抹隔扇，落地门槛以上为小裙板 + 高菱花格。
      const paneBottom = stageY + .045;
      const paneTop = stageY + .150;
      const paneY = (paneBottom + paneTop) / 2;
      // 暗红褐内衬位于棂条之后 0.009u，并带内层压条，堵住透台面/透天空的破口。
      backing.push(
        rotated(width - .020, paneTop - paneBottom + .014, .008, 0, paneY, z + .002),
        rotated(width - .12, .006, .006, 0, paneY, z + .006),
      );
      for (const bx of [-width / 4, 0, width / 4]) {
        backing.push(rotated(.006, (paneTop - paneBottom) * .72, .006, bx, paneY, z + .006));
      }
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * leaf;
        frames.push(rotated(.012, .154, .046, x - leaf * .43, stageY + .081, z),
          rotated(.012, .154, .046, x + leaf * .43, stageY + .081, z),
          rotated(leaf - .006, .010, .050, x, stageY + .008, z),
          rotated(leaf - .006, .010, .050, x, stageY + .158, z));
        leaves.push(rotated(leaf - .018, .026, .050, x, stageY + .020, z));
        doorLeafCount++;
        frames.push(rotated(leaf - .008, .008, .050, x, stageY + .036, z));
        pushDiamond(x, paneY, leaf / 2 - .015, (paneTop - paneBottom) / 2 - .004, .031);
        doorTrim.push(
          rotated(.005, paneTop - paneBottom - .004, .008, x - leaf * .43, paneY, z + .027),
          rotated(.005, paneTop - paneBottom - .004, .008, x + leaf * .43, paneY, z + .027),
          rotated(leaf - .022, .006, .008, x, paneBottom + .002, z + .027),
          rotated(leaf - .022, .006, .008, x, paneTop - .002, z + .027),
        );
        for (const gx of [-.040, .040]) {
          for (const gy of [paneY - .020, paneY + .020]) {
            doorTrim.push(rotated(.0055, .0055, .008, x + gx, gy, z + .028));
          }
        }
        doorTrim.push(frameWithHole(
          roundedRectPlan(leaf * .58, .020, .008, 3),
          roundedRectPlan(leaf * .40, .010, .005, 3),
          .006,
        ).translate(x, stageY + .020, z + .029).rotateY(a));
        // 门扇中缝两枚鎏金面叶，远看即与九间槛窗区别。
        doorTrim.push(rotated(.008, .019, .008, x + (j < 2 ? leaf * .41 : -leaf * .41), stageY + .098, z + .030));
      }
    } else {
      // 其余九间：通长红槛墙 + 四扇三抹槛窗，窗格起于槛墙之上。
      leaves.push(rotated(width, .064, .060, 0, stageY + .026, z));
      windowSillCount++;
      const paneBottom = stageY + .068;
      const paneTop = stageY + .149;
      const paneY = (paneBottom + paneTop) / 2;
      backing.push(
        rotated(width - .020, paneTop - paneBottom + .014, .008, 0, paneY, z + .002),
        rotated(width - .12, .006, .006, 0, paneY, z + .006),
      );
      for (const bx of [-width / 4, 0, width / 4]) {
        backing.push(rotated(.006, (paneTop - paneBottom) * .72, .006, bx, paneY, z + .006));
      }
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * leaf;
        frames.push(rotated(.012, .094, .046, x - leaf * .43, stageY + .106, z),
          rotated(.012, .094, .046, x + leaf * .43, stageY + .106, z),
          rotated(leaf - .006, .010, .050, x, stageY + .061, z),
          rotated(leaf - .006, .010, .050, x, stageY + .153, z));
        pushDiamond(x, paneY, leaf / 2 - .015, (paneTop - paneBottom) / 2 - .004, .029);
        doorTrim.push(
          rotated(.005, paneTop - paneBottom - .004, .008, x - leaf * .43, paneY, z + .027),
          rotated(.005, paneTop - paneBottom - .004, .008, x + leaf * .43, paneY, z + .027),
          rotated(leaf - .022, .006, .008, x, paneBottom + .002, z + .027),
          rotated(leaf - .022, .006, .008, x, paneTop - .002, z + .027),
        );
        for (const gx of [-.040, .040]) {
          for (const gy of [paneY - .017, paneY + .017]) {
            doorTrim.push(rotated(.0055, .0055, .008, x + gx, gy, z + .028));
          }
        }
        // 槛墙上四枚圆角金箍比门扇裙板更大，明确槛墙/裙板尺度差。
        doorTrim.push(frameWithHole(
          roundedRectPlan(leaf * .64, .040, .014, 3),
          roundedRectPlan(leaf * .46, .022, .009, 3),
          .006,
        ).translate(x, stageY + .026, z + .029).rotateY(a));
      }
      // 槛墙四块面板的竖向金缝。
      for (const x of [-width / 4, 0, width / 4]) {
        doorTrim.push(rotated(.004, .044, .008, x, stageY + .026, z + .028));
      }
    }

    // 上排横披窗：每间四扇，与下排分开金框和菱花。
    const transomBottom = stageY + .178;
    const transomTop = stageY + .247;
    const transomY = (transomBottom + transomTop) / 2;
    backing.push(
      rotated(width - .020, transomTop - transomBottom + .008, .008, 0, transomY, z + .002),
      rotated(width - .12, .005, .006, 0, transomY, z + .006),
    );
    for (const bx of [-width / 4, 0, width / 4]) {
      backing.push(rotated(.006, (transomTop - transomBottom) * .72, .006, bx, transomY, z + .006));
    }
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * leaf;
      frames.push(rotated(.010, .078, .044, x - leaf * .43, transomY, z),
        rotated(.010, .078, .044, x + leaf * .43, transomY, z),
        rotated(leaf - .006, .008, .048, x, transomBottom + .004, z),
        rotated(leaf - .006, .008, .048, x, transomTop - .004, z));
      pushDiamond(x, transomY, leaf / 2 - .015, (transomTop - transomBottom) / 2 - .007, .023);
      doorTrim.push(
        rotated(.0045, transomTop - transomBottom - .012, .008, x - leaf * .43, transomY, z + .026),
        rotated(.0045, transomTop - transomBottom - .012, .008, x + leaf * .43, transomY, z + .026),
        rotated(leaf - .022, .005, .008, x, transomBottom + .004, z + .026),
        rotated(leaf - .022, .005, .008, x, transomTop - .004, z + .026),
        rotated(.005, .005, .008, x - .027, transomY + .010, z + .028),
        rotated(.005, .005, .008, x + .027, transomY + .010, z + .028),
      );
    }
  }
  const windowBays = Array.from({ length: 12 }, (_, i) => i).filter(i => !doorBays.includes(i));
  const leafMesh = add('c08-leaf-and-sill-panels', leaves, red, 'facade', .35);
  if (leafMesh) leafMesh.userData = {
    bayCount: 12, leavesPerBay: 4, doorBays, windowBays, doorLeafCount, windowSillCount,
    facadeRows: 2, transomRows: 12, transomLeaves: 48,
    doorSkirtHeight: .026, windowSillHeight: .064,
    doorPaneHeight: .105, windowPaneHeight: .081,
  };
  const frameMesh = add('c08-door-frames-and-threshold', frames, red, 'facade', .35);
  if (frameMesh) frameMesh.userData = {
    bayCount: 12, doorBays, windowBays, rowsPerBay: 2, transomLeaves: 48,
    doorLeafHeight: .150, windowSashHeight: .081,
  };
  const latticeMesh = add('c08-recessed-lattice', muntins, darkWood, 'facade', .35);
  if (latticeMesh) latticeMesh.userData = {
    latticeKind: 'diamond', leaves: 48, rows: ['main', 'transom'], transomLeaves: 48,
    doorMainPaneY: stageY + .0975, windowMainPaneY: stageY + .1085,
    transomPaneY: stageY + .2125,
    frontSurfaceZ: 1.290,
  };
  const backingMesh = add('c08-lattice-backing', backing, interiorBacking, 'facade', .35);
  if (backingMesh) backingMesh.userData = {
    mainPanels: 12, transomPanels: 12, totalPanels: 24,
    style: 'warm-dark-recessed-panels-with-inner-battens',
    rearSurfaceZ: 1.281, frontSurfaceZ: 1.284, recessToLattice: .006,
  };
  add('c08-door-fittings', doorTrim, goldPaint, 'facade', .35);

  // The visible ceiling follows the three column rings. The human-scale
  // doorway now opens into timber structure instead of a continuous dark wall.
  const ceilings = [
    { inner: .885, outer: 1.44, y: 1.367 },
    { inner: .48, outer: .93, y: 2.009 },
    { inner: .26, outer: .54, y: 2.843 },
  ];
  const ceilingAnnuli: Batch = ceilings.map((ring) => lathe([
    [ring.inner, 0], [ring.outer, 0], [ring.outer, .044], [ring.inner, .044], [ring.inner, 0],
  ], 0, ring.y, 0, 48));
  add('c07-ceiling-annuli', ceilingAnnuli, darkWood, 'structure', .75);
  add('c07-recessed-central-ceiling', [lathe([
    [.26, 0], [.22, .045], [.19, .063], [.14, .083], [.10, .094], [.001, .095],
  ], 0, 2.843, 0, 48)], paintedBlue, 'structure', 1.08);

  // 重檐收分：下檐 32.72m（已证），中上檐按同向实景投影校正到约 28.0m / 21.2m。
  const radius = [32.72 * UNIT / 2, 1.61, 1.22];
  // 下/中檐坡高随各自檐口下移约同值，顶檐攒尖则从 2.95 升至约 3.68 的冠顶，
  // 把约 2m 高度还给顶檐坡面；宝顶与总高不动，截断高度回到实拍 11m 冠高。
  const roofTops = [1.597, 2.35, HALL_TOP - FINIAL_HEIGHT + .01];
  const beamR = [1.42, 1.20, .92];
  const eaveFasciaGeos: Batch = [];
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
      [Math.max(r - .20, topR + .04), -.095], [r - .050, -.050], [r - .015, -.031],
      [r + .014, -.006], [r + .024, .014], [r + .006, .029],
    ];
    for (let j = 0; j <= 24; j++) {
      const t = j / 24;
      const rim = j === 0 ? .003 : 0;
      roofProfile.push([THREE.MathUtils.lerp(r, topR, t) + rim, roofCurve(t) + rim]);
    }
    // 屋面收口处压一圈低矮的蓝釉瓦脊，封住攒尖裙边与上层鼓座的交接。
    roofProfile.push(
      [topR, crownHeight + .035],
      [Math.max(topR - .022, .02), crownHeight + .047],
      [Math.max(topR - .040, .012), crownHeight + .027],
    );
    const shell = add(`c09-roof-shell-${i + 1}`, [lathe(roofProfile, 0, eave, 0, 120)], blue, 'crown', lift);
    if (shell) {
      shell.receiveShadow = false;
      shell.userData = { eaveY: eave, eaveRadius: r, crownRadius: topR, crownHeight };
    }
    const tiles: Batch = [];
    const ends: Batch = [];
    const rafters: Batch = [];
    const radialRidges: Batch = [];
    const ridgeOrnaments: Batch = [];
    const count = Math.round(r * 108);
    for (let j = 0; j < count; j++) {
      const a = TAU * j / count;
      const point = (t: number) => {
        const p = THREE.MathUtils.lerp(r, topR, t);
        return new THREE.Vector3(p * Math.sin(a), eave + roofCurve(t) + .008 * (1 - t * .55), p * Math.cos(a));
      };
      const samples = Array.from({ length: 13 }, (_, k) => point(k / 12));
      const line = new THREE.CatmullRomCurve3(samples);
      tiles.push(new THREE.TubeGeometry(line, 10, .0026, 3));
      const tip = a + TAU / count / 2;
      // 勾头与滴水前端突出翘檐外缘、后端锚入屋面瓦口，避免悬空。
      ends.push(cylinder(.0068, .0068, .020, 0, 0, 0, 10).rotateX(Math.PI / 2)
        .translate(0, eave + .007, r + .017).rotateY(a));
      ends.push(relief([[-.0055, 0], [.0055, 0], [0, -.010]], .015)
        .translate(0, eave + .002, r + .013).rotateY(tip));
    }
    const ribs = add(`c09-rounded-tile-courses-${i + 1}`, tiles, blue, 'crown', lift);
    if (ribs) {
      ribs.castShadow = false;
      ribs.receiveShadow = false;
    }
    const tileEnds = add(`c09-tile-ends-and-drips-${i + 1}`, ends, blue, 'crown', lift);
    if (tileEnds) tileEnds.userData = { tileCount: count, eaveRadius: r };
    const rafterCount = [96, 72, 60][i];
    // 椽与圆椽头整体抬到斗拱层顶以上：内端落在檐檩上，外端收在红檐板下缘。
    const rafterInnerR = br + .075;
    const rafterOuterR = r - .045;
    const rafterInnerY = eave - .105;
    const rafterOuterY = eave - .080;
    for (let j = 0; j < rafterCount; j++) {
      const a = (j + .5) * TAU / rafterCount;
      rafters.push(bar(
        [rafterInnerR * Math.sin(a), rafterInnerY, rafterInnerR * Math.cos(a)],
        [rafterOuterR * Math.sin(a), rafterOuterY, rafterOuterR * Math.cos(a)],
        .0065, .0095,
      ));
      // holdout-roof-detail 与实景：红回纹檐板下整圈是蓝绿色圆形椽头。
      // 与既有椽一一对应（96/72/60），端面朝外、落在檐板下沿；并入同一
      // 椽 batch（同 green 材质、同 facade/lift），不新增 mesh。
      rafters.push(new THREE.CylinderGeometry(.009, .009, .013, 8)
        .rotateX(Math.PI / 2)
        .translate(0, rafterOuterY, rafterOuterR)
        .rotateY(a));
    }
    const eaveRafters = add(`c10-painted-soffit-rafters-${i + 1}`, rafters, green, 'facade', lift - .04);
    if (eaveRafters) eaveRafters.userData = {
      rafterCount, rafterHeadCount: rafterCount, rafterHeadRadius: .009,
      innerRadius: rafterInnerR, outerRadius: rafterOuterR,
      innerY: rafterInnerY, outerY: rafterOuterY, aboveBracketBand: true,
    };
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
    eaveFasciaGeos.push(lathe([
      [r - .049, -.07], [r - .030, -.061], [r - .028, -.026], [r - .050, -.024],
    ], 0, eave, 0, 120));
    const paintedFascia: Batch = [];
    const endsPerRing = Math.round(r * 76);
    const motifWidth = Math.min(.021, (TAU * (r - .03)) / endsPerRing * .66);
    for (let j = 0; j < endsPerRing; j++) {
      const a = TAU * j / endsPerRing;
      // 檐口红板上的金线回纹：外方框套内方心，逐枚沿圆周排布。
      paintedFascia.push(frameWithHole([
        [-motifWidth / 2, -.0075], [motifWidth / 2, -.0075],
        [motifWidth / 2, .0075], [-motifWidth / 2, .0075],
      ], [
        [-motifWidth * .26, -.0032], [motifWidth * .26, -.0032],
        [motifWidth * .26, .0032], [-motifWidth * .26, .0032],
      ], .004).translate(0, eave - .044, r - .030).rotateY(a));
      paintedFascia.push(box(motifWidth * .26, .0024, .004, 0, eave - .044, r - .030).rotateY(a));
    }
    const giltFascia = add(`c10-eave-gilt-fascia-${i + 1}`, paintedFascia, goldPaint, 'facade', lift);
    if (giltFascia) giltFascia.userData = { pattern: 'huiwen', motifCount: endsPerRing, motifWidth, eaveRadius: r };

    const beams: Batch = [];
    const brackets: Batch = [];
    const painted: Batch = [];
    const border: Batch = [];
    const start = i === 0 ? floor + .30 : roofTops[i - 1] - .012;
    const span = eave - start;
    const panels = [24, 24, 24][i];
    for (let j = 0; j < panels; j++) {
      const a = j * TAU / panels;
      const w = 2 * br * Math.tan(Math.PI / panels);
      const segment = (b: number, h: number, d: number, x: number, y: number, offset: number) =>
        box(b, h, d, x, y, br + offset).rotateY(a);
      beams.push(segment(w, span * .94, .096, 0, start + span * .50, -.009));
      const panelHeight = span * .40;
      const panelY = start + span * .24;
      painted.push(segment(w - .012, panelHeight, .050, 0, panelY, .052));
      for (const sx of [-1, 1]) {
        border.push(segment(w * .94, .009, .012, 0, panelY + sx * panelHeight * .46, .083));
        border.push(segment(.005, panelHeight * .88, .012, sx * w * .46, panelY, .084));
      }
      for (const sx of [-1, 1]) {
        border.push(segment(.0035, panelHeight * .70, .009, sx * w * .30, panelY, .083));
        // 金色团龙芯与两侧绿色团花：蓝底为主，金色只作细框与中心点睛。
        border.push(ellipsoid(w * .050, panelHeight * .105, .009, 0, panelY, br + .084).rotateY(a));
        brackets.push(
          ellipsoid(w * .115, panelHeight * .28, .008, 0, panelY, br + .081).rotateY(a),
          ellipsoid(w * .050, panelHeight * .16, .010, -w * .23, panelY + panelHeight * .02, br + .082).rotateY(a),
          ellipsoid(w * .050, panelHeight * .16, .010, w * .23, panelY + panelHeight * .02, br + .082).rotateY(a),
          bar([-w * .36, panelY - panelHeight * .02, br + .083],
            [-w * .28, panelY + panelHeight * .20, br + .083], .0055, .0055).rotateY(a),
          bar([-w * .28, panelY + panelHeight * .20, br + .083],
            [-w * .19, panelY - panelHeight * .02, br + .083], .0055, .0055).rotateY(a),
          bar([w * .36, panelY - panelHeight * .02, br + .083],
            [w * .28, panelY + panelHeight * .20, br + .083], .0055, .0055).rotateY(a),
          bar([w * .28, panelY + panelHeight * .20, br + .083],
            [w * .19, panelY - panelHeight * .02, br + .083], .0055, .0055).rotateY(a),
        );
      }
    }
    const groups = [96, 72, 64][i];
    const bracketDepth = Math.min(.25, Math.max(.22, span * .40));
    const bracketBottom = eave - bracketDepth;
    const bracketTop = eave - .15;
    const bracketStep = Math.max(.001, (bracketTop - bracketBottom) / 3);
    const reachStep = .040;
    const archBottom = start + span * .44 + .006;
    const archTop = bracketBottom - .012;
    if (archTop - archBottom > .025) {
      for (let j = 0; j < panels; j++) {
        const a = j * TAU / panels;
        const w = 2 * br * Math.tan(Math.PI / panels);
        const segment = (b: number, h: number, d: number, x: number, y: number, offset: number) =>
          box(b, h, d, x, y, br + offset).rotateY(a);
        brackets.push(segment(w - .018, archTop - archBottom, .044, 0, (archTop + archBottom) / 2, .052));
        border.push(segment(w * .94, .006, .010, 0, archTop + .004, .078));
        border.push(segment(w * .94, .006, .010, 0, archBottom - .004, .078));
      }
    }
    for (let j = 0; j < groups; j++) {
      const a = (j + .5) * TAU / groups;
      for (let k = 0; k < 4; k++) {
        const y = bracketBottom + k * bracketStep;
        const out = br + .040 + k * reachStep;
        brackets.push(relief([[-.022, 0], [.022, 0], [.033, .017], [.033, .028],
          [-.033, .028], [-.033, .017]], .060).translate(0, y - .038, out - .031).rotateY(a));
        brackets.push(box(.090 + k * .012, .022, .038, 0, y, out + .015).rotateY(a));
        painted.push(box(.025, .024, .110 + k * .032, 0, y, out - .017).rotateY(a));
        painted.push(box(.065, .024, .038, 0, y + .015, out + .035).rotateY(a));
        border.push(box(.025, .009, .016, 0, y, out + .037).rotateY(a));
        if (k < 3) {
          brackets.push(box(.032, bracketStep * .72, .032, 0, y + bracketStep * .50,
            br + .052 + k * reachStep).rotateY(a));
        }
      }
    }
    // 檐檩：落在最高一档斗拱上，承托抬高的椽内端，避免椽头悬空。
    beams.push(lathe([
      [br + .052, 0], [br + .095, 0], [br + .095, .024],
      [br + .052, .024], [br + .052, 0],
    ], 0, eave - .132, 0, 96));
    // 红檐板随本层木构一起拆解：直接并入同层红梁 batch，避免原先
    // 三层共用一个 lift=.85 的合并 mesh 与金回纹（.59/1.03/1.47）
    // 在拆解模式下脱开；同时少一个 mesh（160→159）。
    beams.push(...eaveFasciaGeos.slice(i, i + 1));
    add(`c07-timber-ring-beams-${i + 1}`, beams, red, 'facade', lift);
    const bracketSets = add(`c10-bracket-blocks-and-arms-${i + 1}`, brackets, green, 'facade', lift - .08);
    if (bracketSets) bracketSets.userData.bracketSets = groups;
    add(`c10-painted-panels-and-brackets-${i + 1}`, painted, paintedBlue, 'facade', lift - .08);
    add(`c10-painted-borders-${i + 1}`, border, goldPaint, 'facade', lift - .08);
  }
  // The plaque is mounted on standoffs under the south-facing upper eave.
  const plaqueY = 2.99;
  const plaqueZ = 1.10;
  // A05 修缮采访记匾额约 4.1m 宽 × 4.3m 高；实拍匾框接近上檐直径的 1/5。
  // 旧模型平板框仅 2.1m 宽，约为实景一半；以下以同一包裹变换整体放大。
  const plaqueScale = { x: 1.72, y: 1.55, z: 1.20 };
  const plaqueCenterY = 2.65;
  const plaquePivotZ = plaqueZ + .02;
  const plaqueTransform = new THREE.Matrix4()
    .compose(
      new THREE.Vector3(0, plaqueCenterY, plaquePivotZ),
      new THREE.Quaternion(),
      new THREE.Vector3(plaqueScale.x, plaqueScale.y, plaqueScale.z),
    )
    .multiply(new THREE.Matrix4().makeTranslation(0, -plaqueY, -plaquePivotZ));
  const addPlaque = (name: string, parts: Batch, mat: THREE.Material) => {
    for (const geometry of parts) geometry.applyMatrix4(plaqueTransform);
    return add(name, parts, mat, 'facade', 1.48);
  };
  addPlaque('c11-plaque-mount', [
    box(.052, .038, .200, -.096, plaqueY + .142, plaqueZ - .086),
    box(.052, .038, .200, .096, plaqueY + .142, plaqueZ - .086),
  ], darkWood);
  addPlaque('c11-gilt-plaque-frame', [
    box(.238, .314, .036, 0, plaqueY, plaqueZ),
    box(.261, .032, .041, 0, plaqueY + .148, plaqueZ + .003),
    box(.246, .025, .041, 0, plaqueY - .153, plaqueZ + .003),
  ], gilding);
  const plaqueCarving: Batch = [];
  for (const side of [-1, 1]) {
    for (const [x, y, scale] of [
      [side * .111, plaqueY + .116, 1], [side * .111, plaqueY - .118, .82],
    ] as const) {
      plaqueCarving.push(
        ellipsoid(.025 * scale, .0144 * scale, .0116 * scale, x, y, plaqueZ + .024, 9, 6),
        bar([x - side * .014, y, plaqueZ + .018], [x - side * .044, y + .019, plaqueZ + .018],
          .007 * scale, .009 * scale),
        bar([x - side * .043, y + .018, plaqueZ + .018], [x - side * .053, y - .002, plaqueZ + .018],
          .006 * scale, .008 * scale),
      );
    }
  }
  addPlaque('c11-gilded-cloud-and-dragon-frame', plaqueCarving, gilding);
  // 实景匾框是透雕云龙金边：外缘做莲瓣式起伏，两侧各一条盘龙，顶部是火焰宝珠匾额。
  const frameScallops: Batch = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const y = plaqueY - .141 + (k + .5) * .282 / 8;
      frameScallops.push(ellipsoid(.00947, .0148, .00918, side * .132, y, plaqueZ + .006, 6, 4));
    }
  }
  for (let k = 0; k < 6; k++) {
    const x = -.109 + (k + .5) * .218 / 6;
    frameScallops.push(ellipsoid(.0128, .00845, .00794, x, plaqueY + .160, plaqueZ + .006, 6, 4));
    frameScallops.push(ellipsoid(.0128, .00845, .00794, x, plaqueY - .161, plaqueZ + .006, 6, 4));
  }
  const scallopMesh = addPlaque('c11-plaque-frame-scallops', frameScallops, gilding);
  if (scallopMesh) scallopMesh.userData = { scallopCount: 28 };
  const frameDragons: Batch = [];
  const serpent: [number, number][] = [
    [-.098, -.006], [-.068, .006], [-.038, -.006], [-.008, .007],
    [.022, -.006], [.052, .006], [.082, -.004], [.104, .004],
  ];
  // 透雕九龙华带金匾（S09/A05）：上三、下二、两侧各二。
  const dragonLayout = { top: 0, bottom: 0, left: 0, right: 0 };
  const addDragon = (cx: number, cy: number, scale: number, horizontal: boolean) => {
    const z = plaqueZ + .025 + (horizontal ? .009 : 0);
    const point = (k: number): [number, number, number] => {
      const [up, across] = serpent[k];
      return horizontal
        ? [cx + up * scale, cy + across * scale, z]
        : [cx + across * scale, cy + up * scale, z];
    };
    for (let k = 0; k + 1 < serpent.length; k++) {
      frameDragons.push(bar(point(k), point(k + 1), .010 * scale, .010 * scale));
    }
    const headX = horizontal ? cx + .113 * scale : cx + .003 * scale;
    const headY = horizontal ? cy + .003 * scale : cy + .113 * scale;
    frameDragons.push(ellipsoid(
      .0154 * scale, .0126 * scale, .0098 * scale, headX, headY, z + .002, 6, 4,
    ));
    frameDragons.push(bar(
      [headX, headY, z + .002],
      [headX + (horizontal ? .013 * scale : 0), headY + (horizontal ? 0 : .013 * scale), z + .002],
      .006 * scale, .006 * scale,
    ));
  };
  for (const side of [-1, 1]) {
    addDragon(side * .121, plaqueY + .054, .50, false);
    addDragon(side * .121, plaqueY - .056, .50, false);
    if (side < 0) dragonLayout.left += 2;
    else dragonLayout.right += 2;
  }
  for (const x of [-.06, 0, .06]) {
    addDragon(x, plaqueY + .138, .20, true);
    dragonLayout.top++;
  }
  for (const x of [-.046, .046]) {
    addDragon(x, plaqueY - .140, .20, true);
    dragonLayout.bottom++;
  }
  const dragonMesh = addPlaque('c11-plaque-frame-dragons', frameDragons, gilding);
  if (dragonMesh) dragonMesh.userData = { dragonCount: 9, dragonLayout };
  const crest: Batch = [ellipsoid(.023, .0164, .014, 0, plaqueY + .176, plaqueZ + .006, 8, 5)];
  for (const side of [-1, 1]) {
    crest.push(
      bar([side * .014, plaqueY + .162, plaqueZ + .012], [side * .042, plaqueY + .181, plaqueZ + .012], .013, .013),
      bar([side * .042, plaqueY + .181, plaqueZ + .012], [side * .070, plaqueY + .170, plaqueZ + .012], .011, .011),
      sphere(.012, side * .076, plaqueY + .167, plaqueZ + .012, 8, 6),
    );
  }
  addPlaque('c11-plaque-frame-crest', crest, gilding);
  addPlaque('c11-blue-plaque', [box(.177, .254, .026, 0, plaqueY, plaqueZ + .02)], paintedBlue);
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
      const plate = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(.168 * plaqueScale.x, .243 * plaqueScale.y)), ctx.mat(letters), {
        pos: [0, plaqueCenterY, plaquePivotZ + .015 * plaqueScale.z], layer: 'facade', explode: [0, 1.48, 0], maquetteRole: 'accent',
      });
      plate.name = 'temple-of-heaven:c11-plaque-lettering';
    }
  }

  const base = roofTops[2] - .01;
  // 蓝釉座：下缘外展的莲瓣/卷云裙边 + 带凸弦纹的筒形鼓座；与屋面收口箍实接。
  const socket: Batch = [lathe([
    [.108, -.090], [.122, -.052], [.138, -.028], [.174, -.007],
    [.194, .008], [.184, .023], [.163, .037], [.143, .049],
    [.132, .063], [.128, .090], [.140, .099], [.137, .114],
    [.126, .124], [.118, .144], [.108, .158], [.088, .170],
  ], 0, base, 0, 48)];
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    socket.push(ellipsoid(.034, .019, .016, 0, base + .014, .170, 8, 5).rotateY(a));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) * TAU / 12;
    socket.push(ellipsoid(.021, .013, .011, 0, base + .082, .133, 7, 5).rotateY(a));
  }
  const socketMesh = add('c12-blue-finial-socket', socket, blue, 'crown', 1.78);
  if (socketMesh) socketMesh.userData = {
    profile: 'flared-lotus-glazed-pedestal', flaredBase: true,
    baseRadius: .194, topRadius: .088, skirtLotusPetals: 16, drumReliefCurls: 12,
  };

  // 鎏金圆筒束腰：直壁筒身 + 上下箍线 + 九条高浮雕腾跃金龙（S08/A06）。
  const waistBase = base + .166;
  const finialWaist: Batch = [lathe([
    [.066, 0], [.082, .005], [.088, .012], [.088, .022], [.086, .030],
    [.086, .082], [.088, .090], [.088, .100], [.082, .107], [.066, .112],
  ], 0, waistBase, 0, 48)];
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9;
    const path: [number, number][] = [
      [.010, .030], [.009, .041], [-.009, .052], [-.010, .063],
      [.008, .074], [.009, .085], [-.006, .096],
    ];
    for (let k = 0; k + 1 < path.length; k++) {
      finialWaist.push(bar(
        [path[k][0], waistBase + path[k][1], .089],
        [path[k + 1][0], waistBase + path[k + 1][1], .089],
        .005, .0055,
      ).rotateY(a));
    }
    finialWaist.push(
      ellipsoid(.0095, .0125, .0085, .010, waistBase + .098, .090, 7, 4).rotateY(a),
      bar([.010, waistBase + .103, .090], [-.004, waistBase + .111, .086], .004, .0045).rotateY(a),
    );
  }
  const lotusMesh = add('c12-lotus-and-neck', finialWaist, gilding, 'crown', 1.78);
  if (lotusMesh) lotusMesh.userData = {
    waistProfile: 'cylindrical-relief-drum', waistHeight: .112, waistRadius: .088,
    waistDragons: 9, collarBands: 2,
  };

  // 圆钝倒钵形宝珠：底颈收小、腹部向上鼓出、顶缘以多段圆弧收圆，避免尖锥顶。
  const bulbMesh = add('c12-gilt-copper-bulb', [
    lathe([
      [.060, 0], [.070, .006], [.084, .016], [.102, .032],
      [.120, .054], [.136, .080], [.146, .108], [.151, .136],
      [.149, .164], [.141, .190], [.130, .214], [.114, .234],
      [.095, .250], [.074, .262], [.050, .270], [.026, .274],
      [.001, .276],
    ], 0, base + .274, 0, 56),
  ], gilding, 'crown', 1.78);
  if (bulbMesh) bulbMesh.userData = {
    shape: 'round-inverted-bowl', baseY: base + .274, topY: HALL_TOP,
    maxRadius: .151, maxRadiusAt: .136 / .276,
  };
}
