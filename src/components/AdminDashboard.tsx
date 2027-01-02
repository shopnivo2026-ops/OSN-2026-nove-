import {
  CheckCircleIcon,
  CloseIcon,
  DatabaseIcon,
  DownloadIcon,
  EyeIcon,
  PencilIcon,
  PrinterIcon,
  RotateCcwIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
  UserIcon,
  WhatsAppIcon,
  XCircleIcon,
} from './ScoutIcons';
import { AdminActivationModal, type ActivationCodeInfo } from './AdminActivationModal';
import { ScoutAlert } from './ScoutAlert';
import { ScoutToast, type ScoutToastMessage, type ScoutToastVariant } from './ScoutToast';
import { onAuthStateChanged, type User } from '@firebase/auth';
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { getTranslations } from '../i18n/translations';
import { auth, signOutUser } from '../services/firebase';
import {
  adminLogoutSession,
  batchManageRegistrations,
  deleteRegistrationRecord,
  fetchAdminActivityEnrollments,
  fetchAdminMemberAccounts,
  fetchAdminProfileChangeRequests,
  fetchAllRegistrations,
  getAdminSessionMeta,
  getAdminSessionUser,
  getMemberSessionInfo,
  isUnauthorizedError,
  memberLogoutSession,
  onAdminSessionExpired,
  onMemberSessionExpired,
  resetAdminDataOnly,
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
  type PortalActivityRecord,
  type PortalNewsRecord,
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
  statusDisplayName,
} from '../utils/adminAnalytics';
import { getRolePermissions, type StaffRole } from '../utils/rbac';
import { AdminLoginScreen } from './AdminLoginScreen';
import { ADMIN_NAV_ITEMS, AdminSidebar, type AdminTabId } from './AdminSidebar';
import { AdminStageBadge } from './AdminStageBadge';
import { PWAInstallButton } from './PWAInstallButton';

const AdminActivitiesTab = lazy(() =>
  import('./AdminActivitiesTab').then((m) => ({ default: m.AdminActivitiesTab }))
);
const AdminGalleryTab = lazy(() =>
  import('./AdminGalleryTab').then((m) => ({ default: m.AdminGalleryTab }))
);
const AdminNewsTab = lazy(() =>
  import('./AdminNewsTab').then((m) => ({ default: m.AdminNewsTab }))
);
const AdminPartnersTab = lazy(() =>
  import('./AdminPartnersTab').then((m) => ({ default: m.AdminPartnersTab }))
);
const AdminChartsSection = lazy(() =>
  import('./AdminChartsSection').then((m) => ({ default: m.AdminChartsSection }))
);
const AdminIntakeTools = lazy(() =>
  import('./AdminIntakeTools').then((m) => ({ default: m.AdminIntakeTools }))
);
const AdminCampsTab = lazy(() =>
  import('./AdminCampsTab').then((m) => ({ default: m.AdminCampsTab }))
);
const AdminAttendanceTab = lazy(() =>
  import('./AdminAttendanceTab').then((m) => ({ default: m.AdminAttendanceTab }))
);
const AdminReportsTab = lazy(() =>
  import('./AdminReportsTab').then((m) => ({ default: m.AdminReportsTab }))
);
const AdminBoardTab = lazy(() =>
  import('./AdminBoardTab').then((m) => ({ default: m.AdminBoardTab }))
);
const AdminSettingsTab = lazy(() =>
  import('./AdminSettingsTab').then((m) => ({ default: m.AdminSettingsTab }))
);
const AdminRosterTable = lazy(() =>
  import('./AdminRosterTable').then((m) => ({ default: m.AdminRosterTable }))
);
const ReceiptCard = lazy(() =>
  import('./ReceiptCard').then((m) => ({ default: m.ReceiptCard }))
);
const MemberPortal = lazy(() =>
  import('./MemberPortal').then((m) => ({ default: m.MemberPortal }))
);
const AdminMemberAccountsTab = lazy(() =>
  import('./AdminMemberAccountsTab').then((m) => ({ default: m.AdminMemberAccountsTab }))
);
const AdminMemberContentTab = lazy(() =>
  import('./AdminMemberContentTab').then((m) => ({ default: m.AdminMemberContentTab }))
);
const AdminRequestsTab = lazy(() =>
  import('./AdminRequestsTab').then((m) => ({ default: m.AdminRequestsTab }))
);
const AdminApplicationDetailModal = lazy(() =>
  import('./AdminApplicationDetailModal').then((m) => ({
    default: m.AdminApplicationDetailModal,
  }))
);

