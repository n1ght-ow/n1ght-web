import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { LANDMARKS } from '../../../../src/data/landmarks';
import { buildArchitectureModel } from '../../../../src/components/landmarks/architectureBuilders';

type Preset = 'overview' | 'low' | 'top';

const landmark = LANDMARKS.find((item) => item.id === 'sydney-opera');
if (!landmark) throw new Error('Sydney Opera House landmark missing');

const model = buildArchitectureModel('sydney-opera');
model.root.updateMatrixWorld(true);
const bounds = new THREE.Box3().setFromObject(model.root);
const center = bounds.getCenter(new THREE.Vector3());
const size = bounds.getSize(new THREE.Vector3());

function framing(aspect: number, preset: Preset) {
  const direction = new THREE.Vector3(...landmark!.defaultCamera.position).sub(
    new THREE.Vector3(...landmark!.defaultCamera.target),
  );
  if (preset === 'low') direction.y = Math.hypot(direction.x, direction.z) * 0.08;
  if (preset === 'top') direction.y = Math.hypot(direction.x, direction.z) * 2.8;
  direction.normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize();
  const up = direction.clone().cross(right);
  const fov = 40;
  const halfFov = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const verticalLimit = halfFov * (aspect < 0.75 ? 0.59 : 0.75);
  const horizontalLimit = halfFov * aspect * 0.87;
  const point = new THREE.Vector3();
  let distance = 3.6;
  model.root.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const positions = object.geometry.getAttribute('position');
    if (!positions) return;
    const stride = Math.max(1, Math.floor(positions.count / 7000));
    for (let i = 0; i < positions.count; i += stride) {
      point
        .fromBufferAttribute(positions, i)
        .applyMatrix4(object.matrixWorld)
        .sub(center);
      const vertical = Math.abs(point.dot(up)) / verticalLimit;
      const horizontal = Math.abs(point.dot(right)) / horizontalLimit;
      distance = Math.max(distance, point.dot(direction) + Math.max(vertical, horizontal));
    }
  });
  const position = direction.multiplyScalar(distance).add(center);
  return { position, target: center, distance, fov };
}

function rotateAroundY(position: THREE.Vector3, target: THREE.Vector3, angle: number) {
  const offset = position.clone().sub(target);
  offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
  const viewed = target.clone().add(offset);
  return viewed;
}

function lookVector(position: THREE.Vector3, target: THREE.Vector3) {
  const direction = target.clone().sub(position).normalize();
  return {
    direction: direction.toArray(),
    headingDeg: THREE.MathUtils.radToDeg(Math.atan2(direction.x, direction.z)),
    pitchDeg: THREE.MathUtils.radToDeg(Math.asin(direction.y)),
  };
}

function hotspotView(id: string) {
  const hotspot = landmark!.hotspots.find((item) => item.id === id);
  if (!hotspot) throw new Error(`missing hotspot ${id}`);
  const position = new THREE.Vector3(...hotspot.cameraPos);
  const target = new THREE.Vector3(...hotspot.lookTarget);
  return {
    preset: 'hotspot',
    position: hotspot.cameraPos,
    target: hotspot.lookTarget,
    ...lookVector(position, target),
    fov: 40,
  };
}

const viewport = { width: 1440, height: 900 };
const canvas = { width: 1440, height: 836 };
const aspect = canvas.width / canvas.height;
const overview = framing(aspect, 'overview');
const low = framing(aspect, 'low');
const top = framing(aspect, 'top');
const sidePosition = rotateAroundY(overview.position, overview.target, 1.6);
const backPosition = rotateAroundY(overview.position, overview.target, 3.2);
const frontElevationPosition = rotateAroundY(
  overview.position,
  overview.target,
  -0.48,
);

const views = {
  front_overview: {
    preset: 'overview',
    position: overview.position.toArray(),
    target: overview.target.toArray(),
    ...lookVector(overview.position, overview.target),
  },
  side_92deg: {
    preset: 'overview + ArrowLeft x10',
    position: sidePosition.toArray(),
    target: overview.target.toArray(),
    ...lookVector(sidePosition, overview.target),
  },
  back_183deg: {
    preset: 'overview + ArrowLeft x20',
    position: backPosition.toArray(),
    target: overview.target.toArray(),
    ...lookVector(backPosition, overview.target),
  },
  front_elevation: {
    preset: 'overview + ArrowRight x3',
    position: frontElevationPosition.toArray(),
    target: overview.target.toArray(),
    ...lookVector(frontElevationPosition, overview.target),
  },
  low: {
    preset: 'low',
    position: low.position.toArray(),
    target: low.target.toArray(),
    ...lookVector(low.position, low.target),
  },
  top: {
    preset: 'top',
    position: top.position.toArray(),
    target: top.target.toArray(),
    ...lookVector(top.position, top.target),
  },
  shell_detail: hotspotView('sydney-shells'),
  tile_detail: hotspotView('sydney-tiles'),
  glass_detail: hotspotView('sydney-glass'),
  rib_detail: hotspotView('sydney-ribs'),
  stair_detail: hotspotView('sydney-podium'),
};

const report = {
  architecture: 'Sydney Opera House',
  targetPeriod: '1973 completed exterior, podium and harbour forecourt',
  computedAt: new Date().toISOString(),
  viewport,
  canvas,
  aspect,
  modelBounds: {
    min: bounds.min.toArray(),
    max: bounds.max.toArray(),
    size: size.toArray(),
  },
  views,
};

writeFileSync(
  new URL('../evidence/camera-views.json', import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
  'utf8',
);
console.log(JSON.stringify(report, null, 2));
