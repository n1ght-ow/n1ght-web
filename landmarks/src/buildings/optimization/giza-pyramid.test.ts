import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';
import { petrieNorthEastCourseTopsInches } from '../gizaCourseLevels';

// Patched 2026-12-23. 1 unit = 138.5 m / 3.89; pavement datum sits at y=.075.
const UNIT = 3.89 / 138.5;
const DATUM = .075;
const PREFIX = 'giza-pyramid:';
const courseTop = (n: number) =>
  DATUM + (n === 0 ? 0 : petrieNorthEastCourseTopsInches[n - 1]) * .0254 * UNIT;
const spanAt = (y: number, side: number) => {
  const half = [230.329, 230.407, 230.384, 230.334][side] * UNIT / 2;
  const summit = side % 2 === 0 ? 11.7 * UNIT / 2 : 11.9 * UNIT / 2;
  const slope = Math.tan(THREE.MathUtils.degToRad(51 + 52 / 60));
  const summitY = courseTop(201);
  const theoretical = half - (summitY - DATUM) / slope;
  return half - (y - DATUM) / slope -
    THREE.MathUtils.lerp(.022, theoretical - summit, (y - DATUM) / (summitY - DATUM));
};

const model = buildArchitectureModel('giza-pyramid');
model.root.updateMatrixWorld(true);
after(() => model.dispose());

const point = new THREE.Vector3();

function meshNamed(name: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + name);
  assert.ok(object instanceof THREE.Mesh, `缺少网格 ${PREFIX}${name}`);
  return object;
}

function vertices(object: THREE.Object3D): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  object.updateWorldMatrix(true, false);
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const position = child.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
      out.push(point.clone());
    }
  });
  return out;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function faceStones(): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  model.root.traverse((object) => {
    if (object instanceof THREE.Mesh && /^giza-pyramid:c02-face-\d-stone-\d$/.test(object.name)) {
      out.push(object);
    }
  });
  return out;
}

test('原入口山花四级石板补齐薄梁之间的大空洞，只留底部三角形通道口', () => {
  const leaves = meshNamed('c04-chevron-relief-slabs');
  const bars = meshNamed('c04-original-chevron');
  const leafBox = bounds(leaves);
  const barBox = bounds(bars);
  assert.ok(leafBox.max.x - leafBox.min.x > 5.2 * UNIT, '石板总宽应覆盖两级山花');
  assert.ok(leafBox.max.y - leafBox.min.y > 3.4 * UNIT, '石板总高应覆盖上下两级');
  assert.ok(leafBox.min.y >= barBox.min.y - .004, '下缘不应低于下斜梁');
  assert.ok(leafBox.max.y <= barBox.max.y + .03, '上缘不应高出上斜梁太多');
  // 2009 照片：斜梁之间的三角区是实心石板，中心只有通道口。
  const ray = new THREE.Raycaster();
  const hitsLeaves = (x: number, y: number) => {
    ray.set(new THREE.Vector3(x, y, 4.2), new THREE.Vector3(0, 0, -1));
    return ray.intersectObject(leaves, false).length > 0;
  };
  const centerX = (barBox.min.x + barBox.max.x) / 2;
  assert.ok(hitsLeaves(centerX + .034, .556), '下斜梁内的三角空隙应被石板填上');
  assert.ok(hitsLeaves(centerX - .042, .630), '上斜梁内的三角空隙应被石板填上');
  assert.ok(hitsLeaves(centerX + .042, .630), '上斜梁右侧对称');
  assert.ok(!hitsLeaves(centerX, .560), '下缘中央必须留下三角形通道口，不能封死');
});

test('东北缺角的地坪是高低不平的残石，而不是一块水平大板', () => {
  const mesh = meshNamed('c15-ne-notch-floor-remnants');
  assert.equal(Number(mesh.userData.notchFloorRemnants), 8);
  const floor = courseTop(101);
  const box = bounds(mesh);
  assert.ok(Math.abs(box.min.y - floor) < .001, '残石落在第 101 层顶面');
  assert.ok((box.max.y - box.min.y) / UNIT > .25, '残石有可见高低差');
  const points = vertices(mesh);
  const tops = new Set(points.map((p) => p.y.toFixed(4)));
  assert.ok(tops.size >= 5, '残石顶面应有多种标高');
  // 所有残石留在缺角切出的 L 形地坪内（北臂 x∈[−1.47,−1.316]，东臂 z∈[1.318,1.472]）。
  assert.ok(points.every((p) => p.x > -1.50 && p.x < -1.30 && p.z > 1.29 && p.z < 1.50));
  assert.ok(points.every((p) => p.y >= floor - .001 && p.y < floor + .035));
});

