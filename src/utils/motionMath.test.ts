import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAccordionFlex,
  computeBookWaveLift,
  computeCoverflowSlot,
  computeTiltState,
  getCircularOffset,
} from './motionMath.ts';

test('computeTiltState returns neutral tilt at center and clamps out-of-bounds ratios', () => {
  const center = computeTiltState(0.5, 0.5, 12);
  assert.equal(center.rotateX, 0);
  assert.equal(center.rotateY, 0);
  assert.equal(center.glareX, 50);
  assert.equal(center.glareY, 50);

  const topLeft = computeTiltState(-0.5, -0.5, 10);
  assert.equal(topLeft.rotateX, 10);
  assert.equal(topLeft.rotateY, -10);
  assert.equal(topLeft.glareX, 0);
  assert.equal(topLeft.glareY, 0);

  const bottomRight = computeTiltState(1.4, 1.4, 10);
  assert.equal(bottomRight.rotateX, -10);
  assert.equal(bottomRight.rotateY, 10);
});

test('getCircularOffset finds shortest signed ring distance', () => {
  assert.equal(getCircularOffset(0, 0, 12), 0);
  assert.equal(getCircularOffset(11, 0, 12), -1);
  assert.equal(getCircularOffset(0, 11, 12), 1);
  assert.equal(getCircularOffset(2, 0, 12), 2);
});

test('computeCoverflowSlot places active card in front and fans side cards symmetrically', () => {
  const center = computeCoverflowSlot(3, 3, 12);
  assert.equal(center.translateX, 0);
  assert.equal(center.translateZ, 0);
  assert.equal(center.rotateY, 0);
  assert.equal(center.scale, 1);
  assert.equal(center.opacity, 1);
  assert.equal(center.visible, true);

  const right = computeCoverflowSlot(4, 3, 12);
  const left = computeCoverflowSlot(2, 3, 12);
  assert.equal(right.translateX, -left.translateX);
  assert.equal(right.rotateY, -left.rotateY);
  assert.ok(right.translateZ < 0);
  assert.ok(right.zIndex < center.zIndex);

  const far = computeCoverflowSlot(9, 3, 12, { maxVisibleRadius: 3 });
  assert.equal(far.visible, false);
  assert.equal(far.opacity, 0);
});

test('computeBookWaveLift lifts hovered spine highest and tilts immediate neighbors outward', () => {
  const hovered = computeBookWaveLift(5, 5, 0);
  const leftNeighbor = computeBookWaveLift(4, 5, 0);
  const rightNeighbor = computeBookWaveLift(6, 5, 0);
  const distant = computeBookWaveLift(12, 5, 0);

  assert.ok(hovered.liftY < leftNeighbor.liftY);
  assert.ok(leftNeighbor.tiltDeg < 0);
  assert.ok(rightNeighbor.tiltDeg > 0);
  assert.equal(distant.liftY, 0);
  assert.equal(distant.tiltDeg, 0);
});

test('computeAccordionFlex gives dominant flex weight to active blade', () => {
  const weights = computeAccordionFlex(5, 2, 4.5, 1);
  assert.deepEqual(weights, [1, 1, 4.5, 1, 1]);
  assert.deepEqual(computeAccordionFlex(0, 0), []);
});
