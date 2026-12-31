import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  lathe,
  sphere,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 30. YINGXIAN WOODEN PAGODA · SAKYAMUNI PAGODA OF FOGONG TEMPLE (应县木塔 / 佛宫寺释迦塔)
 *
 * v2 深度重做（严格对照 Wikimedia Commons 当代高清实景照片与 A01–A10 文献）：
 * - 目标年代：当代现状外观（辽清宁二年 1056 始建、金明昌 1194–1195 增修、1935 年改设二至五层
 *   全八面格扇门窗、当代修复八条铁链斜拉锚固顶檐八角与 2020 监测轻微东北倾斜现状）。
 * - 坐标系与尺度：+Z 为正南（南大月台、登地石阶、九块南匾），y = 0 为下层方台底面，
 *   UNIT = 0.1（1 u = 10 m），总高沿用 67.31 m（6.731 u；注明 CACH 2011 实测 65.84 m 与王南 66.67 m 差异）。
 * - 核心结构纠正：
 *   1. 按 A05 北测外槽柱头面阔均值（9553/9148/8800/8439/8004 mm）与 plinth-2013.jpg 远焦比例重塑敦实微收分塔身；
 *   2. 辽代平缓舒展屋檐（克制起翘、封闭暗褐檐底望板、垂脊末端单只垂兽、温暖烟灰陶瓦）；
 *   3. 2–5 层全八面 96 间退深暗木格扇门窗（无惨白灰泥墙），四正面当心间半开露深暗内腔；
 *   4. 首层沉稳暗砖红粉墙 + 青灰砖砌勒脚 + 南北双扇板门 + 副阶 24 根古木沧桑廊柱；
 *   5. 雄壮浅暖榆木色辽代斗拱（含转角 45° 角拱、1–2 层双抄双下昂、3–5 层卷头、平座下密集承托斗拱）
 *      与斑驳褪色土黄彩画阑额/普拍枋；
 *   6. 2.17 m 八角砖砌须弥座刹座 + 饱满鼓形覆钵 + 五重紧密相轮 + 竖立硕大镂空圆光 + 仰月 + 4 宝珠
 *      + 8 条自然微垂铁链锚固至顶层八角垂脊末端；
 *   7. 紧凑低矮的宋辽式素面华版勾栏与贴合台基转角的敦实角石浮雕坐狮（下 4 + 上 8 = 12 处）；
 *   8. 南面九块牌匾（按实景配色与略微前倾悬置；「金城」在右、「雁塔」在左；副阶「万古观瞻」蓝底金字）
 *      并附浏览器端楷体书法 CanvasTexture。
 */
const UNIT = 0.1;
const TOTAL_H = 67.31 * UNIT; // 6.731
const BASE_TOTAL_SPAN = 30.27 * UNIT; // 3.027 — 底层副阶柱圈对边总宽
const GROUND_OUTER_TOTAL_SPAN = 23.36 * UNIT; // 2.336 — 首层外槽通面阔（不含副阶）
const APOTHEM_K = Math.cos(Math.PI / 8); // 正八角内切半径 / 顶点半径
const ROT = Math.PI / 8;

const SQUARE_SIDE = 4.065; // 下层方台平均边长 40.65 m
const UPPER_R = (35.47 * UNIT) / (2 * APOTHEM_K); // 上层八角台基对边宽 35.47 m → 顶点半径 1.91962 u
const GROUND_OUTER_COL_R = GROUND_OUTER_TOTAL_SPAN / (2 * APOTHEM_K); // 1.26423 u
const VERANDA_COL_R = BASE_TOTAL_SPAN / (2 * APOTHEM_K); // 1.63820 u
const SUB_EAVE_BOTTOM_R = 2.02; // 副阶下檐最宽一檐，撑满台基方台（对齐 top-aerial.jpg）

const SPIRE_BASE_Y = 5.552;
const BRICK_PEDESTAL_H = 0.217; // A02：砖砌仰莲刹座高 2.17 m
const IRON_SPIRE_BASE_Y = SPIRE_BASE_Y + BRICK_PEDESTAL_H; // 5.769

type Batch = THREE.BufferGeometry[];

function octPlanAt(radius: number, cx: number, cz: number, rotation = ROT): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rotation + (i / 8) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]);
  }
  return pts;
}

/** 辽代平缓舒展屋面采样：克制翼角起翘与外撇。 */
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
  yOffset = 0,
): Point {
  const a0 = ROT + (side / 8) * Math.PI * 2;
  const a1 = ROT + ((side + 1) / 8) * Math.PI * 2;
  const edgeDist = Math.abs(u * 2 - 1);
  const r = THREE.MathUtils.lerp(bottomR, topR, v);
  const cornerFactor = Math.pow(edgeDist, 2.8) * Math.pow(1 - v, 2.4);
  const flare = 1 + 0.016 * cornerFactor;
  const x = cx + THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * r * flare;
  const z = cz + THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * r * flare;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.24) -
    sag * Math.sin(v * Math.PI) * (1 - 0.2 * v) +
    cornerLift * cornerFactor +
    yOffset;
  return [x, y, z];
}

