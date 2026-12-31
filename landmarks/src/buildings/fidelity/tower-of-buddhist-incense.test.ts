import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 颐和园佛香阁 · 现实建筑细节专项测试（v2 深度重做 · 2026-12-30）
 *
 * 现实依据：
 * - A01 北京市公园管理中心《颐和园佛香阁修复》：21 m 方形巨石台基。
 * - A02 刘永庚等 1984 近景摄影测量（1987 发表）：阁身总高 36.415 m（四段 10.225/7.555/5.975/12.660 m），
 *   八面三层四重檐两平座，8 根铁梨木通天柱。
 * - A03/A04：黄琉璃瓦、绿剪边、翠绿垂脊与脊兽；五踩/七踩/品字斗拱。
 * - A07/A08 及 Wikimedia Commons 实景照片（tower-potanin / tower-xiquinhosilva / luyken 系列）：
 *   45 m 级挺拔石台、实心菱形折返台阶（14+50+50=114 级/路）、三排黄绿琉璃菱格台缘饰带、
 *   台顶周匝游廊与南北歇山山门（南门「导养正性」）、庭院中央八角汉白玉须弥座与栏杆、
 *   贴金云纹平座挂檐板配朱红寻杖栏杆、顶层白格菱花窗、广口鎏金宝瓶宝珠顶与五匾两联。
 */

