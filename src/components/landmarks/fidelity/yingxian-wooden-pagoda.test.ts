import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 应县木塔（佛宫寺释迦塔）现实细节专项测试
 * 资料：山西省文物局 / 应县人民政府 / 中国文化遗产研究院 2020 监测 / 王南实测图等（详见 audit.md）。
 * 所有断言都针对 buildArchitectureModel 真正生成的 THREE 对象（包围盒、顶点、射线、材质、userData 记录）。
 */

const ID = 'yingxian-wooden-pagoda';
const PREFIX = `${ID}:`;
type Built = ReturnType<typeof buildArchitectureModel>;

type StoreyBand = { storey: number; y0: number; y1: number; wallRadius: number };
type PlaqueRecord = {
  slug: string;
  text: string;
  storey: number;
  band: string;
  vertical: boolean;
  measured: boolean;
  center: number[];
  size: number[];
  documentedWidthM?: number;
  documentedHeightM?: number;
};

function withPagoda(run: (model: Built) => void) {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const obj = model.root.getObjectByName(PREFIX + name);
  assert.ok(obj instanceof THREE.Mesh, `缺少网格 ${name}`);
  return obj as THREE.Mesh;
}

function boxOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function sizeOf(object: THREE.Object3D) {
  return boxOf(object).getSize(new THREE.Vector3());
}

function positions(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position');
}

/** 某高度区间内顶点方位角的去重值（用于确认方形/八角形平面）。 */
function vertexAngles(mesh: THREE.Mesh, yMin: number, yMax: number) {
  const pos = positions(mesh);
  const set = new Set<string>();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < yMin || y > yMax) continue;
    set.add(Math.atan2(pos.getZ(i), pos.getX(i)).toFixed(2));
  }
  return [...set];
}

function plaquesOf(model: Built): PlaqueRecord[] {
  const mesh = named(model, 'c06-historic-plaques');
  const list = mesh.userData.plaques as PlaqueRecord[] | undefined;
  assert.ok(Array.isArray(list) && list.length > 0, '匾额记录缺失');
  return list;
}

test('通高 67.31 m，底层副阶檐柱环径 30.27 m，各层外檐柱均 24 根', () => {
  withPagoda((model) => {
    const full = sizeOf(model.root);
    assert.ok(Math.abs(full.y - 6.731) < 0.015, `通高应为 6.731 u（67.31 m），实际 ${full.y.toFixed(3)}`);
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const diameters = cols.userData.outerRingDiameterByStoreyM as number[];
    assert.ok(Math.abs(diameters[0] - 30.27) < 0.01, `首层副阶檐柱环径应为 30.27 m，实际 ${diameters[0]}`);
    assert.deepEqual(cols.userData.columnCountsByStorey, [24, 24, 24, 24, 24], '每层外槽 24 根柱子');
    // 八角柱网：首层外圈柱的顶点半径应该是 30.27 m / 2
    const radii = cols.userData.outerRingRadiiByStorey as number[];
    assert.ok(Math.abs(radii[0] * 2 - 3.027) < 0.0005);
  });
});

test('五明四暗六檐：5 条明层墙带、4 条暗层带、6 重檐，塔身自下而上逐层收分', () => {
  withPagoda((model) => {
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const bands = walls.userData.storeyBands as StoreyBand[];
    assert.equal(bands.length, 5, '外观五层明层');
    assert.deepEqual(bands.map((b) => b.storey), [1, 2, 3, 4, 5]);
    for (let i = 0; i < bands.length; i++) {
      assert.ok(bands[i].y1 - bands[i].y0 > 0.4, `第 ${i + 1} 层墙带高度应可见`);
      if (i > 0) {
        assert.ok(bands[i].y0 > bands[i - 1].y1, '明层之间应留出暗层与屋檐的位置');
        assert.ok(bands[i].wallRadius < bands[i - 1].wallRadius, '塔身上层应逐层收分');
      }
    }
    const balcony = named(model, 'c06-pingzuo-balconies-and-mezzanines');
    const mezz = (balcony.userData.balcony as { mezzanineBands: Array<{ y0: number; y1: number }> }).mezzanineBands;
    assert.equal(mezz.length, 4, '明层之间夹四层暗层');
    for (let i = 0; i < mezz.length; i++) {
      assert.ok(mezz[i].y1 > mezz[i].y0, `暗层 ${i + 1} 应有结构高度`);
      assert.ok(mezz[i].y0 > bands[i].y1 - 0.001 && mezz[i].y0 < bands[i + 1].y0 + 0.02);
    }
    const eaves = named(model, 'c07-six-tier-grey-tile-eaves').userData.eaves as {
      eaveCount: number;
      tiers: Array<{ bottomRadius: number }>;
    };
    assert.equal(eaves.eaveCount, 6, '五层明层加首层副阶形成六重檐');
    assert.equal(eaves.tiers.length, 6);
  });
});

