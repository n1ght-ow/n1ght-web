import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Film,
  LayoutGrid,
  Pause,
  Play,
  Search,
  X,
} from 'lucide-react';
import {
  KineticTabBar,
  ScrollReveal,
  SpotlightSurface,
  TiltStageCard,
} from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import { SERIES, type SectionId, type SeriesItem } from '../data/collections';
import {
  filterAndSortSeries,
  wrapIndex,
  type SortMode,
} from '../utils/collectionLogic';
import { computeCoverflowSlot } from '../utils/motionMath';
import {
  isEditableTarget,
  useBodyScrollLock,
  usePageVisible,
} from '../utils/useViewHooks';

interface SeriesViewProps {
  onNavigate: (section: SectionId) => void;
}

const CATEGORIES = [
  { id: 'ALL', label: '全部剧集' },
  { id: 'CLASSICS', label: '经典传世' },
  { id: 'CRIME & MYSTERY', label: '悬疑罪案' },
  { id: 'POWER & HISTORY', label: '权谋历史' },
  { id: 'SCI-FI & FANTASY', label: '科幻奇幻' },
  { id: 'DARK SATIRE', label: '黑色讽刺' },
  { id: 'FAMILY & LIFE', label: '家庭人生' },
  { id: 'ROMANCE & MELO', label: '浪漫情感' },
] as const;

