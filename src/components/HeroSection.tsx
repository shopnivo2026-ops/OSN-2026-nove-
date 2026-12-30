import { useEffect, useRef } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  SolidAwardIcon,
  SolidCalendarEventsIcon,
  SolidFilmIcon,
  SolidSearchBadgeIcon,
  SolidUserPlusIcon,
  SolidUsersIcon,
} from './ScoutIcons';
import { getTranslations } from '../i18n/translations';
import {
  type DelegationSettings,
  type DelegationStats,
  type Language,
  type PageView,
} from '../types/scout';
import { AnimatedCounter } from './AnimatedCounter';

const ANNIVERSARY_EMBLEM_SRC = '/assets/aistudio/emblem_13_hero_opt.webp';
const OFFICIAL_LOGO_SRC = '/assets/aistudio/emblem_osn_opt.webp';

interface HeroSectionProps {
  lang: Language;
  stats: DelegationStats;
  settings: DelegationSettings;
  heroImageUrl?: string;
  onNavigate: (view: PageView) => void;
  onJumpToSection?: (sectionId: string, fallbackView: PageView) => void;
  onScrollToForm?: () => void;
}

export function HeroSection({
  lang,
  stats,
  onNavigate,
  onJumpToSection,
  onScrollToForm,
}: HeroSectionProps) {
  const t = getTranslations(lang);
  const isRtl = lang === 'ar';
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    let cachedHeight = Math.max(1, node.offsetHeight || window.innerHeight);

    const measureAndUpdate = () => {
      rafId = 0;
      cachedHeight = Math.max(1, node.offsetHeight || window.innerHeight);
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const ratio = Math.min(1, Math.max(0, scrollTop / cachedHeight));
      node.style.setProperty('--hero-parallax', ratio.toFixed(3));
    };

    const updateParallax = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollTop > cachedHeight * 1.15) return;
      const ratio = Math.min(1, Math.max(0, scrollTop / cachedHeight));
      node.style.setProperty('--hero-parallax', ratio.toFixed(3));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateParallax);
    };

    const onResize = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measureAndUpdate);
    };

    measureAndUpdate();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const metrics = [
    {
      id: 'members',
      label: t.statMembers,
      value: stats.membersCount,
      suffix: '+',
      testId: 'counter-members',
    },
    {
      id: 'activities',
      label: t.statActivities,
      value: stats.activitiesCount,
      suffix: '+',
      testId: 'counter-activities',
    },
    {
      id: 'camps',
      label: t.statCamps,
      value: stats.campsCount,
      suffix: '+',
      testId: 'counter-camps',
    },
    {
      id: 'troops',
      label: t.statTroops,
      value: stats.troopsCount,
      suffix: '',
      testId: 'counter-troops',
    },
  ];

  const portalLaunchers: {
    id: PageView;
    sectionId: string;
    title: string;
    icon: typeof SolidUsersIcon;
  }[] = [
    { id: 'video', sectionId: 'activities-video-section', title: t.portalVideoTitle, icon: SolidFilmIcon },
    { id: 'organization', sectionId: 'organization-members-section', title: t.portalOrgTitle, icon: SolidUsersIcon },
    { id: 'activities', sectionId: 'our-activities-section', title: t.portalActTitle, icon: SolidCalendarEventsIcon },
    { id: 'partners', sectionId: 'partners-section', title: t.portalPartnersTitle, icon: SolidAwardIcon },
  ];

  const handleLauncherClick = (sectionId: string, fallbackView: PageView) => {
    if (onJumpToSection) {
      onJumpToSection(sectionId, fallbackView);
    } else {
      onNavigate(fallbackView);
    }
  };

  const DirectionalArrow = isRtl ? ArrowLeftIcon : ArrowRightIcon;

  return (
    <section
      ref={sectionRef}
      id="hero-cover-section"
      aria-label={t.brandTitle}
      className="scout-cover-page relative flex flex-col overflow-hidden"
    >
      {/* Rich Ambient Glass Light Orbs Behind the Full-Page Frosted Glass Surface */}
      <div
        aria-hidden="true"
        className="scout-hero-parallax-bg absolute inset-0 overflow-hidden select-none pointer-events-none"
      >
        <div className="scout-glass-orb-blue absolute -top-24 start-[4%] w-[520px] h-[520px] rounded-full" />
        <div className="scout-glass-orb-peach absolute top-[18%] end-[2%] w-[460px] h-[460px] rounded-full" />
        <div className="scout-glass-orb-blue absolute bottom-[4%] start-[22%] w-[440px] h-[440px] rounded-full opacity-85" />
        <div className="scout-glass-orb-peach absolute bottom-[12%] end-[28%] w-[320px] h-[320px] rounded-full opacity-75" />
      </div>

      {/* Full-Page Edge-to-Edge Frosted Glass Surface Covering the Entire Front Interface */}
      <div className="scout-hero-glass-panel relative z-10 flex-1 w-full flex flex-col justify-between overflow-hidden">
        {/* Centered Cover Content Floating Inside the Full-Page Frosted Glass Layer */}
        <div className="scout-hero-parallax-content relative z-10 flex-1 w-full max-w-5xl mx-auto flex flex-col items-center justify-center text-center px-6 pt-24 pb-6">
          {/* Large Prominent Uncropped 13th Anniversary Emblem Centerpiece with soft animated halo */}
          <div
            className="relative mb-6 scout-enter-scale flex items-center justify-center"
            style={{ animationDelay: '40ms' }}
          >
            <div
              aria-hidden="true"
              className="scout-emblem-halo absolute -inset-6 rounded-full pointer-events-none"
            />
            <div className="scout-emblem-float relative w-[235px] h-[235px] sm:w-[260px] sm:h-[260px] lg:w-[285px] lg:h-[285px] rounded-full bg-white/95 p-2 shadow-[0_22px_54px_rgba(7,59,112,0.16),inset_0_1px_0_rgba(255,255,255,1)] border-[3px] border-white transition-transform duration-500 hover:scale-[1.035]">
              <img
                src={ANNIVERSARY_EMBLEM_SRC}
                alt={
                  lang === 'ar'
                    ? 'شعار الذكرى 13 لمنظمة الكشاف الوطني مندوبية جمعة سحيم 2013 - 2026'
                    : 'Emblème du 13e anniversaire de l’OSN Délégation Jemaat Shaim 2013 - 2026'
                }
                width={285}
                height={285}
                referrerPolicy="no-referrer"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="w-full h-full rounded-full object-contain select-none"
              />
            </div>
            {/* Official OSN Seal tucked proudly on the side rim */}
            <div className="absolute -bottom-1 -end-3 w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full bg-white p-1 border-2 border-white shadow-[0_10px_24px_rgba(7,59,112,0.18)]">
              <img
                src={OFFICIAL_LOGO_SRC}
                alt={t.brandTitle}
                width={74}
                height={74}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
          </div>

          {/* Light Frosted Glass Kicker Pill */}
          <div
            className="scout-cover-pill inline-flex items-center gap-2 rounded-full px-4.5 py-1.5 mb-4 text-[13px] font-bold text-[#073B70] scout-enter-up"
            style={{ animationDelay: '100ms' }}
          >
            <span className="w-2 h-2 rounded-full bg-[#F47721] shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ar'
                ? `التسجيل مفتوح الآن • الموسم الكشفي ${stats.seasonYear}`
                : `Inscriptions ouvertes • Saison scoute ${stats.seasonYear}`}
            </span>
          </div>

          {/* Clean 3-Line Centered Display Title in simple Royal Blue & Scout Orange */}
          <h1 className="font-[var(--font-display)] font-extrabold tracking-tight text-[42px] lg:text-[52px] leading-[1.16] mb-3 max-w-4xl drop-shadow-[0_1px_12px_rgba(255,255,255,0.92)]">
            <span className="scout-hero-line-mask block">
              <span
                className="scout-hero-line-inner text-[#073B70]"
                style={{ animationDelay: '150ms' }}
              >
                {t.brandTitle}
              </span>
            </span>
            <span className="scout-hero-line-mask block">
              <span
                className="scout-hero-line-inner text-[#1E4F87]"
                style={{ animationDelay: '220ms' }}
              >
                {t.brandSubtitle}
              </span>
            </span>
            <span className="scout-hero-line-mask block">
              <span
                className="scout-hero-line-inner text-[#E06512]"
                style={{ animationDelay: '290ms' }}
              >
                {lang === 'ar' ? '13 سنة من العطاء' : '13 ans d’engagement'}
              </span>
            </span>
          </h1>

          {/* Clean Centered Lead Paragraph */}
          <p
            className="text-[15.5px] lg:text-[16.5px] leading-[1.7] text-[#243B53] font-semibold max-w-2xl mb-6 drop-shadow-[0_1px_8px_rgba(255,255,255,0.95)] scout-enter-up"
            style={{ animationDelay: '340ms' }}
          >
            {t.coverDesc}
          </p>

          {/* Side-by-Side Rounded Pill CTAs */}
          <div
            className="flex items-center justify-center gap-3.5 mb-8 scout-enter-up"
            style={{ animationDelay: '390ms' }}
          >
            <button
              type="button"
              onClick={() => (onScrollToForm ? onScrollToForm() : onNavigate('register'))}
              className="group inline-flex items-center gap-2 rounded-full bg-[#F47721] hover:bg-[#E06512] text-white font-[var(--font-display)] font-extrabold text-[15px] px-7.5 py-3.5 shadow-[0_10px_24px_rgba(244,119,33,0.3)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
            >
              <SolidUserPlusIcon className="w-4.5 h-4.5 shrink-0" />
              <span>{lang === 'ar' ? 'سجّل الآن' : 'S’inscrire'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="group inline-flex items-center gap-2 rounded-full bg-white/88 hover:bg-white backdrop-blur-md border border-[#073B70]/22 text-[#073B70] font-[var(--font-display)] font-bold text-[15px] px-7 py-3.5 shadow-[0_6px_18px_rgba(7,59,112,0.08)] hover:-translate-y-0.5 hover:border-[#F47721] transition-all duration-200 cursor-pointer"
            >
              <SolidSearchBadgeIcon className="w-4.5 h-4.5 shrink-0 text-[#073B70]" />
              <span>{t.ctaTrack}</span>
            </button>
          </div>

          {/* Frosted Glass "أرقام تتحدث عن نفسها" Showcase — One Coordinated Elegant Animation */}
          <div
            className="scout-hero-glass-metrics w-full max-w-3xl px-4 sm:px-6 pt-4 pb-5 scout-stat-enter"
            style={{ animationDelay: '380ms' }}
            aria-label={lang === 'ar' ? 'أرقام تتحدث عن نفسها' : 'Des chiffres qui parlent d’eux-mêmes'}
          >
            <div className="flex items-center justify-center gap-3 mb-3.5">
              <span className="h-px w-10 bg-[#073B70]/22" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[12.5px] font-extrabold text-[#C4550B]">
                {lang === 'ar' ? 'أرقام تتحدث عن نفسها' : 'Des chiffres qui parlent'}
              </span>
              <span className="h-px w-10 bg-[#073B70]/22" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-4 items-center">
              {metrics.map((metric, idx) => (
                <div
                  key={metric.id}
                  className={`scout-stat-enter flex flex-col items-center text-center px-2 sm:px-3 ${
                    idx > 0 ? 'border-s border-[#073B70]/12' : ''
                  }`}
                  style={{ animationDelay: `${460 + idx * 120}ms` }}
                >
                  <span className="font-[var(--font-display)] text-[32px] sm:text-[38px] lg:text-[42px] font-extrabold leading-none text-[#073B70] tabular-nums tracking-tight">
                    <AnimatedCounter
                      target={metric.value}
                      suffix={metric.suffix}
                      durationMs={1550}
                      delayMs={460 + idx * 120}
                      autoStart={true}
                      testId={metric.testId}
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className={`scout-stat-bar h-[2.5px] w-8 rounded-full mt-2 mb-1.5 ${
                      idx % 2 === 0 ? 'bg-[#F47721]' : 'bg-[#073B70]/60'
                    }`}
                    style={{ animationDelay: `${620 + idx * 120}ms` }}
                  />
                  <span className="text-[12.5px] sm:text-[13px] font-bold text-[#334155] whitespace-nowrap">
                    {metric.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Subtle Bottom Light Glass Pills Smoothly Scrolling to Each Section Below */}
        <div className="relative z-10 pb-5 px-6 flex flex-col items-center gap-3">
          <div
            className="flex flex-wrap items-center justify-center gap-2.5 scout-enter-up"
            style={{ animationDelay: '500ms' }}
            role="navigation"
            aria-label={lang === 'ar' ? 'أقسام المنصة' : 'Sections du portail'}
          >
            {portalLaunchers.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLauncherClick(item.sectionId, item.id)}
                  className="group scout-cover-dock-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13.5px] font-bold text-[#073B70] cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-[#F47721] shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  <span>{item.title}</span>
                  <DirectionalArrow className="w-3.5 h-3.5 text-[#073B70]/60 group-hover:text-[#F47721] scout-arrow-nudge" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleLauncherClick('activities-video-section', 'video')}
            aria-label={lang === 'ar' ? 'استكشف أقسام المنصة' : 'Découvrir les sections'}
            className="scout-scroll-cue inline-flex flex-col items-center gap-0.5 text-[11.5px] font-bold text-[#073B70]/80 hover:text-[#F47721] transition-colors cursor-pointer"
          >
            <span>{lang === 'ar' ? 'تصفّح أقسام المنصة' : 'Explorer les sections'}</span>
            <ChevronDownIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
