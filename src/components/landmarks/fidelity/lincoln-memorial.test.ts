import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

/**
 * 林肯纪念堂（Lincoln Memorial）现实细节回归测试。
 *
 * 依据（详见 artifacts/landmarks/local/fidelity-20261218/lincoln-memorial/audit.md）：
 * - 仓库实景照片：local/us-monuments/ref/lincoln-east.jpg；
 * - 仓库 HABS DC-3（1993）测绘图：local/lincoln-habs/13–16（东/西/北/南立面）、19（横剖面）、
 *   27（多立克柱头、三足礼器与内墙铭文详图）、18（纵剖面）、12（屋面天窗平面）；
 * - NPS《Lincoln Memorial Building Statistics》：36+2 根 44 ft / 7'5" / 20 槽多立克柱；8 根
 *   50 ft / 5'6" / 24 槽爱奥尼柱；60 ft 内殿高；8 ft 三级柱基平台，底步 201'10"×132'；
 *   11 ft 粉色田纳西大理石三足礼器；10 ft 高基座、19 ft 高雕像；
 * - NPS《Exterior Features》《Inscriptions》：36 州名+纪年与双花环、狮首檐口与棕榈叶饰、
 *   48 州名与鹰翼垂花、三处室内铭文；
 * - HABS 立面实测（每面州名分布 15/9/9/15 与 11/7/7/11；俄亥俄误刻 1802）。
 *
 * 所有数值都从 buildArchitectureModel('lincoln-memorial') 实际构建的 THREE 对象读取。
 */

const PREFIX = 'lincoln-memorial:';
const FACES = ['east', 'north', 'south', 'west'] as const;
type Face = (typeof FACES)[number];
type StateRec = { name: string; roman: string; year: number };
type Vert = { x: number; y: number; z: number };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('lincoln-memorial');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const found = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(found instanceof THREE.Mesh, `缺少网格 ${PREFIX}${suffix}`);
  return found as THREE.Mesh;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}
