import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 福建土楼承启楼（chengqi-tulou）2026-12-23 优化回归测试。
 *
 * 证据（artifacts/landmarks/research/chengqi-tulou/VERIFICATION-20261223.md）：
 * - A03 p.173：外环底层墙厚 1.5 m、四层约 0.9 m（旧模型为 2.9→1.7 m）；
 * - A01/A03 p.174：二、三环四向有穿堂门，实际应能穿过内环看到祖堂（旧模型是实墙上的深色方块）；
 * - A15 / 参考图 10：南门是深门洞 + 两扇对开木门，门洞贯穿墙厚；
 * - A03 p.174 + 参考图 07：祖堂为歇山顶（旧模型为纯两坡山墙板）；
 * - A01/A06：南门楹联“承前祖德勤和俭 / 启后孙谋读与耕”各 7 字（旧模型每联只有 6 个墨块）。
 *
 * 全部断言从 buildArchitectureModel('chengqi-tulou') 的真实 THREE 对象量取；模型 1 u = 10 m。
 */

const PREFIX = 'chengqi-tulou:';

function withModel(run: (root: THREE.Group) => void) {
  const model = buildArchitectureModel('chengqi-tulou');
  try {
    model.root.updateMatrixWorld(true);
    run(model.root);
  } finally {
    model.dispose();
  }
}

function named(root: THREE.Group, name: string): THREE.Mesh {
  const found = root.getObjectByName(PREFIX + name);
  assert.ok(found instanceof THREE.Mesh, `缺少模型部件 ${PREFIX}${name}`);
  return found as THREE.Mesh;
}

function worldVertices(mesh: THREE.Mesh): THREE.Vector3[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    out.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld));
  }
  return out;
}

function triangles(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  return (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
}

function rayHits(mesh: THREE.Mesh, origin: THREE.Vector3, direction: THREE.Vector3, far: number): number {
  const ray = new THREE.Raycaster(origin, direction.clone().normalize(), 0, far);
  return ray.intersectObject(mesh, true).length;
}

function faceNormals(mesh: THREE.Mesh): THREE.Vector3[] {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position');
  const index = geo.index;
  const count = index ? index.count : pos.count;
  const out: THREE.Vector3[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < count; i += 3) {
    const ai = index ? index.getX(i) : i;
    const bi = index ? index.getX(i + 1) : i + 1;
    const ci = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, ai);
    b.fromBufferAttribute(pos, bi);
    c.fromBufferAttribute(pos, ci);
    out.push(new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize());
  }
  return out;
}

// ── 1. 夯土墙收分：1.5 m → 0.9 m，廊板接至新内壁 ───────────────────────────────
test('外环夯土墙收分底厚 1.5 m / 顶厚 0.9 m，四层木廊板接至新内壁', () => {
  withModel((root) => {
    const wall = named(root, 'c02-outer-rammed-earth-wall');
    const pts = worldVertices(wall);
    const band = (lo: number, hi: number) =>
      pts.filter((v) => v.y >= lo && v.y <= hi).map((v) => Math.hypot(v.x, v.z));
    const bottom = band(0.27, 0.33);
    const top = band(1.6, 1.64);
    assert.ok(bottom.length > 0 && top.length > 0);
    const bottomThickness = Math.max(...bottom) - Math.min(...bottom);
    const topThickness = Math.max(...top) - Math.min(...top);
    assert.ok(Math.abs(bottomThickness - 0.15) < 0.012, `底层墙厚应约 1.5 m，实测 ${bottomThickness.toFixed(3)} u`);
    assert.ok(Math.abs(topThickness - 0.09) < 0.012, `顶层墙厚应约 0.9 m，实测 ${topThickness.toFixed(3)} u`);
    assert.ok(bottomThickness > topThickness * 1.45, '收分应使上段明显薄于下段');
    // 旧模型外半径只到 3.38；新廊板须越过 3.44 的新墙内壁，否则出现环形缝隙。
    const gallery = named(root, 'c04-outer-four-story-timber-galleries');
    const reaching = worldVertices(gallery).filter((v) => v.y > 0.11 && v.y < 0.135 && Math.hypot(v.x, v.z) > 3.46);
    assert.ok(reaching.length > 0, '底层廊板外缘应接到新的夯土墙内壁（r≈3.50）');
    assert.ok(Math.abs(wall.userData.wallThicknessBottom - 0.15) < 1e-6);
    assert.ok(Math.abs(wall.userData.wallThicknessTop - 0.09) < 1e-6);
  });
});

