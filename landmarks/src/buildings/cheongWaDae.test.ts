import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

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

function bounds(root: THREE.Object3D, name: string) {
  const part = root.getObjectByName(PREFIX + name);
  assert.ok(part, `missing part ${name}`);
  return new THREE.Box3().setFromObject(part);
}

// 现实依据（本地参考，不进构建）：lawn-wide-2022.jpg（单帧远景）、holdout-southwest.jpg、
// front-close-2024.jpg / porch-close-2024.jpg / sw-view-2024.jpg。核心事实：三段高耸八作顶，
// 两翼脊尖接近主脊、远高于主檐；入口为六柱五间、中央开间加宽的独立门廊；南侧为抬高 0.42 的台地。
test('三段八作顶剪影：两翼脊尖高过主檐并接近主脊，主屋顶仍最高', () => {
  withModel((root) => {
    const mainShell = bounds(root, 'c03-main-roof-glazed-shell-and-tiles');
    const mainCrest = bounds(root, 'c03-main-roof-crest-and-ridge-endcaps');
    const mainOrnaments = bounds(root, 'c03-main-roof-ridge-and-corner-ornaments');
    const porchShell = bounds(root, 'c04-porch-roof-glazed-shell-and-tiles');
    const porchCrest = bounds(root, 'c04-porch-roof-crest-and-ridge-endcaps');
    const westShell = bounds(root, 'c06-sejong-wing-roof-glazed-shell-and-tiles');
    const eastShell = bounds(root, 'c06-chungmu-wing-roof-glazed-shell-and-tiles');
    const westCrest = bounds(root, 'c06-sejong-wing-roof-crest-and-ridge-endcaps');
    const eastCrest = bounds(root, 'c06-chungmu-wing-roof-crest-and-ridge-endcaps');
    const westOrnaments = bounds(root, 'c06-sejong-wing-roof-ridge-and-corner-ornaments');
    const eastOrnaments = bounds(root, 'c06-chungmu-wing-roof-ridge-and-corner-ornaments');

    const mainSize = mainShell.getSize(new THREE.Vector3());
    assert.ok(mainSize.x > 5.2, `main eave width ${mainSize.x}`);
    assert.ok(mainSize.y > 0.65, `main roof rise ${mainSize.y.toFixed(3)} is too flat`);
    assert.ok(mainShell.min.y > 1.4, 'main eave must clear the two-storey facade');
    assert.ok(mainCrest.max.y > 2.25, 'main lime ridge carries the silhouette');
    assert.ok(mainOrnaments.max.y > mainCrest.max.y, 'dark ridge finials cap the white crest');

    // 两翼不是主檐下的低配楼：山墙尖升到主檐以上 0.45 单位，达到主脊的 0.85 以上。
    for (const [label, crest, ornament, shell] of [
      ['west', westCrest, westOrnaments, westShell],
      ['east', eastCrest, eastOrnaments, eastShell],
    ] as const) {
      assert.ok(crest.max.y > mainShell.min.y + 0.45,
        `${label} wing ridge ${crest.max.y.toFixed(3)} must rise well above main eave ${mainShell.min.y.toFixed(3)}`);
      assert.ok(crest.max.y < mainCrest.max.y - 0.15, `${label} wing ridge stays below the main ridge`);
      assert.ok(crest.max.y > mainCrest.max.y * 0.85, `${label} wing ridge approaches the main ridge height`);
      assert.ok(ornament.max.y < mainOrnaments.max.y, `${label} wing finials stay below the main finials`);
      const shellSize = shell.getSize(new THREE.Vector3());
      assert.ok(shellSize.z > shellSize.x * 1.35, `${label} wing ridge runs north-south (gable faces south)`);
      assert.ok(shellSize.x > 2.5, `${label} wing eave width`);
    }
    assert.ok(westShell.max.x < mainShell.min.x + 1.0, 'west wing stays west of the main hall');
    assert.ok(eastShell.min.x > mainShell.max.x - 1.0, 'east wing stays east of the main hall');
    assert.ok(Math.abs(westCrest.max.y - eastCrest.max.y) < 0.02, 'wings mirror in height');
    assert.ok(Math.abs(westCrest.getCenter(new THREE.Vector3()).x +
      eastCrest.getCenter(new THREE.Vector3()).x) < 0.05, 'wings mirror about the main axis');
    assert.ok(westShell.min.x < -6.0 && eastShell.max.x > 6.0, 'full three-roof complex spans over 12 units');

    // 门廊是独立小屋面：比主檐低、约为 0.52 倍主檐宽。
    const mainWidth = mainSize.x;
    const porchSize = porchShell.getSize(new THREE.Vector3());
    assert.ok(porchSize.x > mainWidth * 0.45 && porchSize.x < mainWidth * 0.60,
      `porch roof width ${porchSize.x.toFixed(3)} against main ${mainWidth.toFixed(3)}`);
    assert.ok(porchShell.max.y < mainShell.min.y, 'porch roof sits below the main eave');
    assert.ok(porchCrest.max.y < mainShell.min.y, 'porch lime ridge stays under the main eave');
    assert.ok(porchCrest.max.y > mainShell.min.y - 0.25, 'porch roof nestles just under the main eave');
  });
});

