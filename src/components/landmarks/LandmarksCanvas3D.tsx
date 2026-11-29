import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  LANDMARKS,
  type LandmarkHotspot,
  type LandmarkId,
  type LandmarkItem,
} from '../../data/landmarks';
import { latLonToCartesian } from '../../utils/globeMath';
import {
  buildArchitectureModel,
  type BuiltArchitecture,
  type LightingMood,
  type MaterialDisplayMode,
} from './architectureBuilders';
import { buildProceduralEarth, EARTH_RADIUS } from './earthBuilder';

export type CameraPreset = 'overview' | 'low' | 'top';

export interface CameraFlightCommand {
  seq: number;
  position: [number, number, number];
  target: [number, number, number];
}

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
  globeFocusLandmarkId: LandmarkId | null;
  onSelectLandmark: (id: LandmarkId) => void;
  onHoverLandmark: (id: LandmarkId | null) => void;
  onSelectHotspot: (hotspot: LandmarkHotspot) => void;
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
    nightGlow: number;
  }
> = {
  day: {
    bg: 0x0b0e14,
    fogDensity: 0.015,
    keyColor: 0xfff7ea,
    keyIntensity: 2.35,
    keyPos: [9, 13, 9],
    fillColor: 0x9ec5ef,
    fillIntensity: 1.05,
    hemiSky: 0xd0e2f8,
    hemiGround: 0x26211c,
    hemiIntensity: 0.85,
    rimColor: 0xe6c989,
    rimIntensity: 7.5,
    nightGlow: 0.0,
  },
  golden: {
    bg: 0x100d0e,
    fogDensity: 0.018,
    keyColor: 0xffc67a,
    keyIntensity: 2.55,
    keyPos: [12, 5.5, 6],
    fillColor: 0x7698c8,
    fillIntensity: 0.88,
    hemiSky: 0xebba85,
    hemiGround: 0x1c1714,
    hemiIntensity: 0.78,
    rimColor: 0xf0ad55,
    rimIntensity: 11.5,
    nightGlow: 0.35,
  },
  night: {
    bg: 0x07090e,
    fogDensity: 0.02,
    keyColor: 0x8fb8ea,
    keyIntensity: 1.25,
    keyPos: [-8, 10, -7],
    fillColor: 0x45638c,
    fillIntensity: 0.65,
    hemiSky: 0x4e6c96,
    hemiGround: 0x131110,
    hemiIntensity: 0.55,
    rimColor: 0xd4a853,
    rimIntensity: 16.5,
    nightGlow: 1.0,
  },
};

