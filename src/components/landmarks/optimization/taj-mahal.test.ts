import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 泰姬陵（taj-mahal）v2 回归：
 * - 2026-12-23：深券上口半穹、净进深、书法/人字纹分层与四心尖拱；
 * - 2026-12-29：A06 外穹轮廓（33.62 m 宽、59.60 m 壳顶、9.24 m 最大径标高）
 *   与 44.4 m 鼓座底至主尖顶；深券两端为六角蜂窝格栅；主拱与侧龛拱肩补花枝；
 *   宣礼塔轻外倾在纯圆形塔节环上复核，避免短穹亭顶部采样偏移。
 * 全部用构建后真实几何的 Box3、顶点与射线测量，不读取源码常量。
 */

const PREFIX = 'taj-mahal:';

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('taj-mahal');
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

function bounds(mesh: THREE.Object3D) {
  return new THREE.Box3().setFromObject(mesh);
}

function quadrants(mesh: THREE.Mesh) {
  const counts = [0, 0, 0, 0];
  const p = mesh.geometry.getAttribute('position');
  const v = new THREE.Vector3();
  mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    counts[(v.x >= 0 ? 0 : 1) + (v.z >= 0 ? 0 : 2)]++;
  }
  return counts;
}

function worldVertices(object: THREE.Object3D): THREE.Vector3[] {
  const mesh = object as THREE.Mesh;
  const position = mesh.geometry.getAttribute('position');
  assert.ok(position, `${object.name} 应有顶点`);
  const point = new THREE.Vector3();
  const result: THREE.Vector3[] = [];
  mesh.updateWorldMatrix(true, false);
  for (let index = 0; index < position.count; index++) {
    result.push(point.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld).clone());
  }
  return result;
}

function rayFromFront(x: number, y: number, z = 4) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, -1));
  return ray;
}

test('深券上口：新半穹顶从后墙顶起拱，不再遮住上层格屏和盲拱嵌板', () => {
  withModel((model) => {
    const soffits = part(model, 'c05-curved-vault-soffits');
    const panels = part(model, 'c06-iwan-back-panels');
    const borders = part(model, 'c06-iwan-back-panel-borders');
    const jali = part(model, 'c12-perforated-jali');
    const walls = part(model, 'c05-deep-facade-and-chamfers');
    const jambs = part(model, 'c05-inner-door-jambs');
    const soffitBox = bounds(soffits);
    const panelBox = bounds(panels);
    const jaliBox = bounds(jali);
    const wallBox = bounds(walls);
    const jambsBox = bounds(jambs);

    // 上口最低点应高过上层格屏顶 (jaliBox.max.y) 与两侧嵌板顶 (panelBox.max.y)。
    assert.ok(soffitBox.min.y > jaliBox.max.y, `穹顶下缘 ${soffitBox.min.y.toFixed(3)} 不应垂到格屏顶 ${jaliBox.max.y.toFixed(3)} 以下`);
    assert.ok(soffitBox.min.y > panelBox.max.y + .01, '穹顶下缘应高于上层嵌板与矩形顶板');
    // 它与后墙顶在同一标高起拱、收在门券前脸后面。
    assert.ok(Math.abs(soffitBox.min.y - jambsBox.max.y) < .003, '穹顶应落在后墙顶 (baseY+1.39) 上');
    assert.ok(soffitBox.max.z < wallBox.max.z - .2, '穹顶应退在皮什塔克前脸之后');
    // 四面的穹顶都存在。
    for (const n of quadrants(soffits)) assert.ok(n > 8, '四个 iwan 都应有上口穹顶');

    // 从上层格屏前方向内打密集射线：整个窗洞矩形内旧穹顶会先挡住，新穹顶应无命中。
    let blocked = 0;
    for (let x = -.19; x <= .19001; x += .0076) {
      for (let y = 1.30; y <= 1.60; y += .005) {
        const hits = rayFromFront(x, y, 4).intersectObject(soffits, false);
        if (hits.some((h) => h.distance < 2.9)) blocked++;
      }
    }
    assert.equal(blocked, 0, `上层格屏前方不应再被穹顶遮挡（命中 ${blocked}）`);

    // 上层格屏本身仍可被射线命中，且嵌板边框整体仍高出后墙表面 3mm 以上。
    let jaliHits = 0;
    for (let x = -.19; x <= .19001; x += .0076) {
      for (let y = 1.33; y <= 1.60; y += .01) {
        if (rayFromFront(x, y, 4).intersectObject(jali, false).length) jaliHits++;
      }
    }
    assert.ok(jaliHits > 40, `上层格屏应透空可见（命中 ${jaliHits}）`);
    const borderBox = bounds(borders);
    assert.ok(borderBox.max.z > 1.60, '盲拱嵌板边框仍应凸在深券内壁上');
    assert.ok(panelBox.max.y < soffitBox.min.y, '嵌板不得与穹顶穿插');
  });
});

