import { useState, type FormEvent } from 'react';
import { completeMemberAccountActivation } from '../services/scoutService';
import type { Language } from '../types/scout';
import {
  normalizeActivationCodeInput,
  normalizeAdminUsername,
  stripInvisibleMarks,
} from '../utils/adminSetup';
import { ScoutAlert } from './ScoutAlert';
import {
  CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  ShieldCheckIcon,
  SpinnerIcon,
} from './ScoutIcons';

interface MemberActivationViewProps {
  lang: Language;
  username: string;
  token: string;
  onActivatedToLogin: () => void;
}

export function MemberActivationView({
  lang,
  username: initialUsername,
  token: initialToken,
  onActivatedToLogin,
}: MemberActivationViewProps) {
  const isAr = lang === 'ar';
  const [username, setUsername] = useState(initialUsername || '');
  const [code, setCode] = useState(initialToken || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = normalizeAdminUsername(username);
    const cleanCode = normalizeActivationCodeInput(code);
    const cleanPass = stripInvisibleMarks(password);
    const cleanConfirm = stripInvisibleMarks(confirmPassword);
    if (!cleanUser) {
      setError(
        isAr ? 'يرجى إدخال اسم المستخدم.' : "Veuillez saisir votre nom d'utilisateur."
      );
      return;
    }
    if (cleanCode.length < 6) {
      setError(
        isAr
          ? 'يرجى إدخال رمز التفعيل المكوّن من 6 أرقام.'
          : 'Veuillez saisir le code d’activation à 6 chiffres.'
      );
      return;
    }
    if (cleanPass.length < 6) {
      setError(
        isAr
          ? 'يجب أن تتكون كلمة المرور من 6 أحرف أو أرقام على الأقل.'
          : 'Le mot de passe doit contenir au moins 6 caractères.'
      );
      return;
    }
    if (cleanPass !== cleanConfirm) {
      setError(
        isAr
          ? 'كلمتا المرور غير متطابقتين.'
          : 'Les deux mots de passe ne correspondent pas.'
      );
      return;
    }
    setSubmitting(true);
    try {
      await completeMemberAccountActivation({
        username: cleanUser,
        token: cleanCode,
        password: cleanPass,
        confirmPassword: cleanConfirm,
      });
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر تفعيل الحساب. تأكد من صحة اسم المستخدم ورمز التفعيل.'
          : 'Impossible d’activer le compte. Vérifiez vos informations.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-12 sm:py-16 px-4">
      <div className="max-w-lg mx-auto bg-white border border-[var(--scout-border)] rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-[#073B70] px-6 py-6 text-white text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 mx-auto flex items-center justify-center">
            <ShieldCheckIcon className="w-6 h-6 text-[#FB923C]" />
          </div>
          <h1 className="font-[var(--font-display)] font-black text-[22px]">
            {isAr ? 'تفعيل حساب المنخرط' : 'Activation du compte adhérent'}
          </h1>
          <p className="text-[13px] text-blue-100">
            {isAr
              ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
              : 'Organisation du Scout National — Délégation Jemaat Shaim'}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {done ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 mx-auto flex items-center justify-center">
                <CheckCircleIcon className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="font-[var(--font-display)] font-extrabold text-[19px] text-[#073B70]">
                  {isAr ? 'تم تفعيل حسابك بنجاح!' : 'Votre compte est activé !'}
                </h2>
                <p className="text-[13.5px] text-[#52657A]">
                  {isAr
                    ? 'يمكنك الآن تسجيل الدخول إلى بوابة المنخرطين باستخدام اسم المستخدم وكلمة المرور الجديدة.'
                    : 'Vous pouvez maintenant vous connecter au portail adhérent.'}
                </p>
              </div>
              <div className="bg-[#FAFBFD] border border-[var(--scout-border-subtle)] rounded-xl p-3 text-[13px]">
                <span className="text-[#64748B]">{isAr ? 'اسم المستخدم:' : 'Identifiant :'}</span>{' '}
                <strong className="font-mono text-[#073B70]" dir="ltr">
                  {username}
                </strong>
              </div>
              <button
                type="button"
                onClick={onActivatedToLogin}
                className="scout-btn scout-btn-primary w-full justify-center min-h-[44px]"
              >
                <LockIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'الانتقال إلى تسجيل الدخول' : 'Aller à la connexion'}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl bg-[#EEF7F1] border border-emerald-200 px-4 py-2.5 text-[13px] text-emerald-900 font-medium leading-relaxed">
                {isAr
                  ? 'أدخل اسم المستخدم ورمز التفعيل المكوّن من 6 أرقام الصادر من الإدارة، ثم اختر كلمة المرور الخاصة بك.'
                  : 'Saisissez votre identifiant et le code d’activation à 6 chiffres fourni par l’administration.'}
              </div>

              <div>
                <label htmlFor="act-user" className="scout-label">
                  {isAr ? 'اسم المستخدم *' : "Nom d'utilisateur *"}
                </label>
                <input
                  id="act-user"
                  type="text"
                  dir="ltr"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="osn_member"
                  className="scout-input font-mono"
                />
              </div>

              <div>
                <label htmlFor="act-code" className="scout-label">
                  {isAr ? 'رمز التفعيل (6 أرقام) *' : 'Code d’activation (6 chiffres) *'}
                </label>
                <input
                  id="act-code"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  required
                  maxLength={16}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123 456"
                  className="scout-input font-mono text-center text-[20px] tracking-[0.22em] font-black text-[#073B70]"
                />
              </div>

              <div>
                <label htmlFor="act-pwd" className="scout-label">
                  {isAr ? 'كلمة المرور الجديدة (6 أحرف على الأقل) *' : 'Nouveau mot de passe (min 6) *'}
                </label>
                <div className="relative">
                  <input
                    id="act-pwd"
                    type={showPwd ? 'text' : 'password'}
                    dir="ltr"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="scout-input pe-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    aria-label={isAr ? 'إظهار/إخفاء كلمة المرور' : 'Afficher/masquer'}
                    className="absolute top-1/2 -translate-y-1/2 end-2.5 text-slate-400 hover:text-[#073B70] cursor-pointer"
                  >
                    {showPwd ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="act-confirm" className="scout-label">
                  {isAr ? 'تأكيد كلمة المرور *' : 'Confirmer le mot de passe *'}
                </label>
                <input
                  id="act-confirm"
                  type={showPwd ? 'text' : 'password'}
                  dir="ltr"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••"
                  className="scout-input"
                />
              </div>

              {error && <ScoutAlert variant="error">{error}</ScoutAlert>}

              <button
                type="submit"
                disabled={submitting}
                className="scout-btn scout-btn-primary w-full justify-center min-h-[44px]"
              >
                {submitting ? (
                  <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <ShieldCheckIcon className="w-4 h-4 shrink-0" />
                )}
                <span>{isAr ? 'تفعيل الحساب وحفظ كلمة المرور' : 'Activer mon compte'}</span>
              </button>

              <button
                type="button"
                onClick={onActivatedToLogin}
                className="scout-btn scout-btn-outline w-full justify-center min-h-[40px]"
              >
                {isAr ? 'العودة إلى بوابة الدخول' : 'Retour à la connexion'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
