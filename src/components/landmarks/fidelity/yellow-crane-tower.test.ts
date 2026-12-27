import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * Reality-anchored fidelity tests for 黄鹤楼主楼 (yellow-crane-tower).
 *
 * Sources:
 * - 武汉市人民政府《黄鹤楼重建档案入选湖北省档案文献遗产名录》2026-08-26
 *   (51.4 m, 5 floors, 72 columns, 60 upturned corners, golden glazed tiles).
 * - 湖北省住房和城乡建设厅《黄鹤楼》“数字黄鹤楼” (3219 m², 72 columns, 60 corners).
 * - 《黄鹤楼志》第三、四节: outer column axes 30/22/22/22/18 m, floors 2-4 do not
 *   taper, 3/3/2/2/2 m galleries, floor levels 0/12.3/19.4/26.0/32.6 m, 12 翼角 per
 *   storey (5 × 12 = 60), structure height 46.2 m, full height 51.4 m, red 0.8 m
 *   spherical aviation obstruction light, fish-tail ridges, dragon heads, bronze
 *   bells, fish-tail/fish-head ornaments; 5.5 m × 2.7 m top plaques.
 * - 黄鹤楼公园官网《“黄鹤归来”铜雕》: two cranes on tortoise & snake, 5.1 m, in
 *   front of the west (main) steps on exposed rock.
 * - Wikimedia Commons CC0/CC BY-SA reference photographs in
 *   artifacts/landmarks/local/fidelity-20261218/yellow-crane-tower/refs/.
 */

const ID = 'yellow-crane-tower';
const PREFIX = `${ID}:`;
const UNIT = 0.1;
const PODIUM_H = 0.56;

/** Ground-floor datum to floor levels in metres (黄鹤楼志). */
const FLOOR_LEVELS_M = [0, 12.3, 19.4, 26.0, 32.6];
/** Opposite outer column axes in metres. Floors 2-4 share the same 22 m grid. */
const COLUMN_AXES_M = [30, 22, 22, 22, 18];
const GALLERY_DEPTHS_M = [3, 3, 2, 2, 2];
const FLOOR_Y = FLOOR_LEVELS_M.map((metres) => PODIUM_H + metres * UNIT);
const TOP_INSCRIPTIONS = ['黄鹤楼', '北斗平临', '楚天极目', '南维高拱'];
const GROUND_INSCRIPTIONS = ['气吞云梦', '云横九派', '帘卷乾坤', '势连衡岳'];

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel(ID);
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

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function positions(mesh: THREE.Mesh) {
  const attr = mesh.geometry.getAttribute('position');
  assert.ok(attr, `${mesh.name} 缺少 position 属性`);
  return attr;
}

function vertexCount(mesh: THREE.Mesh) {
  return positions(mesh).count;
}

function standardMaterial(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material = mesh.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial, `${mesh.name} 应使用 PBR 标准材质`);
  return material;
}

/** Only consider one storey's column vertices (columns do not span across floors). */
function storeyBand(mesh: THREE.Mesh, tier: number) {
  const attr = positions(mesh);
  const lo = FLOOR_Y[tier] - 0.01;
  const hi = tier < FLOOR_Y.length - 1 ? FLOOR_Y[tier + 1] - 0.01 : Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxAbsX = 0;
  let maxAbsZ = 0;
  let count = 0;
  for (let i = 0; i < attr.count; i++) {
    const y = attr.getY(i);
    if (y < lo || y >= hi) continue;
    count++;
    minY = Math.min(minY, y);
    maxAbsX = Math.max(maxAbsX, Math.abs(attr.getX(i)));
    maxAbsZ = Math.max(maxAbsZ, Math.abs(attr.getZ(i)));
  }
  assert.ok(count > 0, `第 ${tier + 1} 层柱带不应为空`);
  return { minY, maxAbsX, maxAbsZ, count };
}

function assertFourfold(mesh: THREE.Mesh, tolerance = 0.012) {
  const b = bounds(mesh);
  assert.ok(Math.abs(b.min.x + b.max.x) < tolerance, `${mesh.name} 应在 X 方向居中`);
  assert.ok(Math.abs(b.min.z + b.max.z) < tolerance, `${mesh.name} 应在 Z 方向居中`);
  assert.ok(
    Math.abs(b.max.x - b.min.x - (b.max.z - b.min.z)) < tolerance,
    `${mesh.name} 的 X/Z 范围应一致（四望如一）`,
  );
}

