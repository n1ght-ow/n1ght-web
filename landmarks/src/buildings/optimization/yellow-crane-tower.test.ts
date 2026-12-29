import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 黄鹤楼主楼（yellow-crane-tower）本轮专项回归。
 * 证据见 artifacts/landmarks/research/yellow-crane-tower/VERIFICATION-20261223.md：
 * - A04/A05：每层翼角下椽子 500 多根（现状全楼仅 248 根）；
 * - A03：铜铃高 33 cm、口沿直径 22 cm，铃锤带四面风叶；
 * - A03：基座为三层花岗岩平台、四周石雕栏围护（旧模型为双层近白“汉白玉”）；
 * - A04/A07：宝顶底径 4.4 m、中部最大 2 m、高 5 m，黄色琉璃板壳＋内部钢架。
 * 所有数量/尺寸均从构建后的 BufferGeometry 顶点分组测量，不用源码常量自证。
 */

const ID = 'yellow-crane-tower';
const PREFIX = `${ID}:`;
type Built = BuiltArchitecture;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel(ID);
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: Built, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function positions(mesh: THREE.Mesh): THREE.BufferAttribute {
  const attr = mesh.geometry.getAttribute('position');
  assert.ok(attr, `${mesh.name} 缺少 position 属性`);
  return attr as THREE.BufferAttribute;
}

type ChunkBox = {
  start: number;
  count: number;
  cx: number;
  cy: number;
  cz: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
};

/** 顶点顺序为合并前顺序：逐 24 顶点（BoxGeometry）切块，取盒子包围盒。 */
function chunkBox(attr: THREE.BufferAttribute, start: number, count: number): ChunkBox {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = start; i < start + count; i++) {
    const x = attr.getX(i);
    const y = attr.getY(i);
    const z = attr.getZ(i);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return {
    start,
    count,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    cz: (minZ + maxZ) / 2,
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
  };
}

test('檐椽按《黄鹤楼志》每层 500+ 根密排：5 层×4 面×128=2560 根独立檐椽，筒瓦肋仍 248', () => {
  withModel((model) => {
    const rafters = part(model, 'c05-eave-rafters');
    const attr = positions(rafters);
    // 每根檐椽是 bar() 的 BoxGeometry：24 顶点 / 12 三角。
    assert.equal(attr.count % 24, 0, '檐椽应为完整盒体');
    const barCount = attr.count / 24;
    assert.equal(barCount, 2560, '全楼檐椽子数应为实测 2560 根');
    assert.equal(rafters.geometry.index?.count, barCount * 36);

    const boxes: ChunkBox[] = [];
    const centers = new Set<string>();
    for (let i = 0; i < barCount; i++) {
      const b = chunkBox(attr, i * 24, 24);
      boxes.push(b);
      centers.add(`${b.cx.toFixed(4)},${b.cy.toFixed(4)},${b.cz.toFixed(4)}`);
    }
    assert.equal(centers.size, barCount, '每根檐椽应有独立位置，不得重叠成一根');

    // 按每根椽的中点高度聚类（相邻层间有明显的 0.6u+ 空隙）→ 必须 5 层、每层 512 根。
    const sorted = [...boxes].sort((a, b) => a.cy - b.cy);
    const groups: ChunkBox[][] = [];
    for (const b of sorted) {
      const last = groups[groups.length - 1];
      if (!last || b.cy - last[last.length - 1].cy > 0.3) groups.push([b]);
      else last.push(b);
    }
    assert.equal(groups.length, 5, '檐椽应分属五层檐下');
    for (const g of groups) {
      assert.equal(g.length, 512, '每层檐椽 4 面×128=512 根（500 多根）');
      assert.ok(g.length >= 500);
    }

    // 选最底层的一面（+Z 面）测相邻椽子中心距：密排约 2.8–3.1 cm（0.1u=1m）。
    const front = groups[0]
      .filter((b) => b.cz > 0 && Math.abs(b.cz) > Math.abs(b.cx))
      .sort((a, b) => a.cx - b.cx);
    assert.equal(front.length, 128);
    const gaps: number[] = [];
    for (let i = 1; i < front.length; i++) gaps.push(front[i].cx - front[i - 1].cx);
    gaps.sort((a, b) => a - b);
    const median = gaps[Math.floor(gaps.length / 2)];
    assert.ok(median > 0.02 && median < 0.035, `檐椽中位间距 ${median.toFixed(4)}u 应约 0.029u`);
    assert.ok(gaps[0] > 0.015, '相邻檐椽之间不应贴合/穿插');

    // 檐椽 userData 与实测一致，且不动既有的筒瓦肋/瓦当 248 根。
    assert.equal(rafters.userData.rafterTotal, 2560);
    assert.equal(part(model, 'c06-green-glazed-wadang-eave-ends').userData.eaveTileEndCount, 248);
  });
});