function dimensions(object: THREE.Object3D): THREE.Vector3 {
  return bounds(object).getSize(new THREE.Vector3());
}
function vertices(mesh: THREE.Mesh): Vert[] {
  const pos = mesh.geometry.getAttribute('position');
  const out: Vert[] = [];
  for (let i = 0; i < pos.count; i++) out.push({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) });
  return out;
}
function triangleCount(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  return (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
}
function ring(verts: Vert[], y: number, tol = 0.001): Vert[] {
  return verts.filter((v) => Math.abs(v.y - y) < tol);
}
function centre(pts: Vert[]): { x: number; z: number } {
  return {
    x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
    z: pts.reduce((s, p) => s + p.z, 0) / pts.length,
  };
}
/** Number of local radius maxima around one shaft ring = number of flutes (arrises). */
function radialProfile(pts: Vert[]): { peaks: number; min: number; max: number } {
  const c = centre(pts);
  const ordered = pts
    .map((p) => ({ a: Math.atan2(p.z - c.z, p.x - c.x), r: Math.hypot(p.x - c.x, p.z - c.z) }))
    .sort((a, b) => a.a - b.a);
  let peaks = 0;
  for (let i = 0; i < ordered.length; i++) {
    const prev = ordered[(i - 1 + ordered.length) % ordered.length];
    const next = ordered[(i + 1) % ordered.length];
    if (ordered[i].r > prev.r + 1e-4 && ordered[i].r > next.r + 1e-4) peaks++;
  }
  return {
    peaks,
    min: Math.min(...ordered.map((p) => p.r)),
    max: Math.max(...ordered.map((p) => p.r)),
  };
}
function stateList(userData: Record<string, unknown>, face: Face): StateRec[] {
  return userData[face] as StateRec[];
}
function allStates(userData: Record<string, unknown>): StateRec[] {
  return FACES.flatMap((f) => stateList(userData, f));
}

test('HABS 立面标高：柱基 0.613、柱顶 1.960、檐口顶 2.378、女儿墙顶 3.02，阁楼高约 6.39 m', () => {
  withModel((model) => {
    const full = dimensions(model.root);
    assert.ok(Math.abs(full.y - 3.02) < 0.005, `总高应 30.2 m（3.02 u），实测 ${full.y.toFixed(4)}`);
    const cols = bounds(part(model, 'c03-thirty-six-doric-columns'));
    const cap = bounds(part(model, 'c03-doric-echinus-capitals'));
    const entab = bounds(part(model, 'c06-doric-entablature-and-cornice'));
    const attic = bounds(part(model, 'c07-forty-eight-state-attic-parapet'));
    // HABS DC-3 east elevation: 99' − (20'-11 1/2" + 13'-8 1/2" + 44'-2 1/2" + 10'-9 3/8") = 9.34',
    // 柱基顶 = (9.34 + 10.78) ft = 6.13 m。
    assert.ok(Math.abs(cols.min.y - 0.6135) < 0.012, `柱础落于柱基平台顶约 0.613 u，实测 ${cols.min.y.toFixed(4)}`);
    assert.ok(Math.abs(cap.max.y - 1.9605) < 0.012, `柱顶（柱头平顶）约 1.960 u，实测 ${cap.max.y.toFixed(4)}`);
    assert.ok(Math.abs(entab.max.y - 2.3785) < 0.012, `檐口顶约 2.378 u，实测 ${entab.max.y.toFixed(4)}`);
    assert.ok(Math.abs(entab.min.y - cap.max.y) < 0.008, '檐部底必须正好坐在柱头上');
    assert.ok(Math.abs(attic.max.y - 3.02) < 0.005, '阁楼女儿墙顶应到 99 ft 总高');
    assert.ok(Math.abs(attic.min.y - entab.max.y) < 0.008, '阁楼应起于檐口顶');
    const atticH = attic.max.y - attic.min.y;
    const expected = (20 + 11.5 / 12) * 0.3048 / 10;
    assert.ok(Math.abs(atticH - expected) < 0.012, `阁楼高应约 20'-11 1/2" ≈ ${expected.toFixed(3)} u，实测 ${atticH.toFixed(3)}`);
    assert.ok(atticH / full.y > 0.20, '阁楼应占通高 20% 以上（修前仅 8%）');
    assert.ok(Math.abs((entab.max.y - entab.min.y) - (13 + 8.5 / 12) * 0.3048 / 10) < 0.012, '檐部高应为 13′-8 1/2″');
  });
});

test('三级柱基平台高 8 ft、底步 201′10″×132′，三级逐层收进且宽于柱廊', () => {
  withModel((model) => {
    const platform = part(model, 'c02-crepidoma-platform-three-steps');
    const b = bounds(platform);
    const s = b.getSize(new THREE.Vector3());
    const expectedH = 8 * 0.3048 / 10;
    const expectedW = (201 + 10 / 12) * 0.3048 / 10;
    const expectedD = 132 * 0.3048 / 10;
    assert.ok(Math.abs(s.y - expectedH) < 0.004, `8 ft 平台高 ${expectedH.toFixed(3)} u，实测 ${s.y.toFixed(3)}`);
    assert.ok(Math.abs(s.x - expectedW) < 0.02, `底步宽 201'-10" 应约 ${expectedW.toFixed(3)} u，实测 ${s.x.toFixed(3)}`);
    assert.ok(Math.abs(s.z - expectedD) < 0.02, `底步进深 132' 应约 ${expectedD.toFixed(3)} u，实测 ${s.z.toFixed(3)}`);
    assert.ok(s.x > 5.78 && s.z > 3.62, '平台底步须比柱廊 57.8×36.2 m 宽出一圈');
    const ys = [...new Set(vertices(platform).map((v) => +v.y.toFixed(4)))].sort((a, c) => a - c);
    assert.equal(ys.length, 4, `三级台阶应有 4 个标高，实测 ${ys.join(', ')}`);
    for (let i = 1; i < ys.length; i++) {
      assert.ok(Math.abs(ys[i] - ys[i - 1] - expectedH / 3) < 0.002, '三级台阶应等高');
    }
    assert.ok(Math.abs(b.min.y - (b.max.y - expectedH)) < 0.003, '平台坐落于 0.372 u 一级台阶底');
    assert.equal(platform.userData.stepCount, 3);
    // 下方的花岗岩挡土平台应低于柱基平台、围合整个柱廊，并让东向大台阶伸向前方。
    const terrace = bounds(part(model, 'c01-granite-retaining-terrace'));
    assert.ok(terrace.max.x > 3.8 && terrace.min.x < -3.8, '花岗岩挡土平台应宽于上方柱基平台');
    assert.ok(terrace.max.y < 0.5, '挡土平台应低于 0.616 u 的柱基平台');
    assert.ok(terrace.max.z > 3.5, '东向大台阶应伸向 +Z');
  });
});

test('柱网：东/西各 12 柱、南/北各 8 柱（含角柱），东入口内柱 2 根，合计 36+2', () => {
  withModel((model) => {
    const cols = part(model, 'c03-thirty-six-doric-columns');
    const verts = vertices(cols);
    const ys = [...new Set(verts.map((v) => v.y.toFixed(4)))].map(Number).sort((a, b) => a - b);
    const base = ring(verts, ys[0]);
    const perColumn = base.length / 38;
    assert.ok(Number.isInteger(perColumn) && perColumn >= 40, `每柱基环应有均匀顶点数，实测 ${perColumn}`);
    const count = (pred: (v: Vert) => boolean) => Math.round(base.filter(pred).length / perColumn);
    const eastInterior = count((v) => v.z > 1.45 && Math.abs(v.x) < 2.5);
    const westInterior = count((v) => v.z < -1.45 && Math.abs(v.x) < 2.5);
    const northInterior = count((v) => v.x > 2.5 && Math.abs(v.z) < 1.5);
    const southInterior = count((v) => v.x < -2.5 && Math.abs(v.z) < 1.5);
    const corners = count((v) => Math.abs(v.x) > 2.5 && Math.abs(v.z) > 1.5);
    const entrance = count((v) => Math.abs(v.x) < 0.6 && v.z > 1.0 && v.z < 1.4);
    assert.equal(eastInterior, 10);
    assert.equal(westInterior, 10);
    assert.equal(northInterior, 6);
    assert.equal(southInterior, 6);
    assert.equal(corners, 4);
    assert.equal(entrance, 2, '入口内柱应为 2 根 in antis');
    assert.equal(eastInterior + westInterior + northInterior + southInterior + corners, 36, '外圈应为 36 根');
    assert.equal(cols.userData.exteriorColumnCount, 36);
    assert.equal(cols.userData.entranceColumnCount, 2);
  });
});

test('多立克柱：20 道凹槽（几何截面计数）、7′5″ 柱径、44′2″ 柱高与轻微鼓胀', () => {
  withModel((model) => {
    const cols = part(model, 'c03-thirty-six-doric-columns');
    const verts = vertices(cols);
    const ys = [...new Set(verts.map((v) => v.y.toFixed(4)))].map(Number).sort((a, b) => a - b);
    assert.ok(ys.length >= 5, '柱身应有多个环向分层');
    const nearCorner = (v: Vert) => v.x > 2.5 && v.z > 1.5;
    const base = ring(verts, ys[0]).filter(nearCorner);
    const mid = ring(verts, ys[2]).filter(nearCorner);
    const top = ring(verts, ys[ys.length - 1]).filter(nearCorner);
    const baseProfile = radialProfile(base);
    const midProfile = radialProfile(mid);
    const topProfile = radialProfile(top);
    assert.equal(midProfile.peaks, 20, `每柱应为 20 道凹槽，截面实测 ${midProfile.peaks} 道`);
    assert.equal(cols.userData.flutesPerColumn, 20);
    const diameterBase = baseProfile.max * 2;
    assert.ok(Math.abs(diameterBase * 10 - 2.26) < 0.05, `柱底径 7'5" = 2.26 m，实测 ${(diameterBase * 10).toFixed(2)} m`);
    assert.ok(topProfile.max < baseProfile.max * 0.85, '柱身应向上收分');
    assert.ok(midProfile.max > (baseProfile.max + topProfile.max) / 2, '柱身中部应带轻微 entasis 鼓胀');
    const height = bounds(part(model, 'c03-doric-echinus-capitals')).max.y - bounds(cols).min.y;
    assert.ok(Math.abs(height - 1.347) < 0.012, `柱高 44'-2 1/2" ≈ 13.47 m，实测 ${(height * 10).toFixed(2)} m`);
    assert.ok(Math.abs(cols.userData.columnHeightMetres - 13.47) < 0.02);
  });
});

test('多立克柱向内微倾：角柱顶内移量大于边中柱，且方向朝向建筑中心', () => {
  withModel((model) => {
    const cols = part(model, 'c03-thirty-six-doric-columns');
    const verts = vertices(cols);
    const ys = [...new Set(verts.map((v) => v.y.toFixed(4)))].map(Number).sort((a, b) => a - b);
    const base = ring(verts, ys[0]);
    const top = ring(verts, ys[ys.length - 1]);
    const cornerBase = centre(base.filter((v) => v.x > 2.5 && v.z > 1.5));
    const cornerTop = centre(top.filter((v) => v.x > 2.5 && v.z > 1.5));
    const edgeBase = centre(base.filter((v) => v.x > 0 && v.x < 0.45 && v.z > 1.5));
    const edgeTop = centre(top.filter((v) => v.x > 0 && v.x < 0.45 && v.z > 1.5));
    assert.ok(cornerTop.x < cornerBase.x - 0.006, '角柱顶应向 -X（北）内倾');
    assert.ok(cornerTop.z < cornerBase.z - 0.006, '角柱顶应向 -Z（西）内倾');
    assert.ok(edgeTop.z < edgeBase.z - 0.006, '东立面中柱顶应向建筑内部倾');
    assert.ok(Math.abs(edgeTop.x - edgeBase.x) < 0.002, '中轴柱不应沿 X 方向外倾');
    const cornerShift = Math.hypot(cornerTop.x - cornerBase.x, cornerTop.z - cornerBase.z);
    const edgeShift = Math.hypot(edgeTop.x - edgeBase.x, edgeTop.z - edgeBase.z);
    assert.ok(cornerShift > edgeShift * 1.25, '四个角柱的内倾应最大');
    assert.ok(cornerShift > 0.012 && cornerShift < 0.03, `角柱内倾应克制，实测 ${cornerShift.toFixed(4)} u`);
    assert.ok(cols.userData.inwardLeanMetres > 0 && cols.userData.inwardLeanMetres < 20);
  });
});

test('檐部 36 州名与罗马纪年：11/7/7/11 分面，内华达等 1865 年州在内、怀俄明不在', () => {
  withModel((model) => {
    const band = part(model, 'c06-frieze-state-name-bands');
    const data = band.userData;
    assert.equal(data.stateCount, 36);
    assert.deepEqual(FACES.map((f) => stateList(data, f).length), [11, 7, 7, 11]);
    const states = allStates(data);
    const names = states.map((s) => s.name);
    assert.equal(names.length, 36);
    assert.equal(new Set(names).size, 36, '36 个州名不得重复');
    assert.ok(names.includes('NEVADA') && names.includes('WEST VIRGINIA'), '应包括 1864 年内华达、1863 年西弗吉尼亚');
    for (const excluded of ['WYOMING', 'ALASKA', 'HAWAII']) {
      assert.ok(!names.includes(excluded), `下檐 36 州不应包含 ${excluded}`);
    }
    const ohio = states.find((s) => s.name === 'OHIO');
    assert.ok(ohio, '36 州名单应有俄亥俄');
    assert.equal(ohio!.roman, 'MDCCCII', '俄亥俄在铭文中误刻为 MDCCCII（1802）');
    assert.equal(ohio!.year, 1802);
    assert.equal(data.ohioAdmissionYear, 1803, '史实入联年份是 1803');
    assert.ok(states.every((s) => /^MDCC|^MCM/.test(s.roman)), '纪年应为罗马数字');
  });
});

test('阁楼 48 州名：15/9/9/15 分面、无阿拉斯加/夏威夷，文件名与年份齐全', () => {
  withModel((model) => {
    const band = part(model, 'c07-attic-state-name-bands');
    const data = band.userData;
    assert.equal(data.stateCount, 48);
    assert.deepEqual(data.faceCounts, { east: 15, north: 9, south: 9, west: 15 });
    assert.deepEqual(FACES.map((f) => stateList(data, f).length), [15, 9, 9, 15]);
    const states = allStates(data);
    const names = states.map((s) => s.name);
    assert.equal(names.length, 48);
    assert.equal(new Set(names).size, 48, '48 州名应互不重复');
    assert.ok(names.includes('ARIZONA') && names.includes('NEW MEXICO') && names.includes('OKLAHOMA'));
    assert.ok(!names.includes('ALASKA') && !names.includes('HAWAII'), '1922 年只有 48 州');
    const north = stateList(data, 'north').map((s) => s.name);
    assert.ok(north.includes('WYOMING') && north.includes('SOUTH DAKOTA'), '北面阁楼铭文为 1889–1912 年各州');
    const ohio = states.find((s) => s.name === 'OHIO')!;
    assert.equal(ohio.roman, 'MDCCCII', '阁楼同样沿用了 1802 的俄亥俄误刻');
    assert.equal(data.alaskaHawaiiPresent, false);
    assert.ok(states.every((s) => s.year >= 1787 && s.year <= 1912));
  });
});

test('下檐 36 个双花环徽章：每柱一徽、每徽两环，位置在檐带上', () => {
  withModel((model) => {
    const wreaths = part(model, 'c06-thirty-six-state-festoons');
    assert.equal(wreaths.userData.medallionCount, 36);
    assert.equal(wreaths.userData.wreathsPerMedallion, 2, 'NPS：州名之间是 double wreath');
    assert.equal(wreaths.userData.wreathCount, 72);
    const b = bounds(wreaths);
    assert.ok(b.min.y > 2.05 && b.max.y < 2.29, '花环必须在 1.963–2.381 u 的檐部frieze带内');
    assert.ok(b.max.x > 2.8 && b.max.z > 1.8, '花环包围四面檐带');
    assert.ok(b.max.y - b.min.y > 0.06, '双花环应有立体叶饰，不是一把贴片');
    assert.ok(triangleCount(wreaths) > 8000, '36 个双花环应有实际叶饰几何');
  });
});

test('檐口：36 个狮首出挑 + 棕榈叶顶饰（高于檐口顶）', () => {
  withModel((model) => {
    const lions = part(model, 'c06-cornice-lion-heads');
    assert.equal(lions.userData.lionHeadCount, 36);
    const lb = bounds(lions);
    assert.ok(lb.max.z > 2.02 && lb.max.x > 2.98, '狮首应挑出檐口外缘');
    assert.ok(lb.min.y > 2.2 && lb.max.y < 2.381, '狮首应嵌在檐口带内');
    const palmette = part(model, 'c06-cornice-palmette-cresting');
    const count = palmette.userData.palmetteCount as number;
    assert.ok(count >= 80, `棕榈叶顶饰应沿四边连续排布，实测 ${count} 个`);
    assert.equal((palmette.userData.east as number) + (palmette.userData.north as number) + (palmette.userData.south as number) + (palmette.userData.west as number), count);
    assert.ok((palmette.userData.east as number) > (palmette.userData.north as number), '长边棕榈叶应多于短边');
    const pb = bounds(palmette);
    assert.ok(pb.max.y > 2.381, '棕榈叶顶饰应高出檐口顶线');
    assert.ok(pb.max.y < 2.46, '棕榈叶顶饰不应碰到阁楼');
    assert.ok(pb.min.y < 2.381);
  });
});

test('阁楼垂花与鹰翼：48 个州各一跨，面分布 15/9/9/15', () => {
  withModel((model) => {
    const garlands = part(model, 'c07-attic-garlands-eagles-and-ribbons');
    assert.equal(garlands.userData.garlandCount, 48);
    assert.equal(garlands.userData.eagleCount, 48);
    assert.equal(garlands.userData.ribbonCount, 96);
    assert.deepEqual(garlands.userData.faceGarlands, { east: 15, north: 9, south: 9, west: 15 });
    const b = bounds(garlands);
    assert.ok(b.min.y > 2.65 && b.max.y < 2.96, '垂花与鹰翼应位于阁楼州名行上方、顶冠下方');
    assert.ok(b.max.x > 2.4 && b.max.z > 1.4);
    assert.ok(triangleCount(garlands) > 6000, '垂花与鹰翼应有可辨的曲面与叶饰');
  });
});

test('台阶两侧粉田纳西大理石三足礼器：2 座、11 ft 高、三足一中柱，非青铜', () => {
  withModel((model) => {
    const tripods = part(model, 'c02-bronze-approach-tripod-urns');
    const mat = tripods.material as THREE.MeshStandardMaterial;
    assert.ok(mat.metalness < 0.1, `NPS：礼器是粉色田纳西大理石，不是青铜（metalness=${mat.metalness}）`);
    assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '材质色应偏粉（R>G>B）');
    const b = bounds(tripods);
    const s = b.getSize(new THREE.Vector3());
    const expectedH = (11 * 0.3048) / 10;
    assert.ok(Math.abs(s.y - expectedH) < 0.012, `三足礼器高 11 ft = ${expectedH.toFixed(3)} u，实测 ${s.y.toFixed(3)}`);
    assert.ok(Math.abs(b.min.y - 0.726) < 0.01, '礼器底座应坐在台阶扶壁（柱基平台高度）上');
    assert.ok(s.x > 2.5, '两座礼器分列台阶两侧');
    assert.equal(tripods.userData.tripodCount, 2);
    assert.equal(tripods.userData.legCount, 3);
    assert.equal(tripods.userData.tripodHeightFeet, 11);
    assert.ok(Math.abs((tripods.userData.tripodHeightMetres as number) - 3.35) < 0.05);
  });
});

