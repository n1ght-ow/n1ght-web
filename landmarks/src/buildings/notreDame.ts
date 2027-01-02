/**
 * 巴黎圣母院 · Cathédrale Notre-Dame de Paris
 *
 * 目标年代：2024 年 12 月重开、2025 年 10 月中央尖塔覆铅与 16 尊锤揲铜像回装拆架后的完整外观。
 *
 * 比例尺：1 u = 20 m (`ND_UNIT = 1 / 20`)
 * 坐标系（Three.js 右手系）：
 *   - 原点 (0, 0, 0)：交叉部中心在西广场 Parvis 地面 y = 0 的投影
 *   - +Z：西（西立面 / 三门 / 双塔，M-front az=0°）
 *   - -Z：东（圣坛 / 五面后殿 Chevet，M-back az=180°）
 *   - -X：北（从 +Z 正视西立面时的左侧：北塔稍宽、北门圣母门独有三角山花、北耳堂、北狮铜像）
 *   - +X：南（从 +Z 正视西立面时的右侧：南塔稍窄、南门圣安妮门、南耳堂、圣器室与小回廊、南鹰与回望尖塔的圣多马）
 *   - +Y：上（尖塔顶部镀金公鸡 y = 96 m = 4.80 u）
 */
import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  lathe,
  pbrMat,
  relief,
  sphere,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

export const ND_UNIT = 1 / 20;
const M = (meters: number) => meters * ND_UNIT;

type Appearance = 'stone' | 'recess' | 'glazing' | 'accent' | 'dark';

function emit(
  ctx: ArchitectureBuilderContext,
  name: string,
  material: THREE.Material,
  geos: THREE.BufferGeometry[],
  layer: ArchLayer,
  explode?: Point,
  appearance: Appearance = 'stone',
) {
  const mesh = bunch(ctx, material, geos, layer, explode, appearance);
  if (mesh) mesh.name = `notre-dame:${name}`;
  return mesh;
}

/** 真正的双心圆弧哥特尖券轮廓（局部坐标 X 居中、Y 向上），弧肩圆润饱满、告别直边折线锯齿。 */
function pointedArch(width: number, springH: number, apexH: number, baseY = 0, cx = 0, segs = 14): Plan[] {
  const hw = width / 2;
  const rise = Math.max(1e-4, apexH - springH);
  const pts: Plan[] = [[cx - hw, baseY]];
  if (rise >= hw) {
    // True two-centered Gothic circular arc passing through (±hw, springH) and (0, apexH)
    const d = (rise * rise - hw * hw) / (2 * hw);
    const R = hw + d;
    const maxA = Math.atan2(rise, d);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * maxA;
      pts.push([cx + d - R * Math.cos(a), springH + R * Math.sin(a)]);
    }
    // Skip duplicate apex point (i = segs - 1 down to 0)
    for (let i = segs - 1; i >= 0; i--) {
      const a = (i / segs) * maxA;
      pts.push([cx - d + R * Math.cos(a), springH + R * Math.sin(a)]);
    }
  } else {
    // Broad pointed arch (smooth elliptical shoulder curve when rise < hw)
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * (Math.PI * 0.5);
      pts.push([cx - hw * Math.cos(a), springH + rise * Math.sin(a)]);
    }
    for (let i = segs - 1; i >= 0; i--) {
      const a = (i / segs) * (Math.PI * 0.5);
      pts.push([cx + hw * Math.cos(a), springH + rise * Math.sin(a)]);
    }
  }
  pts.push([cx + hw, baseY]);
  return pts;
}