// 1 ────────────────────────────────────────────────────────────────────────────
test('总高 51.4 m：5.0 m 黄色琉璃宝顶从 46.2 m 结构高度处起，红灯顶到 51.4 m', () => {
  withModel((model) => {
    const all = bounds(model.root);
    assert.ok(Math.abs(all.max.y - 5.14) < 0.004, `总高应为 5.14 u，实际 ${all.max.y}`);
    assert.ok(Math.abs(all.min.y) < 0.02, '台基与雕像应落地');
    assert.ok(Math.abs(all.max.y - all.min.y - 5.14) < 0.03);

    const finial = named(model, 'c08-gilded-copper-gourd-finial');
    const beacon = named(model, 'c11-red-aviation-obstruction-beacon');
    const finialBase = bounds(finial).min.y;
    assert.ok(Math.abs(finialBase - 4.62) < 0.012, `宝顶基座应为 46.2 m，实际 ${finialBase}`);
    assert.equal(finial.userData.finialHeightM, 5.0);
    assert.equal(finial.userData.documentedFinialHeightM, 5.0);
    assert.ok(
      Math.abs((bounds(finial).max.y - bounds(finial).min.y) * 10 - 5.0) <= 0.1,
      '宝顶本体实测高应约 5.0 m（0.50u）',
    );
    const combined = bounds(finial).union(bounds(beacon));
    assert.ok(Math.abs(combined.max.y - 5.14) < 0.004);
    assert.ok(Math.abs(combined.max.y - combined.min.y - 0.52) < 0.015, '宝顶本体+红灯合计包络为 0.52u，不是宝顶本体 5.2 m');
  });
});

// 2 ────────────────────────────────────────────────────────────────────────────
test('外柱轴网 30／22／22／22／18 m：二至四层同宽，纠正原先逐层等比收分', () => {
  withModel((model) => {
    const columns = named(model, 'c04-vermilion-gallery-columns');
    const measured: number[] = [];
    for (let tier = 0; tier < 5; tier++) {
      const band = storeyBand(columns, tier);
      // column cylinder bottom radius is 0.032; subtract it to recover the axis.
      const widthX = 2 * (band.maxAbsX - 0.032);
      const widthZ = 2 * (band.maxAbsZ - 0.032);
      assert.ok(
        Math.abs(widthX - COLUMN_AXES_M[tier] * UNIT) < 0.015,
        `第 ${tier + 1} 层外柱轴距 ${widthX.toFixed(3)} 应接近 ${COLUMN_AXES_M[tier] * UNIT}`,
      );
      assert.ok(Math.abs(widthX - widthZ) < 0.012, '每层柱网四向等宽');
      assert.ok(Math.abs(band.minY - FLOOR_Y[tier]) < 0.02, '柱脚应落在该层楼面');
      measured.push(Number(widthX.toFixed(2)));
    }
    assert.deepEqual(measured, [3, 2.2, 2.2, 2.2, 1.8]);
    assert.equal(COLUMN_AXES_M[1], COLUMN_AXES_M[3], '二至四层柱轴 22 m 不得逐层收缩');
    assert.ok(COLUMN_AXES_M[0] > COLUMN_AXES_M[1] && COLUMN_AXES_M[4] < COLUMN_AXES_M[1]);
  });
});

// 3 ────────────────────────────────────────────────────────────────────────────
test('楼层标高按实测：0／12.3／19.4／26.0／32.6 m，首层含 6 m 跑马廊夹层', () => {
  withModel((model) => {
    const columns = named(model, 'c04-vermilion-gallery-columns');
    const mins: number[] = [];
    for (let tier = 0; tier < 5; tier++) {
      const band = storeyBand(columns, tier);
      assert.ok(
        Math.abs(band.minY - FLOOR_Y[tier]) < 0.02,
        `第 ${tier + 1} 层柱脚 ${band.minY.toFixed(3)} 应对应 ${FLOOR_Y[tier].toFixed(3)}`,
      );
      mins.push(band.minY);
    }
    const relativeM = mins.map((y) => Number(((y - mins[0]) / UNIT).toFixed(1)));
    assert.deepEqual(relativeM, [0, 12.3, 19.4, 26, 32.6]);
    assert.equal(columns.userData.floorLevelsM?.length, 5);
  });
});

