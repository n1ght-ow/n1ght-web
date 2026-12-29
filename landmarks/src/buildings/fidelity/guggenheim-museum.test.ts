import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('guggenheim-museum');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(`guggenheim-museum:${name}`);
  assert.ok(object, `缺少 guggenheim-museum:${name}`);
  assert.ok(object instanceof THREE.Mesh, `${name} 应为 Mesh`);
  return object as THREE.Mesh;
}

function bounds(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

/** Wall-body footprint only (excludes the stone coping overhang above maxY). */
function bodyFootprint(mesh: THREE.Mesh, maxY: number) {
  const positions = mesh.geometry.getAttribute('position');
  const point = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let index = 0; index < positions.count; index++) {
    point.fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld);
    if (point.y > maxY) continue;
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
  }
  return { width: maxX - minX, depth: maxZ - minZ };
}

function triangles(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return geometry.index ? geometry.index.count / 3 : geometry.getAttribute('position').count / 3;
}

function materialOf(mesh: THREE.Mesh) {
  return mesh.material as THREE.MeshStandardMaterial;
}

function maxRadiusInSlab(mesh: THREE.Mesh, center: THREE.Vector3, yMin: number, yMax: number) {
  const positions = mesh.geometry.getAttribute('position');
  const point = new THREE.Vector3();
  let max = 0;
  for (let index = 0; index < positions.count; index++) {
    point.fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld);
    const y = point.y;
    if (y < yMin || y > yMax) continue;
    const x = point.x - center.x;
    const z = point.z - center.z;
    max = Math.max(max, Math.hypot(x, z));
  }
  return max;
}

function allMeshes(model: Built) {
  const meshes: THREE.Mesh[] = [];
  model.root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function firstHit(meshes: THREE.Mesh[], origin: [number, number, number], direction: [number, number, number]) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(origin[0], origin[1], origin[2]),
    new THREE.Vector3(direction[0], direction[1], direction[2]).normalize(),
    0,
    30,
  );
  return ray.intersectObjects(meshes, false)[0];
}

test('主螺旋圆厅保持 29.3 m（96 ft）总高，五道白色螺旋带回旋 5.2 圈并逐圈外扩', () => {
  withModel((model) => {
    const skylight = named(model, 'c05-oculus-dome-skylight');
    assert.ok(Math.abs(bounds(skylight).max.y - 2.93) < 0.012,
      `玻璃穹顶顶应落在 29.3 m，实际 ${(bounds(skylight).max.y * 10).toFixed(2)} m`);

    const rotunda = named(model, 'c03-inverted-ziggurat-spiral-rotunda');
    assert.equal(rotunda.userData.turns, 5.2, '连续螺旋带为 5.2 圈，正面读作五道白带');
    assert.equal(rotunda.userData.visibleBands, 5);
    assert.equal(rotunda.userData.flared, true);

    const center = bounds(rotunda).getCenter(new THREE.Vector3());
    const lower = maxRadiusInSlab(rotunda, center, 0.48, 0.55);
    const upper = maxRadiusInSlab(rotunda, center, 2.2, 2.34);
    assert.ok(upper > lower + 0.25,
      `上圈外半径 ${upper.toFixed(3)} 应明显大于下圈 ${lower.toFixed(3)}`);
    const ratio = upper / lower;
    assert.ok(ratio > 1.24 && ratio < 1.34,
      `外扩比 ${ratio.toFixed(3)}：实景倒锥形约 33 m 顶径对 25 m 底径`);
  });
});

test('白带优先于凹窗：每圈 2.64 m 混凝土带对约 0.9 m 深凹连续高窗带', () => {
  withModel((model) => {
    const rotunda = named(model, 'c03-inverted-ziggurat-spiral-rotunda');
    const band = Number(rotunda.userData.bandHeight);
    const rise = Number(rotunda.userData.turnRise);
    assert.ok(band / rise > 0.65 && band / rise < 0.85,
      `白色带高应占每圈上升的主要部分，band/turnRise = ${(band / rise).toFixed(3)}`);
    const gap = rise - band;
    assert.ok(gap > 0.07 && gap < 0.12, `带间凹缝应约 0.9 m，实际 ${(gap * 10).toFixed(2)} m`);
    assert.ok(band / gap > 2.4 && band / gap < 3.4, '实景白色喷混凝土带约为凹入高窗缝的三倍');

    const glass = named(model, 'c04-continuous-clerestory-ribbons');
    assert.equal(glass.userData.recessedBehindParapet, true);
    const glassSize = bounds(glass).getSize(new THREE.Vector3());
    const wallSize = bounds(rotunda).getSize(new THREE.Vector3());
    assert.ok(wallSize.x - glassSize.x > 0.35, '高窗必须退在白色混凝土带后面，而不是与外墙齐平');
    assert.ok(wallSize.z - glassSize.z > 0.35, '高窗必须退在白色混凝土带后面');
  });
});

