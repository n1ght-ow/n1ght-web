import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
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
import { FILMS, type FilmItem, type SectionId } from '../data/collections';
import {
  filterAndSortFilms,
  wrapIndex,
  type SortMode,
} from '../utils/collectionLogic';
import { useBodyScrollLock, usePageVisible } from '../utils/useViewHooks';

interface FilmsViewProps {
  onNavigate: (section: SectionId) => void;
}

const GENRES = [
  { id: 'ALL', label: '全部电影' },
  { id: 'CRIME & NOIR', label: '犯罪黑色' },
  { id: 'SCI-FI', label: '科幻思辨' },
  { id: 'DRAMA', label: '剧情人性' },
  { id: 'ROMANCE & CLASSIC', label: '经典浪漫' },
] as const;

const FEATURED_DIRECTORS = [
  'ALL',
  'Christopher Nolan',
  'Quentin Tarantino',
  'Bong Joon-ho',
] as const;

export function FilmsView({ onNavigate }: FilmsViewProps) {
  const prefersReduced = useReducedMotion();
  const [genre, setGenre] = useState<string>('ALL');
  const [director, setDirector] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'timeline' | 'grid'>('timeline');
  const [spotlightId, setSpotlightId] = useState<string>(FILMS[14].id); // Interstellar
  const [reelPlaying, setReelPlaying] = useState(true);
  const [hoveredTimelineId, setHoveredTimelineId] = useState<string | null>(null);
  const [modalId, setModalId] = useState<string | null>(null);
  const reelRef = useRef<HTMLDivElement>(null);

  const sortMode: SortMode = viewMode === 'timeline' ? 'oldest' : 'curated';

  const filtered = useMemo(
    () => filterAndSortFilms(FILMS, genre, director, query, sortMode),
    [genre, director, query, sortMode],
  );

  const spotlightIndex = useMemo(() => {
    const idx = filtered.findIndex((f) => f.id === spotlightId);
    return idx >= 0 ? idx : 0;
  }, [filtered, spotlightId]);

  const spotlightFilm: FilmItem | null = filtered[spotlightIndex] ?? null;

  const modalIndex = modalId
    ? filtered.findIndex((f) => f.id === modalId)
    : -1;
  const modalFilm: FilmItem | null =
    modalIndex >= 0 ? filtered[modalIndex] : null;

  const stepReel = (delta: number) => {
    if (filtered.length === 0) return;
    const next = filtered[wrapIndex(spotlightIndex, delta, filtered.length)];
    if (next) setSpotlightId(next.id);
  };

  const pageVisible = usePageVisible();
  useBodyScrollLock(Boolean(modalFilm));

  // Auto-advance 35mm projector reel
  useEffect(() => {
    if (
      !reelPlaying ||
      !pageVisible ||
      prefersReduced ||
      modalFilm ||
      filtered.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSpotlightId((curr) => {
        const idx = filtered.findIndex((f) => f.id === curr);
        return filtered[wrapIndex(idx >= 0 ? idx : 0, 1, filtered.length)].id;
      });
    }, 5500);
    return () => window.clearInterval(timer);
  }, [reelPlaying, pageVisible, prefersReduced, modalFilm, filtered]);

  // Smoothly scroll the perforated 35mm reel to keep the projected frame centered
  useEffect(() => {
    if (!reelRef.current || !spotlightFilm) return;
    const el = reelRef.current.querySelector<HTMLButtonElement>(
      `[data-reel-id="${spotlightFilm.id}"]`,
    );
    if (el) {
      const target =
        el.offsetLeft - reelRef.current.clientWidth / 2 + el.clientWidth / 2;
      reelRef.current.scrollTo({
        left: Math.max(0, target),
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    }
  }, [spotlightFilm, prefersReduced]);

  useEffect(() => {
    if (!modalFilm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalId(null);
      else if (e.key === 'ArrowRight') {
        const next = filtered[wrapIndex(modalIndex, 1, filtered.length)];
        if (next) {
          setModalId(next.id);
          setSpotlightId(next.id);
        }
      } else if (e.key === 'ArrowLeft') {
        const prev = filtered[wrapIndex(modalIndex, -1, filtered.length)];
        if (prev) {
          setModalId(prev.id);
          setSpotlightId(prev.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalFilm, modalIndex, filtered]);

  const previewTimelineFilm =
    filtered.find((f) => f.id === hoveredTimelineId) ?? spotlightFilm;

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="07"
        english="Films"
        title="电影 · 35mm 私人放映室"
        subtitle="二十四部反复重温的银幕杰作。拖动齿孔 35mm 胶片卷轴切换放映，并在 1936–2023 影史光轨与海报墙中穿梭。"
        countLabel={`${filtered.length} / ${FILMS.length} 部`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* 35mm Cinemascope Projector Stage + Perforated Filmstrip Reel */}
        {spotlightFilm && (
          <SpotlightSurface
            className="mb-10 border border-white/[0.1] bg-[#0e1015]"
            spotlightColor="rgba(201, 123, 99, 0.16)"
          >
            {/* Projector Screening Stage */}
            <div className="relative grid grid-cols-1 overflow-hidden lg:grid-cols-12">
              {/* Atmospheric ambient blurred backdrop of current poster */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20 blur-3xl transition-opacity duration-700"
                style={{
                  backgroundImage: `url(${spotlightFilm.poster})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(11,12,15,0.95)_0%,rgba(11,12,15,0.82)_60%,rgba(11,12,15,0.94)_100%)]"
              />

              {/* Left Screening Metadata & Shutter Quote */}
              <div className="relative z-10 flex flex-col justify-between p-7 sm:p-10 lg:col-span-8">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-mono-tabular text-xs text-[#d4a853]">
                      35MM SCREENING · REEL{' '}
                      {String(spotlightIndex + 1).padStart(2, '0')}A ·{' '}
                      {spotlightFilm.genre} · {spotlightFilm.year}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReelPlaying((v) => !v)}
                        aria-pressed={reelPlaying}
                        className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border px-2.5 text-xs transition-colors ${
                          reelPlaying
                            ? 'border-[#d4a853]/60 bg-[#d4a853]/15 text-[#f0d89e]'
                            : 'border-white/[0.14] bg-[#141720] text-[#b4b9c4] hover:text-white'
                        }`}
                      >
                        {reelPlaying ? (
                          <>
                            <Pause className="h-3 w-3" aria-hidden="true" />
                            <span>暂停放映</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" aria-hidden="true" />
                            <span>自动放映</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => stepReel(-1)}
                        aria-label="上一格胶片"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-white/[0.14] bg-[#141720] text-[#eae7e1] hover:border-[#d4a853] hover:text-[#d4a853]"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepReel(1)}
                        aria-label="下一格胶片"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-white/[0.14] bg-[#141720] text-[#eae7e1] hover:border-[#d4a853] hover:text-[#d4a853]"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={spotlightFilm.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }
                      }
                      transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#f5f2ec] sm:text-5xl">
                        {spotlightFilm.title}
                      </h2>
                      <p className="mt-2 text-sm text-[#a6acb8]">
                        Directed by {spotlightFilm.director}
                      </p>
                      <blockquote className="mt-6 max-w-2xl font-editorial text-lg leading-relaxed text-[#e5e2db] sm:text-xl">
                        “{spotlightFilm.quote}”
                      </blockquote>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setModalId(spotlightFilm.id)}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-[#f2efe9] px-4 text-xs font-medium text-[#0b0c0e] transition-colors hover:bg-[#d4a853]"
                  >
                    <span>打开完整影片档案</span>
                  </button>
                  <a
                    href={`https://movie.douban.com/subject/${spotlightFilm.douban}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 text-xs text-[#c7cbd3] hover:text-[#d4a853]"
                  >
                    <span>豆瓣条目</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Right 3D Tilting Cinema Poster */}
              <div className="relative z-10 flex items-center justify-center p-7 lg:col-span-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={spotlightFilm.id}
                    initial={
                      prefersReduced
                        ? false
                        : { opacity: 0, scale: 0.92, rotateY: 18 }
                    }
                    animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.94, rotateY: -14 }
                    }
                    transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <TiltStageCard maxTilt={12} hoverLift={4}>
                      <button
                        type="button"
                        onClick={() => setModalId(spotlightFilm.id)}
                        aria-label={`放大查看《${spotlightFilm.title}》档案`}
                        className="block cursor-pointer overflow-hidden border border-white/20 bg-[#090a0d] shadow-[0_24px_54px_rgba(0,0,0,0.85)]"
                      >
                        <img
                          src={spotlightFilm.poster}
                          alt={`${spotlightFilm.title} poster`}
                          referrerPolicy="no-referrer"
                          className="h-72 w-auto object-cover sm:h-80"
                        />
                      </button>
                    </TiltStageCard>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Projector timer hairline */}
              {reelPlaying && !prefersReduced && filtered.length > 1 && (
                <motion.div
                  key={`film-timer-${spotlightFilm.id}`}
                  aria-hidden="true"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 5.5, ease: 'linear' }}
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] origin-left bg-[#d4a853]"
                />
              )}
            </div>

            {/* Perforated 35mm Filmstrip Reel Scrubber */}
            <div className="border-t border-white/[0.09] bg-[#08090c]">
              <div
                className="sprocket-strip h-4 border-b border-white/[0.06]"
                aria-hidden="true"
              />
              <div
                ref={reelRef}
                aria-label="35mm 胶片卷轴切换条"
                className="flex items-center gap-2.5 overflow-x-auto px-4 py-3"
              >
                {filtered.map((film, idx) => {
                  const isProjected = film.id === spotlightFilm.id;
                  return (
                    <button
                      key={film.id}
                      data-reel-id={film.id}
                      type="button"
                      onClick={() => setSpotlightId(film.id)}
                      aria-label={`放映第 ${idx + 1} 格：${film.title} (${film.year})`}
                      aria-pressed={isProjected}
                      className={`group flex shrink-0 cursor-pointer flex-col border bg-[#11131a] p-1.5 text-left transition-[transform,opacity,border-color] duration-200 ${
                        isProjected
                          ? 'scale-[1.04] border-[#d4a853] opacity-100'
                          : 'border-white/[0.08] opacity-50 hover:opacity-90'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 font-mono-tabular text-[9px] text-[#8d93a1]">
                        <span className={isProjected ? 'text-[#d4a853]' : ''}>
                          {String(idx + 1).padStart(2, '0')}A
                        </span>
                        <span>{film.year}</span>
                      </div>
                      <div className="h-16 w-24 overflow-hidden bg-black">
                        <img
                          src={film.poster}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
              <div
                className="sprocket-strip h-4 border-t border-white/[0.06]"
                aria-hidden="true"
              />
            </div>
          </SpotlightSurface>
        )}

        {/* Controls Bar */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-center lg:justify-between">
          <KineticTabBar
            options={GENRES}
            value={genre}
            onChange={setGenre}
            ariaLabel="电影类型筛选"
            layoutId="film-genre-tab"
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center">
              <span className="sr-only">按导演筛选</span>
              <select
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                className="h-9 rounded-md border border-white/[0.1] bg-[#12141a] px-3 text-xs text-[#eae7e1] focus:border-[#d4a853]"
              >
                {FEATURED_DIRECTORS.map((d) => (
                  <option key={d} value={d}>
                    {d === 'ALL' ? '全部导演' : d}
                  </option>
                ))}
              </select>
            </label>

            <label className="relative w-48">
              <span className="sr-only">搜索片名或导演</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8290]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索片名或导演…"
                className="h-9 w-full rounded-md border border-white/[0.1] bg-[#12141a] pl-9 pr-3 text-xs text-[#f2efe9] placeholder:text-[#6f7582] focus:border-[#d4a853]"
              />
            </label>

            <div
              role="group"
              aria-label="视图模式"
              className="flex items-center rounded-md border border-white/[0.1] bg-[#12141a] p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                aria-pressed={viewMode === 'timeline'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  viewMode === 'timeline'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>影史光轨</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>海报墙</span>
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Chronological Light-Rail vs. 3D Tilt Poster Wall */}
        {filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="text-sm text-[#959ba6]">未找到匹配的影片。</p>
            <button
              type="button"
              onClick={() => {
                setGenre('ALL');
                setDirector('ALL');
                setQuery('');
              }}
              className="mt-4 cursor-pointer text-xs text-[#d4a853] hover:underline"
            >
              重置筛选条件
            </button>
          </div>
        ) : viewMode === 'timeline' ? (
          <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left Chronological Cinema Light-Rail */}
            <div className="divide-y divide-white/[0.07] border-y border-white/[0.08] lg:col-span-8">
              {filtered.map((film) => {
                const isHighlighted =
                  hoveredTimelineId === film.id ||
                  (!hoveredTimelineId && spotlightFilm?.id === film.id);

                return (
                  <button
                    key={film.id}
                    type="button"
                    onMouseEnter={() => {
                      setHoveredTimelineId(film.id);
                      setSpotlightId(film.id);
                    }}
                    onFocus={() => {
                      setHoveredTimelineId(film.id);
                      setSpotlightId(film.id);
                    }}
                    onClick={() => {
                      setSpotlightId(film.id);
                      setModalId(film.id);
                    }}
                    className={`group grid w-full cursor-pointer grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-4 px-3 py-4 text-left transition-colors duration-200 sm:px-5 ${
                      isHighlighted
                        ? 'bg-[#151822]'
                        : 'hover:bg-[#12151d]'
                    }`}
                  >
                    <span
                      className={`font-mono-tabular text-sm transition-transform duration-200 ${
                        isHighlighted
                          ? 'translate-x-1 font-medium text-[#d4a853]'
                          : 'text-[#848a98]'
                      }`}
                    >
                      {film.year}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <h3
                          className={`text-base font-medium transition-colors sm:text-lg ${
                            isHighlighted
                              ? 'text-[#f8f5ef]'
                              : 'text-[#d9d6cf]'
                          }`}
                        >
                          {film.title}
                        </h3>
                        <span className="truncate text-xs text-[#8f95a2]">
                          {film.director}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 font-editorial text-xs text-[#9ca2ae]">
                        {film.quote}
                      </p>
                    </div>

                    <span className="hidden font-mono-tabular text-[11px] text-[#7c8290] sm:inline">
                      {film.genre}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Sticky Live Floating Poster Preview */}
            {previewTimelineFilm && (
              <aside className="hidden lg:sticky lg:top-24 lg:col-span-4 lg:block">
                <div className="border border-white/[0.1] bg-[#11141b] p-6">
                  <div className="mb-4 flex items-center justify-between font-mono-tabular text-[11px] text-[#8a909d]">
                    <span>TIMELINE MONITOR</span>
                    <span className="text-[#d4a853]">
                      {previewTimelineFilm.year}
                    </span>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={previewTimelineFilm.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.24 }}
                    >
                      <TiltStageCard maxTilt={8} hoverLift={3}>
                        <div className="aspect-[2/3] overflow-hidden border border-white/10 bg-[#090a0d]">
                          <img
                            src={previewTimelineFilm.poster}
                            alt={`${previewTimelineFilm.title} poster`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </TiltStageCard>
                      <h3 className="mt-4 text-lg font-semibold text-[#f5f2ec]">
                        {previewTimelineFilm.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#9ca2ae]">
                        {previewTimelineFilm.director}
                      </p>
                      <p className="mt-3 font-editorial text-sm leading-relaxed text-[#d7d4cd]">
                        “{previewTimelineFilm.quote}”
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </aside>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {filtered.map((film, idx) => (
              <ScrollReveal key={film.id} delay={(idx % 6) * 0.035}>
                <TiltStageCard maxTilt={10} hoverLift={5}>
                  <button
                    type="button"
                    onClick={() => {
                      setSpotlightId(film.id);
                      setModalId(film.id);
                    }}
                    className="group flex w-full cursor-pointer flex-col text-left"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden border border-white/[0.08] bg-[#14171e] transition-colors group-hover:border-[#d4a853]/70">
                      <img
                        src={film.poster}
                        alt={`${film.title} poster`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                      />
                    </div>
                    <h3 className="mt-2.5 truncate text-sm font-medium text-[#efece6] group-hover:text-[#d4a853]">
                      {film.title}
                    </h3>
                    <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-[#838996]">
                      {film.year} · {film.director}
                    </p>
                  </button>
                </TiltStageCard>
              </ScrollReveal>
            ))}
          </div>
        )}
      </div>

      {/* Film Dossier Modal */}
      <AnimatePresence>
        {modalFilm && (
          <motion.div
            key="film-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`电影档案：${modalFilm.title}`}
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060709]/92 p-4 backdrop-blur-sm sm:p-8"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalId(null);
            }}
          >
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden border border-white/[0.12] bg-[#12151c] shadow-2xl sm:grid-cols-12"
            >
              <button
                type="button"
                onClick={() => setModalId(null)}
                aria-label="关闭电影档案"
                className="absolute right-4 top-4 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md bg-black/55 text-[#d8d5ce] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="bg-[#0b0d11] sm:col-span-5">
                <img
                  src={modalFilm.poster}
                  alt={`${modalFilm.title} poster`}
                  referrerPolicy="no-referrer"
                  className="h-full max-h-[420px] w-full object-cover sm:max-h-none"
                />
              </div>

              <div className="flex flex-col justify-between p-7 sm:col-span-7 sm:p-9">
                <div>
                  <p className="font-mono-tabular text-xs text-[#d4a853]">
                    {modalFilm.genre} · {modalFilm.year}
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-[#f5f2ec] sm:text-3xl">
                    {modalFilm.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#9ca2ae]">
                    {modalFilm.director}
                  </p>

                  <blockquote className="mt-7 border-t border-white/[0.08] pt-6 font-editorial text-base leading-relaxed text-[#e0ddd6]">
                    “{modalFilm.quote}”
                  </blockquote>

                  <a
                    href={`https://movie.douban.com/subject/${modalFilm.douban}/`}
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
                        filtered[wrapIndex(modalIndex, -1, filtered.length)];
                      if (prev) {
                        setModalId(prev.id);
                        setSpotlightId(prev.id);
                      }
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-xs text-[#b0b5c0] hover:text-[#d4a853]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>上一部</span>
                  </button>
                  <span className="font-mono-tabular text-xs text-[#7d8390]">
                    {String(modalIndex + 1).padStart(2, '0')} /{' '}
                    {String(filtered.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        filtered[wrapIndex(modalIndex, 1, filtered.length)];
                      if (next) {
                        setModalId(next.id);
                        setSpotlightId(next.id);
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
