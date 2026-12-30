import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { getDbErrorCode, pingDatabase } from './src/db/index.ts';
import {
  applyMemberAccountAction,
  batchUpdateRegistrationsByCodes,
  claimInitialAdminCredential,
  createMemberSignupRequest,
  deleteAdminCredentialIfNotLast,
  deleteMemberContentById,
  deleteMemberCredential,
  deleteOpinionById,
  deletePortalActivityById,
  deletePortalNewsById,
  deleteRegistrationByCode,
  findTrackingStatusByCode,
  getAdminCollection,
  getAdminCredentialByUsername,
  getMemberCredentialByTrackingCode,
  getMemberCredentialByUsername,
  getPublicSettings,
  getPublicSiteImages,
  getPublicStats,
  getRegistrationByTrackingCodeFull,
  hasAnyAdminCredential,
  insertMemberContent,
  insertPortalActivity,
  insertPortalNews,
  insertPublicOpinion,
  insertRegistrationRecord,
  isValidAdminCollectionKey,
  listAdminCredentials,
  listAllAdminCollections,
  listAllRegistrations,
  listMemberAccountSummaries,
  listMemberContent,
  listPortalActivities,
  listPortalNews,
  listPublicOpinions,
  requestMemberPasswordReset,
  resetAdminDataPreservingSettingsAndMedia,
  updateMemberContentById,
  updateMemberOwnPassword,
  updateMemberOwnProfile,
  updatePortalActivityById,
  updatePortalNewsById,
  updateRegistrationStatusByCode,
  upsertAdminCollection,
  upsertAdminCredential,
  upsertDelegationSettings,
  upsertDelegationStats,
  upsertMemberCredential,
  upsertSiteImage,
  upsertUserAccount,
  type MemberAccountAdminAction,
} from './src/db/queries.ts';
import {
  clearFailedLogins,
  createAdminSessionToken,
  createMemberSessionToken,
  hashPassword,
  isLoginRateLimited,
  normalizeAdminUsername,
  recordFailedLogin,
  revokeAdminSessionToken,
  stripInvisibleMarks,
  verifyPassword,
} from './src/lib/adminAuth.ts';
import { requireAdmin, requireMember, type AuthRequest } from './src/middleware/auth.ts';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SITE_IMAGES,
  DEFAULT_STATS,
  type ActivityCategory,
  type ApplicationStatus,
  type MemberContentKind,
  type RegistrationPayload,
} from './src/types/scout.ts';
import { validateInitialPasswordSetup } from './src/utils/adminSetup.ts';
import { validateOpinionSubmission } from './src/utils/opinions.ts';
import {
  generateTrackingCode,
  isValidTrackingCode,
  maskDisplayName,
  normalizeTrackingCode,
  sanitizeRegistrationForFirestore,
  validateRegistrationInput,
} from './src/utils/validation.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

// Non-blocking async gzip response compression for larger JSON payloads
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
  if (!acceptEncoding.includes('gzip')) {
    next();
    return;
  }
  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    let serialized = '';
    try {
      serialized = JSON.stringify(body);
    } catch {
      return origJson(body);
    }
    if (!serialized || serialized.length < 1536) {
      return origJson(body);
    }
    zlib.gzip(Buffer.from(serialized, 'utf8'), (err, compressed) => {
      if (res.headersSent) return;
      if (err) {
        res.removeHeader('Content-Encoding');
        origJson(body);
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.removeHeader('Content-Length');
      res.send(compressed);
    });
    return res;
  }) as typeof res.json;
  next();
});

// Cache static binary image/video assets only (never JS/CSS/HTML modules)
app.use(['/assets', '/src/assets'], (req, res, next) => {
  if (/\.(?:jpg|jpeg|png|webp|gif|svg|ico|mp4|webm|woff2)$/i.test(req.path)) {
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
  }
  next();
});

// Ensure admin and member private responses are never cached by browsers, proxies, or service workers
app.use(['/api/admin', '/api/member'], (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  next();
});

app.use(express.json({ limit: '4mb' }));

// Health / DB readiness check
app.get('/api/health', async (_req, res) => {
  const ok = await pingDatabase();
  if (!ok) {
    res.status(503).json({ status: 'degraded', db: 'unreachable' });
    return;
  }
  res.json({ status: 'ok', db: 'up' });
});

// Public bootstrap: stats, settings, hero image, visitor opinions, activities, and published news
app.get('/api/public/bootstrap', async (_req, res) => {
  try {
    const [stats, settings, siteImages, opinionsSummary, portalActivities, portalNews] = await Promise.all([
      getPublicStats(),
      getPublicSettings(),
      getPublicSiteImages(),
      listPublicOpinions(15).catch(() => ({ opinions: [], averageRating: 0, totalCount: 0 })),
      listPortalActivities(40).catch(() => []),
      listPortalNews({ publishedOnly: true, limitCount: 24 }).catch(() => []),
    ]);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json({ stats, settings, siteImages, opinionsSummary, portalActivities, portalNews });
  } catch (error) {
    console.error('Bootstrap fetch failed, serving defaults:', error);
    res.json({
      stats: DEFAULT_STATS,
      settings: DEFAULT_SETTINGS,
      siteImages: DEFAULT_SITE_IMAGES,
      opinionsSummary: { opinions: [], averageRating: 0, totalCount: 0 },
      portalActivities: [],
      portalNews: [],
    });
  }
});

function pruneRateLimitMap(
  map: Map<string, { count: number; resetAt: number }>,
  now: number
): void {
  if (map.size < 200) return;
  for (const [key, val] of map.entries()) {
    if (now > val.resetAt) map.delete(key);
  }
}

function isSafeSocialUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const opinionSubmitHits = new Map<string, { count: number; resetAt: number }>();

