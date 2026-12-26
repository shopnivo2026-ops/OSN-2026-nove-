import {
  CheckCircleIcon,
  CloseIcon,
  DatabaseIcon,
  DownloadIcon,
  LogOutIcon,
  PrinterIcon,
  RotateCcwIcon,
  SearchIcon,
  SettingsIcon,
  SpinnerIcon,
  StarIcon,
  TrashIcon,
  UserIcon,
  WhatsAppIcon,
  XCircleIcon,
} from './ScoutIcons';
import { ScoutAlert } from './ScoutAlert';
import { onAuthStateChanged, type User } from '@firebase/auth';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { getTranslations } from '../i18n/translations';
import { auth, signOutUser } from '../services/firebase';
import {
  adminChangePassword,
  adminLogoutSession,
  batchManageRegistrations,
  deleteAdminOpinion,
  deleteRegistrationRecord,
  fetchAllRegistrations,
  fetchPublicOpinions,
  getAdminSessionUser,
  resetAdminDataOnly,
  saveDelegationSettings,
  saveDelegationStats,
  seedDelegationDefaults,
  updateRegistrationStatus,
} from '../services/scoutService';
import {
  ADMIN_EMAIL,
  SCOUT_STAGES,
  SCOUT_TROOPS,
  type ApplicationStatus,
  type DelegationSettings,
  type DelegationStats,
  type Language,
  type OpinionsSummary,
  type RegistrationRecord,
  type SiteImages,
} from '../types/scout';
import {
  applyStatusToStats,
  buildRegistrationsCsv,
  buildWhatsAppUrl,
  filterRegistrations,
} from '../utils/portalHelpers';
import {
  OSN_REPLY_TEMPLATES,
  computeRegistrationAnalytics,
  renderReplyTemplate,
} from '../utils/adminAnalytics';
import { AdminLoginScreen } from './AdminLoginScreen';

const AdminChartsSection = lazy(() =>
  import('./AdminChartsSection').then((m) => ({ default: m.AdminChartsSection }))
);
const AdminIntakeTools = lazy(() =>
  import('./AdminIntakeTools').then((m) => ({ default: m.AdminIntakeTools }))
);
const AdminMediaTab = lazy(() =>
  import('./AdminMediaTab').then((m) => ({ default: m.AdminMediaTab }))
);
const AdminRosterTable = lazy(() =>
  import('./AdminRosterTable').then((m) => ({ default: m.AdminRosterTable }))
);
const ReceiptCard = lazy(() =>
  import('./ReceiptCard').then((m) => ({ default: m.ReceiptCard }))
);

function AdminTabFallback({ lang }: { lang: Language }) {
  return (
    <div className="scout-card p-10 flex items-center justify-center">
      <div className="inline-flex items-center gap-2.5 text-[13.5px] font-bold text-[#073B70]">
        <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
        <span>{lang === 'ar' ? 'جاري تحميل القسم...' : 'Chargement de la section...'}</span>
      </div>
    </div>
  );
}

interface AdminDashboardProps {
  lang: Language;
  stats: DelegationStats;
  settings: DelegationSettings;
  siteImages: SiteImages;
  opinionsSummary: OpinionsSummary;
  onStatsUpdated: (next: DelegationStats) => void;
  onSettingsUpdated: (next: DelegationSettings) => void;
  onSiteImagesUpdated: (next: SiteImages) => void;
  onOpinionsUpdated: (next: OpinionsSummary) => void;
}

type AdminTab =
  | 'registrations'
  | 'analytics'
  | 'roster'
  | 'intake'
  | 'stats'
  | 'media'
  | 'settings';

