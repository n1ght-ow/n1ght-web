import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  frameWithHole,
  gridSurface,
  loftPlans,
  relief,
  semicircularArch,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 28. BADALING GREAT WALL · NORTH TOWERS 7–8 (八达岭长城北七楼至北八楼)
 * Scope: North 7th Watchtower (北七楼), continuous steep climbing rampart (好汉坡)
 * with hollow-peephole crenellated battlements (垛口/瞭望口/射孔), stone drainage spouts (吐水嘴),
 * raised-curb granite stairs, North 8th Watchtower (北八楼, 888 m peak,
 * iconic 6-embrasure enemy-facing facade with arched stone voussoirs, entrance portals,
 * rooftop stairwell & battlements), and supporting Yanshan granite mountain ridge.
 * Model proportion (not a measured N7–N8 length): 135 m span -> 10.0 units (UNIT = 10 / 135 ≈ 0.074074).
 */
const UNIT = 10.0 / 135.0;
/**
 * 好汉坡（北七楼→北八楼）相对爬升补偿：公开资料记载该段约 34 m 高差、
 * 最陡台阶坡度 45–60°。在现有 10 u 横向包络与 architectureBuilders 的高度/宽高比
 * guardrail（maxH 4.10、maxAspect 0.46）内可增加约 0.46 u（≈6.2 m），使段内高差由
 * 21.7 m 提升到约 27.9 m；34 m 口径需集成方放宽 guardrail 或加长墙段后再实现。
 */
const HERO_RISE_BOOST = 0.46;
/**
 * 北八楼→北九楼方向的“反坡”：官方游览资料描述为约 70° 陡降。
 * 本模型只截到北八楼东侧 25 m 尾部，取 1.10 u（≈14.9 m）跌幅、约 31° 坡，
 * 表达“登顶后立即陡降”的反坡关系，不伪造 70° 落差的完整北九楼段。
 */
const HEROSLOPE_REVERSE_DROP = 1.10;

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
  let climb: number;
  if (t <= 0) {
    climb = 0.42 + t * 0.45 + 0.14 * Math.sin(t * Math.PI * 2.1);
  } else if (t <= 0.80) {
    // 好汉坡：在既有 2.28 曲线上自北七楼起叠加递增补偿，终点（北八楼）高 +HERO_RISE_BOOST，
    // 越接近北八楼越陡，表达“台阶高且密”的最后冲顶段。
    const heroT = THREE.MathUtils.clamp((t - 0.22) / 0.58, 0, 1);
    climb =
      0.42 +
      2.28 * Math.pow(t / 0.80, 1.32) +
      0.14 * Math.sin(t * Math.PI * 2.1) +
      HERO_RISE_BOOST * Math.pow(heroT, 1.6);
  } else {
    climb = 2.70 + HERO_RISE_BOOST - HEROSLOPE_REVERSE_DROP * Math.pow((t - 0.80) / 0.20, 1.15);
  }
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

/**
 * 北八楼垛口的四角星形瞭望孔砖框（实景 2019 Wikimedia Commons 近景可见：
 * 每个垛子上部开四角星孔，孔下有一整排小方射孔）。用带凹多边形孔的挤出框代替
 * 旧版的“左右砖墩 + 顶砖”方孔，让瞭望孔失去方正、呈真实星形剪影。
 */