test('铜铃按原物 33 cm 高×22 cm 口沿：实测铃身 0.033u×Ø0.022u，每铃 48 个风叶顶点，仍 60 只', () => {
  withModel((model) => {
    let totalBells = 0;
    for (let tier = 1; tier <= 5; tier++) {
      const bells = part(model, `c09-bronze-eave-bells-${tier}`);
      const attr = positions(bells);
      // 每一只铃（吊杆盒 24 + 铃体圆柱 + 铃舌球 + 4 片风叶盒）顶点数相同，
      // 由总顶点 / 12 得到每角一组，再逐组量口径与高度。
      assert.equal(attr.count % 12, 0, '每层 12 只铜铃顶点应等分');
      const perBell = attr.count / 12;
      assert.ok(perBell > 24, '每只铃应包含铃体、铃舌与风叶的实体几何');
      const diam: number[] = [];
      const height: number[] = [];
      let leafVerts = 0;
      for (let c = 0; c < 12; c++) {
        const b = chunkBox(attr, c * perBell, perBell);
        const cx = (b.minX + b.maxX) / 2;
        const cz = (b.minZ + b.maxZ) / 2;
        let bodyR = 0;
        let bodyMinY = Infinity;
        let bodyMaxY = -Infinity;
        for (let i = b.start; i < b.start + perBell; i++) {
          const x = attr.getX(i);
          const y = attr.getY(i);
          const z = attr.getZ(i);
          const r = Math.hypot(x - cx, z - cz);
          // 铃体竖向带（顶下 0.018–0.051u）内的最大半径 = 口沿半径。
          if (y > b.maxY - 0.052 && y < b.maxY - 0.017) {
            bodyR = Math.max(bodyR, r);
            bodyMinY = Math.min(bodyMinY, y);
            bodyMaxY = Math.max(bodyMaxY, y);
          }
          // 铃体以下的径向叶片（风叶）：半径大于 0.6cm 的顶点。
          if (y < b.maxY - 0.052 && r > 0.006) leafVerts++;
        }
        diam.push(bodyR * 2);
        height.push(bodyMaxY - bodyMinY);
      }
      for (const d of diam) assert.ok(Math.abs(d - 0.022) < 0.0015, `铃口直径 ${d.toFixed(4)}u 应为 0.022u=22cm`);
      for (const h of height) assert.ok(Math.abs(h - 0.033) < 0.002, `铃身高度 ${h.toFixed(4)}u 应为 0.033u=33cm`);
      assert.ok(leafVerts >= 12 * 24, '每只铃应新增四面风叶（顶点数明显多于旧球舌）');
      assert.equal(bells.userData.bellHeightM, 0.33);
      assert.equal(bells.userData.bellDiameterM, 0.22);
      assert.equal(bells.userData.windLeaves, 4);
      totalBells += bells.userData.bellCount as number;
    }
    assert.equal(totalBells, 60);
  });
});

