import * as THREE from 'three';
import type { LandmarkId } from '../../data/landmarks';
import {
  bar,
  box,
  bunch,
  cylinder,
  lathe,
  type Plan,
  type Point,
} from './architecturalGeometry';
import { buildAngkorWat, buildChichenItza, buildPetraTreasury } from './archaeologicalLandmarks';
import { buildCheongWaDae, buildPetronasTowers, buildPotalaPalace } from './asianPalaceLandmarks';
import {
  buildHagiaSophia,
  buildHungarianParliament,
  buildNeuschwanstein,
  buildStBasils,
} from './eurasianMasterpieces';
import { buildElizabethTower, buildSagradaFamilia } from './europeanLandmarks';
import {
  buildBrasiliaCathedral,
  buildGoldenGateBridge,
  buildGreatMosqueDjenne,
  buildWhiteHouse,
} from './globalIconsLandmarks';
import { buildColosseum, buildGizaPyramid, buildParthenon, buildTajMahal } from './historicArchitecture';
import { buildBurjKhalifa, buildEiffelTower, buildEmpireState } from './modernArchitecture';
import { buildPisaTower } from './pisaTower';
import { buildSydneyOperaHouse } from './sydneyOperaHouse';
import {
  applyArchitecturalPbrShader,
  createArchitecturalPbrMaterial,
  type PbrSurfaceType,
} from './pbrMaterialShader';

export type MaterialDisplayMode = 'standard' | 'maquette' | 'wireframe';
export type LightingMood = 'day' | 'golden' | 'night';

export type ArchLayer = 'foundation' | 'structure' | 'facade' | 'crown';

export interface ExplodablePart {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeVec: THREE.Vector3;
}

export interface BuiltArchitecture {
  root: THREE.Group;
  explodables: ExplodablePart[];
  applyDisplayMode: (mode: MaterialDisplayMode) => void;
  applyNightGlow: (intensity: number) => void;
  dispose: () => void;
}

interface TrackedMat {
  mesh: THREE.Mesh;
  standardMat: THREE.Material;
  maquetteMat: THREE.Material;
  wireMat: THREE.Material;
}



