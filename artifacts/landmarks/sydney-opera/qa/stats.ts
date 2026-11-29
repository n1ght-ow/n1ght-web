import * as THREE from 'three';
import { readFileSync, writeFileSync } from 'node:fs';
import { buildArchitectureModel } from '../../../../src/components/landmarks/architectureBuilders';
import { SYDNEY_SHELLS, sydneyShellPoint } from '../../../../src/components/landmarks/sydneyOperaHouse';

const model = buildArchitectureModel('sydney-opera');
model.root.updateMatrixWorld(true);
let triangleCount = 0;
let vertexCount = 0;
let pbrSurfaceCount = 0;
const surfaceCounts: Record<string, number> = {};
const rows: Array<{
  name: string;
  surface: string;
  triangles: number;
  vertices: number;
}> = [];

model.root.traverse((object) => {
  if (!(object instanceof THREE.Mesh)) return;
  const material = Array.isArray(object.material)
    ? object.material[0]
    : object.material;
  const triangles = object.geometry.index
    ? object.geometry.index.count / 3
    : object.geometry.getAttribute('position').count / 3;
  const vertices = object.geometry.getAttribute('position').count;
  const surface = String(material.userData.pbrSurface ?? '');
  triangleCount += triangles;
  vertexCount += vertices;
  if (surface) pbrSurfaceCount += 1;
  surfaceCounts[surface] = (surfaceCounts[surface] ?? 0) + 1;
  rows.push({
    name: object.name,
    surface,
    triangles: Number(triangles.toFixed(0)),
    vertices,
  });
});

const bounds = new THREE.Box3().setFromObject(model.root);
const size = bounds.getSize(new THREE.Vector3());
const roof = model.root.getObjectByName('concert-high:tiles') as THREE.Mesh;
const ceramic = roof.material as THREE.MeshPhysicalMaterial;
const textureSize = (map: THREE.Texture | null) => {
  const image = map?.image as { width: number; height: number } | undefined;
  return image ? [image.width, image.height] : null;
};
const cameras = JSON.parse(readFileSync(new URL('../after/cameras.json', import.meta.url), 'utf8'));
const west = cameras.views.west;
const view = west.viewOffset;
const camera = new THREE.PerspectiveCamera(west.fov, view.fullWidth / view.fullHeight, west.near);
camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
camera.position.fromArray(west.position);
camera.lookAt(new THREE.Vector3().fromArray(west.target));
camera.updateMatrixWorld();
const westPoints = Object.fromEntries([
  ['高壳尖', 'concert-high', 1],
  ['高壳西脚', 'concert-high', 0],
  ['中壳尖', 'concert-middle', 1],
  ['北前厅尖', 'concert-north-foyer', 1],
  ['南前厅尖', 'concert-south-foyer', 1],
  ['餐厅南尖', 'bennelong-south', 1],
].map(([label, id, radial]) => {
  const def = SYDNEY_SHELLS.find((shell) => shell.id === id)!;
  const screen = sydneyShellPoint(def, 1, Number(radial), 0).project(camera);
  return [label, [(1 + screen.x) * view.width / 2, (1 - screen.y) * view.height / 2]];
}));
const summary = {
  architecture: 'Sydney Opera House',
  meshCount: rows.length,
  vertexCount,
  triangleCount: Math.round(triangleCount),
  pbrSurfaceCount,
  surfaceCounts,
  bounds: { min: bounds.min.toArray(), max: bounds.max.toArray(), size: size.toArray() },
  westPoints,
  runtimeTextures: {
    tileAlbedo: textureSize(ceramic.map),
    tileNormal: textureSize(ceramic.normalMap),
    tileRoughness: textureSize(ceramic.roughnessMap),
  },
  namedParts: rows
    .filter((row) => row.name)
    .sort((a, b) => a.name.localeCompare(b.name)),
};

writeFileSync(
  new URL('../model-stats.json', import.meta.url),
  `${JSON.stringify(summary, null, 2)}\n`,
  'utf8',
);
console.log(JSON.stringify({ meshCount: summary.meshCount, triangles: summary.triangleCount, bounds: summary.bounds }));
model.dispose();