test('台基改为三层花岗岩平台：几何前 6 个盒体为 3 层台身＋出挑压顶，顶面 0.34/0.44/0.56u 递减收分，材质 masonry', () => {
  withModel((model) => {
    const podium = part(model, 'c02-white-marble-podium-balustrade');
    const attr = positions(podium);
    // 台身/压顶六个 box 在几何最前部，逐块 24 顶点。
    const tiers: ChunkBox[] = [];
    for (let c = 0; c < 6; c++) tiers.push(chunkBox(attr, c * 24, 24));

    // 3 组 [台身, 压顶]：顶面（每组第二块）依次 0.34 / 0.44 / 0.56 u。
    const tops = [tiers[1].maxY, tiers[3].maxY, tiers[5].maxY];
    assert.ok(Math.abs(tops[0] - 0.34) < 0.003, `首层平台顶 ${tops[0].toFixed(3)} 应为 0.34u`);
    assert.ok(Math.abs(tops[1] - 0.44) < 0.003, `二层平台顶 ${tops[1].toFixed(3)} 应为 0.44u`);
    assert.ok(Math.abs(tops[2] - 0.56) < 0.003, `三层平台顶 ${tops[2].toFixed(3)} 应为 0.56u`);
    assert.ok(tops[0] < tops[1] && tops[1] < tops[2], '三层平台应逐级上升');

    // 每层台身宽度逐层收分；压顶比台身每侧出挑 0.03u。
    const blockWidths = [tiers[0].maxX - tiers[0].minX, tiers[2].maxX - tiers[2].minX, tiers[4].maxX - tiers[4].minX];
    assert.ok(blockWidths[0] > blockWidths[1] && blockWidths[1] > blockWidths[2], '三层台身躯逐层收分');
    for (const i of [0, 2, 4]) {
      const block = tiers[i];
      const lip = tiers[i + 1];
      const bw = block.maxX - block.minX;
      const lw = lip.maxX - lip.minX;
      assert.ok(Math.abs(lw - bw - 0.06) < 0.003, '每层压顶应比台身每侧出挑 0.03u');
      assert.ok(Math.abs(block.maxY - lip.minY) < 0.003, '压顶应直接坐在台身上');
      assert.ok(Math.abs(block.cx) < 0.002 && Math.abs(block.maxY - block.minY - (lip.maxY - lip.minY)) > 0.02);
    }

    const stone = podium.material as THREE.MeshStandardMaterial;
    assert.ok(stone instanceof THREE.MeshStandardMaterial);
    assert.equal(stone.userData.pbrSurface, 'masonry', '台基与石栏应为花岗岩 masonry，而非 marble');
    assert.ok(stone.roughness >= 0.8, '花岗岩台基应高粗糙度哑光');
    assert.ok(Math.abs(stone.color.r - stone.color.g) < 0.1 && Math.abs(stone.color.g - stone.color.b) < 0.15);
    // 同一文件里的柱础仍是汉白玉材质，说明台基不再复用 marblePodium。
    const columnBases = part(model, 'c04-column-marble-bases').material as THREE.MeshStandardMaterial;
    assert.equal(columnBases.userData.pbrSurface, 'marble');
    assert.notEqual(stone.uuid, columnBases.uuid, '台基花岗岩不得再与汉白玉柱础共用材质');
  });
});