export class ArchitectureBuilderContext {
  readonly root = new THREE.Group();
  readonly explodables: ExplodablePart[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly tracked: TrackedMat[] = [];
  private readonly nightEmissiveMats: Array<{
    mat: THREE.MeshStandardMaterial;
    nightColor: THREE.Color;
    dayIntensity: number;
    nightIntensity: number;
  }> = [];

  readonly maquettePrimary: THREE.MeshStandardMaterial;
  readonly maquetteAccent: THREE.MeshStandardMaterial;
  readonly maquetteDark: THREE.MeshStandardMaterial;
  readonly maquetteRecess: THREE.MeshStandardMaterial;
  readonly maquetteGlazing: THREE.MeshStandardMaterial;
  readonly wirePrimary: THREE.MeshBasicMaterial;
  readonly wireAccent: THREE.MeshBasicMaterial;

  constructor(historicMaquette: boolean) {
    this.maquettePrimary = this.mat(
      new THREE.MeshStandardMaterial({
        color: historicMaquette ? 0xeae5da : 0xc8c5bc,
        roughness: 0.78,
        metalness: 0.0,
      }),
      'plaster',
    );
    this.maquetteAccent = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a853,
        roughness: 0.24,
        metalness: 0.92,
      }),
      'gildedMetal',
    );
    this.maquetteDark = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x3a3f4a,
        roughness: 0.62,
        metalness: 0.22,
      }),
      'masonry',
    );
    this.maquetteRecess = this.mat(
      new THREE.MeshStandardMaterial({ color: 0x74746f, roughness: 0.80, metalness: 0.0 }),
      'plaster',
    );
    this.maquetteGlazing = this.mat(
      createArchitecturalPbrMaterial({
        color: 0xa8aca9,
        roughness: 0.18,
        metalness: 0.08,
        surface: 'architecturalGlass',
      }),
      'architecturalGlass',
    );
    this.wirePrimary = this.mat(
      new THREE.MeshBasicMaterial({
        color: 0xd4a853,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.wireAccent = this.mat(
      new THREE.MeshBasicMaterial({
        color: 0x8cc2f0,
        wireframe: true,
        transparent: true,
        opacity: 0.82,
      }),
    );
  }

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T, surface?: PbrSurfaceType): T {
    this.mats.push(m);
    if (m instanceof THREE.MeshStandardMaterial && !m.userData.pbrSurface) {
      applyArchitecturalPbrShader(m, surface);
    }
    return m;
  }

  texture<T extends THREE.Texture>(texture: T): T {
    this.textures.push(texture);
    return texture;
  }

  registerNightGlow(
    mat: THREE.MeshStandardMaterial,
    nightHex: number,
    nightIntensity = 1.4,
    dayIntensity = 0.08,
  ): THREE.MeshStandardMaterial {
    this.nightEmissiveMats.push({
      mat,
      nightColor: new THREE.Color(nightHex),
      dayIntensity,
      nightIntensity,
    });
    return mat;
  }

  addPart(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    options: {
      parent?: THREE.Object3D;
      pos?: [number, number, number];
      rot?: [number, number, number];
      scale?: [number, number, number];
      layer?: ArchLayer;
      explode?: [number, number, number];
      maquetteRole?: 'primary' | 'accent' | 'dark' | 'recess' | 'glazing';
      wireRole?: 'primary' | 'accent';
      castShadow?: boolean;
      receiveShadow?: boolean;
    } = {},
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    if (options.pos) mesh.position.set(...options.pos);
    if (options.rot) mesh.rotation.set(...options.rot);
    if (options.scale) mesh.scale.set(...options.scale);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;

    const parent = options.parent ?? this.root;
    parent.add(mesh);

    const maquetteMat =
      options.maquetteRole === 'accent'
        ? this.maquetteAccent
        : options.maquetteRole === 'dark'
          ? this.maquetteDark
          : options.maquetteRole === 'recess'
            ? this.maquetteRecess
            : options.maquetteRole === 'glazing'
              ? this.maquetteGlazing
              : this.maquettePrimary;
    const wireMat =
      options.wireRole === 'accent' ? this.wireAccent : this.wirePrimary;

    this.tracked.push({
      mesh,
      standardMat: material,
      maquetteMat,
      wireMat,
    });

    const layer = options.layer ?? 'structure';
    const defaultExplode: [number, number, number] =
      options.explode ??
      (layer === 'foundation'
        ? [0, -0.35, 0]
        : layer === 'structure'
          ? [0, 0.35, 0]
          : layer === 'facade'
            ? [0, 0.9, 0]
            : [0, 1.85, 0]);

    this.explodables.push({
      object: mesh,
      basePos: mesh.position.clone(),
      explodeVec: new THREE.Vector3(...defaultExplode),
    });

    return mesh;
  }

  finalize(): BuiltArchitecture {
    return {
      root: this.root,
      explodables: this.explodables,
      applyDisplayMode: (mode: MaterialDisplayMode) => {
        for (const item of this.tracked) {
          item.mesh.material =
            mode === 'maquette'
              ? item.maquetteMat
              : mode === 'wireframe'
                ? item.wireMat
                : item.standardMat;
        }
      },
      applyNightGlow: (t: number) => {
        for (const entry of this.nightEmissiveMats) {
          entry.mat.emissive.copy(entry.nightColor);
          entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
            entry.dayIntensity,
            entry.nightIntensity,
            t,
          );
        }
      },
      dispose: () => {
        for (const g of this.geos) g.dispose();
        for (const m of this.mats) m.dispose();
        for (const texture of this.textures) texture.dispose();
      },
    };
  }
}

/* ============================================================================
 * 01. TEMPLE OF HEAVEN (天坛祈年殿 · Hall of Prayer for Good Harvests)
 * Real-world proportions: 90.3m/79.3m/68.2m 3-tier white marble Qigu Altar (5.2m),
 * 32.7m diameter crimson 28-column hall, triple-eaved concave sapphire glazed roof,
 * steep top umbrella cone, 38m total height topped with gilded lotus-gourd Baoding.
 * ============================================================================ */
