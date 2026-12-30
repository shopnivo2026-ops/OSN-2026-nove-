import { useEffect, useRef, useState } from 'react';
import { getTranslations } from '../i18n/translations';
import { getRecentCodes, lookupTrackingStatus } from '../services/scoutService';
import { type Language, type TrackingStatusRecord } from '../types/scout';
import { resolveMemberFullName } from '../utils/portalHelpers';
import { isValidTrackingCode, normalizeTrackingCode } from '../utils/validation';
import { ReceiptCard } from './ReceiptCard';
import {
  CloseIcon,
  CopyIcon,
  SearchIcon,
  SolidSearchBadgeIcon,
  SpinnerIcon,
  UserIcon,
} from './ScoutIcons';
import { ScoutAlert } from './ScoutAlert';

interface TrackRequestProps {
  lang: Language;
  initialCode?: string;
}

export function TrackRequest({ lang, initialCode = '' }: TrackRequestProps) {
  const t = getTranslations(lang);
  const isAr = lang === 'ar';

  const [codeInput, setCodeInput] = useState(initialCode);
  const [result, setResult] = useState<TrackingStatusRecord | null>(null);
  const [recentCodes, setRecentCodes] = useState<TrackingStatusRecord[]>(() => getRecentCodes());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const resultSectionRef = useRef<HTMLDivElement>(null);

  const performLookup = async (raw: string, shouldScroll = false) => {
    const normalized = normalizeTrackingCode(raw);
    setCodeInput(normalized);
    setError(null);

    if (!isValidTrackingCode(normalized)) {
      setResult(null);
      setError(t.trackInvalid);
      return;
    }

    setLoading(true);
    try {
      const found = await lookupTrackingStatus(normalized);
      if (!found) {
        setResult(null);
        setError(t.trackNotFound);
      } else {
        setResult(found);
        setRecentCodes(getRecentCodes());
        if (shouldScroll) {
          requestAnimationFrame(() => {
            resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        }
      }
    } catch (err) {
      console.error('Tracking lookup failed:', err);
      setResult(null);
      setError(t.trackNotFound);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setRecentCodes(getRecentCodes());
    if (initialCode && isValidTrackingCode(initialCode)) {
      performLookup(initialCode, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(codeInput, true);
  };

  const handlePasteCode = async () => {
    try {
      const text = await navigator.clipboard?.readText();
      if (!text) return;
      const cleaned = normalizeTrackingCode(text);
      setCodeInput(cleaned);
      setError(null);
      if (isValidTrackingCode(cleaned)) {
        void performLookup(cleaned, true);
      }
    } catch {
      // Clipboard read may be blocked by browser permission; leave input ready for manual paste
    }
  };

  const statusTextFor = (status: TrackingStatusRecord['status']) =>
    status === 'approved'
      ? t.statusApproved
      : status === 'rejected'
      ? t.statusRejected
      : t.statusPending;

  const memberFullName = result
    ? resolveMemberFullName(result, isAr ? 'منخرط كشفي' : 'Membre scout')
    : '';

  return (
    <section className="scout-section-canvas py-10 min-h-[calc(100dvh-90px)] px-5">
      <div className="absolute inset-0 zellij-pattern opacity-[0.025] pointer-events-none" />
      <div className="scout-edge-accent scout-edge-accent-top" aria-hidden="true" />
      <div className="scout-edge-accent scout-edge-accent-bottom" aria-hidden="true" />

      <div className="relative z-10 max-w-3xl mx-auto space-y-5">
        {/* Card 1: Tracking Code Lookup Panel */}
        <div className="no-print scout-card">
          <div className="scout-accent-bar" />

          <div className="px-6 py-4 border-b border-[var(--scout-border-subtle)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0">
                <SolidSearchBadgeIcon className="w-5.5 h-5.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11.5px] font-bold text-[#C4550B] leading-tight">
                  {t.trackKicker}
                </p>
                <h1 className="scout-section-title mt-0.5">{t.trackTitle}</h1>
              </div>
            </div>

            <span
              className="font-[var(--font-mono)] text-[11.5px] font-bold text-[#073B70] bg-[#F0F6FC] border border-[#C5D9EE] px-2.5 py-1 rounded-md shrink-0"
              dir="ltr"
            >
              OSN-JS-2026-XXXXXX
            </span>
          </div>

          <div className="p-6 space-y-4">
            <p className="text-[0.88rem] text-[var(--scout-text-muted)] leading-relaxed">
              {t.trackSubtitle}
            </p>

            <form onSubmit={handleSubmit} className="space-y-2">
              <label htmlFor="tracking-code-input" className="scout-label mb-0">
                <span>{isAr ? 'رمز التتبع الشخصي' : 'Code personnel de suivi'}</span>
              </label>

              <div className="flex flex-row gap-3">
                <div className="relative flex-1" dir="ltr">
                  <input
                    id="tracking-code-input"
                    type="text"
                    dir="ltr"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (error) setError(null);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData?.getData('text');
                      if (pasted) {
                        e.preventDefault();
                        setCodeInput(normalizeTrackingCode(pasted));
                        if (error) setError(null);
                      }
                    }}
                    placeholder="OSN-JS-2026-AB12CD"
                    aria-label={t.trackTitle}
                    className={`scout-input font-[var(--font-mono)] font-semibold tracking-wide ${
                      codeInput ? 'pe-10' : 'pe-20'
                    }`}
                  />
                  {codeInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCodeInput('');
                        setError(null);
                        setResult(null);
                      }}
                      aria-label={isAr ? 'مسح الرمز' : 'Effacer le code'}
                      className="absolute top-1/2 -translate-y-1/2 end-1.5 min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-[#073B70] cursor-pointer"
                    >
                      <CloseIcon className="w-4 h-4" />
                    </button>
                  ) : (
                    typeof navigator !== 'undefined' &&
                    typeof navigator.clipboard?.readText === 'function' && (
                      <button
                        type="button"
                        onClick={handlePasteCode}
                        aria-label={isAr ? 'لصق رمز التتبع' : 'Coller le code'}
                        className="absolute top-1/2 -translate-y-1/2 end-1.5 h-8 px-2.5 inline-flex items-center gap-1 rounded-md bg-[#F0F6FC] hover:bg-[#DCEAF8] border border-[#C5D9EE] text-[#073B70] text-[11.5px] font-bold transition-colors cursor-pointer"
                      >
                        <CopyIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'لصق' : 'Coller'}</span>
                      </button>
                    )
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="scout-btn scout-btn-primary min-w-[168px]"
                >
                  {loading ? (
                    <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <SearchIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span>{t.trackButton}</span>
                </button>
              </div>
            </form>

            {error && (
              <ScoutAlert
                variant="error"
                title={isAr ? 'تعذر العثور على الطلب' : 'Demande introuvable'}
                onDismiss={() => setError(null)}
                dismissLabel={isAr ? 'إغلاق التنبيه' : 'Fermer'}
              >
                {error}
              </ScoutAlert>
            )}

            {/* Quick-access list of requests recently created/tracked on this device */}
            {recentCodes.length > 0 && (
              <div className="pt-3 border-t border-[var(--scout-border-subtle)] space-y-2">
                <p className="text-[11.5px] font-bold text-[var(--scout-text-muted)]">
                  {t.recentCodesTitle}
                </p>
                <div className="flex flex-wrap gap-2">
                  {recentCodes.slice(0, 4).map((item) => {
                    const isSelected = result?.trackingCode === item.trackingCode;
                    const itemName = resolveMemberFullName(
                      item,
                      isAr ? 'طلب محفوظ' : 'Dossier'
                    );
                    return (
                      <button
                        key={item.trackingCode}
                        type="button"
                        onClick={() => performLookup(item.trackingCode, true)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-[12px] font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#073B70] border-[#073B70] text-white'
                            : 'bg-[#F7F9FC] border-[var(--scout-border)] text-[#073B70] hover:border-[#F47721]'
                        }`}
                      >
                        <UserIcon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        <span>{itemName}</span>
                        <span
                          dir="ltr"
                          className={`font-[var(--font-mono)] text-[11px] tabular-nums ${
                            isSelected ? 'text-[#FDBA74]' : 'text-[var(--scout-text-muted)]'
                          }`}
                        >
                          {item.trackingCode}
                        </span>
                        <span aria-hidden="true" className={isSelected ? 'text-white/40' : 'text-slate-300'}>
                          ·
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            isSelected
                              ? 'text-blue-100'
                              : item.status === 'approved'
                              ? 'text-emerald-700'
                              : item.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-800'
                          }`}
                        >
                          {statusTextFor(item.status)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Simple status legend footer when idle */}
          {!result && (
            <div className="px-6 py-3 bg-[#F7F9FC] border-t border-[var(--scout-border-subtle)] flex items-center justify-between gap-x-4 text-[12px] text-[var(--scout-text-muted)]">
              <span className="font-bold text-[#073B70]">
                {isAr ? 'حالات الملف:' : 'Statuts possibles :'}
              </span>
              <div className="flex items-center gap-x-3.5 font-semibold">
                <span className="text-amber-800">{t.statusPending}</span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span className="text-emerald-700">{t.statusApproved}</span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span className="text-red-700">{t.statusRejected}</span>
              </div>
            </div>
          )}
        </div>

        {/* Results Anchor — Displaying ONLY the complete Electronic Registration Form */}
        <div ref={resultSectionRef} className="space-y-4 scroll-mt-20">
          {result && (
            <div className="space-y-3">
              <div className="no-print flex items-center justify-between gap-3 px-1">
                <h2 className="font-[var(--font-display)] font-extrabold text-[1.15rem] text-[#073B70]">
                  {isAr ? 'الاستمارة الإلكترونية الخاصة بك' : 'Votre formulaire électronique'}
                </h2>
                <span className="text-[12px] font-semibold text-[var(--scout-text-muted)]">
                  {isAr
                    ? 'نسخة كاملة بجميع المعطيات قابلة للتحميل والطباعة'
                    : 'Copie officielle complète téléchargeable'}
                </span>
              </div>

              <ReceiptCard
                lang={lang}
                mode="preview"
                trackingCode={result.trackingCode}
                fullName={memberFullName}
                email={result.email}
                phone={result.phone}
                whatsapp={result.whatsapp}
                address={result.address}
                educationLevel={result.educationLevel}
                schoolName={result.schoolName}
                guardianName={result.guardianName}
                guardianPhone={result.guardianPhone}
                troop={result.troop}
                stage={result.stage}
                city={result.city}
                birthDate={result.birthDate}
                status={result.status}
                adminNote={result.adminNote}
                submittedAtMs={result.createdAtMs}
                photoDataUrl={result.photoDataUrl}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
