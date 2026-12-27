import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 太空针塔（id: space-needle）现实细节回归测试。
 *
 * 依据（详见 artifacts/landmarks/local/fidelity-20261218/space-needle/audit.md）：
 * - 仓库实景照片 artifacts/landmarks/local/us-monuments/ref/needle-full.jpg（2022-23 年，
 *   屋顶仍是 Galaxy Gold 的临时橙色）：
 *   · 塔身轮廓在 113.7 m 细腰处约 9.6 m 宽，飞碟下约 18.3 m 宽，向上的外张很克制；
 *   · 每对腿下部在 LOD 外观中合拢为白色条带，上部才叉开形成细长的透镜形开口（约 130–151 m）；
 *     实腹宽翼缘截面、三面空管、18 梁与焊缝数均未证实为模型构造（:18/:19/:20/:24 defer）。
 *   · 飞碟下腹的放射肋在近侧约 23 根（全周 48 根），腹盘明显小于 42.1 m 最宽檐口；
 *   · 顶部有 25 个小避雷针、上翻光环碗、深色玻璃鼓形顶室及屋顶玻璃围栏。
 * - `src/data/landmarks.ts` 条目 39 的官方来源 https://www.spaceneedle.com/architecture 与
 *   https://www.spaceneedle.com/history；Space Needle 官方 Century Project 事实表
 *   （Fact Sheet: Renovation Construction，2018，已下载至本建筑审计目录）：
 *   48 块外倾 11° 的 7 ft × 11 ft 无框玻璃围栏、24 张固定在交替面板上的 Skyriser 玻璃长椅、
 *   10 层玻璃的 500 ft 旋转玻璃地板 The Loupe。
 * - 官方历史：1962 年 Astro White 腿、Orbital Olive 核心筒、Re-entry Red 光环、Galaxy Gold
 *   太阳光芒与宝塔顶；2023 年 5 月屋顶重新刷回 Astronaut White（Seattle Times / KING5）。
 * - AISC Modern Steel Construction 2002-01《Renovating the Space Needle》：2000 年 15,000 sq ft
 *   两层玻璃展馆，外壁底部外倾、内壁倒锥、螺旋坡道内半径 57'-9"、坡度 1:22、1 in 屋顶斜拉杆。
 *
 * 所有断言都读取 buildArchitectureModel('space-needle') 生成的真实 THREE 对象。
 */

const PREFIX = 'space-needle:';
const UNIT = 0.04; // 1 u = 25 m
const toMetres = (u: number) => u / UNIT;

type Vec = { x: number; y: number; z: number };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('space-needle');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function standardMaterial(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material = mesh.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial, `${mesh.name} 应是标准材质`);
  return material;
}

function vertices(mesh: THREE.Mesh): Vec[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: Vec[] = [];
  for (let i = 0; i < pos.count; i++) out.push({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) });
  return out;
}

function triangles(mesh: THREE.Mesh): number {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

function localBox(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function radiusOf(v: Vec): number {
  return Math.hypot(v.x, v.z);
}

function radiusBand(mesh: THREE.Mesh, yMin: number, yMax: number) {
  const samples = vertices(mesh).filter((p) => p.y >= yMin && p.y <= yMax);
  assert.ok(samples.length > 0, `${mesh.name} 在 y=${yMin}..${yMax} 没有顶点`);
  let rMin = Infinity;
  let rMax = 0;
  for (const p of samples) {
    const r = radiusOf(p);
    rMin = Math.min(rMin, r);
    rMax = Math.max(rMax, r);
  }
  return { rMin, rMax, samples: samples.length };
}

/** 以轴心为原点、在给定高度水平发射 360/step 条射线，数被腿遮挡的角向连续区间。 */
function occupancyRuns(mesh: THREE.Mesh, y: number, stepDeg = 0.5): number {
  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3(0, y, 0);
  const direction = new THREE.Vector3();
  const bins = Math.round(360 / stepDeg);
  const occupied: boolean[] = [];
  for (let i = 0; i < bins; i++) {
    const a = (i * stepDeg * Math.PI) / 180;
    direction.set(Math.cos(a), 0, Math.sin(a));
    ray.set(origin, direction);
    ray.near = 0.01;
    ray.far = 2;
    occupied.push(ray.intersectObject(mesh, false).length > 0);
  }
  let runs = 0;
  for (let i = 0; i < bins; i++) {
    if (occupied[i] && !occupied[(i - 1 + bins) % bins]) runs++;
  }
  return runs;
}

function azimuthClusterCount(mesh: THREE.Mesh, gapDeg: number): number {
  const angles = vertices(mesh)
    .map((p) => ((Math.atan2(p.z, p.x) * 180) / Math.PI + 360) % 360)
    .sort((a, b) => a - b);
  const clusters: Array<{ min: number; max: number }> = [];
  for (const a of angles) {
    const cur = clusters[clusters.length - 1];
    if (!cur || a - cur.max > gapDeg) clusters.push({ min: a, max: a });
    else cur.max = a;
  }
  if (clusters.length > 1 && clusters[0].min + 360 - clusters[clusters.length - 1].max <= gapDeg) {
    clusters.pop();
  }
  return clusters.length;
}

/**
 * 合并几何中若干同构构件按顺序拼接：每 blocksOf 个三角面取一个形心。
 * 用于直接验证「多多少个独立构件」而不是只信 userData。
 */
function blockCentroids(mesh: THREE.Mesh, trianglesPerBlock: number): Vec[] {
  const geometry = mesh.geometry;
  const index = geometry.index;
  assert.ok(index, `${mesh.name} 应是 indexed geometry`);
  const pos = geometry.getAttribute('position');
  const block = trianglesPerBlock * 3;
  assert.equal(index.count % block, 0, `${mesh.name} 的索引数应能被每构件面数整除`);
  const out: Vec[] = [];
  for (let k = 0; k + block <= index.count; k += block) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let j = 0; j < block; j++) {
      const vi = index.getX(k + j);
      x += pos.getX(vi);
      y += pos.getY(vi);
      z += pos.getZ(vi);
    }
    out.push({ x: x / block, y: y / block, z: z / block });
  }
  return out;
}

