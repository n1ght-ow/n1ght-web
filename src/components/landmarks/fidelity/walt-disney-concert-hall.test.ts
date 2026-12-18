import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 华特迪士尼音乐厅（walt-disney-concert-hall）现实细节回归测试（2026-12-18 现实建筑细节专项）
 *
 * 依据（详见 artifacts/landmarks/local/fidelity-20261218/walt-disney-concert-hall/audit.md）：
 * - LA Phil《About Walt Disney Concert Hall》：2003 年落成、2,265 座、3.6 英亩园区、
 *   12,500 片不锈钢面板（首尾相接 49 英里）、133,000 ft² 花旗松声学内衬、50 轮方案、30,000 张图；
 * - LA Phil 官方新闻稿 / fact sheet（经检索索引核对）：2,265 座 360° 葡萄园式观众席、
 *   礼堂四角 8 扇 30 × 30 ft 可调光天窗、30 ft 高的“和服窗”、主厅 133,000 ft² 花旗松；
 * - LA Phil《10 Things You Didn’t Know…》：面板逐片定制、VHB 双面胶隐藏固定、
 *   Founders Room 与 Children’s Amphitheatre 原为高抛光不锈钢（2005 年因眩光打磨）、
 *   Blue Ribbon Garden 近 1 英亩、“A Rose for Lilly” 用 200 余件 Bedford/皇家蓝代尔夫特瓷瓶碎片拼成；
 * - LA Phil 官方图库 / Wikimedia Commons 实景（本审计目录 references/）：
 *   主帆水平板缝按约 1.2 m 一层、每层竖缝错开（砖砌式错缝）；街角大台阶为几十级低踢面石阶，
 *   两侧低石墙 + 多道细不锈钢扶手；倾斜玻璃门厅带外露斜撑；风帆间有一道竖向玻璃裂槽；
 *   屋面有若干矩形天窗；所谓“Founders Room 镜面花瓣”是抛光钢鼓形体 + 花瓣状壳叶。
 * - 面板模数 121 × 304 cm 取自公开论文（Dergipark, Walt Disney Konser Binasi）与
 *   Permasteelisa 项目页（6,000+ 曲面不锈钢面板，angel-hair 哑光面）。
 * 1 个世界单位 = 10 米（UNIT = 0.1）。
 */

const PREFIX = 'walt-disney-concert-hall:';
const UNIT = 0.1; // 10 m = 1 u

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('walt-disney-concert-hall');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object, `缺少构件 ${PREFIX}${suffix}`);
  assert.ok(object instanceof THREE.Mesh, `${suffix} 应为 Mesh`);
  return object;
}

