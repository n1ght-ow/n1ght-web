import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  bar,
  box,
  bunch,
  frameWithHole,
  footprint,
  gridSurface,
  lathe,
  loftPlans,
  relief,
  rotate,
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

const FACINGS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];

const CASTILLO_WIDTH = 6.5;
const CASTILLO_METRES_PER_UNIT = 55.5 / CASTILLO_WIDTH;
// The current INAH, ISPRS and UNESCO descriptions give an approximately
// 55.5 m square outline. An older Marquina-derived 55.5 x 50.5 m citation is
// contradictory and has no axis assignment; use the current near-square
// outline instead of reproducing that unresolved short axis.
const STAIR_CLEAR_WIDTH = 1.42;
const RAIL_CENTRE = .76;
const CASTILLO_DATUM = .085;
const CASTILLO_RISE = CASTILLO_WIDTH * 24 / 55.5;
const CASTILLO_TEMPLE = CASTILLO_DATUM + CASTILLO_RISE;
const CASTILLO_TOP = CASTILLO_TEMPLE + CASTILLO_WIDTH * 6 / 55.5;
const STAIR_START = 3.43;
const STAIR_END = 1.114;
const TOP_TERRACE_RADIUS = 1.115;
const ARCHIVE_PANEL_COUNTS = [4, 4, 4, 3, 3, 3, 2, 2, 1];
const TEMPLE_PLAN_SCALE = .9;
// CyArk's point cloud gives the temple's outer width as 15.11 m (UNESCO
// volume, printed p.99, "el templo a lo ancho"). That is one horizontal
// silhouette measurement, not a licence to enlarge the doors, columns or
// depth: apply only to the east-west outer envelope of the roof.
const TEMPLE_ROOF_RAW_WIDTH = 1.79;
const TEMPLE_ROOF_X_SCALE = (15.11 / CASTILLO_METRES_PER_UNIT)
  / (TEMPLE_ROOF_RAW_WIDTH * TEMPLE_PLAN_SCALE);
// The restored west and north terraces in the 2023 aerial show a sunken
// rectangular relief field enclosed by a pale stone frame on each tablero.
// The earlier model mounted a single detached T-shaped slab per bay.
const TABLERO_TOP = .110;
const TABLERO_BOTTOM = -.064;
const TABLERO_BORDER = .017;
const TABLERO_FIELD_DEPTH = .009;
const TABLERO_FRAME_DEPTH = .021;
const TABLERO_SEAT = .006;
// The restored north/west friezes read as a nearly continuous carved band:
// only a narrow upright joint separates adjacent recessed fields. The older
// model left half of every bay as bare wall and made the panels look sparse.
const TABLERO_WIDTH_FRACTION = .80;
const FRIEZE_PANEL_COUNT = 4;
// The north/west friezes are four broad sunken panels spanning almost the
// whole face, separated by narrow upright joints (Schwen north elevation).
const FRIEZE_BAY_SPACING = .366;
const FRIEZE_HALF_WIDTH = .156;
const FRIEZE_HALF_HEIGHT = .046;
const RESTORED_SIDES = 2;
// North doorway: twenty feet (6.096 m) between the jambs, divided into three
// near-equal bays by the two serpent columns (Holmes, Archaeological Studies).
// The jamb boxes overlap the nominal opening by .058 units, so .8513 leaves 6.096 m.
const NORTH_DOOR = .8513;
// The east, south and west single doors are 4 ft 6 in (1.37 m) wide
// (A03 pp.124/126). Their heights conflict (6 ft 6 in vs 7 ft 6 in vs
// Plate XIV 8 ft), so the lintel stays at its original height.
// The same jamb trim leaves (.2363 - .058) * .9 * 8.538 = 1.37 m.
const SIDE_DOOR = .2363;
const SERPENT_COLUMN = .147;

function stairZ(heightFraction: number) {
  return THREE.MathUtils.lerp(STAIR_START, STAIR_END, heightFraction);
}

function castilloFaceEdge(radius: number, notchBack: number): Plan[] {
  const corner = .086;
  const halfCut = STAIR_CLEAR_WIDTH / 2 - .025;
  return [
    [-radius + corner, radius], [-halfCut, radius], [-halfCut, notchBack],
    [halfCut, notchBack], [halfCut, radius], [radius - corner, radius],
    ...[1,2,3].map((i): Plan => [
      radius - corner + corner * Math.sin(i * Math.PI / 8),
      radius - corner + corner * Math.cos(i * Math.PI / 8),
    ]),
  ];
}

function castilloPlan(radius: number, notchBack: number) {
  const edge = castilloFaceEdge(radius, notchBack);
  return FACINGS.flatMap((a) => edge.map((point) => rotate(point, a))).reverse();
}

// One closed, star-shaped sector per facing. The four sectors tile the whole
// tier plan, so north/west (restored limestone) and south/east (weathered)
// share exactly the same outer profile as castilloPlan.
function castilloSectorPlans(radius: number, notchBack: number) {
  const edge = castilloFaceEdge(radius, notchBack);
  return FACINGS.map((a, side) => {
    const own = edge.map((point) => rotate(point, a));
    const previous = rotate(edge[edge.length - 1], FACINGS[(side + 3) % 4]);
    const following = rotate(edge[0], FACINGS[(side + 1) % 4]);
    const plan: Plan[] = [previous, ...own, following, [0, 0]];
    let area = 0;
    for (let i = 0; i < plan.length; i++) {
      const [x0, z0] = plan[i];
      const [x1, z1] = plan[(i + 1) % plan.length];
      area += x0 * z1 - x1 * z0;
    }
    return area < 0 ? plan.reverse() : plan;
  });
}

