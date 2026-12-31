import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel, type BuiltArchitecture } from '../architectureBuilders';

const PREFIX = 'sagrada-familia:';
/** The whole landmark is 8.2 world units for 172.5 m; all checks speak metres. */
const METRE = 8.2 / 172.5;
const EVANGELISTS = ['mark', 'matthew', 'luke', 'john'] as const;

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

test('sagrada: the 2026-06-10 scope has exactly fourteen built towers and no Glory towers', () => {
  withModel((model) => {
    const nativity = part(model, 'c06-nativity-vertical-ribs');
    const passion = part(model, 'c06-passion-vertical-ribs');
    const bellTowers = Number(nativity.userData.towerCount) + Number(passion.userData.towerCount);
    assert.equal(bellTowers, 8, 'four bell towers on each completed facade');

    for (const evangelist of EVANGELISTS) {
      assert.ok(part(model, `c07-${evangelist}-pinnacle`), `${evangelist} tower must exist`);
    }
    assert.ok(part(model, 'c08-mary-twelve-point-star'), 'Mary tower');
    assert.ok(part(model, 'c09-cross-seven-pieces'), 'Jesus tower');
    assert.equal(bellTowers + EVANGELISTS.length + 2, 14, '8 bell + 4 evangelists + Mary + Jesus');

    const names: string[] = [];
    model.root.traverse((object) => { if (object.name) names.push(object.name); });
    assert.equal(names.filter((name) => name.includes('c06-glory')).length, 0,
      'the four Glory bell towers were still unbuilt on 2026-06-10');
    assert.equal(names.filter((name) => /crane|scaffold/i.test(name)).length, 0,
      'cranes and temporary scaffolds are outside the target state');

    const glory = bounds(part(model, 'c05-glory-construction'));
    assert.ok(inMetres(glory.max.y) < 25,
      'Glory side remains the low construction mass, not a finished facade');
  });
});

test('sagrada: tower heights follow 172.5 m Jesus > 138 m Mary > 135 m evangelists > bell towers', () => {
  withModel((model) => {
    const jesus = inMetres(bounds(part(model, 'c09-cross-seven-pieces')).max.y);
    const mary = inMetres(bounds(part(model, 'c08-mary-twelve-point-star')).max.y);
    assert.ok(Math.abs(jesus - 172.5) < 0.4, `Jesus top ${jesus}`);
    assert.ok(Math.abs(mary - 138) < 0.5, `Mary top ${mary}`);

    const evangelistTops = EVANGELISTS.map((name) => (
      inMetres(bounds(part(model, `c07-${name}-pinnacle`)).max.y)
    ));
    for (const top of evangelistTops) {
      assert.ok(Math.abs(top - 135) < 0.6, `evangelist top ${top}`);
    }

    for (const side of ['nativity', 'passion']) {
      const tops = part(model, `c06-${side}-vertical-ribs`).userData.towerTops as number[];
      assert.equal(tops.length, 4, `${side} has four bell-tower tops`);
      for (const top of tops) {
        assert.ok(top >= 98.5 && top <= 120, `${side} bell tower ${top} m outside 98.5–120 m`);
      }
      const mitreTop = inMetres(bounds(part(model, `c06-${side}-mitres`)).max.y);
      assert.ok(mitreTop > 98.5 && mitreTop <= 120, `${side} mitre top ${mitreTop}`);
    }

    const nativity = part(model, 'c06-nativity-vertical-ribs').userData.towerTops as number[];
    const passion = part(model, 'c06-passion-vertical-ribs').userData.towerTops as number[];
    assert.ok(Math.max(...nativity) === 107 && Math.max(...passion) === 112,
      'Nativity 107 m inner pair vs Passion 112 m inner pair');
    assert.ok(jesus > mary && mary > 135 && Math.max(...passion) > Math.max(...nativity));
  });
});

test('sagrada: the six central towers and sacristy dome keep their documented hyperboloid field counts', () => {
  withModel((model) => {
    const fields = (suffix: string) => Number(part(model, suffix).userData.towerFields);
    assert.equal(fields('c09-jesus-sculpted-stone-ribs'), 12, 'Jesus tower: twelve fields');
    assert.equal(fields('c08-mary-sculpted-stone-ribs'), 14, 'Mary tower: fourteen fields');
    for (const evangelist of EVANGELISTS) {
      assert.equal(fields(`c07-${evangelist}-sculpted-stone-ribs`), 8,
        `${evangelist} tower: eight fields`);
    }
    assert.equal(fields('c11-sacristy-dome-sculpted-stone-ribs'), 12, 'sacristy dome: twelve fields');
  });
});