export function SeriesView({ onNavigate }: SeriesViewProps) {
  const prefersReduced = useReducedMotion();
  const [category, setCategory] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('curated');
  const [browseMode, setBrowseMode] = useState<'ribbon' | 'grid'>('ribbon');
  const [focusedId, setFocusedId] = useState<string>(SERIES[6].id); // Breaking Bad default center
  const [autoSpin, setAutoSpin] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterAndSortSeries(SERIES, category, query, sortMode),
    [category, query, sortMode],
  );

  const focusedIndex = useMemo(() => {
    const idx = filtered.findIndex((s) => s.id === focusedId);
    return idx >= 0 ? idx : 0;
  }, [filtered, focusedId]);

  const focusedSeries: SeriesItem | null = filtered[focusedIndex] ?? null;

  const activeIndex = activeId
    ? filtered.findIndex((s) => s.id === activeId)
    : -1;
  const activeSeries: SeriesItem | null =
    activeIndex >= 0 ? filtered[activeIndex] : null;

  const pageVisible = usePageVisible();
  useBodyScrollLock(Boolean(activeSeries));

  const stepArc = useCallback(
    (delta: number) => {
      if (filtered.length === 0) return;
      const next = filtered[wrapIndex(focusedIndex, delta, filtered.length)];
      if (next) setFocusedId(next.id);
    },
    [filtered, focusedIndex],
  );

  useEffect(() => {
    if (
      !autoSpin ||
      !pageVisible ||
      prefersReduced ||
      activeSeries ||
      filtered.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setFocusedId((curr) => {
        const idx = filtered.findIndex((s) => s.id === curr);
        return filtered[wrapIndex(idx >= 0 ? idx : 0, 1, filtered.length)].id;
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, [autoSpin, pageVisible, prefersReduced, activeSeries, filtered]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(document.activeElement)) return;
      if (activeSeries) {
        if (e.key === 'Escape') setActiveId(null);
        else if (e.key === 'ArrowRight') {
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
      } else {
        if (e.key === 'ArrowRight') stepArc(1);
        else if (e.key === 'ArrowLeft') stepArc(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSeries, activeIndex, filtered, stepArc]);

  // Split filtered list for dual-track kinetic marquee ribbon
  const topTrack = useMemo(() => {
    if (filtered.length === 0) return [];
    const half = Math.ceil(filtered.length / 2);
    const slice = filtered.slice(0, half);
    return slice.length < 5 ? [...slice, ...slice, ...slice] : [...slice, ...slice];
  }, [filtered]);

  const bottomTrack = useMemo(() => {
    if (filtered.length === 0) return [];
    const half = Math.ceil(filtered.length / 2);
    const slice = filtered.slice(half);
    const base = slice.length > 0 ? slice : filtered;
    return base.length < 5 ? [...base, ...base, ...base] : [...base, ...base];
  }, [filtered]);

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="06"
        english="Series"
        title="剧集 · 长篇叙事档案"
        subtitle="三十六部跨越年代与类型的长篇剧集。拨动上方三维弧形海报环，或在下方流光海报带与 3D 矩阵中展开剧评档案。"
        countLabel={`${filtered.length} / ${SERIES.length} 部`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* Filter + Search + Sort + Mode Bar */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 xl:flex-row xl:items-center xl:justify-between">
          <KineticTabBar
            options={CATEGORIES}
            value={category}
            onChange={setCategory}
            ariaLabel="剧集类型筛选"
            layoutId="series-cat-tab"
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 sm:w-48 sm:flex-none">
              <span className="sr-only">搜索剧名或题记</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8290]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索剧集名称…"
                className="h-9 w-full rounded-md border border-white/[0.1] bg-[#12141a] pl-9 pr-3 text-xs text-[#f2efe9] placeholder:text-[#6f7582] focus:border-[#d4a853]"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-[#8f95a2]">
              <span className="sr-only">排序方式</span>
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="h-9 rounded-md border border-white/[0.1] bg-[#12141a] px-3 text-xs text-[#eae7e1] focus:border-[#d4a853]"
              >
                <option value="curated">精选序</option>
                <option value="newest">年份由新到旧</option>
                <option value="oldest">年份由旧到新</option>
              </select>
            </label>

            <div
              role="group"
              aria-label="剧集浏览形态"
              className="flex items-center rounded-md border border-white/[0.1] bg-[#12141a] p-0.5"
            >
              <button
                type="button"
                onClick={() => setBrowseMode('ribbon')}
                aria-pressed={browseMode === 'ribbon'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  browseMode === 'ribbon'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                <span>流光带</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowseMode('grid')}
                aria-pressed={browseMode === 'grid'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  browseMode === 'grid'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D 矩阵</span>
              </button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="text-sm text-[#959ba6]">未找到匹配的剧集。</p>
            <button
              type="button"
              onClick={() => {
                setCategory('ALL');
                setQuery('');
              }}
              className="mt-4 cursor-pointer text-xs text-[#d4a853] hover:underline"
            >
              重置筛选
            </button>
          </div>
        ) : (
          <>
            {/* Interactive 3D Sweeping Poster Arc Stage */}
            {focusedSeries && (
              <SpotlightSurface
                className="mt-8 border border-white/[0.1] bg-[#0e1016]"
                spotlightColor="rgba(156, 130, 181, 0.16)"
              >
                <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-3.5">
                  <div className="flex items-center gap-3 font-mono-tabular text-xs text-[#8f95a2]">
                    <span>3D COVERFLOW ARC</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#d4a853]">
                      {String(focusedIndex + 1).padStart(2, '0')} /{' '}
                      {String(filtered.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAutoSpin((v) => !v)}
                      aria-pressed={autoSpin}
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border px-2.5 text-xs transition-colors ${
                        autoSpin
                          ? 'border-[#d4a853]/60 bg-[#d4a853]/15 text-[#f0d89e]'
                          : 'border-white/[0.12] bg-[#141720] text-[#b4b9c4] hover:text-white'
                      }`}
                    >
                      {autoSpin ? (
                        <>
                          <Pause className="h-3 w-3" aria-hidden="true" />
                          <span>暂停巡展</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" aria-hidden="true" />
                          <span>自动巡展</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => stepArc(-1)}
                      aria-label="上一部剧集"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-white/[0.12] bg-[#141720] text-[#eae7e1] hover:border-[#d4a853] hover:text-[#d4a853]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepArc(1)}
                      aria-label="下一部剧集"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-white/[0.12] bg-[#141720] text-[#eae7e1] hover:border-[#d4a853] hover:text-[#d4a853]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* 3D Arc Stage */}
                <div
                  className="relative flex h-[360px] items-center justify-center overflow-hidden sm:h-[400px]"
                  style={{ perspective: '1250px' }}
                >
                  {filtered.map((item, idx) => {
                    const slot = computeCoverflowSlot(
                      idx,
                      focusedIndex,
                      filtered.length,
                      {
                        spacingX: 195,
                        depthZ: 120,
                        rotateStepDeg: 24,
                        maxVisibleRadius: 3,
                      },
                    );
                    if (!slot.visible) return null;
                    const isCenter = slot.offset === 0;

                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (isCenter) setActiveId(item.id);
                          else setFocusedId(item.id);
                        }}
                        aria-label={
                          isCenter
                            ? `查看《${item.title}》完整题记`
                            : `旋转剧集环至《${item.title}》`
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
                            : { type: 'spring', stiffness: 270, damping: 28 }
                        }
                        style={{ zIndex: slot.zIndex }}
                        className={`absolute aspect-[2/3] w-[185px] cursor-pointer overflow-hidden border bg-[#14171e] shadow-[0_24px_50px_rgba(0,0,0,0.75)] sm:w-[215px] ${
                          isCenter
                            ? 'border-[#d4a853] ring-1 ring-[#d4a853]/70'
                            : 'border-white/15 hover:border-white/40'
                        }`}
                      >
                        <img
                          src={item.poster}
                          alt={`${item.title} poster`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </motion.button>
                    );
                  })}
                </div>

                {/* Center Focused Series Quote Readout */}
                <div className="border-t border-white/[0.08] bg-[#11141c] px-6 py-6 sm:px-9">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={focusedSeries.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                      className="flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center"
                    >
                      <div className="max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2.5 font-mono-tabular text-xs text-[#8f95a2]">
                          <span className="text-[#d4a853]">
                            {focusedSeries.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{focusedSeries.years}</span>
                          <span aria-hidden="true">·</span>
                          <span>{focusedSeries.seasons}</span>
                        </div>
                        <h2 className="mt-1.5 text-2xl font-semibold text-[#f5f2ec] sm:text-3xl">
                          {focusedSeries.title}
                        </h2>
                        <p className="mt-2 font-editorial text-sm leading-relaxed text-[#d7d4cd]">
                          “{focusedSeries.quote}”
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveId(focusedSeries.id)}
                          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-[#f2efe9] px-4 text-xs font-medium text-[#0b0c0e] transition-colors hover:bg-[#d4a853]"
                        >
                          <span>展开剧集档案</span>
                        </button>
                        <a
                          href={`https://movie.douban.com/subject/${focusedSeries.douban}/`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 items-center gap-1 text-xs text-[#b5bac6] hover:text-[#d4a853]"
                        >
                          <span>豆瓣</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </SpotlightSurface>
            )}

            {/* Mode A: Continuous Dual-Track Kinetic Poster Ribbon (pauses cleanly on hover) */}
            {browseMode === 'ribbon' ? (
              <section
                aria-label="双轨流光剧集海报带"
                className="marquee-pause-group mt-10 space-y-5 overflow-hidden border-y border-white/[0.08] py-8"
              >
                <div className="flex items-center justify-between text-xs text-[#888e9b]">
                  <span className="font-mono-tabular">
                    KINETIC POSTER RIBBON · 悬停暂停流光 · 点击任意海报开启档案
                  </span>
                  <button
                    type="button"
                    onClick={() => setBrowseMode('grid')}
                    className="cursor-pointer text-[#d4a853] hover:underline"
                  >
                    切换全部网格检阅 →
                  </button>
                </div>

                {/* Track 1: Gliding Left */}
                <div className="relative overflow-hidden">
                  <div
                    className="animate-marquee-left flex w-max gap-4"
                    style={
                      activeSeries || !pageVisible
                        ? { animationPlayState: 'paused' }
                        : undefined
                    }
                  >
                    {topTrack.map((item, idx) => (
                      <button
                        key={`top-${item.id}-${idx}`}
                        type="button"
                        onClick={() => {
                          setFocusedId(item.id);
                          setActiveId(item.id);
                        }}
                        className="group w-36 shrink-0 cursor-pointer text-left sm:w-40"
                      >
                        <div className="aspect-[2/3] overflow-hidden border border-white/[0.1] bg-[#14171e] transition-[transform,border-color] duration-300 group-hover:-translate-y-1.5 group-hover:border-[#d4a853]">
                          <img
                            src={item.poster}
                            alt={`${item.title} poster`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                        <p className="mt-2 truncate text-xs font-medium text-[#efece6] group-hover:text-[#d4a853]">
                          {item.title}
                        </p>
                        <p className="font-mono-tabular text-[10px] text-[#7e8491]">
                          {item.years}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Track 2: Gliding Right */}
                {filtered.length > 3 && (
                  <div className="relative overflow-hidden">
                    <div
                      className="animate-marquee-right flex w-max gap-4"
                      style={
                        activeSeries || !pageVisible
                          ? { animationPlayState: 'paused' }
                          : undefined
                      }
                    >
                      {bottomTrack.map((item, idx) => (
                        <button
                          key={`bot-${item.id}-${idx}`}
                          type="button"
                          onClick={() => {
                            setFocusedId(item.id);
                            setActiveId(item.id);
                          }}
                          className="group w-36 shrink-0 cursor-pointer text-left sm:w-40"
                        >
                          <div className="aspect-[2/3] overflow-hidden border border-white/[0.1] bg-[#14171e] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:border-[#d4a853]">
                            <img
                              src={item.poster}
                              alt={`${item.title} poster`}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          </div>
                          <p className="mt-2 truncate text-xs font-medium text-[#efece6] group-hover:text-[#d4a853]">
                            {item.title}
                          </p>
                          <p className="font-mono-tabular text-[10px] text-[#7e8491]">
                            {item.years}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ) : (
              /* Mode B: 3D Tilt Poster Matrix */
              <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {filtered.map((item, idx) => (
                  <ScrollReveal key={item.id} delay={(idx % 6) * 0.035}>
                    <TiltStageCard maxTilt={10} hoverLift={5}>
                      <button
                        type="button"
                        onClick={() => {
                          setFocusedId(item.id);
                          setActiveId(item.id);
                        }}
                        className="group flex w-full cursor-pointer flex-col text-left"
                      >
                        <div className="relative aspect-[2/3] w-full overflow-hidden border border-white/[0.08] bg-[#14171e] transition-colors group-hover:border-[#d4a853]/70">
                          <img
                            src={item.poster}
                            alt={`${item.title} poster`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                          />
                        </div>
                        <h3 className="mt-2.5 truncate text-sm font-medium text-[#efece6] group-hover:text-[#d4a853]">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 font-mono-tabular text-[11px] text-[#838996]">
                          {item.years} · {item.seasons}
                        </p>
                      </button>
                    </TiltStageCard>
                  </ScrollReveal>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Screening Dossier Modal */}
      <AnimatePresence>
        {activeSeries && (
          <motion.div
            key="series-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`剧集详情：${activeSeries.title}`}
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060709]/92 p-4 backdrop-blur-sm sm:p-8"
            onClick={(e) => {
              if (e.target === e.currentTarget) setActiveId(null);
            }}
          >
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden border border-white/[0.12] bg-[#12151c] shadow-2xl sm:grid-cols-12"
            >
              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label="关闭剧集详情"
                className="absolute right-4 top-4 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md bg-black/55 text-[#d8d5ce] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="bg-[#0b0d11] sm:col-span-5">
                <img
                  src={activeSeries.poster}
                  alt={`${activeSeries.title} poster`}
                  referrerPolicy="no-referrer"
                  className="h-full max-h-[420px] w-full object-cover sm:max-h-none"
                />
              </div>

              <div className="flex flex-col justify-between p-7 sm:col-span-7 sm:p-9">
                <div>
                  <p className="font-mono-tabular text-xs text-[#d4a853]">
                    {activeSeries.category}
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-[#f5f2ec] sm:text-3xl">
                    {activeSeries.title}
                  </h2>
                  <p className="mt-1.5 font-mono-tabular text-xs text-[#9197a4]">
                    {activeSeries.years} · {activeSeries.seasons}
                  </p>

                  <blockquote className="mt-7 border-t border-white/[0.08] pt-6 font-editorial text-base leading-relaxed text-[#e0ddd6]">
                    “{activeSeries.quote}”
                  </blockquote>

                  <a
                    href={`https://movie.douban.com/subject/${activeSeries.douban}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-7 inline-flex h-10 items-center gap-1.5 rounded-md border border-white/[0.14] px-4 text-xs font-medium text-[#f2efe9] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                  >
                    <span>前往豆瓣条目</span>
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
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-xs text-[#b0b5c0] hover:text-[#d4a853]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>上一部</span>
                  </button>
                  <span className="font-mono-tabular text-xs text-[#7d8390]">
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
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-xs text-[#b0b5c0] hover:text-[#d4a853]"
                  >
                    <span>下一部</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
