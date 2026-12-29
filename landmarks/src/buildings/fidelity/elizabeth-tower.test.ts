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

// 1. 下檐绿釉盾徽：实景 2022 修复后的金色檐带上，每面 6 枚绿底金边盾徽。
test('下檐檐带每面挂 6 枚 Minton 绿釉盾徽（共 24 枚），不是纯金色带', () => {
  withModel((model) => {
    const shields = named(model, 'c09-lower-eave-minton-shields');
    assert.equal(shields.userData.shieldsPerFace, 6);
    assert.equal(shields.userData.shieldCount, 24);
    const material = standard(shields);
    assert.ok(material.color.g > material.color.r && material.color.g > material.color.b, '绿釉主色');
    assert.ok(material.roughness <= .4 && material.metalness >= .08, '釉面比石灰岩更光亮');
    const bounds = new THREE.Box3().setFromObject(shields);
    assert.ok(bounds.min.y * METRES > 65 && bounds.max.y * METRES < 67, '位于下檐 66 m 处');
  });
});

// 2. 上尖顶基部也有同样一圈绿釉盾徽（每面 4 枚）。
test('上尖顶基部每面 4 枚绿釉盾徽（共 16 枚），复用同一种绿釉', () => {
  withModel((model) => {
    const eave = named(model, 'c09-lower-eave-minton-shields');
    const spire = named(model, 'c09-spire-base-minton-shields');
    assert.equal(spire.userData.shieldsPerFace, 4);
    assert.equal(spire.userData.shieldCount, 16);
    assert.equal(standard(spire), standard(eave), '四面共用一块釉面材质');
    const bounds = new THREE.Box3().setFromObject(spire);
    assert.ok(bounds.min.y * METRES > 77.5 && bounds.max.y * METRES < 79.5, '位于 78 m 的尖顶脚饰带');
  });
});

// 3. 绿盾之间以金牌填充，并有红色圆徽。
test('绿盾间夹 20 块金牌与 8 枚红圆徽（每面 2 枚），形成绿/金/红交替檐带', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    assert.equal(crown.userData.eaveGoldPlaqueCount, 20);
    assert.equal(crown.userData.spireGoldPlaqueCount, 12);
    const roundels = named(model, 'c09-lower-eave-red-roundels');
    assert.equal(roundels.userData.roundelCount, 8);
    assert.equal(roundels.userData.roundelsPerFace, 2);
    const material = standard(roundels);
    assert.ok(material.color.r > material.color.g && material.color.r > material.color.b, '红漆圆徽');
  });
});

// 4. 下檐四周有通透的金色铁艺栏杆（立柱 + X 交叉撑），不是实心女儿墙。
test('下檐铁艺栏杆每面 14 根金柱、13 组 X 交叉撑（共 56 柱）', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    assert.equal(crown.userData.eaveCrestingPosts, 56);
    assert.equal(crown.userData.eaveCrestingPostsPerFace, 14);
    assert.equal(crown.userData.eaveCrestingXBracesPerFace, 13);
    const material = standard(crown);
    assert.ok(material.metalness >= .6, '金箔铁件');
    const bounds = new THREE.Box3().setFromObject(crown);
    assert.ok(bounds.max.y * METRES >= 96.3 - .01, '仍以塔顶金十字为最高点');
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

// 6. Ayrton Light 的四角各升起一根细金杆。
test('Ayrton Light 灯笼四角各有一根细金柱，共 4 根并高出灯笼顶', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    assert.equal(crown.userData.lanternCornerPinnacles, 4);
    const glow = named(model, 'c07-ayrton-glazing');
    const glowBounds = new THREE.Box3().setFromObject(glow);
    const crownBounds = new THREE.Box3().setFromObject(crown);
    assert.ok(crownBounds.max.y > glowBounds.max.y + .3, '金柱高出灯笼顶至少 3.5 m');
  });
});

// 7. 钟盘层四角各有一座金顶饰，落在（坐标由 4 个角点对称）。
test('钟盘层四角金顶饰 4 座，立在亮石基座上并高出圣乔治盾带', () => {
  withModel((model) => {
    const finials = named(model, 'c05-clock-corner-gold-finials');
    const bases = named(model, 'c05-clock-corner-pinnacle-bases');
    assert.equal(finials.userData.finialCount, 4);
    assert.equal(standard(finials).metalness, .8);
    const finialBox = new THREE.Box3().setFromObject(finials);
    const baseBox = new THREE.Box3().setFromObject(bases);
    const shields = named(model, 'c05-st-george-shields');
    const shieldBox = new THREE.Box3().setFromObject(shields);
    assert.ok(finialBox.max.y > shieldBox.max.y + .02);
    assert.ok(baseBox.min.y < finialBox.min.y && baseBox.max.y <= finialBox.min.y + .08);
    assert.ok(Math.abs(finialBox.max.x + finialBox.min.x) < .02, '四面四角对称');
    assert.ok(Math.abs(finialBox.max.z + finialBox.min.z) < .02);
  });
});

// 8. 钟盘正下方、铭文之下有一道小尖拱盲廊。
test('钟盘下方盲拱廊每面 11 个小尖拱（共 44 个），位于钟盘方框与檐带之间', () => {
  withModel((model) => {
    const arcade = named(model, 'c04-clock-stage-blind-arcade');
    assert.equal(arcade.userData.archesPerFace, 11);
    assert.equal(arcade.userData.archCount, 44);
    const material = standard(arcade);
    assert.ok(material.color.r < .3 && material.color.g < .3 && material.color.b < .3, '退入阴影的暗部');
    const bounds = new THREE.Box3().setFromObject(arcade);
    const dialBottom = named(model, 'c05-face-0-324-panes');
    assert.ok(bounds.max.y < new THREE.Box3().setFromObject(dialBottom).min.y, '在钟面下缘以下');
    assert.ok(bounds.min.y * METRES > 48 && bounds.max.y * METRES < 50);
  });
});

