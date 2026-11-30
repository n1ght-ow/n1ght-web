import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';
import {
  BRIDGE_CABLE_RADIUS, BRIDGE_END_STATION, BRIDGE_FEET_TO_SCENE, BRIDGE_ROPE_RADIUS,
  BRIDGE_SUSPENDER_STATIONS, BRIDGE_TOWER_STATION, bridgeCableElevation, bridgeDeckElevation,
} from './goldenGateBridge';

test('Golden Gate uses one scale for all three axes and keeps clearance separate from the roadway', () => {
  const model = buildArchitectureModel('golden-gate-bridge');
  try {
    const bounds = (name: string) => {
      const part = model.root.getObjectByName(name);
      assert.ok(part, name);
      return new THREE.Box3().setFromObject(part);
    };
    const center = (name: string) => bounds(name).getCenter(new THREE.Vector3());
    const towerSpacing = center('golden-gate-bridge-c04-c07:north-tower').x
      - center('golden-gate-bridge-c04-c07:south-tower').x;
    assert.ok(Math.abs(towerSpacing / BRIDGE_FEET_TO_SCENE - 4200) < .01);
    assert.ok(Math.abs(center('north-tie-down-pylon').x / BRIDGE_FEET_TO_SCENE - BRIDGE_TOWER_STATION - 1125) < .01);
    assert.ok(Math.abs(bounds('span-1:chords-webs-and-verticals').max.z / BRIDGE_FEET_TO_SCENE - 46.15) < .2);
    assert.equal(bridgeDeckElevation(0), 266.87);
    assert.equal(bridgeDeckElevation(BRIDGE_TOWER_STATION), 246.25);
    assert.ok(Math.abs(bridgeDeckElevation(BRIDGE_END_STATION) - 218.24) < .001);
    assert.equal(bridgeCableElevation(0), 276);
    assert.ok(Math.abs(bounds('south-fender').getSize(new THREE.Vector3()).z / BRIDGE_FEET_TO_SCENE - 302) < .01);
    assert.ok(bounds('south-anchorage-housing').max.x < bounds('south-tie-down-pylon').min.x);
  } finally {
    model.dispose();
  }
});

test('Golden Gate models 250 bands and 500 individual ropes on the three suspension spans', () => {
  assert.equal(BRIDGE_CABLE_RADIUS * 24, 36.375);
  assert.equal(BRIDGE_ROPE_RADIUS * 24, 2.6875);
  assert.deepEqual(BRIDGE_SUSPENDER_STATIONS.map((span) => span.length), [21, 83, 21]);
  for (const span of BRIDGE_SUSPENDER_STATIONS) {
    for (const [i, x] of span.entries()) {
      if (i) assert.equal(x - span[i - 1], 50);
      assert.ok(bridgeCableElevation(x) > bridgeDeckElevation(x));
      assert.ok(Math.abs(Math.abs(x) - BRIDGE_TOWER_STATION) >= 50);
    }
  }
  const model = buildArchitectureModel('golden-gate-bridge');
  const count = (suffix: string, primitive: THREE.BufferGeometry) => {
    let total = 0;
    model.root.traverse((part) => {
      if (part instanceof THREE.Mesh && part.name.endsWith(suffix)) {
        total += part.geometry.getAttribute('position').count / primitive.getAttribute('position').count;
      }
    });
    primitive.dispose();
    return total;
  };
  try {
    assert.equal(count(':bands', new THREE.CylinderGeometry(1, 1, 1, 10)), 250);
    assert.equal(count(':paired-ropes', new THREE.CylinderGeometry(1, 1, 1, 5)), 500);
  } finally {
    model.dispose();
  }
});
