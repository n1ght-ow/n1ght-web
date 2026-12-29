import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 上海中心大厦（shanghai-tower）本轮专项回归：
 * - 塔冠三处风机洞口是外皮的真实开洞（有后壁、上下门槛与侧槛进深），不是贴面黑带；
 * - 塔冠顶不再是白色放射锥盖：内退甲板 + 内衬，顶部斜口可读；
 * - 裙房金色金衣翻上屋面并与塔身屋面泛水收口相接，屋面上有天窗；
 * - 这些结论均从真实构建后的 THREE 几何/材质/射线测量取得，不使用源码常量自证。
 */

const PREFIX = 'shanghai-tower:';
type Vec = { x: number; y: number; z: number };
const deg = (rad: number) => (rad * 180) / Math.PI;
const normDeg = (a: number) => ((a % 360) + 360) % 360;
const deltaDeg = (a: number, b: number) => ((b - a + 540) % 360) - 180;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('shanghai-tower');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function vertices(mesh: THREE.Mesh): Vec[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: Vec[] = [];
  for (let i = 0; i < pos.count; i++) out.push({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) });
  return out;
}

function radiusOf(v: Vec) {
  return Math.hypot(v.x, v.z);
}
function azimuthOf(v: Vec) {
  return normDeg(deg(Math.atan2(v.z, v.x)));
}

test('塔冠三处风机开口：外皮射线穿过开洞，洞口后壁/侧槛有真实进深', () => {
  withModel((model) => {
    const skin = part(model, 'c05-outer-twisting-curtain-wall');
    const opening = part(model, 'c08-crown-three-turbine-bays');
    const turbines = part(model, 'c08-crown-270-wind-turbines');
    assert.equal(opening.userData.openingCount, 3);

    // 从涡轮顶点自动找出三组均值方位与高度，不用源码里的绝对机位常数。
    const turb = vertices(turbines);
    const bayGuesses = [265, 25, 145];
    const raycaster = new THREE.Raycaster();
    const skinPts = vertices(skin);
    let bayCount = 0;
    for (const guess of bayGuesses) {
      const near = turb.filter((p) => Math.abs(deltaDeg(azimuthOf(p), guess)) < 8);
      assert.ok(near.length > 20, `方位 ${guess}° 附近应有成组风机顶点`);
      const az = normDeg(near.reduce((s, p) => s + p.x, 0) / near.length);
      const zAvg = near.reduce((s, p) => s + p.z, 0) / near.length;
      const azMean = normDeg(deg(Math.atan2(zAvg, near.reduce((s, p) => s + p.x, 0) / near.length)));
      const y = near.reduce((s, p) => s + p.y, 0) / near.length;
      void az;
      const rimMax = Math.max(
        ...skinPts
          .filter((p) => Math.abs(deltaDeg(azimuthOf(p), azMean)) < 6)
          .map((p) => p.y),
      );
      assert.ok(rimMax > y + 0.2, `方位 ${azMean.toFixed(0)}° 的射线应低于该处斜口顶缘`);
      const dir = new THREE.Vector3(-Math.cos((azMean * Math.PI) / 180), 0, -Math.sin((azMean * Math.PI) / 180));
      const origin = new THREE.Vector3(
        Math.cos((azMean * Math.PI) / 180) * 3,
        y,
        Math.sin((azMean * Math.PI) / 180) * 3,
      );
      raycaster.set(origin, dir);
      const hits = raycaster.intersectObject(skin, false);
      const first = hits.length ? hits[0].distance : Infinity;
      assert.ok(first > 3.0, `方位 ${azMean.toFixed(0)}° 的洞口应让外皮射线穿过，最近交点 ${first.toFixed(3)}`);
      bayCount++;
    }
    assert.equal(bayCount, 3);

    // 对照：塔身中段的外皮在任何方位都仍然有实体命中（外皮网格可被射线读取）。
    for (let az = 0; az < 360; az += 45) {
      raycaster.set(
        new THREE.Vector3(Math.cos((az * Math.PI) / 180) * 3, 2.0, Math.sin((az * Math.PI) / 180) * 3),
        new THREE.Vector3(-Math.cos((az * Math.PI) / 180), 0, -Math.sin((az * Math.PI) / 180)),
      );
      const hits = raycaster.intersectObject(skin, false);
      assert.ok(hits.length > 0 && hits[0].distance > 2.0 && hits[0].distance < 2.9, `方位 ${az}° 应有外皮命中`);
    }

    // 洞口构件自身有外沿 → 后壁的径向进深（不是同一半径的贴片）。
    const radii = vertices(opening).map(radiusOf);
    assert.ok(Math.max(...radii) - Math.min(...radii) > 0.025, '洞口门槛/侧槛应形成径向进深');
    assert.ok(Math.min(...radii) < 0.36, '洞口后壁应退到外皮之内');
    assert.ok(Math.max(...radii) > 0.4, '洞口外沿应接到外皮');
  });
});