test('主门券与次龛采用实景方格格栅，次龛为矩形格窗', () => {
  withModel((model) => {
    const jali = part(model, 'c12-perforated-jali');
    assert.equal(jali.userData.lattice, 'square', '主门 jali 应为横竖方格石棂');
    assert.ok((jali.userData.minColumnsAcross ?? 0) >= 14,
      `主门较窄的上层窗也应至少有 14 列方格，实得 ${jali.userData.minColumnsAcross}`);
    const secondary = part(model, 'c12-secondary-niche-jali');
    assert.equal(secondary.userData.lattice, 'square', '24 处次龛小窗也应为方格石棂');
    assert.equal(secondary.userData.windowShape, 'rectangular', '次龛小窗是矩形格窗而非尖拱');
    assert.ok((secondary.userData.minColumnsAcross ?? 0) >= 6,
      `次龛矩形窗至少 6 列方格，实得 ${secondary.userData.minColumnsAcross}`);
  });
});

test('深券进深：皮什塔克前脸、后墙、格屏与嵌板形成连续退深', () => {
  withModel((model) => {
    const walls = part(model, 'c05-deep-facade-and-chamfers');
    const jambs = part(model, 'c05-inner-door-jambs');
    const panels = part(model, 'c06-iwan-back-panels');
    const jali = part(model, 'c12-perforated-jali');
    const wallBox = bounds(walls);
    const rearFace = bounds(jambs).max.z;
    const front = wallBox.max.z;
    const depth = front - rearFace;

    // 旧模型为 2.025 − 1.62 = .405 的框深、净空 .345；本轮净进深提高到 .455。
    assert.ok(depth > .43 && depth < .50, `iwan 净进深应在 0.43–0.50 之间，实得 ${depth.toFixed(3)}`);
    assert.ok(front < 2.07, '主陵 57.3m 平面包线内前脸最多外推 0.035');
    assert.ok(rearFace < 1.61, '后墙应退到 1.61 之前');

    // 格屏在后墙之后（更深处），嵌板凸在后墙之前，互不共面。
    const jaliBox = bounds(jali);
    const panelBox = bounds(panels);
    assert.ok(jaliBox.max.z < rearFace - .02, '格屏应在后墙背后');
    assert.ok(panelBox.max.z > rearFace && panelBox.max.z < rearFace + .012, '嵌板应紧贴新后墙表面');
    assert.ok(panelBox.max.z < rearFace + .02, '嵌板只应薄薄凸出');
    assert.ok(panelBox.max.z > 1.60, '既有嵌板位置约束仍成立');
    assert.ok(front - panelBox.max.z > .42, '从嵌板到前脸应保持深券空间');

    // 四向重复且各向进深一致：嵌板/边框顶点象限均衡。
    for (const n of quadrants(part(model, 'c06-iwan-back-panel-borders'))) assert.ok(n > 300, '四向都应有加深后的嵌板边框');
    for (const n of quadrants(part(model, 'c06-iwan-back-panels'))) assert.ok(n > 300, '四向都应有加深后的嵌板');
  });
});