test('宝顶按实物重推轮廓：底径约 4.4 m、中段最宽约 2.0 m、高约 5.0 m，并有 16 道径向板壳分缝几何', () => {
  withModel((model) => {
    const finial = part(model, 'c08-gilded-copper-gourd-finial');
    const attr = positions(finial);
    const bbox = new THREE.Box3().setFromObject(finial);
    const baseDiameter = bbox.max.x - bbox.min.x;
    assert.ok(
      Math.abs(baseDiameter - 0.44) < 0.015,
      `底径 ${baseDiameter.toFixed(3)}u 应约 0.44u=4.4m（含 0.0024u 板缝）`,
    );
    // 排除基线荷叶座（y<4.72）后，中部最大直径应明显收至 2m 左右。
    let midMaxR = 0;
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i);
      if (y < 4.72) continue;
      midMaxR = Math.max(midMaxR, Math.hypot(attr.getX(i), attr.getZ(i)));
    }
    const midDiameter = midMaxR * 2;
    assert.ok(midDiameter > 0.19 && midDiameter < 0.22, `宝顶中段最大直径 ${midDiameter.toFixed(3)}u 应约 2m`);
    assert.ok(baseDiameter > midDiameter * 1.8, '底径 4.4m 应明显大于中段 2m，不再是上大下小');

    const finialHeight = bbox.max.y - bbox.min.y;
    assert.ok(Math.abs(finialHeight - 0.5) < 0.02, `本轮重推宝顶高 ${finialHeight.toFixed(3)}u 应约 5.0m`);
    assert.ok(Math.abs(bbox.min.y - 4.62) < 0.012, '宝顶基座仍起于 4.62u');
    assert.ok(bbox.max.y <= 5.123, '宝顶本体不得高于总高 5.14u，红灯仍为最高点');
    // 径向分缝：统计 4.70–5.10u 范围内不重复方位。无分缝的纯 lathe 只有 22 个方位，
    // 有 16 道 TubeGeometry 分缝后会远多于它。
    const azimuths = new Set<number>();
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i);
      if (y < 4.7 || y > 5.1) continue;
      azimuths.add(Math.round(((Math.atan2(attr.getZ(i), attr.getX(i)) * 180) / Math.PI) * 2) / 2);
    }
    assert.ok(azimuths.size > 100, `宝顶外形方位数 ${azimuths.size} 应反映 16 道径向分缝几何`);
    assert.equal(finial.userData.shellPanelSeams, 16);
    assert.equal(finial.userData.documentedFinialHeightM, 5.0);
    assert.equal(finial.userData.baseDiameterM, 4.4);
    assert.equal(finial.userData.maxDiameterM, 2.0);

    // 上轮已核的 12 瓣荷叶座与红灯仍保留（旧断言在 fidelity 测试）。
    assert.equal(finial.userData.lotusPetals, 12);
    const beacon = part(model, 'c11-red-aviation-obstruction-beacon');
    assert.ok(new THREE.Box3().setFromObject(beacon).max.y >= bbox.max.y);
  });
});

test('台基三层元数据：几何三层保留，删除旧 marbleTierCount=2，断言 graniteTierCount=3 与花岗岩石栏', () => {
  withModel((model) => {
    const podium = part(model, 'c01-snake-hill-granite-base');
    const balustrade = part(model, 'c02-white-marble-podium-balustrade');
    assert.equal(podium.userData.graniteTierCount, 3);
    assert.equal(podium.userData.platformTiers, 3);
    assert.equal(podium.userData.podiumStone, 'granite');
    assert.equal('marbleTierCount' in podium.userData, false, '旧 marbleTierCount=2 必须从 userData 删除');

    const podiumMat = podium.material as THREE.MeshStandardMaterial;
    const balustradeMat = balustrade.material as THREE.MeshStandardMaterial;
    assert.equal(podiumMat.userData.pbrSurface, 'masonry');
    assert.equal(balustradeMat.userData.pbrSurface, 'masonry');
    assert.equal(podiumMat.uuid, balustradeMat.uuid, '台基与石栏应共用花岗岩材质');
    const columnBases = part(model, 'c04-column-marble-bases').material as THREE.MeshStandardMaterial;
    assert.equal(columnBases.userData.pbrSurface, 'marble');
    assert.notEqual(columnBases.uuid, podiumMat.uuid, '柱础仍为 marble，不得与花岗岩台基混用');

    const attr = positions(balustrade);
    const bodies = [0, 2, 4].map((c) => chunkBox(attr, c * 24, 24));
    const caps = [1, 3, 5].map((c) => chunkBox(attr, c * 24, 24));
    const tops = caps.map((b) => b.maxY);
    [0.34, 0.44, 0.56].forEach((expected, i) => {
      assert.ok(Math.abs(tops[i] - expected) < 0.003, `第 ${i + 1} 层平台顶 ${tops[i]} 应为 ${expected}u`);
    });
    const widths = bodies.map((b) => b.maxX - b.minX);
    assert.ok(widths[0] > widths[1] && widths[1] > widths[2], '三层台身应逐层收分');
    const expectedWidths = [3.66, 3.58, 3.5];
    widths.forEach((w, i) => assert.ok(Math.abs(w - expectedWidths[i]) < 0.003, `台身宽 ${w} 应约 ${expectedWidths[i]}u`));
    [0, 2, 4].forEach((c) => {
      const body = bodies[c / 2];
      const cap = caps[c / 2];
      assert.ok(Math.abs(cap.maxX - cap.minX - (body.maxX - body.minX) - 0.06) < 0.003, '压顶每侧出挑 0.03u');
    });
  });
});

