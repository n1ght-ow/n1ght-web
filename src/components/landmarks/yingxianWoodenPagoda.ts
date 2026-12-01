import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, lathe, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 30. YINGXIAN WOODEN PAGODA · SAKYAMUNI PAGODA OF FOGONG TEMPLE (应县木塔 / 佛宫寺释迦塔)
 * Built 1056 AD (Liao Dynasty). Authoritative Chinese Heritage & 2020 deformation survey data:
 * - Total height: 67.31 m (stone/brick 2-tier base ~4.4 m + timber tower 51.1 m + iron spire ~11.8 m)
 * - Ground octagonal diameter: 30.27 m (outer veranda/side corridor 副阶周匝)
 * - 5 visible exterior stories (五层明层) with 6 eaves (ground double-eave gallery) + 4 concealed
 *   structural mezzanine stories (四层暗层), monumental multi-tier Liao DouGong with slanted Xia-ang (下昂),
 *   projecting radial rafters, checkered Pingzuo wooden balustrades (勾片栏杆), cardinal lattice doors
 *   (隔扇门) & ordinal straight-mullion windows (直棂窗), historic plaques (释迦塔), tile ribs & ridge beasts,
 *   and 7-ring iron Tasha spire with 8 corner tension chains.
 * - Historically documented slight northeast tilt starting at the 2nd story.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Total height = 6.731 world units.
 */
const UNIT = 0.1;
const TOTAL_H = 67.31 * UNIT; // 6.731
const BASE_DIA = 30.27 * UNIT; // 3.027

type Batch = THREE.BufferGeometry[];

function octPlanAt(radius: number, cx: number, cz: number, rotation = Math.PI / 8): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rotation + (i / 8) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]);
  }
  return pts;
}

function evalPagodaRoofPt(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  cx: number,
  cz: number,
  sag: number,
  cornerLift: number,
  side: number,
  u: number,
  v: number,
): Point {
  const rot = Math.PI / 8;
  const a0 = rot + (side / 8) * Math.PI * 2;
  const a1 = rot + ((side + 1) / 8) * Math.PI * 2;
  const edgeDist = Math.abs(u * 2 - 1);
  const r = THREE.MathUtils.lerp(bottomR, topR, v);
  const cornerFactor = Math.pow(edgeDist, 2.6) * Math.pow(1 - v, 2.2);
  const flare = 1 + 0.042 * cornerFactor;
  const x = cx + THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * r * flare;
  const z = cz + THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * r * flare;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.32) -
    sag * Math.sin(v * Math.PI) * (1 - 0.25 * v) +
    cornerLift * cornerFactor;
  return [x, y, z];
}

