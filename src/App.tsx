import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { OfflineBanner, PWAUpdateNotice } from './components/common/PWAStatusWidgets';
import { SplashScreen } from './components/common/SplashScreen';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { MiniAudioPlayer, shouldShowMiniPlayer } from './components/layout/MiniAudioPlayer';
import { AudioPlayerProvider, useAudioPlayer } from './context/AudioPlayerContext';
import { AuthProvider } from './context/AuthContext';
import { mushafCacheManager } from './lib/mushaf-cache-manager';
import { loadVerifiedMushafMeta } from './lib/mushaf-meta';
import { loadLocalMushafProgress } from './lib/mushaf-storage';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { AskReligionPage } from './pages/AskReligionPage';
import { AssistantPage } from './pages/AssistantPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { HadithPage } from './pages/HadithPage';
import { HomePage } from './pages/HomePage';
import { InstallPage } from './pages/InstallPage';
import { KidsPage } from './pages/KidsPage';
import { MemorizePage } from './pages/MemorizePage';
import { MushafPage } from './pages/MushafPage';
import { RecitePage } from './pages/RecitePage';
import { RecitersPage } from './pages/RecitersPage';
import { ReviewPage } from './pages/ReviewPage';
import { SeerahPage } from './pages/SeerahPage';
import { SettingsPage } from './pages/SettingsPage';
import { TafsirPage } from './pages/TafsirPage';
import { TajweedPage } from './pages/TajweedPage';
import { PrivacyPage, RoadmapPage, SourcesPage } from './pages/TransparencyPages';
import type { AppRoute } from './types/navigation';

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
];

function parseHashLocation(): { route: AppRoute; reciterId: string | null } {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim();
  if (cleaned.startsWith('reciters/')) {
    const id = cleaned.slice('reciters/'.length).trim();
    return { route: 'reciters', reciterId: id || null };
  }
  const route = cleaned as AppRoute;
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

function HifzShell() {
  const initialLoc = parseHashLocation();
  const [route, setRoute] = useState<AppRoute>(initialLoc.route);
  const [reciterRouteId, setReciterRouteId] = useState<string | null>(initialLoc.reciterId);
  const [isDark, setIsDark] = useState<boolean>(getInitialTheme);
  const [quranTarget, setQuranTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const { hasActiveTrack, activeReciter } = useAudioPlayer();
  const showMiniPlayer = shouldShowMiniPlayer(
    hasActiveTrack,
    activeReciter?.id ?? null,
    route,
    reciterRouteId,
  );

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
        return <DashboardPage onNavigate={navigate} />;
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
      case 'home':
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  return (
    <div
      className={`flex min-h-screen flex-col bg-[#F7F6F2] text-[#1E2421] transition-colors duration-200 dark:bg-[#111614] dark:text-[#EDF1EE] ${
        showMiniPlayer ? 'pb-24' : ''
      }`}
    >
      <SplashScreen />
      <Header
        currentRoute={route}
        onNavigate={navigate}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onOpenSearch={() => setSearchOpen(true)}
      />
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
        onOpenMemorize={openMemorizeAt}
        onOpenTafsir={openTafsirAt}
        onSelectReciter={selectReciterRoute}
      />
      <MiniAudioPlayer
        currentRoute={route}
        currentReciterId={reciterRouteId}
        onOpenReciter={(id) => selectReciterRoute(id)}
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
