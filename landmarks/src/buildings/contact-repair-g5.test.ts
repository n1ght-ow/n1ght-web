import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

type Island = {
  triangles: number;
  box: THREE.Box3;
  points: THREE.Vector3[];
};

function part(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName(name);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${name}`);
  return object;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function toleranceOf(model: Built): number {
  const box = bounds(model.root);
  return (box.max.y - box.min.y) * 0.00025;
}

/** Surface-connected islands of a merged mesh (shared indices or coincident world positions). */
function islandsOf(mesh: THREE.Mesh, keepPoints = false): Island[] {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = position.count;
  const parent = new Int32Array(count);
  for (let i = 0; i < count; i++) parent[i] = i;
  const find = (value: number): number => {
    let root = value;
    while (parent[root] !== root) {
      parent[root] = parent[parent[root]];
      root = parent[root];
    }
    return root;
  };
  const unite = (a: number, b: number): void => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };
  const world = new Float64Array(count * 3);
  const point = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    world[i * 3] = point.x;
    world[i * 3 + 1] = point.y;
    world[i * 3 + 2] = point.z;
  }
  const elementCount = index ? index.count : count;
  assert.equal(elementCount % 3, 0, `non-triangle geometry on ${mesh.name}`);
  const triangleCount = elementCount / 3;
  const vertex = (triangle: number, corner: number): number => (
    index ? index.getX(triangle * 3 + corner) : triangle * 3 + corner
  );
  for (let t = 0; t < triangleCount; t++) {
    const a = vertex(t, 0);
    const b = vertex(t, 1);
    const c = vertex(t, 2);
    unite(a, b);
    unite(a, c);
  }
  const firstAt = new Map<string, number>();
  const quantize = (value: number): number => Math.round(value * 1e5);
  for (let i = 0; i < count; i++) {
    const key = `${quantize(world[i * 3])},${quantize(world[i * 3 + 1])},${quantize(world[i * 3 + 2])}`;
    const prior = firstAt.get(key);
    if (prior === undefined) firstAt.set(key, i);
    else unite(i, prior);
  }
  const buckets = new Map<number, Island>();
  for (let t = 0; t < triangleCount; t++) {
    const corners = [vertex(t, 0), vertex(t, 1), vertex(t, 2)];
    const root = find(corners[0]);
    let island = buckets.get(root);
    if (!island) {
      island = { triangles: 0, box: new THREE.Box3(), points: [] };
      buckets.set(root, island);
    }
    island.triangles++;
    for (const corner of corners) {
      const x = world[corner * 3];
      const y = world[corner * 3 + 1];
      const z = world[corner * 3 + 2];
      island.box.expandByPoint(new THREE.Vector3(x, y, z));
      if (keepPoints) island.points.push(new THREE.Vector3(x, y, z));
    }
  }
  return [...buckets.values()];
}

function plate(islands: Island[], sx: number, sy: number, sz: number): Island | undefined {
  return islands.find((island) => {
    const size = island.box.getSize(new THREE.Vector3());
    return Math.abs(size.x - sx) < .004 && Math.abs(size.y - sy) < .004 && Math.abs(size.z - sz) < .004;
  });
}

test('contact repair: elizabeth-tower parts anchored', async (t) => {
  const model = buildArchitectureModel('elizabeth-tower');
  model.root.updateMatrixWorld(true);
  try {
    await t.test('Ayrton Light frame bridges its cradle and its roof cap', () => {
      const frame = part(model, 'elizabeth-tower:c07-ayrton-frame');
      const islands = islandsOf(frame);
      const base = plate(islands, 0.576, 0.032, 0.576);
      const roof = plate(islands, 0.520, 0.026, 0.520);
      const corePlates = islands
        .filter((island) => {
          const size = island.box.getSize(new THREE.Vector3());
          return Math.abs(size.x - 0.390) < 0.004 && Math.abs(size.z - 0.390) < 0.004 && size.y >= 0.018 && size.y <= 0.028;
        })
        .sort((a, b) => a.box.min.y - b.box.min.y);
      const floor = corePlates[0];
      const top = corePlates[corePlates.length - 1];
      assert.ok(base && roof && floor && top && corePlates.length >= 2, 'Ayrton lantern plates not found');
      assert.ok(
        floor.box.min.y <= base.box.max.y + 0.003,
        `Ayrton lantern floor floats ${(floor.box.min.y - base.box.max.y).toFixed(4)}u above its cradle`,
      );
      assert.ok(
        top.box.max.y >= roof.box.min.y - 0.003,
        `Ayrton lantern body stops ${(roof.box.min.y - top.box.max.y).toFixed(4)}u below its roof cap`,
      );
    });

    await t.test('clock hands and hub sit against the glazed dial', () => {
      const bluework = bounds(part(model, 'elizabeth-tower:c05-dial-bluework'));
      for (let face = 0; face < 4; face++) {
        const panes = bounds(part(model, `elizabeth-tower:c05-face-${face}-324-panes`));
        const axis = face % 2 === 0 ? 'z' : 'x';
        const outward = face < 2 ? 1 : -1;
        const paneFace = outward > 0 ? panes.max[axis] : -panes.min[axis];
        const handFace = outward > 0 ? bluework.max[axis] : -bluework.min[axis];
        assert.ok(
          handFace - paneFace <= 0.045,
          `dial ${face} hands/spandrel stand ${(handFace - paneFace).toFixed(4)}u in front of the glazing`,
        );
      }
    });

    await t.test('gilded corner rosettes sit on and stand proud of the square stone frame', () => {
      const panes = bounds(part(model, 'elizabeth-tower:c05-face-0-324-panes'));
      const panesCenter = panes.getCenter(new THREE.Vector3());
      const frame = part(model, 'elizabeth-tower:c05-dial-gilded-ornament');
      const rosette = islandsOf(frame).filter((island) => (
        island.box.min.z > 0.54
        && island.box.min.x > 0.20 && island.box.max.x < 0.35
        && island.box.min.y > panesCenter.y + 0.19 && island.box.max.y < panesCenter.y + 0.34
      ));
      assert.ok(rosette.length >= 8, `expected one gilded corner rosette on face 0, found ${rosette.length} islands`);
      const stoneFaceZ = 0.491 + 0.075;
      for (const island of rosette) {
        const gap = island.box.min.z - stoneFaceZ;
        assert.ok(gap <= 0.001, `dial rosette island floats ${gap.toFixed(4)}u in front of the stone frame`);
        assert.ok(island.box.max.z > stoneFaceZ + 0.004,
          `dial rosette is buried inside the stone frame (front ${island.box.max.z.toFixed(4)} vs face ${stoneFaceZ})`);
      }
    });
  } finally {
    model.dispose();
  }
});

test('contact repair: empire-state parts anchored', async (t) => {
  const model = buildArchitectureModel('empire-state');
  model.root.updateMatrixWorld(true);
  const tolerance = toleranceOf(model);
  try {
    await t.test('mast base sits on the 86th-floor deck', () => {
      const mast = part(model, 'empire-state:c09-mast-four-step-base-and-core');
      const deck = part(model, 'empire-state:c08-86th-floor-open-deck');
      const ray = new THREE.Raycaster(new THREE.Vector3(0, 10, 0), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(deck, false)[0];
      assert.ok(hit, 'no deck surface beneath the mast');
      const gap = bounds(mast).min.y - hit.point.y;
      assert.ok(gap <= tolerance, `mast base floats ${gap.toFixed(4)}u (${(gap * 443.2 / 8.22).toFixed(2)} m) above the deck`);
    });

    await t.test('antenna lattice, platforms and struts are anchored to the mast core and cone collar', () => {
      const antenna = part(model, 'empire-state:c10-broadcast-antenna-and-beacon');
      const collar = part(model, 'empire-state:c09-mast-cone-antenna-collar');
      const collarBox = bounds(collar);
      const antennaBox = bounds(antenna);
      assert.ok(
        antennaBox.min.y <= collarBox.max.y + tolerance,
        `antenna base at y=${antennaBox.min.y.toFixed(4)}u clears cone collar top ${collarBox.max.y.toFixed(4)}u`,
      );
      const islands = islandsOf(antenna, true);
      assert.ok(islands.length > 0, 'antenna has geometry');
      // Build contact adjacency graph across antenna islands using bounding-box gap <= tolerance.
      const boxGap = (a: THREE.Box3, b: THREE.Box3) => {
        const dx = Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x);
        const dy = Math.max(0, a.min.y - b.max.y, b.min.y - a.max.y);
        const dz = Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z);
        return Math.hypot(dx, dy, dz);
      };
      const visited = new Set<number>();
      const queue: number[] = [];
      for (let i = 0; i < islands.length; i++) {
        if (islands[i].box.min.y <= collarBox.max.y + tolerance) {
          visited.add(i);
          queue.push(i);
        }
      }
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (let j = 0; j < islands.length; j++) {
          if (!visited.has(j) && boxGap(islands[cur].box, islands[j].box) <= tolerance) {
            visited.add(j);
            queue.push(j);
          }
        }
      }
      assert.equal(
        visited.size,
        islands.length,
        `${islands.length - visited.size} antenna island(s) are disconnected from the anchored mast`,
      );
    });

    await t.test('102nd-floor drum bridges the steel ring seam', () => {
      const drum = part(model, 'empire-state:c09-mast-glazing-and-102nd-deck');
      const islands = islandsOf(drum);
      const span = (island: Island): number => Math.max(
        island.box.max.x - island.box.min.x,
        island.box.max.z - island.box.min.z,
      );
      const lower = islands.filter((island) => span(island) > .25)
        .sort((a, b) => a.box.min.y - b.box.min.y)[0];
      const upper = islands.filter((island) => span(island) > .16 && span(island) < .19)
        .sort((a, b) => a.box.min.y - b.box.min.y)[0];
      assert.ok(lower && upper, 'expected the two stacked 102nd-floor glass drums');
      const gap = upper.box.min.y - lower.box.max.y;
      assert.ok(
        gap <= tolerance,
        `upper 102nd-floor drum starts ${gap.toFixed(4)}u above the lower drum/steel ring`,
      );
    });
  } finally {
    model.dispose();
  }
});

test('contact repair: pisa-tower parts anchored', async (t) => {
  const model = buildArchitectureModel('pisa-tower');
  model.root.updateMatrixWorld(true);
  const tolerance = toleranceOf(model);
  try {
    await t.test('cornice dentils hang from the gallery slab', () => {
      const ray = new THREE.Raycaster();
      for (const order of [2, 5, 7]) {
        const dentils = part(model, `Order ${order} / cornice dentils`);
        const walkway = part(model, `Order ${order} / walkway, cornice and gallery vault`);
        const islands = islandsOf(dentils);
        assert.ok(islands.length >= 60, `Order ${order} is missing cornice dentils`);
        const ringCenter = islands.reduce(
          (sum, island) => {
            const center = island.box.getCenter(new THREE.Vector3());
            sum.x += center.x;
            sum.z += center.z;
            return sum;
          },
          { x: 0, z: 0 },
        );
        ringCenter.x /= islands.length;
        ringCenter.z /= islands.length;
        for (const island of islands) {
          const center = island.box.getCenter(new THREE.Vector3());
          // The slab only overlaps the inner part of each dentil; sample there.
          const radialX = center.x - ringCenter.x;
          const radialZ = center.z - ringCenter.z;
          const radialLength = Math.hypot(radialX, radialZ) || 1;
          const sampleX = center.x - radialX / radialLength * .007;
          const sampleZ = center.z - radialZ / radialLength * .007;
          ray.set(new THREE.Vector3(sampleX, center.y + .2, sampleZ), new THREE.Vector3(0, -1, 0));
          const topHit = ray.intersectObject(dentils, false)[0];
          assert.ok(topHit, `Order ${order} dentil top not found`);
          const topY = topHit.point.y;
          ray.set(new THREE.Vector3(sampleX, topY - .02, sampleZ), new THREE.Vector3(0, 1, 0));
          const slabHit = ray.intersectObject(walkway, false)[0];
          assert.ok(slabHit, `Order ${order} gallery slab not found above dentil`);
          const gap = slabHit.point.y - topY;
          assert.ok(
            gap <= tolerance,
            `Order ${order} dentil floats ${gap.toFixed(4)}u below the cornice slab`,
          );
        }
      }
    });
  } finally {
    model.dispose();
  }
});

test('contact repair: colosseum parts anchored', async (t) => {
  const model = buildArchitectureModel('colosseum');
  model.root.updateMatrixWorld(true);
  const tolerance = toleranceOf(model);
  try {
    await t.test('outer dentil courses meet the cornice soffit', () => {
      const unit = 3.94 / 94.5;
      const datum = .055;
      const heights = [10.45, 11.65, 11.65];
      for (let tier = 1; tier <= 3; tier++) {
        const dentils = bounds(part(model, `colosseum:c04-outer-dentil-course-${tier}`));
        const soffit = datum + heights[tier - 1] * unit - .0395;
        const gap = soffit - dentils.max.y;
        assert.ok(
          gap <= tolerance,
          `dentil course ${tier} stops ${gap.toFixed(4)}u below the cornice soffit`,
        );
      }
    });
  } finally {
    model.dispose();
  }
});

test('contact repair: cheong-wa-dae parts anchored', async (t) => {
  const model = buildArchitectureModel('cheong-wa-dae');
  model.root.updateMatrixWorld(true);
  const tolerance = toleranceOf(model);
  const roofs = [
    'cheong-wa-dae:c03-main-roof',
    'cheong-wa-dae:c06-sejong-wing-roof',
    'cheong-wa-dae:c06-chungmu-wing-roof',
    'cheong-wa-dae:c04-porch-roof',
  ];
  try {
    await t.test('eave tile ends meet the glazed tile shells', () => {
      const tileRadius = .0145;
      const ray = new THREE.Raycaster();
      const shellMeshes = roofs.map((roof) => part(model, `${roof}-glazed-shell-and-tiles`));
      // Some roof slopes are single-sided surfaces: a ray from inside the hip
      // lean can arrive on the back face, so cast both sides for this test.
      const materials = [...new Set(shellMeshes.map((mesh) => mesh.material as THREE.Material))];
      const sides = materials.map((material) => material.side);
      for (const material of materials) material.side = THREE.DoubleSide;
      try {
        for (const [roofIndex, roof] of roofs.entries()) {
          const tilesMesh = part(model, `${roof}-eave-tile-ends`);
          const shellMesh = shellMeshes[roofIndex];
          const roofCenter = bounds(shellMesh).getCenter(new THREE.Vector3());
          const islands = islandsOf(tilesMesh).filter((island) => {
            const center = island.box.getCenter(new THREE.Vector3());
            return Math.abs(center.x - roofCenter.x) < .06 || Math.abs(center.z - roofCenter.z) < .06;
          });
          assert.ok(islands.length >= 4, `${roof} central eave tile ends not found`);
          for (const island of islands) {
            const center = island.box.getCenter(new THREE.Vector3());
            const dx = center.x - roofCenter.x;
            const dz = center.z - roofCenter.z;
            const horizontal = Math.hypot(dx, dz) || 1;
            let nearest = Infinity;
            for (let degrees = 10; degrees <= 80; degrees += 5) {
              const angle = THREE.MathUtils.degToRad(degrees);
              ray.set(center, new THREE.Vector3(
                -dx / horizontal * Math.cos(angle),
                -Math.sin(angle),
                -dz / horizontal * Math.cos(angle),
              ).normalize());
              const hit = ray.intersectObject(shellMesh, false)[0];
              if (hit) nearest = Math.min(nearest, hit.distance);
            }
            assert.ok(
              nearest <= tileRadius + tolerance,
              `${roof} eave tile end clears the tile shell by ${(nearest - tileRadius).toFixed(4)}u`,
            );
          }
        }
      } finally {
        materials.forEach((material, index) => { material.side = sides[index]; });
      }
    });

    await t.test('tile ribs touch the glazed roof shell', () => {
      for (const roof of roofs) {
        const mesh = part(model, `${roof}-glazed-shell-and-tiles`);
        const ribMesh = part(model, `${roof}-glazed-tile-ribs`) ?? mesh;
        const islands = islandsOf(ribMesh);
        const ribs = islands.filter((island) => island.triangles === 12);
        assert.ok(ribs.length > 0, `${roof} has no tile ribs`);
        const shellBottom = bounds(mesh).min.y;
        const ribBottom = Math.min(...ribs.map((island) => island.box.min.y));
        const gap = ribBottom - shellBottom;
        assert.ok(
          gap <= tolerance,
          `${roof} tile ribs float ${gap.toFixed(4)}u above the glazed shell`,
        );
      }
    });
  } finally {
    model.dispose();
  }
});