// 4 ────────────────────────────────────────────────────────────────────────────
test('每层 12 个翼角、五层共 60 个：4 主翼角 + 4 抱厦 ×2，顶层骑楼也计入', () => {
  withModel((model) => {
    let total = 0;
    const perTier: number[] = [];
    for (let tier = 1; tier <= 5; tier++) {
      const corners = named(model, `c09-golden-fishtail-corners-${tier}`);
      assert.equal(corners.userData.tier, tier);
      assert.equal(corners.userData.upturnedCornerCount, 12, `第 ${tier} 层应为 12 个翼角`);
      assert.equal(corners.userData.fishtailCount, 12);
      assert.equal(corners.userData.dragonHeadCount, 12);
      assert.ok(vertexCount(corners) > 2000, '翼角鱼尾与龙头应有实际几何');
      assertFourfold(corners);
      assert.ok(bounds(corners).min.y >= FLOOR_Y[tier - 1] - 0.01);
      total += corners.userData.upturnedCornerCount as number;
      perTier.push(corners.userData.upturnedCornerCount as number);
    }
    assert.deepEqual(perTier, [12, 12, 12, 12, 12]);
    assert.equal(total, 60, '5 层 × 12 个 = 60 个翼角（官方数字黄鹤楼）');
    const y1 = bounds(named(model, 'c09-golden-fishtail-corners-1')).max.y;
    const y5 = bounds(named(model, 'c09-golden-fishtail-corners-5')).min.y;
    assert.ok(y5 > 4.2 && y1 < 2, '翼角应随楼层上升，顶层骑楼翼角存在');
  });
});

// 5 ────────────────────────────────────────────────────────────────────────────
test('抱厦／骑楼：四个方向五层齐备共 20 座屋顶，顶层四座骑楼补上原有缺项', () => {
  withModel((model) => {
    const roofs = named(model, 'c06-flying-yellow-roofs');
    assert.equal(roofs.userData.tierCount, 5);
    assert.equal(roofs.userData.gableRoofCount, 20, '5 层 × 4 向 = 20 座抱厦');
    assert.equal(roofs.userData.gableRoofsPerTier, 4);
    assert.match(String(roofs.userData.topRoof), /攒尖/);
    assert.match(String(roofs.userData.topRoof), /骑楼/);

    const gableWalls = named(model, 'c05-gable-triangles-and-bargeboards');
    const gb = bounds(gableWalls);
    assert.ok(gb.min.y < 1.7, '首层也有抱厦山花');
    assert.ok(gb.max.y > 4.5, '顶层骑楼山花达到顶层高度');
    assert.ok(gb.max.x > 1.8 && gb.max.z > 1.8, '四面抱厦向外挑出');
    assertFourfold(gableWalls);

    // 顶层抱厦外角必须带有和下层一样的翼角饰（证明不是只补了三角形）。
    const topCorners = bounds(named(model, 'c09-golden-fishtail-corners-5'));
    assert.ok(topCorners.min.y > 4.2 && topCorners.max.y > 4.55);
    // 全部 5 层的翼角数量 12 已经包含每层 4 座抱厦 ×2。
  });
});

