import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

type Built = ReturnType<typeof buildArchitectureModel>;

function withModel(run: (model: Built) => void) {
  const model = buildArchitectureModel('neuschwanstein');
  try {
    model.root.updateWorldMatrix(true, true);
    run(model);
  } finally {
    model.dispose();
  }
}

function named(model: Built, name: string): THREE.Mesh {
  const object = model.root.getObjectByName('neuschwanstein:' + name);
  assert.ok(object instanceof THREE.Mesh, `missing mesh neuschwanstein:${name}`);
  return object;
}

function bounds(object: THREE.Object3D): THREE.Box3 {
  return new THREE.Box3().setFromObject(object);
}

function standard(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial);
  return mesh.material;
}

function rayHits(objects: THREE.Object3D[], origin: THREE.Vector3, direction: THREE.Vector3, far = 2) {
  const ray = new THREE.Raycaster(origin, direction, 0, far);
  return ray.intersectObjects(objects, false);
}

test('Palas keeps two staggered palace blocks whose steep copper roofs rise approximately 49-51 degrees', () => {
  withModel((model) => {
    const roofs = named(model, 'c08-palas-steep-roofs');
    const blocks = roofs.userData.palasRoofs as Array<{
      id: string; width: number; length: number; eave: number; rise: number; yaw: number;
    }>;
    assert.equal(blocks.length, 2, 'two connected palace volumes');
    assert.deepEqual(blocks.map((block) => block.id), ['throne', 'residence']);
    const position = roofs.geometry.getAttribute('position');
    const normal = roofs.geometry.getAttribute('normal');
    const pitches = new Set<number>();
    for (let i = 0; i < position.count; i++) {
      const direction = new THREE.Vector3().fromBufferAttribute(normal, i).transformDirection(roofs.matrixWorld);
      const pitch = THREE.MathUtils.radToDeg(Math.acos(Math.abs(direction.y)));
      if (pitch > 1 && pitch < 89) pitches.add(Math.round(pitch));
    }
    assert.deepEqual([...pitches].sort(), [40, 42, 48, 50]);
    assert.ok(Math.abs(blocks[0].yaw - blocks[1].yaw) > .15);
    for (const block of blocks) {
      const pitch = THREE.MathUtils.radToDeg(Math.atan2(block.rise, block.width / 2));
      assert.ok(pitch >= 48 && pitch <= 52, `${block.id} roof pitch ${pitch.toFixed(1)}°`);
    }
    const throne = blocks.find((block) => block.id === 'throne')!;
    const residence = blocks.find((block) => block.id === 'residence')!;
    assert.ok(residence.length > throne.length * 1.4, 'the residence wing is the longer of the two blocks');
    assert.ok(throne.eave > residence.eave, 'the throne block steps up above the residence eave');
    assert.ok(throne.eave + throne.rise > residence.eave + residence.rise);
    // 65 m north tower remains the apex; the ridge tops must stay below it.
    const north = bounds(named(model, 'c03-north-stair-tower-slate-cone'));
    assert.ok(bounds(roofs).max.y < north.max.y - .3, 'ridge line stays far below the north tower tip');
  });
});

test('Palas roof dormers are the small copper-hooded gablets, not the invented giant white wall gables', () => {
  withModel((model) => {
    const bodies = named(model, 'c08-palas-roof-wall-dormers');
    const hoods = named(model, 'c08-palas-dormer-copper-hoods');
    const glazing = named(model, 'c08-palas-dormer-glazing');
    const roofs = named(model, 'c08-palas-steep-roofs');
    const blocks = roofs.userData.palasRoofs as Array<{ id: string; width: number; length: number; eave: number; rise: number }>;
    const info = bodies.userData.dormers as Array<{ block: string; count: number; width: number; peak: number }>;
    assert.equal(info.length, 2);
    for (const record of info) {
      const block = blocks.find((candidate) => candidate.id === record.block)!;
      assert.ok(record.count >= 5 && record.count <= 12, `${record.block} has a dense dormer row`);
      assert.ok(record.width < .11, `single dormer ${record.width.toFixed(3)} (world units) stays a small gablet`);
      assert.ok(record.peak < block.rise * .5 / 20,
        `${record.block} dormers peak below half the roof rise`);
    }
    // Compare the dormer tops to the actual roof bands.
    const bodyBox = bounds(bodies);
    assert.ok(bodyBox.max.y < 2.55 && bodyBox.max.y > 2.4, `dormer stone heads stop low (${bodyBox.max.y.toFixed(2)})`);
    assert.ok(glazing && bodyBox.min.y > bounds(roofs).min.y + .1);
    const glazingBox = bounds(glazing);
    assert.ok(glazingBox.min.z < -.1 && glazingBox.max.z > .1, 'dormer windows exist on both long roof slopes');
    const copper = standard(hoods).color;
    const roofCopper = standard(roofs).color;
    assert.ok(copper.r > copper.b * 1.4, 'hoods are warm weathered copper, not slate');
    assert.ok(copper.r > roofCopper.r, 'the dormer hoods stand out against the darkened copper sheets');
    assert.ok(standard(hoods).metalness > standard(bodies).metalness + .2,
      'copper hoods still read as metal against the limestone gablets');
  });
});

