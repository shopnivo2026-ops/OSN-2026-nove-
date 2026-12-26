import {
  DEFAULT_SETTINGS,
  DEFAULT_SITE_IMAGES,
  DEFAULT_STATS,
  type ApplicationStatus,
  type DelegationSettings,
  type DelegationStats,
  type Language,
  type OpinionsSummary,
  type RegistrationPayload,
  type RegistrationRecord,
  type ScoutOpinionRecord,
  type ScoutOpinionRole,
  type SiteImages,
  type TrackingStatusRecord,
} from '../types/scout';
import { isSafeImageUrlOrDataUrl } from '../utils/portalHelpers';
import { normalizeTrackingCode } from '../utils/validation';

const RECENT_CODES_KEY = 'osn_js_recent_codes';

// Admin session token lives strictly in JS memory (never persisted to localStorage/sessionStorage)
let adminSessionToken: string | null = null;
let adminSessionUser: string | null = null;

export function getAdminSessionUser(): string | null {
  return adminSessionToken ? adminSessionUser : null;
}

export async function fetchAdminSetupStatus(): Promise<{ requiresInitialSetup: boolean }> {
  try {
    const res = await fetch('/api/admin/setup-status');
    if (!res.ok) {
      return { requiresInitialSetup: false };
    }
    const data = await res.json();
    return { requiresInitialSetup: Boolean(data?.requiresInitialSetup) };
  } catch {
    return { requiresInitialSetup: false };
  }
}

export async function setupInitialAdminPassword(
  username: string,
  password: string,
  confirmPassword: string
): Promise<{ username: string; role: string }> {
  const res = await fetch('/api/admin/setup-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username.trim() || 'admin',
      password,
      confirmPassword,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const error = new Error(err.error || 'Unable to set admin password') as Error & {
      status?: number;
      code?: string;
    };
    error.status = res.status;
    if (typeof err.code === 'string') error.code = err.code;
    throw error;
  }
  const data = await res.json();
  adminSessionToken = String(data.token);
  adminSessionUser = String(data.admin?.username ?? (username.trim() || 'admin'));
  return { username: adminSessionUser, role: String(data.admin?.role ?? 'admin') };
}

export async function adminLoginWithCredentials(
  username: string,
  password: string
): Promise<{ username: string; role: string }> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const error = new Error(err.error || 'Invalid username or password') as Error & {
      status?: number;
    };
    error.status = res.status;
    throw error;
  }
  const data = await res.json();
  adminSessionToken = String(data.token);
  adminSessionUser = String(data.admin?.username ?? username.trim());
  return { username: adminSessionUser, role: String(data.admin?.role ?? 'admin') };
}

export async function adminLogoutSession(): Promise<void> {
  const token = adminSessionToken;
  adminSessionToken = null;
  adminSessionUser = null;
  if (token) {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
}

export async function adminChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const res = await adminFetch('/api/admin/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update password');
  }
}

async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (adminSessionToken) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${adminSessionToken}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, { ...init, headers });
  }
  const { authFetch } = await import('./firebase');
  return authFetch(input, init);
}

