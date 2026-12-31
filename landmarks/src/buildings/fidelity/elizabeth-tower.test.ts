import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

const METRES = 96.3 / 7.7475;

function withModel(check: (model: ReturnType<typeof buildArchitectureModel>) => void) {
  const model = buildArchitectureModel('elizabeth-tower');
  try {
    check(model);
  } finally {
    model.dispose();
  }
}

function named(model: ReturnType<typeof buildArchitectureModel>, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`elizabeth-tower:${name}`);
  assert.ok(object instanceof THREE.Mesh, `缺少构件网格 ${name}`);
  return object;
}

function standard(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial, `${mesh.name} 应为标准材质`);
  return mesh.material;
}

// 1. 下檐彩饰带：2022–2024 实景（belfry-night-lit.jpg / spire-ayrton-2022.png）显示每面 8 枚纹章盾/牌
//    （6 枚 Minton 绿釉盾 + 2 枚中央金牌，合计 24 绿盾 + 8 金牌），旧版为 6 绿盾 + 5 金牌。
test('下檐檐带每面 8 枚纹章盾/牌（6 绿盾 + 2 中央金牌），合计 24 枚绿釉盾徽', () => {
  withModel((model) => {
    const shields = named(model, 'c09-lower-eave-minton-shields');
    assert.equal(shields.userData.shieldsPerFace, 6);
    assert.equal(shields.userData.shieldCount, 24);
    assert.equal(shields.userData.totalHeraldicPerFace, 8);
    const material = standard(shields);
    assert.ok(material.color.g > material.color.r && material.color.g > material.color.b, '绿釉主色');
    assert.ok(material.roughness <= 0.4 && material.metalness >= 0.08, '釉面比石灰岩更光亮');
    const bounds = new THREE.Box3().setFromObject(shields);
    assert.ok(bounds.min.y * METRES > 65.5 && bounds.max.y * METRES < 67.2, '位于下檐约 66.3 m 处');
  });
});

// 2. 上尖顶基部彩饰带：每面 6 枚纹章盾/牌（4 绿釉盾 + 2 中央金牌，共 16 绿盾 + 8 金牌）。
test('上尖顶基部每面 4 枚绿釉盾徽 + 2 金牌（共 16 绿盾），复用同一种绿釉', () => {
  withModel((model) => {
    const eave = named(model, 'c09-lower-eave-minton-shields');
    const spire = named(model, 'c09-spire-base-minton-shields');
    assert.equal(spire.userData.shieldsPerFace, 4);
    assert.equal(spire.userData.shieldCount, 16);
    assert.equal(spire.userData.totalHeraldicPerFace, 6);
    assert.equal(standard(spire), standard(eave), '四面共用一块釉面材质');
    const bounds = new THREE.Box3().setFromObject(spire);
    assert.ok(bounds.min.y * METRES > 79.5 && bounds.max.y * METRES < 81.5, '位于约 80.5 m 的尖顶脚饰带');
  });
});

// 3. 绿盾间配中央金牌（下檐 8 枚、上檐 6 枚? 每面各 2 枚合计 8 枚）与 8 枚红圆徽。
test('下檐含 8 块中央金牌与 8 枚红圆徽（每面 2 枚），上檐含 8 块中央金牌', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    assert.equal(crown.userData.eaveGoldPlaqueCount, 8);
    assert.equal(crown.userData.spireGoldPlaqueCount, 8);
    const roundels = named(model, 'c09-lower-eave-red-roundels');
    assert.equal(roundels.userData.roundelCount, 8);
    assert.equal(roundels.userData.roundelsPerFace, 2);
    const material = standard(roundels);
    assert.ok(material.color.r > material.color.g && material.color.r > material.color.b, '红漆圆徽');
    const upperRoundels = named(model, 'c09-spire-base-red-roundels');
    assert.equal(upperRoundels.userData.roundelCount, 4);
    assert.equal(standard(upperRoundels), material, '上檐角圆徽复用同一红漆材质');
    const rootSize = new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3());
    assert.ok(rootSize.x <= 1.20 && rootSize.z <= 1.20, `水平包络 ${rootSize.x.toFixed(3)}×${rootSize.z.toFixed(3)} 应 <= 1.20 u`);
  });
});

// 4. 下檐四周通透的金色铁艺栏杆（每面 14 柱、13 组 X 撑）。
test('下檐铁艺栏杆每面 14 根金柱、13 组 X 交叉撑（共 56 柱）', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    assert.equal(crown.userData.eaveCrestingPosts, 56);
    assert.equal(crown.userData.eaveCrestingPostsPerFace, 14);
    assert.equal(crown.userData.eaveCrestingXBracesPerFace, 13);
    const material = standard(crown);
    assert.ok(material.metalness >= 0.6, '金箔铁件');
    const bounds = new THREE.Box3().setFromObject(crown);
    assert.ok(bounds.max.y * METRES >= 96.3 - 0.01, '仍以塔顶金十字为最高点');
  });
});

