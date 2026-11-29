import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LandmarkId } from '../../data/landmarks';
import {
  bar,
  box,
  bunch,
  cylinder,
  frameWithHole,
  katomadoArch,
  lathe,
  relief,
  type Plan,
  type Point,
} from './architecturalGeometry';
import { buildAngkorWat, buildChichenItza, buildPetraTreasury } from './archaeologicalLandmarks';
import { buildElizabethTower, buildPisaTower, buildSagradaFamilia } from './europeanLandmarks';
import { buildColosseum, buildGizaPyramid, buildParthenon, buildTajMahal } from './historicArchitecture';
import { buildBurjKhalifa, buildEiffelTower, buildEmpireState, buildSydneyOperaHouse } from './modernArchitecture';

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

function surfaceGrain(material: THREE.MeshStandardMaterial, strength: number, frequency: number) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 surfacePosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nsurfacePosition = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 surfacePosition;
        float grainHash(vec3 p) {
          p = fract(p * vec3(0.1031, 0.1030, 0.0973));
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        float grainNoise(vec3 p) {
          vec3 f = fract(p);
          p = floor(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(grainHash(p), grainHash(p + vec3(1,0,0)), f.x),
                mix(grainHash(p + vec3(0,1,0)), grainHash(p + vec3(1,1,0)), f.x), f.y),
            mix(mix(grainHash(p + vec3(0,0,1)), grainHash(p + vec3(1,0,1)), f.x),
                mix(grainHash(p + vec3(0,1,1)), grainHash(p + vec3(1,1,1)), f.x), f.y), f.z);
        }
      `)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 grainPoint = surfacePosition * ${frequency.toFixed(1)};
        float footprint = length(fwidth(grainPoint));
        float patina = mix(grainNoise(grainPoint), 0.5, smoothstep(0.45, 1.0, footprint));
        float pores = mix(grainNoise(grainPoint * 7.0), 0.5, smoothstep(0.45, 1.0, footprint * 7.0));
        diffuseColor.rgb *= 1.0 + ${strength.toFixed(3)} * (0.7 * patina + 0.3 * pores - 0.59);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (patina - 0.5) * 0.23, 0.1, 1.0);
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 surfaceDx = dFdx(-vViewPosition);
        vec3 surfaceDy = dFdy(-vViewPosition);
        vec3 tangentX = cross(surfaceDy, normal);
        vec3 tangentY = cross(normal, surfaceDx);
        float determinant = dot(surfaceDx, tangentX);
        float height = (patina + pores * 0.19) * ${(strength * 0.006).toFixed(5)};
        vec3 gradient = sign(determinant) * (dFdx(height) * tangentX + dFdy(height) * tangentY);
        normal = normalize(max(abs(determinant), 1e-8) * normal - gradient);
      `);
  };
  material.customProgramCacheKey = () => `architecture-grain:${strength}:${frequency}`;
}

function mergeParts(ctx: ArchitectureBuilderContext, geometries: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(geometries);
  for (const geometry of geometries) geometry.dispose();
  return ctx.geo(merged);
}

