import { useEffect, useRef, useState } from 'react';
import {
  GlobeIcon,
  SolidAwardIcon,
  SolidCalendarEventsIcon,
  SolidFilmIcon,
  SolidGridIcon,
  SolidSearchBadgeIcon,
  SolidUserIcon,
  SolidUserPlusIcon,
  SolidUsersIcon,
  Volume2Icon,
  VolumeXIcon,
} from './ScoutIcons';
import { getTranslations } from '../i18n/translations';
import type { Language, PageView } from '../types/scout';
import { isUiSoundEnabled, playClickSound, setUiSoundEnabled } from '../utils/soundEffects';

interface HeaderProps {
  lang: Language;
  activeView: PageView;
  activeSection?: PageView;
  adminAppOnly?: boolean;
  onNavigate: (view: PageView) => void;
  onJumpToSection?: (sectionId: string, fallbackView: PageView) => void;
  onToggleLang: () => void;
}

const SECTION_TARGETS: Partial<Record<PageView, string>> = {
  video: 'activities-video-section',
  organization: 'organization-members-section',
  activities: 'our-activities-section',
  partners: 'partners-section',
};

export function Header({
  lang,
  activeView,
  activeSection,
  adminAppOnly = false,
  onNavigate,
  onJumpToSection,
  onToggleLang,
}: HeaderProps) {
  const t = getTranslations(lang);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isUiSoundEnabled());

  const useFloatingNav = !adminAppOnly && activeView !== 'admin';

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setUiSoundEnabled(next);
    if (next) {
      playClickSound();
    }
  };

  useEffect(() => {
    let rafId = 0;
    let cachedMaxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );

    const measureScrollBounds = () => {
      cachedMaxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      updateScroll();
    };

    const updateScroll = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      setIsScrolled((prev) => {
        const next = scrollTop > 12;
        return prev === next ? prev : next;
      });
      if (progressRef.current) {
        const ratio = Math.min(1, Math.max(0, scrollTop / cachedMaxScroll));
        progressRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };

    const onResize = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measureScrollBounds);
    };

    measureScrollBounds();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (!rafId) rafId = window.requestAnimationFrame(measureScrollBounds);
          })
        : null;
    resizeObserver?.observe(document.body);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [activeView]);

  const navItems: { id: PageView; label: string; icon: typeof SolidGridIcon }[] = [
    { id: 'home', label: t.navHome, icon: SolidGridIcon },
    { id: 'organization', label: t.navOrganization, icon: SolidUsersIcon },
    { id: 'activities', label: lang === 'ar' ? 'الأنشطة' : 'Activités', icon: SolidCalendarEventsIcon },
    { id: 'video', label: t.navVideo, icon: SolidFilmIcon },
    { id: 'partners', label: t.navPartners, icon: SolidAwardIcon },
    { id: 'register', label: t.navRegister, icon: SolidUserPlusIcon },
    { id: 'track', label: t.navTrack, icon: SolidSearchBadgeIcon },
  ];

  // Floating rounded light frosted glass pill navbar pinned smoothly over cover & all scrolled sections
  if (useFloatingNav) {
    const handleNavItemClick = (id: PageView) => {
      const targetSectionId = SECTION_TARGETS[id];
      if (targetSectionId && onJumpToSection) {
        onJumpToSection(targetSectionId, id);
      } else {
        onNavigate(id);
      }
    };

    const effectiveActive = activeView === 'home' && activeSection ? activeSection : activeView;

    return (
      <header className="sticky top-0 z-40 pt-3.5 px-4 -mb-[68px] pointer-events-none no-print">
        <div
          className={`scout-floating-nav ${
            isScrolled ? 'scout-floating-nav-scrolled' : ''
          } pointer-events-auto max-w-[920px] lg:max-w-[1160px] mx-auto h-[54px] rounded-full px-3.5 flex items-center justify-between gap-2.5 text-[#073B70]`}
        >
          {/* Official Emblem & Title */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 text-start shrink-0 group cursor-pointer"
            aria-label={t.brandTitle}
          >
            <img
              src="/assets/aistudio/emblem_osn_opt.webp"
              alt={t.brandTitle}
              width={36}
              height={36}
              referrerPolicy="no-referrer"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="w-9 h-9 rounded-full object-cover bg-white p-0.5 border border-[#E2E8F0] shadow-xs shrink-0 transition-transform duration-300 group-hover:scale-105"
            />
            <div className="flex flex-col leading-tight">
              <span className="font-[var(--font-display)] text-[12.5px] font-extrabold text-[#073B70] whitespace-nowrap">
                {lang === 'ar' ? 'الكشاف الوطني' : 'OSN Scout'}
              </span>
              <span className="text-[10.5px] font-bold text-[#C4550B] whitespace-nowrap">
                {t.brandSubtitle}
              </span>
            </div>
          </button>

          {/* Centered Floating Glass Navigation Links */}
          <nav
            className="flex items-center gap-3.5 text-[12.5px] font-bold text-[#334155]"
            aria-label="Main"
          >
            {navItems.map((item) => {
              const isActive = effectiveActive === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavItemClick(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer ${
                    isActive
                      ? 'text-[#073B70]'
                      : 'text-[#475569] hover:text-[#073B70]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#F47721] transition-all duration-200"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Sound, Lang, Admin */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-sound-toggle="true"
              onClick={handleToggleSound}
              title={
                soundEnabled
                  ? lang === 'ar'
                    ? 'كتم أصوات النقر والدخول'
                    : 'Couper les sons'
                  : lang === 'ar'
                  ? 'تفعيل أصوات النقر والدخول'
                  : 'Activer les sons'
              }
              aria-label={
                soundEnabled
                  ? lang === 'ar'
                    ? 'كتم أصوات النقر والدخول'
                    : 'Couper les sons'
                  : lang === 'ar'
                  ? 'تفعيل أصوات النقر والدخول'
                  : 'Activer les sons'
              }
              className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                soundEnabled
                  ? 'bg-[#F1F5FA] border-[#D7E0EC] text-[#073B70] hover:border-[#F47721] hover:text-[#F47721]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] hover:text-[#073B70]'
              }`}
            >
              {soundEnabled ? (
                <Volume2Icon className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <VolumeXIcon className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={lang === 'ar' ? 'Passer en français' : 'التبديل إلى العربية'}
              className="h-8 px-2.5 rounded-full bg-[#F1F5FA] border border-[#D7E0EC] flex items-center gap-1 text-[11.5px] font-bold text-[#073B70] hover:border-[#F47721] hover:text-[#F47721] transition-all duration-200 whitespace-nowrap cursor-pointer"
            >
              <GlobeIcon className="w-3 h-3 text-[#475569] shrink-0" />
              <span>{t.langSwitch}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('admin')}
              aria-label={t.navAdmin}
              className="h-8 px-3 rounded-full bg-[#F47721] hover:bg-[#E06512] text-white text-[11.5px] font-extrabold inline-flex items-center gap-1 shadow-[0_4px_12px_rgba(244,119,33,0.28)] transition-all duration-200 whitespace-nowrap cursor-pointer"
            >
              <SolidUserIcon className="w-3 h-3 shrink-0" />
              <span>{lang === 'ar' ? 'الإدارة' : 'Admin'}</span>
            </button>
          </div>
          <div
            ref={progressRef}
            aria-hidden="true"
            className="scout-floating-progress"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </header>
    );
  }

  const brandContent = (
    <>
      <img
        src="/assets/aistudio/emblem_osn_opt.webp"
        alt={t.brandTitle}
        width={36}
        height={36}
        referrerPolicy="no-referrer"
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className="w-9 h-9 rounded-full object-cover border border-[var(--scout-border)] shadow-xs shrink-0 bg-white transition-transform duration-300 group-hover:scale-105"
      />
      <div className="flex flex-col min-w-0">
        <span className="scout-brand-title">{t.brandTitle}</span>
        <span className="scout-brand-subtitle">
          {adminAppOnly
            ? lang === 'ar'
              ? 'تطبيق الإدارة وحساب المنخرط'
              : 'Application Administration & Adhérents'
            : t.brandSubtitle}
        </span>
      </div>
    </>
  );

  return (
    <header className={`scout-header ${isScrolled ? 'scout-header-scrolled' : ''}`}>
      <div className="scout-header-stripe" />

      <div className="scout-container scout-header-inner">
        {adminAppOnly ? (
          <div className="flex items-center gap-2.5 text-start min-w-0 shrink">
            {brandContent}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 text-start min-w-0 shrink group rounded-lg cursor-pointer"
            aria-label={t.brandTitle}
          >
            {brandContent}
          </button>
        )}

        {!adminAppOnly && (
          <nav
            className="flex items-center gap-4 text-[13px] font-semibold text-[#073B70]/85"
            aria-label="Main"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group scout-nav-link inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1.5 transition-colors duration-200 cursor-pointer ${
                    isActive
                      ? 'text-[#073B70] scout-nav-link-active'
                      : 'hover:text-[#073B70]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-[#F47721]' : 'text-[#64748B]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-sound-toggle="true"
            onClick={handleToggleSound}
            title={
              soundEnabled
                ? lang === 'ar'
                  ? 'كتم أصوات النقر والدخول'
                  : 'Couper les sons'
                : lang === 'ar'
                ? 'تفعيل أصوات النقر والدخول'
                : 'Activer les sons'
            }
            aria-label={
              soundEnabled
                ? lang === 'ar'
                  ? 'كتم أصوات النقر والدخول'
                  : 'Couper les sons'
                : lang === 'ar'
                ? 'تفعيل أصوات النقر والدخول'
                : 'Activer les sons'
            }
            className={`w-9 h-9 rounded-full border shadow-xs flex items-center justify-center transition-all duration-200 shrink-0 cursor-pointer ${
              soundEnabled
                ? 'bg-white border-[var(--scout-border)] text-[#073B70] hover:border-[#F47721] hover:text-[#F47721]'
                : 'bg-[#F1F5F9] border-slate-300 text-slate-400 hover:text-[#073B70]'
            }`}
          >
            {soundEnabled ? (
              <Volume2Icon className="w-4 h-4 shrink-0" />
            ) : (
              <VolumeXIcon className="w-4 h-4 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label={lang === 'ar' ? 'Passer en français' : 'التبديل إلى العربية'}
            className="min-h-[36px] px-3 rounded-full bg-white border border-[var(--scout-border)] shadow-xs flex items-center gap-1.5 text-[12.5px] font-bold text-[#073B70] hover:border-[#F47721] hover:text-[#F47721] hover:-translate-y-[1px] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GlobeIcon className="w-3.5 h-3.5 text-[#475569] shrink-0" />
            <span>{t.langSwitch}</span>
          </button>

          {!adminAppOnly && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              aria-label={t.navAdmin}
              className={`inline-flex scout-btn min-h-[36px] px-3.5 text-[12.5px] shrink-0 ${
                activeView === 'admin' ? 'scout-btn-primary' : 'scout-btn-navy'
              }`}
            >
              <SolidUserIcon className="w-4 h-4 shrink-0" />
              <span>{t.navAdmin}</span>
            </button>
          )}
        </div>
      </div>

      <div
        ref={progressRef}
        aria-hidden="true"
        className="scout-scroll-progress"
        style={{ transform: 'scaleX(0)' }}
      />
    </header>
  );
}
