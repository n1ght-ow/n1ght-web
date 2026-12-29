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

test('通高 67.31 m，底层总面阔 30.27 m（对边），各层外檐柱均 24 根', () => {
  withPagoda((model) => {
    const full = sizeOf(model.root);
    assert.ok(Math.abs(full.y - 6.731) < 0.015, `通高应为 6.731 u（67.31 m），实际 ${full.y.toFixed(3)}`);
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const spans = cols.userData.outerRingAcrossFlatsMByStorey as number[];
    assert.ok(Math.abs(spans[0] - 30.27) < 0.02, `首层副阶柱圈对边总宽应为 30.27 m，实际 ${spans[0]}`);
    assert.deepEqual(cols.userData.columnCountsByStorey, [24, 24, 24, 24, 24], '每层外槽 24 根柱子');
    const groundRings = cols.userData.groundColumnRings as Array<{ role: string; acrossFlatsM: number; vertexRadius: number }>;
    assert.ok(Math.abs(groundRings[1].acrossFlatsM - 23.36) < 0.02, '首层通面阔（不含副阶）23.36 m 落外槽柱圈');
    // 八角柱网：顶点半径 R 换算对边总宽 W=2R cos(π/8)；不再是 30.27 当外接直径
    const radii = cols.userData.outerRingRadiiByStorey as number[];
    assert.ok(Math.abs(radii[0] - 1.6382) < 0.001);
    assert.ok(Math.abs(radii[0] * 2 * Math.cos(Math.PI / 8) * 10 - 30.27) < 0.02);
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

test('台基上下两层每转角均有角石与石狮：下层 4 + 上层 8 = 12 套', () => {
  withPagoda((model) => {
    const lions = named(model, 'c11-plinth-corner-stones-and-lions');
    const meta = lions.userData.cornerLions as { cornerStoneCount: number; stoneLionCount: number; upperCornerAzimuthDeg?: number[] };
    assert.equal(meta.cornerStoneCount, 12, '下层4角 + 上层八角8角，每角一套角石');
    assert.equal(meta.stoneLionCount, 12, '下层4 + 上层8 = 12 套石狮');
    assert.equal(meta.upperCornerAzimuthDeg?.length, 8, '上层八角顶点的 8 个方位');
    const box = boxOf(lions);
    assert.ok(box.max.y < 0.8 && box.max.y > 0.65, '上层角石与石狮应高出上层台面（y .44 u）');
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
    // 上层八角每个顶点方向都有 y>.44 u 的角石/石狮顶点（不是只在数据里加数）。
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + (k / 8) * Math.PI * 2;
      let count = 0;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) <= 0.44) continue;
        const along = pos.getX(i) * Math.cos(a) + pos.getZ(i) * Math.sin(a);
        const across = -pos.getX(i) * Math.sin(a) + pos.getZ(i) * Math.cos(a);
        if (along > 1.7 && Math.abs(across) < 0.2) count++;
      }
      assert.ok(count > 0, `上层八角 ${((a * 180) / Math.PI).toFixed(1)}° 顶点应有角石/石狮`);
    }
  });
});

