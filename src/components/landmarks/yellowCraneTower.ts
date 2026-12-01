import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, lathe, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 31. YELLOW CRANE TOWER · MAIN TOWER (黄鹤楼主楼 · 武汉)
 * 1985 reconstructed main tower on Snake Hill (蛇山), designed by Xiang Xinran (向欣然)
 * referencing the Qing-dynasty Tongzhi-era silhouette:
 * - Total height: 51.4 m (5 stories + ~5.2 m gilded copper gourd finial 宝顶)
 * - Ground square podium footprint: ~30 m × 30 m on wider tiered white marble Sumeru terrace
 *   with carved Wangzhu balustrades, bronze Yellow Crane monument (归鹤) on south forecourt,
 *   openwork vermilion gallery balconies, marble column bases, multi-muntin lattice windows,
 *   "黄鹤楼" golden vertical plaque, multi-tier blue-green DouGong + projecting eave rafters,
 *   16 projecting axial gable wings (抱厦) with carved bargeboards/pendants (悬鱼),
 *   radial yellow glazed tile ribs, Wadang eave trim & 72 upturned flying eaves.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Total height = 5.14 world units.
 */
const UNIT = 0.1;
const TOTAL_H = 51.4 * UNIT; // 5.14
const PODIUM_H = 0.56;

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
  const vermilion = stone(ctx, 0xa12622, 0.52, 0.05, 'lacquer');
  const creamWall = stone(ctx, 0xe6dac5, 0.78, 0.02, 'plaster');
  const darkWood = stone(ctx, 0x452218, 0.68, 0.03, 'timber');
  const dougongBlue = stone(ctx, 0x225654, 0.60, 0.06, 'lacquer');
  const yellowTile = stone(ctx, 0xe0a629, 0.26, 0.22, 'glazedCeramic');
  yellowTile.side = THREE.DoubleSide;
  const ridgeGold = stone(ctx, 0xd89b24, 0.28, 0.30, 'gildedMetal');
  const gourdGold = stone(ctx, 0xf0c954, 0.20, 0.82, 'gildedMetal');
  const bronze = stone(ctx, 0x5c4f3b, 0.34, 0.78, 'bronze');
  const darkWindow = stone(ctx, 0x3b2f24, 0.26, 0.14, 'architecturalGlass');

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

  // ── 1. Tiered White Marble Podium, Carved Balustrades, Steps & Forecourt Bronze Cranes ──
  const podiumGeos: Batch = [];
  const marbleGeos: Batch = [];
  const bronzeGeos: Batch = [];

  podiumGeos.push(box(4.5, 0.24, 4.5, 0, 0.12, 0));
  marbleGeos.push(
    box(3.56, 0.06, 3.56, 0, 0.27, 0),
    box(3.44, 0.18, 3.44, 0, 0.39, 0),
    box(3.56, 0.08, 3.56, 0, 0.52, 0),
  );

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
      const dist = 1.72 + t * 0.52;
      const h = THREE.MathUtils.lerp(PODIUM_H, 0.08, t);
      const stepW = side % 2 === 0 ? 0.96 : 0.085;
      const stepD = side % 2 === 0 ? 0.085 : 0.96;
      podiumGeos.push(box(stepW, h, stepD, sin * dist, h / 2, cos * dist));
    }
    for (const sSide of [-0.52, 0.52]) {
      const x0 = sin * 1.72 + cos * sSide;
      const z0 = cos * 1.72 - sin * sSide;
      const x1 = sin * 2.26 + cos * sSide;
      const z1 = cos * 2.26 - sin * sSide;
      marbleGeos.push(
        bar([x0, PODIUM_H + 0.09, z0], [x1, 0.28, z1], 0.06, 0.14),
        box(0.075, 0.22, 0.075, x1, 0.28, z1),
      );
    }
  }

  // Iconic bronze Yellow Crane sculpture ("归鹤") on south forecourt plinth
  const cx = 0;
  const cz = 2.02;
  marbleGeos.push(
    cylinder(0.18, 0.21, 0.12, cx, 0.24, cz, 12),
    cylinder(0.14, 0.16, 0.08, cx, 0.36, cz, 12),
  );
  bronzeGeos.push(
    sphere(0.055, cx, 0.47, cz, 8, 6),
    bar([cx - 0.03, 0.50, cz], [cx - 0.14, 0.62, cz + 0.03], 0.020, 0.014),
    bar([cx + 0.03, 0.50, cz], [cx + 0.14, 0.62, cz + 0.03], 0.020, 0.014),
    bar([cx, 0.51, cz + 0.02], [cx, 0.66, cz + 0.06], 0.014, 0.014),
  );

  add('c01-snake-hill-granite-base', podiumGeos, graniteBase, 'foundation', [0, -0.55, 0]);
  add('c02-white-marble-podium-balustrade', marbleGeos, marblePodium, 'foundation', [0, -0.35, 0]);
  add('c02-forecourt-bronze-crane', bronzeGeos, bronze, 'foundation', [0, -0.25, 0.25], 'accent');

  // ── 2. Five-Story Tower Body with Projecting Axial Pavilions (五层主楼 + 抱厦) ──
  const wallGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const balconyGeos: Batch = [];
  const dougongGeos: Batch = [];
  const rafterGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const roofGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const plaqueGeos: Batch = [];

  const stories = [
    { y0: PODIUM_H, h: 0.78, coreW: 2.38, colW: 2.76, eaveW: 3.38, roofH: 0.30, hasGables: true },
    { y0: PODIUM_H + 0.96, h: 0.66, coreW: 1.98, colW: 2.32, eaveW: 2.94, roofH: 0.28, hasGables: true },
    { y0: PODIUM_H + 1.82, h: 0.58, coreW: 1.62, colW: 1.92, eaveW: 2.52, roofH: 0.26, hasGables: true },
    { y0: PODIUM_H + 2.60, h: 0.52, coreW: 1.28, colW: 1.54, eaveW: 2.10, roofH: 0.24, hasGables: true },
    { y0: PODIUM_H + 3.28, h: 0.44, coreW: 0.96, colW: 1.18, eaveW: 1.72, roofH: 0.52, hasGables: false },
  ];

  for (let si = 0; si < stories.length; si++) {
    const st = stories[si];
    const yTop = st.y0 + st.h;

    wallGeos.push(box(st.coreW, st.h, st.coreW, 0, st.y0 + st.h / 2, 0));

    const halfCol = st.colW / 2;
    const colsPerSide = Math.max(4, 7 - si);
    for (let i = 0; i < colsPerSide; i++) {
      const u = (i / (colsPerSide - 1)) * 2 - 1;
      const pos = u * halfCol;
      colGeos.push(cylinder(0.032, 0.029, st.h, pos, st.y0, halfCol, 8));
      colGeos.push(cylinder(0.032, 0.029, st.h, pos, st.y0, -halfCol, 8));
      colBaseGeos.push(
        cylinder(0.044, 0.038, 0.030, pos, st.y0, halfCol, 8),
        cylinder(0.044, 0.038, 0.030, pos, st.y0, -halfCol, 8),
      );
      if (i > 0 && i < colsPerSide - 1) {
        colGeos.push(cylinder(0.032, 0.029, st.h, halfCol, st.y0, pos, 8));
        colGeos.push(cylinder(0.032, 0.029, st.h, -halfCol, st.y0, pos, 8));
        colBaseGeos.push(
          cylinder(0.044, 0.038, 0.030, halfCol, st.y0, pos, 8),
          cylinder(0.044, 0.038, 0.030, -halfCol, st.y0, pos, 8),
        );
      }
    }

    // Openwork vermilion balcony handrails with vertical balusters
    const bR = halfCol + 0.05;
    const pickets = Math.max(8, 16 - si * 2);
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
    for (const s of [-1, 1]) {
      dougongGeos.push(
        box(st.colW + 0.12, 0.068, 0.095, 0, yTop - 0.042, s * dgR),
        box(0.095, 0.068, st.colW + 0.12, s * dgR, yTop - 0.042, 0),
      );
      for (let b = 0; b < dgCount; b++) {
        const off = THREE.MathUtils.lerp(-halfCol + 0.08, halfCol - 0.08, b / (dgCount - 1));
        dougongGeos.push(
          box(0.048, 0.044, 0.115, off, yTop + 0.005, s * (dgR + 0.04)),
          box(0.115, 0.044, 0.048, s * (dgR + 0.04), yTop + 0.005, off),
        );
      }
      const rafCount = dgCount + 4;
      const eaveOver = (st.eaveW - st.colW) * 0.46;
      for (let r = 0; r < rafCount; r++) {
        const off = THREE.MathUtils.lerp(-st.eaveW * 0.44, st.eaveW * 0.44, r / (rafCount - 1));
        rafterGeos.push(
          box(0.016, 0.018, eaveOver, off, yTop + 0.012, s * (halfCol + eaveOver * 0.45)),
          box(eaveOver, 0.018, 0.016, s * (halfCol + eaveOver * 0.45), yTop + 0.012, off),
        );
      }
    }

    // Iconic golden vertical "黄鹤楼" plaque centered on 3rd-story south/north eaves
    if (si === 2) {
      for (const s of [-1, 1]) {
        plaqueGeos.push(box(0.18, 0.34, 0.04, 0, yTop - 0.14, s * (halfCol + 0.12)));
      }
    }

    const eaveY0 = yTop + 0.02;
    const isTop = si === stories.length - 1;
    const nextCoreW = isTop ? 0.08 : stories[si + 1].coreW + 0.06;
    const eaveY1 = isTop ? TOTAL_H - 0.52 : eaveY0 + st.roofH;
    const sag = isTop ? 0.085 : 0.045;
    const lift = isTop ? 0.15 : 0.125;

    roofGeos.push(squareConcaveRoof(st.eaveW, nextCoreW, eaveY0, eaveY1, sag, lift));

    // Radial golden roof tile ribs (筒瓦) & Wadang eave tile ends
    const ribN = Math.max(8, 16 - si * 2);
    for (let side = 0; side < 4; side++) {
      for (let r = 1; r < ribN; r++) {
        const u = (r / ribN) * 2 - 1;
        const p0 = evalSquareRoofPt(st.eaveW, nextCoreW, eaveY0, eaveY1, sag, lift, side, u, 0.0);
        const pm = evalSquareRoofPt(st.eaveW, nextCoreW, eaveY0, eaveY1, sag, lift, side, u, 0.5);
        const p1 = evalSquareRoofPt(st.eaveW, nextCoreW, eaveY0, eaveY1, sag, lift, side, u, 0.96);
        tileRibGeos.push(
          bar([p0[0], p0[1] + 0.012, p0[2]], [pm[0], pm[1] + 0.012, pm[2]], 0.014, 0.014),
          bar([pm[0], pm[1] + 0.012, pm[2]], [p1[0], p1[1] + 0.012, p1[2]], 0.014, 0.014),
        );
        ridgeGeos.push(box(0.024, 0.024, 0.024, p0[0], p0[1] + 0.008, p0[2]));
      }
    }

    // Corner hip ridges + sculpted ridge beasts (脊兽)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pBot: Point = [sx * (st.eaveW / 2) * 1.055, eaveY0 + lift + 0.006, sz * (st.eaveW / 2) * 1.055];
        const pTop: Point = [sx * (nextCoreW / 2), eaveY1 + 0.02, sz * (nextCoreW / 2)];
        ridgeGeos.push(bar(pBot, pTop, 0.038, 0.046));
        for (let b = 0; b < 4; b++) {
          const f = 0.08 + b * 0.08;
          const bx = THREE.MathUtils.lerp(pBot[0], pTop[0], f);
          const by = THREE.MathUtils.lerp(pBot[1], pTop[1], f) + 0.025;
          const bz = THREE.MathUtils.lerp(pBot[2], pTop[2], f);
          ridgeGeos.push(box(0.022, 0.036, 0.022, bx, by + 0.018, bz));
        }
      }
    }

    // Projecting cross-axial gable wings (抱厦) + carved gable screens & Xuanyu pendants (悬鱼)
    if (st.hasGables) {
      const gableW = st.coreW * 0.46;
      const gableD = 0.42 - si * 0.04;
      const dist = st.colW / 2 + gableD * 0.34;
      for (let side = 0; side < 4; side++) {
        const ang = (side * Math.PI) / 2;
        const gx = Math.sin(ang) * dist;
        const gz = Math.cos(ang) * dist;
        const gTopY = eaveY0 + st.roofH * 0.78;
        roofGeos.push(projectingGableRoof(gableW, gableD, eaveY0 - 0.04, gTopY, gx, gz, ang));

        const rIn: Point = [Math.sin(ang) * (st.coreW / 2), gTopY, Math.cos(ang) * (st.coreW / 2)];
        const rOut: Point = [Math.sin(ang) * (dist + gableD * 0.52), gTopY + 0.02, Math.cos(ang) * (dist + gableD * 0.52)];
        ridgeGeos.push(bar(rIn, rOut, 0.036, 0.042));

        const frontTipX = Math.sin(ang) * (dist + gableD * 0.44);
        const frontTipZ = Math.cos(ang) * (dist + gableD * 0.44);
        plaqueGeos.push(box(0.032, 0.095, 0.032, frontTipX, gTopY - 0.055, frontTipZ));

        const gScreenX = Math.sin(ang) * (dist + gableD * 0.28);
        const gScreenZ = Math.cos(ang) * (dist + gableD * 0.28);
        dougongGeos.push(
          new THREE.BoxGeometry(gableW * 0.68, st.roofH * 0.42, 0.03)
            .rotateY(ang)
            .translate(gScreenX, eaveY0 + st.roofH * 0.26, gScreenZ),
        );
      }

      if (si <= 1) {
        const subY0 = st.y0 + st.h * 0.58;
        roofGeos.push(squareConcaveRoof(st.eaveW * 0.92, st.coreW + 0.08, subY0, subY0 + 0.16, 0.024, 0.075));
      }
    }
  }

  // ── 3. Gilded Copper Gourd Finial (鎏金铜葫芦宝顶, ~5.2 m to TOTAL_H = 5.14) ──
  const finialGeos: Batch = [];
  const finialBaseY = TOTAL_H - 0.52;
  const finialH = TOTAL_H - finialBaseY;
  const finialProfile: Plan[] = [
    [0.15, 0.0],
    [0.18, 0.045],
    [0.10, 0.10],
    [0.145, 0.185],
    [0.062, 0.265],
    [0.102, 0.345],
    [0.036, 0.435],
    [0.008, finialH],
  ];
  finialGeos.push(lathe(finialProfile, 0, finialBaseY, 0, 22));
  finialGeos.push(sphere(0.058, 0, finialBaseY + 0.34, 0, 12, 10));
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    finialGeos.push(sphere(0.028, Math.cos(a) * 0.145, finialBaseY + 0.05, Math.sin(a) * 0.145, 6, 5));
  }

  add('c03-five-story-plaster-walls', wallGeos, creamWall, 'facade', [0, 0.25, 0]);
  add('c04-vermilion-gallery-columns', colGeos, vermilion, 'structure', [0, 0.38, 0]);
  add('c04-column-marble-bases', colBaseGeos, marblePodium, 'structure', [0, 0.34, 0]);
  add('c04-perimeter-balconies', balconyGeos, vermilion, 'facade', [0, 0.42, 0]);
  add('c05-painted-dougong-eaves', dougongGeos, dougongBlue, 'facade', [0, 0.60, 0], 'accent');
  add('c05-eave-rafters', rafterGeos, vermilion, 'facade', [0, 0.62, 0]);
  add('c05-lattice-window-muntins', latticeGeos, darkWood, 'facade', [0, 0.30, 0]);
  add('c05-golden-plaque-and-xuanyu', plaqueGeos, gourdGold, 'facade', [0, 0.68, 0], 'accent');
  ctx.registerNightGlow(darkWindow, 0xffd28a, 1.05, 0.06);
  add('c05-lattice-gallery-windows', windowGeos, darkWindow, 'facade', [0, 0.28, 0], 'glazing');

  add('c06-seventy-two-flying-yellow-roofs', roofGeos, yellowTile, 'crown', [0, 1.05, 0]);
  add('c06-glazed-tile-ribs', tileRibGeos, yellowTile, 'crown', [0, 1.07, 0]);
  add('c07-upturned-hip-and-gable-ridges', ridgeGeos, ridgeGold, 'crown', [0, 1.15, 0]);
  add('c08-gilded-copper-gourd-finial', finialGeos, gourdGold, 'crown', [0, 1.65, 0], 'accent');
}
