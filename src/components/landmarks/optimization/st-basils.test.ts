import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function part(model: Built, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(`st-basils:${suffix}`);
  assert.ok(object instanceof THREE.Mesh, `st-basils:${suffix} 应为已合并的 mesh`);
  return object;
}

function boxOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function materialOf(mesh: THREE.Mesh) {
  return mesh.material as THREE.MeshStandardMaterial;
}

function luminance(mesh: THREE.Mesh) {
  const c = materialOf(mesh).color;
  return .2126 * c.r + .7152 * c.g + .0722 * c.b;
}

function sectorOf(dx: number, dz: number) {
  return Math.floor(((Math.atan2(dx, dz) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
}

test('东南钟楼帐篷顶补回白菱格、八金肋与檐口白科科什尼克圈', (t) => {
  const model = buildArchitectureModel('st-basils');
  t.after(() => model.dispose());
  model.root.updateWorldMatrix(true, true);
  const white = part(model, 'c10-coloured-lucarnes');
  assert.equal(white.userData.latticeCount, 144, '八面六行三列白菱格');
  assert.equal(white.userData.kokoshnikCount, 8, '檐口八枚科科什尼克');
  assert.ok(luminance(white) > .6, '菱格与科科什尼克是白灰泥/白石');
  assert.ok(materialOf(white).metalness < .2, '白饰不是金属');

  const pos = white.geometry.getAttribute('position');
  const cx = 2.43;
  const cz = 1.76;
  // 三排老虎窗以上只剩新加的菱格：每条边的八面都应读到浅色菱格顶点。
  const latticeSectors = new Set<number>();
  let latticeVerts = 0;
  const footSectors = new Set<number>();
  let footVerts = 0;
  for (let i = 0; i < pos.count; i++) {
    const dx = pos.getX(i) - cx;
    const dz = pos.getZ(i) - cz;
    const y = pos.getY(i);
    const r = Math.hypot(dx, dz);
    if (y > 3.0 && y < 3.22 && r > .05 && r < .35) {
      latticeVerts++;
      latticeSectors.add(sectorOf(dx, dz));
    }
    // 檐口饰圈在钟层拱顶之上、帐篷脚外沿（2.13–2.30）。
    if (y > 2.13 && y < 2.30 && r > .45 && r < .57) {
      footVerts++;
      footSectors.add(sectorOf(dx, dz));
    }
  }
  assert.ok(latticeVerts > 600, `帐篷上段菱格顶点 ${latticeVerts}`);
  assert.equal(latticeSectors.size, 8, '八个面都有白菱格');
  assert.ok(footVerts > 150, `檐口科科什尼克顶点 ${footVerts}`);
  assert.equal(footSectors.size, 8, '檐口八面都有科科什尼克');

  const gilt = part(model, 'c10-belfry-gilded-tent-ribs');
  assert.equal(gilt.userData.ribCount, 8);
  assert.ok(materialOf(gilt).metalness > .6, '金肋应为镀金金属');
  assert.ok(materialOf(gilt).color.r > materialOf(gilt).color.b, '金肋呈金色');
  const goldBox = boxOf(gilt);
  const tentBox = boxOf(part(model, 'c10-belfry-tent-and-flashings'));
  assert.ok(goldBox.min.y > 2.19 && goldBox.max.y < 3.395, '金肋落在帐篷面上');
  assert.ok(goldBox.max.y < tentBox.max.y, '不越过洋葱顶');
  const gp = gilt.geometry.getAttribute('position');
  const goldSectors = new Set<number>();
  for (let i = 0; i < gp.count; i++) {
    goldSectors.add(sectorOf(gp.getX(i) - cx, gp.getZ(i) - cz));
  }
  assert.equal(goldSectors.size, 8, '八条金肋绕满帐篷八角');
});

test('红场正面两座西楼梯门廊改为双拱券，北门廊仍保持单拱', (t) => {
  const model = buildArchitectureModel('st-basils');
  t.after(() => model.dispose());
  model.root.updateWorldMatrix(true, true);
  const ray = new THREE.Raycaster();
  const hits = (mesh: THREE.Mesh, x: number, y: number, z: number, dz: number) => {
    ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, dz).normalize());
    return ray.intersectObject(mesh, false).length;
  };
  for (const [name, x, dz] of [
    ['c09-porch-0-open-arches', -1.75, 1],
    ['c09-porch-1-open-arches', -1.76, -1],
  ] as const) {
    const west = part(model, name);
    const front = -Math.sign(dz) * 6;
    assert.ok(hits(west, x, .65, front, dz) > 0, `${name}: 拱心之间应有石质中柱/坠饰`);
    // 两个小拱各宽 0.217，中心在 ±0.116；这两束视线必须穿过券洞。
    assert.equal(hits(west, x + .116, .65, front, dz), 0, `${name}: +x 小拱应透空`);
    assert.equal(hits(west, x - .116, .65, front, dz), 0, `${name}: -x 小拱应透空`);
  }
  const north = part(model, 'c09-porch-2-open-arches');
  assert.equal(hits(north, 1.52, .65, -6, 1), 0, '北门廊仍是居中的单拱');
  assert.ok(hits(north, 1.52 + .3, .65, -6, 1) > 0, '北门廊单拱外侧有砖框');
});

test('外廊绿屋顶改为自外檐向上收进的阶梯坡顶，不再是平板', (t) => {
  const model = buildArchitectureModel('st-basils');
  t.after(() => model.dispose());
  const roof = part(model, 'c08-green-gallery-roof');
  const pos = roof.geometry.getAttribute('position');
  const spans = new Map<string, { minX: number; maxX: number; minZ: number; maxZ: number }>();
  for (let i = 0; i < pos.count; i++) {
    const key = pos.getY(i).toFixed(3);
    const span = spans.get(key) ?? {
      minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity,
    };
    span.minX = Math.min(span.minX, pos.getX(i));
    span.maxX = Math.max(span.maxX, pos.getX(i));
    span.minZ = Math.min(span.minZ, pos.getZ(i));
    span.maxZ = Math.max(span.maxZ, pos.getZ(i));
    spans.set(key, span);
  }
  assert.ok(spans.size >= 8, `阶梯坡顶应有连续高度层，实得 ${spans.size}`);
  const layers = [...spans.entries()].map(([y, s]) => ({
    y: Number(y), area: (s.maxX - s.minX) * (s.maxZ - s.minZ),
  })).sort((a, b) => a.y - b.y);
  const areas = [...new Set(layers.map((l) => l.area.toFixed(3)))].map(Number).sort((a, b) => a - b);
  assert.ok(areas.length >= 5, `坡顶应有至少五道收进的踏层，实得 ${areas.length}`);
  const lowest = layers[0];
  const highest = layers[layers.length - 1];
  assert.ok(lowest.area > highest.area + .5, '外檐层面比顶部层面大，屋顶向上收进');
  assert.ok(highest.area <= areas[0] + .001, '最高层即收进最小的内圈');
  const topByArea = new Map<number, number>();
  for (const layer of layers) {
    const area = Number(layer.area.toFixed(3));
    topByArea.set(area, Math.max(topByArea.get(area) ?? -Infinity, layer.y));
  }
  const ascending = [...topByArea.entries()].sort((a, b) => a[0] - b[0]);
  assert.ok(ascending.every((entry, i) => i === 0 || entry[1] < ascending[i - 1][1]),
    '层面面积越小，其层顶越高：坡顶确实自檐口向内收进');
  assert.ok(highest.y > 1.45, '内圈高口高于原平板顶');
});

test('腾位合批后仍保留中央下四道科科什尼克、绿砖嵌片与原有元数据', (t) => {
  const model = buildArchitectureModel('st-basils');
  t.after(() => model.dispose());
  const kok = part(model, 'c02-tiered-tent-kokoshnik-rows');
  assert.equal(kok.userData.rowCount, 6);
  const kbox = boxOf(kok);
  assert.ok(kbox.min.y < 2.4, `合并进下四道科科什尼克（最低 ${kbox.min.y.toFixed(2)}）`);
  assert.ok(kbox.max.y > 5.4, '仍保留六道帐篷科科什尼克');
  const green = part(model, 'c02-crown-neck-green-corners');
  const gbox = boxOf(green);
  assert.ok(gbox.min.y < 2.4 && gbox.max.y > 5.4, '绿色嵌片与帐篷砖带合批后仍覆盖上下');
  assert.equal(part(model, 'c02-crown-neck-arcade').userData.archCount, 8);
  assert.ok(part(model, 'c03-c04-chapel-cornice-bands'), '八堂檐带与鼓肋合并为一个面板批次');
  let meshCount = 0;
  model.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshCount++;
  });
  assert.ok(meshCount <= 160, `本轮合批后 mesh ${meshCount} 仍须在 160 以内`);
});

