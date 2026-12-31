import * as THREE from 'three';
import type { ArchitectureBuilderContext } from '../engine/context';
import {
  bar, box, bunch, cylinder, footprint, frameWithHole, gridSurface, lathe,
  loftPlans, relief, sphere, stone, type Plan, type Point,
} from '../engine/architecturalGeometry';

const METRE = 8.2 / 172.5;
const TAU = 2 * Math.PI;
type Geometry = THREE.BufferGeometry;

/* --------------------------------------------------------------------------
 * Shape helpers. All builder units are metres; the add() wrapper applies METRE.
 * Axes: +X east (Nativity), -X west (Passion), +Z south (Glory), -Z north (apse).
 * Interior: 90 m long arm x 60 m transept, 7.5 m module (Booklet 9).
 * ------------------------------------------------------------------------ */
function lancet(width: number, bottom: number, spring: number, top: number): Plan[] {
  const x = width / 2;
  const crown = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(x, spring), new THREE.Vector2(x * .84, top - .22 * (top - spring)),
    new THREE.Vector2(0, top),
  ).getPoints(5);
  return [[-x, bottom], [x, bottom], ...crown.map(({ x, y }): Plan => [x, y]),
    ...crown.slice(0, -1).reverse().map(({ x, y }): Plan => [-x, y])];
}

function circlePoints(cx: number, cy: number, r: number, n = 18): Plan[] {
  return Array.from({ length: n }, (_, i) => {
    const a = i * TAU / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Plan;
  });
}

function gableOutline(halfWidth: number, base: number, eave: number, peak: number): Plan[] {
  return [[-halfWidth, base], [halfWidth, base], [halfWidth, eave], [0, peak], [-halfWidth, eave]];
}

function panelGeometry(outline: Plan[], holes: Plan[][], depth: number): Geometry {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) s.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth);
}

function mount(geo: Geometry, centre: Plan, angle: number): Geometry {
  return geo.rotateY(angle).translate(centre[0], 0, centre[1]);
}

function rotBox(w: number, h: number, d: number, x: number, y: number, z: number, angle = 0): Geometry {
  return new THREE.BoxGeometry(w, h, d).rotateY(angle).translate(x, y, z);
}

/** Tapered round column between two points (used for the inclined Passion porch). */
function taperBetween(a: Point, b: Point, rBottom: number, rTop: number, sides = 10): Geometry {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, sides);
  geo.applyQuaternion(q);
  return geo.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** Closed hexahedron from a top and bottom quad; normals are forced outward. */
function hexa(top: Point[], bottom: Point[]): Geometry {
  const v = [...top, ...bottom];
  const c = [0, 0, 0];
  for (const p of v) { c[0] += p[0] / 8; c[1] += p[1] / 8; c[2] += p[2] / 8; }
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const pos: number[] = [];
  const sub = (p: Point, q: Point) => [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const [i, j, k, l] of faces) {
    for (const tri of [[i, j, k], [i, k, l]]) {
      const [a, b, d] = [v[tri[0]], v[tri[1]], v[tri[2]]];
      const n = cross(sub(a, b), sub(a, d));
      const m = [(a[0] + b[0] + d[0]) / 3 - c[0], (a[1] + b[1] + d[1]) / 3 - c[1], (a[2] + b[2] + d[2]) / 3 - c[2]];
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) pos.push(...a, ...d, ...b, ...a, ...c, ...d);
      else pos.push(...a, ...b, ...d, ...a, ...d, ...c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Accumulates flat quads/triangles whose winding is resolved against a reference point. */
class Quads {
  private pos: number[] = [];
  private emitOrder(a: Point, b: Point, c: Point, ref: Point) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const m = [(a[0] + b[0] + c[0]) / 3 - ref[0], (a[1] + b[1] + c[1]) / 3 - ref[1], (a[2] + b[2] + c[2]) / 3 - ref[2]];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) this.pos.push(...a, ...c, ...b);
    else this.pos.push(...a, ...b, ...c);
  }
  tri(a: Point, b: Point, c: Point, ref: Point) { this.emitOrder(a, b, c, ref); }
  quad(a: Point, b: Point, c: Point, d: Point, ref: Point) {
    this.emitOrder(a, b, c, ref);
    this.emitOrder(a, c, d, ref);
  }
  build(): Geometry | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    return g;
  }
}

/* Rounded-square (superellipse) section shared by the towers. p=2 circle, p=4 square. */
const superR = (theta: number, p: number) => Math.pow(
  Math.pow(Math.abs(Math.cos(theta)), p) + Math.pow(Math.abs(Math.sin(theta)), p), -1 / p);
function sectionPoint(cx: number, cz: number, angle: number, a: number, p: number, rot: number, y: number): Point {
  const r = a * superR(angle - rot, p);
  return [cx + Math.cos(angle) * r, y, cz + Math.sin(angle) * r];
}

type TowerShell = {
  wall: Geometry | null; core: Geometry | null; slats: Geometry | null;
};
/**
 * Tapered belfry shaft with real pierced louvre courses: every course is a
 * solid ring plus a row of open slots with outer/inner skins, jambs and sills.
 * A dark inner tube closes the views through the slots.
 */
function towerShell(opts: {
  cx: number; cz: number; yStart: number; neck: number; aBase: number; aNeck: number;
  pBase: number; pTop: number; rot: number; courses: number; segments: number;
  bandFrac?: number; openFrac?: number; thickness?: number; curve?: number;
}): TowerShell {
  const { cx, cz, yStart, neck, aBase, aNeck, pBase, pTop, rot, courses, segments } = opts;
  const bandFrac = opts.bandFrac ?? .3, openFrac = opts.openFrac ?? .58;
  const thickness = opts.thickness ?? .78, curve = opts.curve ?? .92;
  const q = new Quads(), core = new Quads(), slats = new Quads();
  const aAt = (y: number) => {
    const t = THREE.MathUtils.clamp((y - yStart) / (neck - yStart), 0, 1);
    return THREE.MathUtils.lerp(aBase, aNeck, Math.pow(t, curve));
  };
  const pAt = (y: number) => {
    const t = THREE.MathUtils.clamp((y - yStart) / (neck - yStart), 0, 1);
    return THREE.MathUtils.lerp(pBase, pTop, THREE.MathUtils.smoothstep(t, 0, .5));
  };
  const P = (a: number, p: number, y: number, ang: number, inset = 0) =>
    sectionPoint(cx, cz, ang, a - inset, p, rot, y);
  const axis = (y: number): Point => [cx, y, cz];
  const outerRef = (ang: number, a: number, p: number, y: number): Point => P(a, p, y, ang, -2);
  const ring = (y0: number, y1: number, inset = 0, thick = thickness) => {
    const a0 = aAt(y0), a1 = aAt(y1), p0 = pAt(y0), p1 = pAt(y1);
    const ym = (y0 + y1) / 2;
    for (let j = 0; j < segments; j++) {
      const t0 = TAU * j / segments, t1 = TAU * (j + 1) / segments, tm = (t0 + t1) / 2;
      q.quad(P(a0, p0, y0, t0, inset), P(a0, p0, y0, t1, inset), P(a1, p1, y1, t1, inset), P(a1, p1, y1, t0, inset), axis(ym));
      q.quad(P(a0, p0, y0, t0, inset + thick), P(a0, p0, y0, t1, inset + thick),
        P(a1, p1, y1, t1, inset + thick), P(a1, p1, y1, t0, inset + thick), outerRef(tm, a1, p1, ym));
      q.quad(P(a1, p1, y1, t0, inset), P(a1, p1, y1, t1, inset),
        P(a1, p1, y1, t1, inset + thick), P(a1, p1, y1, t0, inset + thick), [cx, y1 - 1, cz]);
      q.quad(P(a0, p0, y0, t0, inset), P(a0, p0, y0, t1, inset),
        P(a0, p0, y0, t1, inset + thick), P(a0, p0, y0, t0, inset + thick), [cx, y0 + 1, cz]);
    }
  };
  const pier = (y0: number, y1: number, ta: number, tb: number) => {
    const a0 = aAt(y0), a1 = aAt(y1), p0 = pAt(y0), p1 = pAt(y1);
    const ym = (y0 + y1) / 2, tm = (ta + tb) / 2;
    q.quad(P(a0, p0, y0, ta), P(a0, p0, y0, tb), P(a1, p1, y1, tb), P(a1, p1, y1, ta), axis(ym));
    q.quad(P(a0, p0, y0, ta, thickness), P(a0, p0, y0, tb, thickness),
      P(a1, p1, y1, tb, thickness), P(a1, p1, y1, ta, thickness), outerRef(tm, a1, p1, ym));
    q.quad(P(a0, p0, y0, ta), P(a1, p1, y1, ta), P(a1, p1, y1, ta, thickness), P(a0, p0, y0, ta, thickness), outerRef(tm, a1, p1, ym));
    q.quad(P(a0, p0, y0, tb), P(a1, p1, y1, tb), P(a1, p1, y1, tb, thickness), P(a0, p0, y0, tb, thickness), outerRef(tm, a1, p1, ym));
    q.quad(P(a1, p1, y1, ta), P(a1, p1, y1, tb), P(a1, p1, y1, tb, thickness), P(a1, p1, y1, ta, thickness), [cx, y1 - 1, cz]);
    q.quad(P(a0, p0, y0, ta), P(a0, p0, y0, tb), P(a0, p0, y0, tb, thickness), P(a0, p0, y0, ta, thickness), [cx, y0 + 1, cz]);
  };
  const courseH = (neck - yStart) / courses;
  for (let c = 0; c < courses; c++) {
    const y0 = yStart + c * courseH, y1 = y0 + courseH;
    const bandTop = y0 + courseH * bandFrac;
    ring(y0, bandTop);
    ring(y1 - courseH * .08, y1);
    const rowTop = y1 - courseH * .08;
    const gap = .5 * (1 - openFrac) * TAU / segments;
    for (let j = 0; j < segments; j++) {
      const t0 = TAU * j / segments + gap, t1 = TAU * (j + 1) / segments - gap;
      pier(bandTop, rowTop, t0, t1);
    }
    // horizontal louvre slats seen through the open slots
    for (const f of [.36, .68]) {
      const ys = THREE.MathUtils.lerp(bandTop, rowTop, f);
      for (let j = 0; j < segments; j++) {
        const t0 = TAU * j / segments, t1 = TAU * (j + 1) / segments;
        const a = aAt(ys) - thickness * .42, p = pAt(ys);
        slats.quad(P(a, p, ys, t0), P(a, p, ys, t1), P(a, p, ys + .2, t1), P(a, p, ys + .2, t0), axis(ys + .1));
        slats.quad(P(a, p, ys, t0), P(a, p, ys, t1), P(a, p, ys + .2, t1), P(a, p, ys + .2, t0), outerRef((t0 + t1) / 2, a, p, ys));
      }
    }
  }
  // dark core tube behind all slots
  const rows = 10;
  for (let r = 0; r < rows; r++) {
    const y0 = THREE.MathUtils.lerp(yStart, neck, r / rows), y1 = THREE.MathUtils.lerp(yStart, neck, (r + 1) / rows);
    const a0 = aAt(y0) - thickness - .16, a1 = aAt(y1) - thickness - .16;
    for (let j = 0; j < segments; j++) {
      const t0 = TAU * j / segments, t1 = TAU * (j + 1) / segments;
      core.quad(P(a0, pAt(y0), y0, t0), P(a0, pAt(y0), y0, t1), P(a1, pAt(y1), y1, t1), P(a1, pAt(y1), y1, t0), axis((y0 + y1) / 2));
    }
  }
  return { wall: q.build(), core: core.build(), slats: slats.build() };
}

/** Thick circular ring/loft with outer, inner, top and bottom faces. */
function roundBand(cx: number, cz: number, y0: number, y1: number, r0: number, r1: number, thick: number, segs = 20): Geometry | null {
  const q = new Quads();
  const P = (r: number, y: number, t: number): Point => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
  for (let j = 0; j < segs; j++) {
    const t0 = TAU * j / segs, t1 = TAU * (j + 1) / segs, tm = (t0 + t1) / 2;
    const outMid: Point = [cx + Math.cos(tm) * (Math.max(r0, r1) + 2), (y0 + y1) / 2, cz + Math.sin(tm) * (Math.max(r0, r1) + 2)];
    q.quad(P(r0, y0, t0), P(r0, y0, t1), P(r1, y1, t1), P(r1, y1, t0), [cx, (y0 + y1) / 2, cz]);
    q.quad(P(r0 - thick, y0, t0), P(r0 - thick, y0, t1), P(r1 - thick, y1, t1), P(r1 - thick, y1, t0), outMid);
    q.quad(P(r1, y1, t0), P(r1, y1, t1), P(r1 - thick, y1, t1), P(r1 - thick, y1, t0), [cx, y1 - 1, cz]);
    q.quad(P(r0, y0, t0), P(r0, y0, t1), P(r0 - thick, y0, t1), P(r0 - thick, y0, t0), [cx, y0 + 1, cz]);
  }
  return q.build();
}

