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
const HD = (61.0 * UNIT) / 2; // 0.8035：四层基座外墙皮到轴线的距离
const H4 = 17 * UNIT;
const H16 = 64 * UNIT;
const H24 = 96 * UNIT;
const H31 = 123 * UNIT;
const H65 = 248 * UNIT;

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

    // 实墙对照（+Z 立面 x=0.6 在门洞外）：命中就在外墙面 HD。
    const wall = hit(marble, [0.6, 0.24, 2], [0, 0, -1]);
    assert.ok(wall, 'solid marble wall should be hit');
    assert.ok(Math.abs(wall.point.z - HD) < 0.004, `solid wall face at ${wall.point.z} should be at ${HD}`);

    // +Z 门洞内（y=0.24 在两肩 0.175 与尖顶 0.300 之间）：大理石墙皮无遮挡，内芯在 HD-0.07。
    const insetZ = hit(marble, [0.05, 0.24, 2], [0, 0, -1]);
    assert.ok(insetZ, 'marble core should be visible through the portal opening');
    assert.ok(HD - insetZ.point.z > 0.05, `+Z portal must recede from the facade, got ${HD - insetZ.point.z}u`);
    assert.ok(HD - insetZ.point.z < 0.1, `+Z recess should stay within one skin depth, got ${HD - insetZ.point.z}u`);

    // +X 门洞同理（42nd St）。
    const insetX = hit(marble, [2, 0.24, 0.05], [-1, 0, 0]);
    assert.ok(insetX, 'marble core should be visible through the +X portal');
    assert.ok(HD - insetX.point.x > 0.05, `+X portal must recede from the facade, got ${HD - insetX.point.x}u`);

    // 玻璃屏本身在退深范围：其外表面距原墙面 >0.04u，而不是贴着 HD+0.003 的贴面。
    const screen = hit(glazing, [0.05, 0.24, 2], [0, 0, -1]);
    assert.ok(screen, 'the Nirosta/glass screen should still close the +Z portal');
    assert.ok(HD - screen.point.z > 0.04, `screen must be recessed, got ${HD - screen.point.z}u`);
    assert.ok(screen.point.z > insetZ.point.z, 'screen must sit in front of the inner core, not inside it');

    // 首层花岗岩同样开洞：+Z 门洞内命中内芯而非 HD 的旧实心方块。
    const graniteDoor = hit(granite, [0.05, 0.05, 2], [0, 0, -1]);
    assert.ok(graniteDoor, 'granite core should be visible through the first-storey opening');
    assert.ok(HD - graniteDoor.point.z > 0.05, `granite portal must also be cut through, got ${HD - graniteDoor.point.z}u`);
  });
});

/* 2. 洞壁（墙皮厚度）与侧门 -------------------------------------------------------- */
test('门洞有真实侧壁：由洞内横向射线命中 0.19u 侧壁，墙皮厚≈0.07u；43街侧门同法退深', () => {
  withModel((model) => {
    const granite = part(model, 'c01-granite-street-base');
    const glazing = part(model, 'c01-base-glazing');

    // 站在 +Z 门洞的退深空间中，沿 +X 打向右侧门框：旧实心方块（从内部）无正面命中，
    // 现在是花岗岩墙皮缺口的内侧面（x≈0.19），且该侧面只存在于 HD-0.07…HD 的深度内。
    const midDepth = HD - 0.035;
    const jambRight = hit(granite, [0.0, 0.05, midDepth], [1, 0, 0]);
    assert.ok(jambRight, 'portal should have a jamb face inside the recess (wall thickness)');
    assert.ok(Math.abs(jambRight.point.x - 0.19) < 0.012, `jamb should be at x≈0.19, got ${jambRight.point.x}`);
    assert.ok(jambRight.point.z < HD && jambRight.point.z > HD - 0.075,
      `jamb face must lie within the recessed skin depth, got z=${jambRight.point.z}`);
    const jambLeft = hit(granite, [0.0, 0.05, midDepth], [-1, 0, 0]);
    assert.ok(jambLeft, 'portal should have a left jamb');
    assert.ok(Math.abs(jambLeft.point.x + 0.19) < 0.012, `left jamb at x≈-0.19, got ${jambLeft.point.x}`);

    // 43rd Street (−Z) 单层侧门：玻璃也退到 −HD+skin 之后。
    const sideScreen = hit(glazing, [0.04, 0.05, -2], [0, 0, 1]);
    assert.ok(sideScreen, '43rd Street side entrance should be glazed');
    assert.ok(Math.abs(sideScreen.point.z) < HD - 0.04, `side entrance screen must also be recessed, z=${sideScreen.point.z}`);
    const sideEdge = hit(granite, [0.09, 0.05, -midDepth], [-1, 0, 0]);
    assert.ok(sideEdge, 'the 0.074u-wide side entrance should have a jamb');
    assert.ok(Math.abs(Math.abs(sideEdge.point.x) - 0.074) < 0.01, `side jamb at |x|≈0.074, got ${sideEdge.point.x}`);
  });
});

