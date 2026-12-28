import {
  DEFAULT_SETTINGS,
  DEFAULT_SITE_IMAGES,
  DEFAULT_STATS,
  type ActivityCategory,
  type ApplicationStatus,
  type DelegationSettings,
  type DelegationStats,
  type Language,
  type OpinionsSummary,
  type PortalActivityRecord,
  type PortalNewsRecord,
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
const sessionExpiredListeners = new Set<() => void>();

export type ApiError = Error & {
  status?: number;
  code?: string;
};

function createApiError(message: string, status: number, code?: string): ApiError {
  const error = new Error(message) as ApiError;
  error.status = status;
  if (typeof code === 'string' && code) {
    error.code = code;
  }
  return error;
}

export function onAdminSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

function clearExpiredAdminSession(): void {
  adminSessionToken = null;
  adminSessionUser = null;
  sessionExpiredListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber errors during session cleanup
    }
  });
}

export function isUnauthorizedError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null) {
    if ('status' in err && Number((err as { status?: unknown }).status) === 401) {
      return true;
    }
    if ('message' in err && typeof (err as { message?: unknown }).message === 'string') {
      const msg = (err as { message: string }).message;
      return /unauthorized|invalid or expired session|must be signed in/i.test(msg);
    }
  }
  return false;
}

export function getAdminSessionUser(): string | null {
  return adminSessionToken ? adminSessionUser : null;
}

const DEFAULT_FETCH_TIMEOUT_MS = 15_000;

