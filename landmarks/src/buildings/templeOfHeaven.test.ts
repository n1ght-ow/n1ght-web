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
  const radii = [32.72 * unit / 2, 1.608, 1.205].map((radius) => radius + .024);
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

test('坛顶至下檐约 6.5m、上檐至宝顶约 11.1m，总高 36.8m 不变', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  const unit = 10.36 / 90.3;
  const altarTop = 5.2 * unit;
  const hallTop = 36.8 * unit;
  try {
    model.root.updateMatrixWorld(true);
    const shells = [1, 2, 3].map((tier) =>
      model.root.getObjectByName(`temple-of-heaven:c09-roof-shell-${tier}`)!);
    const eaves = shells.map((shell) => shell.userData.eaveY as number);
    assert.ok(Math.abs((eaves[0] - altarTop) * (90.3 / 10.36) - 6.5) < .12,
      `坛顶至下檐应约 6.5m，实际 ${((eaves[0] - altarTop) * 90.3 / 10.36).toFixed(2)}m`);
    const crownMeters = (hallTop - eaves[2]) * 90.3 / 10.36;
    assert.ok(crownMeters > 10.9 && crownMeters < 11.3,
      `上檐口至宝顶顶应约 11.0–11.2m，实际 ${crownMeters.toFixed(2)}m`);
    const upperDiameterMeters = (shells[2].userData.eaveRadius as number) * 2 * 90.3 / 10.36;
    const crownRatio = crownMeters / upperDiameterMeters;
    assert.ok(crownRatio > .50 && crownRatio < .55,
      `冠高/上檐径应接近实景 0.53，实际 ${crownRatio.toFixed(3)}`);
    assert.ok(Math.abs((eaves[1] - eaves[0]) - (eaves[2] - eaves[1])) < .015,
      '下—中、 中—上檐口间距应接近相等');
    const modelTop = new THREE.Box3().setFromObject(model.root).max.y;
    assert.ok(Math.abs(modelTop - hallTop) < .002, '宝顶顶仍为 36.8m 通高');
  } finally {
    model.dispose();
  }
});

test('檐椽与圆椽头整体位于同层斗拱顶之上，不再斜穿斗拱带', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    for (let tier = 1; tier <= 3; tier++) {
      const brackets = model.root.getObjectByName(`temple-of-heaven:c10-bracket-blocks-and-arms-${tier}`) as THREE.Mesh;
      const rafters = model.root.getObjectByName(`temple-of-heaven:c10-painted-soffit-rafters-${tier}`) as THREE.Mesh;
      const shell = model.root.getObjectByName(`temple-of-heaven:c09-roof-shell-${tier}`) as THREE.Mesh;
      assert.ok(brackets && rafters && shell);
      const bb = new THREE.Box3().setFromObject(brackets);
      const rb = new THREE.Box3().setFromObject(rafters);
      assert.ok(rb.min.y > bb.max.y + .004,
        `第 ${tier} 层椽底 ${rb.min.y.toFixed(3)} 应高于斗拱顶 ${bb.max.y.toFixed(3)}`);
      assert.ok(rb.max.y < (shell.userData.eaveY as number) - .048,
        '圆椽头与飞椽头应止于檐板下缘，不穿入檐口瓦面');
      assert.equal(rafters.userData.aboveBracketBand, true);
    }
  } finally {
    model.dispose();
  }
});