test('12 道径向承重网墙以 30° 等分圆厅，从底层一直托到穹顶下缘', () => {
  withModel((model) => {
    const webs = named(model, 'c04-radial-structural-webs');
    assert.equal(webs.userData.webWalls, 12);
    assert.equal(webs.userData.webAngularSpacingDegrees, 30);
    const b = bounds(webs);
    assert.ok(b.min.y < 0.60 && b.max.y > 2.45,
      `网墙应贯穿 29.3 m 圆厅（y ${b.min.y.toFixed(2)}–${b.max.y.toFixed(2)}）`);
    assert.ok(triangles(webs) > 200, '12 道径向网墙须有真实立体几何');
  });
});

test('58 ft 玻璃穹顶：12 个扇区各 14 片，加 1 块十二边形中心盖共 169 片玻璃', () => {
  withModel((model) => {
    const dome = named(model, 'c05-oculus-dome-skylight');
    const size = bounds(dome).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - 1.768) < 0.025,
      `穹顶直径应为 58 ft = 17.68 m，实际 ${(size.x * 10).toFixed(2)} m`);
    assert.ok(Math.abs(size.z - size.x) < 0.02, '圆形穹顶的 x/z 直径应一致');
    assert.equal(dome.userData.sectors, 12);
    assert.equal(dome.userData.panesPerSector, 14);
    assert.equal(dome.userData.centralPolygonalCapSides, 12);
    assert.equal(dome.userData.totalGlassPanes, 169);
    assert.equal(dome.userData.spanFeet, 58);
    assert.ok(Math.abs(Number(dome.userData.spanMeters) - 58 * 0.3048) < 0.02);
    const rows = dome.userData.paneRowsPerSector as number[];
    assert.equal(rows.reduce((sum, n) => sum + n, 0), 14, '每个扇区的玻璃分格必须合计 14 片');
    assert.ok(triangles(dome) > 500, '天窗须为真实曲面玻璃几何');
  });
});

test('穹顶以 12 道径向混凝土主肋按 30° 分区，并收至十二边形中心盖', () => {
  withModel((model) => {
    const ribs = named(model, 'c05-twelve-spoke-oculus-ribs');
    assert.equal(ribs.userData.primaryRibs, 12);
    assert.equal(ribs.userData.ribAngularSpacingDegrees, 30);
    assert.equal(ribs.userData.centreCapSides, 12);
    const b = bounds(ribs);
    assert.ok(b.max.y > 2.92 && b.min.y < 2.78, '主肋应覆盖整座穹顶至顶口');
    assert.ok(triangles(ribs) > 1500, '十二道主肋、环梁与中心盖应为真实几何');
    const dome = named(model, 'c05-oculus-dome-skylight');
    assert.ok(bounds(ribs).min.x < bounds(dome).min.x + 0.02, '混凝土肋应包住玻璃穹顶的外缘（镜像后 -X 侧）');
  });
});

test('顶部白色屋台外留出环绕天窗的平面，并设三块小圆天窗（露台小穹顶）', () => {
  withModel((model) => {
    const terrace = named(model, 'c05-oculus-roof-terrace');
    assert.equal(terrace.userData.smallSkylights, 3);
    const terraceBounds = bounds(terrace);
    assert.ok(Math.abs(terraceBounds.max.y - 2.74) < 0.02, '屋台与穹顶起脚同高');
    assert.ok(terraceBounds.getSize(new THREE.Vector3()).x > 2.5);
    const small = named(model, 'c05-oculus-three-terrace-skylights');
    assert.equal(small.userData.count, 3);
    assert.equal(triangles(small), 36, '三块小圆天窗应为三块独立平板（3 × 12 三角）');
    const dome = named(model, 'c05-oculus-dome-skylight');
    assert.ok(bounds(small).min.x < bounds(dome).min.x, '小天窗应落在穹顶外侧的环形屋台上（镜像后 -X 侧）');
  });
});

