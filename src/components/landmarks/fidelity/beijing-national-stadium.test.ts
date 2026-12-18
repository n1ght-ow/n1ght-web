import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 现实细节依据：
 * - Herzog & de Meuron, 226 National Stadium: 24 trussed columns, 开口周边桁架环。
 * - Arup / New Civil Engineer, “Beijing Dream” (2008-02-13): 24 trussed columns → 12 portal
 *   frames；椭圆开口由 10 m 深的钢桁架环框住；最外层箱形钢构 1.2 m × 1.2 m。
 * - 北京市住建委《国家体育场》验收证书：檐高 40.01–66.87 m，最高 69.21 m，南北 333 m、
 *   东西 280–298 m，屋顶开口 182.393 × 124.103 m（模型中采用常引用的 185 × 127 m）。
 * - 国家体育场官网（n-s.cn）：9 条 400 m 分道（道宽 1.22 m），场地 195 × 126 m，内圈 400 m；
 *   105 × 68 m 标准足球场，草坪 110 × 72 m。
 * - 仓库实景照片：local/cn-modern/birdsnest-front.jpg、birdsnest-close.jpg —— 浅灰涂装箱形
 *   主次钢构编织、红色看台碗分带夹浅灰平台、罗马式入口、开口环桁架与浅灰半透 ETFE 屋面。
 */
const UNIT = 0.024; // 模型与官方尺寸的共同换算：333 m → 7.992 u
const PLINTH_H = 0.14;
const RX_OCULUS = (185 / 2) * UNIT;
const RZ_OCULUS = (127 / 2) * UNIT;
const PREFIX = 'beijing-national-stadium:';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('beijing-national-stadium');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + name);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function sizeOf(object: THREE.Object3D) {
  return bounds(object).getSize(new THREE.Vector3());
}

function positions(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position');
}

function triangleCount(mesh: THREE.Mesh) {
  const index = mesh.geometry.index;
  return index ? index.count / 3 : mesh.geometry.getAttribute('position').count / 3;
}

function linearLuminance(color: THREE.Color) {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

/** 取长轴 +X 端（theta≈0）的壁带顶点，用于检查各带在同一角度首尾相接。 */
function troughRange(mesh: THREE.Mesh) {
  const p = positions(mesh);
  let yMin = Infinity;
  let yMax = -Infinity;
  let count = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (x > 1 && Math.abs(z) < 0.16) {
      yMin = Math.min(yMin, y);
      yMax = Math.max(yMax, y);
      count++;
    }
  }
  assert.ok(count > 0, `${mesh.name} 在长轴端没有顶点`);
  return { yMin, yMax };
}

test('椭圆平面按 333 × 296 m 建造，长轴约为短轴的 1.125 倍而不是正圆', () => {
  withModel((model) => {
    const trusses = named(model, 'c05-primary-portal-truss-arches');
    const size = sizeOf(trusses);
    assert.ok(Math.abs(size.x - 333 * UNIT) < 0.08, `长轴 ${size.x.toFixed(3)} 应约 7.992 u`);
    assert.ok(Math.abs(size.z - 296 * UNIT) < 0.08, `短轴 ${size.z.toFixed(3)} 应约 7.104 u`);
    assert.ok(Math.abs(size.x / size.z - 333 / 296) < 0.003, '平面长宽比应保持 333:296');
    const b = bounds(trusses);
    assert.ok(Math.abs(b.min.x + b.max.x) < 0.01 && Math.abs(b.min.z + b.max.z) < 0.01, '椭圆应居中');
    assert.ok(size.x > size.z + 0.7, '应为椭圆而非圆');
  });
});

