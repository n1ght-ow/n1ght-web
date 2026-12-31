import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  gridSurface,
  pbrMat,
  relief,
  shape,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * Cheong Wa Dae main building (1991). +Z faces south, +X east. One model unit
 * is about 11 m; the forecourt sits 0.42 above the lower south lawn.
 *
 * Primary evidence (single-frame photographs, kept outside the public build):
 *  - south-front.jpg / eavenclose: 10-bay upper wall, transom + tall bronze lattice bays,
 *    deep bracket band, round rafter ends, white ridge with dark teal tile cap.
 *  - holdout-southwest.jpg: three separate roofs, steep wing gables rising almost to the
 *    main ridge, raised forecourt and stair balustrades.
 *  - 2022/2024 front close-ups: six-column / five-bay porch (wide central bay), painted
 *    brackets, raised balcony with stone balustrade, recessed lower loggia.
 */

type RoofMaterials = {
  tile: THREE.Material;
  trim: THREE.Material;
  gable: THREE.Material;
  gableDetail: THREE.Material;
  medallionCore: THREE.Material;
  ornament: THREE.Material;
  soffit: THREE.Material;
  rafter: THREE.Material;
  rafterEnd: THREE.Material;
};

interface PaljakRoofOptions extends RoofMaterials {
  id: string;
  cx: number;
  cz: number;
  yBase: number;
  w: number;
  d: number;
  ridgeW: number;
  rise: number;
  cornerLift: number;
  ridgeCurve?: number;
  hipTopV?: number;
  hasGables?: boolean;
  yaw?: number;
  layer: ArchLayer;
  explode: Point;
  brickGable?: boolean;
  medallion?: boolean;
  beasts?: number;
  ridgeBody?: { h: number; w: number };
  fascia?: { h: number; d: number };
  randers?: { spacing?: number; discRadius?: number };
  finialScale?: number;
  ribMat?: THREE.Material;
}

function flipFaces(g: THREE.BufferGeometry) {
  const idx = g.getIndex();
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, b);
    }
    idx.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
}

function orientGrid(g: THREE.BufferGeometry, ox: number, oy: number, oz: number) {
  const n = g.attributes.normal;
  const stride = Math.max(1, Math.floor(n.count / 60));
  let dot = 0;
  for (let i = 0; i < n.count; i += stride) dot += n.getX(i) * ox + n.getY(i) * oy + n.getZ(i) * oz;
  if (dot < 0) flipFaces(g);
  return g;
}

