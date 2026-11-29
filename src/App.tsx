import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useState,
} from 'react';
import {
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import { IndexDrawer } from './components/IndexDrawer';
import { TopBar } from './components/TopBar';
import { ViewErrorBoundary } from './components/ViewErrorBoundary';
import { PORTAL_ENTRIES, type SectionId } from './data/collections';
import { parseSectionFromHash } from './utils/collectionLogic';

const HomeView = lazy(() =>
  import('./views/HomeView').then((m) => ({ default: m.HomeView })),
);
const PhotographyView = lazy(() =>
  import('./views/PhotographyView').then((m) => ({ default: m.PhotographyView })),
);
const BooksView = lazy(() =>
  import('./views/BooksView').then((m) => ({ default: m.BooksView })),
);
const PoemsView = lazy(() =>
  import('./views/PoemsView').then((m) => ({ default: m.PoemsView })),
);
const PaintingsView = lazy(() =>
  import('./views/PaintingsView').then((m) => ({ default: m.PaintingsView })),
);
const SportView = lazy(() =>
  import('./views/SportView').then((m) => ({ default: m.SportView })),
);
const SeriesView = lazy(() =>
  import('./views/SeriesView').then((m) => ({ default: m.SeriesView })),
);
const FilmsView = lazy(() =>
  import('./views/FilmsView').then((m) => ({ default: m.FilmsView })),
);
const GamesView = lazy(() =>
  import('./views/GamesView').then((m) => ({ default: m.GamesView })),
);
const AppsView = lazy(() =>
  import('./views/AppsView').then((m) => ({ default: m.AppsView })),
);
const LandmarksView = lazy(() =>
  import('./views/LandmarksView').then((m) => ({ default: m.LandmarksView })),
);

const SUBVIEW_ORDER: SectionId[] = [
  'photo',
  'books',
  'poems',
  'paintings',
  'sport',
  'series',
  'films',
  'games',
  'apps',
  'landmarks',
];

function ViewFallback() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-dvh items-center justify-center bg-[#0b0c0e] pt-16"
    >
      <div className="h-5 w-5 animate-spin rounded-full border border-[#d4a853]/30 border-t-[#d4a853]" />
    </div>
  );
}

export function App() {
  const prefersReduced = useReducedMotion();
  const [section, setSection] = useState<SectionId>(() =>
    parseSectionFromHash(window.location.hash),
  );
  const [indexOpen, setIndexOpen] = useState(false);
  const openIndex = useCallback(() => setIndexOpen(true), []);
  const closeIndex = useCallback(() => setIndexOpen(false), []);

  const navigate = useCallback((next: SectionId) => {
    setSection(next);
    const nextHash = next === 'home' ? '' : `#${next}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash || window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const returnHome = useCallback(() => navigate('home'), [navigate]);

  useEffect(() => {
    const onHashOrPop = () => {
      setSection(parseSectionFromHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, []);

  const currentIdx = SUBVIEW_ORDER.indexOf(section);
  const prevSection =
    currentIdx >= 0
      ? SUBVIEW_ORDER[
          (currentIdx - 1 + SUBVIEW_ORDER.length) % SUBVIEW_ORDER.length
        ]
      : null;
  const nextSection =
    currentIdx >= 0
      ? SUBVIEW_ORDER[(currentIdx + 1) % SUBVIEW_ORDER.length]
      : null;

  const prevEntry = prevSection
    ? PORTAL_ENTRIES.find((e) => e.id === prevSection)
    : null;
  const nextEntry = nextSection
    ? PORTAL_ENTRIES.find((e) => e.id === nextSection)
    : null;

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-active-section={section}
        className="min-h-dvh bg-[#0b0c0e] text-[#eae7e1]"
      >
        <TopBar
          activeSection={section}
          onNavigate={navigate}
          onOpenIndex={openIndex}
        />

        <main id="main-content">
          <ViewErrorBoundary resetKey={section} onReturnHome={returnHome}>
            {section === 'home' ? (
              <Suspense fallback={<ViewFallback />}>
                <HomeView onNavigate={navigate} />
              </Suspense>
            ) : (
              <motion.div
                key={section}
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <Suspense fallback={<ViewFallback />}>
                  {section === 'photo' && (
                    <PhotographyView onNavigate={navigate} />
                  )}
                  {section === 'books' && <BooksView onNavigate={navigate} />}
                  {section === 'poems' && <PoemsView onNavigate={navigate} />}
                  {section === 'paintings' && (
                    <PaintingsView onNavigate={navigate} />
                  )}
                  {section === 'sport' && <SportView onNavigate={navigate} />}
                  {section === 'series' && (
                    <SeriesView onNavigate={navigate} />
                  )}
                  {section === 'films' && <FilmsView onNavigate={navigate} />}
                  {section === 'games' && <GamesView onNavigate={navigate} />}
                  {section === 'apps' && <AppsView onNavigate={navigate} />}
                  {section === 'landmarks' && (
                    <LandmarksView onNavigate={navigate} />
                  )}
                </Suspense>
              </motion.div>
            )}
          </ViewErrorBoundary>
        </main>

        {section !== 'home' && (
          <footer className="border-t border-white/[0.08] bg-[#090a0d]">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-8 lg:px-10">
              {prevEntry && prevSection ? (
                <button
                  type="button"
                  onClick={() => navigate(prevSection)}
                  className="cursor-pointer text-left text-xs text-[#9ca2ae] transition-colors hover:text-[#d4a853]"
                >
                  <span className="block font-mono-tabular text-[10px] text-[#6d7380]">
                    上一展区 · {prevEntry.index}
                  </span>
                  <span className="mt-0.5 block text-sm font-medium text-[#eae7e1]">
                    ← {prevEntry.label} · {prevEntry.zhLabel}
                  </span>
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={openIndex}
                className="inline-flex min-h-[40px] cursor-pointer items-center font-mono-tabular text-xs tracking-[0.12em] text-[#8a909d] transition-colors hover:text-[#d4a853]"
              >
                全部展区目录 · INDEX
              </button>

              {nextEntry && nextSection ? (
                <button
                  type="button"
                  onClick={() => navigate(nextSection)}
                  className="cursor-pointer text-right text-xs text-[#9ca2ae] transition-colors hover:text-[#d4a853]"
                >
                  <span className="block font-mono-tabular text-[10px] text-[#6d7380]">
                    下一展区 · {nextEntry.index}
                  </span>
                  <span className="mt-0.5 block text-sm font-medium text-[#eae7e1]">
                    {nextEntry.label} · {nextEntry.zhLabel} →
                  </span>
                </button>
              ) : (
                <span />
              )}
            </div>
          </footer>
        )}

        <IndexDrawer
          open={indexOpen}
          activeSection={section}
          onClose={closeIndex}
          onNavigate={navigate}
        />
      </div>
    </MotionConfig>
  );
}
export default App;