// 5. 尖顶基部另有一圈较小的铁艺栏杆。
test('尖顶基部栏杆每面 8 根金柱、7 组 X 交叉撑（共 32 柱）', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    assert.equal(crown.userData.spireCrestingPosts, 32);
    assert.equal(crown.userData.spireCrestingPostsPerFace, 8);
    assert.equal(crown.userData.spireCrestingXBracesPerFace, 7);
  });
});

// 6. Ayrton Light 的四角各升起一根阶梯金塔柱并高于灯笼顶。
test('Ayrton Light 灯笼四角各有一根细金柱，共 4 根并高出灯笼顶', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    assert.equal(crown.userData.lanternCornerPinnacles, 4);
    const glow = named(model, 'c07-ayrton-glazing');
    const glowBounds = new THREE.Box3().setFromObject(glow);
    const crownBounds = new THREE.Box3().setFromObject(crown);
    assert.ok(crownBounds.max.y > glowBounds.max.y + 0.3, '金柱高出灯笼顶至少 3.5 m');
  });
});

// 7. 钟盘层四角石小尖塔带飞扶壁与斜向怪兽滴水嘴，两侧 8 根珠饰金柱顶承 8 顶王冠金饰。
test('钟盘层含 4 座角部飞扶壁石小尖塔与 4 尊滴水嘴，以及 8 顶王冠金饰', () => {
  withModel((model) => {
    const finials = named(model, 'c05-clock-corner-gold-finials');
    const bases = named(model, 'c05-clock-corner-pinnacle-bases');
    assert.equal(finials.userData.finialCount, 8);
    assert.equal(finials.userData.cornerTipCount, 4);
    assert.equal(bases.userData.cornerPinnacleCount, 4);
    assert.equal(bases.userData.flyingButtressCount, 4);
    assert.equal(bases.userData.gargoyleCount, 4);
    assert.ok(standard(finials).metalness >= 0.8);
    const finialBox = new THREE.Box3().setFromObject(finials);
    const baseBox = new THREE.Box3().setFromObject(bases);
    const shields = named(model, 'c05-st-george-shields');
    const shieldBox = new THREE.Box3().setFromObject(shields);
    assert.ok(finialBox.max.y > shieldBox.max.y + 0.02);
    assert.ok(baseBox.max.y >= finialBox.max.y - 0.04);
    assert.ok(Math.abs(finialBox.max.x + finialBox.min.x) < 0.02, '四面四角对称');
    assert.ok(Math.abs(finialBox.max.z + finialBox.min.z) < 0.02);
  });
});

// 8. 钟盘下方牛腿外挑廊（依据 shaft-corbel-detail.jpg，旧版 11 个均布小盲拱改为真实 7 道深牛腿拱，其中 4 道开双窄窗、3 道盲拱）。
test('钟盘下方牛腿外挑廊每面 7 道深尖拱（4 双窗 + 3 盲拱，共 28 拱），位于钟盘之下', () => {
  withModel((model) => {
    const arcade = named(model, 'c04-clock-stage-blind-arcade');
    assert.equal(arcade.userData.archesPerFace, 7);
    assert.equal(arcade.userData.archCount, 28);
    assert.equal(arcade.userData.windowArchesPerFace, 4);
    assert.equal(arcade.userData.blindArchesPerFace, 3);
    const material = standard(arcade);
    assert.ok(material.color.r < 0.3 && material.color.g < 0.3 && material.color.b < 0.3, '退入阴影的暗部');
    const bounds = new THREE.Box3().setFromObject(arcade);
    const dialBottom = named(model, 'c05-face-0-324-panes');
    assert.ok(bounds.min.y < new THREE.Box3().setFromObject(dialBottom).min.y, '廊体在钟面下缘以下');
    assert.ok(bounds.min.y * METRES > 46 && bounds.min.y * METRES < 49);
  });
});