export function keepCastilloCameraOutside(position: THREE.Vector3) {
  if (position.y >= CASTILLO_TOP + .17) return false;
  const pyramid = position.y < CASTILLO_TEMPLE + .07;
  const extent = pyramid
    ? stairZ(THREE.MathUtils.clamp((position.y - CASTILLO_DATUM) / CASTILLO_RISE, 0, 1)) + .18
    : 1.13;
  const depth = extent;
  if (Math.abs(position.x) >= extent || Math.abs(position.z) >= depth) return false;
  if (!pyramid && position.y > CASTILLO_TOP - .07) {
    position.y = CASTILLO_TOP + .17;
  } else if (Math.abs(position.x) / extent > Math.abs(position.z) / depth) {
    position.x = position.x < 0 ? -extent : extent;
  } else {
    position.z = position.z < 0 ? -depth : depth;
  }
  return true;
}

// Longitudinal sections traced proportionally from the restored north stair
// head. The upper jaw is a solid, independent mass over the open mouth.
const SERPENT_SKULL = [
  [-.19,.047,.045,.145], [-.144,.109,.043,.208], [-.094,.121,.049,.260],
  [-.023,.114,.110,.293], [.055,.101,.184,.312], [.116,.090,.207,.326],
  [.157,.070,.214,.303], [.176,.034,.230,.276], [.182,.001,.251,.254],
] as const;
const SERPENT_JAW = [
  [-.171,.050,.007,.106], [-.117,.111,.008,.133], [-.057,.119,.010,.132],
  [.048,.106,.013,.095], [.114,.085,.014,.088], [.142,.064,.017,.070],
  [.157,.030,.022,.052], [.160,.001,.034,.037],
] as const;

function serpentStone(
  sections: ReadonlyArray<readonly [number, number, number, number]>, x: number,
  z: number, heightScale: number,
) {
  return gridSurface((sections.length - 1) * 4, 24, (u, v) => {
    const along = u * (sections.length - 1);
    const index = Math.min(Math.floor(along), sections.length - 2);
    const left = sections[index];
    const right = sections[index + 1];
    const f = along - index;
    const [pz, width, bottom, top] = left.map((value, i) => THREE.MathUtils.lerp(value, right[i], f));
    const a = Math.PI * 2 * v;
    return [
      x - width * Math.sin(a),
      CASTILLO_DATUM + heightScale * THREE.MathUtils.lerp(bottom, top, (1 + Math.cos(a)) / 2),
      z + pz,
    ];
  });
}

function serpentCheek(x: number, sign: number, z: number) {
  const points: Point[] = [];
  const segments = 21;
  for (let i = 0; i <= segments; i++) {
    const angle = i / segments * Math.PI * 2.1;
    const radius = .013 + .037 * (i / segments);
    points.push([x + sign * (.108 + i / segments * .012), CASTILLO_DATUM + .125 + Math.cos(angle) * radius,
      z - .052 + Math.sin(angle) * radius]);
  }
  return points.slice(1).map((point, i) => bar(points[i], point, .010, .012));
}

type OrnamentTriangle = {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  min: THREE.Vector3;
  max: THREE.Vector3;
};

function ornamentTriangles(geometry: THREE.BufferGeometry): OrnamentTriangle[] {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const out: OrnamentTriangle[] = [];
  for (let i = 0; i + 2 < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(position, ia);
    b.fromBufferAttribute(position, ib);
    c.fromBufferAttribute(position, ic);
    out.push({
      a: a.clone(), b: b.clone(), c: c.clone(),
      min: new THREE.Vector3().copy(a).min(b).min(c),
      max: new THREE.Vector3().copy(a).max(b).max(c),
    });
  }
  return out;
}

function closestPointOnTriangle(
  p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3,
): THREE.Vector3 {
  const ab = b.clone().sub(a);
  const ac = c.clone().sub(a);
  const ap = p.clone().sub(a);
  const d1 = ab.dot(ap);
  const d2 = ac.dot(ap);
  if (d1 <= 0 && d2 <= 0) return a.clone();
  const bp = p.clone().sub(b);
  const d3 = ab.dot(bp);
  const d4 = ac.dot(bp);
  if (d3 >= 0 && d4 <= d3) return b.clone();
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return a.clone().addScaledVector(ab, d1 / (d1 - d3));
  const cp = p.clone().sub(c);
  const d5 = ab.dot(cp);
  const d6 = ac.dot(cp);
  if (d6 >= 0 && d5 <= d6) return c.clone();
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return a.clone().addScaledVector(ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    return b.clone().addScaledVector(c.clone().sub(b), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
  }
  const denom = 1 / (va + vb + vc);
  return a.clone().addScaledVector(ab, vb * denom).addScaledVector(ac, vc * denom);
}

function closestPointsOnSegments(
  p1: THREE.Vector3, q1: THREE.Vector3, p2: THREE.Vector3, q2: THREE.Vector3,
): [THREE.Vector3, THREE.Vector3] {
  const d1 = q1.clone().sub(p1);
  const d2 = q2.clone().sub(p2);
  const r = p1.clone().sub(p2);
  const a = d1.dot(d1);
  const e = d2.dot(d2);
  const f = d2.dot(r);
  const epsilon = 1e-15;
  let s: number;
  let t: number;
  if (a <= epsilon && e <= epsilon) return [p1.clone(), p2.clone()];
  if (a <= epsilon) {
    s = 0;
    t = THREE.MathUtils.clamp(f / e, 0, 1);
  } else {
    const c = d1.dot(r);
    if (e <= epsilon) {
      t = 0;
      s = THREE.MathUtils.clamp(-c / a, 0, 1);
    } else {
      const b = d1.dot(d2);
      const denom = a * e - b * b;
      s = denom > epsilon ? THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = THREE.MathUtils.clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = THREE.MathUtils.clamp((b - c) / a, 0, 1);
      }
    }
  }
  return [
    p1.clone().addScaledVector(d1, s),
    p2.clone().addScaledVector(d2, t),
  ];
}

