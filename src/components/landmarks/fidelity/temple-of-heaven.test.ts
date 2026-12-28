import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

const UNIT = 10.36 / 90.3;
const ALTAR_TOP = 5.2 * UNIT;
const HALL_TOP = 36.8 * UNIT;

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('temple-of-heaven');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`temple-of-heaven:${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function vertexCount(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position').count;
}

function triangleCount(mesh: THREE.Mesh) {
  const index = mesh.geometry.index;
  return index ? index.count / 3 : mesh.geometry.getAttribute('position').count / 3;
}

test('祈谷坛三层按 90.3／79.3／68.2 m 收分，坛高 5.2 m 且上下层直接相接', () => {
  withModel((model) => {
    const diameters = [90.3, 79.3, 68.2];
    let previous = Infinity;
    for (const [index, diameter] of diameters.entries()) {
      const tier = bounds(named(model, `c01-platform-${index + 1}`));
      const width = tier.max.x - tier.min.x;
      const depth = tier.max.z - tier.min.z;
      assert.ok(Math.abs(width - diameter * UNIT) < .004,
        `第 ${index + 1} 层直径 ${width.toFixed(3)} 应接近 ${(diameter * UNIT).toFixed(3)}`);
      assert.ok(Math.abs(width - depth) < .002, '圆坛平面应为正圆');
      assert.ok(width < previous, '三层圆坛直径应逐层收小');
      previous = width;
    }
    const top = bounds(named(model, 'c01-platform-3')).max.y;
    assert.ok(Math.abs(top - ALTAR_TOP) < .001, `坛顶标高 ${top.toFixed(4)} 应为 5.2 m`);
    for (let index = 1; index < 3; index++) {
      const upper = bounds(named(model, `c01-platform-${index + 1}`));
      const lower = bounds(named(model, `c01-platform-${index}`));
      assert.ok(Math.abs(upper.min.y - lower.max.y) < .001, '上一层坛体应直接落在下一层坛面');
    }
  });
});

test('三层坛面满铺金砖：每层为一整圈砖环，而不是只铺南半圈', () => {
  withModel((model) => {
    for (let tier = 1; tier <= 3; tier++) {
      const paving = named(model, `c01-gold-brick-paving-${tier}`);
      assert.equal(paving.userData.fullCircle, true);
      const b = bounds(paving);
      assert.ok(Math.abs((b.max.x - b.min.x) - (b.max.z - b.min.z)) < .005, '金砖环带应四向对称');
      assert.ok(Math.abs(b.min.x + b.max.x) < .01 && Math.abs(b.min.z + b.max.z) < .01,
        '环带应围绕坛心 360° 闭合');
      assert.ok(b.max.x - b.min.x > paving.userData.innerRadius * 2, '环带外径应大于下一层坛径');
      assert.ok(vertexCount(paving) > 400, '完整砖环应有足够细分');
    }
    assert.equal(model.root.getObjectByName('temple-of-heaven:c01-south-square-brick-paving'), undefined,
      '只铺南半圈的旧砖面应已由整圈砖环替换');
  });
});

test('每层栏板 108 块、望柱 116 根：按文物资料“各层栏板数均为一百零八块”', () => {
  withModel((model) => {
    for (let tier = 1; tier <= 3; tier++) {
      const rails = named(model, `c02-rails-${tier}`);
      assert.equal(rails.userData.bayCount, 108);
      const perSide = rails.userData.baysPerSide as number[];
      assert.equal(perSide.length, 8, '八出陛把每层栏板分成八段');
      assert.equal(perSide.reduce((sum, count) => sum + count, 0), 108);
      assert.equal(vertexCount(rails), 108 * 3 * 24, '每块栏板对应地栿、栏板与上枋三件');
      assert.equal(named(model, `c02-posts-${tier}`).userData.postCount, 108 + 8,
        '栏板两端望柱加八处陛口望柱');
      assert.equal(named(model, `c02-drains-${tier}`).userData.count, 108 + 8,
        '每根望柱下各出水嘴一件');
    }
  });
});

test('望柱头分三层雕刻：下层朵云、中层凤首、上层盘龙，顶端高度逐层递增', () => {
  withModel((model) => {
    const motifs = ['cloud', 'phoenix', 'dragon'];
    const heads = [.052, .090, .096];
    let previous = 0;
    for (let tier = 1; tier <= 3; tier++) {
      const posts = named(model, `c02-posts-${tier}`);
      assert.equal(posts.userData.postHead, motifs[tier - 1]);
      const b = bounds(posts);
      const height = b.max.y - b.min.y;
      assert.ok(Math.abs(height - (.128 + heads[tier - 1])) < .005,
        `第 ${tier} 层望柱总高 ${height.toFixed(3)} 应等于柱身加该层望柱头`);
      assert.ok(height > previous, '望柱头应逐层加高，上层盘龙最高');
      previous = height;
    }
  });
});

test('望柱下排水嘴三层各不相同：下层朵云、中层凤首、上层螭首（龙头）', () => {
  withModel((model) => {
    const heads = ['cloud', 'phoenix', 'dragon'];
    const heights = [.028, .0376, .0484];
    for (let tier = 1; tier <= 3; tier++) {
      const drains = named(model, `c02-drains-${tier}`);
      assert.equal(drains.userData.head, heads[tier - 1]);
      assert.equal(drains.userData.count, 116);
      const b = bounds(drains);
      assert.ok(Math.abs(b.max.y - b.min.y - heights[tier - 1]) < .002,
        `第 ${tier} 层出水兽首断面高度 ${(b.max.y - b.min.y).toFixed(4)} 应与该层纹样一致`);
      assert.ok(b.max.x > bounds(named(model, `c01-platform-${tier}`)).max.x + .05,
        '排水嘴应自坛缘向外挑出');
    }
  });
});

test('丹陛石雕只设正南正北：下层祥云、中层双凤、上层双龙山海纹', () => {
  withModel((model) => {
    const motifs = ['clouds', 'phoenixes', 'dragons'];
    for (let tier = 1; tier <= 3; tier++) {
      for (const side of [0, 4]) {
        const carving = named(model, `c03-danbi-carving-${tier}-${side}`);
        assert.equal(carving.userData.motif, motifs[tier - 1]);
        assert.equal(carving.userData.tier, tier);
        assert.equal(carving.userData.side, side);
        assert.ok(vertexCount(carving) > 80, '丹陛面应有可辨的浅浮雕起伏');
      }
      for (const side of [1, 2, 3, 5, 6, 7]) {
        assert.equal(model.root.getObjectByName(`temple-of-heaven:c03-danbi-carving-${tier}-${side}`),
          undefined, '丹陛石雕只设南北正中，其余六面不设');
      }
    }
    const counts = new Set([1, 2, 3].map((tier) => triangleCount(named(model, `c03-danbi-carving-${tier}-0`))));
    assert.equal(counts.size, 3, '三层丹陛石雕应各有不同的纹样构图');
  });
});

test('垂带石栏杆分节设望柱：南北三出陛四边、其余两边的每边三根，共 180 根', () => {
  withModel((model) => {
    let total = 0;
    for (let tier = 1; tier <= 3; tier++) {
      for (let side = 0; side < 8; side++) {
        const edges = side % 4 === 0 ? 4 : 2;
        const balusters = named(model, `c03-stair-balusters-${tier}-${side}`);
        assert.equal(balusters.userData.edges, edges);
        assert.equal(balusters.userData.postCount, edges * 3);
        const b = bounds(balusters);
        assert.ok(b.max.y - b.min.y > .2, '望柱应沿垂带石斜坡分上中下布置');
        total += balusters.userData.postCount as number;
      }
    }
    assert.equal(total, 180);
  });
});

test('木构柱网 4＋12＋12 共 28 根：龙井柱最高、金柱次之、檐柱最矮', () => {
  withModel((model) => {
    const rings: [string, number, number][] = [
      ['c04-longjing-columns', 4, 19.2 * UNIT],
      ['c05-jinzhu-columns', 12, 1.38],
      ['c06-eave-columns', 12, .736],
    ];
    let total = 0;
    let previousRadius = 0;
    let previousHeight = Infinity;
    for (const [name, count, height] of rings) {
      const columns = named(model, name);
      assert.equal(columns.userData.columnCount, count);
      assert.equal(columns.userData.columnHeight + .04, height, `${name} 柱高应含柱础以上的净高口径`);
      assert.ok(columns.userData.ringRadius > previousRadius, '三环柱网半径应逐环加大');
      assert.ok(columns.userData.columnHeight < previousHeight, '四根龙井柱应最高');
      previousRadius = columns.userData.ringRadius as number;
      previousHeight = columns.userData.columnHeight as number;
      total += count;
    }
    assert.equal(total, 28, '4＋12＋12 共 28 根楠木柱');
    assert.ok(Math.abs(named(model, 'c06-eave-columns').userData.ringRadius - 24.2 * UNIT / 2) < .001,
      '外檐柱圈直径应为 24.2 m，而不是屋面总直径 32.7 m');
  });
});

test('三重攒尖屋檐逐层收分，下檐外径对应 32.7 m 口径', () => {
  withModel((model) => {
    const diameters = [1, 2, 3].map((tier) => {
      const b = bounds(named(model, `c09-roof-shell-${tier}`));
      return b.max.x - b.min.x;
    });
    assert.ok(Math.abs(diameters[0] / UNIT - 32.72) < .6,
      `下檐外径 ${(diameters[0] / UNIT).toFixed(2)} m 应接近 32.72 m（含瓦口收边）`);
    assert.ok(diameters[1] < diameters[0] && diameters[2] < diameters[1], '三重檐应逐层收分');
    assert.ok(diameters[1] / diameters[0] > .78 && diameters[1] / diameters[0] < .88);
    assert.ok(diameters[2] / diameters[1] > .72 && diameters[2] / diameters[1] < .84);
    for (let tier = 1; tier <= 3; tier++) {
      const shell = named(model, `c09-roof-shell-${tier}`);
      assert.ok(shell.userData.eaveRadius > 0 && shell.userData.crownHeight > 0);
    }
  });
});

test('三重檐屋面做举折凹曲：近脊处陡、近檐处缓，不是直线攒尖', () => {
  withModel((model) => {
    for (let tier = 1; tier <= 3; tier++) {
      const shell = named(model, `c09-roof-shell-${tier}`);
      const b = bounds(shell);
      const maxR = (b.max.x - b.min.x) / 2;
      const position = shell.geometry.getAttribute('position');
      let minR = Infinity;
      for (let index = 0; index < position.count; index++) {
        minR = Math.min(minR, Math.hypot(position.getX(index), position.getZ(index)));
      }
      const ray = new THREE.Raycaster();
      const samples: { r: number; y: number }[] = [];
      for (let k = 0; k < 9; k++) {
        const r = THREE.MathUtils.lerp(minR, maxR, .22 + k * .075);
        ray.set(new THREE.Vector3(r, 10, 0), new THREE.Vector3(0, -1, 0));
        const hit = ray.intersectObject(shell, false)[0];
        assert.ok(hit, `第 ${tier} 层屋面在 r=${r.toFixed(2)} 处应命中瓦面`);
        samples.push({ r, y: hit.point.y });
      }
      const slope = (index: number) =>
        Math.abs((samples[index + 1].y - samples[index].y) / (samples[index + 1].r - samples[index].r));
      const steep = (slope(0) + slope(1) + slope(2)) / 3;
      const shallow = (slope(5) + slope(6) + slope(7)) / 3;
      assert.ok(steep > shallow * 1.2,
        `第 ${tier} 层近脊坡度 ${steep.toFixed(2)} 应明显陡于近檐坡度 ${shallow.toFixed(2)}`);
    }
  });
});

test('鎏金宝顶按实景比例嵌入：高约为上檐口径五分之一，宝珠宽约 0.22，通高仍 36.8 m', () => {
  withModel((model) => {
    const topEave = bounds(named(model, 'c09-roof-shell-3'));
    const eaveWidth = topEave.max.x - topEave.min.x;
    const socket = bounds(named(model, 'c12-blue-finial-socket'));
    const neck = bounds(named(model, 'c12-lotus-and-neck'));
    const bulb = bounds(named(model, 'c12-gilt-copper-bulb'));
    const finial = new THREE.Box3().union(socket).union(neck).union(bulb);
    // socket 的 .08 u 下延裙缘是埋入屋面的锚固段，不参与“可见宝顶”比例；
    // 可见高从顶层屋面最高点（攒尖顶）量到宝珠顶，与原测试的 5 m 口径一致。
    const height = finial.max.y - topEave.max.y;
    assert.ok(height / eaveWidth > .19 && height / eaveWidth < .23,
      `屋面以上宝顶高 ${height.toFixed(3)} 应约为上檐口径的 1/5，实际 ${(height / eaveWidth).toFixed(3)}`);
    const bulbWidth = bulb.max.x - bulb.min.x;
    assert.ok(bulbWidth / eaveWidth > .075 && bulbWidth / eaveWidth < .105,
      `宝珠直径应为上檐口径约 0.09，实际 ${(bulbWidth / eaveWidth).toFixed(3)}`);
    assert.ok(Math.abs(finial.max.y - HALL_TOP) < .002, '宝顶顶端应为 36.8 m 通高');
    assert.ok(Math.abs(bounds(model.root).max.y - HALL_TOP) < .002);
    assert.ok(socket.min.y < neck.min.y && neck.min.y < bulb.min.y, '蓝釉收口、鎏金莲座、铜宝珠应依次叠置');
  });
});

test('三层檐口红板饰金线回纹：空心方框套方心，密度与檐径相称', () => {
  withModel((model) => {
    for (let tier = 1; tier <= 3; tier++) {
      const fascia = named(model, `c10-eave-gilt-fascia-${tier}`);
      assert.equal(fascia.userData.pattern, 'huiwen');
      const count = fascia.userData.motifCount as number;
      const width = fascia.userData.motifWidth as number;
      const r = fascia.userData.eaveRadius as number;
      assert.ok(width > .012 && width < .03);
      const coverage = count * width / (2 * Math.PI * (r - .03));
      assert.ok(coverage > .2 && coverage < .32,
        `第 ${tier} 层回纹覆盖率 ${coverage.toFixed(2)} 应接近实景连续金带`);
      assert.ok(triangleCount(fascia) > count * 2, '每枚回纹应含套框与方心两件');
      const b = bounds(fascia);
      assert.ok(Math.abs(b.max.y - b.min.y - .015) < .002, '回纹带高约 0.13 m');
    }
    const counts = [1, 2, 3].map((tier) => named(model, `c10-eave-gilt-fascia-${tier}`).userData.motifCount as number);
    assert.ok(counts[0] > counts[1] && counts[1] > counts[2], '回纹枚数应随檐径递减');
  });
});

test('瓦当与滴水推到翘檐最外缘，突出于屋面轮廓之外', () => {
  withModel((model) => {
    for (let tier = 1; tier <= 3; tier++) {
      const ends = named(model, `c09-tile-ends-and-drips-${tier}`);
      const shell = named(model, `c09-roof-shell-${tier}`);
      const eaveRadius = (bounds(shell).max.x - bounds(shell).min.x) / 2;
      const tileRadius = (bounds(ends).max.x - bounds(ends).min.x) / 2;
      assert.ok(tileRadius > eaveRadius + .008 && tileRadius < eaveRadius + .03,
        `第 ${tier} 层瓦当应突出瓦口并露出卷檐（修后约 0.012），实际 ${(tileRadius - eaveRadius).toFixed(3)}`);
      const eave = shell.userData.eaveY as number;
      const eb = bounds(ends);
      assert.ok(eb.max.y > eave + .005 && eb.max.y < eave + .03);
      assert.ok(eb.min.y < eave && eb.min.y > eave - .03);
      assert.ok((ends.userData.tileCount as number) > 60);
    }
  });
});

test('“祈年殿”金匾有莲瓣波边、两侧透雕云龙与火焰宝珠匾额，金框宽高超出平板框', () => {
  withModel((model) => {
    const frame = named(model, 'c11-gilt-plaque-frame');
    const scallops = named(model, 'c11-plaque-frame-scallops');
    const dragons = named(model, 'c11-plaque-frame-dragons');
    const crest = named(model, 'c11-plaque-frame-crest');
    assert.equal(scallops.userData.scallopCount, 28);
    assert.equal(dragons.userData.dragonCount, 9);
    assert.deepEqual(dragons.userData.dragonLayout, { top: 3, bottom: 2, left: 2, right: 2 });
    const fb = bounds(frame);
    const sb = bounds(scallops);
    assert.ok(sb.max.x - sb.min.x > fb.max.x - fb.min.x + .015, '莲瓣波边应超出平板金框');
    assert.ok(sb.max.y > fb.max.y && sb.min.y < fb.min.y, '波边应上下超出平板金框');
    assert.ok(Math.abs(sb.min.x + sb.max.x) < .01, '两侧莲瓣应左右对称');
    const db = bounds(dragons);
    const midY = (fb.min.y + fb.max.y) / 2;
    assert.ok(db.max.y > midY + .11, '上部应有三条龙');
    assert.ok(db.min.y < midY - .11, '下部应有两条龙');
    assert.ok(db.min.x < -.12 && db.max.x > .12, '左右两条云龙应分别盘于匾框两侧');
    const cb = bounds(crest);
    assert.ok(cb.max.y > fb.max.y + .01, '火焰宝珠匾额应高出门楣金框');
    assert.ok(cb.max.y < (named(model, 'c09-roof-shell-3').userData.eaveY as number) - .0005,
      '匾额顶部不应穿入上檐瓦面');
  });
});

test('外檐十二开间：南面居中三间五抹隔扇、其余九间三抹槛窗，北面正中不设门', () => {
  withModel((model) => {
    const leaves = named(model, 'c08-leaf-and-sill-panels');
    const frames = named(model, 'c08-door-frames-and-threshold');
    assert.equal(leaves.userData.bayCount, 12);
    assert.equal(leaves.userData.leavesPerBay, 4);
    assert.deepEqual(leaves.userData.doorBays, [0, 1, 11]);
    assert.deepEqual(leaves.userData.windowBays, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(frames.userData.bayCount, 12);
    const b = bounds(frames);
    assert.ok(b.max.x - b.min.x > 2.5 && b.max.z - b.min.z > 2.5, '十二间应绕成完整圆周');
    // 十二间均分：柱间门框顶点的方位角应落在十二个 30° 扇区内。
    const position = frames.geometry.getAttribute('position');
    const sectors = new Set<number>();
    for (let index = 0; index < position.count; index++) {
      const x = position.getX(index);
      const z = position.getZ(index);
      if (Math.hypot(x, z) < 1) continue;
      const sector = Math.round(Math.atan2(x, z) / (Math.PI * 2 / 12)) % 12;
      sectors.add((sector + 12) % 12);
    }
    assert.equal(sectors.size, 12, '十二个开间应各有一间门框');
  });
});

test('从 V07 檐下机位望向“祈年殿”匾额时，首个命中是匾额而不是斗拱', () => {
  withModel((model) => {
    const meshes: THREE.Object3D[] = [];
    model.root.traverse((object) => {
      if ((object as THREE.Mesh).isMesh) meshes.push(object);
    });
    const camera = new THREE.Vector3(.62, 2.16, 2.83);
    const targets: [number, number, number][] = [
      [0, 2.79, 1.15], [0, 2.74, 1.15], [0, 2.62, 1.15], [-.06, 2.8, 1.15], [.06, 2.8, 1.15],
    ];
    const ray = new THREE.Raycaster();
    for (const target of targets) {
      ray.set(camera, new THREE.Vector3(...target).sub(camera).normalize());
      const hit = ray.intersectObjects(meshes, false)[0];
      assert.ok(hit, '该机位应能看到匾额');
      assert.match(hit.object.name, /c11-(blue-plaque|plaque-lettering|gilt-plaque-frame)/,
        `目标 ${target.join(',')} 被 ${hit.object.name} 挡住`);
    }
  });
});

test('蓝琉璃瓦面与鎏金铜宝顶材质分色：瓦面为蓝釉，宝顶莲座为高金属度鎏金', () => {
  withModel((model) => {
    const roofMat = named(model, 'c09-roof-shell-1').material as THREE.MeshStandardMaterial;
    const socketMat = named(model, 'c12-blue-finial-socket').material as THREE.MeshStandardMaterial;
    const bulbMat = named(model, 'c12-gilt-copper-bulb').material as THREE.MeshStandardMaterial;
    assert.ok(roofMat.color.b > roofMat.color.r, '瓦面应为蓝釉');
    assert.ok(socketMat.color.b > socketMat.color.r, '宝顶蓝釉收口应与瓦色一致');
    assert.ok(bulbMat.color.r > bulbMat.color.b, '宝珠应为金色');
    assert.ok(bulbMat.metalness > .8, '鎏金铜宝顶金属度应高');
    assert.ok(roofMat.metalness < .1, '琉璃瓦不是金属');
    assert.ok(Math.abs(bulbMat.roughness - roofMat.roughness) > .1);
  });
});

test('栏板中段浅浮雕与寻杖下透空云头逐块对应 108 块栏板', () => {
  withModel((model) => {
    for (let tier = 1; tier <= 3; tier++) {
      const carvings = named(model, `c02-balustrade-carvings-${tier}`);
      assert.equal(carvings.userData.bayCount, 108);
      assert.equal(carvings.userData.panelReliefPerBay, 1);
      assert.equal(carvings.userData.openworkPerBay, 1);
      assert.ok(vertexCount(carvings) >= 108 * 100, '每块栏板都应有云纹几何');
      const cb = bounds(carvings);
      const rb = bounds(named(model, `c02-rails-${tier}`));
      assert.ok(cb.max.y <= rb.max.y + .001, '云纹不应高出栏板上枋');
      assert.ok(cb.min.y >= rb.min.y - .001, '云纹不应低出栏板地栿');
    }
  });
});
