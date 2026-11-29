import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  frameWithHole,
  gridSurface,
  lathe,
  rotate,
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

const TAU = Math.PI * 2;

export function buildEiffelTower(ctx: ArchitectureBuilderContext) {
  // Authentic "Eiffel Tower Brown" (warm bronze-tinted puddle iron) with calibrated metallic-roughness patina.
  const iron = stone(ctx, 0x6e5846, 0.42, 0.72, 'wroughtIron');
  const latticeIron = stone(ctx, 0x876e57, 0.45, 0.68, 'wroughtIron');
  const darkIron = stone(ctx, 0x4c3c2f, 0.48, 0.74, 'wroughtIron');
  const masonry = stone(ctx, 0xc2b8a6, 0.86, 0.0, 'masonry');
  const plaza = stone(ctx, 0x777066, 0.92, 0.0, 'masonry');
  const windows = ctx.registerNightGlow(stone(ctx, 0x2c3842, 0.10, 0.10, 'architecturalGlass'), 0xffc170, 0.72, 0);
  const beacon = ctx.registerNightGlow(stone(ctx, 0xe8e2d2, 0.14, 0.16, 'architecturalGlass'), 0xfff0c4, 1.35, 0.08);

  // Champ de Mars base pad & 4 corner masonry anchor blocks with 4 sloped stone shoes each (16 total).
  const footings: THREE.BufferGeometry[] = [box(3.48, 0.045, 3.48, 0, 0.022, 0)];
  const shoeOffsets: Plan[] = [
    [-0.145, -0.145],
    [0.145, -0.145],
    [0.145, 0.145],
    [-0.145, 0.145],
  ];
  const anchorBlocks: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * 1.28;
      const cz = sz * 1.28;
      anchorBlocks.push(box(0.58, 0.09, 0.58, cx, 0.09, cz));
      for (const [ox, oz] of shoeOffsets) {
        // Sloped stone shoe receiving each sub-chord of the pier.
        anchorBlocks.push(
          bar([cx + ox * 1.06, 0.12, cz + oz * 1.06], [cx + ox * 0.94, 0.24, cz + oz * 0.94], 0.12, 0.12),
        );
      }
    }
  }
  bunch(ctx, plaza, footings, 'foundation');
  bunch(ctx, masonry, anchorBlocks, 'foundation');

  // Gustave Eiffel's smooth exponential wind-moment curve from ground (y=0.20) to 2nd deck (y=2.84).
  // Real heights: 1st floor 57.6m -> y=1.40; 2nd floor 115.7m -> y=2.82; summit deck 276m -> y=6.70; tip 330m -> y=8.00.
  const legCenter = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - 0.2) / (2.82 - 0.2), 0, 1);
    return 0.345 + 0.935 * Math.pow(1 - t, 1.48);
  };
  const legHalfWidth = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - 0.2) / (2.82 - 0.2), 0, 1);
    return 0.072 + 0.118 * Math.pow(1 - t, 1.18);
  };

  const legLevels = [0.2, 0.44, 0.68, 0.92, 1.16, 1.38, 1.66, 1.94, 2.22, 2.52, 2.82];
  const corners: Plan[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const chords: THREE.BufferGeometry[] = [];
      const lattice: THREE.BufferGeometry[] = [];
      const cornersAt = (y: number): Point[] => {
        const c = legCenter(y);
        const hw = legHalfWidth(y);
        return corners.map(([x, z]) => [sx * c + x * hw, y, sz * c + z * hw]);
      };
      for (let i = 0; i < legLevels.length - 1; i++) {
        const y0 = legLevels[i];
        const y1 = legLevels[i + 1];
        const lower = cornersAt(y0);
        const upper = cornersAt(y1);
        const chordW = 0.044 - i * 0.0018;
        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4;
          chords.push(bar(lower[k], upper[k], chordW));
          lattice.push(bar(lower[k], lower[next], 0.024));
          lattice.push(bar(lower[k], upper[next], 0.017), bar(lower[next], upper[k], 0.016));
        }
        // Inclined elevator rails running up the interior of each leg.
        const c0 = legCenter(y0);
        const c1 = legCenter(y1);
        for (const offset of [-0.036, 0.036]) {
          chords.push(
            bar([sx * c0 + offset, y0, sz * c0 - sx * sz * offset], [sx * c1 + offset, y1, sz * c1 - sx * sz * offset], 0.018),
          );
        }
      }
      const move: Point = [sx * 0.36, 0.22, sz * 0.36];
      bunch(ctx, iron, chords, 'structure', move);
      bunch(ctx, latticeIron, lattice, 'structure', move);
    }
  }

  // Authentic openwork semicircular lower arches seamlessly connecting the 4 piers to the 1st-floor girder.
  // Note: Between 1st and 2nd floors the space between the 4 legs is completely OPEN (no fake pylon X-braces!).
  const archMain: THREE.BufferGeometry[] = [];
  const archWeb: THREE.BufferGeometry[] = [];
  const archTopY = 1.37;
  const archSpan = 0.94;
  const archRise = 0.68;
  const archSpringY = 0.56;
  for (let dir = 0; dir < 4; dir++) {
    const angle = (dir * Math.PI) / 2;
    // Follow the exact outer-plane offset of the pier faces at y ≈ 0.9..1.37.
    const zAtY = (y: number) => legCenter(y) + legHalfWidth(y) * 0.55;
    const archPt = (t: number, rOff = 0): Point => {
      const theta = Math.PI * (1 - t); // 0 -> left (-x), 1 -> right (+x)
      const x = Math.cos(theta) * (archSpan - rOff);
      const y = archSpringY + Math.sin(theta) * (archRise - rOff);
      const [rx, rz] = rotate([x, zAtY(y)], angle);
      return [rx, y, rz];
    };
    const steps = 28;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const p0 = archPt(t0, 0);
      const p1 = archPt(t1, 0);
      const q0 = archPt(t0, -0.085);
      const q1 = archPt(t1, -0.085);
      archMain.push(bar(p0, p1, 0.032, 0.048));
      archMain.push(bar(q0, q1, 0.024, 0.04));
      archWeb.push(bar(p0, q1, 0.013, 0.024));
      // Vertical spandrel struts tying the arch crown & haunches directly up into the 1st-floor girder (no floating gap!).
      if (i >= 2 && i <= steps - 2 && i % 2 === 0) {
        const theta = Math.PI * (1 - t0);
        const x = Math.cos(theta) * (archSpan + 0.075);
        const yBot = archSpringY + Math.sin(theta) * (archRise + 0.075);
        if (yBot < archTopY - 0.03) {
          const [topX, topZ] = rotate([x, zAtY(archTopY)], angle);
          archWeb.push(bar(q0, [topX, archTopY, topZ], 0.015, 0.026));
          // Diagonal spandrel bracing to neighbor top node.
          if (i < steps - 3) {
            const thetaNext = Math.PI * (1 - (i + 2) / steps);
            const xN = Math.cos(thetaNext) * (archSpan + 0.075);
            const [topXN, topZN] = rotate([xN, zAtY(archTopY)], angle);
            archWeb.push(bar(q0, [topXN, archTopY, topZN], 0.011, 0.018));
          }
        }
      }
    }
  }
  bunch(ctx, iron, archMain, 'facade', [0, 0.42, 0]);
  bunch(ctx, latticeIron, archWeb, 'facade', [0, 0.42, 0]);

  // 1st Platform (57.6m -> y = 1.40): Authentic open central courtyard square atrium + deep frieze girder + glazed pavilions.
  {
    const y1 = 1.38;
    const size1 = 1.72;
    const ringSlab = (outerW: number, innerW: number, yBot: number, thickness: number) => {
      const ho = outerW / 2;
      const hi = innerW / 2;
      return frameWithHole(
        [
          [-ho, -ho],
          [ho, -ho],
          [ho, ho],
          [-ho, ho],
        ],
        [
          [-hi, -hi],
          [hi, -hi],
          [hi, hi],
          [-hi, hi],
        ],
        thickness,
      )
        .rotateX(-Math.PI / 2)
        .translate(0, yBot, 0);
    };
    const struct1: THREE.BufferGeometry[] = [
      ringSlab(size1, size1 * 0.56, y1, 0.11),
      ringSlab(size1 * 1.055, size1 * 0.54, y1 + 0.11, 0.036),
      ringSlab(size1 * 0.88, size1 * 0.58, y1 - 0.04, 0.04),
    ];
    const frieze1: THREE.BufferGeometry[] = [];
    const glass1: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const bays = 16;
      for (let b = 0; b < bays; b++) {
        const x = ((b + 0.5 - bays / 2) * size1) / bays;
        // Under-deck cantilevered brackets & ornate girder frieze panels (72 French scientists' names).
        frieze1.push(box(0.018, 0.09, 0.045, x, y1 + 0.04, size1 * 0.51).rotateY(a));
        // Glazed restaurant/museum pavilion set back on the deck.
        if (b >= 2 && b < bays - 2) {
          glass1.push(box((size1 / bays) * 0.8, 0.095, 0.018, x, y1 + 0.195, size1 * 0.44).rotateY(a));
        }
        // Viewing parapet stanchions.
        frieze1.push(box(0.012, 0.065, 0.012, x, y1 + 0.175, size1 * 0.52).rotateY(a));
      }
      frieze1.push(box(size1 * 1.045, 0.016, 0.02, 0, y1 + 0.208, size1 * 0.52).rotateY(a));
      // Sloped glass pavilion roof cornice.
      struct1.push(box(size1 * 0.82, 0.024, 0.14, 0, y1 + 0.252, size1 * 0.41).rotateY(a));
    }
    bunch(ctx, iron, struct1, 'facade', [0, 0.56, 0]);
    bunch(ctx, latticeIron, frieze1, 'facade', [0, 0.56, 0]);
    bunch(ctx, windows, glass1, 'facade', [0, 0.56, 0], 'glazing');
  }

  // 2nd Platform (115.7m -> y = 2.82): Authentic DOUBLE-DECKED square observation terrace.
  {
    const y2 = 2.80;
    const size2 = 1.02;
    const struct2: THREE.BufferGeometry[] = [
      box(size2, 0.075, size2, 0, y2 + 0.038, 0),
      box(size2 * 1.05, 0.032, size2 * 1.05, 0, y2 + 0.09, 0),
      // Upper second deck
      box(size2 * 0.94, 0.055, size2 * 0.94, 0, y2 + 0.225, 0),
      box(size2 * 0.99, 0.026, size2 * 0.99, 0, y2 + 0.265, 0),
    ];
    const detail2: THREE.BufferGeometry[] = [];
    const glass2: THREE.BufferGeometry[] = [];
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const bays = 10;
      for (let b = 0; b < bays; b++) {
        const x = ((b + 0.5 - bays / 2) * size2) / bays;
        glass2.push(box((size2 / bays) * 0.78, 0.105, 0.018, x, y2 + 0.155, size2 * 0.45).rotateY(a));
        detail2.push(box(0.014, 0.06, 0.014, x, y2 + 0.135, size2 * 0.52).rotateY(a));
        detail2.push(box(0.012, 0.055, 0.012, x * 0.94, y2 + 0.305, size2 * 0.49).rotateY(a));
      }
      detail2.push(box(size2 * 1.04, 0.015, 0.018, 0, y2 + 0.165, size2 * 0.52).rotateY(a));
      detail2.push(box(size2 * 0.98, 0.015, 0.018, 0, y2 + 0.332, size2 * 0.49).rotateY(a));
    }
    bunch(ctx, iron, struct2, 'facade', [0, 1.05, 0]);
    bunch(ctx, latticeIron, detail2, 'facade', [0, 1.05, 0]);
    bunch(ctx, windows, glass2, 'facade', [0, 1.05, 0], 'glazing');
  }

  // Upper Tower Shaft (y = 3.06 to 6.66): Smooth concave tapering box-lattice with 4 sections + intermediate technical gallery.
  const totalUpperSegs = 32;
  const shaftRadius = (t: number) => 0.105 + 0.305 * Math.pow(1 - t, 1.72);
  for (let section = 0; section < 4; section++) {
    const frames: THREE.BufferGeometry[] = [];
    const diagonals: THREE.BufferGeometry[] = [];
    const getFrame = (i: number): Point[] => {
      const t = i / totalUpperSegs;
      const r = shaftRadius(t);
      return corners.map(([x, z]): Point => [x * r, 3.06 + 3.60 * t, z * r]);
    };
    for (let i = section * 8; i < (section + 1) * 8; i++) {
      const a = getFrame(i);
      const b = getFrame(i + 1);
      const chordW = 0.036 - i * 0.0005;
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        frames.push(bar(a[k], b[k], chordW));
        diagonals.push(bar(a[k], a[next], 0.018), bar(a[k], b[next], 0.013), bar(a[next], b[k], 0.012));
      }
      // Subtle intermediate service platform at 196m (i === 14).
      if (i === 14) {
        const r = shaftRadius(i / totalUpperSegs) * 2.25;
        frames.push(box(r, 0.04, r, 0, 3.06 + 3.6 * (i / totalUpperSegs), 0));
      }
    }
    const lift: Point = [0, 1.25 + section * 0.32, 0];
    bunch(ctx, iron, frames, 'structure', lift);
    bunch(ctx, latticeIron, diagonals, 'structure', lift);
  }

  // 3rd Floor Summit (276m -> y = 6.66) + Glass Lantern + Cupola + Radio Mast + Broadcast Antenna (330m -> y = 8.00).
  const summitIron: THREE.BufferGeometry[] = [
    // Lower cantilevered summit deck
    box(0.46, 0.06, 0.46, 0, 6.69, 0),
    box(0.50, 0.028, 0.50, 0, 6.735, 0),
    // Upper enclosed observation gallery floor & roof
    box(0.38, 0.045, 0.38, 0, 6.89, 0),
    box(0.42, 0.032, 0.42, 0, 7.05, 0),
    // Iconic rounded Eiffel cupola dome
    lathe(
      [
        [0.165, 0],
        [0.162, 0.055],
        [0.142, 0.115],
        [0.102, 0.162],
        [0.052, 0.195],
        [0.038, 0.215],
      ],
      0,
      7.06,
      0,
      24,
    ),
    // Circular telemetry & microwave dish decks on mast
    cylinder(0.105, 0.105, 0.022, 0, 7.28, 0, 18),
    cylinder(0.085, 0.085, 0.02, 0, 7.45, 0, 18),
    // Tapered broadcast antenna spire reaching y = 8.00 (330m)
    cylinder(0.042, 0.026, 0.24, 0, 7.26, 0, 12),
    cylinder(0.024, 0.015, 0.28, 0, 7.50, 0, 10),
    cylinder(0.013, 0.005, 0.22, 0, 7.78, 0, 8),
  ];
  // Summit railings & corner struts
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    summitIron.push(box(0.48, 0.015, 0.016, 0, 6.79, 0.24).rotateY(a));
    summitIron.push(box(0.40, 0.015, 0.016, 0, 6.95, 0.20).rotateY(a));
  }
  // Open lattice legs around the lower radio mast (7.25–7.50)
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    summitIron.push(
      bar([Math.cos(a) * 0.075, 7.25, Math.sin(a) * 0.075], [Math.cos(a) * 0.032, 7.52, Math.sin(a) * 0.032], 0.014),
    );
  }
  const summitGlass: THREE.BufferGeometry[] = [
    box(0.34, 0.14, 0.34, 0, 6.81, 0),
    box(0.32, 0.12, 0.32, 0, 6.98, 0),
  ];
  const beaconLamp: THREE.BufferGeometry[] = [
    cylinder(0.056, 0.056, 0.055, 0, 7.22, 0, 16),
    sphere(0.016, 0, 8.0, 0, 10, 8),
  ];
  bunch(ctx, darkIron, summitIron, 'crown', [0, 2.35, 0]);
  bunch(ctx, windows, summitGlass, 'crown', [0, 2.35, 0], 'glazing');
  bunch(ctx, beacon, beaconLamp, 'crown', [0, 2.35, 0], 'accent');
}

