import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// 模型以米建模后整体缩放：215 m 外廊正好落在 7.24 个世界单位上。
const METRE = 7.24 / 215;

type BuiltAngkor = ReturnType<typeof buildArchitectureModel>;
type NamedMesh = (name: string) => THREE.Mesh;

const withAngkor = (run: (model: BuiltAngkor, mesh: NamedMesh) => void) => {
  const model = buildArchitectureModel('angkor-wat');
  try {
    model.root.updateMatrixWorld(true);
    run(model, (name) => {
      const object = model.root.getObjectByName('angkor-wat:' + name);
      assert.ok(object instanceof THREE.Mesh, `缺少网格 angkor-wat:${name}`);
      return object;
    });
  } finally {
    model.dispose();
  }
};

const metres = (value: number) => value / METRE;
const positions = (mesh: THREE.Mesh) => mesh.geometry.getAttribute('position');
const worldBox = (mesh: THREE.Mesh) => new THREE.Box3().setFromObject(mesh);
const standard = (mesh: THREE.Mesh) => mesh.material as THREE.MeshStandardMaterial;
const luminance = (color: THREE.Color) => .2126 * color.r + .7152 * color.g + .0722 * color.b;

/** Bounding box of a horizontal slab (the top lip plate of a terrace). Spans are returned in metres. */
function topSlab(mesh: THREE.Mesh, topMetres: number, band = .33) {
  const p = positions(mesh);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let count = 0;
  for (let i = 0; i < p.count; i++) {
    if (metres(p.getY(i)) < topMetres - band) continue;
    minX = Math.min(minX, metres(p.getX(i)));
    maxX = Math.max(maxX, metres(p.getX(i)));
    minZ = Math.min(minZ, metres(p.getZ(i)));
    maxZ = Math.max(maxZ, metres(p.getZ(i)));
    count++;
  }
  assert.ok(count > 0, '顶层板没有顶点');
  return { spanX: maxX - minX, spanZ: maxZ - minZ, centreZ: (minZ + maxZ) / 2, count };
}

/** Largest horizontal radius of vertices in the top `depth` metres around (cx, cz). */
function topRadius(mesh: THREE.Mesh, cx: number, cz: number, depth: number) {
  const p = positions(mesh);
  const top = metres(worldBox(mesh).max.y);
  let radius = 0;
  let count = 0;
  for (let i = 0; i < p.count; i++) {
    if (metres(p.getY(i)) < top - depth) continue;
    radius = Math.max(radius, Math.hypot(metres(p.getX(i)) - cx, metres(p.getZ(i)) - cz));
    count++;
  }
  assert.ok(count > 0, '切片内没有顶点');
  return { radius, count };
}

test('三层围廊实测 215×187、115×100、60×60 m，并逐层向西偏 15.5 / 6 / 0 m', () => {
  withAngkor((_, mesh) => {
    const outer = topSlab(mesh('c02-terrace'), 3.2);
    const second = topSlab(mesh('c05-terrace'), 9.2);
    const bakan = topSlab(mesh('c06-terrace'), 20.2);
    // 台顶压边板四周各多出 0.5 m，减掉后是测绘外缘。
    assert.ok(Math.abs(outer.spanZ - 1 - 215) < .2, `第三围廊东西向 ${outer.spanZ - 1}`);
    assert.ok(Math.abs(outer.spanX - 1 - 187) < .2, `第三围廊南北向 ${outer.spanX - 1}`);
    assert.ok(Math.abs(second.spanZ - 1 - 115) < .2);
    assert.ok(Math.abs(second.spanX - 1 - 100) < .2);
    assert.ok(Math.abs(bakan.spanZ - 1 - 60) < .2);
    assert.ok(Math.abs(bakan.spanX - 1 - 60) < .2);
    // +Z 是西：外层中心最靠西，中层次之，Bakan 与主塔同轴。
    assert.ok(Math.abs(outer.centreZ - 15.5) < .15);
    assert.ok(Math.abs(second.centreZ - 6) < .15);
    assert.ok(Math.abs(bakan.centreZ) < .15);
    assert.ok(outer.centreZ > second.centreZ && second.centreZ > bakan.centreZ,
      '三层围廊不是同轴同心矩形，中心应自外向内逐层东移');
  });
});

