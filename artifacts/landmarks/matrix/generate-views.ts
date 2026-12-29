/** Generate camera plans for a landmark rebuild round.
 *
 * Default (v2, schema: 3): 10 high-value macro views + ~6 detail/hotspot views.
 * Add targeted photo-matched / blind-spot views in <round>/<id>/extra-views.json.
 *
 * Options:
 *   --force   Overwrite an existing plan (e.g. after major silhouette/bounds change)
 *   --legacy  Generate the old 169-view schema: 2 matrix
 */
import { detailViews } from './detail-views.ts';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { LANDMARKS } from '../../../landmarks/src/data/landmarks.ts';
import { buildArchitectureModel } from '../../../landmarks/src/buildings/architectureBuilders.ts';

type Vec = [number, number, number];

const HERE = dirname(fileURLToPath(import.meta.url));
const run = process.env.LANDMARK_RUN?.trim();
if (!run) throw new Error('Set LANDMARK_RUN to a round name, e.g. $env:LANDMARK_RUN = "hagia-rebuild-v2"');
if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(run) || run === 'optimization-20261223') {
  throw new Error('Invalid LANDMARK_RUN: use a lowercase round name');
}
const OUT = join(HERE, '..', 'local', run, 'views');
const FOV = 40;
// Actual WebGL drawing buffer at a 1440x900 browser viewport (canvas sits beside
// the landmark dock): 1060x836 CSS px at DPR 1.
const CANVAS_W = 1060;
const CANVAS_H = 836;
const ASPECT = CANVAS_W / CANVAS_H;
const LIMIT_X = 0.9;
const LIMIT_Y = 0.9;
const TAN = Math.tan((FOV * Math.PI) / 360);

export interface MatrixView {
  id: string;
  kind: 'macro' | 'detail' | 'panorama' | 'local-mid' | 'local-close' | 'local-extra';
  label: string;
  elevationDeg: number | 'custom';
  azimuthDeg: number | 'custom';
  target: Vec;
  eye: Vec;
  fovDeg: number;
  up?: Vec;
  feature?: string;
  purpose?: string;
  part?: string;
}

const r4 = (v: number) => Math.round(v * 10000) / 10000;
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

function boxCorners(min: Vec, max: Vec): Vec[] {
  const out: Vec[] = [];
  for (const x of [min[0], max[0]])
    for (const y of [min[1], max[1]])
      for (const z of [min[2], max[2]]) out.push([x, y, z]);
  return out;
}