function azimuthSpacings(centroids: Vec[]): number[] {
  const angles = centroids
    .map((p) => ((Math.atan2(p.z, p.x) * 180) / Math.PI + 360) % 360)
    .sort((a, b) => a - b);
  return angles.map((a, i) => {
    const prev = i === 0 ? angles[angles.length - 1] - 360 : angles[i - 1];
    return a - prev;
  });
}

// ── 1. 总体尺度 ──────────────────────────────────────────────────────────────
test('184.4 m 总高与 42.1 m 飞碟直径：同一 0.04 比例尺与真实高径比', () => {
  withModel((model) => {
    const full = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(full.max.y - 7.376) < 0.008, `总高应为 184.4 m（7.376 u），实测 ${full.max.y.toFixed(4)}`);
    assert.ok(Math.abs(full.min.y) < 0.008, `地面应落在 y=0，实测 ${full.min.y.toFixed(4)}`);
    const saucer = localBox(part(model, 'c05-top-house-saucer-shell'));
    const diameter = saucer.max.x - saucer.min.x;
    assert.ok(Math.abs(diameter - 1.684) < 0.012, `飞碟最宽 42.1 m（1.684 u），实测 ${diameter.toFixed(4)}`);
    const ratio = full.getSize(new THREE.Vector3()).y / diameter;
    assert.ok(
      Math.abs(ratio - 184.4 / 42.1) < 0.06,
      `总高/飞碟直径应约 4.38，实测 ${ratio.toFixed(3)}`,
    );
    assert.ok(saucer.min.y > 5.8 && saucer.max.y < full.max.y - 0.4, '飞碟必须位于塔身顶部而非贴地');
  });
});

// ── 2. 双腿收腰轮廓（照片） ──────────────────────────────────────────────────
test('三组双腿的收腰半径贴合实景照片：腰部约 10.8 m、飞碟下约 19 m，不再外张到 38 m', () => {
  withModel((model) => {
    const legs = part(model, 'c03-paired-tripod-steel-legs');
    const waist = radiusBand(legs, 4.5, 4.6);
    const mid = radiusBand(legs, 5.56, 5.68); // 140.5 m
    const top = radiusBand(legs, 5.95, 6.08);
    const waistD = toMetres(waist.rMax * 2);
    const midD = toMetres(mid.rMax * 2);
    const topD = toMetres(top.rMax * 2);
    assert.ok(waistD > 9.0 && waistD < 12.0, `腰部水平外廓应约 9.6–10.8 m，实测 ${waistD.toFixed(2)} m`);
    assert.ok(midD > 13.5 && midD < 17.5, `140.5 m 处应约 14.4–15.7 m，实测 ${midD.toFixed(2)} m`);
    assert.ok(topD > 17.0 && topD < 21.0, `飞碟下双腿应约 18.3–19.3 m，实测 ${topD.toFixed(2)} m`);
    assert.ok(topD / waistD > 1.55 && topD / waistD < 2.1, `上/下外廓比应约 1.9，实测 ${(topD / waistD).toFixed(2)}`);
    const legMeshBox = localBox(legs);
    assert.ok(legMeshBox.max.y > 6.0 && legMeshBox.max.y < 6.15, '腿部必须在飞碟底面收住，不应穿进观景层');
  });
});

// ── 3. 上部叉开成透镜形开口（照片） ──────────────────────────────────────────
test('腿部在上部叉开：5.2 u 处水平截面只有 3 团，5.9 u 处分成 6 团（透镜形空槽）', () => {
  withModel((model) => {
    const legs = part(model, 'c03-paired-tripod-steel-legs');
    assert.equal(legs.userData.legPairCount, 3);
    assert.equal(legs.userData.legTubeCount, 6);
    assert.equal(occupancyRuns(legs, 5.2), 3, '腰部下方每对腿应合拢，水平只切到 3 个腿对（LOD 外观）');
    assert.equal(occupancyRuns(legs, 5.9), 6, '靠近飞碟时每对腿应分成 2 片，水平切到 6 片独立腿臂');
  });
});

// ── 4. 腿的 LOD 外观：不把实腹截面/焊缝当成已证实构造 ─────────────────────────
test('三组曲线腿的 LOD 条带不冒充实腹宽翼缘/6 条焊缝；不建虚构的腿间 X 拉杆和腰环', () => {
  withModel((model) => {
    const legs = part(model, 'c03-paired-tripod-steel-legs');
    assert.equal(legs.userData.legPairCount, 3);
    assert.equal(legs.userData.legTubeCount, 6, '6 根三面管是 A05/A06 的构件数；网格仍只是 6 片 LOD 条带');
    const strips = part(model, 'c03-leg-longitudinal-weld-seams');
    assert.equal(strips.userData.lodSurfaceStripCount, 6, '6 条表面条带仅为 LOD 外观，不代表已证实焊缝数');
    assert.ok(
      !Object.keys(legs.userData).some((key) => /weld|beam|diaphragm/i.test(key)),
      '腿的 userData 不应声称未证实的焊缝/梁/横隔板构造',
    );

    const fabricated: string[] = [];
    model.root.traverse((object) => {
      if (object.name && /lacing|waist[- ]?ring/i.test(object.name)) fabricated.push(object.name);
    });
    assert.equal(fabricated.length, 0, '旧模型的腿间 X 拉杆与腰部白色钢环应已删除');
  });
});

