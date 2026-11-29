import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Grid,
  LayoutGrid,
  Maximize2,
  Pause,
  Play,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  KineticTabBar,
  ScrollReveal,
  SpotlightSurface,
  TiltStageCard,
} from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import { PHOTOS, type PhotoItem, type SectionId } from '../data/collections';
import { filterPhotos, wrapIndex } from '../utils/collectionLogic';
import { useBodyScrollLock, usePageVisible } from '../utils/useViewHooks';

interface PhotographyViewProps {
  onNavigate: (section: SectionId) => void;
}

const ACTS = [
  { id: 'ALL', label: '全部' },
  { id: 'BLOOM', label: '花期 Bloom' },
  { id: 'HORIZON', label: '地平线 Horizon' },
  { id: 'CITY', label: '城市 City' },
  { id: 'NIGHT', label: '夜色 Night' },
  { id: 'LAND', label: '山川 Land' },
  { id: 'WINTER', label: '冬雪 Winter' },
] as const;

export function PhotographyView({ onNavigate }: PhotographyViewProps) {
  const prefersReduced = useReducedMotion();
  const [act, setAct] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [density, setDensity] = useState<'editorial' | 'contact'>('editorial');
  const [featuredId, setFeaturedId] = useState<string>(PHOTOS[21].id); // "The last red light"
  const [autoPlay, setAutoPlay] = useState(true);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(
    () => filterPhotos(PHOTOS, act, query),
    [act, query],
  );

  const featuredIndex = useMemo(() => {
    const idx = filtered.findIndex((p) => p.id === featuredId);
    return idx >= 0 ? idx : 0;
  }, [filtered, featuredId]);

  const featuredPhoto: PhotoItem | null = filtered[featuredIndex] ?? null;

  const activeIndex = useMemo(() => {
    if (!activePhotoId) return -1;
    return filtered.findIndex((p) => p.id === activePhotoId);
  }, [filtered, activePhotoId]);

  const activePhoto: PhotoItem | null =
    activeIndex >= 0 ? filtered[activeIndex] : null;

  const pageVisible = usePageVisible();
  useBodyScrollLock(Boolean(activePhoto));

  // Auto-advance kinetic darkroom stage when playing, tab visible, and lightbox closed
  useEffect(() => {
    if (
      !autoPlay ||
      !pageVisible ||
      prefersReduced ||
      activePhoto ||
      filtered.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setFeaturedId((curr) => {
        const idx = filtered.findIndex((p) => p.id === curr);
        const nextIdx = wrapIndex(idx >= 0 ? idx : 0, 1, filtered.length);
        return filtered[nextIdx].id;
      });
    }, 5200);
    return () => window.clearInterval(timer);
  }, [autoPlay, pageVisible, prefersReduced, activePhoto, filtered]);

  // Smoothly center the active thumbnail inside the horizontal scrubber strip
  useEffect(() => {
    if (!stripRef.current || !featuredPhoto) return;
    const btn = stripRef.current.querySelector<HTMLButtonElement>(
      `[data-strip-id="${featuredPhoto.id}"]`,
    );
    if (btn) {
      const targetLeft =
        btn.offsetLeft -
        stripRef.current.clientWidth / 2 +
        btn.clientWidth / 2;
      stripRef.current.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    }
  }, [featuredPhoto, prefersReduced]);

  useEffect(() => {
    if (!activePhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivePhotoId(null);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowRight') {
        const next = filtered[wrapIndex(activeIndex, 1, filtered.length)];
        if (next) {
          setActivePhotoId(next.id);
          setFeaturedId(next.id);
          setLightboxZoomed(false);
        }
      } else if (e.key === 'ArrowLeft') {
        const prev = filtered[wrapIndex(activeIndex, -1, filtered.length)];
        if (prev) {
          setActivePhotoId(prev.id);
          setFeaturedId(prev.id);
          setLightboxZoomed(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePhoto, activeIndex, filtered]);

  const stepFeatured = (delta: number) => {
    if (filtered.length === 0) return;
    const next = filtered[wrapIndex(featuredIndex, delta, filtered.length)];
    if (next) setFeaturedId(next.id);
  };

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="01"
        english="Photography"
        title="摄影 · 光影暗房"
        subtitle="四十六帧按气候与光影归档的视觉切片。在暗房主窗漫游画幅，或在下方胶片印样与 3D 视差墙中检阅原片。"
        countLabel={`${filtered.length} / ${PHOTOS.length} 帧`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* Kinetic Darkroom Enlarger Stage */}
        {featuredPhoto && (
          <SpotlightSurface
            className="mb-10 border border-white/[0.1] bg-[#101218]"
            spotlightColor="rgba(212, 168, 83, 0.14)"
          >
            <div className="relative grid grid-cols-1 lg:grid-cols-12">
              {/* Atmospheric Main Frame with Shutter Crossfade & Ken Burns Drift */}
              <div className="relative aspect-[16/10] overflow-hidden bg-[#07080a] lg:col-span-8 lg:aspect-auto lg:min-h-[470px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={featuredPhoto.id}
                    initial={
                      prefersReduced ? false : { opacity: 0, scale: 1.035 }
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.985 }
                    }
                    transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0"
                  >
                    <img
                      src={featuredPhoto.full}
                      alt={featuredPhoto.alt}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${
                        autoPlay && !prefersReduced ? 'animate-ken-burns' : ''
                      }`}
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Measured Darkroom Scrim + Viewfinder Corner Reticles */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(8,9,12,0.18)_0%,rgba(8,9,12,0)_35%,rgba(8,9,12,0.72)_100%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 border border-white/[0.08]"
                />

                {/* Top-left frame counter */}
                <div className="absolute left-6 top-6 z-10 flex items-center gap-2.5 bg-black/55 px-3 py-1.5 font-mono-tabular text-[11px] text-[#eae7e1] backdrop-blur-sm">
                  <span className="text-[#d4a853]">
                    FRAME {featuredPhoto.number}
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    /
                  </span>
                  <span>{String(filtered.length).padStart(2, '0')}</span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span>{featuredPhoto.act}</span>
                </div>

                {/* Bottom-right quick open lightbox button */}
                <button
                  type="button"
                  onClick={() => {
                    setActivePhotoId(featuredPhoto.id);
                    setLightboxZoomed(false);
                  }}
                  aria-label={`全屏检视第 ${featuredPhoto.number} 帧`}
                  className="absolute bottom-6 right-6 z-10 inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-white/20 bg-black/65 px-3.5 text-xs font-medium text-[#f5f2ec] backdrop-blur-sm transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>全屏检视</span>
                </button>

                {/* Thin brass progress line during auto-play */}
                {autoPlay && !prefersReduced && filtered.length > 1 && (
                  <motion.div
                    key={`prog-${featuredPhoto.id}`}
                    aria-hidden="true"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 5.2, ease: 'linear' }}
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#d4a853]"
                  />
                )}
              </div>

              {/* Right Darkroom Metadata & Controls Panel */}
              <div className="flex flex-col justify-between border-t border-white/[0.08] p-7 sm:p-9 lg:col-span-4 lg:border-l lg:border-t-0">
                <div>
                  <div className="flex items-center justify-between gap-3 font-mono-tabular text-xs text-[#8a909d]">
                    <span>DARKROOM ENLARGER</span>
                    <span className="text-[#d4a853]">{featuredPhoto.act}</span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={featuredPhoto.id}
                      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <h2 className="mt-5 font-editorial text-2xl font-semibold leading-snug text-[#f5f2ec] sm:text-3xl">
                        {featuredPhoto.caption}
                      </h2>
                      <p className="mt-3 text-sm leading-relaxed text-[#9fa5b1]">
                        {featuredPhoto.alt}
                      </p>

                      <dl className="mt-7 space-y-3 border-y border-white/[0.08] py-5 font-mono-tabular text-xs">
                        <div className="flex justify-between gap-4">
                          <dt className="text-[#787e8b]">画幅编号</dt>
                          <dd className="text-[#eae7e1]">
                            No. {featuredPhoto.number}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-[#787e8b]">原始分辨率</dt>
                          <dd className="text-[#eae7e1]">
                            {featuredPhoto.width} × {featuredPhoto.height}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-[#787e8b]">画幅比例</dt>
                          <dd className="text-[#eae7e1]">
                            {featuredPhoto.width / featuredPhoto.height > 1.9
                              ? '宽银幕全景'
                              : featuredPhoto.height > featuredPhoto.width
                                ? '竖幅构图'
                                : '标准横幅'}
                          </dd>
                        </div>
                      </dl>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setAutoPlay((v) => !v)}
                    aria-pressed={autoPlay}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3.5 text-xs font-medium transition-colors ${
                      autoPlay
                        ? 'border-[#d4a853]/55 bg-[#d4a853]/12 text-[#f0d89e]'
                        : 'border-white/[0.14] bg-[#14171e] text-[#c7cbd3] hover:text-white'
                    }`}
                  >
                    {autoPlay ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>暂停漫游</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>自动漫游</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepFeatured(-1)}
                      aria-label="上一帧照片"
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/[0.14] text-[#eae7e1] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepFeatured(1)}
                      aria-label="下一帧照片"
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/[0.14] text-[#eae7e1] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Kinetic Filmstrip Scrubber */}
            <div className="border-t border-white/[0.08] bg-[#0a0b0e] px-4 py-3">
              <div
                ref={stripRef}
                aria-label="快速帧选胶片条"
                className="flex items-center gap-2 overflow-x-auto pb-1"
              >
                {filtered.map((item) => {
                  const isCurrent = item.id === featuredPhoto.id;
                  return (
                    <button
                      key={item.id}
                      data-strip-id={item.id}
                      type="button"
                      onClick={() => setFeaturedId(item.id)}
                      aria-label={`切换到第 ${item.number} 帧：${item.caption}`}
                      aria-pressed={isCurrent}
                      className={`group relative h-12 w-18 shrink-0 cursor-pointer overflow-hidden border transition-[transform,opacity,border-color] duration-200 ${
                        isCurrent
                          ? 'scale-[1.06] border-[#d4a853] opacity-100'
                          : 'border-white/10 opacity-45 hover:opacity-90'
                      }`}
                    >
                      <img
                        src={item.src}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-0.5 right-1 bg-black/70 px-1 font-mono-tabular text-[9px] text-[#eae7e1]">
                        {item.number}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </SpotlightSurface>
        )}

        {/* Control Bar */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-center lg:justify-between">
          <KineticTabBar
            options={ACTS}
            value={act}
            onChange={setAct}
            ariaLabel="摄影章节筛选"
            layoutId="photo-act-tab"
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 sm:w-56 sm:flex-none">
              <span className="sr-only">搜索照片题注或画面</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8290]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索画面或编号…"
                className="h-9 w-full rounded-md border border-white/[0.1] bg-[#12141a] pl-9 pr-3 text-xs text-[#f2efe9] placeholder:text-[#6f7582] focus:border-[#d4a853]"
              />
            </label>

            <div
              role="group"
              aria-label="视图排版切换"
              className="flex items-center rounded-md border border-white/[0.1] bg-[#12141a] p-0.5"
            >
              <button
                type="button"
                onClick={() => setDensity('editorial')}
                aria-pressed={density === 'editorial'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  density === 'editorial'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>光桌流</span>
              </button>
              <button
                type="button"
                onClick={() => setDensity('contact')}
                aria-pressed={density === 'contact'}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-xs transition-colors ${
                  density === 'contact'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-[#8c929e] hover:text-white'
                }`}
              >
                <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>暗房印样</span>
              </button>
            </div>
          </div>
        </div>

        {/* Gallery Stream vs Darkroom Contact Sheet */}
        {filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="text-sm text-[#959ba6]">没有找到匹配的照片。</p>
            <button
              type="button"
              onClick={() => {
                setAct('ALL');
                setQuery('');
              }}
              className="mt-4 cursor-pointer text-xs text-[#d4a853] hover:underline"
            >
              重置筛选条件
            </button>
          </div>
        ) : density === 'editorial' ? (
          <div className="mt-8 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((photo, idx) => {
              const isPanoramic = photo.width / photo.height > 1.9;
              const isCurrent = featuredPhoto?.id === photo.id;
              return (
                <ScrollReveal
                  key={photo.id}
                  delay={(idx % 6) * 0.04}
                  className={isPanoramic ? 'sm:col-span-2' : ''}
                >
                  <figure className="group flex flex-col">
                    <TiltStageCard maxTilt={7} hoverLift={5}>
                      <button
                        type="button"
                        onClick={() => {
                          setFeaturedId(photo.id);
                          setActivePhotoId(photo.id);
                          setLightboxZoomed(false);
                        }}
                        aria-label={`打开第 ${photo.number} 帧：${photo.caption}`}
                        className={`relative block w-full cursor-pointer overflow-hidden border bg-[#13161c] text-left transition-colors ${
                          isCurrent
                            ? 'border-[#d4a853]/70'
                            : 'border-white/[0.08] group-hover:border-[#d4a853]/55'
                        }`}
                      >
                        <div
                          className={
                            isPanoramic ? 'aspect-[21/9]' : 'aspect-[4/3]'
                          }
                        >
                          <img
                            src={photo.src}
                            alt={photo.alt}
                            width={photo.width}
                            height={photo.height}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                          />
                        </div>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        />
                        <span className="pointer-events-none absolute bottom-3 right-3 font-mono-tabular text-[10px] tracking-wider text-[#f0d89e] opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          检视原片 ↗
                        </span>
                      </button>
                    </TiltStageCard>
                    <figcaption className="mt-2.5 flex items-baseline justify-between gap-4">
                      <span className="truncate text-sm text-[#e5e2dc] transition-colors group-hover:text-[#d4a853]">
                        {photo.caption}
                      </span>
                      <span className="shrink-0 font-mono-tabular text-[11px] text-[#7e8592]">
                        {photo.number} · {photo.act}
                      </span>
                    </figcaption>
                  </figure>
                </ScrollReveal>
              );
            })}
          </div>
        ) : (
          <div className="mt-8 border border-white/[0.09] bg-[#0e1015]">
            <div className="sprocket-strip h-5 border-b border-white/[0.06]" aria-hidden="true" />
            <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 lg:grid-cols-6">
              {filtered.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => {
                    setFeaturedId(photo.id);
                    setActivePhotoId(photo.id);
                    setLightboxZoomed(false);
                  }}
                  aria-label={`查看印样第 ${photo.number} 帧：${photo.caption}`}
                  className="group cursor-pointer border border-white/[0.08] bg-[#12151b] p-2 text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#d4a853]/70"
                >
                  <div className="mb-1.5 flex items-center justify-between font-mono-tabular text-[10px] text-[#7d8491]">
                    <span className="group-hover:text-[#d4a853]">
                      {photo.number}A
                    </span>
                    <span>{photo.act}</span>
                  </div>
                  <div className="aspect-[4/3] overflow-hidden bg-[#0a0b0e]">
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
                    />
                  </div>
                  <p className="mt-2 truncate text-[11px] text-[#c8c5be]">
                    {photo.caption}
                  </p>
                </button>
              ))}
            </div>
            <div className="sprocket-strip h-5 border-t border-white/[0.06]" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Fullscreen Precision Lightbox */}
      <AnimatePresence>
        {activePhoto && (
          <motion.div
            key="photo-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`正在查看照片 ${activePhoto.number}：${activePhoto.caption}`}
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex flex-col bg-[#07080a]/98 backdrop-blur-md"
          >
            <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-6">
              <div className="flex items-center gap-3 font-mono-tabular text-xs text-[#9aa0ac]">
                <span className="text-[#d4a853]">
                  FRAME {activePhoto.number}
                </span>
                <span aria-hidden="true">/</span>
                <span>{String(filtered.length).padStart(2, '0')}</span>
                <span aria-hidden="true">·</span>
                <span>{activePhoto.act}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">
                  {activePhoto.width} × {activePhoto.height}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLightboxZoomed((z) => !z)}
                  aria-pressed={lightboxZoomed}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-white/[0.12] px-3 text-xs text-[#d7d4cd] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                >
                  {lightboxZoomed ? (
                    <>
                      <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>还原</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>放大 1.6×</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePhotoId(null);
                    setLightboxZoomed(false);
                  }}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 px-3 text-xs text-[#c9c6bf] hover:text-white"
                  aria-label="关闭大图检视"
                >
                  <span>关闭</span>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-6 sm:px-16">
              <button
                type="button"
                onClick={() => {
                  const prev =
                    filtered[wrapIndex(activeIndex, -1, filtered.length)];
                  if (prev) {
                    setActivePhotoId(prev.id);
                    setFeaturedId(prev.id);
                    setLightboxZoomed(false);
                  }
                }}
                aria-label="上一张照片"
                className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border border-white/[0.14] bg-[#12151b]/90 text-[#e8e5df] transition-colors hover:border-[#d4a853] hover:text-[#d4a853] sm:left-6"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>

              <AnimatePresence mode="wait">
                <motion.img
                  key={activePhoto.id}
                  src={activePhoto.full}
                  alt={activePhoto.alt}
                  referrerPolicy="no-referrer"
                  initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
                  animate={{
                    opacity: 1,
                    scale: lightboxZoomed ? 1.55 : 1,
                  }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setLightboxZoomed((z) => !z)}
                  className={`max-h-[68vh] max-w-full object-contain shadow-2xl ${
                    lightboxZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                />
              </AnimatePresence>

              <button
                type="button"
                onClick={() => {
                  const next =
                    filtered[wrapIndex(activeIndex, 1, filtered.length)];
                  if (next) {
                    setActivePhotoId(next.id);
                    setFeaturedId(next.id);
                    setLightboxZoomed(false);
                  }
                }}
                aria-label="下一张照片"
                className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border border-white/[0.14] bg-[#12151b]/90 text-[#e8e5df] transition-colors hover:border-[#d4a853] hover:text-[#d4a853] sm:right-6"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="border-t border-white/[0.08] bg-[#0c0e12] px-6 py-4">
              <div className="mx-auto flex max-w-[1200px] flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-medium text-[#f2efe9]">
                    {activePhoto.caption}
                  </h2>
                  <p className="text-xs text-[#8a909d]">{activePhoto.alt}</p>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {filtered.map((thumb) => {
                    const current = thumb.id === activePhoto.id;
                    return (
                      <button
                        key={thumb.id}
                        type="button"
                        onClick={() => {
                          setActivePhotoId(thumb.id);
                          setFeaturedId(thumb.id);
                          setLightboxZoomed(false);
                        }}
                        aria-label={`跳转到第 ${thumb.number} 帧`}
                        className={`h-11 w-16 shrink-0 cursor-pointer overflow-hidden border transition-opacity ${
                          current
                            ? 'border-[#d4a853] opacity-100'
                            : 'border-white/10 opacity-45 hover:opacity-85'
                        }`}
                      >
                        <img
                          src={thumb.src}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
