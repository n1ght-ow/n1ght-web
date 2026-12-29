import type * as THREE from 'three';
import type { LandmarkId } from '../data/landmarks';
import type { ArchitectureBuilderContext } from './context';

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
  constrainCamera?: (cameraPos: THREE.Vector3) => boolean;
  extractedHotspots?: Record<string, [number, number, number]>;
}

export interface GlbAdaptOptions {
  historicMaquette?: boolean;
  groundToZero?: boolean;
  normalizeHeight?: number;
  scale?: number;
}

export interface GlbLoadOptions extends GlbAdaptOptions {
  dracoLoader?: unknown;
  meshoptDecoder?: unknown;
  onProgress?: (event: ProgressEvent<EventTarget>) => void;
}

export interface ProceduralArchitectureSource {
  kind: 'procedural';
  historicMaquette?: boolean;
  load: () => Promise<{
    build: (ctx: ArchitectureBuilderContext) => void;
    constrainCamera?: (cameraPos: THREE.Vector3) => boolean;
  }>;
}

export interface GlbArchitectureSource {
  kind: 'glb';
  url: string;
  options?: GlbLoadOptions;
}

export type ArchitectureModelSource =
  | ProceduralArchitectureSource
  | GlbArchitectureSource;

export type ArchitectureRegistryMap = Record<LandmarkId, ArchitectureModelSource>;