function AdminTabFallback({ lang }: { lang: Language }) {
  return (
    <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 flex items-center justify-center">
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
  portalActivities: PortalActivityRecord[];
  portalNews: PortalNewsRecord[];
  onStatsUpdated: (next: DelegationStats) => void;
  onSettingsUpdated: (next: DelegationSettings) => void;
  onSiteImagesUpdated: (next: SiteImages) => void;
  onOpinionsUpdated: (next: OpinionsSummary) => void;
  onPortalActivitiesUpdated: (next: PortalActivityRecord[]) => void;
  onPortalNewsUpdated: (next: PortalNewsRecord[]) => void;
}

export function AdminDashboard({
  lang,
  stats,
  settings,
  siteImages,
  opinionsSummary,
  portalActivities,
  portalNews,
  onStatsUpdated,
  onSettingsUpdated,
  onSiteImagesUpdated,
  onOpinionsUpdated,
  onPortalActivitiesUpdated,
  onPortalNewsUpdated,
}: AdminDashboardProps) {
  const isAr = lang === 'ar';
  const t = getTranslations(lang);
  const [user, setUser] = useState<User | null>(null);
  const [dbAdminUser, setDbAdminUser] = useState<string | null>(() => getAdminSessionUser());
  const [adminRole, setAdminRole] = useState<StaffRole>(() => getAdminSessionMeta().role);
  const [memberUser, setMemberUser] = useState<{
    username: string;
    trackingCode: string;
    fullName: string;
  } | null>(() => getMemberSessionInfo());
  const [memberPendingCount, setMemberPendingCount] = useState(0);
  const [requestsPendingCount, setRequestsPendingCount] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTabId>('registrations');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('osn_admin_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<ScoutToastMessage | null>(null);

  const notify = useCallback(
    (text: string, variant: ScoutToastVariant = 'success', title?: string) => {
      setToast({
        id: Date.now(),
        variant,
        title:
          title ??
          (variant === 'success'
            ? isAr
              ? 'تمت العملية بنجاح'
              : 'Succès'
            : variant === 'error'
            ? isAr
              ? 'تنبيه خطأ'
              : 'Erreur'
            : isAr
            ? 'إشعار إداري'
            : 'Notification'),
        text,
      });
    },
    [isAr]
  );

  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [notesByCode, setNotesByCode] = useState<Record<string, string>>({});
  const [replyModalReg, setReplyModalReg] = useState<RegistrationRecord | null>(null);
  const [detailModalReg, setDetailModalReg] = useState<RegistrationRecord | null>(null);
  const [activationLinkModal, setActivationLinkModal] = useState<ActivationCodeInfo | null>(null);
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
    return onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('osn_admin_sidebar_collapsed_v1', sidebarCollapsed ? '1' : '0');
    } catch {
      // Ignore storage quota errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const hasModal =
      Boolean(replyModalReg) ||
      Boolean(confirmDeleteMember) ||
      confirmBatchDelete ||
      confirmResetData ||
      Boolean(previewReceipt);
    if (!hasModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (replyModalReg) setReplyModalReg(null);
      else if (confirmDeleteMember) setConfirmDeleteMember(null);
      else if (confirmBatchDelete) setConfirmBatchDelete(false);
      else if (confirmResetData) setConfirmResetData(false);
      else if (previewReceipt) setPreviewReceipt(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [replyModalReg, confirmDeleteMember, confirmBatchDelete, confirmResetData, previewReceipt]);

  const handleSessionExpired = useCallback(() => {
    const expiredMsg = isAr
      ? 'انتهت صلاحية جلسة الإدارة أو تمت إعادة تشغيل الخادم. يرجى تسجيل الدخول مجدداً.'
      : 'Votre session administrateur a expiré ou le serveur a redémarré. Veuillez vous reconnecter.';
    setDbAdminUser(null);
    setRegistrations([]);
    setSelectedCodes([]);
    setPreviewReceipt(null);
    setConfirmDeleteMember(null);
    setConfirmBatchDelete(false);
    setConfirmResetData(false);
    setFeedback(null);
    setSessionExpiredNotice(expiredMsg);
    if (auth.currentUser) {
      signOutUser().catch(() => {});
    }
    notify(expiredMsg, 'warning', isAr ? 'انتهت الجلسة' : 'Session expirée');
  }, [isAr, notify]);

  useEffect(() => {
    return onAdminSessionExpired(handleSessionExpired);
  }, [handleSessionExpired]);

  useEffect(() => {
    return onMemberSessionExpired(() => {
      setMemberUser(null);
      setSessionExpiredNotice(
        isAr
          ? 'انتهت صلاحية جلسة المنخرط أو تم تحديث حالة الحساب. يرجى تسجيل الدخول مجدداً.'
          : 'Votre session adhérent a expiré. Veuillez vous reconnecter.'
      );
    });
  }, [isAr]);

  const isFirebaseAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
  const isAdminUser = Boolean(dbAdminUser || isFirebaseAdmin);
  const effectiveRole: StaffRole = isFirebaseAdmin && !dbAdminUser ? 'general_director' : adminRole;
  const permissions = useMemo(() => getRolePermissions(effectiveRole), [effectiveRole]);

  const loadAdminData = async () => {
    if (!isAdminUser) return;
    setBusy(true);
    try {
      const [regs, accounts, changeReqs, enrollments] = await Promise.all([
        fetchAllRegistrations(),
        permissions.canManageMemberAccounts ? fetchAdminMemberAccounts().catch(() => []) : Promise.resolve([]),
        permissions.canManageRequests ? fetchAdminProfileChangeRequests().catch(() => []) : Promise.resolve([]),
        permissions.canManageRequests ? fetchAdminActivityEnrollments().catch(() => []) : Promise.resolve([]),
      ]);
      setRegistrations(regs);
      setMemberPendingCount(
        accounts.filter((a) => a.status === 'pending' || a.passwordResetRequested).length
      );
      setRequestsPendingCount(
        changeReqs.filter((r) => r.status === 'pending').length +
          enrollments.filter((e) => e.status === 'pending').length
      );
    } catch (err) {
      if (isUnauthorizedError(err)) {
        handleSessionExpired();
        return;
      }
      console.error('Admin load error:', err);
      const msg = isAr
        ? 'تعذر تحميل قائمة الطلبات من الخادم. يرجى المحاولة مرة أخرى.'
        : 'Impossible de charger les demandes depuis le serveur.';
      setFeedback(msg);
      notify(msg, 'error');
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
    setAdminRole('general_director');
    setMemberPendingCount(0);
    setRequestsPendingCount(0);
    if (user) {
      await signOutUser().catch(() => {});
    }
    setRegistrations([]);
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
    const set = new Set<string>(SCOUT_TROOPS.map((tr) => (isAr ? tr.ar : tr.fr)));
    registrations.forEach((r) => set.add(r.troop));
    return Array.from(set);
  }, [registrations, isAr]);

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

  const handleSeed = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await seedDelegationDefaults();
      const msg = isAr ? 'تمت تهيئة البيانات الأساسية بنجاح.' : 'Données initialisées.';
      notify(msg, 'success');
    } catch (err) {
      if (isUnauthorizedError(err)) {
        handleSessionExpired();
        return;
      }
      console.error('Seed failed:', err);
      const msg = isAr
        ? 'تعذر تهيئة البيانات الأساسية. يرجى المحاولة مرة أخرى.'
        : "Impossible d'initialiser les données par défaut.";
      setFeedback(msg);
      notify(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStatus = async (reg: RegistrationRecord, nextStatus: ApplicationStatus) => {
    if (nextStatus === 'rejected') {
      setDetailModalReg(reg);
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const note = notesByCode[reg.trackingCode] ?? reg.adminNote ?? '';
      const res = await updateRegistrationStatus(reg.trackingCode, nextStatus, note);

      setRegistrations((prev) =>
        prev.map((r) => (r.trackingCode === reg.trackingCode ? res.record : r))
      );

      if (autoSyncCounters) {
        const nextStats = applyStatusToStats(stats, reg.status, nextStatus);
        if (nextStats.membersCount !== stats.membersCount) {
          await saveDelegationStats(nextStats);
          onStatsUpdated(nextStats);
        }
      }

      if (res.activationCode && res.memberUsername) {
        setActivationLinkModal({
          username: res.memberUsername,
          activationCode: res.activationCode,
          fullName: res.record.fullName,
          trackingCode: res.record.trackingCode,
          phone: res.record.phone,
          whatsapp: res.record.whatsapp,
          troop: res.record.troop,
          expiresAtMs: res.activationExpiresAtMs,
        });
      }

      notify(
        isAr
          ? 'تم تحديث حالة الطلب وتزامن العداد بنجاح.'
          : 'Statut mis à jour et compteur synchronisé.',
        'success'
      );
    } catch (err) {
      if (isUnauthorizedError(err)) {
        handleSessionExpired();
        return;
      }
      console.error('Status update failed:', err);
      const msg = isAr
        ? 'تعذر تحديث حالة الطلب. يرجى المحاولة مرة أخرى.'
        : 'Impossible de mettre à jour le statut de la demande.';
      setFeedback(msg);
      notify(msg, 'error');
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
      notify(
        isAr
          ? `تم حذف ملف المنخرط (${target.fullName}) بنجاح.`
          : `Le dossier de ${target.fullName} a été supprimé avec succès.`,
        'warning'
      );
    } catch (err) {
      if (isUnauthorizedError(err)) {
        handleSessionExpired();
        return;
      }
      console.error('Delete member failed:', err);
      const msg = isAr ? 'تعذر حذف المنخرط. يرجى المحاولة مرة أخرى.' : 'Erreur lors de la suppression.';
      setFeedback(msg);
      notify(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmResetData = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const zeroStats = await resetAdminDataOnly();
      try {
        [
          'osn_admin_planned_activities_v1',
          'osn_admin_tech_sheets_v1',
          'osn_admin_authority_notices_v1',
          'osn_admin_camps_activities_v1',
          'osn_admin_attendance_sessions_v1',
          'osn_admin_financial_ledger_v1',
          'osn_admin_literary_report_v1',
          'osn_admin_board_members_v1',
          'osn_admin_partners_companies_v1',
        ].forEach((k) => localStorage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
      setRegistrations([]);
      setSelectedCodes([]);
      onStatsUpdated(zeroStats);
      onPortalActivitiesUpdated([]);
      onPortalNewsUpdated([]);
      onOpinionsUpdated({ opinions: [], averageRating: 0, totalCount: 0 });
      setConfirmResetData(false);
      notify(
        isAr
          ? 'تم تصفير الإدارة ومسح جميع البيانات التجريبية والسجلات مع الحفاظ على الإعدادات والصور.'
          : 'Toutes les données admin ont été réinitialisées en conservant les paramètres et les images.',
        'warning'
      );
    } catch (err) {
      if (isUnauthorizedError(err)) {
        handleSessionExpired();
        return;
      }
      console.error('Reset admin data failed:', err);
      const msg = isAr ? 'تعذر تصفير معطيات الإدارة.' : 'Erreur lors de la réinitialisation.';
      setFeedback(msg);
      notify(msg, 'error');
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
      notify(
        action === 'delete'
          ? isAr
            ? `تم حذف ${count} ملفاً منخرطاً دفعة واحدة بنجاح.`
            : `${count} dossier(s) supprimé(s) avec succès.`
          : action === 'approve'
          ? isAr
            ? `تم قبول ${count} طلباً دفعة واحدة وتحديث العداد.`
            : `${count} demande(s) approuvée(s) avec succès.`
          : isAr
          ? `تم رفض ${count} طلباً دفعة واحدة وتحديث العداد.`
          : `${count} demande(s) refusée(s) avec succès.`,
        action === 'approve' ? 'success' : 'warning'
      );
    } catch (err) {
      if (isUnauthorizedError(err)) {
        handleSessionExpired();
        return;
      }
      console.error('Batch operation failed:', err);
      const msg = isAr
        ? 'تعذر تنفيذ العملية الجماعية. يرجى المحاولة مجدداً.'
        : 'Erreur lors de l’opération groupée.';
      setFeedback(msg);
      notify(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!dbAdminUser && !user && memberUser) {
    return (
      <Suspense fallback={<AdminTabFallback lang={lang} />}>
        <MemberPortal
          lang={lang}
          memberInfo={memberUser}
          initialNews={portalNews}
          initialActivities={portalActivities}
          onLoggedOut={async () => {
            await memberLogoutSession();
            setMemberUser(null);
          }}
        />
      </Suspense>
    );
  }

  if (!dbAdminUser && !user) {
    return (
      <AdminLoginScreen
        lang={lang}
        initialNotice={sessionExpiredNotice}
        onLoginSuccess={(username) => {
          setSessionExpiredNotice(null);
          setDbAdminUser(username);
          setAdminRole(getAdminSessionMeta().role);
        }}
        onMemberLoginSuccess={(info) => {
          setSessionExpiredNotice(null);
          setMemberUser(info);
        }}
      />
    );
  }

  if (!isAdminUser) {
    return (
      <section className="scout-section-canvas py-12 min-h-[calc(100dvh-110px)] flex items-center justify-center px-4">
        <div className="bg-white border border-red-200 rounded-[var(--radius-lg)] max-w-md w-full p-8 text-center">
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

  const activeNavItem = ADMIN_NAV_ITEMS.find((item) => item.id === activeTab) ?? ADMIN_NAV_ITEMS[0];
  const userLabel = dbAdminUser || user?.email || '';
  const showSummaryBar = activeTab === 'registrations' || activeTab === 'roster' || activeTab === 'intake';

  return (
    <div className="scout-admin-workspace flex flex-1 w-full bg-[var(--scout-bg)]">
      {/* Persistent Collapsible Desktop Sidebar */}
      <AdminSidebar
        lang={lang}
        activeTab={activeTab}
        onSelectTab={(id) => {
          setActiveTab(id);
          setFeedback(null);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        userLabel={userLabel}
        seasonYear={stats.seasonYear}
        registrationsCount={analytics.total}
        pendingCount={analytics.pending}
        approvedCount={analytics.approved}
        memberPendingCount={memberPendingCount}
        requestsPendingCount={requestsPendingCount}
        adminRole={effectiveRole}
        onSignOut={handleSignOut}
      />

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Workspace Header Bar */}
        <div className="no-print bg-white border-b border-[var(--scout-border)] px-7 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold text-[#C4550B]">
              {t.adminTitle} · <span className="tabular-nums">{stats.seasonYear}</span>
            </p>
            <h1 className="font-[var(--font-display)] font-extrabold text-[22px] text-[#073B70] leading-tight truncate">
              {isAr ? activeNavItem.labelAr : activeNavItem.labelFr}
            </h1>
            <p className="text-[12.5px] text-[var(--scout-text-muted)] truncate">
              {isAr ? activeNavItem.descAr : activeNavItem.descFr}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} variant="compact" />
            <label className="min-h-[38px] inline-flex items-center gap-2 text-[12px] font-bold text-[#073B70] bg-[#FAFBFD] border border-[var(--scout-border)] px-3 rounded-lg cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoSyncCounters}
                onChange={(e) => setAutoSyncCounters(e.target.checked)}
                className="accent-[#F47721] w-4 h-4"
              />
              <span>{isAr ? 'مزامنة العدادات' : 'Auto-sync'}</span>
            </label>
            <button
              type="button"
              disabled={busy}
              data-testid="admin-refresh-btn"
              onClick={loadAdminData}
              className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
            >
              <RotateCcwIcon className={`w-4 h-4 text-[#073B70] shrink-0 ${busy ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
            </button>
            {permissions.canManageSiteSettings && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSeed}
                className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px] inline-flex"
              >
                <DatabaseIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                <span>{t.seedDefaults}</span>
              </button>
            )}
          </div>
        </div>

        {/* Workspace Content */}
        <main className="flex-1 p-7 space-y-5 max-w-[1440px] w-full mx-auto">
          {/* Quick Top Summary Metrics Bar (on membership tabs) */}
          {showSummaryBar && (
            <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] grid grid-cols-4 divide-x divide-x-reverse divide-[var(--scout-border-subtle)] overflow-hidden">
              <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#52657A]">
                  {isAr ? 'الطلبات المسجلة' : 'Total demandes'}
                </span>
                <span className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] tabular-nums">
                  {analytics.total}
                </span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#52657A]">
                  {isAr ? 'مقبول' : 'Approuvés'}
                </span>
                <span className="font-[var(--font-display)] font-black text-[22px] text-emerald-700 tabular-nums">
                  {analytics.approved}
                </span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#52657A]">
                  {isAr ? 'قيد المراجعة' : 'En attente'}
                </span>
                <span className="font-[var(--font-display)] font-black text-[22px] text-[#C4550B] tabular-nums">
                  {analytics.pending}
                </span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#52657A]">
                  {isAr ? 'نسبة القبول' : 'Taux d’acceptation'}
                </span>
                <span className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] tabular-nums">
                  {analytics.approvalRate}%
                </span>
              </div>
            </div>
          )}

          {feedback && (
            <ScoutAlert
              variant="error"
              title={isAr ? 'تنبيه إداري' : 'Erreur'}
              className="no-print"
              onDismiss={() => setFeedback(null)}
              dismissLabel={isAr ? 'إغلاق التنبيه' : 'Fermer'}
            >
              {feedback}
            </ScoutAlert>
          )}

          {/* 1. Registrations Tab */}
          {activeTab === 'registrations' && (
            <div className="space-y-4">
              <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-col gap-3">
                <div className="flex flex-wrap gap-2.5">
                  <div className="relative flex-1 min-w-[210px]">
                    <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isAr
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
                    <option value="all">{isAr ? 'كل الحالات' : 'Tous les statuts'}</option>
                    <option value="pending">{t.statusPending}</option>
                    <option value="under_review">{isAr ? 'قيد المراجعة' : 'En révision'}</option>
                    <option value="approved">{t.statusApproved}</option>
                    <option value="rejected">{t.statusRejected}</option>
                  </select>
                  <select
                    value={troopFilter}
                    onChange={(e) => setTroopFilter(e.target.value)}
                    className="scout-input w-[165px] shrink-0"
                  >
                    <option value="all">{isAr ? 'كل الأفواج' : 'Tous les groupes'}</option>
                    {uniqueTroops.map((tr) => (
                      <option key={tr} value={tr}>
                        {tr}
                      </option>
                    ))}
                  </select>
                  <select
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                    className="scout-input w-[155px] shrink-0"
                  >
                    <option value="all">{isAr ? 'كل المراحل' : 'Toutes branches'}</option>
                    {SCOUT_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {isAr ? st.ar : st.fr}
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
                    <span>{isAr ? 'تصدير CSV' : 'Exporter CSV'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: isAr ? 'الكل' : 'Tous', count: analytics.total },
                      { id: 'pending', label: isAr ? 'في الانتظار' : 'En attente', count: analytics.pending },
                      { id: 'under_review', label: isAr ? 'قيد المراجعة' : 'En révision', count: analytics.underReview },
                      { id: 'approved', label: isAr ? 'مقبول' : 'Approuvés', count: analytics.approved },
                      { id: 'rejected', label: isAr ? 'مرفوض' : 'Refusés', count: analytics.rejected },
                    ] as const
                  ).map((pill) => {
                    const active = statusFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setStatusFilter(pill.id)}
                        className={`min-h-[32px] px-3 rounded-lg text-[12px] font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#073B70] text-white border-[#073B70]'
                            : 'bg-[#FAFBFD] text-[#243B53] border-[var(--scout-border)] hover:bg-[#EAF2FA]'
                        }`}
                      >
                        <span>{pill.label}</span>
                        <span className={`tabular-nums text-[11px] ${active ? 'text-[#FB923C]' : 'text-[#64748B]'}`}>
                          {pill.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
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
                        <span>{isAr ? 'تحديد الكل' : 'Tout sélectionner'}</span>
                      </label>
                    )}
                    <p className="text-[12px] text-[#52657A] font-semibold tabular-nums">
                      {isAr
                        ? `عرض ${filteredRegistrations.length} من أصل ${registrations.length} طلب`
                        : `${filteredRegistrations.length} sur ${registrations.length} demande(s)`}
                    </p>
                    {(searchQuery.trim() !== '' ||
                      statusFilter !== 'all' ||
                      troopFilter !== 'all' ||
                      stageFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                          setTroopFilter('all');
                          setStageFilter('all');
                        }}
                        className="inline-flex items-center gap-1 text-[12px] font-bold text-[#C4550B] hover:text-[#073B70] transition-colors cursor-pointer"
                      >
                        <CloseIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'إعادة ضبط الفلاتر' : 'Réinitialiser'}</span>
                      </button>
                    )}
                  </div>

                  {selectedCodes.length > 0 && permissions.canApproveRegistrations && (
                    <div
                      data-testid="admin-batch-bar"
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="text-[12px] font-extrabold text-[#C4550B] tabular-nums me-1">
                        {isAr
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
                        <span>{isAr ? 'قبول المحدد' : 'Approuver'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleBatchAction('reject')}
                        className="scout-btn bg-amber-600 hover:bg-amber-700 text-white min-h-[34px] px-3 text-[12px]"
                      >
                        <XCircleIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'رفض المحدد' : 'Refuser'}</span>
                      </button>
                      {permissions.canDeleteRegistrations && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmBatchDelete(true)}
                          className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[34px] px-3 text-[12px]"
                        >
                          <TrashIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{isAr ? 'حذف المحدد' : 'Supprimer'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setSelectedCodes([])}
                        className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[12px]"
                      >
                        {isAr ? 'إلغاء' : 'Annuler'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {filteredRegistrations.length === 0 ? (
                <div className="bg-white rounded-[var(--radius-lg)] border border-[var(--scout-border)] p-10 text-center space-y-3 text-[#52657A]">
                  <p className="text-[13.5px] font-semibold">
                    {isAr ? 'لا توجد طلبات مطابقة للبحث.' : 'Aucune demande correspondante.'}
                  </p>
                  {(searchQuery.trim() !== '' ||
                    statusFilter !== 'all' ||
                    troopFilter !== 'all' ||
                    stageFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                        setTroopFilter('all');
                        setStageFilter('all');
                      }}
                      className="scout-btn scout-btn-outline min-h-[36px] px-4 text-[12.5px]"
                    >
                      <RotateCcwIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'إظهار جميع الطلبات' : 'Afficher toutes les demandes'}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[var(--scout-border-subtle)] bg-[#FAFBFD] flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-[var(--font-display)] font-extrabold text-[15.5px] text-[#073B70]">
                        {isAr
                          ? 'جدول طلبات الانخراط — مندوبية جمعة سحيم'
                          : "Tableau des demandes d'adhésion — Jemaat Shaim"}
                      </h2>
                      <p className="text-[11.5px] text-[#52657A] tabular-nums">
                        {isAr
                          ? `العدد المعروض: ${filteredRegistrations.length}`
                          : `${filteredRegistrations.length} demande(s)`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="no-print scout-btn scout-btn-outline min-h-[34px] px-3 text-[12px]"
                    >
                      <PrinterIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'طباعة الجدول' : 'Imprimer'}</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[12.5px]">
                      <thead>
                        <tr className="bg-[#073B70] text-white text-start">
                          <th className="no-print px-2.5 py-3 text-center w-10 border-b border-[#062F5A]">
                            <input
                              type="checkbox"
                              aria-label={isAr ? 'تحديد الكل' : 'Tout sélectionner'}
                              checked={
                                filteredRegistrations.length > 0 &&
                                filteredRegistrations.every((r) => selectedCodes.includes(r.trackingCode))
                              }
                              onChange={() =>
                                toggleSelectAll(filteredRegistrations.map((r) => r.trackingCode))
                              }
                              className="accent-[#F47721] w-4 h-4 cursor-pointer"
                            />
                          </th>
                          <th className="px-3 py-3 font-extrabold text-center w-10 border-b border-[#062F5A]">
                            #
                          </th>
                          <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                            {isAr ? 'رمز التتبع' : 'Code suivi'}
                          </th>
                          <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                            {isAr ? 'الاسم الكامل' : 'Nom complet'}
                          </th>
                          <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                            {isAr ? 'المرحلة والفوج' : 'Branche & groupe'}
                          </th>
                          <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                            {isAr ? 'المدينة والاتصال' : 'Ville & contact'}
                          </th>
                          <th className="px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                            {isAr ? 'الحالة' : 'Statut'}
                          </th>
                          <th className="px-3 py-3 font-extrabold border-b border-[#062F5A]">
                            {isAr ? 'الملاحظة / الرد' : 'Note / réponse'}
                          </th>
                          <th className="no-print px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                            {isAr ? 'الإجراءات' : 'Actions'}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRegistrations.map((reg, idx) => {
                          const isSelected = selectedCodes.includes(reg.trackingCode);
                          const customOrSavedReply = (
                            notesByCode[reg.trackingCode] ??
                            reg.adminNote ??
                            ''
                          ).trim();
                          const waText =
                            customOrSavedReply ||
                            (isAr
                              ? `السلام عليكم ${reg.fullName}، بخصوص طلب انخراطكم بمنظمة الكشاف الوطني — مندوبية جمعة سحيم (${reg.trackingCode})، حالة ملفكم هي: ${
                                  reg.status === 'approved'
                                    ? 'مقبول'
                                    : reg.status === 'rejected'
                                    ? 'مرفوض'
                                    : 'قيد المراجعة'
                                }.`
                              : `Bonjour ${reg.fullName}, concernant votre inscription OSN Jemaat Shaim (${reg.trackingCode}).`);

                          return (
                            <tr
                              key={reg.trackingCode}
                              className={`border-b border-[#E2E8F0] transition-colors ${
                                isSelected
                                  ? 'bg-[#FFF5EC]'
                                  : idx % 2 === 0
                                  ? 'bg-white'
                                  : 'bg-[#F8FAFC]'
                              } hover:bg-[#EFF5FC]`}
                            >
                              <td className="no-print px-2.5 py-2.5 text-center border-e border-[#E2E8F0]">
                                <input
                                  type="checkbox"
                                  aria-label={`${isAr ? 'تحديد' : 'Sélectionner'} ${reg.fullName}`}
                                  checked={isSelected}
                                  onChange={() => toggleSelectCode(reg.trackingCode)}
                                  className="accent-[#F47721] w-4 h-4 cursor-pointer"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2.5 font-[var(--font-mono)] font-bold text-[#073B70] whitespace-nowrap border-e border-[#E2E8F0]">
                                <span dir="ltr">{reg.trackingCode}</span>
                              </td>
                              <td className="px-3 py-2.5 border-e border-[#E2E8F0]">
                                <div className="flex items-center gap-2.5 min-w-[180px]">
                                  <div className="w-8 h-9 rounded-md bg-[#F3F6FA] border border-[var(--scout-border)] overflow-hidden flex items-center justify-center shrink-0">
                                    {reg.photoDataUrl ? (
                                      <img
                                        src={reg.photoDataUrl}
                                        alt={reg.fullName}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover object-top"
                                      />
                                    ) : (
                                      <UserIcon className="w-4 h-4 text-slate-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-extrabold text-[#073B70] leading-snug">
                                      {reg.fullName}
                                    </p>
                                    {reg.email && (
                                      <p className="text-[11px] text-[#64748B] truncate" dir="ltr">
                                        {reg.email}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[155px]">
                                <div className="flex flex-col items-start gap-1">
                                  <AdminStageBadge stage={reg.stage} lang={lang} />
                                  <span className="text-[11.5px] font-semibold text-[#52657A]">
                                    {reg.troop}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                                <p className="font-bold text-[#243B53]">{reg.city}</p>
                                <p className="text-[11.5px] font-[var(--font-mono)] text-[#52657A]" dir="ltr">
                                  {reg.phone}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 text-center border-e border-[#E2E8F0] whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${
                                    reg.status === 'approved'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : reg.status === 'under_review'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : reg.status === 'rejected'
                                      ? 'bg-red-50 text-red-700 border-red-200'
                                      : 'bg-amber-50 text-[#C4550B] border-amber-200'
                                  }`}
                                >
                                  {statusDisplayName(reg.status, lang)}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 border-e border-[#E2E8F0] max-w-[230px]">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[11.5px] text-[#334E68] line-clamp-2">
                                    {customOrSavedReply || (
                                      <span className="text-slate-400">
                                        {isAr ? '— بدون ملاحظة —' : '— Sans note —'}
                                      </span>
                                    )}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setReplyModalReg(reg)}
                                    title={isAr ? 'كتابة ملاحظة أو رد جاهز' : 'Modifier la note'}
                                    className="no-print w-7 h-7 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center shrink-0 cursor-pointer"
                                  >
                                    <PencilIcon className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                              <td className="no-print px-3 py-2.5">
                                <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => setDetailModalReg(reg)}
                                    title={isAr ? 'عرض الملف الكامل والوثائق' : 'Voir le dossier complet'}
                                    aria-label={isAr ? 'عرض الملف الكامل' : 'Voir le dossier'}
                                    className="w-8 h-8 rounded-md bg-[#073B70]/10 border border-[#073B70]/20 text-[#073B70] hover:bg-[#073B70] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <EyeIcon className="w-4 h-4" />
                                  </button>
                                  {!permissions.isReadOnly && permissions.canApproveRegistrations && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleUpdateStatus(reg, 'approved')}
                                        title={t.statusApproved}
                                        aria-label={`${t.statusApproved} ${reg.fullName}`}
                                        className="w-8 h-8 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <CheckCircleIcon className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => setDetailModalReg(reg)}
                                        title={t.statusRejected}
                                        aria-label={`${t.statusRejected} ${reg.fullName}`}
                                        className="w-8 h-8 rounded-md bg-amber-600 hover:bg-amber-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <XCircleIcon className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setPreviewReceipt(reg)}
                                    title={isAr ? 'طباعة الوصل' : 'Imprimer reçu'}
                                    aria-label={isAr ? 'طباعة الوصل' : 'Imprimer reçu'}
                                    className="w-8 h-8 rounded-md bg-[#F3F6FA] border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <PrinterIcon className="w-3.5 h-3.5" />
                                  </button>
                                  <a
                                    href={buildWhatsAppUrl(reg.whatsapp || reg.phone, waText)}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="WhatsApp"
                                    aria-label="WhatsApp"
                                    className="w-8 h-8 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center transition-colors"
                                  >
                                    <WhatsAppIcon className="w-3.5 h-3.5" />
                                  </a>
                                  {permissions.canDeleteRegistrations && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      data-testid={`delete-member-${reg.trackingCode}`}
                                      onClick={() => setConfirmDeleteMember(reg)}
                                      title={isAr ? 'حذف المنخرط' : 'Supprimer l’adhérent'}
                                      aria-label={isAr ? 'حذف المنخرط' : 'Supprimer l’adhérent'}
                                      className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                      <TrashIcon className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. Intake / Direct Registration Tab */}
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

          {/* 3. Roster & Lists Tab */}
          {activeTab === 'roster' && (
            <div className="space-y-4">
              <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isAr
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
                  <option value="all">{isAr ? 'كل الحالات' : 'Tous les statuts'}</option>
                  <option value="pending">{t.statusPending}</option>
                  <option value="under_review">{isAr ? 'قيد المراجعة' : 'En révision'}</option>
                  <option value="approved">{t.statusApproved}</option>
                  <option value="rejected">{t.statusRejected}</option>
                </select>
                <select
                  value={troopFilter}
                  onChange={(e) => setTroopFilter(e.target.value)}
                  className="scout-input w-[165px] shrink-0"
                >
                  <option value="all">{isAr ? 'كل الأفواج' : 'Tous les groupes'}</option>
                  {uniqueTroops.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="scout-input w-[155px] shrink-0"
                >
                  <option value="all">{isAr ? 'كل المراحل' : 'Toutes branches'}</option>
                  {SCOUT_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {isAr ? st.ar : st.fr}
                    </option>
                  ))}
                </select>
              </div>
              {selectedCodes.length > 0 && (
                <div className="no-print bg-[#FFFDFB] border border-[#F9C69D] rounded-[var(--radius-lg)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-extrabold text-[#C4550B] tabular-nums">
                    {isAr
                      ? `تم تحديد ${selectedCodes.length} منخرطاً لإجراء جماعي`
                      : `${selectedCodes.length} adhérent(s) sélectionné(s)`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {permissions.canApproveRegistrations && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleBatchAction('approve')}
                          className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[34px] px-3 text-[12px]"
                        >
                          <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{isAr ? 'قبول المحدد' : 'Approuver'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleBatchAction('reject')}
                          className="scout-btn bg-amber-600 hover:bg-amber-700 text-white min-h-[34px] px-3 text-[12px]"
                        >
                          <XCircleIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{isAr ? 'رفض المحدد' : 'Refuser'}</span>
                        </button>
                      </>
                    )}
                    {permissions.canDeleteRegistrations && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmBatchDelete(true)}
                        className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[34px] px-3 text-[12px]"
                      >
                        <TrashIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'حذف المحدد' : 'Supprimer'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setSelectedCodes([])}
                      className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[12px]"
                    >
                      {isAr ? 'إلغاء' : 'Annuler'}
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

          {/* 3a. Requests & Documents Tab */}
          {activeTab === 'requests' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminRequestsTab
                lang={lang}
                registrations={registrations}
                permissions={permissions}
                onPendingCountChange={setRequestsPendingCount}
                onNotify={notify}
              />
            </Suspense>
          )}

          {/* 3b. Member Accounts & Password Requests Approval Tab */}
          {activeTab === 'member-accounts' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminMemberAccountsTab
                lang={lang}
                registrations={registrations}
                canMutate={!permissions.isReadOnly && permissions.canManageMemberAccounts}
                onPendingCountChange={setMemberPendingCount}
                onNotify={notify}
              />
            </Suspense>
          )}

          {/* 3b. Planned Activities, Trainings, Tech Sheets & Authority Notices Tab */}
          {activeTab === 'activities' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminActivitiesTab lang={lang} seasonYear={stats.seasonYear} />
            </Suspense>
          )}

          {/* 3c. Public Our Activities & Photo Gallery Tab */}
          {activeTab === 'activities-gallery' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminGalleryTab
                lang={lang}
                activities={portalActivities}
                onActivitiesChanged={onPortalActivitiesUpdated}
                onNotify={notify}
              />
            </Suspense>
          )}

          {/* 3d. Public News & Announcements Tab */}
          {activeTab === 'news' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminNewsTab
                lang={lang}
                newsItems={portalNews}
                seasonYear={stats.seasonYear}
                onNewsChanged={(next) => onPortalNewsUpdated(next.filter((n) => n.isPublished))}
                onNotify={notify}
              />
            </Suspense>
          )}

          {/* 3e. Member Portal Content (Notices, Decisions, Scout Anthems) */}
          {activeTab === 'member-content' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminMemberContentTab lang={lang} onNotify={notify} />
            </Suspense>
          )}

          {/* 4. Camps, Trips & Activities Tab */}
          {activeTab === 'camps' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminCampsTab lang={lang} registrations={registrations} />
            </Suspense>
          )}

          {/* 5. Attendance Tab */}
          {activeTab === 'attendance' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminAttendanceTab lang={lang} registrations={registrations} />
            </Suspense>
          )}

          {/* 6. Financial & Literary Reports Tab */}
          {activeTab === 'reports' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminReportsTab lang={lang} stats={stats} registrations={registrations} />
            </Suspense>
          )}

          {/* 7. Executive Board Tab */}
          {activeTab === 'board' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminBoardTab lang={lang} />
            </Suspense>
          )}

          {/* 7b. Partner Companies & Sponsors Tab */}
          {activeTab === 'partners' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminPartnersTab lang={lang} seasonYear={stats.seasonYear} />
            </Suspense>
          )}

          {/* 8. Analytics Charts Tab */}
          {activeTab === 'analytics' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminChartsSection lang={lang} analytics={analytics} />
            </Suspense>
          )}

          {/* 9. Centralized Settings Tab (contact, stats/reset, media, security, opinions) */}
          {activeTab === 'settings' && (
            <Suspense fallback={<AdminTabFallback lang={lang} />}>
              <AdminSettingsTab
                lang={lang}
                stats={stats}
                settings={settings}
                siteImages={siteImages}
                opinionsSummary={opinionsSummary}
                dbAdminUser={dbAdminUser}
                adminRole={effectiveRole}
                onStatsUpdated={onStatsUpdated}
                onSettingsUpdated={onSettingsUpdated}
                onSiteImagesUpdated={onSiteImagesUpdated}
                onOpinionsUpdated={onOpinionsUpdated}
                onRequestResetData={() => setConfirmResetData(true)}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* Receipt Print Modal */}
      {previewReceipt &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'معاينة الاستمارة الإلكترونية للانخراط' : 'Aperçu du formulaire électronique d’adhésion'}
          >
          <div className="relative bg-[#F3F6FA] rounded-2xl max-w-3xl w-full min-w-0 shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden border border-[var(--scout-border)]">
            <div className="no-print shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-white border-b border-[var(--scout-border-subtle)]">
              <p className="font-[var(--font-display)] font-bold text-[14.5px] text-[#073B70] truncate min-w-0 flex-1">
                {isAr
                  ? 'معاينة الاستمارة الإلكترونية للانخراط'
                  : 'Aperçu du formulaire électronique d’adhésion'}
              </p>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق المعاينة' : 'Fermer l’aperçu'}
                onClick={() => setPreviewReceipt(null)}
                className="w-9 h-9 rounded-full bg-[#F3F6FA] border border-[var(--scout-border)] flex items-center justify-center text-[#073B70] hover:bg-red-50 hover:border-red-200 hover:text-red-600 transition-colors cursor-pointer shrink-0"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 flex-1 min-h-0 overflow-y-auto">
              <Suspense fallback={<AdminTabFallback lang={lang} />}>
                <ReceiptCard
                  lang={lang}
                  mode="preview"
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
        </div>,
          document.body
        )}

      {/* Individual Member Deletion Confirmation Dialog */}
      {confirmDeleteMember &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'تأكيد حذف المنخرط' : 'Confirmer la suppression'}
          >
          <div className="bg-white rounded-[var(--radius-lg)] max-w-md w-full p-6 space-y-4 border border-red-200 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <TrashIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-start">
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {isAr ? 'تأكيد حذف المنخرط' : 'Confirmer la suppression'}
                </h3>
                <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                  {isAr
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
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="confirm-delete-member-btn"
                onClick={handleConfirmDeleteMember}
                className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[40px] px-5 text-[13px]"
              >
                <TrashIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'تأكيد الحذف' : 'Supprimer'}</span>
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Batch Members Deletion Confirmation Dialog */}
      {confirmBatchDelete &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'تأكيد الحذف الجماعي' : 'Confirmer la suppression groupée'}
          >
          <div className="bg-white rounded-[var(--radius-lg)] max-w-md w-full p-6 space-y-4 border border-red-200 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <TrashIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-start">
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {isAr ? 'تأكيد حذف المنخرطين المحددين' : 'Supprimer la sélection'}
                </h3>
                <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                  {isAr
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
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="confirm-batch-delete-btn"
                onClick={() => handleBatchAction('delete')}
                className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[40px] px-5 text-[13px]"
              >
                <TrashIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'تأكيد الحذف الجماعي' : 'Confirmer'}</span>
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Admin Stats Reset & Clear Members Confirmation Dialog */}
      {confirmResetData &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'تأكيد تصفير معطيات الإدارة' : 'Confirmer la réinitialisation'}
          >
          <div className="bg-white rounded-[var(--radius-lg)] max-w-md w-full p-6 space-y-4 border border-red-200 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <RotateCcwIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-start">
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {isAr
                    ? 'تصفير معطيات الإدارة ومسح جميع المنخرطين'
                    : 'Réinitialiser les statistiques et vider les adhérents'}
                </h3>
                <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                  {isAr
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
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                disabled={busy}
                data-testid="confirm-reset-data-btn"
                onClick={handleConfirmResetData}
                className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[40px] px-5 text-[13px]"
              >
                <RotateCcwIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'تأكيد التصفير' : 'Confirmer'}</span>
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Admin Note & Quick Reply Modal */}
      {replyModalReg &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'ملاحظة ورد الإدارة' : 'Note et réponse administrative'}
          >
            <div className="bg-white border border-[var(--scout-border)] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--scout-border-subtle)] pb-3">
                <div className="min-w-0">
                  <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70] truncate">
                    {replyModalReg.fullName}
                  </h3>
                  <p className="text-[12px] font-mono text-[#52657A]" dir="ltr">
                    {replyModalReg.trackingCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyModalReg(null)}
                  className="w-8 h-8 rounded-md text-[#52657A] hover:bg-[#F3F6FA] flex items-center justify-center cursor-pointer"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="scout-label">
                    {isAr ? 'إدراج نموذج رد جاهز' : 'Modèle de réponse rapide'}
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      const tpl = OSN_REPLY_TEMPLATES.find((item) => item.id === e.target.value);
                      if (tpl) {
                        const rendered = renderReplyTemplate(tpl, replyModalReg, lang);
                        setNotesByCode((prev) => ({
                          ...prev,
                          [replyModalReg.trackingCode]: rendered,
                        }));
                      }
                    }}
                    className="scout-input text-[12.5px] font-bold text-[#073B70]"
                  >
                    <option value="">
                      {isAr ? 'اختر رداً جاهزاً لتعبئة الملاحظة...' : 'Choisir un modèle...'}
                    </option>
                    {OSN_REPLY_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {isAr ? tpl.titleAr : tpl.titleFr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="scout-label">{t.adminNoteLabel}</label>
                  <textarea
                    rows={3}
                    value={notesByCode[replyModalReg.trackingCode] ?? replyModalReg.adminNote ?? ''}
                    onChange={(e) =>
                      setNotesByCode((prev) => ({
                        ...prev,
                        [replyModalReg.trackingCode]: e.target.value,
                      }))
                    }
                    className="scout-input"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
                <button
                  type="button"
                  onClick={() => setReplyModalReg(null)}
                  className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
                >
                  {isAr ? 'إغلاق' : 'Fermer'}
                </button>
                {permissions.canApproveRegistrations && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const target = replyModalReg;
                        await handleUpdateStatus(target, target.status);
                        setReplyModalReg(null);
                      }}
                      className="scout-btn scout-btn-navy min-h-[38px] px-4 text-[12.5px]"
                    >
                      {isAr ? 'حفظ الملاحظة' : 'Enregistrer la note'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const target = replyModalReg;
                        await handleUpdateStatus(target, 'approved');
                        setReplyModalReg(null);
                      }}
                      className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[38px] px-4 text-[12.5px]"
                    >
                      <CheckCircleIcon className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'حفظ وقبول' : 'Approuver'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const target = replyModalReg;
                        setReplyModalReg(null);
                        setDetailModalReg(target);
                      }}
                      className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[38px] px-4 text-[12.5px]"
                    >
                      <XCircleIcon className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'رفض مع السبب' : 'Refuser (motif requis)'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Full Application Detail & Review Modal */}
      {detailModalReg && (
        <Suspense fallback={null}>
          <AdminApplicationDetailModal
            lang={lang}
            registration={detailModalReg}
            permissions={permissions}
            busy={busy}
            onClose={() => setDetailModalReg(null)}
            onDetailsSaved={(updated) => {
              setRegistrations((prev) =>
                prev.map((r) => (r.trackingCode === updated.trackingCode ? updated : r))
              );
              setDetailModalReg(updated);
              notify(isAr ? 'تم حفظ تعديلات الملف بنجاح.' : 'Dossier mis à jour.', 'success');
            }}
            onStatusUpdated={async (updated, activationInfo) => {
              const prevStatus = detailModalReg.status;
              setRegistrations((prev) =>
                prev.map((r) => (r.trackingCode === updated.trackingCode ? updated : r))
              );
              setDetailModalReg(updated);
              if (autoSyncCounters && prevStatus !== updated.status) {
                const nextStats = applyStatusToStats(stats, prevStatus, updated.status);
                if (nextStats.membersCount !== stats.membersCount) {
                  await saveDelegationStats(nextStats).catch(() => {});
                  onStatsUpdated(nextStats);
                }
              }
              if (activationInfo) {
                setActivationLinkModal(activationInfo);
              }
              notify(
                isAr ? 'تم تحديث حالة الطلب بنجاح.' : 'Statut mis à jour.',
                updated.status === 'rejected' ? 'warning' : 'success'
              );
            }}
          />
        </Suspense>
      )}

      {/* 6-Digit Activation Code & Direct Activation Modal */}
      {activationLinkModal && (
        <AdminActivationModal
          lang={lang}
          info={activationLinkModal}
          onClose={() => setActivationLinkModal(null)}
          onPasswordSetDirectly={() => {
            notify(
              isAr ? 'تم تفعيل حساب المنخرط وتعيين كلمة المرور بنجاح.' : 'Compte activé avec succès.',
              'success'
            );
          }}
        />
      )}

      {/* Floating OSN Toast Notifications */}
      <ScoutToast
        toast={toast}
        onDismiss={() => setToast(null)}
        dismissLabel={isAr ? 'إغلاق الإشعار' : 'Fermer la notification'}
      />
    </div>
  );
}
