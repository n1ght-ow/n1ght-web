import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * Reality-anchored fidelity tests for 黄鹤楼主楼 (yellow-crane-tower) — v2 rebuild.
 *
 * Height datum (1 u = 10 m):
 * - 3-tier granite podium: y = 0 .. 0.48 u (4.8 m, calibrated from west-front photos vs 5.1 m bronze sculpture).
 * - 1F datum ±0.000: y = 0.48 u.
 * - Floor levels above 1F (黄鹤楼志): 0 / 12.3 / 19.4 / 26.0 / 32.6 m -> 0.48 / 1.71 / 2.42 / 3.08 / 3.74 u.
 * - Structure crown / finial base (+46.2 m above 1F): y = 5.10 u.
 * - 5.0 m yellow glazed gourd finial: y = 5.10 .. 5.60 u.
 * - Red aviation obstruction light (Ø0.8 m) top (+51.4 m above 1F): TOTAL_H = 5.62 u.
 */

const ID = 'yellow-crane-tower';
const PREFIX = `${ID}:`;
const UNIT = 0.1;
const PODIUM_H = 0.48;
const FINIAL_BASE_Y = PODIUM_H + 46.2 * UNIT; // 5.10
const TOTAL_H = PODIUM_H + 51.4 * UNIT; // 5.62

const FLOOR_LEVELS_M = [0, 12.3, 19.4, 26.0, 32.6];
const COLUMN_AXES_M = [30, 22, 22, 22, 18];
const COL_BOTTOM_R = [0.035, 0.030, 0.030, 0.030, 0.027];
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

