import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('White House keeps all eleven axes, an open colonnade, and the north fanlight', () => {
  const model = buildArchitectureModel('white-house');
  try {
    model.root.updateWorldMatrix(true, true);
    const residence = model.root.getObjectByName('white-house:c02-c07-residence-openings-and-stone-reveals');
    const fanlight = model.root.getObjectByName('white-house:c03-north-fanlight-glazing');
    const northColumns = model.root.getObjectByName(
      'white-house:c03-north-four-front-and-two-return-columns',
    );
    const lantern = model.root.getObjectByName('white-house:c03-portico-hanging-lantern-and-chain');
    const sash = model.root.getObjectByName('white-house:c07-sash-muntins');
    const dentils = model.root.getObjectByName('white-house:c07-window-dentils');
    const northDentils = model.root.getObjectByName('white-house:c03-north-portico-dentil-course');
    const southDentils = model.root.getObjectByName('white-house:c04-south-portico-dentil-course');
    assert.ok(residence, 'named main residence openings');
    assert.ok(fanlight, 'north-portico fanlight above the central door');
    assert.ok(northColumns, 'north-portico column batch');
    assert.ok(lantern, 'north-portico hanging lantern');
    assert.ok(sash, 'double-hung sash muntins');
    assert.ok(dentils, 'window pediment dentils');
    assert.ok(northDentils, 'north-portico dentils');
    assert.ok(southDentils, 'south-portico dentils');
    assert.equal(residence.userData.bayCount, 11);
    assert.equal(northColumns.userData.frontColumns, 4);
    assert.equal(northColumns.userData.returnColumns, 2);
    assert.deepEqual(sash.userData.windowLayout, {
      columns: 3,
      rows: 4,
      panesPerWindow: 12,
      doubleHungMeetingRail: true,
    });
    assert.ok(Number(dentils.userData.dentilCount) >= 32,
      'six-light-over-six-light windows should carry repeated pediment dentils');
    assert.ok(northDentils instanceof THREE.Mesh);
    assert.ok(southDentils instanceof THREE.Mesh);
    assert.ok(northDentils.geometry.getAttribute('position').count > 900);
    assert.ok(southDentils.geometry.getAttribute('position').count > 600);

    const fanlightBounds = new THREE.Box3().setFromObject(fanlight);
    assert.ok(fanlightBounds.max.x - fanlightBounds.min.x > .20,
      'fanlight has a readable semicircular width');
    assert.ok(fanlightBounds.max.y > 1.0 && fanlightBounds.max.y < 1.35,
      'fanlight sits above the door and below the portico entablature');

    for (const side of [-1, 1]) {
      const columns = model.root.getObjectByName(
        `white-house:c10-open-colonnade-${side}-columns`,
      );
      const inner = model.root.getObjectByName(
        `white-house:c10-open-colonnade-${side}-inner-wall-piers`,
      );
      assert.ok(columns && inner);
      assert.equal(columns.userData.columnCount, 7);
      assert.equal(columns.userData.bayCount, 6);

      const gapX = Number(columns.userData.axisX) + Number(columns.userData.bayPitch) / 2;
      const axisZ = Number(columns.userData.axisZ);
      const ray = new THREE.Raycaster(
        new THREE.Vector3(gapX, .40, axisZ + .65),
        new THREE.Vector3(0, 0, -1),
        0,
        1.8,
      );
      const hit = ray.intersectObjects([columns, inner], false)[0];
      assert.ok(hit, 'ray through a colonnade bay reaches the recessed inner wall');
      assert.ok(hit.point.z < .18,
        `colonnade side ${side} must be open at the front (first hit z=${hit.point.z.toFixed(3)})`);
    }
  } finally {
    model.dispose();
  }
});