// 9. 圣乔治盾带上方为 6 座镂空尖山花/面（依据 check-gables.jpg 与 belfry-night-lit.jpg，与 6 枚盾徽一一对齐，旧版为 9 座小三角）。
test('圣乔治盾带上方有每面 6 座镂空尖山花（共 24 座），石质尖顶高于盾徽', () => {
  withModel((model) => {
    const gables = named(model, 'c05-parapet-gable-cresting');
    assert.equal(gables.userData.gablesPerFace, 6);
    assert.equal(gables.userData.gableCount, 24);
    const material = standard(gables);
    assert.equal(material, standard(named(model, 'c05-clock-corner-pinnacle-bases')), '与钟盘亮石同一石质');
    assert.ok(material.color.r > material.color.b, '暖色石灰岩');
    const bounds = new THREE.Box3().setFromObject(gables);
    const shieldCenter = named(model, 'c05-st-george-shields').userData.bandCentre as number;
    assert.ok(bounds.min.y > shieldCenter + 0.03, '山花在盾带上缘以上');
    const belfry = named(model, 'c06-lancet-stone-screen');
    assert.ok(bounds.max.y <= new THREE.Box3().setFromObject(belfry).max.y);
  });
});

// 10. 屋面/尖顶为彩绘镀锌铸铁板（A03/A09 已证实修正），与深色漆铁百叶明显不同。
test('c08 屋面为彩绘镀锌铸铁板（非铅皮）：元数据/命名已更正，浅灰金属观感保留', () => {
  withModel((model) => {
    const roof = named(model, 'c08-cast-iron-roof');
    const louvers = named(model, 'c06-recessed-louvers');
    const roofMaterial = standard(roof);
    const louverMaterial = standard(louvers);
    assert.equal(roof.userData.leadCovered, false);
    assert.equal(roof.userData.galvanised, true);
    assert.equal(roof.userData.castIron, true);
    assert.equal(roof.userData.wroughtIron, true);
    assert.equal(roof.userData.plateMaterial, 'painted galvanised cast iron');
    assert.equal(roofMaterial.name, 'elizabeth-tower-roof-painted-galvanised-cast-iron');
    assert.notEqual(roofMaterial, louverMaterial);
    const roofHsl = { h: 0, s: 0, l: 0 };
    const louverHsl = { h: 0, s: 0, l: 0 };
    roofMaterial.color.getHSL(roofHsl);
    louverMaterial.color.getHSL(louverHsl);
    assert.ok(roofHsl.l > 0.08, '铸铁板屋面亮度');
    assert.ok(roofHsl.l > louverHsl.l + 0.05, '屋面明显浅于百叶');
    assert.ok(roofMaterial.metalness >= 0.2);
  });
});

// 11. 灯笼每面六道窄尖窗与夜光。
test('Ayrton Light 每面 6 道窄尖窗（共 24 面），夜间发光强度可从 0.15 提到 1.55', () => {
  withModel((model) => {
    const glazing = named(model, 'c07-ayrton-glazing');
    assert.equal(glazing.userData.lancetsPerFace, 6);
    assert.equal(glazing.userData.lancetCount, 24);
    const material = standard(glazing);
    model.applyNightGlow(0);
    assert.ok(Math.abs(material.emissiveIntensity - 0.15) < 0.001);
    model.applyNightGlow(1);
    assert.ok(Math.abs(material.emissiveIntensity - 1.55) < 0.001);
    assert.ok(material.emissive.r > 0.8 && material.emissive.g > 0.7, '暖白灯色');
  });
});

// 12. 罗马数字规范：英国议会官方 Great Clock facts 确认大本钟 4 点写作 IV（非 IIII；旧版误标 IIII）。
test('钟面有 12 枚罗马数字且四写作 IV（官方口径），分钟圈 60 格、12 枚粗刻度', () => {
  withModel((model) => {
    const blue = named(model, 'c05-dial-bluework');
    assert.equal(blue.userData.romanNumeralsPerFace, 12);
    assert.equal(blue.userData.fourGlyph, 'IV');
    assert.equal(blue.userData.minuteTicksPerFace, 60);
    assert.equal(blue.userData.coarseMinuteTicksPerFace, 12);
    assert.deepEqual(blue.userData.minuteRingRadii, [0.789, 0.816, 0.887, 0.957, 0.993]);
  });
});

// 13. 内圈玫瑰窗：142 片玻璃，材质与分片环数。
test('钟面内圈玫瑰窗由 142 片玻璃、12 圈分片组成，只占钟面半径的 58%', () => {
  withModel((model) => {
    for (let face = 0; face < 4; face++) {
      const dial = named(model, `c05-face-${face}-324-panes`);
      assert.equal(dial.userData.paneCount, 324);
      assert.equal(dial.userData.innerPaneCount, 142);
      assert.equal(dial.userData.rosettePaneCount, 142);
      assert.equal(dial.userData.paneRingCount, 12);
      assert.equal(dial.userData.rosetteRadiusRatio, 0.58);
      assert.ok(dial.userData.paneCount - dial.userData.rosettePaneCount === 182, '外圈 182 片');
    }
  });
});

