import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('guggenheim-museum');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`guggenheim-museum:${name}`);
  assert.ok(object, `缺少 guggenheim-museum:${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function triangles(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return geometry.index ? geometry.index.count / 3 : geometry.getAttribute('position').count / 3;
}

function materialOf(mesh: THREE.Mesh) {
  return mesh.material as THREE.MeshStandardMaterial;
}

function firstHit(meshes: THREE.Mesh[], origin: [number, number, number], direction: [number, number, number]) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(origin[0], origin[1], origin[2]),
    new THREE.Vector3(direction[0], direction[1], direction[2]).normalize(),
    0,
    30,
  );
  return ray.intersectObjects(meshes, false)[0];
}

function allMeshes(model: Built) {
  const meshes: THREE.Mesh[] = [];
  model.root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

test('第五大道入口为玻璃旋转门：1.8 m 圆鼓占据凹入门厅左中开间并退在桥面之后（A03）', () => {
  withModel((model) => {
    const door = named(model, 'c02-lobby-entrance-glazing-revolving-door');
    assert.ok(bounds(door).min.y < 0.11 && bounds(door).max.y > 0.40 && bounds(door).max.y < 0.45);
    assert.equal(door.userData.type, 'glass revolving door');
    assert.ok(Math.abs(Number(door.userData.diameterMeters) - 1.8) < 1e-9);
    assert.ok(Math.abs(Number(door.userData.heightMeters) - 3.05) < 0.001);

    const size = bounds(door).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - 0.18) < 0.01, `圆鼓外径应为 1.8 m，实际 ${(size.x * 10).toFixed(2)} m`);
    assert.ok(Math.abs(size.z - 0.18) < 0.01);
    const center = bounds(door).getCenter(new THREE.Vector3());
    assert.ok(center.x > -0.90 && center.x < -0.70, '圆鼓应位于入口开间内（镜像后 x≈-0.79，北半部）');
    assert.ok(center.z > 0.45 && center.z < 0.55, '圆鼓应嵌在凹入玻璃幕平面');
    const glazing = named(model, 'c02-lobby-entrance-glazing');
    assert.ok(bounds(door).max.z > bounds(glazing).max.z, '圆鼓应前探出玻璃幕，形成真实旋转门体');
    assert.ok(bounds(door).max.z < 0.75, '圆鼓仍应退在桥体前沿 z=0.75 之后');
    assert.ok(triangles(door) >= 80, '旋转门应为带门扇与圆弧的立体几何，不是贴片');

    const a = bounds(door).min;
    const b = bounds(door).max;
    // 沿圆鼓轴线从第五大道看进去，首个交点应是旋转门而不是同平面的旧玻璃幕。
    const hit = firstHit(allMeshes(model), [center.x, 0.3, 2.5], [0, 0, -1]);
    assert.ok(hit, '应能沿入口轴线看到旋转门');
    assert.match(hit.object.name, /lobby-entrance-glazing-revolving-door/);
    assert.ok(hit.point.z > bounds(glazing).max.z, `首个交点应在旧玻璃幕之前，实际 z=${hit.point.z.toFixed(3)}`);
    assert.ok(hit.point.z <= Math.max(b.z, 0.591), '射线命中圆鼓外缘');
    assert.ok(a.z > 0.40);
  });
});

test('入口地面嵌 4 ft 青铜圆徽，带地球浮雕与 Aristophanes 铭文（A03）', () => {
  withModel((model) => {
    const medallion = named(model, 'c02-entry-bronze-floor-medallion');
    assert.equal(medallion.userData.diameterFeet, 4);
    assert.ok(Math.abs(Number(medallion.userData.diameterMeters) - 1.2192) < 0.0001);
    assert.match(String(medallion.userData.inscription), /Let each man exercise the art he knows/);
    assert.match(String(medallion.userData.inscription), /Aristophanes/);
    assert.equal(medallion.userData.globeRelief, true);

    const size = bounds(medallion).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - 0.12192) < 0.004, `圆徽直径应为 4 ft=1.219 m，实际 ${(size.x * 10).toFixed(3)} m`);
    assert.ok(Math.abs(size.z - size.x) < 0.004, '圆徽应为正圆');
    assert.ok(size.y < 0.01, '青铜圆徽应平嵌在入口地面，而不是立牌');
    const b = bounds(medallion);
    assert.ok(b.min.y >= 0.08 && b.max.y < 0.10, '圆徽位于人行台面 y=0.08 之上');
    assert.ok(b.min.z > 0.505, '圆徽应在凹入玻璃幕之外的地面上（不是门扇上）');
    assert.ok(b.max.z < 0.75, '圆徽应位于桥体前沿以内的入口门廊下');
    assert.ok(b.min.x > -1.43 && b.max.x < -0.55, '圆徽居中落在入口开间内（镜像后）');

    const mat = materialOf(medallion);
    assert.ok(mat.metalness > 0.5, '圆徽为青铜金属');
    assert.ok(mat.color.r > mat.color.b, '青铜色应偏暖');
    assert.ok(triangles(medallion) > 120, '圆徽应含盘面、环线与浮雕的立体几何');
  });
});

test('12 道径向网墙为混凝土并成对翼缘，24 根细钢梃独立为深色金属（A02）', () => {
  withModel((model) => {
    const webs = named(model, 'c04-radial-structural-webs');
    assert.equal(webs.userData.webWalls, 12);
    assert.equal(webs.userData.webAngularSpacingDegrees, 30);
    assert.equal(webs.userData.fineMullions, 24);
    assert.match(String(webs.userData.material), /concrete/i);
    assert.equal(triangles(webs), 12 * 2 * 12, '12 道网墙各由一对翼缘盒体组成，共 24 件');
    const wb = bounds(webs);
    assert.ok(wb.min.y < 0.60 && wb.max.y > 2.45, '网墙仍从底层贯穿到穹顶下缘');

    const fine = named(model, 'c04-fine-clerestory-mullions');
    assert.equal(fine.userData.fineMullions, 24);
    assert.equal(triangles(fine), 24 * 12, '24 根细梃各自独立');
    const fb = bounds(fine);
    assert.ok(fb.min.y > 0.52 && fb.max.y < 2.54, '细梃与网墙同高段，位于层间阴缝内');

    const concrete = materialOf(webs);
    const metal = materialOf(fine);
    assert.notEqual(concrete, metal, '网墙与细钢梃不能再共用同一深色金属材质');
    assert.ok(concrete.metalness < 0.1, '混凝土网墙应为非金属');
    assert.ok(concrete.roughness > 0.45, '混凝土网墙应比金属哑光');
    const luminance = (m: THREE.MeshStandardMaterial) => 0.299 * m.color.r + 0.587 * m.color.g + 0.114 * m.color.b;
    assert.ok(luminance(concrete) > 0.6, `混凝土网墙应为浅白色，实际亮度 ${luminance(concrete).toFixed(3)}`);
    assert.ok(luminance(metal) < 0.15, `细钢梃仍为深色金属，实际亮度 ${luminance(metal).toFixed(3)}`);
    assert.ok(concrete.metalness < metal.metalness);
  });
});

test('1992 石灰岩附楼按 A05 为 35×100 ft（10.668×30.48 m）外墙本体', () => {
  withModel((model) => {
    const annex = named(model, 'c07-1992-limestone-annex-tower');
    const pos = annex.geometry.getAttribute('position');
    const v = new THREE.Vector3();
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(annex.matrixWorld);
      if (v.y > 4.112) continue; // 剔除 y=4.115–4.142 u 的石压顶出挑，只量墙体本体
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minZ = Math.min(minZ, v.z);
      maxZ = Math.max(maxZ, v.z);
    }
    const widthFeet = ((maxX - minX) * 10) / 0.3048;
    const lengthFeet = ((maxZ - minZ) * 10) / 0.3048;
    assert.ok(Math.abs(widthFeet - 35) <= 0.5, `附楼建筑本体宽应为 35 ft（A05 p.109），实际 ${widthFeet.toFixed(2)} ft`);
    assert.ok(Math.abs(lengthFeet - 100) <= 0.5, `附楼建筑本体长应为 100 ft（A05 p.109），实际 ${lengthFeet.toFixed(2)} ft`);
    assert.equal(annex.userData.widthFeet, 35);
    assert.equal(annex.userData.lengthFeet, 100);
  });
});