function buildTempleOfHeaven(ctx: ArchitectureBuilderContext) {
  const marbleMat = ctx.mat(
    createArchitecturalPbrMaterial({ color: 0xe6e0d5, roughness: 0.46, metalness: 0.0, surface: 'marble' }),
    'marble',
  );
  const marbleWaistMat = ctx.mat(
    createArchitecturalPbrMaterial({ color: 0xc9c1b1, roughness: 0.68, metalness: 0.0, surface: 'masonry' }),
    'masonry',
  );
  const pavingMat = ctx.mat(
    createArchitecturalPbrMaterial({ color: 0xbcb5a6, roughness: 0.84, metalness: 0.0, surface: 'masonry' }),
    'masonry',
  );
  const crimsonMat = ctx.mat(
    createArchitecturalPbrMaterial({
      color: 0x8f221b,
      roughness: 0.34,
      metalness: 0.0,
      surface: 'lacquer',
      clearcoat: 0.58,
      clearcoatRoughness: 0.22,
    }),
    'lacquer',
  );
  const darkWoodMat = ctx.mat(
    createArchitecturalPbrMaterial({ color: 0x451712, roughness: 0.58, metalness: 0.0, surface: 'timber' }),
    'timber',
  );
  const blueTileMat = ctx.mat(
    createArchitecturalPbrMaterial({
      color: 0x153d80,
      roughness: 0.20,
      metalness: 0.0,
      surface: 'glazedCeramic',
      clearcoat: 0.86,
      clearcoatRoughness: 0.12,
    }),
    'glazedCeramic',
  );
  const eaveBlueGreenMat = ctx.mat(
    createArchitecturalPbrMaterial({ color: 0x1e5c5c, roughness: 0.50, metalness: 0.0, surface: 'lacquer' }),
    'lacquer',
  );
  const caihuaBlueMat = ctx.mat(
    createArchitecturalPbrMaterial({ color: 0x1c4578, roughness: 0.46, metalness: 0.04, surface: 'lacquer' }),
    'lacquer',
  );
  const goldMat = ctx.registerNightGlow(
    ctx.mat(
      createArchitecturalPbrMaterial({
        color: 0xe8bc54,
        roughness: 0.20,
        metalness: 0.94,
        surface: 'gildedMetal',
      }),
      'gildedMetal',
    ),
    0xf5c85c,
    0.85,
    0.04,
  );
  const warmGlowMat = ctx.registerNightGlow(
    ctx.mat(
      createArchitecturalPbrMaterial({
        color: 0x522616,
        roughness: 0.52,
        metalness: 0.0,
        surface: 'timber',
      }),
      'timber',
    ),
    0xffbe62,
    1.65,
    0.06,
  );

  // Subtle circular courtyard stone apron beneath Qigu Altar
  bunch(ctx, pavingMat, [cylinder(5.52, 5.56, 0.04, 0, 0, 0, 72)], 'foundation', [0, -0.45, 0]);

  // Three-tiered circular white marble Qigu Altar (三层汉白玉祈谷坛, Sumeru pedestal profile)
  const tiers = [
    { r: 5.18, h: 0.23, baseY: 0.04, bays: 11 },
    { r: 4.54, h: 0.23, baseY: 0.27, bays: 10 },
    { r: 3.90, h: 0.24, baseY: 0.50, bays: 9 },
  ];

  // Cardinal stair openings: South (+Z, side 0) is the grand triple-flight ceremonial stair (wide)
  const stairHalfWidth = (side: number) => (side === 0 ? 0.72 : 0.40);

  tiers.forEach((tier, idx) => {
    const lift: Point = [0, -0.34 + idx * 0.12, 0];
    // Sumeru pedestal (须弥座): base plinth + recessed waist + upper cornice lip
    const drumProfile: Plan[] = [
      [tier.r + 0.065, 0],
      [tier.r + 0.065, tier.h * 0.18],
      [tier.r + 0.015, tier.h * 0.26],
      [tier.r - 0.025, tier.h * 0.30],
      [tier.r - 0.025, tier.h * 0.74],
      [tier.r + 0.035, tier.h * 0.82],
      [tier.r + 0.045, tier.h],
      [0.01, tier.h],
    ];
    bunch(ctx, marbleMat, [lathe(drumProfile, 0, tier.baseY, 0, 72)], 'foundation', lift);
    // Darker recessed waist shadow band
    bunch(
      ctx,
      marbleWaistMat,
      [cylinder(tier.r - 0.018, tier.r - 0.018, tier.h * 0.42, 0, tier.baseY + tier.h * 0.30, 0, 72)],
      'foundation',
      lift,
    );

    // Carved marble balustrades, Wangzhu lotus posts, and projecting Chishou (螭首) dragon waterspouts
    const railGeo: THREE.BufferGeometry[] = [];
    const postGeo: THREE.BufferGeometry[] = [];
    const spoutGeo: THREE.BufferGeometry[] = [];
    const r = tier.r - 0.055;
    const topY = tier.baseY + tier.h;

    for (let quadrant = 0; quadrant < 4; quadrant++) {
      // Quadrant goes from cardinal side `quadrant` to `(quadrant + 1) % 4`
      // Angle convention: a = 0 -> +Z (South), a = PI/2 -> +X (East), a = PI -> -Z (North), a = 3PI/2 -> -X (West)
      const startSide = quadrant;
      const endSide = (quadrant + 1) % 4;
      const a0 = quadrant * (Math.PI / 2) + Math.asin(stairHalfWidth(startSide) / r);
      const a1 = (quadrant + 1) * (Math.PI / 2) - Math.asin(stairHalfWidth(endSide) / r);
      const sweep = a1 - a0;

      for (let bay = 0; bay <= tier.bays; bay++) {
        const a = a0 + (sweep * bay) / tier.bays;
        const x = r * Math.sin(a);
        const z = r * Math.cos(a);
        // Wangzhu (望柱) square column + carved lotus finial
        postGeo.push(
          box(0.052, 0.21, 0.058, 0, topY + 0.105, r).rotateY(a),
          lathe(
            [[0.032, 0], [0.040, 0.022], [0.026, 0.052], [0.008, 0.072]],
            x,
            topY + 0.21,
            z,
            8,
          ),
        );
        // Iconic projecting Chishou (螭首) carved marble drainage spout at base of every post
        spoutGeo.push(
          box(0.036, 0.032, 0.17, 0, topY - 0.015, tier.r + 0.085).rotateY(a),
          box(0.044, 0.042, 0.052, 0, topY - 0.008, tier.r + 0.165).rotateY(a),
        );

        if (bay < tier.bays) {
          const mid = a + sweep / (2 * tier.bays);
          const segLen = 2 * r * Math.sin(sweep / (2 * tier.bays));
          // Carved marble balustrade panel (栏板) + top & bottom handrail moldings
          railGeo.push(
            box(segLen, 0.105, 0.028, 0, topY + 0.105, r).rotateY(mid),
            box(segLen + 0.01, 0.030, 0.046, 0, topY + 0.172, r).rotateY(mid),
            box(segLen + 0.01, 0.026, 0.046, 0, topY + 0.038, r).rotateY(mid),
          );
        }
      }
    }

    const railLift: Point = [0, -0.22 + idx * 0.14, 0];
    bunch(ctx, marbleMat, [...postGeo, ...spoutGeo], 'foundation', railLift);
    bunch(ctx, marbleWaistMat, railGeo, 'foundation', railLift);
  });

  // Four cardinal stairways with stepped marble balustrades
  // South (+Z, i=0): grand triple-flight stairway (三出陛) with central carved Imperial Dragon Ramp (丹陛御路)
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const isSouth = side === 0;
    const stairParts: THREE.BufferGeometry[] = [];
    const rampParts: THREE.BufferGeometry[] = [];
    const totalHalfW = stairHalfWidth(side);

    for (const tier of tiers) {
      const steps = 6;
      const runStart = tier.r + 0.44;
      const runEnd = tier.r - 0.02;
      const stepDepth = (runStart - runEnd) / steps;

      if (isSouth) {
        // Left & right stair flights flanking the central carved imperial ramp
        for (const sign of [-1, 1]) {
          const flightX = sign * 0.44;
          const flightW = 0.44;
          for (let s = 0; s < steps; s++) {
            const h = ((s + 1) / steps) * tier.h;
            const z = runStart - (s + 0.5) * stepDepth;
            stairParts.push(box(flightW, h, stepDepth + 0.008, flightX, tier.baseY + h / 2, z));
          }
        }
        // Central carved Danbi (丹陛御路) imperial marble dragon slope + flanking curbs
        const rampA: Point = [0, tier.baseY + 0.02, runStart + 0.02];
        const rampB: Point = [0, tier.baseY + tier.h, runEnd];
        rampParts.push(bar(rampA, rampB, 0.36, 0.045));
        for (const rx of [-0.20, 0.20]) {
          stairParts.push(bar([rx, tier.baseY + 0.06, runStart + 0.02], [rx, tier.baseY + tier.h + 0.05, runEnd], 0.048, 0.08));
        }
      } else {
        for (let s = 0; s < steps; s++) {
          const h = ((s + 1) / steps) * tier.h;
          const z = runStart - (s + 0.5) * stepDepth;
          stairParts.push(box(totalHalfW * 1.85, h, stepDepth + 0.008, 0, tier.baseY + h / 2, z));
        }
      }

      // Stepped side marble balustrades along every stairway flight
      for (const sign of [-1, 1]) {
        const bx = sign * (totalHalfW - 0.03);
        stairParts.push(
          bar(
            [bx, tier.baseY + 0.09, runStart + 0.02],
            [bx, tier.baseY + tier.h + 0.14, runEnd],
            0.052,
            0.16,
          ),
          box(0.068, 0.22, 0.068, bx, tier.baseY + 0.11, runStart + 0.04),
        );
      }
    }

    const rotatedStairs = stairParts.map((g) => g.rotateY(a));
    const rotatedRamps = rampParts.map((g) => g.rotateY(a));
    const ex: Point = [Math.sin(a) * 0.52, -0.24, Math.cos(a) * 0.52];
    bunch(ctx, marbleMat, rotatedStairs, 'foundation', ex);
    if (rotatedRamps.length) bunch(ctx, marbleWaistMat, rotatedRamps, 'foundation', ex);
  }

  // Upper altar circular floor base for the Hall (y = 0.74)
  const hallFloorY = 0.74;
  bunch(ctx, marbleMat, [cylinder(2.14, 2.22, 0.09, 0, hallFloorY, 0, 64)], 'structure', [0, 0.12, 0]);
  const colBaseY = hallFloorY + 0.09; // 0.83

  // 28 Sacred Nanmu Structural Columns (4 Longjing core + 12 Jinzhu middle + 12 Eave outer)
  // Visible in full majesty when exploded!
  const longjingCols: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2;
    longjingCols.push(cylinder(0.088, 0.076, 3.32, Math.cos(a) * 0.58, colBaseY, Math.sin(a) * 0.58, 14));
  }
  bunch(ctx, goldMat, longjingCols, 'structure', [0, 1.35, 0], 'accent');

  const jinzhuCols: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI * 2) / 12;
    jinzhuCols.push(cylinder(0.072, 0.062, 2.28, Math.cos(a) * 1.25, colBaseY, Math.sin(a) * 1.25, 12));
  }
  bunch(ctx, crimsonMat, jinzhuCols, 'structure', [0, 0.82, 0]);

  // Ground-story hall enclosure: Recessed illuminated interior + 12 crimson Geshan lattice doors + 12 outer eave columns
  const firstStoryH = 1.32;
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1.64, 1.66, firstStoryH, 48, 1, true)),
    warmGlowMat,
    { pos: [0, colBaseY + firstStoryH / 2, 0], layer: 'structure', explode: [0, 0.35, 0], maquetteRole: 'dark' },
  );

  const outerCols: THREE.BufferGeometry[] = [];
  const columnBases: THREE.BufferGeometry[] = [];
  const lowerPanels: THREE.BufferGeometry[] = [];
  const latticeBars: THREE.BufferGeometry[] = [];
  const lowerBrackets: THREE.BufferGeometry[] = [];
  const lowerCaihuaGold: THREE.BufferGeometry[] = [];

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cx = Math.sin(a) * 1.88;
    const cz = Math.cos(a) * 1.88;
    // Marble column drum plinth + tapering crimson lacquer eave column
    columnBases.push(cylinder(0.096, 0.082, 0.07, cx, colBaseY, cz, 12));
    outerCols.push(cylinder(0.070, 0.063, firstStoryH - 0.06, cx, colBaseY + 0.06, cz, 14));

    // Recessed bay between columns: crimson Geshan doors (solid lower kick-panel + upper diamond lattice)
    const panelAngle = a + Math.PI / 12;
    lowerPanels.push(
      box(0.84, 0.34, 0.046, 0, colBaseY + 0.17, 1.68).rotateY(panelAngle),
      box(0.84, 0.14, 0.052, 0, colBaseY + firstStoryH - 0.14, 1.68).rotateY(panelAngle),
    );
    // Vertical & horizontal window lattice mullions
    for (let k = -3; k <= 3; k++) {
      latticeBars.push(box(0.018, 0.82, 0.036, k * 0.112, colBaseY + 0.74, 1.69).rotateY(panelAngle));
    }
    for (let r = 0; r <= 4; r++) {
      latticeBars.push(box(0.78, 0.018, 0.036, 0, colBaseY + 0.36 + r * 0.19, 1.69).rotateY(panelAngle));
    }

    // Authentic multi-tiered Dougong (斗拱) bracket clusters around the 24 perimeter stations
    for (const ang of [a, panelAngle]) {
      lowerBrackets.push(
        box(0.082, 0.08, 0.24, 0, colBaseY + firstStoryH - 0.08, 1.94).rotateY(ang),
        box(0.115, 0.07, 0.34, 0, colBaseY + firstStoryH - 0.01, 2.00).rotateY(ang),
        box(0.155, 0.06, 0.42, 0, colBaseY + firstStoryH + 0.05, 2.06).rotateY(ang),
      );
      lowerCaihuaGold.push(
        box(0.16, 0.022, 0.44, 0, colBaseY + firstStoryH + 0.085, 2.07).rotateY(ang),
      );
    }
  }

  // Painted Hexi Caihua (和玺彩画) continuous ring frieze beneath 1st eave
  const friezeY = colBaseY + firstStoryH - 0.11;
  bunch(ctx, marbleMat, columnBases, 'structure', [0, 0.38, 0]);
  bunch(ctx, crimsonMat, [...outerCols, ...lowerPanels], 'structure', [0, 0.45, 0]);
  bunch(ctx, darkWoodMat, latticeBars, 'facade', [0, 0.56, 0], 'recess');
  bunch(ctx, caihuaBlueMat, [cylinder(1.91, 1.91, 0.22, 0, friezeY, 0, 64)], 'facade', [0, 0.70, 0]);
  bunch(ctx, eaveBlueGreenMat, lowerBrackets, 'facade', [0, 0.76, 0]);
  bunch(ctx, goldMat, [
    ...lowerCaihuaGold,
    cylinder(1.93, 1.93, 0.022, 0, friezeY + 0.02, 0, 64),
    cylinder(1.93, 1.93, 0.022, 0, friezeY + 0.19, 0, 64),
  ], 'facade', [0, 0.78, 0], 'accent');

  // Helper: authentic triple-eaved concave upturned sapphire-blue glazed tile roof (蓝琉璃攒尖顶)
  const buildGlazedRoof = (
    rBottom: number,
    rTop: number,
    height: number,
    yBase: number,
    explodeY: number,
    steepness = 1.52,
    eaveFlip = 0.055,
  ) => {
    const steps = 14;
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // Graceful concave traditional Chinese roof curve with subtle upturned flying eave at t=0
      const r = THREE.MathUtils.lerp(rBottom, rTop, t);
      const lift = Math.pow(t, steepness) * height + eaveFlip * Math.pow(1 - t, 3.2);
      pts.push(new THREE.Vector2(Math.max(0.01, r), lift));
    }
    // Add roof underside soffit return so looking up from below shows clean eave depth
    const profileWithSoffit: THREE.Vector2[] = [
      new THREE.Vector2(rBottom * 0.78, -0.05),
      new THREE.Vector2(rBottom, -0.015),
      ...pts,
    ];
    const roofGeo = ctx.geo(new THREE.LatheGeometry(profileWithSoffit, 96));
    ctx.addPart(roofGeo, blueTileMat, {
      pos: [0, yBase, 0],
      layer: 'crown',
      explode: [0, explodeY, 0],
      wireRole: 'accent',
    });

    // Crisp glazed cylindrical tile ribs (筒瓦) radiating evenly around the circular canopy
    const tiles: THREE.BufferGeometry[] = [];
    const tileCount = Math.round(rBottom * 44);
    for (let i = 0; i < tileCount; i++) {
      const a = (i / tileCount) * Math.PI * 2;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      for (let s = 0; s < steps; s += 2) {
        const p0 = pts[s];
        const p1 = pts[Math.min(steps, s + 2)];
        tiles.push(
          bar(
            [sa * p0.x, yBase + p0.y + 0.012, ca * p0.x],
            [sa * p1.x, yBase + p1.y + 0.012, ca * p1.x],
            0.020,
            0.020,
          ),
        );
      }
    }
    bunch(ctx, blueTileMat, tiles, 'crown', [0, explodeY, 0]);

    // Glazed eave drip-tile lip (瓦当/滴水) + painted green-gold underside eave fascia
    ctx.addPart(
      ctx.geo(new THREE.TorusGeometry(rBottom - 0.01, 0.036, 8, 96)),
      blueTileMat,
      {
        pos: [0, yBase + eaveFlip + 0.01, 0],
        rot: [Math.PI / 2, 0, 0],
        layer: 'crown',
        explode: [0, explodeY, 0],
      },
    );
    ctx.addPart(
      ctx.geo(new THREE.TorusGeometry(rBottom - 0.14, 0.032, 8, 72)),
      eaveBlueGreenMat,
      {
        pos: [0, yBase - 0.02, 0],
        rot: [Math.PI / 2, 0, 0],
        layer: 'crown',
        explode: [0, explodeY, 0],
      },
    );
  };

  // Helper: upper cylindrical drum with Hexi Caihua painted beams & Dougong brackets
  const buildUpperDrum = (radius: number, yBottom: number, height: number, bracketCount: number, explodeY: number) => {
    const drumParts: THREE.BufferGeometry[] = [
      cylinder(radius, radius * 0.985, height, 0, yBottom, 0, 48),
    ];
    const friezeParts: THREE.BufferGeometry[] = [
      cylinder(radius + 0.04, radius + 0.04, height * 0.42, 0, yBottom + height * 0.46, 0, 48),
    ];
    const bracketParts: THREE.BufferGeometry[] = [];
    const goldBands: THREE.BufferGeometry[] = [
      cylinder(radius + 0.055, radius + 0.055, 0.022, 0, yBottom + height * 0.45, 0, 48),
      cylinder(radius + 0.055, radius + 0.055, 0.022, 0, yBottom + height * 0.87, 0, 48),
    ];

    for (let i = 0; i < bracketCount; i++) {
      const a = (i / bracketCount) * Math.PI * 2;
      bracketParts.push(
        box(0.068, 0.085, 0.22, 0, yBottom + height * 0.78, radius + 0.09).rotateY(a),
        box(0.115, 0.060, 0.30, 0, yBottom + height * 0.92, radius + 0.14).rotateY(a),
      );
      goldBands.push(
        box(0.032, height * 0.34, 0.024, 0, yBottom + height * 0.66, radius + 0.052).rotateY(a),
      );
    }

    bunch(ctx, crimsonMat, drumParts, 'facade', [0, explodeY, 0]);
    bunch(ctx, caihuaBlueMat, friezeParts, 'facade', [0, explodeY, 0]);
    bunch(ctx, eaveBlueGreenMat, bracketParts, 'facade', [0, explodeY + 0.06, 0]);
    bunch(ctx, goldMat, goldBands, 'facade', [0, explodeY + 0.06, 0], 'accent');
  };

  // Tier 1 Roof (Lower broad eave)
  buildGlazedRoof(2.62, 1.54, 0.62, colBaseY + firstStoryH + 0.05, 1.05, 1.48, 0.052);

  // Tier 2 Drum & Roof (Middle eave)
  const drum2Y = colBaseY + firstStoryH + 0.56; // 2.71
  buildUpperDrum(1.42, drum2Y, 0.52, 24, 1.48);
  buildGlazedRoof(2.08, 1.04, 0.64, drum2Y + 0.49, 1.88, 1.52, 0.055);

  // Tier 3 Drum & Roof (Steeper, soaring royal umbrella cone)
  const drum3Y = drum2Y + 0.49 + 0.54; // 3.74
  buildUpperDrum(0.95, drum3Y, 0.46, 18, 2.28);
  const topRoofY = drum3Y + 0.43; // 4.17
  buildGlazedRoof(1.56, 0.10, 1.12, topRoofY, 2.68, 1.62, 0.068);

  // Iconic vertical imperial plaque "祈年殿" hanging centered on South (+Z) face under the top eave!
  const plaqueY = drum3Y + 0.24;
  bunch(
    ctx,
    goldMat,
    [
      box(0.24, 0.38, 0.042, 0, plaqueY, 1.12).rotateX(-0.14),
      box(0.28, 0.045, 0.055, 0, plaqueY + 0.20, 1.10).rotateX(-0.14),
    ],
    'facade',
    [0, 2.34, 0.35],
    'accent',
  );
  bunch(
    ctx,
    caihuaBlueMat,
    [box(0.18, 0.31, 0.048, 0, plaqueY, 1.125).rotateX(-0.14)],
    'facade',
    [0, 2.34, 0.35],
  );

  // Authentic Sculpted Gilded Copper Lotus-and-Gourd Baoding Finial (鎏金宝顶)
  const finialBaseY = topRoofY + 1.09;
  const baodingProfile: Plan[] = [
    [0.24, 0.0],
    [0.27, 0.05],
    [0.21, 0.11],
    [0.14, 0.15],
    [0.19, 0.23],
    [0.18, 0.31],
    [0.10, 0.39],
    [0.13, 0.46],
    [0.11, 0.53],
    [0.055, 0.62],
    [0.022, 0.72],
    [0.004, 0.79],
  ];
  bunch(
    ctx,
    goldMat,
    [lathe(baodingProfile, 0, finialBaseY, 0, 32)],
    'crown',
    [0, 3.25, 0],
    'accent',
  );
}

