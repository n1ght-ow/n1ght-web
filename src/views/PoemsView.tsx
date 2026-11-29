import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react';
import {
  KineticTabBar,
  SpotlightSurface,
} from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import { POEMS, type SectionId } from '../data/collections';
import { wrapIndex } from '../utils/collectionLogic';
import { isEditableTarget, usePageVisible } from '../utils/useViewHooks';

interface PoemsViewProps {
  onNavigate: (section: SectionId) => void;
}

export function PoemsView({ onNavigate }: PoemsViewProps) {
  const prefersReduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [highlightRefrains, setHighlightRefrains] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [cadencePlaying, setCadencePlaying] = useState(false);
  const [focusedStanza, setFocusedStanza] = useState(0);
  const [hoveredRefrain, setHoveredRefrain] = useState<string | null>(null);
  const [paperTheme, setPaperTheme] = useState<'paper' | 'night'>('paper');

  const poem = POEMS[activeIdx];
  const totalLines = poem.stanzas.reduce((sum, s) => sum + s.length, 0);

  useEffect(() => {
    setFocusedStanza(0);
    setHoveredRefrain(null);
  }, [activeIdx]);

  const pageVisible = usePageVisible();

  // Auto-cadence stanza recitation timer
  useEffect(() => {
    if (!cadencePlaying || !pageVisible) return;
    setFocusMode(true);
    const timer = window.setInterval(() => {
      setFocusedStanza((s) => wrapIndex(s, 1, poem.stanzas.length));
    }, 4400);
    return () => window.clearInterval(timer);
  }, [cadencePlaying, pageVisible, poem.stanzas.length]);

  useEffect(() => {
    if (!focusMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(document.activeElement)) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedStanza((s) => wrapIndex(s, 1, poem.stanzas.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedStanza((s) => wrapIndex(s, -1, poem.stanzas.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode, poem.stanzas.length]);

  const isPaper = paperTheme === 'paper';

  const poemTabs = POEMS.map((item, idx) => ({
    id: String(idx),
    label: `0${idx + 1} ${item.author}`,
  }));

  let runningLineNumber = 0;

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="03"
        english="Poems"
        title="诗歌 · 夜间排印室"
        subtitle="三首完整保留原文与标点的诗篇。随光标移动的暖灯映照字行，支持叠句共振、逐节聚焦与节奏领读。"
        countLabel={`${POEMS.length} 首诗作`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1200px] px-6 pt-8 lg:px-10">
        {/* Poem Chapter Selector + Kinetic Reading Controls */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-center md:justify-between">
          <KineticTabBar
            options={poemTabs}
            value={String(activeIdx)}
            onChange={(val) => {
              setActiveIdx(Number(val));
              setCadencePlaying(false);
            }}
            ariaLabel="选择诗篇"
            layoutId="poem-selector-tab"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCadencePlaying((v) => !v);
                if (!cadencePlaying) setFocusMode(true);
              }}
              aria-pressed={cadencePlaying}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors ${
                cadencePlaying
                  ? 'border-[#d4a853] bg-[#d4a853] text-[#0b0c0e]'
                  : 'border-[#d4a853]/45 bg-[#d4a853]/12 text-[#f0d89e] hover:bg-[#d4a853]/25'
              }`}
            >
              {cadencePlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>暂停领读</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>节奏领读</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setHighlightRefrains((v) => !v)}
              aria-pressed={highlightRefrains}
              className={`h-9 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs transition-colors ${
                highlightRefrains
                  ? 'border-[#d4a853]/60 bg-[#d4a853]/15 text-[#f0d89e]'
                  : 'border-white/[0.12] bg-[#12141a] text-[#9aa0ac] hover:text-white'
              }`}
            >
              叠句共振
            </button>

            <button
              type="button"
              onClick={() => {
                setFocusMode((v) => !v);
                if (focusMode) setCadencePlaying(false);
              }}
              aria-pressed={focusMode}
              className={`h-9 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs transition-colors ${
                focusMode
                  ? 'border-[#d4a853]/60 bg-[#d4a853]/15 text-[#f0d89e]'
                  : 'border-white/[0.12] bg-[#12141a] text-[#9aa0ac] hover:text-white'
              }`}
            >
              逐节聚焦
            </button>

            <button
              type="button"
              onClick={() =>
                setPaperTheme((t) => (t === 'paper' ? 'night' : 'paper'))
              }
              className="h-9 cursor-pointer whitespace-nowrap rounded-md border border-white/[0.12] bg-[#12141a] px-3 text-xs text-[#c7cbd3] transition-colors hover:border-white/30 hover:text-white"
            >
              {isPaper ? '暗室墨底' : '宣纸纸面'}
            </button>
          </div>
        </div>

        {/* Candlelight Broadsheet Typography Stage */}
        <SpotlightSurface
          spotlightColor={
            isPaper
              ? 'rgba(196, 146, 56, 0.14)'
              : 'rgba(212, 168, 83, 0.14)'
          }
          radiusPx={480}
          className={`mt-8 border transition-colors duration-500 ${
            isPaper
              ? 'border-black/10 bg-[#f4f1ea] text-[#17191d]'
              : 'border-white/[0.1] bg-[#111318] text-[#eae7e1]'
          }`}
        >
          <article aria-labelledby="active-poem-title">
            <AnimatePresence mode="wait">
              <motion.div
                key={poem.id}
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 lg:grid-cols-12"
              >
                {/* Left Monograph Margin */}
                <div
                  className={`flex flex-col justify-between border-b p-8 lg:col-span-4 lg:border-b-0 lg:border-r lg:p-10 ${
                    isPaper ? 'border-black/10' : 'border-white/[0.08]'
                  }`}
                >
                  <div>
                    <p
                      className={`font-mono-tabular text-xs ${
                        isPaper ? 'text-[#6c7079]' : 'text-[#8c929f]'
                      }`}
                    >
                      {poem.form} · {poem.year}
                    </p>
                    <h2
                      id="active-poem-title"
                      className="mt-3 font-editorial text-2xl font-semibold leading-snug sm:text-3xl"
                    >
                      {poem.title}
                    </h2>
                    <a
                      href={poem.authorUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline ${
                        isPaper ? 'text-[#8c651c]' : 'text-[#d4a853]'
                      }`}
                    >
                      <span>{poem.author}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>

                    <p
                      className={`mt-6 text-sm leading-relaxed ${
                        isPaper ? 'text-[#42464f]' : 'text-[#a8adb8]'
                      }`}
                    >
                      {poem.standfirst}
                    </p>

                    {/* Stanza Chapter Progress Dots (interactive navigation) */}
                    <div className="mt-7 flex items-center gap-2">
                      {poem.stanzas.map((_, sIdx) => {
                        const active = focusMode && focusedStanza === sIdx;
                        return (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => {
                              setFocusMode(true);
                              setFocusedStanza(sIdx);
                            }}
                            aria-label={`聚焦第 ${sIdx + 1} 节`}
                            className={`h-7 min-w-[28px] cursor-pointer rounded px-2 font-mono-tabular text-[11px] transition-all ${
                              active
                                ? isPaper
                                  ? 'bg-[#17191d] text-[#f4f1ea]'
                                  : 'bg-[#d4a853] text-[#0b0c0e]'
                                : isPaper
                                  ? 'bg-black/[0.06] text-[#5e636d] hover:bg-black/15'
                                  : 'bg-white/[0.06] text-[#8d93a1] hover:bg-white/15'
                            }`}
                          >
                            {sIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    className={`mt-10 border-t pt-5 ${
                      isPaper ? 'border-black/10' : 'border-white/[0.08]'
                    }`}
                  >
                    <p
                      className={`font-mono-tabular text-[11px] ${
                        isPaper ? 'text-[#6d727c]' : 'text-[#828895]'
                      }`}
                    >
                      CURATORIAL NOTE
                    </p>
                    <p
                      className={`mt-2 font-editorial text-sm leading-relaxed ${
                        isPaper ? 'text-[#2c3038]' : 'text-[#d3d0c8]'
                      }`}
                    >
                      {poem.note}
                    </p>
                    <div className="mt-6 flex items-center justify-between text-xs">
                      <span
                        className={`font-mono-tabular ${
                          isPaper ? 'text-[#6d727c]' : 'text-[#828895]'
                        }`}
                      >
                        {totalLines} lines · {poem.stanzas.length} stanzas
                      </span>
                      <a
                        href={poem.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 font-medium hover:underline ${
                          isPaper ? 'text-[#17191d]' : 'text-[#f2efe9]'
                        }`}
                      >
                        <span>{poem.sourceLabel}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Right Kinetic Ink-Choreographed Verse Setting */}
                <div className="p-8 sm:p-12 lg:col-span-8">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
                    <span
                      className={
                        isPaper ? 'text-[#7c5a18]' : 'text-[#d4a853]'
                      }
                    >
                      {cadencePlaying
                        ? `节奏领读进行中 · 第 ${focusedStanza + 1} / ${poem.stanzas.length} 节`
                        : focusMode
                          ? `逐节聚焦 · 点击诗节或按 ↑ ↓ 切换（第 ${focusedStanza + 1} / ${poem.stanzas.length} 节）`
                          : '悬停金色叠句可触发全篇回声共振'}
                    </span>
                  </div>

                  <div className="space-y-8">
                    {poem.stanzas.map((stanza, stanzaIdx) => {
                      const isFocused = !focusMode || focusedStanza === stanzaIdx;
                      const isDimmed = focusMode && focusedStanza !== stanzaIdx;

                      return (
                        <motion.div
                          key={`${poem.id}-stanza-${stanzaIdx}`}
                          onClick={() => {
                            if (focusMode) setFocusedStanza(stanzaIdx);
                          }}
                          animate={
                            prefersReduced
                              ? undefined
                              : {
                                  opacity: isDimmed ? 0.24 : 1,
                                  x: focusMode && isFocused ? 8 : 0,
                                }
                          }
                          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                          className={`relative rounded-sm py-1 ${
                            focusMode ? 'cursor-pointer' : ''
                          }`}
                        >
                          {stanza.map((line, lineIdx) => {
                            runningLineNumber += 1;
                            const lineOrder = runningLineNumber;
                            const isRefrain =
                              highlightRefrains && poem.refrains.includes(line);
                            const isResonating =
                              isRefrain &&
                              hoveredRefrain !== null &&
                              (hoveredRefrain === line ||
                                hoveredRefrain.slice(0, 18) === line.slice(0, 18));

                            return (
                              <motion.div
                                key={`${poem.id}-${stanzaIdx}-${lineIdx}`}
                                initial={
                                  prefersReduced
                                    ? false
                                    : { opacity: 0, y: 10 }
                                }
                                animate={{
                                  opacity: 1,
                                  y: 0,
                                }}
                                transition={{
                                  duration: 0.4,
                                  delay: Math.min(lineOrder * 0.028, 0.55),
                                  ease: [0.16, 1, 0.3, 1],
                                }}
                                onMouseEnter={() => {
                                  if (isRefrain) setHoveredRefrain(line);
                                }}
                                onMouseLeave={() => {
                                  if (isRefrain) setHoveredRefrain(null);
                                }}
                                className={`grid grid-cols-[2.2rem_1fr] items-baseline gap-3 rounded px-1.5 py-0.5 transition-colors duration-200 ${
                                  isResonating
                                    ? isPaper
                                      ? 'bg-[#d4a853]/20'
                                      : 'bg-[#d4a853]/18'
                                    : ''
                                }`}
                              >
                                <span
                                  className={`select-none font-mono-tabular text-[11px] ${
                                    isPaper ? 'text-[#8f949e]' : 'text-[#5c6270]'
                                  }`}
                                >
                                  {String(lineOrder).padStart(2, '0')}
                                </span>
                                <p
                                  className={`font-editorial text-lg leading-[1.78] transition-transform duration-200 sm:text-[21px] ${
                                    isRefrain
                                      ? isPaper
                                        ? 'font-semibold text-[#8c5e12]'
                                        : 'font-semibold text-[#e6bd6a]'
                                      : ''
                                  } ${isResonating ? 'translate-x-1.5' : ''}`}
                                >
                                  {line}
                                </p>
                              </motion.div>
                            );
                          })}

                          {/* Animated cadence progress hairline beneath active stanza */}
                          {cadencePlaying &&
                            isFocused &&
                            !prefersReduced && (
                              <motion.div
                                key={`cadence-${poem.id}-${stanzaIdx}`}
                                aria-hidden="true"
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 4.4, ease: 'linear' }}
                                className="mt-3 h-[2px] origin-left bg-[#d4a853]"
                              />
                            )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </article>
        </SpotlightSurface>

        {/* Bottom Poem Stepper */}
        <div className="mt-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setActiveIdx((i) => wrapIndex(i, -1, POEMS.length));
              setCadencePlaying(false);
            }}
            className="inline-flex h-10 cursor-pointer items-center gap-2 text-xs text-[#a5abb6] transition-colors hover:text-[#d4a853]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>上一首</span>
          </button>
          <span className="font-mono-tabular text-xs text-[#7e8490]">
            0{activeIdx + 1} / 0{POEMS.length}
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveIdx((i) => wrapIndex(i, 1, POEMS.length));
              setCadencePlaying(false);
            }}
            className="inline-flex h-10 cursor-pointer items-center gap-2 text-xs text-[#a5abb6] transition-colors hover:text-[#d4a853]"
          >
            <span>下一首</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
