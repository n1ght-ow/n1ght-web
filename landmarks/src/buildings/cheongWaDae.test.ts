import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Cheong Wa Dae gives the main paljak roof the dominant facade silhouette', () => {
  const model = buildArchitectureModel('cheong-wa-dae');
  try {
    const bounds = (name: string) => {
      const part = model.root.getObjectByName(name);
      assert.ok(part, name);
      return new THREE.Box3().setFromObject(part);
    };
    const mainShell = bounds('cheong-wa-dae:c03-main-roof-glazed-shell-and-tiles');
    const mainCrest = bounds('cheong-wa-dae:c03-main-roof-crest-and-ridge-endcaps');
    const mainFacade = bounds('cheong-wa-dae:c02-two-storey-hall-and-wall-reveals');
    const porchRoof = bounds('cheong-wa-dae:c04-porch-roof-glazed-shell-and-tiles');
    const westWing = bounds('cheong-wa-dae:c06-sejong-wing-roof-crest-and-ridge-endcaps');
    const eastWing = bounds('cheong-wa-dae:c06-chungmu-wing-roof-crest-and-ridge-endcaps');

    const mainSize = mainShell.getSize(new THREE.Vector3());
    const facadeSize = mainFacade.getSize(new THREE.Vector3());
    assert.ok(mainSize.y > .50, `main roof rise ${mainSize.y.toFixed(3)} is too flat`);
    assert.ok(mainSize.x > facadeSize.x + .75, 'main roof must retain deep east-west eaves');
    assert.ok(mainCrest.max.y > 1.80, 'main roof ridge must carry the 22–24 m overall silhouette');
    assert.ok(mainCrest.max.y - mainShell.min.y > .62, 'main roof needs a dominant rise over its eave');
    assert.ok(westWing.max.y < mainShell.min.y + .02, 'west wing ridge must sit below the main eave');
    assert.ok(eastWing.max.y < mainShell.min.y + .02, 'east wing ridge must sit below the main eave');
    assert.ok(porchRoof.getSize(new THREE.Vector3()).x > facadeSize.x * .38);
    assert.ok(porchRoof.getSize(new THREE.Vector3()).x < facadeSize.x * .58);
  } finally {
    model.dispose();
  }
});