function isOpinionRateLimited(ipKey: string): boolean {
  const now = Date.now();
  pruneRateLimitMap(opinionSubmitHits, now);
  const entry = opinionSubmitHits.get(ipKey);
  if (!entry || now > entry.resetAt) {
    opinionSubmitHits.set(ipKey, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 12;
}

app.get('/api/opinions', async (_req, res) => {
  try {
    const summary = await listPublicOpinions(30);
    res.json(summary);
  } catch (error) {
    console.error('Fetch opinions failed:', error);
    res.json({ opinions: [], averageRating: 0, totalCount: 0 });
  }
});

app.post('/api/opinions', async (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedStr = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ipKey = String(forwardedStr || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
  if (isOpinionRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many submissions. Please try again later.' });
    return;
  }

  const check = validateOpinionSubmission(req.body ?? {}, req.body?.lang === 'fr' ? 'fr' : 'ar');
  if (!check.ok) {
    res.status(400).json({ error: 'error' in check ? check.error : 'Invalid opinion input.' });
    return;
  }

  try {
    const record = await insertPublicOpinion(check.data);
    const summary = await listPublicOpinions(30).catch(() => ({
      opinions: [record],
      averageRating: record.rating,
      totalCount: 1,
    }));
    res.status(201).json({ record, summary });
  } catch (error) {
    console.error('Insert opinion failed:', error);
    res.status(500).json({ error: 'Unable to save opinion.' });
  }
});

// Public registration submission
app.post('/api/registrations', async (req, res) => {
  try {
    const body = (req.body ?? {}) as RegistrationPayload;
    const validation = validateRegistrationInput(body, 'ar');
    if (Object.keys(validation).length > 0) {
      res.status(400).json({ error: 'Invalid registration data.', fields: validation });
      return;
    }

    const clean = sanitizeRegistrationForFirestore(body);
    const displayName = maskDisplayName(clean.fullName);

    let created = null;
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const trackingCode = generateTrackingCode(2026);
      try {
        created = await insertRegistrationRecord(trackingCode, displayName, clean);
        break;
      } catch (err) {
        lastError = err;
        if (getDbErrorCode(err) === '23505') {
          continue;
        }
        throw err;
      }
    }
    if (!created) {
      throw lastError ?? new Error('Unable to generate unique tracking code.');
    }
    res.status(201).json({ record: created });
  } catch (error) {
    console.error('Registration submission failed:', error);
    res.status(500).json({ error: 'Unable to submit registration.' });
  }
});

// Public tracking lookup protected by high-entropy code and per-IP rate limiting
const trackingLookupHits = new Map<string, { count: number; resetAt: number }>();

function isTrackingRateLimited(ipKey: string): boolean {
  const now = Date.now();
  pruneRateLimitMap(trackingLookupHits, now);
  const entry = trackingLookupHits.get(ipKey);
  if (!entry || now > entry.resetAt) {
    trackingLookupHits.set(ipKey, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 45;
}

app.get('/api/tracking/:code', async (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedStr = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ipKey = String(forwardedStr || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
  if (isTrackingRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many tracking requests. Please try again later.' });
    return;
  }
  try {
    const code = normalizeTrackingCode(String(req.params.code || ''));
    if (!isValidTrackingCode(code)) {
      res.status(400).json({ error: 'Invalid tracking code format.' });
      return;
    }
    const found = await findTrackingStatusByCode(code);
    if (!found) {
      res.status(404).json({ error: 'Registration not found.' });
      return;
    }
    res.json({ record: found });
  } catch (error) {
    console.error('Tracking lookup failed:', error);
    res.status(500).json({ error: 'Unable to look up tracking status.' });
  }
});

function isEnvBootstrapConfigured(): boolean {
  return stripInvisibleMarks(String(process.env['ADMIN_BOOTSTRAP_PASSWORD'] ?? '')).length >= 6;
}

// Check whether one-time initial admin password setup is still unclaimed
app.get('/api/admin/setup-status', async (_req, res) => {
  try {
    if (isEnvBootstrapConfigured()) {
      res.json({ requiresInitialSetup: false });
      return;
    }
    const anyConfigured = await hasAnyAdminCredential();
    res.json({ requiresInitialSetup: !anyConfigured });
  } catch (error) {
    console.error('Admin setup status check failed:', error);
    res.status(500).json({ error: 'Unable to check admin setup status.' });
  }
});

// One-time initial admin password setup — locks permanently once stored in DB
app.post('/api/admin/setup-password', async (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedStr = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ipKey = String(forwardedStr || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();

  if (isLoginRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many attempts. Please try again later.' });
    return;
  }

  if (isEnvBootstrapConfigured()) {
    res.status(409).json({
      error: 'Admin password has already been configured.',
      code: 'ADMIN_ALREADY_CONFIGURED',
    });
    return;
  }

  const validation = validateInitialPasswordSetup({
    username: req.body?.username,
    password: req.body?.password,
    confirmPassword: req.body?.confirmPassword,
  });

  if (!validation.ok) {
    res.status(400).json({
      error: 'Invalid setup details.',
      code: validation.errorCode,
    });
    return;
  }

  try {
    const passwordHash = hashPassword(validation.password);
    const result = await claimInitialAdminCredential(validation.username, passwordHash);
    if (!result.claimed) {
      res.status(409).json({
        error: 'Admin password has already been configured.',
        code: 'ADMIN_ALREADY_CONFIGURED',
      });
      return;
    }

    clearFailedLogins(ipKey);
    const token = createAdminSessionToken(result.account.username);
    res.status(201).json({
      token,
      admin: { username: result.account.username, role: result.account.role },
    });
  } catch (error) {
    console.error('Initial admin setup failed:', error);
    res.status(500).json({ error: 'Unable to save admin password.' });
  }
});

// Admin login with PostgreSQL-stored scrypt-hashed username/password
app.post('/api/admin/login', async (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedStr = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ipKey = String(forwardedStr || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();

  if (isLoginRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many login attempts. Please try again later.' });
    return;
  }

  const username = normalizeAdminUsername(req.body?.username);
  const password = stripInvisibleMarks(String(req.body?.password ?? ''));

  if (!username || !password || username.length > 60 || password.length > 128) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  try {
    const account = await getAdminCredentialByUsername(username);
    if (!account) {
      const anyConfigured = await hasAnyAdminCredential();
      if (!anyConfigured) {
        res.status(503).json({
          error: 'Admin account is not initialized on this server.',
          code: 'ADMIN_NOT_CONFIGURED',
        });
        return;
      }
      recordFailedLogin(ipKey);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    if (!verifyPassword(password, account.passwordHash)) {
      recordFailedLogin(ipKey);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    clearFailedLogins(ipKey);
    const token = createAdminSessionToken(account.username);
    res.json({
      token,
      admin: { username: account.username, role: account.role },
    });
  } catch (error) {
    console.error('Admin login failed:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.get('/api/admin/session', requireAdmin, (req: AuthRequest, res) => {
  const username = req.adminSession?.sub || req.user?.email || 'admin';
  res.json({ authenticated: true, admin: { username, role: 'admin' } });
});

app.post('/api/admin/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    revokeAdminSessionToken(authHeader.slice('Bearer '.length).trim());
  }
  res.json({ ok: true });
});

app.post('/api/admin/change-password', requireAdmin, async (req: AuthRequest, res) => {
  const username = req.adminSession?.sub;
  if (!username) {
    res.status(400).json({ error: 'Password change is available for database admin accounts.' });
    return;
  }
  const currentPassword = stripInvisibleMarks(String(req.body?.currentPassword ?? ''));
  const newPassword = stripInvisibleMarks(String(req.body?.newPassword ?? ''));
  if (!currentPassword || newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  try {
    const account = await getAdminCredentialByUsername(username);
    if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const nextHash = hashPassword(newPassword);
    await upsertAdminCredential(username, nextHash);
    res.json({ ok: true });
  } catch (error) {
    console.error('Admin password change failed:', error);
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

// Authenticated multi-admin account management
app.get('/api/admin/accounts', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const accounts = await listAdminCredentials();
    res.json({ accounts });
  } catch (error) {
    console.error('Admin list accounts failed:', error);
    res.status(500).json({ error: 'Unable to load admin accounts.' });
  }
});

app.post('/api/admin/accounts', requireAdmin, async (req: AuthRequest, res) => {
  const validation = validateInitialPasswordSetup({
    username: req.body?.username,
    password: req.body?.password,
    confirmPassword: req.body?.confirmPassword,
  });
  if (!validation.ok) {
    res.status(400).json({
      error: 'Invalid admin account details.',
      code: validation.errorCode,
    });
    return;
  }
  try {
    const existing = await getAdminCredentialByUsername(validation.username);
    if (existing) {
      res.status(409).json({
        error: 'An admin account with this username already exists.',
        code: 'ACCOUNT_EXISTS',
      });
      return;
    }
    const created = await upsertAdminCredential(
      validation.username,
      hashPassword(validation.password)
    );
    res.status(201).json({
      account: {
        username: created.username,
        role: created.role,
        updatedAtMs: created.updatedAt.getTime(),
      },
    });
  } catch (error) {
    console.error('Admin create account failed:', error);
    res.status(500).json({ error: 'Unable to create admin account.' });
  }
});

app.delete('/api/admin/accounts/:username', requireAdmin, async (req: AuthRequest, res) => {
  const username = normalizeAdminUsername(String(req.params.username || ''));
  if (!username) {
    res.status(400).json({ error: 'Invalid username.' });
    return;
  }
  try {
    const result = await deleteAdminCredentialIfNotLast(username);
    if (result === 'not_found') {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }
    if (result === 'last_admin') {
      res.status(400).json({
        error: 'Cannot delete the last remaining admin account.',
        code: 'LAST_ADMIN',
      });
      return;
    }
    res.json({ ok: true, deletedUsername: username });
  } catch (error) {
    console.error('Admin delete account failed:', error);
    res.status(500).json({ error: 'Unable to delete admin account.' });
  }
});

// Persistent Admin Collections (PostgreSQL-backed storage for all Admin tabs)
app.get('/api/admin/collections', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const collections = await listAllAdminCollections();
    res.json({ collections });
  } catch (error) {
    console.error('Admin list collections failed:', error);
    res.status(500).json({ error: 'Unable to load admin collections.' });
  }
});

app.get('/api/admin/collections/:key', requireAdmin, async (req: AuthRequest, res) => {
  const key = String(req.params.key || '').trim();
  if (!isValidAdminCollectionKey(key)) {
    res.status(400).json({ error: 'Invalid collection key.' });
    return;
  }
  try {
    const result = await getAdminCollection(key);
    res.json({ key, data: result.data, updatedAtMs: result.updatedAtMs });
  } catch (error) {
    console.error(`Admin get collection ${key} failed:`, error);
    res.status(500).json({ error: 'Unable to load collection data.' });
  }
});

app.put('/api/admin/collections/:key', requireAdmin, async (req: AuthRequest, res) => {
  const key = String(req.params.key || '').trim();
  if (!isValidAdminCollectionKey(key)) {
    res.status(400).json({ error: 'Invalid collection key.' });
    return;
  }
  if (!req.body || !Object.prototype.hasOwnProperty.call(req.body, 'data')) {
    res.status(400).json({ error: 'Missing data payload.' });
    return;
  }
  try {
    const saved = await upsertAdminCollection(key, req.body.data);
    res.json({ ok: true, key: saved.key, updatedAtMs: saved.updatedAtMs });
  } catch (error) {
    console.error(`Admin save collection ${key} failed:`, error);
    const msg = error instanceof Error ? error.message : 'Unable to save collection data.';
    res.status(msg.includes('maximum allowed size') ? 413 : 500).json({ error: msg });
  }
});

// Admin endpoints (PostgreSQL admin session token or verified Firebase admin token required)
app.get('/api/admin/registrations', requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (req.user) {
      await upsertUserAccount(req.user.uid, req.user.email ?? '', 'admin').catch(() => undefined);
    }
    const records = await listAllRegistrations();
    res.json({ registrations: records });
  } catch (error) {
    console.error('Admin list registrations failed:', error);
    res.status(500).json({ error: 'Unable to load registrations.' });
  }
});

app.patch('/api/admin/registrations/:code', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const code = normalizeTrackingCode(String(req.params.code || ''));
    const status = String(req.body?.status ?? '') as ApplicationStatus;
    const adminNote = String(req.body?.adminNote ?? '');

    if (!isValidTrackingCode(code)) {
      res.status(400).json({ error: 'Invalid tracking code.' });
      return;
    }
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }

    const updated = await updateRegistrationStatusByCode(code, status, adminNote);
    if (!updated) {
      res.status(404).json({ error: 'Registration not found.' });
      return;
    }
    res.json({ record: updated });
  } catch (error) {
    console.error('Admin update status failed:', error);
    res.status(500).json({ error: 'Unable to update registration status.' });
  }
});

app.delete('/api/admin/registrations/:code', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const code = normalizeTrackingCode(String(req.params.code || ''));
    if (!isValidTrackingCode(code)) {
      res.status(400).json({ error: 'Invalid tracking code.' });
      return;
    }

    const deleted = await deleteRegistrationByCode(code);
    if (!deleted) {
      res.status(404).json({ error: 'Registration not found.' });
      return;
    }

    res.json({
      ok: true,
      deletedCode: deleted.trackingCode,
      wasApproved: deleted.status === 'approved',
    });
  } catch (error) {
    console.error('Admin delete registration failed:', error);
    res.status(500).json({ error: 'Unable to delete registration.' });
  }
});

app.post('/api/admin/reset-data', requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (req.user) {
      await upsertUserAccount(req.user.uid, req.user.email ?? '', 'admin').catch(() => undefined);
    }
    const stats = await resetAdminDataPreservingSettingsAndMedia();
    res.json({ ok: true, stats });
  } catch (error) {
    console.error('Admin reset data failed:', error);
    res.status(500).json({ error: 'Unable to reset admin data.' });
  }
});

