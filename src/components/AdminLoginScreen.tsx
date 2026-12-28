import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { getTranslations } from '../i18n/translations';
import {
  adminLoginWithCredentials,
  fetchAdminSetupStatus,
  setupInitialAdminPassword,
} from '../services/scoutService';
import type { Language } from '../types/scout';
import {
  stripInvisibleMarks,
  validateInitialPasswordSetup,
} from '../utils/adminSetup';
import { PWAInstallButton } from './PWAInstallButton';
import { ScoutAlert } from './ScoutAlert';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  SpinnerIcon,
  UserIcon,
} from './ScoutIcons';

interface AdminLoginScreenProps {
  lang: Language;
  initialNotice?: string | null;
  onLoginSuccess?: (username: string) => void;
}

export function AdminLoginScreen({
  lang,
  initialNotice = null,
  onLoginSuccess,
}: AdminLoginScreenProps) {
  const t = getTranslations(lang);
  const isRtl = lang === 'ar';

  const [checkingSetup, setCheckingSetup] = useState(true);
  const [requiresInitialSetup, setRequiresInitialSetup] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(initialNotice);

  useEffect(() => {
    if (initialNotice) {
      setInfoMsg(initialNotice);
    }
  }, [initialNotice]);

  useEffect(() => {
    let active = true;
    fetchAdminSetupStatus().then(({ requiresInitialSetup: needed }) => {
      if (!active) return;
      setRequiresInitialSetup(needed);
      if (needed) {
        setUsername('admin');
      }
      setCheckingSetup(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const validation = validateInitialPasswordSetup({
      username: username || 'admin',
      password,
      confirmPassword,
    });

    if (!validation.ok) {
      if (validation.errorCode === 'INVALID_USERNAME') {
        setErrorMsg(
          lang === 'ar'
            ? 'يرجى إدخال اسم مستخدم صحيح بدون فراغات (حرفان على الأقل).'
            : "Veuillez saisir un nom d'utilisateur valide sans espaces."
        );
      } else if (validation.errorCode === 'PASSWORD_TOO_SHORT') {
        setErrorMsg(
          lang === 'ar'
            ? 'كلمة المرور الجديدة يجب أن تتكون من 6 أحرف أو أرقام على الأقل.'
            : 'Le nouveau mot de passe doit contenir au moins 6 caractères.'
        );
      } else if (validation.errorCode === 'PASSWORD_TOO_LONG') {
        setErrorMsg(
          lang === 'ar'
            ? 'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً).'
            : 'Le mot de passe est trop long (max 128 caractères).'
        );
      } else {
        setErrorMsg(
          lang === 'ar'
            ? 'كلمتا المرور غير متطابقتين. يرجى التأكد والمحاولة مجدداً.'
            : 'Les deux mots de passe ne correspondent pas.'
        );
      }
      return;
    }

    setLoading(true);
    try {
      const admin = await setupInitialAdminPassword(
        validation.username,
        validation.password,
        validation.password
      );
      onLoginSuccess?.(admin.username);
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (status === 409) {
        setRequiresInitialSetup(false);
        setPassword('');
        setConfirmPassword('');
        setInfoMsg(
          lang === 'ar'
            ? 'تم تعيين كلمة المرور مسبقاً وحفظها في قاعدة البيانات. يمكنك تسجيل الدخول الآن.'
            : 'Le mot de passe a déjà été configuré. Vous pouvez maintenant vous connecter.'
        );
      } else if (status === 429) {
        setErrorMsg(
          lang === 'ar'
            ? 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. يرجى المحاولة لاحقاً.'
            : 'Trop de tentatives. Veuillez réessayer plus tard.'
        );
      } else {
        setErrorMsg(
          lang === 'ar'
            ? 'تعذر حفظ كلمة المرور حالياً. يرجى المحاولة مجدداً.'
            : 'Impossible d’enregistrer le mot de passe pour le moment.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const trimmedUser = stripInvisibleMarks(username).trim();
    const cleanPassword = stripInvisibleMarks(password);
    if (!trimmedUser || !cleanPassword) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال اسم المستخدم وكلمة المرور.'
          : "Veuillez saisir votre nom d'utilisateur et votre mot de passe."
      );
      return;
    }

    setLoading(true);
    try {
      const admin = await adminLoginWithCredentials(trimmedUser, cleanPassword);
      onLoginSuccess?.(admin.username);
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (status === 429) {
        setErrorMsg(
          lang === 'ar'
            ? 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. يرجى المحاولة لاحقاً.'
            : 'Trop de tentatives. Veuillez réessayer plus tard.'
        );
      } else if (status === 503) {
        setRequiresInitialSetup(true);
        setUsername(trimmedUser || 'admin');
        setPassword('');
        setConfirmPassword('');
        setInfoMsg(
          lang === 'ar'
            ? 'لم يتم تعيين كلمة مرور الإدارة بعد. قم بتعيينها الآن لمرة واحدة ليتم حفظها في قاعدة البيانات.'
            : 'Aucun mot de passe administrateur n’est encore défini. Définissez-le une seule fois ci-dessous.'
        );
      } else if (status === 401) {
        setErrorMsg(
          lang === 'ar'
            ? 'اسم المستخدم أو كلمة المرور غير صحيحة.'
            : "Nom d'utilisateur ou mot de passe incorrect."
        );
      } else {
        setErrorMsg(
          lang === 'ar'
            ? 'تعذر تسجيل الدخول حالياً. تحقق من الاتصال وحاول مجدداً.'
            : 'Connexion impossible pour le moment. Réessayez.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="scout-section-canvas py-12 min-h-[calc(100dvh-90px)] flex items-center justify-center px-5">
      <div className="absolute inset-0 zellij-pattern opacity-[0.025] pointer-events-none" />
      <div className="scout-edge-accent scout-edge-accent-top" aria-hidden="true" />
      <div className="scout-edge-accent scout-edge-accent-bottom" aria-hidden="true" />

      <div className="relative z-10 scout-card w-full max-w-[400px]">
        <div className="scout-accent-bar" />

        {/* Clean compact identity header */}
        <div className="px-6 py-4 border-b border-[var(--scout-border-subtle)] flex items-center gap-2.5">
          <img
            src="/assets/aistudio/emblem_osn_opt.webp"
            alt={t.brandTitle}
            width={44}
            height={44}
            referrerPolicy="no-referrer"
            decoding="async"
            className="w-11 h-11 rounded-full object-cover border border-[var(--scout-border)] shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-[var(--font-display)] font-extrabold text-[1.2rem] text-[#073B70] leading-tight">
              {requiresInitialSetup
                ? lang === 'ar'
                  ? 'إنشاء حساب إدارة جديد'
                  : 'Créer le compte administrateur'
                : t.adminTitle}
            </h1>
            <p className="text-[12px] text-[var(--scout-text-muted)] mt-0.5 truncate">
              {t.brandTitle} — {t.brandSubtitle}
            </p>
          </div>
        </div>

        {checkingSetup ? (
          <div className="p-8 flex items-center justify-center gap-2 text-[13.5px] text-[var(--scout-text-muted)]">
            <SpinnerIcon className="w-4 h-4 animate-spin text-[#073B70]" />
            <span>
              {lang === 'ar' ? 'جاري التحقق من حالة الحساب...' : 'Vérification du compte...'}
            </span>
          </div>
        ) : requiresInitialSetup ? (
          <form onSubmit={handleSetupSubmit} className="p-6 space-y-3.5" noValidate>
            <div className="rounded-xl bg-[#F3F7FC] border border-[#D4E2F4] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#073B70]">
              {lang === 'ar'
                ? 'مرحباً بك: تم تصفير الإدارة، يرجى إنشاء حساب إدارة جديد الآن (اسم المستخدم وكلمة المرور) ليُحفظ مباشرة في قاعدة البيانات.'
                : 'Bienvenue : créez maintenant votre nouveau compte administrateur pour le sauvegarder dans la base de données.'}
            </div>

            <div>
              <label htmlFor="setup-username" className="scout-label">
                {lang === 'ar' ? 'اسم المستخدم' : "Nom d'utilisateur"}
              </label>
              <div className="relative" dir="ltr">
                <span className="absolute top-1/2 -translate-y-1/2 left-3 text-slate-400 pointer-events-none">
                  <UserIcon className="w-4 h-4" />
                </span>
                <input
                  id="setup-username"
                  name="username"
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="scout-input pl-10 pr-3 text-left font-medium"
                />
              </div>
            </div>

            <div>
              <label htmlFor="setup-password" className="scout-label">
                {lang === 'ar' ? 'كلمة المرور الجديدة' : 'Nouveau mot de passe'}
              </label>
              <div className="relative" dir="ltr">
                <span className="absolute top-1/2 -translate-y-1/2 left-3 text-slate-400 pointer-events-none">
                  <LockIcon className="w-4 h-4" />
                </span>
                <input
                  id="setup-password"
                  name="new-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="scout-input pl-10 pr-11 text-left font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? lang === 'ar'
                        ? 'إخفاء كلمة المرور'
                        : 'Masquer le mot de passe'
                      : lang === 'ar'
                      ? 'إظهار كلمة المرور'
                      : 'Afficher le mot de passe'
                  }
                  className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-[#073B70] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="setup-confirm-password" className="scout-label">
                {lang === 'ar' ? 'تأكيد كلمة المرور الجديدة' : 'Confirmer le mot de passe'}
              </label>
              <div className="relative" dir="ltr">
                <span className="absolute top-1/2 -translate-y-1/2 left-3 text-slate-400 pointer-events-none">
                  <LockIcon className="w-4 h-4" />
                </span>
                <input
                  id="setup-confirm-password"
                  name="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••"
                  className="scout-input pl-10 pr-11 text-left font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? lang === 'ar'
                        ? 'إخفاء تأكيد كلمة المرور'
                        : 'Masquer la confirmation'
                      : lang === 'ar'
                      ? 'إظهار تأكيد كلمة المرور'
                      : 'Afficher la confirmation'
                  }
                  className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-[#073B70] transition-colors cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {infoMsg && (
              <ScoutAlert
                variant="info"
                onDismiss={() => setInfoMsg(null)}
                dismissLabel={lang === 'ar' ? 'إغلاق التنبيه' : 'Fermer'}
              >
                {infoMsg}
              </ScoutAlert>
            )}

            {errorMsg && (
              <ScoutAlert
                variant="error"
                onDismiss={() => setErrorMsg(null)}
                dismissLabel={lang === 'ar' ? 'إغلاق التنبيه' : 'Fermer'}
              >
                {errorMsg}
              </ScoutAlert>
            )}

            <button
              type="submit"
              disabled={loading}
              className="scout-btn scout-btn-primary w-full mt-1"
            >
              {loading && <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />}
              <span>
                {loading
                  ? lang === 'ar'
                    ? 'جاري الحفظ والدخول...'
                    : 'Enregistrement...'
                  : lang === 'ar'
                  ? 'إنشاء الحساب والدخول للإدارة'
                  : 'Créer le compte et accéder'}
              </span>
              {!loading &&
                (isRtl ? (
                  <ArrowLeftIcon className="w-4 h-4 shrink-0" />
                ) : (
                  <ArrowRightIcon className="w-4 h-4 shrink-0" />
                ))}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="p-6 space-y-3.5" noValidate>
            <div>
              <label htmlFor="admin-username" className="scout-label">
                {lang === 'ar' ? 'اسم المستخدم' : "Nom d'utilisateur"}
              </label>
              <div className="relative" dir="ltr">
                <span className="absolute top-1/2 -translate-y-1/2 left-3 text-slate-400 pointer-events-none">
                  <UserIcon className="w-4 h-4" />
                </span>
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="scout-input pl-10 pr-3 text-left font-medium"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="scout-label">
                {lang === 'ar' ? 'كلمة المرور' : 'Mot de passe'}
              </label>
              <div className="relative" dir="ltr">
                <span className="absolute top-1/2 -translate-y-1/2 left-3 text-slate-400 pointer-events-none">
                  <LockIcon className="w-4 h-4" />
                </span>
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="scout-input pl-10 pr-11 text-left font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? lang === 'ar'
                        ? 'إخفاء كلمة المرور'
                        : 'Masquer le mot de passe'
                      : lang === 'ar'
                      ? 'إظهار كلمة المرور'
                      : 'Afficher le mot de passe'
                  }
                  className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-[#073B70] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {infoMsg && (
              <ScoutAlert
                variant="info"
                onDismiss={() => setInfoMsg(null)}
                dismissLabel={lang === 'ar' ? 'إغلاق التنبيه' : 'Fermer'}
              >
                {infoMsg}
              </ScoutAlert>
            )}

            {errorMsg && (
              <ScoutAlert
                variant="error"
                onDismiss={() => setErrorMsg(null)}
                dismissLabel={lang === 'ar' ? 'إغلاق التنبيه' : 'Fermer'}
              >
                {errorMsg}
              </ScoutAlert>
            )}

            <button
              type="submit"
              disabled={loading}
              className="scout-btn scout-btn-navy w-full mt-1"
            >
              {loading && <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />}
              <span>
                {loading
                  ? lang === 'ar'
                    ? 'جاري الدخول...'
                    : 'Connexion...'
                  : t.adminSignIn}
              </span>
              {!loading &&
                (isRtl ? (
                  <ArrowLeftIcon className="w-4 h-4 shrink-0" />
                ) : (
                  <ArrowRightIcon className="w-4 h-4 shrink-0" />
                ))}
            </button>
          </form>
        )}

        {/* Minimal footer notice & Admin App install */}
        <div className="px-5 py-3 bg-[#F7F9FC] border-t border-[var(--scout-border-subtle)] flex items-center justify-between gap-2 text-[12px] text-[var(--scout-text-muted)]">
          <div className="flex items-center gap-1.5 min-w-0">
            <LockIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
            <span className="truncate">
              {lang === 'ar'
                ? 'ولوج مخصص للإدارة فقط'
                : 'Accès réservé'}
            </span>
          </div>
          <PWAInstallButton lang={lang} variant="compact" className="shrink-0" />
        </div>
      </div>
    </section>
  );
}
