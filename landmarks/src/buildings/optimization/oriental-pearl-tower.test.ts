import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LANDMARKS } from '../../data/landmarks';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'oriental-pearl-tower:';

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('oriental-pearl-tower');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function meshOf(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const obj = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(obj instanceof THREE.Mesh, `missing mesh ${suffix}`);
  return obj;
}

function boxOf(obj: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(obj);
}

test('东方明珠网格批处理、三角面预算、有限顶点与 PBR 元数据合规', () => {
  withModel((model) => {
    let meshCount = 0;
    let totalTris = 0;
    model.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshCount++;
      assert.ok(obj.name.startsWith(PREFIX), `unnamed mesh: ${obj.name}`);
      const pos = obj.geometry.getAttribute('position');
      assert.ok(pos && pos.count > 0);
      for (let i = 0; i < pos.count; i++) {
        assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
      }
      const idx = obj.geometry.index;
      totalTris += Math.floor((idx ? idx.count : pos.count) / 3);
      const mat = obj.material as THREE.MeshStandardMaterial;
      assert.equal(typeof mat.userData.pbrSurface, 'string');
    });
    assert.ok(meshCount >= 4 && meshCount <= 160, `meshCount=${meshCount}`);
    assert.ok(totalTris >= 4000 && totalTris <= 180000, `totalTris=${totalTris}`);
  });
});

test('东方明珠关键构件接地与承托相交校验（雨棚/斜撑/节点球/内返支杆/环廊/颈段/天线）', () => {
  withModel((model) => {
    const podium = boxOf(meshOf(model, 'c01-podium-terraces'));
    const canopyGlass = boxOf(meshOf(model, 'c01-fan-entrance-canopy-glass'));
    const canopyTruss = boxOf(meshOf(model, 'c01-fan-canopy-spaceframe-truss'));
    const legs = boxOf(meshOf(model, 'c02-three-slanted-legs'));
    const nodes = boxOf(meshOf(model, 'c02-silver-node-spheres'));
    const struts = boxOf(meshOf(model, 'c02-inner-return-struts'));
    const tieRed = boxOf(meshOf(model, 'c04-tie-beam-rings-magenta'));
    const hotels = boxOf(meshOf(model, 'c04-five-hotel-spheres-silver'));
    const skywalk = boxOf(meshOf(model, 'c05-upper-sphere-skywalk-glass'));
    const skywalkFrames = boxOf(meshOf(model, 'c05-upper-sphere-skywalk-frames'));
    const upperSilver = boxOf(meshOf(model, 'c05-upper-sphere-silver'));
    const neckConcrete = boxOf(meshOf(model, 'c06-neck-lower-concrete'));
    const neckCage = boxOf(meshOf(model, 'c06-neck-upper-rib-cage'));
    const capsule = boxOf(meshOf(model, 'c06-capsule-silver-caps'));
    const mastLower = boxOf(meshOf(model, 'c07-mast-lower-steel-lattice'));
    const mastRadome = boxOf(meshOf(model, 'c07-mast-upper-radome'));
    const mastTip = boxOf(meshOf(model, 'c07-mast-lightning-rod-tip'));

    // Grounded foundations
    assert.ok(podium.min.y >= -0.02 && podium.min.y <= 0.02);
    assert.ok(canopyTruss.min.y >= -0.02 && canopyTruss.min.y <= 0.02);
    assert.ok(canopyTruss.intersectsBox(canopyGlass));
    assert.ok(legs.intersectsBox(canopyGlass), '0° slanted leg pierces fan canopy');
    assert.ok(struts.intersectsBox(nodes), 'return struts connect into node spheres');
    assert.ok(struts.intersectsBox(podium), 'return struts land inside podium hall rim');
    assert.ok(tieRed.intersectsBox(hotels), 'tie-beam rings clasp hotel spheres');
    assert.ok(skywalkFrames.intersectsBox(skywalk) && skywalkFrames.intersectsBox(upperSilver));
    assert.ok(neckConcrete.intersectsBox(upperSilver) && neckCage.intersectsBox(neckConcrete));
    assert.ok(capsule.intersectsBox(neckCage) && mastLower.intersectsBox(capsule));
    assert.ok(mastRadome.intersectsBox(mastLower) && mastTip.intersectsBox(mastRadome));
  });
});

test('东方明珠全部 4 个交互热点处于包围盒内且镜头中心射线无遮挡', () => {
  const item = LANDMARKS.find((l) => l.id === 'oriental-pearl-tower');
  assert.ok(item, 'oriental-pearl-tower missing from LANDMARKS');
  assert.equal(item.hotspots.length, 4);

  withModel((model) => {
    const padded = boxOf(model.root).expandByScalar(0.85);
    const ray = new THREE.Raycaster();
    for (const hs of item.hotspots) {
      assert.ok(padded.containsPoint(new THREE.Vector3(...hs.markerPos)), `hotspot ${hs.id} markerPos out of bounds`);
      const cam = new THREE.Vector3(...hs.cameraPos);
      const tgt = new THREE.Vector3(...hs.lookTarget);
      const dist = cam.distanceTo(tgt);
      ray.set(cam, tgt.clone().sub(cam).normalize());
      ray.near = 0.01;
      ray.far = dist * 3;
      const hit = ray.intersectObject(model.root, true)[0];
      assert.ok(
        !hit || hit.distance >= 0.55 * dist,
        `hotspot ${hs.id} obstructed at ${hit?.distance.toFixed(3)} / ${dist.toFixed(3)} by ${hit?.object.name}`,
      );
    }
  });
});