function fitsFrom(origin: Vec, target: Vec, dir: Vec, upHint: Vec, R: number, corners: Vec[]): boolean {
  const eye = add(origin, mul(dir, R));
  const forward = normalize(sub(target, eye));
  const right = normalize(cross(forward, upHint));
  const up = cross(right, forward);
  if (length(right) < 1e-6) return false;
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

function fitFrom(origin: Vec, target: Vec, dir: Vec, upHint: Vec, corners: Vec[]): number {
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

function roundVec(v: Vec): Vec {
  return [r4(v[0]), r4(v[1]), r4(v[2])];
}

function buildCompactPlan(
  landmark: (typeof LANDMARKS)[number],
  min: Vec,
  max: Vec,
  size: Vec,
  center: Vec,
  base: Vec,
  corners: Vec[],
): MatrixView[] {
  const views: MatrixView[] = [];
  const macroSpecs: Array<{ id: string; label: string; az: number; el: number; up?: Vec; purpose: string }> = [
    { id: 'M-front', label: '正面立面', az: 0, el: 6, purpose: '核对正面比例、开间、门廊与主轮廓' },
    { id: 'M-right', label: '右侧立面', az: 90, el: 6, purpose: '核对进深比例、退台与侧面体块' },
    { id: 'M-back', label: '背面立面', az: 180, el: 6, purpose: '核对背面构造与不对称差异' },
    { id: 'M-left', label: '左侧立面', az: 270, el: 6, purpose: '核对左侧体量与附建关系' },
    { id: 'M-iso-fr', label: '前右 3/4', az: 40, el: 22, purpose: '核对体块组合、屋顶层次与转角' },
    { id: 'M-iso-br', label: '后右 3/4', az: 135, el: 22, purpose: '核对后右体量、屋面与连接' },
    { id: 'M-iso-bl', label: '后左 3/4', az: 225, el: 22, purpose: '核对后左体量、屋面与连接' },
    { id: 'M-iso-fl', label: '前左 3/4', az: 315, el: 22, purpose: '核对前左体量、立面转折' },
    { id: 'M-top', label: '正俯视', az: 0, el: 90, up: [0, 0, -1], purpose: '核对平面轮廓、轴线与屋顶分区' },
    { id: 'M-low', label: '贴地低仰', az: 25, el: 2.5, purpose: '核对接地、台基关系与高耸压迫感' },
  ];

  for (const spec of macroSpecs) {
    const dir = dirFrom(spec.az, spec.el);
    const upHint = spec.up ?? [0, 1, 0];
    const R = fitFrom(base, center, dir, upHint, corners);
    views.push({
      id: spec.id,
      kind: 'macro',
      label: spec.label,
      elevationDeg: spec.el,
      azimuthDeg: spec.az,
      target: center,
      eye: roundVec(add(base, mul(dir, R))),
      fovDeg: FOV,
      purpose: spec.purpose,
      ...(spec.up ? { up: spec.up } : {}),
    });
  }

  // Regional structural details: base & crown
  const bands: Array<{ id: string; label: string; y0f: number; y1f: number; az: number; el: number; purpose: string }> = [
    {
      id: 'D-base-front',
      label: '基座与入口',
      y0f: 0,
      y1f: 0.32,
      az: 15,
      el: 10,
      purpose: '核对基座接地、台阶、入口退深与柱脚',
    },
    {
      id: 'D-crown-iso',
      label: '顶部与冠部',
      y0f: 0.65,
      y1f: 1.0,
      az: 40,
      el: 16,
      purpose: '核对屋顶曲线、檐口、塔冠及接合收口',
    },
  ];
  for (const band of bands) {
    const y0 = r4(min[1] + band.y0f * size[1]);
    const y1 = r4(min[1] + band.y1f * size[1]);
    const bmin: Vec = [min[0], y0, min[2]];
    const bmax: Vec = [max[0], y1, max[2]];
    const bcenter: Vec = [center[0], r4((y0 + y1) / 2), center[2]];
    const bc = boxCorners(bmin, bmax);
    const dir = dirFrom(band.az, band.el);
    const R = fitFrom(bcenter, bcenter, dir, [0, 1, 0], bc);
    views.push({
      id: band.id,
      kind: 'detail',
      label: band.label,
      elevationDeg: band.el,
      azimuthDeg: band.az,
      target: bcenter,
      eye: roundVec(add(bcenter, mul(dir, R))),
      fovDeg: FOV,
      purpose: band.purpose,
    });
  }

  // Reuse actual interactive hotspots as detail views (and validate their framing).
  for (const h of landmark.hotspots) {
    const target: Vec = [r4(h.lookTarget[0]), r4(h.lookTarget[1]), r4(h.lookTarget[2])];
    let eye: Vec = [r4(h.cameraPos[0]), r4(h.cameraPos[1]), r4(h.cameraPos[2])];
    const dist = length(sub(eye, target));
    if (dist < 0.15) {
      const dir = dist > 1e-4 ? normalize(sub(eye, target)) : dirFrom(20, 15);
      eye = roundVec(add(target, mul(dir, 0.5)));
    }
    views.push({
      id: `D-hot-${h.id}`,
      kind: 'detail',
      label: `热点 · ${h.label}`,
      elevationDeg: 'custom',
      azimuthDeg: 'custom',
      target,
      eye,
      fovDeg: FOV,
      feature: `hot-${h.id}`,
      purpose: `核对热点视角：${h.partName}`,
    });
  }

  return views;
}

function buildLegacyPlan(
  landmark: (typeof LANDMARKS)[number],
  modelRoot: THREE.Object3D,
  box: THREE.Box3,
  min: Vec,
  max: Vec,
  size: Vec,
  center: Vec,
  base: Vec,
  corners: Vec[],
): MatrixView[] {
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
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const el = ring.el;
      const az = ring.count === 1 ? 0 : (ring.offset + i * ring.step) % 360;
      const elLabel = String(Math.round(el)).padStart(2, '0');
      const azLabel = Number.isInteger(az) ? String(az).padStart(3, '0') : String(az).replace('.', 'p');
      const id = el === 90 ? 'P-e90-a000-top' : `P-e${elLabel}-a${azLabel}`;
      const dir = dirFrom(az, el);
      const up: Vec | undefined = el === 90 ? [0, 0, -1] : undefined;
      const R = fitFrom(base, center, dir, up ?? [0, 1, 0], corners);
      views.push({
        id,
        kind: 'panorama',
        label: `全景 · 仰角${el}° · 方位${az}°`,
        elevationDeg: el,
        azimuthDeg: az,
        target: center,
        eye: roundVec(add(base, mul(dir, R))),
        fovDeg: FOV,
        ...(up ? { up } : {}),
      });
    }
  }
  const bands: Array<{ name: string; label: string; y0f: number; y1f: number; el: number; azs: number[] }> = [
    { name: 'base', label: '基座与入口', y0f: 0, y1f: 0.30, el: 10, azs: [0, 45, 90, 135, 180, 225, 270, 315] },
    { name: 'facade', label: '主体立面与转角', y0f: 0.28, y1f: 0.72, el: 15, azs: [0, 45, 90, 135, 180, 225, 270, 315] },
    { name: 'crown', label: '顶部与屋面', y0f: 0.68, y1f: 1.0, el: 12, azs: [0, 45, 90, 135, 180, 225, 270, 315] },
  ];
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
      views.push({
        id: `L-mid-${band.name}-a${String(az).padStart(3, '0')}`,
        kind: 'local-mid',
        label: `局部中景 · ${band.label} · 方位${az}° · 仰角${band.el}°`,
        elevationDeg: band.el,
        azimuthDeg: az,
        target: bcenter,
        eye: roundVec(add(bcenter, mul(dir, R))),
        fovDeg: FOV,
      });
    }
  }
  const close = detailViews(modelRoot, box, landmark.hotspots);
  if (close.length !== 96) throw new Error(`${landmark.id}: closeup count ${close.length}`);
  views.push(...close);
  return views;
}