test('宝顶成品高 5.0 m：bbox 5.03 m，finialHeightM 与旧 5.2 m 断言同步改为 5.0', () => {
  withModel((model) => {
    const finial = part(model, 'c08-gilded-copper-gourd-finial');
    const b = new THREE.Box3().setFromObject(finial);
    const heightM = (b.max.y - b.min.y) * 10;
    assert.ok(Math.abs(heightM - 5.0) <= 0.1, `宝顶本体实测 ${heightM.toFixed(3)} m 应为 5.0±0.1 m`);
    assert.ok(Math.abs(b.min.y - 4.62) < 0.012, '宝顶基座仍从 46.2 m 结构高度起');
    assert.equal(finial.userData.finialHeightM, 5.0);
    assert.equal(finial.userData.documentedFinialHeightM, 5.0);
    const beacon = part(model, 'c11-red-aviation-obstruction-beacon');
    const beaconTop = new THREE.Box3().setFromObject(beacon).max.y;
    assert.ok(Math.abs(beaconTop - 5.14) < 0.004, `红灯顶 ${beaconTop} 仍为 51.4 m 最高点`);
    assert.ok(beaconTop > b.max.y, '红灯位于宝顶本体之上');
  });
});

test('宝顶材质：黄色琉璃壳 glazedCeramic（非铜）＋内钢架 wroughtIron，轮廓与 16 道示意缝保留', () => {
  withModel((model) => {
    const finial = part(model, 'c08-gilded-copper-gourd-finial');
    const mat = finial.material as THREE.MeshStandardMaterial;
    assert.equal(mat.userData.pbrSurface, 'glazedCeramic');
    assert.notEqual(mat.userData.pbrSurface, 'gildedMetal');
    assert.ok(mat.metalness < 0.1, `黄色琉璃应为低金属度釉面，实际 ${mat.metalness}`);
    assert.ok(mat.roughness >= 0.25 && mat.roughness <= 0.45, `琉璃釉面粗糙度 ${mat.roughness} 应在 0.25–0.45`);
    assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '宝顶壳应为黄色琉璃');

    const frame = part(model, 'c08-finial-internal-steel-frame');
    const frameMat = frame.material as THREE.MeshStandardMaterial;
    assert.equal(frameMat.userData.pbrSurface, 'wroughtIron');
    assert.ok(positions(frame).count > 0, '内钢架应有可见的示意几何');
    const fb = new THREE.Box3().setFromObject(frame);
    const sb = new THREE.Box3().setFromObject(finial);
    assert.ok(
      fb.min.x > sb.min.x && fb.max.x < sb.max.x && fb.min.y > sb.min.y && fb.max.y < sb.max.y && fb.min.z > sb.min.z && fb.max.z < sb.max.z,
      '内钢架必须完全位于宝顶外壳 bbox 内（不外露）',
    );
    // bbox 只是必要非充分：对每个钢架顶点从竖轴向径作射线，比较实际 22 边琉璃壳的首击面。
    // r02 的下箍外角（half=.105u）虽在 bbox 内，却穿出该高度的实际壳面（r=.15135>hitD=.1458u）。
    const fa = positions(frame);
    assert.equal(fa.count, 244, '示意钢架的 244 顶点数应保持');
    const oldSide = mat.side;
    mat.side = THREE.DoubleSide;
    const radial = new THREE.Raycaster();
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const world = new THREE.Vector3();
    let outside = 0;
    let noShell = 0;
    let minMargin = Number.POSITIVE_INFINITY;
    try {
      for (let i = 0; i < fa.count; i++) {
        world.set(fa.getX(i), fa.getY(i), fa.getZ(i));
        frame.localToWorld(world);
        const r = Math.hypot(world.x, world.z);
        if (r < 1e-6) continue; // 中心立杆的轴心顶点没有径向方向
        origin.set(0, world.y, 0);
        dir.set(world.x, 0, world.z).normalize();
        radial.set(origin, dir);
        radial.near = 0;
        radial.far = 10;
        const hit = radial.intersectObject(finial, false)[0];
        if (!hit) {
          noShell++;
          continue;
        }
        const margin = hit.distance - r;
        if (margin < 0) outside++;
        if (margin < minMargin) minMargin = margin;
      }
    } finally {
      mat.side = oldSide;
    }
    assert.equal(noShell, 0, '每个径向射线都应命中实际琉璃壳');
    assert.equal(outside, 0, `钢架顶点不得穿出实际旋转琉璃壳（outside=${outside}, minMargin=${minMargin.toFixed(5)}u）`);
    assert.ok(minMargin > 0.002, `钢架顶点到实际壳面的最小余量 ${minMargin.toFixed(5)}u 应 > 0.002u（仅 bbox 内不足）`);
    assert.equal(finial.userData.shellPanelSeams, 16);
    assert.equal(finial.userData.lotusPetals, 12);
    assert.equal(finial.userData.shellMaterial, 'yellow glazed ceramic');
    assert.equal(finial.userData.frameMaterial, 'wroughtIron');
  });
});

