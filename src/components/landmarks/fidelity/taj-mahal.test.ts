import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'taj-mahal:';

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('taj-mahal');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + name);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial, `${mesh.name} 应为 PBR 材质`);
  return mesh.material as THREE.MeshStandardMaterial;
}

function worldVertices(object: THREE.Object3D): THREE.Vector3[] {
  const mesh = object as THREE.Mesh;
  const position = mesh.geometry?.getAttribute('position');
  assert.ok(position, `${object.name} 应有顶点`);
  const point = new THREE.Vector3();
  const result: THREE.Vector3[] = [];
  object.updateWorldMatrix(true, false);
  for (let index = 0; index < position.count; index++) {
    result.push(point.fromBufferAttribute(position, index).applyMatrix4(object.matrixWorld).clone());
  }
  return result;
}

/** 四象限顶点数，用来确认细节真的绕四面重复而不是只做了一面。 */
function quadrantCounts(points: THREE.Vector3[]) {
  const counts = [0, 0, 0, 0];
  for (const p of points) counts[(p.x >= 0 ? 0 : 1) + (p.z >= 0 ? 0 : 2)]++;
  return counts;
}

/** 由台基实测宽度（95.65 m）反推场景比例，避免把模型常量当现实值。 */
function planUnit(model: Built) {
  const plinth = bounds(named(model, 'c02-plinth-arcade'));
  return (plinth.max.x - plinth.min.x) / 95.65;
}

test('尺度：73 m 通高、95.65 m 台基、57.3 m 主陵与 6.7 m 台基高度同时成立', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const plinth = bounds(named(model, 'c02-plinth-arcade'));
    const root = bounds(model.root);
    const wall = bounds(named(model, 'c05-deep-facade-and-chamfers'));

    assert.ok(Math.abs(root.max.y / unit - 73) < 1.2,
      `地面至主尖顶应为 73 m，实得 ${(root.max.y / unit).toFixed(2)} m`);
    assert.ok(Math.abs(plinth.max.y / unit - 6.7) < .15,
      `白台基面应为 6.7 m，实得 ${(plinth.max.y / unit).toFixed(2)} m`);
    const radius = 57.3 / 2;
    assert.ok(Math.abs((wall.max.x - wall.min.x) / 2 / unit - radius) < 1.2,
      `主陵外包边长应为 57.3 m，实得 ${((wall.max.x - wall.min.x) / unit).toFixed(2)} m`);
    assert.ok(Math.abs((wall.max.x - wall.min.x) / (plinth.max.x - plinth.min.x) - 57.3 / 95.65) < .03,
      '主陵与台基的面宽比例应约为 57.3 : 95.65');
  });
});

test('切角八角轮廓：四个斜切面在约 34.6 m 半径处取代 57.3 m 方形的直角', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const wall = named(model, 'c05-deep-facade-and-chamfers');
    const ray = new THREE.Raycaster(
      new THREE.Vector3(3.6, 1.19, 3.6),
      new THREE.Vector3(-1, 0, -1).normalize(),
      0,
      10,
    );
    const hit = ray.intersectObject(wall, false)[0];
    assert.ok(hit, '斜向射线应命中切角立面');
    const radial = Math.hypot(hit.point.x, hit.point.z);
    const radialMeters = radial / unit;
    assert.ok(radialMeters > 30 && radialMeters < 38,
      `切角面应在约 34.6 m 半径，实得 ${radialMeters.toFixed(2)} m`);
    const squareCorner = 57.3 / 2 * Math.SQRT2;
    assert.ok(radialMeters < squareCorner * .93,
      `切角到中心的距离 ${radialMeters.toFixed(1)} m 应明显小于方形直角 ${squareCorner.toFixed(1)} m`);
  });
});

