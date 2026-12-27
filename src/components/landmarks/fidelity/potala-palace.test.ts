import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type BuiltPotala = ReturnType<typeof buildArchitectureModel>;
type MeshLookup = (name: string) => THREE.Mesh;

const withPotala = (run: (model: BuiltPotala, mesh: MeshLookup) => void) => {
  const model = buildArchitectureModel('potala-palace');
  try {
    model.root.updateMatrixWorld(true);
    run(model, (name) => {
      const object = model.root.getObjectByName('potala-palace:' + name);
      assert.ok(object instanceof THREE.Mesh, `缺少网格 potala-palace:${name}`);
      return object;
    });
  } finally {
    model.dispose();
  }
};

const bounds = (mesh: THREE.Mesh) => new THREE.Box3().setFromObject(mesh);
const vertexCount = (mesh: THREE.Mesh) => mesh.geometry.getAttribute('position').count;
const standard = (mesh: THREE.Mesh) => mesh.material as THREE.MeshStandardMaterial;
// The plan outline of a crown is measured on the actual merged geometry: the
// convex hull of every x/z vertex is 4-corner for the existing rectangle-based
// roofs and 6-corner for the two hexagonal crowns (not read from userData).
const planHullCornerCount = (mesh: THREE.Mesh) => {
  const position = mesh.geometry.getAttribute('position');
  const points: [number, number][] = [];
  for (let i = 0; i < position.count; i++) points.push([position.getX(i), position.getZ(i)]);
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const unique = points.filter((point, index) => index === 0
    || Math.abs(point[0] - points[index - 1][0]) > 1e-6
    || Math.abs(point[1] - points[index - 1][1]) > 1e-6);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const point of unique) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 1e-10) lower.pop();
    lower.push(point);
  }
  const upper: [number, number][] = [];
  for (let i = unique.length - 1; i >= 0; i--) {
    const point = unique[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 1e-10) upper.pop();
    upper.push(point);
  }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  // Curved/eased eave corners are sampled by a few very close hull vertices;
  // group those corner fractions (<=.05 u apart) back into one corner before
  // comparing 4-corner rectangles with 6-corner hexagons.
  const visited = new Set<number>();
  let corners = 0;
  for (let i = 0; i < hull.length; i++) {
    if (visited.has(i)) continue;
    corners++;
    visited.add(i);
    for (let j = i + 1; j < hull.length; j++) {
      if (!visited.has(j) && Math.hypot(hull[i][0] - hull[j][0], hull[i][1] - hull[j][1]) < .05) visited.add(j);
    }
  }
  return corners;
};
const uniqueSorted = (values: number[], tolerance = 1e-5) => {
  values.sort((a, b) => a - b);
  return values.filter((value, index) => index === 0 || Math.abs(value - values[index - 1]) > tolerance);
};

test('南坡挡土墙只在朝南的可见坡面断成多段，端头回坡而不绕到北面', () => {
  withPotala((_, mesh) => {
    const walls = mesh('c01-stone-terraces-and-retaining-walls');
    const box = bounds(walls);
    assert.ok(box.min.z > .2, '挡土墙必须全部落在南坡；旧几何的回坡端绕到了 z<0 的北面');
    assert.ok(box.max.z > 1.9, '南坡挡土墙应当沿等高线向上收拢');
    assert.ok(box.max.x - box.min.x > 7, '挡土墙分布在东西两肩，不是孤立短桩');
    assert.ok((walls.userData.terraceRunCount as number) >= 6);
    assert.ok((walls.userData.terraceReturnCount as number) >= 10);
    assert.equal(walls.userData.terraceFace, 'south');
  });
});

test('南坡新增成层岩带和较大破碎岩块，全部只在南侧岩壁', () => {
  withPotala((_, mesh) => {
    const strata = mesh('c01-south-rock-strata');
    const box = bounds(strata);
    assert.ok(vertexCount(strata) > 3000, '岩层需要有可见的层理体积，不是贴图线');
    assert.ok((strata.userData.stratumCount as number) >= 70);
    assert.ok(box.min.z > .2);
    assert.ok(box.max.x - box.min.x > 7);
    assert.ok(box.min.y < .5 && box.max.y > 1.8, '岩层要贯穿山体中下部多道等高带');
    assert.ok(vertexCount(mesh('c01-broken-rock-outcrops')) > 1000);
    assert.ok(bounds(mesh('c01-broken-rock-outcrops')).min.z > .2);
  });
});