// ── 5. 三条竖向钢桁架核心筒与 3 部外挂玻璃电梯（11 ft 中空） ──────────────────
test('三条竖向钢桁架组成中空六边形核心筒，3 部外挂全景玻璃电梯分列 120° 且高度错开', () => {
  withModel((model) => {
    const core = part(model, 'c02-central-elevator-core');
    const coreBox = localBox(core);
    assert.ok(coreBox.min.y < 0.2 && coreBox.max.y > 6.0 && coreBox.max.y < 6.3, '核心筒应贯通到飞碟底面');
    assert.equal(standardMaterial(core).color.getHexString(), '454d56', '核心筒为深色钢构（原 Orbital Olive 深色系）');

    // A06: 3 vertical steel trusses on faces 60/180/300°, tied by short horizontal
    // pieces on the other faces 0/120/240° into a six-sided shape. Probe the mid-bay
    // height from outside: truss faces have outer diagonal members at r≈0.13 u,
    // while tie faces are open between tiers so the ray reaches the far inner truss.
    const coreTopY = 6.12;
    const midBayY = 0.10 + (8.5 / 16) * (coreTopY - 0.10);
    const ray = new THREE.Raycaster();
    const rayFromOutside = (y: number, azDeg: number) => {
      const a = (azDeg * Math.PI) / 180;
      ray.set(
        new THREE.Vector3(0.5 * Math.cos(a), y, 0.5 * Math.sin(a)),
        new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)),
      );
      ray.near = 0.0001;
      ray.far = 2;
      return ray.intersectObject(core, false)[0];
    };
    for (const az of [60, 180, 300]) {
      const hit = rayFromOutside(midBayY, az);
      assert.ok(hit, `${az}° 桁架面应有外弦/外斜腹杆`);
      const r = Math.hypot(hit.point.x, hit.point.z);
      assert.ok(r > 0.11 && r < 0.15, `${az}° 桁架面层间首命中应在外桁架 r≈0.13 u，实测 ${(r * 25).toFixed(2)} m`);
    }
    for (const az of [0, 120, 240]) {
      const hit = rayFromOutside(midBayY, az);
      assert.ok(hit, `${az}° 连接面层间应穿过中空命中对面桁架`);
      const r = Math.hypot(hit.point.x, hit.point.z);
      assert.ok(r > 0.06 && r < 0.09, `${az}° 连接面首命中应为远侧内桁架，实测 ${(r * 25).toFixed(2)} m`);
    }

    // No solid central shaft: at a tier (y=3.11) every horizontal ray from the axis
    // meets an inner boundary at r≈1.68 m (the 11 ft hollow), not a solid column.
    const tierY = 0.10 + (8 / 16) * (coreTopY - 0.10);
    let minR = Infinity;
    for (let az = 0; az < 360; az += 1) {
      const a = (az * Math.PI) / 180;
      ray.set(new THREE.Vector3(0, tierY, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
      ray.near = 0.0001;
      ray.far = 2;
      const hit = ray.intersectObject(core, false)[0];
      assert.ok(hit, `y=${tierY} / ${az}° 应命中核心内边界`);
      minR = Math.min(minR, Math.hypot(hit.point.x, hit.point.z));
    }
    assert.ok(
      minR * 25 > 1.60 && minR * 25 < 1.75,
      `核心筒应为 11 ft 中空（内切半径 1.676 m），不得有实心柱；实测最小半径 ${(minR * 25).toFixed(3)} m`,
    );
    assert.equal(core.userData.coreTrussCount, 3);
    assert.equal(core.userData.connectorFaceCount, 3);
    assert.equal(core.userData.elevatorTrackCount, 3);

    const capsules = part(model, 'c02-elevator-capsules');
    assert.equal(capsules.userData.panoramicElevatorCount, 3);
    assert.equal(triangles(capsules), 3 * 48, '3 个 12 边玻璃轿厢 = 3 × 48 三角面');
    const centers = blockCentroids(capsules, 48);
    assert.equal(centers.length, 3, '应按几何顺序真实存在 3 个轿厢');
    const spacings = azimuthSpacings(centers);
    for (const d of spacings) {
      assert.ok(Math.abs(d - 120) < 0.5, `3 部电梯应相隔 120°，实测相邻 ${d.toFixed(2)}°`);
    }
    const centerAzimuths = centers
      .map((c) => ((Math.atan2(c.z, c.x) * 180) / Math.PI + 360) % 360)
      .sort((a, b) => a - b);
    for (let i = 0; i < 3; i++) {
      assert.ok(
        Math.abs(centerAzimuths[i] - [60, 180, 300][i]) < 0.6,
        `3 部电梯应分别位于 60/180/300° 三桁架外侧，实测 ${centerAzimuths.map((v) => v.toFixed(1)).join('/')}°`,
      );
    }
    const ys = centers.map((c) => c.y).sort((a, b) => a - b);
    assert.ok(ys[1] - ys[0] > 1.0 && ys[2] - ys[1] > 1.0, '3 部观光电梯应错开在不同标高（照片中分别可见）');
    assert.ok(standardMaterial(capsules).roughness < 0.2, '轿厢应为光滑玻璃材质');
  });
});

