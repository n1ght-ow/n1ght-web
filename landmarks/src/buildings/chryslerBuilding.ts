import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  relief,
  shape,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 38. CHRYSLER BUILDING (克莱斯勒大厦)
 * NYC LPC Landmark Designation Report LP-0992 (1978) is the primary source:
 * - Built 1928–30, William Van Alen; 77 stories, 1,046 ft (318.9 m), 185 ft vertex spire.
 * - Four-story base: polished black Shastone granite on the first story only, white Georgian
 *   marble on stories 2–4. Two three-story proscenium entrances (Lexington Ave & 42nd St)
 *   enframed by Shastone granite with patterned Nirosta steel/glass screens and revolving
 *   doors; one-story side entrance on 43rd Street; Nirosta-framed show windows on story 1
 *   and office windows on stories 2–4 with ornamental spandrels at the 2nd-floor windows.
 * - Setback at 16: white brick with white marble bands in a basket-weave pattern.
 * - Setback at 24: vertical white brick piers + three vertical window strips per face,
 *   aluminium spandrels, abstract reliefs at floors 20–22, and four 9 ft Nirosta
 *   conventionalised pineapple (palmette) corner ornaments about 2.74 m high.
 * - Floors 24–27: horizontal banding and grey/black zigzag brick motifs.
 * - 31st floor: projecting corner piers crowned by four huge Nirosta radiator-cap ornaments
 *   (spanning about 15 ft / 4.57 m) and a grey/white brick frieze of stylised racing cars
 *   with polished steel hubcaps.
 * - Tower shaft: three vertical strips of windows per face, continuous marble piers,
 *   vertical grey/white spandrels, and black horizontal brick banding at the corners.
 * - Setback at 61: eight Nirosta eagle-head gargoyles (two per corner).
 * - Crown: seven radiating terraced Nirosta steel arches with sunburst ribs and triangular
 *   vaulted windows; a faceted 56.4 m (185 ft) five-section vertex spire reaches 318.9 m.
 * Scale: 318.9 m = 8.40 world units (UNIT = 8.40 / 318.9 ≈ 0.0263405).
 */
const UNIT = 8.40 / 318.9;
const TOTAL_H = 318.9 * UNIT; // 8.400
const METRES = 1 / UNIT;
const FACE_ROTATIONS: [number, number, number, number] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

type Batch = THREE.BufferGeometry[];

