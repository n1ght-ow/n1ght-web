import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  gridSurface,
  loftPlans,
  pbrMat,
  relief,
  roundedRectPlan,
  sphere,
  stone,
  type Plan,
  type Point,
} from './architecturalGeometry';

const TAU = Math.PI * 2;

/* ============================================================================
 * 23. THE WHITE HOUSE (白宫 · Washington, D.C., United States)
 * Authentic 1800 James Hoban Palladian Neoclassical Executive Mansion:
 * - Crisp white-painted Aquia Creek sandstone 3-story Executive Residence with
 *   11 rhythmic window bays & alternating triangular/segmental window pediments.
 * - Iconic South Portico (+Z): graceful semicircular 6-column Ionic bow portico
 *   with sweeping twin curved ceremonial staircases descending to the South Lawn.
 * - Iconic North Portico (-Z): projecting 4-column Ionic pedimented porte-cochère.
 * - Symmetrical low East & West Ionic Colonnade Wings & circular ceremonial drive.
 * ============================================================================ */

export function buildWhiteHouse(ctx: ArchitectureBuilderContext) {
  const whiteStoneMat = stone(ctx, 0xf2f0ea, 0.62, 0.0, 'plaster');
  const warmWhiteMat = stone(ctx, 0xe4e0d6, 0.70, 0.0, 'marble');
  const roofSlateMat = stone(ctx, 0x52575e, 0.78, 0.0, 'masonry');
  const driveStoneMat = stone(ctx, 0xc9c4b8, 0.84, 0.0, 'masonry');
  const lawnMat = stone(ctx, 0x3f613d, 0.94, 0.0, 'plaster');
  const windowGlassMat = ctx.registerNightGlow(
    pbrMat(ctx, {
      color: 0x1c2530,
      roughness: 0.12,
      metalness: 0.10,
      surface: 'architecturalGlass',
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    }),
    0xffcf82,
    1.10,
    0.04,
  );
  const goldAccentMat = pbrMat(ctx, {
    color: 0xdcb455,
    roughness: 0.24,
    metalness: 0.90,
    surface: 'gildedMetal',
  });

  // 1. Manicured South & North Lawn Plinth + Semicircular Granite Driveways
  bunch(ctx, driveStoneMat, [
    box(9.2, 0.10, 5.2, 0, 0.05, 0),
    // Semicircular South & North ceremonial stone aprons
    cylinder(2.15, 2.20, 0.035, 0, 0.10, 0.95, 40),
    cylinder(1.95, 2.00, 0.035, 0, 0.10, -1.05, 40),
  ], 'foundation', [0, -0.35, 0]);
  bunch(ctx, lawnMat, [
    box(3.1, 0.03, 1.45, -2.85, 0.115, 1.72),
    box(3.1, 0.03, 1.45, 2.85, 0.115, 1.72),
    box(3.1, 0.03, 1.25, -2.85, 0.115, -1.78),
    box(3.1, 0.03, 1.25, 2.85, 0.115, -1.78),
  ], 'foundation', [0, -0.35, 0]);

  const bodyParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];

  // 2. Central 3-Story Palladian Executive Residence (4.55 wide × 2.25 deep × 1.68 tall)
  const mainW = 4.55;
  const mainD = 2.24;
  const baseY = 0.12;
  const mainH = 1.66;
  const roofY = baseY + mainH; // 1.78

  bodyParts.push(
    // Rusticated Ground-Floor Stone Plinth
    box(mainW + 0.06, 0.42, mainD + 0.06, 0, baseY + 0.21, 0),
    // Main Piano Nobile & Upper Story Sandstone Block
    box(mainW, mainH - 0.36, mainD, 0, baseY + 0.36 + (mainH - 0.36) / 2, 0),
  );
  // Classical belt courses, dentilated projecting entablature cornice & pierced roofline balustrade!
  trimParts.push(
    box(mainW + 0.14, 0.06, mainD + 0.14, 0, baseY + 0.42, 0),
    box(mainW + 0.18, 0.11, mainD + 0.18, 0, roofY - 0.03, 0),
    // Pierced roof balustrade parapet rails & corner pedestals
    box(mainW + 0.08, 0.045, 0.08, 0, roofY + 0.18, mainD / 2),
    box(mainW + 0.08, 0.045, 0.08, 0, roofY + 0.18, -mainD / 2),
    box(0.08, 0.045, mainD + 0.08, -mainW / 2, roofY + 0.18, 0),
    box(0.08, 0.045, mainD + 0.08, mainW / 2, roofY + 0.18, 0),
  );
  // Baluster posts along roof parapet
  for (let i = -14; i <= 14; i++) {
    const bx = (i / 14) * (mainW / 2);
    trimParts.push(
      box(0.035, 0.16, 0.045, bx, roofY + 0.09, mainD / 2),
      box(0.035, 0.16, 0.045, bx, roofY + 0.09, -mainD / 2),
    );
  }
  for (let i = -6; i <= 6; i++) {
    const bz = (i / 6) * (mainD / 2);
    trimParts.push(
      box(0.045, 0.16, 0.035, -mainW / 2, roofY + 0.09, bz),
      box(0.045, 0.16, 0.035, mainW / 2, roofY + 0.09, bz),
    );
  }

  // Rhythmic 11-Bay Palladian Facade Windows with Alternating Triangular & Segmental Pediments!
  const bayCount = 11;
  for (const zSign of [-1, 1]) {
    const fz = zSign * (mainD / 2 + 0.01);
    for (let i = 0; i < bayCount; i++) {
      const bx = -mainW * 0.44 + (i / (bayCount - 1)) * (mainW * 0.88);
      // Skip hidden middle bays directly behind the semicircular South Portico or North Portico
      const behindPortico = Math.abs(bx) < 0.72;
      // Ionic vertical pilasters framing bays
      if (i % 2 === 0 && !behindPortico) {
        trimParts.push(box(0.065, mainH - 0.44, 0.04, bx + 0.19, baseY + 0.42 + (mainH - 0.44) / 2, fz));
      }
      // Ground, State Floor (tall Piano Nobile) & Second Floor windows
      windows.push(
        box(0.18, 0.24, 0.04, bx, baseY + 0.22, fz),
        box(0.19, 0.44, 0.04, bx, baseY + 0.78, fz),
        box(0.18, 0.34, 0.04, bx, baseY + 1.32, fz),
      );
      if (!behindPortico) {
        // Authentic alternating triangular & arched Palladian window hood pediments over State Floor!
        if (i % 2 === 0) {
          trimParts.push(
            relief([[-0.14, 0], [0.14, 0], [0, 0.085]], 0.055)
              .translate(bx, baseY + 1.03, fz - (zSign > 0 ? 0.01 : 0.045)),
          );
        } else {
          trimParts.push(
            box(0.26, 0.042, 0.055, bx, baseY + 1.04, fz + zSign * 0.015),
          );
        }
      }
    }
  }
  // East & West End Facades (5 bays each)
  for (const xSign of [-1, 1]) {
    const fx = xSign * (mainW / 2 + 0.01);
    for (let i = -2; i <= 2; i++) {
      const bz = i * 0.40;
      windows.push(
        box(0.04, 0.44, 0.18, fx, baseY + 0.78, bz),
        box(0.04, 0.34, 0.17, fx, baseY + 1.32, bz),
      );
    }
  }

  // 3. ICONIC SOUTH PORTICO (+Z): Graceful Semicircular 6-Column Ionic Bow Portico + Twin Curved Staircases!
  const spZ = mainD / 2;
  const spR = 0.86;
  const spBaseH = 0.42;
  const spColH = 1.16;
  // Curved rusticated ground-story base + upper curved entablature drum & balustrade
  bodyParts.push(
    cylinder(spR + 0.04, spR + 0.04, spBaseH, 0, baseY, spZ, 28),
    cylinder(spR + 0.06, spR + 0.08, 0.14, 0, baseY + spBaseH + spColH, spZ, 28),
  );
  trimParts.push(
    cylinder(spR + 0.09, spR + 0.09, 0.05, 0, baseY + spBaseH, spZ, 28),
    cylinder(spR + 0.04, spR + 0.04, 0.14, 0, roofY + 0.02, spZ, 28),
  );
  // 6 Monumental Fluted Ionic Columns arranged along the semicircular South Portico arc!
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.42 + (i / 5) * (Math.PI * 0.84);
    const cx = Math.sin(a) * (spR - 0.06);
    const cz = spZ + Math.cos(a) * (spR - 0.06);
    trimParts.push(
      cylinder(0.072, 0.072, 0.06, cx, baseY + spBaseH, cz, 12),
      cylinder(0.056, 0.048, spColH - 0.12, cx, baseY + spBaseH + 0.06, cz, 14),
      // Ionic volute capital
      box(0.14, 0.065, 0.11, 0, 0, 0)
        .rotateY(a)
        .translate(cx, baseY + spBaseH + spColH - 0.03, cz),
    );
  }
  // Iconic Truman Balcony railing halfway up the South Portico
  trimParts.push(
    cylinder(spR - 0.02, spR - 0.02, 0.04, 0, baseY + spBaseH + spColH * 0.50, spZ, 24),
  );
  // Twin Sweeping Curved Ceremonial Stone Staircases descending from South Portico flanks to the Lawn!
  for (const side of [-1, 1]) {
    for (let s = 0; s < 7; s++) {
      const t = s / 6;
      const ang = side * (0.45 + t * 0.65);
      const rad = spR + 0.24 + t * 0.18;
      const sx = Math.sin(ang) * rad;
      const sz = spZ + Math.cos(ang) * rad;
      const sh = THREE.MathUtils.lerp(spBaseH, 0.06, t);
      trimParts.push(
        box(0.32, sh, 0.18, 0, 0, 0).rotateY(ang).translate(sx, baseY + sh / 2, sz),
      );
    }
  }

  // 4. ICONIC NORTH PORTICO (-Z): Projecting 4-Column Ionic Pedimented Porte-Cochère!
  const npZ = -mainD / 2 - 0.56;
  const npW = 1.62;
  const npD = 1.12;
  bodyParts.push(
    box(npW + 0.08, 0.14, npD + 0.08, 0, baseY + 0.07, npZ),
    box(npW + 0.12, 0.14, npD + 0.12, 0, roofY - 0.06, npZ),
  );
  // 4 Front + 2 Side Tall Ionic Columns supporting the crisp Neoclassical Triangular Pediment
  const northCols: Plan[] = [
    [-npW * 0.42, npZ - npD * 0.42],
    [-npW * 0.15, npZ - npD * 0.42],
    [npW * 0.15, npZ - npD * 0.42],
    [npW * 0.42, npZ - npD * 0.42],
    [-npW * 0.42, npZ + npD * 0.12],
    [npW * 0.42, npZ + npD * 0.12],
  ];
  for (const [cx, cz] of northCols) {
    trimParts.push(
      box(0.14, 0.08, 0.14, cx, baseY + 0.18, cz),
      cylinder(0.062, 0.054, mainH - 0.34, cx, baseY + 0.22, cz, 14),
      box(0.15, 0.07, 0.13, cx, roofY - 0.14, cz),
    );
  }
  // Crisp Classical Triangular North Pediment
  const pedTri: Plan[] = [
    [-npW * 0.54, 0],
    [npW * 0.54, 0],
    [0, 0.36],
  ];
  trimParts.push(relief(pedTri, npD + 0.06).translate(0, roofY + 0.01, npZ - (npD + 0.06) / 2));

  // 5. Low Symmetrical East & West Colonnade Pavilions (东/西柱廊翼楼)
  for (const side of [-1, 1]) {
    const wx = side * 3.35;
    const ww = 2.15;
    const wd = 0.96;
    const wh = 0.54;
    bodyParts.push(
      box(ww, wh, wd, wx, baseY + wh / 2, 0.12),
      box(ww + 0.08, 0.065, wd + 0.08, wx, baseY + wh + 0.03, 0.12),
    );
    // Crisp colonnade columns & recessed arched windows along East & West wings
    for (let i = 0; i <= 6; i++) {
      const cx = wx - ww / 2 + 0.08 + (i / 6) * (ww - 0.16);
      trimParts.push(
        cylinder(0.036, 0.032, wh - 0.06, cx, baseY + 0.04, 0.12 + wd / 2 + 0.02, 10),
        cylinder(0.036, 0.032, wh - 0.06, cx, baseY + 0.04, 0.12 - wd / 2 - 0.02, 10),
      );
      if (i < 6) {
        const mx = cx + (ww - 0.16) / 12;
        windows.push(
          box(0.16, 0.28, 0.04, mx, baseY + wh * 0.52, 0.12 + wd / 2),
          box(0.16, 0.28, 0.04, mx, baseY + wh * 0.52, 0.12 - wd / 2),
        );
      }
    }
  }

  // 6. Hipped Slate Roof Deck, 4 Paired White Stone Chimneys & Rooftop Flagpole
  const hipProfile: Plan[] = [
    [-mainD * 0.44, 0],
    [mainD * 0.44, 0],
    [mainD * 0.22, 0.24],
    [-mainD * 0.22, 0.24],
  ];
  roofParts.push(relief(hipProfile, mainW * 0.88).rotateY(Math.PI / 2).translate(-mainW * 0.44, roofY + 0.02, 0));
  for (const cx of [-1.45, -0.58, 0.58, 1.45]) {
    bodyParts.push(
      box(0.24, 0.36, 0.16, cx, roofY + 0.26, 0.45),
      box(0.24, 0.36, 0.16, cx, roofY + 0.26, -0.45),
    );
  }
  const flagParts: THREE.BufferGeometry[] = [
    cylinder(0.015, 0.010, 0.68, 0, roofY + 0.24, 0, 8),
    sphere(0.028, 0, roofY + 0.93, 0, 8, 6),
    box(0.32, 0.18, 0.014, 0.16, roofY + 0.80, 0),
  ];

  bunch(ctx, whiteStoneMat, bodyParts, 'structure', [0, 0.38, 0]);
  bunch(ctx, warmWhiteMat, trimParts, 'facade', [0, 0.62, 0]);
  bunch(ctx, windowGlassMat, windows, 'facade', [0, 0.55, 0], 'glazing');
  bunch(ctx, roofSlateMat, roofParts, 'crown', [0, 1.32, 0], 'dark');
  bunch(ctx, goldAccentMat, flagParts, 'crown', [0, 1.65, 0], 'accent');
}

