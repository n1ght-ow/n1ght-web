import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LandmarkId } from '../../data/landmarks';
import { bar, box, bunch, lathe } from './architecturalGeometry';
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
 * 01. TEMPLE OF HEAVEN (天坛祈年殿)
 * ============================================================================ */
function buildTempleOfHeaven(ctx: ArchitectureBuilderContext) {
  const marbleMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.72, metalness: 0.04 }),
  );
  const marbleTrimMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0xbcb3a3, roughness: 0.78, metalness: 0.06 }),
  );
  const crimsonMat = ctx.mat(
    new THREE.MeshStandardMaterial({ color: 0x862a22, roughness: 0.53, metalness: 0.04 }),
  );
  const blueTileMat = ctx.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x193c70,
      roughness: 0.36,
      clearcoat: 0.42,
      clearcoatRoughness: 0.29,
    }),
  );
  const goldMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0xdfb14c,
        roughness: 0.2,
        metalness: 0.9,
      }),
    ),
    0xf5c85c,
    0.8,
    0.05,
  );
  const warmGlowMat = ctx.registerNightGlow(
    ctx.mat(
      new THREE.MeshStandardMaterial({
        color: 0x4b2416,
        roughness: 0.5,
        metalness: 0.1,
      }),
    ),
    0xffb95a,
    1.6,
    0.05,
  );
  const blueRelief = ctx.mat(new THREE.MeshStandardMaterial({ color: 0x254d5d, roughness: 0.65 }));

  // Three-tiered circular white marble altar (祈谷坛)
  const tiers = [
    { r: 5.19, h: 0.20, y: 0.10 },
    { r: 4.56, h: 0.20, y: 0.30 },
    { r: 3.92, h: 0.20, y: 0.50 },
  ];
  tiers.forEach((tier, idx) => {
    ctx.addPart(
      ctx.geo(new THREE.CylinderGeometry(tier.r, tier.r + 0.08, tier.h, 48)),
      idx % 2 === 0 ? marbleMat : marbleTrimMat,
      { pos: [0, tier.y, 0], layer: 'foundation', explode: [0, -0.35 + idx * 0.12, 0] },
    );
    const railing = [];
    for (let side = 0; side < 4; side++) {
      const opening = Math.asin(0.40 / (tier.r - 0.07));
      const angle = side * Math.PI / 2 + opening;
      for (const height of [0.065, 0.18]) {
        const rail = new THREE.TorusGeometry(tier.r - 0.07, 0.022, 5, 22, Math.PI / 2 - 2 * opening);
        rail.rotateZ(angle);
        rail.rotateX(Math.PI / 2);
        rail.translate(0, height, 0);
        railing.push(rail);
      }
    }
    ctx.addPart(mergeParts(ctx, railing), marbleTrimMat, {
      pos: [0, tier.y + tier.h * 0.5, 0],
      layer: 'foundation',
      explode: [0, -0.2 + idx * 0.14, 0],
    });
    const balustrades = [];
    const bays = 11 - idx;
    const r = tier.r - 0.07;
    const y = tier.y + tier.h * 0.5;
    const gap = Math.asin(0.40 / r);
    for (let side = 0; side < 4; side++) {
      const sweep = Math.PI / 2 - 2 * gap;
      for (let bay = 0; bay <= bays; bay++) {
        const a = side * Math.PI / 2 + gap + sweep * bay / bays;
        const x = r * Math.sin(a), z = r * Math.cos(a);
        balustrades.push(box(0.058, 0.22, 0.067, 0, y + 0.11, r).rotateY(a),
          lathe([[0.036, 0], [0.044, 0.021], [0.028, 0.052], [0.006, 0.067]], x, y + 0.22, z, 8));
        if (bay < bays) {
          const mid = a + sweep / (2 * bays);
          balustrades.push(box(2 * r * Math.sin(sweep / (2 * bays)), 0.095, 0.034, 0, y + 0.108, r - 0.007).rotateY(mid));
        }
      }
    }
    bunch(ctx, marbleMat, balustrades, 'foundation', [0, -0.2 + idx * 0.14, 0]);
  });

  // Four cardinal ceremonial marble stairways
  const treads = tiers.flatMap((tier) => Array.from({ length: 6 }, (_, i) => {
    const h = (i + 1) * tier.h / 6;
    return box(0.78, h, 0.083, 0, tier.y - tier.h / 2 + h / 2, tier.r + 0.445 - i * 0.082);
  }));
  const stairGeo = mergeParts(ctx, treads);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.addPart(stairGeo, marbleMat, {
      rot: [0, -a + Math.PI / 2, 0],
      layer: 'foundation',
      explode: [Math.cos(a) * 0.55, -0.25, Math.sin(a) * 0.55],
    });
  }

  // Outer colonnade, recessed window panels and painted eave brackets.
  const firstHallPart = ctx.root.children.length;
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1.62, 1.66, 1.32, 48, 1, true)),
    warmGlowMat,
    { pos: [0, 1.68, 0], layer: 'structure', explode: [0, 0.35, 0], maquetteRole: 'dark' },
  );
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1.94, 1.94, 0.21, 64)),
    blueRelief,
    { pos: [0, 2.28, 0], layer: 'facade', explode: [0, 0.72, 0], maquetteRole: 'accent' },
  );

  const colGeo = ctx.geo(new THREE.CylinderGeometry(0.065, 0.072, 1.32, 12));
  for (const [count, radius, height, lift] of [[12, 1.24, 2.32, 0.80], [4, 0.56, 3.24, 1.28]]) {
    const pillars = [];
    for (let i = 0; i < count; i++) {
      const a = (i + 0.5) * Math.PI * 2 / count;
      pillars.push(new THREE.CylinderGeometry(0.06, 0.072, height, 12)
        .translate(radius * Math.cos(a), 1.02 + height / 2, radius * Math.sin(a)));
    }
    bunch(ctx, crimsonMat, pillars, 'structure', [0, lift, 0]);
  }
  const lattice = [];
  const brackets = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.addPart(colGeo, crimsonMat, {
      pos: [Math.cos(a) * 1.88, 1.68, Math.sin(a) * 1.88],
      layer: 'structure',
      explode: [Math.cos(a) * 0.42, 0.45, Math.sin(a) * 0.42],
    });
    const panelAngle = a + Math.PI / 12;
    for (let bar = -4; bar <= 4; bar++) {
      lattice.push(new THREE.BoxGeometry(0.018, 0.91, 0.043)
        .translate(bar * 0.083, 0, 1.63).rotateY(panelAngle));
    }
    for (let bar = -3; bar <= 3; bar++) {
      lattice.push(new THREE.BoxGeometry(0.68, 0.019, 0.041)
        .translate(0, bar * 0.13, 1.64).rotateY(panelAngle));
    }
    for (const angle of [a, panelAngle]) {
      brackets.push(new THREE.BoxGeometry(0.09, 0.20, 0.32)
        .translate(0, 0, 1.97).rotateY(angle));
      brackets.push(new THREE.BoxGeometry(0.17, 0.065, 0.36)
        .translate(0, 0.06, 2.02).rotateY(angle));
    }
  }
  ctx.addPart(mergeParts(ctx, lattice), crimsonMat, {
    pos: [0, 1.66, 0], layer: 'facade', explode: [0, 0.58, 0],
  });
  ctx.addPart(mergeParts(ctx, brackets), blueRelief, {
    pos: [0, 2.23, 0], layer: 'facade', explode: [0, 0.76, 0],
  });

  // Triple-eaved curved deep cobalt-blue glazed roofs (LatheGeometry)
  const makeCurvedRoof = (
    rBottom: number,
    rTop: number,
    height: number,
    yBase: number,
    explodeY: number,
  ) => {
    const pts: THREE.Vector2[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = THREE.MathUtils.lerp(rBottom, rTop, t);
      // Graceful concave traditional Chinese roof curve
      const curveY = Math.pow(t, 1.45) * height;
      pts.push(new THREE.Vector2(r, curveY));
    }
    const roofGeo = ctx.geo(new THREE.LatheGeometry(pts, 96));
    ctx.addPart(roofGeo, blueTileMat, {
      pos: [0, yBase, 0],
      layer: 'crown',
      explode: [0, explodeY, 0],
      wireRole: 'accent',
    });

    const tiles = [];
    const tileCount = Math.round(rBottom * 49);
    for (let i = 0; i < tileCount; i++) {
      const a = i / tileCount * Math.PI * 2;
      const path = new THREE.CatmullRomCurve3(pts.map((p) =>
        new THREE.Vector3(Math.sin(a) * p.x, p.y + 0.008, Math.cos(a) * p.x),
      ));
      tiles.push(new THREE.TubeGeometry(path, 10, 0.018, 4));
    }
    ctx.addPart(mergeParts(ctx, tiles), blueTileMat, {
      pos: [0, yBase, 0], layer: 'crown', explode: [0, explodeY, 0],
    });
    // Glazed tile ends and painted fascia under the eave.
    ctx.addPart(
      ctx.geo(new THREE.TorusGeometry(rBottom - 0.02, 0.042, 8, 96)),
      blueTileMat,
      {
        pos: [0, yBase + 0.02, 0],
        rot: [Math.PI / 2, 0, 0],
        layer: 'crown',
        explode: [0, explodeY, 0],
      },
    );
  };

  makeCurvedRoof(2.58, 1.56, 0.68, 2.28, 1.05);
  // Second drum
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(1.42, 1.45, 0.56, 32)),
    crimsonMat,
    { pos: [0, 3.16, 0], layer: 'facade', explode: [0, 1.45, 0] },
  );
  makeCurvedRoof(2.06, 1.06, 0.66, 3.36, 1.85);
  // Third drum
  ctx.addPart(
    ctx.geo(new THREE.CylinderGeometry(0.95, 0.98, 0.44, 32)),
    crimsonMat,
    { pos: [0, 4.12, 0], layer: 'facade', explode: [0, 2.25, 0] },
  );
  makeCurvedRoof(1.52, 0.12, 0.88, 4.26, 2.65);

  // Painted architraves and bracket blocks occupy the exposed drums between roofs.
  const paintedGold = ctx.mat(new THREE.MeshStandardMaterial({ color: 0xc39345, roughness: 0.55 }));
  for (const [r, y, count, lift] of [[1.44, 3.16, 24, 1.45], [0.97, 4.12, 16, 2.25]]) {
    const beams = [], paint = [];
    const bay = 2 * r * Math.tan(Math.PI / count);
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count;
      beams.push(box(bay, 0.19, 0.045, 0, y, r).rotateY(a),
        box(0.08, 0.12, 0.16, bay / 2, y + 0.106, r + 0.034).rotateY(a));
      for (const sign of [-1, 1]) {
        paint.push(box(bay, 0.015, 0.018, 0, y + sign * 0.084, r + 0.026).rotateY(a),
          bar([sign * bay * 0.33, y, r + 0.029], [0, y + 0.054, r + 0.029], 0.015).rotateY(a),
          bar([sign * bay * 0.33, y, r + 0.029], [0, y - 0.054, r + 0.029], 0.015).rotateY(a));
      }
    }
    bunch(ctx, blueRelief, beams, 'facade', [0, lift, 0]);
    bunch(ctx, paintedGold, paint, 'facade', [0, lift, 0]);
  }

  // Gilded Finial (宝顶)
  ctx.addPart(
    ctx.geo(new THREE.SphereGeometry(0.16, 16, 12)),
    goldMat,
    { pos: [0, 5.2, 0], layer: 'crown', explode: [0, 3.15, 0], maquetteRole: 'accent' },
  );
  ctx.addPart(
    ctx.geo(new THREE.SphereGeometry(0.09, 18, 14)),
    goldMat,
    { pos: [0, 5.36, 0], layer: 'crown', explode: [0, 3.35, 0], maquetteRole: 'accent' },
  );
  const hall = new THREE.Group();
  hall.position.y = -0.42; // Place the hall floor on the 5.2 m upper terrace.
  hall.add(...ctx.root.children.slice(firstHallPart));
  ctx.root.add(hall);
}

