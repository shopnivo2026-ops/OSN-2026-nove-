import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  updateRegistrationDetails,
  updateRegistrationStatus,
} from '../services/scoutService';
import {
  SCOUT_BRANCHES,
  SCOUT_STAGES,
  SCOUT_TROOPS,
  type ApplicationStatus,
  type Gender,
  type Language,
  type RegistrationRecord,
  type ScoutStage,
} from '../types/scout';
import type { RolePermissions } from '../utils/rbac';
import { stageDisplayName, statusDisplayName } from '../utils/adminAnalytics';
import { isSafeDocumentDataUrl, isSafePhotoDataUrl } from '../utils/validation';
import { ScoutAlert } from './ScoutAlert';
import {
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  PencilIcon,
  SaveIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  UserIcon,
  XCircleIcon,
} from './ScoutIcons';

interface AdminApplicationDetailModalProps {
  lang: Language;
  registration: RegistrationRecord;
  permissions: RolePermissions;
  busy?: boolean;
  onClose: () => void;
  onStatusUpdated: (
    updated: RegistrationRecord,
    activationInfo?: {
      username: string;
      activationCode: string;
      fullName: string;
      trackingCode: string;
      phone?: string;
      whatsapp?: string;
      troop?: string;
      expiresAtMs?: number;
    }
  ) => void;
  onDetailsSaved: (updated: RegistrationRecord) => void;
}

interface PreviewDoc {
  title: string;
  dataUrl: string;
  mimeType: string;
}

