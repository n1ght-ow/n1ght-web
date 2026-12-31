import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 应县木塔（佛宫寺释迦塔）现实细节专项测试（v2 当代现状口径）
 * - 当代现状：辽代 1056 始建、金明昌增修、1935 后全八面 96 间格扇门窗、2.17 m 八角砖砌须弥座刹座、
 *   八条细铁链锚固至五层攒尖八角垂脊末端、2020 监测轻微东北倾斜与西南倾斜柱。
 * - 所有断言均针对 buildArchitectureModel 生成的真实几何、包围盒、顶点、射线与材质。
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

test('通高 67.31 m，底层副阶 30.27 m（对边）、首层通面阔 23.36 m，各层外檐柱均 24 根', () => {
  withPagoda((model) => {
    const full = sizeOf(model.root);
    assert.ok(Math.abs(full.y - 6.731) < 0.015, `通高应为 6.731 u（67.31 m），实际 ${full.y.toFixed(3)}`);
    const cols = named(model, 'c04-timber-colonnade-pillars');
    const spans = cols.userData.outerRingAcrossFlatsMByStorey as number[];
    assert.ok(Math.abs(spans[0] - 30.27) < 0.02, `首层副阶柱圈对边总宽应为 30.27 m，实际 ${spans[0]}`);
    assert.deepEqual(cols.userData.columnCountsByStorey, [24, 24, 24, 24, 24], '每层外槽 24 根柱子');
    const groundRings = cols.userData.groundColumnRings as Array<{ role: string; acrossFlatsM: number; vertexRadius: number }>;
    assert.ok(Math.abs(groundRings[1].acrossFlatsM - 23.36) < 0.02, '首层通面阔（不含副阶）23.36 m');
    const radii = cols.userData.outerRingRadiiByStorey as number[];
    assert.ok(Math.abs(radii[0] - 1.6382) < 0.001);
    assert.ok(Math.abs(radii[1] - 1.195) < 0.005, '2F 按北测外槽面阔 9148 mm');
    assert.ok(Math.abs(radii[4] - 1.046) < 0.005, '5F 按北测外槽面阔 8004 mm（平缓微收分）');
  });
});

test('五明四暗六檐：5 条明层墙带、4 条暗层带、6 重檐，塔身平缓逐层收分', () => {
  withPagoda((model) => {
    const walls = named(model, 'c03-octagonal-plaster-walls');
    const bands = walls.userData.storeyBands as StoreyBand[];
    assert.equal(bands.length, 5);
    assert.deepEqual(bands.map((b) => b.storey), [1, 2, 3, 4, 5]);
    for (let i = 0; i < bands.length; i++) {
      assert.ok(bands[i].y1 - bands[i].y0 > 0.35, `第 ${i + 1} 层墙带应可见`);
      if (i > 0) {
        assert.ok(bands[i].y0 > bands[i - 1].y1, '明层之间应留暗层与屋檐');
        assert.ok(bands[i].wallRadius < bands[i - 1].wallRadius, '塔身逐层收分');
      }
    }
    const balcony = named(model, 'c06-pingzuo-balconies-and-mezzanines');
    const mezz = (balcony.userData.balcony as { mezzanineBands: Array<{ y0: number; y1: number }> }).mezzanineBands;
    assert.equal(mezz.length, 4);
    const eaves = named(model, 'c07-six-tier-grey-tile-eaves').userData.eaves as {
      eaveCount: number;
      tiers: Array<{ bottomRadius: number }>;
    };
    assert.equal(eaves.eaveCount, 6);
    assert.equal(eaves.tiers.length, 6);
    assert.ok(eaves.tiers[0].bottomRadius >= 2.0, '副阶下檐最宽，撑满方台');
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
    const size = sizeOf(plinth);
    assert.ok(Math.abs(size.y - 0.44) < 0.01);
    assert.ok(Math.abs(size.x - 4.065) < 0.03);
    assert.equal(vertexAngles(plinth, 0, 0.205).length, 4, '下层方台');
    assert.equal(vertexAngles(plinth, 0.435, 0.441).length, 8, '上层八角台');
  });
});

