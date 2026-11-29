import { motion, useReducedMotion } from 'motion/react';
import type { SectionId } from '../data/collections';

interface SectionHeaderProps {
  index: string;
  english: string;
  title: string;
  subtitle: string;
  countLabel: string;
  onNavigate: (section: SectionId) => void;
}

export function SectionHeader({
  index,
  english,
  title,
  subtitle,
  countLabel,
  onNavigate,
}: SectionHeaderProps) {
  const shortTitle = title.split('·')[0].trim();
  const prefersReduced = useReducedMotion();

  return (
    <header className="relative overflow-hidden border-b border-white/[0.08] pb-8 pt-16">
      {/* Subtle animated architectural brass horizon hairline */}
      <motion.span
        aria-hidden="true"
        initial={prefersReduced ? false : { scaleX: 0, opacity: 0 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left bg-[linear-gradient(90deg,rgba(212,168,83,0.75)_0%,rgba(212,168,83,0.18)_45%,transparent_100%)]"
      />

      <div className="mx-auto max-w-[1440px] px-6 lg:px-10">
        {/* Architectural Breadcrumb Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] py-3.5">
          <nav
            aria-label="当前位置"
            className="flex items-center gap-2.5 text-xs"
          >
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex min-h-[36px] cursor-pointer items-center text-[#9398a4] transition-colors hover:text-[#d4a853]"
            >
              首页
            </button>
            <span aria-hidden="true" className="text-white/25">
              /
            </span>
            <span
              aria-current="page"
              className="font-medium text-[#eae7e1]"
            >
              {shortTitle}
            </span>
          </nav>

          <div className="flex items-center gap-3 font-mono-tabular text-xs text-[#8a909b]">
            <span>{index}</span>
            <span aria-hidden="true">/</span>
            <span>{english}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#d4a853]">{countLabel}</span>
          </div>
        </div>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="mt-7 flex flex-col justify-between gap-4 md:flex-row md:items-end"
        >
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[#f5f2ec] md:text-5xl">
            {title}
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[#a8adb8] [text-wrap:balance] md:text-right">
            {subtitle}
          </p>
        </motion.div>
      </div>
    </header>
  );
}