test('白台基盲拱廊：每面 17 开间、南面中央 3 开间让位双跑梯道，并带矩形边框', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const arcade = named(model, 'c02-plinth-arcade');
    assert.equal(arcade.userData.bayCount, 17);
    assert.equal(arcade.userData.southStairBays, 3);

    const borders = named(model, 'c02-plinth-arcade-borders');
    assert.equal(borders.userData.bayCount, 65, '四面合计 4×17−3 个有边框的盲拱开间');
    const points = worldVertices(borders);
    for (const count of quadrantCounts(points)) assert.ok(count > 200, '边框应绕四面重复');
    const b = bounds(borders);
    assert.ok(Math.abs(b.max.y / unit - 6.7) < .5);
    assert.ok(b.max.y - b.min.y > .25, '矩形边框应贯穿台基立面的主要高度');

    // 南面中央 3 开间无边框（被双跑楼梯占用）。
    const southGap = points.filter((p) => p.z > 3.2 && Math.abs(p.x) < .28);
    assert.equal(southGap.length, 0, '南侧中央应为双跑梯道让出开间');
  });
});

test('台基顶部四面环绕大理石栏板：镶板、望柱与尖帽，南侧楼梯处断开', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const plinth = bounds(named(model, 'c02-plinth-arcade'));
    const half = plinth.max.x;
    const plinthTop = plinth.max.y;

    const balustrade = named(model, 'c02-plinth-balustrade');
    assert.equal(balustrade.userData.panelCount, 57, '4×17 开间扣南面 3 间和四角被宣礼塔占据的 8 间');
    const posts = named(model, 'c02-plinth-balustrade-posts');
    assert.equal(posts.userData.postCount, 70);
    const bb = bounds(balustrade);
    const railTop = (bb.max.y - plinthTop) / unit;
    assert.ok(railTop > .7 && railTop < 1.4, `栏板应高出平台约 1 m，实得 ${railTop.toFixed(2)} m`);
    assert.ok(bb.max.y - bb.min.y > .05, '栏板应有可见高度而不是一条线');

    const all = [...worldVertices(balustrade), ...worldVertices(posts)];
    for (const count of quadrantCounts(all)) assert.ok(count > 200, '栏板应四面连续环绕');
    const gap = all.filter((p) => p.z > half - .2 && Math.abs(p.x) < .38);
    assert.equal(gap.length, 0, '南面中央应留出登台楼梯口');
    assert.ok(bounds(posts).max.y > bb.max.y, '望柱尖帽应高于栏板');
  });
});

test('屋顶女儿墙与四向 pishtaq 压顶都有连续的尖顶垛口（kangura）', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const roofY = bounds(named(model, 'c07-drum-and-bulb')).min.y;
    const pishtaqTopY = 31.80 * unit;

    const roof = named(model, 'c13-roof-parapet-cresting');
    assert.ok(roof.userData.merlonCount >= 180, `屋面垛口应足够密，实得 ${roof.userData.merlonCount}`);
    const roofBox = bounds(roof);
    assert.ok(roofBox.min.y > roofY - .02 && roofBox.min.y < roofY + .08, '垛口应立在女儿墙顶');
    assert.ok(roofBox.max.y > roofY + .05, '垛口应高出屋面边缘形成锯齿状天际线');
    assert.ok(roofBox.max.y < roofY + .2);
    for (const count of quadrantCounts(worldVertices(roof))) assert.ok(count > 200, '垛口应绕四面重复');

    const pishtaq = named(model, 'c05-pishtaq-cresting');
    assert.ok(pishtaq.userData.merlonCount >= 120, `pishtaq 垛口实得 ${pishtaq.userData.merlonCount}`);
    const pb = bounds(pishtaq);
    assert.ok(pb.min.y > pishtaqTopY - .02, 'pishtaq 垛口应坐在大拱框压顶之上');
    assert.ok(pb.max.y > pishtaqTopY + .05, 'pishtaq 顶应被垛口加高');
    assert.ok(pb.max.y < pishtaqTopY + .2);
    for (const count of quadrantCounts(worldVertices(pishtaq))) assert.ok(count > 100, '四向 pishtaq 都应有垛口');
  });
});