test('南坡岩隙保留并加密圆柏灌丛，与北坡既有灌丛同时存在', () => {
  withPotala((_, mesh) => {
    const scrub = mesh('c01-south-slope-juniper');
    const box = bounds(scrub);
    assert.ok((scrub.userData.clumpCount as number) >= 75);
    assert.ok(vertexCount(scrub) > 3000);
    assert.ok(box.min.z > .2, '新南坡灌丛不能越过山脊到背面');
    assert.ok(box.min.y > .69, '灌丛不能进入最低一段登殿路');
    assert.ok(box.max.y < 2.2);
    const north = mesh('c01-north-slope-scrub');
    assert.ok(bounds(north).min.y > .6);
    assert.ok(vertexCount(north) > 3000);
  });
});

test('南坡登殿道是五段之字形折返，每段上升并交替东西，末段接入德阳厦口', () => {
  withPotala((_, mesh) => {
    const treads = mesh('c02-south-switchback-tread-surfaces');
    const route = treads.userData.routePoints as number[][];
    assert.equal(route.length, 6);
    assert.equal(treads.userData.switchbackLegCount, 5);
    const xDirections: number[] = [];
    for (let i = 1; i < route.length; i++) {
      assert.ok(route[i][1] > route[i - 1][1], '每一折返段都应当向上升');
      assert.ok(route[i][2] < route[i - 1][2] + .001, '折返路径总体向南侧山下折回');
      const dx = route[i][0] - route[i - 1][0];
      if (Math.abs(dx) > .5) xDirections.push(Math.sign(dx));
    }
    assert.deepEqual(xDirections, [-1, 1, -1, 1], '长段应在东西两肩之间交替折返');
    const landing = route.at(-1)!;
    const mouth = mesh('c03-deyangshar-platform-walls').userData.stairMouth as {
      centerX: number;
      width: number;
      backZ: number;
    };
    assert.ok(Math.abs(landing[0] - mouth.centerX) < .02, '末段应对准庭院登殿口中线');
    assert.ok(Math.abs(landing[2] - mouth.backZ) <= .05, '末段高度应与德阳厦门口相接');
    assert.ok(landing[1] > 2, '登殿道应从山脚升到约 2 单位高的平台');
  });
});

test('德阳厦东庭院约一千五百平方米，南侧留出比庭院窄得多的登殿口', () => {
  withPotala((_, mesh) => {
    const walls = mesh('c03-deyangshar-platform-walls');
    const box = bounds(walls);
    const area = (box.max.x - box.min.x) * (box.max.z - box.min.z) * 28 * 28;
    assert.ok(area > 1450 && area < 1620, `庭院面积应接近史料 1500 m²，实算 ${area.toFixed(0)} m²`);
    const mouth = walls.userData.stairMouth as {
      centerX: number;
      width: number;
      frontZ: number;
      backZ: number;
    };
    assert.ok(mouth.width < (box.max.x - box.min.x) * .25, '登殿口只是庭院宽度的一小段');
    assert.ok(Math.abs(mouth.frontZ - box.max.z) < .05, '登殿口应当朝南侧山坡开');
    assert.ok(mouth.backZ > box.min.z && mouth.backZ < box.max.z);
    assert.equal(walls.userData.retainingPierCount, 2);
  });
});

test('白宫大面积素白墙的上段 31% 才有黑板窗，且北立面背面窗带同样密集', () => {
  withPotala((_, mesh) => {
    const casings = mesh('c07-white-timber-casings');
    assert.deepEqual(casings.userData.whiteWindowBand, { startFraction: .69, endFraction: 1 });
    assert.ok((casings.userData.windowCount as number) > 900, '白宫四面窗带应有近千樘窗');
    assert.ok(vertexCount(casings) > 85000);
    const positions = casings.geometry.getAttribute('position');
    let rear = 0;
    let front = 0;
    for (let i = 0; i < positions.count; i++) {
      const z = positions.getZ(i);
      if (z < -.5) rear++;
      else if (z > .5) front++;
    }
    assert.ok(rear > 50000, '背面（-Z）是窗带最密的一面，不能只做南面');
    assert.ok(front > 15000, '朝南白墙面也有成排黑板窗');
    const box = bounds(casings);
    assert.ok(box.min.y > 2.3, '窗带下方应留出大面积素白收分墙');
    assert.ok(box.max.y - box.min.y < .8, '窗带只占墙身上段，不能铺满整面墙');
  });
});

