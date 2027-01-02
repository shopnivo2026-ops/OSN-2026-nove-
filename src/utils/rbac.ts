import type { Language, RegistrationRecord } from '../types/scout.ts';

export type StaffRole =
  | 'general_director'
  | 'delegation_manager'
  | 'branch_manager'
  | 'leader';

export type AppRole = StaffRole | 'member';

export interface StaffIdentity {
  username: string;
  role: StaffRole;
  scopeBranch?: string;
  scopeTroop?: string;
}

export interface RolePermissions {
  canManageStaffRoles: boolean;
  canManageSiteSettings: boolean;
  canManageContent: boolean;
  canManageMembers: boolean;
  canApproveRegistrations: boolean;
  canEditRegistrations: boolean;
  canDeleteRegistrations: boolean;
  canManageMemberAccounts: boolean;
  canManageDocuments: boolean;
  canManageRequests: boolean;
  canExportData: boolean;
  canViewAllRegistrations: boolean;
  canViewMessages: boolean;
  isReadOnly: boolean;
}

export const STAFF_ROLES: StaffRole[] = [
  'general_director',
  'delegation_manager',
  'branch_manager',
  'leader',
];

export const ROLE_LABELS: Record<AppRole, { ar: string; fr: string; descAr: string; descFr: string }> = {
  general_director: {
    ar: 'المدير العام',
    fr: 'Directeur général',
    descAr: 'صلاحيات كاملة لإدارة المنصة والأدوار والملفات والإعدادات',
    descFr: 'Contrôle complet sur la plateforme, les rôles, les dossiers et les paramètres',
  },
  delegation_manager: {
    ar: 'مسؤول المندوبية',
    fr: 'Responsable de délégation',
    descAr: 'إدارة طلبات الانخراط والمنخرطين والأنشطة وطلبات التعديل على مستوى المندوبية',
    descFr: 'Gestion des demandes, membres, activités et modifications sur la délégation',
  },
  branch_manager: {
    ar: 'مسؤول الفرع',
    fr: 'Responsable de branche',
    descAr: 'إدارة ومراجعة طلبات ومنخرطي الفرع المحدد فقط',
    descFr: 'Gestion et validation des demandes et membres de la branche assignée uniquement',
  },
  leader: {
    ar: 'القائد',
    fr: 'Chef scout',
    descAr: 'الاطلاع فقط (قراءة) على بيانات منخرطي الفوج المحدد',
    descFr: 'Accès en lecture seule aux membres du groupe assigné',
  },
  member: {
    ar: 'المنخرط',
    fr: 'Adhérent',
    descAr: 'إدارة حسابه الشخصي وطلباته وإشعاراته ووثائقه فقط',
    descFr: 'Gestion de son compte personnel, demandes, notifications et documents uniquement',
  },
};

export function normalizeStaffRole(rawRole?: string | null): StaffRole {
  const cleaned = String(rawRole ?? '').trim().toLowerCase();
  if (cleaned === 'admin' || cleaned === 'general_director') {
    return 'general_director';
  }
  if (cleaned === 'delegation_manager') return 'delegation_manager';
  if (cleaned === 'branch_manager') return 'branch_manager';
  if (cleaned === 'leader') return 'leader';
  return 'leader';
}

export function getRoleLabel(role: string | undefined | null, lang: Language): string {
  const normalized: AppRole =
    role === 'member' ? 'member' : normalizeStaffRole(role);
  return lang === 'ar' ? ROLE_LABELS[normalized].ar : ROLE_LABELS[normalized].fr;
}

export function getRolePermissions(rawRole?: string | null): RolePermissions {
  const role = normalizeStaffRole(rawRole);
  switch (role) {
    case 'general_director':
      return {
        canManageStaffRoles: true,
        canManageSiteSettings: true,
        canManageContent: true,
        canManageMembers: true,
        canApproveRegistrations: true,
        canEditRegistrations: true,
        canDeleteRegistrations: true,
        canManageMemberAccounts: true,
        canManageDocuments: true,
        canManageRequests: true,
        canExportData: true,
        canViewAllRegistrations: true,
        canViewMessages: true,
        isReadOnly: false,
      };
    case 'delegation_manager':
      return {
        canManageStaffRoles: false,
        canManageSiteSettings: false,
        canManageContent: true,
        canManageMembers: true,
        canApproveRegistrations: true,
        canEditRegistrations: true,
        canDeleteRegistrations: true,
        canManageMemberAccounts: true,
        canManageDocuments: true,
        canManageRequests: true,
        canExportData: true,
        canViewAllRegistrations: true,
        canViewMessages: true,
        isReadOnly: false,
      };
    case 'branch_manager':
      return {
        canManageStaffRoles: false,
        canManageSiteSettings: false,
        canManageContent: false,
        canManageMembers: true,
        canApproveRegistrations: true,
        canEditRegistrations: true,
        canDeleteRegistrations: false,
        canManageMemberAccounts: true,
        canManageDocuments: true,
        canManageRequests: true,
        canExportData: true,
        canViewAllRegistrations: false,
        canViewMessages: false,
        isReadOnly: false,
      };
    case 'leader':
    default:
      return {
        canManageStaffRoles: false,
        canManageSiteSettings: false,
        canManageContent: false,
        canManageMembers: false,
        canApproveRegistrations: false,
        canEditRegistrations: false,
        canDeleteRegistrations: false,
        canManageMemberAccounts: false,
        canManageDocuments: false,
        canManageRequests: false,
        canExportData: false,
        canViewAllRegistrations: false,
        canViewMessages: false,
        isReadOnly: true,
      };
  }
}

export function canAccessRegistration(
  staff: StaffIdentity,
  reg: Pick<RegistrationRecord, 'branch' | 'troop' | 'stage'>
): boolean {
  const role = normalizeStaffRole(staff.role);
  if (role === 'general_director' || role === 'delegation_manager') {
    return true;
  }
  if (role === 'branch_manager') {
    const scope = (staff.scopeBranch || '').trim().toLowerCase();
    if (!scope) return false;
    const regBranch = (reg.branch || '').trim().toLowerCase();
    const regStage = (reg.stage || '').trim().toLowerCase();
    const regTroop = (reg.troop || '').trim().toLowerCase();
    return (
      regBranch === scope ||
      regStage === scope ||
      regTroop.includes(scope) ||
      scope.includes(regStage)
    );
  }
  if (role === 'leader') {
    const scope = (staff.scopeTroop || '').trim().toLowerCase();
    if (!scope) return false;
    const regTroop = (reg.troop || '').trim().toLowerCase();
    return regTroop === scope || regTroop.includes(scope) || scope.includes(regTroop);
  }
  return false;
}

export function hasAnyRole(staffRole: string | undefined | null, allowed: StaffRole[]): boolean {
  const normalized = normalizeStaffRole(staffRole);
  return allowed.includes(normalized);
}
