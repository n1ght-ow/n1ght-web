import * as THREE from 'three';
import {
  applyArchitecturalPbrShader,
  createArchitecturalPbrMaterial,
  type PbrSurfaceType,
} from './pbrMaterialShader';
import type {
  ArchLayer,
  BuiltArchitecture,
  ExplodablePart,
  MaterialDisplayMode,
} from './types';

export type {
  ArchLayer,
  BuiltArchitecture,
  ExplodablePart,
  LightingMood,
  MaterialDisplayMode,
  GlbAdaptOptions,
  GlbLoadOptions,
  ProceduralArchitectureSource,
  GlbArchitectureSource,
  ArchitectureModelSource,
  ArchitectureRegistryMap,
} from './types';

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
  private readonly nightColorMats: Array<{
    mat: THREE.MeshStandardMaterial;
    dayColor: THREE.Color;
    nightColor: THREE.Color;
  }> = [];
  private cameraConstraint?: (cameraPos: THREE.Vector3) => boolean;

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
      new THREE.MeshStandardMaterial({
        color: 0x74746f,
        roughness: 0.80,
        metalness: 0.0,
      }),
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

  setCameraConstraint(fn: (cameraPos: THREE.Vector3) => boolean): void {
    this.cameraConstraint = fn;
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

  registerNightTint(
    mat: THREE.MeshStandardMaterial,
    nightHex: number,
  ): THREE.MeshStandardMaterial {
    this.nightColorMats.push({
      mat,
      dayColor: mat.color.clone(),
      nightColor: new THREE.Color(nightHex),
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
    const built: BuiltArchitecture = {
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
        for (const entry of this.nightColorMats) {
          entry.mat.color.copy(entry.dayColor).lerp(entry.nightColor, t);
        }
      },
      dispose: () => {
        for (const g of this.geos) g.dispose();
        for (const m of this.mats) m.dispose();
        for (const texture of this.textures) texture.dispose();
      },
    };
    if (this.cameraConstraint) {
      built.constrainCamera = this.cameraConstraint;
    }
    return built;
  }
}