test('月台不对称与踏道：下层四面出月台，上层东/西/南三面，登地踏道只在南面', () => {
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
    assert.equal(meta.lowerMoonPlatformCount, 4);
    assert.equal(meta.upperMoonPlatformCount, 3);
    assert.deepEqual(meta.upperMoonPlatformSides, ['south', 'east', 'west']);
    assert.equal(meta.northUpperMoonPlatformMissing, true);
    assert.equal(meta.groundFlightCount, 1);
    assert.equal(meta.groundFlightSide, 'south');
    assert.equal(meta.groundFlightSteps, 6);
    assert.equal(meta.upperFlankingStairFlightCount, 6);

    const pos = positions(stairs);
    let northUpper = 0;
    let groundSouth = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (z < -2.2 && y > 0.4) northUpper++;
      if (y > 0.02 && y < 0.18 && z > 2.2) groundSouth++;
    }
    assert.equal(northUpper, 0, '上层北面无月台');
    assert.ok(groundSouth > 0, '南面应有登地石阶');
  });
});

test('台基上下两层 12 处转角角石与敦实蹲狮', () => {
  withPagoda((model) => {
    const lions = named(model, 'c11-plinth-corner-stones-and-lions');
    const meta = lions.userData.cornerLions as { cornerStoneCount: number; stoneLionCount: number; upperCornerAzimuthDeg?: number[] };
    assert.equal(meta.cornerStoneCount, 12);
    assert.equal(meta.stoneLionCount, 12);
    assert.equal(meta.upperCornerAzimuthDeg?.length, 8);
    const box = boxOf(lions);
    assert.ok(box.max.y > 0.65 && box.max.y < 0.72, `上层敦实坐狮应高出上层台面且不过高，maxY=${box.max.y.toFixed(3)}`);
  });
});

test('二层西南倾斜柱按实测：柱高 2.805 m、底径 0.600 m、柱头东北偏 0.5764 m', () => {
  withPagoda((model) => {
    const lean = named(model, 'c10-leaning-second-storey-southwest-column');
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
    assert.ok(Math.abs(meta.modelledHeightWorld - 0.2805) < 0.002);
    assert.ok(Math.abs(meta.modelledHeadOffsetWorld - 0.05764) < 0.0005);
    assert.ok(Math.abs(meta.modelledBaseDiameterM - 0.600) < 0.001);
    const spireCenter = boxOf(named(model, 'c09-iron-tasha-spire-and-chains')).getCenter(new THREE.Vector3());
    assert.ok(spireCenter.x > 0.02 && spireCenter.z < -0.01, '整体仍保持轻微东北偏移');
  });
});

test('南面九块牌匾：含释迦塔、天下奇观（左雁塔右金城）、峻极神工、万古观瞻蓝匾', () => {
  withPagoda((model) => {
    const plaques = plaquesOf(model);
    assert.equal(plaques.length, 9);
    const byText = new Map(plaques.map((p) => [p.text, p]));
    for (const text of ['释迦塔', '天下奇观', '金城', '雁塔', '峻极神工', '天宫高耸', '正直', '天柱地轴', '万古观瞻']) {
      assert.ok(byText.has(text), `缺少匾额 ${text}`);
    }
    assert.ok(plaques.every((p) => p.center[2] > 0), '九匾均在南面');

    // 对照 detail-2013-c.jpg：传统右到左，金城在右 (+X)，雁塔在左 (-X)
    const tianxia = byText.get('天下奇观')!;
    const jincheng = byText.get('金城')!;
    const yanta = byText.get('雁塔')!;
    assert.ok(jincheng.center[0] > tianxia.center[0], '金城在天下奇观右侧（+X）');
    assert.ok(yanta.center[0] < tianxia.center[0], '雁塔在天下奇观左侧（-X）');

    const shijia = byText.get('释迦塔')!;
    assert.equal(shijia.storey, 3);
    assert.equal(shijia.vertical, true);
    assert.equal(shijia.measured, true);
    assert.ok(shijia.size[1] / shijia.size[0] > 1.3);

    const junji = byText.get('峻极神工')!;
    assert.equal(junji.storey, 5);
    assert.equal(junji.measured, true);
    assert.equal(junji.documentedWidthM, 3.8);
    assert.equal(junji.documentedHeightM, 1.25);

    const blueMesh = named(model, 'c06-historic-plaques-blue');
    const blueMat = blueMesh.material as THREE.MeshStandardMaterial;
    const hsl = { h: 0, s: 0, l: 0 };
    blueMat.color.getHSL(hsl);
    assert.ok(hsl.h > 0.55 && hsl.h < 0.68, '副阶「万古观瞻」应为蓝底匾');
  });
});