function octagonalPagodaEave(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  cx: number,
  cz: number,
  sag: number,
  cornerLift: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uSteps = 7;
  const vSteps = 7;

  for (let side = 0; side < 8; side++) {
    const baseVertex = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        positions.push(...evalPagodaRoofPt(bottomR, topR, y0, y1, cx, cz, sag, cornerLift, side, u, v));
      }
    }

    const stride = vSteps + 1;
    for (let iu = 0; iu < uSteps; iu++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const i0 = baseVertex + iu * stride + iv;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildYingxianWoodenPagoda(ctx: ArchitectureBuilderContext) {
  const stonePlinth = stone(ctx, 0x9b9286, 0.84, 0.02, 'sandstone');
  const agedBrick = stone(ctx, 0x7b756d, 0.88, 0.02, 'masonry');
  const agedTimber = stone(ctx, 0x6f3526, 0.70, 0.04, 'timber');
  const darkWood = stone(ctx, 0x3f2419, 0.76, 0.03, 'timber');
  const plasterWall = stone(ctx, 0xcabaa5, 0.82, 0.02, 'plaster');
  const greyTile = stone(ctx, 0x54595e, 0.64, 0.08, 'masonry');
  greyTile.side = THREE.DoubleSide;
  const ridgeStone = stone(ctx, 0x82807a, 0.70, 0.06, 'sandstone');
  const ironSpire = stone(ctx, 0x3b3d40, 0.40, 0.80, 'wroughtIron');
  const plaqueGold = stone(ctx, 0xd8ad4c, 0.28, 0.72, 'gildedMetal');
  const lanternGlow = stone(ctx, 0x483828, 0.30, 0.10, 'architecturalGlass');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `yingxian-wooden-pagoda:${name}`;
    return mesh;
  };

  // Documented subtle historical northeast tilt from 2nd story upward
  const driftAt = (storyIdx: number): [number, number] => {
    if (storyIdx <= 0) return [0, 0];
    const t = Math.min(1, storyIdx / 4);
    return [0.052 * Math.pow(t, 1.1), -0.036 * Math.pow(t, 1.1)];
  };

  // ── 1. Two-Tier Stone & Brick Plinth (台基, 4.4 m) with Sumeru mouldings & stair cheeks ──
  const plinthGeos: Batch = [];
  const stairGeos: Batch = [];
  // Lower square stone terrace (2.2 m) with stepped coping rim
  plinthGeos.push(
    box(3.92, 0.05, 3.92, 0, 0.025, 0),
    box(3.82, 0.13, 3.82, 0, 0.115, 0),
    box(3.88, 0.045, 3.88, 0, 0.20, 0),
  );
  // Upper octagonal Sumeru podium (2.2 m) with recessed waist & projecting coping
  plinthGeos.push(
    footprint(octPlanAt(1.78, 0, 0), 0.22, 0.055),
    footprint(octPlanAt(1.71, 0, 0), 0.275, 0.11),
    footprint(octPlanAt(1.76, 0, 0), 0.385, 0.055),
  );
  // South & North ceremonial stone approach ramps (月台与踏道) with stepped stone cheek balustrades
  plinthGeos.push(
    box(1.44, 0.42, 0.85, 0, 0.21, 1.98),
    box(1.48, 0.04, 0.89, 0, 0.425, 1.98),
  );
  for (let s = 0; s < 10; s++) {
    const t = s / 10;
    const h = THREE.MathUtils.lerp(0.05, 0.42, t);
    stairGeos.push(
      box(0.84, h, 0.08, 0, h / 2, 2.76 - t * 0.42),
      box(0.76, h, 0.08, 0, h / 2, -2.36 + t * 0.42),
    );
  }
  for (const sx of [-1, 1]) {
    plinthGeos.push(
      bar([sx * 0.46, 0.08, 2.78], [sx * 0.46, 0.46, 2.34], 0.065, 0.11),
      box(0.075, 0.16, 0.075, sx * 0.46, 0.08, 2.80),
      bar([sx * 0.42, 0.08, -2.38], [sx * 0.42, 0.46, -1.96], 0.065, 0.11),
    );
  }

  add('c01-two-tier-stone-plinth', plinthGeos, stonePlinth, 'foundation', [0, -0.55, 0]);
  add('c02-axial-approach-stairs', stairGeos, agedBrick, 'foundation', [0, -0.35, 0.35]);

  // ── 2. Five Visible Timber Stories + 6 Eaves + 4 Concealed Mezzanine Tiers ──
  const wallGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const dougongGeos: Batch = [];
  const rafterGeos: Batch = [];
  const balconyGeos: Batch = [];
  const roofGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const plaqueGeos: Batch = [];

  const yStart = 0.44;
  const storyDefs = [
    { y0: yStart, visH: 0.72, wallR: 1.24, colR: 1.48, eaveR: 1.82, mezH: 0.34, hasSubEave: true },
    { y0: yStart + 1.18, visH: 0.62, wallR: 1.14, colR: 1.26, eaveR: 1.66, mezH: 0.28, hasSubEave: false },
    { y0: yStart + 2.18, visH: 0.56, wallR: 1.03, colR: 1.14, eaveR: 1.52, mezH: 0.26, hasSubEave: false },
    { y0: yStart + 3.10, visH: 0.52, wallR: 0.93, colR: 1.03, eaveR: 1.38, mezH: 0.24, hasSubEave: false },
    { y0: yStart + 3.96, visH: 0.48, wallR: 0.84, colR: 0.93, eaveR: 1.26, mezH: 0.0, hasSubEave: false },
  ];

  const rot = Math.PI / 8;

  const addEaveDetail = (
    botR: number,
    topR: number,
    y0: number,
    y1: number,
    dx: number,
    dz: number,
    sag: number,
    lift: number,
    rafterInR: number,
    rafterY: number,
  ) => {
    for (let side = 0; side < 8; side++) {
      const a0 = rot + (side / 8) * Math.PI * 2;
      const a1 = rot + ((side + 1) / 8) * Math.PI * 2;
      // Curved clay tile ribs (瓦垄), Wadang eave tile ends (瓦当), and radial rafters (檐椽)
      const ribs = 6;
      for (let k = 1; k < ribs; k++) {
        const u = k / ribs;
        const p0 = evalPagodaRoofPt(botR, topR, y0, y1, dx, dz, sag, lift, side, u, 0.0);
        const pm = evalPagodaRoofPt(botR, topR, y0, y1, dx, dz, sag, lift, side, u, 0.5);
        const p1 = evalPagodaRoofPt(botR, topR, y0, y1, dx, dz, sag, lift, side, u, 0.96);
        tileRibGeos.push(
          bar([p0[0], p0[1] + 0.011, p0[2]], [pm[0], pm[1] + 0.011, pm[2]], 0.013, 0.013),
          bar([pm[0], pm[1] + 0.011, pm[2]], [p1[0], p1[1] + 0.011, p1[2]], 0.013, 0.013),
        );
        ridgeGeos.push(box(0.022, 0.022, 0.022, p0[0], p0[1] + 0.008, p0[2]));

        const rxIn = dx + THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * rafterInR;
        const rzIn = dz + THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * rafterInR;
        rafterGeos.push(bar([rxIn, rafterY, rzIn], [p0[0] * 0.96 + dx * 0.04, p0[1] - 0.016, p0[2] * 0.96 + dz * 0.04], 0.014, 0.016));
      }
      // Corner upturned ridge beasts (吻兽)
      for (let b = 0; b < 3; b++) {
        const f = 0.08 + b * 0.08;
        const r = THREE.MathUtils.lerp(botR * 1.03, topR, f);
        const by = THREE.MathUtils.lerp(y0 + lift + 0.02, y1 + 0.02, f) + 0.022;
        ridgeGeos.push(box(0.020, 0.032, 0.020, dx + Math.cos(a0) * r, by + 0.016, dz + Math.sin(a0) * r));
      }
    }
  };

  for (let si = 0; si < storyDefs.length; si++) {
    const st = storyDefs[si];
    const [dx, dz] = driftAt(si);
    const yTop = st.y0 + st.visH;

    wallGeos.push(footprint(octPlanAt(st.wallR, dx, dz), st.y0, st.visH));

    const colPts = octPlanAt(st.colR, dx, dz);
    for (let i = 0; i < 8; i++) {
      const [cx, cz] = colPts[i];
      const [nx, nz] = colPts[(i + 1) % 8];
      colGeos.push(cylinder(0.036, 0.032, st.visH, cx, st.y0, cz, 8));
      if (si === 0) colBaseGeos.push(cylinder(0.052, 0.045, 0.038, cx, st.y0, cz, 8));

      for (const frac of [1 / 3, 2 / 3]) {
        const ix = THREE.MathUtils.lerp(cx, nx, frac);
        const iz = THREE.MathUtils.lerp(cz, nz, frac);
        colGeos.push(cylinder(0.030, 0.028, st.visH, ix, st.y0, iz, 8));
        if (si === 0) colBaseGeos.push(cylinder(0.044, 0.038, 0.032, ix, st.y0, iz, 8));
      }

      // Cardinal lattice doors (隔扇门) & ordinal straight-bar mullion windows (直棂窗)
      const mx = (cx + nx) * 0.5;
      const mz = (cz + nz) * 0.5;
      const ang = Math.atan2(nz - cz, nx - cx);
      const isCardinal = i % 2 === 0;
      const wLen = Math.hypot(nx - cx, nz - cz) * (isCardinal ? 0.42 : 0.28);
      const wH = st.visH * (isCardinal ? 0.66 : 0.46);
      const winR = st.wallR * 0.945;
      const vx = dx + ((mx - dx) / st.colR) * winR;
      const vz = dz + ((mz - dz) / st.colR) * winR;
      const wy = st.y0 + (isCardinal ? wH * 0.5 + 0.04 : st.visH * 0.46);

      windowGeos.push(
        new THREE.BoxGeometry(wLen, wH, 0.035)
          .rotateY(-ang)
          .translate(vx, wy, vz),
      );
      // Outer door/window surround frame + straight-bar Liao muntins
      latticeGeos.push(
        new THREE.BoxGeometry(wLen + 0.024, 0.018, 0.046).translate(0, wH * 0.5, 0).rotateY(-ang).translate(vx, wy, vz),
        new THREE.BoxGeometry(wLen + 0.024, 0.018, 0.046).translate(0, -wH * 0.5, 0).rotateY(-ang).translate(vx, wy, vz),
      );
      const barCount = isCardinal ? 4 : 3;
      for (let b = 0; b <= barCount; b++) {
        const bx = (b / barCount - 0.5) * wLen;
        latticeGeos.push(
          new THREE.BoxGeometry(0.011, wH, 0.044).translate(bx, 0, 0).rotateY(-ang).translate(vx, wy, vz),
        );
      }
      if (isCardinal) {
        latticeGeos.push(
          new THREE.BoxGeometry(wLen, 0.012, 0.044).translate(0, -wH * 0.14, 0).rotateY(-ang).translate(vx, wy, vz),
          new THREE.BoxGeometry(wLen, 0.012, 0.044).translate(0, wH * 0.24, 0).rotateY(-ang).translate(vx, wy, vz),
        );
      }

      // Monumental Liao-dynasty multi-tier DouGong bracket clusters (柱头铺作 & 补间铺作 with slanted 下昂 beaks)
      dougongGeos.push(
        bar([cx, yTop - 0.055, cz], [nx, yTop - 0.055, nz], 0.068, 0.075),
        bar([cx, yTop + 0.005, cz], [nx, yTop + 0.005, nz], 0.056, 0.032),
      );
      for (let b = 0; b < 6; b++) {
        const f = (b + 0.5) / 6;
        const bx0 = THREE.MathUtils.lerp(cx, nx, f);
        const bz0 = THREE.MathUtils.lerp(cz, nz, f);
        const dirX = (bx0 - dx) / st.colR;
        const dirZ = (bz0 - dz) / st.colR;
        // 3 stepped projecting tiers + downward-slanted Xia-ang (下昂) cantilever beam!
        dougongGeos.push(
          box(0.038, 0.034, 0.055, bx0 + dirX * 0.035, yTop - 0.020, bz0 + dirZ * 0.035),
          box(0.054, 0.034, 0.078, bx0 + dirX * 0.075, yTop + 0.012, bz0 + dirZ * 0.075),
          box(0.072, 0.030, 0.100, bx0 + dirX * 0.115, yTop + 0.040, bz0 + dirZ * 0.115),
          bar(
            [bx0 + dirX * 0.01, yTop + 0.045, bz0 + dirZ * 0.01],
            [bx0 + dirX * 0.155, yTop - 0.015, bz0 + dirZ * 0.155],
            0.018,
            0.022,
          ),
        );
      }

      // Authentic Song/Liao checkered Pingzuo balustrade (勾片栏杆) wrapping stories 2–5
      if (si >= 1) {
        const bPts = octPlanAt(st.colR + 0.13, dx, dz);
        const bp0 = bPts[i];
        const bp1 = bPts[(i + 1) % 8];
        balconyGeos.push(
          bar([bp0[0], st.y0 + 0.145, bp0[1]], [bp1[0], st.y0 + 0.145, bp1[1]], 0.026, 0.024),
          bar([bp0[0], st.y0 + 0.088, bp0[1]], [bp1[0], st.y0 + 0.088, bp1[1]], 0.016, 0.016),
          bar([bp0[0], st.y0 + 0.032, bp0[1]], [bp1[0], st.y0 + 0.032, bp1[1]], 0.024, 0.026),
          box(0.036, 0.185, 0.036, bp0[0], st.y0 + 0.092, bp0[1]),
        );
        // Vertical picket balusters
        for (let p = 1; p <= 5; p++) {
          const f = p / 6;
          balconyGeos.push(
            box(0.012, 0.115, 0.012, THREE.MathUtils.lerp(bp0[0], bp1[0], f), st.y0 + 0.088, THREE.MathUtils.lerp(bp0[1], bp1[1], f)),
          );
        }
        // Pingzuo cantilevered support DouGong brackets below deck
        for (let b = 0; b < 5; b++) {
          const f = (b + 0.5) / 5;
          const bx = THREE.MathUtils.lerp(bp0[0], bp1[0], f);
          const bz = THREE.MathUtils.lerp(bp0[1], bp1[1], f);
          dougongGeos.push(
            box(0.044, 0.056, 0.068, bx, st.y0 - 0.032, bz),
          );
        }
      }
    }

    // Historic imperial inscribed plaques ("释迦塔" on story 1, "峻极神工" on story 3, "天下奇观" on story 5)
    if (si === 0 || si === 2 || si === 4) {
      plaqueGeos.push(
        box(0.24, 0.18, 0.036, dx, yTop - 0.09, dz + st.colR * 0.93 + 0.06),
      );
    }

    // Ground floor lower veranda skirt eave (副阶下檐 — makes 6 eaves total!)
    if (st.hasSubEave) {
      const subY0 = st.y0 + st.visH * 0.56;
      const subY1 = subY0 + 0.20;
      const subR = BASE_DIA * 0.5 + 0.24;
      roofGeos.push(octagonalPagodaEave(subR, st.wallR + 0.08, subY0, subY1, dx, dz, 0.03, 0.06));
      addEaveDetail(subR, st.wallR + 0.08, subY0, subY1, dx, dz, 0.03, 0.06, st.colR, subY0 - 0.01);
      for (let i = 0; i < 8; i++) {
        const a = rot + (i / 8) * Math.PI * 2;
        ridgeGeos.push(
          bar(
            [dx + Math.cos(a) * subR * 1.042, subY0 + 0.065, dz + Math.sin(a) * subR * 1.042],
            [dx + Math.cos(a) * (st.wallR + 0.08), subY1 + 0.015, dz + Math.sin(a) * (st.wallR + 0.08)],
            0.03,
            0.036,
          ),
        );
      }
    }

    const eaveY0 = yTop + 0.05;
    if (si < 4) {
      const nextSt = storyDefs[si + 1];
      const eaveY1 = eaveY0 + 0.26;
      roofGeos.push(octagonalPagodaEave(st.eaveR, nextSt.wallR + 0.04, eaveY0, eaveY1, dx, dz, 0.042, 0.085));
      addEaveDetail(st.eaveR, nextSt.wallR + 0.04, eaveY0, eaveY1, dx, dz, 0.042, 0.085, st.colR, yTop + 0.03);
      for (let i = 0; i < 8; i++) {
        const a = rot + (i / 8) * Math.PI * 2;
        ridgeGeos.push(
          bar(
            [dx + Math.cos(a) * st.eaveR * 1.042, eaveY0 + 0.09, dz + Math.sin(a) * st.eaveR * 1.042],
            [dx + Math.cos(a) * (nextSt.wallR + 0.04), eaveY1 + 0.018, dz + Math.sin(a) * (nextSt.wallR + 0.04)],
            0.034,
            0.04,
          ),
        );
      }

      // Concealed structural mezzanine band (暗层)
      const [ndx, ndz] = driftAt(si + 1);
      const mezY0 = eaveY1 - 0.04;
      const mezH = Math.max(0.14, nextSt.y0 - mezY0);
      balconyGeos.push(footprint(octPlanAt(nextSt.colR + 0.02, (dx + ndx) * 0.5, (dz + ndz) * 0.5), mezY0, mezH));
    } else {
      const apexY = 5.55;
      roofGeos.push(octagonalPagodaEave(st.eaveR, 0.09, eaveY0, apexY, dx, dz, 0.09, 0.11));
      addEaveDetail(st.eaveR, 0.09, eaveY0, apexY, dx, dz, 0.09, 0.11, st.colR, yTop + 0.03);
      for (let i = 0; i < 8; i++) {
        const a = rot + (i / 8) * Math.PI * 2;
        const pBot: Point = [dx + Math.cos(a) * st.eaveR * 1.042, eaveY0 + 0.115, dz + Math.sin(a) * st.eaveR * 1.042];
        const pMid: Point = [dx + Math.cos(a) * st.eaveR * 0.48, THREE.MathUtils.lerp(eaveY0, apexY, 0.48) - 0.045, dz + Math.sin(a) * st.eaveR * 0.48];
        const pTop: Point = [dx + Math.cos(a) * 0.09, apexY + 0.02, dz + Math.sin(a) * 0.09];
        ridgeGeos.push(bar(pBot, pMid, 0.036, 0.044), bar(pMid, pTop, 0.032, 0.04));
      }
    }
  }

  // ── 3. Monumental Iron Spire / Tasha (铁刹, ~11.81 m from 5.55 to 6.731) ──
  const spireGeos: Batch = [];
  const [topDx, topDz] = driftAt(4);
  const spireBaseY = 5.55;
  const spireH = TOTAL_H - spireBaseY; // 1.181
  const spireProfile: Plan[] = [
    [0.20, 0.0],
    [0.25, 0.08], // lotus seat (覆莲)
    [0.14, 0.15],
    [0.20, 0.23], // overturned bowl (覆钵)
    [0.08, 0.31],
    [0.065, 0.80], // central shaft
    [0.105, 0.88], // flame orb (宝珠)
    [0.035, 1.00],
    [0.010, spireH],
  ];
  spireGeos.push(lathe(spireProfile, topDx, spireBaseY, topDz, 18));
  spireGeos.push(sphere(0.068, topDx, spireBaseY + 0.88, topDz, 12, 10));
  // 7 crisp stacked Xianglun iron discs (相轮) along the Tasha shaft + 8 lotus base petals
  for (let rIdx = 0; rIdx < 7; rIdx++) {
    const ry = spireBaseY + 0.34 + rIdx * 0.064;
    const rad = THREE.MathUtils.lerp(0.145, 0.095, rIdx / 6);
    spireGeos.push(cylinder(rad, rad * 0.92, 0.024, topDx, ry, topDz, 16));
  }
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    spireGeos.push(sphere(0.036, topDx + Math.cos(a) * 0.21, spireBaseY + 0.07, topDz + Math.sin(a) * 0.21, 6, 5));
  }

  // 8 iron tension chains (八条铁链) with slight realistic catenary sag anchoring spire crown to roof corners
  const topStory = storyDefs[4];
  const topEaveY = topStory.y0 + topStory.visH + 0.05 + 0.11;
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    const pHigh: Point = [topDx + Math.cos(a) * 0.055, spireBaseY + spireH * 0.72, topDz + Math.sin(a) * 0.055];
    const pLow: Point = [topDx + Math.cos(a) * topStory.eaveR * 0.98, topEaveY, topDz + Math.sin(a) * topStory.eaveR * 0.98];
    const pMid: Point = [
      (pHigh[0] + pLow[0]) * 0.5,
      (pHigh[1] + pLow[1]) * 0.5 - 0.045,
      (pHigh[2] + pLow[2]) * 0.5,
    ];
    spireGeos.push(bar(pHigh, pMid, 0.013, 0.013), bar(pMid, pLow, 0.013, 0.013));
  }

  add('c03-octagonal-plaster-walls', wallGeos, plasterWall, 'facade', [0, 0.2, 0]);
  add('c04-timber-colonnade-pillars', colGeos, agedTimber, 'structure', [0, 0.35, 0]);
  add('c04-column-stone-bases', colBaseGeos, stonePlinth, 'structure', [0, 0.30, 0]);
  add('c05-dougong-bracket-tiers', dougongGeos, darkWood, 'facade', [0, 0.55, 0]);
  add('c05-eave-rafters', rafterGeos, agedTimber, 'facade', [0, 0.58, 0]);
  add('c06-pingzuo-balconies-and-mezzanines', balconyGeos, agedTimber, 'facade', [0, 0.45, 0]);
  add('c06-lattice-door-muntins', latticeGeos, darkWood, 'facade', [0, 0.28, 0]);
  add('c06-historic-plaques', plaqueGeos, plaqueGold, 'facade', [0, 0.52, 0], 'accent');
  ctx.registerNightGlow(lanternGlow, 0xffd28a, 1.05, 0.06);
  add('c04-sanctuary-door-openings', windowGeos, lanternGlow, 'facade', [0, 0.25, 0], 'glazing');

  add('c07-six-tier-grey-tile-eaves', roofGeos, greyTile, 'crown', [0, 0.95, 0]);
  add('c07-curved-tile-ribs', tileRibGeos, greyTile, 'crown', [0, 0.97, 0]);
  add('c08-octagonal-hip-ridges', ridgeGeos, ridgeStone, 'crown', [0, 1.05, 0]);
  add('c09-iron-tasha-spire-and-chains', spireGeos, ironSpire, 'crown', [0, 1.55, 0], 'accent');
}
