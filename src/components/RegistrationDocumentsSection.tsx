import { useState } from 'react';
import {
  CheckCircleIcon,
  DownloadIcon,
  SolidDocumentIcon,
  SolidFolderIcon,
  SpinnerIcon,
} from './ScoutIcons';
import type { Language } from '../types/scout';
import {
  buildDigitalCommitmentLines,
  ENROLLMENT_DOCUMENTS_CHECKLIST,
  renderScoutDocumentPngDataUrl,
  sanitizeDownloadFilename,
  SCOUT_DOCUMENT_TEMPLATES,
  triggerFileDownload,
  type ScoutDocumentId,
} from '../utils/scoutDocuments';

interface RegistrationDocumentsSectionProps {
  lang: Language;
  seasonYear: string;
}

export function RegistrationDocumentsSection({
  lang,
  seasonYear,
}: RegistrationDocumentsSectionProps) {
  const isRtl = lang === 'ar';
  const [downloadingId, setDownloadingId] = useState<ScoutDocumentId | null>(null);
  const [lastDownloadedMsg, setLastDownloadedMsg] = useState<string | null>(null);

  const handleDownloadTemplate = async (docId: Exclude<ScoutDocumentId, 'digital_commitment'>) => {
    const template = SCOUT_DOCUMENT_TEMPLATES.find((item) => item.id === docId);
    if (!template) return;

    setDownloadingId(docId);
    setLastDownloadedMsg(null);
    try {
      const dataUrl = await renderScoutDocumentPngDataUrl({
        title: isRtl ? template.docHeaderAr : template.docHeaderFr,
        subtitle: isRtl ? template.subtitleAr : template.subtitleFr,
        paragraphs: isRtl ? template.paragraphsAr : template.paragraphsFr,
        signatures: isRtl ? template.signaturesAr : template.signaturesFr,
        lang,
        seasonYear,
      });
      triggerFileDownload(dataUrl, sanitizeDownloadFilename(`${template.fileNameBase}_${seasonYear}`));
      setLastDownloadedMsg(
        isRtl
          ? `تم تحميل "${template.titleAr}".`
          : `Document "${template.titleFr}" téléchargé.`
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadDigitalCommitment = async () => {
    setDownloadingId('digital_commitment');
    setLastDownloadedMsg(null);
    try {
      const dataUrl = await renderScoutDocumentPngDataUrl({
        title: isRtl
          ? 'التزام شخصي باحترام القانون الداخلي للمنظمة'
          : 'ENGAGEMENT PERSONNEL AU RÈGLEMENT INTÉRIEUR',
        subtitle: isRtl
          ? 'نسخة رقمية متضمنة لشعار المنظمة وبنود الالتزام'
          : 'Version numérique officielle avec l’emblème de l’OSN',
        paragraphs: buildDigitalCommitmentLines(lang, seasonYear),
        signatures: isRtl
          ? ['إمضاء المنخرط(ة)', 'تأشيرة قيادة مندوبية جمعة سحيم']
          : ['Signature du membre', 'Visa de la Délégation Jemaat Shaim'],
        lang,
        seasonYear,
      });
      triggerFileDownload(
        dataUrl,
        sanitizeDownloadFilename(`وثيقة_التزام_رقمي_OSN_${seasonYear}`)
      );
      setLastDownloadedMsg(
        isRtl
          ? 'تم تحميل وثيقة الالتزام الرقمي.'
          : 'Document d’engagement numérique téléchargé.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const registrationProcedures = isRtl
    ? [
        { step: '01', text: 'تعبئة الاستمارة الإلكترونية وحفظ رمز التتبع' },
        { step: '02', text: 'تحميل وتوقيع الوثائق المطلوبة أدناه' },
        { step: '03', text: 'إرفاق وثائق الانخراط الإدارية المطلوبة' },
        { step: '04', text: 'إيداع الملف بمقر دار الشباب جمعة سحيم' },
      ]
    : [
        { step: '01', text: 'Remplir le formulaire en ligne' },
        { step: '02', text: 'Télécharger et signer les documents' },
        { step: '03', text: 'Joindre les pièces administratives' },
        { step: '04', text: 'Déposer à Dar Chabab Jemaat Shaim' },
      ];

  return (
    <div
      id="documents-procedures-section"
      data-testid="registration-documents-section"
      className="mt-6"
    >
      <div className="scout-card">
        <div className="scout-accent-bar" />

        {/* Section heading with bold solid document medallion */}
        <div className="px-6 py-4 border-b border-[var(--scout-border-subtle)] flex items-center gap-3.5 text-start">
          <div className="w-11 h-11 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0">
            <SolidDocumentIcon className="w-5.5 h-5.5" />
          </div>
          <div className="min-w-0">
            <h3 className="scout-section-title">
              {isRtl ? 'قسم تحميل الوثائق' : 'Section de téléchargement'}
            </h3>
            <p className="text-[13px] text-[var(--scout-text-muted)] mt-0.5">
              {isRtl
                ? 'وثائق ومساطر التسجيل (يُحفظ الشعار الرسمي داخل كل وثيقة عند التحميل).'
                : 'Documents et procédures d’inscription (l’emblème officiel est intégré à chaque document téléchargé).'}
            </p>
          </div>
        </div>

        {/* Download Status Banner */}
        {lastDownloadedMsg && (
          <div className="mx-6 mt-4 scout-alert-success" role="status">
            <span className="scout-alert-icon scout-alert-icon-success">
              <CheckCircleIcon className="w-4 h-4" />
            </span>
            <span className="flex-1">{lastDownloadedMsg}</span>
          </div>
        )}

        {/* Clean, minimal document download list (zero extra logos or badges) */}
        <div className="divide-y divide-[var(--scout-border-subtle)] px-6">
          {SCOUT_DOCUMENT_TEMPLATES.map((doc) => {
            const isBusy = downloadingId === doc.id;
            return (
              <div
                key={doc.id}
                data-testid={`document-card-${doc.id}`}
                className="py-3.5 flex flex-row items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0 text-start">
                  <span className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0 mt-0.5">
                    <SolidFolderIcon className="w-4.5 h-4.5" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="font-[var(--font-display)] font-bold text-[14px] text-[#073B70] leading-snug">
                      {isRtl ? doc.titleAr : doc.titleFr}
                    </h4>
                    <p className="text-[12px] text-[var(--scout-text-muted)] leading-snug mt-0.5">
                      {isRtl ? doc.subtitleAr : doc.subtitleFr}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleDownloadTemplate(
                      doc.id as Exclude<ScoutDocumentId, 'digital_commitment'>
                    )
                  }
                  disabled={isBusy}
                  data-testid={`download-btn-${doc.id}`}
                  className="scout-btn scout-btn-navy shrink-0 min-h-[36px] px-4 text-[12.5px] whitespace-nowrap"
                >
                  {isBusy ? (
                    <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{isRtl ? 'تحميل' : 'Télécharger'}</span>
                </button>
              </div>
            );
          })}

          {/* Digital Commitment Row (cleanly integrated in the same plain list) */}
          <div
            data-testid="document-card-digital_commitment"
            className="py-3.5 flex flex-row items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3 min-w-0 text-start">
              <span className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0 mt-0.5">
                <SolidDocumentIcon className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0">
                <h4 className="font-[var(--font-display)] font-bold text-[14px] text-[#073B70] leading-snug">
                  {isRtl ? 'وثيقة الالتزام الرقمي' : 'Document d’engagement numérique'}
                </h4>
                <p className="text-[12px] text-[var(--scout-text-muted)] leading-snug mt-0.5">
                  {isRtl
                    ? 'نسخة رقمية جاهزة للتحميل المباشر'
                    : 'Version numérique prête au téléchargement'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadDigitalCommitment}
              disabled={downloadingId === 'digital_commitment'}
              data-testid="download-digital-commitment-btn"
              className="scout-btn scout-btn-navy shrink-0 min-h-[36px] px-4 text-[12.5px] whitespace-nowrap"
            >
              {downloadingId === 'digital_commitment' ? (
                <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isRtl ? 'تحميل' : 'Télécharger'}</span>
            </button>
          </div>
        </div>

        {/* Clean Registration Procedures & Required Documents Summary */}
        <div className="px-6 py-4 bg-[#FAFBFD] border-t border-[var(--scout-border-subtle)] grid grid-cols-12 gap-6 items-start">
          <div className="col-span-6 space-y-2 text-start">
            <p className="font-[var(--font-display)] font-bold text-[13px] text-[#073B70]">
              {isRtl ? 'مساطر التسجيل:' : 'Procédures d’inscription :'}
            </p>
            <ol className="space-y-1.5 text-[12.5px] text-[#243B53]">
              {registrationProcedures.map((proc) => (
                <li key={proc.step} className="flex items-start gap-2 leading-snug">
                  <span className="font-[var(--font-mono)] font-bold text-[#073B70] shrink-0">
                    {proc.step}.
                  </span>
                  <span>{proc.text}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="col-span-6 space-y-2 text-start">
            <p className="font-[var(--font-display)] font-bold text-[13px] text-[#073B70]">
              {isRtl
                ? 'وثائق الانخراط المطلوبة:'
                : 'Pièces constitutives du dossier :'}
            </p>
            <ul className="space-y-1.5 text-[12.5px] text-[#243B53]">
              {ENROLLMENT_DOCUMENTS_CHECKLIST.map((item) => (
                <li key={item.id} className="flex items-start gap-2 leading-snug">
                  <span aria-hidden="true" className="text-[#073B70] font-bold shrink-0">•</span>
                  <span>{isRtl ? item.ar : item.fr}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
