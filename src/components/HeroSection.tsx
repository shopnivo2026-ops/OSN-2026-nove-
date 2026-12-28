import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  FacebookIcon,
  InstagramIcon,
  PhoneIcon,
  SolidHikerFlagIcon,
  SolidSearchBadgeIcon,
  SolidTentIcon,
  SolidTroopFlagIcon,
  SolidUserPlusIcon,
  SolidUsersIcon,
  WhatsAppIcon,
} from './ScoutIcons';
import { getTranslations } from '../i18n/translations';
import {
  DEFAULT_SITE_IMAGES,
  type DelegationSettings,
  type DelegationStats,
  type Language,
  type PageView,
} from '../types/scout';
import { buildWhatsAppUrl } from '../utils/portalHelpers';
import { AnimatedCounter } from './AnimatedCounter';

interface HeroSectionProps {
  lang: Language;
  stats: DelegationStats;
  settings: DelegationSettings;
  heroImageUrl?: string;
  onNavigate: (view: PageView) => void;
  onScrollToForm?: () => void;
}

export function HeroSection({
  lang,
  stats,
  settings,
  heroImageUrl,
  onNavigate,
  onScrollToForm,
}: HeroSectionProps) {
  const t = getTranslations(lang);
  const isRtl = lang === 'ar';
  const sectionRef = useRef<HTMLElement>(null);

  // Smooth scroll-linked parallax using CSS custom property (zero React re-renders)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    const updateParallax = () => {
      rafId = 0;
      const height = Math.max(1, el.offsetHeight);
      const rect = el.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -rect.top / height));
      el.style.setProperty('--hero-parallax', progress.toFixed(4));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleStatPointerMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
  };

  const statCards = [
    {
      id: 'members',
      label: t.statMembers,
      sub: t.statMembersSub,
      value: stats.membersCount,
      suffix: '+',
      icon: SolidUsersIcon,
      accent: 'text-[#F47721]',
      iconBg: 'bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]',
      testId: 'counter-members',
    },
    {
      id: 'activities',
      label: t.statActivities,
      sub: t.statActivitiesSub,
      value: stats.activitiesCount,
      suffix: '+',
      icon: SolidHikerFlagIcon,
      accent: 'text-[#073B70]',
      iconBg: 'bg-[#EEF2F6] text-[#334155] border border-[#CBD5E1]',
      testId: 'counter-activities',
    },
    {
      id: 'camps',
      label: t.statCamps,
      sub: t.statCampsSub,
      value: stats.campsCount,
      suffix: '+',
      icon: SolidTentIcon,
      accent: 'text-[#F47721]',
      iconBg: 'bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]',
      testId: 'counter-camps',
    },
    {
      id: 'troops',
      label: t.statTroops,
      sub: t.statTroopsSub,
      value: stats.troopsCount,
      suffix: '',
      icon: SolidTroopFlagIcon,
      accent: 'text-[#073B70]',
      iconBg: 'bg-[#EEF2F6] text-[#334155] border border-[#CBD5E1]',
      testId: 'counter-troops',
    },
  ];

  const socialLinks = [
    {
      id: 'instagram',
      label: 'Instagram',
      href: settings.instagramUrl || 'https://instagram.com',
      icon: InstagramIcon,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: buildWhatsAppUrl(
        settings.whatsapp,
        lang === 'ar'
          ? 'مرحباً، أود الاستفسار حول التسجيل في منظمة الكشاف الوطني — مندوبية جمعة سحيم.'
          : 'Bonjour, je souhaite me renseigner sur l’inscription à l’OSN Jemaat Shaim.'
      ),
      icon: WhatsAppIcon,
    },
    {
      id: 'phone',
      label: 'Phone',
      href: `tel:${settings.phone.replace(/\s+/g, '')}`,
      icon: PhoneIcon,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: settings.facebookUrl || 'https://facebook.com',
      icon: FacebookIcon,
    },
  ];

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden bg-[#F3F6FA]"
    >
      {/* Full-bleed scout photograph with calm Ken Burns & scroll parallax */}
      <div className="absolute inset-0 overflow-hidden scout-hero-parallax-bg">
        <img
          src={heroImageUrl || DEFAULT_SITE_IMAGES.heroImageUrl}
          alt={t.brandTitle}
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onError={(e) => {
            if (e.currentTarget.src !== window.location.origin + DEFAULT_SITE_IMAGES.heroImageUrl) {
              e.currentTarget.src = DEFAULT_SITE_IMAGES.heroImageUrl;
            }
          }}
          className="w-full h-full object-cover object-center opacity-85 scout-hero-bg-float"
        />
        <div className="scout-hero-overlay" />
        <div className="absolute inset-0 zellij-pattern opacity-[0.03] pointer-events-none" />
      </div>

      {/* Subtle breathing corner geometric accents at page edges */}
      <div className="scout-edge-accent scout-edge-accent-top" aria-hidden="true" />
      <div className="scout-edge-accent scout-edge-accent-bottom" aria-hidden="true" />

      <div className="relative z-10 max-w-5xl mx-auto px-6 pt-7 pb-16 sm:pb-20 flex flex-col items-center text-center scout-hero-parallax-content">
        {/* Official Moroccan Scout Emblem with dignified counter-rotating compass halo */}
        <div className="mb-4 scout-enter-scale" style={{ animationDelay: '40ms' }}>
          <div className="relative w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center mx-auto">
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full pointer-events-none scout-emblem-orbit"
            >
              <circle
                cx="60"
                cy="60"
                r="55"
                fill="none"
                stroke="rgba(7, 59, 112, 0.24)"
                strokeWidth="1.2"
                strokeDasharray="10 14 3 14"
              />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full pointer-events-none scout-emblem-orbit-rev"
            >
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="rgba(244, 119, 33, 0.34)"
                strokeWidth="1.1"
                strokeDasharray="24 42"
                strokeLinecap="round"
              />
            </svg>
            <div className="scout-logo-shine w-30 h-30 sm:w-34 sm:h-34 rounded-full bg-white p-1.5 shadow-[0_14px_34px_rgba(7,59,112,0.2)] border-[3px] border-[#F47721]/70 transition-transform duration-500 hover:scale-105">
              <img
                src="/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png"
                alt={t.brandTitle}
                width={136}
                height={136}
                referrerPolicy="no-referrer"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Kicker */}
        <p className="scout-hero-kicker mb-1.5 scout-enter-up" style={{ animationDelay: '110ms' }}>
          {t.heroKicker} {stats.seasonYear}
        </p>

        {/* Main Hero Title with editorial line-by-line mask reveal */}
        <h1 className="scout-hero-title mb-2 max-w-4xl">
          <span className="scout-hero-line-mask">
            <span
              className="scout-hero-line-inner text-[#073B70]"
              style={{ animationDelay: '170ms' }}
            >
              {t.heroTitleLead}
            </span>
          </span>{' '}
          <span className="scout-hero-line-mask">
            <span
              className="scout-hero-line-inner text-[#F47721]"
              style={{ animationDelay: '270ms' }}
            >
              {t.heroTitleAccent}
            </span>
          </span>
        </h1>

        {/* Subtitle */}
        <p className="scout-hero-subtitle mb-3 max-w-3xl scout-enter-up" style={{ animationDelay: '320ms' }}>
          {t.heroSubtitle}
        </p>

        {/* Compact Contact & Social Bar */}
        <div
          className="inline-flex items-center justify-center gap-2.5 px-4 py-1.5 rounded-full bg-white/95 border border-[var(--scout-border-subtle)] shadow-[var(--shadow-xs)] mb-4 scout-enter-up"
          style={{ animationDelay: '380ms' }}
        >
          <span className="font-[var(--font-display)] text-[0.82rem] font-bold text-[#C4550B] whitespace-nowrap">
            {t.contactUsLabel}
          </span>
          <div className="flex items-center gap-1.5">
            {socialLinks.map(({ id, label, href, icon: Icon }) => (
              <a
                key={id}
                href={href}
                target={href.startsWith('http') ? '_blank' : undefined}
                rel={href.startsWith('http') ? 'noreferrer' : undefined}
                aria-label={label}
                className="w-7.5 h-7.5 rounded-md bg-[#073B70] text-white flex items-center justify-center hover:bg-[#F47721] hover:-translate-y-0.5 hover:scale-105 active:scale-95 transition-all duration-200"
              >
                <Icon className="w-3.5 h-3.5" />
              </a>
            ))}
          </div>
        </div>

        {/* Hero Description */}
        <p className="scout-hero-desc max-w-xl mb-5 px-1 scout-enter-up" style={{ animationDelay: '430ms' }}>
          {t.heroDescription}
        </p>

        {/* Desktop Side-by-Side CTAs */}
        <div
          className="flex flex-row items-center justify-center gap-3 mb-7 scout-enter-up"
          style={{ animationDelay: '480ms' }}
        >
          <button
            type="button"
            onClick={() => (onScrollToForm ? onScrollToForm() : onNavigate('register'))}
            className="group scout-btn scout-btn-primary min-w-[205px] px-5 text-[13px] leading-tight"
          >
            <SolidUserPlusIcon className="w-4.5 h-4.5 shrink-0" />
            <span className="whitespace-nowrap">{t.ctaRegister}</span>
            {isRtl ? (
              <ArrowLeftIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
            ) : (
              <ArrowRightIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="group scout-btn scout-btn-outline min-w-[165px] px-5 text-[13px] leading-tight"
          >
            <SolidSearchBadgeIcon className="w-4 h-4 text-[#475569] shrink-0 transition-transform duration-300 group-hover:scale-110" />
            <span className="whitespace-nowrap">{t.ctaTrack}</span>
          </button>
        </div>

        {/* 4 Circular Stat Badges: Always 4 equal desktop columns */}
        <div
          className="scout-stats-grid"
          aria-label={lang === 'ar' ? 'إحصائيات المندوبية' : 'Statistiques de la délégation'}
        >
          {statCards.map((card, index) => {
            const Icon = card.icon;
            const isOrange = card.id === 'members' || card.id === 'camps';
            const ringClass = isOrange ? 'scout-stat-card-orange' : 'scout-stat-card-navy';
            return (
              <div
                key={card.id}
                onMouseMove={handleStatPointerMove}
                className={`scout-stat-card ${ringClass} scout-enter-scale`}
                style={{ animationDelay: `${540 + index * 95}ms` }}
              >
                <div
                  className={`scout-stat-icon w-10.5 h-10.5 rounded-full flex items-center justify-center mb-1.5 shrink-0 ${card.iconBg}`}
                >
                  <Icon className="w-5.5 h-5.5" />
                </div>
                <div className={`scout-stat-value mb-0.5 ${card.accent}`}>
                  <AnimatedCounter
                    target={card.value}
                    suffix={card.suffix}
                    durationMs={1500}
                    autoStart={true}
                    testId={card.testId}
                  />
                </div>
                <h2 className="scout-stat-label px-2 leading-tight">{card.label}</h2>
                <p className="scout-stat-sub mt-0.5 px-3 font-medium leading-tight">{card.sub}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Prominent curved wave dividing line right UNDER the 4 stat cards */}
      <div
        aria-hidden="true"
        data-testid="hero-stats-divider"
        className="absolute bottom-[-1px] inset-x-0 z-20 w-full h-12 sm:h-15 md:h-17 pointer-events-none select-none overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="w-full h-full block"
        >
          <defs>
            <linearGradient id="heroBottomCurveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#073B70" />
              <stop offset="22%" stopColor="#F47721" />
              <stop offset="50%" stopColor="#F47721" />
              <stop offset="78%" stopColor="#F47721" />
              <stop offset="100%" stopColor="#073B70" />
            </linearGradient>
          </defs>
          {/* Seamless wave surface matching the top of the news section */}
          <path
            d="M0,58 Q720,4 1440,58 L1440,74 L0,74 Z"
            fill="#FCFDFF"
          />
          {/* Subtle upper whisper line drawn smoothly */}
          <path
            d="M0,50 Q720,-4 1440,50"
            fill="none"
            pathLength={1}
            stroke="rgba(7, 59, 112, 0.16)"
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
            className="scout-curve-draw-soft"
          />
          {/* Prominent crisp curved line directly under the cards */}
          <path
            d="M0,58 Q720,4 1440,58"
            fill="none"
            pathLength={1}
            stroke="url(#heroBottomCurveStroke)"
            strokeWidth="3.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="scout-curve-draw"
          />
          {/* Animated subtle glowing highlight gliding along the curve */}
          <path
            d="M0,58 Q720,4 1440,58"
            fill="none"
            pathLength={1}
            stroke="rgba(255, 255, 255, 0.84)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="scout-curve-shimmer"
          />
        </svg>
      </div>
    </section>
  );
}
