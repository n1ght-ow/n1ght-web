import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

// 祈谷坛核验 c03，卷五十八引《大清会典》记三成十级、二成和上成各九级。
// 逐跑测试连续性。台阶方位另按南北各三、东西各一核验，不锁定旧模型方位。
test('Hall of Prayer has uninterrupted flights with 10, 9, 9 steps from bottom to top', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  const radii = [90.3, 79.3, 68.2].map((diameter) => diameter * 5.18 / 90.3);
  const courseHeight = 5.2 * (10.36 / 90.3) / 3;
  try {
    model.root.updateMatrixWorld(true);
    const stairs: THREE.Mesh[] = [];
    model.root.traverse((object) => {
      if (object instanceof THREE.Mesh && /^temple-of-heaven:c03-treads-/.test(object.name)) stairs.push(object);
    });
    assert.equal(stairs.length, 8 * 3);
    const origin = new THREE.Vector3();
    const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0));
    for (const [tier, radius] of radii.entries()) {
      const count = [10, 9, 9][tier];
      const flights = stairs.filter(mesh => mesh.name.startsWith(`temple-of-heaven:c03-treads-${tier + 1}-`));
      assert.equal(flights.length, 8);
      for (const mesh of flights) {
        const centre = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
        const yaw = Math.atan2(centre.x, centre.z);
        const lanes = mesh.userData.flights === 2 ? [-.25, .25] : [0];
        for (const lane of lanes) {
          for (let i = 0; i < count; i++) {
            origin.set(lane, 1.5, radius + .355 - (i + .5) * .39 / count);
            origin.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            ray.ray.origin.copy(origin);
            const [hit] = ray.intersectObjects(stairs, false);
            const expected = courseHeight * (tier + (i + 1) / count);
            assert.ok(hit && Math.abs(hit.point.y - expected) < 1e-5, `${mesh.name}, lane ${lane}, tread ${i + 1}`);
          }
        }
      }
    }
  } finally {
    model.dispose();
  }
});

test('Hall of Prayer retains three stepped eaves and dense bracket sets', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  const unit = 10.36 / 90.3;
  const radii = [32.72 * unit / 2, 1.55, 1.20].map((radius) => radius + .024);
  const bracketSets = [96, 72, 64];
  try {
    model.root.updateMatrixWorld(true);
    for (const [index, radius] of radii.entries()) {
      const roof = model.root.getObjectByName(`temple-of-heaven:c09-roof-shell-${index + 1}`);
      assert.ok(roof, `missing roof shell ${index + 1}`);
      const bounds = new THREE.Box3().setFromObject(roof);
      const measuredRadius = (bounds.max.x - bounds.min.x) / 2;
      assert.ok(
        Math.abs(measuredRadius - radius) < .003,
        `roof ${index + 1} radius ${measuredRadius.toFixed(4)} should match ${radius.toFixed(4)}`,
      );
      const brackets = model.root.getObjectByName(`temple-of-heaven:c10-bracket-blocks-and-arms-${index + 1}`);
      assert.ok(brackets, `missing bracket ring ${index + 1}`);
      assert.equal(brackets.userData.bracketSets, bracketSets[index]);
    }
  } finally {
    model.dispose();
  }
});

test('Hall of Prayer eaves carry painted rafters, twelve radial ridges and gilded ridge ends', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    const rafterCounts = [96, 72, 60];
    for (let tier = 1; tier <= 3; tier++) {
      const rafters = model.root.getObjectByName(`temple-of-heaven:c10-painted-soffit-rafters-${tier}`);
      const ridges = model.root.getObjectByName(`temple-of-heaven:c09-radial-ridge-beams-${tier}`);
      const ends = model.root.getObjectByName(`temple-of-heaven:c09-gilded-ridge-ends-${tier}`);
      assert.ok(rafters && ridges && ends, `missing eave detail ring ${tier}`);
      assert.equal(rafters.userData.rafterCount, rafterCounts[tier - 1]);
      assert.equal(ridges.userData.ridgeCount, 12);
      assert.equal(ends.userData.ridgeCount, 12);
      const ridgeBounds = new THREE.Box3().setFromObject(ridges);
      assert.ok(ridgeBounds.max.y > ridgeBounds.min.y + .16,
        `radial ridge ring ${tier} should climb from eave toward the crown`);
    }
    assert.ok(model.root.getObjectByName('temple-of-heaven:c11-gilded-cloud-and-dragon-frame'));
  } finally {
    model.dispose();
  }
});

