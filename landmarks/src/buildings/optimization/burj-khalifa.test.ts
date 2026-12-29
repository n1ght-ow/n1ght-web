import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 哈利法塔（burj-khalifa）本轮专项回归：
 * - 上部九级退台（约 530–734 m）改为单一叶瓣“脊”平面：每级只有一个叶瓣、
 *   叶瓣轴一致（不再每 60° 扭转成三翼），且逐级收小；
 * - 最后一级叶瓣顶与 2.48 m 桅杆之间新增三级阶梯式塔冠鼓座与深色接缝；
 * - 三处入口在雨棚内新增石门套（2 立墩 + 过梁）、暗色门厅背板，
 *   玻璃门—门厅—裙房墙有可测的进深关系。
 * 所有断言都读真实构建后的 THREE 几何（包围盒 / 顶点 / 射线），不复制源码常量。
 */

const PREFIX = 'burj-khalifa:';

type Box = { min: THREE.Vector3; max: THREE.Vector3; center: THREE.Vector3 };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('burj-khalifa');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `missing ${PREFIX}${suffix}`);
  return object;
}

function positions(mesh: THREE.Mesh): THREE.BufferAttribute {
  return mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
}

function boxes(mesh: THREE.Mesh): Box[] {
  const p = positions(mesh);
  assert.equal(p.count % 24, 0, `${mesh.name} is not a pure box batch`);
  const result: Box[] = [];
  for (let start = 0; start < p.count; start += 24) {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = start; i < start + 24; i++) {
      min.x = Math.min(min.x, p.getX(i)); min.y = Math.min(min.y, p.getY(i)); min.z = Math.min(min.z, p.getZ(i));
      max.x = Math.max(max.x, p.getX(i)); max.y = Math.max(max.y, p.getY(i)); max.z = Math.max(max.z, p.getZ(i));
    }
    result.push({ min, max, center: min.clone().add(max).multiplyScalar(.5) });
  }
  return result;
}

const degOf = (x: number, z: number) => ((Math.atan2(x, z) * 180 / Math.PI) % 360 + 360) % 360;
const circularDelta = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Azimuth histogram (10° bins) of the maximum radius, with the number of
 * separate lobes and the azimuth of the farthest vertex. */
function lobeSignature(mesh: THREE.Mesh) {
  const p = positions(mesh);
  const hist = new Array<number>(36).fill(0);
  let maxRadius = 0;
  let axis = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r > maxRadius) { maxRadius = r; axis = degOf(x, z); }
    const bin = Math.floor(degOf(x, z) / 10) % 36;
    hist[bin] = Math.max(hist[bin], r);
  }
  const above = hist.map(r => r > maxRadius * .82);
  let lobes = 0;
  for (let i = 0; i < 36; i++) if (above[i] && !above[(i + 35) % 36]) lobes++;
  return { lobes, axis, maxRadius };
}

test('上部九级退台收成同轴单一叶瓣脊，不再以 60° 扭转的三翼假退台', () => {
  withModel((model) => {
    // 最后三组叶瓣 skin：cluster 6 = 18–20，7 = 21–23，8 = 24–26。
    const leafIds = ['c03-terraces-19-backing', 'c03-terraces-22-backing', 'c03-terraces-25-backing'];
    const leaf = leafIds.map((id) => lobeSignature(part(model, id)));
    for (const [i, signature] of leaf.entries()) {
      assert.equal(signature.lobes, 1, `leaf cluster ${i} must have one rounded lobe, got ${signature.lobes}`);
    }
    // 三组叶瓣同轴；轴线继承最后一个三翼级（cluster 5 顶部）最长的翼。
    const lastThreeWing = part(model, 'c03-terraces-16-backing');
    assert.equal(lobeSignature(lastThreeWing).lobes, 3, 'cluster 5 below the change is still the Y-shaped three-wing plan');
    const topRing = positions(lastThreeWing);
    const topY = new THREE.Box3().setFromObject(lastThreeWing).max.y;
    let topRadius = 0;
    let topAxis = 0;
    for (let i = 0; i < topRing.count; i++) {
      if (topRing.getY(i) < topY - .001) continue;
      const radius = Math.hypot(topRing.getX(i), topRing.getZ(i));
      if (radius > topRadius) { topRadius = radius; topAxis = degOf(topRing.getX(i), topRing.getZ(i)); }
    }
    for (const signature of leaf) {
      assert.ok(circularDelta(signature.axis, topAxis) < 4,
        `spine axis ${signature.axis.toFixed(1)}° must continue the long arm ${topAxis.toFixed(1)}°`);
    }
    // 逐组收小：最远半径与包围盒宽度都单调收进。
    for (let i = 1; i < leaf.length; i++) {
      assert.ok(leaf[i].maxRadius < leaf[i - 1].maxRadius - .005, 'upper leaf clusters must shrink');
    }
    let previousWidth = Infinity;
    for (const id of leafIds) {
      const box = new THREE.Box3().setFromObject(part(model, id));
      const width = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      assert.ok(width < previousWidth - .01, `leaf cluster width ${width.toFixed(3)} must step in`);
      previousWidth = width;
    }
  });
});