function buildPaljakRoof(ctx: ArchitectureBuilderContext, o: PaljakRoofOptions) {
  const {
    cx, cz, yBase, w, d, ridgeW, rise, cornerLift,
    ridgeCurve = 0.05, hasGables = true, yaw = 0, id, layer, explode,
    tile, trim, gable, gableDetail, medallionCore, ornament, soffit, rafter, rafterEnd,
  } = o;
  const hipTopV = hasGables ? (o.hipTopV ?? 0.45) : 1;
  const ridgeBody = o.ridgeBody ?? { h: 0.085, w: 0.09 };
  const fascia = o.fascia ?? { h: 0.05, d: 0.04 };
  const discRadius = o.randers?.discRadius ?? 0.0145;
  const halfW = w / 2;
  const halfD = d / 2;
  const halfRidge = ridgeW / 2;
  const absGableX = hasGables ? halfRidge * 0.84 + halfW * 0.16 : halfRidge;

  const halfXAtV = (v: number) => {
    if (!hasGables) return THREE.MathUtils.lerp(halfW, halfRidge, v);
    if (v <= hipTopV) return THREE.MathUtils.lerp(halfW, absGableX, v / hipTopV);
    return absGableX;
  };
  const slopeY = (v: number, absU: number) => (
    rise * Math.pow(Math.max(0, v), 1.52)
    + cornerLift * Math.pow(absU, 2.8) * Math.pow(Math.max(0, 1 - v), 1.65)
    + ridgeCurve * Math.pow(absU, 2.2) * Math.pow(Math.max(0, v), 1.15)
  );

  const tileShells: THREE.BufferGeometry[] = [];
  const ribs: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const gables: THREE.BufferGeometry[] = [];
  const gableDetails: THREE.BufferGeometry[] = [];
  const gableCores: THREE.BufferGeometry[] = [];
  const ornaments: THREE.BufferGeometry[] = [];
  const ridgeCaps: THREE.BufferGeometry[] = [];
  const soffitParts: THREE.BufferGeometry[] = [];
  const rafterBars: THREE.BufferGeometry[] = [];
  const rafterEnds: THREE.BufferGeometry[] = [];
  const squareEnds: THREE.BufferGeometry[] = [];
  const eaveEnds: THREE.BufferGeometry[] = [];
  let ridgeEndFinials = 0;
  let cornerDragons = 0;
  let medallionCount = 0;
  let beastCount = 0;
  let parallelXRows = 0;
  let parallelZRows = 0;

  // ------------------------------------------------------------------ slopes
  for (const side of [-1, 1]) {
    const mainSlope = gridSurface(40, 22, (u, v) => {
      const s = u * 2 - 1;
      return [s * halfXAtV(v), slopeY(v, Math.abs(s)), side * halfD * (1 - v)];
    });
    orientGrid(mainSlope, 0, 1, side * 0.3);
    tileShells.push(mainSlope);

    // Under-face ceiling boards following the curved eave, just below the tile shell.
    const ceilingMain = gridSurface(28, 12, (u, v) => {
      const ss = u * 2 - 1;
      return [ss * halfXAtV(v), slopeY(v, Math.abs(ss)) - 0.026, side * halfD * (1 - v)];
    });
    orientGrid(ceilingMain, 0, -1, -side * 0.3);
    soffitParts.push(ceilingMain);

    // Tile rows run straight down the slope at constant plan X (parallel to each
    // other, like real Korean roof ridges); outer rows end at the hip ridge.
    const slopeSpan = Math.max(1e-4, halfW - absGableX);
    const ribCount = Math.max(14, Math.round(w * 23));
    parallelXRows = ribCount + 1;
    for (let i = 0; i <= ribCount; i++) {
      const s = (i / ribCount) * 2 - 1;
      const x = s * halfW;
      const absU = Math.abs(s);
      const vMax = Math.abs(x) <= absGableX + 1e-6
        ? 1
        : hipTopV * Math.max(0, (halfW - Math.abs(x)) / slopeSpan);
      if (vMax > 0.02) {
        const segs = 7;
        for (let seg = 0; seg < segs; seg++) {
          const v0 = (seg / segs) * vMax;
          const v1 = ((seg + 1) / segs) * vMax;
          const u0 = Math.min(1, Math.abs(x) / halfXAtV(v0));
          const u1 = Math.min(1, Math.abs(x) / halfXAtV(v1));
          ribs.push(bar(
            [x, slopeY(v0, u0) + 0.0035, side * halfD * (1 - v0)],
            [x, slopeY(v1, u1) + 0.0035, side * halfD * (1 - v1)], 0.009, 0.008));
        }
      }
      if (i > 0 && i < ribCount) {
        eaveEnds.push(new THREE.CylinderGeometry(discRadius, discRadius, 0.012, 8)
          .rotateX(Math.PI / 2)
          .translate(x, slopeY(0, absU) + 0.010, side * (halfD + 0.002)));
      }
    }

    // Hip skirt of the paljak roof, stitched to the main slope's outer edge.
    const hipSlope = gridSurface(22, 14, (u, v) => {
      const s = u * 2 - 1;
      const vEff = v * hipTopV;
      const absBlend = Math.max(Math.abs(s), 1 - (1 - Math.abs(s)) * (1 - vEff * 0.4));
      return [side * halfXAtV(vEff), slopeY(vEff, absBlend), -s * halfD * (1 - vEff)];
    });
    orientGrid(hipSlope, side * 0.3, 1, 0);
    tileShells.push(hipSlope);
    const ceilingHip = gridSurface(14, 8, (u, v) => {
      const s = u * 2 - 1;
      const vEff = v * hipTopV;
      const absBlend = Math.max(Math.abs(s), 1 - (1 - Math.abs(s)) * (1 - vEff * 0.4));
      return [side * halfXAtV(vEff), slopeY(vEff, absBlend) - 0.026, -s * halfD * (1 - vEff)];
    });
    orientGrid(ceilingHip, -side * 0.3, -1, 0);
    soffitParts.push(ceilingHip);

    // Hip-skirt tile rows also stay parallel (constant plan Z), ending at the gable base.
    const sideRibs = Math.max(9, Math.round(d * 16));
    parallelZRows = sideRibs - 1;
    for (let i = 1; i < sideRibs; i++) {
      const s = (i / sideRibs) * 2 - 1;
      if (Math.abs(s) >= 0.999) continue;
      const z = s * halfD;
      const vTop = Math.min(hipTopV, 1 - Math.abs(s));
      if (vTop <= 0.02) continue;
      for (let j = 0; j < 4; j++) {
        const v0 = (j / 4) * vTop;
        const v1 = ((j + 1) / 4) * vTop;
        const pt = (v: number, lift: number): Point => {
          const sz = Math.min(1, Math.abs(z) / (halfD * (1 - v)));
          const absBlend = Math.max(sz, 1 - (1 - sz) * (1 - v * 0.4));
          return [side * halfXAtV(v), slopeY(v, absBlend) + lift, z];
        };
        ribs.push(bar(pt(v0, 0.0035), pt(v1, 0.0035), 0.0075, 0.0075));
      }
    }
    const sideEaveTiles = Math.max(8, Math.round(d * 24));
    for (let i = 1; i < sideEaveTiles; i++) {
      const s = (i / sideEaveTiles) * 2 - 1;
      eaveEnds.push(new THREE.CylinderGeometry(discRadius, discRadius, 0.012, 8)
        .rotateZ(Math.PI / 2)
        .translate(side * (halfW + 0.002), slopeY(0, Math.abs(s)) + 0.010, s * halfD));
    }

    // Corner hip ridges: white lime body + dark teal tile cap + little beasts.
    for (const zSign of [-1, 1]) {
      const pCorner: Point = [side * halfW, cornerLift + 0.020, zSign * halfD];
      const pMid: Point = [
        side * absGableX,
        slopeY(hipTopV, 1) + 0.030,
        zSign * halfD * (1 - hipTopV),
      ];
      trimParts.push(bar(pCorner, pMid, 0.055, 0.050));
      ridgeCaps.push(bar(
        [pCorner[0], pCorner[1] + 0.034, pCorner[2]],
        [pMid[0], pMid[1] + 0.034, pMid[2]], 0.030, 0.036));
      const beastTotal = o.beasts ?? 0;
      for (let b = 0; b < beastTotal; b++) {
        const t = 0.24 + (b / Math.max(1, beastTotal - 1)) * 0.56;
        const bx = THREE.MathUtils.lerp(pCorner[0], pMid[0], t);
        const by = THREE.MathUtils.lerp(pCorner[1], pMid[1], t) + 0.062;
        const bz = THREE.MathUtils.lerp(pCorner[2], pMid[2], t);
        ridgeCaps.push(
          box(0.020, 0.026, 0.018, bx, by, bz),
          box(0.014, 0.016, 0.024, bx - side * 0.004, by + 0.014, bz + zSign * 0.004),
        );
        beastCount++;
      }
      if (!hasGables) {
        const pPeak: Point = [0, rise + ridgeCurve + 0.03, 0];
        trimParts.push(bar(pMid, pPeak, 0.055, 0.050));
        ridgeCaps.push(bar([pMid[0], pMid[1] + 0.034, pMid[2]], [pPeak[0], pPeak[1] + 0.034, pPeak[2]], 0.030, 0.036));
      }
      // Corner dragon head (토수) pointing out along the diagonal.
      if (hasGables) {
        const px = side * (halfW - 0.006);
        const py = cornerLift * 0.95;
        const pz = zSign * (halfD + 0.006);
        ornaments.push(
          box(0.050, 0.044, 0.064, px + side * 0.008, py - 0.010, pz + zSign * 0.028),
          new THREE.SphereGeometry(0.030, 8, 6).scale(0.95, 0.85, 1.35)
            .translate(px + side * 0.016, py - 0.004, pz + zSign * 0.060),
          bar([px, py + 0.012, pz + zSign * 0.030],
            [px + side * 0.024, py + 0.060, pz + zSign * 0.078], 0.020, 0.022),
        );
        cornerDragons++;
      }
    }

    // Authentic recessed Hapgak gable at ±X ends.
    if (hasGables) {
      const baseZ = halfD * (1 - hipTopV);
      const baseH = slopeY(hipTopV, 0.99);
      const peakH = rise + ridgeCurve * 0.96;
      const tri: Plan[] = [[-baseZ, baseH], [baseZ, baseH], [0, peakH]];
      gables.push(relief(tri, 0.05).rotateY(Math.PI / 2)
        .translate(side > 0 ? absGableX - 0.05 : -absGableX, 0, 0));
      // White lime band across the foot of the gable.
      trimParts.push(bar([side * (absGableX + 0.006), baseH, -baseZ],
        [side * (absGableX + 0.006), baseH, baseZ], 0.060, 0.058));
      // Brick courses, clipped to the triangle silhouette (wing / porch gables).
      if (o.brickGable) {
        const gx = side * (absGableX + 0.010);
        const halfWidthAt = (y: number) => baseZ * Math.max(0, 1 - (y - baseH) / (peakH - baseH));
        for (let course = 1; course <= 5; course++) {
          const t = course / 6;
          const yy = baseH + (peakH - baseH) * t;
          const span = baseZ * (1 - t) - 0.022;
          if (span > 0.04) {
            gableDetails.push(bar([gx, yy, -span], [gx, yy, span], 0.0036, 0.0026));
          }
        }
        // Two families of thin cream lines form the diamond brick bond seen
        // in the close 2022 gable photographs, clipped to the triangle.
        for (const slope of [1, -1]) {
          for (let offset = -baseZ; offset <= baseZ; offset += 0.142) {
            let lo = -1;
            let hi = -1;
            const steps = 44;
            for (let k = 0; k <= steps; k++) {
              const yy = baseH + (peakH - baseH) * (k / steps);
              const zz = slope * (yy - baseH) * 0.82 + offset;
              if (Math.abs(zz) <= halfWidthAt(yy) - 0.022) {
                if (lo < 0) lo = yy;
                hi = yy;
              }
            }
            if (lo >= 0 && hi - lo > 0.055) {
              const z0 = slope * (lo - baseH) * 0.82 + offset;
              const z1 = slope * (hi - baseH) * 0.82 + offset;
              gableDetails.push(bar([gx, lo, z0], [gx, hi, z1], 0.0030, 0.0024));
            }
          }
        }
      }
      if (o.medallion) {
        const centerY = baseH + (peakH - baseH) * 0.50;
        const r = Math.min(baseZ * 0.30, (peakH - baseH) * 0.30);
        const rot = -side * Math.PI / 2;
        const outward = side * (absGableX + 0.012);
        gableDetails.push(cylinder(r, r, 0.022, 0, 0, 0, 8).rotateZ(rot).translate(outward, centerY, 0));
        gableCores.push(cylinder(r * 0.70, r * 0.70, 0.026, 0, 0, 0, 8).rotateZ(rot)
          .translate(outward + side * 0.006, centerY, 0));
        gableDetails.push(cylinder(r * 0.44, r * 0.44, 0.030, 0, 0, 0, 8).rotateZ(rot)
          .translate(outward + side * 0.012, centerY, 0));
        gableCores.push(cylinder(r * 0.22, r * 0.22, 0.034, 0, 0, 0, 8).rotateZ(rot)
          .translate(outward + side * 0.018, centerY, 0));
        medallionCount++;
      }
      // Dark glazed tile edging + white bargeboards framing the gable triangle.
      for (const zSign of [-1, 1]) {
        trimParts.push(bar([absGableX * side, baseH, zSign * baseZ],
          [absGableX * side, peakH + 0.03, 0], 0.066, 0.060));
        ridgeCaps.push(bar(
          [absGableX * side + side * 0.040, baseH + 0.070, zSign * (baseZ - 0.030)],
          [absGableX * side + side * 0.040, peakH + 0.050, -zSign * 0.020], 0.020, 0.026));
      }
    }
  }

  // ------------------------------------------------------------- ridge & caps
  const ridgeSegs = 14;
  for (let i = 0; i < ridgeSegs; i++) {
    const s0 = (i / ridgeSegs) * 2 - 1;
    const s1 = ((i + 1) / ridgeSegs) * 2 - 1;
    const yAt = (s: number) => rise + ridgeCurve * Math.pow(Math.abs(s), 2.2) + ridgeBody.h * 0.34;
    const a: Point = [s0 * absGableX, yAt(s0), 0];
    const b: Point = [s1 * absGableX, yAt(s1), 0];
    trimParts.push(bar(a, b, ridgeBody.h, ridgeBody.w));
    // Dark teal glazed ridge cap sitting on the white lime ridge body.
    ridgeCaps.push(bar([a[0], a[1] + ridgeBody.h * 0.56, 0],
      [b[0], b[1] + ridgeBody.h * 0.56, 0], 0.026, ridgeBody.w * 0.74));
  }
  const finialScale = o.finialScale ?? 1;
  for (const side of [-1, 1]) {
    const ry = rise + ridgeCurve + ridgeBody.h * 0.34 + ridgeBody.h * 0.42;
    // Large dark glazed 치미 finials at both ridge ends.
    const fx = side * absGableX;
    const f = finialScale;
    ornaments.push(
      box(0.070, 0.075 * f, 0.085, fx + side * 0.010, ry + 0.045 * f, 0),
      box(0.048, 0.110 * f, 0.064, fx + side * 0.030, ry + 0.020 * f, 0),
      box(0.060, 0.050 * f, 0.074, fx + side * 0.038, ry + 0.095 * f, 0),
      bar([fx + side * 0.030, ry + 0.115 * f, 0], [fx + side * 0.085, ry + 0.145 * f, 0], 0.030, 0.040),
    );
    ridgeEndFinials++;
  }

  // -------------------------------------------------------------- eave fascia
  const fasciaSegs = 14;
  const eaveY = (absU: number) => cornerLift * Math.pow(absU, 2.8);
  for (const side of [-1, 1]) {
    for (let i = 0; i < fasciaSegs; i++) {
      const s0 = (i / fasciaSegs) * 2 - 1;
      const s1 = ((i + 1) / fasciaSegs) * 2 - 1;
      trimParts.push(bar(
        [s0 * halfW, eaveY(Math.abs(s0)) - fascia.h * 0.35, side * (halfD + 0.004)],
        [s1 * halfW, eaveY(Math.abs(s1)) - fascia.h * 0.35, side * (halfD + 0.004)],
        fascia.h, fascia.d));
    }
    for (let i = 0; i < fasciaSegs; i++) {
      const s0 = (i / fasciaSegs) * 2 - 1;
      const s1 = ((i + 1) / fasciaSegs) * 2 - 1;
      trimParts.push(bar(
        [side * (halfW + 0.004), eaveY(Math.abs(s0)) - fascia.h * 0.35, s0 * halfD],
        [side * (halfW + 0.004), eaveY(Math.abs(s1)) - fascia.h * 0.35, s1 * halfD],
        fascia.d, fascia.h));
    }
  }

  // -------------------------------------------------- soffit, rafters, ends
  soffitParts.push(
    // Inner flat ceiling board behind the curved under-face grid (closes the
    // centre of the roof from below at every viewing angle).
    box(w * 0.955, 0.022, d * 0.94, 0, -0.030, 0),
  );
  for (const side of [-1, 1]) {
    const count = Math.max(10, Math.round(w * 8.2));
    for (let col = 0; col <= count; col++) {
      const s = (col / count) * 2 - 1;
      const absU = Math.abs(s);
      const lift = cornerLift * Math.pow(absU, 2.8) * 0.62;
      rafterBars.push(bar(
        [s * halfW * 0.93, lift - 0.060, side * halfD * 0.70],
        [s * halfW * 0.93, lift - 0.022, side * halfD * 0.965], 0.017, 0.020));
      rafterEnds.push(cylinder(0.0125, 0.0125, 0.011, 0, 0, 0, 8).rotateX(Math.PI / 2)
        .translate(s * halfW * 0.93, lift - 0.022, side * (halfD * 0.965 - 0.0055)));
      squareEnds.push(box(0.022, 0.017, 0.030, s * halfW * 0.955, lift - 0.032,
        side * (halfD - 0.016)));
    }
    const sideCount = Math.max(8, Math.round(d * 8.2));
    for (let col = 0; col <= sideCount; col++) {
      const s = (col / sideCount) * 2 - 1;
      const absU = Math.abs(s);
      const lift = cornerLift * Math.pow(absU, 2.8) * 0.62;
      rafterBars.push(bar(
        [side * halfW * 0.70, lift - 0.060, s * halfD * 0.93],
        [side * halfW * 0.965, lift - 0.022, s * halfD * 0.93], 0.017, 0.020));
      rafterEnds.push(cylinder(0.0125, 0.0125, 0.011, 0, 0, 0, 8).rotateZ(Math.PI / 2)
        .translate(side * (halfW * 0.965 - 0.0055), lift - 0.022, s * halfD * 0.93));
      squareEnds.push(box(0.030, 0.017, 0.022, side * (halfW - 0.016), lift - 0.032,
        s * halfD * 0.955));
    }
  }

  // ------------------------------------------------------------------ mount
  const mount = (name: string, material: THREE.Material, geos: THREE.BufferGeometry[]) => {
    if (!geos.length) return undefined;
    for (const g of geos) {
      if (yaw) g.rotateY(yaw);
      g.translate(cx, yBase, cz);
    }
    const mesh = bunch(ctx, material, geos, layer, explode);
    if (mesh) mesh.name = `cheong-wa-dae:${id}-${name}`;
    return mesh;
  };
  const shellMesh = mount('glazed-shell-and-tiles', tile, tileShells);
  if (shellMesh) {
    shellMesh.userData.ribLayout = 'parallel-x-and-z';
    shellMesh.userData.parallelXRows = parallelXRows;
    shellMesh.userData.parallelZRows = parallelZRows;
  }
  const ribMesh = mount('glazed-tile-ribs', o.ribMat ?? tile, ribs);
  if (ribMesh) ribMesh.userData.ribLayout = 'parallel-x-and-z';
  mount('crest-and-ridge-endcaps', trim, trimParts);
  mount('gables', gable, gables);
  mount('gable-pattern-and-medallion-rings', gableDetail, gableDetails);
  mount('gable-medallion-cores', medallionCore, gableCores);
  mount('soffit-and-ridge-bedding', soffit, soffitParts);
  mount('soffit-rafters', rafter, rafterBars);
  mount('rafter-end-discs', rafterEnd, rafterEnds);
  mount('square-rafter-ends', soffit, squareEnds);
  const eaveEndMesh = mount('eave-tile-ends', tile, eaveEnds);
  if (eaveEndMesh) eaveEndMesh.userData.eaveTileEndCount = eaveEnds.length;
  const capMesh = mount('ridge-tile-caps-and-hip-beasts', ornament, ridgeCaps);
  if (capMesh) {
    capMesh.userData.hipBeastCount = beastCount;
    capMesh.userData.ridgeCapCount = 1;
  }
  const ornamentMesh = mount('ridge-and-corner-ornaments', ornament, ornaments);
  if (ornamentMesh) {
    ornamentMesh.userData.ridgeEndFinialCount = ridgeEndFinials;
    ornamentMesh.userData.cornerDragonHeadCount = cornerDragons;
    ornamentMesh.userData.gableMedallionCount = medallionCount;
  }
}