// 6 ────────────────────────────────────────────────────────────────────────────
test('八块匾额：顶层“黄鹤楼／北斗平临／楚天极目／南维高拱”与底层“气吞云梦／云横九派／帘卷乾坤／势连衡岳”，三层无旧匾', () => {
  withModel((model) => {
    const boards = named(model, 'c10-eight-lacquer-imperial-plaques');
    assert.deepEqual(boards.userData.topPlaques, TOP_INSCRIPTIONS);
    assert.deepEqual(boards.userData.groundPlaques, GROUND_INSCRIPTIONS);
    assert.equal(boards.userData.plaqueCount, 8);
    assert.equal(boards.userData.topTier, 5);
    assert.equal(boards.userData.groundTier, 1);
    assert.equal(boards.userData.inscriptionsAtTier3, false);

    const attr = positions(boards);
    let inBetween = 0;
    let topMin = Number.POSITIVE_INFINITY;
    let topMax = -Number.POSITIVE_INFINITY;
    let lowMin = Number.POSITIVE_INFINITY;
    let lowMax = -Number.POSITIVE_INFINITY;
    let topFrontMinX = Number.POSITIVE_INFINITY;
    let topFrontMaxX = -Number.POSITIVE_INFINITY;
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i);
      const y = attr.getY(i);
      const z = attr.getZ(i);
      if (y > 2.2 && y < 4.2) inBetween++;
      if (y > 4.2) {
        topMin = Math.min(topMin, y);
        topMax = Math.max(topMax, y);
        if (z > 1.2 && Math.abs(x) < 0.5) {
          topFrontMinX = Math.min(topFrontMinX, x);
          topFrontMaxX = Math.max(topFrontMaxX, x);
        }
      } else if (y < 2.2) {
        lowMin = Math.min(lowMin, y);
        lowMax = Math.max(lowMax, y);
      }
    }
    assert.equal(inBetween, 0, '三层旧匾位置不应再有匾额');
    assert.ok(Math.abs(topMax - topMin - 0.27) < 0.01, '顶层楼匾应高 2.7 m');
    assert.ok(Math.abs(topFrontMaxX - topFrontMinX - 0.55) < 0.01, '顶层楼匾应宽 5.5 m');
    assert.ok(lowMax < 1.9 && lowMin > 1.3, '底层门匾应在首层檐下');
    assert.ok(Math.abs(topMax - topMin - 0.27) < 0.01);

    const lacquer = standardMaterial(boards);
    assert.ok(lacquer.color.r < 0.02 && lacquer.color.g < 0.02, '匾额应为黑漆底');
    const frames = named(model, 'c10-gilt-plaque-frames');
    assert.ok(standardMaterial(frames).metalness > 0.6, '匾框应为鎏金');
    assert.ok(bounds(frames).max.y > 4.5);
  });
});

// 7 ────────────────────────────────────────────────────────────────────────────
test('每个飞檐翘角下悬 60 只青铜风铃：五层各 12 只，位于鱼尾下方', () => {
  withModel((model) => {
    let total = 0;
    for (let tier = 1; tier <= 5; tier++) {
      const bells = named(model, `c09-bronze-eave-bells-${tier}`);
      const corners = named(model, `c09-golden-fishtail-corners-${tier}`);
      assert.equal(bells.userData.bellCount, 12);
      total += bells.userData.bellCount as number;
      const bb = bounds(bells);
      const cb = bounds(corners);
      assert.ok(bb.max.y < cb.max.y, '铜铃应悬在翼角鱼尾下方');
      assert.ok(bb.min.y < cb.min.y, '铜铃应垂到角梁以下');
      assert.ok(bb.max.y - bb.min.y < 0.25, '铜铃体量应小巧');
      assertFourfold(bells);
      const bronze = standardMaterial(bells);
      assert.ok(bronze.metalness >= 0.6, '风铃应使用青铜材质');
      assert.ok(bronze.color.r > bronze.color.b * 1.5, '青铜应偏暖');
    }
    assert.equal(total, 60, '官方：每个飞檐翘角下悬铜铃，共 60 个翼角');
  });
});

// 8 ────────────────────────────────────────────────────────────────────────────
test('黄色琉璃葫芦宝顶：葫芦形双球、荷叶边基座（12 瓣）、5.0 m 高且粗糙度符合琉璃釉面', () => {
  withModel((model) => {
    const finial = named(model, 'c08-gilded-copper-gourd-finial');
    assert.equal(finial.userData.finialHeightM, 5.0);
    assert.equal(finial.userData.lotusPetals, 12);
    assert.ok(vertexCount(finial) > 800, '宝顶应有车削葫芦、莲瓣与珠饰的实体几何');
    const material = standardMaterial(finial);
    assert.equal(material.userData.pbrSurface, 'glazedCeramic');
    assert.notEqual(material.userData.pbrSurface, 'gildedMetal');
    assert.ok(material.metalness < 0.1, '黄色琉璃应为低金属度釉面，而不是鎏金铜');
    assert.ok(material.roughness >= 0.25 && material.roughness <= 0.45, '琉璃釉面粗糙度应在 0.25–0.45');
    assert.ok(material.color.r > material.color.g && material.color.g > material.color.b);
    const b = bounds(finial);
    assert.ok(Math.abs(b.min.y - 4.62) < 0.015);
    assert.ok(b.max.x - b.min.x > 0.3, '荷叶座应比葫芦颈宽');

    // 葫芦肩部 / 腰部 / 顶部应呈“宽—收—宽—收”的葫芦轮廓，而不是直筒。
    const attr = positions(finial);
    const widths: number[] = [];
    for (let band = 0; band < 5; band++) {
      const lo = 4.62 + (band * 0.52) / 5;
      const hi = 4.62 + ((band + 1) * 0.52) / 5;
      let maxR = 0;
      for (let i = 0; i < attr.count; i++) {
        const y = attr.getY(i);
        if (y < lo || y >= hi) continue;
        maxR = Math.max(maxR, Math.hypot(attr.getX(i), attr.getZ(i)));
      }
      widths.push(maxR);
    }
    assert.ok(widths[1] > widths[2] && widths[3] > widths[4], '葫芦中部应出现收腰轮廓');
  });
});

