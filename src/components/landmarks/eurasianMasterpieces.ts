import * as THREE from 'three';
import type { ArchitectureBuilderContext } from './architectureBuilders';
import {
  bar,
  box,
  bunch,
  cylinder,
  footprint,
  gridSurface,
  lathe,
  loftPlans,
  pbrMat,
  relief,
  semicircularArch,
  sphere,
  stone,
  type Plan,
  type Point,
} from './architecturalGeometry';

const TAU = Math.PI * 2;

/* ============================================================================
 * 19. SAINT BASIL'S CATHEDRAL (圣巴西尔大教堂 · Red Square, Moscow, Russia)
 * Authentic 1561 Postnik Yakovlev 9-chapel polychrome onion-domed masterpiece:
 * - Raised vaulted red-brick Podklet podium with white stone arcades & covered porches.
 * - Towering 47.5m Central Octagonal Tent-Roofed Intercession Church with 3 tiers
 *   of white-trimmed Kokoshnik (科科什尼克) ogee corbel arches & gilded cupola.
 * - 4 Tall Cardinal Octagonal Chapel Towers + 4 Diagonal Chapel Towers crowned by
 *   individually sculpted 3D fluted, swirled & faceted polychrome glazed ceramic
 *   onion domes with delicate gilded Orthodox crosses.
 * - Detached Southeast Pyramidal Tent Belfry (Колокольня).
 * ============================================================================ */

function sculptedOnionDome(
  cx: number,
  yBase: number,
  cz: number,
  radius: number,
  height: number,
  pattern: 'spiral' | 'vertical' | 'diamond' | 'smooth',
  ribs = 14,
): THREE.BufferGeometry {
  const uSegs = Math.max(24, ribs * 2);
  const vSegs = 16;
  return gridSurface(uSegs, vSegs, (u, v) => {
    const a = u * TAU;
    // Authentic Russian onion dome bulge profile (луковичная глава):
    // Narrow neck -> generous round belly at v=0.38 -> graceful ogee S-curve narrowing to sharp finial tip
    let rProfile: number;
    if (v < 0.42) {
      const t = v / 0.42;
      rProfile = 0.56 + 0.44 * Math.sin(t * Math.PI * 0.5);
    } else {
      const t = Math.min(1, Math.max(0, (v - 0.42) / 0.58));
      rProfile = Math.pow(Math.max(0, 1 - t), 1.55) * (0.98 + 0.22 * Math.sin(t * Math.PI));
    }
    let bump = 1.0;
    const envelope = Math.sin(v * Math.PI);
    if (pattern === 'spiral') {
      bump += 0.115 * Math.cos(a * ribs + v * TAU * 1.15) * envelope;
    } else if (pattern === 'vertical') {
      bump += 0.105 * Math.abs(Math.cos(a * (ribs * 0.5))) * envelope;
    } else if (pattern === 'diamond') {
      bump += 0.11 * Math.sin(a * ribs) * Math.sin(v * Math.PI * 7) * envelope;
    }
    const r = Math.max(0.008, radius * rProfile * bump);
    return [cx + Math.cos(a) * r, yBase + v * height, cz + Math.sin(a) * r];
  });
}

function orthodoxCross(cx: number, yBase: number, cz: number, scale = 1): THREE.BufferGeometry[] {
  const h = 0.34 * scale;
  return [
    cylinder(0.022 * scale, 0.012 * scale, 0.07 * scale, cx, yBase, cz, 8),
    box(0.016 * scale, h, 0.016 * scale, cx, yBase + h * 0.52, cz),
    box(0.15 * scale, 0.016 * scale, 0.016 * scale, cx, yBase + h * 0.72, cz),
    box(0.09 * scale, 0.014 * scale, 0.014 * scale, cx, yBase + h * 0.88, cz),
    box(0.095 * scale, 0.014 * scale, 0.014 * scale, 0, 0, 0)
      .rotateZ(0.28)
      .translate(cx, yBase + h * 0.38, cz),
  ];
}