test('林肯坐像与基座：19 ft 坐像坐于 10 ft 田纳西粉大理石基座，两侧束棒保留', () => {
  withModel((model) => {
    const statue = part(model, 'c05-seated-lincoln-monument');
    const pedestal = part(model, 'c05-pink-tennessee-marble-pedestal');
    const sb = bounds(statue);
    const pb = bounds(pedestal);
    const statueH = sb.max.y - sb.min.y;
    const pedestalH = pb.max.y - pb.min.y;
    assert.ok(Math.abs(statueH * 10 - 19 * 0.3048) < 0.25, `坐像高 19 ft ≈ 5.79 m，实测 ${(statueH * 10).toFixed(2)} m`);
    assert.ok(Math.abs(pedestalH * 10 - 10 * 0.3048) < 0.2, `基座高 10 ft ≈ 3.05 m，实测 ${(pedestalH * 10).toFixed(2)} m`);
    assert.ok(Math.abs(sb.min.y - pb.max.y) < 0.012, '坐像直接坐在基座顶面');
    assert.ok(Math.abs(pb.min.y - 0.616) < 0.006, '基座从柱基平台面起');
    const mat = pedestal.material as THREE.MeshStandardMaterial;
    assert.ok(mat.color.r > mat.color.g && mat.color.g > mat.color.b, '基座为田纳西粉大理石');
    assert.equal(statue.userData.statueHeightFeet, 19);
    assert.equal(statue.userData.fascesCount, 2, '扶手前的一对束棒必须保留');
    assert.ok(statueH > 0.3 && pedestalH > 0.2);
    assert.ok(sb.max.y < 1.7, '坐像顶应低于背后铭文');
  });
});

