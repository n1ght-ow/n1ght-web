import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'burj-khalifa:';

type Box = { min: THREE.Vector3; max: THREE.Vector3; center: THREE.Vector3 };

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('burj-khalifa');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `missing burj-khalifa:${suffix}`);
  return object;
}

function attribute(mesh: THREE.Mesh): THREE.BufferAttribute {
  return mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
}

/** All of the batched envelope panels and fins are axis-aligned boxes rotated
 * around Y, so their 24-vertex blocks retain their vertical extents. */
function boxes(mesh: THREE.Mesh): Box[] {
  const p = attribute(mesh);
  assert.equal(p.count % 24, 0, `${mesh.name} is not a pure box batch`);
  const result: Box[] = [];
  for (let start = 0; start < p.count; start += 24) {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = start; i < start + 24; i++) {
      min.x = Math.min(min.x, p.getX(i));
      min.y = Math.min(min.y, p.getY(i));
      min.z = Math.min(min.z, p.getZ(i));
      max.x = Math.max(max.x, p.getX(i));
      max.y = Math.max(max.y, p.getY(i));
      max.z = Math.max(max.z, p.getZ(i));
    }
    result.push({ min, max, center: min.clone().add(max).multiplyScalar(.5) });
  }
  return result;
}

function mergeLevels(values: number[], tolerance: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const value of sorted) {
    const last = groups[groups.length - 1];
    if (last && value - last[last.length - 1] <= tolerance) last.push(value);
    else groups.push([value]);
  }
  return groups.map((group) => group.reduce((sum, value) => sum + value, 0) / group.length);
}

/** Band limits are derived from the bright sill/head trims, not copied from the
 * builder constants: seven two-level plant bands are cut by stainless borders. */
function bandIntervals(model: BuiltArchitecture): [number, number][] {
  const levels: number[] = [];
  for (let cluster = 0; cluster < 9; cluster++) {
    const trim = model.root.getObjectByName(PREFIX + `c03-terraces-${cluster * 3 + 1}-plant-band-stainless-trims`);
    if (!(trim instanceof THREE.Mesh)) continue;
    for (const box of boxes(trim)) levels.push(box.center.y);
  }
  const boundaries = mergeLevels(levels, .01);
  assert.equal(boundaries.length, 14, 'seven plant bands need two trim lines each');
  const result: [number, number][] = [];
  for (let i = 0; i < boundaries.length; i += 2) result.push([boundaries[i], boundaries[i + 1]]);
  return result;
}

function clusterAt(model: BuiltArchitecture, y: number): number {
  for (let cluster = 0; cluster < 9; cluster++) {
    const backing = new THREE.Box3().setFromObject(part(model, `c03-terraces-${cluster * 3 + 1}-backing`));
    if (y >= backing.min.y && y <= backing.max.y) return cluster;
  }
  throw new Error(`no envelope cluster at y=${y}`);
}

function maxRadius(mesh: THREE.Mesh, low: number, high: number): number {
  const p = attribute(mesh);
  let maximum = 0;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < low || y > high) continue;
    maximum = Math.max(maximum, Math.hypot(p.getX(i), p.getZ(i)));
  }
  return maximum;
}

function luminance(color: THREE.Color): number {
  return color.r * .2126 + color.g * .7152 + color.b * .0722;
}

test('哈利法塔保持 828 m 总高与 100 m 模数的落地关系', () => {
  withModel((model) => {
    const range = new THREE.Box3().setFromObject(model.root);
    assert.ok(Math.abs(range.max.y - 8.28) < .01, `tower tip is ${range.max.y * 100} m`);
    assert.ok(Math.abs(range.min.y) < .001, 'the display ground starts at zero');
    const cap = new THREE.Box3().setFromObject(part(model, 'c09-top-service-cap-and-light'));
    assert.ok(Math.abs(cap.max.y - range.max.y) < .001, 'the service cap is the extreme tip');
  });
});