test('藏式窗套是上宽下窄的黑色梯形，而不是矩形框或向下收窄', () => {
  withPotala((_, mesh) => {
    const white = mesh('c07-white-timber-casings');
    const red = mesh('c07-red-timber-casings');
    assert.ok((white.userData.trapezoidTopToSillWidthRatio as number) > 1.15);
    assert.ok((white.userData.trapezoidTopToSillWidthRatio as number) < 1.4);
    assert.equal(white.userData.trapezoidTopToSillWidthRatio, red.userData.trapezoidTopToSillWidthRatio);
    assert.ok((white.userData.windowCount as number) > 900);
    assert.ok((red.userData.windowCount as number) > 300);
    assert.ok(vertexCount(mesh('c07-red-recessed-shutters')) > 10000);
    assert.ok(vertexCount(mesh('c07-white-recessed-shutters')) > 60000);
  });
});

test('窗套与窗楣只是浅浮墙皮的木作，不再外挑成近一米深的搁板', () => {
  withPotala((_, mesh) => {
    const casings = bounds(mesh('c07-white-timber-casings'));
    const hoods = bounds(mesh('c07-white-sills-and-hoods'));
    const relief = hoods.max.z - casings.max.z;
    assert.ok(relief > .002, '窗楣应略压在窗套外');
    assert.ok(relief < .03, `窗楣只应浅浮墙皮，现多出 ${relief.toFixed(3)} 单位`);
    assert.ok((mesh('c07-white-timber-casings').userData.maxWallProjection as number) <= .02);
    assert.ok(standard(mesh('c07-white-sills-and-hoods')).roughness > .7);
    assert.ok(vertexCount(mesh('c07-white-recessed-shutters')) > 60000, '窗洞内应有退进的黑帘/窗扇');
  });
});

test('七座鎏金铜顶保持独立金属材质，中央主顶最高、最大并盖在红宫之上', () => {
  withPotala((_, mesh) => {
    const roofs = [1, 2, 3, 4, 5, 6, 7].map((index) => mesh('c08-gilded-canopy-' + index));
    const boxes = roofs.map(bounds);
    for (const roof of roofs) {
      const material = standard(roof);
      assert.ok(material.metalness > .6, '金顶应为黄铜/鎏金金属，不是普通石块');
      assert.ok(material.roughness < .5);
      assert.ok(vertexCount(roof) > 5000, '屋面应有瓦垄起伏');
    }
    const main = boxes[0];
    for (const other of boxes.slice(1)) assert.ok(main.max.y > other.max.y);
    const area = (b: THREE.Box3) => (b.max.x - b.min.x) * (b.max.z - b.min.z);
    const others = boxes.slice(1).reduce((sum, b) => sum + area(b), 0) / 6;
    assert.ok(area(main) > others * 1.7, '中央主殿金顶应明显大于其余六座配殿金顶');
    assert.ok(main.min.x < -.3 && main.max.x > -.6);
  });
});

test('七座金顶各有中央宝顶，五座歇山式另有两端脊刹，最高刹尖仍达 115.703 m', () => {
  withPotala((_, mesh) => {
    const finials = mesh('c08-ridge-caps-and-victory-finials');
    assert.equal(finials.userData.centralFinialCount, 7);
    assert.equal(finials.userData.ridgeEndFinialCount, 10);
    assert.ok(vertexCount(finials) > 2000);
    const box = bounds(finials);
    assert.ok(Math.abs(box.max.y - 115.703 / 28) < .001);
    assert.ok(box.max.y > bounds(mesh('c08-upturned-gold-eave-rails')).max.y);
    assert.ok(standard(finials).metalness > .6);
  });
});

test('红宫上檐挂十二枚鎏金圆饰，中央另有带 14 枚金钉的鎏金饰板', () => {
  withPotala((_, mesh) => {
    const roundels = mesh('c06-red-frieze-gilt-roundels');
    const rb = bounds(roundels);
    assert.equal(roundels.userData.roundelCount, 12);
    assert.ok(rb.max.x - rb.min.x > 2, '圆饰应横跨红宫正檐');
    assert.ok(rb.min.z > .5, '圆饰只挂在朝南的正檐上');
    assert.ok(rb.max.y - rb.min.y > .045 && rb.max.y - rb.min.y < .075);
    assert.ok(standard(roundels).metalness > .6);
    const tablet = mesh('c06-red-frieze-gilded-ornament-tablet');
    assert.equal(tablet.userData.bossCount, 14);
    const tb = bounds(tablet);
    assert.ok(tb.min.y > rb.min.y && tb.max.y < 3.68);
    assert.ok(tb.max.x - tb.min.x < rb.max.x - rb.min.x, '饰板应居中收在通长圆饰列之内');
    assert.ok(tb.max.z > .5);
  });
});

