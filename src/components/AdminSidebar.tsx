import type { Language } from '../types/scout';
import { PWAInstallButton } from './PWAInstallButton';
import {
  BarChartIcon,
  BookOpenIcon,
  BriefcaseIcon,
  BuildingIcon,
  CalendarCheckIcon,
  CameraIcon,
  ClipboardCheckIcon,
  FileTextIcon,
  InboxIcon,
  LogOutIcon,
  PanelLeftIcon,
  SettingsIcon,
  SolidMegaphoneIcon,
  TableIcon,
  TentIcon,
  UserCircleIcon,
  UserPlusIcon,
} from './ScoutIcons';

export type AdminTabId =
  | 'registrations'
  | 'intake'
  | 'roster'
  | 'member-accounts'
  | 'activities'
  | 'activities-gallery'
  | 'news'
  | 'member-content'
  | 'camps'
  | 'attendance'
  | 'reports'
  | 'board'
  | 'partners'
  | 'analytics'
  | 'settings';

export interface AdminNavItem {
  id: AdminTabId;
  labelAr: string;
  labelFr: string;
  descAr: string;
  descFr: string;
  group: 'members' | 'programs' | 'governance' | 'system';
  count?: number;
}

interface AdminSidebarProps {
  lang: Language;
  activeTab: AdminTabId;
  onSelectTab: (id: AdminTabId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  userLabel: string;
  seasonYear: string;
  registrationsCount: number;
  pendingCount: number;
  approvedCount: number;
  memberPendingCount?: number;
  onSignOut: () => void;
}

function getNavIcon(id: AdminTabId, className: string) {
  switch (id) {
    case 'registrations':
      return <InboxIcon className={className} />;
    case 'intake':
      return <UserPlusIcon className={className} />;
    case 'roster':
      return <TableIcon className={className} />;
    case 'member-accounts':
      return <UserCircleIcon className={className} />;
    case 'activities':
      return <CalendarCheckIcon className={className} />;
    case 'activities-gallery':
      return <CameraIcon className={className} />;
    case 'news':
      return <SolidMegaphoneIcon className={className} />;
    case 'member-content':
      return <BookOpenIcon className={className} />;
    case 'camps':
      return <TentIcon className={className} />;
    case 'attendance':
      return <ClipboardCheckIcon className={className} />;
    case 'reports':
      return <FileTextIcon className={className} />;
    case 'board':
      return <BriefcaseIcon className={className} />;
    case 'partners':
      return <BuildingIcon className={className} />;
    case 'analytics':
      return <BarChartIcon className={className} />;
    case 'settings':
      return <SettingsIcon className={className} />;
  }
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: 'registrations',
    labelAr: 'طلبات الانخراط',
    labelFr: 'Demandes',
    descAr: 'مراجعة الطلبات الجديدة والبت فيها وتحديث الحالات.',
    descFr: 'Examen et traitement des nouvelles demandes d’adhésion.',
    group: 'members',
  },
  {
    id: 'intake',
    labelAr: 'تسجيل المنخرطين',
    labelFr: 'Guichet d’inscription',
    descAr: 'إضافة منخرط جديد مباشرة واستخدام نماذج الردود الجاهزة.',
    descFr: 'Inscription directe au guichet et modèles de réponses officielles.',
    group: 'members',
  },
  {
    id: 'roster',
    labelAr: 'المنخرطون واللوائح',
    labelFr: 'Registres & listes',
    descAr: 'معاينة وتخصيص وتحميل لوائح المنخرطين بصيغ Word وExcel وCSV وPDF.',
    descFr: 'Aperçu et export des listes officielles en Word, Excel, CSV et PDF.',
    group: 'members',
  },
  {
    id: 'member-accounts',
    labelAr: 'حسابات المنخرطين',
    labelFr: 'Comptes adhérents',
    descAr: 'الموافقة على طلبات إنشاء حسابات المنخرطين وطلبات تعيين كلمات المرور وتفعيلها.',
    descFr: 'Validation et activation des comptes adhérents et réinitialisations.',
    group: 'members',
  },
  {
    id: 'activities',
    labelAr: 'الأنشطة والتداريب والوثائق',
    labelFr: 'Activités & formations',
    descAr: 'الأنشطة المبرمجة، التداريب، البطاقات التقنية للنشاط، وإخبارات السلطة المحلية.',
    descFr: 'Activités programmées, formations, fiches techniques et avis aux autorités.',
    group: 'programs',
  },
  {
    id: 'activities-gallery',
    labelAr: 'أنشطتنا ومعرض الصور',
    labelFr: 'Nos activités & galerie',
    descAr: 'إضافة وتعديل صور وأنشطة المنصة لتظهر مباشرة في قسم أنشطتنا للزوار.',
    descFr: 'Ajout et gestion des photos et activités affichées sur le portail public.',
    group: 'programs',
  },
  {
    id: 'news',
    labelAr: 'الأخبار والإعلانات',
    labelFr: 'Actualités & annonces',
    descAr: 'إضافة وتعديل ونشر البلاغات والأخبار التي تظهر في الصفحة الرئيسية للمنصة.',
    descFr: 'Rédaction, édition et publication des actualités du portail public.',
    group: 'programs',
  },
  {
    id: 'member-content',
    labelAr: 'محتوى بوابة المنخرط',
    labelFr: 'Contenu adhérents',
    descAr: 'نشر وتدبير الإخبارات، قرارات المنظمة، والأناشيد الكشفية داخل فضاء المنخرطين.',
    descFr: 'Gestion des avis, décisions de l’organisation et chants scouts.',
    group: 'programs',
  },
  {
    id: 'camps',
    labelAr: 'المخيمات والرحلات',
    labelFr: 'Camps & excursions',
    descAr: 'إدارة المخيمات الصيفية والرحلات السياحية مع لوائح المشاركين والتصدير الرسمي.',
    descFr: 'Gestion des camps d’été, excursions et listes de participants.',
    group: 'programs',
  },
  {
    id: 'attendance',
    labelAr: 'تسجيل الغياب والحضور',
    labelFr: 'Présences & absences',
    descAr: 'حفظ حصص الحضور حسب التاريخ والنشاط مع كشف رسمي قابل للتحميل.',
    descFr: 'Suivi et archivage des séances de présence avec export officiel.',
    group: 'programs',
  },
  {
    id: 'reports',
    labelAr: 'التقارير المالية والأدبية',
    labelFr: 'Rapports généraux',
    descAr: 'إعداد ومعاينة وتحميل التقارير الأدبية والمالية الرسمية مع جدول الموازنة.',
    descFr: 'Rédaction, aperçu et téléchargement des rapports littéraires et financiers.',
    group: 'governance',
  },
  {
    id: 'board',
    labelAr: 'المكتب المسير',
    labelFr: 'Bureau exécutif',
    descAr: 'دليل أعضاء المكتب المسير واللجان الوظيفية مع تصدير اللائحة الرسمية.',
    descFr: 'Annuaire du bureau exécutif et export de la liste officielle.',
    group: 'governance',
  },
  {
    id: 'partners',
    labelAr: 'الشركات والشركاء الداعمون',
    labelFr: 'Entreprises & partenaires',
    descAr: 'دليل الشركات والمؤسسات الشريكة مع تحرير طلبات الشراكة والدعم الرسمية.',
    descFr: 'Annuaire des sponsors et demandes officielles de partenariat.',
    group: 'governance',
  },
  {
    id: 'analytics',
    labelAr: 'المبيانات والإحصائيات',
    labelFr: 'Statistiques & graphiques',
    descAr: 'رسوم بيانية تفاعلية لتوزيع المنخرطين حسب الحالة والمرحلة والفوج.',
    descFr: 'Visualisations interactives des adhésions par statut, branche et groupe.',
    group: 'governance',
  },
  {
    id: 'settings',
    labelAr: 'إعدادات المنصة',
    labelFr: 'Paramètres globaux',
    descAr: 'إعدادات التواصل، العدادات، صورة الواجهة، الأمان، وتدبير الآراء في مكان واحد.',
    descFr: 'Coordonnées, compteurs, image d’accueil, sécurité et avis visiteurs.',
    group: 'system',
  },
];