test('Every Palas roof dormer carries the copper scroll crest that breaks its silhouette', () => {
  withModel((model) => {
    const crests = named(model, 'c08-palas-dormer-scroll-crests');
    const hoods = named(model, 'c08-palas-dormer-copper-hoods');
    const dormers = named(model, 'c08-palas-roof-wall-dormers');
    const info = dormers.userData.dormers as Array<{ count: number }>;
    const total = info.reduce((sum, record) => sum + record.count, 0);
    assert.equal(crests.userData.ornaments, total * 2, 'every dormer gets a scroll ring and a finial bead');
    const crestBox = bounds(crests);
    const hoodBox = bounds(hoods);
    assert.ok(crestBox.max.y >= hoodBox.max.y - .02, 'scroll crest sits at the very top of the hood');
    const crestFinish = standard(crests);
    assert.ok(crestFinish.metalness >= .2 && crestFinish.roughness <= .6,
      'the copper scroll keeps a metallic weathered-copper finish');
    assert.equal(crestFinish.color.getHex(), standard(hoods).color.getHex(),
      'the copper scroll matches the dormer hood');
  });
});

test('Banded stone chimneys rise above both Palas roof ridges and are capped with paired flues', () => {
  withModel((model) => {
    const chimneys = named(model, 'c08-palas-roof-chimneys');
    const caps = named(model, 'c08-palas-chimney-caps');
    const flues = named(model, 'c08-palas-chimney-flues');
    const roofs = named(model, 'c08-palas-steep-roofs');
    const list = chimneys.userData.chimneys as Array<{ block: string; x: number; z: number; top: number }>;
    assert.equal(list.length, 5, 'two chimneys on the throne block and three on the residence');
    assert.deepEqual([...new Set(list.map((item) => item.block))].sort(), ['residence', 'throne']);
    assert.ok(list.filter((item) => item.block === 'throne').length >= 2);
    assert.ok(list.filter((item) => item.block === 'residence').length >= 2);
    const roofBox = bounds(roofs);
    assert.ok(bounds(chimneys).max.y > roofBox.max.y + .08, 'chimney shafts rise clearly above the copper ridge');
    assert.ok(bounds(chimneys).min.y > roofBox.min.y + .5, 'chimneys start up on the roof, not beside the wall');
    assert.ok(bounds(caps).max.y > bounds(chimneys).max.y - .01, 'moulded cap crowns the stone shaft');
    assert.ok(bounds(flues).max.y > bounds(caps).max.y, 'iron flues top the chimney cap');
    const pale = standard(chimneys).color;
    assert.ok(pale.r > .5 && pale.g > .45 && pale.b > .35, 'chimneys use the pale limestone, not copper');
  });
});