test('圆形攒尖顶无伪造垂脊与金球，且屋面坡高大于鼓座高度（非蛋糕塔比例）', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    const rafterCounts = [96, 72, 60];
    const shells = [1, 2, 3].map((tier) =>
      model.root.getObjectByName(`temple-of-heaven:c09-roof-shell-${tier}`) as THREE.Mesh);
    for (let tier = 1; tier <= 3; tier++) {
      const rafters = model.root.getObjectByName(`temple-of-heaven:c10-painted-soffit-rafters-${tier}`);
      const tiles = model.root.getObjectByName(`temple-of-heaven:c09-rounded-tile-courses-${tier}`);
      const ends = model.root.getObjectByName(`temple-of-heaven:c09-tile-ends-and-drips-${tier}`);
      assert.ok(rafters && tiles && ends, `missing eave detail ring ${tier}`);
      assert.equal(rafters.userData.rafterCount, rafterCounts[tier - 1]);
      assert.equal(rafters.userData.doubleRow, true);
      assert.equal(shells[tier - 1].userData.circularNoRidges, true);
      assert.equal(model.root.getObjectByName(`temple-of-heaven:c09-radial-ridge-beams-${tier}`), undefined,
        '圆形攒尖顶无正脊亦无 12 道径向粗垂脊');
      assert.equal(model.root.getObjectByName(`temple-of-heaven:c09-gilded-ridge-ends-${tier}`), undefined,
        '圆形攒尖顶檐口无伪造鎏金球');
    }
    const lowerSlope = shells[0].userData.crownHeight as number;
    const midDrum = (shells[1].userData.eaveY as number) - ((shells[0].userData.eaveY as number) + lowerSlope);
    const midSlope = shells[1].userData.crownHeight as number;
    const upperDrum = (shells[2].userData.eaveY as number) - ((shells[1].userData.eaveY as number) + midSlope);
    const upperSlope = shells[2].userData.crownHeight as number;
    assert.ok(lowerSlope > midDrum * 1.5, `下屋面坡高 ${lowerSlope.toFixed(3)} 应显著大于暴露中鼓座 ${midDrum.toFixed(3)}`);
    assert.ok(upperSlope > upperDrum * 1.8, `上屋面坡高 ${upperSlope.toFixed(3)} 应显著大于暴露上鼓座 ${upperDrum.toFixed(3)}`);
    assert.ok(model.root.getObjectByName('temple-of-heaven:c11-gilded-cloud-and-dragon-frame'));
    assert.ok(model.root.getObjectByName('temple-of-heaven:c07-upper-truss-frame'));
    const truss = model.root.getObjectByName('temple-of-heaven:c07-upper-truss-frame') as THREE.Mesh;
    const trussBox = new THREE.Box3().setFromObject(truss);
    const upperShell = shells[2];
    const ray = new THREE.Raycaster(new THREE.Vector3(0.515, 6, 0), new THREE.Vector3(0, -1, 0));
    const roofHit = ray.intersectObject(upperShell, false)[0];
    assert.ok(roofHit && trussBox.max.y < roofHit.point.y - 0.05,
      `上构童柱顶 ${trussBox.max.y.toFixed(3)} 必须低于上屋面坡底 ${roofHit?.point.y.toFixed(3)}`);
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

test('外檐十二开间：南面三间隔扇门与九间槛窗分尺度，每间上下两排菱花含横披窗', () => {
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
    assert.equal(leaf.userData.facadeRows, 2);
    assert.equal(leaf.userData.transomRows, 12);
    assert.equal(leaf.userData.transomLeaves, 48);
    assert.ok(leaf.userData.doorSkirtHeight < leaf.userData.windowSillHeight,
      '隔扇裙板应低于槛窗槛墙，形成明显门/窗尺度差');
    assert.equal(leaf.geometry.getAttribute('position').count, 21 * 24);
    assert.equal(lattice.userData.latticeKind, 'diamond');
    assert.deepEqual(lattice.userData.rows, ['main', 'transom']);
    assert.equal(lattice.userData.transomLeaves, 48);
    assert.ok((lattice.geometry.getAttribute('position').count) > 96 * 8 * 24,
      '下排48扇与上排48扇横披窗均应有两族45°斜棂');
    assert.equal(frames.userData.rowsPerBay, 2);
    assert.equal(frames.userData.transomLeaves, 48);

    const unit = 10.36 / 90.3;
    const stageY = 5.2 * unit + .046 + .036;
    const wallZ = leaf.userData.wallZ as number;
    const bayWidth = leaf.userData.bayWidth as number;
    const leafWidth = bayWidth / 4;
    const axis = new THREE.Vector3(0, 1, 0);
    const ray = new THREE.Raycaster();
    const sample = (bay: number, j: number, y: number) => {
      const angle = bay * Math.PI * 2 / 12;
      const p = new THREE.Vector3((j - 1.5) * leafWidth, y, wallZ).applyAxisAngle(axis, angle);
      const origin = new THREE.Vector3(p.x * 1.9, y, p.z * 1.9);
      ray.set(origin, new THREE.Vector3(-origin.x, 0, -origin.z).normalize());
      return ray.intersectObjects([leaf, lattice, frames], false)[0];
    };
    for (const bay of [0, 1, 11]) {
      for (let j = 0; j < 4; j++) {
        const hit = sample(bay, j, stageY + .036);
        assert.ok(hit && hit.object === leaf, `南面开间 ${bay} 第 ${j + 1} 扇隔扇裙板应可命中`);
      }
    }
    for (let bay = 2; bay <= 10; bay++) {
      for (let j = 0; j < 4; j++) {
        const hit = sample(bay, j, stageY + .056);
        assert.ok(hit && hit.object === leaf,
          `开间 ${bay} 第 ${j + 1} 扇槛窗应有通长槛墙实体，而非落地门扇`);
      }
    }
    let mainSash = 0;
    let transomSash = 0;
    const offsets = [-.018, -.012, -.006, 0, .006, .012, .018];
    for (let bay = 0; bay < 12; bay++) {
      const doorBay = bay === 0 || bay === 1 || bay === 11;
      const mainY = (doorBay ? leaf.userData.doorMainPaneY : leaf.userData.windowMainPaneY) as number;
      const transomY = leaf.userData.transomPaneY as number;
      for (let j = 0; j < 4; j++) {
        const mainHits = offsets.map((dy) => sample(bay, j, mainY + dy));
        assert.ok(mainHits.some((hit) => hit?.object === lattice),
          `开间 ${bay} 第 ${j + 1} 扇下排菱花应可命中`);
        mainSash++;
        const transomHits = offsets.map((dy) => sample(bay, j, transomY + dy));
        assert.ok(transomHits.some((hit) => hit?.object === lattice),
          `开间 ${bay} 第 ${j + 1} 扇上排横披窗菱花应可命中`);
        transomSash++;
      }
    }
    assert.equal(mainSash, 48, '下排 48 扇：南面 12 隔扇 + 其余 36 槛窗');
    assert.equal(transomSash, 48, '上排每间四扇，共 48 扇横披窗');
  } finally {
    model.dispose();
  }
});