app.post('/api/admin/registrations/batch', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawCodes = Array.isArray(req.body?.codes) ? req.body.codes : [];
    const action = String(req.body?.action ?? '');
    const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote : '';

    if (!['approve', 'reject', 'delete'].includes(action)) {
      res.status(400).json({ error: 'Invalid batch action.' });
      return;
    }

    const validCodes: string[] = [];
    for (const raw of rawCodes.slice(0, 100)) {
      const normalized = normalizeTrackingCode(String(raw ?? ''));
      if (isValidTrackingCode(normalized) && !validCodes.includes(normalized)) {
        validCodes.push(normalized);
      }
    }

    if (validCodes.length === 0) {
      res.status(400).json({ error: 'At least one valid tracking code is required.' });
      return;
    }

    const result = await batchUpdateRegistrationsByCodes(
      validCodes,
      action as 'approve' | 'reject' | 'delete',
      adminNote
    );
    res.json({
      ok: true,
      affectedCodes: result.affectedCodes,
      approvedDelta: result.approvedDelta,
    });
  } catch (error) {
    console.error('Admin batch registration update failed:', error);
    res.status(500).json({ error: 'Unable to perform batch operation.' });
  }
});

app.put('/api/admin/stats', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const membersCount = Number(req.body?.membersCount ?? DEFAULT_STATS.membersCount);
    const activitiesCount = Number(req.body?.activitiesCount ?? DEFAULT_STATS.activitiesCount);
    const campsCount = Number(req.body?.campsCount ?? DEFAULT_STATS.campsCount);
    const troopsCount = Number(req.body?.troopsCount ?? DEFAULT_STATS.troopsCount);
    const seasonYear = String(req.body?.seasonYear ?? DEFAULT_STATS.seasonYear).trim();

    if (
      !Number.isFinite(membersCount) || membersCount < 0 || membersCount > 1_000_000 ||
      !Number.isFinite(activitiesCount) || activitiesCount < 0 || activitiesCount > 100_000 ||
      !Number.isFinite(campsCount) || campsCount < 0 || campsCount > 100_000 ||
      !Number.isFinite(troopsCount) || troopsCount < 0 || troopsCount > 10_000 ||
      !/^[0-9]{4}(-[0-9]{4})?$/.test(seasonYear)
    ) {
      res.status(400).json({ error: 'Invalid statistics values.' });
      return;
    }

    const stats = await upsertDelegationStats({
      membersCount: Math.round(membersCount),
      activitiesCount: Math.round(activitiesCount),
      campsCount: Math.round(campsCount),
      troopsCount: Math.round(troopsCount),
      seasonYear,
    });
    res.json({ stats });
  } catch (error) {
    console.error('Admin save stats failed:', error);
    res.status(500).json({ error: 'Unable to save statistics.' });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const facebookUrl = String(req.body?.facebookUrl ?? DEFAULT_SETTINGS.facebookUrl);
    const instagramUrl = String(req.body?.instagramUrl ?? DEFAULT_SETTINGS.instagramUrl);
    if (!isSafeSocialUrl(facebookUrl) || !isSafeSocialUrl(instagramUrl)) {
      res.status(400).json({ error: 'Invalid social URL scheme. Use https:// or http://.' });
      return;
    }
    const settings = await upsertDelegationSettings({
      phone: String(req.body?.phone ?? DEFAULT_SETTINGS.phone),
      whatsapp: String(req.body?.whatsapp ?? DEFAULT_SETTINGS.whatsapp),
      email: String(req.body?.email ?? DEFAULT_SETTINGS.email),
      facebookUrl,
      instagramUrl,
      addressAr: String(req.body?.addressAr ?? DEFAULT_SETTINGS.addressAr),
      addressFr: String(req.body?.addressFr ?? DEFAULT_SETTINGS.addressFr),
    });
    res.json({ settings });
  } catch (error) {
    console.error('Admin save settings failed:', error);
    res.status(500).json({ error: 'Unable to save settings.' });
  }
});