test('双层石砌台基：下层方台边长 40.65 m、上层八角台总宽 35.47 m、合高 4.4 m', () => {
  withPagoda((model) => {
    const plinth = named(model, 'c01-two-tier-stone-plinth');
    const meta = plinth.userData.plinth as {
      lowerPlanSides: number;
      upperPlanSides: number;
      tierCount: number;
      lowerSquareSideM: number;
      upperOctagonWidthM: number;
      heightM: number;
    };
    assert.equal(meta.tierCount, 2);
    assert.equal(meta.lowerPlanSides, 4);
    assert.equal(meta.upperPlanSides, 8);
    assert.ok(Math.abs(meta.lowerSquareSideM - 40.65) < 0.01);
    assert.ok(Math.abs(meta.upperOctagonWidthM - 35.47) < 0.01);
    assert.ok(Math.abs(meta.heightM - 4.4) < 0.01);
    const box = boxOf(plinth);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.y - 0.44) < 0.01, `台基实际高度应 0.44 u，实为 ${size.y.toFixed(3)}`);
    assert.ok(Math.abs(size.x - 4.065) < 0.03, `下层方台边长应为 40.65 m（4.065 u）`);
    // 由真实顶点方向检查：下部是四边形，顶部是八边形
    assert.equal(vertexAngles(plinth, 0, 0.205).length, 4, '下层台基是方形');
    assert.equal(vertexAngles(plinth, 0.435, 0.441).length, 8, '上层台基是八角形');
  });
});

test('按梁思成实测的月台不对称：下层四面出月台，上层仅东、西、南三面，登地踏道只在南面', () => {
  withPagoda((model) => {
    const stairs = named(model, 'c02-two-tier-moon-platforms-and-stairs');
    const meta = stairs.userData.approaches as {
      lowerMoonPlatformCount: number;
      upperMoonPlatformCount: number;
      upperMoonPlatformSides: string[];
      northUpperMoonPlatformMissing: boolean;
      groundFlightCount: number;
      groundFlightSide: string;
      groundFlightSteps: number;
      upperFlankingStairFlightCount: number;
    };
    assert.equal(meta.lowerMoonPlatformCount, 4, '下层方台四面均出月台');
    assert.equal(meta.upperMoonPlatformCount, 3, '上层八角台仅东、西、南三面出月台（梁思成实测）');
    assert.deepEqual(meta.upperMoonPlatformSides, ['south', 'east', 'west']);
    assert.equal(meta.northUpperMoonPlatformMissing, true, '上层北面月台踏道均缺');
    assert.equal(meta.groundFlightCount, 1);
    assert.equal(meta.groundFlightSide, 'south');
    assert.equal(meta.groundFlightSteps, 5);
    assert.equal(meta.upperFlankingStairFlightCount, 6);

    const box = boxOf(stairs);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.z > size.x + 0.2, '南面月台最大 → 南北总深度大于东西');
    assert.ok(box.max.z + box.min.z > 0.2, '南面最大月台使南北轮廓不再对称');
    assert.ok(box.max.z > 2.6 && box.min.x < -2.2 && box.max.x > 2.2);
    const pos = positions(stairs);
    assert.ok(pos.count > 0);
    let eastLower = 0;
    let westLower = 0;
    let northLower = 0;
    let northUpper = 0;
    let groundNorth = 0;
    let groundSouth = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (x > 2.2 && Math.abs(z) < 0.6) eastLower++;
      if (x < -2.2 && Math.abs(z) < 0.6) westLower++;
      if (z < -2.2 && Math.abs(x) < 0.6) {
        northLower++;
        if (y > 0.4) northUpper++;
      }
      // 台体块只有 0 与 0.22/0.225/0.44 等水平顶点；0.02<y<0.18 的顶点属于低处踏道
      if (y > 0.02 && y < 0.18 && Math.abs(x) < 1) {
        if (z > 2.2) groundSouth++;
        if (z < -2.2) groundNorth++;
      }
    }
    assert.ok(eastLower > 0 && westLower > 0 && northLower > 0, '下层的东、西、北月台都应存在');
    assert.equal(northUpper, 0, '上层北面不应有月台');
    assert.equal(groundNorth, 0, '北面没有由地面登台的踏道');
    assert.ok(groundSouth > 0, '南面应有由地面登台的踏道');
    // 低处踏道只在南面：其余三面在 0.02<y<0.18 的范围内没有顶点
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 0.02 && y < 0.18) {
        assert.ok(pos.getZ(i) > 2.2, '由地面登台的踏道只能在南面');
        assert.ok(Math.abs(pos.getX(i)) < 0.85);
      }
    }
  });
});