/** 单面八角屋顶外壳（可生成上瓦面、下望板面或带封闭厚度的实体屋盖，法线朝外无退化面）。 */
function octagonalPagodaEaveLayer(
  bottomR: number,
  topR: number,
  y0: number,
  y1: number,
  cx: number,
  cz: number,
  sag: number,
  cornerLift: number,
  thickness: number,
  face: 'top' | 'bottom' | 'rim',
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uSteps = 10;
  const vSteps = 10;

  if (face === 'rim') {
    for (let side = 0; side < 8; side++) {
      const baseV = positions.length / 3;
      for (let iu = 0; iu <= uSteps; iu++) {
        const u = iu / uSteps;
        const pTop = evalPagodaRoofPt(bottomR, topR, y0, y1, cx, cz, sag, cornerLift, side, u, 0, 0);
        const pBot = evalPagodaRoofPt(bottomR, topR, y0, y1, cx, cz, sag, cornerLift, side, u, 0, -thickness);
        positions.push(...pTop, ...pBot);
      }
      for (let iu = 0; iu < uSteps; iu++) {
        const i0 = baseV + iu * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
  } else {
    const yOff = face === 'top' ? 0 : -thickness;
    for (let side = 0; side < 8; side++) {
      const baseVertex = positions.length / 3;
      for (let iu = 0; iu <= uSteps; iu++) {
        const u = iu / uSteps;
        for (let iv = 0; iv <= vSteps; iv++) {
          const v = iv / vSteps;
          positions.push(...evalPagodaRoofPt(bottomR, topR, y0, y1, cx, cz, sag, cornerLift, side, u, v, yOff));
        }
      }
      const stride = vSteps + 1;
      for (let iu = 0; iu < uSteps; iu++) {
        for (let iv = 0; iv < vSteps; iv++) {
          const i0 = baseVertex + iu * stride + iv;
          const i1 = i0 + 1;
          const i2 = i0 + stride;
          const i3 = i2 + 1;
          if (face === 'top') indices.push(i0, i1, i2, i1, i3, i2);
          else indices.push(i0, i2, i1, i1, i2, i3);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 构造倾斜圆柱（用于实测西南倾斜柱与悬链线铁链线段）。 */
function segmentCylinder(
  bottom: THREE.Vector3,
  top: THREE.Vector3,
  radiusBottom: number,
  radiusTop: number,
  sides = 8,
) {
  const height = bottom.distanceTo(top);
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, Math.max(0.001, height), sides);
  geo.translate(0, height / 2, 0);
  const dir = top.clone().sub(bottom).normalize();
  if (dir.y < -0.999999) {
    geo.rotateX(Math.PI);
  } else {
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
  }
  geo.translate(bottom.x, bottom.y, bottom.z);
  return geo;
}

/** 构造雕塑感蹲坐石狮（须弥基座 + 圆润躯干胸脯 + 前腿 + 狮首卷鬣 + 卷尾）。 */
function stoneLionAt(cx: number, baseY: number, cz: number, outAngle: number): Batch {
  const geos: Batch = [];
  const rot = outAngle - Math.PI / 2;
  const place = (g: THREE.BufferGeometry) => g.rotateY(-rot).translate(cx, baseY, cz);
  // 两层须弥角石座
  geos.push(
    place(box(0.155, 0.056, 0.155, 0, 0.028, 0)),
    place(box(0.132, 0.026, 0.132, 0, 0.069, 0)),
  );
  // 圆润椭球躯干与后臀
  const body = new THREE.SphereGeometry(0.044, 10, 8);
  body.scale(0.92, 1.05, 1.18);
  body.translate(0, 0.128, -0.008);
  const chest = new THREE.SphereGeometry(0.039, 10, 8);
  chest.scale(1.02, 1.10, 0.96);
  chest.translate(0, 0.162, 0.018);
  const head = new THREE.SphereGeometry(0.032, 10, 8);
  head.scale(1.0, 0.95, 1.08);
  head.translate(0, 0.210, 0.028);
  const mane = new THREE.SphereGeometry(0.037, 10, 8);
  mane.scale(1.12, 0.92, 0.88);
  mane.translate(0, 0.205, 0.012);
  const snout = new THREE.SphereGeometry(0.015, 8, 6);
  snout.scale(1.15, 0.78, 1.05);
  snout.translate(0, 0.202, 0.056);
  const tail = new THREE.SphereGeometry(0.014, 7, 6);
  tail.scale(0.75, 1.55, 0.75);
  tail.translate(0, 0.156, -0.056);
  geos.push(
    place(body),
    place(chest),
    place(head),
    place(mane),
    place(snout),
    place(tail),
    // 双前直腿与后蹲腿
    place(cylinder(0.014, 0.013, 0.068, -0.022, 0.082, 0.034, 8)),
    place(cylinder(0.014, 0.013, 0.068, 0.022, 0.082, 0.034, 8)),
    place(sphere(0.022, -0.028, 0.104, -0.022, 8, 6)),
    place(sphere(0.022, 0.028, 0.104, -0.022, 8, 6)),
  );
  return geos;
}

/** 构造八角环梁单段（配合角部圆柱盖块消除转角 V 形暗缝与错出小棱耳）。 */
function octRingBar(a: Plan, b: Plan, y: number, w: number, h: number, extend = 0.004): THREE.BufferGeometry {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const ex = (dx / len) * extend;
  const ez = (dz / len) * extend;
  return bar([a[0] - ex, y, a[1] - ez], [b[0] + ex, y, b[1] + ez], w, h);
}

/** 八角转角无缝包箍盖块（圆润衔接相邻两段环梁）。 */
function octCornerCap(p: Plan, y: number, w: number, h: number): THREE.BufferGeometry {
  return cylinder(w * 0.56, w * 0.56, h + 0.001, p[0], y - h / 2 - 0.0005, p[1], 10);
}

/** 浏览器端创建牌匾书法 CanvasTexture（Node 环境下返回 null）。 */
function createPlaqueCanvasTexture(
  ctx: ArchitectureBuilderContext,
  text: string,
  vertical: boolean,
  bgHex: string,
  fgHex: string,
  borderHex: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? 192 : 512;
  canvas.height = vertical ? 384 : 192;
  const ink = canvas.getContext('2d');
  if (!ink) return null;

  ink.fillStyle = bgHex;
  ink.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle aged grain wash
  ink.strokeStyle = 'rgba(0,0,0,0.06)';
  for (let i = 0; i < 24; i++) {
    const pos = ((i * 37) % 100) / 100;
    ink.beginPath();
    if (vertical) {
      ink.moveTo(pos * canvas.width, 0);
      ink.lineTo(pos * canvas.width, canvas.height);
    } else {
      ink.moveTo(0, pos * canvas.height);
      ink.lineTo(canvas.width, pos * canvas.height);
    }
    ink.stroke();
  }

  // Inner frame
  ink.strokeStyle = borderHex;
  ink.lineWidth = vertical ? 10 : 12;
  ink.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ink.fillStyle = fgHex;
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  if (vertical) {
    const fs = Math.floor((canvas.height / Math.max(2, text.length)) * 0.72);
    ink.font = `bold ${fs}px KaiTi, STKaiti, SimSun, serif`;
    [...text].forEach((ch, i) => {
      ink.fillText(ch, canvas.width / 2, ((i + 0.5) * (canvas.height - 36)) / text.length + 18);
    });
  } else {
    const fs = Math.min(Math.floor(canvas.height * 0.60), Math.floor((canvas.width * 0.80) / Math.max(1, text.length)));
    ink.font = `bold ${fs}px KaiTi, STKaiti, SimSun, serif`;
    // 传统古匾自右向左读
    [...text].reverse().forEach((ch, i) => {
      ink.fillText(ch, ((i + 0.5) * (canvas.width - 48)) / text.length + 24, canvas.height / 2 + 2);
    });
  }

  const map = ctx.texture(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function buildYingxianWoodenPagoda(ctx: ArchitectureBuilderContext) {
  // ── 调校至实景照片的古建沧桑 PBR 材质 ──
  const stonePlinth = stone(ctx, 0x9c907c, 0.88, 0.02, 'sandstone'); // 浅暖黄灰条石台基
  const agedBrick = stone(ctx, 0x877d6e, 0.90, 0.02, 'masonry'); // 月台石砖 & 青灰勒脚
  const plinthSkirtBrick = stone(ctx, 0x6b6a64, 0.90, 0.02, 'masonry'); // 首层墙根青灰砖勒脚
  const groundRedWall = stone(ctx, 0x7c3329, 0.86, 0.02, 'plaster'); // 首层暗砖红墙面
  const agedTimber = stone(ctx, 0x5c3024, 0.78, 0.03, 'timber'); // 2–5 层沧桑暗红褐木柱与梁枋
  const verandaTimber = stone(ctx, 0x5d4537, 0.84, 0.02, 'timber'); // 首层副阶古旧风化深褐灰木柱
  const dougongElm = stone(ctx, 0x7c5b3f, 0.78, 0.03, 'timber'); // 古旧风化榆木斗拱（沉稳暖褐）
  const darkWood = stone(ctx, 0x3f2419, 0.82, 0.02, 'timber'); // 格扇门窗深褐木框/棂心
  const interiorDark = stone(ctx, 0x16110e, 0.95, 0.01, 'masonry'); // 门洞深暗内腔
  const friezePaint = stone(ctx, 0x6d563c, 0.82, 0.03, 'plaster'); // 阑额褪色古旧彩画带
  const greyTile = stone(ctx, 0x4d4a44, 0.84, 0.03, 'masonry'); // 温暖深烟灰/青灰陶筒瓦（对齐实景）
  const eaveSoffit = stone(ctx, 0x3b2419, 0.88, 0.02, 'timber'); // 封闭暗褐檐底望板
  const ridgeStone = stone(ctx, 0x5c5851, 0.84, 0.03, 'sandstone'); // 垂脊与垂兽灰陶
  const spireBrick = stone(ctx, 0x666056, 0.92, 0.02, 'masonry'); // 2.17 m 八角暗灰褐风化砖须弥座
  const spireBrickWaist = stone(ctx, 0x4d4840, 0.92, 0.02, 'masonry'); // 砖须弥座缩进束腰（暗面层次）
  const ironSpire = stone(ctx, 0x343130, 0.68, 0.55, 'wroughtIron'); // 古旧锻铁哑光包浆塔刹与铁链
  const plaqueFrameMat = stone(ctx, 0x3a2a1e, 0.80, 0.04, 'timber'); // 牌匾古旧深木褐边框
  const shijiaBorderMat = stone(ctx, 0x4c4e4c, 0.82, 0.03, 'timber'); // 「释迦塔」牌首/垂带/匾舌青灰边
  const plaqueIvory = stone(ctx, 0xcabfae, 0.82, 0.02, 'timber'); // 象牙灰白底牌匾（Node 回退）
  const plaqueBlue = stone(ctx, 0x1d3f7a, 0.70, 0.04, 'timber'); // 「万古观瞻」蓝底金字横匾
  const plaqueDark = stone(ctx, 0x4b3f35, 0.76, 0.05, 'timber'); // 「峻极神工」暗褐底金字横匾
  const plaqueElm = stone(ctx, 0x9e927f, 0.78, 0.03, 'timber'); // 「释迦塔」榆木六拼板
  const lanternGlow = stone(ctx, 0x3d2e1e, 0.35, 0.12, 'architecturalGlass');

  // Ensure double-sided walls/soffits don't disappear from interior close angles
  groundRedWall.side = THREE.DoubleSide;
  agedTimber.side = THREE.DoubleSide;
  greyTile.side = THREE.DoubleSide;
  eaveSoffit.side = THREE.DoubleSide;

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

  // 2020 监测记录：整体自二层起轻微向东北方向偏移
  const driftAt = (storyIdx: number): [number, number] => {
    if (storyIdx <= 0) return [0, 0];
    const t = Math.min(1, storyIdx / 4);
    return [0.052 * Math.pow(t, 1.1), -0.036 * Math.pow(t, 1.1)];
  };

  // ── 1. 双层石砌台基（4.4 m）与月台、踏道、12 处转角角石坐狮 ──
  const plinthGeos: Batch = [];
  const stairGeos: Batch = [];
  const cornerStoneGeos: Batch = [];
  const squareHalf = SQUARE_SIDE / 2;

  // 下层方形台基（y = 0 .. 0.22，边长 40.65 m）
  plinthGeos.push(
    box(SQUARE_SIDE, 0.045, SQUARE_SIDE, 0, 0.0225, 0),
    box(SQUARE_SIDE - 0.08, 0.135, SQUARE_SIDE - 0.08, 0, 0.1125, 0),
    box(SQUARE_SIDE - 0.03, 0.04, SQUARE_SIDE - 0.03, 0, 0.20, 0),
  );
  // 上层八角须弥座台基（y = 0.22 .. 0.44，对边宽 35.47 m）
  plinthGeos.push(
    footprint(octPlanAt(UPPER_R, 0, 0), 0.22, 0.055),
    footprint(octPlanAt(UPPER_R - 0.055, 0, 0), 0.275, 0.11),
    footprint(octPlanAt(UPPER_R - 0.015, 0, 0), 0.385, 0.055),
  );

  // 月台与踏道：下层四面出长方形月台（仅南面设登地踏道）；上层东/西/南三面紧贴八角上层台基，北面缺
  const lowerMoonDepth = [0.30, 0.26, 0.24, 0.26]; // 南、东、北、西
  const lowerMoonWidth = [1.46, 1.00, 1.00, 1.00];
  const upperMoonDepth = [0.667, 0.26, 0, 0.26]; // 南月台实测 9.37×6.67 m；东西上层月台严格衔接八角台基至下层方台边缘内侧
  const upperMoonWidth = [0.937, 0.82, 0, 0.82];
  const groundFlightWidth = 0.94;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const put = (g: THREE.BufferGeometry) => g.rotateY(a);
    const ld = lowerMoonDepth[k];
    const lw = lowerMoonWidth[k];
    stairGeos.push(
      put(box(lw, 0.22, ld, 0, 0.11, squareHalf + ld / 2 - 0.01)),
      put(box(lw + 0.03, 0.022, ld + 0.012, 0, 0.221, squareHalf + ld / 2 - 0.01)),
    );
    const ud = upperMoonDepth[k];
    if (ud > 0) {
      const uw = upperMoonWidth[k];
      // 所有上层月台均从八角台基外边 (UPPER_R * APOTHEM_K) 向外延伸（略向内嵌 0.02 u 消除接缝）
      const innerEdge = UPPER_R * APOTHEM_K - 0.02;
      const baseDist = innerEdge + (ud + 0.02) / 2;
      stairGeos.push(
        put(box(uw, 0.22, ud + 0.02, 0, 0.33, baseDist)),
        put(box(uw + 0.024, 0.022, ud + 0.028, 0, 0.448, baseDist)),
      );
      // 上层月台两侧小踏道：全部稳坐在下层台面 y = 0.22 上，零悬挑
      for (const sx of [-1, 1]) {
        for (let s = 0; s < 3; s++) {
          const top = 0.44 - ((s + 0.5) * 0.22) / 3;
          stairGeos.push(
            put(box(0.056, top - 0.22, ud * 0.78, sx * (uw / 2 + (s + 0.5) * 0.056), (top + 0.22) / 2, innerEdge + ud * 0.48)),
          );
        }
      }
    }
    if (k === 0) {
      // 南面登地石阶（6 级宽阔条石台阶 + 垂带护石，紧贴下层南月台前缘）
      for (let s = 0; s < 6; s++) {
        const h = THREE.MathUtils.lerp(0.22, 0.036, s / 5);
        const z = squareHalf + ld - 0.01 + (s + 0.5) * 0.052;
        stairGeos.push(put(box(groundFlightWidth, h, 0.056, 0, h / 2, z)));
      }
      for (const sx of [-1, 1]) {
        const x = sx * (groundFlightWidth / 2 + 0.028);
        stairGeos.push(
          put(bar([x, 0.036, squareHalf + ld + 0.28], [x, 0.228, squareHalf + ld - 0.01], 0.056, 0.082)),
          put(box(0.072, 0.095, 0.072, x, 0.0475, squareHalf + ld + 0.295)),
        );
      }
    }
  }

  // 下层 4 角 + 上层 8 角角石与敦实浮雕坐狮（取代旧版“大白球雪人”）
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (squareHalf - 0.08);
      const cz = sz * (squareHalf - 0.08);
      cornerStoneGeos.push(...stoneLionAt(cx, 0.22, cz, Math.atan2(sz, sx)));
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = ROT + (i / 8) * Math.PI * 2;
    const cx = Math.cos(a) * (UPPER_R - 0.075);
    const cz = Math.sin(a) * (UPPER_R - 0.075);
    cornerStoneGeos.push(...stoneLionAt(cx, 0.44, cz, a));
  }

  const plinthMesh = add('c01-two-tier-stone-plinth', plinthGeos, stonePlinth, 'foundation', [0, -0.55, 0]);
  if (plinthMesh) {
    plinthMesh.userData.plinth = {
      lowerPlan: 'square',
      lowerPlanSides: 4,
      upperPlan: 'octagon',
      upperPlanSides: 8,
      lowerSquareSideM: 40.65,
      upperOctagonWidthM: 35.47,
      upperOctagonWidthBasis: 'across-flats',
      upperVertexRadiusM: 19.196,
      upperSideM: 14.692,
      heightM: 4.4,
      tierCount: 2,
    };
  }
  const stairMesh = add('c02-two-tier-moon-platforms-and-stairs', stairGeos, agedBrick, 'foundation', [0, -0.35, 0.35]);
  if (stairMesh) {
    stairMesh.userData.approaches = {
      lowerMoonPlatformCount: 4,
      upperMoonPlatformCount: 3,
      upperMoonPlatformSides: ['south', 'east', 'west'],
      northUpperMoonPlatformMissing: true,
      groundFlightCount: 1,
      groundFlightSide: 'south',
      groundFlightSteps: 6,
      upperFlankingStairFlightCount: 6,
      upperFlankingStepsPerFlight: 3,
      upperSouthMoonWidthM: 9.37,
      upperSouthMoonDepthM: 6.67,
    };
  }
  const cornerLionMesh = add('c11-plinth-corner-stones-and-lions', cornerStoneGeos, stonePlinth, 'foundation', [0, -0.45, 0]);
  if (cornerLionMesh) {
    cornerLionMesh.userData.cornerLions = {
      cornerStoneCount: 12,
      stoneLionCount: 12,
      cornersAzimuthDeg: [45, 135, 225, 315],
      upperCornerAzimuthDeg: [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5],
    };
  }

  // ── 2. 五明四暗六重檐塔身（按北测外槽柱圈均值与远焦正南实景比例重构） ──
  const groundWallGeos: Batch = [];
  const groundSkirtGeos: Batch = [];
  const upperWallGeos: Batch = [];
  const interiorVoidGeos: Batch = [];
  const verandaColGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const friezeGeos: Batch = [];
  const dougongGeos: Batch = [];
  const rafterGeos: Batch = [];
  const balconyGeos: Batch = [];
  const roofGeos: Batch = [];
  const soffitGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const groundDoorGeos: Batch = [];
  const groundDoorIronGeos: Batch = [];

  // 层高节奏严格对照 plinth-2013.jpg + full-fugong.jpg + A03/A05：
  // 1F 雄厚双檐底层 (0.44..2.00)；2F (2.00..2.96)；3F (2.96..3.89)；4F (3.89..4.76)；5F (4.76..5.552)
  const storyDefs = [
    {
      y0: 0.44, visH: 1.00, colH: 0.90, wallR: 1.22, colR: VERANDA_COL_R, eaveR: 1.75, eaveY0: 1.47, eaveY1: 1.70,
      mezTop: 2.00, hasSubEave: true, subColTop: 0.84, subEaveY0: 0.96, subEaveY1: 1.17,
    },
    {
      y0: 2.00, visH: 0.50, colH: 0.36, wallR: 1.14, colR: 1.195, eaveR: 1.66, eaveY0: 2.51, eaveY1: 2.72,
      mezTop: 2.96, hasSubEave: false, subColTop: 0, subEaveY0: 0, subEaveY1: 0,
    },
    {
      y0: 2.96, visH: 0.48, colH: 0.34, wallR: 1.095, colR: 1.150, eaveR: 1.57, eaveY0: 3.45, eaveY1: 3.66,
      mezTop: 3.89, hasSubEave: false, subColTop: 0, subEaveY0: 0, subEaveY1: 0,
    },
    {
      y0: 3.89, visH: 0.44, colH: 0.31, wallR: 1.048, colR: 1.103, eaveR: 1.48, eaveY0: 4.34, eaveY1: 4.54,
      mezTop: 4.76, hasSubEave: false, subColTop: 0, subEaveY0: 0, subEaveY1: 0,
    },
    {
      y0: 4.76, visH: 0.39, colH: 0.28, wallR: 0.992, colR: 1.046, eaveR: 1.40, eaveY0: 5.15, eaveY1: SPIRE_BASE_Y,
      mezTop: 0, hasSubEave: false, subColTop: 0, subEaveY0: 0, subEaveY1: 0,
    },
  ];

  // 2020 实测最重倾斜柱：二层西南侧外槽北平柱（柱高 2.805 m、柱底径 0.600 m、柱头东北偏 576.4 mm）
  const WORST_LEAN = { heightM: 2.805, headOffsetM: 0.5764, baseDiameterM: 0.600 };
  const leanRatio = WORST_LEAN.headOffsetM / WORST_LEAN.heightM;
  const LEAN_STORY = 1;
  const LEAN_SIDE = 2; // 西南面
  const LEAN_FRACTION = 2 / 3;
  const leanFaceA0 = ROT + (LEAN_SIDE / 8) * Math.PI * 2;
  const leanFaceA1 = leanFaceA0 + Math.PI / 4;
  const leanStoryDef = storyDefs[LEAN_STORY];
  const [leanDx, leanDz] = driftAt(LEAN_STORY);
  const leanBase = new THREE.Vector3(
    THREE.MathUtils.lerp(Math.cos(leanFaceA0), Math.cos(leanFaceA1), LEAN_FRACTION) * leanStoryDef.colR + leanDx,
    leanStoryDef.y0,
    THREE.MathUtils.lerp(Math.sin(leanFaceA0), Math.sin(leanFaceA1), LEAN_FRACTION) * leanStoryDef.colR + leanDz,
  );
  const LEAN_HEIGHT = 0.2805;
  const LEAN_HEAD_OFFSET = 0.05764;
  const leanTop = new THREE.Vector3(
    leanBase.x + Math.SQRT1_2 * LEAN_HEAD_OFFSET,
    leanBase.y + LEAN_HEIGHT,
    leanBase.z - Math.SQRT1_2 * LEAN_HEAD_OFFSET,
  );

  // A04：可见木柱底径 51–64 cm，56–57 cm 最多
  const VISIBLE_COLUMN_DIAMETER_CM = [56, 57, 57, 57, 64, 57, 56, 57, 51, 57, 57, 56, 64, 57, 56, 57, 57, 56, 51, 57, 57, 56, 64, 57];
  const visibleColumnRadius = (idx: number): [number, number] => {
    const dCm = VISIBLE_COLUMN_DIAMETER_CM[((idx % 24) + 24) % 24];
    const bottom = dCm / 2000;
    return [bottom, bottom * 0.90];
  };

  const eaveRecords: Array<{
    tier: number;
    kind: string;
    bottomRadius: number;
    topRadius: number;
    y0: number;
    y1: number;
  }> = [];
  let roofRibTotal = 0;
  const eaveIntervalsByTier: number[] = [];
  const eaveInnerRibsByTier: number[] = [];

  /** 构造一圈雄厚有厚度的辽代屋檐：瓦面 + 封闭暗褐望板 + 檐口立边 + 瓦垄 + 檐椽 + 垂脊与单只垂兽。 */
  const addEave = (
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
    kind: string,
  ) => {
    const thick = 0.024;
    roofGeos.push(octagonalPagodaEaveLayer(botR, topR, y0, y1, dx, dz, sag, lift, thick, 'top'));
    roofGeos.push(octagonalPagodaEaveLayer(botR, topR, y0, y1, dx, dz, sag, lift, thick, 'rim'));
    soffitGeos.push(octagonalPagodaEaveLayer(botR, topR, y0, y1, dx, dz, sag, lift, thick, 'bottom'));
    eaveRecords.push({ tier: eaveRecords.length + 1, kind, bottomRadius: botR, topRadius: topR, y0, y1 });

    // 控制瓦垄间距在视觉清晰且三角面经济的范围（~0.42–0.50 m 组垄，视觉密度极佳）
    const sideLen = 2 * botR * Math.sin(Math.PI / 8);
    const ribs = Math.max(18, Math.round(sideLen / 0.044));
    eaveIntervalsByTier.push(ribs);
    eaveInnerRibsByTier.push(ribs - 1);

    for (let side = 0; side < 8; side++) {
      const a0 = ROT + (side / 8) * Math.PI * 2;
      const a1 = ROT + ((side + 1) / 8) * Math.PI * 2;
      const roofPt = (u: number, v: number, off: number) =>
        new THREE.Vector3(...evalPagodaRoofPt(botR, topR, y0, y1, dx, dz, sag, lift, side, u, v, off));

      for (let k = 1; k < ribs; k++) {
        const u = k / ribs;
        const pEdge = evalPagodaRoofPt(botR, topR, y0, y1, dx, dz, sag, lift, side, u, 0.0);
        const course = [0, 0.25, 0.5, 0.75, 1.0].map((v) => roofPt(u, v, 0.006));
        tileRibGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(course), 6, 0.0085, 3));
        roofRibTotal++;
        // 浅灰白瓦当圆片点阵节奏
        ridgeGeos.push(box(0.022, 0.020, 0.020, pEdge[0], pEdge[1] + 0.003, pEdge[2]));

        // 檐椽：每隔一根瓦垄配一根粗壮圆木檐椽，内端接望板内缘/撩檐枋，外端严格齐平贴望板底面
        if (k % 2 === 1) {
          const rxIn = dx + THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), u) * rafterInR;
          const rzIn = dz + THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), u) * rafterInR;
          const tipX = pEdge[0] * 0.992 + dx * 0.008;
          const tipZ = pEdge[2] * 0.992 + dz * 0.008;
          const yIn = rafterY;
          const yOut = pEdge[1] - thick - 0.005;
          rafterGeos.push(bar([rxIn, yIn, rzIn], [tipX, yOut, tipZ], 0.017, 0.018));
        }
      }

      // 垂脊：简洁厚实的灰陶脊梁 + 末端单只垂兽（依 A04 去掉无依据的三连方块）
      const hip = Array.from({ length: 7 }, (_, i) => roofPt(0, i / 6, 0.014));
      ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 10, 0.023, 5));
      const pBeast = roofPt(0, 0.04, 0.036);
      const outDir = new THREE.Vector3(Math.cos(a0), 0, Math.sin(a0));
      const beastAng = Math.atan2(outDir.x, outDir.z);
      ridgeGeos.push(
        new THREE.BoxGeometry(0.032, 0.046, 0.056).rotateY(beastAng).translate(pBeast.x, pBeast.y, pBeast.z),
        new THREE.BoxGeometry(0.024, 0.024, 0.032).rotateY(beastAng).translate(pBeast.x + outDir.x * 0.015, pBeast.y + 0.022, pBeast.z + outDir.z * 0.015),
      );
      // 檐角铜风铎（带细吊杆严密插进翼角望板底部，零缝隙）
      const pTip = roofPt(0, 0.008, -thick);
      rafterGeos.push(
        cylinder(0.0035, 0.0035, 0.022, pTip.x, pTip.y - 0.018, pTip.z, 5),
        cylinder(0.012, 0.006, 0.030, pTip.x, pTip.y - 0.044, pTip.z, 6),
      );
    }
  };

  /** 在一段檐口边上布置雄壮连绵的辽代斗拱（含无缝转角枋、宽横拱、撩檐枋、双下昂与 45° 角拱）。 */
  const addDougongRing = (
    pts: Plan[],
    dx: number,
    dz: number,
    ringR: number,
    baseY: number,
    tierCount: number,
    clustersPerSide: number,
    hasXiaAng: boolean,
    scale = 1.0,
    withCorner = true,
  ) => {
    for (let i = 0; i < 8; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 8];
      const [rcx, rcz] = a;
      const [rnx, rnz] = b;
      const outX = ((rcx + rnx) * 0.5 - dx) / (ringR * APOTHEM_K);
      const outZ = ((rcz + rnz) * 0.5 - dz) / (ringR * APOTHEM_K);
      const frot = Math.atan2(outX, outZ);

      // 无缝八角阑额 + 普拍枋 + 圆润柱头转角包箍盖块（宽度严格包裹柱顶，杜绝窄梁切粗柱产生菱形凹痕！）
      dougongGeos.push(
        octRingBar(a, b, baseY - 0.018 * scale, 0.084 * scale, 0.048 * scale, 0.003),
        octCornerCap(a, baseY - 0.018 * scale, 0.084 * scale, 0.048 * scale),
      );
      friezeGeos.push(
        octRingBar(a, b, baseY - 0.056 * scale, 0.076 * scale, 0.040 * scale, 0.003),
        octCornerCap(a, baseY - 0.056 * scale, 0.076 * scale, 0.040 * scale),
      );
      // 贯通整面的撩檐枋（连接所有朵冠，形成雄壮连绵的辽构斗拱带！）
      const eavePurlinR = ringR * APOTHEM_K + 0.14 * scale;
      const lcx = dx + outX * eavePurlinR;
      const lcz = dz + outZ * eavePurlinR;
      const edgeLen = Math.hypot(rnx - rcx, rnz - rcz) * (eavePurlinR / (ringR * APOTHEM_K));
      dougongGeos.push(
        new THREE.BoxGeometry(edgeLen + 0.04, 0.032 * scale, 0.048 * scale)
          .rotateY(frot)
          .translate(lcx, baseY + 0.118 * scale, lcz),
      );

      for (let bIdx = 0; bIdx < clustersPerSide; bIdx++) {
        const f = bIdx === 0 ? 0.03 : bIdx === clustersPerSide - 1 ? 0.97 : (bIdx + 0.5) / clustersPerSide;
        if (bIdx === 0 && !withCorner) continue;
        const bx0 = THREE.MathUtils.lerp(rcx, rnx, f);
        const bz0 = THREE.MathUtils.lerp(rcz, rnz, f);
        const isCorner = bIdx === 0 || bIdx === clustersPerSide - 1;
        let dirX = outX;
        let dirZ = outZ;
        let cRot = frot;
        if (isCorner && bIdx === 0) {
          const len = Math.hypot(rcx - dx, rcz - dz) || 1;
          dirX = (rcx - dx) / len;
          dirZ = (rcz - dz) / len;
          cRot = Math.atan2(dirX, dirZ);
        } else if (isCorner) {
          const len = Math.hypot(rnx - dx, rnz - dz) || 1;
          dirX = (rnx - dx) / len;
          dirZ = (rnz - dz) / len;
          cRot = Math.atan2(dirX, dirZ);
        }
        const tx = Math.cos(cRot);
        const tz = -Math.sin(cRot);

        // 坐斗（庐斗）
        dougongGeos.push(
          new THREE.BoxGeometry(0.062 * scale, 0.034 * scale, 0.062 * scale)
            .rotateY(cRot)
            .translate(bx0 + dirX * 0.015 * scale, baseY + 0.012 * scale, bz0 + dirZ * 0.015 * scale),
        );
        // 加密加宽多跳外挑华拱与横拱（泥道拱 / 慢拱 / 令拱连成雄壮横带）
        const hops = Math.min(tierCount, 4);
        for (let t = 0; t < hops; t++) {
          const tf = hops > 1 ? t / (hops - 1) : 0;
          const reach = THREE.MathUtils.lerp(0.038, 0.145, tf) * scale;
          const bw = THREE.MathUtils.lerp(0.115, 0.210, tf) * scale;
          const bh = 0.026 * scale;
          const bd = THREE.MathUtils.lerp(0.068, 0.105, tf) * scale;
          const by = baseY + (0.032 + tf * 0.072) * scale;
          // 纵跳华拱
          dougongGeos.push(
            new THREE.BoxGeometry(0.038 * scale, bh, bd)
              .rotateY(cRot)
              .translate(bx0 + dirX * reach, by, bz0 + dirZ * reach),
          );
          // 宽厚横向泥道拱/令拱
          dougongGeos.push(
            new THREE.BoxGeometry(bw, bh * 0.88, 0.034 * scale)
              .rotateY(cRot)
              .translate(bx0 + dirX * (reach + 0.012 * scale) + tx * 0.002, by + 0.014 * scale, bz0 + dirZ * (reach + 0.012 * scale) + tz * 0.002),
          );
        }
        // 第一、二层檐双下昂尖嘴（修长锐利，明确区分 1–2 层与 3–5 层！）
        if (hasXiaAng) {
          dougongGeos.push(
            bar(
              [bx0 + dirX * 0.01, baseY + 0.080 * scale, bz0 + dirZ * 0.01],
              [bx0 + dirX * 0.255 * scale, baseY + 0.006 * scale, bz0 + dirZ * 0.255 * scale],
              0.026 * scale,
              0.028 * scale,
            ),
            bar(
              [bx0 + dirX * 0.022, baseY + 0.105 * scale, bz0 + dirZ * 0.022],
              [bx0 + dirX * 0.220 * scale, baseY + 0.036 * scale, bz0 + dirZ * 0.220 * scale],
              0.022 * scale,
              0.024 * scale,
            ),
          );
        }
      }
    }
  };

  const wallBands: Array<{ storey: number; y0: number; y1: number; wallRadius: number }> = [];
  const mezzanineBands: Array<{ afterStorey: number; y0: number; y1: number }> = [];
  const columnCounts: number[] = [];
  let upperFacadeBays = 0;
  const groundDoorFaces: string[] = [];

  for (let si = 0; si < storyDefs.length; si++) {
    const st = storyDefs[si];
    const [dx, dz] = driftAt(si);
    const yTop = st.y0 + st.visH;
    wallBands.push({ storey: si + 1, y0: st.y0, y1: yTop, wallRadius: st.wallR });

    if (si === 0) {
      // 首层暗砖红墙 + 0.09 u 高青灰砖砌勒脚（对齐 full-2025-a/b.jpg）
      groundSkirtGeos.push(footprint(octPlanAt(st.wallR + 0.012, dx, dz), st.y0, 0.09));
      groundWallGeos.push(footprint(octPlanAt(st.wallR, dx, dz), st.y0 + 0.09, st.visH - 0.09));
    } else {
      // 2–5 层内芯暗木壁墙（消灭旧版惨白大白墙！）
      upperWallGeos.push(footprint(octPlanAt(st.wallR, dx, dz), st.y0, st.visH));
    }

    const colPts = octPlanAt(st.colR, dx, dz);
    const ringR = si === 0 ? GROUND_OUTER_COL_R : st.colR;
    const ringPts = si === 0 ? octPlanAt(ringR, dx, dz) : colPts;
    let storeyColumns = 0;

    if (si === 0) {
      // 首层外槽柱圈（12 边圆润柱身承托首层上檐）
      for (let i = 0; i < 8; i++) {
        const [ix, iz] = ringPts[i];
        const [jx, jz] = ringPts[(i + 1) % 8];
        colGeos.push(cylinder(0.036, 0.032, st.visH, ix, st.y0, iz, 12));
        colBaseGeos.push(cylinder(0.050, 0.044, 0.038, ix, st.y0, iz, 12));
        for (const frac of [1 / 3, 2 / 3]) {
          const mx = THREE.MathUtils.lerp(ix, jx, frac);
          const mz = THREE.MathUtils.lerp(iz, jz, frac);
          colGeos.push(cylinder(0.031, 0.028, st.visH, mx, st.y0, mz, 12));
          colBaseGeos.push(cylinder(0.044, 0.038, 0.032, mx, st.y0, mz, 12));
        }
      }
      // 副阶檐下额枋（宽度 0.068 严格大于最大柱径 0.064，杜绝柱顶被窄梁切出菱形凹痕；柱脚通透不设地栿横木，对齐实景完整露出白色覆盆石柱础）
      for (let i = 0; i < 8; i++) {
        const a = colPts[i];
        const b = colPts[(i + 1) % 8];
        verandaColGeos.push(
          octRingBar(a, b, st.subColTop - 0.045, 0.068, 0.052, 0.003),
          octCornerCap(a, st.subColTop - 0.045, 0.068, 0.052),
        );
      }
    }

    // 外圈 24 根木柱（首层副阶用苍桑深灰褐古木色 verandaTimber，2–5 层用暗枣红褐 agedTimber）
    for (let i = 0; i < 8; i++) {
      const [cx, cz] = colPts[i];
      const [nx, nz] = colPts[(i + 1) % 8];
      const columnHeight = si === 0 ? st.subColTop - st.y0 : st.colH;
      const targetColBatch = si === 0 ? verandaColGeos : colGeos;
      const [vertexBottomR, vertexTopR] = visibleColumnRadius(i * 3);
      targetColBatch.push(cylinder(vertexBottomR, vertexTopR, columnHeight + (si === 0 ? 0.004 : 0), cx, st.y0, cz, 12));
      if (si === 0) {
        // 平直柱头垫块收口，彻底杜绝圆柱顶斜切暗影
        verandaColGeos.push(cylinder(vertexTopR * 1.12, vertexTopR * 1.16, 0.018, cx, st.subColTop - 0.072, cz, 12));
      }
      storeyColumns++;
      colBaseGeos.push(
        cylinder(si === 0 ? 0.056 : 0.040, si === 0 ? 0.046 : 0.035, si === 0 ? 0.044 : 0.026, cx, st.y0, cz, 12),
      );

      for (const [fracIdx, frac] of ([1 / 3, 2 / 3] as const).entries()) {
        if (si === LEAN_STORY && i === LEAN_SIDE && Math.abs(frac - LEAN_FRACTION) < 1e-6) continue;
        const ix = THREE.MathUtils.lerp(cx, nx, frac);
        const iz = THREE.MathUtils.lerp(cz, nz, frac);
        const [interBottomR, interTopR] = visibleColumnRadius(i * 3 + fracIdx + 1);
        targetColBatch.push(cylinder(interBottomR, interTopR, columnHeight + (si === 0 ? 0.004 : 0), ix, st.y0, iz, 12));
        if (si === 0) {
          verandaColGeos.push(cylinder(interTopR * 1.12, interTopR * 1.16, 0.018, ix, st.subColTop - 0.072, iz, 12));
        }
        storeyColumns++;
        colBaseGeos.push(
          cylinder(si === 0 ? 0.048 : 0.036, si === 0 ? 0.040 : 0.032, si === 0 ? 0.036 : 0.022, ix, st.y0, iz, 12),
        );
      }

      // ── 各层门窗立面（退深槽腔 + 格扇门窗 / 底层板门） ──
      const faceAngle = Math.PI / 4 + (i * Math.PI) / 4;
      const fnx = Math.cos(faceAngle);
      const fnz = Math.sin(faceAngle);
      const ftx = fnz;
      const ftz = -fnx;
      const frot = Math.atan2(fnx, fnz);
      const apothem = st.wallR * APOTHEM_K;
      const faceW = 2 * st.wallR * Math.sin(Math.PI / 8);
      const fcx = dx + fnx * apothem;
      const fcz = dz + fnz * apothem;
      const put = (w: number, h: number, d: number, u: number, y: number, out: number) =>
        new THREE.BoxGeometry(w, h, d)
          .rotateY(frot)
          .translate(fcx + ftx * u + fnx * out, y, fcz + ftz * u + fnz * out);

      const isCardinal = i % 2 === 1; // i=1 正南，i=3 正西，i=5 正北，i=7 正东
      const bayW = faceW / 3;

      if (si === 0) {
        // 首层：仅正南（i=1）与正北（i=5）开深退双扇板门
        if (i === 1 || i === 5) {
          groundDoorFaces.push(i === 1 ? 'south' : 'north');
          const doorW = bayW * 0.86;
          const doorH = st.subColTop - st.y0 - 0.14;
          const doorBase = st.y0 + 0.03;
          const doorMid = doorBase + doorH / 2;
          interiorVoidGeos.push(put(doorW, doorH, 0.020, 0, doorMid, 0.008));
          // 外框门柱、门额、门槛（退深层次）
          groundDoorGeos.push(
            put(0.036, doorH + 0.04, 0.075, -doorW / 2 - 0.014, doorMid + 0.01, 0.036),
            put(0.036, doorH + 0.04, 0.075, doorW / 2 + 0.014, doorMid + 0.01, 0.036),
            put(doorW + 0.068, 0.042, 0.082, 0, doorBase + doorH + 0.018, 0.038),
            put(doorW + 0.056, 0.036, 0.078, 0, doorBase - 0.01, 0.036),
          );
          // 南面门扇微开透深影，北面双扇紧闭
          if (i === 1) {
            groundDoorGeos.push(put(doorW * 0.48, doorH - 0.01, 0.024, -doorW * 0.255, doorMid, 0.024));
            groundDoorIronGeos.push(put(0.012, doorH - 0.02, 0.012, -doorW * 0.06, doorMid, 0.038));
          } else {
            groundDoorGeos.push(put(doorW - 0.01, doorH - 0.01, 0.024, 0, doorMid, 0.024));
            groundDoorIronGeos.push(put(0.012, doorH - 0.02, 0.012, 0, doorMid, 0.038));
          }
          // 门簪 2 枚
          for (const zx of [-doorW * 0.22, doorW * 0.22]) {
            groundDoorIronGeos.push(put(0.028, 0.028, 0.036, zx, doorBase + doorH + 0.018, 0.078));
          }
        }
      } else {
        // 2–5 层当代现状：全八面 × 3 开间 = 96 间全部设退深暗木格扇门窗（对齐 detail-2013-c.jpg！）
        const bayOffsets = [-bayW, 0, bayW];
        const panelW = bayW - 0.048;
        const panelH = st.colH * 0.72;
        const panelBase = st.y0 + 0.045;
        const panelMid = panelBase + panelH / 2;
        for (let b = 0; b < 3; b++) {
          const u = bayOffsets[b];
          const isCentreBay = b === 1;
          upperFacadeBays++;
          const isOpenCentre = isCardinal && isCentreBay;

          // 深暗内腔背衬 + 微微暗光玻璃（非亮黄玩具窗）
          if (isOpenCentre) {
            interiorVoidGeos.push(put(panelW, panelH, 0.016, u, panelMid, 0.012));
          } else {
            windowGeos.push(put(panelW, panelH, 0.014, u, panelMid, 0.011));
          }

          // 外框、门槛、横披（厚实退深）
          latticeGeos.push(
            put(0.016, panelH + 0.018, 0.042, u - panelW / 2, panelMid, 0.032),
            put(0.016, panelH + 0.018, 0.042, u + panelW / 2, panelMid, 0.032),
            put(panelW + 0.022, 0.018, 0.046, u, panelBase + panelH + 0.006, 0.034),
            put(panelW + 0.022, 0.020, 0.046, u, panelBase - 0.004, 0.034),
          );

          // 每间完整 4 扇退深暗木格扇（四正面当心间亦完整建齐，杜绝死黑空洞与异常亮黄块！）
          for (let leaf = 0; leaf < 4; leaf++) {
            const lfW = panelW / 4;
            const lu = u - panelW / 2 + (leaf + 0.5) * lfW;
            const leafGap = isOpenCentre && (leaf === 1 || leaf === 2) ? 0.008 : 0;

            // 木质裙板（下半 34%）
            latticeGeos.push(put(lfW - 0.006 - leafGap, panelH * 0.34, 0.020, lu, panelBase + panelH * 0.17, 0.028));
            // 扇边框竖梃
            latticeGeos.push(
              put(0.007, panelH, 0.024, lu - lfW / 2 + 0.004, panelMid, 0.029),
              put(0.007, panelH, 0.024, lu + lfW / 2 - 0.004, panelMid, 0.029),
            );
            // 方格棂心（2 条竖棂 + 4 条横棂）
            for (const fx of [-0.18, 0.18]) {
              latticeGeos.push(put(0.005, panelH * 0.62, 0.016, lu + lfW * fx, panelBase + panelH * 0.66, 0.026));
            }
            for (const fy of [0.35, 0.52, 0.69, 0.85]) {
              latticeGeos.push(put(lfW - 0.008 - leafGap, 0.006, 0.016, lu, panelBase + panelH * fy, 0.026));
            }
          }
        }
      }

      // ── 二至五层平座（下承密集浅榆木斗拱 + 厚叠枋楼板 + 低矮紧凑红褐素面华版勾栏） ──
      if (si >= 1) {
        const railR = st.colR + 0.16;
        const bPts = octPlanAt(railR, dx, dz);
        const bp0 = bPts[i];
        const bp1 = bPts[(i + 1) % 8];
        // 平座楼板（从墙内延伸到栏杆外沿，厚重叠枋）
        const deckRIn = st.wallR - 0.04;
        const deckROut = railR + 0.04;
        const deckMidR = (deckRIn + deckROut) / 2;
        const deckOut = deckMidR * APOTHEM_K - st.wallR * APOTHEM_K;
        balconyGeos.push(
          new THREE.BoxGeometry(2 * deckMidR * Math.sin(Math.PI / 8) * 1.03, 0.040, (deckROut - deckRIn) * APOTHEM_K)
            .rotateY(frot)
            .translate(dx + fnx * (st.wallR * APOTHEM_K + deckOut), st.y0 + 0.008, dz + fnz * (st.wallR * APOTHEM_K + deckOut)),
          // 外挑叠枋边缘压条
          bar([bp0[0], st.y0 - 0.012, bp0[1]], [bp1[0], st.y0 - 0.012, bp1[1]], 0.048, 0.036),
        );
        // 低矮紧凑宋辽式素面华版勾栏（高约 0.125 u ≈ 1.25 m，无缝衔接望柱！）
        balconyGeos.push(
          octRingBar(bp0, bp1, st.y0 + 0.132, 0.020, 0.018, 0.002), // 寻杖
          octRingBar(bp0, bp1, st.y0 + 0.082, 0.013, 0.012, 0.002), // 盆唇
          octRingBar(bp0, bp1, st.y0 + 0.026, 0.024, 0.020, 0.002), // 地栿
          octRingBar(bp0, bp1, st.y0 + 0.054, 0.010, 0.048, 0.002), // 素面华版
          box(0.030, 0.145, 0.030, bp0[0], st.y0 + 0.072, bp0[1]), // 望柱
        );
        for (let p = 1; p <= 3; p++) {
          const f = p / 4;
          const px = THREE.MathUtils.lerp(bp0[0], bp1[0], f);
          const pz = THREE.MathUtils.lerp(bp0[1], bp1[1], f);
          balconyGeos.push(
            box(0.014, 0.032, 0.014, px, st.y0 + 0.044, pz),
            box(0.024, 0.012, 0.024, px, st.y0 + 0.068, pz),
            box(0.012, 0.042, 0.012, px, st.y0 + 0.108, pz),
          );
        }
      }
    }
    columnCounts.push(storeyColumns + (si === LEAN_STORY ? 1 : 0));

    // ── 雄壮连绵浅暖榆木色辽代斗拱环带（严格约束顶高低于望板底，杜绝穿模！） ──
    if (si === 0) {
      // 副阶檐下：五铺作偷心双抄卷头（无下昂，顶高 0.902 < 望板底 0.936）
      addDougongRing(colPts, dx, dz, st.colR, 0.798, 5, 7, false, 0.78, true);
      // 副阶下檐（全塔最宽！撑满方台）
      addEave(SUB_EAVE_BOTTOM_R, st.wallR + 0.12, st.subEaveY0, st.subEaveY1, dx, dz, 0.026, 0.026, st.colR - 0.04, 0.915, 'veranda-lower-eave');

      // 首层主槽上檐：七铺作双抄双下昂（顶高 1.425 < 望板底 1.446）
      addDougongRing(ringPts, dx, dz, ringR, 1.310, 7, 7, true, 0.86, true);
      addEave(st.eaveR, storyDefs[1].wallR + 0.06, st.eaveY0, st.eaveY1, dx, dz, 0.028, 0.028, ringR, 1.430, 'storey-1-eave');
    } else {
      const tiersByS = [7, 7, 6, 5, 4][si];
      const clustersByS = [7, 7, 7, 6, 6][si];
      const dgBaseByS = [1.310, 2.345, 3.295, 4.190, 4.990][si];
      const dgScaleByS = [0.86, 0.84, 0.80, 0.77, 0.74][si];
      const rafterInY = st.eaveY0 - 0.015;
      addDougongRing(colPts, dx, dz, st.colR, dgBaseByS, tiersByS, clustersByS, si <= 1, dgScaleByS, true);

      if (si < 4) {
        const nextSt = storyDefs[si + 1];
        addEave(st.eaveR, nextSt.wallR + 0.06, st.eaveY0, st.eaveY1, dx, dz, 0.028, 0.036, st.colR, rafterInY, `storey-${si + 1}-eave`);
      } else {
        // 五层顶八角攒尖屋面（topR = 0.18 嵌入砖须弥座刹座内部；斗拱顶高 5.089 < 望板底 5.126！）
        addEave(st.eaveR, 0.18, st.eaveY0, st.eaveY1, dx, dz, 0.044, 0.038, st.colR, rafterInY, 'top-apex-eave');
      }
    }

    // ── 暗层结构腰带 + 下一层平座下承密集榆木斗拱 ──
    if (si < 4) {
      const nextSt = storyDefs[si + 1];
      const [ndx, ndz] = driftAt(si + 1);
      const mezY0 = st.eaveY1 - 0.03;
      const mezH = nextSt.y0 - mezY0;
      const mezX = (dx + ndx) * 0.5;
      const mezZ = (dz + ndz) * 0.5;
      // 暗层内芯木墙（严密连接上下层，消除光缝）
      upperWallGeos.push(footprint(octPlanAt(nextSt.wallR + 0.02, mezX, mezZ), mezY0, mezH));
      // 暗层外挑水平枋木腰带
      balconyGeos.push(
        footprint(octPlanAt(nextSt.colR + 0.03, mezX, mezZ), mezY0, mezH * 0.52),
      );
      // 平座下承密集浅榆木斗拱（严密托住平座叠枋底面，零穿模）
      addDougongRing(octPlanAt(nextSt.colR + 0.02, ndx, ndz), ndx, ndz, nextSt.colR + 0.02, nextSt.y0 - 0.132, 4, 7, false, 0.76, true);
      mezzanineBands.push({ afterStorey: si + 1, y0: mezY0, y1: nextSt.y0 });
    }
  }

  // 二层西南侧实测倾斜柱（2.805 m 高、0.600 m 底径、柱头东北偏 576.4 mm）
  const LEAN_TOP_RADIUS = 0.030 * 0.90;
  const leaningGeos: Batch = [
    segmentCylinder(leanBase, leanTop, 0.030, LEAN_TOP_RADIUS, 10),
    box(0.080, 0.026, 0.080, leanBase.x, leanStoryDef.y0 + 0.013, leanBase.z),
  ];
  const leaningUpperShaftGeos: Batch = [
    cylinder(LEAN_TOP_RADIUS, LEAN_TOP_RADIUS, leanStoryDef.colH - LEAN_HEIGHT + 0.02, leanTop.x, leanTop.y, leanTop.z, 10),
  ];

  // ── 3. 南面九块历史牌匾（按实景配色、略微前倾，并附浏览器端楷体书法纹理） ──
  type PlaqueSpec = {
    slug: string;
    text: string;
    storey: number;
    band: string;
    vertical: boolean;
    width: number;
    height: number;
    xOffset?: number;
    y: number;
    z: number;
    bgHex: string;
    fgHex: string;
    borderHex: string;
    tiltX: number; // 正值向前低头方便地面仰观
    baseMat: THREE.Material;
    measured?: boolean;
  };
  const [s0dx, s0dz] = driftAt(0);
  const [s1dx, s1dz] = driftAt(1);
  const [s2dx, s2dz] = driftAt(2);
  const [s3dx, s3dz] = driftAt(3);
  const [s4dx, s4dz] = driftAt(4);

  const plaqueSpecs: PlaqueSpec[] = [
    // 副阶明间「万古观瞻」（蓝底金字！含框上沿 0.796 严格低于副阶斗拱底 0.798，零穿插！）
    {
      slug: 'wangu-guanzhan', text: '万古观瞻', storey: 1, band: 'veranda-lower-eave', vertical: false,
      width: 0.34, height: 0.104, y: 0.736, z: s0dz + VERANDA_COL_R * APOTHEM_K + 0.054,
      bgHex: '#1c4284', fgHex: '#e6c25b', borderHex: '#355da6', tiltX: 0.04, baseMat: plaqueBlue,
    },
    // 一层上檐「天柱地轴」（严格置于双下昂尖嘴下方与副阶屋脊上方之间，零穿插！）
    {
      slug: 'tianzhu-dizhou', text: '天柱地轴', storey: 1, band: 'outer-eave', vertical: false,
      width: 0.34, height: 0.106, y: 1.252, z: s0dz + GROUND_OUTER_COL_R * APOTHEM_K + 0.095,
      bgHex: '#cbc2b3', fgHex: '#231f1b', borderHex: '#3f2c1f', tiltX: 0.05, baseMat: plaqueIvory,
    },
    // 二层平座「正直」（紧贴平座勾栏/暗层前）
    {
      slug: 'zhengzhi', text: '正直', storey: 2, band: 'pingzuo-bracket', vertical: true,
      width: 0.14, height: 0.11, y: 1.88, z: s1dz + (storyDefs[1].colR + 0.16) * APOTHEM_K + 0.032,
      bgHex: '#cfc6b8', fgHex: '#231f1b', borderHex: '#4b3828', tiltX: 0.04, baseMat: plaqueIvory,
    },
    // 二层上檐「天宫高耸」
    {
      slug: 'tiangong-gaosong', text: '天宫高耸', storey: 2, band: 'outer-eave', vertical: false,
      width: 0.34, height: 0.112, y: 2.33, z: s1dz + storyDefs[1].colR * APOTHEM_K + 0.056,
      bgHex: '#cdc4b5', fgHex: '#231f1b', borderHex: '#3f2c1f', tiltX: 0.06, baseMat: plaqueIvory,
    },
    // 三层南面「释迦塔」（悬于三层平座外沿上方，底沿含匾舌严格高于三层寻杖顶 3.092、上沿严格低于望板底 3.426！）
    {
      slug: 'shijia-ta', text: '释迦塔', storey: 3, band: 'outer-eave', vertical: true,
      width: 0.156, height: 0.228, y: 3.258, z: s2dz + storyDefs[2].colR * APOTHEM_K + 0.155,
      bgHex: '#cbc2b2', fgHex: '#1f1b17', borderHex: '#2f2924', tiltX: 0.04, baseMat: plaqueElm, measured: true,
    },
    // 四层南面「天下奇观」与左「雁塔」、右「金城」（紧贴四层檐柱阑额，收薄边框）
    {
      slug: 'tianxia-qiguan', text: '天下奇观', storey: 4, band: 'outer-eave', vertical: false,
      width: 0.33, height: 0.118, y: 4.18, z: s3dz + storyDefs[3].colR * APOTHEM_K + 0.050,
      bgHex: '#cfc6b8', fgHex: '#1e1a16', borderHex: '#382a1e', tiltX: 0.05, baseMat: plaqueIvory,
    },
    {
      slug: 'yanta', text: '雁塔', storey: 4, band: 'outer-eave', vertical: true,
      width: 0.064, height: 0.138, xOffset: -0.242, y: 4.18, z: s3dz + storyDefs[3].colR * APOTHEM_K + 0.050,
      bgHex: '#ccc3b4', fgHex: '#211c18', borderHex: '#382a1e', tiltX: 0.05, baseMat: plaqueIvory,
    },
    {
      slug: 'jincheng', text: '金城', storey: 4, band: 'outer-eave', vertical: true,
      width: 0.064, height: 0.138, xOffset: 0.242, y: 4.18, z: s3dz + storyDefs[3].colR * APOTHEM_K + 0.050,
      bgHex: '#ccc3b4', fgHex: '#211c18', borderHex: '#382a1e', tiltX: 0.05, baseMat: plaqueIvory,
    },
    // 五层南面「峻极神工」（暗褐底金字 3.80×1.25 m）
    {
      slug: 'junji-shengong', text: '峻极神工', storey: 5, band: 'outer-eave', vertical: false,
      width: 0.37, height: 0.12, y: 4.98, z: s4dz + storyDefs[4].colR * APOTHEM_K + 0.050,
      bgHex: '#4f4438', fgHex: '#cfb062', borderHex: '#2b221a', tiltX: 0.05, baseMat: plaqueDark, measured: true,
    },
  ];

  const plaqueFrameGeos: Batch = [];
  const shijiaAttachGeos: Batch = [];
  const plaqueIvoryGeos: Batch = [];
  const shijiaPlaqueGeos: Batch = [];
  const plaqueBlueGeos: Batch = [];
  const plaqueDarkGeos: Batch = [];
  const plaqueRecords: Array<Record<string, unknown>> = [];

  for (const spec of plaqueSpecs) {
    const dx = [s0dx, s1dx, s2dx, s3dx, s4dx][spec.storey - 1];
    const cx = dx + (spec.xOffset ?? 0);
    const cy = spec.y;
    const cz = spec.z;
    const w = spec.width;
    const h = spec.height;
    const localGeos: Batch = [];
    const tiltM = new THREE.Matrix4().makeRotationX(spec.tiltX);
    const placeP = (g: THREE.BufferGeometry) => g.applyMatrix4(tiltM).translate(cx, cy, cz);

    if (spec.slug === 'shijia-ta') {
      // A08：榆木六板拼成（厚 3.5 cm）+ 隐藏式背幅 + 牌首/垂带/匾舌（青灰花边分色，背幅严密藏在板后不露头）
      const boardWidths = [0.027, 0.025, 0.025, 0.032, 0.027, 0.029];
      let boardLeft = -w / 2;
      for (const bw of boardWidths) {
        const bx = boardLeft + bw / 2;
        localGeos.push(placeP(box(bw - 0.001, h, 0.010, bx, 0, 0)));
        boardLeft += bw;
      }
      for (const sy of [-h * 0.22, h * 0.22]) {
        localGeos.push(placeP(box(w * 0.72, 0.028, 0.012, 0, sy, -0.011)));
      }
      // 牌首 2.38×0.43 m；垂带等高贴合匾身避免向下穿入平座栏杆；匾舌 1.98×0.41 m
      shijiaAttachGeos.push(
        placeP(box(0.224, 0.036, 0.013, 0, h / 2 + 0.018, 0)),
        placeP(box(0.184, 0.032, 0.013, 0, -h / 2 - 0.016, 0)),
        placeP(box(0.032, h, 0.013, -w / 2 - 0.016, 0, 0)),
        placeP(box(0.032, h, 0.013, w / 2 + 0.016, 0, 0)),
      );
      shijiaPlaqueGeos.push(...localGeos);
      // 精确背面短撑梁：只连至本层后方格扇/墙柱（不伸出洞口、不悬空截断）
      const st = storyDefs[spec.storey - 1];
      const targetZ = s2dz + st.wallR * APOTHEM_K - 0.01;
      plaqueFrameGeos.push(bar([cx, cy + h * 0.22, cz - 0.014], [cx, cy + h * 0.22, targetZ], 0.018, 0.018));
    } else {
      const board = placeP(box(w, h, 0.014, 0, 0, 0));
      localGeos.push(board);
      const border = 0.008;
      plaqueFrameGeos.push(
        placeP(box(w + border * 2, border, 0.018, 0, h / 2 + border / 2, 0)),
        placeP(box(w + border * 2, border, 0.018, 0, -h / 2 - border / 2, 0)),
        placeP(box(border, h + border * 2, 0.018, -w / 2 - border / 2, 0, 0)),
        placeP(box(border, h + border * 2, 0.018, w / 2 + border / 2, 0, 0)),
      );
      // 精确计算到本层背后最近墙/柱的短撑梁，绝不悬空截断或穿出侧边
      const dz = [s0dz, s1dz, s2dz, s3dz, s4dz][spec.storey - 1];
      const st = storyDefs[spec.storey - 1];
      const targetZ =
        spec.slug === 'wangu-guanzhan'
          ? dz + VERANDA_COL_R * APOTHEM_K - 0.01
          : spec.slug === 'zhengzhi'
            ? dz + st.colR * APOTHEM_K - 0.01
            : dz + st.wallR * APOTHEM_K - 0.01;
      plaqueFrameGeos.push(bar([cx, cy, cz - 0.009], [cx, cy, targetZ], 0.016, 0.018));
      if (spec.slug === 'wangu-guanzhan') plaqueBlueGeos.push(...localGeos);
      else if (spec.slug === 'junji-shengong') plaqueDarkGeos.push(...localGeos);
      else plaqueIvoryGeos.push(...localGeos);
    }

    // 浏览器端附加高对比楷体书法纹理板（使用带 pbrSurface 的 MeshStandardMaterial）
    const tex = createPlaqueCanvasTexture(ctx, spec.text, spec.vertical, spec.bgHex, spec.fgHex, spec.borderHex);
    if (tex) {
      const mat = ctx.mat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.80,
          metalness: 0.03,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
        'timber',
      );
      const face = placeP(new THREE.PlaneGeometry(w * 0.96, h * 0.96).translate(0, 0, spec.slug === 'shijia-ta' ? 0.007 : 0.009));
      const plate = add(`c06-plaque-face-${spec.slug}`, [face], mat, 'facade', [0, 0.52, 0], 'accent');
      void plate;
    }

    const sizeBox = new THREE.Box3();
    for (const g of localGeos) {
      g.computeBoundingBox();
      if (g.boundingBox) sizeBox.union(g.boundingBox);
    }
    plaqueRecords.push({
      slug: spec.slug,
      text: spec.text,
      storey: spec.storey,
      band: spec.band,
      vertical: spec.vertical,
      measured: Boolean(spec.measured),
      center: [cx, cy, cz],
      size: sizeBox.getSize(new THREE.Vector3()).toArray(),
      ...(spec.measured
        ? {
            documentedWidthM: spec.slug === 'shijia-ta' ? 1.7 : 3.8,
            documentedHeightM: spec.slug === 'shijia-ta' ? 2.65 : 1.25,
          }
        : {}),
    });
  }

  // ── 4. 塔刹（11.79 m：2.17 m 八角砖砌须弥座刹座 + 9.62 m 铸铁刹身 + 8 条斜拉铁链） ──
  const [topDx, topDz] = driftAt(4);
  const pedestalGeos: Batch = [];
  const pedestalWaistGeos: Batch = [];
  // 2.17 m 高八角砖砌须弥座刹座（对齐 detail-2013-b.jpg！严密嵌入攒尖屋顶，束腰分色）
  pedestalGeos.push(
    footprint(octPlanAt(0.245, topDx, topDz), SPIRE_BASE_Y - 0.05, 0.095), // 嵌入瓦顶收口
    footprint(octPlanAt(0.210, topDx, topDz), SPIRE_BASE_Y + 0.045, 0.045), // 下枭
    footprint(octPlanAt(0.220, topDx, topDz), SPIRE_BASE_Y + 0.160, 0.032), // 上枭叠涩
    footprint(octPlanAt(0.242, topDx, topDz), SPIRE_BASE_Y + 0.192, 0.025), // 刹座压顶板
  );
  pedestalWaistGeos.push(
    footprint(octPlanAt(0.165, topDx, topDz), SPIRE_BASE_Y + 0.090, 0.070), // 缩进暗色束腰
  );

  const spireGeos: Batch = [];
  const ironH = TOTAL_H - IRON_SPIRE_BASE_Y; // 0.962
  // 铁仰莲座 + 饱满鼓形覆钵 + 五重紧密相轮核心（收细芯轴使 5 重相轮圆盘清晰外凸！）
  const spireProfile: Plan[] = [
    [0.215, 0.0],
    [0.235, 0.038], // 铁仰莲托缘
    [0.140, 0.075], // 收颈
    [0.180, 0.165], // 鼓形覆钵下半
    [0.188, 0.232], // 鼓形覆钵最大腹
    [0.162, 0.300], // 覆钵收肩
    [0.096, 0.345], // 相轮细芯轴底
    [0.098, 0.505], // 相轮细芯轴顶（让 5 道外凸圆盘清晰分层！）
    [0.075, 0.535], // 宝盖颈
    [0.018, 0.560], // 细刹柱起点
    [0.013, ironH - 0.04],
    [0.005, ironH],
  ];
  spireGeos.push(lathe(spireProfile, topDx, IRON_SPIRE_BASE_Y, topDz, 20));

  // 18 瓣饱满弧曲立体铁仰莲（扁宽圆润莲瓣紧贴覆钵托座紧密相叠）
  for (let p = 0; p < 18; p++) {
    const a = (p / 18) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.032, 8, 6);
    petal.scale(1.05, 1.48, 0.36);
    petal.rotateX(0.42); // 微微外展呈饱满仰莲苞状
    petal.rotateY(-a + Math.PI / 2);
    petal.translate(topDx + Math.cos(a) * 0.205, IRON_SPIRE_BASE_Y + 0.044, topDz + Math.sin(a) * 0.205);
    spireGeos.push(petal);
  }
  // 覆钵表面铸铁细筋棱（紧贴覆钵外轮廓，柔和自然！）
  for (let r = 0; r < 12; r++) {
    const a = (r / 12) * Math.PI * 2;
    const ribPts = [
      new THREE.Vector3(topDx + Math.cos(a) * 0.142, IRON_SPIRE_BASE_Y + 0.080, topDz + Math.sin(a) * 0.142),
      new THREE.Vector3(topDx + Math.cos(a) * 0.188, IRON_SPIRE_BASE_Y + 0.215, topDz + Math.sin(a) * 0.188),
      new THREE.Vector3(topDx + Math.cos(a) * 0.160, IRON_SPIRE_BASE_Y + 0.305, topDz + Math.sin(a) * 0.160),
    ];
    spireGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 6, 0.0036, 4));
  }
  // 五重紧密相轮环带（清晰外凸分层，层层略微收窄！）
  for (let rIdx = 0; rIdx < 5; rIdx++) {
    const ry = IRON_SPIRE_BASE_Y + 0.352 + rIdx * 0.034;
    const rad = THREE.MathUtils.lerp(0.148, 0.122, rIdx / 4);
    spireGeos.push(cylinder(rad, rad * 0.94, 0.017, topDx, ry, topDz, 20));
  }
  // 小圆伞（宝盖）
  spireGeos.push(cylinder(0.112, 0.068, 0.022, topDx, IRON_SPIRE_BASE_Y + 0.520, topDz, 16));

  // 硕大竖立镂空圆光（面向南北主轴，detail-2013-b.jpg 最显眼特征！）
  const haloCenterY = IRON_SPIRE_BASE_Y + 0.642;
  {
    const haloRing = new THREE.TorusGeometry(0.092, 0.0085, 6, 22);
    haloRing.translate(topDx, haloCenterY, topDz);
    spireGeos.push(haloRing);
    // 十字与放射细铁辐条
    for (let sp = 0; sp < 6; sp++) {
      const ang = (sp / 6) * Math.PI;
      const dxSp = Math.cos(ang) * 0.088;
      const dySp = Math.sin(ang) * 0.088;
      spireGeos.push(bar([topDx - dxSp, haloCenterY - dySp, topDz], [topDx + dxSp, haloCenterY + dySp, topDz], 0.0055, 0.0055));
    }
    // 铁仰月（新月托在圆光上方，干净衔接）
    const moon = new THREE.TorusGeometry(0.048, 0.009, 6, 16, Math.PI);
    moon.rotateZ(Math.PI);
    moon.translate(topDx, IRON_SPIRE_BASE_Y + 0.778, topDz);
    spireGeos.push(moon);
  }
  // 四颗渐小圆宝珠
  for (const [dh, rad] of [[0.795, 0.036], [0.846, 0.030], [0.892, 0.024], [0.932, 0.018]] as const) {
    spireGeos.push(sphere(rad, topDx, IRON_SPIRE_BASE_Y + dh, topDz, 10, 8));
  }

  // 8 条斜拉铁链：精致细铁链（r=0.0042），沿自然微垂悬链线锚固至五层攒尖 8 个翼角垂脊末端！
  const chainGeos: Batch = [];
  const topSt = storyDefs[4];
  const chainTopY = IRON_SPIRE_BASE_Y + 0.54;
  for (let i = 0; i < 8; i++) {
    const a = ROT + (i / 8) * Math.PI * 2;
    const pTop = new THREE.Vector3(topDx + Math.cos(a) * 0.088, chainTopY, topDz + Math.sin(a) * 0.088);
    // 锚点精确落在五层攒尖屋顶翼角垂脊外缘上方
    const anchorArr = evalPagodaRoofPt(topSt.eaveR, 0.18, topSt.eaveY0, topSt.eaveY1, topDx, topDz, 0.044, 0.038, i, 0, 0.04, 0.026);
    const pBot = new THREE.Vector3(anchorArr[0], anchorArr[1], anchorArr[2]);
    const segs = 6;
    let prev = pTop;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const cur = pTop.clone().lerp(pBot, t);
      cur.y -= 0.026 * Math.sin(t * Math.PI); // 轻微自然垂度
      chainGeos.push(segmentCylinder(prev, cur, 0.0042, 0.0042, 5));
      prev = cur;
    }
  }

  // ── 5. 装配全部网格（保持清晰语义与 4..160 mesh 预算） ──
  const groundWallMesh = add('c03b-ground-storey-brick-walls', groundWallGeos, groundRedWall, 'facade', [0, 0.2, 0]);
  if (groundWallMesh) {
    groundWallMesh.userData.groundStoreyBrickWall = {
      storey: 1, y0: 0.53, y1: 1.44, wallRadius: 1.22, material: '暗砖红砌墙（当代实景）',
    };
  }
  add('c03c-ground-storey-grey-brick-skirt', groundSkirtGeos, plinthSkirtBrick, 'facade', [0, 0.18, 0]);

  const wallsMesh = add('c03-octagonal-plaster-walls', upperWallGeos, agedTimber, 'facade', [0, 0.22, 0]);
  if (wallsMesh) wallsMesh.userData.storeyBands = wallBands;

  add('c04-interior-door-voids', interiorVoidGeos, interiorDark, 'facade', [0, 0.24, 0], 'dark');
  add('c04-veranda-timber-pillars', verandaColGeos, verandaTimber, 'structure', [0, 0.30, 0]);

  const colsMesh = add('c04-timber-colonnade-pillars', colGeos, agedTimber, 'structure', [0, 0.35, 0]);
  if (colsMesh) {
    colsMesh.userData.columnCountsByStorey = columnCounts;
    colsMesh.userData.outerRingRadiiByStorey = storyDefs.map((s) => s.colR);
    colsMesh.userData.outerRingDiameterByStoreyM = storyDefs.map((s) => s.colR * 2 * 10);
    colsMesh.userData.outerRingAcrossFlatsMByStorey = storyDefs.map((s) => s.colR * 2 * APOTHEM_K * 10);
    colsMesh.userData.groundColumnRings = [
      { role: 'veranda-outer', count: 24, vertexRadius: storyDefs[0].colR, acrossFlatsM: storyDefs[0].colR * 2 * APOTHEM_K * 10, topY: storyDefs[0].subColTop, carries: 'veranda-lower-eave' },
      { role: 'outer-ring', count: 24, vertexRadius: GROUND_OUTER_COL_R, acrossFlatsM: GROUND_OUTER_TOTAL_SPAN * 10, topY: storyDefs[0].y0 + storyDefs[0].visH, carries: 'first-storey-upper-eave' },
    ];
    colsMesh.userData.groundStoreyColumnRingCount = 2;
    colsMesh.userData.groundOuterRingRadius = GROUND_OUTER_COL_R;
    colsMesh.userData.visibleColumnDiameterCm = VISIBLE_COLUMN_DIAMETER_CM;
    colsMesh.userData.visibleColumnDiameterRangeCm = { min: 51, max: 64, mode: [56, 57] };
  }
  add('c04-column-stone-bases', colBaseGeos, stonePlinth, 'structure', [0, 0.28, 0]);
  add('c05-painted-frieze-beams', friezeGeos, friezePaint, 'facade', [0, 0.48, 0]);

  const dougongMesh = add('c05-dougong-bracket-tiers', dougongGeos, dougongElm, 'facade', [0, 0.55, 0]);
  if (dougongMesh) {
    dougongMesh.userData.dougong = {
      storeys: 5,
      clustersPerSide: 6,
      documentedKinds: 54,
      tiersByStorey: [7, 7, 6, 5, 4],
      slantedXiaAngStoreys: [1, 2],
      verandaTierCount: 5,
      verandaHasXiaAng: false,
      hasCornerDougong: true,
    };
  }
  add('c05-eave-rafters', rafterGeos, darkWood, 'facade', [0, 0.58, 0]);

  const balconyMesh = add('c06-pingzuo-balconies-and-mezzanines', balconyGeos, agedTimber, 'facade', [0, 0.45, 0]);
  if (balconyMesh) {
    balconyMesh.userData.balcony = {
      railingStoreys: [2, 3, 4, 5],
      railingStoreyCount: 4,
      douziPostsPerSide: 3,
      douziPostCount: 3 * 8 * 4,
      plainHuaban: true,
      mezzanineBands,
      deckStoreys: [2, 3, 4, 5],
      deckBandsPerStorey: 8,
    };
  }

  const latticeMesh = add('c06-lattice-door-muntins', latticeGeos, darkWood, 'facade', [0, 0.28, 0]);
  if (latticeMesh) {
    latticeMesh.userData.doorLayout = {
      upperStoreys: [2, 3, 4, 5],
      baysPerFace: 3,
      facesPerStorey: 8,
      baysBuilt: upperFacadeBays, // 96 间全格扇门窗（当代现状）
      wallBaysBuilt: 0,
      era: 'post-1935 contemporary full lattice bays',
      cardinalLeafCount: 4,
      diagonalLeafCount: 4,
    };
  }

  const windowMesh = add('c04-sanctuary-door-openings', windowGeos, lanternGlow, 'facade', [0, 0.25, 0], 'glazing');
  if (windowMesh) {
    windowMesh.userData.openings = {
      upperStoreyCount: 4,
      upperBaysPerStorey: 24,
      groundDoorFaces,
      groundOpenBayCount: groundDoorFaces.length,
    };
  }
  const groundDoorsMesh = add('c10-ground-floor-plank-doors', groundDoorGeos, agedTimber, 'facade', [0, 0.25, 0]);
  if (groundDoorsMesh) {
    groundDoorsMesh.userData.plankDoors = { faces: groundDoorFaces, faceCount: groundDoorFaces.length };
  }
  add('c10-ground-floor-plank-door-battens', groundDoorIronGeos, darkWood, 'facade', [0, 0.25, 0]);

  const plaqueIvoryMesh = add('c06-historic-plaques', plaqueIvoryGeos, plaqueIvory, 'facade', [0, 0.52, 0], 'accent');
  if (plaqueIvoryMesh) plaqueIvoryMesh.userData.plaques = plaqueRecords;
  add('c06-historic-plaques-frames', plaqueFrameGeos, plaqueFrameMat, 'facade', [0, 0.52, 0], 'accent');
  add('c06-historic-plaques-shijia-trim', shijiaAttachGeos, shijiaBorderMat, 'facade', [0, 0.52, 0], 'accent');
  add('c06-historic-plaques-blue', plaqueBlueGeos, plaqueBlue, 'facade', [0, 0.52, 0], 'accent');
  add('c06-historic-plaques-dark', plaqueDarkGeos, plaqueDark, 'facade', [0, 0.52, 0], 'accent');
  const shijiaPlaqueMesh = add('c06-historic-plaques-shijia', shijiaPlaqueGeos, plaqueElm, 'facade', [0, 0.52, 0], 'accent');
  if (shijiaPlaqueMesh) {
    shijiaPlaqueMesh.userData.plaque = {
      slug: 'shijia-ta', text: '释迦塔', material: 'elm-timber', thicknessM: 0.035, boardCount: 6, backBattenCount: 2,
    };
  }

  const leaningMesh = add('c10-leaning-second-storey-southwest-column', leaningGeos, agedTimber, 'structure', [0, 0.42, 0]);
  if (leaningMesh) {
    leaningMesh.userData.leaning = {
      storey: 2,
      face: 'southwest',
      member: 'outer-ring north flat column',
      measuredHeightM: WORST_LEAN.heightM,
      measuredHeadOffsetM: WORST_LEAN.headOffsetM,
      measuredBaseDiameterM: WORST_LEAN.baseDiameterM,
      modelledHeightWorld: LEAN_HEIGHT,
      modelledHeadOffsetWorld: Math.hypot(leanTop.x - leanBase.x, leanTop.z - leanBase.z),
      modelledBaseDiameterM: 0.600,
      leanRatio,
      direction: 'northeast',
      base: leanBase.toArray(),
      top: leanTop.toArray(),
    };
  }
  add('c10-leaning-column-upper-shaft-schematic', leaningUpperShaftGeos, agedTimber, 'structure', [0, 0.42, 0]);

  ctx.registerNightGlow(lanternGlow, 0xffc87a, 0.26, 0.015);

  const roofMesh = add('c07-six-tier-grey-tile-eaves', roofGeos, greyTile, 'crown', [0, 0.95, 0]);
  if (roofMesh) {
    roofMesh.userData.eaves = {
      eaveCount: eaveRecords.length,
      tiers: eaveRecords,
      widestTier: 1,
      subEaveWiderThanUpperEave: true,
    };
  }
  add('c07-eave-soffits', soffitGeos, eaveSoffit, 'crown', [0, 0.92, 0]);

  const ribMesh = add('c07-curved-tile-ribs', tileRibGeos, greyTile, 'crown', [0, 0.97, 0]);
  if (ribMesh) {
    ribMesh.userData.tileRibs = {
      intervalsByTier: eaveIntervalsByTier,
      innerRibsByTier: eaveInnerRibsByTier,
      roofTiers: 6,
      totalRibs: roofRibTotal,
    };
  }
  add('c08-octagonal-hip-ridges', ridgeGeos, ridgeStone, 'crown', [0, 1.05, 0]);

  const pedestalMesh = add('c09-brick-sumeru-spire-pedestal', pedestalGeos, spireBrick, 'crown', [0, 1.38, 0]);
  if (pedestalMesh) {
    pedestalMesh.userData.pedestal = {
      heightM: 2.17,
      plan: 'octagon',
      material: 'masonry brick',
      baseY: SPIRE_BASE_Y,
      topY: IRON_SPIRE_BASE_Y,
    };
  }
  add('c09-brick-sumeru-spire-waist', pedestalWaistGeos, spireBrickWaist, 'crown', [0, 1.38, 0]);

  const spireMesh = add('c09-iron-tasha-spire-and-chains', spireGeos, ironSpire, 'crown', [0, 1.55, 0], 'accent');
  if (spireMesh) {
    spireMesh.userData.spire = {
      totalHeightM: 11.79,
      brickPedestalHeightM: 2.17,
      ironBodyHeightM: 9.62,
      xianglunCount: 5,
      lotusPetals: 18,
      baozhuCount: 4,
      smallUmbrellaCount: 1,
      hasBaogai: true,
      hasYangyue: true,
      hasYuanguang: true,
      hasBaozhu: true,
      chains: 8,
    };
  }

  const chainMesh = add('c09-eight-iron-tension-chains', chainGeos, ironSpire, 'crown', [0, 1.55, 0], 'accent');
  if (chainMesh) {
    chainMesh.userData.chains = {
      count: 8,
      dangling: false,
      roofCornerAnchors: 8,
      topY: chainTopY,
      attachesTo: 'top-apex-eave eight hip-ridge corners (contemporary anchored state)',
    };
  }

  ctx.root.userData.yingxian = {
    documented: {
      totalHeightM: 67.31,
      groundTotalSpanM: 30.27,
      groundOuterAcrossFlatsM: 23.36,
      lowerSquareTerraceSideM: 40.65,
      upperOctagonalTerraceWidthM: 35.47,
      plinthHeightM: 4.4,
      spireHeightM: 11.79,
      brickPedestalHeightM: 2.17,
      visibleStoreys: 5,
      concealedStoreys: 4,
      eaveTiers: 6,
      outerColumnsPerStorey: 24,
      dougongKinds: 54,
      southPlaqueCount: 9,
      ironChains: 8,
    },
    measurements: {
      worstLeaningColumnHeightM: WORST_LEAN.heightM,
      worstLeaningColumnHeadOffsetM: WORST_LEAN.headOffsetM,
      worstLeaningColumnStorey: 2,
      worstLeaningColumnDirection: 'northeast',
    },
  };
}