export function LandmarksCanvas3D(props: LandmarksCanvas3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const globePinsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const hotspotPinsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const [webglError, setWebglError] = useState(false);

  const propsRef = useRef(props);
  propsRef.current = props;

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
        alpha: false,
        preserveDrawingBuffer: isSoftwareGl,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
    scene.background = bgColor;
    const sceneFog = new THREE.FogExp2(0x0b0e14, 0.015);
    scene.fog = sceneFog;

    // Zero-dependency procedural studio environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      initW / Math.max(initH, 1),
      0.1,
      140,
    );
    // Start facing Eurasia/Asia-Europe axis with generous breathing room around outer meridian ring
    const startPt = latLonToCartesian(26, 62, 9.4);
    camera.position.set(startPt.x, startPt.y, startPt.z);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 4.4;
    controls.maxDistance = 14.5;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;
    controls.target.set(0, 0, 0);
    controls.update();

    // 3-point architectural lighting rig
    const hemiLight = new THREE.HemisphereLight(0xd0e2f8, 0x26211c, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8eb, 2.85);
    keyLight.position.set(9, 13, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x9ec5ef, 1.25);
    fillLight.position.set(-9, 5, 6);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xe6c989, 8.5, 28, 1.5);
    rimLight.position.set(-4, 6, -7);
    scene.add(rimLight);

    // Build Procedural 3D Earth
    const earth = buildProceduralEarth();
    scene.add(earth.root);

    // Architecture host container
    const archStage = new THREE.Group();
    scene.add(archStage);
    let currentArch: BuiltArchitecture | null = null;
    let mountedLandmarkId: LandmarkId | null = null;
    let appliedDisplayMode: MaterialDisplayMode = 'standard';
    let lastCommandSeq = -1;
    let lastGlobeFocusId: LandmarkId | null = null;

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
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(earth.hitTargets, false);
      const hitId =
        hits.length > 0
          ? (hits[0].object.userData.landmarkId as LandmarkId)
          : null;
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
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(earth.hitTargets, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.landmarkId as LandmarkId;
        if (id) {
          propsRef.current.onSelectLandmark(id);
        }
      }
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

    const handleResize = () => {
      if (disposed) return;
      viewportW = container.clientWidth || window.innerWidth;
      viewportH = container.clientHeight || window.innerHeight;
      camera.aspect = viewportW / Math.max(viewportH, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(viewportW, viewportH, false);
    };

    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let elapsed = 0;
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
        globeFocusLandmarkId,
      } = propsRef.current;

      const targetId = activeLandmark?.id ?? null;

      // Switch between Earth and Building model when selection changes
      if (targetId !== mountedLandmarkId) {
        mountedLandmarkId = targetId;
        if (currentArch) {
          archStage.remove(currentArch.root);
          currentArch.dispose();
          currentArch = null;
        }
        currentExplode = 0;

        if (activeLandmark) {
          earth.root.visible = false;
          currentArch = buildArchitectureModel(activeLandmark.id);
          appliedDisplayMode = displayMode;
          currentArch.applyDisplayMode(displayMode);
          archStage.add(currentArch.root);
          controls.minDistance = 3.5;
          controls.maxDistance = 18.5;
          controls.maxPolarAngle = Math.PI * 0.49;
          renderer.domElement.style.cursor = 'grab';
          // Position camera cleanly on enter
          camera.position.set(...activeLandmark.defaultCamera.position);
          controls.target.set(...activeLandmark.defaultCamera.target);
          flightActive = false;
          controls.update();
        } else {
          earth.root.visible = true;
          controls.minDistance = 4.4;
          controls.maxDistance = 14.5;
          controls.maxPolarAngle = Math.PI;
          const pt = latLonToCartesian(26, 62, 8.6);
          startFlight([pt.x, pt.y, pt.z], [0, 0, 0]);
        }
      }

      if (currentArch && displayMode !== appliedDisplayMode) {
        appliedDisplayMode = displayMode;
        currentArch.applyDisplayMode(displayMode);
      }

      if (cameraCommand && cameraCommand.seq !== lastCommandSeq) {
        lastCommandSeq = cameraCommand.seq;
        startFlight(cameraCommand.position, cameraCommand.target);
      }

      // Smoothly spin camera to face a landmark on the globe when clicked from dock in Globe mode
      if (
        !activeLandmark &&
        globeFocusLandmarkId &&
        globeFocusLandmarkId !== lastGlobeFocusId
      ) {
        lastGlobeFocusId = globeFocusLandmarkId;
        const lm = LANDMARKS.find((l) => l.id === globeFocusLandmarkId);
        if (lm) {
          const surfacePt = latLonToCartesian(lm.lat, lm.lon, 7.8);
          const v = new THREE.Vector3(surfacePt.x, surfacePt.y, surfacePt.z);
          v.applyAxisAngle(new THREE.Vector3(0, 1, 0), earth.globeGroup.rotation.y);
          startFlight([v.x, v.y, v.z], [0, 0, 0]);
        }
      } else if (!globeFocusLandmarkId) {
        lastGlobeFocusId = null;
      }
    };

    const projectOverlayPins = () => {
      const { activeLandmark, filteredIds } = propsRef.current;

      if (!activeLandmark) {
        earth.globeGroup.updateMatrixWorld();
        for (const pin of earth.pins) {
          const btn = globePinsRef.current[pin.id];
          if (!btn) continue;
          const visibleByFilter = filteredIds.has(pin.id);
          if (!visibleByFilter) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            continue;
          }
          _worldPos
            .copy(pin.surfacePos)
            .addScaledVector(pin.normal, 0.28)
            .applyMatrix4(earth.globeGroup.matrixWorld);
          _worldNormal
            .copy(pin.normal)
            .transformDirection(earth.globeGroup.matrixWorld);
          _toCam.copy(camera.position).sub(_worldPos).normalize();
          const facing = _worldNormal.dot(_toCam);

          if (facing < 0.24) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            continue;
          }

          _proj.copy(_worldPos).project(camera);
          if (_proj.z > 1) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_proj.x + 1) * 0.5) * viewportW;
          const sy = ((-_proj.y + 1) * 0.5) * viewportH;
          const alpha = THREE.MathUtils.clamp((facing - 0.24) * 3.6, 0.2, 1);

          btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -125%)`;
          btn.style.opacity = alpha.toFixed(2);
          btn.style.pointerEvents = alpha > 0.3 ? 'auto' : 'none';
        }
      } else {
        for (const hs of activeLandmark.hotspots) {
          const btn = hotspotPinsRef.current[hs.id];
          if (!btn) continue;
          _proj.set(hs.markerPos[0], hs.markerPos[1], hs.markerPos[2]).project(camera);
          if (_proj.z > 1) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_proj.x + 1) * 0.5) * viewportW;
          const sy = ((-_proj.y + 1) * 0.5) * viewportH;
          btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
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
        filteredIds,
      } = propsRef.current;

      if (!prefersReducedMotion) {
        elapsed += dt;
      }

      // Smooth Lighting Mood Transitions
      const preset = activeLandmark
        ? LIGHTING_PRESETS[lightingMood]
        : LIGHTING_PRESETS.day;
      const lerpRate = 1 - Math.exp(-4.5 * dt);

      _targetBg.setHex(preset.bg);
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
        if (autoRotate && !prefersReducedMotion && !isSoftwareGl && !flightActive) {
          earth.globeGroup.rotation.y += dt * 0.085;
        }
        earth.meridianRing.rotation.y = elapsed * 0.035;
        earth.starField.rotation.y = elapsed * 0.008;

        for (const pin of earth.pins) {
          const active = filteredIds.has(pin.id);
          pin.group.visible = active;
          if (!active) continue;
          const isHovered = hoveredLandmarkId === pin.id;
          const targetScale = isHovered ? 1.55 : 1.0;
          const nextS = THREE.MathUtils.damp(pin.gem.scale.x, targetScale, 8, dt);
          pin.gem.scale.setScalar(nextS);
          pin.gem.rotation.y = elapsed * 1.4;
          const haloTarget = isHovered ? 1.8 : 1.05;
          const nextHalo = THREE.MathUtils.damp(pin.halo.scale.x, haloTarget, 7, dt);
          pin.halo.scale.setScalar(nextHalo);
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
      if (flightActive) {
        if (isSoftwareGl) {
          camera.position.copy(flightCamTargetPos);
          controls.target.copy(flightLookTarget);
          flightActive = false;
        } else {
          const dampAlpha = 1 - Math.exp(-5.8 * dt);
          camera.position.lerp(flightCamTargetPos, dampAlpha);
          controls.target.lerp(flightLookTarget, dampAlpha);
          if (
            camera.position.distanceTo(flightCamTargetPos) < 0.04 &&
            controls.target.distanceTo(flightLookTarget) < 0.04
          ) {
            flightActive = false;
          }
        }
      }

      controls.update();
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
      envTarget.dispose();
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
          您仍可通过下方地标索引列表浏览十座世界著名建筑的详细介绍。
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
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      {/* Accessible Projected Landmark Pins (Globe Mode) */}
      {!activeLandmark && (
        <div
          aria-label="地球表面可点击建筑地标"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {LANDMARKS.map((landmark) => {
            const isHovered = hoveredLandmarkId === landmark.id;
            return (
              <button
                key={landmark.id}
                ref={(el) => {
                  globePinsRef.current[landmark.id] = el;
                }}
                type="button"
                onClick={() => onSelectLandmark(landmark.id)}
                onMouseEnter={() => onHoverLandmark(landmark.id)}
                onMouseLeave={() => onHoverLandmark(null)}
                onFocus={() => onHoverLandmark(landmark.id)}
                onBlur={() => onHoverLandmark(null)}
                style={{ opacity: 0 }}
                className={`absolute left-0 top-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-1 text-[11px] font-medium transition-colors duration-150 ${
                  isHovered
                    ? 'z-20 border-[#d4a853] bg-[#171a22] text-[#f5efe4]'
                    : 'z-10 border-white/15 bg-[#0e1118]/92 text-[#d7dae2] hover:border-[#d4a853]/80 hover:text-white'
                }`}
                aria-label={`进入 ${landmark.nameZh}（${landmark.city}，${landmark.country}）三维建筑模型`}
              >
                <span
                  aria-hidden="true"
                  className="font-mono-tabular text-[10px] text-[#d4a853]"
                >
                  {landmark.index}
                </span>
                <span>{landmark.nameZh}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Accessible Projected Structural Hotspot Pins (Building Mode) */}
      {activeLandmark && (
        <div
          aria-label="建筑结构观察点"
          className="pointer-events-none absolute inset-0 overflow-hidden"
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
                style={{ opacity: 0 }}
                className={`absolute left-0 top-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-1 text-[11px] font-medium transition-colors duration-150 ${
                  isSelected
                    ? 'z-20 border-[#d4a853] bg-[#d4a853] text-[#0b0c0e]'
                    : 'z-10 border-[#d4a853]/55 bg-[#0f1219]/92 text-[#f0ece4] hover:border-[#d4a853] hover:bg-[#191d27]'
                }`}
                aria-label={`查看结构细节：${hs.label}`}
              >
                <span className="font-mono-tabular text-[10px]">
                  {idx + 1}
                </span>
                <span>{hs.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