export function buildStBasils(ctx: ArchitectureBuilderContext) {
  const redBrickMat = stone(ctx, 0xa83a2c, 0.82, 0.0, 'masonry');
  const warmBrickMat = stone(ctx, 0xc45a3c, 0.80, 0.0, 'masonry');
  const whiteTrimMat = stone(ctx, 0xeee8dc, 0.62, 0.0, 'marble');
  const darkRecessMat = stone(ctx, 0x351f1c, 0.86, 0.0, 'masonry');
  const goldMat = pbrMat(ctx, {
    color: 0xeac052,
    roughness: 0.19,
    metalness: 0.94,
    surface: 'gildedMetal',
  });
  const emeraldGlaze = pbrMat(ctx, {
    color: 0x1e754d,
    roughness: 0.18,
    metalness: 0.0,
    surface: 'glazedCeramic',
    clearcoat: 0.90,
    clearcoatRoughness: 0.10,
  });
  const cobaltGlaze = pbrMat(ctx, {
    color: 0x1c4a94,
    roughness: 0.18,
    metalness: 0.0,
    surface: 'glazedCeramic',
    clearcoat: 0.90,
    clearcoatRoughness: 0.10,
  });
  const crimsonGlaze = pbrMat(ctx, {
    color: 0xb52b28,
    roughness: 0.20,
    metalness: 0.0,
    surface: 'glazedCeramic',
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
  });
  const ochreGlaze = pbrMat(ctx, {
    color: 0xd99b2a,
    roughness: 0.20,
    metalness: 0.04,
    surface: 'glazedCeramic',
    clearcoat: 0.86,
    clearcoatRoughness: 0.12,
  });
  const tealGlaze = pbrMat(ctx, {
    color: 0x1f7f82,
    roughness: 0.19,
    metalness: 0.0,
    surface: 'glazedCeramic',
    clearcoat: 0.88,
    clearcoatRoughness: 0.11,
  });

  // 1. Vaulted Red-Brick Podklet Podium + Red Square Cobble Plinth + Covered Porches
  const podiumBrick: THREE.BufferGeometry[] = [
    cylinder(3.15, 3.22, 0.12, 0, 0, 0, 16),
    cylinder(2.58, 2.66, 0.62, 0, 0.12, 0, 8),
    // Twin Western & Northern covered entrance porch galleries (Крыльцо)
    box(1.15, 0.68, 0.72, -2.05, 0.46, 0.95),
    box(0.72, 0.68, 1.15, 0.95, 0.46, 2.05),
  ];
  const podiumWhite: THREE.BufferGeometry[] = [
    cylinder(2.68, 2.68, 0.075, 0, 0.72, 0, 8),
    cylinder(2.64, 2.64, 0.055, 0, 0.14, 0, 8),
  ];
  const podiumDark: THREE.BufferGeometry[] = [];
  // Arched gallery openings encircling the brick podklet
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    podiumDark.push(box(0.24, 0.34, 0.06, 0, 0.42, 2.52).rotateY(a));
    podiumWhite.push(box(0.30, 0.05, 0.08, 0, 0.60, 2.53).rotateY(a));
  }
  // Steep pyramidal green porch tent roofs over twin entrance stairways
  const porchRoofs: THREE.BufferGeometry[] = [
    cylinder(0.42, 0.04, 0.76, -2.18, 0.82, 0.95, 4),
    cylinder(0.42, 0.04, 0.76, 0.95, 0.82, 2.18, 4),
  ];
  bunch(ctx, redBrickMat, podiumBrick, 'foundation', [0, -0.32, 0]);
  bunch(ctx, whiteTrimMat, podiumWhite, 'foundation', [0, -0.30, 0]);
  bunch(ctx, darkRecessMat, podiumDark, 'foundation', [0, -0.32, 0], 'recess');
  bunch(ctx, emeraldGlaze, porchRoofs, 'facade', [0, 0.35, 0]);

  // 2. Central 47.5m Intercession Church (Покровский собор): Octagonal Drum + Kokoshniks + Tent Roof + Gold Cupola!
  const centerBrick: THREE.BufferGeometry[] = [
    box(1.52, 1.25, 1.52, 0, 1.38, 0),
    cylinder(0.76, 0.74, 1.12, 0, 2.00, 0, 8),
    // Tall faceted octagonal Tent Roof (Шатер)
    cylinder(0.66, 0.19, 1.58, 0, 3.16, 0, 8),
    // Lantern drum beneath gilded crown
    cylinder(0.20, 0.19, 0.36, 0, 4.72, 0, 12),
  ];
  const centerWhite: THREE.BufferGeometry[] = [
    box(1.60, 0.08, 1.60, 0, 2.00, 0),
    cylinder(0.80, 0.80, 0.075, 0, 2.54, 0, 8),
    cylinder(0.78, 0.78, 0.085, 0, 3.12, 0, 8),
    cylinder(0.23, 0.23, 0.055, 0, 4.72, 0, 12),
  ];
  const centerGreen: THREE.BufferGeometry[] = [];
  // 3 cascading tiers of iconic Kokoshnik (кокошник) ogee corbel gables around the central octagonal base!
  for (let tier = 0; tier < 3; tier++) {
    const r = 0.78 - tier * 0.07;
    const y = 2.02 + tier * 0.36;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count + (tier % 2) * (Math.PI / count);
      const kok = relief(
        [
          [-0.22, 0],
          [0.22, 0],
          [0.16, 0.18],
          [0, 0.32],
          [-0.16, 0.18],
        ],
        0.09,
      )
        .translate(0, y, r)
        .rotateY(a);
      centerWhite.push(kok);
    }
  }
  // White stone & green ceramic ribbing up the central octagonal tent roof
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + Math.PI / 8;
    centerWhite.push(
      bar(
        [Math.cos(a) * 0.66, 3.16, Math.sin(a) * 0.66],
        [Math.cos(a) * 0.19, 4.74, Math.sin(a) * 0.19],
        0.036,
        0.036,
      ),
    );
  }
  for (let ring = 1; ring <= 4; ring++) {
    const t = ring / 5;
    const rad = THREE.MathUtils.lerp(0.66, 0.19, t) + 0.015;
    centerGreen.push(cylinder(rad, rad * 0.96, 0.055, 0, 3.16 + t * 1.58, 0, 8));
  }

  const goldCrowns: THREE.BufferGeometry[] = [
    sculptedOnionDome(0, 5.04, 0, 0.31, 0.56, 'smooth', 16),
    ...orthodoxCross(0, 5.58, 0, 1.15),
  ];

  bunch(ctx, redBrickMat, centerBrick, 'structure', [0, 0.52, 0]);
  bunch(ctx, whiteTrimMat, centerWhite, 'facade', [0, 0.68, 0]);
  bunch(ctx, emeraldGlaze, centerGreen, 'facade', [0, 0.72, 0]);

  // 3. Eight Surrounding Polychrome Chapel Towers (4 Tall Cardinal + 4 Smaller Diagonal)
  const chapels: Array<{
    angle: number;
    dist: number;
    bodyR: number;
    bodyH: number;
    drumR: number;
    drumH: number;
    domeR: number;
    domeH: number;
    domeMat: THREE.Material;
    accentMat: THREE.Material;
    pattern: 'spiral' | 'vertical' | 'diamond';
    ribs: number;
  }> = [
    // 4 Tall Cardinal Octagonal Chapels
    { angle: 0, dist: 1.48, bodyR: 0.56, bodyH: 1.75, drumR: 0.40, drumH: 0.58, domeR: 0.54, domeH: 0.96, domeMat: cobaltGlaze, accentMat: whiteTrimMat, pattern: 'spiral', ribs: 12 },
    { angle: Math.PI / 2, dist: 1.48, bodyR: 0.56, bodyH: 1.82, drumR: 0.40, drumH: 0.60, domeR: 0.55, domeH: 0.98, domeMat: emeraldGlaze, accentMat: ochreGlaze, pattern: 'vertical', ribs: 14 },
    { angle: Math.PI, dist: 1.48, bodyR: 0.56, bodyH: 1.75, drumR: 0.40, drumH: 0.58, domeR: 0.54, domeH: 0.96, domeMat: crimsonGlaze, accentMat: emeraldGlaze, pattern: 'spiral', ribs: 12 },
    { angle: Math.PI * 1.5, dist: 1.48, bodyR: 0.56, bodyH: 1.80, drumR: 0.40, drumH: 0.60, domeR: 0.54, domeH: 0.96, domeMat: ochreGlaze, accentMat: emeraldGlaze, pattern: 'diamond', ribs: 14 },
    // 4 Smaller Diagonal Chapels tucked symmetrically between the cardinal towers
    { angle: Math.PI * 0.25, dist: 1.58, bodyR: 0.44, bodyH: 1.24, drumR: 0.31, drumH: 0.46, domeR: 0.43, domeH: 0.78, domeMat: tealGlaze, accentMat: ochreGlaze, pattern: 'diamond', ribs: 12 },
    { angle: Math.PI * 0.75, dist: 1.58, bodyR: 0.44, bodyH: 1.28, drumR: 0.31, drumH: 0.48, domeR: 0.43, domeH: 0.78, domeMat: crimsonGlaze, accentMat: whiteTrimMat, pattern: 'spiral', ribs: 10 },
    { angle: Math.PI * 1.25, dist: 1.58, bodyR: 0.44, bodyH: 1.24, drumR: 0.31, drumH: 0.46, domeR: 0.43, domeH: 0.78, domeMat: emeraldGlaze, accentMat: crimsonGlaze, pattern: 'vertical', ribs: 12 },
    { angle: Math.PI * 1.75, dist: 1.58, bodyR: 0.44, bodyH: 1.26, drumR: 0.31, drumH: 0.46, domeR: 0.43, domeH: 0.78, domeMat: cobaltGlaze, accentMat: ochreGlaze, pattern: 'diamond', ribs: 12 },
  ];

  const chapelBodies: THREE.BufferGeometry[] = [];
  const chapelTrims: THREE.BufferGeometry[] = [];
  const chapelRecesses: THREE.BufferGeometry[] = [];

  for (const ch of chapels) {
    const cx = Math.cos(ch.angle) * ch.dist;
    const cz = Math.sin(ch.angle) * ch.dist;
    const baseY = 0.74;
    const drumY = baseY + ch.bodyH;
    const domeY = drumY + ch.drumH;
    const radialExplode: Point = [Math.cos(ch.angle) * 0.45, 1.45, Math.sin(ch.angle) * 0.45];

    // Octagonal brick tower + recessed slit windows + white pilasters + Kokoshnik collar + cylindrical drum
    chapelBodies.push(
      cylinder(ch.bodyR, ch.bodyR * 0.97, ch.bodyH, cx, baseY, cz, 8),
      cylinder(ch.drumR, ch.drumR * 0.98, ch.drumH, cx, drumY, cz, 12),
    );
    chapelTrims.push(
      cylinder(ch.bodyR + 0.04, ch.bodyR + 0.04, 0.065, cx, drumY - 0.06, cz, 8),
      cylinder(ch.drumR + 0.035, ch.drumR + 0.035, 0.055, cx, domeY - 0.05, cz, 12),
    );
    // Ring of Kokoshnik ogee gables & narrow recessed windows around every chapel drum
    for (let k = 0; k < 8; k++) {
      const ka = (k * TAU) / 8;
      chapelTrims.push(
        relief(
          [[-0.14, 0], [0.14, 0], [0.09, 0.14], [0, 0.24], [-0.09, 0.14]],
          0.06,
        )
          .translate(0, drumY - 0.02, ch.bodyR * 0.88)
          .rotateY(ka)
          .translate(cx, 0, cz),
      );
      chapelRecesses.push(
        box(0.075, ch.drumH * 0.52, 0.05, 0, drumY + ch.drumH * 0.5, ch.drumR + 0.005)
          .rotateY(ka)
          .translate(cx, 0, cz),
      );
    }

    // Primary polychrome sculpted onion dome + interlocking contrasting accent rib bands!
    const mainDome = sculptedOnionDome(cx, domeY, cz, ch.domeR, ch.domeH, ch.pattern, ch.ribs);
    bunch(ctx, ch.domeMat, [mainDome], 'crown', radialExplode);

    // Contrasting glazed ceramic ribs / spiral bands hugging the onion dome for true Saint Basil's stripes!
    const stripeParts: THREE.BufferGeometry[] = [];
    const stripeCount = Math.floor(ch.ribs / 2);
    for (let s = 0; s < stripeCount; s++) {
      const a0 = (s * TAU) / stripeCount;
      for (let seg = 0; seg < 6; seg++) {
        const v0 = 0.08 + (seg / 6) * 0.82;
        const v1 = 0.08 + ((seg + 1) / 6) * 0.82;
        const rAt = (v: number) => {
          const tv = Math.min(1, Math.max(0, (v - 0.42) / 0.58));
          return (
            ch.domeR *
            (v < 0.42
              ? 0.56 + 0.44 * Math.sin((v / 0.42) * Math.PI * 0.5)
              : Math.pow(Math.max(0, 1 - tv), 1.55) * (0.98 + 0.22 * Math.sin(tv * Math.PI))) *
            1.035
          );
        };
        const tw = ch.pattern === 'spiral' ? TAU * 0.55 : 0;
        const p0: Point = [cx + Math.cos(a0 + v0 * tw) * rAt(v0), domeY + v0 * ch.domeH, cz + Math.sin(a0 + v0 * tw) * rAt(v0)];
        const p1: Point = [cx + Math.cos(a0 + v1 * tw) * rAt(v1), domeY + v1 * ch.domeH, cz + Math.sin(a0 + v1 * tw) * rAt(v1)];
        stripeParts.push(bar(p0, p1, 0.036, 0.036));
      }
    }
    bunch(ctx, ch.accentMat, stripeParts, 'crown', radialExplode);

    // Gilded Orthodox cross topping every onion dome
    goldCrowns.push(...orthodoxCross(cx, domeY + ch.domeH - 0.02, cz, 0.86));
  }

  // 4. Detached Southeast Pyramidal Tent Belfry (Колокольня)
  const bx = 2.38;
  const bz = 1.62;
  chapelBodies.push(
    box(0.88, 1.38, 0.88, bx, 0.81, bz),
    // Open belfry corner piers
    box(0.14, 0.52, 0.14, bx - 0.30, 1.76, bz - 0.30),
    box(0.14, 0.52, 0.14, bx + 0.30, 1.76, bz - 0.30),
    box(0.14, 0.52, 0.14, bx - 0.30, 1.76, bz + 0.30),
    box(0.14, 0.52, 0.14, bx + 0.30, 1.76, bz + 0.30),
  );
  chapelTrims.push(box(0.96, 0.08, 0.96, bx, 1.50, bz), box(0.92, 0.08, 0.92, bx, 2.02, bz));
  bunch(ctx, emeraldGlaze, [cylinder(0.46, 0.05, 1.24, bx, 2.06, bz, 8)], 'crown', [0.55, 1.25, 0.45]);
  goldCrowns.push(sculptedOnionDome(bx, 3.28, bz, 0.14, 0.28, 'smooth', 10), ...orthodoxCross(bx, 3.55, bz, 0.65));

  bunch(ctx, warmBrickMat, chapelBodies, 'structure', [0, 0.36, 0]);
  bunch(ctx, whiteTrimMat, chapelTrims, 'facade', [0, 0.52, 0]);
  bunch(ctx, darkRecessMat, chapelRecesses, 'facade', [0, 0.52, 0], 'recess');
  bunch(ctx, goldMat, goldCrowns, 'crown', [0, 1.95, 0], 'accent');
}