// 9 ────────────────────────────────────────────────────────────────────────────
test('宝顶顶端红色球形航空障碍灯：直径 0.8 m，夜间自发光', () => {
  withModel((model) => {
    const beacon = named(model, 'c11-red-aviation-obstruction-beacon');
    const b = bounds(beacon);
    assert.ok(Math.abs(b.max.x - b.min.x - 0.08) < 0.003, '灯球直径应为 0.8 m');
    assert.ok(Math.abs(b.max.y - b.min.y - 0.08) < 0.003);
    assert.ok(Math.abs(b.max.y - 5.14) < 0.004, '红灯应位于 51.4 m 的最高点');
    assert.equal(beacon.userData.diameterM, 0.8);
    assert.match(String(beacon.userData.color), /red/i);
    const red = standardMaterial(beacon);
    assert.ok(red.color.r > red.color.g * 4, '障碍灯应为红色');
    model.applyNightGlow(0);
    const day = red.emissiveIntensity;
    model.applyNightGlow(1);
    const night = red.emissiveIntensity;
    assert.ok(red.emissive.r > red.emissive.g * 4, '夜间自发光也应为红色');
    assert.ok(day <= 0.6 && night > 1.5 && night > day * 2.5, '航空障碍灯夜间应显著亮起');
  });
});

// 10 ───────────────────────────────────────────────────────────────────────────
test('彩画额枋：五层四面 60 块青绿彩画板与蓝绿边框，位于每层檐下', () => {
  withModel((model) => {
    const bandsMesh = named(model, 'c05-painted-frieze-bands');
    assert.equal(bandsMesh.userData.tierCount, 5);
    assert.equal(bandsMesh.userData.sidesPerTier, 4);
    assert.equal(bandsMesh.userData.panelsPerSide, 3);
    assert.equal(bandsMesh.userData.panelCount, 60);
    const jade = standardMaterial(bandsMesh);
    assert.ok(jade.color.g > jade.color.r && jade.color.g > jade.color.b, '彩画板应为青白（绿多于红蓝）');
    assert.ok(jade.roughness > 0.4);
    const bordersMesh = named(model, 'c05-painted-frieze-green-borders');
    const teal = standardMaterial(bordersMesh);
    assert.ok(teal.color.g > teal.color.r && teal.color.g > teal.color.b, '边框应为蓝绿');
    assert.ok(teal.color.g > teal.color.r * 3, '边框应为深蓝绿，对比青白板');
    const boundsBand = bounds(bandsMesh);
    assert.ok(boundsBand.min.y < 1.5 && boundsBand.max.y > 4.1, '彩画带应贯穿五层');
    assertFourfold(bandsMesh);
    assert.ok(vertexCount(bandsMesh) >= 600, '彩画板应有真实三维板件');
    assert.ok(vertexCount(bordersMesh) >= 600);
  });
});

