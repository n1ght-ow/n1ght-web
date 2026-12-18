import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('white-house');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`white-house:${name}`);
  assert.ok(object, `缺少 ${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function* vertices(mesh: THREE.Mesh) {
  const attribute = mesh.geometry.getAttribute('position');
  for (let index = 0; index < attribute.count; index++) {
    yield [attribute.getX(index), attribute.getY(index), attribute.getZ(index)] as const;
  }
}

function firstHit(meshes: THREE.Object3D[], origin: number[], direction: number[]) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(origin[0], origin[1], origin[2]),
    new THREE.Vector3(direction[0], direction[1], direction[2]).normalize(),
    0,
    60,
  );
  return ray.intersectObjects(meshes, false)[0];
}

test('主楼体量保持 168×85.5 ft（51.2×26.1 m）长方形比例与 21.3 m 女儿墙高度', () => {
  withModel((model) => {
    const body = named(model, 'c02-c07-residence-openings-and-stone-reveals');
    const b = bounds(body);
    const width = b.max.x - b.min.x;
    const depth = b.max.z - b.min.z;
    assert.ok(Math.abs(width - 5.12) < .02, `主楼宽应为 5.12 场景单位，实际 ${width.toFixed(3)}`);
    assert.ok(Math.abs(width / depth - 51.2 / 26.1) < .04,
      `主楼长宽比 ${(width / depth).toFixed(3)} 应接近 51.2/26.1`);
    assert.ok(Math.abs(b.min.y - .15) < .07, '首层窗台自抬高的地上基座起算');
    const parapetTop = bounds(named(model, 'c08-open-stone-balustrade')).max.y;
    assert.ok(Math.abs(parapetTop * 10 - 21.3) < .6,
      `女儿墙顶 ${(parapetTop * 10).toFixed(2)} m 应接近官方 21.3 m（不含旗杆）`);
  });
});

test('南北主立面各十一开间、三层高窗，开窗为真实贯通窗洞', () => {
  withModel((model) => {
    const reveal = named(model, 'c02-c07-residence-openings-and-stone-reveals');
    const glass = named(model, 'c07-recessed-glazing');
    assert.equal(reveal.userData.bayCount, 11);
    assert.equal(reveal.userData.eastWestBayCount, 5);
    for (const y of [.34, .84, 1.56]) {
      const hit = firstHit([reveal, glass], [-2.27, y, 4], [0, 0, -1]);
      assert.ok(hit, `南立面端开间 y=${y} 应有窗洞`);
      assert.equal(hit.object, glass, `y=${y} 应从窗洞看到退入玻璃而不是实墙`);
      assert.ok(hit.point.z > 1.15 && hit.point.z < 1.31);
    }
  });
});

test('每扇双悬窗为 3×4 六格玻璃并保留较粗的中央会合横档', () => {
  withModel((model) => {
    const sash = named(model, 'c07-sash-muntins');
    assert.deepEqual(sash.userData.windowLayout, {
      columns: 3,
      rows: 4,
      panesPerWindow: 12,
      doubleHungMeetingRail: true,
    });
    assert.ok(sash.geometry.getAttribute('position').count > 10000,
      '窗格几何应覆盖四面立面的全部窗扇');
    const b = bounds(sash);
    assert.ok(b.max.x - b.min.x > 4.9 && b.max.z - b.min.z > 2.4);
  });
});

test('州层窗楣沿立面严格交替三角与弧形山花，南北与东西共 31 樘', () => {
  withModel((model) => {
    const triangle = named(model, 'c07-triangular-window-pediments');
    const segmental = named(model, 'c07-segmental-window-pediments');
    assert.equal(triangle.userData.pedimentStyle, 'triangular');
    assert.equal(segmental.userData.pedimentStyle, 'segmental');
    assert.equal(triangle.userData.count, 18);
    assert.equal(segmental.userData.count, 13);
    assert.deepEqual(triangle.userData.byFacade, { south: 6, north: 6, eastWest: 6 });
    assert.deepEqual(segmental.userData.byFacade, { south: 5, north: 4, eastWest: 4 });
    const southSequence = triangle.userData.sequences.south as string[];
    assert.equal(southSequence.length, 11);
    for (let index = 1; index < southSequence.length; index++) {
      assert.notEqual(southSequence[index], southSequence[index - 1],
        `南立面第 ${index + 1} 跨窗楣应与相邻跨交替`);
    }
    assert.deepEqual(triangle.userData.sequences.north, southSequence.filter((_, index) => index !== 5),
      '北立面中央门洞取代了中跨窗楣，其余节奏与南面一致');
    assert.equal(triangle.userData.sequences.side.length, 10,
      '东西两立面各五跨，共用同一交替节奏');

    const bays = [-2.27, -1.88, -1.48, -1.10, -.58, 0, .58, 1.10, 1.48, 1.88, 2.27];
    const clusters = (mesh: THREE.Mesh, accept: (x: number, z: number) => boolean) => {
      const used = new Set<number>();
      for (const [x, y, z] of vertices(mesh)) {
        if (y < 1.05 || y > 1.25 || !accept(x, z)) continue;
        let nearest = 0;
        for (let index = 1; index < bays.length; index++) {
          if (Math.abs(x - bays[index]) < Math.abs(x - bays[nearest])) nearest = index;
        }
        used.add(nearest);
      }
      return used.size;
    };
    const south = (x: number, z: number) => z > 1 && Math.abs(x) < 2.45;
    const north = (x: number, z: number) => z < -1 && Math.abs(x) < 2.45;
    assert.equal(clusters(triangle, south), 6, '南立面有六樘三角窗楣为实体几何');
    assert.equal(clusters(segmental, south), 5, '南立面有五樘弧形窗楣为实体几何');
    assert.equal(clusters(triangle, north), 6, '北立面有六樘三角窗楣为实体几何');
    assert.equal(clusters(segmental, north), 4, '北立面有四樘弧形窗楣为实体几何');
  });
});

test('北门廊三角山花保持约 1:5 的古典缓坡并高耸于檐口之上', () => {
  withModel((model) => {
    const trim = named(model, 'c03-north-pediment-porte-cochere-and-steps');
    let apexX = 0;
    let apexY = -Infinity;
    let eaveX = 0;
    let eaveY = Infinity;
    for (const [x, y] of vertices(trim)) {
      if (y > apexY) { apexY = y; apexX = x; }
      if (y > 1.9 && Math.abs(x) > eaveX) { eaveX = Math.abs(x); eaveY = y; }
    }
    assert.ok(Math.abs(apexX) < .05, '山花顶点位于北门廊中轴');
    assert.ok(apexY > 2.3, '山花顶点高于 1.963 的三角底边');
    const pitch = (apexY - eaveY) / (2 * eaveX);
    assert.ok(pitch > .16 && pitch < .26,
      `山花坡度比 ${pitch.toFixed(3)} 应从实景的低缓三角山花量得`);
    assert.ok(eaveX > .8 && eaveX < .95);
    const entablature = bounds(trim);
    assert.ok(entablature.min.y < .5, '北门廊台阶落到车廊地面');
  });
});

test('北门廊为四根前柱加两根回柱，前柱成排立于车廊前沿', () => {
  withModel((model) => {
    const columns = named(model, 'c03-north-four-front-and-two-return-columns');
    assert.equal(columns.userData.frontColumns, 4);
    assert.equal(columns.userData.returnColumns, 2);
    for (const x of [-.755, -.251, .251, .755]) {
      const hit = firstHit([columns], [x, 1.2, -6], [0, 0, 1]);
      assert.ok(hit, `x=${x} 处应有北门廊前柱`);
      assert.ok(hit.point.z < -2.2, `x=${x} 前柱应位于门廊前沿`);
    }
    for (const side of [-1, 1]) {
      const hit = firstHit([columns], [0, 1.1, -1.77], [side, 0, 0]);
      assert.ok(hit, `侧 ${side} 应有回柱`);
      assert.ok(Math.abs(hit.point.x) > .6, '回柱退到门廊两翼');
    }
    assert.ok(columns.geometry.getAttribute('position').count > 6000,
      '六根柱的柱身凹槽、柱础与爱奥尼涡卷均为真实几何');
  });
});

test('北入口半圆扇窗位于列柱之后的主墙、中央门扇正上方', () => {
  withModel((model) => {
    const fanlight = named(model, 'c03-north-fanlight-glazing');
    assert.equal(fanlight.userData.radius, .132);
    assert.equal(fanlight.userData.spokes, 5);
    const b = bounds(fanlight);
    assert.ok(b.max.x - b.min.x > .22, '扇窗应有可辨认的半圆宽度');
    assert.ok(b.max.y - b.min.y > .10 && b.max.y - b.min.y < .20, '扇窗应为半圆而非整圆');
    assert.ok(b.min.z > -1.4 && b.max.z < -1.25, '扇窗贴在北立面主墙上，不在山花内');
    assert.ok(b.min.y > 1.0 && b.max.y < 1.3, '扇窗位于门楣以上、檐部以下');
  });
});

test('北门廊正中央垂挂一盏黑铁灯笼，链条自檐底吊下', () => {
  withModel((model) => {
    const lantern = named(model, 'c03-portico-hanging-lantern-and-chain');
    assert.equal(lantern.userData.lanternCount, 1);
    const b = bounds(lantern);
    assert.ok(Math.abs(b.min.x + b.max.x) < .03, '灯笼对中');
    assert.ok(b.max.y > 1.8 && b.max.y < 1.9, '链条顶端接在檐部');
    assert.ok(b.min.y > .75 && b.min.y < .95, '灯笼悬在人视高度上方');
    assert.ok(b.min.z > -2.3 && b.max.z < -1.4, '灯笼退在前柱之后');
    const glass = named(model, 'c03-portico-lantern-glazing');
    const gb = bounds(glass);
    assert.ok(gb.min.y > b.min.y && gb.max.y < b.max.y, '灯罩玻璃包在铁框之内');
    model.applyNightGlow(1);
    assert.ok((glass.material as THREE.MeshStandardMaterial).emissiveIntensity > .5,
      '入夜后门廊灯笼亮起暖光');
  });
});

test('南门廊六根爱奥尼柱沿半圆弧等距排布并支撑弧形檐部', () => {
  withModel((model) => {
    const columns = named(model, 'c04-six-ionic-columns');
    assert.equal(columns.userData.columnCount, 6);
    assert.equal(columns.userData.columnOrder, 'Ionic');
    let runs = 0;
    let previous = false;
    for (let degree = -85; degree <= 85; degree += 1) {
      const angle = degree * Math.PI / 180;
      const hit = firstHit([columns], [0, 1.0, 1.27], [Math.sin(angle), 0, Math.cos(angle)]);
      const current = Boolean(hit && hit.distance < 1.25);
      if (current && !previous) runs++;
      previous = current;
    }
    assert.equal(runs, 6, '水平扫过南侧半圆应依次命中六根独立柱');
    const b = bounds(columns);
    assert.ok(b.min.x < -1 && b.max.x > 1, '柱列跨越弧形正面');
    assert.ok(b.max.z > 2.15, '柱列探出南立面主体');
  });
});

test('南半圆厅五扇平顶窗补齐交替窗楣，并统一为 3×4 六格双悬窗', () => {
  withModel((model) => {
    const pediments = named(model, 'c04-south-bow-window-pediments');
    assert.equal(pediments.userData.bayCount, 5);
    assert.equal(pediments.userData.windowHead, 'flat');
    assert.deepEqual(pediments.userData.styleSequence,
      ['segmental', 'triangular', 'segmental', 'triangular', 'segmental']);
    const pb = bounds(pediments);
    assert.ok(pb.max.x - pb.min.x > .75, '五跨窗楣顺着弧墙展开');
    assert.ok(pb.min.y > 1.13 && pb.max.y < 1.225, '窗楣位于窗顶与阳台楼板之间');
    assert.ok(pediments.geometry.getAttribute('position').count > 400,
      '窗楣、檐口线脚均为真实几何');

    const joints = named(model, 'c04-south-stone-joints-and-sashes');
    assert.deepEqual(joints.userData.southBowSashGrid, { columns: 3, rows: 4 });
    assert.equal(joints.userData.southBowWindowHead, 'flat');
    assert.equal(joints.userData.southBowBays, 5);
    const infill = named(model, 'c04-south-portal-and-window-infill');
    assert.equal(infill.userData.southBowWindowBays, 5);
  });
});

test('杜鲁门阳台为暗色铁栏杆，两道弧梯各 22 步对称降至南草坪', () => {
  withModel((model) => {
    const stairs = named(model, 'c06-two-south-stair-flights');
    assert.equal(stairs.userData.flights, 2);
    assert.equal(stairs.userData.stepsPerFlight, 22);
    const sb = bounds(stairs);
    assert.ok(Math.abs(sb.min.x + sb.max.x) < .02, '两跑弧梯左右对称');
    assert.ok(sb.min.y < .12 && sb.max.y > .43, '楼梯从草坪升到平台');
    assert.ok(sb.max.x - sb.min.x > 3.5, '双弧梯在南门廊两翼展开');
    const ironwork = named(model, 'c05-curved-truman-balcony-and-stair-ironwork');
    assert.equal(ironwork.userData.balcony, 'Truman');
    assert.equal(ironwork.userData.balconyArcDegrees, 180);
    assert.equal(ironwork.userData.stairRailFlights, 2);
    const ib = bounds(ironwork);
    assert.ok(ib.min.y < .2 && ib.max.y > 1.28, '栏杆包含双梯扶手与上层阳台栏杆');
    const material = ironwork.material as THREE.MeshStandardMaterial;
    assert.ok(material.color.r < .25 && material.color.g < .25,
      '杜鲁门阳台与梯栏为深色铁艺而非白石');
  });
});

test('屋顶透空石栏环绕主楼与南弧，十二座烟囱分列南北屋坡', () => {
  withModel((model) => {
    const balustrade = named(model, 'c08-open-stone-balustrade');
    assert.ok(Number(balustrade.userData.balusterCount) > 150, '透空栏板由成排瓶形栏杆柱组成');
    assert.ok(Number(balustrade.userData.pierCount) >= 24, '栏板由实心墩分段');
    assert.equal(balustrade.userData.wrapsSouthBow, true);
    const bb = bounds(balustrade);
    assert.ok(bb.max.z > 2.2 && bb.min.z < -1.2, '女儿墙石栏绕到南侧半圆门廊顶');
    assert.ok(bb.max.y > 2.05 && bb.max.y < 2.15, '栏板顶符合 21.3 m 女儿墙口径');
    assert.ok(balustrade.geometry.getAttribute('position').count > 12000,
      '栏杆柱为立体几何而非贴图');

    const chimneys = named(model, 'c09-roof-chimneys');
    assert.equal(chimneys.userData.chimneyCount, 12);
    assert.equal(chimneys.userData.perFace, 6);
    const clusters: Array<{ x: number; z: number }> = [];
    for (const [x, y, z] of vertices(chimneys)) {
      if (y < 2.1) continue;
      const found = clusters.find((cluster) => Math.abs(cluster.x - x) < .30 && Math.abs(cluster.z - z) < .30);
      if (!found) clusters.push({ x, z });
    }
    assert.equal(clusters.length, 12, '几何上确有十二座独立烟囱');
    assert.ok(clusters.filter((cluster) => cluster.z > 0).length === 6 &&
      clusters.filter((cluster) => cluster.z < 0).length === 6, '南北屋坡各六座');
    assert.ok(bounds(chimneys).max.y > bounds(named(model, 'c08-hipped-roof-and-south-terrace-cover')).max.y,
      '烟囱伸出板岩屋面');
  });
});

test('旗杆上悬挂十三道红白条纹、蓝底五十星的美国国旗', () => {
  withModel((model) => {
    const red = named(model, 'c09-flag-red-stripes');
    const white = named(model, 'c09-flag-white-stripes');
    const canton = named(model, 'c09-flag-canton');
    const stars = named(model, 'c09-flag-stars');
    assert.equal(red.userData.stripeCount, 7);
    assert.equal(white.userData.stripeCount, 6);
    assert.equal(red.userData.topAndBottomRed, true);
    assert.equal(canton.userData.stripeHeightCanton, 7);
    assert.equal(stars.userData.starCount, 50);
    assert.equal(red.geometry.getAttribute('position').count, 7 * 24);
    assert.equal(white.geometry.getAttribute('position').count, 6 * 24);
    assert.equal(stars.geometry.getAttribute('position').count, 50 * 24);
    const rb = bounds(red);
    assert.ok(rb.min.y > 2.7 && rb.max.y < 3.0, '国旗挂在旗杆顶端');
    assert.ok(rb.min.x >= 0 && rb.max.x - rb.min.x > .25, '国旗从旗杆向一侧飘展');
    const cb = bounds(canton);
    assert.ok(cb.min.x < cb.max.x && cb.min.x < rb.min.x + .2, '蓝底在靠旗杆的上角');
    assert.ok(cb.max.y > rb.max.y - .03, '蓝底占上方七道条纹的高度');
    const redColor = (red.material as THREE.MeshStandardMaterial).color;
    const blueColor = (canton.material as THREE.MeshStandardMaterial).color;
    assert.ok(redColor.r > redColor.b, '条纹红');
    assert.ok(blueColor.b > blueColor.r, '旗角蓝');
  });
});

test('南门廊中央券门两侧安装一对壁灯，底层保留三个半圆券口', () => {
  withModel((model) => {
    const lanterns = named(model, 'c04-south-entry-lanterns');
    assert.equal(lanterns.userData.count, 2);
    const lb = bounds(lanterns);
    assert.ok(Math.abs(lb.min.x + lb.max.x) < .02, '一对壁灯左右对称');
    assert.ok(lb.min.x < -.15 && lb.max.x > .15, '壁灯分列中央券门两侧');
    assert.ok(lb.min.z > 2.25, '壁灯贴装在南门廊弧形石墙正面');
    assert.ok(lb.min.y > .28 && lb.max.y < .55, '壁灯位于底层券口高度');
    const glass = named(model, 'c04-south-entry-lantern-glazing');
    assert.equal(glass.userData.count, 2);
    assert.ok(bounds(glass).min.y > .3 && bounds(glass).max.y < .46);
    const infill = named(model, 'c04-south-portal-and-window-infill');
    assert.equal(infill.userData.groundFloorArches, 3);
    model.applyNightGlow(1);
    assert.ok((glass.material as THREE.MeshStandardMaterial).emissiveIntensity > .5,
      '壁灯入夜后亮起');
  });
});

test('东西柱廊各七柱六开间，前部通透、柱后为退入门窗扇', () => {
  withModel((model) => {
    for (const side of [-1, 1]) {
      const columns = named(model, `c10-open-colonnade-${side}-columns`);
      const roof = named(model, `c10-open-colonnade-${side}-roof-floor`);
      const inner = named(model, `c10-open-colonnade-${side}-inner-wall-piers`);
      const glazing = named(model, `c10-open-colonnade-${side}-recessed-doors-and-windows`);
      assert.equal(columns.userData.columnCount, 7);
      assert.equal(columns.userData.bayCount, 6);
      assert.equal(roof.userData.bayCount, 6);
      const pitch = Number(columns.userData.bayPitch);
      const axisX = Number(columns.userData.axisX);
      const axisZ = Number(columns.userData.axisZ);
      const cb = bounds(columns);
      assert.ok(Math.abs((cb.max.x - cb.min.x) - pitch * 6) < .14,
        '七柱把柱廊划分为六个等宽开间');
      const gapX = axisX + pitch / 2;
      const throughBay = firstHit([columns], [gapX, .40, axisZ + .7], [0, 0, -1]);
      assert.equal(throughBay, undefined, `侧 ${side} 的柱间应完全通透`);
      const hit = firstHit([columns, inner], [gapX, .40, axisZ + .7], [0, 0, -1]);
      assert.ok(hit, '穿过开间应到达退入的柱廊内墙');
      assert.ok(hit.point.z < .18, '柱廊内墙在柱列之后退入');
      assert.ok(bounds(glazing).max.z < 0, '退入墙上的玻璃门窗在柱轴之后');
      assert.ok(bounds(roof).max.y > bounds(columns).max.y + .03, '低平屋盖压住柱列');
    }
  });
});

test('东西立面各五开间，仅上层中央一樘为拱窗', () => {
  withModel((model) => {
    const reveal = named(model, 'c02-c07-residence-openings-and-stone-reveals');
    const glass = named(model, 'c07-recessed-glazing');
    assert.equal(reveal.userData.eastWestBayCount, 5);
    assert.equal(reveal.userData.eastWestCenterArchLevel, 2);
    const archedCorner = firstHit([reveal, glass], [5, 1.79, .06], [-1, 0, 0]);
    assert.ok(archedCorner, '东立面中央拱窗在窗头两角收进');
    assert.equal(archedCorner.object, reveal, '拱窗两角为实墙，拱腹以上才收进');
    const flatNeighbour = firstHit([reveal, glass], [5, 1.79, .59], [-1, 0, 0]);
    assert.ok(flatNeighbour, '东立面相邻平头窗同高度仍应有玻璃');
    assert.equal(flatNeighbour.object, glass, '相邻平头窗为平头窗洞');
  });
});

test('白色涂装砂岩、灰绿板岩屋面与夜间暖光窗保持真实材质关系', () => {
  withModel((model) => {
    const wall = named(model, 'c02-c07-residence-openings-and-stone-reveals')
      .material as THREE.MeshStandardMaterial;
    const wallHsl = { h: 0, s: 0, l: 0 };
    wall.color.getHSL(wallHsl);
    assert.ok(wallHsl.l > .72 && wallHsl.s < .35, '白宫外墙应为低饱和高明度白色涂层');
    assert.ok(wall.roughness > .6 && wall.roughness < .95, '砂岩石材粗糙无金属光泽');
    assert.equal(wall.metalness, 0);

    const slate = named(model, 'c08-hipped-roof-and-south-terrace-cover')
      .material as THREE.MeshStandardMaterial;
    const slateHsl = { h: 0, s: 0, l: 0 };
    slate.color.getHSL(slateHsl);
    assert.ok(slateHsl.l < wallHsl.l - .15, '板岩屋顶较外墙明显为深灰绿');
    assert.ok(slate.roughness > .55, '板岩屋面非镜面');

    const glassMesh = named(model, 'c07-recessed-glazing');
    const glass = glassMesh.material as THREE.MeshStandardMaterial;
    model.applyNightGlow(0);
    const dayGlow = glass.emissiveIntensity;
    model.applyNightGlow(1);
    const nightGlow = glass.emissiveIntensity;
    assert.ok(nightGlow > dayGlow * 5 && nightGlow > .4, '入夜后撤回的玻璃窗亮起暖黄灯光');
    assert.ok((glass.color.b > glass.color.r), '日间玻璃偏冷灰蓝');
  });
});
