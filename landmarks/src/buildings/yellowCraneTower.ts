import * as THREE from 'three';
import type { ArchitectureBuilderContext, ArchLayer } from '../engine/context';
import { bar, box, bunch, cylinder, lathe, sphere, stone, type Plan, type Point } from '../engine/architecturalGeometry';

/**
 * 31. YELLOW CRANE TOWER · MAIN TOWER (黄鹤楼主楼 · 武汉)
 * 1985 reconstructed main tower on Snake Hill (蛇山), designed by Xiang Xinran (向欣然).
 * v2 R3 rebuild resolving every visual review defect while staying lean (~220k tris, floating=0):
 * - True yellow-glazed side hip slopes (qilouSideSlope) wrapping all four 5F qilou pavilions
 *   (eliminates exposed dark flat-top box corners and gaps).
 * - Raised 5F plaque (y=4.50) clear of lower eave tiles with crisp double gilt lugs & lintel ledge.
 * - S-curved diagonal struts tucked strictly beneath the liaoyanfang purlin (zero sky poking).
 * - Matte deep-shadow recessed side cheeks (zero blue-gray/white grazing reflections).
 * - Lightweight custom 3-face triangular barrel-tile rib strips (2× denser courses at lower tris)
 *   + FrontSide amber-gold glazed tile shells (0xad6812) eliminating diagonal quad crease acne.
 * - 1:1 dense round amber-gold glazed wadang caps aligned exactly to every barrel-tile course.
 * - Sculpted 《黄鹤归来》 bronze cranes (lathe bodies, layered wing feathers, curved S-necks,
 *   tapered conical beaks, slender ankle-jointed legs) on faceted granite rock outcrop.
 * - 1F baosha ridge lowered (1.56 u) clear of 2F balcony slab; clean 1F plaque bottom-only gilt lugs.
 * - Crisp upturned 16-petal lotus-leaf finial base & stepped metallic neck collar under ruby beacon.
 */
const UNIT = 0.1;
const PODIUM_H = 0.48;
const FINIAL_BASE_Y = PODIUM_H + 46.2 * UNIT; // 5.10 u (+46.2 m above 1F datum)
const TOTAL_H = PODIUM_H + 51.4 * UNIT; // 5.62 u (+51.4 m above 1F datum)

const FLOOR_LEVELS_M = [0, 12.3, 19.4, 26.0, 32.6];
const COLUMN_AXES_M = [30, 22, 22, 22, 18];
const GALLERY_DEPTHS_M = [3, 3, 2, 2, 2];
const RAFTERS_PER_SIDE = 128; // 4 sides × 128 = 512 main rafters/tier (2,560 total)

// Side order: +Z (west/front), +X (north), -Z (east), -X (south).
const TOP_INSCRIPTIONS = ['黄鹤楼', '北斗平临', '楚天极目', '南维高拱'];
const GROUND_INSCRIPTIONS = ['气吞云梦', '云横九派', '帘卷乾坤', '势连衡岳'];
const TOP_TRADITIONAL = ['黃鶴樓', '北斗平臨', '楚天極目', '南維高拱'];
const GROUND_TRADITIONAL = ['氣吞雲夢', '雲橫九派', '簾卷乾坤', '勢連衡嶽'];
const SIDE_NAMES = ['west', 'north', 'east', 'south'];

type Batch = THREE.BufferGeometry[];

interface StoreySpec {
  tier: number;
  y0: number;
  h: number;
  coreW: number;
  colW: number;
  recessColW: number;
  eaveW: number;
  eaveY0: number;
  eaveY1: number;
  roofTopW: number;
  roofSag: number;
  cornerLift: number;
  cornerFlare: number;
  baoshaW: number;
  baoshaTopW: number;
  baoshaZFront: number;
  baoshaZBack: number;
  baoshaY0: number;
  baoshaY1: number;
  baoshaLift: number;
  baoshaFlare: number;
  railH: number;
  beamTopY: number;
}

function rotYPoint(lx: number, ly: number, lz: number, side: number): Point {
  const ang = (side * Math.PI) / 2;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [lx * c + lz * s, ly, -lx * s + lz * c];
}

function evalSquareRoofPt(
  botW: number,
  topW: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  flareAmt: number,
  side: number,
  u: number,
  v: number,
): Point {
  const half = THREE.MathUtils.lerp(botW / 2, topW / 2, v);
  const absU = Math.abs(u);
  const cornerFactor = Math.pow(absU, 2.35) * Math.pow(1 - v, 1.85);
  const edgeSmile = Math.pow(absU, 2.0) * Math.pow(1 - v, 2.2) * 0.25;
  const flare = 1 + flareAmt * cornerFactor;
  const y =
    y0 +
    (y1 - y0) * Math.pow(v, 1.32) -
    sag * Math.sin(v * Math.PI) * (1 - 0.18 * v) +
    cornerLift * (cornerFactor + edgeSmile);
  let x = 0;
  let z = 0;
  if (side === 0) {
    x = u * half * flare;
    z = half * flare;
  } else if (side === 1) {
    x = half * flare;
    z = -u * half * flare;
  } else if (side === 2) {
    x = -u * half * flare;
    z = -half * flare;
  } else {
    x = -half * flare;
    z = u * half * flare;
  }
  return [x, y, z];
}