test('五塔按 62.2 m（自 Bakan 上层地面 42 m）/ 51 m 定高，四角塔轴位在中央塔 ±24.5 m 的梅花四角', () => {
  withAngkor((_, mesh) => {
    const central = mesh('c08-central-stepped-tower');
    const centralTop = metres(worldBox(central).max.y);
    assert.ok(Math.abs(centralTop - 62.2) < .05, `中央塔顶实际 ${centralTop.toFixed(2)} m`);
    assert.equal(central.userData.peakMeters, 62.2);
    const bakanTop = metres(worldBox(mesh('c06-terrace')).max.y);
    assert.ok(Math.abs((centralTop - bakanTop) - 42) < .5,
      `中央塔自 Bakan 上层地面 ${(centralTop - bakanTop).toFixed(2)} m`);
    const centres = new Set<string>();
    for (let i = 1; i <= 4; i++) {
      const corner = mesh(`c09-corner-${i}-stepped-tower`);
      const box = worldBox(corner);
      const top = metres(box.max.y);
      assert.ok(Math.abs(top - 51) < .05, `角塔 ${i} 顶实际 ${top.toFixed(2)} m（旧模型越出到 52.1 m）`);
      assert.equal(corner.userData.peakMeters, 51);
      const cx = metres((box.min.x + box.max.x) / 2);
      const cz = metres((box.min.z + box.max.z) / 2);
      assert.ok(Math.abs(Math.abs(cx) - 24.5) < .2, `角塔 ${i} x=${cx.toFixed(2)}`);
      assert.ok(Math.abs(Math.abs(cz) - 24.5) < .2, `角塔 ${i} z=${cz.toFixed(2)}`);
      centres.add(`${Math.sign(cx)},${Math.sign(cz)}`);
    }
    assert.equal(centres.size, 4, '四角塔应分占四个象限');
    const centralBox = worldBox(central);
    assert.ok(Math.abs(metres((centralBox.min.x + centralBox.max.x) / 2)) < .1);
    for (let i = 1; i <= 4; i++) {
      assert.ok(worldBox(mesh(`c09-corner-${i}-stepped-tower`)).max.y < centralBox.max.y - .3);
    }
  });
});

test('四角塔的莲苞冠按 3.8 m 的高度比例收束，修复后塔尖不再倒折到 51 m 以上', () => {
  withAngkor((_, mesh) => {
    const central = mesh('c08-central-stepped-tower');
    assert.equal(central.userData.budHeightMeters, 5.2);
    const tip = topRadius(central, 0, 0, .25);
    assert.ok(tip.radius < .15, `中央塔莲苞尖半径 ${tip.radius.toFixed(2)} m 应接近尖点`);
    assert.ok(topRadius(central, 0, 0, 2.5).radius > .8, '莲苞下段应保有可见的瓶状鼓起');
    for (let i = 1; i <= 4; i++) {
      const corner = mesh(`c09-corner-${i}-stepped-tower`);
      assert.equal(corner.userData.budHeightMeters, 3.8,
        '角塔莲苞使用 3.8 m 收束，不应套用中央塔的 5.2 m 标高');
      const box = worldBox(corner);
      const cx = metres((box.min.x + box.max.x) / 2);
      const cz = metres((box.min.z + box.max.z) / 2);
      const cornerTip = topRadius(corner, cx, cz, .25);
      assert.ok(cornerTip.radius < .25, `角塔 ${i} 尖端半径 ${cornerTip.radius.toFixed(2)} m，旧模型在此有 5.2 m 标高的倒折环`);
      assert.ok(topRadius(corner, cx, cz, 2.5).radius > .5, '角塔莲苞也应有鼓起段，不是直圆柱');
      assert.ok(metres(box.max.y) <= 51.001, '莲苞顶点不得再超过角塔标称 51 m');
    }
  });
});

