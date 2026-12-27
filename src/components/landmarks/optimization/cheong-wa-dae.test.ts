import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// 本轮（2026-12-23）青瓦台本馆修正：
// - 主屋顶东西侧檐补齐与前后檐一致的青釉圆瓦当（S04 正面、exterior-1 檐口近照、
//   local/fidelity-20261218/cheong-wa-dae/screens/after-V08-eave.png）
// - 主屋顶后檐/侧檐补齐斗拱与丹青带（exterior-1、exterior-2 西南斜视、holdout 正面）
// - 南侧礼仪石阶与平台边缘的石栏杆（holdout-cheong-wa-dae.jpg、local/.../refcrops/holdout-steps.jpg）
// - 两翼正面门窗为真实退入门洞（holdout 两翼、local/.../refcrops/holdout-wings.jpg）
const PREFIX = 'cheong-wa-dae:';

function withModel(run: (root: THREE.Object3D) => void) {
  const model = buildArchitectureModel('cheong-wa-dae');
  try {
    model.root.updateMatrixWorld(true);
    run(model.root);
  } finally {
    model.dispose();
  }
}

function named(root: THREE.Object3D, name: string): THREE.Mesh {
  const object = root.getObjectByName(PREFIX + name);
  assert.ok(object, `missing part ${name}`);
  return object as THREE.Mesh;
}

function boxOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function meshHits(root: THREE.Object3D, origin: THREE.Vector3, direction: THREE.Vector3) {
  const raycaster = new THREE.Raycaster(origin, direction.clone().normalize());
  return raycaster.intersectObject(root, true).filter((hit) => (hit.object as THREE.Mesh).isMesh === true);
}

test('主屋顶东西侧檐补齐青釉圆瓦当：四边连续排列、凸出于檐板之外', () => {
  withModel((root) => {
    const shell = named(root, 'c03-main-roof-glazed-shell-and-tiles');
    const ends = named(root, 'c03-main-roof-eave-tile-ends');
    const shellBox = boxOf(shell);
    const endBox = boxOf(ends);
    assert.equal(ends.userData.eaveTileEndCount, 422, '246 前后檐 + 2×88 侧檐圆瓦当');
    assert.ok(shellBox.getSize(new THREE.Vector3()).x > 5.1);
    // 侧檐圆瓦当位于东西檐线 (|x|≈halfW)，在南北檐之间连续成带。
    const position = ends.geometry.attributes.position;
    let side = 0;
    let front = 0;
    let back = 0;
    const sideZ = new Set<number>();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      if (Math.abs(x) > 2.585 && Math.abs(z + 0.18) < 0.9) {
        side++;
        sideZ.add(+z.toFixed(2));
      }
      if (z > endBox.max.z - 0.025) front++;
      if (z < endBox.min.z + 0.025) back++;
    }
    assert.ok(side > 1000, `侧檐 rafter-end vertices ${side}`);
    assert.ok(front > 100 && back > 100, 'front and rear eave runs remain');
    assert.ok(sideZ.size > 50, `side eave is continuous in z (${sideZ.size} distinct rows)`);
    assert.ok(endBox.max.x > shellBox.max.x, 'side tile ends sit proud of the roof shell');
    assert.ok(endBox.min.x < shellBox.min.x);
    assert.ok(endBox.max.y < shellBox.max.y, 'tile ends stay at the eave, not the crest');
  });
});

test('主屋顶后檐与东西侧檐补齐斗拱/丹青带，不再是只有南面的一排构件', () => {
  withModel((root) => {
    const shellBox = boxOf(named(root, 'c03-main-roof-glazed-shell-and-tiles'));
    const brackets = named(root, 'c08-main-eave-layered-brackets-and-rafter-heads');
    const pigment = named(root, 'c08-main-eave-pigment-bands');
    const edges = named(root, 'c08-main-eave-painted-edges');
    for (const mesh of [brackets, pigment, edges]) {
      const box = boxOf(mesh);
      assert.ok(box.max.z > shellBox.max.z - 0.35, 'south run still present');
      assert.ok(box.min.z < shellBox.min.z + 0.35, 'rear run exists');
      assert.ok(box.max.x > 2.3 && box.min.x < -2.3, 'east/west side runs exist');
    }
    let rear = 0;
    let left = 0;
    let right = 0;
    let front = 0;
    const position = pigment.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      if (z < -1.55) rear++;
      if (z > 1.25) front++;
      if (x < -2.1) left++;
      if (x > 2.1) right++;
    }
    assert.ok(rear > 800 && front > 800, `front ${front} / rear ${rear} pigment vertices`);
    assert.ok(left > 400 && right > 400, `west ${left} / east ${right} pigment vertices`);
    // 공포 位于后檐与侧檐的檐底高度，不会顶到屋面以上。
    for (const mesh of [brackets, pigment, edges]) {
      assert.ok(boxOf(mesh).max.y < shellBox.max.y - 0.3);
    }
  });
});

