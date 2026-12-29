import * as THREE from 'three';
import type { LandmarkHotspot } from '../../../landmarks/src/data/landmarks.ts';
import type { MatrixView } from './generate-views.ts';

type Anchor = {
  key: string;
  label: string;
  point: THREE.Vector3;
  direction: THREE.Vector3;
  distance: number;
  part?: string;
};

const up = new THREE.Vector3(0, 1, 0);
const degrees = THREE.MathUtils.radToDeg;
const tuple = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z].map(n => Number(n.toFixed(6))) as [number, number, number];

// Sample real world-space faces, including merged batches. The projected depth
// grid is a candidate selector. Only the WebGL capture can confirm visibility.
function sampleSurfaces(root: THREE.Group) {
  const samples: { point: THREE.Vector3; part: string; underside: boolean }[] = [];
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh) || !mesh.visible) return;
    const { index, attributes: { position } } = mesh.geometry;
    const faces = (index?.count ?? position.count) / 3;
    const stride = Math.max(1, Math.floor(faces / 900));
    const vertex = (i: number) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i < faces; i += stride) {
      const a = vertex(i * 3), b = vertex(i * 3 + 1), c = vertex(i * 3 + 2);
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (!normal.lengthSq()) continue;
      samples.push({ point: a.add(b).add(c).divideScalar(3), part: mesh.name, underside: normal.y < -.5 });
    }
  });
  return samples;
}