// 11 ───────────────────────────────────────────────────────────────────────────
test('斗拱与雀替：五层四面 168 攒双层斗拱、84 处柱头雀替，青绿与朱红分明', () => {
  withModel((model) => {
    const dougong = named(model, 'c05-painted-dougong-eaves');
    assert.equal(dougong.userData.tiers, 5);
    assert.equal(dougong.userData.sidesPerTier, 4);
    assert.equal(dougong.userData.bracketClusterCount, 168, '12+10+8+6+6 每向 ×4 向 = 168 攒');
    assert.equal(dougong.userData.bracketTiers, 2);
    const teal = standardMaterial(dougong);
    assert.ok(teal.color.g > teal.color.r, '斗拱应施青绿彩画');
    assert.ok(vertexCount(dougong) > 5000, '斗拱应有多层弹出构件');
    assertFourfold(dougong);

    const queti = named(model, 'c05-carved-queti-column-brackets');
    const columns = named(model, 'c04-vermilion-gallery-columns');
    assert.equal(columns.userData.facadeColumnCount, 84);
    assert.equal(queti.userData.columnHeadBracketCount, columns.userData.facadeColumnCount);
    assert.equal(queti.userData.columnHeadBracketCount, 84, '各层柱头雀替一一对应');
    assert.ok(vertexCount(queti) > 4000);
    const red = standardMaterial(queti);
    assert.ok(red.color.r > red.color.g * 2, '雀替应为朱漆木作');
    assertFourfold(queti);
    assert.ok(bounds(queti).max.y > 4.0, '五层柱头都有雀替');
  });
});

// 12 ───────────────────────────────────────────────────────────────────────────
test('绿色琉璃瓦当／滴水收檐：248 个端头沿各层檐口排布，替换原金色方帽', () => {
  withModel((model) => {
    const wadang = named(model, 'c06-green-glazed-wadang-eave-ends');
    assert.equal(wadang.userData.eaveTileEndCount, 248);
    assert.match(String(wadang.userData.glaze), /green/i);
    const glaze = standardMaterial(wadang);
    assert.ok(glaze.color.g > glaze.color.r && glaze.color.g > glaze.color.b, '瓦当应为绿色琉璃');
    assert.ok(glaze.roughness < 0.5, '釉面应较光滑');
    assert.equal(glaze.userData.pbrSurface, 'glazedCeramic');
    assert.ok(vertexCount(wadang) > 5000, '248 个瓦当都应有实体');
    assertFourfold(wadang);
    assert.ok(bounds(wadang).min.y < 1.6 && bounds(wadang).max.y > 4.2);
  });
});

// 13 ───────────────────────────────────────────────────────────────────────────
test('三层花岗岩台基：5.6 m 台座（高度仍为未确认口径）、望柱石栏与四向踏道；红色台面以上才是主楼', () => {
  withModel((model) => {
    const podium = named(model, 'c01-snake-hill-granite-base');
    const pb = bounds(podium);
    assert.ok(Math.abs(pb.max.y - 0.56) < 0.01, '台基顶面应为 5.6 m');
    assert.ok(Math.abs(pb.min.x + 2.25) < 0.02 && Math.abs(pb.max.y - 0.56) < 0.02);
    assert.equal(podium.userData.stairFlights, 4);
    assert.equal(podium.userData.graniteTierCount, 3);
    assert.equal(podium.userData.platformTiers, 3);
    assert.equal('marbleTierCount' in podium.userData, false, '旧 marbleTierCount=2 应删除');
    assert.equal(podium.userData.terraceHeightM, 5.6);
    assert.equal(standardMaterial(podium).userData.pbrSurface, 'masonry');

    // Four stair flights actually exist in the ground geometry (not just metadata).
    const attr = positions(podium);
    const flights = { pz: 0, nz: 0, px: 0, nx: 0 };
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i);
      const y = attr.getY(i);
      const z = attr.getZ(i);
      if (y < 0.02) continue;
      if (z > 1.9 && Math.abs(x) < 0.6) flights.pz++;
      if (z < -1.9 && Math.abs(x) < 0.6) flights.nz++;
      if (x > 1.9 && Math.abs(z) < 0.6) flights.px++;
      if (x < -1.9 && Math.abs(z) < 0.6) flights.nx++;
    }
    assert.ok(flights.pz > 40, '南向踏道应有踏步几何');
    for (const key of ['nz', 'px', 'nx'] as const) {
      assert.ok(flights[key] > 40, `四向踏道缺 ${key}`);
    }

    const balustrade = named(model, 'c02-white-marble-podium-balustrade');
    const bb = bounds(balustrade);
    assert.ok(bb.max.y > 0.7, '望柱与栏板应高出平台');
    // The compact foreground stairs end at 2.14 u; the rail itself still reaches
    // 2.178 u on all four sides (4.36 m overall span), enclosing the 3.56 m granite terrace.
    assert.ok(bb.max.x > 2.15 && bb.max.z > 2.15, '栏杆应围绕整座石台');
    const stoneMat = standardMaterial(balustrade);
    assert.equal(stoneMat.userData.pbrSurface, 'masonry');
    assert.ok(Math.abs(stoneMat.color.r - stoneMat.color.g) < 0.1 && Math.abs(stoneMat.color.g - stoneMat.color.b) < 0.15);
    assert.ok(stoneMat.roughness > 0.4, '花岗岩石栏应为哑光石');
  });
});