test('Both long Palas facades carry a continuous arcaded corbel frieze right below the eave', () => {
  withModel((model) => {
    const frieze = named(model, 'c08-palas-eave-corbel-arcade');
    const blocks = named(model, 'c08-palas-steep-roofs').userData.palasRoofs as Array<{ id: string; eave: number; rise: number; width: number; length: number }>;
    const info = frieze.userData.friezes as Array<{ block: string; side: number; count: number }>;
    assert.equal(info.length, 4, 'two long facades on each of the two palace blocks');
    for (const block of blocks) {
      for (const side of [-1, 1]) {
        const record = info.find((item) => item.block === block.id && item.side === side);
        assert.ok(record, `${block.id} ${side} frieze`);
        assert.ok(record.count >= 16, `${block.id} corbel row spans the full facade`);
        assert.ok(record.count >= block.length * 2 / 3, 'corbels are spaced along the whole facade');
      }
    }
    const box = bounds(frieze);
    const eave = Math.max(...blocks.map((block) => block.eave)) / 20;
    assert.ok(box.max.y <= eave + .01, 'frieze sits under the eave band, not above the roof line');
    assert.ok(box.min.y > eave - .25, 'frieze is right below the eave, not a separate storey band');
    assert.ok(box.min.z < -.3 && box.max.z > .3, 'present on both the north and south long walls');
    assert.ok(box.max.x - box.min.x > 2.5, 'follows the full length of the palace');
  });
});

test('Palas copper slopes show the long standing seams running from ridge to eave', () => {
  withModel((model) => {
    const seams = named(model, 'c08-palas-standing-seams');
    const roofs = named(model, 'c08-palas-steep-roofs');
    const roofBox = bounds(roofs);
    const box = bounds(seams);
    assert.ok(box.max.y >= roofBox.max.y - .01, 'seams reach the ridge');
    assert.ok(box.min.y <= roofBox.min.y + .08, 'seams run down to the eave');
    assert.ok(box.min.z < -.3 && box.max.z > .3, 'seams on both roof slopes');
    assert.ok(seams.geometry.getAttribute('position').count > 1500, 'dozens of seam ribs, not two token lines');
    const seamFinish = standard(seams);
    const roofCopper = standard(roofs).color;
    assert.ok(seamFinish.metalness >= .2, 'standing seams remain sheet metal on the copper roof');
    assert.ok(seamFinish.color.b > seamFinish.color.r && roofCopper.r > seamFinish.color.r,
      'cool sheet-metal seams read separately against the warm copper roof');
    assert.notEqual(seamFinish.color.getHex(), roofCopper.getHex(),
      'the standing seams stay a distinct material from the copper roof');
  });
});

test('The south stair tower rises above the Palas ridge and still stays below the north tower', () => {
  withModel((model) => {
    const roofs = named(model, 'c08-palas-steep-roofs');
    const southCone = named(model, 'c04-south-stair-tower-slate-cone');
    const southShaft = named(model, 'c04-south-stair-tower-shaft-and-taper');
    const north = named(model, 'c03-north-stair-tower-slate-cone');
    const ridge = bounds(roofs).max.y;
    const southTop = Math.max(bounds(southCone).max.y, bounds(southShaft).max.y);
    const northTop = bounds(north).max.y;
    assert.ok(southTop > ridge + .15, 'south stair turret overtops the ridge in the Marienbrücke view');
    assert.ok(southTop < northTop - .1, 'north tower still dominates the skyline');
    assert.ok(bounds(southCone).max.y > bounds(southShaft).max.y, 'the slate cone is the tower top');
  });
});

test('West gable carries the spear-armed knight and east gable the lion above their gable apexes', () => {
  withModel((model) => {
    const knight = named(model, 'c08-palas-west-gable-knight');
    const lion = named(model, 'c08-palas-east-gable-lion');
    const gables = {
      knight: knight.userData.gable as { apex: number },
      lion: lion.userData.gable as { apex: number },
    };
    const knightBox = bounds(knight);
    const lionBox = bounds(lion);
    assert.ok(knightBox.min.y >= gables.knight.apex - .005, 'knight stands on the west gable apex');
    assert.ok(lionBox.min.y >= gables.lion.apex - .005, 'lion stands on the east gable apex');
    assert.ok(knightBox.max.y - knightBox.min.y > .1, 'knight silhouette is a real figure, not a bead');
    assert.ok(knightBox.max.y - knightBox.min.y > (lionBox.max.y - lionBox.min.y) * 1.5,
      'the knight with spear is taller than the crouching lion');
    const knightCenter = knightBox.getCenter(new THREE.Vector3());
    const lionCenter = lionBox.getCenter(new THREE.Vector3());
    assert.ok(knightCenter.x < lionCenter.x, 'knight on the west end, lion on the east end');
    assert.ok(standard(knight).metalness > .2 && standard(lion).metalness > .2, 'dark bronze ornaments');
  });
});

