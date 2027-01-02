import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  lathe,
  sphere,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 47. ORIENTAL PEARL RADIO & TELEVISION TOWER (东方明珠广播电视塔)
 * Built 1991–1994 (East China Architectural Design & Research Institute, Jiang Huancheng),
 * including the 2009 cantilevered transparent glass skywalk at 259 m.
 *
 * Orientation & scale (matches Shanghai Tower):
 * - 1 m = 0.015 world units -> total height 468.0 m = 7.020 u (y = 0 plaza datum).
 * - +Z (theta = 0 deg) faces the front fan-shaped entrance canopy & 0 deg slanted leg.
 * - Polar coords: (x, z) = (r * sin(theta), r * cos(theta)).
 * - 3-fold symmetry staggered 60 deg:
 *   - Slanted legs (Ø7 m), silver node spheres (Ø11.6 m) & inner return struts: 0°, 120°, 240°.
 *   - Vertical shafts (Ø9 m, circumradius 11.2 m): 60°, 180°, 300°.
 */
export const OPT_UNIT = 0.015;
const M = (metres: number) => metres * OPT_UNIT;

const LEG_ANGLES = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
const SHAFT_ANGLES = [Math.PI / 3, Math.PI, (5 * Math.PI) / 3];

const PODIUM_R = M(79.2); // Ø158.4 m
const PODIUM_H = M(11.0);
const HALL_R = M(30.0); // Ø60 m
const HALL_H = M(14.0);

const SHAFT_CIRCUM_R = M(11.2); // clear of Ø12 m hotel spheres & cleanly inside both main spheres
const SHAFT_R = M(4.5); // Ø9 m
const SHAFT_TOP_Y = M(286.0);

const LEG_R = M(3.5); // Ø7 m
const LEG_INTERSECT_Y = 93.0; // metres, axis meeting point
const LEG_TOP_Y = M(82.0); // tucked well inside lower sphere

const NODE_SPHERE_Y = 36.5; // metres (clearly below concrete tie-beam ring 1 at 46.5 m)
const NODE_SPHERE_R = M(5.8); // Ø11.6 m
const RETURN_STRUT_R = M(2.25); // Ø4.5 m
const RETURN_LAND_R = M(11.5);
const RETURN_LAND_Y = M(11.0);

const LOWER_CENTER_Y = 93.0;
const LOWER_R = 25.0; // Ø50 m (68..118 m)

const UPPER_CENTER_Y = 272.5;
const UPPER_R = 22.5; // Ø45 m (250..295 m)

const CAPSULE_CENTER_Y = 342.0;
const CAPSULE_R = 8.0; // Ø16 m (334..350 m)

const HOTEL_LEVELS_M = [143, 164, 186, 208, 230] as const;
const HOTEL_SPHERE_R = M(6.0); // Ø12 m
const TIE_BEAM_RING1_Y = 46.5;
const TIE_BEAM_RING2_Y = 123.0;

const TOTAL_H = M(468.0); // 7.020 u

/** Slanted leg centerline radius at elevation y (metres). */
function legRadiusM(yM: number): number {
  return (LEG_INTERSECT_Y - yM) / Math.sqrt(3);
}

/** Sphere outer radius (metres) at given elevation yM. */
function sphereRadiusAtYM(centerYM: number, radiusM: number, yM: number): number {
  const dy = THREE.MathUtils.clamp(yM - centerYM, -radiusM * 0.999, radiusM * 0.999);
  return Math.sqrt(Math.max(0.01, radiusM * radiusM - dy * dy));
}

/** Polar to XZ helper (theta=0 is +Z, theta=90deg is +X). */
function polar(r: number, theta: number): [number, number] {
  return [r * Math.sin(theta), r * Math.cos(theta)];
}

/** Sphere surface point in world units (metres -> u). */
function spherePt(centerYM: number, radiusM: number, yM: number, theta: number, radOffsetM = 0): Point {
  const r = M(sphereRadiusAtYM(centerYM, radiusM, yM) + radOffsetM);
  const [x, z] = polar(r, theta);
  return [x, M(yM), z];
}

/** Flatten procedural PBR noise locally so smooth concrete/aluminum/glass stay crisp. */
function calmPbr(
  mat: THREE.MeshStandardMaterial,
  scale = 180.0,
  bump = 0.0,
  roughVar = 0.015,
  albedoVar = 0.01,
) {
  const u = mat.userData?.pbrUniforms as Record<string, { value: number }> | undefined;
  if (!u) return;
  if (u.uPbrScale) u.uPbrScale.value = scale;
  if (u.uPbrBumpStrength) u.uPbrBumpStrength.value = bump;
  if (u.uPbrAlbedoVar) u.uPbrAlbedoVar.value = albedoVar;
  if (u.uPbrRoughVar) u.uPbrRoughVar.value = roughVar;
  if (u.uPbrMetalVar) u.uPbrMetalVar.value = 0.0;
  if (u.uPbrCavityStrength) u.uPbrCavityStrength.value = 0.0;
}

/**
 * Horizontal-cut slanted tube with true circular cross-section perpendicular to axis,
 * clipped strictly flat at y = p0[1] and y = p1[1] so nothing protrudes below ground.
 */
