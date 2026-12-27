import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from '../architectureBuilders';

// 2025 reality anchors: Danube long elevation (Kilyann Le Hen, CC BY 4.0) and
// Kossuth Square east entrance (A.Donaire2005, CC BY 4.0); local crops in
// artifacts/landmarks/local/optimization-20261223/hungarian-parliament/.
const PREFIX = 'hungarian-parliament:';

type ParliamentModel = ReturnType<typeof buildArchitectureModel>;

function withParliament(run: (root: THREE.Group, model: ParliamentModel, meshes: THREE.Mesh[]) => void) {
  const model = buildArchitectureModel('hungarian-parliament');
  try {
    model.root.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    model.root.traverse((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object);
    });
    run(model.root, model, meshes);
  } finally {
    model.dispose();
  }
}

function named(root: THREE.Group, id: string): THREE.Mesh {
  const object = root.getObjectByName(PREFIX + id);
  assert.ok(object instanceof THREE.Mesh, `missing mesh ${id}`);
  return object;
}

/** First ray hit across the whole model, used to prove what a viewer actually sees. */
function firstHit(meshes: THREE.Mesh[], origin: [number, number, number], direction: [number, number, number]) {
  const raycaster = new THREE.Raycaster();
  raycaster.set(new THREE.Vector3(...origin), new THREE.Vector3(...direction).normalize());
  const hit = raycaster.intersectObjects(meshes, false)[0];
  assert.ok(hit, `ray from ${origin.join(',')} should hit the model`);
  return hit;
}

test('两面长立面的上两层改成双联窗：每跨两个真窗孔、中央石垛保留、玻璃退进 0.084', () => {
  withParliament((root, _model, meshes) => {
    const frames = named(root, 'c03-c09-lancet-frames-tracery-and-sills');
    assert.equal(frames.userData.pairedWindowGroups, 285,
      '两个上层开间跨数应与生成的双联窗组数一致');
    assert.ok(frames.geometry.getAttribute('position').count > 300000);

    // First 5-bay block of the Danube elevation: bay i=2 is centred on x=4.59.
    for (const [y, offset] of [[1.0, .035256], [.7, .043392]] as const) {
      for (const side of [-1, 1]) {
        const hit = firstHit(meshes, [4.59 + side * offset, y, 3], [0, 0, -1]);
        assert.equal(hit.object.name, PREFIX + 'c09-inset-glazing',
          `river bay tier at y=${y} side ${side} is an open light, not wall`);
        assert.ok(Math.abs(hit.point.z - 1.048) < .004, 'river glazing sits 0.084 behind the facade plane');
      }
      // The stone mullion between the two lights must remain solid.
      const mullion = firstHit(meshes, [4.59, y, 3], [0, 0, -1]);
      assert.equal(mullion.object.name, PREFIX + 'c02-four-storey-envelope-and-courtyard-outline',
        `centre of the river bay at y=${y} stays a stone mullion`);
      assert.ok(mullion.point.z > 1.10);
    }

    // The square-facing long facade carries the same pairing, seen from -Z.
    for (const side of [-1, 1]) {
      const hit = firstHit(meshes, [4.59 + side * .035256, 1.0, -3], [0, 0, 1]);
      assert.equal(hit.object.name, PREFIX + 'c09-inset-glazing');
      assert.ok(Math.abs(hit.point.z + .710) < .004, 'square glazing also sits behind its reveal');
    }
    const squareMullion = firstHit(meshes, [4.59, 1.0, -3], [0, 0, 1]);
    assert.equal(squareMullion.object.name, PREFIX + 'c02-four-storey-envelope-and-courtyard-outline');
  });
});