function nearestTrianglePair(
  first: OrnamentTriangle[], second: OrnamentTriangle[], cutoff: number,
): { p: THREE.Vector3; q: THREE.Vector3; distSq: number } | null {
  const capSq = cutoff * cutoff;
  let bestSq = capSq;
  let best: { p: THREE.Vector3; q: THREE.Vector3; distSq: number } | null = null;
  const consider = (p: THREE.Vector3, q: THREE.Vector3) => {
    const distSq = p.distanceToSquared(q);
    if (distSq < bestSq) {
      bestSq = distSq;
      best = { p: p.clone(), q: q.clone(), distSq };
    }
  };
  for (const t1 of first) {
    for (const t2 of second) {
      const dx = Math.max(0, t1.min.x - t2.max.x, t2.min.x - t1.max.x);
      const dy = Math.max(0, t1.min.y - t2.max.y, t2.min.y - t1.max.y);
      const dz = Math.max(0, t1.min.z - t2.max.z, t2.min.z - t1.max.z);
      if (dx * dx + dy * dy + dz * dz >= bestSq) continue;
      for (const p of [t1.a, t1.b, t1.c]) consider(p, closestPointOnTriangle(p, t2.a, t2.b, t2.c));
      for (const p of [t2.a, t2.b, t2.c]) consider(closestPointOnTriangle(p, t1.a, t1.b, t1.c), p);
      const e1: [THREE.Vector3, THREE.Vector3][] = [[t1.a, t1.b], [t1.b, t1.c], [t1.c, t1.a]];
      const e2: [THREE.Vector3, THREE.Vector3][] = [[t2.a, t2.b], [t2.b, t2.c], [t2.c, t2.a]];
      for (const [a, b] of e1) {
        for (const [c, d] of e2) {
          const [pa, pb] = closestPointsOnSegments(a, b, c, d);
          consider(pa, pb);
        }
      }
    }
  }
  return best;
}

/**
 * Serpent reliefs are separate primitives. Re-seat any contact group of
 * detached cheek/eye/teeth/nostril/tongue parts that does not touch the head
 * shell: translate the whole group rigidly by the shortest vector from its
 * closest point to the closest point on the head, plus a small embed depth.
 * Groups that are already anchored are left untouched, so the carving keeps
 * its existing surface detail.
 */
function seatDetachedSerpentReliefs(
  headParts: THREE.BufferGeometry[], targetParts: THREE.BufferGeometry[],
): void {
  const contactTolerance = .00085; // model units; screen tolerance is about .00092
  const embed = .0012;
  const heads = headParts.flatMap(ornamentTriangles);
  const targets = targetParts
    .map((geometry) => ({ geometry, tris: ornamentTriangles(geometry) }))
    .filter((part) => part.tris.length > 0);
  const parent = targets.map((_, index) => index);
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    let cursor = x;
    while (parent[cursor] !== cursor) {
      const next = parent[cursor];
      parent[cursor] = root;
      cursor = next;
    }
    return root;
  };
  const union = (x: number, y: number) => {
    const rx = find(x);
    const ry = find(y);
    if (rx !== ry) parent[ry] = rx;
  };
  for (let i = 0; i < targets.length; i++) {
    for (let j = i + 1; j < targets.length; j++) {
      if (nearestTrianglePair(targets[i].tris, targets[j].tris, contactTolerance)) union(i, j);
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < targets.length; i++) {
    const root = find(i);
    const group = groups.get(root);
    if (group) group.push(i);
    else groups.set(root, [i]);
  }
  for (const indices of groups.values()) {
    const groupTris = indices.flatMap((index) => targets[index].tris);
    if (nearestTrianglePair(groupTris, heads, contactTolerance)) continue;
    const nearest = nearestTrianglePair(groupTris, heads, 1.5);
    if (!nearest) continue;
    const distance = Math.sqrt(nearest.distSq);
    if (distance < 1e-9) continue;
    const scale = (distance + embed) / distance;
    const dx = (nearest.q.x - nearest.p.x) * scale;
    const dy = (nearest.q.y - nearest.p.y) * scale;
    const dz = (nearest.q.z - nearest.p.z) * scale;
    for (const index of indices) targets[index].geometry.translate(dx, dy, dz);
  }
}

