import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Rotate3d, Search } from 'lucide-react';
import {
  KineticTabBar,
  ScrollReveal,
  SpotlightSurface,
  TiltStageCard,
} from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import { GAMES, type GameItem, type SectionId } from '../data/collections';
import { filterGames, wrapIndex, type GameEra } from '../utils/collectionLogic';
import { computeBookWaveLift, computeTiltState } from '../utils/motionMath';
import { isEditableTarget } from '../utils/useViewHooks';

interface GamesViewProps {
  onNavigate: (section: SectionId) => void;
}

const ERAS: Array<{ id: GameEra; label: string }> = [
  { id: 'ALL', label: '全部典藏' },
  { id: 'FOUNDATIONS', label: '奠基时代 · 1999–2016' },
  { id: 'GOLDEN', label: '黄金年代 · 2018–2020' },
  { id: 'MODERN', label: '当代巨制 · 2021–2025' },
];

function CollectorSteelbook3D({
  game,
  spineAngle,
}: {
  game: GameItem;
  spineAngle: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const boxRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const baseRotY = spineAngle ? -42 : -14;

  const applyRestingTransform = useCallback(() => {
    if (!boxRef.current || prefersReduced) return;
    boxRef.current.style.transition =
      'transform 560ms cubic-bezier(0.16, 1, 0.3, 1)';
    boxRef.current.style.transform = `rotateY(${baseRotY}deg) rotateX(4deg)`;
    if (glareRef.current) {
      glareRef.current.style.opacity = '0.14';
    }
  }, [baseRotY, prefersReduced]);

  useEffect(() => {
    applyRestingTransform();
  }, [applyRestingTransform]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleEnter = () => {
    if (prefersReduced || !boxRef.current) return;
    boxRef.current.style.transition =
      'transform 110ms cubic-bezier(0.16, 1, 0.3, 1)';
  };

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const next = computeTiltState(normX, normY, 16, 0.36);
      if (boxRef.current) {
        boxRef.current.style.transform = `rotateY(${baseRotY + next.rotateY}deg) rotateX(${3 + next.rotateX}deg) translateY(-6px)`;
      }
      if (glareRef.current) {
        glareRef.current.style.opacity = String(next.glareOpacity);
        glareRef.current.style.background = `radial-gradient(circle 250px at ${next.glareX}% ${next.glareY}%, rgba(255,244,210,0.42), rgba(212,168,83,0.12) 45%, transparent 74%)`;
      }
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    applyRestingTransform();
  };

  return (
    <div
      className="relative flex items-center justify-center py-6"
      style={{ perspective: '1250px' }}
      onMouseEnter={handleEnter}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {/* Floating ground shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 h-7 w-48 rounded-full bg-black/70 blur-xl"
      />

      <div
        ref={boxRef}
        className="preserve-3d relative h-[320px] w-[240px] will-change-transform sm:h-[348px] sm:w-[260px]"
      >
        {/* 3D Brushed Metallic Side Spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 flex w-[28px] flex-col items-center justify-between border border-white/15 bg-[linear-gradient(180deg,#232732_0%,#12141a_50%,#1d212b_100%)] py-4"
          style={{
            left: '-28px',
            transformOrigin: 'right center',
            transform: 'rotateY(-90deg)',
          }}
        >
          <span className="font-mono-tabular text-[9px] text-[#d4a853]">
            #{String(game.rank).padStart(2, '0')}
          </span>
          <span
            className="max-h-[65%] truncate font-display text-[10px] font-semibold tracking-[0.14em] text-[#e5e2dc]"
            style={{ writingMode: 'vertical-rl' }}
          >
            {game.title}
          </span>
          <span className="font-mono-tabular text-[8px] text-[#8d93a1]">
            {game.releaseDate.slice(0, 4)}
          </span>
        </div>

        {/* Right Edge Metallic Trim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-[1px] w-[26px] border-y border-white/15 bg-[linear-gradient(180deg,#2a2f3d_0%,#14171f_100%)]"
          style={{
            right: '-26px',
            transformOrigin: 'left center',
            transform: 'rotateY(90deg)',
          }}
        />

        {/* Front Full-Color Steelbook Artwork */}
        <div className="relative h-full w-full overflow-hidden border border-white/20 bg-[#0b0d12] shadow-[0_24px_54px_rgba(0,0,0,0.85)]">
          <img
            src={game.image}
            alt={game.alt}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />

          {/* Metallic Foil Specular Glare Sweep */}
          {!prefersReduced && (
            <div
              ref={glareRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.14] transition-opacity duration-200"
              style={{
                background:
                  'radial-gradient(circle 250px at 50% 50%, rgba(255,244,210,0.42), rgba(212,168,83,0.12) 45%, transparent 74%)',
                mixBlendMode: 'screen',
              }}
            />
          )}

          {/* Subtle top beveled steelbook rim */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/20"
          />
        </div>
      </div>
    </div>
  );
}

export function GamesView({ onNavigate }: GamesViewProps) {
  const prefersReduced = useReducedMotion();
  const [era, setEra] = useState<GameEra>('ALL');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(GAMES[7].id); // RDR2
  const [spineAngle, setSpineAngle] = useState(false);
  const [hoveredDockIdx, setHoveredDockIdx] = useState<number | null>(null);

  const filtered = useMemo(
    () => filterGames(GAMES, era, query),
    [era, query],
  );

  const activeGame = useMemo(
    () =>
      filtered.find((g) => g.id === selectedId) ?? filtered[0] ?? GAMES[0],
    [filtered, selectedId],
  );

  const activeIndex = filtered.findIndex((g) => g.id === activeGame.id);

  const stepGame = useCallback(
    (delta: number) => {
      if (filtered.length === 0) return;
      const nextIdx = wrapIndex(
        activeIndex >= 0 ? activeIndex : 0,
        delta,
        filtered.length,
      );
      setSelectedId(filtered[nextIdx].id);
    },
    [filtered, activeIndex],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(document.activeElement)) return;
      if (e.key === 'ArrowRight') stepGame(1);
      else if (e.key === 'ArrowLeft') stepGame(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepGame]);

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="08"
        english="Games"
        title="游戏 · 典藏铁盒陈列库"
        subtitle="十八款按真实发行编年排列的殿堂级作品。在三维展台检视金属光泽铁盒，并在下方波浪底座与年代典藏墙中切换。"
        countLabel={`${filtered.length} / ${GAMES.length} 款`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* Monumental 3D Steelbook Collector Spotlight Stage */}
        <SpotlightSurface
          className="mb-8 border border-white/[0.1] bg-[#101219]"
          spotlightColor="rgba(122, 158, 194, 0.16)"
        >
          {/* Ambient Blurred Artwork Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20 blur-3xl transition-opacity duration-700"
            style={{
              backgroundImage: `url(${activeGame.image})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(12,14,19,0.88)_0%,rgba(12,14,19,0.78)_45%,rgba(12,14,19,0.94)_100%)]"
          />

          <div className="relative z-10 grid grid-cols-1 items-center gap-8 p-7 sm:p-10 lg:grid-cols-12">
            {/* Left 3D Tilting Collector Steelbook */}
            <div className="flex flex-col items-center lg:col-span-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeGame.id}
                  initial={
                    prefersReduced
                      ? false
                      : { opacity: 0, scale: 0.9, rotateY: -28 }
                  }
                  animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                  exit={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.92, rotateY: 22 }
                  }
                  transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                >
                  <CollectorSteelbook3D
                    game={activeGame}
                    spineAngle={spineAngle}
                  />
                </motion.div>
              </AnimatePresence>
              <button
                type="button"
                onClick={() => setSpineAngle((v) => !v)}
                aria-pressed={spineAngle}
                className="mt-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border border-white/[0.14] bg-black/45 px-3 font-mono-tabular text-[11px] text-[#c7cbd3] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
              >
                <Rotate3d className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{spineAngle ? '回正封面视角' : '侧旋检视金属书脊'}</span>
              </button>
            </div>

            {/* Right Chronological Specs & Controls */}
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeGame.id}
                  initial={prefersReduced ? false : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -10 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                >
                  <div className="flex items-center gap-3 font-mono-tabular text-xs text-[#d4a853]">
                    <span>
                      VAULT #{String(activeGame.rank).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">/</span>
                    <span>
                      {activeGame.releaseKind === 'series'
                        ? 'SERIES DEBUT'
                        : 'RELEASED'}
                    </span>
                  </div>
                  <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#f5f2ec] sm:text-5xl">
                    {activeGame.title}
                  </h2>

                  <dl className="mt-7 grid max-w-lg grid-cols-2 gap-6 border-y border-white/[0.1] py-5">
                    <div>
                      <dt className="font-mono-tabular text-[11px] text-[#848a98]">
                        {activeGame.releaseKind === 'series'
                          ? '系列首作年份'
                          : '正式发行日期'}
                      </dt>
                      <dd className="mt-1 font-mono-tabular text-sm text-[#efece6]">
                        {activeGame.release}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono-tabular text-[11px] text-[#848a98]">
                        编年序号
                      </dt>
                      <dd className="mt-1 font-mono-tabular text-sm text-[#efece6]">
                        No. {String(activeGame.rank).padStart(2, '0')} of{' '}
                        {GAMES.length}
                      </dd>
                    </div>
                  </dl>
                </motion.div>
              </AnimatePresence>

              <div className="mt-7 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => stepGame(-1)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-white/[0.16] bg-black/35 px-4 text-xs text-[#e5e2dc] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>上一款</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepGame(1)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-white/[0.16] bg-black/35 px-4 text-xs text-[#e5e2dc] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                >
                  <span>下一款</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Kinetic Proximity-Wave Cartridge Dock */}
          {filtered.length > 0 && (
            <div className="relative z-10 border-t border-white/[0.08] bg-[#0a0b0f]/90 px-4 pt-6 pb-4">
              <div
                aria-label="游戏铁盒快速波浪切换底座"
                className="flex items-end gap-2 overflow-x-auto px-2 pb-1 pt-5"
                onMouseLeave={() => setHoveredDockIdx(null)}
              >
                {filtered.map((game, idx) => {
                  const isSelected = game.id === activeGame.id;
                  const wave = computeBookWaveLift(
                    idx,
                    hoveredDockIdx,
                    activeIndex,
                  );
                  return (
                    <motion.button
                      key={`dock-${game.id}`}
                      type="button"
                      onClick={() => setSelectedId(game.id)}
                      onMouseEnter={() => setHoveredDockIdx(idx)}
                      aria-label={`置入主展台：${game.title}`}
                      aria-pressed={isSelected}
                      animate={
                        prefersReduced
                          ? undefined
                          : {
                              y: Math.round(wave.liftY * 0.55),
                              scale: wave.scale,
                            }
                      }
                      transition={{
                        type: 'spring',
                        stiffness: 400,
                        damping: 26,
                      }}
                      className={`relative aspect-[3/4] w-14 shrink-0 cursor-pointer overflow-hidden border bg-[#12151c] sm:w-16 ${
                        isSelected
                          ? 'z-20 border-[#d4a853] ring-1 ring-[#d4a853]'
                          : 'border-white/15 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={game.image}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </SpotlightSurface>

        {/* Era Filter + Search */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-center lg:justify-between">
          <KineticTabBar
            options={ERAS}
            value={era}
            onChange={(val) => setEra(val as GameEra)}
            ariaLabel="按发行年代筛选"
            layoutId="game-era-tab"
          />

          <label className="relative w-full sm:w-56">
            <span className="sr-only">搜索游戏名称</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8290]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索游戏名称…"
              className="h-9 w-full rounded-md border border-white/[0.1] bg-[#12141a] pl-9 pr-3 text-xs text-[#f2efe9] placeholder:text-[#6f7582] focus:border-[#d4a853]"
            />
          </label>
        </div>

        {/* Full-Color 3D Tilt Vault Grid */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-sm text-[#959ba6]">未找到匹配的游戏。</p>
            <button
              type="button"
              onClick={() => {
                setEra('ALL');
                setQuery('');
              }}
              className="mt-4 cursor-pointer text-xs text-[#d4a853] hover:underline"
            >
              重置筛选
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {filtered.map((game, idx) => {
              const isSelected = game.id === activeGame.id;
              return (
                <ScrollReveal key={game.id} delay={(idx % 6) * 0.035}>
                  <TiltStageCard maxTilt={11} hoverLift={6}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(game.id);
                        window.scrollTo({ top: 140, behavior: 'smooth' });
                      }}
                      aria-pressed={isSelected}
                      className="group flex w-full cursor-pointer flex-col text-left"
                    >
                      <div
                        className={`relative aspect-[3/4] w-full overflow-hidden border bg-[#14171e] transition-colors ${
                          isSelected
                            ? 'border-[#d4a853] ring-1 ring-[#d4a853]'
                            : 'border-white/[0.08] group-hover:border-[#d4a853]/60'
                        }`}
                      >
                        <img
                          src={game.image}
                          alt={game.alt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                        />
                      </div>
                      <h3
                        className={`mt-2.5 truncate text-sm font-medium ${
                          isSelected
                            ? 'text-[#d4a853]'
                            : 'text-[#efece6] group-hover:text-white'
                        }`}
                      >
                        {game.title}
                      </h3>
                      <p className="mt-0.5 font-mono-tabular text-[11px] text-[#838996]">
                        #{String(game.rank).padStart(2, '0')} ·{' '}
                        {game.releaseDate.slice(0, 4)}
                      </p>
                    </button>
                  </TiltStageCard>
                </ScrollReveal>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
