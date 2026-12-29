import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createArchitecturalPbrMaterial } from './pbrMaterialShader';
import type {
  ArchLayer,
  BuiltArchitecture,
  ExplodablePart,
  GlbAdaptOptions,
  GlbLoadOptions,
  MaterialDisplayMode,
} from './types';

type MaquetteRole = 'primary' | 'accent' | 'dark' | 'recess' | 'glazing';
type WireRole = 'primary' | 'accent';

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'envMap',
] as const;

const LAYER_EXPLODE_DEFAULTS: Record<ArchLayer, [number, number, number]> = {
  foundation: [0, -0.35, 0],
  structure: [0, 0.35, 0],
  facade: [0, 0.9, 0],
  crown: [0, 1.85, 0],
};

function isValidVec3Tuple(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function parseLayer(value: unknown): ArchLayer | null {
  if (typeof value !== 'string') return null;
  const normalized = value.toLowerCase();
  if (
    normalized === 'foundation' ||
    normalized === 'structure' ||
    normalized === 'facade' ||
    normalized === 'crown'
  ) {
    return normalized;
  }
  return null;
}

function parseMaquetteRole(value: unknown): MaquetteRole | null {
  if (typeof value !== 'string') return null;
  const normalized = value.toLowerCase();
  if (
    normalized === 'primary' ||
    normalized === 'accent' ||
    normalized === 'dark' ||
    normalized === 'recess' ||
    normalized === 'glazing'
  ) {
    return normalized;
  }
  return null;
}

function inferLayerFromHierarchy(obj: THREE.Object3D): ArchLayer | null {
  let cursor: THREE.Object3D | null = obj;
  while (cursor) {
    const direct = parseLayer(cursor.userData?.layer);
    if (direct) return direct;
    const name = cursor.name.toLowerCase();
    if (/^(foundation|plinth|base|podium)[_:-]/.test(name)) return 'foundation';
    if (/^(structure|core|frame|column|tower)[_:-]/.test(name)) return 'structure';
    if (/^(facade|wall|skin|curtain|window|cladding)[_:-]/.test(name)) return 'facade';
    if (/^(crown|roof|dome|spire|cap|finial)[_:-]/.test(name)) return 'crown';
    cursor = cursor.parent;
  }
  return null;
}

function inferExplodeVecFromHierarchy(
  obj: THREE.Object3D,
  relativeHeight: number,
): THREE.Vector3 {
  let cursor: THREE.Object3D | null = obj;
  while (cursor) {
    if (isValidVec3Tuple(cursor.userData?.explodeVec)) {
      return new THREE.Vector3(...cursor.userData.explodeVec);
    }
    cursor = cursor.parent;
  }
  const layer = inferLayerFromHierarchy(obj);
  if (layer) {
    return new THREE.Vector3(...LAYER_EXPLODE_DEFAULTS[layer]);
  }
  if (relativeHeight < 0.2) return new THREE.Vector3(...LAYER_EXPLODE_DEFAULTS.foundation);
  if (relativeHeight < 0.55) return new THREE.Vector3(...LAYER_EXPLODE_DEFAULTS.structure);
  if (relativeHeight < 0.8) return new THREE.Vector3(...LAYER_EXPLODE_DEFAULTS.facade);
  return new THREE.Vector3(...LAYER_EXPLODE_DEFAULTS.crown);
}

function resolveMaquetteRole(
  mesh: THREE.Mesh,
  material: THREE.Material,
): MaquetteRole {
  const explicit =
    parseMaquetteRole(material.userData?.maquetteRole) ??
    parseMaquetteRole(mesh.userData?.maquetteRole);
  if (explicit) return explicit;

  const hint = `${material.name} ${mesh.name}`.toLowerCase();
  if (/glass|glaz|window|curtain_wall|skylight|vitreous/.test(hint)) return 'glazing';
  if (/gold|gilt|brass|bronze|copper|accent|finial|ornament/.test(hint)) return 'accent';
  if (/recess|shadow|opening|cavity|interior/.test(hint)) return 'recess';
  if (/dark|slate|iron|steel|obsidian|roof_dark|charcoal|basalt/.test(hint)) return 'dark';

  if (material instanceof THREE.MeshStandardMaterial) {
    if (material.transparent && material.opacity < 0.88) return 'glazing';
    if (material.metalness >= 0.72) return 'accent';
  }
  return 'primary';
}

function resolveWireRole(
  mesh: THREE.Mesh,
  material: THREE.Material,
  maquetteRole: MaquetteRole,
): WireRole {
  const raw = material.userData?.wireRole ?? mesh.userData?.wireRole;
  if (raw === 'accent' || raw === 'primary') return raw;
  return maquetteRole === 'glazing' ? 'accent' : 'primary';
}

function collectMaterialTextures(mat: THREE.Material, target: Set<THREE.Texture>): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const candidate = record[key];
    if (candidate instanceof THREE.Texture) {
      target.add(candidate);
    }
  }
}