export function buildChichenItza(ctx: ArchitectureBuilderContext) {
  const limestone = stone(ctx, 0x87867b, .92, 0, 'masonry');
  const paleStone = stone(ctx, 0xa3a194, .91, 0, 'masonry');
  const weathered = stone(ctx, 0x727166, .97, 0, 'masonry');
  const plaza = stone(ctx, 0x8d8264, .96, 0, 'sandstone');
  const interior = stone(ctx, 0x615e55, .97, 0, 'masonry');
  const serpentShadow = stone(ctx, 0x403d36, .96, 0, 'masonry');

  function mount(name: string, material: THREE.Material, pieces: THREE.BufferGeometry[],
    layer: 'foundation' | 'structure' | 'facade' | 'crown', move?: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone') {
    const mesh = bunch(ctx, material, pieces, layer, move, appearance);
    if (mesh) mesh.name = name;
    return mesh;
  }

  mount('Plaza / exhibit ground', plaza, [
    footprint([[-3.74, -3.68], [3.68, -3.62], [3.78, 3.80], [-3.60, 3.86]], .02, .065),
  ], 'foundation');

  for (let tier = 0; tier < ARCHIVE_PANEL_COUNTS.length; tier++) {
    const bottomFraction = tier / 9;
    const topFraction = (tier + 1) / 9;
    const y0 = CASTILLO_DATUM + CASTILLO_RISE * bottomFraction;
    const y1 = CASTILLO_DATUM + CASTILLO_RISE * topFraction;
    const h = y1 - y0;
    const faceBottom = THREE.MathUtils.lerp(CASTILLO_WIDTH / 2, TOP_TERRACE_RADIUS, bottomFraction) + (tier ? -.087 : 0);
    const faceTop = THREE.MathUtils.lerp(CASTILLO_WIDTH / 2, TOP_TERRACE_RADIUS, topFraction);
    const slope = (faceTop - faceBottom) / (h - .018);
    const bottomNotch = Math.min(faceBottom - .04, stairZ(bottomFraction) - .135);
    const topNotch = Math.min(faceTop - .04, stairZ(topFraction) - .135);
    const bottom = castilloPlan(faceBottom, bottomNotch);
    const top = castilloPlan(faceTop, topNotch);
    const notch = topNotch;
    const trimTop = castilloPlan(faceTop + .019, notch);
    const trimBottom = castilloPlan(faceTop + .036, notch);
    const move: Point = [0, .15 + tier * .18, 0];
    const wallZ = (y: number) => faceBottom + slope * (y - y0);
    const pitch = Math.atan(slope);

    mount(`Terrace ${tier + 1} / battered masonry and stair recesses`, limestone, [
      loftPlans(bottom, top, y0, y1 - .018),
      footprint(top, y1 - .018, .018),
    ], 'structure', move);
    // The 2023 aerial and the unrestored side elevation show that only the
    // north and west battered walls were relined in clean limestone; the
    // south and east walls are still rough, dark rubble masonry. A thin
    // weathered skin covers those two faces without changing the primary
    // plan or the existing measurement-based tier geometry.
    const skinBottom = castilloSectorPlans(faceBottom + .0035, bottomNotch);
    const skinTop = castilloSectorPlans(faceTop + .0035, topNotch);
    const weatheredSkin = [2, 3].map((facing) =>
      loftPlans(skinBottom[facing], skinTop[facing], y0, y1 - .018));
    const weatheredBodyMesh = mount(
      `Terrace ${tier + 1} / weathered south-east masonry facing`,
      weathered, weatheredSkin, 'structure', move,
    );
    if (weatheredBodyMesh) weatheredBodyMesh.userData.weatheredFaces = ['south', 'east'];
    mount(`Terrace ${tier + 1} / projecting upper course`, paleStone, [
      loftPlans(trimBottom, trimTop, y1 - .041, y1),
    ], 'facade', move);
    // The 2023 reference reads as a pale overhanging cap with a continuous
    // dark necking line beneath it. A thin weathered bed gives the cornice
    // that undercut, instead of letting the bright cap meet the field directly.
    const bedY0 = y1 - .063;
    const bedY1 = y1 - .048;
    const bedFraction = (bedY1 - CASTILLO_DATUM) / CASTILLO_RISE;
    const bedNotch = Math.min(wallZ(bedY1) - .04, stairZ(bedFraction) - .135);
    mount(`Terrace ${tier + 1} / shadowed cornice bed`, weathered, [
      loftPlans(
        castilloPlan(wallZ(bedY0) + .007, bedNotch),
        castilloPlan(wallZ(bedY1) + .007, bedNotch),
        bedY0,
        bedY1,
      ),
    ], 'facade', move);

    const cleanFrames: THREE.BufferGeometry[] = [];
    const cleanFields: THREE.BufferGeometry[] = [];
    const residualPanels: THREE.BufferGeometry[] = [];
    for (const [side, angle] of FACINGS.entries()) {
      const restored = side === 0 || side === 1;
      const count = ARCHIVE_PANEL_COUNTS[tier];
      const left = RAIL_CENTRE + .088;
      const right = faceTop - .13;
      const width = (right - left) / count;
      const rowY = y0 + h * .49;
      for (const sign of [-1, 1]) {
        for (let panel = 0; panel < count; panel++) {
          const x = sign * (left + width * (panel + .50));
          const anchorZ = wallZ(rowY) - TABLERO_SEAT;
          // Tilting a vertical relief by the wall pitch shortens its vertical
          // extent by cos(pitch) and leaves the same mismatch in its bearing
          // plane. Divide Y by cos(pitch) first, so the panel lies parallel to
          // the batter with its intended vertical height and a constant seat.
          const place = (geometry: THREE.BufferGeometry) =>
            geometry.scale(1, 1 / Math.cos(pitch), 1).rotateX(pitch)
              .translate(x, rowY, anchorZ).rotateY(angle);
          if (restored) {
            const w = width * TABLERO_WIDTH_FRACTION;
            const outer: Plan[] = [
              [-w, TABLERO_BOTTOM], [w, TABLERO_BOTTOM],
              [w, TABLERO_TOP], [-w, TABLERO_TOP],
            ];
            const inner: Plan[] = [
              [-w + TABLERO_BORDER, TABLERO_BOTTOM + TABLERO_BORDER],
              [w - TABLERO_BORDER, TABLERO_BOTTOM + TABLERO_BORDER],
              [w - TABLERO_BORDER, TABLERO_TOP - TABLERO_BORDER],
              [-w + TABLERO_BORDER, TABLERO_TOP - TABLERO_BORDER],
            ];
            cleanFrames.push(place(frameWithHole(outer, inner, TABLERO_FRAME_DEPTH)));
            // The field closes the frame aperture from behind, leaving a
            // measurable recess, and carries a shallow carved tablet rather
            // than the old flat, bright block.
            const fieldW = w - TABLERO_BORDER + .004;
            const fieldBottom = TABLERO_BOTTOM + TABLERO_BORDER - .004;
            const fieldTop = TABLERO_TOP - TABLERO_BORDER + .004;
            cleanFields.push(place(box(fieldW * 2, fieldTop - fieldBottom, TABLERO_FIELD_DEPTH,
              0, (fieldTop + fieldBottom) / 2, TABLERO_FIELD_DEPTH / 2)));
            cleanFields.push(place(box(fieldW * 1.16, (fieldTop - fieldBottom) * .56, .006,
              0, (fieldTop + fieldBottom) / 2, TABLERO_FIELD_DEPTH + .003)));
          } else {
            const eroded = side === 2 && sign < 0 && tier < 6;
            const reliefHeight = eroded ? .004 : .013;
            const w = width * (eroded ? .32 : .41);
            // Only the weathered south/east edges keep the broken, residual
            // profiles: the 2023 photo shows those panels losing their frames.
            const panelShape: Plan[] = [
              [-w, .114], [w, .114], [w, .038], [w * .85, .038], [w * .85, -.080],
              [-w * .85, -.080], [-w * .85, .038], [-w, .038],
            ];
            const erodedProfile: Plan[] = [[-w,.085],[w,.090],[w*.84,.044],[w*.42,.024],[-w*.77,.029]];
            residualPanels.push(place(relief(eroded ? erodedProfile : panelShape, reliefHeight + .005)));
          }
        }
      }
    }
    const tableroBays = RESTORED_SIDES * 2 * ARCHIVE_PANEL_COUNTS[tier];
    const frameMesh = mount(`Terrace ${tier + 1} / restored tablero frames`, paleStone,
      cleanFrames, 'facade', move);
    const fieldMesh = mount(`Terrace ${tier + 1} / recessed tablero fields`, weathered,
      cleanFields, 'facade', move);
    for (const mesh of [frameMesh, fieldMesh]) {
      if (!mesh) continue;
      mesh.userData.tableroBays = tableroBays;
      mesh.userData.tableroFrameDepth = TABLERO_FRAME_DEPTH;
      mesh.userData.tableroFieldDepth = TABLERO_FIELD_DEPTH;
      mesh.userData.tableroReliefDepth = TABLERO_FIELD_DEPTH + .006;
      mesh.userData.tableroWidthFraction = TABLERO_WIDTH_FRACTION;
    }
    // Surviving tablero patches on the unrestored south/east faces still read
    // as lighter surviving facings against the darker rubble wall.
    mount(`Terrace ${tier + 1} / weathered panel courses`, limestone, residualPanels, 'facade', move);
  }

  for (const [side, a] of FACINGS.entries()) {
    const treads: THREE.BufferGeometry[][] = [[], []];
    const count = 91;
    const run = (STAIR_START - STAIR_END) / count;
    const rise = CASTILLO_RISE / count;
    for (let n = 0; n < count; n++) {
      const z = STAIR_START - (n + .5) * run;
      const y = CASTILLO_DATUM + (n + 1) * rise;
      const pieces = treads[Math.floor(variation(n * 17 + side * 41) * 2)];
      pieces.push(box(STAIR_CLEAR_WIDTH, rise + .061, run + .001, 0, y - (rise + .061) / 2, z).rotateY(a));
    }

    const stairFill: Plan[] = [
      [STAIR_START, CASTILLO_DATUM], [STAIR_END-.20, CASTILLO_DATUM],
      [STAIR_END-.20, CASTILLO_TEMPLE-.025], [STAIR_END, CASTILLO_TEMPLE-.025],
    ];
    const backingWidth = STAIR_CLEAR_WIDTH - .028;
    const backing = relief(stairFill, backingWidth).rotateY(-Math.PI / 2)
      .translate(backingWidth / 2, 0, 0).rotateY(a);
    const rails: THREE.BufferGeometry[] = [];
    for (const x of [-RAIL_CENTRE, RAIL_CENTRE]) {
      const crown: Plan[] = side < 2
        ? [[STAIR_END - .023, CASTILLO_TEMPLE + .029]]
        : [.14, .27, .38, .55, .67, .82, .93, 1].map((fraction, index) => [
            stairZ(fraction),
            CASTILLO_DATUM + CASTILLO_RISE * fraction + .043 -
              variation(side * 47 + index * 7 + (x > 0 ? 3 : 0)) * .037,
          ]);
      const alfarda: Plan[] = [
        [STAIR_END - .023, CASTILLO_TEMPLE - .061],
        [STAIR_START + .015, CASTILLO_DATUM],
        [STAIR_START + .015, CASTILLO_DATUM + .062],
        ...crown,
      ];
      rails.push(relief(alfarda, .151).rotateY(-Math.PI / 2).translate(x + .0755, 0, 0).rotateY(a));
    }
    const [dx,dz] = rotate([0, 1.02], a);
    const move: Point = [dx, .26, dz];
    const direction = ['North','West','South','East'][side];
    mount(`${direction} / 91 exposed stair treads`, side < 2 ? limestone : weathered, treads[0], 'facade', move);
    mount(`${direction} / stair stone variations`, side < 2 ? paleStone : limestone, treads[1], 'facade', move);
    mount(`${direction} / alfardas and stair backing`, side < 2 ? paleStone : weathered,
      [backing, ...rails], 'facade', move);
  }

  const headStone: THREE.BufferGeometry[] = [];
  const carving: THREE.BufferGeometry[] = [];
  const serpentInlay: THREE.BufferGeometry[] = [];
  const serpentCrest: THREE.BufferGeometry[] = [];
  for (const x of [-RAIL_CENTRE, RAIL_CENTRE]) {
    const z = 3.477 + (x > 0 ? .016 : 0);
    const scale = x > 0 ? 1 : .91;
    headStone.push(serpentStone(SERPENT_SKULL, x, z, scale), serpentStone(SERPENT_JAW, x, z, scale));
    headStone.push(loftPlans(
      [[x-.084,z+.130],[x+.090,z+.127],[x+.080,z+.281],[x-.045,z+.306]],
      [[x-.076,z+.132],[x+.075,z+.136],[x+.068,z+.268],[x-.038,z+.292]],
      CASTILLO_DATUM + .009, CASTILLO_DATUM + .048,
    ));
    for (const sign of [-1,1]) {
      carving.push(...serpentCheek(x, sign, z));
      carving.push(sphere(.045, 0, 0, 0, 14, 9).scale(.58,.45,1.31).translate(x + sign * .082, CASTILLO_DATUM + scale * .243, z - .020));
      serpentInlay.push(
        sphere(.014, 0, 0, 0, 10, 7).scale(.72, .46, 1.16)
          .translate(x + sign * .100, CASTILLO_DATUM + scale * .247, z - .013),
        sphere(.008, 0, 0, 0, 8, 6).scale(1.25, .72, .75)
          .translate(x + sign * .041, CASTILLO_DATUM + scale * .174, z + .157),
        box(.030, .010, .074, x + sign * .046, CASTILLO_DATUM + scale * .100, z + .187),
      );
      for (const tooth of [-1, 0, 1]) {
        carving.push(bar(
          [x + sign * (.030 + tooth * .020), CASTILLO_DATUM + scale * .090, z + .185],
          [x + sign * (.034 + tooth * .022), CASTILLO_DATUM + scale * .146, z + .174],
          .0048, .0060,
        ));
      }
      for (let feather = 0; feather < 3; feather++) {
        const fx = x + sign * (.035 + feather * .043);
        serpentCrest.push(
          sphere(.050, 0, 0, 0, 10, 7).scale(1.20, .30, .52)
            .translate(fx, CASTILLO_DATUM + scale * (.174 + feather * .030), z - .168),
          bar(
            [fx - .035, CASTILLO_DATUM + scale * .152, z - .158],
            [fx + .033, CASTILLO_DATUM + scale * (.196 + feather * .026), z - .170],
            .0065, .010,
          ),
        );
      }
      for (const [i, end] of [[0,.152],[1,.177],[2,.199]]) {
        const line = CASTILLO_DATUM + end;
        carving.push(bar([x + sign * .092,line,z-.110], [x + sign * .116,line-.031+i*.01,z-.037],.010,.014));
      }
    }
  }
  // A04 (1839-41) gives each stair-foot serpent head a length of 3 m. The
  // assembled head groups span 4.372 m in z (3.287..3.799); compress only z
  // about the north stair foot (z=3.43) so the pair stays seated on the alfarda.
  const stairHeadZScale = 3.0 / 4.372;
  for (const piece of [...headStone, ...carving, ...serpentInlay, ...serpentCrest]) {
    piece.translate(0, 0, -STAIR_START).scale(1, 1, stairHeadZScale).translate(0, 0, STAIR_START);
  }
  // Several eye sockets, nostrils, tongues and small teeth bars were modelled
  // with fixed offsets that do not lie on the serpentStone ellipsoid. Create
  // the same contact groups the scanner sees and seat only the groups that do
  // not touch either head; already-anchored carving keeps its placement.
  seatDetachedSerpentReliefs(headStone, [...carving, ...serpentInlay]);
  mount('North / two feathered serpent heads and open jaws', paleStone, headStone, 'facade', [0,.26,1.02]);
  mount('North / serpent cheeks, eyes and feather relief', limestone, carving, 'facade', [0,.26,1.02]);
  mount('North / serpent eye sockets, nostrils and tongues', serpentShadow, serpentInlay, 'facade', [0,.26,1.02], 'recess');
  mount('North / serpent feather collars and incised ribs', paleStone, serpentCrest, 'facade', [0,.26,1.02]);

  const ty = CASTILLO_TEMPLE;
  const top = CASTILLO_TOP;
  const templeLift: Point = [0, 2.38, 0];
  const scaleTemplePlan = (pieces: THREE.BufferGeometry[]) =>
    pieces.map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE));
  const templeBody: THREE.BufferGeometry[] = [];
  const doorwayLedges: THREE.BufferGeometry[] = [];
  // Four outer accesses. The north portico is wider and opens toward a recessed
  // partition with its own passage. Side/rear doors open into the inner room.
  for (const [side, a] of FACINGS.entries()) {
    const door = side === 0 ? NORTH_DOOR : SIDE_DOOR;
    const jamb = (1.60 - door) / 2;
    const lintelY = side === 0 ? ty + .300 : ty + .235;
    for (const sign of [-1,1]) {
      templeBody.push(box(jamb + .058, lintelY - ty, .212,
        sign * (door / 2 + jamb / 2), (lintelY + ty) / 2, .682).rotateY(a));
    }
    const lintelH = ty + .358 - lintelY;
    templeBody.push(box(1.64, lintelH, .212, 0, lintelY + lintelH / 2, .682).rotateY(a));
    doorwayLedges.push(box(door + .028, .022, .244, 0, ty + .011, .697).rotateY(a));
  }
  for (const side of [-1,1]) {
    templeBody.push(box(.46, .313, .121, side * .34, ty + .1565, .182));
  }
  templeBody.push(box(.24, .061, .121, 0, ty + .284, .182));
  const templeMesh = mount('Temple / four passages, lintels and interior partition', limestone,
    scaleTemplePlan(templeBody), 'crown', templeLift);
  if (templeMesh) {
    templeMesh.userData.planScale = TEMPLE_PLAN_SCALE;
    templeMesh.userData.topTerraceWidth = TOP_TERRACE_RADIUS * 2;
    templeMesh.userData.northDoorWidth = NORTH_DOOR;
    templeMesh.userData.outerDoorWidths = [NORTH_DOOR, SIDE_DOOR, SIDE_DOOR, SIDE_DOOR];
    templeMesh.userData.serpentColumnCount = 2;
    templeMesh.userData.serpentColumnCentres = [-SERPENT_COLUMN, SERPENT_COLUMN];
  }
  mount('Temple / thresholds', paleStone, scaleTemplePlan(doorwayLedges), 'crown', templeLift);
  mount('Temple / interior floor', interior,
    scaleTemplePlan([box(1.46, .026, 1.46, 0, ty + .013, 0)]), 'crown', templeLift);

  // Large ashlar courses are still legible on the lower temple walls in the
  // north-west high-resolution view: two/three shallow joints flank each
  // doorway and one continuous course runs above the lintel. Use thin recessed
  // shadow lines (kept well clear of every doorway ray) instead of the old
  // monolithic wall.
  const wallCourses: THREE.BufferGeometry[] = [];
  for (const [side, a] of FACINGS.entries()) {
    const door = side === 0 ? NORTH_DOOR : SIDE_DOOR;
    const jamb = (1.60 - door) / 2;
    const lintelY = side === 0 ? ty + .300 : ty + .235;
    for (const sign of [-1, 1]) {
      const centreX = sign * (door / 2 + jamb / 2);
      for (const offset of [.070, .136, .202]) {
        wallCourses.push(box(jamb - .028, .006, .014, centreX, ty + offset, .785).rotateY(a));
      }
    }
    const courseY = ty + ((lintelY - ty + .031) + .420) / 2;
    wallCourses.push(box(1.60, .006, .014, 0, courseY, .785).rotateY(a));
  }
  mount('Temple / ashlar wall course joints', weathered,
    scaleTemplePlan(wallCourses), 'crown', templeLift);

  const templeRoof = mount('Temple / continuous flat roof and double cornice', paleStone, [
    box(1.72, .038, 1.72, 0, ty + .366, 0),
    box(1.66, .047, 1.66, 0, ty + .411, 0),
    box(1.79, .038, 1.79, 0, top - .107, 0),
    box(1.72, .087, 1.72, 0, top - .0435, 0),
  ].map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE)
    .scale(TEMPLE_ROOF_X_SCALE, 1, 1)), 'crown', templeLift);
  if (templeRoof) {
    templeRoof.userData.topTerraceWidth = TOP_TERRACE_RADIUS * 2;
    templeRoof.userData.planScale = TEMPLE_PLAN_SCALE;
    templeRoof.userData.outerWidthM = 15.11;
  }
  mount('Temple / upper stone frieze', limestone, [
    box(1.62, .150, 1.62, 0, ty + .501, 0),
  ].map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE)), 'crown', templeLift);
  // The 2023 aerial still shows four framed relief bays on each temple face,
  // separated by vertical stone strips. They sit between the two worn courses
  // that the old model kept as two thin interrupted lines without any field.
  const friezeFrames: THREE.BufferGeometry[] = [];
  const friezeFields: THREE.BufferGeometry[] = [];
  for (const [side, a] of FACINGS.entries()) {
    for (let panel = 0; panel < FRIEZE_PANEL_COUNT; panel++) {
      const x = (panel - (FRIEZE_PANEL_COUNT - 1) / 2) * FRIEZE_BAY_SPACING;
      const halfW = FRIEZE_HALF_WIDTH;
      const halfH = FRIEZE_HALF_HEIGHT;
      const borderX = .015;
      const borderY = .012;
      const outer: Plan[] = [[-halfW, -halfH], [halfW, -halfH], [halfW, halfH], [-halfW, halfH]];
      const inner: Plan[] = [
        [-halfW + borderX, -halfH + borderY], [halfW - borderX, -halfH + borderY],
        [halfW - borderX, halfH - borderY], [-halfW + borderX, halfH - borderY],
      ];
      friezeFrames.push(frameWithHole(outer, inner, .016).translate(x, ty + .505, .812).rotateY(a));
      // North outer west bay: the carved facing has fallen away inside a
      // surviving frame. Leave the field and tablet out so the rubble infill
      // below is seen in a real recess instead of behind a carved panel.
      if (side === 0 && panel === FRIEZE_PANEL_COUNT - 1) continue;
      friezeFields.push(box((halfW - borderX + .004) * 2, (halfH - borderY + .004) * 2, .008,
        x, ty + .505, .816).rotateY(a));
      friezeFields.push(box((halfW - borderX) * .92, (halfH - borderY) * .60, .005,
        x, ty + .505, .824).rotateY(a));
    }
  }
  const friezeMounts: Array<[string, THREE.Material, THREE.BufferGeometry[]]> = [
    ['Temple / four-sided frieze panel frames', paleStone, friezeFrames],
    // The high-resolution north view shows these panels are sunken carved
    // limestone rather than dark voids: keep the field near the frame tone.
    ['Temple / recessed frieze fields', limestone, friezeFields],
  ];
  for (const [name, material, pieces] of friezeMounts) {
    const mesh = mount(name, material, scaleTemplePlan(pieces), 'crown', templeLift);
    if (mesh) {
      mesh.userData.friezePanels = FRIEZE_PANEL_COUNT * FACINGS.length;
      mesh.userData.friezeFrameDepth = .016;
      mesh.userData.friezeFieldDepth = .008;
    }
  }
  // The rightmost north frieze panel has lost its facing; the exposed core is
  // a patch of small rubble blocks rather than an intact carved field.
  const friezeCores: THREE.BufferGeometry[] = [];
  const coreX = (FRIEZE_PANEL_COUNT - 1) / 2 * FRIEZE_BAY_SPACING;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const jitter = variation(row * 13 + col * 7) * .006;
      friezeCores.push(box(.052, .019, .006 + jitter * .5,
        coreX + (col - 2) * .056, ty + .505 + (row - 1) * .0225,
        .813 + jitter * .3));
    }
  }
  const coreMesh = mount('Temple / north frieze lost facing and rubble core', limestone,
    scaleTemplePlan(friezeCores), 'crown', templeLift);
  if (coreMesh) coreMesh.userData.friezeLostPanel = 'north / outer right';
  mount('Temple / low roof parapet', paleStone, [
    box(1.64, .030, .052, 0, top + .015, .835),
    box(1.64, .030, .052, 0, top + .015, -.835),
    box(.052, .030, 1.64, .835, top + .015, 0),
    box(.052, .030, 1.64, -.835, top + .015, 0),
  ].map((geometry) => geometry.scale(TEMPLE_PLAN_SCALE, 1, TEMPLE_PLAN_SCALE)), 'crown', templeLift);
  // Broken merlon stubs punctuate the low parapet on the north and west roof
  // edges in the high-resolution elevation (the parapet itself stays intact).
  const merlonStubs: THREE.BufferGeometry[] = [];
  for (const [x, length, height] of [[-.60, .10, .035], [-.18, .085, .045],
    [.26, .095, .030], [.62, .075, .038]] as const) {
    merlonStubs.push(box(length, height, .040, x, top + .030 + height / 2, .835));
  }
  for (const [z, length, height] of [[-.58, .085, .035], [-.10, .10, .04],
    [.47, .08, .032]] as const) {
    merlonStubs.push(box(.040, height, length, -.835, top + .030 + height / 2, z));
  }
  const merlonMesh = mount('Temple / broken roof merlon stubs', paleStone,
    scaleTemplePlan(merlonStubs), 'crown', templeLift);
  if (merlonMesh) merlonMesh.userData.merlonStubs = 7;

  // 0.70 m shaft diameter, about 2.50 m of surviving column. The missing
  // heads are omitted from the portico; they are distinct from the stair sculptures.
  const columnRadius = CASTILLO_WIDTH / 55.5 * .35 / TEMPLE_PLAN_SCALE;
  const shaftHeight = CASTILLO_WIDTH / 55.5 * 2.50;
  const pairedPosts: THREE.BufferGeometry[] = [];
  for (const x of [-SERPENT_COLUMN, SERPENT_COLUMN]) {
    const base = ty + .018;
    pairedPosts.push(lathe([
      [columnRadius*.83,base],[columnRadius,base+.035],[columnRadius*.98,base+.077],
      [columnRadius*.91,base+.083],[columnRadius*.98,base+.091],[columnRadius*.99,base+.168],
      [columnRadius*.90,base+.177],[columnRadius*.94,base+.190],[columnRadius*.89,base+shaftHeight],
    ], x, 0, .736, 18));
    const upper: Plan[] = [
      [-.064,-.059],[.048,-.060],[.066,-.033],[.062,.049],[-.015,.064],[-.060,.035],
    ];
    pairedPosts.push(footprint(upper, ty+.236, .078).translate(x,0,.720));
  }
  pairedPosts.push(
    serpentStone([[-.044,.030,.001,.071],[-.008,.036,.001,.086],[.025,.027,.001,.063],
      [.050,.009,.003,.033]], -SERPENT_COLUMN, .762, .82).translate(0,ty-CASTILLO_DATUM+.018,0),
  );
  const columnMesh = mount('Temple / two surviving serpent column shafts', paleStone,
    scaleTemplePlan(pairedPosts), 'crown', templeLift);
  if (columnMesh) {
    columnMesh.userData.serpentColumns = 2;
    columnMesh.userData.shaftDiameterM = columnRadius * TEMPLE_PLAN_SCALE * 2
      * CASTILLO_METRES_PER_UNIT;
    columnMesh.userData.shaftHeightM = shaftHeight * 55.5 / CASTILLO_WIDTH;
    columnMesh.userData.shaftCentres = [-SERPENT_COLUMN, SERPENT_COLUMN];
  }

  const trim: THREE.BufferGeometry[] = [];
  const lintels: THREE.BufferGeometry[] = [];
  for (const [side, a] of FACINGS.entries()) {
    const cornerLengths = side === 2 ? [-1,1] : [-1,0,1];
    for (const sign of cornerLengths) {
      // Panel borders survive as shallow interrupted runs, with the central
      // north carving above the lintel mostly worn away.
      trim.push(box(.326, .017, .024, sign * .42, ty + .443, .815).rotateY(a));
      trim.push(box(.29, .015, .019, sign * .42, ty + .563, .817).rotateY(a));
    }
    const opening = side === 0 ? NORTH_DOOR : SIDE_DOOR;
    lintels.push(box(opening, .031, .035, 0, ty + (side === 0 ? .315 : .251), .794).rotateY(a));
  }
  mount('Temple / worn frieze courses and lintel edges', weathered,
    scaleTemplePlan([...trim,...lintels]), 'crown', templeLift);
}
