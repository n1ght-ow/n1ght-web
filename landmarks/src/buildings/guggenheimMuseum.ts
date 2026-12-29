import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, lathe, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 43. SOLOMON R. GUGGENHEIM MUSEUM · NEW YORK (古根海姆博物馆 · 第五大道)
 * Frank Lloyd Wright (1959) + Gwathmey Siegel & Associates Annex Tower (1992).
 * Sources checked against the Guggenheim's own architecture pages, the 2005 NPS
 * nomination, the 1990 LPC designation report and the 2026 Wikimedia Commons
 * reference photographs stored next to this round's audit:
 * - Main spiral rotunda: 96 ft (29.3 m) to the oculus crown; five broad white gunite
 *   parapet bands (5.2 helical turns) that flare continuously outwards (~24.4 m at the
 *   foot to ~33.2 m at the sixth-level crown). Deep recessed ribbons of aluminum-framed
 *   clerestory glazing separate the bands. 12 radial concrete web walls (30° apart) rise
 *   through the building to support the skylight (official skylight article); 24 finer
 *   aluminum mullions sit between them.
 * - Oculus skylight: spans 58 ft (17.7 m); 12 pie-slice sectors x 14 panes = 168 panes
 *   plus one polygonal centre cap = 169 glass sections. Three small skylights sit in the
 *   top parapet deck around the dome.
 * - Monitor (small rotunda): exactly half the main rotunda — 48 ft across and 48 ft high;
 *   two plain round lower stories, two cantilevered upper stories. The third-storey
 *   windows have sagging semicircular (scallop) panes; between the 3rd/4th storeys sits a
 *   broad square terrace rotated 45°. A hexagonal, dark lozenge-patterned saucer roof and
 *   a lozenge stair shaft crown it.
 * - Fifth Avenue front: entrance recessed under the low bridge with an aluminum-framed
 *   glass screen, a glass revolving door, and a 4 ft bronze floor medallion with globe
 *   relief and the Aristophanes inscription (official audio "Threshold"); recessed circular
 *   soffit downlights; the spaced metal frieze letters "THE SOLOMON R GUGGENHEIM MUSEUM"
 *   along the bridge front; the small red-square Wright / George N. Cohen builder plaque
 *   beside the doors; curved entrance planters, and circular metal inlays in the forecourt.
 * - 1992 limestone annex tower: ten storeys, 135 ft (41.15 m) to the stone parapet plus a
 *   roof screen to 42.5 m; a narrow north-south slab about 35 ft (10.67 m) across and
 *   100 ft (30.5 m) long, clad in an 8 ft limestone grid. Four horizontal slit windows on
 *   the west (Fifth Avenue) face; large multi-pane glass screens on the north/south
 *   faces between the 8th and 10th floors.
 * Scale: 10 m = 1.0 world unit (UNIT = 0.1). Main rotunda = 2.93 u, annex = 4.25 u.
 */
const UNIT = 0.1;
const ROTUNDA_H = 29.3 * UNIT; // 2.93
const ANNEX_BODY_H = 135 * 0.3048 * UNIT; // 41.15 m = 4.115 u to the stone parapet
const ANNEX_H = 42.5 * UNIT; // 4.25 u incl. roof screen
const SPIRAL_TURNS = 5.2;
const SPIRAL_BAND_H = 0.264; // white concrete band ~2.64 m; leaves ~0.9 m recessed glazing
const SPIRAL_TOP = 2.34;
const ROT_X = -0.68;
const ROT_Z = 0.28;
const MON_X = 1.66;
const MON_Z = 0.18;
const DOME_RADIUS = 29 * 0.3048 * UNIT; // 58 ft diameter = 17.68 m
const MONITOR_RADIUS = 0.56; // lower round drum, r = 5.6 m
const MONITOR_HEIGHT = 48 * 0.3048 * UNIT; // 48 ft = 14.63 m
const MONITOR_ROOF_R = 0.8;

type Batch = THREE.BufferGeometry[];

/**
 * Five-by-seven block alphabet, enough for the Fifth Avenue frieze
 * "THE SOLOMON R GUGGENHEIM MUSEUM". Each "1" becomes a tiny applied metal block.
 */
const FONT: Record<string, string[]> = {
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
};

const FRIEZE_TEXT = 'THE SOLOMON R GUGGENHEIM MUSEUM';

function letteringWidth(text: string, pixelW: number, tracking: number, wordGap: number) {
  let width = 0;
  for (const ch of text) {
    if (ch === ' ') {
      width += wordGap;
      continue;
    }
    const rows = FONT[ch];
    if (!rows) continue;
    width += rows[0].length * pixelW + tracking;
  }
  return width - tracking;
}

function lettering(
  text: string,
  leftX: number,
  bottomY: number,
  z: number,
  pixelW: number,
  pixelH: number,
  tracking: number,
  wordGap: number,
) {
  const geos: Batch = [];
  let cursor = leftX;
  let glyphCount = 0;
  for (const ch of text) {
    if (ch === ' ') {
      cursor += wordGap;
      continue;
    }
    const rows = FONT[ch];
    if (!rows) continue;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c] !== '1') continue;
        geos.push(
          box(
            pixelW,
            pixelH,
            0.006,
            cursor + c * pixelW + pixelW / 2,
            bottomY + (rows.length - 1 - r) * pixelH + pixelH / 2,
            z,
          ),
        );
      }
    }
    cursor += rows[0].length * pixelW + tracking;
    glyphCount++;
  }
  return { geos, glyphCount, width: cursor - tracking - leftX };
}

/** A thin rectangular panel tangent to a circular wall (x/z plane, radial thickness). */
function radialPanel(
  cx: number,
  cz: number,
  radius: number,
  angle: number,
  width: number,
  height: number,
  depth: number,
  centerY: number,
) {
  return new THREE.BoxGeometry(width, height, depth)
    .rotateY(Math.PI / 2 - angle)
    .translate(cx + Math.cos(angle) * radius, centerY, cz + Math.sin(angle) * radius);
}

/** Low curved parapet segments following a circular arc (used for the entrance planters). */
function arcParapet(
  cx: number,
  cz: number,
  radius: number,
  from: number,
  to: number,
  baseY: number,
  height: number,
  thickness: number,
  segments = 18,
) {
  const geos: Batch = [];
  for (let i = 0; i < segments; i++) {
    const a0 = from + ((to - from) * i) / segments;
    const a1 = from + ((to - from) * (i + 1)) / segments;
    geos.push(
      bar(
        [cx + Math.cos(a0) * radius, baseY + height / 2, cz + Math.sin(a0) * radius],
        [cx + Math.cos(a1) * radius, baseY + height / 2, cz + Math.sin(a1) * radius],
        thickness,
        height,
      ),
    );
  }
  return geos;
}