test('台基转角有辽代角石与凸雕石狮（本模型在方台四角建出）', () => {
  withPagoda((model) => {
    const lions = named(model, 'c11-plinth-corner-stones-and-lions');
    const meta = lions.userData.cornerLions as { cornerStoneCount: number; stoneLionCount: number };
    assert.equal(meta.cornerStoneCount, 4);
    assert.equal(meta.stoneLionCount, 4);
    const box = boxOf(lions);
    assert.ok(box.max.y < 0.6 && box.max.y > 0.4, '石狮应在台基转角上方可见');
    const pos = positions(lions);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        let count = 0;
        for (let i = 0; i < pos.count; i++) {
          if (pos.getX(i) * sx > 2.0 && pos.getZ(i) * sz > 2.0 && pos.getY(i) > 0.33) count++;
        }
        assert.ok(count > 0, `角石与石狮应在 (${sx}, ${sz}) 转角上`);
      }
    }
  });
});

test('二层西南侧外槽北平柱向东北倾斜：斜率对应实测 576.4 mm 柱头偏移 / 2805 mm 柱高', () => {
  withPagoda((model) => {
    const lean = named(model, 'c10-leaning-second-storey-southwest-column');
    const pos = positions(lean);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      minY = Math.min(minY, pos.getY(i));
      maxY = Math.max(maxY, pos.getY(i));
    }
    const low = new THREE.Vector3();
    const high = new THREE.Vector3();
    let lowCount = 0;
    let highCount = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < minY + 0.02) {
        low.x += pos.getX(i);
        low.y += y;
        low.z += pos.getZ(i);
        lowCount++;
      }
      if (y > maxY - 0.02) {
        high.x += pos.getX(i);
        high.y += y;
        high.z += pos.getZ(i);
        highCount++;
      }
    }
    low.multiplyScalar(1 / lowCount);
    high.multiplyScalar(1 / highCount);
    assert.ok(low.x < 0 && low.z > 0, '柱脚应在西南侧（x<0, z>0）');
    assert.ok(high.x > low.x && high.z < low.z, '柱头应向东北（+x, -z）偏移');
    assert.ok(Math.abs(Math.abs(high.x - low.x) - Math.abs(high.z - low.z)) < 0.01, '倾角应沿正东北 45°');
    const slope = Math.hypot(high.x - low.x, high.z - low.z) / (high.y - low.y);
    assert.ok(Math.abs(slope - 0.5764 / 2.805) < 0.008, `倾斜斜率应约 0.2055，实际 ${slope.toFixed(4)}`);
    const meta = lean.userData.leaning as {
      measuredHeightM: number;
      measuredHeadOffsetM: number;
      storey: number;
      direction: string;
      modelledHeightWorld: number;
    };
    assert.equal(meta.storey, 2);
    assert.equal(meta.direction, 'northeast');
    assert.equal(meta.measuredHeightM, 2.805);
    assert.equal(meta.measuredHeadOffsetM, 0.5764);
    assert.ok(Math.abs(meta.modelledHeightWorld - 0.62) < 0.01);
    // 既有整体自西南向东北的偏移仍然保留：顶层中心应已偏向东北
    const spire = named(model, 'c09-iron-tasha-spire-and-chains');
    const spireCenter = boxOf(spire).getCenter(new THREE.Vector3());
    assert.ok(spireCenter.x > 0.02 && spireCenter.z < -0.01);
  });
});

