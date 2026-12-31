import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Model = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'colosseum:';
const RX = 3.94;
const RZ = 78 * (3.94 / 94.5);
const UNIT = 3.94 / 94.5;
const DTHETA = (Math.PI * 2) / 80;
const T1 = 2.7 * UNIT;
const T2 = 2.5 * UNIT;
const C1 = 5.8 * UNIT;
const C2 = 4.5 * UNIT;

function mesh(model: Model, name: string) {
  const object = model.root.getObjectByName(PREFIX + name);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${PREFIX}${name}`);
  return object as THREE.Mesh;
}

function bayCentre(i: number) {
  const a = (i + 0.5) * DTHETA;
  const cx = RX * Math.cos(a);
  const cz = RZ * Math.sin(a);
  const nx = cx / (RX * RX);
  const nz = cz / (RZ * RZ);
  const length = Math.hypot(nx, nz);
  return { cx, cz, nx: nx / length, nz: nz / length };
}

function rayFromOutside(i: number, y: number) {
  const { cx, cz, nx, nz } = bayCentre(i);
  return new THREE.Raycaster(
    new THREE.Vector3(cx + nx * 2.4, y, cz + nz * 2.4),
    new THREE.Vector3(-nx, 0, -nz),
    0,
    10,
  );
}

function hitsAt(meshObject: THREE.Mesh, i: number, y: number) {
  const ray = rayFromOutside(i, y);
  return ray.intersectObject(meshObject, false);
}

test('三层外券的净高按实测 7.05 / 6.45 / 6.40 m 收在各自层高内', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);

  const storeys = [10.45, 11.65, 11.65];
  const clear = [7.05, 6.45, 6.4];
  for (let tier = 0; tier < 3; tier++) {
    const body = mesh(model, `c02-outer-tier-${tier + 1}`);
    const box = new THREE.Box3().setFromObject(body);
    const base = box.min.y;
    const storey = box.max.y - base;

    assert.equal(hitsAt(body, 60, base + storey * .12).length, 0,
      `tier ${tier + 1} opening should be open at low level`);
    assert.ok(hitsAt(body, 60, base + storey * .9).length > 0,
      `tier ${tier + 1} spandrel should close the bay above the opening`);

    let low = base + storey * .3;
    let high = base + storey * .9;
    for (let step = 0; step < 24; step++) {
      const mid = (low + high) / 2;
      if (hitsAt(body, 60, mid).length > 0) high = mid;
      else low = mid;
    }
    const openingHeight = ((low + high) / 2) - base;
    const ratio = openingHeight / storey;
    const expected = clear[tier] / storeys[tier];
    assert.ok(Math.abs(ratio - expected) < .025,
      `tier ${tier + 1} opening/storey ${ratio.toFixed(3)} should be ${expected.toFixed(3)}`);
    assert.ok(ratio < .70, `tier ${tier + 1} opening must not swallow the entablature`);
  }
});

test('外环 34 道放射墙跨过 5.80 m 外环廊，墙间仍为通透的券洞', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const radial = mesh(model, 'c08-radial-walls');
  assert.equal((radial.userData as { ambulatoryAxes: number }).ambulatoryAxes, 34);

  // Radial distance along the ray through the bay-boundary point to the
  // ellipse arcs that bound the outer ambulatory (ring1 inner face and ring2
  // outer face), using the new 2.7 m wall and 5.80 m corridor widths.
  const gapRange = (a: number) => {
    const cx = RX * Math.cos(a);
    const cz = RZ * Math.sin(a);
    const length = Math.hypot(cx, cz);
    const dx = cx / length;
    const dz = cz / length;
    const outerFace = 1 / Math.hypot(dx / (RX - T1 / 2), dz / (RZ - T1 / 2));
    const innerFace = 1 / Math.hypot(dx / (RX - T1 / 2 - C1), dz / (RZ - T1 / 2 - C1));
    // The radial walls are embedded 15 mm into both ring walls at each end.
    return { inner: innerFace - .03, outer: outerFace + .035 };
  };

  for (const boundary of [44, 60, 70, 77]) {
    const a = boundary * DTHETA;
    const cx = RX * Math.cos(a);
    const cz = RZ * Math.sin(a);
    const length = Math.hypot(cx, cz);
    const { inner, outer } = gapRange(a);
    for (const y of [.6, 1.3]) {
      const ray = new THREE.Raycaster(
        new THREE.Vector3((cx / length) * 6, y, (cz / length) * 6),
        new THREE.Vector3(-cx / length, 0, -cz / length),
        0,
        10,
      );
      const hits = ray.intersectObject(radial, false);
      assert.ok(hits.length > 0, `radial wall crossing at boundary ${boundary}, y=${y}`);
      assert.ok(hits.some((hit) => {
        const radius = Math.hypot(hit.point.x, hit.point.z);
        return radius > inner && radius < outer;
      }), `boundary ${boundary} wall should sit in the outer ambulatory at y=${y}`);
    }
  }
  for (const centre of [60, 70]) {
    const a = (centre + 0.5) * DTHETA;
    const { inner, outer } = gapRange(a);
    const hits = hitsAt(radial, centre, .6);
    assert.equal(hits.filter((hit) => {
      const radius = Math.hypot(hit.point.x, hit.point.z);
      return radius > inner && radius < outer;
    }).length, 0, `bay centre ${centre} must stay open through the ambulatory`);
  }
});

test('外墙与第二环的实体厚度分别为 2.7 m 与 2.5 m，券墩有真实进深', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const outer = mesh(model, 'c02-outer-tier-1');
  const outerBox = new THREE.Box3().setFromObject(outer);
  assert.ok(Math.abs((outerBox.max.y - outerBox.min.y) / UNIT - 10.45) < .4);
  // Spandrel at bay 60 (y=.45 above 0) is solid across the wall thickness.
  const hits = hitsAt(outer, 60, .45);
  const doubleSided = outer.material as THREE.MeshStandardMaterial;
  const previous = doubleSided.side;
  doubleSided.side = THREE.DoubleSide;
  try {
    const solidHits = hitsAt(outer, 60, .45);
    assert.ok(solidHits.length >= 2, 'outer wall spandrel should show both faces');
    const thickness = solidHits[1].distance - solidHits[0].distance;
    assert.ok(thickness > T1 * .8 && thickness < T1 * 1.2,
      `outer wall thickness ${(thickness / UNIT).toFixed(2)} m should match 2.7 m`);
  } finally {
    doubleSided.side = previous;
  }
  const band = mesh(model, 'c02-inner-tier-4');
  const material = band.material as THREE.MeshStandardMaterial;
  const bandSide = material.side;
  material.side = THREE.DoubleSide;
  try {
    const bandBase = .055 + (10.45 + 11.65 + 11.65) * UNIT;
    const bandHits = hitsAt(band, 21, bandBase + .05);
    assert.ok(bandHits.length >= 2, 'second-ring brick band should show both faces');
    const thickness = bandHits[1].distance - bandHits[0].distance;
    assert.ok(thickness > T2 * .8 && thickness < T2 * 1.2,
      `brick band thickness ${(thickness / UNIT).toFixed(2)} m should match 2.5 m`);
  } finally {
    material.side = bandSide;
  }
  assert.ok(hits.length >= 0);
});

test('顶层 16 个空白隔间补齐青铜盾饰，与 17 扇方窗两开间交替', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const shields = mesh(model, 'c03-outer-clipea');
  const data = shields.userData as { clipeaCount: number; windowBays: number; blankBays: number };
  assert.equal(data.clipeaCount, 16);
  assert.equal(data.windowBays, 17);
  assert.equal(data.blankBays, 16);
  const atticBase = .055 + (10.45 + 11.65 + 11.65) * UNIT;
  const cy = atticBase + (14.75 * UNIT - .02) * .475;
  for (let i = 44; i <= 76; i++) {
    const hits = hitsAt(shields, i, cy);
    if (i % 2 === 0) assert.equal(hits.length, 0, `window bay ${i} must stay clear of clipea`);
    else assert.ok(hits.length > 0, `blank bay ${i} must have a clipea`);
  }
});

test('第三环补齐后放射墙跨两道环廊分成三段，5.80 m 与 4.50 m 墙距成立', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);

  assert.equal((mesh(model, 'c02-inner-tier-1-third-ring').userData as { bayCount: number }).bayCount, 80);
  assert.equal((mesh(model, 'c02-inner-tier-2-third-ring').userData as { bayCount: number }).bayCount, 80);
  assert.equal((mesh(model, 'c02-inner-tier-3-third-ring').userData as { bayCount: number }).bayCount, 80);
  assert.equal((mesh(model, 'c08-radial-walls').userData as { radialAxes: number }).radialAxes, 80);

  const stack = ['c02-inner-tier-1-third-ring', 'c02-inner-tier-1', 'c02-outer-tier-1']
    .map((name) => mesh(model, name));
  const materials = stack.map((object) => object.material as THREE.MeshStandardMaterial);
  const sides = materials.map((material) => material.side);
  for (const material of materials) material.side = THREE.DoubleSide;
  try {
    const ray = new THREE.Raycaster(new THREE.Vector3(.05, .45, 0), new THREE.Vector3(0, 0, -1), 0, 10);
    const hits = ray.intersectObjects(stack, false);
    const ranges = stack.map((object) => {
      const own = hits.filter((hit) => hit.object === object).map((hit) => hit.distance);
      assert.ok(own.length >= 2, `${object.name} should show both faces on the axis ray`);
      return { inner: Math.min(...own), outer: Math.max(...own) };
    });
    const [thirdRange, secondRange, outerRange] = ranges;
    const secondCorridor = (secondRange.inner - thirdRange.outer) / UNIT;
    const firstCorridor = (outerRange.inner - secondRange.outer) / UNIT;
    assert.ok(Math.abs(secondCorridor - 4.50) < .12,
      `second annular corridor ${secondCorridor.toFixed(2)} m should match 4.50 m`);
    assert.ok(Math.abs(firstCorridor - 5.80) < .16,
      `first annular corridor ${firstCorridor.toFixed(2)} m should match 5.80 m`);
    const wallThickness = (outerRange.outer - outerRange.inner) / UNIT;
    assert.ok(Math.abs(wallThickness - 2.7) < .1,
      `outer wall thickness ${wallThickness.toFixed(2)} m should match 2.7 m`);
    assert.ok(thirdRange.outer > thirdRange.inner);
    assert.ok(C2 > 0 && C1 > 0);
  } finally {
    materials.forEach((material, index) => { material.side = sides[index]; });
  }
});
