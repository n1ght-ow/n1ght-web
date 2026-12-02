import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from './architectureBuilders';
import { bar, box, bunch, cylinder, relief, shape, stone, type Plan, type Point } from './architecturalGeometry';

/**
 * 38. CHRYSLER BUILDING (克莱斯勒大厦)
 * Official NYC LPC Landmark Designation Report LP-0992 dimensions:
 * - Total architectural height: 318.9 m (1,046 ft), 77 floors
 * - Base footprint: ~61.0 m × 61.0 m (Lexington Ave & 42nd St) with nested Art Deco chevron granite portals
 * - Stepped Art Deco setbacks: 4th, 16th, 24th, 31st (hubcap/fender masonry frieze & winged radiator caps),
 *   61st (8 sculpted Art Deco stainless steel eagles)
 * - Terraced Nirosta stainless steel sunburst crown: 7 concentric overlapping vaulted arches with
 *   radiating seam ribs, chevron crest trim & framed triangular dormer windows
 * - 56.4 m (185 ft) faceted Nirosta stainless steel needle spire.
 * Scale: 318.9 m = 8.40 world units (UNIT = 8.40 / 318.9 ≈ 0.0263405).
 */
const UNIT = 8.40 / 318.9;
const TOTAL_H = 318.9 * UNIT; // 8.400

type Batch = THREE.BufferGeometry[];

