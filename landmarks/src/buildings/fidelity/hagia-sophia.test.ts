import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

/**
 * 现实依据（本仓库实景与研究文档，详见 fidelity-20261218/hagia-sophia/audit.md）：
 * - 土耳其文旅部口径：主体 100 × 69.5 m（外前厅至后殿）、穹顶冠高 55.60 m、
 *   内跨 30.86（东西）× 31.87（南北）m、鼓座 40 窗（research/hagia-sophia/README.md）。
 * - Commons 2024 NW / 2022 south / 2024 west-front（local/.../hagia-sophia/refs/）：
 *   外墙主色是低饱和赭粉灰泥，墙脚局部露旧砌体；鼓座与半穹屋面为冷灰铅皮；
 *   南北中央外拱框厚实退深，内凹墙更偏陶土色；圆头扶壁带圆章与窄窗槽；
 *   东南宣礼塔砖身，其余三塔为浅色石身；西大厅是五门四窗。
 * - 北南山墙 12 扇大窗分两排（下 7、上 5）：
 *   https://www.goarch.org/-/the-church-of-hagia-sophia
 * - 外前厅西墙五门（中央三门、两端各一）和夹在中段的两对窗：
 *   digitalarchives.sjc.edu《Hagia Sophia》图册文字；Strube 1973 及现今“五门四窗”记载。
 */

type Built = ReturnType<typeof buildArchitectureModel>;
type Run = { from: number; to: number; center: number; width: number };

