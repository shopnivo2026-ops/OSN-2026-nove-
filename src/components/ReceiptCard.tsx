import {
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  PrinterIcon,
  QrCodeIcon,
  SearchIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  UserIcon,
  WhatsAppIcon,
  XCircleIcon,
} from './ScoutIcons';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { SCOUT_STAGES, type Language, type ScoutStage } from '../types/scout';
import { buildTrackingShareUrl, buildWhatsAppUrl } from '../utils/portalHelpers';
import {
  buildElectronicFormSections,
  renderElectronicFormPngDataUrl,
  sanitizeDownloadFilename,
  triggerFileDownload,
} from '../utils/scoutDocuments';

interface ReceiptCardProps {
  lang: Language;
  mode?: 'full' | 'letter' | 'card';
  trackingCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  educationLevel?: string;
  schoolName?: string;
  guardianName?: string;
  guardianPhone?: string;
  talent?: string;
  previousOrganization?: string;
  nationalId?: string;
  troop: string;
  stage: ScoutStage;
  city?: string;
  birthDate?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  submittedAtMs: number;
  photoDataUrl?: string | null;
  onTrackClick?: () => void;
  onNewClick?: () => void;
}

export function ReceiptCard({
  lang,
  mode = 'full',
  trackingCode,
  fullName,
  email,
  phone,
  whatsapp,
  address,
  educationLevel,
  schoolName,
  guardianName,
  guardianPhone,
  talent,
  previousOrganization,
  nationalId,
  troop,
  stage,
  city,
  birthDate,
  status,
  adminNote,
  submittedAtMs,
  photoDataUrl,
  onTrackClick,
  onNewClick,
}: ReceiptCardProps) {
  const showLetter = mode === 'full' || mode === 'letter';
  const isAr = lang === 'ar';
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const resolvedFullName =
    fullName.trim() || (isAr ? 'منخرط كشفي' : 'Membre scout');

  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = buildTrackingShareUrl(trackingCode, origin);
    QRCode.toDataURL(url, {
      width: 180,
      margin: 1,
      color: { dark: '#073B70', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [trackingCode]);

  const stageObj = SCOUT_STAGES.find((s) => s.id === stage);
  const stageText = stageObj ? (isAr ? stageObj.ar : stageObj.fr) : stage;
  const statusText =
    status === 'approved'
      ? isAr
        ? 'مقبول'
        : 'Acceptée'
      : status === 'rejected'
      ? isAr
        ? 'مرفوض'
        : 'Refusée'
      : isAr
      ? 'قيد المراجعة'
      : 'En cours d’examen';

  const dt = new Date(submittedAtMs);
  const submittedDateText = `${String(dt.getDate()).padStart(2, '0')}/${String(
    dt.getMonth() + 1
  ).padStart(2, '0')}/${dt.getFullYear()}`;
  const seasonYear = String(dt.getFullYear() || 2026);

  const formData = {
    trackingCode,
    fullName: resolvedFullName,
    birthDate,
    troop,
    stageLabel: stageText,
    phone,
    whatsapp,
    email,
    city,
    address,
    educationLevel,
    schoolName,
    guardianName,
    guardianPhone,
    talent,
    previousOrganization,
    nationalId,
    statusLabel: statusText,
    status,
    submittedDateText,
    seasonYear,
    adminNote,
    photoDataUrl,
    qrDataUrl,
  };

  const sections = buildElectronicFormSections(formData, lang);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadElectronicForm = async () => {
    setDownloading(true);
    try {
      const pngDataUrl = await renderElectronicFormPngDataUrl(formData, lang);
      const fileName = sanitizeDownloadFilename(
        isAr
          ? `الاستمارة_الإلكترونية_${trackingCode}`
          : `formulaire_electronique_${trackingCode}`
      );
      triggerFileDownload(pngDataUrl, fileName);
    } catch (err) {
      console.error('Electronic form PNG export failed:', err);
    } finally {
      setDownloading(false);
    }
  };

  const shareText = isAr
    ? `الاستمارة الإلكترونية للانخراط — منظمة الكشاف الوطني — مندوبية جمعة سحيم\nالاسم الكامل: ${resolvedFullName}\nرمز التتبع: ${trackingCode}\nالفوج: ${troop}`
    : `Formulaire électronique d'adhésion — Organisation Scout National — Jemaat Shaim\nNom complet : ${resolvedFullName}\nCode : ${trackingCode}\nGroupe : ${troop}`;

  const renderStatusTag = () => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold bg-emerald-600 text-white px-3 py-1.5 rounded-md whitespace-nowrap shrink-0">
          <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{statusText}</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold bg-red-600 text-white px-3 py-1.5 rounded-md whitespace-nowrap shrink-0">
          <XCircleIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{statusText}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-bold bg-[#F47721] text-white px-3 py-1.5 rounded-md whitespace-nowrap shrink-0">
        <ClockIcon className="w-3.5 h-3.5 shrink-0" />
        <span>{statusText}</span>
      </span>
    );
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto w-full">
      {/* Thank-You Banner Shown Upon Successful Registration Submission */}
      {showLetter && (
        <div
          data-testid="thank-you-message"
          className="no-print scout-alert-success p-5 rounded-xl flex items-start gap-3.5 shadow-xs"
        >
          <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
            <CheckCircleIcon className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-[var(--font-display)] font-extrabold text-[1.1rem] text-emerald-900 leading-snug">
              {isAr
                ? `شكراً لك يا ${resolvedFullName}! تم استلام طلب انخراطك بنجاح.`
                : `Merci ${resolvedFullName} ! Votre demande d’adhésion a bien été enregistrée.`}
            </h2>
            <p className="text-[13px] text-emerald-800 mt-0.5 leading-relaxed">
              {isAr
                ? 'استمارتك الإلكترونية الرسمية بجميع معطياتك جاهزة أدناه للتحميل أو التتبع في أي وقت.'
                : 'Votre formulaire électronique officiel complet est prêt ci-dessous pour téléchargement ou suivi.'}
            </p>
          </div>
        </div>
      )}

      {/* Official Complete Electronic Registration Form */}
      <div
        data-testid="printable-receipt-card"
        className="print-card scout-card overflow-hidden"
      >
        {/* Official Navy Masthead */}
        <div className="bg-[#073B70] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b-4 border-[#F47721]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-full bg-white p-0.5 border border-white/80 shrink-0 shadow-xs">
              <img
                src="/assets/aistudio/emblem_osn_opt.webp"
                alt={isAr ? 'شعار منظمة الكشاف الوطني' : 'Emblème OSN'}
                width={48}
                height={48}
                referrerPolicy="no-referrer"
                decoding="async"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h3 className="font-[var(--font-display)] font-extrabold text-[1.15rem] leading-tight">
                {isAr ? 'منظمة الكشاف الوطني' : 'Organisation Scout National'}
              </h3>
              <p className="text-[12px] text-[#FDBA74] font-semibold leading-snug mt-0.5">
                {isAr
                  ? 'مندوبية جمعة سحيم · الاستمارة الإلكترونية للانخراط'
                  : 'Délégation Jemaat Shaim · Formulaire électronique d’adhésion'}
              </p>
            </div>
          </div>
          {renderStatusTag()}
        </div>

        {/* Institutional Metadata Strip */}
        <div className="px-6 py-2.5 bg-[#F7F9FC] border-b border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <div className="flex items-center gap-2 text-[#243B53] font-semibold">
            <span>{isAr ? `الموسم الكشفي ${seasonYear}` : `Saison scoute ${seasonYear}`}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-[var(--scout-text-muted)]">
              {isAr ? 'دار الشباب جمعة سحيم — إقليم آسفي' : 'Dar Chabab Jemaat Shaim — Safi'}
            </span>
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            <span className="text-[var(--scout-text-muted)] font-semibold">
              {isAr ? 'تاريخ الإيداع:' : 'Déposé le :'}
            </span>
            <span dir="ltr" className="font-[var(--font-mono)] font-bold text-[#073B70]">
              {submittedDateText}
            </span>
          </div>
        </div>

        {/* Identity Top Summary: Member Photo | Full Name & Affiliation | QR & Code */}
        <div className="p-6 bg-white border-b border-[var(--scout-border-subtle)] flex flex-col sm:flex-row items-center sm:items-start justify-between gap-5">
          {/* 1. Member 3:4 Photo */}
          <div className="w-[104px] aspect-[3/4] rounded-lg border border-[var(--scout-border-strong)] bg-[#F7F9FC] p-1 shrink-0">
            <div className="w-full h-full rounded overflow-hidden bg-white flex flex-col items-center justify-center">
              {photoDataUrl ? (
                <img
                  src={photoDataUrl}
                  alt={resolvedFullName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 px-2 text-center">
                  <UserIcon className="w-9 h-9 mb-1 text-[#073B70]/35" />
                  <span className="text-[10px] font-semibold text-slate-500">
                    {isAr ? 'صورة المنخرط' : 'Photo 3×4'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 2. Prominent Candidate Name */}
          <div className="min-w-0 flex-1 text-center sm:text-start">
            <p className="text-[11px] font-bold text-[#C4550B]">
              {isAr ? 'الاسم الكامل للمنخرط(ة)' : 'Nom complet du membre'}
            </p>
            <p
              data-testid="membership-card-fullname"
              className="font-[var(--font-display)] font-extrabold text-[1.45rem] text-[#073B70] leading-snug mt-0.5 break-words"
            >
              {resolvedFullName}
            </p>
            <p className="text-[13.5px] font-bold text-[#243B53] mt-1.5">
              {troop} · <span className="text-[#C4550B]">{stageText}</span>
            </p>
            <p className="text-[12.5px] text-[var(--scout-text-muted)] mt-1">
              {isAr
                ? 'استمارة إلكترونية رسمية متضمنة لكافة بيانات التسجيل المصرح بها.'
                : 'Formulaire électronique officiel contenant l’ensemble des informations déclarées.'}
            </p>
          </div>

          {/* 3. QR Verification & Tracking Code */}
          <div className="flex flex-col items-center shrink-0 w-[140px]">
            <div className="w-[108px] h-[108px] rounded-lg border border-[var(--scout-border)] bg-white p-1.5 flex items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR ${trackingCode}`}
                  data-testid="receipt-qr-image"
                  className="w-full h-full object-contain"
                />
              ) : (
                <QrCodeIcon className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <span
              data-testid="generated-tracking-code"
              dir="ltr"
              className="mt-2 w-full text-center font-[var(--font-mono)] font-bold text-[10.5px] text-[#073B70] bg-[#EBF2FA] border border-[#C5D9EE] px-1.5 py-1 rounded-md tabular-nums whitespace-nowrap"
            >
              {trackingCode}
            </span>
          </div>
        </div>

        {/* Complete Registered Fields Across All Sections */}
        <div className="p-6 bg-white space-y-5">
          {sections.map((section) => (
            <div
              key={section.title}
              className="border border-[var(--scout-border)] rounded-xl overflow-hidden"
            >
              <div className="bg-[#F3F7FC] px-4 py-2.5 border-b border-[var(--scout-border)]">
                <h4 className="font-[var(--font-display)] font-bold text-[13.5px] text-[#073B70]">
                  {section.title}
                </h4>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 divide-[var(--scout-border-subtle)] bg-white">
                {section.fields.map((field) => (
                  <div
                    key={field.label}
                    className={`px-4 py-2.5 border-b border-[var(--scout-border-subtle)] last:border-b-0 ${
                      field.fullWidth ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <dt className="text-[11px] font-semibold text-[var(--scout-text-muted)]">
                      {field.label}
                    </dt>
                    <dd
                      dir={field.ltr ? 'ltr' : undefined}
                      className={`mt-0.5 text-[13.5px] font-bold text-[#073B70] break-words ${
                        field.ltr ? 'inline-block font-[var(--font-mono)]' : ''
                      }`}
                    >
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}

          {adminNote && adminNote.trim() && (
            <div className="rounded-xl bg-[#FFF8F1] border border-[#FDBA74] px-4 py-3 text-start">
              <p className="text-[11.5px] font-bold text-[#C4550B]">
                {isAr ? 'ملاحظة إدارة المندوبية' : 'Note de l’administration'}
              </p>
              <p className="text-[13px] font-semibold text-[#1E293B] mt-0.5">
                {adminNote.trim()}
              </p>
            </div>
          )}
        </div>

        {/* Official Form Footer Band */}
        <div className="px-6 py-2.5 bg-[#FAFBFD] border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-[var(--scout-text-muted)]">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#073B70]">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
            <span>
              {isAr
                ? 'قيادة مندوبية جمعة سحيم — منظمة الكشاف الوطني'
                : 'Délégation Jemaat Shaim — Organisation Scout National'}
            </span>
          </span>
          <span className="font-semibold">
            {isAr ? 'استمارة إلكترونية رسمية قابلة للتحميل' : 'Formulaire officiel téléchargeable'}
          </span>
        </div>
      </div>

      {/* Action Buttons (Hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          data-testid="download-electronic-form-btn"
          onClick={handleDownloadElectronicForm}
          disabled={downloading}
          className="scout-btn scout-btn-primary"
        >
          {downloading ? (
            <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <DownloadIcon className="w-4 h-4 shrink-0" />
          )}
          <span>
            {downloading
              ? isAr
                ? 'جاري تجهيز الاستمارة...'
                : 'Génération...'
              : isAr
              ? 'تحميل الاستمارة الإلكترونية'
              : 'Télécharger le formulaire'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="scout-btn scout-btn-navy"
        >
          <PrinterIcon className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'طباعة / PDF' : 'Imprimer / PDF'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="scout-btn scout-btn-outline"
        >
          {copied ? (
            <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <CopyIcon className="w-4 h-4 shrink-0" />
          )}
          <span>{copied ? (isAr ? 'تم النسخ' : 'Copié') : isAr ? 'نسخ الرمز' : 'Copier'}</span>
        </button>

        <a
          href={buildWhatsAppUrl(null, shareText)}
          target="_blank"
          rel="noreferrer"
          className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <WhatsAppIcon className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'مشاركة عبر واتساب' : 'Partager WhatsApp'}</span>
        </a>

        {onTrackClick && (
          <button
            type="button"
            onClick={onTrackClick}
            className="scout-btn scout-btn-outline"
          >
            <SearchIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'تتبع طلبي الآن' : 'Suivre ma demande'}</span>
          </button>
        )}

        {onNewClick && (
          <button
            type="button"
            onClick={onNewClick}
            className="scout-btn scout-btn-outline"
          >
            <span>{isAr ? 'تسجيل منخرط آخر' : 'Nouvelle inscription'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
