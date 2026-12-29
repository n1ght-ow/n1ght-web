import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  REGION_LABELS,
  type LandmarkHotspot,
  type LandmarkId,
  type LandmarkRegion,
} from './data/landmarks';
import { filterLandmarks, formatLatLon, wrapIndex } from './utils/globeMath';
import {
  getAllLandmarks,
  subscribeLandmarksRegistry,
} from './registry/registry';
import type {
  LightingMood,
  MaterialDisplayMode,
} from './engine/types';
import {
  LandmarksCanvas3D,
  type CameraFlightCommand,
  type CameraPreset,
} from './engine/LandmarksCanvas3D';

export interface LandmarksAppProps {
  onExit?: () => void;
  exitHref?: string;
  exitLabel?: string;
  assetBaseUrl?: string;
  containerClassName?: string;
}

const REGIONS: LandmarkRegion[] = [
  'ALL',
  'ASIA',
  'EUROPE',
  'AMERICAS',
  'AFRICA',
  'OCEANIA',
];

const DISPLAY_MODES: Array<{ id: MaterialDisplayMode; label: string }> = [
  { id: 'standard', label: '实体材质' },
  { id: 'maquette', label: '建筑白模' },
  { id: 'wireframe', label: '线框结构' },
];

const LIGHTING_MOODS: Array<{ id: LightingMood; label: string }> = [
  { id: 'day', label: '日照' },
  { id: 'golden', label: '黄昏' },
  { id: 'night', label: '夜色' },
];