interface NightGlowEntry {
  mat: THREE.MeshStandardMaterial;
  nightColor: THREE.Color;
  dayIntensity: number;
  nightIntensity: number;
}

function registerNightGlowIfEligible(
  mat: THREE.Material,
  seen: Set<THREE.MeshStandardMaterial>,
  entries: NightGlowEntry[],
): void {
  if (!(mat instanceof THREE.MeshStandardMaterial) || seen.has(mat)) return;

  const cfg = mat.userData?.nightGlow;
  if (cfg === false) return;

  if (cfg === true) {
    seen.add(mat);
    const hasEmissive = mat.emissive.r > 0.01 || mat.emissive.g > 0.01 || mat.emissive.b > 0.01;
    entries.push({
      mat,
      nightColor: hasEmissive ? mat.emissive.clone() : new THREE.Color(0xffd28a),
      dayIntensity: 0.08,
      nightIntensity: Math.max(mat.emissiveIntensity, 1.4),
    });
    return;
  }

  if (cfg && typeof cfg === 'object') {
    const obj = cfg as {
      color?: string | number;
      dayIntensity?: number;
      nightIntensity?: number;
    };
    seen.add(mat);
    const nightColor =
      obj.color !== undefined
        ? new THREE.Color(obj.color)
        : mat.emissive.r > 0.01 || mat.emissive.g > 0.01 || mat.emissive.b > 0.01
          ? mat.emissive.clone()
          : new THREE.Color(0xffd28a);
    entries.push({
      mat,
      nightColor,
      dayIntensity: typeof obj.dayIntensity === 'number' ? obj.dayIntensity : 0.08,
      nightIntensity: typeof obj.nightIntensity === 'number' ? obj.nightIntensity : 1.4,
    });
    return;
  }

  const hasNonBlackEmissive =
    mat.emissive.r > 0.01 || mat.emissive.g > 0.01 || mat.emissive.b > 0.01;
  if (hasNonBlackEmissive) {
    seen.add(mat);
    entries.push({
      mat,
      nightColor: mat.emissive.clone(),
      dayIntensity: Math.min(mat.emissiveIntensity * 0.15, 0.12),
      nightIntensity: Math.max(mat.emissiveIntensity, 1.0),
    });
  }
}

/**
 * Adapt any loaded glTF / Blender THREE.Object3D hierarchy to the gallery's
 * BuiltArchitecture contract: grounding/normalization, exploded layers,
 * standard/maquette/wireframe material switching, night glow interpolation,
 * hotspot Empty extraction, and complete GPU disposal.
 */
