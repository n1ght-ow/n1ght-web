import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, frameWithHole, gridSurface, loftPlans, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 28. BADALING GREAT WALL · NORTH TOWERS 7–8 (八达岭长城北七楼至北八楼)
 * Scope: North 7th Watchtower (北七楼), continuous steep climbing rampart (好汉坡)
 * with hollow-peephole crenellated battlements (垛口/瞭望口/射孔), stone drainage spouts (吐水嘴),
 * raised-curb granite stairs, North 8th Watchtower (北八楼, 888.9 m peak,
 * iconic 6-embrasure enemy-facing facade with arched stone voussoirs, entrance portals,
 * rooftop stairwell & battlements), and supporting Yanshan granite mountain ridge.
 * Scale: 135 m span -> 10.0 units (UNIT = 10 / 135 ≈ 0.074074).
 */
const UNIT = 10.0 / 135.0;

type Batch = THREE.BufferGeometry[];

interface SpineSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

function wallSpinePoint(t: number): [number, number, number] {
  const x = THREE.MathUtils.lerp(-4.65, 4.65, t);
  const climb = t <= 0
    ? 0.42 + t * 0.45 + 0.14 * Math.sin(t * Math.PI * 2.1)
    : t <= 0.80
      ? 0.42 + 2.28 * Math.pow(t / 0.80, 1.32) + 0.14 * Math.sin(t * Math.PI * 2.1)
      : 2.70 - 0.62 * Math.pow((t - 0.80) / 0.20, 1.15);
  const z = -0.85 * Math.sin(t * Math.PI * 1.45 - 0.45) + 0.32 * Math.cos(t * Math.PI * 2.0);
  return [x, climb, z];
}

function sampleSpine(t: number): SpineSample {
  const dt = 0.004;
  const p0 = wallSpinePoint(Math.max(0, t - dt));
  const p = wallSpinePoint(t);
  const p1 = wallSpinePoint(Math.min(1, t + dt));
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const horiz = Math.hypot(dx, dz) || 1e-6;
  return {
    x: p[0],
    y: p[1],
    z: p[2],
    yaw: Math.atan2(-dz, dx),
    pitch: Math.atan2(dy, horiz),
  };
}