test('太空针塔核心筒为 11 ft（3.353 m）中空六边形，保留三桁架与三外挂电梯', () => {
  withModel((model) => {
    const core = part(model, 'c02-central-elevator-core');

    // Measure the clear width directly from the built geometry: fire 360 horizontal
    // rays from the axis at the y=3.11 tier and take the minimum first-hit radius.
    // Old solid centre: r=0.083 u=2.075 m -> clear width 4.15 m (fails).
    const coreTopY = 6.12;
    const tierY = 0.10 + (8 / 16) * (coreTopY - 0.10);
    const midBayY = 0.10 + (8.5 / 16) * (coreTopY - 0.10);
    const ray = new THREE.Raycaster();
    let minR = Infinity;
    for (let az = 0; az < 360; az += 1) {
      const a = (az * Math.PI) / 180;
      ray.set(new THREE.Vector3(0, tierY, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
      ray.near = 0.0001;
      ray.far = 2;
      const hit = ray.intersectObject(core, false)[0];
      assert.ok(hit, `y=${tierY} / ${az}° 应命中核心内边界`);
      minR = Math.min(minR, Math.hypot(hit.point.x, hit.point.z));
    }
    const clearWidth = minR * 2 * 25;
    assert.ok(
      Math.abs(clearWidth - 3.353) < 0.05,
      `核心筒中空净宽应为 11 ft=3.353±0.05 m，实测 ${clearWidth.toFixed(3)} m`,
    );
    assert.ok(minR * 25 > 1.676 - 0.02, `中心不得有实心柱，实测最小内半径 ${(minR * 25).toFixed(3)} m`);

    // The centre is open through the hollow: at mid-bay the three tie-face directions
    // (0/120/240°) pass through the void and only hit the far inner truss (r≈1.9 m).
    for (const az of [0, 120, 240]) {
      const a = (az * Math.PI) / 180;
      ray.set(
        new THREE.Vector3(0.5 * Math.cos(a), midBayY, 0.5 * Math.sin(a)),
        new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)),
      );
      ray.near = 0.0001;
      ray.far = 2;
      const hit = ray.intersectObject(core, false)[0];
      assert.ok(hit, `${az}° 层间射线应穿过中空命中对面桁架`);
      const r = Math.hypot(hit.point.x, hit.point.z);
      assert.ok(r > 0.06 && r < 0.09, `${az}° 层间射线应命中远侧内桁架，实测 ${(r * 25).toFixed(2)} m`);
    }
    const capsules = part(model, 'c02-elevator-capsules');
    assert.equal(core.userData.coreTrussCount, 3);
    assert.equal(core.userData.connectorFaceCount, 3);
    assert.equal(capsules.userData.panoramicElevatorCount, 3);
  });
});

// ── 6. 520 ft 楼面与 500 ft The Loupe：真实几何标高 ───────────────────────────
test('520 ft 观景楼面顶 158.496 m 与 500 ft The Loupe 旋转玻璃地板 152.4 m（真实几何）', () => {
  withModel((model) => {
    const shell = part(model, 'c05-top-house-saucer-shell');
    const glass = part(model, 'c06-century-project-observation-glass');
    const barrier = part(model, 'c06-open-air-leaning-glass-barrier');

    // 520 ft 观景楼面：白色楼面盘顶面。从上方沿三个半径向下射线到 saucer shell。
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    for (const r of [0.60, 0.6525, 0.666]) {
      ray.set(new THREE.Vector3(r, 7.2, 0), down);
      ray.far = 4;
      const hits = ray.intersectObject(shell, false).filter((hit) => hit.point.y > 6.30 && hit.point.y < 6.40);
      assert.ok(hits.length > 0, `r=${r} 处应命中 520 ft 观景楼面`);
      const topM = Math.max(...hits.map((hit) => hit.point.y)) * 25;
      assert.ok(Math.abs(topM - 158.496) < 0.05, `520 ft 观景楼面顶应 158.496±0.05 m，实测 ${topM.toFixed(3)} m`);
    }
    // 外倾玻璃栏与上层观景玻璃落在同一 520 ft 楼面。
    const barrierBottomM = localBox(barrier).min.y * 25;
    assert.ok(Math.abs(barrierBottomM - 158.496) < 0.05, `玻璃栏底应落在 520 ft 楼面，实测 ${barrierBottomM.toFixed(3)} m`);
    const upperGlass = vertices(glass).filter((p) => p.y > 6.33 && p.y < 6.49 && radiusOf(p) < 0.7);
    assert.ok(upperGlass.length > 20, '上层观景玻璃应在 520 ft 楼面之上');
    const upperMax = Math.max(...upperGlass.map(radiusOf));
    assert.ok(
      upperMax > 0.842 * 0.6 && upperMax < 0.842 * 0.82,
      `上层观景幕墙应内退到 0.70–0.745 R，实测 ${(upperMax / 0.842).toFixed(3)} R`,
    );

    // 500 ft The Loupe 旋转玻璃地板：水平玻璃环的顶面。r=0.5 u 从上方射线应命中，
    // 旧模型该半径在 6.05–6.15 u 无任何玻璃几何。
    ray.set(new THREE.Vector3(0.5, 7.2, 0), down);
    ray.far = 4;
    const floorHit = ray
      .intersectObject(glass, false)
      .filter((hit) => hit.point.y > 6.05 && hit.point.y < 6.15)[0];
    assert.ok(floorHit, '500 ft The Loupe 应在 152.4 m 处有水平玻璃楼面');
    const floorTopM = floorHit.point.y * 25;
    assert.ok(Math.abs(floorTopM - 152.4) < 0.1, `The Loupe 玻璃楼面顶应 152.4±0.1 m，实测 ${floorTopM.toFixed(3)} m`);
    const floorBand = vertices(glass).filter((p) => p.y > 6.09 && p.y < 6.29);
    const floorBandMaxR = Math.max(...floorBand.map(radiusOf));
    assert.ok(Math.abs(floorBandMaxR - 0.842) < 0.004, `Loupe 玻璃环应达飞碟最宽半径 0.842 u，实测 ${floorBandMaxR.toFixed(4)}`);

    // D5: no glass end caps or geometry inside r<0.20 u. The Loupe band and upper
    // glazing are open-ended cylinders; the 0.22 u floor-ring hole clears the core.
    const glassMinR = Math.min(...vertices(glass).map(radiusOf));
    assert.ok(glassMinR > 0.20, `c06 玻璃在 r<0.20 u 不得有端盖/几何，实测最小半径 ${glassMinR.toFixed(4)} u`);
    const core = part(model, 'c02-central-elevator-core');
    const coreMaxR = Math.max(...vertices(core).map(radiusOf));
    assert.ok(
      glassMinR - coreMaxR > 0,
      `核心与 Loupe 玻璃最小径向净距应 >0，实测 ${((glassMinR - coreMaxR) * 25).toFixed(3)} m`,
    );
    const capAtFloor = vertices(glass).filter((p) => Math.abs(p.y - 6.096) < 0.002 && radiusOf(p) < 0.20);
    assert.equal(capAtFloor.length, 0, 'y=6.096 u 的 Loupe 楼面环孔 r<0.20 u 内不应有玻璃端盖');
    const capAtBandTop = vertices(glass).filter((p) => Math.abs(p.y - 6.28784) < 0.002 && radiusOf(p) < 0.20);
    assert.equal(capAtBandTop.length, 0, 'y=6.28784 u 的玻璃带顶盖应已删除');

    assert.equal(glass.userData.loupeGlassLayers, 10, '官方：The Loupe 旋转玻璃地板由 10 层玻璃组成');
    assert.equal(glass.userData.loupeRotationMinutes, 45, '官方：玻璃地板 45 分钟转一圈');
    assert.ok(Math.abs(Number(glass.userData.loupeAltitudeMetres) - 152.4) < 0.1, 'userData Loupe 标高应 152.4 m');
    assert.ok(
      Math.abs(Number(glass.userData.observationDeckAltitudeMetres) - 158.496) < 0.05,
      'userData 观景楼面标高应 158.496 m',
    );
  });
});