type Built = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'tower-of-buddhist-incense:';

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('tower-of-buddhist-incense');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`${PREFIX}${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D | THREE.Box3) {
  if (object instanceof THREE.Box3) return object;
  return new THREE.Box3().setFromObject(object);
}

function triangleCount(mesh: THREE.Mesh) {
  const g = mesh.geometry;
  return (g.index ? g.index.count : g.attributes.position.count) / 3;
}

function positionOf(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
}

function sectorCount(mesh: THREE.Mesh, divisions = 8) {
  const p = positionOf(mesh);
  const sectors = new Set<number>();
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i));
    sectors.add(((Math.round(a / ((Math.PI * 2) / divisions)) % divisions) + divisions) % divisions);
  }
  return sectors.size;
}

function maxRadiusInBand(mesh: THREE.Mesh, minY: number, maxY: number) {
  const p = positionOf(mesh);
  let maxR = 0;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < minY || y > maxY) continue;
    maxR = Math.max(maxR, Math.hypot(p.getX(i), p.getZ(i)));
  }
  return maxR;
}

test('实测口径：21 m、45 m 级挺拔方石台 + 36.415 m 阁身 = 57.415 m 通高', () => {
  withModel((model) => {
    const full = bounds(model.root);
    assert.ok(Math.abs(full.max.y - 5.7415) < 0.004, `通高应为 57.415 m（5.7415 u），实际 ${full.max.y.toFixed(4)}`);
    const platform = named(model, 'c01-battered-stone-platform');
    const platformTop = bounds(platform).max.y;
    assert.ok(Math.abs(platformTop - 2.1) < 0.004, `石台顶应为 21 m（2.1 u），实际 ${platformTop.toFixed(4)}`);
    assert.ok(
      Math.abs(full.max.y - platformTop - 3.6415) < 0.004,
      `阁身应为 36.415 m（3.6415 u），实际 ${(full.max.y - platformTop).toFixed(4)}`,
    );
    assert.equal(platform.userData.square, true);
    assert.ok((platform.userData.topWidth as number) >= 4.4 && (platform.userData.topWidth as number) <= 4.6,
      '实景台顶宽约 44–45 m，远宽于旧版 2.92 u 窄台');
    assert.ok((platform.userData.baseWidth as number) - (platform.userData.topWidth as number) <= 0.3,
      '实景为微收分挺拔石台，不再做夸张金字塔收分');
  });
});

test('八面三层四重檐：四个屋面壳体逐层收分，三层各 24 根廊柱（共 72 根）', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    assert.equal(roof.userData.tierCount, 4);
    assert.equal(roof.userData.sides, 8);
    const radii = roof.userData.eaveRadii as number[];
    assert.equal(radii.length, 4);
    for (let i = 1; i < radii.length; i++) assert.ok(radii[i] < radii[i - 1], '四重檐应逐层收分');
    assert.equal(sectorCount(roof), 8);

    const cols = named(model, 'c06-vermilion-peristyle-columns');
    assert.equal(cols.userData.columnsPerStory, 24);
    assert.equal(cols.userData.columnCount, 72);
    const ring = cols.userData.ringRadii as number[];
    assert.equal(ring.length, 3);
    assert.ok(ring[0] > ring[1] && ring[1] > ring[2]);
    assert.ok(triangleCount(cols) > 2000);
  });
});

test('黄琉璃瓦、绿剪边与翠绿垂脊：四重檐绿釉包边，8 条垂脊与脊兽均为翠绿琉璃', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    const trim = named(model, 'c09-green-glazed-eave-trim');
    const ridges = named(model, 'c10-octagonal-hip-ridges');
    const roofMat = roof.material as THREE.MeshStandardMaterial;
    const trimMat = trim.material as THREE.MeshStandardMaterial;
    const ridgeMat = ridges.material as THREE.MeshStandardMaterial;
    assert.ok(roofMat.color.r > roofMat.color.g && roofMat.color.g > roofMat.color.b, '屋面主瓦应为黄釉');
    assert.ok(trimMat.color.g > trimMat.color.r && trimMat.color.g > trimMat.color.b, '檐边应为翠绿釉');
    assert.ok(ridgeMat.color.g > ridgeMat.color.r && ridgeMat.color.g > ridgeMat.color.b, '实景垂脊与脊兽应为翠绿琉璃');
    assert.equal(ridges.userData.ridges, 32, '4 重檐 × 8 面 = 32 条垂脊');
    assert.ok(roofMat.metalness < 0.1 && roofMat.roughness < 0.5);
    const rb = bounds(roof);
    const tb = bounds(trim);
    assert.ok(tb.max.x - tb.min.x > rb.max.x - rb.min.x + 0.08, '绿剪边应包住檐口外缘');
    assert.ok(tb.min.y < rb.min.y, '绿剪边应下沿至金瓦面以下的檐口');
    assert.equal(trim.userData.tiers, 4);
  });
});

test('宝顶为广口鎏金宝瓶/宝珠式：饱满圆润收顶，通高 57.415 m', () => {
  withModel((model) => {
    const trim = named(model, 'c09-green-glazed-eave-trim');
    const eaveDiameter = maxRadiusInBand(trim, 4.94, 5.20) * 2;
    assert.ok(eaveDiameter > 2.30 && eaveDiameter < 2.55, `上檐外缘口径应约 2.42 u，实际 ${eaveDiameter.toFixed(3)}`);
    const finial = named(model, 'c11-gilded-baoding-finial');
    const fb = bounds(finial);
    const heightRatio = (fb.max.y - fb.min.y) / eaveDiameter;
    assert.ok(heightRatio > 0.13 && heightRatio < 0.22,
      `宝顶高/上檐口径实际 ${heightRatio.toFixed(3)}`);
    const bulbDiameter = maxRadiusInBand(finial, 5.48, 5.7415) * 2;
    const bulbRatio = bulbDiameter / eaveDiameter;
    assert.ok(bulbRatio > 0.085 && bulbRatio < 0.13,
      `宝珠最大径/上檐口径实际 ${bulbRatio.toFixed(3)}`);
    assert.ok(Math.abs(fb.max.y - 5.7415) < 0.003, '宝顶顶端即通高 57.415 m');
    const mat = finial.material as THREE.MeshStandardMaterial;
    assert.ok(mat.metalness > 0.6 && mat.roughness < 0.4);
    assert.equal(finial.userData.profile, 'gourd-baoding');
  });
});

test('逐层南面三块横匾「云外天香」「气象昭回」「式延风教」：深黑蓝地金框、逐层升高', () => {
  withModel((model) => {
    const inscriptions = ['云外天香', '气象昭回', '式延风教'];
    const centers: number[] = [];
    const widths: number[] = [];
    for (let i = 0; i < 3; i++) {
      const plaque = named(model, `c08-horizontal-plaque-${i + 1}`);
      assert.equal(plaque.userData.inscription, inscriptions[i]);
      assert.equal(plaque.userData.orientation, 'horizontal');
      const b = bounds(plaque);
      const c = b.getCenter(new THREE.Vector3());
      assert.ok(c.z > 0.9 && Math.abs(c.x) < 0.01);
      const mat = plaque.material as THREE.MeshStandardMaterial;
      assert.ok(mat.color.b > mat.color.r && mat.color.r < 0.15, '匾地应为深黑蓝');
      centers.push(c.y);
      widths.push(b.max.x - b.min.x);
    }
    assert.ok(centers[0] < centers[1] && centers[1] < centers[2]);
    assert.ok(widths[0] > widths[1] && widths[1] > widths[2]);
    const frameMat = named(model, 'c08-plaque-gilt-frames').material as THREE.MeshStandardMaterial;
    assert.ok(frameMat.color.r > frameMat.color.g && frameMat.color.g > frameMat.color.b);
    assert.ok(triangleCount(named(model, 'c08-plaque-gilt-frames')) > 60);
  });
});

test('顶层陡匾「佛香阁」：竖式蓝地金框，高于三块横匾', () => {
  withModel((model) => {
    const vp = named(model, 'c08-vertical-foxiangge-plaque');
    assert.equal(vp.userData.inscription, '佛香阁');
    assert.equal(vp.userData.orientation, 'vertical');
    const b = bounds(vp);
    const center = b.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(center.x) < 0.01 && center.z > 0.5 && center.z < 1.0);
    assert.ok(b.max.y - b.min.y > (b.max.x - b.min.x) * 2.2);
    const topHorizontal = bounds(named(model, 'c08-horizontal-plaque-3')).getCenter(new THREE.Vector3()).y;
    assert.ok(center.y > topHorizontal);
    const frame = named(model, 'c08-vertical-foxiangge-frame');
    const fb = bounds(frame);
    assert.ok(fb.max.y > b.max.y && fb.min.y < b.min.y);
  });
});

test('四重檐下顶层短墙设白色菱花小窗：八面各四扇，共 32 扇', () => {
  withModel((model) => {
    const windows = named(model, 'c10-attic-white-lattice-windows');
    assert.equal(windows.userData.windowCount, 32);
    assert.equal(windows.userData.faces, 8);
    assert.equal(windows.userData.perFace, 4);
    const mat = windows.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > 0.65 && mat.color.g > 0.6 && mat.color.b > 0.5);
    const b = bounds(windows);
    assert.ok(b.min.y > 4.64 && b.max.y < 4.94, `白格窗应位于挺拔的顶层短墙内，实际 y=${b.min.y.toFixed(3)}..${b.max.y.toFixed(3)}`);
    assert.equal(sectorCount(windows), 8);
    assert.ok(Math.abs(triangleCount(windows) / 12 - 32 * 8) < 1);
    assert.equal(named(model, 'c10-attic-lattice-glazing').userData.windowCount, 32);
  });
});

test('两层平座结构纠正：下承贴金云纹挂檐板，上设朱红寻杖栏杆（修正旧版颜色反转）', () => {
  withModel((model) => {
    const apron = named(model, 'c07-gilt-carved-balcony-panels');
    const reliefs = named(model, 'c07-balcony-cloud-scrolls');
    const rail = named(model, 'c07-octagonal-veranda-balconies');
    assert.equal(apron.userData.panelCount, 16);
    assert.equal(apron.userData.stories, 2);
    assert.equal(rail.userData.color, 'vermilion');
    const am = apron.material as THREE.MeshStandardMaterial;
    assert.ok(am.color.r > am.color.g && am.color.g > am.color.b && am.color.r > 0.35, '平座挂檐板应为贴金土黄');
    const rm = rail.material as THREE.MeshStandardMaterial;
    assert.ok(rm.color.r > rm.color.g * 1.8 && rm.color.r > rm.color.b * 1.8, '平座栏杆应为朱红漆（旧版误作金色）');
    assert.ok((reliefs.userData.cloudCount as number) >= 128, '挂檐板应设浮雕如意云纹框');
    const b = bounds(apron);
    assert.ok(b.min.y > 3.25 && b.max.y < 4.25);
    assert.equal(sectorCount(apron), 8);
  });
});

test('南向实心石砌大菱形折返台阶：14 + 50 + 50 = 114 级/路，横跨南壁直落 y=0', () => {
  withModel((model) => {
    const stairs = named(model, 'c03-south-hillside-staircases');
    assert.equal(stairs.userData.stepsPerPath, 114);
    assert.equal(stairs.userData.entrySteps, 14);
    assert.equal(stairs.userData.stepsPerFlight, 50);
    assert.equal(stairs.userData.flights, 4);
    assert.equal(stairs.userData.shape, 'solid-diamond-switchback');
    const b = bounds(stairs);
    assert.ok(Math.abs(b.min.y) < 0.004, '实心菱形石砌坡台应直落地面 y=0');
    assert.ok(b.max.y >= 2.09 && b.max.y <= 2.22, `最高一级及斜向琉璃栏墙背板应高于 21 m 台顶并低于压顶，实际 ${b.max.y.toFixed(3)}`);
    assert.ok(Math.abs(b.min.x + b.max.x) < 0.01, '菱形台阶左右对称');
    assert.ok(b.max.x - b.min.x > 4.4, '实景大菱形台阶横跨几乎整面 45 m 南壁');
    assert.ok(b.max.z > 2.95 && b.max.z <= 3.15);
    assert.equal(model.root.getObjectByName(`${PREFIX}c03-south-portal-recess`), undefined);
  });
});

test('台基顶缘三排黄绿琉璃菱格饰带四面闭合，配绿釉压顶', () => {
  withModel((model) => {
    const gold = named(model, 'c02-glazed-diamond-frieze-gold');
    const green = named(model, 'c02-glazed-diamond-frieze-green');
    assert.equal(gold.userData.bandRows, 3);
    assert.equal(green.userData.bandRows, 3);
    assert.ok((gold.userData.diamondCount as number) >= 300);
    assert.ok((green.userData.diamondCount as number) >= 300);
    const gm = gold.material as THREE.MeshStandardMaterial;
    const grm = green.material as THREE.MeshStandardMaterial;
    assert.ok(gm.color.r > gm.color.g && gm.color.g > gm.color.b);
    assert.ok(grm.color.g > grm.color.r && grm.color.g > grm.color.b);
    const b = bounds(gold).union(bounds(green));
    assert.ok(b.min.y > 1.9 && b.max.y <= 2.11);
    assert.ok(b.max.x - b.min.x > 4.4 && b.max.z - b.min.z > 4.4, '饰带应绕 45 m 台基四面闭合');
    assert.equal(sectorCount(gold), 8);
  });
});

test('台阶护栏为黄绿琉璃菱格与绿釉压顶，顺斜坡贯通至角台与顶平台', () => {
  withModel((model) => {
    const gold = named(model, 'c03-stair-glazed-rails-gold');
    const green = named(model, 'c03-stair-glazed-rails-green');
    const total = (gold.userData.tileCount as number) + (green.userData.tileCount as number);
    assert.ok(total >= 240);
    const b = bounds(gold).union(bounds(green));
    assert.ok(b.min.z > 2.2 && b.max.z <= 3.15, `台阶护栏 z 范围实际 ${b.min.z.toFixed(3)}..${b.max.z.toFixed(3)}`);
    assert.ok(b.min.y < 0.4 && b.max.y > 2.2);
  });
});

test('台顶周匝游廊与南北三间歇山山门「导养正性」', () => {
  withModel((model) => {
    const walls = named(model, 'c13-perimeter-veranda-walls');
    const cols = named(model, 'c13-perimeter-veranda-columns');
    const lattice = named(model, 'c13-perimeter-veranda-lattice');
    const soffits = named(model, 'c13-perimeter-veranda-soffits');
    const roofGold = named(model, 'c13-perimeter-veranda-roof-gold');
    const roofGreen = named(model, 'c13-perimeter-veranda-roof-green');
    const plaque = named(model, 'c13-south-gatehouse-plaque');
    assert.equal(plaque.userData.inscription, '导养正性');
    assert.equal(sectorCount(walls, 4), 4);
    assert.equal(sectorCount(cols, 4), 4);
    assert.equal(sectorCount(lattice, 4), 4);
    assert.ok(triangleCount(soffits) > 100, '游廊与山门应设封闭望板');
    assert.ok(bounds(roofGold).max.x - bounds(roofGold).min.x > 4.2);
    assert.ok(bounds(roofGreen).max.y > 2.7, '山门脊高应明显高出游廊');
  });
});

test('三层每层 24 根朱红廊柱，配汉白玉柱础，合计 72 根/72 础', () => {
  withModel((model) => {
    const cols = named(model, 'c06-vermilion-peristyle-columns');
    const bases = named(model, 'c06-column-marble-bases');
    assert.equal(cols.userData.columnCount, 72);
    assert.equal(cols.userData.columnsPerStory, 24);
    assert.equal(bases.userData.baseCount, 72);
    const cm = cols.material as THREE.MeshStandardMaterial;
    assert.ok(cm.color.r > cm.color.g * 1.6 && cm.color.r > cm.color.b * 1.6);
    const bm = bases.material as THREE.MeshStandardMaterial;
    assert.ok(bm.color.r > 0.7 && bm.color.g > 0.65 && bm.color.b > 0.55);
    const b = bounds(cols);
    assert.ok(b.max.y < 4.6 && b.min.y >= 2.29);
  });
});

test('每面三开间、每间四扇隔扇：共 72 樘窗、288 道扇缝，夜间窗纸会亮', () => {
  withModel((model) => {
    const windows = named(model, 'c06-lattice-sanctuary-glazing');
    const muntins = named(model, 'c07-lattice-window-muntins');
    assert.equal(windows.userData.windowCount, 72);
    assert.equal(windows.userData.baysPerFace, 3);
    assert.equal(windows.userData.leavesPerBay, 4);
    assert.equal(muntins.userData.leafCount, 288);
    assert.equal(sectorCount(windows), 8);
    const mat = windows.material as THREE.MeshStandardMaterial;
    model.applyNightGlow(0);
    const day = mat.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(mat.emissiveIntensity > day * 5);
  });
});

test('檐椽青绿彩画与瓦垄：四重檐共 576 根青绿檐椽与 576 条收敛筒瓦垄，配封闭望板', () => {
  withModel((model) => {
    const rafters = named(model, 'c08-eave-rafters');
    const soffits = named(model, 'c08-eave-soffits');
    assert.equal(rafters.userData.rafterCount, 576);
    assert.equal(rafters.userData.painted, 'qinglv');
    const rm = rafters.material as THREE.MeshStandardMaterial;
    assert.ok(rm.color.g > rm.color.r && rm.color.g > rm.color.b);
    assert.ok(triangleCount(soffits) >= 64, '四重檐底应有封闭望板防止仰视漏天');
    const ribs = named(model, 'c09-glazed-tile-ribs');
    assert.equal(ribs.userData.ribsPerSide, 18);
    assert.equal(ribs.userData.tubes, 576);
    assert.equal(ribs.material, named(model, 'c09-four-tier-yellow-glazed-roofs').material);
  });
});

test('四重檐红地金线回纹带与柱头金线雀替（160 件）', () => {
  withModel((model) => {
    const huiwen = named(model, 'c08-eave-gilt-huiwen');
    assert.equal(huiwen.userData.motifSeries, 4);
    assert.ok((huiwen.userData.huiwenMotifs as number) >= 128);
    const mat = huiwen.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > mat.color.g && mat.metalness > 0.5);
    const fascia = named(model, 'c08-eave-vermillion-fascia');
    assert.equal(fascia.userData.bandCount, 4);
    assert.equal(sectorCount(huiwen), 8);

    const queti = named(model, 'c08-gilt-que-ti-brackets');
    assert.equal(queti.userData.pieces, 160);
    assert.equal(queti.userData.columns, 72);
    assert.ok((queti.material as THREE.MeshStandardMaterial).metalness > 0.5);
  });
});

test('首层正南中轴两柱悬慈禧御笔楹联', () => {
  withModel((model) => {
    const boards = named(model, 'c06-south-column-couplet-boards');
    assert.equal(boards.userData.boardCount, 2);
    assert.deepEqual(boards.userData.couplets, ['鉴映群形润生万物', '贯穿青琐萦带紫房']);
    const b = bounds(boards);
    assert.ok(b.min.z > 1.1 && b.min.x < -0.1 && b.max.x > 0.1);
  });
});

test('汉白玉栏杆移回正确位置：围合庭院中央八角须弥座（y = 2.30），留南北踏步开口', () => {
  withModel((model) => {
    const bal = named(model, 'c02-platform-marble-balustrade');
    assert.equal(bal.userData.onStylobate, true);
    assert.ok(Math.abs((bal.userData.topPlatformY as number) - 2.30) < 0.001);
    const b = bounds(bal);
    assert.ok(Math.abs(b.min.y - 2.10) < 0.01, '南北登台踏步应从庭院地面 y=2.10 升至须弥座');
    assert.ok(b.max.x < 1.55 && b.min.x > -1.55, '汉白玉栏杆应在须弥座边缘，而非外侧 45 m 石台边');
    assert.equal(sectorCount(bal), 8);
  });
});

test('A02 四段檐高 10.225/7.555/5.975/12.660 m 与阁内 8 根通天铁梨木柱', () => {
  withModel((model) => {
    const roof = named(model, 'c09-four-tier-yellow-glazed-roofs');
    const eaveY = roof.userData.eaveY as number[];
    const expected = [3.1225, 3.878, 4.4755];
    for (let i = 0; i < expected.length; i++) {
      assert.ok(Math.abs(eaveY[i] - expected[i]) < 0.004,
        `第 ${i + 1} 檐口下沿应为 ${expected[i]} u，实际 ${eaveY[i].toFixed(4)}`);
    }
    const top = bounds(model.root).max.y;
    const segments = [eaveY[0] - 2.1, eaveY[1] - eaveY[0], eaveY[2] - eaveY[1], top - eaveY[2]].map((v) => v * 10);
    const expectedSegs = [10.225, 7.555, 5.975, 12.660];
    for (let i = 0; i < expectedSegs.length; i++) {
      assert.ok(Math.abs(segments[i] - expectedSegs[i]) < 0.04);
    }

    const cols = named(model, 'c12-interior-ironwood-columns');
    assert.equal(cols.userData.interiorColumnCount, 8);
    assert.equal(cols.userData.ringRadius, 0.62);
    assert.equal(cols.userData.estimate, true);
    const cb = bounds(cols);
    assert.ok(Math.abs(cb.min.y - 2.30) < 0.005);
    assert.ok(cb.max.y - cb.min.y > 2.4);
    assert.equal(sectorCount(cols, 8), 8);
  });
});