app.put('/api/admin/media', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawSlot = req.body?.slot;
    if (rawSlot !== 'hero' && rawSlot !== 'about') {
      res.status(400).json({ error: 'Invalid media slot.' });
      return;
    }
    const imageUrl = String(req.body?.imageUrl ?? '');
    const saved = await upsertSiteImage(rawSlot, imageUrl);
    res.json({ slot: rawSlot, imageUrl: saved });
  } catch (error) {
    console.error('Admin save media failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to save image.';
    res.status(msg.includes('Invalid image') ? 400 : 500).json({ error: msg });
  }
});

app.delete('/api/admin/opinions/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid opinion ID.' });
    return;
  }
  try {
    const deletedId = await deleteOpinionById(id);
    if (!deletedId) {
      res.status(404).json({ error: 'Opinion not found.' });
      return;
    }
    res.json({ ok: true, deletedId });
  } catch (error) {
    console.error('Delete opinion failed:', error);
    res.status(500).json({ error: 'Unable to delete opinion.' });
  }
});

// ================= Portal Public Activities & Photo Gallery (Admin CRUD) =================
const ALLOWED_ACTIVITY_CATEGORIES = new Set<ActivityCategory>([
  'camp',
  'community',
  'training',
  'cultural',
]);

app.get('/api/portal/activities', async (_req, res) => {
  try {
    const activities = await listPortalActivities(60);
    res.json({ activities });
  } catch (error) {
    console.error('Fetch portal activities failed:', error);
    res.json({ activities: [] });
  }
});

app.get('/api/admin/portal-activities', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const activities = await listPortalActivities(100);
    res.json({ activities });
  } catch (error) {
    console.error('Admin list portal activities failed:', error);
    res.status(500).json({ error: 'Unable to load activities.' });
  }
});

app.post('/api/admin/portal-activities', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const titleAr = String(req.body?.titleAr ?? '').trim();
    const descriptionAr = String(req.body?.descriptionAr ?? '').trim();
    const rawCat = String(req.body?.category ?? 'camp') as ActivityCategory;
    if (titleAr.length < 2 || descriptionAr.length < 4) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }
    if (!ALLOWED_ACTIVITY_CATEGORIES.has(rawCat)) {
      res.status(400).json({ error: 'Invalid activity category.' });
      return;
    }
    const record = await insertPortalActivity({
      titleAr,
      titleFr: String(req.body?.titleFr ?? ''),
      descriptionAr,
      descriptionFr: String(req.body?.descriptionFr ?? ''),
      category: rawCat,
      date: String(req.body?.date ?? ''),
      locationAr: String(req.body?.locationAr ?? ''),
      locationFr: String(req.body?.locationFr ?? ''),
      imageUrl: req.body?.imageUrl ? String(req.body.imageUrl) : null,
      participantsCount: Number(req.body?.participantsCount ?? 0),
    });
    res.status(201).json({ record });
  } catch (error) {
    console.error('Admin create portal activity failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to create activity.';
    res.status(msg.includes('Invalid image') ? 400 : 500).json({ error: msg });
  }
});

app.put('/api/admin/portal-activities/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid activity ID.' });
    return;
  }
  try {
    const titleAr = String(req.body?.titleAr ?? '').trim();
    const descriptionAr = String(req.body?.descriptionAr ?? '').trim();
    const rawCat = String(req.body?.category ?? 'camp') as ActivityCategory;
    if (titleAr.length < 2 || descriptionAr.length < 4) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }
    if (!ALLOWED_ACTIVITY_CATEGORIES.has(rawCat)) {
      res.status(400).json({ error: 'Invalid activity category.' });
      return;
    }
    const record = await updatePortalActivityById(id, {
      titleAr,
      titleFr: String(req.body?.titleFr ?? ''),
      descriptionAr,
      descriptionFr: String(req.body?.descriptionFr ?? ''),
      category: rawCat,
      date: String(req.body?.date ?? ''),
      locationAr: String(req.body?.locationAr ?? ''),
      locationFr: String(req.body?.locationFr ?? ''),
      imageUrl: req.body?.imageUrl ? String(req.body.imageUrl) : null,
      participantsCount: Number(req.body?.participantsCount ?? 0),
    });
    if (!record) {
      res.status(404).json({ error: 'Activity not found.' });
      return;
    }
    res.json({ record });
  } catch (error) {
    console.error('Admin update portal activity failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to update activity.';
    res.status(msg.includes('Invalid image') ? 400 : 500).json({ error: msg });
  }
});