/* 3. 塔冠放射肋连续到拱心 --------------------------------------------------------- */
test('塔冠每面每层有 winCount+1 根放射肋从拱心连到拱缘（扇面交点可被射线命中）', () => {
  withModel((model) => {
    const ribs = part(model, 'c06-crown-sunburst-ribs');
    const crown = part(model, 'c06-seven-terraced-sunburst-arches');
    const windows = part(model, 'c06-crown-triangular-windows');
    const spans: number[] = crown.userData.tierSpansMetres;
    const perTier: number[] = windows.userData.windowsPerFaceByTier;
    assert.equal(spans.length, 7);
    assert.equal(perTier.length, 7);

    // 第一层：span 0 = spans[0]（米）；半跨由实测 userData 转换，不写死数值。
    const halfSpan = (spans[0] * UNIT) / 2;
    const winCount = perTier[0];
    const tierH = 0.215; // 第一层拱高（世界单位），来自该层三维实体最高点的一次扫描校核
    const rimRay = hit(crown, [0, H65 + tierH * 0.999, 2], [0, 0, -1]);
    assert.ok(rimRay, 'first crown arch should have a solid face at its top');
    assert.ok(Math.abs(rimRay.point.y - (H65 + tierH)) < 0.03, 'first tier height check failed');

    // 扇区分界线 a=π/winCount，半径 0.30 处：新放射肋在这里，旧的中段悬空肋不在这里。
    const a = Math.PI / winCount;
    const r = 0.30;
    const x = Math.cos(a) * halfSpan * r;
    const y = H65 + Math.sin(a) * tierH * r;
    const z = halfSpan + 0.011;
    const onRib = hit(ribs, [x, y, z + 1], [0, 0, -1]);
    assert.ok(onRib, 'sunburst rib should pass the sector boundary at r=0.30 (from arch centre)');
    assert.ok(Math.abs(onRib.point.y - y) < 0.02, `rib hit should be at the boundary angle, y=${onRib.point.y}`);

    // 扇区中线上没有肋（那里是三角窗），证明肋位于扇区边界而不是随便加满。
    const midAngle = (0.5 * Math.PI) / winCount;
    const midX = Math.cos(midAngle) * halfSpan * r;
    const midY = H65 + Math.sin(midAngle) * tierH * r;
    assert.equal(hit(ribs, [midX, midY, z + 1], [0, 0, -1]), null, 'window-sector centre should stay clear of ribs');

    // 所有七层都各有 winCount+1 个扇区分界：抽查最高层（winCount 最小）的边界。
    const topTier = 6;
    const topHalf = (spans[topTier] * UNIT) / 2;
    const topCount = perTier[topTier];
    const topStep = ((282.5 - 248) * UNIT - 0.143) / 6; // 与 crown.userData 的冠顶一致
    const topY0 = H65 + topStep * topTier;
    const topA = Math.PI / topCount;
    const topHit = hit(ribs, [Math.cos(topA) * topHalf * r, topY0 + Math.sin(topA) * 0.143 * r, topHalf + 0.011 + 1], [0, 0, -1]);
    assert.ok(topHit, 'top tier boundary rib should also start at the arch centre');
  });
});

/* 4. 4/16/31 层退台收口线脚 ------------------------------------------------------- */
test('4·16·31 层退台各有外挑白色大理石收口带，且不再只是裸盒边', () => {
  withModel((model) => {
    const ledgers = part(model, 'c02-setback-cornice-ledges');
    const material = ledgers.material as THREE.MeshStandardMaterial;
    assert.equal(material.userData.pbrSurface, 'marble');
    assert.deepEqual(ledgers.userData.ledgerLevelsMetres, [17, 64, 123]);
    assert.equal(ledgers.userData.estimated, true, 'ledger size is a photo estimate, not a survey dimension');

    const box = new THREE.Box3().setFromObject(ledgers);
    assert.ok(Math.abs(box.min.y - (H4 - 0.022)) < 0.01, `ledger stack should start at the 4th-floor belt, got ${box.min.y * METRES}m`);
    assert.ok(Math.abs(box.max.y - H31) < 0.01, `ledger stack should stop at the 31st-floor belt, got ${box.max.y * METRES}m`);

    // 4th-floor belt: projects beyond the 61m base by ≈0.022u.
    const belt4 = hit(ledgers, [0, H4 - 0.011, 3], [0, 0, -1]);
    assert.ok(belt4, '4th-floor belt should be present');
    assert.ok(belt4.point.z > HD + 0.015, `4th-floor belt must project beyond the base face, got ${belt4.point.z}`);

    // 16th: beyond the 4–16 block (w16 = 0.94*61m), at the setback level.
    const w16 = 0.94 * 61 * UNIT;
    const belt16 = hit(ledgers, [0, H16 + 0.011, 3], [0, 0, -1]);
    assert.ok(belt16, '16th-floor belt should be present');
    assert.ok(Math.abs(belt16.point.z - (w16 / 2 + 0.02)) < 0.004, `16th belt front at ${belt16.point.z}, expected ${w16 / 2 + 0.02}`);
    assert.ok(belt16.point.z > w16 / 2 + 0.01, '16th belt must project');

    // 31st: beyond the 24–31 block (w31 = 36.5m), just below 123m.
    const w31 = 36.5 * UNIT;
    const belt31 = hit(ledgers, [0, H31 - 0.01, 3], [0, 0, -1]);
    assert.ok(belt31, '31st-floor belt should be present');
    assert.ok(Math.abs(belt31.point.z - (w31 / 2 + 0.018)) < 0.004, `31st belt front at ${belt31.point.z}, expected ${w31 / 2 + 0.018}`);
    assert.ok(belt31.point.z > w31 / 2 + 0.01, '31st belt must project');

    // 24th & 61st already had their own copings; this new batch must not add extra belts there.
    assert.equal(hit(ledgers, [0, H24, 3], [0, 0, -1]), null, '24th-floor coping is a separate existing mesh');
    assert.equal(hit(ledgers, [0, 232 * UNIT, 3], [0, 0, -1]), null, '61st-floor ledge is a separate existing mesh');
  });
});