test('三处室内铭文：雕像背后五句、南厅葛底斯堡演说、北厅第二次就职演说', () => {
  withModel((model) => {
    const quote = part(model, 'c04-enshrined-forever-inscription');
    const lines = quote.userData.lines as string[];
    assert.equal(lines.length, 5);
    assert.equal(lines[0], 'IN THIS TEMPLE');
    assert.equal(lines[4], 'IS ENSHRINED FOREVER');
    assert.equal(quote.userData.words, 24);
    const qb = bounds(quote);
    assert.ok(qb.max.z < -1.0, '铭文应在雕像背后的西墙');
    assert.ok(qb.min.y > 1.65, '铭文应位于坐像头顶上方');
    const south = part(model, 'c04-south-chamber-gettysburg-address');
    const north = part(model, 'c04-north-chamber-second-inaugural-address');
    assert.equal(south.userData.chamber, 'south');
    assert.equal(north.userData.chamber, 'north');
    assert.ok((south.userData.title as string).includes('Gettysburg'), '南厅应为葛底斯堡演说');
    assert.ok((north.userData.title as string).includes('Second Inaugural'), '北厅应为第二次就职演说');
    assert.ok((south.userData.text as string).startsWith('Four score and seven years ago'));
    assert.ok((south.userData.text as string).endsWith('shall not perish from the earth.'));
    assert.ok((north.userData.text as string).includes('malice toward none'));
    assert.ok((north.userData.text as string).includes('charity for all'));
    assert.ok((south.userData.wordCount as number) > 200 && (south.userData.wordCount as number) < 340);
    assert.ok((north.userData.wordCount as number) > 600 && (north.userData.wordCount as number) < 800);
    assert.ok(bounds(south).getCenter(new THREE.Vector3()).x < 0, '南厅在 -X');
    assert.ok(bounds(north).getCenter(new THREE.Vector3()).x > 0, '北厅在 +X');
  });
});

