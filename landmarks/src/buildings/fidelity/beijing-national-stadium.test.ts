import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 现实细节依据（v2 重建口径）：
 * - Herzog & de Meuron, 226 National Stadium & Arup Journal 1/2009:
 *   - 333.0 m (N–S, X) × 296.0 m (E–W, Z) 椭圆外廓，马鞍屋面高肩 69.2 m（±Z）、低谷 42.8 m（±X）；
 *   - 外立面约 13.5° 均匀外倾并光滑翻入圆润屋肩；
 *   - 24 榀沿椭圆开口切向拉通的 12 m 深主门式桁架（等效 12 榀门式刚架），汇合于 24 根三肢组合柱
 *     （2 斜向桁架肢 + 1 全高内侧竖向菱形钢柱肢），经沉入台基的钢靴与桩承台落于花岗岩台基；
 *   - 185 × 127 m 椭圆开口由 10 m 深银灰钢桁架环及悬吊检修投光马道围合；
 *   - 外层单层张拉 ETFE（884 片不规则 3–8 边形示意，非充气枕）+ 13 m 下内层 PTFE 声学吊顶；
 *   - 6 段独立混凝土看台碗（200 mm 变形缝）、3 层悬挑看台、下红上白座椅渐变、6 个集散层、24 个底层入口门洞、12 对外露交叉集散楼梯；
 *   - 195 × 126 m 田径场地内设标准直段+半圆弯道 9 道 400 m 跑道、110 × 72 m 矩形草坪与 105 × 68 m 足球场及球门。
 */
const UNIT = 0.024;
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
    if (x > 1 && Math.abs(z) < 0.2) {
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
    assert.ok(Math.abs(size.x - 333 * UNIT) < 0.16, `长轴 ${size.x.toFixed(3)} 应约 7.992 u`);
    assert.ok(Math.abs(size.z - 296 * UNIT) < 0.16, `短轴 ${size.z.toFixed(3)} 应约 7.104 u`);
    assert.ok(Math.abs(size.x / size.z - 333 / 296) < 0.02, '平面长宽比应保持约 333:296');
    const b = bounds(trusses);
    assert.ok(Math.abs(b.min.x + b.max.x) < 0.02 && Math.abs(b.min.z + b.max.z) < 0.02, '椭圆应居中');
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
      if (r < 0.96 || r > 1.05 || y < 0.9) continue;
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
    assert.ok(Math.abs(loPoint[0]) > 2.0, '最低点应位于长轴端（±X 向）');
    assert.ok(Math.abs(hiPoint[2]) > 1.3, '最高点应位于短轴端（±Z 向）');
    const saddleM = (hi - lo) / UNIT;
    assert.ok(saddleM > 23 && saddleM < 31, `顶环高差 ${saddleM.toFixed(1)} m 应接近 69.2−42.8=26.4 m`);
    const topY = bounds(model.root).max.y;
    assert.ok(
      Math.abs((topY - PLINTH_H) / UNIT - 69.2) < 2.8,
      `自台基面最高点应约 69.2 m，测得 ${((topY - PLINTH_H) / UNIT).toFixed(1)} m（含杆件厚度）`,
    );
  });
});

test('24 榀切向连续主门式桁架：数量、分段、12 m 开放腹杆与落点符合 HdM／Arup 资料', () => {
  withModel((model) => {
    const primary = named(model, 'c05-primary-portal-truss-arches');
    const innerWebs = named(model, 'c05-primary-inner-webs');
    assert.equal(primary.userData.primaryTrussCount, 24);
    assert.equal(primary.userData.trussSegments, 26);
    assert.equal(primary.userData.spanBays, 10);
    assert.equal(primary.userData.topology, 'tangential-continuous-column-to-column');
    const size = sizeOf(primary);
    assert.ok(size.x > 7.8 && size.z > 6.9, '24 榀主桁架应绕满整个椭圆轮廓');
    assert.ok(bounds(primary).min.y <= PLINTH_H + 0.02, '主桁架柱脚应落到台基面');
    // 外弦（24 × 26 × 24 顶点）+ 内弦与斜腹杆（24 × 26 × 2 × 24 顶点）
    assert.equal(positions(primary).count, 24 * 26 * 24);
    assert.equal(triangleCount(primary), 24 * 26 * 12);
    assert.equal(positions(innerWebs).count, 24 * 26 * 2 * 24);
    assert.equal(triangleCount(innerWebs), 24 * 26 * 2 * 12);
  });
});