test('Upper Palas windows are true biforia: the centre colonnette stands in front of the glazing', () => {
  withModel((model) => {
    const trim = named(model, 'c11-stone-jambs-columns-and-sills');
    const probes = trim.userData.biforiumProbes as Array<{ center: number[]; outward: number[] }>;
    assert.ok(Array.isArray(probes) && probes.length >= 6, 'paired windows on several different facades');
    let hitMullion = 0;
    for (const probe of probes) {
      const center = new THREE.Vector3(...probe.center);
      const outward = new THREE.Vector3(...probe.outward).normalize();
      const origin = center.clone().addScaledVector(outward, .5);
      const hits = rayHits([trim], origin, outward.clone().negate(), .8);
      if (hits.length > 0 && hits[0].distance < .55) hitMullion++;
    }
    assert.equal(hitMullion, probes.length, 'every inspected biforium is split by a stone mullion');
    assert.ok((trim.userData.biforiumMullions as number) >= 20, 'the paired window system is repeated over the palace');
  });
});

test('Palas upper windows are split by biforium mullions rather than being blank single openings', () => {
  withModel((model) => {
    const trim = named(model, 'c11-stone-jambs-columns-and-sills');
    const glazing = named(model, 'c11-recessed-leaded-glazing');
    const probes = trim.userData.biforiumProbes as Array<{ center: number[]; outward: number[] }>;
    const probe = probes[0];
    const center = new THREE.Vector3(...probe.center);
    const outward = new THREE.Vector3(...probe.outward).normalize();
    const origin = center.clone().addScaledVector(outward, .5);
    const all = rayHits([trim, glazing], origin, outward.clone().negate(), 1.2);
    assert.ok(all.length > 0);
    assert.ok(all[0].object === trim, 'the stone colonnette is hit before the recessed leaded glass');
  });
});

test('Gatehouse east front is red brick while its courtyard-facing wall is pale yellow limestone', () => {
  withModel((model) => {
    const brick = named(model, 'c06-gatehouse-open-passage');
    const court = named(model, 'c06-gatehouse-courtyard-limestone');
    const brickColor = standard(brick).color;
    const courtColor = standard(court).color;
    assert.ok(brickColor.r > brickColor.g + .15 && brickColor.r > brickColor.b + .2, 'approach facade is red brick');
    assert.ok(courtColor.r > .6 && courtColor.b > .3 && courtColor.r - courtColor.b < .4,
      'courtyard facade is pale yellow limestone');
    assert.ok(courtColor.getHSL({ h: 0, s: 0, l: 0 }).l > brickColor.getHSL({ h: 0, s: 0, l: 0 }).l);
    const brickBox = bounds(brick);
    const courtBox = bounds(court);
    assert.ok(courtBox.getCenter(new THREE.Vector3()).x < brickBox.getCenter(new THREE.Vector3()).x - .1,
      'limestone skin faces west into the courtyard, brick faces east');
    assert.ok(courtBox.max.x < brickBox.max.x - .25, 'limestone wall sits at the rear of the gatehouse');
  });
});

test('Gatehouse crow-stepped gable carries a round clock dial above the gate arch', () => {
  withModel((model) => {
    const dial = named(model, 'c06-gatehouse-clock-dial');
    const metal = named(model, 'c06-gatehouse-clock-ring-and-hands');
    const clock = dial.userData.clock as { x: number; y: number; z: number; radius: number };
    const dialBox = bounds(dial);
    const gate = named(model, 'c06-gatehouse-open-passage');
    const gableTop = bounds(gate).max.y;
    const eave = gate.userData.eave as number;
    assert.ok(clock.y > eave && clock.y < gableTop, 'dial is on the gable, above the eave');
    const dialSize = dialBox.getSize(new THREE.Vector3());
    assert.ok(dialSize.y > .05 && dialSize.z > .05, 'dial is a real disc ~1.4 m across');
    assert.ok(dialBox.max.x < bounds(named(model, 'c06-gatehouse-courtyard-limestone')).min.x);
    assert.ok(dialSize.x < .002, 'dial lies flat on the lower courtyard facade');
    assert.ok(clock.radius > .03 && clock.radius < .06);
    const metalBox = bounds(metal);
    assert.ok(metalBox.max.y > dialBox.max.y || metalBox.min.y < dialBox.min.y,
      'dark ring and hands overlap the light dial');
    assert.ok(standard(dial).color.r > .8, 'pale stone dial face');
    assert.ok(standard(metal).metalness > .3, 'iron ring and hands');
  });
});

