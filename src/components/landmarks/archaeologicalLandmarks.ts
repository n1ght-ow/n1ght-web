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
  redentedCruciformPlan,
  relief,
  rotate,
  roundedRectPlan,
  sphere,
  stone,
  variation,
  type Plan,
  type Point,
} from './architecturalGeometry';

const FACINGS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const TAU = Math.PI * 2;

export function buildChichenItza(ctx: ArchitectureBuilderContext) {
  // Yucatan warm-gray weathered limestone + slightly darker carved tablero recesses + grassy plaza apron.
  const limestone = [0xc2b9a2, 0xc8bfa8, 0xb2a891, 0xccc3ad].map((color) => stone(ctx, color, 0.90, 0.0, 'masonry'));
  const corniceStone = stone(ctx, 0xd1c8b2, 0.84, 0.0, 'masonry');
  const tableroRecess = stone(ctx, 0x948b76, 0.92, 0.0, 'masonry');
  const darkInterior = stone(ctx, 0x3b352c, 0.92, 0.0, 'masonry');
  const plaza = stone(ctx, 0x868a6d, 0.95, 0.0, 'sandstone');

  // Authentic El Castillo proportions: 55.3m square × 24m 9-tier pyramid + 6m upper temple = 30m total.
  const baseWidth = 6.50;
  const baseY = 0.085;
  const pyramidH = 2.86;
  const tierH = pyramidH / 9;
  const topWidth = 2.18;

  bunch(
    ctx,
    plaza,
    [
      footprint(
        [
          [-3.74, -3.68],
          [3.68, -3.62],
          [3.78, 3.58],
          [-3.60, 3.74],
        ],
        0,
        baseY,
      ),
    ],
    'foundation',
  );

  // 1. NINE AUTHENTIC BATTERED (~73° SLOPED) MAYA TERRACES WITH ROUNDED CORNERS + RECESSED TABLERO COFFER PANELS!
  const stairHalfW = 0.65;
  for (let tier = 0; tier < 9; tier++) {
    const y0 = baseY + tier * tierH;
    const y1 = y0 + tierH;
    const wBot = THREE.MathUtils.lerp(baseWidth, topWidth + 0.42, tier / 9);
    // ~73° inward batter on each terrace face
    const batter = tierH * 0.30;
    const wTop = wBot - batter * 2;
    const cornerR = 0.16 - tier * 0.006;

    const botPlan = roundedRectPlan(wBot, wBot, cornerR, 4);
    const topPlan = roundedRectPlan(wTop, wTop, cornerR * 0.88, 4);
    // Projecting upper & lower Maya apron cornice bands
    const corniceBot = roundedRectPlan(wTop + 0.08, wTop + 0.08, cornerR * 0.9, 4);
    const corniceTop = roundedRectPlan(wTop + 0.05, wTop + 0.05, cornerR * 0.88, 4);

    const tierShell: THREE.BufferGeometry[] = [
      // Smooth battered Maya terrace body
      loftPlans(botPlan, topPlan, y0, y1 - 0.045),
      // Top flat terrace deck
      footprint(topPlan, y1 - 0.055, 0.055),
    ];
    const cornices: THREE.BufferGeometry[] = [
      // Lower molding plinth + projecting upper apron cornice band
      footprint(botPlan, y0, 0.036),
      loftPlans(corniceBot, corniceTop, y1 - 0.068, y1 - 0.008),
    ];
    const tableros: THREE.BufferGeometry[] = [];
    const frames: THREE.BufferGeometry[] = [];

    // Signature Maya Recessed Rectangular Tablero Coffer Panels on every side of all 9 terraces!
    const slopeTilt = -Math.atan2(batter, tierH - 0.045);
    const midHalf = (wBot + wTop) * 0.25;
    const panelY = y0 + tierH * 0.48;
    const usableHalf = midHalf - cornerR - 0.08;

    for (const a of FACINGS) {
      for (const sideSign of [-1, 1]) {
        const spanStart = stairHalfW + 0.08;
        const spanEnd = usableHalf;
        if (spanEnd <= spanStart + 0.12) continue;
        const span = spanEnd - spanStart;
        const panelCount = Math.max(1, Math.round(span / 0.54));
        const pw = span / panelCount;
        for (let p = 0; p < panelCount; p++) {
          const cx = sideSign * (spanStart + (p + 0.5) * pw);
          // Recessed dark-shaded rectangular coffer panel tilted to match the 73° wall batter
          tableros.push(
            box(pw * 0.78, tierH * 0.44, 0.024, 0, 0, 0)
              .rotateX(slopeTilt)
              .translate(cx, panelY, midHalf - 0.004)
              .rotateY(a),
          );
          // Raised limestone frame strips above & below each tablero panel
          frames.push(
            box(pw * 0.86, 0.022, 0.036, 0, 0, 0)
              .rotateX(slopeTilt)
              .translate(cx, panelY + tierH * 0.24, midHalf + 0.004)
              .rotateY(a),
            box(pw * 0.86, 0.022, 0.036, 0, 0, 0)
              .rotateX(slopeTilt)
              .translate(cx, panelY - tierH * 0.24, midHalf + 0.008)
              .rotateY(a),
          );
        }
      }
    }

    const lift: Point = [0, 0.16 + tier * 0.20, 0];
    bunch(ctx, limestone[tier % limestone.length], tierShell, 'structure', lift);
    bunch(ctx, corniceStone, [...cornices, ...frames], 'facade', lift);
    bunch(ctx, tableroRecess, tableros, 'facade', lift, 'recess');
  }

  // 2. FOUR AXIAL 91-STEP STEEP STAIRWAYS + SMOOTH ALFARDAS + SCULPTED MAYA KUKULCÁN FEATHERED SERPENT HEADS!
  for (const [side, a] of FACINGS.entries()) {
    const treads: THREE.BufferGeometry[][] = [[], []];
    const startZ = 3.44;
    const endZ = 1.08;
    const count = 91;
    const run = (startZ - endZ) / count;
    const rise = pyramidH / count;
    for (let n = 0; n < count; n++) {
      const z = startZ - (n + 0.5) * run;
      const h = (n + 1) * rise;
      treads[Math.floor(variation(n * 17 + side * 41) * 2)].push(
        box(0.98, h, run + 0.003, 0, baseY + h / 2, z).rotateY(a),
      );
    }
    const balustrades: THREE.BufferGeometry[] = [];
    const serpentDetails: THREE.BufferGeometry[] = [];
    for (const x of [-0.57, 0.57]) {
      const alfardaProfile: Plan[] = [
        [endZ - 0.04, baseY],
        [startZ + 0.04, baseY],
        [startZ + 0.04, baseY + 0.16],
        [endZ - 0.04, baseY + pyramidH + 0.08],
      ];
      balustrades.push(
        relief(alfardaProfile, 0.16)
          .rotateY(-Math.PI / 2)
          .translate(x + 0.08, 0, 0)
          .rotateY(a),
      );

      // Authentic Sculpted Rectangular-Jawed Maya Kukulcán Feathered Serpent Heads at the base of the North (+Z) Stairway!
      if (side === 0) {
        const sy = baseY;
        const sz = startZ + 0.18;
        // Heavy carved stone upper cranium, brow ridge, lower jaw & feathered collar
        balustrades.push(
          // Feathered collar joining the balustrade
          box(0.24, 0.27, 0.14, x, sy + 0.14, sz - 0.10),
          // Upper snout & overhanging nose block
          box(0.21, 0.14, 0.28, x, sy + 0.21, sz + 0.08),
          // Curled Maya upturned nose scroll
          box(0.18, 0.07, 0.09, x, sy + 0.29, sz + 0.18),
          // Lower jaw plinth resting on ground
          box(0.20, 0.065, 0.26, x, sy + 0.032, sz + 0.07),
          // Carved corner fangs framing the open serpent mouth
          box(0.03, 0.08, 0.03, x - 0.075, sy + 0.11, sz + 0.19),
          box(0.03, 0.08, 0.03, x + 0.075, sy + 0.11, sz + 0.19),
        );
        // Deep shadowed open gaping mouth + recessed serpent eye sockets & carved tongue
        serpentDetails.push(
          box(0.14, 0.08, 0.18, x, sy + 0.105, sz + 0.11),
          box(0.05, 0.025, 0.12, x, sy + 0.07, sz + 0.21),
        );
        for (const es of [-1, 1]) {
          serpentDetails.push(box(0.025, 0.05, 0.06, x + es * 0.102, sy + 0.215, sz + 0.06));
        }
      }
    }
    const [dx, dz] = rotate([0, 1.02], a);
    const move: Point = [dx, 0.26, dz];
    for (const [i, batch] of treads.entries()) bunch(ctx, limestone[i], batch, 'facade', move);
    bunch(ctx, corniceStone, balustrades, 'facade', move);
    bunch(ctx, darkInterior, serpentDetails, 'facade', move, 'recess');
  }

  // 3. UPPER MAYA TEMPLE (y = baseY + pyramidH = 2.945..3.80):
  // Battered lower plinth, wide North triple-bay entrance with 2 feathered-serpent columns, triple-band Puuc/Toltec cornice,
  // and iconic STEPPED MAYA ROOFTOP CRENELLATIONS (ALMENAS) ringing the entire roof perimeter!
  const ty = baseY + pyramidH;
  const templeBody: THREE.BufferGeometry[] = [
    // Battered temple plinth
    loftPlans(roundedRectPlan(1.96, 1.88, 0.05, 2), roundedRectPlan(1.88, 1.80, 0.04, 2), ty, ty + 0.11),
    // Inner sanctuary block
    box(1.24, 0.56, 1.16, 0, ty + 0.39, 0),
    // Triple-band Puuc/Toltec projecting cornice & frieze entablature
    box(1.94, 0.055, 1.86, 0, ty + 0.67, 0),
    box(1.88, 0.10, 1.80, 0, ty + 0.745, 0),
    box(1.98, 0.06, 1.90, 0, ty + 0.82, 0),
  ];
  const templeFrieze: THREE.BufferGeometry[] = [];
  const templeDark: THREE.BufferGeometry[] = [];

  for (const a of FACINGS) {
    const face = (g: THREE.BufferGeometry) => g.rotateY(a);
    // Heavy corner wall piers
    for (const x of [-0.79, 0.79]) {
      templeBody.push(face(box(0.24, 0.56, 0.24, x, ty + 0.39, 0.76)));
    }
    if (a === 0) {
      // Wide North triple-bay portal with 2 carved feathered-serpent columns (serpent heads at base!)
      for (const sx of [-0.25, 0.25]) {
        templeBody.push(
          cylinder(0.068, 0.060, 0.52, sx, ty + 0.12, 0.76, 14),
          box(0.15, 0.09, 0.24, sx, ty + 0.15, 0.82),
        );
      }
      templeDark.push(box(1.32, 0.52, 0.04, 0, ty + 0.37, 0.60));
    } else {
      // Narrower single central doorway on East, South, West facades
      for (const sx of [-0.46, 0.46]) {
        templeBody.push(face(box(0.46, 0.56, 0.20, sx, ty + 0.39, 0.78)));
      }
      templeDark.push(face(box(0.48, 0.48, 0.04, 0, ty + 0.35, 0.64)));
    }

    // Carved frieze panels & STEPPED MAYA ROOFTOP CRENELLATIONS (ALMENAS) along all 4 roofline edges!
    const almenaCount = 7;
    for (let i = 0; i < almenaCount; i++) {
      const ax = ((i + 0.5 - almenaCount / 2) * 1.76) / almenaCount;
      // Frieze relief block
      templeFrieze.push(face(box(0.12, 0.06, 0.03, ax, ty + 0.745, 0.90)));
      // Stepped T-shaped Maya roof almena merlon crowning the roof perimeter!
      templeFrieze.push(
        face(box(0.11, 0.042, 0.045, ax, ty + 0.87, 0.88)),
        face(box(0.068, 0.036, 0.042, ax, ty + 0.908, 0.88)),
        face(box(0.034, 0.028, 0.038, ax, ty + 0.938, 0.88)),
      );
    }
  }
  bunch(ctx, limestone[1], templeBody, 'crown', [0, 2.38, 0]);
  bunch(ctx, corniceStone, templeFrieze, 'crown', [0, 2.38, 0]);
  bunch(ctx, darkInterior, templeDark, 'crown', [0, 2.38, 0], 'recess');
}