test('塔冠斜口顶部为带中心 TMD 洞口的内退服务甲板与内衬：甲板降至 8.72u，内衬升到檐口下', () => {
  withModel((model) => {
    const cap = part(model, 'c08-crown-oblique-roof-cap');
    const skin = part(model, 'c05-outer-twisting-curtain-wall');
    const capPts = vertices(cap);
    const capBox = new THREE.Box3().setFromObject(cap);
    const rimMax = Math.max(...vertices(skin).map((p) => p.y));
    // 甲板位于塔冠最低斜口（0.72u 高差）以下，不再是填满斜口的圆锥盖。
    assert.ok(capBox.min.y < 8.76, `内退甲板应低于最低斜口，实测 min.y=${capBox.min.y.toFixed(3)}`);
    assert.ok(Math.abs(rimMax - 9.48) < 0.03, '外皮最高点仍应保持 632 m 总高');
    assert.ok(capBox.max.y > rimMax - 0.12, '内衬上沿应升到檐口附近');
    assert.ok(capBox.max.y < rimMax, '内衬不应高出斜口外缘');
    assert.ok(capBox.max.y - capBox.min.y > 0.5, '甲板与内衬应形成可见高差，而不是贴地薄片');
    // r02：甲板中心留出 r≈0.14 u 的 TMD 洞口（r01 的封板把核心筒顶 TMD 完全遮住）；
    // 洞口外仍覆盖至少 72 个方位带。
    const deckPts = capPts.filter((p) => p.y < 8.76);
    const deckMinRadius = Math.min(...deckPts.map(radiusOf));
    assert.ok(Math.abs(deckMinRadius - 0.14) < 0.01, `甲板中心应为 r≈0.14 u 的 TMD 洞口，实测最小半径 ${deckMinRadius.toFixed(3)}`);
    assert.ok(!deckPts.some((p) => radiusOf(p) < 0.1), '洞口内不应再封板');
    const azBins = new Set(deckPts.map((p) => Math.round(azimuthOf(p) / 5) % 72));
    assert.ok(azBins.size >= 60, `甲板应覆盖整圈，实测 ${azBins.size}/72 方位带`);
    // 内衬逐方位跟着斜口升降：每个方位带的盖体最高点都应贴近该处外皮斜口（差 < 0.12u）。
    const skinBins = new Array(72).fill(-Infinity);
    const capBins = new Array(72).fill(-Infinity);
    for (const p of vertices(skin)) {
      if (p.y < 8.2) continue;
      const bin = Math.round(azimuthOf(p) / 5) % 72;
      skinBins[bin] = Math.max(skinBins[bin], p.y);
    }
    for (const p of capPts) {
      const bin = Math.round(azimuthOf(p) / 5) % 72;
      capBins[bin] = Math.max(capBins[bin], p.y);
    }
    for (let bin = 0; bin < 72; bin++) {
      assert.ok(skinBins[bin] > 0 && capBins[bin] > 0, `方位带 ${bin * 5}° 应有内衬`);
      assert.ok(capBins[bin] > skinBins[bin] - 0.13, `方位带 ${bin * 5}° 的内衬应升到檐口下`);
      assert.ok(capBins[bin] < skinBins[bin] + 0.05, `方位带 ${bin * 5}° 的内衬不应高出外皮`);
    }
    assert.equal(cap.userData.roofCapSeamCount, 24);
  });
});