test('内殿 60 ft 高、8 根 50 ft 爱奥尼柱（24 槽、5′6″ 柱径）', () => {
  withModel((model) => {
    const cella = dimensions(part(model, 'c04-inner-sanctuary-cella'));
    assert.ok(Math.abs(cella.y - 1.83) < 0.012, `内殿净高 60 ft = 18.3 m，实测 ${(cella.y * 10).toFixed(2)} m`);
    const ionic = part(model, 'c04-eight-ionic-screen-columns');
    const ib = bounds(ionic);
    assert.ok(Math.abs(ib.max.y - ib.min.y - 1.52) < 0.012, `爱奥尼柱高 50 ft = 15.2 m，实测 ${(ib.max.y - ib.min.y).toFixed(2)}`);
    assert.ok(Math.abs(ib.min.y - 0.616) < 0.008, '爱奥尼柱立在内殿地坪（柱基平台面）');
    assert.equal(ionic.userData.ionicColumnCount, 8);
    assert.equal(ionic.userData.heightMetres, 15.24);
    assert.equal(ionic.userData.baseDiameterMetres, 1.68);
    assert.equal(ionic.userData.flutesPerColumn, 24);
    assert.ok(ib.max.x > 0.95 && ib.max.x < 1.3, '两列爱奥尼屏柱位于中央厅两侧');
    assert.ok(ib.getSize(new THREE.Vector3()).x < 2.5, '屏柱不应撑满整个室内宽度');
  });
});