test('Gatehouse gable and cornice carry a row of small stone pinnacles distinct from the flanking stair towers', () => {
  withModel((model) => {
    const pinnacles = named(model, 'c06-gatehouse-gable-pinnacles');
    const gate = named(model, 'c06-gatehouse-open-passage');
    assert.equal(pinnacles.userData.count, 12, 'six step pairs plus two crown pinnacles');
    const box = bounds(pinnacles);
    assert.ok(box.min.y > (gate.userData.eave as number), 'all pinnacles sit above the gatehouse eave');
    assert.ok(box.max.y > bounds(gate).max.y, 'crown pinnacles break the gable silhouette');
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.z > .38 && size.x < .06, 'pinnacles spread along the broad gable but are tiny in footprint');
    // far smaller than the round flanking towers (diameter ~5 m)
    const tower = bounds(named(model, 'c06-gate-north-shaft-and-taper'));
    assert.ok(size.x < (tower.max.x - tower.min.x) / 3, 'pinnacles stay much slimmer than the stair towers');
  });
});

test('Gatehouse passage stays a genuine open arch through both gate walls', () => {
  withModel((model) => {
    const brick = named(model, 'c06-gatehouse-open-passage');
    const court = named(model, 'c06-gatehouse-courtyard-limestone');
    const origin = new THREE.Vector3(3.55, .825, -.011);
    const through = rayHits([brick, court], origin, new THREE.Vector3(-1, 0, 0), 1.1);
    assert.equal(through.length, 0, 'a level ray through the arched portal crosses both skins freely');
    const blocked = rayHits([brick, court], new THREE.Vector3(3.55, .825, .4), new THREE.Vector3(-1, 0, 0), 1.1);
    assert.ok(blocked.length > 0, 'the same ray at pier height/offset hits the wall');
  });
});

test('West loggia is open: ten arched bays (five per storey) with hit-testable openings and piers', () => {
  withModel((model) => {
    const loggia = named(model, 'c09-west-two-storey-open-loggia');
    assert.deepEqual(loggia.userData.bays, { storeys: 2, perStorey: 5 });
    const open = loggia.userData.openProbes as Array<{ center: number[]; outward: number[] }>;
    const piers = loggia.userData.pierProbes as Array<{ center: number[]; outward: number[] }>;
    assert.equal(open.length, 10);
    assert.equal(piers.length, 4);
    for (const probe of open) {
      const center = new THREE.Vector3(...probe.center);
      const outward = new THREE.Vector3(...probe.outward).normalize();
      const hits = rayHits([loggia], center.clone().addScaledVector(outward, .6), outward.clone().negate(), 1.5);
      assert.equal(hits.length, 0, 'an open loggia arch lets the probe ray pass through');
    }
    for (const probe of piers) {
      const center = new THREE.Vector3(...probe.center);
      const outward = new THREE.Vector3(...probe.outward).normalize();
      const hits = rayHits([loggia], center.clone().addScaledVector(outward, .6), outward.clone().negate(), 1.5);
      assert.ok(hits.length > 0, 'between two bays the wall pier blocks the ray');
    }
  });
});

