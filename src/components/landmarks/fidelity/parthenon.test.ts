import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function load() {
  const model = buildArchitectureModel('parthenon');
  model.root.updateMatrixWorld(true);
  return model;
}

function allMeshes(model: Built) {
  const list: THREE.Mesh[] = [];
  model.root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) list.push(object as THREE.Mesh);
  });
  return list;
}

function meshNamed(model: Built, name: string) {
  const object = model.root.getObjectByName(name);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${name}`);
  return object;
}

function boundsOf(object: THREE.Object3D) {
  return new THREE.Box3().setFromObject(object);
}

function triangles(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

// World units per metre, taken from the documented top stylobate course width.
function scaleOf(model: Built) {
  const b = boundsOf(meshNamed(model, 'parthenon:c01-crepidoma-course-3'));
  const aspect = (b.max.z - b.min.z) / (b.max.x - b.min.x);
  assert.ok(Math.abs(aspect - 69.52 / 30.88) < 0.01, 'stylobate must keep 30.88 x 69.52 m aspect');
  return (b.max.x - b.min.x) / 30.88;
}

type Ring = {
  y: number;
  cx: number;
  cz: number;
  points: { angle: number; radius: number }[];
};

function ringsOf(mesh: THREE.Mesh): Ring[] {
  const positions = mesh.geometry.getAttribute('position');
  const world = new THREE.Vector3();
  const rows = new Map<string, { y: number; xs: number[]; zs: number[] }>();
  for (let i = 0; i < positions.count; i++) {
    world.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
    const key = world.y.toFixed(4);
    const row = rows.get(key) ?? { y: world.y, xs: [], zs: [] };
    row.xs.push(world.x);
    row.zs.push(world.z);
    rows.set(key, row);
  }
  return [...rows.values()].map((row) => {
    const cx = row.xs.reduce((a, b) => a + b, 0) / row.xs.length;
    const cz = row.zs.reduce((a, b) => a + b, 0) / row.zs.length;
    return {
      y: row.y,
      cx,
      cz,
      points: row.xs.map((x, i) => ({
        angle: Math.atan2(row.zs[i] - cz, x - cx),
        radius: Math.hypot(x - cx, row.zs[i] - cz),
      })),
    };
  }).sort((a, b) => a.y - b.y);
}

function ringNear(rings: Ring[], t: number) {
  const bottom = rings[0].y;
  const height = rings[rings.length - 1].y - bottom;
  return rings.reduce((best, ring) => (
    Math.abs((ring.y - bottom) / height - t) < Math.abs((best.y - bottom) / height - t) ? ring : best
  ));
}

function mean(values: number[]) {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function luminance(color: THREE.Color) {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

test('外柱保持 8×17 共 46 个轴位，四角共用且角间收窄', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const shafts = allMeshes(model).filter((mesh) =>
      /^parthenon:c02-(east|west|north|south-from-east)-\d+-shaft$/.test(mesh.name));
    assert.equal(shafts.length, 46);
    const centers = shafts.map((mesh) => {
      const ring = ringsOf(mesh)[0];
      return { x: ring.cx / scale, z: ring.cz / scale };
    });
    const xs = [...new Set(centers.map((c) => c.x.toFixed(1)))].map(Number).sort((a, b) => a - b);
    const zs = [...new Set(centers.map((c) => c.z.toFixed(1)))].map(Number).sort((a, b) => a - b);
    assert.equal(xs.length, 8, '8 columns across each short end');
    assert.equal(zs.length, 17, '17 columns along each long flank');
    assert.equal(new Set(centers.map((c) => `${c.x.toFixed(1)}/${c.z.toFixed(1)}`)).size, 46);
    const xEnd = (xs[7] - xs[0]) / 2;
    const zEnd = (zs[16] - zs[0]) / 2;
    for (const c of centers) {
      assert.ok(Math.abs(Math.abs(c.x) - xEnd) < 0.15 || Math.abs(Math.abs(c.z) - zEnd) < 0.15,
        'every axis belongs to the outer perimeter');
    }
    const xGaps = xs.slice(1).map((x, i) => x - xs[i]);
    const zGaps = zs.slice(1).map((z, i) => z - zs[i]);
    const interiorX = xGaps.slice(1, -1);
    const interiorZ = zGaps.slice(1, -1);
    assert.ok(xGaps[0] < mean(interiorX) * 0.93, 'corner intercolumniation is contracted across the end');
    assert.ok(zGaps[0] < mean(interiorZ) * 0.93, 'corner intercolumniation is contracted along the flank');
    assert.ok(xGaps[6] < mean(interiorX) * 0.93);
    assert.ok(zGaps[15] < mean(interiorZ) * 0.93);
    assert.ok(Math.max(...interiorX) - Math.min(...interiorX) < 0.2);
    assert.ok(Math.max(...interiorZ) - Math.min(...interiorZ) < 0.2);
  } finally {
    model.dispose();
  }
});

test('外柱柱身每圈保持 20 道凹槽', () => {
  const model = load();
  try {
    const shaft = meshNamed(model, 'parthenon:c02-east-2-shaft');
    const rings = ringsOf(shaft);
    for (const t of [0.02, 0.55]) {
      const ring = ringNear(rings, t);
      const points = [...ring.points].sort((a, b) => a.angle - b.angle);
      const radii = points.map((point) => point.radius);
      let peaks = 0;
      for (let i = 0; i < radii.length; i++) {
        const previous = radii[(i - 1 + radii.length) % radii.length];
        const next = radii[(i + 1) % radii.length];
        if (radii[i] > previous && radii[i] >= next) peaks++;
      }
      assert.equal(peaks, 20, `20 flute ridges at t=${t}`);
      const depth = (Math.max(...radii) - Math.min(...radii)) / mean(radii);
      assert.ok(depth > 0.05, 'the flutes are cut grooves, not a smooth drum');
    }
  } finally {
    model.dispose();
  }
});

test('柱身收分并带 entasis 微鼓，不按直线锥形处理', () => {
  const model = load();
  try {
    const shaft = meshNamed(model, 'parthenon:c02-east-2-shaft');
    const rings = ringsOf(shaft);
    const radiusAt = (t: number) => mean(ringNear(rings, t).points.map((point) => point.radius));
    const lower = radiusAt(0.27);
    const middle = radiusAt(0.55);
    const upper = radiusAt(0.82);
    assert.ok(lower > middle && middle > upper, 'shaft tapers from bottom to top');
    assert.ok(lower / upper > 1.12, 'upper shaft is about a fifth narrower than the lower shaft');
    assert.ok(middle > (lower + upper) / 2 + 0.0008,
      'middle ring still bulges beyond the straight taper (entasis)');
  } finally {
    model.dispose();
  }
});

test('四根角柱的直径比普通外柱略粗约 5 厘米', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const corner = meshNamed(model, 'parthenon:c02-east-1-shaft');
    const regular = meshNamed(model, 'parthenon:c02-east-2-shaft');
    const cornerRing = ringsOf(corner)[0];
    const regularRing = ringsOf(regular)[0];
    const cornerMax = Math.max(...cornerRing.points.map((p) => p.radius));
    const regularMax = Math.max(...regularRing.points.map((p) => p.radius));
    const ratio = cornerMax / regularMax;
    assert.ok(ratio > 1.015 && ratio < 1.045, `corner diameter ratio ${ratio}`);
    const diameterDifference = 2 * (cornerMax - regularMax) / scale;
    assert.ok(diameterDifference > 0.02 && diameterDifference < 0.08,
      `corner column is about 4.5 cm wider (${diameterDifference.toFixed(3)} m)`);
  } finally {
    model.dispose();
  }
});

test('外柱向神庙中心微倾，柱顶相对柱脚内移数厘米', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    for (const name of ['parthenon:c02-east-2-shaft', 'parthenon:c02-south-from-east-2-shaft']) {
      const rings = ringsOf(meshNamed(model, name));
      const bottom = rings[0];
      const top = rings[rings.length - 1];
      assert.ok(Math.abs((bottom.y - top.y) / scale) > 8, 'measure a full-height shaft');
      const leanZ = (top.cz - bottom.cz) / scale;
      assert.ok(Math.abs(leanZ) > 0.035 && Math.abs(leanZ) < 0.09,
        `${name} leans ${leanZ.toFixed(3)} m inward at the top`);
      const leanX = (top.cx - bottom.cx) / scale;
      assert.ok(Math.abs(leanX) > 0.035 && Math.abs(leanX) < 0.09);
    }
  } finally {
    model.dispose();
  }
});

test('三级台阶的顶级台面为 30.88×69.52 m，两级下阶逐级外扩', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const courses = [1, 2, 3].map((n) => boundsOf(meshNamed(model, `parthenon:c01-crepidoma-course-${n}`)));
    const dims = courses.map((b) => ({ width: (b.max.x - b.min.x) / scale, length: (b.max.z - b.min.z) / scale }));
    assert.ok(Math.abs(dims[2].width - 30.88) < 0.05);
    assert.ok(Math.abs(dims[2].length - 69.52) < 0.1);
    assert.ok(dims[0].width > dims[1].width && dims[1].width > dims[2].width);
    assert.ok(dims[0].length > dims[1].length && dims[1].length > dims[2].length);
    assert.ok(Math.abs((dims[1].width - dims[2].width) - 1.22) < 0.05, 'about 0.61 m tread each side');
    assert.ok(Math.abs((dims[0].width - dims[1].width) - 1.22) < 0.05);
    assert.ok(Math.abs((dims[1].length - dims[2].length) - 1.22) < 0.05);
    const tops = courses.map((b) => b.max.y / scale);
    assert.ok(tops[0] < tops[1] && tops[1] < tops[2]);
    assert.ok(Math.abs((tops[2] - tops[1]) - 0.43) < 0.04, 'about 0.43 m riser per step');
    assert.ok(Math.abs((tops[1] - tops[0]) - 0.43) < 0.04);
  } finally {
    model.dispose();
  }
});

test('南侧柱列保留两段全高柱，中段五根低残柱上方檐部缺失', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const south = allMeshes(model)
      .filter((mesh) => /^parthenon:c02-south-from-east-\d+-shaft$/.test(mesh.name))
      .map((mesh) => {
        const b = boundsOf(mesh);
        return { z: (b.min.z + b.max.z) / 2 / scale, height: (b.max.y - b.min.y) / scale };
      })
      .sort((a, b) => a.z - b.z);
    assert.equal(south.length, 15);
    assert.equal(south.filter((c) => c.height > 8.5).length, 10, 'ten full-height flank shafts remain');
    const lowIndices = south.map((c, i) => (c.height < 7 ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(lowIndices, [4, 5, 6, 7, 8], 'five damaged shafts form the central breach');
    const east = boundsOf(meshNamed(model, 'parthenon:c06-south-east-architrave'));
    const west = boundsOf(meshNamed(model, 'parthenon:c06-south-west-architrave'));
    const gapStart = east.max.z / scale;
    const gapEnd = west.min.z / scale;
    assert.ok(gapEnd - gapStart > 20 && gapEnd - gapStart < 35, 'entablature break spans the central bays');
    for (const i of lowIndices) {
      assert.ok(south[i].z > gapStart && south[i].z < gapEnd,
        'the low shafts stand inside the entablature gap');
    }
    assert.ok(south[3].height > 8.5 && south[9].height > 8.5,
      'full-height shafts frame the breach');
  } finally {
    model.dispose();
  }
});

test('南侧从东数第五柱的下鼓石是单独补配的浅色新石', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const drums = allMeshes(model).filter((mesh) => mesh.name.startsWith('parthenon:c11-'));
    assert.equal(drums.length, 1, 'only the documented fifth-from-east drum is a replacement');
    const drum = meshNamed(model, 'parthenon:c11-south-from-east-5-lower-drum');
    const shaft = meshNamed(model, 'parthenon:c02-south-from-east-5-shaft');
    const drumMaterial = drum.material as THREE.MeshStandardMaterial;
    const shaftMaterial = shaft.material as THREE.MeshStandardMaterial;
    assert.ok(luminance(drumMaterial.color) > luminance(shaftMaterial.color) + 0.02,
      'new marble is visibly paler than the ancient drums');
    assert.ok(drumMaterial.roughness < shaftMaterial.roughness);
    const drumBox = boundsOf(drum);
    const shaftBox = boundsOf(shaft);
    const drumHeight = (drumBox.max.y - drumBox.min.y) / scale;
    assert.ok(drumHeight > 0.7 && drumHeight < 1.1, 'replacement is one column drum, not a whole shaft');
    assert.ok(Math.abs(drumBox.max.y - shaftBox.min.y) < 0.05, 'the new drum supports the remaining shaft');
  } finally {
    model.dispose();
  }
});

test('2026 年西山花两块新补立石位于中线以南，北半仍为古石', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const repair = (meshNamed(model, 'parthenon:c08-west-tympanum-8').material as THREE.MeshStandardMaterial).color.getHex();
    const ancient = (meshNamed(model, 'parthenon:c08-west-tympanum-6').material as THREE.MeshStandardMaterial).color.getHex();
    assert.notEqual(repair, ancient);
    const southHalf = [7, 8].map((n) => meshNamed(model, `parthenon:c08-west-tympanum-${n}`));
    for (const mesh of southHalf) {
      assert.equal((mesh.material as THREE.MeshStandardMaterial).color.getHex(), repair);
      const b = boundsOf(mesh);
      assert.ok(b.min.x / scale > 0.5, 'entire restored block lies south of the centreline');
    }
    const northHalf = [1, 2, 3, 4, 5, 6].map((n) => meshNamed(model, `parthenon:c08-west-tympanum-${n}`));
    for (const mesh of northHalf) {
      assert.equal((mesh.material as THREE.MeshStandardMaterial).color.getHex(), ancient);
    }
    const allRepairs = allMeshes(model).filter((mesh) =>
      /^parthenon:c08-west-tympanum-\d+$/.test(mesh.name) &&
      (mesh.material as THREE.MeshStandardMaterial).color.getHex() === repair);
    assert.equal(allRepairs.length, 2, 'exactly two new orthostates were installed in 2026');
    const backingBase = boundsOf(meshNamed(model, 'parthenon:c08-west-tympanum-backing')).min.y;
    for (const mesh of southHalf) {
      assert.ok(boundsOf(mesh).max.y > backingBase + 1.5 * scale, 'new orthostates reach the raking cornice');
    }
  } finally {
    model.dispose();
  }
});

test('西山花含古石残片的补配立石保留了古石与新材料的分界', () => {
  const model = load();
  try {
    const insert = meshNamed(model, 'parthenon:c12-west-tympanum-7-ancient-fragments');
    const block = meshNamed(model, 'parthenon:c08-west-tympanum-7');
    const insertColor = (insert.material as THREE.MeshStandardMaterial).color.getHex();
    const blockColor = (block.material as THREE.MeshStandardMaterial).color.getHex();
    assert.notEqual(insertColor, blockColor, 'ancient fragment must read as old marble against new stone');
    assert.equal(insertColor, (meshNamed(model, 'parthenon:c08-west-tympanum-6').material as THREE.MeshStandardMaterial).color.getHex());
    const ib = boundsOf(insert);
    const bb = boundsOf(block);
    assert.ok(ib.min.x >= bb.min.x - 0.02 && ib.max.x <= bb.max.x + 0.02);
    assert.ok(ib.min.y >= bb.min.y - 0.02 && ib.max.y <= bb.max.y + 0.02);
    assert.ok(ib.max.z > bb.max.z, 'fragment is bedded proud of the new orthostate face');
    const insertCount = allMeshes(model).filter((mesh) => mesh.name.includes('ancient-fragments')).length;
    assert.equal(insertCount, 1);
  } finally {
    model.dispose();
  }
});

test('2026 修复后西山花背墙闭合，山花内部不再透空', () => {
  const model = load();
  try {
    const backing = meshNamed(model, 'parthenon:c08-west-tympanum-backing');
    const backingBox = boundsOf(backing);
    const scale = scaleOf(model);
    const base = boundsOf(meshNamed(model, 'parthenon:c08-west-tympanum-7')).min.y;
    const half = (backingBox.max.x - backingBox.min.x) / 2 / scale;
    const pedimentHeight = 3.4;
    const raycaster = new THREE.Raycaster();
    for (const f of [-0.8, -0.45, 0, 0.35, 0.72]) {
      const x = f * half * scale;
      const y = base + pedimentHeight * (1 - Math.abs(f)) * 0.3 * scale;
      raycaster.set(new THREE.Vector3(x, y, backingBox.max.z + 1), new THREE.Vector3(0, 0, -1));
      const hits = raycaster.intersectObject(backing, false);
      assert.ok(hits.length > 0, `tympanum backing is closed at x=${f}`);
    }
  } finally {
    model.dispose();
  }
});

test('东山花仍保留中央通高缺口，只两侧有残存三角石', () => {
  const model = load();
  try {
    const east = meshNamed(model, 'parthenon:c08-east-fragmented-tympanum');
    const b = boundsOf(east);
    const base = b.min.y;
    const raycaster = new THREE.Raycaster();
    for (const f of [-0.9, -0.8, -0.35, 0, 0.3, 0.8, 0.9]) {
      const x = f * (b.max.x - b.min.x) / 2;
      const y = Math.abs(f) > 0.7 ? base + 0.15 * (b.max.y - base) : base + 0.5 * (b.max.y - base);
      raycaster.set(new THREE.Vector3(x, y, b.min.z - 1), new THREE.Vector3(0, 0, 1));
      const hits = raycaster.intersectObject(east, false);
      if (Math.abs(f) > 0.7) {
        assert.ok(raycaster.intersectObject(east, false).length > 0, 'corner fragments survive');
      } else {
        assert.equal(hits.length, 0, `the lost central apex stays open at x=${f}`);
      }
    }
  } finally {
    model.dispose();
  }
});

test('多立克檐部按开间交替：每开间两块间饰、三陇板数为 2×间饰+1', () => {
  const model = load();
  try {
    const expectation: Record<string, { metopes: number; triglyphs: number }> = {
      east: { metopes: 14, triglyphs: 15 },
      west: { metopes: 14, triglyphs: 15 },
      north: { metopes: 32, triglyphs: 33 },
    };
    for (const [face, count] of Object.entries(expectation)) {
      const triglyphs = triangles(meshNamed(model, `parthenon:c06-${face}-triglyphs`)) / 48;
      const metopes = triangles(meshNamed(model, `parthenon:c06-${face}-metope-cores`)) / 12;
      assert.equal(metopes, count.metopes);
      assert.equal(triglyphs, count.triglyphs);
      assert.equal(triglyphs, metopes + 1, 'one triglyph over each axis and in the middle of each bay');
    }
  } finally {
    model.dispose();
  }
});

test('额枋束带下每块三陇板配一块 regulae 和六粒 guttae', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    for (const face of ['east', 'west', 'north', 'south-east', 'south-west']) {
      const triglyphs = meshNamed(model, `parthenon:c06-${face}-triglyphs`);
      const detail = meshNamed(model, `parthenon:c06-${face}-regulae-guttae`);
      const triglyphCount = triangles(triglyphs) / 48;
      assert.equal(detail.userData.guttaePerRegula, 6);
      assert.equal(triangles(detail) / 12, triglyphCount * 7, `${face}: one regula + six guttae per triglyph`);
      const d = boundsOf(detail);
      const t = boundsOf(triglyphs);
      const a = boundsOf(meshNamed(model, `parthenon:c06-${face}-architrave`));
      assert.ok(d.max.y <= t.min.y + 0.01 * scale, 'the mouldings sit under the frieze');
      assert.ok(d.min.y > a.min.y + (a.max.y - a.min.y) * 0.55,
        'the detailing sits high on the architrave, directly below the taenia');
    }
  } finally {
    model.dispose();
  }
});

test('东西门廊各六柱；东门廊 3 根全高柱中有 2 根用新鼓石复原', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const east = allMeshes(model).filter((mesh) => /^parthenon:c03-0-porch-\d$/.test(mesh.name));
    const west = allMeshes(model).filter((mesh) => /^parthenon:c03-1-porch-\d$/.test(mesh.name));
    assert.equal(east.length, 6, 'hexastyle east porch');
    assert.equal(west.length, 6, 'hexastyle west porch');
    const heights = east.map((mesh) => (boundsOf(mesh).max.y - boundsOf(mesh).min.y) / scale).sort((a, b) => b - a);
    assert.ok(Math.abs(heights[0] - 10.08) < 0.12, 'pronaos column is 10.08 m tall');
    assert.ok(heights[2] > 8.5 && heights[3] < 7, 'exactly three east porch columns stand full height');
    const repaired = allMeshes(model).filter((mesh) => /^parthenon:c03-0-repair-\d$/.test(mesh.name));
    assert.equal(repaired.length, 2, 'two of the three full-height east porch columns reuse a new drum');
    const porchFull = meshNamed(model, 'parthenon:c03-0-porch-1');
    const outer = meshNamed(model, 'parthenon:c02-east-2-shaft');
    const outerCap = meshNamed(model, 'parthenon:c02-east-2-capital-or-break');
    const porchHeight = (boundsOf(porchFull).max.y - boundsOf(porchFull).min.y) / scale;
    const outerHeight = (boundsOf(outerCap).max.y - boundsOf(outer).min.y) / scale;
    assert.ok(Math.abs(outerHeight - 10.43) < 0.15);
    assert.ok(porchHeight < outerHeight && porchHeight > outerHeight * 0.94,
      'porch column is just a little lower than the peristyle');
  } finally {
    model.dispose();
  }
});

test('内殿东西两端各有一对 1.54 m 宽壁端柱（antae），带加宽柱帽', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    const antae = meshNamed(model, 'parthenon:c05-antae-four-piers');
    assert.equal(triangles(antae), 8 * 12, 'four bodies and four capitals batched into one mesh');
    const positions = antae.geometry.getAttribute('position');
    const world = new THREE.Vector3();
    const points: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < positions.count; i++) {
      world.fromBufferAttribute(positions, i).applyMatrix4(antae.matrixWorld);
      points.push({ x: world.x / scale, y: world.y / scale, z: world.z / scale });
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const quad = points.filter((p) => Math.sign(p.x) === sx && Math.sign(p.z) === sz);
        assert.ok(quad.length >= 48, 'each quadrant carries an anta body and its capital');
        const low = Math.min(...quad.map((p) => p.y));
        const high = Math.max(...quad.map((p) => p.y));
        assert.ok(high - low > 7.9, 'antae rise above the adjacent wall courses');
        assert.ok(sz < 0 ? Math.abs(Math.min(...quad.map((p) => p.z))) > 22.5 : Math.max(...quad.map((p) => p.z)) > 22.5,
          'antae project toward the porches');
        const body = quad.filter((p) => p.y < low + 7.75);
        const cap = quad.filter((p) => p.y > low + 7.8);
        const bodyWidth = Math.max(...body.map((p) => p.x)) - Math.min(...body.map((p) => p.x));
        const capWidth = Math.max(...cap.map((p) => p.x)) - Math.min(...cap.map((p) => p.x));
        assert.ok(Math.abs(bodyWidth - 1.54) < 0.06, 'documented 1.54 m anta width');
        assert.ok(capWidth - bodyWidth > 0.15, 'anta capital is wider than its shaft');
        assert.ok(cap.length > 0);
      }
    }
  } finally {
    model.dispose();
  }
});

test('新补大理石比古石更亮、更细腻；风化旧石最暗最粗', () => {
  const model = load();
  try {
    const repair = (meshNamed(model, 'parthenon:c11-south-from-east-5-lower-drum').material as THREE.MeshStandardMaterial);
    const ancient = (meshNamed(model, 'parthenon:c02-east-2-shaft').material as THREE.MeshStandardMaterial);
    const weathered = (meshNamed(model, 'parthenon:c06-east-metope-cores').material as THREE.MeshStandardMaterial);
    assert.ok(luminance(repair.color) > luminance(ancient.color));
    assert.ok(luminance(ancient.color) > luminance(weathered.color));
    assert.ok(repair.roughness < ancient.roughness);
    assert.ok(ancient.roughness < weathered.roughness);
  } finally {
    model.dispose();
  }
});

test('东西山花三角区底边为 28.50m，不是柱廊台基的 30.88m', () => {
  const model = load();
  try {
    const scale = scaleOf(model);
    // The base of the triangle is the row of vertices at gable level; the Box3
    // is wider because the raking geison section overhangs at both ends.
    const gableY = boundsOf(meshNamed(model, 'parthenon:c08-west-tympanum-7')).min.y;
    const gableBase = (name: string) => {
      const mesh = meshNamed(model, name);
      const positions = mesh.geometry.getAttribute('position');
      const point = new THREE.Vector3();
      let minX = Infinity;
      let maxX = -Infinity;
      let count = 0;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(point.y - gableY) < .01 * scale) {
          minX = Math.min(minX, point.x);
          maxX = Math.max(maxX, point.x);
          count++;
        }
      }
      assert.ok(count >= 16, `${name}: gable-height band has too few vertices`);
      return (maxX - minX) / scale;
    };
    const west = gableBase('parthenon:c08-west-tympanum-backing');
    const east = gableBase('parthenon:c08-east-fragmented-tympanum');
    assert.ok(Math.abs(west - 28.5) <= .05, `west pediment gable base ${west.toFixed(3)} m, expected 28.50 m`);
    assert.ok(Math.abs(east - 28.5) <= .05, `east pediment gable base ${east.toFixed(3)} m, expected 28.50 m`);
    const stylobate = boundsOf(meshNamed(model, 'parthenon:c01-crepidoma-course-3'));
    assert.ok(Math.abs((stylobate.max.x - stylobate.min.x) / scale - 30.88) < .05,
      'stylobate stays 30.88 m');
    assert.ok(Math.max(west, east) < 30.88 - 2.3,
      'pediment gable base is 28.50 m, not the 30.88 m stylobate');
  } finally {
    model.dispose();
  }
});