test('塔冠至塔尖有三级阶梯鼓座：由最后叶瓣顶收向桅杆，并带深色接缝', () => {
  withModel((model) => {
    const topBacking = new THREE.Box3().setFromObject(part(model, 'c03-terraces-25-backing'));
    const pedestal = part(model, 'c08-spire-crown-stepped-pedestal');
    const p = positions(pedestal);
    const box = new THREE.Box3().setFromObject(pedestal);
    assert.ok(Math.abs(box.min.y - topBacking.max.y) < .002, 'pedestal sits on the last leaf-tier roof');
    // 取每个水平环的最大半径，验证由宽鼓座逐步收到桅杆。
    const levels = new Map<number, number>();
    for (let i = 0; i < p.count; i++) {
      const key = +p.getY(i).toFixed(4);
      levels.set(key, Math.max(levels.get(key) ?? 0, Math.hypot(p.getX(i), p.getZ(i))));
    }
    const rings = [...levels.entries()].sort((a, b) => a[0] - b[0]);
    assert.equal(rings.length, 4, 'three stepped drums create four horizontal ring levels');
    for (let i = 1; i < rings.length; i++) {
      assert.ok(rings[i][1] < rings[i - 1][1] - .002, 'every crown drum steps inward');
    }
    const spire = positions(part(model, 'c08-installed-pinnacle-and-collars'));
    let mastRadius = 0;
    for (let i = 0; i < spire.count; i++) {
      if (spire.getY(i) < 7.34) mastRadius = Math.max(mastRadius, Math.hypot(spire.getX(i), spire.getZ(i)));
    }
    assert.ok(rings[0][1] > mastRadius * 1.8, 'crown foot is much wider than the 2.1 m steel mast');
    assert.ok(rings[rings.length - 1][1] > mastRadius * 1.15, 'top drum still shoulders the mast');
    const joints = part(model, 'c08-spire-crown-pedestal-joints');
    assert.equal(pedestal.material, part(model, 'c08-installed-pinnacle-and-collars').material,
      'crown pedestal shares the pinnacle steel');
    assert.equal(joints.material, part(model, 'c08-spire-cladding-joint-bands').material,
      'crown joints share the dark cladding joint material');
    const jb = new THREE.Box3().setFromObject(joints);
    assert.ok(jb.min.y > box.min.y && jb.max.y < box.max.y, 'dark joint rings sit inside the pedestal height');
  });
});

