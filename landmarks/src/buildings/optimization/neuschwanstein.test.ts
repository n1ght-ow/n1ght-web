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

function rayHits(objects: THREE.Object3D[], origin: THREE.Vector3, direction: THREE.Vector3, far = 1) {
  return new THREE.Raycaster(origin, direction, 0, far).intersectObjects(objects, false);
}

test('West loggia slate roof sheds outward and seats on the new top cornice', () => {
  withModel((model) => {
    const loggia = named(model, 'c09-west-two-storey-open-loggia');
    const cornice = named(model, 'c09-loggia-roof-cornice');
    const slates = named(model, 'c08-slate-roof-planes');
    const wall = bounds(loggia);
    const joint = bounds(cornice);
    // the stone bed mould wraps the very top of the open arcade wall.
    assert.ok(joint.max.y > wall.max.y - .01 && joint.min.y < wall.max.y - .01,
      'cornice band meets the top of the loggia wall instead of floating below it');
    assert.ok(joint.min.x < wall.min.x,
      'cornice projects beyond the arcade face to carry the eave');
    const probe = cornice.userData.joint as { eave: number[]; inner: number[] };
    const down = new THREE.Vector3(0, -1, 0);
    const outer = rayHits([slates], new THREE.Vector3(probe.eave[0], probe.eave[1] + 1.4, probe.eave[2]), down, 2);
    assert.ok(outer.length > 0, 'the westward eave of the loggia roof exists above the cornice');
    const inner = rayHits([slates], new THREE.Vector3(probe.inner[0], probe.inner[1] + 1.4, probe.inner[2]), down, 2);
    assert.ok(inner.length > 0, 'the sloping slate is present a little way back from the eave');
    assert.ok(inner[0].point.y > outer[0].point.y + .001,
      'roof falls outward to the west (used to tilt up and open a slot)');
    // A horizontal probe just above the cornice top would have passed through
    // the old open slot; the lowered eave now blocks it.
    const slot = rayHits([slates],
      new THREE.Vector3(probe.eave[0] - .4, joint.max.y + .004, probe.eave[2]),
      new THREE.Vector3(1, 0, 0), .8);
    assert.ok(slot.length > 0, 'no daylight slot between the eave and the cornice');
    assert.ok(slot[0].point.x < probe.eave[0] + .05, 'the first hit is the loggia roof itself, not the palace wall');
  });
});

test('East gatehouse shoulders carry a crenellated limestone parapet on both fronts', () => {
  withModel((model) => {
    const parapet = named(model, 'c06-gatehouse-crenellated-parapet');
    const gate = named(model, 'c06-gatehouse-open-passage');
    const court = named(model, 'c06-gatehouse-courtyard-limestone');
    assert.deepEqual(parapet.userData.parapet.merlons, 12);
    assert.equal(parapet.userData.parapet.perFace, 6);
    const eave = gate.userData.eave as number;
    const box = bounds(parapet);
    assert.ok(box.min.y >= eave - .001 && box.min.y < eave + .02,
      'battlement springs from the eave, not mid-wall');
    assert.ok(box.max.y > eave + .04, 'merlons break the roof cornice line');
    assert.ok(box.min.x < bounds(court).min.x && box.max.x > bounds(gate).max.x,
      'parapet wraps the brick approach front and the limestone courtyard front');
    // real merlons and gaps: probes above the cornice find stone only on the merlons
    const xEast = box.max.x - .02;
    const zMerlon = (-.22 + 11.0) / 20;
    const zGap = (-.22 + 9.925) / 20;
    const down = new THREE.Vector3(0, -1, 0);
    const onMerlon = rayHits([parapet], new THREE.Vector3(xEast, eave + .10, zMerlon), down, .065);
    const inGap = rayHits([parapet], new THREE.Vector3(xEast, eave + .10, zGap), down, .065);
    assert.ok(onMerlon.length > 0, 'the raised merlon is a real block above the shoulder');
    assert.equal(inGap.length, 0, 'the embrasure between two merlons is open above the coping');
    const light = parapet.material as THREE.MeshStandardMaterial;
    assert.ok(light.color.r > .8, 'pale limestone, matching the gable pinnacles');
  });
});

test('Gate approach ramp has flanking stone parapets and keeps the carriageway clear', () => {
  withModel((model) => {
    const ramp = named(model, 'c06-approach-ramp-parapets');
    const gate = named(model, 'c06-gatehouse-open-passage');
    assert.equal(ramp.userData.count, 11);
    const box = bounds(ramp);
    const gateBox = bounds(gate);
    assert.ok(box.max.x > gateBox.max.x + .3, 'parapets run east down the approach ramp');
    assert.ok(box.min.x < gateBox.min.x, 'the approach curves beyond the north tower');
    assert.ok(box.max.y < (gate.userData.eave as number), 'parapets stay below the gatehouse eave');
    assert.ok(box.max.y - box.min.y > .03, 'a low cheek wall, not a line');
    const mid = new THREE.Vector3(gateBox.max.x + .11, (box.min.y + box.max.y) / 2, 0);
    const forward = rayHits([ramp], mid, new THREE.Vector3(0, 0, 1), .14);
    assert.equal(forward.length, 0, 'nothing crosses the centre of the ramp');
    const reachesSide = rayHits([ramp], mid, new THREE.Vector3(0, 0, 1), .5);
    assert.ok(reachesSide.length > 0, 'the ramp is walled on its south flank');
    const back = rayHits([ramp], mid, new THREE.Vector3(0, 0, -1), .5);
    assert.ok(back.length > 0, 'the ramp is walled on its north flank');
    const turn = new THREE.Vector3(gateBox.max.x + .25, mid.y, 0);
    assert.equal(rayHits([ramp], turn, new THREE.Vector3(0, 0, -1), .7).length, 0);
  });
});

test('Previous-round copper dormers, corbels and chimneys survive the new work', () => {
  withModel((model) => {
    const dormers = named(model, 'c08-palas-roof-wall-dormers');
    const info = dormers.userData.dormers as Array<{ count: number }>;
    assert.equal(info.reduce((sum, item) => sum + item.count, 0), 17, 'seventeen copper-hooded gablets');
    assert.equal(named(model, 'c08-palas-dormer-scroll-crests').userData.ornaments, 34,
      'seventeen ring-and-bead crest pairs');
    assert.equal((named(model, 'c08-palas-roof-chimneys').userData.chimneys as unknown[]).length, 5);
    const frieze = named(model, 'c08-palas-eave-corbel-arcade').userData.friezes as Array<{ count: number }>;
    assert.equal(frieze.reduce((sum, item) => sum + item.count, 0), 108, 'corbel pairs stay on all four long facades');
  });
});