/* ============================================================================
 * 20. HAGIA SOPHIA (圣索菲亚大教堂 · Istanbul, Turkey)
 * Authentic 537 CE Byzantine pendentive-dome revolution + 4 Ottoman minarets:
 * - Monumental 31m Central Ribbed Dome perforated at its base by 40 arched
 *   clerestory windows with external radial buttress ribs.
 * - Cascading East & West Great Half-Domes flanked by paired Exedra Semidomes
 *   and polygonal Eastern Apse.
 * - North & South colossal arched tympanum window walls braced by massive
 *   stepped exterior masonry buttress piers.
 * - Four slender fluted Ottoman corner minarets with carved sherefe balconies,
 *   conical lead spires, and gilded crescent finials.
 * ============================================================================ */

function ribbedDome(
  cx: number,
  yBase: number,
  cz: number,
  radius: number,
  height: number,
  angleStart = 0,
  angleSweep = TAU,
  uSegs = 40,
): THREE.BufferGeometry {
  return gridSurface(uSegs, 12, (u, v) => {
    const a = angleStart + u * angleSweep;
    const phi = v * (Math.PI * 0.5);
    const r = Math.max(0.01, radius * Math.cos(phi));
    const y = height * Math.sin(phi);
    return [cx + Math.cos(a) * r, yBase + y, cz + Math.sin(a) * r];
  });
}

