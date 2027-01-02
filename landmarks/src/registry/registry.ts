import { LANDMARKS, type LandmarkId, type LandmarkItem } from '../data/landmarks';
import { ArchitectureBuilderContext } from '../engine/context';
import { loadGlbArchitecture } from '../engine/gltfAdapter';
import type {
  ArchitectureModelSource,
  ArchitectureRegistryMap,
  BuiltArchitecture,
} from '../engine/types';

function procedural(
  load: () => Promise<{
    build: (ctx: ArchitectureBuilderContext) => void;
    constrainCamera?: (cameraPos: import('three').Vector3) => boolean;
  }>,
  historicMaquette = false,
): ArchitectureModelSource {
  return { kind: 'procedural', historicMaquette, load };
}

/**
 * Built-in lazy registry for all 49 procedural landmarks.
 * Every entry resolves through dynamic import() so Vite emits one chunk per
 * building module instead of bundling all geometry into a single view chunk.
 */
export const ARCHITECTURE_REGISTRY: ArchitectureRegistryMap = {
  'temple-of-heaven': procedural(
    async () => ({ build: (await import('../buildings/templeOfHeaven')).buildTempleOfHeaven }),
    true,
  ),
  eiffel: procedural(
    async () => ({ build: (await import('../buildings/modernArchitecture')).buildEiffelTower }),
  ),
  'taj-mahal': procedural(
    async () => ({ build: (await import('../buildings/historicArchitecture')).buildTajMahal }),
  ),
  'sydney-opera': procedural(
    async () => ({ build: (await import('../buildings/sydneyOperaHouse')).buildSydneyOperaHouse }),
  ),
  'giza-pyramid': procedural(
    async () => ({ build: (await import('../buildings/historicArchitecture')).buildGizaPyramid }),
  ),
  colosseum: procedural(
    async () => ({ build: (await import('../buildings/historicArchitecture')).buildColosseum }),
  ),
  parthenon: procedural(
    async () => ({ build: (await import('../buildings/parthenon')).buildParthenon }),
  ),
  'burj-khalifa': procedural(
    async () => ({ build: (await import('../buildings/burjKhalifa')).buildBurjKhalifa }),
  ),
  'cheong-wa-dae': procedural(
    async () => ({ build: (await import('../buildings/cheongWaDae')).buildCheongWaDae }),
    true,
  ),
  'empire-state': procedural(
    async () => ({ build: (await import('../buildings/empireState')).buildEmpireState }),
  ),
  'pisa-tower': procedural(async () => {
    const mod = await import('../buildings/pisaTower');
    return { build: mod.buildPisaTower, constrainCamera: mod.keepPisaCameraOutside };
  }),
  'sagrada-familia': procedural(
    async () => ({ build: (await import('../buildings/sagradaFamilia')).buildSagradaFamilia }),
  ),
  'elizabeth-tower': procedural(
    async () => ({ build: (await import('../buildings/europeanLandmarks')).buildElizabethTower }),
  ),
  'angkor-wat': procedural(
    async () => ({ build: (await import('../buildings/angkorWat')).buildAngkorWat }),
  ),
  'petra-treasury': procedural(
    async () => ({ build: (await import('../buildings/petraTreasury')).buildPetraTreasury }),
  ),
  'chichen-itza': procedural(async () => {
    const mod = await import('../buildings/archaeologicalLandmarks');
    return { build: mod.buildChichenItza, constrainCamera: mod.keepCastilloCameraOutside };
  }),
  'potala-palace': procedural(
    async () => ({ build: (await import('../buildings/asianPalaceLandmarks')).buildPotalaPalace }),
    true,
  ),
  'petronas-towers': procedural(
    async () => ({ build: (await import('../buildings/petronasTowers')).buildPetronasTowers }),
  ),
  'st-basils': procedural(
    async () => ({ build: (await import('../buildings/stBasils')).buildStBasils }),
  ),
  'hagia-sophia': procedural(
    async () => ({ build: (await import('../buildings/hagiaSophia')).buildHagiaSophia }),
  ),
  neuschwanstein: procedural(
    async () => ({ build: (await import('../buildings/neuschwanstein')).buildNeuschwanstein }),
  ),
  'hungarian-parliament': procedural(
    async () => ({ build: (await import('../buildings/eurasianMasterpieces')).buildHungarianParliament }),
  ),
  'white-house': procedural(
    async () => ({ build: (await import('../buildings/whiteHouse')).buildWhiteHouse }),
  ),
  'golden-gate-bridge': procedural(
    async () => ({ build: (await import('../buildings/goldenGateBridge')).buildGoldenGateBridge }),
  ),
  'brasilia-cathedral': procedural(
    async () => ({ build: (await import('../buildings/brasiliaCathedral')).buildBrasiliaCathedral }),
  ),
  'great-mosque-djenne': procedural(
    async () => ({ build: (await import('../buildings/greatMosqueDjenne')).buildGreatMosqueDjenne }),
    true,
  ),
  'hall-of-supreme-harmony': procedural(
    async () => ({ build: (await import('../buildings/hallOfSupremeHarmony')).buildHallOfSupremeHarmony }),
    true,
  ),
  'badaling-great-wall': procedural(
    async () => ({ build: (await import('../buildings/badalingGreatWall')).buildBadalingGreatWall }),
    true,
  ),
  'tower-of-buddhist-incense': procedural(
    async () => ({ build: (await import('../buildings/towerOfBuddhistIncense')).buildTowerOfBuddhistIncense }),
    true,
  ),
  'yingxian-wooden-pagoda': procedural(
    async () => ({ build: (await import('../buildings/yingxianWoodenPagoda')).buildYingxianWoodenPagoda }),
    true,
  ),
  'yellow-crane-tower': procedural(
    async () => ({ build: (await import('../buildings/yellowCraneTower')).buildYellowCraneTower }),
    true,
  ),
  'chengqi-tulou': procedural(
    async () => ({ build: (await import('../buildings/chengqiTulou')).buildChengqiTulou }),
    true,
  ),
  'shanghai-tower': procedural(
    async () => ({ build: (await import('../buildings/shanghaiTower')).buildShanghaiTower }),
  ),
  'cctv-headquarters': procedural(
    async () => ({ build: (await import('../buildings/cctvHeadquarters')).buildCctvHeadquarters }),
  ),
  'beijing-national-stadium': procedural(
    async () => ({ build: (await import('../buildings/beijingNationalStadium')).buildBeijingNationalStadium }),
  ),
  'canton-tower': procedural(
    async () => ({ build: (await import('../buildings/cantonTower')).buildCantonTower }),
  ),
  'us-capitol': procedural(
    async () => ({ build: (await import('../buildings/usCapitol')).buildUsCapitol }),
    true,
  ),
  'chrysler-building': procedural(
    async () => ({ build: (await import('../buildings/chryslerBuilding')).buildChryslerBuilding }),
  ),
  'space-needle': procedural(
    async () => ({ build: (await import('../buildings/spaceNeedle')).buildSpaceNeedle }),
  ),
  'gateway-arch': procedural(
    async () => ({ build: (await import('../buildings/gatewayArch')).buildGatewayArch }),
  ),
  'lincoln-memorial': procedural(
    async () => ({ build: (await import('../buildings/lincolnMemorial')).buildLincolnMemorial }),
    true,
  ),
  fallingwater: procedural(
    async () => ({ build: (await import('../buildings/fallingwater')).buildFallingwater }),
  ),
  'guggenheim-museum': procedural(
    async () => ({ build: (await import('../buildings/guggenheimMuseum')).buildGuggenheimMuseum }),
  ),
  'walt-disney-concert-hall': procedural(
    async () => ({ build: (await import('../buildings/waltDisneyConcertHall')).buildWaltDisneyConcertHall }),
  ),
  'independence-hall': procedural(
    async () => ({ build: (await import('../buildings/independenceHall')).buildIndependenceHall }),
    true,
  ),
  'one-world-trade-center': procedural(
    async () => ({ build: (await import('../buildings/oneWorldTradeCenter')).buildOneWorldTradeCenter }),
  ),
  'oriental-pearl-tower': procedural(
    async () => ({ build: (await import('../buildings/orientalPearlTower')).buildOrientalPearlTower }),
  ),
  'notre-dame': procedural(
    async () => ({ build: (await import('../buildings/notreDame')).buildNotreDame }),
    true,
  ),
  'cologne-cathedral': procedural(
    async () => ({ build: (await import('../buildings/cologneCathedral')).buildCologneCathedral }),
  ),
};

