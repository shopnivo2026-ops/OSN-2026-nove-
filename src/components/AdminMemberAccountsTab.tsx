import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Language, MemberAccountSummary, RegistrationRecord } from '../types/scout';
import {
  createAdminMemberAccount,
  deleteAdminMemberAccount,
  fetchAdminMemberAccounts,
  isUnauthorizedError,
  issueMemberActivationLink,
  updateAdminMemberAccountDetailed,
} from '../services/scoutService';
import { stageDisplayName } from '../utils/adminAnalytics';
import { buildCsvDocument, buildExcelTableDocument, triggerFileDownload } from '../utils/adminExports';
import { AdminActivationModal, type ActivationCodeInfo } from './AdminActivationModal';
import { AdminStageBadge } from './AdminStageBadge';
import { ScoutAlert } from './ScoutAlert';
import {
  CheckCircleIcon,
  CloseIcon,
  DownloadIcon,
  LockIcon,
  PlusIcon,
  PrinterIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  TrashIcon,
  UserPlusIcon,
  XCircleIcon,
} from './ScoutIcons';
import type { ScoutToastVariant } from './ScoutToast';

interface AdminMemberAccountsTabProps {
  lang: Language;
  registrations: RegistrationRecord[];
  canMutate?: boolean;
  onPendingCountChange?: (count: number) => void;
  onNotify?: (text: string, variant?: ScoutToastVariant, title?: string) => void;
}

type AccountFilter = 'all' | 'pending' | 'reset' | 'active' | 'rejected';