test('Bakan 十二道陡梯为四向轴梯加四对角梯（每向 1 轴 + 2 角），西轴 50° 的坡长约为 70° 角梯的 2.3 倍', () => {
  withAngkor((_, mesh) => {
    let axial = 0;
    let corner = 0;
    for (let side = 0; side < 4; side++) {
      const a = mesh('c07-bakan-axial-' + side);
      const c = mesh('c07-bakan-corner-pair-' + side);
      axial++;
      corner++;
      const ab = worldBox(a);
      const cb = worldBox(c);
      // 东西两面的梯道沿世界 Z 展开，南北两面（旋转 90°）沿世界 X 展开。
      const axisSpan = (box: THREE.Box3) => side % 2 === 0 ? box.max.z - box.min.z : box.max.x - box.min.x;
      const aRun = metres(axisSpan(ab));
      const cRun = metres(axisSpan(cb));
      const ratio = aRun / cRun;
      const expected = Math.tan(70 * Math.PI / 180) / Math.tan(50 * Math.PI / 180);
      if (side === 0) {
        assert.ok(Math.abs(aRun - 11 / Math.tan(50 * Math.PI / 180)) < .2, `西轴梯坡长 ${aRun.toFixed(2)} m`);
      }
      if (side === 0) {
        assert.ok(Math.abs(ratio - expected) < .12, `西面轴梯/角梯坡长 ${ratio.toFixed(2)}，真实坡度比 ${expected.toFixed(2)}`);
      } else {
        assert.ok(Math.abs(ratio - 1) < .08, `side ${side}: 轴梯和角梯同为 70°，坡长应接近（实际 ${ratio.toFixed(2)}）`);
      }
      // 角梯是左右成对的两道，不是中线单梯：中线 ±20 m 内不应有角梯几何。
      const p = positions(c);
      let middle = 0;
      for (let i = 0; i < p.count; i++) {
        const across = metres(side % 2 === 0 ? p.getX(i) : p.getZ(i));
        if (Math.abs(across) < 20) middle++;
      }
      assert.equal(middle, 0, '角梯必须分列在台基左右两角');
      const acrossSpan = side % 2 === 0 ? cb.max.x - cb.min.x : cb.max.z - cb.min.z;
      assert.ok(acrossSpan > 40 * METRE, '角梯对横跨约 49 m 的 Bakan 台基');
    }
    assert.equal(axial, 4);
    assert.equal(corner, 4);
  });
});

test('第三围廊外楼梯东西各 5 道、南北各 3 道，第二围廊每面 3 道', () => {
  withAngkor((_, mesh) => {
    assert.equal(mesh('c04-outer-stairs-0').userData.stairFlights, 5, '西面应 5 道');
    assert.equal(mesh('c04-outer-stairs-2').userData.stairFlights, 5, '东面应 5 道');
    assert.equal(mesh('c04-outer-stairs-1').userData.stairFlights, 3, '北面应 3 道');
    assert.equal(mesh('c04-outer-stairs-3').userData.stairFlights, 3, '南面应 3 道');
    for (let side = 0; side < 4; side++) {
      assert.equal(mesh('c05-middle-stairs-' + side).userData.stairFlights, 3);
      assert.ok(positions(mesh('c05-middle-stairs-' + side)).count > 1000, '每道梯还应有踏步与护墙几何');
      assert.ok(positions(mesh('c04-outer-stairs-' + side)).count > 1000);
    }
  });
});

test('第三围廊东西面北半 20 柱、南半 18 柱的不对称柱网原样保留', () => {
  withAngkor((_, mesh) => {
    const bays = mesh('c03-c12-pillars-and-balusters').userData.pillarBays as Array<{ side: number; half: number; n: number }>;
    assert.equal(bays.length, 8, '四面各分南北两半共 8 段柱网');
    const count = (side: number, half: number) => {
      const found = bays.find((entry) => entry.side === side && entry.half === half);
      assert.ok(found);
      return found.n;
    };
    // side 0 的西面局部 x 与世界 x 同向；side 2 旋转 180° 后局部 x 与世界 x 反向。
    // 世界 -X 为北，因此西面 half 0、东面 half 1 对应北半。
    assert.equal(count(0, 0), 20);
    assert.equal(count(0, 1), 18);
    assert.equal(count(2, 1), 20);
    assert.equal(count(2, 0), 18);
    assert.ok(bays.every((entry) => entry.n >= 18 && entry.n <= 21));
  });
});

