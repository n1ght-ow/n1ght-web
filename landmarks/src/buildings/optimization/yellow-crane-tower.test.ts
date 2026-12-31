import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-30 黄鹤楼主楼（yellow-crane-tower）v2 重做专项回归。
 * 所有数量/尺寸均从构建后的 BufferGeometry 顶点分组测量，不用源码常量自证。
 */

const ID = 'yellow-crane-tower';
const PREFIX = `${ID}:`;
const FINIAL_BASE_Y = 5.10;
const TOTAL_H = 5.62;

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

test('主檐椽按《黄鹤楼志》每层 500+ 根密排：5 层×4 面×128=2560 根独立深青绿檐椽 + 抱厦檐椽', () => {
  withModel((model) => {
    const rafters = part(model, 'c05-eave-rafters');
    const attr = positions(rafters);
    assert.equal(attr.count % 24, 0, '檐椽应为完整盒体');
    const barCount = attr.count / 24;
    assert.equal(barCount, 2560, '全楼主檐椽子数应为实测 2560 根');
    assert.equal(rafters.geometry.index?.count, barCount * 36);

    const mat = rafters.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.g > mat.color.r, '檐椽应为深青绿而非朱红');

    const boxes: ChunkBox[] = [];
    const centers = new Set<string>();
    for (let i = 0; i < barCount; i++) {
      const b = chunkBox(attr, i * 24, 24);
      boxes.push(b);
      centers.add(`${b.cx.toFixed(4)},${b.cy.toFixed(4)},${b.cz.toFixed(4)}`);
    }
    assert.equal(centers.size, barCount, '每根檐椽应有独立位置');

    const sorted = [...boxes].sort((a, b) => a.cy - b.cy);
    const groups: ChunkBox[][] = [];
    for (const b of sorted) {
      const last = groups[groups.length - 1];
      if (!last || b.cy - last[last.length - 1].cy > 0.3) groups.push([b]);
      else last.push(b);
    }
    assert.equal(groups.length, 5, '檐椽应分属五层檐下');
    for (const g of groups) assert.equal(g.length, 512, '每层檐椽 4 面×128=512 根');

    assert.equal(rafters.userData.rafterTotal, 2560);
    const baoshaRafters = part(model, 'c05-baosha-eave-rafters');
    assert.ok(positions(baoshaRafters).count > 10000, '抱厦前坡檐下也应有密排深青绿短椽');
  });
});

test('铜铃按原物 33 cm 高×22 cm 口沿：实测铃身 0.033u×Ø0.022u，四面风叶，仍 60 只', () => {
  withModel((model) => {
    let totalBells = 0;
    for (let tier = 1; tier <= 5; tier++) {
      const bells = part(model, `c09-bronze-eave-bells-${tier}`);
      const attr = positions(bells);
      assert.equal(attr.count % 12, 0);
      const perBell = attr.count / 12;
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
          if (y > b.maxY - 0.056 && y < b.maxY - 0.021) {
            bodyR = Math.max(bodyR, r);
            bodyMinY = Math.min(bodyMinY, y);
            bodyMaxY = Math.max(bodyMaxY, y);
          }
          if (y < b.maxY - 0.056 && r > 0.006) leafVerts++;
        }
        assert.ok(Math.abs(bodyR * 2 - 0.022) < 0.002, `铃口直径应为 0.022u=22cm，实际 ${(bodyR * 2).toFixed(4)}`);
        assert.ok(Math.abs(bodyMaxY - bodyMinY - 0.033) < 0.003, `铃身高度应为 0.033u=33cm，实际 ${(bodyMaxY - bodyMinY).toFixed(4)}`);
      }
      assert.ok(leafVerts >= 12 * 24, '每只铃应含四面风叶');
      assert.equal(bells.userData.bellHeightM, 0.33);
      assert.equal(bells.userData.bellDiameterM, 0.22);
      assert.equal(bells.userData.windLeaves, 4);
      totalBells += bells.userData.bellCount as number;
    }
    assert.equal(totalBells, 60);
  });
});

test('台基三层花岗岩平台（0..0.48 u）：几何前 6 块为 3 层台身+压顶，材质 masonry，与柱础 marble 隔离', () => {
  withModel((model) => {
    const podium = part(model, 'c01-snake-hill-granite-base');
    const balustrade = part(model, 'c02-white-marble-podium-balustrade');
    assert.equal(podium.userData.graniteTierCount, 3);
    assert.equal(podium.userData.platformTiers, 3);
    assert.equal('marbleTierCount' in podium.userData, false);

    const attr = positions(balustrade);
    const bodies = [0, 2, 4].map((c) => chunkBox(attr, c * 24, 24));
    const caps = [1, 3, 5].map((c) => chunkBox(attr, c * 24, 24));
    [0.16, 0.32, 0.48].forEach((expected, i) => {
      assert.ok(Math.abs(caps[i].maxY - expected) < 0.003, `第 ${i + 1} 层平台顶 ${caps[i].maxY} 应为 ${expected}u`);
    });
    const widths = bodies.map((b) => b.maxX - b.minX);
    assert.deepEqual(
      widths.map((w) => Number(w.toFixed(2))),
      [3.8, 3.64, 3.48],
    );
    [0, 1, 2].forEach((i) => {
      assert.ok(Math.abs(caps[i].maxX - caps[i].minX - widths[i] - 0.05) < 0.003, '每层压顶每侧出挑 0.025u');
    });

    const podiumMat = podium.material as THREE.MeshStandardMaterial;
    const balustradeMat = balustrade.material as THREE.MeshStandardMaterial;
    assert.equal(podiumMat.userData.pbrSurface, 'masonry');
    assert.equal(balustradeMat.userData.pbrSurface, 'masonry');
    assert.equal(podiumMat.uuid, balustradeMat.uuid);
    const columnBases = part(model, 'c04-column-marble-bases').material as THREE.MeshStandardMaterial;
    assert.equal(columnBases.userData.pbrSurface, 'marble');
    assert.notEqual(columnBases.uuid, podiumMat.uuid);
  });
});