const PREFIX = 'hagia-sophia:';
const M = 20; // 模型以 1 场景单位 = 20 m 建造

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('hagia-sophia');
  try {
    model.root.updateMatrixWorld(true);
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

function box(mesh: THREE.Mesh) {
  return new THREE.Box3().setFromObject(mesh);
}

function vertexCount(mesh: THREE.Mesh) {
  return mesh.geometry.getAttribute('position').count;
}

function close(actual: number, expected: number, tolerance: number, what: string) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${what}：实际 ${actual.toFixed(3)}，应接近 ${expected}`);
}

function clusters(values: number[], gap: number): Run[] {
  if (!values.length) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const out: Run[] = [];
  let start = sorted[0];
  let last = sorted[0];
  const flush = () => out.push({ from: start, to: last, center: (start + last) / 2, width: last - start });
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - last > gap) {
      flush();
      start = sorted[i];
    }
    last = sorted[i];
  }
  flush();
  return out;
}

/** 在扫描线中寻找无面片命中的区段；at/from/to/reach 均为米，direction 为无单位方向。 */
function scanOpenings(
  mesh: THREE.Mesh,
  at: (sample: number) => THREE.Vector3,
  direction: [number, number, number],
  from: number,
  to: number,
  step: number,
  reach: number,
): Run[] {
  const ray = new THREE.Raycaster();
  const open: number[] = [];
  for (let sample = from; sample <= to + 1e-9; sample += step) {
    ray.set(at(sample).divideScalar(M), new THREE.Vector3(...direction));
    ray.far = reach / M;
    if (ray.intersectObject(mesh, false).length === 0) open.push(sample);
  }
  return clusters(open, step * 3);
}

/** 实测山墙玻璃的开口区段：下排取 26.5 m、上排取 35.0 m（均低于起拱线）。 */
function tympanumSpans(model: Built, sign: number) {
  const glass = named(model, 'c06-tympana-deep-glass');
  const lower = scanHits(glass, x => new THREE.Vector3(x, 26.5, sign * 25), [0, 0, -sign],
    -14, 14, .08, 20);
  const upper = scanHits(glass, x => new THREE.Vector3(x, 35, sign * 25), [0, 0, -sign],
    -14, 14, .08, 20);
  return { lower, upper };
}

/** 与 scanOpenings 相反：记录射线打中网格的区段（用于采光玻璃窗）。 */
function scanHits(
  mesh: THREE.Mesh,
  at: (sample: number) => THREE.Vector3,
  direction: [number, number, number],
  from: number,
  to: number,
  step: number,
  reach: number,
): Run[] {
  const ray = new THREE.Raycaster();
  const hits: number[] = [];
  for (let sample = from; sample <= to + 1e-9; sample += step) {
    ray.set(at(sample).divideScalar(M), new THREE.Vector3(...direction));
    ray.far = reach / M;
    if (ray.intersectObject(mesh, false).length) hits.push(sample);
  }
  return clusters(hits, step * 3);
}

function quadrantCounts(mesh: THREE.Mesh) {
  const position = mesh.geometry.getAttribute('position');
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < position.count; i++) {
    const quadrant = (position.getX(i) > 0 ? 1 : 0) + (position.getZ(i) > 0 ? 2 : 0);
    counts[quadrant]++;
  }
  return counts;
}

test('主体墙身按 100 × 69.5 m 营建：后殿在东，双前厅压在西端', () => {
  withModel((model) => {
    const narthex = box(named(model, 'c07-double-narthex-and-ramp-hulls'));
    const apse = box(named(model, 'c08-eastern-apse-wall'));
    const sides = box(named(model, 'c01-side-gallery-walls'));
    close((apse.max.x - narthex.min.x) * M, 100, .35, '外前厅西墙至后殿东端');
    close((sides.max.z - sides.min.z) * M, 69.5, .1, '南北侧廊外皮宽');
    assert.ok(apse.min.x * M > 30 && apse.max.x * M > 40, '后殿应凸出在 +X 礼仪东端');
    assert.ok(narthex.min.x * M < -50 && narthex.max.x * M < -30, '双前厅应在 −X 西端');
    assert.ok(sides.max.y * M > 18 && sides.max.y * M < 20, '侧廊墙顶应高于两层侧窗');
    // 69.5 m 口径不含更外侧的后世扶壁
    const buttressNorth = box(named(model, 'c06-stepped-buttress-0'));
    const buttressSouth = box(named(model, 'c06-stepped-buttress-1'));
    assert.ok(buttressNorth.min.z < sides.min.z && buttressSouth.max.z > sides.max.z,
      '南北扶壁应比 69.5 m 的侧廊墙身更外凸');
  });
});

test('中央穹顶内跨为东西 30.86 m、南北 31.87 m，内冠到 55.60 m', () => {
  withModel((model) => {
    const inner = box(named(model, 'c03-interior-dome-shell'));
    close((inner.max.x - inner.min.x) * M, 30.86, .05, '穹顶东西内跨');
    close((inner.max.z - inner.min.z) * M, 31.87, .05, '穹顶南北内跨');
    close(inner.max.y * M, 55.6, .05, '穹顶内冠标高');
    assert.ok(inner.max.z - inner.min.z > inner.max.x - inner.min.x, '南北向应比东西向长约 1 m');
    const shell = box(named(model, 'c03-main-lead-shell'));
    const shellTop = shell.max.y * M;
    assert.ok(shellTop > 55.6 && shellTop < 57.2, '外铅皮壳应高过 55.6 m 内冠');
    close((shell.max.z - shell.min.z) / (shell.max.x - shell.min.x),
      31.87 / 30.86, .012, '外铅壳应保持与内跨一致的椭圆比例');
  });
});

test('四主墩与四个帆拱围出约 31 m 的中央方间，帆拱上接圆形穹顶底圈', () => {
  withModel((model) => {
    const piers = named(model, 'c02-primary-four-piers');
    const pierBox = box(piers);
    close(pierBox.getCenter(new THREE.Vector3()).x * M, 0, .05, '四墩应对称于中轴');
    close(pierBox.getCenter(new THREE.Vector3()).z * M, 0, .05, '四墩应对称于中轴');
    const ray = new THREE.Raycaster();
    const hitM = (origin: [number, number, number], direction: [number, number, number]) => {
      ray.set(new THREE.Vector3(...origin).divideScalar(M), new THREE.Vector3(...direction));
      const hit = ray.intersectObject(piers, false)[0];
      assert.ok(hit, '主墩应挡住这一视线');
      return hit.distance * M;
    };
    // 从两个方向的墩心穿向对面，取两倍内边距即中央方间的净跨
    const clearX = hitM([0, 20, 18.84], [1, 0, 0]) * 2;
    const clearZ = hitM([18.6, 20, 0], [0, 0, 1]) * 2;
    for (const clear of [clearX, clearZ]) {
      assert.ok(clear > 29 && clear < 32, `主墩围合的中央方间应约 31 m，实为 ${clear.toFixed(2)} m`);
    }
    assert.ok(Math.abs(clearX - clearZ) < 2, '中央方间在东西、南北方向应接近等边');
    for (const count of quadrantCounts(piers)) assert.ok(count > 20, '四个象限都应有主墩体量');

    const pendentives = named(model, 'c02-four-pendentives');
    for (const count of quadrantCounts(pendentives)) assert.ok(count > 100,
      '四个转角都应有帆拱三角面');
    const p = box(pendentives);
    close(p.min.y * M, 26, .3, '帆拱起脚标高');
    assert.ok(p.max.y * M > 40 && p.max.y * M < 44.12, '帆拱应收至穹顶底圈之下');
  });
});

test('东西各一座大半穹顶、两翼共四座侧龛半穹顶，逐级低于中央穹顶', () => {
  withModel((model) => {
    const big = [named(model, 'c04-west-lead'), named(model, 'c04-east-lead')].map(box);
    assert.ok(big[0].getCenter(new THREE.Vector3()).x * M < -15, '西大半穹顶应在 −X 侧');
    assert.ok(big[1].getCenter(new THREE.Vector3()).x * M > 15, '东大半穹顶应在 +X 侧');
    for (const b of big) {
      close(b.getCenter(new THREE.Vector3()).z * M, 0, .1, '大半穹顶应位于东西长轴上');
      assert.ok(b.max.y * M < 44.12, '大半穹顶应低于中央穹顶底圈');
    }
    const exedraNames = ['c05-west--1-lead', 'c05-west-1-lead', 'c05-east--1-lead', 'c05-east-1-lead'];
    const exedrae = exedraNames.map(name => box(named(model, name)));
    let west = 0;
    let east = 0;
    for (const [index, b] of exedrae.entries()) {
      const center = b.getCenter(new THREE.Vector3());
      if (center.x < 0) west++; else east++;
      assert.ok(b.max.y * M < Math.min(big[0].max.y, big[1].max.y) * M, '侧龛半穹顶不得高过大半穹顶');
      assert.ok(Math.abs(center.z) * M > 4 && Math.abs(center.z) * M < 22, '每座侧龛都偏在长轴一翼');
      assert.ok(index < 2 ? center.x < 0 && center.x * M > -40 : center.x > 0 && center.x * M < 40,
        '侧龛应分列东西大半穹顶两侧');
    }
    assert.equal(west, 2, '西侧应有两座侧龛');
    assert.equal(east, 2, '东侧应有两座侧龛');
    assert.equal(new Set(exedrae.map(b => Math.sign(b.getCenter(new THREE.Vector3()).z))).size, 2,
      '同侧两座侧龛应一南一北');
  });
});

test('北南山墙各开两排 12 扇拱窗：下排 7 扇、上排 5 扇', () => {
  withModel((model) => {
    for (const sign of [-1, 1]) {
      const { lower, upper } = tympanumSpans(model, sign);
      assert.equal(lower.length, 7, `${sign < 0 ? '北' : '南'}山墙下排应为 7 扇大窗`);
      assert.equal(upper.length, 5, `${sign < 0 ? '北' : '南'}山墙上排应为 5 扇大窗`);
      const lowerCenters = lower.map(run => run.center);
      close(lowerCenters.reduce((sum, value) => sum + value, 0), 0, .2, '下排窗列应对称');
      const upperCenters = upper.map(run => run.center);
      close(upperCenters.reduce((sum, value) => sum + value, 0), 0, .2, '上排窗列应对称');
      assert.ok(lower.every(run => run.width < 2.2) && upper.every(run => run.width < 2.2),
        '每扇山墙窗都应是一扇独立窄窗');
    }
  });
});

test('山墙 24 扇大窗装有石质窗棂（transenna），不是整片暗玻璃', () => {
  withModel((model) => {
    const lattice = named(model, 'c06-tympanum-stone-lattice');
    assert.ok(vertexCount(lattice) > 24 * 5 * 12, '每个窗格应至少有两竖三横的石棂');
    const lb = box(lattice);
    assert.ok(lb.min.y * M < 25.5 && lb.max.y * M > 38, '窗棂应覆盖上下两排窗');
    for (const sign of [-1, 1]) {
      const { lower, upper } = tympanumSpans(model, sign);
      for (const [spans, height] of [[lower, 26.5], [upper, 35]] as [Run[], number][]) {
        for (const run of spans) {
          let hits = 0;
          const ray = new THREE.Raycaster();
          for (let i = 0; i <= 60; i++) {
            const x = run.center + (i / 60 - .5) * run.width * .9;
            ray.set(new THREE.Vector3(x, height, sign * 25).divideScalar(M),
              new THREE.Vector3(0, 0, -sign));
            ray.far = 9 / M; // 只扫近侧立面，不到达对面山墙
            if (ray.intersectObject(lattice, false).length) hits++;
          }
          assert.ok(hits >= 3, '每扇窗内都应扫到石棂，而不是空窗');
          assert.ok(hits <= 40, '窗棂不应把整扇窗填实');
        }
      }
    }
  });
});

test('鼓座上沿是一圈 40 件深色铅制齿饰，深于浅灰铅主穹壳与浅色石窗框', () => {
  withModel((model) => {
    const spurs = named(model, 'c03-drum-radial-spurs');
    const drum = named(model, 'c03-forty-window-drum');
    const shell = named(model, 'c03-main-lead-shell');
    // 实景（dome-exterior.jpg / sw-classic.jpg）：40 窗鼓座及 40 道外挑肋墩覆深炭灰铅皮，
    // 与上方浅银灰铅皮主穹壳形成标志性明暗反差。
    assert.equal(spurs.material, drum.material, '鼓座齿饰应与鼓座外壁共用深炭灰铅皮材质');
    const material = spurs.material as THREE.MeshStandardMaterial;
    const shellMat = shell.material as THREE.MeshStandardMaterial;
    const reveal = named(model, 'c03-drum-reveals').material as THREE.MeshStandardMaterial;
    const luminance = (color: THREE.Color) => color.r * .2126 + color.g * .7152 + color.b * .0722;
    assert.ok(luminance(material.color) < luminance(shellMat.color) * .75,
      '深炭灰鼓座铅皮应明显暗于浅银灰主穹顶铅壳');
    assert.ok(luminance(material.color) < luminance(reveal.color) * .5,
      '齿饰应明显暗于浅色石窗框');
    assert.ok(material.roughness > .6 && material.metalness > .05, '暗铅应偏粗糙、带少量金属感');
    const position = spurs.geometry.getAttribute('position');
    const angles: number[] = [];
    for (let i = 0; i < position.count; i++) {
      angles.push((Math.atan2(position.getZ(i), position.getX(i)) * 180 / Math.PI + 360) % 360);
    }
    const arc = clusters(angles, 4);
    // 跨越 0° 的首尾两簇本是一簇
    const wrapMerged = arc.length > 1 && arc[0].from < 2 && arc[arc.length - 1].to > 358
      ? arc.length - 1 : arc.length;
    assert.equal(wrapMerged, 40, '齿饰应构成 40 等分的整圈');
  });
});

test('西外立面是五门四窗：中央三门加两端各一门，两对窗夹在中段', () => {
  withModel((model) => {
    const wall = named(model, 'c07-double-narthex-and-ramp-hulls');
    const at = (height: number) => (z: number) => new THREE.Vector3(-56.5, height, z);
    const doors = scanOpenings(wall, at(.8), [1, 0, 0], -33, 33, .08, 2.6);
    const all = scanOpenings(wall, at(3.0), [1, 0, 0], -33, 33, .08, 2.6);
    assert.equal(doors.length, 5, '外前厅西墙地面层应有五道门');
    assert.equal(all.length, 9, '加上夹在门间的两对窗，西墙共应开 9 个洞口');
    assert.equal(doors.filter(run => Math.abs(run.center) < 10).length, 3, '中央应有连续三门');
    assert.equal(doors.filter(run => Math.abs(run.center) > 20).length, 2, '两端应各有一道门');
    const windows = all.filter(run => !doors.some(door => Math.abs(door.center - run.center) < .5));
    assert.equal(windows.length, 4, '应有两对窗在五门之间');
    for (const side of [-1, 1]) {
      assert.equal(windows.filter(run => Math.sign(run.center) === side && Math.abs(run.center) > 11 &&
        Math.abs(run.center) < 22).length, 2, '南北两侧各一對窗');
    }
    const widest = [...doors].sort((a, b) => b.width - a.width)[0];
    assert.ok(Math.abs(widest.center) < 1 && widest.width > doors[0].width * 1.25,
      '中央的“美门”应明显比两侧门宽');
  });
});

test('外前厅至内前厅五道等距门，内前厅至中殿九道门（中央帝王门更宽）', () => {
  withModel((model) => {
    const wall = named(model, 'c07-double-narthex-and-ramp-hulls');
    const mid = scanOpenings(wall, z => new THREE.Vector3(-49.5, .8, z), [1, 0, 0],
      -30, 30, .08, 3.1);
    assert.equal(mid.length, 5, '外前厅向内前厅应开五道门');
    const gaps = mid.slice(1).map((run, i) => run.center - mid[i].center);
    for (const gap of gaps) close(gap, gaps[0], .4, '内厅入口门应等距');
    const midUpper = scanOpenings(wall, z => new THREE.Vector3(-49.5, 12.2, z), [1, 0, 0],
      -30, 30, .08, 3.1);
    assert.equal(midUpper.length, 9, '内前厅西墙的采光高窗应有一排九扇');

    const inner = scanOpenings(wall, z => new THREE.Vector3(-38.4, .8, z), [1, 0, 0],
      -30, 30, .08, 2.3);
    assert.equal(inner.length, 9, '内前厅向中殿应开九道门');
    const imperial = inner.find(run => Math.abs(run.center) < 1);
    assert.ok(imperial, '九门中应有居中的帝王门');
    assert.ok(imperial.width > Math.max(...inner.filter(run => run !== imperial).map(run => run.width)) * 1.2,
      '中央帝王门应比其余八门更宽');
  });
});

test('内前厅至中殿九门的帝王门洞高 7.00 m、宽 5.20 m，侧门高 5.25 m', () => {
  withModel((model) => {
    const wall = named(model, 'c07-double-narthex-and-ramp-hulls');
    const scanAt = (height: number) =>
      scanOpenings(wall, z => new THREE.Vector3(-40, height, z), [1, 0, 0], -30, 30, .02, 2.6);
    const gaps = scanAt(1.0);
    assert.equal(gaps.length, 9, '内前厅向中殿仍应开九道门');
    const imperial = gaps.find(run => Math.abs(run.center) < 1);
    assert.ok(imperial, '九门中应有居中的帝王门');
    const sides = gaps.filter(run => run !== imperial);
    assert.equal(sides.length, 8, '帝王门两侧应各四道侧门');
    close(imperial.width, 5.20, .08, '帝王门洞净宽');
    for (const side of sides) close(side.width, 2.60, .06, '侧门洞净宽');
    close(imperial.width / sides[0].width, 2, .04, '帝王门宽应为侧门的两倍');

    const ray = new THREE.Raycaster();
    const topOf = (z: number) => {
      for (let y = .2; y <= 12; y += .01) {
        ray.set(new THREE.Vector3(-40 / M, y / M, z / M), new THREE.Vector3(1, 0, 0));
        ray.far = 2.6 / M;
        if (ray.intersectObject(wall, false).length) return y;
      }
      return NaN;
    };
    const imperialTop = topOf(0);
    const sideTop = topOf(6.53);
    close(imperialTop, 7.00, .10, '帝王门洞总高');
    close(sideTop, 5.25, .08, '侧门洞总高');
    close(imperialTop / sideTop, 4 / 3, .04, '帝王门高应比侧门多三分之一');

    assert.equal(scanAt(5.0).length, 9, '侧门总高 5.25 m：5.0 m 高处九门都仍应打开');
    const high = scanAt(6.5);
    assert.equal(high.length, 1, '6.5 m 高处应只剩帝王门开洞');
    assert.ok(Math.abs(high[0].center) < 1, '6.5 m 高处开洞应是居中的帝王门');
  });
});

test('西端大圆拱窗配石栅，左右两座小圆顶楼梯塔夹峙', () => {
  withModel((model) => {
    const grille = named(model, 'c07-west-lunette-stone-grille');
    const g = box(grille);
    assert.ok(vertexCount(grille) > 500, '西大窗的石栅应有多道横竖格条');
    assert.ok(g.max.y * M > 27.5 && g.min.y * M < 20, '石栅应填满抬高的圆拱窗');
    assert.ok((g.max.z - g.min.z) * M > 12, '石栅应横跨整扇大窗');

    const domes = named(model, 'c07-west-lunette-turret-domes');
    assert.equal(domes.material, (named(model, 'c03-main-lead-shell')).material,
      '两座楼梯塔应戴与主穹顶同类的铅皮小圆顶');
    const position = domes.geometry.getAttribute('position');
    const north: number[] = [];
    const south: number[] = [];
    for (let i = 0; i < position.count; i++) {
      (position.getZ(i) < 0 ? north : south).push(position.getZ(i) * M);
    }
    assert.ok(north.length > 20 && south.length > 20, '应实测到南北两座塔顶的网格');
    // 两座小圆顶的圆心落在楼梯塔轴线上（z≈±10.85 m）
    const northCenter = (Math.min(...north) + Math.max(...north)) / 2;
    const southCenter = (Math.min(...south) + Math.max(...south)) / 2;
    close(Math.abs(northCenter), 10.85, 1.2, '北楼梯塔小圆顶的南北位置');
    close(Math.abs(southCenter), 10.85, 1.2, '南楼梯塔小圆顶的南北位置');
    assert.ok(box(domes).max.y * M > 28, '小圆顶应盖在约 27.6 m 的塔身顶上');
  });
});

test('东端半圆后殿外凸，上下两级各三扇窗，是 100 m 的东端控制点', () => {
  withModel((model) => {
    const wall = box(named(model, 'c08-eastern-apse-wall'));
    assert.ok(wall.max.x * M > 44.5 && wall.max.x * M < 45.6, '后殿东端应到约 45 m');
    assert.ok((wall.max.z - wall.min.z) * M > 15, '后殿应有一定宽度');
    assert.ok(wall.max.x - wall.min.x < (wall.max.z - wall.min.z) * .65,
      '后殿应是从东墙浅凸出的半圆体量，而不是整栋方楼');
    const glazing = named(model, 'c08-eastern-apse-glazing');
    const position = glazing.geometry.getAttribute('position');
    const angles: number[] = [];
    const heights: number[] = [];
    for (let i = 0; i < position.count; i++) {
      angles.push(Math.atan2(position.getZ(i) * M, position.getX(i) * M - 36.6) * 180 / Math.PI);
      heights.push(position.getY(i) * M);
    }
    const angleGroups = clusters([...angles].sort((a, b) => a - b), 10);
    assert.equal(angleGroups.length, 3, '后殿三扇窗应沿半圆排成 3 个角度组');
    const lowTier = heights.filter(height => height < 12);
    const highTier = heights.filter(height => height > 15);
    assert.ok(lowTier.length > 30 && highTier.length > 30, '后殿窗分上下两级');
    assert.ok(Math.max(...lowTier) < 12 && Math.min(...highTier) > 15, '上下两级拱窗之间应有实墙');
  });
});

test('四座宣礼塔分居四角，东南塔红砖身、其余浅色石身，各一圈阳台', () => {
  withModel((model) => {
    const corners: Record<string, [number, number]> = {
      nw: [-1, -1], sw: [-1, 1], ne: [1, -1], se: [1, 1],
    };
    let brick: THREE.Color | undefined;
    for (const [id, [xSign, zSign]] of Object.entries(corners)) {
      const shaft = named(model, `c10-${id}-shaft`);
      const center = box(shaft).getCenter(new THREE.Vector3());
      assert.equal(Math.sign(center.x), xSign, `${id} 宣礼塔的东西方位`);
      assert.equal(Math.sign(center.z), zSign, `${id} 宣礼塔的南北方位`);
      assert.ok(named(model, `c10-${id}-single-balcony`), `${id} 应有一圈阳台`);
      const color = (shaft.material as THREE.MeshStandardMaterial).color;
      if (id === 'se') brick = color;
    }
    assert.ok(brick);
    const hexChannels = (color: THREE.Color) => {
      const hex = color.getHex();
      return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    };
    const [seR, seG, seB] = hexChannels(brick);
    assert.ok(seR > seG * 1.4 && seR > seB * 1.6, '东南宣礼塔应保留红砖暖色（砖红占主导）');
    for (const id of ['nw', 'sw', 'ne']) {
      const [r, g] = hexChannels((named(model, `c10-${id}-shaft`).material as THREE.MeshStandardMaterial).color);
      assert.ok(r < g * 1.3, `${id} 塔身应为浅色石，不应同东南红砖`);
    }
    const seBalcony = box(named(model, 'c10-se-single-balcony'));
    const seShaft = box(named(model, 'c10-se-shaft'));
    assert.ok(seBalcony.min.y < seShaft.max.y && (seBalcony.max.y - seBalcony.min.y) * M > 1.5,
      '阳台应是外挑的单层环台');
    const shaftTop = named(model, 'c10-se-shaft').geometry.getAttribute('position');
    const balconyMid = (seBalcony.min.y + seBalcony.max.y) / 2;
    let shaftHalf = 0;
    for (let i = 0; i < shaftTop.count; i++) {
      if (Math.abs(shaftTop.getY(i) - balconyMid) < .015) {
        shaftHalf = Math.max(shaftHalf, Math.abs(shaftTop.getX(i) - (seBalcony.min.x + seBalcony.max.x) / 2));
      }
    }
    assert.ok((seBalcony.max.x - seBalcony.min.x) / 2 > shaftHalf * 1.25,
      '阳台应比同高度的塔身外挑');
  });
});

test('东北宣礼塔 külah 为木构、alem 为铜；其余三塔维持铅顶金饰', () => {
  withModel((model) => {
    const lead = named(model, 'c03-main-lead-shell').material;
    let tallest = 0;
    for (const id of ['nw', 'sw', 'ne', 'se']) {
      const cap = named(model, `c10-${id}-lead-cap`);
      const finial = named(model, `c10-${id}-gilt-finial`);
      const shaft = box(named(model, `c10-${id}-shaft`));
      const capBox = box(cap);
      const capMat = cap.material as THREE.MeshStandardMaterial;
      const finialMat = finial.material as THREE.MeshStandardMaterial;
      if (id === 'ne') {
        assert.notEqual(cap.material, lead, '东北塔 külah 不应再使用主穹顶铅皮材质');
        assert.equal(capMat.userData.pbrSurface, 'timber', '东北塔 külah 应为木构表面');
        assert.ok(capMat.roughness >= .7 && capMat.metalness <= .05, '木构表面应高粗糙度、无金属性');
        assert.equal(finialMat.userData.pbrSurface, 'bronze', '东北塔 alem 应为铜质');
        assert.notEqual(finialMat.userData.pbrSurface, 'gildedMetal', '东北塔 alem 不得再标为镀金');
        assert.ok(finialMat.metalness > .45 && finialMat.metalness < .85 && finialMat.color.r > finialMat.color.b * 1.4,
          '东北塔铜顶饰应为暖铜色调的中高金属度');
        close(capBox.min.y * M, 51.3, .08, '东北塔 külah 起点标高');
        close(capBox.max.y * M, 61.57, .08, '东北塔 külah 顶点标高');
        close(box(finial).max.y * M, 62.6, .08, '东北塔铜 alem 顶端标高');
        assert.ok(cap.geometry.getAttribute('position').count >= 124, '东北塔 külah 应具备完整多棱锥顶与檐环几何');
        assert.ok(finial.geometry.getAttribute('position').count >= 52, '东北塔 alem 应具备完整三球新月顶饰几何');
      } else {
        assert.equal(cap.material, lead, `${id} 锥顶仍应为铅皮`);
        assert.equal(finialMat.userData.pbrSurface, 'gildedMetal', `${id} 顶饰仍应为镀金`);
        assert.ok(finialMat.metalness > .55 && finialMat.color.r > finialMat.color.b * 1.6,
          `${id} 顶饰应为金色`);
      }
      assert.ok(Math.abs(capBox.min.y - shaft.max.y) * M < .15, `${id} 锥顶应直接坐在塔身顶`);
      assert.ok((capBox.max.y - capBox.min.y) * M > 6, `${id} 锥顶应有明显的收尖高度`);
      assert.ok(Math.abs(box(finial).min.y - capBox.max.y) * M < .15, `${id} 顶饰应接在锥顶尖上`);
      tallest = Math.max(tallest, box(finial).max.y * M);
    }
    const alemTop = box(named(model, 'c03-gilt-alem')).max.y * M;
    assert.ok(tallest > alemTop + 1, '至少一座宣礼塔尖应高过主穹顶金饰');
  });
});

test('南北主扶壁改造为圆头塔墩：各两座，拱形冠、圆形浮雕圆章与窄窗槽', () => {
  withModel((model) => {
    const keys = ['nw', 'ne', 'sw', 'se'];
    for (const key of keys) {
      const roundel = named(model, `c06-buttress-roundel-${key}`);
      const rb = box(roundel);
      const x = (rb.min.x + rb.max.x) / 2 * M;
      const z = (rb.min.z + rb.max.z) / 2 * M;
      const y = (rb.min.y + rb.max.y) / 2 * M;
      assert.ok(Math.abs(Math.abs(x) - 18.6) < .4, `${key} 圆章应在 x≈±18.6 m 的主扶壁中轴上`);
      assert.ok(Math.abs(z) > 17 && Math.abs(z) < 24, `${key} 圆章应贴在扶壁外脸`);
      assert.ok(y > 37 && y < 41.5, `${key} 圆章应在塔墩上部`);
      assert.ok((rb.max.x - rb.min.x) * M > 1.4 && (rb.max.x - rb.min.x) * M < 4,
        `${key} 圆章应有约 2–3 m 的直径`);
      const slits = named(model, `c06-buttress-slit-${key}`);
      assert.ok(vertexCount(slits) > 40, `${key} 扶壁上应有窄窗槽`);
      assert.ok(box(slits).max.y < rb.max.y && box(slits).min.y * M > 30, `${key} 窗槽应在圆章之下`);
    }
    const topCount = model.root.children.filter(child => child.name.includes('c06-buttress-roundel-')).length;
    assert.equal(topCount, 4, '南北各两座、共四座圆头主扶壁');
    for (const [name, top, width] of [
      ['c06-stepped-buttress-0', 41.2, 5.1], ['c06-stepped-buttress-1', 41.4, 6.4],
    ] as [string, number, number][]) {
      const mesh = named(model, name);
      const b = box(mesh);
      close(b.max.y * M, top, .15, `${name} 的墩顶标高`);
      // 顶端应是拱形收分：最高 1 m 内的顶点只集中在墩心附近，不是平顶方盒
      const position = mesh.geometry.getAttribute('position');
      const topXs: number[] = [];
      for (let i = 0; i < position.count; i++) {
        // 只看 +X 一侧的那座塔墩（同一网格里还有 −X 的对称塔墩）
        if (position.getY(i) * M > top - .6 && position.getX(i) > .2) topXs.push(position.getX(i) * M);
      }
      assert.ok(topXs.length > 0, '应在墩顶读到拱帽顶点');
      close((Math.max(...topXs) + Math.min(...topXs)) / 2, 18.6, .3, '拱帽应居中于扶壁中轴');
      const halfSpread = (Math.max(...topXs) - Math.min(...topXs)) / 2;
      assert.ok(halfSpread < width * .42, '墩顶 0.6 m 内应迅速收尖，证明是拱帽而不是平顶箱');
    }
  });
});

test('主穹顶顶的金色阿莱姆（alem）立于铅壳之上，含尖杆与新月', () => {
  withModel((model) => {
    const alem = named(model, 'c03-gilt-alem');
    const b = box(alem);
    const shellTop = box(named(model, 'c03-main-lead-shell')).max.y * M;
    assert.ok(b.max.y * M > shellTop + 2, '金饰应明显高出外铅壳约 3 m');
    assert.ok(b.max.y * M < 60, '主穹顶金饰不应高过宣礼塔顶');
    assert.ok((b.max.y - b.min.y) * M > 2.4, '阿莱姆应是细高尖饰，而非矮圆钮');
    const material = alem.material as THREE.MeshStandardMaterial;
    assert.ok(material.metalness > .55 && material.color.r > material.color.b * 1.6,
      '阿莱姆应为镀金金属');
    assert.ok((b.max.x - b.min.x) * M < 2 && b.min.x < 0 && b.max.x > 0, '应围绕穹顶中轴竖立');
  });
});

// 旧断言把山墙整面按暗红砖处理，和 2024 NW、2022 south 实景冲突；
// 新口径按实景改为赭粉灰泥外皮、陶土色深拱退墙与独立露砌体带。
test('铅皮屋面、赭粉灰泥墙身、深色拱券凹墙与露砌体带的分工符合外景', () => {
  withModel((model) => {
    const lead = named(model, 'c03-main-lead-shell').material as THREE.MeshStandardMaterial;
    assert.ok(lead.roughness > .65 && lead.metalness > .1 && lead.metalness < .35,
      '铅皮应呈粗糙的暗金属灰，不是镜面金属');
    for (const name of [
      'c04-west-lead', 'c04-east-lead', 'c05-west--1-lead', 'c05-east-1-lead', 'c08-eastern-apse-lead',
    ]) {
      assert.equal(named(model, name).material, lead, `${name} 应共用铅皮材质`);
    }
    const wall = named(model, 'c01-side-gallery-walls').material as THREE.MeshStandardMaterial;
    const tympanum = named(model, 'c06-tympana-with-arched-openings').material as THREE.MeshStandardMaterial;
    const recess = named(model, 'c06-tympanum-recess-wall').material as THREE.MeshStandardMaterial;
    const exposed = named(model, 'c11-exposed-masonry-bands').material as THREE.MeshStandardMaterial;
    const tile = named(model, 'c10-minaret-tile-bands').material as THREE.MeshStandardMaterial;
    assert.equal(wall.userData.pbrSurface, 'plaster', '侧廊外墙应为赭粉灰泥');
    assert.equal(tympanum.userData.pbrSurface, 'plaster', '山墙外皮应覆灰泥，不能整面读作裸砖');
    assert.ok(wall.roughness > .7 && tympanum.roughness > .7, '灰泥应为高粗糙度哑光');
    const redChannel = (color: THREE.Color) => (color.getHex() >> 16) & 255;
    const greenChannel = (color: THREE.Color) => (color.getHex() >> 8) & 255;
    assert.ok(redChannel(wall.color) > greenChannel(wall.color) &&
      redChannel(wall.color) < greenChannel(wall.color) * 1.7,
      '外墙灰泥应保持低饱和赭粉而不是纯砖红');
    assert.ok(redChannel(recess.color) < redChannel(wall.color), '深拱内的墙应比外墙灰泥更深、更偏陶土色');
    assert.equal(recess.userData.pbrSurface, 'masonry', '拱内砖砌浅拱墙应保留独立砌体材质');
    assert.equal(exposed.userData.pbrSurface, 'masonry', '墙脚露出的旧砌体应另用砌体材质');
    assert.equal(tile.userData.pbrSurface, 'glazedCeramic', '塔身锥顶下应有蓝绿釉砖带');
  });
});
