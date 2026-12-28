import { useState } from 'react';
import { createPortal } from 'react-dom';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/scout';
import { CloseIcon, DownloadIcon } from './ScoutIcons';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'default' | 'compact' | 'sidebar';
  collapsed?: boolean;
  className?: string;
}

export function PWAInstallButton({
  lang,
  variant = 'default',
  collapsed = false,
  className = '',
}: PWAInstallButtonProps) {
  const isAr = lang === 'ar';
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide when already launched as an installed standalone app
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await promptInstall();
      return;
    }
    setShowGuide(true);
  };

  const buttonLabel = isAr ? 'تحميل تطبيق الإدارة' : "Installer l'app";

  const buttonClasses =
    variant === 'sidebar'
      ? `w-full min-h-[38px] rounded-lg border border-[#F47721]/30 bg-[#FFF4EC] text-[#C4550B] hover:bg-[#FFE8D6] text-[12px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
          collapsed ? 'px-2' : 'px-3'
        } ${className}`
      : variant === 'compact'
      ? `scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px] border-[#F47721]/40 text-[#C4550B] hover:bg-[#FFF4EC] ${className}`
      : `scout-btn bg-[#F47721] hover:bg-[#DC6312] text-white min-h-[38px] px-3.5 text-[12.5px] ${className}`;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        data-testid="pwa-install-btn"
        title={collapsed ? buttonLabel : undefined}
        className={buttonClasses}
      >
        <DownloadIcon className="w-4 h-4 shrink-0" />
        {!collapsed && <span className="truncate">{buttonLabel}</span>}
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'تثبيت تطبيق الإدارة' : "Installer l'application admin"}
          >
            <div className="bg-white border border-[var(--scout-border)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="OSN"
                    className="w-11 h-11 rounded-xl border border-[var(--scout-border)] shrink-0"
                  />
                  <div>
                    <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
                      {isAr ? 'تثبيت تطبيق إدارة الكشاف' : "Installer l'app d'administration"}
                    </h3>
                    <p className="text-[12px] text-[var(--scout-text-muted)]">
                      {isAr ? 'يفتح مباشرة على لوحة الإدارة' : 'Accès direct à l’espace admin'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label={isAr ? 'إغلاق' : 'Fermer'}
                  className="w-8 h-8 rounded-full border border-[var(--scout-border)] flex items-center justify-center text-[#52657A] hover:text-[#073B70] cursor-pointer"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="text-[13.5px] text-[#243B53] space-y-2.5 leading-relaxed list-decimal list-inside">
                  <li>
                    {isAr
                      ? 'اضغط على زر المشاركة (Share) أسفل متصفح Safari.'
                      : 'Appuyez sur le bouton Partager en bas de Safari.'}
                  </li>
                  <li>
                    {isAr
                      ? 'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).'
                      : 'Sélectionnez « Sur l’écran d’accueil ».'}
                  </li>
                  <li>
                    {isAr
                      ? 'اضغط «إضافة» وسيظهر التطبيق بأيقونة الكشاف على هاتفك.'
                      : 'Appuyez sur « Ajouter » pour installer l’application.'}
                  </li>
                </ol>
              ) : (
                <ol className="text-[13.5px] text-[#243B53] space-y-2.5 leading-relaxed list-decimal list-inside">
                  <li>
                    {isAr
                      ? 'افتح قائمة المتصفح (النقاط الثلاث أعلى الشاشة).'
                      : 'Ouvrez le menu du navigateur (⋮ en haut).'}
                  </li>
                  <li>
                    {isAr
                      ? 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'
                      : 'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'}
                  </li>
                  <li>
                    {isAr
                      ? 'بعد التثبيت سيُفتح التطبيق مباشرة على فضاء الإدارة دون شريط المتصفح.'
                      : 'Une fois installée, l’app s’ouvrira directement sur l’administration.'}
                  </li>
                </ol>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="scout-btn scout-btn-navy min-h-[38px] px-5"
                >
                  {isAr ? 'حسناً' : 'Compris'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