test('东北缺角洞穴口有石质洞口侧壁：暗面退后，四边洞口线脚凸出形成进深', () => {
  const mouth = meshNamed('c14-ne-corner-cave-mouth');
  const reveals = meshNamed('c14-ne-cave-mouth-reveals');
  const depth = Number(reveals.userData.caveMouthRevealDepth);
  assert.ok(depth > .012 && depth < .03, `洞口线脚进深 ${depth}`);
  const mouthBox = bounds(mouth);
  const revealBox = bounds(reveals);
  assert.ok(revealBox.min.x < mouthBox.min.x && revealBox.max.x > mouthBox.max.x, '左右侧壁包住洞口');
  assert.ok(revealBox.min.y < mouthBox.min.y && revealBox.max.y > mouthBox.max.y, '上下过梁包住洞口');
  assert.ok(revealBox.max.z - mouthBox.max.z > .01, '洞口线脚应凸出洞底暗面形成真实进深');
  // 中心射线先命中暗面而不是石壁：洞口仍然通透。
  const center = mouthBox.getCenter(new THREE.Vector3());
  const ray = new THREE.Raycaster(
    new THREE.Vector3(center.x, center.y, 4.2), new THREE.Vector3(0, 0, -1),
  );
  const firstMouth = ray.intersectObject(mouth, false)[0];
  const firstReveal = ray.intersectObject(reveals, false)[0];
  assert.ok(firstMouth, '洞口中心应看到暗面');
  assert.ok(!firstReveal || firstReveal.distance > firstMouth.distance, '洞口不能被线脚堵住');
});

test('外包石剥落后的四角棱线不齐：多道砌层缺角，但不是每层都齐平', () => {
  const points = faceStones().flatMap((mesh) => vertices(mesh));
  // 第 32 层以上不做低层顶点扰动；取每层顶面顶点的最东 x，与 Petrie 坡线比较。
  const setbacks: number[] = [];
  for (let row = 32; row < 96; row++) {
    const top = courseTop(row + 1) - .0008;
    const frontStrip = spanAt(courseTop(row), 0) - .03;
    let minX = Infinity;
    for (const p of points) {
      if (p.z < frontStrip || p.x > 0) continue;   // 北面最外一层石块（东棱）
      if (Math.abs(p.y - top) > .0015) continue;   // 该层石块的顶面
      if (p.x < minX) minX = p.x;
    }
    if (!Number.isFinite(minX)) continue;
    setbacks.push(minX + spanAt(courseTop(row), 1)); // 0 = 完整棱线；正值 = 缺去角石
  }
  const chipped = setbacks.filter((value) => value > .006).length;
  assert.ok(setbacks.length > 40, `北面东棱只采到 ${setbacks.length} 层`);
  assert.ok(chipped >= 8, `缺角层数 ${chipped} 太少，棱线仍过于齐整`);
  assert.ok(chipped < setbacks.length - 8, '不能所有层都缺角，原棱线仍应存在');
  assert.ok(setbacks.every((value) => value > -.004), '不得有石块伸出 Petrie 坡线');
  const worst = Math.max(...setbacks);
  assert.ok(worst > .012 && worst < .05, `缺角深度 ${worst.toFixed(3)} units (${(worst / UNIT).toFixed(2)} m)`);
  // 缺角不能把东北切口附近测得的 18 ft 缺角标高范围一起吃掉。
  const corner = points.filter((p) => p.x < -1.33 && p.z > 1.25);
  assert.ok(corner.some((p) => p.y > 2.15 && p.y < 2.27), '缺口下方转角仍保留');
  assert.ok(corner.some((p) => p.y > 2.46 && p.y < 2.5), '缺口上方转角仍保留');
});
