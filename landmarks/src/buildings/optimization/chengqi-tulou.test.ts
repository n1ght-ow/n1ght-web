import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 福建土楼承启楼（chengqi-tulou）v2 几何与贯通门洞回归测试。
 *
 * 依据：artifacts/landmarks/local/chengqi-tulou-rebuild-v2/chengqi-tulou/spec.md
 * 全部断言从 buildArchitectureModel('chengqi-tulou') 的真实 THREE 对象与射线检测量取。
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

function rayHits(mesh: THREE.Mesh, origin: THREE.Vector3, direction: THREE.Vector3, far: number): number {
  const ray = new THREE.Raycaster(origin, direction.clone().normalize(), 0, far);
  return ray.intersectObject(mesh, true).length;
}

test('南门半圆石拱贯通卵石墙脚与夯土外墙：中轴无遮挡、偏轴与拱顶上方被挡住', () => {
  withModel((root) => {
    const wall = named(root, 'c02-outer-rammed-earth-wall');
    const foundation = named(root, 'c01-stone-flood-foundation');
    const portal = named(root, 'c03-south-granite-portal');
    const through = (x: number, y: number, mesh: THREE.Mesh) =>
      rayHits(mesh, new THREE.Vector3(x, y, 4.2), new THREE.Vector3(0, 0, -1), 1.0);

    assert.equal(through(0, 0.16, foundation), 0, '南门洞处卵石墙脚应完全断开');
    for (const y of [0.26, 0.34, 0.42]) {
      assert.equal(through(0, y, wall), 0, `南门中轴 y=${y} 处夯土墙应贯通`);
      assert.equal(through(0, y, portal), 0, `南门中轴 y=${y} 处花岗岩拱洞应贯通`);
    }
    assert.ok(through(0, 0.62, wall) > 0, '拱顶上方应为实墙');
    assert.ok(through(0.24, 0.30, wall) > 0, '门洞两侧应为实墙');
  });
});

test('东西侧门贯通卵石墙脚与夯土外墙', () => {
  withModel((root) => {
    const wall = named(root, 'c02-outer-rammed-earth-wall');
    const foundation = named(root, 'c01-stone-flood-foundation');
    assert.equal(rayHits(foundation, new THREE.Vector3(4.2, 0.16, 0), new THREE.Vector3(-1, 0, 0), 1.0), 0);
    assert.equal(rayHits(wall, new THREE.Vector3(4.2, 0.30, 0), new THREE.Vector3(-1, 0, 0), 1.0), 0);
    assert.equal(rayHits(foundation, new THREE.Vector3(-4.2, 0.16, 0), new THREE.Vector3(1, 0, 0), 1.0), 0);
    assert.equal(rayHits(wall, new THREE.Vector3(-4.2, 0.30, 0), new THREE.Vector3(1, 0, 0), 1.0), 0);
  });
});

test('二、三环四向穿堂门为真实贯通洞口，偏轴与门楣上方被墙挡住', () => {
  withModel((root) => {
    const rings = named(root, 'c06-second-and-third-ring-walls');
    for (const phi of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const ox = Math.sin(phi) * 2.65;
      const oz = Math.cos(phi) * 2.65;
      const inward = new THREE.Vector3(-Math.sin(phi), 0, -Math.cos(phi));
      assert.equal(rayHits(rings, new THREE.Vector3(ox, 0.25, oz), inward, 1.55), 0, `phi=${phi.toFixed(2)} 穿堂门应贯通`);
      assert.ok(rayHits(rings, new THREE.Vector3(ox, 0.50, oz), inward, 1.55) > 0, `phi=${phi.toFixed(2)} 门楣上方应有墙`);
    }
    const offPhi = 0.22;
    assert.ok(
      rayHits(rings, new THREE.Vector3(Math.sin(offPhi) * 2.65, 0.25, Math.cos(offPhi) * 2.65), new THREE.Vector3(-Math.sin(offPhi), 0, -Math.cos(offPhi)), 1.55) > 0,
      '偏轴应撞到内环砖墙',
    );
  });
});

test('底层 8 道八卦青砖拱门隔墙：拱洞可穿行、上方实墙阻挡', () => {
  withModel((root) => {
    const partitions = named(root, 'c04-trigram-arched-brick-partitions');
    const phi = Math.PI / 8;
    const r = 2.71;
    const center = new THREE.Vector3(Math.sin(phi) * r, 0.20, Math.cos(phi) * r);
    const tangent = new THREE.Vector3(Math.cos(phi), 0, -Math.sin(phi));
    const hitsAt = (y: number) =>
      rayHits(partitions, center.clone().setY(y).addScaledVector(tangent, -0.15), tangent, 0.30);
    assert.equal(hitsAt(0.20), 0, '八卦拱洞中段应可穿行');
    assert.ok(hitsAt(0.41) > 0, '拱洞上方应仍有青砖墙');
  });
});

test('外环四层木构包含真实深望板、四部多级楼梯与双细垂杆红灯笼', () => {
  withModel((root) => {
    const soffits = named(root, 'c05-roof-timber-soffits');
    assert.ok(soffits.geometry.getAttribute('position').count > 0, '大屋檐底面应有实心木望板');
    const stairs = named(root, 'c04-four-symmetric-timber-staircases');
    assert.equal(stairs.userData.stairCount, 4);
    assert.ok(stairs.geometry.getAttribute('position').count > 400, '四部楼梯应包含梯帮、多级踏步与扶手');
    const wires = named(root, 'c04-lantern-wires');
    assert.ok(wires.geometry.getAttribute('position').count > 0, '红灯笼应有物理垂杆连至梁底');
  });
});
