import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Model = ReturnType<typeof buildArchitectureModel>;

const PREFIX = 'colosseum:';
const RX = 3.94;
const RZ = 78 * (3.94 / 94.5);
const DTHETA = (Math.PI * 2) / 80;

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
  const clear = [7.05, 6.45, 6.40];
  for (let tier = 0; tier < 3; tier++) {
    const body = mesh(model, `c02-outer-tier-${tier + 1}`);
    const box = new THREE.Box3().setFromObject(body);
    const base = box.min.y;
    const storey = box.max.y - base;

    // Below the crown the horizontal ray through the bay centre is open;
    // it first meets the spandrel at the apex of the semicircular opening.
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
    // The previous fixed 54% springing gave 0.76-0.74 of the storey on tiers 2-3.
    assert.ok(ratio < .70, `tier ${tier + 1} opening must not swallow the entablature`);
  }
});

test('外环 34 道放射墙跨过外环廊，墙间仍为通透的券洞', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const radial = mesh(model, 'c08-radial-walls');
  const outerStats = radial.geometry.getAttribute('position');

  // Radial distance along the ray through the bay-boundary point to an
  // ellipse with semi-axes A, B (the ray direction is not the parameter
  // angle on an ellipse).
  const gapRange = (a: number) => {
    const cx = RX * Math.cos(a);
    const cz = RZ * Math.sin(a);
    const length = Math.hypot(cx, cz);
    const dx = cx / length;
    const dz = cz / length;
    return {
      inner: 1 / Math.hypot(dx / (RX - .42), dz / (RZ - .42)),
      outer: 1 / Math.hypot(dx / (RX - .19), dz / (RZ - .19)),
    };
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
        return radius > inner - .02 && radius < outer + .02;
      }), `boundary ${boundary} wall should sit in the outer ambulatory at y=${y}`);
    }
  }
  for (const centre of [60, 70]) {
    const a = (centre + 0.5) * DTHETA;
    const { inner, outer } = gapRange(a);
    const hits = hitsAt(radial, centre, .6);
    assert.equal(hits.filter((hit) => {
      const radius = Math.hypot(hit.point.x, hit.point.z);
      return radius > inner - .02 && radius < outer + .02;
    }).length, 0, `bay centre ${centre} must stay open through the arcade`);
  }
  assert.ok(outerStats.count > 0);
});

test('南侧残存第三层的断口保持内环墙体的 0.17 单位厚度', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const partial = mesh(model, 'c12-south-partial-third-storey');
  const material = partial.material as THREE.MeshStandardMaterial;
  const previousSide = material.side;
  material.side = THREE.DoubleSide;
  try {
    // Bay 20 is a solid section (not one of the pierced spans), so a
    // horizontal ray through its centre crosses both the outer and inner
    // break faces. Their separation is the real wall thickness.
    const hits = hitsAt(partial, 20, .998);
    assert.ok(hits.length >= 2, `south break ray should cross two faces (got ${hits.length})`);
    const thickness = hits[1].distance - hits[0].distance;
    assert.ok(thickness > .15 && thickness < .19,
      `south break wall thickness ${thickness.toFixed(3)} should be the full 0.17 wall`);
    const box = new THREE.Box3().setFromObject(partial);
    assert.ok(box.max.y > 1.2, 'partial third storey rises above the second tier');
  } finally {
    material.side = previousSide;
  }
});

test('顶层16个空白隔间补齐青铜盾饰，与17扇方窗交替且数量相抵', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);

  const shields = [1, 2, 3, 4].map((band) => mesh(model, `c03-outer-clipea-broken-${band}`));
  const counts = shields.map((object) => (object.userData as { clipeaCount: number }).clipeaCount);
  assert.deepEqual(counts, [8, 3, 3, 2], 'the surviving attic adds 16 clipea, 8/3/3/2 per band');
  assert.equal(counts.reduce((sum, count) => sum + count, 0), 16);

  const unit = 3.94 / 94.5;
  const atticBase = .055 + (10.45 + 11.65 + 11.65) * unit;
  for (let i = 44; i <= 76; i++) {
    const phase = ((i - 44) * 5) % 23;
    const band = (i === 44 || i === 76) ? 0 : phase < 11 ? 0 : phase < 16 ? 1 : phase < 20 ? 2 : 3;
    const y = atticBase + 14.75 * unit * [1, .96, .88, .78][band] * .39;
    const hits = shields.flatMap((object) => hitsAt(object, i, y));
    if (i % 2 === 0) assert.equal(hits.length, 0, `window bay ${i} must stay clear of clipea`);
    else assert.ok(hits.length > 0, `blank bay ${i} must have a clipea`);
  }
});

test('补第三道内环墙使放射墙跨两道环廊分成三段，5.80m与4.50m墙距成立', (t) => {
  const model = buildArchitectureModel('colosseum');
  t.after(() => model.dispose());
  model.root.updateMatrixWorld(true);
  const unit = 3.94 / 94.5;

  assert.equal((mesh(model, 'c02-inner-tier-1-third-ring').userData as { bayCount: number }).bayCount, 80);
  assert.equal((mesh(model, 'c02-inner-tier-2-third-ring').userData as { bayCount: number }).bayCount, 67);
  assert.equal((mesh(model, 'c02-inner-tier-3-third-ring').userData as { bayCount: number }).bayCount, 38);
  assert.equal((mesh(model, 'c08-radial-walls').userData as { radialAxes: number }).radialAxes, 80);

  const stack = ['c02-inner-tier-1-third-ring', 'c02-inner-tier-1', 'c02-outer-tier-1']
    .map((name) => mesh(model, name));
  const materials = stack.map((object) => object.material as THREE.MeshStandardMaterial);
  const sides = materials.map((material) => material.side);
  for (const material of materials) material.side = THREE.DoubleSide;
  try {
    // Inside bay 60 (x=.05, not on the shared pier seam at x=0) the tier-1
    // spandrel is solid at y=.45, so the ray meets all three ring walls.
    const ray = new THREE.Raycaster(new THREE.Vector3(.05, .45, 0), new THREE.Vector3(0, 0, -1), 0, 10);
    const hits = ray.intersectObjects(stack, false);
    const ranges = stack.map((object) => {
      const own = hits.filter((hit) => hit.object === object).map((hit) => hit.distance);
      assert.ok(own.length >= 2, `${object.name} should show both faces on the axis ray`);
      return { inner: Math.min(...own), outer: Math.max(...own) };
    });
    const [thirdRange, secondRange, outerRange] = ranges;
    const secondCorridor = (secondRange.inner - thirdRange.outer) / unit;
    const firstCorridor = (outerRange.inner - secondRange.outer) / unit;
    assert.ok(Math.abs(secondCorridor - 4.50) < .10,
      `second annular corridor ${secondCorridor.toFixed(2)} m should match A05 4.50 m`);
    assert.ok(Math.abs(firstCorridor - 5.80) < .15,
      `first annular corridor ${firstCorridor.toFixed(2)} m should match A05 5.80 m`);
  } finally {
    materials.forEach((material, index) => { material.side = sides[index]; });
  }
});