async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS
): Promise<Response> {
  if (init.signal) {
    return fetch(input, init);
  }
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw createApiError('Request timed out. Please check your connection and try again.', 504, 'TIMEOUT');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function fetchAdminSetupStatus(): Promise<{ requiresInitialSetup: boolean }> {
  try {
    const res = await fetchWithTimeout('/api/admin/setup-status', { cache: 'no-store' });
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
  const res = await fetchWithTimeout('/api/admin/setup-password', {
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
    throw createApiError(
      err.error || 'Unable to set admin password',
      res.status,
      typeof err.code === 'string' ? err.code : undefined
    );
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
  const res = await fetchWithTimeout('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Invalid username or password', res.status);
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
    await fetchWithTimeout('/api/admin/logout', {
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
    throw createApiError(err.error || 'Failed to update password', res.status);
  }
}

export interface AdminAccountSummary {
  username: string;
  role: string;
  updatedAtMs: number;
}

export async function fetchAdminAccounts(): Promise<AdminAccountSummary[]> {
  const res = await adminFetch('/api/admin/accounts');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to load admin accounts', res.status);
  }
  const data = await res.json();
  return Array.isArray(data.accounts) ? (data.accounts as AdminAccountSummary[]) : [];
}

export async function createAdminAccount(
  username: string,
  password: string,
  confirmPassword: string
): Promise<AdminAccountSummary> {
  const res = await adminFetch('/api/admin/accounts', {
    method: 'POST',
    body: JSON.stringify({ username: username.trim(), password, confirmPassword }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(
      err.error || 'Unable to create admin account',
      res.status,
      typeof err.code === 'string' ? err.code : undefined
    );
  }
  const data = await res.json();
  return data.account as AdminAccountSummary;
}

export async function deleteAdminAccount(username: string): Promise<void> {
  const res = await adminFetch(`/api/admin/accounts/${encodeURIComponent(username)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(
      err.error || 'Unable to delete admin account',
      res.status,
      typeof err.code === 'string' ? err.code : undefined
    );
  }
}

export type AdminCollectionKey =
  | 'planned_activities'
  | 'tech_sheets'
  | 'authority_notices'
  | 'camps'
  | 'attendance_sessions'
  | 'financial_ledger'
  | 'literary_report'
  | 'board_members'
  | 'partners';

export async function fetchAllAdminCollections(): Promise<Record<string, unknown>> {
  const res = await adminFetch('/api/admin/collections');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to load admin collections', res.status);
  }
  const data = await res.json();
  return data?.collections && typeof data.collections === 'object'
    ? (data.collections as Record<string, unknown>)
    : {};
}

export async function fetchAdminCollection<T>(
  key: AdminCollectionKey
): Promise<{ data: T | null; updatedAtMs: number | null }> {
  const res = await adminFetch(`/api/admin/collections/${encodeURIComponent(key)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to load collection', res.status);
  }
  const json = await res.json();
  return {
    data: (json?.data ?? null) as T | null,
    updatedAtMs: typeof json?.updatedAtMs === 'number' ? json.updatedAtMs : null,
  };
}

export async function saveAdminCollection<T>(
  key: AdminCollectionKey,
  data: T
): Promise<{ updatedAtMs: number }> {
  const res = await adminFetch(`/api/admin/collections/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body: JSON.stringify({ data }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to save collection', res.status);
  }
  const json = await res.json();
  return { updatedAtMs: Number(json?.updatedAtMs ?? Date.now()) };
}

async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (adminSessionToken) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${adminSessionToken}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetchWithTimeout(input, { ...init, headers, cache: 'no-store' });
    if (res.status === 401) {
      clearExpiredAdminSession();
    }
    return res;
  }
  const { authFetch } = await import('./firebase');
  const res = await authFetch(input, { ...init, cache: 'no-store' });
  if (res.status === 401) {
    clearExpiredAdminSession();
  }
  return res;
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
  portalActivities: PortalActivityRecord[];
  portalNews: PortalNewsRecord[];
}> {
  try {
    const res = await fetchWithTimeout('/api/public/bootstrap');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return {
      stats: data.stats ?? DEFAULT_STATS,
      settings: data.settings ?? DEFAULT_SETTINGS,
      siteImages: data.siteImages ?? DEFAULT_SITE_IMAGES,
      opinionsSummary: data.opinionsSummary ?? { opinions: [], averageRating: 0, totalCount: 0 },
      portalActivities: Array.isArray(data.portalActivities) ? data.portalActivities : [],
      portalNews: Array.isArray(data.portalNews) ? data.portalNews : [],
    };
  } catch (error) {
    console.warn('Using default bootstrap fallback:', error);
    return {
      stats: DEFAULT_STATS,
      settings: DEFAULT_SETTINGS,
      siteImages: DEFAULT_SITE_IMAGES,
      opinionsSummary: { opinions: [], averageRating: 0, totalCount: 0 },
      portalActivities: [],
      portalNews: [],
    };
  }
}

export async function fetchPublicOpinions(): Promise<OpinionsSummary> {
  try {
    const res = await fetchWithTimeout('/api/opinions');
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
  const res = await fetchWithTimeout('/api/opinions', {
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
    throw createApiError(err.error || 'Unable to delete opinion', res.status);
  }
}

export interface PortalActivityPayload {
  titleAr: string;
  titleFr?: string;
  descriptionAr: string;
  descriptionFr?: string;
  category: ActivityCategory;
  date?: string;
  locationAr?: string;
  locationFr?: string;
  imageUrl?: string;
  participantsCount?: number;
}

export async function fetchAdminPortalActivities(): Promise<PortalActivityRecord[]> {
  const res = await adminFetch('/api/admin/portal-activities');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to load activities', res.status);
  }
  const data = await res.json();
  return Array.isArray(data.activities) ? (data.activities as PortalActivityRecord[]) : [];
}

export async function createPortalActivity(
  payload: PortalActivityPayload
): Promise<PortalActivityRecord> {
  const res = await adminFetch('/api/admin/portal-activities', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to create activity', res.status);
  }
  const data = await res.json();
  return data.record as PortalActivityRecord;
}

export async function updatePortalActivity(
  id: number,
  payload: PortalActivityPayload
): Promise<PortalActivityRecord> {
  const res = await adminFetch(`/api/admin/portal-activities/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to update activity', res.status);
  }
  const data = await res.json();
  return data.record as PortalActivityRecord;
}

export async function deletePortalActivity(id: number): Promise<void> {
  const res = await adminFetch(`/api/admin/portal-activities/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to delete activity', res.status);
  }
}

export interface PortalNewsPayload {
  tagAr?: string;
  tagFr?: string;
  titleAr: string;
  titleFr?: string;
  summaryAr: string;
  summaryFr?: string;
  dateLabel?: string;
  imageUrl?: string;
  isCta?: boolean;
  isPublished?: boolean;
}

export async function fetchAdminNews(): Promise<PortalNewsRecord[]> {
  const res = await adminFetch('/api/admin/news');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to load news', res.status);
  }
  const data = await res.json();
  return Array.isArray(data.news) ? (data.news as PortalNewsRecord[]) : [];
}

export async function createPortalNews(payload: PortalNewsPayload): Promise<PortalNewsRecord> {
  const res = await adminFetch('/api/admin/news', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to create news item', res.status);
  }
  const data = await res.json();
  return data.record as PortalNewsRecord;
}

export async function updatePortalNews(
  id: number,
  payload: PortalNewsPayload
): Promise<PortalNewsRecord> {
  const res = await adminFetch(`/api/admin/news/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to update news item', res.status);
  }
  const data = await res.json();
  return data.record as PortalNewsRecord;
}

export async function deletePortalNews(id: number): Promise<void> {
  const res = await adminFetch(`/api/admin/news/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw createApiError(err.error || 'Unable to delete news item', res.status);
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
    throw createApiError(err.error || 'Failed to save stats', res.status);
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
    throw createApiError(err.error || 'Failed to save settings', res.status);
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
    throw createApiError(err.error || 'Failed to save image', res.status);
  }
}

export async function submitRegistration(input: RegistrationPayload): Promise<TrackingStatusRecord> {
  const res = await fetchWithTimeout('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }, 20_000);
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
  const res = await fetchWithTimeout(`/api/tracking/${encodeURIComponent(code)}`);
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
    throw createApiError(err.error || 'Failed to load registrations', res.status);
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
    throw createApiError(err.error || 'Failed to update status', res.status);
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
    throw createApiError(err.error || 'Failed to delete registration', res.status);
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
    throw createApiError(err.error || 'Failed to perform batch operation', res.status);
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
    throw createApiError(err.error || 'Failed to reset admin data', res.status);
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
    throw createApiError(err.error || 'Failed to seed defaults', res.status);
  }
}
