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

  return (
    <header className="border-b border-white/[0.08] pb-8 pt-16">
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

        <div className="mt-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[#f5f2ec] md:text-5xl">
            {title}
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[#a8adb8] [text-wrap:balance] md:text-right">
            {subtitle}
          </p>
        </div>
      </div>
    </header>
  );
}