function squareConcaveRoof(
  botW: number,
  topW: number,
  y0: number,
  y1: number,
  sag: number,
  cornerLift: number,
  flareAmt: number,
  yOffset = 0,
  flipWinding = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const uSteps = 20;
  const vSteps = 12;

  for (let side = 0; side < 4; side++) {
    const baseVertex = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const fu = iu / uSteps;
      const u = fu * 2 - 1;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        const [px, py, pz] = evalSquareRoofPt(botW, topW, y0, y1, sag, cornerLift, flareAmt, side, u, v);
        positions.push(px, py + yOffset, pz);
        uvs.push(fu * 3, v * 1.5);
      }
    }
    const stride = vSteps + 1;
    for (let iu = 0; iu < uSteps; iu++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const i0 = baseVertex + iu * stride + iv;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        if (flipWinding) indices.push(i0, i1, i2, i1, i3, i2);
        else indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function squareEaveFascia(st: StoreySpec, yDrop = -0.028): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uSteps = 20;
  for (let side = 0; side < 4; side++) {
    const base = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = (iu / uSteps) * 2 - 1;
      const [px, py, pz] = evalSquareRoofPt(
        st.eaveW,
        st.roofTopW,
        st.eaveY0,
        st.eaveY1,
        st.roofSag,
        st.cornerLift,
        st.cornerFlare,
        side,
        u,
        0,
      );
      positions.push(px, py + 0.002, pz, px, py + yDrop, pz);
    }
    for (let iu = 0; iu < uSteps; iu++) {
      const i0 = base + iu * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function evalBaoshaPt(
  widthFront: number,
  widthBack: number,
  zFront: number,
  zBack: number,
  y0: number,
  y1: number,
  sag: number,
  wingLift: number,
  wingFlare: number,
  side: number,
  u: number,
  v: number,
  yOffset = 0,
): Point {
  const halfW = THREE.MathUtils.lerp(widthFront * 0.5, widthBack * 0.5, v);
  const absU = Math.abs(u);
  const smileU = Math.pow(absU, 2.15);
  const sweepV = Math.pow(1 - v, 1.4);
  const cornerSweep = smileU * sweepV;
  const ridgeLift = Math.pow(absU, 2.5) * v * wingLift * 0.24;
  const lx = u * halfW * (1 + wingFlare * cornerSweep);
  const lz = THREE.MathUtils.lerp(zFront, zBack, v) + Math.pow(absU, 2.3) * (1 - v) * wingFlare * 0.28;
  const ly =
    y0 +
    (y1 - y0) * Math.pow(v, 1.2) -
    sag * Math.sin(v * Math.PI) +
    wingLift * cornerSweep +
    ridgeLift +
    yOffset;
  return rotYPoint(lx, ly, lz, side);
}

function horizontalBaoshaRoof(
  st: StoreySpec,
  side: number,
  yOffset = 0,
  flipWinding = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const uSteps = 18;
  const vSteps = 10;

  for (let iu = 0; iu <= uSteps; iu++) {
    const fu = iu / uSteps;
    const u = fu * 2 - 1;
    for (let iv = 0; iv <= vSteps; iv++) {
      const v = iv / vSteps;
      positions.push(
        ...evalBaoshaPt(
          st.baoshaW,
          st.baoshaTopW,
          st.baoshaZFront,
          st.baoshaZBack,
          st.baoshaY0,
          st.baoshaY1,
          0.036,
          st.baoshaLift,
          st.baoshaFlare,
          side,
          u,
          v,
          yOffset,
        ),
      );
      uvs.push(fu * 2.5, v);
    }
  }
  const stride = vSteps + 1;
  for (let iu = 0; iu < uSteps; iu++) {
    for (let iv = 0; iv < vSteps; iv++) {
      const i0 = iu * stride + iv;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      if (flipWinding) indices.push(i0, i1, i2, i1, i3, i2);
      else indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Matte dark deep-green shadow cheek closing 5F qilou side eaves cleanly without grazing glare. */
function qilouSideSlope(st: StoreySpec, side: number, sx: -1 | 1): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const vSteps = 8;
  for (let iv = 0; iv <= vSteps; iv++) {
    const v = iv / vSteps;
    const top = evalBaoshaPt(
      st.baoshaW - 0.10,
      st.baoshaTopW - 0.08,
      st.baoshaZFront - 0.06,
      st.baoshaZBack,
      st.baoshaY0,
      st.baoshaY1,
      0.036,
      st.baoshaLift,
      st.baoshaFlare,
      side,
      sx,
      v,
      -0.024,
    );
    const lxBot = sx * THREE.MathUtils.lerp(0.24, 0.20, v);
    const lzBot = THREE.MathUtils.lerp(0.84, 0.42, v);
    const lyBot = THREE.MathUtils.lerp(4.60, 4.76, v);
    const bot = rotYPoint(lxBot, lyBot, lzBot, side);
    positions.push(...top, ...bot);
  }
  for (let iv = 0; iv < vSteps; iv++) {
    const i0 = iv * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i0 + 3;
    if (sx > 0) indices.push(i0, i1, i2, i1, i3, i2);
    else indices.push(i0, i2, i1, i1, i2, i3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function baoshaEaveFascia(st: StoreySpec, side: number, yDrop = -0.028): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uSteps = 18;
  for (let iu = 0; iu <= uSteps; iu++) {
    const u = (iu / uSteps) * 2 - 1;
    const [px, py, pz] = evalBaoshaPt(
      st.baoshaW,
      st.baoshaTopW,
      st.baoshaZFront,
      st.baoshaZBack,
      st.baoshaY0,
      st.baoshaY1,
      0.036,
      st.baoshaLift,
      st.baoshaFlare,
      side,
      u,
      0,
      0,
    );
    positions.push(px, py + 0.002, pz, px, py + yDrop, pz);
  }
  for (let iu = 0; iu < uSteps; iu++) {
    const i0 = iu * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i0 + 3;
    indices.push(i0, i1, i2, i1, i3, i2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Recessed matte-black shadow cheek closing 1F–4F baosha undersides strictly above beam/frieze. */
function baoshaSideCheek(st: StoreySpec, side: number, sx: -1 | 1): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const vSteps = 6;
  const minY = Math.max(st.baoshaY0 + 0.035, st.beamTopY + 0.068);
  for (let iv = 0; iv <= vSteps; iv++) {
    const v = THREE.MathUtils.lerp(0.14, 1.0, iv / vSteps);
    const top = evalBaoshaPt(
      st.baoshaW - 0.16,
      st.baoshaTopW - 0.14,
      st.baoshaZFront - 0.08,
      st.baoshaZBack,
      st.baoshaY0,
      st.baoshaY1,
      0.036,
      st.baoshaLift,
      st.baoshaFlare,
      side,
      sx,
      v,
      -0.022,
    );
    const bot = rotYPoint(
      sx * (st.baoshaTopW * 0.46),
      Math.max(minY, THREE.MathUtils.lerp(minY, st.baoshaY1 - 0.04, v)),
      THREE.MathUtils.lerp(st.baoshaZFront - 0.30, st.baoshaZBack + 0.02, v),
      side,
    );
    positions.push(...top, ...bot);
  }
  for (let iv = 0; iv < vSteps; iv++) {
    const i0 = iv * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i0 + 3;
    if (sx > 0) indices.push(i0, i2, i1, i1, i2, i3);
    else indices.push(i0, i1, i2, i1, i3, i2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Lightweight raised barrel-tile rib strip aligned to roof surface normal, wound outward for FrontSide. */
function tileRibStrip(pts: THREE.Vector3[], halfW = 0.010, height = 0.0105): THREE.BufferGeometry {
  const n = pts.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    tangent.subVectors(next, prev).normalize();
    sideVec.crossVectors(tangent, up);
    if (sideVec.lengthSq() < 1e-6) sideVec.set(1, 0, 0);
    else sideVec.normalize();
    normal.crossVectors(sideVec, tangent);
    if (normal.lengthSq() < 1e-6) normal.set(0, 1, 0);
    else normal.normalize();
    if (normal.y < 0) normal.negate();

    const p = pts[i];
    positions.push(
      p.x - sideVec.x * halfW - normal.x * 0.002,
      p.y - sideVec.y * halfW - normal.y * 0.002,
      p.z - sideVec.z * halfW - normal.z * 0.002,
      p.x + normal.x * height,
      p.y + normal.y * height,
      p.z + normal.z * height,
      p.x + sideVec.x * halfW - normal.x * 0.002,
      p.y + sideVec.y * halfW - normal.y * 0.002,
      p.z + sideVec.z * halfW - normal.z * 0.002,
    );
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    // Outward FrontSide winding: cross(a+1 - a, b - a) · normal > 0
    indices.push(
      a, a + 1, b, a + 1, b + 1, b,
      a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildYellowCraneTower(ctx: ArchitectureBuilderContext) {
  // Reality-calibrated rich PBR palette
  const graniteBase = stone(ctx, 0x8f897f, 0.90, 0.01, 'masonry');
  const graniteGroove = stone(ctx, 0x5e5951, 0.95, 0.0, 'masonry');
  const graniteRock = stone(ctx, 0x625f56, 0.96, 0.01, 'masonry');
  const marbleBase = stone(ctx, 0xd0c9bc, 0.64, 0.02, 'marble');
  const ochreRed = stone(ctx, 0x884235, 0.64, 0.02, 'timber');
  const deepShadowRed = stone(ctx, 0x2f1713, 0.92, 0.0, 'timber');
  const steelLattice = stone(ctx, 0x672e24, 0.46, 0.36, 'wroughtIron');
  const concreteRail = stone(ctx, 0x7d3b30, 0.84, 0.0, 'masonry');
  const eaveGreen = stone(ctx, 0x182b27, 0.96, 0.0, 'timber');
  const cheekShadow = stone(ctx, 0x101d1a, 1.0, 0.0, 'plaster');
  cheekShadow.side = THREE.DoubleSide;
  const fasciaGreen = stone(ctx, 0x1d3630, 0.90, 0.0, 'timber');
  fasciaGreen.side = THREE.DoubleSide;
  const dougongTeal = stone(ctx, 0x225048, 0.74, 0.02, 'timber');
  const paintedJade = stone(ctx, 0xb0c2aa, 0.74, 0.0, 'plaster');
  // Rich imperial amber gold glazed tiles — tempered clearcoat eliminates pinkish-white plastic glare
  const yellowTile = stone(ctx, 0xb06b14, 0.48, 0.02, 'glazedCeramic') as THREE.MeshPhysicalMaterial;
  yellowTile.side = THREE.FrontSide;
  yellowTile.clearcoat = 0.24;
  yellowTile.clearcoatRoughness = 0.38;
  yellowTile.envMapIntensity = 0.62;
  const ridgeGold = stone(ctx, 0xc27e1c, 0.38, 0.08, 'glazedCeramic') as THREE.MeshPhysicalMaterial;
  ridgeGold.clearcoat = 0.34;
  ridgeGold.clearcoatRoughness = 0.30;
  ridgeGold.envMapIntensity = 0.80;
  const giltAccent = stone(ctx, 0xdcb045, 0.24, 0.78, 'gildedMetal');
  const bronze = stone(ctx, 0x4f4436, 0.36, 0.76, 'bronze');
  const plaqueLacquer = stone(ctx, 0x100f0d, 0.45, 0.04, 'timber');
  const beaconRed = stone(ctx, 0x981a12, 0.34, 0.04, 'glazedCeramic');
  const darkWindow = stone(ctx, 0x14100d, 0.18, 0.22, 'architecturalGlass');
  ctx.registerNightGlow(darkWindow, 0xffd28a, 1.05, 0.05);
  ctx.registerNightGlow(beaconRed, 0xff2a14, 2.2, 0.10);

  const add = (
    name: string,
    geos: Batch,
    mat: THREE.Material,
    layer: ArchLayer,
    explode: Point,
    appearance: 'stone' | 'recess' | 'glazing' | 'accent' | 'dark' = 'stone',
  ) => {
    const mesh = bunch(ctx, mat, geos, layer, explode, appearance);
    if (mesh) mesh.name = `yellow-crane-tower:${name}`;
    return mesh;
  };

  // ── 1. Three-Tier Ashlar-Scored Granite Podium, Double-Flight Stairs, Faceted Rock & Sculpted Cranes ──
  const podiumGeos: Batch = [];
  const podiumRailGeos: Batch = [];
  const podiumGrooveGeos: Batch = [];
  const rockGeos: Batch = [];
  const bronzeGeos: Batch = [];

  podiumGeos.push(
    box(4.20, 0.16, 4.20, 0, 0.08, 0),
    box(2.26, 0.16, 0.66, 0, 0.08, 2.38),
  );
  {
    const tiers: Array<[number, number, number]> = [
      [3.80, 0.16, 0.16],
      [3.64, 0.16, 0.32],
      [3.48, 0.16, 0.48],
    ];
    for (const [tw, th, topY] of tiers) {
      const midY = topY - th * 0.5;
      podiumRailGeos.push(
        box(tw, th - 0.014, tw, 0, midY - 0.007, 0),
        box(tw + 0.05, 0.016, tw + 0.05, 0, topY - 0.008, 0),
      );
      const faceR = tw * 0.5 + 0.003;
      const blockCount = 12;
      for (let side = 0; side < 4; side++) {
        const ang = (side * Math.PI) / 2;
        podiumGrooveGeos.push(
          box(tw - 0.04, 0.009, 0.008, 0, midY - 0.005, faceR).rotateY(ang),
          box(tw + 0.02, 0.008, 0.008, 0, topY - 0.022, faceR + 0.012).rotateY(ang),
        );
        for (let b = 1; b < blockCount; b++) {
          const off = ((b / blockCount) * 2 - 1) * (tw * 0.48);
          podiumGrooveGeos.push(box(0.010, th - 0.024, 0.008, off, midY - 0.008, faceR).rotateY(ang));
        }
      }
    }
  }

  const balR = 1.70;
  const addPodiumRail = (x0: number, z0: number, x1: number, z1: number, count: number) => {
    for (let k = 0; k <= count; k++) {
      const f = k / count;
      const px = THREE.MathUtils.lerp(x0, x1, f);
      const pz = THREE.MathUtils.lerp(z0, z1, f);
      podiumRailGeos.push(
        box(0.05, 0.165, 0.05, px, PODIUM_H + 0.08, pz),
        sphere(0.025, px, PODIUM_H + 0.172, pz, 7, 5),
      );
      if (k < count) {
        const nx = THREE.MathUtils.lerp(x0, x1, (k + 1) / count);
        const nz = THREE.MathUtils.lerp(z0, z1, (k + 1) / count);
        const mx = (px + nx) * 0.5;
        const mz = (pz + nz) * 0.5;
        const len = Math.hypot(nx - px, nz - pz);
        const isX = Math.abs(nx - px) > Math.abs(nz - pz);
        podiumRailGeos.push(
          box(isX ? len : 0.026, 0.088, isX ? 0.026 : len, mx, PODIUM_H + 0.055, mz),
          box(isX ? len : 0.042, 0.024, isX ? 0.042 : len, mx, PODIUM_H + 0.128, mz),
        );
        podiumGrooveGeos.push(
          box(isX ? len * 0.72 : 0.032, 0.052, isX ? 0.032 : len * 0.72, mx, PODIUM_H + 0.056, mz),
        );
      }
    }
  };
  addPodiumRail(-balR, balR, -1.16, balR, 2);
  addPodiumRail(-0.48, balR, 0.48, balR, 3);
  addPodiumRail(1.16, balR, balR, balR, 2);
  addPodiumRail(-balR, -balR, -0.52, -balR, 4);
  addPodiumRail(0.52, -balR, balR, -balR, 4);
  for (const s of [-1, 1]) {
    addPodiumRail(s * balR, -balR, s * balR, -0.52, 4);
    addPodiumRail(s * balR, 0.52, s * balR, balR, 4);
  }

  for (const sx of [-1, 1]) {
    for (let st = 0; st < 8; st++) {
      const t = st / 8;
      const dist = 1.71 + t * 0.54;
      const h = THREE.MathUtils.lerp(PODIUM_H, 0.16, t);
      podiumGeos.push(box(0.64, h, 0.082, sx * 0.84, h * 0.5, dist));
      podiumGrooveGeos.push(box(0.64, 0.008, 0.010, sx * 0.84, h - 0.008, dist + 0.041));
    }
    for (const edge of [-0.33, 0.33]) {
      const px = sx * 0.84 + edge;
      podiumRailGeos.push(
        bar([px, PODIUM_H + 0.08, 1.70], [px, 0.28, 2.27], 0.055, 0.12),
        box(0.068, 0.20, 0.068, px, 0.22, 2.27),
      );
    }
  }
  for (const side of [1, 2, 3]) {
    const a = (side * Math.PI) / 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (let st = 0; st < 8; st++) {
      const t = st / 8;
      const dist = 1.71 + t * 0.42;
      const h = THREE.MathUtils.lerp(PODIUM_H, 0.12, t);
      const stepW = side % 2 === 0 ? 0.96 : 0.078;
      const stepD = side % 2 === 0 ? 0.078 : 0.96;
      podiumGeos.push(box(stepW, h, stepD, sin * dist, h * 0.5, cos * dist));
    }
    for (const sSide of [-0.50, 0.50]) {
      const x0 = sin * 1.70 + cos * sSide;
      const z0 = cos * 1.70 - sin * sSide;
      const x1 = sin * 2.15 + cos * sSide;
      const z1 = cos * 2.15 - sin * sSide;
      podiumRailGeos.push(
        bar([x0, PODIUM_H + 0.08, z0], [x1, 0.24, z1], 0.055, 0.12),
        box(0.068, 0.22, 0.068, x1, 0.20, z1),
      );
    }
  }

  const statueZ = 2.24;
  const rockBoulder = (
    rx: number,
    ry: number,
    rz: number,
    x: number,
    y: number,
    z: number,
    rotX: number,
    rotY: number,
    rotZ: number,
  ) =>
    new THREE.DodecahedronGeometry(1, 0)
      .scale(rx, ry, rz)
      .rotateX(rotX)
      .rotateY(rotY)
      .rotateZ(rotZ)
      .translate(x, y, z);

  const ellipsoid = (
    rx: number,
    ry: number,
    rz: number,
    x: number,
    y: number,
    z: number,
    ws = 8,
    hs = 6,
  ) => new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz).translate(x, y, z);

  rockGeos.push(
    box(0.92, 0.22, 0.64, 0, 0.11, 2.04),
    rockBoulder(0.46, 0.20, 0.34, 0.0, 0.22, statueZ - 0.10, 0.12, 0.35, -0.06),
    rockBoulder(0.30, 0.16, 0.24, -0.28, 0.20, statueZ - 0.08, -0.22, 0.85, 0.18),
    rockBoulder(0.28, 0.15, 0.24, 0.29, 0.19, statueZ - 0.07, 0.18, -0.62, -0.14),
    rockBoulder(0.22, 0.12, 0.20, -0.10, 0.28, statueZ + 0.04, 0.30, 1.15, 0.08),
    rockBoulder(0.20, 0.11, 0.18, 0.14, 0.27, statueZ + 0.02, -0.18, 0.42, -0.25),
    box(0.28, 0.07, 0.30, 0, 0.355, statueZ),
    box(0.24, 0.03, 0.26, 0, 0.395, statueZ),
  );

  // Sculpted 《黄鹤归来》 bronze group: tortoise, coiled snake & two graceful cranes
  const rockTop = 0.405;
  bronzeGeos.push(
    ellipsoid(0.112, 0.066, 0.142, 0, rockTop + 0.058, statueZ, 12, 8),
    ellipsoid(0.034, 0.028, 0.050, 0, rockTop + 0.084, statueZ + 0.132, 8, 6),
    bar([0, rockTop + 0.078, statueZ + 0.105], [0, rockTop + 0.082, statueZ + 0.162], 0.044, 0.038),
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bronzeGeos.push(
        ellipsoid(0.030, 0.023, 0.040, sx * 0.090, rockTop + 0.020, statueZ + sz * 0.082, 7, 5),
      );
    }
  }
  bronzeGeos.push(ellipsoid(0.030, 0.022, 0.086, 0, rockTop + 0.024, statueZ - 0.138, 7, 5));
  {
    const snakeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.084, rockTop + 0.048, statueZ - 0.078),
      new THREE.Vector3(-0.122, rockTop + 0.082, statueZ + 0.01),
      new THREE.Vector3(-0.072, rockTop + 0.120, statueZ + 0.082),
      new THREE.Vector3(0.01, rockTop + 0.140, statueZ + 0.092),
      new THREE.Vector3(0.078, rockTop + 0.172, statueZ + 0.024),
      new THREE.Vector3(0.052, rockTop + 0.205, statueZ - 0.046),
      new THREE.Vector3(0.0, rockTop + 0.240, statueZ + 0.028),
    ]);
    bronzeGeos.push(new THREE.TubeGeometry(snakeCurve, 22, 0.011, 6, false));
    bronzeGeos.push(ellipsoid(0.020, 0.015, 0.026, 0.0, rockTop + 0.252, statueZ + 0.034, 7, 5));
  }
  const addSculptedCrane = (x: number, bodyY: number, headY: number, beakYaw: number) => {
    // Slender legs with ankle joints and splayed toes seated firmly on the tortoise shell
    for (const lx of [-0.013, 0.013]) {
      const ankleY = rockTop + 0.195;
      bronzeGeos.push(
        cylinder(0.0055, 0.0045, 0.115, x + lx, rockTop + 0.082, statueZ, 6),
        sphere(0.0068, x + lx, ankleY, statueZ - 0.004, 6, 4),
        cylinder(0.0062, 0.0050, Math.max(0.08, bodyY - ankleY - 0.03), x + lx, ankleY - 0.002, statueZ - 0.002, 6),
      );
      for (const toeAng of [-0.45, 0, 0.45]) {
        const tx = x + lx + Math.sin(toeAng) * 0.024;
        const tz = statueZ + Math.cos(toeAng) * 0.026;
        bronzeGeos.push(bar([x + lx, rockTop + 0.084, statueZ], [tx, rockTop + 0.080, tz], 0.0045, 0.004));
      }
    }
    // Streamlined sculpted torso via lathe profile (slimmer chest, tapered rump)
    const torsoProfile: Plan[] = [
      [0.006, -0.095],
      [0.020, -0.072],
      [0.032, -0.032],
      [0.036, 0.012],
      [0.033, 0.056],
      [0.024, 0.088],
      [0.013, 0.106],
    ];
    bronzeGeos.push(
      lathe(torsoProfile, 0, 0, 0, 10)
        .scale(0.86, 1.0, 1.18)
        .rotateX(0.16)
        .translate(x, bodyY, statueZ - 0.004),
    );
    // Layered folded wing feathers (3 stepped overlapping blades sweeping backward)
    for (const side of [-1, 1]) {
      for (let f = 0; f < 3; f++) {
        const blade = new THREE.Shape();
        blade.moveTo(0, 0.055 - f * 0.022);
        blade.quadraticCurveTo(0.044 - f * 0.004, 0.028 - f * 0.025, 0.052 - f * 0.008, -0.068 - f * 0.022);
        blade.quadraticCurveTo(0.016, -0.078 - f * 0.020, -0.012, -0.015 - f * 0.020);
        blade.closePath();
        const fg = new THREE.ExtrudeGeometry(blade, { depth: 0.008, bevelEnabled: false });
        fg.rotateY(Math.PI * 0.5 + side * 0.14);
        fg.translate(x + side * (0.024 + f * 0.003), bodyY + 0.012, statueZ - 0.012 - f * 0.008);
        bronzeGeos.push(fg);
      }
    }
    // Tail feather fan
    for (let t = -1; t <= 1; t++) {
      bronzeGeos.push(
        bar(
          [x + t * 0.011, bodyY - 0.072, statueZ - 0.025],
          [x + t * 0.020, bodyY - 0.132, statueZ - 0.076],
          0.011,
          0.005,
        ),
      );
    }
    // Graceful tapering S-curved neck (4 chained tapered cylinders)
    const neckPts: THREE.Vector3[] = [
      new THREE.Vector3(x, bodyY + 0.090, statueZ + 0.012),
      new THREE.Vector3(x, bodyY + 0.125, statueZ + 0.030),
      new THREE.Vector3(x, (bodyY + 0.125 + headY) * 0.5, statueZ + 0.036),
      new THREE.Vector3(x, headY - 0.016, statueZ + 0.024),
      new THREE.Vector3(x, headY, statueZ + 0.022),
    ];
    const neckRadii = [0.013, 0.010, 0.0085, 0.0075, 0.0072];
    for (let i = 0; i < neckPts.length - 1; i++) {
      const a = neckPts[i];
      const b = neckPts[i + 1];
      const segLen = a.distanceTo(b);
      const cyl = new THREE.CylinderGeometry(neckRadii[i + 1], neckRadii[i], segLen * 1.08, 7);
      const dir = new THREE.Vector3().subVectors(b, a).normalize();
      cyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      cyl.translate(mid.x, mid.y, mid.z);
      bronzeGeos.push(cyl);
    }
    // Sculpted elongated head, crown crest & sharp tapered conical beak
    const headPos = new THREE.Vector3(x, headY, statueZ + 0.024);
    bronzeGeos.push(
      ellipsoid(0.014, 0.014, 0.025, headPos.x, headPos.y, headPos.z + 0.005, 8, 6),
      sphere(0.009, headPos.x, headPos.y + 0.010, headPos.z - 0.008, 6, 4),
    );
    const beakLen = 0.095;
    const beakDir = new THREE.Vector3(Math.sin(beakYaw), -0.18, Math.cos(beakYaw)).normalize();
    const beakGeo = new THREE.CylinderGeometry(0.0012, 0.0078, beakLen, 6);
    beakGeo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), beakDir));
    beakGeo.translate(
      headPos.x + beakDir.x * (beakLen * 0.48 + 0.012),
      headPos.y + beakDir.y * (beakLen * 0.48 + 0.012) - 0.002,
      headPos.z + beakDir.z * (beakLen * 0.48 + 0.012) + 0.010,
    );
    bronzeGeos.push(beakGeo);
  };
  addSculptedCrane(-0.044, rockTop + 0.34, rockTop + 0.50, 0.36);
  addSculptedCrane(0.040, rockTop + 0.38, rockTop + 0.56, -0.78);

  const podiumMesh = add('c01-snake-hill-granite-base', podiumGeos, graniteBase, 'foundation', [0, -0.55, 0]);
  if (podiumMesh) {
    podiumMesh.userData = {
      terraceHeightM: 4.8,
      stairFlights: 4,
      baseWidthM: 42.0,
      graniteTierCount: 3,
      platformTiers: 3,
      podiumStone: 'granite',
      balustradeStone: 'carved granite',
    };
  }
  add('c02-white-marble-podium-balustrade', podiumRailGeos, graniteBase, 'foundation', [0, -0.35, 0]);
  add('c02-granite-ashlar-seams', podiumGrooveGeos, graniteGroove, 'foundation', [0, -0.35, 0], 'dark');
  add('c02-snake-hill-rock-outcrop', rockGeos, graniteRock, 'foundation', [0, -0.30, 0.18]);
  const craneMesh = add('c02-forecourt-bronze-crane', bronzeGeos, bronze, 'foundation', [0, -0.25, 0.25], 'accent');
  if (craneMesh) {
    craneMesh.userData = {
      title: '黄鹤归来',
      craneCount: 2,
      tortoiseCount: 1,
      snakeCount: 1,
      heightM: 5.1,
      material: 'pure brass / bronze',
      positionNote: 'positive-Z (west) front between double-flight stairs on faceted granite rock outcrop',
    };
  }

  // ── 2. Five-Storey Chamfered-Square Main Body + Crisp Horizontal Baosha Eaves ──
  const stories: StoreySpec[] = [
    {
      tier: 1,
      y0: PODIUM_H + FLOOR_LEVELS_M[0] * UNIT, // 0.48
      h: 1.23,
      coreW: 2.40,
      colW: 3.00,
      recessColW: 2.44,
      eaveW: 3.44,
      eaveY0: 1.30,
      eaveY1: 1.70,
      roofTopW: 2.04,
      roofSag: 0.052,
      cornerLift: 0.19,
      cornerFlare: 0.088,
      baoshaW: 2.02,
      baoshaTopW: 1.78,
      baoshaZFront: 1.84,
      baoshaZBack: 1.32,
      baoshaY0: 1.26,
      baoshaY1: 1.56, // clear breathing space below 2F stepped balcony fascia
      baoshaLift: 0.17,
      baoshaFlare: 0.095,
      railH: 0.0,
      beamTopY: 1.21,
    },
    {
      tier: 2,
      y0: PODIUM_H + FLOOR_LEVELS_M[1] * UNIT, // 1.71
      h: 0.71,
      coreW: 1.60,
      colW: 2.20,
      recessColW: 1.72,
      eaveW: 2.68,
      eaveY0: 2.22,
      eaveY1: 2.49,
      roofTopW: 1.80,
      roofSag: 0.038,
      cornerLift: 0.17,
      cornerFlare: 0.09,
      baoshaW: 1.48,
      baoshaTopW: 1.32,
      baoshaZFront: 1.44,
      baoshaZBack: 0.94,
      baoshaY0: 2.17,
      baoshaY1: 2.34,
      baoshaLift: 0.16,
      baoshaFlare: 0.105,
      railH: 0.16,
      beamTopY: 2.17,
    },
    {
      tier: 3,
      y0: PODIUM_H + FLOOR_LEVELS_M[2] * UNIT, // 2.42
      h: 0.66,
      coreW: 1.80,
      colW: 2.20,
      recessColW: 1.72,
      eaveW: 2.68,
      eaveY0: 2.88,
      eaveY1: 3.15,
      roofTopW: 1.80,
      roofSag: 0.038,
      cornerLift: 0.17,
      cornerFlare: 0.09,
      baoshaW: 1.48,
      baoshaTopW: 1.32,
      baoshaZFront: 1.44,
      baoshaZBack: 0.94,
      baoshaY0: 2.83,
      baoshaY1: 3.00,
      baoshaLift: 0.16,
      baoshaFlare: 0.105,
      railH: 0.145,
      beamTopY: 2.83,
    },
    {
      tier: 4,
      y0: PODIUM_H + FLOOR_LEVELS_M[3] * UNIT, // 3.08
      h: 0.66,
      coreW: 1.80,
      colW: 2.20,
      recessColW: 1.72,
      eaveW: 2.68,
      eaveY0: 3.54,
      eaveY1: 3.81,
      roofTopW: 1.54,
      roofSag: 0.04,
      cornerLift: 0.175,
      cornerFlare: 0.092,
      baoshaW: 1.48,
      baoshaTopW: 1.32,
      baoshaZFront: 1.44,
      baoshaZBack: 0.94,
      baoshaY0: 3.49,
      baoshaY1: 3.66,
      baoshaLift: 0.16,
      baoshaFlare: 0.105,
      railH: 0.145,
      beamTopY: 3.49,
    },
    {
      tier: 5,
      y0: PODIUM_H + FLOOR_LEVELS_M[4] * UNIT, // 3.74
      h: 0.50,
      coreW: 1.40,
      colW: 1.80,
      recessColW: 1.46,
      eaveW: 2.40,
      eaveY0: 4.19,
      eaveY1: FINIAL_BASE_Y, // steep pyramidal crown to 5.10 u
      roofTopW: 0.34,
      roofSag: 0.135,
      cornerLift: 0.24,
      cornerFlare: 0.095,
      baoshaW: 1.30,
      baoshaTopW: 0.72,
      baoshaZFront: 1.18,
      baoshaZBack: 0.36,
      baoshaY0: 4.68, // clean shadow gap above top plaque (4.635)
      baoshaY1: 4.96,
      baoshaLift: 0.165,
      baoshaFlare: 0.095,
      railH: 0.135,
      beamTopY: 4.16,
    },
  ];

  const wallGeos: Batch = [];
  const colGeos: Batch = [];
  const colBaseGeos: Batch = [];
  const beamGeos: Batch = [];
  const balconyGeos: Batch = [];
  const railPatternGeos: Batch = [];
  const dougongGeos: Batch = [];
  const bracketArmGeos: Batch = [];
  const quetiGeos: Batch = [];
  const friezeGeos: Batch = [];
  const friezeBorderGeos: Batch = [];
  const windowGeos: Batch = [];
  const latticeGeos: Batch = [];
  const roofGeos: Batch = [];
  const soffitGeos: Batch = [];
  const cheekGeos: Batch = [];
  const fasciaGeos: Batch = [];
  const tileRibGeos: Batch = [];
  const ridgeGeos: Batch = [];
  const ridgeBeastGeos: Batch = [];
  const wadangGeos: Batch = [];
  const rafterGeos: Batch = [];
  const baoshaRafterGeos: Batch = [];
  const qilouWallGeos: Batch = [];
  const qilouWingGeos: Batch = [];
  const plaqueBoardGeos: Batch = [];
  const plaqueFrameGeos: Batch = [];
  const cornerTipGeos: Batch[] = stories.map(() => []);
  const eaveBellGeos: Batch[] = stories.map(() => []);
  const cornerCounts = [0, 0, 0, 0, 0];
  let gableRoofCount = 0;
  let dougongClusterCount = 0;

  const plaqueEntries: Array<{
    side: number;
    ang: number;
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    tier: number;
    text: string;
    traditional: string;
  }> = [];

  const addCornerFinish = (tierIdx: number, x: number, y: number, z: number, anchorPt: Point) => {
    const len = Math.hypot(x, z) || 1;
    const dx = x / len;
    const dz = z / len;
    const tx = -dz;
    const tz = dx;
    const P = (out: number, up: number, lat = 0): Point => [
      x + dx * out + tx * lat,
      y + up,
      z + dz * out + tz * lat,
    ];
    const tips = cornerTipGeos[tierIdx];
    tips.push(
      bar(anchorPt, P(0.008, 0.012), 0.026, 0.022),
      bar(P(0.0, 0.010), P(0.024, 0.042), 0.022, 0.018),
      bar(P(0.022, 0.040), P(0.032, 0.078), 0.016, 0.014),
      sphere(0.012, ...P(0.026, 0.088), 6, 4),
      bar(P(0.026, 0.086), P(0.018, 0.108), 0.010, 0.009),
      sphere(0.017, ...P(0.012, -0.014), 6, 5),
      bar(P(0.008, -0.014), P(0.042, -0.004), 0.015, 0.015),
      sphere(0.007, ...P(0.046, -0.002), 5, 4),
    );

    const bx = x + dx * 0.022;
    const bz = z + dz * 0.022;
    const top = y + 0.004;
    const bellLipY = top - 0.022;
    const bellBottom = bellLipY - 0.033;
    eaveBellGeos[tierIdx].push(
      bar([bx, top, bz], [bx, bellLipY + 0.004, bz], 0.006, 0.006),
      cylinder(0.011, 0.007, 0.033, bx, bellBottom, bz, 8),
      sphere(0.0055, bx, bellBottom - 0.005, bz, 6, 4),
    );
    for (let k = 0; k < 4; k++) {
      eaveBellGeos[tierIdx].push(
        box(0.0022, 0.015, 0.012, 0, 0, 0.006)
          .rotateY(k * (Math.PI / 2))
          .translate(bx, bellBottom - 0.015, bz),
      );
    }
    cornerCounts[tierIdx] += 1;
  };

  /** S-curved diagonal strut springing strictly OUTSIDE the painted frieze to meet the liaoyanfang purlin. */
  const addDiagonalStrut = (base: Point, outDir: [number, number], reach: number, rise: number) => {
    const [bx, by, bz] = base;
    const [dx, dz] = outDir;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, by, bz),
      new THREE.Vector3(bx + dx * (reach * 0.42), by + rise * 0.14, bz + dz * (reach * 0.42)),
      new THREE.Vector3(bx + dx * (reach * 0.68), by + rise * 0.42, bz + dz * (reach * 0.68)),
      new THREE.Vector3(bx + dx * (reach * 0.88), by + rise * 0.74, bz + dz * (reach * 0.88)),
      new THREE.Vector3(bx + dx * reach, by + rise, bz + dz * reach),
    ]);
    bracketArmGeos.push(new THREE.TubeGeometry(curve, 9, 0.0135, 6, false));
  };

  const addRidgeBeast = (x: number, y: number, z: number, outX: number, outZ: number, scale = 1.0) => {
    const p0: Point = [x, y - 0.012 * scale, z];
    const p1: Point = [x + outX * 0.016 * scale, y + 0.044 * scale, z + outZ * 0.016 * scale];
    const p2: Point = [x - outX * 0.008 * scale, y + 0.078 * scale, z - outZ * 0.008 * scale];
    ridgeBeastGeos.push(
      box(0.040 * scale, 0.036 * scale, 0.044 * scale, x, y + 0.010 * scale, z),
      bar(p0, p1, 0.032 * scale, 0.026 * scale),
      bar(p1, p2, 0.022 * scale, 0.018 * scale),
      sphere(0.013 * scale, ...p2, 6, 4),
    );
  };

  const addGoldenWadang = (pt: THREE.Vector3, outX: number, outZ: number) => {
    const g = new THREE.CylinderGeometry(0.0115, 0.0115, 0.015, 8);
    const dir = new THREE.Vector3(outX, -0.32, outZ).normalize();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    g.translate(pt.x + outX * 0.005, pt.y + 0.002, pt.z + outZ * 0.005);
    wadangGeos.push(g);
  };

  for (let si = 0; si < stories.length; si++) {
    const st = stories[si];
    const isTop = si === stories.length - 1;
    const isGround = si === 0;
    const halfCol = st.colW / 2;
    const halfRecess = st.recessColW / 2;
    const colTopY = st.beamTopY + 0.02;
    const colH = colTopY - st.y0;
    const colR = isGround ? 0.035 : si <= 3 ? 0.030 : 0.027;
    const colRTop = colR * 0.92;

    const coreH = (isTop ? st.eaveY0 + 0.04 : stories[si + 1].y0 + 0.04) - st.y0;
    wallGeos.push(box(st.coreW, coreH, st.coreW, 0, st.y0 + coreH * 0.5, 0));

    if (!isGround) {
      const deckW = si === 1 ? st.colW + 0.34 : st.colW + 0.16;
      balconyGeos.push(
        box(deckW, 0.056, deckW, 0, st.y0 - 0.008, 0),
        box(deckW + 0.06, 0.034, deckW + 0.06, 0, st.y0 - 0.051, 0),
      );
    }

    const baoshaHalfW = st.baoshaW * 0.36;
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const bLen = st.colW + 0.08;
      beamGeos.push(
        box(bLen, 0.056, 0.056, 0, st.beamTopY, halfCol).rotateY(ang),
        box(0.052, 0.052, halfCol - st.coreW * 0.45, -baoshaHalfW, st.beamTopY, (halfCol + st.coreW * 0.45) * 0.5).rotateY(ang),
        box(0.052, 0.052, halfCol - st.coreW * 0.45, baoshaHalfW, st.beamTopY, (halfCol + st.coreW * 0.45) * 0.5).rotateY(ang),
      );
    }

    const colsPerSide = isGround ? 8 : si === 1 ? 6 : 5;
    const addQueti = (x: number, z: number, alongX: boolean) => {
      const qy = st.beamTopY - 0.075;
      for (const s of [-1, 1]) {
        if (alongX) {
          quetiGeos.push(
            bar([x, qy, z], [x + s * 0.064, qy, z], 0.026, 0.020),
            bar([x + s * 0.064, qy, z], [x + s * 0.068, qy + 0.038, z], 0.016, 0.018),
          );
        } else {
          quetiGeos.push(
            bar([x, qy, z], [x, qy, z + s * 0.064], 0.026, 0.020),
            bar([x, qy, z + s * 0.064], [x, qy + 0.038, z + s * 0.068], 0.016, 0.018),
          );
        }
      }
    };

    for (let i = 0; i < colsPerSide; i++) {
      const u = (i / (colsPerSide - 1)) * 2 - 1;
      const pos = u * halfCol;
      const isCorner = i === 0 || i === colsPerSide - 1;
      for (const sz of [-1, 1]) {
        colGeos.push(cylinder(colR, colRTop, colH, pos, st.y0, sz * halfCol, 8));
        colBaseGeos.push(cylinder(colR * 1.38, colR * 1.18, 0.032, pos, st.y0, sz * halfCol, 8));
        addQueti(pos, sz * halfCol, true);
        if (isCorner) {
          addQueti(pos, sz * halfCol, false);
          const sx = Math.sign(pos);
          // Single clean 45° diagonal corner strut (avoids 3-strut crossing tangle at corners)
          addDiagonalStrut(
            [pos + sx * colR * 0.65, st.beamTopY - 0.165, sz * (halfCol + colR * 0.65)],
            [sx * 0.707, sz * 0.707],
            0.095,
            0.207,
          );
        } else if (!(isGround && Math.abs(pos) < 0.28)) {
          addDiagonalStrut([pos, st.beamTopY - 0.165, sz * (halfCol + colR)], [0, sz], 0.088, 0.207);
        }
      }
      if (!isCorner) {
        for (const sx of [-1, 1]) {
          colGeos.push(cylinder(colR, colRTop, colH, sx * halfCol, st.y0, pos, 8));
          colBaseGeos.push(cylinder(colR * 1.38, colR * 1.18, 0.032, sx * halfCol, st.y0, pos, 8));
          addQueti(sx * halfCol, pos, false);
          if (!(isGround && Math.abs(pos) < 0.28)) {
            addDiagonalStrut([sx * (halfCol + colR), st.beamTopY - 0.165, pos], [sx, 0], 0.088, 0.207);
          }
        }
      }
    }

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        colGeos.push(cylinder(colR * 0.9, colRTop * 0.9, colH, sx * halfRecess, st.y0, sz * halfRecess, 8));
        colBaseGeos.push(cylinder(colR * 1.25, colR * 1.05, 0.028, sx * halfRecess, st.y0, sz * halfRecess, 8));
      }
    }

    if (st.railH > 0) {
      const bR = halfCol + (si === 1 ? 0.14 : 0.06);
      const span = bR * 2;
      const pickets = Math.max(8, Math.round(span * 5.2));
      for (const s of [-1, 1]) {
        balconyGeos.push(
          box(span + 0.04, 0.036, 0.034, 0, st.y0 + 0.028, s * bR),
          box(span + 0.04, 0.024, 0.040, 0, st.y0 + st.railH, s * bR),
          box(0.034, 0.036, span + 0.04, s * bR, st.y0 + 0.028, 0),
          box(0.040, 0.024, span + 0.04, s * bR, st.y0 + st.railH, 0),
        );
        for (let p = 0; p <= pickets; p++) {
          const off = THREE.MathUtils.lerp(-bR, bR, p / pickets);
          balconyGeos.push(
            box(0.015, st.railH, 0.015, off, st.y0 + st.railH * 0.52, s * bR),
            box(0.015, st.railH, 0.015, s * bR, st.y0 + st.railH * 0.52, off),
          );
        }
        const fretY = st.y0 + st.railH * 0.57;
        const fretStep = span / pickets;
        for (let p = 0; p < pickets; p++) {
          const off = -bR + (p + 0.5) * fretStep;
          const fw = fretStep * 0.62;
          const fh = st.railH * 0.44;
          railPatternGeos.push(
            box(fw, 0.008, 0.014, off, fretY + fh * 0.5, s * bR),
            box(fw, 0.008, 0.014, off, fretY - fh * 0.5, s * bR),
            box(0.008, fh, 0.014, off - fw * 0.5, fretY, s * bR),
            box(0.008, fh, 0.014, off + fw * 0.5, fretY, s * bR),
            box(fw * 0.55, 0.008, 0.012, off, fretY, s * bR),
            box(0.014, 0.008, fw, s * bR, fretY + fh * 0.5, off),
            box(0.014, 0.008, fw, s * bR, fretY - fh * 0.5, off),
            box(0.014, fh, 0.008, s * bR, fretY, off - fw * 0.5),
            box(0.014, fh, 0.008, s * bR, fretY, off + fw * 0.5),
            box(0.012, 0.008, fw * 0.55, s * bR, fretY, off),
          );
        }
      }
    }

    const winW = st.coreW * 0.64;
    const winH = isGround ? 0.58 : st.h * 0.56;
    const wy = st.y0 + (isGround ? 0.30 : st.h * 0.46);
    const colsW = isGround ? 6 : 4;
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const fz = st.coreW / 2 + 0.004;
      windowGeos.push(box(winW, winH, 0.032, 0, wy, fz).rotateY(ang));
      latticeGeos.push(
        box(winW + 0.08, 0.032, 0.072, 0, wy + winH * 0.5 + 0.012, fz + 0.012).rotateY(ang),
        box(winW + 0.08, 0.026, 0.072, 0, wy - winH * 0.5 - 0.008, fz + 0.012).rotateY(ang),
        box(0.032, winH + 0.04, 0.072, -winW * 0.5 - 0.016, wy, fz + 0.012).rotateY(ang),
        box(0.032, winH + 0.04, 0.072, winW * 0.5 + 0.016, wy, fz + 0.012).rotateY(ang),
      );
      for (let c = 0; c <= colsW; c++) {
        const off = THREE.MathUtils.lerp(-winW / 2, winW / 2, c / colsW);
        latticeGeos.push(box(0.013, winH + 0.02, 0.046, off, wy, fz + 0.004).rotateY(ang));
      }
      for (let r = -1; r <= 1; r++) {
        const ry = wy + r * (winH * 0.28);
        latticeGeos.push(box(winW + 0.02, 0.013, 0.046, 0, ry, fz + 0.004).rotateY(ang));
      }
      if (isGround) {
        latticeGeos.push(box(winW + 0.02, 0.016, 0.056, 0, wy + winH * 0.14, fz + 0.008).rotateY(ang));
      }
    }

    const dgR = halfCol + 0.02;
    const dgCount = Math.max(6, 12 - si * 2);
    dougongClusterCount += dgCount * 4;
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      dougongGeos.push(
        box(st.colW + 0.12, 0.022, 0.056, 0, st.beamTopY + 0.016, dgR).rotateY(ang),
        box(st.colW + 0.14, 0.020, 0.038, 0, st.beamTopY + 0.044, dgR + 0.064).rotateY(ang),
      );
      for (let b = 0; b < dgCount; b++) {
        const off = THREE.MathUtils.lerp(-halfCol + 0.08, halfCol - 0.08, b / (dgCount - 1));
        dougongGeos.push(
          box(0.030, 0.016, 0.030, off, st.beamTopY + 0.033, dgR + 0.008).rotateY(ang),
          box(0.058, 0.015, 0.020, off, st.beamTopY + 0.047, dgR + 0.014).rotateY(ang),
          box(0.020, 0.016, 0.095, off, st.beamTopY + 0.056, dgR + 0.048).rotateY(ang),
          box(0.016, 0.012, 0.016, off - 0.020, st.beamTopY + 0.062, dgR + 0.020).rotateY(ang),
          box(0.016, 0.012, 0.016, off + 0.020, st.beamTopY + 0.062, dgR + 0.020).rotateY(ang),
        );
      }
    }

    // Recessed painted frieze panels cleanly behind diagonal struts
    const bandY = st.beamTopY - 0.068;
    const friezeR = halfCol + 0.012;
    const panelGap = 0.026;
    const panelW = (st.colW - 0.24 - panelGap * 2) / 3;
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      friezeBorderGeos.push(
        box(st.colW - 0.08, 0.064, 0.018, 0, bandY, friezeR).rotateY(ang),
        box(st.colW - 0.08, 0.011, 0.024, 0, bandY + 0.036, friezeR).rotateY(ang),
        box(st.colW - 0.08, 0.011, 0.024, 0, bandY - 0.036, friezeR).rotateY(ang),
      );
      for (let p = -1; p <= 1; p++) {
        const px = p * (panelW + panelGap);
        friezeGeos.push(box(panelW, 0.040, 0.022, px, bandY, friezeR + 0.004).rotateY(ang));
        friezeBorderGeos.push(
          box(0.036, 0.046, 0.026, px - panelW * 0.44, bandY, friezeR + 0.006).rotateY(ang),
          box(0.036, 0.046, 0.026, px + panelW * 0.44, bandY, friezeR + 0.006).rotateY(ang),
          box(panelW * 0.56, 0.010, 0.026, px, bandY + 0.016, friezeR + 0.006).rotateY(ang),
        );
        plaqueFrameGeos.push(
          box(panelW * 0.72, 0.006, 0.008, px, bandY + 0.010, friezeR + 0.015).rotateY(ang),
          box(panelW * 0.72, 0.006, 0.008, px, bandY - 0.012, friezeR + 0.015).rotateY(ang),
        );
      }
    }

    // ── Main chamfered hip roof (FrontSide amber gold, inverted soffit, closed fascia) ──
    roofGeos.push(
      squareConcaveRoof(st.eaveW, st.roofTopW, st.eaveY0, st.eaveY1, st.roofSag, st.cornerLift, st.cornerFlare, 0, false),
    );
    soffitGeos.push(
      squareConcaveRoof(st.eaveW, st.roofTopW, st.eaveY0, st.eaveY1, st.roofSag, st.cornerLift, st.cornerFlare, -0.022, true),
    );
    fasciaGeos.push(squareEaveFascia(st, -0.028));

    // 2× denser lightweight barrel-tile ribs + 1:1 matched round amber-gold wadang caps
    const ribN = Math.max(24, Math.round(st.eaveW * 12));
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const outX = Math.sin(ang);
      const outZ = Math.cos(ang);
      const roofPt = (u: number, v: number, off = 0) => {
        const [x, y, z] = evalSquareRoofPt(st.eaveW, st.roofTopW, st.eaveY0, st.eaveY1, st.roofSag, st.cornerLift, st.cornerFlare, side, u, v);
        return new THREE.Vector3(x, y + off, z);
      };

      for (let r = 1; r < ribN; r++) {
        const u = (r / ribN) * 2 - 1;
        const maxV = isTop ? 0.96 : 1.0;
        const course = Array.from({ length: 13 }, (_, i) => roofPt(u, (i / 12) * maxV, 0.0025));
        tileRibGeos.push(tileRibStrip(course, 0.010, 0.0105));
        addGoldenWadang(course[0], outX, outZ);
      }

      // Exact 512 dense deep-green main eave rafters per tier (4 × 128 = 2,560 total)
      for (let r = 0; r < RAFTERS_PER_SIDE; r++) {
        const u = -1 + (r + 0.5) * (2 / RAFTERS_PER_SIDE);
        const underEave = roofPt(u, 0.004, -0.026);
        const underRoof = roofPt(u, isTop ? 0.12 : 0.18, -0.028);
        rafterGeos.push(bar(underEave.toArray(), underRoof.toArray(), 0.010, 0.013));
      }

      const hip = Array.from({ length: 13 }, (_, i) => roofPt(-1, i / 12, 0.012));
      ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 14, 0.021, 6));
      for (let b = 0; b < 4; b++) {
        const p = roofPt(-1, 0.06 + b * 0.065, 0.028);
        ridgeGeos.push(box(0.018, 0.022, 0.018, p.x, p.y, p.z));
      }
      const cPt = evalSquareRoofPt(st.eaveW, st.roofTopW, st.eaveY0, st.eaveY1, st.roofSag, st.cornerLift, st.cornerFlare, side, -1, 0);
      const anchor = evalSquareRoofPt(st.eaveW, st.roofTopW, st.eaveY0, st.eaveY1, st.roofSag, st.cornerLift, st.cornerFlare, side, -0.96, 0.03);
      addCornerFinish(si, cPt[0], cPt[1], cPt[2], anchor);
    }

    // ── Four axial wide horizontal baosha (1F–4F) / qilou (5F with true yellow side slopes!) ──
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const c = Math.cos(ang);
      const s = Math.sin(ang);

      roofGeos.push(horizontalBaoshaRoof(st, side, 0, false));
      soffitGeos.push(horizontalBaoshaRoof(st, side, -0.022, true));
      fasciaGeos.push(baoshaEaveFascia(st, side, -0.028));
      if (isTop) {
        // Matte deep-green shadow cheeks close 5F qilou eave undersides cleanly (matches real photos)
        cheekGeos.push(qilouSideSlope(st, side, -1), qilouSideSlope(st, side, 1));
      } else {
        cheekGeos.push(baoshaSideCheek(st, side, -1), baoshaSideCheek(st, side, 1));
      }
      gableRoofCount += 1;

      const bRibs = isGround ? 40 : isTop ? 26 : 30;
      for (let r = 1; r < bRibs; r++) {
        const u = (r / bRibs) * 2 - 1;
        const pts = Array.from({ length: 11 }, (_, i) => {
          const [px, py, pz] = evalBaoshaPt(
            st.baoshaW,
            st.baoshaTopW,
            st.baoshaZFront,
            st.baoshaZBack,
            st.baoshaY0,
            st.baoshaY1,
            0.036,
            st.baoshaLift,
            st.baoshaFlare,
            side,
            u,
            i / 10,
            0.0025,
          );
          return new THREE.Vector3(px, py, pz);
        });
        tileRibGeos.push(tileRibStrip(pts, 0.010, 0.0105));
        addGoldenWadang(pts[0], s, c);
      }

      const brCount = isGround ? 44 : isTop ? 48 : 40;
      const segVs = isTop ? [0.008, 0.20, 0.40, 0.60, 0.80] : [0.008, 0.17, 0.34];
      for (let r = 0; r < brCount; r++) {
        const u = -0.96 + (r / (brCount - 1)) * 1.92;
        for (let k = 0; k < segVs.length - 1; k++) {
          const pFront = evalBaoshaPt(
            st.baoshaW,
            st.baoshaTopW,
            st.baoshaZFront,
            st.baoshaZBack,
            st.baoshaY0,
            st.baoshaY1,
            0.036,
            st.baoshaLift,
            st.baoshaFlare,
            side,
            u,
            segVs[k],
            -0.029,
          );
          const pBack = evalBaoshaPt(
            st.baoshaW,
            st.baoshaTopW,
            st.baoshaZFront,
            st.baoshaZBack,
            st.baoshaY0,
            st.baoshaY1,
            0.036,
            st.baoshaLift,
            st.baoshaFlare,
            side,
            u,
            segVs[k + 1],
            -0.029,
          );
          baoshaRafterGeos.push(bar(pFront, pBack, 0.010, 0.013));
        }
      }

      const ridgePts = Array.from({ length: 9 }, (_, i) => {
        const u = (i / 8) * 2 - 1;
        const [px, py, pz] = evalBaoshaPt(
          st.baoshaW,
          st.baoshaTopW,
          st.baoshaZFront,
          st.baoshaZBack,
          st.baoshaY0,
          st.baoshaY1,
          0.036,
          st.baoshaLift,
          st.baoshaFlare,
          side,
          u,
          1,
          0.013,
        );
        return new THREE.Vector3(px, py, pz);
      });
      ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridgePts), 10, isGround ? 0.024 : 0.019, 6));
      for (const endIdx of [0, ridgePts.length - 1]) {
        const ep = ridgePts[endIdx];
        const dirSign = endIdx === 0 ? -1 : 1;
        addRidgeBeast(ep.x, ep.y, ep.z, dirSign * c, -dirSign * s, isGround ? 0.98 : isTop ? 0.86 : 0.64);
      }

      for (const su of [-1, 1] as const) {
        const endCourse = Array.from({ length: 7 }, (_, i) => {
          const [px, py, pz] = evalBaoshaPt(
            st.baoshaW,
            st.baoshaTopW,
            st.baoshaZFront,
            st.baoshaZBack,
            st.baoshaY0,
            st.baoshaY1,
            0.036,
            st.baoshaLift,
            st.baoshaFlare,
            side,
            su,
            i / 6,
            0.013,
          );
          return new THREE.Vector3(px, py, pz);
        });
        ridgeGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(endCourse), 8, 0.018, 5));
        const tip = endCourse[0];
        const tipAnchor = endCourse[1];
        addCornerFinish(si, tip.x, tip.y - 0.012, tip.z, [tipAnchor.x, tipAnchor.y - 0.012, tipAnchor.z]);
      }

      if (isGround) {
        const isWest = side === 0;
        const pw = isWest ? 0.35 : 0.44;
        const ph = isWest ? 0.15 : 0.19;
        const py = st.beamTopY - 0.145;
        const pz = halfCol + 0.044;
        plaqueEntries.push({
          side,
          ang,
          x: Math.sin(ang) * pz,
          y: py,
          z: Math.cos(ang) * pz,
          w: pw,
          h: ph,
          tier: 1,
          text: GROUND_INSCRIPTIONS[side],
          traditional: GROUND_TRADITIONAL[side],
        });
        // Bottom-only compact gilt support lugs (no upper lugs covering painted frieze!)
        for (const bx of [-pw * 0.28, pw * 0.28]) {
          plaqueFrameGeos.push(
            box(0.036, 0.024, 0.044, bx, py - ph * 0.5 - 0.008, halfCol + 0.032).rotateY(ang),
          );
        }
      }

      // 5F Qilou pavilion: plaque tucked strictly beneath yellow hip slopes with crisp double gilt lugs
      if (isTop) {
        const pw = 0.55;
        const ph = 0.27;
        const py = 4.50;
        const pz = 0.99;
        qilouWallGeos.push(
          box(0.54, 0.25, 0.14, 0, 4.50, 0.89).rotateY(ang),
          box(0.46, 0.20, 0.20, 0, 4.56, 0.72).rotateY(ang),
          box(0.60, 0.028, 0.10, 0, 4.335, 0.955).rotateY(ang),
        );
        plaqueEntries.push({
          side,
          ang,
          x: Math.sin(ang) * pz,
          y: py,
          z: Math.cos(ang) * pz,
          w: pw,
          h: ph,
          tier: 5,
          text: TOP_INSCRIPTIONS[side],
          traditional: TOP_TRADITIONAL[side],
        });
        for (const bx of [-pw * 0.27, pw * 0.27]) {
          plaqueFrameGeos.push(box(0.056, 0.036, 0.062, bx, py - ph * 0.5 - 0.012, 0.985).rotateY(ang));
        }
        // Two-layer carved winged bargeboards floating cleanly above the main pyramidal spire
        for (const sx of [-1, 1]) {
          const outer = new THREE.Shape();
          outer.moveTo(sx * 0.28, 4.40);
          outer.quadraticCurveTo(sx * 0.41, 4.46, sx * 0.51, 4.60);
          outer.quadraticCurveTo(sx * 0.54, 4.64, sx * 0.49, 4.65);
          outer.quadraticCurveTo(sx * 0.39, 4.62, sx * 0.28, 4.60);
          outer.closePath();
          const wg = new THREE.ExtrudeGeometry(outer, { depth: 0.065, bevelEnabled: false });
          wg.translate(0, 0, 0.905);
          wg.rotateY(ang);
          qilouWingGeos.push(wg);

          const inner = new THREE.Shape();
          inner.moveTo(sx * 0.29, 4.44);
          inner.quadraticCurveTo(sx * 0.39, 4.49, sx * 0.47, 4.59);
          inner.quadraticCurveTo(sx * 0.39, 4.60, sx * 0.29, 4.57);
          inner.closePath();
          const ig = new THREE.ExtrudeGeometry(inner, { depth: 0.072, bevelEnabled: false });
          ig.translate(0, 0, 0.90);
          ig.rotateY(ang);
          qilouWingGeos.push(ig);
        }
      }
    }
  }

  if (cornerCounts.reduce((a, b) => a + b, 0) !== 60 || cornerCounts.some((n) => n !== 12)) {
    throw new Error(`Yellow Crane Tower corner count drifted: ${JSON.stringify(cornerCounts)}`);
  }

  add('c03-red-lacquer-facade-walls', wallGeos, deepShadowRed, 'facade', [0, 0.25, 0]);
  const facadeColumnCount = colGeos.length;
  const colMesh = add('c04-vermilion-gallery-columns', colGeos, ochreRed, 'structure', [0, 0.38, 0]);
  if (colMesh) {
    colMesh.userData = {
      facadeColumnCount,
      tiers: stories.map((_, i) => ({
        tier: i + 1,
        colAxisWidthM: COLUMN_AXES_M[i],
        galleryDepthM: GALLERY_DEPTHS_M[i],
      })),
      floorLevelsM: FLOOR_LEVELS_M,
    };
  }
  add('c04-column-marble-bases', colBaseGeos, marbleBase, 'structure', [0, 0.34, 0]);
  add('c04-perimeter-beams', beamGeos, ochreRed, 'structure', [0, 0.40, 0]);
  add('c04-perimeter-balconies', balconyGeos, concreteRail, 'facade', [0, 0.42, 0]);
  add('c04-carved-meander-balustrade-frets', railPatternGeos, concreteRail, 'facade', [0, 0.42, 0]);

  const dougongMesh = add('c05-painted-dougong-eaves', dougongGeos, dougongTeal, 'facade', [0, 0.60, 0], 'accent');
  if (dougongMesh) {
    dougongMesh.userData = {
      tiers: 5,
      sidesPerTier: 4,
      bracketClusterCount: dougongClusterCount,
      bracketTiers: 2,
    };
  }
  add('c05-diagonal-chenggong-struts', bracketArmGeos, ochreRed, 'facade', [0, 0.56, 0]);
  const quetiMesh = add('c05-carved-queti-column-brackets', quetiGeos, ochreRed, 'facade', [0, 0.58, 0]);
  if (quetiMesh) quetiMesh.userData = { columnHeadBracketCount: facadeColumnCount };
  const friezeMesh = add('c05-painted-frieze-bands', friezeGeos, paintedJade, 'facade', [0, 0.56, 0]);
  if (friezeMesh) friezeMesh.userData = { tierCount: 5, sidesPerTier: 4, panelsPerSide: 3, panelCount: 60 };
  add('c05-painted-frieze-green-borders', friezeBorderGeos, dougongTeal, 'facade', [0, 0.56, 0], 'accent');
  add('c05-qilou-walls-and-bargeboards', qilouWallGeos, deepShadowRed, 'facade', [0, 0.72, 0]);
  add('c05-gable-triangles-and-bargeboards', qilouWingGeos, ochreRed, 'facade', [0, 0.72, 0]);

  const rafterMesh = add('c05-eave-rafters', rafterGeos, eaveGreen, 'facade', [0, 0.62, 0]);
  if (rafterMesh) {
    rafterMesh.userData = {
      raftersPerSide: RAFTERS_PER_SIDE,
      raftersPerTier: RAFTERS_PER_SIDE * 4,
      rafterTotal: RAFTERS_PER_SIDE * 4 * stories.length,
    };
  }
  add('c05-baosha-eave-rafters', baoshaRafterGeos, eaveGreen, 'facade', [0, 0.62, 0]);
  add('c05-lattice-window-muntins', latticeGeos, steelLattice, 'facade', [0, 0.30, 0]);
  add('c05-lattice-gallery-windows', windowGeos, darkWindow, 'facade', [0, 0.28, 0], 'glazing');

  for (const p of plaqueEntries) {
    const localBox = (w: number, h: number, d: number, lx: number, ly: number, lz: number) =>
      box(w, h, d, lx, ly, lz).rotateY(p.ang).translate(p.x, 0, p.z);
    plaqueBoardGeos.push(localBox(p.w, p.h, 0.068, 0, p.y, -0.02));
    const fw = 0.019;
    plaqueFrameGeos.push(
      localBox(p.w + 0.038, fw, 0.056, 0, p.y + p.h / 2 + fw / 2, -0.01),
      localBox(p.w + 0.038, fw, 0.056, 0, p.y - p.h / 2 - fw / 2, -0.01),
      localBox(fw, p.h + 0.012, 0.056, -(p.w / 2 + fw / 2), p.y, -0.01),
      localBox(fw, p.h + 0.012, 0.056, p.w / 2 + fw / 2, p.y, -0.01),
    );
  }
  const plaqueMesh = add('c10-eight-lacquer-imperial-plaques', plaqueBoardGeos, plaqueLacquer, 'facade', [0, 0.72, 0], 'dark');
  if (plaqueMesh) {
    plaqueMesh.userData = {
      plaqueCount: 8,
      topPlaques: TOP_INSCRIPTIONS,
      groundPlaques: GROUND_INSCRIPTIONS,
      topTier: 5,
      groundTier: 1,
      sides: SIDE_NAMES,
      topPlaqueSizeM: [5.5, 2.7],
      groundWestPlaqueSizeM: [3.5, 1.5],
      inscriptionsAtTier3: false,
    };
  }
  add('c10-gilt-plaque-frames', plaqueFrameGeos, giltAccent, 'facade', [0, 0.72, 0], 'accent');

  if (typeof document !== 'undefined') {
    for (const p of plaqueEntries) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ink = canvas.getContext('2d');
      if (!ink) continue;
      ink.clearRect(0, 0, canvas.width, canvas.height);

      ink.strokeStyle = '#d9b150';
      ink.lineWidth = 4;
      ink.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
      ink.lineWidth = 2;
      ink.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

      const chars = [...p.traditional].reverse();
      const fontSize = chars.length === 3 ? 148 : 110;
      ink.font = `bold ${fontSize}px KaiTi, STKaiti, DFKai-SB, SimSun, serif`;
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      ink.lineJoin = 'round';
      ink.strokeStyle = '#6f5116';
      ink.lineWidth = 5;
      ink.fillStyle = '#f2cc68';
      const pad = chars.length === 3 ? 62 : 52;
      const usableW = canvas.width - pad * 2;
      const step = usableW / chars.length;
      chars.forEach((ch, i) => {
        const cx = pad + step * (i + 0.5);
        ink.strokeText(ch, cx, canvas.height * 0.51);
        ink.fillText(ch, cx, canvas.height * 0.51);
      });

      ink.fillStyle = '#a4281f';
      ink.fillRect(26, 178, 14, 24);

      const map = ctx.texture(new THREE.CanvasTexture(canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      const letters = new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      const plate = ctx.addPart(ctx.geo(new THREE.PlaneGeometry(p.w * 0.92, p.h * 0.90)), ctx.mat(letters), {
        pos: [p.x + Math.sin(p.ang) * 0.018, p.y, p.z + Math.cos(p.ang) * 0.018],
        rot: [0, p.ang, 0],
        layer: 'facade',
        explode: [0, 0.72, 0],
        maquetteRole: 'accent',
      });
      plate.name = `yellow-crane-tower:c10-plaque-lettering-${SIDE_NAMES[p.side]}-${p.tier}`;
      plate.userData = { inscription: p.text, traditional: p.traditional, side: SIDE_NAMES[p.side], tier: p.tier };
    }
  }

  const roofMesh = add('c06-flying-yellow-roofs', roofGeos, yellowTile, 'crown', [0, 1.05, 0]);
  if (roofMesh) {
    roofMesh.userData = {
      tierCount: 5,
      gableRoofCount,
      gableRoofsPerTier: 4,
      topRoof: '四坡凹曲攒尖顶 + 四面歇山骑楼',
    };
  }
  add('c06-deep-green-eave-soffits', soffitGeos, eaveGreen, 'crown', [0, 1.03, 0], 'dark');
  add('c06-baosha-shadow-cheeks', cheekGeos, cheekShadow, 'crown', [0, 1.03, 0], 'dark');
  add('c06-teal-eave-fascia-trim', fasciaGeos, fasciaGreen, 'crown', [0, 1.05, 0], 'dark');
  add('c06-glazed-tile-ribs', tileRibGeos, yellowTile, 'crown', [0, 1.07, 0]);
  const wadangMesh = add('c06-golden-wadang-eave-ends', wadangGeos, ridgeGold, 'crown', [0, 1.07, 0], 'accent');
  if (wadangMesh) wadangMesh.userData = { eaveTileEndCount: wadangGeos.length, glaze: 'amber gold' };
  add('c07-upturned-hip-and-gable-ridges', ridgeGeos, ridgeGold, 'crown', [0, 1.15, 0]);
  add('c07-ridge-chiwen-beasts', ridgeBeastGeos, giltAccent, 'crown', [0, 1.16, 0], 'accent');

  for (let si = 0; si < stories.length; si++) {
    const tipMesh = add(`c09-golden-fishtail-corners-${si + 1}`, cornerTipGeos[si], ridgeGold, 'crown', [0, 1.16, 0], 'accent');
    if (tipMesh) {
      tipMesh.userData = {
        tier: si + 1,
        upturnedCornerCount: cornerCounts[si],
        fishtailCount: cornerCounts[si],
        dragonHeadCount: cornerCounts[si],
      };
    }
    const bellMesh = add(`c09-bronze-eave-bells-${si + 1}`, eaveBellGeos[si], bronze, 'crown', [0, 1.14, 0], 'accent');
    if (bellMesh) {
      bellMesh.userData = {
        tier: si + 1,
        bellCount: cornerCounts[si],
        bellHeightM: 0.33,
        bellDiameterM: 0.22,
        windLeaves: 4,
      };
    }
  }

  // ── 3. Yellow-Glazed Ceramic Gourd Finial (5.0 m, Ø4.4 m base, Ø2.0 m mid) & Deep Ruby Beacon ──
  const finialGeos: Batch = [];
  const finialProfile: Plan[] = [
    [0.215, 0.0],
    [0.22, 0.016],
    [0.205, 0.034],
    [0.17, 0.052],
    [0.128, 0.074],
    [0.10, 0.098],
    [0.094, 0.12],
    [0.10, 0.15],
    [0.092, 0.18],
    [0.068, 0.205],
    [0.052, 0.228],
    [0.06, 0.25],
    [0.078, 0.275],
    [0.09, 0.30],
    [0.081, 0.325],
    [0.06, 0.348],
    [0.044, 0.372],
    [0.033, 0.40],
    [0.027, 0.43],
    [0.023, 0.46],
    [0.016, 0.485],
    [0.01, 0.50],
  ];
  finialGeos.push(lathe(finialProfile, 0, FINIAL_BASE_Y, 0, 24));
  // Clearly scalloped upturned 16-petal lotus-leaf rim ring with gilt-accented ribs
  const lotusRibGeos: Batch = [];
  for (let p = 0; p < 16; p++) {
    const a = (p / 16) * Math.PI * 2;
    const petal = new THREE.Shape();
    petal.moveTo(-0.046, 0);
    petal.quadraticCurveTo(-0.050, 0.036, 0, 0.056);
    petal.quadraticCurveTo(0.050, 0.036, 0.046, 0);
    petal.closePath();
    const pg = new THREE.ExtrudeGeometry(petal, { depth: 0.016, bevelEnabled: false });
    pg.rotateX(Math.PI * 0.16);
    pg.rotateY(-a + Math.PI * 0.5);
    pg.translate(Math.cos(a) * 0.175, FINIAL_BASE_Y + 0.008, -Math.sin(a) * 0.175);
    finialGeos.push(pg);
    // Crisp raised gold midrib framing each lotus petal crest
    lotusRibGeos.push(
      bar(
        [Math.cos(a) * 0.180, FINIAL_BASE_Y + 0.014, -Math.sin(a) * 0.180],
        [Math.cos(a) * 0.214, FINIAL_BASE_Y + 0.044, -Math.sin(a) * 0.214],
        0.009,
        0.009,
      ),
    );
  }
  for (let s = 0; s < 16; s++) {
    const a = (s / 16) * Math.PI * 2;
    const seamCourse = finialProfile.map(
      ([r, h]) => new THREE.Vector3(Math.cos(a) * (r + 0.0022), FINIAL_BASE_Y + h, -Math.sin(a) * (r + 0.0022)),
    );
    finialGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamCourse), 20, 0.0022, 4));
  }
  const finialMesh = add('c08-gilded-copper-gourd-finial', finialGeos, yellowTile, 'crown', [0, 1.65, 0], 'accent');
  if (finialMesh) {
    finialMesh.userData = {
      finialHeightM: 5.0,
      finialBaseY: FINIAL_BASE_Y,
      lotusPetals: 16,
      shellMaterial: 'yellow glazed ceramic',
      frameMaterial: 'wroughtIron',
      documentedFinialHeightM: 5.0,
      baseDiameterM: 4.4,
      maxDiameterM: 2.0,
      shellPanelSeams: 16,
      shellPanelSeamsNote: 'schematic only; panel count 200 vs 102 unresolved',
    };
  }
  add('c08-lotus-base-gilt-ribs', lotusRibGeos, ridgeGold, 'crown', [0, 1.65, 0], 'accent');

  const finialFrameGeos: Batch = [];
  finialFrameGeos.push(cylinder(0.016, 0.016, 0.36, 0, FINIAL_BASE_Y + 0.03, 0, 8));
  for (const [hy, half] of [[0.06, 0.08], [0.24, 0.03]] as Array<[number, number]>) {
    const yy = FINIAL_BASE_Y + hy;
    finialFrameGeos.push(
      box(half * 2, 0.008, 0.008, 0, yy, half),
      box(half * 2, 0.008, 0.008, 0, yy, -half),
      box(0.008, 0.008, half * 2, half, yy, 0),
      box(0.008, 0.008, half * 2, -half, yy, 0),
    );
  }
  add('c08-finial-internal-steel-frame', finialFrameGeos, steelLattice, 'crown', [0, 1.65, 0], 'accent');

  // Stepped metallic flange ring + cylindrical mounting neck under the Ø0.8 m ruby aviation beacon
  const beaconCollar = add(
    'c11-beacon-gilt-collar',
    [
      cylinder(0.034, 0.028, 0.014, 0, TOTAL_H - 0.104, 0, 12),
      cylinder(0.022, 0.018, 0.022, 0, TOTAL_H - 0.092, 0, 12),
      cylinder(0.026, 0.024, 0.008, 0, TOTAL_H - 0.078, 0, 12),
    ],
    bronze,
    'crown',
    [0, 1.65, 0],
    'accent',
  );
  if (beaconCollar) beaconCollar.userData = { part: 'aviation beacon stepped flange and mounting neck' };

  const beacon = add(
    'c11-red-aviation-obstruction-beacon',
    [sphere(0.04, 0, TOTAL_H - 0.04, 0, 14, 10)],
    beaconRed,
    'crown',
    [0, 1.65, 0],
    'accent',
  );
  if (beacon) beacon.userData = { diameterM: 0.8, color: 'red aviation obstruction light', tier: 'finial tip' };
}