test('三层南面外檐悬挂释迦塔竖匾，按实物 2.65 × 1.70 m 建模', () => {
  withPagoda((model) => {
    const p = plaquesOf(model).find((item) => item.text === '释迦塔');
    assert.ok(p, '缺少释迦塔匾');
    assert.equal(p.storey, 3, '释迦塔匾位于南面三层外檐');
    assert.equal(p.band, 'outer-eave');
    assert.equal(p.vertical, true, '释迦塔匾是竖匾');
    assert.equal(p.measured, true);
    assert.ok(Math.abs((p.documentedWidthM ?? 0) - 1.7) < 1e-6);
    assert.ok(Math.abs((p.documentedHeightM ?? 0) - 2.65) < 1e-6);
    assert.ok(p.size[1] / p.size[0] > 1.3, '竖匾高度应明显大于宽度');
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const band = (walls.userData.storeyBands as StoreyBand[])[2];
    assert.ok(p.center[1] > band.y0 && p.center[1] < band.y1, '匾额应挂在三层墙身高度内');
    assert.ok(p.center[2] > 0, '匾额应在南面（+z）');
    // 由真实射线确认匾面在三层外檐上，而不是只有数据记录
    const ray = new THREE.Raycaster(
      new THREE.Vector3(p.center[0], p.center[1], 4),
      new THREE.Vector3(0, 0, -1),
    );
    const hits = ray.intersectObject(model.root, true);
    const plaqueHit = hits.findIndex((h) => h.object.name.includes('c06-historic-plaques'));
    assert.ok(plaqueHit >= 0 && plaqueHit < 3, '从南侧外檐应能先击中释迦塔匾额');
  });
});

test('四层南面天下奇观居中、金城与雁塔分列左右；五层南面为峻极神工匾', () => {
  withPagoda((model) => {
    const plaques = plaquesOf(model);
    const tianxia = plaques.find((p) => p.text === '天下奇观');
    const jincheng = plaques.find((p) => p.text === '金城');
    const yanta = plaques.find((p) => p.text === '雁塔');
    const junji = plaques.find((p) => p.text === '峻极神工');
    assert.ok(tianxia && jincheng && yanta && junji);
    assert.equal(tianxia.storey, 4);
    assert.equal(junji.storey, 5);
    assert.equal(junji.vertical, false);
    assert.equal(junji.measured, true);
    assert.ok(Math.abs((junji.documentedWidthM ?? 0) - 3.8) < 1e-6);
    assert.ok(Math.abs((junji.documentedHeightM ?? 0) - 1.25) < 1e-6);
    assert.equal(tianxia.vertical, false);
    assert.equal(jincheng.vertical, true);
    assert.equal(yanta.vertical, true);
    assert.ok(jincheng.center[0] < tianxia.center[0], '金城匾在天下奇观左侧');
    assert.ok(yanta.center[0] > tianxia.center[0], '雁塔匾在天下奇观右侧');
    assert.ok(Math.abs(jincheng.center[1] - tianxia.center[1]) < 0.04);
    assert.ok(Math.abs(yanta.center[1] - tianxia.center[1]) < 0.04);
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const bands = walls.userData.storeyBands as StoreyBand[];
    assert.ok(tianxia.center[1] > bands[3].y0 && tianxia.center[1] < bands[3].y1, '天下奇观在四层外檐');
    assert.ok(junji.center[1] > bands[4].y0 && junji.center[1] < bands[4].y1, '峻极神工在五层外檐');
  });
});