test('Pishtaq 大尖拱内缘有一圈凸起的拱形边饰（珠饰线脚）', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const beads = named(model, 'c05-pishtaq-arch-beads');
    assert.equal(beads.userData.borderCount, 4, '四向大尖拱各一圈');
    const points = worldVertices(beads);
    assert.ok(points.length > 250, '边饰应沿整个大拱曲线连续延伸');
    for (const count of quadrantCounts(points)) assert.ok(count > 50, '边饰应四面重复');
    const b = bounds(beads);
    // 边饰在立面前缘，且下缘不落到台基面，顶部低于 pishtaq 压顶。
    assert.ok(Math.max(b.max.x, b.max.z) / unit > 28 && Math.max(b.max.x, b.max.z) / unit < 31,
      '边饰应贴在大拱立面前缘');
    assert.ok(b.min.y >= 6.7 * unit - .002);
    assert.ok(b.max.y < 31.80 * unit, '边饰不应高过 pishtaq 压顶');
    const mat = materialOf(beads);
    assert.ok(mat.roughness < .75, '白色大理石边饰保持石材质感');
  });
});

test('Pishtaq 书法带内布满足量书写笔画，而不是空白深色框', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const glyphs = named(model, 'c11-calligraphy-script');
    assert.ok(glyphs.userData.strokeCount >= 500, `书法笔画数实得 ${glyphs.userData.strokeCount}`);
    const points = worldVertices(glyphs);
    for (const count of quadrantCounts(points)) assert.ok(count > 100, '四向 pishtaq 都有书带笔画');
    const b = bounds(glyphs);
    assert.ok(b.min.y > 6.7 * unit + .04, '书法带应从台基面以上起笔');
    assert.ok(b.max.y < 31.80 * unit - .03, '书法带应止于 pishtaq 顶部压顶以下');
    assert.ok(Math.max(b.max.x, b.max.z) < 82 * unit / 2 + .06, '笔画应在书带框内，不应越出 pishtaq 边界');
    const mat = materialOf(glyphs);
    const luma = mat.color.r * .3 + mat.color.g * .59 + mat.color.b * .11;
    assert.ok(luma < .35, '书法镶嵌应为深色（黑石/深褐石）');
    // 每个字笔都在同一带状高度内，没有变成零散装饰。
    const ys = points.map((p) => p.y);
    assert.ok(Math.max(...ys) - Math.min(...ys) > 1.2, '笔画应沿整条顶带与两侧竖带延伸');
  });
});

test('拱肩花枝镶嵌带红橙色花朵与绿色叶片，区别于深色藤蔓', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const flowers = named(model, 'c11-spandrel-flowers');
    const leaves = named(model, 'c11-spandrel-leaves');
    assert.ok(flowers.userData.blossomCount >= 80, `四立面与 24 处侧龛的拱肩花枝应足够密，实得 ${flowers.userData.blossomCount}`);
    assert.ok(leaves.userData.leafCount >= 200, `绿叶应随花枝与卷草铺开，实得 ${leaves.userData.leafCount}`);
    const flowerMat = materialOf(flowers);
    assert.ok(flowerMat.color.r > flowerMat.color.g * 1.3 && flowerMat.color.r > flowerMat.color.b * 1.5,
      '花朵应为红橙色系半宝石镶嵌');
    const leafMat = materialOf(leaves);
    assert.ok(leafMat.color.g >= leafMat.color.r && leafMat.color.g > leafMat.color.b,
      '叶片应为深绿色系');
    const b = bounds(flowers);
    assert.ok(b.min.y > 6.7 * unit + .01, '花叶应位于主陵台基面之上（底部书带卷草可贴近台面）');
    assert.ok(b.max.y < 31.80 * unit - .005, '书带上方留白花带应止于皮什塔克顶边以内');
    const upperSpandrelVertices = worldVertices(flowers).filter((p) => p.y > 6.7 * unit + 1.4);
    assert.ok(upperSpandrelVertices.length > 500, '大拱拱肩应有成片花枝而不是只落在侧龛');
    for (const count of quadrantCounts(worldVertices(flowers))) assert.ok(count > 50, '四向拱肩都有花朵');
  });
});