test('sagrada: four bridges at 85 m link the evangelist towers to the Jesus tower in four quadrants', () => {
  withModel((model) => {
    const bridges = part(model, 'c10-four-85m-bridges');
    assert.equal(bridges.userData.bridgeCount, 4);
    assert.equal(bridges.userData.deckHeightMetres, 85);
    const b = bounds(bridges);
    assert.ok(inMetres(b.min.y) > 84 && inMetres(b.max.y) < 86.6,
      'bridge deck, corbels and parapets sit around the 85 m level');

    const position = bridges.geometry.getAttribute('position') as THREE.BufferAttribute;
    const quadrants = [0, 0, 0, 0];
    let minRadius = Infinity;
    let maxRadius = 0;
    for (let i = 0; i < position.count; i++) {
      const x = inMetres(position.getX(i));
      const z = inMetres(position.getZ(i));
      const r = Math.hypot(x, z);
      minRadius = Math.min(minRadius, r);
      maxRadius = Math.max(maxRadius, r);
      if (Math.abs(x) > 0.05 && Math.abs(z) > 0.05) {
        quadrants[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]++;
      }
    }
    for (const count of quadrants) assert.ok(count > 100, 'one bridge on each diagonal');
    assert.equal(new Set(quadrants).size, 1, 'the four bridges are symmetric');
    assert.ok(minRadius < 9.0 && maxRadius > 10.3,
      'the four short bridges reach from the Jesus lantern into the evangelist shafts');
  });
});

test('sagrada: the main body keeps the 90 m long arm against the 60 m transept', () => {
  withModel((model) => {
    const nave = bounds(part(model, 'c01-nave-and-crossing'));
    const apse = bounds(part(model, 'c01-seven-apse-chapels'));
    const nativity = bounds(part(model, 'c03-nativity-facade-massif'));
    const passion = bounds(part(model, 'c04-passion-facade-massif'));
    // the 60 m transept is measured wall-to-wall between the two facade massifs (29.6 m each side)
    // the facade massifs include 3.1 m deep tower piers; the 60 m plan width is wall-plane to wall-plane
    const pierProjection = 3.1;
    const transept = inMetres(nativity.max.x - pierProjection * METRE) - inMetres(passion.min.x + pierProjection * METRE);
    const longArm = inMetres(nave.max.z - apse.min.z);
    assert.ok(Math.abs(transept - 60) < 1.5, `transept ${transept} m`);
    assert.ok(Math.abs(longArm - 90) < 2.5, `long arm ${longArm} m`);
    assert.ok(Math.abs(longArm / transept - 1.5) < 0.06, 'Latin-cross arms follow the 7.5 m module');
  });
});

test('sagrada: the Passion gable is a solid closed tympanum, not an open set of raking beams', () => {
  withModel((model) => {
    const tympanum = part(model, 'c04-passion-pediment-tympanum');
    const b = bounds(tympanum);
    assert.ok(inMetres(b.min.z) < -22 && inMetres(b.max.z) > 22, 'pediment spans the full gallery');
    assert.ok(inMetres(b.max.y) > 34.5 && inMetres(b.max.y) < 35.6);
    assert.ok(inMetres(b.max.x) < -32.3, 'the pediment is on the west, Passion side, behind the 18 columns');

    const ray = new THREE.Raycaster();
    for (const [y, z] of [[25, 0], [29, 6], [33, 0], [34.5, 0]]) {
      ray.set(new THREE.Vector3(-8, y * METRE, z * METRE), new THREE.Vector3(1, 0, 0));
      const [hit] = ray.intersectObject(tympanum, false);
      assert.ok(hit, `the stone pediment closes the gable at ${y} m`);
      assert.ok(inMetres(hit.point.x) < -32.5 && inMetres(hit.point.x) > -34.6);
    }
    // Outside the triangle there is still open sky above the gallery.
    ray.set(new THREE.Vector3(-8, 33 * METRE, 20 * METRE), new THREE.Vector3(1, 0, 0));
    assert.equal(ray.intersectObject(tympanum, false).length, 0);

    const symbol = part(model, 'c04-passion-pediment-chi-rho-inri');
    assert.match(String(symbol.userData.symbol), /chi-rho/i);
    assert.match(String(symbol.userData.symbol), /INRI/);
    assert.ok(symbol.geometry.getAttribute('position').count > 200, 'Chi-Rho ring, bars and INRI tablet');
  });
});

