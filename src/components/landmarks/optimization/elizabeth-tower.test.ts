import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 伊丽莎白塔（elizabeth-tower）本轮专项回归：
 * - 四面乳白玻璃盘面真正退入石质方框之后，指针与金边仍在盘面前方；
 * - 上层铸铁尖顶补上四面小尖拱老虎窗（4 排 / 每面 13 个 / 共 52 个），落在屋面斜面上；
 * - 钟室石屏减薄、开洞加宽并补石质山花，55° 斜视线可以穿过洞口看到退后的百叶。
 * 所有结论来自构建后的 THREE 几何/射线/包围盒测量，不读源码常量自证。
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
  const hits = ray.intersectObject(object, true);
  return hits;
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

      // 修前玻璃面与方框石作前沿基本齐平（约 0.017u）；本轮把整个盘面后移 0.03u。
      // 负法线面的“外”是 -X/-Z，因此用 sign 把面坐标换算成向外距离。
      const recess = sign * (housingFront - dialFront);
      assert.ok(recess > 0.035, `${face} 号盘面应退入石框之后，实测内收 ${recess.toFixed(4)}u`);
      assert.ok(recess < 0.06, `${face} 号盘面不应被埋到石框内部，实测 ${recess.toFixed(4)}u`);
      // 金边仍留在框沿之前，才会有真实的盘面进深和指针投影。
      assert.ok(sign * (giltFront - dialFront) > 0.045, `${face} 号盘面金边应仍在玻璃前方`);
      // 20261228 接触修复后，时针/分针/轴帽贴回乳白玻璃表面（修前曾悬空约
      // 0.061u）。指针仍有厚度与真实投影：轴帽顶高出玻璃约 0.023u、针身约
      // 0.009–0.011u；下限保留“凸出玻璃前方”，上限锁住不得再次悬空。
      const handProjection = sign * (blueFront - dialFront);
      assert.ok(handProjection > 0.015, `${face} 号盘面指针应仍凸出玻璃前方`);
      assert.ok(handProjection < 0.03, `${face} 号盘面指针不应再次悬空，实测 ${handProjection.toFixed(4)}u`);
      // 盘心与 7 m 直径保持原规格。
      // 盘面平行于它所在的那面墙：法线为 Z 的盘量 X 向宽，法线为 X 的盘量 Z 向宽。
      const diameter = axis === 'z' ? dialBox.max.x - dialBox.min.x : dialBox.max.z - dialBox.min.z;
      assert.ok(Math.abs(diameter * METRES - 7) < 0.07, `${face} 号盘面直径仍应约 7 m`);
      assert.ok(Math.abs(dialBox.getCenter(new THREE.Vector3()).y * METRES - 55) < 0.05, '盘心仍应位于 55 m');
    }
  });
});