test('二层西南倾斜柱按实测：柱高 2.805 m、底径 0.600 m、柱头东北偏 0.5764 m', () => {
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
      modelledHeadOffsetWorld: number;
      modelledBaseDiameterM: number;
    };
    assert.equal(meta.storey, 2);
    assert.equal(meta.direction, 'northeast');
    assert.equal(meta.measuredHeightM, 2.805);
    assert.equal(meta.measuredHeadOffsetM, 0.5764);
    assert.ok(Math.abs(meta.modelledHeightWorld - 0.2805) < 0.002, '倾斜柱本体高按实测量 2.805 m，不再随示意层高 6.2 m');
    assert.ok(Math.abs(meta.modelledHeadOffsetWorld - 0.05764) < 0.0005, '柱头水平偏移按实测 576.4 mm');
    assert.ok(Math.abs(meta.modelledBaseDiameterM - 0.600) < 0.001, '柱底径 600 mm');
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

test('二至五层原状：仅四正面当心间 16 间格子门，其余 80 间为篱笆抹灰墙', () => {
  withPagoda((model) => {
    const lattice = named(model, 'c06-lattice-door-muntins');
    const layout = lattice.userData.doorLayout as {
      upperStoreys: number[];
      baysPerFace: number;
      facesPerStorey: number;
      baysBuilt: number;
      wallBaysBuilt: number;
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
    assert.equal(layout.baysBuilt, 16, '二至五层 × 4 个正面当心间 = 16 间格子门');
    assert.equal(layout.wallBaysBuilt, 80, '二至五层 × 20 间 = 80 间篱笆抹灰墙');
    assert.equal(layout.cardinalLeafCount, 4, '四个正面每间四扇格子门');
    assert.equal(layout.diagonalLeafCount, 0, '四个斜面原状不做格扇');
    assert.equal(layout.diagonalCenterPost, false, '斜面不再立格扇心柱');
    assert.equal(layout.cardinalFaces, 4);
    assert.equal(layout.diagonalFaces, 4);
    assert.equal(layout.cardinalLeafTotal, 64);
    assert.equal(layout.diagonalLeafTotal, 0);
    assert.equal(positions(lattice).count, 16 * 10 * 24, '实际几何只保留 16 个当心间格扇间（每间 10 个框/梃盒）');
    const openings = named(model, 'c04-sanctuary-door-openings').userData.openings as { upperBaysPerStorey: number };
    assert.equal(openings.upperBaysPerStorey, 4, '每层只留四个正面当心间门窗');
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

test('铁塔刹相轮五重，层层向上渐小', () => {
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
    assert.equal(meta.xianglunCount, 5);
    assert.equal(meta.lotusPetals, 18);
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

test('八条铁链 1933 已不拉接：垂挂刹旁，不连顶层八翼角', () => {
  withPagoda((model) => {
    const chain = named(model, 'c09-eight-iron-tension-chains');
    const meta = chain.userData.chains as { count: number; dangling: boolean; roofCornerAnchors: number };
    assert.equal(meta.count, 8);
    assert.equal(meta.dangling, true, '1933 所见铁链已经不拉接，只垂挂刹旁');
    assert.equal(meta.roofCornerAnchors, 0, '不再锚到顶层八个翼角');
    const box = boxOf(chain);
    assert.ok(box.min.y > 5.5, '链下端仍垂在刹旁（约 5.73 u），不再落到翼角 5.04 u');
    assert.ok(box.max.y < 6.5, '链上端仍系在刹身上部（约 6.40 u）');
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.x < 0.6 && size.z < 0.6, `垂链应收在刹旁，不再横跨 2.44 u 到翼角（实际 ${size.x.toFixed(2)}×${size.z.toFixed(2)}）`);
    const pos = positions(chain);
    let maxR = 0;
    for (let i = 0; i < pos.count; i++) maxR = Math.max(maxR, Math.hypot(pos.getX(i), pos.getZ(i)));
    assert.ok(maxR < 0.25, `链几何应在刹轴半径 0.25 u 内，不与半径约 1.36 u 的翼角相接（实际 ${maxR.toFixed(3)}）`);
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

test('下昂只在第一、二层檐：副阶与三至五层檐不施下昂，铺作数 6/5/4', () => {
  withPagoda((model) => {
    const dg = named(model, 'c05-dougong-bracket-tiers');
    const meta = dg.userData.dougong as {
      storeys: number;
      clustersPerSide: number;
      tiersByStorey: number[];
      slantedXiaAngStoreys: number[];
      slantedClusterCount: number;
      verandaTierCount: number;
      verandaHasXiaAng: boolean;
      documentedKinds: number;
      eaveClusterCount: number;
    };
    assert.equal(meta.storeys, 5);
    assert.equal(meta.clustersPerSide, 6);
    assert.deepEqual(meta.tiersByStorey, [7, 7, 6, 5, 4], '三至五层铺作数 6/5/4；1/2 层双抄双下昂按宋式七铺作');
    assert.deepEqual(meta.slantedXiaAngStoreys, [1, 2], '下昂只在第一、二层檐');
    assert.equal(meta.slantedClusterCount, 96, '2 层檐 × 8 面 × 6 簇');
    assert.equal(meta.verandaTierCount, 5, '副阶五铺作');
    assert.equal(meta.verandaHasXiaAng, false, '副阶偷心双抄卷头无下昂');
    assert.equal(meta.documentedKinds, 54, '全塔 54 种斗拱');
    assert.equal(meta.eaveClusterCount, 8 * 6 * 5);
    const box = boxOf(dg);
    assert.ok(box.min.y < 1.1 && box.max.y > 4.9, '首层至五层檐下均应布斗拱');
    const tris = dg.geometry.index ? dg.geometry.index.count / 3 : positions(dg).count / 3;
    assert.ok(tris > 10000, `斗拱应有充足几何细节，实为 ${Math.round(tris)} 三角形`);
  });
});

test('筒瓦垄中到中约 30 cm：按各檐边长求每面垄数，不再固定 17 根', () => {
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
    const ribMeta = ribs.userData.tileRibs as {
      intervalsByTier: number[];
      innerRibsByTier: number[];
      roofTiers: number;
      totalRibs: number;
      targetSpacingM: number;
    };
    assert.deepEqual(ribMeta.intervalsByTier, [45, 43, 42, 39, 35, 32]);
    assert.deepEqual(ribMeta.innerRibsByTier, [44, 42, 41, 38, 34, 31]);
    assert.equal(ribMeta.roofTiers, 6);
    assert.equal(ribMeta.totalRibs, 1840);
    assert.equal(ribMeta.targetSpacingM, 0.30);
    assert.ok(positions(ribs).count > 50000, '瓦垄应以真实曲面管件存在');
  });
});

test('底层总面阔 30.27 m、首层通面阔 23.36 m：副阶与外槽柱圈按对边总宽换算', () => {
  withPagoda((model) => {
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const rings = cols.userData.groundColumnRings as Array<{
      role: string;
      count: number;
      vertexRadius: number;
      acrossFlatsM: number;
    }>;
    assert.equal(rings.length, 2);
    assert.equal(rings[0].role, 'veranda-outer');
    assert.equal(rings[1].role, 'outer-ring');
    assert.equal(rings[0].count, 24);
    assert.equal(rings[1].count, 24);
    const k = Math.cos(Math.PI / 8);
    assert.ok(Math.abs(rings[0].vertexRadius * 2 * k * 10 - 30.27) < 0.02, '副阶外圈顶点半径换算对边总宽 30.27 m');
    assert.ok(Math.abs(rings[1].vertexRadius * 2 * k * 10 - 23.36) < 0.02, '外槽圈换算首层通面阔 23.36 m');
    assert.ok(Math.abs(rings[0].vertexRadius - 1.63820) < 0.001);
    assert.ok(Math.abs(rings[1].vertexRadius - 1.26423) < 0.001);
    const spans = cols.userData.outerRingAcrossFlatsMByStorey as number[];
    assert.ok(Math.abs(spans[0] - 30.27) < 0.02);
    assert.ok(Math.abs(rings[0].acrossFlatsM - 30.27) < 0.02);
    assert.ok(Math.abs(rings[1].acrossFlatsM - 23.36) < 0.02);
  });
});

test('上层八角台基对边总宽 35.47 m → 顶点半径 1.9193 u、边长 14.69 m', () => {
  withPagoda((model) => {
    const plinth = named(model, 'c01-two-tier-stone-plinth');
    const pos = positions(plinth);
    let maxR = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y <= 0.20 || y >= 0.46) continue;
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      if (r < 2.3) maxR = Math.max(maxR, r); // 排除下层方台/月台的顶点，只留上层八角
    }
    assert.ok(Math.abs(maxR - 1.91962) < 0.005, `上层八角最宽层顶点半径应为 1.91962 u，实为 ${maxR.toFixed(4)}`);
    assert.ok(Math.abs(maxR * 2 * Math.cos(Math.PI / 8) * 10 - 35.47) < 0.1, '对边总宽 35.47 m');
    assert.ok(Math.abs(maxR * 2 * Math.sin(Math.PI / 8) * 10 - 14.692) < 0.05, '边长 14.69 m');
    const meta = plinth.userData.plinth as { upperOctagonWidthBasis?: string; upperVertexRadiusM?: number };
    assert.equal(meta.upperOctagonWidthBasis, 'across-flats');
    assert.ok(Math.abs((meta.upperVertexRadiusM ?? 0) - 19.196) < 0.01);
  });
});

test('上层南月台阔 9.37 m、深 6.67 m，内缘接上层八角台基南面', () => {
  withPagoda((model) => {
    const stairs = named(model, 'c02-two-tier-moon-platforms-and-stairs');
    const pos = positions(stairs);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - 0.44) > 0.0008 || pos.getZ(i) < 1.7) continue;
      x0 = Math.min(x0, pos.getX(i)); x1 = Math.max(x1, pos.getX(i));
      z0 = Math.min(z0, pos.getZ(i)); z1 = Math.max(z1, pos.getZ(i));
    }
    assert.ok(Number.isFinite(x0) && Number.isFinite(z0), '应有上层南月台顶缘顶点');
    assert.ok(Math.abs((x1 - x0) - 0.937) < 0.01, `上层南月台阔应为 9.37 m，实为 ${((x1 - x0) * 10).toFixed(3)} m`);
    assert.ok(Math.abs((z1 - z0) - 0.667) < 0.01, `上层南月台深应为 6.67 m，实为 ${((z1 - z0) * 10).toFixed(3)} m`);
    assert.ok(Math.abs(z0 - 1.7735) < 0.01, '内缘应接上层八角台基南面（apothem 1.7735 u）');
    const meta = stairs.userData.approaches as { upperSouthMoonWidthM?: number; upperSouthMoonDepthM?: number };
    assert.equal(meta.upperSouthMoonWidthM, 9.37);
    assert.equal(meta.upperSouthMoonDepthM, 6.67);
  });
});

test('首层墙为砖砌厚墙，南北板门、其余六面封墙（上层仍为抹灰）', () => {
  withPagoda((model) => {
    const brick = named(model, 'c03b-ground-storey-brick-walls');
    const mat = brick.material as THREE.MeshStandardMaterial;
    assert.equal(mat.userData.pbrSurface, 'masonry', '首层墙应为砖砌（masonry）');
    const bb = boxOf(brick);
    assert.ok(bb.min.y > 0.43 && bb.max.y < 1.17, '砖墙只在首层 y .44→1.16 u');
    const plaster = named(model, 'c03-octagonal-plaster-walls');
    assert.equal((plaster.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'plaster', '2—5 层仍为抹灰墙');
    assert.ok(boxOf(plaster).min.y > 1.6, 'c03 抹灰墙几何只剩二层以上');
    const meta = brick.userData.groundStoreyBrickWall as { storey: number; y0: number; y1: number };
    assert.equal(meta.storey, 1);
    assert.ok(Math.abs(meta.y0 - 0.44) < 0.01 && Math.abs(meta.y1 - 1.16) < 0.01);
    const doors = named(model, 'c10-ground-floor-plank-doors').userData.plankDoors as { faces: string[]; faceCount: number };
    assert.deepEqual(doors.faces, ['south', 'north']);
    assert.equal(doors.faceCount, 2);
    const openings = named(model, 'c04-sanctuary-door-openings').userData.openings as { groundDoorFaces: string[] };
    assert.deepEqual(openings.groundDoorFaces, ['south', 'north']);
  });
});

test('可见木柱底径 51–64 cm、众数 56–57 cm，不再是统一 72→64 cm', () => {
  withPagoda((model) => {
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const pos = positions(cols);
    const radii = cols.userData.outerRingRadiiByStorey as number[];
    const y0s = [0.44, 1.62, 2.62, 3.54, 4.40];
    const driftAt = (si: number): [number, number] => {
      if (si <= 0) return [0, 0];
      const t = Math.min(1, si / 4);
      return [0.052 * Math.pow(t, 1.1), -0.036 * Math.pow(t, 1.1)];
    };
    const dCms: number[] = [];
    for (let si = 0; si < 5; si++) {
      const [dx, dz] = driftAt(si);
      const R = radii[si];
      const y0 = y0s[si];
      for (let i = 0; i < 8; i++) {
        const a0 = Math.PI / 8 + (i / 8) * Math.PI * 2;
        const a1 = Math.PI / 8 + ((i + 1) / 8) * Math.PI * 2;
        for (const f of [0, 1 / 3, 2 / 3]) {
          const cx = dx + THREE.MathUtils.lerp(Math.cos(a0), Math.cos(a1), f) * R;
          const cz = dz + THREE.MathUtils.lerp(Math.sin(a0), Math.sin(a1), f) * R;
          let maxD = 0;
          for (let q = 0; q < pos.count; q++) {
            if (Math.abs(pos.getY(q) - y0) > 0.0005) continue;
            const d = Math.hypot(pos.getX(q) - cx, pos.getZ(q) - cz);
            if (d < 0.04) maxD = Math.max(maxD, d);
          }
          if (maxD > 0) dCms.push(Math.round(maxD * 2000));
        }
      }
    }
    // 5 个可见外圈（副阶 + 2—5 层）×24 − 单独用 c10 的倾斜柱 =119 根；不含墙内未测两圈。
    assert.equal(dCms.length, 119, `可量可见柱应 119 根，实为 ${dCms.length}`);
    assert.equal(Math.min(...dCms), 51);
    assert.equal(Math.max(...dCms), 64);
    assert.ok(!dCms.includes(72), '不再有 72 cm 的统一底径');
    assert.ok(dCms.filter((d) => d === 56 || d === 57).length / dCms.length > 0.7, '56–57 cm 应为主众数');
    const meta = cols.userData.visibleColumnDiameterRangeCm as { min: number; max: number; mode: number[] };
    assert.deepEqual(meta, { min: 51, max: 64, mode: [56, 57] });
  });
});

test('原状上四层格子门共 64 扇（4层×4正面当心间×4扇），斜面无格扇', () => {
  withPagoda((model) => {
    const lattice = named(model, 'c06-lattice-door-muntins');
    const layout = lattice.userData.doorLayout as {
      cardinalLeafTotal: number;
      diagonalLeafTotal: number;
      cardinalLeafCount: number;
      baysBuilt: number;
    };
    assert.equal(layout.cardinalLeafTotal, 64);
    assert.equal(layout.diagonalLeafTotal, 0);
    assert.equal(layout.cardinalLeafCount, 4);
    assert.equal(layout.baysBuilt, 16);
    assert.equal(positions(lattice).count, 16 * 10 * 24, '只有 16 个当心间格扇的 160 个几何框/梃盒');
  });
});

test('释迦塔匾附件按实测：牌首 2.38×0.43、垂带 3.10×0.39、匾舌 1.98×0.41 m', () => {
  withPagoda((model) => {
    const p = plaquesOf(model).find((item) => item.text === '释迦塔')!;
    const extra = p as PlaqueRecord & {
      thicknessM?: number;
      attachments?: {
        top?: { widthM: number; heightM: number };
        bands?: { lengthM: number; widthM: number; count: number };
        tongue?: { widthM: number; heightM: number };
      };
    };
    assert.equal(extra.attachments?.top?.widthM, 2.38);
    assert.equal(extra.attachments?.top?.heightM, 0.43);
    assert.equal(extra.attachments?.bands?.lengthM, 3.10);
    assert.equal(extra.attachments?.bands?.widthM, 0.39);
    assert.equal(extra.attachments?.bands?.count, 2);
    assert.equal(extra.attachments?.tongue?.widthM, 1.98);
    assert.equal(extra.attachments?.tongue?.heightM, 0.41);
    assert.ok(Math.abs((extra.thicknessM ?? 0) - 0.035) < 1e-6, '匾身厚应为 3.5 cm');
    const shijia = named(model, 'c06-historic-plaques-shijia');
    const pos = positions(shijia);
    const cy = p.center[1];
    let topX0 = Infinity, topX1 = -Infinity, topY1 = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > cy + 0.265 / 2) {
        topX0 = Math.min(topX0, pos.getX(i)); topX1 = Math.max(topX1, pos.getX(i));
        topY1 = Math.max(topY1, pos.getY(i));
      }
    }
    assert.ok(Number.isFinite(topX0), '应有牌首几何顶点');
    assert.ok(Math.abs((topX1 - topX0) - 0.238) < 0.01, '牌首实际几何宽 2.38 m');
    assert.ok(Math.abs((topY1 - (cy + 0.265 / 2)) - 0.043) < 0.005, '牌首顶面高出匾身 0.43 m（牌首高）');
  });
});

test('释迦塔匾为榆木六板拼成，厚 3.5 cm，背两道 6×6 cm 幅', () => {
  withPagoda((model) => {
    const shijia = named(model, 'c06-historic-plaques-shijia');
    const shijiaMat = shijia.material as THREE.MeshStandardMaterial;
    assert.equal(shijiaMat.userData.pbrSurface, 'timber', '释迦塔匾应为榆木（timber），不是鎏金金属');
    assert.ok(shijiaMat.metalness < 0.2);
    const p = plaquesOf(model).find((item) => item.text === '释迦塔') as PlaqueRecord & {
      thicknessM?: number;
      boardCount?: number;
      boardWidthM?: number;
      backBattenCount?: number;
      backBattenSizeM?: number[];
    };
    assert.equal(p.boardCount, 6);
    assert.equal(p.thicknessM, 0.035);
    assert.ok(Math.abs((p.boardWidthM ?? 0) - 0.2833) < 0.001);
    assert.equal(p.backBattenCount, 2);
    assert.deepEqual(p.backBattenSizeM, [0.06, 0.06]);
    // 6 板 + 2 背幅 + 牌首 + 匾舌 + 2 垂带 = 12 个 Box，各 24 顶点
    assert.equal(positions(shijia).count, (6 + 2 + 1 + 1 + 2) * 24);
    const others = named(model, 'c06-historic-plaques').material as THREE.MeshStandardMaterial;
    assert.equal(others.userData.pbrSurface, 'gildedMetal', '其余 8 匾材质不动');
    assert.equal(plaquesOf(model).length, 9);
  });
});

test('铁仰莲一周 18 瓣，托鼓形覆钵', () => {
  withPagoda((model) => {
    const spire = named(model, 'c09-iron-tasha-spire-and-chains');
    const meta = spire.userData.spire as { lotusPetals: number; totalHeightM: number };
    assert.equal(meta.lotusPetals, 18, 'A04：铁仰莲一周十八瓣');
    assert.ok(Math.abs(meta.totalHeightM - 11.81) < 0.01);
    const pos = positions(spire);
    let lotusVertices = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), r = Math.hypot(pos.getX(i), pos.getZ(i));
      if (y > 5.58 && y < 5.66 && r > 0.17 && r < 0.25) lotusVertices++;
    }
    assert.ok(lotusVertices > 0, '铁仰莲环带应有实际几何顶点（18 个莲瓣）');
  });
});

test('刹顶宝珠四颗 + 小圆伞一个，另有圆光、仰月', () => {
  withPagoda((model) => {
    const spire = named(model, 'c09-iron-tasha-spire-and-chains');
    const meta = spire.userData.spire as {
      baozhuCount: number;
      smallUmbrellaCount: number;
      hasBaogai: boolean;
      hasYangyue: boolean;
      hasYuanguang: boolean;
    };
    assert.equal(meta.baozhuCount, 4, '宝珠四颗');
    assert.equal(meta.smallUmbrellaCount, 1, '小圆伞一个（现宝盖）');
    assert.equal(meta.hasBaogai, true);
    assert.equal(meta.hasYangyue, true);
    assert.equal(meta.hasYuanguang, true);
    // 4 颗宝珠沿刹轴不同高度，在刹顶区段有实际几何顶点（不是只改元数据）
    const pos = positions(spire);
    let topBand = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), r = Math.hypot(pos.getX(i), pos.getZ(i));
      if (y > 6.40 && y < 6.68 && r < 0.07) topBand++;
    }
    assert.ok(topBand > 0, '宝珠区段应有真实几何顶点点');
  });
});