function buildHelicalParapetBand(
  turns: number,
  stepsPerTurn: number,
  yStart: number,
  yEnd: number,
  rStart: number,
  rEnd: number,
  bandHeight: number,
  wallThick: number,
  cx: number,
  cz: number,
  flare = 0.068,
): THREE.BufferGeometry {
  const totalSteps = Math.round(turns * stepsPerTurn);
  const positions: number[] = [];
  const indices: number[] = [];

  const ringPts: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [];
  for (let i = 0; i <= totalSteps; i++) {
    const t = i / totalSteps;
    const angle = t * turns * Math.PI * 2 + 0.45;
    const y0 = THREE.MathUtils.lerp(yStart, yEnd, t);
    const rBot = THREE.MathUtils.lerp(rStart, rEnd, t);
    const rTop = rBot + flare;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    ringPts.push([
      new THREE.Vector3(cx + cos * rBot, y0, cz + sin * rBot),
      new THREE.Vector3(cx + cos * rTop, y0 + bandHeight, cz + sin * rTop),
      new THREE.Vector3(cx + cos * (rTop - wallThick), y0 + bandHeight, cz + sin * (rTop - wallThick)),
      new THREE.Vector3(cx + cos * (rBot - wallThick), y0, cz + sin * (rBot - wallThick)),
    ]);
  }

  for (let i = 0; i < totalSteps; i++) {
    const r0 = ringPts[i];
    const r1 = ringPts[i + 1];
    for (let f = 0; f < 4; f++) {
      const fn = (f + 1) % 4;
      const base = positions.length / 3;
      const p0 = r0[f];
      const p1 = r1[f];
      const p2 = r1[fn];
      const p3 = r0[fn];
      positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildGuggenheimMuseum(ctx: ArchitectureBuilderContext) {
  const wrightCream = stone(ctx, 0xf2ebe0, 0.54, 0.02, 'plaster');
  const warmAccent = stone(ctx, 0xe2d8c7, 0.64, 0.02, 'sandstone');
  const annexLimestone = stone(ctx, 0xd8cec0, 0.72, 0.02, 'sandstone');
  const sidewalkGranite = stone(ctx, 0x9c9892, 0.84, 0.03, 'masonry');
  const darkMullion = stone(ctx, 0x2c3035, 0.42, 0.56, 'wroughtIron');
  const bronzeTrim = stone(ctx, 0x6b583d, 0.36, 0.68, 'bronze');
  const skylightGlass = stone(ctx, 0x4b6476, 0.13, 0.30, 'architecturalGlass');
  const aluminiumTrim = stone(ctx, 0x9aa2a5, 0.38, 0.55, 'brushedMetal');
  const letterMetal = stone(ctx, 0x6d7980, 0.34, 0.72, 'brushedMetal');
  const roofDark = stone(ctx, 0x24272b, 0.58, 0.34, 'bronze');
  const signatureRed = stone(ctx, 0xb6342f, 0.5, 0.04, 'lacquer');
  const warmLamp = stone(ctx, 0xffdfa8, 0.5, 0.0, 'plaster');

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
    metadata?: Record<string, unknown>,
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) {
      mesh.name = `guggenheim-museum:${name}`;
      if (metadata) Object.assign(mesh.userData, metadata);
    }
    return mesh;
  };

  ctx.registerNightGlow(skylightGlass, 0xffd28a, 1.05, 0.06);
  ctx.registerNightGlow(warmLamp, 0xffd28a, 1.25, 0.10);

  // ── 1. Fifth Avenue Forecourt: plinth, circular metal inlays, base wall, bridge & entrance ──
  const plazaGeos: Batch = [];
  plazaGeos.push(box(5.65, 0.08, 5.65, 0.15, 0.04, -0.79)); // extends east to carry the 100 ft annex
  add('c01-fifth-avenue-plinth', plazaGeos, sidewalkGranite, 'foundation', [0, -0.45, 0]);

  // LPC / NPS: metal circles inset into the forecourt paving, echoing the interior floor.
  const medallionGeos: Batch = [];
  const medallions: Array<[number, number, number]> = [
    [0.42, 1.38, 0.30],
    [-1.12, 1.42, 0.23],
    [1.95, 1.34, 0.23],
  ];
  for (const [mx, mz, mr] of medallions) {
    for (const factor of [1, 0.72, 0.44]) {
      const radius = mr * factor;
      medallionGeos.push(
        new THREE.RingGeometry(radius - 0.009, radius + 0.009, 40)
          .rotateX(-Math.PI / 2)
          .translate(mx, 0.083, mz),
      );
    }
    medallionGeos.push(
      new THREE.CircleGeometry(mr * 0.14, 16).rotateX(-Math.PI / 2).translate(mx, 0.084, mz),
    );
  }
  add('c01-terrazzo-sidewalk-medallions', medallionGeos, bronzeTrim, 'foundation', [0, -0.42, 0.10], 'accent', {
    medallionCount: medallions.length,
    concentricRingsPerMedallion: 3,
    inlay: 'metal circles set into Fifth Avenue forecourt paving',
  });

  const baseGeos: Batch = [];
  // Recessed ground drum under the overhanging spiral bowl.
  baseGeos.push(cylinder(1.16, 1.18, 0.54, ROT_X, 0.08, ROT_Z, 48));

  // Fifth Avenue "bridge": low two-storey bar linking rotunda to monitor, with a deeply
  // recessed portal (x 0.55 → 1.43).  Its front face sits at z = 0.75.
  const bridgeFrontZ = 0.75;
  const entryLeft = 0.55;
  const entryRight = 1.43;
  const bridgeRightEnd = 1.8;
  baseGeos.push(box(entryLeft + 0.56, 0.84, 1.18, (entryLeft - 0.56) / 2, 0.5, 0.16)); // left wall
  baseGeos.push(
    box(bridgeRightEnd - entryRight, 0.84, 1.18, (bridgeRightEnd + entryRight) / 2, 0.5, 0.16),
  ); // right pier
  baseGeos.push(
    box(bridgeRightEnd + 0.56, 0.36, 1.18, (bridgeRightEnd - 0.56) / 2, 0.74, 0.16),
  ); // lintel
  baseGeos.push(
    box(bridgeRightEnd + 0.60, 0.035, 1.24, (bridgeRightEnd - 0.56) / 2, 0.9375, 0.16),
  ); // thin drip coping
  // Side reveals of the portal recess (depth = 0.26 u ≈ 2.6 m).
  baseGeos.push(box(0.022, 0.48, 0.26, entryLeft, 0.32, 0.62));
  baseGeos.push(box(0.022, 0.48, 0.26, entryRight, 0.32, 0.62));
  // Low straight parapet/bench along the sidewalk (bronze top rail added below).
  baseGeos.push(box(4.88, 0.17, 0.15, 0.15, 0.165, 1.72));

  add('c02-base-drum-and-fifth-avenue-bridge', baseGeos, wrightCream, 'foundation', [0, -0.20, 0.20], 'stone', {
    entranceRecessDepth: 0.26,
    entranceBayWidth: entryRight - entryLeft,
    bridgeFrontZ,
    entrance: 'recessed below the Fifth Avenue bridge',
  });

  // Base drum ground-floor two-pane windows on the south-west curve (photo ref 133).
  const baseWindowGeos: Batch = [];
  const baseWindowFrameGeos: Batch = [];
  const baseWindowAngles = [128, 150, 172, 194, 216].map((d) => (d * Math.PI) / 180);
  for (const angle of baseWindowAngles) {
    // The drum flares upward from r 1.16 at y .08 to r 1.18 at y .62. Keep the
    // outer faces near their old radius but deepen the panes/frames inward so
    // every part is seated in the drum across the window's full height.
    baseWindowGeos.push(radialPanel(ROT_X, ROT_Z, 1.172, angle, 0.29, 0.25, 0.032, 0.295));
    baseWindowFrameGeos.push(radialPanel(ROT_X, ROT_Z, 1.176, angle, 0.012, 0.25, 0.036, 0.295));
    baseWindowFrameGeos.push(radialPanel(ROT_X, ROT_Z, 1.176, angle, 0.29, 0.012, 0.036, 0.427));
    baseWindowFrameGeos.push(radialPanel(ROT_X, ROT_Z, 1.176, angle, 0.29, 0.012, 0.036, 0.163));
  }
  add('c02-base-drum-two-pane-windows', baseWindowGeos, skylightGlass, 'facade', [0, -0.15, 0.25], 'glazing', {
    count: baseWindowAngles.length,
    panesPerWindow: 2,
  });
  add('c02-base-window-frames', baseWindowFrameGeos, aluminiumTrim, 'facade', [0, -0.15, 0.25], 'accent');

  // Two curved white entrance planters flanking the walkway (photo ref 137).
  const planterGeos: Batch = [];
  planterGeos.push(...arcParapet(0.57, 1.20, 0.42, (100 * Math.PI) / 180, (260 * Math.PI) / 180, 0.08, 0.085, 0.05));
  planterGeos.push(...arcParapet(1.41, 1.20, 0.42, (-80 * Math.PI) / 180, (80 * Math.PI) / 180, 0.08, 0.085, 0.05));
  add('c02-curved-entrance-planters', planterGeos, wrightCream, 'foundation', [0, -0.16, 0.22], 'stone', {
    planterCount: 2,
    curved: true,
  });

  const handrailGeos: Batch = [];
  handrailGeos.push(...arcParapet(0.57, 1.20, 0.42, (100 * Math.PI) / 180, (260 * Math.PI) / 180, 0.225, 0.012, 0.018));
  handrailGeos.push(...arcParapet(1.41, 1.20, 0.42, (-80 * Math.PI) / 180, (80 * Math.PI) / 180, 0.225, 0.012, 0.018));
  // Curved bronze stanchions tie both handrails to the planter copings
  // (coping top y = .08 + .085 = .165); the old rails floated 0.06 U above.
  for (const [cx, from, to] of [
    [0.57, (100 * Math.PI) / 180, (260 * Math.PI) / 180],
    [1.41, (-80 * Math.PI) / 180, (80 * Math.PI) / 180],
  ] as const) {
    for (let k = 0; k <= 8; k++) {
      const a = THREE.MathUtils.lerp(from, to, k / 8);
      handrailGeos.push(cylinder(0.004, 0.004, 0.070, cx + Math.cos(a) * 0.42, 0.163, 1.20 + Math.sin(a) * 0.42, 8));
    }
  }
  handrailGeos.push(box(4.90, 0.022, 0.165, 0.15, 0.258, 1.72));
  add('c02-planter-bronze-handrails', handrailGeos, bronzeTrim, 'foundation', [0, -0.14, 0.22], 'accent', {
    handrails: 2,
  });

  // Lobby glass wall, recessed 2.6 m, with four glazed door bays + mullions and transom.
  const entryGlassGeos: Batch = [];
  const entryFrameGeos: Batch = [];
  const entryWidth = entryRight - entryLeft;
  entryGlassGeos.push(
    box(entryWidth, 0.48, 0.03, (entryLeft + entryRight) / 2, 0.32, bridgeFrontZ - 0.26),
  );
  const entryBays = 4;
  for (let i = 0; i <= entryBays; i++) {
    entryFrameGeos.push(
      box(
        0.018,
        0.48,
        0.06,
        entryLeft + (entryWidth * i) / entryBays,
        0.32,
        bridgeFrontZ - 0.245,
      ),
    );
  }
  entryFrameGeos.push(box(entryWidth, 0.022, 0.065, (entryLeft + entryRight) / 2, 0.515, bridgeFrontZ - 0.245));
  entryFrameGeos.push(box(entryWidth, 0.018, 0.065, (entryLeft + entryRight) / 2, 0.105, bridgeFrontZ - 0.245));
  entryFrameGeos.push(box(entryWidth, 0.014, 0.06, (entryLeft + entryRight) / 2, 0.41, bridgeFrontZ - 0.24));
  // Slim vertical door pulls at the meeting stiles of the four sliding door bays.
  for (let i = 0; i < entryBays; i++) {
    const center = entryLeft + (entryWidth * (i + 0.5)) / entryBays;
    entryFrameGeos.push(box(0.012, 0.12, 0.014, center - 0.055, 0.24, bridgeFrontZ - 0.239));
    entryFrameGeos.push(box(0.012, 0.12, 0.014, center + 0.055, 0.24, bridgeFrontZ - 0.239));
  }
  // A03 (official audio "Threshold"): the entrance door is a glass revolving door. A 1.8 m
  // drum sits in the left-centre bay and projects from the recessed glazed screen, still
  // behind the bridge front (z = 0.75). Kept in its own batch so the four-bay screen bounds
  // stay measurable for the earlier entrance test.
  const revolvingGeos: Batch = [];
  const revolvingCx = entryLeft + entryWidth * 0.27;
  const revolvingCz = bridgeFrontZ - 0.25;
  const revolvingR = 0.09;
  const revolvingBaseY = 0.105;
  const revolvingH = 0.305;
  revolvingGeos.push(
    new THREE.CylinderGeometry(revolvingR, revolvingR, revolvingH, 24, 1, true).translate(
      revolvingCx,
      revolvingBaseY + revolvingH / 2,
      revolvingCz,
    ),
  );
  // Three glass door leaves meeting at the spindle.
  for (let w = 0; w < 3; w++) {
    const leaf = new THREE.BoxGeometry(revolvingR, revolvingH, 0.005);
    leaf.translate(revolvingR / 2, revolvingBaseY + revolvingH / 2, 0);
    leaf.rotateY((w / 3) * Math.PI * 2 + 0.3);
    leaf.translate(revolvingCx, 0, revolvingCz);
    revolvingGeos.push(leaf);
  }
  // Metal top/bottom glazing rings, six drum stiles and the centre spindle.
  for (const ry of [revolvingBaseY, revolvingBaseY + revolvingH]) {
    entryFrameGeos.push(
      new THREE.RingGeometry(revolvingR - 0.006, revolvingR + 0.006, 24)
        .rotateX(-Math.PI / 2)
        .translate(revolvingCx, ry, revolvingCz),
    );
  }
  for (let k = 0; k < 6; k++) {
    const ka = (k / 6) * Math.PI * 2 + 0.15;
    entryFrameGeos.push(
      box(
        0.008,
        revolvingH,
        0.008,
        revolvingCx + Math.cos(ka) * revolvingR,
        revolvingBaseY + revolvingH / 2,
        revolvingCz + Math.sin(ka) * revolvingR,
      ),
    );
  }
  entryFrameGeos.push(
    new THREE.CylinderGeometry(0.007, 0.007, revolvingH, 8).translate(
      revolvingCx,
      revolvingBaseY + revolvingH / 2,
      revolvingCz,
    ),
  );

  add('c02-lobby-entrance-glazing', entryGlassGeos, skylightGlass, 'facade', [0, -0.15, 0.25], 'glazing', {
    doorType: 'glass revolving door in a four-bay glazed screen',
    source: 'Guggenheim official audio Threshold: the entrance is a glass revolving door',
  });
  add('c02-entrance-vestibule-frames', entryFrameGeos, aluminiumTrim, 'facade', [0, -0.14, 0.26], 'accent');
  add('c02-lobby-entrance-glazing-revolving-door', revolvingGeos, skylightGlass, 'facade', [0, -0.14, 0.26], 'glazing', {
    type: 'glass revolving door',
    diameterMeters: revolvingR * 2 * 10,
    heightMeters: revolvingH * 10,
    source: 'Guggenheim official audio Threshold: entrance has a glass revolving door',
  });

  // A03 "Threshold": a 4 ft (1.22 m) bronze medallion is set into the entrance floor with a
  // globe relief and the inscription "Let each man exercise the art he knows — Aristophanes".
  // The lettering is deliberately schematic at this scale (metadata carries the full text).
  const entryMedallionGeos: Batch = [];
  const medCx = (entryLeft + entryRight) / 2;
  const medCz = bridgeFrontZ - 0.15;
  const medR = 4 * 0.3048 * UNIT * 0.5;
  entryMedallionGeos.push(new THREE.CircleGeometry(medR, 36).rotateX(-Math.PI / 2).translate(medCx, 0.0815, medCz));
  entryMedallionGeos.push(
    new THREE.RingGeometry(medR - 0.006, medR - 0.001, 36).rotateX(-Math.PI / 2).translate(medCx, 0.0835, medCz),
  );
  entryMedallionGeos.push(
    new THREE.RingGeometry(medR * 0.64, medR * 0.68, 32).rotateX(-Math.PI / 2).translate(medCx, 0.0835, medCz),
  );
  for (const dz of [-0.03, 0.03]) {
    entryMedallionGeos.push(box(medR * 1.28, 0.004, 0.0035, medCx, 0.0845, medCz + dz));
  }
  for (const dx of [-0.026, 0.028]) {
    entryMedallionGeos.push(box(0.007, 0.004, medR * 0.94, medCx + dx, 0.0845, medCz));
  }
  entryMedallionGeos.push(new THREE.CircleGeometry(medR * 0.28, 20).rotateX(-Math.PI / 2).translate(medCx, 0.086, medCz - 0.0005));
  add('c02-entry-bronze-floor-medallion', entryMedallionGeos, bronzeTrim, 'foundation', [0, -0.1, 0.28], 'accent', {
    diameterFeet: 4,
    diameterMeters: 4 * 0.3048,
    inscription: 'Let each man exercise the art he knows — Aristophanes',
    globeRelief: true,
    location: 'entrance floor',
    source: 'Guggenheim official audio Threshold: 4 ft bronze medallion with globe and inscription',
  });

  // Warm recessed circular downlights in the portal soffit (visible in the 2022 photo).
  const downlightGeos: Batch = [];
  for (const lx of [entryLeft + 0.12, entryLeft + 0.34, entryLeft + 0.56, entryLeft + 0.78]) {
    downlightGeos.push(cylinder(0.028, 0.028, 0.006, lx, 0.553, 0.62, 16));
  }
  add('c02-entry-soffit-downlights', downlightGeos, warmLamp, 'facade', [0, -0.08, 0.3], 'recess', {
    downlightCount: 4,
    recessedInSoffit: true,
  });

  // Widely spaced applied metal frieze letters: THE SOLOMON R GUGGENHEIM MUSEUM (27 glyphs).
  // The bowl overlaps the left end of the bridge, so the full phrase is set on the visible
  // right part of the fascia (in the real photo it spans the whole bridge front).
  const friezePixelW = 0.0035;
  const friezePixelH = 0.0048;
  const friezeTracking = 0.017;
  const friezeWordGap = 0.034;
  const friezeCenterX = 1.02;
  const friezeWidth = letteringWidth(FRIEZE_TEXT, friezePixelW, friezeTracking, friezeWordGap);
  const frieze = lettering(
    FRIEZE_TEXT,
    friezeCenterX - friezeWidth / 2,
    0.60,
    bridgeFrontZ + 0.004,
    friezePixelW,
    friezePixelH,
    friezeTracking,
    friezeWordGap,
  );
  // The whole model is reflected in X (ctx.root.scale.x = -1) to put the Fifth Avenue
  // front toward the west with north at -X. The frieze is the only readable lettering:
  // mirror each pixel box about the phrase centre in model space, so the final root
  // reflection restores left-to-right reading and upright glyphs. This is a pure
  // translation of each box (no box scaling/negative box transforms), leaving winding
  // and normals untouched; the final world phrase is the original text shifted by -2.04.
  for (const geo of frieze.geos) {
    geo.computeBoundingBox();
    const oldCenterX = geo.boundingBox!.getCenter(new THREE.Vector3()).x;
    geo.translate(2 * (friezeCenterX - oldCenterX), 0, 0);
  }
  add('c02-fifth-avenue-frieze-lettering', frieze.geos, letterMetal, 'facade', [0, -0.14, 0.26], 'accent', {
    text: FRIEZE_TEXT,
    glyphCount: frieze.glyphCount,
    appliedMetalLetters: true,
  });

  // Wright's red-square architect signature + builder credit plaque beside the doors.
  const plaqueX = 1.61;
  const plaqueY = 0.36;
  const plaqueZ = bridgeFrontZ + 0.006;
  const plaqueGeos: Batch = [box(0.22, 0.16, 0.008, plaqueX, plaqueY, plaqueZ)];
  add('c02-wright-cohen-signature-plaque', plaqueGeos, wrightCream, 'facade', [0, -0.14, 0.26], 'accent', {
    architect: 'Frank Lloyd Wright',
    builder: 'George N. Cohen',
    years: '1943 / 1959',
    redSquareSignature: true,
  });
  const redSquareGeos: Batch = [box(0.044, 0.058, 0.008, plaqueX - 0.066, plaqueY + 0.012, plaqueZ + 0.006)];
  add('c02-wright-red-square-signature', redSquareGeos, signatureRed, 'facade', [0, -0.14, 0.26], 'accent', {
    wrightSignatureTile: true,
  });
  const inscriptionGeos: Batch = [];
  inscriptionGeos.push(box(0.036, 0.005, 0.006, plaqueX - 0.07, plaqueY + 0.058, plaqueZ + 0.006));
  inscriptionGeos.push(box(0.036, 0.005, 0.006, plaqueX - 0.07, plaqueY + 0.048, plaqueZ + 0.006));
  inscriptionGeos.push(box(0.105, 0.011, 0.006, plaqueX + 0.044, plaqueY + 0.034, plaqueZ + 0.006));
  inscriptionGeos.push(box(0.14, 0.008, 0.006, plaqueX + 0.03, plaqueY - 0.012, plaqueZ + 0.006));
  add('c02-wright-cohen-signature-inscription', inscriptionGeos, darkMullion, 'facade', [0, -0.14, 0.26], 'dark', {
    inscriptionLines: 4,
    inscription: '1943 1959 ARCHITECT GEORGE N. COHEN BUILDER',
  });

  // ── 2. Inverted-Ziggurat Spiral Rotunda (29.3 m / 5 broad helical bands) ──
  const spiralWallGeos: Batch = [];
  const spiralSeamGeos: Batch = [];
  const clerestoryGlass: Batch = [];
  const structuralWebs: Batch = [];

  spiralWallGeos.push(
    buildHelicalParapetBand(
      SPIRAL_TURNS,
      54,
      0.48,
      SPIRAL_TOP,
      1.22,
      1.58,
      SPIRAL_BAND_H,
      0.18,
      ROT_X,
      ROT_Z,
    ),
  );
  // Crisp helical top drip-lip trim running along the whole spiral crest.
  spiralSeamGeos.push(
    buildHelicalParapetBand(
      SPIRAL_TURNS,
      54,
      0.48 + SPIRAL_BAND_H - 0.009,
      SPIRAL_TOP + SPIRAL_BAND_H - 0.009,
      1.22 + 0.068,
      1.58 + 0.068,
      0.012,
      0.024,
      ROT_X,
      ROT_Z,
      0.002,
    ),
  );
  // Subtle concrete formwork / expansion joint score lines on the spiralling parapet skin.
  const scoreSteps = 48;
  for (let i = 0; i < scoreSteps; i++) {
    const t = (i + 0.5) / scoreSteps;
    const angle = t * SPIRAL_TURNS * Math.PI * 2 + 0.45;
    const y0 = THREE.MathUtils.lerp(0.48, SPIRAL_TOP, t);
    const rBot = THREE.MathUtils.lerp(1.22, 1.58, t) + 0.0015;
    const rTop = rBot + 0.068;
    spiralSeamGeos.push(
      bar(
        [ROT_X + Math.cos(angle) * rBot, y0, ROT_Z + Math.sin(angle) * rBot],
        [ROT_X + Math.cos(angle) * rTop, y0 + SPIRAL_BAND_H - 0.012, ROT_Z + Math.sin(angle) * rTop],
        0.003,
        0.004,
      ),
    );
  }

  // Crowning top horizontal parapet drum (y 2.34 → 2.74, r 1.58 → 1.66) + crisp lip molding.
  const topCapProfile: Plan[] = [
    [1.40, 2.34],
    [1.60, 2.34],
    [1.675, 2.74],
    [1.44, 2.74],
    [1.40, 2.34],
  ];
  spiralWallGeos.push(lathe(topCapProfile, ROT_X, 0, ROT_Z, 64));
  spiralSeamGeos.push(cylinder(1.68, 1.68, 0.026, ROT_X, 2.725, ROT_Z, 64));

  // Recessed continuous aluminum-glazed clerestory drum tucked inside the white bands.
  clerestoryGlass.push(cylinder(1.06, 1.40, 1.98, ROT_X, 0.54, ROT_Z, 48));

  // 12 heavy radial structural web walls (30° apart) + 24 fine intermediate steel mullions.
  // A02 (official skylight article): the skylight is carried by concrete structural supports
  // that continue down as perimeter web walls; only the intermediate glazing bars are metal.
  // Each concrete web is drawn as a pair of flanges (0.36 m overall) so the wall reads as a
  // real element rather than a hairline; the 24 metal mullions stay in their own material.
  const fineMullionGeos: Batch = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const isMajorWeb = i % 3 === 0;
    const rB = 1.064;
    const rT = 1.404;
    const pBot: Point = [ROT_X + Math.cos(a) * rB, 0.54, ROT_Z + Math.sin(a) * rB];
    const pTop: Point = [ROT_X + Math.cos(a) * rT, 2.52, ROT_Z + Math.sin(a) * rT];
    if (isMajorWeb) {
      const tx = -Math.sin(a) * 0.012;
      const tz = Math.cos(a) * 0.012;
      structuralWebs.push(
        bar([pBot[0] + tx, pBot[1], pBot[2] + tz], [pTop[0] + tx, pTop[1], pTop[2] + tz], 0.012, 0.02),
      );
      structuralWebs.push(
        bar([pBot[0] - tx, pBot[1], pBot[2] - tz], [pTop[0] - tx, pTop[1], pTop[2] - tz], 0.012, 0.02),
      );
    } else {
      fineMullionGeos.push(bar(pBot, pTop, 0.008, 0.011));
    }
  }

  // Cylindrical stair/elevator core tucked behind the main spiral with reveal bands.
  spiralWallGeos.push(cylinder(0.42, 0.42, 2.58, ROT_X - 0.92, 0.08, ROT_Z - 0.88, 28));
  spiralSeamGeos.push(cylinder(0.435, 0.435, 0.032, ROT_X - 0.92, 2.64, ROT_Z - 0.88, 28));
  for (const ry of [0.85, 1.45, 2.05]) {
    spiralSeamGeos.push(cylinder(0.43, 0.43, 0.018, ROT_X - 0.92, ry, ROT_Z - 0.88, 28));
  }

  add('c03-inverted-ziggurat-spiral-rotunda', spiralWallGeos, wrightCream, 'structure', [-0.25, 0.35, 0.20], 'stone', {
    turns: SPIRAL_TURNS,
    visibleBands: 5,
    bandHeight: SPIRAL_BAND_H,
    turnRise: (SPIRAL_TOP - 0.48) / SPIRAL_TURNS,
    bottomRadius: 1.22,
    topRadius: 1.66,
    flared: true,
  });
  add('c03-spiral-expansion-joints', spiralSeamGeos, warmAccent, 'facade', [-0.25, 0.36, 0.20]);
  add('c04-continuous-clerestory-ribbons', clerestoryGlass, skylightGlass, 'facade', [-0.25, 0.35, 0.20], 'glazing', {
    recessedBehindParapet: true,
  });
  add('c04-radial-structural-webs', structuralWebs, wrightCream, 'structure', [-0.25, 0.38, 0.20], 'stone', {
    webWalls: 12,
    webAngularSpacingDegrees: 30,
    fineMullions: 24,
    material: 'cast concrete web walls (gunite finish)',
    source: 'Guggenheim official skylight article: concrete structural supports continue down as perimeter web walls',
  });
  add('c04-fine-clerestory-mullions', fineMullionGeos, darkMullion, 'facade', [-0.25, 0.38, 0.20], 'dark', {
    fineMullions: 24,
    material: 'aluminium glazing bars',
  });

  // ── 3. Top roof terrace, 58 ft twelve-sector oculus (169 glass panes) + 3 small skylights ──
  const terraceTopY = 2.74;
  const terraceGeos: Batch = [];
  terraceGeos.push(
    lathe(
      [
        [0.86, terraceTopY],
        [1.44, terraceTopY],
        [1.44, terraceTopY - 0.06],
        [0.86, terraceTopY - 0.06],
        [0.86, terraceTopY],
      ],
      ROT_X,
      0,
      ROT_Z,
      64,
    ),
  );
  add('c05-oculus-roof-terrace', terraceGeos, wrightCream, 'crown', [-0.25, 1.08, 0.20], 'stone', {
    deckY: terraceTopY,
    innerRadius: 0.86,
    outerRadius: 1.44,
    smallSkylights: 3,
  });

  const domeBaseY = terraceTopY;
  const domePeakY = ROTUNDA_H;
  const domeRise = domePeakY - domeBaseY;
  const domeProfile: Plan[] = [
    [DOME_RADIUS, 0],
    [DOME_RADIUS * 0.86, domeRise * 0.26],
    [DOME_RADIUS * 0.66, domeRise * 0.56],
    [DOME_RADIUS * 0.42, domeRise * 0.79],
    [DOME_RADIUS * 0.20, domeRise * 0.93],
    [0.05, domeRise],
  ];
  const domeY = (radius: number) => {
    for (let i = 0; i < domeProfile.length - 1; i++) {
      const [r0, y0] = domeProfile[i];
      const [r1, y1] = domeProfile[i + 1];
      if (radius <= r0 && radius >= r1) {
        const t = (radius - r0) / (r1 - r0);
        return THREE.MathUtils.lerp(y0, y1, t);
      }
    }
    return domeRise;
  };

  const oculusGlassGeos: Batch = [];
  const oculusFrameGeos: Batch = [];
  const oculusMullionGeos: Batch = [];
  oculusGlassGeos.push(lathe(domeProfile, ROT_X, domeBaseY, ROT_Z, 72));
  // Base compression ring at the 58 ft opening.
  oculusFrameGeos.push(
    lathe(
      [
        [DOME_RADIUS - 0.018, 0.0],
        [DOME_RADIUS + 0.036, 0.012],
        [DOME_RADIUS + 0.036, 0.04],
        [DOME_RADIUS - 0.012, 0.03],
        [DOME_RADIUS - 0.018, 0.0],
      ],
      ROT_X,
      domeBaseY,
      ROT_Z,
      72,
    ),
  );

  // 12 primary radial concrete ribs following the shallow dome.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const onDome = ([r, y]: Plan): Point => [
      ROT_X + Math.cos(a) * r,
      domeBaseY + y + 0.004,
      ROT_Z + Math.sin(a) * r,
    ];
    for (let j = 0; j < domeProfile.length - 1; j++) {
      oculusFrameGeos.push(bar(onDome(domeProfile[j]), onDome(domeProfile[j + 1]), 0.02, 0.02));
    }
  }

  // 12 sectors × 14 panes = 168 + one 12-gon centre cap = 169 (official Guggenheim skylight count).
  const oculusRows = [
    { rOuter: DOME_RADIUS, rInner: 0.69, panes: 4 },
    { rOuter: 0.69, rInner: 0.5, panes: 4 },
    { rOuter: 0.5, rInner: 0.3, panes: 3 },
    { rOuter: 0.3, rInner: 0.1, panes: 3 },
  ];
  for (const row of oculusRows) {
    for (let sector = 0; sector < 12; sector++) {
      for (let k = 1; k < row.panes; k++) {
        const a = ((sector + k / row.panes) / 12) * Math.PI * 2;
        const pOuter: Point = [
          ROT_X + Math.cos(a) * row.rOuter,
          domeBaseY + domeY(row.rOuter) + 0.006,
          ROT_Z + Math.sin(a) * row.rOuter,
        ];
        const pInner: Point = [
          ROT_X + Math.cos(a) * row.rInner,
          domeBaseY + domeY(row.rInner) + 0.006,
          ROT_Z + Math.sin(a) * row.rInner,
        ];
        oculusMullionGeos.push(bar(pOuter, pInner, 0.007, 0.009));
      }
    }
    // concentric tension ring at the inner edge of each pane row
    if (row.rInner > 0.11) {
      const ringY = domeBaseY + domeY(row.rInner) + 0.005;
      const segs = 36;
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2;
        const a1 = ((s + 1) / segs) * Math.PI * 2;
        oculusFrameGeos.push(
          bar(
            [ROT_X + Math.cos(a0) * row.rInner, ringY, ROT_Z + Math.sin(a0) * row.rInner],
            [ROT_X + Math.cos(a1) * row.rInner, ringY, ROT_Z + Math.sin(a1) * row.rInner],
            0.013,
            0.013,
          ),
        );
      }
    }
  }
  // The one polygonal (12-sided) centre cap where the 12 slices meet.
  oculusGlassGeos.push(cylinder(0.1, 0.1, 0.01, ROT_X, domePeakY - 0.01, ROT_Z, 12));
  for (let s = 0; s < 12; s++) {
    const a0 = (s / 12) * Math.PI * 2;
    const a1 = ((s + 1) / 12) * Math.PI * 2;
    oculusFrameGeos.push(
      bar(
        [ROT_X + Math.cos(a0) * 0.1, domePeakY - 0.005, ROT_Z + Math.sin(a0) * 0.1],
        [ROT_X + Math.cos(a1) * 0.1, domePeakY - 0.005, ROT_Z + Math.sin(a1) * 0.1],
        0.011,
        0.011,
      ),
    );
  }

  add('c05-oculus-dome-skylight', oculusGlassGeos, skylightGlass, 'crown', [-0.25, 1.10, 0.20], 'glazing', {
    sectors: 12,
    panesPerSector: 14,
    paneRowsPerSector: oculusRows.map((row) => row.panes),
    centralPolygonalCapSides: 12,
    totalGlassPanes: 169,
    spanMeters: 17.68,
    spanFeet: 58,
  });
  add('c05-twelve-spoke-oculus-ribs', oculusFrameGeos, wrightCream, 'crown', [-0.25, 1.18, 0.20], 'stone', {
    primaryRibs: 12,
    ribAngularSpacingDegrees: 30,
    centreCapSides: 12,
  });
  add('c05-oculus-secondary-mullions', oculusMullionGeos, darkMullion, 'crown', [-0.25, 1.15, 0.20], 'dark', {
    sectors: 12,
    panesPerSector: 14,
    paneRowsPerSector: oculusRows.map((row) => row.panes),
    totalGlassPanes: 169,
  });

  // Three small skylights set into the parapet roof terrace around the dome (LPC).
  const terraceSkylightGeos: Batch = [];
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    terraceSkylightGeos.push(radialPanel(ROT_X, ROT_Z, 1.16, a, 0.22, 0.012, 0.12, terraceTopY + 0.007));
  }
  add('c05-oculus-three-terrace-skylights', terraceSkylightGeos, skylightGlass, 'crown', [-0.25, 1.14, 0.20], 'glazing', {
    count: 3,
    placement: 'parapet roof terrace around the dome',
  });

  // ── 4. Monitor / small rotunda (48 ft across × 48 ft high; 4 storeys, two cantilevered) ──
  const monitorGeos: Batch = [];
  const monitorGlass: Batch = [];
  const monitorTrim: Batch = [];
  const monitorArcGeos: Batch = [];
  const monitorSlabGeos: Batch = [];
  const monitorRoofGeos: Batch = [];
  const monitorSoffitGeos: Batch = [];
  const monitorShaftGeos: Batch = [];

  // Two plain round lower storeys.
  monitorGeos.push(cylinder(MONITOR_RADIUS, MONITOR_RADIUS, 0.52, MON_X, 0.08, MON_Z, 40));
  // Outward flare under the cantilevered third storey.
  monitorGeos.push(cylinder(0.56, 0.66, 0.075, MON_X, 0.6, MON_Z, 40));
  // Third storey: cantilevered glazed drum with sagging semicircular scallop panes.
  monitorGlass.push(cylinder(0.65, 0.65, 0.19, MON_X, 0.675, MON_Z, 40));
  monitorGeos.push(cylinder(0.66, 0.65, 0.04, MON_X, 0.865, MON_Z, 40));
  const monitorArcRadius = 0.655;
  const monitorArcBays = 16;
  for (let bay = 0; bay < monitorArcBays; bay++) {
    const a = ((bay + 0.5) / monitorArcBays) * Math.PI * 2;
    const half = Math.sin(Math.PI / monitorArcBays) * monitorArcRadius;
    const topY = 0.855;
    let prev: Point | null = null;
    for (let k = 0; k <= 10; k++) {
      const s = -half + (2 * half * k) / 10;
      const drop = Math.sqrt(Math.max(0, half * half - s * s));
      const point: Point = [
        MON_X + Math.cos(a) * monitorArcRadius - Math.sin(a) * s,
        topY - drop,
        MON_Z + Math.sin(a) * monitorArcRadius + Math.cos(a) * s,
      ];
      if (prev) monitorArcGeos.push(bar(prev, point, 0.008, 0.008));
      prev = point;
    }
  }
  for (let i = 0; i < monitorArcBays; i++) {
    const a = (i / monitorArcBays) * Math.PI * 2;
    monitorTrim.push(
      bar(
        [MON_X + Math.cos(a) * 0.653, 0.675, MON_Z + Math.sin(a) * 0.653],
        [MON_X + Math.cos(a) * 0.653, 0.865, MON_Z + Math.sin(a) * 0.653],
        0.009,
        0.014,
      ),
    );
  }

  // Broad square terrace, rotated 45° (the angular slab in the 2022/2026 photos).
  monitorSlabGeos.push(
    new THREE.BoxGeometry(1.42, 0.085, 1.42).rotateY(Math.PI / 4).translate(MON_X, 0.9475, MON_Z),
  );

  // Fourth storey: ribbon windows, 24 mullions, upper fascia.
  monitorGlass.push(cylinder(0.62, 0.62, 0.16, MON_X, 0.99, MON_Z, 40));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    monitorTrim.push(
      bar(
        [MON_X + Math.cos(a) * 0.625, 0.99, MON_Z + Math.sin(a) * 0.625],
        [MON_X + Math.cos(a) * 0.625, 1.15, MON_Z + Math.sin(a) * 0.625],
        0.008,
        0.012,
      ),
    );
  }
  monitorTrim.push(cylinder(0.632, 0.632, 0.012, MON_X, 1.068, MON_Z, 40));
  monitorGeos.push(cylinder(0.62, 0.72, 0.1, MON_X, 1.15, MON_Z, 40));

  // Hexagonal dark "saucer" roof with a lozenge (petal) pattern across its soffit.
  monitorRoofGeos.push(cylinder(MONITOR_ROOF_R, 0.3, 0.12, MON_X, 1.25, MON_Z, 6));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const eave: Point = [
      MON_X + Math.cos(a) * MONITOR_ROOF_R,
      1.25,
      MON_Z + Math.sin(a) * MONITOR_ROOF_R,
    ];
    const peak: Point = [MON_X + Math.cos(a) * 0.3, 1.37, MON_Z + Math.sin(a) * 0.3];
    monitorTrim.push(bar(eave, peak, 0.014, 0.014));
  }
  for (let i = 0; i < 24; i++) {
    const a0 = ((i + 0.5) / 24) * Math.PI * 2;
    const a1 = ((i + 1.5) / 24) * Math.PI * 2;
    monitorSoffitGeos.push(
      bar(
        [MON_X + Math.cos(a0) * 0.42, 1.247, MON_Z + Math.sin(a0) * 0.42],
        [MON_X + Math.cos(a1) * 0.76, 1.247, MON_Z + Math.sin(a1) * 0.76],
        0.05,
        0.008,
      ),
    );
    monitorSoffitGeos.push(
      bar(
        [MON_X + Math.cos(a1) * 0.76, 1.247, MON_Z + Math.sin(a1) * 0.76],
        [MON_X + Math.cos(a0) * 0.42, 1.247, MON_Z + Math.sin(a0) * 0.42],
        0.012,
        0.008,
      ),
    );
  }

  // Lozenge-shaped glazed stair shaft interrupting the roof, bringing the monitor to 48 ft.
  monitorShaftGeos.push(cylinder(0.14, 0.14, MONITOR_HEIGHT - 1.37, MON_X, 1.37, MON_Z, 6));

  add('c06-monitor-small-rotunda', monitorGeos, wrightCream, 'structure', [0.45, 0.28, 0.15], 'stone', {
    diameterFeet: 48,
    heightFeet: 48,
    stories: 4,
    lowerRoundStories: 2,
    cantileveredUpperStories: 2,
  });
  add('c06-monitor-ribbon-windows', monitorGlass, skylightGlass, 'facade', [0.45, 0.28, 0.15], 'glazing');
  add('c06-monitor-scalloped-semicircle-panes', monitorArcGeos, aluminiumTrim, 'facade', [0.45, 0.30, 0.15], 'accent', {
    bays: monitorArcBays,
    shape: 'sagging semicircular scallop panes',
  });
  add('c06-monitor-window-mullions', monitorTrim, aluminiumTrim, 'facade', [0.45, 0.30, 0.15], 'accent', {
    thirdStoreyBays: monitorArcBays,
    fourthStoreyMullions: 24,
    roofHipRibs: 6,
  });
  add('c06-monitor-square-terrace', monitorSlabGeos, wrightCream, 'structure', [0.45, 0.32, 0.15], 'stone', {
    sides: 4,
    rotationDegrees: 45,
  });
  add('c06-monitor-hexagonal-saucer-roof', monitorRoofGeos, roofDark, 'crown', [0.45, 0.38, 0.15], 'dark', {
    sides: 6,
    lozengeSoffit: true,
    eaveDiameterMeters: MONITOR_ROOF_R * 2 * 10,
  });
  add('c06-monitor-lozenge-soffit', monitorSoffitGeos, bronzeTrim, 'crown', [0.45, 0.38, 0.15], 'accent', {
    lozengePetals: 24,
  });
  add('c06-monitor-roof-stair-shaft', monitorShaftGeos, skylightGlass, 'crown', [0.45, 0.42, 0.15], 'glazing', {
    shape: 'lozenge',
  });

  // ── 5. 1992 Gwathmey Siegel 10-storey limestone annex tower (135 ft + roof screen = 42.5 m) ──
  const annexWestX = 0.7;
  const annexZ = -2.1;
  const annexW = 35 * 0.3048 * UNIT; // 35 ft = 10.668 m across the Fifth Avenue (west) front (A05 p.109)
  const annexD = 100 * 0.3048 * UNIT; // 100 ft = 30.48 m (A05 p.109)
  const annexGeos: Batch = [];
  const annexGlassGeos: Batch = [];
  const annexScreensGeos: Batch = [];
  const annexGridGeos: Batch = [];
  const annexTrimGeos: Batch = [];
  const annexScreenTrimGeos: Batch = [];
  const annexRoofScreenGeos: Batch = [];

  annexGeos.push(
    box(annexW, ANNEX_BODY_H - 0.08, annexD, annexWestX, 0.08 + (ANNEX_BODY_H - 0.08) / 2, annexZ),
  );
  // Flat stone coping and recessed roof mechanical screen (the 42.5 m datum).
  annexGeos.push(box(annexW + 0.035, 0.027, annexD + 0.035, annexWestX, ANNEX_BODY_H + 0.0135, annexZ));
  const annexScreenTop = ANNEX_H;
  annexRoofScreenGeos.push(
    box(
      0.62,
      annexScreenTop - (ANNEX_BODY_H + 0.027),
      0.9,
      annexWestX - 0.05,
      (annexScreenTop + ANNEX_BODY_H + 0.027) / 2,
      annexZ - 0.28,
    ),
  );

  // 8 ft (2.44 m) limestone panel grid: 4 columns on the west face, 12 along the sides
  // (column counts are derived from the 35x100 ft size; actual panel counts remain unconfirmed).
  const gridModule = 8 * 0.3048 * UNIT;
  const annexCourses = Math.round((ANNEX_BODY_H - 0.08) / gridModule);
  const frontColumns = Math.round(annexW / gridModule);
  const sideColumns = Math.round(annexD / gridModule);
  for (let row = 1; row <= annexCourses - 1; row++) {
    const y = 0.08 + row * gridModule;
    annexGridGeos.push(box(annexW + 0.02, 0.008, annexD + 0.02, annexWestX, y, annexZ));
  }
  for (let col = 1; col < frontColumns; col++) {
    const x = annexWestX - annexW / 2 + col * (annexW / frontColumns);
    annexGridGeos.push(box(0.008, ANNEX_BODY_H - 0.1, 0.014, x, 0.08 + (ANNEX_BODY_H - 0.08) / 2, annexZ + annexD / 2 + 0.006));
    annexGridGeos.push(box(0.008, ANNEX_BODY_H - 0.1, 0.014, x, 0.08 + (ANNEX_BODY_H - 0.08) / 2, annexZ - annexD / 2 - 0.006));
  }
  for (let col = 1; col < sideColumns; col++) {
    const z = annexZ - annexD / 2 + col * (annexD / sideColumns);
    annexGridGeos.push(box(0.014, ANNEX_BODY_H - 0.1, 0.008, annexWestX + annexW / 2 + 0.006, 0.08 + (ANNEX_BODY_H - 0.08) / 2, z));
    annexGridGeos.push(box(0.014, ANNEX_BODY_H - 0.1, 0.008, annexWestX - annexW / 2 - 0.006, 0.08 + (ANNEX_BODY_H - 0.08) / 2, z));
  }

  // West (Fifth Avenue) face: four discreet horizontal slit windows high on the tower.
  const slitCentersY = [3.02, 3.26, 3.5, 3.74];
  const slitWidth = annexW * 0.42;
  const slitX = annexWestX + annexW * 0.22;
  for (const y of slitCentersY) {
    annexGlassGeos.push(box(slitWidth, 0.055, 0.022, slitX, y, annexZ + annexD / 2 + 0.007));
    for (let m = 1; m < 5; m++) {
      annexTrimGeos.push(
        box(0.012, 0.06, 0.03, slitX - slitWidth / 2 + (slitWidth * m) / 5, y, annexZ + annexD / 2 + 0.012),
      );
    }
  }

  // North / south faces: large multi-pane glass screens between the 8th and 10th floors.
  const screenBottom = 2.45;
  const screenHeight = 1.32;
  const screenWidthZ = 0.95;
  const screenCenterZ = annexZ + annexD / 2 - 0.08 - screenWidthZ / 2;
  for (const side of [-1, 1]) {
    const xSide = annexWestX + side * (annexW / 2 + 0.008);
    annexScreensGeos.push(box(0.022, screenHeight, screenWidthZ, xSide, screenBottom + screenHeight / 2, screenCenterZ));
    for (let c = 1; c < 5; c++) {
      annexScreenTrimGeos.push(
        box(
          0.03,
          screenHeight,
          0.012,
          xSide + side * 0.004,
          screenBottom + screenHeight / 2,
          screenCenterZ - screenWidthZ / 2 + (screenWidthZ * c) / 5,
        ),
      );
    }
    for (let r = 1; r < 8; r++) {
      annexScreenTrimGeos.push(
        box(
          0.03,
          0.012,
          screenWidthZ,
          xSide + side * 0.004,
          screenBottom + (screenHeight * r) / 8,
          screenCenterZ,
        ),
      );
    }
  }

  add('c07-1992-limestone-annex-tower', annexGeos, annexLimestone, 'structure', [0, 0.55, -0.65], 'stone', {
    year: 1992,
    architect: 'Gwathmey Siegel & Associates',
    stories: 10,
    widthFeet: 35,
    lengthFeet: 100,
    bodyHeightFeet: 135,
    bodyHeightMeters: 41.15,
    totalHeightMeters: 42.5,
  });
  add('c07-annex-stone-grid-courses', annexGridGeos, warmAccent, 'facade', [0, 0.55, -0.65], 'stone', {
    moduleFeet: 8,
    frontColumns,
    sideColumns,
    panelCourses: annexCourses,
  });
  add('c07-annex-west-slit-windows', annexGlassGeos, skylightGlass, 'facade', [0, 0.58, -0.68], 'glazing', {
    rows: slitCentersY.length,
    mullionsPerWindow: 5,
    elevation: 'upper west / Fifth Avenue face',
  });
  add('c07-annex-glass-screens', annexScreensGeos, skylightGlass, 'facade', [0, 0.58, -0.68], 'glazing', {
    screens: 2,
    columns: 5,
    rows: 8,
    floors: '8th–10th',
    elevations: 'north and south faces',
  });
  add('c07-annex-roof-mechanical-screen', annexRoofScreenGeos, annexLimestone, 'structure', [0, 0.6, -0.7], 'stone', {
    roofScreen: true,
    totalHeightMeters: 42.5,
  });
  add('c07-annex-window-mullions', annexTrimGeos, aluminiumTrim, 'facade', [0, 0.58, -0.68], 'accent');
  add('c07-annex-screen-mullions', annexScreenTrimGeos, aluminiumTrim, 'facade', [0, 0.58, -0.68], 'accent', {
    verticalMullions: 4,
    horizontalMullions: 7,
    screens: 2,
  });

  // The museum stands on the east side of Fifth Avenue and its west facade faces
  // the avenue. With +Z as that west front in this right-handed Y-up frame, +X is
  // south; reflect the whole composition in X so the Monitor and the 1992 annex
  // sit north of the main rotunda (-X), with the annex at the north-east (-X, -Z).
  ctx.root.scale.x = -1;
}