test('1992 年石灰岩附楼为 35×100 ft 的十层窄板，石墙到 135 ft 而不是横向宽墙', () => {
  withModel((model) => {
    const annex = named(model, 'c07-1992-limestone-annex-tower');
    const size = bounds(annex).getSize(new THREE.Vector3());
    const footprint = bodyFootprint(annex, 4.112); // 剔除石压顶出挑，只量墙体本体
    const widthFeet = (footprint.width * 10) / 0.3048;
    const depthFeet = (footprint.depth * 10) / 0.3048;
    const heightFeet = (size.y * 10) / 0.3048;
    assert.ok(Math.abs(widthFeet - 35) <= 0.5, `附楼建筑本体宽应为 35 ft（A05 p.109），实际 ${widthFeet.toFixed(2)} ft`);
    assert.ok(Math.abs(depthFeet - 100) <= 0.5, `附楼建筑本体长应为 100 ft（A05 p.109），实际 ${depthFeet.toFixed(2)} ft`);
    assert.ok(heightFeet > 130 && heightFeet < 137, `石墙顶应约 135 ft，实际 ${heightFeet.toFixed(1)} ft`);
    assert.ok(size.x < size.z * 0.4, '附楼必须是南北向窄板，不是占满转角的横墙');
    assert.ok(size.y > size.x * 3.5, '附楼高度应约为含压顶宽度的 3.7 倍（135 ft : 35 ft 本体）');
    assert.equal(annex.userData.stories, 10);
    assert.equal(annex.userData.year, 1992);
    assert.match(String(annex.userData.architect), /Gwathmey Siegel/);
  });
});

test('附楼石墙顶 41.15 m（135 ft），屋顶设备间把全楼总高抬到 42.5 m', () => {
  withModel((model) => {
    const annex = named(model, 'c07-1992-limestone-annex-tower');
    assert.ok(Math.abs(bounds(annex).max.y - 4.142) < 0.015);
    const screen = named(model, 'c07-annex-roof-mechanical-screen');
    assert.ok(Math.abs(bounds(screen).max.y - 4.25) < 0.01, '含屋顶设备间的总高应为 42.5 m');
    assert.ok(bounds(screen).min.y >= bounds(annex).max.y - 0.01, '设备间坐在石墙顶之上');
    assert.ok(Math.abs(bounds(model.root).max.y - 4.25) < 0.01, '模型总高应为 42.5 m');
    assert.equal(screen.userData.totalHeightMeters, 42.5);
  });
});

test('附楼石灰岩幕墙按 8 ft 网格分缝：列数随 35×100 ft 尺寸重算，约 17 皮', () => {
  withModel((model) => {
    const annex = named(model, 'c07-1992-limestone-annex-tower');
    const grid = named(model, 'c07-annex-stone-grid-courses');
    const footprint = bodyFootprint(annex, 4.112);
    const moduleFeet = Number(grid.userData.moduleFeet);
    assert.equal(moduleFeet, 8);
    const moduleUnits = (8 * 0.3048) / 10;
    assert.equal(grid.userData.frontColumns, Math.round(footprint.width / moduleUnits));
    assert.equal(grid.userData.frontColumns, 4, '西立面 35 ft ÷ 8 ft ≈ 4 列方格');
    assert.ok(grid.userData.sideColumns === 12 || grid.userData.sideColumns === 13,
      `进深 100 ft ÷ 8 ft = 12.5，模型按尺寸重算取整为 ${grid.userData.sideColumns} 列（未确认近似）`);
    assert.ok(grid.userData.panelCourses >= 16 && grid.userData.panelCourses <= 18,
      '135 ft ÷ 8 ft ≈ 17 皮石灰岩面板');
    assert.ok(triangles(grid) > 300, '分缝须是实体石格，不是贴图');
  });
});

test('附楼西（第五大道）立面上部仅设四条板式窄横窗', () => {
  withModel((model) => {
    const slits = named(model, 'c07-annex-west-slit-windows');
    assert.equal(slits.userData.rows, 4);
    assert.equal(slits.userData.mullionsPerWindow, 5);
    assert.equal(triangles(slits), 48, '四条横窗应为四个独立玻璃盒（4 × 12 三角）');
    const b = bounds(slits);
    assert.ok(b.min.y > 2.9, '横窗位于塔楼 29 m 以上的上部，而非通高窗');
    assert.ok(b.max.y < 3.9);
    const annex = named(model, 'c07-1992-limestone-annex-tower');
    assert.ok(b.min.x < bounds(annex).getCenter(new THREE.Vector3()).x - 0.1,
      '横窗应偏向第五大道立面北侧（-X）');
  });
});