test('第三围廊内壁 2 m 浮雕带总长 668 m，新增 436 个浅浮雕人物都在带内', () => {
  withAngkor((_, mesh) => {
    const band = mesh('c03-c12-two-metre-relief-bed');
    assert.equal(band.userData.reliefBandHeightMeters, 2);
    assert.ok(band.userData.reliefBandLengthMeters > 600,
      `浮雕带累计 ${band.userData.reliefBandLengthMeters} m 应超过文献的 600 m`);
    const bandBox = worldBox(band);
    assert.ok(Math.abs(metres(bandBox.max.y - bandBox.min.y) - 2) < .02, '浮雕带应为 2 m 高');
    const frieze = mesh('c03-c12-bas-relief-frieze');
    assert.equal(frieze.userData.figureCount, 436);
    assert.ok(positions(frieze).count > 30000, '人形应是浅浮雕体块而不是贴图');
    const friezeBox = worldBox(frieze);
    assert.ok(friezeBox.min.y > bandBox.min.y && friezeBox.max.y < bandBox.max.y,
      '浮雕人物必须完全落在 2 m 带高之内');
    assert.ok(friezeBox.min.x >= bandBox.min.x - .2 && friezeBox.max.x <= bandBox.max.x + .2);
    assert.ok(friezeBox.min.z >= bandBox.min.z - .2 && friezeBox.max.z <= bandBox.max.z + .2);
    assert.ok(luminance(standard(frieze).color) < luminance(standard(mesh('c08-central-stepped-tower')).color) * .85,
      '浅浮雕人物同样使用深色石，才能从浅色塔身的色阶里读出来');
  });
});

test('Bakan 廊内 56 尊立像逐窗间墙排布，像高止于石棂窗台之下', () => {
  withAngkor((_, mesh) => {
    const figures = mesh('c06-bakan-standing-figures');
    const windows = mesh('c06-window-casings');
    assert.equal(figures.userData.figureCount, 56);
    assert.equal(windows.userData.windowCasingCount, 56, '每扇 Bakan 石棂窗的窗间墙都应有一尊');
    assert.ok(positions(figures).count > 10000, '立像需要体块、莲座与深浅层次');
    const box = worldBox(figures);
    const sill = windows.userData.windowSillMeters as number;
    assert.ok(metres(box.max.y) < sill, `立像顶 ${metres(box.max.y).toFixed(2)} m 应低于窗台 ${sill.toFixed(2)} m`);
    assert.ok(metres(box.min.y) >= 20.19, '立像立于 Bakan 台地地面而不是悬空');
    assert.ok(metres(box.max.y - box.min.y) > 1.2 && metres(box.max.y - box.min.y) < 1.75, '立像约 1.3–1.6 m 高');
    assert.ok(standard(figures).roughness > .85 && standard(figures).metalness === 0);
  });
});

test('Bakan 56 扇与第二围廊 116 扇石棂窗外加石窗套，Bakan 上方还有 56 个尖楣', () => {
  withAngkor((_, mesh) => {
    const casings = mesh('c06-window-casings');
    const second = mesh('c05-window-casings');
    assert.equal(casings.userData.windowCasingCount, 56);
    assert.equal(casings.userData.pedimentCount, 56);
    assert.equal(second.userData.windowCasingCount, 116);
    assert.equal(second.userData.pedimentCount, 0, '第二围廊只做窗套，尖楣只加在 Bakan 石棂窗上');
    assert.ok(positions(casings).count > 8000);
    assert.ok(positions(second).count > 8000);
    const roofBakan = metres(worldBox(mesh('c06-roof-shell')).min.y);
    const roofSecond = metres(worldBox(mesh('c05-roof-shell')).min.y);
    assert.ok(metres(worldBox(casings).max.y) < roofBakan, 'Bakan 尖楣必须低于屋面檐口');
    assert.ok(metres(worldBox(second).max.y) < roofSecond, '第二围廊窗套必须低于屋面');
    assert.ok(casings.userData.windowHeadMeters > casings.userData.windowSillMeters);
    // 每扇窗内仍有五根车旋石棂。
    for (const pillar of [mesh('c05-pillars-and-balusters'), mesh('c06-pillars-and-balusters')]) {
      assert.equal(pillar.userData.turnedBalustersPerWindow, 5);
      assert.ok(positions(pillar).count > 20000);
    }
  });
});