export function getRecentCodes(): TrackingStatusRecord[] {
  try {
    const raw = localStorage.getItem(RECENT_CODES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function saveRecentCode(record: TrackingStatusRecord): void {
  try {
    const existing = getRecentCodes().filter((item) => item.trackingCode !== record.trackingCode);
    localStorage.setItem(RECENT_CODES_KEY, JSON.stringify([record, ...existing].slice(0, 10)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchPublicBootstrap(): Promise<{
  stats: DelegationStats;
  settings: DelegationSettings;
  siteImages: SiteImages;
  opinionsSummary: OpinionsSummary;
}> {
  try {
    const res = await fetch('/api/public/bootstrap');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return {
      stats: data.stats ?? DEFAULT_STATS,
      settings: data.settings ?? DEFAULT_SETTINGS,
      siteImages: data.siteImages ?? DEFAULT_SITE_IMAGES,
      opinionsSummary: data.opinionsSummary ?? { opinions: [], averageRating: 0, totalCount: 0 },
    };
  } catch (error) {
    console.warn('Using default bootstrap fallback:', error);
    return {
      stats: DEFAULT_STATS,
      settings: DEFAULT_SETTINGS,
      siteImages: DEFAULT_SITE_IMAGES,
      opinionsSummary: { opinions: [], averageRating: 0, totalCount: 0 },
    };
  }
}

export async function fetchPublicOpinions(): Promise<OpinionsSummary> {
  try {
    const res = await fetch('/api/opinions');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return {
      opinions: Array.isArray(data.opinions) ? data.opinions : [],
      averageRating: Number(data.averageRating ?? 0),
      totalCount: Number(data.totalCount ?? 0),
    };
  } catch {
    return { opinions: [], averageRating: 0, totalCount: 0 };
  }
}

export async function submitPublicOpinion(input: {
  authorName: string;
  authorRole: ScoutOpinionRole;
  rating: number;
  comment: string;
  lang: Language;
}): Promise<{ record: ScoutOpinionRecord; summary: OpinionsSummary }> {
  const res = await fetch('/api/opinions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Unable to submit opinion');
  }
  return res.json();
}

export async function deleteAdminOpinion(id: number): Promise<void> {
  const res = await adminFetch(`/api/admin/opinions/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Unable to delete opinion');
  }
}

export async function fetchDelegationStats(): Promise<DelegationStats> {
  const data = await fetchPublicBootstrap();
  return data.stats;
}

export async function saveDelegationStats(stats: DelegationStats): Promise<void> {
  const res = await adminFetch('/api/admin/stats', {
    method: 'PUT',
    body: JSON.stringify(stats),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to save stats');
  }
}

export async function fetchDelegationSettings(): Promise<DelegationSettings> {
  const data = await fetchPublicBootstrap();
  return data.settings;
}

export async function saveDelegationSettings(settings: DelegationSettings): Promise<void> {
  const res = await adminFetch('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to save settings');
  }
}

export async function fetchSiteImages(): Promise<SiteImages> {
  const data = await fetchPublicBootstrap();
  return data.siteImages;
}

export async function saveSiteImage(slot: 'hero' | 'about', imageUrl: string): Promise<void> {
  const trimmed = imageUrl.trim();
  if (!isSafeImageUrlOrDataUrl(trimmed)) {
    throw new Error('Invalid image URL or image exceeds maximum size (240KB).');
  }
  const res = await adminFetch('/api/admin/media', {
    method: 'PUT',
    body: JSON.stringify({ slot, imageUrl: trimmed }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to save image');
  }
}

export async function submitRegistration(input: RegistrationPayload): Promise<TrackingStatusRecord> {
  const res = await fetch('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to submit registration');
  }
  const data = await res.json();
  const receipt = data.record as TrackingStatusRecord;
  saveRecentCode(receipt);
  return receipt;
}

export async function lookupTrackingStatus(rawCode: string): Promise<TrackingStatusRecord | null> {
  const code = normalizeTrackingCode(rawCode);
  const res = await fetch(`/api/tracking/${encodeURIComponent(code)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to lookup tracking code');
  }
  const data = await res.json();
  const record = data.record as TrackingStatusRecord;
  if (record?.trackingCode) {
    saveRecentCode(record);
  }
  return record;
}

export async function fetchAllRegistrations(): Promise<RegistrationRecord[]> {
  const res = await adminFetch('/api/admin/registrations');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to load registrations');
  }
  const data = await res.json();
  return (data.registrations ?? []) as RegistrationRecord[];
}

export async function updateRegistrationStatus(
  trackingCode: string,
  status: ApplicationStatus,
  adminNote: string
): Promise<void> {
  const res = await adminFetch(`/api/admin/registrations/${encodeURIComponent(trackingCode)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, adminNote }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update status');
  }
}

export async function deleteRegistrationRecord(
  trackingCode: string
): Promise<{ deletedCode: string; wasApproved: boolean }> {
  const res = await adminFetch(`/api/admin/registrations/${encodeURIComponent(trackingCode)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete registration');
  }
  const data = await res.json();
  return {
    deletedCode: String(data.deletedCode ?? trackingCode),
    wasApproved: Boolean(data.wasApproved),
  };
}

export async function batchManageRegistrations(
  codes: string[],
  action: 'approve' | 'reject' | 'delete',
  adminNote = ''
): Promise<{ affectedCodes: string[]; approvedDelta: number }> {
  const res = await adminFetch('/api/admin/registrations/batch', {
    method: 'POST',
    body: JSON.stringify({ codes, action, adminNote }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to perform batch operation');
  }
  const data = await res.json();
  return {
    affectedCodes: Array.isArray(data.affectedCodes) ? data.affectedCodes : [],
    approvedDelta: Number(data.approvedDelta ?? 0),
  };
}

export async function resetAdminDataOnly(): Promise<DelegationStats> {
  const res = await adminFetch('/api/admin/reset-data', {
    method: 'POST',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to reset admin data');
  }
  const data = await res.json();
  return (data.stats ?? DEFAULT_STATS) as DelegationStats;
}

export async function seedDelegationDefaults(): Promise<void> {
  const res = await adminFetch('/api/admin/seed', {
    method: 'POST',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to seed defaults');
  }
}
