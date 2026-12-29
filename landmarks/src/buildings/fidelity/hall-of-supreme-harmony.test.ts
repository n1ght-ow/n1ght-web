import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('hall-of-supreme-harmony');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`hall-of-supreme-harmony:${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function triangleCount(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

/**
 * 合批的 BoxGeometry 每盒 24 个顶点；按 24 个一组还原盒心，用于从真正合并后的几何
 * 反推排布，而不是只信 userData。
 */
function boxCenters(mesh: THREE.Mesh) {
  const position = mesh.geometry.getAttribute('position');
  assert.equal(position.count % 24, 0, '该网格应由 BoxGeometry 合并而成');
  const centers: THREE.Vector3[] = [];
  for (let i = 0; i < position.count; i += 24) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let j = i; j < i + 24; j++) {
      x += position.getX(j);
      y += position.getY(j);
      z += position.getZ(j);
    }
    centers.push(new THREE.Vector3(x / 24, y / 24, z / 24));
  }
  return centers;
}

/** 12 根柱位 —— 面阔 11 间的 11 个开间中心（由 A03 的 60.11 m 柱轴总宽反推，不是外立面宽度）。 */
const BAY_CENTERS_X = [-2.7969, -2.3361, -1.8219, -1.2883, -0.716, 0, 0.716, 1.2883, 1.8219, 2.3361, 2.7969];

function facadeHit(model: Built, x: number, y: number, fromSouth: boolean) {
  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(x, y, fromSouth ? 5 : -5),
    new THREE.Vector3(0, 0, fromSouth ? -1 : 1),
  );
  const targets = model.root.children.filter((object) => object.name.includes(':c06-'));
  assert.ok(targets.length >= 5, '应找到 c06 外檐门窗构件');
  return raycaster.intersectObjects(targets, true)[0];
}

/** 从 y=5 向下射线到 c01 台基，量 (x,z) 的当地台面标高（A07 泛水坡后的落点基准）。 */
function terraceSupportY(model: Built, x: number, z: number) {
  const terrace = named(model, 'c01-three-tier-marble-terrace');
  const raycaster = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
  const hit = raycaster.intersectObject(terrace, false)[0];
  assert.ok(hit, `缺少 (${x},${z}) 的台面`);
  return hit.point.y;
}

test('平面十一开间五进深，正脊 35.05 m、含正吻总高 37.44 m，台心高 8.13 m', () => {
  withModel((model) => {
    const full = bounds(model.root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(full.y * 10 - 37.44) <= 0.05, `含正吻总高应为 37.44 m（场景 ${(full.y * 10).toFixed(2)}）`);
    const ridge = named(model, 'c10-glazed-roof-ridges-and-chiwen');
    assert.ok(Math.abs(bounds(ridge).max.y * 10 - 35.05) <= 0.05, `正脊上沿应为 35.05 m（${(bounds(ridge).max.y * 10).toFixed(2)}）`);
    const terrace = named(model, 'c01-three-tier-marble-terrace');
    const terraceTop = bounds(terrace).max.y;
    assert.ok(Math.abs(terraceTop * 10 - 8.13) < 0.03, `三台实测 ${(terraceTop * 10).toFixed(2)} m，应为 8.13 m`);
    const columns = named(model, 'c05-colonnade-columns');
    assert.equal(columns.userData.frontBays, 11, '面阔应为十一间');
    assert.equal(columns.userData.depthBays, 5, '进深应为五间');
    const cb = bounds(columns);
    const spanX = (cb.max.x - cb.min.x - 0.104) * 10;
    const spanZ = (cb.max.z - cb.min.z - 0.104) * 10;
    assert.ok(
      Math.abs(spanX - 60.11) <= 0.05 && Math.abs(spanZ - 33.33) <= 0.05,
      `柱轴通面阔×通进深应为 60.11×33.33 m，实测 ${spanX.toFixed(2)}×${spanZ.toFixed(2)}`,
    );
    assert.ok(
      Math.abs(spanX / spanZ - 60.11 / 33.33) < 0.005,
      `柱网平面长宽比 ${(spanX / spanZ).toFixed(3)} 应接近 60.11/33.33`,
    );
  });
});

test('三层汉白玉须弥座逐级收分，三台确为三级退台', () => {
  withModel((model) => {
    const terrace = named(model, 'c01-three-tier-marble-terrace');
    assert.equal(terrace.userData.tierCount, 3);
    const position = terrace.geometry.getAttribute('position');
    const bands: Array<[number, number]> = [[0.02, 0.25], [0.30, 0.52], [0.58, 0.80]];
    const maxX = bands.map(([lo, hi]) => {
      let maximum = 0;
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i);
        if (y >= lo && y <= hi) maximum = Math.max(maximum, position.getX(i));
      }
      return maximum;
    });
    assert.ok(maxX[0] > maxX[1] && maxX[1] > maxX[2], `三级台基应逐级收分，实测 ${maxX.map((v) => v.toFixed(3))}`);
    assert.ok(Math.abs(maxX[2] - 3.54) < 0.03, `上层台基半宽 ${maxX[2].toFixed(3)} 应约 3.54 u`);
    assert.ok(maxX[0] - maxX[2] > 0.6, '三层收分总落差应清楚可辩（约 7 米）');
  });
});

test('重檐庑殿顶上下两重四面坡，正脊一条加上下各四条垂脊', () => {
  withModel((model) => {
    const lower = named(model, 'c09-lower-glazed-hip-roof');
    const upper = named(model, 'c09-upper-glazed-hip-roof');
    const lb = bounds(lower);
    const ub = bounds(upper);
    assert.ok(ub.max.y > lb.max.y, '上檐屋顶应高于下檐');
    assert.ok(lb.max.x - lb.min.x > ub.max.x - ub.min.x, '下檐屋顶应比上檐屋顶更宽');
    assert.equal(lower.userData.eaveLevel, 'lower');
    assert.equal(upper.userData.eaveLevel, 'upper');
    assert.equal(upper.userData.ridgeCount, 5, '庑殿顶为五脊（1 正脊 + 4 垂脊）');
    const ridge = named(model, 'c10-glazed-roof-ridges-and-chiwen');
    assert.equal(ridge.userData.mainRidgeCount, 1);
    assert.equal(ridge.userData.upperHipRidgeCount, 4);
    assert.equal(ridge.userData.lowerHipRidgeCount, 4);
    const tile = upper.material as THREE.MeshStandardMaterial;
    assert.equal(tile.side, THREE.DoubleSide, '屋顶瓦面应双面可见');
  });
});

test('正脊两端一对大吻，13 块拼成，实测宽约 2.68 m、轮廓含卷尾与剑把', () => {
  withModel((model) => {
    const chiwen = named(model, 'c10-chiwen-great-finials');
    assert.equal(chiwen.userData.chiwenCount, 2);
    assert.equal(chiwen.userData.blocksPerChiwen, 13, '官方记载大吻由 13 块拼成');
    assert.equal(chiwen.userData.documentedWidthM, 2.68);
    assert.equal(chiwen.userData.documentedHeightM, 3.4);
    const position = chiwen.geometry.getAttribute('position');
    const extents = (side: 1 | -1) => {
      let minX = 99;
      let maxX = -99;
      let minY = 99;
      let maxY = -99;
      for (let i = 0; i < position.count; i++) {
        if (position.getX(i) * side < 0.5) continue;
        minX = Math.min(minX, position.getX(i));
        maxX = Math.max(maxX, position.getX(i));
        minY = Math.min(minY, position.getY(i));
        maxY = Math.max(maxY, position.getY(i));
      }
      return { width: maxX - minX, height: maxY - minY };
    };
    const east = extents(1);
    const west = extents(-1);
    assert.ok(Math.abs(east.width * 10 - 2.68) <= 0.05, `东侧大吻宽 ${(east.width * 10).toFixed(2)} m 应接近 2.68 m`);
    assert.ok(Math.abs(east.width - west.width) < 0.02, '左右大吻应镜像等宽');
    assert.ok(Math.abs(east.height * 10 - 3.4) <= 0.05, `大吻模型高 ${(east.height * 10).toFixed(2)} m 应为 3.40 m`);
    assert.ok(Math.abs(east.height - west.height) < 0.01, '左右大吻应镜像等高');
    const cb = bounds(chiwen);
    assert.ok(Math.abs((cb.max.z - cb.min.z) * 10 - 0.32) <= 0.05, `大吻厚度 ${((cb.max.z - cb.min.z) * 10).toFixed(2)} m 应为 0.32 m`);
    assert.ok(Math.abs(cb.min.y * 10 - 34.04) <= 0.05, `大吻最低点 ${(cb.min.y * 10).toFixed(2)} m 应为 34.04 m`);
    assert.ok(Math.abs(cb.max.y * 10 - 37.44) <= 0.05, `大吻卷尾顶 ${(cb.max.y * 10).toFixed(2)} m 应为 37.44 m`);
  });
});

test('上下檐四角各 10 走兽 + 骑凤仙人，共 80 兽 8 仙人，带翼行什居末', () => {
  withModel((model) => {
    const beasts = named(model, 'c10-ten-ridge-beasts');
    const data = beasts.userData;
    assert.equal(data.beastsPerUpperCorner, 10);
    assert.equal(data.beastsPerLowerCorner, 10, '下檐四角同样应为十只走兽（康熙《太和殿纪事》：上下檐各四十件）');
    assert.equal(data.upperCornerCount, 4);
    assert.equal(data.lowerCornerCount, 4);
    assert.equal(data.totalBeasts, 80);
    assert.equal(data.totalImmortals, 8, '上下檐四角各一尊骑凤仙人');
    assert.deepEqual(data.beastOrderFromEave, [
      '骑凤仙人', '龙', '凤', '狮子', '天马', '海马', '狻猊', '押鱼', '獬豸', '斗牛', '行什',
    ]);
    assert.equal(data.uniqueWingedHangshiCount, 8, '孤例行什仅太和殿有，八处檐角各一');
    const b = bounds(beasts);
    assert.ok(b.max.y > 2.5 && b.min.y < 2.0, '走兽应有上下两层檐角两组');
    assert.equal(triangleCount(beasts), 6624, '应含上下檐共 8 组走兽实体的全部几何');
  });
});

test('上下每条垂脊的走兽列上方各设一只垂兽，共 8 只', () => {
  withModel((model) => {
    const chui = named(model, 'c10-chuishou-ridge-chiefs');
    assert.equal(chui.userData.chuiShouCount, 8);
    assert.equal(chui.userData.upperEaveCount, 4);
    assert.equal(chui.userData.lowerEaveCount, 4);
    assert.equal(chui.userData.role, '垂兽');
    const b = bounds(chui);
    assert.ok(b.min.x < -3.1 && b.max.x > 3.1, '垂兽应分布于四角');
    assert.ok(b.max.y > 2.6, '上檐垂脊应有垂兽');
    assert.ok(b.min.y > 1.8 && b.min.y < 2.2, '下檐垂兽应位于下层垂脊上');
  });
});

test('南面七间隔扇门各四扇、四间槛窗；北面中央三间隔扇门、其余八间为围护墙', () => {
  withModel((model) => {
    const doors = named(model, 'c06-lattice-doors-and-sills');
    assert.deepEqual(doors.userData.southDoorBays, [2, 3, 4, 5, 6, 7, 8]);
    assert.deepEqual(doors.userData.southWindowBays, [0, 1, 9, 10]);
    assert.deepEqual(doors.userData.northDoorBays, [4, 5, 6]);
    assert.deepEqual(doors.userData.northWindowBays, []);
    assert.deepEqual(doors.userData.northOmittedBays, [0, 1, 2, 3, 7, 8, 9, 10]);
    assert.equal(doors.userData.leavesPerBay, 4, '每间均为四扇，明间也不能是六扇');
    assert.equal(doors.userData.totalLeaves, 56);

    // 用几何射线核实南梢间（第 0 间）在 1.1 m 高处命中槛墙，而明间中段是通透格扇。
    const sillHit = facadeHit(model, BAY_CENTERS_X[0] + 0.03, 1.1, true);
    assert.ok(sillHit, '南面第 0 间应有窗下槛墙');
    assert.match(sillHit.object.name, /c06-lattice-doors-and-sills/);
    for (const bay of [2, 5, 8]) {
      const hit = facadeHit(model, BAY_CENTERS_X[bay] + 0.03, 1.1, true);
      assert.ok(hit, `南面第 ${bay} 间应有格扇`);
      assert.doesNotMatch(hit.object.name, /c06-lattice-doors-and-sills/, `南面第 ${bay} 间不应是实心墙`);
    }
    // 北面：中央三间通透，梢间仍是槛窗。
    for (const bay of [4, 5, 6]) {
      const hit = facadeHit(model, BAY_CENTERS_X[bay] + 0.03, 1.1, false);
      assert.ok(hit && !/c06-lattice-doors-and-sills/.test(hit.object.name), `北面第 ${bay} 间应为格扇门`);
    }
    for (const bay of [0, 1, 2, 3, 7, 8, 9, 10]) {
      const hit = facadeHit(model, BAY_CENTERS_X[bay] + 0.03, 1.1, false);
      assert.ok(hit, `北面第 ${bay} 间应有围护墙`);
      assert.match(hit.object.name, /c06-vermilion-enclosure-walls/, `北面第 ${bay} 间不再是无据槛窗，应为素红围护墙`);
    }
  });
});

test('格心为三交六椀菱花：56 扇各五层菱形斜棂条，南北立面均有', () => {
  withModel((model) => {
    const lattice = named(model, 'c06-linghua-diagonal-lattice');
    assert.equal(lattice.userData.latticePattern, '三交六椀菱花');
    assert.equal(lattice.userData.diagonalBarCount, 56 * 5 * 2);
    assert.equal(triangleCount(lattice), 56 * 5 * 2 * 12, '每根菱形斜棂都是独立实体棂条');
    const b = bounds(lattice);
    assert.ok(Math.abs(b.min.z + 1.2923) <= 0.01 && Math.abs(b.max.z - 1.2924) <= 0.01,
      `菱花格心应同时覆盖南、北两立面（z ${b.min.z.toFixed(4)}..${b.max.z.toFixed(4)}）`);
    assert.ok(b.min.y > 1.0 && b.max.y < 1.6, '斜棂应位于格心高度区间');
  });
});

test('下檐单翘重昂七踩、上檐单翘三昂九踩，上层出挑多一级', () => {
  withModel((model) => {
    const bracket = named(model, 'c07-dougong-brackets');
    assert.equal(bracket.userData.lowerEavePai, 7);
    assert.equal(bracket.userData.upperEavePai, 9);
    assert.equal(bracket.userData.lowerEaveTierCount, 3);
    assert.equal(bracket.userData.upperEaveTierCount, 4);
    assert.equal(bracket.userData.lowerBracketSetCount, (46 + 26) * 2);
    assert.equal(bracket.userData.upperBracketSetCount, (38 + 20) * 2);
    assert.equal(bracket.userData.bracketSetCount, 260);
    // 每攒 3/4 层斗拱盒体 × 12 三角面，用来确认“多一层”确实落在了几何上。
    assert.equal(triangleCount(bracket), ((46 + 26) * 2 * 3 + (38 + 20) * 2 * 4) * 12);
  });
});

test('12×6 满布柱网共 72 根大木柱，柱础与柱身一一对应', () => {
  withModel((model) => {
    const columns = named(model, 'c05-colonnade-columns');
    assert.equal(columns.userData.columnCount, 72);
    assert.equal(columns.userData.perimeterColumnCount, 32);
    assert.equal(columns.userData.interiorColumnCount, 40);
    assert.deepEqual(columns.userData.columnGrid, [12, 6]);
    assert.equal(triangleCount(columns), 72 * 64, '72 根十六棱柱应逐一落到几何中');
    const bases = named(model, 'c05-column-bases');
    assert.equal(bases.userData.columnBaseCount, 72);
    const cb = bounds(columns);
    const spanX = (cb.max.x - cb.min.x - 0.104) * 10;
    const spanZ = (cb.max.z - cb.min.z - 0.104) * 10;
    assert.ok(Math.abs(spanX - 60.11) <= 0.05, `柱轴通面阔 ${spanX.toFixed(2)} m 应为 60.11 m`);
    assert.ok(Math.abs(spanZ - 33.33) <= 0.05, `柱轴通进深 ${spanZ.toFixed(2)} m 应为 33.33 m`);
  });
});

test('月台铜鼎 18 座，东西各 9 座置于圆形石座，沿南沿一字排开', () => {
  withModel((model) => {
    const tripods = named(model, 'c04-terrace-bronze-vessels');
    assert.equal(tripods.userData.tripodCount, 18, '官载月台铜鼎十八座，不是 4 座');
    assert.equal(tripods.userData.tripodsPerSide, 9);
    assert.deepEqual(tripods.userData.sides, ['east', 'west']);
    assert.equal(triangleCount(tripods), 18 * 296, '18 座三足鼎几何全部在场');
    const b = bounds(tripods);
    assert.ok(Math.abs(b.max.x + b.min.x) < 0.01, '铜鼎应东西对称');
    assert.ok(b.max.x - b.min.x > 6.5, '铜鼎应分布到月台东西两侧');
    assert.ok(b.min.z > 2.0, '铜鼎应位于月台南沿');
    const pedestals = named(model, 'c04-terrace-vessel-pedestals');
    // 该合批也含铜鹤/铜龟/铜缸石座；只取南沿铜鼎的一排（z>2.1）量其石座高，不能拿
    // 已被抬到台明顶面的铜缸石座（z=1.76）当铜鼎石座。
    const pedestalPosition = pedestals.geometry.getAttribute('position');
    let tripodPedestalTop = -Infinity;
    for (let i = 0; i < pedestalPosition.count; i++) {
      if (pedestalPosition.getZ(i) > 2.1) tripodPedestalTop = Math.max(tripodPedestalTop, pedestalPosition.getY(i));
    }
    assert.ok(tripodPedestalTop - terraceSupportY(model, 0.82, 2.17) < 0.16, '铜鼎石座高约 0.6 m');
  });
});

test('日晷在东、嘉量在西：晷面倾角 50.08°，嘉量为四柱石亭', () => {
  withModel((model) => {
    const sundial = named(model, 'c04-sundial-east');
    const jialiang = named(model, 'c04-jialiang-west');
    const sc = bounds(sundial).getCenter(new THREE.Vector3());
    const jc = bounds(jialiang).getCenter(new THREE.Vector3());
    assert.ok(sc.x > 1.5, `日晷应在东侧（+X），实际中心 x=${sc.x.toFixed(2)}`);
    assert.ok(jc.x < -1.5, `嘉量应在西侧（−X），实际中心 x=${jc.x.toFixed(2)}`);
    assert.equal(sundial.userData.side, 'east');
    assert.equal(jialiang.userData.side, 'west');
    assert.ok(Math.abs(sundial.userData.dialTiltDeg - 50.08) < 0.01);
    assert.equal(jialiang.userData.postCount, 4, '嘉量应有四柱开放石亭');
    assert.ok(bounds(sundial).max.y - terraceSupportY(model, 1.86, 1.76) > 0.3, '日晷应是高约 3 m 的立柱式石座，不是低矮圆盘');
    assert.ok(bounds(jialiang).max.y - terraceSupportY(model, -1.86, 1.76) > 0.3, '嘉量应立于带屋顶的高石亭上');
    assert.ok(named(model, 'c04-sundial-gnomon'), '日晷应有晷针');
  });
});

test('铜鹤、铜龟各一对列于丹陛两侧，鹤高于龟，均为铜质', () => {
  withModel((model) => {
    const cranes = named(model, 'c04-bronze-cranes');
    const turtles = named(model, 'c04-bronze-turtles');
    assert.equal(cranes.userData.craneCount, 2);
    assert.equal(turtles.userData.turtleCount, 2);
    const cb = bounds(cranes);
    const tb = bounds(turtles);
    assert.ok(Math.abs(cb.max.x + cb.min.x) < 0.01, '铜鹤应左右对称各一');
    assert.ok(Math.abs(tb.max.x + tb.min.x) < 0.01, '铜龟应左右对称各一');
    assert.ok(cb.max.y > tb.max.y + 0.05, `铜鹤（${cb.max.y.toFixed(2)}）应明显高于铜龟（${tb.max.y.toFixed(2)}）`);
    const craneMat = cranes.material as THREE.MeshStandardMaterial;
    assert.ok(craneMat.metalness > 0.5, '铜鹤应为金属铜质材质');
    assert.ok(
      cb.max.y - terraceSupportY(model, 0.84, 1.76) > 0.3 &&
        tb.max.y - terraceSupportY(model, 1.48, 1.76) > 0.2,
      '铜鹤铜龟应立在当地泛水台面上的石须弥座上',
    );
  });
});

test('和玺彩画：上下两重梁枋嵌 64 枚沥粉贴金团龙圆光，青绿衬地金边', () => {
  withModel((model) => {
    const medallions = named(model, 'c07-hexi-gold-dragon-medallions');
    assert.equal(medallions.userData.layout, '和玺彩画');
    assert.equal(medallions.userData.roundelCount, 64);
    assert.equal(medallions.userData.roundelsPerBand, 32);
    assert.equal(medallions.userData.frontBackPerBand, 11, '正背两面各十一间');
    assert.equal(medallions.userData.eastWestPerBand, 5, '东西两面各五进');
    assert.equal(triangleCount(medallions), 64 * 80);
    const beam = named(model, 'c07-hexi-architrave-beams');
    const beamMat = beam.material as THREE.MeshStandardMaterial;
    assert.equal(beamMat.color.getHexString(), '1d4b7a', '梁枋应为青蓝彩画衬地');
    const bracketMat = named(model, 'c07-dougong-brackets').material as THREE.MeshStandardMaterial;
    assert.equal(bracketMat.color.getHexString(), '1f6250', '斗拱/找头为绿色衬地');
    assert.ok(named(model, 'c07-architrave-gilt-bands'), '和玺彩画金线边带应存在');
  });
});

test('竖匾“太和殿”：蓝地金字自上而下三字，字心为鎏金浮雕', () => {
  withModel((model) => {
    const field = named(model, 'c08-imperial-plaque-field');
    const fb = bounds(field);
    const fieldWidth = fb.max.x - fb.min.x;
    const fieldHeight = fb.max.y - fb.min.y;
    assert.ok(fieldHeight > fieldWidth * 1.2, `匾额应为竖匾，实测高宽比 ${(fieldHeight / fieldWidth).toFixed(2)}`);
    assert.equal(field.userData.text, '太和殿');
    assert.equal(field.userData.orientation, 'vertical');
    const glyphs = named(model, 'c08-plaque-gilded-characters');
    assert.equal(glyphs.userData.characterCount, 3);
    assert.equal(glyphs.userData.text, '太和殿');
    const gb = bounds(glyphs);
    assert.ok(gb.max.y - gb.min.y > (gb.max.x - gb.min.x) * 2, '三字应为竖排');
    assert.ok(gb.min.y > fb.min.y && gb.max.y < fb.max.y, '金字应完全落在蓝地匾心内');
    assert.ok(gb.min.z > fb.min.z, '金字应凸出于匾心之前');
    // 由字心顶点 Y 间隙可分出三个字团（字间空隙约 0.027；字内横画间隙略小于 0.024）。
    const ys = new Set<number>();
    const p = glyphs.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) ys.add(Math.round(p.getY(i) * 1000) / 1000);
    const sorted = [...ys].sort((a, b) => a - b);
    let clusters = 1;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] - sorted[i - 1] > 0.025) clusters++;
    }
    assert.equal(clusters, 3, '几何上应能分出上中下三个字团');
  });
});

test('檐椽与飞椽为青绿彩画而非朱红，与斗拱共用青绿彩画材质', () => {
  withModel((model) => {
    const rafters = named(model, 'c07-eave-rafters');
    const bracket = named(model, 'c07-dougong-brackets');
    assert.equal(rafters.material, bracket.material, '檐椽与斗拱应同属青绿彩画');
    const mat = rafters.material as THREE.MeshStandardMaterial;
    assert.equal(mat.color.getHexString(), '1f6250');
    const b = bounds(rafters);
    assert.ok(b.max.x - b.min.x > 7.0, '檐椽应围绕上下檐四面');
  });
});

test('南面三出陛：丹陛两侧两路踏跺 + 东西两路侧陛，共四路夹御路', () => {
  withModel((model) => {
    const stairs = named(model, 'c03-ceremonial-stair-treads');
    assert.equal(stairs.userData.southCeremonialStairGroups, 3);
    assert.equal(stairs.userData.southStairFlightCount, 4);
    assert.deepEqual(stairs.userData.stepRisersPerTier, [23, 9, 9]);
    assert.equal(stairs.userData.tierCount, 3);
    // 从合并几何里还原踏步盒中心：x 仅 4 组、且中轴对称。
    const centers = boxCenters(stairs);
    assert.equal(centers.length, 287, '（下 23 + 中 9 + 上 9）级 × 7 路 = 287 个踏步');
    const southX = [...new Set(
      centers.filter((c) => c.z > 2.3).map((c) => Math.round(c.x * 100) / 100),
    )].sort((a, b) => a - b);
    assert.deepEqual(southX, [-2.17, -0.46, 0.46, 2.17], '南面应在丹陛两侧设两路踏跺，另有两路侧陛');
    const danbi = named(model, 'c03-imperial-danbi-ramps');
    const db = bounds(danbi);
    assert.ok(Math.abs(db.max.x + db.min.x) < 0.01 && db.max.x > 0.2, '御路丹陛应位于中轴');
    assert.ok(db.max.z > 3.2, '丹陛应向南伸至最下级台阶');
    assert.equal(db.max.x - db.min.x < 0.5, true, '丹陛宽度应窄于两侧踏跺总和');
  });
});

test('月台四口鎏金铜缸，东西各二，金属度高于 0.8', () => {
  withModel((model) => {
    const vats = named(model, 'c04-terrace-gilt-vats');
    assert.equal(vats.userData.vatCount, 4);
    assert.equal(vats.userData.vatsPerSide, 2);
    const b = bounds(vats);
    assert.ok(Math.abs(b.max.x + b.min.x) < 0.01, '铜缸应东西对称');
    const mat = vats.material as THREE.MeshStandardMaterial;
    assert.ok(mat.metalness > 0.8, `鎏金铜缸应为高金属度鎏金材质，实际 ${mat.metalness}`);
    assert.equal(triangleCount(vats), 384);
  });
});

test('四只鎏金铜缸坐在台明顶面，完整露出不被 plinth 吞没', () => {
  withModel((model) => {
    const vats = named(model, 'c04-terrace-gilt-vats');
    const plinth = named(model, 'c05-hall-floor-plinth');
    const vb = bounds(vats);
    const pb = bounds(plinth);
    assert.equal(vats.userData.vatCount, 4);
    assert.equal(triangleCount(vats), 384, '4 只缸体几何全部在场');
    assert.ok(vb.min.y >= pb.max.y + 0.03, `缸体石座应落在台明顶面之上（min ${vb.min.y.toFixed(4)}，顶 ${pb.max.y.toFixed(4)}）`);
    assert.ok(Math.abs((vb.max.y - pb.max.y) * 10 - 1.45) <= 0.05,
      `缸连同石座应在台明顶面露出 1.45 m（实测 ${((vb.max.y - pb.max.y) * 10).toFixed(2)} m）`);
    assert.ok(Math.abs(vb.max.y * 10 - 10.125) <= 0.05, `铜缸顶应约 10.125 m（实测 ${(vb.max.y * 10).toFixed(3)} m）`);
    // 四只（东西×两重）分别检查：同一只的缸体/石座 bbox 都在台明顶面以上，且层级完整。
    const position = vats.geometry.getAttribute('position');
    for (const cx of [2.98, 3.24, -2.98, -3.24]) {
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getX(i) - cx) > 0.12) continue;
        minY = Math.min(minY, position.getY(i));
        maxY = Math.max(maxY, position.getY(i));
      }
      assert.ok(Number.isFinite(minY), `缺少 x=${cx} 的铜缸`);
      assert.ok(minY > pb.max.y && maxY > pb.max.y + 0.14, `x=${cx} 的铜缸应完整露出台明顶面`);
    }
  });
});

test('屋面筒瓦垄、瓦当与滴水覆盖上下两重四坡檐口', () => {
  withModel((model) => {
    const ribs = named(model, 'c09-glazed-tile-ribs');
    const ends = named(model, 'c09-eave-tile-ends-wadang');
    assert.ok(triangleCount(ribs) >= 66000, '筒瓦垄应密铺上下两重屋面');
    assert.ok(triangleCount(ends) >= 13000, '檐口应有成排圆形瓦当与滴水');
    const rb = bounds(ribs);
    const eb = bounds(ends);
    assert.ok(rb.max.x > 3.5 && rb.max.y > 3.2, '瓦垄应覆盖至上层屋脊并伸到下层檐');
    assert.ok(eb.max.x > 3.5 && eb.min.y < 1.85, '瓦当滴水应同时出现在上下檐口');
    assert.ok(typeof ends.userData === 'object');
  });
});

test('庭院地面至正脊脊顶 35.05 m、含正吻卷尾总高 37.44 m 的总体高度', () => {
  withModel((model) => {
    const ground = bounds(model.root).min.y;
    const ridge = named(model, 'c10-glazed-roof-ridges-and-chiwen');
    const chiwen = named(model, 'c10-chiwen-great-finials');
    const ridgeTopM = (bounds(ridge).max.y - ground) * 10;
    const tailTopM = (bounds(chiwen).max.y - ground) * 10;
    const bboxTopM = (bounds(model.root).max.y - ground) * 10;
    assert.ok(Math.abs(ridgeTopM - 35.05) <= 0.05, `正脊脊顶应为 35.05 m，实测 ${ridgeTopM.toFixed(2)}`);
    assert.ok(Math.abs(tailTopM - 37.44) <= 0.05, `正吻卷尾应到 37.44 m，实测 ${tailTopM.toFixed(2)}`);
    assert.ok(Math.abs(bboxTopM - 37.44) <= 0.05, `root 最高点应为 37.44 m，实测 ${bboxTopM.toFixed(2)}`);
    const roofTop = bounds(named(model, 'c09-upper-glazed-hip-roof')).max.y;
    assert.ok(roofTop < bounds(ridge).max.y, '上檐瓦面顶点应低于正脊上沿');
  });
});

test('台基顶面有泛水：台心 8.13 m、顶层台边 7.12 m', () => {
  withModel((model) => {
    const center = terraceSupportY(model, 0, 0.12) * 10;
    const eastEdge = terraceSupportY(model, 3.53, 0.12) * 10;
    const southEdge = terraceSupportY(model, 0, 2.38) * 10;
    const inner = terraceSupportY(model, 0, 1.25) * 10;
    assert.ok(Math.abs(center - 8.13) <= 0.03, `台心应为 8.13 m，实测 ${center.toFixed(3)}`);
    assert.ok(Math.abs(eastEdge - 7.12) <= 0.03, `顶层东侧台边应为 7.12 m，实测 ${eastEdge.toFixed(3)}`);
    assert.ok(Math.abs(southEdge - 7.12) <= 0.03, `顶层南侧台边应为 7.12 m，实测 ${southEdge.toFixed(3)}`);
    assert.ok(inner < center && inner > eastEdge, '台心到台边应为连续下坡（中间点应在 8.13 与 7.12 之间）');
  });
});

test('踏跺按层为下重 23 级、中上重各 9 级，共 287 个踏步盒', () => {
  withModel((model) => {
    const stairs = named(model, 'c03-ceremonial-stair-treads');
    assert.deepEqual(stairs.userData.stepRisersPerTier, [23, 9, 9]);
    const centers = boxCenters(stairs);
    assert.equal(centers.length, 287, '（23+9+9）级 × 7 路 = 287 个踏步盒');
    const tiers: Array<[number, number, number]> = [
      [0, 0.271, 23],
      [0.271, 0.542, 9],
      [0.542, 0.813, 9],
    ];
    for (const [lo, hi, risers] of tiers) {
      const cs = centers.filter((c) => c.y >= lo - 1e-6 && c.y < hi);
      assert.equal(cs.length, risers * 7, `${risers} 级 × 7 路应为 ${risers * 7} 个盒`);
      const levels = new Set(cs.map((c) => Math.round(c.y * 10000)));
      assert.equal(levels.size, risers, `该层应有 ${risers} 个不同的踏步高程`);
    }
  });
});

test('南面两端四间槛窗共 16 扇，北面只保留中央三间隔扇门，全殿 56 扇', () => {
  withModel((model) => {
    const doors = named(model, 'c06-lattice-doors-and-sills');
    assert.deepEqual(doors.userData.southWindowBays, [0, 1, 9, 10]);
    assert.deepEqual(doors.userData.northWindowBays, []);
    assert.equal(doors.userData.leavesPerBay, 4);
    const southWindows = doors.userData.southWindowBays.length * doors.userData.leavesPerBay;
    const southDoors = doors.userData.southDoorBays.length * doors.userData.leavesPerBay;
    const northDoors = doors.userData.northDoorBays.length * doors.userData.leavesPerBay;
    assert.equal(southWindows, 16, '南面两端四间槛窗共 16 扇');
    assert.equal(southDoors + northDoors, 40, '南 7 间 + 北 3 间隔扇门共 40 扇');
    assert.equal(doors.userData.totalLeaves, 56, '全殿 40 隔扇 + 16 槛窗 = 56 扇');
    for (const bay of [0, 1, 2, 3, 7, 8, 9, 10]) {
      const hit = facadeHit(model, BAY_CENTERS_X[bay], 1.1, false);
      assert.ok(hit, `北面第 ${bay} 间应为围护墙`);
      assert.match(hit.object.name, /c06-vermilion-enclosure-walls/, `北面第 ${bay} 间不应再有格扇或槛窗`);
    }
  });
});

test('柱网通面阔 60.11 m、通进深 33.33 m，12×6 柱与 11×5 间不变', () => {
  withModel((model) => {
    const columns = named(model, 'c05-colonnade-columns');
    assert.equal(columns.userData.frontBays, 11);
    assert.equal(columns.userData.depthBays, 5);
    assert.equal(columns.userData.columnCount, 72);
    assert.deepEqual(columns.userData.columnGrid, [12, 6]);
    const cb = bounds(columns);
    const spanX = (cb.max.x - cb.min.x - 2 * 0.052) * 10;
    const spanZ = (cb.max.z - cb.min.z - 2 * 0.052) * 10;
    assert.ok(Math.abs(spanX - 60.11) <= 0.05, `柱轴通面阔应为 60.11 m，实测 ${spanX.toFixed(2)}`);
    assert.ok(Math.abs(spanZ - 33.33) <= 0.05, `柱轴通进深应为 33.33 m，实测 ${spanZ.toFixed(2)}`);
    assert.equal(triangleCount(columns), 72 * 64, '72 根柱几何仍在场');
  });
});

test('大吻实测高 3.40 m、宽 2.68 m、厚 0.32 m，仍为 2 只 13 拼', () => {
  withModel((model) => {
    const chiwen = named(model, 'c10-chiwen-great-finials');
    assert.equal(chiwen.userData.chiwenCount, 2);
    assert.equal(chiwen.userData.blocksPerChiwen, 13);
    const position = chiwen.geometry.getAttribute('position');
    for (const side of [1, -1] as const) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < position.count; i++) {
        if (position.getX(i) * side < 0.5) continue;
        minX = Math.min(minX, position.getX(i));
        maxX = Math.max(maxX, position.getX(i));
        minY = Math.min(minY, position.getY(i));
        maxY = Math.max(maxY, position.getY(i));
        minZ = Math.min(minZ, position.getZ(i));
        maxZ = Math.max(maxZ, position.getZ(i));
      }
      assert.ok(Math.abs((maxY - minY) * 10 - 3.4) <= 0.05, `大吻高应为 3.40 m，实测 ${((maxY - minY) * 10).toFixed(2)}`);
      assert.ok(Math.abs((maxX - minX) * 10 - 2.68) <= 0.05, `大吻宽应为 2.68 m，实测 ${((maxX - minX) * 10).toFixed(2)}`);
      assert.ok(Math.abs((maxZ - minZ) * 10 - 0.32) <= 0.05, `大吻厚应为 0.32 m，实测 ${((maxZ - minZ) * 10).toFixed(2)}`);
      assert.ok(Math.abs(maxY * 10 - 37.44) <= 0.05, '大吻卷尾顶应为 37.44 m');
    }
  });
});
