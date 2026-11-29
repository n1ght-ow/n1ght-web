import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Columns3,
  LayoutGrid,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  KineticTabBar,
  ScrollReveal,
  SpotlightSurface,
  TiltStageCard,
} from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import {
  PAINTINGS,
  type PaintingItem,
  type SectionId,
} from '../data/collections';
import { filterPaintings, wrapIndex } from '../utils/collectionLogic';
import { computeCoverflowSlot } from '../utils/motionMath';
import { isEditableTarget, useBodyScrollLock } from '../utils/useViewHooks';

interface PaintingsViewProps {
  onNavigate: (section: SectionId) => void;
}

type WallTone = 'obsidian' | 'limestone' | 'daylight';

const WALL_STYLES: Record<
  WallTone,
  {
    label: string;
    stageBg: string;
    matBg: string;
    textClass: string;
    mutedClass: string;
    spotColor: string;
  }
> = {
  obsidian: {
    label: '暗室展墙',
    stageBg: 'bg-[#090a0d]',
    matBg: 'bg-[#171a22] border-[#d4a853]/35',
    textClass: 'text-[#f2efe9]',
    mutedClass: 'text-[#9aa0ac]',
    spotColor: 'rgba(212, 168, 83, 0.16)',
  },
  limestone: {
    label: '温润石灰',
    stageBg: 'bg-[#e6e0d5]',
    matBg: 'bg-[#f6f3ec] border-black/15',
    textClass: 'text-[#1b1d22]',
    mutedClass: 'text-[#555a64]',
    spotColor: 'rgba(255, 250, 235, 0.4)',
  },
  daylight: {
    label: '白昼画廊',
    stageBg: 'bg-[#f6f6f4]',
    matBg: 'bg-white border-black/12',
    textClass: 'text-[#17191d]',
    mutedClass: 'text-[#5c616c]',
    spotColor: 'rgba(255, 255, 255, 0.5)',
  },
};

