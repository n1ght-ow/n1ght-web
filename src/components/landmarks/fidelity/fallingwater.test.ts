import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('fallingwater');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`fallingwater:${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function worldVertices(mesh: THREE.Mesh): THREE.Vector3[] {
  const attribute = mesh.geometry.getAttribute('position');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < attribute.count; i++) {
    out.push(
      new THREE.Vector3(attribute.getX(i), attribute.getY(i), attribute.getZ(i))
        .applyMatrix4(mesh.matrixWorld),
    );
  }
  return out;
}

interface TriSpan {
  dx: number;
  dy: number;
  dz: number;
  cx: number;
  cy: number;
  cz: number;
}

/** 把合并后的网格拆回逐个三角形的轴对齐跨度，用真实顶点验证窗档/竖梃等构件。 */
function triangleSpans(mesh: THREE.Mesh): TriSpan[] {
  const attribute = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index;
  const out: TriSpan[] = [];
  const total = index ? index.count : attribute.count;
  for (let t = 0; t < total; t += 3) {
    const ids = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k));
    const points = ids.map((id) => new THREE.Vector3(
      attribute.getX(id), attribute.getY(id), attribute.getZ(id),
    ).applyMatrix4(mesh.matrixWorld));
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const zs = points.map((p) => p.z);
    out.push({
      dx: Math.max(...xs) - Math.min(...xs),
      dy: Math.max(...ys) - Math.min(...ys),
      dz: Math.max(...zs) - Math.min(...zs),
      cx: (xs[0] + xs[1] + xs[2]) / 3,
      cy: (ys[0] + ys[1] + ys[2]) / 3,
      cz: (zs[0] + zs[1] + zs[2]) / 3,
    });
  }
  return out;
}

function maxZInBand(vertices: THREE.Vector3[], lo: number, hi: number) {
  const zs = vertices.filter((v) => v.y >= lo && v.y <= hi).map((v) => v.z);
  assert.ok(zs.length > 0, `y ${lo}–${hi} 区间没有顶点`);
  return Math.max(...zs);
}

test('三层屋身沿竖轴叠起：露台层级为 3，屋顶在其上，水平屋宽大于通高', () => {
  withModel((model) => {
    const terrace = named(model, 'c04-ochre-cantilevered-concrete-terraces');
    const levels = terrace.userData.terraceDeckLevels as number[];
    assert.equal(terrace.userData.terraceLevelCount, 3);
    assert.equal(levels.length, 3);
    assert.ok(levels[0] < levels[1] && levels[1] < levels[2], '三层楼板必须自下而上递升');
    assert.ok(levels[1] - levels[0] > 0.5 && levels[2] - levels[1] > 0.5);
    assert.ok((terrace.userData.flatRoofLevel as number) > levels[2], '平屋顶应压在最上层之上');
    const size = bounds(model.root).getSize(new THREE.Vector3());
    assert.ok(size.x > size.y, `真实住宅是 87 ft 级横向展开，模型宽 ${size.x.toFixed(2)} 应大于高 ${size.y.toFixed(2)}`);
  });
});

test('二层主卧露台比一层起居室露台更向南挑出，三层露台退到最北', () => {
  withModel((model) => {
    const verts = worldVertices(named(model, 'c04-terrace-bullnose-copings'));
    const level1 = maxZInBand(verts, 1.40, 1.86);
    const level2 = maxZInBand(verts, 2.05, 2.48);
    const level3 = maxZInBand(verts, 2.70, 3.05);
    assert.ok(level2 > level1 + 0.35, `二层南挑 ${level2.toFixed(2)} 应明显超过一层 ${level1.toFixed(1)}`);
    assert.ok(level1 > level3 + 0.55, `一层南挑 ${level1.toFixed(2)} 应超过三层退台 ${level3.toFixed(2)}`);
  });
});

test('切罗基红钢窗以通高板玻璃为主：每层南向仅两道通长横档，东端两开间保留横向窗扇', () => {
  withModel((model) => {
    const red = named(model, 'c06-cherokee-red-steel-mullions');
    const spans = triangleSpans(red);
    const fullRails = (lo: number, hi: number) => new Set(
      spans
        .filter((s) => s.dz < 0.002 && s.dx > 1.0 && s.dy < 0.05 && s.cz > 0.64 && s.cy > lo && s.cy < hi)
        .map((s) => s.cy.toFixed(2)),
    );
    assert.deepEqual([...fullRails(1.45, 2.05)].sort(), ['1.54', '2.00'], '一层南窗只应有上下两道通长横框');
    assert.deepEqual([...fullRails(2.15, 2.66)].sort(), ['2.22', '2.63'], '二层南窗只应有上下两道通长横框');
    const shortRails = (lo: number, hi: number) => new Set(
      spans
        .filter((s) => s.dz < 0.002 && s.dx > 0.28 && s.dx < 0.9 && s.dy < 0.05 && s.cz > 0.64 && s.cy > lo && s.cy < hi)
        .map((s) => s.cy.toFixed(2)),
    );
    assert.deepEqual([...shortRails(1.45, 2.05)].sort(), ['1.72', '1.86']);
    assert.deepEqual([...shortRails(2.15, 2.66)].sort(), ['2.36', '2.49']);
    const mullions = red.userData.windowBayMullions as Record<string, number>;
    assert.equal(mullions.living, 7);
    assert.equal(mullions.master, 5);
    assert.equal(red.userData.selectedBaysKeepHorizontalSashes, true);
  });
});

test('三层通高楼梯窗是 2 列 9 行格扇，窗内可见两道切回的楼板边缘', () => {
  withModel((model) => {
    const red = named(model, 'c06-cherokee-red-steel-mullions');
    assert.equal(red.userData.stairTowerColumns, 2);
    assert.equal(red.userData.stairTowerRows, 9);
    const cutback = named(model, 'c08-cutback-bedroom-slab-edges');
    assert.equal(cutback.userData.slabEdgeCount, 2);
    assert.equal(cutback.userData.visibleThroughStairTowerGlass, true);
    const cutBound = bounds(cutback);
    assert.ok(cutBound.min.x < -0.8 && cutBound.max.x > -0.4, '楼板切边应横穿楼梯塔窗宽度');
    assert.ok(cutBound.min.z < -0.5 && cutBound.max.z > -0.35, '楼板切边应位于塔窗玻璃之后');
    const ys = [...new Set(worldVertices(cutback).map((v) => v.y.toFixed(2)))].map(Number).sort();
    assert.ok(ys.some((y) => Math.abs(y - 2.06) < 0.06), '第二层楼板切边应出现在二层楼面高度');
    assert.ok(ys.some((y) => Math.abs(y - 2.7) < 0.06), '第三层楼板切边应出现在三层楼面高度');
  });
});

test('核心烟囱是 18 层错缝粗凿砂岩，石带逐层挑出且为全屋最高竖向元素', () => {
  withModel((model) => {
    const chimney = named(model, 'c03-sandstone-hearth-chimney-core');
    assert.equal(chimney.userData.chimneyCourseCount, 18);
    assert.equal(chimney.userData.randomCoursedAshlar, true);
    assert.ok((chimney.userData.chimneyStoneBlocks as number) >= 45, '每层石带应拆成多块错缝石块，而不是整条预制带');
    const chimneyBound = bounds(chimney);
    const full = bounds(model.root);
    assert.ok(Math.abs(chimneyBound.max.y - full.max.y) < 0.01, '烟囱顶应达到全屋最高点');
    assert.ok(chimneyBound.max.y > 3.55, '烟囱应高耸出屋顶');
    assert.ok(chimneyBound.getCenter(new THREE.Vector3()).z < -0.2, '烟囱核心在流水别墅北侧的岩壁一线');
  });
});

test('主层岩基四个支座由三根渐变混凝土托臂和一根西端砌石墩组成，均顶住板底并落脚入岩', () => {
  withModel((model) => {
    const concrete = named(model, 'c08-three-concrete-bolsters');
    const masonry = named(model, 'c08-west-masonry-pier');

    // 真实材质绑定（不只看 userData）：混凝土 #e5c99d / roughness 0.65，砌石 #8f7d67 / roughness 0.90。
    const concreteMat = concrete.material as THREE.MeshStandardMaterial;
    const masonryMat = masonry.material as THREE.MeshStandardMaterial;
    assert.equal(concreteMat.color.getHexString(), 'e5c99d');
    assert.ok(concreteMat.roughness >= 0.55 && concreteMat.roughness <= 0.78, '混凝土托臂应为浅赭粉刷面');
    assert.equal(masonryMat.color.getHexString(), '8f7d67');
    assert.ok(masonryMat.roughness >= 0.85, '西端砌石墩应为粗糙砂岩面料');

    // 按真实世界顶点的 x 分簇：混凝土网格 3 簇，砌石网格 1 簇；四支座保持 0.5u 中心距与 0.36u 净距。
    const clusterBounds = (mesh: THREE.Mesh) => {
      const xs = [...new Set(worldVertices(mesh).map((v) => Number(v.x.toFixed(3))))].sort((a, b) => a - b);
      const groups: number[][] = [];
      for (const x of xs) {
        const last = groups[groups.length - 1];
        if (!last || x - last[last.length - 1] > 0.2) groups.push([x]);
        else last.push(x);
      }
      return groups.map((g) => ({ min: g[0], max: g[g.length - 1], center: (g[0] + g[g.length - 1]) / 2 }));
    };
    const concreteClusters = clusterBounds(concrete);
    const masonryClusters = clusterBounds(masonry);
    assert.equal(concreteClusters.length, 3, '混凝土托臂应为 3 个独立 x 簇');
    assert.equal(masonryClusters.length, 1, '砌石墩应为 1 个独立 x 簇');
    assert.ok(Math.abs(masonryClusters[0].center + 0.72) < 0.005, `西端砌石墩应在 x=-0.72，实际 ${masonryClusters[0].center}`);
    [-0.22, 0.28, 0.78].forEach((x, i) => {
      assert.ok(Math.abs(concreteClusters[i].center - x) < 0.005, `第 ${i + 1} 根混凝土托臂应在 x≈${x}`);
    });
    const allClusters = [...concreteClusters, ...masonryClusters].sort((a, b) => a.center - b.center);
    assert.equal(allClusters.length, 4, '主层岩基支座共 4 个');
    for (let i = 1; i < allClusters.length; i++) {
      assert.ok(Math.abs(allClusters[i].center - allClusters[i - 1].center - 0.5) < 0.005, '四支座保持 0.5u 中心距');
      assert.ok(Math.abs(allClusters[i].min - allClusters[i - 1].max - 0.36) < 0.005, `相邻支座净距应保持 0.36u，实际 ${(allClusters[i].min - allClusters[i - 1].max).toFixed(3)}`);
    }

    // 每簇：顶 y=1.36 贴板底、脚 y=0.80 入岩；顶部入梁长于脚部（保留原渐变关系）。
    const cliff = named(model, 'c01-pottsville-bedrock-cliff');
    const raycaster = new THREE.Raycaster();
    const checkSupport = (mesh: THREE.Mesh, centers: number[]) => {
      for (const x of centers) {
        const near = worldVertices(mesh).filter((v) => Math.abs(v.x - x) < 0.08);
        const minY = Math.min(...near.map((v) => v.y));
        const maxY = Math.max(...near.map((v) => v.y));
        assert.ok(Math.abs(minY - 0.80) < 0.005, `x≈${x} 支座脚应在 y≈0.80`);
        assert.ok(Math.abs(maxY - 1.36) < 0.005, `x≈${x} 支座顶应与板底 y=1.36 接触`);
        const top = near.filter((v) => v.y > 1.30);
        const foot = near.filter((v) => v.y > 0.76 && v.y < 0.9);
        const topLength = Math.max(...top.map((v) => v.z)) - Math.min(...top.map((v) => v.z));
        const footLength = Math.max(...foot.map((v) => v.z)) - Math.min(...foot.map((v) => v.z));
        assert.ok(topLength > footLength * 2.5, `x≈${x} 顶部入梁应明显长于脚部`);
        raycaster.set(new THREE.Vector3(x, 1.2, 0.51), new THREE.Vector3(0, -1, 0));
        const rockHit = raycaster.intersectObject(cliff, false)[0];
        assert.ok(rockHit, `x≈${x} 脚部下方应有天然岩床`);
        assert.ok(rockHit.point.y > minY && rockHit.point.y < maxY, `x≈${x} 脚部应埋入岩面 y=${rockHit.point.y.toFixed(3)}`);
      }
    };
    checkSupport(concrete, concreteClusters.map((c) => c.center));
    checkSupport(masonry, masonryClusters.map((c) => c.center));
  });
});

test('起居室南向悬挑底板下是平净混凝土板，没有额外一排外露密肋', () => {
  withModel((model) => {
    const slab = named(model, 'c04-ochre-cantilevered-concrete-terraces');
    const courts = worldVertices(slab).filter((v) => v.x > -0.8 && v.x < 0.9 && v.z > 0.6);
    assert.ok(courts.length > 0);
    const lowest = Math.min(...courts.map((v) => v.y));
    assert.ok(lowest > 1.345, `南向悬挑底标高 ${lowest.toFixed(3)} 应是 yL1 的整块板底，而非下垂密肋`);
  });
});

test('树冠线上的屋顶是浅色豆砾石铺面与圆卷边，主屋顶已经没有梁格花架', () => {
  withModel((model) => {
    const roof = named(model, 'c07-beige-gravel-roof');
    assert.equal(roof.userData.gravelFinish, 'beige gravel');
    assert.ok((roof.userData.gravelSpeckCount as number) >= 40, '豆砾石面应有足够多的小砾石颗粒');
    const roofBound = bounds(roof);
    assert.ok(roofBound.max.y > 3.32 && roofBound.max.y < 3.345, '豆砾石层应覆盖在平屋顶之上');
    assert.ok(plainLuminance(roof.material as THREE.Material) > 0.62, '屋顶应为浅米色豆砾石，不是深色屋面料');
    const trim = named(model, 'c04-terrace-bullnose-copings');
    assert.equal(trim.userData.rolledRoofEdge, true);
    const slabAboveRoof = worldVertices(named(model, 'c04-ochre-cantilevered-concrete-terraces'))
      .filter((v) => v.y > 3.2 && v.z > 0.08);
    assert.equal(slabAboveRoof.length, 0, '真实主屋顶上没有一排悬空花架挑梁');
  });
});

test('入口车道上空是八根长短错落的混凝土挑梁，其中一根在平面上绕旧树画弧', () => {
  withModel((model) => {
    const trellis = named(model, 'c07-east-entry-trellis-beams');
    assert.equal(trellis.userData.trellisRole, 'east-entry-driveway');
    assert.equal(trellis.userData.beamCount, 8);
    assert.equal(trellis.userData.treeCurvedBeamCount, 1);
    assert.ok((trellis.userData.treeBendRadius as number) > 0.1);
    const b = bounds(trellis);
    assert.ok(b.min.x > 0.9, '花架挑梁应在东侧入口、桥梁上空');
    assert.ok(b.max.x > 2.5, '挑梁应向东伸至岩壁');
    assert.ok(b.max.y < 2.5, '入口花架在二层高度，不应顶到主屋顶');
    const spans = triangleSpans(trellis);
    assert.ok(spans.length > 8 * 12 + 50, '绕树挑梁应包含弧形挤出几何，而不是八个方盒');
  });
});

test('“死杜鹃”浅赭混凝土、波茨维尔灰砂岩与切罗基红钢三种材质均由真实颜色与粗糙度区分', () => {
  withModel((model) => {
    const concrete = named(model, 'c04-ochre-cantilevered-concrete-terraces').material as THREE.MeshStandardMaterial;
    const stone = named(model, 'c03-sandstone-hearth-chimney-core').material as THREE.MeshStandardMaterial;
    const red = named(model, 'c06-cherokee-red-steel-mullions').material as THREE.MeshStandardMaterial;
    const glass = named(model, 'c06-ribbon-and-corner-glazing').material as THREE.MeshPhysicalMaterial;
    assert.ok(plainLuminance(concrete) > plainLuminance(stone) * 1.35, '浅赭混凝土应明显亮于灰砂岩');
    assert.ok(red.color.r > red.color.g * 1.8 && red.color.g > red.color.b * 1.2, '窗框应为切罗基红（红远大于绿蓝）');
    assert.ok(concrete.roughness >= 0.55 && concrete.roughness <= 0.78, '浅赭混凝土是粗糙粉刷面');
    assert.ok(stone.roughness >= 0.85, '本地砂岩应比混凝土更粗糙');
    assert.ok(red.roughness < 0.5 && red.metalness > 0.15, '窗框是涂漆钢材');
    assert.ok(glass instanceof THREE.MeshPhysicalMaterial && glass.roughness < 0.2, '板玻璃应是光洁的物理玻璃');
    assert.equal(concrete.color.getHexString(), 'e5c99d');
    assert.equal(red.color.getHexString(), '992b24');
    assert.equal(stone.color.getHexString(), '8f7d67');
  });
});

function plainLuminance(material: THREE.Material) {
  const color = (material as THREE.MeshStandardMaterial).color;
  const hex = color.getHexString();
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

test('转角玻璃不设角柱，一层南向与东向玻璃在东南角重叠闭合', () => {
  withModel((model) => {
    const glass = named(model, 'c06-ribbon-and-corner-glazing');
    const red = named(model, 'c06-cherokee-red-steel-mullions');
    assert.equal(glass.userData.postFreeMiteredCorners, 2);
    const level1 = worldVertices(glass).filter((v) => v.y > 1.45 && v.y < 2.05);
    const southReach = Math.max(...level1.filter((v) => v.z > 0.64).map((v) => v.x));
    const eastReach = Math.max(...level1.filter((v) => v.x > 1.08).map((v) => v.z));
    assert.ok(southReach >= 1.085, `南向玻璃应伸到东向转角，实际 x=${southReach.toFixed(3)}`);
    assert.ok(eastReach >= 0.68, `东向玻璃应伸到南向转角，实际 z=${eastReach.toFixed(3)}`);
    const cornerPosts = triangleSpans(red).filter((s) =>
      s.cy > 1.45 && s.cy < 2.05 && s.dx < 0.07 && s.dz < 0.07 && s.dy > 0.4
      && s.cx > 1.03 && s.cz > 0.55);
    assert.equal(cornerPosts.length, 0, '东南转角处不应出现竖向红钢角柱');
  });
});

test('悬吊 Hatch 梯是 6 级开敞踏步、红钢拉杆，并新增 12 个圆环形踏步端头，仍悬在溪面之上', () => {
  withModel((model) => {
    const stair = named(model, 'c05-suspended-stream-hatch-stair');
    assert.equal(stair.userData.treadCount, 6);
    assert.equal(stair.userData.openRiser, true);
    assert.equal(stair.userData.treadHangerRodCount, 12);
    const ends = named(model, 'c05-hatch-stair-tread-end-loops');
    assert.equal(ends.userData.treadEndLoopCount, 12);
    const endsBound = bounds(ends);
    assert.ok(endsBound.max.y <= bounds(stair).max.y + 0.05, '踏步端头圆环应与踏步同高');
    assert.ok(endsBound.min.z < 0.3 && endsBound.max.z > 0.45, '踏步端头圆环应逐级向溪边下降');
    const poolTop = bounds(named(model, 'c02-bear-run-lower-step')).max.y;
    assert.ok(bounds(stair).min.y > poolTop + 0.5, '梯段下端应仍悬在熊溪水面之上');
    const red = named(model, 'c06-cherokee-red-steel-mullions');
    assert.ok((red.userData.hangingRodCount as number) >= 12, '红钢竖拉杆应按踏步成对垂下');
  });
});

test('熊溪上游主瀑布下游还有一道更低的小跌水，潭水一直连续到下游池', () => {
  withModel((model) => {
    const upper = named(model, 'c02-bear-run-waterfall-cascade');
    const lower = named(model, 'c02-bear-run-lower-step');
    const u = bounds(upper);
    const l = bounds(lower);
    assert.ok(l.min.z > u.max.z + 0.5, '下游小跌水应在上游大瀑布的南侧（+Z）');
    const upperDrop = u.max.y - u.min.y;
    const lowerDrop = l.max.y - l.min.y;
    assert.ok(upperDrop > lowerDrop * 3, `上游主瀑 ${upperDrop.toFixed(2)} 应显著高于下游低阶 ${lowerDrop.toFixed(2)}`);
    assert.ok(l.max.y < u.max.y - 0.5, '下游跌水的跌坎高度应远低于主瀑布顶部');
    const stream = bounds(named(model, 'c02-bear-run-stream-and-pool'));
    assert.ok(stream.max.z > l.max.z + 0.2, '主池和下游池应连续流到更低跌水之外');
    assert.ok(lower.userData.downstreamFall === true);
  });
});

test('入户石桥两端各有一个粗石种植池，桥面中部嵌入四盏方形地灯', () => {
  withModel((model) => {
    const planters = named(model, 'c08-entry-bridge-stone-planters');
    assert.equal(planters.userData.planterCount, 2);
    assert.equal(planters.userData.atBothBridgeEnds, true);
    const pb = bounds(planters);
    assert.ok(pb.min.x < 1.1 && pb.max.x > 2.6, '两个种植池应分别位于桥的东西两端');
    const lights = named(model, 'c08-entry-bridge-inlaid-deck-lights');
    assert.equal(lights.userData.deckLightCount, 4);
    assert.equal(lights.userData.inlaid, true);
    const lb = bounds(lights);
    assert.ok(lb.min.x > 1.65 && lb.max.x < 2.0 && lb.min.z > -0.45 && lb.max.z < -0.2, '四盏地灯应嵌在桥面中部的方形灯板内');
    const panelTop = bounds(named(model, 'c04-terrace-bullnose-copings')).max.y;
    assert.ok(lb.max.y < panelTop, '地灯应嵌在桥面内，不应高于屋顶压顶');
  });
});

test('朝向关系正确：烟囱在北侧岩壁前，一层起居室露台直接悬于上游主瀑布之上', () => {
  withModel((model) => {
    const chimney = bounds(named(model, 'c03-sandstone-hearth-chimney-core'));
    const cascade = bounds(named(model, 'c02-bear-run-waterfall-cascade'));
    const slab = named(model, 'c04-ochre-cantilevered-concrete-terraces');
    const slabSouth = worldVertices(slab).filter((v) => v.x > -0.8 && v.x < 0.9 && v.z > 0.6);
    const slabBottom = Math.min(...slabSouth.map((v) => v.y));
    const copingSouth = maxZInBand(worldVertices(named(model, 'c04-terrace-bullnose-copings')), 1.4, 1.86);
    assert.ok(chimney.getCenter(new THREE.Vector3()).z < -0.2, '烟囱在屋身北侧，背靠岩壁');
    assert.ok(copingSouth > cascade.max.z + 0.1, '一层南露台应伸出到瀑布跌唇以上');
    assert.ok(slabBottom > cascade.max.y + 0.3, '瀑布应直接跌在起居室悬挑板下方而不是远在屋前');
    assert.ok(cascade.getCenter(new THREE.Vector3()).x > -0.5 && cascade.getCenter(new THREE.Vector3()).x < 0.7, '主瀑布应落在起居室的纵向中轴附近');
  });
});

test('露台女儿墙是 660 mm 级的实心混凝土栏板，压顶为圆润的牛鼻线脚', () => {
  withModel((model) => {
    const trim = named(model, 'c04-terrace-bullnose-copings');
    assert.equal(trim.userData.roundedParapetCap, true);
    assert.equal(trim.userData.parapetHeightMeters, 0.66);
    assert.ok((trim.userData.bullnoseRollRadius as number) >= 0.01, '压顶应有可见圆角半径');
    const verts = worldVertices(trim);
    const level2Top = Math.max(...verts.filter((v) => v.y > 2.3 && v.y < 2.5 && v.z > 1.8).map((v) => v.y));
    assert.ok(level2Top > 2.42, `二层南侧压顶圆卷应上探到 ${level2Top.toFixed(3)}`);
    assert.ok(Math.abs(level2Top - 2.426) < 0.01, '二层南侧压顶顶点应位于圆卷牛鼻线脚的高度');
  });
});