function main() {
  const argv = process.argv.slice(2);
  const force = argv.includes('--force');
  const legacy = argv.includes('--legacy');
  const selected = argv.filter((arg) => !arg.startsWith('-'));
  const targets = LANDMARKS.filter((l) => !selected.length || selected.includes(l.id));
  if (selected.length && targets.length !== selected.length) {
    throw new Error('Unknown or repeated landmark ID');
  }
  mkdirSync(OUT, { recursive: true });
  const index: Array<Record<string, unknown>> = [];

  for (const landmark of targets) {
    const outPath = join(OUT, `${landmark.id}.json`);
    if (existsSync(outPath) && !force) {
      console.log(`${landmark.id}: using existing plan (pass --force to regenerate)`);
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

    const views = legacy
      ? buildLegacyPlan(landmark, model.root, box, min, max, size, center, base, corners)
      : buildCompactPlan(landmark, min, max, size, center, base, corners);

    const counts = legacy
      ? { panorama: 49, localMid: 24, localClose: 96, total: views.length }
      : {
          macro: views.filter((v) => v.kind === 'macro').length,
          detail: views.filter((v) => v.kind === 'detail').length,
          total: views.length,
        };

    const out = {
      schema: legacy ? 2 : 3,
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
      counts,
      views,
      hotspots: landmark.hotspots.map((h) => ({ id: h.id, label: h.label })),
    };
    writeFileSync(outPath, JSON.stringify(out, null, 2), { encoding: 'utf8' });
    model.dispose();
    console.log(`${landmark.id}: ${views.length} views (schema ${out.schema})`);
  }

  for (const landmark of LANDMARKS) {
    const path = join(OUT, `${landmark.id}.json`);
    if (!existsSync(path)) {
      index.push({ landmark: landmark.id, nameZh: landmark.nameZh, views: 0 });
      continue;
    }
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf-8'));
      index.push({
        landmark: landmark.id,
        nameZh: landmark.nameZh,
        schema: parsed.schema ?? 2,
        views: Array.isArray(parsed.views) ? parsed.views.length : 0,
      });
    } catch {
      index.push({ landmark: landmark.id, nameZh: landmark.nameZh, views: 0 });
    }
  }
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 2), 'utf8');
}

main();
