import * as THREE from '../vendor/three/three.module.js';
import { resolveSiteAsset } from './paths.js?v=1';
import { createSculptTools, createSurfaceLibrary } from './sculpt.js?v=6';
import { FEATURED_PHOTO, ROOMS } from './gallery.js?v=4';
import {
  clamp,
  controlModeLabel,
  damp,
  inferControlMode,
  isSoftwareRendererString,
} from './mechanics.js?v=1';

const LOADERS = {
  photo: () => import('./experiences/photo.js?v=10'),
  books: () => import('./experiences/books.js?v=10'),
  poems: () => import('./experiences/poems.js?v=10'),
  paintings: () => import('./experiences/paintings.js?v=10'),
  sport: () => import('./experiences/sport.js?v=10'),
  series: () => import('./experiences/series.js?v=10'),
  films: () => import('./experiences/films.js?v=10'),
  games: () => import('./experiences/games.js?v=10'),
  curate: () => import('./experiences/curate.js?v=10'),
};

const ENTRY = { x: 0, y: 3.05, z: 0.1, yaw: 0.21, pitch: 0.15, size: 9.2 };

function detectSoftwareWebGL() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoftwareRendererString(renderer);
  } catch {
    return false;
  }
}

export function createWorld({
  canvas,
  collections,
  onRoom,
  onSelect,
  onReady,
  onPending,
  onStatus,
  onControlHover,
  onControlPositions,
  shouldProjectControls,
  getCuratedItems,
  onMoveCurated,
  onCurationRequest,
}) {
  let dirty = true, activeId = null, requestedId = null, readyFrame = true, disposed = false;
  let pendingSelection = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const isSoftwareGl = detectSoftwareWebGL();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(devicePixelRatio, innerWidth < 700 ? 1.35 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const surfaces = createSurfaceLibrary(THREE);
  scene.environment = surfaces.environment;
  scene.environmentIntensity = 0.88;
  scene.background = new THREE.Color('#101218');
  scene.fog = new THREE.FogExp2('#101218', 0.0082);

  const camera = new THREE.OrthographicCamera(-30, 30, 20, -20, 0.1, 180);

  // Balanced 3-point museum architectural lighting rig
  const hemisphere = new THREE.HemisphereLight('#d8e4f7', '#26221e', 1.45);
  scene.add(hemisphere);

  const sunlight = new THREE.DirectionalLight('#fff1d4', 2.65);
  sunlight.position.set(-18, 36, 25);
  sunlight.castShadow = !isSoftwareGl;
  sunlight.shadow.mapSize.set(1024, 1024);
  Object.assign(sunlight.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 100 });
  sunlight.shadow.normalBias = 0.035;
  sunlight.shadow.bias = -0.00015;
  scene.add(sunlight);
  scene.add(sunlight.target);

  const fill = new THREE.DirectionalLight('#8da9d2', 0.92);
  fill.position.set(22, 12, -24);
  scene.add(fill);

  const rim = new THREE.DirectionalLight('#e4be73', 0.56);
  rim.position.set(12, 18, -16);
  scene.add(rim);

  const materials = new Map();
  const geometries = new Map();
  const textures = new Map();
  const picks = [];
  const pickMap = new Map();
  const statuses = new Map();
  let interactionSerial = 0, lastInteraction = null;
  const pavilions = new Map();

  const mat = (color, roughness = 0.65, metalness = 0) => {
    const key = `${color}:${roughness}:${metalness}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
    return materials.get(key);
  };

  const stone = surfaces.decorate(mat('#d8d4cb', 0.80));
  const cream = surfaces.decorate(mat('#f4f1ea', 0.42));
  const brass = surfaces.decorate(mat('#d4a853', 0.24, 0.90), 'metal');
  const walnut = surfaces.decorate(mat('#3e3129', 0.52), 'wood');
  const green = mat('#324844', 0.78);
  const dark = surfaces.decorate(mat('#181d26', 0.58), 'metal');

  function mesh(geometry, material, x = 0, y = 0, z = 0, parent = scene) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.castShadow = !isSoftwareGl;
    object.receiveShadow = !isSoftwareGl;
    parent.add(object);
    return object;
  }

  function box(w, h, d, material, x = 0, y = 0, z = 0, parent = scene) {
    const key = `b:${w}:${h}:${d}`;
    if (!geometries.has(key)) geometries.set(key, new THREE.BoxGeometry(w, h, d));
    return mesh(geometries.get(key), material, x, y, z, parent);
  }

  function cylinder(rt, rb, h, material, x = 0, y = 0, z = 0, parent = scene, segments = 48) {
    const key = `c:${rt}:${rb}:${h}:${segments}`;
    if (!geometries.has(key)) geometries.set(key, new THREE.CylinderGeometry(rt, rb, h, segments));
    return mesh(geometries.get(key), material, x, y, z, parent);
  }

  function texture(url) {
    if (!url) return null;
    if (!textures.has(url)) {
      const resolvedURL = resolveSiteAsset(url) || url;
      const t = new THREE.TextureLoader().load(resolvedURL, () => {
        for (const pavilion of pavilions.values()) pavilion.refreshTextures?.();
        invalidate();
      }, undefined, () => {
        document.dispatchEvent(new CustomEvent('world:asset-error', { detail: url }));
      });
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      textures.set(url, t);
    }
    return textures.get(url);
  }

  function image(url, w, h, parent = scene) {
    const m = new THREE.MeshBasicMaterial({ map: texture(url), color: url ? '#ffffff' : '#ded9c8', side: THREE.DoubleSide, toneMapped: false });
    return mesh(new THREE.PlaneGeometry(w, h), m, 0, 0, 0, parent);
  }

  function line(points, color = '#c49d56', parent = scene) {
    const vertices = points.map(p => p.isVector3 ? p : new THREE.Vector3(...p));
    const result = new THREE.Line(new THREE.BufferGeometry().setFromPoints(vertices), new THREE.LineBasicMaterial({ color }));
    parent.add(result);
    return result;
  }

  function label(text, w, h, parent = scene) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = Math.max(128, Math.round(1024 * h / w));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f4efdf'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#294039'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${Math.min(110, c.height * 0.48)}px Georgia, "Songti SC", "Microsoft YaHei", serif`;
    ctx.fillText(text, 512, c.height / 2, 950);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }), 0, 0, 0, parent);
  }

  const sculpt = createSculptTools(THREE, mesh);

  function register(object, descriptor, roomId = null) {
    const handlers = typeof descriptor === 'function' ? { onClick: descriptor } : descriptor || {};
    const key = `${roomId || 'world'}:${handlers.id || picks.length}`;
    const control = {
      object,
      handlers,
      roomId,
      key,
      mode: inferControlMode(handlers),
      anchor: handlers.anchor ? (handlers.anchor.isVector3 ? handlers.anchor.clone() : new THREE.Vector3(...handlers.anchor)) : null,
    };
    picks.push(control);
    pickMap.set(object, control);
    return control;
  }

  // ── Diegetic 3D Focus Ring (highlights hovered/panel-selected controls cleanly in 3D) ──
  const focusBeacon = new THREE.Group();
  focusBeacon.visible = false;
  focusBeacon.renderOrder = 25;
  const focusOuterMat = new THREE.MeshBasicMaterial({
    color: '#e6c274',
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const focusInnerMat = new THREE.MeshBasicMaterial({
    color: '#fff4d6',
    transparent: true,
    opacity: 0.45,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const focusOuterRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.37, 48), focusOuterMat);
  const focusInnerRing = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.245, 48), focusInnerMat);
  const focusTicks = new THREE.Group();
  const focusTickGeo = new THREE.PlaneGeometry(0.032, 0.12);
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2);
    const tick = new THREE.Mesh(focusTickGeo, focusOuterMat);
    tick.position.set(Math.sin(a) * 0.43, Math.cos(a) * 0.43, 0);
    tick.rotation.z = -a;
    tick.userData.pickThrough = true;
    focusTicks.add(tick);
  }
  focusOuterRing.userData.pickThrough = true;
  focusInnerRing.userData.pickThrough = true;
  focusBeacon.add(focusOuterRing, focusInnerRing, focusTicks);
  scene.add(focusBeacon);

  let panelHighlightKey = null;
  let activeVisualControl = null;

  function resolveControlWorldCenter(control) {
    if (!control || !visible(control.object)) return null;
    const movingAnchor = control.handlers.getAnchor?.();
    if (movingAnchor) {
      control.anchor = movingAnchor.isVector3 ? movingAnchor.clone() : new THREE.Vector3(...movingAnchor);
    }
    if (!control.anchor) {
      const center = new THREE.Box3().setFromObject(control.object).getCenter(new THREE.Vector3());
      control.anchor = control.object.worldToLocal(center);
    }
    return control.object.localToWorld(control.anchor.clone());
  }

  function updateFocusBeacon(nowTime) {
    const targetKey = grabbed?.control?.key || hoveredKey || panelHighlightKey;
    const targetControl = targetKey
      ? picks.find(p => p.key === targetKey && (p.roomId === activeId || (!activeId && p.handlers.overviewOnly)) && visible(p.object))
      : null;

    if (activeVisualControl && activeVisualControl !== targetControl) {
      activeVisualControl.handlers.onHover?.(false);
    }
    if (targetControl && targetControl !== activeVisualControl) {
      targetControl.handlers.onHover?.(true);
    }
    activeVisualControl = targetControl || null;

    if (!targetControl || (!activeId && !targetControl.handlers.overviewOnly)) {
      focusBeacon.visible = false;
      return;
    }

    const pos = resolveControlWorldCenter(targetControl);
    if (!pos) {
      focusBeacon.visible = false;
      return;
    }
    focusBeacon.visible = true;
    focusBeacon.position.copy(pos);
    focusBeacon.quaternion.copy(camera.quaternion);
    const baseRadius = targetControl.handlers.beaconRadius || (targetControl.handlers.onDrag ? 1.15 : 0.92);
    const pulse = reduce.matches ? 1 : 1 + Math.sin(nowTime * 4.2) * 0.05;
    const grabBoost = grabbed?.control === targetControl ? 1.12 : 1;
    focusBeacon.scale.setScalar(baseRadius * pulse * grabBoost);
    focusTicks.rotation.z = reduce.matches ? 0 : nowTime * 0.55;
    focusOuterMat.color.set(grabbed?.control === targetControl ? '#76d9a8' : '#e6c274');
    focusOuterMat.opacity = grabbed?.control === targetControl ? 0.98 : 0.86;
  }

  // ── Upgraded Architectural Entrance Pavilion ──
  const entrance = new THREE.Group();
  scene.add(entrance);
  const limestone = surfaces.decorate(mat('#2a2f3a', 0.84));
  const runnerStone = surfaces.decorate(mat('#1d212b', 0.78));
  const darkPlaster = surfaces.decorate(mat('#13161e', 0.86));
  const metal = surfaces.decorate(mat('#0e1118', 0.34, 0.80), 'metal');
  const warmMat = surfaces.decorate(mat('#ede7da', 0.72), 'cloth');
  const lightStrip = new THREE.MeshBasicMaterial({ color: '#ecc87c', toneMapped: false });
  const entryPhoto = collections.find(room => room.id === 'photo').items.find(item => item.id === FEATURED_PHOTO);

  // Architectural floor & recessed gallery backdrop
  box(24, 0.36, 30, darkPlaster, 0, -0.2, 3, entrance).castShadow = false;
  box(17.2, 9.2, 0.36, darkPlaster, 0, 4.15, -4.2, entrance);
  // Stepped travertine hero wall slab
  sculpt.rounded(11.4, 7.2, 0.46, limestone, entrance, [-0.08, 3.2, -2.75], 0.07);
  // Brass reveal inlay around the travertine wall
  sculpt.bevelFrame(11.1, 6.9, 0.045, 0.06, brass, entrance, [-0.08, 3.2, -2.51]);

  // Sculpted museum frame + inner linen mat + hero photograph
  const heroFrameGroup = new THREE.Group();
  heroFrameGroup.position.set(-0.08, 3.36, -2.38);
  entrance.add(heroFrameGroup);
  sculpt.rounded(8.16, 6.08, 0.16, metal, heroFrameGroup, [0, 0, -0.04], 0.05);
  sculpt.bevelFrame(7.72, 5.66, 0.06, 0.12, brass, heroFrameGroup, [0, 0, 0.04]);
  sculpt.rounded(7.64, 5.58, 0.02, warmMat, heroFrameGroup, [0, 0, 0.06], 0.015);
  const front = image(entryPhoto.image, 7.22, 5.18, heroFrameGroup);
  front.position.set(0, 0, 0.12);
  front.castShadow = false;

  // Overhead cantilevered brass museum picture lamp
  const picLamp = new THREE.Group();
  picLamp.position.set(-0.08, 6.6, -2.18);
  entrance.add(picLamp);
  for (const x of [-2.4, 2.4]) {
    sculpt.rounded(0.08, 0.08, 0.92, brass, picLamp, [x, 0.08, 0.25], 0.02);
    cylinder(0.08, 0.09, 0.06, metal, x, 0.08, -0.2, picLamp, 20).rotation.x = Math.PI / 2;
  }
  sculpt.rounded(5.4, 0.11, 0.18, metal, picLamp, [0, 0.06, 0.68], 0.03);
  box(5.1, 0.035, 0.07, lightStrip, 0, -0.005, 0.68, picLamp).castShadow = false;

  // Architectural side wing pilasters with vertical light reveals
  for (const [side, depth] of [[-1, 3.3], [1, 2.5]]) {
    box(1.42, 8.6, 5.3, darkPlaster, side * 6.18, 4.05, depth - 3.9, entrance);
    box(0.075, 7.1, 0.07, lightStrip, side * 5.44, 3.65, depth - 1.24, entrance).castShadow = false;
    box(0.04, 7.1, 0.04, brass, side * 5.42, 3.65, depth - 1.18, entrance);
  }
  box(14.8, 1.55, 4.3, darkPlaster, 0, 7.45, -1.6, entrance);
  box(9.6, 0.04, 0.08, lightStrip, -0.08, 6.68, -0.35, entrance).castShadow = false;

  // Stone gallery runner, brass sightline inlays, and subtle floor gallery rail
  box(8.5, 0.048, 11.0, runnerStone, -0.08, 0.0, 3.2, entrance).castShadow = false;
  box(0.036, 0.018, 10.4, brass, 4.02, 0.032, 3.35, entrance);
  box(0.036, 0.018, 10.4, brass, -4.18, 0.032, 3.35, entrance);
  // Subtle museum stanchion rail flanking the hero wall, leaving center plaque clear
  for (const x of [-3.35, 3.2]) {
    cylinder(0.028, 0.034, 0.56, brass, x, 0.29, -0.92, entrance, 18);
    cylinder(0.11, 0.13, 0.05, metal, x, 0.04, -0.92, entrance, 20);
  }
  cylinder(0.018, 0.018, 6.55, brass, -0.08, 0.52, -0.92, entrance, 16).rotation.z = Math.PI / 2;

  // Engraved brass museum plaque on low angled obsidian lectern in front of the stanchion rail
  const lectern = new THREE.Group();
  lectern.position.set(-0.08, 0.02, -0.45);
  entrance.add(lectern);
  sculpt.rounded(2.74, 0.14, 0.34, metal, lectern, [0, 0.07, -0.02], 0.025);
  const entryPlaque = sculpt.plaque(
    entryPhoto.title || 'The last red light',
    'FEATURED ARCHIVE · PHOTO',
    2.58,
    0.58,
    lectern,
    [0, 0.36, 0.18],
  );
  entryPlaque.rotation.x = -0.36;

  sculpt.contactShadow(5.8, 1.6, entrance, 0.028, 0.48, -0.08, -2.3);

  const heroHoverLight = new THREE.PointLight('#ffe5ad', 0, 12, 1.8);
  heroHoverLight.position.set(-0.08, 4.8, -1.2);
  entrance.add(heroHoverLight);

  register(front, {
    id: 'featured-photo',
    label: '入口主展摄影',
    hint: '点击进入摄影透光台展区',
    beaconRadius: 1.5,
    overviewOnly: true,
    onHover(isHovered) {
      heroHoverLight.intensity = isHovered ? 3.2 : 0;
      invalidate();
    },
    onClick: () => onRoom?.('photo'),
  });

  // ── Shared Room Architectural Shell ──
  const roomArchitecture = new THREE.Group();
  scene.add(roomArchitecture);
  roomArchitecture.visible = false;
  const roomWall = surfaces.decorate(new THREE.MeshStandardMaterial({ color: '#1a1e26', roughness: 0.88 }));
  const roomFloor = surfaces.decorate(new THREE.MeshStandardMaterial({ color: '#13161d', roughness: 0.88 }));
  box(52, 0.18, 46, roomFloor, 0, -0.12, 5, roomArchitecture).castShadow = false;
  box(44, 14, 0.32, roomWall, 0, 6.2, -9.2, roomArchitecture);
  box(44, 0.035, 0.06, lightStrip, 0, 0.42, -9.02, roomArchitecture).castShadow = false;
  box(44, 0.05, 0.08, brass, 0, 0.02, -8.98, roomArchitecture).castShadow = false;
  for (const x of [-8.4, 9.6]) {
    box(0.32, 14, 1.5, roomWall, x, 6.2, -8.4, roomArchitecture);
    box(0.035, 11.5, 0.04, brass, x > 0 ? x - 0.17 : x + 0.17, 5.8, -7.66, roomArchitecture).castShadow = false;
  }
  // Subtle inlaid brass gallery stage ring on the floor
  const stageRing = sculpt.ring(5.2, 0.018, brass, roomArchitecture, [0, 0.008, 0.2]);
  stageRing.rotation.x = Math.PI / 2;
  stageRing.castShadow = false;
  stageRing.userData.pickThrough = true;

  const pending = new Map();
  function loadPavilion(id) {
    if (pavilions.has(id)) return Promise.resolve(pavilions.get(id));
    if (pending.has(id)) return pending.get(id);
    const request = LOADERS[id]().then(({ buildExperience }) => {
      if (!disposed) return createPavilion(id, buildExperience);
    }).finally(() => pending.delete(id));
    pending.set(id, request);
    return request;
  }

  function createPavilion(id, buildExperience) {
    const room = collections.find(collection => collection.id === id);
    const exhibit = new THREE.Group();
    exhibit.visible = false;
    const kit = {
      THREE,
      collection: room,
      mesh,
      box,
      cylinder,
      material: mat,
      texture,
      image,
      assetURL: url => resolveSiteAsset(url) || url,
      brass,
      stone,
      cream,
      walnut,
      green,
      dark,
      line,
      label,
      sculpt,
      isSoftwareGl,
      register: (object, descriptor) => register(object, descriptor, id),
      invalidate,
      reducedMotion: () => reduce.matches,
      getDragScale: () => (camera.top - camera.bottom) / Math.max(canvas.clientHeight, 1),
      projectPoint: point => {
        const worldPoint = point?.isVector3 ? point.clone() : new THREE.Vector3(...point);
        const ndc = worldPoint.project(camera), rect = canvas.getBoundingClientRect();
        return { x: rect.left + (ndc.x + 1) * rect.width / 2, y: rect.top + (1 - ndc.y) * rect.height / 2 };
      },
      status: message => {
        statuses.set(id, String(message));
        if (activeId === id) onStatus?.({ id, message: String(message) });
      },
      getCuratedItems: () => getCuratedItems?.() || [],
      moveCurated: (itemId, targetIndex) => onMoveCurated?.(itemId, targetIndex),
      requestCuration: () => onCurationRequest?.(),
      onSelect: (category, index) => onSelect?.(category, index),
      onItemSelect: item => {
        const targetRoom = collections.find(r => r.id === item.category);
        const index = targetRoom?.items.findIndex(i => i.id === item.id) ?? -1;
        if (index >= 0) onSelect?.(item.category, index);
      },
    };

    let pavilion;
    const firstPick = picks.length;
    try {
      pavilion = buildExperience(kit);
    } catch (error) {
      for (const control of picks.splice(firstPick)) pickMap.delete(control.object);
      statuses.delete(id);
      throw error;
    }

    // Ground every exhibit with a soft architectural contact shadow unless it already builds one
    if (!pavilion.hasContactShadow) {
      sculpt.contactShadow(4.1, 3.2, pavilion.group, 0.012, 0.44, 0, 0.1);
    }

    const localLights = [];
    exhibit.add(pavilion.group);
    scene.add(exhibit);
    pavilion.group.traverse(object => {
      if (object.isLight) {
        localLights.push(object);
        object.visible = false;
        if (object.isSpotLight || object.isPointLight) object.castShadow = false;
      }
      if (object.isMesh) {
        const objectMaterials = [object.material].flat();
        if (isSoftwareGl) {
          object.castShadow = false;
          object.receiveShadow = false;
          for (const material of objectMaterials) {
            if (material && material.transmission > 0) {
              material.transmission = 0;
              material.transparent = true;
              material.opacity = Math.min(material.opacity || 1, 0.36);
              material.needsUpdate = true;
            }
          }
        } else if (
          objectMaterials.every(material => material &&
            (material.opacity < 0.95 || material.depthWrite === false || material.transmission > 0))
        ) {
          object.castShadow = false;
        }
      }
      if (object.isMesh && object.geometry?.attributes.position?.count > 8000 && object.geometry.type === 'TorusGeometry') {
        object.castShadow = false;
      }
    });
    const result = { ...pavilion, localLights, exhibit };
    pavilions.set(id, result);
    return result;
  }

  let width = 1, height = 1, last = 0, time = 0, flight = null, frame = 0;
  const state = { ...ENTRY };
  const targetState = { ...ENTRY };
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();

  function invalidate() { dirty = true; }
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    renderer.setSize(width, height, false); dirty = true;
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas.parentElement);

  function focusRoom(id, instant = false) {
    if (id && !LOADERS[id]) return;
    if (id !== requestedId) pendingSelection = null;
    requestedId = id;
    if (activeId !== id) {
      releaseDrag();
      panelHighlightKey = null;
      pavilions.get(activeId)?.setActive?.(false);
      if (id && !pavilions.has(id)) {
        readyFrame = false;
        onPending?.();
        loadPavilion(id).then(pavilion => {
          if (id === requestedId && !disposed) enterRoom(id, pavilion, instant);
        }).catch(error => {
          if (id !== requestedId || disposed) return;
          console.warn('Unable to open gallery room:', error.message);
          document.dispatchEvent(new Event('world:room-error'));
        });
        return;
      }
    }
    enterRoom(id, pavilions.get(id), instant);
  }

  function enterRoom(id, pavilion, instant) {
    const changed = activeId !== id;
    if (changed) pavilions.get(activeId)?.setActive?.(false);
    activeId = id;
    panelHighlightKey = null;
    hoveredKey = null;
    pavilion?.setActive?.(!document.hidden);
    for (const [key, exhibit] of pavilions) {
      exhibit.exhibit.visible = key === id;
      exhibit.localLights.forEach(light => { light.visible = key === id; });
    }
    entrance.visible = !id;
    roomArchitecture.visible = Boolean(id);
    onControlHover?.(null);

    const profile = ROOMS[id];
    const target = pavilion?.focus || new THREE.Vector3(0, 3, 0);
    const bgHex = profile?.color || '#101218';
    scene.background.set(bgHex);
    scene.fog.color.set(bgHex);
    if (profile) {
      roomWall.color.set(profile.color);
      roomFloor.color.set(profile.color).multiplyScalar(0.8);
    }

    sunlight.target.position.copy(target);
    sunlight.position.copy(target).add(new THREE.Vector3(-7, 19, 12));
    Object.assign(sunlight.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13 });
    sunlight.shadow.camera.updateProjectionMatrix();

    const to = profile ? { x: target.x, y: target.y, z: target.z, size: profile.size, yaw: profile.yaw, pitch: profile.pitch } : { ...ENTRY };
    Object.assign(targetState, to);
    flight = { from: { ...state }, to, start: performance.now(), duration: instant || reduce.matches ? 0 : 480 };
    if (changed && id === 'curate') pavilion.interact?.('refresh', getCuratedItems?.() || []);
    if (pavilion && pendingSelection !== null) {
      const selection = pendingSelection;
      pendingSelection = null;
      interact('select', selection);
    }
    if (id) onStatus?.({ id, message: statuses.get(id) || '' });
    if (!isSoftwareGl) renderer.shadowMap.needsUpdate = true;
    readyFrame = true;
    dirty = true;
  }

  function updateCamera() {
    const aspect = width / height;
    const profile = ROOMS[activeId];
    const fit = (profile?.span || 11.7) / ((profile?.size || ENTRY.size) * aspect);
    const size = state.size * Math.max(1, fit);
    camera.left = -size * aspect / 2; camera.right = size * aspect / 2;
    camera.top = size / 2; camera.bottom = -size / 2;
    camera.updateProjectionMatrix();
    const radius = 50, flat = Math.cos(state.pitch) * radius;
    camera.position.set(
      state.x + Math.sin(state.yaw) * flat,
      state.y + Math.sin(state.pitch) * radius,
      state.z + Math.cos(state.yaw) * flat,
    );
    camera.lookAt(state.x, state.y, state.z);
    camera.updateMatrixWorld();
  }

  let dragging = false, moved = false, dragDistance = 0, downX = 0, downY = 0, capturedPointer = null;
  let originX = 0, originY = 0, grabbed = null, hoveredKey = null;
  const dragPlane = new THREE.Plane(), dragOrigin = new THREE.Vector3(), dragPoint = new THREE.Vector3();
  const dragLocalOrigin = new THREE.Vector3();
  const dragParentInverse = new THREE.Matrix4();
  const occlusionRay = new THREE.Raycaster();
  const controlVisibility = new Map();
  const controlOccluders = new Map();
  let visibilityCheckedAt = 0, visibilityRoom = null;

  function visible(object) {
    for (let node = object; node; node = node.parent) if (!node.visible) return false;
    return true;
  }
  function belongsTo(object, parent) {
    for (let node = object; node; node = node.parent) if (node === parent) return true;
    return false;
  }
  function physicalMeshes() {
    const objects = [];
    const root = pavilions.get(activeId)?.group;
    root?.updateWorldMatrix(true, true);
    root?.traverse(object => {
      if (!object.isMesh || !visible(object) || object.userData.pickThrough) return;
      const solid = [object.material].flat().some(material => material && material.visible !== false &&
        material.colorWrite !== false && material.depthWrite !== false && material.opacity >= 0.95 && !material.wireframe);
      if (solid) objects.push(object);
    });
    return objects;
  }
  function obstructed(control, controlHit, probe, solids) {
    const previousFar = probe.far;
    probe.far = Math.max(0, controlHit.distance - 0.1);
    const blocking = probe.intersectObjects(solids, false).find(hit => !belongsTo(hit.object, control.object));
    probe.far = previousFar;
    return blocking?.object || null;
  }

  function controlList() {
    const rect = canvas.getBoundingClientRect();
    const now = performance.now();
    const checkVisibility = visibilityRoom !== activeId || now - visibilityCheckedAt > 240;
    const solids = checkVisibility ? physicalMeshes() : null;
    if (checkVisibility) { visibilityRoom = activeId; visibilityCheckedAt = now; }
    return picks.filter(p => p.roomId === activeId && p.handlers.label && !p.handlers.overviewOnly && visible(p.object)).map(p => {
      const position = resolveControlWorldCenter(p) || new THREE.Vector3();
      const ndc = position.clone().project(camera);
      if (checkVisibility) {
        occlusionRay.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
        const hit = occlusionRay.intersectObject(p.object, true).find(entry => visible(entry.object)) ||
          { distance: occlusionRay.ray.origin.distanceTo(position) };
        const blocker = obstructed(p, hit, occlusionRay, solids);
        controlVisibility.set(p.key, !blocker);
        controlOccluders.set(p.key, blocker ? blocker.name || blocker.parent?.name || blocker.geometry.type : null);
      }
      const mode = inferControlMode(p.handlers);
      return {
        id: p.key,
        label: p.handlers.label,
        hint: p.handlers.hint || '',
        mode,
        modeLabel: controlModeLabel(mode),
        stateText: typeof p.handlers.stateText === 'function' ? String(p.handlers.stateText() || '') : '',
        draggable: Boolean(p.handlers.onDrag),
        x: rect.left + (ndc.x + 1) * width / 2,
        y: rect.top + (1 - ndc.y) * height / 2,
        world: position.toArray(),
        visible: ndc.z >= -1 && ndc.z <= 1 && controlVisibility.get(p.key) !== false,
        occludedBy: controlOccluders.get(p.key) || null,
      };
    });
  }

  function setRay(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    ray.setFromCamera(pointer, camera);
  }

  function pick(event) {
    setRay(event);
    const objects = picks.filter(p => visible(p.object) && !(activeId && p.handlers.overviewOnly) && (!activeId || !p.roomId || p.roomId === activeId));
    const allowed = new Set(objects);
    const solids = activeId ? physicalMeshes() : [];
    const hits = ray.intersectObjects(objects.map(p => p.object), true);
    const checked = new Set();
    for (const hit of hits) {
      if (!visible(hit.object)) continue;
      for (let node = hit.object; node; node = node.parent) {
        const control = pickMap.get(node);
        if (control && allowed.has(control) && !checked.has(control)) {
          checked.add(control);
          if (!obstructed(control, hit, ray, solids)) return { control, hit };
        }
      }
    }
    if (activeId) {
      const tolerance = event.pointerType === 'touch' ? 26 : 13;
      const nearby = controlList().map(c => ({ ...c, distance: Math.hypot(c.x - event.clientX, c.y - event.clientY) }))
        .filter(c => c.visible && c.distance < tolerance).sort((a, b) => a.distance - b.distance)[0];
      if (nearby) {
        const control = picks.find(p => p.key === nearby.id), point = new THREE.Vector3(...nearby.world);
        const hit = { point, distance: ray.ray.origin.distanceTo(point) };
        if (!obstructed(control, hit, ray, solids)) return { control, hit };
      }
    }
    return null;
  }

  function context(event, control, hit, dx = 0, dy = 0) {
    setRay(event);
    const point = ray.ray.intersectPlane(dragPlane, dragPoint) ? dragPoint.clone() : (hit?.point || dragOrigin).clone();
    const localPoint = point.clone().applyMatrix4(dragParentInverse);
    return {
      event,
      point,
      localPoint,
      delta: localPoint.clone().sub(dragLocalOrigin),
      dx,
      dy,
      totalX: event.clientX - originX,
      totalY: event.clientY - originY,
      uv: hit?.uv,
      instanceId: hit?.instanceId,
      cancelled: event.type === 'pointercancel',
    };
  }

  function record(control, phase) {
    interactionSerial++;
    lastInteraction = { serial: interactionSerial, room: control.roomId, control: control.key, phase };
    if (!isSoftwareGl) renderer.shadowMap.needsUpdate = true;
    dirty = true;
  }

  function settleReducedMotion() {
    if (!reduce.matches) return;
    const pavilion = pavilions.get(activeId);
    const steps = activeId === 'sport' ? 150 : 2;
    for (let index = 0; index < steps; index++) pavilion?.update?.(time + index * 0.05, 0.05, true);
  }

  function hover(result, event) {
    const control = result?.control;
    const h = control?.handlers;
    const actionable = control && activeId === control.roomId && h.label && !h.overviewOnly;
    if (hoveredKey !== control?.key) {
      hoveredKey = control?.key || null;
      dirty = true;
      document.dispatchEvent(new CustomEvent('world:control-hover', { detail: actionable ? control.key : null }));
    }
    const mode = control ? inferControlMode(h) : 'inspect';
    onControlHover?.(actionable ? {
      id: control.key,
      label: h.label,
      hint: h.hint || (h.onDrag ? '拖动这个部件，观察装置变化。' : '点按这个部件。'),
      mode,
      modeLabel: controlModeLabel(mode),
      stateText: typeof h.stateText === 'function' ? String(h.stateText() || '') : '',
      draggable: Boolean(h.onDrag),
      x: event.clientX,
      y: event.clientY,
    } : null);
    canvas.style.cursor = actionable ? (h.onDrag ? 'grab' : 'pointer') : control ? 'pointer' : 'grab';
  }

  function pointerDown(event) {
    if (event.button !== 0 || event.isPrimary === false) return;
    dragging = true; moved = false; dragDistance = 0; downX = event.clientX; downY = event.clientY;
    originX = event.clientX; originY = event.clientY;
    const result = pick(event);
    grabbed = result && activeId && result.control.roomId === activeId && !result.control.handlers.overviewOnly ? result : null;
    if (grabbed) {
      dragOrigin.copy(grabbed.hit.point);
      dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), dragOrigin);
      const dragParent = grabbed.control.object.parent;
      if (dragParent) { dragParent.updateWorldMatrix(true, false); dragParentInverse.copy(dragParent.matrixWorld).invert(); }
      else dragParentInverse.identity();
      dragLocalOrigin.copy(dragOrigin).applyMatrix4(dragParentInverse);
      grabbed.control.handlers.onDown?.(context(event, grabbed.control, grabbed.hit));
      record(grabbed.control, 'down');
    }
    flight = null;
    capturedPointer = event.pointerId;
    canvas.setPointerCapture(capturedPointer);
    canvas.classList.add('is-dragging');
  }

  function pointerMove(event) {
    if (event.isPrimary === false) return;
    if (dragging) {
      const dx = event.clientX - downX, dy = event.clientY - downY;
      dragDistance += Math.abs(dx) + Math.abs(dy);
      if (dragDistance > 5) moved = true;
      if (grabbed) {
        const control = grabbed.control;
        control.handlers.onDrag?.(context(event, control, grabbed.hit, dx, dy));
        record(control, 'drag');
        hover(grabbed, event);
      } else {
        changeYaw(-dx * 0.006);
        targetState.pitch = clamp(targetState.pitch + dy * 0.004, 0.07, 1.12);
        if (reduce.matches) state.pitch = targetState.pitch;
      }
      downX = event.clientX; downY = event.clientY; dirty = true;
    } else hover(pick(event), event);
  }

  function pointerUp(event) {
    if (!dragging || capturedPointer !== event.pointerId) return;
    if (grabbed) {
      const { control, hit } = grabbed, ctx = context(event, control, hit);
      control.handlers.onUp?.(ctx);
      if (!moved && event.type !== 'pointercancel') control.handlers.onClick?.(ctx);
      settleReducedMotion();
      record(control, event.type === 'pointercancel' ? 'cancel' : moved ? 'release' : 'click');
    } else if (!moved && event.type !== 'pointercancel') {
      const picked = pick(event);
      if (picked?.control.roomId && picked.control.roomId !== activeId) onRoom?.(picked.control.roomId);
      else picked?.control.handlers.onClick?.({ event, point: picked.hit.point, uv: picked.hit.uv });
    }
    releaseDrag();
  }

  function releaseDrag() {
    if (capturedPointer !== null && canvas.hasPointerCapture(capturedPointer)) canvas.releasePointerCapture(capturedPointer);
    capturedPointer = null;
    dragging = false;
    grabbed = null;
    canvas.classList.remove('is-dragging');
    dirty = true;
  }

  function wheel(event) {
    event.preventDefault(); flight = null;
    targetState.size = clamp(targetState.size * (1 + Math.sign(event.deltaY) * 0.065), 5.6, 20);
    if (reduce.matches) state.size = targetState.size;
    dirty = true;
  }

  function changeYaw(amount) {
    targetState.yaw = clamp(targetState.yaw + amount, -0.95, 0.95);
    if (reduce.matches) state.yaw = targetState.yaw;
  }

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);
  canvas.addEventListener('pointerleave', () => {
    if (!dragging) {
      hoveredKey = null;
      dirty = true;
      onControlHover?.(null);
    }
  });
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stopLoop();
    document.dispatchEvent(new CustomEvent('world:context-lost'));
  });

  function visibility() {
    if (activeId === requestedId) pavilions.get(activeId)?.setActive?.(!document.hidden);
    if (!document.hidden) { last = performance.now(); dirty = true; }
  }
  document.addEventListener('visibilitychange', visibility);

  let rafId = 0, swTimerId = 0;

  function afterDraw(next) {
    if (disposed) return;
    if (!isSoftwareGl) {
      rafId = requestAnimationFrame(next);
      return;
    }
    const gl = renderer.getContext();
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      swTimerId = setTimeout(() => { rafId = requestAnimationFrame(next); }, 75);
      return;
    }
    gl.flush();
    const poll = () => {
      if (disposed) { gl.deleteSync(sync); return; }
      const s = gl.clientWaitSync(sync, 0, 0);
      if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) {
        gl.deleteSync(sync);
        swTimerId = setTimeout(() => { rafId = requestAnimationFrame(next); }, 75);
      } else {
        swTimerId = setTimeout(poll, 16);
      }
    };
    swTimerId = setTimeout(poll, 16);
  }

  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (swTimerId) { clearTimeout(swTimerId); swTimerId = 0; }
  }

  function tick(now) {
    if (disposed) return;
    if (document.hidden) {
      afterDraw(tick);
      return;
    }

    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    time += dt;

    if (flight) {
      const t = flight.duration && !reduce.matches ? Math.min((now - flight.start) / flight.duration, 1) : 1;
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      for (const key of Object.keys(flight.to)) state[key] = THREE.MathUtils.lerp(flight.from[key], flight.to[key], eased);
      dirty = true;
      if (t === 1) {
        Object.assign(targetState, flight.to);
        flight = null;
      }
    } else if (!reduce.matches) {
      const camKeys = ['yaw', 'pitch', 'size'];
      for (const key of camKeys) {
        if (Math.abs(state[key] - targetState[key]) > 0.0004) {
          state[key] = damp(state[key], targetState[key], 11, dt);
          dirty = true;
        } else {
          state[key] = targetState[key];
        }
      }
    }

    if (activeId && activeId === requestedId && !reduce.matches && pavilions.get(activeId)?.update) {
      pavilions.get(activeId).update?.(time, dt, true);
      dirty = true;
      if (!isSoftwareGl && frame++ % 10 === 0) renderer.shadowMap.needsUpdate = true;
    }

    if (hoveredKey || panelHighlightKey || grabbed) dirty = true;

    if (dirty) {
      updateCamera();
      updateFocusBeacon(time);
      renderer.render(scene, camera);
      dirty = false;
      if (activeId && shouldProjectControls?.()) onControlPositions?.(controlList());
      if (readyFrame && (activeId || front.material.map.image)) {
        readyFrame = false;
        onReady?.();
      }
    }

    afterDraw(tick);
  }

  resize();
  rafId = requestAnimationFrame(tick);

  function interact(action, index) {
    if (activeId !== requestedId) {
      if (action === 'select') pendingSelection = index;
      return;
    }
    const pavilion = pavilions.get(activeId);
    pavilion?.interact?.(action, index);
    if (reduce.matches && pavilion?.update) {
      for (let i = 0; i < 80; i++) pavilion.update(time + i * 0.05, 0.05, true);
    }
    if (!isSoftwareGl) renderer.shadowMap.needsUpdate = true;
    dirty = true;
  }

  return {
    focus: focusRoom,
    getControls: controlList,
    highlightControl(id) {
      const next = id || null;
      if (panelHighlightKey === next) return;
      panelHighlightKey = next;
      dirty = true;
    },
    activateControl(id, key = 'activate') {
      const control = picks.find(p => p.key === id && p.roomId === activeId);
      if (!control) return;
      const center = resolveControlWorldCenter(control) || new THREE.Vector3();
      const local = control.object.parent?.worldToLocal(center.clone()) || center.clone();
      const dx = key === 'ArrowLeft' ? -28 : key === 'ArrowRight' || key === 'activate' ? 28 : 0;
      const dy = key === 'ArrowUp' ? -28 : key === 'ArrowDown' ? 28 : 0;
      const ctx = {
        dx,
        dy,
        totalX: dx,
        totalY: dy,
        point: center,
        localPoint: local,
        delta: new THREE.Vector3(dx / 80, -dy / 80, 0),
        keyboard: true,
        event: { type: 'keyboard' },
      };
      control.handlers.onDown?.(ctx);
      if (control.handlers.onKey && key !== 'activate') control.handlers.onKey(key);
      else if (key === 'activate' && control.handlers.onClick) control.handlers.onClick(ctx);
      else control.handlers.onDrag?.(ctx);
      control.handlers.onUp?.(ctx);
      settleReducedMotion();
      record(control, 'keyboard');
    },
    interact,
    zoom(amount) {
      flight = null;
      targetState.size = clamp(targetState.size * amount, 5.6, 20);
      if (reduce.matches) state.size = targetState.size;
      dirty = true;
    },
    rotate(amount) {
      flight = null;
      changeYaw(amount);
      dirty = true;
    },
    getStats() {
      return {
        requested: requestedId,
        softwareGl: isSoftwareGl,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        textures: renderer.info.memory.textures,
        camera: { ...state, transitioning: Boolean(flight) },
        lastInteraction,
        active: activeId,
        state: pavilions.get(activeId)?.getState?.() || null,
        experiences: Object.fromEntries([...pavilions].map(([id, p]) => [id, p.getState?.() || null])),
        textureReadiness: [...textures].map(([url, tex]) => ({
          url,
          width: tex.image?.naturalWidth || tex.image?.width || 0,
          height: tex.image?.naturalHeight || tex.image?.height || 0,
          sourceVersion: tex.source.version,
          version: tex.version,
        })),
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      releaseDrag();
      for (const p of pavilions.values()) { p.setActive?.(false); p.dispose?.(); }
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerUp);
      canvas.removeEventListener('wheel', wheel);
      const gs = new Set(), ms = new Set(), ts = new Set(textures.values());
      scene.traverse(o => {
        if (o.geometry) gs.add(o.geometry);
        if (o.material) for (const m of [o.material].flat()) { ms.add(m); if (m.map) ts.add(m.map); }
      });
      scene.traverse(o => { if (o.isBatchedMesh || o.isInstancedMesh) o.dispose(); });
      gs.forEach(g => g.dispose()); ms.forEach(m => m.dispose()); ts.forEach(t => t.dispose());
      surfaces.dispose(); renderer.dispose();
    },
  };
}