function horizontalClippedTube(
  p0: Point,
  p1: Point,
  radius: number,
  segments = 24,
  capBottom = true,
  capTop = true,
): THREE.BufferGeometry {
  const a = new THREE.Vector3(...p0);
  const b = new THREE.Vector3(...p1);
  const axis = b.clone().sub(a);
  const dir = axis.clone().divideScalar(Math.max(axis.length(), 1e-6));

  const up = new THREE.Vector3(0, 1, 0);
  let u = new THREE.Vector3().crossVectors(up, dir);
  if (u.lengthSq() < 1e-6) u = new THREE.Vector3(1, 0, 0);
  u.normalize();
  const v = new THREE.Vector3().crossVectors(dir, u).normalize();

  const slicePoint = (base: THREE.Vector3, planeY: number, ang: number): THREE.Vector3 => {
    const radialOffset = u
      .clone()
      .multiplyScalar(Math.cos(ang) * radius)
      .addScaledVector(v, Math.sin(ang) * radius);
    const p = base.clone().add(radialOffset);
    const k = (planeY - p.y) / dir.y;
    return p.addScaledVector(dir, k);
  };

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const ang = (i / segments) * Math.PI * 2;
    const bot = slicePoint(a, p0[1], ang);
    const top = slicePoint(b, p1[1], ang);
    positions.push(bot.x, bot.y, bot.z, top.x, top.y, top.z);
  }
  for (let i = 0; i < segments; i++) {
    const i0 = i * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i0 + 3;
    indices.push(i0, i2, i1, i1, i2, i3);
  }
  if (capBottom) {
    const cIdx = positions.length / 3;
    positions.push(p0[0], p0[1], p0[2]);
    for (let i = 0; i < segments; i++) {
      indices.push(cIdx, (i + 1) * 2, i * 2);
    }
  }
  if (capTop) {
    const cIdx = positions.length / 3;
    positions.push(p1[0], p1[1], p1[2]);
    for (let i = 0; i < segments; i++) {
      indices.push(cIdx, i * 2 + 1, (i + 1) * 2 + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Fan-shaped annular wedge slab in XZ plane with optional sloped inner-to-outer roof. */
function fanWedgeSlab(
  rInner: number,
  rOuter: number,
  halfArcRad: number,
  yInnerBot: number,
  yInnerTop: number,
  yOuterBot: number,
  yOuterTop: number,
  thetaCenter = 0,
  arcSegs = 24,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= arcSegs; i++) {
    const t = i / arcSegs;
    const theta = thetaCenter - halfArcRad + t * halfArcRad * 2;
    const [ix, iz] = polar(rInner, theta);
    const [ox, oz] = polar(rOuter, theta);
    positions.push(
      ix, yInnerBot, iz,
      ix, yInnerTop, iz,
      ox, yOuterTop, oz,
      ox, yOuterBot, oz,
    );
  }
  for (let i = 0; i < arcSegs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    indices.push(a + 0, b + 0, b + 3, a + 0, b + 3, a + 3);
    indices.push(a + 3, b + 3, b + 2, a + 3, b + 2, a + 2);
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
  }
  indices.push(0, 3, 2, 0, 2, 1);
  const last = arcSegs * 4;
  indices.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Closed annular ring slab from rIn to rOut, yBot to yTop. */
function annularRing(
  rIn: number,
  rOut: number,
  yBot: number,
  yTop: number,
  segments = 48,
): THREE.BufferGeometry {
  const pts: Plan[] = [
    [rIn, yBot],
    [rOut, yBot],
    [rOut, yTop],
    [rIn, yTop],
    [rIn, yBot],
  ];
  return lathe(pts, 0, 0, 0, segments);
}

/** Smooth hollow ring torus-like hoop lying horizontally at y with minor radius tubeR. */
function horizontalHoop(radius: number, y: number, tubeR: number, radialSegs = 8, tubularSegs = 48): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(Math.max(0.002, radius), tubeR, radialSegs, tubularSegs);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/** Oriented cylindrical strut between p0 and p1. */
function strutCylinder(p0: Point, p1: Point, rBot: number, rTop = rBot, segs = 8): THREE.BufferGeometry {
  const a = new THREE.Vector3(...p0);
  const b = new THREE.Vector3(...p1);
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-6) return cylinder(rBot, rTop, 0.002, p0[0], p0[1], p0[2], segs);
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.divideScalar(len));
  const m = new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

/** Spherical latitude band lathe profile (in world units). */
function sphereBandLathe(
  centerYM: number,
  radiusM: number,
  yLowM: number,
  yHighM: number,
  radOffsetM = 0,
  latSteps = 8,
  segLon = 56,
): THREE.BufferGeometry {
  const pts: Plan[] = [];
  for (let i = 0; i <= latSteps; i++) {
    const yM = THREE.MathUtils.lerp(yLowM, yHighM, i / latSteps);
    const rM = sphereRadiusAtYM(centerYM, radiusM, yM) + radOffsetM;
    pts.push([M(Math.max(0.2, rM)), M(yM - centerYM)]);
  }
  return lathe(pts, 0, M(centerYM), 0, segLon);
}

/** Solid closed-shell spherical band with real radial wall thickness. */
function solidSphereBand(
  centerYM: number,
  radiusM: number,
  yLowM: number,
  yHighM: number,
  thicknessM = 1.6,
  radOffsetM = 0,
  latSteps = 6,
  segLon = 56,
): THREE.BufferGeometry {
  const pts: Plan[] = [];
  for (let i = 0; i <= latSteps; i++) {
    const yM = THREE.MathUtils.lerp(yLowM, yHighM, i / latSteps);
    const rM = sphereRadiusAtYM(centerYM, radiusM, yM) + radOffsetM;
    pts.push([M(Math.max(0.2, rM)), M(yM - centerYM)]);
  }
  for (let i = latSteps; i >= 0; i--) {
    const yM = THREE.MathUtils.lerp(yLowM, yHighM, i / latSteps);
    const rM = Math.max(0.2, sphereRadiusAtYM(centerYM, radiusM, yM) + radOffsetM - thicknessM);
    pts.push([M(rM), M(yM - centerYM)]);
  }
  pts.push(pts[0]);
  return lathe(pts, 0, M(centerYM), 0, segLon);
}

/**
 * Triangulated aluminum space-frame lattice covering a spherical band,
 * plus alternating-tone faceted glass panels cleanly lifted outward to prevent Z-fighting.
 */
function buildTriangulatedSphereBand(
  centerYM: number,
  radiusM: number,
  yLowM: number,
  yHighM: number,
  latRings: number,
  lonSegs: number,
  radOffsetM: number,
  ribWidthM: number,
  panelLiftM = 0.0,
): { ribs: THREE.BufferGeometry[]; altPanels: THREE.BufferGeometry[] } {
  const ribs: THREE.BufferGeometry[] = [];
  const altPanels: THREE.BufferGeometry[] = [];
  const w = M(ribWidthM);

  const ringPts = (row: number, offsetM: number): Point[] => {
    const t = row / latRings;
    const yM = THREE.MathUtils.lerp(yLowM, yHighM, t);
    const phase = (row % 2) * (Math.PI / lonSegs);
    const pts: Point[] = [];
    for (let j = 0; j < lonSegs; j++) {
      const theta = (j / lonSegs) * Math.PI * 2 + phase;
      pts.push(spherePt(centerYM, radiusM, yM, theta, offsetM));
    }
    return pts;
  };

  const rows: Point[][] = [];
  const panelRows: Point[][] = [];
  for (let r = 0; r <= latRings; r++) {
    rows.push(ringPts(r, radOffsetM));
    panelRows.push(ringPts(r, radOffsetM + panelLiftM));
  }

  for (let r = 0; r <= latRings; r++) {
    const cur = rows[r];
    for (let j = 0; j < lonSegs; j++) {
      const nxt = cur[(j + 1) % lonSegs];
      ribs.push(bar(cur[j], nxt, w, w * 1.15));
    }
  }

  for (let r = 0; r < latRings; r++) {
    const bot = rows[r];
    const top = rows[r + 1];
    const pBot = panelRows[r];
    const pTop = panelRows[r + 1];
    const even = r % 2 === 0;
    for (let j = 0; j < lonSegs; j++) {
      const b0 = bot[j];
      const b1 = bot[(j + 1) % lonSegs];
      const t0 = top[j];
      const t1 = top[(j + 1) % lonSegs];
      if (even) {
        ribs.push(bar(b0, t0, w * 0.9, w));
        ribs.push(bar(b1, t0, w * 0.9, w));
        if ((j + r) % 2 === 0) {
          altPanels.push(outwardTri(pBot[j], pBot[(j + 1) % lonSegs], pTop[j], centerYM));
        }
      } else {
        ribs.push(bar(b0, t0, w * 0.9, w));
        ribs.push(bar(b0, t1, w * 0.9, w));
        if ((j + r) % 2 === 0) {
          altPanels.push(outwardTri(pBot[j], pTop[(j + 1) % lonSegs], pTop[j], centerYM));
        }
      }
    }
  }
  return { ribs, altPanels };
}

/** Single faceted triangle with verified outward winding from sphere center. */
function outwardTri(a: Point, b: Point, c: Point, centerYM: number): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const vc = new THREE.Vector3(...c);
  const center = new THREE.Vector3(0, M(centerYM), 0);
  const mid = va.clone().add(vb).add(vc).divideScalar(3);
  const outDir = mid.sub(center).normalize();
  const n = vb.clone().sub(va).cross(vc.clone().sub(va));
  const verts =
    n.dot(outDir) >= 0
      ? [va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z]
      : [va.x, va.y, va.z, vc.x, vc.y, vc.z, vb.x, vb.y, vb.z];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

/** Circular recessed porthole bezel + dark glass disc seated flush onto a sphere surface. */
function spherePorthole(
  centerYM: number,
  radiusM: number,
  yM: number,
  theta: number,
  holeRadiusM = 0.72,
): { bezel: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  const pos = new THREE.Vector3(...spherePt(centerYM, radiusM, yM, theta, -0.04));
  const normal = pos.clone().sub(new THREE.Vector3(0, M(centerYM), 0)).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

  const bezel = new THREE.TorusGeometry(M(holeRadiusM), M(0.14), 6, 12);
  bezel.rotateX(Math.PI / 2);
  bezel.applyMatrix4(new THREE.Matrix4().compose(pos.clone().addScaledVector(normal, M(0.11)), q, new THREE.Vector3(1, 1, 1)));

  const glass = new THREE.CylinderGeometry(M(holeRadiusM * 0.94), M(holeRadiusM * 0.94), M(0.16), 12);
  glass.applyMatrix4(new THREE.Matrix4().compose(pos.clone().addScaledVector(normal, M(0.03)), q, new THREE.Vector3(1, 1, 1)));
  return { bezel, glass };
}

/** Named batch emitter matching project convention `oriental-pearl-tower:<name>`. */
function emit(
  ctx: ArchitectureBuilderContext,
  name: string,
  material: THREE.Material,
  geos: THREE.BufferGeometry[],
  layer: ArchLayer,
  explode: Point,
  appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
) {
  if (!geos.length) return;
  const mesh = bunch(ctx, material, geos, layer, explode, appearance);
  if (mesh) mesh.name = `oriental-pearl-tower:${name}`;
  return mesh;
}

/**
 * Build an explicitly upright horizontal rectangular beam from p0 to p1
 * with exact vertical height `verticalH` and horizontal thickness `horizW`
 * (avoids twist artifacts from BoxGeometry+setFromUnitVectors across 3-fold chords).
 */
function horizontalBeam(
  p0: Point,
  p1: Point,
  horizW: number,
  verticalH: number,
): THREE.BufferGeometry {
  const dx = p1[0] - p0[0];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dz);
  const g = new THREE.BoxGeometry(horizW, verticalH, Math.max(len, 1e-4));
  const yaw = Math.atan2(dx, dz);
  g.rotateY(yaw);
  g.translate((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5);
  return g;
}

/**
 * Build a slim Y-ended tie-beam ring connecting the three vertical shafts at elevation yM.
 * Uses explicitly upright horizontal beams so all 3 faces are 100% symmetric.
 */
function buildTieBeamRing(yM: number, heightM: number, widthM: number, flareAddM = 0.95): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const y = M(yM - heightM / 2);
  const h = M(heightM);
  const w = M(widthM);
  const yMid = y + h / 2;

  for (let i = 0; i < 3; i++) {
    const a = SHAFT_ANGLES[i];
    const b = SHAFT_ANGLES[(i + 1) % 3];
    const [ax, az] = polar(SHAFT_CIRCUM_R, a);
    const [bx, bz] = polar(SHAFT_CIRCUM_R, b);
    const vA = new THREE.Vector3(ax, yMid, az);
    const vB = new THREE.Vector3(bx, yMid, bz);
    const p0 = vA.clone().lerp(vB, 0.14);
    const p1 = vA.clone().lerp(vB, 0.86);
    out.push(horizontalBeam([p0.x, yMid, p0.z], [p1.x, yMid, p1.z], w, h));

    // Y-shaped flared gusset haunches hugging shaft sides
    const pHa = vA.clone().lerp(vB, 0.24);
    const pHb = vA.clone().lerp(vB, 0.76);
    out.push(horizontalBeam([p0.x, yMid, p0.z], [pHa.x, yMid, pHa.z], w * 1.24, h * 0.99));
    out.push(horizontalBeam([pHb.x, yMid, pHb.z], [p1.x, yMid, p1.z], w * 1.24, h * 0.99));

    // Collar wrapping each vertical shaft
    out.push(cylinder(SHAFT_R + M(flareAddM), SHAFT_R + M(flareAddM), h, ax, y, az, 22));
  }
  return out;
}

/** Build a cleanly offset, strictly symmetric horizontal recessed slot band along all 3 tie-beam faces. */
function buildTieBeamSlotBand(yM: number, heightM: number, widthM: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const yMid = M(yM);
  const h = M(heightM);
  const w = M(widthM);
  for (let i = 0; i < 3; i++) {
    const a = SHAFT_ANGLES[i];
    const b = SHAFT_ANGLES[(i + 1) % 3];
    const [ax, az] = polar(SHAFT_CIRCUM_R, a);
    const [bx, bz] = polar(SHAFT_CIRCUM_R, b);
    const vA = new THREE.Vector3(ax, yMid, az);
    const vB = new THREE.Vector3(bx, yMid, bz);
    const p0 = vA.clone().lerp(vB, 0.22);
    const p1 = vA.clone().lerp(vB, 0.78);
    out.push(horizontalBeam([p0.x, yMid, p0.z], [p1.x, yMid, p1.z], w, h));
  }
  return out;
}

export function buildOrientalPearlTower(ctx: ArchitectureBuilderContext) {
  // === Materials (Pass 3 Refined PBR Palette — calm concrete, dusty rose-plum glass, satin silver) ===
  const concrete = stone(ctx, 0xc0bab2, 0.80, 0.0, 'plaster');
  calmPbr(concrete, 240.0, 0.0, 0.015);

  const concreteSeam = stone(ctx, 0xa29c94, 0.86, 0.0, 'plaster');
  calmPbr(concreteSeam, 240.0, 0.0, 0.015);

  const silverMetal = stone(ctx, 0xc0c6ce, 0.34, 0.62, 'brushedMetal');
  calmPbr(silverMetal, 200.0, 0.0, 0.015);

  const silverSeam = stone(ctx, 0x9aa2ac, 0.38, 0.68, 'brushedMetal');
  calmPbr(silverSeam, 200.0, 0.0, 0.015);

  const latticeMetal = stone(ctx, 0xc9cfd6, 0.30, 0.70, 'brushedMetal');
  calmPbr(latticeMetal, 200.0, 0.0, 0.015);

  const magentaGlass = stone(ctx, 0x9e3c64, 0.22, 0.28, 'architecturalGlass');
  calmPbr(magentaGlass, 1200.0, 0.0, 0.0, 0.0);

  const magentaDarkGlass = stone(ctx, 0x77294a, 0.22, 0.30, 'architecturalGlass');
  calmPbr(magentaDarkGlass, 1200.0, 0.0, 0.0, 0.0);

  const coralBandGlass = stone(ctx, 0xc67c92, 0.22, 0.22, 'architecturalGlass');
  calmPbr(coralBandGlass, 1200.0, 0.0, 0.0, 0.0);

  const darkGlass = stone(ctx, 0x2c3e4d, 0.16, 0.32, 'architecturalGlass');
  calmPbr(darkGlass, 1200.0, 0.0, 0.0, 0.0);

  const skywalkGlass = stone(ctx, 0x8bb4c2, 0.10, 0.12, 'architecturalGlass');
  skywalkGlass.transparent = true;
  skywalkGlass.opacity = 0.42;
  skywalkGlass.side = THREE.DoubleSide;
  calmPbr(skywalkGlass, 1200.0, 0.0, 0.0, 0.0);

  const canopyGlass = stone(ctx, 0x6f98a8, 0.14, 0.14, 'architecturalGlass');
  canopyGlass.transparent = true;
  canopyGlass.opacity = 0.66;
  canopyGlass.side = THREE.DoubleSide;
  calmPbr(canopyGlass, 1200.0, 0.0, 0.0, 0.0);

  const plazaStone = stone(ctx, 0xaba69e, 0.86, 0.0, 'plaster');
  calmPbr(plazaStone, 180.0, 0.0, 0.02);

  const terraceGreen = stone(ctx, 0x3b503a, 0.90, 0.0, 'plaster');
  calmPbr(terraceGreen, 180.0, 0.0, 0.02);

  const terracePlum = stone(ctx, 0x563943, 0.88, 0.0, 'plaster');
  calmPbr(terracePlum, 180.0, 0.0, 0.02);

  const canopySteel = stone(ctx, 0x3b424b, 0.38, 0.70, 'wroughtIron');
  calmPbr(canopySteel, 180.0, 0.0, 0.015);

  const mastSteel = stone(ctx, 0x4b525c, 0.38, 0.72, 'wroughtIron');
  calmPbr(mastSteel, 180.0, 0.0, 0.015);

  const mastRadome = stone(ctx, 0xe4e8ee, 0.34, 0.10, 'plaster');
  calmPbr(mastRadome, 180.0, 0.0, 0.015);

  const mastBeacon = stone(ctx, 0xd8ecf4, 0.20, 0.20, 'architecturalGlass');
  calmPbr(mastBeacon, 1200.0, 0.0, 0.0, 0.0);

  // Night lighting hooks (matched to night.jpg — crisp cool-white uplights + vivid magenta spheres + cyan 412 m beacon)
  ctx.registerNightGlow(magentaGlass, 0xe83b84, 1.45, 0.04);
  ctx.registerNightGlow(magentaDarkGlass, 0xb82462, 1.20, 0.03);
  ctx.registerNightGlow(coralBandGlass, 0xff82b8, 1.60, 0.05);
  ctx.registerNightGlow(darkGlass, 0xffdda8, 1.15, 0.02);
  ctx.registerNightGlow(skywalkGlass, 0xdceeff, 0.85, 0.02);
  ctx.registerNightGlow(canopyGlass, 0xffdca0, 1.25, 0.02);
  ctx.registerNightGlow(concrete, 0xc2d6ff, 0.50, 0.0);
  ctx.registerNightGlow(silverMetal, 0xcfe2ff, 0.58, 0.0);
  ctx.registerNightGlow(latticeMetal, 0xdcebff, 0.62, 0.0);
  ctx.registerNightGlow(mastRadome, 0xe4f0ff, 0.90, 0.0);
  ctx.registerNightGlow(mastBeacon, 0x26e6ff, 4.20, 0.04);
  ctx.registerNightTint(concrete, 0xe0ebff);
  ctx.registerNightTint(silverMetal, 0xe6f0ff);
  ctx.registerNightTint(mastRadome, 0xeef5ff);

  // =========================================================================
  // c01: Stepped Circular Podium, Hall Drum & Open Fan-Shaped Glass Canopy
  // =========================================================================
  const podiumGeos: THREE.BufferGeometry[] = [];
  // Outer retaining curb & ground apron (Ø158.4 m) — clean non-overlapping outer wall
  podiumGeos.push(cylinder(PODIUM_R, PODIUM_R - M(1.0), M(1.85), 0, 0, 0, 72));
  podiumGeos.push(annularRing(PODIUM_R - M(2.4), PODIUM_R - M(0.15), M(1.85), M(2.55), 72));
  // Tier 1 paved walkway & base mound
  podiumGeos.push(cylinder(M(74.8), M(69.5), M(1.4), 0, M(1.85), 0, 72));
  // Tier 2 sloped rise (pulled well back so fan canopy floats cleanly in open air)
  podiumGeos.push(cylinder(M(68.0), M(44.5), M(2.8), 0, M(3.25), 0, 64));
  // Upper circular ring deck & central hall plinth
  podiumGeos.push(cylinder(M(43.5), M(35.0), M(3.0), 0, M(6.05), 0, 64));
  podiumGeos.push(cylinder(M(34.5), M(32.5), PODIUM_H - M(9.05), 0, M(9.05), 0, 64));
  // Central Ø60 m zero-meter hall drum
  podiumGeos.push(cylinder(HALL_R + M(1.6), HALL_R + M(1.2), M(1.6), 0, PODIUM_H, 0, 48));
  podiumGeos.push(cylinder(HALL_R, HALL_R, HALL_H - PODIUM_H - M(1.6), 0, PODIUM_H + M(1.6), 0, 48));
  podiumGeos.push(cylinder(M(26.0), M(24.0), M(1.2), 0, HALL_H, 0, 48));

  // 6 proud radial stepped staircases cutting cleanly across the terrace slope
  for (const angDeg of [40, 88, 150, 210, 272, 320]) {
    const theta = THREE.MathUtils.degToRad(angDeg);
    const stairSteps = 7;
    for (let s = 0; s < stairSteps; s++) {
      const t = s / (stairSteps - 1);
      const rM = THREE.MathUtils.lerp(72.5, 44.5, t);
      const yTopM = THREE.MathUtils.lerp(2.5, 7.1, t);
      const [sx, sz] = polar(M(rM), theta);
      const g = box(M(7.6), M(yTopM), M(5.2), 0, M(yTopM / 2), 0);
      g.rotateY(theta);
      g.translate(sx, 0, sz);
      podiumGeos.push(g);
    }
  }
  // Wide front grand entrance apron steps beneath canopy
  for (let s = 0; s < 5; s++) {
    const rM = THREE.MathUtils.lerp(66.5, 55.5, s / 4);
    const yM = THREE.MathUtils.lerp(0.8, 2.4, s / 4);
    podiumGeos.push(fanWedgeSlab(M(rM - 3.6), M(rM), THREE.MathUtils.degToRad(26), 0, M(yM), 0, M(yM), 0, 20));
  }
  emit(ctx, 'c01-podium-terraces', plazaStone, podiumGeos, 'foundation', [0, -0.30, 0], 'stone');

  // Landscaped concentric terrace slope bands lifted slightly proud so they read cleanly
  const greenBands: THREE.BufferGeometry[] = [];
  const plumBands: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a0 = i * 60 + 8;
    const a1 = i * 60 + 52;
    const center = THREE.MathUtils.degToRad((a0 + a1) / 2);
    const half = THREE.MathUtils.degToRad((a1 - a0) / 2);
    if (i === 0 || i === 5) {
      greenBands.push(fanWedgeSlab(M(65.0), M(72.8), THREE.MathUtils.degToRad(16), M(1.9), M(3.85), M(1.9), M(2.45), center, 12));
    } else {
      greenBands.push(fanWedgeSlab(M(60.5), M(73.2), half * 0.94, M(1.9), M(4.55), M(1.9), M(2.45), center, 12));
      plumBands.push(fanWedgeSlab(M(46.0), M(59.8), half * 0.88, M(3.8), M(6.65), M(3.8), M(4.65), center, 12));
    }
  }
  emit(ctx, 'c01-podium-terrace-green-bands', terraceGreen, greenBands, 'foundation', [0, -0.30, 0], 'recess');
  emit(ctx, 'c01-podium-terrace-plum-bands', terracePlum, plumBands, 'foundation', [0, -0.30, 0], 'recess');

  // Central hall glazing ring + proud 24 radial podium roof skylight ribs
  const hallGlassGeos: THREE.BufferGeometry[] = [
    cylinder(HALL_R + M(0.45), HALL_R + M(0.45), M(2.0), 0, PODIUM_H + M(1.2), 0, 48),
  ];
  const podiumRoofRibs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2;
    const [x0, z0] = polar(M(24.5), theta);
    const [x1, z1] = polar(M(43.2), theta);
    podiumRoofRibs.push(bar([x0, M(14.35), z0], [x1, M(6.55), z1], M(0.48), M(0.60)));
  }
  emit(ctx, 'c01-hall-cladding-glazing', darkGlass, hallGlassGeos, 'facade', [0, -0.30, 0], 'glazing');
  emit(ctx, 'c01-podium-radial-roof-ribs', silverMetal, podiumRoofRibs, 'facade', [0, -0.30, 0], 'accent');

  // Fan-shaped glass entrance canopy centered on +Z (theta=0), ±28° arc, pierced by 0° leg
  const canopyHalfArc = THREE.MathUtils.degToRad(28);
  const canopyRIn = M(29.5);
  const canopyROut = M(58.5);
  const canopyYIn = M(11.8);
  const canopyYOut = M(7.2);
  const canopyThick = M(0.35);

  const canopyGlassGeos: THREE.BufferGeometry[] = [
    fanWedgeSlab(canopyRIn, canopyROut, canopyHalfArc, canopyYIn, canopyYIn + canopyThick, canopyYOut, canopyYOut + canopyThick, 0, 24),
    // Front vertical clerestory glass fascia lip
    fanWedgeSlab(canopyROut - M(0.45), canopyROut, canopyHalfArc, canopyYOut - M(1.2), canopyYOut, canopyYOut - M(1.2), canopyYOut, 0, 24),
  ];
  emit(ctx, 'c01-fan-entrance-canopy-glass', canopyGlass, canopyGlassGeos, 'facade', [0, -0.30, 0], 'glazing');

  // Open 3D steel space-frame truss beneath fan canopy + grounded columns with plinth pads
  const canopyTrussGeos: THREE.BufferGeometry[] = [];
  const radialRibCount = 15;
  const ringCount = 6;
  const trussDepth = M(1.35);
  for (let i = 0; i < radialRibCount; i++) {
    const t = i / (radialRibCount - 1);
    const theta = -canopyHalfArc + t * canopyHalfArc * 2;
    const [ix, iz] = polar(canopyRIn, theta);
    const [ox, oz] = polar(canopyROut, theta);
    // Top roof glazing rib
    canopyTrussGeos.push(bar([ix, canopyYIn + canopyThick + M(0.1), iz], [ox, canopyYOut + canopyThick + M(0.1), oz], M(0.28), M(0.34)));
    // Bottom space-frame chord
    const [ixb, izb] = polar(canopyRIn + M(1.5), theta);
    const [oxb, ozb] = polar(canopyROut - M(1.8), theta);
    canopyTrussGeos.push(bar([ixb, canopyYIn - trussDepth, izb], [oxb, canopyYOut - trussDepth * 0.8, ozb], M(0.22), M(0.22)));
    // Diagonal truss webs along each radial frame
    for (let k = 0; k < ringCount - 1; k++) {
      const f0 = k / (ringCount - 1);
      const f1 = (k + 1) / (ringCount - 1);
      const [x0, z0] = polar(THREE.MathUtils.lerp(canopyRIn + M(1.5), canopyROut - M(1.8), f0), theta);
      const [x1, z1] = polar(THREE.MathUtils.lerp(canopyRIn + M(1.5), canopyROut - M(1.8), f1), theta);
      const yTop0 = THREE.MathUtils.lerp(canopyYIn, canopyYOut, f0);
      const yTop1 = THREE.MathUtils.lerp(canopyYIn, canopyYOut, f1);
      const yBot0 = yTop0 - THREE.MathUtils.lerp(trussDepth, trussDepth * 0.8, f0);
      const yBot1 = yTop1 - THREE.MathUtils.lerp(trussDepth, trussDepth * 0.8, f1);
      canopyTrussGeos.push(strutCylinder([x0, yTop0, z0], [x1, yBot1, z1], M(0.12), M(0.12), 6));
      canopyTrussGeos.push(strutCylinder([x0, yBot0, z0], [x0, yTop0, z0], M(0.12), M(0.12), 6));
    }
    // Grounded perimeter columns with base plinth pads
    if (i % 2 === 0) {
      const [cx, cz] = polar(canopyROut - M(2.2), theta);
      canopyTrussGeos.push(cylinder(M(0.45), M(0.40), canopyYOut - trussDepth * 0.6, cx, 0, cz, 10));
      canopyTrussGeos.push(cylinder(M(0.85), M(0.75), M(0.95), cx, M(1.8), cz, 12));
    }
  }
  // Flashing seal collar where 0° front slanted leg pierces canopy roof
  const [legPierX, legPierZ] = polar(M(legRadiusM(8.5)), 0);
  canopyTrussGeos.push(horizontalHoop(LEG_R + M(0.65), M(8.85), M(0.45), 8, 28).translate(legPierX, 0, legPierZ));

  for (let k = 0; k < ringCount; k++) {
    const f = k / (ringCount - 1);
    const rTop = THREE.MathUtils.lerp(canopyRIn, canopyROut, f);
    const yTop = THREE.MathUtils.lerp(canopyYIn, canopyYOut, f) + canopyThick * 0.5;
    for (let i = 0; i < radialRibCount - 1; i++) {
      const th0 = -canopyHalfArc + (i / (radialRibCount - 1)) * canopyHalfArc * 2;
      const th1 = -canopyHalfArc + ((i + 1) / (radialRibCount - 1)) * canopyHalfArc * 2;
      const [x0, z0] = polar(rTop, th0);
      const [x1, z1] = polar(rTop, th1);
      canopyTrussGeos.push(bar([x0, yTop, z0], [x1, yTop, z1], M(0.24), M(0.24)));
      if (k > 0 && k < ringCount - 1) {
        const yBot = yTop - THREE.MathUtils.lerp(trussDepth, trussDepth * 0.8, f) - canopyThick * 0.5;
        const [bx0, bz0] = polar(rTop - M(0.6), th0);
        const [bx1, bz1] = polar(rTop - M(0.6), th1);
        canopyTrussGeos.push(bar([bx0, yBot, bz0], [bx1, yBot, bz1], M(0.18), M(0.18)));
      }
    }
  }
  emit(ctx, 'c01-fan-canopy-spaceframe-truss', canopySteel, canopyTrussGeos, 'structure', [0, -0.30, 0], 'dark');

  // =========================================================================
  // c02: Three Vertical Shafts, Central Elevator, Three Slanted Legs, Node Spheres & Return Struts
  // =========================================================================
  const shaftGeos: THREE.BufferGeometry[] = [];
  const seamGeos: THREE.BufferGeometry[] = [];
  const collarSocketGeos: THREE.BufferGeometry[] = [];
  for (const theta of SHAFT_ANGLES) {
    const [sx, sz] = polar(SHAFT_CIRCUM_R, theta);
    shaftGeos.push(cylinder(SHAFT_R, SHAFT_R, SHAFT_TOP_Y, sx, 0, sz, 28));
    // Base collar above central hall roof (omit horizontal upper-bowl collar so shafts join cleanly into curved silver bowl)
    collarSocketGeos.push(cylinder(SHAFT_R + M(0.65), SHAFT_R + M(0.95), M(2.0), sx, M(13.5), sz, 24));
    // Subtle horizontal formwork seam bands every ~16 m (skip inside spheres)
    for (let yM = 24; yM <= 240; yM += 16) {
      if (yM > 68 && yM < 118) continue;
      seamGeos.push(cylinder(SHAFT_R + M(0.08), SHAFT_R + M(0.08), M(0.22), sx, M(yM), sz, 24));
    }
  }
  emit(ctx, 'c02-three-vertical-shafts', concrete, shaftGeos, 'structure', [0, 0.0, 0], 'stone');

  // Central glazed sightseeing elevator shaft below lower sphere (10..72 m)
  const elevGlassGeos: THREE.BufferGeometry[] = [
    cylinder(M(3.0), M(3.0), M(62.0), 0, M(10.0), 0, 12),
  ];
  const elevFrameGeos: THREE.BufferGeometry[] = [];
  for (let yM = 14; yM <= 70; yM += 6) {
    elevFrameGeos.push(cylinder(M(3.25), M(3.25), M(0.38), 0, M(yM), 0, 12));
  }
  for (let i = 0; i < 6; i++) {
    const th = (i / 6) * Math.PI * 2;
    const [ex, ez] = polar(M(3.15), th);
    elevFrameGeos.push(bar([ex, M(10.0), ez], [ex, M(72.0), ez], M(0.32), M(0.32)));
  }
  emit(ctx, 'c02-central-elevator-glass', darkGlass, elevGlassGeos, 'facade', [0, 0.0, 0], 'glazing');
  emit(ctx, 'c02-central-elevator-frame', latticeMetal, elevFrameGeos, 'structure', [0, 0.0, 0], 'accent');

  // Three slanted legs (Ø7 m, 60° to horizontal, strictly flat at y=0)
  const legGeos: THREE.BufferGeometry[] = [];
  for (const theta of LEG_ANGLES) {
    const r0 = M(legRadiusM(0));
    const r1 = M(legRadiusM(82.0));
    const [x0, z0] = polar(r0, theta);
    const [x1, z1] = polar(r1, theta);
    legGeos.push(horizontalClippedTube([x0, 0, z0], [x1, LEG_TOP_Y, z1], LEG_R, 28, true, true));

    // Plinth collar where rear slanted legs exit podium terrace
    if (theta > 0) {
      const [px0, pz0] = polar(M(legRadiusM(2.5)), theta);
      const [px1, pz1] = polar(M(legRadiusM(5.8)), theta);
      collarSocketGeos.push(horizontalClippedTube([px0, M(2.5), pz0], [px1, M(5.8), pz1], LEG_R + M(0.70), 22, true, true));
    }

    // Subtle horizontal formwork seam rings along exposed slanted leg
    for (let yM = 16; yM <= 66; yM += 12) {
      if (Math.abs(yM - NODE_SPHERE_Y) < 6.5) continue;
      const [rx0, rz0] = polar(M(legRadiusM(yM)), theta);
      const [rx1, rz1] = polar(M(legRadiusM(yM + 0.28)), theta);
      seamGeos.push(horizontalClippedTube([rx0, M(yM), rz0], [rx1, M(yM + 0.28), rz1], LEG_R + M(0.07), 20, false, false));
    }
  }
  emit(ctx, 'c02-three-slanted-legs', concrete, legGeos, 'structure', [0, -0.14, 0], 'stone');
  emit(ctx, 'c02-concrete-formwork-seams', concreteSeam, seamGeos, 'facade', [0, 0.0, 0], 'recess');
  emit(ctx, 'c02-structural-socket-collars', silverSeam, collarSocketGeos, 'structure', [0, -0.14, 0], 'accent');

  // Three pure silver-gray aluminum node spheres (Ø11.6 m at 32.0 m) & inner return struts (~43°)
  const nodeGeos: THREE.BufferGeometry[] = [];
  const nodeSeamGeos: THREE.BufferGeometry[] = [];
  const strutGeos: THREE.BufferGeometry[] = [];
  for (const theta of LEG_ANGLES) {
    const nr = M(legRadiusM(NODE_SPHERE_Y));
    const [nx, nz] = polar(nr, theta);
    nodeGeos.push(sphere(NODE_SPHERE_R, nx, M(NODE_SPHERE_Y), nz, 32, 22));
    // FIXED: skin-tight aluminum latitude seam hoops hugging the Ø11.6 m node sphere!
    for (const dyM of [-2.4, 0, 2.4]) {
      const dy = M(dyM);
      const rr = Math.sqrt(Math.max(0.0001, NODE_SPHERE_R * NODE_SPHERE_R - dy * dy)) + M(0.04);
      const hoop = horizontalHoop(rr, M(NODE_SPHERE_Y) + dy, M(0.09), 6, 28);
      hoop.translate(nx, 0, nz);
      nodeSeamGeos.push(hoop);
    }
    const [bx, bz] = polar(RETURN_LAND_R, theta);
    strutGeos.push(horizontalClippedTube([bx, RETURN_LAND_Y, bz], [nx, M(NODE_SPHERE_Y), nz], RETURN_STRUT_R, 24, true, true));
  }
  emit(ctx, 'c02-silver-node-spheres', silverMetal, nodeGeos, 'facade', [0, -0.14, 0], 'accent');
  emit(ctx, 'c02-node-sphere-seams', silverSeam, nodeSeamGeos, 'facade', [0, -0.14, 0], 'accent');
  emit(ctx, 'c02-inner-return-struts', concrete, strutGeos, 'structure', [0, -0.14, 0], 'stone');

  // =========================================================================
  // c03: Lower Sphere (Ø50 m, 68..118 m) — Symmetrical Silver Caps, Dual Portholes,
  //      Triangulated Dusty-Rose Glass Bands & Recessed 90 m Sightseeing Corridor
  // =========================================================================
  const lowerSilver: THREE.BufferGeometry[] = [
    sphereBandLathe(LOWER_CENTER_Y, LOWER_R, 68.0, 84.0, 0, 12, 56),
    sphereBandLathe(LOWER_CENTER_Y, LOWER_R, 104.0, 118.0, 0, 12, 56),
    annularRing(M(sphereRadiusAtYM(LOWER_CENTER_Y, LOWER_R, 91.5) - 1.8), M(sphereRadiusAtYM(LOWER_CENTER_Y, LOWER_R, 91.5) + 0.55), M(91.0), M(91.6), 56),
    annularRing(M(sphereRadiusAtYM(LOWER_CENTER_Y, LOWER_R, 95.5) - 1.8), M(sphereRadiusAtYM(LOWER_CENTER_Y, LOWER_R, 95.5) + 0.55), M(95.4), M(96.0), 56),
  ];
  const lowerCapSeams: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 24; j++) {
    const theta = (j / 24) * Math.PI * 2;
    for (const [y0, y1] of [[73, 83.8], [104.2, 116.5]] as Array<[number, number]>) {
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const a = THREE.MathUtils.lerp(y0, y1, s / steps);
        const b = THREE.MathUtils.lerp(y0, y1, (s + 1) / steps);
        lowerCapSeams.push(bar(spherePt(LOWER_CENTER_Y, LOWER_R, a, theta, 0.09), spherePt(LOWER_CENTER_Y, LOWER_R, b, theta, 0.09), M(0.14), M(0.14)));
      }
    }
  }
  const lowerPortholeBezels: THREE.BufferGeometry[] = [];
  const lowerPortholeGlass: THREE.BufferGeometry[] = [];
  for (const yM of [81.6, 106.0]) {
    for (let i = 0; i < 36; i++) {
      const theta = (i / 36) * Math.PI * 2;
      const ph = spherePorthole(LOWER_CENTER_Y, LOWER_R, yM, theta, 0.72);
      lowerPortholeBezels.push(ph.bezel);
      lowerPortholeGlass.push(ph.glass);
    }
  }
  // Backing sphere recessed strictly inside triangulated facets (zero Z-fighting)
  const lowerMagenta: THREE.BufferGeometry[] = [
    solidSphereBand(LOWER_CENTER_Y, LOWER_R, 83.8, 91.5, 1.4, -0.18, 5, 56),
    solidSphereBand(LOWER_CENTER_Y, LOWER_R, 95.5, 104.2, 1.4, -0.18, 5, 56),
  ];
  const lowerTriLow = buildTriangulatedSphereBand(LOWER_CENTER_Y, LOWER_R, 83.8, 91.5, 2, 36, 0.26, 0.22, 0.12);
  const lowerTriHigh = buildTriangulatedSphereBand(LOWER_CENTER_Y, LOWER_R, 95.5, 104.2, 2, 36, 0.26, 0.22, 0.12);
  const lowerDark: THREE.BufferGeometry[] = [
    sphereBandLathe(LOWER_CENTER_Y, LOWER_R, 91.4, 95.6, -1.25, 4, 56),
    ...lowerPortholeGlass,
  ];
  const lowerGalleryMullions: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 48; i++) {
    const theta = (i / 48) * Math.PI * 2;
    lowerGalleryMullions.push(
      bar(
        spherePt(LOWER_CENTER_Y, LOWER_R, 91.5, theta, -0.25),
        spherePt(LOWER_CENTER_Y, LOWER_R, 95.5, theta, -0.25),
        M(0.20),
        M(0.32),
      ),
    );
  }

  emit(ctx, 'c03-lower-sphere-silver-caps', silverMetal, lowerSilver, 'facade', [0, 0.26, 0], 'accent');
  emit(ctx, 'c03-lower-sphere-cap-seams', silverSeam, [...lowerCapSeams, ...lowerPortholeBezels], 'facade', [0, 0.26, 0], 'accent');
  emit(ctx, 'c03-lower-sphere-magenta-bands', magentaGlass, lowerMagenta, 'facade', [0, 0.26, 0], 'glazing');
  emit(ctx, 'c03-lower-sphere-magenta-facets', magentaDarkGlass, [...lowerTriLow.altPanels, ...lowerTriHigh.altPanels], 'facade', [0, 0.26, 0], 'glazing');
  emit(ctx, 'c03-lower-sphere-tri-lattice', latticeMetal, [...lowerTriLow.ribs, ...lowerTriHigh.ribs, ...lowerGalleryMullions], 'facade', [0, 0.26, 0], 'accent');
  emit(ctx, 'c03-lower-sphere-sightseeing-band', darkGlass, lowerDark, 'facade', [0, 0.26, 0], 'recess');

  // =========================================================================
  // c04: Slimmed Seven Tie-Beam Rings (21 Y-Ended Beams) & Five Silver Hotel Spheres
  // =========================================================================
  const ring1Geos = buildTieBeamRing(TIE_BEAM_RING1_Y, 4.4, 2.2, 0.95);
  emit(ctx, 'c04-tie-beam-ring-1-concrete', concrete, ring1Geos, 'structure', [0, 0.0, 0], 'stone');

  const tieRedGeos: THREE.BufferGeometry[] = [];
  const tieSilverGeos: THREE.BufferGeometry[] = [];
  const tieSlotGeos: THREE.BufferGeometry[] = [];
  for (const yM of [TIE_BEAM_RING2_Y, ...HOTEL_LEVELS_M]) {
    // Slimmer tie-beam vertical band so all 5 silver hotel spheres show generously above & below
    tieRedGeos.push(...buildTieBeamRing(yM, 3.2, 2.35, 0.95));
    // Non-overlapping top & bottom silver trim lips
    tieSilverGeos.push(...buildTieBeamRing(yM + 1.92, 0.60, 2.75, 1.15));
    tieSilverGeos.push(...buildTieBeamRing(yM - 1.92, 0.60, 2.75, 1.15));
    // Proud horizontal dark slot recess strictly wider than beam web -> zero Z-fighting, symmetric on all 3 sides
    tieSlotGeos.push(...buildTieBeamSlotBand(yM, 0.72, 2.65));
  }
  // Ring 2 (123 m, no hotel sphere) has a clean fitted dark mechanical deck strictly inside the 3 shafts
  const ring2Deck: THREE.BufferGeometry[] = [
    cylinder(M(7.4), M(7.4), M(0.75), 0, M(TIE_BEAM_RING2_Y + 1.55), 0, 24),
  ];
  emit(ctx, 'c04-tie-beam-rings-magenta', magentaGlass, tieRedGeos, 'facade', [0, 0.36, 0], 'glazing');
  emit(ctx, 'c04-tie-beam-rings-silver-trim', silverMetal, tieSilverGeos, 'facade', [0, 0.36, 0], 'accent');
  emit(ctx, 'c04-tie-beam-rings-slot-recess', darkGlass, [...tieSlotGeos, ...ring2Deck], 'facade', [0, 0.36, 0], 'recess');

  const hotelGeos: THREE.BufferGeometry[] = [];
  const hotelSeamGeos: THREE.BufferGeometry[] = [];
  for (const yM of HOTEL_LEVELS_M) {
    hotelGeos.push(sphere(HOTEL_SPHERE_R, 0, M(yM), 0, 32, 22));
    // FIXED: skin-tight aluminum latitude seam hoops hugging each Ø12 m hotel sphere!
    for (const dyM of [-3.2, 3.2]) {
      const dy = M(dyM);
      const rr = Math.sqrt(Math.max(0.0001, HOTEL_SPHERE_R * HOTEL_SPHERE_R - dy * dy)) + M(0.04);
      hotelSeamGeos.push(horizontalHoop(rr, M(yM) + dy, M(0.08), 6, 28));
    }
  }
  emit(ctx, 'c04-five-hotel-spheres-silver', silverMetal, hotelGeos, 'facade', [0, 0.36, 0], 'accent');
  emit(ctx, 'c04-five-hotel-spheres-seams', silverSeam, hotelSeamGeos, 'facade', [0, 0.36, 0], 'accent');

  // =========================================================================
  // c05: Upper Sphere (Ø45 m, 250..295 m) & 259 m Cantilevered Transparent Glass Skywalk
  // =========================================================================
  const skywalkFloorR = sphereRadiusAtYM(UPPER_CENTER_Y, UPPER_R, 258.6);
  const skywalkOuterR = M(skywalkFloorR + 1.55);
  const skywalkInnerR = M(skywalkFloorR - 1.55);

  const upperSilver: THREE.BufferGeometry[] = [
    // Silver bottom bowl
    sphereBandLathe(UPPER_CENTER_Y, UPPER_R, 250.0, 258.5, 0, 10, 56),
    // Solid opaque inner drum & ceiling soffit behind 259 m glass skywalk (blocks magenta dome interior bleed!)
    cylinder(skywalkInnerR - M(0.08), skywalkInnerR - M(0.08), M(4.2), 0, M(258.4), 0, 48),
    annularRing(skywalkInnerR - M(0.25), M(sphereRadiusAtYM(UPPER_CENTER_Y, UPPER_R, 261.8) + 0.50), M(261.6), M(262.1), 56),
    // Prominent silver horizontal structural collar hoop capping the 259 m skywalk (262.0..264.4 m)
    solidSphereBand(UPPER_CENTER_Y, UPPER_R, 261.9, 264.4, 2.2, 0.55, 5, 56),
    // Narrow top collar transitioning to single neck cylinder
    cylinder(M(7.4), M(5.8), M(1.8), 0, M(293.6), 0, 36),
  ];

  // Cantilevered transparent glass skywalk floor ledge + outer balustrade
  const skywalkGlassGeos: THREE.BufferGeometry[] = [
    annularRing(skywalkInnerR, skywalkOuterR, M(258.5), M(259.05), 48),
    annularRing(skywalkOuterR - M(0.16), skywalkOuterR, M(259.05), M(261.60), 48),
  ];

  // 24 radial steel under-brackets, floor frame ribs, and balustrade posts anchoring skywalk
  const skywalkFrameGeos: THREE.BufferGeometry[] = [
    horizontalHoop(skywalkOuterR, M(258.95), M(0.18), 8, 48),
    horizontalHoop(skywalkOuterR, M(261.55), M(0.14), 8, 48),
  ];
  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2;
    const [bx0, bz0] = polar(M(sphereRadiusAtYM(UPPER_CENTER_Y, UPPER_R, 255.8) - 0.3), theta);
    const [bx1, bz1] = polar(skywalkOuterR - M(0.12), theta);
    skywalkFrameGeos.push(bar([bx0, M(255.8), bz0], [bx1, M(258.65), bz1], M(0.22), M(0.26)));
    const [fx0, fz0] = polar(skywalkInnerR, theta);
    skywalkFrameGeos.push(bar([fx0, M(258.78), fz0], [bx1, M(258.78), bz1], M(0.18), M(0.24)));
    skywalkFrameGeos.push(bar([bx1, M(258.85), bz1], [bx1, M(261.75), bz1], M(0.16), M(0.16)));
  }

  // Upper bowl vertical aluminum panel seams
  const upperBowlSeams: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 24; j++) {
    const theta = (j / 24) * Math.PI * 2;
    for (let s = 0; s < 3; s++) {
      const a = THREE.MathUtils.lerp(251.5, 258.3, s / 3);
      const b = THREE.MathUtils.lerp(251.5, 258.3, (s + 1) / 3);
      upperBowlSeams.push(bar(spherePt(UPPER_CENTER_Y, UPPER_R, a, theta, 0.09), spherePt(UPPER_CENTER_Y, UPPER_R, b, theta, 0.09), M(0.14), M(0.14)));
    }
  }

  // 263 m dark slate-blue sightseeing band (264.4..268.2 m)
  const upperDark: THREE.BufferGeometry[] = [
    sphereBandLathe(UPPER_CENTER_Y, UPPER_R, 264.3, 268.3, -0.35, 4, 56),
  ];
  const upperDarkMullions = buildTriangulatedSphereBand(UPPER_CENTER_Y, UPPER_R, 264.4, 268.2, 1, 36, 0.14, 0.18);

  // Upper magenta dome (268.2..294 m): strictly non-overlapping backing bands,
  // deeply recessed beneath outward triangulated facets to eliminate stipple/Z-fighting
  const upperMagenta: THREE.BufferGeometry[] = [
    solidSphereBand(UPPER_CENTER_Y, UPPER_R, 268.2, 283.2, 1.4, -0.22, 8, 56),
    solidSphereBand(UPPER_CENTER_Y, UPPER_R, 287.0, 294.0, 1.2, -0.22, 6, 56),
  ];
  const upperCoral: THREE.BufferGeometry[] = [
    solidSphereBand(UPPER_CENTER_Y, UPPER_R, 283.2, 287.0, 1.3, -0.20, 4, 56),
  ];
  const upperTriMain = buildTriangulatedSphereBand(UPPER_CENTER_Y, UPPER_R, 268.2, 283.2, 4, 36, 0.30, 0.22, 0.14);
  const upperTriTop = buildTriangulatedSphereBand(UPPER_CENTER_Y, UPPER_R, 283.2, 293.8, 3, 24, 0.32, 0.20, 0.14);

  emit(ctx, 'c05-upper-sphere-silver', silverMetal, upperSilver, 'facade', [0, 0.58, 0], 'accent');
  emit(ctx, 'c05-upper-sphere-bowl-seams', silverSeam, upperBowlSeams, 'facade', [0, 0.58, 0], 'accent');
  emit(ctx, 'c05-upper-sphere-skywalk-glass', skywalkGlass, skywalkGlassGeos, 'facade', [0, 0.58, 0], 'glazing');
  emit(ctx, 'c05-upper-sphere-skywalk-frames', latticeMetal, skywalkFrameGeos, 'structure', [0, 0.58, 0], 'accent');
  emit(ctx, 'c05-upper-sphere-sightseeing-band', darkGlass, upperDark, 'facade', [0, 0.58, 0], 'recess');
  emit(ctx, 'c05-upper-sphere-magenta-dome', magentaGlass, upperMagenta, 'facade', [0, 0.58, 0], 'glazing');
  emit(ctx, 'c05-upper-sphere-magenta-facets', magentaDarkGlass, [...upperTriMain.altPanels, ...upperTriTop.altPanels], 'facade', [0, 0.58, 0], 'glazing');
  emit(ctx, 'c05-upper-sphere-coral-band', coralBandGlass, upperCoral, 'facade', [0, 0.58, 0], 'glazing');
  emit(ctx, 'c05-upper-sphere-tri-lattice', latticeMetal, [...upperDarkMullions.ribs, ...upperTriMain.ribs, ...upperTriTop.ribs], 'facade', [0, 0.58, 0], 'accent');

  // =========================================================================
  // c06: Single Neck (295..334 m) & Space Capsule (Ø16 m, 334..350 m)
  // =========================================================================
  const neckConcrete: THREE.BufferGeometry[] = [
    cylinder(M(5.6), M(4.9), M(16.0), 0, M(295.0), 0, 32),
  ];
  const neckCoreDark: THREE.BufferGeometry[] = [
    cylinder(M(4.2), M(4.2), M(21.6), 0, M(312.5), 0, 28),
  ];
  const neckMetal: THREE.BufferGeometry[] = [
    cylinder(M(7.6), M(7.6), M(1.6), 0, M(311.0), 0, 36),
    cylinder(M(4.8), M(6.2), M(1.8), 0, M(332.6), 0, 32),
    horizontalHoop(M(4.75), M(318.0), M(0.24), 6, 32),
    horizontalHoop(M(4.75), M(324.0), M(0.24), 6, 32),
    horizontalHoop(M(4.75), M(329.5), M(0.24), 6, 32),
    horizontalHoop(M(8.1), M(313.8), M(0.14), 6, 36),
  ];
  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2;
    const [rx, rz] = polar(M(4.65), theta);
    neckMetal.push(bar([rx, M(312.5), rz], [rx, M(333.2), rz], M(0.32), M(0.45)));
  }
  for (let i = 0; i < 36; i++) {
    const theta = (i / 36) * Math.PI * 2;
    const [px0, pz0] = polar(M(7.45), theta);
    const [px1, pz1] = polar(M(8.1), theta);
    neckMetal.push(bar([px0, M(312.5), pz0], [px1, M(313.8), pz1], M(0.14), M(0.14)));
  }
  emit(ctx, 'c06-neck-lower-concrete', concrete, neckConcrete, 'crown', [0, 0.62, 0], 'stone');
  emit(ctx, 'c06-neck-upper-core', darkGlass, neckCoreDark, 'crown', [0, 0.62, 0], 'recess');
  emit(ctx, 'c06-neck-upper-rib-cage', latticeMetal, neckMetal, 'crown', [0, 0.62, 0], 'accent');

  // Space Capsule (Ø16 m, 334..350 m)
  const capsuleSilver: THREE.BufferGeometry[] = [
    sphereBandLathe(CAPSULE_CENTER_Y, CAPSULE_R, 334.0, 339.2, 0, 8, 40),
    sphereBandLathe(CAPSULE_CENTER_Y, CAPSULE_R, 347.2, 350.0, 0, 6, 40),
    horizontalHoop(M(sphereRadiusAtYM(CAPSULE_CENTER_Y, CAPSULE_R, 339.2) + 0.1), M(339.2), M(0.16), 6, 40),
    horizontalHoop(M(sphereRadiusAtYM(CAPSULE_CENTER_Y, CAPSULE_R, 342.6) + 0.1), M(342.6), M(0.16), 6, 40),
  ];
  const capsuleDark: THREE.BufferGeometry[] = [
    sphereBandLathe(CAPSULE_CENTER_Y, CAPSULE_R, 339.1, 342.7, -0.35, 3, 40),
  ];
  const capsuleMagenta: THREE.BufferGeometry[] = [
    solidSphereBand(CAPSULE_CENTER_Y, CAPSULE_R, 342.6, 347.4, 0.9, 0.08, 4, 40),
  ];
  const capsuleMullions: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2;
    capsuleMullions.push(
      bar(
        spherePt(CAPSULE_CENTER_Y, CAPSULE_R, 339.2, theta, -0.05),
        spherePt(CAPSULE_CENTER_Y, CAPSULE_R, 342.6, theta, -0.05),
        M(0.14),
        M(0.20),
      ),
    );
  }
  emit(ctx, 'c06-capsule-silver-caps', silverMetal, capsuleSilver, 'crown', [0, 0.66, 0], 'accent');
  emit(ctx, 'c06-capsule-window-band', darkGlass, capsuleDark, 'crown', [0, 0.66, 0], 'recess');
  emit(ctx, 'c06-capsule-magenta-band', magentaGlass, capsuleMagenta, 'crown', [0, 0.66, 0], 'glazing');
  emit(ctx, 'c06-capsule-mullions', latticeMetal, capsuleMullions, 'crown', [0, 0.66, 0], 'accent');

  // =========================================================================
  // c07: 118 m Four-Stage Antenna Mast (350..468 m)
  // =========================================================================
  const mastSteelGeos: THREE.BufferGeometry[] = [];
  mastSteelGeos.push(cylinder(M(1.35), M(1.05), M(36.0), 0, M(350.0), 0, 8));
  mastSteelGeos.push(cylinder(M(3.15), M(3.0), M(1.6), 0, M(349.6), 0, 16));
  const octLevels = 8;
  for (let k = 0; k <= octLevels; k++) {
    const f = k / octLevels;
    const yM = THREE.MathUtils.lerp(350.0, 386.0, f);
    const rM = THREE.MathUtils.lerp(2.90, 2.15, f);
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const a1 = ((i + 1) / 8) * Math.PI * 2;
      const [x0, z0] = polar(M(rM), a0);
      const [x1, z1] = polar(M(rM), a1);
      mastSteelGeos.push(bar([x0, M(yM), z0], [x1, M(yM), z1], M(0.18), M(0.18)));
      if (k < octLevels) {
        const fNext = (k + 1) / octLevels;
        const yNext = THREE.MathUtils.lerp(350.0, 386.0, fNext);
        const rNext = THREE.MathUtils.lerp(2.90, 2.15, fNext);
        const [nx0, nz0] = polar(M(rNext), a0);
        const [nx1, nz1] = polar(M(rNext), a1);
        mastSteelGeos.push(strutCylinder([x0, M(yM), z0], [nx0, M(yNext), nz0], M(0.22), M(0.20), 6));
        mastSteelGeos.push(strutCylinder([x0, M(yM), z0], [nx1, M(yNext), nz1], M(0.10), M(0.10), 4));
        mastSteelGeos.push(strutCylinder([x1, M(yM), z1], [nx0, M(yNext), nz0], M(0.10), M(0.10), 4));
      }
    }
  }
  mastSteelGeos.push(cylinder(M(4.3), M(4.3), M(1.0), 0, M(385.5), 0, 24));
  mastSteelGeos.push(horizontalHoop(M(4.2), M(387.4), M(0.12), 6, 24));
  for (let i = 0; i < 12; i++) {
    const theta = (i / 12) * Math.PI * 2;
    const [ix, iz] = polar(M(2.0), theta);
    const [ox, oz] = polar(M(4.15), theta);
    mastSteelGeos.push(bar([ix, M(384.0), iz], [ox, M(385.6), oz], M(0.16), M(0.16)));
    mastSteelGeos.push(bar([ox, M(386.4), oz], [ox, M(387.4), oz], M(0.10), M(0.10)));
  }

  mastSteelGeos.push(cylinder(M(1.65), M(1.22), M(26.0), 0, M(386.5), 0, 16));
  for (let i = 0; i < 8; i++) {
    const theta = (i / 8) * Math.PI * 2;
    const [rx0, rz0] = polar(M(1.78), theta);
    const [rx1, rz1] = polar(M(1.36), theta);
    mastSteelGeos.push(bar([rx0, M(387.0), rz0], [rx1, M(411.5), rz1], M(0.14), M(0.18)));
  }
  mastSteelGeos.push(cylinder(M(3.2), M(3.2), M(0.9), 0, M(411.5), 0, 24));
  mastSteelGeos.push(horizontalHoop(M(3.1), M(413.2), M(0.10), 6, 24));
  for (let i = 0; i < 10; i++) {
    const theta = (i / 10) * Math.PI * 2;
    const [ix, iz] = polar(M(1.15), theta);
    const [ox, oz] = polar(M(3.05), theta);
    mastSteelGeos.push(bar([ix, M(410.1), iz], [ox, M(411.6), oz], M(0.14), M(0.14)));
    mastSteelGeos.push(bar([ox, M(412.3), oz], [ox, M(413.2), oz], M(0.08), M(0.08)));
  }
  emit(ctx, 'c07-mast-lower-steel-lattice', mastSteel, mastSteelGeos, 'crown', [0, 0.70, 0], 'dark');

  const beaconGeos: THREE.BufferGeometry[] = [
    horizontalHoop(M(3.32), M(412.0), M(0.42), 10, 32),
  ];
  emit(ctx, 'c07-mast-mid-beacon-ring', mastBeacon, beaconGeos, 'crown', [0, 0.70, 0], 'accent');

  const radomeGeos: THREE.BufferGeometry[] = [
    cylinder(M(1.08), M(0.84), M(25.6), 0, M(412.4), 0, 18),
    cylinder(M(0.72), M(0.42), M(18.0), 0, M(438.0), 0, 16),
    cylinder(M(1.18), M(1.18), M(0.45), 0, M(418.0), 0, 18),
    cylinder(M(1.10), M(1.10), M(0.45), 0, M(424.0), 0, 18),
    cylinder(M(1.02), M(1.02), M(0.45), 0, M(430.0), 0, 18),
    cylinder(M(0.95), M(0.95), M(0.60), 0, M(437.6), 0, 18),
    cylinder(M(0.64), M(0.64), M(0.38), 0, M(444.0), 0, 16),
    cylinder(M(0.54), M(0.54), M(0.38), 0, M(450.0), 0, 16),
  ];
  const tipGeos: THREE.BufferGeometry[] = [
    cylinder(M(0.30), M(0.14), M(12.0), 0, M(456.0), 0, 12),
    sphere(M(0.24), 0, M(467.76), 0, 10, 8),
  ];
  emit(ctx, 'c07-mast-upper-radome', mastRadome, radomeGeos, 'crown', [0, 0.74, 0], 'accent');
  emit(ctx, 'c07-mast-lightning-rod-tip', latticeMetal, tipGeos, 'crown', [0, 0.74, 0], 'accent');

  void TOTAL_H;
}