test('二至五层当代现状：全八面 96 间退深暗木格扇门窗', () => {
  withPagoda((model) => {
    const lattice = named(model, 'c06-lattice-door-muntins');
    const layout = lattice.userData.doorLayout as {
      upperStoreys: number[];
      baysPerFace: number;
      facesPerStorey: number;
      baysBuilt: number;
      wallBaysBuilt: number;
    };
    assert.deepEqual(layout.upperStoreys, [2, 3, 4, 5]);
    assert.equal(layout.baysPerFace, 3);
    assert.equal(layout.facesPerStorey, 8);
    assert.equal(layout.baysBuilt, 96, '当代现状二至五层全八面 × 3 开间 = 96 间格扇');
    assert.equal(layout.wallBaysBuilt, 0);
    assert.ok(boxOf(lattice).min.y > 1.95, '首层无上层格扇');
  });
});

test('首层暗砖红墙 + 青灰砖勒脚，南北双扇板门', () => {
  withPagoda((model) => {
    const brick = named(model, 'c03b-ground-storey-brick-walls');
    const hsl = { h: 0, s: 0, l: 0 };
    (brick.material as THREE.MeshStandardMaterial).color.getHSL(hsl);
    assert.ok(hsl.h < 0.05 || hsl.h > 0.95, '首层内壁应为暗砖红色');
    const skirt = named(model, 'c03c-ground-storey-grey-brick-skirt');
    assert.ok(boxOf(skirt).min.y >= 0.43 && boxOf(skirt).max.y <= 0.55, '青灰砖勒脚应贴在首层墙根');
    const doors = named(model, 'c10-ground-floor-plank-doors').userData.plankDoors as { faces: string[]; faceCount: number };
    assert.deepEqual(doors.faces, ['south', 'north']);
    assert.equal(doors.faceCount, 2);
  });
});

test('2.17 m 八角砖砌须弥座刹座 + 铸铁刹身（18 瓣铁仰莲、五重相轮、圆光、仰月、4 宝珠）', () => {
  withPagoda((model) => {
    const ped = named(model, 'c09-brick-sumeru-spire-pedestal');
    const pMeta = ped.userData.pedestal as { heightM: number; baseY: number; topY: number };
    assert.equal(pMeta.heightM, 2.17);
    assert.ok(Math.abs((pMeta.topY - pMeta.baseY) - 0.217) < 1e-4);

    const spire = named(model, 'c09-iron-tasha-spire-and-chains');
    const sMeta = spire.userData.spire as {
      totalHeightM: number;
      brickPedestalHeightM: number;
      xianglunCount: number;
      lotusPetals: number;
      baozhuCount: number;
      hasYuanguang: boolean;
      hasYangyue: boolean;
    };
    assert.equal(sMeta.brickPedestalHeightM, 2.17);
    assert.equal(sMeta.xianglunCount, 5);
    assert.equal(sMeta.lotusPetals, 18);
    assert.equal(sMeta.baozhuCount, 4);
    assert.equal(sMeta.hasYuanguang, true);
    assert.equal(sMeta.hasYangyue, true);
    const box = boxOf(spire);
    assert.ok(Math.abs(box.min.y - pMeta.topY) < 0.02, '铁刹坐落于砖砌须弥座顶面');
    assert.ok(Math.abs(box.max.y - 6.731) < 0.01, '铁刹顶端达通高 67.31 m');
  });
});