test('附楼南北两立面各嵌一整幅 5×8 格玻璃幕墙，位于 8–10 层高处', () => {
  withModel((model) => {
    const screens = named(model, 'c07-annex-glass-screens');
    assert.equal(screens.userData.screens, 2);
    assert.equal(screens.userData.columns, 5);
    assert.equal(screens.userData.rows, 8);
    assert.equal(triangles(screens), 24, '两幅幕墙应为两块独立玻璃板（2 × 12 三角）');
    const b = bounds(screens);
    assert.ok(b.min.y > 2.4 && b.max.y < 3.8, '玻璃幕墙应位于 8–10 层高度的上部');
    const annex = named(model, 'c07-1992-limestone-annex-tower');
    const ab = bounds(annex);
    assert.ok(b.min.x < ab.min.x + 0.02 && b.max.x > ab.max.x - 0.02,
      '南北两侧都要有幕墙，玻璃应贴在两道侧立面上');
  });
});

test('Monitor 小圆厅约 48 ft × 48 ft，四层高且上两层悬挑', () => {
  withModel((model) => {
    const monitor = named(model, 'c06-monitor-small-rotunda');
    assert.equal(monitor.userData.stories, 4);
    assert.equal(monitor.userData.lowerRoundStories, 2);
    assert.equal(monitor.userData.cantileveredUpperStories, 2);
    assert.equal(monitor.userData.heightFeet, 48);
    assert.equal(monitor.userData.diameterFeet, 48);

    const shaft = named(model, 'c06-monitor-roof-stair-shaft');
    const top = bounds(shaft).max.y;
    assert.ok(Math.abs(top - 48 * 0.3048 * 0.1) < 0.012,
      `小圆厅总高应为 48 ft = 14.63 m，实际 ${(top * 10).toFixed(2)} m`);
    const skylight = named(model, 'c05-oculus-dome-skylight');
    const mainTop = bounds(skylight).max.y;
    assert.ok(Math.abs(top / mainTop - 0.5) < 0.03, '小圆厅高度应恰为主圆厅的一半');

    const roof = named(model, 'c06-monitor-hexagonal-saucer-roof');
    const roofCenter = bounds(roof).getCenter(new THREE.Vector3());
    const eaveRadius = maxRadiusInSlab(roof, roofCenter, 1.24, 1.26);
    assert.ok(eaveRadius > 0.7 && eaveRadius < 0.85, '小圆厅檐口直径约 15–16 m（约 48 ft 量级）');
  });
});

test('Monitor 第三层用 16 个真实下垂的半圆扇窗（scallop），不是普通横窗', () => {
  withModel((model) => {
    const arcs = named(model, 'c06-monitor-scalloped-semicircle-panes');
    assert.equal(arcs.userData.bays, 16);
    assert.match(String(arcs.userData.shape), /semicir/i);
    assert.equal(triangles(arcs), 16 * 10 * 12, '16 个半圆窗各由 10 段金属弧线组成');
    const b = bounds(arcs);
    assert.ok(b.max.y > 0.84 && b.min.y < 0.74,
      `半圆应从窗顶（约 0.855）垂到 0.72 附近，实际 ${b.min.y.toFixed(3)}–${b.max.y.toFixed(3)}`);
    assert.ok(b.max.y - b.min.y > 0.1, '窗瓣必须有可见的向下垂弧');
    const glass = named(model, 'c06-monitor-ribbon-windows');
    assert.ok(bounds(glass).max.y >= b.max.y, '半圆金属弧背后应有玻璃');
  });
});

