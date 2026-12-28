import { useMemo, useState } from 'react';
import { useAdminCollection } from '../hooks/useAdminCollection';
import type { Language, RegistrationRecord } from '../types/scout';
import { stageDisplayName } from '../utils/adminAnalytics';
import {
  buildAttendanceWordDoc,
  buildCsvDocument,
  buildExcelTableDocument,
  triggerFileDownload,
  type AttendanceSessionRecord,
  type AttendanceStatus,
} from '../utils/adminExports';
import {
  exportOfficialDocumentA4Pdf,
  exportOfficialDocumentImage,
  type OfficialImageDocumentSpec,
} from '../utils/adminImageExport';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { ScoutAlert } from './ScoutAlert';
import {
  ClipboardCheckIcon,
  DownloadIcon,
  EyeIcon,
  ImageFrameIcon,
  PlusIcon,
  SaveIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
  UserIcon,
} from './ScoutIcons';

interface AdminAttendanceTabProps {
  lang: Language;
  registrations: RegistrationRecord[];
}

const LEGACY_STORAGE_KEY = 'osn_admin_attendance_sessions_v1';
const EMPTY_SESSIONS: AttendanceSessionRecord[] = [];

export function AdminAttendanceTab({ lang, registrations }: AdminAttendanceTabProps) {
  const isAr = lang === 'ar';
  const todayIso = new Date().toISOString().slice(0, 10);

  const {
    value: sessions,
    setValue: setSessions,
    loading: loadingSessions,
    error: saveError,
    clearError,
  } = useAdminCollection<AttendanceSessionRecord[]>('attendance_sessions', EMPTY_SESSIONS, {
    legacyStorageKey: LEGACY_STORAGE_KEY,
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionTitle, setSessionTitle] = useState(
    isAr ? 'الاجتماع الأسبوعي العام' : 'Réunion hebdomadaire générale'
  );
  const [sessionDate, setSessionDate] = useState(todayIso);
  const [troopFilter, setTroopFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [entries, setEntries] = useState<Record<string, AttendanceStatus>>({});
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'info' | 'warning'; text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);

  const approvedMembers = useMemo(
    () => registrations.filter((r) => r.status === 'approved'),
    [registrations]
  );

  const uniqueTroops = useMemo(() => {
    const set = new Set<string>();
    approvedMembers.forEach((m) => {
      if (m.troop) set.add(m.troop);
    });
    return Array.from(set);
  }, [approvedMembers]);

  const sessionMembers = useMemo(() => {
    if (troopFilter === 'all') return approvedMembers;
    return approvedMembers.filter((m) => m.troop === troopFilter);
  }, [approvedMembers, troopFilter]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessionMembers;
    return sessionMembers.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.trackingCode.toLowerCase().includes(q) ||
        m.troop.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q)
    );
  }, [sessionMembers, searchQuery]);

  // Consistent effective status helper so counts always match displayed rows
  const getEffectiveStatus = (code: string): AttendanceStatus => entries[code] ?? 'present';

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let excused = 0;
    for (const m of sessionMembers) {
      const st = entries[m.trackingCode] ?? 'present';
      if (st === 'present') present++;
      else if (st === 'absent') absent++;
      else excused++;
    }
    const total = sessionMembers.length;
    const rate = total > 0 ? Math.round(((present + excused) / total) * 100) : 0;
    return { total, present, absent, excused, rate };
  }, [sessionMembers, entries]);

  const flash = (text: string, variant: 'success' | 'info' | 'warning' = 'success') => {
    setFeedback({ variant, text });
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const setStatus = (code: string, status: AttendanceStatus) => {
    setEntries((prev) => ({ ...prev, [code]: status }));
  };

  const handleMarkVisible = (status: AttendanceStatus) => {
    setEntries((prev) => {
      const next = { ...prev };
      for (const m of filteredMembers) {
        next[m.trackingCode] = status;
      }
      return next;
    });
    flash(
      status === 'present'
        ? isAr
          ? 'تم تحديد المعروضين كحاضرين.'
          : 'Membres affichés marqués présents.'
        : status === 'absent'
        ? isAr
          ? 'تم تحديد المعروضين كغائبين.'
          : 'Membres affichés marqués absents.'
        : isAr
        ? 'تم تحديد المعروضين كمعذورين.'
        : 'Membres affichés marqués excusés.'
    );
  };

  const handleSaveSession = () => {
    const cleanTitle = sessionTitle.trim() || (isAr ? 'حصة بدون عنوان' : 'Séance sans titre');
    const snapshotEntries: Record<string, AttendanceStatus> = {};
    for (const m of sessionMembers) {
      snapshotEntries[m.trackingCode] = getEffectiveStatus(m.trackingCode);
    }
    const id = activeSessionId ?? `att-${Date.now()}`;
    const record: AttendanceSessionRecord = {
      id,
      title: cleanTitle,
      date: sessionDate || todayIso,
      troopFilter,
      entries: snapshotEntries,
      savedAtMs: Date.now(),
    };
    setSessions((prev) => {
      const exists = prev.some((s) => s.id === id);
      if (exists) {
        return prev.map((s) => (s.id === id ? record : s));
      }
      return [record, ...prev];
    });
    setActiveSessionId(id);
    flash(
      isAr
        ? 'تم حفظ كشف الحضور بنجاح في سجل الحصص.'
        : 'Feuille de présence enregistrée avec succès.'
    );
  };

  const handleLoadSession = (id: string) => {
    if (!id) {
      setActiveSessionId(null);
      setSessionTitle(isAr ? 'الاجتماع الأسبوعي العام' : 'Réunion hebdomadaire générale');
      setSessionDate(todayIso);
      setTroopFilter('all');
      setEntries({});
      return;
    }
    const found = sessions.find((s) => s.id === id);
    if (!found) return;
    setActiveSessionId(found.id);
    setSessionTitle(found.title);
    setSessionDate(found.date);
    setTroopFilter(found.troopFilter);
    setEntries({ ...found.entries });
    flash(isAr ? `تم تحميل حصة "${found.title}".` : `Séance "${found.title}" chargée.`, 'info');
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
      setEntries({});
    }
    flash(isAr ? 'تم حذف الحصة من السجل.' : 'Séance supprimée.', 'warning');
  };

  const statusText = (st: AttendanceStatus) => {
    if (st === 'absent') return isAr ? 'غائب' : 'Absent';
    if (st === 'excused') return isAr ? 'معذور' : 'Excusé';
    return isAr ? 'حاضر' : 'Présent';
  };

  const exportMeta = () => {
    const headers = isAr
      ? ['ر.ت', 'رمز التتبع', 'الاسم الكامل', 'الفوج', 'المرحلة', 'الهاتف', 'الحالة']
      : ['N°', 'Code', 'Nom complet', 'Groupe', 'Branche', 'Téléphone', 'Statut'];
    const rows = sessionMembers.map((m, idx) => [
      idx + 1,
      m.trackingCode,
      m.fullName,
      m.troop,
      stageDisplayName(m.stage, lang),
      m.phone,
      statusText(getEffectiveStatus(m.trackingCode)),
    ]);
    return { headers, rows };
  };

  const handleExportCsv = () => {
    const { headers, rows } = exportMeta();
    const csv = buildCsvDocument(headers, rows);
    triggerFileDownload(csv, 'text/csv;charset=utf-8;', `osn-attendance-${sessionDate || todayIso}.csv`);
  };

  const handleExportExcel = () => {
    const { headers, rows } = exportMeta();
    const html = buildExcelTableDocument({
      lang,
      sheetName: isAr ? 'سجل الحضور' : 'Presences',
      title: isAr ? `كشف الحضور والغياب — ${sessionTitle}` : `Présences — ${sessionTitle}`,
      subtitle: isAr
        ? `التاريخ: ${sessionDate} · الحاضرون: ${summary.present} · الغائبون: ${summary.absent} · المعذورون: ${summary.excused} · المواظبة: ${summary.rate}%`
        : `Date : ${sessionDate} · Présents : ${summary.present} · Absents : ${summary.absent} · Excusés : ${summary.excused} · Taux : ${summary.rate}%`,
      headers,
      rows,
    });
    triggerFileDownload(html, 'application/vnd.ms-excel;charset=utf-8;', `osn-attendance-${sessionDate || todayIso}.xls`);
  };

  const handleExportWord = () => {
    const html = buildAttendanceWordDoc(
      { title: sessionTitle, date: sessionDate, troopFilter },
      sessionMembers,
      entries,
      lang
    );
    triggerFileDownload(html, 'application/msword;charset=utf-8;', `osn-attendance-${sessionDate || todayIso}.doc`);
  };

  const buildAttendanceSpec = (): OfficialImageDocumentSpec => {
    const headers = isAr
      ? ['#', 'رمز التتبع', 'الاسم الكامل', 'الفوج', 'المرحلة', 'الهاتف', 'الحالة', 'ملاحظة']
      : ['#', 'Code', 'Nom complet', 'Groupe', 'Branche', 'Tél.', 'Statut', 'Obs.'];
    const rows = sessionMembers.map((m, idx) => [
      idx + 1,
      m.trackingCode,
      m.fullName,
      m.troop,
      stageDisplayName(m.stage, lang),
      m.phone,
      statusText(getEffectiveStatus(m.trackingCode)),
      '',
    ]);
    return {
      lang,
      filename: `osn-attendance-${sessionDate || todayIso}`,
      orientation: 'landscape',
      title: isAr ? `كشف الحضور والغياب — ${sessionTitle}` : `Feuille de présence — ${sessionTitle}`,
      subtitle:
        troopFilter === 'all'
          ? isAr
            ? 'جميع الأفواج الكشفية بمندوبية جمعة سحيم'
            : 'Tous les groupes scouts — Jemaat Shaim'
          : troopFilter,
      metaLine: isAr
        ? `تاريخ الحصة: ${sessionDate || todayIso} · إجمالي المنخرطين: ${summary.total}`
        : `Date : ${sessionDate || todayIso} · Effectif : ${summary.total}`,
      metrics: [
        { label: isAr ? 'الحاضرون' : 'Présents', value: summary.present, tone: 'emerald' },
        { label: isAr ? 'الغائبون' : 'Absents', value: summary.absent, tone: 'red' },
        { label: isAr ? 'المعذورون' : 'Excusés', value: summary.excused, tone: 'amber' },
        { label: isAr ? 'نسبة المواظبة' : 'Taux', value: `${summary.rate}%`, tone: 'navy' },
      ],
      table: {
        headers,
        rows,
        colWeights: [0.45, 1.35, 1.9, 1.25, 1.0, 1.15, 0.9, 1.15],
      },
      signatures: isAr
        ? ['توقيع مسؤول الحصة / القائد', 'إمضاء وخاتم مندوب جمعة سحيم']
        : ['Signature du responsable de séance', 'Cachet et signature du Délégué'],
    };
  };

  const handleDownloadPdf = async () => {
    if (sessionMembers.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentA4Pdf(buildAttendanceSpec());
    } finally {
      setImageBusy(false);
    }
  };

  const handleDownloadImage = async () => {
    if (sessionMembers.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentImage(buildAttendanceSpec());
    } finally {
      setImageBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Control Panel */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardCheckIcon className="w-5 h-5 text-[#F47721] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70] leading-snug">
                {isAr ? 'تسجيل الغياب والحضور' : 'Registre des présences et absences'}
              </h2>
              <p className="text-[12.5px] text-[var(--scout-text-muted)]">
                {isAr
                  ? 'حفظ حصص الحضور حسب النشاط والتاريخ مع كشف رسمي قابل للمعاينة والتحميل.'
                  : 'Archivage des séances par activité et date avec export officiel.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveSession}
              disabled={sessionMembers.length === 0}
              className="scout-btn scout-btn-primary min-h-[38px] px-3.5 text-[12.5px]"
            >
              <SaveIcon className="w-4 h-4 shrink-0" />
              <span>{activeSessionId ? (isAr ? 'تحديث الحصة' : 'Mettre à jour') : (isAr ? 'حفظ الحصة' : 'Enregistrer')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              disabled={sessionMembers.length === 0}
              className="scout-btn scout-btn-navy min-h-[38px] px-3.5 text-[12.5px]"
            >
              <EyeIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'معاينة وتحميل الكشف' : 'Aperçu & export'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={sessionMembers.length === 0 || imageBusy}
              className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[38px] px-3.5 text-[12.5px]"
            >
              {imageBusy ? (
                <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <DownloadIcon className="w-4 h-4 shrink-0" />
              )}
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={sessionMembers.length === 0 || imageBusy}
              className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[38px] px-3.5 text-[12.5px]"
            >
              {imageBusy ? (
                <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <ImageFrameIcon className="w-4 h-4 shrink-0" />
              )}
              <span>{isAr ? 'صورة' : 'Image'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={sessionMembers.length === 0}
              className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
            >
              <DownloadIcon className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportWord}
              disabled={sessionMembers.length === 0}
              className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
            >
              <DownloadIcon className="w-4 h-4 text-[#073B70] shrink-0" />
              <span>Word</span>
            </button>
          </div>
        </div>

        {/* Session Inputs */}
        <div className="grid grid-cols-4 gap-3">
          <div>
            <label htmlFor="att-title" className="scout-label">
              {isAr ? 'عنوان الحصة / النشاط' : 'Titre de la séance'}
            </label>
            <input
              id="att-title"
              type="text"
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              className="scout-input"
            />
          </div>
          <div>
            <label htmlFor="att-date" className="scout-label">
              {isAr ? 'التاريخ' : 'Date'}
            </label>
            <input
              id="att-date"
              type="date"
              dir="ltr"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="scout-input"
            />
          </div>
          <div>
            <label htmlFor="att-troop" className="scout-label">
              {isAr ? 'الفوج الكشفي' : 'Groupe scout'}
            </label>
            <select
              id="att-troop"
              value={troopFilter}
              onChange={(e) => setTroopFilter(e.target.value)}
              className="scout-input"
            >
              <option value="all">{isAr ? 'جميع الأفواج' : 'Tous les groupes'}</option>
              {uniqueTroops.map((tr) => (
                <option key={tr} value={tr}>
                  {tr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="att-history" className="scout-label">
              {isAr ? `الحصص المحفوظة (${sessions.length})` : `Historique (${sessions.length})`}
            </label>
            <div className="flex items-center gap-1.5">
              <select
                id="att-history"
                value={activeSessionId ?? ''}
                onChange={(e) => handleLoadSession(e.target.value)}
                className="scout-input flex-1 min-w-0"
              >
                <option value="">{isAr ? '+ حصة جديدة' : '+ Nouvelle séance'}</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.date} — {s.title}
                  </option>
                ))}
              </select>
              {activeSessionId && (
                <>
                  <button
                    type="button"
                    onClick={() => handleLoadSession('')}
                    title={isAr ? 'بدء حصة جديدة' : 'Nouvelle séance'}
                    aria-label={isAr ? 'بدء حصة جديدة' : 'Nouvelle séance'}
                    className="w-[40px] h-[40px] rounded-[var(--radius-md)] border border-[var(--scout-border)] bg-[#F7F9FC] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <PlusIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSession(activeSessionId)}
                    title={isAr ? 'حذف الحصة المحفوظة' : 'Supprimer la séance'}
                    aria-label={isAr ? 'حذف الحصة المحفوظة' : 'Supprimer la séance'}
                    className="w-[40px] h-[40px] rounded-[var(--radius-md)] border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Metrics Strip (Single flat surface, unboxed hairline dividers) */}
        <div className="grid grid-cols-4 divide-x divide-x-reverse border border-[var(--scout-border-subtle)] divide-[var(--scout-border-subtle)] rounded-lg bg-[#FAFBFD]">
          <div className="px-4 py-3 text-center">
            <p className="text-[11.5px] font-bold text-[#64748B]">{isAr ? 'الحاضرون' : 'Présents'}</p>
            <p className="font-[var(--font-display)] font-black text-[22px] text-emerald-700 tabular-nums">
              {summary.present}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="text-[11.5px] font-bold text-[#64748B]">{isAr ? 'الغائبون' : 'Absents'}</p>
            <p className="font-[var(--font-display)] font-black text-[22px] text-red-700 tabular-nums">
              {summary.absent}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="text-[11.5px] font-bold text-[#64748B]">{isAr ? 'المعذورون' : 'Excusés'}</p>
            <p className="font-[var(--font-display)] font-black text-[22px] text-amber-700 tabular-nums">
              {summary.excused}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="text-[11.5px] font-bold text-[#64748B]">{isAr ? 'نسبة المواظبة' : 'Taux'}</p>
            <p className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] tabular-nums">
              {summary.rate}%
            </p>
          </div>
        </div>
      </div>

      {saveError && (
        <ScoutAlert
          variant="error"
          onDismiss={clearError}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {isAr
            ? 'تعذر حفظ أو تحميل حصص الحضور من قاعدة البيانات.'
            : 'Erreur lors de la synchronisation des présences avec la base de données.'}
        </ScoutAlert>
      )}

      {loadingSessions && (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] px-4 py-2.5 flex items-center gap-2 text-[12.5px] font-bold text-[#073B70]">
          <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
          <span>{isAr ? 'جاري تحميل الحصص المحفوظة...' : 'Chargement des séances...'}</span>
        </div>
      )}

      {feedback && (
        <ScoutAlert
          variant={feedback.variant}
          onDismiss={() => setFeedback(null)}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {feedback.text}
        </ScoutAlert>
      )}

      {/* Search + Quick Actions Bar + Table */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--scout-border-subtle)] bg-[#FAFBFD]">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو رمز التتبع أو الهاتف...' : 'Rechercher un membre...'}
              className="scout-input ps-9 min-h-[38px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-bold text-[#64748B] tabular-nums me-1">
              {isAr ? `${filteredMembers.length} منخرط` : `${filteredMembers.length} membre(s)`}
            </span>
            <button
              type="button"
              onClick={() => handleMarkVisible('present')}
              disabled={filteredMembers.length === 0}
              className="scout-btn scout-btn-outline min-h-[34px] px-3 text-[12px] text-emerald-700"
            >
              {isAr ? 'الكل حاضر' : 'Tous présents'}
            </button>
            <button
              type="button"
              onClick={() => handleMarkVisible('absent')}
              disabled={filteredMembers.length === 0}
              className="scout-btn scout-btn-outline min-h-[34px] px-3 text-[12px] text-red-700"
            >
              {isAr ? 'الكل غائب' : 'Tous absents'}
            </button>
            <button
              type="button"
              onClick={() => handleMarkVisible('excused')}
              disabled={filteredMembers.length === 0}
              className="scout-btn scout-btn-outline min-h-[34px] px-3 text-[12px] text-amber-800"
            >
              {isAr ? 'الكل معذور' : 'Tous excusés'}
            </button>
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="p-10 text-center text-[13.5px] text-[var(--scout-text-muted)]">
            {approvedMembers.length === 0
              ? isAr
                ? 'لا توجد طلبات انخراط مقبولة مسجلة حالياً لتسجيل حضورها.'
                : 'Aucun membre approuvé enregistré pour le moment.'
              : isAr
              ? 'لا توجد نتائج مطابقة للبحث أو الفوج المحدد.'
              : 'Aucun membre ne correspond au filtre.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-[#073B70] text-white text-[12.5px]">
                  <th className="py-3 px-4 font-bold text-start w-12">#</th>
                  <th className="py-3 px-4 font-bold text-start">{isAr ? 'المنخرط' : 'Membre'}</th>
                  <th className="py-3 px-4 font-bold text-start">{isAr ? 'رمز التتبع' : 'Code'}</th>
                  <th className="py-3 px-4 font-bold text-start">{isAr ? 'الفوج والمرحلة' : 'Groupe · Branche'}</th>
                  <th className="py-3 px-4 font-bold text-center">{isAr ? 'حالة الحضور' : 'Statut'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--scout-border-subtle)] text-[13px]">
                {filteredMembers.map((member, index) => {
                  const st = getEffectiveStatus(member.trackingCode);
                  return (
                    <tr key={member.trackingCode} className="hover:bg-[#F7F9FC] transition-colors">
                      <td className="py-3 px-4 text-[#64748B] font-semibold tabular-nums">
                        {index + 1}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#073B70]">
                        <div className="flex items-center gap-2.5">
                          <UserIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                          <span>{member.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-[var(--font-mono)] text-[#52657A] text-[12px]" dir="ltr">
                        {member.trackingCode}
                      </td>
                      <td className="py-3 px-4 text-[#243B53]">
                        {member.troop} · {stageDisplayName(member.stage, lang)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex rounded-lg p-1 bg-[#F1F5FA] border border-[var(--scout-border-subtle)] gap-1">
                          <button
                            type="button"
                            onClick={() => setStatus(member.trackingCode, 'present')}
                            className={`px-3 py-1 rounded-md text-[12px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                              st === 'present'
                                ? 'bg-emerald-600 text-white'
                                : 'text-[#52657A] hover:text-emerald-700'
                            }`}
                          >
                            {isAr ? 'حاضر' : 'Présent'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatus(member.trackingCode, 'absent')}
                            className={`px-3 py-1 rounded-md text-[12px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                              st === 'absent'
                                ? 'bg-red-600 text-white'
                                : 'text-[#52657A] hover:text-red-700'
                            }`}
                          >
                            {isAr ? 'غائب' : 'Absent'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatus(member.trackingCode, 'excused')}
                            className={`px-3 py-1 rounded-md text-[12px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                              st === 'excused'
                                ? 'bg-amber-600 text-white'
                                : 'text-[#52657A] hover:text-amber-800'
                            }`}
                          >
                            {isAr ? 'معذور' : 'Excusé'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* A4 Official Preview Modal */}
      <DocumentPreviewModal
        open={showPreview}
        onClose={() => setShowPreview(false)}
        lang={lang}
        orientation="landscape"
        title={isAr ? `كشف الحضور والغياب — ${sessionTitle}` : `Feuille de présence — ${sessionTitle}`}
        subtitle={`${sessionDate} · ${summary.total} ${isAr ? 'منخرط' : 'membre(s)'}`}
        onPrint={() => window.print()}
        onDownloadPdf={handleDownloadPdf}
        pdfBusy={imageBusy}
        onDownloadImage={handleDownloadImage}
        imageBusy={imageBusy}
        onDownloadCsv={handleExportCsv}
        onDownloadExcel={handleExportExcel}
        onDownloadWord={handleExportWord}
      >
        <div className="space-y-5 text-slate-900">
          <div className="border-b-2 border-[#F47721] pb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[12px] font-bold text-[#C4550B]">
                {isAr
                  ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
                  : 'Organisation Scout National — Délégation Jemaat Shaim'}
              </p>
              <h3 className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] mt-0.5">
                {isAr ? 'كشف الحضور والغياب الرسمي' : 'Feuille officielle de présence'}
              </h3>
              <p className="text-[13px] font-bold text-[#243B53] mt-1">{sessionTitle}</p>
            </div>
            <div className="text-[12px] text-[#52657A] space-y-1 text-end tabular-nums">
              <p>
                {isAr ? 'تاريخ الحصة:' : 'Date :'}{' '}
                <strong className="text-[#073B70]" dir="ltr">
                  {sessionDate}
                </strong>
              </p>
              <p>
                {isAr ? 'الفوج:' : 'Groupe :'}{' '}
                <strong className="text-[#073B70]">
                  {troopFilter === 'all' ? (isAr ? 'جميع الأفواج' : 'Tous') : troopFilter}
                </strong>
              </p>
              <p>
                {isAr ? 'المواظبة:' : 'Taux :'}{' '}
                <strong className="text-[#073B70]">{summary.rate}%</strong>
              </p>
            </div>
          </div>

          <p className="text-[13px] text-[#243B53] tabular-nums">
            {isAr ? 'الحاضرون:' : 'Présents :'}{' '}
            <strong className="text-emerald-700">{summary.present}</strong> ·{' '}
            {isAr ? 'الغائبون:' : 'Absents :'}{' '}
            <strong className="text-red-700">{summary.absent}</strong> ·{' '}
            {isAr ? 'المعذورون:' : 'Excusés :'}{' '}
            <strong className="text-amber-700">{summary.excused}</strong> ·{' '}
            {isAr ? 'الإجمالي:' : 'Total :'}{' '}
            <strong className="text-[#073B70]">{summary.total}</strong>
          </p>

          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[#073B70] text-white">
                <th className="border border-[#073B70] py-2 px-2.5 text-center w-10">#</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'رمز التتبع' : 'Code'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'الاسم الكامل' : 'Nom complet'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'الفوج' : 'Groupe'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'المرحلة' : 'Branche'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'الهاتف' : 'Téléphone'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-center w-28">{isAr ? 'ملاحظة' : 'Obs.'}</th>
              </tr>
            </thead>
            <tbody>
              {sessionMembers.map((m, i) => {
                const st = getEffectiveStatus(m.trackingCode);
                return (
                  <tr key={m.trackingCode} className={i % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                    <td className="border border-slate-300 py-2 px-2.5 text-center tabular-nums">{i + 1}</td>
                    <td className="border border-slate-300 py-2 px-2.5 font-[var(--font-mono)] text-[11px]" dir="ltr">
                      {m.trackingCode}
                    </td>
                    <td className="border border-slate-300 py-2 px-2.5 font-bold text-[#073B70]">{m.fullName}</td>
                    <td className="border border-slate-300 py-2 px-2.5">{m.troop}</td>
                    <td className="border border-slate-300 py-2 px-2.5">{stageDisplayName(m.stage, lang)}</td>
                    <td className="border border-slate-300 py-2 px-2.5 font-[var(--font-mono)] text-[11px]" dir="ltr">
                      {m.phone}
                    </td>
                    <td className="border border-slate-300 py-2 px-2.5 text-center font-bold">
                      {statusText(st)}
                    </td>
                    <td className="border border-slate-300 py-2 px-2.5 h-7" />
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="grid grid-cols-2 gap-8 pt-8 text-center text-[12.5px] font-bold text-[#073B70]">
            <div className="space-y-10">
              <p>{isAr ? 'توقيع مسؤول الحصة / القائد' : 'Signature du responsable'}</p>
              <div className="border-t border-slate-400 w-44 mx-auto" />
            </div>
            <div className="space-y-10">
              <p>{isAr ? 'إمضاء وخاتم مندوب جمعة سحيم' : 'Cachet et signature du Délégué'}</p>
              <div className="border-t border-slate-400 w-44 mx-auto" />
            </div>
          </div>
        </div>
      </DocumentPreviewModal>
    </div>
  );
}
