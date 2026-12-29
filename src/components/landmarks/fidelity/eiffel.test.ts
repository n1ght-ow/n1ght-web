import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import { LANDMARKS } from '../../../data/landmarks';

// 现实依据（仓库内实景与审计）：
// - artifacts/landmarks/research/eiffel/README.md（330 m / 124.9 m / 57.63、115.73、276.13 m / 74 m 装饰拱）
// - artifacts/landmarks/local/fidelity-20261218/eiffel/refs/ 下的 2010–2025 实景细节（一层名板、拱肩圆孔、
//   二层悬挑檐口与转角托架、X 格栏板、二层下大 X 与菱格带、顶部开放灯笼格构与天线筒、南腿楼梯）。
type Built = ReturnType<typeof buildArchitectureModel>;
const M = 1 / 41.25;
const FIRST = 57.63 * M;
const SECOND = 115.73 * M;
const SUMMIT = 276.13 * M;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('eiffel');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`eiffel:${name}`);
  assert.ok(object, `缺少 eiffel:${name}`);
  assert.ok(object instanceof THREE.Mesh, `eiffel:${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function vertices(mesh: THREE.Mesh) {
  const attribute = mesh.geometry.getAttribute('position');
  const out: Array<[number, number, number]> = [];
  for (let index = 0; index < attribute.count; index++) {
    out.push([attribute.getX(index), attribute.getY(index), attribute.getZ(index)]);
  }
  return out;
}

function cast(
  meshes: THREE.Object3D[],
  origin: [number, number, number],
  direction: [number, number, number],
) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(...origin),
    new THREE.Vector3(...direction).normalize(),
    0,
    20,
  );
  return ray.intersectObjects(meshes, false);
}

function relativeLuminance(color: THREE.Color) {
  // three 的 Color 在启用色彩管理后已存储在线性工作空间，直接加权即可比较相对明度。
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

test('01 总高 330 m，一层 57.63 m、二层 115.73 m、顶层 276.13 m 的步行面标高成立', () => {
  withModel((model) => {
    const total = bounds(model.root);
    assert.ok(Math.abs(total.max.y / M - 330) < 0.6, `总高应为 330 m，实测 ${(total.max.y / M).toFixed(2)} m`);
    assert.ok(total.min.y > -0.02 && total.min.y < 0.02, '地坪应从 ±0 起算');

    const hitFirst = cast([named(model, 'c04-first-deck')], [0.72, 2.2, 0.63], [0, -1, 0])[0];
    assert.ok(hitFirst, '一层平台外环应被命中');
    assert.ok(Math.abs(hitFirst.point.y / M - 57.63) < 0.25,
      `一层平台步行面在 57.63 m，实测 ${(hitFirst.point.y / M).toFixed(2)} m`);

    const hitSecond = cast([named(model, 'c05-second-deck')], [0.43, 4.2, 0.35], [0, -1, 0])[0];
    assert.ok(hitSecond, '二层平台退台外环应被命中');
    assert.ok(Math.abs(hitSecond.point.y / M - 115.73) < 0.25,
      `二层平台步行面在 115.73 m，实测 ${(hitSecond.point.y / M).toFixed(2)} m`);

    const summit = named(model, 'c07-summit-decks-and-cupola');
    const summitLevels = vertices(summit).filter(([, y]) => Math.abs(y - SUMMIT) < 1e-5).length;
    assert.ok(summitLevels >= 4, '顶层平台面必须落在 276.13 m 的标高处');
  });
});

test('02 四脚砌体墩外缘拉开 121.4 m 总宽，铁腿中心距 101.4 m', () => {
  withModel((model) => {
    const names = ['north', 'east', 'south', 'west'];
    const pads = names.map((name) => named(model, `c01-${name}-masonry`));
    const all = new THREE.Box3();
    for (const pad of pads) all.union(bounds(pad));
    assert.ok(Math.abs((all.max.x - all.min.x) / M - 121.4) < .25,
      `基座外缘总宽应为 121.4 m，实测 ${((all.max.x - all.min.x) / M).toFixed(1)} m`);
    assert.ok(Math.abs((all.max.z - all.min.z) / M - 121.4) < .25, '基座外缘进深同样为 121.4 m');

    const centers = pads.map((pad) => bounds(pad).getCenter(new THREE.Vector3()));
    for (const center of centers) {
      assert.ok(Math.abs(Math.abs(center.x) / M - 50.7) < 1.2, '每脚石基中心应落在 101.4 m 腿中心距上');
      assert.ok(Math.abs(Math.abs(center.z) / M - 50.7) < 1.2, '每脚石基中心应落在 101.4 m 腿中心距上');
    }
    // 四组垫块各自独立，不是通铺广场：x、z 各只有两个相隔 101.4 m 的落点
    const xs = [...new Set(centers.map((center) => Math.round(center.x / M)))].sort((a, b) => a - b);
    const zs = [...new Set(centers.map((center) => Math.round(center.z / M)))].sort((a, b) => a - b);
    assert.equal(xs.length, 2, '东西两列石基');
    assert.equal(zs.length, 2, '南北两排石基');
    assert.ok(Math.abs(xs[1] - xs[0] - 101.4) < 2.4, '石基中心距 101.4 m');
    assert.ok(Math.abs(zs[1] - zs[0] - 101.4) < 2.4, '石基中心距 101.4 m');
    for (const name of names) {
      const shoes = named(model, `c01-${name}-bearing-shoes`);
      assert.ok(shoes.geometry.getAttribute('position').count > 200, `${name} 脚应有铸铁承座与锚固件`);
    }
  });
});

test('03 八道装饰拱跨 74 m，拱顶与一层平台之间保留透空', () => {
  withModel((model) => {
    const arch = named(model, 'c03-arch-chords');
    const b = bounds(arch);
    const points = vertices(arch);
    // 拱位于塔腿内收的斜面里，四向旋转后外包盒会被平面偏移撑大；按“拱面内”的
    // 主坐标分别量取南北向与东西向的拱跨。
    const front = points.filter(([x, , z]) => Math.abs(z) > 0.94 && Math.abs(x) < 0.94);
    const side = points.filter(([x, , z]) => Math.abs(x) > 0.94 && Math.abs(z) < 0.94);
    const span = (values: number[]) => Math.max(...values) - Math.min(...values);
    const spanX = span(front.map(([x]) => x)) / M;
    const spanZ = span(side.map(([, , z]) => z)) / M;
    // 实测值含弦杆截面外包（弦杆中心线跨 74 m，外包约 77.5 m）
    assert.ok(spanX > 73.5 && spanX < 78.5, `拱跨（含杆件截面）应约 74–78 m，实测 ${spanX.toFixed(1)} m`);
    assert.ok(spanZ > 73.5 && spanZ < 78.5, `东西向拱跨同样约 74–78 m，实测 ${spanZ.toFixed(1)} m`);
    assert.ok(b.max.y / M < 57.63 - 8, '拱顶低于一层平台，不能封到平台底');
    assert.ok(b.min.y / M < 8, '拱脚应落在塔脚附近，而不是悬空');
    assert.equal(arch.userData.arches, 8, '四面各两道：外平面与内平面各一道');
    assert.equal(arch.userData.spanMetres, 74);
    assert.equal(arch.userData.perFace, 2);
    assert.deepEqual(arch.userData.planes, ['outer', 'inner']);
    const top = vertices(arch).filter(([, y]) => y > 39 * M);
    const radii = top.map(([x, , z]) => Math.hypot(x, z) / M);
    assert.ok(radii.filter((r) => r > 34).length > 0, '外平面弧顶顶点存在');
    assert.ok(radii.filter((r) => r < 34).length > 0, '内平面镜像弧顶顶点存在');
    // 从正面射入拱洞中央应能直接穿过，不被实心墙填平
    const through = cast([arch], [0, 20 * M, 0.9], [0, 0, -1.8]);
    assert.equal(through.filter((hit) => hit.point.y > 10 * M && hit.point.y < 35 * M).length, 0,
      '拱下中央必须透空');
  });
});

test('04 拱肩沿弧线排列圆形「牛眼」花饰（每面至少 11 个）', () => {
  withModel((model) => {
    const oculi = named(model, 'c03-arch-oculi');
    assert.equal(oculi.userData.arches, 4, '四个立面都应有拱肩圆孔带');
    assert.ok(oculi.userData.oculiPerArch >= 11,
      `每面至少 11 个圆孔，实测 ${oculi.userData.oculiPerArch}`);
    assert.ok(oculi.geometry.getAttribute('position').count >= 4 * 11 * 24,
      '圆孔应以真实圆环几何表达，而不是空名字');
    const b = bounds(oculi);
    assert.ok(b.max.y / M > 34 && b.max.y / M < 47, '圆孔带贴近拱背、位于一层平台下方');
    const points = vertices(oculi);
    const zFacing = points.filter(([x, , z]) => Math.abs(z) > Math.abs(x)).length;
    assert.ok(zFacing > points.length * 0.3 && zFacing < points.length * 0.7,
      '圆孔应南北、东西四个面各占一半，而不是只做了一面');
  });
});

test('05 一层是环形平台：中央保留中庭开口，仅沿口铺透明玻璃环', () => {
  withModel((model) => {
    const deck = named(model, 'c04-first-deck');
    const center = cast([deck], [0, 2.2, 0], [0, -1, 0]);
    assert.equal(center.length, 0, '平台中央应是中空开口');
    const ring = cast([deck], [0.72, 2.2, 0.63], [0, -1, 0]);
    assert.ok(ring.length > 0, '中庭外侧应有一层环形平台');
    const glass = named(model, 'c04-glass-floor-and-guard');
    assert.equal(cast([glass], [0, 2.2, 0], [0, -1, 0]).length, 0, '玻璃环不能封死中央开口');
    assert.ok(cast([glass], [0.36, 2.2, 0], [0, -1, 0]).length > 0, '中庭沿口应有可看下去的玻璃带');
    const firstHit = (mesh: THREE.Mesh) => {
      for (let m = 0; m <= 35; m += .05) {
        if (cast([mesh], [m * M, 2.2, 0], [0, -1, 0]).length > 0) return m;
      }
      return -1;
    };
    assert.ok(Math.abs(firstHit(glass) - 14.5) < .06, `玻璃环内边应为 14.50 m，实测 ${firstHit(glass)}`);
    assert.ok(Math.abs(firstHit(deck) - 15.43) < .06, `一层实环内边应为 15.43 m，实测 ${firstHit(deck)}`);
  });
});

test('06 一层玻璃亭在四个立面连续围合（南侧也不应断空）', () => {
  withModel((model) => {
    const glass = named(model, 'c04-pavilion-windows');
    const y = FIRST + 0.08;
    const sides: Array<[[number, number, number], [number, number, number]]> = [
      [[0.05, y, 1.15], [0, 0, -1]],
      [[1.15, y, 0.05], [-1, 0, 0]],
      [[0.05, y, -1.15], [0, 0, 1]],
      [[-1.15, y, 0.05], [1, 0, 0]],
    ];
    for (const [origin, direction] of sides) {
      assert.ok(cast([glass], origin, direction).length > 0,
        `一层 ${JSON.stringify(origin)} 方向的玻璃围护缺失`);
    }
    const b = bounds(glass);
    assert.ok(b.max.x - b.min.x > 1.2 && b.max.z - b.min.z > 1.2, '玻璃带应环绕整个一层');
  });
});

test('07 一层檐口有 72 块科学家名板：每面 18 块，独立于梁格', () => {
  withModel((model) => {
    const frieze = named(model, 'c04-name-frieze');
    const position = frieze.geometry.getAttribute('position');
    assert.equal(frieze.userData.names, 72, '72 位法国科学家');
    assert.equal(frieze.userData.plaquesPerSide, 18, '每面 18 块名板');
    assert.equal(position.count, 72 * 24, '名板应是 72 块独立盒体且不被梁格混入');
    assert.ok(frieze.geometry.index, '名板批应保留索引');
    assert.equal(frieze.geometry.index!.count, 72 * 36);
    const b = bounds(frieze);
    assert.ok(Math.abs(b.max.x - b.min.x - 70.69 * M) < 1.0, '名板带贴着一层 70.69 m 外缘');
    const midY = (b.min.y + b.max.y) / 2;
    assert.ok(midY > FIRST - 0.09 && midY < FIRST, '名板带位于一层步道面下方的檐壁上');
    const lettering = named(model, 'c04-name-lettering');
    assert.equal(lettering.userData.plaques, 72);
    assert.equal(lettering.userData.strokesPerPlaque, 6);
    assert.equal(lettering.geometry.getAttribute('position').count, 72 * 6 * 24,
      '72 块名板各有 6 道凸起铭文笔画');
  });
});

test('08 一层栏板是密排细竖杆（每面 72 根），不是 18 根稀疏立柱', () => {
  withModel((model) => {
    const balusters = named(model, 'c04-balustrade-balusters');
    assert.equal(balusters.userData.sides, 4);
    assert.equal(balusters.userData.balustersPerSide, 72);
    assert.equal(balusters.geometry.getAttribute('position').count, 4 * 72 * 24,
      '四边共 288 根细竖杆');
    const b = bounds(balusters);
    assert.ok(b.min.y >= FIRST - 0.002 && b.max.y <= FIRST + 0.06, '竖杆只占栏杆高度');
    assert.ok(Math.abs(b.max.x - b.min.x - 70.69 * M * 0.98) < 0.8, '沿 70.69 m 外缘布置');
  });
});

test('09 二层平台下是深檐壁 + 每面 16 个托架，外挑宽于塔身', () => {
  withModel((model) => {
    const frieze = named(model, 'c05-frieze-band');
    const consoles = named(model, 'c05-cornice-consoles');
    const f = bounds(frieze);
    const overlap = (f.max.x - f.min.x) / M;
    assert.ok(Math.abs(overlap - 37.90) < .05, `檐壁外缘应为 37.90 m，实测 ${overlap.toFixed(2)} m`);
    assert.ok(f.max.y <= SECOND + 0.002 && f.min.y < SECOND - 0.08,
      '深檐壁应垂在二层平台下方'); 
    assert.equal(consoles.userData.sides, 4);
    assert.equal(consoles.userData.consolesPerSide, 16);
    const c = bounds(consoles);
    assert.ok(c.max.y <= SECOND + 0.002, '托架不能穿出步道');
    assert.ok(c.min.y > SECOND - 0.13, '托架挂在檐壁下缘以内');
    assert.ok(Math.abs((c.max.x - c.min.x) / M - 37.90) < .05, '托架沿 37.90 m 平台外缘布置');
  });
});

test('10 二层檐口四角有逐级内收的扇形转角托架', () => {
  withModel((model) => {
    const flares = named(model, 'c05-corner-flares');
    assert.equal(flares.userData.corners, 4);
    assert.ok(flares.userData.tiers >= 4, `转角应至少叠 4 级，实测 ${flares.userData.tiers}`);
    const points = vertices(flares);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const corner = points.filter(([x, , z]) => x * sx > 0.36 && z * sz > 0.36);
      assert.ok(corner.length > 0, `缺 (${sx}, ${sz}) 转角托架`);
    }
    const b = bounds(flares);
    assert.ok(b.max.y <= SECOND + 0.002 && b.min.y > SECOND - 0.21);
  });
});

test('11 二层栏板为每面 10 开间 X 形格纹，下部带交叉斜杆', () => {
  withModel((model) => {
    const lattice = named(model, 'c05-balustrade-x-lattice');
    assert.equal(lattice.userData.sides, 4);
    assert.equal(lattice.userData.baysPerSide, 10);
    assert.ok(lattice.geometry.getAttribute('position').count >= 4 * 10 * 2 * 24,
      '每开间两根斜杆（X 形）');
    const hit = cast([lattice], [0.05, SECOND + 0.014, 1.2], [0, 0, -1]);
    assert.ok(hit.length > 0, '沿栏杆高度横向射入应命中 X 格纹');
    const b = bounds(lattice);
    assert.ok(b.min.y > SECOND && b.max.y < SECOND + 0.075, 'X 格纹位于栏板下半段');
    assert.ok(Math.abs((b.max.x - b.min.x) / M - 36.80) < .05, '围着 36.80 m 的二层外廊外缘');
  });
});

test('12 二层下方的塔身合拢带：上层 6 个大 X 面板、下层细密菱格，向下逐渐放宽', () => {
  withModel((model) => {
    const coarse = named(model, 'c05-belt-coarse-x');
    const diamond = named(model, 'c05-belt-diamond-fretwork');
    const bc = bounds(coarse);
    const bd = bounds(diamond);
    assert.equal(coarse.userData.panelsPerSide, 6);
    assert.equal(diamond.userData.cellsPerSide, 12);
    assert.ok(Math.abs(bc.max.y - SECOND) < 0.02, '大 X 面板顶到二层平台底');
    assert.ok(Math.abs(bc.min.y - bd.max.y) < 0.02, '菱格带紧接在大 X 面板下方');
    assert.ok(bd.min.y / M > 100 && bd.min.y / M < 110, '菱格带下缘在 105 m 附近');
    const span = (values: number[]) => Math.max(...values) - Math.min(...values);
    const topWidth = span(vertices(coarse).filter(([, y]) => y > SECOND - 0.004).map(([x]) => x)) / M;
    const bottomWidth = span(vertices(diamond).filter(([, y]) => y < bd.min.y + 0.01).map(([x]) => x)) / M;
    assert.ok(topWidth > 30 && topWidth < 34, `上部合拢宽度应近 31.7 m，实测 ${topWidth.toFixed(1)}`);
    assert.ok(bottomWidth > topWidth, '向下塔腿外缘继续放宽');
    for (let side = 0; side < 4; side++) {
      const a = side * Math.PI / 2;
      const ox = Math.sin(a);
      const oz = Math.cos(a);
      let sampledHits = 0;
      for (let k = 1; k <= 7; k++) {
        const y = bc.min.y + ((bc.max.y - bc.min.y) * k) / 8;
        if (cast([coarse], [ox * 2, y, oz * 2], [-ox, 0, -oz]).length > 0) sampledHits++;
      }
      assert.ok(sampledHits > 0, `大 X 带应在第 ${side} 面有实体`);
    }
  });
});

test('13 二层以上方筒由 31.7 m 收至顶层 10 m', () => {
  withModel((model) => {
    const lower = bounds(named(model, 'c09-upper-chords-1'));
    const lowerWidth = (lower.max.x - lower.min.x) / M;
    assert.ok(Math.abs(lowerWidth - 31.7) < 1.6,
      `二层顶塔身宽度应为 31.7 m，实测 ${lowerWidth.toFixed(2)} m`);
    const top = named(model, 'c09-upper-chords-4');
    let maxX = 0;
    for (const [x, y] of vertices(top)) {
      if (y > SUMMIT - 0.004) maxX = Math.max(maxX, Math.abs(x));
    }
    const topWidth = (maxX * 2) / M;
    assert.ok(Math.abs(topWidth - 10) < 1.1,
      `顶层平台方筒宽度应为 10 m，实测 ${topWidth.toFixed(2)} m`);
    assert.ok(topWidth < lowerWidth * 0.4, '上段收分应明显');
  });
});

test('14 塔顶 276 m 以上是开放的方形灯笼格构（无整块球面穹顶），下宽上窄', () => {
  withModel((model) => {
    const lantern = named(model, 'c07-summit-lantern-cage');
    assert.equal(lantern.userData.cornerPosts, 4);
    assert.ok(lantern.userData.panels >= 3, '灯笼格构至少分三节收分');
    assert.equal(lantern.userData.serviceGallery, true);
    const b = bounds(lantern);
    assert.ok(b.min.y > 284 * M && b.max.y < 310 * M,
      `方形灯笼应位于约 286–309 m，实测 ${(b.min.y / M).toFixed(1)}–${(b.max.y / M).toFixed(1)} m`);
    const width = (b.max.x - b.min.x) / M;
    assert.ok(width > 6, `灯笼顶部 295 m 检修平台应外挑至约 7.5 m，实测 ${width.toFixed(2)} m`);
    assert.ok(width < 10, `顶部灯笼最宽处应小于 10 m（旧球形穹顶宽 13.6 m），实测 ${width.toFixed(2)} m`);
    // 中空：在灯笼中段高度向外发 24 个水平方向，多数方向应直接穿出（实心穹顶全拦）。
    const midY = (b.min.y + b.max.y) / 2;
    let openDirections = 0;
    for (let k = 0; k < 24; k++) {
      const ang = (k * Math.PI) / 12;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      if (cast([lantern], [dx * 0.6, midY, dz * 0.6], [-dx, 0, -dz]).length === 0) openDirections++;
    }
    // 改为每面双跨半高 X + 中柱之后，24 个固定方向的抽样命中 16 条杆件，
    // 仍有 8 向完全透空；实心穹顶会全部命中。
    assert.ok(openDirections >= 8,
      `灯笼中段应保持明显透空，实测 ${openDirections}/24`);
  });
});

test('15 顶部桅杆：两级方形格构 + 309–324 m 的白色天线筒', () => {
  withModel((model) => {
    const mast = named(model, 'c08-mast-lattice');
    assert.equal(mast.userData.panels, 4);
    assert.equal(mast.userData.cornerPosts, 4);
    assert.equal(mast.userData.serviceGallery, true);
    assert.equal(mast.userData.antennaPanels, 24);
    const mb = bounds(mast);
    assert.ok(mb.max.y / M <= 310.5, '格构桅杆止于白色天线筒之下');
    assert.ok(mb.min.y / M < 296, '格构桅杆应自灯笼顶部接出');
    const panelVertices = vertices(mast).filter(([x, y, z]) =>
      y > 298 * M && y < 307 * M && Math.hypot(x, z) > .060);
    assert.ok(panelVertices.length >= 96,
      `295–309 m 每面两列广播天线板应超出格构外皮，实测 ${panelVertices.length} 个外缘顶点`);

    const radome = named(model, 'c08-antenna-radome-stack');
    const rb = bounds(radome);
    assert.ok(Math.abs(rb.min.y / M - 309) < 0.6, '白色天线筒应从 309 m 起');
    assert.ok(Math.abs(rb.max.y / M - 324) < 0.5, '白色天线筒应止于 324 m');
    const mat = radome.material as THREE.MeshStandardMaterial;
    assert.ok(relativeLuminance(mat.color) > 0.45, '天线筒应为浅色（白色）而不是深铜色');
    assert.ok(relativeLuminance(mat.color) > relativeLuminance((mast.material as THREE.MeshStandardMaterial).color),
      '白色天线筒应比其下部格构桅杆更亮');
    const seams = named(model, 'c08-antenna-radome-seams');
    assert.equal(seams.userData.rings, 7, '白色天线筒应有 7 道深色分节环');
    assert.ok(seams.geometry.getAttribute('position').count > 7 * 24);
    const seamMat = seams.material as THREE.MeshStandardMaterial;
    assert.ok(relativeLuminance(seamMat.color) < relativeLuminance(mat.color) * .5,
      '分节环应为深色，才能在白色筒身上读出节段');
  });
});

test('16 南腿楼梯按 1900 年图纸口径 364+381=745 级钢踏板，直上二层；其它三腿不设室外楼梯', () => {
  withModel((model) => {
    const treads = named(model, 'c10-south-stair-treads');
    assert.equal(treads.userData.lowerSteps, 364);
    assert.equal(treads.userData.upperSteps, 381);
    assert.equal(treads.userData.totalSteps, 745);
    assert.equal(treads.userData.flightsPerStage, 16);
    assert.equal(treads.userData.turnSteps, 24);
    assert.deepEqual(treads.userData.widthsMetres, [1.0, 1.5]);
    assert.equal(treads.geometry.getAttribute('position').count, 745 * 24,
      '745 级独立钢踏板');
    const b = bounds(treads);
    assert.ok(b.min.y / M > 1 && b.min.y / M < 6, '首级位于塔脚附近');
    assert.ok(Math.abs(b.max.y / M - 115.73) < 0.4, '末级应接入二层平台');
    for (const leg of ['north', 'east', 'west']) {
      assert.equal(model.root.getObjectByName(`eiffel:c10-${leg}-stair-treads`), undefined,
        `${leg} 腿不应有楼梯`);
      assert.ok(named(model, `c10-${leg}-lift-tracks`), `${leg} 腿保留电梯轨道`);
    }
  });
});

test('17 四条塔腿各有一对倾斜电梯导轨与横档（每腿 36 根杆件）', () => {
  withModel((model) => {
    for (const leg of ['north', 'east', 'south', 'west']) {
      const tracks = named(model, `c10-${leg}-lift-tracks`);
      assert.equal(tracks.geometry.getAttribute('position').count, 36 * 24,
        `${leg} 腿的 12 个节间每间 2 轨 + 1 横档`);
      const b = bounds(tracks);
      assert.ok(b.min.y / M < 4 && b.max.y / M > 115,
        `${leg} 腿导轨应贯通塔脚到二层`);
    }
  });
});

test('18 熟铁涂装分三段：底部深、中段与上段渐浅，仍是棕色低金属漆面', () => {
  withModel((model) => {
    const lower = (named(model, 'c02-north-chords').material as THREE.MeshStandardMaterial);
    const middle = (named(model, 'c02-north-lattice').material as THREE.MeshStandardMaterial);
    const upper = (named(model, 'c09-upper-chords-3').material as THREE.MeshStandardMaterial);
    const l0 = relativeLuminance(lower.color);
    const l1 = relativeLuminance(middle.color);
    const l2 = relativeLuminance(upper.color);
    assert.ok(l0 < l1 && l1 < l2,
      `涂装应由下至上渐浅（${l0.toFixed(3)} < ${l1.toFixed(3)} < ${l2.toFixed(3)}）`);
    const hsl = { h: 0, s: 0, l: 0 };
    lower.color.getHSL(hsl);
    assert.ok(hsl.h > 0.04 && hsl.h < 0.14, '底色应在棕/赭色相，不是铜红');
    assert.ok(hsl.s > 0.2, '底色应保有饱和度，不是灰');
    assert.ok(lower.metalness <= 0.3 && lower.roughness >= 0.35,
      '涂漆熟铁不是高光裸铜：低金属度、中高粗糙度');
  });
});

test('19 2022 年加装的 DAB 天线为 324→330 m 的细锥，较桅杆明显收细', () => {
  withModel((model) => {
    const tip = named(model, 'c08-dab-tip-2022');
    const b = bounds(tip);
    assert.ok(Math.abs(b.min.y / M - 324) < 0.3, 'DAB 天线起点在 324 m');
    assert.ok(Math.abs(b.max.y / M - 330) < 0.05, '终点为 330 m 现总高');
    const bottom = 0.010 * 2; // 324 m 处直径（场景单位）
    const top = 0.004 * 2;
    assert.ok(Math.abs((b.max.x - b.min.x) - bottom) < 0.002, '底部直径约 0.02 场景单位');
    const topRing = vertices(tip).filter(([, y]) => Math.abs(y - 330 * M) < 1e-4);
    assert.ok(topRing.length >= 8, '顶端收口应存在');
    assert.ok(Math.max(...topRing.map(([x]) => Math.abs(x))) * 2 < bottom * 0.6,
      `顶端应明显收细（${top} < ${bottom}）`);
  });
});

test('20 每腿四座砌体墩共十六座、三十二根锚栓与十六只铸铁鞋', () => {
  withModel((model) => {
    const legs = ['north', 'east', 'south', 'west'] as const;
    let blocks = 0;
    let boltsCount = 0;
    let shoesCount = 0;
    for (const leg of legs) {
      const masonry = named(model, `c01-${leg}-masonry`);
      assert.equal(masonry.userData.masonryBlocks, 4);
      const centre = bounds(masonry).getCenter(new THREE.Vector3());
      assert.ok(Math.abs(Math.abs(centre.x) / M - 50.7) < .05);
      assert.ok(Math.abs(Math.abs(centre.z) / M - 50.7) < .05);
      assert.equal(cast([masonry], [centre.x, 3 * M, centre.z], [0, -1, 0]).length, 0,
        `${leg} 腿中心不得再有整块垫`);
      const pts = vertices(masonry);
      for (const ox of [-1, 1]) for (const oz of [-1, 1]) {
        const block = pts.filter(([x, , z]) => (x - centre.x) * ox > 0 && (z - centre.z) * oz > 0);
        assert.ok(block.length >= 8, `${leg} 腿 (${ox},${oz}) 缺砖墩`);
        blocks++;
        const xs = block.map(([x]) => x);
        const bottomWidth = (Math.max(...xs) - Math.min(...xs)) / M;
        assert.ok(Math.abs(bottomWidth - 5.0) < .02, `底宽应 5.00 m，实测 ${bottomWidth}`);
        const spanAt = (metres: number) => {
          const row = block.filter(([, y]) => Math.abs(y - metres * M) < 1e-4).map(([x]) => x);
          return row.length ? (Math.max(...row) - Math.min(...row)) / M : NaN;
        };
    assert.ok(spanAt(2.5) > 3.0 && spanAt(2.5) < 3.30, `顶层标称 3.00 m，凿面微扭实测 ${spanAt(2.5)}`);
    assert.ok(spanAt(2.0) > 4.0 && spanAt(2.0) < 4.30, `次层标称 4.00 m，凿面微扭实测 ${spanAt(2.0)}`);
        const x = centre.x + ox * 7.5 * M;
        const z = centre.z + oz * 7.5 * M;
        assert.ok(cast([masonry], [x, 3 * M, z], [0, -1, 0]).length > 0, `${leg} 座心应有砌体`);
        for (const d of [-2.2, -1.2, 1.2, 2.2]) {
          assert.ok(cast([masonry], [x + d * M, 3 * M, z], [0, -1, 0]).length > 0, `${leg} 底宽 5 m`);
        }
      }
      const bolts = named(model, `c01-${leg}-anchor-bolts`);
      assert.equal(bolts.userData.anchorBolts, 8);
      assert.equal(bolts.geometry.getAttribute('position').count, 8 * 40);
      const bb = bounds(bolts);
      assert.ok(Math.abs((bb.max.y - bb.min.y) / M - 7.8) < .01, '锚栓长 7.80 m');
      boltsCount += 8;
      const shoes = named(model, `c01-${leg}-bearing-shoes`);
      assert.equal(shoes.userData.shoes, 4);
      assert.ok(shoes.geometry.getAttribute('position').count > 200);
      shoesCount += 4;
    }
    assert.equal(blocks, 16);
    assert.equal(boltsCount, 32);
    assert.equal(shoesCount, 16);
  });
});

test('21 每面两道装饰弧：外平面与内平面各一道，共八道', () => {
  withModel((model) => {
    const arch = named(model, 'c03-arch-chords');
    assert.equal(arch.userData.arches, 8);
    assert.equal(arch.userData.perFace, 2);
    assert.deepEqual(arch.userData.planes, ['outer', 'inner']);
    const top = vertices(arch).filter(([, y]) => y > 39 * M);
    const radii = top.map(([x, , z]) => Math.hypot(x, z) / M);
    assert.ok(radii.filter((r) => r > 34).length > 0, '外平面弧顶顶点存在');
    assert.ok(radii.filter((r) => r < 34).length > 0, '内平面镜像弧顶顶点存在');
    const oculi = named(model, 'c03-arch-oculi');
    assert.equal(oculi.userData.arches, 4);
    assert.equal(oculi.userData.oculiPerArch, 14);
  });
});

test('22 一层中央开口 29.00m 见方，玻璃环内边随之收窄', () => {
  withModel((model) => {
    const glass = named(model, 'c04-glass-floor-and-guard');
    const deck = named(model, 'c04-first-deck');
    const firstHit = (mesh: THREE.Mesh) => {
      for (let m = 0; m <= 35; m += .05) {
        if (cast([mesh], [m * M, 2.2, 0], [0, -1, 0]).length > 0) return m;
      }
      return -1;
    };
    assert.ok(Math.abs(firstHit(glass) - 14.5) < .06, `玻璃环内边应 14.50 m，实测 ${firstHit(glass)}`);
    assert.ok(Math.abs(firstHit(deck) - 15.43) < .06, `实环内边应 15.43 m，实测 ${firstHit(deck)}`);
    assert.equal(cast([glass], [0, 2.2, 0], [0, -1, 0]).length, 0);
    assert.equal(cast([deck], [0, 2.2, 0], [0, -1, 0]).length, 0);
    // 四角削角：沿 45° 对角线，13 m 内仍在开口中，14 m 已进入玻璃环/削角边。
    assert.equal(cast([glass], [13 * M, 2.2, 13 * M], [0, -1, 0]).length, 0,
      '29 m 中央开口的对角削角内应保持透空');
    assert.ok(cast([glass], [14 * M, 2.2, 14 * M], [0, -1, 0]).length > 0,
      '削角边外应有玻璃地板内环承托');
  });
});

test('23 二层檐沟外缘 37.90m、外廊 36.80m、檐沟 0.55m', () => {
  withModel((model) => {
    const deck = bounds(named(model, 'c05-second-deck'));
    const rail = bounds(named(model, 'c05-balustrade-x-lattice'));
    const frieze = bounds(named(model, 'c05-frieze-band'));
    const deckWidth = (deck.max.x - deck.min.x) / M;
    const railWidth = (rail.max.x - rail.min.x) / M;
    assert.ok(Math.abs(deckWidth - 37.90) < .05, `檐沟外缘应 37.90 m，实测 ${deckWidth}`);
    assert.ok(Math.abs(railWidth - 36.80) < .05, `外廊外缘应 36.80 m，实测 ${railWidth}`);
    assert.ok(Math.abs((deckWidth - railWidth) - 1.10) < .05, '两侧檐沟合 1.10 m = 2 × 0.55 m');
    assert.ok((frieze.max.x - frieze.min.x) / M <= 37.91, '檐壁不得超出 37.90 m 檐沟外缘');
    assert.ok(Math.abs(((bounds(named(model, 'c05-second-deck')).min.y + deck.max.y) / 2) / M - 115.73) < 2.2);
  });
});

test('24 顶层四柱围 10.00m 见方、环廊 3.24m、总宽 16.50m', () => {
  withModel((model) => {
    const summit = named(model, 'c07-summit-decks-and-cupola');
    const b = bounds(summit);
    const width = (b.max.x - b.min.x) / M;
    assert.ok(Math.abs(width - 16.50) < .05, `总宽应 16.50 m，实测 ${width}`);
    const cornerPosts = vertices(summit).filter(([x, , z]) =>
      Math.abs(Math.abs(x) / M - 5) < .4 && Math.abs(Math.abs(z) / M - 5) < .4);
    assert.ok(cornerPosts.length >= 16, '四角柱心应在 ±5 m');
    const colAbs = cornerPosts.map(([x]) => Math.abs(x) / M);
    const columnHalf = (Math.max(...colAbs) + Math.min(...colAbs)) / 2;
    assert.ok(Math.abs(columnHalf * 2 - 10.00) < .05, `四柱围应 10.00 m，实测 ${columnHalf * 2}`);
    assert.ok(Math.abs(width / 2 - columnHalf - 3.24) < .05, '环廊宽应 3.24 m');
    assert.ok(bounds(named(model, 'c07-summit-window-panes')).max.x <= b.max.x + .001,
      '顶层窗不得超出 16.50 m 外缘');
  });
});

test('25 重量口径分层：塔体总重约7,341吨，铁+铸铁全包8,505吨，9,700吨仅计算自重', () => {
  const eiffel = LANDMARKS.find((landmark) => landmark.id === 'eiffel');
  assert.ok(eiffel);
  const text = eiffel.specs.map((spec) => `${spec.label}: ${spec.value}`).join(' | ');
  assert.match(text, /7,341/);
  assert.match(text, /8,505/);
  assert.match(text, /9,700/);
  assert.ok(text.includes('计算自重'));
  assert.ok(!text.includes('7,300 吨熟铁镂空桁架'));
});
