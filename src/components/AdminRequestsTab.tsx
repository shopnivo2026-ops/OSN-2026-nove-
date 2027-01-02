import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  deleteAdminMemberDocument,
  fetchAdminActivityEnrollments,
  fetchAdminMemberDocuments,
  fetchAdminProfileChangeRequests,
  isUnauthorizedError,
  issueAdminMemberDocument,
  reviewAdminActivityEnrollment,
  reviewAdminProfileChangeRequest,
} from '../services/scoutService';
import {
  SENSITIVE_PROFILE_FIELDS,
  type ActivityEnrollmentRecord,
  type Language,
  type MemberDocumentKind,
  type MemberDocumentRecord,
  type ProfileChangeRequestRecord,
  type RegistrationRecord,
} from '../types/scout';
import type { RolePermissions } from '../utils/rbac';
import { validateDocumentFile } from '../utils/validation';
import { ScoutAlert } from './ScoutAlert';
import {
  CalendarCheckIcon,
  CheckCircleIcon,
  ClipboardListIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  RotateCcwIcon,
  SpinnerIcon,
  TrashIcon,
  UploadIcon,
  XCircleIcon,
} from './ScoutIcons';
import type { ScoutToastVariant } from './ScoutToast';

interface AdminRequestsTabProps {
  lang: Language;
  registrations: RegistrationRecord[];
  permissions: RolePermissions;
  onPendingCountChange?: (count: number) => void;
  onNotify?: (text: string, variant?: ScoutToastVariant) => void;
}

type RequestsSubTab = 'profile-changes' | 'enrollments' | 'documents';

