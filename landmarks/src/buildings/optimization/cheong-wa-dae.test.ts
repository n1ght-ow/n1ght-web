import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// 本轮（2026-12-30，v2 单栋重做）青瓦台本馆修正：
// - 主馆/两翼/门廊/连廊共 6 座八作顶（主、门廊、两翼 + 两段低连廊）
// - 两翼高陡屋顶与砖红菱格山墙，翼脊接近主脊
// - 六柱五间门廊、彩画斗拱梁枋与白底匾额
// - 抬高台地 + 中央大台阶 + 四段石栏 + 两翼侧梯；主馆层间长阳台石栏与退入下层柱廊
// 现实依据见本轮 local/cheong-wa-dae/spec.md 与 refs/。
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

function hits(root: THREE.Object3D, x: number, y: number, z = 6) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, -1));
  return ray.intersectObject(root, true).filter((hit) => (hit.object as THREE.Mesh).isMesh === true);
}

test('屋檐装饰完整：四座主屋顶四边连续瓦当并凸出檐板，连廊小屋面也带瓦当', () => {
  withModel((root) => {
    const roofs = [
      'c03-main-roof', 'c04-porch-roof', 'c06-sejong-wing-roof',
      'c06-chungmu-wing-roof', 'c07-sejong-connector-roof', 'c07-chungmu-connector-roof',
    ];
    for (const roof of roofs) {
      const shell = named(root, `${roof}-glazed-shell-and-tiles`);
      const ends = named(root, `${roof}-eave-tile-ends`);
      const shellBox = boxOf(shell);
      const endBox = boxOf(ends);
      assert.ok(endBox.max.x > shellBox.max.x, `${roof}: side tile ends proud of shell (east)`);
      assert.ok(endBox.min.x < shellBox.min.x, `${roof}: side tile ends proud of shell (west)`);
      assert.ok(endBox.max.z > shellBox.max.z, `${roof}: front tile ends proud of shell`);
      assert.ok(endBox.min.z < shellBox.min.z, `${roof}: rear tile ends proud of shell`);
      assert.ok(endBox.max.y < shellBox.max.y, `${roof}: tile ends stay at the eave, not the crest`);
      const pos = ends.geometry.attributes.position;
      let front = 0; let back = 0; let east = 0; let west = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const cx = (shellBox.min.x + shellBox.max.x) / 2;
        const cz = (shellBox.min.z + shellBox.max.z) / 2;
        if (z > cz + shellBox.getSize(new THREE.Vector3()).z * 0.42) front++;
        if (z < cz - shellBox.getSize(new THREE.Vector3()).z * 0.42) back++;
        if (x > cx + shellBox.getSize(new THREE.Vector3()).x * 0.42) east++;
        if (x < cx - shellBox.getSize(new THREE.Vector3()).x * 0.42) west++;
      }
      assert.ok(front > 200 && back > 200, `${roof}: front/rear runs ${front}/${back}`);
      assert.ok(east > 200 && west > 200, `${roof}: side runs ${east}/${west}`);
    }
  });
});

test('檩椽与斗拱：主馆/两翼四边补充素面斗拱，门廊只有彩画斗拱且拱下由圆柱承托', () => {
  withModel((root) => {
    for (const [part, shellName, cx] of [
      ['c08-main-eave-layered-brackets-and-rafter-heads', 'c03-main-roof-glazed-shell-and-tiles', 0],
      ['c06-sejong-wing-eave-brackets', 'c06-sejong-wing-roof-glazed-shell-and-tiles', 0],
      ['c08-porch-eave-layered-brackets-and-rafter-heads', 'c04-porch-roof-glazed-shell-and-tiles', 0],
    ] as const) {
      const brackets = named(root, part);
      const shellBox = boxOf(named(root, shellName));
      const box = boxOf(brackets);
      assert.ok(box.min.x < shellBox.min.x + 1.0 && box.max.x > shellBox.max.x - 1.0, `${part}: east/west runs`);
      assert.ok(box.min.z < shellBox.min.z + 1.0 && box.max.z > shellBox.max.z - 1.0, `${part}: front/back runs`);
      assert.ok(box.max.y < shellBox.max.y - 0.2, `${part}: brackets stay under the roof`);
      void cx;
    }
    const columns = named(root, 'c04-six-round-porch-columns');
    const brackets = boxOf(named(root, 'c08-porch-eave-layered-brackets-and-rafter-heads'));
    assert.ok(columns && brackets.min.y > boxOf(columns).max.y - 0.05, 'porch brackets sit on the column capitals/beam');
  });
});

test('南侧台地石栏：四段水平栏 + 两段斜栏杆对称、落地、中央通行带留空', () => {
  withModel((root) => {
    const balustrade = named(root, 'c01-terrace-and-stair-balustrade');
    const box = boxOf(balustrade);
    assert.equal(balustrade.userData.terraceRuns, 4);
    assert.equal(balustrade.userData.stairRuns, 2);
    assert.ok(balustrade.userData.balusterPostCount as number >= 20);
    assert.ok(balustrade.userData.balusterCount as number >= 100);
    assert.ok(box.min.y > 0.02, 'balustrade posts sit on the terrace coping/stairs');
    assert.ok(box.max.y > 0.65 && box.max.y < 0.75, 'balustrade rises above the terrace');
    assert.ok(Math.abs(box.min.x + box.max.x) < 0.01, 'left/right mirrored');
    assert.ok(box.min.z < 4.52 && box.max.z > 4.58, 'balustrade follows the retaining wall edge');
    const pos = balustrade.geometry.attributes.position;
    let inGap = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getX(i)) < 1.04) inGap++;
    }
    assert.equal(inGap, 0, '2.16-wide central approach stays clear');
    const joints = named(root, 'c01-stair-riser-joints');
    assert.ok(boxOf(joints).max.y < 0.42, 'stair riser joint lines stay on the steps');
  });
});