test('八出陛按南三北三东一西一布置，四对角不设陛阶与断口', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    const expected = [0, 22.5, 90, 157.5, 180, 202.5, 270, 337.5];
    const turning = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
    for (let tier = 1; tier <= 3; tier++) {
      const stairs: THREE.Mesh[] = [];
      model.root.traverse((object) => {
        if (object instanceof THREE.Mesh && object.name.startsWith(`temple-of-heaven:c03-treads-${tier}-`)) {
          stairs.push(object);
        }
      });
      assert.equal(stairs.length, 8, `第 ${tier} 层仍应有八出陛`);
      const azimuths = stairs.map((mesh) => {
        const centre = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
        return (Math.atan2(centre.x, centre.z) * 180 / Math.PI + 360) % 360;
      }).sort((a, b) => a - b);
      for (const target of expected) {
        assert.equal(azimuths.filter((azimuth) => turning(azimuth, target) <= 2).length, 1,
          `第 ${tier} 层应在 ${target}° 设一处出陛，实测 ${azimuths.map((a) => a.toFixed(1)).join(', ')}`);
      }
      assert.equal(azimuths.filter((azimuth) => turning(azimuth, 0) <= 30).length, 3, '南面三出陛');
      assert.equal(azimuths.filter((azimuth) => turning(azimuth, 180) <= 30).length, 3, '北面三出陛');
      assert.equal(azimuths.filter((azimuth) => turning(azimuth, 90) <= 5).length, 1, '东面一出陛');
      assert.equal(azimuths.filter((azimuth) => turning(azimuth, 270) <= 5).length, 1, '西面一出陛');
      const rails = model.root.getObjectByName(`temple-of-heaven:c02-rails-${tier}`) as THREE.Mesh;
      assert.ok(rails, `missing rail ring ${tier}`);
      const perSide = rails.userData.baysPerSide as number[];
      assert.deepEqual(perSide, [5, 22, 22, 5, 5, 22, 22, 5]);
      assert.equal(rails.userData.bayCount, 108);
      assert.equal(perSide.reduce((sum, count) => sum + count, 0), 108);
      const position = rails.geometry.getAttribute('position');
      for (const diagonal of [45, 135, 225, 315]) {
        let continuous = false;
        for (let index = 0; index < position.count; index++) {
          const azimuth = (Math.atan2(position.getX(index), position.getZ(index)) * 180 / Math.PI + 360) % 360;
          if (turning(azimuth, diagonal) <= 1.5) { continuous = true; break; }
        }
        assert.ok(continuous, `第 ${tier} 层 ${diagonal}° 对角应为连续栏板，不得留陛口`);
      }
    }
  } finally {
    model.dispose();
  }
});

test('外檐十二开间：南面居中三间五抹隔扇12扇，其余九间三抹槛窗36扇', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    const leaf = model.root.getObjectByName('temple-of-heaven:c08-leaf-and-sill-panels') as THREE.Mesh;
    const lattice = model.root.getObjectByName('temple-of-heaven:c08-recessed-lattice') as THREE.Mesh;
    const frames = model.root.getObjectByName('temple-of-heaven:c08-door-frames-and-threshold') as THREE.Mesh;
    assert.ok(leaf && lattice && frames);
    assert.deepEqual([...(leaf.userData.doorBays as number[])].sort((a, b) => a - b), [0, 1, 11]);
    assert.ok(!(leaf.userData.doorBays as number[]).includes(6), '北面正中不设隔扇门');
    assert.deepEqual(leaf.userData.windowBays, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(leaf.userData.doorLeafCount, 12);
    assert.equal(leaf.userData.windowSillCount, 9);
    assert.equal(leaf.geometry.getAttribute('position').count, 21 * 24);
    assert.equal(lattice.geometry.getAttribute('position').count, 48 * 8 * 24);

    const unit = 10.36 / 90.3;
    const stageY = 5.2 * unit + .046 + .036;
    const leafWidth = .679 / 4;
    const axis = new THREE.Vector3(0, 1, 0);
    const ray = new THREE.Raycaster();
    const sample = (bay: number, j: number, y: number) => {
      const angle = bay * Math.PI * 2 / 12;
      const p = new THREE.Vector3((j - 1.5) * leafWidth, y, 1.275).applyAxisAngle(axis, angle);
      const origin = new THREE.Vector3(p.x * 1.9, y, p.z * 1.9);
      ray.set(origin, new THREE.Vector3(-origin.x, 0, -origin.z).normalize());
      return ray.intersectObjects([leaf, lattice, frames], false)[0];
    };
    for (const bay of [0, 1, 11]) {
      for (let j = 0; j < 4; j++) {
        const hit = sample(bay, j, stageY + .124);
        assert.ok(hit && hit.object === leaf, `南面开间 ${bay} 第 ${j + 1} 扇隔扇应闭合可命中`);
      }
    }
    let sash = 0;
    for (let bay = 0; bay < 12; bay++) {
      for (let j = 0; j < 4; j++) {
        const hit = sample(bay, j, stageY + .410);
        assert.ok(hit, `开间 ${bay} 第 ${j + 1} 扇应有棂格`);
        sash++;
      }
    }
    assert.equal(sash, 48, '十二开间共 48 扇：南面 12 隔扇 + 其余 36 槛窗');
  } finally {
    model.dispose();
  }
});

test('祈年殿匾框雕九龙：上部三、下部二、两侧各二', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    const dragons = model.root.getObjectByName('temple-of-heaven:c11-plaque-frame-dragons') as THREE.Mesh;
    const frame = model.root.getObjectByName('temple-of-heaven:c11-gilt-plaque-frame') as THREE.Mesh;
    assert.ok(dragons && frame);
    assert.equal(dragons.userData.dragonCount, 9);
    assert.deepEqual(dragons.userData.dragonLayout, { top: 3, bottom: 2, left: 2, right: 2 });
    const fb = new THREE.Box3().setFromObject(frame);
    const db = new THREE.Box3().setFromObject(dragons);
    const midY = (fb.min.y + fb.max.y) / 2;
    assert.ok(db.max.y > midY + .11, '上部应有三条龙');
    assert.ok(db.min.y < midY - .11, '下部应有两条龙');
    assert.ok(db.min.x < -.12 && db.max.x > .12, '两侧各两条龙');
    let meshCount = 0;
    model.root.traverse((object) => { if ((object as THREE.Mesh).isMesh) meshCount++; });
    assert.ok(meshCount <= 160, `九条龙并入既有匾框 batch，mesh 数不增（实际 ${meshCount}）`);
  } finally {
    model.dispose();
  }
});