test('r03 匾额可见性：外移 .006 u 后 E-b16-plaque-sw/se 首击匾，六板缝可见', () => {
  withPagoda((model) => {
    const shijia = named(model, 'c06-historic-plaques-shijia');
    const pos = positions(shijia);
    const rec = plaquesOf(model).find((item) => item.text === '释迦塔') as PlaqueRecord & {
      outwardShiftU?: number;
      boardWidthsM?: number[];
      boardWidthM?: number;
    };
    assert.ok(rec != null, '应有释迦塔匾记录');
    assert.ok(Math.abs((rec.outwardShiftU ?? 0) - 0.006) < 1e-6, '释迦塔匾应记录整组外移 .006 u');
    assert.ok(Math.abs(rec.center[2] - 0.9758) < 0.001, '匾心 z 应由旧 .9698 外移到约 .9758 u');

    let plaqueFrontZ = -Infinity;
    for (let i = 0; i < pos.count; i++) plaqueFrontZ = Math.max(plaqueFrontZ, pos.getZ(i));
    const lattice = named(model, 'c06-lattice-door-muntins');
    const lp = positions(lattice);
    let latticeFrontZ = -Infinity;
    for (let i = 0; i < lp.count; i++) {
      if (lp.getY(i) > 2.7 && lp.getY(i) < 3.4 && Math.abs(lp.getX(i)) < 0.25 && lp.getZ(i) > 0) {
        latticeFrontZ = Math.max(latticeFrontZ, lp.getZ(i));
      }
    }
    assert.ok(Number.isFinite(latticeFrontZ), '应能取到三层南面格扇的外缘');
    assert.ok(
      plaqueFrontZ > latticeFrontZ + 0.002,
      `匾面前沿 z=${plaqueFrontZ.toFixed(4)} 必须在三层南面格扇前沿 z=${latticeFrontZ.toFixed(4)} 之前 +0.002 u 以上`,
    );

    const viewPairs: Array<{ eye: number[]; target: number[]; label: string }> = [
      { eye: [-0.9, 3.35, 2.55], target: [0.024, 3.036, 0.97], label: 'E-b16-plaque-sw' },
      { eye: [1.0, 3.35, 2.55], target: [0.024, 3.036, 0.97], label: 'E-b16-plaque-se' },
    ];
    for (const v of viewPairs) {
      const eye = new THREE.Vector3(v.eye[0], v.eye[1], v.eye[2]);
      const target = new THREE.Vector3(v.target[0], v.target[1], v.target[2]);
      const ray = new THREE.Raycaster(eye, target.clone().sub(eye).normalize());
      const hit = ray.intersectObject(model.root, true).filter((h) => h.object instanceof THREE.Mesh)[0];
      assert.ok(hit != null, `${v.label} 中心射线应命中几何`);
      assert.ok(
        hit.object.name.endsWith(':c06-historic-plaques-shijia'),
        `${v.label} 首击应为释迦塔匾（实为 ${hit.object.name}）`,
      );
    }

    // 六板真实分板：板中心射线首中匾，板间 1.2 mm 缝中心不应命中匾面（而落后面格扇/门窗）。
    const cx = rec.center[0], cy = rec.center[1], w = 0.17;
    const boardWidthsM = rec.boardWidthsM ?? [];
    assert.equal(boardWidthsM.length, 6, '应有 6 块板的逐板宽度记录');
    assert.ok(Math.abs(boardWidthsM.reduce((a, b) => a + b, 0) - 1.70) < 0.01, '六板总宽 1.70 m');
    let left = cx - w / 2;
    for (let k = 0; k < 6; k++) {
      const bw = boardWidthsM[k] / 10; // m → u (1u=10m)
      const x = left + bw / 2;
      const ray = new THREE.Raycaster(new THREE.Vector3(x, cy, 3), new THREE.Vector3(0, 0, -1));
      const hit = ray.intersectObject(model.root, true).filter((h) => h.object instanceof THREE.Mesh)[0];
      assert.ok(hit != null, `第 ${k + 1} 板中心应有命中`);
      assert.ok(hit.object.name.endsWith(':c06-historic-plaques-shijia'), `第 ${k + 1} 板中心首击应为匾`);
      left += bw;
    }
    left = cx - w / 2;
    for (let k = 1; k < 6; k++) {
      left += boardWidthsM[k - 1] / 10;
      const x = left;
      const ray = new THREE.Raycaster(new THREE.Vector3(x, cy, 3), new THREE.Vector3(0, 0, -1));
      const hit = ray.intersectObject(model.root, true).filter((h) => h.object instanceof THREE.Mesh)[0];
      assert.ok(hit != null, `第 ${k} 道板缝中心应有后方命中`);
      assert.ok(
        !hit.object.name.endsWith(':c06-historic-plaques-shijia'),
        `第 ${k} 道板缝中心不应被匾面封死（实为 ${hit.object.name}）`,
      );
    }
  });
});