export function buildSydneyOperaHouse(ctx: ArchitectureBuilderContext) {
  const harborWater = stone(ctx, 0x1e3c50, 0.07, 0.04, 'water');
  const granite = stone(ctx, 0x9c8878, 0.84, 0.0, 'masonry');
  const warmGranite = stone(ctx, 0xbea892, 0.78, 0.0, 'masonry');
  const darkGranite = stone(ctx, 0x6f6054, 0.86, 0.0, 'masonry');
  // Iconic Utzon chevron ceramic tile palette (matte cream + glossy white Swedish tiles with clearcoat enamel).
  const ceramic = [0xf2efe6, 0xe5dfd0, 0xf7f5ee].map((color, idx) =>
    ctx.mat(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: idx === 1 ? 0.52 : 0.18,
        metalness: 0.0,
        clearcoat: idx === 1 ? 0.22 : 0.88,
        clearcoatRoughness: idx === 1 ? 0.42 : 0.11,
        side: THREE.DoubleSide,
      }),
      'glazedCeramic',
    ),
  );
  const concreteRib = stone(ctx, 0xd1c8b8, 0.76, 0.0, 'masonry');
  const glass = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshPhysicalMaterial({
        color: 0x4e3e33,
        roughness: 0.09,
        metalness: 0.12,
        clearcoat: 0.92,
        clearcoatRoughness: 0.06,
        side: THREE.DoubleSide,
      }),
      'architecturalGlass',
    ),
    0xf5a654,
    0.66,
    0,
  );
  const bronze = stone(ctx, 0x6e5742, 0.34, 0.84, 'bronze');

  // Subtle Bennelong Point harbour water collar + multi-tiered pink-granite podium.
  const waterRim: Plan[] = [
    [-4.35, -1.55],
    [-4.05, -2.55],
    [3.35, -2.55],
    [4.28, -1.9],
    [4.28, 1.92],
    [3.48, 2.52],
    [-4.35, 2.52],
  ];
  const plinth: Plan[] = [
    [-4.02, -1.22],
    [-3.72, -2.18],
    [3.04, -2.18],
    [3.94, -1.58],
    [3.94, 1.6],
    [3.16, 2.16],
    [-4.02, 2.16],
  ];
  bunch(ctx, harborWater, [footprint(waterRim, 0, 0.04)], 'foundation');
  bunch(
    ctx,
    granite,
    [
      footprint(plinth, 0.04, 0.18),
      box(6.0, 0.20, 4.10, 0.62, 0.31, 0),
      box(5.65, 0.22, 3.92, 0.58, 0.50, 0),
      box(5.52, 0.055, 3.96, 0.58, 0.635, 0),
    ],
    'foundation',
  );

  // Monumental South Forecourt Grand Stairs (rising up the West/South approach toward the halls).
  const stairs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const y = 0.22 + (i + 1) * 0.027;
    stairs.push(box(0.115, y - 0.22, 3.86, -3.52 + i * 0.114, (y + 0.22) / 2, 0.04));
  }
  // Broad granite sea-wall parapets & stepped Bennelong promenade ledges.
  for (const z of [-2.06, 2.06]) {
    stairs.push(box(6.1, 0.09, 0.13, 0.54, 0.27, z));
  }
  bunch(ctx, warmGranite, stairs, 'foundation');

  // Recessed Harbour Concourse Colonnade & warm glazed foyer bays under the podium edge.
  const concourseGlass: THREE.BufferGeometry[] = [];
  const concoursePiers: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let bay = 0; bay < 20; bay++) {
      const x = -2.15 + bay * 0.282;
      concourseGlass.push(box(0.25, 0.17, 0.024, x, 0.49, side * 1.94));
      concoursePiers.push(box(0.034, 0.23, 0.095, x - 0.14, 0.49, side * 1.96));
    }
  }
  bunch(ctx, glass, concourseGlass, 'foundation', [0, -0.32, 0], 'glazing');
  bunch(ctx, darkGranite, concoursePiers, 'foundation');

  // Authentic Spherical-Triangle Sail Vault Builder:
  // Every shell springs from narrow pointed concrete pedestals at podium level (y=0.65)
  // and flares upward & outward as two joined spherical triangles meeting along a crisp keel ridge,
  // with a sweeping concave hanging glass window wall beneath the open mouth.
  const buildShell = (cfg: {
    x: number;
    z: number;
    yaw: number;
    rise: number;
    length: number;
    halfSpan: number;
    sign: number; // +1 opens toward +X (harbor), -1 opens toward -X (forecourt)
    stage: number;
    hasGlass?: boolean;
  }) => {
    const { x: cx, z: cz, yaw, rise, length, halfSpan, sign, stage, hasGlass = true } = cfg;
    const base = 0.65;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const toWorld = (lx: number, ly: number, lz: number): Point => {
      const sx = lx * sign;
      const sz = lz * sign;
      return [cx + sx * cosY - sz * sinY, ly, cz + sx * sinY + sz * cosY];
    };

    // Parametric pointed spherical sail:
    // u ∈ [0, 1]: 0 = pointed rear pedestal base, 1 = wide soaring front arch mouth
    // v ∈ [0, 1]: 0 = right pedestal base, 0.5 = sharp curved upper keel ridge, 1 = left pedestal base
    const shellPoint = (u: number, v: number): Point => {
      const s = 2 * v - 1; // -1 .. 1
      const a = Math.abs(s); // 0 at ridge, 1 at base skirt

      // Ridge rises steeply from rear pedestal (u=0) to soaring prow apex (u=1).
      const ridgeY = base + rise * Math.pow(u, 0.72);
      // Side base skirt stays anchored on podium pedestals near u=0..0.38, curving smoothly to front corner.
      const skirtY = base + rise * 0.04 * Math.pow(u, 1.8);
      // Spherical arch cross-section from pointed ridge (a=0) down to side pedestal (a=1).
      const archCurve = Math.cos(a * Math.PI * 0.5);
      const y = THREE.MathUtils.lerp(skirtY, ridgeY, Math.pow(archCurve, 0.86));

      // Lateral half-width narrows cleanly to a point at the rear pedestal (u=0), swells spherically, and opens wide at u=1.
      const longitudinalEnvelope = Math.sin(u * Math.PI * 0.62) / Math.sin(Math.PI * 0.62);
      const pinchAtBase = 0.18 + 0.82 * Math.pow(u, 0.65);
      const widthAtU = halfSpan * (0.14 + 0.86 * longitudinalEnvelope * pinchAtBase);
      // Spherical bulge outward along flanks, pinching cleanly to sharp ridge at a=0.
      const lateralProfile = Math.sin(a * Math.PI * 0.52) / Math.sin(Math.PI * 0.52);
      const z = Math.sign(s) * widthAtU * Math.pow(lateralProfile, 0.92);

      // Longitudinal sweep: rear pedestal starts at x = -length, ridge leans dramatically forward past the mouth!
      const leanForward = rise * 0.34 * Math.pow(u, 1.15) * Math.pow(archCurve, 0.95);
      const x = -length * (1 - u) + leanForward;

      return toWorld(x, y, z);
    };

    const move: Point = [sign * (0.16 + stage * 0.05), 0.85 + stage * 0.32, cz * 0.24];

    // Chevron-banded ceramic tile surface (3 alternating matte/glossy cream-white tones).
    const bands = 14;
    for (let tone = 0; tone < 3; tone++) {
      const geos: THREE.BufferGeometry[] = [];
      for (let i = tone; i < bands; i += 3) {
        const u0 = (i + 0.012) / bands;
        const u1 = (i + 0.988) / bands;
        geos.push(gridSurface(3, 28, (u, v) => shellPoint(THREE.MathUtils.lerp(u0, u1, u), v)));
      }
      bunch(ctx, ceramic[tone], geos, 'crown', move);
    }

    // Concrete structural ribs: radiating fan ribs cleanly recessed inside the shell + crisp keel ridge + bold front arch lip.
    const ribGeos: THREE.BufferGeometry[] = [];
    const insetPt = (u: number, v: number): Point => {
      const p = shellPoint(u, v);
      // Pull underside ribs cleanly inward toward the shell interior centerline so they never poke through the outer ceramic tiles!
      const pullZ = THREE.MathUtils.lerp(p[2], cz, 0.11);
      const pullX = p[0] - sign * 0.025 * cosY;
      return [pullX, Math.max(base + 0.01, p[1] - 0.036), pullZ];
    };
    for (let rib = 1; rib < 10; rib++) {
      const v = rib / 10;
      for (let step = 1; step < 10; step++) {
        ribGeos.push(bar(insetPt(step / 10, v), insetPt((step + 1) / 10, v), 0.016, 0.022));
      }
    }
    // Sharp ridge keel & perimeter edges
    for (const v of [0, 0.5, 1]) {
      for (let i = 0; i < 20; i++) {
        ribGeos.push(bar(shellPoint(i / 20, v), shellPoint((i + 1) / 20, v), v === 0.5 ? 0.026 : 0.032));
      }
    }
    // Thick molded front arch rim
    for (let i = 0; i < 24; i++) {
      ribGeos.push(bar(shellPoint(1, i / 24), shellPoint(1, (i + 1) / 24), 0.038, 0.044));
    }
    // Anchored concrete pedestal feet at both lower corners so shells never float.
    const footL = shellPoint(0.25, 0);
    const footR = shellPoint(0.25, 1);
    const footBack = shellPoint(0.02, 0.5);
    ribGeos.push(
      box(0.16, 0.16, 0.16, footL[0], base + 0.04, footL[2]),
      box(0.16, 0.16, 0.16, footR[0], base + 0.04, footR[2]),
      box(0.18, 0.18, 0.18, footBack[0], base + 0.05, footBack[2]),
    );
    bunch(ctx, concreteRib, ribGeos, 'crown', move);

    // Concave flared hanging bronze-mullioned glass window wall beneath the open shell mouth.
    if (hasGlass) {
      const glassPoint = (u: number, v: number): Point => {
        const lip = shellPoint(1, 1 - v);
        const s = 2 * (1 - v) - 1;
        // Base of glass wall sits slightly inset and sweeps out in a graceful concave flare at the bottom.
        const flareOut = (1 - u) * (1 - u) * 0.24 * Math.cos(Math.abs(s) * Math.PI * 0.5);
        const baseLocalX = -0.14 + flareOut;
        const baseLocalZ = s * halfSpan * 0.88;
        const baseWorld = toWorld(baseLocalX, base, baseLocalZ);
        // Smooth concave transition from podium to upper shell arch lip
        const k = Math.pow(u, 0.88);
        return [
          THREE.MathUtils.lerp(baseWorld[0], lip[0], k),
          THREE.MathUtils.lerp(base, lip[1], u),
          THREE.MathUtils.lerp(baseWorld[2], lip[2], k),
        ];
      };
      const glassSurface = gridSurface(8, 36, glassPoint);
      const facadeMove: Point = [sign * 0.42, 0.34 + 0.14 * stage, cz * 0.16];
      bunch(ctx, glass, [glassSurface], 'facade', facadeMove, 'glazing');

      const mullions: THREE.BufferGeometry[] = [];
      // Fanning bronze mullions converging gracefully toward the pointed apex
      const ribCount = 12;
      for (let i = 1; i < ribCount; i++) {
        const v = i / ribCount;
        for (let seg = 0; seg < 6; seg++) {
          mullions.push(bar(glassPoint(seg / 6, v), glassPoint((seg + 1) / 6, v), 0.017, 0.022));
        }
      }
      // Horizontal curved transoms across the hanging glass cone
      const rows = Math.max(3, Math.round(rise / 0.28));
      for (let r = 1; r < rows; r++) {
        const u = r / rows;
        for (let seg = 0; seg < 16; seg++) {
          mullions.push(bar(glassPoint(u, seg / 16), glassPoint(u, (seg + 1) / 16), 0.012, 0.016));
        }
      }
      bunch(ctx, bronze, mullions, 'facade', facadeMove);
    }
  };

  // 1. Concert Hall (West / z < 0, largest cluster, 67m peak): 3 ascending harbor-facing shells + 1 tall back-to-back South entrance shell + side vaults.
  buildShell({ x: 2.02, z: -0.94, yaw: 0.02, rise: 2.16, length: 1.52, halfSpan: 0.92, sign: 1, stage: 3 });
  buildShell({ x: 1.06, z: -0.94, yaw: 0.02, rise: 1.66, length: 1.24, halfSpan: 0.80, sign: 1, stage: 2 });
  buildShell({ x: 0.18, z: -0.94, yaw: 0.02, rise: 1.20, length: 0.96, halfSpan: 0.68, sign: 1, stage: 1 });
  buildShell({ x: -0.78, z: -0.94, yaw: 0.02, rise: 1.38, length: 1.08, halfSpan: 0.82, sign: -1, stage: 1 });
  // Flanking lower side-vault shells tucked along the Concert Hall waist
  buildShell({ x: 0.88, z: -1.56, yaw: -0.18, rise: 0.82, length: 0.72, halfSpan: 0.42, sign: 1, stage: 0, hasGlass: false });

  // 2. Joan Sutherland Theatre / Opera Theatre (East / z > 0, subtly fanned ~5.5°, 55m peak): 3 ascending + 1 back-to-back + side vault.
  buildShell({ x: 1.62, z: 0.88, yaw: -0.095, rise: 1.76, length: 1.32, halfSpan: 0.80, sign: 1, stage: 3 });
  buildShell({ x: 0.74, z: 0.95, yaw: -0.095, rise: 1.34, length: 1.06, halfSpan: 0.70, sign: 1, stage: 2 });
  buildShell({ x: -0.12, z: 1.02, yaw: -0.095, rise: 0.96, length: 0.84, halfSpan: 0.59, sign: 1, stage: 1 });
  buildShell({ x: -0.96, z: 1.08, yaw: -0.095, rise: 1.08, length: 0.92, halfSpan: 0.69, sign: -1, stage: 1 });
  buildShell({ x: 0.56, z: 1.56, yaw: 0.12, rise: 0.68, length: 0.64, halfSpan: 0.36, sign: 1, stage: 0, hasGlass: false });

  // 3. Bennelong Restaurant (Southwest foreground twin paired shells on the forecourt side).
  buildShell({ x: -1.86, z: 0.42, yaw: -0.06, rise: 0.76, length: 0.68, halfSpan: 0.48, sign: -1, stage: 0 });
  buildShell({ x: -2.28, z: 0.46, yaw: -0.06, rise: 0.52, length: 0.50, halfSpan: 0.36, sign: -1, stage: 0, hasGlass: false });
}