export function buildChryslerBuilding(ctx: ArchitectureBuilderContext) {
  const darkGranite = stone(ctx, 0x2a2b2f, 0.38, 0.16, 'masonry');
  const creamBrick = stone(ctx, 0xe4ded2, 0.76, 0.0, 'masonry');
  const darkBrick = stone(ctx, 0x48494d, 0.80, 0.0, 'masonry');
  const stainless = stone(ctx, 0xdce1e8, 0.18, 0.92, 'brushedMetal');
  const stainlessTrim = stone(ctx, 0xc4cbd4, 0.24, 0.86, 'brushedMetal');
  const glass = ctx.registerNightGlow(stone(ctx, 0x293440, 0.15, 0.14, 'architecturalGlass'), 0xffd68c, 1.15, 0.05);
  const crownGlass = ctx.registerNightGlow(stone(ctx, 0x354454, 0.12, 0.18, 'architecturalGlass'), 0xfff0c2, 1.85, 0.08);

  const add = (
    id: string,
    parts: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    lift: Point,
    appearance: Parameters<typeof bunch>[5] = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, parts, layer, lift, appearance);
    if (mesh) mesh.name = `chrysler-building:${id}`;
    return mesh;
  };

  // Helper: recessed window grid with vertical mullions & spandrel plates
  const addWindowFacade = (
    w: number,
    d: number,
    y0: number,
    y1: number,
    colsX: number,
    colsZ: number,
    rows: number,
    glassOut: Batch,
    spandrelOut: Batch,
    mullionOut: Batch,
  ) => {
    const h = y1 - y0;
    const rowH = h / rows;
    const hw = w / 2;
    const hd = d / 2;
    for (let r = 0; r < rows; r++) {
      const wy = y0 + (r + 0.5) * rowH;
      for (let c = 0; c < colsX; c++) {
        const wx = THREE.MathUtils.lerp(-hw + 0.09, hw - 0.09, colsX === 1 ? 0.5 : c / (colsX - 1));
        const ww = Math.min(0.062, ((w - 0.18) / colsX) * 0.62);
        for (const sz of [-1, 1]) {
          glassOut.push(box(ww, rowH * 0.56, 0.016, wx, wy, sz * (hd + 0.002)));
          mullionOut.push(box(0.007, rowH * 0.58, 0.022, wx, wy, sz * (hd + 0.004)));
        }
      }
      for (let c = 0; c < colsZ; c++) {
        const wz = THREE.MathUtils.lerp(-hd + 0.09, hd - 0.09, colsZ === 1 ? 0.5 : c / (colsZ - 1));
        const ww = Math.min(0.062, ((d - 0.18) / colsZ) * 0.62);
        for (const sx of [-1, 1]) {
          glassOut.push(box(0.016, rowH * 0.56, ww, sx * (hw + 0.002), wy, wz));
          mullionOut.push(box(0.022, rowH * 0.58, 0.007, sx * (hw + 0.004), wy, wz));
        }
      }
      if (r % 2 === 0) {
        spandrelOut.push(box(w + 0.012, rowH * 0.16, d + 0.012, 0, wy - rowH * 0.36, 0));
      }
    }
  };

  // 1. STREET BASE (Floors 1–4) in polished black Shastone granite + nested stepped Art Deco chevron portals
  const baseW = 61.0 * UNIT;
  const baseD = 61.0 * UNIT;
  const h4 = 17.0 * UNIT;
  const graniteH = h4 * 0.31;
  const baseStone: Batch = [box(baseW, graniteH, baseD, 0, graniteH / 2, 0)];
  const baseMarble: Batch = [box(baseW, h4 - graniteH, baseD, 0, (graniteH + h4) / 2, 0)];
  const baseMetal: Batch = [
    box(baseW + 0.036, 0.026, baseD + 0.036, 0, h4, 0),
    box(baseW + 0.022, 0.018, baseD + 0.022, 0, h4 * 0.36, 0), // Mezzanine storefront fascia band
  ];
  const baseGlass: Batch = [];

  // Iconic 3-story stepped Art Deco triangular-arched entrances on Lexington Ave (+Z) and 42nd St (+X)
  for (const rotY of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const isMain = rotY === 0 || rotY === Math.PI / 2;
    if (isMain) {
      // Three nested stepped Art Deco stainless steel chevron arch frames
      for (let step = 0; step < 3; step++) {
        const sc = 1.0 - step * 0.14;
        const zOff = baseD / 2 - 0.015 + step * 0.016;
        (step === 0 ? baseStone : baseMetal).push(
          relief(
            [[-0.28 * sc, 0], [0.28 * sc, 0], [0.28 * sc, 0.25 * sc], [0, 0.40 * sc], [-0.28 * sc, 0.25 * sc]],
            0.024,
          )
            .translate(0, 0.01, zOff)
            .rotateY(rotY),
        );
      }
      baseGlass.push(
        relief(
          [[-0.17, 0], [0.17, 0], [0.17, 0.19], [0, 0.30], [-0.17, 0.19]],
          0.022,
        )
          .translate(0, 0.01, baseD / 2 + 0.032)
          .rotateY(rotY),
      );
      // Storefront display windows flanking each entrance
      for (const sx of [-1, 1]) {
        for (let b = 0; b < 2; b++) {
          const bx = sx * (0.44 + b * 0.22);
          baseGlass.push(box(0.15, 0.13, 0.02, bx, 0.08, baseD / 2 + 0.005).rotateY(rotY));
          baseGlass.push(box(0.15, 0.13, 0.02, bx, 0.26, baseD / 2 + 0.005).rotateY(rotY));
          baseMetal.push(box(0.012, 0.34, 0.028, bx, 0.18, baseD / 2 + 0.012).rotateY(rotY));
        }
      }
    }
  }
  add('c01-granite-street-base', baseStone, darkGranite, 'foundation', [0, -0.22, 0], 'dark');
  add('c01-georgian-marble-upper-base', baseMarble, creamBrick, 'foundation', [0, -0.22, 0]);
  add('c01-base-deco-portals', baseMetal, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  add('c01-base-glazing', baseGlass, glass, 'facade', [0, -0.10, 0], 'glazing');

  // 2. LOWER SETBACK MASSING (Floors 5–31) + 31st-Floor Automobile Hubcap Frieze & Winged Radiator Caps
  const h16 = 64.0 * UNIT;
  const h24 = 96.0 * UNIT;
  const h31 = 123.0 * UNIT;
  const h61 = 232.0 * UNIT;
  const h65 = 248.0 * UNIT;

  const brickLower: Batch = [];
  const brickShaft: Batch = [];
  const darkAccents: Batch = [];
  const towerGlass: Batch = [];
  const metalOrnaments: Batch = [];

  const w16 = baseW * 0.94;
  brickLower.push(
    box(w16, h16 - h4, baseD * 0.42, 0, (h4 + h16) / 2, 0),
    box(w16 * 0.44, h16 - h4, w16, 0, (h4 + h16) / 2, 0),
    box(w16 * 0.92, (h16 - h4) * 0.65, w16 * 0.92, 0, h4 + (h16 - h4) * 0.325, 0),
  );
  addWindowFacade(w16 * 0.92, w16 * 0.92, h4 + 0.04, h4 + (h16 - h4) * 0.65, 10, 10, 8, towerGlass, darkAccents, metalOrnaments);

  const w24 = 44.5 * UNIT;
  brickLower.push(
    box(w24, h24 - h16, w24, 0, (h16 + h24) / 2, 0),
    box(w24 + 0.04, 0.045, w24 + 0.04, 0, h24, 0), // 24th-floor stepped parapet coping
  );
  addWindowFacade(w24, w24, h16 + 0.03, h24 - 0.03, 9, 9, 7, towerGlass, darkAccents, metalOrnaments);

  // Floors 25-31 + Iconic Automobile Hubcap & Mudguard Brick Frieze + 31st-Floor Winged Radiator Caps!
  const w31 = 36.5 * UNIT;
  brickLower.push(box(w31, h31 - h24, w31, 0, (h24 + h31) / 2, 0));
  addWindowFacade(w31, w31, h24 + 0.03, h31 - 0.14, 7, 7, 5, towerGlass, darkAccents, metalOrnaments);

  // Iconic 31st-floor automobile frieze (dark grey brick horizontal mudguard strip + sculpted cream hubcap wheels)
  darkAccents.push(box(w31 + 0.022, 0.11, w31 + 0.022, 0, h31 - 0.085, 0));
  for (let face = 0; face < 4; face++) {
    const rotY = (face * Math.PI) / 2;
    for (let wheel = -2; wheel <= 2; wheel++) {
      const wx = wheel * 0.18;
      // Circular Art Deco steel-rimmed wheel & fender arch
      metalOrnaments.push(
        cylinder(0.042, 0.042, 0.026, 0, 0, 0, 14)
          .rotateX(Math.PI / 2)
          .translate(wx, h31 - 0.085, w31 / 2 + 0.015)
          .rotateY(rotY),
      );
      brickLower.push(
        cylinder(0.024, 0.024, 0.032, 0, 0, 0, 12)
          .rotateX(Math.PI / 2)
          .translate(wx, h31 - 0.085, w31 / 2 + 0.017)
          .rotateY(rotY),
      );
    }
  }

  // Sculpted 31st-floor corner winged Chrysler radiator cap gargoyles (central cap + sweeping twin aerodynamic wings)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (w31 / 2 + 0.03);
      const cz = sz * (w31 / 2 + 0.03);
      const diagA = Math.atan2(sz, sx);
      metalOrnaments.push(
        new THREE.BoxGeometry(0.11, 0.062, 0.11).rotateY(Math.PI / 4).translate(cx, h31 + 0.02, cz),
        // Swept Mercury helmet cap & twin flared wings
        bar([cx, h31 + 0.02, cz], [cx + sx * 0.14, h31 + 0.085, cz + sz * 0.14], 0.036, 0.030),
        bar([cx, h31 + 0.03, cz], [cx + Math.cos(diagA + 0.55) * 0.15, h31 + 0.095, cz + Math.sin(diagA + 0.55) * 0.15], 0.022, 0.016),
        bar([cx, h31 + 0.03, cz], [cx + Math.cos(diagA - 0.55) * 0.15, h31 + 0.095, cz + Math.sin(diagA - 0.55) * 0.15], 0.022, 0.016),
      );
    }
  }

  // 3. MAIN TOWER SHAFT (Floors 32–61) + 61st-Floor Sculpted Stainless Steel Eagles (8 Gargoyles)
  const wShaft = 31.8 * UNIT;
  brickShaft.push(box(wShaft, h61 - h31, wShaft, 0, (h31 + h61) / 2, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      brickShaft.push(box(0.155, h61 - h31, 0.155, sx * (wShaft / 2 - 0.06), (h31 + h61) / 2, sz * (wShaft / 2 - 0.06)));
    }
  }
  for (let i = -1; i <= 1; i++) {
    const offset = i * 0.19;
    darkAccents.push(
      box(0.115, h61 - h31 - 0.08, 0.024, offset, (h31 + h61) / 2, wShaft / 2 + 0.004),
      box(0.115, h61 - h31 - 0.08, 0.024, offset, (h31 + h61) / 2, -wShaft / 2 - 0.004),
      box(0.024, h61 - h31 - 0.08, 0.115, wShaft / 2 + 0.004, (h31 + h61) / 2, offset),
      box(0.024, h61 - h31 - 0.08, 0.115, -wShaft / 2 - 0.004, (h31 + h61) / 2, offset),
    );
  }
  addWindowFacade(wShaft, wShaft, h31 + 0.06, h61 - 0.06, 6, 6, 22, towerGlass, darkAccents, metalOrnaments);

  // Floors 61-65 transitional Art Deco neck beneath crown
  const wNeck = 28.4 * UNIT;
  brickShaft.push(
    box(wNeck, h65 - h61, wNeck, 0, (h61 + h65) / 2, 0),
    box(wShaft + 0.04, 0.045, wShaft + 0.04, 0, h61, 0), // 61st-floor setback cornice ledge
  );
  addWindowFacade(wNeck, wNeck, h61 + 0.04, h65 - 0.04, 5, 5, 3, towerGlass, darkAccents, metalOrnaments);

  // 8 Sculpted 61st-Floor Art Deco Stainless Steel Eagles (cantilevered hood, brow crest, swept cheek wings, hooked beak)
  const eagles: Batch = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 4 + Math.floor(i / 2) * Math.PI / 2 + (i % 2 ? 1 : -1) * 0.15;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const r0 = (wShaft / 2) / Math.max(Math.abs(dx), Math.abs(dz));
    const px = -dz; // perpendicular right vector for sculpted cheek feathers
    const pz = dx;
    const pBase: Point = [dx * (r0 - 0.02), h61 + 0.02, dz * (r0 - 0.02)];
    const pNeck: Point = [dx * (r0 + 0.11), h61 + 0.068, dz * (r0 + 0.11)];
    const eagleProfile = shape([
      [-0.028, 0.012], [0.079, 0.029], [0.129, 0.018], [0.175, 0.029], [0.208, 0.027],
      [0.218, 0.047], [0.190, 0.079], [0.158, 0.097], [0.108, 0.101], [-0.020, 0.057],
    ]);
    eagles.push(
      new THREE.ExtrudeGeometry(eagleProfile, {
        depth: 0.044, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1,
      }).translate(0, 0, -0.022).rotateY(-a).translate(dx * r0, h61, dz * r0),
      // Swept Art Deco streamlined cheek wing fins flanking each eagle head
      bar([pBase[0] + px * 0.026, h61 + 0.045, pBase[2] + pz * 0.026], [pNeck[0] + px * 0.034, h61 + 0.088, pNeck[2] + pz * 0.034], 0.016, 0.018),
      bar([pBase[0] - px * 0.026, h61 + 0.045, pBase[2] - pz * 0.026], [pNeck[0] - px * 0.034, h61 + 0.088, pNeck[2] - pz * 0.034], 0.016, 0.018),
    );
  }

  add('c02-lower-setbacks-brick', brickLower, creamBrick, 'structure', [0, 0.25, 0]);
  add('c03-main-tower-shaft-brick', brickShaft, creamBrick, 'structure', [0, 0.65, 0]);
  add('c03-dark-brick-spandrels-and-frieze', darkAccents, darkBrick, 'facade', [0, 0.55, 0], 'dark');
  add('c03-shaft-window-bands', towerGlass, glass, 'facade', [0, 0.58, 0], 'glazing');
  add('c04-radiator-cap-ornaments', metalOrnaments, stainlessTrim, 'facade', [0, 0.45, 0], 'accent');
  const eagleMesh = add('c05-61st-floor-eagles', eagles, stainless, 'facade', [0, 0.95, 0], 'accent');
  if (eagleMesh) eagleMesh.userData.eagleCount = 8;

  // 4. TERRACED NIROSTA STAINLESS STEEL SUNBURST CROWN (7 Concentric Arches with Sunburst Ribs & Framed Triangular Dormers)
  const crownSteel: Batch = [];
  const crownWindows: Batch = [];
  const crownRibs: Batch = [];
  const crownBaseY = h65;
  const tierCount = 7;

  for (let t = 0; t < tierCount; t++) {
    const frac = t / (tierCount - 1);
    const y0 = crownBaseY + t * 0.145;
    const tierH = 0.215 - t * 0.012;
    const span = THREE.MathUtils.lerp(wNeck * 0.98, 0.20, Math.pow(frac, 0.92));
    const halfSpan = span / 2;
    const archDepth = span;

    const segs = 18;
    const archPts: Plan[] = [[-halfSpan, 0]];
    for (let s = 0; s <= segs; s++) {
      const a = Math.PI - (s / segs) * Math.PI;
      archPts.push([Math.cos(a) * halfSpan, Math.sin(a) * tierH]);
    }
    archPts.push([halfSpan, 0]);

    crownSteel.push(
      relief(archPts, archDepth - 0.006).translate(0, y0, -archDepth / 2 + 0.003),
      relief(archPts, archDepth - 0.012).translate(0, y0, -archDepth / 2 + 0.006).rotateY(Math.PI / 2),
    );

    const winCount = Math.max(3, 7 - Math.floor(t / 2));
    for (let face = 0; face < 4; face++) {
      const rotY = (face * Math.PI) / 2;
      // Stepped stainless-steel perimeter arch rim molding outlining the outer semicircle
      for (let s = 0; s < 12; s++) {
        const a0 = (s / 12) * Math.PI;
        const a1 = ((s + 1) / 12) * Math.PI;
        const q0: Point = [Math.cos(a0) * (halfSpan + 0.008), y0 + Math.sin(a0) * (tierH + 0.006), halfSpan + 0.010];
        const q1: Point = [Math.cos(a1) * (halfSpan + 0.008), y0 + Math.sin(a1) * (tierH + 0.006), halfSpan + 0.010];
        crownRibs.push(bar(q0, q1, 0.009, 0.011).rotateY(rotY));
      }

      for (let w = 0; w < winCount; w++) {
        const theta = ((w + 0.5) / winCount) * Math.PI;
        const rIn = 0.52;
        const rOut = 0.88;
        const dTheta = (Math.PI / winCount) * 0.34;
        const pL: Point = [Math.cos(theta - dTheta) * halfSpan * rIn, y0 + Math.sin(theta - dTheta) * tierH * rIn, halfSpan + 0.014];
        const pR: Point = [Math.cos(theta + dTheta) * halfSpan * rIn, y0 + Math.sin(theta + dTheta) * tierH * rIn, halfSpan + 0.014];
        const pTip: Point = [Math.cos(theta) * halfSpan * rOut, y0 + Math.sin(theta) * tierH * rOut, halfSpan + 0.014];

        const triPts: Plan[] = [
          [pL[0], pL[1] - y0],
          [pR[0], pR[1] - y0],
          [pTip[0], pTip[1] - y0],
        ];
        crownWindows.push(
          relief(triPts, 0.006).translate(0, y0, halfSpan + 0.003).rotateY(rotY),
        );
        // Crisp Art Deco triangular stainless frame + central radiating sunburst rib!
        crownRibs.push(
          bar(pL, pTip, 0.006, 0.008).rotateY(rotY),
          bar(pR, pTip, 0.006, 0.008).rotateY(rotY),
          bar(pL, pR, 0.006, 0.008).rotateY(rotY),
        );
        const r0: Point = [Math.cos(theta - dTheta * 1.2) * halfSpan * 0.42, y0 + Math.sin(theta - dTheta * 1.2) * tierH * 0.42, halfSpan + 0.012];
        const r1: Point = [Math.cos(theta - dTheta * 1.2) * halfSpan * 0.98, y0 + Math.sin(theta - dTheta * 1.2) * tierH * 0.98, halfSpan + 0.012];
        crownRibs.push(bar(r0, r1, 0.007, 0.009).rotateY(rotY));
      }
    }
  }

  const crownMesh = add('c06-seven-terraced-sunburst-arches', crownSteel, stainless, 'crown', [0, 1.45, 0], 'accent');
  if (crownMesh) crownMesh.userData.terracedArches = 7;
  add('c06-crown-sunburst-ribs', crownRibs, stainlessTrim, 'crown', [0, 1.48, 0], 'accent');
  add('c06-crown-triangular-windows', crownWindows, crownGlass, 'crown', [0, 1.48, 0], 'glazing');

  // 5. 56.4 m FACETED NIROSTA STAINLESS STEEL VERTEX SPIRE (reaching exact TOTAL_H = 8.400)
  const spireBaseY = crownBaseY + 6 * 0.145 + 0.06;
  const spireH = TOTAL_H - spireBaseY;
  const spireParts: Batch = [
    cylinder(0.098, 0.052, spireH * 0.34, 0, spireBaseY, 0, 4).rotateY(Math.PI / 4),
    cylinder(0.052, 0.008, spireH * 0.66, 0, spireBaseY + spireH * 0.34, 0, 8),
  ];
  for (const frac of [0.16, 0.34, 0.54, 0.74]) {
    const r = THREE.MathUtils.lerp(0.095, 0.018, frac);
    spireParts.push(cylinder(r * 1.20, r * 1.20, 0.018, 0, spireBaseY + spireH * frac, 0, 8));
  }
  add('c07-nirosta-stainless-spire', spireParts, stainless, 'crown', [0, 1.95, 0], 'accent');
}