test('书法与石材嵌饰分层：白书带→深色连笔书法→上下花带与外框边线，逐层可测', () => {
  withModel((model) => {
    const band = part(model, 'c11-calligraphy-band-outline');
    const script = part(model, 'c11-calligraphy-script');
    const frieze = part(model, 'c05-pishtaq-chevron-frieze');
    const walls = part(model, 'c05-deep-facade-and-chamfers');
    const bandBox = bounds(band);
    const scriptBox = bounds(script);
    const friezeBox = bounds(frieze);
    const wallBox = bounds(walls);

    assert.equal(script.userData.strokeCount, script.geometry.getAttribute('position').count / 4, '笔画数应等于真实平面数');
    assert.ok(script.userData.strokeCount >= 2500, `连笔书法应足够密，实得 ${script.userData.strokeCount}`);
    // 白书带（临框面 1mm）在前框前，书法在书带前 ~1.5mm，两者不共面。
    assert.ok(bandBox.max.z > wallBox.max.z, '白书带应凸在框架前脸之外');
    assert.ok(scriptBox.max.z > bandBox.max.z, '书法笔画应在白书带之前');
    // 书法顶排填到书带上沿（旧刻度只到带高一半，最高约 2.292）。
    assert.ok(scriptBox.max.y > bandBox.max.y - .008, '书顶行应填满带高');
    assert.ok(scriptBox.max.y < bandBox.max.y, '书法不应越出书带');
    // 竖向书写带从台基上射到压顶以下，四个面均有。
    assert.ok(scriptBox.max.y - scriptBox.min.y > 1.6, '笔画应沿顶带与两侧竖带延伸');
    for (const n of quadrants(script)) assert.ok(n > 600, '四向都应有连笔书法');

    // 第 4 轮按实景把早先的几何人字纹改为上下连续花带，外缘仅保留两道细边线。
    assert.ok((frieze.userData.borderCount ?? 0) >= 8, '四面皮什塔克外缘应有上下两道深色边线');
    assert.ok(friezeBox.min.y > bandBox.max.y, '外缘边线应在书法带上方');
    assert.ok(friezeBox.max.y < wallBox.max.y, '外缘边线不应越出皮什塔克顶');
    assert.ok(friezeBox.max.z > wallBox.max.z, '外缘边线是凸嵌的深色石材，不是凹陷阴影');
    for (const n of quadrants(frieze)) assert.ok(n > 4, '四向皮什塔克外缘都有边线');
    const fm = frieze.material as THREE.MeshStandardMaterial;
    const luma = fm.color.r * .3 + fm.color.g * .59 + fm.color.b * .11;
    assert.ok(luma < .35, '外缘边线应为深色石材镶嵌');
    const flowers = part(model, 'c11-spandrel-flowers');
    const flowerBox = bounds(flowers);
    assert.ok(flowerBox.max.y > bandBox.max.y + .01, '白书带上方留白带应由连续花叶卷草填充');
    const upperBandFlowers = worldVertices(flowers).filter((p) => p.y > bandBox.max.y + .005).length;
    assert.ok(upperBandFlowers > 200, `四面书带上方应有成片花带，实得 ${upperBandFlowers} 个顶点`);
  });
});

test('四心尖拱：肩部加宽、顶点收尖变钝，但拱脚开间与后墙覆盖仍成立', () => {
  withModel((model) => {
    const walls = part(model, 'c05-deep-facade-and-chamfers');
    const soffits = part(model, 'c05-curved-vault-soffits');
    const jambs = part(model, 'c05-inner-door-jambs');
    const wallBox = bounds(walls);
    const apex = bounds(soffits).max.y;
    const base = wallBox.min.y;
    const height = apex - base;

    // 只统计南立面一侧 (z > 1.6) 的墙框命中：射线穿过南、北两面开洞时不能误判为开敞。
    const blocksSouthFront = (x: number, y: number) =>
      rayFromFront(x, y, 4).intersectObject(walls, false).some((h) => h.point.z > 1.6);
    const halfWidthAt = (y: number) => {
      for (let x = .6; x >= -.6; x -= .002) {
        if (!blocksSouthFront(x, y)) return x;
      }
      return 0;
    };
    const lower = halfWidthAt(base + height * .25);
    const shoulder = halfWidthAt(base + height * .722);
    // 0.25 高度仍在直立拱脚段，半宽应等于设计开间的一半 (~0.6)。
    assert.ok(lower > .58 && lower < .61, `拱脚半宽应约 0.6，实得 ${lower.toFixed(3)}`);
    // 旧的哥特尖券在 .722 高度半宽约 .50；新的四心拱应更饱满但仍在收分。
    assert.ok(shoulder > .52 && shoulder < .57, `肩部半宽应宽于旧尖券，实得 ${shoulder.toFixed(3)}`);
    // 左右对称。
    const leftEdge = (() => {
      for (let x = -.6; x <= .6; x += .002) {
        if (!blocksSouthFront(x, base + height * .722)) return x;
      }
      return 0;
    })();
    assert.ok(Math.abs(leftEdge + shoulder) < .006, `左右拱肩应镜像对称（${leftEdge.toFixed(3)} / ${shoulder.toFixed(3)}）`);
    // 更宽的拱肩仍被 ±0.59 宽的后墙完整盖住：后墙顶附近的开洞半宽不应超过它。
    const nearTop = halfWidthAt(base + height * .93);
    assert.ok(nearTop < .59, '拱顶处开洞仍应在后墙宽度以内');
    // 后墙顶（穹顶下缘）不得低于拱顶（apex）——上口仍由穹顶封闭。
    assert.ok(bounds(jambs).max.y < apex, '后墙顶应低于尖拱顶点，由所述穹顶封闭');
  });
});