test('三处入口雨棚内新增石门套与暗门厅，门玻璃—背板—裙房墙有真实进深', () => {
  withModel((model) => {
    const surround = boxes(part(model, 'c07-entry-portal-stone-surrounds'));
    assert.equal(surround.length, 9, '3 entries × (2 stone piers + 1 lintel)');
    const piers = surround.filter((b) => b.max.y - b.min.y > .03);
    const lintels = surround.filter((b) => b.max.y - b.min.y <= .03);
    assert.equal(piers.length, 6);
    assert.equal(lintels.length, 3);
    const recesses = boxes(part(model, 'c07-entry-portal-recesses'));
    assert.equal(recesses.length, 3, 'one dark lobby plane behind each set of doors');
    const doors = boxes(part(model, 'c07-entry-deep-glass'));
    assert.equal(doors.length, 21, '7 glazed door leaves per entry');

    const doorMesh = part(model, 'c07-entry-deep-glass');
    const recessMesh = part(model, 'c07-entry-portal-recesses');
    const wallMesh = part(model, 'c07-direct-podium-backing');
    const raycaster = new THREE.Raycaster();
    for (const recess of recesses) {
      const azimuth = degOf(recess.center.x, recess.center.z);
      const azimuthRad = Math.atan2(recess.center.x, recess.center.z);
      const radiusOf = (b: Box) => Math.hypot(b.center.x, b.center.z);
      const lateralOf = (b: Box) => Math.abs(b.center.x * Math.cos(azimuthRad) - b.center.z * Math.sin(azimuthRad));
      const angleOf = (b: Box) => degOf(b.center.x, b.center.z);
      const near = (b: Box, limit: number) => circularDelta(angleOf(b), azimuth) < limit;
      const groupDoors = doors.filter((d) => near(d, 25));
      const groupPiers = piers.filter((b) => near(b, 35));
      assert.equal(groupDoors.length, 7, `entry ${azimuth.toFixed(0)}° must keep its seven door leaves`);
      assert.equal(groupPiers.length, 2, `entry ${azimuth.toFixed(0)}° must be flanked by two stone piers`);
      const doorMeanRadius = groupDoors.reduce((sum, d) => sum + radiusOf(d), 0) / 7;
      const recessRadius = radiusOf(recess);
      assert.ok(doorMeanRadius - recessRadius > .003, 'the dark lobby plane sits behind the glass doors');
      assert.ok(doorMeanRadius - recessRadius < .02, 'the lobby plane is a shallow recess, not a distant wall');
      for (const pier of groupPiers) {
        assert.ok(pier.min.y <= doorMeanRadiusVisibleDoor(groupDoors) + .01, 'piers rise from the door sill');
        assert.ok(pier.max.y >= Math.max(...groupDoors.map((d) => d.max.y)) - .001, 'piers carry the lintel above the doors');
        assert.ok(lateralOf(pier) > Math.max(...groupDoors.map(lateralOf)) + .005,
          'stone piers slide outside the door row and frame the opening');
        assert.ok(lintels.some((l) => near(l, 25) && l.min.y > Math.max(...groupDoors.map((d) => d.max.y))),
          'a stone lintel closes the portal head above the glazed doors');
      }
      // 水平射线：先命中门玻璃，再命中暗门厅，最后才是裙房玻璃墙。
      const origin = new THREE.Vector3(Math.sin(azimuthRad) * 1.4, recess.center.y, Math.cos(azimuthRad) * 1.4);
      const inward = new THREE.Vector3(-Math.sin(azimuthRad), 0, -Math.cos(azimuthRad));
      raycaster.set(origin, inward);
      const hits = raycaster.intersectObjects([doorMesh, recessMesh, wallMesh], false);
      assert.ok(hits.length >= 3, `entry ${azimuth.toFixed(0)}° ray must pass through door, lobby plane and podium wall`);
      assert.ok(hits[0].object === doorMesh, 'the glazed door is the first surface reached');
      const firstRecess = hits.find((h) => h.object === recessMesh);
      const firstWall = hits.find((h) => h.object === wallMesh);
      assert.ok(firstRecess && firstWall, 'ray must reach both the lobby plane and the podium wall behind it');
      const radius = (v: THREE.Vector3) => Math.hypot(v.x, v.z);
      assert.ok(radius(hits[0].point) - radius(firstRecess!.point) > .003, 'door glass to lobby plane is a measurable setback');
      assert.ok(radius(firstRecess!.point) - radius(firstWall!.point) > .01, 'the portal still stands proud of the podium skin');
    }
  });
});

/** Lowest door sill inside a group: the box minimum y, not the radius helper. */
function doorMeanRadiusVisibleDoor(groupDoors: Box[]): number {
  return Math.min(...groupDoors.map((d) => d.min.y));
}