test('屋面三座天窗井：中间宽 58′10″、两侧 38′6″，玻璃与格栅齐全', () => {
  withModel((model) => {
    const skylights = part(model, 'c07-three-great-skylight-wells');
    assert.equal(skylights.userData.skylightCount, 3);
    assert.ok((skylights.userData.centerWidthMetres as number) > (skylights.userData.sideWidthMetres as number));
    const verts = vertices(skylights);
    const xs = [...new Set(verts.map((v) => +v.x.toFixed(3)))].sort((a, b) => a - b);
    assert.equal(xs.length, 6, `三座天窗玻璃应共有 6 条 x 边线，实测 ${xs.length}`);
    const widths = [xs[1] - xs[0], xs[3] - xs[2], xs[5] - xs[4]];
    assert.ok(widths[1] > widths[0] * 1.4, '中央天窗应明显宽于两侧天窗');
    assert.ok(Math.abs(widths[1] - ((skylights.userData.centerWidthMetres as number) / 10 - 0.06)) < 0.03, '中央天窗宽 58′-10 3/8″ ≈ 17.94 m（含 3 cm 边缝）');
    assert.ok(Math.abs(widths[0] - ((skylights.userData.sideWidthMetres as number) / 10 - 0.06)) < 0.03, '两侧天窗宽 38′-5 3/4″ ≈ 11.72 m（含 3 cm 边缝）');
    const frames = part(model, 'c07-skylight-frames-and-glazing-bars');
    assert.ok(triangleCount(frames) > 300, '天窗应有窗框与玻璃格栅');
    assert.ok(bounds(skylights).max.y > 2.95 && bounds(skylights).max.y < 3.02, '天窗只在阁楼顶面以下');
  });
});