test('底层西面匾额 3.5×1.5 m：只改西面，顶层 5.5×2.7 m 与另三面保留', () => {
  withModel((model) => {
    const boards = part(model, 'c10-eight-lacquer-imperial-plaques');
    assert.equal(boards.userData.plaqueCount, 8);
    assert.deepEqual(boards.userData.groundWestPlaqueSizeM, [3.5, 1.5]);
    const attr = positions(boards);
    const chunks = Array.from({ length: 8 }, (_, i) => chunkBox(attr, i * 24, 24));
    const span = (b: ChunkBox) => Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
    const height = (b: ChunkBox) => b.maxY - b.minY;

    // 顺序是 ground W,N,E,S 然后 top W,N,E,S（由 plaqueEntries 生成顺序）。
    assert.ok(Math.abs(span(chunks[0]) - 0.35) < 0.003, `底层西匾宽 ${span(chunks[0])}u 应为 0.35u`);
    assert.ok(Math.abs(height(chunks[0]) - 0.15) < 0.003, `底层西匾高 ${height(chunks[0])}u 应为 0.15u`);
    for (let i = 1; i <= 3; i++) {
      assert.ok(Math.abs(span(chunks[i]) - 0.5) < 0.003, `另三底匾宽应保持 0.50u（index ${i}）`);
      assert.ok(Math.abs(height(chunks[i]) - 0.2455) < 0.003, `另三底匾高应保持 0.2455u（index ${i}）`);
      assert.ok(Math.abs(Math.hypot(chunks[i].cx, chunks[i].cz) - 1.9988) < 0.01);
    }
    for (let i = 4; i <= 7; i++) {
      assert.ok(Math.abs(span(chunks[i]) - 0.55) < 0.003, `顶层匾宽应保持 0.55u（index ${i}）`);
      assert.ok(Math.abs(height(chunks[i]) - 0.27) < 0.003, `顶层匾高应保持 0.27u（index ${i}）`);
    }

    // 顶层四匾仍四望如一（替代不再成立的“八匾整体 assertFourfold”）。
    const top = chunks.slice(4);
    const minX = Math.min(...top.map((b) => b.minX));
    const maxX = Math.max(...top.map((b) => b.maxX));
    const minZ = Math.min(...top.map((b) => b.minZ));
    const maxZ = Math.max(...top.map((b) => b.maxZ));
    assert.ok(Math.abs(minX + maxX) < 0.012 && Math.abs(minZ + maxZ) < 0.012, '顶层匾应中心对称');
    assert.ok(Math.abs(maxX - minX - (maxZ - minZ)) < 0.012, '顶层匾应四向等宽');
  });
});

