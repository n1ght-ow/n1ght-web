import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import {
  createArchitecturalPbrMaterial,
  type PbrMaterialOptions,
  type PbrSurfaceType,
} from './pbrMaterialShader';

export type Point = [number, number, number];
export type Plan = [number, number];
type Appearance = 'stone' | 'recess' | 'glazing' | 'accent' | 'dark';

export function stone(
  ctx: ArchitectureBuilderContext,
  color: number,
  roughness = 0.8,
  metalness = 0,
  surface?: PbrSurfaceType,
) {
  return ctx.mat(
    createArchitecturalPbrMaterial({ color, roughness, metalness, surface }),
    surface,
  );
}

export function pbrMat(ctx: ArchitectureBuilderContext, options: PbrMaterialOptions) {
  return ctx.mat(createArchitecturalPbrMaterial(options), options.surface);
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const axis = new THREE.Vector3(0, 1, 0);
const rotation = new THREE.Quaternion();
const transform = new THREE.Matrix4();

export function bar(a: Point, b: Point, width: number, depth = width) {
  from.set(...a);
  to.set(...b).sub(from);
  const length = to.length();
  if (length < 1e-6) {
    return new THREE.BoxGeometry(width, 0.001, depth).translate(a[0], a[1], a[2]);
  }
  const dir = to.clone().multiplyScalar(1 / length);
  if (dir.y < -0.999999) {
    rotation.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  } else {
    rotation.setFromUnitVectors(axis, dir);
  }
  return new THREE.BoxGeometry(width, length, depth).applyMatrix4(
    transform.makeRotationFromQuaternion(rotation).setPosition(from.addScaledVector(to, 0.5)),
  );
}

export function cylinder(
  radius: number,
  top: number,
  height: number,
  x: number,
  y: number,
  z: number,
  sides = 24,
) {
  return new THREE.CylinderGeometry(top, radius, height, sides).translate(x, y + height / 2, z);
}

export function sphere(radius: number, x: number, y: number, z: number, widthSegs = 16, heightSegs = 12) {
  return new THREE.SphereGeometry(radius, widthSegs, heightSegs).translate(x, y, z);
}

export function shape(points: Plan[]) {
  const path = new THREE.Shape();
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

// The polygon is expressed in the horizontal XZ plane, with thickness along Y.
export function footprint(points: Plan[], y: number, height: number) {
  return new THREE.ExtrudeGeometry(shape(points.map(([x, z]) => [x, -z])), {
    depth: height,
    bevelEnabled: false,
  })
    .rotateX(-Math.PI / 2)
    .translate(0, y, 0);
}

export function relief(points: Plan[], depth: number) {
  return new THREE.ExtrudeGeometry(shape(points), { depth, bevelEnabled: false });
}

export function frameWithHole(outer: Plan[], inner: Plan[], depth: number) {
  const s = shape(outer);
  s.holes.push(shape(inner));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

export function lathe(points: Plan[], x: number, y: number, z: number, segments = 48) {
  return new THREE.LatheGeometry(
    points.map(([r, h]) => new THREE.Vector2(Math.max(0.0005, r), h)),
    segments,
  ).translate(x, y, z);
}

/**
 * Generates a rounded rectangle polygon in the XZ plane.
 */
export function roundedRectPlan(width: number, depth: number, radius: number, cornerSteps = 4): Plan[] {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw * 0.48, hd * 0.48);
  const pts: Plan[] = [];
  const corners: Array<[number, number, number]> = [
    [hw - r, hd - r, 0],
    [-(hw - r), hd - r, Math.PI / 2],
    [-(hw - r), -(hd - r), Math.PI],
    [hw - r, -(hd - r), Math.PI * 1.5],
  ];
  for (const [cx, cz, startA] of corners) {
    for (let i = 0; i <= cornerSteps; i++) {
      const a = startA + (i / cornerSteps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  return pts;
}

/**
 * Generates a Khmer redented (20-cornered stepped cruciform) plan in the XZ plane
 * for authentic Angkor Wat Prasat lotus-bud towers.
 */
export function redentedCruciformPlan(radius: number): Plan[] {
  const a = radius;
  const b = radius * 0.80;
  const c = radius * 0.56;
  const d = radius * 0.30;
  const q: Plan[] = [
    [a, 0],
    [a, d],
    [b, d],
    [b, c],
    [c, c],
    [c, b],
    [d, b],
    [d, a],
  ];
  const pts: Plan[] = [];
  for (let side = 0; side < 4; side++) {
    const ang = (side * Math.PI) / 2;
    for (const p of q) pts.push(rotate(p, ang));
  }
  return pts;
}

/**
 * Generates a battered (sloped-wall) loft between two planar polygons at y0 and y1.
 */
export function loftPlans(bottomPlan: Plan[], topPlan: Plan[], y0: number, y1: number) {
  const n = bottomPlan.length;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const [bx0, bz0] = bottomPlan[i];
    const [bx1, bz1] = bottomPlan[next];
    const [tx0, tz0] = topPlan[i];
    const [tx1, tz1] = topPlan[next];
    const baseIdx = positions.length / 3;
    positions.push(
      bx0, y0, bz0,
      bx1, y0, bz1,
      tx1, y1, tz1,
      tx0, y1, tz0,
    );
    // Outward winding for CCW XZ plan (Y up)
    indices.push(baseIdx, baseIdx + 2, baseIdx + 1, baseIdx, baseIdx + 3, baseIdx + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a Zen Katōmado (花頭窓 / bell-arched cusped window) 2D contour.
 */
export function katomadoArch(width: number, height: number, baseY = 0, cx = 0): Plan[] {
  const hw = width / 2;
  const pts: Plan[] = [[cx - hw, baseY]];
  // Left curved bell side rising inward then flaring to ogee tip
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = baseY + t * height;
    let factor: number;
    if (t < 0.62) {
      // Slight gentle inward curve of lower bell jamb
      factor = 1.0 - 0.14 * Math.sin((t / 0.62) * Math.PI * 0.5);
    } else {
      // Classic ogee cusped shoulder narrowing to sharp apex
      const u = (t - 0.62) / 0.38;
      factor = 0.86 * (1 - u) ** 1.35 + 0.14 * Math.sin(u * Math.PI) * (1 - u);
    }
    pts.push([cx - hw * factor, y]);
  }
  // Mirror right side top-to-bottom
  for (let i = steps - 1; i >= 0; i--) {
    const [lx, ly] = pts[i + 1];
    pts.push([2 * cx - lx, ly]);
  }
  pts.push([cx + hw, baseY]);
  return pts;
}

/**
 * Generates a semicircular arch cutout contour.
 */
export function semicircularArch(width: number, springH: number, baseY = 0, cx = 0, segs = 12): Plan[] {
  const r = width / 2;
  const pts: Plan[] = [[cx - r, baseY]];
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI - (i / segs) * Math.PI;
    pts.push([cx + Math.cos(a) * r, baseY + springH + Math.sin(a) * r]);
  }
  pts.push([cx + r, baseY]);
  return pts;
}

export function gridSurface(
  uSteps: number,
  vSteps: number,
  position: (u: number, v: number) => Point,
  tileUv?: (u: number, v: number) => Plan,
) {
  const positions: number[] = [];
  const pbrUvs: number[] = [];
  const indices: number[] = [];
  for (let u = 0; u <= uSteps; u++) {
    for (let v = 0; v <= vSteps; v++) {
      const sampleU = u / uSteps;
      const sampleV = v / vSteps;
      positions.push(...position(sampleU, sampleV));
      if (tileUv) pbrUvs.push(...tileUv(sampleU, sampleV));
      if (u === uSteps || v === vSteps) continue;
      const i = u * (vSteps + 1) + v;
      indices.push(i, i + 1, i + vSteps + 1, i + 1, i + vSteps + 2, i + vSteps + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (tileUv) {
    const uvs = new THREE.Float32BufferAttribute(pbrUvs, 2);
    geometry.setAttribute('uv', uvs);
    geometry.setAttribute('pbrUv', uvs.clone());
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function bunch(
  ctx: ArchitectureBuilderContext,
  material: THREE.Material,
  geometries: THREE.BufferGeometry[],
  layer: ArchLayer,
  explode?: Point,
  appearance: Appearance = 'stone',
) {
  if (!geometries.length) return;
  // Box, extrude and custom surfaces have different index/UV layouts. Normalize
  // only mixed batches and keep UVs on the regular primitive batches.
  const layout = (g: THREE.BufferGeometry) =>
    [Boolean(g.index), ...Object.keys(g.attributes).sort()].join(',');
  const firstLayout = layout(geometries[0]);
  const uniform = geometries.every((g) => layout(g) === firstLayout);
  const parts = uniform
    ? geometries
    : geometries.map((g) => {
        const part = g.index ? g.toNonIndexed() : g;
        part.deleteAttribute('uv');
        return part;
      });
  const merged = mergeGeometries(parts);
  if (!uniform) {
    for (const [i, part] of parts.entries()) {
      if (part !== geometries[i]) part.dispose();
    }
  }
  for (const geometry of geometries) geometry.dispose();
  if (!merged) return;
  return ctx.addPart(ctx.geo(merged), material, {
    layer,
    explode,
    maquetteRole: appearance === 'stone' ? 'primary' : appearance,
  });
}

export function variation(index: number) {
  return ((Math.imul(index + 41, 2654435761) >>> 0) % 1021) / 1021;
}

export function rotate(point: Plan, angle: number): Plan {
  const [x, z] = point;
  return [x * Math.cos(angle) + z * Math.sin(angle), -x * Math.sin(angle) + z * Math.cos(angle)];
}