/** 圆形 2D 轮廓。 */
function circlePlan(radius: number, cx = 0, cy = 0, segs = 28): Plan[] {
  const pts: Plan[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}

/** 向 THREE.Shape 添加闭合洞口。 */
function addHole(s: THREE.Shape, pts: Plan[]) {
  const hole = new THREE.Path();
  for (const [i, [px, py]] of pts.entries()) {
    if (i === 0) hole.moveTo(px, py);
    else hole.lineTo(px, py);
  }
  hole.closePath();
  s.holes.push(hole);
}

/** 沿局部 XY 平面的构件，绕 Y 旋转并平移到目标位置（米）。 */
function placeGeo(
  g: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rotY = 0,
): THREE.BufferGeometry {
  if (rotY !== 0) g.rotateY(rotY);
  return g.translate(M(x), M(y), M(z));
}

function boxM(w: number, h: number, d: number, x: number, y0: number, z: number): THREE.BufferGeometry {
  return box(M(w), M(h), M(d), M(x), M(y0 + h / 2), M(z));
}

function barM(a: Point, b: Point, w: number, d = w): THREE.BufferGeometry {
  return bar([M(a[0]), M(a[1]), M(a[2])], [M(b[0]), M(b[1]), M(b[2])], M(w), M(d));
}

function cylM(rBot: number, rTop: number, h: number, x: number, y0: number, z: number, sides = 12): THREE.BufferGeometry {
  return cylinder(M(rBot), M(rTop), M(h), M(x), M(y0), M(z), sides);
}

function sphM(r: number, x: number, y: number, z: number, ws = 10, hs = 8): THREE.BufferGeometry {
  return sphere(M(r), M(x), M(y), M(z), ws, hs);
}

/**
 * 严格朝向 -Z（东）的分面半圆锥/截锥铅顶。
 * 半径必须略小于对应石质檐口（≥ 0.25 m 内缩），底标高高于石檐口顶面（≥ 0.08 m），杜绝共面 Z-fighting。
 */
function halfFrustumRoofM(
  zCtr: number,
  rTop: number,
  yTop: number,
  rBot: number,
  yBot: number,
  segs: number,
  fasciaH = 0.28,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const pushTri = (a: Point, b: Point, c: Point, ua: [number, number], ub: [number, number], uc: [number, number]) => {
    positions.push(
      M(a[0]), M(a[1]), M(a[2]),
      M(b[0]), M(b[1]), M(b[2]),
      M(c[0]), M(c[1]), M(c[2]),
    );
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI;
    const a1 = ((i + 1) / segs) * Math.PI;
    const t0: Point = [Math.cos(a0) * rTop, yTop, zCtr - Math.sin(a0) * rTop];
    const t1: Point = [Math.cos(a1) * rTop, yTop, zCtr - Math.sin(a1) * rTop];
    const b0: Point = [Math.cos(a0) * rBot, yBot, zCtr - Math.sin(a0) * rBot];
    const b1: Point = [Math.cos(a1) * rBot, yBot, zCtr - Math.sin(a1) * rBot];
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    pushTri(b0, b1, t1, [u0, 0], [u1, 0], [u1, 1]);
    pushTri(b0, t1, t0, [u0, 0], [u1, 1], [u0, 1]);
    const b0Low: Point = [b0[0], yBot - fasciaH, b0[2]];
    const b1Low: Point = [b1[0], yBot - fasciaH, b1[2]];
    pushTri(b0Low, b1Low, b1, [u0, 0], [u1, 0], [u1, 0.15]);
    pushTri(b0Low, b1, b0, [u0, 0], [u1, 0.15], [u0, 0.15]);
    if (rTop > 0.05) {
      const t0Low: Point = [t0[0], yTop - fasciaH, t0[2]];
      const t1Low: Point = [t1[0], yTop - fasciaH, t1[2]];
      pushTri(b1Low, b0Low, t0Low, [u1, 0], [u0, 0], [u0, 1]);
      pushTri(b1Low, t0Low, t1Low, [u1, 0], [u0, 1], [u1, 1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/** 构造一条有真实厚度、带内端承接拱座（impost/corbel）与排水斜槽的飞扶壁弧形石券。 */
function flyingArchM(
  innerX: number, innerZ: number, innerY: number,
  outerX: number, outerZ: number, outerY: number,
  thickness: number,
  height: number,
  trimGeos: THREE.BufferGeometry[],
  segs = 11,
): THREE.BufferGeometry[] {
  const geos: THREE.BufferGeometry[] = [];
  const dx = outerX - innerX;
  const dz = outerZ - innerZ;
  const dy = innerY - outerY;
  const span = Math.hypot(dx, dz);
  const rise = Math.min(span * 0.28, 3.8);
  const pts: Point[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = outerX - dx * t;
    const z = outerZ - dz * t;
    const y = outerY + dy * Math.pow(t, 0.72) + Math.sin(t * Math.PI) * rise * 0.48;
    pts.push([x, y, z]);
  }
  for (let i = 0; i < segs; i++) {
    geos.push(barM(pts[i], pts[i + 1], thickness, height));
  }
  // Sloped stone water-channel coping slab directly above arch extrados
  geos.push(barM([outerX, outerY + height * 0.66, outerZ], [innerX, innerY + height * 0.66, innerZ], thickness * 1.16, height * 0.32));

  // Inner impost capital / corbel block anchoring flyer cleanly into clerestory pier pilaster
  const ang = Math.atan2(dx, dz);
  trimGeos.push(placeGeo(box(M(thickness * 1.48), M(height * 1.35), M(1.65), 0, M(-height * 0.12), 0), innerX, innerY, innerZ, ang));
  trimGeos.push(placeGeo(box(M(thickness * 1.62), M(0.45), M(1.95), 0, M(-height * 0.88), 0), innerX, innerY, innerZ, ang));
  // Outer springing pad seating cleanly on outer buttress pier
  trimGeos.push(placeGeo(box(M(thickness * 1.42), M(height * 1.15), M(1.45), 0, M(-height * 0.05), 0), outerX, outerY, outerZ, ang));
  return geos;
}

/** 雕刻感滴水兽排水口（替代未倒角纯直角方棍）：承托座 + 渐细拱背躯体 + 低垂兽首喷嘴。 */
function addGargoyle(
  geos: THREE.BufferGeometry[],
  x: number, y: number, z: number,
  dirX: number, dirZ: number,
  length = 2.4,
) {
  const ang = Math.atan2(dirX, dirZ);
  // Wall corbel block
  geos.push(placeGeo(box(M(0.72), M(0.78), M(0.55), 0, 0, M(0.18)), x, y, z, ang));
  // Tapered projecting beast body/trough sloping gently downward
  const spout = new THREE.CylinderGeometry(M(0.16), M(0.28), M(length), 6);
  spout.rotateX(Math.PI / 2 + 0.10);
  spout.translate(0, M(-0.08), M(length * 0.52));
  geos.push(placeGeo(spout, x, y, z, ang));
  // Sculpted head / open waterspout snout & raised shoulder crest
  geos.push(placeGeo(sphere(M(0.25), 0, M(-0.18), M(length * 0.96), 7, 5), x, y, z, ang));
  geos.push(placeGeo(box(M(0.46), M(0.26), M(0.55), 0, M(0.18), M(length * 0.42)), x, y, z, ang));
  // Wing/ear flare behind head
  geos.push(placeGeo(box(M(0.58), M(0.20), M(0.32), 0, M(0.02), M(length * 0.80)), x, y, z, ang));
}

/** 尖饰（Pinnacle）：方形基座 + 檐口 + 细长尖锥 + 顶球。 */
function addPinnacle(
  stoneGeos: THREE.BufferGeometry[],
  darkGeos: THREE.BufferGeometry[],
  x: number, y0: number, z: number,
  width: number, totalH: number,
  sides = 4,
) {
  const baseH = totalH * 0.32;
  const spireH = totalH * 0.62;
  stoneGeos.push(boxM(width, baseH, width, x, y0, z));
  stoneGeos.push(boxM(width * 1.22, 0.30, width * 1.22, x, y0 + baseH - 0.14, z));
  stoneGeos.push(cylM(width * 0.54, width * 0.05, spireH, x, y0 + baseH, z, sides));
  darkGeos.push(sphM(width * 0.18, x, y0 + baseH + spireH + 0.08, z, 6, 5));
}

/** 玫瑰窗（严格错开 Z 深度避免共面重影，深色不透明背板彻底遮挡内部墙框）。 */
function addRoseWindow(
  stoneGeos: THREE.BufferGeometry[],
  recessGeos: THREE.BufferGeometry[],
  glassGeos: THREE.BufferGeometry[],
  cx: number, cy: number, cz: number,
  diameter: number,
  rotY: number,
  spokes = 16,
  outerSpokes = 32,
  frameThick = 0.85,
  depth = 1.0,
) {
  const r = diameter / 2;
  const innerR = r * 0.22;
  const midR = r * 0.58;

  // Solid dark backing disc set cleanly behind the glass (opaque so zero internal geometry ever shows through!)
  const backing = relief(circlePlan(M(r + 0.35), 0, 0, 32), M(0.45));
  recessGeos.push(placeGeo(backing.translate(0, 0, -M(0.62)), cx, cy, cz, rotY));

  // Opaque deep jewel-toned stained glass set in front of backing
  const glass = relief(circlePlan(M(r - 0.02), 0, 0, 32), M(0.18));
  glassGeos.push(placeGeo(glass.translate(0, 0, -M(0.14)), cx, cy, cz, rotY));

  // Outer carved stone rim stepping forward cleanly past the glass (no coplanar overlap!)
  const outerRim = frameWithHole(
    circlePlan(M(r + frameThick), 0, 0, 32),
    circlePlan(M(r), 0, 0, 32),
    M(depth),
  );
  stoneGeos.push(placeGeo(outerRim.translate(0, 0, -M(depth * 0.42)), cx, cy, cz, rotY));

  // Deep shadow collar just inside the outer rim
  const shadowRim = frameWithHole(
    circlePlan(M(r + 0.04), 0, 0, 32),
    circlePlan(M(r - 0.24), 0, 0, 32),
    M(depth * 0.52),
  );
  recessGeos.push(placeGeo(shadowRim.translate(0, 0, -M(0.06)), cx, cy, cz, rotY));

  // Tracery concentric rings sitting crisply IN FRONT of the stained glass
  for (const [ringR, w] of [[r * 0.96, 0.28], [midR, 0.22], [innerR, 0.24]] as const) {
    const ring = frameWithHole(
      circlePlan(M(ringR + w / 2), 0, 0, 28),
      circlePlan(M(Math.max(0.05, ringR - w / 2)), 0, 0, 28),
      M(0.28),
    );
    recessGeos.push(placeGeo(ring.translate(0, 0, M(0.06)), cx, cy, cz, rotY));
  }

  // Radial stone mullions (clearly ahead of glass plane)
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const g = new THREE.BoxGeometry(M(0.17), M(r - innerR), M(0.26))
      .translate(0, M((r + innerR) / 2), M(0.22))
      .rotateZ(a);
    recessGeos.push(placeGeo(g, cx, cy, cz, rotY));
  }
  for (let i = 0; i < outerSpokes; i++) {
    const a = ((i + 0.5) / outerSpokes) * Math.PI * 2;
    const len = r - midR;
    const g = new THREE.BoxGeometry(M(0.12), M(len), M(0.22))
      .translate(0, M(midR + len / 2), M(0.20))
      .rotateZ(a);
    recessGeos.push(placeGeo(g, cx, cy, cz, rotY));
  }
}

/** 高窗双联尖券 + 上部圆花（清晰分层 Z 避免共面）。 */
function addClerestoryTracery(
  trimGeos: THREE.BufferGeometry[],
  recessGeos: THREE.BufferGeometry[],
  glassGeos: THREE.BufferGeometry[],
  cx: number, y0: number, cz: number,
  width: number, height: number,
  rotY: number,
) {
  const outer = new THREE.Shape();
  const hw = M(width / 2);
  outer.moveTo(-hw, 0);
  outer.lineTo(hw, 0);
  outer.lineTo(hw, M(height));
  outer.lineTo(-hw, M(height));
  outer.closePath();
  const lw = width * 0.34;
  for (const sgn of [-1, 1]) {
    addHole(outer, pointedArch(M(lw), M(height * 0.44), M(height * 0.68), M(0.2), M(sgn * width * 0.21), 6));
  }
  addHole(outer, circlePlan(M(width * 0.19), 0, M(height * 0.80), 14));
  const frameGeo = new THREE.ExtrudeGeometry(outer, { depth: M(0.38), bevelEnabled: false }).translate(0, 0, M(0.02));
  trimGeos.push(placeGeo(frameGeo, cx, y0, cz, rotY));
  recessGeos.push(placeGeo(box(M(width * 0.94), M(height * 0.94), M(0.24), 0, M(height * 0.49), M(-0.22)), cx, y0, cz, rotY));
  glassGeos.push(placeGeo(box(M(width * 0.84), M(height * 0.86), M(0.18), 0, M(height * 0.48), M(0.01)), cx, y0, cz, rotY));
}

/** 双斜面铅皮坡顶。 */
function gableRoofM(
  width: number, height: number, length: number,
  x: number, yEave: number, zCenter: number,
  alongZ = true,
): THREE.BufferGeometry {
  const hw = M(width / 2);
  const h = M(height);
  const g = relief([[-hw, 0], [hw, 0], [0, h]], M(length)).translate(0, 0, -M(length / 2));
  if (!alongZ) g.rotateY(Math.PI / 2);
  return g.translate(M(x), M(yEave), M(zCenter));
}

/** 差异化立面与尖塔雕像轮廓（披风、肩宽、手杖/经卷姿态与四福音圣兽区分）。 */
function addStatue(
  geos: THREE.BufferGeometry[],
  x: number, y0: number, z: number,
  height: number, radius: number,
  facingAngle = 0,
  isBeast = false,
  variant = 0,
) {
  if (isBeast) {
    // 4 distinct evangelist symbol silhouettes: lion / angel / eagle / ox
    const s = 1 + (variant % 2) * 0.08;
    const base = box(M(radius * 2.3), M(height * 0.14), M(radius * 3.3), 0, M(height * 0.07), 0)
      .rotateY(facingAngle).translate(M(x), M(y0), M(z));
    const body = box(M(radius * 1.9 * s), M(height * 0.44), M(radius * 2.9), 0, M(height * 0.36), 0)
      .rotateY(facingAngle).translate(M(x), M(y0), M(z));
    const neck = cylM(radius * 0.65, radius * 0.55, height * 0.38, 0, height * 0.42, radius * 0.95, 7)
      .rotateY(facingAngle).translate(M(x), M(y0), M(z));
    const head = sphM(radius * 0.72, 0, height * 0.85, radius * 1.15, 7, 6)
      .rotateY(facingAngle).translate(M(x), M(y0), M(z));
    const wingL = box(M(radius * 1.8), M(height * 0.55), M(radius * 0.30), 0, 0, 0)
      .rotateZ(0.42).rotateX(-0.28).translate(M(-radius * 1.15), M(height * 0.58), M(-radius * 0.2))
      .rotateY(facingAngle).translate(M(x), M(y0), M(z));
    const wingR = box(M(radius * 1.8), M(height * 0.55), M(radius * 0.30), 0, 0, 0)
      .rotateZ(-0.42).rotateX(-0.28).translate(M(radius * 1.15), M(height * 0.58), M(-radius * 0.2))
      .rotateY(facingAngle).translate(M(x), M(y0), M(z));
    geos.push(base, body, neck, head, wingL, wingR);
    return;
  }
  const hVar = height * (0.94 + (variant % 3) * 0.06);
  const plinth = box(M(radius * 2.1), M(hVar * 0.08), M(radius * 2.1), 0, M(hVar * 0.04), 0)
    .rotateY(facingAngle).translate(M(x), M(y0), M(z));
  const skirt = cylM(radius * 1.12, radius * 0.82, hVar * 0.48, 0, hVar * 0.08, 0, 7)
    .rotateY(facingAngle).translate(M(x), M(y0), M(z));
  const torso = box(M(radius * 1.95), M(hVar * 0.28), M(radius * 1.25), 0, M(hVar * 0.68), 0)
    .rotateY(facingAngle).translate(M(x), M(y0), M(z));
  const cloak = box(M(radius * 1.65), M(hVar * 0.52), M(radius * 0.45), 0, M(hVar * 0.46), M(-radius * 0.48))
    .rotateY(facingAngle).translate(M(x), M(y0), M(z));
  const head = sphM(radius * 0.52, 0, hVar * 0.90, 0, 7, 6)
    .rotateY(facingAngle).translate(M(x), M(y0), M(z));
  geos.push(plinth, skirt, torso, cloak, head);
  // Varied apostolic attributes tucked tightly into the statue torso/hand (zero floating parts!)
  if (variant % 3 === 0) {
    geos.push(cylM(radius * 0.14, radius * 0.12, hVar * 0.82, radius * 0.82, hVar * 0.12, radius * 0.25, 5)
      .rotateY(facingAngle).translate(M(x), M(y0), M(z)));
  } else if (variant % 3 === 1) {
    geos.push(box(M(radius * 0.55), M(hVar * 0.24), M(radius * 0.72), M(radius * 0.72), M(hVar * 0.66), M(radius * 0.34))
      .rotateY(facingAngle).translate(M(x), M(y0), M(z)));
  } else {
    geos.push(barM([0, hVar * 0.68, 0], [Math.sin(facingAngle) * radius * 0.78 + Math.cos(facingAngle) * radius * 0.95, hVar * 0.78, Math.cos(facingAngle) * radius * 0.78], radius * 0.36, radius * 0.36)
      .translate(M(x), M(y0), M(z)));
  }
}

export function buildNotreDame(ctx: ArchitectureBuilderContext): void {
  // ── 材质 ──
  const stoneMain = pbrMat(ctx, { color: 0xd5c7af, roughness: 0.84, metalness: 0.0, surface: 'masonry' });
  const stoneWarm = pbrMat(ctx, { color: 0xc5b59c, roughness: 0.86, metalness: 0.0, surface: 'sandstone' });
  const stoneTrim = pbrMat(ctx, { color: 0xe0d4bc, roughness: 0.80, metalness: 0.0, surface: 'masonry' });
  const stonePlinth = pbrMat(ctx, { color: 0xafa18d, roughness: 0.88, metalness: 0.0, surface: 'masonry' });
  const stoneRecess = pbrMat(ctx, { color: 0x453e37, roughness: 0.94, metalness: 0.0, surface: 'masonry' });
  // Dedicated night-uplighted materials so portals, Gallery of Kings & bell tower windows glow warmly at night!
  const stoneUplight = pbrMat(ctx, { color: 0x5c5246, roughness: 0.90, metalness: 0.0, surface: 'masonry' });
  const louverUplight = pbrMat(ctx, { color: 0x3e352c, roughness: 0.86, metalness: 0.05, surface: 'timber' });

  const leadRoof = pbrMat(ctx, { color: 0x4c5662, roughness: 0.54, metalness: 0.44, surface: 'brushedMetal' });
  const leadSpire = pbrMat(ctx, { color: 0x454f5b, roughness: 0.50, metalness: 0.48, surface: 'brushedMetal' });
  const ironDark = pbrMat(ctx, { color: 0x262b31, roughness: 0.52, metalness: 0.74, surface: 'wroughtIron' });
  // 修复后 16 尊锤揲铜像：暖巧克力棕色（非铜绿）
  const bronzeCopper = pbrMat(ctx, { color: 0x6f4a31, roughness: 0.38, metalness: 0.68, surface: 'bronze' });
  const goldGilded = pbrMat(ctx, { color: 0xdcb654, roughness: 0.24, metalness: 0.92, surface: 'gildedMetal' });

  // Use smooth glossy `lacquer` surface (zero brick/tile/curtain-wall grid lines!) for jewel-toned stained glass
  const glassRoseWest = pbrMat(ctx, { color: 0x20355a, roughness: 0.16, metalness: 0.08, surface: 'lacquer' });
  glassRoseWest.transparent = false;
  glassRoseWest.opacity = 1;
  const glassRoseTransept = pbrMat(ctx, { color: 0x273e66, roughness: 0.16, metalness: 0.08, surface: 'lacquer' });
  glassRoseTransept.transparent = false;
  glassRoseTransept.opacity = 1;
  const glassLancet = pbrMat(ctx, { color: 0x223452, roughness: 0.18, metalness: 0.08, surface: 'lacquer' });
  glassLancet.transparent = false;
  glassLancet.opacity = 1;

  // Night lighting: jewel-toned stained glass + warm floodlit wash on portals, Gallery of Kings & bell louvers!
  ctx.registerNightGlow(glassRoseWest, 0xffaa4f, 1.95, 0.12);
  ctx.registerNightGlow(glassRoseTransept, 0xee9c52, 1.85, 0.10);
  ctx.registerNightGlow(glassLancet, 0xf2b56c, 1.45, 0.05);
  ctx.registerNightGlow(stoneUplight, 0xd8a86a, 0.72, 0.0);
  ctx.registerNightGlow(louverUplight, 0xe8b26a, 0.62, 0.0);
  ctx.registerNightTint(stoneTrim, 0xf2e2c2);

  // ── 核心坐标常量（米） ──
  const Z_FACADE = 68.0;
  const Z_TOWER_BACK = 53.4;
  const Z_TRANS_N = 7.0;
  const Z_TRANS_S = -7.0;
  const Z_APSE_CTR = -31.0;
  const TRANS_HALF_X = 24.0;

  const X_NORTH_OUT = -22.1;
  const X_NORTH_IN = -6.9;     // 北塔宽 15.2 m
  const X_SOUTH_IN = 6.9;      // 中间门廊宽 13.8 m
  const X_SOUTH_OUT = 21.4;    // 南塔宽 14.5 m
  const N_CTR_X = (X_NORTH_OUT + X_NORTH_IN) / 2; // -14.5
  const N_W = X_NORTH_IN - X_NORTH_OUT;            // 15.2
  const S_CTR_X = (X_SOUTH_IN + X_SOUTH_OUT) / 2;  // +14.15
  const S_W = X_SOUTH_OUT - X_SOUTH_IN;            // 14.5

  // ════════════════════════════════════════════════════════════════
  // c01 · 台基与首层承托
  // ════════════════════════════════════════════════════════════════
  const plinthGeos: THREE.BufferGeometry[] = [];
  plinthGeos.push(boxM(44.2, 0.8, 17.8, -0.35, 0, 62.3));
  plinthGeos.push(boxM(47.4, 0.65, 47.0, 0, 0, 30.2));
  plinthGeos.push(boxM(48.0, 0.72, 15.6, 0, 0, 0));
  plinthGeos.push(boxM(47.4, 0.65, 25.0, 0, 0, -19.0));
  const apsePlinthPts: Plan[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    apsePlinthPts.push([M(Math.cos(a) * 24.6), M(Z_APSE_CTR - Math.sin(a) * 24.8)]);
  }
  plinthGeos.push(footprint(apsePlinthPts, 0, M(0.65)));
  plinthGeos.push(boxM(40.0, 0.32, 2.2, -0.35, 0, Z_FACADE + 3.6));
  emit(ctx, 'c01-plinth-foundation', stonePlinth, plinthGeos, 'foundation', [0, -0.32, 0], 'stone');

  // ════════════════════════════════════════════════════════════════
  // c02 · 西立面、三座深退门廊、国王长廊、玫瑰窗、四周透空大廊与双平顶钟楼
  // ════════════════════════════════════════════════════════════════
  const westStone: THREE.BufferGeometry[] = [];
  const westTrim: THREE.BufferGeometry[] = [];
  const westRecess: THREE.BufferGeometry[] = [];
  const westUplightGeos: THREE.BufferGeometry[] = [];
  const westLouvers: THREE.BufferGeometry[] = [];
  const westGlass: THREE.BufferGeometry[] = [];
  const westRoof: THREE.BufferGeometry[] = [];
  const westStatues: THREE.BufferGeometry[] = [];

  const buttressSpecs = [
    { x: X_NORTH_OUT + 1.45, w: 3.1 },
    { x: X_NORTH_IN - 0.1, w: 2.8 },
    { x: X_SOUTH_IN + 0.1, w: 2.65 },
    { x: X_SOUTH_OUT - 1.35, w: 2.8 },
  ];
  for (const b of buttressSpecs) {
    westStone.push(boxM(b.w, 18.8, 17.8, b.x, 0, Z_FACADE + 3.2 - 8.9));
    westStone.push(boxM(b.w * 0.94, 19.8, 16.5, b.x, 18.8, Z_FACADE + 2.1 - 8.25));
    westStone.push(boxM(b.w * 0.88, 6.4, 15.8, b.x, 38.6, Z_FACADE + 1.4 - 7.9));
    westTrim.push(boxM(b.w * 1.12, 0.55, 3.6, b.x, 18.55, Z_FACADE + 1.65));
    westTrim.push(boxM(b.w * 1.06, 0.55, 2.5, b.x, 38.35, Z_FACADE + 1.0));
  }

  const coreFrontZ = Z_FACADE - 3.6;
  westStone.push(boxM(N_W, 38.6, coreFrontZ - Z_TOWER_BACK, N_CTR_X, 0, (coreFrontZ + Z_TOWER_BACK) / 2));
  westStone.push(boxM(S_W, 38.6, coreFrontZ - Z_TOWER_BACK, S_CTR_X, 0, (coreFrontZ + Z_TOWER_BACK) / 2));
  westStone.push(boxM(X_SOUTH_IN - X_NORTH_IN + 0.6, 38.6, coreFrontZ - Z_TOWER_BACK, 0, 0, (coreFrontZ + Z_TOWER_BACK) / 2));

  // Portal tier walls: 5 strictly stepped Z-planes (zero coplanar overlap!) + sculpted tympanum registers
  const portalDefs = [
    { name: 'north-virgin', cx: N_CTR_X + 0.35, bayW: 11.4, outerW: 8.6, innerW: 5.9, spring: 6.2, apex: 12.8, gable: true },
    { name: 'center-judgment', cx: 0.0, bayW: 13.6, outerW: 10.6, innerW: 7.5, spring: 7.2, apex: 15.2, gable: false },
    { name: 'south-anne', cx: S_CTR_X - 0.3, bayW: 11.0, outerW: 8.2, innerW: 5.8, spring: 6.2, apex: 12.4, gable: false },
  ];
  for (const p of portalDefs) {
    const bayOuter: Plan[] = [
      [-M(p.bayW / 2), 0], [M(p.bayW / 2), 0],
      [M(p.bayW / 2), M(18.8)], [-M(p.bayW / 2), M(18.8)],
    ];
    const steps = 5;
    for (let s = 0; s < steps; s++) {
      const f = s / (steps - 1);
      const w = p.outerW - (p.outerW - p.innerW) * f;
      const apex = p.apex + (1 - f) * 2.1;
      const spring = p.spring + (1 - f) * 0.45;
      const d = 0.72;
      const zBack = Z_FACADE + 0.9 - (s + 1) * d;
      const frame = frameWithHole(bayOuter, pointedArch(M(w), M(spring), M(apex), 0, 0, 10), M(d));
      westStone.push(placeGeo(frame, p.cx, 0, zBack));
    }
    const doorH = p.spring * 0.82;
    // Night-warmly-washed deep tympanum backing + wooden double doors + central trumeau
    westUplightGeos.push(boxM(p.innerW * 0.98, p.apex * 0.94, 0.48, p.cx, 0, Z_FACADE - 3.15));
    westLouvers.push(boxM(p.innerW * 0.44, doorH, 0.30, p.cx - p.innerW * 0.24, 0, Z_FACADE - 2.68));
    westLouvers.push(boxM(p.innerW * 0.44, doorH, 0.30, p.cx + p.innerW * 0.24, 0, Z_FACADE - 2.68));
    // Sculpted horizontal lintel + two stepped relief tympanum tiers + jamb statue silhouettes
    westTrim.push(boxM(p.innerW * 1.02, 0.56, 0.58, p.cx, doorH, Z_FACADE - 2.55));
    westTrim.push(boxM(p.innerW * 0.84, 0.44, 0.42, p.cx, doorH + 1.85, Z_FACADE - 2.62));
    westTrim.push(boxM(p.innerW * 0.56, 0.36, 0.38, p.cx, doorH + 3.45, Z_FACADE - 2.66));
    westTrim.push(cylM(0.32, 0.30, doorH, p.cx, 0, Z_FACADE - 2.42, 8));
    // Seated sculpted figures along jamb ledges & tympanum
    for (const sgn of [-1, 1]) {
      westStatues.push(cylM(0.22, 0.18, 2.2, p.cx + sgn * p.innerW * 0.44, 1.5, Z_FACADE - 1.35, 6));
      westStatues.push(cylM(0.22, 0.18, 2.2, p.cx + sgn * p.outerW * 0.44, 1.5, Z_FACADE - 0.15, 6));
    }
    westStatues.push(cylM(0.26, 0.20, 1.5, p.cx, doorH + 0.55, Z_FACADE - 2.52, 6));
    westStatues.push(cylM(0.24, 0.18, 1.3, p.cx - 1.0, doorH + 0.55, Z_FACADE - 2.54, 6));
    westStatues.push(cylM(0.24, 0.18, 1.3, p.cx + 1.0, doorH + 0.55, Z_FACADE - 2.54, 6));
    // North portal (Virgin Mary, -X) UNIQUE steep triangular gable — thick sculptural slopes hugging the curved arch!
    if (p.gable) {
      const outerArchPts = pointedArch(M(p.outerW * 0.98), M(p.spring + 0.45), M(p.apex + 2.0), M(p.spring + 0.45), 0, 14);
      const archCurve = outerArchPts.slice(1, outerArchPts.length - 1);
      const gOuter = new THREE.Shape();
      gOuter.moveTo(-M(p.outerW * 0.62), M(p.spring + 0.45));
      for (const [ax, ay] of archCurve) {
        gOuter.lineTo(ax, ay);
      }
      gOuter.lineTo(M(p.outerW * 0.62), M(p.spring + 0.45));
      gOuter.lineTo(0, M(19.35));
      gOuter.closePath();
      addHole(gOuter, circlePlan(M(0.82), 0, M(16.45), 18));
      const gableGeo = new THREE.ExtrudeGeometry(gOuter, { depth: M(1.15), bevelEnabled: false });
      westTrim.push(placeGeo(gableGeo, p.cx, 0, Z_FACADE + 0.90));
      westRecess.push(placeGeo(relief(circlePlan(M(0.88), 0, 0, 18), M(0.24)), p.cx, 16.45, Z_FACADE + 0.98));
      westStone.push(placeGeo(
        frameWithHole(circlePlan(M(1.06), 0, 0, 18), circlePlan(M(0.80), 0, 0, 18), M(0.32)),
        p.cx, 16.45, Z_FACADE + 1.92,
      ));
      westTrim.push(cylM(0.26, 0.08, 1.45, p.cx, 19.15, Z_FACADE + 1.46, 6));
    }
  }

  // Gallery of Kings (y = 18.8 .. 23.6 m) with warm night uplight on background niche wall
  const galleryY0 = 18.8;
  const galleryH = 4.6;
  const galleryStart = X_NORTH_OUT + 0.7;
  const galleryEnd = X_SOUTH_OUT - 0.7;
  const gallerySpan = galleryEnd - galleryStart;
  const kingCount = 28;
  const kingStep = gallerySpan / kingCount;
  westUplightGeos.push(boxM(gallerySpan, galleryH, 1.8, (galleryStart + galleryEnd) / 2, galleryY0, Z_FACADE - 1.05));
  westTrim.push(boxM(44.2, 0.75, 3.0, -0.35, galleryY0 - 0.35, Z_FACADE + 0.75));
  westTrim.push(boxM(44.2, 0.85, 3.1, -0.35, galleryY0 + galleryH, Z_FACADE + 0.72));
  for (let i = 0; i < 42; i++) {
    const bx = X_NORTH_OUT + 0.6 + (i / 41) * (X_SOUTH_OUT - X_NORTH_OUT - 1.2);
    westTrim.push(boxM(0.22, 1.05, 0.35, bx, galleryY0 + galleryH + 0.8, Z_FACADE + 1.85));
  }
  westTrim.push(boxM(43.6, 0.28, 0.48, -0.35, galleryY0 + galleryH + 1.78, Z_FACADE + 1.85));
  for (let i = 0; i < kingCount; i++) {
    const kx = galleryStart + (i + 0.5) * kingStep;
    const isButtress = i === 0 || i === 1 || i === 9 || i === 18 || i === 26 || i === 27;
    const gz = isButtress ? Z_FACADE + 2.45 : Z_FACADE + 1.15;
    westTrim.push(cylM(0.14, 0.14, galleryH - 0.9, kx - kingStep / 2, galleryY0, gz, 6));
    westTrim.push(boxM(kingStep * 0.95, 0.85, 0.72, kx, galleryY0 + galleryH - 0.85, gz - 0.15));
    westTrim.push(placeGeo(
      relief([[-M(kingStep * 0.46), 0], [M(kingStep * 0.46), 0], [0, M(0.95)]], M(0.55)),
      kx, galleryY0 + galleryH - 0.55, gz - 0.05,
    ));
    addStatue(westStatues, kx, galleryY0 + 0.25, gz - 0.02, 3.25, 0.34, 0, false, i);
  }

  // West Rose Window (Ø 9.70 m, center y = 31.2 m)
  const roseWallOuter: Plan[] = [[-M(6.8), M(24.6)], [M(6.8), M(24.6)], [M(6.8), M(38.6)], [-M(6.8), M(38.6)]];
  const roseWallHole = circlePlan(M(4.85), 0, M(31.2), 32);
  westStone.push(placeGeo(frameWithHole(roseWallOuter, roseWallHole, M(2.6)), 0, 0, Z_FACADE - 2.6));
  addRoseWindow(westTrim, westRecess, westGlass, 0, 31.2, Z_FACADE - 0.18, 9.7, 0, 12, 24, 0.95, 1.4);
  addStatue(westStatues, 0, 24.9, Z_FACADE + 0.95, 3.35, 0.38, 0, false, 0);
  addStatue(westStatues, -1.75, 24.9, Z_FACADE + 0.9, 2.85, 0.30, 0, false, 1);
  addStatue(westStatues, 1.75, 24.9, Z_FACADE + 0.9, 2.85, 0.30, 0, false, 2);
  addStatue(westStatues, -5.65, 24.9, Z_FACADE + 0.95, 3.0, 0.32, 0, false, 0);
  addStatue(westStatues, 5.65, 24.9, Z_FACADE + 0.95, 3.0, 0.32, 0, false, 1);

  // Flanking tower rose-tier twin lancet windows inside grand pointed arches
  for (const tw of [{ cx: N_CTR_X + 0.25, w: 11.4 }, { cx: S_CTR_X - 0.2, w: 10.8 }]) {
    const outerFrame = frameWithHole(
      [[-M(tw.w / 2), 0], [M(tw.w / 2), 0], [M(tw.w / 2), M(14.0)], [-M(tw.w / 2), M(14.0)]],
      pointedArch(M(tw.w * 0.66), M(7.6), M(12.2), M(0.4), 0, 9),
      M(2.6),
    );
    westStone.push(placeGeo(outerFrame, tw.cx, 24.6, Z_FACADE - 2.6));
    westRecess.push(boxM(tw.w * 0.68, 12.2, 0.5, tw.cx, 24.8, Z_FACADE - 2.45));
    for (const sgn of [-1, 1]) {
      const lx = tw.cx + sgn * tw.w * 0.16;
      westGlass.push(boxM(tw.w * 0.22, 7.6, 0.26, lx, 25.3, Z_FACADE - 1.95));
      westTrim.push(placeGeo(
        relief([[-M(tw.w * 0.13), 0], [M(tw.w * 0.13), 0], [0, M(1.6)]], M(0.45)),
        lx, 32.8, Z_FACADE - 1.95,
      ));
    }
    westTrim.push(boxM(0.42, 8.8, 0.85, tw.cx, 25.0, Z_FACADE - 1.65));
    const oculus = frameWithHole(circlePlan(M(1.18), 0, 0, 16), circlePlan(M(0.76), 0, 0, 16), M(0.5));
    westTrim.push(placeGeo(oculus, tw.cx, 34.4, Z_FACADE - 1.75));
    westGlass.push(placeGeo(relief(circlePlan(M(0.76), 0, 0, 16), M(0.18)), tw.cx, 34.4, Z_FACADE - 1.92));
  }

  // Grand Gallery (y = 38.6 .. 44.8 m) — open pointed arcade wrapping ALL 4 tower sides
  const ggY0 = 38.6;
  const ggH = 5.4;
  westTrim.push(boxM(44.2, 0.65, 16.4, -0.35, ggY0 - 0.2, (Z_FACADE + Z_TOWER_BACK) / 2 + 0.7));
  westTrim.push(boxM(44.4, 0.85, 16.2, -0.35, ggY0 + ggH - 0.65, (Z_FACADE + Z_TOWER_BACK) / 2 + 0.55));
  westTrim.push(boxM(44.6, 0.45, 16.6, -0.35, 44.55, (Z_FACADE + Z_TOWER_BACK) / 2 + 0.55));
  westStone.push(boxM(N_W - 5.2, ggH - 0.6, Z_FACADE - Z_TOWER_BACK - 5.2, N_CTR_X, ggY0 + 0.2, (Z_FACADE + Z_TOWER_BACK) / 2));
  westStone.push(boxM(S_W - 5.2, ggH - 0.6, Z_FACADE - Z_TOWER_BACK - 5.2, S_CTR_X, ggY0 + 0.2, (Z_FACADE + Z_TOWER_BACK) / 2));
  const addOpenArcadeRow = (ax: number, az: number, bx: number, bz: number, count: number) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      westTrim.push(cylM(0.22, 0.20, ggH - 0.9, px, ggY0, pz, 6));
      if (i < count) {
        const tn = (i + 1) / count;
        const nx = ax + (bx - ax) * tn;
        const nz = az + (bz - az) * tn;
        const mx = (px + nx) / 2;
        const mz = (pz + nz) / 2;
        westTrim.push(barM([px, ggY0 + ggH - 1.15, pz], [mx, ggY0 + ggH - 0.28, mz], 0.22, 0.30));
        westTrim.push(barM([nx, ggY0 + ggH - 1.15, nz], [mx, ggY0 + ggH - 0.28, mz], 0.22, 0.30));
      }
    }
  };
  addOpenArcadeRow(X_NORTH_OUT + 0.75, Z_FACADE + 0.78, X_SOUTH_OUT - 0.75, Z_FACADE + 0.78, 24);
  addOpenArcadeRow(X_NORTH_OUT + 0.75, Z_TOWER_BACK + 0.6, X_NORTH_OUT + 0.75, Z_FACADE + 0.78, 8);
  addOpenArcadeRow(X_SOUTH_OUT - 0.75, Z_TOWER_BACK + 0.6, X_SOUTH_OUT - 0.75, Z_FACADE + 0.78, 8);
  addOpenArcadeRow(X_NORTH_OUT + 0.75, Z_TOWER_BACK + 0.6, X_NORTH_IN - 0.6, Z_TOWER_BACK + 0.6, 8);
  addOpenArcadeRow(X_SOUTH_IN + 0.6, Z_TOWER_BACK + 0.6, X_SOUTH_OUT - 0.75, Z_TOWER_BACK + 0.6, 8);
  for (let i = 0; i < 36; i++) {
    const px = X_NORTH_OUT + 0.8 + (i / 35) * (X_SOUTH_OUT - X_NORTH_OUT - 1.6);
    westTrim.push(boxM(0.28, 1.05, 0.36, px, 43.9, Z_FACADE + 1.45));
  }

  // Twin Flat-Topped Bell Towers (y = 45.0 .. 69.0 m) — North tower strictly wider than South tower!
  const towerDefs = [
    { name: 'north', cx: N_CTR_X, w: N_W - 0.4, d: Z_FACADE - Z_TOWER_BACK - 0.4 },
    { name: 'south', cx: S_CTR_X, w: S_W - 0.4, d: Z_FACADE - Z_TOWER_BACK - 0.4 },
  ];
  for (const t of towerDefs) {
    const cz = (Z_FACADE + Z_TOWER_BACK) / 2;
    const hw = t.w / 2;
    const hd = t.d / 2;
    const tY0 = 45.0;
    const tTop = 67.6;
    const tH = tTop - tY0;
    const wallT = 1.65;

    westRecess.push(boxM(t.w - 3.6, tH, t.d - 3.6, t.cx, tY0, cz));

    const pierW = 2.75;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = t.cx + sx * (hw - pierW * 0.42);
        const pz = cz + sz * (hd - pierW * 0.42);
        westStone.push(boxM(pierW, tH, pierW, px, tY0, pz));
        westStone.push(boxM(pierW * 0.72, tH - 0.5, 1.15, px, tY0, cz + sz * (hd + 0.35)));
        westStone.push(boxM(1.15, tH - 0.5, pierW * 0.72, t.cx + sx * (hw + 0.35), tY0, pz));
        for (const wy of [52.0, 60.5, 66.8]) {
          westTrim.push(boxM(pierW * 1.14, 0.35, pierW * 1.14, px, wy, pz));
        }
      }
    }

    const buildTowerFace = (faceW: number, faceOffset: number, rotY: number) => {
      const winW = faceW * 0.22;
      const winH = 16.4;
      const sep = faceW * 0.16;
      const s = new THREE.Shape();
      s.moveTo(-M(faceW / 2 - 1.2), 0);
      s.lineTo(M(faceW / 2 - 1.2), 0);
      s.lineTo(M(faceW / 2 - 1.2), M(tH));
      s.lineTo(-M(faceW / 2 - 1.2), M(tH));
      s.closePath();
      for (const sgn of [-1, 1]) {
        addHole(s, pointedArch(M(winW), M(13.8), M(winH + 1.8), M(2.2), M(sgn * sep), 7));
      }
      const wallGeo = new THREE.ExtrudeGeometry(s, { depth: M(wallT), bevelEnabled: false });
      wallGeo.translate(0, 0, M(faceOffset - wallT));
      if (rotY !== 0) wallGeo.rotateY(rotY);
      westStone.push(wallGeo.translate(M(t.cx), M(tY0), M(cz)));

      // Warm night-uplighted louvers inside every tall bell window
      for (const sgn of [-1, 1]) {
        for (let l = 0; l < 11; l++) {
          const ly = 2.9 + l * 1.18;
          const slat = new THREE.BoxGeometry(M(winW * 0.94), M(0.18), M(0.72))
            .rotateX(0.45)
            .translate(M(sgn * sep), M(ly), M(faceOffset - 0.85));
          if (rotY !== 0) slat.rotateY(rotY);
          westLouvers.push(slat.translate(M(t.cx), M(tY0), M(cz)));
        }
      }
    };

    buildTowerFace(t.w, hd, 0);
    buildTowerFace(t.w, hd, Math.PI);
    buildTowerFace(t.d, hw, Math.PI / 2);
    buildTowerFace(t.d, hw, -Math.PI / 2);

    westTrim.push(boxM(t.w + 1.2, 0.75, t.d + 1.2, t.cx, tTop - 0.35, cz));
    westRoof.push(boxM(t.w - 0.8, 0.45, t.d - 0.8, t.cx, tTop + 0.1, cz));
    for (let i = 0; i <= 10; i++) {
      const px = t.cx - hw + (i / 10) * t.w;
      westTrim.push(boxM(0.32, 1.4, 0.42, px, tTop + 0.15, cz + hd));
      westTrim.push(boxM(0.32, 1.4, 0.42, px, tTop + 0.15, cz - hd));
    }
    for (let i = 1; i < 10; i++) {
      const pz = cz - hd + (i / 10) * t.d;
      westTrim.push(boxM(0.42, 1.4, 0.32, t.cx - hw, tTop + 0.15, pz));
      westTrim.push(boxM(0.42, 1.4, 0.32, t.cx + hw, tTop + 0.15, pz));
    }
    westTrim.push(boxM(t.w + 0.6, 0.28, 0.55, t.cx, 68.72, cz + hd));
    westTrim.push(boxM(t.w + 0.6, 0.28, 0.55, t.cx, 68.72, cz - hd));
    westTrim.push(boxM(0.55, 0.28, t.d + 0.6, t.cx - hw, 68.72, cz));
    westTrim.push(boxM(0.55, 0.28, t.d + 0.6, t.cx + hw, 68.72, cz));
  }

  emit(ctx, 'c02-west-facade-stone', stoneMain, westStone, 'facade', [0, 0.25, 0.48], 'stone');
  emit(ctx, 'c02-west-facade-trim', stoneTrim, westTrim, 'facade', [0, 0.25, 0.58], 'stone');
  emit(ctx, 'c02-west-facade-recess', stoneRecess, westRecess, 'facade', [0, 0.25, 0.42], 'recess');
  emit(ctx, 'c02-west-facade-uplight', stoneUplight, westUplightGeos, 'facade', [0, 0.25, 0.44], 'recess');
  emit(ctx, 'c02-west-tower-louvers', louverUplight, westLouvers, 'facade', [0, 0.25, 0.45], 'dark');
  emit(ctx, 'c02-west-facade-glass', glassRoseWest, westGlass, 'facade', [0, 0.25, 0.52], 'glazing');
  emit(ctx, 'c02-west-tower-roofs', leadRoof, westRoof, 'crown', [0, 0.95, 0.45], 'dark');
  emit(ctx, 'c02-west-statues', stoneTrim, westStatues, 'facade', [0, 0.25, 0.68], 'accent');

  // ════════════════════════════════════════════════════════════════
  // c03 · 中殿、双侧廊、礼拜堂、圣坛与五面后殿墙体
  // ════════════════════════════════════════════════════════════════
  const naveStone: THREE.BufferGeometry[] = [];
  const naveTrim: THREE.BufferGeometry[] = [];
  const naveRecess: THREE.BufferGeometry[] = [];
  const naveGlass: THREE.BufferGeometry[] = [];

  const naveLen = Z_TOWER_BACK - Z_TRANS_N;
  const naveCtrZ = (Z_TOWER_BACK + Z_TRANS_N) / 2;
  naveStone.push(boxM(13.6, 34.0, naveLen, 0, 0, naveCtrZ));
  naveStone.push(boxM(6.8, 22.0, naveLen, -9.8, 0, naveCtrZ));
  naveStone.push(boxM(6.8, 22.0, naveLen, 9.8, 0, naveCtrZ));
  naveStone.push(boxM(8.4, 12.6, naveLen, -17.4, 0, naveCtrZ));
  naveStone.push(boxM(8.4, 12.6, naveLen, 17.4, 0, naveCtrZ));
  naveTrim.push(boxM(14.5, 0.9, naveLen + 0.4, 0, 33.4, naveCtrZ));
  naveTrim.push(boxM(7.4, 0.65, naveLen + 0.4, -9.8, 21.6, naveCtrZ));
  naveTrim.push(boxM(7.4, 0.65, naveLen + 0.4, 9.8, 21.6, naveCtrZ));
  naveTrim.push(boxM(9.0, 0.65, naveLen + 0.4, -17.4, 12.2, naveCtrZ));
  naveTrim.push(boxM(9.0, 0.65, naveLen + 0.4, 17.4, 12.2, naveCtrZ));

  const naveBays = 8;
  const navePitch = naveLen / naveBays;
  for (let i = 0; i < naveBays; i++) {
    const bz = Z_TRANS_N + (i + 0.5) * navePitch;
    for (const sx of [-1, 1]) {
      const wx = sx * 6.82;
      const rotY = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      addClerestoryTracery(naveTrim, naveRecess, naveGlass, wx + sx * 0.14, 22.4, bz, navePitch * 0.68, 9.8, rotY);
      const cx = sx * 21.65;
      addClerestoryTracery(naveTrim, naveRecess, naveGlass, cx + sx * 0.12, 2.8, bz, navePitch * 0.60, 8.2, rotY);
      const gPts: Plan[] = [[-M(navePitch * 0.44), 0], [M(navePitch * 0.44), 0], [0, M(3.8)]];
      naveTrim.push(placeGeo(relief(gPts, M(0.75)), cx - sx * 0.25, 12.6, bz, Math.PI / 2));
    }
  }
  for (let i = 0; i <= naveBays; i++) {
    const pz = Z_TRANS_N + i * navePitch;
    for (const sx of [-1, 1]) {
      naveStone.push(boxM(1.5, 13.0, 1.15, sx * 7.15, 21.0, pz));
    }
  }

  const choirLen = Z_TRANS_S - Z_APSE_CTR;
  const choirCtrZ = (Z_TRANS_S + Z_APSE_CTR) / 2;
  naveStone.push(boxM(13.2, 33.2, choirLen, 0, 0, choirCtrZ));
  naveStone.push(boxM(6.6, 21.5, choirLen, -9.6, 0, choirCtrZ));
  naveStone.push(boxM(6.6, 21.5, choirLen, 9.6, 0, choirCtrZ));
  naveStone.push(boxM(8.2, 12.2, choirLen, -17.0, 0, choirCtrZ));
  naveStone.push(boxM(8.2, 12.2, choirLen, 17.0, 0, choirCtrZ));
  naveTrim.push(boxM(14.1, 0.85, choirLen + 0.3, 0, 32.6, choirCtrZ));
  naveTrim.push(boxM(7.2, 0.6, choirLen + 0.3, -9.6, 21.1, choirCtrZ));
  naveTrim.push(boxM(7.2, 0.6, choirLen + 0.3, 9.6, 21.1, choirCtrZ));
  naveTrim.push(boxM(8.8, 0.6, choirLen + 0.3, -17.0, 11.8, choirCtrZ));
  naveTrim.push(boxM(8.8, 0.6, choirLen + 0.3, 17.0, 11.8, choirCtrZ));

  const choirBays = 4;
  const choirPitch = choirLen / choirBays;
  for (let i = 0; i < choirBays; i++) {
    const bz = Z_APSE_CTR + (i + 0.5) * choirPitch;
    for (const sx of [-1, 1]) {
      const wx = sx * 6.62;
      const rotY = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      addClerestoryTracery(naveTrim, naveRecess, naveGlass, wx + sx * 0.14, 22.0, bz, choirPitch * 0.68, 9.4, rotY);
      const cx = sx * 21.15;
      addClerestoryTracery(naveTrim, naveRecess, naveGlass, cx + sx * 0.12, 2.8, bz, choirPitch * 0.60, 7.8, rotY);
      const gPts: Plan[] = [[-M(choirPitch * 0.42), 0], [M(choirPitch * 0.42), 0], [0, M(3.5)]];
      naveTrim.push(placeGeo(relief(gPts, M(0.7)), cx - sx * 0.22, 12.2, bz, Math.PI / 2));
    }
  }
  for (let i = 0; i <= choirBays; i++) {
    const pz = Z_APSE_CTR + i * choirPitch;
    for (const sx of [-1, 1]) {
      naveStone.push(boxM(1.5, 12.8, 1.15, sx * 6.95, 20.6, pz));
    }
  }

  // Semicircular 5-sided Apse (Chevet) facing -Z east
  const polyPlan = (r: number, segs: number): Plan[] => {
    const pts: Plan[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI;
      pts.push([M(Math.cos(a) * r), M(Z_APSE_CTR - Math.sin(a) * r)]);
    }
    return pts;
  };
  naveStone.push(footprint(polyPlan(6.65, 5), 0, M(33.2)));
  naveTrim.push(footprint(polyPlan(7.15, 5), M(32.6), M(0.85)));
  naveStone.push(footprint(polyPlan(12.9, 10), 0, M(21.5)));
  naveTrim.push(footprint(polyPlan(13.35, 10), M(21.1), M(0.6)));
  naveStone.push(footprint(polyPlan(21.1, 10), 0, M(12.2)));
  naveTrim.push(footprint(polyPlan(21.55, 10), M(11.8), M(0.6)));

  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * Math.PI;
    const px = Math.cos(a) * 6.75;
    const pz = Z_APSE_CTR - Math.sin(a) * 6.75;
    const rotY = Math.atan2(Math.cos(a), -Math.sin(a));
    naveStone.push(placeGeo(box(M(1.15), M(13.0), M(1.55), 0, M(26.7), 0), px, 0, pz, rotY));
  }
  for (let i = 0; i < 5; i++) {
    const aMid = ((i + 0.5) / 5) * Math.PI;
    const rx = Math.cos(aMid) * 6.45;
    const rz = Z_APSE_CTR - Math.sin(aMid) * 6.45;
    const rotY = Math.atan2(Math.cos(aMid), -Math.sin(aMid));
    addClerestoryTracery(naveTrim, naveRecess, naveGlass, rx, 22.1, rz, 3.6, 9.0, rotY);
    const crx = Math.cos(aMid) * 20.85;
    const crz = Z_APSE_CTR - Math.sin(aMid) * 20.85;
    addClerestoryTracery(naveTrim, naveRecess, naveGlass, crx, 2.8, crz, 5.2, 7.6, rotY);
    const gPts: Plan[] = [[-M(2.8), 0], [M(2.8), 0], [0, M(3.4)]];
    naveTrim.push(placeGeo(relief(gPts, M(0.75)), crx * 0.99, 12.2, Z_APSE_CTR + (crz - Z_APSE_CTR) * 0.99, rotY));
  }

  emit(ctx, 'c03-nave-choir-stone', stoneMain, naveStone, 'structure', [0, 0.3, 0], 'stone');
  emit(ctx, 'c03-nave-choir-trim', stoneTrim, naveTrim, 'structure', [0, 0.35, 0], 'stone');
  emit(ctx, 'c03-nave-choir-recess', stoneRecess, naveRecess, 'structure', [0, 0.3, 0], 'recess');
  emit(ctx, 'c03-nave-choir-glass', glassLancet, naveGlass, 'structure', [0, 0.32, 0], 'glazing');

  // ════════════════════════════════════════════════════════════════
  // c04 · 南北耳堂（48 m 通长、13.10 m 双玫瑰窗、山花小圆窗、尖拱六联窗与立体门廊山花）
  // ════════════════════════════════════════════════════════════════
  const transStone: THREE.BufferGeometry[] = [];
  const transTrim: THREE.BufferGeometry[] = [];
  const transRecess: THREE.BufferGeometry[] = [];
  const transGlass: THREE.BufferGeometry[] = [];
  const transRoof: THREE.BufferGeometry[] = [];

  transStone.push(boxM(TRANS_HALF_X * 2 - 2.8, 34.0, 14.0, 0, 0, 0));
  transTrim.push(boxM(TRANS_HALF_X * 2 + 0.8, 0.85, 14.8, 0, 33.4, 0));

  for (const sgn of [-1, 1]) {
    const fx = sgn * TRANS_HALF_X;
    const rotY = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;

    for (const sz of [-1, 1]) {
      const bz = sz * 6.85;
      transStone.push(boxM(2.6, 35.5, 2.5, fx - sgn * 0.7, 0, bz));
      addPinnacle(transTrim, transRoof, fx - sgn * 0.5, 35.5, bz, 2.4, 14.0, 8);
    }

    const endWall = frameWithHole(
      [[-M(7.0), M(11.6)], [M(7.0), M(11.6)], [M(7.0), M(34.0)], [-M(7.0), M(34.0)]],
      circlePlan(M(6.55), 0, M(26.8), 32),
      M(1.4),
    );
    transStone.push(placeGeo(endWall, fx - sgn * 1.4, 0, 0, rotY));

    // Steep triangular transept gable (y = 34.0 .. 44.2 m) with clean non-z-fighting circular oculus
    const gableOuter = new THREE.Shape();
    gableOuter.moveTo(-M(7.0), 0);
    gableOuter.lineTo(M(7.0), 0);
    gableOuter.lineTo(0, M(10.2));
    gableOuter.closePath();
    addHole(gableOuter, circlePlan(M(1.48), 0, M(4.2), 24));
    const gableGeo = new THREE.ExtrudeGeometry(gableOuter, { depth: M(1.6), bevelEnabled: false })
      .translate(0, 0, -M(0.8));
    transTrim.push(placeGeo(gableGeo, fx - sgn * 0.4, 34.0, 0, rotY));
    const ocRing = frameWithHole(circlePlan(M(1.68), 0, 0, 24), circlePlan(M(1.30), 0, 0, 24), M(1.78));
    transRecess.push(placeGeo(ocRing.translate(0, 0, -M(0.89)), fx - sgn * 0.4, 38.2, 0, rotY));
    transGlass.push(placeGeo(relief(circlePlan(M(1.30), 0, 0, 24), M(0.32)).translate(0, 0, -M(0.16)), fx - sgn * 0.4, 38.2, 0, rotY));
    transTrim.push(cylM(0.24, 0.06, 1.85, fx - sgn * 0.2, 44.1, 0, 6));

    // Lower transept portal — dark cavity, double doors & trumeau placed strictly IN FRONT of core wall (±22.6 m)!
    const pFrame = frameWithHole(
      [[-M(7.0), 0], [M(7.0), 0], [M(7.0), M(11.6)], [-M(7.0), M(11.6)]],
      pointedArch(M(6.0), M(5.2), M(10.2), 0, 0, 14),
      M(1.55),
    );
    transStone.push(placeGeo(pFrame, fx - sgn * 1.4, 0, 0, rotY));
    // Deep recessed dark tympanum backing strictly ahead of core wall (±22.6 -> ±22.95 m)
    transRecess.push(placeGeo(box(M(6.0), M(10.2), M(0.42), 0, M(5.1), M(0.38)), fx - sgn * 1.4, 0, 0, rotY));
    // Dark double wooden portal doors clearly visible inside the recessed opening
    transRoof.push(placeGeo(box(M(2.45), M(4.55), M(0.24), M(-1.35), M(2.275), M(0.66)), fx - sgn * 1.4, 0, 0, rotY));
    transRoof.push(placeGeo(box(M(2.45), M(4.55), M(0.24), M(1.35), M(2.275), M(0.66)), fx - sgn * 1.4, 0, 0, rotY));
    transTrim.push(placeGeo(box(M(5.8), M(0.48), M(0.48), 0, M(4.85), M(0.76)), fx - sgn * 1.4, 0, 0, rotY));
    transTrim.push(placeGeo(cylM(0.24, 0.24, 4.8, 0, 0, 0.80), fx - sgn * 1.4, 0, 0, rotY));
    // Sculpted pierced stone gable sitting flush above the arch with unlit dark circular medallion
    const pgShape = new THREE.Shape();
    pgShape.moveTo(-M(4.0), 0);
    pgShape.lineTo(M(4.0), 0);
    pgShape.lineTo(0, M(4.4));
    pgShape.closePath();
    addHole(pgShape, circlePlan(M(0.75), 0, M(1.85), 16));
    transTrim.push(placeGeo(new THREE.ExtrudeGeometry(pgShape, { depth: M(0.85), bevelEnabled: false }), fx - sgn * 0.15, 9.8, 0, rotY));
    transRecess.push(placeGeo(relief(circlePlan(M(0.78), 0, 0, 16), M(0.22)), fx + sgn * 0.02, 11.65, 0, rotY));
    for (const sz of [-1, 1]) {
      transTrim.push(placeGeo(relief([[-M(1.35), 0], [M(1.35), 0], [0, M(2.65)]], M(0.52)), fx - sgn * 0.12, 9.8, sz * 4.65, rotY));
    }

    // Glazed Gothic pointed-arch triforium arcade (6 pointed arches)
    const triOuter = new THREE.Shape();
    triOuter.moveTo(-M(6.0), 0);
    triOuter.lineTo(M(6.0), 0);
    triOuter.lineTo(M(6.0), M(5.2));
    triOuter.lineTo(-M(6.0), M(5.2));
    triOuter.closePath();
    for (let k = 0; k < 6; k++) {
      const kz = -4.6 + k * 1.84;
      addHole(triOuter, pointedArch(M(1.38), M(2.7), M(4.5), M(0.25), M(kz), 6));
    }
    const triFrame = new THREE.ExtrudeGeometry(triOuter, { depth: M(0.7), bevelEnabled: false }).translate(0, 0, -M(0.2));
    transTrim.push(placeGeo(triFrame, fx - sgn * 0.1, 14.9, 0, rotY));
    transRecess.push(placeGeo(box(M(11.6), M(4.8), M(0.35), 0, M(17.4), -M(0.22)), fx - sgn * 0.25, 0, 0, rotY));
    transGlass.push(placeGeo(box(M(11.2), M(4.4), M(0.20), 0, M(17.35), M(0.06)), fx - sgn * 0.1, 0, 0, rotY));

    // GREAT TRANSEPT ROSE WINDOW: Ø 13.10 m, opaque jewel glass + solid dark backing!
    addRoseWindow(transTrim, transRecess, transGlass, fx + sgn * 0.22, 26.8, 0, 13.1, rotY, 16, 32, 0.85, 1.3);
  }

  transRoof.push(gableRoofM(14.2, 9.8, TRANS_HALF_X * 2 - 1.2, 0, 33.8, 0, false));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const dx = sx * 13.5;
      const dz = sz * 5.0;
      transRoof.push(boxM(2.6, 3.8, 2.2, dx, 36.2, dz));
      transTrim.push(placeGeo(relief(circlePlan(M(0.95), 0, 0, 14), M(0.25)), dx, 38.2, dz + sz * 1.15));
    }
  }

  emit(ctx, 'c04-transept-stone', stoneMain, transStone, 'facade', [0, 0.45, 0], 'stone');
  emit(ctx, 'c04-transept-trim', stoneTrim, transTrim, 'facade', [0, 0.5, 0], 'stone');
  emit(ctx, 'c04-transept-recess', stoneRecess, transRecess, 'facade', [0, 0.45, 0], 'recess');
  emit(ctx, 'c04-transept-glass', glassRoseTransept, transGlass, 'facade', [0, 0.48, 0], 'glazing');
  emit(ctx, 'c04-transept-roof', leadRoof, transRoof, 'crown', [0, 0.95, 0], 'dark');

  // ════════════════════════════════════════════════════════════════
  // c05 · 飞扶壁系统：带内端拱座、雕刻滴水兽、收分外墩、严禁穿插高窗
  // ════════════════════════════════════════════════════════════════
  const buttStone: THREE.BufferGeometry[] = [];
  const buttTrim: THREE.BufferGeometry[] = [];
  const buttGarg: THREE.BufferGeometry[] = [];

  for (let i = 1; i <= naveBays; i++) {
    const pz = Z_TRANS_N + i * navePitch;
    for (const sx of [-1, 1]) {
      const pierX = sx * 22.8;
      const isNorthWestPier = sx === -1 && i === naveBays;
      const pierH = isNorthWestPier ? 26.8 : 23.4;
      buttStone.push(boxM(2.65, 13.0, 1.9, pierX, 0, pz));
      buttStone.push(boxM(2.25, pierH - 13.0, 1.65, pierX - sx * 0.15, 13.0, pz));
      buttTrim.push(boxM(2.85, 0.35, 2.15, pierX, 12.85, pz));
      // Intermediate gallery pier tucked cleanly flush into the inner aisle cornice with stone cap!
      buttStone.push(boxM(1.45, 22.2, 1.25, sx * 12.9, 0, pz));
      buttTrim.push(boxM(1.72, 0.42, 1.52, sx * 12.9, 22.05, pz));
      addPinnacle(buttTrim, buttGarg, pierX - sx * 0.15, pierH, pz, 2.0, isNorthWestPier ? 8.2 : 7.0, 4);
      const flyerTopY = sx === 1 ? 31.0 : 30.6;
      buttStone.push(...flyingArchM(sx * 7.0, pz, flyerTopY, pierX - sx * 1.0, pz, 20.5, 0.96, 1.38, buttTrim, 10));
      addGargoyle(buttGarg, pierX + sx * 1.05, 21.55, pz, sx, 0, 2.4);
    }
  }

  const choirPierZs = [-13.0, -19.0, -25.0, -30.2];
  for (const pz of choirPierZs) {
    for (const sx of [-1, 1]) {
      const pierX = sx * 22.3;
      const pierH = 22.6;
      buttStone.push(boxM(2.5, 12.4, 1.8, pierX, 0, pz));
      buttStone.push(boxM(2.1, pierH - 12.4, 1.55, pierX - sx * 0.15, 12.4, pz));
      buttTrim.push(boxM(2.7, 0.35, 2.0, pierX, 12.25, pz));
      addPinnacle(buttTrim, buttGarg, pierX - sx * 0.15, pierH, pz, 1.95, 7.2, 4);
      buttStone.push(...flyingArchM(sx * 6.8, pz, 30.0, pierX - sx * 1.0, pz, 19.7, 0.92, 1.32, buttTrim, 10));
      addGargoyle(buttGarg, pierX + sx * 0.98, 20.55, pz, sx, 0, 2.3);
    }
  }

  const chevetAngles = [0.02, 0.20, 0.40, 0.60, 0.80, 0.98].map((t) => t * Math.PI);
  for (const a of chevetAngles) {
    const innerX = Math.cos(a) * 6.65;
    const innerZ = Z_APSE_CTR - Math.sin(a) * 6.65;
    const pierX = Math.cos(a) * 23.0;
    const pierZ = Z_APSE_CTR - Math.sin(a) * 23.0;
    const dirX = Math.cos(a);
    const dirZ = -Math.sin(a);
    const rotY = Math.atan2(dirX, dirZ);
    buttStone.push(placeGeo(box(M(1.9), M(12.2), M(2.6), 0, M(6.1), 0), pierX, 0, pierZ, rotY));
    buttStone.push(placeGeo(box(M(1.6), M(10.2), M(2.15), 0, M(17.3), 0), pierX, 0, pierZ, rotY));
    buttTrim.push(placeGeo(box(M(2.1), M(0.35), M(2.85), 0, M(12.2), 0), pierX, 0, pierZ, rotY));
    addPinnacle(buttTrim, buttGarg, pierX, 22.4, pierZ, 1.95, 7.6, 4);
    buttStone.push(...flyingArchM(innerX, innerZ, 29.8, pierX, pierZ, 19.4, 0.88, 1.28, buttTrim, 11));
    addGargoyle(buttGarg, pierX + dirX * 1.0, 20.25, pierZ + dirZ * 1.0, dirX, dirZ, 2.35);
  }

  emit(ctx, 'c05-buttresses-stone', stoneWarm, buttStone, 'structure', [0.42, 0.22, 0], 'stone');
  emit(ctx, 'c05-buttresses-pinnacles', stoneTrim, buttTrim, 'structure', [0.42, 0.35, 0], 'stone');
  emit(ctx, 'c05-buttresses-gargoyles', stonePlinth, buttGarg, 'structure', [0.42, 0.28, 0], 'dark');

  // ════════════════════════════════════════════════════════════════
  // c06 · 主铅皮坡顶、内缩无 Z-fighting 半锥形后殿顶、严格收于墙内之侧廊斜顶
  // ════════════════════════════════════════════════════════════════
  const roofLead: THREE.BufferGeometry[] = [];
  const roofCrest: THREE.BufferGeometry[] = [];
  const chevetCross: THREE.BufferGeometry[] = [];

  roofLead.push(gableRoofM(14.0, 9.7, naveLen + 0.6, 0, 33.8, naveCtrZ, true));
  roofLead.push(gableRoofM(13.6, 9.7, choirLen + 0.4, 0, 33.2, choirCtrZ, true));
  // Inset slightly inside stone cornices & lifted +0.18 m to completely eliminate Z-fighting!
  roofLead.push(halfFrustumRoofM(Z_APSE_CTR, 0.08, 42.9, 6.72, 33.55, 5, 0.18));
  // Side aisle lean-to lead roofs kept STRICTLY inside exterior masonry & buttress pier faces!
  for (const sx of [-1, 1]) {
    roofLead.push(box(M(6.0), M(0.42), M(naveLen - 0.2), 0, 0, 0).rotateZ(-sx * 0.22).translate(M(sx * 9.8), M(22.25), M(naveCtrZ)));
    roofLead.push(box(M(7.6), M(0.42), M(naveLen - 0.2), 0, 0, 0).rotateZ(-sx * 0.20).translate(M(sx * 16.9), M(13.0), M(naveCtrZ)));
    roofLead.push(box(M(5.8), M(0.42), M(choirLen - 0.2), 0, 0, 0).rotateZ(-sx * 0.22).translate(M(sx * 9.6), M(21.75), M(choirCtrZ)));
    roofLead.push(box(M(7.3), M(0.42), M(choirLen - 0.2), 0, 0, 0).rotateZ(-sx * 0.20).translate(M(sx * 16.5), M(12.6), M(choirCtrZ)));
  }
  // Double-ambulatory lead skirts inset cleanly inside stone cornice drums (zero blue-white tearing!)
  roofLead.push(halfFrustumRoofM(Z_APSE_CTR, 6.65, 22.85, 12.68, 21.78, 10, 0.16));
  roofLead.push(halfFrustumRoofM(Z_APSE_CTR, 12.75, 13.75, 20.68, 12.52, 10, 0.16));

  roofCrest.push(boxM(0.28, 0.45, naveLen + choirLen + 14.0, 0, 43.35, (Z_TOWER_BACK + Z_APSE_CTR) / 2));
  for (let i = 0; i < 45; i++) {
    const cz = Z_TOWER_BACK - 0.8 - (i / 44) * (Z_TOWER_BACK - Z_TRANS_N - 1.6);
    roofCrest.push(cylM(0.26, 0.05, 1.35, 0, 43.6, cz, 4));
  }
  for (let i = 0; i < 45; i++) {
    const cz = Z_TRANS_S - 0.8 - (i / 44) * (Z_TRANS_S - Z_APSE_CTR - 1.6);
    roofCrest.push(cylM(0.25, 0.05, 1.25, 0, 43.0, cz, 4));
  }
  chevetCross.push(cylM(0.28, 0.14, 12.0, 0, 42.9, Z_APSE_CTR, 8));
  chevetCross.push(boxM(3.8, 0.32, 0.28, 0, 51.0, Z_APSE_CTR));
  chevetCross.push(sphM(0.45, 0, 51.16, Z_APSE_CTR, 7, 6));

  emit(ctx, 'c06-lead-roofs', leadRoof, roofLead, 'crown', [0, 0.85, 0], 'dark');
  emit(ctx, 'c06-roof-cresting', leadSpire, roofCrest, 'crown', [0, 1.05, 0], 'dark');
  emit(ctx, 'c06-chevet-cross', ironDark, chevetCross, 'crown', [0, 1.45, -0.25], 'accent');

  // ════════════════════════════════════════════════════════════════
  // c07 · 中央尖塔（阶梯过渡八角基座、两层透空拱亭、差异化 16 尊暖棕铜像与镀金公鸡）
  // ════════════════════════════════════════════════════════════════
  const spireLead: THREE.BufferGeometry[] = [];
  const spireBronze: THREE.BufferGeometry[] = [];
  const spireGold: THREE.BufferGeometry[] = [];

  // Stepped octagonal timber-and-lead anchor base smoothly emerging from crossing roof ridge
  spireLead.push(cylM(5.6, 5.1, 3.6, 0, 39.2, 0, 8));
  spireLead.push(cylM(4.95, 4.4, 3.0, 0, 42.8, 0, 8));
  spireLead.push(cylM(4.45, 3.9, 2.4, 0, 45.8, 0, 8));
  spireLead.push(cylM(4.15, 4.15, 0.65, 0, 47.6, 0, 8));

  const spurAngles = [Math.PI, Math.PI * 1.5, 0, Math.PI * 0.5]; // N(-X), E(-Z), S(+X), W(+Z)
  for (let g = 0; g < 4; g++) {
    const ang = spurAngles[g];
    const ux = Math.cos(ang);
    const uz = Math.sin(ang);
    const rotY = Math.atan2(ux, uz);
    // Haunched stepped spur base blending smoothly into the crossing roof instead of a blunt beam
    spireLead.push(placeGeo(box(M(1.9), M(3.6), M(3.2), 0, M(44.2), M(5.2)), 0, 0, 0, rotY));
    spireLead.push(placeGeo(box(M(1.6), M(2.4), M(2.8), 0, M(43.2), M(7.6)), 0, 0, 0, rotY));
    spireLead.push(barM([ux * 3.1, 52.8, uz * 3.1], [ux * 8.9, 43.8, uz * 8.9], 1.15, 1.85));
    for (let s = 0; s < 4; s++) {
      const dist = 4.1 + s * 1.45;
      const sy = 51.9 - s * 2.25;
      const isBeast = s === 3;
      spireLead.push(boxM(1.38, 1.35, 1.38, ux * dist, sy - 0.95, uz * dist));
      const faceAng = (g === 2 && s === 1) ? ang + Math.PI : ang;
      addStatue(
        spireBronze,
        ux * dist, sy + 0.40, uz * dist,
        isBeast ? 2.45 : 3.65,
        isBeast ? 0.44 : 0.42,
        -faceAng + Math.PI / 2,
        isBeast,
        g * 4 + s,
      );
    }
  }

  // LOWER OPEN OCTAGONAL LANTERN STAGE (y = 48.0 .. 56.5 m)
  const l1Y0 = 48.0;
  const l1Y1 = 56.5;
  const l1R = 3.55;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * l1R;
    const z = Math.sin(a) * l1R;
    spireLead.push(cylM(0.28, 0.24, l1Y1 - l1Y0, x, l1Y0, z, 6));
    spireLead.push(cylM(0.32, 0.06, 3.8, x * 1.16, l1Y1 - 0.8, z * 1.16, 4));
    const aNext = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const nx = Math.cos(aNext) * l1R;
    const nz = Math.sin(aNext) * l1R;
    spireLead.push(barM([x, l1Y1 - 0.5, z], [nx, l1Y1 - 0.5, nz], 0.42, 0.58));
    const mx = (x + nx) / 2;
    const mz = (z + nz) / 2;
    spireLead.push(barM([x, l1Y1 - 0.4, z], [mx, l1Y1 + 2.6, mz], 0.26, 0.34));
    spireLead.push(barM([nx, l1Y1 - 0.4, nz], [mx, l1Y1 + 2.6, mz], 0.26, 0.34));
    spireLead.push(cylM(0.14, 0.04, 1.1, mx, l1Y1 + 2.5, mz, 4));
  }
  spireLead.push(cylM(3.55, 2.75, 0.9, 0, l1Y1 - 0.2, 0, 8));

  // UPPER OPEN OCTAGONAL LANTERN STAGE (y = 56.5 .. 64.0 m)
  const l2Y0 = 56.5;
  const l2Y1 = 64.0;
  const l2R = 2.6;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * l2R;
    const z = Math.sin(a) * l2R;
    spireLead.push(cylM(0.22, 0.19, l2Y1 - l2Y0, x, l2Y0, z, 6));
    spireLead.push(cylM(0.24, 0.05, 3.2, x * 1.18, l2Y1 - 0.6, z * 1.18, 4));
    const aNext = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const nx = Math.cos(aNext) * l2R;
    const nz = Math.sin(aNext) * l2R;
    spireLead.push(barM([x, l2Y1 - 0.4, z], [nx, l2Y1 - 0.4, nz], 0.36, 0.48));
    const mx = (x + nx) / 2;
    const mz = (z + nz) / 2;
    spireLead.push(barM([x, l2Y1 - 0.3, z], [mx, l2Y1 + 2.2, mz], 0.22, 0.28));
    spireLead.push(barM([nx, l2Y1 - 0.3, nz], [mx, l2Y1 + 2.2, mz], 0.22, 0.28));
    spireLead.push(cylM(0.11, 0.04, 0.9, mx, l2Y1 + 2.1, mz, 4));
  }
  spireLead.push(cylM(2.65, 2.2, 0.75, 0, l2Y1 - 0.2, 0, 8));

  spireLead.push(cylM(2.25, 0.22, 26.8, 0, 64.0, 0, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    for (let k = 0; k < 14; k++) {
      const t = k / 14;
      const cy = 65.0 + t * 23.8;
      const r = 2.24 * (1 - t * 0.89) + 0.18;
      spireLead.push(sphM(0.24 * (1 - t * 0.45), ux * r, cy, uz * r, 5, 4));
    }
  }

  spireGold.push(
    lathe(
      [[M(0.65), 0], [M(0.95), M(0.55)], [M(0.55), M(1.05)], [M(0.22), M(1.55)], [M(0.16), M(4.25)]],
      0, M(90.4), 0, 12,
    ),
  );
  spireGold.push(boxM(2.3, 0.26, 0.2, 0, 92.6, 0));
  spireGold.push(sphM(0.42, 0, 94.85, 0, 8, 7));
  spireGold.push(box(M(0.22), M(0.95), M(1.15), 0, 0, 0).rotateX(0.32).translate(0, M(95.42), M(-0.18)));
  spireGold.push(cylM(0.18, 0.04, 0.72, 0, 95.28, 0.12, 6));

  emit(ctx, 'c07-spire-lead-lanterns', leadSpire, spireLead, 'crown', [0, 1.55, 0], 'dark');
  emit(ctx, 'c07-spire-16-bronze-statues', bronzeCopper, spireBronze, 'crown', [0, 1.38, 0], 'accent');
  emit(ctx, 'c07-spire-gilded-rooster', goldGilded, spireGold, 'crown', [0, 1.85, 0], 'accent');

  // ════════════════════════════════════════════════════════════════
  // c08 · 南侧圣器室与小回廊（Viollet-le-Duc 可拆附属体）
  // ════════════════════════════════════════════════════════════════
  const sacStone: THREE.BufferGeometry[] = [];
  const sacTrim: THREE.BufferGeometry[] = [];
  const sacRoof: THREE.BufferGeometry[] = [];
  const sacGlass: THREE.BufferGeometry[] = [];

  sacStone.push(boxM(6.2, 5.4, 2.4, 24.0, 0, -10.3));
  sacStone.push(boxM(6.2, 5.4, 2.4, 24.0, 0, -27.7));
  sacRoof.push(gableRoofM(2.8, 2.0, 6.2, 24.0, 5.4, -10.3, false));
  sacRoof.push(gableRoofM(2.8, 2.0, 6.2, 24.0, 5.4, -27.7, false));
  sacStone.push(boxM(5.4, 9.8, 19.6, 29.1, 0, -19.0));
  sacTrim.push(boxM(5.9, 0.55, 20.0, 29.1, 9.45, -19.0));
  sacRoof.push(gableRoofM(5.9, 4.6, 19.8, 29.1, 9.8, -19.0, true));
  for (let i = 0; i < 4; i++) {
    const sz = -12.5 - i * 4.3;
    sacGlass.push(boxM(0.32, 4.8, 1.8, 31.82, 3.0, sz));
    sacTrim.push(boxM(0.45, 0.5, 2.2, 31.8, 7.8, sz));
    sacStone.push(boxM(2.2, 1.65, 1.5, 30.5, 9.8, sz));
    sacGlass.push(boxM(0.28, 1.05, 0.85, 31.58, 10.05, sz));
    sacTrim.push(placeGeo(relief([[-M(0.95), 0], [M(0.95), 0], [0, M(1.45)]], M(2.2)), 29.5, 11.4, sz, Math.PI / 2));
  }
  addPinnacle(sacTrim, sacRoof, 29.1, 14.2, -19.0, 1.4, 5.2, 8);

  emit(ctx, 'c08-south-sacristy-stone', stoneMain, sacStone, 'facade', [0.85, 0.12, 0], 'stone');
  emit(ctx, 'c08-south-sacristy-trim', stoneTrim, sacTrim, 'facade', [0.85, 0.22, 0], 'stone');
  emit(ctx, 'c08-south-sacristy-roof', leadRoof, sacRoof, 'crown', [0.85, 0.72, 0], 'dark');
  emit(ctx, 'c08-south-sacristy-glass', glassLancet, sacGlass, 'facade', [0.85, 0.16, 0], 'glazing');
}