// --------------------------------------------------------------- helpers
type OpenRange = [number, number];

function diagonalLattice(cx: number, low: number, high: number, width: number, z: number,
  spacing: number, thick = 0.0052, depth = 0.006) {
  const out: THREE.BufferGeometry[] = [];
  const half = width / 2;
  const halfH = (high - low) / 2;
  const cy = (low + high) / 2;
  for (const slope of [1, -1]) {
    for (let d = -(half + halfH) + spacing * 0.5; d < half + halfH; d += spacing) {
      let x0: number;
      let x1: number;
      if (slope === 1) {
        x0 = Math.max(-half, -halfH - d);
        x1 = Math.min(half, halfH - d);
      } else {
        x0 = Math.max(-half, d - halfH);
        x1 = Math.min(half, d + halfH);
      }
      if (x1 - x0 < 0.014) continue;
      out.push(bar(
        [cx + x0, cy + (slope === 1 ? x0 + d : -x0 + d), z],
        [cx + x1, cy + (slope === 1 ? x1 + d : -x1 + d), z], thick, depth));
    }
  }
  return out;
}

function slabWithHoles(outer: Plan[], holes: Plan[][], depth: number) {
  const s = shape(outer);
  for (const h of holes) s.holes.push(shape(h));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

interface WindowWallOut {
  slabs: THREE.BufferGeometry[];
  panes: THREE.BufferGeometry[];
  bronze: THREE.BufferGeometry[];
  lattice: THREE.BufferGeometry[];
  piers: THREE.BufferGeometry[];
  bands: THREE.BufferGeometry[];
}

/** A wall panel in local coords: X along the wall, outer face at z=0, thickness toward -Z. */
function windowWall(spec: {
  width: number;
  y0: number;
  y1: number;
  bays: number;
  tall: OpenRange;
  transom?: OpenRange;
  winRatio?: number;
  thickness?: number;
  leaves?: [number, number];
  latticeSpacing?: number;
  pierWidth?: number;
  pierHeight?: OpenRange;
  bands?: OpenRange[];
}): WindowWallOut {
  const out: WindowWallOut = { slabs: [], panes: [], bronze: [], lattice: [], piers: [], bands: [] };
  const t = spec.thickness ?? 0.12;
  const pitch = spec.width / spec.bays;
  const winW = pitch * (spec.winRatio ?? 0.68);
  const holes: Plan[][] = [];
  const openings: Array<{ cx: number; range: OpenRange; leaves: number; spacing: number }> = [];
  for (let i = 0; i < spec.bays; i++) {
    const cx = (i + 0.5 - spec.bays / 2) * pitch;
    holes.push([[cx - winW / 2, spec.tall[0]], [cx + winW / 2, spec.tall[0]],
      [cx + winW / 2, spec.tall[1]], [cx - winW / 2, spec.tall[1]]]);
    openings.push({ cx, range: spec.tall, leaves: spec.leaves?.[0] ?? 2,
      spacing: spec.latticeSpacing ?? 0.05 });
    if (spec.transom) {
      holes.push([[cx - winW / 2, spec.transom[0]], [cx + winW / 2, spec.transom[0]],
        [cx + winW / 2, spec.transom[1]], [cx - winW / 2, spec.transom[1]]]);
      openings.push({ cx, range: spec.transom, leaves: spec.leaves?.[1] ?? 3,
        spacing: (spec.latticeSpacing ?? 0.05) * 0.72 });
    }
  }
  out.slabs.push(slabWithHoles(
    [[-spec.width / 2, spec.y0], [spec.width / 2, spec.y0], [spec.width / 2, spec.y1], [-spec.width / 2, spec.y1]],
    holes, t).translate(0, 0, -t));
  for (const o of openings) {
    const h = o.range[1] - o.range[0];
    const cy = (o.range[0] + o.range[1]) / 2;
    out.panes.push(box(winW - 0.010, h - 0.008, 0.012, o.cx, cy, -t * 0.55));
    const frameZ = -0.035;
    out.bronze.push(
      box(winW + 0.012, 0.011, 0.022, o.cx, o.range[0], frameZ),
      box(winW + 0.012, 0.011, 0.022, o.cx, o.range[1], frameZ),
      box(0.011, h, 0.022, o.cx - winW / 2, cy, frameZ),
      box(0.011, h, 0.022, o.cx + winW / 2, cy, frameZ),
    );
    for (let k = 1; k < o.leaves; k++) {
      out.bronze.push(box(0.009, h + 0.008, 0.024,
        o.cx - winW / 2 + (k / o.leaves) * winW, cy, frameZ - 0.004));
    }
    if (o.spacing > 0) {
      out.lattice.push(...diagonalLattice(o.cx, o.range[0] + 0.006, o.range[1] - 0.006,
        winW - 0.014, -0.050, o.spacing, 0.0052, 0.006));
    }
  }
  if (spec.pierWidth) {
    const [pH0, pH1] = spec.pierHeight ?? [spec.y0, spec.y1];
    for (let i = 0; i <= spec.bays; i++) {
      const x = (i - spec.bays / 2) * pitch;
      out.piers.push(
        box(spec.pierWidth, pH1 - pH0, 0.155, x, (pH0 + pH1) / 2, -0.022),
        box(spec.pierWidth + 0.024, 0.040, 0.190, x, pH1 - 0.020, -0.022),
        box(spec.pierWidth + 0.018, 0.032, 0.178, x, pH0 + 0.016, -0.022),
      );
    }
  }
  for (const [b0, b1] of spec.bands ?? []) {
    out.bands.push(box(spec.width + 0.030, b1 - b0, 0.052, 0, (b0 + b1) / 2, 0.012));
  }
  return out;
}

interface BracketRun { yaw: number; span: number; count: number; out: number; cx: number; cz: number; }
interface BracketOut {
  bearing: THREE.BufferGeometry[];
  heads: THREE.BufferGeometry[];
  caps: THREE.BufferGeometry[];
  accents: THREE.BufferGeometry[];
  beams: THREE.BufferGeometry[];
}

function buildEaveBrackets(runs: BracketRun[], yBase: number, height: number, out: BracketOut) {
  const s = height / 0.18;
  for (const run of runs) {
    const place = (g: THREE.BufferGeometry) => {
      g.translate(0, 0, run.out);
      if (run.yaw) g.rotateY(run.yaw);
      return g.translate(run.cx, 0, run.cz);
    };
    for (let i = 0; i < run.count; i++) {
      const x = ((i + 0.5) / run.count - 0.5) * run.span;
      out.bearing.push(place(box(0.050, 0.032 * s, 0.085, x, yBase + 0.018 * s, 0.030)));
      for (let tier = 0; tier < 3; tier++) {
        const bw = 0.062 - tier * 0.004;
        const bd = 0.070 + tier * 0.034;
        const by = yBase + (0.056 + tier * 0.044) * s;
        const bz = 0.046 + tier * 0.026;
        out.heads.push(place(box(bw, 0.024 * s, bd, x, by, bz)));
        out.accents.push(place(box(bw * 0.60, 0.006, 0.008, x, by + 0.014 * s, bz + bd / 2 + 0.002)));
      }
      out.caps.push(place(box(0.070, 0.016 * s, 0.150, x, yBase + 0.172 * s, 0.086)));
    }
    out.beams.push(place(box(run.span + 0.06, 0.036 * s, 0.050, 0, yBase - 0.004, 0.030)));
  }
}

function railBox(x0: number, z0: number, x1: number, z1: number, y: number,
  height: number, thick: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  return new THREE.BoxGeometry(len, height, thick)
    .rotateY(-Math.atan2(dz, dx))
    .translate((x0 + x1) / 2, y, (z0 + z1) / 2);
}

function addBalusterPost(parts: THREE.BufferGeometry[], x: number, yBase: number, z: number,
  height: number) {
  parts.push(
    box(0.076, 0.022, 0.076, x, yBase + 0.011, z),
    box(0.056, height, 0.056, x, yBase + 0.022 + height / 2, z),
    box(0.080, 0.018, 0.080, x, yBase + 0.022 + height + 0.009, z),
    new THREE.SphereGeometry(0.030, 8, 6).scale(0.84, 1.20, 0.84)
      .translate(x, yBase + 0.022 + height + 0.046, z),
  );
}

function balustradeRun(o: {
  parts: THREE.BufferGeometry[];
  x0: number; z0: number; x1: number; z1: number;
  yBase: number; height?: number;
  balusterGap?: number; postGap?: number;
  counters?: { posts: number; balusters: number };
}) {
  const height = o.height ?? 0.155;
  const dx = o.x1 - o.x0;
  const dz = o.z1 - o.z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return;
  const postGap = o.postGap ?? 0.52;
  const posts = Math.max(2, Math.round(len / postGap) + 1);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    addBalusterPost(o.parts, o.x0 + dx * t, o.yBase, o.z0 + dz * t, height);
    if (o.counters) o.counters.posts++;
  }
  o.parts.push(railBox(o.x0, o.z0, o.x1, o.z1, o.yBase + height + 0.002, 0.046, 0.060));
  o.parts.push(railBox(o.x0, o.z0, o.x1, o.z1, o.yBase + 0.050, 0.034, 0.050));
  const gap = o.balusterGap ?? 0.075;
  const n = Math.max(1, Math.floor(len / gap));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = o.x0 + dx * t;
    const z = o.z0 + dz * t;
    let nearPost = false;
    for (let p = 0; p < posts; p++) {
      const pt = p / (posts - 1);
      if (Math.abs(t - pt) * len < 0.045) { nearPost = true; break; }
    }
    if (nearPost) continue;
    kBaluster(o.parts, x, o.yBase + 0.06, z, height - 0.10);
    if (o.counters) o.counters.balusters++;
  }
}