test('东入口门券山花降到上层窗下，三组双联高窗（六扇玻璃）完整露出', () => {
  withParliament((root, _model, meshes) => {
    const glazing = named(root, 'c04-east-upper-inset-glazing');
    assert.equal(glazing.userData.twoLightGroups, 3);
    assert.equal(glazing.userData.lightsPerGroup, 2);
    assert.ok(glazing.geometry.getAttribute('position').count > 900, 'six lights replace the three single panes');

    for (const bay of [-.366, 0, .366]) {
      for (const side of [-1, 1]) {
        const light = firstHit(meshes, [bay + side * .0705, 1.1, -6], [0, 0, 1]);
        assert.equal(light.object.name, PREFIX + 'c04-east-upper-inset-glazing',
          `east upper bay ${bay} side ${side} shows glass, not a covering gable`);
        assert.ok(Math.abs(light.point.z + 3.106) < .006, 'east upper glass keeps its 0.169 reveal');
      }
      const centre = firstHit(meshes, [bay, 1.1, -6], [0, 0, 1]);
      assert.equal(centre.object.name, PREFIX + 'c04-three-east-portal-reveals',
        `bay ${bay} keeps a stone mullion at its centre`);
      assert.ok(centre.point.z > -3.26,
        'the old portal pediment (front face at z=-3.333) no longer stands in front of the windows');
    }

    // Old pediment band at y=1.45 used to cover the window head; only the
    // crown gables above 1.383 may stand there now, never the portal pediment.
    for (const bay of [-.366, 0, .366]) {
      const above = firstHit(meshes, [bay + .07, 1.45, -6], [0, 0, 1]);
      assert.ok(above.point.z > -3.30,
        'no pediment relief remains on the old z=-3.333 plane above the lowered gable apex');
    }
  });
});

test('科苏特广场东立面两侧各有一个贯通下三层的圆拱侧入口，内衬深色且有厚度', () => {
  withParliament((root, _model, meshes) => {
    const frames = named(root, 'c03-c09-lancet-frames-tracery-and-sills');
    assert.equal(frames.userData.sideEntrances, 2);
    const voids = named(root, 'c04-east-side-arch-voids');
    assert.equal(voids.userData.sideEntrances, 2);
    assert.ok(voids.geometry.getAttribute('position').count > 400);

    const facadeZ = 1.47 - 123 / 26 + .137; // east flank facade plane
    for (const side of [-1, 1]) {
      const centreX = side * (.949 + .836 / 3); // outer bay of the 3-bay flank
      for (const y of [.28, .50, .70]) {
        const hit = firstHit(meshes, [centreX, y, -6], [0, 0, 1]);
        assert.equal(hit.object.name, PREFIX + 'c04-east-side-arch-voids',
          `side ${side} arch at y=${y} is a real dark opening through the three lower tiers`);
        assert.ok(hit.point.z > facadeZ && hit.point.z < facadeZ + .11,
          'the void liner sits just behind the 0.106 wall, giving the arch depth');
      }
      // Above the crown of the arch the facade resumes as solid stone.
      const above = firstHit(meshes, [centreX, .95, -6], [0, 0, 1]);
      assert.notEqual(above.object.name, PREFIX + 'c04-east-side-arch-voids',
        'arch crown ends below the top window tier');
      // Outside the arch jamb the wall is still there.
      const jamb = firstHit(meshes, [centreX + .14, .5, -6], [0, 0, 1]);
      assert.notEqual(jamb.object.name, PREFIX + 'c04-east-side-arch-voids');
    }
  });
});

test('双联窗与侧入口改动后仍保持 4 层以上拆解、材质和包围盒不破', () => {
  withParliament((root, model) => {
    let meshes = 0;
    let vertices = 0;
    root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        meshes++;
        vertices += object.geometry.getAttribute('position').count;
        assert.ok(object.material instanceof THREE.MeshStandardMaterial);
        assert.ok(object.material.userData.pbrSurface, 'every new part keeps PBR surface metadata');
      }
    });
    assert.equal(meshes, 40, 'one added dark liner mesh keeps the model well under the 160 budget');
    assert.ok(vertices < 1400000, 'vertex growth from the paired tracery stays bounded');
    const envelope = new THREE.Box3().setFromObject(named(root, 'c02-four-storey-envelope-and-courtyard-outline'));
    assert.ok(envelope.min.y > -.16 && envelope.min.y < .16);
    assert.ok(Math.abs((envelope.max.x - envelope.min.x) * 26 - 268) < .2, 'the 268 m long axis is intact');
    const layers = new Set(model.explodables.map((part) => part.explodeVec.y.toFixed(2)));
    assert.ok(layers.size >= 4, 'foundation/structure/facade/crown/dome explosion layers remain');
    // Deep entrance liners stay in the same explode group as the facade.
    const liner = named(root, 'c04-east-side-arch-voids');
    const frames = named(root, 'c03-c09-lancet-frames-tracery-and-sills');
    const vecOf = (object: THREE.Object3D) => {
      const part = model.explodables.find((entry) => entry.object === object);
      assert.ok(part, 'mesh must be registered for explosion');
      return part.explodeVec.toArray().join(',');
    };
    assert.equal(vecOf(liner), vecOf(frames), 'the dark void liner explodes with its facade');
  });
});



