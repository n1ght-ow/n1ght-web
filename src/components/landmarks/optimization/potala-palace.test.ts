import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Model = ReturnType<typeof buildArchitectureModel>;
type FaceGrid = { block: string; face: number; columns: number; rowCenters: number[] };

const withPotala = (run: (model: Model) => void) => {
  const model = buildArchitectureModel('potala-palace');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
};

const lookup = (model: Model, name: string) => {
  const object = model.root.getObjectByName('potala-palace:' + name);
  assert.ok(object instanceof THREE.Mesh, `缺少网格 potala-palace:${name}`);
  return object as THREE.Mesh;
};

const bounds = (mesh: THREE.Mesh) => new THREE.Box3().setFromObject(mesh);

// Every timber casing is one frameWithHole extrusion of 96 vertices. Split the
// merged buffer into frames and measure the real world-space bounding boxes.
const casingAspect = (mesh: THREE.Mesh) => {
  const count = mesh.userData.windowCount as number;
  const positions = mesh.geometry.getAttribute('position');
  const size = positions.count / count;
  assert.ok(Number.isInteger(size), '窗套应是等顶点数的挤出件');
  const ratios: number[] = [];
  for (let i = 0; i < count; i++) {
    const box = new THREE.Box3();
    for (let j = 0; j < size; j++) {
      box.expandByPoint(new THREE.Vector3().fromBufferAttribute(positions, i * size + j));
    }
    const h = box.max.y - box.min.y;
    // The frame is rotated to face ±X or ±Z; the horizontal width is the
    // larger of the two horizontal extents, the other is extrusion depth.
    const w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    ratios.push(h / w);
  }
  ratios.sort((a, b) => a - b);
  return ratios;
};

test('上段黑窗套改为窄高藏式比例，白宫与红宫都不再是矮方框', () => {
  withPotala((model) => {
    const white = casingAspect(lookup(model, 'c07-white-timber-casings'));
    const red = casingAspect(lookup(model, 'c07-red-timber-casings'));
    const median = (values: number[]) => values[Math.floor(values.length / 2)];
    assert.ok(median(white) > 1.18, `白宫窗套中位高宽比 ${median(white).toFixed(2)}，应高于 1.18`);
    assert.ok(white.filter((ratio) => ratio > 1).length / white.length > .7,
      '多数白宫窗套应高于宽');
    assert.ok(median(red) > 1.5, `红宫窗套中位高宽比 ${median(red).toFixed(2)}，应高于 1.5`);
    // The window count contract from the fidelity round is preserved.
    assert.equal(lookup(model, 'c07-white-timber-casings').userData.windowCount, 958);
    assert.ok((lookup(model, 'c07-red-timber-casings').userData.windowCount as number) > 300);
    assert.ok(bounds(lookup(model, 'c07-white-timber-casings')).min.y > 2.3);
  });
});

test('檐口最上口是白浆压顶，深栗边玛带退在其下', () => {
  withPotala((model) => {
    for (const [parapetName, friezeName] of [
      ['c06-white-roof-parapets', 'c06-white-pema-friezes'],
      ['c06-red-roof-parapets', 'c06-red-pema-friezes'],
    ] as const) {
      const parapet = lookup(model, parapetName);
      const frieze = lookup(model, friezeName);
      const parapetMat = parapet.material as THREE.MeshStandardMaterial;
      const friezeMat = frieze.material as THREE.MeshStandardMaterial;
      assert.equal(parapetMat.color.getHex(), 0xdfd7b9, `${parapetName} 应为白浆压顶`);
      assert.ok(parapetMat.roughness > .9);
      assert.equal(friezeMat.color.getHex(), 0x4f2b22, `${friezeName} 应保持深栗边玛带`);
      const p = bounds(parapet);
      const f = bounds(frieze);
      assert.ok(p.max.y > f.max.y, `${parapetName} 顶面应压在边玛带上口之上`);
      assert.ok(p.max.y - f.max.y < .05, `${parapetName} 只是窄压顶，不应变成厚屋顶`);
      assert.ok(p.min.y > f.min.y, `${parapetName} 的底应高于同组边玛带下口，仍留在檐部`);
    }
    // The two parapet rings remain the previously generated rectangular rims.
    assert.equal(lookup(model, 'c06-white-roof-parapets').geometry.getAttribute('position').count, 864);
    assert.equal(lookup(model, 'c06-red-roof-parapets').geometry.getAttribute('position').count, 384);
  });
});

test('北坡新增破碎岩壁露头，全部位于背面且南坡挡墙仍不绕北', () => {
  withPotala((model) => {
    const rock = lookup(model, 'c01-north-rock-outcrops');
    const box = bounds(rock);
    assert.ok((rock.userData.rockCount as number) >= 90, '北坡应有成批的岩块与层理');
    assert.ok(rock.geometry.getAttribute('position').count > 5000);
    assert.equal(rock.userData.slopeFace, 'north');
    assert.ok(box.max.z < -.30, `北坡岩块越过了山脊到南面：max.z=${box.max.z.toFixed(2)}`);
    assert.ok(box.min.z > -3.7, '岩块应落在红山范围之内');
    assert.ok(box.min.y < .5 && box.max.y > 1.8, '岩壁应覆盖北坡中下到上部多道等高带');
    const material = rock.material as THREE.MeshStandardMaterial;
    assert.equal(material.color.getHex(), 0x61574b);
    assert.ok(material.roughness > .9);
    // The black window grid change did not move the south-only retaining walls.
    assert.ok(bounds(lookup(model, 'c01-stone-terraces-and-retaining-walls')).min.z > .2);
    assert.ok(bounds(lookup(model, 'c01-south-rock-strata')).min.z > .2);
  });
});

test('每面只用一套窗列网格：四行窗共用开间中心，不再逐行改档', () => {
  withPotala((model) => {
    for (const name of ['c07-white-timber-casings', 'c07-red-timber-casings']) {
      const mesh = lookup(model, name);
      const grids = mesh.userData.windowFaceGrids as FaceGrid[];
      assert.ok(Array.isArray(grids) && grids.length >= 16, `${name} 应按块-面记录窗列网格`);
      const byBlock = new Map<string, FaceGrid[]>();
      for (const grid of grids) {
        const list = byBlock.get(grid.block) ?? [];
        list.push(grid);
        byBlock.set(grid.block, list);
      }
      for (const [block, list] of byBlock) {
        assert.equal(list.length, 4, `${block} 的四面应各只有一套网格（不是每行一套）`);
        assert.deepEqual(list.map((grid) => grid.face).sort(), [0, 1, 2, 3]);
        for (const grid of list) {
          assert.equal(grid.rowCenters.length, grid.columns);
          const pitch = grid.rowCenters[1] - grid.rowCenters[0];
          for (let i = 1; i < grid.rowCenters.length; i++) {
            assert.ok(Math.abs(grid.rowCenters[i] - grid.rowCenters[i - 1] - pitch) < 1e-9,
              `${block} face ${grid.face} 的窗列间距必须一致`);
          }
          assert.ok(pitch > 0);
        }
      }
    }
  });
});