function kBaluster(parts: THREE.BufferGeometry[], x: number, yBase: number, z: number,
  height: number) {
  const h = Math.max(0.04, height);
  parts.push(cylinder(0.0125, 0.0105, h * 0.56, x, yBase, z, 8));
  parts.push(new THREE.SphereGeometry(0.0165, 8, 6).scale(1.0, 1.15, 1.0)
    .translate(x, yBase + h * 0.62, z));
  parts.push(cylinder(0.0095, 0.0115, h * 0.34, x, yBase + h * 0.66, z, 8));
}

// ------------------------------------------------------------ landmark build
export function buildCheongWaDae(ctx: ArchitectureBuilderContext) {
  const glazed = (color: number) => pbrMat(ctx, {
    color, roughness: 0.45, metalness: 0.0, surface: 'sandstone',
  });
  const ornamentMat = (color: number) => pbrMat(ctx, {
    color, roughness: 0.40, metalness: 0.0, surface: 'glazedCeramic',
  });
  const tile = glazed(0x143c48);
  const tileWing = glazed(0x123741);
  const tilePorch = glazed(0x173d49);
  const ornament = ornamentMat(0x0c2a34);
  const tileRib = stone(ctx, 0x1a4754, 0.58, 0, 'sandstone');
  const tileRibWing = stone(ctx, 0x18424d, 0.58, 0, 'sandstone');
  const tileRibPorch = stone(ctx, 0x1a4551, 0.58, 0, 'sandstone');
  const trim = stone(ctx, 0xc4c0b5, 0.90, 0, 'plaster');
  const gableWhite = stone(ctx, 0xb2aea3, 0.90, 0, 'plaster');
  const gableBrick = stone(ctx, 0x8f4835, 0.88, 0, 'masonry');
  const gableCream = stone(ctx, 0xbfae90, 0.86, 0, 'plaster');
  const gableCore = stone(ctx, 0x225649, 0.62, 0, 'lacquer');
  const grc = stone(ctx, 0xa7a397, 0.88, 0, 'plaster');
  grc.name = 'cheong-wa-dae-grc';
  const granite = stone(ctx, 0x8d8b81, 0.88, 0, 'sandstone');
  const pale = stone(ctx, 0x9e9a8f, 0.88, 0, 'sandstone');
  const paleLight = stone(ctx, 0xa8a498, 0.88, 0, 'sandstone');
  const darkGranite = stone(ctx, 0x7c7a71, 0.93, 0, 'sandstone');
  const pavingStone = stone(ctx, 0x989286, 0.95, 0, 'sandstone');
  const bracket = stone(ctx, 0x99958a, 0.90, 0, 'sandstone');
  const bronze = stone(ctx, 0x493a2e, 0.46, 0.55, 'bronze');
  const glass = ctx.registerNightGlow(stone(ctx, 0x10181a, 0.34, 0.06, 'architecturalGlass'),
    0xffd6a0, 0.55, 0);
  glass.envMapIntensity = 0.38;
  const lacquerGreen = stone(ctx, 0x2f7f69, 0.58, 0, 'lacquer');
  const lacquerBlue = stone(ctx, 0x2f6f9f, 0.58, 0, 'lacquer');
  const lacquerOchre = stone(ctx, 0xc9a55a, 0.60, 0, 'lacquer');
  const lacquerWhite = stone(ctx, 0xece8dd, 0.80, 0, 'plaster');
  const grass = stone(ctx, 0x40542f, 0.98, 0, 'plaster');

  const add = (id: string, mat: THREE.Material, pieces: THREE.BufferGeometry[],
    layer: ArchLayer, lift: Point, role: Parameters<typeof bunch>[5] = 'stone') => {
    const mesh = bunch(ctx, mat, pieces, layer, lift, role);
    if (mesh) mesh.name = 'cheong-wa-dae:' + id;
    return mesh;
  };
  const T = 0.42;
  const f: Point = [0, -0.10, 0];
  const s: Point = [0, 0.35, 0];
  const c: Point = [0, 0.85, 0];
  const h: Point = [0, 1.30, 0];

  // ================================================================ SITE
  const forecourtParts: THREE.BufferGeometry[] = [
    box(12.64, 0.08, 6.55, 0, T - 0.04, 1.275),
    box(0.16, 0.38, 6.55, 6.24, 0.23, 1.275),
    box(0.16, 0.38, 6.55, -6.24, 0.23, 1.275),
    box(12.64, 0.38, 0.16, 0, 0.23, -1.94),
    box(0.20, 0.036, 6.59, 6.25, 0.446, 1.275),
    box(0.20, 0.036, 6.59, -6.25, 0.446, 1.275),
  ];
  // South retaining wall in four runs, leaving the central and two side stairs.
  for (const [x0, x1] of [[-6.32, -5.02], [-4.34, -1.10], [1.10, 4.34], [5.02, 6.32]] as const) {
    const len = x1 - x0;
    const mid = (x0 + x1) / 2;
    forecourtParts.push(
      box(len, 0.38, 0.16, mid, 0.23, 4.55),
      box(len + 0.02, 0.036, 0.21, mid, 0.428, 4.55),
    );
  }
  // Shallow paving joints across the forecourt slab.
  for (let k = 1; k <= 6; k++) {
    forecourtParts.push(box(12.60, 0.006, 0.022, 0, T + 0.002, -1.50 + k * 0.86));
  }
  for (const gx of [-4.6, -3.1, -1.6, 1.6, 3.1, 4.6]) {
    forecourtParts.push(box(0.022, 0.006, 6.30, gx, T + 0.002, 1.275));
  }
  add('c01-forecourt-and-retaining-walls', darkGranite, forecourtParts, 'foundation', f);

  const lawnParts: THREE.BufferGeometry[] = [
    // Continuous lawn apron under and around the terrace, split by the python path.
    box(5.34, 0.05, 2.25, -4.05, 0.025, 6.825),
    box(5.34, 0.05, 2.25, 4.05, 0.025, 6.825),
    box(13.20, 0.04, 1.07, 0, 0.02, 5.165),
    box(0.66, 0.05, 6.45, 6.65, 0.025, 1.275),
    box(0.66, 0.05, 6.45, -6.65, 0.025, 1.275),
    box(13.96, 0.045, 1.92, 0, 0.0225, -0.985),
  ];
  add('c01-lawn-terraces', grass, lawnParts, 'foundation', f);
  add('c01-axial-path-paving', pavingStone, [
    box(2.70, 0.055, 2.25, 0, 0.0275, 6.825),
    box(0.075, 0.075, 2.25, 1.385, 0.0375, 6.825),
    box(0.075, 0.075, 2.25, -1.385, 0.0375, 6.825),
  ], 'foundation', f);

  const stairParts: THREE.BufferGeometry[] = [];
  const jointParts: THREE.BufferGeometry[] = [];
  // Central approach: 8 risers with a mid landing, climbed from the south lawn.
  const stairRise = 0.04625;
  for (let i = 0; i < 4; i++) {
    const top = T - stairRise * (i + 1);
    stairParts.push(box(2.16, top - 0.02, 0.118, 0, (top + 0.02) / 2, 4.70 + 0.115 * i));
    jointParts.push(box(2.04, 0.010, 0.012, 0, top - 0.010, 4.70 + 0.115 * i - 0.060));
  }
  stairParts.push(box(2.16, 0.235 - 0.02, 0.22, 0, 0.1275, 5.21));
  jointParts.push(box(2.04, 0.010, 0.012, 0, 0.118, 5.102));
  for (let i = 0; i < 3; i++) {
    const top = T - stairRise * (5 + i);
    stairParts.push(box(2.16, top - 0.02, 0.118, 0, (top + 0.02) / 2, 5.3775 + 0.115 * i));
    jointParts.push(box(2.04, 0.010, 0.012, 0, top - 0.010, 5.3775 + 0.115 * i - 0.060));
  }
  // Sloping cheek stringers.
  for (const sx of [-1, 1]) {
    stairParts.push(bar([sx * 1.16, T - 0.045, 4.62], [sx * 1.16, 0.03, 5.72], 0.12, 0.105));
    stairParts.push(box(0.16, 0.20, 0.22, sx * 1.16, T - 0.14, 4.70));
    stairParts.push(box(0.16, 0.12, 0.18, sx * 1.16, 0.075, 5.72));
  }
  const centralStairCount = stairParts.length;
  // Side stairs at the ends of the retaining wall.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const top = T - 0.053 * (i + 1);
      stairParts.push(box(0.60, top - 0.02, 0.118, sx * 4.68, (top + 0.02) / 2, 4.70 + 0.115 * i));
      jointParts.push(box(0.52, 0.010, 0.012, sx * 4.68, top - 0.010, 4.70 + 0.115 * i - 0.060));
    }
    for (const dx of [-0.34, 0.34]) {
      stairParts.push(box(0.075, 0.24, 0.80, sx * 4.68 + dx, 0.30, 5.02));
    }
  }
  // The stair stringers drop a hair below zero; lift the whole stair group so minY = 0.
  for (const g of stairParts) g.translate(0, 0.021, 0);
  for (const g of jointParts) g.translate(0, 0.021, 0);
  add('c01-stair-riser-joints', darkGranite, jointParts, 'foundation', f);
  const centralStairMesh = add('c01-central-approach-stairs', pale,
    stairParts.slice(0, centralStairCount), 'foundation', f);
  if (centralStairMesh) {
    centralStairMesh.userData.riserCount = 8;
    centralStairMesh.userData.midLandingTop = 0.256;
    centralStairMesh.userData.stairWidth = 2.16;
    centralStairMesh.userData.stepCount = 8;
  }
  add('c01-side-stairs', pale, stairParts.slice(centralStairCount), 'foundation', f);

  const balustradeParts: THREE.BufferGeometry[] = [];
  const railCounters = { posts: 0, balusters: 0 };
  for (const [x0, x1] of [[-6.14, -5.08], [-4.28, -1.14], [1.14, 4.28], [5.08, 6.14]] as const) {
    balustradeRun({ parts: balustradeParts, x0, z0: 4.55, x1, z1: 4.55, yBase: 0.446,
      height: 0.155, counters: railCounters });
  }
  // Sloping balustrades on the central stairs.
  for (const sx of [-1, 1]) {
    balustradeParts.push(
      bar([sx * 1.16, 0.446 + 0.168, 4.64], [sx * 1.16, 0.05 + 0.168, 5.72], 0.055, 0.050),
      bar([sx * 1.16, 0.446 + 0.052, 4.64], [sx * 1.16, 0.05 + 0.052, 5.72], 0.040, 0.045),
    );
    for (const tt of [0, 0.5, 1]) {
      addBalusterPost(balustradeParts, sx * 1.16, 0.446 + (0.05 - 0.446) * tt,
        4.64 + 1.04 * tt, 0.13);
      railCounters.posts++;
    }
    for (const tt of [0.14, 0.28, 0.42, 0.64, 0.78, 0.9]) {
      kBaluster(balustradeParts, sx * 1.16, 0.446 + (0.05 - 0.446) * tt + 0.060,
        4.64 + 1.04 * tt, 0.105);
      railCounters.balusters++;
    }
  }
  const balustradeMesh = add('c01-terrace-and-stair-balustrade', paleLight, balustradeParts,
    'foundation', f);
  if (balustradeMesh) {
    balustradeMesh.userData.balusterPostCount = railCounters.posts;
    balustradeMesh.userData.balusterCount = railCounters.balusters;
    balustradeMesh.userData.stairRuns = 2;
    balustradeMesh.userData.terraceRuns = 4;
  }

  // Seated guardian lions on the porch's top landing, flanking the centre door.
  const lionParts: THREE.BufferGeometry[] = [];
  const guardianCenters: number[][] = [];
  for (const sx of [-1, 1]) {
    const gx = sx * 0.31;
    const gy = 0.68;
    const gz = 2.98;
    guardianCenters.push([gx, gz]);
    lionParts.push(
      // rectangular stone plinth
      box(0.17, 0.030, 0.270, gx, gy + 0.015, gz + 0.005),
      // seated hindquarters behind an upright chest
      new THREE.SphereGeometry(0.070, 18, 14).scale(0.78, 0.92, 1.12).translate(gx, gy + 0.088, gz - 0.050),
      new THREE.SphereGeometry(0.060, 18, 14).scale(0.80, 1.06, 0.86).translate(gx, gy + 0.118, gz + 0.018),
      // straight front legs with paws
      box(0.026, 0.090, 0.036, gx - 0.027, gy + 0.078, gz + 0.052),
      box(0.026, 0.090, 0.036, gx + 0.027, gy + 0.078, gz + 0.052),
      box(0.032, 0.024, 0.060, gx - 0.027, gy + 0.044, gz + 0.066),
      box(0.032, 0.024, 0.060, gx + 0.027, gy + 0.044, gz + 0.066),
      // folded hind paws beside the haunches
      new THREE.SphereGeometry(0.030, 14, 10).scale(0.92, 0.62, 1.35).translate(gx - 0.044, gy + 0.048, gz - 0.030),
      new THREE.SphereGeometry(0.030, 14, 10).scale(0.92, 0.62, 1.35).translate(gx + 0.044, gy + 0.048, gz - 0.030),
      // mane collar and head
      new THREE.SphereGeometry(0.052, 18, 14).scale(1.02, 0.82, 0.98).translate(gx, gy + 0.162, gz + 0.030),
      new THREE.SphereGeometry(0.040, 18, 14).scale(1.02, 0.98, 1.08).translate(gx, gy + 0.204, gz + 0.036),
      // muzzle, jaw and nose
      box(0.046, 0.030, 0.038, gx, gy + 0.184, gz + 0.080),
      box(0.034, 0.014, 0.030, gx, gy + 0.164, gz + 0.078),
      new THREE.SphereGeometry(0.013, 12, 8).scale(1.15, 0.85, 0.90).translate(gx, gy + 0.198, gz + 0.100),
      // ears and brow ridges
      new THREE.SphereGeometry(0.015, 12, 8).scale(0.90, 1.05, 0.80).translate(gx - 0.034, gy + 0.238, gz + 0.016),
      new THREE.SphereGeometry(0.015, 12, 8).scale(0.90, 1.05, 0.80).translate(gx + 0.034, gy + 0.238, gz + 0.016),
      box(0.020, 0.010, 0.020, gx - 0.017, gy + 0.216, gz + 0.070),
      box(0.020, 0.010, 0.020, gx + 0.017, gy + 0.216, gz + 0.070),
      // mane curls down the cheeks and nape
      new THREE.SphereGeometry(0.018, 10, 8).translate(gx - 0.046, gy + 0.170, gz + 0.016),
      new THREE.SphereGeometry(0.018, 10, 8).translate(gx + 0.046, gy + 0.170, gz + 0.016),
      new THREE.SphereGeometry(0.018, 10, 8).translate(gx, gy + 0.160, gz - 0.022),
      // curled tail rising over the back
      bar([gx + sx * 0.014, gy + 0.060, gz - 0.118], [gx + sx * 0.052, gy + 0.130, gz - 0.098], 0.017, 0.017),
      new THREE.SphereGeometry(0.019, 10, 8).translate(gx + sx * 0.056, gy + 0.136, gz - 0.096),
    );
  }
  const lionMesh = add('c01-stair-guardian-lions', paleLight, lionParts, 'foundation', f);
  if (lionMesh) {
    lionMesh.userData.guardianCount = 2;
    lionMesh.userData.guardianCenters = guardianCenters;
    lionMesh.userData.lionPartCount = lionParts.length;
    lionMesh.userData.atLandingTop = 0.68;
  }

  // Carved lotus pillars flanking the porch steps.
  const pillarParts: THREE.BufferGeometry[] = [];
  const pillarCenters: number[][] = [];
  for (const sx of [-1, 1]) {
    const px = sx * 1.78;
    const pz = 3.33;
    const y0 = T;
    pillarCenters.push([px, pz]);
    pillarParts.push(
      box(0.20, 0.045, 0.20, px, y0 + 0.0225, pz),
      box(0.16, 0.040, 0.16, px, y0 + 0.065, pz),
      cylinder(0.058, 0.070, 0.022, px, y0 + 0.096, pz, 24),
      cylinder(0.038, 0.033, 0.150, px, y0 + 0.118, pz, 32),
      cylinder(0.055, 0.042, 0.024, px, y0 + 0.268, pz, 24),
      cylinder(0.034, 0.026, 0.026, px, y0 + 0.292, pz, 20),
      new THREE.SphereGeometry(0.032, 16, 12).scale(0.82, 1.25, 0.82).translate(px, y0 + 0.348, pz),
      cylinder(0.011, 0.002, 0.040, px, y0 + 0.386, pz, 12),
    );
    for (let petal = 0; petal < 6; petal++) {
      const a = (petal / 6) * Math.PI * 2;
      pillarParts.push(new THREE.SphereGeometry(0.017, 10, 8).scale(0.80, 1.20, 0.55)
        .translate(px + Math.cos(a) * 0.036, y0 + 0.282, pz + Math.sin(a) * 0.036));
    }
  }
  const pillarMesh = add('c01-stair-flanking-lotus-pillars', paleLight, pillarParts, 'foundation', f);
  if (pillarMesh) {
    pillarMesh.userData.pillarCount = 2;
    pillarMesh.userData.pillarCenters = pillarCenters;
    pillarMesh.userData.flankingPorchSteps = true;
  }

  // Drum stones at the foot of the porch stairs.
  const drumParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    drumParts.push(
      cylinder(0.115, 0.115, 0.16, 0, 0, 0, 20).rotateZ(Math.PI / 2).translate(sx * 1.60, 0.46, 3.22),
      cylinder(0.080, 0.080, 0.02, 0, 0, 0, 16).rotateZ(Math.PI / 2).translate(sx * 1.62, 0.46, 3.22),
      box(0.20, 0.060, 0.34, sx * 1.60, 0.45, 3.22),
    );
  }
  add('c01-porch-stair-drum-stones', paleLight, drumParts, 'foundation', f);

  // ============================================================== MAIN HALL
  const mainW = 4.84;
  const mainD = 2.94;
  const mainZFront = 1.42;
  const mainZBack = -1.52;
  const mainZCenter = -0.05;
  const wallSlabs: THREE.BufferGeometry[] = [];
  const wallPanes: THREE.BufferGeometry[] = [];
  const wallBronze: THREE.BufferGeometry[] = [];
  const wallLattice: THREE.BufferGeometry[] = [];
  const wallPiers: THREE.BufferGeometry[] = [];
  const wallBands: THREE.BufferGeometry[] = [];
  const lowerLattice: THREE.BufferGeometry[] = [];
  const placeWall = (w: WindowWallOut, yaw: number, tx: number, tz: number) => {
    for (const g of w.slabs) wallSlabs.push(g.rotateY(yaw).translate(tx, 0, tz));
    for (const g of w.panes) wallPanes.push(g.rotateY(yaw).translate(tx, 0, tz));
    for (const g of w.bronze) wallBronze.push(g.rotateY(yaw).translate(tx, 0, tz));
    for (const g of w.lattice) lowerLattice.push(g.rotateY(yaw).translate(tx, 0, tz));
    for (const g of w.piers) wallPiers.push(g.rotateY(yaw).translate(tx, 0, tz));
    for (const g of w.bands) wallBands.push(g.rotateY(yaw).translate(tx, 0, tz));
  };
  const upperBase = {
    y0: 0.87, y1: 1.24,
    tall: [0.90, 1.12] as OpenRange,
    transom: [1.15, 1.20] as OpenRange,
    bands: [[0.87, 0.90], [1.12, 1.145], [1.20, 1.24]] as OpenRange[],
    winRatio: 0.72, leaves: [2, 3] as [number, number], latticeSpacing: 0.048, pierWidth: 0.075,
  };
  placeWall(windowWall({ ...upperBase, width: mainW, bays: 10 }), 0, 0, mainZFront);
  placeWall(windowWall({ ...upperBase, width: mainW, bays: 8 }), Math.PI, 0, mainZBack);
  placeWall(windowWall({ ...upperBase, width: mainD, bays: 4 }), Math.PI / 2, 2.42, mainZCenter);
  placeWall(windowWall({ ...upperBase, width: mainD, bays: 4 }), -Math.PI / 2, -2.42, mainZCenter);
  const upperLatticeCount = lowerLattice.length;
  wallLattice.push(...lowerLattice.splice(0));

  const lowerBase = {
    y0: 0.46, y1: 0.82,
    tall: [0.545, 0.775] as OpenRange,
    winRatio: 0.70, leaves: [2, 2] as [number, number], latticeSpacing: 0,
    bands: [[0.46, 0.52], [0.775, 0.82]] as OpenRange[],
  };
  placeWall(windowWall({ ...lowerBase, width: mainW, bays: 10 }), 0, 0, 1.31);
  placeWall(windowWall({ ...lowerBase, width: mainW, bays: 8 }), Math.PI, 0, mainZBack);
  placeWall(windowWall({ ...lowerBase, width: mainD, bays: 4 }), Math.PI / 2, 2.27, mainZCenter);
  placeWall(windowWall({ ...lowerBase, width: mainD, bays: 4 }), -Math.PI / 2, -2.27, mainZCenter);

  // Upper core + plinth.
  wallSlabs.push(
    box(4.70, 0.370, 2.80, 0, 1.055, mainZCenter),
    box(5.12, 0.060, 3.22, 0, 0.45, mainZCenter),
  );
  // Front lower loggia piers + side loggia piers.
  const lowerPiers: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= 10; i++) {
    const x = (i / 10 - 0.5) * mainW;
    lowerPiers.push(
      box(0.095, 0.360, 0.160, x, 0.64, 1.59),
      box(0.130, 0.030, 0.185, x, 0.475, 1.59),
      box(0.125, 0.028, 0.185, x, 0.806, 1.59),
    );
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i <= 4; i++) {
      const z = mainZBack + (i / 4) * mainD;
      lowerPiers.push(
        box(0.150, 0.360, 0.125, sx * 2.585, 0.64, z),
        box(0.175, 0.030, 0.150, sx * 2.585, 0.475, z),
        box(0.170, 0.028, 0.148, sx * 2.585, 0.806, z),
      );
    }
    lowerPiers.push(box(0.165, 0.038, 2.98, sx * 2.575, 0.800, mainZCenter));
    lowerPiers.push(box(0.190, 0.360, 0.190, sx * 2.39, 0.64, mainZFront));
    lowerPiers.push(box(0.190, 0.360, 0.190, sx * 2.39, 0.64, mainZBack));
  }

  // Entry portal recessed behind the porch columns.
  const entryHoles: Plan[][] = [
    [[-0.31, 0.68], [0.31, 0.68], [0.31, 1.06], [-0.31, 1.06]],
    [[-0.97, 0.68], [-0.43, 0.68], [-0.43, 1.06], [-0.97, 1.06]],
    [[0.43, 0.68], [0.97, 0.68], [0.97, 1.06], [0.43, 1.06]],
  ];
  wallSlabs.push(slabWithHoles(
    [[-1.28, 0.46], [1.28, 0.46], [1.28, 1.14], [-1.28, 1.14]], entryHoles, 0.10).translate(0, 0, 1.42));
  const entryPanes: THREE.BufferGeometry[] = [];
  const entryBronze: THREE.BufferGeometry[] = [];
  const entryLattice: THREE.BufferGeometry[] = [];
  for (const [cx, w, leaves, mat] of [[-0.70, 0.54, 2, false], [0, 0.62, 2, true], [0.70, 0.54, 2, false]] as const) {
    entryPanes.push(box(w - 0.012, 0.372, 0.012, cx, 0.87, 1.362));
    entryBronze.push(
      box(w + 0.012, 0.012, 0.024, cx, 0.68, 1.385),
      box(w + 0.012, 0.012, 0.024, cx, 1.06, 1.385),
      box(0.012, 0.38, 0.024, cx - w / 2, 0.87, 1.385),
      box(0.012, 0.38, 0.024, cx + w / 2, 0.87, 1.385),
    );
    for (let k = 1; k < leaves; k++) {
      entryBronze.push(box(0.010, 0.38, 0.026, cx - w / 2 + (k / leaves) * w, 0.87, 1.381));
    }
    if (mat) {
      entryLattice.push(...diagonalLattice(cx, 0.695, 1.045, w - 0.02, 1.366, 0.040, 0.0052, 0.006));
    }
  }

  // Upper balcony slab with carved cartouches and stone balustrade.
  const balconyParts: THREE.BufferGeometry[] = [
    box(5.00, 0.055, 0.37, 0, 0.8475, 1.535),
    box(0.33, 0.055, 2.08, 2.555, 0.8475, 0.50),
    box(0.33, 0.055, 2.08, -2.555, 0.8475, 0.50),
  ];
  for (const cx of [-2.05, -1.35, -0.65, 0.65, 1.35, 2.05]) {
    balconyParts.push(box(0.17, 0.060, 0.022, cx, 0.846, 1.722));
  }
  const balconyRailParts: THREE.BufferGeometry[] = [];
  const balconyCounters = { posts: 0, balusters: 0 };
  for (const [x0, x1] of [[-2.40, -1.18], [1.18, 2.40]] as const) {
    balustradeRun({ parts: balconyRailParts, x0, z0: 1.70, x1, z1: 1.70, yBase: 0.875,
      height: 0.150, counters: balconyCounters });
  }
  for (const sx of [-1, 1]) {
    balustradeRun({ parts: balconyRailParts, x0: sx * 2.64, z0: 1.70, x1: sx * 2.64, z1: -0.40,
      yBase: 0.875, height: 0.150, counters: balconyCounters });
  }

  add('c02-main-hall-walls-and-plinth', granite, wallSlabs, 'structure', s);
  add('c05-main-granite-piers-and-sill-courses', pale, wallPiers, 'structure', s);
  add('c05-main-string-courses', pale, wallBands, 'structure', s);
  add('c02-lower-loggia-piers', pale, lowerPiers, 'structure', s);
  add('c02-upper-balcony-slab', paleLight, balconyParts, 'structure', s);
  const balconyRailMesh = add('c02-upper-balcony-balustrade', paleLight, balconyRailParts, 'structure', s);
  if (balconyRailMesh) {
    balconyRailMesh.userData.balusterPostCount = balconyCounters.posts;
    balconyRailMesh.userData.balusterCount = balconyCounters.balusters;
  }
  const mainPanesMesh = add('c09-main-window-panes', glass,
    [...wallPanes, ...entryPanes], 'facade', c, 'glazing');
  if (mainPanesMesh) {
    mainPanesMesh.userData.frontBayCount = 10;
    mainPanesMesh.userData.rearBayCount = 8;
    mainPanesMesh.userData.storeys = 2;
  }
  add('c09-main-window-bronze-frames', bronze, [...wallBronze, ...entryBronze], 'facade', c);
  const latticeMesh = add('c09-main-window-diamond-lattices', bronze,
    [...wallLattice, ...entryLattice], 'facade', c);
  if (latticeMesh) {
    latticeMesh.userData.latticeBarCount = wallLattice.length + entryLattice.length;
    latticeMesh.userData.upperLatticeBarCount = upperLatticeCount;
    latticeMesh.userData.latticeFamily = 'diamond';
    latticeMesh.userData.coversUpperStorey = true;
    latticeMesh.userData.coversLowerStorey = false;
  }

  // Main eave brackets (pale granite, four runs).
  const mainBr: BracketOut = { bearing: [], heads: [], caps: [], accents: [], beams: [] };
  buildEaveBrackets([
    { yaw: 0, span: 4.42, count: 38, out: 0.10, cx: 0, cz: mainZFront },
    { yaw: Math.PI, span: 4.42, count: 38, out: 0.10, cx: 0, cz: mainZBack },
    { yaw: Math.PI / 2, span: 2.52, count: 22, out: 0.10, cx: 2.42, cz: mainZCenter },
    { yaw: -Math.PI / 2, span: 2.52, count: 22, out: 0.10, cx: -2.42, cz: mainZCenter },
  ], 1.24, 0.18, mainBr);
  add('c08-main-eave-bearing-blocks', pale, mainBr.bearing, 'facade', h);
  add('c08-main-eave-layered-brackets-and-rafter-heads', bracket, mainBr.heads, 'facade', h);
  add('c08-main-eave-bracket-caps', grc, mainBr.caps, 'facade', h);
  add('c08-main-eave-carved-highlights', pale, mainBr.accents, 'facade', h);
  add('c08-main-eave-beam', pale, mainBr.beams, 'facade', h);

  buildPaljakRoof(ctx, {
    id: 'c03-main-roof', cx: 0, cz: mainZCenter, yBase: 1.48,
    w: 5.42, d: 3.95, ridgeW: 3.12, rise: 0.72, cornerLift: 0.185, ridgeCurve: 0.06,
    hipTopV: 0.45, layer: 'crown', explode: [0, 1.45, 0],
    tile, ribMat: tileRib, trim, gable: gableWhite, gableDetail: gableCream, medallionCore: gableCore,
    ornament, soffit: grc, rafter: bracket, rafterEnd: grc,
    brickGable: false, medallion: false, beasts: 6,
    ridgeBody: { h: 0.085, w: 0.095 }, fascia: { h: 0.050, d: 0.042 },
  });

  // ================================================================== PORCH
  const porchLift: Point = [0, 0.55, 0.45];
  const porchParts: THREE.BufferGeometry[] = [
    box(2.66, 0.22, 1.46, 0, 0.53, 2.25),
    box(2.80, 0.04, 1.50, 0, 0.66, 2.25),
  ];
  const porchRise = 0.043333;
  const porchJoints: THREE.BufferGeometry[] = [];
  const porchJointsIndex = 0;
  for (let i = 0; i < 5; i++) {
    const top = 0.68 - porchRise * (i + 1);
    porchParts.push(box(2.84, top - 0.418, 0.116, 0, (top + 0.418) / 2, 2.995 + 0.112 * i));
    porchJoints.push(box(2.72, 0.010, 0.012, 0, top - 0.010, 2.995 + 0.112 * i - 0.060));
  }
  const porchPartsWithoutJoints = porchParts.length;
  void porchJointsIndex;
  for (const sx of [-1, 1]) {
    porchParts.push(
      box(0.12, 0.25, 0.62, sx * 1.48, 0.555, 3.25),
      box(0.18, 0.36, 0.18, sx * 1.48, 0.56, 2.97),
    );
  }
  add('c04-porch-step-joints', darkGranite, porchJoints, 'structure', porchLift);
  void porchPartsWithoutJoints;
  const porchFloorMesh = add('c04-porch-platform-and-steps', pale, porchParts, 'structure', porchLift);
  if (porchFloorMesh) {
    porchFloorMesh.userData.riserCount = 6;
    porchFloorMesh.userData.treadCount = 5;
    porchFloorMesh.userData.landingTop = 0.68;
  }

  const porchColumns: THREE.BufferGeometry[] = [];
  const columnCentersX = [-1.12, -0.78, -0.45, 0.45, 0.78, 1.12];
  for (const x of columnCentersX) {
    porchColumns.push(
      box(0.108, 0.026, 0.108, x, 0.693, 2.50),
      cylinder(0.060, 0.060, 0.020, x, 0.706, 2.50, 40),
      cylinder(0.046, 0.039, 0.170, x, 0.726, 2.50, 56),
      cylinder(0.054, 0.041, 0.020, x, 0.896, 2.50, 40),
      box(0.108, 0.030, 0.108, x, 0.931, 2.50),
    );
  }
  const porchColumnMesh = add('c04-six-round-porch-columns', paleLight, porchColumns, 'structure', porchLift);
  if (porchColumnMesh) {
    porchColumnMesh.userData.columnCount = 6;
    porchColumnMesh.userData.bayCount = 5;
    porchColumnMesh.userData.shaftSegments = 56;
    porchColumnMesh.userData.columnCentersX = columnCentersX;
  }

  // Painted beams, frieze and signboard.
  const paintedBeams: THREE.BufferGeometry[] = [
    box(2.64, 0.045, 0.100, 0, 0.9725, 2.50),
    box(0.100, 0.045, 1.06, 1.12, 0.9725, 2.02),
    box(0.100, 0.045, 1.06, -1.12, 0.9725, 2.02),
    box(2.64, 0.045, 0.100, 0, 0.9725, 1.56),
  ];
  const paintedBeamCaps: THREE.BufferGeometry[] = [
    box(2.66, 0.014, 0.116, 0, 1.0035, 2.50),
    box(0.116, 0.014, 1.06, 1.12, 1.0035, 2.02),
    box(0.116, 0.014, 1.06, -1.12, 1.0035, 2.02),
  ];
  const friezeFields: THREE.BufferGeometry[] = [];
  const friezeFrames: THREE.BufferGeometry[] = [];
  const friezeAccents: THREE.BufferGeometry[] = [];
  for (const [cx, w] of [[-0.95, 0.24], [-0.615, 0.20], [0.615, 0.20], [0.95, 0.24]] as const) {
    friezeFields.push(box(w, 0.038, 0.016, cx, 0.9725, 2.558));
    friezeFrames.push(
      box(w + 0.014, 0.006, 0.020, cx, 0.9725 + 0.023, 2.560),
      box(w + 0.014, 0.006, 0.020, cx, 0.9725 - 0.023, 2.560),
      box(0.007, 0.052, 0.020, cx - w / 2 - 0.004, 0.9725, 2.560),
      box(0.007, 0.052, 0.020, cx + w / 2 + 0.004, 0.9725, 2.560),
    );
    for (const dx of [-w * 0.24, 0, w * 0.24]) {
      friezeAccents.push(box(0.026, 0.026, 0.014, 0, 0, 0).rotateZ(Math.PI / 4)
        .translate(cx + dx, 0.9725, 2.568));
    }
  }
  const signFrame: THREE.BufferGeometry[] = [
    box(0.66, 0.058, 0.022, 0, 0.9725, 2.562),
  ];
  const signField: THREE.BufferGeometry[] = [
    box(0.59, 0.044, 0.026, 0, 0.9725, 2.566),
  ];
  const signGlyphs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const gx = -0.208 + k * 0.104;
    signGlyphs.push(
      box(0.050, 0.010, 0.012, gx, 0.9845, 2.580),
      box(0.034, 0.009, 0.012, gx + 0.004, 0.9695, 2.580),
      box(0.010, 0.025, 0.012, gx + (k % 2 ? 0.014 : -0.012), 0.9785, 2.580),
    );
  }
  add('c08-porch-painted-beams', lacquerGreen, paintedBeams, 'facade', porchLift);
  add('c08-porch-beam-caps', lacquerWhite, paintedBeamCaps, 'facade', porchLift);
  add('c08-porch-frieze-painted-panels', lacquerWhite, friezeFields, 'facade', porchLift);
  add('c08-porch-frieze-borders', lacquerGreen, friezeFrames, 'facade', porchLift);
  add('c08-porch-frieze-lozenges', lacquerBlue, friezeAccents, 'facade', porchLift, 'accent');
  add('c08-porch-signboard-frame', lacquerGreen, signFrame, 'facade', porchLift);
  add('c08-porch-signboard-plaque', lacquerWhite, signField, 'facade', porchLift);
  add('c08-porch-signboard-glyphs', bronze, signGlyphs, 'facade', porchLift);

  const porchBr: BracketOut = { bearing: [], heads: [], caps: [], accents: [], beams: [] };
  buildEaveBrackets([
    { yaw: 0, span: 2.24, count: 19, out: 0.10, cx: 0, cz: 2.50 },
    { yaw: Math.PI / 2, span: 0.94, count: 9, out: 0.10, cx: 1.12, cz: 2.03 },
    { yaw: -Math.PI / 2, span: 0.94, count: 9, out: 0.10, cx: -1.12, cz: 2.03 },
  ], 1.010, 0.062, porchBr);
  add('c08-porch-eave-bearing-blocks', lacquerGreen, porchBr.bearing, 'facade', porchLift);
  add('c08-porch-eave-layered-brackets-and-rafter-heads', lacquerGreen, porchBr.heads, 'facade', porchLift);
  add('c08-porch-eave-bracket-caps', lacquerWhite, porchBr.caps, 'facade', porchLift);
  add('c08-porch-eave-painted-details', lacquerOchre, porchBr.accents, 'facade', porchLift, 'accent');
  add('c08-porch-eave-beams', lacquerGreen, porchBr.beams, 'facade', porchLift);
  const porchBracketBlue: THREE.BufferGeometry[] = [];
  for (const x of columnCentersX) {
    for (const y of [1.022, 1.044]) {
      porchBracketBlue.push(box(0.030, 0.014, 0.012, x, y, 2.66));
    }
  }
  add('c08-porch-bracket-blue-tips', lacquerBlue, porchBracketBlue, 'facade', porchLift, 'accent');

  buildPaljakRoof(ctx, {
    id: 'c04-porch-roof', cx: 0, cz: 2.20, yBase: 1.115,
    w: 2.82, d: 1.35, ridgeW: 1.98, rise: 0.26, cornerLift: 0.115, ridgeCurve: 0.025,
    hipTopV: 0.50, layer: 'crown', explode: porchLift,
    tile: tilePorch, ribMat: tileRibPorch, trim, gable: gableBrick, gableDetail: gableCream, medallionCore: gableCore,
    ornament, soffit: grc, rafter: lacquerGreen, rafterEnd: grc,
    brickGable: true, medallion: true, beasts: 4,
    ridgeBody: { h: 0.070, w: 0.076 }, fascia: { h: 0.050, d: 0.038 }, finialScale: 0.38,
  });

  // ================================================================== WINGS
  for (const side of [-1, 1] as const) {
    const id = side < 0 ? 'sejong' : 'chungmu';
    const wx = side * 4.82;
    const wz = 0.35;
    const halfW = 1.09;
    const halfD = 1.775;
    const wingLift: Point = [side * 0.65, 0.42, 0];
    const wallOut: WindowWallOut = { slabs: [], panes: [], bronze: [], lattice: [], piers: [], bands: [] };
    const wingBase = {
      y0: 0.46, y1: 1.00,
      tall: [0.62, 0.86] as OpenRange,
      transom: [0.895, 0.945] as OpenRange,
      bands: [[0.46, 0.60], [0.86, 0.895], [0.945, 1.00]] as OpenRange[],
      winRatio: 0.70, leaves: [2, 3] as [number, number], latticeSpacing: 0.050, pierWidth: 0.085,
    };
    const mergeWall = (w: WindowWallOut, yaw: number, tx: number, tz: number) => {
      for (const g of w.slabs) wallOut.slabs.push(g.rotateY(yaw).translate(tx, 0, tz));
      for (const g of w.panes) wallOut.panes.push(g.rotateY(yaw).translate(tx, 0, tz));
      for (const g of w.bronze) wallOut.bronze.push(g.rotateY(yaw).translate(tx, 0, tz));
      for (const g of w.lattice) wallOut.lattice.push(g.rotateY(yaw).translate(tx, 0, tz));
      for (const g of w.piers) wallOut.piers.push(g.rotateY(yaw).translate(tx, 0, tz));
      for (const g of w.bands) wallOut.bands.push(g.rotateY(yaw).translate(tx, 0, tz));
    };
    mergeWall(windowWall({ ...wingBase, width: halfW * 2, bays: 4 }), 0, wx, wz + halfD);
    mergeWall(windowWall({ ...wingBase, width: halfW * 2, bays: 2 }), Math.PI, wx, wz - halfD);
    mergeWall(windowWall({ ...wingBase, width: halfD * 2, bays: 5 }), side * Math.PI / 2,
      wx + side * halfW, wz);
    mergeWall(windowWall({ ...wingBase, width: halfD * 2, bays: 5 }), -side * Math.PI / 2,
      wx - side * halfW, wz);
    wallOut.slabs.push(
      box(2.00, 0.540, 3.37, wx, 0.73, wz),
      box(2.42, 0.060, 3.79, wx, 0.45, wz),
    );
    add('c06-' + id + '-wing-walls-and-plinth', granite, wallOut.slabs, 'structure', wingLift);
    add('c06-' + id + '-wing-piers-and-courses', pale, [...wallOut.piers, ...wallOut.bands],
      'structure', wingLift);
    const wingPaneMesh = add('c06-' + id + '-wing-window-panes', glass, wallOut.panes,
      'facade', wingLift, 'glazing');
    if (wingPaneMesh) {
      wingPaneMesh.userData.wallBays = 4;
      wingPaneMesh.userData.sideBays = 5;
    }
    add('c06-' + id + '-wing-window-bronze-frames', bronze, wallOut.bronze, 'facade', wingLift);
    const wingLatticeMesh = add('c06-' + id + '-wing-window-diamond-lattices', bronze,
      wallOut.lattice, 'facade', wingLift);
    if (wingLatticeMesh) {
      wingLatticeMesh.userData.latticeBarCount = wallOut.lattice.length;
      wingLatticeMesh.userData.latticeFamily = 'diamond';
    }

    const wingBr: BracketOut = { bearing: [], heads: [], caps: [], accents: [], beams: [] };
    buildEaveBrackets([
      { yaw: 0, span: 2.00, count: 17, out: 0.10, cx: wx, cz: wz + halfD },
      { yaw: Math.PI, span: 2.00, count: 17, out: 0.10, cx: wx, cz: wz - halfD },
      { yaw: Math.PI / 2, span: 3.35, count: 28, out: 0.10, cx: wx + halfW, cz: wz },
      { yaw: -Math.PI / 2, span: 3.35, count: 28, out: 0.10, cx: wx - halfW, cz: wz },
    ], 1.00, 0.16, wingBr);
    add('c06-' + id + '-wing-eave-bearing-blocks', pale, wingBr.bearing, 'facade', wingLift);
    add('c06-' + id + '-wing-eave-brackets', bracket, wingBr.heads, 'facade', wingLift);
    add('c06-' + id + '-wing-eave-bracket-caps', grc, wingBr.caps, 'facade', wingLift);
    add('c06-' + id + '-wing-eave-carved-highlights', pale, wingBr.accents,
      'facade', wingLift);
    add('c06-' + id + '-wing-eave-beam', pale, wingBr.beams, 'facade', wingLift);

    buildPaljakRoof(ctx, {
      id: 'c06-' + id + '-wing-roof', cx: wx, cz: wz, yBase: 1.24,
      w: 4.15, d: 2.78, ridgeW: 2.67, rise: 0.74, cornerLift: 0.150, ridgeCurve: 0.050,
      hipTopV: 0.42, yaw: Math.PI / 2, layer: 'crown', explode: wingLift,
      tile: tileWing, ribMat: tileRibWing, trim, gable: gableBrick, gableDetail: gableCream, medallionCore: gableCore,
      ornament, soffit: grc, rafter: bracket, rafterEnd: grc,
      brickGable: true, medallion: true, beasts: 5,
      ridgeBody: { h: 0.075, w: 0.082 }, fascia: { h: 0.048, d: 0.040 },
    });

    // Low connector with its own small tiled roof and recessed glazing.
    const linkX = side * 3.12;
    add('c07-' + id + '-lower-connector', granite, [
      box(1.42, 0.46, 1.72, linkX, 0.69, 0.15),
      box(1.48, 0.045, 1.78, linkX, 0.925, 0.15),
      box(1.50, 0.060, 1.80, linkX, 0.45, 0.15),
    ], 'structure', wingLift);
    const linkPanes: THREE.BufferGeometry[] = [];
    const linkBronze: THREE.BufferGeometry[] = [];
    for (const dx of [-0.42, 0, 0.42]) {
      linkPanes.push(box(0.30, 0.30, 0.016, linkX + dx, 0.70, 1.012));
      linkBronze.push(
        box(0.32, 0.012, 0.024, linkX + dx, 0.545, 1.016),
        box(0.32, 0.012, 0.024, linkX + dx, 0.855, 1.016),
        box(0.012, 0.32, 0.024, linkX + dx - 0.155, 0.70, 1.016),
        box(0.012, 0.32, 0.024, linkX + dx + 0.155, 0.70, 1.016),
      );
    }
    add('c07-' + id + '-connector-glazing', glass, linkPanes, 'facade', wingLift, 'glazing');
    add('c07-' + id + '-connector-frames', bronze, linkBronze, 'facade', wingLift);
    buildPaljakRoof(ctx, {
      id: 'c07-' + id + '-connector-roof', cx: linkX, cz: 0.15, yBase: 0.94,
      w: 1.95, d: 1.55, ridgeW: 1.10, rise: 0.14, cornerLift: 0.028, ridgeCurve: 0.010,
      hasGables: false, yaw: Math.PI / 2, layer: 'crown', explode: wingLift,
      tile: tileWing, ribMat: tileRibWing, trim, gable: gableWhite, gableDetail: gableCream, medallionCore: gableCore,
      ornament, soffit: grc, rafter: bracket, rafterEnd: grc,
      ridgeBody: { h: 0.050, w: 0.056 }, fascia: { h: 0.040, d: 0.032 },
    });
  }

}