/* ============================================================================
 * 09. KINKAKU-JI (金阁寺 · 鹿苑寺舍利殿)
 * ============================================================================ */
function buildKinkakuJi(ctx: ArchitectureBuilderContext) {
  const material = (color: number, roughness = 0.69, metalness = 0) =>
    ctx.mat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  const stone = material(0x6d6a60, 0.92);
  const plaster = material(0xe0d6bf);
  const timber = material(0x433025);
  const roof = material(0x38342b, 0.87);
  const ridge = material(0x252821, 0.81);
  const gold = material(0xc7a052, 0.47, 0.63);
  const goldTrim = material(0xa88037, 0.45, 0.6);
  const inset = ctx.registerNightGlow(material(0x221f15), 0xf0b46b, 0.29, 0);
  const pond = ctx.mat(new THREE.MeshPhysicalMaterial({
    color: 0x263a32,
    roughness: 0.27,
    metalness: 0.12,
    clearcoat: 0.47,
  }));
  surfaceGrain(pond, 0.42, 4.1);

  const shore = new THREE.Shape();
  for (let i = 0; i < 96; i++) {
    const a = i * Math.PI / 48;
    const r = 1 + 0.035 * Math.sin(4 * a) + 0.023 * Math.cos(7 * a);
    if (i === 0) shore.moveTo(r * 3.65, 0);
    else shore.lineTo(r * 3.65 * Math.cos(a), r * 2.95 * Math.sin(a));
  }
  const water = ctx.geo(new THREE.ShapeGeometry(shore).rotateX(-Math.PI / 2));
  ctx.addPart(water, pond, { pos: [-0.25, 0.01, 0.22], layer: 'foundation', explode: [0, -0.37, 0] });

  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z);

  const stones = [];
  for (let i = 0; i < 43; i++) {
    const a = i * 2.399963;
    const r = 0.8 + 0.19 * Math.sin(i * 11.2);
    stones.push(new THREE.DodecahedronGeometry(0.12 + 0.095 * (i % 5) / 4, 1)
      .scale(1.4, 0.74, 0.9).rotateY(a).translate(Math.cos(a) * r * 1.93, 0.11, Math.sin(a) * r * 1.55));
  }
  ctx.addPart(mergeParts(ctx, stones), stone, { layer: 'foundation', explode: [0, -0.23, 0] });
  ctx.addPart(ctx.geo(box(3.42, 0.19, 2.96, 0.08, 0.15, 0)), stone, { layer: 'foundation' });
  ctx.addPart(ctx.geo(box(3.18, 0.11, 2.78, 0.08, 0.32, 0)), timber, { layer: 'foundation' });

  // Recessed openings, timber posts and railings on all four elevations.
  const storey = (w: number, d: number, y: number, h: number, finish: THREE.Material, trim: THREE.Material, layer: ArchLayer, lift: number) => {
    const body = [];
    const openings = [];
    const frames = [];
    for (let side = 0; side < 4; side++) {
      const angle = side * Math.PI / 2;
      const width = side % 2 === 0 ? w : d;
      const depth = side % 2 === 0 ? d : w;
      const count = width > 2 ? 4 : 2;
      const bay = width / count;
      const face = depth / 2;
      for (let i = 0; i < count; i++) {
        const x = -width / 2 + bay * (i + 0.5);
        const panel = bay * 0.72;
        const windowHeight = h * 0.57;
        openings.push(box(panel, windowHeight, 0.018, x, -h * 0.025, face - 0.012).rotateY(angle));
        body.push(box(bay, h * 0.23, 0.09, x, h * 0.385, face).rotateY(angle));
        body.push(box(bay, h * 0.23, 0.09, x, -h * 0.385, face).rotateY(angle));
        for (const offset of [-panel * 0.5, 0, panel * 0.5]) {
          frames.push(box(0.035, windowHeight, 0.047, x + offset, -h * 0.025, face + 0.025).rotateY(angle));
        }
        for (const offset of [-1, 0, 1]) {
          frames.push(box(panel, 0.024, 0.043, x, offset * windowHeight * 0.32, face + 0.024).rotateY(angle));
        }
        frames.push(box(0.068, h, 0.095, x - bay * 0.5, 0, face + 0.024).rotateY(angle));
      }
      frames.push(box(width + 0.028, 0.051, 0.075, 0, h * 0.47, face + 0.035).rotateY(angle));
      frames.push(box(width + 0.028, 0.051, 0.075, 0, -h * 0.47, face + 0.035).rotateY(angle));
    }
    const placement = { pos: [0.08, y, 0] as [number, number, number], layer, explode: [0, lift, 0] as [number, number, number] };
    ctx.addPart(mergeParts(ctx, body), finish, placement);
    ctx.addPart(mergeParts(ctx, openings), inset, placement);
    ctx.addPart(mergeParts(ctx, frames), trim, placement);
  };
  storey(2.93, 2.49, 0.82, 0.91, plaster, timber, 'structure', 0.30);
  storey(2.30, 1.95, 1.97, 0.84, gold, goldTrim, 'facade', 1.12);
  storey(1.37, 1.42, 3.00, 0.70, gold, goldTrim, 'crown', 1.92);

  const railings = [];
  for (const angle of [0, Math.PI / 2, Math.PI, 1.5 * Math.PI]) {
    const isSide = Math.abs(Math.cos(angle)) < 0.5;
    const w = isSide ? 2.36 : 2.76;
    const z = isSide ? 1.37 : 1.18;
    for (let i = 0; i <= 9; i++) {
      railings.push(box(0.024, 0.21, 0.027, w * (i / 9 - 0.5), 0, z).rotateY(angle));
    }
    railings.push(box(w, 0.027, 0.048, 0, 0.098, z).rotateY(angle));
  }
  ctx.addPart(mergeParts(ctx, railings), goldTrim, { pos: [0.08, 1.68, 0], layer: 'facade', explode: [0, 1.08, 0] });

  // Curved shingle planes rise to a hip ridge, with uplift along each eave.
  const roofTier = (w: number, d: number, ridgeWidth: number, rise: number, y: number, lift: number) => {
    const rings = 15;
    const segments = 22;
    const vertices: number[] = [];
    const indices: number[] = [];
    const seams = [];
    const shingleEdges = [];
    for (let side = 0; side < 4; side++) {
      const points = [
        [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2],
      ];
      const [a, b] = [points[side], points[(side + 1) % 4]];
      const base = vertices.length / 3;
      const cornerPath = [];
      for (let row = 0; row <= rings; row++) {
        const t = Math.min(row / rings, 0.999);
        for (let col = 0; col <= segments; col++) {
          const u = col / segments;
          const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(a[0], b[0], u), Math.sign(a[0]) * ridgeWidth * 0.5 * (1-u) + Math.sign(b[0]) * ridgeWidth * 0.5 * u, t);
          const z = THREE.MathUtils.lerp(a[1], b[1], u) * (1 - t);
          const h = rise * Math.pow(t, 1.67) + Math.pow(Math.abs(u * 2 - 1), 4) * 0.087 * (1 - t);
          vertices.push(x, h, z);
          if (row % 2 === 0 && row < rings && col > 0) {
            const prev = vertices.length - 6;
            shingleEdges.push(bar([vertices[prev], vertices[prev + 1], vertices[prev + 2]], [x, h, z], 0.007));
          }
          if (col === 0) cornerPath.push(new THREE.Vector3(x, h + 0.025, z));
          if (row === rings || col === segments) continue;
          const n = base + row * (segments + 1) + col;
          indices.push(n, n + segments + 1, n + 1, n + 1, n + segments + 1, n + segments + 2);
        }
      }
      seams.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cornerPath), 15, 0.027, 5));
    }
    const shell = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    shell.setIndex(indices);
    shell.computeVertexNormals();
    const placement = { pos: [0.08, y, 0] as [number, number, number], layer: 'crown' as const, explode: [0, lift, 0] as [number, number, number] };
    ctx.addPart(ctx.geo(shell), roof, placement);
    ctx.addPart(mergeParts(ctx, shingleEdges), ridge, placement);
    ctx.addPart(mergeParts(ctx, seams), ridge, placement);
    ctx.addPart(ctx.geo(box(w * 0.97, 0.055, d * 0.97, 0, -0.035, 0)), timber, placement);
  };
  roofTier(3.9, 3.36, 1.38, 0.45, 1.29, 0.68);
  roofTier(3.45, 2.94, 0.96, 0.48, 2.40, 1.52);
  roofTier(2.40, 2.32, 0.38, 0.66, 3.35, 2.38);

  // Small fishing pavilion and its open veranda on the pond.
  const deck = [box(1.22, 0.075, 1.15, -1.98, 0.33, 0.28)];
  for (const x of [-2.53, -1.56]) {
    for (const z of [-0.19, 0.74]) {
      deck.push(box(0.077, 0.98, 0.077, x, 0.69, z));
    }
  }
  ctx.addPart(mergeParts(ctx, deck), timber, { layer: 'structure', explode: [-0.57, 0.3, 0] });
  ctx.addPart(ctx.geo(new THREE.CylinderGeometry(0.45, 0.89, 0.23, 4).rotateY(Math.PI / 4)),
    roof, { pos: [-2.03, 1.20, 0.28], layer: 'facade', explode: [-0.60, 0.66, 0] });

  const phoenix = new THREE.Shape();
  phoenix.moveTo(-0.23, 0.09);
  phoenix.quadraticCurveTo(-0.26, 0.24, -0.16, 0.30);
  phoenix.quadraticCurveTo(-0.10, 0.15, -0.02, 0.17);
  phoenix.quadraticCurveTo(0.04, 0.20, 0.087, 0.284);
  phoenix.quadraticCurveTo(0.115, 0.323, 0.17, 0.274);
  phoenix.lineTo(0.207, 0.255);
  phoenix.quadraticCurveTo(0.13, 0.254, 0.104, 0.19);
  phoenix.quadraticCurveTo(0.078, 0.062, 0.02, 0.042);
  phoenix.lineTo(0.02, 0);
  phoenix.lineTo(-0.02, 0);
  phoenix.lineTo(-0.03, 0.042);
  phoenix.quadraticCurveTo(-0.16, 0.035, -0.23, 0.09);
  ctx.addPart(ctx.geo(new THREE.ExtrudeGeometry(phoenix, { depth: 0.023, bevelSize: 0.009, bevelThickness: 0.008, bevelSegments: 2 })),
    gold, { pos: [0.08, 4.01, 0], layer: 'crown', explode: [0, 2.8, 0] });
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