test('马鞍屋脊方向正确：高肩在短轴端（±Z）、低谷在长轴端（±X），高差与 69.2／42.8 m 口径一致', () => {
  withModel((model) => {
    const rim = named(model, 'c07-oculus-and-saddle-ring-chords');
    const p = positions(rim);
    let lo = Infinity;
    let hi = -Infinity;
    let loPoint: [number, number, number] = [0, 0, 0];
    let hiPoint: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const r = Math.hypot(x / RX_OCULUS, z / RZ_OCULUS);
      if (r < 0.97 || r > 1.04 || y < 0.9) continue; // 只取开口顶环
      if (y < lo) {
        lo = y;
        loPoint = [x, y, z];
      }
      if (y > hi) {
        hi = y;
        hiPoint = [x, y, z];
      }
    }
    assert.ok(Number.isFinite(lo) && Number.isFinite(hi), '未采到开口顶环顶点');
    assert.ok(loPoint[0] > 2.0, '最低点应位于长轴端（X 向）');
    assert.ok(hiPoint[2] > 1.3, '最高点应位于短轴端（Z 向）');
    const saddleM = (hi - lo) / UNIT;
    assert.ok(saddleM > 24 && saddleM < 31, `顶环高差 ${saddleM.toFixed(1)} m 应接近 69.2−42.8=26.4 m`);
    const topY = bounds(model.root).max.y;
    assert.ok(
      Math.abs((topY - PLINTH_H) / UNIT - 69.2) < 2.5,
      `自台基面最高点应约 69.2 m，测得 ${((topY - PLINTH_H) / UNIT).toFixed(1)} m（含杆件厚度）`,
    );
  });
});

test('24 榀主门式桁架环向编织：数量、分段与主弦围合范围符合 HdM／Arup 资料', () => {
  withModel((model) => {
    const primary = named(model, 'c05-primary-portal-truss-arches');
    assert.equal(primary.userData.primaryTrussCount, 24);
    assert.equal(primary.userData.archSteps, 14);
    const size = sizeOf(primary);
    assert.ok(size.x > 7.9 && size.z > 7.0, '24 榀主桁架应绕满整个椭圆轮廓');
    assert.ok(bounds(primary).min.y < PLINTH_H, '主桁架柱应落到台基面并略有埋入');
    // 24 榀 × 14 段 × 每段 3 件箱形杆（外弦、内弦、斜腹杆），每件 24 个顶点
    assert.equal(positions(primary).count, 24 * 14 * 3 * 24);
    assert.equal(triangleCount(primary), 24 * 14 * 3 * 12);
  });
});

test('主桁架为双弦箱形桁架：每段外弦、内弦与斜腹杆三件齐备，而非单根钢梁', () => {
  withModel((model) => {
    const primary = named(model, 'c05-primary-portal-truss-arches');
    // 若退化为单弦单杆，顶点数会少于 24×14×3×24；三件式证明开放腹杆双弦结构。
    assert.equal(positions(primary).count, 24 * 14 * 3 * 24);
    const bs = bounds(primary);
    // 双弦把桁架做得有厚度：顶部外轮廓明显高出开口环的顶弦中心
    assert.ok(bs.max.y > 1.8, '主桁架拱顶应达到 69 m 级标高');
    assert.ok(bs.min.y < 0.1, '主桁架柱脚应落至台基面');
    // 内弦在径向下沉处：外轮廓半径与开口环半径相仿（编织包围开口）
    assert.ok(bs.max.x > RX_OCULUS + 1.5);
  });
});

test('浅灰涂装钢主次分明：主桁架更亮、次杆在径向外侧形成更细的编织层', () => {
  withModel((model) => {
    const primary = named(model, 'c05-primary-portal-truss-arches');
    const secondary = named(model, 'c06-woven-secondary-steel-lattice');
    const pm = primary.material as THREE.MeshStandardMaterial;
    const sm = secondary.material as THREE.MeshStandardMaterial;
    const pl = linearLuminance(pm.color);
    const sl = linearLuminance(sm.color);
    assert.ok(pl > sl + 0.05, '主桁架应比次杆更亮（浅灰涂装钢）');
    for (const mat of [pm, sm]) {
      const channels = [mat.color.r, mat.color.g, mat.color.b];
      assert.ok(Math.max(...channels) - Math.min(...channels) < 0.06, '钢材应近中性浅灰，而不是明显的蓝灰色');
      assert.ok(mat.metalness <= 0.5, '涂装钢不应做成镜面金属');
    }
    const pb = bounds(primary);
    const sb = bounds(secondary);
    assert.ok(sb.max.x > pb.max.x && sb.min.x < pb.min.x, '次杆应包在主桁架径向外侧');
    assert.ok(sb.max.z > pb.max.z && sb.min.z < pb.min.z, '短轴方向次杆也应在外侧');
    assert.ok(triangleCount(primary) > triangleCount(secondary), '主桁架应是较粗、较少的构件');
  });
});