export class ArchitectureBuilderContext {
  readonly root = new THREE.Group();
  readonly explodables: ExplodablePart[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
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
        roughness: 0.74,
        metalness: 0.05,
      }),
    );
    this.maquetteAccent = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a853,
        roughness: 0.28,
        metalness: 0.85,
      }),
    );
    this.maquetteDark = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x3a3f4a,
        roughness: 0.65,
        metalness: 0.2,
      }),
    );
    this.maquetteRecess = this.mat(new THREE.MeshStandardMaterial({ color: 0x74746f, roughness: 0.77 }));
    this.maquetteGlazing = this.mat(new THREE.MeshStandardMaterial({ color: 0xa8aca9, roughness: 0.46 }));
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

  mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    if (m instanceof THREE.MeshStandardMaterial && m.roughness >= 0.36) {
      surfaceGrain(m, m.metalness > 0.45 ? 0.22 : 0.35, 8);
    }
    return m;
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
    new THREE.MeshStandardMaterial({ color: 0xe4dfd4, roughness: 0.66, metalness: 0.03 }),
  );
  const marbleWaistMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xc9c1b1, roughness: 0.76, metalness: 0.04 }),
  );
  const pavingMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xbcb5a6, roughness: 0.84, metalness: 0.02 }),
  );
  const crimsonMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x8d241d, roughness: 0.48, metalness: 0.05 }),
  );
  const darkWoodMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x451712, roughness: 0.62, metalness: 0.04 }),
  );
  const blueTileMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x153b7a,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    }),
  );
  const eaveBlueGreenMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x1e5c5c, roughness: 0.56, metalness: 0.06 }),
  );
  const caihuaBlueMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x1c4578, roughness: 0.52, metalness: 0.08 }),
  );
  const goldMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0xe3b854,
        roughness: 0.22,
        metalness: 0.88,
      }),
    ),
    0xf5c85c,
    0.85,
    0.05,
  );
  const warmGlowMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0x522616,
        roughness: 0.48,
        metalness: 0.08,
      }),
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

/* ============================================================================
 * 09. KINKAKU-JI (金阁寺 · 鹿苑寺舍利殿 · Golden Pavilion)
 * Authentic 3-style architecture:
 * - 1st Floor (Hōsui-in): Shinden-zukuri white plaster, dark cypress beams,
 *   shitomido lattice shutters, wrap-around veranda + cantilevered West Sōsei deck
 * - 2nd Floor (Chōondō): Buke-zukuri matching broad footprint, full gold leaf,
 *   curved Kōran balustrade with Giboshi finials
 * - 3rd Floor (Kukyōchō): Zen Karayō compact square, full gold leaf, signature
 *   bell-shaped Katōmado (花頭窓) windows on all 4 facades
 * - Sweeping concave kokera-buki shingle roofs + 3D sculpted Golden Phoenix (鳳凰)
 * ============================================================================ */