// 14 ───────────────────────────────────────────────────────────────────────────
test('《黄鹤归来》铜雕：双鹤踏龟蛇（非单鹤圆球），5.1 m 铜雕位于正面台阶外岩座上', () => {
  withModel((model) => {
    const crane = named(model, 'c02-forecourt-bronze-crane');
    assert.equal(crane.userData.title, '黄鹤归来');
    assert.equal(crane.userData.craneCount, 2, '应为两只亭亭玉立的黄鹤');
    assert.equal(crane.userData.tortoiseCount, 1);
    assert.equal(crane.userData.snakeCount, 1);
    assert.equal(crane.userData.heightM, 5.1);
    const b = bounds(crane);
    assert.ok(b.max.z > 2.5, '铜雕应在正面台阶以外的岩座上（+Z 正面）');
    assert.ok(b.min.z > 2.0, '铜雕应在台阶前，而不是落在楼梯中央');
    assert.ok(b.min.y < 0.2 && b.max.y > 0.58, '铜雕应从岩座升起，顶端超出二层楼面');
    assert.ok(b.max.y - b.min.y > 0.42 && b.max.y - b.min.y < 0.66);
    assert.ok(b.max.x - b.min.x > 0.22, '双鹤左右分立应有一定展开宽度');
    assert.ok(vertexCount(crane) > 1500, '双鹤、龟、蛇与羽翼应为真实几何，不是三个方块');
    const bronze = standardMaterial(crane);
    assert.ok(bronze.metalness >= 0.6, '《黄鹤归来》为纯黄铜');
    assert.ok(bronze.color.r > bronze.color.b * 1.5);
  });
});

// 15 ───────────────────────────────────────────────────────────────────────────
test('四望如一：屋身、屋檐、彩画、匾额和翼角同时满足 X/Z 等宽与中心对称', () => {
  withModel((model) => {
    for (const name of [
      'c04-vermilion-gallery-columns',
      'c06-flying-yellow-roofs',
      'c05-painted-frieze-bands',
      'c05-gable-triangles-and-bargeboards',
      'c09-golden-fishtail-corners-1',
      'c09-golden-fishtail-corners-5',
    ]) {
      assertFourfold(named(model, name));
    }
    const boards = named(model, 'c10-eight-lacquer-imperial-plaques');
    // 西面底匾 3.5×1.5 m 是唯一有逐面尺寸的匾；另三面/顶层仍各自对称，由optimization专项测试逐块量。
    assert.equal((boards.userData.topPlaques as string[]).length, 4);
    assert.equal((boards.userData.groundPlaques as string[]).length, 4);
    assert.deepEqual(boards.userData.sides, ['west', 'north', 'east', 'south']);
  });
});

// 16 ───────────────────────────────────────────────────────────────────────────
test('外廊实测深度 3／3／2／2／2 m：首层抱厦门廊最宽，二层平座 3 m，三层以上 2 m', () => {
  withModel((model) => {
    const columns = named(model, 'c04-vermilion-gallery-columns');
    const walls = named(model, 'c03-red-lacquer-facade-walls');
    const depths: number[] = [];
    for (let tier = 0; tier < 5; tier++) {
      const c = storeyBand(columns, tier);
      const w = storeyBand(walls, tier);
      const colWidth = 2 * (c.maxAbsX - 0.032);
      const wallWidth = 2 * w.maxAbsX;
      const depthM = ((colWidth - wallWidth) / 2) * 10;
      assert.ok(
        Math.abs(depthM - GALLERY_DEPTHS_M[tier]) < 0.12,
        `第 ${tier + 1} 层外廊深 ${depthM.toFixed(2)} m 应为 ${GALLERY_DEPTHS_M[tier]} m`,
      );
      depths.push(Number(depthM.toFixed(2)));
    }
    assert.deepEqual(depths.map((d) => Math.round(d)), GALLERY_DEPTHS_M);
    assert.ok(depths[0] > depths[2] && depths[1] > depths[3]);
    for (const m of [walls, columns]) assertFourfold(m);
  });
});

