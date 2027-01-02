import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react';
import { BackToTopButton } from './components/BackToTopButton';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ArrowLeftIcon, ArrowRightIcon, SpinnerIcon } from './components/ScoutIcons';
import { ScrollReveal } from './components/ScrollReveal';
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
import { playClickSound } from './utils/soundEffects';

function detectAdminAppOnly(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return true;
  }
  const params = new URLSearchParams(window.location.search);
  return params.get('app') === 'admin' || params.get('view') === 'admin';
}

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

const MembersSection = lazyWithRetry(() =>
  import('./components/MembersSection').then((m) => ({ default: m.MembersSection }))
);
const NationalBranchesSection = lazyWithRetry(() =>
  import('./components/NationalBranchesSection').then((m) => ({
    default: m.NationalBranchesSection,
  }))
);
const OurActivitiesSection = lazyWithRetry(() =>
  import('./components/OurActivitiesSection').then((m) => ({ default: m.OurActivitiesSection }))
);
const NewsProgramsSection = lazyWithRetry(() =>
  import('./components/NewsProgramsSection').then((m) => ({ default: m.NewsProgramsSection }))
);
const RegistrationVideoTutorial = lazyWithRetry(() =>
  import('./components/RegistrationVideoTutorial').then((m) => ({
    default: m.RegistrationVideoTutorial,
  }))
);
const PartnersSection = lazyWithRetry(() =>
  import('./components/PartnersSection').then((m) => ({ default: m.PartnersSection }))
);
const Footer = lazyWithRetry(() =>
  import('./components/Footer').then((m) => ({ default: m.Footer }))
);
const RegistrationForm = lazyWithRetry(() =>
  import('./components/RegistrationForm').then((m) => ({ default: m.RegistrationForm }))
);
const TrackRequest = lazyWithRetry(() =>
  import('./components/TrackRequest').then((m) => ({ default: m.TrackRequest }))
);
const AdminDashboard = lazyWithRetry(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const MemberActivationView = lazyWithRetry(() =>
  import('./components/MemberActivationView').then((m) => ({ default: m.MemberActivationView }))
);

function SectionPlaceholder({ id }: { id: string }) {
  return <div id={id} className="scout-band-ivory min-h-[420px]" aria-hidden="true" />;
}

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

function SubPageBreadcrumbBar({
  lang,
  currentLabel,
  onBackHome,
}: {
  lang: Language;
  currentLabel: string;
  onBackHome: () => void;
}) {
  const t = getTranslations(lang);
  return (
    <div className="scout-band-navy pt-22 pb-4 px-4 border-b border-[#D8E3EF]">
      <div className="scout-container relative z-10 max-w-6xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="group inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FAFBFD] border border-[#CBD5E1] hover:border-[#F47721] px-4 py-1.5 text-[13px] font-bold text-[#073B70] shadow-xs transition-all cursor-pointer"
          >
            {lang === 'ar' ? (
              <ArrowRightIcon className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
            ) : (
              <ArrowLeftIcon className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-1" />
            )}
            <span>{t.navHome}</span>
            <span className="text-[#94A3B8] font-normal">/</span>
            <span className="text-[#C4550B]">{currentLabel}</span>
          </button>

          <div className="flex items-center gap-2 text-[12px] font-bold text-[#475569]">
            <img
              src="/assets/aistudio/emblem_osn_opt.webp"
              alt={t.brandTitle}
              width={24}
              height={24}
              className="w-6 h-6 rounded-full object-cover border border-[#CBD5E1] bg-white"
            />
            <span>{t.brandSubtitle}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const PUBLIC_SUB_VIEWS: ReadonlySet<PageView> = new Set([
  'organization',
  'activities',
  'partners',
  'register',
  'track',
  'admin',
]);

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
  const [adminAppOnly, setAdminAppOnly] = useState<boolean>(() => detectAdminAppOnly());
  const [activationParams, setActivationParams] = useState<{ user: string; token: string } | null>(
    () => {
      if (typeof window === 'undefined') return null;
      const params = new URLSearchParams(window.location.search);
      const token = params.get('activate')?.trim();
      const user = params.get('user')?.trim();
      return token && user ? { user, token } : null;
    }
  );
  const [lang, setLang] = useState<Language>('ar');
  const [activeView, setActiveView] = useState<PageView>(() => (detectAdminAppOnly() ? 'admin' : 'home'));
  const [activeSection, setActiveSection] = useState<PageView>('home');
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
    if (adminAppOnly) {
      document.title =
        lang === 'ar'
          ? 'منظمة الكشاف الوطني — تطبيق الإدارة والمنخرطين'
          : 'OSN Jemaat Shaim — Administration';
    }
  }, [lang, adminAppOnly]);

  // Sync manifest & title between full platform (Add to Home Screen) and dedicated Admin App
  useEffect(() => {
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    const isAdminRoute = adminAppOnly || activeView === 'admin';

    if (manifestLink) {
      const targetHref = isAdminRoute ? '/admin-manifest.webmanifest' : '/manifest.webmanifest';
      if (manifestLink.getAttribute('href') !== targetHref) {
        manifestLink.setAttribute('href', targetHref);
      }
    }
    if (appleTitle) {
      appleTitle.setAttribute(
        'content',
        isAdminRoute ? (lang === 'ar' ? 'الكشاف إدارة' : 'OSN Admin') : lang === 'ar' ? 'الكشاف الوطني' : 'OSN Scout'
      );
    }
  }, [adminAppOnly, activeView, lang]);

  // Support QR code deep-link (/?track=...) and dedicated Admin App deep-link (/?view=admin&app=admin)
  useEffect(() => {
    const locked = detectAdminAppOnly();
    setAdminAppOnly(locked);
    if (locked) {
      setActiveView('admin');
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const paramView = params.get('view') as PageView | null;
    if (paramView && PUBLIC_SUB_VIEWS.has(paramView)) {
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

  // Warm below-the-fold route chunks during browser idle time after first paint
  useEffect(() => {
    if (adminAppOnly || typeof window === 'undefined') return;
    const warmChunks = () => {
      void import('./components/MembersSection');
      void import('./components/NationalBranchesSection');
      void import('./components/OurActivitiesSection');
      void import('./components/NewsProgramsSection');
      void import('./components/RegistrationVideoTutorial');
      void import('./components/PartnersSection');
      void import('./components/Footer');
    };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      const handle = ric(warmChunks, { timeout: 1200 });
      return () => {
        (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(handle);
      };
    }
    const timer = window.setTimeout(warmChunks, 320);
    return () => window.clearTimeout(timer);
  }, [adminAppOnly]);

  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button, a, [role="tab"], summary, input[type="checkbox"], input[type="radio"]'
      ) as HTMLElement | null;
      if (!interactive) return;
      if (interactive.hasAttribute('disabled') || interactive.getAttribute('aria-disabled') === 'true') {
        return;
      }
      if (interactive.hasAttribute('data-sound-toggle')) {
        return;
      }
      playClickSound();
    };

    document.addEventListener('click', handleGlobalClick, true);
    return () => {
      document.removeEventListener('click', handleGlobalClick, true);
    };
  }, []);

  // Scroll-spy for floating glass navbar active underline on the full home showcase
  useEffect(() => {
    if (adminAppOnly || activeView !== 'home') return;
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;

    const sectionMap: { id: string; view: PageView }[] = [
      { id: 'hero-cover-section', view: 'home' },
      { id: 'organization-members-section', view: 'organization' },
      { id: 'national-branches-section', view: 'organization' },
      { id: 'our-activities-section', view: 'activities' },
      { id: 'news-programs-section', view: 'activities' },
      { id: 'registration-tutorial-section', view: 'register' },
      { id: 'partners-section', view: 'partners' },
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const matched = sectionMap.find((s) => s.id === visible[0].target.id);
          if (matched) setActiveSection(matched.view);
        }
      },
      {
        rootMargin: '-28% 0px -45% 0px',
        threshold: [0.1, 0.25, 0.5],
      }
    );

    const observed = new Set<Element>();
    const attachSections = () => {
      for (const item of sectionMap) {
        const node = document.getElementById(item.id);
        if (node && !observed.has(node)) {
          observed.add(node);
          observer.observe(node);
        }
      }
    };

    attachSections();
    const mainEl = document.getElementById('main-content');
    const mut =
      mainEl && typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => attachSections())
        : null;
    if (mut && mainEl) {
      mut.observe(mainEl, { childList: true, subtree: true });
    }

    return () => {
      mut?.disconnect();
      observer.disconnect();
    };
  }, [adminAppOnly, activeView]);

  const handleJumpToSection = (sectionId: string, fallbackView: PageView) => {
    if (adminAppOnly) {
      setActiveView('admin');
      return;
    }
    if (activeView === 'home') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveSection(fallbackView);
        return;
      }
    }
    setActiveView('home');
    setActiveSection(fallbackView);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('view');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  };

  const handleNavigate = (view: PageView) => {
    if (adminAppOnly) {
      setActiveView('admin');
      return;
    }
    setActiveView(view);
    if (view === 'home') {
      setActiveSection('home');
    }
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (view === 'home') {
          url.searchParams.delete('view');
        } else {
          url.searchParams.set('view', view);
        }
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        window.dispatchEvent(new Event('resize'));
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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

  const currentView: PageView = adminAppOnly ? 'admin' : activeView;

  return (
    <ErrorBoundary>
      <div className="scout-app-shell">
        <a
          href="#main-content"
          className="no-print sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[130] focus:bg-[#073B70] focus:text-white focus:px-4 focus:py-2 focus:rounded-lg focus:text-[13px] focus:font-bold focus:shadow-lg"
        >
          {lang === 'ar' ? 'تخطي إلى المحتوى الرئيسي' : 'Aller au contenu principal'}
        </a>
        <Header
          lang={lang}
          activeView={currentView}
          activeSection={activeSection}
          adminAppOnly={adminAppOnly}
          onNavigate={handleNavigate}
          onJumpToSection={handleJumpToSection}
          onToggleLang={handleToggleLang}
        />

        <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col outline-none">
          {activationParams ? (
            <div key="activate" className="scout-band-ivory min-h-[calc(100dvh-120px)] pt-20 scout-view-enter">
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <MemberActivationView
                  lang={lang}
                  username={activationParams.user}
                  token={activationParams.token}
                  onActivatedToLogin={() => {
                    setActivationParams(null);
                    setActiveView('admin');
                    if (typeof window !== 'undefined') {
                      try {
                        const url = new URL(window.location.href);
                        url.searchParams.delete('activate');
                        url.searchParams.delete('user');
                        url.searchParams.set('view', 'admin');
                        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
                      } catch {
                        // Ignore history restrictions
                      }
                    }
                  }}
                />
              </Suspense>
            </div>
          ) : (
          <>
          {currentView === 'home' && (
            <div key="home" className="scout-view-enter flex-1 flex flex-col">
              <HeroSection
                lang={lang}
                stats={stats}
                settings={settings}
                heroImageUrl={siteImages.heroImageUrl}
                onNavigate={handleNavigate}
                onJumpToSection={handleJumpToSection}
                onScrollToForm={handleScrollToForm}
              />

              {/* All public sections flow beneath the Hero cover with lazy chunk splitting and scroll isolation */}
              <div className="scout-defer-section">
                <Suspense fallback={<SectionPlaceholder id="organization-members-section" />}>
                  <ScrollReveal variant="rise">
                    <MembersSection lang={lang} />
                  </ScrollReveal>
                </Suspense>
              </div>

              <div className="scout-defer-section">
                <Suspense fallback={<SectionPlaceholder id="national-branches-section" />}>
                  <ScrollReveal variant="clip">
                    <NationalBranchesSection lang={lang} stats={stats} />
                  </ScrollReveal>
                </Suspense>
              </div>

              <div className="scout-defer-section">
                <Suspense fallback={<SectionPlaceholder id="our-activities-section" />}>
                  <ScrollReveal variant="rise">
                    <OurActivitiesSection lang={lang} activities={portalActivities} />
                  </ScrollReveal>
                </Suspense>
              </div>

              <div className="scout-defer-section">
                <Suspense fallback={<SectionPlaceholder id="news-programs-section" />}>
                  <ScrollReveal variant="up">
                    <NewsProgramsSection
                      lang={lang}
                      seasonYear={stats.seasonYear}
                      newsItems={portalNews}
                      onNavigate={handleNavigate}
                    />
                  </ScrollReveal>
                </Suspense>
              </div>

              <div className="scout-defer-section">
                <Suspense fallback={<SectionPlaceholder id="registration-tutorial-section" />}>
                  <ScrollReveal variant="rise">
                    <RegistrationVideoTutorial
                      lang={lang}
                      mode="section"
                      onStartRegistration={() => handleNavigate('register')}
                    />
                  </ScrollReveal>
                </Suspense>
              </div>

              <div className="scout-defer-section">
                <Suspense fallback={<SectionPlaceholder id="partners-section" />}>
                  <ScrollReveal variant="scale">
                    <PartnersSection lang={lang} />
                  </ScrollReveal>
                </Suspense>
              </div>
            </div>
          )}

          {currentView === 'organization' && (
            <div key="organization" className="scout-view-enter flex-1 flex flex-col scout-band-ivory">
              <SubPageBreadcrumbBar
                lang={lang}
                currentLabel={getTranslations(lang).navOrganization}
                onBackHome={() => handleNavigate('home')}
              />
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <NationalBranchesSection lang={lang} stats={stats} />
                <MembersSection lang={lang} />
              </Suspense>
            </div>
          )}

          {currentView === 'activities' && (
            <div key="activities" className="scout-view-enter flex-1 flex flex-col scout-band-ivory">
              <SubPageBreadcrumbBar
                lang={lang}
                currentLabel={getTranslations(lang).navActivities}
                onBackHome={() => handleNavigate('home')}
              />
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <NewsProgramsSection
                  lang={lang}
                  seasonYear={stats.seasonYear}
                  newsItems={portalNews}
                  onNavigate={handleNavigate}
                />
                <OurActivitiesSection lang={lang} activities={portalActivities} />
              </Suspense>
            </div>
          )}

          {currentView === 'partners' && (
            <div key="partners" className="scout-view-enter flex-1 flex flex-col scout-band-navy">
              <SubPageBreadcrumbBar
                lang={lang}
                currentLabel={getTranslations(lang).navPartners}
                onBackHome={() => handleNavigate('home')}
              />
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <PartnersSection lang={lang} />
              </Suspense>
            </div>
          )}

          {currentView === 'register' && (
            <div key="register" className="scout-band-ivory min-h-[calc(100dvh-120px)] scout-view-enter">
              <SubPageBreadcrumbBar
                lang={lang}
                currentLabel={getTranslations(lang).navRegister}
                onBackHome={() => handleNavigate('home')}
              />
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <RegistrationForm
                  lang={lang}
                  seasonYear={stats.seasonYear}
                  onSuccessTrack={handleSuccessTrack}
                />
              </Suspense>
            </div>
          )}

          {currentView === 'track' && (
            <div key="track" className="scout-view-enter flex-1 flex flex-col scout-band-ivory">
              <SubPageBreadcrumbBar
                lang={lang}
                currentLabel={getTranslations(lang).navTrack}
                onBackHome={() => handleNavigate('home')}
              />
              <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
                <TrackRequest lang={lang} initialCode={trackCode} />
              </Suspense>
            </div>
          )}

          {currentView === 'admin' && (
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
          </>
          )}
        </main>

        {!adminAppOnly && currentView !== 'admin' && (
          <Suspense fallback={null}>
            <Footer
              lang={lang}
              settings={settings}
              opinionsSummary={opinionsSummary}
              onOpinionsUpdated={setOpinionsSummary}
              showOpinions={currentView === 'home' || currentView === 'organization'}
            />
          </Suspense>
        )}
        <BackToTopButton lang={lang} />
        <OfflineIndicator lang={lang} />
      </div>
    </ErrorBoundary>
  );
}
