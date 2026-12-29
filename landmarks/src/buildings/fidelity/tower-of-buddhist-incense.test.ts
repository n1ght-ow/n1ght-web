import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 颐和园佛香阁 · 现实建筑细节专项测试（2026-12-18）
 *
 * 现实依据：
 * - 北京市公园管理中心《颐和园佛香阁修复》：万寿山前山 21 m 石台基（2016 官方记）；
 *   阁身总高采用 A02 1984 摄影测量 36.415 m（四段 10.225/7.555/5.975/12.660 m），
 *   八面三层四重檐，黄绿琉璃瓦，鎏金宝顶。
 * - 2025 年实景游记：南面「菱形步级楼梯，垂直高度 21 米」「护栏为琉璃砖瓦筑砌」。
 * - 北京日报 / 颐和园：正面陡匾「佛香阁」，横匾「式延风教」「气象昭回」「云外天香」。
 * - 实景照片（Wikimedia Commons，CC0/CC BY-SA，详见 audit.md）：顶层白格菱花窗、朱漆金雕
 *   平座栏板、青绿彩画檐椽与金色雀替、台基顶缘黄绿菱格琉璃饰带。
 * - 比例与量值均来自公开来源或对实景照片的像素比测量；非模型常量回抄。
 */

type Built = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'tower-of-buddhist-incense:';

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('tower-of-buddhist-incense');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`${PREFIX}${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D | THREE.Box3) {
  if (object instanceof THREE.Box3) return object;
  return new THREE.Box3().setFromObject(object);
}

function triangleCount(mesh: THREE.Mesh) {
  const g = mesh.geometry;
  return (g.index ? g.index.count : g.attributes.position.count) / 3;
}

function positionOf(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
}

function sectorCount(mesh: THREE.Mesh, divisions = 8) {
  const p = positionOf(mesh);
  const sectors = new Set<number>();
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i));
    sectors.add(((Math.round(a / ((Math.PI * 2) / divisions)) % divisions) + divisions) % divisions);
  }
  return sectors.size;
}

/** 取几何中某一高度区间的最大水平半径（用于从实景比例核对宝顶等尺寸）。 */
function maxRadiusInBand(mesh: THREE.Mesh, minY: number, maxY: number) {
  const p = positionOf(mesh);
  let maxR = 0;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < minY || y > maxY) continue;
    maxR = Math.max(maxR, Math.hypot(p.getX(i), p.getZ(i)));
  }
  return maxR;
}

test('实测口径：21 m 收分方石台 + 36.415 m 阁身 = 57.415 m 通高', () => {
  withModel((model) => {
    const full = bounds(model.root);
    assert.ok(Math.abs(full.max.y - 5.7415) < 0.004, `通高应为 57.415 m（5.7415 u），实际 ${full.max.y.toFixed(3)}`);
    const platform = named(model, 'c01-battered-stone-platform');
    const platformTop = bounds(platform).max.y;
    assert.ok(Math.abs(platformTop - 2.1) < 0.004, `石台顶应为 21 m（2.1 u），实际 ${platformTop.toFixed(3)}`);
    assert.ok(
      Math.abs(full.max.y - platformTop - 3.6415) < 0.004,
      `阁身应为 36.415 m（3.6415 u），实际 ${(full.max.y - platformTop).toFixed(3)}`,
    );
    assert.ok(Math.abs((platform.userData.platformHeight as number) - platformTop) < 0.0001);
    assert.equal(platform.userData.square, true);
  });
});

test('八面三层四重檐：四个屋面壳体逐层收分，三层各 24 根廊柱（共 72 根）', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    assert.equal(roof.userData.tierCount, 4, '四重檐 = 四个屋面壳体');
    assert.equal(roof.userData.sides, 8, '阁身平面为正八边形');
    const radii = roof.userData.eaveRadii as number[];
    assert.equal(radii.length, 4);
    for (let i = 1; i < radii.length; i++) assert.ok(radii[i] < radii[i - 1], '四重檐应逐层收分');
    assert.equal(sectorCount(roof), 8, '屋面八个坡向应绕中心完整闭合');

    const cols = named(model, 'c06-vermilion-peristyle-columns');
    assert.equal(cols.userData.columnsPerStory, 24, '实景每层 24 根廊柱（八角柱 + 16 间柱）');
    assert.equal(cols.userData.columnCount, 72, '三层合计 72 根廊柱');
    const ring = cols.userData.ringRadii as number[];
    assert.equal(ring.length, 3);
    assert.ok(ring[0] > ring[1] && ring[1] > ring[2], '柱圈随三层逐层内收');
    // 每根柱由圆柱体构成，三角面数明显大于稀疏占位块
    assert.ok(triangleCount(cols) > 2000, '柱身应是有厚度的圆柱体，不是点状占位');
  });
});

test('黄琉璃瓦、绿剪边：绿釉包住檐口外缘，四重檐皆为绿边围绕黄瓦', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    const trim = named(model, 'c09-green-glazed-eave-trim');
    const roofMat = roof.material as THREE.MeshStandardMaterial;
    const trimMat = trim.material as THREE.MeshStandardMaterial;
    assert.ok(roofMat.color.r > roofMat.color.g && roofMat.color.g > roofMat.color.b, '屋面主瓦应为黄釉');
    assert.ok(trimMat.color.g > trimMat.color.r && trimMat.color.g > trimMat.color.b, '檐边应为翠绿釉');
    assert.ok(roofMat.metalness < 0.1, '琉璃瓦不是金属');
    assert.ok(roofMat.roughness < 0.5, '琉璃瓦面应有釉面反光');
    const rb = bounds(roof);
    const tb = bounds(trim);
    const roofW = rb.max.x - rb.min.x;
    const trimW = tb.max.x - tb.min.x;
    assert.ok(trimW > roofW + 0.08, `绿剪边应包住檐口外缘：绿边宽 ${trimW.toFixed(3)} / 金瓦宽 ${roofW.toFixed(3)}`);
    assert.ok(tb.min.y < rb.min.y, '绿剪边应下沿至金瓦面以下的檐口');
    assert.equal(trim.userData.tiers, 4);
    assert.ok((trim.userData.rimFraction as number) > 0.1 && (trim.userData.rimFraction as number) < 0.3);
  });
});

test('宝顶为鎏金宝珠式：高约上檐口径 1/5，宝珠宽约 1/10，通高 57.415 m', () => {
  withModel((model) => {
    const trim = named(model, 'c09-green-glazed-eave-trim');
    // 由顶层绿剪边的实际顶点量取上檐外缘半径（含起翘），而不是复用屋面常量
    const eaveDiameter = maxRadiusInBand(trim, 4.86, 5.13) * 2;
    assert.ok(eaveDiameter > 2.2 && eaveDiameter < 2.35, `上檐外缘口径应约 2.26 u，实际 ${eaveDiameter.toFixed(3)}`);
    const finial = named(model, 'c11-gilded-baoding-finial');
    const fb = bounds(finial);
    const heightRatio = (fb.max.y - fb.min.y) / eaveDiameter;
    assert.ok(heightRatio > 0.15 && heightRatio < 0.24,
      `宝顶总高应约为上檐口径 1/5，实际 ${heightRatio.toFixed(3)}`);
    // 宝珠（金球）位于宝顶上部：取顶部 0.13 u 以上的最大半径
    const bulbDiameter = maxRadiusInBand(finial, 5.3215 + 0.13, 5.7415) * 2;
    const bulbRatio = bulbDiameter / eaveDiameter;
    assert.ok(bulbRatio > 0.08 && bulbRatio < 0.13,
      `宝珠最大径应约为上檐口径 1/10，实际 ${bulbRatio.toFixed(3)}`);
    assert.ok(Math.abs(fb.max.y - 5.7415) < 0.003, '宝顶顶端即通高 57.415 m');
    const mat = finial.material as THREE.MeshStandardMaterial;
    assert.ok(mat.metalness > 0.6, '宝顶为鎏金铜，应为高金属度');
    assert.ok(mat.roughness < 0.4, '鎏金宝顶应低粗糙度');
    assert.equal(finial.userData.profile, 'gourd-baoding', '宝顶应为宝瓶/宝珠式，而非多层叠锥');
  });
});

test('逐层南面三块横匾「云外天香」「气象昭回」「式延风教」：深蓝地金框、逐层升高', () => {
  withModel((model) => {
    const inscriptions = ['云外天香', '气象昭回', '式延风教'];
    const centers: number[] = [];
    const widths: number[] = [];
    for (let i = 0; i < 3; i++) {
      const plaque = named(model, `c08-horizontal-plaque-${i + 1}`);
      assert.equal(plaque.userData.inscription, inscriptions[i]);
      assert.equal(plaque.userData.orientation, 'horizontal');
      const b = bounds(plaque);
      const c = b.getCenter(new THREE.Vector3());
      assert.ok(c.z > 0.9, '三块横匾均应悬在正南（+Z）一面');
      assert.ok(Math.abs(c.x) < 0.01, '横匾应在中轴上');
      const mat = plaque.material as THREE.MeshStandardMaterial;
      assert.ok(mat.color.b > mat.color.r, '匾额为深蓝地');
      assert.ok(mat.color.r < 0.25, '匾地应为深色（非原模型的亮黄板）');
      centers.push(c.y);
      widths.push(b.max.x - b.min.x);
    }
    assert.ok(centers[0] < centers[1] && centers[1] < centers[2], '三匾应按层由下而上排列');
    assert.ok(widths[0] > widths[1] && widths[1] > widths[2], '匾额随阁身逐层收分变小');

    const frameMat = named(model, 'c08-plaque-gilt-frames').material as THREE.MeshStandardMaterial;
    assert.ok(frameMat.color.r > frameMat.color.g && frameMat.color.g > frameMat.color.b, '匾框为金色');
    assert.ok(triangleCount(named(model, 'c08-plaque-gilt-frames')) > 60, '应有独立金框而非单块平板');
  });
});

test('顶层陡匾「佛香阁」：竖式蓝地金框，悬于顶层墙面中线且高于三块横匾', () => {
  withModel((model) => {
    const vp = named(model, 'c08-vertical-foxiangge-plaque');
    assert.equal(vp.userData.inscription, '佛香阁');
    assert.equal(vp.userData.orientation, 'vertical');
    const b = bounds(vp);
    const center = b.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(center.x) < 0.01, '竖匾应位于正南中轴');
    assert.ok(center.z > 0.5 && center.z < 1.0, '竖匾贴顶层墙面，不悬出屋面');
    assert.ok(b.max.y - b.min.y > (b.max.x - b.min.x) * 2.5, '「佛香阁」应为竖长陡匾');
    const topHorizontal = bounds(named(model, 'c08-horizontal-plaque-3')).getCenter(new THREE.Vector3()).y;
    assert.ok(center.y > topHorizontal, '陡匾应高于三层横匾');
    assert.ok((vp.material as THREE.MeshStandardMaterial).color.b > (vp.material as THREE.MeshStandardMaterial).color.r);
    const frame = named(model, 'c08-vertical-foxiangge-frame');
    const fb = bounds(frame);
    assert.ok(fb.max.y > b.max.y && fb.min.y < b.min.y, '竖匾金框应上下包出匾面');
    assert.ok((frame.material as THREE.MeshStandardMaterial).color.r > 0.6, '竖匾框为贴金');
  });
});

test('四重檐下顶层短墙设白色菱花小窗：八面各四扇，共 32 扇', () => {
  withModel((model) => {
    const windows = named(model, 'c10-attic-white-lattice-windows');
    assert.equal(windows.userData.windowCount, 32, '实景顶层白格窗：八面 × 四扇');
    assert.equal(windows.userData.faces, 8);
    assert.equal(windows.userData.perFace, 4);
    const mat = windows.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > 0.75 && mat.color.g > 0.65 && mat.color.b > 0.55, '顶层小窗为白色窗棂');
    assert.ok(mat.color.r - mat.color.b < 0.25, '白格窗应为暖白，不能是红/绿彩画色');
    const b = bounds(windows);
    assert.ok(b.min.y > 4.70 && b.max.y < 4.86, '白格窗应位于第四重檐下的顶层短墙内');
    assert.equal(sectorCount(windows), 8, '八个面都应设白格小窗');
    // 每扇窗 = 外框 4 梃 + 内格 4 梃
    assert.ok(Math.abs(triangleCount(windows) / 12 - 32 * 8) < 1, '每扇白窗应含 8 件窗棂');
    assert.equal(named(model, 'c10-attic-lattice-glazing').userData.windowCount, 32, '每扇白窗应有窗芯');
  });
});

test('平座栏杆为朱漆金雕云纹栏板：两层各 8 面，共 16 块栏板与 80 枚云纹', () => {
  withModel((model) => {
    const panels = named(model, 'c07-gilt-carved-balcony-panels');
    const clouds = named(model, 'c07-balcony-cloud-scrolls');
    assert.equal(panels.userData.panelCount, 16, '两层平座 × 八面 = 16 块金雕栏板');
    assert.equal(panels.userData.stories, 2);
    assert.equal(clouds.userData.cloudCount, 80, '每面 5 枚云纹 × 16 面 = 80 枚');
    const pm = panels.material as THREE.MeshStandardMaterial;
    assert.ok(pm.color.r > pm.color.g && pm.color.g > pm.color.b, '栏板为金漆/贴金（不是原来的深褐木栏杆）');
    assert.ok(pm.color.r > 0.4, '栏板应醒目为金色系');
    const railMat = named(model, 'c07-octagonal-veranda-balconies').material as THREE.MeshStandardMaterial;
    assert.ok(railMat.color.r > 0.4, '栏杆望柱与上下枋应与金雕栏板同为暖金系');
    const b = bounds(panels);
    assert.ok(b.min.y > 3.2 && b.max.y < 4.3, '两块平座栏板应位于三、四层之间的平座位置');
    assert.ok(Math.abs(triangleCount(panels) / 12 - 16) < 1, '每面应为一块实体栏板');
    assert.equal(sectorCount(panels), 8, '八面栏杆应闭合');
  });
});

test('南向菱形折返台阶：两重八字、四段踏跺，每路 114 级，自 0.14 u 升到 21 m 台顶', () => {
  withModel((model) => {
    const stairs = named(model, 'c03-south-hillside-staircases');
    assert.equal(stairs.userData.stepsPerPath, 114, '资料：登佛香阁一路 114 级台阶');
    assert.equal(stairs.userData.stepsPerFlight, 57);
    assert.equal(stairs.userData.flights, 4, '左右各两段折返，共四段踏跺');
    assert.equal(stairs.userData.shape, 'diamond-switchback');
    const b = bounds(stairs);
    assert.ok(Math.abs(b.min.y - 0.14) < 0.002, '起步于台基地坪顶面');
    assert.ok(Math.abs(b.max.y - 2.1) < 0.002, '最高一级应达到 21 m 台顶');
    assert.ok(Math.abs(b.min.x + b.max.x) < 0.002, '菱形台阶应左右对称');
    assert.ok(b.min.z > 1.4, '台阶只在正南（+Z）一面');
    assert.ok(b.max.z < 2.2, '台阶应贴台壁折返，不向前悬挑失控');
    assert.ok(Math.abs((stairs.userData.rise as number) * 114 - (2.1 - 0.14)) < 0.01,
      '114 级踏步累计升高应恰为 21 m 台高减去地坪');
    // 旧模型中不可见且与实景不对应的券门凹槽应已移除
    assert.equal(model.root.getObjectByName(`${PREFIX}c03-south-portal-recess`), undefined);
  });
});

test('台基顶缘两排黄绿琉璃菱格饰带四面闭合：金 168 + 绿 168 枚，共 336 枚', () => {
  withModel((model) => {
    const gold = named(model, 'c02-glazed-diamond-frieze-gold');
    const green = named(model, 'c02-glazed-diamond-frieze-green');
    assert.equal(gold.userData.diamondCount, 168);
    assert.equal(green.userData.diamondCount, 168);
    assert.equal(gold.userData.bandRows, 2);
    assert.equal(green.userData.bandRows, 2);
    const gm = gold.material as THREE.MeshStandardMaterial;
    const grm = green.material as THREE.MeshStandardMaterial;
    assert.ok(gm.color.r > gm.color.g && gm.color.g > gm.color.b, '菱形饰带为黄釉');
    assert.ok(grm.color.g > grm.color.r && grm.color.g > grm.color.b, '菱形饰带为绿釉');
    const b = bounds(gold).union(bounds(green));
    assert.ok(b.min.y > 1.94 && b.max.y < 2.1, '饰带应贴在台基顶缘、汉白玉栏杆下方');
    assert.ok(b.max.x - b.min.x > 2.9 && b.max.z - b.min.z > 2.9, '饰带应绕台基四周闭合一周');
    assert.equal(sectorCount(gold), 8);
    assert.ok(Math.abs(triangleCount(gold) / 12 - 168) < 1, '每枚菱形花砖应为独立菱格几何');
  });
});

test('台阶护栏亦为黄绿琉璃砖瓦：踏面前缘 + 两侧斜栏共 244 件琉璃花砖/压条', () => {
  withModel((model) => {
    const gold = named(model, 'c03-stair-glazed-rails-gold');
    const green = named(model, 'c03-stair-glazed-rails-green');
    const total = (gold.userData.tileCount as number) + (green.userData.tileCount as number);
    assert.equal(total, 244, '实景“护栏为琉璃砖瓦筑砌”：228 级贴砖 + 16 件斜栏压顶');
    assert.equal(gold.userData.tileCount, 124);
    assert.equal(green.userData.tileCount, 120);
    const gm = gold.material as THREE.MeshStandardMaterial;
    const grm = green.material as THREE.MeshStandardMaterial;
    assert.ok(gm.color.r > gm.color.b && grm.color.g > grm.color.r, '台阶护栏应同为黄绿琉璃');
    const b = bounds(gold).union(bounds(green));
    assert.ok(b.min.z > 1.6, '台阶琉璃护栏应位于南面台阶两侧');
    assert.ok(b.min.y < 0.2 && b.max.y > 2.1, '护栏应随台阶斜向从上到下贯通');
    assert.ok(Math.abs(triangleCount(gold) / 12 - 124) < 1);
    assert.ok(Math.abs(triangleCount(green) / 12 - 120) < 1);
  });
});

test('三层每层 24 根朱红廊柱，配汉白玉柱础，合计 72 根/72 础', () => {
  withModel((model) => {
    const cols = named(model, 'c06-vermilion-peristyle-columns');
    const bases = named(model, 'c06-column-marble-bases');
    assert.equal(cols.userData.columnCount, 72);
    assert.equal(cols.userData.columnsPerStory, 24);
    assert.equal(bases.userData.baseCount, 72);
    const cm = cols.material as THREE.MeshStandardMaterial;
    assert.ok(cm.color.r > cm.color.g * 1.6 && cm.color.r > cm.color.b * 1.6, '廊柱为朱红大漆');
    const bm = bases.material as THREE.MeshStandardMaterial;
    assert.ok(bm.color.r > 0.7 && bm.color.g > 0.65 && bm.color.b > 0.55, '柱础为汉白玉');
    assert.ok(triangleCount(cols) > 2000 && triangleCount(bases) > 2000, '柱/础均为立体圆柱体');
    const b = bounds(cols);
    assert.ok(b.max.y < 4.6 && b.min.y > 2.3, '72 根廊柱应在三层阁身范围内');
  });
});

test('每面三开间、每间四扇隔扇：共 72 樘窗、288 道扇缝，夜间窗纸会亮', () => {
  withModel((model) => {
    const windows = named(model, 'c06-lattice-sanctuary-glazing');
    const muntins = named(model, 'c07-lattice-window-muntins');
    assert.equal(windows.userData.windowCount, 72, '8 面 × 3 层 × 3 间 = 72 樘');
    assert.equal(windows.userData.baysPerFace, 3, '实景每面面阔三间');
    assert.equal(windows.userData.leavesPerBay, 4, '每间四扇隔扇');
    assert.equal(windows.userData.stories, 3);
    assert.equal(muntins.userData.leafCount, 288, '72 樘 × 4 扇 = 288 扇扇缝');
    assert.equal(triangleCount(windows), 72 * 12, '每樘窗应有独立窗面');
    assert.equal(sectorCount(windows), 8, '八面皆设隔扇窗');
    assert.ok(triangleCount(muntins) > 4000, '窗格应加密为横竖棂格');
    // 夜景窗纸发光：昼夜发光强度应明显不同
    const mat = windows.material as THREE.MeshStandardMaterial;
    model.applyNightGlow(0);
    const day = mat.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(mat.emissiveIntensity > day * 5, '夜间隔扇窗纸应发光');
  });
});

test('檐椽为青绿彩画（不是朱红），四重檐共 608 根；筒瓦每面 19 垄，瓦垄加密', () => {
  withModel((model) => {
    const rafters = named(model, 'c08-eave-rafters');
    assert.equal(rafters.userData.rafterCount, 608);
    assert.equal(rafters.userData.painted, 'qinglv');
    const rm = rafters.material as THREE.MeshStandardMaterial;
    assert.ok(rm.color.g > rm.color.r && rm.color.g > rm.color.b, '檐椽应为青绿彩画（旧模型误作朱红）');
    assert.ok(Math.abs(triangleCount(rafters) / 12 - 608) < 1, '每根檐椽应为独立木椽');
    const ribs = named(model, 'c09-glazed-tile-ribs');
    assert.equal(ribs.userData.ribsPerSide, 19);
    assert.equal(ribs.userData.tubes, 608, '19 垄 × 8 面 × 4 重檐 = 608 条瓦垄');
    assert.ok(triangleCount(ribs) > 40000, '瓦垄应由曲面管状筒瓦构成');
    assert.equal(ribs.material, named(model, 'c09-four-tier-yellow-glazed-roofs').material, '瓦垄应与屋面同黄釉');
  });
});

test('四重檐红地金线回纹带：按檐径排 5/4/4/3 枚每面，共 128 枚回纹', () => {
  withModel((model) => {
    const huiwen = named(model, 'c08-eave-gilt-huiwen');
    assert.equal(huiwen.userData.huiwenMotifs, 128);
    assert.equal(huiwen.userData.motifSeries, 4);
    assert.ok(Math.abs(triangleCount(huiwen) / 12 - 128 * 5) < 1, '每枚回纹 = 4 边框 + 1 方心');
    const mat = huiwen.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '回纹为金线');
    assert.ok(mat.metalness > 0.5, '檐下金线应贴金反光');
    const fascia = named(model, 'c08-eave-vermillion-fascia');
    assert.equal(fascia.userData.bandCount, 4);
    assert.ok((fascia.material as THREE.MeshStandardMaterial).color.r > 0.25, '回纹衬底为朱红檐板');
    const b = bounds(huiwen).union(bounds(fascia));
    assert.ok(b.min.y > 3.0 && b.max.y < 5.15, '金线回纹带应贴四重檐口下沿');
    assert.equal(sectorCount(huiwen), 8, '回纹应绕八面一周');
  });
});

test('每根柱头下贴金线雀替：三层 72 柱 + 顶层 8 柱，共 160 件', () => {
  withModel((model) => {
    const queti = named(model, 'c08-gilt-que-ti-brackets');
    assert.equal(queti.userData.pieces, 160, '每柱 2 件（横板+垂板），三层 72 柱 + 顶层 8 柱');
    assert.equal(queti.userData.columns, 72);
    assert.ok(Math.abs(triangleCount(queti) / 12 - 160) < 1);
    const mat = queti.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '雀替为金线描金');
    assert.ok(mat.metalness > 0.5, '雀替应贴金');
    const b = bounds(queti);
    assert.ok(b.min.y > 2.9 && b.max.y < 5.0, '雀替应位于各层额枋柱头之下');
    assert.ok(b.max.x > 1.1, '雀替应沿八角柱圈四周布置');
  });
});

test('首层正南中轴两柱悬慈禧御笔楹联「鉴映群形润生万物」「贯穿青琐萦带紫房」', () => {
  withModel((model) => {
    const boards = named(model, 'c06-south-column-couplet-boards');
    assert.equal(boards.userData.boardCount, 2);
    assert.deepEqual(boards.userData.couplets, ['鉴映群形润生万物', '贯穿青琐萦带紫房']);
    assert.equal(boards.userData.side, 'south');
    const b = bounds(boards);
    assert.ok(b.min.z > 1.1, '楹联应悬在正南中轴两根廊柱上');
    assert.ok(b.min.x < -0.1 && b.max.x > 0.1, '两条竖联应分列中轴左右');
    assert.ok((boards.material as THREE.MeshStandardMaterial).color.b > 0.02, '楹联底板为蓝地');
    const frame = named(model, 'c06-south-column-couplet-frames');
    assert.ok((frame.material as THREE.MeshStandardMaterial).color.r > 0.6, '楹联配金框');
    assert.ok(triangleCount(frame) > triangleCount(boards), '金框应有边框构件包住蓝板');
  });
});

test('汉白玉栏杆只围台顶一圈：修复旧模型中层栏杆悬空在 2.3 m 空中、脱离台面的错位', () => {
  withModel((model) => {
    const bal = named(model, 'c02-platform-marble-balustrade');
    const b = bounds(bal);
    assert.ok(b.max.z < 1.9, `栏杆不应再悬空到台前 z≈3.1 处（旧 bug），实际 maxZ=${b.max.z.toFixed(3)}`);
    const p = positionOf(bal);
    let maxZHigh = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 1.8) maxZHigh = Math.max(maxZHigh, p.getZ(i));
    }
    assert.ok(maxZHigh < 1.6, `台顶以上栏杆应贴着台缘，实际高出部分最远 z=${maxZHigh.toFixed(3)}`);
    assert.equal(bal.userData.topPlatformY, 2.1, '栏杆应位于 21 m 台顶');
    // 台顶四边都有望柱（东南西北都有柱头），且南面留出登台口
    assert.ok(b.min.x < -1.4 && b.max.x > 1.4 && b.min.z < -1.4, '栏杆应围四面');
  });
});

test('万寿山前坡古松：台基两翼与背后 12 株苍松点景，全部落在基座范围内', () => {
  withModel((model) => {
    const trees = named(model, 'c14-longevity-hill-cypresses');
    assert.equal(trees.userData.treeCount, 12);
    const mat = trees.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.g > mat.color.r && mat.color.g > mat.color.b, '古松应为深绿针叶');
    const b = bounds(trees);
    assert.ok(b.max.y > 0.7 && b.max.y < 1.2, '点景古松高度应为 7–10 m 级，不喧宾夺主');
    assert.ok(b.min.x > -2.8 && b.max.x < 2.8, '古松应在 5.6 u 基准台范围内');
    assert.ok(b.min.z > -2.16, '背后古松不应越出基座');
    assert.ok(triangleCount(named(model, 'c14-cypress-trunks')) > 100, '古松应有树干');
  });
});


// ── 2026-12-26 b15-r01：A02 四段实测总高 36.415 m、四段檐高与阁内通天柱 ──

test('阁身总高 36.415 m：台顶 2.10 u 至宝顶顶 5.7415 u', () => {
  withModel((model) => {
    const full = bounds(model.root);
    assert.ok(Math.abs(full.max.y - 5.7415) < 0.004, `总顶应为 5.7415 u（57.415 m），实际 ${full.max.y.toFixed(4)}`);
    const platformTop = bounds(named(model, 'c01-battered-stone-platform')).max.y;
    assert.ok(Math.abs(platformTop - 2.1) < 0.004, `石台顶仍应为 21 m，实际 ${platformTop.toFixed(4)}`);
    assert.ok(Math.abs(full.max.y - platformTop - 3.6415) < 0.004,
      `阁身总高应为 36.415 m（3.6415 u），实际 ${(full.max.y - platformTop).toFixed(4)}`);
    const finial = named(model, 'c11-gilded-baoding-finial');
    assert.ok(Math.abs(bounds(finial).max.y - 5.7415) < 0.003, '宝顶顶端应为总顶 57.415 m');
  });
});

test('四段檐高 10.225/7.555/5.975/12.660 m：L1–L3 檐口下沿与宝顶顶按 A02 就位', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    const trim = named(model, 'c09-green-glazed-eave-trim');
    const eaveY = roof.userData.eaveY as number[];
    assert.equal(eaveY.length, 4);
    const levels = [3.1225, 3.878, 4.4755];
    for (let i = 0; i < levels.length; i++) {
      assert.ok(Math.abs(eaveY[i] - levels[i]) < 0.003,
        `第 ${i + 1} 檐口下沿应为 ${levels[i]} u，实际 ${eaveY[i].toFixed(4)}`);
    }
    assert.ok(Math.abs(eaveY[3] - 4.8955) < 0.004, `第四檐口应派生于 4.8955 u，实际 ${eaveY[3].toFixed(4)}`);
    const roofPeakY = roof.userData.roofPeakY as number[];
    assert.ok(Math.abs(roofPeakY[2] - 4.6955) < 0.003, `第三檐顶应为 4.6955 u，实际 ${roofPeakY[2].toFixed(4)}`);
    assert.ok(Math.abs(roofPeakY[3] - 5.3215) < 0.003, `攒尖顶顶应为 5.3215 u，实际 ${roofPeakY[3].toFixed(4)}`);

    // 不是只信 userData：从绿色剪边的真实顶点找三条檐口下沿。
    const p = positionOf(trim);
    for (let i = 0; i < levels.length; i++) {
      let lowest = Infinity;
      for (let j = 0; j < p.count; j++) {
        const y = p.getY(j);
        if (y > levels[i] - 0.05 && y < levels[i] + 0.05) lowest = Math.min(lowest, y);
      }
      assert.ok(Number.isFinite(lowest) && Math.abs(lowest + 0.002 - levels[i]) < 0.004,
        `绿色剪边实顶点应在檐口 ${levels[i]} u 附近，实际最低 ${lowest}`);
    }
    const top = bounds(model.root).max.y;
    const segments = [eaveY[0] - 2.1, eaveY[1] - eaveY[0], eaveY[2] - eaveY[1], top - eaveY[2]].map((v) => v * 10);
    const expected = [10.225, 7.555, 5.975, 12.660];
    for (let i = 0; i < expected.length; i++) {
      assert.ok(Math.abs(segments[i] - expected[i]) < 0.03,
        `第 ${i + 1} 段应为 ${expected[i]} m，实际 ${segments[i].toFixed(3)} m`);
    }
    assert.ok(Math.abs(segments.reduce((a, b) => a + b, 0) - 36.415) < 0.02, '四段合计应为 36.415 m');
  });
});

test('阁内 8 根通天铁梨木柱：内圈正八边形贯通承重（位置为估算）', () => {
  withModel((model) => {
    const cols = named(model, 'c12-interior-ironwood-columns');
    assert.equal(cols.userData.interiorColumnCount, 8, 'A02/A03/A04：阁内 8 根铁梨木通天柱');
    assert.equal(cols.userData.ringRadius, 0.6);
    assert.equal(cols.userData.columnRadius, 0.04);
    assert.equal(cols.userData.estimate, true, '柱位/柱径为估算，不得称实测');
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    const top = (roof.userData.roofPeakY as number[])[2];
    assert.ok(Math.abs((cols.userData.topY as number) - top) < 0.004, '柱顶应抵第三檐顶/crownWallY');

    const p = positionOf(cols);
    let minY = Infinity;
    let maxY = -Infinity;
    let maxR = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      maxR = Math.max(maxR, Math.hypot(x, z));
    }
    assert.ok(Math.abs(minY - 2.38) < 0.004, `柱脚应在 y=2.38 u，实际 ${minY.toFixed(4)}`);
    assert.ok(Math.abs(maxY - top) < 0.004, `柱顶应到 y=${top.toFixed(3)} u，实际 ${maxY.toFixed(4)}`);
    assert.ok(maxY - minY > 2.3, '通天柱应贯通三层（>23 m）');
    assert.ok(maxR > 0.62 && maxR < 0.646, `内圈柱应在 r=.60 u 环上（外缘 .64），实际最大 ${maxR.toFixed(3)}`);
    assert.equal(sectorCount(cols, 8), 8, '八根柱在八个方位各一');
    // 与既有外廊柱（最小柱圈 .91 u）明确分层，不是把外廊 24 柱混作内柱。
    const outer = named(model, 'c06-vermilion-peristyle-columns');
    assert.ok(maxR < (outer.userData.ringRadii as number[])[2] - 0.2, '内柱应在外廊柱圈以内');
    assert.equal(outer.userData.columnCount, 72, '外廊 72 柱不变');
  });
});