test('Monitor 三四层之间为旋转 45° 的方形悬挑露台，四角正对十字轴线', () => {
  withModel((model) => {
    const terrace = named(model, 'c06-monitor-square-terrace');
    assert.equal(terrace.userData.sides, 4);
    assert.equal(terrace.userData.rotationDegrees, 45);
    const b = bounds(terrace);
    const size = b.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - size.z) < 0.03, '方形台应等边');
    assert.ok(size.x > 1.9 && size.x < 2.1, '方形露台对角约 20 m，明显挑出于直径约 13 m 的圆鼓');
    // 旋转 45° 的方形，最外侧顶点落在 x/z 轴线上（z 应等于圆心 z）。
    const center = b.getCenter(new THREE.Vector3());
    const positions = terrace.geometry.getAttribute('position');
    const point = new THREE.Vector3();
    let maxX = -Infinity;
    let zAtMaxX = 0;
    let yAtMaxX = 0;
    for (let index = 0; index < positions.count; index++) {
      point.fromBufferAttribute(positions, index).applyMatrix4(terrace.matrixWorld);
      if (point.x > maxX) {
        maxX = point.x;
        zAtMaxX = point.z;
        yAtMaxX = point.y;
      }
    }
    assert.ok(Math.abs(zAtMaxX - center.z) < 0.015, '旋转 45° 后的角点应落在圆心正 x 轴线上');
    assert.ok(yAtMaxX > 0.9 && yAtMaxX < 1.0, '露台位于第三层顶、第四层脚下');
    const drum = named(model, 'c06-monitor-ribbon-windows');
    assert.ok(size.x > bounds(drum).getSize(new THREE.Vector3()).x + 0.4, '露台必须外挑超过圆鼓');
  });
});

test('Monitor 以六角形深色碟顶收头：24 瓣菱形底纹与六边采光楼梯井', () => {
  withModel((model) => {
    const roof = named(model, 'c06-monitor-hexagonal-saucer-roof');
    assert.equal(roof.userData.sides, 6);
    assert.equal(roof.userData.lozengeSoffit, true);
    const roofMat = materialOf(roof);
    assert.ok(roofMat.color.r < 0.25 && roofMat.color.g < 0.25 && roofMat.color.b < 0.28,
      '实景六角屋顶为深色金属/檐底，不是白色混凝土');
    const soffit = named(model, 'c06-monitor-lozenge-soffit');
    assert.equal(soffit.userData.lozengePetals, 24);
    assert.ok(triangles(soffit) > 400, '菱形（花瓣）檐底纹样须为真实立体饰片');
    assert.ok(bounds(soffit).max.y < bounds(roof).max.y, '饰片贴在六角屋顶底面');
    const shaft = named(model, 'c06-monitor-roof-stair-shaft');
    assert.match(String(shaft.userData.shape), /lozenge/);
    assert.ok(bounds(shaft).max.y > bounds(roof).max.y, '采光楼梯井应穿出六角碟顶');
  });
});

test('第五大道主入口真实凹入桥体 2.6 m：铝框玻璃门厅而不是外凸雨篷', () => {
  withModel((model) => {
    const glazing = named(model, 'c02-lobby-entrance-glazing');
    const gb = bounds(glazing);
    assert.ok(gb.max.z < 0.56, `玻璃门厅应在桥面 z=0.75 之后凹入，实际前沿 z=${gb.max.z.toFixed(3)}`);
    assert.ok(gb.min.z > 0.44 && gb.max.z < 0.56);
    assert.ok(gb.max.y < 0.60, '门厅藏在桥体挑檐之下');
    const bridge = named(model, 'c02-base-drum-and-fifth-avenue-bridge');
    assert.equal(bridge.userData.bridgeFrontZ, 0.75);
    assert.ok(Number(bridge.userData.entranceRecessDepth) > 0.2, '凹入深度应超过 2 m');
    assert.ok(Math.abs(bounds(glazing).getSize(new THREE.Vector3()).x - Number(bridge.userData.entranceBayWidth)) < 0.02);

    const meshes = allMeshes(model);
    const doorHit = firstHit(meshes, [-0.99, 0.3, 2.5], [0, 0, -1]);
    assert.ok(doorHit, '入口开间应可从第五大道看见');
    assert.ok(doorHit.point.z < 0.56, `门厅开间内不应有 z=0.75 的实墙，首个交点 z=${doorHit.point.z.toFixed(3)}`);
    assert.match(doorHit.object.name, /lobby-entrance-glazing|entrance-vestibule-frames/);
    const lintelHit = firstHit(meshes, [-0.99, 0.7, 2.5], [0, 0, -1]);
    assert.ok(lintelHit && /base-drum-and-fifth-avenue-bridge/.test(lintelHit.object.name),
      '门厅上方应有桥体横梁');
    assert.ok(Math.abs(lintelHit.point.z - 0.75) < 0.02, '桥体前沿在 z=0.75');
  });
});

