import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildArchitectureModel } from './architectureBuilders';

test('Burj Khalifa expresses 26 separated setback slabs and seven plant bands', () => {
  const model = buildArchitectureModel('burj-khalifa');
  const bands = (suffix: string) => {
    const heights: number[] = [];
    model.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.name.endsWith(suffix)) return;
      const position = object.geometry.getAttribute('position');
      for (let index = 0; index < position.count; index++) heights.push(position.getY(index));
    });
    heights.sort((a, b) => a - b);
    return heights.filter((y, i) => i === 0 || y - heights[i - 1] > .085).length;
  };
  try {
    assert.equal(bands('-setback-slabs-and-railings'), 26);
    assert.equal(bands('-louvred-plant-bands'), 7);
  } finally {
    model.dispose();
  }
});