test('栏杆不是实心板：栏间可数出独立小柱；主馆阳台与台地石栏各自成件', () => {
  withModel((root) => {
    const terrace = named(root, 'c01-terrace-and-stair-balustrade');
    const pos = terrace.geometry.attributes.position;
    let thinBalusterVerts = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0.50 && y < 0.60 && z > 4.5 && z < 4.6) thinBalusterVerts++;
    }
    assert.ok(thinBalusterVerts > 400, `independent balusters across the terrace wall (${thinBalusterVerts})`);
    const balcony = named(root, 'c02-upper-balcony-balustrade');
    assert.ok(balcony.userData.balusterCount as number > 60);
    const slab = boxOf(named(root, 'c02-upper-balcony-slab'));
    const rail = boxOf(balcony);
    assert.ok(Math.abs(rail.min.y - (slab.max.y - 0.001)) < 0.02, 'balcony rail stands on its slab');
    assert.ok(rail.max.z > slab.max.z, 'front rail sits at the slab edge');
  });
});

test('下层柱廊与上层窗退深：先命中退入玻璃/格栅，门窗不是贴墙贴片', () => {
  withModel((root) => {
    const pitch = 4.84 / 10;
    const bayX = -2.42 + pitch * 1.5;
    const upper = hits(root, bayX, 1.075);
    assert.ok(upper.length > 0);
    assert.ok(upper[0].object.name.startsWith(PREFIX + 'c09-main-window-'),
      `upper bay first hit ${upper[0].object.name}`);
    assert.ok(upper[0].point.z < 1.40, 'upper glazing recessed behind the granite wall face');
    const lower = hits(root, bayX, 0.66);
    assert.ok(lower.length > 0);
    assert.ok(lower[0].object.name.startsWith(PREFIX + 'c09-main-window-'),
      `lower bay first hit ${lower[0].object.name}`);
    assert.ok(lower[0].point.z < 1.30, 'lower glazing recessed behind the loggia piers');
    const pierHit = hits(root, -2.42 + 0, 0.66).find((hit) =>
      hit.object.name === PREFIX + 'c02-lower-loggia-piers');
    assert.ok(pierHit, 'front loggia pier catches rays on the bay boundary');
    assert.ok(pierHit.point.z > lower[0].point.z + 0.3, 'piers stand significantly proud of the glass');
    const wingX = -4.82 - 1.09 + (0.5 / 4) * 2.18 - 0.15;
    const wing = hits(root, wingX, 0.74);
    assert.ok(wing.length > 0);
    assert.ok(wing[0].object.name.startsWith(PREFIX + 'c06-sejong-wing-window-'),
      `wing bay first hit ${wing[0].object.name}`);
    assert.ok(wing[0].point.z < 2.09, 'wing glazing recessed behind its pier face');
  });
});

test('瓦垄顺坡平行：正坡瓦行等 X、戗脊坡瓦行等 Z，不再向坡顶收拢成扇形', () => {
  withModel((root) => {
    for (const roof of ['c03-main-roof', 'c06-sejong-wing-roof', 'c04-porch-roof']) {
      const shell = named(root, roof + '-glazed-shell-and-tiles');
      assert.equal(shell.userData.ribLayout, 'parallel-x-and-z');
      assert.ok(shell.userData.parallelXRows as number > 40, `${roof}: parallel N-S rows`);
      assert.ok(shell.userData.parallelZRows as number > 8, `${roof}: parallel hip rows`);
      const ribMesh = named(root, roof + '-glazed-tile-ribs');
      assert.equal(ribMesh.userData.ribLayout, 'parallel-x-and-z');
      assert.ok(ribMesh.geometry.attributes.position.count > 5000, `${roof}: dense rib geometry`);
      assert.ok(((ribMesh.material as THREE.MeshStandardMaterial).roughness) > 0.5, 'ribs use a satin, less reflective glaze');
    }
  });
});

test('檐底由随檐弯曲的望板封闭：从檐下仰射先命中望板，不露瓦面', () => {
  withModel((root) => {
    for (const [roof, x, z, y] of [
      ['c03-main-roof', 2.0, 1.62, 1.15],
      ['c03-main-roof', -0.6, -1.85, 1.15],
      ['c06-sejong-wing-roof', -4.4, 2.12, 1.05],
    ] as const) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
      const hits = ray.intersectObject(root, true).filter((h) => (h.object as THREE.Mesh).isMesh);
      assert.ok(hits.length > 0, roof + ': upward ray hit');
      assert.ok(!hits[0].object.name.endsWith('-glazed-shell-and-tiles'),
        `${roof}: first upward hit is ${hits[0].object.name}, tile underside exposed`);
      assert.ok(hits[0].object.name.includes('-soffit-') || hits[0].object.name.includes('-rafter'),
        `${roof}: ceiling/rafter hit, got ${hits[0].object.name}`);
    }
  });
});
