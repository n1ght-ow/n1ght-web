import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, footprint, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 33. SHANGHAI TOWER (上海中心大厦 · 陆家嘴)
 * Gensler & Thornton Tomasetti (2015). Authoritative CTBUH & Gensler parametric geometry:
 * - Total architectural height: 632.0 m (highest point of oblique crown parapet)
 * - Outer double-skin curtain wall: rounded triangular plan rotating 120° continuously from base
 *   to crown while tapering ~55%, with helical V-notch groove, dense helical aluminum fins &
 *   multi-floor spandrel rings, translucent glazing revealing the inner 9-zone structure
 * - 9 stacked cylindrical inner vertical zones (九大垂直社区) with visible floor plates,
 *   louvered sky-garden mechanical belt trusses & radial steel outrigger ring struts tying
 *   the inner cylinders to the outer curtain wall
 * - Oblique scooped top crown with recessed wind-turbine bay, parapet catwalk & BMU maintenance ring
 * - 36.9 m (5-story) curved sweeping glazed podium with vertical mullions & entrance canopy.
 * Scale: 632 m -> 9.48 world units (UNIT = 0.015 -> 100 m = 1.50 u).
 */
const UNIT = 0.015;
const TOTAL_H = 632.0 * UNIT; // 9.48
const PODIUM_H = 36.9 * UNIT; // 0.5535

type Batch = THREE.BufferGeometry[];

function outerSkinPoint(theta: number, t: number, scaleOffset = 1.0): Point {
  const baseR = 0.635;
  const taper = 1 - 0.53 * Math.pow(t, 0.92);
  const rBase = baseR * taper * scaleOffset;
  const lobe = 1 + 0.135 * Math.cos(3 * theta) + 0.022 * Math.cos(6 * theta);

  const notchCenter = Math.PI / 3;
  const dAng = Math.atan2(Math.sin(theta - notchCenter), Math.cos(theta - notchCenter));
  const notchWidth = 0.24;
  let notchFactor = 1.0;
  if (Math.abs(dAng) < notchWidth) {
    const u = 1 - Math.abs(dAng) / notchWidth;
    notchFactor = 1 - 0.16 * u * u;
  }

  const r = rBase * lobe * notchFactor;
  const twist = -t * ((120 * Math.PI) / 180);
  const worldTheta = theta + twist;

  const scoopDip = 0.72 * (0.5 - 0.5 * Math.cos(theta - 0.35));
  const maxYAtTheta = TOTAL_H - scoopDip;
  const y = t * maxYAtTheta;

  return [Math.cos(worldTheta) * r, y, Math.sin(worldTheta) * r];
}

function skinAtElevation(theta: number, y: number, scaleOffset = 1.0): Point {
  return outerSkinPoint(theta, y / outerSkinPoint(theta, 1)[1], scaleOffset);
}