test('平面是互成 120° 的三叶圆端 Y 形，而不是圆形或方形塔', () => {
  withModel((model) => {
    const backing = part(model, 'c03-terraces-1-backing');
    const p = attribute(backing);
    const bottom = new THREE.Box3().setFromObject(backing).min.y;
    const histogram = new Array<number>(72).fill(0);
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getY(i) - bottom) > 1e-4) continue;
      const x = p.getX(i);
      const z = p.getZ(i);
      const angle = ((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
      const bin = Math.floor(angle * 72) % 72;
      histogram[bin] = Math.max(histogram[bin], Math.hypot(x, z));
    }
    const peak = Math.max(...histogram);
    // A wing nose can fall between two 5° samples; bridge those one-bin gaps
    // before counting the three lobes.
    const filled = histogram.map((radius, i) =>
      radius > 0 ? radius : Math.max(histogram[(i + 71) % 72], histogram[(i + 1) % 72]));
    const above = filled.map((radius) => radius > peak * .82);
    const starts = above.map((isPeak, i) => isPeak && !above[(i + 71) % 72]);
    assert.equal(starts.filter(Boolean).length, 3, 'three round-ended wings around the core');
    const centers = above.flatMap((isPeak, i) => {
      if (!isPeak || above[(i + 71) % 72]) return [];
      let sum = 0;
      let count = 0;
      for (let k = i; above[k % 72] && count < 72; k++) { sum += k; count++; }
      return [(sum / count) * 5];
    }).sort((a, b) => a - b);
    assert.equal(centers.length, 3);
    for (let i = 0; i < 3; i++) {
      const gap = (centers[(i + 1) % 3] - centers[i] + 360) % 360;
      assert.ok(Math.abs(gap - 120) < 10, `wing axes are ${gap.toFixed(1)}° apart`);
    }
    const nonzero = histogram.filter((radius) => radius > 0);
    assert.ok(Math.min(...nonzero) < peak * .55, 'deep re-entrant valleys between the wings');
  });
});

test('26 级退台每一级都在某个方向收进，而不是简单锥形切片', () => {
  withModel((model) => {
    const fascia = part(model, 'c03-setback-terrace-brushed-edge-fascias');
    const p = attribute(fascia);
    const ys = Array.from({ length: p.count }, (_, i) => p.getY(i));
    const levels = mergeLevels(ys, .001);
    assert.equal(levels.length, 52, '26 slabs with a top and a bottom');
    const slabs = [];
    for (let i = 0; i < levels.length; i += 2) {
      const low = levels[i];
      const high = levels[i + 1];
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let v = 0; v < p.count; v++) {
        if (p.getY(v) < low - .0002 || p.getY(v) > high + .0002) continue;
        minX = Math.min(minX, p.getX(v)); maxX = Math.max(maxX, p.getX(v));
        minZ = Math.min(minZ, p.getZ(v)); maxZ = Math.max(maxZ, p.getZ(v));
      }
      slabs.push({ width: maxX - minX, depth: maxZ - minZ });
    }
    assert.equal(slabs.length, 26);
    let shrunk = 0;
    for (let i = 1; i < slabs.length; i++) {
      assert.ok(
        slabs[i].width < slabs[i - 1].width - .0005 || slabs[i].depth < slabs[i - 1].depth - .0005,
        `slab ${i} must cut in at least one direction`,
      );
      shrunk++;
    }
    assert.equal(shrunk, 25);
    assert.ok(slabs[25].width * slabs[25].depth < .05 * slabs[0].width * slabs[0].depth);
  });
});

test('七组双层高设备带的高度约为普通楼层窗间板的六倍以上', () => {
  withModel((model) => {
    const bands = bandIntervals(model);
    assert.equal(bands.length, 7);
    const heights = bands.map(([low, high]) => high - low);
    assert.ok(heights.every((height) => height > .06 && height < .095), 'two-storey bands, 6–9.5 m high');
    const ribbons = boxes(part(model, 'c03-terraces-4-spandrels'))
      .map((box) => box.max.y - box.min.y)
      .sort((a, b) => a - b);
    const median = ribbons[Math.floor(ribbons.length / 2)];
    assert.ok(median * 6 < heights.reduce((sum, value) => sum + value, 0) / 7);
  });
});

test('银色竖鳍在每一组设备带的上下沿断开，设备带是连续的金属横带', () => {
  withModel((model) => {
    const bands = bandIntervals(model);
    for (let cluster = 0; cluster < 9; cluster++) {
      const fins = boxes(part(model, `c03-terraces-${cluster * 3 + 1}-vertical-fins`));
      for (const [low, high] of bands) {
        for (const fin of fins) {
          const overlap = Math.min(fin.max.y, high - .002) - Math.max(fin.min.y, low + .002);
          assert.ok(overlap <= 0, `fin crosses plant band ${low.toFixed(3)}–${high.toFixed(3)}`);
        }
      }
    }
    for (const [low, high] of bands) {
      const fins = [];
      for (let cluster = 0; cluster < 9; cluster++) {
        fins.push(...boxes(part(model, `c03-terraces-${cluster * 3 + 1}-vertical-fins`)));
      }
      assert.ok(fins.some((fin) => Math.abs(fin.max.y - low) < .001), 'fin ends at the lower trim');
      assert.ok(fins.some((fin) => Math.abs(fin.min.y - high) < .001), 'fin resumes at the upper trim');
    }
  });
});