app.delete('/api/admin/portal-activities/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid activity ID.' });
    return;
  }
  try {
    const deletedId = await deletePortalActivityById(id);
    if (!deletedId) {
      res.status(404).json({ error: 'Activity not found.' });
      return;
    }
    res.json({ ok: true, deletedId });
  } catch (error) {
    console.error('Admin delete portal activity failed:', error);
    res.status(500).json({ error: 'Unable to delete activity.' });
  }
});

// ================= Portal News & Announcements (Admin CRUD) =================
app.get('/api/portal/news', async (_req, res) => {
  try {
    const news = await listPortalNews({ publishedOnly: true, limitCount: 30 });
    res.json({ news });
  } catch (error) {
    console.error('Fetch portal news failed:', error);
    res.json({ news: [] });
  }
});

app.get('/api/admin/news', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const news = await listPortalNews({ publishedOnly: false, limitCount: 100 });
    res.json({ news });
  } catch (error) {
    console.error('Admin list news failed:', error);
    res.status(500).json({ error: 'Unable to load news.' });
  }
});

app.post('/api/admin/news', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const titleAr = String(req.body?.titleAr ?? '').trim();
    const summaryAr = String(req.body?.summaryAr ?? '').trim();
    if (titleAr.length < 2 || summaryAr.length < 4) {
      res.status(400).json({ error: 'Title and summary are required.' });
      return;
    }
    const record = await insertPortalNews({
      tagAr: String(req.body?.tagAr ?? ''),
      tagFr: String(req.body?.tagFr ?? ''),
      titleAr,
      titleFr: String(req.body?.titleFr ?? ''),
      summaryAr,
      summaryFr: String(req.body?.summaryFr ?? ''),
      dateLabel: String(req.body?.dateLabel ?? ''),
      imageUrl: req.body?.imageUrl ? String(req.body.imageUrl) : null,
      isCta: Boolean(req.body?.isCta),
      isPublished: req.body?.isPublished !== false,
    });
    res.status(201).json({ record });
  } catch (error) {
    console.error('Admin create news failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to create news item.';
    res.status(msg.includes('Invalid image') ? 400 : 500).json({ error: msg });
  }
});

app.put('/api/admin/news/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid news ID.' });
    return;
  }
  try {
    const titleAr = String(req.body?.titleAr ?? '').trim();
    const summaryAr = String(req.body?.summaryAr ?? '').trim();
    if (titleAr.length < 2 || summaryAr.length < 4) {
      res.status(400).json({ error: 'Title and summary are required.' });
      return;
    }
    const record = await updatePortalNewsById(id, {
      tagAr: String(req.body?.tagAr ?? ''),
      tagFr: String(req.body?.tagFr ?? ''),
      titleAr,
      titleFr: String(req.body?.titleFr ?? ''),
      summaryAr,
      summaryFr: String(req.body?.summaryFr ?? ''),
      dateLabel: String(req.body?.dateLabel ?? ''),
      imageUrl: req.body?.imageUrl ? String(req.body.imageUrl) : null,
      isCta: Boolean(req.body?.isCta),
      isPublished: req.body?.isPublished !== false,
    });
    if (!record) {
      res.status(404).json({ error: 'News item not found.' });
      return;
    }
    res.json({ record });
  } catch (error) {
    console.error('Admin update news failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to update news item.';
    res.status(msg.includes('Invalid image') ? 400 : 500).json({ error: msg });
  }
});

app.delete('/api/admin/news/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid news ID.' });
    return;
  }
  try {
    const deletedId = await deletePortalNewsById(id);
    if (!deletedId) {
      res.status(404).json({ error: 'News item not found.' });
      return;
    }
    res.json({ ok: true, deletedId });
  } catch (error) {
    console.error('Admin delete news failed:', error);
    res.status(500).json({ error: 'Unable to delete news item.' });
  }
});

// ================= Member Portal Auth, Profile & Content Routes =================
function phoneMatchesRegistration(rawPhone: string, regPhone: string, regWhatsapp?: string): boolean {
  const digits = (s: string) => s.replace(/\D/g, '');
  const input = digits(rawPhone);
  if (input.length < 8) return false;
  const tail = input.slice(-8);
  const candidates = [digits(regPhone), digits(regWhatsapp || '')].filter((d) => d.length >= 8);
  return candidates.some((c) => c.slice(-8) === tail);
}

