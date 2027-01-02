import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LANDMARKS } from '../../data/landmarks';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'notre-dame:';

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('notre-dame');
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

test('巴黎圣母院网格批处理、三角面预算、有限顶点与 PBR 元数据合规', () => {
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
    assert.ok(totalTris >= 8000 && totalTris <= 180000, `totalTris=${totalTris}`);
  });
});

test('巴黎圣母院关键构件接地与承托相交校验（台基/西立面/中殿/耳堂/飞扶壁/铅顶/尖塔/圣器室）', () => {
  withModel((model) => {
    const plinth = boxOf(meshOf(model, 'c01-plinth-foundation'));
    const west = boxOf(meshOf(model, 'c02-west-facade-stone'));
    const nave = boxOf(meshOf(model, 'c03-nave-choir-stone'));
    const transept = boxOf(meshOf(model, 'c04-transept-stone'));
    const buttress = boxOf(meshOf(model, 'c05-buttresses-stone'));
    const roof = boxOf(meshOf(model, 'c06-lead-roofs'));
    const spire = boxOf(meshOf(model, 'c07-spire-lead-lanterns'));
    const statues = boxOf(meshOf(model, 'c07-spire-16-bronze-statues'));
    const rooster = boxOf(meshOf(model, 'c07-spire-gilded-rooster'));
    const sacristy = boxOf(meshOf(model, 'c08-south-sacristy-stone'));

    assert.ok(plinth.min.y >= -0.02 && plinth.min.y <= 0.02);
    assert.ok(west.min.y >= -0.02 && west.min.y <= 0.02);
    assert.ok(nave.min.y >= -0.02 && nave.min.y <= 0.02);
    assert.ok(transept.min.y >= -0.02 && transept.min.y <= 0.02);
    assert.ok(buttress.min.y >= -0.02 && buttress.min.y <= 0.02);
    assert.ok(sacristy.min.y >= -0.02 && sacristy.min.y <= 0.02);

    assert.ok(west.intersectsBox(nave), 'west towers join nave');
    assert.ok(nave.intersectsBox(transept), 'nave/choir join transept');
    assert.ok(buttress.intersectsBox(nave), 'flying buttresses brace clerestory walls');
    assert.ok(roof.intersectsBox(nave) && roof.intersectsBox(transept), 'lead roof seats on walls');
    assert.ok(spire.intersectsBox(roof), 'central spire anchors inside crossing roof');
    assert.ok(statues.intersectsBox(spire), '16 copper statues sit on spire spurs');
    assert.ok(rooster.intersectsBox(spire), 'gilded rooster crowns spire needle');
    assert.ok(sacristy.intersectsBox(nave) || sacristy.intersectsBox(buttress), 'south sacristy connects to choir');
  });
});

test('巴黎圣母院全部 4 个交互热点处于包围盒内且镜头中心射线无遮挡', () => {
  const item = LANDMARKS.find((l) => l.id === 'notre-dame');
  assert.ok(item, 'notre-dame missing from LANDMARKS');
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
