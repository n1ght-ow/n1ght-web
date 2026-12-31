import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * v2 伊丽莎白塔（elizabeth-tower）几何与射线专项回归：
 * - 四面乳白玻璃盘面真正退入石质方框之后（recess > 0.035u），指针贴合玻璃、金边位于前方；
 * - 下层铸铁屋面 2 排错落老虎窗（4/3，每面 7 个 / 共 28 个）与上层内凹尖顶 4 排三角气窗
 *   （3/2/1/1，每面 7 个 / 共 28 个）均真实凸出于屋面斜面（依据 2022–2023 实景照片）；
 * - 内退钟室（未压扁，6 道三叶尖拱 / 每面）55° 斜视线穿过石屏洞口命中退深百叶。
 */

const PREFIX = 'elizabeth-tower:';
const METRES = 96.3 / 7.7475;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('elizabeth-tower');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

type Axis = 'x' | 'z';
function faceValue(box: THREE.Box3, axis: Axis, sign: 1 | -1): number {
  return sign > 0 ? box.max[axis] : box.min[axis];
}

function raycast(object: THREE.Object3D, origin: THREE.Vector3, direction: THREE.Vector3) {
  const ray = new THREE.Raycaster(origin.clone(), direction.clone().normalize());
  return ray.intersectObject(object, true);
}

function rotateXZ(x: number, z: number, angle: number): [number, number] {
  return [x * Math.cos(angle) + z * Math.sin(angle), -x * Math.sin(angle) + z * Math.cos(angle)];
}

test('四面钟盘真正退入方框之后：玻璃面比钟室石作内收 >0.035u，指针与金边留在盘面前方', () => {
  withModel((model) => {
    const faces: Array<[Axis, 1 | -1]> = [['z', 1], ['x', 1], ['z', -1], ['x', -1]];
    const housing = part(model, 'c04-recessed-clock-housing');
    const gilt = part(model, 'c05-dial-gilded-ornament');
    const blue = part(model, 'c05-dial-bluework');
    const housingBox = new THREE.Box3().setFromObject(housing);
    const giltBox = new THREE.Box3().setFromObject(gilt);
    const blueBox = new THREE.Box3().setFromObject(blue);

    for (const [face, [axis, sign]] of faces.entries()) {
      const dial = part(model, `c05-face-${face}-324-panes`);
      const dialBox = new THREE.Box3().setFromObject(dial);
      const dialFront = faceValue(dialBox, axis, sign);
      const housingFront = faceValue(housingBox, axis, sign);
      const giltFront = faceValue(giltBox, axis, sign);
      const blueFront = faceValue(blueBox, axis, sign);

      const recess = sign * (housingFront - dialFront);
      assert.ok(recess > 0.035, `${face} 号盘面应退入石框之后，实测内收 ${recess.toFixed(4)}u`);
      assert.ok(recess < 0.06, `${face} 号盘面不应被埋到石框内部，实测 ${recess.toFixed(4)}u`);
      assert.ok(sign * (giltFront - dialFront) > 0.045, `${face} 号盘面金边应仍在玻璃前方`);
      const handProjection = sign * (blueFront - dialFront);
      assert.ok(handProjection > 0.015, `${face} 号盘面指针应仍凸出玻璃前方`);
      assert.ok(handProjection < 0.045, `${face} 号盘面指针/四角饰板不应离面过远，实测 ${handProjection.toFixed(4)}u`);
      const diameter = axis === 'z' ? dialBox.max.x - dialBox.min.x : dialBox.max.z - dialBox.min.z;
      assert.ok(Math.abs(diameter * METRES - 7) < 0.07, `${face} 号盘面直径仍应约 7 m`);
      assert.ok(Math.abs(dialBox.getCenter(new THREE.Vector3()).y * METRES - 55) < 0.05, '盘心仍应位于 55 m');
    }
  });
});