test('Iwan 背墙上、下两层窗侧各有两列盲拱嵌板（每面 8、全楼 32）', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const panels = named(model, 'c06-iwan-back-panels');
    const borders = named(model, 'c06-iwan-back-panel-borders');
    assert.equal(panels.userData.blindArchCount, 32);
    assert.equal(panels.userData.perFacade, 8);
    assert.equal(borders.userData.blindArchCount, 32);
    const points = worldVertices(panels);
    for (const count of quadrantCounts(points)) assert.ok(count > 300, '四个 iwan 背墙都应补嵌板');
    const b = bounds(panels);
    assert.ok(b.min.y > 6.7 * unit + .05);
    assert.ok(b.max.y < 28.60 * unit, '嵌板应局限于上下两层门窗的背墙内');
    const lowerCount = points.filter((p) => p.y < 1.05).length;
    const upperCount = points.filter((p) => p.y > 1.15).length;
    assert.ok(lowerCount > 100 && upperCount > 100, '上下两层都要有盲拱嵌板');
    // 嵌板必须凸在 iwan 后墙表面之前，并与墙面平行（不能埋进背墙）。
    assert.ok(Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) > 1.6);
  });
});

test('主立面两侧与切角面的 24 处双层小拱龛，龛底各嵌一格透空格栅花窗', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const screens = named(model, 'c12-secondary-niche-jali');
    const backs = named(model, 'c06-secondary-niche-jali-backs');
    assert.equal(screens.userData.screenCount, 24, '主立面 4×2×2 + 切角 4×2 = 24');
    assert.equal(backs.userData.screenCount, 24);
    const points = worldVertices(screens);
    assert.ok(points.length > 1000, '矩形格窗应有真实的横竖石棂');
    for (const count of quadrantCounts(points)) assert.ok(count > 200, '四个立面的侧龛都要有格窗');
    // 花窗位于侧龛底部：每面 6 樘（2 侧 × 2 层 ×2 边 + 切角 2 层）。
    const low = points.filter((p) => p.y < 6.7 * unit + .75).length;
    const high = points.filter((p) => p.y > 6.7 * unit + .75).length;
    assert.ok(low > 400 && high > 400, '上下两层小拱龛都要有矩形方格 jali');
    const backMat = materialOf(backs);
    const luma = backMat.color.r * .3 + backMat.color.g * .59 + backMat.color.b * .11;
    assert.ok(luma < .4, '花窗背后应是深色透空底，而不是白墙');
  });
});

test('鼓座顶部的盲拱开光带与绳纹镶嵌线脚（官方 twisted rope moulding）', () => {
  withModel((model) => {
    const drum = bounds(named(model, 'c07-drum-and-bulb'));
    const band = named(model, 'c07-drum-inlay-band');
    assert.ok((band.userData.archCount ?? 0) >= 40, '鼓座开光应为围绕一周的连续盲拱带');
    const bandPoints = worldVertices(band);
    const bandBox = bounds(band);
    assert.ok(bandBox.min.y > drum.min.y + .28 && bandBox.max.y < drum.min.y + .48,
      '宽幅暗底盲拱开光带应位于鼓座上部、穹顶起脚附近');
    for (const count of quadrantCounts(bandPoints)) assert.ok(count > 200, '开光带应绕鼓座一周');

    const rope = named(model, 'c07-drum-rope-inlay');
    assert.ok((rope.userData.twistCount ?? 0) >= 48, '绳纹镶嵌应为密集斜向绳股');
    const ropePoints = worldVertices(rope);
    assert.ok(ropePoints.length > 400);
    let rMin = Infinity;
    let rMax = -Infinity;
    for (const p of ropePoints) {
      const r = Math.hypot(p.x, p.z);
      rMin = Math.min(rMin, r);
      rMax = Math.max(rMax, r);
    }
    assert.ok(rMin > 1.10 && rMax < 1.15, '绳纹应贴在加深后的 31.91 m 鼓座外缘一圈');
    const rb = bounds(rope);
    assert.ok(rb.min.y > drum.min.y + .22 && rb.max.y < drum.min.y + .32,
      '绳纹线脚位于鼓座与穹顶的过渡带');
    const mat = materialOf(rope);
    assert.ok(mat.roughness < .7, '绳纹为深色镶嵌石材');
  });
});