test('sagrada: the Passion porch has six inclined lower columns carrying eighteen upper columns', () => {
  withModel((model) => {
    const lower = part(model, 'c04-six-passion-columns');
    const upper = part(model, 'c04-eighteen-pediment-columns');
    assert.equal(lower.userData.columnCount, 6);
    assert.equal(upper.userData.columnCount, 18);
    assert.equal(upper.userData.columnCount, 6 * 3, 'three upper columns per lower column');

    const lb = bounds(lower);
    const ub = bounds(upper);
    assert.ok(inMetres(lb.max.y) > 17 && inMetres(lb.max.y) < 19.0, 'lower columns and their capitals reach the porch cornice at 18.9 m');
    assert.ok(inMetres(ub.min.y) > 18 && inMetres(ub.min.y) < 19, 'upper columns start above the cornice');
    assert.ok(inMetres(ub.max.y) > 33 && inMetres(ub.max.y) < 35, 'upper columns reach the pediment');
    assert.ok(inMetres(lb.max.z - lb.min.z) > 40, 'the six columns spread across the facade');
  });
});

test('sagrada: the Nativity facade has three portal axes with the central portal highest', () => {
  withModel((model) => {
    const recess = part(model, 'c03-nativity-recesses');
    const position = recess.geometry.getAttribute('position') as THREE.BufferAttribute;
    const groups = { north: [] as number[], centre: [] as number[], south: [] as number[] };
    for (let i = 0; i < position.count; i++) {
      const z = inMetres(position.getZ(i));
      const y = inMetres(position.getY(i));
      if (z < -7) groups.north.push(y);
      else if (z > 7) groups.south.push(y);
      else groups.centre.push(y);
    }
    assert.ok(groups.north.length > 200 && groups.centre.length > 200 && groups.south.length > 200,
      'three separate portal recesses');
    const peaks = {
      north: Math.max(...groups.north),
      centre: Math.max(...groups.centre),
      south: Math.max(...groups.south),
    };
    assert.ok(peaks.centre > peaks.north + 5.5 && peaks.centre > peaks.south + 5.5,
      `central Charity portal is the tallest (${JSON.stringify(peaks)})`);
    assert.ok(peaks.north > 14 && peaks.south > 14);
    assert.ok(Math.abs(peaks.north - peaks.south) < 0.5,
      'the two outer portals (Hope and Faith) flank Charity symmetrically');
  });
});

test('sagrada: the green cypress Tree of Life on the Nativity facade is crowned by white doves and a cross', () => {
  withModel((model) => {
    const tree = part(model, 'c03-tree-of-life');
    const birds = part(model, 'c03-cypress-birds-and-cross');
    const treeMaterial = tree.material as THREE.MeshStandardMaterial;
    const birdMaterial = birds.material as THREE.MeshStandardMaterial;
    assert.equal(treeMaterial.color.getHex(), 0x3f6a4d, 'the cypress is the green glazed ceramic piece');
    assert.equal(birdMaterial.color.getHex(), 0xe9e2d4);

    const treeTop = inMetres(bounds(tree).max.y);
    const birdTop = inMetres(bounds(birds).max.y);
    assert.ok(treeTop > 50, 'tree rises well above the central portal');
    assert.ok(inMetres(bounds(birds).max.y) > treeTop, 'the white cross tops the cypress');
    const tb = bounds(tree);
    assert.ok(inMetres(tb.min.x) > 30, 'tree stands on the east (Nativity) facade');
    assert.ok(Math.abs(inMetres(tb.min.z + tb.max.z) / 2) < 0.6, 'tree is on the central portal axis');
    assert.ok(birdTop > 0);
  });
});

test('sagrada: the apse is a seven-bay radial chevet with coloured trencadis on its gables', () => {
  withModel((model) => {
    const apse = part(model, 'c01-seven-apse-chapels');
    assert.equal(apse.userData.chapelCount, 7);
    assert.equal(apse.userData.radialBays, 7);
    const b = bounds(apse);
    assert.ok(inMetres(b.max.z) <= -22.4, 'the apse begins at the north edge of the crossing (z = -22.5 m)');
    assert.ok(Math.abs(inMetres(b.min.x + b.max.x)) < 0.5, 'the chevet is symmetric about the main axis');
    assert.ok(inMetres(bounds(part(model, 'c02-apse-gable-figures')).max.y) > 60,
      'the apse gables and figures rise above the side aisles');

    const colours = new Set<number>();
    let vertices = 0;
    for (const colour of ['blue', 'amber', 'green', 'red']) {
      const shards = part(model, `c02-apse-trencadis-${colour}`);
      const sb = bounds(shards);
      assert.ok(inMetres(sb.min.y) > 46 && inMetres(sb.max.y) < 63.5, 'gable mosaics sit above the apse windows');
      const material = shards.material as THREE.MeshStandardMaterial;
      colours.add(material.color.getHex());
      assert.ok(material.roughness < 0.5, 'the shards are glazed ceramic');
      vertices += shards.geometry.getAttribute('position').count;
    }
    assert.equal(colours.size, 4, 'four glazed ceramic colours in the apse gables');
    assert.ok(vertices > 800, 'triangular shards cover all seven gables');
  });
});