test('下屋面 4+3=28 老虎窗与上内凹尖顶 3/2/1/1=28 气窗全部真实凸出于屋面斜面', () => {
  withModel((model) => {
    const roof = part(model, 'c08-cast-iron-roof');
    const cresting = part(model, 'c08-gilded-crown-cresting');
    const lucarnes = part(model, 'c08-roof-lucarnes-and-plate-joints');
    assert.equal(cresting.userData.lowerLucarneCount, 28);
    assert.equal(cresting.userData.spireLucarneRows, 4);
    assert.equal(cresting.userData.spireLucarnesPerFace, 7);
    assert.equal(cresting.userData.spireLucarneCount, 28);
    assert.equal(lucarnes.userData.lowerLucarneCount, 28);
    assert.equal(lucarnes.userData.spireLucarneCount, 28);

    const lowerRows: Array<[number, number[]]> = [
      [5.495, [-0.270, -0.090, 0.090, 0.270]],
      [5.705, [-0.180, 0, 0.180]],
    ];
    for (const [y, xs] of lowerRows) {
      for (const x of xs) {
        const dir = new THREE.Vector3(0, 0, -1);
        const roofHit = raycast(roof, new THREE.Vector3(x, y, 2), dir)[0];
        assert.ok(roofHit, `下屋面 (${x}, ${y}) 应命中斜面`);
        const hit = raycast(model.root, new THREE.Vector3(x, y, 2), dir)[0];
        assert.ok(hit && hit.point.z > roofHit.point.z + 0.008, `下屋面 (${x}, ${y}) 老虎窗应凸出屋面`);
      }
    }

    const spireRows: Array<[number, number[]]> = [
      [6.605, [-0.112, 0, 0.112]],
      [6.790, [-0.056, 0.056]],
      [6.985, [0]],
      [7.165, [0]],
    ];
    let found = 0;
    for (const [y, xs] of spireRows) {
      for (const x of xs) {
        const dir = new THREE.Vector3(0, 0, -1);
        const roofHit = raycast(roof, new THREE.Vector3(x, y, 2), dir)[0];
        assert.ok(roofHit, `上尖顶 (${x}, ${y}) 应命中斜面`);
        const hit = raycast(model.root, new THREE.Vector3(x, y, 2), dir)[0];
        assert.ok(hit && hit.point.z > roofHit.point.z + 0.005, `上尖顶 (${x}, ${y}) 气窗应凸出屋面`);
        assert.ok(hit.point.z < roofHit.point.z + 0.05, `上尖顶 (${x}, ${y}) 气窗不应过度外凸`);
        found++;
      }
    }
    assert.equal(found, 7, '上尖顶每面 4 排共 7 个气窗应全部命中');

    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const [x, z] = rotateXZ(-0.112, 0.25, angle);
      const len = Math.hypot(x, z);
      const dir = new THREE.Vector3(-x / len, 0, -z / len);
      const origin = new THREE.Vector3(x, 6.605, z).addScaledVector(dir, -2);
      const roofDist = raycast(roof, origin, dir)[0]?.distance;
      const hitDist = raycast(model.root, origin, dir)[0]?.distance;
      assert.ok(roofDist !== undefined && hitDist !== undefined && hitDist < roofDist - 0.005,
        `方位 ${Math.round((angle * 180) / Math.PI)}° 上尖顶气窗应凸出该面屋面`);
    }
  });
});

test('内退钟室石屏薄壁开洞：55° 斜视线穿过 6 拱之一命中退深百叶', () => {
  withModel((model) => {
    const screen = part(model, 'c06-lancet-stone-screen');
    const louvers = part(model, 'c06-recessed-louvers');
    assert.equal(screen.userData.screenThickness, 0.048);
    assert.equal(screen.userData.openingWidth, 0.112);
    assert.equal(screen.userData.openingCount, 24);
    assert.equal(screen.userData.openingsPerFace, 6);

    const x0 = 0.064; // +Z 面第 4 个尖拱中心 (i=3, archPitch=0.128)
    const y0 = 5.08; // 拱直边段中高度（低于起拱 5.165）
    const angle = (55 * Math.PI) / 180;
    const tan = Math.tan(angle);
    // 在石屏前缘 (z=0.460) 穿入洞口 x0 + 0.028，沿 55° 斜向穿过 0.048u 薄石屏
    const origin = new THREE.Vector3(x0 + 0.028 + (0.9 - 0.460) * tan, y0, 0.9);
    const dir = new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle));
    const hits = raycast(model.root, origin, dir);
    assert.ok(hits.length > 0, '55° 斜视线应命中构件');
    assert.ok(
      hits[0].object === louvers,
      `55° 斜视线应穿过薄石屏洞口命中百叶，先在 ${hits[0].object.name} (z=${hits[0].point.z.toFixed(3)}) 被挡住`,
    );
    assert.ok(hits[0].point.z < 0.412, '应看到退后的百叶/暗腔，而不是石屏前缘 0.460');
    assert.ok(Math.abs(hits[0].point.y - y0) < 0.02, '斜射线应从洞口高度穿过');
  });
});
