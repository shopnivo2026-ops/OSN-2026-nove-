import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeadquartersSection } from './components/HeadquartersSection';
import { HeroSection } from './components/HeroSection';
import { HeroVideoShowcase } from './components/HeroVideoShowcase';
import { MembersSection } from './components/MembersSection';
import { NationalBranchesSection } from './components/NationalBranchesSection';
import { NewsProgramsSection } from './components/NewsProgramsSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OurActivitiesSection } from './components/OurActivitiesSection';
import { PartnersSection } from './components/PartnersSection';
import { ArrowLeftIcon, ArrowRightIcon, SpinnerIcon } from './components/ScoutIcons';
import { getTranslations } from './i18n/translations';
import { fetchPublicBootstrap } from './services/scoutService';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SITE_IMAGES,
  DEFAULT_STATS,
  type DelegationSettings,
  type DelegationStats,
  type Language,
  type OpinionsSummary,
  type PageView,
  type PortalActivityRecord,
  type PortalNewsRecord,
  type SiteImages,
} from './types/scout';
import { isValidTrackingCode, normalizeTrackingCode } from './utils/validation';

function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await loader();
    } catch (error) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      return loader();
    }
  });
}

const RegistrationForm = lazyWithRetry(() =>
  import('./components/RegistrationForm').then((m) => ({ default: m.RegistrationForm }))
);
const TrackRequest = lazyWithRetry(() =>
  import('./components/TrackRequest').then((m) => ({ default: m.TrackRequest }))
);
const AdminDashboard = lazyWithRetry(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

function ViewLoadingFallback({ lang }: { lang: Language }) {
  return (
    <div className="scout-section-canvas min-h-[calc(100dvh-140px)] flex items-center justify-center p-8">
      <div className="inline-flex items-center gap-2.5 bg-white border border-[var(--scout-border)] rounded-xl px-5 py-3 shadow-xs text-[13.5px] font-bold text-[#073B70]">
        <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
        <span>{lang === 'ar' ? 'جاري التحميل...' : 'Chargement...'}</span>
      </div>
    </div>
  );
}

const BOOTSTRAP_CACHE_KEY = 'osn_js_public_bootstrap_v1';

interface CachedBootstrap {
  stats?: DelegationStats;
  settings?: DelegationSettings;
  siteImages?: SiteImages;
  opinionsSummary?: OpinionsSummary;
  portalActivities?: PortalActivityRecord[];
  portalNews?: PortalNewsRecord[];
}

function readCachedBootstrap(): CachedBootstrap | null {
  try {
    const raw = localStorage.getItem(BOOTSTRAP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CachedBootstrap) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const initialCache = readCachedBootstrap();
  const [lang, setLang] = useState<Language>('ar');
  const [activeView, setActiveView] = useState<PageView>('home');
  const [trackCode, setTrackCode] = useState('');
  const [stats, setStats] = useState<DelegationStats>(initialCache?.stats ?? DEFAULT_STATS);
  const [settings, setSettings] = useState<DelegationSettings>(initialCache?.settings ?? DEFAULT_SETTINGS);
  const [siteImages, setSiteImages] = useState<SiteImages>(initialCache?.siteImages ?? DEFAULT_SITE_IMAGES);
  const [opinionsSummary, setOpinionsSummary] = useState<OpinionsSummary>(
    initialCache?.opinionsSummary ?? {
      opinions: [],
      averageRating: 0,
      totalCount: 0,
    }
  );
  const [portalActivities, setPortalActivities] = useState<PortalActivityRecord[]>(
    Array.isArray(initialCache?.portalActivities) ? initialCache.portalActivities : []
  );
  const [portalNews, setPortalNews] = useState<PortalNewsRecord[]>(
    Array.isArray(initialCache?.portalNews) ? initialCache.portalNews : []
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Support QR code deep-link (/?track=...) and installed Admin app deep-link (/?view=admin)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramView = params.get('view');
    if (paramView === 'admin' || paramView === 'register' || paramView === 'track') {
      setActiveView(paramView);
    }
    const paramTrack = params.get('track');
    if (paramTrack && isValidTrackingCode(paramTrack)) {
      setTrackCode(normalizeTrackingCode(paramTrack));
      setActiveView('track');
    }
  }, []);

  const loadPublicData = async () => {
    const {
      stats: loadedStats,
      settings: loadedSettings,
      siteImages: loadedImages,
      opinionsSummary: loadedOpinions,
      portalActivities: loadedActivities,
      portalNews: loadedNews,
    } = await fetchPublicBootstrap();
    setStats(loadedStats);
    setSettings(loadedSettings);
    setSiteImages(loadedImages);
    setOpinionsSummary(loadedOpinions);
    setPortalActivities(loadedActivities);
    setPortalNews(loadedNews);
    try {
      localStorage.setItem(
        BOOTSTRAP_CACHE_KEY,
        JSON.stringify({
          stats: loadedStats,
          settings: loadedSettings,
          siteImages: loadedImages,
          opinionsSummary: loadedOpinions,
          portalActivities: loadedActivities,
          portalNews: loadedNews,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const handlePortalActivitiesUpdated = (next: PortalActivityRecord[]) => {
    setPortalActivities(next);
    try {
      const cached = readCachedBootstrap() ?? {};
      localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify({ ...cached, portalActivities: next }));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handlePortalNewsUpdated = (next: PortalNewsRecord[]) => {
    setPortalNews(next);
    try {
      const cached = readCachedBootstrap() ?? {};
      localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify({ ...cached, portalNews: next }));
    } catch {
      // Ignore storage quota errors
    }
  };

  useEffect(() => {
    loadPublicData();
  }, []);

  const handleNavigate = (view: PageView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleScrollToForm = () => {
    handleNavigate('register');
  };

  const handleToggleLang = () => {
    setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'));
  };

  const handleSuccessTrack = (code: string) => {
    setTrackCode(code);
    handleNavigate('track');
  };

  return (
    <ErrorBoundary>
      <div className="scout-app-shell">
        <Header
          lang={lang}
          activeView={activeView}
          onNavigate={handleNavigate}
          onToggleLang={handleToggleLang}
        />

        <main className="flex-1 flex flex-col">
          {activeView === 'home' && (
            <div key="home" className="scout-view-enter">
              <HeroSection
                lang={lang}
                stats={stats}
                settings={settings}
                heroImageUrl={siteImages.heroImageUrl}
                onNavigate={handleNavigate}
                onScrollToForm={handleScrollToForm}
              />
              <NewsProgramsSection
                lang={lang}
                seasonYear={stats.seasonYear}
                newsItems={portalNews}
                onNavigate={handleNavigate}
              />
              <OurActivitiesSection lang={lang} activities={portalActivities} />
              <HeroVideoShowcase lang={lang} seasonYear={stats.seasonYear} />
              <NationalBranchesSection lang={lang} />
              <MembersSection lang={lang} />
              <PartnersSection lang={lang} />
              <HeadquartersSection lang={lang} />
            </div>
          )}

          {activeView === 'register' && (
            <div key="register" className="scout-section-canvas min-h-[calc(100dvh-120px)] scout-view-enter">
              <div className="scout-container relative z-10 pt-5 max-w-6xl">
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="group inline-flex items-center gap-1.5 text-[13px] font-bold text-[#073B70] hover:text-[#F47721] transition-colors cursor-pointer"
                >
                  {lang === 'ar' ? (
                    <ArrowRightIcon className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                  ) : (
                    <ArrowLeftIcon className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-1" />
                  )}
                  <span>{getTranslations(lang).navHome}</span>
                  <span className="text-[var(--scout-text-muted)] font-normal">/</span>
                  <span className="text-[#C4550B]">{getTranslations(lang).navRegister}</span>
                </button>
              </div>
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <RegistrationForm
                  lang={lang}
                  seasonYear={stats.seasonYear}
                  onSuccessTrack={handleSuccessTrack}
                />
              </Suspense>
            </div>
          )}

          {activeView === 'track' && (
            <div key="track" className="scout-view-enter flex-1 flex flex-col">
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <TrackRequest lang={lang} initialCode={trackCode} />
              </Suspense>
            </div>
          )}

          {activeView === 'admin' && (
            <div key="admin" className="scout-view-enter flex-1 flex flex-col">
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <AdminDashboard
                  lang={lang}
                  stats={stats}
                  settings={settings}
                  siteImages={siteImages}
                  opinionsSummary={opinionsSummary}
                  portalActivities={portalActivities}
                  portalNews={portalNews}
                  onStatsUpdated={setStats}
                  onSettingsUpdated={setSettings}
                  onSiteImagesUpdated={setSiteImages}
                  onOpinionsUpdated={setOpinionsSummary}
                  onPortalActivitiesUpdated={handlePortalActivitiesUpdated}
                  onPortalNewsUpdated={handlePortalNewsUpdated}
                />
              </Suspense>
            </div>
          )}
        </main>

        <Footer
          lang={lang}
          settings={settings}
          opinionsSummary={opinionsSummary}
          onOpinionsUpdated={setOpinionsSummary}
          showOpinions={activeView === 'home'}
        />
        <OfflineIndicator lang={lang} />
      </div>
    </ErrorBoundary>
  );
}