test('设备带外挑到竖鳍之外，亮度压顶与窗台收边勾出带子的厚度', () => {
  withModel((model) => {
    for (const [low, high] of bandIntervals(model)) {
      const cluster = clusterAt(model, (low + high) / 2);
      const id = `c03-terraces-${cluster * 3 + 1}`;
      const band = Math.max(
        maxRadius(part(model, id + '-louvred-plant-bands'), low - .003, high + .003),
        maxRadius(part(model, id + '-plant-band-stainless-trims'), low - .003, high + .003),
      );
      const glass = Math.max(
        maxRadius(part(model, id + '-vision-0'), low - .003, high + .003),
        maxRadius(part(model, id + '-vision-1'), low - .003, high + .003),
      );
      const fins = maxRadius(part(model, id + '-vertical-fins'), low - .03, high + .03);
      assert.ok(band > glass + .002, 'plant band stands proud of the glass');
      assert.ok(band > fins + .0015, 'plant band overhangs the mullions');
    }
  });
});

test('设备带是暖褐灰金属带，而不是接近黑色的接缝阴影', () => {
  withModel((model) => {
    const band = part(model, 'c03-terraces-1-louvred-plant-bands').material as THREE.MeshStandardMaterial;
    const joint = part(model, 'c08-spire-cladding-joint-bands').material as THREE.MeshStandardMaterial;
    assert.notEqual(band, joint, 'the band and the deep joint use separate finishes');
    assert.ok(band.color.r > band.color.g && band.color.g > band.color.b, 'warm bronze-grey, not blue-black');
    assert.ok(luminance(band.color) > luminance(joint.color) * 1.35);
    assert.ok(band.roughness > .3 && band.roughness < .65);
    assert.ok(band.metalness > .3 && band.metalness < .65);
    const trim = part(model, 'c03-terraces-1-plant-band-stainless-trims').material as THREE.MeshStandardMaterial;
    assert.ok(trim.metalness > .6 && luminance(trim.color) > luminance(band.color));
  });
});

test('塔尖是约 2.1 m 钢桅杆的包壳，直径不到最后一级玻璃翼宽度的四成', () => {
  withModel((model) => {
    const spire = part(model, 'c08-installed-pinnacle-and-collars');
    const p = attribute(spire);
    let baseRadius = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 7.34) baseRadius = Math.max(baseRadius, Math.hypot(p.getX(i), p.getZ(i)));
    }
    assert.ok(baseRadius * 2 > .021 && baseRadius * 2 < .029, `mast diameter ${(baseRadius * 200).toFixed(2)} m`);
    const topBacking = part(model, 'c03-terraces-25-backing');
    const q = attribute(topBacking);
    let minX = Infinity, maxX = -Infinity;
    for (let i = 0; i < q.count; i++) {
      if (Math.abs(q.getY(i) - 7.339) > .0002) continue;
      minX = Math.min(minX, q.getX(i));
      maxX = Math.max(maxX, q.getX(i));
    }
    assert.ok((maxX - minX) / (baseRadius * 2) > 2.2, 'the crown steps down sharply to the needle');
  });
});

test('塔尖五段伸缩鼓筒每段 12 根竖肋，并在四道深色接环处分节', () => {
  withModel((model) => {
    const ribs = boxes(part(model, 'c08-spire-twelve-ribbed-drums'));
    assert.equal(ribs.length, 60);
    const centers = mergeLevels(ribs.map((box) => box.center.y), .05);
    assert.equal(centers.length, 5, 'five telescoping drum stages');
    const radii = centers.map(() => 0);
    const counts = centers.map(() => 0);
    for (const rib of ribs) {
      const stage = centers.reduce((best, center, i) =>
        Math.abs(center - rib.center.y) < Math.abs(centers[best] - rib.center.y) ? i : best, 0);
      radii[stage] += Math.hypot(rib.center.x, rib.center.z);
      counts[stage]++;
    }
    assert.deepEqual(counts, [12, 12, 12, 12, 12]);
    const means = radii.map((sum, i) => sum / counts[i]);
    for (let i = 1; i < means.length; i++) assert.ok(means[i] < means[i - 1], 'each drum narrows');
    const joints = mergeLevels(
      Array.from({ length: attribute(part(model, 'c08-spire-cladding-joint-bands')).count }, (_, i) =>
        attribute(part(model, 'c08-spire-cladding-joint-bands')).getY(i)),
      .02,
    );
    assert.equal(joints.length, 4, 'four dark cladding joint bands');
  });
});