test('白宫与红宫檐口都是深栗色边玛枝带，深出墙皮并压在白墙平顶之上', () => {
  withPotala((_, mesh) => {
    const white = mesh('c06-white-pema-friezes');
    const red = mesh('c06-red-pema-friezes');
    for (const [frieze, color] of [[white, 'white'], [red, 'red']] as const) {
      assert.equal(frieze.userData.pemaBand, color);
      assert.ok((frieze.userData.pemaBandHeight as number) > .11, '边玛带是深檐带而非细线');
      assert.ok((frieze.userData.pemaOverhang as number) > .1);
      const material = standard(frieze);
      assert.equal(material.color.getHex(), 0x4f2b22);
      assert.ok(material.roughness > .9, '干枝束边玛应粗糙哑光');
    }
    const whiteParapets = bounds(mesh('c06-white-roof-parapets'));
    assert.ok(bounds(white).max.y < whiteParapets.max.y, '白墙平顶白色压顶应压在边玛檐带之上');
    assert.ok(bounds(white).min.y > 2.4 && bounds(red).min.y > 3.2);
  });
});

test('西南角是两段收分的圆形白碉楼，顶部有边玛环带压顶', () => {
  withPotala((_, mesh) => {
    const bastion = mesh('c04-southwest-battered-round-bastion');
    const box = bounds(bastion);
    assert.equal(bastion.userData.bastionStages, 2);
    const bottom = bastion.userData.bastionBottomRadius as number;
    const top = bastion.userData.bastionTopRadius as number;
    assert.ok(bottom > top * 1.25, '圆形碉楼应下大上小收分');
    assert.ok(Math.abs(box.max.x - box.min.x - bottom * 2) < .06);
    assert.ok(Math.abs(box.max.z - box.min.z - bottom * 2) < .06);
    assert.ok((box.min.x + box.max.x) / 2 < -3.8, '碉楼坐落在西南角');
    assert.ok((box.min.z + box.max.z) / 2 > 0, '碉楼呑入南坡前缘');
    const collar = mesh('c04-west-bastion-pema-collar-and-cap');
    assert.ok(collar.userData.wrapsBastionTop);
    assert.ok(bounds(collar).max.y > box.max.y);
  });
});

test('山脚围合墙上有三座门洞，东南与西北对角各一座角楼且都低于宫体', () => {
  withPotala((_, mesh) => {
    const enclosure = mesh('c10-enclosure-wall-and-south-gate');
    assert.equal(enclosure.userData.gateCount, 3);
    assert.ok(bounds(enclosure).max.y < .5, '山脚宫墙应显著低于宫殿基座');
    const towers = mesh('c10-southeast-and-northwest-corner-towers');
    assert.equal(towers.userData.cornerTowerCount, 2);
    const centers = towers.userData.towerCenters as Array<[number, number]>;
    assert.equal(centers.length, 2);
    const se = centers.find(([x, z]) => x > 0 && z > 0);
    const nw = centers.find(([x, z]) => x < 0 && z < 0);
    assert.ok(se && nw, '应有一座东南角楼和一座西北角楼');
    const box = bounds(towers);
    assert.ok(box.min.x < -3.5 && box.max.x > 4.4 && box.min.z < -1.8 && box.max.z > 2.3);
  });
});

test('白浆墙上部窗带下方有 720 道垂流痕，最长流到窗带之下', () => {
  withPotala((_, mesh) => {
    const drips = mesh('c09-lime-finish-vertical-runs');
    assert.equal(drips.userData.runCount, 720);
    assert.equal(drips.userData.startsBelowWindowBand, true);
    const db = bounds(drips);
    const wb = bounds(mesh('c07-white-timber-casings'));
    assert.ok(db.min.y < wb.min.y - .2, '垂流痕应越过窗台向下挂到白墙');
    assert.ok(db.max.y < wb.max.y);
    assert.ok(db.min.y > 1.95, '流痕集中在墙身上部，不到山脚');
    const material = standard(drips);
    assert.ok(material.roughness > .9);
    assert.notEqual(material.color.getHex(), standard(mesh('c04-west-flank')).color.getHex());
  });
});