test('四座屋顶穹亭为八柱开敞式，带小洋葱顶与宝瓶+新月鎏金顶饰', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const roofY = bounds(named(model, 'c07-drum-and-bulb')).min.y;
    for (const x of [-1.12, 1.12]) {
      for (const z of [-1.12, 1.12]) {
        const chhatri = named(model, `c08-roof-chhatri-${x}-${z}`);
        assert.equal(chhatri.userData.columnCount, 8, '每座穹亭为 8 根细柱');
        assert.equal(chhatri.userData.archCount, 8, '柱间 8 个尖拱框');
        const cb = bounds(chhatri);
        const height = (cb.max.y - roofY) / unit;
        assert.ok(height > 9 && height < 17, `穹亭高约 14 m，实得 ${height.toFixed(1)} m`);
        assert.ok(cb.min.x < x && cb.max.x > x, '穹亭应在主穹顶四角而非顶心');
        const finial = named(model, `c08-chhatri-finial-${x}-${z}`);
        assert.equal(finial.userData.bulbCount, 2, '穹亭顶饰应有上下两枚宝瓶球');
        const fb = bounds(finial);
        assert.ok(fb.max.y > cb.max.y, '鎏金顶饰应高出穹亭小洋葱顶');
        assert.ok(fb.max.y < cb.max.y + .25, '穹亭顶饰不应比小穹顶还高');
        const gm = materialOf(finial);
        assert.ok(gm.metalness > .6 && gm.roughness < .5, '顶饰应为鎏金青铜');
      }
    }
  });
});

test('四座宣礼塔约 41.8 m，塔身三等分、两道工作环廊与顶部环廊、上承小穹亭', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const plinthTop = bounds(named(model, 'c02-plinth-arcade')).max.y;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const minaret = named(model, `c09-minaret-${sx}-${sz}`);
        const finial = named(model, `c09-minaret-finial-${sx}-${sz}`);
        const mb = bounds(minaret);
        const top = Math.max(mb.max.y, bounds(finial).max.y);
        const height = (top - plinthTop) / unit;
        assert.ok(Math.abs(height - 41.8) < .5, `宣礼塔应约 41.8 m（137 ft），实得 ${height.toFixed(2)} m`);
        assert.equal(minaret.userData.segmentCount, 3, '塔身被两道环廊分为三段');
        assert.equal(minaret.userData.balconyCount, 3, '两道工作环廊 + 顶部环廊');
        const heights: number[] = minaret.userData.balconyHeights;
        assert.equal(heights.length, 3);
        const gaps = [heights[1] - heights[0], heights[2] - heights[1]];
        assert.ok(Math.abs(gaps[0] - gaps[1]) < .01, '塔身三段应近似等高');
        assert.ok(heights[0] > plinthTop + .5);
        assert.ok(heights[2] < mb.max.y - .05);

        // 环廊处的外径应明显大于相邻塔身：确认是真实外挑环廊。
        const points = [
          ...worldVertices(minaret),
          ...worldVertices(named(model, `c09-shaft-seams-${sx}-${sz}`)),
        ];
        const ringAt = (h: number) => {
          const band = points.filter((p) => Math.abs(p.y - h) < .022);
          assert.ok(band.length > 30, `h=${h.toFixed(2)} 应有环廊顶点`);
          const cx = band.reduce((s, p) => s + p.x, 0) / band.length;
          const cz = band.reduce((s, p) => s + p.z, 0) / band.length;
          return Math.max(...band.map((p) => Math.hypot(p.x - cx, p.z - cz)));
        };
        for (const h of heights) {
          const mid = h - .16;
          assert.ok(ringAt(h) > 1.15 * ringAt(mid), '每道环廊都应外挑于塔身');
        }
      }
    }
  });
});