test('入口雨棚下 4 盏嵌入式圆形筒灯照向门厅', () => {
  withModel((model) => {
    const lamps = named(model, 'c02-entry-soffit-downlights');
    assert.equal(lamps.userData.downlightCount, 4);
    assert.equal(lamps.userData.recessedInSoffit, true);
    const b = bounds(lamps);
    assert.ok(b.min.y > 0.50 && b.max.y < 0.57, '筒灯嵌在门厅吊顶内');
    assert.ok(b.min.z > 0.5 && b.max.z < 0.75, '筒灯位于凹入的雨棚天花内');
    assert.ok(triangles(lamps) > 100, '应为真实圆形灯具几何');
    const mat = materialOf(lamps) as THREE.MeshStandardMaterial;
    assert.ok(mat.emissive && mat.emissiveIntensity > 0, '筒灯应参与夜间发光');
  });
});

test('桥面沿口是 27 个独立金属字 “THE SOLOMON R GUGGENHEIM MUSEUM”', () => {
  withModel((model) => {
    const lettering = named(model, 'c02-fifth-avenue-frieze-lettering');
    const text = String(lettering.userData.text);
    assert.equal(text, 'THE SOLOMON R GUGGENHEIM MUSEUM');
    assert.equal(text.replace(/ /g, '').length, 27);
    assert.equal(lettering.userData.glyphCount, 27);
    assert.equal(lettering.userData.appliedMetalLetters, true);
    const b = bounds(lettering);
    assert.ok(b.min.y > 0.59 && b.max.y < 0.64, '字带贴在桥体前沿上部');
    assert.ok(b.min.z >= 0.75, '字是浮出墙面的独立金属字');
    assert.ok(b.max.x < -0.45, '整句应落在第五大道可见的桥面上（右侧被圆厅遮挡）');
    assert.ok(triangles(lettering) > 2000, '每个字由小块拼出，不是一条空铭牌');
  });
});

test('入口旁有 Frank Lloyd Wright 红方块签名板与 George N. Cohen 营造者铭牌', () => {
  withModel((model) => {
    const plaque = named(model, 'c02-wright-cohen-signature-plaque');
    assert.equal(plaque.userData.architect, 'Frank Lloyd Wright');
    assert.equal(plaque.userData.builder, 'George N. Cohen');
    assert.equal(plaque.userData.years, '1943 / 1959');
    assert.equal(plaque.userData.redSquareSignature, true);
    const red = named(model, 'c02-wright-red-square-signature');
    const redMat = materialOf(red);
    assert.ok(redMat.color.r > redMat.color.g * 1.6 && redMat.color.r > redMat.color.b * 1.6,
      'Wright 签名应为红色方砖，实景照片中为此小色块');
    const redSize = bounds(red).getSize(new THREE.Vector3());
    assert.ok(redSize.x > 0.03 && redSize.x < 0.06 && redSize.y > 0.04 && redSize.y < 0.07);
    assert.ok(bounds(red).min.x > bounds(plaque).min.x && bounds(red).max.x < bounds(plaque).max.x,
      '红方块位于铭牌内偏北（-X）');
    const inscription = named(model, 'c02-wright-cohen-signature-inscription');
    assert.equal(inscription.userData.inscriptionLines, 4);
    assert.match(String(inscription.userData.inscription), /GEORGE N\. COHEN BUILDER/);
  });
});

test('入口前有两道弧形白色种植池（含铜扶手），不是一条直线围栏', () => {
  withModel((model) => {
    const planters = named(model, 'c02-curved-entrance-planters');
    assert.equal(planters.userData.planterCount, 2);
    assert.equal(planters.userData.curved, true);
    const b = bounds(planters);
    const size = b.getSize(new THREE.Vector3());
    assert.ok(size.z > 0.7, '弧形种植池沿纵深展开，不是横成一条的直墙');
    assert.ok(size.x > 1.5, '两道弧分列入口走道两侧');
    assert.ok(b.min.y < 0.09 && b.max.y < 0.2, '种植池是低矮混凝土弧墙');
    const rails = named(model, 'c02-planter-bronze-handrails');
    assert.equal(rails.userData.handrails, 2);
  });
});

test('第五大道前庭铺地嵌 3 组同心圆金属环，呼应馆内圆形母题', () => {
  withModel((model) => {
    const medallions = named(model, 'c01-terrazzo-sidewalk-medallions');
    assert.ok(Number(medallions.userData.medallionCount) >= 2);
    assert.equal(medallions.userData.medallionCount, 3);
    assert.equal(medallions.userData.concentricRingsPerMedallion, 3);
    const size = bounds(medallions).getSize(new THREE.Vector3());
    assert.ok(size.y < 0.01, '金属环应平嵌在地面，不是立着的构件');
    assert.ok(size.x > 2.5 && size.z > 0.5, '铺地圆环散布在前庭，不只是一处');
    assert.ok(triangles(medallions) > 300, '同心圆应以真实环形几何铺在地面');
    assert.match(String(medallions.userData.inlay), /forecourt paving/i);
  });
});