test('浅灰涂装钢主次分明：主外弦最亮、次杆居中、内弦腹杆最深，近中性灰且非镜面金属', () => {
  withModel((model) => {
    const primary = named(model, 'c05-primary-portal-truss-arches');
    const innerWebs = named(model, 'c05-primary-inner-webs');
    const secondary = named(model, 'c06-woven-secondary-steel-lattice');
    const pm = primary.material as THREE.MeshStandardMaterial;
    const sm = secondary.material as THREE.MeshStandardMaterial;
    const wm = innerWebs.material as THREE.MeshStandardMaterial;
    const pl = linearLuminance(pm.color);
    const sl = linearLuminance(sm.color);
    const wl = linearLuminance(wm.color);
    assert.ok(pl > sl + 0.05, '主外弦应比次杆更亮（浅灰涂装钢）');
    assert.ok(sl > wl + 0.04, '内弦腹杆应比外露次杆更暗以呈现空间进深');
    for (const mat of [pm, sm, wm]) {
      const channels = [mat.color.r, mat.color.g, mat.color.b];
      assert.ok(Math.max(...channels) - Math.min(...channels) < 0.06, '钢材应近中性灰，而不是明显蓝灰');
      assert.ok(mat.metalness <= 0.5, '涂装钢不应做成镜面金属');
    }
    assert.ok(
      triangleCount(primary) + triangleCount(innerWebs) > triangleCount(secondary),
      '主桁架（外弦+内弦腹杆）总量应高于次杆编织网',
    );
  });
});

test('屋顶中央 185 × 127 m 椭圆开口保持镂空，ETFE 膜只覆盖环形屋面', () => {
  withModel((model) => {
    const skin = named(model, 'c04-etfe-translucent-roof-skin');
    const p = positions(skin);
    const sAttr = skin.geometry.getAttribute('panelS');
    let ix = 0;
    let iz = 0;
    let minR = Infinity;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const r = Math.hypot(x / RX_OCULUS, z / RZ_OCULUS);
      minR = Math.min(minR, r);
      if (sAttr.getX(i) > 0.999) {
        ix = Math.max(ix, Math.abs(x));
        iz = Math.max(iz, Math.abs(z));
      }
    }
    assert.ok(minR > 0.98, '膜面不得覆盖开口中心');
    const widthM = (2 * ix) / UNIT;
    const depthM = (2 * iz) / UNIT;
    assert.ok(Math.abs(widthM - 185) < 5, `膜内缘长轴 ${widthM.toFixed(1)} m 应约为 185 m`);
    assert.ok(Math.abs(depthM - 127) < 5, `膜内缘短轴 ${depthM.toFixed(1)} m 应约为 127 m`);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 4, 0), new THREE.Vector3(0, -1, 0));
    assert.equal(ray.intersectObject(skin, true).length, 0, '从正上方射向场心的射线不应击中膜面');
  });
});

test('开口周边是 Arup 记载的 10 m 深钢桁架环，并挂接检修马道与投光灯', () => {
  withModel((model) => {
    const ring = named(model, 'c08-oculus-ten-metre-truss-ring');
    assert.equal(ring.userData.trussDepthMeters, 10);
    assert.equal(ring.userData.webPanelCount, 64);
    const b = bounds(ring);
    assert.ok(Math.abs((b.max.x - b.min.x) / UNIT - 185) < 6, '环桁架应围合 185 m 开口长轴');
    assert.ok(Math.abs((b.max.z - b.min.z) / UNIT - 127) < 6, '环桁架应围合 127 m 开口短轴');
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
    assert.ok(depthM >= 10 && depthM <= 13.0, `环桁架实体竖向深度 ${depthM.toFixed(1)} m 应约 10 m（含弦杆厚度）`);
    assert.ok(triangleCount(ring) > 1500, '10 m 深环桁架应有下弦、腹杆与内环饰板');
    assert.ok(named(model, 'c10-oculus-catwalk-ring'));
    assert.ok(named(model, 'c10-oculus-floodlights'));
  });
});

test('ETFE 屋面呈浅灰半透明膜（双面），通透度允许钢网清晰读出', () => {
  withModel((model) => {
    const mat = named(model, 'c04-etfe-translucent-roof-skin').material as THREE.MeshPhysicalMaterial;
    assert.equal(mat.transparent, true);
    assert.equal(mat.side, THREE.DoubleSide);
    assert.ok(mat.opacity >= 0.55 && mat.opacity <= 0.85, `膜面不透明度 ${mat.opacity} 应为半透（约 0.60）`);
    assert.ok(mat.roughness < 0.5, 'ETFE 张拉膜应有柔和反光');
    assert.ok(linearLuminance(mat.color) > 0.5, '膜面应为浅灰银白色');
    assert.ok(mat.metalness < 0.2, 'ETFE 不是金属');
  });
});

