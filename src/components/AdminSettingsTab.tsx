import { useEffect, useState } from 'react';
import {
  adminChangePassword,
  createAdminAccount,
  deleteAdminAccount,
  deleteAdminOpinion,
  fetchAdminAccounts,
  fetchPublicOpinions,
  saveDelegationSettings,
  saveDelegationStats,
  updateAdminAccount,
  type AdminAccountSummary,
} from '../services/scoutService';
import {
  SCOUT_BRANCHES,
  SCOUT_TROOPS,
  type DelegationSettings,
  type DelegationStats,
  type Language,
  type OpinionsSummary,
  type SiteImages,
  type StaffRoleType,
} from '../types/scout';
import {
  ROLE_LABELS,
  STAFF_ROLES,
  getRoleLabel,
  getRolePermissions,
  type StaffRole,
} from '../utils/rbac';
import { AdminMediaTab } from './AdminMediaTab';
import { ScoutAlert } from './ScoutAlert';
import {
  BarChartIcon,
  CloseIcon,
  ImageFrameIcon,
  LockIcon,
  PencilIcon,
  PhoneIcon,
  RotateCcwIcon,
  SaveIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  StarIcon,
  TrashIcon,
  UserPlusIcon,
} from './ScoutIcons';

interface AdminSettingsTabProps {
  lang: Language;
  stats: DelegationStats;
  settings: DelegationSettings;
  siteImages: SiteImages;
  opinionsSummary: OpinionsSummary;
  dbAdminUser: string | null;
  adminRole?: StaffRole;
  onStatsUpdated: (next: DelegationStats) => void;
  onSettingsUpdated: (next: DelegationSettings) => void;
  onSiteImagesUpdated: (next: SiteImages) => void;
  onOpinionsUpdated: (next: OpinionsSummary) => void;
  onRequestResetData: () => void;
}

type SettingsSectionId = 'contact' | 'stats' | 'media' | 'security' | 'opinions';