test('夜景模式下天窗与入口筒灯亮起暖光，但白天不应过曝', () => {
  withModel((model) => {
    const glassMat = materialOf(named(model, 'c05-oculus-dome-skylight'));
    const lampMat = materialOf(named(model, 'c02-entry-soffit-downlights'));
    model.applyNightGlow(0);
    const dayGlass = glassMat.emissiveIntensity;
    const dayLamp = lampMat.emissiveIntensity;
    model.applyNightGlow(1);
    assert.ok(glassMat.emissiveIntensity > dayGlass * 5, '夜间天窗应比白天明显增亮');
    assert.ok(lampMat.emissiveIntensity > dayLamp * 5, '夜间入口筒灯应亮起');
    assert.ok(glassMat.emissive.r > 0.5 && glassMat.emissive.g > 0.4, '夜间天窗为暖白灯光');
    assert.ok(lampMat.emissive.r > 0.5 && lampMat.emissive.g > 0.4, '入口筒灯为暖光');
  });
});

test('基座弧墙设 5 樘两分格落地窗（实景 133 号照片可见的弧墙窗）', () => {
  withModel((model) => {
    const windows = named(model, 'c02-base-drum-two-pane-windows');
    assert.equal(windows.userData.count, 5);
    assert.equal(windows.userData.panesPerWindow, 2);
    assert.equal(triangles(windows), 60, '五樘窗应为五块独立玻璃（5 × 12 三角）');
    const b = bounds(windows);
    assert.ok(b.min.y > 0.14 && b.max.y < 0.46, '落地窗位于基座弧墙下部');
    assert.ok(b.min.x > 1.2 && b.min.z < 0.4, '窗位于圆厅基座弧墙上（镜像后 +X 侧）');
    const drumCenter = bounds(named(model, 'c03-inverted-ziggurat-spiral-rotunda')).getCenter(new THREE.Vector3());
    let minR = Infinity;
    let maxR = 0;
    const positions = windows.geometry.getAttribute('position');
    const point = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(windows.matrixWorld);
      const r = Math.hypot(point.x - drumCenter.x, point.z - drumCenter.z);
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
    }
    assert.ok(minR > 1.16, `基座窗应贴在向外倾的基座弧墙外侧（最小半径 ${minR.toFixed(3)}）`);
    assert.ok(maxR < 1.23);
  });
});

test('第五大道正面：Monitor 与附楼位于主圆厅北侧（-X），附楼在后（-Z）', () => {
  withModel((model) => {
    const monitor = bounds(named(model, 'c06-monitor-small-rotunda')).getCenter(new THREE.Vector3());
    const rotunda = bounds(named(model, 'c03-inverted-ziggurat-spiral-rotunda')).getCenter(new THREE.Vector3());
    const annex = bounds(named(model, 'c07-1992-limestone-annex-tower')).getCenter(new THREE.Vector3());
    assert.ok(monitor.x < rotunda.x, `Monitor 应位于主圆厅北侧（-X），实际 x=${monitor.x.toFixed(3)} vs ${rotunda.x.toFixed(3)}`);
    assert.ok(annex.x < rotunda.x, `附楼应位于主圆厅北侧（-X），实际 x=${annex.x.toFixed(3)} vs ${rotunda.x.toFixed(3)}`);
    assert.ok(annex.z < rotunda.z, `附楼应位于主圆厅后方（-Z），实际 z=${annex.z.toFixed(3)} vs ${rotunda.z.toFixed(3)}`);
  });
});

const FRIEZE_EXPECTED_TEXT = 'THE SOLOMON R GUGGENHEIM MUSEUM';
const FRIEZE_EXPECTED_FONT: Record<string, string[]> = {
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
};

