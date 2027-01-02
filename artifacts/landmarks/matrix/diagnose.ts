/** Fast geometric & structural diagnostics for a single landmark model.
 *
 * Usage:
 *   npm run landmarks:diagnose -- <landmark-id> [--json <output-path>]
 *   npx --yes tsx artifacts/landmarks/matrix/diagnose.ts hagia-sophia --json artifacts/landmarks/local/run/hagia-sophia/diagnose.json
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { LANDMARKS, type LandmarkId } from '../../../landmarks/src/data/landmarks.ts';
import { buildArchitectureModel } from '../../../landmarks/src/buildings/architectureBuilders.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..', '..');

const r4 = (v: number) => Math.round(v * 10000) / 10000;
const vecArr = (v: THREE.Vector3): [number, number, number] => [r4(v.x), r4(v.y), r4(v.z)];

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectSourceFiles(full, out);
    else if (/\.(ts|tsx|css)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

/** Matches Python common.py source_revision() for cross-tool freshness checking. */
function computeSourceRevision(): string {
  const files = collectSourceFiles(join(REPO, 'src'));
  collectSourceFiles(join(REPO, 'landmarks', 'src'), files);
  for (const extra of [join(REPO, 'package-lock.json'), join(REPO, 'vite.config.ts'), join(HERE, 'capture.py')]) {
    if (existsSync(extra)) files.push(extra);
  }
  files.sort((a, b) => relative(REPO, a).replaceAll('\\', '/').localeCompare(relative(REPO, b).replaceAll('\\', '/')));
  const map: Record<string, string> = {};
  for (const file of files) {
    const rel = relative(REPO, file).replaceAll('\\', '/');
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
    map[rel] = hash;
  }
  // Canonical sorted JSON matching Python json.dumps(data, sort_keys=True)
  const keys = Object.keys(map).sort();
  const payload = '{' + keys.map((k) => `${JSON.stringify(k)}: ${JSON.stringify(map[k])}`).join(', ') + '}';
  return createHash('sha256').update(payload).digest('hex');
}

interface Tri {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  cx: number; cy: number; cz: number;
  compId: number;
  minX: number; minY: number; minZ: number;
  maxX: number; maxY: number; maxZ: number;
}

interface CompInfo {
  id: number;
  meshName: string;
  triCount: number;
  minX: number; minY: number; minZ: number;
  maxX: number; maxY: number; maxZ: number;
  volume: number;
  lowSamples: Array<[number, number, number]>;
  extremes: Array<[number, number, number] | null>; // -x,+x,-y,+y,-z,+z
  sumX: number; sumY: number; sumZ: number; vertCount: number;
}

interface FloatingReport {
  meshName: string;
  minY: number;
  size: [number, number, number];
  center: [number, number, number];
  triCount: number;
  nearestGap: number;
  reason: 'disconnected' | 'inside-container-gap';
}

function updateExtremes(comp: CompInfo, x: number, y: number, z: number) {
  const ex = comp.extremes;
  if (!ex[0] || x < ex[0][0]) ex[0] = [x, y, z];
  if (!ex[1] || x > ex[1][0]) ex[1] = [x, y, z];
  if (!ex[2] || y < ex[2][1]) ex[2] = [x, y, z];
  if (!ex[3] || y > ex[3][1]) ex[3] = [x, y, z];
  if (!ex[4] || z < ex[4][2]) ex[4] = [x, y, z];
  if (!ex[5] || z > ex[5][2]) ex[5] = [x, y, z];
}

function pushLowSample(samples: Array<[number, number, number]>, x: number, y: number, z: number, maxN = 12) {
  if (samples.length < maxN) {
    samples.push([x, y, z]);
    return;
  }
  let worstIdx = 0;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i][1] > samples[worstIdx][1]) worstIdx = i;
  }
  if (y < samples[worstIdx][1]) samples[worstIdx] = [x, y, z];
}

function aabbIntersectsExpanded(a: CompInfo, b: CompInfo, tol: number): boolean {
  return (
    a.minX - tol <= b.maxX && a.maxX + tol >= b.minX &&
    a.minY - tol <= b.maxY && a.maxY + tol >= b.minY &&
    a.minZ - tol <= b.maxZ && a.maxZ + tol >= b.minZ
  );
}