export function AdminApplicationDetailModal({
  lang,
  registration,
  permissions,
  busy = false,
  onClose,
  onStatusUpdated,
  onDetailsSaved,
}: AdminApplicationDetailModalProps) {
  const isAr = lang === 'ar';
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; text: string } | null>(
    null
  );
  const [adminNote, setAdminNote] = useState(registration.adminNote ?? '');
  const [rejectionMode, setRejectionMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState(registration.rejectionReason ?? '');
  const [previewDoc, setPreviewDoc] = useState<PreviewDoc | null>(null);

  const [editDraft, setEditDraft] = useState({
    fullName: registration.fullName,
    birthDate: registration.birthDate,
    gender: (registration.gender ?? 'male') as Gender,
    branch: registration.branch ?? SCOUT_BRANCHES[0].ar,
    troop: registration.troop,
    stage: registration.stage,
    patrol: registration.patrol ?? '',
    phone: registration.phone,
    whatsapp: registration.whatsapp ?? '',
    email: registration.email,
    city: registration.city,
    address: registration.address ?? '',
    educationLevel: registration.educationLevel,
    schoolName: registration.schoolName ?? '',
    guardianName: registration.guardianName ?? '',
    guardianPhone: registration.guardianPhone ?? '',
    emergencyContactName: registration.emergencyContactName ?? '',
    emergencyContactPhone: registration.emergencyContactPhone ?? '',
    talent: registration.talent ?? '',
    previousOrganization: registration.previousOrganization ?? '',
    nationalId: registration.nationalId ?? '',
  });

  useEffect(() => {
    setAdminNote(registration.adminNote ?? '');
    setRejectionReason(registration.rejectionReason ?? '');
    setEditDraft({
      fullName: registration.fullName,
      birthDate: registration.birthDate,
      gender: (registration.gender ?? 'male') as Gender,
      branch: registration.branch ?? SCOUT_BRANCHES[0].ar,
      troop: registration.troop,
      stage: registration.stage,
      patrol: registration.patrol ?? '',
      phone: registration.phone,
      whatsapp: registration.whatsapp ?? '',
      email: registration.email,
      city: registration.city,
      address: registration.address ?? '',
      educationLevel: registration.educationLevel,
      schoolName: registration.schoolName ?? '',
      guardianName: registration.guardianName ?? '',
      guardianPhone: registration.guardianPhone ?? '',
      emergencyContactName: registration.emergencyContactName ?? '',
      emergencyContactPhone: registration.emergencyContactPhone ?? '',
      talent: registration.talent ?? '',
      previousOrganization: registration.previousOrganization ?? '',
      nationalId: registration.nationalId ?? '',
    });
    setRejectionMode(false);
    setMode('view');
    setFeedback(null);
  }, [registration]);

  const docs: PreviewDoc[] = [];
  if (isSafeDocumentDataUrl(registration.nationalIdDocDataUrl)) {
    const dataUrl = registration.nationalIdDocDataUrl!;
    const mimeType = dataUrl.startsWith('data:application/pdf') ? 'application/pdf' : 'image/jpeg';
    docs.push({
      title: isAr ? 'نسخة البطاقة الوطنية' : 'Copie de la CIN',
      dataUrl,
      mimeType,
    });
  }
  if (isSafeDocumentDataUrl(registration.adminDocDataUrl)) {
    const dataUrl = registration.adminDocDataUrl!;
    const mimeType = dataUrl.startsWith('data:application/pdf') ? 'application/pdf' : 'image/jpeg';
    docs.push({
      title: isAr ? 'وثيقة إدارية' : 'Document administratif',
      dataUrl,
      mimeType,
    });
  }
  if (Array.isArray(registration.documents)) {
    registration.documents.forEach((doc, idx) => {
      if (isSafeDocumentDataUrl(doc.dataUrl)) {
        docs.push({
          title: doc.name || (isAr ? `وثيقة ${idx + 1}` : `Document ${idx + 1}`),
          dataUrl: doc.dataUrl,
          mimeType: doc.mimeType || 'application/pdf',
        });
      }
    });
  }

  const handleStatusSubmit = async (nextStatus: ApplicationStatus) => {
    if (nextStatus === 'rejected' && !rejectionReason.trim()) {
      setRejectionMode(true);
      setFeedback({
        variant: 'error',
        text: isAr
          ? 'يرجى كتابة سبب رفض الطلب قبل التأكيد.'
          : 'Veuillez préciser le motif de refus avant de confirmer.',
      });
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await updateRegistrationStatus(
        registration.trackingCode,
        nextStatus,
        adminNote.trim(),
        nextStatus === 'rejected' ? rejectionReason.trim() : undefined
      );
      const activationInfo =
        res.activationCode && res.memberUsername
          ? {
              username: res.memberUsername,
              activationCode: res.activationCode,
              fullName: res.record.fullName,
              trackingCode: res.record.trackingCode,
              phone: res.record.phone,
              whatsapp: res.record.whatsapp,
              troop: res.record.troop,
              expiresAtMs: res.activationExpiresAtMs,
            }
          : undefined;
      onStatusUpdated(res.record, activationInfo);
      setRejectionMode(false);
    } catch (err) {
      setFeedback({
        variant: 'error',
        text:
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر تحديث حالة الطلب.'
            : 'Impossible de mettre à jour le statut.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveDetails = async (e: FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setFeedback(null);
    try {
      const updated = await updateRegistrationDetails(registration.trackingCode, editDraft);
      onDetailsSaved(updated);
      setMode('view');
      setFeedback({
        variant: 'success',
        text: isAr ? 'تم حفظ تعديلات الملف بنجاح.' : 'Modifications enregistrées.',
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        text:
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر حفظ التعديلات.'
            : 'Impossible d’enregistrer les modifications.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const statusBadgeClass =
    registration.status === 'approved'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : registration.status === 'under_review'
      ? 'bg-blue-50 text-blue-700 border-blue-200'
      : registration.status === 'rejected'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';

  const isBusy = busy || actionBusy;

  const infoField = (label: string, value: string | undefined, ltr = false) => (
    <div className="bg-[#FAFBFD] border border-[var(--scout-border-subtle)] rounded-lg px-3 py-2.5">
      <p className="text-[11px] font-bold text-[#64748B]">{label}</p>
      <p
        className={`text-[13px] font-bold text-[#073B70] mt-0.5 break-words ${
          ltr ? 'font-mono' : ''
        }`}
        dir={ltr ? 'ltr' : undefined}
      >
        {value?.trim() || '—'}
      </p>
    </div>
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'تفاصيل طلب الانخراط' : 'Détails du dossier'}
    >
      <div className="bg-white border border-[var(--scout-border)] rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--scout-border-subtle)] bg-[#FAFBFD] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl border border-[var(--scout-border)] bg-white overflow-hidden shrink-0 flex items-center justify-center">
              {isSafePhotoDataUrl(registration.photoDataUrl) ? (
                <img
                  src={registration.photoDataUrl}
                  alt={registration.fullName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <UserIcon className="w-6 h-6 text-[#64748B]" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-[var(--font-display)] font-black text-[18px] text-[#073B70] truncate">
                  {registration.fullName}
                </h2>
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${statusBadgeClass}`}>
                  {statusDisplayName(registration.status, lang)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#52657A]">
                <span className="font-mono font-bold text-[#073B70]" dir="ltr">
                  {registration.trackingCode}
                </span>
                <span>· {stageDisplayName(registration.stage, lang)}</span>
                <span>· {registration.troop}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {permissions.canEditRegistrations && (
              <button
                type="button"
                onClick={() => setMode((m) => (m === 'edit' ? 'view' : 'edit'))}
                className={`scout-btn min-h-[34px] px-3 text-[12px] ${
                  mode === 'edit' ? 'scout-btn-navy' : 'scout-btn-outline'
                }`}
              >
                <PencilIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{mode === 'edit' ? (isAr ? 'إلغاء التعديل' : 'Annuler') : isAr ? 'تعديل الملف' : 'Modifier'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Fermer'}
              className="w-8 h-8 rounded-full border border-[var(--scout-border)] bg-white text-[#52657A] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto scout-dropdown-scroll p-5 space-y-5">
          {feedback && (
            <ScoutAlert
              variant={feedback.variant}
              onDismiss={() => setFeedback(null)}
              dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
            >
              {feedback.text}
            </ScoutAlert>
          )}

          {mode === 'edit' ? (
            <form onSubmit={handleSaveDetails} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="scout-label">{isAr ? 'الاسم الكامل' : 'Nom complet'}</label>
                  <input
                    type="text"
                    required
                    value={editDraft.fullName}
                    onChange={(e) => setEditDraft((d) => ({ ...d, fullName: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'تاريخ الازدياد' : 'Date de naissance'}</label>
                  <input
                    type="date"
                    required
                    value={editDraft.birthDate}
                    onChange={(e) => setEditDraft((d) => ({ ...d, birthDate: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'الجنس' : 'Genre'}</label>
                  <select
                    value={editDraft.gender}
                    onChange={(e) => setEditDraft((d) => ({ ...d, gender: e.target.value as Gender }))}
                    className="scout-input"
                  >
                    <option value="male">{isAr ? 'ذكر' : 'Masculin'}</option>
                    <option value="female">{isAr ? 'أنثى' : 'Féminin'}</option>
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'الفرع / المندوبية' : 'Branche'}</label>
                  <select
                    value={editDraft.branch}
                    onChange={(e) => setEditDraft((d) => ({ ...d, branch: e.target.value }))}
                    className="scout-input"
                  >
                    {SCOUT_BRANCHES.map((b) => (
                      <option key={b.ar} value={b.ar}>
                        {isAr ? b.ar : b.fr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'الفوج الكشفي' : 'Groupe scout'}</label>
                  <select
                    value={editDraft.troop}
                    onChange={(e) => setEditDraft((d) => ({ ...d, troop: e.target.value }))}
                    className="scout-input"
                  >
                    {SCOUT_TROOPS.map((t) => (
                      <option key={t.id} value={t.ar}>
                        {isAr ? t.ar : t.fr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'المرحلة الكشفية' : 'Branche d’âge'}</label>
                  <select
                    value={editDraft.stage}
                    onChange={(e) => setEditDraft((d) => ({ ...d, stage: e.target.value as ScoutStage }))}
                    className="scout-input"
                  >
                    {SCOUT_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isAr ? s.ar : s.fr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'الطليعة أو المجموعة' : 'Patrouille'}</label>
                  <input
                    type="text"
                    value={editDraft.patrol}
                    onChange={(e) => setEditDraft((d) => ({ ...d, patrol: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'رقم البطاقة الوطنية' : 'N° CIN'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editDraft.nationalId}
                    onChange={(e) => setEditDraft((d) => ({ ...d, nationalId: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'رقم الهاتف' : 'Téléphone'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={editDraft.phone}
                    onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'واتساب' : 'WhatsApp'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editDraft.whatsapp}
                    onChange={(e) => setEditDraft((d) => ({ ...d, whatsapp: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'البريد الإلكتروني' : 'Email'}</label>
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={editDraft.email}
                    onChange={(e) => setEditDraft((d) => ({ ...d, email: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'المدينة / النواحي' : 'Ville'}</label>
                  <input
                    type="text"
                    required
                    value={editDraft.city}
                    onChange={(e) => setEditDraft((d) => ({ ...d, city: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="scout-label">{isAr ? 'العنوان الكامل' : 'Adresse'}</label>
                  <input
                    type="text"
                    value={editDraft.address}
                    onChange={(e) => setEditDraft((d) => ({ ...d, address: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'المستوى الدراسي' : 'Niveau scolaire'}</label>
                  <input
                    type="text"
                    value={editDraft.educationLevel}
                    onChange={(e) => setEditDraft((d) => ({ ...d, educationLevel: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'المؤسسة التعليمية' : 'Établissement'}</label>
                  <input
                    type="text"
                    value={editDraft.schoolName}
                    onChange={(e) => setEditDraft((d) => ({ ...d, schoolName: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'اسم ولي الأمر' : 'Nom du tuteur'}</label>
                  <input
                    type="text"
                    value={editDraft.guardianName}
                    onChange={(e) => setEditDraft((d) => ({ ...d, guardianName: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'هاتف ولي الأمر' : 'Téléphone tuteur'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editDraft.guardianPhone}
                    onChange={(e) => setEditDraft((d) => ({ ...d, guardianPhone: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'جهة اتصال الطوارئ' : 'Contact urgence'}</label>
                  <input
                    type="text"
                    value={editDraft.emergencyContactName}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, emergencyContactName: e.target.value }))
                    }
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'هاتف الطوارئ' : 'Tél. urgence'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editDraft.emergencyContactPhone}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, emergencyContactPhone: e.target.value }))
                    }
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'المواهب والاهتمامات' : 'Talents'}</label>
                  <input
                    type="text"
                    value={editDraft.talent}
                    onChange={(e) => setEditDraft((d) => ({ ...d, talent: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="scout-label">{isAr ? 'الانخراط السابق' : 'Expérience antérieure'}</label>
                  <input
                    type="text"
                    value={editDraft.previousOrganization}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, previousOrganization: e.target.value }))
                    }
                    className="scout-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--scout-border-subtle)]">
                <button
                  type="button"
                  onClick={() => setMode('view')}
                  className="scout-btn scout-btn-outline"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button type="submit" disabled={isBusy} className="scout-btn scout-btn-primary px-5">
                  {isBusy ? (
                    <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <SaveIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span>{isAr ? 'حفظ التعديلات' : 'Enregistrer'}</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Section 1: Identity & Scout Info */}
              <div className="space-y-2.5">
                <h3 className="text-[13px] font-extrabold text-[#073B70] border-b border-[var(--scout-border-subtle)] pb-1.5">
                  {isAr ? 'الهوية والانتماء الكشفي' : 'Identité et appartenance scoute'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {infoField(isAr ? 'الاسم الكامل' : 'Nom complet', registration.fullName)}
                  {infoField(isAr ? 'تاريخ الازدياد' : 'Date de naissance', registration.birthDate, true)}
                  {infoField(
                    isAr ? 'الجنس' : 'Genre',
                    registration.gender === 'female' ? (isAr ? 'أنثى' : 'Féminin') : isAr ? 'ذكر' : 'Masculin'
                  )}
                  {infoField(isAr ? 'الفرع / المندوبية' : 'Branche', registration.branch)}
                  {infoField(isAr ? 'الفوج الكشفي' : 'Groupe scout', registration.troop)}
                  {infoField(isAr ? 'المرحلة الكشفية' : 'Branche d’âge', stageDisplayName(registration.stage, lang))}
                  {infoField(isAr ? 'الطليعة / المجموعة' : 'Patrouille', registration.patrol)}
                  {infoField(isAr ? 'رقم البطاقة الوطنية' : 'N° CIN', registration.nationalId, true)}
                  {infoField(isAr ? 'المستوى الدراسي' : 'Niveau scolaire', registration.educationLevel)}
                  {infoField(isAr ? 'المؤسسة التعليمية' : 'Établissement', registration.schoolName)}
                  {infoField(isAr ? 'المواهب والاهتمامات' : 'Talents', registration.talent)}
                  {infoField(isAr ? 'الانخراط السابق' : 'Expérience antérieure', registration.previousOrganization)}
                </div>
              </div>

              {/* Section 2: Contact & Emergency */}
              <div className="space-y-2.5">
                <h3 className="text-[13px] font-extrabold text-[#073B70] border-b border-[var(--scout-border-subtle)] pb-1.5">
                  {isAr ? 'معلومات التواصل وولي الأمر والطوارئ' : 'Contact, tuteur et urgence'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {infoField(isAr ? 'رقم الهاتف' : 'Téléphone', registration.phone, true)}
                  {infoField(isAr ? 'واتساب' : 'WhatsApp', registration.whatsapp, true)}
                  {infoField(isAr ? 'البريد الإلكتروني' : 'Email', registration.email, true)}
                  {infoField(isAr ? 'المدينة / النواحي' : 'Ville', registration.city)}
                  {infoField(isAr ? 'العنوان' : 'Adresse', registration.address)}
                  {infoField(isAr ? 'اسم ولي الأمر' : 'Nom du tuteur', registration.guardianName)}
                  {infoField(isAr ? 'هاتف ولي الأمر' : 'Tél. tuteur', registration.guardianPhone, true)}
                  {infoField(isAr ? 'جهة اتصال الطوارئ' : 'Contact urgence', registration.emergencyContactName)}
                  {infoField(isAr ? 'هاتف الطوارئ' : 'Tél. urgence', registration.emergencyContactPhone, true)}
                </div>
              </div>

              {/* Section 3: Documents */}
              <div className="space-y-2.5">
                <h3 className="text-[13px] font-extrabold text-[#073B70] border-b border-[var(--scout-border-subtle)] pb-1.5">
                  {isAr ? `الوثائق المرفقة (${docs.length})` : `Documents joints (${docs.length})`}
                </h3>
                {docs.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--scout-text-muted)]">
                    {isAr ? 'لا توجد وثائق مرفقة بهذا الطلب.' : 'Aucun document joint.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {docs.map((doc, idx) => (
                      <div
                        key={`${doc.title}-${idx}`}
                        className="flex items-center justify-between gap-2 bg-[#FAFBFD] border border-[var(--scout-border)] rounded-xl p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[#073B70]/10 text-[#073B70] flex items-center justify-center shrink-0">
                            <FileTextIcon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-bold text-[#073B70] truncate">
                              {doc.title}
                            </p>
                            <p className="text-[11px] text-[#64748B]">{doc.mimeType}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="scout-btn scout-btn-outline min-h-[30px] px-2.5 text-[11.5px]"
                          >
                            <EyeIcon className="w-3.5 h-3.5" />
                            <span>{isAr ? 'معاينة' : 'Voir'}</span>
                          </button>
                          <a
                            href={doc.dataUrl}
                            download={doc.title}
                            className="w-8 h-[30px] rounded-md border border-[var(--scout-border)] bg-white text-[#073B70] hover:bg-[#F3F6FA] inline-flex items-center justify-center"
                            title={isAr ? 'تحميل' : 'Télécharger'}
                          >
                            <DownloadIcon className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 4: Consents & Review Info */}
              <div className="space-y-2.5">
                <h3 className="text-[13px] font-extrabold text-[#073B70] border-b border-[var(--scout-border-subtle)] pb-1.5">
                  {isAr ? 'الموافقات القانونية وحالة المراجعة' : 'Consentements et suivi'}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      ok: Boolean(registration.acceptedRules),
                      label: isAr ? 'النظام الداخلي' : 'Règlement intérieur',
                    },
                    {
                      ok: Boolean(registration.acceptedDataProcessing),
                      label: isAr ? 'معالجة البيانات' : 'Traitement des données',
                    },
                    {
                      ok: Boolean(registration.confirmedAccuracy),
                      label: isAr ? 'تأكيد صحة المعلومات' : 'Exactitude confirmée',
                    },
                  ].map((item) => (
                    <span
                      key={item.label}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-bold border ${
                        item.ok
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      <ShieldCheckIcon className="w-3.5 h-3.5" />
                      {item.label}: {item.ok ? (isAr ? 'موافق' : 'Oui') : isAr ? 'غير مؤكد' : 'Non'}
                    </span>
                  ))}
                </div>

                {registration.rejectionReason && (
                  <ScoutAlert variant="error">
                    <strong>{isAr ? 'سبب الرفض المسجل: ' : 'Motif de refus : '}</strong>
                    {registration.rejectionReason}
                  </ScoutAlert>
                )}

                {registration.reviewedBy && (
                  <p className="text-[11.5px] text-[#64748B]">
                    {isAr ? 'آخر مراجعة بواسطة:' : 'Dernière révision par :'}{' '}
                    <strong className="text-[#073B70] font-mono">{registration.reviewedBy}</strong>
                    {registration.reviewedAtMs
                      ? ` · ${new Date(registration.reviewedAtMs).toLocaleString(
                          isAr ? 'ar-MA' : 'fr-FR'
                        )}`
                      : ''}
                  </p>
                )}
              </div>

              {/* Admin Action Panel */}
              {!permissions.isReadOnly && permissions.canApproveRegistrations && (
                <div className="bg-[#F5F8FC] border border-[#D7E0EC] rounded-xl p-4 space-y-3">
                  <div className="space-y-1.5">
                    <label htmlFor="modal-admin-note" className="scout-label mb-0">
                      {isAr ? 'ملاحظة الإدارة (اختيارية، تظهر للمنخرط)' : 'Note administrative (optionnelle)'}
                    </label>
                    <textarea
                      id="modal-admin-note"
                      rows={2}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder={
                        isAr
                          ? 'أضف ملاحظة أو موعد الحضور لإتمام الملف...'
                          : 'Ajoutez une note ou un rendez-vous...'
                      }
                      className="scout-input resize-y"
                    />
                  </div>

                  {rejectionMode && (
                    <div className="space-y-1.5 bg-red-50/70 border border-red-200 rounded-lg p-3">
                      <label htmlFor="modal-reject-reason" className="text-[12px] font-bold text-red-800 block">
                        {isAr ? 'سبب رفض الطلب (إلزامي) *' : 'Motif du refus (obligatoire) *'}
                      </label>
                      <textarea
                        id="modal-reject-reason"
                        rows={2}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder={
                          isAr
                            ? 'مثال: وثيقة الهوية غير واضحة أو السن غير مطابق للمرحلة...'
                            : 'Ex : pièce illisible ou âge non conforme...'
                        }
                        className="scout-input border-red-300 focus:border-red-500 resize-y"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {registration.status !== 'under_review' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusSubmit('under_review')}
                        className="scout-btn bg-blue-600 hover:bg-blue-700 text-white min-h-[38px] px-4 text-[12.5px]"
                      >
                        <ClockIcon className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'وضع قيد المراجعة' : 'Mettre en révision'}</span>
                      </button>
                    )}

                    {rejectionMode ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setRejectionMode(false)}
                          className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
                        >
                          {isAr ? 'إلغاء الرفض' : 'Annuler'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusSubmit('rejected')}
                          className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[38px] px-4 text-[12.5px]"
                        >
                          {isBusy ? (
                            <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                          ) : (
                            <XCircleIcon className="w-4 h-4 shrink-0" />
                          )}
                          <span>{isAr ? 'تأكيد الرفض' : 'Confirmer le refus'}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectionMode(true);
                          setFeedback(null);
                        }}
                        className="scout-btn bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 min-h-[38px] px-4 text-[12.5px]"
                      >
                        <XCircleIcon className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'رفض الطلب' : 'Refuser'}</span>
                      </button>
                    )}

                    {registration.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusSubmit('approved')}
                        className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[38px] px-5 text-[12.5px]"
                      >
                        {isBusy ? (
                          <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                        ) : (
                          <CheckCircleIcon className="w-4 h-4 shrink-0" />
                        )}
                        <span>{isAr ? 'قبول وتفعيل الحساب' : 'Approuver & activer'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Inline Document Preview Sub-Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[110] bg-slate-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <p className="font-bold text-[14px] text-[#073B70] truncate">{previewDoc.title}</p>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.dataUrl}
                  download={previewDoc.title}
                  className="scout-btn scout-btn-outline min-h-[32px] px-3 text-[12px]"
                >
                  <DownloadIcon className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تحميل' : 'Télécharger'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:text-red-700 cursor-pointer"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-4 overflow-auto flex items-center justify-center min-h-[360px]">
              {previewDoc.mimeType === 'application/pdf' ? (
                <object
                  data={previewDoc.dataUrl}
                  type="application/pdf"
                  className="w-full h-[65vh] rounded-lg bg-white"
                >
                  <p className="text-sm text-slate-600 p-4 text-center">
                    {isAr
                      ? 'لا يدعم المتصفح معاينة PDF مباشرة؛ يمكنك تحميل الملف.'
                      : 'Aperçu PDF indisponible ; téléchargez le fichier.'}
                  </p>
                </object>
              ) : (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.title}
                  className="max-w-full max-h-[70vh] rounded-lg shadow object-contain bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