test('宣礼塔小穹亭顶上保留鎏金宝瓶顶饰与尖顶', () => {
  withModel((model) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const finial = named(model, `c09-minaret-finial-${sx}-${sz}`);
        assert.equal(finial.userData.bulbCount, 2);
        const fm = materialOf(finial);
        assert.ok(fm.metalness > .6 && fm.roughness < .5);
        const fb = bounds(finial);
        const body = bounds(named(model, `c09-minaret-${sx}-${sz}`));
        assert.ok(fb.min.y > body.max.y - .3, '顶饰应位于塔顶小穹亭之上');
        assert.ok(fb.max.y > body.max.y, '顶饰尖顶仍是整座宣礼塔的最高点');
      }
    }
  });
});

test('四周 Guldasta 的 V 形镶嵌带与莲瓣宝瓶柱头替代素面尖柱', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const roofY = bounds(named(model, 'c07-drum-and-bulb')).min.y;
    const chevrons = named(model, 'c05-guldasta-chevron-inlay');
    assert.equal(chevrons.userData.ringCount, 400,
      '单根实体柱：8 根皮什塔克柱×26 圈 + 8 根转角柱×24 圈');
    assert.equal(chevrons.userData.chevronCount, 3200,
      '每圈 8 组连续 V 形嵌饰，节距与上下圈相接');
    const points = worldVertices(chevrons);
    for (const count of quadrantCounts(points)) assert.ok(count > 200, '四个立面与四角的 guldasta 都有 V 形带');
    const mat = materialOf(chevrons);
    assert.ok(mat.color.r + mat.color.g + mat.color.b < .9, 'V 形带是深色石材镶嵌');
    assert.ok(bounds(chevrons).max.y > roofY + .05, '四角 guldasta 的 V 形带应延续到屋顶之上');

    const caps = named(model, 'c05-guldasta-lotus-caps');
    assert.equal(caps.userData.capCount, 16, '8 个转角 + 8 个 pishtaq 边柱');
    const cb = bounds(caps);
    assert.ok(cb.min.y > roofY - .2, '莲瓣柱头应在高处，不落到主立面中部');
    assert.ok(cb.max.y < 31.80 * unit + .25, '柱头不应越过 pishtaq 压顶以上的异常位置');
  });
});

test('南侧双跑楼梯保留左右各 21 级踏面与筒拱梯道', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const treads = named(model, 'c03-south-stair-treads');
    assert.equal(treads.userData.flightCount, 2);
    assert.equal(treads.userData.treadsPerFlight, 21);
    assert.ok(treads.userData.hasTunnelVaults === true);
    const tb = bounds(treads);
    assert.ok(tb.max.z / unit > 40, '楼梯应位于台基南侧');
    assert.ok(tb.min.x < -.2 && tb.max.x > .2, '双跑楼梯分列中轴两侧');
    const points = worldVertices(treads);
    const left = points.filter((p) => p.x < 0).length;
    const right = points.filter((p) => p.x > 0).length;
    assert.ok(left > 100 && right > 100, '左右两跑都要有实体踏步');
    const vaults = named(model, 'c03-south-vaults');
    assert.ok(bounds(vaults).max.y > 6.7 * unit - .02, '筒拱上缘应接到台基顶面');
    const lining = named(model, 'c03-south-tunnel-linings');
    const ribs = named(model, 'c03-south-tunnel-ribs');
    const centers = [-1, 1].map((side) => {
      const flight = points.filter((p) => p.x * side > 0);
      return flight.reduce((sum, p) => sum + p.x, 0) / flight.length;
    });
    for (const cx of centers) {
      const blocked = new THREE.Raycaster(
        new THREE.Vector3(cx, .33, 3.6),
        new THREE.Vector3(0, 0, -1),
      ).intersectObjects([lining, ribs], false).filter((hit) => hit.point.z > 3.20);
      assert.equal(blocked.length, 0, '券口至筒拱内不得有封板或内衬挡住通行净空');
      for (const z of [3.21, 3.13, 3.05, 2.97]) {
        const stairHit = new THREE.Raycaster(
          new THREE.Vector3(cx, 2, z),
          new THREE.Vector3(0, -1, 0),
        ).intersectObject(treads, false)[0];
        assert.ok(stairHit, `z=${z} 处应有踏步承接`);
        const ceiling = new THREE.Raycaster(
          new THREE.Vector3(cx, stairHit.point.y + .002, z),
          new THREE.Vector3(0, 1, 0),
        ).intersectObject(lining, false)[0];
        assert.ok(ceiling, `z=${z} 处踏步上方应有筒拱内壁`);
        assert.ok(ceiling.distance > .012,
          `z=${z} 处筒拱与踏步之间应保持净空，实测 ${ceiling.distance.toFixed(4)} u`);
      }
    }
  });
});

