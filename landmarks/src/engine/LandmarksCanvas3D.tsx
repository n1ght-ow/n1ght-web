import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  LANDMARKS,
  type LandmarkHotspot,
  type LandmarkId,
  type LandmarkItem,
  type LandmarkRegion,
} from '../data/landmarks';
import { latLonToCartesian } from '../utils/globeMath';
import { loadArchitectureModel } from '../registry/registry';
import type {
  BuiltArchitecture,
  LightingMood,
  MaterialDisplayMode,
} from './types';
import { buildSatelliteEarth, EARTH_RADIUS } from './earthBuilder';

export type CameraPreset = 'overview' | 'low' | 'top';

export type CameraFlightCommand = (
  | { globeRegion: LandmarkRegion }
  | {
      position: [number, number, number];
      target: [number, number, number];
      preset?: CameraPreset;
    }
) & { seq: number };

export interface LandmarksCanvas3DProps {
  activeLandmark: LandmarkItem | null;
  filteredIds: ReadonlySet<LandmarkId>;
  hoveredLandmarkId: LandmarkId | null;
  activeHotspotId: string | null;
  autoRotate: boolean;
  explodeAmount: number;
  displayMode: MaterialDisplayMode;
  lightingMood: LightingMood;
  cameraCommand: CameraFlightCommand | null;
  onSelectLandmark: (id: LandmarkId) => void;
  onHoverLandmark: (id: LandmarkId | null) => void;
  onSelectHotspot: (hotspot: LandmarkHotspot) => void;
  assetBaseUrl?: string;
  landmarks?: ReadonlyArray<LandmarkItem>;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const globeViewpoints: Record<LandmarkRegion, [number, number]> = {
  ALL: [25, 48],
  ASIA: [29, 87],
  EUROPE: [46, 14],
  AMERICAS: [32, -91],
  AFRICA: [21, 23],
  OCEANIA: [-29, 146],
};

interface CloseInspection {
  obstacles: RegExp;
  near: number;
  minDistance: number;
  maxPolar: number;
  clearance: number;
  minHeight: number;
  radiusSquared: number;
}

const closeInspection: Partial<Record<LandmarkId, CloseInspection>> = {
  'white-house': {
    obstacles: /^white-house:c(01-north|02-c07|04-south-portico|04-six|06-two|03-north|10-colonnade)/,
    near: .007, minDistance: .115, maxPolar: .77, clearance: .019, minHeight: .037, radiusSquared: 92,
  },
  'brasilia-cathedral': {
    obstacles: /^brasilia-cathedral:c(01-cut|02-sixteen|04-concealed|08-top-oculus-rim|09-campanario|10-baptistery|12-(sunken|passage))/,
    near: .007, minDistance: .10, maxPolar: .80, clearance: .017, minHeight: .036, radiusSquared: 94,
  },
  'great-mosque-djenne': {
    obstacles: /^great-mosque-djenne:c(01-banco|03-1m|04-three-projecting|06-|07-three|10-flat)/,
    near: .007, minDistance: .11, maxPolar: .79, clearance: .019, minHeight: .036, radiusSquared: 89,
  },
  'hungarian-parliament': {
    obstacles: /^hungarian-parliament:c(01-embankment|02-.*envelope|04-.*(stair|portal)|05-.*roof|06-.*(drum|cupola))/,
    near: .007, minDistance: .115, maxPolar: .77, clearance: .018, minHeight: .031, radiusSquared: 106,
  },
  'potala-palace': {
    obstacles: /^potala-palace:c(01-marpo|02-.*cheeks|03-(deyang|east)|04-|05-|10-enclosure)/,
    near: .008, minDistance: .13, maxPolar: .77, clearance: .019, minHeight: .036, radiusSquared: 104,
  },
  'cheong-wa-dae': {
    obstacles: /^cheong-wa-dae:c(01-forecourt|01-central|01-terrace|02-|03-.*(glazed|soffit)|04-|05-|06-.*(walls|roof-glazed)|08-main)/,
    near: .008, minDistance: .12, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 180,
  },
  'burj-khalifa': {
    obstacles: /^burj-khalifa:c(03-.*backing|07-.*(backing|canopies)|08-installed|10-neutral)/,
    near: .006, minDistance: .09, maxPolar: .78, clearance: .018, minHeight: .022, radiusSquared: 94,
  },
  'petra-treasury': {
    obstacles: /^petra-treasury:c(01-(continuous|upper)|02-(six|outer)|03-(vestibule|four)|06-lower|07-broken|08-tholos)/,
    near: .008, minDistance: .12, maxPolar: .78, clearance: .019, minHeight: .034, radiusSquared: 84,
  },
  neuschwanstein: {
    obstacles: /^neuschwanstein:c(01-pollat|02-palas|0[345]-.*(shaft|tower)|06-(gatehouse|approach)|07-(upper|knights)|09-west)/,
    near: .009, minDistance: .14, maxPolar: .77, clearance: .023, minHeight: .037, radiusSquared: 89,
  },
  'hagia-sophia': {
    obstacles: /^hagia-sophia:c(01-(footings|side-gallery)|02-(primary|transverse)|03-(forty-window|main-lead)|0[458]-.*wall|06-stepped|07-double-narthex-and|10-.*shaft)/,
    near: .010, minDistance: .16, maxPolar: .77, clearance: .024, minHeight: .035, radiusSquared: 84,
  },
  'st-basils': {
    obstacles: /^st-basils:c(01-plinth|02-central|0[34]-.*masonry|0[678]-.*(masonry|wall)|09-porch-.*treads|10-.*arches)/,
    near: .010, minDistance: .14, maxPolar: .77, clearance: .021, minHeight: .032, radiusSquared: 84,
  },
  'petronas-towers': {
    obstacles: /^petronas-towers:c(02-plaza|06-.*vision|08-(bridge-two|four)|09-.*(bustle-glass|bustle-link))/,
    near: .008, minDistance: .104, maxPolar: .76, clearance: .018, minHeight: .032, radiusSquared: 91,
  },
  'angkor-wat': {
    obstacles: /^angkor-wat:c(01-outer|0[256]-terrace|0[367]-.*(wall|pillars|corner|axial)|0[89]-.*doorways)/,
    near: .008, minDistance: .118, maxPolar: .75, clearance: .023, minHeight: .028, radiusSquared: 82,
  },
  'sagrada-familia': {
    obstacles: /^sagrada-familia:c(01-(plinth|nave|seven)|02-bays|03-nativity-portals|04-(six|eighteen|passion)|06-.*vertical-ribs|0[789]-.*stone-panels|11-sacristy)/,
    near: .010, minDistance: .15, maxPolar: .77, clearance: .025, minHeight: .040, radiusSquared: 90,
  },
  'empire-state': {
    obstacles: /^empire-state:c(01-street|02-fifth-avenue-jambs|03-.*vestibule|04-floors|08-86th-floor-open|09-mast-four)/,
    near: .008, minDistance: .108, maxPolar: .73, clearance: .026, minHeight: .035, radiusSquared: 90,
  },
  colosseum: {
    obstacles: /^colosseum:c(01-crepidoma|02-(inner|outer)-tier|06-end|08-radial|11-axial|13-east)/,
    near: .010, minDistance: .16, maxPolar: .76, clearance: .025, minHeight: .035, radiusSquared: 85,
  },
  'giza-pyramid': {
    obstacles: /^giza-pyramid:c(01-cut|02-stepped|04-c05-entrance|12-summit)/,
    near: .010, minDistance: .14, maxPolar: .76, clearance: .030, minHeight: .045, radiusSquared: 90,
  },
  'taj-mahal': {
    obstacles: /^taj-mahal:c(02-plinth|03-south|05-deep|05-inner|07-drum-and|08-roof|09-minaret)/,
    near: .010, minDistance: .140, maxPolar: .76, clearance: .027, minHeight: .040, radiusSquared: 84,
  },
  'temple-of-heaven': {
    obstacles: /^temple-of-heaven:c(01-platform|02-rails|03-treads|04-.*columns|05-.*columns|06-.*columns|08-door-frames|09-roof-shell)/,
    near: .010, minDistance: .13, maxPolar: .76, clearance: .026, minHeight: .035, radiusSquared: 84,
  },
  'sydney-opera': {
    obstacles: /:(tiles|soffit|side-shells|glass|recessed-louvre|upper-deck|wall-core|monumental-stair-treads)$/,
    near: .025, minDistance: .50, maxPolar: .76, clearance: .055, minHeight: .04, radiusSquared: 60,
  },
  'golden-gate-bridge': {
    obstacles: /^(leg-|cast-steel-saddle-|south-fender$|.*-pier$|.*-pylon$|.*-anchorage-housing$|portal-strut-)|:(roadway|sidewalks-and-curbs|chords-webs-and-verticals|floorbeams-and-knee-braces)$/,
    near: .008, minDistance: .038, maxPolar: .87, clearance: .014, minHeight: .009, radiusSquared: 60,
  },
  eiffel: {
    obstacles: /^eiffel:(c01-.*-masonry|c02-.*-chords|c04-first-deck|c05-second-deck|c07-summit-decks-and-cupola)$/,
    near: .016, minDistance: .16, maxPolar: .76, clearance: .055, minHeight: .04, radiusSquared: 90,
  },
  'elizabeth-tower': {
    obstacles: /^elizabeth-tower:(c03-stone|c04-recessed|c06-lancet|c07-ayrton|c08-cast)/,
    near: .009, minDistance: .12, maxPolar: .71, clearance: .025, minHeight: .035, radiusSquared: 90,
  },
  parthenon: {
    obstacles: /^parthenon:c(01-crepidoma|02-.*shaft|03-.*porch|05-.*wall|06-.*architrave|08-.*tympanum)/,
    near: .012, minDistance: .14, maxPolar: .76, clearance: .026, minHeight: .035, radiusSquared: 68,
  },
  'hall-of-supreme-harmony': {
    obstacles: /^hall-of-supreme-harmony:c(01-|02-|03-|05-|08-|09-)/,
    near: .009, minDistance: .13, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 96,
  },
  'badaling-great-wall': {
    obstacles: /^badaling-great-wall:c(01-|02-|04-|05-)/,
    near: .010, minDistance: .14, maxPolar: .78, clearance: .024, minHeight: .035, radiusSquared: 108,
  },
  'tower-of-buddhist-incense': {
    obstacles: /^tower-of-buddhist-incense:c(01-|03-|04-|05-|09-)/,
    near: .009, minDistance: .13, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 94,
  },
  'yingxian-wooden-pagoda': {
    obstacles: /^yingxian-wooden-pagoda:c(01-|03-|04-|07-)/,
    near: .009, minDistance: .12, maxPolar: .76, clearance: .022, minHeight: .032, radiusSquared: 94,
  },
  'yellow-crane-tower': {
    obstacles: /^yellow-crane-tower:c(01-|02-|03-|06-)/,
    near: .009, minDistance: .12, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 90,
  },
  'chengqi-tulou': {
    obstacles: /^chengqi-tulou:c(01-|02-|05-|06-|07-|08-)/,
    near: .009, minDistance: .13, maxPolar: .78, clearance: .022, minHeight: .032, radiusSquared: 96,
  },
  'shanghai-tower': {
    obstacles: /^shanghai-tower:c(01-|02-|03-|05-)/,
    near: .008, minDistance: .11, maxPolar: .76, clearance: .020, minHeight: .028, radiusSquared: 112,
  },
  'cctv-headquarters': {
    obstacles: /^cctv-headquarters:c(01-|02-|03-|04-|05-)/,
    near: .009, minDistance: .13, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 98,
  },
  'beijing-national-stadium': {
    obstacles: /^beijing-national-stadium:c(01-|03-|04-|05-)/,
    near: .009, minDistance: .14, maxPolar: .78, clearance: .024, minHeight: .034, radiusSquared: 104,
  },
  'canton-tower': {
    obstacles: /^canton-tower:c(01-|02-|03-|05-|07-)/,
    near: .008, minDistance: .11, maxPolar: .76, clearance: .020, minHeight: .028, radiusSquared: 114,
  },
  'us-capitol': {
    obstacles: /^us-capitol:c(01-|02-|03-|05-|07-)/,
    near: .009, minDistance: .13, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 108,
  },
  'chrysler-building': {
    obstacles: /^chrysler-building:c(01-|02-|03-|05-|07-)/,
    near: .008, minDistance: .11, maxPolar: .76, clearance: .020, minHeight: .028, radiusSquared: 108,
  },
  'space-needle': {
    obstacles: /^space-needle:c(01-|02-|03-|05-)/,
    near: .008, minDistance: .11, maxPolar: .76, clearance: .020, minHeight: .028, radiusSquared: 98,
  },
  'gateway-arch': {
    obstacles: /^gateway-arch:c(01-|02-|03-|04-)/,
    near: .010, minDistance: .14, maxPolar: .78, clearance: .024, minHeight: .034, radiusSquared: 112,
  },
  'lincoln-memorial': {
    obstacles: /^lincoln-memorial:c(01-|02-|03-|04-|06-|07-)/,
    near: .009, minDistance: .13, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 94,
  },
  fallingwater: {
    obstacles: /^fallingwater:c(01-|03-|04-)/,
    near: .009, minDistance: .12, maxPolar: .78, clearance: .022, minHeight: .032, radiusSquared: 88,
  },
  'guggenheim-museum': {
    obstacles: /^guggenheim-museum:c(01-|02-|03-|05-|06-|07-)/,
    near: .009, minDistance: .12, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 90,
  },
  'walt-disney-concert-hall': {
    obstacles: /^walt-disney-concert-hall:c(01-|02-|03-|05-|06-|07-)/,
    near: .009, minDistance: .13, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 98,
  },
  'independence-hall': {
    obstacles: /^independence-hall:c(01-|02-|04-|05-|06-|08-)/,
    near: .009, minDistance: .13, maxPolar: .77, clearance: .022, minHeight: .032, radiusSquared: 98,
  },
  'one-world-trade-center': {
    obstacles: /^one-world-trade-center:c(01-|02-|03-|06-)/,
    near: .008, minDistance: .11, maxPolar: .76, clearance: .020, minHeight: .028, radiusSquared: 116,
  },
  'oriental-pearl-tower': {
    obstacles: /^oriental-pearl-tower:c(01-|02-|03-|04-|05-)/,
    near: .008, minDistance: .11, maxPolar: .78, clearance: .020, minHeight: .028, radiusSquared: 112,
  },
  'notre-dame': {
    obstacles: /^notre-dame:c(01-|02-|03-|04-|05-|06-|07-|08-)/,
    near: .009, minDistance: .13, maxPolar: .78, clearance: .022, minHeight: .032, radiusSquared: 112,
  },
  'cologne-cathedral': {
    obstacles: /^cologne-cathedral:c(01-|02-|03-|04-|05-|07-|08-|09-)/,
    near: .009, minDistance: .14, maxPolar: .78, clearance: .024, minHeight: .034, radiusSquared: 108,
  },
};

function globeDistance(aspect: number) {
  const halfFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * Math.min(0.72, aspect * 0.89));
  return EARTH_RADIUS / Math.sin(halfFov);
}

