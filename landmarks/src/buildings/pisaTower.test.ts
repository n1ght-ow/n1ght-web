import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';
import { keepPisaCameraOutside } from './pisaTower';

test('Pisa has through openings in the portal, vault bays and both belfry tiers', () => {
  const model = buildArchitectureModel('pisa-tower');
  const range = new THREE.Box3().setFromObject(model.root);
  assert.ok(range.max.y > 7.04 && range.max.y < 7.19);
  assert.ok(Math.abs(range.min.y) < .15);

  const eastRay = new THREE.Raycaster();
  const cast = (angle: number, y: number, centre = 0) => {
    eastRay.set(
      new THREE.Vector3(centre + 2 * Math.sin(angle), y, 2 * Math.cos(angle)),
      new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle)),
    );
  };
  const part = (name: string) => {
    const mesh = model.root.getObjectByName(name);
    assert.ok(mesh instanceof THREE.Mesh, name);
    return mesh;
  };

  const basement = part('Order I / ashlar wall and entrance jambs');
  const portalAngle = Math.PI / 15;
  cast(portalAngle, .25);
  assert.ok(eastRay.intersectObject(basement)[0].distance > 2, 'near doorway is open through the wall');
  cast(portalAngle + Math.PI * 2 / 15, .25);
  assert.ok(eastRay.intersectObject(basement)[0].distance < 1.1, 'adjacent bay is a blind arch');

  const starts = [10.6, 16.4, 22.25, 28.18, 34.02, 39.78];
  const offsets = [.78, 1.29, 1.87, 2.45, 2.87, 3.24];
  for (const [i, start] of starts.entries()) {
    const order = i + 2;
    const y = start / 8 + .22;
    const x = offsets[i] / 8;
    const columns = part(`Order ${order} / 30 columns`);
    const arches = part(`Order ${order} / 30 open arches and two-step archivolts`);
    for (let bay = 0; bay < 30; bay++) {
      const angle = bay * Math.PI / 15;
      cast(angle, y, x);
      assert.equal(eastRay.intersectObject(arches).length, 0);
      assert.equal(eastRay.intersectObject(columns).length, 0, 'space between columns');
      cast(angle + Math.PI / 30, y, x);
      assert.ok(eastRay.intersectObject(columns).length > 0, 'column at the spring axis');
    }
  }

  const belfry = part('Order VIII / six bell arches and six high openings');
  cast(0, 6.37, .51);
  assert.equal(eastRay.intersectObject(belfry).length, 0, 'deep low opening at both ends');
  cast(Math.PI / 6, 6.37, .51);
  assert.ok(eastRay.intersectObject(belfry)[0].distance < 1.4, 'clerestory has a solid lower wall');
  cast(Math.PI / 6, 6.65, .51);
  assert.equal(eastRay.intersectObject(belfry).length, 0, 'sky visible through high openings');

  eastRay.set(new THREE.Vector3(.5, 9, 0), new THREE.Vector3(0, -1, 0));
  assert.equal(eastRay.intersectObject(part('Order VIII / twelve columns and open coping')).length, 0);
  model.dispose();
});

test('close orbit keeps the lens outside Pisa and allows a vertical view into the open belfry', () => {
  const side = new THREE.Vector3(.60, 3, .24);
  assert.equal(keepPisaCameraOutside(side), true);
  assert.ok(side.z > .55 && side.x > .6);
  const top = new THREE.Vector3(.52, 6.99, .18);
  assert.equal(keepPisaCameraOutside(top), true);
  assert.equal(top.y, 7.28);
  assert.equal(keepPisaCameraOutside(top), false);
});