test('南面九块匾额：二层天宫高耸与平座正直、一层天柱地轴、副阶明间万古观瞻', () => {
  withPagoda((model) => {
    const plaques = plaquesOf(model);
    assert.equal(plaques.length, 9, '应县木塔南面共九块匾额');
    const byText = new Map(plaques.map((p) => [p.text, p]));
    for (const text of ['释迦塔', '天下奇观', '金城', '雁塔', '峻极神工', '天宫高耸', '正直', '天柱地轴', '万古观瞻']) {
      assert.ok(byText.has(text), `缺少匾额 ${text}`);
    }
    assert.ok(plaques.every((p) => p.center[2] > 0), '九块匾额均在南面');
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const bands = walls.userData.storeyBands as StoreyBand[];
    const tiangong = byText.get('天宫高耸')!;
    assert.equal(tiangong.storey, 2);
    assert.equal(tiangong.band, 'outer-eave');
    assert.ok(tiangong.center[1] > bands[1].y0 && tiangong.center[1] < bands[1].y1);
    const zhengzhi = byText.get('正直')!;
    assert.equal(zhengzhi.storey, 2);
    assert.equal(zhengzhi.band, 'pingzuo-bracket');
    assert.equal(zhengzhi.vertical, true);
    assert.ok(zhengzhi.center[1] < bands[1].y0, '正直匾在二层平坐铺作下方');
    const tianzhu = byText.get('天柱地轴')!;
    assert.equal(tianzhu.storey, 1);
    assert.equal(tianzhu.band, 'outer-eave');
    assert.ok(tianzhu.center[1] > bands[0].y0 && tianzhu.center[1] < bands[0].y1);
    const wangu = byText.get('万古观瞻')!;
    assert.equal(wangu.storey, 1);
    assert.equal(wangu.band, 'veranda-lower-eave');
    assert.ok(wangu.center[2] > 1.5, '万古观瞻悬在副阶外檐明间，应比塔身墙面更靠外');
    const rootDoc = model.root.userData.yingxian as { documented: { southPlaqueCount: number } };
    assert.equal(rootDoc.documented.southPlaqueCount, 9);
  });
});

test('二至五层每面三间格子门：四个正面四扇、四个斜面两扇夹心柱，共 96 间', () => {
  withPagoda((model) => {
    const lattice = named(model, 'c06-lattice-door-muntins');
    const layout = lattice.userData.doorLayout as {
      upperStoreys: number[];
      baysPerFace: number;
      facesPerStorey: number;
      baysBuilt: number;
      cardinalLeafCount: number;
      diagonalLeafCount: number;
      diagonalCenterPost: boolean;
      cardinalFaces: number;
      diagonalFaces: number;
      cardinalLeafTotal: number;
      diagonalLeafTotal: number;
    };
    assert.deepEqual(layout.upperStoreys, [2, 3, 4, 5]);
    assert.equal(layout.baysPerFace, 3);
    assert.equal(layout.facesPerStorey, 8);
    assert.equal(layout.baysBuilt, 4 * 8 * 3, '二至五层 × 8 面 × 3 间 = 96 间');
    assert.equal(layout.cardinalLeafCount, 4, '四个正面每间四扇格子门');
    assert.equal(layout.diagonalLeafCount, 2, '四个斜面每间两扇格子门');
    assert.equal(layout.diagonalCenterPost, true, '斜面两扇之间立心柱');
    assert.equal(layout.cardinalFaces, 4);
    assert.equal(layout.diagonalFaces, 4);
    assert.equal(layout.cardinalLeafTotal, 64);
    assert.equal(layout.diagonalLeafTotal, 32);
    // 格扇从此前埋进墙里的状态改为真正做在墙面外：最底层格扇在二层以上
    const latticeBox = boxOf(lattice);
    assert.ok(latticeBox.min.y > 1.6, '首层不应出现上层格扇');
    assert.ok(latticeBox.max.y < 4.88 && latticeBox.max.y > 4.5);
  });
});