function storeyBand(mesh: THREE.Mesh, tier: number, padLo = -0.01) {
  const attr = positions(mesh);
  const lo = FLOOR_Y[tier] + padLo;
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

// 1
test('主楼自 1F 起高 51.4 m（含 4.8 m 台基总高 5.62 u）：5.0 m 黄色琉璃宝顶从 5.10 u 起，红灯顶到 5.62 u', () => {
  withModel((model) => {
    const all = bounds(model.root);
    assert.ok(Math.abs(all.max.y - TOTAL_H) < 0.004, `总高应为 ${TOTAL_H} u，实际 ${all.max.y}`);
    assert.ok(Math.abs(all.min.y) < 0.02, '台基与雕像应落地');
    assert.ok(Math.abs(all.max.y - PODIUM_H - 5.14) < 0.005, '1F ±0.000 至红灯顶应精确为 51.4 m');

    const finial = named(model, 'c08-gilded-copper-gourd-finial');
    const beacon = named(model, 'c11-red-aviation-obstruction-beacon');
    const finialBase = bounds(finial).min.y;
    assert.ok(Math.abs(finialBase - FINIAL_BASE_Y) < 0.012, `宝顶基座应为 ${FINIAL_BASE_Y} u，实际 ${finialBase}`);
    assert.equal(finial.userData.finialHeightM, 5.0);
    assert.equal(finial.userData.documentedFinialHeightM, 5.0);
    assert.ok(
      Math.abs((bounds(finial).max.y - bounds(finial).min.y) * 10 - 5.0) <= 0.1,
      '宝顶本体实测高应约 5.0 m（0.50u）',
    );
    const combined = bounds(finial).union(bounds(beacon));
    assert.ok(Math.abs(combined.max.y - TOTAL_H) < 0.004);
    assert.ok(Math.abs(combined.max.y - combined.min.y - 0.52) < 0.015, '宝顶本体+红灯合计包络为 0.52u');
  });
});

// 2
test('外柱轴网 30／22／22／22／18 m：二至四层同宽，四望如一', () => {
  withModel((model) => {
    const columns = named(model, 'c04-vermilion-gallery-columns');
    const measured: number[] = [];
    for (let tier = 0; tier < 5; tier++) {
      const band = storeyBand(columns, tier);
      const widthX = 2 * (band.maxAbsX - COL_BOTTOM_R[tier]);
      const widthZ = 2 * (band.maxAbsZ - COL_BOTTOM_R[tier]);
      assert.ok(
        Math.abs(widthX - COLUMN_AXES_M[tier] * UNIT) < 0.015,
        `第 ${tier + 1} 层外柱轴距 ${widthX.toFixed(3)} 应接近 ${COLUMN_AXES_M[tier] * UNIT}`,
      );
      assert.ok(Math.abs(widthX - widthZ) < 0.012, '每层柱网四向等宽');
      assert.ok(Math.abs(band.minY - FLOOR_Y[tier]) < 0.02, '柱脚应落在该层楼面');
      measured.push(Number(widthX.toFixed(2)));
    }
    assert.deepEqual(measured, [3, 2.2, 2.2, 2.2, 1.8]);
  });
});

// 3
test('楼层标高按实测：0／12.3／19.4／26.0／32.6 m（相对 1F 台面 0.48 u）', () => {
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

// 4
test('每层 12 个翼角、五层共 60 个：4 主翼角 + 4 抱厦 ×2', () => {
  withModel((model) => {
    let total = 0;
    const perTier: number[] = [];
    for (let tier = 1; tier <= 5; tier++) {
      const corners = named(model, `c09-golden-fishtail-corners-${tier}`);
      assert.equal(corners.userData.tier, tier);
      assert.equal(corners.userData.upturnedCornerCount, 12, `第 ${tier} 层应为 12 个翼角`);
      assert.equal(corners.userData.fishtailCount, 12);
      assert.equal(corners.userData.dragonHeadCount, 12);
      assert.ok(vertexCount(corners) > 1500, '翼角鱼尾与龙头应有实际几何');
      assertFourfold(corners);
      assert.ok(bounds(corners).min.y >= FLOOR_Y[tier - 1] - 0.01);
      total += corners.userData.upturnedCornerCount as number;
      perTier.push(corners.userData.upturnedCornerCount as number);
    }
    assert.deepEqual(perTier, [12, 12, 12, 12, 12]);
    assert.equal(total, 60);
    const y1 = bounds(named(model, 'c09-golden-fishtail-corners-1')).max.y;
    const y5 = bounds(named(model, 'c09-golden-fishtail-corners-5')).min.y;
    assert.ok(y5 > 4.2 && y1 < 2.0, '翼角应随楼层上升至顶层骑楼');
  });
});

// 5
test('水平宽大抱厦／歇山骑楼：五层四向共 20 座，顶层攒尖顶 + 四座骑楼带展翼博风板', () => {
  withModel((model) => {
    const roofs = named(model, 'c06-flying-yellow-roofs');
    assert.equal(roofs.userData.tierCount, 5);
    assert.equal(roofs.userData.gableRoofCount, 20);
    assert.equal(roofs.userData.gableRoofsPerTier, 4);
    assert.match(String(roofs.userData.topRoof), /攒尖/);
    assert.match(String(roofs.userData.topRoof), /骑楼/);

    const qilouWings = named(model, 'c05-gable-triangles-and-bargeboards');
    const wb = bounds(qilouWings);
    assert.ok(wb.min.y > 4.35 && wb.max.y < 4.70, '5F 博风翼板应位于顶层大匾两侧、骑楼屋檐下');
    assertFourfold(qilouWings);
    const beasts = named(model, 'c07-ridge-chiwen-beasts');
    assert.ok(vertexCount(beasts) > 1000, '各层抱厦正脊两端应设金色正吻');
    assertFourfold(beasts);
    const topCorners = bounds(named(model, 'c09-golden-fishtail-corners-5'));
    assert.ok(topCorners.min.y > 4.1 && topCorners.max.y > 4.7);
  });
});

// 6
test('八块匾额：顶层 5.5×2.7 m 与底层檐下门匾（西面 3.5×1.5 m），三层无旧匾', () => {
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
      if (y > 1.8 && y < 4.1) inBetween++;
      if (y > 4.1) {
        topMin = Math.min(topMin, y);
        topMax = Math.max(topMax, y);
        if (z > 0.9 && Math.abs(x) < 0.5) {
          topFrontMinX = Math.min(topFrontMinX, x);
          topFrontMaxX = Math.max(topFrontMaxX, x);
        }
      } else {
        lowMin = Math.min(lowMin, y);
        lowMax = Math.max(lowMax, y);
      }
    }
    assert.equal(inBetween, 0, '二至四层不应有旧匾');
    assert.ok(Math.abs(topMax - topMin - 0.27) < 0.01, '顶层楼匾应高 2.7 m');
    assert.ok(Math.abs(topFrontMaxX - topFrontMinX - 0.55) < 0.01, '顶层楼匾应宽 5.5 m');
    assert.ok(lowMin > 0.9 && lowMax < 1.25, '底层门匾应悬于 1F 抱厦檐下额枋处');
    assert.ok(standardMaterial(boards).color.r < 0.02, '匾额应为黑漆底');
    assert.ok(standardMaterial(named(model, 'c10-gilt-plaque-frames')).metalness > 0.6, '匾框应为鎏金');
  });
});

// 7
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
      assertFourfold(bells);
      const bronze = standardMaterial(bells);
      assert.ok(bronze.metalness >= 0.6 && bronze.color.r > bronze.color.b * 1.5);
    }
    assert.equal(total, 60);
  });
});