test('屋顶中央 185 × 127 m 椭圆开口保持镂空，ETFE 膜只覆盖环形屋面', () => {
  withModel((model) => {
    const skin = named(model, 'c04-etfe-translucent-roof-skin');
    const p = positions(skin);
    let ix = 0;
    let iz = 0;
    let minR = Infinity;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const r = Math.hypot(x / RX_OCULUS, z / RZ_OCULUS);
      minR = Math.min(minR, r);
      if (r < 1.03) {
        ix = Math.max(ix, Math.abs(x));
        iz = Math.max(iz, Math.abs(z));
      }
    }
    assert.ok(minR > 0.98, '膜面不得覆盖开口中心');
    const widthM = (2 * ix) / UNIT;
    const depthM = (2 * iz) / UNIT;
    assert.ok(Math.abs(widthM - 185) < 4, `膜内缘长轴 ${widthM.toFixed(1)} m 应约为 185 m`);
    assert.ok(Math.abs(depthM - 127) < 4, `膜内缘短轴 ${depthM.toFixed(1)} m 应约为 127 m`);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 4, 0), new THREE.Vector3(0, -1, 0));
    assert.equal(ray.intersectObject(skin, true).length, 0, '从正上方射向场心的射线不应击中膜面');
  });
});

test('开口周边是 Arup 记载的 10 m 深钢桁架环，而不是一道薄圈梁', () => {
  withModel((model) => {
    const ring = named(model, 'c08-oculus-ten-metre-truss-ring');
    assert.equal(ring.userData.trussDepthMeters, 10);
    assert.equal(ring.userData.webPanelCount, 64);
    const b = bounds(ring);
    assert.ok(Math.abs((b.max.x - b.min.x) / UNIT - 185) < 4, '环桁架应围合 185 m 开口长轴');
    assert.ok(Math.abs((b.max.z - b.min.z) / UNIT - 127) < 4, '环桁架应围合 127 m 开口短轴');
    const p = positions(ring);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (x > 2.0 && Math.abs(z) < 0.2) {
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    }
    const depthM = (hi - lo) / UNIT;
    assert.ok(depthM >= 10 && depthM <= 12.5, `环桁架实体竖向深度 ${depthM.toFixed(1)} m 应约 10 m（含弦杆厚度）`);
    assert.ok(triangleCount(ring) > 1500, '10 m 深环桁架应有下弦、竖腹杆与斜腹杆，而非空壳');
  });
});

test('ETFE 屋面呈浅灰半透明膜（双面），不再是一层近乎看不见的透明片', () => {
  withModel((model) => {
    const mat = named(model, 'c04-etfe-translucent-roof-skin').material as THREE.MeshPhysicalMaterial;
    assert.equal(mat.transparent, true);
    assert.equal(mat.side, THREE.DoubleSide);
    assert.ok(mat.opacity >= 0.6 && mat.opacity <= 0.9, `膜面不透明度 ${mat.opacity} 应为半透（约 0.78）`);
    assert.ok(mat.roughness < 0.5, 'ETFE 气枕应有柔和反光');
    assert.ok(linearLuminance(mat.color) > 0.5, '膜面应为浅灰白色');
    assert.ok(mat.metalness < 0.2, 'ETFE 不是金属');
    assert.ok(mat.opacity > 0.32, '旧版近乎全透的 opacity=0.32 应被替换');
  });
});

test('夜景模式下 ETFE 气枕泛光增强，白天回落', () => {
  withModel((model) => {
    const mat = named(model, 'c04-etfe-translucent-roof-skin').material as THREE.MeshPhysicalMaterial;
    model.applyNightGlow(0);
    const day = mat.emissiveIntensity;
    model.applyNightGlow(1);
    const night = mat.emissiveIntensity;
    assert.ok(day <= 0.05, `白天泛光 ${day} 应很低`);
    assert.ok(night >= 0.5, `夜间泛光 ${night} 应明显增强`);
    assert.ok(night > day * 5, '夜景与白天泛光强度应形成层次');
    model.applyNightGlow(0);
  });
});