test('上层尖顶四面补小老虎窗：共 52 个（每面 13、4 排），每个都凸出于屋面斜面', () => {
  withModel((model) => {
    const roof = part(model, 'c08-cast-iron-roof');
    const cresting = part(model, 'c08-gilded-crown-cresting');
    const lucarnes = part(model, 'c08-roof-lucarnes-and-plate-joints');
    assert.equal(cresting.userData.spireLucarneRows, 4);
    assert.equal(cresting.userData.spireLucarnePerFace, 13);
    assert.equal(cresting.userData.spireLucarneCount, 52);
    assert.equal(lucarnes.userData.spireLucarneCount, 52, '52 个窗洞/小屋顶应已并入实际屋面暗部几何');
    assert.equal(lucarnes.userData.lowerLucarneCount, 44, '下檐 44 个老虎窗仍在同一批几何中');

    // 4 排的金边窗框与深色洞口样本（自下而上 4 / 4 / 3 / 2，每面共 13 个）。
    const rows: Array<[number, number[]]> = [
      [6.385, [-.158, -.053, .053, .158]],
      [6.525, [-.128, -.043, .043, .128]],
      [6.660, [-.085, 0, .085]],
      [6.800, [-.050, .050]],
    ];
    let found = 0;
    for (const [y, xs] of rows) {
      for (const x of xs) {
        const down = new THREE.Vector3(0, 0, -1);
        const roofHits = raycast(roof, new THREE.Vector3(x, y, 2), down);
        assert.ok(roofHits.length > 0, `(${x}, ${y}) 应落在屋面斜面上`);
        const roofZ = roofHits[0].point.z;
        const hits = raycast(model.root, new THREE.Vector3(x, y, 2), down);
        assert.ok(hits.length > 0, `(${x}, ${y}) 老虎窗应有可见几何`);
        const hit = hits[0];
        assert.ok(hit.point.z > roofZ + 0.006, `(${x}, ${y}) 老虎窗应凸出屋面，不是共面贴片`);
        assert.ok(hit.point.z < roofZ + 0.05, `(${x}, ${y}) 老虎窗不应突出过多`);
        assert.ok(
          hit.object === cresting || hit.object === lucarnes,
          `(${x}, ${y}) 命中应是金边窗框或深色窗洞，实际为 ${hit.object.name}`,
        );
        found++;
      }
    }
    assert.equal(found, 13, '四个排共 13 个样本应全部命中实建的老虎窗');

    // 四面（按 90° 旋转）在同一排同一位置都能命中：不是只加在 +Z 一面。
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const [x, z] = rotateXZ(-.158, 0.2348, angle);
      const out = new THREE.Vector3(x, 6.385, z);
      const len = Math.hypot(x, z);
      const dir = new THREE.Vector3(-x / len, 0, -z / len);
      const origin = out.clone().addScaledVector(dir, -2);
      const roofZ = raycast(roof, origin, dir)[0]?.distance;
      const hits = raycast(model.root, origin, dir);
      assert.ok(roofZ !== undefined && hits.length > 0, `方位 ${Math.round(angle * 180 / Math.PI)}° 应命中老虎窗`);
      assert.ok(hits[0].distance < roofZ - 0.006, `方位 ${Math.round(angle * 180 / Math.PI)}° 老虎窗应凸出该面屋面`);
    }
  });
});

test('钟室石屏减薄开洞：55° 斜视线穿过洞口命中退后百叶；旧厚壁/窄洞会先撞到石作', () => {
  withModel((model) => {
    const screen = part(model, 'c06-lancet-stone-screen');
    const louvers = part(model, 'c06-recessed-louvers');
    assert.equal(screen.userData.screenThickness, 0.05);
    assert.equal(screen.userData.openingWidth, 0.116);
    assert.equal(screen.userData.openingCount, 24);
    assert.equal(screen.userData.gableCount, 24, '每个尖拱上加一座石质山花');
    assert.ok(screen.userData.gablesPerFace === 6);

    const x0 = 0.072; // +Z 面从左数第四个尖拱中心
    const y0 = 5.0866; // 该洞的直边段（雨棚下）高度
    const angle = (55 * Math.PI) / 180;
    const tan = Math.tan(angle);
    // 在石屏前缘 (z=.497) 进入洞内 x=x0+0.028；沿 55° 斜向穿过 .05u 厚的屏。
    const origin = new THREE.Vector3(x0 + 0.028 + (0.9 - 0.497) * tan, y0, 0.9);
    const dir = new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle));
    const hits = raycast(model.root, origin, dir);
    assert.ok(hits.length > 0, '55° 斜视线应命中某个构件');
    assert.ok(
      hits[0].object === louvers,
      `55° 斜视线应穿过薄石屏的洞口命中百叶，先在 ${hits[0].object.name} (z=${hits[0].point.z.toFixed(3)}) 被挡住`,
    );
    assert.ok(hits[0].point.z < 0.44, '应看到退后的百叶/暗腔，而不是石屏前缘 0.497');
    assert.ok(Math.abs(hits[0].point.y - y0) < 0.02, '斜射线应从洞口高度穿过');

    // 旧 .105u 宽的洞在 x0+0.055 处仍是石作；本轮加宽到 .116u 后能直达百叶/暗背板。
    const nearEdge = raycast(
      model.root,
      new THREE.Vector3(x0 + 0.055, 5.02, 1),
      new THREE.Vector3(0, 0, -1),
    );
    assert.ok(nearEdge.length > 0, '洞缘射线应命中构件');
    assert.ok(
      nearEdge[0].object === louvers,
      `加宽后的洞缘应露出百叶，实际命中 ${nearEdge[0].object.name}`,
    );
    assert.ok(nearEdge[0].point.z < 0.46, '洞缘也应看到退深的百叶，而不是石作前缘');
  });
});
