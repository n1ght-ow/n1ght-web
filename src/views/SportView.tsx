import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react';
import { TiltStageCard } from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import { SPORT_TEAMS, type SectionId } from '../data/collections';
import { wrapIndex } from '../utils/collectionLogic';
import { computeAccordionFlex } from '../utils/motionMath';
import { isEditableTarget, usePageVisible } from '../utils/useViewHooks';

interface SportViewProps {
  onNavigate: (section: SectionId) => void;
}

export function SportView({ onNavigate }: SportViewProps) {
  const prefersReduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);

  const team = SPORT_TEAMS[activeIdx];
  const flexWeights = computeAccordionFlex(SPORT_TEAMS.length, activeIdx, 4.4, 1);

  const pageVisible = usePageVisible();

  useEffect(() => {
    if (!autoCycle || !pageVisible || prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveIdx((i) => wrapIndex(i, 1, SPORT_TEAMS.length));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [autoCycle, pageVisible, prefersReduced]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(document.activeElement)) return;
      if (e.key === 'ArrowRight') {
        setActiveIdx((i) => wrapIndex(i, 1, SPORT_TEAMS.length));
      } else if (e.key === 'ArrowLeft') {
        setActiveIdx((i) => wrapIndex(i, -1, SPORT_TEAMS.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="05"
        english="Sport"
        title="体育 · 赛场档案"
        subtitle="五支跨越篮球、足球、F1、橄榄球与 CS2 的支持主队。展开动态全景赛场幕墙，感受冠军记忆的临场张力。"
        countLabel={`${SPORT_TEAMS.length} 支主队`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* Top Arena Controls */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 font-mono-tabular text-xs text-[#8e94a1]">
            <span>PANORAMIC ARENA BLADES</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: team.accent }}>
              0{activeIdx + 1} / 0{SPORT_TEAMS.length} {team.club}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoCycle((v) => !v)}
              aria-pressed={autoCycle}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
                autoCycle
                  ? 'border-[#d4a853]/55 bg-[#d4a853]/12 text-[#f0d89e]'
                  : 'border-white/[0.12] bg-[#12151b] text-[#b4b9c4] hover:text-white'
              }`}
            >
              {autoCycle ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>暂停巡场</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>自动巡场</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveIdx((i) => wrapIndex(i, -1, SPORT_TEAMS.length))
              }
              aria-label="上一支球队"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/[0.12] bg-[#12151b] text-[#e5e2dc] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveIdx((i) => wrapIndex(i, 1, SPORT_TEAMS.length))
              }
              aria-label="下一支球队"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/[0.12] bg-[#12151b] text-[#e5e2dc] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Kinetic 5-Blade Panoramic Accordion Stage (Desktop horizontal spring expansion, Mobile stacked) */}
        <div
          role="tablist"
          aria-label="五支主队全景展开幕墙"
          className="flex flex-col gap-2 lg:h-[560px] lg:flex-row"
        >
          {SPORT_TEAMS.map((item, idx) => {
            const isActive = idx === activeIdx;
            return (
              <div
                key={item.id}
                style={{ flexGrow: flexWeights[idx] }}
                onMouseEnter={() => {
                  if (!isActive) setActiveIdx(idx);
                }}
                className={`group relative flex min-h-[120px] flex-1 basis-0 overflow-hidden border transition-[flex-grow,border-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] lg:min-h-0 ${
                  isActive
                    ? 'min-h-[420px] border-white/25 bg-[#12151c]'
                    : 'border-white/[0.08] bg-[#0e1016] hover:border-white/20'
                }`}
              >
                {/* Full-bleed Arena Photograph with Kinetic Scale */}
                <img
                  src={item.image}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  style={{ objectPosition: item.objectPosition }}
                  className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out ${
                    isActive
                      ? 'scale-[1.03] opacity-90 brightness-95'
                      : 'scale-110 opacity-35 grayscale-[55%] group-hover:opacity-55 group-hover:grayscale-0'
                  }`}
                />

                {/* Accent Top Light Bar */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[3px] transition-opacity duration-300"
                  style={{
                    backgroundColor: item.accent,
                    opacity: isActive ? 1 : 0.25,
                  }}
                />

                {/* Contrast Scrim */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: isActive
                      ? `linear-gradient(180deg, rgba(10,11,14,0.12) 0%, rgba(10,11,14,0.52) 48%, rgba(10,11,14,0.96) 100%)`
                      : `linear-gradient(180deg, rgba(10,11,14,0.35) 0%, rgba(10,11,14,0.88) 100%)`,
                  }}
                />

                {/* Clickable Trigger when collapsed */}
                {!isActive ? (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={false}
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`展开 ${item.club}（${item.league}）`}
                    className="relative z-10 flex h-full w-full cursor-pointer flex-row items-center justify-between p-5 text-left lg:flex-col lg:items-center lg:py-7"
                  >
                    <span className="font-mono-tabular text-xs text-[#a5abb8]">
                      0{idx + 1}
                    </span>

                    <div className="flex items-center gap-3 lg:flex-col">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-md border p-2 backdrop-blur-sm transition-transform duration-300 group-hover:scale-110 ${
                          item.id === 'formula-1'
                            ? 'border-white/30 bg-[#f4f1ea]/95'
                            : 'border-white/15 bg-black/55'
                        }`}
                      >
                        <img
                          src={item.crest}
                          alt=""
                          className={`h-full w-full object-contain ${
                            item.id === 'esports' ? 'invert brightness-110' : ''
                          }`}
                        />
                      </div>
                      <span className="text-sm font-medium text-[#efece6] lg:[writing-mode:vertical-rl] lg:tracking-[0.14em]">
                        {item.club}
                      </span>
                    </div>

                    <span
                      className="font-mono-tabular text-[10px] tracking-wider"
                      style={{ color: item.accent }}
                    >
                      {item.league}
                    </span>
                  </button>
                ) : (
                  /* Expanded Championship Blade Content */
                  <div
                    role="tab"
                    aria-selected={true}
                    tabIndex={0}
                    className="relative z-10 flex h-full w-full flex-col justify-between p-7 sm:p-10"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="font-mono-tabular text-xs tracking-[0.16em] text-[#d5d8e0]">
                          0{idx + 1} / 0{SPORT_TEAMS.length} · {item.league}
                        </span>
                        <p
                          className="mt-1 text-xs font-semibold uppercase tracking-[0.18em]"
                          style={{ color: item.accent }}
                        >
                          {item.sportLabel}
                        </p>
                      </div>

                      <TiltStageCard
                        maxTilt={18}
                        glareColor={`${item.accent}55`}
                        hoverLift={4}
                        className="shrink-0"
                      >
                        <div
                          className={`flex h-16 w-16 items-center justify-center rounded-lg border p-3 shadow-2xl backdrop-blur-md ${
                            item.id === 'formula-1'
                              ? 'border-white/30 bg-[#f4f1ea]/95'
                              : 'border-white/20 bg-black/60'
                          }`}
                        >
                          <img
                            src={item.crest}
                            alt={`${item.club} crest`}
                            className={`h-full w-full object-contain ${
                              item.id === 'esports' ? 'invert brightness-110' : ''
                            }`}
                          />
                        </div>
                      </TiltStageCard>
                    </div>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={item.id}
                        initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        className="mt-auto"
                      >
                        <h2 className="text-3xl font-semibold tracking-tight text-[#f8f5ef] sm:text-5xl">
                          {item.club}
                        </h2>

                        <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                          <p className="text-lg font-medium text-[#efece6]">
                            {item.honours}
                          </p>
                          <p
                            className="font-editorial text-lg italic"
                            style={{ color: item.accent }}
                          >
                            {item.honoursHighlight}
                          </p>
                        </div>

                        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#c6cbd6]">
                          {item.alt}
                        </p>

                        <div className="mt-6 flex flex-wrap items-center gap-4">
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#d4a853]/65 bg-[#0b0c0e]/75 px-4 text-xs font-medium text-[#f2da9f] backdrop-blur-sm transition-colors hover:bg-[#d4a853] hover:text-[#0b0c0e]"
                          >
                            <span>访问官网 · {item.sourceLabel}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </motion.div>
                    </AnimatePresence>

                    {/* Auto-cycle progress bar */}
                    {autoCycle && !prefersReduced && (
                      <motion.div
                        key={`sport-prog-${item.id}`}
                        aria-hidden="true"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 6, ease: 'linear' }}
                        style={{ backgroundColor: item.accent }}
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] origin-left"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