test('三座门廊的五座帐篷顶都有白脊肋、金顶刹与檐口金饰', (t) => {
  const model = buildArchitectureModel('st-basils');
  t.after(() => model.dispose());
  model.root.updateWorldMatrix(true, true);
  const ribs = part(model, 'c09-porch-tent-ribs');
  const gilt = part(model, 'c09-porch-gilded-eaves-and-finials');
  assert.equal(ribs.userData.tentCount, 5);
  assert.equal(gilt.userData.finialCount, 5);
  assert.ok(luminance(ribs) > .6 && materialOf(ribs).metalness < .2, '白脊肋是白灰泥');
  assert.ok(materialOf(gilt).metalness > .6, '顶刹与檐饰是镀金');
  const ribPos = ribs.geometry.getAttribute('position');
  const goldPos = gilt.geometry.getAttribute('position');

  let apexCount = 0;
  for (let i = 0; i < 3; i++) {
    const roof = part(model, `c09-porch-${i}-tent-roofs`);
    const pos = roof.geometry.getAttribute('position');
    const ys = [...new Set(Array.from({ length: pos.count }, (_, k) => pos.getY(k).toFixed(3)))]
      .map(Number).sort((a, b) => b - a);
    const topYs = i === 2 ? ys.slice(0, 1) : ys.slice(0, 2);
    for (const top of topYs) {
      let x = 0;
      let z = 0;
      let n = 0;
      for (let k = 0; k < pos.count; k++) {
        if (Math.abs(pos.getY(k) - top) < .0007) {
          x += pos.getX(k);
          z += pos.getZ(k);
          n++;
        }
      }
      x /= n;
      z /= n;
      apexCount++;
      let nearRib = false;
      for (let k = 0; k < ribPos.count; k++) {
        if (Math.hypot(ribPos.getX(k) - x, ribPos.getZ(k) - z) < .028
          && ribPos.getY(k) > top - .04) {
          nearRib = true;
          break;
        }
      }
      assert.ok(nearRib, `门廊 ${i} 的帐篷顶 ${top.toFixed(2)} 应有脊肋收在顶心`);
      let finialAbove = false;
      for (let k = 0; k < goldPos.count; k++) {
        if (Math.hypot(goldPos.getX(k) - x, goldPos.getZ(k) - z) < .06
          && goldPos.getY(k) > top + .04) {
          finialAbove = true;
          break;
        }
      }
      assert.ok(finialAbove, `门廊 ${i} 的帐篷顶 ${top.toFixed(2)} 应立金顶刹`);
    }
  }
  assert.equal(apexCount, 5, '西侧两座各两顶，北侧一座一门廊单顶');
});
