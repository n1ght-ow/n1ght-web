import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  lathe,
  relief,
  stone,
  variation,
  type Plan,
} from '../engine/architecturalGeometry';

const TAU = Math.PI * 2;

// Elliptical annulus in the XZ plane, extruded vertically from y to y + height.
// Unlike a scaled circle this keeps both semi-axes independent, which matters
// for the 189 x 156 m ellipse and for corridor widths measured in metres.
function ellipseBand(
  rxOuter: number,
  rzOuter: number,
  rxInner: number,
  rzInner: number,
  a0: number,
  a1: number,
  y: number,
  height: number,
) {
  const segments = Math.max(4, Math.ceil(Math.abs(a1 - a0) * 18));
  const points: Plan[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = a0 + ((a1 - a0) * i) / segments;
    points.push([rxOuter * Math.cos(a), rzOuter * Math.sin(a)]);
  }
  for (let i = 0; i <= segments; i++) {
    const a = a1 - ((a1 - a0) * i) / segments;
    points.push([rxInner * Math.cos(a), rzInner * Math.sin(a)]);
  }
  return footprint(points, y, height);
}

function ellipseRing(
  rx: number,
  rz: number,
  width: number,
  a0: number,
  a1: number,
  y: number,
  height: number,
) {
  return ellipseBand(rx, rz, rx - width, rz - width, a0, a1, y, height);
}

function rect(x0: number, x1: number, y0: number, y1: number): Plan[] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

// Roman semicircular arch outline (forward: left jamb -> extrados -> right jamb).
function roundArch(width: number, height: number, base: number, x = 0): Plan[] {
  const radius = width / 2;
  const spring = base + Math.max(0, height - radius);
  const outline: Plan[] = [[x - radius, base], [x - radius, spring]];
  for (let i = 1; i <= 10; i++) {
    const angle = Math.PI - (i / 10) * Math.PI;
    outline.push([x + Math.cos(angle) * radius, spring + Math.sin(angle) * radius]);
  }
  outline.push([x + radius, base]);
  return outline;
}

/**
 * Colosseum, present-day ruin (Flavian outer ring of the north arc flanked by
 * the Stern / Valadier buttresses, three rings of arcades, exposed cavea and
 * hypogeum). Evidence used for the reconstruction limits:
 *  - Platner & Ashby 1929 pp.7-9: 188-189 x 156 m outer ellipse, 7.05 / 6.45 /
 *    6.40 m clear arcade heights, 4.20 m arch width, 5.80 m and 4.50 m corridor
 *    widths, 80 radial walls, 86 x 54 m arena, 5.5-6 m deep hypogeum walls.
 *  - Official park pages: 33 surviving bays on the north side, 3 corbels per
 *    bay (240 total, A06 p.191), Stern (east, 1805-07) is a solid brick wedge,
 *    Valadier (west, 1822-27) repeats receding arches; southern 2026 paving
 *    covers 35 bays (arches 60-76 and 1-18) with 44 + 8 stone markers.
 *  - Wikimedia reference photos stored under the local round folder:
 *    north facade / south inner wall / aerial views show a continuous north
 *    attic cornice, a three-storey second ring (2 arcades + brick band with
 *    windows) around the south, and a steep cavea whose south half is stripped
 *    back to the radial walls and vault bands.
 */