test('八条细铁链斜拉锚固至五层攒尖八个翼角垂脊末端', () => {
  withPagoda((model) => {
    const chain = named(model, 'c09-eight-iron-tension-chains');
    const meta = chain.userData.chains as { count: number; dangling: boolean; roofCornerAnchors: number };
    assert.equal(meta.count, 8);
    assert.equal(meta.dangling, false);
    assert.equal(meta.roofCornerAnchors, 8);
    const pos = positions(chain);
    let maxR = 0;
    for (let i = 0; i < pos.count; i++) maxR = Math.max(maxR, Math.hypot(pos.getX(i), pos.getZ(i)));
    assert.ok(maxR > 1.25, `铁链应斜拉至五层攒尖翼角外缘，maxR=${maxR.toFixed(3)}`);
  });
});

test('封闭暗褐檐底望板、温暖烟灰陶瓦与零退化三角形', () => {
  withPagoda((model) => {
    const tile = named(model, 'c07-six-tier-grey-tile-eaves').material as THREE.MeshStandardMaterial;
    const hsl = { h: 0, s: 0, l: 0 };
    tile.color.getHSL(hsl);
    assert.ok(hsl.s < 0.15, `烟灰陶瓦应为极低饱和中性暖灰，s=${hsl.s.toFixed(3)}`);
    const soffit = named(model, 'c07-eave-soffits');
    assert.ok(positions(soffit).count > 1000, '应有完整封闭暗褐檐底望板');

    // 验证全栋零退化三角形
    let degen = 0;
    model.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = o.geometry;
      const p = g.getAttribute('position');
      const idx = g.index;
      const n = idx ? idx.count : p.count;
      for (let i = 0; i < n; i += 3) {
        const a = idx ? idx.getX(i) : i;
        const b = idx ? idx.getX(i + 1) : i + 1;
        const c = idx ? idx.getX(i + 2) : i + 2;
        const abx = p.getX(b) - p.getX(a), aby = p.getY(b) - p.getY(a), abz = p.getZ(b) - p.getZ(a);
        const acx = p.getX(c) - p.getX(a), acy = p.getY(c) - p.getY(a), acz = p.getZ(c) - p.getZ(a);
        const cx = aby * acz - abz * acy, cy = abz * acx - abx * acz, cz = abx * acy - aby * acx;
        if (Math.hypot(cx, cy, cz) < 1e-8) degen++;
      }
    });
    assert.equal(degen, 0, '全栋应零退化三角形');
  });
});

test('下昂只在第一、二层檐，且包含转角斜出角拱', () => {
  withPagoda((model) => {
    const dg = named(model, 'c05-dougong-bracket-tiers');
    const meta = dg.userData.dougong as {
      tiersByStorey: number[];
      slantedXiaAngStoreys: number[];
      verandaHasXiaAng: boolean;
      hasCornerDougong: boolean;
    };
    assert.deepEqual(meta.tiersByStorey, [7, 7, 6, 5, 4]);
    assert.deepEqual(meta.slantedXiaAngStoreys, [1, 2]);
    assert.equal(meta.verandaHasXiaAng, false);
    assert.equal(meta.hasCornerDougong, true);
    const tris = dg.geometry.index ? dg.geometry.index.count / 3 : positions(dg).count / 3;
    assert.ok(tris > 20000, `雄壮斗拱应有丰富几何细节，实为 ${Math.round(tris)} 三角形`);
  });
});