test('sagrada: the west sacristy is 40 m high to the bronze crown on an 18.55 m square base with a twelve-field dome', () => {
  withModel((model) => {
    const base = part(model, 'c11-sacristy-square-base');
    const baseBounds = bounds(base);
    const width = inMetres(baseBounds.max.x - baseBounds.min.x);
    const depth = inMetres(baseBounds.max.z - baseBounds.min.z);
    assert.ok(Math.abs(width - 18.55) < 0.7, `sacristy square plan ${width} m`);
    assert.ok(Math.abs(depth - 18.55) < 0.7, `sacristy square plan ${depth} m`);
    const centreX = inMetres(baseBounds.min.x + baseBounds.max.x) / 2;
    const centreZ = inMetres(baseBounds.min.z + baseBounds.max.z) / 2;
    assert.ok(centreX < 0 && centreZ < 0, 'sacristy sits at the north-west corner beside the apse');

    const crown = bounds(part(model, 'c11-sacristy-bronze-crown'));
    assert.ok(Math.abs(inMetres(crown.max.y) - 40) < 0.1, 'sacristy crown reaches 40 m');
    assert.ok(Math.abs(inMetres(crown.max.y - crown.min.y) - 2) < 0.05, 'bronze crown is 2 m tall');
    assert.ok(inMetres(bounds(part(model, 'c11-sacristy-dome-stone-panels')).max.y) < 38.2,
      'dome stone panels finish below the crown base');
    assert.equal(part(model, 'c11-sacristy-dome-sculpted-stone-ribs').userData.towerFields, 12);
    assert.ok(part(model, 'c11-cloister-frames'));
    assert.ok(part(model, 'c11-cloister-glazing'));
  });
});

test('sagrada: the eight bell towers keep 12 ribs on the Nativity side and 14 on the Passion side', () => {
  withModel((model) => {
    const nativity = part(model, 'c06-nativity-vertical-ribs');
    const passion = part(model, 'c06-passion-vertical-ribs');
    assert.equal(nativity.userData.ribCount, 12);
    assert.equal(passion.userData.ribCount, 14);
    assert.equal(nativity.userData.towerCount, 4);
    assert.equal(passion.userData.towerCount, 4);
    for (const side of ['nativity', 'passion']) {
      const pinnacles = part(model, `c06-${side}-crown-pinnacles`);
      assert.equal(pinnacles.userData.pinnacleCount, 16, `four pinnacles per ${side} bell tower`);
      const b = bounds(part(model, `c06-${side}-inclined-louvres`));
      assert.ok(inMetres(b.min.y) > 18 && inMetres(b.max.y) > 90,
        `${side} louvred belfries rise above the 90 m level`);
    }
    assert.ok(bounds(nativity).min.x > 0 && bounds(passion).max.x < 0,
      'Nativity bell towers are on +X, Passion bell towers on -X');
  });
});

test('sagrada: the four evangelist towers stand in the four quadrants around the crossing', () => {
  withModel((model) => {
    const quadrants = new Set<string>();
    for (const evangelist of EVANGELISTS) {
      const base = bounds(part(model, `c07-${evangelist}-base`));
      const x = inMetres(base.min.x + base.max.x) / 2;
      const z = inMetres(base.min.z + base.max.z) / 2;
      quadrants.add(`${Math.sign(x)}/${Math.sign(z)}`);
      assert.ok(Math.abs(inMetres(base.min.y) - 45) < 0.6,
        `${evangelist} tower springs from the 45 m crossing level`);
      assert.ok(Math.hypot(x, z) > 13 && Math.hypot(x, z) < 15,
        'the four evangelist towers sit on the crossing piers around the 15 m crossing square');
    }
    assert.equal(quadrants.size, 4, 'Mark, Matthew, Luke and John occupy four different quadrants');
  });
});