// Solid elliptical wedge with a smooth sloping top: outer/inner curved faces,
// a ramped top surface and two end caps. Indexed with position/normal/uv so it
// can be merged with the extruded stone geometry without dropping attributes.
function curvedWedge(
  rxOuter: number, rzOuter: number, rxInner: number, rzInner: number,
  a0: number, a1: number, yBase: number, top0: number, top1: number, steps: number,
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const push = (x: number, y: number, z: number, u: number, v: number) => {
    positions.push(x, y, z);
    uvs.push(u, v);
    return positions.length / 3 - 1;
  };
  const rings: number[][] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const a = a0 + (a1 - a0) * t;
    const ox = rxOuter * Math.cos(a);
    const oz = rzOuter * Math.sin(a);
    const ix = rxInner * Math.cos(a);
    const iz = rzInner * Math.sin(a);
    const ty = top0 + (top1 - top0) * t;
    rings.push([
      push(ox, yBase, oz, t, 0),
      push(ox, ty, oz, t, 1),
      push(ix, yBase, iz, t, 0),
      push(ix, ty, iz, t, 1),
    ]);
  }
  const quad = (a: number, b: number, c: number, d: number) => {
    indices.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < steps; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    quad(r0[0], r0[1], r1[1], r1[0]);
    quad(r0[3], r0[2], r1[2], r1[3]);
    quad(r0[1], r0[3], r1[3], r1[1]);
  }
  const first = rings[0];
  const last = rings[steps];
  quad(first[0], first[2], first[3], first[1]);
  quad(last[1], last[3], last[2], last[0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Thin version of curvedWedge: only the top slab (base = top - thickness),
// used for smooth stone copings on the sloped brick wedges.
function curvedWedgeCap(
  rxOuter: number, rzOuter: number, rxInner: number, rzInner: number,
  a0: number, a1: number, top0: number, top1: number, thickness: number, steps: number,
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const push = (x: number, y: number, z: number, u: number, v: number) => {
    positions.push(x, y, z);
    uvs.push(u, v);
    return positions.length / 3 - 1;
  };
  const rings: number[][] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const a = a0 + (a1 - a0) * t;
    const ox = rxOuter * Math.cos(a);
    const oz = rzOuter * Math.sin(a);
    const ix = rxInner * Math.cos(a);
    const iz = rzInner * Math.sin(a);
    const ty = top0 + (top1 - top0) * t;
    const by = ty - thickness;
    rings.push([
      push(ox, by, oz, t, 0), push(ox, ty, oz, t, 1),
      push(ix, by, iz, t, 0), push(ix, ty, iz, t, 1),
    ]);
  }
  const quad = (a: number, b: number, c: number, d: number) => {
    indices.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < steps; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    quad(r0[0], r0[1], r1[1], r1[0]);
    quad(r0[3], r0[2], r1[2], r1[3]);
    quad(r0[1], r0[3], r1[3], r1[1]);
  }
  const first = rings[0];
  const last = rings[steps];
  quad(first[0], first[2], first[3], first[1]);
  quad(last[1], last[3], last[2], last[0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildColosseum(ctx: ArchitectureBuilderContext) {
  // ------------------------------------------------------------- materials
  const travertine = [0x9f8b71, 0xab977c, 0x8a765d, 0x948166].map((color) =>
    stone(ctx, color, 0.87, 0.0, 'masonry'),
  );
  const brick = stone(ctx, 0x6f5848, 0.9, 0.0, 'masonry');
  const brickLight = stone(ctx, 0x7b6350, 0.9, 0.0, 'masonry');
  const brickDark = stone(ctx, 0x4c3b2f, 0.92, 0.0, 'masonry');
  const patchStone = stone(ctx, 0xb1a086, 0.86, 0.0, 'masonry');
  const stoneShadow = stone(ctx, 0x5f5244, 0.93, 0.0, 'masonry');
  const ruinMasonry = stone(ctx, 0x7f6f5d, 0.92, 0.0, 'masonry');
  const weatherStain = stone(ctx, 0x76654f, 0.93, 0.0, 'masonry');
  const floor = stone(ctx, 0x7a6c5c, 0.93, 0.0, 'sandstone');
  const timber = stone(ctx, 0x987651, 0.80, 0.0, 'timber');
  const timberDark = stone(ctx, 0x77573a, 0.84, 0.0, 'timber');
  const bronze = stone(ctx, 0x57462c, 0.55, 0.45, 'bronze');
  const iron = stone(ctx, 0x2f2d2a, 0.55, 0.45, 'wroughtIron');
  const pavingNew = stone(ctx, 0xa58c66, 0.86, 0.0, 'masonry');
  const markerStone = stone(ctx, 0x6f5d49, 0.9, 0.0, 'masonry');

  // ------------------------------------------------------------- constants
  const unit = 3.94 / 94.5; // 1 unit = 23.98 m
  const rx = 3.94;
  const rz = 78 * unit;
  const bays = 80;
  const dTheta = TAU / bays;
  const datum = 0.055;
  const levelHeights = [10.45, 11.65, 11.65, 14.75].map((h) => h * unit);
  const totalWall = levelHeights.reduce((sum, h) => sum + h, 0);
  const wallTop = datum + totalWall;
  const tier3Top = datum + levelHeights[0] + levelHeights[1] + levelHeights[2];
  const atticH = levelHeights[3] - 0.02;
  const t1 = 2.7 * unit;
  const t2 = 2.5 * unit;
  const t3 = 2.1 * unit;
  const corridor1 = 5.8 * unit;
  const corridor2 = 4.5 * unit;
  const ring2Rx = rx - t1 / 2 - corridor1 - t2 / 2;
  const ring2Rz = rz - (rx - ring2Rx);
  const ring3Rx = ring2Rx - t2 / 2 - corridor2 - t3 / 2;
  const ring3Rz = rz - (rx - ring3Rx);
  const outerStart = 44;
  const outerEnd = 76;
  // Reference photos (Diliff dusk panorama, AlexanderVanLoon south elevation)
  // show the second ring as three arcaded storeys plus an 8.8 m brick storey
  // with large square windows: its top sits about 6 m below the outer attic.
  // Ring 3 is lower (two arcades + 7.2 m band) and carries the top of the cavea.
  const ring2BandH = 8.8 * unit;
  const ring3BandH = 7.2 * unit;
  const innerRingTop = tier3Top + ring2BandH;
  const arenaX = 43 * unit;
  const arenaZ = 27 * unit;
  const arenaFloorY = datum + 1.6 * unit;
  const podiumTop = arenaFloorY + 4.6 * unit;
  const caveaRx0 = arenaX + 0.10;
  const caveaRz0 = arenaZ + 0.10;
  const caveaRx1 = ring2Rx - t2 / 2;
  const caveaRz1 = ring2Rz - t2 / 2;
  const caveaTop = tier3Top - 0.006;
  const caveaRows = 48;
  const caveaRise = (caveaTop - podiumTop) / caveaRows;
  const caveaStepX = (caveaRx1 - caveaRx0) / caveaRows;
  const caveaStepZ = (caveaRz1 - caveaRz0) / caveaRows;

  const attach = (mesh: THREE.Object3D | undefined, name: string) => {
    if (mesh) mesh.name = `colosseum:${name}`;
    return mesh;
  };
  const annotate = (mesh: THREE.Object3D | undefined, data: Record<string, unknown>) => {
    if (mesh) mesh.userData = { ...mesh.userData, ...data };
    return mesh;
  };

  // ------------------------------------------------------------- ground
  attach(
    bunch(ctx, floor, [cylinder(1, 1, 0.032, 0, 0, 0, 128).scale(rx + 0.15, 1, rz + 0.15)], 'foundation'),
    'c01-ground',
  );
  // Crepidoma: two surviving travertine steps around the whole ellipse.
  attach(
    bunch(ctx, travertine[1], [
      ellipseRing(rx + 0.045, rz + 0.045, 0.130, 0, TAU, 0.032, 0.011),
      ellipseRing(rx + 0.022, rz + 0.022, 0.110, 0, TAU, 0.043, 0.012),
    ], 'foundation'),
    'c01-crepidoma-steps',
  );

  // 2026 southern ambulatory paving: official 35 bays (60-76 and 1-18 around
  // the south arc), mapped here to the bays next to the two buttresses.
  const isPavingBay = (i: number) => (i >= 27 && i <= 43) || i >= 77 || i <= 14;
  const pavingBays: number[] = [];
  for (let i = 0; i < bays; i++) if (isPavingBay(i)) pavingBays.push(i);
  // The 2026 southern ambulatory is a wide new platform spanning from the
  // second ring out to the old outer-ring line (replacing the crepidoma there),
  // with two crepidine steps on its outer edge.
  const paveOuterRx = rx + 0.045;
  const paveOuterRz = rz + 0.045;
  const paveSlabRx = rx - 0.045;
  const paveSlabRz = rz - 0.045;
  const paveInnerRx = ring2Rx + t2 / 2 + 0.004;
  const paveInnerRz = ring2Rz + t2 / 2 + 0.004;
  const pavingGeoms: THREE.BufferGeometry[] = [];
  const crepidineGeoms: THREE.BufferGeometry[] = [];
  const jointGeoms: THREE.BufferGeometry[] = [];
  for (const i of pavingBays) {
    const a0 = i * dTheta + 0.0015;
    const a1 = (i + 1) * dTheta - 0.0015;
    // Main paving slab, then two crepidine steps (19/38 cm in the 2026 project)
    // rising to the travertine base.
    pavingGeoms.push(ellipseBand(paveSlabRx, paveSlabRz, paveInnerRx, paveInnerRz, a0, a1, 0.034, 0.022));
    crepidineGeoms.push(ellipseBand(rx, rz, paveSlabRx, paveSlabRz, a0, a1, 0.056, 0.006));
    crepidineGeoms.push(ellipseBand(paveOuterRx, paveOuterRz, rx, rz, a0, a1, 0.062, 0.006));
    // Radial travertine joints at each bay boundary and mid-bay.
    for (const ja of [i * dTheta, (i + 0.5) * dTheta]) {
      const cos = Math.cos(ja);
      const sin = Math.sin(ja);
      const x0 = (paveInnerRx + 0.015) * cos;
      const z0 = (paveInnerRz + 0.015) * sin;
      const x1 = (paveSlabRx - 0.012) * cos;
      const z1 = (paveSlabRz - 0.012) * sin;
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.03) continue;
      const yaw = Math.atan2(-(z1 - z0), x1 - x0);
      jointGeoms.push(box(len, 0.002, 0.004, 0, 0, 0).rotateY(yaw).translate((x0 + x1) / 2, 0.0565, (z0 + z1) / 2));
    }
  }
  attach(
    annotate(bunch(ctx, pavingNew, [...pavingGeoms, ...crepidineGeoms], 'foundation'), {
      bays: pavingBays.length,
      kind: '2026-southern-ambulatory-paving',
    }),
    'c13-southern-2026-travertine-paving',
  );
  attach(bunch(ctx, stoneShadow, jointGeoms, 'foundation'), 'c13-southern-2026-paving-joints');
  const markerGeoms: THREE.BufferGeometry[] = [];
  const markerAt = (i: number, radial: number, height: number, size: number) => {
    const a = (i + 0.5) * dTheta;
    const rr = paveOuterRx - radial;
    const x = rr * Math.cos(a);
    const z = (paveOuterRz - radial) * Math.sin(a);
    const tx = -paveOuterRx * Math.sin(a);
    const tz = paveOuterRz * Math.cos(a);
    const yaw = Math.atan2(-tz, tx);
    markerGeoms.push(box(size, height, size, 0, 0.056 + height / 2, 0).rotateY(yaw).translate(x, 0, z));
  };
  pavingBays.forEach((i) => markerAt(i, 0.10, 0.024, 0.044));
  for (let n = 0; n < 9; n++) {
    markerAt(pavingBays[Math.round((n * (pavingBays.length - 1)) / 8)], 0.15, 0.024, 0.044);
  }
  for (let n = 0; n < 8; n++) {
    markerAt(pavingBays[Math.round(((n + 0.5) * pavingBays.length) / 8)], 0.205, 0.005, 0.06);
  }
  attach(
    annotate(bunch(ctx, markerStone, markerGeoms, 'foundation'), {
      protruding: 44,
      flush: 8,
      total: 52,
    }),
    'c13-southern-2026-stone-markers',
  );

  // Travertine cippi (boundary stones) along the southern plaza.
  const cippi: THREE.BufferGeometry[] = [];
  const cippiCount = 12;
  for (let k = 0; k < cippiCount; k++) {
    const a = THREE.MathUtils.degToRad(16 + (148 * k) / (cippiCount - 1));
    cippi.push(lathe([[0.026, 0], [0.026, 0.048], [0.024, 0.066], [0.018, 0.078], [0.009, 0.084], [0.0005, 0.086]],
      (rx + 0.10) * Math.cos(a), 0.032, (rz + 0.10) * Math.sin(a), 10));
  }
  attach(
    annotate(bunch(ctx, travertine[2], cippi, 'foundation'), { count: cippiCount, arcDegrees: [16, 164] }),
    'c01-travertine-cippi',
  );

  // ------------------------------------------------------------- arcade helper
  type ArcadeSpec = {
    rx: number;
    rz: number;
    thick: number;
    tier: number;
    y: number;
    h: number;
    archClear: number;
    archRFactor?: number;
    include: (i: number) => boolean;
    explodeY: number;
    ring: 'outer' | 'inner';
    suffix?: string;
    columns?: boolean;
    orderName?: string;
    orderIndex?: number;
    dentils?: boolean;
    parapet?: boolean;
    infill?: (i: number) => boolean;
    columnBatchOffset?: number;
    masonryMaterial?: number;
  };
  const addArcade = (spec: ArcadeSpec) => {
    const suffix = spec.suffix ?? '';
    const prefix = spec.ring;
    const batches: THREE.BufferGeometry[][] = travertine.map(() => []);
    const masonry: THREE.BufferGeometry[] = [];
    const stonework: THREE.BufferGeometry[] = [];
    const recesses: THREE.BufferGeometry[] = [];
    const dentils: THREE.BufferGeometry[] = [];
    const parapets: THREE.BufferGeometry[] = [];
    const infills: THREE.BufferGeometry[] = [];
    let includedBays = 0;
    for (let i = 0; i < bays; i++) {
      if (!spec.include(i)) continue;
      includedBays++;
      const a = (i + 0.5) * dTheta;
      const x = spec.rx * Math.cos(a);
      const z = spec.rz * Math.sin(a);
      const tx = -spec.rx * Math.sin(a);
      const tz = spec.rz * Math.cos(a);
      const width = Math.hypot(tx, tz) * dTheta * 1.015;
      const yaw = Math.atan2(-tz, tx);
      const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, spec.y, z);
      const archR = width * (spec.archRFactor ?? 0.31);
      const archSpring = Math.max(spec.h * 0.18, spec.archClear * unit - archR);
      const pier = (width - 2 * archR) / 2;
      masonry.push(
        place(box(pier + 0.006, archSpring, spec.thick, (-width + pier) / 2, archSpring / 2, 0)),
        place(box(pier + 0.006, archSpring, spec.thick, (width - pier) / 2, archSpring / 2, 0)),
      );
      const spandrel: Plan[] = [
        [-width / 2, archSpring],
        [-width / 2, spec.h - 0.024],
        [width / 2, spec.h - 0.024],
        [width / 2, archSpring],
      ];
      for (let k = 0; k <= 12; k++) {
        const angle = (k * Math.PI) / 12;
        spandrel.push([Math.cos(angle) * archR, archSpring + Math.sin(angle) * archR]);
      }
      masonry.push(place(relief(spandrel, spec.thick).translate(0, 0, -spec.thick / 2)));
      // Entablature: architrave band at the apex, cornice + fillet at the top.
      masonry.push(place(box(width + 0.006, 0.026, spec.thick + 0.020, 0,
        Math.min(spec.h - 0.10, spec.archClear * unit + 0.030), 0)));
      masonry.push(place(box(width + 0.010, 0.023, spec.thick + 0.043, 0, spec.h - 0.028, 0)));
      masonry.push(place(box(width + 0.010, 0.018, spec.thick + 0.062, 0, spec.h - 0.009, 0)));
      masonry.push(place(box(width + 0.008, 0.007, spec.thick + 0.030, 0, spec.h - 0.052, 0)));
      stonework.push(place(box(width + 0.010, 0.010, spec.thick + 0.058, 0, spec.h - 0.064, 0)));
      // Modillion brackets under the cornice, four per bay (larger than dentils).
      for (let m = 0; m < 4; m++) {
        const mx = ((m + 0.5) / 4 - 0.5) * width * 0.82;
        stonework.push(place(box(0.024, 0.022, 0.052, mx, spec.h - 0.0505, -spec.thick / 2 - 0.026)));
      }
      if (spec.orderIndex === 0) {
        // Doric frieze: five triglyph blocks over each bay.
        for (let t = 0; t < 5; t++) {
          const tx = ((t + 0.5) / 5 - 0.5) * width * 0.82;
          stonework.push(place(box(0.013, 0.022, 0.014, tx, spec.archClear * unit + 0.070, -spec.thick / 2 - 0.007)));
        }
      }
      // Impost blocks at the springing of the arch.
      stonework.push(
        place(box(pier + 0.012, 0.012, spec.thick + 0.020, (-width + pier) / 2, archSpring - 0.006, 0)),
        place(box(pier + 0.012, 0.012, spec.thick + 0.020, (width - pier) / 2, archSpring - 0.006, 0)),
      );
      if (spec.columns) {
        const px = -width * 0.46;
        const pz = -spec.thick / 2 - 0.026;
        const order = spec.orderIndex ?? 0;
        const batch = batches[(i + (spec.columnBatchOffset ?? 0) * (spec.tier + 1)) % travertine.length];
        batch.push(
          place(cylinder(0.0225, 0.026, spec.h - 0.100, px, 0.040, pz, 16)),
          place(box(0.068, 0.016, 0.060, px, 0.032, pz)),
          place(box(0.076, 0.018, 0.066, px, 0.014, pz)),
        );
        if (order === 0) {
          // Tuscan / Doric: plain echinus cushion and a broad square abacus.
          batch.push(
            place(lathe([[0.026, 0], [0.034, 0.006], [0.038, 0.014], [0.038, 0.020]], px, spec.h - 0.066, pz, 16)),
            place(box(0.076, 0.014, 0.070, px, spec.h - 0.025, pz)),
          );
        } else if (order === 1) {
          // Ionic: echinus + two large volute drums with bosses + slim abacus.
          batch.push(
            place(lathe([[0.026, 0], [0.031, 0.007], [0.035, 0.016]], px, spec.h - 0.068, pz, 16)),
            place(cylinder(0.026, 0.026, 0.030, 0, 0, 0, 14).rotateX(Math.PI / 2).translate(px - 0.044, spec.h - 0.050, pz - 0.012)),
            place(cylinder(0.026, 0.026, 0.030, 0, 0, 0, 14).rotateX(Math.PI / 2).translate(px + 0.044, spec.h - 0.050, pz - 0.012)),
            place(cylinder(0.012, 0.012, 0.038, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(px - 0.044, spec.h - 0.050, pz - 0.024)),
            place(cylinder(0.012, 0.012, 0.038, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(px + 0.044, spec.h - 0.050, pz - 0.024)),
            place(new THREE.TorusGeometry(0.021, 0.0065, 8, 18).translate(px - 0.044, spec.h - 0.050, pz - 0.031)),
            place(new THREE.TorusGeometry(0.021, 0.0065, 8, 18).translate(px + 0.044, spec.h - 0.050, pz - 0.031)),
            place(lathe([[0.026, 0], [0.036, 0.006], [0.042, 0.014], [0.044, 0.020]], px, spec.h - 0.066, pz, 16)),
            place(box(0.090, 0.010, 0.072, px, spec.h - 0.022, pz)),
          );
        } else {
          // Corinthian: tall bell, two tiers of acanthus blocks, corner leaves, abacus.
          batch.push(
            place(lathe([[0.026, 0], [0.032, 0.010], [0.040, 0.026], [0.047, 0.044], [0.050, 0.062]], px, spec.h - 0.088, pz, 16)),
            place(box(0.016, 0.032, 0.056, 0, 0, 0).rotateZ(-0.28).translate(px - 0.030, spec.h - 0.052, pz - 0.022)),
            place(box(0.016, 0.032, 0.056, 0, 0, 0).rotateZ(0.28).translate(px + 0.030, spec.h - 0.052, pz - 0.022)),
            place(box(0.013, 0.022, 0.052, px - 0.018, spec.h - 0.032, pz - 0.032)),
            place(box(0.013, 0.022, 0.052, px + 0.018, spec.h - 0.032, pz - 0.032)),
            place(cylinder(0.010, 0.014, 0.018, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(px, spec.h - 0.038, pz - 0.038)),
            place(cylinder(0.012, 0.012, 0.024, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(px - 0.041, spec.h - 0.034, pz - 0.020)),
            place(cylinder(0.012, 0.012, 0.024, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(px + 0.041, spec.h - 0.034, pz - 0.020)),
            place(box(0.018, 0.024, 0.048, 0, 0, 0).rotateZ(-0.5).translate(px - 0.038, spec.h - 0.070, pz - 0.018)),
            place(box(0.018, 0.024, 0.048, 0, 0, 0).rotateZ(0.5).translate(px + 0.038, spec.h - 0.070, pz - 0.018)),
            place(box(0.096, 0.012, 0.076, px, spec.h - 0.021, pz)),
          );
        }
      } else {
        masonry.push(
          place(box(0.036, spec.h * 0.86, 0.020, -width * 0.46, spec.h * 0.45, -spec.thick / 2 - 0.008)),
          place(box(0.048, 0.016, 0.026, -width * 0.46, spec.h * 0.88, -spec.thick / 2 - 0.010)),
        );
      }
      // Voussoirs on the outer face.
      // One continuous semicircular archivolt (no spiky blocks) with a
      // projecting keystone at the crown.
      const archOuterR = archR + 0.024;
      const ringPts: Plan[] = [];
      for (let k = 0; k <= 14; k++) {
        const p = Math.PI - (k / 14) * Math.PI;
        ringPts.push([Math.cos(p) * archOuterR, archSpring + Math.sin(p) * archOuterR]);
      }
      for (let k = 0; k <= 14; k++) {
        const p = (k / 14) * Math.PI;
        ringPts.push([Math.cos(p) * archR, archSpring + Math.sin(p) * archR]);
      }
      stonework.push(place(relief(ringPts, 0.014).translate(0, 0, -spec.thick / 2 - 0.007)));
      stonework.push(place(box(0.032, 0.040, spec.thick + 0.026, 0, archSpring + archR + 0.006, 0)));
      // Darkened reveal rim at the inner end of the opening: gives the arch a
      // readable tunnel depth against the corridor behind.
      recesses.push(place(frameWithHole(
        roundArch(archR * 2 + 0.040, archSpring + archR + 0.022, 0, 0),
        roundArch(archR * 2, archSpring + archR, 0, 0),
        0.004,
      ).translate(0, 0, spec.thick / 2 - 0.010)));
      if (spec.dentils) {
        for (let d = 0; d < 7; d++) {
          const dx = ((d + 0.5) / 7 - 0.5) * width * 0.84;
          dentils.push(place(box(0.014, 0.015, 0.038, dx, spec.h - 0.047, -spec.thick / 2 - 0.019)));
        }
      }
      if (spec.parapet) {
        // Stone balustrade across the upper-storey arches: base, end posts,
        // five balusters and a projecting top rail (about 1.3 m high).
        const parW = archR * 2 - 0.006;
        const pz = -spec.thick / 2 - 0.006;
        parapets.push(
          place(box(parW, 0.010, 0.030, 0, 0.007, pz)),
          place(box(parW + 0.008, 0.011, 0.042, 0, 0.050, pz - 0.004)),
          place(box(0.030, 0.040, 0.034, -archR + 0.020, 0.028, pz)),
          place(box(0.030, 0.040, 0.034, archR - 0.020, 0.028, pz)),
        );
        for (let b = 0; b < 5; b++) {
          const bx = -parW / 2 + (parW * (b + 0.5)) / 5;
          parapets.push(place(box(0.012, 0.032, 0.012, bx, 0.028, pz)));
        }
      }
      if (spec.infill?.(i)) {
        infills.push(place(relief(roundArch(archR * 2, archSpring + archR, 0.004, 0), 0.016)
          .translate(0, 0, -spec.thick / 2 + 0.006)));
      }
      for (let k = 0; k < 3; k++) {
        const sign = variation(i * 173 + k * 59 + spec.tier * 7) > 0.5 ? 1 : -1;
        const hx = sign * (archR + 0.018 + variation(i * 43 + k * 17 + 3) *
          Math.max(0.01, width / 2 - archR - 0.03));
        const holeW = 0.005 + 0.003 * variation(i * 31 + k * 11 + 5);
        const holeY = spec.h * [0.62, 0.75, 0.87][k] + (variation(i * 19 + k) - 0.5) * 0.015;
        recesses.push(place(box(holeW, holeW * 0.72, 0.0024, hx, holeY, -spec.thick / 2 - 0.0015)));
      }
    }
    const explode: [number, number, number] = [0, spec.explodeY, 0];
    attach(
      annotate(bunch(ctx, travertine[spec.masonryMaterial ?? 0], masonry, 'structure', explode), {
        tier: spec.tier + 1,
        bayCount: includedBays,
        archProfile: 'semicircular',
        ring: spec.ring,
        columnCount: spec.columns ? includedBays : 0,
        ...(spec.orderName ? { columnOrder: spec.orderName } : {}),
      }),
      `c02-${prefix}-tier-${spec.tier + 1}${suffix}`,
    );
    for (const [k, pieces] of batches.entries()) {
      attach(bunch(ctx, travertine[k], pieces, 'structure', explode), `c02-${prefix}-order-${spec.tier + 1}-${k}${suffix}`);
    }
    if (stonework.length) {
      attach(bunch(ctx, travertine[1], stonework, 'facade', explode), `c04-${prefix}-dressed-stone-${spec.tier + 1}${suffix}`);
    }
    if (dentils.length) {
      attach(
        annotate(bunch(ctx, travertine[1], dentils, 'facade', explode), { dentilsPerBay: 7, bayCount: includedBays }),
        `c04-${prefix}-dentil-course-${spec.tier + 1}${suffix}`,
      );
    }
    if (parapets.length) {
      attach(bunch(ctx, travertine[1], parapets, 'facade', explode), `c04-${prefix}-balustrade-${spec.tier + 1}${suffix}`);
    }
    if (infills.length) {
      attach(
        annotate(bunch(ctx, brick, infills, 'facade', explode), { archProfile: 'semicircular' }),
        `c06-${prefix}-brick-infill-${spec.tier + 1}${suffix}`,
      );
    }
    const sockets = bunch(ctx, stoneShadow, recesses, 'facade', explode, 'recess');
    if (sockets) {
      sockets.castShadow = false;
      attach(sockets, `c02-tie-hole-marks-${spec.tier + 1}${suffix}`);
    }
    return { includedBays };
  };

  // ------------------------------------------------------------- outer ring (N, 33 bays)
  for (let tier = 0; tier < 3; tier++) {
    const baseY = datum + levelHeights.slice(0, tier).reduce((s, v) => s + v, 0);
    addArcade({
      rx,
      rz,
      thick: t1,
      tier,
      y: baseY,
      h: levelHeights[tier],
      archClear: [7.05, 6.45, 6.4][tier],
      archRFactor: 0.31,
      include: (i) => i >= outerStart && i <= outerEnd,
      explodeY: 0.14 + tier * 0.58,
      ring: 'outer',
      columns: true,
      orderName: ['Doric', 'Ionic', 'Corinthian'][tier],
      orderIndex: tier,
      dentils: true,
      parapet: tier > 0,
      columnBatchOffset: tier,
    });
  }

  // Attic (tier 4): continuous cornice over the 33 surviving bays.
  const atticY = datum + levelHeights[0] + levelHeights[1] + levelHeights[2];
  const atticMasonry: THREE.BufferGeometry[] = [];
  const atticBatches: THREE.BufferGeometry[][] = travertine.map(() => []);
  const atticStone: THREE.BufferGeometry[] = [];
  const atticDentils: THREE.BufferGeometry[] = [];
  const atticCorbels: THREE.BufferGeometry[] = [];
  const clipea: THREE.BufferGeometry[] = [];
  const atticRecesses: THREE.BufferGeometry[] = [];
  let windowBays = 0;
  let blankBays = 0;
  const atticExplode = 0.14 + 3 * 0.58;
  for (let i = outerStart; i <= outerEnd; i++) {
    const a = (i + 0.5) * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, atticY, z);
    const outerRect = rect(-width / 2, width / 2, 0, atticH - 0.03);
    if (i % 2 === 0) {
      windowBays++;
      const ww = width * 0.145;
      const wy0 = atticH * 0.40;
      const wy1 = atticH * 0.575;
      atticMasonry.push(place(frameWithHole(outerRect, rect(-ww, ww, wy0, wy1), t1).translate(0, 0, -t1 / 2)));
      atticStone.push(
        place(box(ww * 2 + 0.022, 0.012, 0.028, 0, wy1 + 0.008, -t1 / 2 - 0.008)),
        place(box(ww * 2 + 0.018, 0.010, 0.032, 0, wy0 - 0.008, -t1 / 2 - 0.010)),
        place(box(0.009, wy1 - wy0 + 0.012, 0.024, -ww - 0.007, (wy0 + wy1) / 2, -t1 / 2 - 0.006)),
        place(box(0.009, wy1 - wy0 + 0.012, 0.024, ww + 0.007, (wy0 + wy1) / 2, -t1 / 2 - 0.006)),
      );
      atticRecesses.push(place(box(ww * 2 - 0.004, wy1 - wy0 - 0.004, 0.004, 0, (wy0 + wy1) / 2, t1 / 2 - 0.03)));
    } else {
      blankBays++;
      atticMasonry.push(place(relief(outerRect, t1).translate(0, 0, -t1 / 2)));
      // Bronze clipeum + rim in the intercolumniation without a window.
      const r = width * 0.152;
      const cy = atticH * 0.487;
      // Dark circular setting recess behind a layered bronze shield: disc,
      // raised rim and a central boss give it real projection and shadow.
      atticRecesses.push(place(new THREE.CylinderGeometry(r * 1.22, r * 1.22, 0.006, 24)
        .rotateX(Math.PI / 2).translate(0, cy, -t1 / 2 - 0.003)));
      clipea.push(place(new THREE.CylinderGeometry(r, r, 0.014, 24).rotateX(Math.PI / 2).translate(0, cy, -t1 / 2 - 0.012)));
      clipea.push(place(new THREE.TorusGeometry(r * 1.05, 0.0065, 8, 24).translate(0, cy, -t1 / 2 - 0.024)));
      clipea.push(place(new THREE.CylinderGeometry(r * 0.26, r * 0.38, 0.012, 16).rotateX(Math.PI / 2).translate(0, cy, -t1 / 2 - 0.026)));
      clipea.push(place(new THREE.TorusGeometry(r * 0.62, 0.0035, 6, 20).translate(0, cy, -t1 / 2 - 0.021)));
    }
    // Corinthian pilaster at the bay boundary.
    const px = -width * 0.46;
    const pz = -t1 / 2 - 0.014;
    const batch = atticBatches[i % travertine.length];
    batch.push(
      place(box(0.045, atticH * 0.86, 0.024, px, atticH * 0.44, pz)),
      place(box(0.058, 0.022, 0.034, px, atticH * 0.87, pz - 0.003)),
      place(box(0.062, 0.012, 0.040, px, atticH * 0.895, pz - 0.006)),
      place(box(0.054, 0.014, 0.030, px, 0.012, pz)),
    );
    atticMasonry.push(
      place(box(width + 0.008, 0.020, t1 + 0.028, 0, 0.012, 0)),
      place(box(width + 0.012, 0.028, t1 + 0.052, 0, atticH - 0.028, -0.012)),
      place(box(width + 0.012, 0.014, t1 + 0.072, 0, atticH - 0.008, -0.020)),
    );
    for (const cx of [-0.28, 0, 0.28]) {
      const x0 = cx * width;
      const zc = -t1 / 2 - 0.026;
      for (const sign of [-1, 1]) {
        atticCorbels.push(place(box(0.007, 0.026, 0.050, x0 + sign * 0.011, atticH * 0.79, zc)));
        atticCorbels.push(place(box(0.015, 0.026, 0.008, x0, atticH * 0.79, zc + sign * 0.023)));
      }
      atticCorbels.push(place(box(0.029, 0.014, 0.048, x0, atticH * 0.762, zc + 0.004)));
    }
    for (let d = 0; d < 7; d++) {
      const dx = ((d + 0.5) / 7 - 0.5) * width * 0.84;
      atticDentils.push(place(box(0.014, 0.015, 0.038, dx, atticH - 0.047, -t1 / 2 - 0.019)));
    }
    for (let k = 0; k < 3; k++) {
      const sign = variation(i * 173 + k * 59 + 31) > 0.5 ? 1 : -1;
      const hx = sign * (width * 0.06 + variation(i * 43 + k * 17 + 13) * width * 0.34);
      const holeW = 0.005 + 0.003 * variation(i * 31 + k * 11 + 9);
      const holeY = atticH * [0.14, 0.70, 0.87][k] + (variation(i * 19 + k + 3) - 0.5) * 0.015;
      atticRecesses.push(place(box(holeW, holeW * 0.72, 0.0024, hx, holeY, -t1 / 2 - 0.0015)));
    }
  }
  attach(
    annotate(bunch(ctx, travertine[0], atticMasonry, 'structure', [0, atticExplode, 0]), {
      tier: 4,
      bayCount: outerEnd - outerStart + 1,
      archProfile: 'none',
      windowBays,
      blankBays,
      windowShieldRhythm: 2,
    }),
    'c02-outer-tier-4',
  );
  for (const [k, pieces] of atticBatches.entries()) {
    attach(bunch(ctx, travertine[k], pieces, 'structure', [0, atticExplode, 0]), `c02-outer-order-4-${k}`);
  }
  attach(bunch(ctx, travertine[1], atticStone, 'facade', [0, atticExplode, 0]), 'c04-outer-dressed-stone-4');
  attach(
    annotate(bunch(ctx, travertine[1], atticDentils, 'facade', [0, atticExplode, 0]), { dentilsPerBay: 7, bayCount: 33 }),
    'c04-outer-dentil-course-4',
  );
  attach(
    annotate(bunch(ctx, travertine[1], atticCorbels, 'facade', [0, atticExplode, 0]), {
      corbelGroupsPerBay: 3,
      bayCount: 33,
    }),
    'c04-outer-velarium-corbels',
  );
  attach(
    annotate(bunch(ctx, bronze, clipea, 'facade', [0, atticExplode, 0]), { clipeaCount: blankBays, windowBays, blankBays }),
    'c03-outer-clipea',
  );
  const atticSockets = bunch(ctx, stoneShadow, atticRecesses, 'facade', [0, atticExplode, 0], 'recess');
  if (atticSockets) {
    atticSockets.castShadow = false;
    attach(atticSockets, 'c02-tie-hole-marks-4');
  }

  // Surviving irregular stone blocks along the attic cornice + exposed brick
  // next to the eastern break; they carry the 48.5 m envelope.
  const atticCrownStone: THREE.BufferGeometry[] = [];
  const atticCrownBrick: THREE.BufferGeometry[] = [];
  for (let i = outerStart; i <= outerEnd; i++) {
    const a = (i + 0.5) * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    const topOfAttic = atticY + atticH;
    for (let k = 0; k < 3; k++) {
      if (variation(i * 71 + k * 37 + 11) < 0.42) continue;
      const local = (k + 0.5) / 3 - 0.5;
      const w = (width / 3) * (0.55 + 0.4 * variation(i * 17 + k + 2));
      const h = 0.006 + 0.014 * variation(i * 53 + k * 23 + 4);
      atticCrownStone.push(place(box(w, h, 0.06, local * width, topOfAttic + h / 2 - 0.001, -0.01)));
    }
    if (i >= 74) {
      const h = 0.012 + 0.012 * variation(i * 31 + 5);
      atticCrownBrick.push(place(box(width * 0.56, h, 0.05, width * 0.10, topOfAttic + h / 2 - 0.001, -0.028)));
    }
  }
  attach(bunch(ctx, travertine[3], atticCrownStone, 'crown', [0, atticExplode, 0]), 'c12-outer-attic-broken-crown');
  attach(bunch(ctx, brickLight, atticCrownBrick, 'crown', [0, atticExplode, 0]), 'c12-outer-attic-exposed-brick-crown');

  // ------------------------------------------------------------- outer ambulatory floors & gates
  for (let tier = 0; tier < 3; tier++) {
    const yTop = datum + levelHeights.slice(0, tier + 1).reduce((s, v) => s + v, 0) - 0.01;
    const slab = ellipseBand(
      rx - t1 / 2 + 0.012,
      rz - t1 / 2 + 0.012,
      ring2Rx + t2 / 2 - 0.012,
      ring2Rz + t2 / 2 - 0.012,
      outerStart * dTheta + 0.001,
      (outerEnd + 1) * dTheta - 0.001,
      yTop - 0.042,
      0.042,
    );
    attach(
      annotate(bunch(ctx, travertine[2], [slab], 'structure', [0, 0.14 + tier * 0.58, 0]), { tier: tier + 1, arc: 'north' }),
      `c02-ambulatory-gallery-floor-${tier + 1}`,
    );
  }
  // Modern iron gates closing the ground-floor arches.
  const gateGeoms: THREE.BufferGeometry[] = [];
  for (let i = outerStart; i <= outerEnd; i++) {
    const a = (i + 0.5) * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, datum, z);
    const archR = width * 0.31;
    const gateH = levelHeights[0] * 0.62;
    const gateW = archR * 1.92;
    const bars = 9;
    for (let b = 0; b <= bars; b++) {
      const bx = -gateW / 2 + (gateW * b) / bars;
      const bayH = gateH * (0.86 + 0.14 * Math.sqrt(Math.max(0, 1 - (bx / archR) ** 2)));
      gateGeoms.push(place(box(0.0045, bayH, 0.006, bx, bayH / 2, -t1 / 2 + 0.018)));
    }
    for (const ry of [gateH * 0.35, gateH * 0.92]) {
      gateGeoms.push(place(box(gateW + 0.01, 0.006, 0.008, 0, ry, -t1 / 2 + 0.018)));
    }
  }
  attach(bunch(ctx, iron, gateGeoms, 'facade', [0, 0.14, 0]), 'c04-outer-ground-gates');
  // Iron gates also close the ground arches of the south second ring.
  const innerGateGeoms: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bays; i++) {
    if (i >= outerStart && i <= outerEnd) continue;
    const a = (i + 0.5) * dTheta;
    const x = ring2Rx * Math.cos(a);
    const z = ring2Rz * Math.sin(a);
    const tx = -ring2Rx * Math.sin(a);
    const tz = ring2Rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, datum, z);
    const archR = width * 0.30;
    const gateH = levelHeights[0] * 0.62;
    const gateW = archR * 1.88;
    const bars = 9;
    for (let b = 0; b <= bars; b++) {
      const bx = -gateW / 2 + (gateW * b) / bars;
      const bayH = gateH * (0.86 + 0.14 * Math.sqrt(Math.max(0, 1 - (bx / archR) ** 2)));
      innerGateGeoms.push(place(box(0.0045, bayH, 0.006, bx, bayH / 2, -t2 / 2 + 0.016)));
    }
    for (const ry of [gateH * 0.35, gateH * 0.92]) {
      innerGateGeoms.push(place(box(gateW + 0.01, 0.006, 0.008, 0, ry, -t2 / 2 + 0.016)));
    }
  }
  attach(bunch(ctx, iron, innerGateGeoms, 'facade', [0, 0.08, 0]), 'c04-inner-ground-gates');

  // Weathering patches on the outer façade (shallow stone insets, causative
  // variation only; they hug the wall and never float).
  const outerPatches: THREE.BufferGeometry[] = [];
  const outerArchApex = [7.05, 6.45, 6.4].map((clear) => clear * unit);
  for (let i = outerStart; i <= outerEnd; i++) {
    const a = (i + 0.5) * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    for (let tier = 0; tier < 3; tier++) {
      // Only above the arch apex, where the spandrel is solid for the full bay.
      const tierBase = datum + levelHeights.slice(0, tier).reduce((s, v) => s + v, 0);
      const y0 = tierBase + outerArchApex[tier] + 0.042;
      const y1 = tierBase + levelHeights[tier] - 0.088;
      for (let k = 0; k < 2; k++) {
        if (variation(i * 29 + tier * 67 + k * 13 + 3) < 0.16) continue;
        const ph = (0.014 + 0.018 * variation(i * 41 + tier * 23 + k * 7 + 5));
        const y = THREE.MathUtils.lerp(y0 + ph / 2, y1 - ph / 2, variation(i * 17 + tier * 31 + k * 3));
        const pw = width * (0.06 + 0.10 * variation(i * 13 + tier * 31 + k * 5));
        const px = (variation(i * 7 + tier * 19 + k * 11) - 0.5) * width * 0.44;
        outerPatches.push(place(box(pw, ph, 0.004, px, y, -t1 / 2 - 0.0012)));
      }
    }
  }
  attach(bunch(ctx, travertine[2], outerPatches, 'facade', [0, 0.72, 0]), 'c04-outer-weathered-patches');

  // ------------------------------------------------------------- second ring (full 80 bays)
  for (let tier = 0; tier < 3; tier++) {
    const baseY = datum + levelHeights.slice(0, tier).reduce((s, v) => s + v, 0);
    addArcade({
      rx: ring2Rx,
      rz: ring2Rz,
      thick: t2,
      tier,
      y: baseY,
      h: levelHeights[tier],
      archClear: [7.05, 6.45, 6.4][tier],
      archRFactor: 0.30,
      include: () => true,
      explodeY: 0.08 + tier * 0.42,
      ring: 'inner',
      columns: true,
      orderName: ['Doric', 'Ionic', 'Corinthian'][tier],
      orderIndex: tier,
      dentils: true,
      parapet: tier > 0,
      infill: (i) => tier === 2 && (i === 7 || i === 15 || i === 22 || i === 30 || i === 37),
      columnBatchOffset: 2 + tier,
      masonryMaterial: 2,
    });
  }
  // Second ring, fourth storey: brick band with alternating rectangular windows,
  // full-height on the north and broken down at the two buttressed ends.
  const ring2BandBase = tier3Top;
  const ring2TopFactor = (i: number) => {
    if (i >= 44 && i <= 76) return 1;
    // Stepped losses concentrate at the Stern (east) and Valadier (west)
    // buttresses; the middle of the south arc keeps a mostly continuous crown
    // with just two local collapses.
    if (i >= 40 && i <= 43) return [0.95, 0.86, 0.70, 0.44][i - 40];
    if (i === 77) return 0.46;
    if (i === 78) return 0.73;
    if (i === 79) return 0.92;
    if (i === 5) return 0.55;
    if (i === 6) return 0.42;
    if (i === 7) return 0.64;
    if (i === 18) return 0.72;
    if (i === 19) return 0.52;
    if (i === 20) return 0.44;
    if (i === 21) return 0.62;
    if (i === 29) return 0.80;
    if (i === 30) return 0.62;
    if (i === 31) return 0.50;
    if (i === 32) return 0.72;
    return 0.86 + 0.14 * variation(i * 53 + 7);
  };
  const ring2Band: THREE.BufferGeometry[] = [];
  const ring2Trim: THREE.BufferGeometry[] = [];
  const ring2Recesses: THREE.BufferGeometry[] = [];
  const ring2Crown: THREE.BufferGeometry[] = [];
  let ring2WindowBays = 0;
  for (let i = 0; i < bays; i++) {
    const a = (i + 0.5) * dTheta;
    const x = ring2Rx * Math.cos(a);
    const z = ring2Rz * Math.sin(a);
    const tx = -ring2Rx * Math.sin(a);
    const tz = ring2Rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, ring2BandBase, z);
    const bandFactor = ring2TopFactor(i);
    const bh = ring2BandH * bandFactor;
    const outerRect = rect(-width / 2, width / 2, 0.012, bh - 0.012);
    if (i % 3 === 0 && bandFactor > 0.62) {
      ring2WindowBays++;
      const ww = width * 0.20;
      const wy0 = 0.012 + bh * 0.28;
      const wy1 = 0.012 + bh * 0.64;
      ring2Band.push(place(frameWithHole(outerRect, rect(-ww, ww, wy0, wy1), t2).translate(0, 0, -t2 / 2)));
      ring2Recesses.push(place(box(ww * 2, wy1 - wy0, 0.004, 0, (wy0 + wy1) / 2, t2 / 2 - 0.02)));
    } else {
      ring2Band.push(place(relief(outerRect, t2).translate(0, 0, -t2 / 2)));
    }
    // Brick pilaster carried up into the brick storey at each bay edge.
    ring2Band.push(
      place(box(0.030, bh - 0.020, 0.020, -width * 0.47, bh / 2, -t2 / 2 - 0.010)),
      place(box(0.042, 0.014, 0.028, -width * 0.47, bh - 0.018, -t2 / 2 - 0.012)),
    );
    ring2Band.push(place(box(width + 0.008, 0.014, t2 + 0.026, 0, 0.007, -t2 * 0.15)));
    // Occasional travertine repair blocks instead of continuous trim.
    if (variation(i * 61 + 13) > 0.87 && bandFactor > 0.85) {
      ring2Trim.push(place(box(width * 0.14, 0.030, 0.007, width * 0.18, bh * 0.72, -t2 / 2 - 0.0035)));
    }
    {
      const sign = variation(i * 89 + 17) > 0.5 ? 1 : -1;
      const hx = sign * width * (0.14 + 0.28 * variation(i * 23 + 1));
      const holeW = 0.0045 + 0.0025 * variation(i * 43 + 2);
      const holeY = bh * (variation(i * 13 + 5) > 0.5 ? 0.18 : 0.82);
      ring2Recesses.push(place(box(holeW, holeW * 0.72, 0.0024, hx, holeY, -t2 / 2 - 0.0015)));
    }
    if (i <= 43 || i >= 77) {
      // Surviving brick chunks only near the buttressed ends and the local breaks.
      const nearBreak = i <= 9 || (i >= 16 && i <= 23) || (i >= 27 && i <= 34) || i >= 37;
      if (nearBreak && variation(i * 97 + 5) > 0.58) {
        // Low surviving brick courses flush with the broken top (no loose crenels).
        const w = width * (0.34 + 0.26 * variation(i * 17 + 2));
        const h = 0.005 + 0.016 * variation(i * 59 + 7);
        const local = (variation(i * 23 + 1) - 0.5) * width * 0.34;
        ring2Crown.push(place(box(w, h, t2 * 0.96, local, bh + h / 2 - 0.004, 0)));
      }
    }
  }
  attach(
    annotate(bunch(ctx, brick, ring2Band, 'structure', [0, 0.08 + 3 * 0.42, 0]), {
      tier: 4,
      bayCount: bays,
      windowBays: ring2WindowBays,
      ring: 'inner',
      material: 'brick',
    }),
    'c02-inner-tier-4',
  );
  attach(bunch(ctx, travertine[1], ring2Trim, 'facade', [0, 0.08 + 3 * 0.42, 0]), 'c04-inner-dressed-stone-4');
  const ring2Sockets = bunch(ctx, stoneShadow, ring2Recesses, 'facade', [0, 0.08 + 3 * 0.42, 0], 'recess');
  if (ring2Sockets) {
    ring2Sockets.castShadow = false;
    attach(ring2Sockets, 'c02-tie-hole-marks-4');
  }
  attach(bunch(ctx, brickLight, ring2Crown, 'crown', [0, 0.08 + 3 * 0.42, 0]), 'c12-broken-inner-wall-crown');

  // Weathering patches on the south inner-ring exterior.
  const innerPatches: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bays; i++) {
    if (i >= 44 && i <= 76) continue;
    const a = (i + 0.5) * dTheta;
    const x = ring2Rx * Math.cos(a);
    const z = ring2Rz * Math.sin(a);
    const tx = -ring2Rx * Math.sin(a);
    const tz = ring2Rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    for (let tier = 0; tier < 2; tier++) {
      const tierBase = datum + levelHeights.slice(0, tier).reduce((s, v) => s + v, 0);
      const y0 = tierBase + outerArchApex[tier] + 0.040;
      const y1 = tierBase + levelHeights[tier] - 0.086;
      for (let k = 0; k < 2; k++) {
        if (variation(i * 37 + tier * 61 + k * 17 + 9) < 0.2) continue;
        const ph = 0.012 + 0.016 * variation(i * 47 + tier * 13 + k * 19 + 2);
        const y = THREE.MathUtils.lerp(y0 + ph / 2, y1 - ph / 2, variation(i * 23 + tier * 29 + k * 7));
        const pw = width * (0.07 + 0.09 * variation(i * 11 + tier * 29 + k * 5));
        const px = (variation(i * 3 + tier * 17 + k * 13) - 0.5) * width * 0.42;
        innerPatches.push(place(box(pw, ph, 0.004, px, y, -t2 / 2 - 0.0012)));
      }
    }
  }
  attach(bunch(ctx, brickLight, innerPatches, 'facade', [0, 0.72, 0]), 'c04-inner-weathered-patches');
  const innerStains: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 8; s++) {
    const i = Math.floor((s * 41) / 8) % 44;
    const a = i * dTheta;
    const x = ring2Rx * Math.cos(a);
    const z = ring2Rz * Math.sin(a);
    const tx = -ring2Rx * Math.sin(a);
    const tz = ring2Rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    const tier = s % 2;
    const base = datum + levelHeights.slice(0, tier).reduce((sum, v) => sum + v, 0);
    const h = levelHeights[tier];
    const sw = width * (0.05 + 0.03 * variation(s * 13 + 7));
    const sh = h * (0.4 + 0.35 * variation(s * 17 + 9));
    innerStains.push(place(box(sw, sh, 0.003, -width * 0.5, base + sh / 2 + h * 0.08, -t2 / 2 - 0.0018)));
    innerStains.push(place(box(width * 1.4, 0.022, 0.003, 0, base + h - 0.030, -t2 / 2 - 0.032)));
  }
  attach(bunch(ctx, weatherStain, innerStains, 'facade', [0, 0.72, 0]), 'c04-inner-large-stains');
  // Exposed-brick repairs on the travertine outer façade (spandrel zones only).
  const outerBrickRepairs: THREE.BufferGeometry[] = [];
  for (let i = outerStart; i <= outerEnd; i++) {
    const a = (i + 0.5) * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    for (let tier = 0; tier < 3; tier++) {
      if (variation(i * 83 + tier * 29 + 7) < 0.6) continue;
      const tierBase = datum + levelHeights.slice(0, tier).reduce((s, v) => s + v, 0);
      const y0 = tierBase + outerArchApex[tier] + 0.045;
      const y1 = tierBase + levelHeights[tier] - 0.090;
      if (y1 - y0 < 0.03) continue;
      const ph = 0.018 + 0.026 * variation(i * 37 + tier * 19 + 3);
      const y = THREE.MathUtils.lerp(y0 + ph / 2, y1 - ph / 2, variation(i * 11 + tier * 23 + 5));
      const pw = width * (0.05 + 0.07 * variation(i * 19 + tier * 31 + 9));
      const px = (variation(i * 7 + tier * 13 + 3) - 0.5) * width * 0.4;
      outerBrickRepairs.push(place(box(pw, ph, 0.005, px, y, -t1 / 2 - 0.0015)));
    }
  }
  attach(bunch(ctx, brickLight, outerBrickRepairs, 'facade', [0, 0.72, 0]), 'c04-outer-brick-repairs');
  // Large vertical pier stains and cornice water streaks (multi-bay scale).
  const outerStains: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 12; s++) {
    const i = outerStart + Math.floor((s * 31) / 12);
    const a = i * dTheta;
    const x = rx * Math.cos(a);
    const z = rz * Math.sin(a);
    const tx = -rx * Math.sin(a);
    const tz = rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    const tier = s % 3;
    const base = datum + levelHeights.slice(0, tier).reduce((sum, v) => sum + v, 0);
    const h = levelHeights[tier];
    const sw = width * (0.045 + 0.03 * variation(s * 7 + 3));
    const sh = h * (0.45 + 0.35 * variation(s * 11 + 5));
    outerStains.push(place(box(sw, sh, 0.003, -width * 0.5, base + sh / 2 + h * 0.06, -t1 / 2 - 0.0018)));
    const cw = width * 1.5;
    outerStains.push(place(box(cw, 0.022, 0.003, 0, base + h - 0.030, -t1 / 2 - 0.034)));
  }
  attach(bunch(ctx, weatherStain, outerStains, 'facade', [0, 0.72, 0]), 'c04-outer-large-stains');

  // ------------------------------------------------------------- third ring (full 80 bays)
  for (let tier = 0; tier < 2; tier++) {
    const baseY = datum + levelHeights.slice(0, tier).reduce((s, v) => s + v, 0);
    addArcade({
      rx: ring3Rx,
      rz: ring3Rz,
      thick: t3,
      tier,
      y: baseY,
      h: levelHeights[tier],
      archClear: [7.05, 6.45][tier],
      archRFactor: 0.30,
      include: () => true,
      explodeY: 0.04 + tier * 0.30,
      ring: 'inner',
      suffix: '-third-ring',
      columns: false,
      dentils: false,
      parapet: false,
      masonryMaterial: 2,
    });
  }
  // Third ring low brick storey (under the cavea, broken on the south).
  const ring3BandBase = datum + levelHeights[0] + levelHeights[1];
  const ring3BandGeoms: THREE.BufferGeometry[] = [];
  const ring3Trim: THREE.BufferGeometry[] = [];
  const ring3Recesses: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bays; i++) {
    const a = (i + 0.5) * dTheta;
    const x = ring3Rx * Math.cos(a);
    const z = ring3Rz * Math.sin(a);
    const tx = -ring3Rx * Math.sin(a);
    const tz = ring3Rz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.015;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, ring3BandBase, z);
    let factor = 1;
    if (i < 40) factor = 0.62 + 0.38 * variation(i * 67 + 13);
    else if (i >= 40 && i <= 43) factor = [0.98, 0.9, 0.78, 0.64][i - 40];
    else if (i === 77) factor = 0.72;
    else if (i === 78) factor = 0.88;
    else if (i === 79) factor = 0.96;
    const bh = ring3BandH * factor;
    const outerRect = rect(-width / 2, width / 2, 0.008, bh - 0.008);
    if (i % 2 === 0) {
      const ww = width * 0.11;
      const wy0 = 0.008 + bh * 0.30;
      const wy1 = 0.008 + bh * 0.60;
      ring3BandGeoms.push(place(frameWithHole(outerRect, rect(-ww, ww, wy0, wy1), t3).translate(0, 0, -t3 / 2)));
      ring3Recesses.push(place(box(ww * 2, wy1 - wy0, 0.004, 0, (wy0 + wy1) / 2, t3 / 2 - 0.018)));
    } else {
      ring3BandGeoms.push(place(relief(outerRect, t3).translate(0, 0, -t3 / 2)));
    }
    ring3Trim.push(place(box(width + 0.008, 0.014, t3 + 0.028, 0, 0.007, -t3 * 0.15)));
  }
  attach(
    annotate(bunch(ctx, brick, ring3BandGeoms, 'structure', [0, 0.04 + 2 * 0.30, 0]), {
      tier: 3,
      bayCount: bays,
      ring: 'inner',
      suffix: '-third-ring',
    }),
    'c02-inner-tier-3-third-ring',
  );
  attach(bunch(ctx, travertine[1], ring3Trim, 'facade', [0, 0.04 + 2 * 0.30, 0]), 'c04-inner-dressed-stone-3-third-ring');
  const ring3Sockets = bunch(ctx, stoneShadow, ring3Recesses, 'facade', [0, 0.04 + 2 * 0.30, 0], 'recess');
  if (ring3Sockets) {
    ring3Sockets.castShadow = false;
    attach(ring3Sockets, 'c02-tie-hole-marks-3-third-ring');
  }

  // ------------------------------------------------------------- cavea
  // Row arcs: 6 lowest rows survive all round; the upper rows taper in three
  // steps (11 / 23 / 48 rows) up to the 33 bays in front of the outer wall, so
  // the restored block ends in a stepped ruin rather than a knife-edge wall.
  const rowArcs = (k: number): Array<[number, number]> => {
    if (k < 8) return [[0, TAU]];
    if (k < 13) return [[40 * dTheta, 80 * dTheta], [10 * dTheta, 30 * dTheta]];
    if (k < 23) return [[42 * dTheta, 79 * dTheta]];
    return [[44 * dTheta, 77 * dTheta]];
  };
  const caveaGeoms: THREE.BufferGeometry[] = [];
  for (let k = 0; k < caveaRows; k++) {
    const rxO = caveaRx0 + (k + 1) * caveaStepX;
    const rzO = caveaRz0 + (k + 1) * caveaStepZ;
    const rxI = caveaRx0 + k * caveaStepX;
    const rzI = caveaRz0 + k * caveaStepZ;
    const yB = podiumTop + k * caveaRise;
    for (const [a0, a1] of rowArcs(k)) {
      caveaGeoms.push(ellipseBand(rxO, rzO, rxI, rzI, a0, a1, yB, caveaRise));
    }
  }
  attach(
    annotate(bunch(ctx, travertine[1], caveaGeoms, 'structure', [0, 0.62, 0]), {
      rows: caveaRows,
      northRows: caveaRows,
      fullSeatingBays: 33,
      southBaseRows: 8,
      southCentralRows: 5,
      taperRows: [13, 23],
      slopeDegrees: Math.round(THREE.MathUtils.radToDeg(Math.atan2(caveaTop - podiumTop, caveaRx1 - caveaRx0)) * 10) / 10,
    }),
    'c09-fragmentary-cavea-and-east-seats',
  );
  // Darker nosing bands on every riser so the 48 seating rows remain legible;
  // the two praecinctiones rows (16 and 32) are skipped and replaced by wide
  // flat walkway bands below.
  const riserGeoms: THREE.BufferGeometry[] = [];
  const riserW = 0.0032;
  for (let k = 0; k < caveaRows; k++) {
    if (k === 16 || k === 17 || k === 32 || k === 33) continue;
    const rxI = caveaRx0 + k * caveaStepX;
    const rzI = caveaRz0 + k * caveaStepZ;
    const yB = podiumTop + k * caveaRise;
    for (const [a0, a1] of rowArcs(k)) {
      riserGeoms.push(ellipseBand(rxI + 0.0005, rzI + 0.0005, rxI - riserW, rzI - riserW, a0, a1, yB + 0.0005, caveaRise - 0.001));
    }
  }
  attach(bunch(ctx, travertine[2], riserGeoms, 'structure', [0, 0.62, 0]), 'c09-cavea-riser-bands');
  // Two broad praecinctiones: flat landings replacing rows 16-17 and 32-33.
  const walkwayGeoms: THREE.BufferGeometry[] = [];
  for (const k of [15, 31]) {
    const rxI = caveaRx0 + k * caveaStepX;
    const rzI = caveaRz0 + k * caveaStepZ;
    const rxO = caveaRx0 + (k + 3) * caveaStepX;
    const rzO = caveaRz0 + (k + 3) * caveaStepZ;
    const top = podiumTop + (k + 3) * caveaRise - 0.004;
    walkwayGeoms.push(ellipseBand(rxO, rzO, rxI, rzI, 44 * dTheta, 77 * dTheta, top - 0.016, 0.016));
    walkwayGeoms.push(ellipseBand(rxO + 0.012, rzO + 0.012, rxO - 0.004, rzO - 0.004, 44 * dTheta, 77 * dTheta, top - 0.004, 0.008));
  }
  attach(bunch(ctx, patchStone, walkwayGeoms, 'structure', [0, 0.62, 0]), 'c09-cavea-walkways');
  // Radial stair aisles (scalaria) dividing the restored seating wedges.
  const scalaria: THREE.BufferGeometry[] = [];
  const stairAt = (i: number, firstRow: number, lastRow: number) => {
    const a = i * dTheta;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (let k = firstRow; k < lastRow; k++) {
      const midX = (caveaRx0 + (k + 0.5) * caveaStepX) * cos;
      const midZ = (caveaRz0 + (k + 0.5) * caveaStepZ) * sin;
      const dx = caveaStepX * cos;
      const dz = caveaStepZ * sin;
      const len = Math.hypot(dx, dz);
      if (len < 0.005) continue;
      const yaw = Math.atan2(-dz, dx);
      const top = podiumTop + (k + 1) * caveaRise;
      scalaria.push(box(len * 0.94, 0.007, 0.030, 0, top + 0.0025, 0).rotateY(yaw).translate(midX, 0, midZ));
    }
  };
  for (let i = 44; i <= 76; i += 4) stairAt(i, 2, caveaRows);
  for (const i of [12, 20, 28]) stairAt(i, 2, 13);
  attach(bunch(ctx, stoneShadow, scalaria, 'structure', [0, 0.62, 0]), 'c09-cavea-scalaria');
  // Stepped substructure: ten concentric ruin-masonry terraces (vault shoulders)
  // fill the whole cavea below the seating. On the stripped south side they
  // form the stepped rings seen in the aerial photos instead of bare ground.
  const vaultBands: THREE.BufferGeometry[] = [];
  const vaultArches: THREE.BufferGeometry[] = [];
  const vaultArchRecesses: THREE.BufferGeometry[] = [];
  const vaultStrings: THREE.BufferGeometry[] = [];
  const terraceTops: number[] = [];
  const terraceCount = 10;
  for (let b = 0; b < terraceCount; b++) {
    const t0 = b / terraceCount;
    const t1 = (b + 1) / terraceCount;
    const rxO = caveaRx0 + (caveaRx1 - caveaRx0) * t1;
    const rzO = caveaRz0 + (caveaRz1 - caveaRz0) * t1;
    const rxI = caveaRx0 + (caveaRx1 - caveaRx0) * t0;
    const rzI = caveaRz0 + (caveaRz1 - caveaRz0) * t0;
    const top = podiumTop + (caveaTop - podiumTop) * t1 - caveaRise * 0.9 - 0.012;
    terraceTops.push(top);
    vaultBands.push(ellipseBand(rxO, rzO, rxI, rzI, 0, TAU, 0.02, top - 0.02));
    if (b === 2 || b === 5 || b === 8) {
      // Continuous stone string course tying each arcade band together.
      vaultStrings.push(ellipseBand(rxO + 0.007, rzO + 0.007, rxO - 0.009, rzO - 0.009, 0, TAU, top - 0.007, 0.016));
    }
    // Arched niches on the inward-facing risers of the exposed south terraces.
    if (b === 2 || b === 4 || b === 6 || b === 8) {
      const low = b > 0 ? terraceTops[b - 1] : podiumTop;
      const archH = top - low - 0.012;
      if (archH > 0.035) {
        for (let i = 0; i < bays; i++) {
          if (!(i <= 43 || i >= 77) || i % 2 !== 0) continue;
          const a = (i + 0.5) * dTheta;
          const tx = -rxI * Math.sin(a);
          const tz = rzI * Math.cos(a);
          const width = Math.hypot(tx, tz) * dTheta * 0.99;
          const yaw = Math.atan2(-tz, tx);
          const outer = rect(-width / 2, width / 2, low - 0.014, top - 0.006);
          const hole = roundArch(width * 0.70, archH, low + 0.004, 0);
          vaultArches.push(frameWithHole(outer, hole, 0.046).translate(0, 0, -0.023)
            .rotateY(yaw).translate(rxI * Math.cos(a), 0, rzI * Math.sin(a)));
          vaultArchRecesses.push(relief(roundArch(width * 0.62, archH, low + 0.004, 0), 0.010)
            .rotateY(yaw).translate((rxI + 0.006) * Math.cos(a), 0, (rzI + 0.006) * Math.sin(a)));
        }
      }
    }
  }
  attach(bunch(ctx, ruinMasonry, vaultBands, 'structure', [0, 0.5, 0]), 'c09-cavea-vault-bands');
  const vaultArchMesh = bunch(ctx, patchStone, vaultArches, 'facade', [0, 0.5, 0]);
  if (vaultArchMesh) attach(vaultArchMesh, 'c09-cavea-vault-arches');
  const vaultArchDark = bunch(ctx, stoneShadow, vaultArchRecesses, 'facade', [0, 0.5, 0], 'recess');
  if (vaultArchDark) attach(vaultArchDark, 'c09-cavea-vault-arch-recesses');
  const vaultStringMesh = bunch(ctx, patchStone, vaultStrings, 'structure', [0, 0.5, 0]);
  if (vaultStringMesh) attach(vaultStringMesh, 'c09-cavea-vault-stringcourses');

  // Podium wall with 10 arched vomitoria openings.
  const podiumGeoms: THREE.BufferGeometry[] = [];
  const vomitoriaGeoms: THREE.BufferGeometry[] = [];
  const vomitoriaDark: THREE.BufferGeometry[] = [];
  let vomitoriaCount = 0;
  const podiumRx = caveaRx0 - 0.032;
  const podiumRz = caveaRz0 - 0.032;
  for (let i = 0; i < bays; i++) {
    const a = (i + 0.5) * dTheta;
    const x = podiumRx * Math.cos(a);
    const z = podiumRz * Math.sin(a);
    const tx = -podiumRx * Math.sin(a);
    const tz = podiumRz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.02;
    const yaw = Math.atan2(-tz, tx);
    const place = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
    const outer = rect(-width / 2, width / 2, 0.016, podiumTop);
    if (i % 8 === 4) {
      vomitoriaCount++;
      const hole = roundArch(width * 0.38, 0.135, arenaFloorY + 0.015, 0);
      vomitoriaGeoms.push(place(frameWithHole(outer, hole, 0.064).translate(0, 0, -0.032)));
      vomitoriaDark.push(place(box(width * 0.36, 0.122, 0.006, 0, arenaFloorY + 0.078, 0.004)));
    } else {
      podiumGeoms.push(place(relief(outer, 0.064).translate(0, 0, -0.032)));
    }
    podiumGeoms.push(place(box(width + 0.006, 0.014, 0.082, 0, podiumTop - 0.007, -0.008)));
  }
  attach(bunch(ctx, travertine[2], podiumGeoms, 'structure', [0, 0.5, 0]), 'c09-podium-wall');
  attach(
    annotate(bunch(ctx, patchStone, vomitoriaGeoms, 'structure', [0, 0.5, 0]), {
      vomitoriaCount,
      archProfile: 'semicircular',
    }),
    'c10-vomitoria-vaults',
  );
  const vomitoriaRecess = bunch(ctx, stoneShadow, vomitoriaDark, 'facade', [0, 0.5, 0], 'recess');
  if (vomitoriaRecess) attach(vomitoriaRecess, 'c10-vomitoria-dark-recesses');

  // Radial walls: 80 cavea fins plus 34 walls crossing the outer ambulatory.
  const radialGeoms: THREE.BufferGeometry[] = [];
  const wallThick = 0.038;
  for (let i = 0; i < bays; i++) {
    const a = i * dTheta;
    const p0x = (caveaRx0 - 0.02) * Math.cos(a);
    const p0z = (caveaRz0 - 0.02) * Math.sin(a);
    const p1x = (caveaRx1 + 0.02) * Math.cos(a);
    const p1z = (caveaRz1 + 0.02) * Math.sin(a);
    const length = Math.hypot(p1x - p0x, p1z - p0z);
    const yaw = Math.atan2(-(p1z - p0z), p1x - p0x);
    // Number of seating rows present at this bay boundary, following rowArcs:
    // 48 rows at bays 44-76 (boundaries 44-77), 23 rows at 42-43 / 77-78,
    // 11 rows at 40-41 / 79, and the 6-round rows elsewhere.
    let rowsHere = 8;
    if (i >= 44 && i <= 77) rowsHere = 48;
    else if (i >= 42 && i <= 79) rowsHere = 23;
    else if (i >= 40 && i <= 80) rowsHere = 13;
    let profile: Plan[];
    if (rowsHere > 8) {
      // Under surviving or tapered seating: truncate the fin where the rows
      // end and keep it below the lowest step so no brick wall pokes out.
      const frac = rowsHere / caveaRows;
      const L = length * frac;
      const finOut = podiumTop + rowsHere * caveaRise - 0.015;
      const finIn = podiumTop - 0.006;
      profile = [[0, 0.02], [L, 0.02], [L, finOut], [0, finIn]];
    } else {
      // Stripped cavea: broken, blunt-ended ribs with varied length and stepped
      // tops, rising just above the ruin-masonry terraces.
      const drop = 0.05 + 0.20 * variation(i * 23 + 5);
      const frac = 0.62 + 0.33 * variation(i * 41 + 17);
      const L = length * frac;
      const finOut = caveaTop - 0.015 - drop;
      const finIn = podiumTop + caveaRise * 0.8 - 0.012 - drop * 0.35;
      profile = [
        [0, 0.02], [L, 0.02],
        [L, finOut - 0.045], [L * 0.82, finOut - 0.045],
        [L * 0.82, finOut - 0.018], [L * 0.56, finOut - 0.018],
        [L * 0.56, finOut], [L * 0.30, finOut],
        [0, finIn],
      ];
    }
    radialGeoms.push(relief(profile, wallThick).translate(0, 0, -wallThick / 2).rotateY(yaw).translate(p0x, 0, p0z));
  }
  const ambulatoryTop = tier3Top - 0.012;
  for (let i = outerStart; i <= outerEnd + 1; i++) {
    const a = i * dTheta;
    const px = rx * Math.cos(a);
    const pz = rz * Math.sin(a);
    const plen = Math.hypot(px, pz);
    const dx = px / plen;
    const dz = pz / plen;
    // Radial walls follow the true polar ray through the bay-boundary point on
    // the outer ellipse, so they meet the inset rings at the measured corridor
    // widths (5.80 m) on this non-circular plan.
    const rOuter = 1 / Math.hypot(dx / (rx - t1 / 2), dz / (rz - t1 / 2));
    const rInner = 1 / Math.hypot(dx / (ring2Rx + t2 / 2), dz / (ring2Rz + t2 / 2));
    const r0 = rInner - 0.015;
    const r1 = rOuter + 0.015;
    const length = r1 - r0;
    const yaw = Math.atan2(-dz, dx);
    const profile: Plan[] = [[0, 0.02], [length, 0.02], [length, ambulatoryTop], [0, ambulatoryTop]];
    radialGeoms.push(relief(profile, wallThick).translate(0, 0, -wallThick / 2).rotateY(yaw).translate(r0 * dx, 0, r0 * dz));
  }
  attach(
    annotate(bunch(ctx, ruinMasonry, radialGeoms, 'structure', [0, 0.38, 0]), {
      radialAxes: bays,
      ambulatoryAxes: outerEnd + 1 - outerStart + 1,
    }),
    'c08-radial-walls',
  );

  // ------------------------------------------------------------- hypogeum & arena
  const hyBase = 0.032;
  const hy: THREE.BufferGeometry[] = [];
  const crossings: THREE.BufferGeometry[] = [];
  const piers: THREE.BufferGeometry[] = [];
  const axH = 1.55;
  const azH = 0.92;
  let crossingWalls = 0;
  const spineSegs: Array<[number, number]> = [[-1.25, -0.62], [-0.48, 0.08], [0.22, 0.72], [0.86, 1.28]];
  spineSegs.forEach(([l, r], idx) => {
    const h = 0.078 + 0.034 * variation(idx * 43 + 17);
    if (idx === 1 || idx === 2) {
      // Arched doorway through the central spine wall.
      const arch = roundArch(0.052, 0.07, 0.006, (l + r) / 2);
      hy.push(frameWithHole(rect(l, r, 0, h), arch, 0.036).translate(0, hyBase, -0.018));
    } else {
      hy.push(box(r - l, h, 0.036, (l + r) / 2, hyBase + h / 2, 0));
    }
  });
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const z = sign * (0.095 + 0.118 * k);
      const half = axH * Math.sqrt(Math.max(0.15, 1 - (z / azH) ** 2)) - 0.06;
      const h = 0.072 + 0.040 * variation(sign * 37 + k * 53 + 11);
      const openings = [-half + 0.13, -0.46 + (k % 2 ? 0.1 : 0), 0.48 + (k % 2 ? 0.07 : 0), half - 0.09];
      for (let j = 0; j < openings.length - 1; j++) {
        const l = openings[j];
        const r = openings[j + 1] - 0.05;
        if (r - l < 0.06) continue;
        const hh = h * (0.84 + 0.16 * variation(k * 31 + j * 17 + (sign > 0 ? 5 : 9)));
        hy.push(box(r - l, hh, 0.03 + 0.003 * (k % 3), (l + r) / 2, hyBase + hh / 2, z));
      }
      for (const x of openings.slice(1, -1)) {
        crossingWalls++;
        crossings.push(box(0.038, 0.082, 0.078, x, hyBase + 0.041, z + 0.036 * sign));
      }
      // Thickened wall-end piers (on the wall lines, not loose blocks on the floor).
      if (k === 1 || k === 3 || k === 5) {
        piers.push(box(0.036, 0.078, 0.05, sign * (half - 0.012), hyBase + 0.039, z));
      }
    }
  }
  // Dark earth floor of the excavated arena so the hypogeum walls read as a
  // sunken maze rather than strips on the pale paving.
  attach(bunch(ctx, brickDark, [cylinder(1, 1, 0.006, 0, 0.031, 0, 64).scale(arenaX - 0.16, 1, arenaZ - 0.16)], 'foundation', [0, -0.22, 0]), 'c11-hypogeum-floor');
  attach(bunch(ctx, ruinMasonry, piers, 'foundation', [0, -0.22, 0]), 'c11-hypogeum-piers');
  attach(
    annotate(bunch(ctx, brickDark, hy, 'foundation', [0, -0.22, 0]), {
      centralSpine: 1,
      sideCorridorsPerSide: 7,
      sideCorridors: 14,
    }),
    'c11-axial-and-paired-hypogeum-corridors',
  );
  attach(
    annotate(bunch(ctx, brick, crossings, 'foundation', [0, -0.22, 0]), { crossingWalls }),
    'c11-lift-walls-and-crossings',
  );
  // Semicircular curved chambers closing both ends of the hypogeum.
  const curvedGeoms: THREE.BufferGeometry[] = [];
  for (const sign of [-1, 1]) {
    for (const rad of [0.30, 0.16]) {
      const cx = sign * (axH - 0.16 - rad * 0.4);
      const arc = ellipseBand(rad, rad * 2.1, rad - 0.032, rad * 2.1 - 0.032,
        sign > 0 ? -Math.PI / 2 : Math.PI / 2,
        sign > 0 ? Math.PI / 2 : Math.PI * 1.5,
        hyBase, 0.09).translate(cx, 0, 0);
      curvedGeoms.push(arc);
    }
  }
  attach(
    annotate(bunch(ctx, brick, curvedGeoms, 'foundation', [0, -0.22, 0]), { archProfile: 'elliptical-ends' }),
    'c11-curved-end-chambers',
  );
  // Sunken arcaded wall around the hypogeum pit, supporting the raised modern
  // walkway: a lower arcade tier gives the arena the two-level reading of the
  // real hypogeum instead of a flat pit.
  const pitRx = arenaX - 0.155;
  const pitRz = arenaZ - 0.155;
  const pitArches = 40;
  const pitWall: THREE.BufferGeometry[] = [];
  const pitDark: THREE.BufferGeometry[] = [];
  for (let b = 0; b < pitArches; b++) {
    const a0 = (b / pitArches) * TAU;
    const a1 = ((b + 1) / pitArches) * TAU;
    const am = (a0 + a1) / 2;
    const x = pitRx * Math.cos(am);
    const z = pitRz * Math.sin(am);
    const tx = -pitRx * Math.sin(am);
    const tz = pitRz * Math.cos(am);
    const width = Math.hypot(tx, tz) * (TAU / pitArches) * 1.04;
    const yaw = Math.atan2(-tz, tx);
    const outer = rect(-width / 2, width / 2, 0.034, 0.148);
    const arch = roundArch(width * 0.56, 0.088, 0.046, 0);
    pitWall.push(frameWithHole(outer, arch, 0.028).translate(0, 0, -0.014).rotateY(yaw).translate(x, 0, z));
    pitDark.push(relief(roundArch(width * 0.56, 0.088, 0.046, 0), 0.006)
      .rotateY(yaw).translate((pitRx - 0.022) * Math.cos(am), 0, (pitRz - 0.022) * Math.sin(am)));
  }
  attach(bunch(ctx, ruinMasonry, pitWall, 'foundation', [0, -0.22, 0]), 'c11-pit-arcade-wall');
  const pitArcadeRecess = bunch(ctx, stoneShadow, pitDark, 'foundation', [0, -0.22, 0], 'recess');
  if (pitArcadeRecess) attach(pitArcadeRecess, 'c11-pit-arcade-recesses');
  // Raised modern perimeter walkway (top 0.156) and the eastern timber deck
  // (top 0.182): about 3.4-4.4 m above the hypogeum floor in model units.
  const walkway = ellipseBand(arenaX + 0.045, arenaZ + 0.045, pitRx, pitRz, 0, TAU, 0.118, 0.038);
  attach(bunch(ctx, travertine[2], [walkway], 'foundation', [0, -0.14, 0]), 'c13-arena-perimeter-walkway');
  const deckPts: Plan[] = [];
  const deckSteps = 26;
  const deckLim = Math.acos(0.5);
  const deckRx = arenaX + 0.012;
  const deckRz = arenaZ + 0.012;
  for (let i = 0; i <= deckSteps; i++) {
    const a = THREE.MathUtils.lerp(-deckLim, deckLim, i / deckSteps);
    deckPts.push([deckRx * Math.cos(a), deckRz * Math.sin(a)]);
  }
  const chordX = Math.cos(deckLim) * deckRx;
  const chordZ = Math.sin(deckLim) * deckRz;
  for (let i = 1; i < 8; i++) {
    deckPts.push([chordX, chordZ - (2 * chordZ * i) / 8]);
  }
  attach(
    annotate(bunch(ctx, timber, [footprint(deckPts, 0.150, 0.032)], 'foundation', [0, -0.14, 0]), {
      arenaMainAxisMetres: 86,
      deckSide: 'east',
    }),
    'c13-east-modern-arena-deck',
  );

  // Raised timber stage and plank seams on the eastern deck.
  const stageW = 0.5;
  const stageD = 0.4;
  const stageCenterX = 1.16;
  const stage = box(stageW, 0.016, stageD, stageCenterX, 0.190, 0);
  const deckSeams: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 6; s++) {
    const x = 0.98 + s * 0.13;
    const halfZ = deckRz * Math.sqrt(Math.max(0.05, 1 - (x / deckRx) ** 2));
    if (halfZ < 0.32) continue;
    deckSeams.push(box(0.006, 0.002, halfZ * 1.6, x, 0.1845, 0));
  }
  const stageSeams: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const x = stageCenterX - stageW / 2 + (stageW * (s + 0.5)) / 5;
    stageSeams.push(box(0.004, 0.002, stageD * 0.9, x, 0.199, 0));
  }
  attach(bunch(ctx, brickDark, deckSeams, 'foundation', [0, -0.14, 0]), 'c13-deck-plank-seams');
  attach(bunch(ctx, timberDark, [stage], 'foundation', [0, -0.14, 0]), 'c13-east-wood-stage');
  attach(bunch(ctx, brickDark, stageSeams, 'foundation', [0, -0.14, 0]), 'c13-stage-seams');
  // Deck structure: timber posts down to the hypogeum floor, beams, steps from
  // the modern walkway and a slim iron railing along the curved outer edge.
  const deckSupports: THREE.BufferGeometry[] = [];
  for (const [sx, sz] of [[1.04, -0.5], [1.04, 0.5], [1.3, -0.62], [1.3, 0.62], [1.54, -0.52], [1.54, 0.52]] as Array<[number, number]>) {
    const halfZ = deckRz * Math.sqrt(Math.max(0, 1 - (sx / deckRx) ** 2));
    if (Math.abs(sz) > halfZ - 0.06) continue;
    deckSupports.push(box(0.026, 0.113, 0.026, sx, 0.037 + 0.0565, sz));
  }
  for (const [bx, halfLen] of [[1.05, 0.34], [1.3, 0.56], [1.55, 0.38]] as Array<[number, number]>) {
    deckSupports.push(box(0.032, 0.028, halfLen * 2, bx, 0.136, 0));
  }
  attach(bunch(ctx, timberDark, deckSupports, 'foundation', [0, -0.14, 0]), 'c13-deck-support-beams');
  const deckStepBlocks: THREE.BufferGeometry[] = [];
  const chordHalf = chordZ * 0.62;
  deckStepBlocks.push(box(0.075, 0.011, chordHalf * 2, chordX - 0.055, 0.1615, 0));
  deckStepBlocks.push(box(0.075, 0.011, chordHalf * 2, chordX - 0.005, 0.1715, 0));
  deckStepBlocks.push(box(0.075, 0.010, chordHalf * 2, chordX + 0.038, 0.1785, 0));
  attach(bunch(ctx, timber, deckStepBlocks, 'foundation', [0, -0.14, 0]), 'c13-deck-steps');
  const rampRailing: THREE.BufferGeometry[] = [];
  let prevRail: [number, number, number] | null = null;
  const railSteps = 10;
  for (let s = 0; s <= railSteps; s++) {
    const a = THREE.MathUtils.lerp(-deckLim + 0.10, deckLim - 0.10, s / railSteps);
    const rxr = deckRx - 0.022;
    const rzr = deckRz - 0.022;
    const x = rxr * Math.cos(a);
    const z = rzr * Math.sin(a);
    rampRailing.push(box(0.009, 0.050, 0.009, x, 0.184 + 0.025, z));
    if (prevRail) {
      const dx = x - prevRail[0];
      const dz = z - prevRail[2];
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      rampRailing.push(box(len * 1.02, 0.007, 0.007, 0, 0, 0).rotateY(yaw)
        .translate((x + prevRail[0]) / 2, 0.184 + 0.052, (z + prevRail[2]) / 2));
      rampRailing.push(box(len * 1.02, 0.005, 0.005, 0, 0, 0).rotateY(yaw)
        .translate((x + prevRail[0]) / 2, 0.184 + 0.026, (z + prevRail[2]) / 2));
    }
    prevRail = [x, 0.184, z];
  }
  attach(bunch(ctx, iron, rampRailing, 'foundation', [0, -0.14, 0]), 'c13-deck-railing');

  // ------------------------------------------------------------- buttresses
  // Radial band shared by both 19th-century buttresses: from the outer façade
  // line back to the second ring, bridging the corridor as the real wedges do.
  const buttressOuterRx = rx + 0.052;
  const buttressOuterRz = rz + 0.052;
  const buttressInnerRx = ring2Rx + t2 / 2 - 0.015;
  const buttressInnerRz = ring2Rz + t2 / 2 - 0.015;
  const buttressGeoms: THREE.BufferGeometry[] = [];
  // Stern: solid brick wedge east of the 33rd bay (no arches by design),
  // sloping down from the 48.5 m cornice to the second-ring top.
  const sternA0 = (outerEnd + 1) * dTheta;
  const sternA1 = 79.4 * dTheta;
  const sternTop0 = wallTop - 0.012;
  const sternTop1 = innerRingTop + 0.018;
  buttressGeoms.push(curvedWedge(
    buttressOuterRx, buttressOuterRz, buttressInnerRx, buttressInnerRz,
    sternA0, sternA1, 0.032, sternTop0, sternTop1, 26,
  ));
  attach(
    annotate(bunch(ctx, brick, buttressGeoms, 'structure', [0, 0.72, 0]), {
      stern: 'solid-brick-wedge',
      valadier: 'receding-arch-wedge',
    }),
    'c06-end-buttresses',
  );
  // Valadier buttress: three stepped bays rising towards the outer wall — one
  // storey at bay 41, two at bay 42, three at bay 43 (tier-3 cornice, 33.75 m
  // above the datum) — clad in light rebuilt stone, with the 3 / 2 / 1
  // receding arches on its face. This matches the triangular stepped silhouette
  // in the west-end photographs (it never reaches the 48.5 m attic).
  const valStepDefs = [
    { a0: 41 * dTheta, a1: 42 * dTheta, top: datum + levelHeights[0] },
    { a0: 42 * dTheta, a1: 43 * dTheta, top: datum + levelHeights[0] + levelHeights[1] },
    { a0: 43 * dTheta, a1: outerStart * dTheta, top: tier3Top },
  ];
  const valadierSteps = valStepDefs.map((step) => curvedWedge(
    buttressOuterRx, buttressOuterRz, buttressInnerRx, buttressInnerRz,
    step.a0, step.a1, 0.032, step.top, step.top, 10,
  ));
  attach(
    annotate(bunch(ctx, travertine[1], valadierSteps, 'structure', [0, 0.72, 0]), {
      valadier: 'light-stone-receding-arch-buttress',
      stepTops: [valStepDefs[0].top, valStepDefs[1].top, valStepDefs[2].top],
    }),
    'c06-end-valadier-stone-wedge',
  );
  // Stone string courses, quoins and weathering on the Stern brick wedge so
  // it reads as masonry with travertine repairs rather than a blank brick slab.
  const sternTrim: THREE.BufferGeometry[] = [];
  for (const y of [datum + levelHeights[0], datum + levelHeights[0] + levelHeights[1], tier3Top]) {
    sternTrim.push(ellipseBand(
      buttressOuterRx + 0.007, buttressOuterRz + 0.007,
      buttressOuterRx - 0.025, buttressOuterRz - 0.025,
      sternA0 + 0.002, sternA1 - 0.002, y - 0.008, 0.018,
    ));
  }
  for (let q = 0; q < 6; q++) {
    const a = sternA0 + 0.010 + (q % 2) * 0.004;
    const x = (buttressOuterRx - 0.006) * Math.cos(a);
    const z = (buttressOuterRz - 0.006) * Math.sin(a);
    const tx = -buttressOuterRx * Math.sin(a);
    const tz = buttressOuterRz * Math.cos(a);
    const yaw = Math.atan2(-tz, tx);
    sternTrim.push(box(0.055, 0.11, 0.036, 0, 0, 0).rotateY(yaw)
      .translate(x, 0.16 + q * 0.31, z));
  }
  attach(bunch(ctx, travertine[1], sternTrim, 'facade', [0, 0.72, 0]), 'c06-stern-stone-courses');
  const sternStains: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const a = THREE.MathUtils.lerp(sternA0 + 0.04, sternA1 - 0.03, (s + 0.5) / 5);
    const tx = -buttressOuterRx * Math.sin(a);
    const tz = buttressOuterRz * Math.cos(a);
    const yaw = Math.atan2(-tz, tx);
    const h = 0.20 + 0.22 * variation(s * 17 + 3);
    const yc = 0.38 + 0.30 * s + h / 2;
    const w = 0.13 + 0.06 * variation(s * 11 + 5);
    sternStains.push(box(w, h, 0.004, 0, 0, 0).rotateY(yaw)
      .translate((buttressOuterRx + 0.001) * Math.cos(a), yc, (buttressOuterRz + 0.001) * Math.sin(a)));
  }
  attach(bunch(ctx, weatherStain, sternStains, 'facade', [0, 0.72, 0]), 'c06-stern-weather-stains');
  // Smooth travertine coping slabs following the top of each wedge (no stepped slices).
  const copingGeoms: THREE.BufferGeometry[] = [];
  copingGeoms.push(curvedWedgeCap(
    buttressOuterRx + 0.004, buttressOuterRz + 0.004,
    buttressOuterRx - 0.050, buttressOuterRz - 0.050,
    sternA0, sternA1, sternTop0 + 0.004, sternTop1 + 0.004, 0.017, 26,
  ));
  for (const step of valStepDefs) {
    copingGeoms.push(curvedWedgeCap(
      buttressOuterRx + 0.004, buttressOuterRz + 0.004,
      buttressOuterRx - 0.050, buttressOuterRz - 0.050,
      step.a0, step.a1, step.top + 0.004, step.top + 0.004, 0.017, 12,
    ));
  }
  attach(
    annotate(bunch(ctx, patchStone, copingGeoms, 'structure', [0, 0.72, 0]), {
      sternCoping: true,
      valadierCoping: true,
    }),
    'c06-buttress-stone-copings',
  );
  // Valadier receding arches: 3 / 2 / 1 light-stone framed arches on tiers
  // 1 / 2 / 3 with dark recessed arch backs so they read as open arcades.
  const valadierArches: THREE.BufferGeometry[] = [];
  const valadierRecesses: THREE.BufferGeometry[] = [];
  const westArcPlan: Array<[number, number]> = [[0, 43], [0, 42], [0, 41], [1, 43], [1, 42], [2, 43]];
  for (const [tier, bay] of westArcPlan) {
    const a = (bay + 0.5) * dTheta;
    const baseY = datum + levelHeights.slice(0, tier).reduce((s, v) => s + v, 0);
    const h = levelHeights[tier];
    const prx = rx + 0.060;
    const prz = rz + 0.060;
    const x = prx * Math.cos(a);
    const z = prz * Math.sin(a);
    const tx = -prx * Math.sin(a);
    const tz = prz * Math.cos(a);
    const width = Math.hypot(tx, tz) * dTheta * 1.02;
    const yaw = Math.atan2(-tz, tx);
    const outer = rect(-width / 2, width / 2, 0, h - 0.012);
    const hole = roundArch(width * 0.60, h * 0.70, 0.02, 0);
    valadierArches.push(frameWithHole(outer, hole, 0.06).translate(0, 0, -0.03)
      .rotateY(yaw).translate(x, baseY, z));
    valadierArches.push(box(width + 0.012, 0.022, 0.090, 0, h - 0.011, 0)
      .rotateY(yaw).translate(x, baseY, z));
    // Dark recessed arch back, 30 mm inside the frame face.
    const archBack = relief(roundArch(width * 0.60, h * 0.70, 0.02, 0), 0.012);
    valadierRecesses.push(archBack.rotateY(yaw).translate(x, baseY, z - 0.0));
  }
  attach(
    annotate(bunch(ctx, patchStone, valadierArches, 'structure', [0, 0.72, 0]), {
      archProfile: 'semicircular',
      tierArches: [3, 2, 1],
    }),
    'c06-valadier-receding-arches',
  );
  const valadierRecess = bunch(ctx, stoneShadow, valadierRecesses, 'facade', [0, 0.72, 0], 'recess');
  if (valadierRecess) attach(valadierRecess, 'c06-valadier-arch-recesses');
  // Stern restoration plaque on the south-facing cut of the brick wedge:
  // a larger light tablet with dark surround and three inset inscription lines.
  const pRad = (buttressOuterRx + buttressInnerRx) / 2;
  const pYaw = Math.atan2(-Math.sin(sternA1) * 1.0, Math.cos(sternA1) * 1.0);
  const px = pRad * Math.cos(sternA1);
  const pz = ((buttressOuterRz + buttressInnerRz) / 2) * Math.sin(sternA1);
  const plaqueY = datum + totalWall * 0.48;
  const plaqueW = 0.132;
  const plaqueH = 0.150;
  const plaque = box(plaqueW, plaqueH, 0.022, 0, 0, 0).rotateY(pYaw).translate(px, plaqueY, pz);
  attach(
    annotate(bunch(ctx, patchStone, [plaque], 'structure', [0, 0.72, 0]), {
      inscription: 'PIVS VII P M ANNO VII',
      inscriptionLines: 3,
    }),
    'c06-stern-restoration-plaque',
  );
  const surround = box(plaqueW + 0.022, plaqueH + 0.022, 0.012, 0, 0, 0).rotateY(pYaw).translate(px, plaqueY, pz);
  attach(bunch(ctx, stoneShadow, [surround], 'structure', [0, 0.72, 0], 'recess'), 'c06-stern-plaque-surround');
  const inscription: THREE.BufferGeometry[] = [];
  const lineWords = [
    [0.042, 0.026, 0.050],
    [0.060, 0.032, 0.048],
    [0.034, 0.056, 0.042],
  ];
  let wordBoxes = 0;
  for (let line = 0; line < 3; line++) {
    const widths = lineWords[line];
    const gap = 0.011;
    const total = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
    let cursor = -total / 2;
    for (const w of widths) {
      inscription.push(box(w, 0.0092, 0.0028, cursor + w / 2, 0.044 - line * 0.044, 0.0145)
        .rotateY(pYaw).translate(px, plaqueY, pz));
      cursor += w + gap;
      wordBoxes++;
    }
  }
  attach(
    annotate(bunch(ctx, stoneShadow, inscription, 'structure', [0, 0.72, 0], 'recess'), {
      inscriptionLines: 3,
      wordBoxes,
    }),
    'c06-stern-restoration-inscription',
  );
}