export function AdminRequestsTab({
  lang,
  registrations,
  permissions,
  onPendingCountChange,
  onNotify,
}: AdminRequestsTabProps) {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<RequestsSubTab>(
    permissions.canManageRequests ? 'profile-changes' : 'documents'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [changeRequests, setChangeRequests] = useState<ProfileChangeRequestRecord[]>([]);
  const [enrollments, setEnrollments] = useState<ActivityEnrollmentRecord[]>([]);
  const [documents, setDocuments] = useState<MemberDocumentRecord[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Issue Document Form
  const [docTrackingCode, setDocTrackingCode] = useState('');
  const [docKind, setDocKind] = useState<MemberDocumentKind>('certificate');
  const [docTitleAr, setDocTitleAr] = useState('');
  const [docTitleFr, setDocTitleFr] = useState('');
  const [docFile, setDocFile] = useState<{
    fileName: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);
  const [docBusy, setDocBusy] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<MemberDocumentRecord | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqs, enrs, docs] = await Promise.all([
        permissions.canManageRequests ? fetchAdminProfileChangeRequests() : Promise.resolve([]),
        permissions.canManageRequests ? fetchAdminActivityEnrollments() : Promise.resolve([]),
        permissions.canManageDocuments ? fetchAdminMemberDocuments() : Promise.resolve([]),
      ]);
      setChangeRequests(reqs);
      setEnrollments(enrs);
      setDocuments(docs);
      const pending =
        reqs.filter((r) => r.status === 'pending').length +
        enrs.filter((e) => e.status === 'pending').length;
      onPendingCountChange?.(pending);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      setError(
        isAr
          ? 'تعذر تحميل الطلبات والوثائق من قاعدة البيانات.'
          : 'Impossible de charger les demandes et documents.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAr, onPendingCountChange, permissions.canManageDocuments, permissions.canManageRequests]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const fieldLabel = (key: string) => {
    const found = SENSITIVE_PROFILE_FIELDS.find((f) => f.key === key);
    return found ? (isAr ? found.ar : found.fr) : key;
  };

  const docKindLabel = (kind: MemberDocumentKind) => {
    switch (kind) {
      case 'certificate':
        return isAr ? 'شهادة مشاركة / تقدير' : 'Certificat';
      case 'attestation':
        return isAr ? 'شهادة انخراط' : 'Attestation d’adhésion';
      case 'identity':
        return isAr ? 'بطاقة / هوية كشفية' : 'Carte / identité';
      default:
        return isAr ? 'وثيقة إدارية' : 'Document administratif';
    }
  };

  const handleReviewChange = async (id: number, status: 'approved' | 'rejected') => {
    const key = `req-${id}`;
    setBusyId(key);
    setError(null);
    try {
      const updated = await reviewAdminProfileChangeRequest(id, status, noteDrafts[key] || '');
      setChangeRequests((prev) => {
        const next = prev.map((r) => (r.id === id ? updated : r));
        onPendingCountChange?.(
          next.filter((r) => r.status === 'pending').length +
            enrollments.filter((e) => e.status === 'pending').length
        );
        return next;
      });
      onNotify?.(
        status === 'approved'
          ? isAr
            ? 'تمت الموافقة على التعديل وتطبيقه تلقائياً في ملف المنخرط.'
            : 'Modification approuvée et appliquée.'
          : isAr
          ? 'تم رفض طلب التعديل وإشعار المنخرط.'
          : 'Demande refusée.',
        status === 'approved' ? 'success' : 'warning'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر معالجة طلب التعديل.'
          : 'Erreur lors du traitement.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewEnrollment = async (id: number, status: 'approved' | 'rejected') => {
    const key = `enr-${id}`;
    setBusyId(key);
    setError(null);
    try {
      const updated = await reviewAdminActivityEnrollment(id, status, noteDrafts[key] || '');
      setEnrollments((prev) => {
        const next = prev.map((e) => (e.id === id ? updated : e));
        onPendingCountChange?.(
          changeRequests.filter((r) => r.status === 'pending').length +
            next.filter((e) => e.status === 'pending').length
        );
        return next;
      });
      onNotify?.(
        status === 'approved'
          ? isAr
            ? 'تم قبول مشاركة المنخرط في النشاط.'
            : 'Participation approuvée.'
          : isAr
          ? 'تم رفض طلب المشاركة في النشاط.'
          : 'Demande refusée.',
        status === 'approved' ? 'success' : 'warning'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر معالجة طلب المشاركة.'
          : 'Erreur lors du traitement.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateDocumentFile(file);
    if (!check.valid) {
      setError(
        check.reason === 'size'
          ? isAr
            ? 'حجم الملف يتجاوز الحد الأقصى المسموح به (700 كيلوبايت).'
            : 'Le fichier dépasse la limite de 700 Ko.'
          : isAr
          ? 'صيغة الملف غير مدعومة (PDF, JPG, PNG, WebP فقط).'
          : 'Format non pris en charge (PDF, JPG, PNG, WebP uniquement).'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocFile({
          fileName: file.name,
          mimeType: file.type,
          dataUrl: reader.result,
        });
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleIssueDocument = async (e: FormEvent) => {
    e.preventDefault();
    if (!docTrackingCode || !docTitleAr.trim() || !docFile) {
      setError(
        isAr
          ? 'يرجى اختيار المنخرط وكتابة عنوان الوثيقة ورفع الملف.'
          : 'Veuillez sélectionner l’adhérent, le titre et le fichier.'
      );
      return;
    }
    setDocBusy(true);
    setError(null);
    try {
      const created = await issueAdminMemberDocument({
        trackingCode: docTrackingCode,
        kind: docKind,
        titleAr: docTitleAr.trim(),
        titleFr: docTitleFr.trim() || docTitleAr.trim(),
        fileName: docFile.fileName,
        mimeType: docFile.mimeType,
        fileDataUrl: docFile.dataUrl,
      });
      setDocuments((prev) => [created, ...prev]);
      setDocTitleAr('');
      setDocTitleFr('');
      setDocFile(null);
      onNotify?.(
        isAr ? 'تم إصدار الوثيقة وإرسال إشعار للمنخرط.' : 'Document émis et adhérent notifié.',
        'success'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر إصدار الوثيقة.'
          : 'Impossible d’émettre le document.'
      );
    } finally {
      setDocBusy(false);
    }
  };

  const handleDeleteDocument = async (id: number) => {
    setBusyId(`doc-${id}`);
    setError(null);
    try {
      await deleteAdminMemberDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      onNotify?.(isAr ? 'تم حذف الوثيقة.' : 'Document supprimé.', 'success');
    } catch {
      setError(isAr ? 'تعذر حذف الوثيقة.' : 'Impossible de supprimer le document.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingReqCount = changeRequests.filter((r) => r.status === 'pending').length;
  const pendingEnrCount = enrollments.filter((e) => e.status === 'pending').length;

  return (
    <div className="space-y-4">
      {/* Header & Sub-tabs */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ClipboardListIcon className="w-5 h-5 text-[#F47721] shrink-0" />
            <div>
              <h2 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                {isAr ? 'الطلبات والوثائق والشهادات' : 'Demandes, inscriptions et documents'}
              </h2>
              <p className="text-[12.5px] text-[var(--scout-text-muted)]">
                {isAr
                  ? 'معالجة طلبات تعديل البيانات الحساسة، طلبات المشاركة في الأنشطة، وإصدار الشهادات والوثائق.'
                  : 'Traitement des demandes de modification, inscriptions aux activités et émission de documents.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px]"
          >
            <RotateCcwIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--scout-border-subtle)] pt-3">
          {permissions.canManageRequests && (
            <>
              <button
                type="button"
                onClick={() => setSubTab('profile-changes')}
                className={`min-h-[38px] px-3.5 rounded-lg text-[12.5px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  subTab === 'profile-changes'
                    ? 'bg-[#073B70] text-white'
                    : 'bg-[#F3F6FA] text-[#243B53] hover:bg-[#E7EEF7]'
                }`}
              >
                <ClipboardListIcon className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? `تعديل البيانات (${pendingReqCount})`
                    : `Modifications (${pendingReqCount})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('enrollments')}
                className={`min-h-[38px] px-3.5 rounded-lg text-[12.5px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  subTab === 'enrollments'
                    ? 'bg-[#073B70] text-white'
                    : 'bg-[#F3F6FA] text-[#243B53] hover:bg-[#E7EEF7]'
                }`}
              >
                <CalendarCheckIcon className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? `طلبات الأنشطة (${pendingEnrCount})`
                    : `Activités (${pendingEnrCount})`}
                </span>
              </button>
            </>
          )}
          {permissions.canManageDocuments && (
            <button
              type="button"
              onClick={() => setSubTab('documents')}
              className={`min-h-[38px] px-3.5 rounded-lg text-[12.5px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                subTab === 'documents'
                  ? 'bg-[#073B70] text-white'
                  : 'bg-[#F3F6FA] text-[#243B53] hover:bg-[#E7EEF7]'
              }`}
            >
              <FileTextIcon className="w-4 h-4 shrink-0" />
              <span>
                {isAr ? `الوثائق والشهادات (${documents.length})` : `Documents (${documents.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <ScoutAlert variant="error" onDismiss={() => setError(null)} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
          {error}
        </ScoutAlert>
      )}

      {loading ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 flex items-center justify-center gap-2 text-[13.5px] font-bold text-[#073B70]">
          <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
          <span>{isAr ? 'جاري التحميل...' : 'Chargement...'}</span>
        </div>
      ) : subTab === 'profile-changes' ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
          {changeRequests.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-[var(--scout-text-muted)]">
              {isAr ? 'لا توجد طلبات تعديل بيانات حساسة حالياً.' : 'Aucune demande de modification.'}
            </p>
          ) : (
            <div className="divide-y divide-[var(--scout-border-subtle)]">
              {changeRequests.map((req) => {
                const key = `req-${req.id}`;
                const rowBusy = busyId === key;
                return (
                  <div key={req.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[14px] text-[#073B70]">{req.memberName}</span>
                        <span className="font-mono text-[11.5px] text-[#52657A]" dir="ltr">
                          {req.trackingCode}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                            req.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : req.status === 'rejected'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {req.status === 'approved'
                            ? isAr
                              ? 'مقبول'
                              : 'Approuvé'
                            : req.status === 'rejected'
                            ? isAr
                              ? 'مرفوض'
                              : 'Refusé'
                            : isAr
                            ? 'قيد الانتظار'
                            : 'En attente'}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#243B53]">
                        <strong>{fieldLabel(req.fieldName)}:</strong>{' '}
                        <span className="line-through text-slate-400">{req.oldValue || '—'}</span>{' '}
                        → <span className="font-bold text-[#073B70]">{req.newValue}</span>
                      </p>
                      {req.reason && (
                        <p className="text-[12px] text-[#52657A]">
                          {isAr ? 'السبب:' : 'Motif :'} {req.reason}
                        </p>
                      )}
                      {req.adminNote && (
                        <p className="text-[11.5px] text-[#C4550B]">
                          {isAr ? 'ملاحظة الإدارة:' : 'Note :'} {req.adminNote}
                        </p>
                      )}
                    </div>
                    {req.status === 'pending' && !permissions.isReadOnly && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={noteDrafts[key] || ''}
                          onChange={(e) => setNoteDrafts((d) => ({ ...d, [key]: e.target.value }))}
                          placeholder={isAr ? 'ملاحظة اختيارية...' : 'Note optionnelle...'}
                          className="scout-input min-h-[34px] py-1 text-[12px] w-48"
                        />
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => handleReviewChange(req.id, 'approved')}
                          className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[34px] px-3 text-[12px]"
                        >
                          <CheckCircleIcon className="w-3.5 h-3.5" />
                          <span>{isAr ? 'قبول وتطبيق' : 'Approuver'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => handleReviewChange(req.id, 'rejected')}
                          className="scout-btn bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 min-h-[34px] px-3 text-[12px]"
                        >
                          <XCircleIcon className="w-3.5 h-3.5" />
                          <span>{isAr ? 'رفض' : 'Refuser'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : subTab === 'enrollments' ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
          {enrollments.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-[var(--scout-text-muted)]">
              {isAr ? 'لا توجد طلبات مشاركة في الأنشطة حالياً.' : 'Aucune demande d’inscription.'}
            </p>
          ) : (
            <div className="divide-y divide-[var(--scout-border-subtle)]">
              {enrollments.map((enr) => {
                const key = `enr-${enr.id}`;
                const rowBusy = busyId === key;
                return (
                  <div key={enr.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[14px] text-[#073B70]">{enr.memberName}</span>
                        <span className="font-mono text-[11.5px] text-[#52657A]" dir="ltr">
                          {enr.trackingCode}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                            enr.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : enr.status === 'rejected'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {enr.status === 'approved'
                            ? isAr
                              ? 'مقبول'
                              : 'Approuvé'
                            : enr.status === 'rejected'
                            ? isAr
                              ? 'مرفوض'
                              : 'Refusé'
                            : isAr
                            ? 'قيد الانتظار'
                            : 'En attente'}
                        </span>
                      </div>
                      <p className="text-[13px] font-bold text-[#243B53]">
                        {isAr ? enr.activityTitleAr || `نشاط #${enr.activityId}` : enr.activityTitleFr || enr.activityTitleAr || `Activité #${enr.activityId}`}
                        {enr.activityDate ? ` · ${enr.activityDate}` : ''}
                      </p>
                      {enr.note && (
                        <p className="text-[12px] text-[#52657A]">{enr.note}</p>
                      )}
                    </div>
                    {enr.status === 'pending' && !permissions.isReadOnly && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={noteDrafts[key] || ''}
                          onChange={(e) => setNoteDrafts((d) => ({ ...d, [key]: e.target.value }))}
                          placeholder={isAr ? 'ملاحظة اختيارية...' : 'Note optionnelle...'}
                          className="scout-input min-h-[34px] py-1 text-[12px] w-48"
                        />
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => handleReviewEnrollment(enr.id, 'approved')}
                          className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[34px] px-3 text-[12px]"
                        >
                          <CheckCircleIcon className="w-3.5 h-3.5" />
                          <span>{isAr ? 'قبول' : 'Approuver'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => handleReviewEnrollment(enr.id, 'rejected')}
                          className="scout-btn bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 min-h-[34px] px-3 text-[12px]"
                        >
                          <XCircleIcon className="w-3.5 h-3.5" />
                          <span>{isAr ? 'رفض' : 'Refuser'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {!permissions.isReadOnly && permissions.canManageDocuments && (
            <form
              onSubmit={handleIssueDocument}
              className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-5 space-y-4"
            >
              <h3 className="font-[var(--font-display)] font-extrabold text-[15px] text-[#073B70]">
                {isAr ? 'إصدار شهادة أو وثيقة جديدة لمنخرط' : 'Émettre un document ou certificat'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="scout-label">{isAr ? 'المنخرط *' : 'Adhérent *'}</label>
                  <select
                    required
                    value={docTrackingCode}
                    onChange={(e) => setDocTrackingCode(e.target.value)}
                    className="scout-input"
                  >
                    <option value="">{isAr ? '-- اختر المنخرط --' : '-- Sélectionner --'}</option>
                    {registrations.map((r) => (
                      <option key={r.trackingCode} value={r.trackingCode}>
                        {r.fullName} ({r.trackingCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'نوع الوثيقة' : 'Type'}</label>
                  <select
                    value={docKind}
                    onChange={(e) => setDocKind(e.target.value as MemberDocumentKind)}
                    className="scout-input"
                  >
                    <option value="certificate">{isAr ? 'شهادة مشاركة / تقدير' : 'Certificat'}</option>
                    <option value="attestation">{isAr ? 'شهادة انخراط' : 'Attestation'}</option>
                    <option value="administrative">{isAr ? 'وثيقة إدارية' : 'Document administratif'}</option>
                    <option value="identity">{isAr ? 'بطاقة / هوية كشفية' : 'Carte scout'}</option>
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'العنوان بالعربية *' : 'Titre (AR) *'}</label>
                  <input
                    type="text"
                    required
                    value={docTitleAr}
                    onChange={(e) => setDocTitleAr(e.target.value)}
                    placeholder={isAr ? 'مثال: شهادة مشاركة المخيم الصيفي' : 'Titre en arabe'}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'العنوان بالفرنسية' : 'Titre (FR)'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={docTitleFr}
                    onChange={(e) => setDocTitleFr(e.target.value)}
                    placeholder="Certificat de participation"
                    className="scout-input"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="scout-btn scout-btn-outline min-h-[38px] px-4 text-[12.5px] cursor-pointer">
                  <UploadIcon className="w-4 h-4 shrink-0" />
                  <span>
                    {docFile
                      ? docFile.fileName
                      : isAr
                      ? 'رفع ملف (PDF أو صورة ≤ 700KB)'
                      : 'Importer un fichier (≤ 700 Ko)'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                <button type="submit" disabled={docBusy} className="scout-btn scout-btn-primary px-5">
                  {docBusy ? (
                    <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <FileTextIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span>{isAr ? 'إصدار وإشعار المنخرط' : 'Émettre et notifier'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
            {documents.length === 0 ? (
              <p className="p-8 text-center text-[13px] text-[var(--scout-text-muted)]">
                {isAr ? 'لا توجد وثائق أو شهادات صادرة بعد.' : 'Aucun document émis pour le moment.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--scout-border-subtle)]">
                {documents.map((doc) => (
                  <div key={doc.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#073B70]/10 text-[#073B70] flex items-center justify-center shrink-0">
                        <FileTextIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[13.5px] text-[#073B70] truncate">
                          {isAr ? doc.titleAr : doc.titleFr || doc.titleAr}
                        </p>
                        <p className="text-[11.5px] text-[#52657A]">
                          <span className="font-mono font-bold" dir="ltr">
                            {doc.trackingCode}
                          </span>{' '}
                          · {docKindLabel(doc.kind)} · {doc.fileName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[12px]"
                      >
                        <EyeIcon className="w-3.5 h-3.5" />
                        <span>{isAr ? 'معاينة' : 'Voir'}</span>
                      </button>
                      <a
                        href={doc.fileDataUrl}
                        download={doc.fileName}
                        className="w-8 h-[32px] rounded-md border border-[var(--scout-border)] bg-white text-[#073B70] hover:bg-[#F3F6FA] inline-flex items-center justify-center"
                        title={isAr ? 'تحميل' : 'Télécharger'}
                      >
                        <DownloadIcon className="w-3.5 h-3.5" />
                      </a>
                      {!permissions.isReadOnly && (
                        <button
                          type="button"
                          disabled={busyId === `doc-${doc.id}`}
                          onClick={() => handleDeleteDocument(doc.id)}
                          className="w-8 h-[32px] rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 inline-flex items-center justify-center cursor-pointer"
                          title={isAr ? 'حذف' : 'Supprimer'}
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {previewDoc && (
        <div
          className="fixed inset-0 z-[105] bg-slate-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <p className="font-bold text-[14px] text-[#073B70] truncate">
                {isAr ? previewDoc.titleAr : previewDoc.titleFr || previewDoc.titleAr}
              </p>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:text-red-700 cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100 p-4 overflow-auto flex items-center justify-center min-h-[360px]">
              {previewDoc.mimeType === 'application/pdf' ? (
                <object
                  data={previewDoc.fileDataUrl}
                  type="application/pdf"
                  className="w-full h-[65vh] rounded-lg bg-white"
                >
                  <p className="text-sm text-slate-600 p-4 text-center">
                    {isAr
                      ? 'يمكنك تحميل ملف PDF لعرضه.'
                      : 'Téléchargez le PDF pour l’afficher.'}
                  </p>
                </object>
              ) : (
                <img
                  src={previewDoc.fileDataUrl}
                  alt={previewDoc.fileName}
                  className="max-w-full max-h-[70vh] rounded-lg shadow object-contain bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