export function buildSagradaFamilia(ctx: ArchitectureBuilderContext) {
  /* ---- materials: weathered Montjuïc limestone, light fresh stone, ceramic ---- */
  const aged = stone(ctx, 0x8f7c68, .9, 0, 'sandstone');
  const wall = stone(ctx, 0xa8937c, .86, 0, 'masonry');
  const stoneWall = stone(ctx, 0xab9680, .87, 0, 'sandstone');
  const copper = stone(ctx, 0x8a5c35, .42, .68, 'bronze');
  const light = stone(ctx, 0xc4b198, .82, 0, 'masonry');
  const pale = stone(ctx, 0xd8cbb6, .8, 0, 'masonry');
  const roof = stone(ctx, 0xb1a28c, .86, 0, 'masonry');
  const white = stone(ctx, 0xe9e2d4, .32, 0, 'glazedCeramic');
  const dryStone = stone(ctx, 0xd2c8b6, .78, 0, 'masonry');
  const bronze = stone(ctx, 0x5c604e, .5, .55, 'bronze');
  const shade = stone(ctx, 0x2e2a25, .92, 0, 'masonry');
  const green = stone(ctx, 0x3f6a4d, .34, 0, 'glazedCeramic');
  const blue = stone(ctx, 0x33658a, .3, 0, 'glazedCeramic');
  const amber = stone(ctx, 0xb87c2e, .32, 0, 'glazedCeramic');
  const red = stone(ctx, 0x9c4433, .32, 0, 'glazedCeramic');
  const glass = ctx.registerNightGlow(stone(ctx, 0x3d4f4a, .22, .12, 'architecturalGlass'), 0xe7b76a, .55, 0);
  const glassBlue = ctx.registerNightGlow(stone(ctx, 0x2f4d63, .2, .15, 'architecturalGlass'), 0x9fc7e8, .4, 0);
  const star = ctx.registerNightGlow(stone(ctx, 0xd6e1e5, .15, .12, 'architecturalGlass'), 0xf1e7ce, 1.25, .16);

  const add = (name: string, mat: THREE.Material, geos: Geometry[],
    layer: Parameters<typeof bunch>[3], lift: Point = [0, 9, 0], role: Parameters<typeof bunch>[5] = 'stone') => {
    const filtered = geos.filter((g): g is Geometry => Boolean(g));
    if (!filtered.length) return undefined;
    const mesh = bunch(ctx, mat, filtered.map((g) => g.scale(METRE, METRE, METRE)), layer,
      new THREE.Vector3(...lift).multiplyScalar(METRE).toArray(), role);
    if (mesh) mesh.name = 'sagrada-familia:' + name;
    return mesh;
  };

  /* ---- shared accumulators ---- */
  const bays: Geometry[] = [];
  const pane: Geometry[] = [];
  const tracery: Geometry[] = [];
  const gableTrim: Geometry[] = [];
  const roofSlopes: Geometry[] = [];
  const roofRibs: Geometry[] = [];
  const roofCourseGeos: Geometry[] = [];
  const roofCrests: Geometry[] = [];
  const roofFinialBases: Geometry[] = [];
  const roofFinials: Geometry[] = [];
  const pinnacles: Geometry[] = [];
  const pinnacleBalls: Geometry[] = [];

  /* ======================================================================== */
  /* 1. PLAN, PLINTH, STEPS                                                   */
  /* ======================================================================== */
  const APSE_Z = -22.5, APSE_R = 22.5;
  const apsePlan = (r: number, scale = 1): Plan[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI * i / 7;
      return [r * Math.cos(a) * scale, APSE_Z - r * Math.sin(a) * scale] as Plan;
    });
  const plinthParts: Geometry[] = [
    // nave + apse block
    box(46.4, 0.9, 67.9, 0, 0.45, 11.35),
    // transept arms and their buttress bases
    box(70.2, 0.9, 31.2, 0, 0.45, 0),
    box(10.4, 0.9, 39.6, 30.1, 0.45, 0),
    box(10.4, 0.9, 39.6, -30.1, 0.45, 0),
    // apse chevet and sacristy terrace
    footprint(apsePlan(APSE_R + 1.0), 0, 0.9),
    box(19.6, 0.9, 19.6, -31.4, 0.45, -31.4),
    // Nativity / Passion entrance landings
    box(4.0, 0.9, 28.4, 35.4, 0.45, 0),
    box(4.0, 0.9, 28.4, -35.4, 0.45, 0),
    // cloister terrace and Glory landing
    box(10.8, 0.9, 10.9, -35.5, 0.45, -16.95),
    box(47.6, 0.9, 4.2, 0, 0.45, 47.3),
  ];
  for (let i = 0; i < 5; i++) {
    plinthParts.push(
      box(46.8 - i * 1.2, 0.16, 1.0 + i * 0.55, 0, 0.72 - i * 0.15, 49.5 + i * 0.55),
      box(2.4, 0.16, 22, 35.8 + i * .55, 0.72 - i * .15, 0),
      box(2.4, 0.16, 22, -35.8 - i * .55, 0.72 - i * .15, 0),
    );
  }
  add('c01-plinth', aged, plinthParts, 'foundation', [0, -1.5, 0]);

  /* ======================================================================== */
  /* 2. MAIN BODY CORES (stepped nave + transept volume)                      */
  /* ======================================================================== */
  const cores: Geometry[] = [
    // outer aisles (south of transept and the short return to the apse)
    box(6.3, 26.2, 30, 18.15, 14.0, 30), box(6.3, 26.2, 30, -18.15, 14.0, 30),
    box(6.3, 26.2, 7.0, 18.15, 14.0, -19.0), box(6.3, 26.2, 7.0, -18.15, 14.0, -19.0),
    // inner aisles (30 m vaults), south arm and north return (kept clear of the recessed glazing)
    box(5.0, 40.4, 30, 11.2, 21.1, 30), box(5.0, 40.4, 30, -11.2, 21.1, 30),
    box(5.0, 40.4, 7.0, 11.2, 21.1, -19.0), box(5.0, 40.4, 7.0, -11.2, 21.1, -19.0),
    // central nave (45 m vault)
    box(12.8, 49.4, 30, 0, 25.6, 30), box(12.8, 49.4, 7.0, 0, 25.6, -19.0),
    // transept side aisles (30 m vault), set back 1.3 m behind the facade plane
    box(11.4, 40.4, 5.5, 20.7, 21.1, 10.95), box(11.4, 40.4, 5.5, 20.7, 21.1, -10.95),
    box(11.4, 40.4, 5.5, -20.7, 21.1, 10.95), box(11.4, 40.4, 5.5, -20.7, 21.1, -10.95),
    // transept central strip (45 m vault)
    box(11.4, 49.4, 12.8, 20.7, 25.6, 0), box(11.4, 49.4, 12.8, -20.7, 25.6, 0),
    // four crossing piers rising to the evangelist tower bases at 45 m
    box(3.8, 44.1, 3.8, 6.4, 22.95, 6.4), box(3.8, 44.1, 3.8, -6.4, 22.95, 6.4),
    box(3.8, 44.1, 3.8, 6.4, 22.95, -6.4), box(3.8, 44.1, 3.8, -6.4, 22.95, -6.4),
  ];
  add('c01-nave-and-crossing', stoneWall, cores, 'structure', [0, 10, 0]);

  /* ======================================================================== */
  /* 3. GABLED BAY WALLS OF THE NAVE + TRANSEPT CORNERS                       */
  /* ======================================================================== */
  const rose = (place: (g: Geometry) => Geometry, localX: number, y: number, r: number, depth = -0.55) => {
    const zt = depth;
    tracery.push(place(new THREE.TorusGeometry(r, .17, 5, 26).translate(localX, y, zt)));
    tracery.push(place(new THREE.TorusGeometry(r * .52, .11, 5, 20).translate(localX, y, zt)));
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10 + .15;
      tracery.push(place(bar([localX + Math.cos(a) * r * .18, y + Math.sin(a) * r * .18, zt],
        [localX + Math.cos(a) * r, y + Math.sin(a) * r, zt], .10, .14)));
    }
  };
  const glazingOf = (shape: Plan[], depth: number) => relief(shape, .07).translate(0, 0, depth);
  type Tier = 'outer' | 'upper' | 'corner';
  const bay = (place: (g: Geometry) => Geometry, span: number, tier: Tier, lift: Point) => {
    const hw = span / 2 - .42;
    let base: number, eave: number, peak: number;
    const holes: Plan[][] = [];
    const addWindow = (shape: Plan[], glassZ: number) => {
      holes.push(shape);
      pane.push(place(glazingOf(shape, glassZ)));
    };
    let wallGeos: Geometry;
    if (tier === 'outer') {
      base = 0.9; eave = 27.2; peak = 41.2;
      const win = lancet(2.35, 4.2, 11.0, 13.6);
      addWindow(win, -.72);
      addWindow(circlePoints(0, 20.3, 2.25), -.72);
      addWindow(circlePoints(0, 32.4, .92), -.66);
      rose(place, 0, 20.3, 2.25);
      tracery.push(place(bar([0, 4.2, -.5], [0, 13.3, -.5], .15, .18)));
      tracery.push(place(bar([-1.18, 8.6, -.5], [1.18, 8.6, -.5], .12, .16)));
      wallGeos = panelGeometry(gableOutline(hw, base, eave, peak), holes, 1.0);
      // gable apex fruit basket
      roofFinialBases.push(place(cylinder(.46, .3, 1.3, 0, peak - .05, .1, 8)));
      roofFinials.push(place(sphere(.58, 0, peak + 1.65, .1, 9, 7)));
    } else if (tier === 'upper') {
      base = 30.4; eave = 41.5; peak = 49.5;
      addWindow(lancet(2.3, 32.2, 37.2, 40.4), -.72);
      addWindow(circlePoints(0, 44.2, .9), -.66);
      tracery.push(place(bar([0, 32.2, -.5], [0, 40.2, -.5], .14, .18)));
      wallGeos = panelGeometry(gableOutline(hw, base, eave, peak), holes, 1.0);
      pinnacleBalls.push(place(cylinder(.34, .2, 1.6, 0, peak - .1, .1, 6)), place(sphere(.33, 0, peak + 1.7, .1, 8, 6)));
    } else {
      base = 0.9; eave = 41.5; peak = 49.5;
      addWindow(lancet(2.6, 5.0, 15.2, 20.0), -.72);
      addWindow(circlePoints(0, 28.6, 2.15), -.72);
      addWindow(circlePoints(0, 44.4, .92), -.66);
      rose(place, 0, 28.6, 2.15);
      tracery.push(place(bar([0, 5.0, -.5], [0, 19.6, -.5], .15, .18)));
      wallGeos = panelGeometry(gableOutline(hw, base, eave, peak), holes, 1.0);
      roofFinialBases.push(place(cylinder(.46, .3, 1.3, 0, peak - .05, .1, 8)));
      roofFinials.push(place(sphere(.58, 0, peak + 1.65, .1, 9, 7)));
    }
    bays.push(place(wallGeos));
    // projecting raking cornice along the gable slopes
    for (const s of [-1, 1]) {
      gableTrim.push(place(bar([s * hw, eave + .12, .18], [0, peak + .12, .18], .34, .42)));
    }
    gableTrim.push(place(bar([-hw, eave + .05, .16], [hw, eave + .05, .16], .26, .4)));
    void lift;
  };

  const bayCentres = (from: number, to: number) => {
    const centres: number[] = [];
    for (let c = from + 3.75; c < to; c += 7.5) centres.push(c);
    return centres;
  };
  const southBays = bayCentres(15, 45); // 18.75 26.25 33.75 41.25
  const northBay = -18.75;
  for (const side of [-1, 1]) {
    // outer aisle wall x = ±22.5 (faces ±X); local +x maps to world -Z on the east side
    const outerAngle = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const z of [...southBays, northBay]) {
      const outerPlace = (g: Geometry) => mount(g, [side * 22.5, z], outerAngle);
      bay(outerPlace, 7.5, 'outer', [0, 10, 0]);
    }
    // upper inner-aisle wall x = ±15
    for (const z of [...southBays, northBay]) {
      const upperPlace = (g: Geometry) => mount(g, [side * 15, z], outerAngle);
      bay(upperPlace, 7.5, 'upper', [0, 12, 0]);
    }
    // outer-aisle buttresses with pinnacles
    for (const z of [-22.5, -15, 15, 22.5, 30, 37.5, 45]) {
      pinnacles.push(
        box(1.1, 29.6, 1.0, side * 22.75, 15.7, z),
        box(1.55, .5, 1.45, side * 22.85, 30.35, z),
        cylinder(.28, .76, 11.4, side * 22.95, 30.6, z, 8),
      );
      for (const cy of [33.6, 36.2, 38.8]) {
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + .78;
          pinnacleBalls.push(sphere(.27, side * 22.95 + Math.cos(a) * .5, cy, z + Math.sin(a) * .5, 7, 5));
        }
      }
      roofFinials.push(sphere(.52, side * 22.95, 42.72, z, 9, 7));
    }
    // upper aisle buttresses
    for (const z of [-22.5, -15, 15, 22.5, 30, 37.5, 45]) {
      pinnacles.push(
        box(.95, 14.6, .9, side * 15.32, 37.8, z),
        box(1.35, .42, 1.25, side * 15.42, 45.1, z),
        cylinder(.24, .66, 9.1, side * 15.5, 45.3, z, 8),
      );
      for (const cy of [47.8, 50.2]) {
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + .78;
          pinnacleBalls.push(sphere(.23, side * 15.5 + Math.cos(a) * .44, cy, z + Math.sin(a) * .44, 7, 5));
        }
      }
      roofFinials.push(sphere(.45, side * 15.5, 54.92, z, 9, 7));
    }
    // transept corner returns z = ±15 for |x| > 22.5 (full-height 30 m-vault wall)
    for (const zSide of [-1, 1]) {
      const angle = zSide > 0 ? 0 : Math.PI;
      const place = (g: Geometry) => mount(g, [side * 26.25, zSide * 15], angle);
      bay(place, 7.5, 'corner', [0, 13, 0]);
      pinnacles.push(box(1.0, 30.0, 1.1, side * 22.75, 15.9, zSide * 15.3));
    }
  }

  /* ---- roofs: stepped lean-to slabs + pitched central roofs ---- */
  const roofSouthSlabs = (prof: Plan[], x0?: number) => {
    // prof in (x, y): extrude along +Z at z=15 for 30 m
    const g = relief(prof, 30).translate(0, 0, 15);
    roofSlopes.push(x0 === undefined ? g : g.translate(x0, 0, 0));
  };
  for (const side of [-1, 1]) {
    const outerProf: Plan[] = side > 0
      ? [[15, 31.75], [22.5, 27.25], [22.5, 26.55], [15, 31.05]]
      : [[-15, 31.75], [-22.5, 27.25], [-22.5, 26.55], [-15, 31.05]];
    roofSouthSlabs(outerProf);
    const northOuter = relief(outerProf, 7.5).translate(0, 0, -22.5);
    roofSlopes.push(northOuter);
    const innerProf: Plan[] = side > 0
      ? [[7.5, 46.75], [15, 41.6], [15, 40.9], [7.5, 46.05]]
      : [[-7.5, 46.75], [-15, 41.6], [-15, 40.9], [-7.5, 46.05]];
    roofSouthSlabs(innerProf);
    roofSlopes.push(relief(innerProf, 7.5).translate(0, 0, -22.5));
    // eave crests & tile courses on the aisle roofs
    roofCrests.push(box(.28, .22, 30, side * 22.5, 27.3, 30), box(.28, .22, 7.5, side * 22.5, 27.3, -18.75));
    for (let z = 15.6; z < 45; z += 1.05) {
      roofRibs.push(bar([side * 22.45, 27.32, z], [side * 15.05, 31.72, z], .1, .08));
      roofRibs.push(bar([side * 15.05, 41.62, z], [side * 7.55, 46.72, z], .1, .08));
    }
    for (let z = -22.2; z < -15; z += 1.05) {
      roofRibs.push(bar([side * 22.45, 27.32, z], [side * 15.05, 31.72, z], .1, .08));
      roofRibs.push(bar([side * 15.05, 41.62, z], [side * 7.55, 46.72, z], .1, .08));
    }
  }
  // central nave pitched roof: south arm and short return north of the transept
  roofSlopes.push(relief([[-7.5, 50.5], [7.5, 50.5], [0, 56.5]], 30).translate(0, 0, 15));
  roofSlopes.push(relief([[-7.5, 50.5], [7.5, 50.5], [0, 56.5]], 7.5).translate(0, 0, -22.5));
  roofCrests.push(box(1.0, .38, 30, 0, 56.62, 30), box(1.0, .38, 7.5, 0, 56.62, -18.75));
  for (const side of [-1, 1]) {
    for (let z = 15.5; z < 45; z += 1.0) {
      roofRibs.push(bar([side * 7.45, 50.56, z], [0, 56.42, z], .1, .08));
    }
    for (let z = -22.1; z < -15; z += 1.0) roofRibs.push(bar([side * 7.45, 50.56, z], [0, 56.42, z], .1, .08));
    // gable-apex flanking pinnacles on the central cornice
    for (let z = 15; z <= 45; z += 7.5) {
      pinnacles.push(box(.9, 4.2, .9, side * 7.55, 52.7, z), cylinder(.22, .54, 4.7, side * 7.55, 54.8, z, 8));
      roofFinials.push(sphere(.36, side * 7.55, 59.82, z, 9, 7));
    }
  }
  // ridge fruit baskets on the central nave
  for (let z = 17; z <= 45; z += 7.0) {
    roofFinialBases.push(cylinder(.7, .42, 2.0, 0, 56.8, z, 8));
    roofFinials.push(sphere(.84, 0, 58.9, z, 9, 7));
  }

  // transept roofs (x beyond the crossing skirt / beyond the nave) 
  for (const side of [-1, 1]) {
    // side aisles of the transept: z from ±7.5 to ±15, x 15..30
    for (const zSide of [-1, 1]) {
      const prof: Plan[] = zSide > 0
        ? [[7.5, 46.75], [15, 41.6], [15, 40.9], [7.5, 46.05]]
        : [[-7.5, 46.75], [-15, 41.6], [-15, 40.9], [-7.5, 46.05]];
      const g = relief(prof, 15).rotateY(-Math.PI / 2); // profile x -> world z, extrusion -> -X
      roofSlopes.push(g.translate(side > 0 ? 30 : -15, 0, 0));
    }
    // central strip pitched roof: z in [-7.5, 7.5], x 10.5..30
    const central = relief([[-7.5, 50.5], [7.5, 50.5], [0, 56.5]], 19.5).rotateY(-Math.PI / 2);
    roofSlopes.push(central.translate(side > 0 ? 30 : -10.5, 0, 0));
    roofCrests.push(box(19.5, .38, 1.0, side * 20.25, 56.62, 0));
    for (let x = 11.2; x < 30; x += 1.0) {
      for (const zSide of [-1, 1]) {
        roofRibs.push(bar([side * x, 50.56, zSide * 7.45], [side * x, 56.42, 0], .1, .08));
      }
    }
    for (let z = 8.2; z < 15; z += 1.05) {
      roofRibs.push(bar([side * 15.05, 41.62, Math.sign(z) * z], [side * 29.9, 41.62, Math.sign(z) * z], .1, .08));
    }
    // side roof crests
    roofCrests.push(box(.28, .22, 15, side * 29.9, 41.66, 11.25), box(.28, .22, 15, side * 29.9, 41.66, -11.25));
  }
  // horizontal tile courses on the central roof slopes
  for (let k = 1; k < 9; k++) {
    const t = k / 9;
    roofCourseGeos.push(
      box(15 * t, .08, 30, 0, 56.5 - (56.5 - 50.5) * t + .08, 30),
      box(15 * t, .08, 7.5, 0, 56.5 - (56.5 - 50.5) * t + .08, -18.75),
    );
    for (const side of [-1, 1]) {
      roofCourseGeos.push(
        box(19.5, .08, 15 * t, side * 20.25, 56.5 - 6 * t + .08, 0),
        box(.09, .1, 15, side * (22.55 - 7.5 * t), 27.25 + 4.5 * t + .12, 30),
      );
      for (const zs of [-1, 1]) {
        roofCourseGeos.push(box(.09, .1, 7.5, side * (22.55 - 7.5 * t), 27.25 + 4.5 * t + .12, zs * 18.75));
      }
    }
  }
  // crossing skirt from the roof saddle up to the tower base
  const skirtCircle: Plan[] = Array.from({ length: 24 }, (_, i) => {
    const a = TAU * i / 24; return [Math.cos(a) * 10.5, Math.sin(a) * 10.5];
  });
  roofSlopes.push(loftPlans([[-11.0, -11.0], [11.0, -11.0], [11.0, 11.0], [-11.0, 11.0]], skirtCircle, 57.2, 64.6));
  roofSlopes.push(footprint(skirtCircle, 64.3, .4));
  roofCrests.push(box(22.3, .34, .5, 0, 57.3, -11.0), box(22.3, .34, .5, 0, 57.3, 11.0),
    box(.5, .34, 22.3, 11.0, 57.3, 0), box(.5, .34, 22.3, -11.0, 57.3, 0));
  for (const [x, z] of [[-11, -11], [11, -11], [11, 11], [-11, 11]]) {
    roofFinialBases.push(cylinder(.56, .3, 1.8, x * .97, 57.5, z * .97, 8));
    roofFinials.push(sphere(.62, x * .97, 59.6, z * .97, 9, 7));
  }

  /* ======================================================================== */
  /* 4. APSE: SEVEN RADIAL CHAPELS, BUTTRESS PINNACLES, TRENCADIS             */
  /* ======================================================================== */
  const apseCores: Geometry[] = [
    footprint(apsePlan(APSE_R - 1.15), 0, 41.2),
    footprint(apsePlan(APSE_R * .6, .86), 41.2, 15.2),
  ];
  const apseMosaic: Geometry[][] = [[], [], [], []];
  const apseFigures: Geometry[] = [];
  const apseStone: Geometry[] = [];
  const chord = 2 * APSE_R * Math.sin(Math.PI / 14);
  for (let index = 0; index < 7; index++) {
    const a = Math.PI * (index + .5) / 7;
    const angle = Math.PI / 2 + a;
    const rMid = APSE_R * Math.cos(Math.PI / 14);
    const centre: Plan = [rMid * Math.cos(a), APSE_Z - rMid * Math.sin(a)];
    const place = (g: Geometry) => mount(g, centre, angle);
    // outer chapel bay: tall lancet + rose + small gable oculus
    const oHoles: Plan[][] = [];
    const oval = lancet(3.0, 4.6, 15.0, 19.4);
    const oRose = circlePoints(0, 28.6, 2.35);
    const oOculus = circlePoints(0, 44.6, .95);
    oHoles.push(oval, oRose, oOculus);
    bays.push(place(panelGeometry(gableOutline(chord / 2 - .4, .9, 41.5, 49.5), oHoles, 1.0)));
    pane.push(place(glazingOf(oval, -.72)), place(glazingOf(oRose, -.72)), place(glazingOf(oOculus, -.66)));
    rose(place, 0, 28.6, 2.35);
    for (const s of [-1, 1]) {
      gableTrim.push(place(bar([s * (chord / 2 - .4), 41.6, .18], [0, 49.6, .18], .34, .42)));
    }
    roofFinialBases.push(place(cylinder(.44, .28, 1.25, 0, 49.5, .1, 8)));
    roofFinials.push(place(sphere(.56, 0, 51.1, .1, 9, 7)));
    // three small trencadis shards on the outer gable above the rose
    for (const [ox, oy, ow, colour] of [[-1.25, 47.2, .82, (index + 1) % 4], [1.25, 47.2, .82, (index + 2) % 4], [0, 48.3, .7, index % 4]] as const) {
      const tri: Plan[] = [[ox - ow / 2, oy], [ox + ow / 2, oy], [ox, oy + .85]];
      apseMosaic[colour].push(place(relief(tri, .16).translate(0, 0, .96)));
    }
    // inner apse tier (sanctuary, 75 m vault) with trencadis gable
    const innerR = APSE_R * .6;
    const iCentre: Plan = [innerR * Math.cos(a) * .93, APSE_Z - innerR * Math.sin(a) * .93];
    const iAngle = angle;
    const iChord = 2 * innerR * Math.sin(Math.PI / 14) * .93;
    const iPlace = (g: Geometry) => mount(g, iCentre, iAngle);
    const iHoles: Plan[][] = [];
    const iWin = lancet(3.0, 45.6, 51.2, 55.0);
    iHoles.push(iWin);
    bays.push(iPlace(panelGeometry(gableOutline(iChord / 2 - .35, 43.2, 56.2, 62.8), iHoles, 1.0)));
    pane.push(iPlace(glazingOf(iWin, -.72)));
    for (const s of [-1, 1]) gableTrim.push(iPlace(bar([s * (iChord / 2 - .35), 56.3, .18], [0, 62.9, .18], .32, .4)));
    // coloured trencadis shards covering the inner gable in four radiating rows
    const gableRows: Array<[number, number, number, number, number]> = [
      [56.7, 4, .98, 1.18, .92], [58.25, 4, .82, 1.22, .8], [59.8, 3, .7, 1.18, .68], [61.2, 1, .9, 1.15, 0],
    ];
    for (let row = 0; row < gableRows.length; row++) {
      const [ry, count, sw, sh, step] = gableRows[row];
      for (let k = 0; k < count; k++) {
        const sx = step ? (k - (count - 1) / 2) * step : 0;
        const colour = (row * 3 + k * 2 + index) % 4;
        const up = (row + k) % 2 === 0;
        const tri: Plan[] = up
          ? [[sx - sw / 2, ry], [sx + sw / 2, ry], [sx, ry + sh]]
          : [[sx - sw / 2, ry + sh], [sx + sw / 2, ry + sh], [sx, ry]];
        apseMosaic[colour].push(iPlace(relief(tri, .16).translate(0, 0, .96)));
      }
    }
    // white figure crowning the gable
    apseFigures.push(
      iPlace(lathe([[.34, 0], [.4, .38], [.31, 1.05], [.2, 1.52], [.09, 1.78]], 0, 62.86, .26, 10)),
      iPlace(sphere(.25, 0, 64.9, .26, 10, 8)),
      iPlace(bar([-.27, 64.0, .26], [-.55, 63.6, .26], .12, .15)),
      iPlace(bar([.27, 64.0, .26], [.52, 63.65, .26], .12, .15)),
    );
    // radial roof slab from inner gable base to outer eave
    const a0 = Math.PI * index / 7, a1 = Math.PI * (index + 1) / 7;
    const pIn = (rad: number, ang: number, y: number): Point => [rad * Math.cos(ang), y, APSE_Z - rad * Math.sin(ang)];
    roofSlopes.push(hexa(
      [pIn(innerR * .94, a0, 56.0), pIn(innerR * .94, a1, 56.0), pIn(APSE_R * .94, a1, 41.4), pIn(APSE_R * .94, a0, 41.4)],
      [pIn(innerR * .94, a0, 55.1), pIn(innerR * .94, a1, 55.1), pIn(APSE_R * .94, a1, 40.6), pIn(APSE_R * .94, a0, 40.6)],
    ));
    // roof tile ribs & crest along the radial bay
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const ang = THREE.MathUtils.lerp(a0, a1, t);
      roofRibs.push(bar(pIn(innerR * .94, ang, 56.05), pIn(APSE_R * .94, ang, 41.45), .1, .08));
    }
    for (let rr = .3; rr < 1; rr += .16) {
      const rad = THREE.MathUtils.lerp(innerR * .94, APSE_R * .94, rr);
      const y = THREE.MathUtils.lerp(56.0, 41.4, rr) + .1;
      roofRibs.push(bar(pIn(rad, a0, y), pIn(rad, a1, y), .09, .08));
    }
  }
  // apse buttresses at the six interior polygon vertices, with tall needle pinnacles
  for (let i = 1; i < 7; i++) {
    const a = Math.PI * i / 7;
    const bx = (APSE_R + 1.15) * Math.cos(a), bz = APSE_Z - (APSE_R + 1.15) * Math.sin(a);
    const n: Plan = [Math.cos(a), -Math.sin(a)];
    const tang = Math.atan2(n[0], n[1]) + Math.PI / 2;
    apseStone.push(
      rotBox(2.0, 42.0, 1.55, bx, 21.9, bz, tang),
      rotBox(2.5, .55, 2.0, bx, 43.0, bz, tang),
    );
    apseStone.push(cylinder(.3, .98, 28.0, bx, 43.3, bz, 8));
    for (const cy of [48, 52.5, 57, 61.5, 66]) {
      for (let k = 0; k < 4; k++) {
        const t = k * Math.PI / 2 + i * .4;
        apseStone.push(sphere(.32, bx + Math.cos(t) * .62, cy, bz + Math.sin(t) * .62, 7, 5));
      }
    }
    for (let k = 0; k < 4; k++) {
      const t = k * Math.PI / 2;
      apseStone.push(new THREE.ConeGeometry(.26, 1.3, 5).translate(bx + Math.cos(t) * .42, 71.85, bz + Math.sin(t) * .42));
    }
    roofFinials.push(sphere(.64, bx, 72.2, bz, 10, 7));
  }
  const apseChapelsMesh = add('c01-seven-apse-chapels', stoneWall, apseCores, 'structure', [0, 10, -4]);
  if (apseChapelsMesh) { apseChapelsMesh.userData.chapelCount = 7; apseChapelsMesh.userData.radialBays = 7; }
  const apseMesh = add('c01-apse-buttresses-and-pinnacles', light, apseStone, 'structure', [0, 14, -6]);
  if (apseMesh) apseMesh.userData.buttressPinnacles = 6;
  add('c02-apse-trencadis-blue', blue, apseMosaic[0], 'facade', [0, 10, -6], 'accent');
  add('c02-apse-trencadis-amber', amber, apseMosaic[1], 'facade', [0, 10, -6], 'accent');
  add('c02-apse-trencadis-green', green, apseMosaic[2], 'facade', [0, 10, -6], 'accent');
  add('c02-apse-trencadis-red', red, apseMosaic[3], 'facade', [0, 10, -6], 'accent');
  add('c02-apse-gable-figures', white, apseFigures, 'crown', [0, 14, -6], 'accent');

  /* ======================================================================== */
  /* 5. NATIVITY FACADE (east, +X): thick gabled bays, three deep portals      */
  /* ======================================================================== */
  const natPlace = (g: Geometry) => mount(g, [29.6, 0], Math.PI / 2);
  const nativityMassif: Geometry[] = [];
  const nativityRecess: Geometry[] = [];
  const nativityTrim: Geometry[] = [];
  const nativitySculpt: Geometry[] = [];
  const nativityPortals: Geometry[] = [];
  const nativityGlass: Geometry[] = [];
  let voussoirCount = 0, natFigureCount = 0;
  const natPortals = [
    { lx: 0, w: 4.6, spring: 12.0, top: 22.0, roseY: 34.4, roseR: 2.15, upper: [2.2, 39.6, 45.2, 48.8] as const, eave: 50.5, peak: 60.5 },
    { lx: 10, w: 4.0, spring: 9.2, top: 15.6, roseY: 25.6, roseR: 1.75, upper: [1.9, 29.8, 35.2, 39.2] as const, eave: 42.5, peak: 50.0 },
    { lx: -10, w: 4.0, spring: 9.2, top: 15.6, roseY: 25.6, roseR: 1.75, upper: [1.9, 29.8, 35.2, 39.2] as const, eave: 42.5, peak: 50.0 },
  ];
  for (const p of natPortals) {
    const opening = lancet(p.w, .9, p.spring, p.top);
    const roseHole = circlePoints(0, p.roseY, p.roseR);
    const upperHole = lancet(p.upper[0], p.upper[1], p.upper[2], p.upper[3]);
    const shift = (pts: Plan[]): Plan[] => pts.map(([x, y]) => [x + p.lx, y] as Plan);
    nativityMassif.push(natPlace(panelGeometry(
      shift(gableOutline(3.0, .9, p.eave, p.peak)),
      [shift(opening), shift(roseHole), shift(upperHole)], 3.0,
    )));
    nativityGlass.push(
      natPlace(relief(upperHole, .08).translate(p.lx, 0, -.98)),
      natPlace(relief(circlePoints(p.lx, p.roseY, p.roseR, 20), .08).translate(0, 0, -.98)),
    );
    nativityRecess.push(natPlace(relief(opening, .16).translate(p.lx, 0, -2.72)));
    nativityTrim.push(
      natPlace(bar([p.lx - 3, p.eave + .15, .16], [p.lx, p.peak + .15, .16], .36, .5)),
      natPlace(bar([p.lx + 3, p.eave + .15, .16], [p.lx, p.peak + .15, .16], .36, .5)),
      natPlace(bar([p.lx - 3, p.eave, .12], [p.lx + 3, p.eave, .12], .3, .45)),
    );
    // rose tracery
    nativityTrim.push(
      natPlace(new THREE.TorusGeometry(p.roseR, .15, 5, 26).translate(p.lx, p.roseY, -.3)),
      natPlace(new THREE.TorusGeometry(p.roseR * .5, .1, 5, 20).translate(p.lx, p.roseY, -.3)),
    );
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10;
      nativityTrim.push(natPlace(bar(
        [p.lx + Math.cos(a) * p.roseR * .16, p.roseY + Math.sin(a) * p.roseR * .16, -.3],
        [p.lx + Math.cos(a) * p.roseR, p.roseY + Math.sin(a) * p.roseR, -.3], .09, .13)));
    }
    nativityTrim.push(
      natPlace(bar([p.lx, p.upper[1], -.34], [p.lx, p.upper[3] - .2, -.34], .12, .16)),
      natPlace(bar([p.lx - p.upper[0] / 2 + .1, (p.upper[1] + p.upper[2]) / 2, -.34],
        [p.lx + p.upper[0] / 2 - .1, (p.upper[1] + p.upper[2]) / 2, -.34], .1, .15)),
    );
    // three stepped projecting orders frame the 3 m deep portal (0.30 / 0.58 / 0.86 m embrasure)
    let innerOrder = opening;
    for (const [off, z0, depth] of [[.3, -.2, .52], [.58, .02, .82], [.86, .18, 1.08]] as const) {
      const outerOrder = lancet(p.w + off * 2, .9, p.spring, p.top + off * 1.4);
      nativityTrim.push(natPlace(frameWithHole(outerOrder, innerOrder, depth).translate(p.lx, 0, z0)));
      innerOrder = outerOrder;
    }
    // slim pinnacles flanking each portal eave
    for (const s of [-1, 1]) {
      nativityTrim.push(natPlace(cylinder(.12, .36, 3.8, p.lx + s * 2.55, p.eave - .4, .5, 8)),
        natPlace(sphere(.22, p.lx + s * 2.55, p.eave + 3.55, .5, 8, 6)));
    }
    const vous = lancet(p.w + .34, .9, p.spring, p.top + .5).slice(2, -2);
    for (let i = 0; i < vous.length - 1; i++) {
      const [ax, ay] = vous[i], [bx, by] = vous[i + 1];
      nativityTrim.push(natPlace(bar([p.lx + ax, ay, .42], [p.lx + bx, by, .42], .3 + .04 * (i % 2), .5)));
      voussoirCount++;
    }
    const topPt = opening.reduce((b, q) => q[1] > b[1] ? q : b, opening[0]);
    nativityTrim.push(natPlace(box(.5, .62, .66, p.lx + topPt[0], topPt[1] - .18, .55)));
    // side portal gable cross/finial? crown finials are added after the loop
    for (const s of [-1, 1]) {
      const rx = p.lx + s * p.w * .46, ry = p.spring + .5;
      nativityTrim.push(natPlace(new THREE.TorusGeometry(.42, .075, 6, 18).translate(rx, ry, .52)));
      for (let sp = 0; sp < 8; sp++) {
        const a = sp * TAU / 8;
        nativityTrim.push(natPlace(bar([rx, ry, .48], [rx + Math.cos(a) * .46, ry + Math.sin(a) * .46, .48], .055, .1)));
      }
      const fx = p.lx + s * (p.w / 2 - .12), fy = p.spring * .36 + .6;
      nativityPortals.push(
        natPlace(lathe([[.26, 0], [.34, .5], [.31, 1.05], [.23, 1.5], [.13, 1.82], [.04, 2.0]], fx, fy, .5, 10)),
        natPlace(sphere(.21, fx, fy + 2.2, .5, 9, 7)),
      );
      nativitySculpt.push(
        natPlace(bar([fx - .12, fy + 1.66, .5], [fx - .5, fy + 1.24, .5], .09, .12)),
        natPlace(bar([fx + .12, fy + 1.66, .5], [fx + .45, fy + 1.42, .5], .085, .11)),
      );
      natFigureCount++;
      for (let g = 0; g < 8; g++) {
        const gx = fx + (g - 3.5) * .16, gy = fy - .34 + Math.abs(g - 3.5) * .1;
        nativitySculpt.push(natPlace(sphere(.125, gx, gy, .62 + (g % 2) * .06, 8, 6)));
      }
    }
    // bronze door: centre seam, two leaves with raised panels, stud rows and hinge bands
    nativityRecess.push(natPlace(box(.16, p.top - 1.4, .22, p.lx, (p.top + .9) / 2, -2.6)));
    for (const s of [-1, 1]) {
      const leafX = p.lx + s * (p.w / 4 - .04);
      const leafH = p.top - 1.2;
      nativityRecess.push(natPlace(box(p.w * .34, leafH * .62, .12, leafX, .9 + leafH * .5, -2.58)));
      for (const yy of [.9 + leafH * .16, .9 + leafH * .5, .9 + leafH * .84]) {
        nativityRecess.push(natPlace(bar([leafX - p.w * .19, yy, -2.5], [leafX + p.w * .19, yy, -2.5], .16, .22)));
      }
      for (let st = 0; st < 6; st++) {
        const yy = .9 + leafH * (.12 + st * .15);
        nativityRecess.push(natPlace(sphere(.13, leafX - s * p.w * .13, yy, -2.46, 8, 6)),
          natPlace(sphere(.13, leafX + s * p.w * .13, yy, -2.46, 8, 6)));
      }
    }
  }
  // four massive tower piers (two inner, two corner) carrying the belfries
  for (const lx of [-5, 5]) {
    nativityMassif.push(natPlace(box(4.0, 33.1, 3.1, lx, 17.45, 1.55)));
    for (const y of [8.5, 16.5, 24.5]) nativityTrim.push(natPlace(box(4.3, .38, 3.4, lx, y, 1.55)));
    nativityPortals.push(natPlace(lathe([[.32, 0], [.4, .5], [.36, 1.15], [.27, 1.6], [.12, 1.9], [.04, 2.05]], lx, 9.2, 3.2, 10)),
      natPlace(sphere(.24, lx, 11.45, 3.2, 9, 7)));
  }
  for (const lx of [-16.1, 16.1]) {
    nativityMassif.push(natPlace(box(6.2, 33.1, 3.1, lx, 17.45, 1.55)));
    for (const y of [9.0, 17.0, 25.0]) nativityTrim.push(natPlace(box(6.5, .4, 3.4, lx, y, 1.55)));
  }
  // cypress Tree of Life, white doves and cross (central gable apex)
  const cypress = natPlace(lathe([[.5, 0], [2.0, 1.0], [2.15, 4.2], [1.4, 9.0], [.55, 13.2], [.06, 15.0]], 0, 46.2, 3.2, 18));
  const cypressBirds: Geometry[] = [];
  for (const [x, y, z] of [[-1.35, 52.4, 3.9], [1.4, 54.2, 4.05], [-1.0, 56.4, 3.85], [.75, 58.6, 3.65], [-.4, 60.6, 3.4]]) {
    cypressBirds.push(natPlace(sphere(.29, x, y, z, 8, 6)), natPlace(bar([x - .48, y + .2, z], [x + .46, y + .15, z], .13, .2)));
  }
  cypressBirds.push(natPlace(box(2.4, .32, .32, 0, 63.6, 2.9)), natPlace(box(.42, 3.9, .34, 0, 62.0, 2.9)));
  nativityPortals.push(natPlace(box(2.8, 1.5, 4.6, 0, 45.7, 1.9)));
  // symbolic finials crowning the outer portal gables
  const natFinials: Geometry[] = [];
  // south (Faith): Montserrat rock
  for (const [rx, ry, rz, s] of [[-.4, 47.4, 1.8, 1.05], [.6, 47.8, 1.7, .8], [-.1, 48.9, 1.75, .66], [-.75, 49.0, 1.65, .55], [.6, 48.85, 1.6, .6]] as const) {
    natFinials.push(natPlace(new THREE.DodecahedronGeometry(s).scale(1.1, 1.3, .95).translate(-10 + rx, ry + .5, rz + 2.6)));
  }
  natFinials.push(natPlace(new THREE.ConeGeometry(.36, 1.5, 6).translate(-10.05, 52.0, 4.5)));
  natFinials.push(natPlace(box(2.2, .44, 1.5, -10, 46.7, 3.8)), natPlace(box(3.2, .9, 5.6, -10, 45.9, 2.1)), natPlace(box(3.2, .9, 5.6, 10, 45.9, 2.1)));
  // north (Hope): Eucharistic sprigs, all-seeing eye and hand
  natFinials.push(
    natPlace(box(1.3, .42, 1.35, 10, 46.9, 4.0)),
    natPlace(bar([10, 47.0, 4.65], [10, 53.1, 4.65], .2, .25)),
    natPlace(new THREE.CylinderGeometry(.46, .46, .12, 18).rotateX(Math.PI / 2).translate(10, 53.35, 4.7)),
  );
  for (const s of [-1, 1]) {
    natFinials.push(natPlace(bar([10 + s * .18, 52.9, 4.62], [10 + s * .76, 55.4, 4.62], .09, .11)));
    for (let g = 0; g < 4; g++) {
      const t = .25 + g * .2;
      natFinials.push(natPlace(sphere(.12, 10 + s * (.18 + .58 * t), 52.95 + 2.5 * t, 4.64, 6, 5)));
    }
  }
  natFinials.push(
    natPlace(new THREE.TorusGeometry(.38, .08, 6, 24).translate(10, 56.2, 4.7)),
    natPlace(sphere(.12, 10, 56.2, 4.7, 8, 6)),
    natPlace(box(.44, .48, .17, 10, 57.0, 4.7)),
  );
  for (const [f, lean] of [[-.25, -.24], [-.08, -.07], [.08, .07], [.25, .24]] as const) {
    natFinials.push(natPlace(bar([10 + f, 57.2, 4.7], [10 + f + lean, 57.8, 4.7], .09, .13)));
  }
  // gable crosses on the side bays
  for (const lx of [-10, 10]) {
    natFinials.push(natPlace(box(.24, 2.6, .26, lx, 51.6, .3)), natPlace(box(1.2, .24, .26, lx, 52.3, .3)));
  }
  add('c03-nativity-facade-massif', stoneWall, nativityMassif, 'facade', [10, 10, 0]);
  add('c03-nativity-portals', aged, nativityPortals, 'facade', [10, 10, 0]);
  add('c03-nativity-recesses', bronze, nativityRecess, 'facade', [10, 10, 0], 'recess');
  add('c03-nativity-archivolts-rosettes-and-keystones', light, nativityTrim, 'facade', [10, 10, 0]);
  add('c03-nativity-sculpture-frieze-and-grapes', pale, nativitySculpt, 'facade', [10, 10, 0]);
  add('c03-tree-of-life', green, [cypress], 'crown', [11, 13, 2], 'accent');
  add('c03-cypress-birds-and-cross', white, cypressBirds, 'crown', [11, 13, 2], 'accent');
  add('c03-nativity-portal-finials', dryStone, natFinials, 'crown', [11, 13, 2], 'accent');
  pane.push(...nativityGlass);
  const voussoirMesh = ctx.root.getObjectByName('sagrada-familia:c03-nativity-archivolts-rosettes-and-keystones');
  if (voussoirMesh) voussoirMesh.userData.voussoirCount = voussoirCount;
  const sculptMesh = ctx.root.getObjectByName('sagrada-familia:c03-nativity-sculpture-frieze-and-grapes');
  if (sculptMesh) sculptMesh.userData.figureCount = natFigureCount;

  /* ======================================================================== */
  /* 6. PASSION FACADE (west, -X): closed pediment, 6+18 columns, resurrection */
  /* ======================================================================== */
  const pasPlace = (g: Geometry) => mount(g, [-29.6, 0], -Math.PI / 2);
  const passionWall: Geometry[] = [];
  const passionDoors: Geometry[] = [];
  const passionTrim: Geometry[] = [];
  const passionColumns: Geometry[] = [];
  const passionUpper: Geometry[] = [];
  const passionBeams: Geometry[] = [];
  const passionPediment: Geometry[] = [];
  const passionSymbols: Geometry[] = [];
  const passionCross: Geometry[] = [];
  const passionAngels: Geometry[] = [];
  const passionResStone: Geometry[] = [];
  const passionResGlass: Geometry[] = [];
  const passionTomb: Geometry[] = [];
  const pasBays = [
    { lx: 0, w: 4.4, spring: 8.6, top: 13.2, eave: 50.5, peak: 60.5, upper: [2.2, 37.0, 43.2, 47.4] as const, roseY: 31.5, roseR: 1.4 },
    { lx: 10, w: 3.9, spring: 7.8, top: 11.8, eave: 42.5, peak: 50.0, upper: [1.9, 29.4, 34.8, 38.6] as const, roseY: 25.4, roseR: 1.15 },
    { lx: -10, w: 3.9, spring: 7.8, top: 11.8, eave: 42.5, peak: 50.0, upper: [1.9, 29.4, 34.8, 38.6] as const, roseY: 25.4, roseR: 1.15 },
  ];
  for (const p of pasBays) {
    const opening = lancet(p.w, .9, p.spring, p.top);
    const roseHole = circlePoints(0, p.roseY, p.roseR);
    const upperHole = lancet(p.upper[0], p.upper[1], p.upper[2], p.upper[3]);
    const shift = (pts: Plan[]): Plan[] => pts.map(([x, y]) => [x + p.lx, y] as Plan);
    passionWall.push(pasPlace(panelGeometry(
      shift(gableOutline(3.0, .9, p.eave, p.peak)),
      [shift(opening), shift(roseHole), shift(upperHole)], 3.0,
    )));
    passionDoors.push(
      pasPlace(relief(opening, .18).translate(p.lx, 0, -2.6)),
      pasPlace(box(.18, p.top - 1.2, .26, p.lx, (p.top + .9) / 2, -2.42)),
    );
    for (const yy of [3.4, 6.0, 8.6]) {
      if (yy < p.top - 1.2) passionDoors.push(pasPlace(bar([p.lx - p.w / 2 + .1, yy, -2.42], [p.lx + p.w / 2 - .1, yy, -2.42], .14, .22)));
    }
    passionTrim.push(
      pasPlace(bar([p.lx - 3, p.eave + .15, .16], [p.lx, p.peak + .15, .16], .36, .5)),
      pasPlace(bar([p.lx + 3, p.eave + .15, .16], [p.lx, p.peak + .15, .16], .36, .5)),
      pasPlace(bar([p.lx - 3, p.eave, .12], [p.lx + 3, p.eave, .12], .3, .45)),
    );
    // window glass goes into the shared pane list
    pane.push(
      pasPlace(relief(upperHole, .08).translate(p.lx, 0, -.98)),
      pasPlace(relief(circlePoints(p.lx, p.roseY, p.roseR, 20), .08).translate(0, 0, -.98)),
    );
    passionTrim.push(pasPlace(bar([p.lx, p.upper[1], -.34], [p.lx, p.upper[3] - .2, -.34], .12, .16)));
  }
  // stone frame around the three doors + square upper gallery opening
  for (const lx of [-5, 5]) {
    passionWall.push(pasPlace(box(4.0, 33.1, 3.1, lx, 17.45, 1.55)));
    for (const y of [8.5, 16.5, 24.5]) passionTrim.push(pasPlace(box(4.3, .38, 3.4, lx, y, 1.55)));
  }
  for (const lx of [-16.1, 16.1]) {
    passionWall.push(pasPlace(box(6.2, 33.1, 3.1, lx, 17.45, 1.55)));
    for (const y of [9.0, 17.0, 25.0]) passionTrim.push(pasPlace(box(6.5, .4, 3.4, lx, y, 1.55)));
  }
  add('c04-passion-facade-massif', stoneWall, passionWall, 'facade', [-11, 11, 0]);
  add('c04-bronze-doors', bronze, passionDoors, 'facade', [-12, 12, 0], 'recess');
  // lower six massive columns leaning strongly inward and toward the centre (tree-trunk porch)
  for (const lx of [-21.2, -13.2, -4.9, 4.9, 13.2, 21.2]) {
    const head = lx * .76;
    passionColumns.push(
      pasPlace(cylinder(1.95, 1.72, 1.0, lx, .9, 8.0, 12)),            // plinth drum 0.9..1.9
      pasPlace(cylinder(1.58, 1.48, .5, lx, 1.9, 8.0, 12)),            // base collar
      pasPlace(taperBetween([lx, 2.3, 7.95], [head, 17.45, 4.55], 1.66, 1.34, 12)),
      pasPlace(box(2.9, .85, 2.7, head, 17.83, 4.55)),                 // capital block top 18.25
      pasPlace(box(3.2, .28, 3.0, head, 18.38, 4.55)),
    );
    // each lower column carries a triad of slender upper columns up to the raking cornice
    for (const off of [-1.25, 0, 1.25]) {
      const topX = head + off * .8;
      const topY = 24.1 + 11.0 * (1 - Math.abs(topX) / 22.1) - .45;
      passionUpper.push(pasPlace(taperBetween([head + off, 18.9, 4.95], [topX, topY, 4.4], .46, .36, 10)));
    }
  }
  // sculpted figures standing in the deep niches between the six great columns
  for (const lx of [-17.2, -9.0, 0, 9.0, 17.2]) {
    const sideCol = lx === 0;
    const fz = .75;
    const sc = sideCol ? 1.55 : 1.3;
    passionColumns.push(
      pasPlace(box(2.4, .55, 1.1, lx, 1.17, fz)),
      pasPlace(lathe([[.3, 0], [.4, .5], [.36, 1.1], [.26, 1.55], [.14, 1.8], [.05, 1.95]].map(([r, h]): Plan => [r * sc, h * sc]), lx, 1.45, fz + .25, 10)),
      pasPlace(sphere(.24 * sc, lx, 1.45 + 2.22 * sc, fz + .25, 9, 7)),
    );
  }
  // gallery deck & entablature beam sitting on the column heads
  passionBeams.push(
    pasPlace(box(46.0, .5, 5.4, 0, 18.65, 2.7)),   // gallery deck: local z 0..5.4, world x -35.0..-29.6, top 18.9
    pasPlace(box(46.4, 1.05, 2.4, 0, 18.35, 4.8)), // entablature over the great columns
    pasPlace(box(46.8, .32, 2.8, 0, 18.95, 4.85)),
    pasPlace(box(43.0, .42, .9, 0, 24.15, 4.9)),
  );
  for (const s of [-1, 1]) {
    passionBeams.push(pasPlace(bar([s * 22.1, 24.2, 4.85], [0, 35.1, 4.85], .92, 1.35)));
  }
  // closed pediment tympanum, standing behind the 18 columns
  passionPediment.push(
    pasPlace(relief([[-22.1, 23.95], [22.1, 23.95], [0, 35.12]], 1.2).translate(0, 0, 3.1)),
    pasPlace(box(45.0, .7, 2.0, 0, 24.0, 3.8)),
    pasPlace(box(35.0, .3, 1.3, 0, 26.45, 3.75)),
  );
  // symbols on the pediment face (Chi-Rho, INRI)
  passionSymbols.push(
    pasPlace(new THREE.TorusGeometry(1.7, .2, 6, 28).translate(0, 29.4, 4.42)),
    pasPlace(box(.34, 3.35, .26, 0, 29.4, 4.46)),
    pasPlace(box(2.45, .34, .26, 0, 29.4, 4.46)),
    pasPlace(box(4.9, .92, .38, 0, 32.75, 4.43)),
    pasPlace(box(3.2, .2, .42, 0, 32.6, 4.48)),
    pasPlace(box(1.9, .2, .42, 0, 32.94, 4.48)),
  );
  // gable cross + the three angels at its foot
  passionCross.push(
    pasPlace(box(1.12, 7.5, .92, 0, 38.85, 4.55)),
    pasPlace(box(4.25, .86, .92, 0, 40.37, 4.55)),
  );
  const natAngel = (lx: number, y: number, lz: number, scale: number) => {
    passionAngels.push(
      pasPlace(lathe([[.2, 0], [.28, .34], [.29, .82], [.2, 1.12], [.08, 1.28]]
        .map(([r, h]): Plan => [r * scale, h * scale]), lx, y, lz, 9)),
      pasPlace(sphere(.16 * scale, lx, y + 1.46 * scale, lz, 8, 6)),
    );
    for (const s of [-1, 1]) {
      passionAngels.push(pasPlace(bar([lx + s * .15 * scale, y + 1.03 * scale, lz],
        [lx + s * .43 * scale, y + .9 * scale, lz], .06 * scale, .085 * scale)));
    }
  };
  natAngel(0, 35.15, 5.1, 1.28);
  natAngel(-1.35, 34.45, 4.95, 1.16);
  natAngel(1.35, 34.45, 4.95, 1.16);
  // Resurrection window in the wall under the pediment, Empty Tomb on the deck
  const resOuter = lancet(4.6, 18.95, 21.7, 23.78);
  const resInner = lancet(3.85, 19.25, 21.56, 23.42);
  passionResStone.push(
    pasPlace(frameWithHole(resOuter, resInner, .34).translate(0, 0, .08)),
    pasPlace(box(.13, 2.3, .2, -.66, 20.3, .3)),
    pasPlace(box(.13, 2.3, .2, .66, 20.3, .3)),
    pasPlace(box(3.86, .13, .2, 0, 21.56, .3)),
    pasPlace(new THREE.TorusGeometry(.62, .07, 5, 22).translate(0, 22.42, .3)),
    pasPlace(box(.11, 1.2, .18, 0, 22.42, .3)),
  );
  passionResGlass.push(pasPlace(relief(resInner, .08).translate(0, 0, -.06)));
  passionTomb.push(
    pasPlace(box(2.55, .85, 1.25, -.7, 19.3, 1.55)),
    pasPlace(new THREE.CylinderGeometry(.8, .8, .42, 18).rotateX(Math.PI / 2).translate(1.18, 19.77, 1.65)),
    pasPlace(lathe([[.22, 0], [.31, .45], [.3, 1.05], [.2, 1.45], [.08, 1.72]], 1.18, 20.55, 1.6, 10)),
    pasPlace(sphere(.235, 1.18, 22.5, 1.6, 10, 8)),
  );
  for (const s of [-1, 1]) {
    passionTomb.push(pasPlace(new THREE.DodecahedronGeometry(.62).scale(.42, 1.5, .92).rotateZ(s * .55).translate(1.18 + s * .62, 21.72, 1.5)));
  }
  for (const [fx, fh] of [[-1.72, 1.86], [-.8, 2.0], [.08, 1.74]] as const) {
    passionTomb.push(
      pasPlace(lathe([[.2, 0], [.3, .42], [.27, fh * .62], [.17, fh * .84], [.07, fh]], fx, 18.84, 2.8, 10)),
      pasPlace(sphere(.225, fx, 18.84 + fh + .22, 2.8, 10, 8)),
    );
  }
  const lowerColumns = add('c04-six-passion-columns', pale, passionColumns, 'facade', [-12, 12, 0]);
  if (lowerColumns) lowerColumns.userData.columnCount = 6;
  const upperColumns = add('c04-eighteen-pediment-columns', pale, passionUpper, 'facade', [-12, 12, 0]);
  if (upperColumns) upperColumns.userData.columnCount = 18;
  add('c04-passion-beams-and-jambs', wall, passionBeams, 'facade', [-12, 12, 0]);
  add('c04-passion-frames-and-tracery', light, passionTrim, 'facade', [-11, 11, 0]);
  add('c04-passion-pediment-tympanum', wall, passionPediment, 'facade', [-12, 12, 0]);
  const symbolMesh = add('c04-passion-pediment-chi-rho-inri', light, passionSymbols, 'facade', [-12, 12, 0]);
  if (symbolMesh) symbolMesh.userData.symbol = 'chi-rho + INRI';
  add('c04-pediment-cross', light, passionCross, 'crown', [-12, 12, 0]);
  const angelMesh = add('c04-pediment-cross-angels', light, passionAngels, 'crown', [-12, 12, 0]);
  if (angelMesh) angelMesh.userData.figureCount = 3;
  add('c04-passion-resurrection-window', light, passionResStone, 'facade', [-12, 12, 0]);
  add('c04-passion-resurrection-glazing', glass, passionResGlass, 'facade', [-12, 12, 0], 'glazing');
  const tombMesh = add('c04-passion-empty-tomb', light, passionTomb, 'facade', [-12, 12, 0]);
  if (tombMesh) { tombMesh.userData.figureCount = 4; tombMesh.userData.sculptureGroup = 'Empty Tomb'; }

  /* ======================================================================== */
  /* 7. GLORY SIDE: low, unfinished stone front and broad steps (+Z)          */
  /* ======================================================================== */
  const gloryMass: Geometry[] = [];
  const gloryTrim: Geometry[] = [];
  for (const side of [-1, 1]) {
    gloryMass.push(
      box(7.5, 18.2, 2.0, side * 18.75, 10.0, 46.0),
      box(7.9, .55, 2.4, side * 18.75, 19.4, 46.0),
      box(4.4, 10.6, 1.8, side * 10.4, 6.2, 45.9),
      box(4.8, .5, 2.2, side * 10.4, 11.7, 45.9),
    );
    for (const k of [0, 1, 2]) {
      gloryMass.push(box(2.2 - k * .5, 1.6, 1.8, side * (19.6 + k * .5), 20.4 + k * .2, 45.9));
    }
  }
  gloryMass.push(
    box(12.2, 8.2, 1.6, 0, 5.0, 45.8),
    box(12.6, .5, 2.0, 0, 9.3, 45.8),
    box(6.2, 2.0, 1.6, 0, 10.5, 45.85),
  );
  for (let i = 0; i < 5; i++) {
    gloryTrim.push(box(46.6 - i * 1.2, .18, 1.0 + i * .55, 0, .74 - i * .15, 49.0 + i * .55));
  }
  add('c05-glory-construction', wall, gloryMass, 'facade', [0, 6, 8]);
  add('c05-glory-steps', aged, gloryTrim, 'facade', [0, 3, 8]);
  // entrance steps below the Nativity and Passion portals
  const entranceSteps: Geometry[] = [];
  for (let i = 0; i < 4; i++) {
    entranceSteps.push(
      box(1.0 + i * .5, .17, 26.0 - i * .6, 35.9 + i * .52, .72 - i * .16, 0),
      box(1.0 + i * .5, .17, 26.0 - i * .6, -35.9 - i * .52, .72 - i * .16, 0),
    );
  }
  add('c01-entrance-steps', aged, entranceSteps, 'foundation', [0, -1, 0]);

  /* ======================================================================== */
  /* 8. BELL TOWERS: 4 Nativity + 4 Passion, pierced louvre shafts & crowns   */
  /* ======================================================================== */
  for (const side of [-1, 1] as const) {
    const name = side === 1 ? 'nativity' : 'passion';
    const tops = side === 1 ? [98.5, 107, 107, 98.5] : [102, 112, 112, 102];
    const zs = [-15, -5, 5, 15];
    const isNativity = side === 1;
    const cx = side * 31.2;
    const ribCount = isNativity ? 12 : 14;
    const bellStone: Geometry[] = [];
    const bellRib: Geometry[] = [];
    const bellCore: Geometry[] = [];
    const bellSlats: Geometry[] = [];
    const bellCrowns: Geometry[] = [];
    const bellMosaic: Geometry[] = [];
    const bellPinnacles: Geometry[] = [];
    const bellCollars: Geometry[] = [];
    let bellPinnacleCount = 0;
    for (let i = 0; i < 4; i++) {
      const z = zs[i], top = tops[i];
      const neck = top - 12.5;
      const aNeck = isNativity ? 2.95 : 2.78;
      const aBase = 4.5;
      const shell = towerShell({
        cx, cz: z, yStart: 34, neck, aBase, aNeck,
        pBase: isNativity ? 3.4 : 2.4, pTop: 2, rot: isNativity ? 0 : Math.PI / 4,
        courses: 10, segments: 12, bandFrac: .3, openFrac: .54, thickness: .8, curve: .95,
      });
      if (shell.wall) bellStone.push(shell.wall);
      if (shell.core) bellCore.push(shell.core);
      if (shell.slats) bellSlats.push(shell.slats);
      const aAt = (y: number) => {
        const t = THREE.MathUtils.clamp((y - 34) / (neck - 34), 0, 1);
        return THREE.MathUtils.lerp(aBase, aNeck, Math.pow(t, .95));
      };
      const pAt = (y: number) => {
        const t = THREE.MathUtils.clamp((y - 34) / (neck - 34), 0, 1);
        return THREE.MathUtils.lerp(isNativity ? 3.4 : 2.4, 2, THREE.MathUtils.smoothstep(t, 0, .5));
      };
      const rot = isNativity ? 0 : Math.PI / 4;
      for (let rib = 0; rib < ribCount; rib++) {
        const ang = TAU * rib / ribCount + TAU / ribCount / 2;
        let prev = sectionPoint(cx, z, ang, aAt(36) + .12, pAt(36), rot, 36);
        for (let step = 1; step <= 10; step++) {
          const y = THREE.MathUtils.lerp(36, neck, step / 10);
          const cur = sectionPoint(cx, z, ang, aAt(y) + .12, pAt(y), rot, y);
          bellRib.push(bar(prev, cur, .3, .22));
          prev = cur;
        }
      }
      const rn = aNeck;
      const collar1 = roundBand(cx, z, neck - .5, neck + 1.1, rn + .25, rn + 1.0, .82, 20);
      const collar2 = roundBand(cx, z, neck + 1.1, neck + 2.6, rn + 1.0, rn + .25, .82, 20);
      if (collar1) bellCollars.push(collar1);
      if (collar2) bellCollars.push(collar2);
      bellCrowns.push(lathe([[rn * .92, 0], [rn * 1.18, 1.2], [rn * 1.1, 2.8], [rn * .82, 5.0], [rn * .46, 7.4], [rn * .16, 8.7], [.06, 9.0]],
        cx, neck + 2.4, z, 18));
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2;
        const dx = Math.cos(a), dz = Math.sin(a);
        bellCrowns.push(bar([cx + dx * rn * 1.05, neck + 2.6, z + dz * rn * 1.05],
          [cx + dx * rn * .2, neck + 9.9, z + dz * rn * .2], .32, .36));
        bellPinnacles.push(
          cylinder(.07, .38, 9.5, cx + dx * (rn + .66), neck + 1.5, z + dz * (rn + .66), 4),
          box(.86, .28, .86, cx + dx * (rn + .66), neck + 1.65, z + dz * (rn + .66)),
          sphere(.17, cx + dx * (rn + .66), neck + 11.1, z + dz * (rn + .66), 8, 6),
        );
        bellPinnacleCount++;
      }
      for (const [dy, rr, n, sr] of [[3.6, rn * 1.0, 10, .34], [6.0, rn * .7, 8, .3]] as const) {
        for (let k = 0; k < n; k++) {
          const a = TAU * k / n + dy;
          bellMosaic.push(sphere(sr, cx + Math.cos(a) * (rr + .1), neck + dy, z + Math.sin(a) * (rr + .1), 8, 6));
        }
      }
      bellMosaic.push(sphere(.58, cx, neck + 2.95, z, 10, 8));
      const bandA = roundBand(cx, z, neck + 3.05, neck + 3.5, rn * 1.2, rn * 1.17, .4, 18);
      const bandB = roundBand(cx, z, neck + 5.6, neck + 5.95, rn * 1.09, rn * 1.04, .36, 18);
      if (bandA) bellMosaic.push(bandA);
      if (bandB) bellMosaic.push(bandB);
      bellPinnacles.push(
        cylinder(.3, .22, 1.2, cx, top - 2.5, z, 8),
        sphere(.5, cx, top - 1.55, z, 10, 8),
        box(.24, 1.55, .24, cx, top - .775, z),
        box(1.2, .24, .26, cx, top - 1.1, z),
      );
    }
    const lift: Point = [side * 14, 18, 0];
    const stoneMat = side === 1 ? aged : stoneWall;
    add('c06-' + name + '-inclined-louvres', stoneMat, bellStone, 'structure', lift);
    const ribMesh = add('c06-' + name + '-vertical-ribs', side === 1 ? aged : light, bellRib, 'structure', lift);
    if (ribMesh) {
      ribMesh.userData.ribCount = ribCount;
      ribMesh.userData.towerCount = 4;
      ribMesh.userData.towerTops = tops.slice();
    }
    add('c06-' + name + '-belfry-cores', shade, bellCore, 'structure', lift, 'recess');
    add('c06-' + name + '-louvre-slats', light, bellSlats, 'facade', lift);
    add('c06-' + name + '-crown-collars', light, bellCollars, 'crown', lift);
    add('c06-' + name + '-mitres', white, bellCrowns, 'crown', lift, 'accent');
    add('c06-' + name + '-trencadis', side === 1 ? red : amber, bellMosaic, 'crown', lift, 'accent');
    const pinMesh = add('c06-' + name + '-crown-pinnacles', white, bellPinnacles, 'crown', lift, 'accent');
    if (pinMesh) pinMesh.userData.pinnacleCount = bellPinnacleCount;
  }

  /* ======================================================================== */
  /* 9. CENTRAL LANTERNS: Jesus, four Evangelists, Mary                       */
  /* ======================================================================== */
  const centralGlass: Geometry[] = [];
  const crestMosaic: Geometry[] = [];
  const lantern = (id: string, x: number, z: number, y0: number, y1: number,
    radius0: number, radius1: number, fields: number, courses: number,
    panelMaterial = light, lift: Point = [0, 26, 0], taperPower = 1.32) => {
    const panels: Geometry[] = [];
    const jambs: Geometry[] = [];
    const infill: Geometry[] = [];
    const ribs: Geometry[] = [];
    const radiusAt = (u: number) => radius1 + (radius0 - radius1) * (1 - Math.pow(u, taperPower));
    const point = (i: number, u: number, v: number, inset = 0): Point => {
      const angle = -(i + v) * TAU / fields;
      const r = radiusAt(u);
      const field = Math.sin(Math.PI * v);
      const offset = Math.max(.05, r - field * (.42 + r * .075) - inset);
      return [x + Math.cos(angle) * offset, y0 + u * (y1 - y0), z + Math.sin(angle) * offset];
    };
    const patch = (i: number, u0: number, u1: number, v0: number, v1: number, inset = 0) =>
      gridSurface(2, 4, (u, v) => point(i, THREE.MathUtils.lerp(u0, u1, u), THREE.MathUtils.lerp(v0, v1, v), inset));
    for (let i = 0; i < fields; i++) {
      for (let row = 0; row < courses; row++) {
        const lo = row / courses, hi = (row + 1) / courses;
        const sill = lo + (hi - lo) * .2, head = lo + (hi - lo) * .87;
        const j = .31;
        panels.push(patch(i, lo, sill, 0, 1), patch(i, head, hi - .0004, 0, 1),
          patch(i, sill, head, 0, j), patch(i, sill, head, 1 - j, 1));
        infill.push(patch(i, sill, head, j, 1 - j, .46));
        jambs.push(gridSurface(2, 1, (u, v) => point(i, THREE.MathUtils.lerp(sill, head, u), j, v * .44)));
        jambs.push(gridSurface(2, 1, (u, v) => point(i, THREE.MathUtils.lerp(sill, head, u), 1 - j, (1 - v) * .44)));
        jambs.push(gridSurface(1, 4, (u, v) => point(i, sill, THREE.MathUtils.lerp(j, 1 - j, v), u * .44)));
        jambs.push(gridSurface(1, 4, (u, v) => point(i, head, THREE.MathUtils.lerp(j, 1 - j, v), (1 - u) * .44)));
      }
      // continuous projecting stone rib between adjacent parabolic fields
      let previous = point(i, 0, 0, .17);
      for (let step = 1; step <= 16; step++) {
        const current = point(i, step / 16, 0, .17);
        ribs.push(bar(previous, current, .27, .22));
        previous = current;
      }
      for (const row of [.34, .67]) {
        ribs.push(bar(point(i, row, 0, .16), point(i, row, 1, .16), .16, .13));
      }
    }
    add(id + '-stone-panels', panelMaterial, panels, 'structure', lift);
    add(id + '-reveals', wall, jambs, 'facade', lift);
    if (panelMaterial === blue) {
      add(id + '-glazing', glassBlue, infill, 'facade', lift, 'glazing');
    } else {
      add(id + '-glazing', glass, infill, 'facade', lift, 'glazing');
    }
    const ribMesh = add(id + '-sculpted-stone-ribs', light, ribs, 'facade', lift);
    if (ribMesh) ribMesh.userData.towerFields = fields;
  };

  const evangelists: { name: string; x: number; z: number; silhouette: number }[] = [
    { name: 'mark', x: -10.0, z: -10.0, silhouette: 0 },
    { name: 'matthew', x: -10.0, z: 10.0, silhouette: 1 },
    { name: 'luke', x: 10.0, z: -10.0, silhouette: 2 },
    { name: 'john', x: 10.0, z: 10.0, silhouette: 3 },
  ];
  const bridges: Geometry[] = [];
  const jesusLanternBase = 64.6;
  const jesusRadiusAt = (y: number) => {
    const u = THREE.MathUtils.clamp((y - jesusLanternBase) / (143.5 - jesusLanternBase), 0, 1);
    return 3.86 + (10.6 - 3.86) * (1 - Math.pow(u, 1.42));
  };
  const evangelistRadiusAt = (y: number) => {
    const u = THREE.MathUtils.clamp((y - 74) / (112 - 74), 0, 1);
    return 2.45 + (4.72 - 2.45) * (1 - Math.pow(u, 1.32));
  };
  for (const { name, x, z, silhouette } of evangelists) {
    const base: Geometry[] = [
      box(9.9, 16.2, 9.9, x, 53.1, z),
      box(8.9, 12.8, 8.9, x, 67.6, z),
      box(9.6, .55, 9.6, x, 61.15, z),
      box(9.3, .55, 9.3, x, 74.0, z),
    ];
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      base.push(box(1.35, 28.8, 1.35, x + dx * 4.35, 59.6, z + dz * 4.35));
    }
    // tall two-tier windows on the four faces of the square base
    for (const [nx, nz, ang] of [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]] as const) {
      const placeE = (g: Geometry) => mount(g, [x + nx * 4.97, z + nz * 4.97], ang);
      const win = lancet(2.2, 48.4, 57.8, 62.4);
      base.push(placeE(frameWithHole(lancet(2.8, 47.8, 57.6, 63.2), win, .5)));
      base.push(placeE(bar([0, 48.4, .12], [0, 62.2, .12], .13, .16)));
      centralGlass.push(placeE(relief(win, .08).translate(0, 0, -.3)));
      const lowWin = lancet(1.9, 64.6, 68.2, 70.6);
      base.push(placeE(frameWithHole(lancet(2.4, 64.2, 68.0, 71.1), lowWin, .45)));
      centralGlass.push(placeE(relief(lowWin, .08).translate(0, 0, -.28)));
    }
    add('c07-' + name + '-base', light, base, 'structure', [x * .5, 22, z * .35]);
    lantern('c07-' + name, x, z, 74, 112, 4.72, 2.45, 8, 10, light, [x * .5, 24, z * .35]);
    const direction = Math.atan2(x, z);
    const place = (g: Geometry) => mount(g, [x, z], direction);
    const crest: Geometry[] = [
      cylinder(2.05, 2.3, 7.4, x, 112, z, 8),           // fuste with Amen / Alleluia
      place(new THREE.IcosahedronGeometry(1.78).translate(0, 121.1, .1)),
      place(box(3.1, 2.4, 2.7, 0, 123.65, .1)),
      place(sphere(silhouette === 3 ? .8 : 1.0, 0, 125.6, .78, 10, 8)),
    ];
    // two layered feather wings per side (125.2 -> 135.0 m) plus an evangelist halo
    for (const s of [-1, 1]) {
      const wingA: Plan[] = [[s * .62, 0], [s * 1.3, 1.3], [s * 2.6, 4.7], [s * 3.95, 9.8],
        [s * 2.75, 7.8], [s * 1.9, 4.5], [s * .95, 1.4]];
      const wingB: Plan[] = [[s * .5, .5], [s * 1.05, 1.5], [s * 2.0, 3.7], [s * 3.05, 7.4],
        [s * 2.15, 5.8], [s * 1.45, 3.5], [s * .8, 1.5]];
      crest.push(place(relief(wingA, .55).translate(0, 125.2, -.72)),
        place(relief(wingB, .52).translate(0, 125.45, -1.12)));
    }
    crest.push(place(new THREE.TorusGeometry(.82, .13, 6, 18).translate(0, 126.3, -1.05)));
    if (silhouette === 0) {
      crest.push(place(sphere(1.15, 0, 125.8, 1.2, 9, 7)), place(box(1.5, .9, 1.2, 0, 125.3, 1.6)));
    } else if (silhouette === 2) {
      for (const s of [-1, 1]) crest.push(place(bar([s * .62, 126.0, .72], [s * 1.5, 127.8, .86], .32)));
    } else if (silhouette === 3) {
      crest.push(place(new THREE.ConeGeometry(.36, 1.2, 6).rotateX(Math.PI / 2).translate(0, 125.7, 1.85)));
      crest.push(place(bar([-.55, 125.7, .4], [-1.8, 127.1, .7], .4, .28)), place(bar([.55, 125.7, .4], [1.8, 127.1, .7], .4, .28)));
    }
    add('c07-' + name + '-pinnacle', white, crest, 'crown', [x * .5, 26, z * .35], 'accent');
    // coloured mosaic collar on the fuste
    for (let k = 0; k < 10; k++) {
      const a = TAU * k / 10;
      crestMosaic.push(sphere(.24, x + Math.cos(a) * 2.12, 117.4, z + Math.sin(a) * 2.12, 8, 6));
    }
    // 85 m bridge from the tower to the Jesus lantern
    const length = Math.hypot(x, z);
    const inner = jesusRadiusAt(85) - 1.0;
    const outer = length - evangelistRadiusAt(85) + .7;
    const mid = (inner + outer) / 2;
    for (const y of [84.78, 85.5]) {
      for (const edge of y < 85 ? [0] : [-1.08, 1.08]) {
        bridges.push(box(y < 85 ? 2.4 : .18, y < 85 ? .62 : .95, outer - inner,
          edge, y, mid).rotateY(direction));
      }
    }
    for (const edge of [-1.08, 1.08]) {
      for (const t of [0, .25, .5, .75, 1]) {
        bridges.push(box(.17, 1.02, .18, edge, 85.72, THREE.MathUtils.lerp(inner, outer, t)).rotateY(direction));
      }
    }
    for (const end of [inner + .9, outer - .9]) {
      bridges.push(box(2.0, .45, 1.5, 0, 84.4, end).rotateY(direction));
    }
  }
  const bridgeMesh = add('c10-four-85m-bridges', light, bridges, 'structure', [0, 18, 0]);
  if (bridgeMesh) { bridgeMesh.userData.bridgeCount = 4; bridgeMesh.userData.deckHeightMetres = 85; }

  // Mary tower over the apse (north of the crossing)
  const MARY_Z = -22.5;
  add('c08-mary-base-drum', wall, [cylinder(8.6, 8.5, 9.2, 0, 55.0, MARY_Z, 16), box(15.5, 1.0, 15.5, 0, 56.1, MARY_Z)], 'structure', [0, 22, -6]);
  lantern('c08-mary', 0, MARY_Z, 64.0, 108, 7.9, 3.55, 14, 10, light, [0, 26, -8]);
  add('c08-mary-star-collar', light, [cylinder(3.36, 2.66, 6, 0, 108, MARY_Z, 16)], 'structure', [0, 26, -8]);
  lantern('c08-mary-mosaic-shaft', 0, MARY_Z, 114, 132, 2.66, .5, 12, 5, blue, [0, 26, -8], 1.15);
  {
    const arms: Geometry[] = [];
    const phi = (1 + Math.sqrt(5)) / 2;
    const up = new THREE.Vector3(0, 1, 0);
    const directions: THREE.Vector3[] = [];
    for (const a of [-1, 1]) {
      for (const b of [-phi, phi]) {
        directions.push(new THREE.Vector3(0, a, b).normalize(),
          new THREE.Vector3(a, b, 0).normalize(), new THREE.Vector3(b, 0, a).normalize());
      }
    }
    const reach = 3.75;
    const starCentre = 138 - reach * Math.max(...directions.map(({ y }) => y));
    for (const direction of directions) {
      arms.push(new THREE.ConeGeometry(.86, reach - .17, 5).translate(0, reach / 2 + .085, 0)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction)).translate(0, starCentre, MARY_Z));
    }
    add('c08-mary-twelve-point-star', star, arms, 'crown', [0, 26, -8], 'glazing');
    add('c08-mary-star-stem', light, [
      cylinder(.60, .10, starCentre - 131 + .45, 0, 131, MARY_Z, 12),
      sphere(.22, 0, starCentre - .02, MARY_Z, 12, 8),
    ], 'crown', [0, 26, -8]);
    // twelve wrought-iron stars spiralling up the blue shaft
    const ironStars: Geometry[] = [];
    const shaftRadius = (u: number) => .5 + (2.66 - .5) * (1 - Math.pow(u, 1.15));
    for (let i = 0; i < 12; i++) {
      const y = 115.5 + (128 - 115.5) * (i / 11);
      const u = (y - 114) / 18;
      const angle = i * TAU / 12;
      const radius = shaftRadius(u) + .12;
      const cx = Math.sin(angle) * radius;
      const cz = MARY_Z + Math.cos(angle) * radius;
      const tangentX = Math.cos(angle);
      const tangentZ = -Math.sin(angle);
      const starSize = Math.min(.45, radius * .2);
      for (let spoke = 0; spoke < 3; spoke++) {
        const direction = spoke * Math.PI / 3;
        const dy = Math.cos(direction) * starSize;
        const dt = Math.sin(direction) * starSize;
        ironStars.push(bar([cx - tangentX * dt, y - dy, cz - tangentZ * dt],
          [cx + tangentX * dt, y + dy, cz + tangentZ * dt], .055, .055));
      }
    }
    const ironStarMesh = add('c08-mary-wrought-iron-stars', bronze, ironStars, 'crown', [0, 26, -8], 'accent');
    if (ironStarMesh) ironStarMesh.userData.starCount = 12;
  }

  // Jesus Christ tower: 12 hyperboloid fields from 64.6 to 143.5, upper spire to 155.5, 17 m cross
  lantern('c09-jesus', 0, 0, jesusLanternBase, 143.5, 10.6, 3.86, 12, 17, light, [0, 30, 0], 1.42);
  lantern('c09-jesus-pinnacle-base', 0, 0, 143.5, 155.5, 3.86, 2.22, 12, 3, light, [0, 30, 0]);
  {
    const cross: Geometry[] = [];
    const centre = 164.75;
    const halfSpan = 6.75;
    const joint = 2.1;
    const section = (length: number, junction: number, end: number) => gridSurface(8, 24, (u, v) => {
      const angle = -v * TAU;
      const cx = Math.cos(angle);
      const cz = Math.sin(angle);
      const twist = 1 + .03 * Math.sin(Math.PI * u) * Math.cos(8 * angle);
      const edge = 1 / Math.max(Math.abs(cx), Math.abs(cz), .71 + .70 * Math.min(Math.abs(cx), Math.abs(cz)) * (1 - u));
      const r = edge * twist * THREE.MathUtils.lerp(junction, end, u);
      return [r * cx, length * u, r * cz];
    });
    cross.push(box(2 * joint, 4.5, 2 * joint, 0, centre, 0),
      section(7.25, 2.05, 2.05).translate(0, 155.5, 0),
      section(5.50, 2.05, 2.05).translate(0, 167.0, 0),
      box(4.16, .1, 4.16, 0, 172.45, 0));
    for (let k = 0; k < 4; k++) {
      const angle = k * Math.PI / 2;
      cross.push(section(halfSpan - joint, 2.05, 2.05).rotateZ(-Math.PI / 2).translate(joint, centre, 0).rotateY(angle));
      cross.push(box(.1, 4.16, 4.16, halfSpan - .05, centre, 0).rotateY(angle));
    }
    const crossMesh = add('c09-cross-seven-pieces', white, cross, 'crown', [0, 32, 0], 'accent');
    if (crossMesh) crossMesh.userData.pieceCount = 7;
    add('c09-cross-glazed-core', star, [new THREE.CylinderGeometry(.82, .82, .16, 12)
      .rotateX(Math.PI / 2).translate(0, centre - .28, 2.34)], 'crown', [0, 32, 0], 'glazing');
  }
  add('c07-c08-central-tower-glazing', glassBlue, centralGlass, 'facade', [0, 20, 0], 'glazing');
  add('c07-tetramorph-trencadis', amber, crestMosaic, 'crown', [0, 26, 0], 'accent');

  /* ======================================================================== */
  /* 10. WEST SACRISTY (40 m incl. 2 m crown) AND CLOISTER ARCADE            */
  /* ======================================================================== */
  const sx = -31.2, sz = -31.2;
  add('c11-sacristy-square-base', stoneWall, [
    box(18.55, 13.6, 18.55, sx, 7.7, sz),
    box(18.95, .5, 18.95, sx, 14.75, sz),
    box(19.0, .6, 19.0, sx, 10.2, sz),
  ], 'structure', [-12, 9, -7]);
  lantern('c11-sacristy-dome', sx, sz, 14.9, 37.96, 9.0, .62, 12, 6, light, [-12, 9, -7], 1.5);
  // 2 m bronze crown: flared drum, tapered shaft, orb and cross (38.0 -> 40.0 m)
  add('c11-sacristy-bronze-crown', copper, [
    cylinder(.94, .78, .5, sx, 38.0, sz, 14),
    cylinder(.56, .3, .95, sx, 38.5, sz, 8),
    sphere(.32, sx, 39.68, sz, 12, 9),
    box(.16, 1.0, .16, sx, 39.4, sz),
    box(.52, .15, .16, sx, 39.58, sz),
  ], 'crown', [-12, 9, -7], 'accent');
  const medallions: Geometry[] = [];
  const medFrames: Geometry[] = [];
  {
    const medallionY = 34.8;
    const u = (medallionY - 14.9) / (37.96 - 14.9);
    const r = .62 + (9.0 - .62) * (1 - Math.pow(u, 1.5));
    for (let k = 0; k < 4; k++) {
      const angle = k * Math.PI / 2;
      const nx = Math.sin(angle), nz = Math.cos(angle);
      const cx = sx + nx * (r + .22), cz = sz + nz * (r + .22);
      medallions.push(new THREE.CylinderGeometry(.8, .8, .2, 24)
        .rotateX(Math.PI / 2).rotateY(angle).translate(cx, medallionY, cz));
      // pale stone frame ring plus a white cross on each 1.6 m glazed medallion
      medFrames.push(new THREE.TorusGeometry(.86, .12, 6, 24).rotateY(angle).translate(sx + nx * (r + .3), medallionY, sz + nz * (r + .3)));
      for (const [w, h, dy] of [[.16, 1.0, 0], [.66, .16, .08]] as const) {
        medFrames.push(rotBox(w, h, .14, sx + nx * (r + .34), medallionY + dy, sz + nz * (r + .34), angle));
      }
    }
  }
  const medallionMesh = add('c11-sacristy-medallions', blue, medallions, 'crown', [-12, 9, -7], 'accent');
  if (medallionMesh) medallionMesh.userData.medallionCount = 4;
  add('c11-sacristy-medallion-frames', light, medFrames, 'crown', [-12, 9, -7], 'accent');
  {
    const cgX = -35.5, cgZ = -17.0;
    // low cloister gallery beside the sacristy, with pointed-arch arcades on three sides
    const galleryCore = box(8.4, 10.0, 8.3, cgX, 5.9, -16.75);
    const roofSlopesC: Geometry[] = [
      hexa([[cgX - 4.9, 11.1, -22.0], [cgX, 13.1, -22.0], [cgX, 13.1, -12.0], [cgX - 4.9, 11.1, -12.0]],
        [[cgX - 4.9, 10.4, -22.0], [cgX, 12.4, -22.0], [cgX, 12.4, -12.0], [cgX - 4.9, 10.4, -12.0]]),
      hexa([[cgX, 13.1, -22.0], [cgX + 4.9, 11.1, -22.0], [cgX + 4.9, 11.1, -12.0], [cgX, 13.1, -12.0]],
        [[cgX, 12.4, -22.0], [cgX + 4.9, 10.4, -22.0], [cgX + 4.9, 10.4, -12.0], [cgX, 12.4, -12.0]]),
    ];
    add('c11-cloister-gallery', stoneWall, [galleryCore, ...roofSlopesC], 'structure', [-12, 9, -7]);
    const frames: Geometry[] = [];
    const cloisterTrim: Geometry[] = [];
    const cloisterGlass: Geometry[] = [];
    const cloisterWall = (place: (g: Geometry) => Geometry, centres: number[], span: number) => {
      const holes = centres.map((c) => lancet(1.55, 2.6, 7.6, 9.5).map(([x, y]) => [x + c, y] as Plan));
      frames.push(place(panelGeometry(gableOutline(span / 2, .9, 11.0, 12.2), holes, .9)));
      for (const c of centres) {
        const win = lancet(1.55, 2.6, 7.6, 9.5).map(([x, y]) => [x + c, y] as Plan);
        cloisterGlass.push(place(relief(win, .07).translate(0, 0, -.56)));
        cloisterTrim.push(place(bar([c, 2.6, -.3], [c, 9.4, -.3], .12, .16)),
          place(bar([c - .82, 6.0, -.3], [c + .82, 6.0, -.3], .1, .15)),
          place(box(2.0, .24, .42, c, 2.46, .1)));
      }
    };
    cloisterWall((g) => mount(g, [cgX, -12.0], 0), [-3.3, -1.1, 1.1, 3.3], 9.4);
    cloisterWall((g) => mount(g, [-40.5, cgZ], -Math.PI / 2), [-3.0, 0, 3.0], 9.4);
    cloisterWall((g) => mount(g, [-30.5, cgZ], Math.PI / 2), [-2.4, 2.4], 9.4);
    add('c11-cloister-frames', stoneWall, frames, 'facade', [-12, 9, -7]);
    add('c11-cloister-trim', light, cloisterTrim, 'facade', [-12, 9, -7]);
    add('c11-cloister-glazing', glass, cloisterGlass, 'facade', [-12, 9, -7], 'glazing');
  }

  /* ---- batched flush ---- */
  add('c02-aisle-and-transept-stone-roofs', roof, roofSlopes, 'structure', [0, 8, 0]);
  add('c02-radial-roof-tile-ribs', roof, roofRibs, 'structure', [0, 8, 0]);
  add('c02-roof-tile-courses', roof, roofCourseGeos, 'structure', [0, 8, 0]);
  add('c02-nave-and-transept-ridges', light, roofCrests, 'structure', [0, 9, 0]);
  add('c02-ridge-finial-bases', wall, roofFinialBases, 'crown', [0, 11, 0]);
  add('c02-trencadis-ridge-fruit', amber, roofFinials, 'crown', [0, 11, 0], 'accent');
  add('c02-bays-and-reveals', stoneWall, bays, 'facade', [0, 10, 0]);
  add('c02-bay-gable-trim', pale, gableTrim, 'facade', [0, 10, 0]);
  add('c02-rose-windows-and-tracery', light, tracery, 'facade', [0, 10, 0]);
  add('c02-setback-glass', glass, pane, 'facade', [0, 10, 0], 'glazing');
  add('c02-buttress-pinnacles', light, pinnacles, 'structure', [0, 12, 0]);
  add('c02-pinnacle-finials', pale, pinnacleBalls, 'crown', [0, 12, 0], 'accent');
}