function buildingOverview(
  camera: THREE.PerspectiveCamera,
  model: THREE.Group,
  landmark: LandmarkItem,
  preset: CameraPreset,
): [THREE.Vector3, THREE.Vector3] {
  model.updateWorldMatrix(true, true);
  const target = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
  const direction = new THREE.Vector3(...landmark.defaultCamera.position)
    .sub(new THREE.Vector3(...landmark.defaultCamera.target));
  if (preset === 'low') direction.y = Math.hypot(direction.x, direction.z) * 0.08;
  if (preset === 'top') direction.y = Math.hypot(direction.x, direction.z) * (landmark.id === 'golden-gate-bridge' ? 12 : 2.8);
  direction.normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize();
  const up = direction.clone().cross(right);
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const verticalLimit = halfFov * (camera.aspect < 0.75 ? 0.59 : 0.75);
  const horizontalLimit = halfFov * camera.aspect * 0.87;
  const point = new THREE.Vector3();
  let distance = 3.6;
  model.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const positions = object.geometry.getAttribute('position') as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
    if (!positions) return;
    const stride = Math.max(1, Math.floor(positions.count / 7000));
    for (let i = 0; i < positions.count; i += stride) {
      point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld).sub(target);
      const vertical = Math.abs(point.dot(up)) / verticalLimit;
      const horizontal = Math.abs(point.dot(right)) / horizontalLimit;
      distance = Math.max(distance, point.dot(direction) + Math.max(vertical, horizontal));
    }
  });
  return [direction.multiplyScalar(distance).add(target), target];
}