export function LandmarksApp({
  onExit,
  exitHref,
  exitLabel = '首页',
  assetBaseUrl,
  containerClassName = 'relative mt-16 flex h-[calc(100dvh-4rem)] w-full overflow-hidden bg-[#0b0e14]',
}: LandmarksAppProps) {
  const landmarks = useSyncExternalStore(
    subscribeLandmarksRegistry,
    getAllLandmarks,
    getAllLandmarks,
  );
  const [activeId, setActiveId] = useState<LandmarkId | null>(null);
  const [region, setRegion] = useState<LandmarkRegion>('ALL');
  const [hoveredId, setHoveredId] = useState<LandmarkId | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [displayMode, setDisplayMode] =
    useState<MaterialDisplayMode>('standard');
  const [lightingMood, setLightingMood] = useState<LightingMood>('day');
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [cameraCommand, setCameraCommand] =
    useState<CameraFlightCommand | null>(null);
  const dossierRef = useRef<HTMLElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const returnButtonRef = useRef<HTMLButtonElement | null>(null);
  const globeHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const returnFocusId = useRef<LandmarkId | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (!e.matches) {
        setDossierOpen(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (dossierRef.current) {
      dossierRef.current.scrollTop = 0;
    }
  }, [activeId]);

  const filteredLandmarks = useMemo(
    () => filterLandmarks(landmarks, region, ''),
    [landmarks, region],
  );
  const filteredIdSet = useMemo(
    () => new Set<LandmarkId>(filteredLandmarks.map((l) => l.id)),
    [filteredLandmarks],
  );

  const activeLandmark = useMemo(
    () => (activeId ? landmarks.find((l) => l.id === activeId) ?? null : null),
    [landmarks, activeId],
  );

  const hoveredLandmark = useMemo(
    () =>
      hoveredId ? landmarks.find((l) => l.id === hoveredId) ?? null : null,
    [landmarks, hoveredId],
  );

  const activeHotspot = useMemo(
    () =>
      activeLandmark && activeHotspotId
        ? activeLandmark.hotspots.find((h) => h.id === activeHotspotId) ?? null
        : null,
    [activeLandmark, activeHotspotId],
  );

  const issueCameraFlight = useCallback(
    (position: [number, number, number], target: [number, number, number], preset?: CameraPreset) => {
      setCameraCommand((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        position,
        target,
        preset,
      }));
    },
    [],
  );

  const frameGlobe = useCallback((globeRegion: LandmarkRegion) => {
    setAutoRotate(false);
    setHoveredId(null);
    setCameraCommand((prev) => ({ seq: (prev?.seq ?? 0) + 1, globeRegion }));
  }, []);

  const handleSelectLandmark = useCallback((id: LandmarkId) => {
    returnFocusId.current ??= id;
    setActiveId(id);
    setHoveredId(null);
    setExplodeAmount(0);
    setActiveHotspotId(null);
    setDisplayMode('standard');
    setAutoRotate(false);
    if (window.innerWidth >= 1024) {
      setDossierOpen(true);
    }
  }, []);

  const handleReturnToGlobe = useCallback(() => {
    setActiveId(null);
    setActiveHotspotId(null);
    setExplodeAmount(0);
    setAutoRotate(false);
  }, []);

  useEffect(() => {
    if (activeId) {
      returnButtonRef.current?.focus({ preventScroll: true });
      return;
    }
    if (returnFocusId.current) {
      const chip = dockRef.current?.querySelector<HTMLButtonElement>(`[data-landmark-id="${returnFocusId.current}"]`);
      (chip ?? globeHeadingRef.current)?.focus();
      returnFocusId.current = null;
    }
  }, [activeId]);

  const handleSelectHotspot = useCallback(
    (hotspot: LandmarkHotspot) => {
      setActiveHotspotId(hotspot.id);
      if (hotspot.explode !== undefined) setExplodeAmount(hotspot.explode);
      setAutoRotate(false);
      issueCameraFlight(hotspot.cameraPos, hotspot.lookTarget);
    },
    [issueCameraFlight],
  );

  const handleCameraPreset = useCallback(
    (preset: CameraPreset) => {
      if (!activeLandmark) return;
      setActiveHotspotId(null);
      const base = activeLandmark.defaultCamera;
      issueCameraFlight(base.position, base.target, preset);
    },
    [activeLandmark, issueCameraFlight],
  );

  const handleResetGlobe = useCallback(() => frameGlobe(region), [frameGlobe, region]);

  const handleStepLandmark = useCallback(
    (delta: number) => {
      if (!activeId) return;
      const idx = landmarks.findIndex((l) => l.id === activeId);
      const next = landmarks[wrapIndex(idx, delta, landmarks.length)];
      if (next) handleSelectLandmark(next.id);
    },
    [landmarks, activeId, handleSelectLandmark],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Escape' && activeId) {
        e.preventDefault();
        handleReturnToGlobe();
      } else if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeId, handleReturnToGlobe]);

  return (
    <section
      aria-label="世界建筑三维地球"
      className={containerClassName}
    >
      {/* Primary Unobstructed 3D Viewport */}
      <div className="relative flex-1 overflow-hidden">
        <LandmarksCanvas3D
          landmarks={landmarks}
          assetBaseUrl={assetBaseUrl}
          activeLandmark={activeLandmark}
          filteredIds={filteredIdSet}
          hoveredLandmarkId={hoveredId}
          activeHotspotId={activeHotspotId}
          autoRotate={autoRotate}
          explodeAmount={explodeAmount}
          displayMode={displayMode}
          lightingMood={lightingMood}
          cameraCommand={cameraCommand}
          onSelectLandmark={handleSelectLandmark}
          onHoverLandmark={setHoveredId}
          onSelectHotspot={handleSelectHotspot}
        />

        {/* Minimal Top-Left Header Bar (solid surface, zero backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute inset-x-4 top-4 z-20 flex items-start justify-between gap-3 sm:inset-x-6 sm:top-5">
          <div className="pointer-events-auto max-w-md">
            {!activeLandmark ? (
              <>
                <div className="flex items-center gap-2 text-xs text-[#8f96a3]">
                  {onExit ? (
                    <>
                      <button
                        type="button"
                        onClick={onExit}
                        className="cursor-pointer transition-colors hover:text-[#d4a853]"
                      >
                        {exitLabel}
                      </button>
                      <span aria-hidden="true">/</span>
                    </>
                  ) : exitHref ? (
                    <>
                      <a
                        href={exitHref}
                        className="cursor-pointer transition-colors hover:text-[#d4a853]"
                      >
                        {exitLabel}
                      </a>
                      <span aria-hidden="true">/</span>
                    </>
                  ) : null}
                  <a className="text-[#aab2bf] hover:text-[#f0d89e]" href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/" target="_blank" rel="noreferrer">
                    NASA 地球影像
                  </a>
                </div>
                <h1 ref={globeHeadingRef} tabIndex={-1} className="mt-1 text-xl font-semibold tracking-tight text-[#f5f2ec] sm:text-2xl">
                  世界建筑
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[#a8aeb9]">
                  {hoveredLandmark
                    ? `${hoveredLandmark.nameZh} · ${hoveredLandmark.city}，${hoveredLandmark.country}`
                    : '拖动地球，选择地标查看建筑。'}
                </p>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <button
                    ref={returnButtonRef}
                    type="button"
                    onClick={handleReturnToGlobe}
                    className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#d4a853] transition-colors hover:text-[#f0d89e]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>返回地球</span>
                  </button>
                  <span aria-hidden="true" className="text-white/25">
                    /
                  </span>
                  <span className="font-mono-tabular text-[#959ba8]">
                    {activeLandmark.index} · {activeLandmark.city} ·{' '}
                    {activeLandmark.country}
                  </span>
                </div>
                <h1 className="mt-1 text-lg font-semibold tracking-tight text-[#f5f2ec] sm:text-xl">
                  {activeLandmark.nameZh}
                </h1>
                <p className="mt-0.5 text-xs text-[#9ca2af]">
                  {activeLandmark.nameEn} · {activeLandmark.year} ·{' '}
                  {activeLandmark.height}
                </p>
              </>
            )}
          </div>

          {/* Single Toggle Button for Architectural Dossier Drawer (Building Mode) */}
          {activeLandmark && (
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDossierOpen((o) => !o)}
                aria-expanded={dossierOpen}
                className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-[#d4a853]/45 bg-[#0e1118]/94 px-3.5 text-xs font-medium text-[#f0d89e] transition-colors hover:border-[#d4a853] hover:bg-[#181c26]"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dossierOpen ? '收起介绍' : '建筑介绍'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Hotspot Detail Banner (Bottom-Left subtle callout only when a hotspot is actively inspected) */}
        {activeLandmark && activeHotspot && !dockCollapsed && (
          <div className="pointer-events-none absolute bottom-52 left-4 right-4 z-10 max-w-sm sm:bottom-28 sm:right-auto rounded-md border border-[#d4a853]/40 bg-[#0e1118]/96 px-4 py-3 sm:left-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-tabular text-[11px] text-[#d4a853]">
                  结构观察点 · {activeHotspot.label}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#f2efe9]">
                  {activeHotspot.partName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activeHotspot.explode !== undefined) setExplodeAmount(0);
                  handleCameraPreset('overview');
                }}
                aria-label="关闭结构说明"
                className="pointer-events-auto inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-[#8f96a3] hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#c6cbd4]">
              {activeHotspot.detail}
            </p>
          </div>
        )}

        {/* Unified Collapsible Bottom Control Dock (Zero Center Occlusion) */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center px-3 transition-transform duration-300 ${
            dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            aria-expanded={!dockCollapsed}
            className="pointer-events-auto mb-1 inline-flex h-7 cursor-pointer items-center gap-1 rounded-t-md border border-b-0 border-white/[0.12] bg-[#0f1219]/95 px-3 text-[11px] text-[#b4bac6] transition-colors hover:text-white"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>展开控制台</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>收起控制台</span>
              </>
            )}
          </button>

          <div className="pointer-events-auto w-full max-w-[960px] rounded-md border border-white/[0.12] bg-[#0e1118]/96 px-3.5 py-2.5">
            {!activeLandmark ? (
              /* GLOBE MODE DOCK */
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
                  <div
                    role="group"
                    aria-label="按大洲筛选地标"
                    className="flex flex-wrap items-center gap-1"
                  >
                    {REGIONS.map((r) => {
                      const active = region === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setRegion(r);
                            frameGlobe(r);
                          }}
                          aria-pressed={active}
                          className={`inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                            active
                              ? 'bg-[#d4a853] font-medium text-[#0b0c0e]'
                              : 'text-[#a6acb8] hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          {REGION_LABELS[r]}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAutoRotate((a) => !a)}
                      aria-pressed={autoRotate}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-white/[0.12] px-2.5 text-xs text-[#d6dae2] transition-colors hover:border-[#d4a853]/60 hover:text-white"
                    >
                      {autoRotate ? (
                        <>
                          <Pause className="h-3.5 w-3.5 text-[#d4a853]" aria-hidden="true" />
                          <span>暂停自转</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 text-[#d4a853]" aria-hidden="true" />
                          <span>自动旋转</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetGlobe}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-white/[0.12] px-2.5 text-xs text-[#d6dae2] transition-colors hover:border-[#d4a853]/60 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>复位视角</span>
                    </button>
                  </div>
                </div>

                <div
                  ref={dockRef}
                  aria-label="世界地标快捷入口"
                  className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
                >
                  {filteredLandmarks.map((lm) => (
                    <button
                      key={lm.id}
                      data-landmark-id={lm.id}
                      type="button"
                      onClick={() => handleSelectLandmark(lm.id)}
                      onMouseEnter={() => setHoveredId(lm.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded border border-white/[0.09] bg-[#141821] px-3 text-xs text-[#e3e0d9] transition-colors hover:border-[#d4a853]/70 hover:bg-[#1a1f2b] hover:text-white"
                    >
                      <span className="font-mono-tabular text-[11px] text-[#d4a853]">
                        {lm.index}
                      </span>
                      <span>{lm.nameZh}</span>
                      <span className="text-[11px] text-[#89909d]">
                        {lm.city}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* BUILDING INSPECTOR MODE DOCK */
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
                {/* Exploded View Slider */}
                <label className="flex min-w-[190px] flex-1 items-center gap-2.5 text-xs text-[#c8cdd7]">
                  <span className="whitespace-nowrap text-[#9ca2af]">
                    结构拆解
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(explodeAmount * 100)}
                    onChange={(e) =>
                      setExplodeAmount(Number(e.target.value) / 100)
                    }
                    aria-label="建筑结构拆解程度"
                    className="h-1.5 flex-1 cursor-pointer accent-[#d4a853]"
                  />
                  <span className="w-9 text-right font-mono-tabular text-[11px] text-[#d4a853]">
                    {Math.round(explodeAmount * 100)}%
                  </span>
                </label>

                {/* Material Mode */}
                <div
                  role="group"
                  aria-label="材质模式"
                  className="flex items-center gap-1 rounded bg-[#141821] p-0.5"
                >
                  {DISPLAY_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDisplayMode(m.id)}
                      aria-pressed={displayMode === m.id}
                      className={`h-8 cursor-pointer whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                        displayMode === m.id
                          ? 'bg-[#d4a853] font-medium text-[#0b0c0e]'
                          : 'text-[#a6acb8] hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Lighting Mood */}
                <div
                  role="group"
                  aria-label="光照氛围"
                  className="flex items-center gap-1 rounded bg-[#141821] p-0.5"
                >
                  {LIGHTING_MOODS.map((mood) => (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => setLightingMood(mood.id)}
                      className={`h-8 cursor-pointer whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                        lightingMood === mood.id
                          ? 'bg-white/[0.14] font-medium text-[#f5f2ec]'
                          : 'text-[#9aa0ad] hover:text-white'
                      }`}
                    >
                      {mood.label}
                    </button>
                  ))}
                </div>

                {/* Camera Presets & Rotation */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleCameraPreset('overview')}
                    className="h-8 cursor-pointer whitespace-nowrap rounded border border-white/[0.1] px-2.5 text-xs text-[#cfd4de] hover:border-[#d4a853]/60 hover:text-white"
                  >
                    全景
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCameraPreset('low')}
                    className="h-8 cursor-pointer whitespace-nowrap rounded border border-white/[0.1] px-2.5 text-xs text-[#cfd4de] hover:border-[#d4a853]/60 hover:text-white"
                  >
                    仰视
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCameraPreset('top')}
                    className="h-8 cursor-pointer whitespace-nowrap rounded border border-white/[0.1] px-2.5 text-xs text-[#cfd4de] hover:border-[#d4a853]/60 hover:text-white"
                  >
                    俯视
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoRotate((a) => !a)}
                    aria-pressed={autoRotate}
                    aria-label={autoRotate ? '暂停旋转模型' : '旋转模型'}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-white/[0.1] text-[#d4a853] hover:border-[#d4a853]/60"
                  >
                    {autoRotate ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Editorial Architectural Dossier Panel (Sibling Layout on Desktop — Zero Canvas Overlap) */}
      {activeLandmark && dossierOpen && (
        <aside
          ref={dossierRef}
          aria-label={`${activeLandmark.nameZh} 建筑介绍`}
          className="fixed inset-x-0 bottom-0 top-16 z-30 flex flex-col overflow-y-auto border-l border-white/[0.09] bg-[#0e1016] lg:static lg:z-auto lg:w-[380px] lg:shrink-0"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
            <div className="flex items-center gap-2 font-mono-tabular text-xs text-[#d4a853]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatLatLon(activeLandmark.lat, activeLandmark.lon)}</span>
            </div>
            <button
              type="button"
              onClick={() => setDossierOpen(false)}
              aria-label="关闭建筑介绍面板"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#9aa0ad] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-6 px-6 py-6">
            <div>
              <p className="text-xs text-[#9ca2af]">
                {activeLandmark.city} · {activeLandmark.country} ·{' '}
                {activeLandmark.style}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#f5f2ec]">
                {activeLandmark.nameZh}
              </h2>
              <p className="mt-0.5 text-sm text-[#a6acb8]">
                {activeLandmark.nameEn}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#e0c892]">
                {activeLandmark.tagline}
              </p>
            </div>

            <div className="border-t border-white/[0.08] pt-5">
              <h3 className="text-xs font-medium tracking-wide text-[#959ba8]">
                建筑概览
              </h3>
              <p className="mt-2.5 text-sm leading-[1.75] text-[#d5d8e0]">
                {activeLandmark.overview}
              </p>
            </div>

            <div className="border-t border-white/[0.08] pt-5">
              <h3 className="text-xs font-medium tracking-wide text-[#959ba8]">
                结构与营造亮点
              </h3>
              <p className="mt-2.5 text-sm leading-[1.75] text-[#c3c8d2]">
                {activeLandmark.engineeringNote}
              </p>
            </div>

            {/* Key Specifications */}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/[0.08] pt-5">
              {activeLandmark.specs.map((spec) => (
                <div key={spec.label}>
                  <dt className="text-[11px] text-[#8a909d]">{spec.label}</dt>
                  <dd className="mt-0.5 font-mono-tabular text-xs text-[#eae7e1]">
                    {spec.value}
                  </dd>
                </div>
              ))}
              <div className="col-span-2">
                <dt className="text-[11px] text-[#8a909d]">主持建造 / 建筑师</dt>
                <dd className="mt-0.5 text-xs text-[#eae7e1]">
                  {activeLandmark.architect}
                </dd>
              </div>
            </dl>

            {/* Interactive Hotspots Index */}
            <div className="border-t border-white/[0.08] pt-5">
              <h3 className="text-xs font-medium tracking-wide text-[#959ba8]">
                三维结构观察点（点击聚焦）
              </h3>
              <div className="mt-3 space-y-2">
                {activeLandmark.hotspots.map((hs, idx) => {
                  const isCurrent = activeHotspotId === hs.id;
                  return (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => handleSelectHotspot(hs)}
                      className={`w-full cursor-pointer rounded border px-3.5 py-3 text-left transition-colors ${
                        isCurrent
                          ? 'border-[#d4a853] bg-[#d4a853]/12'
                          : 'border-white/[0.08] bg-[#141720] hover:border-white/[0.22]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#f2efe9]">
                          {idx + 1}. {hs.label}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#d4a853]">
                          聚焦 ↗
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#989fab]">
                        {hs.partName}
                      </p>
                      {isCurrent && (
                        <p className="mt-2 border-t border-white/[0.08] pt-2 text-xs leading-relaxed text-[#cfd3dc]">
                          {hs.detail}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeLandmark.source && (
              <p className="border-t border-white/[0.08] pt-4 text-xs text-[#a6acb8]">
                建筑资料{' · '}
                <a
                  href={activeLandmark.source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#ead09a] underline underline-offset-2 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  {activeLandmark.source.name}
                </a>
              </p>
            )}
          </div>

          {/* Prev / Next Landmark Footer */}
          <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#0b0d12] px-6 py-3.5">
            <button
              type="button"
              onClick={() => handleStepLandmark(-1)}
              className="inline-flex h-9 cursor-pointer items-center gap-1 text-xs text-[#b8beca] transition-colors hover:text-[#d4a853]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>上一座建筑</span>
            </button>
            <button
              type="button"
              onClick={handleReturnToGlobe}
              className="inline-flex h-9 cursor-pointer items-center text-xs text-[#d4a853] transition-colors hover:text-[#f0d89e]"
            >
              返回地球
            </button>
            <button
              type="button"
              onClick={() => handleStepLandmark(1)}
              className="inline-flex h-9 cursor-pointer items-center gap-1 text-xs text-[#b8beca] transition-colors hover:text-[#d4a853]"
            >
              <span>下一座建筑</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </aside>
      )}
    </section>
  );
}