export function buildHagiaSophia(ctx: ArchitectureBuilderContext) {
  const rosePlasterMat = stone(ctx, 0xd8a88c, 0.78, 0.0, 'plaster');
  const ochreBandMat = stone(ctx, 0xc37f60, 0.80, 0.0, 'sandstone');
  const marbleTrimMat = stone(ctx, 0xe8dfd0, 0.54, 0.0, 'marble');
  const leadDomeMat = pbrMat(ctx, {
    color: 0x626972,
    roughness: 0.44,
    metalness: 0.62,
    surface: 'wroughtIron',
  });
  const minaretStoneMat = stone(ctx, 0xdcd3c3, 0.70, 0.0, 'masonry');
  const windowGlowMat = ctx.registerNightGlow(
    stone(ctx, 0x2a2726, 0.46, 0.0, 'architecturalGlass'),
    0xffca7a,
    1.18,
    0.05,
  );
  const goldFinialMat = pbrMat(ctx, {
    color: 0xe6bc54,
    roughness: 0.22,
    metalness: 0.94,
    surface: 'gildedMetal',
  });

  // 1. Stone Forecourt Plinth & Outer Basilica Massing
  bunch(ctx, marbleTrimMat, [box(7.2, 0.14, 6.2, 0, 0.07, 0)], 'foundation', [0, -0.35, 0]);

  const walls: THREE.BufferGeometry[] = [
    // Main rectangular basilica nave & side aisle hull (East-West along X, North-South along Z)
    box(4.85, 1.56, 4.15, 0, 0.92, 0),
    // Western double Narthex entrance block (-X)
    box(0.86, 1.34, 4.22, -2.72, 0.81, 0),
    // Projecting polygonal Eastern Apse (+X)
    cylinder(0.86, 0.84, 1.52, 2.52, 0.14, 0, 6),
    // Central raised square Pendentive Base carrying the great dome
    box(2.86, 0.94, 2.86, 0, 2.15, 0),
  ];
  // 4 Colossal Stepped Exterior Masonry Buttress Piers on North & South flanks (bracing dome thrust!)
  for (const zSign of [-1, 1]) {
    for (const xPos of [-1.25, 1.25]) {
      walls.push(
        box(0.56, 2.15, 0.68, xPos, 1.22, zSign * 2.26),
        box(0.48, 0.56, 0.48, xPos, 2.48, zSign * 2.12),
      );
    }
    // North & South colossal semicircular arched Tympanum Walls rising under the main dome arches
    const tympanum = relief(semicircularArch(2.58, 0.12, 1.66, 0, 20), 0.24)
      .translate(0, 0, zSign * 1.44 - (zSign > 0 ? 0.18 : 0.06));
    walls.push(tympanum);
  }

  // Horizontal Byzantine brick-and-plaster chromatic banding + marble cornices
  const bands: THREE.BufferGeometry[] = [
    box(4.92, 0.10, 4.22, 0, 0.88, 0),
    box(4.92, 0.10, 4.22, 0, 1.52, 0),
    box(2.94, 0.09, 2.94, 0, 2.60, 0),
  ];
  const windows: THREE.BufferGeometry[] = [];
  // Iconic tiered rows of Byzantine arched windows across North & South Tympanum walls (5 + 7 + 5!)
  for (const zSign of [-1, 1]) {
    const fz = zSign * 1.54;
    // Lower row (7 windows)
    for (let i = -3; i <= 3; i++) {
      windows.push(box(0.16, 0.36, 0.06, i * 0.31, 1.94, fz));
    }
    // Middle row (5 taller arched windows)
    for (let i = -2; i <= 2; i++) {
      windows.push(box(0.18, 0.40, 0.06, i * 0.36, 2.38, fz));
    }
    // Side aisle windows
    for (let i = -5; i <= 5; i++) {
      windows.push(
        box(0.16, 0.34, 0.06, i * 0.39, 0.62, zSign * 2.08),
        box(0.16, 0.34, 0.06, i * 0.39, 1.24, zSign * 2.08),
      );
    }
  }
  // Western Narthex entrance portal arches
  for (let i = -2; i <= 2; i++) {
    windows.push(box(0.06, 0.44, 0.24, -3.15, 0.56, i * 0.62));
    windows.push(box(0.06, 0.32, 0.20, -3.15, 1.18, i * 0.62));
  }

  bunch(ctx, rosePlasterMat, walls, 'structure', [0, 0.32, 0]);
  bunch(ctx, ochreBandMat, bands, 'facade', [0, 0.38, 0]);
  bunch(ctx, windowGlowMat, windows, 'facade', [0, 0.42, 0], 'recess');

  // 2. Central 31m Ribbed Pendentive Dome + Ring of 40 Clerestory Windows + Cascading Half-Domes!
  const domeDrumY = 2.60;
  const domeR = 1.38;
  const domeH = 1.12;
  const drumParts: THREE.BufferGeometry[] = [
    cylinder(domeR + 0.02, domeR, 0.36, 0, domeDrumY, 0, 40),
  ];
  const domeWindows: THREE.BufferGeometry[] = [];
  const leadParts: THREE.BufferGeometry[] = [
    // Main central lead-sheathed dome
    ribbedDome(0, domeDrumY + 0.32, 0, domeR, domeH, 0, TAU, 40),
    // Flat lead roof skirts covering the North/South side aisles & Western Narthex
    box(4.92, 0.08, 0.68, 0, 1.72, 1.75),
    box(4.92, 0.08, 0.68, 0, 1.72, -1.75),
    box(0.92, 0.08, 4.26, -2.72, 1.50, 0),
    // Eastern Apse lead semidome cap
    ribbedDome(2.52, 1.66, 0, 0.84, 0.56, -Math.PI * 0.5, Math.PI, 16),
  ];
  // 40 radial external rib buttresses + 40 luminous clerestory arched windows circling the dome base!
  for (let i = 0; i < 40; i++) {
    const a = (i * TAU) / 40;
    const am = ((i + 0.5) * TAU) / 40;
    drumParts.push(box(0.055, 0.38, 0.14, 0, domeDrumY + 0.19, domeR + 0.04).rotateY(a));
    domeWindows.push(box(0.085, 0.24, 0.05, 0, domeDrumY + 0.18, domeR + 0.015).rotateY(am));
    // External radial lead dome ribs curving to crown
    if (i % 2 === 0) {
      for (let s = 0; s < 5; s++) {
        const phi0 = (s / 5) * (Math.PI * 0.48);
        const phi1 = ((s + 1) / 5) * (Math.PI * 0.48);
        leadParts.push(
          bar(
            [Math.cos(a) * (domeR + 0.015) * Math.cos(phi0), domeDrumY + 0.32 + domeH * Math.sin(phi0), Math.sin(a) * (domeR + 0.015) * Math.cos(phi0)],
            [Math.cos(a) * (domeR + 0.015) * Math.cos(phi1), domeDrumY + 0.32 + domeH * Math.sin(phi1), Math.sin(a) * (domeR + 0.015) * Math.cos(phi1)],
            0.028,
            0.028,
          ),
        );
      }
    }
  }
  // Cascading East (+X) & West (-X) Great Half-Domes + Paired Exedra Semidomes!
  for (const xSign of [-1, 1]) {
    const hdX = xSign * 1.18;
    const aStart = xSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    leadParts.push(ribbedDome(hdX, 1.98, 0, 1.18, 0.90, aStart, Math.PI, 24));
    drumParts.push(cylinder(1.18, 1.18, 0.32, hdX, 1.66, 0, 24));
    // Paired smaller Exedra Semidomes flanking each Great Half-Dome
    for (const zSign of [-1, 1]) {
      const exX = xSign * 1.88;
      const exZ = zSign * 1.06;
      drumParts.push(cylinder(0.56, 0.56, 0.48, exX, 1.48, exZ, 16));
      leadParts.push(ribbedDome(exX, 1.96, exZ, 0.56, 0.42, 0, TAU, 16));
    }
  }

  const goldFinials: THREE.BufferGeometry[] = [
    // Main dome gilded Alem crescent finial
    lathe([[0.08, 0], [0.055, 0.12], [0.08, 0.22], [0.025, 0.36], [0.012, 0.48]], 0, domeDrumY + 0.32 + domeH - 0.02, 0, 14),
    new THREE.TorusGeometry(0.085, 0.018, 8, 18, Math.PI * 1.45).rotateZ(Math.PI * 0.78).translate(0, domeDrumY + 0.32 + domeH + 0.48, 0),
  ];

  bunch(ctx, rosePlasterMat, drumParts, 'facade', [0, 1.15, 0]);
  bunch(ctx, windowGlowMat, domeWindows, 'facade', [0, 1.15, 0], 'recess');
  bunch(ctx, leadDomeMat, leadParts, 'crown', [0, 1.68, 0], 'dark');

  // 3. Four Slender Fluted Ottoman Corner Minarets (SE & SW taller w/ 3 balconies; NE & NW w/ 2 balconies!)
  const minarets: Array<{ x: number; z: number; h: number; balconies: number }> = [
    { x: 2.95, z: 2.48, h: 4.18, balconies: 3 },
    { x: -2.95, z: 2.48, h: 4.14, balconies: 3 },
    { x: 2.95, z: -2.48, h: 3.92, balconies: 2 },
    { x: -2.95, z: -2.48, h: 3.88, balconies: 2 },
  ];
  const minStone: THREE.BufferGeometry[] = [];
  const minCones: THREE.BufferGeometry[] = [];

  for (const m of minarets) {
    // Square masonry plinth + chamfered octagonal transition + tall fluted cylindrical shaft
    minStone.push(
      box(0.54, 0.96, 0.54, m.x, 0.62, m.z),
      cylinder(0.32, 0.23, 0.36, m.x, 1.10, m.z, 8),
      cylinder(0.21, 0.175, m.h - 1.46, m.x, 1.46, m.z, 16),
    );
    // Carved projecting stone Sherefe (şerefe) balconies with stalactite corbels
    for (let b = 0; b < m.balconies; b++) {
      const by = 2.05 + b * ((m.h - 2.38) / Math.max(1, m.balconies - 0.3));
      minStone.push(
        cylinder(0.20, 0.30, 0.12, m.x, by, m.z, 16),
        cylinder(0.30, 0.30, 0.11, m.x, by + 0.12, m.z, 16),
      );
    }
    // Tall dark-lead Ottoman pencil-point conical spire + gilded finial!
    minCones.push(cylinder(0.18, 0.015, 0.98, m.x, m.h, m.z, 16));
    goldFinials.push(
      cylinder(0.018, 0.008, 0.34, m.x, m.h + 0.94, m.z, 8),
      sphere(0.036, m.x, m.h + 1.06, m.z, 10, 8),
      sphere(0.026, m.x, m.h + 1.18, m.z, 10, 8),
    );
  }
  bunch(ctx, minaretStoneMat, minStone, 'structure', [0, 0.58, 0]);
  bunch(ctx, leadDomeMat, minCones, 'crown', [0, 1.45, 0], 'dark');
  bunch(ctx, goldFinialMat, goldFinials, 'crown', [0, 1.92, 0], 'accent');
}