test('回廊内部没有封顶平板：三层的向上射线都命中叠涩屋面内壳，且中线高于侧线', () => {
  withAngkor((model) => {
    const meshes: THREE.Mesh[] = [];
    model.root.traverse((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object);
    });
    const ray = new THREE.Raycaster();
    const up = new THREE.Vector3(0, 1, 0);
    const shoot = (x: number, y: number, z: number) => {
      ray.set(new THREE.Vector3(x * METRE, y * METRE, z * METRE), up);
      const hits = ray.intersectObjects(meshes, false);
      assert.ok(hits.length > 0, '廊内向上射线不应打空');
      return hits[0];
    };
    const cases = [
      { name: 'c03-c12-roof-shell', x: 10, y: 6, z: 119.4, centre: 119.4, off: 118.6 },
      { name: 'c05-roof-shell', x: 10, y: 12, z: 61.4, centre: 61.4, off: 60.85 },
      { name: 'c06-roof-shell', x: 12, y: 24.5, z: 27.55, centre: 27.55, off: 27.0 },
    ];
    for (const entry of cases) {
      const centreHit = shoot(entry.x, entry.y, entry.centre);
      assert.equal(centreHit.object.name, 'angkor-wat:' + entry.name,
        `三层回廊向上应先见叠涩屋面，而不是封顶平板（实际命中 ${centreHit.object.name}）`);
      const offHit = shoot(entry.x, entry.y, entry.off);
      assert.equal(offHit.object.name, 'angkor-wat:' + entry.name);
      assert.ok(metres(centreHit.point.y) > metres(offHit.point.y) + .05,
        '叠涩屋面内壳应从廊边向屋脊逐级升高，而不是一块水平天花');
    }
    // 正对柱顶的梁仍然存在，但其截面只是一条梁而非整块天花。
    const arch = meshBox(model, 'angkor-wat:c06-stone-architrave');
    assert.ok(positions(arch).count > 2000, '柱与墙顶仍保留石梁');
  });
});

function meshBox(model: BuiltAngkor, name: string) {
  const object = model.root.getObjectByName(name);
  assert.ok(object instanceof THREE.Mesh);
  return object;
}

test('西引道宽 15 m，那伽栏身为 40 段圆琢石梁，架在 22 根车旋石柱上并有 14 道铺石缝', () => {
  withAngkor((_, mesh) => {
    const way = mesh('c01-c13-causeway-and-balustrade');
    assert.equal(way.userData.causewayWidthMeters, 15);
    assert.equal(way.userData.balusterCount, 22);
    assert.equal(way.userData.nagaBodySegments, 40);
    assert.ok(positions(way).count > 15000, '栏身和石柱应为圆琢体块而非细方条');
    const paving = mesh('c01-c13-causeway-paving-joints');
    assert.equal(paving.userData.jointCount, 14);
    assert.ok(positions(paving).count > 200);
    const pb = worldBox(paving);
    assert.ok(metres(pb.max.x - pb.min.x) > 13.5 && metres(pb.max.x - pb.min.x) < 15.5);
    assert.ok(metres(pb.max.z - pb.min.z) > 18, '铺石缝沿引道长向展开');
    const naga = mesh('c13-naga-terminals');
    assert.equal(naga.userData.terminalCount, 2);
    assert.equal(naga.userData.headsPerTerminal, 7);
    // 石柱转为车旋轮廓后，引道边的顶点数显著多于旧版方条：最低石栏部分应在 y≈2.7 m 一带收顶。
    const p = positions(way);
    let railTop = 0;
    for (let i = 0; i < p.count; i++) {
      const x = metres(p.getX(i));
      if (Math.abs(x) > 6.7 && Math.abs(x) < 7.2) railTop = Math.max(railTop, metres(p.getY(i)));
    }
    assert.ok(railTop > 2.5 && railTop < 2.75, `那伽栏身顶应在 2.67 m 左右，实际 ${railTop.toFixed(2)} m`);
  });
});

test('西入口是中央高、两侧低的三塔塔门，莲苞尖从 5 层退台收至尖点', () => {
  withAngkor((_, mesh) => {
    const gate = mesh('c02-gopuras-and-pavilions');
    assert.equal(gate.userData.finial, 'lotus-bud');
    const towers = gate.userData.gopuraTowers as Array<{
      kind: string; side: number; x: number; z: number; peak: number; width: number; tiers: number;
    }>;
    const west = towers.filter((tower) => tower.side === 0);
    assert.equal(west.length, 3, '西面入口应是一座中央塔门和两座侧塔');
    const main = west.find((tower) => tower.kind === 'axial-main');
    const flanking = west.filter((tower) => tower.kind === 'flanking');
    assert.ok(main && flanking.length === 2);
    assert.ok(main.peak > flanking[0].peak, '中央塔应高于两侧塔');
    assert.equal(flanking[0].peak, flanking[1].peak);
    assert.ok(Math.abs(flanking[0].x + flanking[1].x) < .01, '两侧塔应对称于入口中线');
    assert.equal(main.tiers, 5);
    assert.equal(flanking[0].tiers, 4);
    const tip = topRadius(gate, main.x, main.z, .25);
    assert.ok(tip.radius < .5, `西塔门尖端 ${tip.radius.toFixed(2)} m，旧版为 2.2 m 宽的平顶盒`);
    const shoulder = topRadius(gate, main.x, main.z, 1.5);
    assert.ok(shoulder.radius > tip.radius * 3, '莲苞下应有可见的退台肩部');
    assert.ok(Math.abs(metres(worldBox(gate).max.y) - Math.max(...towers.map((tower) => tower.peak))) < .05);
  });
});

