import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, frameWithHole, lathe, loftPlans, sphere, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 29. TOWER OF BUDDHIST INCENSE · SUMMER PALACE (颐和园佛香阁)
 * Official Beijing Municipal Administration Center of Parks / Palace restoration data:
 * - Battered square granite-and-grey-brick podium (高石台): ~20 m tall, ~36 m base tapering to ~29 m top
 *   with ashlar quoins, semicircular arched south portal (券门) with studded crimson doors,
 *   carved marble balustrades (望柱/栏板/螭首) & south axial twin grand stone staircases (八字形登山踏道)
 * - Octagonal pavilion (八面三层四重檐): 36.4 m pavilion body to roof finial (~41 m incl. low stone plinth)
 *   Total monument elevation from foot of front stone retaining platform to finial: ~57.5 m
 * - 24 vermilion columns per story with marble drum bases, openwork lattice doors/windows,
 *   multi-tier DouGong + radial eave rafters, radial yellow glazed tile ribs + emerald-green eave trim & Wadang,
 *   corner ridge beasts, imperial plaques, and lotus-collared gilded Baoding spire.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1).
 */
const UNIT = 0.1;
const PLATFORM_H = 20.0 * UNIT; // 2.00
const PAVILION_H = 37.5 * UNIT; // 3.75
const TOTAL_H = PLATFORM_H + PAVILION_H; // 5.75

type Batch = THREE.BufferGeometry[];

function octPlan(radius: number, rotation = Math.PI / 8): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rotation + (i / 8) * Math.PI * 2;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

function evalOctRoofPt(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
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
  const cornerFactor = Math.pow(edgeDist, 2.8) * Math.pow(1 - v, 2.2);
  const flare = 1 + 0.045 * cornerFactor;
  const x = THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * r * flare;
  const z = THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * r * flare;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.35) -
    sag * Math.sin(v * Math.PI) * (1 - 0.25 * v) +
    cornerLift * cornerFactor;
  return [x, y, z];
}