/* ============================================================================
 * 21. NEUSCHWANSTEIN CASTLE (新天鹅堡 · Schwangau, Bavaria, Germany)
 * Authentic 1886 Romantic Romanesque-Revival alpine castle perched on a cliff crag:
 * - Sculpted rocky Bavarian limestone mountain crag pedestal.
 * - Bright red-brick & sandstone East Gatehouse (Torbau) with stepped gable.
 * - Long upper courtyard enclosed by Knights' House (North) & Bower (South) +
 *   the bold 45m Square Observation Tower (Viereckturm).
 * - Towering pale white Bavarian limestone Palas (Main Palace) with twin steep
 *   dark-slate roofs, double-tiered Romanesque arched loggia balconies, corner
 *   oriel turrets, towering 65m conical North Tower & South Staircase Turret!
 * ============================================================================ */

export function buildNeuschwanstein(ctx: ArchitectureBuilderContext) {
  const cragMat = stone(ctx, 0x676a6b, 0.94, 0.0, 'sandstone');
  const cragLightMat = stone(ctx, 0x80837e, 0.92, 0.0, 'sandstone');
  const limestoneMat = stone(ctx, 0xebe6db, 0.66, 0.0, 'marble');
  const trimStoneMat = stone(ctx, 0xd4cbb9, 0.74, 0.0, 'masonry');
  const redBrickMat = stone(ctx, 0xa83e32, 0.80, 0.0, 'masonry');
  const slateRoofMat = pbrMat(ctx, {
    color: 0x2f3b48,
    roughness: 0.48,
    metalness: 0.14,
    surface: 'masonry',
  });
  const windowGlowMat = ctx.registerNightGlow(
    stone(ctx, 0x1e252e, 0.36, 0.0, 'architecturalGlass'),
    0xffca7a,
    1.15,
    0.04,
  );
  const copperGoldMat = pbrMat(ctx, {
    color: 0xdca94a,
    roughness: 0.24,
    metalness: 0.90,
    surface: 'gildedMetal',
  });

  // Helper for steep pitched Bavarian alpine slate gable roof along X or Z
  const addPitchedRoof = (
    target: THREE.BufferGeometry[],
    gableTarget: THREE.BufferGeometry[],
    cx: number,
    yBase: number,
    cz: number,
    lenX: number,
    spanZ: number,
    h: number,
    alongX = true,
  ) => {
    const tri: Plan[] = [
      [-spanZ / 2 - 0.05, 0],
      [spanZ / 2 + 0.05, 0],
      [0, h],
    ];
    const gRoof = relief(tri, lenX + 0.08).translate(0, yBase, -(lenX + 0.08) / 2);
    if (alongX) gRoof.rotateY(Math.PI / 2);
    gRoof.translate(cx, 0, cz);
    target.push(gRoof);

    // Crisp masonry gable walls flush just inside roof ends
    const gTri: Plan[] = [
      [-spanZ / 2 + 0.01, 0],
      [spanZ / 2 - 0.01, 0],
      [0, h - 0.03],
    ];
    for (const end of [-1, 1]) {
      const gw = relief(gTri, 0.05).translate(0, yBase, end * (lenX / 2 - 0.03) - 0.025);
      if (alongX) gw.rotateY(Math.PI / 2);
      gw.translate(cx, 0, cz);
      gableTarget.push(gw);
    }
  };

  // 1. Sculpted Alpine Rocky Limestone Crag (Pöllat Ridge)
  const crags: THREE.BufferGeometry[] = [];
  const cragTiers: Array<[number, number, number, number, number, number]> = [
    [0.0, 0.0, 7.6, 3.6, 0.0, 0.62],
    [-0.25, 0.0, 6.7, 2.9, 0.56, 0.56],
    [-0.55, 0.0, 5.4, 2.25, 1.06, 0.34],
  ];
  for (const [cx, cz, w, d, y0, h] of cragTiers) {
    const bot: Plan[] = [
      [cx - w / 2, cz - d / 2],
      [cx + w / 2, cz - d / 2],
      [cx + w / 2, cz + d / 2],
      [cx - w / 2, cz + d / 2],
    ];
    const top: Plan[] = [
      [cx - w * 0.43, cz - d * 0.42],
      [cx + w * 0.43, cz - d * 0.42],
      [cx + w * 0.43, cz + d * 0.42],
      [cx - w * 0.43, cz + d * 0.42],
    ];
    crags.push(loftPlans(bot, top, y0, y0 + h), footprint(top, y0 + h - 0.02, 0.03));
  }
  const cragAccents: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    cragAccents.push(
      cylinder(0.32 + (i % 3) * 0.14, 0.12, 0.68 + (i % 4) * 0.16, Math.cos(a) * 3.1, 0, Math.sin(a) * 1.35, 6),
    );
  }
  bunch(ctx, cragMat, crags, 'foundation', [0, -0.45, 0]);
  bunch(ctx, cragLightMat, cragAccents, 'foundation', [0, -0.40, 0]);

  const whiteWalls: THREE.BufferGeometry[] = [];
  const trimStone: THREE.BufferGeometry[] = [];
  const brickWalls: THREE.BufferGeometry[] = [];
  const slateRoofs: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const finials: THREE.BufferGeometry[] = [];

  // 2. Iconic Bright Red-Brick East Gatehouse (Torbau, +X = +2.35) + Entry Bridge Ramp
  brickWalls.push(
    box(1.18, 0.88, 1.34, 2.32, 1.56, 0.06),
    // Stepped red-brick entrance facade wing
    box(0.42, 1.15, 0.92, 2.86, 1.66, 0.06),
  );
  trimStone.push(
    // Pale sandstone ground plinth of Gatehouse & arched gateway surround
    box(1.26, 0.42, 1.40, 2.32, 1.06, 0.06),
    box(0.88, 0.24, 0.48, 3.22, 1.02, 0.06),
  );
  windows.push(box(0.08, 0.34, 0.26, 3.08, 1.32, 0.06));
  addPitchedRoof(slateRoofs, brickWalls, 2.32, 2.00, 0.06, 1.18, 1.34, 0.56, true);
  // Small corner watch turret on Gatehouse
  brickWalls.push(cylinder(0.16, 0.16, 1.24, 2.92, 1.12, 0.62, 14));
  slateRoofs.push(cylinder(0.20, 0.015, 0.52, 2.92, 2.36, 0.62, 14));

  // 3. Courtyard Enclosure: Knights' House (North -Z), Bower (South +Z) & 45m Square Tower (Viereckturm)
  whiteWalls.push(
    // Knights' House (North wing along -Z)
    box(2.12, 0.86, 0.56, 0.72, 1.62, -0.62),
    // Bower / Kemenate (South wing along +Z)
    box(1.88, 0.72, 0.50, 0.82, 1.52, 0.62),
    // High curtain wall linking courtyard & Palas
    box(2.15, 0.45, 0.16, 0.78, 1.36, 0.0),
    // Bold 45m Square Tower (Viereckturm) rising on South courtyard flank!
    box(0.68, 2.15, 0.68, 1.56, 2.18, 0.76),
    // Overhanging upper timber-stone observation gallery box
    box(0.82, 0.34, 0.82, 1.56, 3.38, 0.76),
  );
  trimStone.push(box(0.76, 0.08, 0.76, 1.56, 3.20, 0.76));
  addPitchedRoof(slateRoofs, whiteWalls, 0.72, 2.05, -0.62, 2.12, 0.56, 0.38, true);
  addPitchedRoof(slateRoofs, whiteWalls, 0.82, 1.88, 0.62, 1.88, 0.50, 0.34, true);
  // Square Tower steep hipped roof
  slateRoofs.push(
    cylinder(0.58, 0.06, 0.58, 0, 0, 0, 4).rotateY(Math.PI / 4).translate(1.56, 3.55, 0.76),
  );
  finials.push(cylinder(0.015, 0.008, 0.24, 1.56, 4.10, 0.76, 8));
  // Romanesque slit windows & upper observation arcade on the 45m Square Tower (Viereckturm)
  for (const wy of [1.85, 2.38, 2.86]) {
    windows.push(
      box(0.10, 0.19, 0.05, 1.56, wy, 1.11),
      box(0.05, 0.19, 0.10, 1.91, wy, 0.76),
      box(0.10, 0.19, 0.05, 1.56, wy, 0.41),
    );
  }
  for (let k = -1; k <= 1; k++) {
    windows.push(
      box(0.11, 0.16, 0.05, 1.56 + k * 0.20, 3.38, 1.18),
      box(0.05, 0.16, 0.11, 1.98, 3.38, 0.76 + k * 0.20),
    );
  }
  // Courtyard Bower & Knights' House + Red-Brick Gatehouse rhythmic Romanesque windows
  for (let c = 0; c < 4; c++) {
    windows.push(
      box(0.12, 0.18, 0.05, 0.20 + c * 0.34, 1.58, 0.88),
      box(0.12, 0.18, 0.05, 0.15 + c * 0.38, 1.68, -0.91),
    );
  }
  for (let g = 0; g < 3; g++) {
    windows.push(
      box(0.12, 0.18, 0.05, 1.98 + g * 0.34, 1.72, 0.74),
      box(0.12, 0.18, 0.05, 1.98 + g * 0.34, 1.72, -0.62),
    );
  }

  // 4. Towering White Bavarian Limestone PALAS (Main Royal Palace, West -X)
  // Twin parallel 5-story halls (South Palas & North Palas) joined at an authentic stepped royal massing!
  whiteWalls.push(
    box(2.38, 1.72, 1.06, -1.35, 2.18, 0.34),  // South Palas (Throne Hall & Royal Apartments)
    box(2.12, 1.58, 0.96, -1.25, 2.11, -0.44), // North Palas (Singers' Hall)
    // Iconic projecting Western 2-story Romanesque Arched Loggia Bay (West Cliff Balcony!)
    box(0.56, 1.58, 1.24, -2.62, 2.12, 0.08),
  );
  // Double-tiered Romanesque arched loggia openings & rhythmic Biforien windows across Palas
  for (let row = 0; row < 4; row++) {
    const wy = 1.56 + row * 0.34;
    for (let col = 0; col < 6; col++) {
      const wx = -2.28 + col * 0.37;
      windows.push(
        box(0.14, 0.20, 0.05, wx, wy, 0.88),
        box(0.14, 0.20, 0.05, wx, wy, -0.93),
      );
    }
  }
  // West cliff double loggia arches
  for (const ly of [2.15, 2.55]) {
    for (let k = -1; k <= 1; k++) {
      windows.push(box(0.08, 0.28, 0.20, -2.90, ly, 0.08 + k * 0.30));
    }
  }
  // Twin steeply-pitched dark-slate Bavarian roofs crowning the Palas + golden ridge cresting!
  addPitchedRoof(slateRoofs, whiteWalls, -1.35, 3.04, 0.34, 2.38, 1.06, 0.88, true);
  addPitchedRoof(slateRoofs, whiteWalls, -1.25, 2.90, -0.44, 2.12, 0.96, 0.78, true);
  finials.push(
    box(2.34, 0.05, 0.03, -1.35, 3.94, 0.34),
    cylinder(0.014, 0.008, 0.26, -2.52, 3.92, 0.34, 8),
    cylinder(0.014, 0.008, 0.26, -0.18, 3.92, 0.34, 8),
  );

  // 5. Iconic Soaring Cylindrical Towers & Corner Oriel Turrets!
  const turrets: Array<{ x: number; z: number; y0: number; r: number; h: number; spireH: number; dormers: boolean }> = [
    // 65m Tallest Slender North Cylindrical Tower (signature Neuschwanstein needle silhouette!)
    { x: -1.96, z: -0.98, y0: 1.18, r: 0.32, h: 2.48, spireH: 1.06, dormers: true },
    // Tall South Cylindrical Staircase Tower rising cleanly on South Palas cliff!
    { x: -1.82, z: 0.96, y0: 1.18, r: 0.34, h: 2.15, spireH: 0.88, dormers: true },
    // Western Cliff Corner Oriel Turrets (Erker)
    { x: -2.86, z: 0.68, y0: 1.65, r: 0.19, h: 1.42, spireH: 0.56, dormers: false },
    { x: -2.86, z: -0.52, y0: 1.65, r: 0.19, h: 1.42, spireH: 0.56, dormers: false },
    // East Palas Courtyard Staircase Turret
    { x: -0.22, z: 0.86, y0: 1.24, r: 0.23, h: 1.78, spireH: 0.64, dormers: false },
  ];

  for (const t of turrets) {
    whiteWalls.push(
      cylinder(t.r, t.r * 0.96, t.h, t.x, t.y0, t.z, 18),
      // Projecting corbeled turret watch-crown
      cylinder(t.r * 0.96, t.r * 1.14, 0.16, t.x, t.y0 + t.h - 0.16, t.z, 18),
      cylinder(t.r * 1.14, t.r * 1.14, 0.22, t.x, t.y0 + t.h, t.z, 18),
    );
    // Steep alpine conical slate spire
    slateRoofs.push(cylinder(t.r * 1.20, 0.015, t.spireH, t.x, t.y0 + t.h + 0.22, t.z, 18));
    finials.push(
      cylinder(0.014, 0.006, 0.26, t.x, t.y0 + t.h + 0.22 + t.spireH - 0.02, t.z, 8),
      sphere(0.028, t.x, t.y0 + t.h + 0.22 + t.spireH + 0.14, t.z, 8, 6),
    );
    // Ring of tiny pointed dormer windows around the main conical spires
    if (t.dormers) {
      for (let d = 0; d < 6; d++) {
        const a = (d * TAU) / 6;
        const dx = t.x + Math.cos(a) * t.r * 1.02;
        const dz = t.z + Math.sin(a) * t.r * 1.02;
        windows.push(box(0.06, 0.11, 0.06, dx, t.y0 + t.h + 0.11, dz));
        slateRoofs.push(cylinder(0.06, 0.008, 0.18, dx, t.y0 + t.h + 0.22, dz, 6));
      }
    }
  }

  bunch(ctx, limestoneMat, whiteWalls, 'structure', [0, 0.42, 0]);
  bunch(ctx, trimStoneMat, trimStone, 'structure', [0, 0.25, 0]);
  bunch(ctx, redBrickMat, brickWalls, 'facade', [0.55, 0.48, 0]);
  bunch(ctx, windowGlowMat, windows, 'facade', [0, 0.45, 0], 'recess');
  bunch(ctx, slateRoofMat, slateRoofs, 'crown', [0, 1.38, 0], 'dark');
  bunch(ctx, copperGoldMat, finials, 'crown', [0, 1.72, 0], 'accent');
}