/* ============================================================================
 * 24. GOLDEN GATE BRIDGE (金门大桥 · San Francisco, United States)
 * Authentic 1937 Joseph Strauss / Irving Morrow Art Deco suspension bridge:
 * - Twin 227m International Orange stepped-portal Art Deco steel towers rising
 *   from massive concrete strait caisson piers (authentic 4 horizontal fluted
 *   Art Deco portal struts — zero X-bracing!).
 * - Sweeping parabolic twin main suspension cables spanning central strait and
 *   descending cleanly to shore concrete anchorages.
 * - Dense rhythmic vertical steel suspender ropes supporting the stiffened
 *   steel Warren-truss roadway deck with Art Deco lamp posts above Pacific water.
 * ============================================================================ */

export function buildGoldenGateBridge(ctx: ArchitectureBuilderContext) {
  // Signature "International Orange" painted structural steel
  const intlOrangeMat = pbrMat(ctx, {
    color: 0xc23824,
    roughness: 0.38,
    metalness: 0.36,
    surface: 'brushedMetal',
  });
  const orangeDarkMat = pbrMat(ctx, {
    color: 0x9c2a1b,
    roughness: 0.46,
    metalness: 0.34,
    surface: 'wroughtIron',
  });
  const concreteMat = stone(ctx, 0xbab7ae, 0.86, 0.0, 'masonry');
  const asphaltMat = stone(ctx, 0x3b3f47, 0.88, 0.0, 'masonry');
  const cableSteelMat = pbrMat(ctx, {
    color: 0xbf412e,
    roughness: 0.32,
    metalness: 0.58,
    surface: 'brushedMetal',
  });
  const waterMat = pbrMat(ctx, {
    color: 0x163c52,
    roughness: 0.07,
    metalness: 0.05,
    surface: 'water',
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    scale: 5.0,
  });
  const beaconMat = ctx.registerNightGlow(
    pbrMat(ctx, {
      color: 0xffd27a,
      roughness: 0.25,
      metalness: 0.85,
      surface: 'gildedMetal',
    }),
    0xffa838,
    1.85,
    0.10,
  );

  // 1. Pacific Golden Gate Strait Water Plane & Concrete Caisson Piers + Shore Anchorages
  bunch(ctx, waterMat, [box(9.6, 0.05, 3.2, 0, 0.025, 0)], 'foundation', [0, -0.42, 0], 'glazing');

  const towerX = 2.38; // Main span = 4.76, total bridge span = 9.20
  const deckY = 1.02;
  const towerTopY = 3.68;
  const halfTrackZ = 0.44; // Half distance between twin tower legs & main cables

  const concreteParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const tx = side * towerX;
    // Iconic rounded-end concrete fender caisson & twin stepped concrete pier pedestals
    concreteParts.push(
      footprint(roundedRectPlan(0.84, 1.56, 0.34, 6), 0.03, 0.22).translate(tx, 0, 0),
      box(0.56, 0.26, 0.44, tx, 0.34, halfTrackZ),
      box(0.56, 0.26, 0.44, tx, 0.34, -halfTrackZ),
      // Massive Art Deco stepped concrete shore cable anchorage pylons at bridge ends (±4.45)
      box(0.76, deckY + 0.18, 1.24, side * 4.42, (deckY + 0.18) / 2, 0),
      box(0.46, deckY + 0.42, 0.28, side * 4.32, (deckY + 0.42) / 2, halfTrackZ),
      box(0.46, deckY + 0.42, 0.28, side * 4.32, (deckY + 0.42) / 2, -halfTrackZ),
    );
  }
  bunch(ctx, concreteMat, concreteParts, 'foundation', [0, -0.25, 0]);

  // 2. Twin Iconic 227m Art Deco Stepped-Portal International Orange Steel Towers!
  const towerSteel: THREE.BufferGeometry[] = [];
  const towerDetails: THREE.BufferGeometry[] = [];
  const beacons: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1]) {
    const tx = side * towerX;
    // Four progressive Art Deco stepped cellular setbacks rising smoothly from y=0.45 to y=3.68
    const tiers: Array<[number, number, number, number]> = [
      // [y0, h, thicknessX, thicknessZ]
      [0.45, 0.96, 0.30, 0.24],
      [1.41, 0.80, 0.25, 0.21],
      [2.21, 0.74, 0.20, 0.18],
      [2.95, 0.73, 0.155, 0.155],
    ];
    for (const zSign of [-1, 1]) {
      const lz = zSign * halfTrackZ;
      for (const [y0, h, sx, sz] of tiers) {
        towerSteel.push(box(sx, h, sz, tx, y0 + h / 2, lz));
        // Iconic Art Deco stepped vertical fluted side ribs & setback collar caps!
        towerDetails.push(
          box(sx + 0.05, 0.045, sz + 0.05, tx, y0 + h, lz),
          box(sx * 0.55, h, sz + 0.05, tx, y0 + h / 2, lz),
        );
      }
      // Sculpted top cable saddle housing + aviation warning beacon
      towerDetails.push(box(0.24, 0.11, 0.20, tx, towerTopY + 0.05, lz));
      beacons.push(sphere(0.032, tx, towerTopY + 0.14, lz, 8, 6));
    }

    // 4 Authentic Horizontal Art Deco Portal Struts (above deck) + 2 Lower Cross-Braces (below deck)
    // Real Golden Gate Bridge has sleek rectangular stepped Art Deco horizontal struts — ZERO diagonal X-bracing above deck!
    const strutHeights = [1.56, 2.24, 2.94, 3.55];
    for (const [idx, sy] of strutHeights.entries()) {
      const sh = 0.17 - idx * 0.015;
      const sx = 0.20 - idx * 0.022;
      towerSteel.push(
        box(sx, sh, halfTrackZ * 2, tx, sy, 0),
        // Stepped Art Deco center relief crest on each horizontal portal beam
        box(sx + 0.045, sh * 0.52, halfTrackZ * 1.45, tx, sy, 0),
      );
      // Chamfered Art Deco vertical haunch brackets connecting strut into legs
      for (const zSign of [-1, 1]) {
        towerDetails.push(box(sx + 0.02, sh * 1.42, 0.10, tx, sy, zSign * (halfTrackZ - 0.14)));
      }
    }
    // Under-deck roadway support girder & subtle lower X-brace below roadway (true to prototype!)
    towerSteel.push(box(0.24, 0.14, halfTrackZ * 2 + 0.24, tx, deckY - 0.10, 0));
    towerDetails.push(
      bar([tx, 0.48, -halfTrackZ], [tx, deckY - 0.12, halfTrackZ], 0.042, 0.042),
      bar([tx, 0.48, halfTrackZ], [tx, deckY - 0.12, -halfTrackZ], 0.042, 0.042),
    );
  }
  bunch(ctx, intlOrangeMat, towerSteel, 'structure', [0, 0.52, 0]);
  bunch(ctx, orangeDarkMat, towerDetails, 'facade', [0, 0.65, 0]);

  // 3. Sweeping Parabolic Main Suspension Cables + Dense Vertical Suspender Ropes!
  const cableParts: THREE.BufferGeometry[] = [];
  const mainCableY = (x: number): number => {
    const absX = Math.abs(x);
    if (absX <= towerX) {
      // Exact graceful parabolic sag between twin towers (low point just above deck at x = 0)
      const u = absX / towerX;
      return deckY + 0.14 + (towerTopY + 0.06 - (deckY + 0.14)) * (u * u);
    }
    // Side spans sweeping gracefully down to the shore anchorages at |x| = 4.35
    const u = Math.min(1, (absX - towerX) / (4.35 - towerX));
    return THREE.MathUtils.lerp(towerTopY + 0.06, deckY + 0.18, Math.pow(u, 0.72));
  };

  const cableSamples = 64;
  for (const zSign of [-1, 1]) {
    const cz = zSign * halfTrackZ;
    for (let i = 0; i < cableSamples; i++) {
      const x0 = -4.35 + (i / cableSamples) * 8.70;
      const x1 = -4.35 + ((i + 1) / cableSamples) * 8.70;
      cableParts.push(bar([x0, mainCableY(x0), cz], [x1, mainCableY(x1), cz], 0.056, 0.056));
    }
    // Dense rhythmic vertical steel suspender ropes dropping to the stiffening truss deck
    const ropeCount = 46;
    for (let i = 1; i < ropeCount; i++) {
      const rx = -4.18 + (i / ropeCount) * 8.36;
      if (Math.abs(Math.abs(rx) - towerX) < 0.24) continue;
      const topY = mainCableY(rx);
      if (topY > deckY + 0.12) {
        cableParts.push(cylinder(0.011, 0.011, topY - deckY, rx, deckY, cz, 6));
      }
    }
  }
  bunch(ctx, cableSteelMat, cableParts, 'crown', [0, 1.52, 0], 'accent');

  // 4. Stiffened Steel Warren-Truss Roadway Deck + Asphalt Highway + Art Deco Lamp Posts
  const deckSpan = 8.92;
  const deckTruss: THREE.BufferGeometry[] = [
    // Top & bottom side steel truss chords
    box(deckSpan, 0.042, 0.045, 0, deckY + 0.02, halfTrackZ),
    box(deckSpan, 0.042, 0.045, 0, deckY + 0.02, -halfTrackZ),
    box(deckSpan, 0.042, 0.045, 0, deckY - 0.15, halfTrackZ),
    box(deckSpan, 0.042, 0.045, 0, deckY - 0.15, -halfTrackZ),
    // Guardrail parapets
    box(deckSpan, 0.04, 0.024, 0, deckY + 0.09, halfTrackZ + 0.06),
    box(deckSpan, 0.04, 0.024, 0, deckY + 0.09, -halfTrackZ - 0.06),
  ];
  // Rhythmic diagonal Warren truss struts & Art Deco bridge lamp-posts!
  const trussSteps = 44;
  for (let i = 0; i < trussSteps; i++) {
    const x0 = -deckSpan / 2 + (i / trussSteps) * deckSpan;
    const x1 = -deckSpan / 2 + ((i + 1) / trussSteps) * deckSpan;
    const up = i % 2 === 0;
    for (const zSign of [-1, 1]) {
      const tz = zSign * halfTrackZ;
      deckTruss.push(
        bar([x0, up ? deckY - 0.15 : deckY + 0.02, tz], [x1, up ? deckY + 0.02 : deckY - 0.15, tz], 0.018, 0.020),
      );
      // Warm-glowing Art Deco bridge lamp posts every 4 bays
      if (i % 4 === 2) {
        deckTruss.push(cylinder(0.010, 0.008, 0.22, x0, deckY + 0.05, zSign * (halfTrackZ + 0.06), 6));
        beacons.push(sphere(0.020, x0, deckY + 0.28, zSign * (halfTrackZ + 0.06), 6, 6));
      }
    }
  }
  const roadwayAsphalt: THREE.BufferGeometry[] = [
    box(deckSpan, 0.055, halfTrackZ * 2 + 0.14, 0, deckY + 0.025, 0),
  ];
  bunch(ctx, intlOrangeMat, deckTruss, 'facade', [0, 0.85, 0]);
  bunch(ctx, asphaltMat, roadwayAsphalt, 'facade', [0, 0.88, 0], 'dark');
  bunch(ctx, beaconMat, beacons, 'crown', [0, 1.35, 0], 'accent');
}