export function PaintingsView({ onNavigate }: PaintingsViewProps) {
  const prefersReduced = useReducedMotion();
  const [artistFilter, setArtistFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'corridor' | 'wall'>('corridor');
  const [focusedId, setFocusedId] = useState<string>(PAINTINGS[0].id);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [wallTone, setWallTone] = useState<WallTone>('obsidian');
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const loupeRef = useRef<HTMLDivElement>(null);
  const loupeRafRef = useRef<number | null>(null);

  const artists = useMemo(() => {
    const unique = Array.from(new Set(PAINTINGS.map((p) => p.artistShort)));
    return [
      { id: 'ALL', label: '全部画家' },
      ...unique.map((a) => ({ id: a, label: a })),
    ];
  }, []);

  const filtered = useMemo(
    () => filterPaintings(PAINTINGS, artistFilter),
    [artistFilter],
  );

  const focusedIndex = useMemo(() => {
    const idx = filtered.findIndex((p) => p.id === focusedId);
    return idx >= 0 ? idx : 0;
  }, [filtered, focusedId]);

  const focusedPainting: PaintingItem | null = filtered[focusedIndex] ?? null;

  const activeIndex = activeId
    ? filtered.findIndex((p) => p.id === activeId)
    : -1;
  const activePainting: PaintingItem | null =
    activeIndex >= 0 ? filtered[activeIndex] : null;

  useBodyScrollLock(Boolean(activePainting));

  useEffect(() => {
    return () => {
      if (loupeRafRef.current !== null) cancelAnimationFrame(loupeRafRef.current);
    };
  }, []);

  const stepCorridor = useCallback(
    (delta: number) => {
      if (filtered.length === 0) return;
      const next = filtered[wrapIndex(focusedIndex, delta, filtered.length)];
      if (next) setFocusedId(next.id);
    },
    [filtered, focusedIndex],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(document.activeElement)) return;
      if (activePainting) {
        if (e.key === 'Escape') {
          setActiveId(null);
        } else if (e.key === 'ArrowRight') {
          const next = filtered[wrapIndex(activeIndex, 1, filtered.length)];
          if (next) {
            setActiveId(next.id);
            setFocusedId(next.id);
          }
        } else if (e.key === 'ArrowLeft') {
          const prev = filtered[wrapIndex(activeIndex, -1, filtered.length)];
          if (prev) {
            setActiveId(prev.id);
            setFocusedId(prev.id);
          }
        }
      } else if (viewMode === 'corridor') {
        if (e.key === 'ArrowRight') stepCorridor(1);
        else if (e.key === 'ArrowLeft') stepCorridor(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePainting, activeIndex, filtered, viewMode, stepCorridor]);

  const handleLoupeMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!loupeEnabled || !loupeRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const xPct = Math.max(0, Math.min(100, (px / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, (py / rect.height) * 100));

    if (loupeRafRef.current !== null) cancelAnimationFrame(loupeRafRef.current);
    loupeRafRef.current = requestAnimationFrame(() => {
      loupeRafRef.current = null;
      if (!loupeRef.current) return;
      loupeRef.current.style.opacity = '1';
      loupeRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
      loupeRef.current.style.backgroundPosition = `${xPct}% ${yPct}%`;
    });
  };

  const hideLoupe = () => {
    if (loupeRafRef.current !== null) {
      cancelAnimationFrame(loupeRafRef.current);
      loupeRafRef.current = null;
    }
    if (loupeRef.current) {
      loupeRef.current.style.opacity = '0';
    }
  };

  const currentWall = WALL_STYLES[wallTone];

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="04"
        english="Paintings"
        title="名画 · 展墙与笔触室"
        subtitle="十二幅世界馆藏经典。在三维透视展廊中漫步、切换展墙光环境，或步入高倍率笔触检视室近观油彩肌理。"
        countLabel={`${filtered.length} / ${PAINTINGS.length} 幅`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* Top Controls: Artist Filter + Wall Lighting + Corridor/Wall Mode */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 xl:flex-row xl:items-center xl:justify-between">
          <KineticTabBar
            options={artists}
            value={artistFilter}
            onChange={setArtistFilter}
            ariaLabel="按画家筛选"
            layoutId="painting-artist-tab"
          />

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="展墙光环境切换"
              className="flex items-center rounded-md border border-white/[0.1] bg-[#12141a] p-0.5"
            >
              {(Object.keys(WALL_STYLES) as WallTone[]).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setWallTone(tone)}
                  aria-pressed={wallTone === tone}
                  className={`h-8 cursor-pointer whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                    wallTone === tone
                      ? 'bg-[#f2efe9] font-medium text-[#0b0c0e]'
                      : 'text-[#8c929e] hover:text-white'
                  }`}
                >
                  {WALL_STYLES[tone].label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="名画展示形态"
              className="flex items-center rounded-md border border-white/[0.1] bg-[#12141a] p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('corridor')}
                aria-pressed={viewMode === 'corridor'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  viewMode === 'corridor'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D 展廊</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('wall')}
                aria-pressed={viewMode === 'wall'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  viewMode === 'wall'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>展墙全览</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mode 1: Spatial 3D Museum Corridor Stage */}
        {viewMode === 'corridor' && focusedPainting ? (
          <div className="mt-8">
            <SpotlightSurface
              spotlightColor={currentWall.spotColor}
              radiusPx={520}
              className={`border border-white/[0.1] transition-colors duration-500 ${currentWall.stageBg}`}
            >
              {/* Overhead Track-Light Beams */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(212,168,83,0.22),transparent_70%)]"
              />

              {/* 3D Perspective Framing Carousel */}
              <div
                className="relative flex h-[410px] items-center justify-center overflow-hidden sm:h-[470px]"
                style={{ perspective: '1300px' }}
              >
                {filtered.map((work, idx) => {
                  const slot = computeCoverflowSlot(
                    idx,
                    focusedIndex,
                    filtered.length,
                    {
                      spacingX: 300,
                      depthZ: 155,
                      rotateStepDeg: 28,
                      maxVisibleRadius: 2,
                    },
                  );
                  if (!slot.visible) return null;
                  const isCenter = slot.offset === 0;

                  return (
                    <motion.button
                      key={work.id}
                      type="button"
                      onClick={() => {
                        if (isCenter) {
                          setActiveId(work.id);
                          setLoupeEnabled(true);
                        } else {
                          setFocusedId(work.id);
                        }
                      }}
                      aria-label={
                        isCenter
                          ? `开启《${work.title}》笔触检视室`
                          : `切换焦点至《${work.title}》`
                      }
                      animate={{
                        x: slot.translateX,
                        z: slot.translateZ,
                        rotateY: slot.rotateY,
                        scale: slot.scale,
                        opacity: slot.opacity,
                      }}
                      transition={
                        prefersReduced
                          ? { duration: 0.01 }
                          : { type: 'spring', stiffness: 250, damping: 28 }
                      }
                      style={{ zIndex: slot.zIndex }}
                      className={`absolute w-[290px] cursor-pointer border p-3 shadow-[0_28px_60px_rgba(0,0,0,0.65)] transition-colors sm:w-[440px] sm:p-4 ${
                        currentWall.matBg
                      } ${
                        isCenter
                          ? 'ring-1 ring-[#d4a853]/70'
                          : 'hover:border-[#d4a853]/50'
                      }`}
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[#0a0b0d]">
                        <img
                          src={work.image}
                          alt={work.alt}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      {isCenter && (
                        <span className="mt-2.5 flex items-center justify-between font-mono-tabular text-[11px] opacity-80">
                          <span className={currentWall.textClass}>
                            {work.title} · {work.artistShort}
                          </span>
                          <span className="text-[#d4a853]">点击开启 2.6× 放大镜 ↗</span>
                        </span>
                      )}
                    </motion.button>
                  );
                })}

                {/* Corridor Prev / Next Arrows */}
                <button
                  type="button"
                  onClick={() => stepCorridor(-1)}
                  aria-label="上一幅名画"
                  className="absolute left-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-[#0f1117]/85 text-[#f2efe9] backdrop-blur-sm transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => stepCorridor(1)}
                  aria-label="下一幅名画"
                  className="absolute right-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-[#0f1117]/85 text-[#f2efe9] backdrop-blur-sm transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Active Masterpiece Curatorial Placard */}
              <div className="border-t border-white/[0.08] bg-[#101218] p-7 sm:p-9">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={focusedPainting.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-4">
                      <p className="font-mono-tabular text-xs text-[#d4a853]">
                        {String(focusedIndex + 1).padStart(2, '0')} /{' '}
                        {String(filtered.length).padStart(2, '0')} ·{' '}
                        {focusedPainting.year}
                      </p>
                      <h2 className="mt-1.5 font-editorial text-2xl font-semibold text-[#f5f2ec] sm:text-3xl">
                        {focusedPainting.title}
                      </h2>
                      <p className="mt-1 text-xs text-[#9ca2ae]">
                        {focusedPainting.english} · {focusedPainting.artist}
                      </p>
                    </div>

                    <p className="font-editorial text-sm leading-relaxed text-[#d7d4cd] lg:col-span-5">
                      {focusedPainting.note}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 lg:col-span-3 lg:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(focusedPainting.id);
                          setLoupeEnabled(true);
                        }}
                        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-[#f2efe9] px-4 text-xs font-medium text-[#0b0c0e] transition-colors hover:bg-[#d4a853]"
                      >
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>笔触检视室</span>
                      </button>
                      <a
                        href={focusedPainting.museumUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center gap-1 text-xs text-[#b5bac6] hover:text-[#d4a853]"
                      >
                        <span>馆藏页</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Quick Gallery Rail */}
                <div className="mt-6 flex gap-2 overflow-x-auto border-t border-white/[0.06] pt-5">
                  {filtered.map((work, idx) => {
                    const isCurrent = work.id === focusedPainting.id;
                    return (
                      <button
                        key={work.id}
                        type="button"
                        onClick={() => setFocusedId(work.id)}
                        aria-label={`跳至第 ${idx + 1} 幅：${work.title}`}
                        className={`group flex shrink-0 cursor-pointer items-center gap-2.5 rounded border px-2.5 py-1.5 text-left transition-all ${
                          isCurrent
                            ? 'border-[#d4a853] bg-[#d4a853]/12'
                            : 'border-white/[0.08] bg-[#14171f] opacity-65 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={work.thumbnail}
                          alt=""
                          loading="lazy"
                          className="h-9 w-12 object-cover"
                        />
                        <div className="pr-1">
                          <span className="block text-xs font-medium text-[#f2efe9]">
                            {work.title}
                          </span>
                          <span className="block font-mono-tabular text-[10px] text-[#8a909d]">
                            {work.artistShort}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </SpotlightSurface>
          </div>
        ) : (
          /* Mode 2: 3D Tilt Exhibition Wall Grid */
          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((work, idx) => (
              <ScrollReveal key={work.id} delay={(idx % 6) * 0.045}>
                <article className="group flex flex-col">
                  <TiltStageCard maxTilt={7} hoverLift={6}>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedId(work.id);
                        setActiveId(work.id);
                        setLoupeEnabled(false);
                      }}
                      aria-label={`进入展室检视《${work.title}》`}
                      className="relative block w-full cursor-pointer overflow-hidden border border-white/[0.09] bg-[#13161d] p-4 text-left transition-colors group-hover:border-[#d4a853]/60"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[#0a0b0d]">
                        <img
                          src={work.thumbnail}
                          alt={work.alt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                        />
                      </div>
                      <div className="mt-4 flex items-baseline justify-between gap-3">
                        <h2 className="font-editorial text-lg font-medium text-[#f2efe9] group-hover:text-[#d4a853]">
                          {work.title}
                        </h2>
                        <span className="shrink-0 font-mono-tabular text-[11px] text-[#7f8592]">
                          {String(idx + 1).padStart(2, '0')} · {work.year}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#9ca2ae]">
                        {work.artist} · {work.museum}
                      </p>
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#7c828f]">
                        {work.note}
                      </p>
                    </button>
                  </TiltStageCard>
                </article>
              </ScrollReveal>
            ))}
          </div>
        )}
      </div>

      {/* Museum Viewing Room Modal with Wall Lighting & 2.6x Brushstroke Loupe */}
      <AnimatePresence>
        {activePainting && (
          <motion.div
            key="painting-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`画作检视室：${activePainting.title}`}
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-50 flex flex-col bg-[#08090c]/98"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0b0c0e] px-6 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-2 font-mono-tabular text-xs text-[#8a909d]">
                  展墙光环境
                </span>
                {(Object.keys(WALL_STYLES) as WallTone[]).map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setWallTone(tone)}
                    aria-pressed={wallTone === tone}
                    className={`h-8 cursor-pointer rounded px-3 text-xs transition-colors ${
                      wallTone === tone
                        ? 'bg-[#f2efe9] font-medium text-[#0b0c0e]'
                        : 'bg-[#151820] text-[#a0a5b0] hover:text-white'
                    }`}
                  >
                    {WALL_STYLES[tone].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setLoupeEnabled((v) => !v);
                    hideLoupe();
                  }}
                  aria-pressed={loupeEnabled}
                  className={`ml-1 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border px-3 text-xs transition-colors ${
                    loupeEnabled
                      ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#f2d99d]'
                      : 'border-white/[0.12] bg-[#151820] text-[#b4b9c3] hover:text-white'
                  }`}
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{loupeEnabled ? '笔触放大镜：开' : '笔触放大镜'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label="关闭画作检视室"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 px-3 text-xs text-[#c8c5be] hover:text-white"
              >
                <span>关闭</span>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
              {/* Painting Stage */}
              <div
                className={`relative flex items-center justify-center p-6 transition-colors duration-500 sm:p-10 lg:col-span-8 ${currentWall.stageBg}`}
              >
                <div
                  onMouseMove={handleLoupeMove}
                  onMouseLeave={hideLoupe}
                  className={`relative inline-block border p-3 shadow-2xl transition-colors duration-500 sm:p-5 ${
                    currentWall.matBg
                  } ${loupeEnabled ? 'cursor-crosshair' : ''}`}
                >
                  <img
                    src={activePainting.image}
                    alt={activePainting.alt}
                    referrerPolicy="no-referrer"
                    className="block max-h-[68vh] max-w-full select-none object-contain"
                  />

                  {loupeEnabled && (
                    <div
                      ref={loupeRef}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 top-0 h-48 w-48 rounded-full border-2 border-[#d4a853] opacity-0 shadow-2xl transition-opacity duration-150 will-change-transform"
                      style={{
                        backgroundImage: `url(${activePainting.image})`,
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: '260%',
                        backgroundPosition: '50% 50%',
                      }}
                    />
                  )}
                </div>

                {loupeEnabled && (
                  <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded bg-black/75 px-3 py-1 font-mono-tabular text-[11px] text-[#f2efe9]">
                    移动鼠标至画布上以 2.6× 检视笔触细节
                  </p>
                )}
              </div>

              {/* Museum Placard */}
              <aside className="flex flex-col justify-between border-t border-white/[0.08] bg-[#101217] p-7 lg:col-span-4 lg:border-l lg:border-t-0 lg:p-9">
                <div>
                  <p className="font-mono-tabular text-xs text-[#d4a853]">
                    {activePainting.year} · {activePainting.medium}
                  </p>
                  <h2 className="mt-2 font-editorial text-2xl font-semibold text-[#f5f2ec] sm:text-3xl">
                    {activePainting.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#a0a5b1]">
                    {activePainting.english}
                  </p>

                  <dl className="mt-6 space-y-3 border-y border-white/[0.08] py-5 text-xs">
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#7c8290]">画家</dt>
                      <dd className="text-right text-[#e5e2dc]">
                        {activePainting.artist}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#7c8290]">馆藏机构</dt>
                      <dd className="text-right text-[#e5e2dc]">
                        {activePainting.museum}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-6 font-editorial text-[15px] leading-relaxed text-[#d7d4cd]">
                    {activePainting.note}
                  </p>

                  <a
                    href={activePainting.museumUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-md border border-white/[0.15] px-4 text-xs font-medium text-[#f2efe9] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                  >
                    <span>访问博物馆原始馆藏页</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
                  <button
                    type="button"
                    onClick={() => {
                      const prev =
                        filtered[wrapIndex(activeIndex, -1, filtered.length)];
                      if (prev) {
                        setActiveId(prev.id);
                        setFocusedId(prev.id);
                      }
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-xs text-[#b2b7c2] hover:text-[#d4a853]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>上一幅</span>
                  </button>
                  <span className="font-mono-tabular text-xs text-[#7d8491]">
                    {String(activeIndex + 1).padStart(2, '0')} /{' '}
                    {String(filtered.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        filtered[wrapIndex(activeIndex, 1, filtered.length)];
                      if (next) {
                        setActiveId(next.id);
                        setFocusedId(next.id);
                      }
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-xs text-[#b2b7c2] hover:text-[#d4a853]"
                  >
                    <span>下一幅</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </aside>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