function triangles(mesh: THREE.Mesh): number {
  const g = mesh.geometry;
  return (g.index ? g.index.count : g.getAttribute('position').count) / 3;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function material(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const mat = mesh.material;
  assert.ok(mat instanceof THREE.MeshStandardMaterial, `${mesh.name} 应为标准 PBR 材质`);
  return mat;
}

/** 以 255 为基准的通道差，判断材质是否接近中性银灰。 */
function channelSpread(color: THREE.Color): number {
  return Math.max(color.r, color.g, color.b) - Math.min(color.r, color.g, color.b);
}

test('整体轮廓：总高约 42.7 m（140 ft），落于邦克山文脉广场基座', () => {
  withModel((model) => {
    const full = bounds(model.root);
    const size = full.getSize(new THREE.Vector3());
    assert.ok(
      Math.abs(size.y / UNIT - 42.7) <= 0.4,
      `总高应约 42.7 m，实测 ${(size.y / UNIT).toFixed(2)} m`,
    );
    assert.ok(size.y / UNIT > 42.4 && size.y / UNIT < 43.1);
    assert.ok(Math.abs(full.min.y) < 0.002, '主体应直接落在广场基座顶面（不悬空、不沉入地下）');
    assert.ok(size.x / UNIT > 70 && size.z / UNIT > 60, '场地基座应覆盖约 78 × 64 m 的一个街区');
    const plinth = part(model, 'c01-bunker-hill-plaza-base');
    assert.ok(Math.abs(bounds(plinth).max.y - 0.14) < 0.01, '广场基座高约 1.4 m');
  });
});

test('九片双曲风帆分三层围合：格兰德大道 3、侧后 4、上部声学冠 2，主帆是全场最高点', () => {
  withModel((model) => {
    const front = part(model, 'c05-grand-ave-billowing-sails');
    const side = part(model, 'c06-perimeter-flank-and-rear-sails');
    const crown = part(model, 'c07-upper-acoustic-crown-sails');
    assert.equal(front.userData.sailCount, 3);
    assert.equal(side.userData.sailCount, 4);
    assert.equal(crown.userData.sailCount, 2);
    assert.equal(
      front.userData.sailCount + side.userData.sailCount + crown.userData.sailCount,
      9,
      '模型应有 3 + 4 + 2 = 9 片独立风帆壳体',
    );
    const fullTop = bounds(model.root).max.y;
    assert.ok(Math.abs(bounds(front).max.y - fullTop) < 0.04, '最高点应来自格兰德大道主帆（42.7 m 峰顶）');
    assert.ok(bounds(front).max.z > 2.5, '主帆应鼓向 +Z 的格兰德大道一侧');
    assert.ok(bounds(side).min.z < -2.6, '侧后风帆应包到建筑背面（北侧/第二街）');
    assert.ok(bounds(crown).max.y > 4.0, '上部声学冠应叠到 40 m 以上');
  });
});

test('风帆面板采用约 3.04 × 1.21 m 的实尺模数：主帆 27 层 × 9 列', () => {
  withModel((model) => {
    const seams = part(model, 'c06-sail-standing-seam-ribs');
    const module = seams.userData.panelModuleMetres as { width: number; height: number };
    assert.ok(Math.abs(module.width - 3.04) < 0.02, '面板宽应约 304 cm');
    assert.ok(Math.abs(module.height - 1.21) < 0.02, '面板高应约 121 cm');
    assert.ok(Math.abs(module.width / module.height - 3.04 / 1.21) < 0.03, '面板长宽比约 2.5 : 1');

    const rows = seams.userData.panelRowsPerSail as number[];
    const cols = seams.userData.panelColumnsPerSail as number[];
    assert.equal(rows.length, 9);
    assert.equal(cols.length, 9);
    // 主帆高 3.32 u = 33.2 m，33.2 / 1.21 = 27.4 → 27 层；宽 2.85 u = 28.5 m，28.5 / 3.04 = 9.4 → 9 列。
    assert.equal(rows[0], Math.round((3.32 * 10) / 1.21));
    assert.equal(rows[0], 27);
    assert.equal(cols[0], Math.round((2.85 * 10) / 3.04));
    assert.equal(cols[0], 9);
    assert.ok(rows.every((n) => n >= 12), '每片风帆均应有 ≥12 层真实模数板缝（旧模型只有 5 道）');
    assert.ok(cols.every((n) => n >= 8));
    assert.ok(seams.userData.horizontalJointSegments >= 1800, '曲线横缝应有足够的折线采样');
    assert.ok(triangles(seams) > 40000, '细节面板缝几何应确实存在，而不是仅有 metadata');
  });
});

test('竖向板缝逐层错开半块，而非贯通全高的立筋', () => {
  withModel((model) => {
    const seams = part(model, 'c06-sail-standing-seam-ribs');
    assert.equal(seams.userData.staggeredVerticalJoints, true);
    assert.equal(seams.userData.verticalJointStaggerFraction, 0.5);
    const rows = seams.userData.panelRowsPerSail as number[];
    const cols = seams.userData.panelColumnsPerSail as number[];
    let expected = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const c = cols[i];
      // 偶数层为对齐层，有 c-1 条内缝；奇数层错开半块后有 c 条竖缝。
      expected += Math.ceil(r / 2) * (c - 1) + Math.floor(r / 2) * c;
    }
    assert.equal(seams.userData.verticalJointSegments, expected);
    assert.ok(seams.userData.verticalJointSegments >= 1200, '错缝竖条总数应 ≥1200 段');
    assert.ok(
      seams.userData.verticalJointSegments < seams.userData.horizontalJointSegments,
      '每条竖缝只在单层高度内（远短于贯通全高的旧立筋）',
    );
  });
});