function watchtowerMeshParts(
  center: SpineSample,
  lengthM: number,
  widthM: number,
  bodyHeightM: number,
  frontArches: number,
  sideArches: number,
  brickOut: Batch,
  stoneBaseOut: Batch,
  darkVoidOut: Batch,
) {
  const L = lengthM * UNIT;
  const W = widthM * UNIT;
  const baseH = 5.4 * UNIT;
  const upperH = (bodyHeightM - 5.4) * UNIT;
  const parapetH = 1.65 * UNIT;
  const yaw = center.yaw;

  const place = (g: THREE.BufferGeometry) =>
    g.rotateY(yaw).translate(center.x, center.y - 0.12, center.z);

  // Battered granite foundation plinth anchored deep into the mountain ridge
  const b0: Plan[] = [[-L * 0.56, -W * 0.56], [L * 0.56, -W * 0.56], [L * 0.56, W * 0.56], [-L * 0.56, W * 0.56]];
  const b1: Plan[] = [[-L * 0.50, -W * 0.50], [L * 0.50, -W * 0.50], [L * 0.50, W * 0.50], [-L * 0.50, W * 0.50]];
  stoneBaseOut.push(place(loftPlans(b0, b1, -0.32, baseH)));
  // Projecting granite stringcourse belt & corner ashlar quoins on plinth
  stoneBaseOut.push(place(box(L * 1.03, 0.048, W * 1.03, 0, baseH, 0)));
  for (let c = 1; c <= 3; c++) {
    const f = c / 4;
    const cw = THREE.MathUtils.lerp(L * 1.12, L * 1.00, f);
    const cd = THREE.MathUtils.lerp(W * 1.12, W * 1.00, f);
    stoneBaseOut.push(place(box(cw + 0.018, 0.022, cd + 0.018, 0, -0.10 + f * (baseH + 0.08), 0)));
  }

  // Hollow interior vaulted chamber dark core so arched embrasures read with true depth
  darkVoidOut.push(place(box(L * 0.80, upperH * 0.90, W * 0.80, 0, baseH + upperH * 0.45, 0)));

  // Helper to build a brick wall face pierced by semicircular arched embrasures (箭窗)
  // WITH projecting stone sills, voussoir arch-frames (券脸), and doorway arch on wall-walk ends
  const buildPiercedFace = (span: number, count: number, offsetZ: number, rotY: number, hasWallDoor: boolean) => {
    const segW = span / count;
    const archW = Math.min(segW * 0.46, 0.108);
    const archH = upperH * 0.54;
    const sillY = baseH + upperH * 0.22;
    const topY = baseH + upperH;
    const wallT = 0.082;
    const midIdx = Math.floor(count / 2);

    for (let i = 0; i < count; i++) {
      const cx = -span / 2 + (i + 0.5) * segW;
      const isDoor = hasWallDoor && i === midIdx;
      const holeBottom = isDoor ? baseH + 0.02 : sillY;
      const holeH = isDoor ? upperH * 0.72 : archH;
      const holeW = isDoor ? Math.min(segW * 0.52, 0.135) : archW;
      const r = holeW / 2;

      const outer: Plan[] = [[-segW / 2, baseH], [segW / 2, baseH], [segW / 2, topY], [-segW / 2, topY]];
      const inner: Plan[] = [
        [-r, holeBottom],
        [r, holeBottom],
        ...Array.from({ length: 9 }, (_, k): Plan => {
          const a = (k / 8) * Math.PI;
          return [Math.cos(a) * r, holeBottom + holeH - r + Math.sin(a) * r];
        }),
      ];
      brickOut.push(
        place(frameWithHole(outer, inner, wallT).translate(cx, 0, offsetZ - wallT / 2).rotateY(rotY)),
      );
      // Projecting granite window sill / door threshold & projecting brick arch hood (券脸)
      stoneBaseOut.push(
        place(box(holeW + 0.036, 0.024, 0.036, cx, holeBottom - 0.008, offsetZ + 0.012).rotateY(rotY)),
      );
      // Stepped brick voussoir segments arching over each embrasure
      for (let v = 0; v < 5; v++) {
        const a0 = (v / 5) * Math.PI;
        const a1 = ((v + 1) / 5) * Math.PI;
        const am = (a0 + a1) * 0.5;
        const vx = cx + Math.cos(am) * (r + 0.016);
        const vy = holeBottom + holeH - r + Math.sin(am) * (r + 0.016);
        stoneBaseOut.push(
          place(
            new THREE.BoxGeometry(0.026, 0.024, 0.024)
              .rotateZ(am - Math.PI / 2)
              .translate(vx, vy, offsetZ + 0.012)
              .rotateY(rotY),
          ),
        );
      }
    }
  };

  // North (enemy-facing) & South facades
  buildPiercedFace(L, frontArches, W / 2, 0, false);
  buildPiercedFace(L, Math.max(3, frontArches - 1), W / 2, Math.PI, false);
  // East & West facades (with central arched wall-walk passage door)
  buildPiercedFace(W, sideArches, L / 2, Math.PI / 2, true);
  buildPiercedFace(W, sideArches, L / 2, -Math.PI / 2, true);

  // Upper projecting brick eaves cornice (叠涩砖檐), stone drainage spouts (吐水嘴) & roof platform deck
  const roofY = baseH + upperH;
  brickOut.push(
    place(box(L + 0.04, 0.028, W + 0.04, 0, roofY - 0.004, 0)),
    place(box(L + 0.08, 0.034, W + 0.08, 0, roofY + 0.022, 0)),
    place(box(L * 0.96, 0.030, W * 0.96, 0, roofY + 0.046, 0)),
  );
  // Rooftop stair exit enclosure (梯口挡墙) & low interior parapet curb
  brickOut.push(
    place(box(L * 0.24, 0.085, W * 0.22, -L * 0.16, roofY + 0.095, -W * 0.14)),
  );
  darkVoidOut.push(
    place(box(L * 0.18, 0.065, W * 0.16, -L * 0.16, roofY + 0.085, -W * 0.14)),
  );
  // Projecting granite roof water spouts (吐水嘴) along north & south eaves
  for (const sz of [-1, 1]) {
    for (let sp = -1; sp <= 1; sp++) {
      stoneBaseOut.push(
        place(box(0.028, 0.024, 0.085, sp * (L * 0.30), roofY + 0.015, sz * (W / 2 + 0.045))),
      );
    }
  }

  // Upper crenellated battlements (垛口) WITH authentic hollow peepholes (瞭望口) in each merlon!
  const merlonsL = Math.max(5, frontArches + 2);
  const merlonsW = Math.max(4, sideArches + 2);
  const mwL = (L / merlonsL) * 0.68;
  const mwW = (W / merlonsW) * 0.68;
  const addHollowMerlonX = (mx: number, mz: number, mw: number) => {
    const baseY = roofY + parapetH * 0.42;
    const topH = parapetH * 0.58;
    // Left pier, right pier, top lintel cap -> leaves crisp central square sighting loophole!
    brickOut.push(
      place(box(mw * 0.34, topH, 0.056, mx - mw * 0.33, baseY + topH * 0.5, mz)),
      place(box(mw * 0.34, topH, 0.056, mx + mw * 0.33, baseY + topH * 0.5, mz)),
      place(box(mw + 0.008, topH * 0.32, 0.064, mx, baseY + topH * 0.86, mz)),
    );
  };
  const addHollowMerlonZ = (mx: number, mz: number, mw: number) => {
    const baseY = roofY + parapetH * 0.42;
    const topH = parapetH * 0.58;
    brickOut.push(
      place(box(0.056, topH, mw * 0.34, mx, baseY + topH * 0.5, mz - mw * 0.33)),
      place(box(0.056, topH, mw * 0.34, mx, baseY + topH * 0.5, mz + mw * 0.33)),
      place(box(0.064, topH * 0.32, mw + 0.008, mx, baseY + topH * 0.86, mz)),
    );
  };

  for (const sz of [-1, 1]) {
    brickOut.push(place(box(L, parapetH * 0.42, 0.058, 0, roofY + parapetH * 0.21, sz * (W / 2 - 0.028))));
    for (let i = 0; i < merlonsL; i++) {
      const mx = THREE.MathUtils.lerp(-L / 2 + mwL / 2, L / 2 - mwL / 2, i / (merlonsL - 1));
      addHollowMerlonX(mx, sz * (W / 2 - 0.028), mwL);
    }
  }
  for (const sx of [-1, 1]) {
    brickOut.push(place(box(0.058, parapetH * 0.42, W, sx * (L / 2 - 0.028), roofY + parapetH * 0.21, 0)));
    for (let i = 0; i < merlonsW; i++) {
      const mz = THREE.MathUtils.lerp(-W / 2 + mwW / 2, W / 2 - mwW / 2, i / (merlonsW - 1));
      addHollowMerlonZ(sx * (L / 2 - 0.028), mz, mwW);
    }
  }
}