test('West arcade columns stand between bays, with paired supports on the lower level', () => {
  withModel((model) => {
    const columns = named(model, 'c09-loggia-pier-colonettes');
    assert.equal(columns.userData.count, 16);
    const loggiaFace = named(model, 'c09-west-two-storey-open-loggia');
    const probes = loggiaFace.userData.openProbes as Array<{center: number[]; outward: number[]}>;
    for (const probe of probes) {
      const direction = new THREE.Vector3(...probe.outward).normalize();
      const from = new THREE.Vector3(...probe.center).addScaledVector(direction, .4);
      assert.equal(rayHits([columns], from, direction.negate(), .7).length, 0);
    }
    const box = bounds(columns);
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.y > .25, 'colonnettes span from sill to arch springing on both storeys');
    assert.ok(size.y < 1.0, 'colonnettes stop at the arch springing, not full height');
    const loggia = bounds(named(model, 'c09-west-two-storey-open-loggia'));
    assert.ok(box.min.y > loggia.min.y && box.max.y < loggia.max.y, 'columns fit inside the two-storey loggia');
    assert.ok(standard(columns).color.r > .8, 'pale stone colonnettes carry the arcade');
  });
});

test('North stair tower shows its round oculus and two arch-headed slit windows above the palace roof', () => {
  withModel((model) => {
    const windows = named(model, 'c03-north-tower-oculus-and-slit-windows');
    const info = windows.userData.windows as {
      oculus: { x: number; y: number; z: number; radius: number }; slits: number;
    };
    assert.equal(info.slits, 2);
    assert.ok(info.oculus.radius > .025 && info.oculus.radius < .05, 'oculus ~1.3 m diameter');
    const eave = bounds(named(model, 'c08-palas-steep-roofs')).min.y;
    const gallery = bounds(named(model, 'c03-north-stair-tower-slate-cone')).min.y - 3.62 / 20;
    assert.ok(info.oculus.y > eave && info.oculus.y < gallery, 'oculus is in the exposed shaft above the Palas roof');
    const box = bounds(windows);
    assert.ok(box.min.y > eave, 'all tower glazing sits above the roof line');
    assert.ok(box.max.y < gallery, 'slits stop below the crowning gallery');
    const material = standard(windows);
    assert.ok(material.color.r < .4 && material.roughness < .5, 'dark glazing in the stone shaft');
  });
});

test('North stair tower crown keeps its four gabled lucarnes and sixteen-bay arcaded gallery', () => {
  withModel((model) => {
    const cone = named(model, 'c03-north-stair-tower-slate-cone');
    assert.equal(cone.userData.lucarnes, 4, 'four lucarnes spaced around the conical roof');
    assert.equal(cone.userData.galleryBays, 16);
    const top = bounds(cone).max.y;
    const south = bounds(named(model, 'c04-south-stair-tower-slate-cone')).max.y;
    const square = bounds(named(model, 'c05-square-tower-and-overhanging-corbels')).max.y;
    assert.ok(top > south && top > square, 'north tower is the skyline apex');
    assert.ok(top > 3.8, 'north tower reaches the documented ~65 m proportion');
  });
});

test('Square tower watch room has three deep pointed recesses on each face', () => {
  withModel((model) => {
    const corbels = named(model, 'c05-square-tower-pointed-corbels');
    const tower = named(model, 'c05-square-tower-and-overhanging-corbels');
    assert.equal(corbels.userData.count, 12);
    assert.equal(corbels.userData.perFace, 3);
    const center = bounds(corbels).getCenter(new THREE.Vector3());
    const front = new THREE.Vector3(0, 0, -1);
    for (const x of [-2.23, 0, 2.23]) {
      const origin = new THREE.Vector3(center.x + x / 20, center.y, center.z + .4);
      assert.equal(rayHits([corbels], origin, front, .24).length, 0);
      origin.x += (x > 0 ? -1.115 : 1.115) / 20;
      assert.ok(rayHits([corbels], origin, front, .24).length > 0);
    }
    const box = bounds(corbels);
    const towerBox = bounds(tower);
    assert.ok(box.min.y > towerBox.min.y + (towerBox.max.y - towerBox.min.y) * .55,
      'corbels cluster at the top of the shaft');
    assert.ok(box.max.y < towerBox.max.y, 'pointed corbels stop beneath the lookout');
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.y > .2, 'the corbel arches are tall (several metres), not slits');
    assert.ok(size.x > (towerBox.max.x - towerBox.min.x) * .8 &&
      size.z > (towerBox.max.z - towerBox.min.z) * .8, 'corbels wrap all four faces of the square tower');
  });
});
