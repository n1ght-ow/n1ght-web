import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';

export type Point = [number, number, number];
export type Plan = [number, number];
type Appearance = 'stone' | 'recess' | 'glazing';

export function stone(ctx: ArchitectureBuilderContext, color: number, roughness = 0.8, metalness = 0) {
  return ctx.mat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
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
  rotation.setFromUnitVectors(axis, to.multiplyScalar(1 / length));
  return new THREE.BoxGeometry(width, length, depth).applyMatrix4(
    transform.makeRotationFromQuaternion(rotation).setPosition(from.addScaledVector(to, length / 2)),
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

export function lathe(points: Plan[], x: number, y: number, z: number, segments = 48) {
  return new THREE.LatheGeometry(
    points.map(([r, h]) => new THREE.Vector2(r, h)),
    segments,
  ).translate(x, y, z);
}

export function gridSurface(uSteps: number, vSteps: number, position: (u: number, v: number) => Point) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let u = 0; u <= uSteps; u++) {
    for (let v = 0; v <= vSteps; v++) {
      positions.push(...position(u / uSteps, v / vSteps));
      if (u === uSteps || v === vSteps) continue;
      const i = u * (vSteps + 1) + v;
      indices.push(i, i + 1, i + vSteps + 1, i + 1, i + vSteps + 2, i + vSteps + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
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
  ctx.addPart(ctx.geo(merged), material, {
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