test('钢制格扇：c05 窗棂改 wroughtIron 赭红漆，184 个格条盒、玻璃暖光与位置不变', () => {
  withModel((model) => {
    const muntins = part(model, 'c05-lattice-window-muntins');
    const mat = muntins.material as THREE.MeshStandardMaterial;
    assert.equal(mat.userData.pbrSurface, 'wroughtIron');
    assert.notEqual(mat.userData.pbrSurface, 'timber');
    assert.ok(mat.metalness >= 0.25 && mat.metalness <= 0.5, `钢/铸铁金属度 ${mat.metalness} 应在 0.25–0.5`);
    assert.ok(mat.roughness >= 0.4 && mat.roughness <= 0.55, `赭红漆粗糙度 ${mat.roughness} 应在 0.4–0.55`);
    assert.ok(mat.color.r > mat.color.g && mat.color.r > mat.color.b, '钢格扇应为赭红漆');
    const attr = positions(muntins);
    assert.equal(attr.count, 4416, '184 个 24 顶点格条盒应保持');
    assert.equal(attr.count / 24, 184);
    const b = new THREE.Box3().setFromObject(muntins);
    assert.ok(Math.abs(b.min.x + 1.234) < 0.002 && Math.abs(b.max.x - 1.234) < 0.002);
    assert.ok(Math.abs(b.min.z + 1.234) < 0.002 && Math.abs(b.max.z - 1.234) < 0.002);
    assert.ok(Math.abs(b.min.y - 0.683) < 0.002 && Math.abs(b.max.y - 4.1556) < 0.002);

    const glass = part(model, 'c05-lattice-gallery-windows').material as THREE.MeshStandardMaterial;
    assert.equal(glass.userData.pbrSurface, 'architecturalGlass');
    model.applyNightGlow(0);
    const day = glass.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(glass.emissiveIntensity > day * 4, '窗玻璃夜间暖光应保留');
  });
});

test('回廊栏杆混凝土仿木：masonry pbrSurface，脱离朱红漆柱材质而保留几何', () => {
  withModel((model) => {
    const balconies = part(model, 'c04-perimeter-balconies');
    const frets = part(model, 'c04-carved-meander-balustrade-frets');
    const columns = part(model, 'c04-vermilion-gallery-columns');
    for (const mesh of [balconies, frets]) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      assert.equal(mat.userData.pbrSurface, 'masonry');
      assert.ok(mat.roughness >= 0.7, `${mesh.name} 混凝土仿木应哑光，实际 ${mat.roughness}`);
      assert.ok(mat.metalness <= 0.05, `${mesh.name} 混凝土仿木不应高金属度`);
      assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '保持赭红色相');
      assert.notEqual(mat.uuid, (columns.material as THREE.Material).uuid, '不得与朱红漆柱共享 lacquer 材质');
    }
    assert.equal((columns.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'lacquer');
    assert.equal(positions(balconies).count, 7512);
    assert.equal(positions(frets).count, 20832);
  });
});