const dynamicSources = new Map<string, ArchitectureModelSource>();
const externalLandmarks = new Map<string, LandmarkItem>();
const listeners = new Set<() => void>();
let cachedAllLandmarks: ReadonlyArray<LandmarkItem> = LANDMARKS;

function rebuildSnapshot(): void {
  if (externalLandmarks.size === 0) {
    cachedAllLandmarks = LANDMARKS;
  } else {
    const merged = LANDMARKS.map((item) => externalLandmarks.get(item.id) ?? item);
    const builtInIds = new Set<string>(LANDMARKS.map((item) => item.id));
    for (const [id, item] of externalLandmarks) {
      if (!builtInIds.has(id)) {
        merged.push(item);
      }
    }
    cachedAllLandmarks = merged;
  }
  for (const listener of listeners) listener();
}

export function subscribeLandmarksRegistry(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAllLandmarks(): ReadonlyArray<LandmarkItem> {
  return cachedAllLandmarks;
}

export function getLandmarkById(id: string): LandmarkItem | undefined {
  return externalLandmarks.get(id) ?? LANDMARKS.find((item) => item.id === id);
}

export function registerArchitectureSource(
  id: string,
  source: ArchitectureModelSource,
): void {
  dynamicSources.set(id, source);
}

export function unregisterArchitectureSource(id: string): void {
  dynamicSources.delete(id);
}

export function registerExternalLandmark(
  item: LandmarkItem,
  source?: ArchitectureModelSource,
): void {
  externalLandmarks.set(item.id, item);
  if (source) {
    dynamicSources.set(item.id, source);
  } else if (item.model?.kind === 'glb') {
    dynamicSources.set(item.id, {
      kind: 'glb',
      url: item.model.url,
      options: {
        historicMaquette: item.model.historicMaquette,
        groundToZero: item.model.groundToZero,
        normalizeHeight: item.model.normalizeHeight,
        scale: item.model.scale,
      },
    });
  }
  rebuildSnapshot();
}

export function unregisterExternalLandmark(id: string): void {
  const removedMeta = externalLandmarks.delete(id);
  dynamicSources.delete(id);
  if (removedMeta) {
    rebuildSnapshot();
  }
}

export function resolveArchitectureSource(id: string): ArchitectureModelSource {
  const override = dynamicSources.get(id);
  if (override) return override;

  const meta = getLandmarkById(id);
  if (meta?.model?.kind === 'glb') {
    return {
      kind: 'glb',
      url: meta.model.url,
      options: {
        historicMaquette: meta.model.historicMaquette,
        groundToZero: meta.model.groundToZero,
        normalizeHeight: meta.model.normalizeHeight,
        scale: meta.model.scale,
      },
    };
  }

  const builtIn = ARCHITECTURE_REGISTRY[id as LandmarkId];
  if (builtIn) return builtIn;

  throw new Error(`No architecture model source registered for landmark "${id}".`);
}

export async function loadArchitectureModel(id: string): Promise<BuiltArchitecture> {
  const source = resolveArchitectureSource(id);
  if (source.kind === 'glb') {
    return loadGlbArchitecture(source.url, source.options);
  }
  const mod = await source.load();
  const ctx = new ArchitectureBuilderContext(Boolean(source.historicMaquette));
  mod.build(ctx);
  if (mod.constrainCamera) {
    ctx.setCameraConstraint(mod.constrainCamera);
  }
  return ctx.finalize();
}