export function AdminSettingsTab({
  lang,
  stats,
  settings,
  siteImages,
  opinionsSummary,
  dbAdminUser,
  adminRole = 'general_director',
  onStatsUpdated,
  onSettingsUpdated,
  onSiteImagesUpdated,
  onOpinionsUpdated,
  onRequestResetData,
}: AdminSettingsTabProps) {
  const isAr = lang === 'ar';
  const permissions = getRolePermissions(adminRole);
  const [section, setSection] = useState<SettingsSectionId>(
    permissions.canManageSiteSettings ? 'contact' : 'security'
  );
  const [draftStats, setDraftStats] = useState<DelegationStats>(stats);
  const [draftSettings, setDraftSettings] = useState<DelegationSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdFeedback, setPwdFeedback] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [accounts, setAccounts] = useState<AdminAccountSummary[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [newAdminUser, setNewAdminUser] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [newAdminConfirm, setNewAdminConfirm] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<StaffRoleType>('leader');
  const [newAdminFullName, setNewAdminFullName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminScopeBranch, setNewAdminScopeBranch] = useState(SCOUT_BRANCHES[0].ar);
  const [newAdminScopeTroop, setNewAdminScopeTroop] = useState(SCOUT_TROOPS[0].ar);
  const [editingStaffUser, setEditingStaffUser] = useState<string | null>(null);
  const [editStaffDraft, setEditStaffDraft] = useState<{
    role: StaffRoleType;
    fullName: string;
    email: string;
    scopeBranch: string;
    scopeTroop: string;
  }>({
    role: 'leader',
    fullName: '',
    email: '',
    scopeBranch: '',
    scopeTroop: '',
  });
  const [accountFeedback, setAccountFeedback] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setDraftStats(stats);
  }, [stats]);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (section !== 'security' || !permissions.canManageStaffRoles) return;
    let active = true;
    setLoadingAccounts(true);
    fetchAdminAccounts()
      .then((list) => {
        if (active) setAccounts(list);
      })
      .catch(() => {
        if (active) setAccounts([]);
      })
      .finally(() => {
        if (active) setLoadingAccounts(false);
      });
    return () => {
      active = false;
    };
  }, [section]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await saveDelegationSettings(draftSettings);
      onSettingsUpdated(draftSettings);
      setFeedback({
        variant: 'success',
        text: isAr
          ? 'تم حفظ معلومات التواصل والعنوان وروابط الشبكات بنجاح.'
          : 'Coordonnées, adresse et liens sociaux enregistrés.',
      });
    } catch {
      setFeedback({
        variant: 'error',
        text: isAr ? 'تعذر حفظ إعدادات التواصل.' : 'Erreur lors de la sauvegarde des coordonnées.',
      });
    } finally {
      setBusy(false);
    }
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
      (n) =>
        typeof n !== 'number' ||
        !Number.isFinite(n) ||
        !Number.isInteger(n) ||
        n < 0 ||
        n > 1000000
    );
    const trimmedYear = String(draftStats.seasonYear ?? '').trim();

    if (hasInvalidCount || !/^[0-9]{4}(-[0-9]{4})?$/.test(trimmedYear)) {
      setFeedback({
        variant: 'error',
        text: isAr
          ? 'يرجى إدخال أعداد صحيحة موجبة وصيغة سنة صالحة (مثال: 2026 أو 2026-2027).'
          : 'Veuillez saisir des entiers positifs et une saison valide (ex: 2026 ou 2026-2027).',
      });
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
      setFeedback({
        variant: 'success',
        text: isAr ? 'تم حفظ عدادات الإحصائيات بنجاح.' : 'Statistiques enregistrées avec succès.',
      });
    } catch {
      setFeedback({
        variant: 'error',
        text: isAr ? 'تعذر حفظ عدادات الإحصائيات.' : 'Erreur lors de la sauvegarde des statistiques.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);
    if (!currentPwd || newPwd.length < 6) {
      setPwdFeedback({
        variant: 'error',
        text: isAr
          ? 'كلمة المرور الجديدة يجب أن تتكون من 6 أحرف أو أرقام على الأقل.'
          : 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
      });
      return;
    }
    if (confirmPwd && newPwd !== confirmPwd) {
      setPwdFeedback({
        variant: 'error',
        text: isAr
          ? 'تأكيد كلمة المرور غير مطابق للكلمة الجديدة.'
          : 'La confirmation ne correspond pas au nouveau mot de passe.',
      });
      return;
    }
    setBusy(true);
    try {
      await adminChangePassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdFeedback({
        variant: 'success',
        text: isAr
          ? 'تم تحديث كلمة المرور المشفرة في قاعدة البيانات بنجاح.'
          : 'Mot de passe mis à jour avec succès.',
      });
    } catch (err) {
      setPwdFeedback({
        variant: 'error',
        text:
          err instanceof Error && err.message.includes('incorrect')
            ? isAr
              ? 'كلمة المرور الحالية غير صحيحة.'
              : 'Mot de passe actuel incorrect.'
            : isAr
            ? 'تعذر تحديث كلمة المرور.'
            : 'Impossible de mettre à jour le mot de passe.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountFeedback(null);
    const uname = newAdminUser.trim().toLowerCase();
    if (!uname || uname.length < 2 || /\s/.test(uname)) {
      setAccountFeedback({
        variant: 'error',
        text: isAr
          ? 'يرجى إدخال اسم مستخدم صالح بدون فراغات (حرفان على الأقل).'
          : "Veuillez saisir un nom d'utilisateur valide sans espaces.",
      });
      return;
    }
    if (newAdminPass.length < 6) {
      setAccountFeedback({
        variant: 'error',
        text: isAr
          ? 'كلمة المرور يجب أن تتكون من 6 أحرف أو أرقام على الأقل.'
          : 'Le mot de passe doit contenir au moins 6 caractères.',
      });
      return;
    }
    if (newAdminPass !== newAdminConfirm) {
      setAccountFeedback({
        variant: 'error',
        text: isAr
          ? 'كلمتا المرور غير متطابقتين.'
          : 'Les deux mots de passe ne correspondent pas.',
      });
      return;
    }
    setBusy(true);
    try {
      const created = await createAdminAccount(uname, newAdminPass, newAdminConfirm, {
        role: newAdminRole,
        fullName: newAdminFullName.trim(),
        email: newAdminEmail.trim(),
        scopeBranch: newAdminRole === 'branch_manager' ? newAdminScopeBranch : '',
        scopeTroop: newAdminRole === 'leader' ? newAdminScopeTroop : '',
      });
      setAccounts((prev) => [...prev, created].sort((a, b) => a.username.localeCompare(b.username)));
      setNewAdminUser('');
      setNewAdminPass('');
      setNewAdminConfirm('');
      setNewAdminFullName('');
      setNewAdminEmail('');
      setNewAdminRole('leader');
      setAccountFeedback({
        variant: 'success',
        text: isAr
          ? `تم إنشاء حساب "${created.username}" بصلاحية (${getRoleLabel(created.role, lang)}) بنجاح.`
          : `Compte "${created.username}" (${getRoleLabel(created.role, lang)}) créé avec succès.`,
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      setAccountFeedback({
        variant: 'error',
        text:
          code === 'ACCOUNT_EXISTS'
            ? isAr
              ? 'اسم المستخدم هذا مستعمل مسبقاً.'
              : 'Ce nom d’utilisateur existe déjà.'
            : isAr
            ? 'تعذر إنشاء حساب الإدارة الجديد.'
            : 'Impossible de créer ce compte.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (username: string) => {
    setAccountFeedback(null);
    setBusy(true);
    try {
      await deleteAdminAccount(username);
      setAccounts((prev) => prev.filter((a) => a.username !== username));
      setAccountFeedback({
        variant: 'success',
        text: isAr
          ? `تم حذف حساب "${username}" بنجاح.`
          : `Compte "${username}" supprimé.`,
      });
    } catch {
      setAccountFeedback({
        variant: 'error',
        text: isAr
          ? 'لا يمكن حذف آخر حساب إدارة متبقٍ.'
          : 'Impossible de supprimer le dernier compte administrateur.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStaffEdit = async (username: string) => {
    setBusy(true);
    setAccountFeedback(null);
    try {
      const updated = await updateAdminAccount(username, {
        role: editStaffDraft.role,
        fullName: editStaffDraft.fullName.trim(),
        email: editStaffDraft.email.trim(),
        scopeBranch: editStaffDraft.role === 'branch_manager' ? editStaffDraft.scopeBranch : '',
        scopeTroop: editStaffDraft.role === 'leader' ? editStaffDraft.scopeTroop : '',
      });
      setAccounts((prev) => prev.map((a) => (a.username === username ? updated : a)));
      setEditingStaffUser(null);
      setAccountFeedback({
        variant: 'success',
        text: isAr
          ? `تم تحديث صلاحيات حساب "${username}" بنجاح.`
          : `Rôle et périmètre de "${username}" mis à jour.`,
      });
    } catch {
      setAccountFeedback({
        variant: 'error',
        text: isAr ? 'تعذر تحديث صلاحيات الحساب.' : 'Impossible de mettre à jour ce compte.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOpinion = async (id: number) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteAdminOpinion(id);
      const refreshed = await fetchPublicOpinions();
      onOpinionsUpdated(refreshed);
      setFeedback({
        variant: 'success',
        text: isAr ? 'تم حذف الرأي بنجاح.' : 'Avis supprimé avec succès.',
      });
    } catch {
      setFeedback({
        variant: 'error',
        text: isAr ? 'تعذر حذف الرأي حالياً.' : 'Impossible de supprimer cet avis.',
      });
    } finally {
      setBusy(false);
    }
  };

  const subTabs: Array<{ id: SettingsSectionId; label: string; icon: React.ReactNode }> = [
    {
      id: 'contact',
      label: isAr ? 'التواصل والعنوان' : 'Contact & adresse',
      icon: <PhoneIcon className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'stats',
      label: isAr ? 'العدادات والتصفير' : 'Compteurs & reset',
      icon: <BarChartIcon className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'media',
      label: isAr ? 'صورة الواجهة' : 'Image d’accueil',
      icon: <ImageFrameIcon className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'security',
      label: isAr ? 'الأمان وكلمة المرور' : 'Sécurité',
      icon: <LockIcon className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'opinions',
      label: isAr ? `آراء الزوار (${opinionsSummary.totalCount})` : `Avis (${opinionsSummary.totalCount})`,
      icon: <StarIcon className="w-4 h-4 shrink-0" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header + Internal Sub-Tabs */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <SettingsIcon className="w-5 h-5 text-[#F47721] shrink-0" />
          <div>
            <h2 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
              {isAr ? 'إعدادات المنصة الشاملة' : 'Paramètres globaux de la plateforme'}
            </h2>
            <p className="text-[12.5px] text-[var(--scout-text-muted)]">
              {isAr
                ? 'جميع إعدادات المندوبية، العدادات، صورة الواجهة، الأمان، وتدبير الآراء في مكان واحد.'
                : 'Coordonnées, compteurs, bannière, sécurité et modération des avis centralisés.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--scout-border-subtle)] pt-3">
          {subTabs.map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`settings-subtab-${tab.id}`}
                onClick={() => {
                  setSection(tab.id);
                  setFeedback(null);
                }}
                className={`min-h-[38px] px-3.5 rounded-lg text-[12.5px] font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#073B70] text-white'
                    : 'bg-[#F3F6FA] text-[#243B53] hover:bg-[#E7EEF7] hover:text-[#073B70]'
                }`}
              >
                <span className={active ? 'text-[#FB923C]' : 'text-[#52657A]'}>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <ScoutAlert
          variant={feedback.variant}
          onDismiss={() => setFeedback(null)}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {feedback.text}
        </ScoutAlert>
      )}

      {/* 1. Contact & Social Links */}
      {section === 'contact' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 max-w-3xl space-y-4"
        >
          <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
            {isAr ? 'بيانات التواصل والعنوان وروابط الشبكات' : 'Coordonnées, adresse et réseaux sociaux'}
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-phone" className="scout-label">
                {isAr ? 'رقم الهاتف' : 'Téléphone'}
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
                {isAr ? 'رقم واتساب' : 'WhatsApp'}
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
                {isAr ? 'البريد الإلكتروني الرسمي' : 'Email officiel'}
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
                {isAr ? 'العنوان بالعربية' : 'Adresse (Arabe)'}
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
                {isAr ? 'العنوان بالفرنسية' : 'Adresse (Français)'}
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
          <div className="pt-2">
            <button type="submit" disabled={busy} className="scout-btn scout-btn-primary">
              <SaveIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'حفظ إعدادات التواصل' : 'Enregistrer les coordonnées'}</span>
            </button>
          </div>
        </form>
      )}

      {/* 2. Platform Stats Counters & Reset */}
      {section === 'stats' && (
        <div className="space-y-4 max-w-3xl">
          <form
            onSubmit={handleSaveStats}
            className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 space-y-4"
          >
            <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
              {isAr ? 'إحصائيات وعدادات الصفحة الرئيسية' : 'Compteurs officiels du portail'}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="stat-members" className="scout-label">
                  {isAr ? 'عدد المنخرطين' : 'Nombre d’adhérents'}
                </label>
                <input
                  id="stat-members"
                  type="number"
                  min={0}
                  value={draftStats.membersCount}
                  onChange={(e) =>
                    setDraftStats((s) => ({ ...s, membersCount: Number(e.target.value) }))
                  }
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div>
                <label htmlFor="stat-activities" className="scout-label">
                  {isAr ? 'الأنشطة المنظمة' : 'Activités organisées'}
                </label>
                <input
                  id="stat-activities"
                  type="number"
                  min={0}
                  value={draftStats.activitiesCount}
                  onChange={(e) =>
                    setDraftStats((s) => ({ ...s, activitiesCount: Number(e.target.value) }))
                  }
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div>
                <label htmlFor="stat-camps" className="scout-label">
                  {isAr ? 'المخيمات المنظمة' : 'Camps organisés'}
                </label>
                <input
                  id="stat-camps"
                  type="number"
                  min={0}
                  value={draftStats.campsCount}
                  onChange={(e) =>
                    setDraftStats((s) => ({ ...s, campsCount: Number(e.target.value) }))
                  }
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div>
                <label htmlFor="stat-troops" className="scout-label">
                  {isAr ? 'الأفواج المعتمدة' : 'Groupes scouts'}
                </label>
                <input
                  id="stat-troops"
                  type="number"
                  min={0}
                  value={draftStats.troopsCount}
                  onChange={(e) =>
                    setDraftStats((s) => ({ ...s, troopsCount: Number(e.target.value) }))
                  }
                  className="scout-input tabular-nums font-bold"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="stat-year" className="scout-label">
                  {isAr ? 'الموسم الكشفي (مثال: 2026 أو 2026-2027)' : 'Saison scoute'}
                </label>
                <input
                  id="stat-year"
                  type="text"
                  dir="ltr"
                  value={draftStats.seasonYear}
                  onChange={(e) =>
                    setDraftStats((s) => ({ ...s, seasonYear: e.target.value }))
                  }
                  className="scout-input tabular-nums font-bold"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="submit" disabled={busy} className="scout-btn scout-btn-primary">
                <SaveIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'حفظ عدادات الإحصائيات' : 'Enregistrer les compteurs'}</span>
              </button>
            </div>
          </form>

          <div className="bg-white border border-red-200 rounded-[var(--radius-lg)] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h4 className="font-[var(--font-display)] font-extrabold text-[15px] text-red-700">
                {isAr ? 'تصفير معطيات الإدارة ومسح المنخرطين' : 'Réinitialisation des données admin'}
              </h4>
              <p className="text-[12.5px] text-[#52657A] mt-0.5">
                {isAr
                  ? 'يمسح طلبات الانخراط ويصفّر العدادات مع الحفاظ على الإعدادات وصورة الواجهة.'
                  : 'Supprime les inscriptions et remet les compteurs à zéro tout en conservant les paramètres.'}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              data-testid="admin-reset-data-btn"
              onClick={onRequestResetData}
              className="scout-btn bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-4 shrink-0"
            >
              <RotateCcwIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'تصفير المعطيات' : 'Réinitialiser'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Hero Background Media */}
      {section === 'media' && (
        <AdminMediaTab
          lang={lang}
          siteImages={siteImages}
          onSiteImagesUpdated={onSiteImagesUpdated}
        />
      )}

      {/* 4. Security, Password & Admin Accounts */}
      {section === 'security' && (
        <div className="space-y-4 max-w-3xl">
          <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 space-y-4">
            <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
              {isAr ? 'أمان حساب الإدارة وتغيير كلمة المرور' : 'Sécurité du compte et mot de passe'}
            </h3>
            {dbAdminUser ? (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <p className="text-[12.5px] text-[#52657A]">
                  {isAr ? 'الحساب النشط:' : 'Compte actif :'}{' '}
                  <strong className="text-[#073B70]" dir="ltr">
                    {dbAdminUser}
                  </strong>
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pwd-current" className="scout-label">
                      {isAr ? 'كلمة المرور الحالية' : 'Mot de passe actuel'}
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
                      {isAr ? 'كلمة المرور الجديدة' : 'Nouveau mot de passe'}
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
                  <div className="col-span-2">
                    <label htmlFor="pwd-confirm" className="scout-label">
                      {isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirmer le nouveau mot de passe'}
                    </label>
                    <input
                      id="pwd-confirm"
                      type="password"
                      dir="ltr"
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      className="scout-input"
                    />
                  </div>
                </div>
                {pwdFeedback && (
                  <ScoutAlert
                    variant={pwdFeedback.variant}
                    onDismiss={() => setPwdFeedback(null)}
                    dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
                  >
                    {pwdFeedback.text}
                  </ScoutAlert>
                )}
                <button type="submit" disabled={busy} className="scout-btn scout-btn-navy">
                  <LockIcon className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'تحديث كلمة المرور' : 'Mettre à jour'}</span>
                </button>
              </form>
            ) : (
              <ScoutAlert variant="info">
                {isAr
                  ? 'تم تسجيل الدخول عبر حساب خارجي موثّق. تتم إدارة كلمة المرور مباشرة من مزود الحساب.'
                  : 'Connexion via un compte externe vérifié. La gestion du mot de passe se fait chez votre fournisseur.'}
              </ScoutAlert>
            )}
          </div>

          {/* Multi-role staff account creation & directory (general_director only) */}
          {permissions.canManageStaffRoles && (
          <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 space-y-5">
            <div className="flex items-start gap-2.5">
              <ShieldCheckIcon className="w-5 h-5 text-[#F47721] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
                  {isAr ? 'إدارة الطاقم الإداري والأدوار (5 مستويات)' : 'Gestion de l’équipe et des rôles (RBAC)'}
                </h3>
                <p className="text-[12.5px] text-[var(--scout-text-muted)] mt-0.5">
                  {isAr
                    ? 'أنشئ حسابات بـ صلاحيات محددة: المدير العام، مسؤول المندوبية، مسؤول الفرع، أو القائد (قراءة فقط لفوجه).'
                    : 'Créez des comptes staff avec des rôles et périmètres précis : Directeur, Délégation, Branche ou Chef.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="new-admin-user" className="scout-label">
                    {isAr ? 'اسم المستخدم *' : "Nom d'utilisateur *"}
                  </label>
                  <input
                    id="new-admin-user"
                    type="text"
                    dir="ltr"
                    required
                    value={newAdminUser}
                    onChange={(e) => setNewAdminUser(e.target.value)}
                    placeholder="chef-amal"
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="new-admin-fullname" className="scout-label">
                    {isAr ? 'الاسم الكامل' : 'Nom complet'}
                  </label>
                  <input
                    id="new-admin-fullname"
                    type="text"
                    value={newAdminFullName}
                    onChange={(e) => setNewAdminFullName(e.target.value)}
                    placeholder={isAr ? 'الاسم والنسب' : 'Nom et prénom'}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="new-admin-email" className="scout-label">
                    {isAr ? 'البريد الإلكتروني' : 'Email'}
                  </label>
                  <input
                    id="new-admin-email"
                    type="email"
                    dir="ltr"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="staff@osn-jemaatshaim.ma"
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="new-admin-role" className="scout-label">
                    {isAr ? 'الدور والصلاحية *' : 'Rôle *'}
                  </label>
                  <select
                    id="new-admin-role"
                    value={newAdminRole}
                    onChange={(e) => setNewAdminRole(e.target.value as StaffRoleType)}
                    className="scout-input font-bold text-[#073B70]"
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {isAr ? ROLE_LABELS[r].ar : ROLE_LABELS[r].fr}
                      </option>
                    ))}
                  </select>
                </div>
                {newAdminRole === 'branch_manager' && (
                  <div className="sm:col-span-2">
                    <label htmlFor="new-admin-branch" className="scout-label">
                      {isAr ? 'الفرع المخصص *' : 'Branche assignée *'}
                    </label>
                    <select
                      id="new-admin-branch"
                      value={newAdminScopeBranch}
                      onChange={(e) => setNewAdminScopeBranch(e.target.value)}
                      className="scout-input"
                    >
                      {SCOUT_BRANCHES.map((b) => (
                        <option key={b.ar} value={b.ar}>
                          {isAr ? b.ar : b.fr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {newAdminRole === 'leader' && (
                  <div className="sm:col-span-2">
                    <label htmlFor="new-admin-troop" className="scout-label">
                      {isAr ? 'الفوج المخصص للقائد *' : 'Groupe assigné *'}
                    </label>
                    <select
                      id="new-admin-troop"
                      value={newAdminScopeTroop}
                      onChange={(e) => setNewAdminScopeTroop(e.target.value)}
                      className="scout-input"
                    >
                      {SCOUT_TROOPS.map((t) => (
                        <option key={t.id} value={t.ar}>
                          {isAr ? t.ar : t.fr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="new-admin-pass" className="scout-label">
                    {isAr ? 'كلمة المرور *' : 'Mot de passe *'}
                  </label>
                  <input
                    id="new-admin-pass"
                    type="password"
                    dir="ltr"
                    required
                    value={newAdminPass}
                    onChange={(e) => setNewAdminPass(e.target.value)}
                    placeholder="••••••"
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="new-admin-confirm" className="scout-label">
                    {isAr ? 'تأكيد كلمة المرور *' : 'Confirmation *'}
                  </label>
                  <input
                    id="new-admin-confirm"
                    type="password"
                    dir="ltr"
                    required
                    value={newAdminConfirm}
                    onChange={(e) => setNewAdminConfirm(e.target.value)}
                    placeholder="••••••"
                    className="scout-input"
                  />
                </div>
              </div>
              <p className="text-[11.5px] text-[#52657A] bg-[#F5F8FC] border border-[#D7E0EC] rounded-lg px-3 py-2">
                {isAr ? ROLE_LABELS[newAdminRole].descAr : ROLE_LABELS[newAdminRole].descFr}
              </p>
              {accountFeedback && (
                <ScoutAlert
                  variant={accountFeedback.variant}
                  onDismiss={() => setAccountFeedback(null)}
                  dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
                >
                  {accountFeedback.text}
                </ScoutAlert>
              )}
              <button type="submit" disabled={busy} className="scout-btn scout-btn-primary">
                <UserPlusIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'إنشاء الحساب وحفظه' : 'Créer le compte'}</span>
              </button>
            </form>

            <div className="pt-4 border-t border-[var(--scout-border-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-[var(--font-display)] font-bold text-[14.5px] text-[#073B70]">
                  {isAr ? `حسابات الإدارة المسجلة (${accounts.length})` : `Comptes enregistrés (${accounts.length})`}
                </h4>
                {loadingAccounts && <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />}
              </div>
              {accounts.length === 0 && !loadingAccounts ? (
                <p className="text-[12.5px] text-[var(--scout-text-muted)]">
                  {isAr ? 'لا توجد حسابات إدارية مسجلة في قاعدة البيانات.' : 'Aucun compte enregistré.'}
                </p>
              ) : (
                <div className="divide-y divide-[var(--scout-border-subtle)] border border-[var(--scout-border-subtle)] rounded-lg overflow-hidden">
                  {accounts.map((acc) => {
                    const isLast = accounts.length <= 1;
                    const isEditing = editingStaffUser === acc.username;
                    return (
                      <div key={acc.username} className="px-4 py-3 bg-[#FAFBFD] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-mono font-bold text-[13px] text-[#073B70]" dir="ltr">
                                {acc.username}
                              </p>
                              <span className="px-2 py-0.5 rounded bg-[#073B70]/10 text-[#073B70] text-[10.5px] font-bold">
                                {getRoleLabel(acc.role, lang)}
                              </span>
                            </div>
                            <p className="text-[11.5px] text-[#64748B]">
                              {[
                                acc.fullName,
                                acc.scopeBranch && `${isAr ? 'الفرع:' : 'Branche:'} ${acc.scopeBranch}`,
                                acc.scopeTroop && `${isAr ? 'الفوج:' : 'Groupe:'} ${acc.scopeTroop}`,
                              ]
                                .filter(Boolean)
                                .join(' · ') ||
                                (isAr
                                  ? ROLE_LABELS[acc.role]?.descAr || ''
                                  : ROLE_LABELS[acc.role]?.descFr || '')}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (isEditing) {
                                  setEditingStaffUser(null);
                                } else {
                                  setEditingStaffUser(acc.username);
                                  setEditStaffDraft({
                                    role: acc.role,
                                    fullName: acc.fullName || '',
                                    email: acc.email || '',
                                    scopeBranch: acc.scopeBranch || SCOUT_BRANCHES[0].ar,
                                    scopeTroop: acc.scopeTroop || SCOUT_TROOPS[0].ar,
                                  });
                                }
                              }}
                              title={isAr ? 'تعديل الدور والنطاق' : 'Modifier le rôle'}
                              className="w-8 h-8 rounded-md bg-white border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                            >
                              {isEditing ? (
                                <CloseIcon className="w-3.5 h-3.5" />
                              ) : (
                                <PencilIcon className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busy || isLast}
                              onClick={() => handleDeleteAccount(acc.username)}
                              title={
                                isLast
                                  ? isAr
                                    ? 'لا يمكن حذف آخر حساب متبقٍ'
                                    : 'Dernier compte protégé'
                                  : isAr
                                  ? 'حذف الحساب'
                                  : 'Supprimer'
                              }
                              aria-label={isAr ? 'حذف الحساب' : 'Supprimer'}
                              className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="pt-2 border-t border-[var(--scout-border-subtle)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
                            <div>
                              <label className="scout-label text-[11px]">{isAr ? 'الدور' : 'Rôle'}</label>
                              <select
                                value={editStaffDraft.role}
                                onChange={(e) =>
                                  setEditStaffDraft((d) => ({
                                    ...d,
                                    role: e.target.value as StaffRoleType,
                                  }))
                                }
                                className="scout-input min-h-[34px] py-1 text-[12px]"
                              >
                                {STAFF_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {isAr ? ROLE_LABELS[r].ar : ROLE_LABELS[r].fr}
                                  </option>
                                ))}
                              </select>
                            </div>
                            {editStaffDraft.role === 'branch_manager' && (
                              <div>
                                <label className="scout-label text-[11px]">{isAr ? 'الفرع' : 'Branche'}</label>
                                <select
                                  value={editStaffDraft.scopeBranch}
                                  onChange={(e) =>
                                    setEditStaffDraft((d) => ({ ...d, scopeBranch: e.target.value }))
                                  }
                                  className="scout-input min-h-[34px] py-1 text-[12px]"
                                >
                                  {SCOUT_BRANCHES.map((b) => (
                                    <option key={b.ar} value={b.ar}>
                                      {isAr ? b.ar : b.fr}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            {editStaffDraft.role === 'leader' && (
                              <div>
                                <label className="scout-label text-[11px]">{isAr ? 'الفوج' : 'Groupe'}</label>
                                <select
                                  value={editStaffDraft.scopeTroop}
                                  onChange={(e) =>
                                    setEditStaffDraft((d) => ({ ...d, scopeTroop: e.target.value }))
                                  }
                                  className="scout-input min-h-[34px] py-1 text-[12px]"
                                >
                                  {SCOUT_TROOPS.map((t) => (
                                    <option key={t.id} value={t.ar}>
                                      {isAr ? t.ar : t.fr}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            <div>
                              <label className="scout-label text-[11px]">{isAr ? 'الاسم الكامل' : 'Nom'}</label>
                              <input
                                type="text"
                                value={editStaffDraft.fullName}
                                onChange={(e) =>
                                  setEditStaffDraft((d) => ({ ...d, fullName: e.target.value }))
                                }
                                className="scout-input min-h-[34px] py-1 text-[12px]"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSaveStaffEdit(acc.username)}
                              className="scout-btn scout-btn-primary min-h-[34px] px-3 text-[12px]"
                            >
                              <SaveIcon className="w-3.5 h-3.5" />
                              <span>{isAr ? 'حفظ' : 'Enregistrer'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      )}

      {/* 5. Visitor Opinions Moderation */}
      {section === 'opinions' && (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
              {isAr
                ? `تدبير آراء وتقييمات الزوار (${opinionsSummary.totalCount})`
                : `Modération des avis visiteurs (${opinionsSummary.totalCount})`}
            </h3>
            {opinionsSummary.totalCount > 0 && (
              <span className="text-[13px] font-extrabold text-[#C4550B] tabular-nums">
                {opinionsSummary.averageRating.toFixed(1)} / 5 ★
              </span>
            )}
          </div>

          {opinionsSummary.opinions.length === 0 ? (
            <p className="text-[13px] text-[var(--scout-text-muted)]">
              {isAr ? 'لا توجد آراء مضافة حالياً.' : 'Aucun avis enregistré pour le moment.'}
            </p>
          ) : (
            <div className="divide-y divide-[var(--scout-border-subtle)] border border-[var(--scout-border-subtle)] rounded-lg overflow-hidden">
              {opinionsSummary.opinions.map((op) => (
                <div
                  key={op.id}
                  className="bg-[#FAFBFD] p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 text-start space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-bold text-[#073B70]">{op.authorName}</span>
                      <span className="text-[12px] font-extrabold text-[#C4550B] tabular-nums">
                        · {op.rating}/5 ★
                      </span>
                    </div>
                    <p className="text-[13px] text-[#243B53] leading-relaxed">{op.comment}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteOpinion(op.id)}
                    title={isAr ? 'حذف الرأي' : 'Supprimer'}
                    aria-label={isAr ? 'حذف الرأي' : 'Supprimer'}
                    className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