/* ============================================================================
 * 25. CATHEDRAL OF BRASÍLIA (巴西利亚大教堂 · Brasília, Brazil)
 * Authentic 1970 Oscar Niemeyer Modernist Hyperbolic-Paraboloid Masterpiece:
 * - Circular pale travertine plaza & signature turquoise reflecting pool moat.
 * - 16 sweeping 40m white concrete hyperbolic columns curving inward to a
 *   compression ring then flaring dramatically skyward like 16 outstretched hands.
 * - 16 luminous cerulean-emerald stained-glass hyperbolic sails spanning between
 *   the concrete ribs + top glazed oculus crown & gilded bronze cross.
 * - Detached sculpted Modernist Bell Tower (Campanário) & Egg-Shaped Baptistery!
 * ============================================================================ */

export function buildBrasiliaCathedral(ctx: ArchitectureBuilderContext) {
  const concreteMat = stone(ctx, 0xf2f0ea, 0.56, 0.0, 'plaster');
  const plazaStoneMat = stone(ctx, 0xd8d3c8, 0.78, 0.0, 'masonry');
  const stainedGlassMat = ctx.registerNightGlow(
    pbrMat(ctx, {
      color: 0x2f87ab,
      roughness: 0.10,
      metalness: 0.08,
      surface: 'architecturalGlass',
      clearcoat: 0.96,
      clearcoatRoughness: 0.06,
    }),
    0x68d4ff,
    1.15,
    0.06,
  );
  const poolWaterMat = pbrMat(ctx, {
    color: 0x18617a,
    roughness: 0.06,
    metalness: 0.04,
    surface: 'water',
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const bronzeMat = pbrMat(ctx, {
    color: 0x735b3c,
    roughness: 0.32,
    metalness: 0.86,
    surface: 'bronze',
  });
  const goldCrossMat = pbrMat(ctx, {
    color: 0xe6be56,
    roughness: 0.22,
    metalness: 0.92,
    surface: 'gildedMetal',
  });

  // 1. Broad Ceremonial Esplanade Plaza, Turquoise Circular Reflecting Moat & Entry Bridge
  const plazaParts: THREE.BufferGeometry[] = [
    box(8.8, 0.12, 7.6, 0, 0.06, 0),
    // Outer stone coping rim of circular reflecting pool
    cylinder(3.45, 3.52, 0.10, -0.35, 0.12, 0, 64),
    // Sunken central cathedral floor disk inside pool
    cylinder(2.68, 2.72, 0.12, -0.35, 0.12, 0, 64),
    // Ceremonial entrance causeway bridge spanning the reflecting moat (+Z entrance)
    box(0.92, 0.14, 1.48, -0.35, 0.17, 2.95),
  ];
  // Shimmering turquoise reflecting moat ring
  const waterParts: THREE.BufferGeometry[] = [
    cylinder(3.34, 3.34, 0.085, -0.35, 0.14, 0, 64),
  ];
  bunch(ctx, plazaStoneMat, plazaParts, 'foundation', [0, -0.36, 0]);
  bunch(ctx, poolWaterMat, waterParts, 'foundation', [0, -0.34, 0], 'glazing');

  // 2. Iconic 16 Hyperbolic-Paraboloid White Concrete Columns (sweeping upward like 16 hands!)
  const cx = -0.35;
  const baseY = 0.24;
  const totalH = 3.25;
  // Exact radial profile of Niemeyer's columns: wide base -> narrow pinched waist -> dramatic outward flare!
  const ribRadiusAt = (t: number) => {
    // t in [0..1], waist minimum around t = 0.64
    const u = (t - 0.64) / 0.64;
    return 1.12 + 1.54 * (u * u);
  };
  const ribDepthAt = (t: number) => {
    // Thick boomerang blade tapering gracefully to sleek pointed tips at base & apex
    return 0.14 + 0.34 * Math.sin(Math.pow(t, 0.85) * Math.PI);
  };

  const columns: THREE.BufferGeometry[] = [];
  const ribs = 16;
  const segs = 24;

  // Build each of Niemeyer's 16 hyperbolic concrete columns as a silky-smooth continuous 3D boomerang blade!
  const makeSmoothRib = (ang: number): THREE.BufferGeometry => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const ta = -sa;
    const tb = ca;

    const ringPt = (t: number, radialSide: -1 | 1, tangentSide: -1 | 1): Point => {
      const rMid = ribRadiusAt(t);
      const d = ribDepthAt(t);
      const w = THREE.MathUtils.lerp(0.15, 0.075, t) * (1 - 0.18 * Math.abs(t - 0.5));
      const r = rMid + radialSide * d * 0.5;
      const y = baseY + t * totalH;
      return [
        cx + ca * r + ta * (tangentSide * w * 0.5),
        y,
        sa * r + tb * (tangentSide * w * 0.5),
      ];
    };

    const positions: number[] = [];
    const pushQuad = (a: Point, b: Point, c: Point, d: Point) => {
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    };

    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      // 4 corners at bottom (0) and top (1): inner-left, outer-left, outer-right, inner-right
      const il0 = ringPt(t0, -1, -1);
      const ol0 = ringPt(t0, 1, -1);
      const or0 = ringPt(t0, 1, 1);
      const ir0 = ringPt(t0, -1, 1);

      const il1 = ringPt(t1, -1, -1);
      const ol1 = ringPt(t1, 1, -1);
      const or1 = ringPt(t1, 1, 1);
      const ir1 = ringPt(t1, -1, 1);

      // Outer spine face, inner spine face, left & right curved boomerang flanks
      pushQuad(ol0, or0, or1, ol1);
      pushQuad(ir0, il0, il1, ir1);
      pushQuad(il0, ol0, ol1, il1);
      pushQuad(or0, ir0, ir1, or1);

      if (s === 0) pushQuad(il0, ir0, or0, ol0);
      if (s === segs - 1) pushQuad(il1, ol1, or1, ir1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  };

  for (let i = 0; i < ribs; i++) {
    const a = (i * TAU) / ribs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const aNext = ((i + 1) * TAU) / ribs;

    columns.push(makeSmoothRib(a));
    // Crisp compression ring linking all 16 columns smoothly at the waist (t = 0.64)
    columns.push(
      bar(
        [cx + ca * 1.14, baseY + 0.64 * totalH, sa * 1.14],
        [cx + Math.cos(aNext) * 1.14, baseY + 0.64 * totalH, Math.sin(aNext) * 1.14],
        0.11,
        0.16,
      ),
    );
    // Subtle lower perimeter pedestal foot
    columns.push(
      box(0.22, 0.14, 0.34, 0, 0, 0)
        .rotateY(-a + Math.PI / 2)
        .translate(cx + ca * 2.66, baseY + 0.07, sa * 2.66),
    );
  }

  // 3. 16 Sweeping Luminous Cerulean-Emerald Stained-Glass Hyperbolic Sails Spanning Between All Ribs!
  const glassSails: THREE.BufferGeometry[] = [];
  for (let i = 0; i < ribs; i++) {
    const a0 = (i * TAU) / ribs;
    const a1 = ((i + 1) * TAU) / ribs;
    // Lower conical stained-glass curtain sweeping from ground to compression ring (t = 0..0.64)
    const lowerSail = gridSurface(6, 14, (u, v) => {
      const t = v * 0.64;
      const ang = THREE.MathUtils.lerp(a0, a1, u);
      const r = ribRadiusAt(t) - 0.04;
      return [cx + Math.cos(ang) * r, baseY + t * totalH, Math.sin(ang) * r];
    });
    // Upper skyward stained-glass crown ring spanning between the flaring tips (t = 0.64..0.80)
    const upperCrown = gridSurface(6, 5, (u, v) => {
      const t = 0.64 + v * 0.16;
      const ang = THREE.MathUtils.lerp(a0, a1, u);
      const r = ribRadiusAt(t) - 0.02;
      return [cx + Math.cos(ang) * r, baseY + t * totalH, Math.sin(ang) * r];
    });
    glassSails.push(lowerSail, upperCrown);
  }
  // Luminous glazed oculus skylight cap sealing the waist compression ring
  glassSails.push(cylinder(1.12, 1.12, 0.05, cx, baseY + 0.64 * totalH - 0.02, 0, 32));

  // Delicate Gilded Bronze Cross soaring delicately at the apex of the cathedral crown
  const crossParts: THREE.BufferGeometry[] = [
    box(0.036, 0.72, 0.036, cx, baseY + 0.64 * totalH + 0.36, 0),
    box(0.28, 0.036, 0.036, cx, baseY + 0.64 * totalH + 0.56, 0),
  ];

  // 4. Iconic Detached Sculptural Modernist Bell Tower (Campanário) & Egg-Shaped Baptistery!
  const annexConcrete: THREE.BufferGeometry[] = [
    // Iconic twin-fin Modernist Bell Tower framing open vertical bell slot (+X = +3.32)
    box(0.28, 1.98, 0.14, 3.32, 0.12 + 0.99, -0.78),
    box(0.28, 1.98, 0.14, 3.32, 0.12 + 0.99, -0.32),
    box(0.46, 0.14, 0.76, 3.32, 2.12, -0.55),
    // Iconic White Egg-Shaped Modernist Baptistery (Batistério) beside the plaza!
    new THREE.SphereGeometry(0.68, 28, 20).scale(1.18, 0.86, 0.96).translate(3.15, 0.54, 1.65),
  ];
  // Hanging bronze bells clearly visible inside the open Campanário slot + 4 Bronze Evangelist figures!
  const bronzeParts: THREE.BufferGeometry[] = [
    cylinder(0.095, 0.05, 0.18, 3.32, 1.72, -0.55, 12),
    cylinder(0.078, 0.04, 0.15, 3.32, 1.44, -0.55, 12),
    cylinder(0.065, 0.035, 0.13, 3.32, 1.18, -0.55, 12),
  ];
  for (const side of [-1, 1]) {
    for (const zOff of [2.55, 3.22]) {
      // Sculpted bronze plinth & Evangelist figure flanking the entry bridge
      bronzeParts.push(
        box(0.14, 0.12, 0.14, cx + side * 0.56, 0.28, zOff),
        cylinder(0.055, 0.038, 0.36, cx + side * 0.56, 0.34, zOff, 10),
        sphere(0.045, cx + side * 0.56, 0.73, zOff, 8, 8),
      );
    }
  }

  bunch(ctx, concreteMat, columns, 'structure', [0, 0.72, 0]);
  bunch(ctx, stainedGlassMat, glassSails, 'facade', [0, 1.25, 0], 'glazing');
  bunch(ctx, goldCrossMat, crossParts, 'crown', [0, 1.85, 0], 'accent');
  bunch(ctx, concreteMat, annexConcrete, 'structure', [0.65, 0.35, 0]);
  bunch(ctx, bronzeMat, bronzeParts, 'facade', [0, 0.45, 0.35], 'accent');
}

/* ============================================================================
 * 26. GREAT MOSQUE OF DJENNÉ (杰内大清真寺 · Djenné, Mali)
 * Authentic 1907 UNESCO Sudano-Sahelian Earthen (Banco) Architectural Icon:
 * - Broad elevated sun-baked ochre mud-brick terrace platform with wide stairs.
 * - Massive battered earthen Prayer Hall articulated by dense vertical tapering
 *   buttress pilasters rising into rhythmic conical Sudano-Sahelian pinnacles.
 * - Unmistakable Three-Towered East Qibla Facade (+Z) with deep vertical ribs
 *   and iconic white ceramic Ostrich-Egg Finials topping every spire!
 * - Hundreds of protruding dark palm-wood Toron scaffolding beams bristling
 *   rhythmically across the towers & pilasters + enclosed rear Saharan courtyard.
 * ============================================================================ */

function taperedAdobeTower(
  cx: number,
  cz: number,
  wBot: number,
  dBot: number,
  y0: number,
  h: number,
  taper = 0.09,
): THREE.BufferGeometry {
  const hw0 = wBot / 2;
  const hd0 = dBot / 2;
  const hw1 = Math.max(0.08, hw0 - h * taper);
  const hd1 = Math.max(0.08, hd0 - h * taper);
  const bot: Plan[] = [
    [cx - hw0, cz - hd0],
    [cx + hw0, cz - hd0],
    [cx + hw0, cz + hd0],
    [cx - hw0, cz + hd0],
  ];
  const top: Plan[] = [
    [cx - hw1, cz - hd1],
    [cx + hw1, cz - hd1],
    [cx + hw1, cz + hd1],
    [cx - hw1, cz + hd1],
  ];
  const walls = loftPlans(bot, top, y0, y0 + h);
  const cap = footprint(top, y0 + h - 0.02, 0.025);
  walls.deleteAttribute('uv');
  cap.deleteAttribute('uv');
  const g1 = walls.index ? walls.toNonIndexed() : walls;
  const g2 = cap.index ? cap.toNonIndexed() : cap;
  if (g1 !== walls) walls.dispose();
  if (g2 !== cap) cap.dispose();
  const p1 = g1.getAttribute('position');
  const p2 = g2.getAttribute('position');
  const merged = new Float32Array((p1.count + p2.count) * 3);
  merged.set(p1.array as Float32Array, 0);
  merged.set(p2.array as Float32Array, p1.count * 3);
  g1.dispose();
  g2.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  out.computeVertexNormals();
  return out;
}

export function buildGreatMosqueDjenne(ctx: ArchitectureBuilderContext) {
  const bancoMat = stone(ctx, 0xc89a68, 0.90, 0.0, 'sandstone');
  const bancoWarmMat = stone(ctx, 0xd6aa76, 0.88, 0.0, 'sandstone');
  const bancoShadowMat = stone(ctx, 0x8f663e, 0.92, 0.0, 'sandstone');
  const toronWoodMat = stone(ctx, 0x453121, 0.82, 0.0, 'timber');
  const eggCeramicMat = pbrMat(ctx, {
    color: 0xf0ece2,
    roughness: 0.24,
    metalness: 0.0,
    surface: 'glazedCeramic',
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  const portalDarkMat = stone(ctx, 0x3b2819, 0.90, 0.0, 'masonry');

  // 1. Broad Elevated Sun-Baked Mud-Brick Platform Terrace (y = 0..0.38) + Ceremonial Stairs
  const terraceParts: THREE.BufferGeometry[] = [
    taperedAdobeTower(0, 0, 7.1, 6.2, 0.0, 0.38, 0.14),
    // Low rounded adobe terrace coping wall
    box(6.75, 0.12, 0.16, 0, 0.42, 2.86),
    box(6.75, 0.12, 0.16, 0, 0.42, -2.86),
  ];
  // Broad front (+Z) & side earthen staircases ascending the platform
  for (let s = 0; s < 5; s++) {
    const h = 0.075 * (s + 1);
    const z = 3.38 - s * 0.10;
    terraceParts.push(
      box(1.55, 0.075, 0.12, 0, h - 0.0375, z),
      box(0.86, 0.075, 0.12, -2.05, h - 0.0375, z),
      box(0.86, 0.075, 0.12, 2.05, h - 0.0375, z),
    );
  }
  bunch(ctx, bancoShadowMat, terraceParts, 'foundation', [0, -0.35, 0]);

  const hallWalls: THREE.BufferGeometry[] = [];
  const pilasters: THREE.BufferGeometry[] = [];
  const torons: THREE.BufferGeometry[] = [];
  const eggs: THREE.BufferGeometry[] = [];
  const recesses: THREE.BufferGeometry[] = [];

  // 2. Monumental Battered Earthen Prayer Hall (front half, z = -0.35..+1.78) + Enclosed Courtyard (rear, z = -2.35..-0.35)
  const floorY = 0.38;
  const hallH = 1.48;
  hallWalls.push(
    // Main hypostyle Prayer Hall block
    taperedAdobeTower(0, 0.72, 5.45, 2.25, floorY, hallH, 0.075),
    // Rear enclosed Saharan courtyard perimeter walls (West, North, South cloisters)
    taperedAdobeTower(0, -2.18, 5.42, 0.46, floorY, 1.18, 0.07),
    taperedAdobeTower(-2.52, -1.25, 0.48, 2.05, floorY, 1.18, 0.07),
    taperedAdobeTower(2.52, -1.25, 0.48, 2.05, floorY, 1.18, 0.07),
  );
  // Roof terracotta ventilation caps scattered rhythmically across the Prayer Hall flat earthen roof!
  for (let gx = -5; gx <= 5; gx++) {
    for (let gz = 0; gz < 3; gz++) {
      pilasters.push(
        cylinder(0.065, 0.055, 0.09, gx * 0.42, floorY + hallH, 0.15 + gz * 0.56, 10),
      );
    }
  }
  // Courtyard interior recessed dark archways
  for (let i = -3; i <= 3; i++) {
    recesses.push(box(0.28, 0.62, 0.06, i * 0.58, floorY + 0.34, -0.40));
  }

  // 3. Rhythmic Vertical Tapering Engaged Buttresses & Conical Pinnacle Parapet (尖顶女墙) on ALL 4 Sides!
  const addButtressPinnacle = (x: number, z: number, h: number, w = 0.24, hasTorons = true, faceDir: [number, number] = [0, 1]) => {
    pilasters.push(
      taperedAdobeTower(x, z, w, w, floorY, h, 0.055),
      // Conical Sudano-Sahelian pinnacle spirelet rising above wall parapet
      cylinder(w * 0.36, 0.025, 0.44, x, floorY + h, z, 10),
    );
    if (hasTorons) {
      // Protruding palm-wood Toron scaffolding beams
      for (let r = 0; r < 3; r++) {
        const ty = floorY + 0.48 + r * 0.36;
        torons.push(
          bar(
            [x, ty, z],
            [x + faceDir[0] * 0.36, ty, z + faceDir[1] * 0.36],
            0.032,
            0.032,
          ),
        );
      }
    }
  };

  // Front Qibla (+Z) buttresses between the three great towers
  for (const bx of [-2.55, -2.05, -0.92, 0.92, 2.05, 2.55]) {
    addButtressPinnacle(bx, 1.82, hallH + 0.08, 0.24, true, [0, 1]);
  }
  // Rear (-Z) courtyard wall buttresses
  for (let i = -5; i <= 5; i++) {
    addButtressPinnacle(i * 0.50, -2.38, 1.24, 0.20, i % 2 === 0, [0, -1]);
  }
  // Left (-X) & Right (+X) side facade buttresses + recessed side entrance portals
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const bz = -2.10 + (i / 7) * 3.72;
      const h = bz > -0.35 ? hallH + 0.08 : 1.24;
      addButtressPinnacle(side * 2.74, bz, h, 0.22, true, [side, 0]);
    }
    recesses.push(box(0.08, 0.72, 0.42, side * 2.72, floorY + 0.36, 0.65));
  }

  // 4. ICONIC THREE-TOWERED EAST QIBLA FACADE (+Z): Tall Central Mihrab Tower + Twin Flanking Towers!
  const qiblaTowers: Array<{ x: number; w: number; d: number; h: number }> = [
    { x: 0.0, w: 1.06, d: 0.96, h: 2.68 },   // Supreme Central Mihrab Tower (highest!)
    { x: -1.48, w: 0.88, d: 0.84, h: 2.34 }, // Left Flanking Minaret Tower
    { x: 1.48, w: 0.88, d: 0.84, h: 2.34 },  // Right Flanking Minaret Tower
  ];

  for (const t of qiblaTowers) {
    const tz = 1.62;
    const topY = floorY + t.h;
    // Battered main tower shaft + recessed crown tier
    hallWalls.push(taperedAdobeTower(t.x, tz, t.w, t.d, floorY, t.h, 0.085));
    // Deep vertical engaged ribs on front (+Z) & corners of each Qibla tower!
    const ribW = t.w * 0.22;
    for (const rx of [-t.w * 0.34, 0, t.w * 0.34]) {
      pilasters.push(
        taperedAdobeTower(t.x + rx, tz + t.d * 0.44, ribW, 0.18, floorY, t.h + 0.06, 0.065),
        cylinder(ribW * 0.36, 0.022, 0.34, t.x + rx, topY + 0.04, tz + t.d * 0.36, 8),
      );
    }
    // Conical Sudano-Sahelian earthen tower spire crowned with iconic WHITE CERAMIC OSTRICH EGG!
    const topHalf = t.w * 0.5 - t.h * 0.085;
    pilasters.push(cylinder(topHalf * 0.86, 0.07, 0.52, t.x, topY - 0.02, tz, 12));
    eggs.push(
      new THREE.SphereGeometry(0.085, 12, 10).scale(0.88, 1.25, 0.88).translate(t.x, topY + 0.54, tz),
    );
    // Dense iconic bristling rows of protruding dark palm-wood Toron scaffolding beams across the tower!
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const ty = floorY + 0.62 + r * ((t.h - 0.88) / (rows - 1));
      const zOut = tz + (t.d * 0.5 - (ty - floorY) * 0.085);
      for (let k = -2; k <= 2; k++) {
        const bx = t.x + k * (t.w * 0.16);
        // Front protruding Toron poles
        torons.push(bar([bx, ty, zOut - 0.08], [bx, ty, zOut + 0.34], 0.030, 0.030));
      }
      // Side protruding Toron poles on upper half of each tower
      if (r >= 2) {
        for (const s of [-1, 1]) {
          const xOut = t.x + s * (t.w * 0.5 - (ty - floorY) * 0.085);
          torons.push(bar([xOut - s * 0.08, ty, tz], [xOut + s * 0.30, ty, tz], 0.028, 0.028));
        }
      }
    }
  }
  // Small decorative crenellated earthen parapet teeth along front Qibla roof edge
  for (let i = -9; i <= 9; i++) {
    const px = i * 0.27;
    if (Math.abs(px) < 0.52 || Math.abs(Math.abs(px) - 1.48) < 0.44) continue;
    pilasters.push(cylinder(0.055, 0.014, 0.24, px, floorY + hallH, 1.72, 6));
  }

  bunch(ctx, bancoMat, hallWalls, 'structure', [0, 0.42, 0]);
  bunch(ctx, bancoWarmMat, pilasters, 'facade', [0, 0.68, 0]);
  bunch(ctx, toronWoodMat, torons, 'facade', [0, 0.72, 0.32], 'dark');
  bunch(ctx, eggCeramicMat, eggs, 'crown', [0, 1.55, 0], 'accent');
  bunch(ctx, portalDarkMat, recesses, 'structure', [0, 0.42, 0], 'recess');
}