export function buildBurjKhalifa(ctx: ArchitectureBuilderContext) {
  const steel = stone(ctx, 0xd4dde2, 0.24, 0.90, 'brushedMetal');
  const brightSteel = stone(ctx, 0xe6eff2, 0.18, 0.95, 'brushedMetal');
  const mechLouvers = stone(ctx, 0x4c5d69, 0.52, 0.68, 'wroughtIron');
  const glass = [0x63869c, 0x7a9eb2, 0x506e82].map((color) =>
    ctx.registerNightGlow(stone(ctx, color, 0.08, 0.14, 'architecturalGlass'), 0xf6c484, 0.28, 0),
  );
  const paving = stone(ctx, 0xb8b0a2, 0.86, 0.0, 'masonry');
  const poolWater = stone(ctx, 0x224b63, 0.06, 0.04, 'water');

  // Terraced Dubai Fountain lakeside plaza & circular podium at y=0.
  bunch(
    ctx,
    paving,
    [
      cylinder(1.52, 1.48, 0.045, 0, 0, 0, 54),
      cylinder(1.16, 1.12, 0.055, 0, 0.045, 0, 48),
    ],
    'foundation',
  );
  bunch(ctx, poolWater, [cylinder(1.42, 1.42, 0.015, 0, 0.042, 0, 48)], 'foundation', [0, 0, 0], 'glazing');

  // Authentic Hymenocallis Y-shaped clustered organ-pipe plan:
  // Each of the 3 wings (at 120°) is composed of a central rounded nose + 2 flanking stepped lobes.
  // Occupied setbacks rise from y=0.09 to y=5.96 (596m = floor 160), leaving a dramatic 232m
  // telescoping silver spire rising from y=5.96 to y=8.28 (~28% of total height, true to 828m!).
  const wingAngles = [0.35, 0.35 + TAU / 3, 0.35 + (TAU * 2) / 3];

  // Each tier: [yStart, yEnd, wing0Len, wing1Len, wing2Len, isMechanicalBand]
  // Spiraling clockwise setbacks across 24 distinct architectural tiers.
  const tiers: Array<[number, number, number, number, number, boolean]> = [
    [0.09, 0.36, 1.02, 1.02, 1.02, false],
    [0.36, 0.64, 0.91, 1.00, 1.00, false],
    [0.64, 0.92, 0.91, 0.89, 1.00, false],
    [0.92, 1.18, 0.91, 0.89, 0.87, true],  // Mech floor 17
    [1.18, 1.48, 0.78, 0.89, 0.87, false],
    [1.48, 1.78, 0.78, 0.76, 0.87, false],
    [1.78, 2.08, 0.78, 0.76, 0.74, false],
    [2.08, 2.34, 0.66, 0.76, 0.74, true],  // Mech floor 40
    [2.34, 2.66, 0.66, 0.64, 0.74, false],
    [2.66, 2.98, 0.66, 0.64, 0.62, false],
    [2.98, 3.28, 0.54, 0.64, 0.62, false],
    [3.28, 3.56, 0.54, 0.52, 0.62, false],
    [3.56, 3.80, 0.54, 0.52, 0.50, true],  // Mech floor 73
    [3.80, 4.10, 0.43, 0.52, 0.50, false],
    [4.10, 4.38, 0.43, 0.41, 0.50, false],
    [4.38, 4.64, 0.43, 0.41, 0.39, false],
    [4.64, 4.86, 0.33, 0.41, 0.39, true],  // Mech floor 109
    [4.86, 5.10, 0.33, 0.31, 0.39, false],
    [5.10, 5.34, 0.33, 0.31, 0.29, false],
    [5.34, 5.56, 0.24, 0.31, 0.29, false],
    [5.56, 5.76, 0.24, 0.22, 0.29, true],  // Mech floor 136
    [5.76, 5.96, 0.19, 0.18, 0.20, false], // Floor 154–160 crown base
  ];

  for (let i = 0; i < tiers.length; i++) {
    const [y0, y1, l0, l1, l2, isMech] = tiers[i];
    const h = y1 - y0;
    const lengths = [l0, l1, l2];
    const progress = y0 / 5.96;
    const coreR = THREE.MathUtils.lerp(0.24, 0.088, Math.pow(progress, 0.85));
    const lift: Point = [0, 0.26 + i * 0.095, 0];

    const concrete: THREE.BufferGeometry[] = [
      cylinder(coreR, coreR * 0.97, h, 0, y0, 0, 18),
    ];
    const fins: THREE.BufferGeometry[] = [];
    const panes: THREE.BufferGeometry[][] = [[], [], []];

    for (let wing = 0; wing < 3; wing++) {
      const length = lengths[wing];
      const angle = wingAngles[wing];
      const noseW = Math.max(0.052, coreR * 0.62);

      // Primary central rounded nose lobe
      const buildLobe = (lobeLen: number, lobeHalfW: number, lateralOff: number, lobeH: number) => {
        const nr = lobeHalfW;
        const nosePts: Plan[] = Array.from({ length: 9 }, (_, j) => {
          const a = -Math.PI / 2 + (j * Math.PI) / 8;
          return [Math.max(nr, lobeLen) - nr + nr * Math.cos(a), lateralOff + nr * Math.sin(a)];
        });
        const plan: Plan[] = [
          [0, lateralOff - nr],
          ...nosePts,
          [0, lateralOff + nr],
        ];
        concrete.push(
          footprint(
            plan.map((p) => rotate(p, angle)),
            y0,
            lobeH,
          ),
        );
        // Curtain-wall glass & gleaming vertical stainless-steel tubular fins around the lobe perimeter.
        for (let f = 0; f < plan.length - 1; f++) {
          const [x1, z1] = plan[f];
          const [x2, z2] = plan[f + 1];
          const dx = x2 - x1;
          const dz = z2 - z1;
          const len = Math.hypot(dx, dz);
          if (len < 0.008) continue;
          const segs = Math.max(1, Math.round(len / 0.052));
          const tilt = Math.atan2(-dz, dx);
          const placeFace = (w: number, hh: number, d: number, t: number, yy: number, out: number) =>
            box(w, hh, d, 0, 0, 0)
              .rotateY(tilt)
              .translate(x1 + dx * t + (dz / len) * out, yy, z1 + dz * t - (dx / len) * out)
              .rotateY(angle);
          for (let c = 0; c < segs; c++) {
            const matIdx = Math.floor(variation(i * 83 + wing * 31 + f * 17 + c) * 3);
            panes[matIdx].push(placeFace((len / segs) * 0.86, lobeH - 0.012, 0.007, (c + 0.5) / segs, y0 + lobeH / 2, 0.004));
            // Signature gleaming vertical tubular steel mullion fins
            fins.push(placeFace(0.006, lobeH, 0.014, c / segs, y0 + lobeH / 2, 0.009));
          }
          // Floor slab horizontal silver spandrel bands + setback terrace coping
          const floorRows = Math.max(2, Math.round(lobeH / 0.055));
          for (let r = 0; r <= floorRows; r++) {
            fins.push(
              placeFace(
                len + 0.008,
                r === floorRows ? 0.013 : 0.005,
                0.013,
                0.5,
                y0 + (r * lobeH) / floorRows,
                0.009,
              ),
            );
          }
        }
      };

      buildLobe(length, noseW, 0, h);
      // Clustered side-flank "organ pipe" lobes on lower & mid tiers (gives Burj Khalifa its true broad sculptural massing!).
      if (length > 0.34) {
        const flankLen = length * 0.72;
        const flankW = noseW * 0.74;
        for (const side of [-1, 1]) {
          buildLobe(flankLen, flankW, side * noseW * 0.92, h);
        }
      }
      // Rounded terrace cap bead at the top of each setback
      const capPt = rotate([length - noseW * 0.45, 0], angle);
      fins.push(cylinder(noseW * 0.95, noseW * 0.95, 0.014, capPt[0], y1 - 0.007, capPt[1], 14));
    }

    bunch(ctx, isMech ? mechLouvers : steel, concrete, 'structure', lift);
    bunch(ctx, brightSteel, fins, 'facade', lift);
    if (!isMech) {
      for (const [j, batch] of panes.entries()) {
        bunch(ctx, glass[j], batch, 'facade', lift, 'glazing');
      }
    }
  }

  // Iconic 232m Telescoping Stainless-Steel Spire (y = 5.96 to 8.28 = 28% of total height!).
  const spireParts: THREE.BufferGeometry[] = [
    // Transition hexagonal/circular crown tiers (596m – 650m)
    cylinder(0.148, 0.132, 0.28, 0, 5.95, 0, 18),
    cylinder(0.118, 0.104, 0.32, 0, 6.23, 0, 18),
    cylinder(0.092, 0.078, 0.34, 0, 6.55, 0, 16),
    // Slender telescoping upper steel spire (689m – 828m)
    cylinder(0.068, 0.056, 0.36, 0, 6.89, 0, 16),
    cylinder(0.048, 0.036, 0.36, 0, 7.25, 0, 14),
    cylinder(0.030, 0.020, 0.34, 0, 7.61, 0, 12),
    cylinder(0.016, 0.008, 0.24, 0, 7.95, 0, 10),
    cylinder(0.007, 0.003, 0.10, 0, 8.18, 0, 8),
  ];
  // Vertical ribbed fins wrapping the lower spire transition (5.95–6.90)
  for (let k = 0; k < 12; k++) {
    const a = (k * TAU) / 12;
    spireParts.push(
      bar([Math.cos(a) * 0.14, 5.96, Math.sin(a) * 0.14], [Math.cos(a) * 0.075, 6.89, Math.sin(a) * 0.075], 0.011),
    );
  }
  const aviationBeacon = ctx.registerNightGlow(stone(ctx, 0xffe8c2, 0.2, 0.3), 0xff4d3d, 1.4, 0.15);
  bunch(ctx, brightSteel, spireParts, 'crown', [0, 2.55, 0]);
  bunch(ctx, aviationBeacon, [sphere(0.015, 0, 8.28, 0, 10, 8)], 'crown', [0, 2.55, 0], 'accent');
}