test('红宫位于白宫东翼以西并高约 16.5 米，保持东低西高的山顶轮廓', () => {
  withPotala((_, mesh) => {
    const red = bounds(mesh('c05-red-hall'));
    const east = bounds(mesh('c04-east-palace'));
    const redCenter = (red.min.x + red.max.x) / 2;
    const eastCenter = (east.min.x + east.max.x) / 2;
    assert.ok(eastCenter - redCenter > 1, '白宫东翼应在红宫以东');
    const heightDifferenceMeters = (red.max.y - east.max.y) * 28;
    assert.ok(heightDifferenceMeters > 14.5 && heightDifferenceMeters < 18.5,
      `红宫顶线应比白宫高出约 17 m，实算 ${heightDifferenceMeters.toFixed(1)} m`);
    assert.ok(bounds(mesh('c05-red-upper')).max.y > red.max.y, '红色小殿与金顶要逐级抬高');
  });
});

test('白浆、赭红泥墙、栗色边玛与鎏金铜顶四种材质在粗糙度和金属度上区分明确', () => {
  withPotala((_, mesh) => {
    const white = standard(mesh('c04-east-palace'));
    const red = standard(mesh('c05-red-hall'));
    const pema = standard(mesh('c06-red-pema-friezes'));
    const gilt = standard(mesh('c08-gilded-canopy-1'));
    assert.ok(white.roughness > .88 && red.roughness > .88 && pema.roughness > .9);
    assert.equal(white.metalness, 0);
    assert.equal(red.metalness, 0);
    assert.equal(white.color.getHex(), 0xdfd7b9);
    assert.equal(red.color.getHex(), 0x7d342c);
    assert.notEqual(red.color.getHex(), pema.color.getHex());
    assert.ok(gilt.metalness > .6 && gilt.roughness < .45);
    assert.ok(gilt.color.getHex() !== white.color.getHex());
  });
});

test('顶层金顶总数为七座，五座歇山式加两座六角形', () => {
  withPotala((_, mesh) => {
    const canopies = Array.from({ length: 7 }, (_, index) => mesh(`c08-gilded-canopy-${index + 1}`));
    for (const canopy of canopies) assert.ok(vertexCount(canopy) > 5000);
    assert.equal(mesh('c08-gold-roof-pavilion-bodies').userData.pavilionCount, 7);
    const finials = mesh('c08-ridge-caps-and-victory-finials');
    assert.equal(finials.userData.centralFinialCount, 7);
    assert.equal(finials.userData.ridgeEndFinialCount, 10);
    assert.deepEqual(canopies.map(planHullCornerCount), [4, 4, 4, 4, 4, 6, 6],
      '实体轮廓应为五座矩形顶 + 两座六角顶，不能只用 userData 冒充');
  });
});

test('金顶群为五座歇山式与两座六角形金顶，后两座檐口为六边形', () => {
  withPotala((_, mesh) => {
    const planCorners = Array.from({ length: 7 }, (_, index) =>
      planHullCornerCount(mesh(`c08-gilded-canopy-${index + 1}`)));
    assert.equal(planCorners.filter((count) => count === 4).length, 5);
    assert.equal(planCorners.filter((count) => count === 6).length, 2);
    assert.deepEqual(planCorners, [4, 4, 4, 4, 4, 6, 6]);
    for (const index of [6, 7]) {
      const canopy = mesh(`c08-gilded-canopy-${index}`);
      const box = bounds(canopy);
      assert.ok(planHullCornerCount(canopy) === 6, `六角顶 ${index} 的檐口平面应为六边形`);
      assert.ok(box.max.x - box.min.x > .35 && box.max.z - box.min.z > .35, '六角顶应有完整檐口平面');
    }
  });
});

