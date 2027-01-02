import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  lathe,
  relief,
  shape,
  stone,
  type Plan,
  type Point,
} from '../engine/architecturalGeometry';

/**
 * 38. CHRYSLER BUILDING (克莱斯勒大厦)
 * Thorough v2 rebuild grounded in:
 * - NYC LPC Landmark Designation Report LP-0992 (1978-09-12), pp. 1–4
 * - The Skyscraper Museum, "Ten Tops: Chrysler Building"
 * - High-resolution reference photographs in refs/ (crown-spire, shaft-eagles,
 *   commons-motifs-detail, motifs-frieze, motifs-pineapple-corner, setbacks, chrysler-full)
 *
 * Orientation (Manhattan true axes):
 * - +Z: Lexington Avenue (West main facade, 3-storey portal + deep light court)
 * - +X: 42nd Street (South facade, 3-storey portal + solid stepped setbacks)
 * - -X: 43rd Street (North facade, 1-storey side entrance + solid stepped setbacks)
 * - -Z: East elevation (deep light court)
 *
 * Scale: 318.9 m (1,046 ft) = 8.400 world units (UNIT = 8.40 / 318.9 ≈ 0.0263405).
 */
const UNIT = 8.40 / 318.9;
const TOTAL_H = 318.9 * UNIT; // 8.400
const METRES = 1 / UNIT;
const FACE_ROTATIONS: [number, number, number, number] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

type Batch = THREE.BufferGeometry[];

/** Flatten procedural PBR grid/voxel artifacts locally without touching shared shaders. */
function calmPbr(mat: THREE.MeshStandardMaterial, scale = 120.0, bump = 0.0, roughVar = 0.02) {
  const u = mat.userData?.pbrUniforms as Record<string, { value: number }> | undefined;
  if (!u) return;
  if (u.uPbrScale) u.uPbrScale.value = scale;
  if (u.uPbrBumpStrength) u.uPbrBumpStrength.value = bump;
  if (u.uPbrAlbedoVar) u.uPbrAlbedoVar.value = 0.015;
  if (u.uPbrRoughVar) u.uPbrRoughVar.value = roughVar;
  if (u.uPbrCavityStrength) u.uPbrCavityStrength.value = 0.0;
}

/** Add a flat quad or triangle with explicitly outward (+Z before rotY) normal. */
function localTri(a: Point, b: Point, c: Point, rotY = 0): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const vc = new THREE.Vector3(...c);
  const ab = vb.clone().sub(va);
  const ac = vc.clone().sub(va);
  const n = ab.cross(ac);
  // Ensure winding faces outward (+Z in local facade coordinates)
  const verts =
    n.z >= 0
      ? [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]]
      : [a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
  g.computeVertexNormals();
  if (rotY !== 0) g.rotateY(rotY);
  return g;
}