export function buildChryslerBuilding(ctx: ArchitectureBuilderContext) {
  const darkGranite = stone(ctx, 0x2a2b2f, 0.38, 0.16, 'masonry');
  const whiteMarble = stone(ctx, 0xf0ece3, 0.44, 0.0, 'marble');
  const creamBrick = stone(ctx, 0xe4ded2, 0.76, 0.0, 'masonry');
  const darkBrick = stone(ctx, 0x48494d, 0.80, 0.0, 'masonry');
  // Tower-shaft spandrels: LPC LP-0992 p.4 "alternating vertical stripes in gray and white brick".
  // Stripe count/width and the gray value are visual estimates at this LOD; the white brick reuses creamBrick.
  const grayBrick = stone(ctx, 0xa5a39d, 0.82, 0.0, 'masonry');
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

  /**
   * Recessed window grid with mullions. All local geometry is authored on the +Z face and
   * rotated onto the four elevations, so the same real elevation logic applies on every face.
   */
  type WindowGridOptions = {
    centers?: number[];
    faces?: number[];
    skip?: (x: number, y: number, face: number) => boolean;
    bandSpandrels?: boolean;
    windowWidth?: number;
    windowHeightRatio?: number;
  };
  const addWindowGrid = (
    w: number,
    d: number,
    y0: number,
    y1: number,
    cols: number,
    rows: number,
    glassOut: Batch,
    spandrelOut: Batch,
    mullionOut: Batch,
    options: WindowGridOptions = {},
  ) => {
    const hw = w / 2;
    const hd = d / 2;
    const rowH = (y1 - y0) / rows;
    const centers = options.centers ?? Array.from({ length: cols }, (_, c) =>
      THREE.MathUtils.lerp(-hw + 0.09, hw - 0.09, cols === 1 ? 0.5 : c / (cols - 1)));
    const ww = options.windowWidth ?? Math.min(0.062, ((w - 0.18) / cols) * 0.62);
    const heightRatio = options.windowHeightRatio ?? 0.56;
    const faces = options.faces ?? [0, 1, 2, 3];
    for (const face of faces) {
      const rotY = FACE_ROTATIONS[face];
      for (let r = 0; r < rows; r++) {
        const wy = y0 + (r + 0.5) * rowH;
        for (const wx of centers) {
          if (options.skip?.(wx, wy, face)) continue;
          glassOut.push(box(ww, rowH * heightRatio, 0.016, wx, wy, hd + 0.002).rotateY(rotY));
          mullionOut.push(box(0.007, rowH * (heightRatio + 0.02), 0.022, wx, wy, hd + 0.004).rotateY(rotY));
        }
      }
    }
    if (options.bandSpandrels !== false) {
      for (let r = 0; r < rows; r++) {
        if (r % 2 !== 0) continue;
        const wy = y0 + (r + 0.5) * rowH;
        spandrelOut.push(box(w + 0.012, rowH * 0.16, d + 0.012, 0, wy - rowH * 0.36, 0));
      }
    }
  };

  // ---------------------------------------------------------------------------
  // 1. FOUR-STOREY STREET BASE (LPC LP-0992 p.3)
  //    Story 1: polished black Shastone granite.
  //    Stories 2–4: white Georgian marble.
  // ---------------------------------------------------------------------------
  const baseW = 61.0 * UNIT;
  const baseD = 61.0 * UNIT;
  const h4 = 17.0 * UNIT;
  const graniteH = h4 / 4; // exactly one story of the four-story base

  // The four-storey wall is a 0.07 u (≈2.7 m) facade skin over an inset solid core:
  // the two three-storey prosceniums and the 43rd Street door are genuinely cut through
  // it, so the Nirosta screens and revolving doors sit back inside a real vestibule.
  const facadeSkinT = 0.07;
  const baseStone: Batch = [];
  const baseMarble: Batch = [];
  const baseMetal: Batch = [];
  const baseGlass: Batch = [];
  const baseOfficeGlass: Batch = [];
  const baseSpandrels: Batch = [];
  const baseDoors: Batch = [];
  const sideEntrance: Batch = [];

  // Three-story proscenium portals on Lexington Ave (+Z) and 42nd St (+X).
  const portalOuter: Plan[] = [[-0.235, 0], [0.235, 0], [0.235, 0.200], [0, 0.345], [-0.235, 0.200]];
  const portalInner: Plan[] = [[-0.190, 0], [0.190, 0], [0.190, 0.175], [0, 0.300], [-0.190, 0.175]];
  let chevronScreenRibs = 0;

  // Cut the entrance bays through the granite + Georgian marble skin. The wall polygon
  // itself is notched (rather than relying on a decal/frame only): side walls and the
  // soffit of each opening come from the extrusion depth of the skin.
  const plainBand = (y0: number, y1: number): Plan[] => [
    [-baseW / 2, y0], [baseW / 2, y0], [baseW / 2, y1], [-baseW / 2, y1],
  ];
  const portalBand = (y0: number, y1: number): Plan[] => {
    const hw = portalInner[1][0];
    const shoulder = portalInner[2][1];
    const apex = portalInner[3][1];
    const p: Plan[] = [[-baseW / 2, y0], [-hw, y0]];
    if (y1 <= shoulder) {
      p.push([-hw, y1], [hw, y1], [hw, y0]);
    } else {
      p.push([-hw, shoulder], [0, apex], [hw, shoulder], [hw, y0]);
    }
    p.push([baseW / 2, y0], [baseW / 2, y1], [-baseW / 2, y1]);
    return p;
  };
  // 43rd Street side entrance (one storey): same notch logic, its own narrower pentagon.
  const sideHalfW = 0.074;
  const sideShoulder = 0.070;
  const sideApex = 0.086;
  const sideBand: Plan[] = [
    [-baseW / 2, 0], [-sideHalfW, 0], [-sideHalfW, sideShoulder], [0, sideApex],
    [sideHalfW, sideShoulder], [sideHalfW, 0], [baseW / 2, 0],
    [baseW / 2, graniteH], [-baseW / 2, graniteH],
  ];
  const addFacadeSkin = (plan: Plan[], out: Batch, rotY: number) => {
    out.push(
      new THREE.ExtrudeGeometry(shape(plan), { depth: facadeSkinT, bevelEnabled: false })
        .translate(0, 0, baseD / 2 - facadeSkinT)
        .rotateY(rotY),
    );
  };
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const granitePlan = face === 2 ? sideBand : face < 2 ? portalBand(0, graniteH) : plainBand(0, graniteH);
    const marblePlan = face < 2 ? portalBand(graniteH, h4) : plainBand(graniteH, h4);
    addFacadeSkin(granitePlan, baseStone, rotY);
    addFacadeSkin(marblePlan, baseMarble, rotY);
  }
  // Core set 0.07 u behind the skin: only visible inside the carved entrance bays.
  baseStone.push(box(baseW - facadeSkinT * 2, graniteH, baseD - facadeSkinT * 2, 0, graniteH / 2, 0));
  baseMarble.push(box(baseW - facadeSkinT * 2, h4 - graniteH, baseD - facadeSkinT * 2, 0, (graniteH + h4) / 2, 0));

  for (const rotY of [0, Math.PI / 2]) {
    // Shastone granite enframement with a genuine opening cut for the glass screen.
    baseStone.push(
      frameWithHole(portalOuter, portalInner, 0.030)
        .translate(0, 0, baseD / 2 - 0.005)
        .rotateY(rotY),
    );
    // Patterned metal-and-glass screen set at the back of the recessed vestibule.
    const recessBackZ = baseD / 2 - facadeSkinT + 0.004;
    baseGlass.push(relief(portalInner, 0.012).translate(0, 0, recessBackZ).rotateY(rotY));

    const screenZ = recessBackZ + 0.018;
    // Nested Art Deco chevrons across the fanlight.
    for (let k = 0; k < 4; k++) {
      const yS = 0.188 - k * 0.026;
      const apex = 0.298 - k * 0.026;
      const xw = 0.162 - k * 0.024;
      baseMetal.push(bar([-xw, yS, screenZ], [0, apex, screenZ], 0.006, 0.010).rotateY(rotY));
      baseMetal.push(bar([0, apex, screenZ], [xw, yS, screenZ], 0.006, 0.010).rotateY(rotY));
      chevronScreenRibs += 2;
    }
    // Vertical mullions and the entrance lintel.
    for (const mx of [-0.152, -0.085, 0, 0.085, 0.152]) {
      baseMetal.push(box(0.009, 0.178, 0.020, mx, 0.093, screenZ).rotateY(rotY));
    }
    baseMetal.push(box(0.30, 0.012, 0.022, 0, 0.092, screenZ).rotateY(rotY));

    // Two four-wing revolving doors per main entrance, recessed below the metal screen.
    for (const dx of [-0.075, 0.075]) {
      baseDoors.push(
        new THREE.CylinderGeometry(0.005, 0.005, 0.080, 8)
          .translate(dx, 0.050, screenZ + 0.008)
          .rotateY(rotY),
      );
      for (const ang of [0, Math.PI / 4, Math.PI / 2, Math.PI * 0.75]) {
        baseDoors.push(
          new THREE.BoxGeometry(0.052, 0.076, 0.004)
            .translate(0.026, 0, 0)
            .rotateY(ang)
            .translate(dx, 0.050, screenZ + 0.008)
            .rotateY(rotY),
        );
      }
    }
  }

  // First-story Nirosta-framed shop windows on all four elevations.
  for (const face of [0, 1, 2, 3]) {
    const rotY = FACE_ROTATIONS[face];
    for (const bx of [-0.62, -0.44, 0.44, 0.62]) {
      baseGlass.push(box(0.150, graniteH * 0.62, 0.020, bx, graniteH * 0.52, baseD / 2 + 0.004).rotateY(rotY));
      baseMetal.push(
        box(0.162, 0.008, 0.026, bx, graniteH * 0.85, baseD / 2 + 0.008).rotateY(rotY),
        box(0.162, 0.008, 0.026, bx, graniteH * 0.20, baseD / 2 + 0.008).rotateY(rotY),
        box(0.008, graniteH * 0.62, 0.026, bx - 0.079, graniteH * 0.52, baseD / 2 + 0.008).rotateY(rotY),
        box(0.008, graniteH * 0.62, 0.026, bx + 0.079, graniteH * 0.52, baseD / 2 + 0.008).rotateY(rotY),
        box(0.007, graniteH * 0.62, 0.026, bx, graniteH * 0.52, baseD / 2 + 0.008).rotateY(rotY),
      );
    }
  }

  // Office windows on stories 2–4 (regular grid, set flush with the facade).
  const baseRowH = (h4 - graniteH) / 3;
  const baseCols = Array.from({ length: 9 }, (_, c) =>
    THREE.MathUtils.lerp(-baseW / 2 + 0.09, baseW / 2 - 0.09, c / 8));
  const portalSkip = (x: number, y: number, face: number) =>
    (face === 0 || face === 1) && y < 0.36 && Math.abs(x) < 0.25;
  addWindowGrid(baseW, baseD, graniteH, h4, 9, 3, baseOfficeGlass, baseSpandrels, baseMetal, {
    skip: portalSkip,
    bandSpandrels: false,
    windowWidth: 0.060,
    windowHeightRatio: 0.55,
  });

  // Ornamental spandrels at the bases of the second-story windows.
  const secondStoreyY = graniteH + baseRowH * 0.5;
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    for (const wx of baseCols) {
      if (portalSkip(wx, secondStoreyY, face)) continue;
      const windowBase = secondStoreyY - baseRowH * 0.55 * 0.5;
      baseSpandrels.push(
        box(0.076, 0.012, 0.016, wx, windowBase - 0.007, baseD / 2 + 0.008).rotateY(rotY),
      );
      // Small chevron cut into each ornament.
      baseSpandrels.push(
        bar([wx - 0.024, windowBase - 0.010, baseD / 2 + 0.018], [wx, windowBase - 0.002, baseD / 2 + 0.018], 0.005, 0.010).rotateY(rotY),
        bar([wx, windowBase - 0.002, baseD / 2 + 0.018], [wx + 0.024, windowBase - 0.010, baseD / 2 + 0.018], 0.005, 0.010).rotateY(rotY),
      );
    }
  }

  // One-story side entrance on 43rd Street (west elevation, −Z in this scene).
  const sideRot = Math.PI;
  const sideOuter: Plan[] = [[-0.100, 0], [0.100, 0], [0.100, 0.086], [0, 0.108], [-0.100, 0.086]];
  const sideInner: Plan[] = [[-0.074, 0.006], [0.074, 0.006], [0.074, 0.070], [0, 0.086], [-0.074, 0.070]];
  sideEntrance.push(
    frameWithHole(sideOuter, sideInner, 0.026).translate(0, 0, baseD / 2 - 0.004).rotateY(sideRot),
    // Extend the centre mullion through the lower frame bar so it is not a
    // 0.062u-high bar floating inside the 43rd Street doorway.
    box(0.008, 0.080, 0.020, 0, 0.040, baseD / 2 + 0.016).rotateY(sideRot),
  );
  baseGlass.push(
    relief(sideInner, 0.010).translate(0, 0, baseD / 2 - facadeSkinT + 0.002).rotateY(sideRot),
  );

  const graniteMesh = add('c01-granite-street-base', baseStone, darkGranite, 'foundation', [0, -0.22, 0], 'dark');
  if (graniteMesh) {
    Object.assign(graniteMesh.userData, {
      graniteStories: 1,
      graniteWallTopMetres: 4.25,
      stone: 'polished Shastone black granite',
    });
  }
  const marbleMesh = add('c01-georgian-marble-upper-base', baseMarble, whiteMarble, 'foundation', [0, -0.22, 0]);
  if (marbleMesh) {
    Object.assign(marbleMesh.userData, {
      marbleStories: 3,
      marbleBaseMetres: 4.25,
      marbleTopMetres: 17,
      stone: 'white Georgian marble',
    });
  }
  const portalMesh = add('c01-base-deco-portals', baseMetal, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  if (portalMesh) {
    Object.assign(portalMesh.userData, {
      mainPortalCount: 2,
      portalStoreys: 3,
      chevronScreenRibs,
    });
  }
  const baseGlazingMesh = add('c01-base-glazing', baseGlass, glass, 'facade', [0, -0.10, 0], 'glazing');
  if (baseGlazingMesh) {
    Object.assign(baseGlazingMesh.userData, {
      storefrontWindows: 16,
      mainEntranceScreens: 2,
      sideEntranceGlazing: 1,
    });
  }
  const officeWindowCount = baseOfficeGlass.length;
  const officeWindowMesh = add('c01-upper-base-office-windows', baseOfficeGlass, glass, 'facade', [0, -0.10, 0], 'glazing');
  if (officeWindowMesh) {
    Object.assign(officeWindowMesh.userData, { storeys: [2, 3, 4], windowCount: officeWindowCount });
  }
  const spandrelCount = baseSpandrels.length;
  const baseSpandrelMesh = add('c01-second-storey-ornamental-spandrels', baseSpandrels, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  if (baseSpandrelMesh) {
    Object.assign(baseSpandrelMesh.userData, { storey: 2, ornamentCount: spandrelCount / 3 });
  }
  const doorMesh = add('c01-revolving-doors', baseDoors, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  if (doorMesh) {
    Object.assign(doorMesh.userData, { revolvingDoorCount: 4, wingsPerDoor: 4 });
  }
  const sideEntranceMesh = add('c01-43rd-street-side-entrance', sideEntrance, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  if (sideEntranceMesh) sideEntranceMesh.userData.storeys = 1;

  // ---------------------------------------------------------------------------
  // 2. LOWER SETBACKS — 4 to 31 (LPC LP-0992 pp.3–4)
  // ---------------------------------------------------------------------------
  const h16 = 64.0 * UNIT;
  const h24 = 96.0 * UNIT;
  const h31 = 123.0 * UNIT;
  const h61 = 232.0 * UNIT;
  const h65 = 248.0 * UNIT;

  const brickLower: Batch = [];
  const brickShaft: Batch = [];
  const setbackLedgers: Batch = [];

  // --- 4th to 16th floor setback: white brick + white marble basket-weave bands ---
  const w16 = baseW * 0.94;
  const w16Low = w16 * 0.92;
  const h16Low = h4 + (h16 - h4) * 0.65;
  const slabD = baseD * 0.42;
  const coreW = w16 * 0.44;
  brickLower.push(
    box(w16, h16 - h4, slabD, 0, (h4 + h16) / 2, 0),
    box(coreW, h16 - h4, w16, 0, (h4 + h16) / 2, 0),
    box(w16Low, h16Low - h4, w16Low, 0, (h4 + h16Low) / 2, 0),
  );

  const glassLower: Batch = [];
  const spandrelLower: Batch = [];
  const mullionLower: Batch = [];
  addWindowGrid(w16Low, w16Low, h4 + 0.04, h16Low, 10, 8, glassLower, spandrelLower, mullionLower);
  // The original model left the centre of this elevation blank: the deep central core
  // (25.2 m wide × 57.4 m deep) projects 2.3 m in front of the 65%-height block and
  // covers its centre window columns. Glaze the core's +Z/−Z faces from 4 to 16.
  addWindowGrid(coreW, w16, h4 + 0.04, h16, 5, 12, glassLower, spandrelLower, mullionLower, { faces: [0, 2] });
  // The upper (open light-court) part of the 16-story block had no windows before:
  // add the regular window grid on the front/back slab wings and the exposed east/west core faces.
  addWindowGrid(w16, slabD, h16Low, h16, 10, 4, glassLower, spandrelLower, mullionLower, { faces: [0, 2] });
  addWindowGrid(coreW, w16, h16Low, h16, 5, 4, glassLower, spandrelLower, mullionLower, { faces: [1, 3] });

  // Basket-weave: horizontal white marble bands + alternating vertical marble ties.
  const weaveBands: Batch = [];
  let weaveTieCount = 0;
  let weaveBandCount = 0;
  const lowerCols = Array.from({ length: 10 }, (_, c) =>
    THREE.MathUtils.lerp(-w16Low / 2 + 0.09, w16Low / 2 - 0.09, c / 9));
  const lowerRowH = (h16Low - h4 - 0.04) / 8;
  for (let k = 0; k < 7; k++) {
    const y = h4 + 0.04 + (k + 1) * lowerRowH;
    weaveBands.push(box(w16Low + 0.010, 0.018, w16Low + 0.010, 0, y, 0));
    weaveBandCount++;
    for (let face = 0; face < 4; face++) {
      const rotY = FACE_ROTATIONS[face];
      for (let gap = 0; gap < 9; gap++) {
        if ((gap + k) % 2 !== 0) continue;
        const xm = (lowerCols[gap] + lowerCols[gap + 1]) / 2;
        weaveBands.push(
          box(0.020, lowerRowH * 0.38, 0.018, xm, y - lowerRowH * 0.5, w16Low / 2 + 0.008).rotateY(rotY),
        );
        weaveTieCount++;
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const y = h16Low + (k + 0.5) * (h16 - h16Low) / 4;
    weaveBands.push(
      box(w16 + 0.012, 0.018, slabD + 0.012, 0, y, 0),
      box(coreW + 0.012, 0.018, w16 + 0.012, 0, y, 0),
    );
    weaveBandCount += 2;
  }

  // --- 16th to 24th floor setback: white brick piers + three vertical window strips ---
  const w24 = 44.5 * UNIT;
  brickLower.push(
    box(w24, h24 - h16, w24, 0, (h16 + h24) / 2, 0),
    box(w24 + 0.04, 0.045, w24 + 0.04, 0, h24, 0), // 24th-floor setback coping
  );
  const glassMid: Batch = [];
  const spandrelMid: Batch = [];
  const mullionMid: Batch = [];
  const piersMid: Batch = [];
  const reliefMid: Batch = [];
  const midCenters = [-0.36, 0, 0.36];
  addWindowGrid(w24, w24, h16 + 0.03, h24 - 0.06, 3, 7, glassMid, spandrelMid, mullionMid, {
    centers: midCenters,
    bandSpandrels: false,
    windowWidth: 0.115,
    windowHeightRatio: 0.55,
  });
  const midRowH = (h24 - 0.06 - (h16 + 0.03)) / 7;
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    for (let r = 0; r < 7; r++) {
      const wy = h16 + 0.03 + (r + 0.5) * midRowH;
      for (const cx of midCenters) {
        spandrelMid.push(
          box(0.118, midRowH * 0.20, 0.014, cx, wy - midRowH * 0.36, w24 / 2 + 0.004).rotateY(rotY),
        );
        if (r >= 3 && r <= 5) {
          reliefMid.push(
            new THREE.BoxGeometry(0.032, 0.032, 0.012)
              .rotateZ(Math.PI / 4)
              .translate(cx, wy + midRowH * 0.30, w24 / 2 + 0.010)
              .rotateY(rotY),
          );
        }
      }
    }
    for (const px of [-0.512, -0.18, 0.18, 0.512]) {
      piersMid.push(
        box(0.050, h24 - h16, 0.026, px, (h16 + h24) / 2, w24 / 2 + 0.007).rotateY(rotY),
      );
    }
  }

  // Four 9 ft (2.74 m) Nirosta conventionalised pineapple corner ornaments at the 24th floor.
  const pineapples: Batch = [];
  const leafShape: Plan[] = [
    [-0.010, 0], [-0.014, 0.0275], [-0.0092, 0.050], [0, 0.060], [0.0092, 0.050], [0.014, 0.0275], [0.010, 0],
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const angle = Math.atan2(sx, sz);
      const baseX = sx * (w24 / 2 + 0.012);
      const baseZ = sz * (w24 / 2 + 0.012);
      // Rounded pine-cone base and central bud.
      pineapples.push(
        new THREE.SphereGeometry(0.022, 10, 8)
          .scale(1.0, 1.25, 1.0)
          .translate(baseX, h24 + 0.020, baseZ),
      );
      // Fan of 7 conventionalised leaves (ridge ribs) around the corner diagonal.
      for (let i = -3; i <= 3; i++) {
        const rot = (i / 3) * 0.62;
        const geo = relief(leafShape, 0.012)
          .translate(-0.006, 0, 0)
          .rotateZ(rot)
          .translate(0, 0, -0.006);
        const mat = new THREE.Matrix4()
          .makeRotationY(angle)
          .setPosition(baseX, h24 + 0.012, baseZ);
        geo.applyMatrix4(mat);
        pineapples.push(geo);
      }
    }
  }

  // --- 24th–27th floor: horizontal bands & grey/black zigzag brick motifs ---
  const w31 = 36.5 * UNIT;
  brickLower.push(box(w31, h31 - h24, w31, 0, (h24 + h31) / 2, 0));
  // Projecting stone water-tables close the 4th, 16th and 31st-floor steps. The 24th and
  // 61st steps already had copings; these three ended as raw box edges. Sizes are
  // estimated belt-course proportions from the reference photographs, not surveyed.
  setbackLedgers.push(
    box(baseW + 0.045, 0.022, baseD + 0.045, 0, h4 - 0.011, 0),
    box(w16 + 0.040, 0.022, w16 + 0.040, 0, h16 + 0.011, 0),
    box(w31 + 0.036, 0.020, w31 + 0.036, 0, h31 - 0.010, 0),
  );
  const glassPodium: Batch = [];
  const spandrelPodium: Batch = [];
  const mullionPodium: Batch = [];
  addWindowGrid(w31, w31, h24 + 0.03, h31 - 0.16, 7, 5, glassPodium, spandrelPodium, mullionPodium);
  const zigzag: Batch = [];
  for (let row = 0; row < 3; row++) {
    const baseY = h24 + 0.050 + row * 0.060;
    for (let face = 0; face < 4; face++) {
      const rotY = FACE_ROTATIONS[face];
      const z = w31 / 2 + 0.010;
      const x0 = -w31 / 2 + 0.045;
      const x1 = w31 / 2 - 0.045;
      const segs = 14;
      const dx = (x1 - x0) / segs;
      for (let s = 0; s < segs; s++) {
        const ya = baseY + (s % 2 === 0 ? 0 : 0.028);
        const yb = baseY + ((s + 1) % 2 === 0 ? 0 : 0.028);
        zigzag.push(bar([x0 + s * dx, ya, z], [x0 + (s + 1) * dx, yb, z], 0.011, 0.011).rotateY(rotY));
      }
    }
  }
  zigzag.push(
    box(w31 + 0.014, 0.018, w31 + 0.014, 0, h24 + 0.034, 0),
    box(w31 + 0.014, 0.018, w31 + 0.014, 0, h24 + 0.240, 0),
  );

  // ---------------------------------------------------------------------------
  // 3. 31st FLOOR — automobile frieze (grey/white brick, steel hubcaps) and
  //    four projecting corner radiator-cap ornaments (about 15 ft span).
  // ---------------------------------------------------------------------------
  const friezeY = h31 - 0.085;
  const friezeBody: Batch = [box(w31 + 0.018, 0.115, w31 + 0.018, 0, friezeY, 0)];
  const friezeDark: Batch = [];
  const friezeSteel: Batch = [];
  let hubcapCount = 0;
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const z = w31 / 2 + 0.018;
    for (const carCenter of [-0.230, 0.230]) {
      const wheelXs = [carCenter - 0.078, carCenter + 0.078];
      for (const wx of wheelXs) {
        // Concentric dark brick wheel rings around a polished steel hubcap boss.
        friezeDark.push(
          new THREE.TorusGeometry(0.036, 0.008, 4, 16).translate(wx, friezeY, z).rotateY(rotY),
          new THREE.TorusGeometry(0.024, 0.005, 4, 16).translate(wx, friezeY, z).rotateY(rotY),
        );
        friezeSteel.push(
          new THREE.CylinderGeometry(0.012, 0.012, 0.014, 12)
            .rotateX(Math.PI / 2)
            // Seat the boss against the brick frieze face. The old +0.012 offset
            // left it suspended inside the inner wheel-ring hole by 0.014u.
            .translate(wx, friezeY, z - 0.002)
            .rotateY(rotY),
        );
        hubcapCount++;
      }
      // Swept fender arch over the wheel pair, plus three speed lines and a bonnet vent.
      friezeDark.push(
        new THREE.TorusGeometry(0.058, 0.008, 4, 14, Math.PI * 0.92)
          .rotateZ(Math.PI * 0.04)
          .translate(carCenter, friezeY, z)
          .rotateY(rotY),
      );
      for (let i = 0; i < 3; i++) {
        friezeDark.push(
          box(0.145, 0.006, 0.008, carCenter - 0.135, friezeY - 0.022 + i * 0.022, z).rotateY(rotY),
        );
      }
      friezeDark.push(box(0.032, 0.013, 0.008, carCenter + 0.010, friezeY + 0.048, z).rotateY(rotY));
    }
  }

  // Four oversized winged Chrysler radiator-cap ornaments at the 31st-floor corners.
  const radiatorCaps: Batch = [];
  let radiatorFeatherCount = 0;
  const capHalfSpan = 0.085; // one wing reaches 3.23 m along its face → ~4.57 m across the corner
  const radiatorCapSeatDrop = 0.004; // land the lowest feather on the 31st-floor water table
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const c = w31 / 2;
    for (const sx of [-1, 1]) {
      const capZ = c + 0.018;
      radiatorCaps.push(
        new THREE.SphereGeometry(0.027, 12, 8).translate(sx * c, h31 + 0.050 - radiatorCapSeatDrop, capZ).rotateY(rotY),
        new THREE.CylinderGeometry(0.011, 0.021, 0.032, 8)
          .translate(sx * c, h31 + 0.030 - radiatorCapSeatDrop, capZ)
          .rotateY(rotY),
      );
      for (let k = 0; k < 3; k++) {
        const L = 0.060 + k * 0.0125; // 0.060, 0.0725, 0.085 world
        const yb = h31 + 0.004 + k * 0.005 - radiatorCapSeatDrop;
        const yt = h31 + 0.030 + k * 0.013 - radiatorCapSeatDrop;
        const pts: Plan[] = [
          [sx * c, yb],
          [sx * (c - L * 0.45), yb + 0.004],
          [sx * (c - L), yt],
          [sx * (c - L * 0.94), yt + 0.007],
          [sx * (c - L * 0.50), yb + 0.016],
          [sx * c, yb + 0.020],
        ];
        radiatorCaps.push(
          relief(pts, 0.012).translate(0, 0, capZ - 0.006).rotateY(rotY),
        );
        radiatorFeatherCount++;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. MAIN TOWER SHAFT (32–61): three vertical window strips per face, marble
  //    piers, vertical spandrels and black brick corner banding (LPC p.4).
  // ---------------------------------------------------------------------------
  const wShaft = 31.8 * UNIT;
  brickShaft.push(box(wShaft, h61 - h31, wShaft, 0, (h31 + h61) / 2, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      brickShaft.push(
        box(0.155, h61 - h31, 0.155, sx * (wShaft / 2 - 0.06), (h31 + h61) / 2, sz * (wShaft / 2 - 0.06)),
      );
    }
  }

  const shaftGlass: Batch = [];
  const shaftSpandrel: Batch = [];
  const shaftSpandrelLight: Batch = [];
  const shaftMullion: Batch = [];
  const shaftPiers: Batch = [];
  const shaftCornerBands: Batch = [];
  const shaftRows = 22;
  const shaftY0 = h31 + 0.06;
  const shaftRowH = (h61 - h31 - 0.12) / shaftRows;
  const stripCenters = [-0.19, 0, 0.19];
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const hd = wShaft / 2;
    for (const cx of stripCenters) {
      for (let r = 0; r < shaftRows; r++) {
        const wy = shaftY0 + (r + 0.5) * shaftRowH;
        shaftGlass.push(box(0.106, shaftRowH * 0.60, 0.016, cx, wy, hd + 0.002).rotateY(rotY));
        shaftMullion.push(box(0.007, shaftRowH * 0.64, 0.022, cx, wy, hd + 0.004).rotateY(rotY));
        // LPC p.4: spandrels carry alternating vertical stripes in gray and white brick.
        // Each 0.115 u bay is split into three equal white–gray–white stripes over the same footprint.
        const stripeW = 0.115 / 3;
        for (const stripe of [-1, 0, 1]) {
          const out = stripe === 0 ? shaftSpandrel : shaftSpandrelLight;
          out.push(
            box(stripeW, shaftRowH * 0.22, 0.012, cx + stripe * stripeW, wy - shaftRowH * 0.36, hd + 0.003).rotateY(rotY),
          );
        }
      }
      // Continuous white marble pier on either side of every window strip.
      for (const px of [cx - 0.064, cx + 0.064]) {
        shaftPiers.push(box(0.024, h61 - h31, 0.022, px, (h31 + h61) / 2, hd + 0.008).rotateY(rotY));
      }
    }
    // Corner piers are horizontally banded with black brick on every story.
    for (const sx of [-1, 1]) {
      for (let r = 0; r < shaftRows; r++) {
        const wy = shaftY0 + (r + 0.5) * shaftRowH;
        shaftCornerBands.push(
          box(0.160, shaftRowH * 0.22, 0.016, sx * (wShaft / 2 - 0.06), wy, hd + 0.002).rotateY(rotY),
        );
      }
    }
  }

  // Floors 61–65 transitional Art Deco neck beneath the crown.
  const wNeck = 28.4 * UNIT;
  brickShaft.push(
    box(wNeck, h65 - h61, wNeck, 0, (h61 + h65) / 2, 0),
    box(wShaft + 0.04, 0.045, wShaft + 0.04, 0, h61, 0), // 61st-floor setback cornice ledge
  );
  const neckGlass: Batch = [];
  const neckSpandrel: Batch = [];
  const neckMullion: Batch = [];
  addWindowGrid(wNeck, wNeck, h61 + 0.04, h65 - 0.04, 5, 3, neckGlass, neckSpandrel, neckMullion);

  // 8 sculpted 61st-floor stainless eagle gargoyles (2 per corner).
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
      // Swept Art Deco streamlined cheek wing fins flanking each eagle head.
      bar([pBase[0] + px * 0.026, h61 + 0.045, pBase[2] + pz * 0.026], [pNeck[0] + px * 0.034, h61 + 0.088, pNeck[2] + pz * 0.034], 0.016, 0.018),
      bar([pBase[0] - px * 0.026, h61 + 0.045, pBase[2] - pz * 0.026], [pNeck[0] - px * 0.034, h61 + 0.088, pNeck[2] - pz * 0.034], 0.016, 0.018),
    );
  }

  add('c02-lower-setbacks-brick', brickLower, creamBrick, 'structure', [0, 0.25, 0]);
  add('c03-main-tower-shaft-brick', brickShaft, creamBrick, 'structure', [0, 0.65, 0]);
  add('c02-lower-setback-windows', glassLower, glass, 'facade', [0, 0.25, 0], 'glazing');
  add('c02-lower-setback-dark-bands', spandrelLower, darkBrick, 'facade', [0, 0.24, 0], 'dark');
  add('c02-lower-setback-mullions', mullionLower, stainlessTrim, 'facade', [0, 0.25, 0], 'accent');
  const weaveMesh = add('c04-basketweave-marble-bands', weaveBands, whiteMarble, 'facade', [0, 0.28, 0]);
  if (weaveMesh) {
    Object.assign(weaveMesh.userData, {
      horizontalBandCount: weaveBandCount,
      verticalTieCount: weaveTieCount,
      pattern: 'white brick with white marble basket-weave bands',
    });
  }
  const ledgerMesh = add('c02-setback-cornice-ledges', setbackLedgers, whiteMarble, 'structure', [0, 0.25, 0]);
  if (ledgerMesh) {
    Object.assign(ledgerMesh.userData, { ledgerLevelsMetres: [17, 64, 123], estimated: true });
  }
  const midWindowMesh = add('c04-mid-setback-window-strips', glassMid, glass, 'facade', [0, 0.55, 0], 'glazing');
  if (midWindowMesh) {
    Object.assign(midWindowMesh.userData, { windowStripsPerFace: 3, rows: 7 });
  }
  add('c04-mid-setback-aluminum-spandrels', spandrelMid, stainlessTrim, 'facade', [0, 0.55, 0], 'accent');
  add('c04-mid-setback-window-mullions', mullionMid, stainlessTrim, 'facade', [0, 0.55, 0], 'accent');
  const pierMesh = add('c04-white-brick-piers-16-24', piersMid, creamBrick, 'facade', [0, 0.55, 0]);
  if (pierMesh) pierMesh.userData.pierCount = 16;
  const reliefMesh = add('c04-abstract-spandrel-reliefs-20-22', reliefMid, stainlessTrim, 'facade', [0, 0.55, 0], 'accent');
  if (reliefMesh) {
    Object.assign(reliefMesh.userData, { spandrelFloors: [20, 21, 22], reliefCount: reliefMid.length });
  }
  const pineappleMesh = add('c04-24th-floor-nirosta-pineapples', pineapples, stainless, 'facade', [0, 0.72, 0], 'accent');
  if (pineappleMesh) {
    Object.assign(pineappleMesh.userData, {
      cornerOrnamentCount: 4,
      ornamentHeightMetres: 2.74,
      leavesPerOrnament: 7,
    });
  }
  add('c04-podium-windows', glassPodium, glass, 'facade', [0, 0.64, 0], 'glazing');
  add('c04-podium-dark-bands', spandrelPodium, darkBrick, 'facade', [0, 0.64, 0], 'dark');
  add('c04-podium-mullions', mullionPodium, stainlessTrim, 'facade', [0, 0.64, 0], 'accent');
  add('c04-zigzag-brick-band', zigzag, darkBrick, 'facade', [0, 0.70, 0], 'dark');
  add('c05-31st-frieze-brick-field', friezeBody, creamBrick, 'facade', [0, 0.78, 0]);
  add('c05-31st-frieze-automobile-relief', friezeDark, darkBrick, 'facade', [0, 0.80, 0], 'dark');
  const hubcapMesh = add('c05-31st-frieze-polished-hubcaps', friezeSteel, stainless, 'facade', [0, 0.80, 0], 'accent');
  if (hubcapMesh) {
    Object.assign(hubcapMesh.userData, { hubcapCount, automobilesPerFace: 2, wheelsPerAutomobile: 2 });
  }
  const radiatorMesh = add('c05-corner-radiator-cap-ornaments', radiatorCaps, stainless, 'facade', [0, 0.86, 0], 'accent');
  if (radiatorMesh) {
    Object.assign(radiatorMesh.userData, {
      radiatorCapCount: 4,
      wingFeatherCount: radiatorFeatherCount,
      wingspanMetres: 4.57,
      halfSpanMetres: capHalfSpan * METRES,
    });
  }
  add('c03-shaft-window-bands', shaftGlass, glass, 'facade', [0, 0.58, 0], 'glazing');
  const shaftGlassMesh = ctx.root.getObjectByName('chrysler-building:c03-shaft-window-bands');
  if (shaftGlassMesh) {
    Object.assign(shaftGlassMesh.userData, { windowStripsPerFace: 3, rows: shaftRows });
  }
  const shaftSpandrelMesh = add('c03-shaft-spandrel-panels', shaftSpandrel, grayBrick, 'facade', [0, 0.58, 0], 'dark');
  const shaftSpandrelLightMesh = add('c03-shaft-spandrel-panels-light', shaftSpandrelLight, creamBrick, 'facade', [0, 0.58, 0]);
  for (const mesh of [shaftSpandrelMesh, shaftSpandrelLightMesh]) {
    if (mesh) {
      Object.assign(mesh.userData, {
        stripesPerBay: 3,
        stripeOrder: ['white', 'gray', 'white'],
        pattern: 'alternating gray and white brick vertical stripes',
      });
    }
  }
  add('c03-shaft-window-mullions', shaftMullion, stainlessTrim, 'facade', [0, 0.58, 0], 'accent');
  const shaftPierMesh = add('c03-shaft-marble-piers', shaftPiers, whiteMarble, 'facade', [0, 0.58, 0], 'accent');
  if (shaftPierMesh) {
    Object.assign(shaftPierMesh.userData, { pierCount: 24, piersPerFace: 6, continuous: true });
  }
  const shaftCornerMesh = add('c03-corner-black-brick-bands', shaftCornerBands, darkBrick, 'facade', [0, 0.58, 0], 'dark');
  if (shaftCornerMesh) {
    Object.assign(shaftCornerMesh.userData, { corners: 4, bandRows: shaftRows });
  }
  add('c05-61-65-neck-windows', neckGlass, glass, 'facade', [0, 0.70, 0], 'glazing');
  add('c05-61-65-neck-dark-bands', neckSpandrel, darkBrick, 'facade', [0, 0.70, 0], 'dark');
  add('c05-61-65-neck-mullions', neckMullion, stainlessTrim, 'facade', [0, 0.70, 0], 'accent');
  const eagleMesh = add('c05-61st-floor-eagles', eagles, stainless, 'facade', [0, 0.95, 0], 'accent');
  if (eagleMesh) {
    Object.assign(eagleMesh.userData, { eagleCount: 8, eaglesPerCorner: 2 });
  }

  // ---------------------------------------------------------------------------
  // 5. TERRACED NIROSTA STAINLESS STEEL SUNBURST CROWN
  //    Seven concentric radiating arches, from the 65th floor (248 m) to the
  //    925 ft roof level (282.5 m), with sunburst ribs and triangular windows.
  // ---------------------------------------------------------------------------
  const crownSteel: Batch = [];
  const crownWindows: Batch = [];
  const crownRibs: Batch = [];
  const crownBaseY = h65;
  const ROOF_METRES = 282.5;
  const tierCount = 7;
  const tierHAt = (t: number) => 0.215 - t * 0.012;
  const tierStep = (ROOF_METRES / METRES - crownBaseY - tierHAt(tierCount - 1)) / (tierCount - 1);
  const windowsPerTier: number[] = [];
  const tierSpansWorld: number[] = [];

  for (let t = 0; t < tierCount; t++) {
    const frac = t / (tierCount - 1);
    const y0 = crownBaseY + t * tierStep;
    const tierH = tierHAt(t);
    const span = THREE.MathUtils.lerp(wNeck * 0.98, 0.20, Math.pow(frac, 0.92));
    tierSpansWorld.push(span);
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
    windowsPerTier.push(winCount);
    for (let face = 0; face < 4; face++) {
      const rotY = FACE_ROTATIONS[face];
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
        const rIn = 0.44;
        const rOut = 0.94;
        const dTheta = (Math.PI / winCount) * 0.40;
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
        // Crisp Art Deco triangular stainless frame.
        crownRibs.push(
          bar(pL, pTip, 0.006, 0.008).rotateY(rotY),
          bar(pR, pTip, 0.006, 0.008).rotateY(rotY),
          bar(pL, pR, 0.006, 0.008).rotateY(rotY),
        );
      }
      // The real crown is a sunburst fan: radial stainless ribs spring from the arch
      // centre and run all the way to the rim on every triangle-sector boundary. Before
      // this fix they began mid-face (r=0.42) and read as detached sticks across the windows.
      for (let k = 0; k <= winCount; k++) {
        const a = (k / winCount) * Math.PI;
        const r0: Point = [Math.cos(a) * halfSpan * 0.055, y0 + Math.sin(a) * tierH * 0.055, halfSpan + 0.011];
        const r1: Point = [Math.cos(a) * halfSpan * 0.995, y0 + Math.sin(a) * tierH * 0.995, halfSpan + 0.011];
        crownRibs.push(bar(r0, r1, 0.006, 0.009).rotateY(rotY));
      }
    }
  }

  const crownMesh = add('c06-seven-terraced-sunburst-arches', crownSteel, stainless, 'crown', [0, 1.45, 0], 'accent');
  if (crownMesh) {
    Object.assign(crownMesh.userData, {
      terracedArches: 7,
      crownBaseMetres: 248,
      crownTopMetres: ROOF_METRES,
      tierSpansMetres: tierSpansWorld.map((s) => s * METRES),
    });
  }
  add('c06-crown-sunburst-ribs', crownRibs, stainlessTrim, 'crown', [0, 1.48, 0], 'accent');
  const crownWindowsMesh = add('c06-crown-triangular-windows', crownWindows, crownGlass, 'crown', [0, 1.48, 0], 'glazing');
  if (crownWindowsMesh) {
    Object.assign(crownWindowsMesh.userData, {
      windowsPerFaceByTier: windowsPerTier,
      triangularWindowCount: windowsPerTier.reduce((a, b) => a + b, 0) * 4,
    });
  }

  // ---------------------------------------------------------------------------
  // 6. 56.4 m (185 ft) FIVE-SECTION NIROSTA STAINLESS VERTEX SPIRE
  //    The spire is assembled at the 65th floor and begins at 262.5 m, inside the
  //    crown; it emerges above the 282.5 m roof and reaches exactly 318.9 m.
  // ---------------------------------------------------------------------------
  const spireBaseMetres = 262.5;
  const spireBaseY = spireBaseMetres * UNIT;
  const spireH = TOTAL_H - spireBaseY; // 56.4 m
  const spireRadius = (f: number) => THREE.MathUtils.lerp(0.032, 0.0015, f);
  const sectionEnds = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const spireParts: Batch = [];
  for (let i = 0; i < 5; i++) {
    const f0 = sectionEnds[i];
    const f1 = sectionEnds[i + 1];
    spireParts.push(
      cylinder(spireRadius(f0), spireRadius(f1), (f1 - f0) * spireH, 0, spireBaseY + spireH * f0, 0, 8),
    );
  }
  for (let i = 1; i <= 4; i++) {
    const f = sectionEnds[i];
    const r = spireRadius(f) * 1.38;
    spireParts.push(
      cylinder(r, r, 0.012, 0, spireBaseY + spireH * f - 0.006, 0, 8),
    );
  }
  // Sectioned base collar (the long-hidden foot inside the crown).
  spireParts.push(cylinder(0.036, 0.032, 0.018, 0, spireBaseY - 0.012, 0, 8));
  const spireMesh = add('c07-nirosta-stainless-spire', spireParts, stainless, 'crown', [0, 1.95, 0], 'accent');
  if (spireMesh) {
    Object.assign(spireMesh.userData, {
      spireSections: 5,
      spireHeightMetres: 56.4,
      spireBaseMetres,
      spireTopMetres: 318.9,
      baseWidthMetres: 2.44,
    });
  }

  // Real dimensions recorded on the root for audits/tests that need the datum.
  Object.assign(ctx.root.userData, {
    chryslerBuilding: {
      totalHeightMetres: 318.9,
      floors: 77,
      worldUnitMetres: METRES,
      setbacks: [4, 16, 24, 31, 61],
      crownTiers: 7,
      spireHeightMetres: 56.4,
    },
  });
}