test('白宫门前陡木梯为三排独立梯段，而非一整条宽踏步', () => {
  withPotala((_, mesh) => {
    const treads = mesh('c03-court-treads');
    assert.equal(treads.userData.ladderRunCount, 3);
    assert.equal(vertexCount(treads), 648, '3 排 × 9 级 × 24 顶点');
    const position = treads.geometry.getAttribute('position');
    const edges = uniqueSorted(Array.from({ length: position.count }, (_, i) => +position.getX(i).toFixed(4)));
    assert.equal(edges.length, 6, '三排梯段应有六个独立梯边');
    for (const lane of [0, 1, 2]) {
      assert.ok(Math.abs((edges[lane * 2 + 1] - edges[lane * 2]) - .154) < .002,
        `第 ${lane + 1} 排宽应约 .154 u`);
    }
    assert.ok(edges[2] - edges[1] > .015, '第一、二排之间应透空');
    assert.ok(edges[4] - edges[3] > .015, '第二、三排之间应透空');
    assert.ok(Math.abs((edges[2] + edges[3]) / 2 - 2.57) < .002, '中排应位于门道中线');
    const box = bounds(treads);
    assert.ok(box.min.x > 2.30 && box.max.x < 2.84);
    assert.ok(Math.abs(box.min.z - 1.074) < .002 && Math.abs(box.max.z - 1.482) < .002);
  });
});

test('红宫南立面中轴出现上下七层贯通竖向窗格', () => {
  withPotala((_, mesh) => {
    const bay = mesh('c07-red-central-seven-tier-windows');
    assert.equal(bay.userData.sevenTierCount, 7);
    const position = bay.geometry.getAttribute('position');
    const ys = uniqueSorted(Array.from({ length: position.count }, (_, i) => +position.getY(i).toFixed(5)));
    const openings = ys.slice(1).filter((y, i) => y - ys[i] > .05).length;
    assert.equal(openings, 7, `中轴窗应有七个上下贯通的窗洞带（实测 ${openings}）`);
    assert.ok(Math.abs(ys[0] - 2.8323) < .002);
    assert.ok(Math.abs(ys[ys.length - 1] - 3.5269) < .002);
    const box = bounds(bay);
    assert.ok(Math.abs((box.min.x + box.max.x) / 2 + .37) < .002, '中轴应在红宫南立面 x=-.37');
    assert.ok(box.max.x - box.min.x > .06);
    assert.ok(mesh('c07-red-timber-casings').userData.windowCount === 326,
      '中轴原四樘小窗应被替换，而不是叠放');
    assert.equal(mesh('c07-white-timber-casings').userData.windowCount, 958);
  });
});

test('南坡登阶最宽处达到十米余，不再停留在六点九二米', () => {
  withPotala((_, mesh) => {
    const treads = mesh('c02-south-switchback-tread-surfaces');
    const route = treads.userData.routePoints as number[][];
    assert.equal(route.length, 6);
    assert.equal(treads.userData.switchbackLegCount, 5);
    const position = treads.geometry.getAttribute('position');
    const buckets: Array<Array<[number, number]>> = Array.from({ length: 5 }, () => []);
    for (let k = 0; k < position.count; k++) {
      const px = position.getX(k);
      const pz = position.getZ(k);
      let best = 0, bestD2 = Infinity, bestT = 0;
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1], b = route[i];
        const dx = b[0] - a[0], dz = b[2] - a[2];
        const l2 = dx * dx + dz * dz;
        const t = ((px - a[0]) * dx + (pz - a[2]) * dz) / l2;
        const tc = Math.max(0, Math.min(1, t));
        const d2 = (px - (a[0] + tc * dx)) ** 2 + (pz - (a[2] + tc * dz)) ** 2;
        if (d2 < bestD2) { bestD2 = d2; best = i - 1; bestT = t; }
      }
      if (bestT < .08 || bestT > .92 || Math.sqrt(bestD2) > .5) continue;
      buckets[best].push([px, pz]);
    }
    const widths = buckets.map((points, leg) => {
      const a = route[leg], b = route[leg + 1];
      const dx = b[0] - a[0], dz = b[2] - a[2];
      const run = Math.hypot(dx, dz);
      const nx = dz / run, nz = -dx / run;
      let low = Infinity, high = -Infinity;
      for (const [x, z] of points) {
        const offset = (x - a[0]) * nx + (z - a[2]) * nz;
        low = Math.min(low, offset); high = Math.max(high, offset);
      }
      return high - low;
    });
    const maxWidthMeters = Math.max(...widths) * 28;
    assert.ok(maxWidthMeters > 10.2 && maxWidthMeters < 11.4,
      `南坡登殿路最大宽度应约 10.8±.6 m，实测 ${maxWidthMeters.toFixed(2)} m`);
  });
});