test('材质与颜色：内殿地面/基座同用田纳西粉大理石，铜梁、石灰岩墙与外檐白大理石分开', () => {
  withModel((model) => {
    const floor = part(model, 'c04-pink-tennessee-marble-chamber-floor');
    const pedestal = part(model, 'c05-pink-tennessee-marble-pedestal');
    const floorMat = floor.material as THREE.MeshStandardMaterial;
    assert.ok(floorMat.color.r > floorMat.color.g && floorMat.color.g > floorMat.color.b, '地面为粉色 Tennessee marble');
    assert.equal(floor.material, pedestal.material, '地面与基座应同用田纳西粉大理石材质');
    const interior = part(model, 'c04-inner-sanctuary-cella').material as THREE.MeshStandardMaterial;
    const exterior = part(model, 'c03-thirty-six-doric-columns').material as THREE.MeshStandardMaterial;
    assert.notEqual(interior.color.getHex(), exterior.color.getHex(), '内墙（印第安纳石灰岩）颜色应不同于外檐 Yule 大理石');
    assert.ok(interior.color.r > interior.color.b, '内墙应为暖调石灰岩色');
    const copper = part(model, 'c04-interior-copper-alloy-ceiling-beams').material as THREE.MeshStandardMaterial;
    assert.ok(copper.metalness > 0.4, '室内天花梁应为铜合金');
    const glow = part(model, 'c04-chamber-warm-backdrop').material as THREE.MeshStandardMaterial;
    assert.ok(glow.roughness < 0.5, '半透明天花板应为低粗糙度石材');
  });
});

