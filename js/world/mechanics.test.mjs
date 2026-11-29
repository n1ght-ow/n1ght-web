import test from "node:test";
import assert from "node:assert/strict";
import {
  HALF_PI,
  TAU,
  clamp,
  controlModeLabel,
  damp,
  dampAngle,
  findShortestNodePath,
  inferControlMode,
  isAimInsideDetector,
  isSoftwareRendererString,
  normalizeAngle,
  portsAligned,
  shortestAngleDelta,
  snapAngle,
  solveBallisticVelocity,
  wrapIndex,
} from "./mechanics.js";

test("angle normalization, shortest delta, snapping, and damping", () => {
  assert.ok(Math.abs(normalizeAngle(-HALF_PI) - (Math.PI * 1.5)) < 1e-6);
  assert.ok(Math.abs(shortestAngleDelta(0.1, TAU - 0.1) + 0.2) < 1e-6);
  assert.ok(Math.abs(snapAngle(HALF_PI * 1.4, HALF_PI) - HALF_PI) < 1e-6);
  assert.ok(Math.abs(snapAngle(HALF_PI * 1.6, HALF_PI) - Math.PI) < 1e-6);

  const damped = damp(0, 10, 8, 0.05);
  assert.ok(damped > 2 && damped < 5);

  const angled = dampAngle(0.1, TAU - 0.1, 10, 0.05);
  assert.ok(angled < 0.1, "dampAngle should rotate through shortest arc across 0");
});

test("wrapIndex and clamp handle edge cases cleanly", () => {
  assert.equal(wrapIndex(-1, 5), 4);
  assert.equal(wrapIndex(7, 5), 2);
  assert.equal(wrapIndex(3, 0), 0);
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(clamp(Number.NaN, 1, 5), 1);
});

test("control mode inference and labels are clear", () => {
  assert.equal(inferControlMode({ onDrag() {}, onClick() {} }), "drag-click");
  assert.equal(inferControlMode({ onDrag() {} }), "drag");
  assert.equal(inferControlMode({ onClick() {} }), "click");
  assert.equal(inferControlMode({}), "inspect");
  assert.equal(inferControlMode({ mode: "drag", onClick() {} }), "drag");
  assert.equal(controlModeLabel("drag-click"), "拖动 / 点按");
  assert.equal(controlModeLabel("drag"), "拖动");
  assert.equal(controlModeLabel("click"), "点按");
});

test("puzzle pathfinding and port alignment", () => {
  assert.equal(portsAligned(0.05, TAU - 0.04), true);
  assert.equal(portsAligned(0, HALF_PI), false);

  const path = findShortestNodePath(0, 4, [
    [0, 1],
    [1, 2],
    [2, 4],
    [0, 3],
    [3, 4],
  ]);
  assert.deepEqual(path, [0, 3, 4]);
  assert.deepEqual(findShortestNodePath(0, 5, [[0, 1], [1, 2]]), []);
});

test("ballistic solver lands accurately on target and detects scoring zone", () => {
  const start = { x: 0, y: 1.5, z: 3.1 };
  const target = { x: 0.2, y: 3.4, z: -2.4 };
  const gravity = { x: 0.4, y: -9.8, z: 0 };
  const time = 1.05;
  const v = solveBallisticVelocity(start, target, gravity, time);

  const landed = {
    x: start.x + v.x * time + 0.5 * gravity.x * time * time,
    y: start.y + v.y * time + 0.5 * gravity.y * time * time,
    z: start.z + v.z * time + 0.5 * gravity.z * time * time,
  };
  assert.ok(Math.abs(landed.x - target.x) < 1e-6);
  assert.ok(Math.abs(landed.y - target.y) < 1e-6);
  assert.ok(Math.abs(landed.z - target.z) < 1e-6);

  const hoop = { axis: "y", center: { x: 0, y: 3.4, z: -2.4 }, radiusX: 0.5, radiusZ: 0.5 };
  assert.equal(isAimInsideDetector(landed, hoop), true);
  assert.equal(isAimInsideDetector({ x: 1.2, y: 3.4, z: -2.4 }, hoop), false);

  const goal = { axis: "z", center: { x: 0, y: 2.3, z: -2.4 }, halfWidth: 1.1, halfHeight: 0.8 };
  assert.equal(isAimInsideDetector({ x: 0.5, y: 2.1, z: -2.4 }, goal), true);
  assert.equal(isAimInsideDetector({ x: 1.5, y: 2.1, z: -2.4 }, goal), false);
});

test("software WebGL renderer detection matches known rasterizers", () => {
  assert.equal(isSoftwareRendererString("Google SwiftShader"), true);
  assert.equal(isSoftwareRendererString("llvmpipe (LLVM 15.0.7, 256 bits)"), true);
  assert.equal(isSoftwareRendererString("ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro)"), false);
});