// ── 2. 南门贯通门洞 ──────────────────────────────────────────────────────────
test('南门是贯穿夯土墙/卵石墙脚的真实门洞：轴线可穿、偏轴与门楣被墙挡住', () => {
  withModel((root) => {
    const wall = named(root, 'c02-outer-rammed-earth-wall');
    const foundation = named(root, 'c01-stone-flood-foundation');
    const through = (x: number, y: number, z: number, mesh: THREE.Mesh) =>
      rayHits(mesh, new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, -1), 0.9);
    assert.equal(through(0, 0.3, 4.1, wall), 0, '南门轴线在门洞高度应无土墙遮挡');
    assert.equal(through(0, 0.15, 4.1, foundation), 0, '卵石防洪墙脚也应为门洞让开');
    assert.ok(through(0.22, 0.3, 4.1, wall) > 0, '门洞两侧仍应为墙');
    assert.ok(through(0, 0.64, 4.1, wall) > 0, '石门楣上方仍应为墙（不是通高缺口）');
    for (let x = -0.12; x <= 0.12; x += 0.03) {
      assert.equal(through(x, 0.3, 4.1, wall), 0, `净宽 3.0 m 内 x=${x.toFixed(2)} 不应被土墙挡住`);
    }

    const door = named(root, 'c03-portal-door-recess');
    assert.equal(door.userData.doorLeafCount, 2);
    assert.equal(door.userData.passageThroughWall, true);
    assert.equal(triangles(door), 48, '应为两扇开启的木门（每扇门板 + 一条横档）');
  });
});

// ── 3. 内环四向穿堂门 ────────────────────────────────────────────────────────
test('二、三环四向穿堂门为真实开洞，洞顶过梁与偏轴墙体仍在', () => {
  withModel((root) => {
    const rings = named(root, 'c06-second-and-third-ring-walls');
    for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const ox = Math.cos(ang) * 2.62;
      const oz = Math.sin(ang) * 2.62;
      const inward = new THREE.Vector3(-Math.cos(ang), 0, -Math.sin(ang));
      assert.equal(
        rayHits(rings, new THREE.Vector3(ox, 0.25, oz), inward, 1.5),
        0,
        `方位 ${(ang * 180 / Math.PI).toFixed(0)}° 的内环穿堂门在门洞高度应贯通`,
      );
      assert.ok(
        rayHits(rings, new THREE.Vector3(ox, 0.5, oz), inward, 1.5) > 0,
        `方位 ${(ang * 180 / Math.PI).toFixed(0)}° 的穿堂门洞顶应仍有砖拱楣`,
      );
    }
    const offAxis = new THREE.Vector3(Math.cos(0.16) * 2.62, 0.25, Math.sin(0.16) * 2.62);
    assert.ok(rayHits(rings, offAxis, new THREE.Vector3(-Math.cos(0.16), 0, -Math.sin(0.16)), 1.5) > 0, '偏轴应撞到内环砖墙');
    const frames = named(root, 'c06-axial-courtyard-passages');
    assert.equal(frames.userData.axialPassageCount, 4);
  });
});

// ── 4. 祖堂歇山顶 ────────────────────────────────────────────────────────────
test('祖堂屋顶为歇山：四坡裙檐 + 垂直山花，屋脊短于檐口（不再只是两坡板）', () => {
  withModel((root) => {
    const roof = named(root, 'c08-ancestral-hall-tile-roof');
    const normals = faceNormals(roof);
    const hipSlope = normals.filter((n) => Math.abs(n.x) > 0.4 && Math.abs(n.y) > 0.25).length;
    const gableFace = normals.filter((n) => Math.abs(n.y) < 0.2 && Math.abs(n.x) > 0.6).length;
    assert.ok(hipSlope > 0, '歇山应有带 x 向分量的四坡裙檐');
    assert.ok(gableFace > 0, '歇山应在两端有垂直山花面');
    const pts = worldVertices(roof);
    const maxXAll = Math.max(...pts.map((p) => Math.abs(p.x)));
    const maxXHigh = Math.max(...pts.filter((p) => p.y > 0.85).map((p) => Math.abs(p.x)));
    assert.ok(Math.abs(maxXAll - 0.4268) < 0.01, `檐口 half width 应约 0.4268 u（33.83 m² 平面缩放），实测 ${maxXAll.toFixed(3)}`);
    assert.ok(Math.abs(maxXHigh - 0.3068) < 0.01, `屋脊高段 half width 应约 0.3068 u，实测 ${maxXHigh.toFixed(3)}`);
    assert.ok(triangles(roof) > 20, '屋面应有多面坡与山花，而非两块斜板');
    assert.ok(Math.max(...pts.map((p) => p.y)) > 0.94, '歇山屋脊高度应保持约 9.6 m');
  });
});

// ── 5. 楹联七字 ──────────────────────────────────────────────────────────────
test('南门两幅楹联各 7 字、共 14 个墨字块（承前祖德勤和俭 / 启后孙谋读与耕）', () => {
  withModel((root) => {
    const ink = named(root, 'c03-south-gate-couplet-ink');
    const paper = named(root, 'c03-south-gate-couplet-papers');
    assert.equal(ink.userData.glyphCount, 14);
    assert.equal(ink.userData.glyphsPerCouplet, 7);
    assert.equal(triangles(ink), 14 * 12, '14 个墨字块');
    const inkBox = new THREE.Box3().setFromObject(ink);
    const paperBox = new THREE.Box3().setFromObject(paper);
    assert.ok(inkBox.min.y > paperBox.min.y && inkBox.max.y < paperBox.max.y, '七字都应落在竖联纸幅内');
    const east = worldVertices(ink).filter((v) => v.x > 0);
    const west = worldVertices(ink).filter((v) => v.x < 0);
    assert.ok(east.length === west.length && east.length > 0, '东西两联墨字块数量应对称');
    assert.equal(east.length / 24, 7, '每联 7 个盒体（合并后的非索引盒每盒 24 个顶点）');
  });
});