test('夜景模式下 ETFE 膜面与朱红内碗分层泛光，白天回落', () => {
  withModel((model) => {
    const etfeMat = named(model, 'c04-etfe-translucent-roof-skin').material as THREE.MeshPhysicalMaterial;
    const bowlMat = named(model, 'c03-crimson-inner-seating-bowl').material as THREE.MeshStandardMaterial;
    model.applyNightGlow(0);
    const eDay = etfeMat.emissiveIntensity;
    const bDay = bowlMat.emissiveIntensity;
    model.applyNightGlow(1);
    const eNight = etfeMat.emissiveIntensity;
    const bNight = bowlMat.emissiveIntensity;
    assert.ok(eDay <= 0.05, `白天 ETFE 泛光 ${eDay} 应很低`);
    assert.ok(eNight >= 0.5, `夜间 ETFE 泛光 ${eNight} 应明显增强`);
    assert.ok(eNight > eDay * 5, '夜景与白天泛光强度应形成层次');
    assert.equal(bDay, 0, '白天红碗不应自发光');
    assert.ok(bNight >= 0.4, '夜间红碗应呈中国红建筑洗墙光');
    model.applyNightGlow(0);
  });
});

test('ETFE 面板边界为 884 片不规则面板的边网，非气枕', () => {
  withModel((model) => {
    const skin = named(model, 'c04-etfe-translucent-roof-skin');
    const seams = named(model, 'c04-etfe-panel-seams');
    assert.equal(skin.userData.panelCount, 884);
    assert.equal(skin.userData.cushionCount, undefined);
    assert.equal(skin.userData.documentedCushionCount, undefined);
    assert.equal(seams.userData.panelCount, 884);
    assert.ok(seams.userData.panelEdgeCount > 2000, '884 片面板应有 >2000 条唯一边');
    assert.ok(triangleCount(seams) > 4000, '面板边条应有足够边数');
  });
});

test('红色看台碗外立面分为 3 条红带，之间夹 2 条浅灰混凝土平台带，并配 12 对外露楼梯', () => {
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
    const order = [base, reds[0], belts[0], reds[1], belts[1], reds[2]];
    const ranges = order.map((m) => troughRange(m));
    for (let i = 0; i < order.length - 1; i++) {
      assert.ok(
        Math.abs(ranges[i].yMax - ranges[i + 1].yMin) < 0.015,
        `${order[i].name} 与 ${order[i + 1].name} 的标高应相接`,
      );
    }
    assert.ok(named(model, 'c03-exterior-concourse-stairs'));
    assert.ok(named(model, 'c03-exterior-stair-balustrades'));
  });
});

test('碗内六个集散层与 28 个示意疏散口对应，并含三层悬挑、VIP 暗带与上层浅色座椅', () => {
  withModel((model) => {
    const bowl = named(model, 'c03-crimson-inner-seating-bowl');
    const decks = named(model, 'c03-concourse-decks');
    const vomitories = named(model, 'c03-vomitory-entry-portals');
    assert.equal(bowl.userData.seatingTierCount, 3);
    assert.equal(bowl.userData.middleTierCantilevered, true);
    assert.equal(decks.userData.concourseLevelCount, 6);
    assert.equal(vomitories.userData.levelCount, 6);
    assert.equal(vomitories.userData.portalCount, 28);
    assert.deepEqual(vomitories.userData.portalsPerLevel, [5, 5, 5, 5, 4, 4]);
    const deckBox = bounds(decks);
    const vomBox = bounds(vomitories);
    assert.ok(vomBox.min.y >= deckBox.min.y - 0.03 && vomBox.max.y <= deckBox.max.y + 0.03, '疏散口应落在平台标高范围内');
    assert.ok(linearLuminance((decks.material as THREE.MeshStandardMaterial).color) > 0.4, '中间平台应为浅灰混凝土');
    assert.ok(named(model, 'c03-vip-glazing-band'));
    assert.ok(named(model, 'c03-upper-bowl-light-seats'));
    assert.ok(named(model, 'c03-bowl-rim-fascia'));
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
    const doorAngle = (0.5 / 24) * Math.PI * 2;
    const doorRay = new THREE.Raycaster(
      new THREE.Vector3(Math.cos(doorAngle) * 5, PLINTH_H + 0.05, Math.sin(doorAngle) * 5),
      new THREE.Vector3(-Math.cos(doorAngle), 0, -Math.sin(doorAngle)).normalize(),
    );
    assert.equal(doorRay.intersectObject(base, false).length, 0, '门洞中心应是真的开口，不是贴一块黑盒');
    const pierRay = new THREE.Raycaster(new THREE.Vector3(5, PLINTH_H + 0.05, 0), new THREE.Vector3(-1, 0, 0));
    assert.ok(pierRay.intersectObject(base, false).length > 0, '开间之间的墙垛应完整保留');
  });
});