/** Outward-wound parametric surface grid (verifies normal faces +Z before rotY). */
function outwardGrid(
  uSteps: number,
  vSteps: number,
  posFn: (u: number, v: number) => Point,
  rotY = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let u = 0; u <= uSteps; u++) {
    for (let v = 0; v <= vSteps; v++) {
      positions.push(...posFn(u / uSteps, v / vSteps));
    }
  }
  // Check normal direction at centre sample (u=0.5, v=0.5)
  const pC = new THREE.Vector3(...posFn(0.5, 0.5));
  const pU = new THREE.Vector3(...posFn(0.55, 0.5)).sub(pC);
  const pV = new THREE.Vector3(...posFn(0.5, 0.55)).sub(pC);
  // First triangle of gridSurface uses (i, i+1, i+vSteps+1) -> V x U
  const nGrid = pV.clone().cross(pU);
  const flip = nGrid.z < 0;
  for (let u = 0; u < uSteps; u++) {
    for (let v = 0; v < vSteps; v++) {
      const i = u * (vSteps + 1) + v;
      if (flip) {
        indices.push(i, i + vSteps + 1, i + 1, i + 1, i + vSteps + 1, i + vSteps + 2);
      } else {
        indices.push(i, i + 1, i + vSteps + 1, i + 1, i + vSteps + 2, i + vSteps + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  if (rotY !== 0) g.rotateY(rotY);
  return g;
}

export function buildChryslerBuilding(ctx: ArchitectureBuilderContext) {
  // Real-photo Art Deco masonry & Nirosta steel palette (silver-gray Manhattan brick vs crisp charcoal)
  const darkGranite = stone(ctx, 0x191b1f, 0.24, 0.22, 'masonry');
  const whiteMarble = stone(ctx, 0xd8d5ce, 0.42, 0.0, 'marble');
  const creamBrick = stone(ctx, 0xbfbbb2, 0.78, 0.0, 'masonry');
  const grayBrick = stone(ctx, 0x716f69, 0.80, 0.0, 'masonry');
  const darkBrick = stone(ctx, 0x1f2125, 0.56, 0.0, 'masonry');
  const stainless = stone(ctx, 0xcfd7e1, 0.16, 0.94, 'brushedMetal');
  const stainlessTrim = stone(ctx, 0xb2bcc8, 0.22, 0.88, 'brushedMetal');
  calmPbr(stainless, 140.0, 0.0, 0.015);
  calmPbr(stainlessTrim, 140.0, 0.0, 0.015);
  calmPbr(darkBrick, 24.0, 0.001, 0.03);
  calmPbr(creamBrick, 32.0, 0.0015, 0.03);
  calmPbr(grayBrick, 32.0, 0.0015, 0.03);

  const glass = ctx.registerNightGlow(
    stone(ctx, 0x1b242f, 0.12, 0.18, 'architecturalGlass'),
    0xffd68c,
    1.15,
    0.04,
  );
  const crownGlass = ctx.registerNightGlow(
    stone(ctx, 0x1d2936, 0.10, 0.22, 'architecturalGlass'),
    0xfff1c4,
    2.10,
    0.06,
  );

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

  /** Face half-depth lookup for rectangular or square masses. */
  const faceHalfDepth = (w: number, d: number, face: number) =>
    face % 2 === 0 ? d / 2 : w / 2;
  const faceWidth = (w: number, d: number, face: number) =>
    face % 2 === 0 ? w : d;

  /**
   * Flush rectangular window grid (LPC p.3: all windows set flush with no deep reveals).
   */
  type WindowGridOptions = {
    centers?: number[];
    faces?: number[];
    skip?: (x: number, y: number, face: number) => boolean;
    bandSpandrels?: boolean;
    windowWidth?: number;
    windowHeightRatio?: number;
    paired?: boolean;
    zOffset?: number;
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
    const rowH = (y1 - y0) / rows;
    const heightRatio = options.windowHeightRatio ?? 0.58;
    const faces = options.faces ?? [0, 1, 2, 3];
    const zOff = options.zOffset ?? 0.002;
    for (const face of faces) {
      const rotY = FACE_ROTATIONS[face];
      const fw = faceWidth(w, d, face);
      const hd = faceHalfDepth(w, d, face);
      const centers =
        options.centers ??
        Array.from({ length: cols }, (_, c) =>
          THREE.MathUtils.lerp(-fw / 2 + 0.075, fw / 2 - 0.075, cols === 1 ? 0.5 : c / (cols - 1)),
        );
      const ww = options.windowWidth ?? Math.min(0.056, ((fw - 0.14) / cols) * 0.62);
      for (let r = 0; r < rows; r++) {
        const wy = y0 + (r + 0.5) * rowH;
        for (const wx of centers) {
          if (options.skip?.(wx, wy, face)) continue;
          if (options.paired) {
            const paneW = ww * 0.44;
            const gap = ww * 0.09;
            glassOut.push(
              box(paneW, rowH * heightRatio, 0.006, wx - paneW / 2 - gap / 2, wy, hd + zOff).rotateY(rotY),
              box(paneW, rowH * heightRatio, 0.006, wx + paneW / 2 + gap / 2, wy, hd + zOff).rotateY(rotY),
            );
            mullionOut.push(
              box(0.005, rowH * (heightRatio + 0.02), 0.008, wx, wy, hd + zOff + 0.002).rotateY(rotY),
            );
          } else {
            glassOut.push(box(ww, rowH * heightRatio, 0.006, wx, wy, hd + zOff).rotateY(rotY));
            mullionOut.push(
              box(0.005, rowH * (heightRatio + 0.01), 0.008, wx, wy, hd + zOff + 0.002).rotateY(rotY),
            );
          }
          // Flush horizontal dark sash bar across middle of window
          mullionOut.push(
            box(ww, 0.004, 0.008, wx, wy, hd + zOff + 0.002).rotateY(rotY),
          );
        }
      }
    }
    if (options.bandSpandrels) {
      for (let r = 0; r < rows; r++) {
        const wy = y0 + (r + 0.5) * rowH;
        spandrelOut.push(box(w + 0.006, rowH * 0.14, d + 0.006, 0, wy - rowH * 0.41, 0));
      }
    }
  };

  // Key real elevation heights (metres -> world units)
  const h4 = 17.0 * UNIT; // 0.4478
  const graniteH = h4 / 4; // 4.25 m = 0.1119
  const h16 = 64.0 * UNIT; // 1.6858
  const h24 = 96.0 * UNIT; // 2.5287
  const h27 = 108.0 * UNIT; // 2.8448
  const h31 = 123.0 * UNIT; // 3.2399
  const h59 = 224.5 * UNIT; // 5.9134
  const h61 = 232.0 * UNIT; // 6.1110
  const hGableApex = 252.5 * UNIT; // 6.6510

  // ---------------------------------------------------------------------------
  // 1. FOUR-STOREY RECTANGULAR STREET BASE (LPC LP-0992 p.3)
  //    Lexington Ave (+Z) frontage: 61.0 m (201 ft) along X axis.
  //    42nd (+X) / 43rd (-X) depth: 54.0 m (177 ft) along Z axis.
  //    Story 1: polished black Shastone granite.
  //    Stories 2–4: white Georgian marble.
  // ---------------------------------------------------------------------------
  const baseW = 61.0 * UNIT; // 1.6068 (X, N–S along Lexington)
  const baseD = 54.0 * UNIT; // 1.4224 (Z, E–W along 42nd/43rd)
  const facadeSkinT = 0.07;

  const baseStone: Batch = [];
  const baseMarble: Batch = [];
  const baseMetal: Batch = [];
  const baseGlass: Batch = [];
  const baseOfficeGlass: Batch = [];
  const baseSpandrels: Batch = [];
  const baseDoors: Batch = [];
  const sideEntrance: Batch = [];

  // Sleek, tall stepped Art Deco proscenium portals on Lexington Ave (+Z) and 42nd St (+X).
  // Narrower and taller than before so they read monumental instead of squat pentagons.
  const portalOuter: Plan[] = [
    [-0.195, 0],
    [0.195, 0],
    [0.195, 0.215],
    [0.145, 0.265],
    [0.092, 0.318],
    [0, 0.372],
    [-0.092, 0.318],
    [-0.145, 0.265],
    [-0.195, 0.215],
  ];
  const portalInner: Plan[] = [
    [-0.155, 0],
    [0.155, 0],
    [0.155, 0.195],
    [0.112, 0.238],
    [0.068, 0.280],
    [0, 0.326],
    [-0.068, 0.280],
    [-0.112, 0.238],
    [-0.155, 0.195],
  ];
  // Outer step-frame around granite surround for rich Art Deco relief
  const portalOuterStep: Plan[] = [
    [-0.220, 0],
    [0.220, 0],
    [0.220, 0.205],
    [0.165, 0.258],
    [0.110, 0.315],
    [0, 0.390],
    [-0.110, 0.315],
    [-0.165, 0.258],
    [-0.220, 0.205],
  ];

  // Side entrance on 43rd Street (-X face in true Manhattan coordinates).
  const sideHalfW = 0.072;
  const sideShoulder = 0.072;
  const sideApex = 0.092;

  const plainBand = (fw: number, y0: number, y1: number): Plan[] => [
    [-fw / 2, y0], [fw / 2, y0], [fw / 2, y1], [-fw / 2, y1],
  ];
  const portalBand = (fw: number, y0: number, y1: number): Plan[] => {
    const hw = 0.155;
    const p: Plan[] = [[-fw / 2, y0], [-hw, y0]];
    if (y1 <= 0.195) {
      p.push([-hw, y1], [hw, y1], [hw, y0]);
    } else {
      p.push(
        [-hw, 0.195], [-0.112, 0.238], [-0.068, 0.280], [0, 0.326],
        [0.068, 0.280], [0.112, 0.238], [hw, 0.195], [hw, y0],
      );
    }
    p.push([fw / 2, y0], [fw / 2, y1], [-fw / 2, y1]);
    return p;
  };
  const sideBand = (fw: number): Plan[] => [
    [-fw / 2, 0], [-sideHalfW, 0], [-sideHalfW, sideShoulder], [0, sideApex],
    [sideHalfW, sideShoulder], [sideHalfW, 0], [fw / 2, 0],
    [fw / 2, graniteH], [-fw / 2, graniteH],
  ];

  const addFacadeSkin = (plan: Plan[], hd: number, out: Batch, rotY: number) => {
    out.push(
      new THREE.ExtrudeGeometry(shape(plan), { depth: facadeSkinT, bevelEnabled: false })
        .translate(0, 0, hd - facadeSkinT)
        .rotateY(rotY),
    );
  };

  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const fw = faceWidth(baseW, baseD, face);
    const hd = faceHalfDepth(baseW, baseD, face);
    // face 0=+Z (Lexington), 1=+X (42nd St), 2=-Z (East), 3=-X (43rd St)
    const granitePlan =
      face === 3
        ? sideBand(fw)
        : face < 2
          ? portalBand(fw, 0, graniteH)
          : plainBand(fw, 0, graniteH);
    const marblePlan =
      face < 2 ? portalBand(fw, graniteH, h4) : plainBand(fw, graniteH, h4);
    addFacadeSkin(granitePlan, hd, baseStone, rotY);
    addFacadeSkin(marblePlan, hd, baseMarble, rotY);
  }
  // Deep vestibule interior backing inside the two 3-storey portals so glass looks deep & dark
  for (const face of [0, 1]) {
    const rotY = FACE_ROTATIONS[face];
    const hd = faceHalfDepth(baseW, baseD, face);
    baseStone.push(
      relief(portalInner, 0.008).translate(0, 0, hd - facadeSkinT - 0.001).rotateY(rotY),
    );
  }
  const recess43 = faceHalfDepth(baseW, baseD, 3);
  baseStone.push(
    relief(
      [[-0.072, 0.006], [0.072, 0.006], [0.072, 0.072], [0, 0.090], [-0.072, 0.072]],
      0.008,
    ).translate(0, 0, recess43 - facadeSkinT - 0.001).rotateY(FACE_ROTATIONS[3]),
  );

  // Recessed solid core behind the 0.07 u skin (creates deep vestibule jambs & soffits)
  baseStone.push(box(baseW - facadeSkinT * 2, graniteH, baseD - facadeSkinT * 2, 0, graniteH / 2, 0));
  baseMarble.push(box(baseW - facadeSkinT * 2, h4 - graniteH, baseD - facadeSkinT * 2, 0, (graniteH + h4) / 2, 0));

  let chevronScreenRibs = 0;
  for (const face of [0, 1]) {
    const rotY = FACE_ROTATIONS[face];
    const hd = faceHalfDepth(baseW, baseD, face);
    // Stepped black Shastone granite proscenium surround
    baseStone.push(
      frameWithHole(portalOuter, portalInner, 0.032)
        .translate(0, 0, hd - 0.004)
        .rotateY(rotY),
      frameWithHole(portalOuterStep, portalOuter, 0.018)
        .translate(0, 0, hd - 0.002)
        .rotateY(rotY),
    );
    const recessBackZ = hd - facadeSkinT + 0.004;
    baseGlass.push(relief(portalInner, 0.012).translate(0, 0, recessBackZ).rotateY(rotY));

    const screenZ = recessBackZ + 0.018;
    // Nested Art Deco chevrons across the tall stepped fanlight
    for (let k = 0; k < 5; k++) {
      const yS = 0.215 - k * 0.024;
      const apex = 0.318 - k * 0.024;
      const xw = 0.145 - k * 0.021;
      baseMetal.push(
        bar([-xw, yS, screenZ], [0, apex, screenZ], 0.0055, 0.010).rotateY(rotY),
        bar([0, apex, screenZ], [xw, yS, screenZ], 0.0055, 0.010).rotateY(rotY),
      );
      chevronScreenRibs += 2;
    }
    // Fine vertical Nirosta mullions & entrance transom lintel
    for (const mx of [-0.125, -0.072, 0, 0.072, 0.125]) {
      baseMetal.push(box(0.008, 0.195, 0.018, mx, 0.098, screenZ).rotateY(rotY));
    }
    baseMetal.push(box(0.295, 0.011, 0.020, 0, 0.092, screenZ).rotateY(rotY));
    // Two four-wing revolving doors seated inside the recessed vestibule
    for (const dx of [-0.068, 0.068]) {
      baseDoors.push(
        new THREE.CylinderGeometry(0.005, 0.005, 0.080, 8)
          .translate(dx, 0.048, screenZ + 0.009)
          .rotateY(rotY),
      );
      for (const ang of [0, Math.PI / 4, Math.PI / 2, Math.PI * 0.75]) {
        baseDoors.push(
          new THREE.BoxGeometry(0.046, 0.076, 0.004)
            .translate(0.023, 0, 0)
            .rotateY(ang)
            .translate(dx, 0.048, screenZ + 0.009)
            .rotateY(rotY),
        );
      }
    }
  }

  // First-story Nirosta-framed shop windows (denser, finer urban rhythm)
  let storefrontWindows = 0;
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const fw = faceWidth(baseW, baseD, face);
    const hd = faceHalfDepth(baseW, baseD, face);
    const hasPortal = face < 2;
    const hasSide = face === 3;
    const count = face % 2 === 0 ? 8 : 7;
    const slotW = (fw - 0.14) / count;
    for (let i = 0; i < count; i++) {
      const bx = -fw / 2 + 0.07 + (i + 0.5) * slotW;
      if (hasPortal && Math.abs(bx) < 0.25) continue;
      if (hasSide && Math.abs(bx) < 0.15) continue;
      const winW = slotW * 0.78;
      baseGlass.push(box(winW, graniteH * 0.68, 0.010, bx, graniteH * 0.52, hd + 0.002).rotateY(rotY));
      baseMetal.push(
        box(winW + 0.012, 0.007, 0.014, bx, graniteH * 0.87, hd + 0.004).rotateY(rotY),
        box(winW + 0.012, 0.007, 0.014, bx, graniteH * 0.18, hd + 0.004).rotateY(rotY),
        box(0.006, graniteH * 0.68, 0.014, bx - winW / 2 - 0.003, graniteH * 0.52, hd + 0.004).rotateY(rotY),
        box(0.006, graniteH * 0.68, 0.014, bx + winW / 2 + 0.003, graniteH * 0.52, hd + 0.004).rotateY(rotY),
        box(0.005, graniteH * 0.68, 0.014, bx, graniteH * 0.52, hd + 0.004).rotateY(rotY),
      );
      storefrontWindows++;
    }
  }

  // Stories 2–4 office windows (flush grid in white Georgian marble)
  const baseRowH = (h4 - graniteH) / 3;
  // Exclude all windows occluded or stabbed by the 3-storey stepped granite portal apex
  const portalSkip = (x: number, y: number, face: number) =>
    face < 2 && (Math.abs(x) < 0.12 || (y < 0.36 && Math.abs(x) < 0.24));
  addWindowGrid(baseW, baseD, graniteH, h4, 9, 3, baseOfficeGlass, baseSpandrels, baseMetal, {
    skip: portalSkip,
    bandSpandrels: false,
    windowWidth: 0.062,
    windowHeightRatio: 0.58,
  });

  // Ornamental Art Deco spandrel plates beneath 2nd-story windows
  const secondStoreyY = graniteH + baseRowH * 0.5;
  let ornamentCount = 0;
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const fw = faceWidth(baseW, baseD, face);
    const hd = faceHalfDepth(baseW, baseD, face);
    const cols = Array.from({ length: 9 }, (_, c) =>
      THREE.MathUtils.lerp(-fw / 2 + 0.075, fw / 2 - 0.075, c / 8),
    );
    for (const wx of cols) {
      if (portalSkip(wx, secondStoreyY, face)) continue;
      const wb = secondStoreyY - baseRowH * 0.58 * 0.5;
      baseSpandrels.push(
        box(0.072, 0.016, 0.010, wx, wb - 0.010, hd + 0.004).rotateY(rotY),
        bar([wx - 0.022, wb - 0.014, hd + 0.010], [wx, wb - 0.004, hd + 0.010], 0.0045, 0.006).rotateY(rotY),
        bar([wx, wb - 0.004, hd + 0.010], [wx + 0.022, wb - 0.014, hd + 0.010], 0.0045, 0.006).rotateY(rotY),
      );
      ornamentCount++;
    }
  }

  // 43rd Street one-storey side entrance on the NORTH (-X) face!
  const sideRot = FACE_ROTATIONS[3]; // -Math.PI / 2 -> local +Z maps to -X
  const sideHd = faceHalfDepth(baseW, baseD, 3);
  const sideOuter: Plan[] = [
    [-0.098, 0], [0.098, 0], [0.098, 0.088], [0, 0.112], [-0.098, 0.088],
  ];
  const sideInner: Plan[] = [
    [-0.072, 0.006], [0.072, 0.006], [0.072, 0.072], [0, 0.090], [-0.072, 0.072],
  ];
  sideEntrance.push(
    frameWithHole(sideOuter, sideInner, 0.024).translate(0, 0, sideHd - 0.004).rotateY(sideRot),
    // Grounded centre mullion anchored to floor (y=0)
    box(0.008, 0.086, 0.018, 0, 0.043, sideHd + 0.012).rotateY(sideRot),
  );
  baseGlass.push(
    relief(sideInner, 0.010).translate(0, 0, sideHd - facadeSkinT + 0.002).rotateY(sideRot),
  );

  // Subtle base coping ledge closing floor 4 (matches exact rectangular baseW x baseD)
  const setbackLedgers: Batch = [];
  setbackLedgers.push(box(baseW + 0.036, 0.022, baseD + 0.036, 0, h4 - 0.011, 0));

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
      storefrontWindows,
      mainEntranceScreens: 2,
      sideEntranceGlazing: 1,
    });
  }
  const officeWindowMesh = add('c01-upper-base-office-windows', baseOfficeGlass, glass, 'facade', [0, -0.10, 0], 'glazing');
  if (officeWindowMesh) {
    Object.assign(officeWindowMesh.userData, { storeys: [2, 3, 4], windowCount: baseOfficeGlass.length });
  }
  const baseSpandrelMesh = add('c01-second-storey-ornamental-spandrels', baseSpandrels, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  if (baseSpandrelMesh) {
    Object.assign(baseSpandrelMesh.userData, { storey: 2, ornamentCount });
  }
  const doorMesh = add('c01-revolving-doors', baseDoors, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  if (doorMesh) {
    Object.assign(doorMesh.userData, { revolvingDoorCount: 4, wingsPerDoor: 4 });
  }
  const sideEntranceMesh = add('c01-43rd-street-side-entrance', sideEntrance, stainlessTrim, 'facade', [0, -0.10, 0], 'accent');
  if (sideEntranceMesh) {
    Object.assign(sideEntranceMesh.userData, { storeys: 1, face: '-X (43rd Street)' });
  }

  // ---------------------------------------------------------------------------
  // 2. FLOORS 4–16: TRUE H-PLAN WITH DEEP EAST (-Z) & WEST (+Z) LIGHT COURTS
  //    NO floating full-square ledger slab at floor 16!
  //    North (-X) & South (+X) wings run full depth; light courts cut ONLY +Z & -Z.
  // ---------------------------------------------------------------------------
  const brickLower: Batch = [];
  const glassLower: Batch = [];
  const spandrelLower: Batch = [];
  const mullionLower: Batch = [];
  const weaveBands: Batch = [];
  let weaveBandCount = 0;
  let weaveTieCount = 0;

  const h16Mid = h4 + (h16 - h4) * 0.56;
  const hWingW = baseW * 0.285; // N & S wing width along X
  const hWingD = baseD * 0.94; // N & S wing full depth along Z
  const hWingOffsetX = (baseW * 0.94 - hWingW) / 2;
  const hSpineW = baseW * 0.94 - hWingW * 2 + 0.02; // center spine connecting N & S wings
  const hSpineD = baseD * 0.64; // recessed spine creates deep +Z & -Z light courts while solidly seating floors 16–24!

  // Lower 4–11 apron within H-footprint, stepping cleanly into upper H
  const hLowW = baseW * 0.94;
  const hLowSpineD = baseD * 0.60;
  brickLower.push(
    // North & South full-depth wings (4–16)
    box(hWingW, h16 - h4, hWingD, -hWingOffsetX, (h4 + h16) / 2, 0),
    box(hWingW, h16 - h4, hWingD, hWingOffsetX, (h4 + h16) / 2, 0),
    // Lower spine (4–11)
    box(hSpineW, h16Mid - h4, hLowSpineD, 0, (h4 + h16Mid) / 2, 0),
    // Upper recessed spine (11–16)
    box(hSpineW, h16 - h16Mid, hSpineD, 0, (h16Mid + h16) / 2, 0),
  );

  // Flush H-plan coping strips hugging ONLY the real wing & spine tops (ZERO floating wafers!)
  setbackLedgers.push(
    box(hWingW + 0.028, 0.022, hWingD + 0.028, -hWingOffsetX, h16 + 0.011, 0),
    box(hWingW + 0.028, 0.022, hWingD + 0.028, hWingOffsetX, h16 + 0.011, 0),
    box(hSpineW + 0.012, 0.022, hSpineD + 0.028, 0, h16 + 0.011, 0),
    // Mid-court ledge closing the slight step between lower & upper spine
    box(hSpineW + 0.008, 0.018, hLowSpineD + 0.022, 0, h16Mid + 0.009, 0),
  );

  // Glaze every exposed wall of the H-plan (N/S solid facades, wing ends, light-court walls!)
  const addRectBoxWindows = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    y0: number,
    y1: number,
    colsX: number,
    colsZ: number,
    rows: number,
    faces: number[],
  ) => {
    const rowH = (y1 - y0) / rows;
    for (const face of faces) {
      const rotY = FACE_ROTATIONS[face];
      const fw = face % 2 === 0 ? w : d;
      const cols = face % 2 === 0 ? colsX : colsZ;
      const hd = face % 2 === 0 ? d / 2 : w / 2;
      const centers = Array.from({ length: cols }, (_, c) =>
        THREE.MathUtils.lerp(-fw / 2 + 0.055, fw / 2 - 0.055, cols === 1 ? 0.5 : c / (cols - 1)),
      );
      const ww = Math.min(0.054, ((fw - 0.09) / cols) * 0.58);
      for (let r = 0; r < rows; r++) {
        const wy = y0 + (r + 0.5) * rowH;
        for (const wx of centers) {
          glassLower.push(
            box(ww, rowH * 0.56, 0.006, wx, wy, hd + 0.0045).rotateY(rotY).translate(cx, 0, cz),
          );
          mullionLower.push(
            box(0.004, rowH * 0.58, 0.008, wx, wy, hd + 0.006).rotateY(rotY).translate(cx, 0, cz),
          );
        }
      }
    }
  };

  // Wing outer + inner light-court faces
  for (const sx of [-1, 1]) {
    const wx = sx * hWingOffsetX;
    const outerFace = sx > 0 ? 1 : 3;
    const innerCourtFace = sx > 0 ? 3 : 1;
    addRectBoxWindows(wx, 0, hWingW, hWingD, h4 + 0.03, h16 - 0.02, 3, 9, 12, [0, 2, outerFace]);
    // Inner face of wing facing the light court (all floors 4–16 inside open court)
    addRectBoxWindows(wx, 0, hWingW, hWingD, h16Mid + 0.02, h16 - 0.02, 3, 3, 5, [innerCourtFace]);
  }
  // Light-court back walls (spine +Z & -Z)
  addRectBoxWindows(0, 0, hSpineW, hLowSpineD, h4 + 0.03, h16Mid - 0.02, 5, 2, 7, [0, 2]);
  addRectBoxWindows(0, 0, hSpineW, hSpineD, h16Mid + 0.02, h16 - 0.02, 5, 2, 5, [0, 2]);

  // White Georgian marble basket-weave pattern across floors 4–16 (LPC p.3)
  // Horizontal belts lie strictly between window rows; vertical ties sit ONLY on solid piers between windows!
  const wRows = 12;
  const wRowH = (h16 - h4 - 0.05) / wRows;
  for (let r = 0; r < wRows; r++) {
    const y = h4 + 0.03 + (r + 1) * wRowH;
    // Flush continuous marble belt on wings & spine
    weaveBands.push(
      box(hWingW + 0.004, 0.012, hWingD + 0.004, -hWingOffsetX, y, 0),
      box(hWingW + 0.004, 0.012, hWingD + 0.004, hWingOffsetX, y, 0),
      box(hSpineW + 0.004, 0.012, (y < h16Mid ? hLowSpineD : hSpineD) + 0.004, 0, y, 0),
    );
    weaveBandCount += 3;
    // Alternating vertical marble ties strictly centered in solid pier gaps BETWEEN window columns
    const dWinCenters = Array.from({ length: 9 }, (_, c) =>
      THREE.MathUtils.lerp(-hWingD / 2 + 0.055, hWingD / 2 - 0.055, c / 8),
    );
    const wWinCenters = Array.from({ length: 3 }, (_, c) =>
      THREE.MathUtils.lerp(-hWingW / 2 + 0.055, hWingW / 2 - 0.055, c / 2),
    );
    for (const sx of [-1, 1]) {
      const wx = sx * hWingOffsetX;
      const outerFace = sx > 0 ? 1 : 3;
      const rotOuter = FACE_ROTATIONS[outerFace];
      for (let g = 0; g < 8; g++) {
        if ((g + r) % 2 !== 0) continue;
        const uz = (dWinCenters[g] + dWinCenters[g + 1]) / 2;
        weaveBands.push(
          box(0.014, wRowH * 0.42, 0.004, uz, y - wRowH * 0.5, hWingW / 2 + 0.002)
            .rotateY(rotOuter)
            .translate(wx, 0, 0),
        );
        weaveTieCount++;
      }
      for (const face of [0, 2]) {
        const rot = FACE_ROTATIONS[face];
        for (let g = 0; g < 2; g++) {
          if ((g + r) % 2 !== 0) continue;
          const ux = (wWinCenters[g] + wWinCenters[g + 1]) / 2;
          weaveBands.push(
            box(0.014, wRowH * 0.42, 0.004, ux, y - wRowH * 0.5, hWingD / 2 + 0.002)
              .rotateY(rot)
              .translate(wx, 0, 0),
          );
          weaveTieCount++;
        }
      }
    }
  }
  void hLowW;

  // ---------------------------------------------------------------------------
  // 3. FLOORS 16–24: VERTICAL WHITE BRICK PIERS, 3 PAIRED STRIPS,
  //    ALUMINIUM SPANDRELS, FLOORS 20–22 ABSTRACT RELIEFS & 24TH-FLOOR
  //    3D RADIAL NIROSTA PINEAPPLE CHALICES
  // ---------------------------------------------------------------------------
  const w24 = 43.0 * UNIT; // 1.1326
  const d24 = 40.5 * UNIT; // 1.0668
  brickLower.push(
    box(w24, h24 - h16, d24, 0, (h16 + h24) / 2, 0),
    box(w24 + 0.036, 0.032, d24 + 0.036, 0, h24 - 0.016, 0), // 24th-floor coping
  );

  const glassMid: Batch = [];
  const spandrelMid: Batch = [];
  const mullionMid: Batch = [];
  const piersMid: Batch = [];
  const reliefMid: Batch = [];
  const midCenters = [-0.30, 0, 0.30];
  addWindowGrid(w24, d24, h16 + 0.03, h24 - 0.05, 3, 8, glassMid, spandrelMid, mullionMid, {
    centers: midCenters,
    bandSpandrels: false,
    paired: true,
    windowWidth: 0.145,
    windowHeightRatio: 0.62,
  });
  const midRowH = (h24 - 0.05 - (h16 + 0.03)) / 8;
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const fw = faceWidth(w24, d24, face);
    const hd = faceHalfDepth(w24, d24, face);
    for (let r = 0; r < 8; r++) {
      const wy = h16 + 0.03 + (r + 0.5) * midRowH;
      for (const cx of midCenters) {
        spandrelMid.push(
          box(0.148, midRowH * 0.22, 0.008, cx, wy - midRowH * 0.39, hd + 0.004).rotateY(rotY),
        );
        // Floors 20–22 abstract polished metal spandrel reliefs (r = 4, 5, 6) — sized cleanly inside spandrel
        if (r >= 4 && r <= 6) {
          reliefMid.push(
            new THREE.BoxGeometry(0.014, 0.014, 0.008)
              .rotateZ(Math.PI / 4)
              .translate(cx, wy - midRowH * 0.405, hd + 0.007)
              .rotateY(rotY),
          );
        }
      }
    }
    // Bold vertical brick piers framing the 3 strips
    for (const px of [-fw / 2 + 0.045, -0.15, 0.15, fw / 2 - 0.045]) {
      piersMid.push(
        box(0.046, h24 - h16 - 0.02, 0.020, px, (h16 + h24) / 2, hd + 0.007).rotateY(rotY),
      );
    }
    // Corner horizontal dark accent windows at edges of 16–24 bay
    for (const sx of [-1, 1]) {
      for (let r = 0; r < 8; r++) {
        const wy = h16 + 0.03 + (r + 0.5) * midRowH;
        glassMid.push(
          box(0.046, midRowH * 0.58, 0.006, sx * (fw / 2 - 0.105), wy, hd + 0.002).rotateY(rotY),
        );
      }
    }
  }

  // Four 9 ft (2.74 m) 3D radial Nirosta pineapple / lotus chalices at 24th-floor corners!
  // Built directly from motifs-pineapple-corner.jpg: rounded chamfered pedestal +
  // lower scalloped collar + 10 curved cupped flaring petals in full 360° + faceted bud core.
  const pineapples: Batch = [];
  const petalProfile: Plan[] = [
    [0.006, 0.008],
    [0.016, 0.014],
    [0.026, 0.030],
    [0.034, 0.056],
    [0.039, 0.072],
    [0.030, 0.082],
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bx = sx * (w24 / 2 + 0.002);
      const bz = sz * (d24 / 2 + 0.002);
      // Chamfered square stainless corner pedestal seated flush on 24th-floor coping
      pineapples.push(
        box(0.058, 0.014, 0.058, bx, h24 + 0.007, bz),
        // Central segmented ovoid lotus bud core
        lathe(
          [
            [0.014, 0.012],
            [0.024, 0.036],
            [0.023, 0.068],
            [0.016, 0.088],
            [0.006, 0.098],
            [0.001, 0.103],
          ],
          bx,
          h24,
          bz,
          10,
        ),
      );
      // 10 curved cupped outward-flaring petals arranged in full 360° (motifs-pineapple-corner.jpg)
      const petalCount = 10;
      for (let i = 0; i < petalCount; i++) {
        const ang = (i / petalCount) * Math.PI * 2;
        const leaf = relief(
          [
            [-0.011, 0],
            [-0.017, 0.030],
            [-0.015, 0.062],
            [0, 0.090],
            [0.015, 0.062],
            [0.017, 0.030],
            [0.011, 0],
          ],
          0.007,
        )
          .translate(0, 0, -0.0035)
          .rotateX(-0.46) // flare generously outward like the real lotus chalice!
          .translate(0, 0.014, 0.020)
          .rotateY(ang)
          .translate(bx, h24, bz);
        pineapples.push(leaf);
        // Short lower scalloped petal base
        const sub = box(0.020, 0.020, 0.009, 0, 0.018, 0.024)
          .rotateY(ang + Math.PI / petalCount)
          .translate(bx, h24, bz);
        pineapples.push(sub);
      }
    }
  }
  void petalProfile;

  // ---------------------------------------------------------------------------
  // 4. FLOORS 24–31: 25–26 BLACK HORIZONTAL BANDS, 27TH-FLOOR GIANT DOUBLE
  //    CHEVRON TRIANGLES, PROJECTING CORNER PIERS, 31ST-FLOOR AUTOMOBILE FRIEZE
  //    & MONUMENTAL WINGED RADIATOR CAPS (commons-motifs-detail.jpg)
  // ---------------------------------------------------------------------------
  const w31 = 35.8 * UNIT; // 0.9430
  brickLower.push(box(w31, h31 - h24, w31, 0, (h24 + h31) / 2, 0));
  setbackLedgers.push(
    box(w31 + 0.028, 0.018, w31 + 0.028, 0, h31 - 0.009, 0),
  );

  // Projecting vertical brick corner piers supporting the 31st-floor radiator caps
  // (commons-motifs-detail.jpg: piers rise smoothly up floors 27–31!)
  const pierR = 0.044;
  const cornerBanding: Batch = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (w31 / 2 - 0.006);
      const pz = sz * (w31 / 2 - 0.006);
      brickLower.push(
        cylinder(pierR, pierR, h31 - h27 + 0.01, px, h27 - 0.01, pz, 12),
      );
      // Matching horizontal course collars around the curved pier at frieze & floor bands
      cornerBanding.push(
        cylinder(pierR + 0.003, pierR + 0.003, 0.016, px, h31 - 0.024, pz, 12),
      );
    }
  }

  const glassPodium: Batch = [];
  const spandrelPodium: Batch = [];
  const mullionPodium: Batch = [];
  // Floors 25–26 (2 crisp stories below unbroken floor-27 chevron brick frieze)
  const pLowerH = h27 - h24;
  const pLowerRowH = pLowerH / 3;
  addWindowGrid(w31, w31, h24 + 0.012, h24 + 2 * pLowerRowH - 0.008, 6, 2, glassPodium, spandrelPodium, mullionPodium, {
    bandSpandrels: false,
    windowWidth: 0.072,
    windowHeightRatio: 0.56,
  });
  // Bold horizontal jet-black brick bands wrapping corners on floors 25–26 + heavy cap above 27!
  const zigzagDark: Batch = [];
  const zigzagGray: Batch = [];
  const zigzagLight: Batch = [];
  for (let r = 0; r < 2; r++) {
    const by = h24 + 0.012 + (r + 1) * pLowerRowH - 0.008;
    zigzagDark.push(box(w31 + 0.010, 0.024, w31 + 0.010, 0, by, 0));
  }
  // Heavy charcoal parapet frieze band right above floor 27 chevron peaks
  zigzagDark.push(box(w31 + 0.014, 0.026, w31 + 0.014, 0, h27 - 0.016, 0));

  // Floor 27: GIANT full-story-height double-layered Art Deco chevron triangles!
  // Crisp sharp triangle peaks rising cleanly BETWEEN the 6 flush windows, plus bold peaks at each 90° corner!
  const chevY0 = h24 + 2 * pLowerRowH + 0.002;
  const chevY1 = h27 - 0.022;
  const chevH = chevY1 - chevY0;
  const pCols = Array.from({ length: 6 }, (_, c) =>
    THREE.MathUtils.lerp(-w31 / 2 + 0.075, w31 / 2 - 0.075, c / 5),
  );
  const pSpacing = pCols[1] - pCols[0];
  const chevPeaks = [
    -w31 / 2,
    (pCols[0] + pCols[1]) / 2,
    (pCols[1] + pCols[2]) / 2,
    (pCols[2] + pCols[3]) / 2,
    (pCols[3] + pCols[4]) / 2,
    (pCols[4] + pCols[5]) / 2,
    w31 / 2,
  ];
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const z = w31 / 2 + 0.004;
    const halfW = pSpacing * 0.48;
    for (const px of chevPeaks) {
      const xL = Math.max(-w31 / 2 - 0.005, px - halfW * 0.96);
      const xR = Math.min(w31 / 2 + 0.005, px + halfW * 0.96);
      // Outer charcoal triangle
      zigzagDark.push(
        localTri([xL, chevY0, z], [xR, chevY0, z], [px, chevY1, z + 0.001], rotY),
      );
      // Mid-gray nested chevron band
      const xLm = Math.max(-w31 / 2 - 0.005, px - halfW * 0.65);
      const xRm = Math.min(w31 / 2 + 0.005, px + halfW * 0.65);
      zigzagGray.push(
        localTri([xLm, chevY0, z + 0.003], [xRm, chevY0, z + 0.003], [px, chevY0 + chevH * 0.72, z + 0.003], rotY),
      );
      // Inner light brick core chevron
      const xLi = Math.max(-w31 / 2 - 0.005, px - halfW * 0.36);
      const xRi = Math.min(w31 / 2 + 0.005, px + halfW * 0.36);
      zigzagLight.push(
        localTri([xLi, chevY0, z + 0.005], [xRi, chevY0, z + 0.005], [px, chevY0 + chevH * 0.44, z + 0.005], rotY),
      );
    }
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Solid crisp charcoal corner cap closing the 90° V-peak seam cleanly
      zigzagDark.push(
        box(0.014, chevH + 0.004, 0.014, sx * (w31 / 2 + 0.001), (chevY0 + chevY1) / 2, sz * (w31 / 2 + 0.001)),
      );
    }
  }
  // Floors 28–30 windows below 31st-floor automobile frieze
  const friezeH = 0.130;
  const friezeY = h31 - friezeH / 2 - 0.006;
  addWindowGrid(w31, w31, h27 + 0.012, friezeY - friezeH / 2 - 0.006, 6, 2, glassPodium, spandrelPodium, mullionPodium, {
    bandSpandrels: false,
    windowWidth: 0.072,
    windowHeightRatio: 0.56,
  });

  // 31st-FLOOR AUTOMOBILE FRIEZE (commons-motifs-detail.jpg):
  // Flush graphic gray/charcoal/white brick band with large concentric brick wheels,
  // low flush dark fender sweeps STRICTLY inside the band, speed stripes, louver vents,
  // and 16 domed polished steel hubcaps seated flush against the frieze!
  const friezeBody: Batch = [box(w31 + 0.016, friezeH, w31 + 0.016, 0, friezeY, 0)];
  const friezeDark: Batch = [];
  const friezeGray: Batch = [];
  const friezeSteel: Batch = [];
  let hubcapCount = 0;

  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const z = w31 / 2 + 0.009;
    // Continuous horizontal alternating gray/charcoal speed stripes running edge to edge
    friezeDark.push(
      box(w31 + 0.016, 0.015, 0.005, 0, friezeY + 0.055, z).rotateY(rotY),
      box(w31 + 0.016, 0.015, 0.005, 0, friezeY - 0.055, z).rotateY(rotY),
    );
    friezeGray.push(
      box(w31 + 0.016, 0.020, 0.004, 0, friezeY - 0.022, z - 0.001).rotateY(rotY),
      box(w31 + 0.016, 0.018, 0.004, 0, friezeY + 0.020, z - 0.001).rotateY(rotY),
    );

    // 2 stylized racing automobiles per face = 4 large wheels per face = 16 hubcaps total
    for (const carCenter of [-0.215, 0.215]) {
      const wheelXs = [carCenter - 0.095, carCenter + 0.095];
      const wheelY = friezeY - 0.010;
      for (const wx of wheelXs) {
        // Flush concentric brick wheel discs strictly inside the frieze height
        friezeDark.push(
          new THREE.CylinderGeometry(0.043, 0.043, 0.007, 22)
            .rotateX(Math.PI / 2)
            .translate(wx, wheelY, z)
            .rotateY(rotY),
        );
        friezeGray.push(
          new THREE.CylinderGeometry(0.032, 0.032, 0.0085, 20)
            .rotateX(Math.PI / 2)
            .translate(wx, wheelY, z + 0.001)
            .rotateY(rotY),
        );
        friezeDark.push(
          new THREE.CylinderGeometry(0.021, 0.021, 0.0095, 18)
            .rotateX(Math.PI / 2)
            .translate(wx, wheelY, z + 0.002)
            .rotateY(rotY),
        );
        // Domed polished Nirosta steel hubcap boss anchored right into the brick wheel
        friezeSteel.push(
          new THREE.SphereGeometry(0.015, 16, 10)
            .scale(1, 1, 0.52)
            .translate(wx, wheelY, z + 0.004)
            .rotateY(rotY),
        );
        hubcapCount++;
      }
      // Flush low-profile dark mudguard fender arch strictly BELOW top charcoal border (friezeY+0.055)
      friezeDark.push(
        new THREE.TorusGeometry(0.046, 0.0065, 5, 18, Math.PI * 0.88)
          .rotateZ(Math.PI * 0.06)
          .translate(carCenter, wheelY + 0.002, z + 0.001)
          .rotateY(rotY),
        // Dark horizontal louver vents between wheel arches
        box(0.048, 0.016, 0.006, carCenter, wheelY + 0.016, z + 0.002).rotateY(rotY),
      );
    }
  }

  // Four sleek, low-profile 15 ft (4.57 m) winged Nirosta Chrysler radiator caps atop the
  // projecting curved corner piers at floor 31! Graceful Mercury wings along BOTH corner faces.
  const radiatorCaps: Batch = [];
  let radiatorFeatherCount = 0;
  const capHalfSpan = 0.085; // 3.23 m along each face -> ~4.57 m across corner
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const c = w31 / 2;
    for (const sx of [-1, 1]) {
      const capZ = c + 0.004;
      // Sleek streamlined Art Deco radiator cap core (not a bulky chrome egg!)
      radiatorCaps.push(
        lathe(
          [
            [0.028, 0],
            [0.032, 0.022],
            [0.028, 0.052],
            [0.018, 0.076],
            [0.008, 0.090],
            [0.001, 0.095],
          ],
          sx * c,
          h31 - 0.010,
          capZ,
          14,
        ).rotateY(rotY),
      );
      // Graceful thin swept Mercury wing feathers extending smoothly outward along both faces
      for (let k = 0; k < 3; k++) {
        const L = 0.072 + k * 0.024;
        const yb = h31 - 0.004 + k * 0.012;
        const yt = h31 + 0.016 + k * 0.018;
        const pts: Plan[] = [
          [sx * (c - 0.004), yb],
          [sx * (c - L * 0.45), yb + 0.004],
          [sx * (c - L), yt],
          [sx * (c - L * 0.94), yt + 0.009],
          [sx * (c - L * 0.46), yb + 0.018],
          [sx * (c - 0.004), yb + 0.022],
        ];
        radiatorCaps.push(relief(pts, 0.012).translate(0, 0, capZ - 0.006).rotateY(rotY));
        radiatorFeatherCount++;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. MAIN TOWER SHAFT (31–61, 30 CRISP STORIES!)
  //    Dual emphasis (LPC p.4 & shaft-eagles.jpg):
  //    - Center: 3 paired vertical window strips + 6 continuous white marble piers
  //      + fine vertical gray/white pinstripe spandrels.
  //    - Corners: 3 horizontal windows per floor on EACH side of every 90° corner,
  //      tied together by sharp continuous horizontal jet-black brick bands!
  // ---------------------------------------------------------------------------
  const wShaft = 31.8 * UNIT; // 0.8376 (half = 0.4188)
  const brickShaft: Batch = [
    // Solid shaft core floors 31–59
    box(wShaft, h59 - h31, wShaft, 0, (h31 + h59) / 2, 0),
  ];
  // Slight corner loggia setback at floors 59–61 (recessed corner arches beneath concave parapet!)
  const w59Center = wShaft - 0.01;
  const w59Corner = wShaft - 0.068;
  brickShaft.push(
    // Central cross core rising straight to 61
    box(wShaft * 0.56, h61 - h59, wShaft, 0, (h59 + h61) / 2, 0),
    box(wShaft, h61 - h59, wShaft * 0.56, 0, (h59 + h61) / 2, 0),
    // Recessed corner volume between floors 59 and 61
    box(w59Corner, h61 - h59, w59Corner, 0, (h59 + h61) / 2, 0),
    // Bold concave corner parapet slab crowning floor 61 (supports the 8 eagles!)
    box(wShaft + 0.012, 0.038, wShaft + 0.012, 0, h61 - 0.019, 0),
  );
  void w59Center;

  // Recessed arched corner loggia frames at floor 60 (visible directly in shaft-eagles.jpg)
  const shaftCornerBands: Batch = [];
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const hd = wShaft / 2;
    for (const sx of [-1, 1]) {
      const archX = sx * (hd - 0.072);
      const archOuter: Plan[] = [[-0.048, h59], [0.048, h59], [0.048, h61 - 0.036], [-0.048, h61 - 0.036]];
      const archInner: Plan[] = [[-0.034, h59], [0.034, h59]];
      for (let s = 0; s <= 10; s++) {
        const a = (s / 10) * Math.PI;
        archInner.push([Math.cos(a) * 0.034, h59 + 0.078 + Math.sin(a) * 0.034]);
      }
      brickShaft.push(
        frameWithHole(archOuter, archInner, 0.022).translate(archX, 0, hd - 0.022).rotateY(rotY),
      );
      // Deep dark recessed backing inside the arched corner loggia!
      shaftCornerBands.push(
        box(0.064, h61 - h59 - 0.038, 0.008, archX, (h59 + h61 - 0.038) / 2, hd - 0.032).rotateY(rotY),
      );
    }
  }

  const shaftGlass: Batch = [];
  const shaftSpandrelGray: Batch = [];
  const shaftSpandrelLight: Batch = [];
  const shaftMullion: Batch = [];
  const shaftPiers: Batch = [];
  const shaftRows = 30; // TRUE 30 stories (floors 31–61)!
  const shaftY0 = h31 + 0.03;
  const shaftY1 = h61 - 0.045;
  const shaftRowH = (shaftY1 - shaftY0) / shaftRows;
  const stripCenters = [-0.155, 0, 0.155];
  const cornerWinOffset = [0.278, 0.326, 0.374]; // 3 flush windows per floor on EACH side of corner!

  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const hd = wShaft / 2;
    // Center 3 vertical paired-window strips
    for (const cx of stripCenters) {
      for (let r = 0; r < shaftRows; r++) {
        const wy = shaftY0 + (r + 0.5) * shaftRowH;
        // Skip outer strips only at very top corner parapet row (keeps clean gable shoulder)
        if (r === shaftRows - 1 && cx !== 0) continue;
        // Paired double-pane window!
        const paneW = 0.042;
        const paneGap = 0.008;
        shaftGlass.push(
          box(paneW, shaftRowH * 0.62, 0.006, cx - paneW / 2 - paneGap / 2, wy, hd + 0.002).rotateY(rotY),
          box(paneW, shaftRowH * 0.62, 0.006, cx + paneW / 2 + paneGap / 2, wy, hd + 0.002).rotateY(rotY),
        );
        shaftMullion.push(
          box(0.005, shaftRowH * 0.64, 0.008, cx, wy, hd + 0.004).rotateY(rotY),
        );
        // Fine vertical alternating white/gray brick pinstripe spandrels (5 stripes per bay!)
        const stripeCount = 5;
        const totalSW = 0.096;
        const stripeW = totalSW / stripeCount;
        for (let s = 0; s < stripeCount; s++) {
          const sxOff = -totalSW / 2 + (s + 0.5) * stripeW;
          const out = s % 2 === 1 ? shaftSpandrelGray : shaftSpandrelLight;
          out.push(
            box(stripeW, shaftRowH * 0.30, 0.007, cx + sxOff, wy - shaftRowH * 0.42, hd + 0.003).rotateY(rotY),
          );
        }
      }
      // Continuous smooth white marble vertical piers flanking every strip (seated into 61st parapet)
      for (const px of [cx - 0.056, cx + 0.056]) {
        shaftPiers.push(
          box(0.018, h61 - h31 - 0.015, 0.016, px, (h31 + h61 - 0.015) / 2, hd + 0.006).rotateY(rotY),
        );
      }
    }

    // CORNERS: 3 horizontal windows per floor on each side of the corner + bold
    // continuous horizontal charcoal-black brick bands wrapping right around the corner!
    for (const sx of [-1, 1]) {
      for (let r = 0; r < shaftRows - 2; r++) { // floors 31–59 (stops beneath 60 recessed loggia!)
        const wy = shaftY0 + (r + 0.5) * shaftRowH;
        // Bold horizontal black brick band wrapping corner bay
        shaftCornerBands.push(
          box(0.168, shaftRowH * 0.24, 0.010, sx * (hd - 0.084), wy - shaftRowH * 0.39, hd + 0.002).rotateY(rotY),
        );
        // 3 flush corner windows per floor on this side (sleek black-framed rhythm)
        for (const ox of cornerWinOffset) {
          shaftGlass.push(
            box(0.038, shaftRowH * 0.56, 0.006, sx * ox, wy, hd + 0.002).rotateY(rotY),
          );
          shaftCornerBands.push(
            box(0.006, shaftRowH * 0.60, 0.008, sx * (ox + 0.020), wy, hd + 0.003).rotateY(rotY),
          );
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6. FLOORS 61–66 ARCHED MASONRY GABLES (crown-spire.jpg!)
  //    Replaces old flat square wNeck box! Four interlocking semicircular arched
  //    masonry gables rise from floor 61 (232 m) to 251.5 m directly inside Tier 1
  //    of the stainless steel crown, with central arched window head!
  // ---------------------------------------------------------------------------
  const wGable = 25.8 * UNIT; // snug inside Tier 1 stainless collar (zero detached flank gap!)
  const halfGable = wGable / 2;
  const gSpringY = 238.5 * UNIT; // 6.2823
  const gArchH = 249.2 * UNIT - gSpringY;
  const gableSegs = 20;
  const gablePlan: Plan[] = [[-halfGable, h61]];
  for (let s = 0; s <= gableSegs; s++) {
    const a = Math.PI - (s / gableSegs) * Math.PI;
    gablePlan.push([Math.cos(a) * halfGable, gSpringY + Math.sin(a) * gArchH]);
  }
  gablePlan.push([halfGable, h61]);
  // Two orthogonal arched extrusions form the authentic 4-faced arched masonry gable crown base!
  brickShaft.push(
    relief(gablePlan, wGable).translate(0, 0, -halfGable),
    relief(gablePlan, wGable).translate(0, 0, -halfGable).rotateY(Math.PI / 2),
  );

  void hGableApex;
  // Semicircular arched cap window at top of central strip (flush under Tier 1 inner collar, zero sliver)
  const gApexReal = 249.2 * UNIT;
  // Masonry gable windows continuing the 3 vertical strips up into the arch!
  const gableGlass: Batch = [];
  const gableMullions: Batch = [];
  const gableDark: Batch = [];
  const gRowH = 0.088;
  for (let face = 0; face < 4; face++) {
    const rotY = FACE_ROTATIONS[face];
    const hd = halfGable;
    // Central strip rises highest into a tall semicircular arched window head!
    for (let r = 0; r < 5; r++) {
      const wy = h61 + 0.04 + r * gRowH;
      if (wy < gApexReal - 0.175) {
        gableGlass.push(
          box(0.040, gRowH * 0.64, 0.006, -0.024, wy, hd + 0.002).rotateY(rotY),
          box(0.040, gRowH * 0.64, 0.006, 0.024, wy, hd + 0.002).rotateY(rotY),
        );
        gableMullions.push(box(0.005, gRowH * 0.68, 0.009, 0, wy, hd + 0.004).rotateY(rotY));
        gableDark.push(box(0.092, gRowH * 0.18, 0.007, 0, wy - gRowH * 0.42, hd + 0.002).rotateY(rotY));
      }
    }
    const archSillY = gApexReal - 0.155;
    const archPts: Plan[] = [[-0.045, archSillY]];
    for (let s = 0; s <= 14; s++) {
      const a = Math.PI - (s / 14) * Math.PI;
      archPts.push([Math.cos(a) * 0.045, archSillY + 0.052 + Math.sin(a) * 0.048]);
    }
    archPts.push([0.045, archSillY]);
    gableGlass.push(relief(archPts, 0.007).translate(0, 0, hd).rotateY(rotY));
    gableMullions.push(box(0.005, 0.098, 0.010, 0, archSillY + 0.049, hd + 0.006).rotateY(rotY));
    // Flanking stepped strips inside the brick arch shoulder
    for (const fx of [-0.145, 0.145]) {
      for (let r = 0; r < 4; r++) {
        const wy = h61 + 0.04 + r * gRowH;
        const maxArchY = gSpringY + Math.sqrt(Math.max(0, 1 - (fx / halfGable) ** 2)) * gArchH - 0.055;
        if (wy + gRowH * 0.25 > maxArchY) continue;
        gableGlass.push(
          box(0.036, gRowH * 0.62, 0.006, fx - 0.022, wy, hd + 0.002).rotateY(rotY),
          box(0.036, gRowH * 0.62, 0.006, fx + 0.022, wy, hd + 0.002).rotateY(rotY),
        );
        gableDark.push(box(0.084, gRowH * 0.18, 0.007, fx, wy - gRowH * 0.42, hd + 0.002).rotateY(rotY));
      }
    }
  }

  // 8 sculpted, stout, deep-chested 61st-floor Nirosta eagle gargoyles (2 per corner)!
  // Authentic ~4.6 m (15 ft) overhang instead of overlong diving boards (shaft-eagles.jpg)
  const eagles: Batch = [];
  for (let i = 0; i < 8; i++) {
    const cornerIdx = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const a = Math.PI / 4 + cornerIdx * (Math.PI / 2) + side * 0.22;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const r0 = (wShaft / 2) / Math.max(Math.abs(dx), Math.abs(dz));
    // Stout deep-chested streamlined Art Deco Plymouth hood-ornament eagle profile
    const eagleProfile = shape([
      [-0.036, -0.008], // anchored solidly inside parapet
      [0.038, 0.002],
      [0.092, 0.006],
      [0.122, 0.002],
      [0.132, -0.008], // hooked beak tip (~4.6 m real overhang)
      [0.138, 0.012],
      [0.118, 0.036], // strong sculpted brow
      [0.072, 0.056], // broad swept skull crest
      [-0.036, 0.056],
    ]);
    // Deep main sculpted head + swept cheek feather crest
    eagles.push(
      new THREE.ExtrudeGeometry(eagleProfile, {
        depth: 0.028,
        bevelThickness: 0.008,
        bevelSize: 0.005,
        bevelSegments: 2,
      })
        .translate(0, 0, -0.014)
        .rotateY(-a)
        .translate(dx * r0, h61 - 0.018, dz * r0),
      relief(
        [
          [-0.032, 0.022],
          [0.075, 0.038],
          [0.105, 0.028],
          [0.068, 0.014],
          [-0.032, 0.010],
        ],
        0.048,
      )
        .translate(0, 0, -0.024)
        .rotateY(-a)
        .translate(dx * r0, h61 - 0.014, dz * r0),
    );
  }

  // ---------------------------------------------------------------------------
  // 7. SEVEN-TIER CURVED DOMICAL/OGIVAL NIROSTA SUNBURST CROWN (crown-spire.jpg!)
  //    True solid outward-facing curved 4-sided vaulted scalloped shells!
  //    Tier window counts per face: [0, 7, 7, 7, 5, 3, 1] -> 30 x 4 = 120 windows!
  // ---------------------------------------------------------------------------
  type CrownTier = {
    ySpringM: number;
    yPeakM: number;
    halfWM: number;
    lean: number;
    archPow: number;
    winCount: number;
  };
  const crownTiers: CrownTier[] = [
    { ySpringM: 232.0, yPeakM: 250.5, halfWM: 13.65, lean: 0.04, archPow: 1.00, winCount: 0 },
    { ySpringM: 244.0, yPeakM: 257.2, halfWM: 13.10, lean: 0.09, archPow: 0.96, winCount: 7 },
    { ySpringM: 249.5, yPeakM: 263.0, halfWM: 12.10, lean: 0.12, archPow: 0.92, winCount: 7 },
    { ySpringM: 255.0, yPeakM: 268.6, halfWM: 10.75, lean: 0.14, archPow: 0.88, winCount: 7 },
    { ySpringM: 260.5, yPeakM: 274.2, halfWM: 9.05, lean: 0.16, archPow: 0.84, winCount: 5 },
    { ySpringM: 266.0, yPeakM: 279.8, halfWM: 6.95, lean: 0.18, archPow: 0.78, winCount: 3 },
    { ySpringM: 271.5, yPeakM: 286.6, halfWM: 4.30, lean: 0.20, archPow: 0.70, winCount: 1 },
  ];

  // Unified parabolic dome matching real Chrysler crown-spire.jpg, grounded tightly around wGable
  const yCrownBase = 232.0 * UNIT;
  const yCrownTop = 286.6 * UNIT;
  const domeR = (y: number) => {
    const tY = THREE.MathUtils.clamp((y - yCrownBase) / (yCrownTop - yCrownBase), 0, 1);
    return (1.15 + (13.65 - 1.15) * Math.pow(1 - tY, 0.50)) * UNIT;
  };

  const tierPt = (tierIndex: number, tier: CrownTier, u: number, v: number, radialPush = 0): Point => {
    const y0 = tier.ySpringM * UNIT;
    const h = (tier.yPeakM - tier.ySpringM) * UNIT;
    const alpha = u * Math.PI;
    const sArch = Math.pow(Math.max(0, Math.sin(alpha)), tier.archPow);
    const y = y0 + sArch * h * v;
    const r = domeR(y);
    // Proportional scallop bump scales with dome radius so Tier 7 apex stays 100% watertight
    // (eliminates detached crescent ears flanking Tier 7 peak!).
    const stepBump = (tierIndex === 0 ? 0.020 : 0.028) * r * Math.pow(sArch, 0.65) * v;
    const zBase = r + stepBump;
    const x = -Math.cos(alpha) * r * (tierIndex === 0 ? 0.997 : 0.995);
    return [x, y, zBase + radialPush * sArch * (r / (13.65 * UNIT) * 0.5 + 0.5)];
  };

  // Window-safe coordinate mapper: maps u in [0,1] evenly inside the visible front dome face
  // so ALL 0/7/7/7/5/3/1 windows remain 100% visible head-on with zero occlusion!
  const tierWinPt = (tierIndex: number, tier: CrownTier, u: number, v: number, radialPush = 0): Point => {
    const y0 = tier.ySpringM * UNIT;
    const h = (tier.yPeakM - tier.ySpringM) * UNIT;
    const uSafe = THREE.MathUtils.lerp(0.11, 0.89, u);
    const alpha = uSafe * Math.PI;
    const sArch = Math.pow(Math.max(0, Math.sin(alpha)), tier.archPow);
    const y = y0 + sArch * h * v;
    const r = domeR(y);
    const stepBump = (tierIndex === 0 ? 0.020 : 0.028) * r * Math.pow(sArch, 0.65) * v;
    const zBase = r + stepBump;
    const x = -Math.cos(alpha) * r * 0.86;
    return [x, y, zBase + radialPush];
  };

  const crownSteel: Batch = [];
  const crownRibs: Batch = [];
  const crownWindows: Batch = [];
  const windowsPerTier: number[] = [];
  const tierSpansWorld: number[] = [];

  for (let t = 0; t < crownTiers.length; t++) {
    const tier = crownTiers[t];
    tierSpansWorld.push(tier.halfWM * 2 * UNIT);
    windowsPerTier.push(tier.winCount);
    const uSteps = 26;
    const vSteps = 8;
    const vMin = t === 0 ? 0.72 : 0.14;
    const tierScale = 1 - (t / crownTiers.length) * 0.55;

    // 4 solid OUTWARD-wound curved vaulted stainless faces meeting flush at the 45° diagonals
    for (let face = 0; face < 4; face++) {
      const rotY = FACE_ROTATIONS[face];
      const faceGeo = outwardGrid(
        uSteps,
        vSteps,
        (u, v) => {
          const uSpan0 = t === 0 ? 0.24 : t === 1 ? 0.14 : 0.015;
          const uSpan1 = 1 - uSpan0;
          const uu = THREE.MathUtils.lerp(uSpan0, uSpan1, u);
          const vv = THREE.MathUtils.lerp(vMin, 1.0, v);
          return tierPt(t, tier, uu, vv, 0);
        },
        rotY,
      );
      crownSteel.push(faceGeo);

      // Flush smooth scalloped arch hood rim molding:
      // Stop Tier 1/2 rims cleanly ABOVE the 61st-floor brick corner piers so zero silver V-fins
      // pierce the brick gable shoulders, and pull Tier 6/7 rims flush to avoid apex sky slivers!
      const rimSteps = 20;
      const rimThick = 0.0025 + 0.004 * tierScale;
      const rimU0 = t === 0 ? 0.24 : t === 1 ? 0.14 : 0.06;
      const rimU1 = 1 - rimU0;
      const rimPush = t >= 5 ? 0.0 : 0.0018;
      if (t < 6) {
        for (let s = 0; s < rimSteps; s++) {
          const q0 = tierPt(t, tier, THREE.MathUtils.lerp(rimU0, rimU1, s / rimSteps), 1.0, rimPush);
          const q1 = tierPt(t, tier, THREE.MathUtils.lerp(rimU0, rimU1, (s + 1) / rimSteps), 1.0, rimPush);
          crownRibs.push(bar(q0, q1, rimThick, rimThick).rotateY(rotY));
        }
      }

      if (tier.winCount === 0) {
        // Tier 1 fluted radiating stainless halo collar strictly over top of brick gable arch
        for (let r = 0; r <= 12; r++) {
          const u = THREE.MathUtils.lerp(0.26, 0.74, r / 12);
          const pIn = tierPt(t, tier, u, 0.74, 0.0025);
          const pOut = tierPt(t, tier, u, 0.995, 0.0025);
          crownRibs.push(bar(pIn, pOut, 0.0065, 0.0075).rotateY(rotY));
        }
      } else {
        // Bold raised sunburst ribs fanning cleanly across the visible front dome face
        for (let k = 0; k <= tier.winCount; k++) {
          const u = k / tier.winCount;
          const pIn = tierWinPt(t, tier, u, 0.38, 0.0025);
          const pOut = tierWinPt(t, tier, u, 0.985, 0.0025);
          crownRibs.push(bar(pIn, pOut, 0.004 * tierScale + 0.002, 0.005 * tierScale + 0.002).rotateY(rotY));
        }

        // Disjoint vertical window bands (zero overlap between Tier 6 & Tier 7!):
        // Tier 7 subdivided vertically along domeR(y) so the convex steel NEVER swallows the middle!
        const vBaseByTier = [0, 0.56, 0.58, 0.59, 0.60, 0.60, 0.62];
        for (let w = 0; w < tier.winCount; w++) {
          const uL = t === 6 ? 0.34 : (w + 0.14) / tier.winCount;
          const uR = t === 6 ? 0.66 : (w + 0.86) / tier.winCount;
          const uC = (w + 0.50) / tier.winCount;
          const vBase = vBaseByTier[t];
          const vTip = t === 6 ? 0.95 : 0.92;
          const winPush = 0.0045;
          const pL = tierWinPt(t, tier, uL, vBase, winPush);
          const pR = tierWinPt(t, tier, uR, vBase, winPush);
          const pTip = tierWinPt(t, tier, uC, vTip, winPush);
          if (t === 6) {
            // Build curved Tier 7 triangular lancet as 4 horizontal strips hugging domeR(y) + 0.0045u
            const segs = 4;
            for (let s = 0; s < segs; s++) {
              const f0 = s / segs;
              const f1 = (s + 1) / segs;
              const v0 = THREE.MathUtils.lerp(vBase, vTip, f0);
              const v1 = THREE.MathUtils.lerp(vBase, vTip, f1);
              const a0 = tierWinPt(t, tier, THREE.MathUtils.lerp(uL, uC, f0), v0, winPush);
              const b0 = tierWinPt(t, tier, THREE.MathUtils.lerp(uR, uC, f0), v0, winPush);
              const a1 = tierWinPt(t, tier, THREE.MathUtils.lerp(uL, uC, f1), v1, winPush);
              const b1 = tierWinPt(t, tier, THREE.MathUtils.lerp(uR, uC, f1), v1, winPush);
              if (s === segs - 1) {
                crownWindows.push(localTri(a0, b0, pTip, rotY));
              } else {
                crownWindows.push(
                  localTri(a0, b0, b1, rotY),
                  localTri(a0, b1, a1, rotY),
                );
              }
            }
          } else {
            crownWindows.push(localTri(pL, pR, pTip, rotY));
          }
          const frameW = 0.003 + 0.0025 * tierScale;
          crownRibs.push(
            bar(pL, pTip, frameW, frameW + 0.0015).rotateY(rotY),
            bar(pR, pTip, frameW, frameW + 0.0015).rotateY(rotY),
            bar(pL, pR, frameW, frameW + 0.0015).rotateY(rotY),
          );
        }
      }
    }
    // Solid inner backing core tucked strictly inside domeR(y) (never pokes through apex window!)
    if (t > 0) {
      const y0 = tier.ySpringM * UNIT;
      const y1 = tier.yPeakM * UNIT;
      crownSteel.push(
        cylinder(
          domeR(y0) * 0.78,
          Math.max(0.016, domeR(y1) * 0.68),
          (y1 - y0) * 0.90,
          0,
          y0,
          0,
          12,
        ),
      );
    }
  }
  // Solid apex cap strictly inside the spire collar so Tier 7's lancet sits proud & unclipped
  crownSteel.push(
    cylinder(domeR(279.0 * UNIT) * 0.72, 0.015, 7.6 * UNIT, 0, 279.0 * UNIT, 0, 12),
  );

  // ---------------------------------------------------------------------------
  // 8. 56.4 m (185 ft) FIVE-SECTION FLARED 4-SIDED NIROSTA VERTEX SPIRE
  //    Slender authentic needle (~2.44 m base inside crown -> razor tip at 318.9 m)
  // ---------------------------------------------------------------------------
  const spireBaseMetres = 262.5;
  const spireBaseY = spireBaseMetres * UNIT;
  const spireH = TOTAL_H - spireBaseY; // 56.4 m = 1.4856 u
  const spireProfile = (f: number) => {
    if (f < 0.38) {
      return THREE.MathUtils.lerp(0.036, 0.028, f / 0.38); // ~2.4 m base inside crown
    }
    const t = (f - 0.38) / 0.62; // slender exposed needle above Tier 7
    return THREE.MathUtils.lerp(0.034, 0.0018, Math.pow(t, 0.78));
  };
  const spireParts: Batch = [];
  const sectionEnds = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
  for (let i = 0; i < 5; i++) {
    const f0 = sectionEnds[i];
    const f1 = sectionEnds[i + 1];
    // 4-sided faceted pyramid needle rotated 45° to align crisp ribs with tower faces
    const seg = cylinder(
      spireProfile(f0),
      spireProfile(f1),
      (f1 - f0) * spireH,
      0,
      spireBaseY + spireH * f0,
      0,
      4,
    ).rotateY(Math.PI / 4);
    spireParts.push(seg);
  }
  // 4 slender vertical corner fin ribs anchoring the needle tightly inside Tier 7 (zero sky gaps)
  for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    spireParts.push(
      bar([0.024, 283.0 * UNIT, 0], [0.013, 294.0 * UNIT, 0], 0.006, 0.008).rotateY(ang),
      bar([0.013, 294.0 * UNIT, 0], [0.002, TOTAL_H - 0.06, 0], 0.004, 0.005).rotateY(ang),
    );
  }

  // ---------------------------------------------------------------------------
  // 9. COMMIT ALL BATCHES & METADATA
  // ---------------------------------------------------------------------------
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
    Object.assign(midWindowMesh.userData, { windowStripsPerFace: 3, rows: 8 });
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
      leavesPerOrnament: 10,
      form: '3D radial multi-petal lotus chalice',
    });
  }
  add('c04-podium-windows', glassPodium, glass, 'facade', [0, 0.64, 0], 'glazing');
  add('c04-podium-dark-bands', spandrelPodium, darkBrick, 'facade', [0, 0.64, 0], 'dark');
  add('c04-podium-mullions', mullionPodium, stainlessTrim, 'facade', [0, 0.64, 0], 'accent');
  add('c04-zigzag-brick-band', zigzagDark, darkBrick, 'facade', [0, 0.70, 0], 'dark');
  add('c04-zigzag-brick-gray', zigzagGray, grayBrick, 'facade', [0, 0.70, 0]);
  add('c04-zigzag-brick-light', zigzagLight, whiteMarble, 'facade', [0, 0.70, 0]);
  add('c05-31st-frieze-brick-field', friezeBody, creamBrick, 'facade', [0, 0.78, 0]);
  add('c05-31st-frieze-automobile-relief', friezeDark, darkBrick, 'facade', [0, 0.80, 0], 'dark');
  add('c05-31st-frieze-automobile-gray', friezeGray, grayBrick, 'facade', [0, 0.80, 0]);
  add('c05-31st-corner-pier-collars', cornerBanding, grayBrick, 'facade', [0, 0.78, 0]);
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
  const shaftGlassMesh = add('c03-shaft-window-bands', shaftGlass, glass, 'facade', [0, 0.58, 0], 'glazing');
  if (shaftGlassMesh) {
    Object.assign(shaftGlassMesh.userData, { windowStripsPerFace: 3, rows: shaftRows, cornerWindowsPerSide: 3 });
  }
  const shaftSpandrelMesh = add('c03-shaft-spandrel-panels', shaftSpandrelGray, grayBrick, 'facade', [0, 0.58, 0], 'dark');
  const shaftSpandrelLightMesh = add('c03-shaft-spandrel-panels-light', shaftSpandrelLight, creamBrick, 'facade', [0, 0.58, 0]);
  for (const mesh of [shaftSpandrelMesh, shaftSpandrelLightMesh]) {
    if (mesh) {
      Object.assign(mesh.userData, {
        stripesPerBay: 5,
        pattern: 'fine alternating white and gray vertical brick pinstripes',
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
    Object.assign(shaftCornerMesh.userData, { corners: 4, bandRows: shaftRows - 2 });
  }
  add('c05-61-65-gable-windows', gableGlass, glass, 'facade', [0, 0.72, 0], 'glazing');
  add('c05-61-65-gable-mullions', gableMullions, stainlessTrim, 'facade', [0, 0.72, 0], 'accent');
  add('c05-61-65-gable-dark-bands', gableDark, darkBrick, 'facade', [0, 0.72, 0], 'dark');
  const eagleMesh = add('c05-61st-floor-eagles', eagles, stainless, 'facade', [0, 0.95, 0], 'accent');
  if (eagleMesh) {
    Object.assign(eagleMesh.userData, { eagleCount: 8, eaglesPerCorner: 2 });
  }

  const crownMesh = add('c06-seven-terraced-sunburst-arches', crownSteel, stainless, 'crown', [0, 1.45, 0], 'accent');
  if (crownMesh) {
    Object.assign(crownMesh.userData, {
      terracedArches: 7,
      crownBaseMetres: 241.1,
      crownTopMetres: 286.6,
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