export function adaptGltfSceneToArchitecture(
  scene: THREE.Object3D,
  options: GlbAdaptOptions = {},
): BuiltArchitecture {
  const root = new THREE.Group();
  const content = new THREE.Group();
  content.add(scene);
  root.add(content);

  // 1. Optional uniform scaling & grounding so bottom center lands on (0, 0, 0)
  root.updateMatrixWorld(true);
  const rawBounds = new THREE.Box3().setFromObject(content);
  if (!rawBounds.isEmpty()) {
    const rawSize = rawBounds.getSize(new THREE.Vector3());
    let appliedScale = 1;
    if (typeof options.normalizeHeight === 'number' && options.normalizeHeight > 0 && rawSize.y > 1e-6) {
      appliedScale = options.normalizeHeight / rawSize.y;
    } else if (typeof options.scale === 'number' && Number.isFinite(options.scale) && options.scale > 0) {
      appliedScale = options.scale;
    }
    if (Math.abs(appliedScale - 1) > 1e-6) {
      content.scale.multiplyScalar(appliedScale);
      root.updateMatrixWorld(true);
    }

    if (options.groundToZero !== false) {
      const scaledBounds = new THREE.Box3().setFromObject(content);
      const center = scaledBounds.getCenter(new THREE.Vector3());
      content.position.set(
        content.position.x - center.x,
        content.position.y - scaledBounds.min.y,
        content.position.z - center.z,
      );
      root.updateMatrixWorld(true);
    }
  }

  const normalizedBounds = new THREE.Box3().setFromObject(root);
  const totalHeight = normalizedBounds.isEmpty()
    ? 1
    : Math.max(normalizedBounds.max.y - normalizedBounds.min.y, 1e-6);

  // 2. Shared display-mode materials matching procedural ArchitectureBuilderContext
  const historic = Boolean(options.historicMaquette);
  const maquetteMats: Record<MaquetteRole, THREE.Material> = {
    primary: new THREE.MeshStandardMaterial({
      color: historic ? 0xeae5da : 0xc8c5bc,
      roughness: 0.78,
      metalness: 0.0,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: 0xd4a853,
      roughness: 0.24,
      metalness: 0.92,
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x3a3f4a,
      roughness: 0.62,
      metalness: 0.22,
    }),
    recess: new THREE.MeshStandardMaterial({
      color: 0x74746f,
      roughness: 0.80,
      metalness: 0.0,
    }),
    glazing: createArchitecturalPbrMaterial({
      color: 0xa8aca9,
      roughness: 0.18,
      metalness: 0.08,
      surface: 'architecturalGlass',
    }),
  };
  const wireMats: Record<WireRole, THREE.Material> = {
    primary: new THREE.MeshBasicMaterial({
      color: 0xd4a853,
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    }),
    accent: new THREE.MeshBasicMaterial({
      color: 0x8cc2f0,
      wireframe: true,
      transparent: true,
      opacity: 0.82,
    }),
  };

  // 3. Traverse meshes & hotspot Empty nodes
  const tracked: Array<{
    mesh: THREE.Mesh;
    standardMat: THREE.Material | THREE.Material[];
    maquetteMat: THREE.Material | THREE.Material[];
    wireMat: THREE.Material | THREE.Material[];
  }> = [];
  const explodables: ExplodablePart[] = [];
  const extractedHotspots: Record<string, [number, number, number]> = {};
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>([
    ...Object.values(maquetteMats),
    ...Object.values(wireMats),
  ]);
  const textures = new Set<THREE.Texture>();
  const nightSeen = new Set<THREE.MeshStandardMaterial>();
  const nightEntries: NightGlowEntry[] = [];

  const tmpBox = new THREE.Box3();
  const tmpCenter = new THREE.Vector3();
  const tmpWorldPos = new THREE.Vector3();

  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      geometries.add(obj.geometry);

      const originalMat = obj.material;
      if (Array.isArray(originalMat)) {
        const mList: THREE.Material[] = [];
        const wList: THREE.Material[] = [];
        for (const subMat of originalMat) {
          materials.add(subMat);
          collectMaterialTextures(subMat, textures);
          registerNightGlowIfEligible(subMat, nightSeen, nightEntries);
          const role = resolveMaquetteRole(obj, subMat);
          const wRole = resolveWireRole(obj, subMat, role);
          mList.push(maquetteMats[role]);
          wList.push(wireMats[wRole]);
        }
        tracked.push({
          mesh: obj,
          standardMat: originalMat,
          maquetteMat: mList,
          wireMat: wList,
        });
      } else if (originalMat) {
        materials.add(originalMat);
        collectMaterialTextures(originalMat, textures);
        registerNightGlowIfEligible(originalMat, nightSeen, nightEntries);
        const role = resolveMaquetteRole(obj, originalMat);
        const wRole = resolveWireRole(obj, originalMat, role);
        tracked.push({
          mesh: obj,
          standardMat: originalMat,
          maquetteMat: maquetteMats[role],
          wireMat: wireMats[wRole],
        });
      }

      tmpBox.setFromObject(obj);
      let relativeHeight = 0.5;
      if (!tmpBox.isEmpty() && !normalizedBounds.isEmpty()) {
        tmpBox.getCenter(tmpCenter);
        relativeHeight = THREE.MathUtils.clamp(
          (tmpCenter.y - normalizedBounds.min.y) / totalHeight,
          0,
          1,
        );
      }

      explodables.push({
        object: obj,
        basePos: obj.position.clone(),
        explodeVec: inferExplodeVecFromHierarchy(obj, relativeHeight),
      });
      return;
    }

    // Extract Blender Empty anchors: hotspotId custom property or hotspot_<id> name
    const propId =
      typeof obj.userData?.hotspotId === 'string' && obj.userData.hotspotId.trim()
        ? obj.userData.hotspotId.trim()
        : null;
    const nameMatch = obj.name.match(/^hotspot[_:-](.+)$/i);
    const hotspotId = propId ?? (nameMatch ? nameMatch[1].trim() : null);
    if (hotspotId) {
      obj.getWorldPosition(tmpWorldPos);
      root.worldToLocal(tmpWorldPos);
      extractedHotspots[hotspotId] = [
        tmpWorldPos.x,
        tmpWorldPos.y,
        tmpWorldPos.z,
      ];
    }
  });

  const built: BuiltArchitecture = {
    root,
    explodables,
    applyDisplayMode: (mode: MaterialDisplayMode) => {
      for (const item of tracked) {
        item.mesh.material =
          mode === 'maquette'
            ? item.maquetteMat
            : mode === 'wireframe'
              ? item.wireMat
              : item.standardMat;
      }
    },
    applyNightGlow: (t: number) => {
      for (const entry of nightEntries) {
        entry.mat.emissive.copy(entry.nightColor);
        entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
          entry.dayIntensity,
          entry.nightIntensity,
          t,
        );
      }
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
    },
  };

  if (Object.keys(extractedHotspots).length > 0) {
    built.extractedHotspots = extractedHotspots;
  }

  return built;
}

/**
 * Load a Blender-exported .glb/.gltf model and adapt it to BuiltArchitecture.
 * Optional Draco/Meshopt decoder instances can be passed without bundling them
 * into the default core chunk.
 */
export async function loadGlbArchitecture(
  url: string,
  options: GlbLoadOptions = {},
): Promise<BuiltArchitecture> {
  const loader = new GLTFLoader();
  if (options.dracoLoader) {
    loader.setDRACOLoader(
      options.dracoLoader as Parameters<GLTFLoader['setDRACOLoader']>[0],
    );
  }
  if (options.meshoptDecoder) {
    loader.setMeshoptDecoder(
      options.meshoptDecoder as Parameters<GLTFLoader['setMeshoptDecoder']>[0],
    );
  }

  const gltf = await loader.loadAsync(url, options.onProgress);
  return adaptGltfSceneToArchitecture(gltf.scene, options);
}