// ── 7. 2018 外倾无框玻璃围栏：48 × 7 ft → 半径 53.5 ft ────────────────────────
test('48 块 7×11 ft 无框玻璃围栏外倾 11°：336 ft 周长反推底环半径 53.5 ft（0.775 R）', () => {
  withModel((model) => {
    const barrier = part(model, 'c06-open-air-leaning-glass-barrier');
    const data = barrier.userData;
    assert.equal(data.panelCount, 48);
    assert.equal(data.panelWidthFt, 7);
    assert.equal(data.panelHeightFt, 11);
    assert.equal(data.leanDeg, 11);
    assert.equal(data.frameless, true, '官方：观景层玻璃围栏没有框架');

    const pts = vertices(barrier);
    const ys = [...new Set(pts.map((p) => Number(p.y.toFixed(4))))].sort((a, b) => a - b);
    assert.equal(ys.length, 2, '外倾围栏应是一圈直纹锥面，只有底、顶两个水平环');
    const bottom = pts.filter((p) => Math.abs(p.y - ys[0]) < 1e-3).map(radiusOf);
    const top = pts.filter((p) => Math.abs(p.y - ys[1]) < 1e-3).map(radiusOf);
    const rBottom = Math.max(...bottom);
    const rTop = Math.max(...top);
    const height = ys[1] - ys[0];
    assert.ok(Math.abs(toMetres(height) - 11 * 0.3048) < 0.05, `围栏高应为 11 ft（3.35 m），实测 ${toMetres(height).toFixed(2)} m`);
    assert.ok(
      Math.abs(toMetres(rBottom) - (48 * 7 * 0.3048) / (2 * Math.PI)) < 0.08,
      `48 块 7 ft 玻璃的圆周长反推半径应为 53.5 ft（16.3 m），实测 ${toMetres(rBottom).toFixed(2)} m`,
    );
    assert.ok(Math.abs(rBottom / 0.842 - 0.775) < 0.02, `围栏半径应约 0.775 R（旧模型 0.976 R 过宽），实测 ${(rBottom / 0.842).toFixed(3)} R`);
    const lean = (Math.atan2(rTop - rBottom, height) * 180) / Math.PI;
    assert.ok(Math.abs(lean - 11) < 0.3, `围栏应外倾 11°，实测 ${lean.toFixed(2)}°`);
    assert.equal(triangles(barrier), 96, '48 块单面开口玻璃围栏 = 48 × 2 = 96 个三角面，不应再加竖向框料');
  });
});

// ── 8. 24 张 Skyriser 玻璃长椅固定在交替面板上 ───────────────────────────────
test('24 张外倾 Skyriser 玻璃长椅固定在交替围栏面板上，环向每 15° 一张', () => {
  withModel((model) => {
    const benches = part(model, 'c06-skyriser-glass-benches');
    assert.equal(benches.userData.skyriserCount, 24, '官方：24 张倾斜 Skyriser 玻璃长椅');
    assert.equal(benches.userData.attachedToAlternatingPanels, true);
    assert.equal(triangles(benches), 24 * 12, '24 个椅盒 = 24 × 12 三角面');
    const centers = blockCentroids(benches, 12);
    assert.equal(centers.length, 24);
    const spacings = azimuthSpacings(centers);
    for (const d of spacings) {
      assert.ok(Math.abs(d - 15) < 0.1, `长椅应每 15° 一张（48 块围栏 / 2），实测间距 ${d.toFixed(2)}°`);
    }
    const radii = centers.map(radiusOf);
    assert.ok(Math.max(...radii) - Math.min(...radii) < 0.002, '24 张椅子应在同一半径圆上');
    assert.ok(radii[0] > 0.63 && radii[0] < 0.66, '长椅应贴着 0.652 u 的围栏底环内侧');
    const box = localBox(benches);
    assert.ok(box.min.y > 6.33 && box.max.y < 6.47, '长椅应位于 520 ft 观景层地板（158.496 m）高度');
  });
});