test('400 m 田径场按 195 × 126 m 直段+半圆弯道建造、9 条 1.22 m 分道', () => {
  withModel((model) => {
    const track = named(model, 'c02-athletic-track-oval');
    const size = sizeOf(track);
    assert.ok(Math.abs(size.x / UNIT - 195) < 0.5, `田径场长轴应约 195 m，测得 ${(size.x / UNIT).toFixed(1)} m`);
    assert.ok(Math.abs(size.z / UNIT - 126) < 0.5, `田径场短轴应约 126 m，测得 ${(size.z / UNIT).toFixed(1)} m`);
    assert.equal(track.userData.laneCount, 9);
    assert.equal(track.userData.laneWidthMeters, 1.22);
    assert.equal(track.userData.trackGeometry, 'straight-plus-semicircle');
    const marks = named(model, 'c02-track-lane-markings');
    assert.equal(marks.userData.laneBoundaryCount, 10, '9 条分道应有 10 条边界线');
    assert.ok(triangleCount(marks) > 8000, '直段+半圆 10 条分道线及起终点白线应完整闭合');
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
    const b = bounds(marks);
    assert.ok(b.max.y - b.min.y > 2.44 * UNIT, '应画出 2.44 m 高的球门框');
    assert.ok(triangleCount(marks) > 300, '应包含球场边界、中线、中圈、禁区和球门');
  });
});

test('105 × 68 m 球场完全内接于 110 × 72 m 矩形草坪盘，红跑道与绿草坪分区清晰', () => {
  withModel((model) => {
    const grass = named(model, 'c02-center-green-pitch');
    const track = named(model, 'c02-athletic-track-oval');
    const pitchMarks = named(model, 'c02-pitch-markings');
    assert.equal(grass.userData.lawnShape, 'rectangle');
    const size = sizeOf(grass);
    assert.ok(Math.abs(size.x / UNIT - 110) < 0.4, `草坪长应约 110 m`);
    assert.ok(Math.abs(size.z / UNIT - 72) < 0.4, `草坪宽应约 72 m`);
    const gm = grass.material as THREE.MeshStandardMaterial;
    assert.ok(gm.color.g > gm.color.r && gm.color.g > gm.color.b, '草坪应为绿色');
    const tm = track.material as THREE.MeshStandardMaterial;
    assert.ok(tm.color.r > tm.color.g * 1.5, '跑道应为砖红色');
    const gb = bounds(grass);
    const pb = bounds(pitchMarks);
    assert.ok(
      pb.min.x > gb.min.x && pb.max.x < gb.max.x && pb.min.z > gb.min.z && pb.max.z < gb.max.z,
      '105 × 68 m 球场线四角应完全内接于 110 × 72 m 矩形草坪',
    );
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

test('ETFE 屋面为 884 片平面张拉不规则面板，非气枕鼓起', () => {
  withModel((model) => {
    const skin = named(model, 'c04-etfe-translucent-roof-skin');
    const p = positions(skin);
    assert.ok(p.count > 4000, `884 片面板应有 4000+ 顶点，实际 ${p.count}`);
    const ids = skin.geometry.getAttribute('panelId');
    assert.ok(ids, 'ETFE 应有 panelId');
    const set = new Set<number>();
    for (let i = 0; i < ids.count; i++) set.add(ids.getX(i));
    assert.equal(set.size, 884);
    assert.equal(skin.userData.panelCount, 884);
    assert.equal(skin.userData.cushionCount, undefined);
    assert.equal(skin.userData.modeledGridKind, 'schematic-irregular-884');
  });
});

test('几何健康：36 个可拆解批次、全部顶点有限、总三角面在 95k 内，显示模式可复原', () => {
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
    assert.ok(meshes >= 30 && meshes <= 160, `v2 细化批次应为 30..160，实际 ${meshes}`);
    assert.equal(model.explodables.length, meshes, '每个批次都应可拆解');
    assert.ok(tris >= 55000 && tris <= 95000, `总三角面 ${Math.round(tris)} 应控制在 95k 以内`);
    for (const part of model.explodables) assert.ok(part.explodeVec.length() > 0.05, '拆解向量不能为零');
    const first = model.root.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    assert.ok(first);
    const original = first.material;
    model.applyDisplayMode('maquette');
    assert.notEqual(first.material, original, '白模模式应切换材质');
    model.applyDisplayMode('wireframe');
    assert.notEqual(first.material, original, '线框模式应切换材质');
    model.applyDisplayMode('standard');
    assert.equal(first.material, original, '实体材质模式应复原');
  });
});