test('裙房金衣翻上屋面并接到塔身屋面泛水：金色屋面、天窗与收口材质/交界成立', () => {
  withModel((model) => {
    const goldWall = part(model, 'c01-podium-gold-sweeping-shell');
    const goldRoof = part(model, 'c01-podium-gold-sweeping-roof');
    const frames = part(model, 'c01-podium-roof-skylight-frames');
    const glass = part(model, 'c01-podium-roof-skylight-glazing');
    const collar = part(model, 'c02-podium-tower-roof-collar');
    const podium = part(model, 'c02-five-story-curved-podium');

    const roofMat = goldRoof.material as THREE.MeshStandardMaterial;
    assert.ok(roofMat.color.r > roofMat.color.g && roofMat.color.g > roofMat.color.b, '屋面金棚应与金衣同属金色金属');
    assert.ok(roofMat.metalness > 0.5 && roofMat.roughness < 0.5, '屋面金棚应为金属板材质');

    const roofPts = vertices(goldRoof);
    const roofRadii = roofPts.map(radiusOf);
    const podiumTop = new THREE.Box3().setFromObject(podium).max.y;
    const roofBox = new THREE.Box3().setFromObject(goldRoof);
    assert.ok(roofBox.min.y > podiumTop, '金色屋面应压在裙房顶面之上，不是埋在白色屋面板里');
    assert.ok(roofBox.min.y < 0.58 && roofBox.max.y > 0.58, '金色屋面应从裙房顶边升向内圈');
    assert.ok(Math.min(...roofRadii) > 0.65 && Math.min(...roofRadii) < 0.85, '金棚内缘应止于塔座附近');
    assert.ok(Math.max(...roofRadii) > 1.2, '金棚外缘应伸到裙房外圈');

    // 金棚与金衣的方位范围相接（金棚覆盖同一个金色弧段，不是绕满全塔）。
    const wallAz = vertices(goldWall).map((p) => normDeg(deg(Math.atan2(p.z - 0.08, p.x - 0.16))));
    const roofAz = roofPts.map((p) => normDeg(deg(Math.atan2(p.z, p.x))));
    const wallMin = Math.min(...wallAz);
    const wallMax = Math.max(...wallAz);
    const roofMin = Math.min(...roofAz);
    const roofMax = Math.max(...roofAz);
    assert.ok(Math.abs(roofMin - (wallMin - 10)) < 30 || Math.abs(roofMin - (wallMin + 360 - 10)) < 30, '金棚起点应与金衣起点同方位');
    assert.ok(Math.abs(roofMax - wallMax) < 30, '金棚终点应与金衣终点同方位');

    // 天窗：四组框+玻璃，均在金色屋面之上、金属框与玻璃分材质。
    const frameMat = frames.material as THREE.MeshStandardMaterial;
    assert.ok(frameMat.metalness > 0.5, '天窗框应为金属');
    const glassMat = glass.material as THREE.MeshStandardMaterial;
    assert.ok(glassMat.color.getHex() !== roofMat.color.getHex(), '天窗玻璃应为独立玻璃材质');
    const frameBox = new THREE.Box3().setFromObject(frames);
    assert.ok(frameBox.min.y > roofBox.min.y && frameBox.max.y < roofBox.max.y + 0.09, '天窗应坐在金棚表面之上');
    const frameCount = new Set(vertices(frames).map((p) => p.x.toFixed(2) + '|' + p.z.toFixed(2))).size;
    assert.ok(frameCount > 12, '天窗应有四组独立框体，而不是一个整块');

    // 屋面收口圈：绕塔身一周，顶面高于裙房顶，并在金棚内缘以内与塔身相接。
    const collarPts = vertices(collar);
    const collarBox = new THREE.Box3().setFromObject(collar);
    assert.ok(collarBox.min.y >= podiumTop - 0.005, '收口圈应落在裙房顶上');
    assert.ok(collarBox.max.y > podiumTop + 0.03, '收口圈应高出裙房顶形成泛水');
    assert.ok(collarBox.max.y > roofBox.max.y, '收口圈顶应高于金棚内缘');
    const collarAz = new Set(collarPts.map((p) => Math.round(azimuthOf(p) / 5) % 72));
    assert.equal(collarAz.size, 72, '收口圈应绕塔身完整一周');
    const collarOuter = Math.max(...collarPts.filter((p) => p.y > 0.59).map(radiusOf));
    assert.ok(collarOuter <= Math.min(...roofRadii) + 0.01, '金棚内缘应接在收口圈外侧，不穿过塔身');
    assert.ok(Math.min(...roofRadii) - collarOuter < 0.08, '金棚内缘与塔座收口圈之间不应留大缝');
  });
});