/** Rebuild the 5x7 glyph pixel maps from the merged world-space frieze boxes. */
function reconstructFriezeGlyphs(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const index = geometry.index;
  const pixelW = 0.0035;
  const pixelH = 0.0048;
  const boxes: Array<{ x: number; y: number }> = [];
  const point = new THREE.Vector3();
  const boxCount = index ? index.count / 36 : positions.count / 36;
  for (let box = 0; box < boxCount; box++) {
    const bbox = new THREE.Box3();
    if (index) {
      for (let k = 0; k < 36; k++) {
        point.fromBufferAttribute(positions, index.getX(box * 36 + k)).applyMatrix4(mesh.matrixWorld);
        bbox.expandByPoint(point);
      }
    } else {
      for (let k = 0; k < 36; k++) {
        point.fromBufferAttribute(positions, box * 36 + k).applyMatrix4(mesh.matrixWorld);
        bbox.expandByPoint(point);
      }
    }
    const size = bbox.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - pixelW) < 0.0002 && Math.abs(size.y - pixelH) < 0.0002,
      '每个金属像素应是 3.5×4.8 mm 的独立盒子');
    const center = bbox.getCenter(new THREE.Vector3());
    boxes.push({ x: center.x, y: center.y });
  }
  const uniqueX = [...new Set(boxes.map((b) => b.x))].sort((a, b) => a - b);
  const columns: number[][] = [];
  for (const x of uniqueX) {
    const last = columns[columns.length - 1];
    if (!last || x - last[last.length - 1] > pixelW * 2) columns.push([x]);
    else last.push(x);
  }
  const glyphs = columns.map((cols) => {
    assert.equal(cols.length, 5, '每个字形应由 5 列像素组成');
    const colSet = new Set(cols);
    const glyphBoxes = boxes.filter((b) => [...colSet].some((c) => Math.abs(b.x - c) < pixelW * 0.5));
    const ys = [...new Set(glyphBoxes.map((b) => b.y))].sort((a, b) => a - b);
    assert.equal(ys.length, 7, '每个字形应由 7 行像素组成');
    const bitmap: string[] = [];
    for (let r = 0; r < 7; r++) {
      let row = '';
      for (let c = 0; c < 5; c++) {
        const targetX = cols[0] + c * pixelW;
        const targetY = ys[0] + (6 - r) * pixelH;
        const present = glyphBoxes.some((b) => Math.abs(b.x - targetX) < pixelW * 0.5 && Math.abs(b.y - targetY) < pixelH * 0.5);
        row += present ? '1' : '0';
      }
      bitmap.push(row);
    }
    return { bitmap, minX: cols[0], maxX: cols[cols.length - 1] };
  });
  return { boxes, glyphs };
}

test('第五大道正面 frieze 27 字正读：首字 T 在左、末字 M 在右，字形正常', () => {
  withModel((model) => {
    const lettering = named(model, 'c02-fifth-avenue-frieze-lettering');
    const { boxes, glyphs } = reconstructFriezeGlyphs(lettering);
    assert.equal(boxes.length, 444, 'frieze 应由 444 个金属像素盒子组成');
    assert.equal(glyphs.length, 27, 'frieze 应重建出 27 个字形');
    const letters = FRIEZE_EXPECTED_TEXT.replace(/ /g, '');
    assert.equal(letters.length, 27);
    for (let i = 0; i < glyphs.length; i++) {
      const expected = FRIEZE_EXPECTED_FONT[letters[i]];
      assert.ok(expected, `缺少字母 ${letters[i]} 的期望字形`);
      assert.equal(glyphs[i].bitmap.join('|'), expected.join('|'),
        `第 ${i + 1} 个字形应为 ${letters[i]}，实际 ${glyphs[i].bitmap.join('/')}`);
    }
    const first = glyphs[0];
    const last = glyphs[glyphs.length - 1];
    assert.equal(first.bitmap.join('|'), FRIEZE_EXPECTED_FONT.T.join('|'), '首字应为 T 的 5×7 图案');
    assert.equal(last.bitmap.join('|'), FRIEZE_EXPECTED_FONT.M.join('|'), '末字应为 M 的 5×7 图案');
    assert.ok(first.minX < last.minX, '首字 T 应位于末字 M 左侧');
    assert.ok(first.maxX < last.minX, '首字 T 应整体位于末字 M 左侧');
    assert.ok(first.minX < -1.5 && last.maxX > -0.55, 'T 在最左、M 在最右');
    const b = bounds(lettering);
    const center = b.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(center.x + 1.02) < 0.002, `字带中心应在 -1.02，实际 ${center.x.toFixed(4)}`);
    assert.ok(Math.abs(b.min.x + 1.54525) < 0.002, `字带左缘应约 -1.5453，实际 ${b.min.x.toFixed(4)}`);
    assert.ok(Math.abs(b.max.x + 0.49475) < 0.002, `字带右缘应约 -0.4948，实际 ${b.max.x.toFixed(4)}`);
  });
});
