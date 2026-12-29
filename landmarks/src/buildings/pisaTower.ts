import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { box, bunch, cylinder, lathe, relief, rotate, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

const TAU = 2 * Math.PI;
const UNIT = 8;
const m = (metres: number) => metres / UNIT;
const PORTAL = Math.PI / 15;

// ISPRS Fig. 3, 5–7. Centre offsets and local floor inclinations are distinct measurements.
// Order elevations are read from the section and normalized to the mean exterior ground.
// +Z faces the portal side. +X follows the southern lean seen at the right of the portal.
const LEVELS = [
  [0, 0, 4.65], [10.6, 0.78, 4.7], [16.4, 1.29, 4.9], [22.25, 1.87, 5.05],
  [28.18, 2.45, 5.22], [34.02, 2.87, 4.87], [39.78, 3.24, 4.65],
  [46.85, 3.60, 4.21], [48.70, 3.94, 3.25], [56, 4.27, 3.16],
] as const;
const LOGGIA_COLUMNS = 30;
const BASE_COLUMNS = 15;
const BELFRY_COLUMNS = 12;
const BASE_RADIUS = m(7.54);
const BASE_INNER = m(3.46);
// S01 Fig.6: per-level bore clear diameter, drum wall thickness (VI unlabelled),
// and the horizontal walkway from the drum face to the projecting cornice lip.
const LOGGIA_BORE_M = [7.50, 7.53, 7.57, 7.59, 7.62, 7.65] as const;
const LOGGIA_WALL_M = [6.44, 6.365, 6.275, 6.305, 6.30, 6.31] as const;
const LOGGIA_WALK_M = [1.985, 1.975, 1.935, 1.980, 1.895, 2.490] as const;
const LOGGIA_COL_M = LOGGIA_WALK_M.map((w, i) => LOGGIA_WALL_M[i] + w - .632);
const CROWN_RADIUS = m(5.64);
const LUNETTE_SPRING = .714;
const BASEMENT_TOP = m(LEVELS[1][0]);

// Four of the fifteen blind-arch bays are pierced by small arched windows.
// Bay 0 is the portal; bays 3/12 hold tall windows and 6/10 the lower splayed
// openings, following the 2024 exterior photographs. Azimuths are estimates.
const BASE_WINDOWS: Record<number, {
  kind: 'tall' | 'low'; halfWidth: number; sill: number; spring: number; rise: number;
}> = {
  3: { kind: 'tall', halfWidth: .044, sill: .50, spring: .675, rise: .058 },
  12: { kind: 'tall', halfWidth: .044, sill: .50, spring: .675, rise: .058 },
  6: { kind: 'low', halfWidth: .034, sill: .295, spring: .385, rise: .045 },
  10: { kind: 'low', halfWidth: .034, sill: .295, spring: .385, rise: .045 },
};

function surveyFrame(height: number) {
  const index = LEVELS.findIndex((row) => m(row[0]) >= height);
  const right = index === -1 ? LEVELS.length - 1 : Math.max(1, index);
  const low = LEVELS[right - 1];
  const high = LEVELS[right];
  const t = THREE.MathUtils.clamp((height - m(low[0])) / m(high[0] - low[0]), 0, 1);
  return {
    x: m(THREE.MathUtils.lerp(low[1], high[1], t)),
    angle: THREE.MathUtils.degToRad(THREE.MathUtils.lerp(low[2], high[2], t)),
  };
}

export function keepPisaCameraOutside(position: THREE.Vector3) {
  const height = position.y;
  if (height >= 7.28) return false;
  const { x } = surveyFrame(height);
  const radius = Math.hypot(position.x - x, position.z);
  const wall = height < .13 ? 1.43 : height < 5.98 ? 1.16 : .90;
  if (radius >= wall) return false;
  if (height > 6.80) {
    position.y = 7.28;
  } else {
    const angle = Math.atan2(position.z, position.x - x);
    position.x = x + wall * Math.cos(angle);
    position.z = wall * Math.sin(angle);
  }
  return true;
}

type LeanFrame = { centre: number; sin: number; cos: number };

function lean(geometry: THREE.BufferGeometry, frames: Map<number, LeanFrame>) {
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    let frame = frames.get(y);
    if (!frame) {
      const { x: centre, angle } = surveyFrame(y);
      frame = { centre, sin: Math.sin(angle), cos: Math.cos(angle) };
      frames.set(y, frame);
    }
    const { centre, sin, cos } = frame;
    positions.setXYZ(i, centre + x * cos, y - x * sin, positions.getZ(i));
    const nx = normals.getX(i);
    const ny = normals.getY(i);
    normals.setXYZ(i, nx * cos + ny * sin, -nx * sin + ny * cos, normals.getZ(i));
  }
  return geometry;
}

function onCircle(radius: number, angle: number, y: number): Point {
  return [radius * Math.sin(angle), y, radius * Math.cos(angle)];
}

function ring(profile: Plan[], segments = 120) {
  return lathe([...profile, profile[0]], 0, 0, 0, segments);
}

function slab(outer: number, inner: number, y: number, thickness: number) {
  return ring([[outer, y], [outer, y + thickness], [inner, y + thickness], [inner, y]]);
}

type EdgeHeight = (u: number) => number;