export function buildAngkorWat(ctx: ArchitectureBuilderContext) {
  // Weathered Cambodian gray-ochre sandstone + lichen-shaded roof stones + dark sanctuary thresholds.
  const sandstone = [0xa99e87, 0xb2a68f, 0x948976, 0xb8ac94].map((color) => stone(ctx, color, 0.91, 0.0, 'sandstone'));
  const roofStone = stone(ctx, 0x877d6b, 0.86, 0.0, 'masonry');
  const dark = stone(ctx, 0x3f3c33, 0.92, 0.0, 'masonry');
  const soil = stone(ctx, 0x797d65, 0.95, 0.0, 'sandstone');

  const baseY = 0.10;
  bunch(ctx, soil, [box(8.3, 0.10, 7.8, 0, 0.05, 0.12)], 'foundation');

  // 1. THREE CONCENTRIC MOUNT MERU TERRACES (with a genuinely sheer, lofty 3rd Bakan terrace h = 0.84!).
  const podium: THREE.BufferGeometry[] = [];
  const terraceDefs: Array<[number, number, number, number]> = [
    [7.60, 6.80, baseY, 0.22],       // 1st Outer Gallery Terrace (y = 0.10..0.32)
    [5.86, 5.26, 0.32, 0.26],        // 2nd Gallery Terrace (y = 0.32..0.58)
    [3.56, 3.24, 0.58, 0.86],        // 3rd SHEER BAKAN SANCTUARY TERRACE (y = 0.58..1.44 — authentic Mount Meru height!)
  ];
  for (const [i, [w, d, y, h]] of terraceDefs.entries()) {
    podium.push(
      box(w, h, d, 0, y + h / 2, 0),
      // Molded lotus-petal Khmer plinth base & crowning cornice
      box(w + 0.12, 0.06, d + 0.12, 0, y + 0.03, 0),
      box(w + 0.08, 0.05, d + 0.08, 0, y + h * 0.22, 0),
      box(w + 0.11, 0.06, d + 0.11, 0, y + h - 0.04, 0),
    );
    // Pilastered masonry relief panels around the sheer terrace walls
    const coping: THREE.BufferGeometry[] = [];
    for (const [face, a] of FACINGS.entries()) {
      const [len, dep] = face % 2 === 0 ? [w, d] : [d, w];
      const n = Math.round(len / 0.22);
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5 - n / 2) * len) / n;
        if (Math.abs(x) < 0.34 && i > 0) continue;
        coping.push(box(len / n - 0.025, h * 0.56, 0.038, x, y + h * 0.52, dep / 2).rotateY(a));
      }
    }
    bunch(ctx, sandstone[i === 2 ? 2 : 1], coping, 'foundation', [0, -0.12 + i * 0.16, 0]);
  }
  bunch(ctx, sandstone[0], podium, 'foundation');

  // Helper: Continuous Pillared Khmer Gallery with Corbelled Stepped Stone Roof + Corner Pavilions + Cruciform Gopura Gate!
  const buildGalleryRing = (w: number, d: number, y: number, galW: number, liftY: number, hasGopuras: boolean) => {
    const struct: THREE.BufferGeometry[] = [];
    const roofs: THREE.BufferGeometry[] = [];
    const darks: THREE.BufferGeometry[] = [];
    const lift: Point = [0, liftY, 0];

    for (const [side, a] of FACINGS.entries()) {
      const len = side % 2 === 0 ? w : d;
      const centerDist = (side % 2 === 0 ? d : w) / 2 - galW / 2;
      const place = (g: THREE.BufferGeometry) => g.translate(0, 0, centerDist).rotateY(a);
      const bayCount = Math.max(6, Math.round(len / 0.22));
      const bayW = len / bayCount;

      // Full length gallery pillars with zero corner gaps!
      for (let j = 0; j <= bayCount; j++) {
        const x = (j - bayCount / 2) * bayW;
        for (const zOff of [-galW * 0.42, galW * 0.42]) {
          struct.push(
            place(box(0.052, 0.26, 0.058, x, y + 0.13, zOff)),
            place(box(0.072, 0.036, 0.076, x, y + 0.265, zOff)),
          );
        }
      }
      // Dark interior gallery colonnade shadow
      darks.push(place(box(len - 0.18, 0.22, galW * 0.36, 0, y + 0.12, 0)));
      // Continuous entablature & 5-step corbelled barrel roof
      struct.push(place(box(len + 0.06, 0.045, galW + 0.05, 0, y + 0.285, 0)));
      for (let c = 0; c < 5; c++) {
        const s = 1 - c * 0.18;
        roofs.push(place(box(len + 0.06 - c * 0.04, 0.042, galW * s, 0, y + 0.325 + c * 0.038, 0)));
      }

      // Cruciform Multi-Gabled Entrance Gopura Pavilion centered on each side!
      if (hasGopuras) {
        const gw = galW * 1.65;
        struct.push(
          place(box(gw, 0.34, gw, 0, y + 0.17, 0)),
          place(box(gw * 0.65, 0.18, gw * 1.28, 0, y + 0.36, 0)),
        );
        darks.push(place(box(gw * 0.44, 0.26, gw + 0.04, 0, y + 0.13, 0)));
        // Stepped cruciform Khmer tiered Gopura gable roof
        for (let gStep = 0; gStep < 4; gStep++) {
          const gs = 1 - gStep * 0.22;
          roofs.push(
            place(box(gw * gs, 0.055, gw * gs, 0, y + 0.38 + gStep * 0.062, 0)),
            place(box(gw * gs * 0.56, 0.05, gw * gs * 1.32, 0, y + 0.36 + gStep * 0.052, 0)),
          );
        }
      }
    }

    // Corner joining pavilions closing all 4 gallery corners cleanly
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (w / 2 - galW / 2);
        const cz = sz * (d / 2 - galW / 2);
        struct.push(box(galW * 1.25, 0.32, galW * 1.25, cx, y + 0.16, cz));
        for (let c = 0; c < 4; c++) {
          const s = 1.25 - c * 0.24;
          roofs.push(box(galW * s, 0.05, galW * s, cx, y + 0.34 + c * 0.052, cz));
        }
      }
    }

    bunch(ctx, sandstone[0], struct, 'structure', lift);
    bunch(ctx, roofStone, roofs, 'crown', lift);
    bunch(ctx, dark, darks, 'facade', lift, 'recess');
  };

  // Outer 1st gallery, 2nd gallery, and 3rd Bakan gallery surrounding the 5 Prasat towers
  buildGalleryRing(7.24, 6.46, 0.32, 0.38, 0.22, true);
  buildGalleryRing(5.54, 4.94, 0.58, 0.36, 0.52, true);
  buildGalleryRing(3.32, 3.00, 1.44, 0.34, 1.02, false);

  // Inner Cruciform Cloister (Preah Poan) & Twin Freestanding Library Pavilions in the West Courtyard!
  const courtyard: THREE.BufferGeometry[] = [];
  const courtyardRoofs: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    // Twin freestanding Libraries flanking the West approach
    const lx = sx * 2.18;
    const lz = 2.02;
    courtyard.push(box(0.56, 0.26, 0.42, lx, 0.45, lz));
    for (let c = 0; c < 4; c++) {
      courtyardRoofs.push(box(0.62 - c * 0.10, 0.045, 0.48 - c * 0.08, lx, 0.59 + c * 0.045, lz));
    }
  }
  // Cruciform cross-galleries connecting the Central Sanctuary to the 4 Bakan sides
  for (const a of [0, Math.PI / 2]) {
    courtyard.push(box(0.32, 0.28, 2.52, 0, 1.58, 0).rotateY(a));
    courtyardRoofs.push(box(0.36, 0.08, 2.52, 0, 1.75, 0).rotateY(a));
  }
  bunch(ctx, sandstone[1], courtyard, 'structure', [0, 0.68, 0]);
  bunch(ctx, roofStone, courtyardRoofs, 'crown', [0, 0.68, 0]);

  // 2. ULTRA-STEEP 70° AXIAL STAIRCASES climbing the sheer 3rd Bakan Terrace + West Naga Causeway!
  const stairs: THREE.BufferGeometry[] = [];
  for (const a of FACINGS) {
    // Lower staircase 1st -> 2nd terrace
    for (let i = 0; i < 6; i++) {
      const h = (i + 1) * 0.045;
      stairs.push(box(0.46, h, 0.08, 0, 0.32 + h / 2, 2.94 - i * 0.075).rotateY(a));
    }
    // Iconic ultra-steep 70° Bakan staircase climbing from y=0.58 up to y=1.44!
    const steepSteps = 18;
    for (let i = 0; i < steepSteps; i++) {
      const h = ((i + 1) * 0.86) / steepSteps;
      stairs.push(box(0.44, h, 0.045, 0, 0.58 + h / 2, 2.26 - i * 0.042).rotateY(a));
    }
    // Stepped stone stair balustrades
    for (const bx of [-0.28, 0.28]) {
      stairs.push(bar([bx, 0.60, 2.30], [bx, 1.48, 1.50], 0.095, 0.085).rotateY(a));
    }
  }
  // West (+Z) Monumental Causeway with Twin Naga Serpent Balustrades!
  stairs.push(box(0.84, 0.14, 1.10, 0, 0.17, 3.68));
  for (const nx of [-0.46, 0.46]) {
    stairs.push(
      box(0.08, 0.12, 1.08, nx, 0.28, 3.68),
      // Flared multi-headed Naga hood terminal at entrance
      box(0.16, 0.24, 0.09, nx, 0.34, 4.18),
    );
  }
  bunch(ctx, sandstone[1], stairs, 'structure', [0, 0.32, 0]);

  // 3. FIVE AUTHENTIC KHMER REDENTED (20-CORNERED CRUCIFORM) LOTUS-BUD PRASAT TOWERS!
  // Replaces spiky octahedron pineapples with genuine stepped horizontal-corniced redented Khmer tiers!
  const buildPrasat = (x: number, z: number, rBase: number, totalH: number, yBase: number, central: boolean) => {
    const move: Point = [x * 0.28, central ? 1.72 : 1.32, z * 0.28];
    const trunkH = central ? 0.44 : 0.34;
    const baseBody: THREE.BufferGeometry[] = [];
    const darkOpenings: THREE.BufferGeometry[] = [];

    // Redented 20-cornered sanctuary base cella
    const basePlan = redentedCruciformPlan(rBase);
    baseBody.push(
      footprint(basePlan, yBase, trunkH).translate(x, 0, z),
      footprint(redentedCruciformPlan(rBase * 1.08), yBase, 0.06).translate(x, 0, z),
      footprint(redentedCruciformPlan(rBase * 1.10), yBase + trunkH - 0.055, 0.055).translate(x, 0, z),
    );
    // 4 Cardinal projecting sanctuary porch pediments & dark doorway thresholds
    for (const a of FACINGS) {
      const place = (g: THREE.BufferGeometry) => g.rotateY(a).translate(x, 0, z);
      darkOpenings.push(place(box(rBase * 0.42, trunkH * 0.66, 0.03, 0, yBase + trunkH * 0.36, rBase * 0.99)));
      baseBody.push(
        place(
          relief(
            [
              [-rBase * 0.42, yBase + trunkH * 0.72],
              [rBase * 0.42, yBase + trunkH * 0.72],
              [0, yBase + trunkH * 1.18],
            ],
            0.09,
          ).translate(0, 0, rBase * 0.94),
        ),
      );
    }

    // 9 Diminishing Redented Lotus-Bud Tiers (convex Khmer beehive/lotus-bud silhouette!)
    const tierCount = 9;
    const spireH = totalH - trunkH;
    const tierSlice = spireH / tierCount;
    const tierBatches: THREE.BufferGeometry[][] = [[], [], []];
    const corniceCaps: THREE.BufferGeometry[] = [];

    for (let t = 0; t < tierCount; t++) {
      const f0 = t / tierCount;
      const f1 = (t + 1) / tierCount;
      // Convex lotus-bud tapering curve: broad mid-body tapering gracefully to a pointed bud crown!
      const lotusProfile = (f: number) => rBase * (0.14 + 0.84 * Math.pow(Math.cos(f * Math.PI * 0.48), 0.72));
      const r0 = lotusProfile(f0);
      const r1 = lotusProfile(f1);
      const ty0 = yBase + trunkH + t * tierSlice;
      const ty1 = ty0 + tierSlice;

      // Stepped redented cruciform masonry tier
      const plan0 = redentedCruciformPlan(r0);
      const plan1 = redentedCruciformPlan(r1 * 1.02);
      tierBatches[t % 2].push(loftPlans(plan0, plan1, ty0, ty1 - 0.012).translate(x, 0, z));
      // Projecting horizontal cornice rim + cardinal miniature lotus antefixes on every tier!
      corniceCaps.push(footprint(redentedCruciformPlan(r0 * 1.05), ty0, 0.028).translate(x, 0, z));
      for (let k = 0; k < 8; k++) {
        const ka = (k * TAU) / 8;
        const anteR = r0 * (k % 2 === 0 ? 0.98 : 0.78);
        tierBatches[2].push(
          cylinder(r0 * 0.06, 0.005, tierSlice * 0.72, x + Math.cos(ka) * anteR, ty0 + 0.01, z + Math.sin(ka) * anteR, 6),
        );
      }
    }

    // Carved Khmer Lotus-Crown Finial (Kalasha) topping the Prasat
    corniceCaps.push(
      lathe(
        [
          [rBase * 0.22, 0],
          [rBase * 0.19, 0.06],
          [rBase * 0.13, 0.13],
          [rBase * 0.05, 0.20],
          [0.01, 0.26],
        ],
        x,
        yBase + totalH - 0.03,
        z,
        24,
      ),
    );

    bunch(ctx, sandstone[0], baseBody, 'structure', move);
    bunch(ctx, dark, darkOpenings, 'facade', move, 'recess');
    for (const [bi, batch] of tierBatches.entries()) bunch(ctx, sandstone[bi], batch, 'crown', move);
    bunch(ctx, roofStone, corniceCaps, 'crown', move);
  };

  // Four Corner Prasat Towers + Towering Central Mount Meru Prasat (quincunx lotus-bud crown!)
  for (const sx of [-1.42, 1.42]) {
    for (const sz of [-1.26, 1.26]) {
      buildPrasat(sx, sz, 0.44, 1.48, 1.44, false);
    }
  }
  buildPrasat(0, 0, 0.58, 2.26, 1.56, true);
}

