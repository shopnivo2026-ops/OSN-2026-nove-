import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ImageFrameIcon,
  SendIcon,
  SpinnerIcon,
  UserPlusIcon,
  WhatsAppIcon,
} from './ScoutIcons';
import { ScoutAlert } from './ScoutAlert';
import { submitRegistration, updateRegistrationStatus } from '../services/scoutService';
import {
  SCOUT_STAGES,
  SCOUT_TROOPS,
  type ApplicationStatus,
  type Language,
  type RegistrationRecord,
  type ScoutStage,
} from '../types/scout';
import {
  OSN_REPLY_TEMPLATES,
  isDossierComplete,
  renderReplyTemplate,
  statusDisplayName,
} from '../utils/adminAnalytics';
import { buildWhatsAppUrl } from '../utils/portalHelpers';
import {
  exportOfficialMessageCardA4Pdf,
  exportOfficialMessageCardImage,
} from '../utils/adminImageExport';

interface AdminIntakeToolsProps {
  lang: Language;
  registrations: RegistrationRecord[];
  onRecordAdded: () => Promise<void>;
  onRecordUpdated: (
    trackingCode: string,
    status: ApplicationStatus,
    adminNote: string
  ) => void;
  onPreviewForm: (record: RegistrationRecord) => void;
}