function buildTwistedCurtainWall(uSegs: number, vSegs: number, scaleOffset = 1.0): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const t = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const theta = (iu / uSegs) * Math.PI * 2;
      positions.push(...outerSkinPoint(theta, t, scaleOffset));
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const i0 = iv * stride + iu;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildShanghaiTower(ctx: ArchitectureBuilderContext) {
  const outerGlass = stone(ctx, 0x82a8bf, 0.12, 0.36, 'architecturalGlass');
  outerGlass.transparent = true;
  outerGlass.opacity = 0.74;
  outerGlass.side = THREE.DoubleSide;
  const innerGlass = stone(ctx, 0x354d63, 0.20, 0.28, 'architecturalGlass');
  const aluMullion = stone(ctx, 0xa1afb9, 0.33, 0.64, 'brushedMetal');
  const beltTruss = stone(ctx, 0x4f5a66, 0.38, 0.68, 'brushedMetal');
  const podiumStone = stone(ctx, 0xc9c6be, 0.76, 0.04, 'masonry');
  const coreConcrete = stone(ctx, 0x8a9198, 0.72, 0.08, 'masonry');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `shanghai-tower:${name}`;
    return mesh;
  };

  // ── 1. Curved 5-Story Glazed Podium (36.9 m) & Lujiazui Plaza Plinth ──
  const plazaGeos: Batch = [];
  const podiumGlassGeos: Batch = [];
  const podiumFinGeos: Batch = [];

  plazaGeos.push(
    box(2.92, 0.06, 2.72, 0, 0.03, 0),
    box(2.74, 0.03, 2.54, 0, 0.075, 0),
  );

  const podPts: Plan[] = [];
  const podSegs = 36;
  for (let i = 0; i < podSegs; i++) {
    const a = (i / podSegs) * Math.PI * 2;
    const rx = 1.18 + 0.24 * Math.cos(a - 0.5);
    const rz = 0.96 + 0.18 * Math.sin(a * 2 + 0.4);
    podPts.push([Math.cos(a) * rx + 0.16, Math.sin(a) * rz + 0.08]);
  }
  podiumGlassGeos.push(footprint(podPts, 0.08, PODIUM_H - 0.08));

  // Horizontal floor-slab louvers + vertical curtain-wall mullions around the entire curved podium
  for (let f = 1; f <= 5; f++) {
    const fy = 0.08 + (f / 5) * (PODIUM_H - 0.08);
    const scale = f === 5 ? 1.032 : 1.014;
    const bandPts: Plan[] = podPts.map(([px, pz]) => [(px - 0.16) * scale + 0.16, (pz - 0.08) * scale + 0.08]);
    podiumFinGeos.push(footprint(bandPts, fy - 0.018, 0.026));
  }
  for (let i = 0; i < podSegs; i++) {
    const [px, pz] = podPts[i];
    podiumFinGeos.push(
      box(0.014, PODIUM_H - 0.08, 0.026, (px - 0.16) * 1.012 + 0.16, 0.08 + (PODIUM_H - 0.08) * 0.5, (pz - 0.08) * 1.012 + 0.08),
    );
  }
  // Cantilevered glass-and-steel main entrance canopy on South-East plaza approach
  podiumFinGeos.push(
    box(0.72, 0.028, 0.34, 0.45, 0.26, 1.18),
    bar([0.16, 0.42, 0.96], [0.16, 0.27, 1.32], 0.014, 0.014),
    bar([0.74, 0.42, 0.96], [0.74, 0.27, 1.32], 0.014, 0.014),
  );

  add('c01-lujiazui-granite-plaza', plazaGeos, podiumStone, 'foundation', [0, -0.45, 0]);
  ctx.registerNightGlow(innerGlass, 0xffd28a, 1.05, 0.06);
  add('c02-five-story-curved-podium', podiumGlassGeos, innerGlass, 'foundation', [0, -0.25, 0], 'glazing');
  add('c02-podium-floor-slab-bands', podiumFinGeos, aluMullion, 'foundation', [0, -0.20, 0]);

  // ── 2. Inner Cylindrical 9-Zone Structural Core, Sky-Garden Strut Rings & Crown Turbine Well ──
  const innerZoneGeos: Batch = [];
  const beltGeos: Batch = [];
  const outriggerStruts: Batch = [];
  const crownCoreGeos: Batch = [];

  const zoneTopY = 8.42;
  const numZones = 9;
  const zoneH = (zoneTopY - 0.08) / numZones;

  for (let z = 0; z < numZones; z++) {
    const y0 = 0.08 + z * zoneH;
    const yTop = y0 + zoneH;
    const tMid = (z + 0.5) / numZones;
    let rCyl = 0.50 * (1 - 0.50 * Math.pow(tMid, 0.92));
    for (let i = 0; i < 48; i++) {
      const [x, , z] = skinAtElevation(i * Math.PI / 24, yTop);
      rCyl = Math.min(rCyl, (Math.hypot(x, z) - 0.016) / 1.065);
    }

    // Inner glazed office drum + subtle internal floor-slab rings visible through double skin
    innerZoneGeos.push(cylinder(rCyl, rCyl * 0.985, zoneH - 0.10, 0, y0, 0, 28));
    for (let fl = 1; fl <= 3; fl++) {
      const fy = y0 + (fl / 4) * (zoneH - 0.10);
      outriggerStruts.push(cylinder(rCyl * 1.015, rCyl * 1.015, 0.016, 0, fy, 0, 24));
    }

    // Double-story mechanical sky-garden belt truss band with recessed louver ribs
    beltGeos.push(
      cylinder(rCyl * 1.045, rCyl * 1.045, 0.095, 0, yTop - 0.095, 0, 28),
      cylinder(rCyl * 1.065, rCyl * 1.065, 0.018, 0, yTop - 0.018, 0, 28),
      cylinder(rCyl * 1.065, rCyl * 1.065, 0.018, 0, yTop - 0.095, 0, 28),
    );

    // 12 radial steel horizontal outrigger strut arms suspending the outer curtain wall from each sky-garden ring!
    if (yTop < 8.6) {
      for (let s = 0; s < 12; s++) {
        const ang = (s / 12) * Math.PI * 2;
        const pOuter = skinAtElevation(ang, yTop - 0.05, 0.986);
        const worldAng = Math.atan2(pOuter[2], pOuter[0]);
        const pInner: Point = [Math.cos(worldAng) * rCyl, pOuter[1], Math.sin(worldAng) * rCyl];
        outriggerStruts.push(bar(pInner, pOuter, 0.016, 0.018));
      }
    }
  }

  // Recessed central core shaft + rooftop wind-turbine bays & circular crown mechanical ring
  crownCoreGeos.push(
    cylinder(0.24, 0.15, 8.76, 0, 0.08, 0, 18),
    cylinder(0.18, 0.17, 0.14, 0, 8.64, 0, 24),
  );
  // 8 vertical-axis wind turbine bays arrayed inside the open scooped crown well (real Shanghai Tower feature)
  for (let w = 0; w < 8; w++) {
    const wa = (w / 8) * Math.PI * 2;
    const wx = Math.cos(wa) * 0.12;
    const wz = Math.sin(wa) * 0.12;
    outriggerStruts.push(
      cylinder(0.014, 0.014, 0.34, wx, 8.76, wz, 6),
      cylinder(0.036, 0.036, 0.018, wx, 8.86, wz, 8),
      cylinder(0.036, 0.036, 0.018, wx, 8.98, wz, 8),
    );
  }

  add('c03-nine-stacked-inner-cylinders', innerZoneGeos, innerGlass, 'structure', [0, 0.15, 0], 'glazing');
  add('c04-sky-garden-mechanical-belts', beltGeos, beltTruss, 'structure', [0, 0.25, 0], 'dark');
  add('c04-double-skin-outrigger-struts', outriggerStruts, aluMullion, 'structure', [0, 0.30, 0]);
  add('c04-central-core-and-crown-deck', crownCoreGeos, coreConcrete, 'structure', [0, 0.35, 0]);

  // ── 3. Outer Double-Skin Twisting Glass Curtain Wall (120° Rotation + Helical V-Notch) ──
  const skinGeo = buildTwistedCurtainWall(144, 96, 1.0);
  ctx.registerNightGlow(outerGlass, 0xffd28a, 0.72, 0.04);
  add('c05-outer-twisting-curtain-wall', [skinGeo], outerGlass, 'facade', [0, 0.45, 0], 'glazing');

  // ── 4. Dense Helical Curtain-Wall Mullion Fins, Multi-Floor Spandrel Rings & Oblique Crown Rim ──
  const ribGeos: Batch = [];
  const crownRimGeos: Batch = [];

  // 36 continuous helical aluminum mullion fins + emphatic V-notch twin recessed seam ribs
  const ribAngles: number[] = [];
  for (let i = 0; i < 36; i++) ribAngles.push((i / 36) * Math.PI * 2);
  ribAngles.push(Math.PI / 3 - 0.18, Math.PI / 3, Math.PI / 3 + 0.18);

  const vSteps = 96;
  for (const ang of ribAngles) {
    const isNotchEdge = Math.abs(ang - (Math.PI / 3 - 0.18)) < 0.02 || Math.abs(ang - (Math.PI / 3 + 0.18)) < 0.02;
    const isPrimary = Math.abs((ang / (Math.PI * 2)) * 18 - Math.round((ang / (Math.PI * 2)) * 18)) < 0.03;
    const thick = isNotchEdge ? 0.010 : isPrimary ? 0.006 : 0.004;
    for (let iv = 0; iv < vSteps; iv++) {
      const p0 = outerSkinPoint(ang, iv / vSteps, 1.008);
      const p1 = outerSkinPoint(ang, (iv + 1) / vSteps, 1.008);
      ribGeos.push(bar(p0, p1, thick, thick));
    }
  }

  // 27 horizontal exterior spandrel rings (9 primary sky-garden bands + 18 intermediate floor-grid rings!)
  const ringSegs = 72;
  const totalRings = 27;
  for (let r = 1; r <= totalRings; r++) {
    const yRing = THREE.MathUtils.lerp(PODIUM_H, 8.73, r / (totalRings + 1));
    const isMajorZone = r % 3 === 0;
    const rw = isMajorZone ? 0.009 : 0.006;
    const rh = isMajorZone ? 0.011 : 0.006;
    for (let iu = 0; iu < ringSegs; iu++) {
      const a0 = (iu / ringSegs) * Math.PI * 2;
      const a1 = ((iu + 1) / ringSegs) * Math.PI * 2;
      const p0 = skinAtElevation(a0, yRing, 1.008);
      const p1 = skinAtElevation(a1, yRing, 1.008);
      ribGeos.push(bar(p0, p1, rw, rh));
    }
  }

  // Beveled oblique aluminum crown parapet rim + inner maintenance rail & radial parapet tie struts
  const rimSegs = 60;
  for (let iu = 0; iu < rimSegs; iu++) {
    const a0 = (iu / rimSegs) * Math.PI * 2;
    const a1 = ((iu + 1) / rimSegs) * Math.PI * 2;
    const p0 = outerSkinPoint(a0, 1.0, 1.008);
    const p1 = outerSkinPoint(a1, 1.0, 1.008);
    crownRimGeos.push(bar(p0, p1, 0.044, 0.052));
    const q0 = outerSkinPoint(a0, 0.985, 0.91);
    const q1 = outerSkinPoint(a1, 0.985, 0.91);
    crownRimGeos.push(bar(q0, q1, 0.032, 0.032));
    if (iu % 4 === 0) {
      crownRimGeos.push(bar(p0, q0, 0.022, 0.022));
    }
  }

  add('c06-helical-curtain-mullions-and-spandrels', ribGeos, aluMullion, 'facade', [0, 0.65, 0], 'accent');
  add('c07-oblique-scooped-crown-parapet', crownRimGeos, aluMullion, 'crown', [0, 1.35, 0], 'accent');
}