test('门廊为六柱五间、中央开间加宽，柱脚落在抬高的门廊地坪', () => {
  withModel((root) => {
    const columns = root.getObjectByName(PREFIX + 'c04-six-round-porch-columns') as THREE.Mesh;
    assert.ok(columns);
    assert.equal(columns.userData.columnCount, 6);
    assert.equal(columns.userData.bayCount, 5);
    const centers = columns.userData.columnCentersX as number[];
    assert.equal(centers.length, 6);
    assert.deepEqual(centers, [...centers].sort((a, b) => a - b));
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(centers[i] + centers[5 - i]) < 1e-6, `column ${i} mirrors ${5 - i}`);
    }
    const gaps = centers.slice(1).map((x, i) => +(x - centers[i]).toFixed(2));
    assert.deepEqual(gaps, [0.34, 0.33, 0.9, 0.33, 0.34], 'wide centre bay with two tight side bays on each side');
    const columnBox = bounds(root, 'c04-six-round-porch-columns');
    assert.ok(columnBox.getSize(new THREE.Vector3()).z < 0.25, 'round shafts read as narrow depth');
    assert.ok(Math.abs(columnBox.min.y - 0.68) < 0.01, 'columns stand on the raised porch floor');
    const floor = root.getObjectByName(PREFIX + 'c04-porch-platform-and-steps') as THREE.Mesh;
    assert.ok(floor);
    assert.equal(floor.userData.riserCount, 6);
    assert.equal(floor.userData.treadCount, 5);
    assert.ok(Math.abs((floor.userData.landingTop as number) - 0.68) < 1e-6);
    const frieze = bounds(root, 'c08-porch-frieze-painted-panels');
    assert.ok(frieze.getSize(new THREE.Vector3()).x > 2.0, 'painted frieze spans all five bays');
    const plaque = bounds(root, 'c08-porch-signboard-plaque');
    assert.ok(Math.abs(plaque.getCenter(new THREE.Vector3()).x) < 0.1, 'nameboard is centred on the axis');
  });
});

test('南侧抬高台地、大台阶与石栏承接主馆与门廊', () => {
  withModel((root) => {
    const forecourt = bounds(root, 'c01-forecourt-and-retaining-walls');
    assert.ok(forecourt.max.y > 0.44 && forecourt.max.y < 0.50, 'forecourt top near +0.42 datum');
    const stairs = root.getObjectByName(PREFIX + 'c01-central-approach-stairs') as THREE.Mesh;
    assert.ok(stairs);
    assert.equal(stairs.userData.stepCount, 8);
    const stairBox = bounds(root, 'c01-central-approach-stairs');
    assert.ok(stairBox.min.y <= 0.001, 'approach stairs land on the lawn datum');
    assert.ok(stairBox.max.y < 0.47, 'approach stairs reach the forecourt, below the porch floor');
    assert.ok(stairBox.getSize(new THREE.Vector3()).z > 1.0, 'stair flight has real run in depth');
    const lawn = bounds(root, 'c01-lawn-terraces');
    assert.ok(lawn.min.y <= 0.001, 'lawn apron sits on the ground datum');
    const balustrade = bounds(root, 'c01-terrace-and-stair-balustrade');
    assert.ok(balustrade.max.y > 0.6 && balustrade.max.y < 0.75);
    const balusterMesh = root.getObjectByName(PREFIX + 'c01-terrace-and-stair-balustrade') as THREE.Mesh;
    assert.equal(balusterMesh.userData.terraceRuns, 4);
    assert.equal(balusterMesh.userData.stairRuns, 2);
    // 中央梯道保持通行净宽。
    const positions = balusterMesh.geometry.attributes.position;
    let intruding = 0;
    for (let i = 0; i < positions.count; i++) {
      if (Math.abs(positions.getX(i)) < 1.05 && positions.getY(i) > 0.5) intruding++;
    }
    assert.equal(intruding, 0, 'terrace balustrade leaves the central stair clear');
  });
});