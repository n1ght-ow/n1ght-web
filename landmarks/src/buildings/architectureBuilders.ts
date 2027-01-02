import type { LandmarkId } from '../data/landmarks';
import {
  ArchitectureBuilderContext,
  type ArchLayer,
  type BuiltArchitecture,
  type ExplodablePart,
  type LightingMood,
  type MaterialDisplayMode,
} from '../engine/context';
import { buildChichenItza, keepCastilloCameraOutside } from './archaeologicalLandmarks';
import { buildPetraTreasury } from './petraTreasury';
import { buildAngkorWat } from './angkorWat';
import { buildCheongWaDae } from './cheongWaDae';
import { buildPotalaPalace } from './asianPalaceLandmarks';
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
import { buildPisaTower, keepPisaCameraOutside } from './pisaTower';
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
import { buildOrientalPearlTower } from './orientalPearlTower';
import { buildNotreDame } from './notreDame';
import { buildCologneCathedral } from './cologneCathedral';

export {
  ArchitectureBuilderContext,
  type ArchLayer,
  type BuiltArchitecture,
  type ExplodablePart,
  type LightingMood,
  type MaterialDisplayMode,
};

/**
 * Synchronous build bridge strictly for Node unit tests and CLI matrix tools
 * (diagnose.ts / generate-views.ts). Browser runtime code MUST load models via
 * `../registry/registry` so each building stays in its own lazy chunk.
 */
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
      id === 'independence-hall' ||
      id === 'notre-dame',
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
      ctx.setCameraConstraint(keepPisaCameraOutside);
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
      ctx.setCameraConstraint(keepCastilloCameraOutside);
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
    case 'oriental-pearl-tower':
      buildOrientalPearlTower(ctx);
      break;
    case 'notre-dame':
      buildNotreDame(ctx);
      break;
    case 'cologne-cathedral':
      buildCologneCathedral(ctx);
      break;
  }
  return ctx.finalize();
}
