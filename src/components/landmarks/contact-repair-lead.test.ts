import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

function mesh(root: THREE.Object3D, name: string): THREE.Mesh {
  const m = root.getObjectByName(name);
  assert.ok(m instanceof THREE.Mesh, `missing mesh ${name}`);
  return m;
}

function firstRay(
  root: THREE.Object3D,
  target: THREE.Object3D,
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  far = 20,
): THREE.Intersection | undefined {
  void root;
  const ray = new THREE.Raycaster(origin, direction.clone().normalize(), 1e-4, far);
  return ray.intersectObject(target, false)[0];
}

function horizontalRayHits(
  root: THREE.Object3D,
  racers: THREE.Object3D[],
  y: number,
  angle: number,
  startRadius = 2.8,
): Array<THREE.Intersection | undefined> {
  const outward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
  const origin = outward.clone().multiplyScalar(startRadius).setY(y);
  return racers.map((m) => firstRay(root, m, origin, outward.clone().negate()));
}

test('contact repair: st-basils parts anchored', () => {
  const model = buildArchitectureModel('st-basils');
  try {
    const { root } = model;
    root.updateWorldMatrix(true, true);
    const porches = [
      { x: -1.75, z: -2.17, angle: Math.PI, runs: [0.22, 0.77], heights: [0.73, 0.54] },
      { x: -1.76, z: 2.19, angle: 0, runs: [0.22, 0.77], heights: [0.73, 0.54] },
      { x: 1.52, z: -2.30, angle: Math.PI, runs: [0.57], heights: [0.73] },
    ];
    for (const [idx, porch] of porches.entries()) {
      const treads = mesh(root, `st-basils:c09-porch-${idx}-treads`);
      const arches = mesh(root, `st-basils:c09-porch-${idx}-open-arches`);
      const frames = mesh(root, `st-basils:c09-porch-${idx}-stone-frames`);
      const roof = mesh(root, `st-basils:c09-porch-${idx}-tent-roofs`);
      for (const [ri, run] of porch.runs.entries()) {
        const h = porch.heights[ri];
        const toWorld = (x: number, z: number) => new THREE.Vector3(x, 0, z)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), porch.angle)
          .add(new THREE.Vector3(porch.x, 0, porch.z));
        for (const side of [-1, 1]) {
          const world = toWorld(side * .321, run + .065);
          const support = firstRay(root, treads, new THREE.Vector3(world.x, 4, world.z), new THREE.Vector3(0, -1, 0));
          assert.ok(support && support.point.y >= .238, `porch ${idx} run ${run} side ${side}: outer column footprint is not over a tread/landing`);
          const top = firstRay(root, arches, new THREE.Vector3(world.x, 4, world.z), new THREE.Vector3(0, -1, 0));
          const underside = firstRay(root, roof, new THREE.Vector3(world.x, .02, world.z), new THREE.Vector3(0, 1, 0));
          assert.ok(top, `porch ${idx} run ${run}: column missing in downward ray`);
          assert.ok(underside, `porch ${idx} run ${run}: porch roof not hit from below`);
          assert.ok(top.point.y >= underside.point.y - .006,
            `porch ${idx} run ${run}: column top ${top.point.y.toFixed(4)} does not reach roof underside ${underside.point.y.toFixed(4)} (h=${h})`);
          // A column must also start at the ground, not at an elevated
          // arithmetic offset that happens to sit over a tread.
          const columnFoot = toWorld(side * .295, run);
          const columnBase = firstRay(root, arches, new THREE.Vector3(columnFoot.x, -.5, columnFoot.z), new THREE.Vector3(0, 1, 0));
          assert.ok(columnBase && columnBase.point.y <= .005,
            `porch ${idx} run ${run} side ${side}: column base y=${columnBase?.point.y.toFixed(4)} floats above the ground`);
        }
        // Both the brick arch wall and its white stone surround must run
        // down to the ground/stairs. The user-visible defect was their
        // bottom edges stopping at y=.270/.292 above the lower treads.
        const panelFoot = toWorld(0, run + .239);
        const panelBase = firstRay(root, arches, new THREE.Vector3(panelFoot.x, -.5, panelFoot.z), new THREE.Vector3(0, 1, 0));
        assert.ok(panelBase && panelBase.point.y <= .005,
          `porch ${idx} run ${run}: brick arch-wall base y=${panelBase?.point.y.toFixed(4)} floats above the ground/stairs`);
        const frameFoot = toWorld(0, run + .296);
        const frameBase = firstRay(root, frames, new THREE.Vector3(frameFoot.x, -.5, frameFoot.z), new THREE.Vector3(0, 1, 0));
        assert.ok(frameBase && frameBase.point.y <= .005,
          `porch ${idx} run ${run}: white stone arch surround base y=${frameBase?.point.y.toFixed(4)} floats above the ground/stairs`);
      }
      // The raised landing must bridge the gap between the top tread and podklet.
      const deckWorld = new THREE.Vector3(0, 0, 0.28)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), porch.angle)
        .add(new THREE.Vector3(porch.x, 0, porch.z));
      const deck = firstRay(root, treads, new THREE.Vector3(deckWorld.x, 3, deckWorld.z), new THREE.Vector3(0, -1, 0));
      assert.ok(deck && deck.point.y >= .76, `porch ${idx}: missing landing deck between stair head and podklet`);
    }

    // Central octagon and tent kokoshniks: their back faces must meet the wall.
    const koko = mesh(root, 'st-basils:c02-tiered-tent-kokoshnik-rows');
    const centre = mesh(root, 'st-basils:c02-central-octagon-and-tent');
    for (let row = 0; row < 9; row++) {
      const y = 2.28 + row / 8 * (3.17 - 2.28) + .045;
      for (let face = 0; face < 8; face++) {
        const a = face * TAU / 8;
        const [kh, bh] = horizontalRayHits(root, [koko, centre], y, a);
        assert.ok(kh && bh, `octagon row ${row} face ${face}: missing kokoshnik or wall ray hit`);
        assert.ok(bh.distance - kh.distance <= .042, `octagon row ${row} face ${face}: kokoshnik floats off wall (${(bh.distance - kh.distance).toFixed(4)}u)`);
      }
    }
    for (const y of [3.43, 3.78, 4.13, 4.48, 4.83, 5.17]) {
      for (let face = 0; face < 8; face++) {
        const a = face * TAU / 8;
        const [kh, bh] = horizontalRayHits(root, [koko, centre], y + .045, a);
        assert.ok(kh && bh, `tent tier ${y} face ${face}: missing kokoshnik or wall ray hit`);
        assert.ok(bh.distance - kh.distance <= .048, `tent tier ${y} face ${face}: kokoshnik floats off tent (${(bh.distance - kh.distance).toFixed(4)}u)`);
      }
    }
    // Gilded lozenge studs must touch the tent faces, not hover in front of them.
    const studs = mesh(root, 'st-basils:c02-tent-gilded-diamond-studs');
    const tentRadius = (yy: number) => .662 + (.194 - .662) * (yy - 3.29) / (5.45 - 3.29);
    const tierYs = [3.43, 3.78, 4.13, 4.48, 4.83, 5.17];
    for (const [level, y] of tierYs.entries()) {
      const r = tentRadius(y);
      const width = r * (.38 - level * .026);
      const archTop = y + .020 + .022 + width / 2;
      const nextTier = tierYs[level + 1] ?? 5.33;
      const rowCount = level < tierYs.length - 1 ? 2 : 1;
      for (let rr = 0; rr < rowCount; rr++) {
        const ty = archTop + .018 + (nextTier - .055 - archTop - .018)
          * (rowCount === 1 ? .45 : rr / (rowCount - 1));
        for (let face = 0; face < 8; face++) {
          const a = face * TAU / 8;
          const [sh, bh] = horizontalRayHits(root, [studs, centre], ty, a);
          assert.ok(sh && bh, `stud tier ${y} row ${rr} face ${face}: missing stud or wall hit`);
          assert.ok(bh.distance - sh.distance <= .014, `stud tier ${y} row ${rr} face ${face}: gilded stud floats off tent (${(bh.distance - sh.distance).toFixed(4)}u)`);
        }
      }
    }

    const chapels = [
      'c03-entry-jerusalem', 'c03-cyprian-justinia', 'c03-holy-trinity', 'c03-nicholas',
      'c04-gregory', 'c04-three-patriarchs', 'c04-alexander', 'c04-varlaam',
    ];
    for (const id of chapels) {
      const body = new THREE.Box3().setFromObject(mesh(root, `st-basils:${id}-dome-body`));
      const collar = new THREE.Box3().setFromObject(mesh(root, `st-basils:${id}-gilded-dome-collar`));
      assert.ok(collar.max.y >= body.min.y - .0005,
        `${id}: dome collar top ${collar.max.y.toFixed(4)} does not meet dome base ${body.min.y.toFixed(4)}`);
    }

    // Belfry pinnacles sit on the tent eaves (not at radius 0.636 outside them),
    // and the tent neck/collar reaches the onion base.
    const lucarnes = mesh(root, 'st-basils:c10-coloured-lucarnes');
    const lp = lucarnes.geometry.getAttribute('position');
    const local = new THREE.Vector3();
    let maxEaveRadius = 0;
    for (let i = 0; i < lp.count; i++) {
      local.fromBufferAttribute(lp, i).applyMatrix4(lucarnes.matrixWorld);
      if (local.y < 2.10 || local.y > 2.28) continue;
      const p = local.clone().sub(new THREE.Vector3(2.43, 0, 1.76)).applyAxisAngle(new THREE.Vector3(0, 1, 0), .23);
      maxEaveRadius = Math.max(maxEaveRadius, Math.hypot(p.x, p.z));
    }
    assert.ok(maxEaveRadius <= .56, `belfry corner pinnacles remain outside the tent eaves (r=${maxEaveRadius.toFixed(4)}u)`);
    const collar = new THREE.Box3().setFromObject(mesh(root, 'st-basils:c10-belfry-crown-collar'));
    const tent = mesh(root, 'st-basils:c10-belfry-tent-and-flashings');
    const tp = tent.geometry.getAttribute('position');
    let onionBase = Infinity;
    for (let i = 0; i < tp.count; i++) {
      local.fromBufferAttribute(tp, i).applyMatrix4(tent.matrixWorld);
      if (local.y > 3.2) onionBase = Math.min(onionBase, local.y);
    }
    assert.ok(Number.isFinite(onionBase) && collar.max.y >= onionBase - .0005,
      `belfry collar top ${collar.max.y.toFixed(4)} does not reach onion base ${onionBase.toFixed(4)}`);
  } finally {
    model.dispose();
  }
});

const TAU = Math.PI * 2;