export function AdminMemberAccountsTab({
  lang,
  registrations,
  canMutate = true,
  onPendingCountChange,
  onNotify,
}: AdminMemberAccountsTabProps) {
  const isAr = lang === 'ar';
  const [accounts, setAccounts] = useState<MemberAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AccountFilter>('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTrackingCode, setSelectedTrackingCode] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [activationModal, setActivationModal] = useState<ActivationCodeInfo | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminMemberAccounts();
      setAccounts(list);
      const pending = list.filter((a) => a.status === 'pending' || a.passwordResetRequested).length;
      onPendingCountChange?.(pending);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      setError(
        isAr
          ? 'تعذر تحميل حسابات المنخرطين من قاعدة البيانات.'
          : 'Impossible de charger les comptes adhérents.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAr, onPendingCountChange]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const counts = useMemo(() => {
    const pending = accounts.filter((a) => a.status === 'pending').length;
    const reset = accounts.filter((a) => a.passwordResetRequested).length;
    const active = accounts.filter((a) => a.status === 'active' && a.isActive).length;
    const rejected = accounts.filter((a) => a.status === 'rejected').length;
    return { total: accounts.length, pending, reset, active, rejected };
  }, [accounts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      if (filter === 'pending' && a.status !== 'pending') return false;
      if (filter === 'reset' && !a.passwordResetRequested) return false;
      if (filter === 'active' && !(a.status === 'active' && a.isActive)) return false;
      if (filter === 'rejected' && a.status !== 'rejected') return false;
      if (!q) return true;
      return (
        a.username.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        a.trackingCode.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.troop.toLowerCase().includes(q)
      );
    });
  }, [accounts, search, filter]);

  const handleAction = async (
    username: string,
    action: 'approve' | 'reject' | 'suspend' | 'approve_reset' | 'reject_reset'
  ) => {
    setBusyUser(username);
    setError(null);
    try {
      const { account: updated, activationCode, activationExpiresAtMs } =
        await updateAdminMemberAccountDetailed(username, action);
      setAccounts((prev) => {
        const next = prev.map((a) => (a.username === username ? updated : a));
        onPendingCountChange?.(
          next.filter((a) => a.status === 'pending' || a.passwordResetRequested).length
        );
        return next;
      });
      if (action === 'approve' && activationCode) {
        const matchedReg = registrations.find((r) => r.trackingCode === updated.trackingCode);
        setActivationModal({
          username: updated.username,
          trackingCode: updated.trackingCode,
          fullName: updated.fullName,
          phone: matchedReg?.phone || updated.phone,
          whatsapp: matchedReg?.whatsapp,
          troop: matchedReg?.troop || updated.troop,
          activationCode,
          expiresAtMs: activationExpiresAtMs,
        });
      }
      const msg =
        action === 'approve'
          ? isAr
            ? 'تمت الموافقة على الحساب وتفعيله بنجاح.'
            : 'Compte approuvé et activé.'
          : action === 'approve_reset'
          ? isAr
            ? 'تم تفعيل كلمة المرور الجديدة بنجاح.'
            : 'Nouveau mot de passe activé.'
          : action === 'reject_reset'
          ? isAr
            ? 'تم رفض طلب تغيير كلمة المرور.'
            : 'Demande de réinitialisation refusée.'
          : action === 'suspend'
          ? isAr
            ? 'تم تعليق الحساب مؤقتاً.'
            : 'Compte suspendu.'
          : isAr
          ? 'تم رفض طلب الحساب.'
          : 'Compte refusé.';
      onNotify?.(msg, action === 'reject' || action === 'reject_reset' ? 'warning' : 'success');
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      setError(isAr ? 'تعذر تحديث حالة الحساب.' : 'Impossible de mettre à jour le compte.');
    } finally {
      setBusyUser(null);
    }
  };

  const handleDelete = async (username: string) => {
    setBusyUser(username);
    setError(null);
    try {
      await deleteAdminMemberAccount(username);
      setAccounts((prev) => {
        const next = prev.filter((a) => a.username !== username);
        onPendingCountChange?.(
          next.filter((a) => a.status === 'pending' || a.passwordResetRequested).length
        );
        return next;
      });
      onNotify?.(isAr ? 'تم حذف حساب المنخرط.' : 'Compte supprimé.', 'success');
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      setError(isAr ? 'تعذر حذف الحساب.' : 'Impossible de supprimer le compte.');
    } finally {
      setBusyUser(null);
    }
  };

  const handleIssueActivationLink = async (acc: MemberAccountSummary) => {
    setBusyUser(acc.username);
    setError(null);
    try {
      const res = await issueMemberActivationLink(acc.username);
      const matchedReg = registrations.find((r) => r.trackingCode === res.trackingCode);
      setActivationModal({
        username: res.username,
        trackingCode: res.trackingCode,
        fullName: acc.fullName,
        phone: matchedReg?.phone || acc.phone,
        whatsapp: matchedReg?.whatsapp,
        troop: matchedReg?.troop || acc.troop,
        activationCode: res.activationCode,
        expiresAtMs: res.expiresAtMs,
      });
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر إصدار رمز التفعيل.'
          : 'Impossible de générer le code.'
      );
    } finally {
      setBusyUser(null);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!selectedTrackingCode) {
      setCreateError(isAr ? 'يرجى اختيار منخرط مسجل أولاً.' : 'Sélectionnez un adhérent.');
      return;
    }
    if (newPassword.length < 6 || newPassword !== confirmPassword) {
      setCreateError(
        isAr
          ? 'كلمة المرور يجب أن تتكون من 6 أحرف على الأقل وتطابق التأكيد.'
          : 'Mot de passe invalide (min 6 caractères).'
      );
      return;
    }
    setCreateBusy(true);
    try {
      const created = await createAdminMemberAccount({
        trackingCode: selectedTrackingCode,
        username: newUsername.trim(),
        password: newPassword,
        confirmPassword,
      });
      setAccounts((prev) => [created, ...prev.filter((a) => a.username !== created.username)]);
      setCreateOpen(false);
      setSelectedTrackingCode('');
      setNewUsername('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify?.(
        isAr ? 'تم إنشاء حساب المنخرط وتفعيله فوراً.' : 'Compte adhérent créé et activé.',
        'success'
      );
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر إنشاء الحساب.'
          : 'Impossible de créer le compte.'
      );
    } finally {
      setCreateBusy(false);
    }
  };

  const exportMeta = () => {
    const headers = isAr
      ? ['#', 'اسم المستخدم', 'الاسم الكامل', 'رمز التتبع', 'المرحلة', 'الفوج', 'الهاتف', 'الحالة', 'طلب كلمة المرور']
      : ['#', 'Utilisateur', 'Nom complet', 'Code', 'Branche', 'Groupe', 'Téléphone', 'Statut', 'Réinit. MDP'];
    const rows = filtered.map((a, i) => [
      i + 1,
      a.username,
      a.fullName,
      a.trackingCode,
      stageDisplayName(a.stage, lang),
      a.troop,
      a.phone,
      a.status === 'active'
        ? isAr
          ? 'مفعّل'
          : 'Actif'
        : a.status === 'rejected'
        ? isAr
          ? 'مرفوض'
          : 'Refusé'
        : isAr
        ? 'قيد الانتظار'
        : 'En attente',
      a.passwordResetRequested ? (isAr ? 'نعم' : 'Oui') : '—',
    ]);
    return { headers, rows };
  };

  const handleExportCsv = () => {
    const { headers, rows } = exportMeta();
    triggerFileDownload(buildCsvDocument(headers, rows), 'text/csv;charset=utf-8;', 'osn-member-accounts.csv');
  };

  const handleExportExcel = () => {
    const { headers, rows } = exportMeta();
    const html = buildExcelTableDocument({
      lang,
      sheetName: isAr ? 'حسابات المنخرطين' : 'Comptes',
      title: isAr ? 'لائحة حسابات بوابة المنخرطين — مندوبية جمعة سحيم' : 'Liste des comptes adhérents',
      subtitle: isAr ? `إجمالي الحسابات: ${filtered.length}` : `Total : ${filtered.length}`,
      headers,
      rows,
    });
    triggerFileDownload(`\uFEFF${html}`, 'application/vnd.ms-excel;charset=utf-8;', 'osn-member-accounts.xls');
  };

  return (
    <div className="space-y-4">
      {/* KPI Metrics Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] grid grid-cols-4 divide-x divide-x-reverse divide-[var(--scout-border-subtle)] overflow-hidden">
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'مجموع الحسابات' : 'Total comptes'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] tabular-nums">
            {counts.total}
          </span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'بانتظار الموافقة' : 'En attente'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-[#C4550B] tabular-nums">
            {counts.pending}
          </span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'طلبات كلمة المرور' : 'Réinit. MDP'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-amber-700 tabular-nums">
            {counts.reset}
          </span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'حسابات مفعّلة' : 'Actifs'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-emerald-700 tabular-nums">
            {counts.active}
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'ابحث باسم المستخدم، الاسم، الرمز أو الهاتف...' : 'Rechercher un compte...'}
              className="scout-input ps-9"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as AccountFilter)}
            className="scout-input w-[180px] shrink-0"
          >
            <option value="all">{isAr ? 'كل الحسابات' : 'Tous'}</option>
            <option value="pending">{isAr ? 'في انتظار الموافقة' : 'En attente'}</option>
            <option value="reset">{isAr ? 'طلبات كلمة المرور' : 'Réinit. MDP'}</option>
            <option value="active">{isAr ? 'مفعّلة' : 'Actifs'}</option>
            <option value="rejected">{isAr ? 'مرفوضة' : 'Refusés'}</option>
          </select>
          <button
            type="button"
            onClick={loadAccounts}
            disabled={loading}
            className="scout-btn scout-btn-outline min-h-[40px] px-3 text-[12.5px]"
          >
            <RotateCcwIcon className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="scout-btn scout-btn-primary min-h-[40px] px-4 text-[12.5px]"
          >
            <UserPlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إنشاء حساب لمنخرط' : 'Créer un compte'}</span>
          </button>
        </div>

        <div className="pt-2.5 border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] font-bold text-[#52657A] tabular-nums">
            {isAr ? `عرض ${filtered.length} من أصل ${accounts.length} حساب` : `${filtered.length} / ${accounts.length}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={filtered.length === 0}
              className="scout-btn scout-btn-outline min-h-[34px] px-3 text-[12px]"
            >
              <PrinterIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="scout-btn scout-btn-outline min-h-[34px] px-3 text-[12px]"
            >
              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filtered.length === 0}
              className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[34px] px-3 text-[12px]"
            >
              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Excel</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <ScoutAlert variant="error" onDismiss={() => setError(null)} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
          {error}
        </ScoutAlert>
      )}

      {/* Printable Official Table */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
        {loading && accounts.length === 0 ? (
          <div className="p-10 flex items-center justify-center gap-2 text-[13.5px] font-bold text-[#073B70]">
            <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
            <span>{isAr ? 'جاري تحميل حسابات المنخرطين...' : 'Chargement...'}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-[13.5px] text-[var(--scout-text-muted)]">
            <p className="font-bold text-[#073B70]">
              {accounts.length === 0
                ? isAr
                  ? 'لا توجد طلبات حسابات منخرطين بعد.'
                  : 'Aucune demande de compte adhérent.'
                : isAr
                ? 'لا توجد حسابات مطابقة للبحث.'
                : 'Aucun résultat.'}
            </p>
            <p className="text-[12.5px]">
              {isAr
                ? 'عندما يرسل المنخرط طلب إنشاء حساب أو تعيين كلمة مرور من شاشة الدخول، سيظهر هنا للموافقة عليه وتفعيله.'
                : 'Les demandes soumises depuis la page de connexion apparaîtront ici pour approbation.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[#073B70] text-white">
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-center w-10">#</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-start">{isAr ? 'اسم المستخدم' : 'Utilisateur'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-start">{isAr ? 'الاسم الكامل' : 'Nom complet'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-start">{isAr ? 'رمز التتبع' : 'Code'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-start">{isAr ? 'المرحلة والفوج' : 'Branche / Groupe'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-start">{isAr ? 'الهاتف' : 'Téléphone'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-center no-print">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((acc, idx) => {
                  const rowBusy = busyUser === acc.username;
                  return (
                    <tr key={acc.username} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-bold tabular-nums text-[#52657A]">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 font-mono font-bold text-[#073B70]" dir="ltr">
                        {acc.username}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 font-bold text-[#1E293B]">
                        {acc.fullName}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 font-mono text-[11.5px] text-[#52657A]" dir="ltr">
                        {acc.trackingCode}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2">
                        <div className="space-y-0.5">
                          <AdminStageBadge stage={acc.stage} lang={lang} />
                          <span className="block text-[11.5px] text-[#52657A]">{acc.troop}</span>
                        </div>
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 font-mono text-[11.5px] whitespace-nowrap" dir="ltr">
                        {acc.phone}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap ${
                              acc.status === 'active' && acc.isActive
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : acc.status === 'rejected'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {acc.status === 'active' && acc.isActive
                              ? isAr
                                ? 'مفعّل'
                                : 'Actif'
                              : acc.status === 'rejected'
                              ? isAr
                                ? 'مرفوض'
                                : 'Refusé'
                              : isAr
                              ? 'بانتظار الموافقة'
                              : 'En attente'}
                          </span>
                          {acc.mustSetPassword && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 text-[10.5px] font-bold whitespace-nowrap">
                              <ShieldCheckIcon className="w-3 h-3" />
                              {isAr ? 'بانتظار تعيين كلمة المرور' : 'MDP à définir'}
                            </span>
                          )}
                          {acc.passwordResetRequested && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-orange-50 border border-orange-200 text-[#C4550B] text-[10.5px] font-bold whitespace-nowrap">
                              <LockIcon className="w-3 h-3" />
                              {isAr ? 'طلب كلمة مرور جديدة' : 'Nouveau MDP'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 no-print">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {canMutate && (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleIssueActivationLink(acc)}
                              title={
                                isAr
                                  ? 'إصدار رمز تفعيل (6 أرقام) أو تعيين كلمة المرور مباشرة'
                                  : 'Émettre un code d’activation ou définir le MDP'
                              }
                              className="scout-btn bg-[#073B70] hover:bg-[#052c54] text-white min-h-[30px] px-2.5 text-[11px]"
                            >
                              <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'رمز تفعيل' : 'Code'}</span>
                            </button>
                          )}
                          {acc.passwordResetRequested && (
                            <>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => handleAction(acc.username, 'approve_reset')}
                                className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[30px] px-2 text-[11px]"
                              >
                                <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>{isAr ? 'تفعيل كلمة المرور' : 'Valider MDP'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => handleAction(acc.username, 'reject_reset')}
                                className="scout-btn scout-btn-outline min-h-[30px] px-2 text-[11px]"
                              >
                                {isAr ? 'رفض الطلب' : 'Refuser MDP'}
                              </button>
                            </>
                          )}
                          {(acc.status !== 'active' || !acc.isActive) && (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleAction(acc.username, 'approve')}
                              className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[30px] px-2.5 text-[11px]"
                            >
                              <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'موافقة وتفعيل' : 'Approuver'}</span>
                            </button>
                          )}
                          {acc.status === 'active' && acc.isActive && !acc.passwordResetRequested && (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleAction(acc.username, 'suspend')}
                              className="scout-btn scout-btn-outline min-h-[30px] px-2 text-[11px]"
                            >
                              {isAr ? 'تعليق' : 'Suspendre'}
                            </button>
                          )}
                          {acc.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleAction(acc.username, 'reject')}
                              title={isAr ? 'رفض' : 'Refuser'}
                              aria-label={isAr ? 'رفض' : 'Refuser'}
                              className="w-8 h-[30px] rounded-md bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 inline-flex items-center justify-center cursor-pointer"
                            >
                              <XCircleIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => handleDelete(acc.username)}
                            title={isAr ? 'حذف' : 'Supprimer'}
                            aria-label={isAr ? 'حذف' : 'Supprimer'}
                            className="w-8 h-[30px] rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 inline-flex items-center justify-center cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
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

      {/* Create Member Account Modal */}
      {createOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-white border border-[var(--scout-border)] rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--scout-border-subtle)] bg-[#FAFBFD] flex items-center justify-between gap-2">
                <h3 className="font-[var(--font-display)] font-extrabold text-[16.5px] text-[#073B70]">
                  {isAr ? 'إنشاء حساب بوابة لمنخرط' : 'Créer un compte adhérent'}
                </h3>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Fermer'}
                  className="w-8 h-8 rounded-full border border-[var(--scout-border)] flex items-center justify-center text-[#52657A] hover:text-red-700 cursor-pointer"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreate} className="p-5 space-y-3.5">
                <div>
                  <label className="scout-label">{isAr ? 'اختر المنخرط المسجل *' : 'Adhérent inscrit *'}</label>
                  <select
                    required
                    value={selectedTrackingCode}
                    onChange={(e) => setSelectedTrackingCode(e.target.value)}
                    className="scout-input"
                  >
                    <option value="">{isAr ? '-- اختر منخرطاً --' : '-- Sélectionner --'}</option>
                    {registrations.map((r) => (
                      <option key={r.trackingCode} value={r.trackingCode}>
                        {r.fullName} ({r.trackingCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'اسم المستخدم *' : 'Nom d’utilisateur *'}</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="member01"
                    className="scout-input text-left"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'كلمة المرور *' : 'Mot de passe *'}</label>
                  <input
                    type="password"
                    required
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="scout-input text-left"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'تأكيد كلمة المرور *' : 'Confirmer *'}</label>
                  <input
                    type="password"
                    required
                    dir="ltr"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="scout-input text-left"
                  />
                </div>
                {createError && <ScoutAlert variant="error">{createError}</ScoutAlert>}
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
                  <button type="button" onClick={() => setCreateOpen(false)} className="scout-btn scout-btn-outline">
                    {isAr ? 'إلغاء' : 'Annuler'}
                  </button>
                  <button type="submit" disabled={createBusy} className="scout-btn scout-btn-navy px-4">
                    {createBusy ? <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" /> : <PlusIcon className="w-4 h-4 shrink-0" />}
                    <span>{isAr ? 'إنشاء وتفعيل' : 'Créer et activer'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
      {/* 6-Digit Activation Code & Direct Activation Modal */}
      {activationModal && (
        <AdminActivationModal
          lang={lang}
          info={activationModal}
          onClose={() => setActivationModal(null)}
          onPasswordSetDirectly={(updated) => {
            setAccounts((prev) => prev.map((a) => (a.username === updated.username ? updated : a)));
            onNotify?.(
              isAr ? 'تم تفعيل حساب المنخرط وتعيين كلمة المرور بنجاح.' : 'Compte activé avec succès.',
              'success'
            );
          }}
        />
      )}
    </div>
  );
}