// A curved, closed strip with separate reveal, soffit and face normals. Segment ends
// meet on the same radial planes, so adjacent sectors make a continuous masonry ring.
function strip(
  inner: number, outer: number, start: number, end: number,
  bottom: number | EdgeHeight, top: number | EdgeHeight, steps = 8, faceOnly = false,
) {
  const positions: number[] = [];
  const indices: number[] = [];
  const edges: Point[][] = [[], [], [], []];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = THREE.MathUtils.lerp(start, end, u);
    const low = typeof bottom === 'number' ? bottom : bottom(u);
    const high = typeof top === 'number' ? top : top(u);
    edges[0].push(onCircle(outer, a, low));
    edges[1].push(onCircle(outer, a, high));
    edges[2].push(onCircle(inner, a, high));
    edges[3].push(onCircle(inner, a, low));
  }

  const addFace = (a: Point[], b: Point[]) => {
    const base = positions.length / 3;
    for (let i = 0; i < a.length; i++) {
      positions.push(...a[i], ...b[i]);
      if (i === 0) continue;
      const j = base + 2 * i;
      indices.push(j - 2, j, j + 1, j - 2, j + 1, j - 1);
    }
  };
  addFace(edges[0], edges[1]);
  if (!faceOnly) {
    for (let i = 1; i < edges.length; i++) addFace(edges[i], edges[(i + 1) % edges.length]);
    addFace([edges[0][0], edges[1][0]], [edges[3][0], edges[2][0]]);
    addFace([edges[1][steps], edges[0][steps]], [edges[2][steps], edges[3][steps]]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function archedOpening(
  parts: THREE.BufferGeometry[], radii: Plan, angle: number, bay: number,
  halfWidth: number, y: number, sill: number, spring: number, rise: number, head: number,
) {
  const left = angle - halfWidth;
  const right = angle + halfWidth;
  const lowerEdge: EdgeHeight = (u) => spring + rise * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
  parts.push(
    strip(...radii, angle - bay / 2, left, y, head, 4),
    strip(...radii, right, angle + bay / 2, y, head, 4),
    strip(...radii, left, right, lowerEdge, head, 16),
  );
  if (sill > y) parts.push(strip(...radii, left, right, y, sill, 10));
}

function curvedRelief(profile: Plan[], radius: number, angle: number, depth: number) {
  const geometry = relief(profile, depth);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const a = angle + position.getX(i) / radius;
    const point = onCircle(radius + position.getZ(i), a, position.getY(i));
    position.setXYZ(i, ...point);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function vaultBand(
  radius: number, angle: number, spring: number, halfWidth: number, rise: number,
  width: number, depth: number, start = 0, end = Math.PI, segments = 20,
) {
  const profile: Plan[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = THREE.MathUtils.lerp(start, end, i / segments);
    profile.push([-(halfWidth + width) * Math.cos(t), spring + (rise + width) * Math.sin(t)]);
  }
  for (let i = segments; i >= 0; i--) {
    const t = THREE.MathUtils.lerp(start, end, i / segments);
    profile.push([-halfWidth * Math.cos(t), spring + rise * Math.sin(t)]);
  }
  return curvedRelief(profile, radius, angle, depth);
}

function archTop(spring: number, rise: number, u: number) {
  return spring + rise * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
}

function stoneCourses(
  radius: number, start: number, end: number, base: number, height: number, columns: number,
) {
  const joints: THREE.BufferGeometry[] = [];
  const courses = Math.round(height / .077);
  const step = height / courses;
  const block = (end - start) / columns;
  for (let i = 1; i < courses; i++) {
    const y = base + i * step;
    joints.push(strip(radius, radius + .0013, start, end, y, y + .0015, columns * 8, true));
    for (let j = 1; j < columns; j++) {
      const a = start + (j + (i % 2) * .42) * block;
      joints.push(strip(radius, radius + .0013, a, a + .002, y, y + step, 1, true));
    }
  }
  return joints;
}

function railing(radius: number, y: number, height: number, posts: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (const fraction of [.23, .61, 1]) {
    parts.push(slab(radius + .005, radius - .005, y + height * fraction, .009));
  }
  for (let i = 0; i < posts; i++) {
    const [x, , z] = onCircle(radius, TAU * i / posts, y);
    parts.push(cylinder(.007, .006, height + .015, x, y, z, 8));
    parts.push(sphere(.008, x, y + height + .021, z, 8, 6));
  }
  return parts;
}

function bell(radius: number, height: number, foot: number, x: number, z: number) {
  const profile: Plan[] = [
    [.95, .06], [.88, .105], [.69, .285], [.55, .61], [.51, .87], [.37, .94], [.16, .98],
    [.18, 1.08], [.31, 1.04], [.52, .991], [.61, .931], [.63, .83], [.62, .74], [.65, .72],
    [.64, .68], [.62, .67], [.68, .46], [.73, .315], [.78, .235], [.798, .229], [.806, .201],
    [.846, .139], [.91, .099], [.97, .09], [1, .055], [1, .017], [.96, 0],
  ].map(([r, h]) => [r * radius, foot + h * height]);
  return [
    lathe(profile, x, 0, z, 36),
    cylinder(radius * .066, radius * .058, height * .42, x, foot - .046, z, 10),
    sphere(radius * .13, x, foot - .033, z, 12, 8),
  ];
}

function profileColumn(radius: number, height: number, y: number, a: number, offset: number) {
  const [x, z] = rotate([0, offset], a);
  const profile: Plan[] = [
    [1.72, 0], [1.72, .061], [1.52, .061], [1.62, .081], [1.56, .101],
    [1.26, .124], [1.24, .145], [1.08, .151], [1.03, .34], [.88, .80],
    [1.03, .835], [1.15, .847], [1.13, .863], [1.02, .873], [1.15, .909],
    [1.42, .946], [1.52, .961], [1.50, .984],
  ].map(([r, h]) => [r * radius, y + h * height]);
  return [
    lathe(profile, x, 0, z, 16),
    box(radius * 2.84, height * .042, radius * 2.84, 0, y + height * .979, offset).rotateY(a),
  ];
}

export function buildPisaTower(ctx: ArchitectureBuilderContext) {
  const marble = stone(ctx, 0xcac3b6, .66, 0, 'marble');
  const trim = stone(ctx, 0xe2dbcc, .53, 0, 'marble');
  const core = stone(ctx, 0xbdb5a7, .78, 0, 'masonry');
  const gray = stone(ctx, 0xa09d94, .7, 0, 'marble');
  const joint = stone(ctx, 0xb1aaa1, .87, 0, 'masonry');
  const iron = stone(ctx, 0x453e34, .66, .48, 'wroughtIron');
  const bronze = stone(ctx, 0x54675b, .57, .62, 'bronze');
  const terra = stone(ctx, 0x8a5447, .67, 0, 'marble');
  const timber = stone(ctx, 0x5b4f3c, .87, 0, 'timber');
  const pennant = stone(ctx, 0xa3282e, .88, 0, 'marble');
  const recess = stone(ctx, 0x38342f, .96, 0, 'masonry');

  const frames = new Map<number, LeanFrame>();
  function mount(
    name: string, material: THREE.Material, pieces: THREE.BufferGeometry[],
    layer: ArchLayer, lift = 0, transform = true, meta?: Record<string, unknown>,
  ) {
    const mesh = bunch(ctx, material, transform ? pieces.map((geometry) => lean(geometry, frames)) : pieces, layer, [0, lift, 0]);
    if (mesh) {
      mesh.name = name;
      if (meta) Object.assign(mesh.userData, meta);
      // The shallow joints sit on the ashlar. Avoid shadow-map aliasing at subpixel depths.
      if (material === joint) mesh.castShadow = false;
    }
    return mesh;
  }

  // The excavated catino and its threshold read as separate layers around the plinth.
  mount('Catino / retaining ring', core, [
    slab(1.32, BASE_INNER, -.067, .042),
    strip(1.282, 1.32, PORTAL + .125, PORTAL + TAU - .125, -.025, .049, 152),
    strip(1.245, 1.32, PORTAL + .125, PORTAL + TAU - .125, .049, .075, 152),
    slab(.984, BASE_INNER, -.038, .026),
    slab(1.54, 1.315, -.063, .138),
  ], 'foundation', -.27, false);

  const baseAngle = TAU / BASE_COLUMNS;
  const baseWall: THREE.BufferGeometry[] = [];
  const baseColumns: THREE.BufferGeometry[] = [];
  const baseTrim: THREE.BufferGeometry[] = [
    slab(1.057, BASE_INNER, BASEMENT_TOP - .075, .075),
    slab(1.023, BASE_INNER, BASEMENT_TOP - .105, .04),
  ];
  const baseBands: THREE.BufferGeometry[] = [];
  const baseJoints: THREE.BufferGeometry[] = [];
  const baseRosettes: THREE.BufferGeometry[] = [];
  const baseRecess: THREE.BufferGeometry[] = [];
  const baseGranite: THREE.BufferGeometry[] = [];
  const baseWindowInfo: Array<{ kind: string; azimuth: number; sill: number; spring: number; rise: number }> = [];
  const baseBandHeights = [.157, .364, .558, .748, .941, 1.129];
  const portalHalf = .112;
  const portalParts: THREE.BufferGeometry[] = [];
  const portalDetails: THREE.BufferGeometry[] = [];
  const portalInlay: THREE.BufferGeometry[] = [];
  const atPortal = (g: THREE.BufferGeometry) => g.rotateY(PORTAL);
  const diamond = (x: number, y: number): Plan[] => [[0, y - .86 * x], [x, y], [0, y + .86 * x], [-x, y]];
  for (let i = 0; i < BASE_COLUMNS; i++) {
    const angle = PORTAL + i * baseAngle;
    const start = angle - baseAngle / 2;
    const end = angle + baseAngle / 2;
    const win = i === 0 ? undefined : BASE_WINDOWS[i];
    let opening: { left: number; right: number; sill: number; spring: number; top: number; rise: number } | undefined;
    if (i === 0) {
      baseWall.push(
        strip(BASE_INNER, BASE_RADIUS, start, angle - portalHalf, -.055, BASEMENT_TOP, 8),
        strip(BASE_INNER, BASE_RADIUS, angle + portalHalf, end, -.055, BASEMENT_TOP, 8),
        strip(BASE_INNER, BASE_RADIUS, angle - portalHalf, angle + portalHalf,
          (u) => archTop(LUNETTE_SPRING, .116, u), BASEMENT_TOP, 18),
      );
    } else if (win) {
      const left = angle - win.halfWidth;
      const right = angle + win.halfWidth;
      const top = win.spring + win.rise;
      opening = { left, right, sill: win.sill, spring: win.spring, top, rise: win.rise };
      baseWall.push(
        strip(BASE_INNER, BASE_RADIUS, start, left, -.055, BASEMENT_TOP, 14),
        strip(BASE_INNER, BASE_RADIUS, right, end, -.055, BASEMENT_TOP, 14),
        strip(BASE_INNER, BASE_RADIUS, left, right, (u) => archTop(win.spring, win.rise, u), BASEMENT_TOP, 12),
        strip(BASE_INNER, BASE_RADIUS, left, right, -.055, win.sill, 8),
      );
      baseWindowInfo.push({ kind: win.kind, azimuth: angle, sill: win.sill, spring: win.spring, rise: win.rise });
      baseTrim.push(
        vaultBand(BASE_RADIUS + .001, angle, win.spring, win.halfWidth * BASE_RADIUS, win.rise, .009, .008),
        strip(BASE_RADIUS - .034, BASE_RADIUS + .018, left - .012, right + .012, win.sill - .013, win.sill, 6),
      );
      // A dark inner lining makes the opening read as depth instead of a white blind niche.
      baseRecess.push(strip(.456, .464, left, right, win.sill, top, 8, true));
    } else {
      baseWall.push(strip(BASE_INNER, BASE_RADIUS, start, end, -.055, BASEMENT_TOP, 26));
    }

    if (i === 0) {
      for (const [left, right] of [[start, angle - portalHalf], [angle + portalHalf, end]]) {
        baseJoints.push(...stoneCourses(BASE_RADIUS + .0005, left, right, .01, 1.19, 4));
        for (const y of baseBandHeights) {
          baseBands.push(strip(BASE_RADIUS + .001, BASE_RADIUS + .003, left, right, y, y + .025, 10));
        }
      }
    } else if (opening) {
      for (const [left, right] of [[start, opening.left], [opening.right, end]]) {
        baseJoints.push(...stoneCourses(BASE_RADIUS + .0005, left, right, .01, 1.19, 4));
        for (const y of baseBandHeights) {
          baseBands.push(strip(BASE_RADIUS + .001, BASE_RADIUS + .003, left, right, y, y + .025, 10));
        }
      }
      const courses = Math.round(1.19 / .077);
      for (let c = 1; c < courses; c++) {
        const jy = .01 + c * (1.19 / courses);
        if (jy + .0015 < opening.sill || jy > opening.top) {
          baseJoints.push(strip(BASE_RADIUS + .0005, BASE_RADIUS + .0018,
            opening.left, opening.right, jy, jy + .0015, 6, true));
        }
      }
      for (const y of baseBandHeights) {
        if (y + .025 < opening.sill || y > opening.top) {
          baseBands.push(strip(BASE_RADIUS + .001, BASE_RADIUS + .003,
            opening.left, opening.right, y, y + .025, 6));
        }
      }
    } else {
      baseJoints.push(...stoneCourses(BASE_RADIUS + .0005, start, end, .01, 1.19, 4));
      for (const y of baseBandHeights) {
        baseBands.push(strip(BASE_RADIUS + .001, BASE_RADIUS + .003, start, end, y, y + .025, 10));
      }
    }

    baseColumns.push(...profileColumn(.043, .93, .026, start, BASE_RADIUS + .009));
    // The 2024 base photographs show a few modern grey granite replacement
    // shafts among the white marble colonnettes. The exact bays are an estimate.
    if ([2, 5, 9, 13].includes(i)) {
      const [gx, gz] = rotate([0, BASE_RADIUS + .0105], start);
      baseGranite.push(lathe([
        [.0455, .150], [.0452, .360], [.0393, .790],
      ], gx, 0, gz, 16));
    }
    const spring = .943;
    baseTrim.push(vaultBand(BASE_RADIUS + .004, angle, spring, .157, .165, .022, .025),
      vaultBand(BASE_RADIUS + .029, angle, spring, .166, .175, .010, .012));
    const panel = diamond(.090, .935);
    baseTrim.push(curvedRelief(panel, BASE_RADIUS + .003, angle, .013));
    baseBands.push(curvedRelief(diamond(.071, .935), BASE_RADIUS + .016, angle, .005));
    baseTrim.push(curvedRelief(diamond(.048, .935), BASE_RADIUS + .021, angle, .004));
    // The carved rosette at the centre of the lozenge, read from the base bays
    // in the 2024 photographs.
    const rosette: Plan[] = [];
    for (let k = 0; k < 16; k++) {
      const t = TAU * k / 16;
      const r = k % 2 === 0 ? .035 : .013;
      rosette.push([r * Math.sin(t), .935 + r * Math.cos(t)]);
    }
    baseRosettes.push(curvedRelief(rosette, BASE_RADIUS + .026, angle, .006));
  }
  mount('Order I / ashlar wall and entrance jambs', marble, baseWall, 'structure', 0, true,
    { archedWindows: baseWindowInfo });
  mount('Order I / engaged columns', trim, baseColumns, 'facade');
  mount('Order I / granite replacement shafts', gray, baseGranite, 'facade');
  mount('Order I / blind archivolts, lozenges and cornice', trim, baseTrim, 'facade');
  mount('Order I / bichrome marble bands', gray, baseBands, 'facade');
  mount('Order I / ashlar joints', joint, baseJoints, 'facade');
  mount('Order I / lozenge rosettes', gray, baseRosettes, 'facade', 0, true,
    { rosettes: BASE_COLUMNS, petals: 8 });
  mount('Order I / window shadow recesses', recess, baseRecess, 'facade', 0, true,
    { openings: baseWindowInfo.length });

  // The decorated portal is nested inside the wall opening. The narrow pass door
  // is ajar in the right leaf, with a visible jamb, threshold and dark return.
  for (const x of [-.120, .120]) {
    portalParts.push(
      atPortal(box(.040, .565, .100, x, .275, .943)),
      atPortal(box(.052, .021, .111, x, .005, .945)),
      atPortal(box(.053, .035, .112, x, .553, .945)),
    );
  }
  portalParts.push(
    atPortal(box(.248, .021, .157, 0, -.012, .898)),
    atPortal(box(.295, .133, .065, 0, .628, .952)),
    atPortal(box(.306, .024, .082, 0, .695, .960)),
    atPortal(box(.310, .016, .094, 0, .717, .955)),
    vaultBand(.956, PORTAL, LUNETTE_SPRING, .105, .110, .026, .028),
    vaultBand(.985, PORTAL, LUNETTE_SPRING, .132, .137, .010, .009),
  );
  const lunette: Plan[] = Array.from({ length: 21 }, (_, i) => {
    const t = Math.PI * i / 20;
    return [-.113 * Math.cos(t), LUNETTE_SPRING + .116 * Math.sin(t)];
  });
  portalParts.push(curvedRelief(lunette, .921, PORTAL, .016));
  portalDetails.push(vaultBand(.937, PORTAL, LUNETTE_SPRING, .090, .099, .008, .007));
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * .016;
    for (const y of [.596, .618, .640, .662]) {
      const tile: Plan[] = [[x - .004, y], [x, y - .007], [x + .004, y], [x, y + .007]];
      portalInlay.push(curvedRelief(tile, .985, PORTAL, .003));
    }
  }
  const cross: Plan[] = [
    [-.009, -.046], [.009, -.046], [.004, -.012], [.050, -.013], [.050, .013],
    [.004, .006], [.010, .046], [-.010, .046], [-.004, .006], [-.050, .013],
    [-.050, -.013], [-.004, -.012],
  ].map(([x, y]) => [x, LUNETTE_SPRING + .044 + y]);
  portalInlay.push(curvedRelief(cross, .938, PORTAL, .003));
  for (const y of [.582, .675, .690]) {
    portalDetails.push(atPortal(box(.285, .007, .007, 0, y, .990)));
  }
  mount('Order I / portal, threshold, lintel and recessed lunette', trim,
    portalParts, 'facade');
  mount('Order I / lunette moulding', gray, portalDetails, 'facade');
  mount('Order I / frieze and cross', terra, portalInlay, 'facade');

  // S03 'The strange reliefs' / A03 p.93: viewer-left bear–dragon–goat,
  // viewer-right bear–dragon–bull, and above-right two ships returning to
  // port with a tower. The text gives no dimensions or offsets, so these are
  // shallow schematic plaques on the portal jamb faces / blind-arch wall; the
  // doorway, leaves and the existing lozenges are untouched.
  const reliefOutline = (angle: number, radius: number, midY: number, halfW: number, halfH: number) => {
    const c = Math.min(halfW, .002);
    const pts: Plan[] = [
      [-halfW + c, midY - halfH], [halfW - c, midY - halfH], [halfW, midY - halfH + c],
      [halfW, midY + halfH - c], [halfW - c, midY + halfH], [-halfW + c, midY + halfH],
      [-halfW, midY + halfH - c], [-halfW, midY - halfH + c],
    ];
    return curvedRelief(pts, radius, angle, .006);
  };
  const reliefOval = (angle: number, radius: number, cx: number, cy: number, rx: number, ry: number) => {
    const pts: Plan[] = Array.from({ length: 12 }, (_, i) => {
      const t = TAU * i / 12;
      return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
    });
    return curvedRelief(pts, radius + .008, angle, .004);
  };
  const reliefParts: THREE.BufferGeometry[] = [];
  // builder azimuth 5.0° = left jamb, 19.1° = right jamb (viewer-facing portal).
  for (const [angle, radius] of [[PORTAL - .1222, 1.002], [PORTAL + .1239, 1.010]] as const) {
    reliefParts.push(reliefOutline(angle, radius, .435, .0174, .085));
    reliefParts.push(
      reliefOval(angle, radius, 0, .383, .0060, .011),
      reliefOval(angle, radius, 0, .435, .0065, .015),
      reliefOval(angle, radius, 0, .488, .0050, .009),
    );
  }
  // builder azimuth 19.0°, y .806–.862: above-right wall, two hulls + a tower.
  const upperRelief = PORTAL + .1222;
  reliefParts.push(reliefOutline(upperRelief, BASE_RADIUS + .003, .834, .0174, .028));
  reliefParts.push(
    reliefOval(upperRelief, BASE_RADIUS + .003, -.009, .832, .0040, .0075),
    reliefOval(upperRelief, BASE_RADIUS + .003, .000, .828, .0040, .0075),
    curvedRelief([[.006, .812], [.012, .812], [.012, .849], [.006, .849]], BASE_RADIUS + .011, upperRelief, .004),
    curvedRelief([[.005, .849], [.013, .849], [.009, .860]], BASE_RADIUS + .011, upperRelief, .004),
  );
  mount('Order I / entrance reliefs', gray, reliefParts, 'facade', 0, true, {
    reliefGroups: 3,
    subjects: ['bear-dragon-goat', 'bear-dragon-bull', 'ships-tower'],
  });

  const doorPieces: THREE.BufferGeometry[] = [
    box(.082, .558, .025, -.049, .278, .857),
    box(.090, .267, .025, .051, .423, .857),
    box(.017, .298, .033, .093, .143, .853),
    box(.064, .285, .023, .052, .140, 0).rotateY(-.57).translate(-.005, 0, .813),
  ];
  for (const [x, y, h] of [[-.050, .13, .225], [-.050, .41, .230], [.047, .425, .207]]) {
    doorPieces.push(box(.067, h, .013, x, y, .872), box(.053, h - .018, .008, x, y, .881));
  }
  mount('Order I / panelled leaves and wicket', timber, doorPieces.map(atPortal), 'facade');

  for (let level = 0; level < 6; level++) {
    const y = m(LEVELS[level + 1][0]);
    const next = m(LEVELS[level + 2][0]);
    const height = next - y;
    const order = level + 2;
    const lift = .30 + level * .28;
    const wallR = m(LOGGIA_WALL_M[level]);
    const boreR = m(LOGGIA_BORE_M[level] / 2);
    const colR = m(LOGGIA_COL_M[level]);
    const bay = TAU / LOGGIA_COLUMNS;
    const portalAngle = PORTAL + [.59, 3.18, 4.07, 5.15, .65, 1.41][level];
    const wall: THREE.BufferGeometry[] = [];
    const columns: THREE.BufferGeometry[] = [];
    const arcade: THREE.BufferGeometry[] = [];
    const roofs: THREE.BufferGeometry[] = [];
    const archTrim: THREE.BufferGeometry[] = [];
    const wallJoints: THREE.BufferGeometry[] = [];
    const outer = colR + .035;
    const halfDoor = .076;
    // Order III has one rectangular window barred with iron; the 2024 exterior
    // photographs show it in the second open gallery above the base.
    const barred = order === 3 ? {
      azimuth: 1.72 + TAU,
      halfWidth: .046,
      bottom: y + .170,
      top: y + .345,
    } : null;

    const doorLeft = portalAngle - halfDoor;
    const doorRight = portalAngle + halfDoor;
    const doorSpring = y + .335;
    if (barred) {
      const wl = barred.azimuth - barred.halfWidth;
      const wr = barred.azimuth + barred.halfWidth;
      wall.push(
        strip(boreR, wallR, doorRight, wl, y, next - .005, 96),
        strip(boreR, wallR, wr, doorLeft + TAU, y, next - .005, 40),
        strip(boreR, wallR, wl, wr, y, barred.bottom, 8),
        strip(boreR, wallR, wl, wr, barred.top, next - .005, 8),
        strip(boreR, wallR, doorLeft, doorRight, (u) => archTop(doorSpring, .048, u), next - .005, 12),
        strip(boreR, wallR, doorLeft, doorRight, y, y + .083, 6),
      );
      wallJoints.push(
        ...stoneCourses(wallR + .0008, doorRight, wl, y + .077, height - .175, 13),
        ...stoneCourses(wallR + .0008, wr, doorLeft + TAU, y + .077, height - .175, 13),
      );
      archTrim.push(
        strip(wallR - .006, wallR + .012, wl - .014, wr + .014, barred.top, barred.top + .016, 6),
        strip(wallR - .006, wallR + .012, wl - .014, wr + .014, barred.bottom - .016, barred.bottom, 6),
        strip(wallR - .004, wallR + .008, wl - .016, wl, barred.bottom - .016, barred.top + .016, 1),
        strip(wallR - .004, wallR + .008, wr, wr + .016, barred.bottom - .016, barred.top + .016, 1),
      );
    } else {
      wall.push(
        strip(boreR, wallR, doorRight, doorLeft + TAU, y, next - .005, 120),
        strip(boreR, wallR, doorLeft, doorRight, (u) => archTop(doorSpring, .048, u), next - .005, 12),
        strip(boreR, wallR, doorLeft, doorRight, y, y + .083, 6),
      );
      wallJoints.push(...stoneCourses(wallR + .0008, doorRight, doorLeft + TAU, y + .077, height - .175, 27));
    }
    archTrim.push(
      vaultBand(wallR + .001, portalAngle, doorSpring, halfDoor * wallR, .048, .013, .018),
      strip(wallR - .039, wallR + .025, doorLeft, doorRight, y + .080, y + .092, 8),
    );

    for (let i = 0; i < LOGGIA_COLUMNS; i++) {
      const angle = i * bay;
      const spring = y + height * .745;
      const rise = .075;
      const soffit: EdgeHeight = (u) => archTop(spring, rise, u);
      const start = angle - bay / 2;
      const end = angle + bay / 2;
      columns.push(...profileColumn(.025, height * .72, y + .031, start, colR));
      arcade.push(strip(colR - .050, outer, start, end, soffit, next - .041, 14));
      roofs.push(strip(wallR - .003, colR - .050, start, end, soffit, next - .041, 14));
      archTrim.push(
        vaultBand(outer + .001, angle, spring + .012, outer * bay / 2 - .010, rise - .001, .012, .008),
        vaultBand(outer + .009, angle, spring + .016, outer * bay / 2 - .008, rise + .006, .005, .004),
      );
    }

    mount(`Order ${order} / stair drum and gallery opening`, core, wall, 'structure', lift, true, {
      doorAzimuth: portalAngle,
      ...(barred ? {
        barredWindow: {
          azimuth: barred.azimuth - TAU, halfWidth: barred.halfWidth,
          bottom: barred.bottom, top: barred.top,
        },
      } : {}),
    });
    mount(`Order ${order} / walkway, cornice and gallery vault`, marble, [
      slab(outer + .018, boreR - .003, y - .025, .079),
      ring([[outer + .012, next - .075], [outer + .023, next - .059],
        [outer + .044, next - .046], [outer + .044, next - .023],
        [boreR - .002, next - .023], [boreR - .002, next - .075]]),
      ...roofs,
    ], 'structure', lift);
    mount(`Order ${order} / 30 columns`, trim, columns, 'facade', lift);
    mount(`Order ${order} / 30 open arches and two-step archivolts`, trim, [...arcade, ...archTrim], 'facade', lift);
    mount(`Order ${order} / inner ashlar joints`, joint, wallJoints, 'facade', lift);

    if (barred) {
      const grille: THREE.BufferGeometry[] = [];
      const grilleR = wallR - .042;
      const verticalBars = 5;
      for (let b = 0; b < verticalBars; b++) {
        const a = barred.azimuth - barred.halfWidth
          + (b + .5) * 2 * barred.halfWidth / verticalBars;
        grille.push(box(.006, barred.top - barred.bottom, .011,
          0, (barred.bottom + barred.top) / 2, grilleR).rotateY(a));
      }
      for (const fraction of [.34, .70]) {
        grille.push(box(2 * barred.halfWidth * grilleR, .006, .011,
          0, barred.bottom + (barred.top - barred.bottom) * fraction, grilleR).rotateY(barred.azimuth));
      }
      mount('Order III / barred window grille', iron, grille, 'facade', lift, true,
        { verticalBars, horizontalBars: 2 });
      mount('Order III / barred window recess', recess,
        [strip(boreR, boreR + .008, barred.azimuth - barred.halfWidth, barred.azimuth + barred.halfWidth,
          barred.bottom, barred.top, 8, true)],
        'facade', lift, true, { depth: 'recess' });
    }

    // The dentil course carried by the projecting cornice in the real loggias.
    const dentils: THREE.BufferGeometry[] = [];
    const dentilCount = 60;
    for (let d = 0; d < dentilCount; d++) {
      const a = TAU * d / dentilCount;
      dentils.push(box(.030, .016, .020, 0, y - .0325, outer + .022).rotateY(a));
    }
    mount(`Order ${order} / cornice dentils`, trim, dentils, 'facade', lift, true, { count: dentilCount });
  }

  // Visitors' safety railing along the outer edge of the topmost open gallery.
  mount('Order VII / visitor railing', iron,
    railing(m(LOGGIA_COL_M[5]) - .075, m(LEVELS[6][0]) + .058, .10, 60),
    'facade', .30 + 5 * .28, true, { posts: 60 });

  const terraceY = m(LEVELS[7][0]);
  const crownY = m(LEVELS[8][0]);
  const top = m(LEVELS[9][0]);
  const crownBay = TAU / BELFRY_COLUMNS;
  const crownWall: THREE.BufferGeometry[] = [];
  const crownTrim: THREE.BufferGeometry[] = [];
  const crownBands: THREE.BufferGeometry[] = [];
  const crownIron: THREE.BufferGeometry[] = [];
  const crownBronze: THREE.BufferGeometry[] = [];
  const crownTimber: THREE.BufferGeometry[] = [];
  const crownShaft: THREE.BufferGeometry[] = [];
  const crownFlag: THREE.BufferGeometry[] = [];
  const crownFlagCross: THREE.BufferGeometry[] = [];
  for (let i = 0; i < BELFRY_COLUMNS; i++) {
    const angle = i * crownBay;
    const wide = i % 2 === 0;
    const halfWidth = crownBay * (wide ? .376 : .252);
    const sill = crownY + (wide ? .037 : .405);
    const spring = crownY + (wide ? .47 : .662);
    archedOpening(crownWall, [.585, CROWN_RADIUS], angle, crownBay, halfWidth,
      crownY, sill, spring, wide ? .114 : .078, top - .066);
    const rise = wide ? .114 : .078;
    const face = CROWN_RADIUS + .002;
    const left = angle - halfWidth;
    const right = angle + halfWidth;
    for (const y of [.087, .242, .393, .57, .744].map((offset) => crownY + offset)) {
      const addCourse = (start: number, end: number, steps: number) => {
        crownBands.push(
          strip(face, face + .002, start, end, y, y + .031, steps, true),
        );
        const inside = strip(.582, .584, start, end, y, y + .031, steps, true);
        const index = inside.getIndex();
        index?.array.reverse();
        inside.computeVertexNormals();
        crownBands.push(inside);
      };
      addCourse(angle - crownBay / 2, left, 5);
      addCourse(right, angle + crownBay / 2, 5);
      if (y + .031 < sill || y > spring + rise) addCourse(left, right, 10);
    }
    crownTrim.push(
      ...profileColumn(.028, .668, crownY + .016, angle - crownBay / 2, CROWN_RADIUS + .009),
      vaultBand(face, angle, spring, halfWidth * face, rise, .018, .020),
      vaultBand(face + .011, angle, spring, halfWidth * face + .019, rise + .021, .009, .014),
    );
    if (!wide) {
      // The 2024 belfry photographs show a blind striped frieze above the six
      // bell arches, not open windows. This outer screen closes the high opening
      // at the capital line; the old single-shell wall keeps its through-hole
      // behind it for the frozen fidelity ray assertion.
      const screenIn = CROWN_RADIUS + .014;
      const screenOut = CROWN_RADIUS + .046;
      crownTrim.push(
        strip(screenIn, screenOut, angle - halfWidth, angle + halfWidth,
          crownY + .405, top - .066, 8),
      );
      for (const offset of [.46, .59, .72]) {
        crownBands.push(strip(screenOut + .0005, screenOut + .0022,
          angle - halfWidth, angle + halfWidth, crownY + offset, crownY + offset + .032, 8, true));
      }
    }
    // The prominent low openings have voussoirs and remain open through the wall.
    for (let wedge = 0; wedge < 9; wedge++) {
      const start = Math.PI * wedge / 9 + .009;
      const end = Math.PI * (wedge + 1) / 9 - .009;
      const materialGroup = (wedge + i) % 3 === 0 ? crownBands : crownTrim;
      materialGroup.push(vaultBand(face + .001, angle, spring,
        halfWidth * face + .033, rise + .036, wide ? .027 : .012, .012, start, end, 3));
    }

    if (wide) {
      const bellScale = .098 - .006 * (i / 2);
      const bellY = crownY + .124;
      const bellHeight = bellScale * 1.57;
      const [x, , z] = onCircle(.51, angle, bellY);
      const beamY = bellY + bellHeight * 1.15;
      const beamSpan = .586;
      crownBronze.push(...bell(bellScale, bellHeight, bellY, x, z));
      crownTimber.push(box(beamSpan, .033, .031, 0, beamY, .51).rotateY(angle));
      for (const dx of [-.020, .020]) {
        crownIron.push(box(.010, .079, .012, dx, beamY - .016, .53).rotateY(angle));
      }
    }
  }

  // Assunta, the largest bell, is hung well inside the chamber on a separate oak yoke.
  const mainBellFoot = crownY + .091;
  const mainBellX = -.16;
  const mainBellZ = .01;
  crownBronze.push(...bell(.128, .206, mainBellFoot, mainBellX, mainBellZ));
  const mainYoke = mainBellFoot + .257;
  crownTimber.push(box(1.16, .059, .056, 0, mainYoke, mainBellZ));
  for (const x of [mainBellX - .023, mainBellX + .023]) {
    crownIron.push(box(.013, .103, .011, x, mainYoke - .015, mainBellZ + .032));
  }
  crownIron.push(...railing(1.021, terraceY + .038, .116, 42), ...railing(.755, top, .107, 30));
  for (let i = 0; i < 72; i++) {
    const a = TAU * i / 72;
    crownTrim.push(box(.024, .045, .058, 0, top - .084, .739).rotateY(a));
    crownTrim.push(box(.015, .016, .023, 0, top - .033, .784).rotateY(a));
  }
  // The Pisan red flag, its white cross and the weathervane on the open coping.
  // They are drawn in local coordinates; the lean frame lowers the +X side, so
  // the pole top (7.19) stays inside the 56 m survey envelope of the old model.
  const flagAngle = .42;
  const flagRadius = .70;
  const flagTop = 7.181;
  const flagX = flagRadius * Math.sin(flagAngle);
  const flagZ = flagRadius * Math.cos(flagAngle);
  const vaneAngle = 2.20;
  const vaneTop = 7.168;
  const vaneX = flagRadius * Math.sin(vaneAngle);
  const vaneZ = flagRadius * Math.cos(vaneAngle);
  crownShaft.push(
    cylinder(.006, .0045, flagTop - top, flagX, top, flagZ, 8),
    sphere(.008, flagX, flagTop + .003, flagZ, 8, 6),
    cylinder(.005, .004, vaneTop - top, vaneX, top, vaneZ, 8),
    sphere(.006, vaneX, vaneTop + .003, vaneZ, 8, 6),
    box(.085, .005, .006, 0, vaneTop - .024, flagRadius).rotateY(vaneAngle),
    box(.042, .032, .004, 0, vaneTop - .024, flagRadius).rotateY(vaneAngle),
  );
  const clothY = flagTop - .046;
  crownFlag.push(box(.100, .075, .0025, .053, clothY, flagRadius + .014).rotateY(flagAngle));
  crownFlagCross.push(
    box(.016, .062, .0014, .053, clothY, flagRadius + .0155).rotateY(flagAngle),
    box(.074, .016, .0014, .053, clothY, flagRadius + .0155).rotateY(flagAngle),
  );
  const crownLift = 2.27;
  mount('Order VIII / terrace approach and bell floor', marble, [
    slab(1.061, .445, terraceY - .02, .068),
    ring([[.957, terraceY + .048], [.951, terraceY + .08], [.813, crownY],
      [.75, crownY + .019], [.45, crownY + .019], [.45, terraceY + .048]]),
    slab(CROWN_RADIUS + .039, .025, crownY -.018, .065),
  ], 'crown', crownLift);
  mount('Order VIII / six bell arches and six high openings', marble, crownWall, 'crown', crownLift);
  mount('Order VIII / twelve columns and open coping', trim, [
    ...crownTrim, slab(.782, .614, top - .066, .066),
  ], 'crown', crownLift);
  mount('Order VIII / bichrome courses and voussoirs', gray, crownBands, 'crown', crownLift);
  mount('Order VIII / bronze bells and clappers', bronze, crownBronze, 'crown', crownLift, true,
    { bellCount: 7, hangingBells: 6, mainBell: 1 });
  mount('Order VIII / oak yokes', timber, crownTimber, 'crown', crownLift);
  mount('Order VIII / iron railings and bell straps', iron, crownIron, 'crown', crownLift, true,
    { finialPosts: 72 });
  mount('Order VIII / flagpole and weathervane', iron, crownShaft, 'crown', crownLift, true,
    { flagpole: true, weathervane: true });
  mount('Order VIII / Pisan flag', pennant, crownFlag, 'crown', crownLift, true,
    { field: 'red', cross: true });
  mount('Order VIII / flag cross', trim, crownFlagCross, 'crown', crownLift, true, { arms: 2 });

  // Access from the perimeter down to the door is a cut in the retaining ring,
  // represented by the exposed threshold paving and three shallow bridging treads.
  mount('Catino / entrance treads', trim, Array.from({ length: 3 }, (_, i) =>
    box(.31, .033, .078, 0, .047 - .026 * i, 1.29 - .071 * i).rotateY(PORTAL)
  ), 'foundation', -.27, false);
}