test('门窗与横披菱花后有暗褐内衬压条：每个棂眼均被遮挡，不再透台面或天空', () => {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    const backing = model.root.getObjectByName('temple-of-heaven:c08-lattice-backing') as THREE.Mesh;
    const lattice = model.root.getObjectByName('temple-of-heaven:c08-recessed-lattice') as THREE.Mesh;
    const frames = model.root.getObjectByName('temple-of-heaven:c08-door-frames-and-threshold') as THREE.Mesh;
    assert.ok(backing && lattice && frames, '缺少门窗暗色内衬 mesh');
    assert.equal(backing.userData.mainPanels, 12);
    assert.equal(backing.userData.transomPanels, 12);
    assert.equal(backing.userData.totalPanels, 24);
    assert.ok((backing.userData.rearSurfaceZ as number) < (lattice.userData.frontSurfaceZ as number),
      '内衬必须位于菱花条前表面之后，保持棂条与金框在前层');
    const mat = backing.material as THREE.MeshStandardMaterial;
    assert.equal(mat.color.getHexString(), '3b2119', '背衬应为暗红褐，不得是纯黑平面');
    assert.ok(mat.roughness >= .9 && mat.metalness === 0);

    const leaf = model.root.getObjectByName('temple-of-heaven:c08-leaf-and-sill-panels') as THREE.Mesh;
    const wallZ = leaf.userData.wallZ as number;
    const bayWidth = leaf.userData.bayWidth as number;
    const leafWidth = bayWidth / 4;
    const axis = new THREE.Vector3(0, 1, 0);
    const ray = new THREE.Raycaster();
    const offsets = [-.018, -.012, -.006, 0, .006, .012, .018];
    let misses = 0;
    let backingHits = 0;
    let latticeHits = 0;
    for (let bay = 0; bay < 12; bay++) {
      const angle = bay * Math.PI * 2 / 12;
      const doorBay = bay === 0 || bay === 1 || bay === 11;
      const mainY = (doorBay ? leaf.userData.doorMainPaneY : leaf.userData.windowMainPaneY) as number;
      const transomY = leaf.userData.transomPaneY as number;
      const toWorld = (xLocal: number, y: number) => {
        const p = new THREE.Vector3(xLocal, y, wallZ).applyAxisAngle(axis, angle);
        const origin = new THREE.Vector3(p.x * 1.9, y, p.z * 1.9);
        ray.set(origin, new THREE.Vector3(-origin.x, 0, -origin.z).normalize());
        return ray.intersectObjects([backing, lattice, frames], false)[0];
      };
      for (const rowY of [mainY, transomY]) {
        for (let j = 0; j < 4; j++) {
          const x = (j - 1.5) * leafWidth;
          for (const dy of offsets) {
            const hit = toWorld(x, rowY + dy);
            if (!hit) misses++;
            else if (hit.object === backing) backingHits++;
            else if (hit.object === lattice) latticeHits++;
          }
        }
        for (const x of [-.285, -leafWidth * .5, 0, leafWidth * .5, .285]) {
          if (!toWorld(x, rowY)) misses++;
        }
      }
    }
    assert.equal(misses, 0, '所有室内样点都必须被背衬/框/棂挡住，不得透见台面或背景');
    assert.ok(backingHits > 96, `棂眼空隙应命中暗色背衬（实际 ${backingHits}）`);
    assert.ok(latticeHits > 48, `菱花条前层仍应优先命中（实际 ${latticeHits}）`);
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