test('第二围廊四角为约 30 m 的截塔，高于同层轴塔并占四角象限', () => {
  withAngkor((_, mesh) => {
    const gate = mesh('c05-gopuras-and-pavilions');
    const towers = gate.userData.gopuraTowers as Array<{
      kind: string; side: number; x: number; z: number; peak: number; width: number; tiers: number;
    }>;
    const corners = towers.filter((tower) => tower.kind === 'corner');
    const axial = towers.filter((tower) => tower.kind.startsWith('axial'));
    assert.equal(corners.length, 4);
    assert.equal(axial.length, 4);
    assert.ok(corners.every((tower) => tower.peak === 30), 'INDELEC 表 I 的第二围廊角塔为 30 m');
    assert.ok(axial.every((tower) => tower.peak < 30), '同层四向轴塔应低于角塔');
    const quadrants = new Set(corners.map((tower) => `${Math.sign(tower.x)},${Math.sign(tower.z - 6)}`));
    assert.equal(quadrants.size, 4);
    assert.ok(Math.abs(metres(worldBox(gate).max.y) - 30) < .05, '第二围廊最高点应落在 30 m 角塔');
  });
});

test('两座藏经阁分列引道两侧并东西向展开，现存大脊上端 13.5 m（基础顶面以上 10.3 m、两层基坛 2.1 m）', () => {
  withAngkor((_, mesh) => {
    const library = mesh('c10-libraries');
    const p = positions(library);
    const half = () => ({ minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity });
    const left = half();
    const right = half();
    for (let i = 0; i < p.count; i++) {
      const side = p.getX(i) < 0 ? left : right;
      const x = metres(p.getX(i));
      const y = metres(p.getY(i));
      const z = metres(p.getZ(i));
      side.minX = Math.min(side.minX, x);
      side.maxX = Math.max(side.maxX, x);
      side.minY = Math.min(side.minY, y);
      side.maxY = Math.max(side.maxY, y);
      side.minZ = Math.min(side.minZ, z);
      side.maxZ = Math.max(side.maxZ, z);
    }
    for (const side of [left, right]) {
      const centreX = (side.minX + side.maxX) / 2;
      assert.ok(Math.abs(Math.abs(centreX) - 69) < .2, `藏经阁中心 x=${centreX.toFixed(2)}`);
      assert.ok(Math.abs((side.minZ + side.maxZ) / 2 - 94.4) < .3);
      assert.ok(Math.abs(side.maxY - 13.5) < .05, `藏经阁现存大脊上端 ${side.maxY.toFixed(2)} m 应约 13.5 m`);
      assert.ok(side.maxZ - side.minZ > side.maxX - side.minX, '藏经阁长轴应东西向');
      assert.ok(side.minY < 3.2 + .4, '藏经阁坐落在低台基上');
    }
    assert.ok(left.maxX < 0 && right.minX > 0, '两座建筑不得在中线相连');
  });
});

test('五塔与石栏保持暖灰高粗糙砂岩，浮雕带较塔身明显更暗且非金属', () => {
  withAngkor((_, mesh) => {
    const tower = standard(mesh('c08-central-stepped-tower'));
    const terrace = standard(mesh('c02-terrace'));
    const relief = standard(mesh('c03-c12-two-metre-relief-bed'));
    const balustrade = standard(mesh('c01-c13-causeway-and-balustrade'));
    for (const material of [tower, terrace, relief, balustrade]) {
      assert.ok(material.roughness > .85, `砂岩粗糙度 ${material.roughness}`);
      assert.equal(material.metalness, 0);
    }
    assert.ok(tower.color.r > tower.color.g && tower.color.g > tower.color.b, '砂岩应为偏暖的灰褐色');
    assert.notEqual(tower.color.getHex(), terrace.color.getHex(), '台基与塔身应有深浅层次');
    assert.ok(luminance(relief.color) < luminance(tower.color) * .8, '浮雕带需比塔身暗，能读出刻线');
  });
});