export function buildArchitectureModel(id: LandmarkId): BuiltArchitecture {
  const ctx = new ArchitectureBuilderContext(
    id === 'temple-of-heaven' ||
      id === 'cheong-wa-dae' ||
      id === 'potala-palace' ||
      id === 'great-mosque-djenne',
  );
  switch (id) {
    case 'temple-of-heaven':
      buildTempleOfHeaven(ctx);
      break;
    case 'eiffel':
      buildEiffelTower(ctx);
      break;
    case 'taj-mahal':
      buildTajMahal(ctx);
      break;
    case 'sydney-opera':
      buildSydneyOperaHouse(ctx);
      break;
    case 'giza-pyramid':
      buildGizaPyramid(ctx);
      break;
    case 'colosseum':
      buildColosseum(ctx);
      break;
    case 'parthenon':
      buildParthenon(ctx);
      break;
    case 'burj-khalifa':
      buildBurjKhalifa(ctx);
      break;
    case 'cheong-wa-dae':
      buildCheongWaDae(ctx);
      break;
    case 'empire-state':
      buildEmpireState(ctx);
      break;
    case 'pisa-tower':
      buildPisaTower(ctx);
      break;
    case 'sagrada-familia':
      buildSagradaFamilia(ctx);
      break;
    case 'elizabeth-tower':
      buildElizabethTower(ctx);
      break;
    case 'angkor-wat':
      buildAngkorWat(ctx);
      break;
    case 'petra-treasury':
      buildPetraTreasury(ctx);
      break;
    case 'chichen-itza':
      buildChichenItza(ctx);
      break;
    case 'potala-palace':
      buildPotalaPalace(ctx);
      break;
    case 'petronas-towers':
      buildPetronasTowers(ctx);
      break;
    case 'st-basils':
      buildStBasils(ctx);
      break;
    case 'hagia-sophia':
      buildHagiaSophia(ctx);
      break;
    case 'neuschwanstein':
      buildNeuschwanstein(ctx);
      break;
    case 'hungarian-parliament':
      buildHungarianParliament(ctx);
      break;
    case 'white-house':
      buildWhiteHouse(ctx);
      break;
    case 'golden-gate-bridge':
      buildGoldenGateBridge(ctx);
      break;
    case 'brasilia-cathedral':
      buildBrasiliaCathedral(ctx);
      break;
    case 'great-mosque-djenne':
      buildGreatMosqueDjenne(ctx);
      break;
  }
  return ctx.finalize();
}