// ── 6. r02 :42 外环底层内通廊净宽 1.65 m ────────────────────────────────────
test('外环底层内通廊净宽 1.65 m：廊板内缘 3.335 u 至夯土墙内壁 3.50 u', () => {
  withModel((root) => {
    const gallery = named(root, 'c04-outer-four-story-timber-galleries');
    const wall = named(root, 'c02-outer-rammed-earth-wall');

    // 廊板顶 y=.124u 只有 72 段 lathe 的顶环顶点（柱顶在 y=1.60、柱脚在 y=.08，不会落到这一 y 带）。
    const boardTop = worldVertices(gallery)
      .filter((v) => Math.abs(v.y - 0.124) < 0.002 && v.y > 0.08)
      .map((v) => Math.hypot(v.x, v.z));
    assert.ok(boardTop.length > 0, '底层廊板顶环应有顶点');
    const innerR = Math.min(...boardTop);
    const outerR = Math.max(...boardTop);
    assert.ok(Math.abs(innerR - 3.335) < 0.005, `底层廊板内缘应为 3.335 u，实测 ${innerR.toFixed(4)}`);
    assert.ok(outerR > 3.5, `底层廊板外缘应仍接墙内壁（>3.5 u），实测 ${outerR.toFixed(4)}`);

    const wallInner = worldVertices(wall)
      .filter((v) => v.y >= 0.27 && v.y <= 0.33)
      .map((v) => Math.hypot(v.x, v.z));
    assert.ok(wallInner.length > 0, '外环土墙底带应有顶点');
    const wallInnerR = Math.min(...wallInner);
    const clearWidthM = (wallInnerR - innerR) * 10;
    assert.ok(Math.abs(clearWidthM - 1.65) <= 0.05, `底层内通廊净宽应为 1.65 m，实测 ${clearWidthM.toFixed(3)} m`);
    assert.equal(gallery.userData.corridorClearWidthGroundM, 1.65);
    assert.ok(Math.abs(gallery.userData.galleryInnerRadius - 3.335) < 1e-6);
  });
});

// ── 7. r02 :78 祖堂第四环占地 33.83 m² ──────────────────────────────────────
test('祖堂第四环占地 33.83 m²：c08 平面整体乘 0.6974，主厅盒不再是 69.56 m²', () => {
  withModel((root) => {
    const hall = named(root, 'c08-central-ancestral-hall');
    const box = new THREE.Box3().setFromObject(hall);
    const size = box.getSize(new THREE.Vector3());
    const areaM2 = size.x * size.z * 100;
    assert.ok(Math.abs(areaM2 - 33.83) <= 0.1, `祖堂主厅盒占地应为 33.83 m²，实测 ${areaM2.toFixed(2)} m²`);
    assert.ok(Math.abs(size.x - 0.6555) < 0.01, `主厅盒宽应约 0.6555 u，实测 ${size.x.toFixed(4)}`);
    assert.ok(Math.abs(size.z - 0.5161) < 0.01, `主厅盒深应约 0.5161 u，实测 ${size.z.toFixed(4)}`);
    const center = box.getCenter(new THREE.Vector3());
    assert.ok(Math.hypot(center.x, center.z) < 0.01, '主厅盒中心应仍在平面圆心');

    const roof = named(root, 'c08-ancestral-hall-tile-roof');
    const roofPts = worldVertices(roof);
    const roofHalfW = Math.max(...roofPts.map((p) => Math.abs(p.x)));
    const roofTop = Math.max(...roofPts.map((p) => p.y));
    assert.ok(Math.abs(roofHalfW - 0.4268) < 0.01, `歇山檐口 half width 应约 0.4268 u，实测 ${roofHalfW.toFixed(4)}`);
    assert.ok(Math.abs(roofTop - 0.96) < 0.01, `歇山 y 不缩，仍应约 0.96 u，实测 ${roofTop.toFixed(4)}`);

    const ridge = named(root, 'c08-ancestral-swallowtail-ridge');
    const ridgeHalfW = Math.max(...worldVertices(ridge).map((p) => Math.abs(p.x)));
    assert.ok(Math.abs(ridgeHalfW - 0.5216) < 0.01, `燕尾脊 half length 应约 0.5216 u，实测 ${ridgeHalfW.toFixed(4)}`);
    assert.ok(Math.abs(hall.userData.planScale - 0.69737) < 1e-4);
    assert.ok(Math.abs(hall.userData.footprintM2 - 33.83) < 1e-6);
  });
});