test('门窗从墙面提出可见：由南面向内射线先命中格扇与门窗，再命中墙体，窗面半径大于墙内切半径', () => {
  withPagoda((model) => {
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const bands = walls.userData.storeyBands as StoreyBand[];
    const win = named(model, 'c04-sanctuary-door-openings');
    const pos = positions(win);
    let maxR = 0;
    for (let i = 0; i < pos.count; i++) {
      maxR = Math.max(maxR, Math.hypot(pos.getX(i), pos.getZ(i)));
    }
    const apothem = bands[1].wallRadius * Math.cos(Math.PI / 8);
    assert.ok(maxR > apothem + 0.005, `门窗面应凸出墙内切圆，maxR=${maxR.toFixed(3)}, 墙面=${apothem.toFixed(3)}`);
    const ray = new THREE.Raycaster(new THREE.Vector3(0.01, 2.8, 4), new THREE.Vector3(0, 0, -1));
    const hits = ray.intersectObject(model.root, true);
    const latticeIdx = hits.findIndex((h) => h.object.name.endsWith(':c06-lattice-door-muntins'));
    const openingIdx = hits.findIndex((h) => h.object.name.endsWith(':c04-sanctuary-door-openings'));
    const wallIdx = hits.findIndex((h) => h.object.name.endsWith(':c03-octagonal-plaster-walls'));
    assert.ok(latticeIdx >= 0, '射线应命中三层格扇');
    assert.ok(openingIdx > latticeIdx, '格扇应排在门窗底衬之前');
    assert.ok(wallIdx > openingIdx, '门窗应在墙体之前被击中');
  });
});

test('底层仅南北两面装板门，其余六面为厚实封闭墙；首层无上层格扇', () => {
  withPagoda((model) => {
    const openings = named(model, 'c04-sanctuary-door-openings').userData.openings as {
      groundDoorFaces: string[];
      groundOpenBayCount: number;
    };
    assert.deepEqual(openings.groundDoorFaces, ['south', 'north']);
    assert.equal(openings.groundOpenBayCount, 2);
    const ground = named(model, 'c10-ground-floor-plank-doors');
    const meta = ground.userData.plankDoors as { faces: string[]; faceCount: number };
    assert.deepEqual(meta.faces, ['south', 'north']);
    assert.equal(meta.faceCount, 2);
    const gBox = boxOf(ground);
    assert.ok(gBox.max.y < 1.02, '板门属于首层');
    assert.ok(gBox.min.z < -1 && gBox.max.z > 1, '板门在南北两面');
    const gPos = positions(ground);
    for (let i = 0; i < gPos.count; i++) {
      assert.ok(Math.abs(gPos.getX(i)) < 0.5, '板门不应出现在东西两侧的厚墙上');
    }
    // 格扇层从二层（y≈1.62）以上才开始 → 首层六面确无格扇
    const lattice = named(model, 'c06-lattice-door-muntins');
    assert.ok(boxOf(lattice).min.y > 1.6);
  });
});

test('首层副阶下檐为全塔最宽一檐（六重檐），上檐收窄于下檐', () => {
  withPagoda((model) => {
    const eaves = named(model, 'c07-six-tier-grey-tile-eaves').userData.eaves as {
      eaveCount: number;
      widestTier: number;
      subEaveWiderThanUpperEave: boolean;
      tiers: Array<{ tier: number; kind: string; bottomRadius: number; y0: number }>;
    };
    assert.equal(eaves.eaveCount, 6);
    assert.equal(eaves.widestTier, 1);
    assert.equal(eaves.subEaveWiderThanUpperEave, true);
    assert.equal(eaves.tiers[0].kind, 'veranda-lower-eave');
    assert.ok(eaves.tiers[0].bottomRadius > eaves.tiers[1].bottomRadius, '副阶下檐应宽于一层上檐');
    for (let i = 1; i < eaves.tiers.length; i++) {
      assert.ok(eaves.tiers[i].bottomRadius < eaves.tiers[i - 1].bottomRadius, `第 ${i + 1} 檐应比下一檐收窄`);
    }
    assert.ok(eaves.tiers[0].y0 > 0.8 && eaves.tiers[0].y0 < 1.0, '副阶下檐应在首层明层下部');
  });
});