// 14. 塔身：依据 full-elevation-north.jpg 与 shaft-corbel-detail.jpg，实景为 5 段 × 每面 7 窄开间（两对共 4 条暗窗夹中盲）。
test('塔身五段每面 7 窄开间（4 条深凹暗窗），各段含 28 组四叶饰板', () => {
  withModel((model) => {
    let previousTop = -Infinity;
    for (let section = 0; section < 5; section++) {
      const tracery = named(model, `c03-lancet-y-tracery-${section}`);
      const quatrefoils = named(model, `c03-quatrefoil-spandrels-${section}`);
      assert.equal(tracery.userData.baysPerFace, 7);
      assert.equal(tracery.userData.slitsPerFace, 4);
      assert.equal(tracery.userData.slitCount, 16);
      assert.equal(quatrefoils.userData.quatrefoilsPerFace, 7);
      assert.equal(quatrefoils.userData.quatrefoilCount, 28);
      const wallBox = new THREE.Box3().setFromObject(named(model, `c03-stone-wall-${section}`));
      assert.ok(wallBox.min.y >= previousTop - 0.01, '五段塔身连续叠起不悬空');
      previousTop = wallBox.max.y;
      const traceryBox = new THREE.Box3().setFromObject(tracery);
      assert.ok(traceryBox.min.y >= wallBox.min.y && traceryBox.max.y <= wallBox.max.y);
    }
    assert.ok(previousTop * METRES < 48, '塔身在牛腿外挑廊下方约 46 m 处收束');
  });
});

// 15. 圣乔治盾徽：每面 6 枚白盾红十字。
test('钟盘上缘每面 6 枚白底红十字圣乔治盾徽（共 24 盾、48 道红条）', () => {
  withModel((model) => {
    const shield = named(model, 'c05-st-george-shields');
    const cross = named(model, 'c05-st-george-crosses');
    assert.equal(shield.userData.shieldsPerFace, 6);
    assert.equal(shield.userData.shieldCount, 24);
    assert.equal(cross.userData.crossCount, 48);
    assert.equal(cross.userData.shieldsPerFace, 6);
    const white = standard(shield).color;
    const red = standard(cross).color;
    assert.ok(white.r > 0.6 && white.g > 0.6 && white.b > 0.6, '乳白盾地');
    assert.ok(red.r > red.g * 2 && red.r > red.b * 2, '红十字');
    const shieldBox = new THREE.Box3().setFromObject(shield);
    assert.ok(shieldBox.min.y * METRES > 58.5, '位于约 59.5 m 钟面上缘');
  });
});

// 16. 四面钟盘正交、同高 55 m，面法线分别朝向 ±X / ±Z。
test('四面约 7 m 钟盘同高 55 m，按正交四向布置在 (±Z, ±X)', () => {
  withModel((model) => {
    for (let face = 0; face < 4; face++) {
      const dial = named(model, `c05-face-${face}-324-panes`);
      const box = new THREE.Box3().setFromObject(dial);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      assert.ok(Math.abs(center.y * METRES - 55) < 0.05);
      const horizontal = face % 2 === 0 ? size.x : size.z;
      assert.ok(Math.abs(horizontal * METRES - 7) < 0.07);
      if (face === 0) assert.ok(center.z > 0.4 && Math.abs(center.x) < 0.02);
      if (face === 1) assert.ok(center.x > 0.4 && Math.abs(center.z) < 0.02);
      if (face === 2) assert.ok(center.z < -0.4 && Math.abs(center.x) < 0.02);
      if (face === 3) assert.ok(center.x < -0.4 && Math.abs(center.z) < 0.02);
    }
  });
});

// 17. 塔顶金十字是最高点且保留 96.3 m 总高。
test('塔顶金十字保持 96.3 m 总高，是整座模型的最高点', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    const crownBox = new THREE.Box3().setFromObject(crown);
    const rootBox = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(rootBox.max.y * METRES - 96.3) < 0.01);
    assert.ok(Math.abs(crownBox.max.y - rootBox.max.y) < 1e-6);
    const roof = named(model, 'c08-cast-iron-roof');
    assert.ok(crownBox.max.y > new THREE.Box3().setFromObject(roof).max.y + 0.3, '金十字高出铸铁尖顶');
  });
});

// 18. 显示模式（共享能力）仍可在本塔上切换回实体材质。
test('实体 / 建筑白模 / 线框模式切换正常并可恢复原材质', () => {
  withModel((model) => {
    const roof = named(model, 'c08-cast-iron-roof');
    const original = roof.material;
    model.applyDisplayMode('maquette');
    assert.notEqual(roof.material, original);
    model.applyDisplayMode('wireframe');
    assert.ok((roof.material as THREE.MeshBasicMaterial).wireframe);
    model.applyDisplayMode('standard');
    assert.equal(roof.material, original);
  });
});