// ── 9. 飞碟腹部 48 根放射肋 / 收窄腹盘 ───────────────────────────────────────
test('飞碟腹部为 48 根放射状太阳光芒肋，腹盘外缘 0.90 R 明显窄于 42.1 m 檐口', () => {
  withModel((model) => {
    const ribs = part(model, 'c05-underbelly-sunburst-ribs');
    assert.equal(ribs.userData.underbellyRibCount, 48);
    assert.equal(ribs.userData.bellyDiameterRatio, 0.9);
    assert.equal(triangles(ribs), 48 * 5 * 12, '48 根 × 5 段肋条 = 2880 三角面');
    const centers = blockCentroids(ribs, 60);
    assert.equal(centers.length, 48);
    const spacings = azimuthSpacings(centers);
    for (const d of spacings) {
      assert.ok(Math.abs(d - 7.5) < 0.1, `48 根肋应每 7.5° 一根，实测 ${d.toFixed(2)}°`);
    }
    const rMax = Math.max(...vertices(ribs).map(radiusOf));
    assert.ok(rMax > 0.842 * 0.84 && rMax < 0.842 * 0.93, `腹肋外缘应约 0.90 R（旧模型 0.97 R），实测 ${(rMax / 0.842).toFixed(3)} R`);
    const box = localBox(ribs);
    assert.ok(box.max.y < 6.3 && box.min.y > 5.8, '放射肋应位于飞碟腹部（5.90–6.084 u）');
  });
});

// ── 10. 光环冠（不是全宽浅穹顶） ─────────────────────────────────────────────
test('白色屋顶有 0.80 R 平檐 + 0.48 R 上翻光环碗：顶部收至 0.23 R，不再是全宽浅穹顶', () => {
  withModel((model) => {
    const halo = part(model, 'c05-astronaut-white-halo-roof');
    const pts = vertices(halo);
    const ys = pts.map((p) => p.y);
    const yMin = Math.min(...ys);
    const yMax = Math.max(...ys);
    assert.ok(yMax - yMin > 0.16 && yMax - yMin < 0.21, `光环屋盖高差应约 0.188 u，实测 ${(yMax - yMin).toFixed(3)}`);
    assert.ok(Math.abs(Math.max(...pts.map(radiusOf)) - 0.842 * 0.8) < 0.008, '檐口半径应为 0.80 R（旧穹顶 0.76–1.01 R）');
    const topRing = pts.filter((p) => p.y > yMax - 0.005).map(radiusOf);
    const topR = Math.max(...topRing);
    assert.ok(topR > 0.17 && topR < 0.26, `屋盖最高处应只剩 0.23 R 的鼓室底座，实测 ${topR.toFixed(3)} u`);
    const lip = pts.filter((p) => p.y > yMin + 0.12 && p.y < yMin + 0.16).map(radiusOf);
    const lipR = Math.max(...lip);
    assert.ok(lipR > 0.37 && lipR < 0.43, `上翻光环碗外口径应约 0.48 R，实测 ${lipR.toFixed(3)} u`);
    assert.equal(halo.userData.currentPaint, 'Astronaut White');
  });
});

// ── 11. 光环上的玻璃鼓室与屋顶玻璃围栏 ───────────────────────────────────────
test('光环之上有 16 窗格深色玻璃鼓室、白色顶盖，以及 24 根立柱的屋顶玻璃围栏', () => {
  withModel((model) => {
    const drum = part(model, 'c06-top-house-glazed-drum');
    assert.equal(drum.userData.drumWindowCount, 16);
    const drumBox = localBox(drum);
    const drumDiameter = toMetres(drumBox.max.x - drumBox.min.x);
    assert.ok(drumDiameter > 9.0 && drumDiameter < 10.6, `鼓室直径应约 9.7 m（照片 10.1 m），实测 ${drumDiameter.toFixed(2)} m`);
    assert.ok(drumBox.min.y > 6.60 && drumBox.min.y < 6.75, '鼓室应坐在光环顶面');

    const rail = part(model, 'c06-rooftop-glass-railing');
    assert.equal(rail.userData.railingPostCount, 24);
    const rails = localBox(rail);
    assert.ok(rails.min.y >= drumBox.max.y - 0.005, '围栏应位于鼓室顶部以上（屋顶观景平台）');
    assert.ok(rails.max.y - rails.min.y > 0.03 && rails.max.y - rails.min.y < 0.08);
    assert.ok(rails.max.x - rails.min.x < drumBox.max.x - drumBox.min.x + 0.06, '围栏应贴着鼓室外圈，而不是外伸成一圈大栏杆');

    const trim = part(model, 'c07-crown-drum-mullions-and-rails');
    assert.ok(triangles(trim) > 300, '鼓室 16 根竖梃、围栏 24 根立柱和顶扶手都应有实体几何');
  });
});

// ── 12. 25 根避雷针 ──────────────────────────────────────────────────────────
test('屋顶外缘竖着 25 根带球头的小避雷针（照片里檐口上一圈白色小球）', () => {
  withModel((model) => {
    const rods = part(model, 'c07-lightning-rod-finials');
    assert.equal(rods.userData.lightningRodCount, 25);
    assert.equal(azimuthClusterCount(rods, 2), 25, '绕屋顶应恰好找到 25 个独立的角向簇');
    const box = localBox(rods);
    assert.ok(box.min.y > 6.45 && box.max.y < 6.60, '避雷针应立在光环屋顶外缘');
    const rMax = Math.max(...vertices(rods).map(radiusOf));
    assert.ok(rMax > 0.64 && rMax < 0.68, '避雷针环应在 0.78 R 的屋顶外缘');
  });
});

// ── 13. 尖塔、检修环与航空警示灯 ────────────────────────────────────────────
test('尖塔从鼓室顶部升起，3 道检修环，顶端红色航空警示灯在夜间被点亮', () => {
  withModel((model) => {
    const spire = part(model, 'c08-crown-antenna-spire');
    assert.equal(spire.userData.maintenanceGalleryCount, 3);
    assert.equal(spire.userData.antennaTipMetres, 184.4);
    const spireBox = localBox(spire);
    assert.ok(spireBox.min.y > localBox(part(model, 'c06-top-house-glazed-drum')).max.y, '尖塔应始于玻璃鼓室之上');
    assert.ok(spireBox.max.y > 7.3 && spireBox.max.y < 7.376, '尖塔主体应到达约 184 m');
    assert.ok(spireBox.max.y - spireBox.min.y > 0.4, '尖塔应有足够长度，而非鼓室上的小凸起');

    const beacon = part(model, 'c08-aviation-warning-beacon');
    const beaconBox = localBox(beacon);
    assert.ok(Math.abs(beaconBox.max.y - 7.376) < 0.004, '最高点应定格在 184.4 m');
    const material = standardMaterial(beacon);
    model.applyNightGlow(0);
    const day = material.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(day < 0.5, `白天警示灯应低发光，实测 ${day.toFixed(2)}`);
    assert.ok(material.emissiveIntensity > day * 3, '夜间警示灯应明显变亮');
    assert.equal(material.emissive.getHexString(), 'ff3b30', '航空警示灯应为红色');
    model.applyNightGlow(0);
  });
});