function starPiercedMerlon(width: number, height: number, depth: number) {
  const panel = new THREE.Shape();
  panel.moveTo(-width / 2, 0);
  panel.lineTo(width / 2, 0);
  panel.lineTo(width / 2, height);
  panel.lineTo(-width / 2, height);
  panel.closePath();
  const hole = new THREE.Path();
  const rx = width * 0.165;
  const ry = height * 0.17;
  const cy = height * 0.66;
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 4;
    const f = k % 2 === 0 ? 1 : 0.34;
    const x = Math.cos(a) * rx * f;
    const y = cy + Math.sin(a) * ry * f;
    if (k === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  panel.holes.push(hole);
  return new THREE.ExtrudeGeometry(panel, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

interface WatchtowerDetailOptions {
  /** 北八楼：垛口用四角星瞭望孔（而非方孔）。 */
  starLoopholes?: boolean;
  /** 北八楼：面向登城道的一面为三座盲拱砖券（非开窗）。 */
  rearBlindArcade?: boolean;
  /** 额外砖作细部（窗下腰线、叠涩砖牙）输出桶。 */
  detailBrickOut?: Batch;
  /** 额外暗孔输出桶（垛口下一排小方射孔）。 */
  detailDarkOut?: Batch;
  /** 盲拱券输出桶（单独成网，便于近景审查）。 */
  arcadeOut?: Batch;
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
  options: WatchtowerDetailOptions = {},
) {
  const L = lengthM * UNIT;
  const W = widthM * UNIT;
  const baseH = 5.4 * UNIT;
  const upperH = (bodyHeightM - 5.4) * UNIT;
  const parapetH = 1.65 * UNIT;
  const wallHalfT = 0.041; // frameWithHole 的墙片厚 0.082，外皮位于 offsetZ + 0.041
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

  let archVoussoirCount = 0;
  let starLoopholeCount = 0;
  let corbelDentilCount = 0;
  let secondaryLoopholeCount = 0;
  let sillCourseSides = 0;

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
      // 注意：券脸、窗台要压在砖墙面（offsetZ + wallHalfT）之外，旧版 z=offsetZ+0.012 实际被墙面吞没。
      stoneBaseOut.push(
        place(
          box(holeW + 0.036, 0.024, 0.036, cx, holeBottom - 0.008, offsetZ + wallHalfT + 0.006).rotateY(rotY),
        ),
      );
      // 双层砖砌券脸（实景可见两圈同心砖券）：旧版是浅色花岗岩单圈 5 块。
      // 券脸改用青砖，与水平砖缝读成一体；每圈 7 块楔形券砖。
      for (let tier = 0; tier < 2; tier++) {
        const ringRadius = r + (tier === 0 ? 0.007 : 0.023);
        const ringLength = tier === 0 ? 0.030 : 0.025;
        for (let v = 0; v < 7; v++) {
          const am = ((v + 0.5) / 7) * Math.PI;
          const vx = cx + Math.cos(am) * ringRadius;
          const vy = holeBottom + holeH - r + Math.sin(am) * ringRadius;
          brickOut.push(
            place(
              new THREE.BoxGeometry(ringLength, 0.016, 0.024)
                .rotateZ(am - Math.PI / 2)
                .translate(vx, vy, offsetZ + wallHalfT + 0.007)
                .rotateY(rotY),
            ),
          );
          archVoussoirCount++;
        }
      }
    }
  };

  // 南面（登城一面）的盲拱券廊：实景近景为三座带双层砖券的大盲拱（券内砖砌封实，不见开窗）。
  const buildBlindArcade = (span: number, count: number, offsetZ: number, rotY: number, out: Batch) => {
    const segW = span / count;
    const archW = segW * 0.60;
    const r = archW / 2;
    const bottomY = baseH + upperH * 0.08;
    const springH = Math.max(0.03, upperH * 0.60 - r);
    const faceZ = offsetZ + wallHalfT;
    for (let i = 0; i < count; i++) {
      const cx = -span / 2 + (i + 0.5) * segW;
      // 整面砖墙：旧版 buildPiercedFace 每段自带整片墙；换成盲拱后必须补回，否则券后直接见黑
      out.push(place(box(segW, upperH, wallHalfT * 2, cx, baseH + upperH / 2, offsetZ).rotateY(rotY)));
      // 券内砖砌封板：凸出外墙面 0.004，砖色与楼身一致，读作盲拱而不是黑暗洞口
      out.push(
        place(
          relief(semicircularArch(archW, springH, bottomY, cx, 18), 0.006)
            .translate(0, 0, faceZ - 0.001)
            .rotateY(rotY),
        ),
      );
      // 两圈同心券砖（每圈 9 块） + 两侧竖砖券脚，压在外墙皮之外
      for (let tier = 0; tier < 2; tier++) {
        const ringRadius = r + (tier === 0 ? 0.008 : 0.026);
        for (let v = 0; v < 9; v++) {
          const am = ((v + 0.5) / 9) * Math.PI;
          const vx = cx + Math.cos(am) * ringRadius;
          const vy = bottomY + springH + Math.sin(am) * ringRadius;
          out.push(
            place(
              new THREE.BoxGeometry(tier === 0 ? 0.040 : 0.032, 0.018, 0.028)
                .rotateZ(am - Math.PI / 2)
                .translate(vx, vy, faceZ + 0.007)
                .rotateY(rotY),
            ),
          );
        }
      }
      for (const sx of [-1, 1]) {
        const jambH = springH / 5;
        for (let j = 0; j < 5; j++) {
          out.push(
            place(
              box(0.030, jambH * 0.94, 0.022, cx + sx * (r + 0.014), bottomY + jambH * (j + 0.5), faceZ + 0.007).rotateY(rotY),
            ),
          );
        }
      }
    }
  };

  // North (enemy-facing) & South facades
  buildPiercedFace(L, frontArches, W / 2, 0, false);
  if (options.rearBlindArcade) {
    buildBlindArcade(L, 3, W / 2, Math.PI, options.arcadeOut ?? brickOut);
  } else {
    buildPiercedFace(L, Math.max(3, frontArches - 1), W / 2, Math.PI, false);
  }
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

  // ---- 北八楼近景细部：窗下挑砖腰线、叠涩齿状砖牙、垛口下一排小方射孔 ----
  if (options.detailBrickOut) {
    // 箭窗窗台下的连续挑砖腰线（四面）
    const sillBandY = baseH + upperH * 0.22 - 0.036;
    options.detailBrickOut.push(
      place(box(L + 0.028, 0.022, 0.026, 0, sillBandY, W / 2 + wallHalfT + 0.002)),
      place(box(L + 0.028, 0.022, 0.026, 0, sillBandY, -(W / 2 + wallHalfT + 0.002))),
      place(box(0.026, 0.022, W + 0.028, L / 2 + wallHalfT + 0.002, sillBandY, 0)),
      place(box(0.026, 0.022, W + 0.028, -(L / 2 + wallHalfT + 0.002), sillBandY, 0)),
    );
    sillCourseSides = 4;

    if (options.starLoopholes) {
      // 实景照片：垛口砖檐下是一圈连续的小挑砖牙子（齿状叠涩），不是光板三皮砖
      const longDentils = Math.max(14, Math.floor(L / 0.052));
      const shortDentils = Math.max(12, Math.floor(W / 0.052));
      for (const sz of [-1, 1]) {
        for (let d = 0; d < longDentils; d++) {
          const dx = -L / 2 + (d + 0.5) * (L / longDentils);
          options.detailBrickOut.push(
            place(box(0.019, 0.024, 0.026, dx, roofY - 0.034, sz * (W / 2 + wallHalfT + 0.004))),
          );
        }
      }
      for (const sx of [-1, 1]) {
        for (let d = 0; d < shortDentils; d++) {
          const dz = -W / 2 + (d + 0.5) * (W / shortDentils);
          options.detailBrickOut.push(
            place(box(0.026, 0.024, 0.019, sx * (L / 2 + wallHalfT + 0.004), roofY - 0.034, dz)),
          );
        }
      }
      corbelDentilCount = 2 * longDentils + 2 * shortDentils;
    }
  }
  if (options.starLoopholes && options.detailDarkOut) {
    // 垛口下一整排小方射孔（长面 7 个、短面 5 个，2019 近景可逐一数出）
    const leafH = 0.024;
    const leafY = roofY - 0.072;
    const longLeaves = frontArches + 1;
    const shortLeaves = sideArches + 2;
    for (const sz of [-1, 1]) {
      for (let q = 0; q < longLeaves; q++) {
        const qx = -L / 2 + (q + 0.5) * (L / longLeaves);
        options.detailDarkOut.push(
          place(box(0.030, leafH, 0.012, qx, leafY, sz * (W / 2 + wallHalfT + 0.001))),
        );
      }
    }
    for (const sx of [-1, 1]) {
      for (let q = 0; q < shortLeaves; q++) {
        const qz = -W / 2 + (q + 0.5) * (W / shortLeaves);
        options.detailDarkOut.push(
          place(box(0.012, leafH, 0.030, sx * (L / 2 + wallHalfT + 0.001), leafY, qz)),
        );
      }
    }
    secondaryLoopholeCount = 2 * longLeaves + 2 * shortLeaves;
  }

  // Upper crenellated battlements (垛口) WITH authentic hollow peepholes (瞭望口) in each merlon!
  const merlonsL = Math.max(5, frontArches + 2);
  const merlonsW = Math.max(4, sideArches + 2);
  const mwL = (L / merlonsL) * 0.68;
  const mwW = (W / merlonsW) * 0.68;
  const addHollowMerlonX = (mx: number, mz: number, mw: number) => {
    const baseY = roofY + parapetH * 0.42;
    const topH = parapetH * 0.58;
    if (options.starLoopholes) {
      brickOut.push(place(starPiercedMerlon(mw, topH, 0.056).translate(mx, baseY, mz)));
      starLoopholeCount++;
      return;
    }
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
    if (options.starLoopholes) {
      brickOut.push(
        place(starPiercedMerlon(mw, topH, 0.056).rotateY(Math.PI / 2).translate(mx, baseY, mz)),
      );
      starLoopholeCount++;
      return;
    }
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

  return {
    frontEmbrasures: frontArches,
    rearEmbrasures: options.rearBlindArcade ? 0 : Math.max(3, frontArches - 1),
    sideEmbrasures: sideArches,
    rearBlindArches: options.rearBlindArcade ? 3 : 0,
    archRingTiers: 2,
    archVoussoirs: archVoussoirCount,
    starLoopholes: starLoopholeCount,
    corbelDentils: corbelDentilCount,
    secondaryLoopholes: secondaryLoopholeCount,
    sillCourseSides,
    merlonsLongFace: merlonsL,
    merlonsShortFace: merlonsW,
  };
}

export function buildBadalingGreatWall(ctx: ArchitectureBuilderContext) {
  const mountain = stone(ctx, 0x565749, 0.94, 0.0, 'sandstone');
  const mountainRock = stone(ctx, 0x776e5e, 0.92, 0.0, 'sandstone');
  const granite = stone(ctx, 0xbdb7ab, 0.82, 0.0, 'masonry');
  const greyBrick = stone(ctx, 0x7f7a71, 0.86, 0.0, 'masonry');
  const paving = stone(ctx, 0x908b80, 0.88, 0.0, 'masonry');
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
  const ridgeMesh = add('c01-yanshan-mountain-ridge', skirtParts, mountain, 'foundation', [0, -0.35, 0]);
  if (ridgeMesh) {
    let horizontal = 0;
    let alongSlope = 0;
    let prev = wallSpinePoint(0);
    for (let i = 1; i <= 480; i++) {
      const cur = wallSpinePoint(i / 480);
      horizontal += Math.hypot(cur[0] - prev[0], cur[2] - prev[2]);
      alongSlope += Math.hypot(cur[0] - prev[0], cur[1] - prev[1], cur[2] - prev[2]);
      prev = cur;
    }
    ridgeMesh.userData = {
      spineHorizontalLengthM: horizontal / UNIT,
      spineLengthM: alongSlope / UNIT,
      ridgeWidthM: (2 * ridgeHalfW) / UNIT,
    };
  }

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

  // 2019/2026 官方与 Commons 实景：燕山山脊两坡覆盖密集灌木与山杏、荆条等小乔木（夏季深绿，冬季褐枝）。
  // 旧模型只有 18 块小石块，山坡几近光秃。补一层确定性的低模植被，严格退到城墙与敌楼走廊之外。
  const foliageDark = stone(ctx, 0x33452d, 0.96, 0.0, 'sandstone');
  const foliageLight = stone(ctx, 0x55613a, 0.96, 0.0, 'sandstone');
  const trunkMaterial = stone(ctx, 0x4c4034, 0.95, 0.0, 'sandstone');
  const darkFoliage: Batch = [];
  const lightFoliage: Batch = [];
  const trunkParts: Batch = [];
  const frac = (value: number) => value - Math.floor(value);
  const rnd = (index: number, salt: number) => frac(Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453);
  const countsByTone = [
    { shrub: 0, tree: 0 },
    { shrub: 0, tree: 0 },
  ];
  for (let i = 0; i < 800; i++) {
    const u = 0.012 + frac(i * 0.61803398875 + 0.13) * 0.976;
    const side = i % 2 === 0 ? 1 : -1;
    const sAbs = 0.215 + 0.755 * rnd(i, 1.7);
    const [sx, sy, sz] = wallSpinePoint(u);
    const s = side * sAbs;
    const ty = evalTerrainY(u, s, sy);
    const pz = sz + s * ridgeHalfW;
    const tone = rnd(i, 5.5) < 0.46 ? 1 : 0;
    const target = tone === 1 ? lightFoliage : darkFoliage;
    if (sAbs > 0.33 && rnd(i, 2.3) < 0.42) {
      // 小乔木：细树干 + 两团低分段树冠
      const h = 0.11 + rnd(i, 3.1) * 0.11;
      const radius = 0.042 + rnd(i, 4.3) * 0.035;
      trunkParts.push(
        new THREE.CylinderGeometry(0.006, 0.010, h * 0.62, 5).translate(sx, ty + h * 0.31 - 0.01, pz),
      );
      target.push(
        new THREE.IcosahedronGeometry(1, 0)
          .scale(radius * 1.15, radius * 1.34, radius * 1.05)
          .rotateY(rnd(i, 6.2) * Math.PI)
          .translate(sx, ty + h * 0.72, pz),
        new THREE.IcosahedronGeometry(1, 0)
          .scale(radius * 0.72, radius * 0.82, radius * 0.72)
          .rotateY(rnd(i, 7.4) * Math.PI)
          .translate(
            sx + radius * (rnd(i, 8.1) - 0.5) * 1.05,
            ty + h * 0.59,
            pz + radius * (rnd(i, 9.4) - 0.5) * 1.05,
          ),
      );
      countsByTone[tone].tree++;
    } else {
      // 贴地灌木团：压扁二十面体，高约为半径的 0.6
      const radius = 0.030 + rnd(i, 4.8) * 0.048;
      target.push(
        new THREE.IcosahedronGeometry(1, 0)
          .scale(radius * 1.35, radius * 0.62, radius * 1.18)
          .rotateY(rnd(i, 6.5) * Math.PI)
          .translate(sx, ty + radius * 0.28, pz),
      );
      countsByTone[tone].shrub++;
    }
  }
  const darkFoliageMesh = add('c01-yanshan-foliage-dark', darkFoliage, foliageDark, 'foundation', [0, -0.23, 0]);
  const lightFoliageMesh = add('c01-yanshan-foliage-light', lightFoliage, foliageLight, 'foundation', [0, -0.23, 0]);
  const trunkMesh = add('c01-yanshan-tree-trunks', trunkParts, trunkMaterial, 'foundation', [0, -0.2, 0]);
  if (darkFoliageMesh) darkFoliageMesh.userData = { ...countsByTone[0], foliageTone: 'dark' };
  if (lightFoliageMesh) lightFoliageMesh.userData = { ...countsByTone[1], foliageTone: 'light' };
  if (trunkMesh) trunkMesh.userData = { trunkCount: countsByTone[0].tree + countsByTone[1].tree };

  // 北八楼西南侧的大片风化花岗岩崖体（Daniel Case 实拍：楼下突出的大块暖色崖壁）。
  // 旧模型只有 0.2–0.4 m 的小卵石；补 8 块有倾角的大岩板，最高约 8 m。
  const cragMaterial = stone(ctx, 0x958872, 0.92, 0.0, 'sandstone');
  const cragParts: Batch = [];
  const cragT = 0.685;
  const cragS = 0.5;
  const [cragX, cragSpineY, cragSpineZ] = wallSpinePoint(cragT);
  const cragBaseY = evalTerrainY(cragT, cragS, cragSpineY);
  const cragZ = cragSpineZ + cragS * ridgeHalfW;
  const cragSpecs: Array<[number, number, number, number, number, number, number, number]> = [
    [0.00, 0.20, 0.00, 0.30, 0.26, 0.24, 0.10, 0.18],
    [-0.20, 0.13, 0.06, 0.20, 0.18, 0.18, 0.62, 0.22],
    [0.20, 0.11, 0.08, 0.18, 0.16, 0.16, 0.95, -0.28],
    [0.05, 0.42, 0.01, 0.15, 0.17, 0.14, 0.35, 0.20],
    [-0.14, 0.32, -0.03, 0.13, 0.14, 0.12, 0.89, -0.20],
    [0.25, 0.29, 0.08, 0.10, 0.12, 0.10, 0.30, 0.42],
    [-0.31, 0.07, 0.00, 0.11, 0.10, 0.10, 0.20, 0.10],
    [0.12, 0.01, 0.22, 0.15, 0.09, 0.12, 0.60, 0.10],
  ];
  for (const [dx, dy, dz, sx, sy, sz, ry, rz] of cragSpecs) {
    cragParts.push(
      new THREE.DodecahedronGeometry(1, 0)
        .scale(sx, sy, sz)
        .rotateZ(rz)
        .rotateY(ry)
        .translate(cragX + dx, cragBaseY + dy, cragZ + dz),
    );
  }
  const cragMesh = add('c01-yanshan-great-granite-crag', cragParts, cragMaterial, 'foundation', [0, -0.28, 0]);
  if (cragMesh) {
    const cragBox = new THREE.Box3().setFromObject(cragMesh);
    cragMesh.userData = {
      cragCount: cragSpecs.length,
      cragHeightM: cragBox.getSize(new THREE.Vector3()).y / UNIT,
    };
  }

  // 2. CONTINUOUS CLIMBING CURTAIN WALL (墙体: 7.6m high, 6.5m base, 5.8m top)
  const wallH = 7.6 * UNIT;
  const wallBaseHalf = 3.25 * UNIT;
  const wallTopHalf = 2.90 * UNIT;
  const merlonH = 1.85 * UNIT;
  const innerParapetH = 1.08 * UNIT;

  const wallGranite: Batch = [];
  const wallFooting: Batch = [];
  const wallBrick: Batch = [];
  const deckSteps: Batch = [];
  const battlements: Batch = [];
  const stoneDetails: Batch = [];
  const wallShootingHoles: Batch = [];
  const drainSpouts: Batch = [];
  const innerDrainHoles: Batch = [];
  const segCount = 54;
  let outerCrenelCount = 0;
  let shootingHoleCount = 0;
  let spoutCount = 0;
  let drainHoleCount = 0;
  let treadCount = 0;
  let crenelPitchSum = 0;
  let crenelToothSum = 0;

  const sectionPts = (t: number) => {
    const s = sampleSpine(t);
    const nx = Math.sin(s.yaw);
    const nz = Math.cos(s.yaw);
    return { s, nx, nz };
  };

  // 墙脚接坡用的山脊表面查询：与 c01 山脊网格同源的 evalTerrainY。
  // 旧条石基脚底边按脊线 y−0.18 拉平，山脊随横向落差下降后在 60/110 个底边顶点处悬空
  // （最甚 1.49 m）。既有 fidelity 测试要按 55×4 顶点读条石基脚量墙高，不能改它的几何；
  // 因此另做一圈略外挑的贴坡石脚裙（见 c02-curtain-wall-terrain-footing）。
  const terrainAtXZ = (x: number, z: number) => {
    const t = THREE.MathUtils.clamp((x + 4.65) / 9.3, 0, 1);
    const sp = wallSpinePoint(t);
    const s = (z - sp[2]) / ridgeHalfW;
    return evalTerrainY(t, s, sp[1]);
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

  // 贴坡石脚裙（本轮修正）：上口压入条石基脚内部（sy−0.09、略外挑 0.07×半宽），
  // 下口逐点落到同一套山脊面以下 0.06 u，两侧随横坡各自起伏，24 段之间的悬缝全部封住。
  // 材质/拆解层/抬升向量与条石基脚一致（granite / structure / [0,0.22,0]）。
  {
    const wTop = wallBaseHalf * 1.07;
    const wBot = wallBaseHalf * 1.13;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segCount; i++) {
      const t = i / segCount;
      const { s, nx, nz } = sectionPts(t);
      const xL = s.x - nx * wBot;
      const zL = s.z - nz * wBot;
      const xR = s.x + nx * wBot;
      const zR = s.z + nz * wBot;
      const yL = terrainAtXZ(xL, zL) - 0.06;
      const yR = terrainAtXZ(xR, zR) - 0.06;
      const yTop = s.y - 0.09;
      pos.push(
        xL, yL, zL,
        xR, yR, zR,
        s.x + nx * wTop, yTop, s.z + nz * wTop,
        s.x - nx * wTop, yTop, s.z - nz * wTop,
      );
      if (i < segCount) {
        const a = i * 4;
        const b = a + 4;
        idx.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
        idx.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
        idx.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
      }
    }
    idx.push(0, 1, 2, 0, 2, 3);
    const e = segCount * 4;
    idx.push(e + 0, e + 3, e + 2, e + 0, e + 2, e + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    wallFooting.push(g);
  }

  // Continuous inner parapet (宇墙) + brick coping (A03 脊砖), outer battlements with hollow peepholes (瞭望口) & lower arrow slits,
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
      // Inner low parapet (宇墙) + top brick coping (A03 脊砖；与墙身同为青砖)
      battlements.push(
        bar(
          [p0.s.x - p0.nx * (wallTopHalf - 0.022), p0.s.y + wallH + innerParapetH * 0.48, p0.s.z - p0.nz * (wallTopHalf - 0.022)],
          [p1.s.x - p1.nx * (wallTopHalf - 0.022), p1.s.y + wallH + innerParapetH * 0.48, p1.s.z - p1.nz * (wallTopHalf - 0.022)],
          innerParapetH,
          0.036,
        ),
      );
      stoneDetails.push(
        bar(
          [p0.s.x - p0.nx * (wallTopHalf - 0.022), p0.s.y + wallH + innerParapetH + 0.008, p0.s.z - p0.nz * (wallTopHalf - 0.022)],
          [p1.s.x - p1.nx * (wallTopHalf - 0.022), p1.s.y + wallH + innerParapetH + 0.008, p1.s.z - p1.nz * (wallTopHalf - 0.022)],
          0.016,
          0.048,
        ),
      );

      // Outer battlement lower breastwork (垛墙)
      battlements.push(
        bar(
          [p0.s.x + p0.nx * (wallTopHalf - 0.024), p0.s.y + wallH + merlonH * 0.24, p0.s.z + p0.nz * (wallTopHalf - 0.024)],
          [p1.s.x + p1.nx * (wallTopHalf - 0.024), p1.s.y + wallH + merlonH * 0.24, p1.s.z + p1.nz * (wallTopHalf - 0.024)],
          merlonH * 0.48,
          0.044,
        ),
      );

      // 外侧垛墙下部每隔一垛开一处方形射孔（八达岭志书：墙下部砌有射孔，用以射箭投石）。
      outerCrenelCount++;
      if (outerCrenelCount % 2 === 1) {
        wallShootingHoles.push(
          new THREE.BoxGeometry(0.052, 0.032, 0.016)
            .rotateZ(pm.s.pitch)
            .rotateY(pm.s.yaw)
            .translate(
              pm.s.x + pm.nx * (wallTopHalf + 0.004),
              pm.s.y + wallH + merlonH * 0.30,
              pm.s.z + pm.nz * (wallTopHalf + 0.004),
            ),
        );
        shootingHoleCount++;
      }

      // Hollow crenellated merlon teeth (垛口) with authentic central square peephole (瞭望口)
      const segLen = Math.hypot(p1.s.x - p0.s.x, p1.s.z - p0.s.z);
      const toothLen = segLen * 0.66;
      crenelPitchSum += segLen;
      crenelToothSum += toothLen;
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

      // Projecting granite drainage gargoyle spouts (吐水嘴) + 宇墙根部出水孔，每 3 段成组
      if (i % 3 === 0) {
        drainSpouts.push(
          new THREE.BoxGeometry(0.028, 0.024, 0.105)
            .rotateY(pm.s.yaw)
            .translate(
              pm.s.x - pm.nx * (wallTopHalf + 0.030),
              pm.s.y + wallH + 0.030,
              pm.s.z - pm.nz * (wallTopHalf + 0.030),
            ),
        );
        spoutCount++;
        innerDrainHoles.push(
          new THREE.BoxGeometry(0.050, 0.032, 0.016)
            .rotateY(pm.s.yaw)
            .translate(
              pm.s.x - pm.nx * (wallTopHalf - 0.038),
              pm.s.y + wallH + 0.030,
              pm.s.z - pm.nz * (wallTopHalf - 0.038),
            ),
        );
        drainHoleCount++;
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
        treadCount++;
      }
      // A03 只记墙顶“用一层脊砖”，没有通长石质腰线；旧 granite stringcourse 删除，不再造无据腰线。
    }
  }

  add('c02-curtain-wall-granite-base', wallGranite, granite, 'structure', [0, 0.22, 0]);
  add('c02-curtain-wall-terrain-footing', wallFooting, granite, 'structure', [0, 0.22, 0]);
  add('c02-curtain-wall-brick-upper', wallBrick, greyBrick, 'structure', [0, 0.35, 0]);
  const treadMesh = add('c03-climbing-stair-treads', deckSteps, paving, 'facade', [0, 0.45, 0]);
  if (treadMesh) treadMesh.userData = { treadCount, stepRiseM: 0.034 / UNIT, stepDepthM: 0.072 / UNIT };
  const battleMesh = add('c04-crenellated-battlements', battlements, greyBrick, 'facade', [0, 0.62, 0]);
  if (battleMesh) {
    battleMesh.userData = {
      outerParapetHeightM: merlonH / UNIT,
      innerParapetHeightM: innerParapetH / UNIT,
      outerCrenelCount,
      crenelLoopholes: outerCrenelCount,
      innerCrenels: 0,
      crenelPitchM: crenelPitchSum / outerCrenelCount / UNIT,
      crenelGapM: (crenelPitchSum - crenelToothSum) / outerCrenelCount / UNIT,
      crenelWidthM: crenelToothSum / outerCrenelCount / UNIT,
    };
  }
  const shootMesh = add('c04-wall-shooting-loopholes', wallShootingHoles, recess, 'facade', [0, 0.66, 0], 'recess');
  if (shootMesh) shootMesh.userData = { shootingLoopholeCount: shootingHoleCount, outerSideOnly: true };
  const spoutMesh = add('c04-drainage-spouts', drainSpouts, granite, 'facade', [0, 0.56, 0]);
  if (spoutMesh) spoutMesh.userData = { spoutCount, spoutLengthM: 0.105 / UNIT };
  const drainHoleMesh = add('c04-inner-parapet-drain-holes', innerDrainHoles, recess, 'facade', [0, 0.58, 0], 'recess');
  if (drainHoleMesh) drainHoleMesh.userData = { drainHoleCount };
  add('c04-stone-drainage-and-copings', stoneDetails, greyBrick, 'facade', [0, 0.56, 0]);

  // 3. NORTH 7TH WALL PLATFORM (北七楼墙台, t=0.22) & NORTH 8TH WATCHTOWER (北八楼, t=0.80, 6 front embrasures)
  // A01 p.10–11：北七楼是 wall-affiliated fortress（墙台），与墙同高、顶部不筑楼、四边有开口，
  // 形制近北三楼（矩形基础在墙上、两门、四边射孔）。没有逐楼平面/台面/开口测绘（:26），
  // 沿用旧的 11.6×10.4 m 占位，只把形制从两层券窗砖楼改为低墙台，不伪造新尺寸。
  const n7Brick: Batch = [];
  const n7Stone: Batch = [];
  let n7PierOpeningSides = 0;
  let n7PierOpeningCount = 0;
  {
    const n7 = sampleSpine(0.22);
    const L = 11.6 * UNIT;
    const W = 10.4 * UNIT;
    const place = (g: THREE.BufferGeometry) => g.rotateY(n7.yaw).translate(n7.x, n7.y, n7.z);
    // 石砌收分墙台：台面与邻墙 brick-upper ring12 墙顶同高 = wallH（A01 “of the same height as wall”）。
    const b0: Plan[] = [[-L * 0.55, -W * 0.55], [L * 0.55, -W * 0.55], [L * 0.55, W * 0.55], [-L * 0.55, W * 0.55]];
    const b1: Plan[] = [[-L * 0.50, -W * 0.50], [L * 0.50, -W * 0.50], [L * 0.50, W * 0.50], [-L * 0.50, W * 0.50]];
    n7Stone.push(place(loftPlans(b0, b1, -0.32, wallH)));
    // 台面封顶（青砖面）。
    n7Brick.push(place(box(L, 0.020, W, 0, wallH - 0.010, 0)));

    // 四边矮女墙：每边各一排矩形墩口（pier openings）；两短边各留一个门洞。
    // 不是二层楼、券窗、券脸或屋顶梯口，也没有通高内膛。
    const parapet = (span: number, bays: number, offset: number, rotY: number, doorBay: number) => {
      const bayW = span / bays;
      for (let k = 0; k < bays; k++) {
        if (k === doorBay) continue;
        const cx = -span / 2 + (k + 0.5) * bayW;
        const hw = bayW * 0.46;
        const h = merlonH * 0.92;
        const outer: Plan[] = [[-hw, 0], [hw, 0], [hw, h], [-hw, h]];
        const hole: Plan[] = [
          [-bayW * 0.20, h * 0.28],
          [bayW * 0.20, h * 0.28],
          [bayW * 0.20, h * 0.58],
          [-bayW * 0.20, h * 0.58],
        ];
        n7Brick.push(
          place(
            frameWithHole(outer, hole, 0.034)
              .translate(0, 0, -0.017)
              .translate(cx, wallH, offset)
              .rotateY(rotY),
          ),
        );
        n7PierOpeningCount++;
      }
      n7PierOpeningSides++;
    };
    parapet(L, 4, W / 2 - 0.017, 0, -1);
    parapet(L, 4, W / 2 - 0.017, Math.PI, -1);
    parapet(W, 3, L / 2 - 0.017, Math.PI / 2, 1);
    parapet(W, 3, L / 2 - 0.017, -Math.PI / 2, 1);
  }
  const n7Meta = {
    wallPlatform: true,
    platformDeckU: wallH,
    pierOpeningSides: n7PierOpeningSides,
    pierOpenings: n7PierOpeningCount,
    platformDoorCount: 2,
    frontEmbrasures: 0,
    rearEmbrasures: 0,
    sideEmbrasures: 0,
    archRingTiers: 0,
    archVoussoirs: 0,
    rearBlindArches: 0,
    starLoopholes: 0,
    corbelDentils: 0,
    secondaryLoopholes: 0,
    sillCourseSides: 0,
  };

  const n8Brick: Batch = [];
  const n8Stone: Batch = [];
  const n8Void: Batch = [];
  const n8DetailBrick: Batch = [];
  const n8DetailDark: Batch = [];
  const n8Arcade: Batch = [];
  const n8Meta = watchtowerMeshParts(sampleSpine(0.80), 15.6, 11.4, 13.0, 6, 3, n8Brick, n8Stone, n8Void, {
    starLoopholes: true,
    rearBlindArcade: true,
    detailBrickOut: n8DetailBrick,
    detailDarkOut: n8DetailDark,
    arcadeOut: n8Arcade,
  });

  add('c05-north-7-tower-plinth', n7Stone, granite, 'structure', [0, 0.35, 0]);
  const n7Mesh = add('c05-north-7-tower-brick', n7Brick, greyBrick, 'crown', [0, 0.72, 0]);
  if (n7Mesh) n7Mesh.userData = { ...n7Mesh.userData, ...n7Meta };

  const n8Mesh = add('c06-north-8-tower-brick', n8Brick, greyBrick, 'crown', [0, 0.92, 0]);
  if (n8Mesh) n8Mesh.userData = { ...n8Mesh.userData, ...n8Meta };
  add('c06-north-8-tower-plinth', n8Stone, granite, 'structure', [0, 0.45, 0]);
  add('c06-north-8-tower-void', n8Void, recess, 'structure', [0, 0.65, 0], 'recess');

  const n8Dentils = add(
    'c06-north-8-tower-corbel-dentils-and-sill-course',
    n8DetailBrick,
    greyBrick,
    'crown',
    [0, 1.02, 0],
  );
  if (n8Dentils) n8Dentils.userData = { dentilCount: n8Meta.corbelDentils, sillCourseSides: n8Meta.sillCourseSides };
  const n8Leaves = add(
    'c06-north-8-tower-secondary-loopholes',
    n8DetailDark,
    recess,
    'crown',
    [0, 1.05, 0],
    'recess',
  );
  if (n8Leaves) n8Leaves.userData = { loopholeCount: n8Meta.secondaryLoopholes };
  const n8ArcadeMesh = add(
    'c06-north-8-tower-rear-blind-arcade',
    n8Arcade,
    greyBrick,
    'facade',
    [0, 0.9, 0],
  );
  if (n8ArcadeMesh) n8ArcadeMesh.userData = { archCount: n8Meta.rearBlindArches, archRingTiers: 2 };

  // A14（2026-11-02）：好汉碑在南四楼，不在北八楼旁；本段不再立 c07-hero-slope-stele。
}
