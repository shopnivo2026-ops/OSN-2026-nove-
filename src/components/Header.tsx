import { useEffect, useState } from 'react';
import {
  GlobeIcon,
  SolidGridIcon,
  SolidSearchBadgeIcon,
  SolidUserIcon,
  SolidUserPlusIcon,
  Volume2Icon,
  VolumeXIcon,
} from './ScoutIcons';
import { getTranslations } from '../i18n/translations';
import type { Language, PageView } from '../types/scout';
import { isUiSoundEnabled, playClickSound, setUiSoundEnabled } from '../utils/soundEffects';

interface HeaderProps {
  lang: Language;
  activeView: PageView;
  adminAppOnly?: boolean;
  onNavigate: (view: PageView) => void;
  onToggleLang: () => void;
}

export function Header({ lang, activeView, adminAppOnly = false, onNavigate, onToggleLang }: HeaderProps) {
  const t = getTranslations(lang);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isUiSoundEnabled());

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
    const updateScroll = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setIsScrolled(scrollTop > 12);
      setScrollProgress(Math.min(1, Math.max(0, scrollTop / maxScroll)));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [activeView]);

  const navItems: { id: PageView; label: string; icon: typeof SolidGridIcon }[] = [
    { id: 'home', label: t.navHome, icon: SolidGridIcon },
    { id: 'register', label: t.navRegister, icon: SolidUserPlusIcon },
    { id: 'track', label: t.navTrack, icon: SolidSearchBadgeIcon },
  ];

  const brandContent = (
    <>
      <img
        src="/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png"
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
        {/* Brand lockup (non-navigating inside Admin-only installed app) */}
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

        {/* Navigation links (hidden completely inside installed Admin-only app) */}
        {!adminAppOnly && (
          <nav
            className="flex items-center gap-6 text-[13.5px] font-semibold text-[#073B70]/85"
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
                  className={`group scout-nav-link inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1.5 transition-colors duration-200 cursor-pointer ${
                    isActive
                      ? 'text-[#073B70] scout-nav-link-active'
                      : 'hover:text-[#073B70]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-[#334155]' : 'text-[#64748B]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Actions: Sound toggle + Language switch + Admin Space button */}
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

      {/* Slim scroll-linked reading progress indicator */}
      <div
        aria-hidden="true"
        className="scout-scroll-progress"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />
    </header>
  );
}