// 8
test('黄色琉璃葫芦宝顶：双球轮廓、连续荷叶边基座（16 瓣）、5.0 m 高，glazedCeramic 釉面', () => {
  withModel((model) => {
    const finial = named(model, 'c08-gilded-copper-gourd-finial');
    assert.equal(finial.userData.finialHeightM, 5.0);
    assert.equal(finial.userData.lotusPetals, 16);
    assert.ok(vertexCount(finial) > 800);
    const material = standardMaterial(finial);
    assert.equal(material.userData.pbrSurface, 'glazedCeramic');
    assert.ok(material.metalness < 0.1 && material.roughness >= 0.25 && material.roughness <= 0.55);
    assert.ok(material.color.r > material.color.g && material.color.g > material.color.b);
    const b = bounds(finial);
    assert.ok(Math.abs(b.min.y - FINIAL_BASE_Y) < 0.015);
    assert.ok(b.max.x - b.min.x > 0.4);

    const attr = positions(finial);
    const widths: number[] = [];
    for (let band = 0; band < 5; band++) {
      const lo = FINIAL_BASE_Y + (band * 0.5) / 5;
      const hi = FINIAL_BASE_Y + ((band + 1) * 0.5) / 5;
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

// 9
test('宝顶顶端红色球形航空障碍灯：直径 0.8 m，夜间自发光', () => {
  withModel((model) => {
    const beacon = named(model, 'c11-red-aviation-obstruction-beacon');
    const b = bounds(beacon);
    assert.ok(Math.abs(b.max.x - b.min.x - 0.08) < 0.003);
    assert.ok(Math.abs(b.max.y - b.min.y - 0.08) < 0.003);
    assert.ok(Math.abs(b.max.y - TOTAL_H) < 0.004);
    assert.equal(beacon.userData.diameterM, 0.8);
    const red = standardMaterial(beacon);
    assert.ok(red.color.r > red.color.g * 4);
    model.applyNightGlow(0);
    const day = red.emissiveIntensity;
    model.applyNightGlow(1);
    const night = red.emissiveIntensity;
    assert.ok(day <= 0.6 && night > 1.5 && night > day * 2.5);
  });
});

// 10
test('彩画额枋、斗拱、斜出撑拱与深青绿封闭望板', () => {
  withModel((model) => {
    const bandsMesh = named(model, 'c05-painted-frieze-bands');
    assert.equal(bandsMesh.userData.panelCount, 60);
    const jade = standardMaterial(bandsMesh);
    assert.ok(jade.color.g > jade.color.r && jade.color.g > jade.color.b);
    const bordersMesh = named(model, 'c05-painted-frieze-green-borders');
    const teal = standardMaterial(bordersMesh);
    assert.ok(teal.color.g > teal.color.r * 3);
    assertFourfold(bandsMesh);

    const dougong = named(model, 'c05-painted-dougong-eaves');
    assert.equal(dougong.userData.bracketClusterCount, 168);
    assert.ok(vertexCount(dougong) > 5000);
    assertFourfold(dougong);

    const struts = named(model, 'c05-diagonal-chenggong-struts');
    assert.ok(vertexCount(struts) > 5000, '斜出撑拱应覆盖五层外柱');
    assertFourfold(struts);

    const soffits = named(model, 'c06-deep-green-eave-soffits');
    const soffitMat = standardMaterial(soffits);
    assert.ok(soffitMat.roughness >= 0.85, '深青绿望板应为哑光');
    assert.ok(soffitMat.color.g > soffitMat.color.r);

    const queti = named(model, 'c05-carved-queti-column-brackets');
    const columns = named(model, 'c04-vermilion-gallery-columns');
    assert.equal(queti.userData.columnHeadBracketCount, columns.userData.facadeColumnCount);
  });
});

// 11
test('三层花岗岩台基（0..0.48 u）、西面双跑仪阶、裸露岩座与《黄鹤归来》铜雕', () => {
  withModel((model) => {
    const podium = named(model, 'c01-snake-hill-granite-base');
    const pb = bounds(podium);
    assert.ok(Math.abs(pb.max.y - PODIUM_H) < 0.01);
    assert.equal(podium.userData.stairFlights, 4);
    assert.equal(podium.userData.graniteTierCount, 3);
    assert.equal(podium.userData.platformTiers, 3);
    assert.equal('marbleTierCount' in podium.userData, false);
    assert.equal(standardMaterial(podium).userData.pbrSurface, 'masonry');

    const balustrade = named(model, 'c02-white-marble-podium-balustrade');
    const bb = bounds(balustrade);
    assert.ok(bb.max.y > PODIUM_H + 0.16);
    assert.equal(standardMaterial(balustrade).userData.pbrSurface, 'masonry');

    const rock = named(model, 'c02-snake-hill-rock-outcrop');
    assert.ok(bounds(rock).max.z > 2.2);

    const crane = named(model, 'c02-forecourt-bronze-crane');
    assert.equal(crane.userData.title, '黄鹤归来');
    assert.equal(crane.userData.craneCount, 2);
    assert.equal(crane.userData.tortoiseCount, 1);
    assert.equal(crane.userData.snakeCount, 1);
    assert.equal(crane.userData.heightM, 5.1);
    const cb = bounds(crane);
    assert.ok(cb.min.z > 2.0 && cb.max.z > 2.3);
    assert.ok(cb.max.y - cb.min.y > 0.45 && cb.max.y - cb.min.y < 0.65);
    assert.ok(vertexCount(crane) > 1500);
    const bronze = standardMaterial(crane);
    assert.ok(bronze.metalness >= 0.6 && bronze.color.r > bronze.color.b * 1.5);
  });
});

// 12
test('外廊实测深度 3／3／2／2／2 m 与钢制格扇门窗夜间暖光', () => {
  withModel((model) => {
    const columns = named(model, 'c04-vermilion-gallery-columns');
    const walls = named(model, 'c03-red-lacquer-facade-walls');
    const depths: number[] = [];
    for (let tier = 0; tier < 5; tier++) {
      const c = storeyBand(columns, tier);
      // Sample only the bottom vertex ring of each storey's core box (the top ring overlaps the next storey's slab).
      const wallAttr = positions(walls);
      let wallMaxX = 0;
      for (let i = 0; i < wallAttr.count; i++) {
        if (Math.abs(wallAttr.getY(i) - FLOOR_Y[tier]) < 0.015) {
          wallMaxX = Math.max(wallMaxX, Math.abs(wallAttr.getX(i)));
        }
      }
      assert.ok(wallMaxX > 0.5, `第 ${tier + 1} 层核心墙底圈不应为空`);
      const colWidth = 2 * (c.maxAbsX - COL_BOTTOM_R[tier]);
      const wallWidth = 2 * wallMaxX;
      depths.push(Math.round(((colWidth - wallWidth) / 2) * 10));
    }
    assert.deepEqual(depths, GALLERY_DEPTHS_M);

    const muntins = named(model, 'c05-lattice-window-muntins');
    const windows = named(model, 'c05-lattice-gallery-windows');
    assert.ok(vertexCount(muntins) > 3000);
    assertFourfold(windows);
    assertFourfold(muntins);
    const glass = standardMaterial(windows);
    assert.equal(glass.userData.pbrSurface, 'architecturalGlass');
    model.applyNightGlow(0);
    const day = glass.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(glass.emissiveIntensity > day * 4 && glass.emissiveIntensity > 0.8);
    const steel = standardMaterial(muntins);
    assert.equal(steel.userData.pbrSurface, 'wroughtIron');
    assert.ok(steel.metalness >= 0.25 && steel.metalness <= 0.5);
  });
});

// 13
test('现实材质：琥珀金黄琉璃瓦、赭红柱、深影红内墙、黄色琉璃宝顶与青铜风铃', () => {
  withModel((model) => {
    const tile = standardMaterial(named(model, 'c06-flying-yellow-roofs'));
    assert.equal(tile.userData.pbrSurface, 'glazedCeramic');
    assert.ok(tile.color.r > tile.color.g && tile.color.g > tile.color.b);
    assert.ok(tile.roughness >= 0.25 && tile.roughness <= 0.55);
    assert.equal(tile.side, THREE.FrontSide);

    const column = standardMaterial(named(model, 'c04-vermilion-gallery-columns'));
    assert.equal(column.userData.pbrSurface, 'timber');
    assert.ok(column.color.r > column.color.g * 2);
    const wall = standardMaterial(named(model, 'c03-red-lacquer-facade-walls'));
    assert.ok(wall.color.r < column.color.r && wall.roughness > column.roughness);

    const bronze = standardMaterial(named(model, 'c09-bronze-eave-bells-1'));
    assert.ok(bronze.metalness > 0.5 && bronze.roughness < 0.5);
    const glaze = standardMaterial(named(model, 'c08-gilded-copper-gourd-finial'));
    assert.equal(glaze.userData.pbrSurface, 'glazedCeramic');
    assert.ok(glaze.metalness < 0.1);
    const wadang = standardMaterial(named(model, 'c06-golden-wadang-eave-ends'));
    assert.equal(wadang.userData.pbrSurface, 'glazedCeramic');
    assert.ok(wadang.color.r > wadang.color.g && wadang.color.g > wadang.color.b, '瓦当应为金黄琉璃');
    assert.ok(named(model, 'c06-teal-eave-fascia-trim'), '应包含深青绿连檐木/飞椽头饰带');
  });
});