test('316 不锈钢的双重饰面：主体哑光拉丝，Founders Room 与声学冠高抛光', () => {
  withModel((model) => {
    const front = material(part(model, 'c05-grand-ave-billowing-sails'));
    const crown = material(part(model, 'c07-upper-acoustic-crown-sails'));
    const founders = material(part(model, 'c08-founders-room-polished-crown'));

    assert.equal(front.userData.pbrSurface, 'brushedMetal');
    assert.ok(front.metalness >= 0.6, '主体应为金属反射面');
    assert.ok(front.roughness >= 0.3 && front.roughness <= 0.55, '主体应为哑光拉丝（银灰、低眩光）');
    assert.ok(channelSpread(front.color) < 0.12, '主体不锈钢应为中性银灰色');
    assert.ok(crown.roughness <= 0.2 && crown.metalness >= 0.85, '声学冠应为高抛光镜面钢');
    assert.ok(founders.roughness <= 0.2 && founders.metalness >= 0.9);
    assert.ok(front.roughness > crown.roughness + 0.15, '哑光主体与镜面冠部应有明显的粗糙度反差');
    assert.equal(founders.userData.pbrSurface, 'brushedMetal');
  });
});

test('街角大台阶为 44 级低踢面石阶：约 18.6 cm 踢面、27.7 cm 踏面、总抬升 8.2 m', () => {
  withModel((model) => {
    const stair = part(model, 'c02-grand-ave-corner-staircase');
    const ud = stair.userData;
    assert.equal(ud.stepCount, 44);
    assert.ok(ud.riserHeightMetres >= 0.15 && ud.riserHeightMetres <= 0.2, '真实室外阶踢面应约 15–20 cm');
    assert.ok(ud.treadDepthMetres >= 0.24 && ud.treadDepthMetres <= 0.35, '踏面应约 24–35 cm');
    assert.ok(Math.abs(ud.riserHeightMetres - 8.2 / 44) < 0.001);
    assert.ok(Math.abs(ud.stepCount * ud.riserHeightMetres - ud.totalRiseMetres) < 0.01);
    assert.ok(Math.abs(ud.totalRiseMetres - 8.2) < 0.05, '从人行道到台地的总抬升应约 8.2 m');
    const podiumTop = bounds(part(model, 'c02-spanish-limestone-podium')).max.y;
    assert.ok(Math.abs(podiumTop / UNIT - (ud.totalRiseMetres + 0.4)) < 0.05, '台阶顶端应接上石灰岩台地');
    const stairBox = bounds(stair);
    assert.ok(stairBox.min.y > -0.01, '石阶不得沉到广场地面以下');
    assert.ok(stairBox.max.y > 0.9 && stairBox.max.y < 1.15, '低石护墙顶端不应再出现旧模型那对高耸斜翼');
    assert.ok(triangles(stair) > 500, '44 级台阶应为真实几何');
  });
});

test('街角台阶有三道不锈钢扶手、27 根细立柱与两道低石灰岩护墙', () => {
  withModel((model) => {
    const rails = part(model, 'c02-stair-handrails-and-marquee');
    assert.equal(rails.userData.handrailCount, 3, '两条边扶手 + 中央分隔扶手');
    assert.equal(rails.userData.handrailPostCount, 27);
    assert.equal(rails.userData.handrailPostCount, rails.userData.handrailCount * 9);
    const mat = material(rails);
    assert.equal(mat.userData.pbrSurface, 'brushedMetal');
    assert.ok(mat.metalness >= 0.85 && mat.roughness <= 0.2, '扶手应为亮拉丝不锈钢');
    const box = bounds(rails);
    assert.ok(box.max.z - box.min.z > 1.2, '三道扶手应顺着约 12 m 的斜向梯段延伸');
    assert.ok(box.max.y > 1.24, '雨篷应悬挑在入口上方');
    const stair = part(model, 'c02-grand-ave-corner-staircase');
    const sb = bounds(stair);
    assert.ok(box.min.y >= sb.min.y - 0.01 && box.max.y <= sb.max.y + 0.35);
  });
});

test('倾斜玻璃门厅有外露 X 形钢斜撑（两道正立面 + 两道第一街立面）', () => {
  withModel((model) => {
    const truss = part(model, 'c04-lobby-diagonal-steel-truss');
    assert.equal(truss.userData.diagonalBraceCount, 4);
    assert.equal(triangles(truss), 48, '四根斜撑 × 12 三角面');
    const mat = material(truss);
    assert.equal(mat.userData.pbrSurface, 'wroughtIron');
    assert.ok(mat.metalness > 0.5 && mat.roughness < 0.6);
    const glassBox = bounds(part(model, 'c04-canted-glass-lobby-atrium'));
    const overlap = bounds(truss).clone().intersect(glassBox);
    assert.ok(!overlap.isEmpty(), '斜撑应贴在玻璃幕墙平面内');
    const mullions = part(model, 'c04-lobby-steel-mullions');
    assert.equal(mullions.userData.mullionBarCount, 30);
    assert.equal(triangles(mullions), 30 * 12, '30 根钢框横竖梃');
  });
});