const globeShortNames: Partial<Record<LandmarkId, string>> = {
  'temple-of-heaven': '祈年殿',
  eiffel: '埃菲尔塔',
  colosseum: '斗兽场',
  parthenon: '帕特农',
  'cheong-wa-dae': '青瓦台',
  'elizabeth-tower': '大本钟',
  'petra-treasury': '卡兹尼神殿',
  'chichen-itza': '库库尔坎',
  'petronas-towers': '双子塔',
  'st-basils': '圣巴西尔',
  'hagia-sophia': '圣索菲亚',
  'hungarian-parliament': '匈牙利国会',
  'brasilia-cathedral': '巴西利亚教堂',
  'great-mosque-djenne': '杰内清真寺',
  'hall-of-supreme-harmony': '太和殿',
  'badaling-great-wall': '八达岭长城',
  'tower-of-buddhist-incense': '佛香阁',
  'yellow-crane-tower': '黄鹤楼',
  'chengqi-tulou': '承启楼',
  'shanghai-tower': '上海中心',
  'cctv-headquarters': '央视总部',
  'beijing-national-stadium': '鸟巢',
  'us-capitol': '美国国会',
  'gateway-arch': '圣路易斯拱门',
  'guggenheim-museum': '古根海姆',
  'walt-disney-concert-hall': '迪士尼音乐厅',
  'one-world-trade-center': '世贸一号楼',
  'oriental-pearl-tower': '东方明珠',
  'notre-dame': '巴黎圣母院',
};

// Label centres in globe-local latitude and longitude. Each leader connects
// two fixed points on the sphere, including in cities with several buildings.
const labelCoordinates: Record<LandmarkId, [number, number]> = {
  'temple-of-heaven': [48, 104],
  eiffel: [48, -10],
  'taj-mahal': [27, 70],
  'sydney-opera': [-28, 151],
  'giza-pyramid': [25, 28],
  colosseum: [35, 7],
  parthenon: [32, 17],
  'burj-khalifa': [21, 59],
  'cheong-wa-dae': [37, 137],
  'empire-state': [49, -72],
  'pisa-tower': [47, 23],
  'sagrada-familia': [41, -9],
  'elizabeth-tower': [57, -11],
  'angkor-wat': [13, 94],
  'petra-treasury': [31, 44],
  'chichen-itza': [16, -89],
  'potala-palace': [32, 81],
  'petronas-towers': [3, 92],
  'st-basils': [56, 32],
  'hagia-sophia': [40, 39],
  neuschwanstein: [59, 6],
  'hungarian-parliament': [40, 21],
  'white-house': [36, -85],
  'golden-gate-bridge': [39, -134],
  'brasilia-cathedral': [-10, -48],
  'great-mosque-djenne': [20, -6],
  'hall-of-supreme-harmony': [54, 119],
  'badaling-great-wall': [59, 99],
  'tower-of-buddhist-incense': [41, 89],
  'yingxian-wooden-pagoda': [36, 96],
  'yellow-crane-tower': [27, 99],
  'chengqi-tulou': [22, 119],
  'shanghai-tower': [33, 125],
  'cctv-headquarters': [44, 128],
  'beijing-national-stadium': [39, 112],
  'canton-tower': [18, 105],
  'us-capitol': [32, -74],
  'chrysler-building': [42, -61],
  'space-needle': [53, -122],
  'gateway-arch': [45, -95],
  'lincoln-memorial': [29, -86],
  fallingwater: [44, -84],
  'guggenheim-museum': [50, -59],
  'walt-disney-concert-hall': [28, -118],
  'independence-hall': [37, -67],
  'one-world-trade-center': [45, -49],
  'oriental-pearl-tower': [27, 128],
  'notre-dame': [49, 10],
  'cologne-cathedral': [54, 15],
};

function hidePin(button: HTMLButtonElement) {
  button.style.visibility = 'hidden';
  button.style.opacity = '0';
  button.style.pointerEvents = 'none';
  button.tabIndex = -1;
}

const LIGHTING_PRESETS: Record<
  LightingMood,
  {
    bg: number;
    fogDensity: number;
    keyColor: number;
    keyIntensity: number;
    keyPos: [number, number, number];
    fillColor: number;
    fillIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    envIntensity: number;
    nightGlow: number;
  }
> = {
  day: {
    bg: 0x212833,
    fogDensity: 0.003,
    keyColor: 0xfff3e4,
    keyIntensity: 2.55,
    keyPos: [-5, 11, 7],
    fillColor: 0xb9d0ed,
    fillIntensity: 0.42,
    hemiSky: 0xd1e2f7,
    hemiGround: 0x685e55,
    hemiIntensity: 0.78,
    rimColor: 0xd6e5ff,
    rimIntensity: 6.5,
    envIntensity: 0.96,
    nightGlow: 0.0,
  },
  golden: {
    bg: 0x352924,
    fogDensity: 0.003,
    keyColor: 0xffc67a,
    keyIntensity: 2.35,
    keyPos: [12, 5.5, 6],
    fillColor: 0x7698c8,
    fillIntensity: 0.45,
    hemiSky: 0xebba85,
    hemiGround: 0x1c1714,
    hemiIntensity: 0.74,
    rimColor: 0xf0ad55,
    rimIntensity: 12.0,
    envIntensity: 0.88,
    nightGlow: 0.35,
  },
  night: {
    bg: 0x111928,
    fogDensity: 0.004,
    keyColor: 0x8fb8ea,
    keyIntensity: 1.30,
    keyPos: [-8, 10, -7],
    fillColor: 0x45638c,
    fillIntensity: 0.44,
    hemiSky: 0x4e6c96,
    hemiGround: 0x131110,
    hemiIntensity: 0.54,
    rimColor: 0xd4a853,
    rimIntensity: 17.0,
    envIntensity: 0.52,
    nightGlow: 1.0,
  },
};

