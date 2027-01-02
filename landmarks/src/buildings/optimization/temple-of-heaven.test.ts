import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

const TAU = Math.PI * 2;
const UNIT = 10.36 / 90.3;
// 坛顶 5.2 m → 殿内地面垫层 .046 → 门窗下槛基准 stageY = floor + .036。
const STAGE_Y = 5.2 * UNIT + .046 + .036;
type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`temple-of-heaven:${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function radialHit(origin: THREE.Vector3, centreY: number): { origin: THREE.Vector3; dir: THREE.Vector3 } {
  const target = new THREE.Vector3(0, centreY, 0);
  return { origin, dir: target.sub(origin).normalize() };
}

test('三层檐下补齐与既有 96/72/60 根椽一一对应的圆椽头，位于檐板下沿并朝外', () => {
  withModel((model) => {
    const ray = new THREE.Raycaster();
    for (let tier = 1; tier <= 3; tier++) {
      const shell = named(model, `c09-roof-shell-${tier}`);
      const rafters = named(model, `c10-painted-soffit-rafters-${tier}`);
      const count = rafters.userData.rafterCount as number;
      assert.equal(rafters.userData.rafterHeadCount, count, '椽头数量应与椽数一一对应');
      const eaveY = shell.userData.eaveY as number;
      const eaveR = shell.userData.eaveRadius as number;
      const y = eaveY - .072;
      for (let j = 0; j < count; j++) {
        const a = (j + .5) * TAU / count;
        const origin = new THREE.Vector3(
          (eaveR + .45) * Math.sin(a), y, (eaveR + .45) * Math.cos(a),
        );
        const { dir } = radialHit(origin, y);
        ray.set(origin, dir);
        // 只与椽 batch 与屋面壳比较：首个命中应在圆椽头端面命中同批 mesh。
        const hit = ray.intersectObjects([rafters, shell], false)[0];
        assert.ok(hit, `第 ${tier} 层第 ${j} 根椽应能命中`);
        assert.ok(hit.object === rafters, `第 ${tier} 层第 ${j} 根椽头应遮挡后方的檐底`);
        const hr = Math.hypot(hit.point.x, hit.point.z);
        assert.ok(hr > eaveR - .065 && hr < eaveR - .02,
          `第 ${tier} 层椽头端面半径 ${hr.toFixed(3)} 应贴着檐口内侧`);
        assert.ok(Math.abs(hit.point.y - (eaveY - .072)) < .011,
          '椽头应落在檐板下沿的同一水平带上，不是浮在上方');
      }
    }
  });
});

test('下层坛台（三成）每处出陛十级，上两层各九级：按实体踏步几何顶面层数核对', () => {
  withModel((model) => {
    // side 2（东面）为单跑，每层 9 或 10 个踏步块；顶点 Y 层数 = 级数 + 1。
    const levels = (tier: number) => {
      const mesh = named(model, `c03-treads-${tier}-2`);
      assert.equal(mesh.userData.treads, [10, 9, 9][tier - 1]);
      const position = mesh.geometry.getAttribute('position');
      const ys = new Set<number>();
      for (let i = 0; i < position.count; i++) {
        ys.add(Math.round(position.getY(i) * 1e4));
      }
      return { ys: [...ys].sort((a, b) => a - b), count: mesh.userData.treads as number };
    };
    const lower = levels(1);
    assert.equal(lower.ys.length, 10 + 1, '下层第十级：底面 + 10 个踏面 = 11 个 Y 层');
    for (const tier of [2, 3]) {
      const upper = levels(tier);
      assert.equal(upper.ys.length, 9 + 1, `第 ${tier} 层九级：底面 + 9 个踏面 = 10 个 Y 层`);
    }
    // 级数变化后，多级仍须在同一斜率带内抵达上层坛面：顶面高程差一致。
    const tierHeight = (lower.ys[lower.ys.length - 1] - lower.ys[0]) / 1e4;
    const upperHeight = (levels(2).ys.at(-1)! - levels(2).ys[0]) / 1e4;
    assert.ok(Math.abs(tierHeight - upperHeight) < .002, '下层十级不应改变坛层等高');
  });
});

test('隔扇/槛窗每扇棂心外缘补出贴金线，覆盖全部 12 开间可从外侧看到', () => {
  withModel((model) => {
    const fittings = named(model, 'c08-door-fittings');
    const frames = named(model, 'c08-door-frames-and-threshold');
    const leaves = named(model, 'c08-leaf-and-sill-panels');
    assert.equal((fittings.material as THREE.MeshStandardMaterial).metalness > .2, true);
    const ray = new THREE.Raycaster();
    const bayWidth = leaves.userData.bayWidth as number;
    const wallZ = leaves.userData.wallZ as number;
    const leaf = bayWidth / 4;
    for (const bay of [0, 3, 7, 10]) {
      const a = bay * TAU / 12;
      const doorBay = bay === 0 || bay === 1 || bay === 11;
      const mainY = (doorBay ? leaves.userData.doorMainPaneY : leaves.userData.windowMainPaneY) as number;
      const mainBottomY = STAGE_Y + (doorBay ? .074 : .124);
      const transomY = leaves.userData.transomPaneY as number;
      for (const j of [0, 3]) {
        const x = (j - 1.5) * leaf;
        // 每扇下排主窗与上排横披窗的竖边、下枋均有连续金线。
        const stileX = j === 0 ? x + leaf * .43 : x - leaf * .43;
        for (const [xLocal, y] of [
          [stileX, mainY],
          [x, mainBottomY],
          [stileX, transomY],
        ] as const) {
          const p = new THREE.Vector3(xLocal, y, wallZ + .028)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          const origin = new THREE.Vector3(p.x * 1.7, y, p.z * 1.7);
          ray.set(origin, radialHit(origin, y).dir);
          const hit = ray.intersectObjects([fittings, frames], false)[0];
          assert.ok(hit, `开间 ${bay} 第 ${j} 扇的贴金线应可命中`);
          assert.ok(hit.object === fittings, '外框红梃前面的贴金线应首先命中');
          assert.ok(Math.abs(hit.point.y - y) < .012, '贴金线应沿下排窗与横披窗连续');
        }
      }
    }
    // 贴金线只并入既有 goldPaint batch：没有新增 mesh，也不改红框和棂格。
    let meshCount = 0;
    model.root.traverse((object) => { if ((object as THREE.Mesh).isMesh) meshCount++; });
    assert.ok(meshCount <= 160, `mesh 上限 160，实际 ${meshCount}`);
  });
});

test('红檐板并入各层木构 batch 并随本层拆解，不再与金回纹错层分离', () => {
  withModel((model) => {
    assert.equal(model.root.getObjectByName('temple-of-heaven:c10-eave-red-fascia'), undefined,
      '三层共用 lift=.85 的红檐板合并 mesh 应已移除');
    const byName = new Map(model.explodables
      .filter((entry) => entry.object instanceof THREE.Mesh)
      .map((entry) => [entry.object.name, entry]));
    for (let tier = 1; tier <= 3; tier++) {
      const beams = named(model, `c07-timber-ring-beams-${tier}`);
      const gilt = named(model, `c10-eave-gilt-fascia-${tier}`);
      // 红檐板几何确实已并入木构 batch：其包围盒达到该层檐口外缘高度。
      const shell = named(model, `c09-roof-shell-${tier}`);
      const beamBox = new THREE.Box3().setFromObject(beams);
      assert.ok(beamBox.max.y > (shell.userData.eaveY as number) - .03,
        '第 ' + tier + ' 层木构 batch 应包含檐口高度的红板环');
      const a = byName.get(beams.name);
      const b = byName.get(gilt.name);
      assert.ok(a && b, '两件檐口构件应可拆解');
      assert.ok(Math.abs(a!.explodeVec.y - b!.explodeVec.y) < 1e-6,
        '红檐板与金回纹应使用同一层拆解高度');
      assert.ok(Math.abs(a!.explodeVec.y - (0.59 + 0.44 * (tier - 1))) < 1e-6);
    }
  });
});
