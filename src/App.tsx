import { Suspense, lazy, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { OfflineBanner, PWAUpdateNotice } from './components/common/PWAStatusWidgets';
import { SplashScreen } from './components/common/SplashScreen';
import { PageHeaderBar } from './components/common/PageHeader';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { MiniAudioPlayer, shouldShowMiniPlayer } from './components/layout/MiniAudioPlayer';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { SidebarNav } from './components/layout/SidebarNav';
import { AudioPlayerProvider, useAudioPlayer } from './context/AudioPlayerContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  applyAccessibilityPrefsToDocument,
  loadAccessibilityPrefs,
} from './lib/accessibility-prefs';
import {
  DATA_RESTORED_EVENT,
  type DataRestoredEventDetail,
} from './lib/local-data-isolation';
import { mushafCacheManager } from './lib/mushaf-cache-manager';
import { loadVerifiedMushafMeta } from './lib/mushaf-meta';
import { loadLocalMushafProgress } from './lib/mushaf-storage';
import { HomePage } from './pages/HomePage';
import type { AppRoute } from './types/navigation';

const GlobalSearchModal = lazy(() =>
  import('./components/common/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })),
);
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const AskReligionPage = lazy(() => import('./pages/AskReligionPage').then((m) => ({ default: m.AskReligionPage })));
const AssistantPage = lazy(() => import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const ChallengesPage = lazy(() => import('./pages/ChallengesPage').then((m) => ({ default: m.ChallengesPage })));
const CoursesHubPage = lazy(() => import('./pages/CoursesHubPage').then((m) => ({ default: m.CoursesHubPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const DhikrPage = lazy(() => import('./pages/DhikrPage').then((m) => ({ default: m.DhikrPage })));
const HadithPage = lazy(() => import('./pages/HadithPage').then((m) => ({ default: m.HadithPage })));
const InstallPage = lazy(() => import('./pages/InstallPage').then((m) => ({ default: m.InstallPage })));
const KidsPage = lazy(() => import('./pages/KidsPage').then((m) => ({ default: m.KidsPage })));
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })));
const MemorizePage = lazy(() => import('./pages/MemorizePage').then((m) => ({ default: m.MemorizePage })));
const MemorizePlannerPage = lazy(() => import('./pages/MemorizePlannerPage').then((m) => ({ default: m.MemorizePlannerPage })));
const MushafPage = lazy(() => import('./pages/MushafPage').then((m) => ({ default: m.MushafPage })));
const RecitePage = lazy(() => import('./pages/RecitePage').then((m) => ({ default: m.RecitePage })));
const RecitersPage = lazy(() => import('./pages/RecitersPage').then((m) => ({ default: m.RecitersPage })));
const ReviewPage = lazy(() => import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage })));
const SeerahPage = lazy(() => import('./pages/SeerahPage').then((m) => ({ default: m.SeerahPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const TafsirPage = lazy(() => import('./pages/TafsirPage').then((m) => ({ default: m.TafsirPage })));
const TajweedPage = lazy(() => import('./pages/TajweedPage').then((m) => ({ default: m.TajweedPage })));
const TeacherPortalPage = lazy(() => import('./pages/TeacherPortalPage').then((m) => ({ default: m.TeacherPortalPage })));
const VerifyCertificatePage = lazy(() => import('./pages/VerifyCertificatePage').then((m) => ({ default: m.VerifyCertificatePage })));
const PrivacyPage = lazy(() => import('./pages/TransparencyPages').then((m) => ({ default: m.PrivacyPage })));
const RoadmapPage = lazy(() => import('./pages/TransparencyPages').then((m) => ({ default: m.RoadmapPage })));
const SourcesPage = lazy(() => import('./pages/TransparencyPages').then((m) => ({ default: m.SourcesPage })));
const QuranHubPage = lazy(() => import('./pages/QuranHubPage').then((m) => ({ default: m.QuranHubPage })));
const LearningHubPage = lazy(() => import('./pages/LearningHubPage').then((m) => ({ default: m.LearningHubPage })));
const WorshipHubPage = lazy(() => import('./pages/WorshipHubPage').then((m) => ({ default: m.WorshipHubPage })));
const MoreDirectoryPage = lazy(() => import('./pages/MoreDirectoryPage').then((m) => ({ default: m.MoreDirectoryPage })));

const VALID_ROUTES: AppRoute[] = [
  'home',
  'mushaf',
  'memorize',
  'review',
  'listen',
  'recite',
  'reciters',
  'hadith',
  'tafsir',
  'seerah',
  'tajweed',
  'kids',
  'assistant',
  'dashboard',
  'admin',
  'sources',
  'privacy',
  'about',
  'install',
  'auth',
  'roadmap',
  'ask-religion',
  'settings',
  'courses',
  'dhikr',
  'library',
  'challenges',
  'teacher',
  'planner',
  'verify-certificate',
  'quran-hub',
  'learning-hub',
  'worship-hub',
  'more',
];

function parseHashLocation(): { route: AppRoute; reciterId: string | null } {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim();
  const pathOnly = cleaned.split('?')[0].trim();
  if (pathOnly.startsWith('reciters/')) {
    const id = pathOnly.slice('reciters/'.length).trim();
    return { route: 'reciters', reciterId: id || null };
  }
  const route = pathOnly as AppRoute;
  return { route: VALID_ROUTES.includes(route) ? route : 'home', reciterId: null };
}

function getInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem('hifz-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore storage errors
  }
  return document.documentElement.classList.contains('dark');
}

function getInitialSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem('hifz-sidebar-collapsed') === '1';
  } catch {
    return false;
  }
}

function HifzShell() {
  const initialLoc = parseHashLocation();
  const [route, setRoute] = useState<AppRoute>(initialLoc.route);
  const [reciterRouteId, setReciterRouteId] = useState<string | null>(initialLoc.reciterId);
  const [isDark, setIsDark] = useState<boolean>(getInitialTheme);
  const [quranTarget, setQuranTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(getInitialSidebarCollapsed);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [dataRestoreNonce, setDataRestoreNonce] = useState(0);
  const [restoreBannerAr, setRestoreBannerAr] = useState<string | null>(null);
  const { user } = useAuth();
  const { hasActiveTrack, activeReciter } = useAudioPlayer();
  const showMiniPlayer = shouldShowMiniPlayer(
    hasActiveTrack,
    activeReciter?.id ?? null,
    route,
    reciterRouteId,
  );

  useEffect(() => {
    applyAccessibilityPrefsToDocument(loadAccessibilityPrefs(user?.uid ?? null));
  }, [user?.uid]);

  useEffect(() => {
    const onDataRestored = (ev: Event) => {
      const detail = (ev as CustomEvent<DataRestoredEventDetail>).detail;
      setIsDark(getInitialTheme());
      setSidebarCollapsed(getInitialSidebarCollapsed());
      applyAccessibilityPrefsToDocument(loadAccessibilityPrefs(user?.uid ?? null));
      setDataRestoreNonce((n) => n + 1);
      if (detail && detail.appliedCount > 0) {
        setRestoreBannerAr(
          `تمت استعادة ${detail.appliedCount} سجل وتحديث جميع الشاشات تلقائيًا دون الحاجة لإعادة تحميل الصفحة.`,
        );
      }
    };
    window.addEventListener(DATA_RESTORED_EVENT, onDataRestored);
    return () => window.removeEventListener(DATA_RESTORED_EVENT, onDataRestored);
  }, [user?.uid]);

  useEffect(() => {
    try {
      localStorage.setItem('hifz-sidebar-collapsed', sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('hifz-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashLocation();
      setRoute(next.route);
      setReciterRouteId(next.reciterId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route, reciterRouteId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Polite background resume for Mushaf offline pages ONLY for returning Mushaf visitors
  useEffect(() => {
    let cancelled = false;
    let visited = false;
    try {
      visited = window.localStorage.getItem('hifz-mushaf-visited-v1') === '1';
    } catch {
      return;
    }
    if (!visited || !mushafCacheManager.getSnapshot().autoCacheEnabled) return;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void loadVerifiedMushafMeta()
        .then((mState) => {
          if (cancelled) return;
          const lastPage = loadLocalMushafProgress().lastPage;
          void mushafCacheManager.attach(mState.pagesManifest, lastPage);
        })
        .catch(() => {
          // Silently skip if offline/unreachable at boot
        });
    }, 3500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    if (next !== 'reciters') setReciterRouteId(null);
    window.location.hash = next === 'home' ? '' : `#/${next}`;
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const selectReciterRoute = (id: string | null) => {
    setReciterRouteId(id);
    setRoute('reciters');
    window.location.hash = id ? `#/reciters/${encodeURIComponent(id)}` : '#/reciters';
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openTafsirAt = (surah: number, ayah: number) => {
    setQuranTarget({ surah, ayah });
    navigate('tafsir');
  };

  const openMemorizeAt = (surah: number, ayah: number) => {
    setQuranTarget({ surah, ayah });
    navigate('memorize');
  };

  const openMushafAt = (surah: number, ayah: number) => {
    setQuranTarget({ surah, ayah });
    navigate('mushaf');
  };

  const renderPage = () => {
    switch (route) {
      case 'mushaf':
        return (
          <MushafPage
            isDark={isDark}
            onNavigate={navigate}
            initialTarget={quranTarget}
            onOpenMemorize={openMemorizeAt}
            onOpenTafsir={openTafsirAt}
            onOpenRecite={(s, a) => {
              setQuranTarget({ surah: s, ayah: a });
              navigate('recite');
            }}
          />
        );
      case 'memorize':
        return (
          <MemorizePage
            onNavigate={navigate}
            initialTarget={quranTarget}
            onOpenTafsir={openTafsirAt}
          />
        );
      case 'listen':
        return (
          <MemorizePage
            onNavigate={navigate}
            audioOnlyMode
            initialTarget={quranTarget}
            onOpenTafsir={openTafsirAt}
          />
        );
      case 'review':
        return <ReviewPage onNavigate={navigate} />;
      case 'recite':
        return <RecitePage initialTarget={quranTarget} onOpenSettings={() => navigate('settings')} />;
      case 'reciters':
        return (
          <RecitersPage
            onNavigate={navigate}
            initialReciterId={reciterRouteId}
            onSelectReciterRoute={selectReciterRoute}
            onOpenMemorize={openMemorizeAt}
            onOpenTafsir={openTafsirAt}
          />
        );
      case 'hadith':
        return <HadithPage onNavigate={navigate} />;
      case 'tafsir':
        return (
          <TafsirPage
            onNavigate={navigate}
            initialTarget={quranTarget}
            onOpenMemorize={openMemorizeAt}
          />
        );
      case 'seerah':
        return <SeerahPage onNavigate={navigate} />;
      case 'tajweed':
        return <TajweedPage />;
      case 'kids':
        return <KidsPage onNavigate={navigate} />;
      case 'ask-religion':
        return <AskReligionPage onNavigate={navigate} onOpenTafsir={openTafsirAt} />;
      case 'assistant':
        return <AssistantPage onNavigate={navigate} />;
      case 'dashboard':
        return <DashboardPage onNavigate={navigate} onOpenMemorize={openMemorizeAt} />;
      case 'admin':
        return <AdminPage />;
      case 'auth':
        return <AuthPage onNavigate={navigate} />;
      case 'sources':
        return <SourcesPage />;
      case 'about':
        return <AboutPage onNavigate={navigate} />;
      case 'install':
        return <InstallPage />;
      case 'privacy':
        return <PrivacyPage />;
      case 'roadmap':
        return <RoadmapPage />;
      case 'settings':
        return <SettingsPage onNavigate={navigate} />;
      case 'courses':
        return <CoursesHubPage onNavigate={navigate} />;
      case 'dhikr':
        return <DhikrPage onNavigate={navigate} />;
      case 'library':
        return <LibraryPage onNavigate={navigate} />;
      case 'challenges':
        return <ChallengesPage onNavigate={navigate} />;
      case 'teacher':
        return <TeacherPortalPage onNavigate={navigate} />;
      case 'planner':
        return <MemorizePlannerPage onNavigate={navigate} />;
      case 'verify-certificate':
        return <VerifyCertificatePage onNavigate={navigate} />;
      case 'quran-hub':
        return (
          <QuranHubPage
            onNavigate={navigate}
            onOpenMushafAt={openMushafAt}
            onOpenMemorizeAt={openMemorizeAt}
          />
        );
      case 'learning-hub':
        return <LearningHubPage onNavigate={navigate} />;
      case 'worship-hub':
        return <WorshipHubPage onNavigate={navigate} />;
      case 'more':
        return (
          <MoreDirectoryPage
            onNavigate={navigate}
            onOpenGlobalSearch={() => setSearchOpen(true)}
          />
        );
      case 'home':
      default:
        return (
          <HomePage
            onNavigate={navigate}
            onOpenMushafAt={openMushafAt}
            onOpenMemorizeAt={openMemorizeAt}
            onOpenSearch={() => setSearchOpen(true)}
          />
        );
    }
  };

  const bottomClearanceClass = showMiniPlayer ? 'pb-[132px] lg:pb-24' : 'pb-[72px] lg:pb-0';

  return (
    <div className="flex min-h-screen bg-[#F5F7FB] text-[#0D1B2E] transition-colors duration-200 dark:bg-[#07111F] dark:text-[#F1F5FA]">
      <a href="#main-content" className="hifz-skip-link">
        تخطّي إلى المحتوى الرئيسي
      </a>
      <SplashScreen />
      <SidebarNav
        currentRoute={route}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileDrawerOpen={mobileDrawerOpen}
        onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <div className={`flex min-w-0 flex-1 flex-col ${bottomClearanceClass}`}>
        <Header
          currentRoute={route}
          onNavigate={navigate}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
        />
        <PageHeaderBar route={route} onNavigate={navigate} />
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
          {restoreBannerAr && (
            <div
              role="status"
              className="mx-auto mt-3 flex max-w-5xl items-center justify-between gap-3 rounded-xl border border-[#12694D]/35 bg-[#E9F5F0] px-4 py-2.5 text-xs text-[#0D523C] dark:border-[#5CC4A0]/45 dark:bg-[#112F29] dark:text-[#9BE2C8]"
            >
              <span>{restoreBannerAr}</span>
              <button
                type="button"
                onClick={() => setRestoreBannerAr(null)}
                className="shrink-0 rounded-md px-2 py-1 font-semibold hover:bg-[#12694D]/10 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          )}
          <Suspense
            fallback={
              <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#5A6E85] dark:text-[#8DA3BF]" role="status">
                جارٍ تحميل الصفحة...
              </div>
            }
          >
            <div key={`hifz-view-${dataRestoreNonce}`}>{renderPage()}</div>
          </Suspense>
        </main>
        <Footer onNavigate={navigate} />
      </div>

      {searchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            onNavigate={navigate}
            onOpenMemorize={openMemorizeAt}
            onOpenTafsir={openTafsirAt}
            onSelectReciter={selectReciterRoute}
          />
        </Suspense>
      )}
      <MiniAudioPlayer
        currentRoute={route}
        currentReciterId={reciterRouteId}
        onOpenReciter={(id) => selectReciterRoute(id)}
      />
      <MobileBottomNav
        currentRoute={route}
        onNavigate={navigate}
      />
      <OfflineBanner hasBottomPlayer={showMiniPlayer} />
      <PWAUpdateNotice hasBottomPlayer={showMiniPlayer} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AudioPlayerProvider>
          <HifzShell />
        </AudioPlayerProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