test('ETFE 气枕缝线成 32 径向 × 8 环网格，256 格示意现实中的 884 块气枕', () => {
  withModel((model) => {
    const skin = named(model, 'c04-etfe-translucent-roof-skin');
    const seams = named(model, 'c04-etfe-cushion-seams');
    assert.equal(seams.userData.radialSeamCount, 32);
    assert.equal(seams.userData.ringSeamCount, 7);
    assert.equal(seams.userData.cushionCount, 256);
    assert.equal(skin.userData.cushionCount, 256);
    assert.equal(skin.userData.documentedCushionCount, 884, '现实为 884 块 ETFE 气枕');
    const sb = sizeOf(skin);
    const mb = sizeOf(seams);
    assert.ok(Math.abs(sb.x - mb.x) < 0.02 && Math.abs(sb.z - mb.z) < 0.02, '缝线网格应贴合整个屋面边界');
    assert.ok(triangleCount(seams) > 2000, '缝线网格应有足够的径向与环向线');
    // 每个 2×2 子格的中心顶点被抬高（气枕鼓起）
    const p = positions(skin);
    assert.equal(p.count, (32 * 2 + 1) * (8 * 2 + 1));
    assert.ok(seams.userData.cushionCount > 100 && seams.userData.cushionCount < 884, '模型用示意气枕数而非硬贴 884');
  });
});

test('红色看台碗外立面分为 3 条红带，之间夹 2 条浅灰混凝土平台带', () => {
  withModel((model) => {
    const reds = ['low', 'mid', 'top'].map((suffix) => named(model, `c03-outer-red-band-${suffix}`));
    const belts = ['lower', 'upper'].map((suffix) => named(model, `c03-outer-concourse-belt-${suffix}`));
    const base = named(model, 'c03-outer-bowl-base-wall');
    for (const band of reds) {
      assert.equal(band.userData.bandKind, 'red');
      assert.equal(band.userData.bandCount, 3);
      const m = band.material as THREE.MeshStandardMaterial;
      assert.ok(m.color.r > m.color.g * 2 && m.color.r > m.color.b * 2, '带体应保持朱红');
    }
    for (const belt of belts) {
      assert.equal(belt.userData.bandKind, 'concourse');
      const bm = belt.material as THREE.MeshStandardMaterial;
      assert.ok(bm.color.r > 0.4 && bm.color.g > 0.4, '平台带应为浅灰混凝土');
      const rm = reds[0].material as THREE.MeshStandardMaterial;
      assert.ok(linearLuminance(bm.color) > linearLuminance(rm.color) * 2, '浅灰带应明显亮于朱红碗');
    }
    // 同一长轴端角度上，六条壁带首尾相接，不再是一整张红皮
    const order = [base, reds[0], belts[0], reds[1], belts[1], reds[2]];
    const ranges = order.map((m) => troughRange(m));
    for (let i = 0; i < order.length - 1; i++) {
      assert.ok(
        Math.abs(ranges[i].yMax - ranges[i + 1].yMin) < 0.012,
        `${order[i].name} 与 ${order[i + 1].name} 的标高应相接`,
      );
    }
  });
});

test('碗内两条中间平台与 28 个疏散口对齐（每条平台 14 个），不再悬浮在坡面中段', () => {
  withModel((model) => {
    const decks = named(model, 'c03-concourse-decks');
    const vomitories = named(model, 'c03-vomitory-entry-portals');
    assert.equal(decks.userData.concourseLevelCount, 2);
    assert.equal(vomitories.userData.levelCount, 2);
    assert.equal(vomitories.userData.portalCount, 28);
    assert.equal(vomitories.userData.portalCount / vomitories.userData.levelCount, 14);
    const deckBox = bounds(decks);
    const vomBox = bounds(vomitories);
    assert.ok(vomBox.min.y >= deckBox.min.y - 0.02 && vomBox.max.y <= deckBox.max.y + 0.02, '疏散口应落在平台标高范围内');
    const deckMaterial = decks.material as THREE.MeshStandardMaterial;
    assert.ok(linearLuminance(deckMaterial.color) > 0.4, '中间平台应为浅灰混凝土，而非红色看台');
  });
});