// 9. 圣乔治盾带上方是石质尖山花封檐。
test('圣乔治盾带上方有每面 9 座尖山花（共 36 座），石质尖顶高于盾徽', () => {
  withModel((model) => {
    const gables = named(model, 'c05-parapet-gable-cresting');
    assert.equal(gables.userData.gablesPerFace, 9);
    assert.equal(gables.userData.gableCount, 36);
    const material = standard(gables);
    assert.equal(material, standard(named(model, 'c05-clock-corner-pinnacle-bases')), '与钟盘亮石同一石质');
    assert.ok(material.color.r > material.color.b, '暖色石灰岩');
    const bounds = new THREE.Box3().setFromObject(gables);
    const shieldCenter = named(model, 'c05-st-george-shields').userData.bandCentre as number;
    assert.ok(bounds.min.y > shieldCenter + .03, '山花在盾带上缘以上');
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
    assert.ok(roofHsl.l > .08, '铸铁板屋面亮度');
    assert.ok(roofHsl.l > louverHsl.l + .05, '屋面明显浅于百叶');
    assert.ok(roofMaterial.metalness >= .2);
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
    assert.ok(Math.abs(material.emissiveIntensity - .15) < .001);
    model.applyNightGlow(1);
    assert.ok(Math.abs(material.emissiveIntensity - 1.55) < .001);
    assert.ok(material.emissive.r > .8 && material.emissive.g > .7, '暖白灯色');
  });
});

// 12. 罗马数字规范：12 枚，四写作 IIII；60 分刻度中每 5 分加粗。
test('钟面有 12 枚罗马数字且四写作 IIII，分钟圈 60 格、12 枚粗刻度', () => {
  withModel((model) => {
    const blue = named(model, 'c05-dial-bluework');
    assert.equal(blue.userData.romanNumeralsPerFace, 12);
    assert.equal(blue.userData.fourGlyph, 'IIII');
    assert.equal(blue.userData.minuteTicksPerFace, 60);
    assert.equal(blue.userData.coarseMinuteTicksPerFace, 12);
    assert.deepEqual(blue.userData.minuteRingRadii, [.789, .816, .887, .957, .993]);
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
      assert.equal(dial.userData.rosetteRadiusRatio, .58);
      assert.ok(dial.userData.paneCount - dial.userData.rosettePaneCount === 182, '外圈 182 片');
    }
  });
});

// 14. 塔身：4 段 × 每面 5 个主窗带，Y 形窗花和四叶饰板。
test('塔身四段每面 5 条主窗带，各段含 20 组 Y 形窗花与 20 组四叶饰板', () => {
  withModel((model) => {
    let previousTop = -Infinity;
    for (let section = 0; section < 4; section++) {
      const tracery = named(model, `c03-lancet-y-tracery-${section}`);
      const quatrefoils = named(model, `c03-quatrefoil-spandrels-${section}`);
      assert.equal(tracery.userData.lancetsPerFace, 5);
      assert.equal(tracery.userData.cuspedLancetCount, 20);
      assert.equal(quatrefoils.userData.quatrefoilsPerFace, 5);
      assert.equal(quatrefoils.userData.quatrefoilCount, 20);
      const wallBox = new THREE.Box3().setFromObject(named(model, `c03-stone-wall-${section}`));
      assert.ok(wallBox.min.y >= previousTop - .001, '四段塔身连续叠起不重叠');
      previousTop = wallBox.max.y;
      const traceryBox = new THREE.Box3().setFromObject(tracery);
      assert.ok(traceryBox.min.y >= wallBox.min.y && traceryBox.max.y <= wallBox.max.y);
    }
    assert.ok(previousTop * METRES < 52, '塔身在钟盘之下收束');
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
    assert.ok(white.r > .6 && white.g > .6 && white.b > .6, '乳白盾地');
    assert.ok(red.r > red.g * 2 && red.r > red.b * 2, '红十字');
    const shieldBox = new THREE.Box3().setFromObject(shield);
    assert.ok(shieldBox.min.y * METRES > 60, '在约 61 m 钟面上缘');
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
      assert.ok(Math.abs(center.y * METRES - 55) < .05);
      const horizontal = face % 2 === 0 ? size.x : size.z;
      assert.ok(Math.abs(horizontal * METRES - 7) < .07);
      if (face === 0) assert.ok(center.z > .4 && Math.abs(center.x) < .02);
      if (face === 1) assert.ok(center.x > .4 && Math.abs(center.z) < .02);
      if (face === 2) assert.ok(center.z < -.4 && Math.abs(center.x) < .02);
      if (face === 3) assert.ok(center.x < -.4 && Math.abs(center.z) < .02);
    }
  });
});

// 17. 塔顶金十字是最高点且保留 96.3 m 总高。
test('塔顶金十字保持 96.3 m 总高，是整座模型的最高点', () => {
  withModel((model) => {
    const crown = named(model, 'c08-gilded-crown-cresting');
    const crownBox = new THREE.Box3().setFromObject(crown);
    const rootBox = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(rootBox.max.y * METRES - 96.3) < .01);
    assert.ok(Math.abs(crownBox.max.y - rootBox.max.y) < 1e-6);
    const roof = named(model, 'c08-cast-iron-roof');
    assert.ok(crownBox.max.y > new THREE.Box3().setFromObject(roof).max.y + .5, '金十字高出铸铁尖顶');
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