test('05 宣礼塔按轴心位移上界取 0.29° 轻外倾，保留 41.76 m 塔高与三层挑台', () => {
  withModel((model) => {
    const plinth = bounds(part(model, 'c02-plinth-arcade'));
    const unit = plinth.getSize(new THREE.Vector3()).x / 95.65;
    const average = (values: THREE.Vector3[]) => values
      .reduce((sum, point) => sum.add(point), new THREE.Vector3())
      .multiplyScalar(1 / values.length);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const minaret = part(model, `c09-minaret-${sx}-${sz}`);
        const finial = part(model, `c09-minaret-finial-${sx}-${sz}`);
        const seams = part(model, `c09-shaft-seams-${sx}-${sz}`);
        const points = worldVertices(minaret);
        // Measure the lean on the plain circular shaft-joint rings rather than
        // the stepped cupola: the lower cupola profile crowds the top slice and
        // biases a small-head-sample centroid even though every tower part is
        // transformed by the same rigid lean matrix.
        const jointPoints = worldVertices(seams);
        const jointMinY = Math.min(...jointPoints.map((point) => point.y));
        const jointMaxY = Math.max(...jointPoints.map((point) => point.y));
        const foot = average(jointPoints.filter((point) => point.y < jointMinY + .02));
        const head = average(jointPoints.filter((point) => point.y > jointMaxY - .02));
        const offsetX = head.x - foot.x;
        const offsetZ = head.z - foot.z;
        const lean = THREE.MathUtils.radToDeg(
          Math.atan2(Math.hypot(offsetX, offsetZ), head.y - foot.y),
        );

        assert.ok(Math.abs(lean - .29) < .02,
          `${sx},${sz} 塔心位移上界折算应为 0.29° ± 0.02°，实得 ${lean.toFixed(3)}°`);
        // Direction is deferred (taj-mahal:48): only the provisional outward sign is pinned here.
        assert.ok(offsetX * sx > .004, `${sx},${sz} 塔应按暂定外向约定倾斜（x）`);
        assert.ok(offsetZ * sz > .004, `${sx},${sz} 塔应按暂定外向约定倾斜（z）`);
        assert.equal(minaret.userData.leanDegrees, .29);

        const top = Math.max(bounds(minaret).max.y, bounds(finial).max.y);
        assert.ok(Math.abs((top - plinth.max.y) / unit - 41.76) < .05,
          `${sx},${sz} 塔高应约 41.76 m，实得 ${((top - plinth.max.y) / unit).toFixed(3)} m`);
        assert.equal(minaret.userData.segmentCount, 3);
        assert.equal(minaret.userData.balconyCount, 3);
        const heights: number[] = minaret.userData.balconyHeights;
        assert.equal(heights.length, 3);
        const ringPoints = [...points, ...worldVertices(seams)];
        for (const height of heights) {
          const band = ringPoints.filter((point) => Math.abs(point.y - height) < .022);
          assert.ok(band.length > 30, `y=${height.toFixed(3)} 处应有真实挑台环顶点`);
        }
      }
    }
  });
});