test('铁刹高约 11.81 m：七重相轮、八瓣莲座与宝盖、仰月、圆光、宝珠', () => {
  withPagoda((model) => {
    const spire = named(model, 'c09-iron-tasha-spire-and-chains');
    const meta = spire.userData.spire as {
      totalHeightM: number;
      xianglunCount: number;
      lotusPetals: number;
      hasBaogai: boolean;
      hasYangyue: boolean;
      hasYuanguang: boolean;
      hasBaozhu: boolean;
    };
    assert.equal(meta.xianglunCount, 7);
    assert.equal(meta.lotusPetals, 8);
    assert.equal(meta.hasBaogai, true);
    assert.equal(meta.hasYangyue, true);
    assert.equal(meta.hasYuanguang, true);
    assert.equal(meta.hasBaozhu, true);
    assert.ok(Math.abs(meta.totalHeightM - 11.81) < 0.01);
    const box = boxOf(spire);
    assert.ok(Math.abs(box.min.y - 5.55) < 0.02, '铁刹坐落于顶层攒尖之上');
    assert.ok(Math.abs(box.max.y - 6.731) < 0.01, '铁刹顶端应达通高');
    assert.ok(Math.abs(box.getSize(new THREE.Vector3()).y - 1.181) < 0.02);
  });
});

test('八条铁链自塔刹斜拉至顶层八角翼角：八个锚点绕塔心均布 45°', () => {
  withPagoda((model) => {
    const chain = named(model, 'c09-eight-iron-tension-chains');
    const meta = chain.userData.chains as { count: number; anchors: number[][] };
    assert.equal(meta.count, 8);
    assert.equal(meta.anchors.length, 8);
    const centre = meta.anchors.reduce(
      (acc, a) => [acc[0] + a[0] / 8, acc[1] + a[1] / 8, acc[2] + a[2] / 8] as number[],
      [0, 0, 0],
    );
    const angles = meta.anchors
      .map((a) => (Math.atan2(a[2] - centre[2], a[0] - centre[0]) * 180) / Math.PI)
      .map((a) => (a + 360) % 360)
      .sort((a, b) => a - b);
    for (let i = 0; i < angles.length; i++) {
      const next = angles[(i + 1) % angles.length] + (i === angles.length - 1 ? 360 : 0);
      assert.ok(Math.abs(next - angles[i] - 45) < 1.5, `铁链锚点应相差 45°，实际 ${angles[i].toFixed(1)} → ${next.toFixed(1)}`);
    }
    const box = boxOf(chain);
    assert.ok(box.min.y < 5.1 && box.max.y > 6.2, '铁链应从塔刹上部斜拉到顶层檐角');
    assert.ok(box.getSize(new THREE.Vector3()).x > 2.2 && box.getSize(new THREE.Vector3()).z > 2.2);
  });
});