test('南侧石阶与平台边缘补石栏杆：立柱/栏板/扶手落地、对称、中轴留空', () => {
  withModel((root) => {
    const balustrade = named(root, 'c01-stair-and-terrace-stone-balustrade');
    const box = boxOf(balustrade);
    assert.equal(balustrade.userData.balusterCount, 34);
    assert.equal(balustrade.userData.balusterPostCount, 10);
    assert.equal(balustrade.userData.stairRuns, 2);
    assert.equal(balustrade.userData.terraceRuns, 2);
    assert.ok(box.min.y > 0.045, 'curbs sit on the lawn / plinth, not floating');
    assert.ok(box.max.y > 0.35 && box.max.y < boxOf(named(root, 'c04-porch-roof-glazed-shell-and-tiles')).min.y);
    assert.ok(Math.abs(box.min.x + box.max.x) < 0.005, 'left/right mirrored');
    assert.ok(box.min.z < 2.2 && box.max.z > 2.6, 'covers both terrace edge and stair foot');
    const position = balustrade.geometry.attributes.position;
    let inCentralGap = 0;
    let stairSide = 0;
    for (let i = 0; i < position.count; i++) {
      const x = Math.abs(position.getX(i));
      const y = position.getY(i);
      const z = position.getZ(i);
      if (x < 0.95) inCentralGap++;
      if (x > 0.95 && x < 1.06 && z > 2.25 && y > 0.24) stairSide++;
    }
    assert.equal(inCentralGap, 0, 'the 1.97-wide ceremonial approach stays clear');
    assert.ok(stairSide > 20, 'sloping balustrade follows the stair down');
    // 栏杆有真实的间距（不是一块实心板）：水平段 baluster 高度内能看到多根独立小柱。
    const uniqueX = new Set<number>();
    for (let i = 0; i < position.count; i++) {
      if (position.getX(i) > 1.15 && position.getX(i) < 2.3 && position.getY(i) > 0.09 && position.getY(i) < 0.15) {
        uniqueX.add(+position.getX(i).toFixed(2));
      }
    }
    assert.ok(uniqueX.size > 8, `independent balusters across the terrace (${uniqueX.size} positions)`);
  });
});

test('两翼正面为真实退入门洞：窗心射线先命中退入玻璃、窗边先命中外墙', () => {
  withModel((root) => {
    for (const [side, id, wingX] of [[-1, 'sejong', -3.62], [1, 'chungmu', 3.62]] as const) {
      const bayX = wingX - 0.63; // outermost bay centre
      const centerHits = meshHits(root, new THREE.Vector3(bayX, 0.36, 6), new THREE.Vector3(0, 0, -1));
      assert.ok(centerHits.length > 0, `${id}: no hit through the window bay`);
      const first = centerHits[0];
      assert.ok(first.object.name === PREFIX + `c06-${id}-wing-recessed-doors`,
        `${id}: first hit at window centre is ${first.object.name}`);
      const glassZ = first.point.z;
      const borderHits = meshHits(root, new THREE.Vector3(bayX + side * 0.18, 0.36, 6), new THREE.Vector3(0, 0, -1));
      const wallHit = borderHits.find((hit) => hit.object.name === PREFIX + `c06-${id}-wing-piers-and-base`);
      assert.ok(wallHit, `${id}: no wall hit beside the window`);
      // 外墙最前缘是壁柱 (≈1.837)，退入后窗洞外墙面在 1.675，玻璃在 1.60。
      const wallZ = wallHit.point.z;
      assert.ok(wallZ > glassZ + 0.06, `${id}: glazing ${glassZ} must sit behind wall ${wallZ}`);
      assert.ok(glassZ > 1.55 && glassZ < 1.63, `${id}: glass plane at the recessed depth (${glassZ})`);
      // 窗洞周边的墙体在最外墙面是实心的，洞不是只画在墙面上的贴片。
      const borderOuter = borderHits.filter((hit) => hit.object.name === PREFIX + `c06-${id}-wing-piers-and-base`)
        .map((hit) => hit.point.z);
      assert.ok(borderOuter.some((z) => Math.abs(z - 1.675) < 0.01), `${id}: wall-with-hole face at 1.675`);
    }
  });
});
