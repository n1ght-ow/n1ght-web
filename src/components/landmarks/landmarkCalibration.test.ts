import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

const close = (actual: number, expected: number, tolerance: number, label: string) => {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${label}: ${actual.toFixed(2)} should be ${expected} ± ${tolerance}`);
};

test('Eiffel Tower keeps the published 330 m height, 121.4 m masonry base and platform datums', () => {
  const model = buildArchitectureModel('eiffel');
  try {
    model.root.updateMatrixWorld(true);
    const total = new THREE.Box3().setFromObject(model.root);
    const totalSize = total.getSize(new THREE.Vector3());
    const metre = 330 / totalSize.y;
    close(totalSize.y * metre, 330, .05, 'Eiffel total height');
    close(totalSize.x * metre, 121.4, .25, 'Eiffel masonry base width');
    close(totalSize.z * metre, 121.4, .25, 'Eiffel masonry base depth');

    const bounds = (name: string) => {
      const part = model.root.getObjectByName(name);
      assert.ok(part, name);
      return new THREE.Box3().setFromObject(part);
    };
    const first = bounds('eiffel:c04-first-deck');
    const second = bounds('eiffel:c05-second-deck');
    const summit = bounds('eiffel:c07-summit-decks-and-cupola');
    close(((first.min.y + first.max.y) / 2) * metre, 57.63, 2.2, 'Eiffel first deck');
    close(((second.min.y + second.max.y) / 2) * metre, 115.73, 2.2, 'Eiffel second deck');
    close(summit.min.y * metre, 276.13, 2.2, 'Eiffel summit deck');
    close(bounds('eiffel:c08-dab-tip-2022').max.y * metre, 330, .35, 'Eiffel 2022 antenna tip');
  } finally {
    model.dispose();
  }
});

test('Empire State Building keeps the 443.2 m mast, 129.2 × 57.0 m base envelope and 86th deck', () => {
  const model = buildArchitectureModel('empire-state');
  try {
    model.root.updateMatrixWorld(true);
    const total = new THREE.Box3().setFromObject(model.root);
    const metre = 443.2 / total.getSize(new THREE.Vector3()).y;
    close(total.getSize(new THREE.Vector3()).y * metre, 443.2, .05, 'Empire State total height');

    const base = model.root.getObjectByName('empire-state:c04-floors-1-to-5');
    const deck = model.root.getObjectByName('empire-state:c08-86th-floor-open-deck');
    const antenna = model.root.getObjectByName('empire-state:c10-broadcast-antenna-and-beacon');
    assert.ok(base && deck && antenna);
    const baseSize = new THREE.Box3().setFromObject(base).getSize(new THREE.Vector3());
    close(baseSize.x * metre, 57.0, .35, 'Empire State north-south base width');
    close(baseSize.z * metre, 129.2, .45, 'Empire State east-west base length');
    const deckBounds = new THREE.Box3().setFromObject(deck);
    close(((deckBounds.min.y + deckBounds.max.y) / 2) * metre, 320.04, 1.4,
      'Empire State 86th observation deck');
    close(new THREE.Box3().setFromObject(antenna).max.y * metre, 443.2, .4, 'Empire State antenna tip');
  } finally {
    model.dispose();
  }
});

test('Petronas Towers keep the 451.9 m height, 58.44 m skybridge and 170 m deck datum', () => {
  const model = buildArchitectureModel('petronas-towers');
  try {
    model.root.updateMatrixWorld(true);
    const total = new THREE.Box3().setFromObject(model.root);
    const metre = 451.9 / total.getSize(new THREE.Vector3()).y;
    close(total.getSize(new THREE.Vector3()).y * metre, 451.9, .05, 'Petronas total height');

    const bridge = model.root.getObjectByName('petronas-towers:c08-bridge-two-decks-and-frame');
    const inclined = model.root.getObjectByName('petronas-towers:c08-four-inclined-tubes');
    assert.ok(bridge && inclined);
    const bridgeBounds = new THREE.Box3().setFromObject(bridge);
    const bridgeSize = bridgeBounds.getSize(new THREE.Vector3());
    close(bridgeSize.x * metre, 58.44, .7, 'Petronas skybridge centre span');
    const bridgeGlass = model.root.getObjectByName('petronas-towers:c08-bridge-glazing');
    assert.ok(bridgeGlass);
    close(new THREE.Box3().setFromObject(bridgeGlass).min.y * metre, 170.22, .35,
      'Petronas skybridge lower glazing datum');
    close(bridgeBounds.max.y * metre - 170, 9.45, .4, 'Petronas two-storey bridge height');

    for (const side of ['west', 'east']) {
      const spire = model.root.getObjectByName(`petronas-towers:c10-${side}-mast-and-spire-ball`);
      assert.ok(spire, `${side} spire`);
      close(new THREE.Box3().setFromObject(spire).max.y * metre, 451.9, .45, `${side} spire tip`);
    }
  } finally {
    model.dispose();
  }
});
