import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/scout';
import { CloseIcon, DownloadIcon, SolidGridIcon } from './ScoutIcons';

interface PWAInstallButtonProps {
  lang: Language;
  mode?: 'admin' | 'platform';
  variant?: 'default' | 'compact' | 'sidebar' | 'footer';
  collapsed?: boolean;
  className?: string;
}

export function PWAInstallButton({
  lang,
  mode = 'admin',
  variant = 'default',
  collapsed = false,
  className = '',
}: PWAInstallButtonProps) {
  const isAr = lang === 'ar';
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // When redirected from public view to /admin?prompt_install=1 so the
  // browser loads admin-manifest.webmanifest fresh, open the focused install confirm dialog.
  useEffect(() => {
    if (typeof window === 'undefined' || mode !== 'admin') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('prompt_install') === '1') {
      params.delete('prompt_install');
      const cleanQuery = params.toString();
      const nextUrl = cleanQuery ? `${window.location.pathname}?${cleanQuery}` : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
      setShowGuide(true);
    }
  }, [mode]);

  // Hide when already launched as an installed standalone app
  if (isInstalled) return null;

  const isPlatformMode = mode === 'platform';

  const isCorrectEntryForMode = () => {
    if (typeof window === 'undefined') return true;
    const pathname = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const params = new URLSearchParams(window.location.search);
    const isOnAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');
    const hasAdminFlag = isOnAdminPath || params.get('app') === 'admin' || params.get('view') === 'admin';
    if (isPlatformMode) {
      return !hasAdminFlag;
    }
    return isOnAdminPath;
  };

  const handleClick = async () => {
    if (typeof window !== 'undefined' && !isCorrectEntryForMode()) {
      if (isPlatformMode) {
        return;
      }
      window.location.assign('/admin?prompt_install=1');
      return;
    }

    if (isInstallable) {
      await promptInstall();
      return;
    }
    setShowGuide(true);
  };

  const handleGuideConfirmInstall = async () => {
    if (isInstallable) {
      await promptInstall();
      setShowGuide(false);
      return;
    }
    setShowGuide(false);
  };

  const buttonLabel = isPlatformMode
    ? isAr
      ? 'إضافة إلى الشاشة'
      : "Ajouter à l'écran"
    : isAr
    ? 'تحميل تطبيق الإدارة'
    : "Installer l'app";

  const buttonClasses =
    variant === 'sidebar'
      ? `w-full min-h-[38px] rounded-lg border border-[#F47721]/30 bg-[#FFF4EC] text-[#C4550B] hover:bg-[#FFE8D6] text-[12px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
          collapsed ? 'px-2' : 'px-3'
        } ${className}`
      : variant === 'footer'
      ? `group min-h-[38px] px-4 rounded-full bg-white/75 hover:bg-[#F47721] border border-[#073B70]/15 hover:border-[#F47721] text-[#073B70] hover:text-white inline-flex items-center gap-2 text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer shadow-xs ${className}`
      : variant === 'compact'
      ? `scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px] border-[#F47721]/40 text-[#C4550B] hover:bg-[#FFF4EC] ${className}`
      : `scout-btn bg-[#F47721] hover:bg-[#DC6312] text-white min-h-[38px] px-3.5 text-[12.5px] ${className}`;

  const ButtonIcon = isPlatformMode ? SolidGridIcon : DownloadIcon;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        data-testid={isPlatformMode ? 'pwa-platform-home-btn' : 'pwa-install-btn'}
        title={collapsed ? buttonLabel : undefined}
        className={buttonClasses}
      >
        <ButtonIcon className={`w-4 h-4 shrink-0 ${variant === 'footer' ? 'text-[#F47721] group-hover:text-white' : ''}`} />
        {!collapsed && <span className="truncate">{buttonLabel}</span>}
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={
              isPlatformMode
                ? isAr
                  ? 'إضافة المنصة إلى الشاشة الرئيسية'
                  : "Ajouter le portail à l'écran d'accueil"
                : isAr
                ? 'تثبيت تطبيق الإدارة'
                : "Installer l'application admin"
            }
          >
            <div className="bg-white border border-[var(--scout-border)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="OSN"
                    className="w-12 h-12 rounded-full bg-[#F3F6FA] p-0.5 border border-[var(--scout-border)] shrink-0 object-contain"
                  />
                  <div>
                    <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
                      {isPlatformMode
                        ? isAr
                          ? 'إضافة المنصة الكاملة إلى الشاشة'
                          : "Ajouter le portail complet à l'écran"
                        : isAr
                        ? 'تنزيل وتثبيت تطبيق الإدارة'
                        : "Télécharger l'app d'administration"}
                    </h3>
                    <p className="text-[12px] text-[var(--scout-text-muted)]">
                      {isPlatformMode
                        ? isAr
                          ? 'يفتح المنصة الكاملة بجميع أقسامها (الرئيسية، التسجيل، التتبع، والإدارة)'
                          : 'Ouvre tout le portail (Accueil, Inscription, Suivi & Administration)'
                        : isAr
                        ? 'تطبيق مستقل خاص ببوابة الإدارة والمنخرطين فقط'
                        : 'Application dédiée uniquement à l’Administration & Adhérents'}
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

              {isInstallable ? (
                <div className="space-y-3">
                  <p className="text-[13.5px] text-[#243B53] leading-relaxed">
                    {isPlatformMode
                      ? isAr
                        ? 'اضغط على الزر أسفله لإضافة المنصة كاملة إلى شاشة هاتفك أو حاسوبك.'
                        : 'Cliquez ci-dessous pour ajouter la plateforme complète à votre écran.'
                      : isAr
                      ? 'اضغط على الزر أسفله لتنزيل تطبيق الإدارة والمنخرطين مباشرة على جهازك.'
                      : "Cliquez ci-dessous pour installer l'application Administration sur votre appareil."}
                  </p>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowGuide(false)}
                      className="scout-btn scout-btn-outline min-h-[38px] px-4"
                    >
                      {isAr ? 'إلغاء' : 'Annuler'}
                    </button>
                    <button
                      type="button"
                      onClick={handleGuideConfirmInstall}
                      className="scout-btn scout-btn-primary min-h-[38px] px-5"
                    >
                      <ButtonIcon className="w-4 h-4 shrink-0" />
                      <span>
                        {isPlatformMode
                          ? isAr
                            ? 'إضافة المنصة الآن'
                            : 'Ajouter maintenant'
                          : isAr
                          ? 'تثبيت تطبيق الإدارة'
                          : "Installer l'app"}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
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
                        {isPlatformMode
                          ? isAr
                            ? 'اضغط «إضافة» وسيتم فتح المنصة الكاملة مباشرة من الشاشة الرئيسية.'
                            : 'Appuyez sur « Ajouter » pour ouvrir tout le portail depuis l’écran d’accueil.'
                          : isAr
                          ? 'اضغط «إضافة» وسيظهر تطبيق الإدارة بأيقونة الكشاف على هاتفك.'
                          : 'Appuyez sur « Ajouter » pour installer l’application Admin.'}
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
                          ? isPlatformMode
                            ? 'اختر «إضافة إلى الشاشة الرئيسية» لإضافة المنصة كاملة.'
                            : 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» لتثبيت تطبيق الإدارة.'
                          : isPlatformMode
                          ? 'Choisissez « Ajouter à l’écran d’accueil » pour la plateforme complète.'
                          : 'Choisissez « Installer l’application » pour installer l’app d’administration.'}
                      </li>
                      <li>
                        {isPlatformMode
                          ? isAr
                            ? 'بعد الإضافة ستفتح أيقونة الشاشة الرئيسية كافة صفحات المنصة.'
                            : 'L’icône ouvrira directement la plateforme complète.'
                          : isAr
                          ? 'بعد التثبيت سيُفتح التطبيق مباشرة على فضاء الإدارة والمنخرطين دون شريط المتصفح.'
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
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