// ── 14. 涂装：2023 年 5 月回归 Astronaut White ──────────────────────────────
test('涂装按 2023-05 现状为 Astronaut White（照片里的 Galaxy Gold 是 60 周年的临时橙色），核心筒深色', () => {
  withModel((model) => {
    const halo = part(model, 'c05-astronaut-white-halo-roof');
    const legs = part(model, 'c03-paired-tripod-steel-legs');
    const shell = part(model, 'c05-top-house-saucer-shell');
    assert.equal(standardMaterial(halo).color.getHexString(), 'edeae2');
    assert.equal(standardMaterial(legs).color.getHexString(), 'edeae2');
    assert.equal(standardMaterial(shell).color.getHexString(), 'edeae2');
    assert.equal(halo.material, legs.material, '光环与腿应共用同一 Astronaut White 涂装材质');
    assert.equal(halo.userData.currentPaint, 'Astronaut White');
    assert.equal(shell.userData.whiteRoofSince, '2023-05');
    assert.equal(standardMaterial(part(model, 'c02-central-elevator-core')).color.getHexString(), '454d56');
    // 不能让屋顶回到 2022-23 的 Galaxy Gold 橙色
    const color = standardMaterial(halo).color;
    assert.ok(Math.abs(color.r - color.g) < 0.08 && Math.abs(color.g - color.b) < 0.08, '屋顶应为中性白，不应是 Galaxy Gold 橙色');
  });
});

// ── 15. 2000 年两层玻璃展馆 ─────────────────────────────────────────────────
test('2000 年两层玻璃展馆：外壁下宽上窄、内壁倒锥，整体 52.5 m 宽并完整包住三脚基座', () => {
  withModel((model) => {
    const glass = part(model, 'c01-pavilion-glazing');
    assert.equal(glass.userData.pavilionStoreyCount, 2);
    const pts = vertices(glass);
    const lower = pts.filter((p) => p.y < 0.2).map(radiusOf);
    const upper = pts.filter((p) => p.y > 0.38).map(radiusOf);
    const rLower = Math.max(...lower);
    const rUpper = Math.max(...upper);
    assert.ok(rLower > 1.0 && rLower < 1.1, `底层外壁半径应约 1.05 u（26 m），实测 ${rLower.toFixed(3)}`);
    assert.ok(rLower > rUpper + 0.05, `外壁应下宽上窄（外倾），实测 ${rLower.toFixed(3)} → ${rUpper.toFixed(3)}`);
    const inner = pts.filter((p) => p.y < 0.2 && radiusOf(p) < 0.8 && radiusOf(p) > 0.6);
    assert.ok(inner.length > 20, '展馆内壁应为倒锥（半径约 0.64–0.72 u）');
    const width = localBox(glass).getSize(new THREE.Vector3()).x;
    assert.ok(width > 2.0 && width < 2.2, `展馆直径应约 52.5 m（2.1 u），实测 ${toMetres(width).toFixed(1)} m`);
    const pavilion = part(model, 'c01-plaza-and-base-pavilion');
    assert.equal(pavilion.userData.pavilionStoreyCount, 2);
    assert.ok(localBox(pavilion).max.y > 0.49, '展馆屋顶应高于两层的玻璃墙');
  });
});

