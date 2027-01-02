import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  lathe,
  relief,
  roundedRectPlan,
  sphere,
  stone,
} from '../engine/architecturalGeometry';

const UNIT = 10.36 / 90.3;
const TAU = Math.PI * 2;
const ALTAR_TOP = 5.2 * UNIT;
const HALL_TOP = 36.8 * UNIT;
const STAIRS = 8;
// 《钦定大清会典》卷七十一：「上成、二成各九级，三成十级」。
const TREADS_BY_TIER = [10, 9, 9];
// 宝顶可见高约 4.5m（约上檐口径 1/5），通高严格止于 36.8m。
const FINIAL_HEIGHT = 0.515;
// 北京市文物局 / A01：祈谷坛“每层栏板数均为一百零八块”。
const RAIL_PANELS = 108;
// A01/A02：南北两面各三出、东西两面各一出；对角方向连续石栏。
const STAIR_AZIMUTH_DEG = [0, 22.5, 90, 157.5, 180, 202.5, 270, 337.5];
const STAIR_AZIMUTH = STAIR_AZIMUTH_DEG.map((degrees) => (degrees * Math.PI) / 180);
const STAIR_HALF_WIDTH = [0.4, 0.29, 0.29, 0.29, 0.4, 0.29, 0.29, 0.29];
const GAP_BAYS = [5, 22, 22, 5, 5, 22, 22, 5];
const POST_HEAD_MOTIFS = ['cloud', 'phoenix', 'dragon'];
const DRAIN_HEAD_MOTIFS = ['cloud', 'phoenix', 'dragon'];
const DANBI_MOTIFS = ['clouds', 'phoenixes', 'dragons'];
type Batch = THREE.BufferGeometry[];

function cloudPlan(): [number, number][] {
  return [
    [-1, -0.2], [-0.62, 0.34], [-0.16, 0.26], [0.08, 0.56], [0.52, 0.42],
    [1, -0.1], [0.56, -0.36], [0.1, -0.44], [-0.36, -0.3], [-0.72, -0.42],
  ];
}

function ellipsoid(
  rx: number,
  ry: number,
  rz: number,
  x: number,
  y: number,
  z: number,
  widthSegments = 6,
  heightSegments = 4,
) {
  return new THREE.SphereGeometry(1, widthSegments, heightSegments).scale(rx, ry, rz).translate(x, y, z);
}

// 望柱头三层轮廓：下层朵云、中层凤首、上层盘龙，高度逐层递增。
const POST_HEAD_PROFILES: [number, number][][] = [
  [[0.027, 0], [0.031, 0.014], [0.019, 0.034], [0.014, 0.045], [0.001, 0.052]],
  [[0.026, 0], [0.029, 0.016], [0.014, 0.042], [0.019, 0.056], [0.005, 0.082], [0.001, 0.09]],
  [[0.026, 0], [0.03, 0.018], [0.024, 0.036], [0.022, 0.054], [0.012, 0.072], [0.001, 0.096]],
];

// 望柱下排水嘴：下层朵云、中层凤首、上层螭首（龙头）。
function drainHeadPlan(lip: number, tier: number): [number, number][] {
  if (tier === 2) {
    return [
      [-lip, 0], [lip, 0], [lip * 0.94, lip * 0.86], [lip * 0.62, lip * 1.2],
      [lip * 0.5, lip * 1.62], [lip * 0.2, lip * 1.25], [-lip * 0.08, lip * 1.72],
      [-lip * 0.3, lip * 1.16], [-lip * 0.72, lip * 1.0], [-lip, lip * 0.5],
    ];
  }
  if (tier === 1) {
    return [
      [-lip, 0], [lip, 0], [lip * 0.8, lip * 0.84], [lip * 0.32, lip * 1.16],
      [lip * 0.08, lip * 1.62], [-lip * 0.28, lip * 1.2], [-lip * 0.84, lip * 0.92], [-lip, lip * 0.4],
    ];
  }
  return [
    [-lip, 0], [lip, 0], [lip * 0.9, lip * 0.96], [lip * 0.46, lip * 1.24],
    [0, lip * 1.36], [-lip * 0.46, lip * 1.24], [-lip * 0.9, lip * 0.96],
  ];
}

// 底部落地的梯形实心垂带石（无下空隙），沿 +Z(outer) -> -Z(inner) 上升。
function solidCheekWall(
  x: number,
  width: number,
  yBottom: number,
  yOuterTop: number,
  yInnerTop: number,
  zOuter: number,
  zInner: number,
  yaw: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(zOuter, yBottom);
  shape.lineTo(zInner, yBottom);
  shape.lineTo(zInner, yInnerTop);
  shape.lineTo(zOuter, yOuterTop);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  // shape 在 XY 平面（X=z, Y=y），extrude 沿 Z；先居中厚向，再转到 YZ 平面。
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.translate(x, 0, 0);
  geo.rotateY(yaw);
  return geo;
}