function octagonalRoofSurface(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uSteps = 8;
  const vSteps = 8;

  for (let side = 0; side < 8; side++) {
    const baseVertex = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        positions.push(...evalOctRoofPt(bottomR, topR, y0, y1, sag, cornerLift, side, u, v));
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

export function buildTowerOfBuddhistIncense(ctx: ArchitectureBuilderContext) {
  const stoneWall = stone(ctx, 0xa8a196, 0.86, 0.02, 'masonry');
  const darkBrick = stone(ctx, 0x6f6c68, 0.88, 0.02, 'masonry');
  const marbleTrim = stone(ctx, 0xe7dfd0, 0.56, 0.03, 'marble');
  const vermilion = stone(ctx, 0x9b2722, 0.54, 0.04, 'lacquer');
  const dougongTeal = stone(ctx, 0x225651, 0.62, 0.06, 'lacquer');
  const goldTile = stone(ctx, 0xd8a02e, 0.28, 0.20, 'glazedCeramic');
  goldTile.side = THREE.DoubleSide;
  const greenTile = stone(ctx, 0x266c4b, 0.30, 0.16, 'glazedCeramic');
  greenTile.side = THREE.DoubleSide;
  const darkTimber = stone(ctx, 0x3b261d, 0.72, 0.04, 'timber');
  const goldFinial = stone(ctx, 0xe8be50, 0.22, 0.78, 'gildedMetal');
  const windowGlow = stone(ctx, 0x453525, 0.28, 0.12, 'architecturalGlass');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `tower-of-buddhist-incense:${name}`;
    return mesh;
  };

  // ── 1. High Battered Stone Terrace (20 m) & Longevity Hill Retaining Walls ──
  const podiumGeos: Batch = [];
  const trimGeos: Batch = [];
  const stairGeos: Batch = [];
  const portalDoorGeos: Batch = [];
  const giltAccents: Batch = [];

  podiumGeos.push(box(5.6, 0.14, 5.4, 0, 0.07, 0.55));

  const podBot = 3.60;
  const podTop = 2.92;
  const botRect: Plan[] = [
    [-podBot / 2, -podBot / 2],
    [podBot / 2, -podBot / 2],
    [podBot / 2, podBot / 2],
    [-podBot / 2, podBot / 2],
  ];
  const topRect: Plan[] = [
    [-podTop / 2, -podTop / 2],
    [podTop / 2, -podTop / 2],
    [podTop / 2, podTop / 2],
    [-podTop / 2, podTop / 2],
  ];
  podiumGeos.push(loftPlans(botRect, topRect, 0.14, PLATFORM_H - 0.08));
  podiumGeos.push(footprint(topRect, PLATFORM_H - 0.08, 0.08));

  // Stepped masonry stringcourses + corner granite ashlar quoin blocks along the 20 m battered terrace
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const w = THREE.MathUtils.lerp(podBot, podTop, t) + 0.04;
    const cy = 0.14 + t * (PLATFORM_H - 0.22);
    trimGeos.push(box(w, 0.045, w, 0, cy, 0));
    // Alternating corner quoin blocks
    const qOff = w / 2 - 0.02;
    const qLen = i % 2 === 0 ? 0.22 : 0.15;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        trimGeos.push(box(qLen, 0.18, 0.12, sx * (qOff - qLen * 0.3), cy - 0.14, sz * qOff));
      }
    }
  }

  // Carved marble balustrade around top of the 20 m platform (望柱 with lotus finials, 栏板 panels, 螭首 drains)
  const paraW = podTop + 0.06;
  const paraH = 0.18;
  trimGeos.push(box(paraW + 0.06, 0.065, paraW + 0.06, 0, PLATFORM_H + 0.015, 0));
  const addPlatformRail = (x0: number, z0: number, x1: number, z1: number, count: number, outX: number, outZ: number) => {
    for (let k = 0; k <= count; k++) {
      const f = k / count;
      const px = THREE.MathUtils.lerp(x0, x1, f);
      const pz = THREE.MathUtils.lerp(z0, z1, f);
      trimGeos.push(
        box(0.052, paraH + 0.05, 0.052, px, PLATFORM_H + paraH * 0.5 + 0.05, pz),
        sphere(0.028, px, PLATFORM_H + paraH + 0.09, pz, 8, 6),
        // Projecting stone drain spout (螭首)
        box(outX ? 0.11 : 0.032, 0.028, outZ ? 0.11 : 0.032, px + outX * 0.075, PLATFORM_H - 0.01, pz + outZ * 0.075),
      );
      if (k < count) {
        const nx = THREE.MathUtils.lerp(x0, x1, (k + 1) / count);
        const nz = THREE.MathUtils.lerp(z0, z1, (k + 1) / count);
        const mx = (px + nx) * 0.5;
        const mz = (pz + nz) * 0.5;
        const len = Math.hypot(nx - px, nz - pz);
        const isX = Math.abs(nx - px) > Math.abs(nz - pz);
        trimGeos.push(
          box(isX ? len : 0.038, 0.028, isX ? 0.038 : len, mx, PLATFORM_H + 0.05, mz),
          box(isX ? len - 0.03 : 0.022, 0.095, isX ? 0.022 : len - 0.03, mx, PLATFORM_H + 0.115, mz),
          box(isX ? len : 0.044, 0.028, isX ? 0.044 : len, mx, PLATFORM_H + 0.185, mz),
        );
      }
    }
  };
  const edge = paraW / 2 - 0.04;
  addPlatformRail(-edge, -edge, edge, -edge, 6, 0, -1);
  addPlatformRail(edge, -edge, edge, edge, 6, 1, 0);
  addPlatformRail(-edge, -edge, -edge, edge, 6, -1, 0);
  addPlatformRail(-edge, edge, -0.52, edge, 2, 0, 1);
  addPlatformRail(0.52, edge, edge, edge, 2, 0, 1);

  // East & West battered hillside retaining wings
  for (const sx of [-1, 1]) {
    const wingBot: Plan[] = [
      [sx * 1.65, -0.55],
      [sx * 2.68, -0.45],
      [sx * 2.68, 0.95],
      [sx * 1.65, 1.35],
    ];
    const wingTop: Plan[] = [
      [sx * 1.45, -0.45],
      [sx * 2.48, -0.35],
      [sx * 2.48, 0.72],
      [sx * 1.45, 1.05],
    ];
    if (sx < 0) {
      wingBot.reverse();
      wingTop.reverse();
    }
    podiumGeos.push(loftPlans(wingBot, wingTop, 0.14, PLATFORM_H * 0.62));
    podiumGeos.push(footprint(wingTop, PLATFORM_H * 0.62, 0.06));
    trimGeos.push(
      box(1.06, 0.11, 0.09, sx * 1.98, PLATFORM_H * 0.62 + 0.08, 0.74),
      box(0.08, 0.18, 0.08, sx * 2.46, PLATFORM_H * 0.62 + 0.12, 0.74),
    );
  }

  // South axial forecourt platform & twin symmetrical ascending staircases (八字形登山踏道)
  const midLandingY = PLATFORM_H * 0.48;
  const midLandingZ = 2.22;
  podiumGeos.push(box(2.10, midLandingY - 0.14, 0.96, 0, 0.14 + (midLandingY - 0.14) / 2, midLandingZ));
  trimGeos.push(box(2.18, 0.075, 1.04, 0, midLandingY + 0.02, midLandingZ));
  // Balustrade framing the mid-landing front overlook
  addPlatformRail(-1.02, midLandingZ + 0.48, -0.44, midLandingZ + 0.48, 2, 0, 1);
  addPlatformRail(0.44, midLandingZ + 0.48, 1.02, midLandingZ + 0.48, 2, 0, 1);

  // True semicircular arched south stone portal (券门) with stone voussoirs, recessed crimson doors & gilded door studs
  const archOuter: Plan[] = [[-0.46, 0.14], [0.46, 0.14], [0.46, 0.90], [-0.46, 0.90]];
  const archR = 0.26;
  const archInner: Plan[] = [
    [-archR, 0.14],
    [archR, 0.14],
    ...Array.from({ length: 11 }, (_, k): Plan => {
      const a = (k / 10) * Math.PI;
      return [Math.cos(a) * archR, 0.54 + Math.sin(a) * archR];
    }),
  ];
  trimGeos.push(frameWithHole(archOuter, archInner, 0.14).translate(0, 0, midLandingZ + 0.43));
  // Recessed crimson double timber doors with gilded bronze stud grid (门钉)
  portalDoorGeos.push(box(0.54, 0.66, 0.06, 0, 0.47, midLandingZ + 0.41));
  for (let row = 0; row < 4; row++) {
    for (let col = -2; col <= 2; col++) {
      if (col === 0) continue;
      giltAccents.push(
        sphere(0.011, col * 0.072, 0.28 + row * 0.072, midLandingZ + 0.444, 6, 5),
      );
    }
  }
  // Carved stone plaque over portal arch
  trimGeos.push(box(0.36, 0.10, 0.05, 0, 0.88, midLandingZ + 0.51));

  // Lower twin side stairs climbing up to mid landing with stepped stone cheek walls & posts
  for (const sx of [-1, 1]) {
    const stepsLower = 16;
    for (let s = 0; s < stepsLower; s++) {
      const t = s / stepsLower;
      const sy = THREE.MathUtils.lerp(0.14, midLandingY, t);
      const sz = THREE.MathUtils.lerp(3.05, midLandingZ + 0.35, t);
      const sxPos = sx * THREE.MathUtils.lerp(1.42, 0.74, t);
      stairGeos.push(box(0.48, sy - 0.08, 0.13, sxPos, 0.08 + (sy - 0.08) / 2, sz));
    }
    trimGeos.push(
      bar([sx * 1.66, 0.28, 3.05], [sx * 0.98, midLandingY + 0.18, midLandingZ + 0.36], 0.09, 0.18),
      box(0.085, 0.26, 0.085, sx * 1.66, 0.24, 3.08),
      sphere(0.038, sx * 1.66, 0.39, 3.08, 8, 6),
    );
  }

  // Upper grand central staircase climbing from mid landing to main podium top
  const upperSteps = 20;
  for (let s = 0; s < upperSteps; s++) {
    const t = s / upperSteps;
    const sy = THREE.MathUtils.lerp(midLandingY, PLATFORM_H, t);
    const sz = THREE.MathUtils.lerp(midLandingZ - 0.18, podTop / 2 - 0.02, t);
    stairGeos.push(box(0.92, sy - midLandingY + 0.14, 0.085, 0, midLandingY - 0.10 + (sy - midLandingY + 0.14) / 2, sz));
  }
  for (const sx of [-1, 1]) {
    trimGeos.push(
      bar([sx * 0.50, midLandingY + 0.15, midLandingZ - 0.16], [sx * 0.50, PLATFORM_H + 0.15, podTop / 2 - 0.02], 0.085, 0.18),
      box(0.085, 0.24, 0.085, sx * 0.50, midLandingY + 0.16, midLandingZ - 0.16),
      sphere(0.036, sx * 0.50, midLandingY + 0.30, midLandingZ - 0.16, 8, 6),
    );
  }

  add('c01-battered-stone-platform', podiumGeos, stoneWall, 'foundation', [0, -0.75, 0]);
  add('c02-platform-marble-balustrade', trimGeos, marbleTrim, 'foundation', [0, -0.45, 0.18]);
  add('c03-south-hillside-staircases', stairGeos, darkBrick, 'foundation', [0, -0.35, 0.65]);
  add('c03-south-portal-recess', portalDoorGeos, vermilion, 'foundation', [0, -0.45, 0.45]);

  // ── 2. Octagonal Marble Sumeru Stylobate on Top of Platform ──
  const styloGeos: Batch = [];
  const styloH = 0.22;
  styloGeos.push(
    footprint(octPlan(1.40), PLATFORM_H, 0.06),
    footprint(octPlan(1.32), PLATFORM_H + 0.06, 0.10),
    footprint(octPlan(1.38), PLATFORM_H + 0.16, 0.06),
    footprint(octPlan(1.28), PLATFORM_H + styloH, 0.06),
  );
  add('c04-octagonal-stylobate', styloGeos, marbleTrim, 'structure', [0, -0.1, 0]);

  // ── 3. Octagonal 3-Story 4-Eave Pavilion Body (八面三层四重檐) ──
  const wallGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const bracketGeos: Batch = [];
  const rafterGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const goldRoofGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const greenTrimGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const balconyGeos: Batch = [];

  const yBase = PLATFORM_H + styloH + 0.06; // 2.28

  const tiers = [
    { y0: yBase, h: 0.72, wallR: 1.06, colR: 1.22, eaveR: 1.56, roofTopR: 1.04, roofH: 0.34, hasBalcony: false },
    { y0: yBase + 0.90, h: 0.56, wallR: 0.92, colR: 1.06, eaveR: 1.40, roofTopR: 0.90, roofH: 0.30, hasBalcony: true },
    { y0: yBase + 1.66, h: 0.50, wallR: 0.78, colR: 0.91, eaveR: 1.24, roofTopR: 0.76, roofH: 0.28, hasBalcony: true },
  ];

  const rot = Math.PI / 8;

  const addOctRaftersAndTiles = (
    botR: number,
    topR: number,
    y0: number,
    y1: number,
    sag: number,
    lift: number,
    rafterRIn: number,
    rafterY: number,
    addBeasts: boolean,
  ) => {
    for (let side = 0; side < 8; side++) {
      // Tile ribs + emerald Wadang eave ends + projecting under-eave rafters on each of the 8 facets
      const ribCount = 6;
      for (let k = 1; k < ribCount; k++) {
        const u = k / ribCount;
        const p0 = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, u, 0.0);
        const pm = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, u, 0.5);
        const p1 = evalOctRoofPt(botR, topR, y0, y1, sag, lift, side, u, 0.96);
        tileRibGeos.push(
          bar([p0[0], p0[1] + 0.012, p0[2]], [pm[0], pm[1] + 0.012, pm[2]], 0.014, 0.014),
          bar([pm[0], pm[1] + 0.012, pm[2]], [p1[0], p1[1] + 0.012, p1[2]], 0.014, 0.014),
        );
        greenTrimGeos.push(box(0.026, 0.026, 0.026, p0[0], p0[1] + 0.008, p0[2]));

        // Radial projecting timber rafter tucked cleanly below eave slope
        const a0 = rot + (side / 8) * Math.PI * 2;
        const a1 = rot + ((side + 1) / 8) * Math.PI * 2;
        const rxIn = THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * rafterRIn;
        const rzIn = THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * rafterRIn;
        rafterGeos.push(
          bar([rxIn, rafterY + 0.01, rzIn], [p0[0] * 0.96, p0[1] - 0.018, p0[2] * 0.96], 0.016, 0.018),
        );
      }

      if (addBeasts) {
        const a = rot + (side / 8) * Math.PI * 2;
        for (let b = 0; b < 5; b++) {
          const f = 0.08 + b * 0.075;
          const r = THREE.MathUtils.lerp(botR * 1.03, topR, f);
          const by = THREE.MathUtils.lerp(y0 + lift + 0.02, y1 + 0.02, f) + 0.025;
          ridgeGeos.push(box(0.022, 0.036, 0.022, Math.cos(a) * r, by + 0.018, Math.sin(a) * r));
        }
      }
    }
  };

  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    const yTop = t.y0 + t.h;

    wallGeos.push(footprint(octPlan(t.wallR), t.y0, t.h));

    // Open carved timber Pingzuo balcony balustrade (望柱 + vertical pickets + top/bottom rails) on upper stories
    if (t.hasBalcony) {
      const balR = t.colR + 0.07;
      const pts = octPlan(balR);
      for (let i = 0; i < 8; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % 8];
        balconyGeos.push(
          bar([p0[0], t.y0 + 0.145, p0[1]], [p1[0], t.y0 + 0.145, p1[1]], 0.028, 0.026),
          bar([p0[0], t.y0 + 0.035, p0[1]], [p1[0], t.y0 + 0.035, p1[1]], 0.024, 0.028),
          box(0.042, 0.19, 0.042, p0[0], t.y0 + 0.095, p0[1]),
        );
        for (let p = 1; p <= 4; p++) {
          const f = p / 5;
          const bx = THREE.MathUtils.lerp(p0[0], p1[0], f);
          const bz = THREE.MathUtils.lerp(p0[1], p1[1], f);
          balconyGeos.push(box(0.014, 0.11, 0.014, bx, t.y0 + 0.09, bz));
        }
      }
    }

    const colPts = octPlan(t.colR);
    for (let i = 0; i < 8; i++) {
      const [cx, cz] = colPts[i];
      const [nx, nz] = colPts[(i + 1) % 8];
      colGeos.push(cylinder(0.038, 0.035, t.h, cx, t.y0, cz, 10));
      colBaseGeos.push(cylinder(0.052, 0.046, 0.034, cx, t.y0, cz, 10));
      for (const frac of [1 / 3, 2 / 3]) {
        const ix = THREE.MathUtils.lerp(cx, nx, frac);
        const iz = THREE.MathUtils.lerp(cz, nz, frac);
        colGeos.push(cylinder(0.032, 0.029, t.h, ix, t.y0, iz, 8));
        colBaseGeos.push(cylinder(0.044, 0.038, 0.030, ix, t.y0, iz, 8));
      }

      // Openwork lattice doors & windows (隔扇门/支摘窗) with crisp muntin grids on all 8 faces
      const mx = (cx + nx) * 0.5;
      const mz = (cz + nz) * 0.5;
      const facetAng = Math.atan2(nz - cz, nx - cx);
      const winR = t.wallR * 0.945;
      const len = Math.hypot(nx - cx, nz - cz);
      const winW = len * 0.52;
      const winH = t.h * 0.64;
      const wx = (mx / t.colR) * winR;
      const wz = (mz / t.colR) * winR;
      const wy = t.y0 + t.h * 0.38;

      windowGeos.push(
        new THREE.BoxGeometry(winW, winH, 0.035)
          .rotateY(-facetAng)
          .translate(wx, wy, wz),
      );
      // 3 vertical & 3 horizontal wooden lattice muntin bars over each glazed door/window
      for (let v = -1; v <= 1; v++) {
        latticeGeos.push(
          new THREE.BoxGeometry(0.012, winH + 0.02, 0.046)
            .translate(v * (winW * 0.28), 0, 0)
            .rotateY(-facetAng)
            .translate(wx, wy, wz),
        );
      }
      for (let h = -1; h <= 1; h++) {
        latticeGeos.push(
          new THREE.BoxGeometry(winW + 0.02, 0.012, 0.046)
            .translate(0, h * (winH * 0.28), 0)
            .rotateY(-facetAng)
            .translate(wx, wy, wz),
        );
      }

      // Layered teal-and-gold architrave beam & stepped 2-tier DouGong bracket sets
      bracketGeos.push(bar([cx, yTop - 0.045, cz], [nx, yTop - 0.045, nz], 0.072, 0.09));
      giltAccents.push(bar([cx, yTop - 0.088, cz], [nx, yTop - 0.088, nz], 0.078, 0.018));
      for (let b = 0; b < 5; b++) {
        const f = (b + 0.5) / 5;
        const bx = THREE.MathUtils.lerp(cx, nx, f);
        const bz = THREE.MathUtils.lerp(cz, nz, f);
        bracketGeos.push(
          box(0.040, 0.042, 0.058, bx * 1.04, yTop - 0.005, bz * 1.04),
          box(0.062, 0.036, 0.082, bx * 1.09, yTop + 0.028, bz * 1.09),
        );
      }
    }

    // Imperial gilded plaques ("佛香阁" / "式昭德音") centered on the south (+Z) face of stories 2 & 3
    if (ti >= 1) {
      giltAccents.push(
        box(0.24, 0.16, 0.035, 0, yTop - 0.12, t.colR * 0.94 + 0.05),
      );
    }

    const eaveY0 = yTop + 0.03;
    const eaveY1 = eaveY0 + t.roofH;
    goldRoofGeos.push(octagonalRoofSurface(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.045, 0.085));
    greenTrimGeos.push(
      octagonalRoofSurface(
        t.eaveR + 0.015,
        THREE.MathUtils.lerp(t.eaveR, t.roofTopR, 0.22),
        eaveY0 - 0.008,
        THREE.MathUtils.lerp(eaveY0, eaveY1, 0.22),
        0.012,
        0.085,
      ),
    );
    addOctRaftersAndTiles(t.eaveR, t.roofTopR, eaveY0, eaveY1, 0.045, 0.085, t.colR, yTop, true);

    for (let i = 0; i < 8; i++) {
      const a = rot + (i / 8) * Math.PI * 2;
      const pBot: Point = [Math.cos(a) * t.eaveR * 1.045, eaveY0 + 0.095, Math.sin(a) * t.eaveR * 1.045];
      const pTop: Point = [Math.cos(a) * t.roofTopR, eaveY1 + 0.02, Math.sin(a) * t.roofTopR];
      ridgeGeos.push(bar(pBot, pTop, 0.036, 0.044));
    }
  }

  // ── 4. Fourth Crowning Octagonal Spire Roof (四重檐攒尖顶) & Lotus-Collared Gilded Finial ──
  const topStory = tiers[2];
  const crownWallY = topStory.y0 + topStory.h + topStory.roofH + 0.03;
  const crownWallH = 0.20;
  wallGeos.push(footprint(octPlan(0.68), crownWallY - 0.06, crownWallH + 0.06));
  const crownColPts = octPlan(0.75);
  for (let i = 0; i < 8; i++) {
    const [cx, cz] = crownColPts[i];
    const [nx, nz] = crownColPts[(i + 1) % 8];
    bracketGeos.push(bar([cx, crownWallY + crownWallH - 0.02, cz], [nx, crownWallY + crownWallH - 0.02, nz], 0.065, 0.08));
    for (let b = 0; b < 4; b++) {
      const f = (b + 0.5) / 4;
      const bx = THREE.MathUtils.lerp(cx, nx, f) * 1.07;
      const bz = THREE.MathUtils.lerp(cz, nz, f) * 1.07;
      bracketGeos.push(box(0.045, 0.045, 0.065, bx, crownWallY + crownWallH + 0.015, bz));
    }
  }

  const crownEaveY = crownWallY + crownWallH;
  const crownPeakY = TOTAL_H - 0.44;
  const crownEaveR = 1.08;
  goldRoofGeos.push(octagonalRoofSurface(crownEaveR, 0.06, crownEaveY, crownPeakY, 0.075, 0.105));
  greenTrimGeos.push(
    octagonalRoofSurface(
      crownEaveR + 0.015,
      THREE.MathUtils.lerp(crownEaveR, 0.06, 0.16),
      crownEaveY - 0.008,
      THREE.MathUtils.lerp(crownEaveY, crownPeakY, 0.16),
      0.015,
      0.105,
    ),
  );
  addOctRaftersAndTiles(crownEaveR, 0.06, crownEaveY, crownPeakY, 0.075, 0.105, 0.72, crownWallY + crownWallH - 0.01, true);

  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    const pBot: Point = [Math.cos(a) * crownEaveR * 1.045, crownEaveY + 0.115, Math.sin(a) * crownEaveR * 1.045];
    const pMid: Point = [Math.cos(a) * crownEaveR * 0.48, THREE.MathUtils.lerp(crownEaveY, crownPeakY, 0.46) - 0.04, Math.sin(a) * crownEaveR * 0.48];
    const pTop: Point = [Math.cos(a) * 0.06, crownPeakY + 0.02, Math.sin(a) * 0.06];
    ridgeGeos.push(bar(pBot, pMid, 0.036, 0.044), bar(pMid, pTop, 0.032, 0.04));
  }

  // Sculpted lotus-collar gilded bronze spire finial (鎏金铜宝顶) reaching TOTAL_H = 5.75
  const finialGeos: Batch = [];
  const finialProfile: Plan[] = [
    [0.16, 0.0],
    [0.19, 0.04],
    [0.12, 0.08],
    [0.16, 0.13],
    [0.11, 0.17],
    [0.14, 0.22],
    [0.065, 0.27],
    [0.09, 0.32],
    [0.035, 0.39],
    [0.008, 0.44],
  ];
  finialGeos.push(lathe(finialProfile, 0, crownPeakY, 0, 20));
  finialGeos.push(sphere(0.056, 0, crownPeakY + 0.29, 0, 12, 10));
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    finialGeos.push(sphere(0.032, Math.cos(a) * 0.135, crownPeakY + 0.055, Math.sin(a) * 0.135, 6, 5));
  }

  add('c05-octagonal-vermilion-walls', wallGeos, vermilion, 'facade', [0, 0.25, 0]);
  add('c06-vermilion-peristyle-columns', colGeos, vermilion, 'structure', [0, 0.35, 0]);
  add('c06-column-marble-bases', colBaseGeos, marbleTrim, 'structure', [0, 0.32, 0]);
  add('c07-octagonal-veranda-balconies', balconyGeos, darkTimber, 'facade', [0, 0.42, 0]);
  add('c07-lattice-window-muntins', latticeGeos, darkTimber, 'facade', [0, 0.28, 0]);
  add('c08-dougong-bracket-friezes', bracketGeos, dougongTeal, 'facade', [0, 0.65, 0], 'accent');
  add('c08-eave-rafters', rafterGeos, vermilion, 'facade', [0, 0.68, 0]);
  add('c08-gilded-plaques-and-studs', giltAccents, goldFinial, 'facade', [0, 0.48, 0], 'accent');
  ctx.registerNightGlow(windowGlow, 0xffd28a, 1.05, 0.06);
  add('c06-lattice-sanctuary-glazing', windowGeos, windowGlow, 'facade', [0, 0.25, 0], 'glazing');

  add('c09-four-tier-yellow-glazed-roofs', goldRoofGeos, goldTile, 'crown', [0, 1.15, 0]);
  add('c09-glazed-tile-ribs', tileRibGeos, goldTile, 'crown', [0, 1.17, 0]);
  add('c09-green-glazed-eave-trim', greenTrimGeos, greenTile, 'crown', [0, 1.18, 0], 'accent');
  add('c10-octagonal-hip-ridges', ridgeGeos, goldTile, 'crown', [0, 1.25, 0]);
  add('c11-gilded-baoding-finial', finialGeos, goldFinial, 'crown', [0, 1.65, 0], 'accent');
}
