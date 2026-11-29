import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  Columns2,
  Maximize2,
  Smartphone,
  X,
} from 'lucide-react';
import {
  KineticTabBar,
  SpotlightSurface,
} from '../components/KineticPrimitives';
import { SectionHeader } from '../components/SectionHeader';
import { APPS, type AppExhibit, type SectionId } from '../data/collections';
import { computeTiltState } from '../utils/motionMath';
import { useBodyScrollLock } from '../utils/useViewHooks';

interface AppsViewProps {
  onNavigate: (section: SectionId) => void;
}

function FloatingTitaniumPhone({
  app,
  onInspect,
  compact = false,
}: {
  app: AppExhibit;
  onInspect: () => void;
  compact?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const floatWrapRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLButtonElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (phoneRef.current && !prefersReduced) {
      phoneRef.current.style.transform = 'rotateY(-10deg) rotateX(4deg)';
    }
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [prefersReduced]);

  const handleEnter = () => {
    if (prefersReduced) return;
    if (floatWrapRef.current) {
      floatWrapRef.current.style.animationPlayState = 'paused';
    }
    if (phoneRef.current) {
      phoneRef.current.style.transition =
        'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)';
    }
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
      const next = computeTiltState(normX, normY, 14, 0.34);
      if (phoneRef.current) {
        phoneRef.current.style.transform = `rotateX(${next.rotateX}deg) rotateY(${next.rotateY}deg) scale(1.03)`;
      }
      if (glareRef.current) {
        glareRef.current.style.opacity = String(next.glareOpacity);
        glareRef.current.style.background = `radial-gradient(circle 280px at ${next.glareX}% ${next.glareY}%, rgba(255,252,240,0.38), transparent 72%)`;
      }
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (floatWrapRef.current) {
      floatWrapRef.current.style.animationPlayState = 'running';
    }
    if (phoneRef.current && !prefersReduced) {
      phoneRef.current.style.transition =
        'transform 600ms cubic-bezier(0.16, 1, 0.3, 1)';
      phoneRef.current.style.transform = 'rotateY(-10deg) rotateX(4deg)';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = '0.14';
    }
  };

  return (
    <div
      className="relative flex flex-col items-center justify-center py-3"
      style={{ perspective: '1300px' }}
      onMouseEnter={handleEnter}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {/* Dynamic brass halo shadow beneath levitating phone */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 h-8 w-44 rounded-full bg-[#d4a853]/18 blur-2xl"
      />

      <div
        ref={floatWrapRef}
        className={!prefersReduced ? 'animate-kinetic-float' : ''}
      >
        <button
          ref={phoneRef}
          type="button"
          onClick={onInspect}
          aria-label={`放大检视 ${app.name} 手机界面截图`}
          className="preserve-3d group relative cursor-pointer will-change-transform focus-visible:outline-2 focus-visible:outline-[#d4a853]"
        >
          {/* Side physical titanium power/volume buttons */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[3px] top-20 h-11 w-[3px] rounded-r bg-[#3b4150]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[3px] top-36 h-6 w-[3px] rounded-r bg-[#3b4150]"
          />

          <div
            className={`relative overflow-hidden rounded-[28px] border-[5px] border-[#292e3a] bg-[#07080a] shadow-[0_28px_60px_rgba(0,0,0,0.85)] ring-1 ring-white/15 ${
              compact ? 'w-48 sm:w-52' : 'w-52 sm:w-[232px]'
            }`}
          >
            <img
              src={app.image}
              alt={app.imageAlt}
              width={720}
              height={1600}
              decoding="async"
              referrerPolicy="no-referrer"
              className="block h-auto w-full"
            />

            {/* Moving Glass Specular Reflection */}
            {!prefersReduced && (
              <div
                ref={glareRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.14] transition-opacity duration-200"
                style={{
                  background:
                    'radial-gradient(circle 280px at 50% 50%, rgba(255,252,240,0.38), transparent 72%)',
                  mixBlendMode: 'screen',
                }}
              />
            )}

            {/* Hover zoom hint scrim */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center bg-gradient-to-t from-black/80 via-black/35 to-transparent pb-4 pt-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#f2da9f]">
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>点击高清检视</span>
              </span>
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}

export function AppsView({ onNavigate }: AppsViewProps) {
  const prefersReduced = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string>(APPS[0].id);
  const [layoutMode, setLayoutMode] = useState<'studio' | 'compare'>('studio');
  const [activeHighlightIdx, setActiveHighlightIdx] = useState(0);
  const [inspectedApp, setInspectedApp] = useState<AppExhibit | null>(null);

  const activeApp = APPS.find((a) => a.id === selectedId) ?? APPS[0];
  const activeAppIndex = APPS.findIndex((a) => a.id === activeApp.id);

  useBodyScrollLock(Boolean(inspectedApp));

  useEffect(() => {
    setActiveHighlightIdx(0);
  }, [selectedId]);

  useEffect(() => {
    if (!inspectedApp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspectedApp(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedApp]);

  const appTabs = APPS.map((app, idx) => ({
    id: app.id,
    label: `0${idx + 1} ${app.name}`,
  }));

  return (
    <div className="min-h-dvh bg-[#0b0c0e] pb-24">
      <SectionHeader
        index="09"
        english="Apps"
        title="应用 · 自研作品展厅"
        subtitle="为日常看赛与文字输入亲手打磨的两款 Android 原生应用。在三维悬浮设备展台交互检视机身细节与核心特性。"
        countLabel={`${APPS.length} 款应用`}
        onNavigate={onNavigate}
      />

      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-10">
        {/* Top Switcher Bar */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
          <KineticTabBar
            options={appTabs}
            value={selectedId}
            onChange={(id) => {
              setSelectedId(id);
              setLayoutMode('studio');
            }}
            ariaLabel="切换自研应用展台"
            layoutId="apps-selector-tab"
          />

          <div
            role="group"
            aria-label="应用展示模式"
            className="flex items-center rounded-md border border-white/[0.1] bg-[#12141a] p-0.5"
          >
            <button
              type="button"
              onClick={() => setLayoutMode('studio')}
              aria-pressed={layoutMode === 'studio'}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-3 text-xs transition-colors ${
                layoutMode === 'studio'
                  ? 'bg-white/[0.14] text-white'
                  : 'text-[#8c929e] hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>聚焦展台</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('compare')}
              aria-pressed={layoutMode === 'compare'}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-3 text-xs transition-colors ${
                layoutMode === 'compare'
                  ? 'bg-white/[0.14] text-white'
                  : 'text-[#8c929e] hover:text-white'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>双机并列</span>
            </button>
          </div>
        </div>

        {/* Mode 1: Interactive 3D Floating Device Showcase Studio */}
        {layoutMode === 'studio' ? (
          <SpotlightSurface
            className="border border-white/[0.1] bg-[#10131a]"
            spotlightColor="rgba(212, 168, 83, 0.14)"
          >
            <AnimatePresence mode="wait">
              <motion.article
                key={activeApp.id}
                aria-labelledby={`app-heading-${activeApp.id}`}
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 lg:grid-cols-12"
              >
                {/* Left Copy & Interactive Feature Chapters */}
                <div className="flex flex-col justify-between p-8 sm:p-11 lg:col-span-7">
                  <div>
                    <p className="font-mono-tabular text-xs text-[#d4a853]">
                      0{activeAppIndex + 1} · {activeApp.kicker}
                    </p>
                    <h2
                      id={`app-heading-${activeApp.id}`}
                      className="mt-3 text-3xl font-semibold tracking-tight text-[#f5f2ec] sm:text-5xl"
                    >
                      {activeApp.name}
                    </h2>
                    <p className="mt-2 text-xs text-[#8f95a2]">
                      {activeApp.platform}
                    </p>

                    <p className="mt-6 text-base leading-relaxed text-[#ece9e2]">
                      {activeApp.tagline}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-[#9ca2ae]">
                      {activeApp.description}
                    </p>

                    {/* Interactive Kinetic Feature Highlight Selector */}
                    <div className="mt-8 space-y-2 border-t border-white/[0.08] pt-6">
                      <p className="mb-3 font-mono-tabular text-[11px] text-[#7c8290]">
                        CORE CAPABILITIES · 点击切换核心模块聚焦
                      </p>
                      {activeApp.highlights.map((item, hIdx) => {
                        const isFocused = hIdx === activeHighlightIdx;
                        return (
                          <button
                            key={item.title}
                            type="button"
                            onClick={() => setActiveHighlightIdx(hIdx)}
                            onMouseEnter={() => setActiveHighlightIdx(hIdx)}
                            aria-pressed={isFocused}
                            className={`relative block w-full cursor-pointer rounded-md border p-4 text-left transition-colors duration-200 ${
                              isFocused
                                ? 'border-[#d4a853]/55 bg-[#171b25]'
                                : 'border-white/[0.06] bg-[#12151d]/60 hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-3">
                              <h3
                                className={`text-sm font-medium ${
                                  isFocused
                                    ? 'text-[#f5d996]'
                                    : 'text-[#e5e2dc]'
                                }`}
                              >
                                0{hIdx + 1}. {item.title}
                              </h3>
                              <span className="font-mono-tabular text-[10px] text-[#7c8290]">
                                {isFocused ? 'ACTIVE' : 'VIEW'}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#9ca2ae]">
                              {item.detail}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-9 border-t border-white/[0.08] pt-6">
                    <dl className="mb-6 flex flex-wrap gap-x-8 gap-y-2 font-mono-tabular text-xs">
                      {activeApp.specs.map((spec) => (
                        <div key={spec.label} className="flex items-center gap-2">
                          <dt className="text-[#787f8d]">{spec.label}</dt>
                          <dd className="text-[#e0ddd6]">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>

                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href={activeApp.detailHref}
                        className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#f2efe9] px-4 text-xs font-medium text-[#0b0c0e] transition-colors hover:bg-[#d4a853]"
                      >
                        <span>完整应用介绍</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                      <a
                        href={activeApp.releaseHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center gap-1.5 rounded-md border border-white/[0.14] px-4 text-xs font-medium text-[#d8d5ce] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
                      >
                        <span>获取最新 APK</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                      <a
                        href={activeApp.githubHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center gap-1 text-xs text-[#9ca2ae] hover:text-[#d4a853]"
                      >
                        <span>GitHub 源码</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Right 3D Floating Titanium Phone Pedestal */}
                <div className="flex flex-col items-center justify-between border-t border-white/[0.08] bg-[radial-gradient(circle_at_50%_38%,rgba(212,168,83,0.14),rgba(10,11,15,0.98)_74%)] p-8 lg:col-span-5 lg:border-l lg:border-t-0">
                  <div className="flex w-full items-center justify-between font-mono-tabular text-[11px] text-[#8a909d]">
                    <span>INTERACTIVE DEVICE</span>
                    <span className="text-[#d4a853]">3D TILT · GLASS SWEEP</span>
                  </div>

                  <FloatingTitaniumPhone
                    app={activeApp}
                    onInspect={() => setInspectedApp(activeApp)}
                  />

                  <div className="w-full border-t border-white/[0.08] pt-4 text-center">
                    <p className="font-mono-tabular text-[11px] text-[#d4a853]">
                      当前聚焦 · {activeApp.highlights[activeHighlightIdx]?.title}
                    </p>
                    <p className="mt-1 text-xs text-[#9ca2ae]">
                      移动鼠标倾斜机身查看玻璃反光 · 点击屏幕开启高清检视
                    </p>
                  </div>
                </div>
              </motion.article>
            </AnimatePresence>
          </SpotlightSurface>
        ) : (
          /* Mode 2: Side-by-Side Dual 3D Device Showcase */
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {APPS.map((app, idx) => (
              <SpotlightSurface
                key={app.id}
                className="flex flex-col justify-between border border-white/[0.1] bg-[#10131a] p-7 sm:p-9"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-mono-tabular text-xs text-[#d4a853]">
                      0{idx + 1} · {app.kicker}
                    </p>
                    <span className="font-mono-tabular text-[11px] text-[#848a98]">
                      {app.specs[0]?.value}
                    </span>
                  </div>
                  <h2 className="mt-2 text-2xl font-semibold text-[#f5f2ec] sm:text-3xl">
                    {app.name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#a8adb8]">
                    {app.tagline}
                  </p>
                </div>

                <div className="my-4">
                  <FloatingTitaniumPhone
                    app={app}
                    compact
                    onInspect={() => setInspectedApp(app)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-5">
                  <a
                    href={app.detailHref}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#f2efe9] px-4 text-xs font-medium text-[#0b0c0e] transition-colors hover:bg-[#d4a853]"
                  >
                    <span>完整应用介绍</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href={app.releaseHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-white/[0.14] px-4 text-xs font-medium text-[#d8d5ce] hover:border-[#d4a853] hover:text-[#d4a853]"
                  >
                    <span>获取最新 APK</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </SpotlightSurface>
            ))}
          </div>
        )}
      </div>

      {/* High-Resolution Device Screen Inspector Modal */}
      <AnimatePresence>
        {inspectedApp && (
          <motion.div
            key="app-screen-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${inspectedApp.name} 高清屏幕检视`}
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setInspectedApp(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070a]/95 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex max-h-[92vh] flex-col items-center border border-white/[0.12] bg-[#10131a] p-5 shadow-2xl"
            >
              <div className="mb-4 flex w-full items-center justify-between gap-6">
                <div>
                  <p className="font-mono-tabular text-xs text-[#d4a853]">
                    {inspectedApp.name}
                  </p>
                  <p className="text-xs text-[#9ca2ae]">
                    {inspectedApp.platform}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedApp(null)}
                  aria-label="关闭高清屏幕检视"
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded px-2.5 text-xs text-[#d5d2cb] hover:text-white"
                >
                  <span>关闭</span>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <img
                src={inspectedApp.image}
                alt={inspectedApp.imageAlt}
                referrerPolicy="no-referrer"
                className="max-h-[76vh] w-auto rounded-[22px] border-[4px] border-[#292e3a] shadow-2xl"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