// ── 16. 螺旋坡道、屋顶斜拉杆与朝 +Z 的入口 ───────────────────────────────────
test('展馆内 1:22 螺旋坡道上升约 6 m、屋顶 24 根 1 in 斜拉杆，入口雨棚朝 +Z', () => {
  withModel((model) => {
    const ramp = part(model, 'c01-spiral-entry-ramp');
    const rampPts = vertices(ramp);
    const minR = Math.min(...rampPts.map(radiusOf));
    assert.ok(
      Math.abs(minR * 25 - 17.602) < 0.05,
      `坡道实际内缘半径应 17.602±0.05 m，实测 ${(minR * 25).toFixed(3)} m`,
    );
    const rampBox = localBox(ramp);
    const rise = rampBox.max.y - rampBox.min.y;
    assert.ok(rise > 0.2 && rise < 0.29, `坡道整体高差应约 0.25 u（6 m），实测 ${rise.toFixed(3)}`);
    assert.ok(rampBox.min.y > 0.09 && rampBox.max.y < 0.4, '坡道应位于展馆首层与二层之间');
    assert.ok(rampBox.max.x > 0.95 && rampBox.min.x < -0.95, '坡道应环绕包住三脚基座');

    // Real slope from the 72 segment centres: adjacent centroid rise vs chord.
    const rampGeometry = ramp.geometry;
    const rampIndex = rampGeometry.index;
    assert.ok(rampIndex, '坡道几何应为 indexed');
    const rampPos = rampGeometry.getAttribute('position');
    const centres: Vec[] = [];
    for (let k = 0; k + 12 * 3 <= rampIndex.count; k += 12 * 3) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let j = 0; j < 12 * 3; j++) {
        const vi = rampIndex.getX(k + j);
        x += rampPos.getX(vi);
        y += rampPos.getY(vi);
        z += rampPos.getZ(vi);
      }
      centres.push({ x: x / 36, y: y / 36, z: z / 36 });
    }
    assert.equal(centres.length, 72, '坡道应由 72 段组成');
    centres.sort((a, b) => a.y - b.y);
    const segmentRise = centres[1].y - centres[0].y;
    const segmentChord = Math.hypot(centres[1].x - centres[0].x, centres[1].z - centres[0].z);
    const slope = segmentChord / segmentRise;
    assert.ok(slope > 21.5 && slope < 22.5, `坡道真实段斜率应约 1:22，实测 1:${slope.toFixed(2)}`);
    const totalRiseM = segmentRise * 72 * 25;
    assert.ok(totalRiseM > 5.5 && totalRiseM < 6.5, `坡道一升程应约 6 m，实测 ${totalRiseM.toFixed(3)} m`);

    const rods = part(model, 'c01-pavilion-roof-diagonal-rods');
    const rodGeometry = rods.geometry;
    const rodIndex = rodGeometry.index;
    assert.ok(rodIndex, '屋顶斜拉杆几何应为 indexed');
    const rodPos = rodGeometry.getAttribute('position');
    const thicknesses: number[] = [];
    for (let k = 0; k + 12 * 3 <= rodIndex.count; k += 12 * 3) {
      const vs: Vec[] = [];
      for (let j = 0; j < 12 * 3; j++) {
        const vi = rodIndex.getX(k + j);
        vs.push({ x: rodPos.getX(vi), y: rodPos.getY(vi), z: rodPos.getZ(vi) });
      }
      let minDistance = Infinity;
      for (let a = 0; a < vs.length; a++) {
        for (let b = a + 1; b < vs.length; b++) {
          const d = Math.hypot(vs[a].x - vs[b].x, vs[a].y - vs[b].y, vs[a].z - vs[b].z);
          if (d > 1e-9 && d < minDistance) minDistance = d;
        }
      }
      thicknesses.push(minDistance * 25);
    }
    assert.equal(thicknesses.length, 24, '屋顶斜拉杆应为 24 根');
    for (const thickness of thicknesses) {
      assert.ok(
        Math.abs(thickness - 0.0254) < 0.002,
        `屋顶斜拉杆截面最小边应为 1 in=0.0254 m，实测 ${thickness.toFixed(4)} m`,
      );
    }
    const rodBox = localBox(rods);
    assert.ok(rodBox.min.y > 0.47 && rodBox.max.y < 0.53, '斜拉杆应贴在展馆玻璃屋顶面内');

    const canopy = part(model, 'c01-entrance-canopy');
    const canopyBox = localBox(canopy);
    assert.ok(canopyBox.max.z > 1.25 && canopyBox.min.z > 0.95, '入口雨棚应朝 +Z 伸出外壁');
    assert.ok(canopyBox.max.y > 0.35 && canopyBox.max.y < 0.45, '雨棚应是首层的低挑檐');
  });
});

// ── 17. 72 根地脚锚栓 ───────────────────────────────────────────────────────
test('三组腿脚共 72 根 4 in. 地脚锚栓（1962 年记录），均布在基座足部', () => {
  withModel((model) => {
    const bolts = part(model, 'c04-leg-anchor-bolts');
    assert.equal(bolts.userData.anchorBoltCount, 72);
    assert.equal(triangles(bolts), 72 * 24, '72 根 6 边形锚栓 = 72 × 24 三角面');
    const centroids = blockCentroids(bolts, 24);
    assert.equal(centroids.length, 72, '应按几何顺序真实存在 72 根独立锚栓');
    const radii = centroids.map(radiusOf);
    assert.ok(Math.min(...radii) > 0.5 && Math.max(...radii) < 0.8, '锚栓应在三组腿脚的基座范围内');
    const ys = centroids.map((p) => p.y);
    assert.ok(Math.min(...ys) > 0.07 && Math.max(...ys) < 0.13, '锚栓应位于展馆内的基础顶面');
    // 按方位分成 3 组，与三对腿的朝向一致
    const angles = centroids
      .map((p) => ((Math.atan2(p.z, p.x) * 180) / Math.PI + 360) % 360)
      .sort((a, b) => a - b);
    let groupGaps = 0;
    for (let i = 0; i < angles.length; i++) {
      const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + 360;
      if (next - angles[i] > 20) groupGaps++;
    }
    assert.equal(groupGaps, 3, '72 根锚栓应分属相隔 120° 的 3 组腿脚');

    // A06: 4 in. diameter = 0.1016 m. The old model drew 2 x 0.010 u = 0.5 m.
    // Measure every 6-sided cylinder block (24 triangles): the maximum XZ distance
    // between any two referenced vertices is the circum-diameter (2 x radius).
    // (CylinderGeometry duplicates ring/cap vertices, so vertex averaging would bias.)
    const geometry = bolts.geometry;
    const index = geometry.index;
    assert.ok(index, '锚栓几何应为 indexed');
    const pos = geometry.getAttribute('position');
    const diameters: number[] = [];
    for (let k = 0; k + 24 * 3 <= index.count; k += 24 * 3) {
      const vs: Vec[] = [];
      for (let j = 0; j < 24 * 3; j++) {
        const vi = index.getX(k + j);
        vs.push({ x: pos.getX(vi), y: pos.getY(vi), z: pos.getZ(vi) });
      }
      let maxD = 0;
      for (const a of vs) {
        for (const b of vs) {
          const d = Math.hypot(a.x - b.x, a.z - b.z);
          if (d > maxD) maxD = d;
        }
      }
      diameters.push(maxD * 25);
    }
    assert.equal(diameters.length, 72, '应按 24 面/根分出 72 根锚栓');
    for (const diameter of diameters) {
      assert.ok(
        Math.abs(diameter - 0.1016) < 0.005,
        `地脚锚栓直径应为 4 in（0.1016 m），实测 ${diameter.toFixed(4)} m`,
      );
    }
  });
});
