import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { adminSetMemberPasswordDirect } from '../services/scoutService';
import type { Language, MemberAccountSummary } from '../types/scout';
import { normalizeActivationCodeInput } from '../utils/adminSetup';
import { buildWhatsAppUrl, formatWhatsAppNumber } from '../utils/portalHelpers';
import { ScoutAlert } from './ScoutAlert';
import {
  CheckCircleIcon,
  CloseIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  WhatsAppIcon,
} from './ScoutIcons';

export interface ActivationCodeInfo {
  username: string;
  activationCode: string;
  fullName?: string;
  trackingCode?: string;
  phone?: string;
  whatsapp?: string;
  troop?: string;
  expiresAtMs?: number;
}

interface AdminActivationModalProps {
  lang: Language;
  info: ActivationCodeInfo;
  onClose: () => void;
  onPasswordSetDirectly?: (account: MemberAccountSummary) => void;
}

function formatSixDigitCode(code: string): string {
  const digits = normalizeActivationCodeInput(code);
  if (digits.length === 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return digits;
}

export function AdminActivationModal({
  lang,
  info,
  onClose,
  onPasswordSetDirectly,
}: AdminActivationModalProps) {
  const isAr = lang === 'ar';
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedUser, setCopiedUser] = useState(false);

  const [showDirectForm, setShowDirectForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [directError, setDirectError] = useState<string | null>(null);
  const [directDone, setDirectDone] = useState(false);

  const cleanCode = normalizeActivationCodeInput(info.activationCode);
  const cleanUsername = info.username.trim().toLowerCase();
  const displayName = info.fullName?.trim() || cleanUsername;
  const targetPhoneRaw = (info.whatsapp || info.phone || '').trim();
  const formattedWaPhone = targetPhoneRaw ? formatWhatsAppNumber(targetPhoneRaw) : '';
  const platformOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const readyMessage = isAr
    ? [
        `تهانينا ${displayName}!`,
        `تم قبول طلب انخراطك في منظمة الكشاف الوطني – مندوبية جمعة سحيم${info.troop ? ` (${info.troop})` : ''}.`,
        ``,
        `بيانات تفعيل حسابك:`,
        `• اسم المستخدم: ${cleanUsername}`,
        `• رمز التفعيل (6 أرقام): ${cleanCode}`,
        info.trackingCode ? `• رقم الانخراط / التتبع: ${info.trackingCode}` : null,
        platformOrigin ? `• رابط المنصة: ${platformOrigin}` : null,
        ``,
        `طريقة التفعيل:`,
        `1. افتح المنصة واضغط على زر «فضاء الإدارة» في الأعلى.`,
        `2. اختر تبويب «بوابة المنخرط».`,
        `3. اضغط على «تفعيل الحساب».`,
        `4. أدخل اسم المستخدم ورمز التفعيل أعلاه ثم اختر كلمة المرور الخاصة بك.`,
        ``,
        `تنبيه: هذا هو أحدث رمز تفعيل صالح لحسابك (لمرة واحدة ولمدة 7 أيام).`,
      ]
        .filter((line): line is string => line !== null)
        .join('\n')
    : [
        `Félicitations ${displayName} !`,
        `Votre demande d’adhésion à l’Organisation du Scout National – Délégation Jemaat Shaim${info.troop ? ` (${info.troop})` : ''} a été acceptée.`,
        ``,
        `Vos informations d’activation :`,
        `• Nom d’utilisateur : ${cleanUsername}`,
        `• Code d’activation (6 chiffres) : ${cleanCode}`,
        info.trackingCode ? `• Numéro de suivi : ${info.trackingCode}` : null,
        platformOrigin ? `• Lien de la plateforme : ${platformOrigin}` : null,
        ``,
        `Comment activer votre compte :`,
        `1. Ouvrez la plateforme et cliquez sur « Administration » en haut.`,
        `2. Choisissez l’onglet « Espace Adhérent ».`,
        `3. Cliquez sur « Activer ».`,
        `4. Saisissez votre nom d’utilisateur et le code ci-dessus, puis choisissez votre mot de passe.`,
        ``,
        `Note : utilisez uniquement ce dernier code (usage unique, valide 7 jours).`,
      ]
        .filter((line): line is string => line !== null)
        .join('\n');

  const whatsappUrl = buildWhatsAppUrl(targetPhoneRaw || null, readyMessage);

  const copyText = (text: string, setter: (v: boolean) => void) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // Ignore clipboard failures
    }
    setter(true);
    setTimeout(() => setter(false), 2200);
  };

  const handleDirectPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setDirectError(null);
    if (newPassword.length < 6) {
      setDirectError(
        isAr
          ? 'يجب أن تتكون كلمة المرور من 6 أحرف أو أرقام على الأقل.'
          : 'Le mot de passe doit contenir au moins 6 caractères.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setDirectError(
        isAr
          ? 'كلمتا المرور غير متطابقتين.'
          : 'Les deux mots de passe ne correspondent pas.'
      );
      return;
    }
    setBusy(true);
    try {
      const updated = await adminSetMemberPasswordDirect(
        cleanUsername,
        newPassword,
        confirmPassword
      );
      setDirectDone(true);
      setNewPassword('');
      setConfirmPassword('');
      onPasswordSetDirectly?.(updated);
    } catch (err) {
      setDirectError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر تعيين كلمة المرور مباشرة.'
          : 'Impossible de définir le mot de passe.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white/95 backdrop-blur-md border border-emerald-200 rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
              <CheckCircleIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                {isAr ? 'تم قبول المنخرط · إرسال بيانات التفعيل' : 'Adhérent accepté · Envoyer le code'}
              </h3>
              <p className="text-[12px] text-[#52657A] truncate">
                {displayName}
                {info.expiresAtMs
                  ? isAr
                    ? ` · صالح حتى ${new Date(info.expiresAtMs).toLocaleDateString('ar-MA')}`
                    : ` · Valide jusqu’au ${new Date(info.expiresAtMs).toLocaleDateString('fr-FR')}`
                  : isAr
                  ? ' · صالح لمدة 7 أيام (لمرة واحدة)'
                  : ' · Valide 7 jours (usage unique)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
            className="w-8 h-8 rounded-full border border-[var(--scout-border)] flex items-center justify-center text-[#52657A] hover:text-red-700 cursor-pointer shrink-0"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Big 6-Digit Activation Code Card */}
        <div className="rounded-2xl border-2 border-dashed border-[#073B70]/25 bg-[#F4F8FD] p-4 sm:p-5 text-center space-y-2.5">
          <p className="text-[12px] font-bold text-[#073B70]">
            {isAr
              ? 'أرسل رسالة الواتساب مباشرة إلى المنخرط لتفعيل حسابه'
              : 'Envoyez directement le message WhatsApp à l’adhérent'}
          </p>
          <div
            dir="ltr"
            data-testid="activation-code-value"
            className="font-mono font-black text-[34px] sm:text-[38px] tracking-[0.22em] text-[#073B70] tabular-nums select-all"
          >
            {formatSixDigitCode(cleanCode)}
          </div>

          {/* Primary Direct WhatsApp Send Action */}
          <div className="pt-1 space-y-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="send-activation-whatsapp"
              className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white w-full justify-center min-h-[46px] text-[14.5px] font-extrabold shadow-sm"
            >
              <WhatsAppIcon className="w-5 h-5 shrink-0" />
              <span>
                {formattedWaPhone
                  ? isAr
                    ? `إرسال رسالة التفعيل عبر واتساب (${formattedWaPhone})`
                    : `Envoyer via WhatsApp (${formattedWaPhone})`
                  : isAr
                  ? 'فتح واتساب لإرسال بيانات التفعيل'
                  : 'Envoyer le message via WhatsApp'}
              </span>
            </a>
            {!formattedWaPhone && (
              <p className="text-[11.5px] text-amber-800 font-medium">
                {isAr
                  ? 'لا يوجد رقم هاتف محفوظ؛ سيُفتح واتساب لاختيار جهة الاتصال مباشرة.'
                  : 'Aucun numéro enregistré ; choisissez le contact dans WhatsApp.'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => copyText(cleanCode, setCopiedCode)}
              className="scout-btn scout-btn-primary min-h-[36px] px-4 text-[12.5px]"
            >
              <CopyIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {copiedCode
                  ? isAr
                    ? 'تم نسخ الرمز'
                    : 'Code copié'
                  : isAr
                  ? 'نسخ الرمز فقط'
                  : 'Copier le code'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => copyText(readyMessage, setCopiedMsg)}
              className="scout-btn scout-btn-navy min-h-[36px] px-4 text-[12.5px]"
            >
              <CopyIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {copiedMsg
                  ? isAr
                    ? 'تم نسخ الرسالة'
                    : 'Message copié'
                  : isAr
                  ? 'نسخ نص الرسالة'
                  : 'Copier le message'}
              </span>
            </button>
          </div>
        </div>

        {/* Exact Username & Tracking Code Strip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--scout-border-subtle)] bg-[#FAFBFD] px-3.5 py-2.5 text-[13px]">
            <div className="min-w-0 truncate">
              <span className="text-[#64748B] font-semibold">
                {isAr ? 'اسم المستخدم الصحيح:' : 'Identifiant exact :'}{' '}
              </span>
              <strong className="font-mono text-[#073B70] select-all" dir="ltr">
                {cleanUsername}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => copyText(cleanUsername, setCopiedUser)}
              className="text-[11.5px] font-bold text-[#C4550B] hover:text-[#073B70] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <CopyIcon className="w-3.5 h-3.5" />
              <span>{copiedUser ? (isAr ? 'تم' : 'OK') : isAr ? 'نسخ' : 'Copier'}</span>
            </button>
          </div>

          <details className="rounded-xl border border-emerald-200/80 bg-emerald-50/50">
            <summary className="px-3.5 py-2 text-[12px] font-bold text-emerald-900 cursor-pointer select-none">
              {isAr ? 'معاينة رسالة الواتساب الجاهزة' : 'Aperçu du message WhatsApp'}
            </summary>
            <pre
              dir={isAr ? 'rtl' : 'ltr'}
              className="px-3.5 pb-3 pt-1 text-[12px] leading-relaxed text-[#1E293B] whitespace-pre-wrap font-[var(--font-body)] select-all border-t border-emerald-200/60"
            >
              {readyMessage}
            </pre>
          </details>
        </div>

        {/* Optional Instant Direct Activation by Admin */}
        <div className="border-t border-[var(--scout-border-subtle)] pt-3 space-y-3">
          {directDone ? (
            <ScoutAlert variant="success">
              {isAr
                ? 'تم تفعيل الحساب وتعيين كلمة المرور مباشرة! يمكن للمنخرط تسجيل الدخول الآن.'
                : 'Compte activé avec succès ! L’adhérent peut se connecter immédiatement.'}
            </ScoutAlert>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setShowDirectForm((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#073B70] hover:text-[#C4550B] bg-[#FFF8F2] border border-[#F47721]/30 rounded-xl px-3.5 py-2.5 cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <LockIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                  <span>
                    {isAr
                      ? 'أو تعيين كلمة المرور وتفعيل الحساب مباشرة هنا'
                      : 'Ou définir le mot de passe et activer directement'}
                  </span>
                </span>
                <span className="text-[11px] text-[#C4550B]">
                  {showDirectForm ? (isAr ? 'إخفاء' : 'Masquer') : isAr ? 'فتح' : 'Ouvrir'}
                </span>
              </button>

              {showDirectForm && (
                <form onSubmit={handleDirectPasswordSubmit} className="space-y-3 pt-1">
                  <div>
                    <label className="scout-label text-[12.5px]">
                      {isAr ? 'كلمة المرور الجديدة (6 أحرف على الأقل) *' : 'Nouveau mot de passe (min 6) *'}
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd ? 'text' : 'password'}
                        dir="ltr"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••"
                        className="scout-input pe-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((s) => !s)}
                        className="absolute top-1/2 -translate-y-1/2 end-2.5 text-slate-400 hover:text-[#073B70] cursor-pointer"
                      >
                        {showPwd ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="scout-label text-[12.5px]">
                      {isAr ? 'تأكيد كلمة المرور *' : 'Confirmer le mot de passe *'}
                    </label>
                    <input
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
                  {directError && <ScoutAlert variant="error">{directError}</ScoutAlert>}
                  <button
                    type="submit"
                    disabled={busy}
                    className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white w-full justify-center min-h-[42px]"
                  >
                    {busy ? (
                      <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <ShieldCheckIcon className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {isAr ? 'تفعيل الحساب وحفظ كلمة المرور الآن' : 'Activer et enregistrer'}
                    </span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
