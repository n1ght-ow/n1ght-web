import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, stone, type Point } from './architecturalGeometry';

/**
 * 35. BEIJING NATIONAL STADIUM · BIRD'S NEST (国家体育场「鸟巢」)
 * Herzog & de Meuron + Arup + China Architecture Design & Research Group (2008).
 * Authoritative Arup & Herzog & de Meuron dimensions:
 * - Elliptical plan: 333.0 m (N–S major axis) × 296.0 m (E–W minor axis)
 * - Saddle-shaped roofline: peaks at 69.2 m on East/West high shoulders, dips to ~42.8 m on North/South ends
 * - Central open elliptical roof oculus: ~185 m × 127 m exposing the terraced 3-tier seating bowl,
 *   radial aisle stairs, recessed vomitory portals, 400 m athletic track oval with lane markings & football pitch
 * - 24 primary open-web portal-frame steel box-truss arches (outer chord + inner chord + diagonal web struts)
 *   + dense crisscrossing secondary diagonal lattice + translucent ETFE cushions + grand concourse podium stairs.
 * Scale: 333 m -> 7.992 world units (UNIT = 0.024 -> 100 m = 2.40 u).
 */
const UNIT = 0.024;
const RX_OUT = (333.0 / 2) * UNIT; // 3.996
const RZ_OUT = (296.0 / 2) * UNIT; // 3.552
const RX_OCULUS = (185.0 / 2) * UNIT; // 2.22
const RZ_OCULUS = (127.0 / 2) * UNIT; // 1.524
const PEAK_H = 69.2 * UNIT; // 1.661
const LOW_H = 42.8 * UNIT;  // 1.027
const PLINTH_H = 0.14;

type Batch = THREE.BufferGeometry[];

function nestPoint(theta: number, s: number, scaleR = 1.0, yOffset = 0): Point {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const saddleH = LOW_H + (PEAK_H - LOW_H) * (sin * sin);

  if (s <= 0.55) {
    const t = s / 0.55;
    const bulge = 0.87 + 0.13 * Math.sin(t * Math.PI * 0.62);
    const rx = RX_OUT * bulge * scaleR;
    const rz = RZ_OUT * bulge * scaleR;
    const y = PLINTH_H + saddleH * Math.pow(t, 0.92) * 0.90 + yOffset;
    return [cos * rx, y, sin * rz];
  }
  const u = (s - 0.55) / 0.45;
  const rx = THREE.MathUtils.lerp(RX_OUT * 0.992, RX_OCULUS, u) * scaleR;
  const rz = THREE.MathUtils.lerp(RZ_OUT * 0.992, RZ_OCULUS, u) * scaleR;
  const roofArc = saddleH * (0.90 + 0.10 * Math.sin(u * Math.PI * 0.78));
  const y = PLINTH_H + roofArc + yOffset;
  return [cos * rx, y, sin * rz];
}

