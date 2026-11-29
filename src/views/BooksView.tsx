import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BookOpen, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { SpotlightSurface } from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import { BOOKS, type BookItem, type SectionId } from '../data/collections';
import { filterBooks, wrapIndex } from '../utils/collectionLogic';
import { computeBookWaveLift, computeTiltState } from '../utils/motionMath';
import { isEditableTarget } from '../utils/useViewHooks';

interface BooksViewProps {
  onNavigate: (section: SectionId) => void;
}

function Interactive3DBook({
  book,
  isOpen,
  onToggleOpen,
}: {
  book: BookItem;
  isOpen: boolean;
  onToggleOpen: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const bookRef = useRef<HTMLButtonElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const spineDepthPx = Math.max(24, Math.min(44, book.thickness));

  const applyRestingTransform = useCallback(() => {
    if (!bookRef.current || prefersReduced) return;
    bookRef.current.style.transition =
      'transform 650ms cubic-bezier(0.16, 1, 0.3, 1)';
    bookRef.current.style.transform = isOpen
      ? 'translateX(84px) scale(0.88) rotateY(-8deg) rotateX(4deg)'
      : 'rotateY(-22deg) rotateX(5deg)';
    if (shadowRef.current) {
      shadowRef.current.style.transform = isOpen
        ? 'scaleX(1.3) translateX(22px)'
        : 'scaleX(0.95)';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = '0.08';
    }
  }, [isOpen, prefersReduced]);

  useEffect(() => {
    applyRestingTransform();
  }, [applyRestingTransform]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleEnter = () => {
    if (prefersReduced || isOpen) return;
    if (bookRef.current) {
      bookRef.current.style.transition =
        'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)';
    }
    if (shadowRef.current) {
      shadowRef.current.style.transform = 'scaleX(1.06)';
    }
  };

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || isOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const next = computeTiltState(normX, normY, 15, 0.28);
      if (bookRef.current) {
        bookRef.current.style.transform = `rotateY(${-18 + next.rotateY}deg) rotateX(${4 + next.rotateX}deg) translateY(-6px)`;
      }
      if (glareRef.current) {
        glareRef.current.style.opacity = String(next.glareOpacity);
        glareRef.current.style.background = `radial-gradient(circle 240px at ${next.glareX}% ${next.glareY}%, rgba(255,248,225,0.34), transparent 72%)`;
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
      className="relative flex flex-col items-center justify-center py-6"
      style={{ perspective: '1300px' }}
      onMouseEnter={handleEnter}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {/* Dynamic soft shadow beneath floating volume */}
      <div
        ref={shadowRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 h-6 w-48 rounded-full bg-black/55 blur-xl transition-transform duration-500"
      />

      <button
        ref={bookRef}
        type="button"
        onClick={onToggleOpen}
        aria-pressed={isOpen}
        aria-label={isOpen ? `合上《${book.title}》封面` : `翻开《${book.title}》扉页`}
        className="preserve-3d group relative cursor-pointer will-change-transform focus-visible:outline-2 focus-visible:outline-[#d4a853]"
        style={{
          width: '220px',
          height: '306px',
        }}
      >
        {/* Inside Paper Block (Title Page visible when front cover swings open) */}
        <div
          className="absolute inset-0 flex flex-col justify-between border border-black/15 bg-[#f6f1e6] p-6 text-left text-[#1a1c21] shadow-inner"
          style={{
            transform: 'translateZ(-1px)',
          }}
        >
          <div className="flex items-center justify-between font-mono-tabular text-[10px] tracking-[0.14em] text-[#7a7e88]">
            <span>EX LIBRIS</span>
            <span>N1GHT CHXN9</span>
          </div>
          <div>
            <p className="font-mono-tabular text-[10px] text-[#8a6a2a]">
              {book.author}
            </p>
            <h3 className="mt-1.5 font-editorial text-xl font-semibold text-[#111317]">
              {book.title}
            </h3>
            <p className="mt-3 font-editorial text-xs leading-relaxed text-[#383c45]">
              “{book.blurb}”
            </p>
          </div>
          <div className="border-t border-black/10 pt-2 font-mono-tabular text-[9px] text-[#7c8089]">
            {book.height} × {book.thickness} mm · 精装布面
          </div>
        </div>

        {/* Right Page-Edge Thickness Stack */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-[3px] border-y border-black/15"
          style={{
            right: `-${spineDepthPx}px`,
            width: `${spineDepthPx}px`,
            transformOrigin: 'left center',
            transform: 'rotateY(90deg)',
            backgroundImage:
              'repeating-linear-gradient(90deg, #ece5d5 0px, #ece5d5 2px, #dfd7c4 2px, #dfd7c4 3px)',
          }}
        />

        {/* Left 3D Cloth Spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 flex flex-col items-center justify-between border-y border-black/25 py-5"
          style={{
            left: `-${spineDepthPx}px`,
            width: `${spineDepthPx}px`,
            backgroundColor: book.cloth,
            color: book.ink,
            transformOrigin: 'right center',
            transform: 'rotateY(-90deg)',
            filter: 'brightness(0.88)',
          }}
        >
          <span
            className="h-1.5 w-full"
            style={{ backgroundColor: book.band }}
          />
          <span
            className="truncate px-1 font-editorial text-[11px] tracking-[0.2em]"
            style={{ writingMode: 'vertical-rl' }}
          >
            {book.title}
          </span>
          <span className="font-mono-tabular text-[9px] opacity-70">
            {book.thickness}
          </span>
        </div>

        {/* Hinged Front Hardcover Board (swings open in 3D!) */}
        <div
          className="preserve-3d absolute inset-0 origin-left"
          style={{
            transform: isOpen ? 'rotateY(-136deg)' : 'rotateY(0deg)',
            transition: 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Outer Cloth Front Cover */}
          <div
            className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden border border-black/20 p-6 text-left shadow-2xl"
            style={{ backgroundColor: book.cloth, color: book.ink }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 w-px opacity-30"
              style={{ backgroundColor: book.ink }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-2"
              style={{ backgroundColor: book.band }}
            />

            {/* Specular cloth sheen */}
            {!prefersReduced && !isOpen && (
              <div
                ref={glareRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.08] transition-opacity duration-200"
                style={{
                  background:
                    'radial-gradient(circle 240px at 50% 50%, rgba(255,248,225,0.34), transparent 72%)',
                }}
              />
            )}

            <div className="relative pl-2">
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] opacity-80">
                {book.author}
              </p>
            </div>

            <div className="relative pl-2">
              <h3 className="font-editorial text-2xl font-semibold leading-snug">
                {book.title}
              </h3>
              <p className="mt-2 text-xs leading-snug opacity-85">
                {book.spine}
              </p>
            </div>

            <div className="relative flex items-center justify-between border-t border-current/20 pl-2 pt-2.5 font-mono-tabular text-[10px] opacity-75">
              <span>HARDCOVER</span>
              <span>{book.thickness}mm</span>
            </div>
          </div>

          {/* Inner Cover Endpaper (visible on reverse when opened) */}
          <div
            aria-hidden="true"
            className="backface-hidden absolute inset-0 border border-black/20 bg-[#ebe4d4] p-5"
            style={{
              transform: 'rotateY(180deg)',
              boxShadow: 'inset -12px 0 24px rgba(0,0,0,0.12)',
            }}
          >
            <div className="flex h-full w-full items-center justify-center border border-black/10">
              <span className="font-mono-tabular text-[10px] tracking-[0.22em] text-[#7a7e87]">
                PRIVATE EDITION
              </span>
            </div>
          </div>
        </div>
      </button>

      <p className="mt-4 font-mono-tabular text-[11px] text-[#7d8390]">
        {isOpen ? '点击书本合上封面' : '移动鼠标感受 3D 精装质感 · 点击翻开扉页'}
      </p>
    </div>
  );
}

export function BooksView({ onNavigate }: BooksViewProps) {
  const prefersReduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(BOOKS[0].id);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isBookOpen, setIsBookOpen] = useState(false);

  const filtered = useMemo(() => filterBooks(BOOKS, query), [query]);

  const activeBook = useMemo(() => {
    return (
      filtered.find((b) => b.id === selectedId) ?? filtered[0] ?? BOOKS[0]
    );
  }, [filtered, selectedId]);

  const activeIndex = filtered.findIndex((b) => b.id === activeBook.id);

  const selectBook = useCallback((id: string) => {
    setSelectedId(id);
    setIsBookOpen(false);
  }, []);

  const stepBook = useCallback(
    (delta: number) => {
      if (filtered.length === 0) return;
      const nextIdx = wrapIndex(
        activeIndex >= 0 ? activeIndex : 0,
        delta,
        filtered.length,
      );
      selectBook(filtered[nextIdx].id);
    },
    [filtered, activeIndex, selectBook],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(document.activeElement)) return;
      if (e.key === 'ArrowRight') stepBook(1);
      else if (e.key === 'ArrowLeft') stepBook(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepBook]);

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="02"
        english="Books"
        title="书架 · 私人阅览室"
        subtitle="十六部真实开本比例的精装书脊。在上方实体书架拂过抽出藏书，在下方三维阅览台翻开扉页细读批注。"
        countLabel={`${filtered.length} / ${BOOKS.length} 册`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* Search & Shelf Guide Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <p className="text-xs text-[#959ba7]">
            悬停书脊触发物理波浪抬升 · 点击任意书脊抽出至三维阅览台（支持 ← → 方向键切换）
          </p>
          <label className="relative w-full sm:w-64">
            <span className="sr-only">搜索书名、英文名或作者</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8290]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索书名或作者…"
              className="h-9 w-full rounded-md border border-white/[0.1] bg-[#12141a] pl-9 pr-3 text-xs text-[#f2efe9] placeholder:text-[#6f7582] focus:border-[#d4a853]"
            />
          </label>
        </div>

        {/* Physical Tactile Spine Shelf with Proximity Wave Physics */}
        <section
          aria-label="实体精装书脊书架"
          className="relative mb-10 overflow-hidden border border-white/[0.09] bg-[linear-gradient(180deg,#0f1117_0%,#141720_78%,#0c0e13_100%)] px-4 pt-12 pb-6 sm:px-8"
        >
          {/* Warm overhead bookshelf sconce light */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_at_50%_0%,rgba(212,168,83,0.16),transparent_72%)]"
          />

          {filtered.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-[#959ba6]">未找到匹配的藏书。</p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 cursor-pointer text-xs text-[#d4a853] hover:underline"
              >
                显示全部十六册
              </button>
            </div>
          ) : (
            <>
              <div
                className="relative flex min-h-[296px] items-end justify-start gap-2 overflow-x-auto px-2 pb-2 pt-10 lg:justify-center"
                style={{ perspective: '1000px' }}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {filtered.map((book, idx) => {
                  const isSelected = book.id === activeBook.id;
                  const wave = computeBookWaveLift(idx, hoveredIdx, activeIndex);
                  const spineWidth = Math.max(44, Math.round(book.thickness * 1.48));
                  const spineHeight = Math.round(book.height * 0.86);

                  return (
                    <motion.button
                      key={book.id}
                      type="button"
                      onClick={() => selectBook(book.id)}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onFocus={() => setHoveredIdx(idx)}
                      onBlur={() => setHoveredIdx(null)}
                      aria-pressed={isSelected}
                      aria-label={`抽出《${book.title}》— ${book.author}`}
                      animate={
                        prefersReduced
                          ? undefined
                          : {
                              y: wave.liftY,
                              rotateZ: wave.tiltDeg,
                              scale: wave.scale,
                            }
                      }
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 26,
                      }}
                      style={{
                        width: `${spineWidth}px`,
                        height: `${spineHeight}px`,
                        backgroundColor: book.cloth,
                        color: book.ink,
                        zIndex: isSelected ? 20 : hoveredIdx === idx ? 18 : 5,
                      }}
                      className={`group relative flex shrink-0 cursor-pointer flex-col items-center justify-between overflow-hidden rounded-t-[3px] border px-1 py-4 shadow-[4px_12px_22px_rgba(0,0,0,0.55)] ${
                        isSelected
                          ? 'border-[#d4a853] ring-1 ring-[#d4a853]'
                          : 'border-black/35'
                      }`}
                    >
                      {/* Spine highlight & cloth texture edge */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-white/20 to-transparent"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 right-0 w-2 bg-gradient-to-l from-black/35 to-transparent"
                      />

                      {/* Top Cloth Band */}
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-full shrink-0 opacity-90"
                        style={{ backgroundColor: book.band }}
                      />

                      {/* Vertical Chinese Spine Title */}
                      <span
                        className="my-2 max-h-[65%] overflow-hidden text-ellipsis font-editorial text-[14px] font-semibold leading-none tracking-[0.16em]"
                        style={{ writingMode: 'vertical-rl' }}
                      >
                        {book.title}
                      </span>

                      {/* Bottom Accession Index */}
                      <span className="font-mono-tabular text-[9px] opacity-75">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Architectural Dark Walnut / Obsidian Shelf Ledge */}
              <div
                aria-hidden="true"
                className="relative h-3.5 w-full border-y border-[#d4a853]/20 bg-[linear-gradient(180deg,#25221e_0%,#151412_100%)] shadow-[0_14px_28px_rgba(0,0,0,0.75)]"
              />
            </>
          )}
        </section>

        {/* Bottom Interactive 3D Hardcover & Archival Paper Reading Desk */}
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left: 3D Hardcover Inspection Pedestal */}
          <SpotlightSurface
            className="flex flex-col items-center justify-between border border-white/[0.1] bg-[#111319] p-7 sm:p-9 lg:col-span-5"
            spotlightColor="rgba(212, 168, 83, 0.14)"
          >
            <div className="flex w-full items-center justify-between font-mono-tabular text-xs text-[#8a909d]">
              <span>3D HARDCOVER PEDESTAL</span>
              <span className="text-[#d4a853]">
                {activeBook.thickness}mm · {activeBook.height}mm
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeBook.id}
                initial={
                  prefersReduced
                    ? false
                    : { opacity: 0, y: 18, rotateY: -32 }
                }
                animate={{ opacity: 1, y: 0, rotateY: 0 }}
                exit={
                  prefersReduced ? { opacity: 0 } : { opacity: 0, y: -14 }
                }
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="my-4 w-full"
              >
                <Interactive3DBook
                  book={activeBook}
                  isOpen={isBookOpen}
                  onToggleOpen={() => setIsBookOpen((v) => !v)}
                />
              </motion.div>
            </AnimatePresence>

            <div className="flex w-full items-center justify-center">
              <button
                type="button"
                onClick={() => setIsBookOpen((v) => !v)}
                aria-pressed={isBookOpen}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-4 text-xs font-medium transition-colors ${
                  isBookOpen
                    ? 'border-[#d4a853] bg-[#d4a853] text-[#0b0c0e]'
                    : 'border-[#d4a853]/50 bg-[#d4a853]/10 text-[#f2da9f] hover:bg-[#d4a853] hover:text-[#0b0c0e]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isBookOpen ? '合上精装封面' : '翻开三维扉页'}</span>
              </button>
            </div>
          </SpotlightSurface>

          {/* Right: Warm Alabaster Paper Reading Sheet */}
          <aside
            aria-label="当前选中藏书详情"
            className="flex flex-col justify-between border border-black/10 bg-[#f4f1ea] p-8 text-[#16181c] sm:p-11 lg:col-span-7"
          >
            <div>
              <div className="flex items-center justify-between border-b border-black/10 pb-4 font-mono-tabular text-xs text-[#5d626c]">
                <span>
                  VOLUME{' '}
                  {String(
                    BOOKS.findIndex((b) => b.id === activeBook.id) + 1,
                  ).padStart(2, '0')}{' '}
                  / {BOOKS.length}
                </span>
                <span>READING FOLIO</span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeBook.id}
                  initial={prefersReduced ? false : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                  transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-8"
                >
                  <p className="font-mono-tabular text-xs font-medium tracking-[0.14em] text-[#7c5d1f]">
                    {activeBook.author}
                  </p>
                  <h2 className="mt-2 font-editorial text-3xl font-semibold text-[#111317] sm:text-4xl">
                    {activeBook.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#4a4f59]">
                    {activeBook.spine}
                  </p>

                  <div className="mt-8 border-t border-black/10 pt-6">
                    <p className="font-mono-tabular text-[11px] tracking-wider text-[#747984]">
                      PERSONAL NOTE · 私人批注
                    </p>
                    <blockquote className="mt-3 font-editorial text-xl leading-[1.75] text-[#22252c]">
                      “{activeBook.blurb}”
                    </blockquote>
                  </div>

                  {/* Physical Binding Swatch Specs */}
                  <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-black/10 pt-5 font-mono-tabular text-xs">
                    <div>
                      <dt className="text-[#727782]">装帧布色</dt>
                      <dd className="mt-1.5 flex items-center gap-2 text-[#1d2026]">
                        <span
                          aria-hidden="true"
                          className="inline-block h-3.5 w-3.5 rounded-sm border border-black/20"
                          style={{ backgroundColor: activeBook.cloth }}
                        />
                        <span>{activeBook.cloth}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#727782]">书脊厚度</dt>
                      <dd className="mt-1.5 text-[#1d2026]">
                        {activeBook.thickness} mm
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#727782]">开本高度</dt>
                      <dd className="mt-1.5 text-[#1d2026]">
                        {activeBook.height} mm
                      </dd>
                    </div>
                  </dl>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-5">
              <span className="font-mono-tabular text-xs text-[#666b75]">
                第 {String(Math.max(0, activeIndex) + 1).padStart(2, '0')} /{' '}
                {String(filtered.length).padStart(2, '0')} 册
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepBook(-1)}
                  aria-label="上一本书"
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded border border-black/15 px-3.5 text-xs font-medium text-[#16181c] transition-colors hover:bg-[#16181c] hover:text-[#f4f1ea]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>上一册</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepBook(1)}
                  aria-label="下一本书"
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded border border-black/15 px-3.5 text-xs font-medium text-[#16181c] transition-colors hover:bg-[#16181c] hover:text-[#f4f1ea]"
                >
                  <span>下一册</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