test('sagrada: the Jesus tower is crowned by the 17 m seven-piece cross, 13.5 m across', () => {
  withModel((model) => {
    const cross = part(model, 'c09-cross-seven-pieces');
    assert.equal(cross.userData.pieceCount, 7);
    const b = bounds(cross);
    assert.ok(Math.abs(inMetres(b.max.y - b.min.y) - 17) < 0.5, 'terminal cross rises 17 m');
    assert.ok(inMetres(b.max.x - b.min.x) > 13 && inMetres(b.max.x - b.min.x) < 14,
      'cross span is 13.5 m');
    assert.ok(Math.abs(inMetres(b.max.x + b.min.x)) < 0.5, 'cross is centred on the tower axis');
    assert.ok(Math.abs(inMetres(b.max.y) - 172.5) < 0.4);
    const core = part(model, 'c09-cross-glazed-core');
    assert.ok(bounds(core).max.y < bounds(cross).max.y, 'the glazed core sits inside the cross');
  });
});

test('sagrada: the twelve-point Mary star spans 7.5 m and is the highest point of the north tower', () => {
  withModel((model) => {
    const star = part(model, 'c08-mary-twelve-point-star');
    const position = star.geometry.getAttribute('position') as THREE.BufferAttribute;
    let radius = 0;
    for (let i = 0; i < position.count; i++) {
      const x = inMetres(position.getX(i));
      const z = inMetres(position.getZ(i)) + 22.5;
      radius = Math.max(radius, Math.hypot(x, z));
    }
    assert.ok(Math.abs(radius * 2 - 7.5) < 0.25, `star diameter ${radius * 2} m`);
    assert.ok(Math.abs(inMetres(bounds(star).max.y) - 138) < 0.5);
    const below = bounds(part(model, 'c08-mary-stone-panels'));
    assert.ok(below.max.y < bounds(star).min.y, 'the star crowns the shaft');
    const b = bounds(star);
    assert.ok(inMetres(b.min.z) < -20, 'Mary tower is on the north side (-Z)');
  });
});

test('sagrada: the four facades keep their east, west, south and north orientation', () => {
  withModel((model) => {
    const tree = bounds(part(model, 'c03-tree-of-life'));
    const doors = bounds(part(model, 'c04-bronze-doors'));
    const glory = bounds(part(model, 'c05-glory-construction'));
    const apse = bounds(part(model, 'c01-seven-apse-chapels'));
    assert.ok(inMetres(tree.min.x) > 30, 'Nativity faces east (+X)');
    assert.ok(inMetres(doors.max.x) < -26.5 && inMetres(doors.min.x) > -29.6,
      'Passion faces west (-X) and its bronze doors sit recessed 2.6 m inside the 3 m wall');
    assert.ok(inMetres(glory.min.z) > 43, 'Glory faces south (+Z)');
    assert.ok(inMetres(apse.max.z) < -22, 'apse closes the north (-Z)');
    assert.ok(inMetres(glory.max.y) < 25, 'Glory is the low, unfinished stone front');
  });
});

test('sagrada: the stone roof has tiled slopes, ridges and trencadis fruit finials', () => {
  withModel((model) => {
    const roofs = part(model, 'c02-aisle-and-transept-stone-roofs');
    const courses = part(model, 'c02-roof-tile-courses');
    const fruit = part(model, 'c02-trencadis-ridge-fruit');
    assert.ok(courses.geometry.getAttribute('position').count > 1000, 'tile courses are modelled');
    assert.ok(inMetres(bounds(fruit).max.y) > 56, 'fruit finials top the nave ridge');
    assert.equal((fruit.material as THREE.MeshStandardMaterial).color.getHex(), 0xb87c2e);

    const ray = new THREE.Raycaster();
    const roofAt = (x: number, z: number) => {
      ray.set(new THREE.Vector3(x * METRE, 60, z * METRE), new THREE.Vector3(0, -1, 0));
      const [hit] = ray.intersectObject(roofs, false);
      assert.ok(hit, `roof hit at ${x}, ${z}`);
      return inMetres(hit.point.y);
    };
    const left = roofAt(-16, 20);
    const right = roofAt(16, 20);
    assert.ok(Math.abs(left - right) < 0.2, 'aisle slopes mirror across the nave');
    assert.ok(left > 29 && left < 34, 'outer aisle roof rises from its 27.2 m eave towards the inner aisle wall');
    assert.ok(roofAt(0, 20) > roofAt(8, 20), 'nave ridge is above the clerestory slope');
  });
});