test('塔尖航空灯是红色夜光，在夜间模式显著增亮', () => {
  withModel((model) => {
    const light = part(model, 'c09-top-service-cap-and-light');
    const material = light.material as THREE.MeshStandardMaterial;
    assert.ok(material.color.r > material.color.g * 1.3 && material.color.r > material.color.b * 1.3);
    assert.ok(new THREE.Box3().setFromObject(light).max.y > 8.27);
    model.applyNightGlow(0);
    assert.ok(Math.abs(material.emissiveIntensity - .1) < .001);
    model.applyNightGlow(1);
    assert.ok(material.emissiveIntensity > .9);
    assert.ok(material.emissive.r > material.emissive.g, 'red aviation glow');
    model.applyNightGlow(.5);
    assert.ok(material.emissiveIntensity > .5 && material.emissiveIntensity < .8);
  });
});

test('第 148 层观景环位于 555 m，是与幕墙同系的窄玻璃边带', () => {
  withModel((model) => {
    const deck = part(model, 'c09-level-148-observation-edge');
    const range = new THREE.Box3().setFromObject(deck);
    const middle = (range.min.y + range.max.y) / 2;
    assert.ok(middle > 5.54 && middle < 5.58, `observation belt at ${middle * 100} m`);
    assert.ok(range.max.y - range.min.y < .02, 'thin observation edge, not a full storey');
    assert.ok(range.max.x - range.min.x > .12, 'wraps the tier');
    assert.equal(deck.material, part(model, 'c03-terraces-19-vision-0').material, 'uses the tower glass');
  });
});

test('三个入口各自位于三翼之间，互成 120°，每个入口有 7 个深门洞分格', () => {
  withModel((model) => {
    const doors = boxes(part(model, 'c07-entry-deep-glass'));
    assert.equal(doors.length, 21);
    const angles = doors
      .map((door) => ((Math.atan2(door.center.x, door.center.z) + Math.PI * 2) % (Math.PI * 2)))
      .sort((a, b) => a - b);
    const gaps = angles.map((angle, i) => (i + 1 < angles.length ? angles[i + 1] - angle : angles[0] + Math.PI * 2 - angle));
    const cuts = gaps.flatMap((gap, i) => (gap > .7 ? [i] : []));
    assert.equal(cuts.length, 3, 'three separate entrance groups');
    const groups: number[][] = [[], [], []];
    const start = (cuts[0] + 1) % 21;
    for (let i = 0; i < 21; i++) groups[Math.floor(i / 7)].push(angles[(start + i) % 21]);
    assert.deepEqual(groups.map((group) => group.length), [7, 7, 7]);
    const centers = groups.map((group) => {
      const sx = group.reduce((sum, a) => sum + Math.cos(a), 0);
      const sz = group.reduce((sum, a) => sum + Math.sin(a), 0);
      return (Math.atan2(sz, sx) + Math.PI * 2) % (Math.PI * 2);
    }).sort((a, b) => a - b);
    for (let i = 0; i < 3; i++) {
      const gap = (centers[(i + 1) % 3] - centers[i] + Math.PI * 2) % (Math.PI * 2);
      assert.ok(Math.abs(gap - Math.PI * 2 / 3) < .06, 'entrances sit between the wings');
    }
  });
});

test('双色冷灰蓝玻璃配拉丝不锈钢竖鳍：鳍条更亮、更粗糙且带金属感', () => {
  withModel((model) => {
    const g0 = part(model, 'c03-terraces-1-vision-0').material as THREE.MeshStandardMaterial;
    const g1 = part(model, 'c03-terraces-1-vision-1').material as THREE.MeshStandardMaterial;
    assert.notEqual(g0, g1, 'two adjacent glass tones break up the curtain wall');
    for (const glass of [g0, g1]) {
      assert.ok(glass.color.b > glass.color.g && glass.color.g > glass.color.r, 'cool glazing');
      assert.ok(glass.roughness < .2);
    }
    const fin = part(model, 'c03-terraces-1-vertical-fins').material as THREE.MeshStandardMaterial;
    const tip = part(model, 'c03-terraces-1-fin-tip-caps').material;
    assert.equal(fin, tip, 'the bright caps share the fin alloy');
    assert.ok(fin.metalness > .6 && fin.roughness < .4);
    assert.ok(luminance(fin.color) > luminance(g0.color) * 1.5, 'silver fins read against darker glass');
  });
});

