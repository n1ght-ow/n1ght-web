import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, lathe, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 31. YELLOW CRANE TOWER · MAIN TOWER (黄鹤楼主楼 · 武汉)
 * 1985 reconstructed main tower on Snake Hill (蛇山), designed by Xiang Xinran (向欣然)
 * referencing the Qing-dynasty Tongzhi-era silhouette.
 *
 * Reality-checked against the Wuhan municipal archive report (2026-08-26), the Hubei
 * Department of Housing and Urban-Rural Development "数字黄鹤楼", the 黄鹤楼志
 * engineering chapter, and the Huanghelou Park's own description of 《黄鹤归来》.
 * - Total height 51.4 m to red beacon top; 5.0 m yellow glazed ceramic gourd finial
 *   (schematic inner steel frame) starts at the 46.2 m structure height.
 * - Outer column grids: 30 m (ground), 22 m on floors 2-4 (the middle section does NOT
 *   taper storey by storey), 18 m on floor 5. Gallery width 3 m / 3 m / 2 m / 2 m / 2 m.
 * - Floor levels above the ground-floor datum: 0 / 12.3 / 19.4 / 26.0 / 32.6 m.
 * - Every one of the 5 storeys has 12 upturned eave corners (翼角): 4 main hip corners
 *   + 4 axial projecting gables (抱厦 / 骑楼) x 2 = 12. 5 x 12 = 60.
 * - Every eave corner carries a glazed fish-tail (鱼尾), a carved dragon head (龙头)
 *   and a hanging bronze wind bell (铜铃).
 * - Four top-level plaques (黄鹤楼 / 楚天极目 / 南维高拱 / 北斗平临) and four ground-level
 *   plaques (气吞云梦 / 帘卷乾坤 / 势连衡岳 / 云横九派), each 5.5 m x 2.7 m at the top.
 * - Red spherical aviation obstruction light (0.8 m diameter) sits on the gourd finial.
 * - 《黄鹤归来》 bronze group in front of the west stairs: two cranes standing on a
 *   tortoise entwined by a snake (5.1 m high, Liu Zhengde & Li Zhengwen, 1985).
 *
 * Model convention: +Z is the principal (west) front; 10 m = 1.0 world unit (UNIT = 0.1).
 * The 5.6 m granite terrace (height still unconfirmed in :5) is included inside the 51.4 m
 * envelope, keeping the legacy silhouette while the 5-floor datum is matched to the documented floor heights.
 */
const UNIT = 0.1;
const TOTAL_H = 51.4 * UNIT; // 5.14
const PODIUM_H = 0.56;
const FINIAL_BASE_Y = TOTAL_H - 0.52; // 46.2 m above the base = documented structure height

/** Ground-floor-to-floor levels in metres above the 1F datum (黄鹤楼志). */
const FLOOR_LEVELS_M = [0, 12.3, 19.4, 26.0, 32.6];
/** Opposite outer column axes, metres (黄鹤楼志: 30 / 22 / 22 / 22 / 18). */
const COLUMN_AXES_M = [30, 22, 22, 22, 18];
/** Gallery depth at each storey, metres. */
const GALLERY_DEPTHS_M = [3, 3, 2, 2, 2];
/** 《黄鹤楼志》1983 年施工记录：每层翼角下椽子 500 多根。4 面 × 128 = 512 根/层。 */
const RAFTERS_PER_SIDE = 128;

// Side order used throughout the model: +Z (west/front), +X (north), -Z (east), -X (south).
const TOP_INSCRIPTIONS = ['黄鹤楼', '北斗平临', '楚天极目', '南维高拱'];
const GROUND_INSCRIPTIONS = ['气吞云梦', '云横九派', '帘卷乾坤', '势连衡岳'];
const SIDE_NAMES = ['west', 'north', 'east', 'south'];

type Batch = THREE.BufferGeometry[];

function evalSquareRoofPt(
  botW: number,
  topW: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  side: number,
  u: number,
  v: number,
  cx = 0,
  cz = 0,
): Point {
  const half = THREE.MathUtils.lerp(botW / 2, topW / 2, v);
  const cornerFactor = Math.pow(Math.abs(u), 2.8) * Math.pow(1 - v, 2.2);
  const flare = 1 + 0.055 * cornerFactor;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.35) -
    sag * Math.sin(v * Math.PI) * (1 - 0.25 * v) +
    cornerLift * cornerFactor;
  let x = 0;
  let z = 0;
  if (side === 0) {
    x = u * half * flare;
    z = half * flare;
  } else if (side === 1) {
    x = -u * half * flare;
    z = -half * flare;
  } else if (side === 2) {
    x = half * flare;
    z = -u * half * flare;
  } else {
    x = -half * flare;
    z = u * half * flare;
  }
  return [cx + x, y, cz + z];
}