test('格兰德大道风帆上有 18.9 m 高的竖向玻璃裂槽，带 5 道横梃与中竖梃', () => {
  withModel((model) => {
    const slot = part(model, 'c04-foyer-vertical-glass-slot');
    assert.equal(slot.userData.slotKind, 'vertical-sail-crack');
    assert.equal(slot.userData.transomCount, 5);
    const sb = bounds(slot);
    const heightM = (sb.max.y - sb.min.y) / UNIT;
    assert.ok(heightM > 15 && heightM < 22, `竖向玻璃槽应约 19 m 高，实测 ${heightM.toFixed(1)} m`);
    assert.ok(sb.max.x - sb.min.x < 0.8, '玻璃槽应是一条窄缝，不是整面玻璃墙');
    assert.ok(sb.min.y > 1.2 && sb.min.y < 1.3, '裂槽应从门厅玻璃上方接续升起');
    assert.ok(sb.max.y > 3.0, '裂槽应一直升到约 30 m 高的风帆之间');
    assert.equal(material(slot).userData.pbrSurface, 'architecturalGlass');
    const frames = part(model, 'c04-foyer-slot-mullions');
    assert.equal(frames.userData.transomCount, 5);
    assert.ok(triangles(frames) >= 10 * 12);
  });
});

test('礼堂屋面四角共设 8 扇 30 × 30 ft 天窗，每角两扇', () => {
  withModel((model) => {
    const skylights = part(model, 'c09-auditorium-roof-skylights');
    assert.equal(skylights.userData.skylightCount, 8);
    assert.equal(skylights.userData.cornerClusterCount, 4);
    assert.equal(skylights.userData.skylightNominalFeet, 30);
    const centres = skylights.userData.skylightCentres as Array<[number, number]>;
    assert.equal(centres.length, 8);
    const perCorner = new Map<string, number>();
    for (const [x, z] of centres) {
      const key = `${x >= -0.1 ? 'E' : 'W'}-${z >= -0.35 ? 'S' : 'N'}`;
      perCorner.set(key, (perCorner.get(key) ?? 0) + 1);
    }
    assert.equal(perCorner.size, 4, '天窗应分布在屋面四个角区');
    for (const count of perCorner.values()) assert.equal(count, 2, '每个角区应有 2 扇天窗');
    assert.equal(material(skylights).userData.pbrSurface, 'architecturalGlass');
    const sb = bounds(skylights);
    assert.ok(sb.min.y > 3.78 && sb.max.y < 3.9, '天窗应嵌在礼堂屋面（约 38 m）上');
    assert.equal(triangles(skylights), 8 * 12);
    const frames = part(model, 'c09-auditorium-roof-skylight-frames');
    assert.equal(triangles(frames), 8 * 12);
    assert.ok(bounds(frames).max.y <= sb.max.y + 0.01);
  });
});

test('礼堂屋顶有细不锈钢女儿墙压顶，完整围住八扇天窗所在屋面', () => {
  withModel((model) => {
    const parapet = part(model, 'c09-auditorium-roof-parapet');
    assert.equal(triangles(parapet), 48, '四边各一条压顶');
    assert.equal(material(parapet).userData.pbrSurface, 'brushedMetal');
    const pb = bounds(parapet);
    assert.ok(pb.min.y > 3.8 && pb.max.y < 3.9, '女儿墙坐在礼堂屋面檐口');
    assert.ok(pb.max.x - pb.min.x > 2.8 && pb.max.z - pb.min.z > 2.4);
    const skyBox = bounds(part(model, 'c09-auditorium-roof-skylights'));
    assert.ok(pb.min.x <= skyBox.min.x && pb.max.x >= skyBox.max.x, '压顶应包住东西两侧天窗');
    assert.ok(pb.min.z <= skyBox.min.z && pb.max.z >= skyBox.max.z, '压顶应包住南北两侧天窗');
  });
});