const GROUP_LABELS: Record<AdminNavItem['group'], { ar: string; fr: string }> = {
  members: { ar: 'التسجيل والمنخرطون', fr: 'Adhésions & membres' },
  programs: { ar: 'البرامج والمتابعة', fr: 'Programmes & suivi' },
  governance: { ar: 'التقارير والحكامة', fr: 'Rapports & gouvernance' },
  system: { ar: 'النظام', fr: 'Système' },
};

export function AdminSidebar({
  lang,
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  userLabel,
  seasonYear,
  registrationsCount,
  pendingCount,
  approvedCount,
  memberPendingCount = 0,
  onSignOut,
}: AdminSidebarProps) {
  const isAr = lang === 'ar';
  const groups: AdminNavItem['group'][] = ['members', 'programs', 'governance', 'system'];
  const isCompact = collapsed;

  return (
    <aside
      aria-label={isAr ? 'قائمة أقسام الإدارة' : 'Menu d’administration'}
      className={`no-print scout-admin-sidebar flex flex-col shrink-0 border-e border-[var(--scout-border)] bg-white transition-[width] duration-200 ${
        isCompact ? 'w-[72px]' : 'w-[260px]'
      }`}
    >
      <div className="flex flex-col h-full bg-white text-[#073B70]">
        {/* Sidebar Header */}
        <div
          className={`flex items-center border-b border-[var(--scout-border-subtle)] px-4 h-[60px] shrink-0 ${
            isCompact ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          {!isCompact && (
            <div className="min-w-0">
              <p className="font-[var(--font-display)] font-extrabold text-[14px] text-[#073B70] truncate">
                {isAr ? 'لوحة إدارة المندوبية' : 'Administration OSN'}
              </p>
              <p className="text-[11.5px] text-[var(--scout-text-muted)] truncate tabular-nums">
                {isAr ? `الموسم الكشفي ${seasonYear}` : `Saison ${seasonYear}`}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            title={
              isCompact
                ? isAr
                  ? 'توسيع القائمة الجانبية'
                  : 'Déplier le menu'
                : isAr
                ? 'طي القائمة الجانبية'
                : 'Réduire le menu'
            }
            aria-label={
              isCompact
                ? isAr
                  ? 'توسيع القائمة الجانبية'
                  : 'Déplier le menu'
                : isAr
                ? 'طي القائمة الجانبية'
                : 'Réduire le menu'
            }
            className="w-8 h-8 rounded-md text-[#52657A] hover:text-[#073B70] hover:bg-[#F3F6FA] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <PanelLeftIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Grouped Navigation Links */}
        <nav
          aria-label={isAr ? 'أقسام الإدارة' : 'Sections d’administration'}
          className="flex-1 overflow-y-auto scout-dropdown-scroll px-2.5 py-3 space-y-4"
        >
          {groups.map((groupKey) => {
            const items = ADMIN_NAV_ITEMS.filter((item) => item.group === groupKey);
            return (
              <div key={groupKey} className="space-y-1">
                {!isCompact && (
                  <p className="px-2.5 pb-1 text-[11.5px] font-bold text-[#64748B]">
                    {isAr ? GROUP_LABELS[groupKey].ar : GROUP_LABELS[groupKey].fr}
                  </p>
                )}
                {isCompact && <div className="h-px bg-[var(--scout-border-subtle)] mx-2 my-1" />}
                {items.map((item) => {
                  const isActive = activeTab === item.id;
                  const countText =
                    item.id === 'registrations'
                      ? pendingCount > 0
                        ? `${pendingCount}/${registrationsCount}`
                        : `${registrationsCount}`
                      : item.id === 'roster'
                      ? `${registrationsCount}`
                      : item.id === 'member-accounts'
                      ? memberPendingCount > 0
                        ? `${memberPendingCount}`
                        : null
                      : item.id === 'attendance'
                      ? `${approvedCount}`
                      : null;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`admin-tab-${item.id}`}
                      aria-current={isActive ? 'page' : undefined}
                      title={isCompact ? (isAr ? item.labelAr : item.labelFr) : undefined}
                      onClick={() => onSelectTab(item.id)}
                      className={`w-full min-h-[42px] rounded-lg flex items-center transition-colors cursor-pointer ${
                        isCompact ? 'justify-center px-2' : 'justify-between gap-2.5 px-3'
                      } ${
                        isActive
                          ? 'bg-[#073B70] text-white'
                          : 'text-[#243B53] hover:bg-[#F1F5FA] hover:text-[#073B70]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {getNavIcon(
                          item.id,
                          `w-4.5 h-4.5 shrink-0 ${
                            isActive ? 'text-[#FB923C]' : 'text-[#52657A]'
                          }`
                        )}
                        {!isCompact && (
                          <span className="text-[13px] font-bold truncate">
                            {isAr ? item.labelAr : item.labelFr}
                          </span>
                        )}
                      </span>
                      {!isCompact && countText !== null && (
                        <span
                          className={`text-[11.5px] font-semibold tabular-nums shrink-0 ${
                            isActive ? 'text-blue-100' : 'text-[#64748B]'
                          }`}
                        >
                          {countText}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Footer: Account & Sign Out */}
        <div className="border-t border-[var(--scout-border-subtle)] p-3 shrink-0 space-y-2 bg-[#FAFBFD]">
          {!isCompact && (
            <div className="px-2">
              <p className="text-[11px] font-semibold text-[#64748B]">
                {isAr ? 'الحساب الإداري النشط' : 'Session active'}
              </p>
              <p className="text-[12px] font-bold text-[#073B70] truncate mt-0.5" dir="ltr">
                {userLabel}
              </p>
            </div>
          )}
          <PWAInstallButton lang={lang} variant="sidebar" collapsed={isCompact} />
          <button
            type="button"
            onClick={onSignOut}
            title={isCompact ? (isAr ? 'تسجيل الخروج' : 'Déconnexion') : undefined}
            className={`w-full min-h-[38px] rounded-lg border border-[var(--scout-border)] bg-white text-[#073B70] hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[12.5px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              isCompact ? 'px-2' : 'px-3'
            }`}
          >
            <LogOutIcon className="w-4 h-4 shrink-0" />
            {!isCompact && <span>{isAr ? 'تسجيل الخروج' : 'Déconnexion'}</span>}
          </button>
        </div>
      </div>
    </aside>
  );
}