function notchedShaftPlan(w: number, d: number, notchW: number, notchD: number): Plan[] {
  const hw = w / 2;
  const hd = d / 2;
  return [
    [-(hw - notchW), -hd],
    [hw - notchW, -hd],
    [hw - notchW, -(hd - notchD)],
    [hw, -(hd - notchD)],
    [hw, hd - notchD],
    [hw - notchW, hd - notchD],
    [hw - notchW, hd],
    [-(hw - notchW), hd],
    [-(hw - notchW), hd - notchD],
    [-hw, hd - notchD],
    [-hw, -(hd - notchD)],
    [-(hw - notchW), -(hd - notchD)],
  ];
}

export function buildEmpireState(ctx: ArchitectureBuilderContext) {
  const limestone = stone(ctx, 0xc3b7a6, 0.76, 0.0, 'masonry');
  const brightLimestone = stone(ctx, 0xd4c9b8, 0.70, 0.0, 'masonry');
  const stainless = stone(ctx, 0xcfd8dd, 0.22, 0.92, 'brushedMetal');
  const darkSpandrel = stone(ctx, 0x474e52, 0.38, 0.72, 'wroughtIron');
  const glass = [0x354049, 0x46545d, 0x5b6870].map((color) =>
    ctx.registerNightGlow(stone(ctx, color, 0.10, 0.12, 'architecturalGlass'), 0xf6c27e, 0.56, 0),
  );
  const mastGlow = ctx.registerNightGlow(stone(ctx, 0x738596, 0.12, 0.14, 'architecturalGlass'), 0xf5d69b, 0.92, 0.05);

  // Manhattan granite sidewalk curb plinth (2.15 : 1 authentic 33rd-34th St × 5th Ave footprint).
  bunch(ctx, darkSpandrel, [box(2.58, 0.05, 1.32, 0, 0.025, 0)], 'foundation');

  const addBoxTier = (
    y: number,
    h: number,
    w: number,
    d: number,
    frontBays: number,
    sideBays: number,
    liftY: number,
    isBase = false,
  ) => {
    const move: Point = [0, liftY, 0];
    const body = [box(w, h, d, 0, y + h / 2, 0)];
    const piers: THREE.BufferGeometry[] = [];
    const metalStrips: THREE.BufferGeometry[] = [];
    const windows: THREE.BufferGeometry[][] = [[], [], []];

    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const [span, depth] = side % 2 === 0 ? [w, d] : [d, w];
      const count = side % 2 === 0 ? frontBays : sideBays;
      const bay = span / count;
      const rows = Math.max(2, Math.round(h / 0.068));
      const floorH = h / rows;
      const orient = (g: THREE.BufferGeometry) => g.rotateY(a);

      for (let c = 0; c <= count; c++) {
        const x = -span / 2 + c * bay;
        const corner = c === 0 || c === count;
        const strong = corner || c % 2 === 0;
        piers.push(orient(box(bay * (corner ? 0.36 : strong ? 0.24 : 0.14), h, strong ? 0.026 : 0.015, x, y + h / 2, depth / 2 + 0.004)));
        if (c < count) {
          // Signature vertical gleaming stainless-steel mullion strips framing each window column!
          for (const m of [-0.34, 0.34]) {
            metalStrips.push(orient(box(0.009, h - 0.02, 0.014, x + bay * (0.5 + m), y + h / 2, depth / 2 + 0.008)));
          }
          for (let r = 0; r < rows; r++) {
            const gIdx = Math.floor(variation(Math.round(y * 37) + side * 71 + c * 19 + r * 11) * 3);
            windows[gIdx].push(
              orient(box(bay * 0.56, floorH * 0.62, 0.009, x + bay * 0.5, y + (r + 0.52) * floorH, depth / 2 + 0.005)),
            );
          }
        }
      }
      // Art Deco limestone parapet cornice
      piers.push(orient(box(span + 0.018, 0.036, 0.036, 0, y + h - 0.01, depth / 2 + 0.008)));
      piers.push(orient(box(span + 0.01, 0.048, 0.024, 0, y + h + 0.024, depth / 2 - 0.008)));
    }

    // Grand 3-story fluted Fifth Avenue entrance on the base podium (both +Z and +X sides readable).
    if (isBase) {
      for (const a of [0, Math.PI / 2]) {
        const faceZ = a === 0 ? d / 2 : w / 2;
        piers.push(box(0.46, 0.34, 0.045, 0, y + 0.17, faceZ + 0.018).rotateY(a));
        for (const x of [-0.15, 0, 0.15]) {
          windows[0].push(box(0.095, 0.25, 0.018, x, y + 0.145, faceZ + 0.038).rotateY(a));
          metalStrips.push(box(0.11, 0.026, 0.045, x, y + 0.295, faceZ + 0.042).rotateY(a));
        }
        metalStrips.push(box(0.48, 0.022, 0.08, 0, y + 0.09, faceZ + 0.055).rotateY(a));
      }
    }

    bunch(ctx, limestone, body, 'structure', move);
    bunch(ctx, brightLimestone, piers, 'facade', move);
    bunch(ctx, stainless, metalStrips, 'facade', move);
    for (const [j, batch] of windows.entries()) bunch(ctx, glass[j], batch, 'facade', move, 'glazing');
  };

  // 1. 5-story Manhattan street-wall podium (floors 1–5)
  addBoxTier(0.05, 0.46, 2.44, 1.16, 16, 8, 0.16, true);

  // 2. Flanking lower wings (floors 6–24) with authentic recessed light-courts on the wide North/South faces!
  addBoxTier(0.51, 1.12, 1.96, 1.06, 12, 7, 0.38);
  // Twin lower east/west pavilion wings projecting slightly to create the classic H-like stepped base profile
  for (const sx of [-1, 1]) {
    const wingMove: Point = [sx * 0.16, 0.46, 0];
    bunch(ctx, limestone, [box(0.42, 1.04, 0.88, sx * 0.98, 0.51 + 0.52, 0)], 'structure', wingMove);
    bunch(ctx, brightLimestone, [box(0.44, 0.04, 0.90, sx * 0.98, 1.56, 0)], 'facade', wingMove);
  }

  // 3. Mid-shoulder transition setbacks (floors 25–30)
  addBoxTier(1.63, 0.46, 1.62, 0.98, 10, 6, 0.68);

  // 4. Iconic Sheer Central Shaft (floors 30–72, y = 2.09..5.05) with NOTCHED RECESSED CORNERS!
  {
    const y0 = 2.09;
    const h = 2.96;
    const w = 1.32;
    const d = 0.88;
    const nw = 0.15;
    const nd = 0.12;
    const move: Point = [0, 1.05, 0];
    const shaftPlan = notchedShaftPlan(w, d, nw, nd);
    const core = [footprint(shaftPlan, y0, h)];
    const piers: THREE.BufferGeometry[] = [];
    const strips: THREE.BufferGeometry[] = [];
    const windows: THREE.BufferGeometry[][] = [[], [], []];

    const addFacadePanel = (span: number, zFace: number, rotY: number, bays: number) => {
      const bay = span / bays;
      const rows = Math.round(h / 0.068);
      const fh = h / rows;
      const orient = (g: THREE.BufferGeometry) => g.rotateY(rotY);
      for (let c = 0; c <= bays; c++) {
        const x = -span / 2 + c * bay;
        const strong = c === 0 || c === bays || c % 2 === 0;
        piers.push(orient(box(bay * (strong ? 0.26 : 0.15), h, strong ? 0.028 : 0.016, x, y0 + h / 2, zFace + 0.006)));
        if (c < bays) {
          for (const m of [-0.35, 0.35]) {
            strips.push(orient(box(0.009, h, 0.015, x + bay * (0.5 + m), y0 + h / 2, zFace + 0.01)));
          }
          for (let r = 0; r < rows; r++) {
            const gi = Math.floor(variation(Math.round(rotY * 50) + c * 23 + r * 17) * 3);
            windows[gi].push(
              orient(box(bay * 0.56, fh * 0.62, 0.009, x + bay * 0.5, y0 + (r + 0.5) * fh, zFace + 0.006)),
            );
          }
        }
      }
      // Parapet crown
      piers.push(orient(box(span + 0.02, 0.04, 0.032, 0, y0 + h + 0.015, zFace + 0.006)));
    };

    // Main projecting North/South & East/West facade planes
    addFacadePanel(w - 2 * nw, d / 2, 0, 8);
    addFacadePanel(w - 2 * nw, d / 2, Math.PI, 8);
    addFacadePanel(d - 2 * nd, w / 2, Math.PI / 2, 5);
    addFacadePanel(d - 2 * nd, w / 2, -Math.PI / 2, 5);

    // Fluted Art Deco stainless-steel vertical accent fins inside the 4 corner notches
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        strips.push(box(0.035, h + 0.06, 0.035, sx * (w / 2 - nw * 0.45), y0 + h / 2, sz * (d / 2 - nd * 0.45)));
      }
    }

    bunch(ctx, limestone, core, 'structure', move);
    bunch(ctx, brightLimestone, piers, 'facade', move);
    bunch(ctx, stainless, strips, 'facade', move);
    for (const [j, batch] of windows.entries()) bunch(ctx, glass[j], batch, 'facade', move, 'glazing');
  }

  // 5. Art Deco Upper Crown Setbacks (floors 72–86, y = 5.05..5.95)
  addBoxTier(5.05, 0.34, 1.14, 0.78, 8, 5, 1.48);
  addBoxTier(5.39, 0.28, 0.96, 0.66, 6, 4, 1.72);
  addBoxTier(5.67, 0.28, 0.78, 0.54, 6, 4, 1.94);

  // 86th-Floor Open-Air Observatory Parapet Railing (y = 5.95)
  const obsFence: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const span = side % 2 === 0 ? 0.94 : 0.64;
    const face = side % 2 === 0 ? 0.32 : 0.47;
    for (let p = 0; p <= 10; p++) {
      obsFence.push(box(0.011, 0.085, 0.011, span * (p / 10 - 0.5), 5.995, face).rotateY(a));
    }
    obsFence.push(box(span, 0.014, 0.016, 0, 6.04, face).rotateY(a));
  }
  bunch(ctx, stainless, obsFence, 'facade', [0, 1.94, 0]);

  // 6. Monumental Silver Mooring Mast (floors 87–102, y = 5.95..7.22) + Broadcast Spire (y = 7.22..8.22)!
  // In reality the mast + spire is 125m tall (~28% of the 443.2m total height!).
  const mastMetal: THREE.BufferGeometry[] = [
    // 86th-floor penthouse collar
    box(0.56, 0.16, 0.42, 0, 6.03, 0),
    // Tapered aluminum-clad mooring drum (16 stories tall!)
    cylinder(0.24, 0.195, 0.92, 0, 6.11, 0, 16),
    // Stepped Art Deco aluminum crown rings
    cylinder(0.225, 0.225, 0.036, 0, 6.46, 0, 20),
    cylinder(0.21, 0.21, 0.036, 0, 6.76, 0, 20),
    // 102nd-floor circular observatory gallery & domed cap (y = 7.03..7.28)
    cylinder(0.185, 0.185, 0.04, 0, 7.03, 0, 24),
    lathe(
      [
        [0.175, 0],
        [0.168, 0.06],
        [0.135, 0.125],
        [0.085, 0.175],
        [0.052, 0.21],
      ],
      0,
      7.10,
      0,
      24,
    ),
    // Iconic stepped TV broadcast antenna mast (y = 7.31..8.22)
    cylinder(0.054, 0.044, 0.26, 0, 7.30, 0, 14),
    cylinder(0.066, 0.066, 0.022, 0, 7.55, 0, 16),
    cylinder(0.036, 0.024, 0.28, 0, 7.56, 0, 12),
    cylinder(0.046, 0.046, 0.018, 0, 7.83, 0, 14),
    cylinder(0.018, 0.008, 0.28, 0, 7.84, 0, 10),
    cylinder(0.007, 0.003, 0.11, 0, 8.11, 0, 8),
  ];
  const mastWindows: THREE.BufferGeometry[] = [
    // 102nd-floor continuous glass observatory ring
    cylinder(0.168, 0.168, 0.075, 0, 7.06, 0, 24),
  ];
  // 8 iconic Art Deco winged aluminum buttress fins + illuminated vertical glass slots up the mooring mast
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    const isCard = i % 2 === 0;
    const rBot = isCard ? 0.295 : 0.265;
    const rTop = isCard ? 0.21 : 0.195;
    mastMetal.push(
      bar([Math.cos(a) * rBot, 6.11, Math.sin(a) * rBot], [Math.cos(a) * rTop, 7.03, Math.sin(a) * rTop], 0.032, 0.055),
    );
    // Glowing vertical glass slot between fins
    const aMid = a + TAU / 16;
    mastWindows.push(
      bar(
        [Math.cos(aMid) * 0.232, 6.16, Math.sin(aMid) * 0.232],
        [Math.cos(aMid) * 0.19, 6.98, Math.sin(aMid) * 0.19],
        0.044,
        0.018,
      ),
    );
  }
  const beacon = ctx.registerNightGlow(stone(ctx, 0xfff0d4, 0.2, 0.3), 0xff5a45, 1.3, 0.12);
  bunch(ctx, stainless, mastMetal, 'crown', [0, 2.62, 0]);
  bunch(ctx, mastGlow, mastWindows, 'crown', [0, 2.62, 0], 'glazing');
  bunch(ctx, beacon, [sphere(0.015, 0, 8.22, 0, 10, 8)], 'crown', [0, 2.62, 0], 'accent');
}