test('“A Rose for Lilly”：三层 24 片蓝白代尔夫特瓷花瓣，致敬 200 余件碎瓷瓶', () => {
  withModel((model) => {
    const fountain = part(model, 'c02-lillian-disney-rose-fountain');
    const blue = part(model, 'c02-lillian-disney-rose-fountain-blue-petals');
    assert.equal(fountain.userData.petalCount, 24);
    assert.deepEqual(fountain.userData.petalRingCounts, [10, 8, 6]);
    assert.ok(fountain.userData.delftVaseCount >= 200, '官方称用 200 余件皇家蓝代尔夫特瓷瓶碎片');
    assert.equal(fountain.userData.mosaicPorcelain, 'Royal Blue Delft blue-and-white');
    const whiteMat = material(fountain);
    const blueMat = material(blue);
    assert.equal(whiteMat.userData.pbrSurface, 'glazedCeramic');
    assert.equal(blueMat.userData.pbrSurface, 'glazedCeramic');
    assert.ok(whiteMat.roughness <= 0.35 && blueMat.roughness <= 0.35, '瓷片应上釉、低粗糙度');
    assert.ok(blueMat.color.b > blueMat.color.r * 1.3, '内层花瓣应为代尔夫特蓝');
    assert.ok(whiteMat.color.r > 0.85 && whiteMat.color.g > 0.85 && whiteMat.color.b > 0.85, '外层应为白瓷');
    assert.equal(whiteMat.side, THREE.DoubleSide);
    assert.equal(blueMat.side, THREE.DoubleSide);
    assert.ok(triangles(fountain) + triangles(blue) > 2000, '24 片曲面瓷瓣应为实际曲面几何');
    assert.ok(bounds(fountain).max.x - bounds(fountain).min.x > 0.7, '喷泉直径应约 8 m');
    assert.ok(Math.abs(bounds(fountain).min.y - 0.78) < 0.02, '喷泉应坐在 0.78 u 的花园台地上');
  });
});

test('蓝丝带花园：五株乔木（十团树冠）沿西侧种植台列植', () => {
  withModel((model) => {
    const canopies = part(model, 'c02-blue-ribbon-garden-trees');
    const trunks = part(model, 'c02-blue-ribbon-garden-tree-trunks');
    assert.equal(canopies.userData.treeCount, 5);
    assert.equal(trunks.userData.treeCount, 5);
    assert.equal(triangles(canopies), 800, '5 株 × 两团二十面体树冠（每团 80 面）');
    assert.equal(triangles(trunks), 120, '5 根六棱细树干');
    const canopyMat = material(canopies);
    const trunkMat = material(trunks);
    assert.equal(canopyMat.userData.pbrSurface, 'plaster');
    assert.equal(trunkMat.userData.pbrSurface, 'timber');
    assert.ok(canopyMat.color.g > canopyMat.color.r, '树冠应为叶绿色');
    assert.ok(trunkMat.color.r > trunkMat.color.g && trunkMat.color.g > trunkMat.color.b, '树干应为暖木褐');
    const bed = bounds(part(model, 'c02-blue-ribbon-garden-beds'));
    const treeBox = bounds(canopies);
    assert.ok(treeBox.min.y > bed.max.y, '树冠应长在种植台顶面以上');
    const trunkBox = bounds(trunks);
    assert.ok(Math.abs(trunkBox.min.y - bed.max.y) < 0.02, '树干根部应落在种植台面');
    assert.ok(Math.abs((treeBox.min.x + treeBox.max.x) / 2 - (bed.min.x + bed.max.x) / 2) < 0.2);
    assert.ok(treeBox.max.z - treeBox.min.z > 2.0, '五株应沿 27.5 m 长的西侧种植带展开');
  });
});

test('Founders Room 镜面莲花冠：8 片抛光钢叶围绕 24 面椭圆壳体', () => {
  withModel((model) => {
    const dome = part(model, 'c08-founders-room-polished-crown');
    const leaves = part(model, 'c08-founders-room-lotus-leaves');
    assert.equal(leaves.userData.petalCount, 8);
    assert.equal(triangles(leaves), 8 * 60);
    const leafMat = material(leaves);
    assert.equal(leafMat.userData.pbrSurface, 'brushedMetal');
    assert.ok(leafMat.metalness >= 0.9 && leafMat.roughness <= 0.2, '叶片应与 Founders Room 同为镜面钢');
    assert.equal(leafMat.side, THREE.DoubleSide);
    const dm = material(dome);
    assert.ok(dm.metalness >= 0.9 && dm.roughness <= 0.2);
    const domeBox = bounds(dome);
    assert.ok(domeBox.max.y > 4.1, '银色穹冠是 42 m 屋顶上的高光制高点');
    const centre = domeBox.getCenter(new THREE.Vector3());
    assert.ok(centre.x > 1 && centre.z < 0, 'Founders Room 应位于东北肩部（+X / -Z）');
    const leavesBox = bounds(leaves);
    assert.ok(leavesBox.min.y > 2.8 && leavesBox.max.y < 3.5, '八片钢叶应围绕穹冠基部一圈');
    assert.ok(Math.abs((leavesBox.min.x + leavesBox.max.x) / 2 - centre.x) < 0.05);
  });
});

