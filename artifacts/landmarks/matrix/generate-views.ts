/** Generate locked, model-space camera plans for a new landmark review. */
import { detailViews } from './detail-views.ts';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { LANDMARKS } from '../../../src/data/landmarks.ts';
import { buildArchitectureModel } from '../../../src/components/landmarks/architectureBuilders.ts';

type Vec = [number, number, number];

const HERE = dirname(fileURLToPath(import.meta.url));
const run = process.env.LANDMARK_RUN?.trim();
if (!run) throw new Error('Set LANDMARK_RUN to a NEW round name, e.g. $env:LANDMARK_RUN = "temple-review-01"');
if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(run) || run === 'optimization-20261223') throw new Error('Invalid LANDMARK_RUN: use a new lowercase round name');
const OUT = join(HERE, '..', 'local', run, 'views');
const FOV = 40;
// Actual WebGL drawing buffer at a 1440x900 browser viewport (canvas sits beside
// the landmark dock): 1060x836 CSS px at DPR 1. Using the true aspect prevents
// wide landmarks from clipping on the left/right at low elevations.
const CANVAS_W = 1060;
const CANVAS_H = 836;
const ASPECT = CANVAS_W / CANVAS_H;
const LIMIT_X = 0.9;
const LIMIT_Y = 0.9;
const TAN = Math.tan((FOV * Math.PI) / 360);

export interface MatrixView {
  id: string;
  kind: 'panorama' | 'local-mid' | 'local-close' | 'local-extra';
  label: string;
  elevationDeg: number;
  azimuthDeg: number;
  target: Vec;
  eye: Vec;
  fovDeg: number;
  up?: Vec;
  feature?: string;
  purpose?: string;
  part?: string;
}

const r4 = (v: number) => Math.round(v * 10000) / 10000;
const vec = (v: THREE.Vector3): Vec => [r4(v.x), r4(v.y), r4(v.z)];

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
const normalize = (a: Vec): Vec => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Camera-to-eye unit direction: azimuth 0 = +Z, 90 = +X. */
function dirFrom(azDeg: number, elDeg: number): Vec {
  const az = (azDeg * Math.PI) / 180;
  const el = (elDeg * Math.PI) / 180;
  const c = Math.cos(el);
  return [Math.sin(az) * c, Math.sin(el), Math.cos(az) * c];
}

function boxCorners(
  min: Vec,
  max: Vec,
): Vec[] {
  const out: Vec[] = [];
  for (const x of [min[0], max[0]])
    for (const y of [min[1], max[1]])
      for (const z of [min[2], max[2]]) out.push([x, y, z]);
  return out;
}

/** True when every corner sits inside the safe frame for a camera at origin + dir*R. */
function fitsFrom(
  origin: Vec,
  target: Vec,
  dir: Vec,
  upHint: Vec,
  R: number,
  corners: Vec[],
): boolean {
  const eye = add(origin, mul(dir, R));
  const forward = normalize(sub(target, eye));
  const right = normalize(cross(forward, upHint));
  const up = cross(right, forward);
  const rLen = length(right);
  if (rLen < 1e-6) return false;
  for (const p of corners) {
    const v = sub(p, eye);
    const z = dot(v, forward);
    if (z <= 0.001) return false;
    const x = dot(v, right) / z / (TAN * ASPECT);
    const y = dot(v, up) / z / TAN;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (Math.abs(x) > LIMIT_X || Math.abs(y) > LIMIT_Y) return false;
  }
  return true;
}

/**
 * Smallest orbit radius (from origin, toward dir) that fits all corners.
 * `origin` is the base reference for panoramas, the region centre for locals.
 */
function fitFrom(
  origin: Vec,
  target: Vec,
  dir: Vec,
  upHint: Vec,
  corners: Vec[],
): number {
  let lo = 0.01;
  let hi = 0.5;
  let guard = 0;
  while (!fitsFrom(origin, target, dir, upHint, hi, corners) && guard++ < 24) hi *= 2;
  if (guard >= 24) return 2000;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (fitsFrom(origin, target, dir, upHint, mid, corners)) hi = mid;
    else lo = mid;
  }
  return hi;
}