test('浅灰基座带被 24 个地面入口打穿，对应 24 榀桁架的开间', () => {
  withModel((model) => {
    const base = named(model, 'c03-outer-bowl-base-wall');
    const portals = named(model, 'c03-base-entrance-portals');
    const primary = named(model, 'c05-primary-portal-truss-arches');
    assert.equal(portals.userData.entranceCount, 24);
    assert.equal(portals.userData.entranceCount, primary.userData.primaryTrussCount);
    const baseBox = bounds(base);
    assert.ok(Math.abs(baseBox.min.y - PLINTH_H) < 0.002, '基座带应落在台基面');
    const portalBox = bounds(portals);
    assert.ok(portalBox.min.y <= PLINTH_H + 0.002, '入口门洞应落到台基面');
    assert.ok(portalBox.max.y < baseBox.max.y, '门洞应开在基座带内、不高于带顶');
    const pm = portals.material as THREE.MeshStandardMaterial;
    assert.ok(linearLuminance(pm.color) < 0.05, '门洞应为深色凹入');
    assert.ok(portalBox.max.x < baseBox.max.x + 0.02, '门洞不应突出基座带外皮');
    // 从场外沿第 1 个门洞中心方向水平射入应完全穿过（基座墙真的有洞）；
    // 沿 0°（两个门洞之间的墙垛）同高射入则应命中墙身。
    const doorAngle = (0.5 / 24) * Math.PI * 2;
    const doorRay = new THREE.Raycaster(
      new THREE.Vector3(Math.cos(doorAngle) * 5, PLINTH_H + 0.05, Math.sin(doorAngle) * 5),
      new THREE.Vector3(-Math.cos(doorAngle), 0, -Math.sin(doorAngle)).normalize(),
    );
    assert.equal(doorRay.intersectObject(base, false).length, 0, '门洞中心应是真的开口，不是贴一块黑盒');
    const pierRay = new THREE.Raycaster(
      new THREE.Vector3(5, PLINTH_H + 0.05, 0),
      new THREE.Vector3(-1, 0, 0),
    );
    assert.ok(pierRay.intersectObject(base, false).length > 0, '开间之间的墙垛应完整保留');
  });
});

test('400 m 田径场按官方设施口径 195 × 126 m、9 条 1.22 m 分道', () => {
  withModel((model) => {
    const track = named(model, 'c02-athletic-track-oval');
    const size = sizeOf(track);
    assert.ok(Math.abs(size.x / UNIT - 195) < 0.3, `田径场长轴应约 195 m，测得 ${(size.x / UNIT).toFixed(1)} m`);
    assert.ok(Math.abs(size.z / UNIT - 126) < 0.3, `田径场短轴应约 126 m，测得 ${(size.z / UNIT).toFixed(1)} m`);
    assert.equal(track.userData.laneCount, 9);
    assert.equal(track.userData.laneWidthMeters, 1.22);
    const marks = named(model, 'c02-track-lane-markings');
    assert.equal(marks.userData.laneBoundaryCount, 10, '9 条分道应有 10 条边界线');
    assert.equal(positions(marks).count, 10 * 56 * 24, '10 条边界环 × 56 段');
    assert.ok(triangleCount(marks) > 5000, '分道线应绕场地一整圈');
  });
});

test('足球场按 105 × 68 m 画线，含中线、中圈、两端禁区、球门区与球门', () => {
  withModel((model) => {
    const marks = named(model, 'c02-pitch-markings');
    const size = sizeOf(marks);
    assert.ok(Math.abs(size.x / UNIT - 105) < 1.2, `球场长应约 105 m，测得 ${(size.x / UNIT).toFixed(1)} m`);
    assert.ok(Math.abs(size.z / UNIT - 68) < 1.2, `球场宽应约 68 m，测得 ${(size.z / UNIT).toFixed(1)} m`);
    assert.equal(marks.userData.pitchLengthMeters, 105);
    assert.equal(marks.userData.pitchWidthMeters, 68);
    assert.equal(marks.userData.penaltyAreaCount, 2);
    // 球门高 2.44 m：标线件最高点应显著高于草皮，说明球门框存在
    const b = bounds(marks);
    assert.ok(b.max.y - b.min.y > 2.44 * UNIT, '应画出 2.44 m 高的球门框');
    assert.ok(triangleCount(marks) > 300, '应包含球场边界、中线、中圈、禁区和球门');
  });
});