export function LandmarksCanvas3D(props: LandmarksCanvas3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const globePinsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const hotspotPinsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const [webglError, setWebglError] = useState(false);
  const [isLoadingModel, setIsLoadingModel] = useState(false);

  const propsRef = useRef(props);
  propsRef.current = props;
  const landmarkList = props.landmarks ?? LANDMARKS;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
        preserveDrawingBuffer: isSoftwareGl,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = isSoftwareGl ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-label', '交互式三维地球与世界建筑画布');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0x0b0e14);
    const sceneFog = new THREE.FogExp2(0x0b0e14, 0.015);
    scene.fog = sceneFog;

    // Bake 3 mood-matched HDR-range procedural PBR IBL environment maps (day, golden, night)
    // with studio key/fill sky lobes + ground bounce so metallic-roughness surfaces reflect
    // physically accurate daylight, sunset warmth, or moonlit city ambience.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const bakeMoodEnv = (cfg: {
      zenith: [number, number, number];
      horizon: [number, number, number];
      groundLow: [number, number, number];
      groundHigh: [number, number, number];
      sunDir: [number, number, number];
      sunColor: [number, number, number];
      fillDir: [number, number, number];
      fillColor: [number, number, number];
      sunPower: number;
    }) => {
      const envGeo = new THREE.SphereGeometry(60, 32, 16);
      const envMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          uZenith: { value: new THREE.Vector3(...cfg.zenith) },
          uHorizon: { value: new THREE.Vector3(...cfg.horizon) },
          uGroundLow: { value: new THREE.Vector3(...cfg.groundLow) },
          uGroundHigh: { value: new THREE.Vector3(...cfg.groundHigh) },
          uSunDir: { value: new THREE.Vector3(...cfg.sunDir).normalize() },
          uSunColor: { value: new THREE.Vector3(...cfg.sunColor) },
          uFillDir: { value: new THREE.Vector3(...cfg.fillDir).normalize() },
          uFillColor: { value: new THREE.Vector3(...cfg.fillColor) },
          uSunPower: { value: cfg.sunPower },
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uGroundLow;
          uniform vec3 uGroundHigh;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform vec3 uFillDir;
          uniform vec3 uFillColor;
          uniform float uSunPower;
          varying vec3 vDir;
          void main() {
            vec3 ray = normalize(vDir);
            vec3 sky = mix(uHorizon, uZenith, pow(max(0.0, ray.y), 0.55));
            vec3 terrain = mix(uGroundLow, uGroundHigh, clamp(1.0 + ray.y * 1.4, 0.0, 1.0));
            vec3 base = mix(terrain, sky, smoothstep(-0.04, 0.03, ray.y));
            float sunCore = pow(max(0.0, dot(ray, uSunDir)), uSunPower);
            float sunHalo = pow(max(0.0, dot(ray, uSunDir)), 8.0) * 0.35;
            float fillLobe = pow(max(0.0, dot(ray, uFillDir)), 6.0) * 0.42;
            float bandHighlight = exp(-pow((ray.y - 0.16) * 5.2, 2.0)) * 0.24;
            vec3 color = base + uSunColor * (sunCore + sunHalo) + uFillColor * fillLobe + uHorizon * bandHighlight;
            gl_FragColor = vec4(color, 1.0);
          }`,
      });
      const envMesh = new THREE.Mesh(envGeo, envMat);
      const envScene = new THREE.Scene();
      envScene.add(envMesh);
      const target = pmrem.fromScene(envScene, 0);
      envGeo.dispose();
      envMat.dispose();
      return target;
    };

    const envTargets: Record<LightingMood, THREE.WebGLRenderTarget> = {
      day: bakeMoodEnv({
        zenith: [0.34, 0.58, 0.94],
        horizon: [1.32, 1.34, 1.35],
        groundLow: [0.18, 0.16, 0.14],
        groundHigh: [0.42, 0.40, 0.37],
        sunDir: [-5, 11, 7],
        sunColor: [3.2, 2.85, 2.35],
        fillDir: [9, 5, 4],
        fillColor: [0.75, 0.92, 1.18],
        sunPower: 72,
      }),
      golden: bakeMoodEnv({
        zenith: [0.24, 0.32, 0.56],
        horizon: [1.55, 0.92, 0.52],
        groundLow: [0.12, 0.09, 0.07],
        groundHigh: [0.36, 0.24, 0.16],
        sunDir: [12, 5.5, 6],
        sunColor: [3.6, 2.1, 0.95],
        fillDir: [-8, 6, -4],
        fillColor: [0.46, 0.62, 0.96],
        sunPower: 48,
      }),
      night: bakeMoodEnv({
        zenith: [0.06, 0.11, 0.22],
        horizon: [0.28, 0.36, 0.52],
        groundLow: [0.04, 0.04, 0.05],
        groundHigh: [0.22, 0.17, 0.11],
        sunDir: [-8, 10, -7],
        sunColor: [1.15, 1.45, 2.05],
        fillDir: [6, 3, 7],
        fillColor: [1.35, 0.95, 0.46],
        sunPower: 56,
      }),
    };
    let appliedEnvMood: LightingMood = 'day';
    scene.environment = envTargets.day.texture;
    scene.environmentIntensity = 0.58;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      initW / Math.max(initH, 1),
      0.04,
      140,
    );
    const startPt = latLonToCartesian(...globeViewpoints.ALL, globeDistance(camera.aspect));
    camera.position.set(startPt.x, startPt.y, startPt.z);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 4.4;
    controls.maxDistance = globeDistance(camera.aspect) * 1.5;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;
    controls.target.set(0, 0, 0);
    controls.update();

    // 3-point architectural lighting rig
    const hemiLight = new THREE.HemisphereLight(0xd0e2f8, 0x26211c, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8eb, 2.85);
    keyLight.position.set(9, 13, 9);
    keyLight.castShadow = false;
    const shadowSize = isSoftwareGl ? 512 : 1536;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.012;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x9ec5ef, 1.25);
    fillLight.position.set(9, 4, 3);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xe6c989, 8.5, 28, 1.5);
    rimLight.position.set(-4, 6, -7);
    scene.add(rimLight);

    const earth = buildSatelliteEarth(
      renderer.capabilities.maxTextureSize,
      renderer.capabilities.getMaxAnisotropy(),
      {
        assetBaseUrl: propsRef.current.assetBaseUrl,
        landmarks: propsRef.current.landmarks ?? LANDMARKS,
      },
    );
    scene.add(earth.root);

    // Architecture host container
    const archStage = new THREE.Group();
    scene.add(archStage);
    const groundGeometry = new THREE.PlaneGeometry(160, 160);
    groundGeometry.rotateX(-Math.PI / 2);
    const groundMaterial = new THREE.ShadowMaterial({ opacity: 0.38 });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.position.y = -0.07;
    ground.receiveShadow = true;
    ground.visible = false;
    scene.add(ground);
    const contactGeometry = new THREE.PlaneGeometry(2, 2);
    contactGeometry.rotateX(-Math.PI / 2);
    const contactMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 groundUv;
        void main() {
          groundUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 groundUv;
        void main() {
          float radius = length(groundUv * 2.0 - 1.0);
          float shadow = exp(-radius * radius * 5.3) * (1.0 - smoothstep(0.67, 1.0, radius));
          gl_FragColor = vec4(0.008, 0.01, 0.016, shadow * 0.69);
        }
      `,
    });
    const contact = new THREE.Mesh(contactGeometry, contactMaterial);
    contact.position.y = -0.064;
    archStage.add(contact);
    contact.visible = false;
    const fitContactShadow = (bounds: THREE.Box3) => {
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      contact.position.set(center.x, ground.position.y + .006, center.z);
      contact.scale.set(size.x * 0.82, 1, size.z * 0.82);
      contact.visible = true;

      // Dynamically fit directional key light shadow frustum to the building's real silhouette
      const radius = Math.max(size.x, size.y, size.z) * 0.72 + 1.2;
      keyLight.shadow.camera.left = -radius;
      keyLight.shadow.camera.right = radius;
      keyLight.shadow.camera.top = radius + size.y * 0.28;
      keyLight.shadow.camera.bottom = -radius * 0.78;
      keyLight.shadow.camera.near = 0.8;
      keyLight.shadow.camera.far = Math.max(36, radius * 4.5);
      keyLight.shadow.camera.updateProjectionMatrix();
    };
    let currentArch: BuiltArchitecture | null = null;
    // Orbiting changes only the view. Reuse the light-space depth map until
    // a caster, the turntable, or the sun has actually moved.
    const shadowSun = new THREE.Vector3();
    let shadowRotation = 0;
    let shadowExplode = 0;
    let mountedLandmarkId: LandmarkId | null = null;
    let loadToken = 0;
    const globePosition = new THREE.Vector3();
    let globeAspect = camera.aspect;
    let appliedDisplayMode: MaterialDisplayMode = 'standard';
    let lastCommandSeq = -1;
    let fittedPreset: CameraPreset | null = 'overview';
    const closeObstacles: THREE.Object3D[] = [];
    const lastEye = new THREE.Vector3();
    const eyeMotion = new THREE.Vector3();
    const obstacleNormal = new THREE.Vector3();
    const obstacleTangent = new THREE.Vector3();
    const obstacleNormalMatrix = new THREE.Matrix3();
    const obstacleRay = new THREE.Raycaster();
    const obstacleHits: THREE.Intersection[] = [];
    let trackEye = false;
    let inspection: CloseInspection | undefined;

    const firstObstacleHit = (from: THREE.Vector3, direction: THREE.Vector3, distance: number) => {
      obstacleRay.set(from, direction);
      obstacleRay.far = distance;
      obstacleHits.length = 0;
      obstacleRay.intersectObjects(closeObstacles, false, obstacleHits);
      return obstacleHits[0];
    };

    const constrainCloseOrbit = (isFlying: boolean) => {
      if (!inspection || !closeObstacles.length) return;
      if (trackEye && !isFlying && currentExplode < .001) {
        camera.position.y = Math.max(inspection.minHeight, camera.position.y);
        eyeMotion.subVectors(camera.position, lastEye);
        const travel = eyeMotion.length();
        if (travel > .0001 && Math.min(camera.position.lengthSq(), lastEye.lengthSq()) < inspection.radiusSquared) {
          const { clearance } = inspection;
          eyeMotion.divideScalar(travel);
          archStage.updateMatrixWorld(true);
          const hit = firstObstacleHit(lastEye, eyeMotion, travel + clearance);
          if (hit?.face) {
            const advance = Math.min(travel, Math.max(0, hit.distance - clearance));
            obstacleNormal.copy(hit.face.normal)
              .applyNormalMatrix(obstacleNormalMatrix.getNormalMatrix(hit.object.matrixWorld));
            if (obstacleNormal.dot(eyeMotion) > 0) obstacleNormal.negate();
            obstacleTangent.copy(eyeMotion).addScaledVector(obstacleNormal, -eyeMotion.dot(obstacleNormal))
              .multiplyScalar(travel - advance);
            camera.position.copy(lastEye).addScaledVector(eyeMotion, advance);
            const slide = obstacleTangent.length();
            if (slide > .0001) {
              obstacleTangent.divideScalar(slide);
              const next = firstObstacleHit(camera.position, obstacleTangent, slide + clearance);
              camera.position.addScaledVector(obstacleTangent,
                next ? Math.min(slide, Math.max(0, next.distance - clearance)) : slide);
            }
            camera.lookAt(controls.target);
          }
          obstacleHits.length = 0;
        }
      }
      lastEye.copy(camera.position);
      trackEye = !isFlying;
    };

    const frameBuilding = (landmark: LandmarkItem, preset: CameraPreset) => {
      if (!currentArch) return;
      const model = currentArch.root;
      const parts = currentArch.explodables;
      const frameRestPosition = propsRef.current.explodeAmount === 0 && currentExplode > 0.001;
      if (frameRestPosition) {
        for (const part of parts) part.object.position.copy(part.basePos);
      }
      const [position, target] = buildingOverview(camera, model, landmark, preset);
      if (frameRestPosition) {
        for (const part of parts) part.object.position.addScaledVector(part.explodeVec, currentExplode);
      }

      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
      trackEye = false;
    };

    // Smooth scripted camera flight state
    let flightActive = false;
    const flightCamTargetPos = new THREE.Vector3();
    const flightLookTarget = new THREE.Vector3();

    const startFlight = (
      pos: [number, number, number],
      target: [number, number, number],
    ) => {
      flightCamTargetPos.set(pos[0], pos[1], pos[2]);
      flightLookTarget.set(target[0], target[1], target[2]);
      flightActive = true;
    };

    const onControlStart = () => {
      flightActive = false;
      fittedPreset = null;
    };
    controls.addEventListener('start', onControlStart);

    // Pre-allocated scratch math helpers (zero GC inside animation loop)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const _worldPos = new THREE.Vector3();
    const _worldNormal = new THREE.Vector3();
    const _toCam = new THREE.Vector3();
    const _proj = new THREE.Vector3();
    const _targetBg = new THREE.Color();
    const _targetKeyColor = new THREE.Color();
    const _targetFillColor = new THREE.Color();
    const _targetHemiSky = new THREE.Color();
    const _targetHemiGround = new THREE.Color();
    const _targetRimColor = new THREE.Color();
    const _targetKeyPos = new THREE.Vector3();

    let currentExplode = 0;
    let currentNightGlow = 0;
    let lastRaycastAt = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let localHoverId: LandmarkId | null = null;

    const updateNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    };

    const raycastLandmark = () => {
      earth.globeGroup.updateMatrixWorld();
      raycaster.setFromCamera(pointerNdc, camera);
      const surfaceDistance = raycaster.intersectObject(earth.surface, false)[0]?.distance ?? Infinity;
      for (const { distance, object } of raycaster.intersectObjects(earth.hitTargets, false)) {
        const id = object.userData.landmarkId as LandmarkId;
        if (distance < surfaceDistance && propsRef.current.filteredIds.has(id)) return id;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.activeLandmark !== null) return;
      const now = performance.now();
      if (now - lastRaycastAt < 45) return;
      lastRaycastAt = now;

      updateNdc(e);
      const hitId = raycastLandmark();
      if (hitId !== localHoverId) {
        localHoverId = hitId;
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
        propsRef.current.onHoverLandmark(hitId);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (propsRef.current.activeLandmark !== null) return;
      const travel = Math.hypot(
        e.clientX - pointerDownX,
        e.clientY - pointerDownY,
      );
      if (travel > 7) return; // drag, not click

      updateNdc(e);
      const id = raycastLandmark();
      if (id) propsRef.current.onSelectLandmark(id);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Keyboard orbit support on window
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const angle = e.key === 'ArrowLeft' ? 0.16 : -0.16;
        flightActive = false;
        fittedPreset = null;
        const offset = camera.position.clone().sub(controls.target);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        camera.position.copy(controls.target).add(offset);
        controls.update();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // Resize observer for crisp split-screen & window resizing
    let viewportW = initW;
    let viewportH = initH;
    let disposed = false;

    const updateFraming = () => {
      // The dossier can change the canvas width before ResizeObserver runs.
      viewportW = container.clientWidth || window.innerWidth;
      viewportH = container.clientHeight || window.innerHeight;
      const building = Boolean(propsRef.current.activeLandmark);
      camera.setViewOffset(viewportW, viewportH, 0, viewportH * (building ? 0.065 : 0.055), viewportW, viewportH);
      renderer.setSize(viewportW, viewportH, false);
    };
    const handleResize = () => {
      if (disposed) return;
      const previousAspect = camera.aspect;
      updateFraming();
      const { activeLandmark } = propsRef.current;
      if (!activeLandmark) {
        const ratio = globeDistance(camera.aspect) / globeDistance(previousAspect);
        camera.position.multiplyScalar(ratio);
        if (flightActive) flightCamTargetPos.multiplyScalar(ratio);
        controls.maxDistance = globeDistance(camera.aspect) * 1.5;
      } else if (fittedPreset) {
        frameBuilding(activeLandmark, fittedPreset);
      }
    };

    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(container);
    updateFraming();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastTime = performance.now();
    let frameId = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const started = performance.now();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED && performance.now() - started < 240) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 85);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 95);
      }
    };

    const syncStageIfNeeded = () => {
      const {
        activeLandmark,
        displayMode,
        cameraCommand,
      } = propsRef.current;

      const targetId = activeLandmark?.id ?? null;

      // Switch between Earth and Building model when selection changes
      if (targetId !== mountedLandmarkId) {
        // Save the visible globe once, even when stepping through several buildings.
        if (!mountedLandmarkId) {
          globePosition.copy(camera.position);
          globeAspect = camera.aspect;
        }
        mountedLandmarkId = targetId;
        flightActive = false;
        localHoverId = null;
        controls.enableDamping = Boolean(targetId) && !isSoftwareGl;
        keyLight.castShadow = Boolean(targetId);
        renderer.shadowMap.needsUpdate = Boolean(targetId);
        if (currentArch) {
          archStage.remove(currentArch.root);
          currentArch.dispose();
          currentArch = null;
        }
        currentExplode = 0;
        archStage.rotation.y = 0;
        inspection = targetId ? closeInspection[targetId] : undefined;
        ground.position.y = targetId === 'golden-gate-bridge' ? -.012 : -.07;
        camera.near = inspection?.near ?? (targetId === 'pisa-tower' || targetId === 'chichen-itza' ? .025 : .04);
        controls.enablePan = Boolean(inspection);
        closeObstacles.length = 0;
        trackEye = false;
        updateFraming();

        if (activeLandmark) {
          earth.root.visible = false;
          ground.visible = true;
          contact.visible = false;
          controls.minDistance = inspection?.minDistance ?? (targetId === 'pisa-tower' ? .5
            : targetId === 'chichen-itza' ? .8 : 3.5);
          controls.maxDistance = 36;
          controls.maxPolarAngle = Math.PI * (inspection?.maxPolar ?? .49);
          renderer.domElement.style.cursor = 'grab';
          const token = ++loadToken;
          setIsLoadingModel(true);
          void (async () => {
            try {
              const loadedArch = await loadArchitectureModel(activeLandmark.id);
              if (disposed || token !== loadToken) {
                loadedArch.dispose();
                return;
              }
              currentArch = loadedArch;
              appliedDisplayMode = propsRef.current.displayMode;
              currentArch.applyDisplayMode(appliedDisplayMode);
              archStage.add(currentArch.root);
              if (inspection) {
                const { obstacles } = inspection;
                currentArch.root.traverse((object) => {
                  if (object instanceof THREE.Mesh && obstacles.test(object.name)) {
                    object.geometry.computeBoundingBox();
                    closeObstacles.push(object);
                  }
                });
              }
              fitContactShadow(new THREE.Box3().setFromObject(currentArch.root));
              renderer.shadowMap.needsUpdate = true;
              fittedPreset = 'overview';
              frameBuilding(activeLandmark, fittedPreset);
              setIsLoadingModel(false);
            } catch (err) {
              if (!disposed && token === loadToken) {
                console.error(`Failed to load landmark "${activeLandmark.id}":`, err);
                setIsLoadingModel(false);
              }
            }
          })();
        } else {
          loadToken++;
          setIsLoadingModel(false);
          earth.root.visible = true;
          ground.visible = false;
          contact.visible = false;
          controls.minDistance = 4.4;
          controls.maxDistance = globeDistance(camera.aspect) * 1.5;
          controls.maxPolarAngle = Math.PI;
          controls.target.set(0, 0, 0);
          const scale = globeDistance(camera.aspect) / globeDistance(globeAspect);
          camera.position.copy(globePosition).multiplyScalar(scale);
        }
      }

      if (currentArch && displayMode !== appliedDisplayMode) {
        appliedDisplayMode = displayMode;
        currentArch.applyDisplayMode(displayMode);
        renderer.shadowMap.needsUpdate = true;
      }

      if (cameraCommand && cameraCommand.seq !== lastCommandSeq) {
        lastCommandSeq = cameraCommand.seq;
        fittedPreset = null;
        if ('globeRegion' in cameraCommand) {
          if (!activeLandmark) {
            earth.globeGroup.rotation.y = 0;
            const center = globeViewpoints[cameraCommand.globeRegion];
            const { x, y, z } = latLonToCartesian(...center, globeDistance(camera.aspect));
            startFlight([x, y, z], [0, 0, 0]);
          }
        } else if (activeLandmark && cameraCommand.preset) {
          flightActive = false;
          archStage.rotation.y = 0;
          fittedPreset = cameraCommand.preset;
          frameBuilding(activeLandmark, fittedPreset);
        } else if (activeLandmark) {
          archStage.rotation.y = 0;
          startFlight(cameraCommand.position, cameraCommand.target);
        }
      }
    };

    const globePins = earth.pins.map((pin) => {
      const anchor = latLonToCartesian(...labelCoordinates[pin.id], EARTH_RADIUS);
      return { ...pin, labelAnchor: new THREE.Vector3(anchor.x, anchor.y, anchor.z) };
    });
    const labelSizes = new WeakMap<HTMLButtonElement, { width: number; height: number }>();
    const projectedPosition = new THREE.Vector3();
    let projectedRotation = 0;
    let projectedIds: ReadonlySet<LandmarkId> | null = null;
    let projectedWidth = 0;
    let projectedHeight = 0;
    const projectOverlayPins = () => {
      const { activeLandmark, filteredIds } = propsRef.current;

      if (!activeLandmark) {
        if (projectedIds === filteredIds && projectedRotation === earth.globeGroup.rotation.y &&
          projectedPosition.distanceToSquared(camera.position) < 1e-12 &&
          projectedWidth === viewportW && projectedHeight === viewportH) return;
        projectedPosition.copy(camera.position);
        projectedRotation = earth.globeGroup.rotation.y;
        projectedIds = filteredIds;
        projectedWidth = viewportW;
        projectedHeight = viewportH;
        earth.globeGroup.updateMatrixWorld();
        const visibleLabels: Array<{ x: number; y: number; width: number; height: number }> = [];

        for (const pin of globePins) {
          const label = globePinsRef.current[pin.id];
          const marker = label?.parentElement;
          if (!label || !marker) continue;
          _worldPos.copy(pin.surfacePos).applyMatrix4(earth.globeGroup.matrixWorld);
          _worldNormal.copy(pin.normal).transformDirection(earth.globeGroup.matrixWorld);
          _toCam.copy(camera.position).sub(_worldPos).normalize();
          const facing = _worldNormal.dot(_toCam);
          _proj.copy(_worldPos).project(camera);
          if (!filteredIds.has(pin.id) || facing < 0.16 || _proj.z > 1 || Math.abs(_proj.x) > 0.97 || Math.abs(_proj.y) > 0.95) {
            marker.style.visibility = 'hidden';
            label.tabIndex = -1;
            continue;
          }

          const pinX = (_proj.x + 1) * 0.5 * viewportW;
          const pinY = (1 - _proj.y) * 0.5 * viewportH;
          marker.style.transform = `translate3d(${pinX.toFixed(1)}px, ${pinY.toFixed(1)}px, 0)`;
          marker.style.visibility = 'visible';

          _worldPos.copy(pin.labelAnchor).applyMatrix4(earth.globeGroup.matrixWorld);
          _proj.copy(_worldPos).project(camera);
          const x = (_proj.x + 1) * 0.5 * viewportW;
          const y = (1 - _proj.y) * 0.5 * viewportH;
          let size = labelSizes.get(label);
          if (!size) {
            size = { width: label.offsetWidth, height: label.offsetHeight };
            labelSizes.set(label, size);
          }
          // Occlusion may hide a name, but never changes its geographic anchor.
          const show = _worldPos.dot(camera.position) > EARTH_RADIUS ** 2 &&
            x >= size.width / 2 && x <= viewportW - size.width / 2 &&
            y >= size.height / 2 && y <= viewportH - size.height / 2 &&
            !visibleLabels.some((other) =>
              Math.abs(x - other.x) < (size.width + other.width) / 2 + 3 &&
              Math.abs(y - other.y) < (size.height + other.height) / 2 + 3,
            );
          label.style.visibility = show ? 'inherit' : 'hidden';
          label.tabIndex = show ? 0 : -1;
          marker.dataset.labelPlaced = String(show);
          if (!show) continue;

          visibleLabels.push({ x, y, ...size });
          const dx = x - pinX;
          const dy = y - pinY;
          label.style.left = `${dx.toFixed(1)}px`;
          label.style.top = `${dy.toFixed(1)}px`;
          marker.style.setProperty('--pin-line-length', `${Math.hypot(dx, dy).toFixed(1)}px`);
          marker.style.setProperty('--pin-line-angle', `${Math.atan2(dy, dx).toFixed(3)}rad`);
        }
      } else {
        projectedRotation = NaN;
        for (const hs of activeLandmark.hotspots) {
          const btn = hotspotPinsRef.current[hs.id];
          if (!btn) continue;
          _proj.set(...hs.markerPos).applyMatrix4(archStage.matrixWorld).project(camera);
          if (_proj.z > 1 || Math.abs(_proj.x) > 0.97 || Math.abs(_proj.y) > 0.95) {
            hidePin(btn);
            continue;
          }
          const sx = ((_proj.x + 1) * 0.5) * viewportW;
          const sy = ((-_proj.y + 1) * 0.5) * viewportH;
          btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          btn.style.visibility = 'visible';
          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
          btn.tabIndex = 0;
        }
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      syncStageIfNeeded();

      const {
        activeLandmark,
        autoRotate,
        explodeAmount,
        lightingMood,
        hoveredLandmarkId,
      } = propsRef.current;

      // Smooth Lighting Mood Transitions & Mood-Matched PBR IBL Environment
      const activeMood: LightingMood = activeLandmark ? lightingMood : 'day';
      if (activeMood !== appliedEnvMood) {
        appliedEnvMood = activeMood;
        scene.environment = envTargets[activeMood].texture;
      }
      const preset = LIGHTING_PRESETS[activeMood];
      const lerpRate = 1 - Math.exp(-4.5 * dt);

      _targetBg.setHex(preset.bg);
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        activeLandmark ? preset.envIntensity : 0.58,
        4.5,
        dt,
      );
      bgColor.lerp(_targetBg, lerpRate);
      sceneFog.color.copy(bgColor);
      sceneFog.density = THREE.MathUtils.damp(
        sceneFog.density,
        preset.fogDensity,
        4.5,
        dt,
      );

      _targetKeyColor.setHex(preset.keyColor);
      keyLight.color.lerp(_targetKeyColor, lerpRate);
      keyLight.intensity = THREE.MathUtils.damp(
        keyLight.intensity,
        preset.keyIntensity,
        4.5,
        dt,
      );
      _targetKeyPos.set(...preset.keyPos);
      keyLight.position.lerp(_targetKeyPos, lerpRate);

      _targetFillColor.setHex(preset.fillColor);
      fillLight.color.lerp(_targetFillColor, lerpRate);
      fillLight.intensity = THREE.MathUtils.damp(
        fillLight.intensity,
        preset.fillIntensity,
        4.5,
        dt,
      );

      _targetHemiSky.setHex(preset.hemiSky);
      hemiLight.color.lerp(_targetHemiSky, lerpRate);
      _targetHemiGround.setHex(preset.hemiGround);
      hemiLight.groundColor.lerp(_targetHemiGround, lerpRate);
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        preset.hemiIntensity,
        4.5,
        dt,
      );

      _targetRimColor.setHex(preset.rimColor);
      rimLight.color.lerp(_targetRimColor, lerpRate);
      rimLight.intensity = THREE.MathUtils.damp(
        rimLight.intensity,
        preset.rimIntensity,
        4.5,
        dt,
      );

      // Animate Globe Mode
      if (!activeLandmark) {
        if (autoRotate && !hoveredLandmarkId && !prefersReducedMotion && !flightActive) {
          earth.globeGroup.rotation.y += dt * 0.038;
        }
      } else if (currentArch) {
        // Animate Building Mode (smooth exploded separation + gentle optional turntable + night glow)
        currentExplode = THREE.MathUtils.damp(
          currentExplode,
          explodeAmount,
          7,
          dt,
        );
        for (const part of currentArch.explodables) {
          part.object.position
            .copy(part.basePos)
            .addScaledVector(part.explodeVec, currentExplode);
        }

        currentNightGlow = THREE.MathUtils.damp(
          currentNightGlow,
          preset.nightGlow,
          5,
          dt,
        );
        currentArch.applyNightGlow(currentNightGlow);

        if (autoRotate && !prefersReducedMotion && !isSoftwareGl && !flightActive) {
          archStage.rotation.y += dt * 0.18;
        }
      }

      // Smooth Camera Flight
      const wasFlying = flightActive;
      if (flightActive) {
        if (isSoftwareGl || prefersReducedMotion) {
          camera.position.copy(flightCamTargetPos);
          controls.target.copy(flightLookTarget);
          flightActive = false;
        } else {
          const dampAlpha = 1 - Math.exp(-5.8 * dt);
          if (activeLandmark?.id === 'pisa-tower' || activeLandmark?.id === 'chichen-itza') {
            // Keep opposing observation points connected around the building during a flight.
            const centre = activeLandmark.id === 'pisa-tower' ? .25 : 0;
            const fromX = camera.position.x - centre;
            const toX = flightCamTargetPos.x - centre;
            const fromAngle = Math.atan2(fromX, camera.position.z);
            const toAngle = Math.atan2(toX, flightCamTargetPos.z);
            const arc = toAngle - fromAngle;
            const angle = fromAngle + Math.atan2(Math.sin(arc), Math.cos(arc)) * dampAlpha;
            const radius = THREE.MathUtils.lerp(
              Math.hypot(fromX, camera.position.z), Math.hypot(toX, flightCamTargetPos.z), dampAlpha,
            );
            camera.position.set(
              centre + Math.sin(angle) * radius,
              THREE.MathUtils.lerp(camera.position.y, flightCamTargetPos.y, dampAlpha),
              Math.cos(angle) * radius,
            );
          } else {
            camera.position.lerp(flightCamTargetPos, dampAlpha);
          }
          controls.target.lerp(flightLookTarget, dampAlpha);
          if (
            camera.position.distanceTo(flightCamTargetPos) < 0.04 &&
            controls.target.distanceTo(flightLookTarget) < 0.04
          ) {
            if (!activeLandmark) camera.position.copy(flightCamTargetPos);
            flightActive = false;
          }
        }
      }

      controls.update();
      constrainCloseOrbit(wasFlying);
      if (currentExplode < 0.001 && currentArch?.constrainCamera?.(camera.position)) {
        camera.lookAt(controls.target);
      }
      if (!activeLandmark) earth.updateSun(camera);
      if (currentArch && (renderer.shadowMap.needsUpdate ||
        Math.abs(shadowRotation - archStage.rotation.y) > 0.002 ||
        Math.abs(shadowExplode - currentExplode) > 0.001 ||
        shadowSun.distanceToSquared(keyLight.position) > 0.0004)) {
        renderer.shadowMap.needsUpdate = true;
        shadowSun.copy(keyLight.position);
        shadowRotation = archStage.rotation.y;
        shadowExplode = currentExplode;
      }
      renderer.render(scene, camera);
      projectOverlayPins();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      if (disposed) return;
      if (document.hidden) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      } else {
        lastTime = performance.now();
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (!document.hidden) {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      controls.dispose();
      earth.dispose();
      if (currentArch) currentArch.dispose();
      groundGeometry.dispose();
      groundMaterial.dispose();
      contactGeometry.dispose();
      contactMaterial.dispose();
      keyLight.shadow.dispose();
      envTargets.day.dispose();
      envTargets.golden.dispose();
      envTargets.night.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b0e14] p-8 text-center">
        <p className="text-sm font-medium text-[#eae7e1]">
          当前浏览器环境暂不支持 WebGL 三维渲染
        </p>
        <p className="mt-2 text-xs text-[#8d93a0]">
          仍可通过地标索引浏览建筑介绍。
        </p>
      </div>
    );
  }

  const {
    activeLandmark,
    hoveredLandmarkId,
    activeHotspotId,
    onSelectLandmark,
    onHoverLandmark,
    onSelectHotspot,
  } = props;

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="landmarks-3d-canvas"
        data-mode={activeLandmark ? `building:${activeLandmark.id}` : 'globe'}
        data-earth-radius={EARTH_RADIUS}
        className={`absolute inset-0 cursor-grab active:cursor-grabbing ${
          !activeLandmark
            ? 'bg-[#04070d]'
            : props.lightingMood === 'golden'
              ? 'bg-[radial-gradient(ellipse_at_52%_47%,#4b3b33_0%,#232025_54%,#101217_100%)]'
              : props.lightingMood === 'night'
                ? 'bg-[radial-gradient(ellipse_at_52%_47%,#283545_0%,#171e2b_54%,#0b0e17_100%)]'
                : 'bg-[radial-gradient(ellipse_at_52%_47%,#44505b_0%,#282f39_54%,#141820_100%)]'
        }`}
      />

      {/* Accessible Projected Landmark Pins (Globe Mode) */}
      {!activeLandmark && (
        <div
          aria-label="地球表面可点击建筑地标"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {landmarkList.map((landmark) => {
            const isHovered = hoveredLandmarkId === landmark.id;
            return (
              <div
                key={landmark.id}
                data-globe-marker={landmark.id}
                className={`group absolute left-0 top-0 ${isHovered ? 'z-20' : 'z-10'}`}
                style={{ visibility: 'hidden' }}
              >
                <span aria-hidden="true" className="absolute left-0 top-0">
                  <span
                    className={`absolute left-0 top-0 hidden h-px w-[var(--pin-line-length)] origin-left rotate-[var(--pin-line-angle)] group-data-[label-placed=true]:block ${isHovered ? 'bg-[#ffdb8d]' : 'bg-[#f0cb7d]/50'}`}
                  />
                  <span
                    className={`absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffdb8d] ring-2 ring-[#121820]/80 ${isHovered ? 'size-2.5' : 'size-2'}`}
                  />
                </span>
                <button
                  ref={(el) => {
                    globePinsRef.current[landmark.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelectLandmark(landmark.id)}
                  onMouseEnter={() => onHoverLandmark(landmark.id)}
                  onMouseLeave={() => onHoverLandmark(null)}
                  onFocus={() => onHoverLandmark(landmark.id)}
                  onBlur={() => onHoverLandmark(null)}
                  tabIndex={-1}
                  title={landmark.nameZh}
                  className={`pointer-events-auto absolute inline-flex min-h-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center whitespace-nowrap rounded border px-1.5 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#f5da9d] ${isHovered ? 'border-[#f6d58d] bg-[#201b15] text-[#fff3d5]' : 'border-[#a88a50]/70 bg-[#0c111a]/95 text-[#fff2d4]'}`}
                  aria-label={`进入 ${landmark.nameZh}（${landmark.city}，${landmark.country}）三维建筑模型`}
                >
                  {globeShortNames[landmark.id] ?? landmark.nameZh}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightweight non-blocking loader for lazy building chunks */}
      {isLoadingModel && activeLandmark && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <div className="flex items-center gap-2.5 rounded-full border border-[#d4a853]/40 bg-[#0b0e14]/85 px-4 py-2 text-xs text-[#f0ece4]">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border border-[#d4a853]/30 border-t-[#d4a853]" />
            <span>正在加载 {activeLandmark.nameZh}</span>
          </div>
        </div>
      )}

      {/* Accessible Projected Structural Hotspot Pins (Building Mode) */}
      {activeLandmark && (
        <div
          aria-label="建筑结构观察点"
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
        >
          {activeLandmark.hotspots.map((hs, idx) => {
            const isSelected = activeHotspotId === hs.id;
            return (
              <button
                key={hs.id}
                ref={(el) => {
                  hotspotPinsRef.current[hs.id] = el;
                }}
                type="button"
                onClick={() => onSelectHotspot(hs)}
                tabIndex={-1}
                style={{ opacity: 0, visibility: 'hidden' }}
                className={`group absolute left-0 top-0 grid size-9 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#f5da9d] ${isSelected ? 'z-20' : 'z-10'}`}
                aria-label={`查看结构细节：${hs.label}`}
              >
                <span aria-hidden="true" className={`pointer-events-none grid size-[19px] place-items-center rounded-full border border-[#f0d89e]/65 font-mono-tabular text-[10px] ${isSelected ? 'bg-[#edcf8b] text-[#101215]' : 'bg-[#17212c]/90 text-[#f4e2ba]'}`}>
                  {idx + 1}
                </span>
                <span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded border border-[#d4a853]/55 bg-[#0f1219]/95 px-2 py-1 text-xs text-[#f0ece4] group-hover:block group-focus-visible:block">
                  {hs.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