function main() {
  const selected = process.argv.slice(2);
  const targets = LANDMARKS.filter(l => !selected.length || selected.includes(l.id));
  if (selected.length && targets.length !== selected.length) throw new Error('Unknown or repeated landmark ID');
  mkdirSync(OUT, { recursive: true });
  const index: Array<Record<string, unknown>> = [];

  for (const landmark of targets) {
    if (existsSync(join(OUT, `${landmark.id}.json`))) {
      console.log(`${landmark.id}: using locked plan`);
      continue;
    }
    const model = buildArchitectureModel(landmark.id);
    model.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.root);
    const min: Vec = [r4(box.min.x), r4(box.min.y), r4(box.min.z)];
    const max: Vec = [r4(box.max.x), r4(box.max.y), r4(box.max.z)];
    const size: Vec = [r4(max[0] - min[0]), r4(max[1] - min[1]), r4(max[2] - min[2])];
    const center: Vec = [r4((min[0] + max[0]) / 2), r4((min[1] + max[1]) / 2), r4((min[2] + max[2]) / 2)];
    const base: Vec = [center[0], r4(min[1]), center[2]];
    const corners = boxCorners(min, max);
    const views: MatrixView[] = [];

    const rings = [
      { el: 2.5, step: 30, offset: 0, count: 12 },
      { el: 15, step: 30, offset: 15, count: 12 },
      { el: 30, step: 45, offset: 0, count: 8 },
      { el: 45, step: 45, offset: 22.5, count: 8 },
      { el: 60, step: 90, offset: 0, count: 4 },
      { el: 75, step: 90, offset: 45, count: 4 },
      { el: 90, step: 360, offset: 0, count: 1 },
    ];
    let panIndex = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const el = ring.el;
        const az = ring.count === 1 ? 0 : (ring.offset + i * ring.step) % 360;
        const elLabel = String(Math.round(el)).padStart(2, '0');
        const azLabel = Number.isInteger(az) ? String(az).padStart(3, '0') : String(az).replace('.', 'p');
        const id = el === 90 ? `P-e90-a000-top` : `P-e${elLabel}-a${azLabel}`;
        const dir = dirFrom(az, el);
        const up: Vec | undefined = el === 90 ? [0, 0, -1] : undefined;
        const upHint = up ?? [0, 1, 0];
        const R = fitFrom(base, center, dir, upHint, corners);
        const eye = add(base, mul(dir, R));
        views.push({
          id,
          kind: 'panorama',
          label: `全景 · 仰角${el}° · 方位${az}°`,
          elevationDeg: el,
          azimuthDeg: az,
          target: center,
          eye: [r4(eye[0]), r4(eye[1]), r4(eye[2])],
          fovDeg: FOV,
          ...(up ? { up } : {}),
        });
        panIndex++;
      }
    }
    if (panIndex !== 49) throw new Error(`${landmark.id}: panorama count ${panIndex}`);

    // ---- 24 regional mid shots ---------------------------------------------
    const bands: Array<{ name: string; label: string; y0f: number; y1f: number; el: number; azs: number[] }> = [
      { name: 'base', label: '基座与入口', y0f: 0, y1f: 0.30, el: 10, azs: [0, 45, 90, 135, 180, 225, 270, 315] },
      { name: 'facade', label: '主体立面与转角', y0f: 0.28, y1f: 0.72, el: 15, azs: [0, 45, 90, 135, 180, 225, 270, 315] },
      { name: 'crown', label: '顶部与屋面', y0f: 0.68, y1f: 1.0, el: 12, azs: [0, 45, 90, 135, 180, 225, 270, 315] },
    ];
    let midCount = 0;
    for (const band of bands) {
      const y0 = r4(min[1] + band.y0f * size[1]);
      const y1 = r4(min[1] + band.y1f * size[1]);
      const bmin: Vec = [min[0], y0, min[2]];
      const bmax: Vec = [max[0], y1, max[2]];
      const bcenter: Vec = [center[0], r4((y0 + y1) / 2), center[2]];
      const bc = boxCorners(bmin, bmax);
      for (const az of band.azs) {
        const dir = dirFrom(az, band.el);
        const R = fitFrom(bcenter, bcenter, dir, [0, 1, 0], bc);
        const eye = add(bcenter, mul(dir, R));
        views.push({
          id: `L-mid-${band.name}-a${String(az).padStart(3, '0')}`,
          kind: 'local-mid',
          label: `局部中景 · ${band.label} · 方位${az}° · 仰角${band.el}°`,
          elevationDeg: band.el,
          azimuthDeg: az,
          target: bcenter,
          eye: [r4(eye[0]), r4(eye[1]), r4(eye[2])],
          fovDeg: FOV,
        });
        midCount++;
      }
    }
    if (midCount !== 24) throw new Error(`${landmark.id}: local mid count ${midCount}`);

    const close = detailViews(model.root, box, landmark.hotspots);
    if (close.length !== 96) throw new Error(`${landmark.id}: closeup count ${close.length}`);
    views.push(...close);

    const out = {
      schema: 2,
      landmark: landmark.id,
      nameZh: landmark.nameZh,

      coordinateSystem: {
        axes: 'builder local axes; Y up',
        frontAxis: '+Z is azimuth 0; +X is azimuth 90',
        azimuth: 'degrees clockwise from +Z: eye = base + R*(sin(az)*cos(el), sin(el), cos(az)*cos(el))',
        elevation: 'degrees above the horizontal plane through the footprint base reference',
        baseReference: base,
        groundBaselineY: min[1],
      },
      fovDeg: FOV,
      aspect: ASPECT,
      viewport: { width: 1440, height: 900 },
      canvas: { width: CANVAS_W, height: CANVAS_H },
      boundingBox: { min, max, size, center },
      counts: { panorama: 49, localMid: 24, localClose: 96, total: 169 },
      views,
      hotspots: landmark.hotspots.map((h) => ({ id: h.id, label: h.label })),
    };
    writeFileSync(join(OUT, `${landmark.id}.json`), JSON.stringify(out, null, 2), { encoding: 'utf8', flag: 'wx' });
    model.dispose();
    console.log(`${landmark.id}: ${views.length} views`);
  }
  for (const landmark of LANDMARKS) {
    const path = join(OUT, `${landmark.id}.json`);
    index.push({ landmark: landmark.id, nameZh: landmark.nameZh, views: existsSync(path) ? 169 : 0 });
  }
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 2), 'utf8');
}

main();