function getClientIpKey(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedStr = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return String(forwardedStr || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
}

const MEMBER_CONTENT_KINDS = new Set<MemberContentKind>(['notice', 'decision', 'anthem']);
const ALLOWED_MEMBER_ACTIONS = new Set<MemberAccountAdminAction>([
  'approve',
  'reject',
  'suspend',
  'approve_reset',
  'reject_reset',
]);

app.post('/api/member/register-request', async (req, res) => {
  const ipKey = `member-reg:${getClientIpKey(req)}`;
  if (isLoginRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many requests. Please try again later.' });
    return;
  }

  const trackingCode = normalizeTrackingCode(String(req.body?.trackingCode ?? ''));
  const phone = String(req.body?.phone ?? '').trim();
  const validation = validateInitialPasswordSetup({
    username: req.body?.username,
    password: req.body?.password,
    confirmPassword: req.body?.confirmPassword,
  });

  if (!isValidTrackingCode(trackingCode)) {
    res.status(400).json({ error: 'Invalid tracking code format.', code: 'INVALID_TRACKING_CODE' });
    return;
  }
  if (!phone || phone.replace(/\D/g, '').length < 8) {
    res.status(400).json({ error: 'Phone number is required.', code: 'INVALID_PHONE' });
    return;
  }
  if (!validation.ok) {
    res.status(400).json({ error: 'Invalid account credentials.', code: validation.errorCode });
    return;
  }

  try {
    const reg = await getRegistrationByTrackingCodeFull(trackingCode);
    if (!reg || !phoneMatchesRegistration(phone, reg.phone, reg.whatsapp)) {
      recordFailedLogin(ipKey);
      res.status(404).json({
        error: 'Tracking code or phone number does not match any registered dossier.',
        code: 'DOSSIER_NOT_FOUND',
      });
      return;
    }

    const existingByCode = await getMemberCredentialByTrackingCode(trackingCode);
    if (existingByCode) {
      res.status(409).json({
        error: 'An account request already exists for this tracking code.',
        code: 'DOSSIER_HAS_ACCOUNT',
      });
      return;
    }

    const existingByUser = await getMemberCredentialByUsername(validation.username);
    if (existingByUser) {
      res.status(409).json({
        error: 'Username is already taken.',
        code: 'USERNAME_TAKEN',
      });
      return;
    }

    const created = await createMemberSignupRequest({
      username: validation.username,
      passwordHash: hashPassword(validation.password),
      trackingCode: reg.trackingCode,
      fullName: reg.fullName,
    });
    clearFailedLogins(ipKey);
    res.status(201).json({
      ok: true,
      request: {
        username: created.username,
        trackingCode: created.trackingCode,
        status: created.status,
      },
    });
  } catch (error) {
    console.error('Member signup request failed:', error);
    res.status(500).json({ error: 'Unable to submit account request.' });
  }
});

app.post('/api/member/password-reset-request', async (req, res) => {
  const ipKey = `member-reset:${getClientIpKey(req)}`;
  if (isLoginRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many requests. Please try again later.' });
    return;
  }

  const trackingCode = normalizeTrackingCode(String(req.body?.trackingCode ?? ''));
  const phone = String(req.body?.phone ?? '').trim();
  const validation = validateInitialPasswordSetup({
    username: req.body?.username,
    password: req.body?.newPassword ?? req.body?.password,
    confirmPassword: req.body?.confirmPassword,
  });

  if (!isValidTrackingCode(trackingCode) || !validation.ok) {
    res.status(400).json({ error: 'Invalid password reset details.' });
    return;
  }

  try {
    const reg = await getRegistrationByTrackingCodeFull(trackingCode);
    const account = await getMemberCredentialByUsername(validation.username);
    if (
      !reg ||
      !account ||
      account.trackingCode !== trackingCode ||
      !phoneMatchesRegistration(phone, reg.phone, reg.whatsapp)
    ) {
      recordFailedLogin(ipKey);
      res.status(404).json({
        error: 'Details do not match an existing member account.',
        code: 'ACCOUNT_NOT_FOUND',
      });
      return;
    }

    await requestMemberPasswordReset(validation.username, hashPassword(validation.password));
    clearFailedLogins(ipKey);
    res.json({ ok: true, username: validation.username });
  } catch (error) {
    console.error('Member password reset request failed:', error);
    res.status(500).json({ error: 'Unable to submit password reset request.' });
  }
});

app.post('/api/member/login', async (req, res) => {
  const ipKey = `member-login:${getClientIpKey(req)}`;
  if (isLoginRateLimited(ipKey)) {
    res.status(429).json({ error: 'Too many login attempts. Please try again later.' });
    return;
  }

  const username = normalizeAdminUsername(req.body?.username);
  const password = stripInvisibleMarks(String(req.body?.password ?? ''));
  if (!username || !password || username.length > 60 || password.length > 128) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  try {
    const account = await getMemberCredentialByUsername(username);
    if (!account || !verifyPassword(password, account.passwordHash)) {
      recordFailedLogin(ipKey);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    if (account.status === 'rejected') {
      res.status(403).json({
        error: 'Your account request was declined by the administration.',
        code: 'ACCOUNT_REJECTED',
        adminNote: account.adminNote ?? undefined,
      });
      return;
    }

    if (!account.isActive || account.status !== 'active') {
      res.status(403).json({
        error: 'Your account is pending approval by the administration.',
        code: 'ACCOUNT_PENDING',
      });
      return;
    }

    clearFailedLogins(ipKey);
    const token = createMemberSessionToken(account.username, account.trackingCode);

    const [profile, news, activities, allContent] = await Promise.all([
      getRegistrationByTrackingCodeFull(account.trackingCode).catch(() => null),
      listPortalNews({ publishedOnly: true, limitCount: 40 }).catch(() => []),
      listPortalActivities(40).catch(() => []),
      listMemberContent({ publishedOnly: true, limitCount: 150 }).catch(() => []),
    ]);

    res.json({
      token,
      member: {
        username: account.username,
        trackingCode: account.trackingCode,
        fullName: account.fullName,
      },
      profile,
      feed: {
        news,
        activities,
        notices: allContent.filter((c) => c.kind === 'notice'),
        decisions: allContent.filter((c) => c.kind === 'decision'),
        anthems: allContent.filter((c) => c.kind === 'anthem'),
      },
    });
  } catch (error) {
    console.error('Member login failed:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/member/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    revokeAdminSessionToken(authHeader.slice('Bearer '.length).trim());
  }
  res.json({ ok: true });
});

app.get('/api/member/profile', requireMember, async (req: AuthRequest, res) => {
  try {
    const session = req.memberSession!;
    const profile = await getRegistrationByTrackingCodeFull(session.trackingCode);
    if (!profile) {
      res.status(404).json({ error: 'Member profile not found.' });
      return;
    }
    res.json({ username: session.sub, profile });
  } catch (error) {
    console.error('Fetch member profile failed:', error);
    res.status(500).json({ error: 'Unable to load profile.' });
  }
});

app.patch('/api/member/profile', requireMember, async (req: AuthRequest, res) => {
  const session = req.memberSession!;
  const phone = String(req.body?.phone ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const city = String(req.body?.city ?? '').trim();
  const educationLevel = String(req.body?.educationLevel ?? '').trim();

  if (phone.replace(/\D/g, '').length < 8) {
    res.status(400).json({ error: 'Valid phone number is required.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Valid email address is required.' });
    return;
  }
  if (city.length < 2 || educationLevel.length < 2) {
    res.status(400).json({ error: 'City and education level are required.' });
    return;
  }

  try {
    const updated = await updateMemberOwnProfile(session.trackingCode, {
      phone,
      whatsapp: typeof req.body?.whatsapp === 'string' ? req.body.whatsapp : undefined,
      email,
      city,
      address: typeof req.body?.address === 'string' ? req.body.address : undefined,
      educationLevel,
      schoolName: typeof req.body?.schoolName === 'string' ? req.body.schoolName : undefined,
      guardianName: typeof req.body?.guardianName === 'string' ? req.body.guardianName : undefined,
      guardianPhone: typeof req.body?.guardianPhone === 'string' ? req.body.guardianPhone : undefined,
      talent: typeof req.body?.talent === 'string' ? req.body.talent : undefined,
      photoDataUrl:
        typeof req.body?.photoDataUrl === 'string' || req.body?.photoDataUrl === null
          ? String(req.body.photoDataUrl ?? '')
          : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Member profile not found.' });
      return;
    }
    res.json({ profile: updated });
  } catch (error) {
    console.error('Update member profile failed:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.post('/api/member/change-password', requireMember, async (req: AuthRequest, res) => {
  const session = req.memberSession!;
  const currentPassword = stripInvisibleMarks(String(req.body?.currentPassword ?? ''));
  const newPassword = stripInvisibleMarks(String(req.body?.newPassword ?? ''));
  if (!currentPassword || newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  try {
    const account = await getMemberCredentialByUsername(session.sub);
    if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    await updateMemberOwnPassword(session.sub, hashPassword(newPassword));
    res.json({ ok: true });
  } catch (error) {
    console.error('Member change password failed:', error);
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

app.get('/api/member/feed', requireMember, async (_req: AuthRequest, res) => {
  try {
    const [news, activities, allContent] = await Promise.all([
      listPortalNews({ publishedOnly: true, limitCount: 40 }),
      listPortalActivities(40),
      listMemberContent({ publishedOnly: true, limitCount: 150 }),
    ]);
    res.json({
      news,
      activities,
      notices: allContent.filter((c) => c.kind === 'notice'),
      decisions: allContent.filter((c) => c.kind === 'decision'),
      anthems: allContent.filter((c) => c.kind === 'anthem'),
    });
  } catch (error) {
    console.error('Member feed load failed:', error);
    res.status(500).json({ error: 'Unable to load member portal content.' });
  }
});

// ================= Admin Member Accounts Management =================
app.get('/api/admin/member-accounts', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const accounts = await listMemberAccountSummaries();
    res.json({ accounts });
  } catch (error) {
    console.error('Admin list member accounts failed:', error);
    res.status(500).json({ error: 'Unable to load member accounts.' });
  }
});

app.post('/api/admin/member-accounts', requireAdmin, async (req: AuthRequest, res) => {
  const trackingCode = normalizeTrackingCode(String(req.body?.trackingCode ?? ''));
  const validation = validateInitialPasswordSetup({
    username: req.body?.username,
    password: req.body?.password,
    confirmPassword: req.body?.confirmPassword,
  });
  if (!isValidTrackingCode(trackingCode) || !validation.ok) {
    res.status(400).json({ error: 'Invalid member account details.' });
    return;
  }
  try {
    const reg = await getRegistrationByTrackingCodeFull(trackingCode);
    if (!reg) {
      res.status(404).json({ error: 'Registered member not found.' });
      return;
    }
    const existingByUser = await getMemberCredentialByUsername(validation.username);
    if (existingByUser && existingByUser.trackingCode !== trackingCode) {
      res.status(409).json({ error: 'Username is already assigned to another member.' });
      return;
    }
    await upsertMemberCredential(
      validation.username,
      hashPassword(validation.password),
      reg.trackingCode,
      reg.fullName,
      true,
      'active'
    );
    const summaries = await listMemberAccountSummaries();
    const account = summaries.find((s) => s.username === validation.username) ?? null;
    res.status(201).json({ account });
  } catch (error) {
    console.error('Admin create member account failed:', error);
    res.status(500).json({ error: 'Unable to create member account.' });
  }
});

app.patch('/api/admin/member-accounts/:username', requireAdmin, async (req: AuthRequest, res) => {
  const username = normalizeAdminUsername(String(req.params.username || ''));
  const action = String(req.body?.action ?? '') as MemberAccountAdminAction;
  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote : undefined;

  if (!username || !ALLOWED_MEMBER_ACTIONS.has(action)) {
    res.status(400).json({ error: 'Invalid member account action.' });
    return;
  }
  try {
    const updated = await applyMemberAccountAction(username, action, adminNote);
    if (!updated) {
      res.status(404).json({ error: 'Member account not found.' });
      return;
    }
    res.json({ account: updated });
  } catch (error) {
    console.error('Admin update member account failed:', error);
    res.status(500).json({ error: 'Unable to update member account.' });
  }
});

app.delete('/api/admin/member-accounts/:username', requireAdmin, async (req: AuthRequest, res) => {
  const username = normalizeAdminUsername(String(req.params.username || ''));
  if (!username) {
    res.status(400).json({ error: 'Invalid username.' });
    return;
  }
  try {
    const deleted = await deleteMemberCredential(username);
    if (!deleted) {
      res.status(404).json({ error: 'Member account not found.' });
      return;
    }
    res.json({ ok: true, deletedUsername: deleted });
  } catch (error) {
    console.error('Admin delete member account failed:', error);
    res.status(500).json({ error: 'Unable to delete member account.' });
  }
});

// ================= Admin Member Portal Content (Notices, Decisions, Anthems) =================
app.get('/api/admin/member-content', requireAdmin, async (req: AuthRequest, res) => {
  const rawKind = String(req.query.kind ?? '').trim() as MemberContentKind;
  const kind = MEMBER_CONTENT_KINDS.has(rawKind) ? rawKind : undefined;
  try {
    const items = await listMemberContent({ kind, publishedOnly: false, limitCount: 200 });
    res.json({ items });
  } catch (error) {
    console.error('Admin list member content failed:', error);
    res.status(500).json({ error: 'Unable to load member portal content.' });
  }
});

app.post('/api/admin/member-content', requireAdmin, async (req: AuthRequest, res) => {
  const kind = String(req.body?.kind ?? 'notice') as MemberContentKind;
  const title = String(req.body?.title ?? '').trim();
  const body = String(req.body?.body ?? '').trim();
  const audioUrl = req.body?.audioUrl ? String(req.body.audioUrl).trim() : '';

  if (!MEMBER_CONTENT_KINDS.has(kind)) {
    res.status(400).json({ error: 'Invalid content kind.' });
    return;
  }
  if (title.length < 2 || body.length < 3) {
    res.status(400).json({ error: 'Title and content are required.' });
    return;
  }
  if (audioUrl && !isSafeSocialUrl(audioUrl)) {
    res.status(400).json({ error: 'Invalid audio URL scheme. Use https:// or http://.' });
    return;
  }

  try {
    const record = await insertMemberContent({
      kind,
      refNumber: String(req.body?.refNumber ?? ''),
      title,
      body,
      dateLabel: String(req.body?.dateLabel ?? ''),
      categoryLabel: String(req.body?.categoryLabel ?? ''),
      audioUrl: audioUrl || null,
      isPublished: req.body?.isPublished !== false,
    });
    res.status(201).json({ record });
  } catch (error) {
    console.error('Admin create member content failed:', error);
    res.status(500).json({ error: 'Unable to create content item.' });
  }
});

app.put('/api/admin/member-content/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const kind = String(req.body?.kind ?? 'notice') as MemberContentKind;
  const title = String(req.body?.title ?? '').trim();
  const body = String(req.body?.body ?? '').trim();
  const audioUrl = req.body?.audioUrl ? String(req.body.audioUrl).trim() : '';

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid content ID.' });
    return;
  }
  if (!MEMBER_CONTENT_KINDS.has(kind) || title.length < 2 || body.length < 3) {
    res.status(400).json({ error: 'Invalid content details.' });
    return;
  }
  if (audioUrl && !isSafeSocialUrl(audioUrl)) {
    res.status(400).json({ error: 'Invalid audio URL scheme. Use https:// or http://.' });
    return;
  }

  try {
    const record = await updateMemberContentById(id, {
      kind,
      refNumber: String(req.body?.refNumber ?? ''),
      title,
      body,
      dateLabel: String(req.body?.dateLabel ?? ''),
      categoryLabel: String(req.body?.categoryLabel ?? ''),
      audioUrl: audioUrl || null,
      isPublished: req.body?.isPublished !== false,
    });
    if (!record) {
      res.status(404).json({ error: 'Content item not found.' });
      return;
    }
    res.json({ record });
  } catch (error) {
    console.error('Admin update member content failed:', error);
    res.status(500).json({ error: 'Unable to update content item.' });
  }
});

app.delete('/api/admin/member-content/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid content ID.' });
    return;
  }
  try {
    const deletedId = await deleteMemberContentById(id);
    if (!deletedId) {
      res.status(404).json({ error: 'Content item not found.' });
      return;
    }
    res.json({ ok: true, deletedId });
  } catch (error) {
    console.error('Admin delete member content failed:', error);
    res.status(500).json({ error: 'Unable to delete content item.' });
  }
});

app.post('/api/admin/seed', requireAdmin, async (req: AuthRequest, res) => {
  try {
    if (req.user) {
      await upsertUserAccount(req.user.uid, req.user.email ?? '', 'admin').catch(() => undefined);
    }
    const [stats, currentSettings, currentImages] = await Promise.all([
      upsertDelegationStats(DEFAULT_STATS),
      getPublicSettings(),
      getPublicSiteImages(),
    ]);
    const [settings] = await Promise.all([
      upsertDelegationSettings(currentSettings),
      upsertSiteImage('hero', currentImages.heroImageUrl),
    ]);
    res.json({ stats, settings });
  } catch (error) {
    console.error('Admin seed failed:', error);
    res.status(500).json({ error: 'Unable to seed defaults.' });
  }
});

// Dedicated Admin App HTML rewriting so Chrome/Android/iOS always receive
// admin-manifest.webmanifest (id: /admin-app, scope: /admin) right from the initial response.
const ADMIN_APP_TITLE = 'منظمة الكشاف الوطني — تطبيق الإدارة والمنخرطين';
const ADMIN_APP_DESCRIPTION =
  'التطبيق المستقل لإدارة منظمة الكشاف الوطني وبوابة المنخرطين — مندوبية جمعة سحيم';

function isAdminHtmlRequest(req: express.Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const pathname = (req.path || '/').replace(/\/+$/, '') || '/';
  if (pathname.startsWith('/api/') || /\.[a-z0-9]{2,10}$/i.test(pathname)) {
    return false;
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return true;
  }
  const qApp = req.query?.app;
  const qView = req.query?.view;
  return qApp === 'admin' || qView === 'admin';
}

function rewriteHtmlForAdminApp(html: string): string {
  let out = html;
  if (/<link\s[^>]*rel=["']manifest["'][^>]*>/i.test(out)) {
    out = out.replace(
      /<link\s[^>]*rel=["']manifest["'][^>]*>/i,
      '<link rel="manifest" href="/admin-manifest.webmanifest" />'
    );
  } else {
    out = out.replace(
      /<\/head>/i,
      '    <link rel="manifest" href="/admin-manifest.webmanifest" />\n  </head>'
    );
  }
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${ADMIN_APP_TITLE}</title>`);
  out = out.replace(
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${ADMIN_APP_DESCRIPTION}" />`
  );
  out = out.replace(
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${ADMIN_APP_TITLE}" />`
  );
  out = out.replace(
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${ADMIN_APP_DESCRIPTION}" />`
  );
  out = out.replace(
    /<meta\s+name=["']apple-mobile-web-app-title["'][^>]*>/i,
    '<meta name="apple-mobile-web-app-title" content="الكشاف إدارة" />'
  );
  return out;
}

// Mount Vite middleware in dev, or serve static dist + asset fallbacks in production
if (!isProduction) {
  const fsMod = await import('fs');
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, allowedHosts: true },
    appType: 'spa',
  });

  app.get('/admin-manifest.webmanifest', (_req, res) => {
    const manifestPath = path.join(__dirname, 'public/admin-manifest.webmanifest');
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(manifestPath);
  });

  app.use(async (req, res, next) => {
    if (!isAdminHtmlRequest(req)) {
      next();
      return;
    }
    try {
      const templatePath = path.join(__dirname, 'index.html');
      const rawHtml = fsMod.readFileSync(templatePath, 'utf-8');
      const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
      const adminHtml = rewriteHtmlForAdminApp(transformed);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.status(200).send(adminHtml);
    } catch (err) {
      next(err);
    }
  });

  app.use(vite.middlewares);
} else {
  const fsMod = await import('fs');
  const distPath = path.join(__dirname, 'dist');
  const indexHtmlPath = path.join(distPath, 'index.html');

  app.use(
    '/assets',
    express.static(path.join(distPath, 'assets'), {
      maxAge: '7d',
      immutable: true,
    })
  );
  app.use(
    express.static(distPath, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        } else if (filePath.endsWith('.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.use('/assets', express.static(path.join(__dirname, 'public/assets'), { maxAge: '7d' }));
  app.use('/src/assets', express.static(path.join(__dirname, 'src/assets'), { maxAge: '7d' }));

  app.get('*', (req, res) => {
    if (
      req.path.startsWith('/api/') ||
      /\.(?:jpg|jpeg|png|webp|gif|svg|ico|mp4|webm|css|js|map)$/i.test(req.path)
    ) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (isAdminHtmlRequest(req)) {
      try {
        const rawHtml = fsMod.readFileSync(indexHtmlPath, 'utf-8');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.status(200).send(rewriteHtmlForAdminApp(rawHtml));
        return;
      } catch {
        // Fallback to sendFile if read fails
      }
    }
    res.sendFile(indexHtmlPath, (err) => {
      if (err && !res.headersSent) {
        res.status(500).end();
      }
    });
  });
}

// Express error handler: keep malformed JSON / oversized payload responses structured (no uncaught 500 HTML)
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
    if (res.headersSent) return;
    if (status >= 400 && status < 500) {
      const message =
        status === 413
          ? 'Request payload is too large.'
          : 'Malformed request payload.';
      res.status(status).json({ error: message });
      return;
    }
    console.error('Unhandled server error:', err instanceof Error ? err.message : String(err));
    res.status(500).json({ error: 'Internal server error.' });
  }
);

async function bootstrapAdminFromEnv(): Promise<void> {
  const bootstrapPassword = stripInvisibleMarks(String(process.env['ADMIN_BOOTSTRAP_PASSWORD'] ?? ''));
  if (bootstrapPassword.length < 6) return;
  const bootstrapUsername = normalizeAdminUsername(process.env['ADMIN_BOOTSTRAP_USERNAME'] || 'admin');
  if (!bootstrapUsername) return;
  try {
    const existing = await getAdminCredentialByUsername(bootstrapUsername);
    if (!existing) {
      await upsertAdminCredential(bootstrapUsername, hashPassword(bootstrapPassword));
      console.log(`Initialized admin account "${bootstrapUsername}" from environment.`);
    }
  } catch (error) {
    console.error('Admin bootstrap check failed:', error);
  }
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
  void pingDatabase();
  void bootstrapAdminFromEnv();
});