test('二至五层平座围栏四圈：每侧三根斗子蜀柱、素面华版，共 96 个斗子', () => {
  withPagoda((model) => {
    const balcony = named(model, 'c06-pingzuo-balconies-and-mezzanines');
    const meta = balcony.userData.balcony as {
      railingStoreys: number[];
      railingStoreyCount: number;
      douziPostsPerSide: number;
      douziPostCount: number;
      plainHuaban: boolean;
    };
    assert.deepEqual(meta.railingStoreys, [2, 3, 4, 5]);
    assert.equal(meta.railingStoreyCount, 4);
    assert.equal(meta.douziPostsPerSide, 3);
    assert.equal(meta.douziPostCount, 3 * 8 * 4);
    assert.equal(meta.plainHuaban, true, '梁思成记：应县木塔平坐勾栏用斗子蜀柱，华版无华');
    // 实测衣架：二层栏杆顶接近 y0+0.178，几何里确实存在这些顶点
    const pos = positions(balcony);
    const ys = new Set<string>();
    for (let i = 0; i < pos.count; i++) ys.add(pos.getY(i).toFixed(2));
    assert.ok(ys.has((1.62 + 0.178).toFixed(2)), '二层寻杖高度位置应有围栏顶点');
    assert.ok(ys.has((1.62 + 0.066).toFixed(2)) || ys.has((1.62 + 0.03).toFixed(2)), '二层应有华版/地栿顶点');
  });
});

test('五层檐下密排斗拱：每侧 6 簇补间铺作、每簇 3 层出跳并带斜昂，记 54 种', () => {
  withPagoda((model) => {
    const dg = named(model, 'c05-dougong-bracket-tiers');
    const meta = dg.userData.dougong as {
      storeys: number;
      clustersPerSide: number;
      tiersPerCluster: number;
      slantedXiaAngPerCluster: number;
      documentedKinds: number;
      eaveClusterCount: number;
    };
    assert.equal(meta.storeys, 5);
    assert.equal(meta.clustersPerSide, 6);
    assert.equal(meta.tiersPerCluster, 3);
    assert.equal(meta.slantedXiaAngPerCluster, 1);
    assert.equal(meta.documentedKinds, 54, '全塔 54 种斗拱');
    assert.equal(meta.eaveClusterCount, 8 * 6 * 5);
    const box = boxOf(dg);
    assert.ok(box.min.y < 1.1 && box.max.y > 4.9, '首层至五层檐下均应布斗拱');
    const tris = dg.geometry.index ? dg.geometry.index.count / 3 : positions(dg).count / 3;
    assert.ok(tris > 10000, `斗拱应有充足几何细节，实为 ${Math.round(tris)} 三角形`);
  });
});

test('材质与瓦垄：青灰瓦顶、朱褐木构、灰褐石台基；每面 17 垄瓦、六檐共 816 垄', () => {
  withPagoda((model) => {
    const tile = named(model, 'c07-six-tier-grey-tile-eaves').material as THREE.MeshStandardMaterial;
    const tileHsl = { h: 0, s: 0, l: 0 };
    tile.color.getHSL(tileHsl);
    assert.ok(tileHsl.s < 0.2, `青灰瓦不应是高饱和色，实际 s=${tileHsl.s.toFixed(2)}`);
    assert.ok(tile.roughness > 0.5 && tile.roughness < 0.85);

    const timber = named(model, 'c04-timber-colonnade-pillars').material as THREE.MeshStandardMaterial;
    const woodHsl = { h: 0, s: 0, l: 0 };
    timber.color.getHSL(woodHsl);
    assert.ok(woodHsl.h > 0.01 && woodHsl.h < 0.08, `木构应为朱褐色温色，实际色相 ${woodHsl.h.toFixed(3)}`);
    assert.ok(woodHsl.s > 0.3, '木构应有明显赭红饱和度');

    const stone = named(model, 'c01-two-tier-stone-plinth').material as THREE.MeshStandardMaterial;
    const stoneHsl = { h: 0, s: 0, l: 0 };
    stone.color.getHSL(stoneHsl);
    assert.ok(stoneHsl.s < 0.25 && stone.roughness > 0.7, '台基应为粗糙低饱和灰褐石材');

    const ribs = named(model, 'c07-curved-tile-ribs');
    const ribMeta = ribs.userData.tileRibs as { ribsPerSide: number; roofTiers: number; totalRibs: number };
    assert.equal(ribMeta.ribsPerSide, 17);
    assert.equal(ribMeta.roofTiers, 6);
    assert.equal(ribMeta.totalRibs, 17 * 8 * 6);
    assert.ok(positions(ribs).count > 50000, '瓦垄应以真实曲面管件存在');
  });
});