function summarizeMaterial(mat: THREE.Material | THREE.Material[]): string {
  const list = Array.isArray(mat) ? mat : [mat];
  const m = list[0];
  if (!m) return 'none';
  if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
    const color = '#' + m.color.getHexString();
    const parts = [m.type.replace('Material', ''), color, `r=${m.roughness.toFixed(2)}`, `m=${m.metalness.toFixed(2)}`];
    if (m.transparent) parts.push(`op=${m.opacity.toFixed(2)}`);
    return parts.join(' ');
  }
  return m.type;
}

function main() {
  const argv = process.argv.slice(2);
  let landmarkId = '';
  let jsonOut = '';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--json' && argv[i + 1]) {
      jsonOut = argv[++i];
    } else if (!argv[i].startsWith('-') && !landmarkId) {
      landmarkId = argv[i];
    }
  }
  if (!landmarkId) {
    console.error('Usage: npm run landmarks:diagnose -- <landmark-id> [--json <output-path>]');
    process.exit(1);
  }
  const landmark = LANDMARKS.find((l) => l.id === landmarkId);
  if (!landmark) {
    console.error(`Unknown landmark id: ${landmarkId}`);
    process.exit(1);
  }

  const t0 = performance.now();
  const model = buildArchitectureModel(landmark.id as LandmarkId);
  model.root.updateMatrixWorld(true);
  const buildMs = Math.round((performance.now() - t0) * 100) / 100;

  try {
    const overallBox = new THREE.Box3().setFromObject(model.root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    overallBox.getSize(size);
    overallBox.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
    const totalVolume = Math.max(size.x * size.y * size.z, 1e-6);
    const groundY = overallBox.min.y;
    const tol = Math.max(0.025, maxDim * 0.004);
    const cellSize = Math.max(0.04, maxDim / 80);

    let meshCount = 0;
    let totalTriangles = 0;
    let nonFiniteVertices = 0;
    let degenerateTriangles = 0;
    const uniqueMaterials = new Set<string>();
    const partRows: Array<{
      name: string;
      yMin: number;
      yMax: number;
      size: [number, number, number];
      triangles: number;
      material: string;
    }> = [];
    const belowGroundMeshes: Array<{ name: string; minY: number }> = [];

    const tris: Tri[] = [];
    const comps: CompInfo[] = [];
    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const cross = new THREE.Vector3();

    model.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshCount++;
      const meshName = obj.name || `mesh-${meshCount}`;
      const geom = obj.geometry;
      const pos = geom.getAttribute('position');
      if (!pos) return;
      const idx = geom.index;
      const count = idx ? idx.count : pos.count;
      const meshTris = Math.floor(count / 3);
      totalTriangles += meshTris;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) if (m) uniqueMaterials.add(m.uuid);

      const mBox = new THREE.Box3();
      const parentMap = new Int32Array(pos.count);
      for (let i = 0; i < pos.count; i++) parentMap[i] = i;
      const find = (x: number): number => {
        let r = x;
        while (parentMap[r] !== r) r = parentMap[r];
        let c = x;
        while (c !== r) {
          const next = parentMap[c];
          parentMap[c] = r;
          c = next;
        }
        return r;
      };
      const union = (a: number, b: number) => {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) parentMap[ra] = rb;
      };

      // World-space quantized position merge to connect split-normal vertices inside a mesh.
      const worldVerts = new Float32Array(pos.count * 3);
      const quantMap = new Map<string, number>();
      for (let i = 0; i < pos.count; i++) {
        vA.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        if (!Number.isFinite(vA.x) || !Number.isFinite(vA.y) || !Number.isFinite(vA.z)) {
          nonFiniteVertices++;
          continue;
        }
        worldVerts[i * 3] = vA.x;
        worldVerts[i * 3 + 1] = vA.y;
        worldVerts[i * 3 + 2] = vA.z;
        mBox.expandByPoint(vA);
        const k = `${Math.round(vA.x * 10000)},${Math.round(vA.y * 10000)},${Math.round(vA.z * 10000)}`;
        const prev = quantMap.get(k);
        if (prev === undefined) quantMap.set(k, i);
        else union(i, prev);
      }

      if (!mBox.isEmpty()) {
        const mSize = new THREE.Vector3();
        mBox.getSize(mSize);
        partRows.push({
          name: meshName,
          yMin: r4(mBox.min.y),
          yMax: r4(mBox.max.y),
          size: vecArr(mSize),
          triangles: meshTris,
          material: summarizeMaterial(obj.material),
        });
        if (mBox.min.y < -0.05) {
          belowGroundMeshes.push({ name: meshName, minY: r4(mBox.min.y) });
        }
      }

      // First pass union triangles
      const triIndices: number[] = [];
      for (let i = 0; i < meshTris * 3; i += 3) {
        const i0 = idx ? idx.getX(i) : i;
        const i1 = idx ? idx.getX(i + 1) : i + 1;
        const i2 = idx ? idx.getX(i + 2) : i + 2;
        vA.set(worldVerts[i0 * 3], worldVerts[i0 * 3 + 1], worldVerts[i0 * 3 + 2]);
        vB.set(worldVerts[i1 * 3], worldVerts[i1 * 3 + 1], worldVerts[i1 * 3 + 2]);
        vC.set(worldVerts[i2 * 3], worldVerts[i2 * 3 + 1], worldVerts[i2 * 3 + 2]);
        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        cross.crossVectors(e1, e2);
        if (cross.lengthSq() < 1e-14) {
          degenerateTriangles++;
          continue;
        }
        union(i0, i1);
        union(i1, i2);
        triIndices.push(i0, i1, i2);
      }

      const rootToComp = new Map<number, number>();
      for (let t = 0; t < triIndices.length; t += 3) {
        const i0 = triIndices[t];
        const i1 = triIndices[t + 1];
        const i2 = triIndices[t + 2];
        const root = find(i0);
        let cid = rootToComp.get(root);
        if (cid === undefined) {
          cid = comps.length;
          rootToComp.set(root, cid);
          comps.push({
            id: cid,
            meshName,
            triCount: 0,
            minX: Infinity, minY: Infinity, minZ: Infinity,
            maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity,
            volume: 0,
            lowSamples: [],
            extremes: [null, null, null, null, null, null],
            sumX: 0, sumY: 0, sumZ: 0, vertCount: 0,
          });
        }
        const comp = comps[cid];
        comp.triCount++;

        const ax = worldVerts[i0 * 3], ay = worldVerts[i0 * 3 + 1], az = worldVerts[i0 * 3 + 2];
        const bx = worldVerts[i1 * 3], by = worldVerts[i1 * 3 + 1], bz = worldVerts[i1 * 3 + 2];
        const cx = worldVerts[i2 * 3], cy = worldVerts[i2 * 3 + 1], cz = worldVerts[i2 * 3 + 2];
        const tMinX = Math.min(ax, bx, cx), tMaxX = Math.max(ax, bx, cx);
        const tMinY = Math.min(ay, by, cy), tMaxY = Math.max(ay, by, cy);
        const tMinZ = Math.min(az, bz, cz), tMaxZ = Math.max(az, bz, cz);

        if (tMinX < comp.minX) comp.minX = tMinX;
        if (tMinY < comp.minY) comp.minY = tMinY;
        if (tMinZ < comp.minZ) comp.minZ = tMinZ;
        if (tMaxX > comp.maxX) comp.maxX = tMaxX;
        if (tMaxY > comp.maxY) comp.maxY = tMaxY;
        if (tMaxZ > comp.maxZ) comp.maxZ = tMaxZ;

        for (const [vx, vy, vz] of [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] as Array<[number, number, number]>) {
          pushLowSample(comp.lowSamples, vx, vy, vz);
          updateExtremes(comp, vx, vy, vz);
          comp.sumX += vx; comp.sumY += vy; comp.sumZ += vz; comp.vertCount++;
        }

        tris.push({
          ax, ay, az, bx, by, bz, cx, cy, cz,
          compId: cid,
          minX: tMinX, minY: tMinY, minZ: tMinZ,
          maxX: tMaxX, maxY: tMaxY, maxZ: tMaxZ,
        });
      }
    });

    for (const c of comps) {
      c.volume = Math.max(0, (c.maxX - c.minX) * (c.maxY - c.minY) * (c.maxZ - c.minZ));
    }

    // Build spatial hash for triangle nearest-distance checks
    const triGrid = new Map<string, number[]>();
    const bigTris: number[] = [];
    for (let i = 0; i < tris.length; i++) {
      const tr = tris[i];
      const x0 = Math.floor(tr.minX / cellSize), x1 = Math.floor(tr.maxX / cellSize);
      const y0 = Math.floor(tr.minY / cellSize), y1 = Math.floor(tr.maxY / cellSize);
      const z0 = Math.floor(tr.minZ / cellSize), z1 = Math.floor(tr.maxZ / cellSize);
      const cells = (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1);
      if (cells > 2000) {
        bigTris.push(i);
        continue;
      }
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) {
            const k = `${x},${y},${z}`;
            const bucket = triGrid.get(k);
            if (bucket) bucket.push(i);
            else triGrid.set(k, [i]);
          }
        }
      }
    }

    const triObj = new THREE.Triangle();
    const qPt = new THREE.Vector3();
    const closest = new THREE.Vector3();
    const seen = new Set<number>();

    function nearestDistToOtherComp(pt: [number, number, number], ownComp: number, searchRadius: number): number {
      qPt.set(pt[0], pt[1], pt[2]);
      const r = Math.min(4, Math.ceil(searchRadius / cellSize));
      const cx = Math.floor(pt[0] / cellSize);
      const cy = Math.floor(pt[1] / cellSize);
      const cz = Math.floor(pt[2] / cellSize);
      let best = Infinity;
      seen.clear();
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dz = -r; dz <= r; dz++) {
            const bucket = triGrid.get(`${cx + dx},${cy + dy},${cz + dz}`);
            if (!bucket) continue;
            for (const ti of bucket) {
              if (seen.has(ti)) continue;
              seen.add(ti);
              const tr = tris[ti];
              if (tr.compId === ownComp) continue;
              triObj.a.set(tr.ax, tr.ay, tr.az);
              triObj.b.set(tr.bx, tr.by, tr.bz);
              triObj.c.set(tr.cx, tr.cy, tr.cz);
              triObj.closestPointToPoint(qPt, closest);
              const d = closest.distanceTo(qPt);
              if (d < best) best = d;
              if (best <= tol * 0.25) return best;
            }
          }
        }
      }
      for (const ti of bigTris) {
        const tr = tris[ti];
        if (tr.compId === ownComp) continue;
        triObj.a.set(tr.ax, tr.ay, tr.az);
        triObj.b.set(tr.bx, tr.by, tr.bz);
        triObj.c.set(tr.cx, tr.cy, tr.cz);
        triObj.closestPointToPoint(qPt, closest);
        const d = closest.distanceTo(qPt);
        if (d < best) best = d;
      }
      return best;
    }

    function compSamples(comp: CompInfo): Array<[number, number, number]> {
      const out: Array<[number, number, number]> = [...comp.lowSamples];
      for (const ex of comp.extremes) if (ex) out.push(ex);
      if (comp.vertCount > 0) {
        out.push([comp.sumX / comp.vertCount, comp.sumY / comp.vertCount, comp.sumZ / comp.vertCount]);
      }
      return out.slice(0, 20);
    }

    // Component AABB spatial grid for fast BFS connectivity
    const compGrid = new Map<string, number[]>();
    const bigComps = new Set<number>();
    const compCell = Math.max(0.2, maxDim / 20);
    for (const c of comps) {
      if (c.volume > totalVolume * 0.25) bigComps.add(c.id);
      const x0 = Math.floor((c.minX - tol) / compCell), x1 = Math.floor((c.maxX + tol) / compCell);
      const y0 = Math.floor((c.minY - tol) / compCell), y1 = Math.floor((c.maxY + tol) / compCell);
      const z0 = Math.floor((c.minZ - tol) / compCell), z1 = Math.floor((c.maxZ + tol) / compCell);
      const cells = (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1);
      if (cells > 1000) {
        bigComps.add(c.id);
        continue;
      }
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) {
            const k = `${x},${y},${z}`;
            const bucket = compGrid.get(k);
            if (bucket) bucket.push(c.id);
            else compGrid.set(k, [c.id]);
          }
        }
      }
    }

    const adj: number[][] = Array.from({ length: comps.length }, () => []);
    const neighborsTmp = new Set<number>();
    const bigCompList = Array.from(bigComps);
    for (const c of comps) {
      neighborsTmp.clear();
      const x0 = Math.floor((c.minX - tol) / compCell), x1 = Math.floor((c.maxX + tol) / compCell);
      const y0 = Math.floor((c.minY - tol) / compCell), y1 = Math.floor((c.maxY + tol) / compCell);
      const z0 = Math.floor((c.minZ - tol) / compCell), z1 = Math.floor((c.maxZ + tol) / compCell);
      const cells = (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1);
      if (cells <= 1000) {
        for (let x = x0; x <= x1; x++) {
          for (let y = y0; y <= y1; y++) {
            for (let z = z0; z <= z1; z++) {
              const bucket = compGrid.get(`${x},${y},${z}`);
              if (!bucket) continue;
              for (const oid of bucket) if (oid !== c.id) neighborsTmp.add(oid);
            }
          }
        }
      }
      for (const bid of bigCompList) if (bid !== c.id) neighborsTmp.add(bid);
      for (const oid of neighborsTmp) {
        if (aabbIntersectsExpanded(c, comps[oid], tol)) {
          adj[c.id].push(oid);
        }
      }
    }

    const visited = new Uint8Array(comps.length);
    const queue: number[] = [];
    for (const c of comps) {
      if (c.minY <= groundY + tol) {
        visited[c.id] = 1;
        queue.push(c.id);
      }
    }
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (const nxt of adj[cur]) {
        if (!visited[nxt]) {
          visited[nxt] = 1;
          queue.push(nxt);
        }
      }
    }

    const floatingItems: FloatingReport[] = [];
    const searchRadius = Math.max(tol * 4, cellSize * 2);
    for (const c of comps) {
      const isGrounded = c.minY <= groundY + tol;
      if (isGrounded) continue;

      if (!visited[c.id]) {
        let minGap = Infinity;
        for (const pt of compSamples(c)) {
          const d = nearestDistToOtherComp(pt, c.id, searchRadius);
          if (d < minGap) minGap = d;
        }
        floatingItems.push({
          meshName: c.meshName,
          minY: r4(c.minY),
          size: [r4(c.maxX - c.minX), r4(c.maxY - c.minY), r4(c.maxZ - c.minZ)],
          center: [r4((c.minX + c.maxX) / 2), r4((c.minY + c.maxY) / 2), r4((c.minZ + c.maxZ) / 2)],
          triCount: c.triCount,
          nearestGap: Number.isFinite(minGap) ? r4(minGap) : -1,
          reason: 'disconnected',
        });
      } else if (!bigComps.has(c.id) && adj[c.id].length > 0 && adj[c.id].every((nid) => bigComps.has(nid))) {
        let minGap = Infinity;
        for (const pt of compSamples(c)) {
          const d = nearestDistToOtherComp(pt, c.id, searchRadius);
          if (d < minGap) minGap = d;
          if (minGap <= tol) break;
        }
        if (minGap > tol) {
          floatingItems.push({
            meshName: c.meshName,
            minY: r4(c.minY),
            size: [r4(c.maxX - c.minX), r4(c.maxY - c.minY), r4(c.maxZ - c.minZ)],
            center: [r4((c.minX + c.maxX) / 2), r4((c.minY + c.maxY) / 2), r4((c.minZ + c.maxZ) / 2)],
            triCount: c.triCount,
            nearestGap: Number.isFinite(minGap) ? r4(minGap) : -1,
            reason: 'inside-container-gap',
          });
        }
      }
    }

    floatingItems.sort((a, b) => {
      const va = a.size[0] * a.size[1] * a.size[2];
      const vb = b.size[0] * b.size[1] * b.size[2];
      return vb - va || b.triCount - a.triCount;
    });

    // Hotspots raycast & surface distance checks
    const raycaster = new THREE.Raycaster();
    const camPos = new THREE.Vector3();
    const lookTgt = new THREE.Vector3();
    const markerPos = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const hotspotReports = landmark.hotspots.map((h) => {
      camPos.set(h.cameraPos[0], h.cameraPos[1], h.cameraPos[2]);
      lookTgt.set(h.lookTarget[0], h.lookTarget[1], h.lookTarget[2]);
      markerPos.set(h.markerPos[0], h.markerPos[1], h.markerPos[2]);
      const targetDistance = camPos.distanceTo(lookTgt);
      dir.subVectors(lookTgt, camPos).normalize();
      raycaster.set(camPos, dir);
      raycaster.near = 0.01;
      raycaster.far = Math.max(targetDistance * 4, maxDim * 4);
      const hit = raycaster.intersectObject(model.root, true)[0];
      const hitDist = hit ? hit.distance : null;
      const markerDist = nearestDistToOtherComp([markerPos.x, markerPos.y, markerPos.z], -1, searchRadius * 2);
      const obstructed = hitDist !== null && targetDistance > 0.01 && hitDist < 0.55 * targetDistance;
      return {
        id: h.id,
        label: h.label,
        markerDistToSurface: Number.isFinite(markerDist) ? r4(markerDist) : null,
        cameraHitPart: hit ? hit.object.name || 'unnamed' : null,
        cameraHitDistance: hitDist !== null ? r4(hitDist) : null,
        targetDistance: r4(targetDistance),
        obstructed,
      };
    });

    const footprintX = size.x;
    const footprintZ = size.z;
    const maxFootprint = Math.max(footprintX, footprintZ, 1e-4);
    const report = {
      schema: 1,
      landmark: landmark.id,
      nameZh: landmark.nameZh,
      generatedAt: new Date().toISOString(),
      sourceRevision: computeSourceRevision(),
      buildMs,
      bounds: {
        min: vecArr(overallBox.min),
        max: vecArr(overallBox.max),
        size: vecArr(size),
        center: vecArr(center),
        height: r4(size.y),
        footprintX: r4(footprintX),
        footprintZ: r4(footprintZ),
        aspect: r4(size.y / maxFootprint),
        planRatio: r4(Math.max(footprintX, footprintZ) / Math.max(Math.min(footprintX, footprintZ), 1e-4)),
        minY: r4(groundY),
      },
      budget: {
        meshCount,
        meshBudgetOk: meshCount >= 4 && meshCount <= 160,
        totalTriangles,
        uniqueMaterials: uniqueMaterials.size,
        nonFiniteVertices,
        degenerateTriangles,
      },
      parts: partRows.sort((a, b) => b.triangles - a.triangles).slice(0, 40),
      grounding: {
        minY: r4(groundY),
        belowGroundMeshes,
      },
      floating: {
        tolerance: r4(tol),
        components: comps.length,
        floatingCount: floatingItems.length,
        items: floatingItems.slice(0, 30),
      },
      hotspots: hotspotReports,
    };

    const elapsedMs = Math.round((performance.now() - t0) * 100) / 100;
    if (jsonOut) {
      const target = resolve(jsonOut);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, JSON.stringify(report, null, 2) + '\n', 'utf-8');
    }

    const b = report.bounds;
    const bg = report.budget;
    console.log(
      `[diagnose] ${landmark.id} (${landmark.nameZh}) · build=${buildMs}ms total=${elapsedMs}ms`,
    );
    console.log(
      `  bounds: X=${b.footprintX} Z=${b.footprintZ} H=${b.height} minY=${b.minY} aspect=${b.aspect} planRatio=${b.planRatio}`,
    );
    console.log(
      `  budget: meshes=${bg.meshCount} (${bg.meshBudgetOk ? 'OK' : 'OUT'}) tris=${bg.totalTriangles} mats=${bg.uniqueMaterials} nonFinite=${bg.nonFiniteVertices} degen=${bg.degenerateTriangles}`,
    );
    console.log(
      `  grounding: minY=${report.grounding.minY} belowGround=${belowGroundMeshes.length} | floating=${floatingItems.length} (tol=${r4(tol)}, comps=${comps.length})`,
    );
    for (const item of floatingItems.slice(0, 8)) {
      console.log(
        `    - float[${item.reason}] ${item.meshName} minY=${item.minY} gap=${item.nearestGap} size=${item.size.join('x')}`,
      );
    }
    const obsCount = hotspotReports.filter((h) => h.obstructed).length;
    console.log(`  hotspots: ${hotspotReports.length} total, ${obsCount} obstructed`);
    for (const h of hotspotReports) {
      if (h.obstructed || h.cameraHitPart === null) {
        console.log(`    - hotspot ${h.id}: hit=${h.cameraHitPart ?? 'MISS'} dist=${h.cameraHitDistance}/${h.targetDistance} obstructed=${h.obstructed}`);
      }
    }
    if (jsonOut) {
      console.log(`  saved: ${jsonOut}`);
    }
  } finally {
    model.dispose();
  }
}

main();