export function buildBeijingNationalStadium(ctx: ArchitectureBuilderContext) {
  const steelPrimary = stone(ctx, 0x8e959c, 0.34, 0.72, 'brushedMetal');
  const steelSecondary = stone(ctx, 0x6f777f, 0.38, 0.66, 'brushedMetal');
  const crimsonBowl = stone(ctx, 0x9c2624, 0.62, 0.04, 'plaster');
  const concreteTier = stone(ctx, 0xb8b2a8, 0.80, 0.02, 'masonry');
  const plazaGranite = stone(ctx, 0xa29f98, 0.84, 0.03, 'masonry');
  const pitchGrass = stone(ctx, 0x457042, 0.88, 0.0, 'plaster');
  const trackRed = stone(ctx, 0x8c3a32, 0.82, 0.02, 'plaster');
  const fieldLines = stone(ctx, 0xeae6dc, 0.72, 0.0, 'plaster');
  const vomitoryDark = stone(ctx, 0x241d1c, 0.90, 0.0, 'masonry');
  const etfeMembrane = stone(ctx, 0xdce4ea, 0.24, 0.12, 'architecturalGlass');
  etfeMembrane.transparent = true;
  etfeMembrane.opacity = 0.32;
  etfeMembrane.depthWrite = false;
  etfeMembrane.side = THREE.DoubleSide;

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `beijing-national-stadium:${name}`;
    return mesh;
  };

  // ── 1. Elevated Olympic Green Granite Plinth, Radial Grand Stairs & Detailed Athletic Field ──
  const plinthGeos: Batch = [];
  const pitchGeos: Batch = [];
  const trackGeos: Batch = [];
  const lineGeos: Batch = [];

  const baseCyl = cylinder(1.0, 0.985, PLINTH_H, 0, 0, 0, 56);
  baseCyl.scale(RX_OUT + 0.56, 1, RZ_OUT + 0.56);
  plinthGeos.push(baseCyl);

  // Stepped outer concourse terrace apron & 8 radial grand entrance staircases around the podium perimeter
  const apronCyl = cylinder(1.0, 1.0, 0.045, 0, 0, 0, 56);
  apronCyl.scale(RX_OUT + 0.72, 1, RZ_OUT + 0.72);
  plinthGeos.push(apronCyl);
  for (let st = 0; st < 8; st++) {
    const a = (st / 8) * Math.PI * 2 + Math.PI / 8;
    for (let step = 0; step < 3; step++) {
      const f = step / 3;
      const rScale = 1.0 + 0.145 + f * 0.04;
      const sx = Math.cos(a) * RX_OUT * rScale;
      const sz = Math.sin(a) * RZ_OUT * rScale;
      const sh = PLINTH_H * (1 - f * 0.30);
      plinthGeos.push(
        new THREE.BoxGeometry(0.14, sh, 0.56)
          .rotateY(-a)
          .translate(sx, sh * 0.5, sz),
      );
    }
  }

  // Inner Olympic running track oval & green football pitch
  const trackDisk = cylinder(1.0, 1.0, 0.04, 0, PLINTH_H, 0, 48);
  trackDisk.scale(RX_OCULUS * 0.92, 1, RZ_OCULUS * 0.92);
  trackGeos.push(trackDisk);

  const grassDisk = cylinder(1.0, 1.0, 0.05, 0, PLINTH_H + 0.008, 0, 36);
  grassDisk.scale(RX_OCULUS * 0.72, 1, RZ_OCULUS * 0.62);
  pitchGeos.push(grassDisk);

  // Crisp white athletic track lane rings + football pitch boundary, halfway line, center circle & penalty boxes
  const lineY = PLINTH_H + 0.062;
  const trackLineY = PLINTH_H + 0.044;
  for (const laneF of [0.76, 0.83, 0.89]) {
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      lineGeos.push(
        bar(
          [Math.cos(a0) * RX_OCULUS * laneF, trackLineY, Math.sin(a0) * RZ_OCULUS * laneF],
          [Math.cos(a1) * RX_OCULUS * laneF, trackLineY, Math.sin(a1) * RZ_OCULUS * laneF],
          0.014,
          0.008,
        ),
      );
    }
  }
  const pfW = RX_OCULUS * 1.12;
  const pfD = RZ_OCULUS * 0.92;
  lineGeos.push(
    box(pfW, 0.008, 0.016, 0, lineY, pfD / 2),
    box(pfW, 0.008, 0.016, 0, lineY, -pfD / 2),
    box(0.016, 0.008, pfD, pfW / 2, lineY, 0),
    box(0.016, 0.008, pfD, -pfW / 2, lineY, 0),
    box(0.016, 0.008, pfD, 0, lineY, 0), // halfway line
    // Penalty boxes at East & West ends
    box(0.014, 0.008, pfD * 0.48, pfW * 0.34, lineY, 0),
    box(pfW * 0.16, 0.008, 0.014, pfW * 0.42, lineY, pfD * 0.24),
    box(pfW * 0.16, 0.008, 0.014, pfW * 0.42, lineY, -pfD * 0.24),
    box(0.014, 0.008, pfD * 0.48, -pfW * 0.34, lineY, 0),
    box(pfW * 0.16, 0.008, 0.014, -pfW * 0.42, lineY, pfD * 0.24),
    box(pfW * 0.16, 0.008, 0.014, -pfW * 0.42, lineY, -pfD * 0.24),
  );
  // Center pitch circle
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2;
    const a1 = ((i + 1) / 20) * Math.PI * 2;
    lineGeos.push(
      bar([Math.cos(a0) * 0.22, lineY, Math.sin(a0) * 0.22], [Math.cos(a1) * 0.22, lineY, Math.sin(a1) * 0.22], 0.014, 0.008),
    );
  }

  add('c01-olympic-green-plinth', plinthGeos, plazaGranite, 'foundation', [0, -0.42, 0]);
  add('c02-athletic-track-oval', trackGeos, trackRed, 'foundation', [0, -0.28, 0]);
  add('c02-center-green-pitch', pitchGeos, pitchGrass, 'foundation', [0, -0.24, 0]);
  add('c02-pitch-and-track-markings', lineGeos, fieldLines, 'foundation', [0, -0.22, 0]);

  // ── 2. Iconic Crimson-Red Inner Concrete Bowl, Terraced Seating, Radial Aisles & Vomitories ──
  const redBowlGeos: Batch = [];
  const seatTierGeos: Batch = [];
  const vomitoryGeos: Batch = [];

  const bowlSegs = 56;
  const tiers = 36;
  for (let tier = 0; tier < tiers; tier++) {
    const f0 = tier / tiers;
    const f1 = (tier + 1) / tiers;
    const rx0 = THREE.MathUtils.lerp(RX_OCULUS * 0.92, RX_OUT * 0.84, f0);
    const rz0 = THREE.MathUtils.lerp(RZ_OCULUS * 0.92, RZ_OUT * 0.84, f0);
    const rx1 = THREE.MathUtils.lerp(RX_OCULUS * 0.92, RX_OUT * 0.84, f1);
    const rz1 = THREE.MathUtils.lerp(RZ_OCULUS * 0.92, RZ_OUT * 0.84, f1);
    const isConcourse = tier === 11 || tier === 24;

    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= bowlSegs; i++) {
      const a = (i / bowlSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const saddle = LOW_H + (PEAK_H - LOW_H) * (sin * sin);
      const y0 = PLINTH_H + 0.06 + f0 * saddle * 0.64;
      const y1 = PLINTH_H + 0.06 + f1 * saddle * 0.64;
      pos.push(cos * rx0, y0, sin * rz0);
      pos.push(cos * rx1, y0, sin * rz1);
      pos.push(cos * rx1, y1, sin * rz1);
    }
    for (let i = 0; i < bowlSegs; i++) {
      const i0 = i * 3;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const j0 = i0 + 3;
      const j1 = j0 + 1;
      const j2 = j0 + 2;
      idx.push(i0, j0, i1, i1, j0, j1, i1, j1, i2, i2, j1, j2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Alternate subtle crimson seating rings & concrete concourse deck fascia bands!
    if (isConcourse) seatTierGeos.push(g);
    else redBowlGeos.push(g);
  }

  // Radial spectator aisle stairs & dark recessed vomitory portals ringing the inner seating bowl
  const numAisles = 28;
  for (let i = 0; i < numAisles; i++) {
    const a = (i / numAisles) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const saddle = LOW_H + (PEAK_H - LOW_H) * (sin * sin);
    const pLow: Point = [cos * RX_OCULUS * 0.94, PLINTH_H + 0.09, sin * RZ_OCULUS * 0.94];
    const pHigh: Point = [cos * RX_OUT * 0.83, PLINTH_H + 0.08 + saddle * 0.64, sin * RZ_OUT * 0.83];
    seatTierGeos.push(bar(pLow, pHigh, 0.036, 0.024));

    // Recessed vomitory spectator entry portal box along mid-tier concourse
    if (i % 2 === 0) {
      const fVom = 0.42;
      const vx = cos * THREE.MathUtils.lerp(RX_OCULUS * 0.92, RX_OUT * 0.84, fVom);
      const vz = sin * THREE.MathUtils.lerp(RZ_OCULUS * 0.92, RZ_OUT * 0.84, fVom);
      const vy = PLINTH_H + 0.11 + fVom * saddle * 0.64;
      vomitoryGeos.push(
        new THREE.BoxGeometry(0.11, 0.075, 0.12).rotateY(-a).translate(vx, vy, vz),
      );
    }
  }

  // Outer glowing crimson-red concrete facade wall of the inner bowl + recessed perimeter concourse doorways
  const bowlPos: number[] = [];
  const bowlIdx: number[] = [];
  const vRows = 8;
  for (let iv = 0; iv <= vRows; iv++) {
    const t = iv / vRows;
    for (let iu = 0; iu <= bowlSegs; iu++) {
      const a = (iu / bowlSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const saddle = LOW_H + (PEAK_H - LOW_H) * (sin * sin);
      const rScale = 0.835 + 0.03 * Math.sin(t * Math.PI * 0.7);
      const y = PLINTH_H + t * saddle * 0.72;
      bowlPos.push(cos * RX_OUT * rScale, y, sin * RZ_OUT * rScale);
    }
  }
  const stride = bowlSegs + 1;
  for (let iv = 0; iv < vRows; iv++) {
    for (let iu = 0; iu < bowlSegs; iu++) {
      const i0 = iv * stride + iu;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      bowlIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const redWallGeo = new THREE.BufferGeometry();
  redWallGeo.setAttribute('position', new THREE.Float32BufferAttribute(bowlPos, 3));
  redWallGeo.setIndex(bowlIdx);
  redWallGeo.computeVertexNormals();
  redBowlGeos.push(redWallGeo);

  add('c03-crimson-inner-seating-bowl', redBowlGeos, crimsonBowl, 'structure', [0, 0.12, 0], 'accent');
  add('c03-terraced-spectator-tiers', seatTierGeos, concreteTier, 'structure', [0, 0.08, 0]);
  add('c03-vomitory-entry-portals', vomitoryGeos, vomitoryDark, 'structure', [0, 0.10, 0], 'dark');

  // ── 3. Translucent ETFE Inner Roof Membrane Cushions ──
  const etfePos: number[] = [];
  const etfeIdx: number[] = [];
  const uSegs = 56;
  const rSteps = 6;
  for (let ir = 0; ir <= rSteps; ir++) {
    const s = THREE.MathUtils.lerp(0.56, 0.99, ir / rSteps);
    for (let iu = 0; iu <= uSegs; iu++) {
      const a = (iu / uSegs) * Math.PI * 2;
      etfePos.push(...nestPoint(a, s, 0.99, -0.035));
    }
  }
  const uStride = uSegs + 1;
  for (let ir = 0; ir < rSteps; ir++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const i0 = ir * uStride + iu;
      const i1 = i0 + 1;
      const i2 = i0 + uStride;
      const i3 = i2 + 1;
      etfeIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const etfeGeo = new THREE.BufferGeometry();
  etfeGeo.setAttribute('position', new THREE.Float32BufferAttribute(etfePos, 3));
  etfeGeo.setIndex(etfeIdx);
  etfeGeo.computeVertexNormals();
  ctx.registerNightGlow(etfeMembrane, 0xffd28a, 0.85, 0.04);
  add('c04-etfe-translucent-roof-skin', [etfeGeo], etfeMembrane, 'crown', [0, 0.65, 0], 'glazing');

  // ── 4. 24 Primary Open-Web Portal-Frame Box Trusses & Woven Bird's Nest Secondary Lattice ──
  const primaryTrusses: Batch = [];
  const secondaryLattice: Batch = [];
  const ringChords: Batch = [];

  const ringSegs = 64;
  for (let i = 0; i < ringSegs; i++) {
    const a0 = (i / ringSegs) * Math.PI * 2;
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
    // Double-chord oculus compression ring with web struts
    const ocTop0 = nestPoint(a0, 1.0);
    const ocTop1 = nestPoint(a1, 1.0);
    const ocBot0 = nestPoint(a0, 1.0, 0.985, -0.068);
    const ocBot1 = nestPoint(a1, 1.0, 0.985, -0.068);
    ringChords.push(
      bar(ocTop0, ocTop1, 0.072, 0.056),
      bar(ocBot0, ocBot1, 0.052, 0.042),
    );
    if (i % 2 === 0) ringChords.push(bar(ocTop0, ocBot1, 0.022, 0.022));
    ringChords.push(bar(nestPoint(a0, 0.55), nestPoint(a1, 0.55), 0.068, 0.062));
    ringChords.push(bar(nestPoint(a0, 0.0), nestPoint(a1, 0.0), 0.064, 0.058));
  }

  // 24 skewed primary portal-frame box-truss arches with outer chord, inner chord AND diagonal truss web struts!
  const numPrimary = 24;
  const archSteps = 14;
  for (let p = 0; p < numPrimary; p++) {
    const baseA = (p / numPrimary) * Math.PI * 2;
    const dir = p % 2 === 0 ? 1 : -1;
    const twistSpan = 0.56 * dir;

    for (let k = 0; k < archSteps; k++) {
      const s0 = k / archSteps;
      const s1 = (k + 1) / archSteps;
      const a0 = baseA + twistSpan * s0;
      const a1 = baseA + twistSpan * s1;
      const p0 = nestPoint(a0, s0, 1.0);
      const p1 = nestPoint(a1, s1, 1.0);
      const q0 = nestPoint(a0, s0, 0.948, -0.058);
      const q1 = nestPoint(a1, s1, 0.948, -0.058);
      primaryTrusses.push(
        bar(p0, p1, 0.056, 0.062),
        bar(q0, q1, 0.036, 0.040),
        // True open-web box-truss diagonal bracing tying outer and inner chords together!
        bar(p0, q1, 0.022, 0.022),
      );
    }
  }

  // Dense interwoven secondary & tertiary steel "twigs" crisscrossing at staggered angles
  const numSecondary = 36;
  const secSteps = 10;
  for (let m = 0; m < numSecondary; m++) {
    const baseA = ((m + 0.37) / numSecondary) * Math.PI * 2;
    const sweep1 = m % 3 === 0 ? 0.92 : -0.84;
    const sweep2 = m % 2 === 0 ? -0.44 : 0.48;

    for (let k = 0; k < secSteps; k++) {
      const s0 = k / secSteps;
      const s1 = (k + 1) / secSteps;
      secondaryLattice.push(
        bar(
          nestPoint(baseA + sweep1 * s0, s0, 1.006),
          nestPoint(baseA + sweep1 * s1, s1, 1.006),
          0.032,
          0.036,
        ),
      );
      if (s1 <= 0.62) {
        secondaryLattice.push(
          bar(
            nestPoint(baseA + 0.14 + sweep2 * s0, s0, 1.008),
            nestPoint(baseA + 0.14 + sweep2 * s1, s1, 1.008),
            0.028,
            0.030,
          ),
        );
      }
    }
  }

  for (let i = 0; i < numSecondary; i++) {
    const next = (i + 1) % numSecondary;
    const sLow = 0.1 + (i % 3) * 0.1;
    const sHigh = sLow + 0.2;
    const a0 = ((i + 0.37) / numSecondary) * Math.PI * 2 + (i % 3 === 0 ? 0.92 : -0.84) * sLow;
    const a1 = ((next + 0.37) / numSecondary) * Math.PI * 2 + (next % 3 === 0 ? 0.92 : -0.84) * sHigh;
    secondaryLattice.push(bar(nestPoint(a0, sLow, 1.006), nestPoint(a1, sHigh, 1.006), 0.024, 0.026));
  }

  add('c05-primary-portal-truss-arches', primaryTrusses, steelPrimary, 'structure', [0, 0.55, 0]);
  add('c06-woven-secondary-steel-lattice', secondaryLattice, steelSecondary, 'facade', [0, 0.85, 0]);
  add('c07-oculus-and-saddle-ring-chords', ringChords, steelPrimary, 'crown', [0, 1.15, 0], 'accent');
}