function squareConcaveRoof(
  botW: number,
  topW: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  cx = 0,
  cz = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uSteps = 10;
  const vSteps = 8;

  for (let side = 0; side < 4; side++) {
    const baseVertex = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = (iu / uSteps) * 2 - 1;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        positions.push(...evalSquareRoofPt(botW, topW, y0, y1, sag, cornerLift, side, u, v, cx, cz));
      }
    }
    const stride = vSteps + 1;
    for (let iu = 0; iu < uSteps; iu++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const i0 = baseVertex + iu * stride + iv;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function projectingGableRoof(
  w: number,
  d: number,
  y0: number,
  y1: number,
  cx: number,
  cz: number,
  rotY: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const hw = w / 2;
  const hd = d / 2;
  const uSteps = 6;
  const vSteps = 5;

  const rot = (x: number, z: number): [number, number] => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    return [cx + x * c + z * s, cz - x * s + z * c];
  };

  for (const sx of [-1, 1]) {
    const base = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        const lx = sx * THREE.MathUtils.lerp(hw, 0.01, v);
        const lz = THREE.MathUtils.lerp(-hd, hd, u);
        const cornerLift = Math.pow(u, 2.5) * Math.pow(1 - v, 2.2) * 0.085;
        const ly = y0 + (y1 - y0) * Math.pow(v, 1.3) - 0.025 * Math.sin(v * Math.PI) + cornerLift;
        const [wx, wz] = rot(lx * (1 + 0.04 * (1 - v) * u), lz);
        positions.push(wx, ly, wz);
      }
    }
    const stride = vSteps + 1;
    const flip = sx > 0;
    for (let iu = 0; iu < uSteps; iu++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const i0 = base + iu * stride + iv;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        if (flip) indices.push(i0, i1, i2, i1, i3, i2);
        else indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildYellowCraneTower(ctx: ArchitectureBuilderContext) {
  const marblePodium = stone(ctx, 0xe8e0d2, 0.56, 0.03, 'marble');
  const graniteBase = stone(ctx, 0xa8a096, 0.84, 0.02, 'masonry');
  const vermilion = stone(ctx, 0x9a3b2b, 0.55, 0.04, 'lacquer');
  const facadeRed = stone(ctx, 0x722f26, 0.68, 0.03, 'lacquer');
  const steelLattice = stone(ctx, 0x7b3226, 0.46, 0.35, 'wroughtIron');
  const concreteRail = stone(ctx, 0x9a3b2b, 0.76, 0.0, 'masonry');
  const dougongBlue = stone(ctx, 0x22564f, 0.60, 0.05, 'lacquer');
  const paintedJade = stone(ctx, 0xbecbb2, 0.62, 0.02, 'plaster');
  const yellowTile = stone(ctx, 0xbd7d16, 0.38, 0.04, 'glazedCeramic');
  yellowTile.side = THREE.DoubleSide;
  const ridgeGold = stone(ctx, 0xc49024, 0.36, 0.12, 'glazedCeramic');
  const jadeGlaze = stone(ctx, 0x2d5b43, 0.34, 0.05, 'glazedCeramic');
  const gourdGold = stone(ctx, 0xe6bd55, 0.20, 0.82, 'gildedMetal');
  const bronze = stone(ctx, 0x5c4f3b, 0.34, 0.78, 'bronze');
  const plaqueLacquer = stone(ctx, 0x17150f, 0.44, 0.06, 'lacquer');
  const beaconRed = stone(ctx, 0xd7291b, 0.30, 0.06, 'glazedCeramic');
  const darkWindow = stone(ctx, 0x3b2f24, 0.26, 0.14, 'architecturalGlass');
  ctx.registerNightGlow(darkWindow, 0xffd28a, 1.05, 0.06);
  ctx.registerNightGlow(beaconRed, 0xff2a14, 2.4, 0.6);

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `yellow-crane-tower:${name}`;
    return mesh;
  };

  // ── 1. Tiered White Marble Podium, Carved Balustrades, Steps & Forecourt Sculpture ──
  const podiumGeos: Batch = [];
  const marbleGeos: Batch = [];
  const bronzeGeos: Batch = [];

  podiumGeos.push(
    box(4.5, 0.24, 4.5, 0, 0.12, 0),
    // Compact south forecourt granite apron clear of the south stairs (z=1.72..2.14)
    box(1.96, 0.24, 0.56, 0, 0.12, 2.50),
    box(2.04, 0.04, 0.60, 0, 0.24, 2.50),
  );
  // 三层花岗岩平台（《黄鹤楼志·今楼雄姿》：“基座为三层花岗岩平台，四周石雕栏围护”）。
  // 顶面仍为既有的 0.56 u（5.6 m），逐层退台 + 出挑压顶线脚，共 3 层可读。
  {
    let tierY = 0.24;
    const tiers: Array<[number, number]> = [
      [3.66, 0.086],
      [3.58, 0.086],
      [3.5, 0.106],
    ];
    for (const [tw, th] of tiers) {
      marbleGeos.push(
        box(tw, th, tw, 0, tierY + th / 2, 0),
        box(tw + 0.06, 0.014, tw + 0.06, 0, tierY + th + 0.007, 0),
      );
      tierY += th + 0.014;
    }
  }

  const balR = 1.72;
  const addPodiumRail = (x0: number, z0: number, x1: number, z1: number, count: number) => {
    for (let k = 0; k <= count; k++) {
      const f = k / count;
      const px = THREE.MathUtils.lerp(x0, x1, f);
      const pz = THREE.MathUtils.lerp(z0, z1, f);
      marbleGeos.push(
        box(0.052, 0.16, 0.052, px, PODIUM_H + 0.08, pz),
        sphere(0.026, px, PODIUM_H + 0.175, pz, 7, 5),
      );
      if (k < count) {
        const nx = THREE.MathUtils.lerp(x0, x1, (k + 1) / count);
        const nz = THREE.MathUtils.lerp(z0, z1, (k + 1) / count);
        const mx = (px + nx) * 0.5;
        const mz = (pz + nz) * 0.5;
        const len = Math.hypot(nx - px, nz - pz);
        const isX = Math.abs(nx - px) > Math.abs(nz - pz);
        marbleGeos.push(
          box(isX ? len : 0.026, 0.085, isX ? 0.026 : len, mx, PODIUM_H + 0.055, mz),
          box(isX ? len : 0.042, 0.024, isX ? 0.042 : len, mx, PODIUM_H + 0.125, mz),
        );
      }
    }
  };
  for (const s of [-1, 1]) {
    addPodiumRail(-balR, s * balR, -0.54, s * balR, 4);
    addPodiumRail(0.54, s * balR, balR, s * balR, 4);
    addPodiumRail(s * balR, -balR, s * balR, -0.54, 4);
    addPodiumRail(s * balR, 0.54, s * balR, balR, 4);
  }

  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (let st = 0; st < 8; st++) {
      const t = st / 8;
      const dist = 1.72 + t * 0.40;
      const h = THREE.MathUtils.lerp(PODIUM_H, 0.08, t);
      const stepW = side % 2 === 0 ? 0.96 : 0.075;
      const stepD = side % 2 === 0 ? 0.075 : 0.96;
      podiumGeos.push(box(stepW, h, stepD, sin * dist, h / 2, cos * dist));
    }
    for (const sSide of [-0.52, 0.52]) {
      const x0 = sin * 1.72 + cos * sSide;
      const z0 = cos * 1.72 - sin * sSide;
      const x1 = sin * 2.14 + cos * sSide;
      const z1 = cos * 2.14 - sin * sSide;
      marbleGeos.push(
        bar([x0, PODIUM_H + 0.09, z0], [x1, 0.28, z1], 0.06, 0.14),
        box(0.075, 0.22, 0.075, x1, 0.28, z1),
      );
    }
  }

  // ── "黄鹤归来" bronze group: two cranes on a tortoise entwined by a snake ──
  // Official park text: west of the tower, in front of the main steps, on exposed
  // rock; 5.1 m high, pure brass; tortoise + snake carry the two cranes.
  const statueZ = 2.4;
  const ellipsoid = (
    rx: number,
    ry: number,
    rz: number,
    x: number,
    y: number,
    z: number,
    ws = 8,
    hs = 6,
  ) => new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz).translate(x, y, z);

  // Rock outcrop at the foot of the front steps (weathered granite, not marble).
  podiumGeos.push(
    ellipsoid(0.225, 0.075, 0.16, 0, 0.075, statueZ, 10, 6),
    ellipsoid(0.16, 0.05, 0.12, 0.04, 0.12, statueZ + 0.01, 9, 5),
    ellipsoid(0.13, 0.045, 0.10, -0.07, 0.115, statueZ - 0.02, 9, 5),
  );

  const rockTop = 0.12;
  // Tortoise (神龟): domed shell, head toward the stairs (+Z... toward the tower is -Z).
  bronzeGeos.push(
    ellipsoid(0.125, 0.07, 0.16, 0, rockTop + 0.075, statueZ - 0.01, 12, 8),
    ellipsoid(0.04, 0.03, 0.05, 0, rockTop + 0.085, statueZ + 0.155, 8, 6),
    bar([0, rockTop + 0.085, statueZ + 0.15], [0, rockTop + 0.078, statueZ + 0.2], 0.052, 0.042),
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bronzeGeos.push(
        ellipsoid(0.033, 0.026, 0.045, sx * 0.105, rockTop + 0.022, statueZ + sz * 0.095, 7, 5),
      );
    }
  }
  bronzeGeos.push(
    ellipsoid(0.035, 0.028, 0.11, 0, rockTop + 0.03, statueZ - 0.165, 7, 5),
  );
  // Giant snake winding up the shell.
  {
    const snakePts: THREE.Vector3[] = [
      new THREE.Vector3(-0.10, rockTop + 0.055, statueZ - 0.10),
      new THREE.Vector3(-0.15, rockTop + 0.09, statueZ - 0.02),
      new THREE.Vector3(-0.11, rockTop + 0.145, statueZ + 0.07),
      new THREE.Vector3(-0.02, rockTop + 0.17, statueZ + 0.09),
      new THREE.Vector3(0.07, rockTop + 0.19, statueZ + 0.02),
      new THREE.Vector3(0.08, rockTop + 0.22, statueZ - 0.09),
      new THREE.Vector3(0.03, rockTop + 0.245, statueZ - 0.13),
    ];
    const snakeCurve = new THREE.CatmullRomCurve3(snakePts);
    bronzeGeos.push(new THREE.TubeGeometry(snakeCurve, 28, 0.014, 6, false));
    bronzeGeos.push(ellipsoid(0.026, 0.018, 0.034, 0.015, rockTop + 0.26, statueZ - 0.14, 7, 5));
  }
  // Two long-legged cranes, the right-hand bird slightly taller, beaks turned outward.
  const craneSpecs = [
    { x: -0.052, headY: rockTop + 0.455, beak: -1 },
    { x: 0.056, headY: rockTop + 0.5, beak: 1 },
  ];
  for (const crane of craneSpecs) {
    const cx = crane.x;
    const bodyY = rockTop + 0.245;
    // legs
    for (const lx of [-0.018, 0.018]) {
      bronzeGeos.push(
        cylinder(0.007, 0.009, 0.2, cx + lx, rockTop + 0.045, statueZ - 0.01, 6),
        ellipsoid(0.022, 0.01, 0.03, cx + lx, rockTop + 0.04, statueZ, 6, 4),
      );
    }
    // body + folded wings + tail feathers
    bronzeGeos.push(
      ellipsoid(0.052, 0.1, 0.078, cx, bodyY, statueZ - 0.005, 10, 7),
      ellipsoid(0.026, 0.085, 0.065, cx + 0.036, bodyY - 0.005, statueZ - 0.03, 8, 6),
      ellipsoid(0.026, 0.085, 0.065, cx - 0.036, bodyY - 0.005, statueZ - 0.03, 8, 6),
    );
    for (let f = 0; f < 3; f++) {
      bronzeGeos.push(
        bar(
          [cx + (f - 1) * 0.024, bodyY - 0.04, statueZ - 0.055],
          [cx + (f - 1) * 0.042, bodyY - 0.015, statueZ - 0.13],
          0.018,
          0.01,
        ),
      );
    }
    // neck: three rising segments then the head
    const neck1: Point = [cx, bodyY + 0.075, statueZ + 0.01];
    const neck2: Point = [cx, bodyY + 0.145, statueZ + 0.035];
    const neck3: Point = [cx, crane.headY - 0.025, statueZ + 0.03];
    bronzeGeos.push(
      bar(neck1, neck2, 0.03, 0.03),
      bar(neck2, neck3, 0.026, 0.027),
      ellipsoid(0.026, 0.026, 0.036, cx, crane.headY, statueZ + 0.034, 8, 6),
      bar(
        [cx, crane.headY, statueZ + 0.052],
        [cx + crane.beak * 0.014, crane.headY - 0.014, statueZ + 0.135],
        0.017,
        0.016,
      ),
    );
    // wing feather lines
    for (let w = 0; w < 3; w++) {
      bronzeGeos.push(
        bar(
          [cx + 0.03, bodyY + 0.04 - w * 0.03, statueZ - 0.04],
          [cx + 0.05, bodyY - 0.02 - w * 0.03, statueZ - 0.075],
          0.008,
          0.008,
        ),
      );
    }
  }

  const podiumMesh = add('c01-snake-hill-granite-base', podiumGeos, graniteBase, 'foundation', [0, -0.55, 0]);
  if (podiumMesh) {
    podiumMesh.userData = {
      terraceHeightM: 5.6,
      stairFlights: 4,
      baseWidthM: 45,
      graniteTierCount: 3,
      platformTiers: 3,
      podiumStone: 'granite',
      balustradeStone: 'carved granite',
    };
  }
  // 旧 mesh 名保留给既有 fidelity 测试；材质按 A03 改为花岗岩，不再用汉白玉。
  add('c02-white-marble-podium-balustrade', marbleGeos, graniteBase, 'foundation', [0, -0.35, 0]);
  const craneMesh = add('c02-forecourt-bronze-crane', bronzeGeos, bronze, 'foundation', [0, -0.25, 0.25], 'accent');
  if (craneMesh) {
    craneMesh.userData = {
      title: '黄鹤归来',
      craneCount: 2,
      tortoiseCount: 1,
      snakeCount: 1,
      heightM: 5.1,
      material: 'bronze',
      positionNote: 'positive-Z (west) front of the steps on a rock outcrop',
    };
  }

  // ── 2. Five-Story Tower Body with Projecting Axial Pavilions (五层主楼 + 抱厦) ──
  const wallGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const balconyGeos: Batch = [];
  const railPatternGeos: Batch = [];
  const dougongGeos: Batch = [];
  const rafterGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const roofGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const eaveTileEndGeos: Batch = [];
  const friezeGeos: Batch = [];
  const friezeBorderGeos: Batch = [];
  const quetiGeos: Batch = [];
  const gableWallGeos: Batch = [];
  const pendantGeos: Batch = [];
  const plaqueBoardGeos: Batch = [];
  const plaqueFrameGeos: Batch = [];

  // The documented storey heights and column grids. The middle three storeys are
  // deliberately equal in width (22 m) — not a storey-by-storey taper.
  const stories = [
    { y0: PODIUM_H + FLOOR_LEVELS_M[0] * UNIT, h: 0.95, coreW: 2.4, colW: 3.0, eaveW: 3.6, roofH: 0.36 },
    { y0: PODIUM_H + FLOOR_LEVELS_M[1] * UNIT, h: 0.51, coreW: 1.6, colW: 2.2, eaveW: 2.8, roofH: 0.28 },
    { y0: PODIUM_H + FLOOR_LEVELS_M[2] * UNIT, h: 0.48, coreW: 1.8, colW: 2.2, eaveW: 2.8, roofH: 0.26 },
    { y0: PODIUM_H + FLOOR_LEVELS_M[3] * UNIT, h: 0.46, coreW: 1.8, colW: 2.2, eaveW: 2.8, roofH: 0.28 },
    { y0: PODIUM_H + FLOOR_LEVELS_M[4] * UNIT, h: 0.44, coreW: 1.4, colW: 1.8, eaveW: 2.4, roofH: 0.52 },
  ];
  const cornerTipGeos: Batch[] = stories.map(() => []);
  const eaveBellGeos: Batch[] = stories.map(() => []);
  const cornerCounts = [0, 0, 0, 0, 0];
  let gableRoofCount = 0;
  let dougongClusterCount = 0;

  /** A glazed fish-tail (鱼尾) on every eave corner, dragon head beneath, bell hanging below. */
  const addCornerFinish = (tier: number, x: number, y: number, z: number) => {
    const len = Math.hypot(x, z) || 1;
    const dx = x / len;
    const dz = z / len;
    const tx = -dz;
    const tz = dx;
    const P = (out: number, up: number, lateral = 0): Point => [
      x + dx * out + tx * lateral,
      y + up,
      z + dz * out + tz * lateral,
    ];
    const tips = cornerTipGeos[tier];
    // Curved, three-segment fish tail rising from the corner beam.
    tips.push(
      bar(P(0.0, 0.012), P(0.045, 0.05), 0.04, 0.032),
      bar(P(0.045, 0.05), P(0.078, 0.108), 0.034, 0.026),
      bar(P(0.078, 0.108), P(0.06, 0.17), 0.025, 0.02),
      sphere(0.014, ...P(0.06, 0.175), 6, 4),
      // fish-tail fork
      bar(P(0.076, 0.104), P(0.082, 0.158, 0.032), 0.015, 0.014),
      bar(P(0.076, 0.104), P(0.082, 0.158, -0.032), 0.015, 0.014),
      // carved dragon head below the corner
      sphere(0.024, ...P(0.022, -0.02), 7, 5),
      bar(P(0.034, -0.016), P(0.08, -0.004), 0.021, 0.021),
      sphere(0.011, ...P(0.086, -0.002), 5, 4),
    );
    // Bronze wind bell under the flying eave.
    // 《黄鹤楼志·今楼雄姿》：铃高 33 cm、口沿直径 22 cm、约 10 kg；铃锤带四面风叶。
    const bx = x + dx * 0.04;
    const bz = z + dz * 0.04;
    const top = y - 0.012;
    const bellLipY = top - 0.018;
    const bellBottom = bellLipY - 0.033;
    eaveBellGeos[tier].push(
      bar([bx, top, bz], [bx, bellLipY, bz], 0.005, 0.005),
      // 钟体：上收口小、下口沿 Ø0.22 m，高 0.33 m（1 u = 10 m）。
      cylinder(0.011, 0.007, 0.033, bx, bellBottom, bz, 8),
      sphere(0.0055, bx, bellBottom - 0.006, bz, 6, 4),
    );
    // 铃锤四面风叶：四片径向叶片挂在铃舌下端，仰视可读。
    for (let k = 0; k < 4; k++) {
      eaveBellGeos[tier].push(
        box(0.0022, 0.014, 0.012, 0, 0, 0.007)
          .rotateY(k * (Math.PI / 2))
          .translate(bx, bellBottom - 0.016, bz),
      );
    }
    cornerCounts[tier] += 1;
  };

  const plaqueEntries: Array<{
    side: number;
    ang: number;
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    tier: number;
    text: string;
  }> = [];

  for (let si = 0; si < stories.length; si++) {
    const st = stories[si];
    const yTop = st.y0 + st.h;
    const halfCol = st.colW / 2;
    const isTop = si === stories.length - 1;

    wallGeos.push(box(st.coreW, st.h, st.coreW, 0, st.y0 + st.h / 2, 0));

    const colsPerSide = Math.max(4, 7 - si);
    const addQueti = (x: number, z: number, alongX: boolean) => {
      const qy = yTop - 0.098;
      for (const s of [-1, 1]) {
        if (alongX) {
          quetiGeos.push(
            bar([x, qy, z], [x + s * 0.07, qy, z], 0.036, 0.026),
            bar([x + s * 0.07, qy, z], [x + s * 0.075, qy + 0.045, z], 0.021, 0.024),
          );
        } else {
          quetiGeos.push(
            bar([x, qy, z], [x, qy, z + s * 0.07], 0.036, 0.026),
            bar([x, qy, z + s * 0.07], [x, qy + 0.045, z + s * 0.075], 0.021, 0.024),
          );
        }
      }
    };

    for (let i = 0; i < colsPerSide; i++) {
      const u = (i / (colsPerSide - 1)) * 2 - 1;
      const pos = u * halfCol;
      colGeos.push(cylinder(0.032, 0.029, st.h, pos, st.y0, halfCol, 8));
      colGeos.push(cylinder(0.032, 0.029, st.h, pos, st.y0, -halfCol, 8));
      colBaseGeos.push(
        cylinder(0.044, 0.038, 0.030, pos, st.y0, halfCol, 8),
        cylinder(0.044, 0.038, 0.030, pos, st.y0, -halfCol, 8),
      );
      addQueti(pos, halfCol, true);
      addQueti(pos, -halfCol, true);
      if (i > 0 && i < colsPerSide - 1) {
        colGeos.push(cylinder(0.032, 0.029, st.h, halfCol, st.y0, pos, 8));
        colGeos.push(cylinder(0.032, 0.029, st.h, -halfCol, st.y0, pos, 8));
        colBaseGeos.push(
          cylinder(0.044, 0.038, 0.030, halfCol, st.y0, pos, 8),
          cylinder(0.044, 0.038, 0.030, -halfCol, st.y0, pos, 8),
        );
      }
      // Also hang the Z-direction queti at the four corner posts (i = 0 and n-1),
      // so the bracket crown is truly fourfold symmetric.
      addQueti(halfCol, pos, false);
      addQueti(-halfCol, pos, false);
    }

    // Projecting balcony deck + openwork vermilion handrails with vertical balusters
    balconyGeos.push(box(st.colW + 0.16, 0.024, st.colW + 0.16, 0, st.y0 + 0.008, 0));
    const bR = halfCol + 0.05;
    const pickets = Math.max(10, Math.round(st.colW * 5.3));
    for (const s of [-1, 1]) {
      balconyGeos.push(
        box(st.colW + 0.12, 0.024, 0.034, 0, st.y0 + 0.125, s * bR),
        box(st.colW + 0.12, 0.022, 0.028, 0, st.y0 + 0.035, s * bR),
        box(0.034, 0.024, st.colW + 0.12, s * bR, st.y0 + 0.125, 0),
        box(0.028, 0.022, st.colW + 0.12, s * bR, st.y0 + 0.035, 0),
      );
      for (let p = 0; p <= pickets; p++) {
        const off = THREE.MathUtils.lerp(-bR, bR, p / pickets);
        balconyGeos.push(
          box(0.014, 0.105, 0.014, off, st.y0 + 0.08, s * bR),
          box(0.014, 0.105, 0.014, s * bR, st.y0 + 0.08, off),
        );
      }
      // 回纹 fret motif set into the upper rail band (four sides, every tier).
      const fretY = st.y0 + 0.095;
      const fretR = bR + 0.008;
      const fretStep = (bR * 2) / pickets;
      for (let p = 0; p < pickets; p++) {
        const off = -bR + (p + 0.5) * fretStep;
        const w = fretStep * 0.52;
        railPatternGeos.push(
          box(w, 0.008, 0.012, off, fretY + 0.022, s * fretR),
          box(w, 0.008, 0.012, off, fretY - 0.022, s * fretR),
          box(0.008, 0.052, 0.012, off - w / 2, fretY, s * fretR),
          box(0.008, 0.052, 0.012, off + w / 2, fretY, s * fretR),
          box(0.008, 0.05, 0.014, s * fretR, fretY, off),
          box(0.008, 0.008, w, s * fretR, fretY + 0.022, off),
          box(0.008, 0.008, w, s * fretR, fretY - 0.022, off),
        );
      }
    }

    // Warm dark lattice windows & doors with crisp 3D wooden muntin grids
    const winW = st.coreW * 0.62;
    const winH = st.h * 0.60;
    const wy = st.y0 + st.h * 0.44;
    const colsW = Math.max(4, 7 - si);
    for (const s of [-1, 1]) {
      const fz = s * (st.coreW / 2 + 0.01);
      windowGeos.push(
        box(winW, winH, 0.035, 0, wy, fz),
        box(0.035, winH, winW, fz, wy, 0),
      );
      for (let c = 0; c <= colsW; c++) {
        const off = THREE.MathUtils.lerp(-winW / 2, winW / 2, c / colsW);
        latticeGeos.push(
          box(0.012, winH + 0.02, 0.048, off, wy, fz),
          box(0.048, winH + 0.02, 0.012, fz, wy, off),
        );
      }
      for (let r = -1; r <= 1; r++) {
        const ry = wy + r * (winH * 0.30);
        latticeGeos.push(
          box(winW + 0.02, 0.012, 0.048, 0, ry, fz),
          box(0.048, 0.012, winW + 0.02, fz, ry, 0),
        );
      }
    }

    // Multi-tier blue-green DouGong bracket clusters + projecting under-eave rafters
    const dgR = halfCol + 0.04;
    const dgCount = Math.max(6, 12 - si * 2);
    dougongClusterCount += dgCount * 4;
    for (const s of [-1, 1]) {
      dougongGeos.push(
        box(st.colW + 0.12, 0.068, 0.095, 0, yTop - 0.042, s * dgR),
        box(0.095, 0.068, st.colW + 0.12, s * dgR, yTop - 0.042, 0),
      );
      for (let b = 0; b < dgCount; b++) {
        const off = THREE.MathUtils.lerp(-halfCol + 0.08, halfCol - 0.08, b / (dgCount - 1));
        dougongGeos.push(
          box(0.048, 0.044, 0.115, off, yTop - 0.025, s * (dgR + 0.04)),
          box(0.115, 0.044, 0.048, s * (dgR + 0.04), yTop - 0.025, off),
        );
      }
      // Second, half-step tier of brackets gives the proper stacked bracket-set profile.
      for (let b = 0; b < dgCount - 1; b++) {
        const off = THREE.MathUtils.lerp(-halfCol + 0.08, halfCol - 0.08, (b + 0.5) / (dgCount - 1));
        dougongGeos.push(
          box(0.034, 0.03, 0.14, off, yTop - 0.07, s * (dgR + 0.02)),
          box(0.14, 0.03, 0.034, s * (dgR + 0.02), yTop - 0.07, off),
        );
      }
    }

    // Painted frieze (彩画): jade panels framed by blue-green bands under every eave.
    const bandY = yTop - 0.118;
    const friezeR = halfCol + 0.03;
    const panelGap = 0.025;
    const panelW = (st.colW - 0.22 - panelGap * 2) / 3;
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      friezeBorderGeos.push(
        box(st.colW - 0.06, 0.064, 0.016, 0, bandY, friezeR).rotateY(ang),
        box(st.colW - 0.06, 0.012, 0.022, 0, bandY + 0.038, friezeR).rotateY(ang),
        box(st.colW - 0.06, 0.012, 0.022, 0, bandY - 0.038, friezeR).rotateY(ang),
      );
      for (let p = -1; p <= 1; p++) {
        friezeGeos.push(
          box(panelW, 0.038, 0.024, p * (panelW + panelGap), bandY, friezeR + 0.005).rotateY(ang),
        );
        // little gilded cloud stud at the middle of each painted panel
        plaqueFrameGeos.push(
          box(panelW * 0.2, 0.012, 0.008, p * (panelW + panelGap), bandY, friezeR + 0.02).rotateY(ang),
        );
      }
    }

    // Plaques on the top-tier (楼匾) and ground-tier entrance pavilions only.
    const addPlaqueForTier = si === 0 || si === 4;

    const eaveY0 = yTop + 0.02;
    const nextCoreW = isTop ? 0.08 : stories[si + 1].coreW + 0.06;
    const eaveY1 = isTop ? FINIAL_BASE_Y : eaveY0 + st.roofH;
    const sag = isTop ? 0.085 : 0.045;
    const lift = isTop ? 0.18 : 0.14;

    roofGeos.push(squareConcaveRoof(st.eaveW, nextCoreW, eaveY0, eaveY1, sag, lift));

    // Radial golden roof tile ribs (筒瓦) and green glazed eave tile ends (瓦当)
    const ribN = Math.max(8, Math.round(st.eaveW * 4.7));
    for (let side = 0; side < 4; side++) {
      const roofPoint = (u: number, v: number, offset: number) => {
        const [x, y, z] = evalSquareRoofPt(st.eaveW, nextCoreW, eaveY0, eaveY1, sag, lift, side, u, v);
        return new THREE.Vector3(x, y + offset, z);
      };
      for (let r = 1; r < ribN; r++) {
        const u = (r / ribN) * 2 - 1;
        const course = Array.from({ length: 9 }, (_, i) => roofPoint(u, i * 0.12, 0.005));
        tileRibGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(course), 14, 0.009, 4));
        const eave = course[0];
        eaveTileEndGeos.push(box(0.022, 0.022, 0.022, eave.x, eave.y, eave.z));
      }

      // 檐椽：每层 4 × 128 = 512 根（《黄鹤楼志》1983 年“每层翼角下椽子 500 多根”）。
      // 不与筒瓦肋共用数量：筒瓦肋/瓦当仍为既有的 248 根，避免改变已核计数。
      for (let r = 0; r < RAFTERS_PER_SIDE; r++) {
        const u = -1 + (r + 0.5) * (2 / RAFTERS_PER_SIDE);
        const underEave = roofPoint(u, 0.008, -0.028);
        const underRoof = roofPoint(u, 0.26, -0.048);
        rafterGeos.push(bar(underEave.toArray(), underRoof.toArray(), 0.011, 0.014));
        // Short yellow eaves-block bears against the tile shell and the rafter
        // top; it stays below the shell, so no rafter pokes through the tiles.
        roofGeos.push(box(.014, .040, .014, underEave.x, underEave.y + .0075, underEave.z));
      }

      // Each facet owns its first corner, keeping the ridge on the curved hip.
      const hip = Array.from({ length: 13 }, (_, i) => roofPoint(-1, i / 12, 0.014));
      ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 20, 0.022, 6));
      for (let b = 0; b < 4; b++) {
        const p = roofPoint(-1, 0.05 + b * 0.064, 0.035);
        ridgeGeos.push(box(0.021, 0.030, 0.021, p.x, p.y, p.z));
      }
      // Main hip corner → fish-tail, dragon head, bronze bell.
      const corner = evalSquareRoofPt(st.eaveW, nextCoreW, eaveY0, eaveY1, sag, lift, side, -1, 0);
      addCornerFinish(si, corner[0], corner[1], corner[2]);
    }

    // Projecting cross-axial gable wings (抱厦) at every storey, all four sides.
    {
      const gableW = st.coreW * (isTop ? 0.5 : 0.48);
      const gableD = 0.42 - si * 0.02 + (isTop ? 0.04 : 0);
      const dist = halfCol + gableD * 0.34;
      for (let side = 0; side < 4; side++) {
        const ang = (side * Math.PI) / 2;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const gX = Math.sin(ang) * dist;
        const gZ = Math.cos(ang) * dist;
        const gTopY = eaveY0 + st.roofH * (isTop ? 0.66 : 0.78);
        const gY0 = eaveY0 - 0.04;
        roofGeos.push(projectingGableRoof(gableW, gableD, gY0, gTopY, gX, gZ, ang));
        gableRoofCount += 1;

        // solid painted triangular gable (山花) with red bargeboards
        const toWorld = (lx: number, ly: number, lz: number): Point => [
          gX + lx * c + lz * s,
          ly,
          gZ - lx * s + lz * c,
        ];
        const faceZ = gableD * 0.78;
        const halfBase = gableW * 0.42;
        const triangle = new THREE.Shape();
        triangle.moveTo(-halfBase, gY0 + 0.045);
        triangle.lineTo(halfBase, gY0 + 0.045);
        triangle.lineTo(0, gTopY - 0.02);
        triangle.closePath();
        const triGeo = new THREE.ShapeGeometry(triangle);
        triGeo.translate(0, 0, faceZ);
        triGeo.rotateY(ang);
        triGeo.translate(gX, 0, gZ);
        gableWallGeos.push(triGeo);
        const bargeZ = gableD * 0.86;
        const apex: Point = [gX + bargeZ * s, gTopY + 0.018, gZ + bargeZ * c];
        for (const sg of [-1, 1]) {
          const tip: Point = toWorld(sg * gableW * 0.54, gY0 + 0.1, bargeZ);
          const mid: Point = toWorld(sg * gableW * 0.4, gY0 + 0.1 + (gTopY - gY0 - 0.1) * 0.5, bargeZ);
          gableWallGeos.push(bar(apex, mid, 0.03, 0.036), bar(mid, tip, 0.028, 0.032));
        }

        // ridge beam
        const rIn: Point = [Math.sin(ang) * (dist - gableD * 0.5), gTopY, Math.cos(ang) * (dist - gableD * 0.5)];
        const rOut: Point = [Math.sin(ang) * (dist + gableD * 0.5), gTopY + 0.014, Math.cos(ang) * (dist + gableD * 0.5)];
        ridgeGeos.push(bar(rIn, rOut, 0.036, 0.042));

        // gold fish/teardrop pendant (悬鱼) under the gable apex
        const frontTipX = Math.sin(ang) * (dist + gableD * 0.48);
        const frontTipZ = Math.cos(ang) * (dist + gableD * 0.48);
        pendantGeos.push(
          lathe(
            [[0.004, 0], [0.02, 0.018], [0.013, 0.042], [0.022, 0.062], [0.006, 0.084]],
            frontTipX,
            gTopY - 0.087,
            frontTipZ,
            6,
          ),
        );

        // outer gable corners (2 per gable) → fish tail, dragon head, bronze bell
        for (const sx of [-1, 1]) {
          const lx = sx * (gableW / 2) * 1.04;
          const lz = gableD / 2;
          addCornerFinish(si, gX + lx * c + lz * s, gY0 + 0.085, gZ - lx * s + lz * c);
        }

        // top-tier (楼匾) and ground-tier entrance plaques, 4 each
        if (addPlaqueForTier) {
          // A03 只给西面（side 0）底层匾 3.5×1.5 m；另三面未逐面给数，保留旧示意尺寸。
          const isWestGround = !isTop && side === 0;
          const w = isTop ? 0.55 : isWestGround ? 0.35 : 0.5;
          const h = isTop ? 0.27 : isWestGround ? 0.15 : w * (2.7 / 5.5);
          const text = isTop ? TOP_INSCRIPTIONS[side] : GROUND_INSCRIPTIONS[side];
          // the board must sit in front of the recessed 山花 face (at z = 0.78 * gableD)
          const zLocal = dist + gableD * 0.8 + 0.02;
          plaqueEntries.push({
            side,
            ang,
            x: Math.sin(ang) * zLocal,
            y: gTopY - h * 0.5 - 0.06,
            z: Math.cos(ang) * zLocal,
            w,
            h,
            tier: si + 1,
            text,
          });
        }
      }

      if (si <= 1) {
        const subY0 = st.y0 + st.h * 0.64;
        roofGeos.push(squareConcaveRoof(st.colW * 0.92, st.coreW - 0.015, subY0, subY0 + 0.13, 0.024, 0.058));
      }
    }
  }

  // All twelve upturned corners per storey must be accounted for (20 main + 40 gable).
  const mainCornerTotal = 5 * 4;
  const gableCornerTotal = gableRoofCount * 2;
  if (mainCornerTotal + gableCornerTotal !== 60 || cornerCounts.some((n) => n !== 12)) {
    throw new Error(`Yellow Crane Tower corner count drifted: ${JSON.stringify(cornerCounts)}`);
  }

  // shade the shallow recess behind the gallery with a dark red painted wall
  add('c03-red-lacquer-facade-walls', wallGeos, facadeRed, 'facade', [0, 0.25, 0]);
  const facadeColumnCount = colGeos.length;
  const colMesh = add('c04-vermilion-gallery-columns', colGeos, vermilion, 'structure', [0, 0.38, 0]);
  if (colMesh) {
    colMesh.userData = {
      facadeColumnCount,
      tiers: stories.map((_, i) => ({
        tier: i + 1,
        colAxisWidthM: COLUMN_AXES_M[i],
        galleryDepthM: GALLERY_DEPTHS_M[i],
      })),
      floorLevelsM: FLOOR_LEVELS_M,
    };
  }
  add('c04-column-marble-bases', colBaseGeos, marblePodium, 'structure', [0, 0.34, 0]);
  add('c04-perimeter-balconies', balconyGeos, concreteRail, 'facade', [0, 0.42, 0]);
  add('c04-carved-meander-balustrade-frets', railPatternGeos, concreteRail, 'facade', [0, 0.42, 0]);
  const dougongMesh = add(
    'c05-painted-dougong-eaves',
    dougongGeos,
    dougongBlue,
    'facade',
    [0, 0.60, 0],
    'accent',
  );
  if (dougongMesh) {
    dougongMesh.userData = {
      tiers: 5,
      sidesPerTier: 4,
      bracketClusterCount: dougongClusterCount,
      bracketTiers: 2,
    };
  }
  const quetiMesh = add('c05-carved-queti-column-brackets', quetiGeos, vermilion, 'facade', [0, 0.60, 0]);
  if (quetiMesh) {
    quetiMesh.userData = { columnHeadBracketCount: facadeColumnCount };
  }
  const friezeMesh = add('c05-painted-frieze-bands', friezeGeos, paintedJade, 'facade', [0, 0.58, 0]);
  if (friezeMesh) {
    friezeMesh.userData = { tierCount: 5, sidesPerTier: 4, panelsPerSide: 3, panelCount: 60 };
  }
  add('c05-painted-frieze-green-borders', friezeBorderGeos, dougongBlue, 'facade', [0, 0.58, 0], 'accent');
  add('c05-gable-triangles-and-bargeboards', gableWallGeos, vermilion, 'facade', [0, 0.66, 0]);
  add('c05-gilt-xuanyu-pendants', pendantGeos, gourdGold, 'facade', [0, 0.68, 0], 'accent');
  const rafterMesh = add('c05-eave-rafters', rafterGeos, vermilion, 'facade', [0, 0.62, 0]);
  if (rafterMesh) {
    rafterMesh.userData = {
      raftersPerSide: RAFTERS_PER_SIDE,
      raftersPerTier: RAFTERS_PER_SIDE * 4,
      rafterTotal: RAFTERS_PER_SIDE * 4 * stories.length,
    };
  }
  add('c05-lattice-window-muntins', latticeGeos, steelLattice, 'facade', [0, 0.30, 0]);
  add('c05-lattice-gallery-windows', windowGeos, darkWindow, 'facade', [0, 0.28, 0], 'glazing');

  // Plaques: lacquer boards + gilt frames (geometry exists in Node; lettering texture in browser).
  for (const p of plaqueEntries) {
    const localBox = (w: number, h: number, d: number, lx: number, ly: number, lz: number) =>
      box(w, h, d, lx, ly, lz).rotateY(p.ang).translate(p.x, 0, p.z);
    plaqueBoardGeos.push(localBox(p.w, p.h, 0.028, 0, p.y, 0));
    // four gold frame members
    const fw = 0.018;
    plaqueFrameGeos.push(
      localBox(p.w + 0.036, fw, 0.034, 0, p.y + p.h / 2 + fw / 2, 0),
      localBox(p.w + 0.036, fw, 0.034, 0, p.y - p.h / 2 - fw / 2, 0),
      localBox(fw, p.h + 0.01, 0.034, -(p.w / 2 + fw / 2), p.y, 0),
      localBox(fw, p.h + 0.01, 0.034, p.w / 2 + fw / 2, p.y, 0),
    );
  }
  const plaqueMesh = add(
    'c10-eight-lacquer-imperial-plaques',
    plaqueBoardGeos,
    plaqueLacquer,
    'facade',
    [0, 0.68, 0],
    'dark',
  );
  if (plaqueMesh) {
    plaqueMesh.userData = {
      plaqueCount: 8,
      topPlaques: TOP_INSCRIPTIONS,
      groundPlaques: GROUND_INSCRIPTIONS,
      topTier: 5,
      groundTier: 1,
      sides: SIDE_NAMES,
      topPlaqueSizeM: [5.5, 2.7],
      groundWestPlaqueSizeM: [3.5, 1.5],
      inscriptionsAtTier3: false,
    };
  }
  add('c10-gilt-plaque-frames', plaqueFrameGeos, gourdGold, 'facade', [0, 0.68, 0], 'accent');

  // Browser-only raised gold lettering (a CanvasTexture; Node tests keep pure PBR geometry).
  if (typeof document !== 'undefined') {
    for (const p of plaqueEntries) {
      const canvas = document.createElement('canvas');
      canvas.width = 384;
      canvas.height = 192;
      const ink = canvas.getContext('2d');
      if (!ink) continue;
      ink.clearRect(0, 0, canvas.width, canvas.height);
      ink.fillStyle = '#e9c66c';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      const chars = [...p.text];
      ink.font = `bold ${chars.length === 3 ? 104 : 88}px KaiTi, STKaiti, SimSun, serif`;
      const step = canvas.width / (chars.length + 1);
      chars.forEach((ch, i) => ink.fillText(ch, step * (i + 1), canvas.height / 2));
      ink.fillStyle = '#9e2b20';
      ink.fillRect(18, 148, 20, 24);
      const map = ctx.texture(new THREE.CanvasTexture(canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      const letters = new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      const plate = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(p.w * 0.88, p.h * 0.84)), ctx.mat(letters), {
        pos: [p.x + Math.sin(p.ang) * 0.024, p.y, p.z + Math.cos(p.ang) * 0.024],
        rot: [0, p.ang, 0],
        layer: 'facade',
        explode: [0, 0.68, 0],
        maquetteRole: 'accent',
      });
      plate.name = `yellow-crane-tower:c10-plaque-lettering-${SIDE_NAMES[p.side]}-${p.tier}`;
      plate.userData = { inscription: p.text, side: SIDE_NAMES[p.side], tier: p.tier };
    }
  }

  const roofMesh = add('c06-flying-yellow-roofs', roofGeos, yellowTile, 'crown', [0, 1.05, 0]);
  if (roofMesh) {
    roofMesh.userData = {
      tierCount: 5,
      gableRoofCount,
      gableRoofsPerTier: 4,
      topRoof: '相轮攒尖顶 + 四面歇山骑楼',
    };
  }
  add('c06-glazed-tile-ribs', tileRibGeos, yellowTile, 'crown', [0, 1.07, 0]);
  const wadangMesh = add(
    'c06-green-glazed-wadang-eave-ends',
    eaveTileEndGeos,
    jadeGlaze,
    'crown',
    [0, 1.07, 0],
    'accent',
  );
  if (wadangMesh) {
    wadangMesh.userData = { eaveTileEndCount: eaveTileEndGeos.length, glaze: 'jade green' };
  }
  add('c07-upturned-hip-and-gable-ridges', ridgeGeos, ridgeGold, 'crown', [0, 1.15, 0]);

  for (let si = 0; si < stories.length; si++) {
    const tipMesh = add(
      `c09-golden-fishtail-corners-${si + 1}`,
      cornerTipGeos[si],
      ridgeGold,
      'crown',
      [0, 1.16, 0],
      'accent',
    );
    if (tipMesh) {
      tipMesh.userData = {
        tier: si + 1,
        upturnedCornerCount: cornerCounts[si],
        fishtailCount: cornerCounts[si],
        dragonHeadCount: cornerCounts[si],
      };
    }
    const bellMesh = add(
      `c09-bronze-eave-bells-${si + 1}`,
      eaveBellGeos[si],
      bronze,
      'crown',
      [0, 1.14, 0],
      'accent',
    );
    if (bellMesh) {
      bellMesh.userData = {
        tier: si + 1,
        bellCount: cornerCounts[si],
        bellHeightM: 0.33,
        bellDiameterM: 0.22,
        windLeaves: 4,
      };
    }
  }

  // ── 3. Yellow-glazed gourd finial with lotus-leaf base and schematic steel armature ──
  // A04/A07：成品高 5 m、底径 4.4 m、中部最大直径 2 m，外为黄色琉璃板壳、内用钢架。
  // 5.0 m 已到实测 bbox；旧 5.2 m 元数据与鎏金铜旧断言在本轮同步清理。
  const finialGeos: Batch = [];
  const finialProfile: Plan[] = [
    [0.215, 0.0],
    [0.22, 0.016],
    [0.205, 0.034],
    [0.17, 0.052],
    [0.128, 0.074],
    [0.1, 0.098],
    [0.094, 0.12],
    [0.1, 0.15],
    [0.092, 0.18],
    [0.068, 0.205],
    [0.052, 0.228],
    [0.06, 0.25],
    [0.078, 0.275],
    [0.09, 0.3],
    [0.081, 0.325],
    [0.06, 0.348],
    [0.044, 0.372],
    [0.033, 0.4],
    [0.027, 0.43],
    [0.023, 0.46],
    [0.016, 0.485],
    [0.01, 0.5],
  ];
  finialGeos.push(lathe(finialProfile, 0, FINIAL_BASE_Y, 0, 22));
  finialGeos.push(sphere(0.058, 0, FINIAL_BASE_Y + 0.34, 0, 12, 10));
  // twelve lotus-leaf petals flaring at the base ("基座为荷叶边式样")
  for (let p = 0; p < 12; p++) {
    const a = (p / 12) * Math.PI * 2;
    finialGeos.push(
      new THREE.SphereGeometry(1, 7, 4)
        .scale(0.034, 0.014, 0.024)
        .rotateY(a)
        .translate(Math.cos(a) * 0.182, FINIAL_BASE_Y + 0.012, -Math.sin(a) * 0.182),
    );
  }
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    finialGeos.push(sphere(0.024, Math.cos(a) * 0.19, FINIAL_BASE_Y + 0.05, Math.sin(a) * 0.19, 6, 5));
  }
  // 琉璃板壳的经向分缝（A04/A07：由黄色琉璃板拼装并包覆内部钢架）。
  for (let s = 0; s < 16; s++) {
    const a = (s / 16) * Math.PI * 2;
    const seamCourse = finialProfile.map(
      ([r, h]) =>
        new THREE.Vector3(Math.cos(a) * (r + 0.0024), FINIAL_BASE_Y + h, -Math.sin(a) * (r + 0.0024)),
    );
    finialGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamCourse), 28, 0.0024, 4));
  }
  const finialMesh = add(
    'c08-gilded-copper-gourd-finial',
    finialGeos,
    yellowTile,
    'crown',
    [0, 1.65, 0],
    'accent',
  );
  if (finialMesh) {
    finialMesh.userData = {
      finialHeightM: 5.0,
      finialBaseY: FINIAL_BASE_Y,
      lotusPetals: 12,
      shellMaterial: 'yellow glazed ceramic',
      frameMaterial: 'wroughtIron',
      documentedFinialHeightM: 5.0,
      baseDiameterM: 4.4,
      maxDiameterM: 2.0,
      shellPanelSeams: 16,
      shellPanelSeamsNote: 'schematic only; panel count 200 vs 102 unresolved (:49)',
    };
  }

  // 内钢架示意：原文只记“用钢架支承”，未给杆件数/截面/节点，全部藏于壳内。
  const finialFrameGeos: Batch = [];
  finialFrameGeos.push(cylinder(0.016, 0.016, 0.36, 0, FINIAL_BASE_Y + 0.03, 0, 8));
  // Lower collar shrunk from .105 to .085 (r03): the 22-segment shell at y=4.68u has radius ~.1458u,
  // while the old square-collar corner reached r=.15135u. Every frame vertex must be inside the real shell.
  for (const [hy, half] of [[0.06, 0.08], [0.24, 0.03]] as Array<[number, number]>) {
    const yy = FINIAL_BASE_Y + hy;
    finialFrameGeos.push(
      box(half * 2, 0.008, 0.008, 0, yy, half),
      box(half * 2, 0.008, 0.008, 0, yy, -half),
      box(0.008, 0.008, half * 2, half, yy, 0),
      box(0.008, 0.008, half * 2, -half, yy, 0),
    );
  }
  add('c08-finial-internal-steel-frame', finialFrameGeos, steelLattice, 'crown', [0, 1.65, 0], 'accent');

  // Red spherical aviation obstruction light, 0.8 m diameter, on the very tip.
  const beacon = add(
    'c11-red-aviation-obstruction-beacon',
    [sphere(0.04, 0, TOTAL_H - 0.04, 0, 12, 8)],
    beaconRed,
    'crown',
    [0, 1.65, 0],
    'accent',
  );
  if (beacon) {
    beacon.userData = { diameterM: 0.8, color: 'red aviation obstruction light', tier: 'finial tip' };
  }
}