export function AdminDashboard({
  lang,
  stats,
  settings,
  siteImages,
  opinionsSummary,
  onStatsUpdated,
  onSettingsUpdated,
  onSiteImagesUpdated,
  onOpinionsUpdated,
}: AdminDashboardProps) {
  const t = getTranslations(lang);
  const [user, setUser] = useState<User | null>(null);
  const [dbAdminUser, setDbAdminUser] = useState<string | null>(() => getAdminSessionUser());
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('registrations');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [draftStats, setDraftStats] = useState<DelegationStats>(stats);
  const [draftSettings, setDraftSettings] = useState<DelegationSettings>(settings);
  const [notesByCode, setNotesByCode] = useState<Record<string, string>>({});
  const [autoSyncCounters, setAutoSyncCounters] = useState(true);
  const [previewReceipt, setPreviewReceipt] = useState<RegistrationRecord | null>(null);
  const [confirmDeleteMember, setConfirmDeleteMember] = useState<RegistrationRecord | null>(null);
  const [confirmResetData, setConfirmResetData] = useState(false);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [troopFilter, setTroopFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');

  useEffect(() => {
    setDraftStats(stats);
  }, [stats]);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    return onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
  }, []);

  const isFirebaseAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
  const isAdminUser = Boolean(dbAdminUser || isFirebaseAdmin);

  const loadAdminData = async () => {
    if (!isAdminUser) return;
    setBusy(true);
    try {
      const regs = await fetchAllRegistrations();
      setRegistrations(regs);
    } catch (err) {
      console.error('Admin load error:', err);
      setFeedback(
        lang === 'ar'
          ? 'تعذر تحميل قائمة الطلبات من الخادم. يرجى المحاولة مرة أخرى.'
          : 'Impossible de charger les demandes depuis le serveur.'
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if ((authReady || dbAdminUser) && isAdminUser) {
      loadAdminData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, dbAdminUser, isAdminUser]);

  const handleSignOut = async () => {
    await adminLogoutSession();
    setDbAdminUser(null);
    if (user) {
      await signOutUser().catch(() => {});
    }
    setRegistrations([]);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);
    if (!currentPwd || newPwd.length < 6) {
      setPwdFeedback({
        type: 'err',
        text:
          lang === 'ar'
            ? 'كلمة المرور الجديدة يجب أن تتكون من 6 أحرف أو أرقام على الأقل.'
            : 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
      });
      return;
    }
    setBusy(true);
    try {
      await adminChangePassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setPwdFeedback({
        type: 'ok',
        text:
          lang === 'ar'
            ? 'تم تحديث كلمة المرور المشفرة في قاعدة البيانات بنجاح.'
            : 'Mot de passe mis à jour avec succès.',
      });
    } catch (err) {
      setPwdFeedback({
        type: 'err',
        text:
          err instanceof Error && err.message.includes('incorrect')
            ? lang === 'ar'
              ? 'كلمة المرور الحالية غير صحيحة.'
              : 'Mot de passe actuel incorrect.'
            : lang === 'ar'
            ? 'تعذر تحديث كلمة المرور.'
            : 'Impossible de mettre à jour le mot de passe.',
      });
    } finally {
      setBusy(false);
    }
  };

  const filteredRegistrations = useMemo(
    () =>
      filterRegistrations(registrations, {
        search: searchQuery,
        troop: troopFilter,
        stage: stageFilter,
        status: statusFilter,
      }),
    [registrations, searchQuery, troopFilter, stageFilter, statusFilter]
  );

  const analytics = useMemo(
    () => computeRegistrationAnalytics(registrations),
    [registrations]
  );

  const uniqueTroops = useMemo(() => {
    const set = new Set<string>(SCOUT_TROOPS.map((tr) => (lang === 'ar' ? tr.ar : tr.fr)));
    registrations.forEach((r) => set.add(r.troop));
    return Array.from(set);
  }, [registrations, lang]);

  const handleExportCsv = () => {
    const csv = buildRegistrationsCsv(filteredRegistrations, lang);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `osn-jemaatshaim-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveStats = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const numericFields = [
      draftStats.membersCount,
      draftStats.activitiesCount,
      draftStats.campsCount,
      draftStats.troopsCount,
    ];
    const hasInvalidCount = numericFields.some(
      (n) => typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > 1000000
    );
    const trimmedYear = String(draftStats.seasonYear ?? '').trim();
    if (hasInvalidCount || !/^[0-9]{4}(-[0-9]{4})?$/.test(trimmedYear)) {
      setFeedback(
        lang === 'ar'
          ? 'يرجى إدخال أعداد صحيحة موجبة وصيغة سنة صالحة (مثال: 2026 أو 2026-2027).'
          : 'Veuillez saisir des entiers positifs valides et une année valide (ex: 2026 ou 2026-2027).'
      );
      return;
    }

    const sanitizedStats: DelegationStats = {
      membersCount: draftStats.membersCount,
      activitiesCount: draftStats.activitiesCount,
      campsCount: draftStats.campsCount,
      troopsCount: draftStats.troopsCount,
      seasonYear: trimmedYear,
    };

    setBusy(true);
    try {
      await saveDelegationStats(sanitizedStats);
      setDraftStats(sanitizedStats);
      onStatsUpdated(sanitizedStats);
      setFeedback(t.statsSaved);
    } catch (err) {
      console.error('Failed saving stats:', err);
      setFeedback(lang === 'ar' ? 'تعذر حفظ الإحصائيات.' : 'Erreur lors de la sauvegarde.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await saveDelegationSettings(draftSettings);
      onSettingsUpdated(draftSettings);
      setFeedback(
        lang === 'ar'
          ? 'تم حفظ معلومات التواصل وروابط الشبكات بنجاح.'
          : 'Coordonnées et liens sociaux mis à jour.'
      );
    } catch (err) {
      console.error('Failed saving settings:', err);
      setFeedback(lang === 'ar' ? 'تعذر حفظ الإعدادات.' : 'Erreur lors de la sauvegarde.');
    } finally {
      setBusy(false);
    }
  };

  const handleSeed = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await seedDelegationDefaults();
      setFeedback(lang === 'ar' ? 'تمت تهيئة البيانات الأساسية بنجاح.' : 'Données initialisées.');
    } catch (err) {
      console.error('Seed failed:', err);
      setFeedback(
        lang === 'ar'
          ? 'تعذر تهيئة البيانات الأساسية. يرجى المحاولة مرة أخرى.'
          : 'Impossible d\'initialiser les données par défaut.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStatus = async (reg: RegistrationRecord, nextStatus: ApplicationStatus) => {
    setBusy(true);
    setFeedback(null);
    try {
      const note = notesByCode[reg.trackingCode] ?? reg.adminNote ?? '';
      await updateRegistrationStatus(reg.trackingCode, nextStatus, note);

      setRegistrations((prev) =>
        prev.map((r) =>
          r.trackingCode === reg.trackingCode ? { ...r, status: nextStatus, adminNote: note } : r
        )
      );

      if (autoSyncCounters) {
        const nextStats = applyStatusToStats(stats, reg.status, nextStatus);
        if (nextStats.membersCount !== stats.membersCount) {
          await saveDelegationStats(nextStats);
          onStatsUpdated(nextStats);
        }
      }

      setFeedback(
        lang === 'ar'
          ? 'تم تحديث حالة الطلب وتزامن العداد بنجاح.'
          : 'Statut mis à jour et compteur synchronisé.'
      );
    } catch (err) {
      console.error('Status update failed:', err);
      setFeedback(
        lang === 'ar'
          ? 'تعذر تحديث حالة الطلب. يرجى المحاولة مرة أخرى.'
          : 'Impossible de mettre à jour le statut de la demande.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteMember = async () => {
    if (!confirmDeleteMember) return;
    const target = confirmDeleteMember;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await deleteRegistrationRecord(target.trackingCode);
      setRegistrations((prev) => prev.filter((r) => r.trackingCode !== result.deletedCode));
      if (result.wasApproved && autoSyncCounters && stats.membersCount > 0) {
        const nextStats = {
          ...stats,
          membersCount: Math.max(0, stats.membersCount - 1),
        };
        await saveDelegationStats(nextStats);
        onStatsUpdated(nextStats);
      }
      setConfirmDeleteMember(null);
      setFeedback(
        lang === 'ar'
          ? `تم حذف ملف المنخرط (${target.fullName}) بنجاح.`
          : `Le dossier de ${target.fullName} a été supprimé avec succès.`
      );
    } catch (err) {
      console.error('Delete member failed:', err);
      setFeedback(
        lang === 'ar' ? 'تعذر حذف المنخرط. يرجى المحاولة مرة أخرى.' : 'Erreur lors de la suppression.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmResetData = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const zeroStats = await resetAdminDataOnly();
      setRegistrations([]);
      setSelectedCodes([]);
      setDraftStats(zeroStats);
      onStatsUpdated(zeroStats);
      setConfirmResetData(false);
      setFeedback(
        lang === 'ar'
          ? 'تم تصفير معطيات الإدارة ومسح جميع المنخرطين مع الحفاظ على الإعدادات والصور بنجاح.'
          : 'Données admin réinitialisées et adhérents supprimés en conservant paramètres et images.'
      );
    } catch (err) {
      console.error('Reset admin data failed:', err);
      setFeedback(
        lang === 'ar' ? 'تعذر تصفير معطيات الإدارة.' : 'Erreur lors de la réinitialisation.'
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleSelectCode = (trackingCode: string) => {
    setSelectedCodes((prev) =>
      prev.includes(trackingCode)
        ? prev.filter((c) => c !== trackingCode)
        : [...prev, trackingCode]
    );
  };

  const toggleSelectAll = (visibleCodes: string[]) => {
    if (visibleCodes.length === 0) return;
    const allSelected = visibleCodes.every((code) => selectedCodes.includes(code));
    if (allSelected) {
      setSelectedCodes((prev) => prev.filter((code) => !visibleCodes.includes(code)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...visibleCodes])));
    }
  };

  const handleBatchAction = async (action: 'approve' | 'reject' | 'delete') => {
    if (selectedCodes.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await batchManageRegistrations(selectedCodes, action);
      const affectedSet = new Set(result.affectedCodes);

      if (action === 'delete') {
        setRegistrations((prev) => prev.filter((r) => !affectedSet.has(r.trackingCode)));
        setConfirmBatchDelete(false);
      } else {
        const nextStatus: ApplicationStatus = action === 'approve' ? 'approved' : 'rejected';
        setRegistrations((prev) =>
          prev.map((r) => (affectedSet.has(r.trackingCode) ? { ...r, status: nextStatus } : r))
        );
      }

      if (autoSyncCounters && result.approvedDelta !== 0) {
        const nextStats = {
          ...stats,
          membersCount: Math.max(0, stats.membersCount + result.approvedDelta),
        };
        await saveDelegationStats(nextStats);
        onStatsUpdated(nextStats);
      }

      setSelectedCodes([]);
      const count = result.affectedCodes.length;
      setFeedback(
        action === 'delete'
          ? lang === 'ar'
            ? `تم حذف ${count} ملفاً منخرطاً دفعة واحدة بنجاح.`
            : `${count} dossier(s) supprimé(s) avec succès.`
          : action === 'approve'
          ? lang === 'ar'
            ? `تم قبول ${count} طلباً دفعة واحدة وتحديث العداد.`
            : `${count} demande(s) approuvée(s) avec succès.`
          : lang === 'ar'
          ? `تم رفض ${count} طلباً دفعة واحدة وتحديث العداد.`
          : `${count} demande(s) refusée(s) avec succès.`
      );
    } catch (err) {
      console.error('Batch operation failed:', err);
      setFeedback(
        lang === 'ar'
          ? 'تعذر تنفيذ العملية الجماعية. يرجى المحاولة مجدداً.'
          : 'Erreur lors de l’opération groupée.'
      );
    } finally {
      setBusy(false);
    }
  };

  const stageLabel = (stageId: string) => {
    const found = SCOUT_STAGES.find((s) => s.id === stageId);
    if (!found) return stageId;
    return lang === 'ar' ? found.ar : found.fr;
  };

  if (!authReady && !dbAdminUser) {
    return (
      <div className="py-20 text-center text-slate-500 font-medium">
        {lang === 'ar' ? 'جاري التحقق من الجلسة...' : 'Vérification de la session...'}
      </div>
    );
  }

  if (!dbAdminUser && !user) {
    return (
      <AdminLoginScreen
        lang={lang}
        onLoginSuccess={(username) => setDbAdminUser(username)}
      />
    );
  }

  if (!isAdminUser) {
    return (
      <section className="scout-section-canvas py-12 min-h-[calc(100dvh-110px)] flex items-center justify-center px-4">
        <div className="scout-card max-w-md w-full border-red-200 p-8 text-center">
          <XCircleIcon className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="font-[var(--font-display)] font-bold text-[19px] text-[#073B70] mb-2">
            {t.adminUnauthorized}
          </h1>
          <p className="text-[13px] text-[var(--scout-text-muted)] mb-6" dir="ltr">
            {user?.email}
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="scout-btn scout-btn-outline"
          >
            {t.adminSignOut}
          </button>
        </div>
      </section>
    );
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'registrations', label: `${t.adminRegistrationsTab} (${registrations.length})` },
    { id: 'analytics', label: lang === 'ar' ? 'المبيانات والإحصائيات' : 'Graphiques & Stats' },
    { id: 'roster', label: lang === 'ar' ? 'لائحة الترتيب (Excel/Word/CSV)' : 'Registre (Excel/Word/CSV)' },
    { id: 'intake', label: lang === 'ar' ? 'تسهيل التسجيل والردود الجاهزة' : 'Guichet & Réponses' },
    { id: 'stats', label: t.adminStatsTab },
    { id: 'media', label: t.adminMediaTab },
    { id: 'settings', label: lang === 'ar' ? 'الإعدادات والتواصل' : 'Paramètres' },
  ];

  return (
    <section className="scout-section-canvas py-8 min-h-[calc(100dvh-90px)]">
      <div className="scout-container relative z-10">
        <div className="no-print flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="scout-section-title">{t.adminTitle}</h1>
            <p className="text-[13px] text-[var(--scout-text-muted)]" dir="ltr">
              {dbAdminUser || user?.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="min-h-[40px] inline-flex items-center gap-2 text-[12px] font-bold text-[#073B70] bg-white border border-[var(--scout-border)] px-3 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={autoSyncCounters}
                onChange={(e) => setAutoSyncCounters(e.target.checked)}
                className="accent-[#F47721] w-4 h-4"
              />
              <span>
                {lang === 'ar' ? 'تحديث العدادات تلقائياً' : 'Auto-sync compteurs'}
              </span>
            </label>
            <button
              type="button"
              disabled={busy}
              data-testid="admin-refresh-btn"
              onClick={loadAdminData}
              className="scout-btn scout-btn-outline min-h-[40px] px-3.5 text-[12.5px]"
            >
              <RotateCcwIcon className={`w-4 h-4 text-[#073B70] shrink-0 ${busy ? 'animate-spin' : ''}`} />
              <span>{lang === 'ar' ? 'تحديث' : 'Actualiser'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSeed}
              className="scout-btn scout-btn-outline min-h-[40px] px-3.5 text-[12.5px]"
            >
              <DatabaseIcon className="w-4 h-4 text-[#F47721] shrink-0" />
              <span>{t.seedDefaults}</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="scout-btn scout-btn-navy min-h-[40px] px-3.5 text-[12.5px]"
            >
              <LogOutIcon className="w-4 h-4 shrink-0" />
              <span>{t.adminSignOut}</span>
            </button>
          </div>
        </div>

        {/* Quick Top Summary Metrics Bar (omitted on analytics tab which shows full KPI cards) */}
        {activeTab !== 'analytics' && (
          <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="bg-white border border-[var(--scout-border)] rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[var(--scout-text-muted)]">
              {lang === 'ar' ? 'الطلبات المسجلة' : 'Total demandes'}
            </span>
            <span className="font-[var(--font-display)] font-black text-[20px] text-[#073B70] tabular-nums">
              {analytics.total}
            </span>
          </div>
          <div className="bg-white border border-[var(--scout-border)] rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[var(--scout-text-muted)]">
              {lang === 'ar' ? 'مقبول' : 'Approuvés'}
            </span>
            <span className="font-[var(--font-display)] font-black text-[20px] text-[#16A34A] tabular-nums">
              {analytics.approved}
            </span>
          </div>
          <div className="bg-white border border-[var(--scout-border)] rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[var(--scout-text-muted)]">
              {lang === 'ar' ? 'قيد المراجعة' : 'En attente'}
            </span>
            <span className="font-[var(--font-display)] font-black text-[20px] text-[#F47721] tabular-nums">
              {analytics.pending}
            </span>
          </div>
          <div className="bg-white border border-[var(--scout-border)] rounded-lg px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[var(--scout-text-muted)]">
              {lang === 'ar' ? 'نسبة القبول' : 'Taux d’acceptation'}
            </span>
            <span className="font-[var(--font-display)] font-black text-[20px] text-[#073B70] tabular-nums">
              {analytics.approvalRate}%
            </span>
          </div>
          </div>
        )}

        {/* Tabs */}
        <div className="no-print flex flex-wrap items-center gap-2 mb-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`admin-tab-${tab.id}`}
              onClick={() => {
                setActiveTab(tab.id);
                setFeedback(null);
              }}
              className={`min-h-[40px] px-4 rounded-lg text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#F47721] text-white shadow-xs'
                  : 'bg-white border border-[var(--scout-border)] text-[#073B70] hover:bg-[#F7F9FC]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {feedback && (
          <ScoutAlert
            variant="success"
            className="no-print mb-5"
            onDismiss={() => setFeedback(null)}
            dismissLabel={lang === 'ar' ? 'إغلاق التنبيه' : 'Fermer'}
          >
            {feedback}
          </ScoutAlert>
        )}

        {/* Stats Tab */}
        {activeTab === 'stats' && (
          <form
            onSubmit={handleSaveStats}
            className="scout-card p-7 max-w-2xl space-y-5"
          >
            <h2 className="font-[var(--font-display)] font-bold text-[19px] text-[#073B70]">
              {t.adminStatsTitle}
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="stat-members" className="scout-label">
                  {t.statMembers}
                </label>
                <input
                  id="stat-members"
                  type="number"
                  min={0}
                  value={draftStats.membersCount}
                  onChange={(e) => setDraftStats((s) => ({ ...s, membersCount: Number(e.target.value) }))}
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div>
                <label htmlFor="stat-activities" className="scout-label">
                  {t.statActivities}
                </label>
                <input
                  id="stat-activities"
                  type="number"
                  min={0}
                  value={draftStats.activitiesCount}
                  onChange={(e) => setDraftStats((s) => ({ ...s, activitiesCount: Number(e.target.value) }))}
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div>
                <label htmlFor="stat-camps" className="scout-label">
                  {t.statCamps}
                </label>
                <input
                  id="stat-camps"
                  type="number"
                  min={0}
                  value={draftStats.campsCount}
                  onChange={(e) => setDraftStats((s) => ({ ...s, campsCount: Number(e.target.value) }))}
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div>
                <label htmlFor="stat-troops" className="scout-label">
                  {t.statTroops}
                </label>
                <input
                  id="stat-troops"
                  type="number"
                  min={0}
                  value={draftStats.troopsCount}
                  onChange={(e) => setDraftStats((s) => ({ ...s, troopsCount: Number(e.target.value) }))}
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="stat-year" className="scout-label">
                  {lang === 'ar' ? 'الموسم الكشفي' : 'Saison scoute'}
                </label>
                <input
                  id="stat-year"
                  type="text"
                  value={draftStats.seasonYear}
                  onChange={(e) => setDraftStats((s) => ({ ...s, seasonYear: e.target.value }))}
                  className="scout-input tabular-nums font-bold"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={busy}
                className="scout-btn scout-btn-primary w-auto"
              >
                {t.saveStats}
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="admin-reset-data-btn"
                onClick={() => setConfirmResetData(true)}
                className="scout-btn bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 w-auto px-4"
              >
                <RotateCcwIcon className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? 'تصفير معطيات الإدارة ومسح المنخرطين'
                    : 'Réinitialiser stats & vider adhérents'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Registrations Tab with Search, Filters, CSV Export, Photos, WhatsApp & Print */}
        {activeTab === 'registrations' && (
          <div className="space-y-4">
            <div className="scout-card p-4 flex flex-col gap-2.5">
              <div className="flex flex-row gap-2.5">
                <div className="relative flex-1">
                  <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === 'ar'
                        ? 'ابحث بالاسم، رمز التتبع، الهاتف أو المدينة...'
                        : 'Rechercher par nom, code, téléphone...'
                    }
                    className="scout-input ps-9"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | ApplicationStatus)}
                  className="scout-input w-[155px] shrink-0"
                >
                  <option value="all">{lang === 'ar' ? 'كل الحالات' : 'Tous les statuts'}</option>
                  <option value="pending">{t.statusPending}</option>
                  <option value="approved">{t.statusApproved}</option>
                  <option value="rejected">{t.statusRejected}</option>
                </select>
                <select
                  value={troopFilter}
                  onChange={(e) => setTroopFilter(e.target.value)}
                  className="scout-input w-[175px] shrink-0"
                >
                  <option value="all">{lang === 'ar' ? 'كل الأفواج' : 'Tous les groupes'}</option>
                  {uniqueTroops.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="scout-input w-[165px] shrink-0"
                >
                  <option value="all">{lang === 'ar' ? 'كل المراحل' : 'Toutes branches'}</option>
                  {SCOUT_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {lang === 'ar' ? st.ar : st.fr}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredRegistrations.length === 0}
                  className="scout-btn scout-btn-navy shrink-0"
                >
                  <DownloadIcon className="w-4 h-4 shrink-0" />
                  <span>{lang === 'ar' ? 'تصدير CSV' : 'Exporter CSV'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--scout-border-subtle)]">
                <div className="flex flex-wrap items-center gap-3">
                  {filteredRegistrations.length > 0 && (
                    <label className="inline-flex items-center gap-2 text-[12px] font-bold text-[#073B70] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          filteredRegistrations.length > 0 &&
                          filteredRegistrations.every((r) => selectedCodes.includes(r.trackingCode))
                        }
                        onChange={() =>
                          toggleSelectAll(filteredRegistrations.map((r) => r.trackingCode))
                        }
                        className="accent-[#F47721] w-4 h-4 cursor-pointer"
                      />
                      <span>{lang === 'ar' ? 'تحديد الكل' : 'Tout sélectionner'}</span>
                    </label>
                  )}
                  <p className="text-[12px] text-slate-500 font-semibold tabular-nums">
                    {lang === 'ar'
                      ? `عرض ${filteredRegistrations.length} من أصل ${registrations.length} طلب`
                      : `${filteredRegistrations.length} sur ${registrations.length} demande(s)`}
                  </p>
                </div>

                {selectedCodes.length > 0 && (
                  <div
                    data-testid="admin-batch-bar"
                    className="flex flex-wrap items-center gap-2"
                  >
                    <span className="text-[12px] font-extrabold text-[#C4550B] bg-[#FFF3E9] border border-[#F9C69D] rounded-md px-2.5 py-1 tabular-nums">
                      {lang === 'ar'
                        ? `تم تحديد ${selectedCodes.length}`
                        : `${selectedCodes.length} sélectionné(s)`}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBatchAction('approve')}
                      className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[34px] px-3 text-[12px]"
                    >
                      <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'ar' ? 'قبول المحدد' : 'Approuver'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBatchAction('reject')}
                      className="scout-btn bg-amber-600 hover:bg-amber-700 text-white min-h-[34px] px-3 text-[12px]"
                    >
                      <XCircleIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'ar' ? 'رفض المحدد' : 'Refuser'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmBatchDelete(true)}
                      className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[34px] px-3 text-[12px]"
                    >
                      <TrashIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'ar' ? 'حذف المحدد' : 'Supprimer'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setSelectedCodes([])}
                      className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[12px]"
                    >
                      {lang === 'ar' ? 'إلغاء' : 'Annuler'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {filteredRegistrations.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
                {lang === 'ar' ? 'لا توجد طلبات مطابقة للبحث.' : 'Aucune demande correspondante.'}
              </div>
            ) : (
              filteredRegistrations.map((reg) => {
                const isSelected = selectedCodes.includes(reg.trackingCode);
                const customOrSavedReply = (
                  notesByCode[reg.trackingCode] ??
                  reg.adminNote ??
                  ''
                ).trim();
                const waText =
                  customOrSavedReply ||
                  (lang === 'ar'
                    ? `السلام عليكم ${reg.fullName}، بخصوص طلب انخراطكم بمنظمة الكشاف الوطني — مندوبية جمعة سحيم (${reg.trackingCode})، حالة ملفكم هي: ${
                        reg.status === 'approved'
                          ? 'مقبول'
                          : reg.status === 'rejected'
                          ? 'مرفوض'
                          : 'قيد المراجعة'
                      }.`
                    : `Bonjour ${reg.fullName}, concernant votre inscription OSN Jemaat Shaim (${reg.trackingCode}).`);
                return (
                  <div
                    key={reg.trackingCode}
                    className={`scout-card p-5 flex flex-col gap-3 transition-colors ${
                      isSelected ? 'border-[#F47721] bg-[#FFFDFB]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          aria-label={`${lang === 'ar' ? 'تحديد' : 'Sélectionner'} ${reg.fullName}`}
                          checked={isSelected}
                          onChange={() => toggleSelectCode(reg.trackingCode)}
                          className="accent-[#F47721] w-4 h-4 mt-2 shrink-0 cursor-pointer"
                        />
                        <div className="w-14 h-16 rounded-lg bg-[#F3F6FA] border border-[var(--scout-border)] overflow-hidden flex items-center justify-center shrink-0">
                          {reg.photoDataUrl ? (
                            <img
                              src={reg.photoDataUrl}
                              alt={reg.fullName}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <UserIcon className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 text-start">
                          <p className="font-[var(--font-mono)] text-[12px] text-[var(--scout-text-muted)] font-bold">
                            <span dir="ltr" className="inline-block">
                              {reg.trackingCode}
                            </span>
                          </p>
                          <h3 className="font-[var(--font-display)] font-bold text-[17px] text-[#073B70] leading-snug">
                            {reg.fullName}
                          </h3>
                          <p className="text-[13px] text-[var(--scout-text-muted)]">
                            {reg.troop} | {stageLabel(reg.stage)} | {reg.city}
                          </p>
                          <p className="text-[12px] text-slate-500 mt-0.5 break-all">
                            <span dir="ltr" className="inline-block">
                              {reg.phone} | {reg.email}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[12px] font-bold px-2.5 py-1 rounded-md border ${
                            reg.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : reg.status === 'rejected'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {reg.status === 'approved'
                            ? t.statusApproved
                            : reg.status === 'rejected'
                            ? t.statusRejected
                            : t.statusPending}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(reg)}
                          title={lang === 'ar' ? 'طباعة الوصل' : 'Imprimer reçu'}
                          aria-label={lang === 'ar' ? 'طباعة الوصل' : 'Imprimer reçu'}
                          className="w-9 h-9 rounded-lg bg-[#F3F6FA] border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <PrinterIcon className="w-4 h-4" />
                        </button>
                        <a
                          href={buildWhatsAppUrl(reg.whatsapp || reg.phone, waText)}
                          target="_blank"
                          rel="noreferrer"
                          title="WhatsApp"
                          aria-label="WhatsApp"
                          className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center transition-colors"
                        >
                          <WhatsAppIcon className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          disabled={busy}
                          data-testid={`delete-member-${reg.trackingCode}`}
                          onClick={() => setConfirmDeleteMember(reg)}
                          title={lang === 'ar' ? 'حذف المنخرط' : 'Supprimer l’adhérent'}
                          aria-label={lang === 'ar' ? 'حذف المنخرط' : 'Supprimer l’adhérent'}
                          className="w-9 h-9 rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-[var(--scout-border-subtle)]">
                      <select
                        aria-label={lang === 'ar' ? 'إدراج رسالة جاهزة' : 'Insérer un modèle'}
                        value=""
                        onChange={(e) => {
                          const tpl = OSN_REPLY_TEMPLATES.find((item) => item.id === e.target.value);
                          if (tpl) {
                            const rendered = renderReplyTemplate(tpl, reg, lang);
                            setNotesByCode((prev) => ({ ...prev, [reg.trackingCode]: rendered }));
                          }
                        }}
                        className="scout-input w-auto min-w-[180px] text-[12.5px] font-bold text-[#073B70]"
                      >
                        <option value="">
                          {lang === 'ar' ? 'اختر رداً جاهزاً...' : 'Réponse prête...'}
                        </option>
                        {OSN_REPLY_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {lang === 'ar' ? tpl.titleAr : tpl.titleFr}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder={t.adminNoteLabel}
                        value={notesByCode[reg.trackingCode] ?? reg.adminNote ?? ''}
                        onChange={(e) =>
                          setNotesByCode((prev) => ({ ...prev, [reg.trackingCode]: e.target.value }))
                        }
                        className="scout-input flex-1 min-w-[200px]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUpdateStatus(reg, 'approved')}
                          className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[42px] px-4 text-[13px]"
                        >
                          <CheckCircleIcon className="w-4 h-4 shrink-0" />
                          <span>{t.statusApproved}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUpdateStatus(reg, 'rejected')}
                          className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[42px] px-4 text-[13px]"
                        >
                          <XCircleIcon className="w-4 h-4 shrink-0" />
                          <span>{t.statusRejected}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Analytics Charts Tab (Donut & Column Charts) */}
        {activeTab === 'analytics' && (
          <Suspense fallback={<AdminTabFallback lang={lang} />}>
            <AdminChartsSection lang={lang} analytics={analytics} />
          </Suspense>
        )}

        {/* Excel / Word / CSV Ranked Roster Tab */}
        {activeTab === 'roster' && (
          <div className="space-y-4">
            <div className="no-print scout-card p-4 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'تصفية اللائحة بالاسم، الرمز أو الهاتف...'
                      : 'Filtrer le registre...'
                  }
                  className="scout-input ps-9"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | ApplicationStatus)}
                className="scout-input w-[155px] shrink-0"
              >
                <option value="all">{lang === 'ar' ? 'كل الحالات' : 'Tous les statuts'}</option>
                <option value="pending">{t.statusPending}</option>
                <option value="approved">{t.statusApproved}</option>
                <option value="rejected">{t.statusRejected}</option>
              </select>
              <select
                value={troopFilter}
                onChange={(e) => setTroopFilter(e.target.value)}
                className="scout-input w-[175px] shrink-0"
              >
                <option value="all">{lang === 'ar' ? 'كل الأفواج' : 'Tous les groupes'}</option>
                {uniqueTroops.map((tr) => (
                  <option key={tr} value={tr}>
                    {tr}
                  </option>
                ))}
              </select>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="scout-input w-[165px] shrink-0"
              >
                <option value="all">{lang === 'ar' ? 'كل المراحل' : 'Toutes branches'}</option>
                {SCOUT_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {lang === 'ar' ? st.ar : st.fr}
                  </option>
                ))}
              </select>
            </div>
            {selectedCodes.length > 0 && (
              <div className="no-print scout-card px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#FFFDFB] border-[#F9C69D]">
                <span className="text-[12.5px] font-extrabold text-[#C4550B] tabular-nums">
                  {lang === 'ar'
                    ? `تم تحديد ${selectedCodes.length} منخرطاً لإجراء جماعي`
                    : `${selectedCodes.length} adhérent(s) sélectionné(s)`}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBatchAction('approve')}
                    className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[34px] px-3 text-[12px]"
                  >
                    <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'ar' ? 'قبول المحدد' : 'Approuver'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBatchAction('reject')}
                    className="scout-btn bg-amber-600 hover:bg-amber-700 text-white min-h-[34px] px-3 text-[12px]"
                  >
                    <XCircleIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'ar' ? 'رفض المحدد' : 'Refuser'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmBatchDelete(true)}
                    className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[34px] px-3 text-[12px]"
                  >
                    <TrashIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'ar' ? 'حذف المحدد' : 'Supprimer'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setSelectedCodes([])}
                    className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[12px]"
                  >
                    {lang === 'ar' ? 'إلغاء' : 'Annuler'}
                  </button>
                </div>
              </div>
            )}
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminRosterTable
                lang={lang}
                records={filteredRegistrations}
                seasonYear={stats.seasonYear}
                onPreviewForm={setPreviewReceipt}
                onQuickStatus={handleUpdateStatus}
                onDeleteMember={setConfirmDeleteMember}
                selectedCodes={selectedCodes}
                onToggleSelectCode={toggleSelectCode}
                onToggleSelectAll={toggleSelectAll}
                busy={busy}
              />
            </Suspense>
          </div>
        )}

        {/* Registration Assistance & Ready-Made Official Scout Responses Tab */}
        {activeTab === 'intake' && (
          <Suspense fallback={<AdminTabFallback lang={lang} />}>
            <AdminIntakeTools
              lang={lang}
              registrations={registrations}
              onRecordAdded={loadAdminData}
              onRecordUpdated={(trackingCode, nextStatus, note) => {
                setRegistrations((prev) =>
                  prev.map((r) =>
                    r.trackingCode === trackingCode
                      ? { ...r, status: nextStatus, adminNote: note }
                      : r
                  )
                );
              }}
              onPreviewForm={setPreviewReceipt}
            />
          </Suspense>
        )}

        {/* Media / Hero Background Image Tab */}
        {activeTab === 'media' && (
          <Suspense fallback={<AdminTabFallback lang={lang} />}>
            <AdminMediaTab
              lang={lang}
              siteImages={siteImages}
              onSiteImagesUpdated={onSiteImagesUpdated}
            />
          </Suspense>
        )}

        {/* Editable Delegation Settings Tab */}
        {activeTab === 'settings' && (
          <div className="space-y-5">
            <form
              onSubmit={handleSaveSettings}
              className="scout-card p-7 max-w-2xl space-y-4"
            >
            <h2 className="font-[var(--font-display)] font-bold text-[19px] text-[#073B70] flex items-center gap-2">
              <SettingsIcon className="w-5 h-5 text-[#F47721] shrink-0" />
              <span>
                {lang === 'ar'
                  ? 'بيانات التواصل وروابط الشبكات الاجتماعية'
                  : 'Coordonnées et réseaux sociaux'}
              </span>
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-phone" className="scout-label">
                  {t.labelPhone}
                </label>
                <input
                  id="set-phone"
                  type="text"
                  dir="ltr"
                  value={draftSettings.phone}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, phone: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div>
                <label htmlFor="set-wa" className="scout-label">
                  {t.labelWhatsapp}
                </label>
                <input
                  id="set-wa"
                  type="text"
                  dir="ltr"
                  value={draftSettings.whatsapp}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, whatsapp: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="set-email" className="scout-label">
                  {t.labelEmail}
                </label>
                <input
                  id="set-email"
                  type="email"
                  dir="ltr"
                  value={draftSettings.email}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, email: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div>
                <label htmlFor="set-fb" className="scout-label">
                  Facebook URL
                </label>
                <input
                  id="set-fb"
                  type="url"
                  dir="ltr"
                  value={draftSettings.facebookUrl}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, facebookUrl: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div>
                <label htmlFor="set-ig" className="scout-label">
                  Instagram URL
                </label>
                <input
                  id="set-ig"
                  type="url"
                  dir="ltr"
                  value={draftSettings.instagramUrl}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, instagramUrl: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="set-addr-ar" className="scout-label">
                  {lang === 'ar' ? 'العنوان بالعربية' : 'Adresse (Arabe)'}
                </label>
                <input
                  id="set-addr-ar"
                  type="text"
                  value={draftSettings.addressAr}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, addressAr: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="set-addr-fr" className="scout-label">
                  {lang === 'ar' ? 'العنوان بالفرنسية' : 'Adresse (Français)'}
                </label>
                <input
                  id="set-addr-fr"
                  type="text"
                  dir="ltr"
                  value={draftSettings.addressFr}
                  onChange={(e) => setDraftSettings((s) => ({ ...s, addressFr: e.target.value }))}
                  className="scout-input"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="scout-btn scout-btn-primary w-auto"
            >
              {lang === 'ar' ? 'حفظ الإعدادات' : 'Enregistrer'}
            </button>
          </form>

          {dbAdminUser && (
            <form
              onSubmit={handleChangePassword}
              className="scout-card p-7 max-w-2xl space-y-4"
            >
              <h2 className="font-[var(--font-display)] font-bold text-[18px] text-[#073B70]">
                {lang === 'ar' ? 'تغيير كلمة مرور الإدارة' : 'Changer le mot de passe admin'}
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pwd-current" className="scout-label">
                    {lang === 'ar' ? 'كلمة المرور الحالية' : 'Mot de passe actuel'}
                  </label>
                  <input
                    id="pwd-current"
                    type="password"
                    dir="ltr"
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="pwd-new" className="scout-label">
                    {lang === 'ar' ? 'كلمة المرور الجديدة' : 'Nouveau mot de passe'}
                  </label>
                  <input
                    id="pwd-new"
                    type="password"
                    dir="ltr"
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    className="scout-input"
                  />
                </div>
              </div>
              {pwdFeedback && (
                <ScoutAlert
                  variant={pwdFeedback.type === 'ok' ? 'success' : 'error'}
                  onDismiss={() => setPwdFeedback(null)}
                  dismissLabel={lang === 'ar' ? 'إغلاق التنبيه' : 'Fermer'}
                >
                  {pwdFeedback.text}
                </ScoutAlert>
              )}
              <button
                type="submit"
                disabled={busy}
                className="scout-btn scout-btn-navy w-auto"
              >
                {lang === 'ar' ? 'تحديث كلمة المرور' : 'Mettre à jour'}
              </button>
            </form>
          )}

          {/* Visitor Opinions Moderation Card */}
          <div className="scout-card p-7 max-w-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-[var(--font-display)] font-bold text-[18px] text-[#073B70] flex items-center gap-2">
                <StarIcon className="w-5 h-5 text-[#F47721] shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `آراء وتقييمات الزوار (${opinionsSummary.totalCount})`
                    : `Avis des visiteurs (${opinionsSummary.totalCount})`}
                </span>
              </h2>
              {opinionsSummary.totalCount > 0 && (
                <span className="text-[12.5px] font-extrabold text-[#C4550B] tabular-nums">
                  {opinionsSummary.averageRating.toFixed(1)} / 5 ★
                </span>
              )}
            </div>

            {opinionsSummary.opinions.length === 0 ? (
              <p className="text-[13px] text-[var(--scout-text-muted)]">
                {lang === 'ar'
                  ? 'لا توجد آراء مضافة حالياً.'
                  : 'Aucun avis enregistré pour le moment.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto">
                {opinionsSummary.opinions.map((op) => (
                  <div
                    key={op.id}
                    className="rounded-lg border border-[var(--scout-border)] bg-[#FAFBFD] p-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 text-start space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[13px] text-[#073B70]">{op.authorName}</span>
                        <span className="text-[11px] font-extrabold text-[#F47721] tabular-nums">
                          {op.rating}/5 ★
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#243B53] leading-snug">{op.comment}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await deleteAdminOpinion(op.id);
                          const refreshed = await fetchPublicOpinions();
                          onOpinionsUpdated(refreshed);
                          setFeedback(
                            lang === 'ar' ? 'تم حذف الرأي بنجاح.' : 'Avis supprimé.'
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                      title={lang === 'ar' ? 'حذف الرأي' : 'Supprimer'}
                      aria-label={lang === 'ar' ? 'حذف الرأي' : 'Supprimer'}
                      className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        )}
      </div>

      {/* Receipt Print Modal (outside z-10 container so it sits cleanly above the sticky header) */}
      {previewReceipt && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'معاينة الاستمارة الإلكترونية للانخراط' : 'Aperçu du formulaire électronique d’adhésion'}
        >
          <div className="relative bg-[#F3F6FA] rounded-2xl max-w-3xl w-full shadow-2xl max-h-[92dvh] overflow-y-auto border border-[var(--scout-border)]">
            <div className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 px-6 py-3 bg-white/95 backdrop-blur-xs border-b border-[var(--scout-border-subtle)] rounded-t-2xl">
              <p className="font-[var(--font-display)] font-bold text-[14.5px] text-[#073B70] truncate">
                {lang === 'ar'
                  ? 'معاينة الاستمارة الإلكترونية للانخراط'
                  : 'Aperçu du formulaire électronique d’adhésion'}
              </p>
              <button
                type="button"
                aria-label={lang === 'ar' ? 'إغلاق المعاينة' : 'Fermer l’aperçu'}
                onClick={() => setPreviewReceipt(null)}
                className="w-9 h-9 rounded-full bg-[#F3F6FA] border border-[var(--scout-border)] flex items-center justify-center text-[#073B70] hover:bg-red-50 hover:border-red-200 hover:text-red-600 transition-colors cursor-pointer shrink-0"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<AdminTabFallback lang={lang} />}>
                <ReceiptCard
                  lang={lang}
                  mode="full"
                  trackingCode={previewReceipt.trackingCode}
                  fullName={previewReceipt.fullName}
                  email={previewReceipt.email}
                  phone={previewReceipt.phone}
                  whatsapp={previewReceipt.whatsapp}
                  address={previewReceipt.address}
                  educationLevel={previewReceipt.educationLevel}
                  schoolName={previewReceipt.schoolName}
                  guardianName={previewReceipt.guardianName}
                  guardianPhone={previewReceipt.guardianPhone}
                  troop={previewReceipt.troop}
                  stage={previewReceipt.stage}
                  city={previewReceipt.city}
                  birthDate={previewReceipt.birthDate}
                  status={previewReceipt.status}
                  adminNote={previewReceipt.adminNote}
                  submittedAtMs={previewReceipt.createdAtMs}
                  photoDataUrl={previewReceipt.photoDataUrl}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Individual Member Deletion Confirmation Dialog */}
      {confirmDeleteMember && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'تأكيد حذف المنخرط' : 'Confirmer la suppression'}
        >
          <div className="scout-card max-w-md w-full p-6 space-y-4 border border-red-200 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <TrashIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-start">
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {lang === 'ar' ? 'تأكيد حذف المنخرط' : 'Confirmer la suppression'}
                </h3>
                <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                  {lang === 'ar'
                    ? `هل أنت متأكد من حذف ملف المنخرط "${confirmDeleteMember.fullName}" (${confirmDeleteMember.trackingCode}) بشكل نهائي؟`
                    : `Voulez-vous supprimer définitivement le dossier de "${confirmDeleteMember.fullName}" (${confirmDeleteMember.trackingCode}) ?`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--scout-border-subtle)]">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDeleteMember(null)}
                className="scout-btn scout-btn-outline min-h-[40px] px-4 text-[13px]"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="confirm-delete-member-btn"
                onClick={handleConfirmDeleteMember}
                className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[40px] px-5 text-[13px]"
              >
                <TrashIcon className="w-4 h-4 shrink-0" />
                <span>{lang === 'ar' ? 'تأكيد الحذف' : 'Supprimer'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Members Deletion Confirmation Dialog */}
      {confirmBatchDelete && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'تأكيد الحذف الجماعي' : 'Confirmer la suppression groupée'}
        >
          <div className="scout-card max-w-md w-full p-6 space-y-4 border border-red-200 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <TrashIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-start">
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {lang === 'ar' ? 'تأكيد حذف المنخرطين المحددين' : 'Supprimer la sélection'}
                </h3>
                <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                  {lang === 'ar'
                    ? `هل أنت متأكد من حذف (${selectedCodes.length}) منخرطين محددين بشكل نهائي؟ لا يمكن التراجع عن هذا الإجراء.`
                    : `Voulez-vous supprimer définitivement les ${selectedCodes.length} dossiers sélectionnés ?`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--scout-border-subtle)]">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmBatchDelete(false)}
                className="scout-btn scout-btn-outline min-h-[40px] px-4 text-[13px]"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="confirm-batch-delete-btn"
                onClick={() => handleBatchAction('delete')}
                className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[40px] px-5 text-[13px]"
              >
                <TrashIcon className="w-4 h-4 shrink-0" />
                <span>{lang === 'ar' ? 'تأكيد الحذف الجماعي' : 'Confirmer'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Stats Reset & Clear Members Confirmation Dialog (Preserves Settings & Images) */}
      {confirmResetData && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'تأكيد تصفير معطيات الإدارة' : 'Confirmer la réinitialisation'}
        >
          <div className="scout-card max-w-md w-full p-6 space-y-4 border border-red-200 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <RotateCcwIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-start">
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {lang === 'ar'
                    ? 'تصفير معطيات الإدارة ومسح جميع المنخرطين'
                    : 'Réinitialiser les statistiques et vider les adhérents'}
                </h3>
                <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                  {lang === 'ar'
                    ? 'سيتم تصفير جميع عدادات الإدارة ومسح قائمة المنخرطين المسجلين بالكامل، مع الحفاظ التام على معطيات الإعدادات والصور الخاصة بالمنصة.'
                    : 'Toutes les statistiques seront remises à zéro et les dossiers supprimés, tout en conservant les paramètres et les images.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--scout-border-subtle)]">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmResetData(false)}
                className="scout-btn scout-btn-outline min-h-[40px] px-4 text-[13px]"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="confirm-reset-data-btn"
                onClick={handleConfirmResetData}
                className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[40px] px-5 text-[13px]"
              >
                <RotateCcwIcon className="w-4 h-4 shrink-0" />
                <span>{lang === 'ar' ? 'تأكيد التصفير' : 'Confirmer'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
