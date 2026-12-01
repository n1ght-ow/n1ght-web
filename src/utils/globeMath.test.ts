import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDMARKS } from '../data/landmarks';
import {
  cartesianToLatLon,
  computeGreatCircleArc,
  filterLandmarks,
  formatLatLon,
  generateFibonacciSphere,
  isLandCoordinate,
  latLonToCartesian,
} from './globeMath';

test('latLonToCartesian and cartesianToLatLon round-trip accurately across hemispheres', () => {
  const samples = [
    { lat: 0, lon: 0 },
    { lat: 39.8822, lon: 116.4066 },
    { lat: 48.8584, lon: 2.2945 },
    { lat: -33.8568, lon: 151.2153 },
    { lat: 40.7484, lon: -73.9857 },
    { lat: 29.9792, lon: 31.1342 },
  ];

  for (const sample of samples) {
    const p = latLonToCartesian(sample.lat, sample.lon, 2.5);
    const radius = Math.hypot(p.x, p.y, p.z);
    assert.ok(Math.abs(radius - 2.5) < 1e-6);

    const back = cartesianToLatLon(p.x, p.y, p.z);
    assert.ok(
      Math.abs(back.lat - sample.lat) < 1e-4,
      `lat mismatch for ${JSON.stringify(sample)}: got ${back.lat}`,
    );
    assert.ok(
      Math.abs(back.lon - sample.lon) < 1e-4,
      `lon mismatch for ${JSON.stringify(sample)}: got ${back.lon}`,
    );
  }
});

test('all 46 landmark coordinates resolve onto procedural land polygons while open oceans resolve to water', () => {
  assert.equal(LANDMARKS.length, 46);
  for (const landmark of LANDMARKS) {
    assert.equal(
      isLandCoordinate(landmark.lat, landmark.lon),
      true,
      `Expected landmark ${landmark.nameEn} (${landmark.lat}, ${landmark.lon}) to be on land`,
    );
  }

  // Mid-Pacific, Mid-Atlantic, Mid-Indian Ocean
  assert.equal(isLandCoordinate(0, -140), false);
  assert.equal(isLandCoordinate(25, -45), false);
  assert.equal(isLandCoordinate(-20, 75), false);
});

test('generateFibonacciSphere yields uniform unit-sphere points', () => {
  const pts = generateFibonacciSphere(200);
  assert.equal(pts.length, 200);
  for (const p of pts) {
    const norm = Math.hypot(p.x, p.y, p.z);
    assert.ok(Math.abs(norm - 1) < 1e-6);
    assert.ok(p.lat >= -90 && p.lat <= 90);
    assert.ok(p.lon >= -180 && p.lon <= 180);
  }
});

test('computeGreatCircleArc lifts cleanly above sphere radius and lands on endpoints', () => {
  const r = 2.4;
  const arc = computeGreatCircleArc(48.8584, 2.2945, 39.8822, 116.4066, r, 24, 0.3);
  assert.equal(arc.length, 25);
  const startR = Math.hypot(arc[0].x, arc[0].y, arc[0].z);
  const midR = Math.hypot(arc[12].x, arc[12].y, arc[12].z);
  const endR = Math.hypot(arc[24].x, arc[24].y, arc[24].z);
  assert.ok(Math.abs(startR - r) < 1e-5);
  assert.ok(Math.abs(endR - r) < 1e-5);
  assert.ok(midR > r + 0.25);
});

test('filterLandmarks and formatLatLon behave deterministically', () => {
  assert.equal(filterLandmarks(LANDMARKS, 'ALL', '').length, 46);
  assert.equal(filterLandmarks(LANDMARKS, 'EUROPE', '').length, 10);
  assert.equal(filterLandmarks(LANDMARKS, 'ASIA', '').length, 18);
  assert.equal(filterLandmarks(LANDMARKS, 'AMERICAS', '').length, 15);
  assert.equal(filterLandmarks(LANDMARKS, 'AFRICA', '').length, 2);
  assert.equal(filterLandmarks(LANDMARKS, 'ALL', '青瓦台').length, 1);
  assert.equal(formatLatLon(-33.8568, 151.2153), '33.86° S · 151.22° E');
});