test('材质关系：马克拉纳白大理石、红砂岩河岸台地与鎏金青铜尖顶', () => {
  withModel((model) => {
    const marble = materialOf(named(model, 'c07-drum-and-bulb'));
    assert.ok(marble.color.r > .65 && marble.color.g > .6 && marble.color.b > .5, '主陵应为浅白米色大理石');
    assert.ok(marble.roughness <= .7 && marble.roughness >= .4);
    assert.equal(marble.userData.pbrSurface, 'masonry');

    const sandstone = materialOf(named(model, 'c01-river-terrace-crop'));
    assert.ok(sandstone.color.r > sandstone.color.g * 1.25 && sandstone.color.g > sandstone.color.b * 1.05,
      '河岸台地应为红砂岩');
    assert.ok(sandstone.roughness >= .8);

    const gold = materialOf(named(model, 'c10-finial-and-crescent'));
    assert.ok(gold.metalness > .7 && gold.roughness < .5, '主尖顶应为低粗糙度鎏金青铜');
    assert.equal(gold.userData.pbrSurface, 'gildedMetal');
    assert.ok(model.root.getObjectByName(`${PREFIX}c10-finial-and-crescent`));
  });
});

test('18 外穹顶自鼓座底至主尖顶约 44.4 m，A06 轮廓为 33.62 m 宽、59.60 m 顶、28.60 m 屋面台面', () => {
  withModel((model) => {
    const unit = planUnit(model);
    const dome = named(model, 'c07-drum-and-bulb');
    const domeBox = bounds(dome);
    const pish = bounds(named(model, 'c05-pishtaq-cresting'));
    const tipY = bounds(named(model, 'c10-finial-and-crescent')).max.y;
    const rootTopY = bounds(model.root).max.y;
    const roofY = domeBox.min.y / unit;
    const outerDomeHeight = (tipY - domeBox.min.y) / unit;
    const domeSize = domeBox.getSize(new THREE.Vector3());

    assert.ok(Math.abs(roofY - 28.60) < .02,
      `屋面台面/鼓座底应为 28.60 m，实得 ${roofY.toFixed(3)} m`);
    assert.ok(Math.abs(outerDomeHeight - 44.4) < .2,
      `鼓座底至主尖顶应为 44.4 m ± 0.2，实得 ${outerDomeHeight.toFixed(3)} m`);
    assert.ok(Math.abs(domeBox.max.y / unit - 59.60) < .08, '穹顶壳顶应按 A06 轮廓落在 59.60 m');
    assert.ok(Math.abs(tipY / unit - 73.0) < .25, '主尖顶总高仍应约 73 m');
    assert.ok(Math.abs(rootTopY - tipY) < .002, '主尖顶应为模型最高点');
    assert.ok(Math.abs(domeSize.x / unit - 33.62) < .08, '外穹最大径应按 A06 增为 33.62 m');
    assert.ok(Math.abs(pish.max.y / unit - 32.64) < .06, '皮什塔克框 31.8 m + 低垛口合计约 32.64 m（A04 32.6 m 口径）');
  });
});