function buildKinkakuJi(ctx: ArchitectureBuilderContext) {
  const mat = (color: number, roughness = 0.68, metalness = 0) =>
    ctx.mat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));

  const stoneMat = mat(0x6c685e, 0.92);
  const mossRockMat = mat(0x555b4b, 0.94);
  const plasterMat = mat(0xebe4d4, 0.78);
  const timberMat = mat(0x463022, 0.72);
  const darkLacquerMat = mat(0x211812, 0.42, 0.08);
  const roofMat = mat(0x3a352c, 0.86);
  const ridgeMat = mat(0x24211b, 0.78);
  const goldMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xdfb24c, roughness: 0.28, metalness: 0.84 }),
  );
  const goldTrimMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xc29336, roughness: 0.34, metalness: 0.78 }),
  );
  const interiorGlowMat = ctx.registerNightGlow(mat(0x261e14, 0.6), 0xf6ba68, 0.55, 0.02);
  const pondMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d332c,
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
    }),
  );
  surfaceGrain(pondMat, 0.28, 3.6);

  // Mirror Pond (鏡湖池) organic water surface
  const shore = new THREE.Shape();
  for (let i = 0; i < 96; i++) {
    const a = (i * Math.PI * 2) / 96;
    const r = 1 + 0.04 * Math.sin(3 * a + 0.6) + 0.025 * Math.cos(6 * a);
    const x = r * 3.85 * Math.cos(a);
    const y = r * 3.05 * Math.sin(a);
    if (i === 0) shore.moveTo(x, y);
    else shore.lineTo(x, y);
  }
  const waterGeo = ctx.geo(new THREE.ShapeGeometry(shore).rotateX(-Math.PI / 2));
  ctx.addPart(waterGeo, pondMat, {
    pos: [-0.20, 0.015, 0.15],
    layer: 'foundation',
    explode: [0, -0.36, 0],
    maquetteRole: 'glazing',
  });

  // Natural Kyoto garden rocks along pond rim & stone foundation piers (礎石)
  const rocks: THREE.BufferGeometry[] = [];
  const mossRocks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 38; i++) {
    const a = i * 2.399963;
    const r = 0.88 + 0.20 * Math.sin(i * 9.3);
    const rx = Math.cos(a) * r * 2.02 + 0.05;
    const rz = Math.sin(a) * r * 1.62;
    const g = new THREE.DodecahedronGeometry(0.11 + 0.09 * ((i % 5) / 4), 1)
      .scale(1.45, 0.62, 0.95)
      .rotateY(a)
      .translate(rx, 0.08, rz);
    if (i % 3 === 0) mossRocks.push(g);
    else rocks.push(g);
  }
  // Stone base plinth & submerged masonry edge
  rocks.push(box(3.38, 0.22, 2.74, 0.12, 0.12, 0));
  bunch(ctx, stoneMat, rocks, 'foundation', [0, -0.22, 0]);
  bunch(ctx, mossRockMat, mossRocks, 'foundation', [0, -0.22, 0]);

  // Raised wooden 1st-floor deck / Engawa (縁側)
  const deckX = 0.12;
  const deckY = 0.30;
  bunch(
    ctx,
    timberMat,
    [
      box(3.32, 0.09, 2.68, deckX, deckY, 0),
      box(3.40, 0.04, 2.76, deckX, deckY + 0.055, 0),
    ],
    'foundation',
    [0, -0.05, 0],
  );

  // Helper for Kōran (高欄) traditional veranda railing with Giboshi (擬宝珠) onion finials
  const buildVerandaRailing = (
    cx: number,
    w: number,
    d: number,
    yBase: number,
    h: number,
    railMat: THREE.Material,
    finialMat: THREE.Material,
    layer: ArchLayer,
    lift: Point,
    skipWestCenter = false,
  ) => {
    const rails: THREE.BufferGeometry[] = [];
    const finials: THREE.BufferGeometry[] = [];
    const sides: Array<{ angle: number; span: number; dist: number; isWest?: boolean }> = [
      { angle: 0, span: w, dist: d / 2 },
      { angle: Math.PI, span: w, dist: d / 2 },
      { angle: Math.PI / 2, span: d, dist: w / 2 },
      { angle: -Math.PI / 2, span: d, dist: w / 2, isWest: true },
    ];
    for (const side of sides) {
      if (skipWestCenter && side.isWest) continue;
      const posts = Math.max(4, Math.round(side.span / 0.38));
      for (let i = 0; i <= posts; i++) {
        const t = i / posts - 0.5;
        const px = t * side.span;
        rails.push(box(0.026, h, 0.028, px, yBase + h / 2, side.dist).rotateY(side.angle).translate(cx, 0, 0));
        if (i === 0 || i === posts || i === Math.floor(posts / 2)) {
          // Giboshi onion-bud post finial
          const f = lathe(
            [[0.020, 0], [0.028, 0.022], [0.022, 0.045], [0.005, 0.068]],
            px,
            yBase + h,
            side.dist,
            10,
          )
            .rotateY(side.angle)
            .translate(cx, 0, 0);
          finials.push(f);
        }
      }
      // Upper rounded handrail & mid bar
      rails.push(
        box(side.span + 0.05, 0.028, 0.046, 0, yBase + h, side.dist).rotateY(side.angle).translate(cx, 0, 0),
        box(side.span + 0.02, 0.018, 0.028, 0, yBase + h * 0.52, side.dist).rotateY(side.angle).translate(cx, 0, 0),
      );
    }
    bunch(ctx, railMat, rails, layer, lift);
    if (finials.length) bunch(ctx, finialMat, finials, layer, lift, 'accent');
  };

  // === 1ST FLOOR: Hōsui-in (法水院 · Shinden-zukuri: white plaster + unpainted dark wood) ===
  const f1W = 2.86;
  const f1D = 2.24;
  const f1Y = deckY + 0.075; // 0.375
  const f1H = 0.86;
  const f1Plaster: THREE.BufferGeometry[] = [];
  const f1Timber: THREE.BufferGeometry[] = [];
  const f1Openings: THREE.BufferGeometry[] = [];

  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const w = side % 2 === 0 ? f1W : f1D;
    const d = side % 2 === 0 ? f1D : f1W;
    const bays = side % 2 === 0 ? 5 : 4;
    const bayW = w / bays;
    const faceZ = d / 2;
    const place = (g: THREE.BufferGeometry) => g.rotateY(a).translate(deckX, 0, 0);

    for (let i = 0; i < bays; i++) {
      const bx = -w / 2 + (i + 0.5) * bayW;
      const isCornerBay = i === 0 || i === bays - 1;
      // Timber posts at bay boundaries
      f1Timber.push(place(box(0.064, f1H, 0.076, -w / 2 + i * bayW, f1Y + f1H / 2, faceZ)));
      if (isCornerBay) {
        // White plaster wall with upper transom strip
        f1Plaster.push(place(box(bayW - 0.04, f1H - 0.06, 0.06, bx, f1Y + f1H / 2, faceZ - 0.01)));
      } else {
        // Shitomido (蔀戸) dark lattice shutters & recessed open interior
        f1Openings.push(place(box(bayW - 0.06, f1H * 0.74, 0.025, bx, f1Y + f1H * 0.44, faceZ - 0.04)));
        f1Plaster.push(place(box(bayW, f1H * 0.22, 0.06, bx, f1Y + f1H * 0.89, faceZ - 0.01)));
        // Fine Shitomido dark wood lattice grid
        for (let m = -2; m <= 2; m++) {
          f1Timber.push(place(box(0.016, f1H * 0.72, 0.032, bx + m * (bayW * 0.18), f1Y + f1H * 0.44, faceZ)));
        }
        for (let r = 0; r < 4; r++) {
          f1Timber.push(place(box(bayW - 0.06, 0.016, 0.032, bx, f1Y + 0.14 + r * 0.17, faceZ)));
        }
      }
    }
    f1Timber.push(
      place(box(0.064, f1H, 0.076, w / 2, f1Y + f1H / 2, faceZ)),
      place(box(w + 0.06, 0.055, 0.088, 0, f1Y + f1H - 0.02, faceZ + 0.01)),
      place(box(w + 0.06, 0.045, 0.085, 0, f1Y + 0.02, faceZ + 0.01)),
    );
  }
  bunch(ctx, plasterMat, f1Plaster, 'structure', [0, 0.28, 0]);
  bunch(ctx, timberMat, f1Timber, 'structure', [0, 0.28, 0]);
  bunch(ctx, interiorGlowMat, f1Openings, 'structure', [0, 0.28, 0], 'recess');
  buildVerandaRailing(deckX, 3.24, 2.60, f1Y, 0.20, timberMat, goldTrimMat, 'structure', [0, 0.28, 0], true);

  // === WEST CANTILEVERED OPEN-AIR SŌSEI (漱清) FISHING/VIEWING DECK ===
  // Projects cleanly off the West (-X) side over the pond, with open railing & graceful curved low shingle roof
  const soseiX = -1.96;
  const soseiW = 1.06;
  const soseiD = 1.24;
  const soseiTimber: THREE.BufferGeometry[] = [
    box(soseiW, 0.075, soseiD, soseiX, deckY, 0.18),
    // Support stilts descending into the pond
    cylinder(0.042, 0.042, 0.32, soseiX - 0.44, 0, 0.18 - 0.52, 10),
    cylinder(0.042, 0.042, 0.32, soseiX - 0.44, 0, 0.18 + 0.52, 10),
    // Slender open-air corner posts supporting the low overhanging Sōsei eave
    box(0.058, 0.80, 0.058, soseiX - 0.44, f1Y + 0.40, 0.18 - 0.52),
    box(0.058, 0.80, 0.058, soseiX - 0.44, f1Y + 0.40, 0.18 + 0.52),
    box(0.058, 0.80, 0.058, soseiX + 0.36, f1Y + 0.40, 0.18 - 0.52),
    box(0.058, 0.80, 0.058, soseiX + 0.36, f1Y + 0.40, 0.18 + 0.52),
    // Open railing around 3 water sides
    box(soseiW, 0.025, 0.036, soseiX, f1Y + 0.20, 0.18 - 0.56),
    box(soseiW, 0.025, 0.036, soseiX, f1Y + 0.20, 0.18 + 0.56),
    box(0.036, 0.025, soseiD, soseiX - 0.48, f1Y + 0.20, 0.18),
  ];
  bunch(ctx, timberMat, soseiTimber, 'structure', [-0.55, 0.25, 0]);
  // Graceful low curved shingle hip-gable extension roof for Sōsei
  const soseiRoofPts: Plan[] = [
    [-0.68, 0],
    [-0.25, 0.12],
    [0.0, 0.24],
    [0.25, 0.12],
    [0.68, 0],
  ];
  const soseiRoofGeo = relief(soseiRoofPts, soseiW + 0.34)
    .rotateY(Math.PI / 2)
    .translate(soseiX - soseiW / 2 - 0.22, f1Y + 0.78, 0.18);
  bunch(ctx, roofMat, [soseiRoofGeo], 'facade', [-0.55, 0.62, 0]);

  // Helper: Sweeping concave Japanese kokera-buki (柿葺) hipped / pyramidal shingle roof with dramatic upturned corners
  const buildShingleRoof = (
    w: number,
    d: number,
    ridgeW: number,
    rise: number,
    yBase: number,
    liftY: number,
    cornerLift = 0.11,
  ) => {
    const rings = 14;
    const segs = 20;
    const vertices: number[] = [];
    const indices: number[] = [];
    const hipRidges: THREE.BufferGeometry[] = [];
    const courseLines: THREE.BufferGeometry[] = [];

    const corners: Plan[] = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ];
    for (let side = 0; side < 4; side++) {
      const a = corners[side];
      const b = corners[(side + 1) % 4];
      const baseIdx = vertices.length / 3;
      const cornerCurve: THREE.Vector3[] = [];

      for (let row = 0; row <= rings; row++) {
        const t = Math.min(row / rings, 0.999);
        for (let col = 0; col <= segs; col++) {
          const u = col / segs;
          const xEdge = THREE.MathUtils.lerp(a[0], b[0], u);
          const zEdge = THREE.MathUtils.lerp(a[1], b[1], u);
          const xTop = Math.sign(a[0]) * ridgeW * 0.5 * (1 - u) + Math.sign(b[0]) * ridgeW * 0.5 * u;
          const x = THREE.MathUtils.lerp(xEdge, xTop, t);
          const z = zEdge * (1 - t);
          // Smooth concave sweep + upturned corner flying eaves (反り)
          const edgeCornerFactor = Math.pow(Math.abs(u * 2 - 1), 3.2);
          const h = rise * Math.pow(t, 1.55) + cornerLift * edgeCornerFactor * Math.pow(1 - t, 1.4);
          vertices.push(x, h, z);

          if (row % 3 === 0 && row < rings && col > 0) {
            const prev = vertices.length - 6;
            courseLines.push(bar([vertices[prev], vertices[prev + 1] + 0.004, vertices[prev + 2]], [x, h + 0.004, z], 0.007));
          }
          if (col === 0) cornerCurve.push(new THREE.Vector3(x, h + 0.022, z));
          if (row === rings || col === segs) continue;
          const n = baseIdx + row * (segs + 1) + col;
          indices.push(n, n + segs + 1, n + 1, n + 1, n + segs + 1, n + segs + 2);
        }
      }
      hipRidges.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cornerCurve), 16, 0.028, 6));
    }

    const shell = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    shell.setIndex(indices);
    shell.computeVertexNormals();
    const placement = {
      pos: [deckX, yBase, 0] as [number, number, number],
      layer: 'crown' as const,
      explode: [0, liftY, 0] as [number, number, number],
    };
    ctx.addPart(ctx.geo(shell), roofMat, placement);
    ctx.addPart(mergeParts(ctx, [...hipRidges, ...courseLines]), ridgeMat, placement);
    // Warm timber eave soffit & rafter trim underneath
    ctx.addPart(ctx.geo(box(w * 0.94, 0.052, d * 0.94, 0, -0.028, 0)), timberMat, placement);
  };

  // Roof 1 (Broad sweeping eave skirt above 1st floor)
  const r1Y = f1Y + f1H - 0.02; // 1.215
  buildShingleRoof(3.96, 3.30, 1.40, 0.42, r1Y, 0.68, 0.115);

  // === 2ND FLOOR: Chōondō (潮音洞 · Buke-zukuri: FULL GOLD LEAF, matching broad proportions!) ===
  const f2W = 2.66;
  const f2D = 2.08;
  const f2Y = r1Y + 0.34; // 1.555
  const f2H = 0.80;
  // Golden wrap-around veranda floor projecting over Roof 1
  bunch(ctx, goldTrimMat, [box(3.04, 0.06, 2.46, deckX, f2Y - 0.01, 0)], 'facade', [0, 1.04, 0], 'accent');
  buildVerandaRailing(deckX, 2.98, 2.40, f2Y + 0.02, 0.21, goldMat, goldTrimMat, 'facade', [0, 1.06, 0]);

  const f2Gold: THREE.BufferGeometry[] = [];
  const f2Trim: THREE.BufferGeometry[] = [];
  const f2Inset: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const w = side % 2 === 0 ? f2W : f2D;
    const d = side % 2 === 0 ? f2D : f2W;
    const bays = side % 2 === 0 ? 5 : 4;
    const bayW = w / bays;
    const faceZ = d / 2;
    const place = (g: THREE.BufferGeometry) => g.rotateY(a).translate(deckX, 0, 0);

    for (let i = 0; i < bays; i++) {
      const bx = -w / 2 + (i + 0.5) * bayW;
      f2Trim.push(place(box(0.062, f2H, 0.072, -w / 2 + i * bayW, f2Y + f2H / 2, faceZ)));
      const hasOpening = i >= 1 && i <= bays - 2;
      if (hasOpening) {
        f2Gold.push(
          place(box(bayW, f2H * 0.22, 0.065, bx, f2Y + f2H * 0.89, faceZ - 0.01)),
          place(box(bayW, f2H * 0.22, 0.065, bx, f2Y + f2H * 0.11, faceZ - 0.01)),
        );
        f2Inset.push(place(box(bayW * 0.78, f2H * 0.56, 0.025, bx, f2Y + f2H * 0.50, faceZ - 0.03)));
        // Gold-framed sliding lattice bars
        for (let m = -1; m <= 1; m++) {
          f2Trim.push(place(box(0.022, f2H * 0.56, 0.036, bx + m * bayW * 0.24, f2Y + f2H * 0.50, faceZ + 0.008)));
        }
        f2Trim.push(place(box(bayW * 0.78, 0.022, 0.036, bx, f2Y + f2H * 0.50, faceZ + 0.008)));
      } else {
        // Solid gleaming gold-leaf panel wall
        f2Gold.push(place(box(bayW - 0.02, f2H - 0.04, 0.065, bx, f2Y + f2H / 2, faceZ - 0.01)));
      }
    }
    f2Trim.push(
      place(box(0.062, f2H, 0.072, w / 2, f2Y + f2H / 2, faceZ)),
      place(box(w + 0.08, 0.055, 0.09, 0, f2Y + f2H - 0.02, faceZ + 0.01)),
    );
  }
  bunch(ctx, goldMat, f2Gold, 'facade', [0, 1.12, 0], 'accent');
  bunch(ctx, goldTrimMat, f2Trim, 'facade', [0, 1.12, 0], 'accent');
  bunch(ctx, interiorGlowMat, f2Inset, 'facade', [0, 1.12, 0], 'recess');

  // Roof 2 (Broad eave skirt above 2nd floor)
  const r2Y = f2Y + f2H - 0.02; // 2.335
  buildShingleRoof(3.62, 3.04, 0.92, 0.44, r2Y, 1.52, 0.12);

  // === 3RD FLOOR: Kukyōchō (究竟頂 · Zen Karayō: compact gilded SQUARE with iconic Katōmado 花頭窓!) ===
  const f3S = 1.48;
  const f3Y = r2Y + 0.34; // 2.675
  const f3H = 0.74;
  bunch(ctx, goldTrimMat, [box(1.86, 0.055, 1.86, deckX, f3Y - 0.01, 0)], 'crown', [0, 1.88, 0], 'accent');
  buildVerandaRailing(deckX, 1.80, 1.80, f3Y + 0.02, 0.19, goldMat, goldTrimMat, 'crown', [0, 1.90, 0]);

  const f3GoldWall: THREE.BufferGeometry[] = [];
  const f3Frames: THREE.BufferGeometry[] = [];
  const f3Recess: THREE.BufferGeometry[] = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const faceZ = f3S / 2;
    const place = (g: THREE.BufferGeometry) => g.rotateY(a).translate(deckX, 0, 0);

    // 3 bays per facade: central Katōmado arched doorway + 2 flanking bell-shaped Katōmado Zen windows!
    const bayPositions = [-0.46, 0, 0.46];
    for (const [bi, bx] of bayPositions.entries()) {
      const winW = bi === 1 ? 0.36 : 0.30;
      const winH = bi === 1 ? 0.56 : 0.48;
      const winY = bi === 1 ? f3Y + 0.06 : f3Y + 0.14;
      const outerRect: Plan[] = [
        [bx - 0.24, f3Y],
        [bx + 0.24, f3Y],
        [bx + 0.24, f3Y + f3H],
        [bx - 0.24, f3Y + f3H],
      ];
      const innerBell = katomadoArch(winW, winH, winY, bx);
      // Gilded wall with genuine cusped bell-arch cutout!
      f3GoldWall.push(place(frameWithHole(outerRect, innerBell, 0.065).translate(0, 0, faceZ - 0.055)));
      // Raised golden bell-arch molding rim
      const outerRim = katomadoArch(winW + 0.055, winH + 0.045, winY - 0.02, bx);
      f3Frames.push(place(frameWithHole(outerRim, innerBell, 0.025).translate(0, 0, faceZ + 0.004)));
      // Dark lacquered interior recess + delicate Zen lattice mullions
      f3Recess.push(place(relief(innerBell, 0.02).translate(0, 0, faceZ - 0.065)));
      f3Frames.push(
        place(box(0.016, winH * 0.82, 0.024, bx, winY + winH * 0.42, faceZ - 0.01)),
        place(box(winW * 0.80, 0.016, 0.024, bx, winY + winH * 0.45, faceZ - 0.01)),
      );
    }
    // Corner golden posts & upper cornice
    for (const cx of [-f3S / 2, f3S / 2]) {
      f3Frames.push(place(box(0.064, f3H, 0.070, cx, f3Y + f3H / 2, faceZ)));
    }
    f3Frames.push(place(box(f3S + 0.08, 0.052, 0.085, 0, f3Y + f3H - 0.02, faceZ + 0.01)));
  }
  bunch(ctx, goldMat, f3GoldWall, 'crown', [0, 1.94, 0], 'accent');
  bunch(ctx, goldTrimMat, f3Frames, 'crown', [0, 1.94, 0], 'accent');
  bunch(ctx, darkLacquerMat, f3Recess, 'crown', [0, 1.94, 0], 'recess');

  // Roof 3: Iconic tall concave pyramidal Hōgyō-zukuri (宝形造) shingle roof
  const r3Y = f3Y + f3H - 0.02; // 3.395
  const r3Rise = 0.82;
  buildShingleRoof(2.58, 2.58, 0.04, r3Rise, r3Y, 2.38, 0.14);

  // === GILDED LOTUS PEDESTAL (露盤/宝珠) + TRUE 3D SCULPTED GOLDEN PHOENIX (鳳凰) ===
  const apexY = r3Y + r3Rise - 0.02; // 4.195
  const phoenixParts: THREE.BufferGeometry[] = [
    // Square bronze-gold Roban pedestal + lotus jewel finial
    box(0.24, 0.065, 0.24, deckX, apexY + 0.03, 0),
    lathe(
      [[0.10, 0], [0.115, 0.045], [0.068, 0.105], [0.095, 0.155], [0.038, 0.21]],
      deckX,
      apexY + 0.06,
      0,
      20,
    ),
    // Sculpted 3D Phoenix body (teardrop torso facing South +Z)
    new THREE.SphereGeometry(0.068, 14, 10).scale(0.85, 0.92, 1.55).translate(deckX, apexY + 0.34, 0.01),
    // Graceful S-curved neck & head facing forward (+Z)
    bar([deckX, apexY + 0.36, 0.08], [deckX, apexY + 0.49, 0.13], 0.034, 0.034),
    bar([deckX, apexY + 0.48, 0.13], [deckX, apexY + 0.56, 0.11], 0.030, 0.030),
    new THREE.SphereGeometry(0.034, 10, 8).translate(deckX, apexY + 0.57, 0.125),
    // Beak & imperial head crest
    bar([deckX, apexY + 0.565, 0.145], [deckX, apexY + 0.545, 0.20], 0.016, 0.016),
    bar([deckX, apexY + 0.585, 0.115], [deckX, apexY + 0.635, 0.075], 0.014, 0.022),
  ];
  // Two outspread, uplifted 3D wings (Left & Right) with layered primary feathers
  for (const sign of [-1, 1]) {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.14, 0.12, 0.27, 0.22);
    wingShape.quadraticCurveTo(0.24, 0.08, 0.19, -0.02);
    wingShape.quadraticCurveTo(0.10, -0.04, 0, -0.03);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: 2,
    });
    if (sign === -1) wingGeo.scale(-1, 1, 1);
    wingGeo
      .rotateY(sign * -0.42)
      .rotateX(-0.18)
      .translate(deckX + sign * 0.04, apexY + 0.36, 0.02);
    phoenixParts.push(wingGeo);
  }
  // Flowing arched tail plumes sweeping upward behind (-Z)
  for (const [tx, ty, tz] of [
    [0, 0.56, -0.24],
    [-0.06, 0.50, -0.22],
    [0.06, 0.50, -0.22],
  ]) {
    phoenixParts.push(
      bar([deckX, apexY + 0.34, -0.06], [deckX + tx * 0.5, apexY + 0.42, tz * 0.55], 0.020, 0.016),
      bar([deckX + tx * 0.5, apexY + 0.42, tz * 0.55], [deckX + tx, apexY + ty, tz], 0.016, 0.012),
    );
  }
  bunch(ctx, goldMat, phoenixParts, 'crown', [0, 2.86, 0], 'accent');
}

export function buildArchitectureModel(id: LandmarkId): BuiltArchitecture {
  const ctx = new ArchitectureBuilderContext(id === 'temple-of-heaven' || id === 'kinkaku-ji');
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
    case 'kinkaku-ji':
      buildKinkakuJi(ctx);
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
  }
  return ctx.finalize();
}