/* ============================================================================
 * 22. HUNGARIAN PARLIAMENT BUILDING (匈牙利国会大厦 · Budapest, Hungary)
 * Authentic 1904 Imre Steindl Neo-Gothic lakeside masterpiece along the Danube:
 * - Strict bilateral symmetry (268m long × 96m high) overlooking Danube water.
 * - Soaring Central 16-Sided Ribbed Neo-Gothic Renaissance Dome surrounded by
 *   16 flying buttress pinnacles, clerestory lancets & gilded spire crown.
 * - Symmetrical Twin Assembly Hall Wings (North & South) with steep crimson
 *   roofs, flanking corner Gothic spires & dense limestone pinnacle skyline.
 * - Pointed Gothic riverside arcades & ceremonial central embankment pavilion.
 * ============================================================================ */

export function buildHungarianParliament(ctx: ArchitectureBuilderContext) {
  const limestoneMat = stone(ctx, 0xe8e0cf, 0.66, 0.0, 'marble');
  const warmStoneMat = stone(ctx, 0xd4cab5, 0.76, 0.0, 'masonry');
  const crimsonRoofMat = pbrMat(ctx, {
    color: 0x8f2d26,
    roughness: 0.46,
    metalness: 0.04,
    surface: 'glazedCeramic',
    clearcoat: 0.36,
    clearcoatRoughness: 0.38,
  });
  const domeSlateMat = pbrMat(ctx, {
    color: 0x454a54,
    roughness: 0.42,
    metalness: 0.48,
    surface: 'wroughtIron',
  });
  const windowGlowMat = ctx.registerNightGlow(
    stone(ctx, 0x26282e, 0.36, 0.0, 'architecturalGlass'),
    0xffc970,
    1.25,
    0.05,
  );
  const goldMat = pbrMat(ctx, {
    color: 0xe4b84d,
    roughness: 0.22,
    metalness: 0.92,
    surface: 'gildedMetal',
  });
  const danubeMat = pbrMat(ctx, {
    color: 0x1a3848,
    roughness: 0.08,
    metalness: 0.05,
    surface: 'water',
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // 1. Danube Riverfront Embankment Promenade & Shimmering River Edge (+Z front)
  bunch(ctx, warmStoneMat, [
    box(9.2, 0.14, 3.15, 0, 0.07, -0.08),
    box(9.2, 0.12, 0.34, 0, 0.16, 1.38),
  ], 'foundation', [0, -0.35, 0]);
  bunch(ctx, danubeMat, [box(9.2, 0.03, 0.85, 0, 0.02, 1.92)], 'foundation', [0, -0.40, 0.25], 'glazing');

  const bodyStone: THREE.BufferGeometry[] = [];
  const trimStone: THREE.BufferGeometry[] = [];
  const redRoofs: THREE.BufferGeometry[] = [];
  const windows: THREE.BufferGeometry[] = [];
  const goldAccents: THREE.BufferGeometry[] = [];

  // 2. Main Symmetrical Neo-Gothic Palatial Wings (4-story riverside facade, x = -4.2..+4.2)
  bodyStone.push(
    // Long continuous main palace range
    box(8.30, 0.92, 1.65, 0, 0.60, -0.05),
    // Projecting Central Ceremonial River Pavilion beneath the Great Dome
    box(1.76, 1.18, 2.28, 0, 0.73, -0.05),
    // Projecting Outer End Pavilions (far North & South wings)
    box(1.18, 1.04, 2.15, -3.72, 0.66, -0.05),
    box(1.18, 1.04, 2.15, 3.72, 0.66, -0.05),
  );
  // Twin Symmetrical Assembly Chamber Wings (House of Magnates & House of Representatives, ±1.92)
  for (const side of [-1, 1]) {
    const ax = side * 1.96;
    bodyStone.push(
      box(1.48, 1.24, 2.12, ax, 0.76, -0.05),
    );
    // Steep crimson mansard-gabled roof crowning each Assembly Chamber
    const aRoof: Plan[] = [
      [-1.08, 0],
      [1.08, 0],
      [0.64, 0.56],
      [-0.64, 0.56],
    ];
    redRoofs.push(
      relief(aRoof, 1.44).rotateY(Math.PI / 2).translate(ax - 0.72, 1.38, -0.05),
    );
    goldAccents.push(box(1.36, 0.045, 0.04, ax, 1.96, -0.05));

    // Four tall Gothic corner spire-turrets framing each Assembly Chamber!
    for (const dx of [-0.72, 0.72]) {
      for (const dz of [-1.02, 1.02]) {
        bodyStone.push(
          box(0.16, 1.56, 0.16, ax + dx, 0.92, -0.05 + dz),
          cylinder(0.11, 0.015, 0.66, ax + dx, 1.70, -0.05 + dz, 8),
        );
        goldAccents.push(cylinder(0.012, 0.006, 0.14, ax + dx, 2.34, -0.05 + dz, 6));
      }
    }

    // Steep crimson hipped roofs over the long gallery spans & outer end pavilions
    const gRoof: Plan[] = [
      [-0.84, 0],
      [0.84, 0],
      [0.42, 0.42],
      [-0.42, 0.42],
    ];
    redRoofs.push(
      relief(gRoof, 1.05).rotateY(Math.PI / 2).translate(side * 2.95 - 0.525, 1.06, -0.05),
      relief(gRoof, 0.66).rotateY(Math.PI / 2).translate(side * 1.05 - 0.33, 1.06, -0.05),
      // End pavilion steep roof
      relief([[-1.10, 0], [1.10, 0], [0.58, 0.48], [-0.58, 0.48]], 1.16)
        .rotateY(Math.PI / 2)
        .translate(side * 3.72 - 0.58, 1.18, -0.05),
    );
  }

  // Rhythmic Neo-Gothic riverside pointed-arch loggia, tall lancet windows & iconic roofline Pinnacle Forest!
  const bayCount = 30;
  for (let i = 0; i <= bayCount; i++) {
    const bx = -4.08 + (i / bayCount) * 8.16;
    const isEnd = Math.abs(bx) > 3.12;
    const isAssembly = Math.abs(Math.abs(bx) - 1.96) < 0.74;
    const isCenter = Math.abs(bx) < 0.86;
    const zFront = isCenter ? 1.10 : isEnd || isAssembly ? 1.02 : 0.78;
    const zBack = -0.05 - (zFront + 0.05);
    const topY = isCenter ? 1.32 : isAssembly ? 1.38 : isEnd ? 1.18 : 1.06;

    for (const fz of [zFront, zBack]) {
      // Gothic vertical buttress pier + pointed limestone pinnacle soaring above parapet!
      trimStone.push(
        box(0.068, topY - 0.14, 0.085, bx, 0.14 + (topY - 0.14) / 2, fz),
        cylinder(0.048, 0.008, 0.38, bx, topY, fz, 6),
      );
      if (i < bayCount) {
        const wx = bx + 8.16 / bayCount / 2;
        windows.push(
          box(0.14, 0.24, 0.05, wx, 0.40, fz),
          box(0.14, 0.34, 0.05, wx, 0.78, fz),
        );
      }
    }
  }
  // Two iconic tall outer Gothic flanking spires beside the Central Dome Pavilion
  for (const side of [-1, 1]) {
    const sx = side * 0.94;
    for (const sz of [-1.06, 1.06]) {
      bodyStone.push(
        box(0.20, 1.72, 0.20, sx, 1.00, sz),
        cylinder(0.13, 0.015, 0.86, sx, 1.86, sz, 8),
      );
      goldAccents.push(cylinder(0.014, 0.006, 0.18, sx, 2.70, sz, 6));
    }
  }

  // 3. Soaring 96m Central 16-Sided Ribbed Neo-Gothic Renaissance Dome (y = 1.32..3.68)!
  const drumY = 1.32;
  const domeBaseY = 2.04;
  const domeStone: THREE.BufferGeometry[] = [
    // Square-to-16-sided grand crossing podium + tall clerestory drum
    box(1.62, 0.24, 1.62, 0, drumY + 0.12, -0.05),
    cylinder(0.76, 0.74, 0.56, 0, drumY + 0.20, -0.05, 16),
    cylinder(0.80, 0.78, 0.08, 0, domeBaseY - 0.04, -0.05, 16),
    // Ornate Gothic lantern cupola atop the 16-ribbed dome
    cylinder(0.18, 0.16, 0.34, 0, 2.98, -0.05, 12),
  ];
  const domeRibsAndShell: THREE.BufferGeometry[] = [
    // Steeply pointed 16-faceted Neo-Gothic Revival ribbed dome profile
    lathe(
      [
        [0.74, 0.0],
        [0.71, 0.18],
        [0.64, 0.38],
        [0.52, 0.58],
        [0.36, 0.76],
        [0.19, 0.94],
      ],
      0,
      domeBaseY,
      -0.05,
      16,
    ),
    // Steep lantern spire cone
    cylinder(0.17, 0.014, 0.42, 0, 3.30, -0.05, 12),
  ];
  const domeWindows: THREE.BufferGeometry[] = [];
  // 16 Iconic Flying Buttress Pinnacles & Clerestory Windows encircling the central dome drum!
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    const am = ((i + 0.5) * TAU) / 16;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    domeStone.push(
      box(0.08, 0.66, 0.16, 0, 0, 0)
        .rotateY(-a + Math.PI / 2)
        .translate(ca * 0.82, drumY + 0.52, -0.05 + sa * 0.82),
      cylinder(0.055, 0.008, 0.44, ca * 0.84, domeBaseY + 0.06, -0.05 + sa * 0.84, 6),
    );
    domeWindows.push(
      box(0.11, 0.34, 0.06, 0, drumY + 0.48, 0.76).rotateY(am).translate(0, 0, -0.05),
    );
    // Raised Gothic vertical ribs climbing up all 16 seams of the dome!
    const ribPts: Array<[number, number]> = [
      [0.76, 0.0],
      [0.66, 0.38],
      [0.44, 0.68],
      [0.20, 0.94],
    ];
    for (let s = 0; s < ribPts.length - 1; s++) {
      const [r0, h0] = ribPts[s];
      const [r1, h1] = ribPts[s + 1];
      domeStone.push(
        bar([ca * r0, domeBaseY + h0, -0.05 + sa * r0], [ca * r1, domeBaseY + h1, -0.05 + sa * r1], 0.028, 0.032),
      );
    }
  }
  // Golden crowning finial spire
  goldAccents.push(
    cylinder(0.018, 0.006, 0.28, 0, 3.68, -0.05, 8),
    sphere(0.036, 0, 3.80, -0.05, 10, 8),
  );

  bunch(ctx, limestoneMat, bodyStone, 'structure', [0, 0.35, 0]);
  bunch(ctx, warmStoneMat, trimStone, 'facade', [0, 0.42, 0]);
  bunch(ctx, windowGlowMat, [...windows, ...domeWindows], 'facade', [0, 0.46, 0], 'recess');
  bunch(ctx, crimsonRoofMat, redRoofs, 'facade', [0, 0.92, 0]);
  bunch(ctx, limestoneMat, domeStone, 'crown', [0, 1.48, 0]);
  bunch(ctx, domeSlateMat, domeRibsAndShell, 'crown', [0, 1.68, 0], 'dark');
  bunch(ctx, goldMat, goldAccents, 'crown', [0, 1.88, 0], 'accent');
}