test('倾斜玻璃幕墙有 30 格钢框，玻璃背后是 3 根花旗松“树柱”', () => {
  withModel((model) => {
    const glazing = part(model, 'c04-canted-glass-lobby-atrium');
    const bays = glazing.userData.glazingBays as {
      frontVerticalMullions: number;
      frontTransoms: number;
      firstStreetVerticalMullions: number;
      firstStreetTransoms: number;
      bpHallMullions: number;
    };
    assert.equal(bays.frontVerticalMullions, 9);
    assert.equal(bays.frontTransoms, 3);
    assert.equal(bays.firstStreetVerticalMullions, 7);
    assert.equal(bays.firstStreetTransoms, 4);
    assert.equal(bays.bpHallMullions, 7);
    const totalBays =
      bays.frontVerticalMullions +
      bays.frontTransoms +
      bays.firstStreetVerticalMullions +
      bays.firstStreetTransoms +
      bays.bpHallMullions;
    assert.equal(totalBays, 30);
    assert.equal(material(glazing).userData.pbrSurface, 'architecturalGlass');

    const columns = part(model, 'c03-douglas-fir-lobby-columns');
    assert.equal(columns.userData.treeColumnCount, 3);
    assert.equal(triangles(columns), 3 * 48, '三根 12 边花旗松树柱（各 48 面）');
    const fir = material(columns);
    assert.equal(fir.userData.pbrSurface, 'timber');
    assert.ok(fir.color.r > fir.color.g && fir.color.g > fir.color.b, '花旗松应呈暖木色');
    assert.ok(bounds(columns).min.y < 0.6 && bounds(columns).max.y > 2.0, '树柱应贯穿室内两层门厅');
  });
});

test('暖色西班牙石灰岩台地为三层退台，五条水平砌石线脚与台阶同高相接', () => {
  withModel((model) => {
    const podium = part(model, 'c02-spanish-limestone-podium');
    const courses = part(model, 'c02-limestone-ashlar-courses');
    assert.equal(triangles(podium), 3 * 12, '三层体量退台');
    assert.equal(triangles(courses), 5 * 12, '三条腰线 + 两道压顶');
    const pm = material(podium);
    assert.equal(pm.userData.pbrSurface, 'sandstone');
    assert.ok(pm.roughness >= 0.6, '石灰岩应为哑光石面');
    assert.ok(pm.color.r > pm.color.g && pm.color.g > pm.color.b, '西班牙石灰岩应呈暖米色');
    const podiumTop = bounds(podium).max.y;
    assert.ok(Math.abs(podiumTop - 0.86) < 0.01);
    assert.ok(Math.abs(bounds(courses).max.y - podiumTop) < 0.02);
    assert.ok(bounds(podium).max.x - bounds(podium).min.x > 6.0);
    assert.ok(bounds(podium).min.y <= 0.14 + 0.01, '台地应从广场基座上升起');
  });
});

test('玻璃门厅在夜景模式透出暖光，而不锈钢风帆保持不发光', () => {
  withModel((model) => {
    const glass = material(part(model, 'c04-canted-glass-lobby-atrium'));
    const slot = material(part(model, 'c04-foyer-vertical-glass-slot'));
    const steel = material(part(model, 'c05-grand-ave-billowing-sails'));
    assert.equal(glass, slot, '竖向玻璃裂槽应与门厅共用同一片夜光玻璃材质');
    model.applyNightGlow(1);
    assert.ok(glass.emissiveIntensity > 0.8, '夜景下玻璃应发出 1.05 级暖光');
    assert.ok(glass.emissive.r > glass.emissive.b, '灯光应为暖金色（ffd28a）');
    model.applyNightGlow(0);
    assert.ok(glass.emissiveIntensity < 0.1, '日景下玻璃只保留很弱的底光');
    assert.equal(steel.emissive.getHex(), 0, '哑光不锈钢风帆不做夜间自发光');
  });
});