// 17 ───────────────────────────────────────────────────────────────────────────
test('钢制格扇门窗：五层四面钢/铸铁窗棂，夜间玻璃透出暖色灯光', () => {
  withModel((model) => {
    const muntins = named(model, 'c05-lattice-window-muntins');
    const windows = named(model, 'c05-lattice-gallery-windows');
    assert.ok(vertexCount(muntins) > 1500, '窗棂应有立体钢格条');
    assert.ok(vertexCount(windows) > 200, '玻璃窗应有实体面');
    assert.ok(bounds(windows).max.y > 4.0 && bounds(windows).min.y < 1.0, '五层均应开窗');
    assertFourfold(windows);
    assertFourfold(muntins);

    const glass = standardMaterial(windows);
    assert.equal(glass.userData.pbrSurface, 'architecturalGlass');
    model.applyNightGlow(0);
    const day = glass.emissiveIntensity;
    model.applyNightGlow(1);
    const night = glass.emissiveIntensity;
    assert.ok(night > day * 4, '夜间窗格应有暖光');
    assert.ok(night > 0.8 && glass.emissive.r > glass.emissive.b * 2, '夜景发光应为暖黄');
    const steel = standardMaterial(muntins);
    assert.equal(steel.userData.pbrSurface, 'wroughtIron');
    assert.ok(steel.metalness >= 0.25 && steel.metalness <= 0.5, '钢/铸铁窗棂应有一定金属度');
    assert.ok(steel.roughness >= 0.4 && steel.roughness <= 0.55, '赭红漆钢窗棂粗糙度应在 0.4–0.55');
    assert.ok(steel.color.r > steel.color.g && steel.color.r > steel.color.b, '钢格扇应为赭红漆');
  });
});

// 18 ───────────────────────────────────────────────────────────────────────────
test('现实材质：金色琉璃瓦、朱红髹漆柱、深红木墙、黄色琉璃宝顶与青铜风铃', () => {
  withModel((model) => {
    const tile = standardMaterial(named(model, 'c06-flying-yellow-roofs'));
    assert.equal(tile.userData.pbrSurface, 'glazedCeramic');
    assert.ok(tile.color.r > tile.color.g && tile.color.g > tile.color.b, '琉璃瓦应为金黄');
    assert.ok(tile.roughness >= 0.25 && tile.roughness <= 0.5);
    assert.equal(tile.side, THREE.DoubleSide, '双面瓦面避免檐底漏面');

    const column = standardMaterial(named(model, 'c04-vermilion-gallery-columns'));
    assert.ok(column.color.r > column.color.g * 3, '柱应为朱红');
    assert.equal(column.userData.pbrSurface, 'lacquer');
    const wall = standardMaterial(named(model, 'c03-red-lacquer-facade-walls'));
    assert.ok(wall.color.r > wall.color.g && wall.color.g > wall.color.b, '墙应为深红漆作');
    assert.ok(wall.color.r < column.color.r, '墙色应比朱柱更深（阴影层次）');
    assert.ok(wall.roughness > column.roughness, '墙面应更哑光');

    const bronze = standardMaterial(named(model, 'c09-bronze-eave-bells-1'));
    assert.ok(bronze.metalness > 0.5 && bronze.roughness < 0.5);
    const glaze = standardMaterial(named(model, 'c08-gilded-copper-gourd-finial'));
    assert.equal(glaze.userData.pbrSurface, 'glazedCeramic');
    assert.ok(glaze.metalness < 0.1, '黄色琉璃宝顶应为低金属度釉面');
    assert.ok(glaze.roughness >= 0.25 && glaze.roughness <= 0.45, '琉璃釉面粗糙度应在 0.25–0.45');
    assert.ok(glaze.color.r > glaze.color.g && glaze.color.g > glaze.color.b, '宝顶应为黄色琉璃');
  });
});