export function AdminIntakeTools({
  lang,
  registrations,
  onRecordAdded,
  onRecordUpdated,
  onPreviewForm,
}: AdminIntakeToolsProps) {
  const isAr = lang === 'ar';

  // Section 1: Ready-made Official Scout Reply Composer
  const [selectedCode, setSelectedCode] = useState<string>(
    () => registrations[0]?.trackingCode ?? ''
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    OSN_REPLY_TEMPLATES[0].id
  );
  const [messageDraft, setMessageDraft] = useState('');
  const [copiedReply, setCopiedReply] = useState(false);
  const [replyBusy, setReplyBusy] = useState(false);
  const [msgImageBusy, setMsgImageBusy] = useState(false);
  const [replyFeedback, setReplyFeedback] = useState<string | null>(null);

  // Section 2: Quick Admin Walk-In Registration Form (helps enroll applicants on-site)
  const [deskFullName, setDeskFullName] = useState('');
  const [deskBirthDate, setDeskBirthDate] = useState('');
  const [deskPhone, setDeskPhone] = useState('');
  const [deskEmail, setDeskEmail] = useState('');
  const [deskCity, setDeskCity] = useState(isAr ? 'جمعة سحيم' : 'Jemaat Shaim');
  const [deskEducation, setDeskEducation] = useState('');
  const [deskSchool, setDeskSchool] = useState('');
  const [deskTroop, setDeskTroop] = useState(
    isAr ? SCOUT_TROOPS[0].ar : SCOUT_TROOPS[0].fr
  );
  const [deskStage, setDeskStage] = useState<ScoutStage>('ashbal');
  const [deskGuardianName, setDeskGuardianName] = useState('');
  const [deskGuardianPhone, setDeskGuardianPhone] = useState('');
  const [deskBusy, setDeskBusy] = useState(false);
  const [deskFeedback, setDeskFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!selectedCode && registrations.length > 0) {
      setSelectedCode(registrations[0].trackingCode);
    }
  }, [registrations, selectedCode]);

  const activeReg = useMemo(
    () => registrations.find((r) => r.trackingCode === selectedCode) ?? registrations[0] ?? null,
    [registrations, selectedCode]
  );

  const activeTemplate = useMemo(
    () =>
      OSN_REPLY_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? OSN_REPLY_TEMPLATES[0],
    [selectedTemplateId]
  );

  useEffect(() => {
    if (activeReg) {
      setMessageDraft(renderReplyTemplate(activeTemplate, activeReg, lang));
    } else {
      setMessageDraft(
        renderReplyTemplate(
          activeTemplate,
          {
            fullName: isAr ? '[اسم المنخرط]' : '[Nom]',
            trackingCode: 'OSN-JS-2026-XXXXXX',
            troop: isAr ? SCOUT_TROOPS[0].ar : SCOUT_TROOPS[0].fr,
            stage: 'ashbal',
            city: isAr ? 'جمعة سحيم' : 'Jemaat Shaim',
            guardianName: isAr ? '[اسم ولي الأمر]' : '[Tuteur]',
          },
          lang
        )
      );
    }
  }, [activeReg, activeTemplate, lang, isAr]);

  const pendingQueue = useMemo(
    () =>
      registrations.filter(
        (r) => r.status === 'pending' || !isDossierComplete(r)
      ),
    [registrations]
  );

  const handleCopyReply = async () => {
    if (!messageDraft.trim()) return;
    await navigator.clipboard?.writeText(messageDraft).catch(() => {});
    setCopiedReply(true);
    setTimeout(() => setCopiedReply(false), 1800);
  };

  const buildMessageParams = () => ({
    lang,
    filename: `osn-message-${activeReg?.trackingCode ?? 'template'}`,
    subject: isAr ? activeTemplate.titleAr : activeTemplate.titleFr,
    recipientName: activeReg?.fullName ?? (isAr ? 'ولي الأمر / المنخرط' : 'Adhérent / Tuteur'),
    trackingCode: activeReg?.trackingCode ?? 'OSN-JS-2026',
    statusLabel: activeReg
      ? statusDisplayName(activeReg.status, lang)
      : isAr
      ? 'مراسلة رسمية'
      : 'Message officiel',
    messageBody: messageDraft.trim(),
  });

  const handleDownloadMessagePdf = async () => {
    if (!messageDraft.trim() || msgImageBusy) return;
    setMsgImageBusy(true);
    try {
      await exportOfficialMessageCardA4Pdf(buildMessageParams());
      setReplyFeedback(
        isAr
          ? 'تم تحميل بطاقة المراسلة الرسمية (PDF).'
          : 'Carte du message téléchargée en PDF.'
      );
    } finally {
      setMsgImageBusy(false);
    }
  };

  const handleDownloadMessageImage = async () => {
    if (!messageDraft.trim() || msgImageBusy) return;
    setMsgImageBusy(true);
    try {
      await exportOfficialMessageCardImage(buildMessageParams());
      setReplyFeedback(
        isAr
          ? 'تم تحميل بطاقة المراسلة الرسمية كصورة عالية الدقة.'
          : 'Carte du message téléchargée en image.'
      );
    } finally {
      setMsgImageBusy(false);
    }
  };

  const handleApplyReplyToFile = async (applyRecommendedStatus: boolean) => {
    if (!activeReg || !messageDraft.trim()) return;
    setReplyBusy(true);
    setReplyFeedback(null);
    try {
      const nextStatus =
        applyRecommendedStatus && activeTemplate.recommendedStatus
          ? activeTemplate.recommendedStatus
          : activeReg.status;
      await updateRegistrationStatus(
        activeReg.trackingCode,
        nextStatus,
        messageDraft.trim(),
        undefined,
        { preserveExistingToken: true }
      );
      onRecordUpdated(activeReg.trackingCode, nextStatus, messageDraft.trim());
      setReplyFeedback(
        isAr
          ? `تم حفظ الرد الرسمي في ملف ${activeReg.fullName} بنجاح.`
          : `Réponse enregistrée dans le dossier de ${activeReg.fullName}.`
      );
    } catch {
      setReplyFeedback(
        isAr ? 'تعذر حفظ الملاحظة في ملف المنخرط.' : 'Impossible d’enregistrer la note.'
      );
    } finally {
      setReplyBusy(false);
    }
  };

  const handleCopyPortalRegistrationLink = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    if (!url) return;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setReplyFeedback(
      isAr
        ? 'تم نسخ رابط بوابة التسجيل الرسمية لمشاركته مع أولياء الأمور.'
        : 'Lien du portail d’inscription copié.'
    );
  };

  const handleQuickEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeskFeedback(null);
    if (
      !deskFullName.trim() ||
      !deskBirthDate.trim() ||
      !deskPhone.trim() ||
      !deskEmail.trim() ||
      !deskCity.trim() ||
      !deskEducation.trim()
    ) {
      setDeskFeedback({
        type: 'err',
        text: isAr
          ? 'يرجى ملء جميع الحقول الأساسية لتسجيل المنخرط.'
          : 'Veuillez remplir tous les champs obligatoires.',
      });
      return;
    }

    setDeskBusy(true);
    try {
      const receipt = await submitRegistration({
        fullName: deskFullName.trim(),
        birthDate: deskBirthDate,
        phone: deskPhone.trim(),
        whatsapp: deskPhone.trim(),
        email: deskEmail.trim(),
        city: deskCity.trim(),
        educationLevel: deskEducation.trim(),
        schoolName: deskSchool.trim() || undefined,
        troop: deskTroop,
        stage: deskStage,
        guardianName: deskGuardianName.trim() || undefined,
        guardianPhone: deskGuardianPhone.trim() || undefined,
        hasPhoto: false,
      });

      setDeskFullName('');
      setDeskBirthDate('');
      setDeskPhone('');
      setDeskEmail('');
      setDeskEducation('');
      setDeskSchool('');
      setDeskGuardianName('');
      setDeskGuardianPhone('');

      await onRecordAdded();
      setSelectedCode(receipt.trackingCode);

      setDeskFeedback({
        type: 'ok',
        text: isAr
          ? `تم تسجيل المنخرط بنجاح! رمز التتبع: ${receipt.trackingCode}`
          : `Adhérent enregistré avec succès ! Code : ${receipt.trackingCode}`,
      });
    } catch (err) {
      setDeskFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر إتمام التسجيل المباشر.'
            : 'Échec de l’inscription.',
      });
    } finally {
      setDeskBusy(false);
    }
  };

  return (
    <div data-testid="admin-intake-tools" className="space-y-6">
      {/* Section A: Official Ready-Made Response Center for OSN Members */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
        <div className="bg-[#073B70] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11.5px] font-bold text-amber-200">
              {isAr
                ? 'التواصل الرسمي — منظمة الكشاف الوطني'
                : 'Communication officielle — Organisation Scout National'}
            </p>
            <h2 className="font-[var(--font-display)] font-extrabold text-[17.5px]">
              {isAr
                ? 'مكتبة الرسائل الجاهزة للرد على المنخرطين'
                : 'Modèles de réponses officielles prêtes à l’envoi'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCopyPortalRegistrationLink}
            className="min-h-[38px] px-3.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[12.5px] font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <CopyIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'نسخ رابط التسجيل السريع' : 'Copier lien d’inscription'}</span>
          </button>
        </div>

        <div className="p-6 grid grid-cols-12 gap-6">
          {/* Template List + Recipient Select */}
          <div className="col-span-5 space-y-4">
            <div>
              <label htmlFor="reply-member-select" className="scout-label">
                {isAr ? '1. اختر المنخرط المستهدف' : '1. Sélectionner l’adhérent'}
              </label>
              <select
                id="reply-member-select"
                data-testid="reply-member-select"
                value={activeReg?.trackingCode ?? ''}
                onChange={(e) => setSelectedCode(e.target.value)}
                className="scout-input font-bold"
              >
                {registrations.length === 0 ? (
                  <option value="">{isAr ? 'لا توجد طلبات مسجلة بعد' : 'Aucune demande'}</option>
                ) : (
                  registrations.map((r) => (
                    <option key={r.trackingCode} value={r.trackingCode}>
                      {r.fullName} — {r.trackingCode} ({statusDisplayName(r.status, lang)})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-2">
              <p className="scout-label mb-1">
                {isAr ? '2. اختر قالب الرسالة الجاهزة' : '2. Choisir un modèle de réponse'}
              </p>
              <div className="divide-y divide-[var(--scout-border-subtle)] border border-[var(--scout-border)] rounded-lg overflow-hidden">
                {OSN_REPLY_TEMPLATES.map((tpl) => {
                  const isSelected = tpl.id === selectedTemplateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      data-testid={`reply-template-${tpl.id}`}
                      onClick={() => {
                        setSelectedTemplateId(tpl.id);
                        setReplyFeedback(null);
                      }}
                      className={`w-full text-start px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFF5ED] text-[#073B70]'
                          : 'bg-white text-[#073B70] hover:bg-[#F7F9FC]'
                      }`}
                    >
                      <span className="text-[13px] font-bold">
                        {isAr ? tpl.titleAr : tpl.titleFr}
                      </span>
                      <span className="text-[11px] font-semibold text-[#C4550B] shrink-0">
                        {isAr ? tpl.categoryAr : tpl.categoryFr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Customizable Message & Action Bar */}
          <div className="col-span-7 flex flex-col gap-3.5">
            <label htmlFor="ready-reply-textarea" className="scout-label mb-0">
              {isAr
                ? '3. معاينة وتخصيص نص الرسالة الجاهزة'
                : '3. Aperçu et personnalisation du message'}
            </label>
            <textarea
              id="ready-reply-textarea"
              data-testid="ready-reply-textarea"
              rows={5}
              value={messageDraft}
              onChange={(e) => setMessageDraft(e.target.value)}
              className="scout-input min-h-[140px] py-3 leading-relaxed resize-y"
            />

            {/* Styled Official Electronic Message Preview Card */}
            <div className="scout-message-card overflow-hidden">
              <div className="scout-message-header px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/assets/aistudio/emblem_osn_opt.webp"
                    alt="OSN"
                    className="w-8 h-8 rounded-full bg-white p-0.5 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold text-amber-200 truncate">
                      {isAr ? 'مراسلة إلكترونية رسمية — مندوبية جمعة سحيم' : 'Correspondance officielle — Jemaat Shaim'}
                    </p>
                    <p className="font-[var(--font-display)] font-extrabold text-[13px] leading-tight truncate">
                      {isAr ? activeTemplate.titleAr : activeTemplate.titleFr}
                    </p>
                  </div>
                </div>
                <span className="font-[var(--font-mono)] text-[11px] bg-white/15 px-2.5 py-0.5 rounded-md text-amber-100 shrink-0" dir="ltr">
                  {activeReg?.trackingCode ?? 'OSN-JS-2026'}
                </span>
              </div>
              <div className="p-4 space-y-2.5 text-[12.5px]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[#52657A] text-[11.5px] font-bold">
                  <span>
                    {isAr ? 'الموجّه إليه:' : 'Destinataire :'}{' '}
                    <strong className="text-[#073B70]">
                      {activeReg?.fullName ?? (isAr ? 'المنخرط / ولي الأمر' : 'Adhérent')}
                    </strong>
                  </span>
                  {activeReg && (
                    <span
                      className={
                        activeReg.status === 'approved'
                          ? 'text-emerald-700'
                          : activeReg.status === 'rejected'
                          ? 'text-red-700'
                          : 'text-[#C4550B]'
                      }
                    >
                      {statusDisplayName(activeReg.status, lang)}
                    </span>
                  )}
                </div>
                <div className="scout-message-quote px-3.5 py-2.5 text-[12.5px] text-[#1E293B] leading-relaxed whitespace-pre-line max-h-[140px] overflow-y-auto">
                  {messageDraft}
                </div>
              </div>
            </div>

            {replyFeedback && (
              <ScoutAlert
                variant="success"
                onDismiss={() => setReplyFeedback(null)}
                dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
              >
                {replyFeedback}
              </ScoutAlert>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="copy-ready-reply-btn"
                onClick={handleCopyReply}
                className="scout-btn scout-btn-outline min-h-[40px] px-3.5 text-[12.5px]"
              >
                {copiedReply ? (
                  <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <CopyIcon className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {copiedReply
                    ? isAr
                      ? 'تم النسخ!'
                      : 'Copié !'
                    : isAr
                    ? 'نسخ نص الرد'
                    : 'Copier'}
                </span>
              </button>

              <button
                type="button"
                data-testid="download-message-pdf-btn"
                disabled={!messageDraft.trim() || msgImageBusy}
                onClick={handleDownloadMessagePdf}
                className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[40px] px-3.5 text-[12.5px]"
              >
                {msgImageBusy ? (
                  <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <DownloadIcon className="w-4 h-4 shrink-0" />
                )}
                <span>PDF</span>
              </button>

              <button
                type="button"
                data-testid="download-message-png-btn"
                disabled={!messageDraft.trim() || msgImageBusy}
                onClick={handleDownloadMessageImage}
                className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[40px] px-3.5 text-[12.5px]"
              >
                {msgImageBusy ? (
                  <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <ImageFrameIcon className="w-4 h-4 shrink-0" />
                )}
                <span>{isAr ? 'صورة' : 'Image'}</span>
              </button>

              <button
                type="button"
                disabled={!activeReg || replyBusy}
                onClick={() => handleApplyReplyToFile(true)}
                className="scout-btn scout-btn-navy min-h-[40px] px-3.5 text-[12.5px]"
              >
                <CheckCircleIcon className="w-4 h-4 shrink-0" />
                <span>
                  {isAr ? 'اعتماد الرد بالملف' : 'Enregistrer au dossier'}
                </span>
              </button>

              <a
                href={buildWhatsAppUrl(
                  activeReg ? activeReg.whatsapp || activeReg.phone : '',
                  messageDraft
                )}
                target="_blank"
                rel="noreferrer"
                className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[40px] px-3.5 text-[12.5px]"
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'إرسال عبر واتساب' : 'WhatsApp'}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Section B: Registration Workflow Assistance (Quick Walk-In Enrollment + Dossier Readiness Queue) */}
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Direct Admin Enrollment Desk */}
        <form
          data-testid="admin-walkin-enroll-form"
          onSubmit={handleQuickEnrollSubmit}
          className="col-span-7 bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 space-y-4"
        >
          <div className="border-b border-[var(--scout-border-subtle)] pb-3 flex items-center gap-2.5">
            <UserPlusIcon className="w-5 h-5 text-[#F47721] shrink-0" />
            <div>
              <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                {isAr
                  ? 'قسم تسجيل المنخرطين المباشر (مكتب المندوبية)'
                  : 'Guichet d’inscription directe (Bureau de la délégation)'}
              </h3>
              <p className="text-[12.5px] text-[var(--scout-text-muted)]">
                {isAr
                  ? 'تسجيل سريع للمنخرطين الحاضرين بمقر دار الشباب وإدراجهم مباشرة في القاعدة واللوائح'
                  : 'Enregistrement rapide sur place des nouveaux adhérents au siège'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="desk-fullname" className="scout-label">
                {isAr ? 'الاسم الكامل *' : 'Nom complet *'}
              </label>
              <input
                id="desk-fullname"
                type="text"
                value={deskFullName}
                onChange={(e) => setDeskFullName(e.target.value)}
                className="scout-input"
              />
            </div>
            <div>
              <label htmlFor="desk-birthdate" className="scout-label">
                {isAr ? 'تاريخ الازدياد *' : 'Date de naissance *'}
              </label>
              <input
                id="desk-birthdate"
                type="date"
                dir="ltr"
                value={deskBirthDate}
                onChange={(e) => setDeskBirthDate(e.target.value)}
                className="scout-input"
              />
            </div>
            <div>
              <label htmlFor="desk-phone" className="scout-label">
                {isAr ? 'رقم الهاتف *' : 'Téléphone *'}
              </label>
              <input
                id="desk-phone"
                type="tel"
                dir="ltr"
                value={deskPhone}
                onChange={(e) => setDeskPhone(e.target.value)}
                placeholder="+212600000000"
                className="scout-input"
              />
            </div>
            <div>
              <label htmlFor="desk-email" className="scout-label">
                {isAr ? 'البريد الإلكتروني *' : 'E-mail *'}
              </label>
              <input
                id="desk-email"
                type="email"
                dir="ltr"
                value={deskEmail}
                onChange={(e) => setDeskEmail(e.target.value)}
                className="scout-input"
              />
            </div>
            <div>
              <label htmlFor="desk-troop" className="scout-label">
                {isAr ? 'الفوج الكشفي *' : 'Groupe scout *'}
              </label>
              <select
                id="desk-troop"
                value={deskTroop}
                onChange={(e) => setDeskTroop(e.target.value)}
                className="scout-input"
              >
                {SCOUT_TROOPS.map((tr) => {
                  const val = isAr ? tr.ar : tr.fr;
                  return (
                    <option key={tr.id} value={val}>
                      {val}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label htmlFor="desk-stage" className="scout-label">
                {isAr ? 'المرحلة الكشفية *' : 'Branche scoute *'}
              </label>
              <select
                id="desk-stage"
                value={deskStage}
                onChange={(e) => setDeskStage(e.target.value as ScoutStage)}
                className="scout-input"
              >
                {SCOUT_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {isAr ? st.ar : st.fr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="desk-city" className="scout-label">
                {isAr ? 'المدينة / النواحي *' : 'Ville *'}
              </label>
              <input
                id="desk-city"
                type="text"
                value={deskCity}
                onChange={(e) => setDeskCity(e.target.value)}
                className="scout-input"
              />
            </div>
            <div>
              <label htmlFor="desk-education" className="scout-label">
                {isAr ? 'المستوى الدراسي *' : 'Niveau scolaire *'}
              </label>
              <input
                id="desk-education"
                type="text"
                value={deskEducation}
                onChange={(e) => setDeskEducation(e.target.value)}
                className="scout-input"
              />
            </div>
            <div>
              <label htmlFor="desk-school" className="scout-label">
                {isAr ? 'المؤسسة التعليمية' : 'Établissement'}
              </label>
              <input
                id="desk-school"
                type="text"
                value={deskSchool}
                onChange={(e) => setDeskSchool(e.target.value)}
                className="scout-input"
              />
            </div>
            <div>
              <label htmlFor="desk-guardian" className="scout-label">
                {isAr ? 'اسم ولي الأمر' : 'Nom du tuteur'}
              </label>
              <input
                id="desk-guardian"
                type="text"
                value={deskGuardianName}
                onChange={(e) => setDeskGuardianName(e.target.value)}
                className="scout-input"
              />
            </div>
          </div>

          {deskFeedback && (
            <ScoutAlert
              variant={deskFeedback.type === 'ok' ? 'success' : 'error'}
              onDismiss={() => setDeskFeedback(null)}
              dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
            >
              {deskFeedback.text}
            </ScoutAlert>
          )}

          <button
            type="submit"
            disabled={deskBusy}
            className="scout-btn scout-btn-primary w-auto px-6"
          >
            <SendIcon className="w-4 h-4 shrink-0" />
            <span>
              {deskBusy
                ? isAr
                  ? 'جاري التسجيل...'
                  : 'Enregistrement...'
                : isAr
                ? 'حفظ وإدراج المنخرط في المنصة'
                : 'Enregistrer l’adhérent'}
            </span>
          </button>
        </form>

        {/* Dossier Readiness & Follow-up Queue */}
        <div
          data-testid="dossier-readiness-panel"
          className="col-span-5 bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 space-y-4"
        >
          <div className="border-b border-[var(--scout-border-subtle)] pb-3">
            <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
              {isAr ? 'متابعة جاهزية ملفات التسجيل' : 'Suivi de complétude des dossiers'}
            </h3>
            <p className="text-[12.5px] text-[var(--scout-text-muted)] mt-0.5 tabular-nums">
              {isAr
                ? `${pendingQueue.length} ملفات تحتاج إلى مراجعة أو استكمال`
                : `${pendingQueue.length} dossier(s) à examiner ou compléter`}
            </p>
          </div>

          {pendingQueue.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--scout-text-muted)]">
              {isAr
                ? 'جميع الملفات المسجلة مكتملة ومصادق عليها.'
                : 'Tous les dossiers sont complets et validés.'}
            </div>
          ) : (
            <div className="divide-y divide-[var(--scout-border-subtle)] max-h-[430px] overflow-y-auto">
              {pendingQueue.slice(0, 10).map((item) => {
                const hasPhoto = Boolean(item.photoDataUrl);
                const hasGuardian = Boolean(item.guardianName?.trim() || item.guardianPhone?.trim());
                return (
                  <div key={item.trackingCode} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[13.5px] text-[#073B70] truncate">
                        {item.fullName}
                      </p>
                      <p className="text-[11.5px] text-[var(--scout-text-muted)] mt-0.5">
                        {item.troop} · {hasPhoto ? (isAr ? 'صورة متوفرة' : 'Photo OK') : isAr ? 'بدون صورة' : 'Sans photo'} ·{' '}
                        {hasGuardian ? (isAr ? 'ولي الأمر مسجل' : 'Tuteur OK') : isAr ? 'بيانات الولي ناقصة' : 'Tuteur manquant'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCode(item.trackingCode);
                          setSelectedTemplateId(hasPhoto && hasGuardian ? 'welcome_accepted' : 'docs_missing');
                        }}
                        className="min-h-[32px] px-2.5 rounded border border-[var(--scout-border)] bg-[#F7F9FC] hover:bg-[#EAF2FA] text-[11.5px] font-bold text-[#073B70] cursor-pointer"
                      >
                        {isAr ? 'إعداد رد' : 'Répondre'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewForm(item)}
                        className="min-h-[32px] px-2.5 rounded border border-[var(--scout-border)] bg-white hover:bg-[#F7F9FC] text-[11.5px] font-bold text-[#C4550B] cursor-pointer"
                      >
                        {isAr ? 'الاستمارة' : 'Dossier'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