test('r03 内视墙背不漏：c03 plasterWall 双面，25-a/b/c 与 26-b 首击墙', () => {
  withPagoda((model) => {
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const mat = walls.material as THREE.MeshStandardMaterial;
    assert.equal(mat.side, THREE.DoubleSide, 'c03 八面灰墙材质应 DoubleSide，内视相机不剔除背面');

    const cases: Array<{ id: string; eye: number[]; target: number[] }> = [
      { id: 'L-close-surface-25-a', eye: [0.095618, 2.033333, -0.506464], target: [-0.149603, 2.033333, -1.098478] },
      { id: 'L-close-surface-25-b', eye: [0.285933, 2.033333, -0.78219], target: [-0.149603, 2.033333, -1.098478] },
      { id: 'L-close-surface-25-c', eye: [-0.13345, 1.85927, -0.720424], target: [-0.149603, 2.033333, -1.098478] },
      { id: 'L-close-surface-26-b', eye: [0.687188, 3.986497, -0.051461], target: [0.779263, 3.986497, -0.581792] },
    ];
    for (const c of cases) {
      const eye = new THREE.Vector3(c.eye[0], c.eye[1], c.eye[2]);
      const target = new THREE.Vector3(c.target[0], c.target[1], c.target[2]);
      const ray = new THREE.Raycaster(eye, target.clone().sub(eye).normalize());
      const hit = ray.intersectObject(model.root, true).filter((h) => h.object instanceof THREE.Mesh)[0];
      assert.ok(hit != null, `${c.id} 从墙内看应命中墙面，不应透空`);
      assert.ok(
        hit.object.name.endsWith(':c03-octagonal-plaster-walls'),
        `${c.id} 从墙内看首击应为 c03 灰墙（实为 ${hit.object.name}）`,
      );
    }
  });
});
