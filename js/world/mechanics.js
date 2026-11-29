/**
 * Pure, deterministic mechanics helpers shared across the 3D World engine and
 * experience modules. Kept free of DOM / Three.js runtime dependencies so they
 * can be unit-tested directly under Node (`node --test`).
 */

export const TAU = Math.PI * 2;
export const HALF_PI = Math.PI / 2;

export function clamp(value, min, max) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return min;
  return Math.max(min, Math.min(max, numeric));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function damp(current, target, lambda, dt) {
  const safeDt = clamp(dt, 0, 0.1);
  if (lambda <= 0) return target;
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}

export function normalizeAngle(angle) {
  const numeric = Number(angle) || 0;
  return ((numeric % TAU) + TAU) % TAU;
}

export function shortestAngleDelta(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function dampAngle(current, target, lambda, dt) {
  const safeDt = clamp(dt, 0, 0.1);
  return current + shortestAngleDelta(current, target) * (1 - Math.exp(-lambda * safeDt));
}

export function snapAngle(angle, step = HALF_PI) {
  if (!step || step <= 0) return angle;
  return Math.round((Number(angle) || 0) / step) * step;
}

export function wrapIndex(index, length) {
  if (!length || length <= 0) return 0;
  const numeric = Math.trunc(Number(index) || 0);
  return ((numeric % length) + length) % length;
}

/**
 * Classifies how a 3D control is operated so both the 3D diegetic cues and the
 * side control panel display an unambiguous interaction mode.
 */
export function inferControlMode(control) {
  if (control?.mode) return control.mode;
  const hasDrag = typeof control?.onDrag === "function";
  const hasClick = typeof control?.onClick === "function";
  if (hasDrag && hasClick) return "drag-click";
  if (hasDrag) return "drag";
  if (hasClick) return "click";
  return "inspect";
}

export function controlModeLabel(mode) {
  switch (mode) {
    case "drag":
      return "拖动";
    case "drag-click":
      return "拖动 / 点按";
    case "click":
      return "点按";
    default:
      return "查看";
  }
}

/**
 * Computes whether a rotated road tile's port aligns with a target direction
 * vector in XZ space (0: +Z, 1: +X, 2: -Z, 3: -X).
 */
export function rotatedPortDirection(portAngle, quarterTurns) {
  const angle = normalizeAngle(portAngle + (Number(quarterTurns) || 0) * HALF_PI);
  return {
    x: Math.sin(angle),
    z: Math.cos(angle),
    angle,
  };
}

export function portsAligned(angleA, angleB, tolerance = 0.28) {
  const diff = Math.abs(shortestAngleDelta(angleA, angleB));
  return diff <= tolerance;
}

/**
 * Shortest-path BFS over an undirected graph defined by open edges.
 */
export function findShortestNodePath(startNode, targetNode, openEdges) {
  if (startNode === targetNode) return [startNode];
  const adjacency = new Map();
  for (const [a, b] of openEdges) {
    if (!adjacency.has(a)) adjacency.set(a, []);
    if (!adjacency.has(b)) adjacency.set(b, []);
    adjacency.get(a).push(b);
    adjacency.get(b).push(a);
  }
  const queue = [[startNode]];
  const visited = new Set([startNode]);
  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    const neighbors = adjacency.get(current) || [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      const nextPath = [...path, next];
      if (next === targetNode) return nextPath;
      visited.add(next);
      queue.push(nextPath);
    }
  }
  return [];
}

/**
 * Solves initial launch velocity to reach `target` from `start` under constant
 * acceleration `gravity` in `flightTime` seconds, and checks whether the target
 * offset falls inside the detector's scoring envelope.
 */
export function solveBallisticVelocity(start, target, gravity, flightTime) {
  const t = Math.max(0.1, Number(flightTime) || 1);
  return {
    x: (target.x - start.x - 0.5 * gravity.x * t * t) / t,
    y: (target.y - start.y - 0.5 * gravity.y * t * t) / t,
    z: (target.z - start.z - 0.5 * gravity.z * t * t) / t,
  };
}

export function isAimInsideDetector(targetPoint, detector) {
  if (!detector || !detector.center) return false;
  if (detector.axis === "y") {
    const dx = (targetPoint.x - detector.center.x) / (detector.radiusX || 0.5);
    const dz = (targetPoint.z - detector.center.z) / (detector.radiusZ || 0.5);
    return dx * dx + dz * dz <= 0.96;
  }
  return (
    Math.abs(targetPoint.x - detector.center.x) <= (detector.halfWidth || 1) * 0.96 &&
    Math.abs(targetPoint.y - detector.center.y) <= (detector.halfHeight || 1) * 0.96
  );
}

/**
 * Detects whether a WebGL renderer string indicates software rasterization
 * (SwiftShader, llvmpipe, WARP / Basic Render Driver).
 */
export function isSoftwareRendererString(rendererName) {
  return /swiftshader|llvmpipe|software|mesa offscreen|microsoft basic render/i.test(
    String(rendererName || ""),
  );
}