test('宝顶按实物轮廓：底径约 4.4 m、中段最宽约 2.0 m、高约 5.0 m、16 道板缝与内钢架零穿出', () => {
  withModel((model) => {
    const finial = part(model, 'c08-gilded-copper-gourd-finial');
    const attr = positions(finial);
    const bbox = new THREE.Box3().setFromObject(finial);
    const baseDiameter = bbox.max.x - bbox.min.x;
    assert.ok(Math.abs(baseDiameter - 0.44) < 0.015);
    let midMaxR = 0;
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i);
      if (y < FINIAL_BASE_Y + 0.1) continue;
      midMaxR = Math.max(midMaxR, Math.hypot(attr.getX(i), attr.getZ(i)));
    }
    assert.ok(midMaxR * 2 > 0.19 && midMaxR * 2 < 0.22);
    assert.ok(Math.abs(bbox.max.y - bbox.min.y - 0.5) < 0.02);
    assert.ok(Math.abs(bbox.min.y - FINIAL_BASE_Y) < 0.012);

    const mat = finial.material as THREE.MeshStandardMaterial;
    assert.equal(mat.userData.pbrSurface, 'glazedCeramic');
    assert.ok(mat.metalness < 0.1 && mat.roughness >= 0.25 && mat.roughness <= 0.55);
    assert.equal(finial.userData.shellPanelSeams, 16);

    const frame = part(model, 'c08-finial-internal-steel-frame');
    assert.equal((frame.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'wroughtIron');
    const fa = positions(frame);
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
        if (r < 1e-6) continue;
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
    assert.equal(noShell, 0);
    assert.equal(outside, 0, `内钢架不得穿出琉璃壳（outside=${outside}, minMargin=${minMargin.toFixed(5)}）`);
    assert.ok(minMargin > 0.002);

    const beaconTop = new THREE.Box3().setFromObject(part(model, 'c11-red-aviation-obstruction-beacon')).max.y;
    assert.ok(Math.abs(beaconTop - TOTAL_H) < 0.004);
  });
});

test('底层西面匾额 3.5×1.5 m，顶层四匾 5.5×2.7 m 四望如一', () => {
  withModel((model) => {
    const boards = part(model, 'c10-eight-lacquer-imperial-plaques');
    assert.equal(boards.userData.plaqueCount, 8);
    assert.deepEqual(boards.userData.groundWestPlaqueSizeM, [3.5, 1.5]);
    const attr = positions(boards);
    const chunks = Array.from({ length: 8 }, (_, i) => chunkBox(attr, i * 24, 24));
    const span = (b: ChunkBox) => Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
    const height = (b: ChunkBox) => b.maxY - b.minY;

    // 顺序：1F west/north/east/south + 5F west/north/east/south
    const groundChunks = chunks.filter((c) => c.cy < 2.0);
    const topChunks = chunks.filter((c) => c.cy > 4.0);
    assert.equal(groundChunks.length, 4);
    assert.equal(topChunks.length, 4);
    const westGround = groundChunks.find((c) => c.cz > 1.0)!;
    assert.ok(Math.abs(span(westGround) - 0.35) < 0.003, `底层西匾宽应为 0.35u，实际 ${span(westGround)}`);
    assert.ok(Math.abs(height(westGround) - 0.15) < 0.003, `底层西匾高应为 0.15u，实际 ${height(westGround)}`);
    for (const c of topChunks) {
      assert.ok(Math.abs(span(c) - 0.55) < 0.003, `顶层匾宽应为 0.55u，实际 ${span(c)}`);
      assert.ok(Math.abs(height(c) - 0.27) < 0.003, `顶层匾高应为 0.27u，实际 ${height(c)}`);
    }
  });
});

test('钢制格扇 wroughtIron 与混凝土仿木回纹栏杆 masonry', () => {
  withModel((model) => {
    const muntins = part(model, 'c05-lattice-window-muntins');
    const mat = muntins.material as THREE.MeshStandardMaterial;
    assert.equal(mat.userData.pbrSurface, 'wroughtIron');
    assert.ok(mat.metalness >= 0.25 && mat.metalness <= 0.5);
    assert.ok(mat.roughness >= 0.4 && mat.roughness <= 0.55);
    assert.equal(positions(muntins).count % 24, 0);
    assert.ok(positions(muntins).count >= 3500);

    const balconies = part(model, 'c04-perimeter-balconies');
    const frets = part(model, 'c04-carved-meander-balustrade-frets');
    const columns = part(model, 'c04-vermilion-gallery-columns');
    for (const mesh of [balconies, frets]) {
      const m = mesh.material as THREE.MeshStandardMaterial;
      assert.equal(m.userData.pbrSurface, 'masonry');
      assert.ok(m.roughness >= 0.7 && m.metalness <= 0.05);
      assert.notEqual(m.uuid, (columns.material as THREE.Material).uuid);
    }
    assert.equal((columns.material as THREE.MeshStandardMaterial).userData.pbrSurface, 'timber');
    assert.ok(positions(frets).count > 10000);
  });
});