export function detailViews(root: THREE.Group, bounds: THREE.Box3, hotspots: LandmarkHotspot[]): MatrixView[] {
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const span = Math.max(size.x, size.z, size.y);
  const samples = sampleSurfaces(root);
  const anchors: Anchor[] = hotspots.map(h => {
    const point = new THREE.Vector3(...h.lookTarget);
    const offset = new THREE.Vector3(...h.cameraPos).sub(point);
    return { key: `hot-${h.id}`, label: h.label, point, direction: offset.clone().normalize(), distance: Math.max(.38, offset.length() * .85) };
  });
  const used = new Set<string>();
  const distance = Math.max(.42, Math.min(span * .14, Math.max(size.x, size.z) * .26));
  // Cover the entire perimeter at three heights, then target distinct joints,
  // underside and edge details. Narrow towers keep a tighter lens on the shaft.
  for (let i = 0; i < 32 - hotspots.length; i++) {
    const detail = i >= 24;
    const band = Math.floor(i / 8);
    const az = (i % 8) * 45 + (band % 2) * 22.5;
    const angle = THREE.MathUtils.degToRad(az);
    const radial = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const tangent = new THREE.Vector3(radial.z, 0, -radial.x);
    const width = Math.abs(tangent.x) * size.x + Math.abs(tangent.z) * size.z;
    const targetY = bounds.min.y + size.y * (detail ? [.25, .55, .75, .9][i % 4] : [.13, .48, .82][band]);
    const grid = new Map<number, { sample: typeof samples[number]; depth: number; side: number }>();
    for (const sample of samples) {
      const p = sample.point;
      const side = ((p.x - center.x) * tangent.x + (p.z - center.z) * tangent.z) / width;
      const depth = (p.x - center.x) * radial.x + (p.z - center.z) * radial.z;
      const cell = Math.floor((side + .5) * 64) + 64 * Math.floor((p.y - bounds.min.y) / size.y * 64);
      if ((grid.get(cell)?.depth ?? -Infinity) < depth) grid.set(cell, { sample, depth, side });
    }
    let best: typeof samples[number] | undefined;
    let bestScore = Infinity;
    for (const { sample, side } of grid.values()) {
      const height = Math.abs(sample.point.y - targetY) / size.y;
      const edge = Math.abs(side - (detail ? .15 : 0));
      let score = height * 2 + edge;
      if (used.has(sample.part)) score += detail ? .55 : .08;
      if (/ground|terrain|plinth|backdrop|water|landscape|vegetation|road|lawn/i.test(sample.part)) score += .45;
      if (detail && /joint|eave|cornice|rafter|bracket|arch|stair|pier|shell|truss|support|cable|portal|roof|window|finial|lintel|balustr/i.test(sample.part)) score -= .16;
      if (detail && sample.underside) score -= .12;
      if (anchors.some(a => a.point.distanceToSquared(sample.point) < (distance * .24) ** 2)) score += .7;
      if (score < bestScore) { bestScore = score; best = sample; }
    }
    if (!best) throw new Error('No visible building surface');
    used.add(best.part);
    anchors.push({ key: `surface-${String(i + 1).padStart(2, '0')}`, label: best.part.split(':').pop()!,
      point: best.point, direction: radial, part: best.part, distance: distance * (detail ? .68 : 1) });
  }
  const ray = new THREE.Raycaster();
  function hitAt(point: THREE.Vector3, direction: THREE.Vector3, length: number) {
    const eye = point.clone().addScaledVector(direction, length);
    eye.y = Math.max(.08, eye.y);
    ray.set(eye, point.clone().sub(eye).normalize());
    ray.near = .04;
    ray.far = length * 1.25;
    return ray.intersectObject(root, true)[0];
  }
  return anchors.flatMap((a, i) => {
    const sign = i % 2 ? -1 : 1;
    // A projected face may lie behind glass or a foreground rail. Anchor the
    // group to the actual first surface, keeping authored hotspot targets intact.
    if (a.part) {
      const hit = hitAt(a.point, a.direction, a.distance);
      if (hit && hit.object.name !== a.part) {
        a.point = hit.point;
        a.part = hit.object.name;
        a.label = a.part.split(':').pop()!;
      }
    }
    const side = a.direction.clone().applyAxisAngle(up, sign * .55).normalize();
    const third = a.direction.clone().applyAxisAngle(up, -sign * .35);
    // A lower eye reveals soffits. Where the ground blocks that view, inspect
    // the upper edge instead and record the actual camera direction.
    const below = a.point.y - a.distance * .34 > Math.max(0, bounds.min.y) + .08;
    third.y = below ? -.46 : .52;
    third.normalize();
    const directions = [a.direction, side, third];
    const observed: THREE.Vector3[] = [];
    return directions.map((d, j) => {
      const distance = a.distance * [1, .84, .65][j];
      function eyeFor(direction: THREE.Vector3, length: number) {
        const pos = a.point.clone().addScaledVector(direction, length);
        pos.y = Math.max(.08, pos.y);
        return pos;
      }
      const alternatives = [d];
      for (const angle of [-.8, .8, -1.2, 1.2]) alternatives.push(d.clone().applyAxisAngle(up, angle));
      // A soffit view can sit behind a terrace or another roof. Try looking
      // down on the joint instead, then check the first intersection again.
      if (j) {
        for (const angle of [-.55, .55, 0, -1.1, 1.1]) {
          const raised = a.direction.clone().applyAxisAngle(up, angle);
          raised.y = .72;
          alternatives.push(raised.normalize());
        }
      }
      let eye: THREE.Vector3 | undefined;
      let fallback: THREE.Vector3 | undefined;
      for (const length of [distance, distance * .6, distance * 1.9]) {
        if (length !== distance) {
          for (const angle of [-.5, .5, -1, 1, -1.5, 1.5]) {
            const oblique = a.direction.clone().applyAxisAngle(up, angle);
            oblique.y = .27;
            alternatives.push(oblique.normalize());
          }
        }
        for (const candidate of alternatives) {
          const pos = eyeFor(candidate, length);
          const offset = pos.clone().sub(a.point);
          if (observed.some(previous => degrees(previous.angleTo(offset)) < 20)) continue;
          fallback ??= pos;
          const hit = hitAt(a.point, candidate, length);
          if (hit && hit.distance >= offset.length() * .7) { eye = pos; break; }
        }
        if (eye) break;
      }
      eye ??= fallback;
      if (!eye) throw new Error(`No distinct angle for ${a.key}`);
      const delta = eye.clone().sub(a.point);
      observed.push(delta);
      const purpose = ['定位与分格', '侧向进深与厚度', delta.y < 0 ? '仰视底面与接合' : '俯视边缘与接合'][j];
      return { id: `L-close-${a.key}-${'abc'[j]}`, kind: 'local-close', label: `${a.label} · ${purpose}`,
        feature: a.key, purpose, part: a.part, target: tuple(a.point), eye: tuple(eye), fovDeg: 40,
        elevationDeg: degrees(Math.atan2(delta.y, Math.hypot(delta.x, delta.z))),
        azimuthDeg: (degrees(Math.atan2(delta.x, delta.z)) + 360) % 360 };
    });
  });
}