test('105 × 68 m 球场位于 110 × 72 m 草坪盘内，红跑道与绿草坪材质分区清晰', () => {
  withModel((model) => {
    const grass = named(model, 'c02-center-green-pitch');
    const track = named(model, 'c02-athletic-track-oval');
    const pitchMarks = named(model, 'c02-pitch-markings');
    const size = sizeOf(grass);
    assert.ok(Math.abs(size.x / UNIT - 110) < 0.4, `草坪长应约 110 m`);
    assert.ok(Math.abs(size.z / UNIT - 72) < 0.4, `草坪宽应约 72 m`);
    const gm = grass.material as THREE.MeshStandardMaterial;
    assert.ok(gm.color.g > gm.color.r && gm.color.g > gm.color.b, '草坪应为绿色');
    const tm = track.material as THREE.MeshStandardMaterial;
    assert.ok(tm.color.r > tm.color.g * 1.5, '跑道应为砖红色');
    const gb = bounds(grass);
    const pb = bounds(pitchMarks);
    assert.ok(pb.max.x < gb.max.x && pb.max.z < gb.max.z, '105 × 68 m 球场线应内接于 110 × 72 m 草坪');
    assert.ok(bounds(track).max.x > gb.max.x && bounds(track).max.z > gb.max.z, '跑道应环绕草坪');
  });
});

test('椭圆花岗岩台基：8 组入口大台阶、台面高 0.14 u，向外挑出成公共广场', () => {
  withModel((model) => {
    const plinth = named(model, 'c01-olympic-green-plinth');
    const b = bounds(plinth);
    assert.ok(Math.abs(b.min.y) < 0.001, '台基底应落地');
    assert.ok(Math.abs(b.max.y - PLINTH_H) < 0.01, '台面标高应为 PLINTH_H');
    assert.equal(plinth.userData.grandStairCount, 8);
    assert.ok(b.max.x - b.min.x > 333 * UNIT + 1.0, '台基应比比赛场平面外挑');
    assert.ok(b.max.z - b.min.z > 296 * UNIT + 1.0);
    assert.ok(b.max.x - b.min.x > b.max.z - b.min.z, '台基仍为长轴沿 X 的椭圆');
  });
});

test('ETFE 气枕不是平贴面：每个 2×2 子格的中心顶点抬高成枕形', () => {
  withModel((model) => {
    const skin = named(model, 'c04-etfe-translucent-roof-skin');
    const p = positions(skin);
    const stride = 65;
    let checked = 0;
    let minBump = Infinity;
    for (let ir = 1; ir < 16; ir += 2) {
      for (let iu = 1; iu < 64; iu += 2) {
        const mid = p.getY(ir * stride + iu);
        const before = p.getY((ir - 1) * stride + iu);
        const after = p.getY((ir + 1) * stride + iu);
        const bump = mid - (before + after) / 2;
        minBump = Math.min(minBump, bump);
        checked++;
      }
    }
    assert.equal(checked, 32 * 8, '应有 256 个气枕格心');
    assert.ok(minBump > 0.002, `每个气枕格心都应高于缝边，最小 ${minBump.toFixed(4)}`);
  });
});

test('几何健康：23 个可拆解批次、全部顶点有限、总三角面控制在 60k 内，显示模式可复原', () => {
  withModel((model) => {
    let meshes = 0;
    let tris = 0;
    model.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      meshes++;
      const p = object.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        assert.ok(
          Number.isFinite(p.getX(i)) && Number.isFinite(p.getY(i)) && Number.isFinite(p.getZ(i)),
          `${object.name} 有非有限顶点`,
        );
      }
      tris += triangleCount(object);
    });
    assert.ok(meshes >= 20, `细节批次应不少于 20，实际 ${meshes}`);
    assert.equal(model.explodables.length, meshes, '每个批次都应可拆解');
    assert.ok(tris >= 40000 && tris <= 60000, `总三角面 ${Math.round(tris)} 应控制在 60k 以内`);
    for (const part of model.explodables) assert.ok(part.explodeVec.length() > 0.05, '拆解向量不能为零');
    const first = model.root.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    assert.ok(first);
    const original = first.material;
    model.applyDisplayMode('maquette');
    assert.notEqual(first.material, original, '白模模式应切换材质');
    model.applyDisplayMode('standard');
    assert.equal(first.material, original, '实体材质模式应复原');
  });
});
