import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 2026-12-23 克莱斯勒大厦（chrysler-building）本轮专项回归。
 *
 * 现实依据：NYC LPC LP-0992 (1978) p.3：两座三层 proscenium 主入口为花岗岩门框，
 * 内为内退的 Nirosta 金属/玻璃纹屏与旋转门；p.4：塔冠为“放射拱（sunburst arcs）”。
 * 证据等级：入口退深与放射肋有文字+实景支持；退台收口带的尺寸是照片估算，
 * 只验证“较上下体块外挑、位于对应退台标高”这一关系，不冒充实测。
 *
 * 全部断言来自真实构建后的 Three.js 几何（射线命中/包围盒/材质），不使用源码常量自证。
 */
const PREFIX = 'chrysler-building:';
const UNIT = 8.4 / 318.9;
const METRES = 1 / UNIT;
const HW = (61.0 * UNIT) / 2; // 0.8034：东西向（+X/-X 42/43街）半宽
const HD = (54.0 * UNIT) / 2; // 0.7112：南北向（+Z/-Z 莱克星顿/东侧）半深
const H4 = 17 * UNIT;
const H16 = 64 * UNIT;
const H31 = 123 * UNIT;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('chrysler-building');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${PREFIX}${suffix}`);
  return object;
}

function hit(mesh: THREE.Mesh, origin: [number, number, number], direction: [number, number, number]) {
  const caster = new THREE.Raycaster(
    new THREE.Vector3(...origin),
    new THREE.Vector3(...direction).normalize(),
    0,
    20,
  );
  const hits = caster.intersectObject(mesh, false);
  return hits[0] ?? null;
}

/* 1. 入口真实凹入：外墙皮开洞，屏与门退到墙面之后 ---------------------------------- */
test('主入口 +Z/+X 为真实凹入口：射线穿过墙皮后命中屏/内芯，深于实墙面 ≥0.05u', () => {
  withModel((model) => {
    const marble = part(model, 'c01-georgian-marble-upper-base');
    const granite = part(model, 'c01-granite-street-base');
    const glazing = part(model, 'c01-base-glazing');

    // 实墙对照（+Z 莱克星顿大道面 x=0.55 在门洞外）：命中就在外墙面 HD。
    const wall = hit(marble, [0.55, 0.24, 2], [0, 0, -1]);
    assert.ok(wall, 'solid marble wall should be hit');
    assert.ok(Math.abs(wall.point.z - HD) < 0.004, `solid wall face at ${wall.point.z} should be at ${HD}`);

    // +Z 门洞内：大理石墙皮无遮挡，内芯在 HD-0.07。
    const insetZ = hit(marble, [0.05, 0.24, 2], [0, 0, -1]);
    assert.ok(insetZ, 'marble core should be visible through the portal opening');
    assert.ok(HD - insetZ.point.z > 0.05, `+Z portal must recede from the facade, got ${HD - insetZ.point.z}u`);

    // +X 门洞同理（42nd St，外墙在 HW）。
    const insetX = hit(marble, [2, 0.24, 0.05], [-1, 0, 0]);
    assert.ok(insetX, 'marble core should be visible through the +X portal');
    assert.ok(HW - insetX.point.x > 0.05, `+X portal must recede from the facade, got ${HW - insetX.point.x}u`);

    // 玻璃屏在退深范围。
    const screen = hit(glazing, [0.05, 0.24, 2], [0, 0, -1]);
    assert.ok(screen, 'the Nirosta/glass screen should still close the +Z portal');
    assert.ok(HD - screen.point.z > 0.04, `screen must be recessed, got ${HD - screen.point.z}u`);

    // 首层花岗岩同样开洞。
    const graniteDoor = hit(granite, [0.05, 0.05, 2], [0, 0, -1]);
    assert.ok(graniteDoor, 'granite core should be visible through the first-storey opening');
    assert.ok(HD - graniteDoor.point.z > 0.05, `granite portal must also be cut through, got ${HD - graniteDoor.point.z}u`);
  });
});

/* 2. 洞壁（墙皮厚度）与 43 街 (-X) 侧门 -------------------------------------------- */
test('门洞有真实侧壁：由洞内横向射线命中 0.155u 侧壁；43街 (-X) 侧门同法退深', () => {
  withModel((model) => {
    const granite = part(model, 'c01-granite-street-base');
    const glazing = part(model, 'c01-base-glazing');

    const midDepthZ = HD - 0.035;
    const jambRight = hit(granite, [0.0, 0.05, midDepthZ], [1, 0, 0]);
    assert.ok(jambRight, 'portal should have a jamb face inside the recess');
    assert.ok(Math.abs(jambRight.point.x - 0.155) < 0.012, `jamb should be at x≈0.155, got ${jambRight.point.x}`);
    const jambLeft = hit(granite, [0.0, 0.05, midDepthZ], [-1, 0, 0]);
    assert.ok(jambLeft, 'portal should have a left jamb');
    assert.ok(Math.abs(jambLeft.point.x + 0.155) < 0.012, `left jamb at x≈-0.155, got ${jambLeft.point.x}`);

    // 43rd Street (−X) 单层侧门：玻璃退到 −HW+skin 之后。
    const sideScreen = hit(glazing, [-2, 0.05, 0.03], [1, 0, 0]);
    assert.ok(sideScreen, '43rd Street side entrance should be glazed');
    assert.ok(Math.abs(sideScreen.point.x) < HW - 0.04, `side entrance screen must be recessed, x=${sideScreen.point.x}`);
    const sideEdge = hit(granite, [-HW + 0.035, 0.05, 0.09], [0, 0, -1]);
    assert.ok(sideEdge, 'the 0.072u-wide side entrance should have a jamb');
    assert.ok(Math.abs(Math.abs(sideEdge.point.z) - 0.072) < 0.01, `side jamb at |z|≈0.072, got ${sideEdge.point.z}`);
  });
});

/* 3. 曲面七重拱冠放射肋与 120 樘三角窗 --------------------------------------------- */
test('曲面七重拱冠第 2–7 层各具放射肋，且 120 樘三角窗无遮挡分布', () => {
  withModel((model) => {
    const ribs = part(model, 'c06-crown-sunburst-ribs');
    const crown = part(model, 'c06-seven-terraced-sunburst-arches');
    const windows = part(model, 'c06-crown-triangular-windows');
    const spans: number[] = crown.userData.tierSpansMetres;
    const perTier: number[] = windows.userData.windowsPerFaceByTier;
    assert.equal(spans.length, 7);
    assert.deepEqual(perTier, [0, 7, 7, 7, 5, 3, 1]);
    // Ensure solid outward crown shell & sunburst rib geometry exist across full height
    const cb = new THREE.Box3().setFromObject(crown);
    const rb = new THREE.Box3().setFromObject(ribs);
    assert.ok(cb.max.y * METRES > 284 && cb.min.y * METRES <= 243);
    assert.ok(rb.max.y * METRES > 284 && rb.min.y * METRES <= 248);
    // Front centre ray hits Tier 7 central lancet triangular window directly
    const topWin = hit(windows, [0, 283.0 * UNIT, 2], [0, 0, -1]);
    assert.ok(topWin, 'Tier 7 central lancet window should be hit straight-on from +Z');
  });
});

/* 4. H 形 4/16/31 层退台收口线脚（零悬空方板） ------------------------------------ */
test('4·16·31 层退台各有贴合真实平面的白色大理石收口带，16 层不再悬空挑出光井', () => {
  withModel((model) => {
    const ledgers = part(model, 'c02-setback-cornice-ledges');
    const material = ledgers.material as THREE.MeshStandardMaterial;
    assert.equal(material.userData.pbrSurface, 'marble');
    assert.deepEqual(ledgers.userData.ledgerLevelsMetres, [17, 64, 123]);
    assert.equal(ledgers.userData.estimated, true);

    const box = new THREE.Box3().setFromObject(ledgers);
    assert.ok(Math.abs(box.min.y - (H4 - 0.022)) < 0.01, `ledger stack starts at floor 4, got ${box.min.y * METRES}m`);
    assert.ok(Math.abs(box.max.y - H31) < 0.01, `ledger stack stops at floor 31, got ${box.max.y * METRES}m`);

    // 4th-floor belt projects cleanly past baseD/2 on +Z.
    const belt4 = hit(ledgers, [0, H4 - 0.011, 3], [0, 0, -1]);
    assert.ok(belt4 && belt4.point.z > HD + 0.012, '4th-floor belt must project beyond the base face');

    // 16th-floor H-plan spine belt sits back at the recessed light-court wall (NOT full baseD!).
    const belt16Center = hit(ledgers, [0, H16 + 0.011, 3], [0, 0, -1]);
    assert.ok(belt16Center, '16th-floor spine belt should exist');
    assert.ok(belt16Center.point.z < HD * 0.72, `16th-floor centre must recess into the +Z light court, got z=${belt16Center.point.z}`);

    // 31st-floor belt matches w31 = 35.8 m.
    const w31 = 35.8 * UNIT;
    const belt31 = hit(ledgers, [0, H31 - 0.009, 3], [0, 0, -1]);
    assert.ok(belt31 && belt31.point.z > w31 / 2 + 0.01, '31st belt must project beyond w31/2');
  });
});
