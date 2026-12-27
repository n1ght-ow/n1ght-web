import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Model = ReturnType<typeof buildArchitectureModel>;

function mesh(model: Model, name: string) {
  const object = model.root.getObjectByName(`white-house:${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function firstHit(meshes: THREE.Object3D[], origin: number[], direction: number[]) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(origin[0], origin[1], origin[2]),
    new THREE.Vector3(direction[0], direction[1], direction[2]).normalize(),
    0,
    60,
  );
  return ray.intersectObjects(meshes, false)[0];
}

test('北门廊入口石阶为 17 级实心阶梯，落地并与门廊平台接平', (t) => {
  const model = buildArchitectureModel('white-house');
  t.after(() => model.dispose());
  const portico = mesh(model, 'c03-north-pediment-porte-cochere-and-steps');
  assert.deepEqual(portico.userData.northEntranceStair, {
    risers: 17,
    topY: .5205,
    groundY: .18,
    solid: true,
  });
  const bounds = new THREE.Box3().setFromObject(portico);
  assert.ok(bounds.min.y < .18, '踏步实体应落到车廊地面（旧版最底一级悬在 0.358）');
  // 低、中、高三个位置都从车廊一侧命中阶梯实体，而不再是 5 块悬空薄板。
  for (const [y, low, high] of [[.185, -2.86, -2.82], [.32, -2.72, -2.63], [.51, -2.42, -2.37]]) {
    const hit = firstHit([portico], [0, y, -4], [0, 0, 1]);
    assert.ok(hit, `y=${y} 应从北侧命中石阶`);
    assert.ok(hit.point.z > low && hit.point.z < high,
      `y=${y} 的踏步前缘 ${hit.point.z.toFixed(3)} 应在 ${low}..${high}`);
  }
  const above = firstHit([portico], [0, .55, -4], [0, 0, 1]);
  assert.ok(!above || above.point.z < -1.3, '阶梯顶部以上敞开，不应再有悬板');

  // 最上一级与平台同高：沿台口前缘打竖射线，命中的是阶梯/平台顶面而非空洞。
  const top = firstHit([portico], [0, 2, -2.37], [0, -1, 0]);
  assert.ok(top, '平台前缘应有实体');
  assert.ok(Math.abs(top.point.y - .5205) < .012,
    `阶梯顶面 ${top.point.y.toFixed(4)} 应与 .5205 平台顶面齐平`);
});

test('南门廊明层台座之间补白石透空石栏，与上层杜鲁门铁栏分层', (t) => {
  const model = buildArchitectureModel('white-house');
  t.after(() => model.dispose());
  const balustrade = mesh(model, 'c04-south-terrace-stone-balustrade');
  assert.equal(balustrade.userData.bayCount, 5);
  assert.equal(balustrade.userData.balusterCount, 30);
  const bounds = new THREE.Box3().setFromObject(balustrade);
  assert.ok(bounds.min.y > .52 && bounds.min.y < .545, '石栏落在 .52 的南台明层上');
  assert.ok(bounds.max.y > .615 && bounds.max.y < .66, '石栏高度应到州层窗台附近');
  assert.ok(bounds.max.x - bounds.min.x > 1.8, '五段栏杆顺半圆弧展开到六根柱墩之间');
  assert.ok(bounds.min.z > 1.5 && bounds.max.z > 2.2, '栏杆沿南门廊外弧而不在墙面上');
  const iron = mesh(model, 'c05-curved-truman-balcony-and-stair-ironwork');
  assert.notEqual(balustrade.material, iron.material, '明层石栏为白色石材，非上层铁栏');
  assert.equal(iron.userData.balcony, 'Truman');

  for (const degree of [-60, -30, 0, 30, 60]) {
    const angle = degree * Math.PI / 180;
    const origin = [Math.sin(angle) * 4, .62, 1.27 + Math.cos(angle) * 4];
    const hit = firstHit([balustrade], origin, [-Math.sin(angle), 0, -Math.cos(angle)]);
    assert.ok(hit, `${degree}° 方向应看到台座之间的石栏`);
    assert.ok(Math.hypot(hit.point.x, hit.point.z - 1.27) > .95 &&
      Math.hypot(hit.point.x, hit.point.z - 1.27) < 1.03,
      `${degree}° 石栏应位于半径约 1.0 的南台外弧上`);
  }
});

test('东西柱廊内墙封到檐底并加实心女儿墙与凸起墩，消掉墙上透空缝', (t) => {
  const model = buildArchitectureModel('white-house');
  t.after(() => model.dispose());
  for (const side of [-1, 1]) {
    const inner = mesh(model, `c10-open-colonnade-${side}-inner-wall-piers`);
    const columns = mesh(model, `c10-open-colonnade-${side}-columns`);
    const roof = mesh(model, `c10-open-colonnade-${side}-roof-floor`);
    const wallBounds = new THREE.Box3().setFromObject(inner);
    assert.ok(Math.abs(wallBounds.max.y - .638) < .003,
      `侧 ${side} 内墙顶 ${wallBounds.max.y.toFixed(3)} 应贴到檐底 .638（旧版只到 .575/.585）`);
    for (const bay of [0, 2, 5]) {
      const cx = Number(columns.userData.axisX) + (bay - 2.5) * Number(columns.userData.bayPitch);
      const hit = firstHit([inner], [cx, .60, 1.2], [0, 0, -1]);
      assert.ok(hit, `侧 ${side} 第 ${bay + 1} 开间 y=.60 原透空缝应被内墙封住`);
      assert.ok(hit.point.z > -.12 && hit.point.z < 0, '命中内墙面而不是屋顶');
    }
    const roofBounds = new THREE.Box3().setFromObject(roof);
    assert.ok(roofBounds.max.y > .79,
      `侧 ${side} 女儿墙顶 ${roofBounds.max.y.toFixed(3)} 应高于旧平檐 .733`);
    assert.equal(roof.userData.parapetPedestals, 7, '每侧柱廊女儿墙对七根柱设凸起墩');
    assert.equal(roof.userData.parapet, 'solid attic with raised pedestals');
    const pedestal = firstHit([roof], [Number(columns.userData.axisX), 2, .573], [0, -1, 0]);
    assert.ok(pedestal && pedestal.point.y > .79, `侧 ${side} 柱线上方的女儿墙凸墩应有实际几何`);
  }
});