export function buildBadalingGreatWall(ctx: ArchitectureBuilderContext) {
  const mountain = stone(ctx, 0x5c5b52, 0.94, 0.0, 'sandstone');
  const mountainRock = stone(ctx, 0x615f52, 0.92, 0.0, 'sandstone');
  const granite = stone(ctx, 0xbdb7ab, 0.82, 0.0, 'masonry');
  const greyBrick = stone(ctx, 0x8a8986, 0.86, 0.0, 'masonry');
  const paving = stone(ctx, 0x9b978e, 0.88, 0.0, 'masonry');
  const recess = stone(ctx, 0x222427, 0.92, 0.0, 'masonry');

  const add = (
    id: string,
    parts: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    lift: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, parts, layer, lift, appearance);
    if (mesh) mesh.name = `badaling-great-wall:${id}`;
    return mesh;
  };

  // 1. SUPPORTING YANSHAN MOUNTAIN RIDGE (承托山脊)
  mountain.side = THREE.DoubleSide;
  const ridgeHalfW = 2.65;
  const uSegs = 50;
  const vSegs = 16;
  const uMin = -0.055;
  const uMax = 1.055;
  const evalTerrainU = (uFrac: number) => THREE.MathUtils.lerp(uMin, uMax, uFrac);
  const evalTerrainY = (u: number, s: number, sy: number) => {
    const drop = Math.pow(Math.abs(s), 1.45) * (s < 0 ? 1.85 : 1.55);
    const crag = 0.07 * Math.sin(u * 23 + s * 7.5) * Math.abs(s) + 0.04 * Math.cos(u * 41 - s * 11);
    return Math.max(0.06, sy - 0.12 - drop + crag);
  };
  const terrainGeo = gridSurface(uSegs, vSegs, (uFrac, v) => {
    const u = evalTerrainU(uFrac);
    const [sx, sy, sz] = wallSpinePoint(u);
    const s = v * 2 - 1;
    return [sx, evalTerrainY(u, s, sy), sz + s * ridgeHalfW];
  });

  const skirtParts: Batch = [terrainGeo];
  const makeSkirtEdge = (isVEdge: boolean, fixedVal: number, flip: boolean) => {
    const steps = isVEdge ? uSegs : vSegs;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = evalTerrainU(isVEdge ? i / steps : fixedVal);
      const v = isVEdge ? fixedVal : i / steps;
      const [sx, sy, sz] = wallSpinePoint(u);
      const s = v * 2 - 1;
      const y = evalTerrainY(u, s, sy);
      pos.push(sx, y, sz + s * ridgeHalfW, sx, 0, sz + s * ridgeHalfW);
      if (i < steps) {
        const a = i * 2;
        if (flip) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    skirtParts.push(g);
  };
  makeSkirtEdge(true, 0, true);
  makeSkirtEdge(true, 1, false);
  makeSkirtEdge(false, 0, false);
  makeSkirtEdge(false, 1, true);
  add('c01-yanshan-mountain-ridge', skirtParts, mountain, 'foundation', [0, -0.35, 0]);

  // Embedded layered granite crag outcrops along ridge slopes
  const outcrops: Batch = [];
  for (let i = 0; i < 18; i++) {
    const u = 0.08 + (i / 17) * 0.84;
    const [sx, sy, sz] = wallSpinePoint(u);
    const side = i % 2 === 0 ? 1 : -1;
    const s = side * (0.28 + ((i * 29) % 10) * 0.032);
    const ty = evalTerrainY(u, s, sy);
    const h = 0.18 + (i % 3) * 0.06;
    outcrops.push(
      new THREE.DodecahedronGeometry(1, 0).scale(0.14 + (i % 3) * 0.045, h * 0.54, 0.13)
        .rotateY(i * 0.7)
        .translate(sx, ty + h * 0.10, sz + s * ridgeHalfW),
      new THREE.IcosahedronGeometry(1, 0).scale(0.12, h * 0.38, 0.09)
        .rotateY(i * 1.1)
        .translate(sx + 0.10 * side, ty + h * 0.14, sz + s * ridgeHalfW + 0.08 * side),
    );
  }
  add('c01-ridge-granite-outcrops', outcrops, mountainRock, 'foundation', [0, -0.32, 0]);

  // 2. CONTINUOUS CLIMBING CURTAIN WALL (墙体: 7.6m high, 6.5m base, 5.8m top)
  const wallH = 7.6 * UNIT;
  const wallBaseHalf = 3.25 * UNIT;
  const wallTopHalf = 2.90 * UNIT;
  const merlonH = 1.85 * UNIT;
  const innerParapetH = 1.08 * UNIT;

  const wallGranite: Batch = [];
  const wallBrick: Batch = [];
  const deckSteps: Batch = [];
  const battlements: Batch = [];
  const stoneDetails: Batch = [];
  const segCount = 54;

  const sectionPts = (t: number) => {
    const s = sampleSpine(t);
    const nx = Math.sin(s.yaw);
    const nz = Math.cos(s.yaw);
    return { s, nx, nz };
  };

  const makeWallStrip = (
    yLowOffset: number,
    yHighOffset: number,
    wLow: number,
    wHigh: number,
    out: Batch,
  ) => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segCount; i++) {
      const t = i / segCount;
      const { s, nx, nz } = sectionPts(t);
      const yL = s.y + yLowOffset;
      const yH = s.y + yHighOffset;
      pos.push(
        s.x - nx * wLow, yL, s.z - nz * wLow,
        s.x + nx * wLow, yL, s.z + nz * wLow,
        s.x + nx * wHigh, yH, s.z + nz * wHigh,
        s.x - nx * wHigh, yH, s.z - nz * wHigh,
      );
      if (i < segCount) {
        const a = i * 4;
        const b = a + 4;
        idx.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
        idx.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
        idx.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
      }
    }
    // Close west (i=0, normal -T) and east (i=segCount, normal +T) cross-section end caps with outward winding
    idx.push(0, 1, 2, 0, 2, 3);
    const e = segCount * 4;
    idx.push(e + 0, e + 3, e + 2, e + 0, e + 2, e + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    out.push(g);
  };

  makeWallStrip(-0.18, wallH * 0.44, wallBaseHalf * 1.08, THREE.MathUtils.lerp(wallBaseHalf, wallTopHalf, 0.48), wallGranite);
  makeWallStrip(wallH * 0.44, wallH, THREE.MathUtils.lerp(wallBaseHalf, wallTopHalf, 0.48), wallTopHalf, wallBrick);

  // Continuous inner parapet (宇墙) + coping cap, outer battlements with hollow peepholes (瞭望口) & lower arrow slits,
  // projecting stone drainage spouts (吐水嘴), and curbed granite climbing stair treads
  for (let i = 0; i < segCount; i++) {
    const t0 = i / segCount;
    const t1 = (i + 1) / segCount;
    const tm = (t0 + t1) * 0.5;
    const inTower = (tm > 0.16 && tm < 0.28) || (tm > 0.73 && tm < 0.87);
    const p0 = sectionPts(t0);
    const p1 = sectionPts(t1);
    const pm = sectionPts(tm);

    if (!inTower) {
      // Inner low parapet (宇墙) + top stone coping cap
      battlements.push(
        bar(
          [p0.s.x - p0.nx * (wallTopHalf - 0.022), p0.s.y + wallH + innerParapetH * 0.48, p0.s.z - p0.nz * (wallTopHalf - 0.022)],
          [p1.s.x - p1.nx * (wallTopHalf - 0.022), p1.s.y + wallH + innerParapetH * 0.48, p1.s.z - p1.nz * (wallTopHalf - 0.022)],
          0.036,
          innerParapetH,
        ),
      );
      stoneDetails.push(
        bar(
          [p0.s.x - p0.nx * (wallTopHalf - 0.022), p0.s.y + wallH + innerParapetH + 0.008, p0.s.z - p0.nz * (wallTopHalf - 0.022)],
          [p1.s.x - p1.nx * (wallTopHalf - 0.022), p1.s.y + wallH + innerParapetH + 0.008, p1.s.z - p1.nz * (wallTopHalf - 0.022)],
          0.048,
          0.016,
        ),
      );

      // Outer battlement lower breastwork (垛墙)
      battlements.push(
        bar(
          [p0.s.x + p0.nx * (wallTopHalf - 0.024), p0.s.y + wallH + merlonH * 0.24, p0.s.z + p0.nz * (wallTopHalf - 0.024)],
          [p1.s.x + p1.nx * (wallTopHalf - 0.024), p1.s.y + wallH + merlonH * 0.24, p1.s.z + p1.nz * (wallTopHalf - 0.024)],
          0.044,
          merlonH * 0.48,
        ),
      );

      // Hollow crenellated merlon teeth (垛口) with authentic central square peephole (瞭望口)
      const segLen = Math.hypot(p1.s.x - p0.s.x, p1.s.z - p0.s.z);
      const toothLen = segLen * 0.66;
      const topH = merlonH * 0.56;
      const placeMerlonPiece = (lx: number, ly: number, w: number, h: number, tThick: number) =>
        new THREE.BoxGeometry(w, h, tThick)
          .translate(lx, ly, 0)
          .rotateZ(pm.s.pitch)
          .rotateY(pm.s.yaw)
          .translate(
            pm.s.x + pm.nx * (wallTopHalf - 0.024),
            pm.s.y + wallH + merlonH * 0.48,
            pm.s.z + pm.nz * (wallTopHalf - 0.024),
          );
      battlements.push(
        placeMerlonPiece(-toothLen * 0.33, topH * 0.5, toothLen * 0.34, topH, 0.044),
        placeMerlonPiece(toothLen * 0.33, topH * 0.5, toothLen * 0.34, topH, 0.044),
        placeMerlonPiece(0, topH * 0.84, toothLen + 0.008, topH * 0.32, 0.052),
      );

      // Projecting granite drainage gargoyle spouts (吐水嘴) protruding every 3 segments
      if (i % 3 === 0) {
        stoneDetails.push(
          new THREE.BoxGeometry(0.028, 0.024, 0.105)
            .rotateY(pm.s.yaw)
            .translate(
              pm.s.x - pm.nx * (wallTopHalf + 0.036),
              pm.s.y + wallH - 0.028,
              pm.s.z - pm.nz * (wallTopHalf + 0.036),
            ),
        );
      }

      // Stepped granite deck treads + side drainage curbs along Hero's Slope
      const stepsInSeg = 3;
      for (let k = 0; k < stepsInSeg; k++) {
        const ts = THREE.MathUtils.lerp(t0, t1, (k + 0.5) / stepsInSeg);
        const ps = sectionPts(ts);
        deckSteps.push(
          new THREE.BoxGeometry(0.072, 0.034, wallTopHalf * 1.66)
            .rotateY(ps.s.yaw)
            .translate(ps.s.x, ps.s.y + wallH + 0.012, ps.s.z),
        );
      }
      // Subtle stone stringcourse band marking the granite-to-brick transition on both wall faces
      stoneDetails.push(
        bar(
          [p0.s.x + p0.nx * (wallBaseHalf * 0.96), p0.s.y + wallH * 0.44, p0.s.z + p0.nz * (wallBaseHalf * 0.96)],
          [p1.s.x + p1.nx * (wallBaseHalf * 0.96), p1.s.y + wallH * 0.44, p1.s.z + p1.nz * (wallBaseHalf * 0.96)],
          0.032,
          0.028,
        ),
        bar(
          [p0.s.x - p0.nx * (wallBaseHalf * 0.96), p0.s.y + wallH * 0.44, p0.s.z - p0.nz * (wallBaseHalf * 0.96)],
          [p1.s.x - p1.nx * (wallBaseHalf * 0.96), p1.s.y + wallH * 0.44, p1.s.z - p1.nz * (wallBaseHalf * 0.96)],
          0.032,
          0.028,
        ),
      );
    }
  }

  add('c02-curtain-wall-granite-base', wallGranite, granite, 'structure', [0, 0.22, 0]);
  add('c02-curtain-wall-brick-upper', wallBrick, greyBrick, 'structure', [0, 0.35, 0]);
  add('c03-climbing-stair-treads', deckSteps, paving, 'facade', [0, 0.45, 0]);
  add('c04-crenellated-battlements', battlements, greyBrick, 'facade', [0, 0.62, 0]);
  add('c04-stone-drainage-and-copings', stoneDetails, granite, 'facade', [0, 0.56, 0]);

  // 3. NORTH 7TH WATCHTOWER (北七楼, t=0.22) & NORTH 8TH WATCHTOWER (北八楼, t=0.80, 6 front embrasures)
  const n7Brick: Batch = [];
  const n7Stone: Batch = [];
  const n7Void: Batch = [];
  watchtowerMeshParts(sampleSpine(0.22), 11.6, 10.4, 11.8, 3, 3, n7Brick, n7Stone, n7Void);

  const n8Brick: Batch = [];
  const n8Stone: Batch = [];
  const n8Void: Batch = [];
  watchtowerMeshParts(sampleSpine(0.80), 15.6, 11.4, 13.0, 6, 3, n8Brick, n8Stone, n8Void);

  add('c05-north-7-tower-plinth', n7Stone, granite, 'structure', [0, 0.35, 0]);
  add('c05-north-7-tower-brick', n7Brick, greyBrick, 'crown', [0, 0.72, 0]);
  add('c05-north-7-tower-void', n7Void, recess, 'structure', [0, 0.50, 0], 'recess');

  const n8Mesh = add('c06-north-8-tower-brick', n8Brick, greyBrick, 'crown', [0, 0.92, 0]);
  if (n8Mesh) n8Mesh.userData.frontEmbrasures = 6;
  add('c06-north-8-tower-plinth', n8Stone, granite, 'structure', [0, 0.45, 0]);
  add('c06-north-8-tower-void', n8Void, recess, 'structure', [0, 0.65, 0], 'recess');

  // Stone tablet marker near North 8 terrace ("不到长城非好汉" 好汉碑) with stepped base & capped tablet
  const n8 = sampleSpine(0.71);
  add(
    'c07-hero-slope-stele',
    [
      box(0.08, 0.145, 0.038, n8.x, n8.y + wallH + 0.088, n8.z + 0.11),
      box(0.115, 0.032, 0.064, n8.x, n8.y + wallH + 0.016, n8.z + 0.11),
      box(0.095, 0.020, 0.048, n8.x, n8.y + wallH + 0.165, n8.z + 0.11),
    ],
    granite,
    'facade',
    [0, 0.65, 0],
  );
}