export function buildPetraTreasury(ctx: ArchitectureBuilderContext) {
  // Stratified rose-red/terracotta Petra Siq sandstone cliff + carved rose-pink Nabataean facade!
  const bedrock = ctx.mat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
    }),
    'sandstone',
  );
  const facade = stone(ctx, 0xd49270, 0.82, 0.0, 'sandstone');
  const brightTrim = stone(ctx, 0xe0a27e, 0.75, 0.0, 'sandstone');
  const carvedRelief = stone(ctx, 0xb87559, 0.86, 0.0, 'sandstone');
  const deepShadow = stone(ctx, 0x3b221c, 0.92, 0.0, 'sandstone');
  const floorSand = stone(ctx, 0xb28168, 0.94, 0.0, 'sandstone');

  const rockMove: Point = [0, -0.15, -0.82];
  bunch(
    ctx,
    floorSand,
    [
      footprint(
        [
          [-3.28, -1.24],
          [3.24, -1.16],
          [3.38, 1.25],
          [2.86, 1.42],
          [-2.94, 1.42],
          [-3.40, 1.00],
        ],
        0,
        0.075,
      ),
    ],
    'foundation',
  );

  // 1. Stratified Rose-Red Canyon Cliff with deeply carved rectangular alcove bay framing Al-Khazneh!
  const wallPoint = (u: number, v: number): Point => {
    const rawY = u * 6.82;
    const x = (v - 0.5) * (6.24 + 0.24 * u) + 0.10 * Math.sin(rawY * 1.12 + v * 4.2);
    // Crisp projecting rock canyon shoulders flanking the carved rectangular facade bay (|x| < 1.92)
    const shoulder = THREE.MathUtils.smoothstep(Math.abs(x), 1.88, 2.65);
    const fracture =
      0.13 * Math.sin(x * 4.6 + rawY * 0.7) +
      0.07 * Math.cos(x * 11.4 - rawY * 2.2) +
      0.04 * Math.sin(x * 22 + rawY * 7.6);
    const y = rawY + u ** 7 * (Math.cos(x * 3.4) * 0.22 + Math.sin(x * 5.8) * 0.09);
    const z = -0.34 + shoulder * (1.36 + Math.sin(rawY * 1.15 + x) * 0.22) + fracture * (0.12 + shoulder * 1.25);
    return [x, y, z];
  };
  const atBack = (u: number, v: number): Point => {
    const [x, y] = wallPoint(u, v);
    return [x, y, -1.24 + 0.06 * Math.cos(x * 2.8 + y * 1.2)];
  };
  const wall = gridSurface(76, 86, wallPoint);
  const rear = gridSurface(22, 40, (u, v) => atBack(u, 1 - v));
  const sides = [0, 1].map((edge) =>
    gridSurface(52, 10, (u, v) => {
      const front = wallPoint(u, edge);
      const back = atBack(u, edge);
      const t = edge === 1 ? v : 1 - v;
      return [
        front[0] - Math.sin(t * Math.PI) * 0.05 * (edge === 1 ? 1 : -1),
        front[1],
        THREE.MathUtils.lerp(front[2], back[2], t),
      ];
    }),
  );
  const top = gridSurface(10, 86, (u, v) => {
    const front = wallPoint(1, v);
    const back = atBack(1, v);
    return [front[0], front[1] - Math.sin(u * Math.PI) * 0.15, THREE.MathUtils.lerp(front[2], back[2], u)];
  });

  // Rich rose-terracotta sedimentary sandstone bedding strata
  const darkStrata = new THREE.Color(0x9a5c47);
  const roseStrata = new THREE.Color(0xd29172);
  const ochreStrata = new THREE.Color(0xc48058);
  const col = new THREE.Color();
  for (const geo of [wall, rear, top, ...sides]) {
    const pos = geo.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const bed = y * 7.2 + Math.sin(x * 1.7 + 0.4) * 0.55 + Math.sin(x * 4.2 + y * 1.3) * 0.22;
      const t1 = THREE.MathUtils.clamp(0.5 + 0.32 * Math.sin(bed) + 0.14 * Math.sin(bed * 2.6), 0, 1);
      const t2 = THREE.MathUtils.clamp(0.5 + 0.4 * Math.cos(bed * 0.65 + x * 0.5), 0, 1);
      col.copy(darkStrata).lerp(roseStrata, t1).lerp(ochreStrata, t2 * 0.35);
      if (z < -0.9) col.multiplyScalar(0.8);
      colors.set([col.r, col.g, col.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  bunch(ctx, bedrock, [wall, rear, top, ...sides], 'structure', rockMove);

  // Helper: Fluted Nabataean Corinthian Column with molded Attic base & bell acanthus capital
  const corinthianCol = (x: number, y0: number, z: number, rBot: number, rTop: number, h: number) => {
    const shaft = gridSurface(10, 36, (u, v) => {
      const a = -v * TAU;
      const flute = rBot * 0.06 * (0.5 - 0.5 * Math.cos(a * 16));
      const r = THREE.MathUtils.lerp(rBot, rTop, u) - flute;
      return [x + r * Math.cos(a), y0 + 0.09 + (h - 0.24) * u, z + r * Math.sin(a)];
    });
    return [
      box(rBot * 2.4, 0.09, rBot * 2.4, x, y0 + 0.045, z),
      shaft,
      cylinder(rTop * 0.96, rTop * 1.48, 0.14, x, y0 + h - 0.16, z, 18),
      box(rTop * 2.7, 0.055, rTop * 2.7, x, y0 + h - 0.015, z),
    ];
  };

  // 2. LOWER ORDER (y = 0.20..3.54): 6 Fluted Corinthian Columns, Recessed Pronaos Doorway with Inner Pediment,
  // Framed Dioscuri Relief Niches & Central 4-Column Triangular Pediment with Dentils!
  const podiumY = 0.20;
  const podiumParts: THREE.BufferGeometry[] = [
    box(3.84, 0.10, 1.04, 0, podiumY - 0.04, 0.18),
    box(3.84, 0.10, 0.84, 0, podiumY + 0.04, 0.12),
  ];
  for (let s = 0; s < 5; s++) {
    podiumParts.push(box(1.16, 0.042, 0.088, 0, 0.095 + s * 0.036, 0.78 - s * 0.08));
  }
  bunch(ctx, brightTrim, podiumParts, 'foundation');

  const frontZ = 0.58;
  const lowerWall: THREE.BufferGeometry[] = [
    // Deep recessed carved back facade wall with central Pronaos doorway opening
    box(3.72, 1.24, 0.34, 0, 2.08, -0.10),
    box(1.42, 1.28, 0.34, -1.15, 0.84, -0.10),
    box(1.42, 1.28, 0.34, 1.15, 0.84, -0.10),
    // Continuous carved Architrave, Frieze & Overhanging Cornice
    box(3.78, 0.16, 0.94, 0, 2.82, 0.25),
    box(3.88, 0.10, 1.00, 0, 2.95, 0.25),
    // Inner monumental Pronaos doorway pediment framing the dark tomb chamber
    box(1.04, 0.11, 0.22, 0, 1.48, 0.16),
    relief(
      [
        [-0.56, 1.54],
        [0.56, 1.54],
        [0, 1.82],
      ],
      0.18,
    ).translate(0, 0, 0.07),
    // Main Triangular Pediment cleanly spanning strictly the INNER 4 COLUMNS (-1.12 to +1.12)!
    relief(
      [
        [-1.16, 3.00],
        [1.16, 3.00],
        [0, 3.58],
      ],
      0.52,
    ).translate(0, 0, 0.19),
    bar([0, 3.59, 0.72], [-1.22, 2.99, 0.72], 0.085, 0.09),
    bar([0, 3.59, 0.72], [1.22, 2.99, 0.72], 0.085, 0.09),
  ];
  const lowerCols: THREE.BufferGeometry[] = [];
  const lowerCarving: THREE.BufferGeometry[] = [];
  const lowerDark: THREE.BufferGeometry[] = [
    // Deep recessed central tomb doorway
    box(0.84, 1.26, 0.04, 0, 0.84, -0.27),
  ];

  // 6 Tall Fluted Corinthian Columns (outer pairs + wide central doorway intercolumniation)
  for (const x of [-1.64, -1.06, -0.52, 0.52, 1.06, 1.64]) {
    lowerCols.push(...corinthianCol(x, 0.25, frontZ, 0.102, 0.086, 2.48));
  }
  // Flanking doorway pilasters
  for (const x of [-0.46, 0.46]) {
    lowerCols.push(box(0.10, 1.24, 0.15, x, 0.86, 0.18));
  }
  // Carved Dentils along lower cornice + Acroteria finial atop central pediment
  for (let i = -9; i <= 9; i++) {
    lowerCarving.push(box(0.095, 0.045, 0.04, i * 0.185, 2.88, 0.74));
  }
  lowerCarving.push(sphere(0.07, 0, 3.64, 0.68, 10, 8));
  // Framed Architectural Dioscuri Relief Niches (sculpted figures in shallow recesses, replacing spiky icosahedrons!)
  for (const sx of [-1.36, 1.36]) {
    lowerDark.push(box(0.32, 0.72, 0.03, sx, 1.12, 0.08));
    lowerCols.push(
      box(0.38, 0.05, 0.08, sx, 1.50, 0.10),
      box(0.38, 0.05, 0.08, sx, 0.74, 0.10),
    );
    lowerCarving.push(
      cylinder(0.062, 0.052, 0.44, sx, 0.80, 0.12, 10),
      sphere(0.058, sx, 1.30, 0.12, 10, 8),
    );
  }

  const lowerMove: Point = [0, 0.28, 0.28];
  bunch(ctx, facade, lowerWall, 'structure', lowerMove);
  bunch(ctx, brightTrim, lowerCols, 'facade', lowerMove);
  bunch(ctx, carvedRelief, lowerCarving, 'facade', lowerMove);
  bunch(ctx, deepShadow, lowerDark, 'facade', lowerMove, 'recess');

  // 3. UPPER ORDER (y = 3.24..6.06): Deeply Molded Inward-Sloping Broken-Pediment Wings cradling
  // the Freestanding 6-Column Circular Tholos Rotunda + Concave Conical Roof + Nabataean Urn!
  const tholosZ = 0.34;
  const upperWall: THREE.BufferGeometry[] = [
    // Attic transition band
    box(3.48, 0.16, 0.42, 0, 3.20, -0.02),
    // Left & right carved wing bays behind the broken-pediment columns
    box(0.94, 1.76, 0.32, -1.28, 4.18, -0.08),
    box(0.94, 1.76, 0.32, 1.28, 4.18, -0.08),
    // Circular Tholos podium & solid carved inner rotunda drum
    cylinder(0.56, 0.56, 0.12, 0, 3.24, tholosZ, 44),
    cylinder(0.35, 0.34, 1.42, 0, 3.36, tholosZ, 44),
  ];
  const upperCols: THREE.BufferGeometry[] = [];
  const upperReliefs: THREE.BufferGeometry[] = [];

  // 4 Fluted Corinthian Columns supporting the two outer Broken-Pediment Wings
  for (const x of [-1.64, -0.92, 0.92, 1.64]) {
    upperCols.push(...corinthianCol(x, 3.28, 0.36, 0.068, 0.056, 1.62));
  }
  // 6 Freestanding Fluted Corinthian Columns ringing the Circular Tholos Rotunda (authentic 6-column arrangement!)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + Math.PI / 6;
    const cx = Math.sin(a) * 0.475;
    const cz = tholosZ + Math.cos(a) * 0.475;
    upperCols.push(...corinthianCol(cx, 3.36, cz, 0.054, 0.044, 1.44));
  }

  // Deeply Molded Inward-Sloping Broken-Pediment Wings + Carved Tyche/Victory Relief Figures
  const wingTopY = 4.94;
  for (const sign of [-1, 1]) {
    const wingGable: Plan[] = [
      [sign * 1.78, wingTopY],
      [sign * 0.86, wingTopY],
      [sign * 0.86, 5.42],
    ];
    upperWall.push(
      box(0.96, 0.10, 0.48, sign * 1.30, wingTopY - 0.02, 0.24),
      relief(wingGable, 0.34).translate(0, 0, 0.16),
      bar([sign * 1.80, wingTopY, 0.50], [sign * 0.84, 5.44, 0.50], 0.075, 0.10),
    );
    // Sculpted Nike/Amazon relief figures in upper niches
    upperReliefs.push(
      cylinder(0.06, 0.048, 0.54, sign * 1.26, 3.74, 0.12, 10),
      sphere(0.055, sign * 1.26, 4.34, 0.12, 10, 8),
    );
  }
  // Central Tyche relief figure on front of Tholos drum
  upperReliefs.push(
    cylinder(0.055, 0.045, 0.50, 0, 3.82, tholosZ + 0.36, 10),
    sphere(0.052, 0, 4.38, tholosZ + 0.36, 10, 8),
  );

  // Tholos Circular Entablature + Graceful Concave Conical Roof + Corinthian Pedestal + Nabataean Stone Urn!
  const tholosCrown: THREE.BufferGeometry[] = [
    cylinder(0.56, 0.55, 0.13, 0, 4.80, tholosZ, 44),
    cylinder(0.59, 0.57, 0.055, 0, 4.92, tholosZ, 44),
    // Concave conical Nabataean tholos roof
    lathe(
      [
        [0.57, 0],
        [0.46, 0.11],
        [0.33, 0.25],
        [0.21, 0.43],
        [0.11, 0.60],
        [0.08, 0.64],
      ],
      0,
      4.96,
      tholosZ,
      48,
    ),
    // Carved Corinthian pedestal + Monumental Nabataean Urn (Al-Khazneh)
    cylinder(0.085, 0.11, 0.08, 0, 5.58, tholosZ, 20),
    lathe(
      [
        [0.075, 0],
        [0.105, 0.06],
        [0.165, 0.15],
        [0.168, 0.24],
        [0.105, 0.34],
        [0.085, 0.40],
        [0.115, 0.44],
        [0.032, 0.48],
      ],
      0,
      5.65,
      tholosZ,
      36,
    ),
  ];

  const topMove: Point = [0, 1.40, 0.40];
  bunch(ctx, facade, upperWall, 'structure', topMove);
  bunch(ctx, brightTrim, [...upperCols, ...tholosCrown], 'crown', topMove);
  bunch(ctx, carvedRelief, upperReliefs, 'facade', topMove);
}
