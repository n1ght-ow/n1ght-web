import * as THREE from 'three';
import type { LandmarkId } from '../../data/landmarks';
import { buildChichenItza } from './archaeologicalLandmarks';
import { buildPetraTreasury } from './petraTreasury';
import { buildAngkorWat } from './angkorWat';
import { buildCheongWaDae, buildPotalaPalace } from './asianPalaceLandmarks';
import { buildPetronasTowers } from './petronasTowers';
import { buildHagiaSophia } from './hagiaSophia';
import { buildHungarianParliament } from './eurasianMasterpieces';
import { buildNeuschwanstein } from './neuschwanstein';
import { buildStBasils } from './stBasils';
import { buildElizabethTower } from './europeanLandmarks';
import { buildSagradaFamilia } from './sagradaFamilia';
import { buildBrasiliaCathedral } from './brasiliaCathedral';
import { buildGreatMosqueDjenne } from './greatMosqueDjenne';
import { buildWhiteHouse } from './whiteHouse';
import { buildGoldenGateBridge } from './goldenGateBridge';
import { buildColosseum, buildGizaPyramid, buildTajMahal } from './historicArchitecture';
import { buildParthenon } from './parthenon';
import { buildEiffelTower } from './modernArchitecture';
import { buildBurjKhalifa } from './burjKhalifa';
import { buildEmpireState } from './empireState';
import { buildPisaTower } from './pisaTower';
import { buildSydneyOperaHouse } from './sydneyOperaHouse';
import { buildTempleOfHeaven } from './templeOfHeaven';
import { buildHallOfSupremeHarmony } from './hallOfSupremeHarmony';
import { buildBadalingGreatWall } from './badalingGreatWall';
import { buildTowerOfBuddhistIncense } from './towerOfBuddhistIncense';
import { buildYingxianWoodenPagoda } from './yingxianWoodenPagoda';
import { buildYellowCraneTower } from './yellowCraneTower';
import { buildChengqiTulou } from './chengqiTulou';
import { buildShanghaiTower } from './shanghaiTower';
import { buildCctvHeadquarters } from './cctvHeadquarters';
import { buildBeijingNationalStadium } from './beijingNationalStadium';
import { buildCantonTower } from './cantonTower';
import { buildUsCapitol } from './usCapitol';
import { buildChryslerBuilding } from './chryslerBuilding';
import { buildSpaceNeedle } from './spaceNeedle';
import { buildGatewayArch } from './gatewayArch';
import { buildLincolnMemorial } from './lincolnMemorial';
import { buildFallingwater } from './fallingwater';
import { buildGuggenheimMuseum } from './guggenheimMuseum';
import { buildWaltDisneyConcertHall } from './waltDisneyConcertHall';
import { buildIndependenceHall } from './independenceHall';
import { buildOneWorldTradeCenter } from './oneWorldTradeCenter';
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
export function buildArchitectureModel(id: LandmarkId): BuiltArchitecture {
  const ctx = new ArchitectureBuilderContext(
    id === 'temple-of-heaven' ||
      id === 'cheong-wa-dae' ||
      id === 'potala-palace' ||
      id === 'great-mosque-djenne' ||
      id === 'hall-of-supreme-harmony' ||
      id === 'badaling-great-wall' ||
      id === 'tower-of-buddhist-incense' ||
      id === 'yingxian-wooden-pagoda' ||
      id === 'yellow-crane-tower' ||
      id === 'chengqi-tulou' ||
      id === 'us-capitol' ||
      id === 'lincoln-memorial' ||
      id === 'independence-hall',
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
    case 'hall-of-supreme-harmony':
      buildHallOfSupremeHarmony(ctx);
      break;
    case 'badaling-great-wall':
      buildBadalingGreatWall(ctx);
      break;
    case 'tower-of-buddhist-incense':
      buildTowerOfBuddhistIncense(ctx);
      break;
    case 'yingxian-wooden-pagoda':
      buildYingxianWoodenPagoda(ctx);
      break;
    case 'yellow-crane-tower':
      buildYellowCraneTower(ctx);
      break;
    case 'chengqi-tulou':
      buildChengqiTulou(ctx);
      break;
    case 'shanghai-tower':
      buildShanghaiTower(ctx);
      break;
    case 'cctv-headquarters':
      buildCctvHeadquarters(ctx);
      break;
    case 'beijing-national-stadium':
      buildBeijingNationalStadium(ctx);
      break;
    case 'canton-tower':
      buildCantonTower(ctx);
      break;
    case 'us-capitol':
      buildUsCapitol(ctx);
      break;
    case 'chrysler-building':
      buildChryslerBuilding(ctx);
      break;
    case 'space-needle':
      buildSpaceNeedle(ctx);
      break;
    case 'gateway-arch':
      buildGatewayArch(ctx);
      break;
    case 'lincoln-memorial':
      buildLincolnMemorial(ctx);
      break;
    case 'fallingwater':
      buildFallingwater(ctx);
      break;
    case 'guggenheim-museum':
      buildGuggenheimMuseum(ctx);
      break;
    case 'walt-disney-concert-hall':
      buildWaltDisneyConcertHall(ctx);
      break;
    case 'independence-hall':
      buildIndependenceHall(ctx);
      break;
    case 'one-world-trade-center':
      buildOneWorldTradeCenter(ctx);
      break;
  }
  return ctx.finalize();
}
