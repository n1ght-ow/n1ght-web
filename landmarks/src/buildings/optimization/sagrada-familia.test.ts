import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'sagrada-familia:';
/** The whole landmark is 8.2 world units for 172.5 m; all checks speak metres. */
const METRE = 8.2 / 172.5;

function withModel(run: (model: BuiltArchitecture) => void) {
  const model = buildArchitectureModel('sagrada-familia');
  try {
    model.root.updateMatrixWorld(true);
    run(model);
  } finally {
    model.dispose();
  }
}

function part(model: BuiltArchitecture, suffix: string): THREE.Mesh {
  const object = model.root.getObjectByName(PREFIX + suffix);
  assert.ok(object instanceof THREE.Mesh, `missing ${PREFIX}${suffix}`);
  return object;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

const inMetres = (value: number) => value / METRE;

test('sagrada: nativity facade is a deep gabled massif with three open portal bays and four tower piers', () => {
  withModel((model) => {
    const massif = part(model, 'c03-nativity-facade-massif');
    const b = bounds(massif);
    const depth = inMetres(b.max.x - b.min.x);
    // 3.0 m thick bay walls (26.6..29.6) + 3.1 m deep tower piers (29.6..32.7)
    assert.ok(depth > 5.4 && depth < 6.8, `facade massif depth ${depth} m`);
    assert.ok(Math.abs(inMetres(b.max.x) - 32.7) < 0.4, 'tower piers stand 3.1 m proud of the bay wall plane');
    assert.ok(Math.abs(inMetres(b.min.x) - 26.6) < 0.4, 'the thick bay walls reach back to the crossing edge');
    assert.ok(inMetres(b.min.z) < -18.8 && inMetres(b.max.z) > 18.8, 'corner piers flank both outer portals');

    const ray = new THREE.Raycaster();
    const fromEast = (y: number, z: number) => {
      ray.set(new THREE.Vector3(8, y * METRE, z * METRE), new THREE.Vector3(-1, 0, 0));
      const [hit] = ray.intersectObject(massif, false);
      return hit ? inMetres(hit.point.x) : null;
    };
    // three real portal openings, 3 m deep, at z = -10 / 0 / +10
    for (const z of [-10, 0, 10]) assert.equal(fromEast(8, z), null, `portal at z ${z} m stays open`);
    // four massive tower piers (z = ±5 inner, ±16.1 corner) carry the belfries
    for (const z of [-16, -5, 5, 16]) {
      const x = fromEast(14, z);
      assert.ok(x !== null && x > 32.3 && x < 33.1, `tower pier at z ${z} m, got ${x}`);
    }
    const wallHit = fromEast(30, 0);
    assert.ok(wallHit !== null && wallHit > 29.3 && wallHit < 29.9, `central gabled bay wall at ${wallHit} m`);
  });
});

test('sagrada: the outer Nativity portal gables end in the Montserrat rock and Eucharistic sprigs', () => {
  withModel((model) => {
    const finials = part(model, 'c03-nativity-portal-finials');
    const position = finials.geometry.getAttribute('position') as THREE.BufferAttribute;
    let south = 0;
    let north = 0;
    let southTop = -Infinity;
    let northTop = -Infinity;
    let southBase = Infinity;
    let northBase = Infinity;
    for (let i = 0; i < position.count; i++) {
      const z = inMetres(position.getZ(i));
      const y = inMetres(position.getY(i));
      if (z > 5) {
        south++;
        southTop = Math.max(southTop, y);
        southBase = Math.min(southBase, y);
      } else if (z < -5) {
        north++;
        northTop = Math.max(northTop, y);
        northBase = Math.min(northBase, y);
      }
    }
    assert.ok(south > 100 && north > 100, 'both outer portal gables carry a sculpted finial');
    assert.ok(southBase < 47 && southTop > 51.5 && southTop < 54, `Montserrat rock crowns Faith (${southBase}..${southTop})`);
    assert.ok(northBase < 47 && northTop > 56.5 && northTop < 59, `Eucharistic sprigs crown Hope (${northBase}..${northTop})`);
    assert.ok(northTop > southTop + 3, 'the Eucharistic sprig with eye and hand rises above the rock');
    const material = finials.material as THREE.MeshStandardMaterial;
    assert.ok(material.roughness > 0.6 && material.metalness < 0.1, 'unpainted stone');
    const belfry = part(model, 'c06-nativity-inclined-louvres');
    assert.ok(inMetres(bounds(finials).max.x) > 30.5 && bounds(finials).max.x < bounds(belfry).max.x,
      'the finials stand proud of the bay wall plane and in front of the tower faces');
    assert.ok(part(model, 'c03-tree-of-life'), 'the central cypress remains the middle pinnacle');
  });
});

test('sagrada: the Passion gallery has the Resurrection window behind the eighteen columns', () => {
  withModel((model) => {
    const frame = part(model, 'c04-passion-resurrection-window');
    const glazing = part(model, 'c04-passion-resurrection-glazing');
    const b = bounds(glazing);
    assert.ok(inMetres(b.min.y) >= 18.4 && inMetres(b.max.y) <= 24, 'window fits the 18.4–24 m gallery');
    assert.ok(Math.abs(inMetres(b.min.z + b.max.z) / 2) < 0.1, 'centred on the Passion axis');
    assert.ok(inMetres(b.max.x) < -29.4 && inMetres(b.min.x) > -30.1,
      'glazing sits inside the west facade wall below the pediment');
    assert.equal(glazing.material, part(model, 'c02-setback-glass').material,
      'reuses the registered night-glow glazing material');

    const ray = new THREE.Raycaster();
    ray.set(new THREE.Vector3(-8, 21 * METRE, 0), new THREE.Vector3(1, 0, 0));
    const [pane] = ray.intersectObject(glazing, false);
    assert.ok(pane && inMetres(pane.point.x) < -29.5, 'glazing closes the central opening');
    ray.set(new THREE.Vector3(-8, 21 * METRE, 0.95 * METRE), new THREE.Vector3(1, 0, 0));
    assert.equal(ray.intersectObject(frame, false).length, 0, 'the central light is open, not a solid slab');
    ray.set(new THREE.Vector3(-8, 20 * METRE, 0.66 * METRE), new THREE.Vector3(1, 0, 0));
    assert.ok(ray.intersectObject(frame, false)[0], 'a stone mullion divides the window');
    assert.ok(frame.geometry.getAttribute('position').count > 500, 'stone surround, mullions and tracery');
  });
});

test('sagrada: the Empty Tomb group stands on the gallery floor in front of the window', () => {
  withModel((model) => {
    const tomb = part(model, 'c04-passion-empty-tomb');
    assert.equal(tomb.userData.figureCount, 4, 'angel plus the three women');
    assert.equal(tomb.userData.sculptureGroup, 'Empty Tomb');
    const b = bounds(tomb);
    assert.ok(inMetres(b.min.y) > 18.6 && inMetres(b.max.y) < 23, 'the group fills the gallery height');
    assert.ok(inMetres(b.max.x) < -30.4, 'the sculpture stands west of the wall face');
    assert.ok(inMetres(b.min.x) > -33.2, 'and in front of the window, not behind it');
    assert.ok(inMetres(b.min.z) > -3 && inMetres(b.max.z) < 3, 'it sits between the two central columns');
    const material = tomb.material as THREE.MeshStandardMaterial;
    assert.ok(material.roughness > 0.6 && material.metalness < 0.1, 'travertine-like stone');

    const beams = part(model, 'c04-passion-beams-and-jambs');
    const ray = new THREE.Raycaster();
    ray.set(new THREE.Vector3(-31.5 * METRE, 25, 0), new THREE.Vector3(0, -1, 0));
    const [floor] = ray.intersectObject(beams, false);
    assert.ok(floor, 'gallery floor exists under the group');
    const floorY = inMetres(floor.point.y);
    assert.ok(floorY > 18.55 && floorY < 19.05, `gallery floor top at ${floorY} m supports the figures`);
    assert.ok(inMetres(b.min.y) < floorY + 0.1, 'the figures stand on the floor, not floating');

    ray.set(new THREE.Vector3(-8, 19.6 * METRE, 0), new THREE.Vector3(1, 0, 0));
    assert.ok(ray.intersectObject(tomb, false)[0], 'the tomb is visible through the central column gap');
  });
});

test('sagrada: seven white figures crown the seven inner apse gables', () => {
  withModel((model) => {
    const figures = part(model, 'c02-apse-gable-figures');
    const material = figures.material as THREE.MeshStandardMaterial;
    assert.equal(material.color.getHex(), 0xe9e2d4, 'white stone figures');
    const b = bounds(figures);
    assert.ok(inMetres(b.min.y) > 62 && inMetres(b.max.y) < 66, 'figures rise from the 62.8 m inner gable apex');
    assert.ok(inMetres(b.min.z) < -24.5 && inMetres(b.max.z) < -23.5, 'all seven stand on the north apse');

    const position = figures.geometry.getAttribute('position') as THREE.BufferAttribute;
    const sectors = new Map<number, number>();
    const heights: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const x = inMetres(position.getX(i));
      const z = inMetres(position.getZ(i));
      const a = Math.atan2(-(z + 22.5), x);
      const sector = Math.floor(a / (Math.PI / 7));
      sectors.set(sector, (sectors.get(sector) ?? 0) + 1);
      heights.push(inMetres(position.getY(i)));
    }
    assert.equal(sectors.size, 7, 'one figure per radial gable');
    for (const count of sectors.values()) assert.ok(count > 100, 'each figure is modelled geometry');
    assert.ok(heights.filter((y) => y > 64.5).length > 100, 'heads rise above the gable peaks');
  });
});