test('夜景：内殿 Alabama 大理石天花板与三座天窗共用暖光 material，applyNightGlow 正确增强/回落', () => {
  withModel((model) => {
    const glowMesh = part(model, 'c04-chamber-warm-backdrop');
    const skyMesh = part(model, 'c07-three-great-skylight-wells');
    const glow = glowMesh.material as THREE.MeshStandardMaterial;
    assert.equal(glow, skyMesh.material, '室内天花板与屋顶天窗应共享暖光材质');
    model.applyNightGlow(0);
    const day = glow.emissiveIntensity;
    model.applyNightGlow(1);
    const night = glow.emissiveIntensity;
    assert.ok(night > day * 5, `夜景暖光应明显增强：日 ${day} → 夜 ${night}`);
    assert.equal(glow.emissive.getHexString(), 'ffd28a');
    model.applyNightGlow(0);
    assert.ok(Math.abs(glow.emissiveIntensity - day) < 1e-6, '关闭夜光应回到白天强度');
  });
});

test('全景围护完整性：四面墙体、天花、基座、柱廊、阁楼与屋顶均存在且具有合理三角面规模', () => {
  withModel((model) => {
    const names = new Set<string>();
    let tris = 0;
    model.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        names.add(o.name);
        tris += triangleCount(o);
      }
    });
    for (const must of [
      'c01-granite-retaining-terrace', 'c02-crepidoma-platform-three-steps',
      'c03-thirty-six-doric-columns', 'c04-peristyle-coffered-ceiling',
      'c04-eight-ionic-screen-columns', 'c05-seated-lincoln-monument',
      'c06-doric-entablature-and-cornice', 'c06-frieze-state-name-bands',
      'c07-forty-eight-state-attic-parapet', 'c07-attic-state-name-bands',
      'c07-three-great-skylight-wells', 'c07-attic-garlands-eagles-and-ribbons',
    ]) {
      assert.ok(names.has(PREFIX + must), `缺少 ${must}`);
    }
    assert.ok(tris > 100000, `整体细节应在 10 万三角面量级，实测 ${Math.round(tris)}`);
    assert.ok(tris < 400000, `不应拖垮页面（<40 万三角面），实测 ${Math.round(tris)}`);
  });
});