test('混凝土塔身之上（约 156 层以上）改用实心金属窗间板包覆，不再有玻璃幕墙', () => {
  withModel((model) => {
    const vision = [];
    for (let cluster = 0; cluster < 9; cluster++) {
      const id = `c03-terraces-${cluster * 3 + 1}`;
      if (model.root.getObjectByName(PREFIX + id + '-vision-0')) vision.push(part(model, id + '-vision-0'));
    }
    const highest = Math.max(...vision.map((mesh) => new THREE.Box3().setFromObject(mesh).max.y));
    assert.ok(highest > 5.99 && highest < 6.03, `glass ends at ${highest * 100} m`);
    assert.equal(model.root.getObjectByName(PREFIX + 'c03-terraces-22-vision-0'), undefined);
    assert.equal(model.root.getObjectByName(PREFIX + 'c03-terraces-25-vision-0'), undefined);
    const steel = part(model, 'c03-terraces-22-spandrels');
    assert.ok(new THREE.Box3().setFromObject(steel).min.y > 6.01);
  });
});

test('最后一级玻璃翼顶部以不锈钢压顶和短栏柱收头，不是裸露的楼板', () => {
  withModel((model) => {
    const edge = part(model, 'c03-terraces-25-terrace-edges');
    const range = new THREE.Box3().setFromObject(edge);
    assert.ok(range.min.y > 7.33 && range.min.y < 7.34);
    assert.ok(range.max.y > 7.345 && range.max.y < 7.36);
    assert.equal(edge.material, part(model, 'c03-terraces-1-vertical-fins').material);
    const bars = boxes(edge);
    assert.ok(bars.length > 80);
    const posts = bars.filter((bar) => Math.abs(bar.max.y - bar.min.y - .01) < .002);
    assert.ok(posts.length > 10, 'short parapet posts rise above the coping');
  });
});

test('三翼裙房在 27 m 以下是三级逐层收进的台地', () => {
  withModel((model) => {
    const fins = boxes(part(model, 'c07-direct-podium-vertical-fins'));
    const floors = mergeLevels(fins.map((fin) => fin.min.y), .01);
    assert.equal(floors.length, 3, 'three stepped podium tiers');
    const extents = floors.map((floor) => {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const fin of fins) {
        if (Math.abs(fin.min.y - floor) > .01) continue;
        minX = Math.min(minX, fin.min.x); maxX = Math.max(maxX, fin.max.x);
        minZ = Math.min(minZ, fin.min.z); maxZ = Math.max(maxZ, fin.max.z);
      }
      return { width: maxX - minX, depth: maxZ - minZ };
    });
    for (let i = 1; i < extents.length; i++) {
      assert.ok(extents[i].width < extents[i - 1].width || extents[i].depth < extents[i - 1].depth);
    }
    const podium = new THREE.Box3().setFromObject(part(model, 'c07-direct-podium-backing'));
    assert.ok(podium.max.y > .26 && podium.max.y < .29, 'podium tops out near 27 m');
  });
});

test('普通楼层的窗间板水平分缝按 3.2m 层高中距排列', () => {
  withModel((model) => {
    const gaps: number[] = [];
    for (const cluster of [1, 4, 7, 10, 13, 16, 19]) {
      const centers = mergeLevels(
        boxes(part(model, `c03-terraces-${cluster}-spandrels`)).map((box) => box.center.y),
        .0004,
      );
      for (let i = 1; i < centers.length; i++) gaps.push(centers[i] - centers[i - 1]);
    }
    gaps.sort((a, b) => a - b);
    const median = gaps[Math.floor(gaps.length / 2)];
    assert.ok(Math.abs(median - .032) < .0005, `普通段层距中位 ${median * 100}m`);
    assert.ok(
      gaps.filter((gap) => Math.abs(gap - .032) < .0005).length > gaps.length * .85,
      '普通段各 tier 内按 3.2m 模数的水平分缝数',
    );
  });
});