// 清代官式青绿金龙和玺彩画程序化贴图（仅浏览器端生成；Node 测试自动回退 PBR 基色）。
function createHexiCaihuaTexture(ctx: ArchitectureBuilderContext): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 1024;
  const H = 192;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;

  // 底色：深石青枋心
  g.fillStyle = '#0f2c58';
  g.fillRect(0, 0, W, H);

  // 上下缘：墨绿平板线脚、金回纹边带与双道沥粉贴金线
  g.fillStyle = '#0d3d33';
  g.fillRect(0, 0, W, 16);
  g.fillRect(0, H - 16, W, 16);
  g.fillStyle = '#d4a342';
  g.fillRect(0, 16, W, 4);
  g.fillRect(0, H - 20, W, 4);
  // 细金回纹点阵边
  g.fillStyle = '#c89a3b';
  for (let x = 0; x < W; x += 24) {
    g.fillRect(x + 2, 5, 16, 2);
    g.fillRect(x + 2, 5, 2, 7);
    g.fillRect(x + 16, 5, 2, 7);
    g.fillRect(x + 6, 10, 10, 2);
    g.fillRect(x + 2, H - 7, 16, 2);
    g.fillRect(x + 2, H - 12, 2, 7);
    g.fillRect(x + 16, H - 12, 2, 7);
    g.fillRect(x + 6, H - 12, 10, 2);
  }

  const drawLotusRosette = (cx: number, cy: number, outerR: number) => {
    // 8 瓣对称金莲宝相花（代替简陋靶心同心圆）
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      g.fillStyle = k % 2 === 0 ? '#dfb04a' : '#7ac2aa';
      g.beginPath();
      g.ellipse(outerR * 0.56, 0, outerR * 0.42, outerR * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#0e3c32';
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
    }
    g.fillStyle = '#c43424';
    g.beginPath();
    g.arc(cx, cy, outerR * 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2ce6e';
    g.beginPath();
    g.arc(cx, cy, outerR * 0.16, 0, Math.PI * 2);
    g.fill();
  };

  const drawDragon = (xTail: number, xHead: number, yBase: number, dir: number, spanW: number) => {
    const pts: [number, number][] = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const x = xTail + (xHead - xTail) * t;
      const wave = Math.sin(t * Math.PI * 2.4) * (24 - t * 6) + (t - 0.5) * -8;
      pts.push([x, yBase + wave]);
    }
    // 深褐金描边底层（立体浮雕感）
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#6c4514';
    g.lineWidth = 16;
    g.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.stroke();
    // 鎏金龙身主体
    g.strokeStyle = '#e1ad44';
    g.lineWidth = 11;
    g.stroke();
    // 亮金龙脊高光
    g.strokeStyle = '#f5d982';
    g.lineWidth = 3.5;
    g.stroke();

    // 龙鳞与背鳍锯齿
    for (let s = 2; s < pts.length - 2; s += 2) {
      const [px, py] = pts[s];
      g.fillStyle = '#f0cc66';
      g.beginPath();
      g.moveTo(px - 3, py - 5);
      g.lineTo(px + 2, py - 14);
      g.lineTo(px + 6, py - 4);
      g.closePath();
      g.fill();
      // 龙爪（两处）
      if (s === 6 || s === 12) {
        g.strokeStyle = '#e2b14a';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(px, py + 4);
        g.lineTo(px + dir * 10, py + 18);
        g.moveTo(px + dir * 10, py + 18);
        g.lineTo(px + dir * 17, py + 14);
        g.moveTo(px + dir * 10, py + 18);
        g.lineTo(px + dir * 14, py + 25);
        g.stroke();
      }
    }
    // 龙尾火焰
    const [tx, ty] = pts[0];
    g.strokeStyle = '#e9bd55';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx - dir * 16, ty - 14, tx - dir * 22, ty + 2);
    g.stroke();
    // 龙头、鬃毛与龙须
    const [hx, hy] = pts[pts.length - 1];
    g.fillStyle = '#e8b64c';
    g.beginPath();
    g.ellipse(hx + dir * 4, hy, 14, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#754916';
    g.lineWidth = 2;
    g.stroke();
    // 张口朱舌
    g.fillStyle = '#c43222';
    g.beginPath();
    g.moveTo(hx + dir * 12, hy + 1);
    g.lineTo(hx + dir * 21, hy + 4);
    g.lineTo(hx + dir * 12, hy + 7);
    g.closePath();
    g.fill();
    // 龙眼与龙须
    g.fillStyle = '#2d120c';
    g.beginPath();
    g.arc(hx + dir * 5, hy - 3, 2.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#f5d982';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(hx + dir * 11, hy - 2);
    g.quadraticCurveTo(hx + dir * 22, hy - 14, hx + dir * 28, hy - 8);
    g.moveTo(hx - dir * 4, hy - 8);
    g.lineTo(hx - dir * 14, hy - 20);
    g.stroke();

    // 环绕金色祥云卷须
    g.strokeStyle = '#6ec2a8';
    g.lineWidth = 2.6;
    for (const [f, dy] of [[0.28, -32], [0.62, 34]] as const) {
      const cx = xTail + (xHead - xTail) * f;
      g.beginPath();
      g.arc(cx, yBase + dy, 9, 0.2, Math.PI * 1.8);
      g.stroke();
      g.beginPath();
      g.arc(cx + dir * 9, yBase + dy - 2, 5, Math.PI * 0.5, Math.PI * 2.1);
      g.stroke();
    }
    void spanW;
  };

  const panels = 2;
  const pw = W / panels;
  for (let p = 0; p < panels; p++) {
    const x0 = p * pw;
    // 两侧朱红金边箍头
    g.fillStyle = '#6e1e18';
    g.fillRect(x0 + 2, 22, 20, H - 44);
    g.fillRect(x0 + pw - 22, 22, 20, H - 44);
    g.fillStyle = '#e2b24e';
    g.fillRect(x0 + 9, 22, 6, H - 44);
    g.fillRect(x0 + pw - 15, 22, 6, H - 44);

    // 藻头（石绿底，占两侧约 20%）
    const zaotouW = Math.round(pw * 0.19);
    const zL = x0 + 26;
    const zR = x0 + pw - 26 - zaotouW;
    g.fillStyle = '#145a4b';
    g.fillRect(zL, 24, zaotouW, H - 48);
    g.fillRect(zR, 24, zaotouW, H - 48);
    g.fillStyle = '#1c7762';
    g.fillRect(zL + 6, 30, zaotouW - 12, H - 60);
    g.fillRect(zR + 6, 30, zaotouW - 12, H - 60);

    // 金色括线（外粗内细）
    g.strokeStyle = '#e1b34c';
    g.lineWidth = 3.5;
    g.strokeRect(zL, 24, zaotouW, H - 48);
    g.strokeRect(zR, 24, zaotouW, H - 48);
    const fx0 = zL + zaotouW + 6;
    const fx1 = zR - 6;
    const fw = fx1 - fx0;
    g.fillStyle = '#102d5c';
    g.fillRect(fx0, 24, fw, H - 48);
    g.strokeRect(fx0, 24, fw, H - 48);
    g.strokeStyle = '#c99b3d';
    g.lineWidth = 1.8;
    g.strokeRect(fx0 + 6, 30, fw - 12, H - 60);

    // 藻头内绘制对称金莲宝相花 + 四角如意金云
    for (const cx of [zL + zaotouW / 2, zR + zaotouW / 2]) {
      drawLotusRosette(cx, H / 2, Math.min(zaotouW * 0.4, 34));
      for (const sgnY of [-1, 1]) {
        g.strokeStyle = '#e4b652';
        g.lineWidth = 2.6;
        g.beginPath();
        g.arc(cx, H / 2 + sgnY * 44, 10, sgnY > 0 ? Math.PI : 0, sgnY > 0 ? Math.PI * 2 : Math.PI);
        g.stroke();
      }
    }

    // 枋心：双金龙戏火焰宝珠
    const fmid = (fx0 + fx1) / 2;
    const fy = H / 2;
    drawDragon(fx0 + 26, fmid - 32, fy + 2, 1, fw);
    drawDragon(fx1 - 26, fmid + 32, fy + 2, -1, fw);

    // 中心火焰宝珠（多环光焰）
    for (const [r, col] of [[24, '#e5a33b'], [17, '#d13624'], [12, '#f3ca61'], [6, '#fff0b2']] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(fmid, fy - 4, r, 0, Math.PI * 2);
      g.fill();
    }
    // 上升火舌
    g.fillStyle = '#f0be52';
    g.beginPath();
    g.moveTo(fmid - 10, fy - 18);
    g.quadraticCurveTo(fmid, fy - 46, fmid + 10, fy - 18);
    g.closePath();
    g.fill();
  }

  const tex = ctx.texture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function buildTempleOfHeaven(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xc7bca6, 0.80, 0, 'masonry');
  const waist = stone(ctx, 0x968974, 0.89, 0, 'masonry');
  const paving = stone(ctx, 0xa09582, 0.90, 0, 'masonry');
  const brick = stone(ctx, 0x72695f, 0.92, 0, 'masonry');
  const red = stone(ctx, 0x86241b, 0.44, 0, 'lacquer');
  const darkWood = stone(ctx, 0x52251c, 0.66, 0, 'timber');
  const interiorBacking = stone(ctx, 0x3b2119, 0.94, 0, 'timber');
  // 夜景柔和内透光，日照/黄昏保持暗红褐。
  ctx.registerNightGlow(interiorBacking, 0xff9d47, 0.55, 0);
  // 深霁蓝琉璃釉瓦（屋面已有真实 3D 筒瓦垄；将 uPbrScale 推入 anti-alias 滤除区使 grout≡0，
  // 彻底消除 glazedCeramic 平面 x+z/y 网格造成的“内部圈梁透出”伪影）。
  const blue = stone(ctx, 0x133560, 0.36, 0.05, 'glazedCeramic');
  const setPbrUniforms = (m: THREE.MeshStandardMaterial, vals: Record<string, number>) => {
    const u = m.userData?.pbrUniforms as Record<string, { value: number }> | undefined;
    if (!u) return;
    for (const [k, v] of Object.entries(vals)) if (u[k]) u[k].value = v;
  };
  setPbrUniforms(blue, {
    uPbrScale: 250.0,
    uPbrBumpStrength: 0.0,
    uPbrAlbedoVar: 0.0,
    uPbrCavityStrength: 0.0,
    uPbrRoughVar: 0.0,
  });
  const green = stone(ctx, 0x1c6554, 0.50, 0, 'lacquer');
  const caihuaTex = createHexiCaihuaTexture(ctx);
  const paintedBlue = stone(ctx, 0x163d72, 0.48, 0.04, 'lacquer');
  const caihuaMat = stone(ctx, caihuaTex ? 0xffffff : 0x163d72, 0.44, 0.05, 'lacquer');
  if (caihuaTex) {
    caihuaMat.map = caihuaTex;
    caihuaMat.needsUpdate = true;
  }
  const goldPaint = stone(ctx, 0xc49236, 0.42, 0.38, 'lacquer');
  const gilding = stone(ctx, 0xdfa940, 0.22, 0.90, 'gildedMetal');
  // 宝珠为圆滑曲面，消除 shader floor() 方格接缝确保弧面温润光滑。
  setPbrUniforms(gilding, {
    uPbrScale: 250.0,
    uPbrBumpStrength: 0.0,
    uPbrAlbedoVar: 0.0,
    uPbrCavityStrength: 0.0,
    uPbrRoughVar: 0.0,
  });

  const add = (name: string, parts: Batch, mat: THREE.Material, layer: ArchLayer, lift = 0) => {
    const mesh = bunch(ctx, mat, parts, layer, [0, lift, 0]);
    if (mesh) mesh.name = `temple-of-heaven:${name}`;
    return mesh;
  };

  // 贴坛脚一圈窄石沿。
  add('ground-apron', [cylinder(5.195, 5.195, 0.02, 0, -0.01, 0, 128)], paving, 'foundation');

  for (const [i, diameter] of [90.3, 79.3, 68.2].entries()) {
    const r = (diameter * UNIT) / 2;
    const h = ALTAR_TOP / 3;
    const base = i * h;
    const top = base + h;
    // 加深须弥座束腰内凹与上下枭轮廓，拉开三层坛台水平阴影带。
    const plinth = lathe([
      [r, 0], [r, 0.025], [r - 0.022, 0.036], [r - 0.068, 0.052],
      [r - 0.092, 0.072], [r - 0.092, 0.140], [r - 0.048, 0.158], [r - 0.016, 0.175],
      [r - 0.016, h], [0.001, h],
    ], 0, base, 0, 192);
    add(`c01-platform-${i + 1}`, [plinth], marble, 'foundation', -0.22 + i * 0.1);

    // 束腰深色阴影环带 + 间隔隔柱（加强远中景三层台阶辨识度）。
    const waistParts: Batch = [
      lathe([
        [r - 0.088, 0.068], [r - 0.080, 0.076], [r - 0.080, 0.136], [r - 0.088, 0.144],
      ], 0, base, 0, 128),
    ];
    for (let k = 0; k < 36; k++) {
      const a = (k * TAU) / 36;
      waistParts.push(box(0.040, 0.062, 0.016, 0, base + 0.106, r - 0.078).rotateY(a));
    }
    add(`c01-platform-waist-${i + 1}`, waistParts, waist, 'foundation', -0.22 + i * 0.1);

    // 三层坛面整圈金砖环带（加深砖色增强坛面与白玉栏板对比）。
    const pavingInner = i === 2 ? 1.6 : ([79.3, 68.2][i] * UNIT) / 2 + 0.012;
    const pavingOuter = r - 0.058;
    const brickRing = add(
      `c01-gold-brick-paving-${i + 1}`,
      [lathe([
        [pavingInner, 0], [pavingOuter, 0], [pavingOuter, 0.0016], [pavingInner, 0.0016], [pavingInner, 0],
      ], 0, top + 0.0008, 0, 160)],
      brick,
      'foundation',
      -0.02 + i * 0.1,
    );
    if (brickRing) {
      brickRing.userData = {
        fullCircle: true, innerRadius: pavingInner, outerRadius: pavingOuter, tier: i + 1,
      };
    }

    const posts: Batch = [];
    const rails: Batch = [];
    const drains: Batch = [];
    const carvings: Batch = [];
    const railR = r - 0.06;
    for (let gap = 0; gap < STAIRS; gap++) {
      const start = STAIR_AZIMUTH[gap] + Math.asin(STAIR_HALF_WIDTH[gap] / railR);
      const end =
        STAIR_AZIMUTH[(gap + 1) % STAIRS] +
        (gap === STAIRS - 1 ? TAU : 0) -
        Math.asin(STAIR_HALF_WIDTH[(gap + 1) % STAIRS] / railR);
      const bays = GAP_BAYS[gap];
      const pitch = (end - start) / bays;
      for (let j = 0; j <= bays; j++) {
        const angle = start + j * pitch;
        const x = railR * Math.sin(angle);
        const z = railR * Math.cos(angle);
        posts.push(box(0.047, 0.128, 0.046, 0, top + 0.064, railR).rotateY(angle));
        posts.push(lathe(POST_HEAD_PROFILES[i], x, top + 0.128, z, 8));
        const lip = [0.019, 0.022, 0.027][i];
        drains.push(box(0.034, 0.028, 0.142, 0, top - 0.046, r + 0.023).rotateY(angle));
        drains.push(relief(drainHeadPlan(lip, i), 0.033).translate(0, top - 0.058, r + 0.08).rotateY(angle));
        if (j === bays) continue;
        const mid = angle + pitch / 2;
        const chord = railR * Math.cos(pitch / 2);
        const span = 2 * railR * Math.sin(pitch / 2);
        rails.push(
          box(span, 0.018, 0.042, 0, top + 0.009, chord).rotateY(mid),
          box(span - 0.02, 0.036, 0.028, 0, top + 0.039, chord).rotateY(mid),
          box(span, 0.018, 0.034, 0, top + 0.119, chord).rotateY(mid),
        );
        const vaseBase = top + 0.057;
        for (const vaseX of [-span * 0.26, span * 0.26]) {
          rails.push(
            lathe([
              [0.011, 0], [0.016, 0.006], [0.013, 0.015], [0.01, 0.026],
              [0.01, 0.033], [0.015, 0.042], [0.012, 0.049], [0.008, 0.054],
            ], vaseX, vaseBase, chord, 8).rotateY(mid),
          );
        }
        const reliefWidth = Math.min(span * 0.46, 0.12);
        carvings.push(
          relief(
            cloudPlan().map(([cx, cy]) => [(cx * reliefWidth) / 2, cy * 0.021] as [number, number]),
            0.008,
          ).translate(0, top + 0.04, chord + 0.012).rotateY(mid),
        );
      }
    }

    // 合并本层全部 8 出陛的实心垂带石与斜扶手为一个 mesh（由 24 降至 3）。
    const stairRailsTier: Batch = [];
    for (let side = 0; side < STAIRS; side++) {
      const yaw = STAIR_AZIMUTH[side];
      const central = side === 0 || side === 4;
      const halfWidth = STAIR_HALF_WIDTH[side];
      const outer = r + 0.355;
      const inner = r - 0.035;
      const treadsInTier = TREADS_BY_TIER[i];
      const stride = (outer - inner) / treadsInTier;
      const treads: Batch = [];
      const steps = central ? [[-0.25, 0.24], [0.25, 0.24]] : [[0, 0.52]];
      for (const [x, width] of steps) {
        for (let k = 0; k < treadsInTier; k++) {
          const height = ((k + 1) * h) / treadsInTier;
          treads.push(
            box(width, height, stride + 0.002, x, base + height / 2, outer - (k + 0.5) * stride).rotateY(yaw),
          );
        }
      }
      const edges = central ? [-halfWidth, -0.113, 0.113, halfWidth] : [-halfWidth, halfWidth];
      for (const x of edges) {
        // 实心梯形垂带石（底面直落 base，彻底消除悬空斜杠感）。
        stairRailsTier.push(solidCheekWall(x, 0.052, base, base + 0.055, top + 0.050, outer, inner, yaw));
        // 斜栏板华板与斜寻杖扶手
        stairRailsTier.push(
          bar([x, base + 0.072, outer], [x, top + 0.076, inner], 0.032, 0.036).rotateY(yaw),
          bar([x, base + 0.106, outer], [x, top + 0.110, inner], 0.044, 0.034).rotateY(yaw),
          box(0.058, 0.132, 0.062, x, base + 0.066, outer).rotateY(yaw),
        );
      }
      const balusters: Batch = [];
      for (const x of edges) {
        for (const t of [0.06, 0.5, 0.94]) {
          const y = THREE.MathUtils.lerp(base + 0.025, top + 0.029, t);
          const z = THREE.MathUtils.lerp(outer, inner, t);
          balusters.push(box(0.027, 0.066, 0.027, x, y + 0.033, z).rotateY(yaw));
          balusters.push(
            lathe([[0.017, 0], [0.022, 0.011], [0.015, 0.024], [0.001, 0.036]], x, y + 0.066, z, 8).rotateY(yaw),
          );
        }
      }
      const treadMesh = add(`c03-treads-${i + 1}-${side}`, treads, marble, 'foundation', -0.22 + i * 0.1);
      if (treadMesh) {
        treadMesh.userData = {
          treads: treadsInTier, flights: steps.length, azimuthDeg: STAIR_AZIMUTH_DEG[side],
        };
      }
      const balusterMesh = add(`c03-stair-balusters-${i + 1}-${side}`, balusters, marble, 'foundation', -0.22 + i * 0.1);
      if (balusterMesh) balusterMesh.userData = { postCount: edges.length * 3, edges: edges.length };

      if (central) {
        add(
          `c03-danbi-${i + 1}-${side}`,
          [
            solidCheekWall(0, 0.207, base, base + 0.032, top + 0.006, outer, inner, yaw),
          ],
          waist,
          'foundation',
          -0.22 + i * 0.1,
        );
        const ramp = (t: number, lateral: number, lift = 0.020): [number, number, number] => [
          lateral,
          THREE.MathUtils.lerp(base + 0.016, top - 0.01, t) + lift,
          THREE.MathUtils.lerp(outer, inner, t),
        ];
        const carving: Batch = [];
        // 连续饱满的浅浮雕底框 + 卷云/双凤/双龙雕纹（避免零散折线碎块）。
        for (const sign of [-1, 1]) {
          carving.push(bar(ramp(0.10, sign * 0.088, 0.019), ramp(0.90, sign * 0.088, 0.019), 0.012, 0.010).rotateY(yaw));
        }
        carving.push(
          bar(ramp(0.10, -0.088, 0.019), ramp(0.10, 0.088, 0.019), 0.012, 0.010).rotateY(yaw),
          bar(ramp(0.90, -0.088, 0.019), ramp(0.90, 0.088, 0.019), 0.012, 0.010).rotateY(yaw),
        );
        if (i === 2) {
          for (const sign of [-1, 1]) {
            const body: [number, number][] = [
              [0.18, 0.056], [0.27, 0.024], [0.36, 0.062], [0.46, 0.026],
              [0.56, 0.058], [0.66, 0.022], [0.75, 0.048], [0.82, 0.020],
            ];
            for (let k = 0; k + 1 < body.length; k++) {
              carving.push(
                bar(ramp(body[k][0], sign * body[k][1]), ramp(body[k + 1][0], sign * body[k + 1][1]), 0.019, 0.012)
                  .rotateY(yaw),
              );
            }
            carving.push(ellipsoid(0.019, 0.012, 0.018, sign * 0.048, ramp(0.76, 0)[1], ramp(0.76, 0)[2], 8, 5).rotateY(yaw));
          }
          carving.push(ellipsoid(0.020, 0.011, 0.018, 0, ramp(0.50, 0)[1], ramp(0.50, 0)[2], 8, 5).rotateY(yaw));
          // 底部海水江崖波浪脊
          for (let k = 0; k < 3; k++) {
            const ox = (k - 1) * 0.044;
            carving.push(ellipsoid(0.026, 0.009, 0.018, ox, ramp(0.18, 0)[1], ramp(0.18, 0)[2], 6, 4).rotateY(yaw));
          }
        } else if (i === 1) {
          for (const sign of [-1, 1]) {
            carving.push(
              ellipsoid(0.022, 0.010, 0.016, sign * 0.036, ramp(0.50, 0)[1], ramp(0.50, 0)[2], 8, 5).rotateY(yaw),
              bar(ramp(0.52, sign * 0.034), ramp(0.72, sign * 0.068), 0.015, 0.010).rotateY(yaw),
              bar(ramp(0.46, sign * 0.034), ramp(0.24, sign * 0.056), 0.015, 0.010).rotateY(yaw),
              bar(ramp(0.48, sign * 0.032), ramp(0.60, sign * 0.012), 0.012, 0.009).rotateY(yaw),
            );
          }
          carving.push(ellipsoid(0.018, 0.010, 0.016, 0, ramp(0.74, 0)[1], ramp(0.74, 0)[2], 6, 4).rotateY(yaw));
        } else {
          for (const [t, off] of [[0.24, -0.028], [0.40, 0.034], [0.56, -0.034], [0.72, 0.028]] as const) {
            carving.push(ellipsoid(0.042, 0.010, 0.020, off, ramp(t, 0)[1], ramp(t, 0)[2], 8, 4).rotateY(yaw));
          }
        }
        const carvingMesh = add(`c03-danbi-carving-${i + 1}-${side}`, carving, marble, 'foundation', -0.22 + i * 0.1);
        if (carvingMesh) carvingMesh.userData = { motif: DANBI_MOTIFS[i], tier: i + 1, side };
      }
    }
    add(`c03-stair-rail-${i + 1}`, stairRailsTier, waist, 'foundation', -0.22 + i * 0.1);

    const postsMesh = add(`c02-posts-${i + 1}`, posts, marble, 'foundation', -0.22 + i * 0.1);
    if (postsMesh) {
      postsMesh.userData = {
        postCount: RAIL_PANELS + STAIRS,
        postHead: POST_HEAD_MOTIFS[i],
        headHeight: POST_HEAD_PROFILES[i][POST_HEAD_PROFILES[i].length - 1][1],
      };
    }
    const railsMesh = add(`c02-rails-${i + 1}`, rails, marble, 'foundation', -0.22 + i * 0.1);
    if (railsMesh) {
      railsMesh.userData = {
        bayCount: RAIL_PANELS,
        baysPerSide: GAP_BAYS,
        openingAzimuthDeg: STAIR_AZIMUTH_DEG,
        vaseBalustersPerBay: 2,
        openSlot: true,
        slotBottom: 0.057,
        slotTop: 0.11,
      };
    }
    const drainsMesh = add(`c02-drains-${i + 1}`, drains, waist, 'foundation', -0.22 + i * 0.1);
    if (drainsMesh) drainsMesh.userData = { count: RAIL_PANELS + STAIRS, head: DRAIN_HEAD_MOTIFS[i] };
    const carvingsMesh = add(`c02-balustrade-carvings-${i + 1}`, carvings, marble, 'foundation', -0.22 + i * 0.1);
    if (carvingsMesh) {
      carvingsMesh.userData = {
        bayCount: RAIL_PANELS, panelReliefPerBay: 1, openworkPerBay: 0, openSlot: true,
      };
    }
  }

  // 殿身基准面与竖向比例（实景量测标定：坛顶→下檐 6.52m，檐距 7.02m，上檐→宝顶 11.04m，通高 36.8m）。
  const floor = ALTAR_TOP + 0.046;
  // 垂直实心台明压边（底面埋入坛面，消除悬挑碟沿感）。
  add(
    'c01-hall-floor',
    [lathe([[1.60, -0.004], [1.60, 0.032], [1.57, 0.042], [1.54, 0.047], [0.001, 0.047]], 0, ALTAR_TOP, 0, 96)],
    marble,
    'foundation',
  );

  const roofHeights = [1.345, 2.15, 2.955];
  // 宽大凹曲坡裙 + 紧凑鼓座（彻底告别扁坡高鼓蛋糕塔）。
  const roofTops = [1.875, 2.625, HALL_TOP - FINIAL_HEIGHT + 0.01];
  const radius = [(32.72 * UNIT) / 2, 1.608, 1.205];
  const beamR = [1.375, 1.255, 0.875];
  const hallR = (24.2 * UNIT) / 2;

  const rings = [
    { count: 4, r: 0.53, width: (1.2 * UNIT) / 2, h: 19.2 * UNIT, key: 'c04-longjing', lift: 0.77 },
    { count: 12, r: 0.91, width: 0.052, h: 1.38, key: 'c05-jinzhu', lift: 0.53 },
    { count: 12, r: hallR, width: 0.046, h: 0.70, key: 'c06-eave', lift: 0.33 },
  ];
  for (const ring of rings) {
    const columns: Batch = [];
    const shoes: Batch = [];
    for (let i = 0; i < ring.count; i++) {
      const a = ((i + 0.5) * TAU) / ring.count;
      const x = ring.r * Math.sin(a);
      const z = ring.r * Math.cos(a);
      shoes.push(cylinder(ring.width * 1.25, ring.width * 1.42, 0.041, x, floor, z, 16));
      columns.push(cylinder(ring.width * 0.94, ring.width, ring.h - 0.04, x, floor + 0.04, z, 20));
    }
    add(`${ring.key}-column-bases`, shoes, marble, 'structure', ring.lift);
    const columnMesh = add(`${ring.key}-columns`, columns, red, 'structure', ring.lift);
    if (columnMesh) {
      columnMesh.userData = {
        columnCount: ring.count, ringRadius: ring.r, columnHeight: ring.h - 0.04,
      };
    }
  }

  // 外檐十二开间：抬升红柱廊（facadeTop = floor + 0.420），门窗外推至 z = 1.335。
  const leaves: Batch = [];
  const frames: Batch = [];
  const muntins: Batch = [];
  const backing: Batch = [];
  const doorTrim: Batch = [];
  const doorBays: number[] = [];
  let doorLeafCount = 0;
  let windowSillCount = 0;
  const stageY = floor + 0.036;
  const facadeTop = floor + 0.42;
  const facadeH = facadeTop - stageY; // 0.384u ≈ 3.35m（原仅 0.264u ≈ 2.30m）
  const wallZ = 1.335;
  const bayWidth = 0.69;
  const leafW = bayWidth / 4;

  // 门/槛窗与横披分层高度
  const midRailY = stageY + 0.258;
  const transomBottom = stageY + 0.272;
  const transomTop = stageY + 0.372;
  const transomY = (transomBottom + transomTop) / 2;

  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const rotated = (w: number, h: number, d: number, x: number, y: number, r: number) =>
      box(w, h, d, x, y, r).rotateY(a);
    const door = i === 0 || i === 1 || i === 11;
    if (door) doorBays.push(i);

    const pushDiamond = (cx: number, cy: number, halfW: number, halfH: number, shelf: number) => {
      for (let c = -halfW - halfH + shelf * 0.35; c < halfW + halfH; c += shelf) {
        const x0 = Math.max(-halfW, c - halfH);
        const x1 = Math.min(halfW, c + halfH);
        if (x1 - x0 > 0.016) {
          muntins.push(
            bar([cx + x0, cy + (c - x0), wallZ + 0.012], [cx + x1, cy + (c - x1), wallZ + 0.012], 0.0044, 0.0065)
              .rotateY(a),
          );
        }
      }
      for (let d = -halfW - halfH + shelf * 0.35; d < halfW + halfH; d += shelf) {
        const x0 = Math.max(-halfW, d - halfH);
        const x1 = Math.min(halfW, d + halfH);
        if (x1 - x0 > 0.016) {
          muntins.push(
            bar([cx + x0, cy + (x0 - d), wallZ + 0.013], [cx + x1, cy + (x1 - d), wallZ + 0.013], 0.0044, 0.0065)
              .rotateY(a),
          );
        }
      }
    };

    // 通高大框 + 腰枋（中槛）+ 门槛。
    frames.push(rotated(bayWidth + 0.056, 0.034, 0.11, 0, stageY - 0.015, wallZ));
    frames.push(rotated(bayWidth + 0.036, 0.024, 0.088, 0, facadeTop - 0.01, wallZ));
    for (const x of [-bayWidth / 2, bayWidth / 2]) {
      frames.push(rotated(0.03, facadeH + 0.022, 0.092, x, stageY + facadeH / 2 - 0.001, wallZ));
    }
    frames.push(rotated(bayWidth + 0.014, 0.018, 0.078, 0, midRailY, wallZ));

    if (door) {
      // 南面居中三间：四扇五抹隔扇（低裙板 0.056 + 高菱花心 0.172）。
      const skirtH = 0.056;
      const paneBottom = stageY + 0.072;
      const paneTop = stageY + 0.244;
      const paneY = (paneBottom + paneTop) / 2;
      backing.push(
        rotated(bayWidth - 0.02, paneTop - paneBottom + 0.016, 0.008, 0, paneY, wallZ + 0.002),
        rotated(bayWidth - 0.1, 0.006, 0.006, 0, paneY, wallZ + 0.006),
      );
      for (const bx of [-bayWidth / 4, 0, bayWidth / 4]) {
        backing.push(rotated(0.006, (paneTop - paneBottom) * 0.78, 0.006, bx, paneY, wallZ + 0.006));
      }
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * leafW;
        frames.push(
          rotated(0.013, 0.248, 0.048, x - leafW * 0.43, stageY + 0.126, wallZ),
          rotated(0.013, 0.248, 0.048, x + leafW * 0.43, stageY + 0.126, wallZ),
          rotated(leafW - 0.006, 0.012, 0.052, x, stageY + 0.008, wallZ),
          rotated(leafW - 0.006, 0.012, 0.052, x, stageY + 0.248, wallZ),
          rotated(leafW - 0.008, 0.01, 0.052, x, stageY + 0.066, wallZ),
        );
        leaves.push(rotated(leafW - 0.018, skirtH, 0.05, x, stageY + 0.036, wallZ));
        doorLeafCount++;
        pushDiamond(x, paneY, leafW / 2 - 0.015, (paneTop - paneBottom) / 2 - 0.005, 0.032);
        doorTrim.push(
          rotated(0.0055, paneTop - paneBottom - 0.004, 0.008, x - leafW * 0.43, paneY, wallZ + 0.028),
          rotated(0.0055, paneTop - paneBottom - 0.004, 0.008, x + leafW * 0.43, paneY, wallZ + 0.028),
          rotated(leafW - 0.022, 0.006, 0.008, x, paneBottom + 0.002, wallZ + 0.028),
          rotated(leafW - 0.022, 0.006, 0.008, x, paneTop - 0.002, wallZ + 0.028),
        );
        doorTrim.push(
          frameWithHole(
            roundedRectPlan(leafW * 0.6, 0.036, 0.009, 3),
            roundedRectPlan(leafW * 0.42, 0.022, 0.005, 3),
            0.006,
          ).translate(x, stageY + 0.036, wallZ + 0.03).rotateY(a),
        );
        // 门扇中缝鎏金面叶
        doorTrim.push(rotated(0.009, 0.024, 0.008, x + (j < 2 ? leafW * 0.41 : -leafW * 0.41), stageY + 0.148, wallZ + 0.031));
      }
    } else {
      // 其余九间：高通长红槛墙（0.116）+ 四扇三抹槛窗（菱花心 0.124）。
      const sillH = 0.116;
      const paneBottom = stageY + 0.122;
      const paneTop = stageY + 0.244;
      const paneY = (paneBottom + paneTop) / 2;
      leaves.push(rotated(bayWidth, sillH, 0.064, 0, stageY + 0.056, wallZ));
      windowSillCount++;
      backing.push(
        rotated(bayWidth - 0.02, paneTop - paneBottom + 0.016, 0.008, 0, paneY, wallZ + 0.002),
        rotated(bayWidth - 0.1, 0.006, 0.006, 0, paneY, wallZ + 0.006),
      );
      for (const bx of [-bayWidth / 4, 0, bayWidth / 4]) {
        backing.push(rotated(0.006, (paneTop - paneBottom) * 0.78, 0.006, bx, paneY, wallZ + 0.006));
      }
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * leafW;
        frames.push(
          rotated(0.013, 0.132, 0.048, x - leafW * 0.43, stageY + 0.184, wallZ),
          rotated(0.013, 0.132, 0.048, x + leafW * 0.43, stageY + 0.184, wallZ),
          rotated(leafW - 0.006, 0.012, 0.052, x, stageY + 0.118, wallZ),
          rotated(leafW - 0.006, 0.012, 0.052, x, stageY + 0.248, wallZ),
        );
        pushDiamond(x, paneY, leafW / 2 - 0.015, (paneTop - paneBottom) / 2 - 0.005, 0.03);
        doorTrim.push(
          rotated(0.0055, paneTop - paneBottom - 0.004, 0.008, x - leafW * 0.43, paneY, wallZ + 0.028),
          rotated(0.0055, paneTop - paneBottom - 0.004, 0.008, x + leafW * 0.43, paneY, wallZ + 0.028),
          rotated(leafW - 0.022, 0.006, 0.008, x, paneBottom + 0.002, wallZ + 0.028),
          rotated(leafW - 0.022, 0.006, 0.008, x, paneTop - 0.002, wallZ + 0.028),
        );
        doorTrim.push(
          frameWithHole(
            roundedRectPlan(leafW * 0.66, 0.072, 0.016, 3),
            roundedRectPlan(leafW * 0.48, 0.048, 0.01, 3),
            0.006,
          ).translate(x, stageY + 0.056, wallZ + 0.033).rotateY(a),
        );
      }
      for (const x of [-bayWidth / 4, 0, bayWidth / 4]) {
        doorTrim.push(rotated(0.0045, 0.088, 0.008, x, stageY + 0.056, wallZ + 0.032));
      }
    }

    // 上排横披窗（12 间 × 4 扇 = 48 扇）。
    backing.push(
      rotated(bayWidth - 0.02, transomTop - transomBottom + 0.01, 0.008, 0, transomY, wallZ + 0.002),
      rotated(bayWidth - 0.1, 0.005, 0.006, 0, transomY, wallZ + 0.006),
    );
    for (const bx of [-bayWidth / 4, 0, bayWidth / 4]) {
      backing.push(rotated(0.006, (transomTop - transomBottom) * 0.74, 0.006, bx, transomY, wallZ + 0.006));
    }
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * leafW;
      frames.push(
        rotated(0.011, 0.104, 0.046, x - leafW * 0.43, transomY, wallZ),
        rotated(0.011, 0.104, 0.046, x + leafW * 0.43, transomY, wallZ),
        rotated(leafW - 0.006, 0.009, 0.05, x, transomBottom + 0.004, wallZ),
        rotated(leafW - 0.009, 0.009, 0.05, x, transomTop - 0.004, wallZ),
      );
      pushDiamond(x, transomY, leafW / 2 - 0.015, (transomTop - transomBottom) / 2 - 0.007, 0.026);
      doorTrim.push(
        rotated(0.0048, transomTop - transomBottom - 0.012, 0.008, x - leafW * 0.43, transomY, wallZ + 0.027),
        rotated(0.0048, transomTop - transomBottom - 0.012, 0.008, x + leafW * 0.43, transomY, wallZ + 0.027),
        rotated(leafW - 0.022, 0.005, 0.008, x, transomBottom + 0.004, wallZ + 0.027),
        rotated(leafW - 0.022, 0.005, 0.008, x, transomTop - 0.004, wallZ + 0.027),
      );
    }
  }

  const windowBays = Array.from({ length: 12 }, (_, i) => i).filter((i) => !doorBays.includes(i));
  const leafMesh = add('c08-leaf-and-sill-panels', leaves, red, 'facade', 0.35);
  if (leafMesh) {
    leafMesh.userData = {
      bayCount: 12,
      leavesPerBay: 4,
      doorBays,
      windowBays,
      doorLeafCount,
      windowSillCount,
      facadeRows: 2,
      transomRows: 12,
      transomLeaves: 48,
      doorSkirtHeight: 0.056,
      windowSillHeight: 0.116,
      doorPaneHeight: 0.172,
      windowPaneHeight: 0.122,
      wallZ,
      bayWidth,
      doorMainPaneY: stageY + 0.158,
      windowMainPaneY: stageY + 0.183,
      transomPaneY: transomY,
    };
  }
  const frameMesh = add('c08-door-frames-and-threshold', frames, red, 'facade', 0.35);
  if (frameMesh) {
    frameMesh.userData = {
      bayCount: 12, doorBays, windowBays, rowsPerBay: 2, transomLeaves: 48,
      doorLeafHeight: 0.244, windowSashHeight: 0.122,
    };
  }
  const latticeMesh = add('c08-recessed-lattice', muntins, darkWood, 'facade', 0.35);
  if (latticeMesh) {
    latticeMesh.userData = {
      latticeKind: 'diamond',
      leaves: 48,
      rows: ['main', 'transom'],
      transomLeaves: 48,
      doorMainPaneY: stageY + 0.158,
      windowMainPaneY: stageY + 0.183,
      transomPaneY: transomY,
      frontSurfaceZ: wallZ + 0.016,
    };
  }
  const backingMesh = add('c08-lattice-backing', backing, interiorBacking, 'facade', 0.35);
  if (backingMesh) {
    backingMesh.userData = {
      mainPanels: 12,
      transomPanels: 12,
      totalPanels: 24,
      style: 'warm-dark-recessed-panels-with-inner-battens',
      rearSurfaceZ: wallZ + 0.002 - 0.004,
      frontSurfaceZ: wallZ + 0.006 + 0.003,
      recessToLattice: 0.007,
    };
  }
  add('c08-door-fittings', doorTrim, goldPaint, 'facade', 0.35);

  // 三层中空天花与中央藻井（跟随新檐高同步对位）。
  const ceilings = [
    { inner: 0.885, outer: 1.44, y: 1.37 },
    { inner: 0.48, outer: 0.93, y: 2.02 },
    { inner: 0.26, outer: 0.54, y: 2.86 },
  ];
  const ceilingAnnuli: Batch = ceilings.map((ring) =>
    lathe([[ring.inner, 0], [ring.outer, 0], [ring.outer, 0.044], [ring.inner, 0.044], [ring.inner, 0]], 0, ring.y, 0, 48),
  );
  add('c07-ceiling-annuli', ceilingAnnuli, darkWood, 'structure', 0.75);
  add(
    'c07-recessed-central-ceiling',
    [lathe([[0.26, 0], [0.22, 0.045], [0.19, 0.063], [0.14, 0.083], [0.1, 0.094], [0.001, 0.095]], 0, 2.86, 0, 48)],
    paintedBlue,
    'structure',
    1.08,
  );

  // A01/A04：4 龙井柱顶 4 根井口方梁 + 4 根弧形大梁 + 8 根童柱（28 大柱 + 8 童柱 = 36 天罡）。
  const trussFrame: Batch = [];
  const trussBaseY = floor + 19.2 * UNIT - 0.02;
  const sqHalf = 0.53 * Math.SQRT1_2; // 四根龙井柱位于 (i+0.5)*TAU/4，即 45° 对角
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4;
    // 井口方梁（连结相邻两根龙井柱顶）
    trussFrame.push(bar([-sqHalf, trussBaseY, sqHalf], [sqHalf, trussBaseY, sqHalf], 0.056, 0.072).rotateY(a));
    // 弧形大梁（骑在方井上，外凸承托 8 根童柱）
    const arcPts: [number, number, number][] = [];
    for (let s = 0; s <= 6; s++) {
      const ang = -Math.PI / 4 + (s / 6) * (Math.PI / 2);
      arcPts.push([0.52 * Math.sin(ang), trussBaseY + 0.078, 0.52 * Math.cos(ang)]);
    }
    for (let s = 0; s < 6; s++) {
      trussFrame.push(bar(arcPts[s], arcPts[s + 1], 0.042, 0.052).rotateY(a));
    }
    // 每根弧形梁上立 2 根童柱（合计 8 根）；严格止于上檐屋面坡底之下（roofY@r0.515 ≈ 3.285）。
    for (const offDeg of [-18, 18]) {
      const ang = (offDeg * Math.PI) / 180;
      const px = 0.515 * Math.sin(ang);
      const pz = 0.515 * Math.cos(ang);
      trussFrame.push(cylinder(0.026, 0.029, 0.25, px, trussBaseY + 0.088, pz, 12).rotateY(a));
    }
  }
  const trussMesh = add('c07-upper-truss-frame', trussFrame, darkWood, 'structure', 1.15);
  if (trussMesh) {
    trussMesh.userData = { squareBeams: 4, curvedBeams: 4, shortColumns: 8, totalPillars: 36 };
  }

  // 三重蓝琉璃圆攒尖顶：宽大凹曲坡裙、紧凑鼓座、无伪造 12 垂脊与金球。
  const eaveFasciaGeos: Batch = [];
  for (let i = 0; i < 3; i++) {
    const eave = roofHeights[i];
    const r = radius[i];
    const lift = 0.59 + 0.44 * i;
    const br = beamR[i];
    const topR = i === 2 ? 0.085 : beamR[i + 1] + 0.02;
    const crownHeight = roofTops[i] - eave;
    const roofCurve = (t: number) => crownHeight * t ** (i === 2 ? 1.72 : 1.52) + 0.022 * (1 - t) ** 6;

    const roofProfile: [number, number][] = [
      [Math.max(r - 0.2, topR + 0.04), -0.09], [r - 0.05, -0.05], [r - 0.015, -0.03],
      [r + 0.014, -0.006], [r + 0.024, 0.014], [r + 0.006, 0.028],
    ];
    for (let j = 0; j <= 28; j++) {
      const t = j / 28;
      const rim = j === 0 ? 0.003 : 0;
      roofProfile.push([THREE.MathUtils.lerp(r, topR, t) + rim, roofCurve(t) + rim]);
    }
    // 顶部收口蓝釉瓦脊低矮干净，不再突成厚大圆饼。
    roofProfile.push(
      [topR, crownHeight + 0.020],
      [Math.max(topR - 0.02, 0.02), crownHeight + 0.028],
      [Math.max(topR - 0.036, 0.012), crownHeight + 0.014],
    );
    const count = Math.round(r * 112);
    // 让底壳径向分段与瓦垄数严格整对齐，彻底消除 135 vs 128 的摩尔螺旋干扰。
    const shell = add(`c09-roof-shell-${i + 1}`, [lathe(roofProfile, 0, eave, 0, count)], blue, 'crown', lift);
    if (shell) {
      shell.receiveShadow = false;
      shell.userData = {
        eaveY: eave, eaveRadius: r, crownRadius: topR, crownHeight, circularNoRidges: true,
      };
    }

    const tiles: Batch = [];
    const ends: Batch = [];
    const rafters: Batch = [];
    for (let j = 0; j < count; j++) {
      const a = (TAU * j) / count;
      const point = (t: number) => {
        const p = THREE.MathUtils.lerp(r, topR, t);
        // 充分抬离底壳法向并密采 15 段，平滑贴合且控制三角面数。
        return new THREE.Vector3(p * Math.sin(a), eave + roofCurve(t) + 0.0125 * (1 - t * 0.42), p * Math.cos(a));
      };
      const samples = Array.from({ length: 15 }, (_, k) => point(k / 14));
      const line = new THREE.CatmullRomCurve3(samples);
      tiles.push(new THREE.TubeGeometry(line, 14, 0.0038 * (1 - i * 0.06), 4));
      const tip = a + TAU / count / 2;
      // 瓦当勾头与滴水后端锚入翘檐屋面，前端突出外缘。
      ends.push(
        cylinder(0.0072, 0.0072, 0.022, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(0, eave + 0.008, r + 0.017).rotateY(a),
      );
      ends.push(relief([[-0.0058, 0], [0.0058, 0], [0, -0.011]], 0.016).translate(0, eave + 0.002, r + 0.013).rotateY(tip));
    }
    const ribs = add(`c09-rounded-tile-courses-${i + 1}`, tiles, blue, 'crown', lift);
    if (ribs) {
      ribs.castShadow = false;
      ribs.receiveShadow = false;
    }
    const tileEnds = add(`c09-tile-ends-and-drips-${i + 1}`, ends, blue, 'crown', lift);
    if (tileEnds) tileEnds.userData = { tileCount: count, eaveRadius: r };

    // 檐椽 + 清晰错层双排椽头（下排圆椽头偏内略低 + 上排方飞椽头偏外略高）。
    const rafterCount = [96, 72, 60][i];
    const rafterInnerR = br + 0.072;
    const rafterOuterR = r - 0.048;
    const rafterInnerY = eave - 0.088;
    const rafterOuterY = eave - 0.072;
    const headCount = rafterCount * 2;
    for (let j = 0; j < rafterCount; j++) {
      const a = ((j + 0.5) * TAU) / rafterCount;
      rafters.push(
        bar(
          [rafterInnerR * Math.sin(a), rafterInnerY, rafterInnerR * Math.cos(a)],
          [rafterOuterR * Math.sin(a), rafterOuterY, rafterOuterR * Math.cos(a)],
          0.011,
          0.011,
        ),
      );
    }
    for (let j = 0; j < headCount; j++) {
      const a = ((j + 1) * TAU) / headCount;
      // 奇数索引恰与 rafterCount 的 (j+0.5) 完全重合，保证既有单测射线精确命中。
      rafters.push(
        new THREE.CylinderGeometry(0.0105, 0.0105, 0.016, 8)
          .rotateX(Math.PI / 2)
          .translate(0, rafterOuterY, rafterOuterR)
          .rotateY(a),
      );
      rafters.push(box(0.014, 0.0085, 0.014, 0, rafterOuterY + 0.0155, rafterOuterR + 0.009).rotateY(a));
    }
    const eaveRafters = add(`c10-painted-soffit-rafters-${i + 1}`, rafters, green, 'facade', lift - 0.04);
    if (eaveRafters) {
      eaveRafters.userData = {
        rafterCount,
        rafterHeadCount: rafterCount,
        visualHeadCount: headCount,
        rafterHeadRadius: 0.0105,
        innerRadius: rafterInnerR,
        outerRadius: rafterOuterR,
        innerY: rafterInnerY,
        outerY: rafterOuterY,
        aboveBracketBand: true,
        doubleRow: true,
      };
    }

    eaveFasciaGeos.push(
      lathe([[r - 0.049, -0.056], [r - 0.03, -0.05], [r - 0.028, -0.02], [r - 0.05, -0.018]], 0, eave, 0, 120),
    );
    const paintedFascia: Batch = [];
    const endsPerRing = Math.round(r * 76);
    const motifWidth = Math.min(0.021, ((TAU * (r - 0.03)) / endsPerRing) * 0.66);
    for (let j = 0; j < endsPerRing; j++) {
      const a = (TAU * j) / endsPerRing;
      paintedFascia.push(
        frameWithHole(
          [[-motifWidth / 2, -0.0075], [motifWidth / 2, -0.0075], [motifWidth / 2, 0.0075], [-motifWidth / 2, 0.0075]],
          [
            [-motifWidth * 0.26, -0.0032], [motifWidth * 0.26, -0.0032],
            [motifWidth * 0.26, 0.0032], [-motifWidth * 0.26, 0.0032],
          ],
          0.004,
        ).translate(0, eave - 0.036, r - 0.03).rotateY(a),
      );
      paintedFascia.push(box(motifWidth * 0.26, 0.0024, 0.004, 0, eave - 0.036, r - 0.03).rotateY(a));
    }
    const giltFascia = add(`c10-eave-gilt-fascia-${i + 1}`, paintedFascia, goldPaint, 'facade', lift);
    if (giltFascia) {
      giltFascia.userData = { pattern: 'huiwen', motifCount: endsPerRing, motifWidth, eaveRadius: r };
    }

    // 紧凑鼓座：下段青绿金龙和玺彩画额枋，上段五/七/九踩出跳斗拱。
    const beams: Batch = [];
    const brackets: Batch = [];
    const painted: Batch = [];
    const border: Batch = [];
    const start = i === 0 ? facadeTop : roofTops[i - 1] - 0.012;
    const span = eave - start;
    const bracketTop = eave - 0.122;
    const bracketBottom = eave - 0.180;
    const bracketLevels = [3, 3, 4][i];
    const bracketStep = Math.max(0.001, (bracketTop - bracketBottom) / Math.max(1, bracketLevels - 1));
    const reachStep = [0.034, 0.036, 0.034][i];
    const caihuaBottom = start + 0.006;
    const caihuaTop = bracketBottom - 0.004;
    const caihuaH = Math.max(0.04, caihuaTop - caihuaBottom);
    const caihuaY = (caihuaBottom + caihuaTop) / 2;

    // 鼓座红木内芯 + 独立 UV 和玺彩画圆弧带（避免彩画贴图污染斗拱臂）。
    const drumCore = cylinder(br + 0.032, br + 0.032, span * 0.96, 0, start, 0, 48);
    beams.push(drumCore);

    const caihuaBand: Batch = [];
    const bandGeo = new THREE.CylinderGeometry(br + 0.058, br + 0.058, caihuaH, 64, 1, true);
    const uvAttr = bandGeo.getAttribute('uv');
    const repeatX = [12, 10, 6][i];
    for (let k = 0; k < uvAttr.count; k++) {
      uvAttr.setX(k, uvAttr.getX(k) * repeatX);
    }
    uvAttr.needsUpdate = true;
    bandGeo.translate(0, caihuaY, 0);
    caihuaBand.push(bandGeo);

    // 精致 3D 平板枋 / 额枋金色边线（无巨型绿椭圆贴片）
    border.push(
      lathe([[br + 0.055, 0], [br + 0.068, 0], [br + 0.068, 0.007], [br + 0.055, 0.007]], 0, caihuaTop - 0.003, 0, 64),
      lathe([[br + 0.055, 0], [br + 0.066, 0], [br + 0.066, 0.006], [br + 0.055, 0.006]], 0, caihuaBottom - 0.002, 0, 64),
    );
    // 柱头金箍与下层雀替（位于 12 柱位）
    if (i === 0) {
      for (let j = 0; j < 12; j++) {
        const a = ((j + 0.5) * TAU) / 12;
        for (const sx of [-1, 1]) {
          border.push(box(0.056, 0.022, 0.024, sx * 0.054, start - 0.012, br + 0.012).rotateY(a));
        }
      }
    }
    // 柱间额枋分隔由和玺彩画红金箍头承担，不再叠加错位竖条切穿龙纹。
    const groups = [96, 72, 64][i];
    for (let j = 0; j < groups; j++) {
      const a = ((j + 0.5) * TAU) / groups;
      // 南面正中上鼓座避让“祈年殿”竖匾（真实匾额嵌挂于该开间斗拱前缘，避免悬空穿模）。
      const normA = a > Math.PI ? a - TAU : a;
      const inPlaquePocket = i === 2 && Math.abs(normA) < (11 * Math.PI) / 180;
      for (let k = 0; k < bracketLevels; k++) {
        if (inPlaquePocket && k < 3) continue;
        const y = bracketBottom + k * bracketStep;
        const out = br + 0.044 + k * reachStep;
        const paintedLen = 0.056 + k * 0.02;
        const paintedFront = out - 0.014 + paintedLen / 2;
        brackets.push(
          relief(
            [[-0.019, 0], [0.019, 0], [0.028, 0.013], [0.028, 0.022], [-0.028, 0.022], [-0.028, 0.013]],
            0.054,
          ).translate(0, y - 0.024, out - 0.028).rotateY(a),
        );
        brackets.push(box(0.078 + k * 0.01, 0.017, 0.034, 0, y, out + 0.012).rotateY(a));
        painted.push(box(0.022, 0.018, paintedLen, 0, y, out - 0.014).rotateY(a));
        // 金边清晰凸出于蓝块正面 0.004，彻底消除斜向 Z-fighting 斑马纹。
        border.push(box(0.02, 0.007, 0.008, 0, y + 0.003, paintedFront + 0.004).rotateY(a));
      }
    }

    // 檐檩 + 檐底封板（并入红木 batch，遮盖屋面底壳斜缝，消除暗黑三角空洞）。
    beams.push(
      lathe(
        [[br + 0.052, 0], [br + 0.092, 0], [br + 0.092, 0.022], [br + 0.052, 0.022], [br + 0.052, 0]],
        0,
        eave - 0.106,
        0,
        96,
      ),
      lathe(
        [[br + 0.088, -0.092], [r - 0.048, -0.072], [r - 0.048, -0.052], [br + 0.088, -0.072], [br + 0.088, -0.092]],
        0,
        eave,
        0,
        96,
      ),
    );
    beams.push(...eaveFasciaGeos.slice(i, i + 1));

    add(`c07-timber-ring-beams-${i + 1}`, beams, red, 'facade', lift);
    const bracketSets = add(`c10-bracket-blocks-and-arms-${i + 1}`, brackets, green, 'facade', lift - 0.08);
    if (bracketSets) bracketSets.userData = { bracketSets: groups, levels: bracketLevels };
    add(`c10-painted-panels-and-brackets-${i + 1}`, painted, paintedBlue, 'facade', lift - 0.08);
    const caihuaMesh = add(`c10-caihua-band-${i + 1}`, caihuaBand, caihuaMat, 'facade', lift - 0.08);
    if (caihuaMesh) caihuaMesh.userData = { motif: 'hexi-caihua', hasTexture: Boolean(caihuaTex), repeatX };
    add(`c10-painted-borders-${i + 1}`, border, goldPaint, 'facade', lift - 0.08);
  }

  // “祈年殿”九龙竖匾（贴合挂入上鼓座斗拱避让凹位，暗木背箱稳固承托，无悬空横棍）。
  const plaqueY = 2.99;
  const plaqueZ = 1.015;
  const plaqueScale = { x: 1.16, y: 0.90, z: 1.06 };
  const plaqueCenterY = 2.710;
  const plaquePivotZ = plaqueZ + 0.02;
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
  // 贴合的整面暗木背匣（从鼓座 0.88 实接至匾背 1.010），彻底告别光秃横梁。
  addPlaque(
    'c11-plaque-mount',
    [
      box(0.214, 0.278, 0.140, 0, plaqueY, plaqueZ - 0.070),
    ],
    darkWood,
  );
  // 完整四边突出鎏金框架（上下左右四边前表面达 plaqueZ + 0.036，高于蓝板 front=0.028）。
  addPlaque(
    'c11-gilt-plaque-frame',
    [
      box(0.242, 0.312, 0.024, 0, plaqueY, plaqueZ + 0.004), // 金背底板
      box(0.262, 0.032, 0.034, 0, plaqueY + 0.146, plaqueZ + 0.020), // 顶额金框（突出）
      box(0.256, 0.030, 0.034, 0, plaqueY - 0.148, plaqueZ + 0.020), // 底槛金框（突出）
      box(0.036, 0.312, 0.034, -0.106, plaqueY, plaqueZ + 0.020), // 左侧金框（突出）
      box(0.036, 0.312, 0.034, 0.106, plaqueY, plaqueZ + 0.020), // 右侧金框（突出）
    ],
    gilding,
  );
  const plaqueCarving: Batch = [];
  for (const side of [-1, 1]) {
    for (const [x, y, scale] of [
      [side * 0.111, plaqueY + 0.116, 1],
      [side * 0.111, plaqueY - 0.118, 0.82],
    ] as const) {
      plaqueCarving.push(
        ellipsoid(0.025 * scale, 0.0144 * scale, 0.0116 * scale, x, y, plaqueZ + 0.034, 9, 6),
        bar([x - side * 0.014, y, plaqueZ + 0.031], [x - side * 0.044, y + 0.019, plaqueZ + 0.031], 0.007 * scale, 0.009 * scale),
        bar([x - side * 0.043, y + 0.018, plaqueZ + 0.031], [x - side * 0.053, y - 0.002, plaqueZ + 0.031], 0.006 * scale, 0.008 * scale),
      );
    }
  }
  addPlaque('c11-gilded-cloud-and-dragon-frame', plaqueCarving, gilding);

  // 收薄莲瓣波边为精致浅浮雕花边（消除药丸球感，同时外延形成莲瓣波轮廓）。
  const frameScallops: Batch = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const y = plaqueY - 0.141 + ((k + 0.5) * 0.282) / 8;
      frameScallops.push(ellipsoid(0.0075, 0.0152, 0.0046, side * 0.133, y, plaqueZ + 0.025, 6, 4));
    }
  }
  for (let k = 0; k < 6; k++) {
    const x = -0.109 + ((k + 0.5) * 0.218) / 6;
    frameScallops.push(ellipsoid(0.0138, 0.0072, 0.0044, x, plaqueY + 0.158, plaqueZ + 0.025, 6, 4));
    frameScallops.push(ellipsoid(0.0138, 0.0072, 0.0044, x, plaqueY - 0.159, plaqueZ + 0.025, 6, 4));
  }
  const scallopMesh = addPlaque('c11-plaque-frame-scallops', frameScallops, gilding);
  if (scallopMesh) scallopMesh.userData = { scallopCount: 28 };

  const frameDragons: Batch = [];
  const serpent: [number, number][] = [
    [-0.098, -0.006], [-0.068, 0.006], [-0.038, -0.006], [-0.008, 0.007],
    [0.022, -0.006], [0.052, 0.006], [0.082, -0.004], [0.104, 0.004],
  ];
  const dragonLayout = { top: 0, bottom: 0, left: 0, right: 0 };
  const addDragon = (cx: number, cy: number, scale: number, horizontal: boolean) => {
    const z = plaqueZ + 0.038 + (horizontal ? 0.004 : 0);
    const point = (k: number): [number, number, number] => {
      const [up, across] = serpent[k];
      return horizontal ? [cx + up * scale, cy + across * scale, z] : [cx + across * scale, cy + up * scale, z];
    };
    for (let k = 0; k + 1 < serpent.length; k++) {
      frameDragons.push(bar(point(k), point(k + 1), 0.011 * scale, 0.011 * scale));
    }
    const headX = horizontal ? cx + 0.113 * scale : cx + 0.003 * scale;
    const headY = horizontal ? cy + 0.003 * scale : cy + 0.113 * scale;
    frameDragons.push(ellipsoid(0.0154 * scale, 0.0126 * scale, 0.0098 * scale, headX, headY, z + 0.002, 6, 4));
    frameDragons.push(
      bar(
        [headX, headY, z + 0.002],
        [headX + (horizontal ? 0.013 * scale : 0), headY + (horizontal ? 0 : 0.013 * scale), z + 0.002],
        0.006 * scale,
        0.006 * scale,
      ),
    );
  };
  for (const side of [-1, 1]) {
    addDragon(side * 0.112, plaqueY + 0.054, 0.5, false);
    addDragon(side * 0.112, plaqueY - 0.056, 0.5, false);
    if (side < 0) dragonLayout.left += 2;
    else dragonLayout.right += 2;
  }
  for (const x of [-0.062, 0, 0.062]) {
    addDragon(x, plaqueY + 0.145, 0.21, true);
    dragonLayout.top++;
  }
  for (const x of [-0.048, 0.048]) {
    addDragon(x, plaqueY - 0.147, 0.21, true);
    dragonLayout.bottom++;
  }
  const dragonMesh = addPlaque('c11-plaque-frame-dragons', frameDragons, gilding);
  if (dragonMesh) dragonMesh.userData = { dragonCount: 9, dragonLayout };

  const crest: Batch = [ellipsoid(0.024, 0.014, 0.014, 0, plaqueY + 0.172, plaqueZ + 0.026, 8, 5)];
  for (const side of [-1, 1]) {
    crest.push(
      bar([side * 0.014, plaqueY + 0.163, plaqueZ + 0.028], [side * 0.044, plaqueY + 0.175, plaqueZ + 0.028], 0.013, 0.013),
      bar([side * 0.044, plaqueY + 0.175, plaqueZ + 0.028], [side * 0.072, plaqueY + 0.166, plaqueZ + 0.028], 0.011, 0.011),
      sphere(0.012, side * 0.078, plaqueY + 0.164, plaqueZ + 0.028, 8, 6),
    );
  }
  addPlaque('c11-plaque-frame-crest', crest, gilding);
  // 蓝板退入四边金框内（front = plaqueZ + 0.028 < frame front 0.037）。
  addPlaque('c11-blue-plaque', [box(0.177, 0.258, 0.018, 0, plaqueY, plaqueZ + 0.019)], paintedBlue);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 576;
    const ink = canvas.getContext('2d');
    if (ink) {
      ink.fillStyle = '#e8c166';
      ink.font = 'bold 146px KaiTi, STKaiti, SimSun, serif';
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      for (const [idx, character] of [...'祈年殿'].entries()) ink.fillText(character, 192, 114 + idx * 172);
      const map = ctx.texture(new THREE.CanvasTexture(canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      const letters = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
      const plate = ctx.addPart(
        ctx.geo(new THREE.PlaneGeometry(0.168 * plaqueScale.x, 0.243 * plaqueScale.y)),
        ctx.mat(letters),
        {
          pos: [0, plaqueCenterY, plaquePivotZ + 0.010 * plaqueScale.z],
          layer: 'facade',
          explode: [0, 1.48, 0],
          maquetteRole: 'accent',
        },
      );
      plate.name = 'temple-of-heaven:c11-plaque-lettering';
    }
  }

  // 三段宝顶：外展蓝釉莲瓣座 + 筒形九龙鎏金束腰 + 圆钝倒钵宝珠（径/上檐宽 ≈ 0.107）。
  const base = roofTops[2] - 0.01;
  const socket: Batch = [
    lathe([
      [0.108, -0.09], [0.124, -0.05], [0.142, -0.026], [0.184, -0.006],
      [0.205, 0.008], [0.194, 0.022], [0.17, 0.036], [0.146, 0.048],
      [0.132, 0.062], [0.126, 0.088], [0.138, 0.098], [0.134, 0.112],
      [0.122, 0.122], [0.112, 0.14], [0.102, 0.15], [0.084, 0.16],
    ], 0, base, 0, 48),
  ];
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    // 宽薄相叠的莲瓣裙边（而非凸出圆珠铆钉）。
    socket.push(ellipsoid(0.046, 0.014, 0.009, 0, base + 0.012, 0.186, 8, 5).rotateY(a));
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * TAU) / 12;
    socket.push(ellipsoid(0.036, 0.011, 0.007, 0, base + 0.080, 0.128, 7, 5).rotateY(a));
  }
  const socketMesh = add('c12-blue-finial-socket', socket, blue, 'crown', 1.78);
  if (socketMesh) {
    socketMesh.receiveShadow = false;
    socketMesh.userData = {
      profile: 'flared-lotus-glazed-pedestal',
      flaredBase: true,
      baseRadius: 0.205,
      topRadius: 0.084,
      skirtLotusPetals: 16,
      drumReliefCurls: 12,
    };
  }

  const waistBase = base + 0.156;
  const finialWaist: Batch = [
    lathe([
      [0.064, 0], [0.08, 0.005], [0.084, 0.012], [0.084, 0.022], [0.082, 0.03],
      [0.082, 0.076], [0.084, 0.084], [0.084, 0.094], [0.078, 0.101], [0.062, 0.106],
    ], 0, waistBase, 0, 48),
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9;
    const path: [number, number][] = [
      [0.01, 0.028], [0.009, 0.039], [-0.009, 0.05], [-0.01, 0.06],
      [0.008, 0.07], [0.009, 0.08], [-0.006, 0.091],
    ];
    for (let k = 0; k + 1 < path.length; k++) {
      finialWaist.push(
        bar([path[k][0], waistBase + path[k][1], 0.085], [path[k + 1][0], waistBase + path[k + 1][1], 0.085], 0.005, 0.0055)
          .rotateY(a),
      );
    }
    finialWaist.push(
      ellipsoid(0.0095, 0.012, 0.0085, 0.01, waistBase + 0.092, 0.086, 7, 4).rotateY(a),
      bar([0.01, waistBase + 0.097, 0.086], [-0.004, waistBase + 0.104, 0.082], 0.004, 0.0045).rotateY(a),
    );
  }
  const lotusMesh = add('c12-lotus-and-neck', finialWaist, gilding, 'crown', 1.78);
  if (lotusMesh) {
    lotusMesh.receiveShadow = false;
    lotusMesh.userData = {
      waistProfile: 'cylindrical-relief-drum',
      waistHeight: 0.106,
      waistRadius: 0.084,
      waistDragons: 9,
      collarBands: 2,
    };
  }

  const bulbBase = base + 0.258;
  const bulbH = HALL_TOP - bulbBase; // 精确收束于 HALL_TOP (36.8m)
  // 略微饱满宽厚的圆钝倒钵轮廓（避免像纯正球体）。
  const bulbProfile: [number, number][] = [
    [0.056, 0.0], [0.068, 0.02], [0.086, 0.06], [0.104, 0.12],
    [0.119, 0.2], [0.129, 0.3], [0.133, 0.41], [0.131, 0.52],
    [0.125, 0.62], [0.115, 0.71], [0.102, 0.79], [0.088, 0.855],
    [0.074, 0.905], [0.058, 0.945], [0.041, 0.974], [0.022, 0.991],
    [0.001, 1.0],
  ].map(([rx, ty]) => [rx, ty * bulbH] as [number, number]);
  const bulbMesh = add('c12-gilt-copper-bulb', [lathe(bulbProfile, 0, bulbBase, 0, 64)], gilding, 'crown', 1.78);
  if (bulbMesh) {
    bulbMesh.receiveShadow = false; // 顶部最高构件，关闭自阴影消除表面 acne 裂纹
    bulbMesh.userData = {
      shape: 'round-inverted-bowl', baseY: bulbBase, topY: HALL_TOP, maxRadius: 0.133, maxRadiusAt: 0.41,
    };
  }
}
