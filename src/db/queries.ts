import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import crypto from 'crypto';
import { db, getDbErrorCode, isTransientDbError } from './index.ts';
import {
  activityEnrollments,
  adminCollections,
  adminCredentials,
  delegationMedia,
  delegationSettings,
  delegationStats,
  memberContent,
  memberCredentials,
  memberDocuments,
  memberNotifications,
  portalActivities,
  portalNews,
  profileChangeRequests,
  registrations,
  scoutOpinions,
  users,
} from './schema.ts';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SITE_IMAGES,
  DEFAULT_STATS,
  type ActivityCategory,
  type ActivityEnrollmentRecord,
  type ApplicationStatus,
  type DelegationSettings,
  type DelegationStats,
  type EnrollmentStatus,
  type Gender,
  type MemberAccountStatus,
  type MemberAccountSummary,
  type MemberContentKind,
  type MemberContentRecord,
  type MemberDocumentKind,
  type MemberDocumentRecord,
  type MemberNotificationRecord,
  type MemberProfileUpdatePayload,
  type OpinionsSummary,
  type PortalActivityRecord,
  type PortalNewsRecord,
  type ProfileChangeRequestRecord,
  type RegistrationDocumentItem,
  type RegistrationPayload,
  type RegistrationRecord,
  type ScoutOpinionRecord,
  type ScoutOpinionRole,
  type ScoutStage,
  type SensitiveProfileField,
  type SiteImages,
  type StaffAccountSummary,
  type TrackingStatusRecord,
} from '../types/scout.ts';
import {
  compareActivationTokenHash,
  generateActivationToken,
  hashPassword,
  normalizeAdminUsername,
} from '../lib/adminAuth.ts';
import { isSafeImageUrlOrDataUrl, MAX_PHOTO_DATA_URL_LENGTH } from '../utils/portalHelpers.ts';
import { normalizeStaffRole } from '../utils/rbac.ts';
import {
  generateAutoUsername,
  isSafeDocumentDataUrl,
  sanitizeRegistrationDocuments,
} from '../utils/validation.ts';

const RETRY_DELAYS_MS = [200, 700];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toDbError(context: string, error: unknown): Error {
  const code = getDbErrorCode(error);
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Database error (${context})${code ? ` [${code}]` : ''}:`, message);
  return new Error('Database request failed. Please try again later.', { cause: error });
}

async function withDbRetry<T>(context: string, operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < RETRY_DELAYS_MS.length && isTransientDbError(error)) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw toDbError(context, error);
    }
  }
  throw toDbError(context, lastError);
}

export async function upsertUserAccount(
  uid: string,
  email: string,
  role: 'member' | 'admin' = 'member'
) {
  const cleanEmail = String(email ?? '').trim().toLowerCase().slice(0, 120);
  const safeRole = role === 'admin' ? 'admin' : 'member';
  return withDbRetry('upsertUserAccount', async () => {
    const rows = await db
      .insert(users)
      .values({ uid, email: cleanEmail, role: safeRole, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: cleanEmail, role: safeRole, updatedAt: new Date() },
      })
      .returning();
    return rows[0];
  });
}

export async function getAdminCredentialByUsername(username: string) {
  return withDbRetry('getAdminCredentialByUsername', async () => {
    const rows = await db
      .select()
      .from(adminCredentials)
      .where(eq(adminCredentials.username, username))
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function hasAnyAdminCredential(): Promise<boolean> {
  return withDbRetry('hasAnyAdminCredential', async () => {
    const rows = await db
      .select({ username: adminCredentials.username })
      .from(adminCredentials)
      .limit(1);
    return rows.length > 0;
  });
}

export async function claimInitialAdminCredential(
  username: string,
  passwordHash: string
): Promise<
  | { claimed: true; account: { username: string; role: string; updatedAt: Date } }
  | { claimed: false }
> {
  return withDbRetry('claimInitialAdminCredential', () =>
    db.transaction(async (tx) => {
      // Advisory transaction lock prevents race conditions on one-time setup
      await tx.execute(sql`SELECT pg_advisory_xact_lock(948271)`);
      const existing = await tx
        .select({ username: adminCredentials.username })
        .from(adminCredentials)
        .limit(1);
      if (existing.length > 0) {
        return { claimed: false as const };
      }

      const rows = await tx
        .insert(adminCredentials)
        .values({ username, passwordHash, role: 'general_director', updatedAt: new Date() })
        .returning({
          username: adminCredentials.username,
          role: adminCredentials.role,
          updatedAt: adminCredentials.updatedAt,
        });
      return { claimed: true as const, account: rows[0] };
    })
  );
}

export async function upsertAdminCredential(
  username: string,
  passwordHash: string,
  meta?: {
    role?: string;
    fullName?: string;
    email?: string;
    scopeBranch?: string;
    scopeTroop?: string;
  }
) {
  const role = normalizeStaffRole(meta?.role || 'general_director');
  const fullName = String(meta?.fullName ?? '').trim().slice(0, 100);
  const email = String(meta?.email ?? '').trim().toLowerCase().slice(0, 120);
  const scopeBranch = String(meta?.scopeBranch ?? '').trim().slice(0, 100);
  const scopeTroop = String(meta?.scopeTroop ?? '').trim().slice(0, 100);
  return withDbRetry('upsertAdminCredential', async () => {
    const rows = await db
      .insert(adminCredentials)
      .values({
        username,
        passwordHash,
        role,
        fullName,
        email,
        scopeBranch,
        scopeTroop,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: adminCredentials.username,
        set: {
          passwordHash,
          ...(meta?.role ? { role } : {}),
          ...(meta?.fullName !== undefined ? { fullName } : {}),
          ...(meta?.email !== undefined ? { email } : {}),
          ...(meta?.scopeBranch !== undefined ? { scopeBranch } : {}),
          ...(meta?.scopeTroop !== undefined ? { scopeTroop } : {}),
          updatedAt: new Date(),
        },
      })
      .returning({
        username: adminCredentials.username,
        role: adminCredentials.role,
        fullName: adminCredentials.fullName,
        email: adminCredentials.email,
        scopeBranch: adminCredentials.scopeBranch,
        scopeTroop: adminCredentials.scopeTroop,
        updatedAt: adminCredentials.updatedAt,
      });
    return rows[0];
  });
}

export async function updateStaffCredential(
  username: string,
  patch: {
    role?: string;
    fullName?: string;
    email?: string;
    scopeBranch?: string;
    scopeTroop?: string;
    passwordHash?: string;
  }
): Promise<StaffAccountSummary | null> {
  const updateSet: Partial<typeof adminCredentials.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.role !== undefined) updateSet.role = normalizeStaffRole(patch.role);
  if (patch.fullName !== undefined) updateSet.fullName = patch.fullName.trim().slice(0, 100);
  if (patch.email !== undefined) updateSet.email = patch.email.trim().toLowerCase().slice(0, 120);
  if (patch.scopeBranch !== undefined) updateSet.scopeBranch = patch.scopeBranch.trim().slice(0, 100);
  if (patch.scopeTroop !== undefined) updateSet.scopeTroop = patch.scopeTroop.trim().slice(0, 100);
  if (patch.passwordHash) updateSet.passwordHash = patch.passwordHash;

  return withDbRetry('updateStaffCredential', async () => {
    const rows = await db
      .update(adminCredentials)
      .set(updateSet)
      .where(eq(adminCredentials.username, username))
      .returning({
        username: adminCredentials.username,
        role: adminCredentials.role,
        fullName: adminCredentials.fullName,
        email: adminCredentials.email,
        scopeBranch: adminCredentials.scopeBranch,
        scopeTroop: adminCredentials.scopeTroop,
        updatedAt: adminCredentials.updatedAt,
      });
    const r = rows[0];
    if (!r) return null;
    return {
      username: r.username,
      role: normalizeStaffRole(r.role),
      fullName: r.fullName,
      email: r.email,
      scopeBranch: r.scopeBranch,
      scopeTroop: r.scopeTroop,
      updatedAtMs: r.updatedAt.getTime(),
    };
  });
}

export async function listAdminCredentials(): Promise<StaffAccountSummary[]> {
  return withDbRetry('listAdminCredentials', async () => {
    const rows = await db
      .select({
        username: adminCredentials.username,
        role: adminCredentials.role,
        fullName: adminCredentials.fullName,
        email: adminCredentials.email,
        scopeBranch: adminCredentials.scopeBranch,
        scopeTroop: adminCredentials.scopeTroop,
        updatedAt: adminCredentials.updatedAt,
      })
      .from(adminCredentials)
      .orderBy(adminCredentials.username);
    return rows.map((r) => ({
      username: r.username,
      role: normalizeStaffRole(r.role),
      fullName: r.fullName,
      email: r.email,
      scopeBranch: r.scopeBranch,
      scopeTroop: r.scopeTroop,
      updatedAtMs: r.updatedAt.getTime(),
    }));
  });
}

export async function deleteAdminCredentialIfNotLast(
  username: string
): Promise<'deleted' | 'not_found' | 'last_admin'> {
  return withDbRetry('deleteAdminCredentialIfNotLast', () =>
    db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(948272)`);
      const all = await tx
        .select({ username: adminCredentials.username })
        .from(adminCredentials);
      if (!all.some((a) => a.username === username)) {
        return 'not_found' as const;
      }
      if (all.length <= 1) {
        return 'last_admin' as const;
      }
      await tx.delete(adminCredentials).where(eq(adminCredentials.username, username));
      return 'deleted' as const;
    })
  );
}

export async function getPublicStats(): Promise<DelegationStats> {
  return withDbRetry('getPublicStats', async () => {
    const rows = await db
      .select()
      .from(delegationStats)
      .where(eq(delegationStats.id, 'summary'))
      .limit(1);
    const row = rows[0];
    if (!row) return DEFAULT_STATS;
    return {
      membersCount: row.membersCount,
      activitiesCount: row.activitiesCount,
      campsCount: row.campsCount,
      troopsCount: row.troopsCount,
      seasonYear: row.seasonYear,
    };
  });
}

export async function upsertDelegationStats(stats: DelegationStats): Promise<DelegationStats> {
  const clean: DelegationStats = {
    membersCount: Math.max(0, Math.round(stats.membersCount)),
    activitiesCount: Math.max(0, Math.round(stats.activitiesCount)),
    campsCount: Math.max(0, Math.round(stats.campsCount)),
    troopsCount: Math.max(0, Math.round(stats.troopsCount)),
    seasonYear: String(stats.seasonYear || '2026').trim().slice(0, 12) || '2026',
  };
  return withDbRetry('upsertDelegationStats', async () => {
    await db
      .insert(delegationStats)
      .values({ id: 'summary', ...clean, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: delegationStats.id,
        set: { ...clean, updatedAt: new Date() },
      });
    return clean;
  });
}

export async function getPublicSettings(): Promise<DelegationSettings> {
  return withDbRetry('getPublicSettings', async () => {
    const rows = await db
      .select()
      .from(delegationSettings)
      .where(eq(delegationSettings.id, 'public'))
      .limit(1);
    const row = rows[0];
    if (!row) return DEFAULT_SETTINGS;
    return {
      phone: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      facebookUrl: row.facebookUrl,
      instagramUrl: row.instagramUrl,
      addressAr: row.addressAr,
      addressFr: row.addressFr,
    };
  });
}

export async function upsertDelegationSettings(
  settings: DelegationSettings
): Promise<DelegationSettings> {
  const clean: DelegationSettings = {
    phone: String(settings.phone ?? '').trim().slice(0, 28) || DEFAULT_SETTINGS.phone,
    whatsapp: String(settings.whatsapp ?? '').trim().slice(0, 28) || DEFAULT_SETTINGS.whatsapp,
    email: String(settings.email ?? '').trim().slice(0, 120) || DEFAULT_SETTINGS.email,
    facebookUrl: String(settings.facebookUrl ?? '').trim().slice(0, 240) || DEFAULT_SETTINGS.facebookUrl,
    instagramUrl:
      String(settings.instagramUrl ?? '').trim().slice(0, 240) || DEFAULT_SETTINGS.instagramUrl,
    addressAr: String(settings.addressAr ?? '').trim().slice(0, 200) || DEFAULT_SETTINGS.addressAr,
    addressFr: String(settings.addressFr ?? '').trim().slice(0, 200) || DEFAULT_SETTINGS.addressFr,
  };
  return withDbRetry('upsertDelegationSettings', async () => {
    await db
      .insert(delegationSettings)
      .values({ id: 'public', ...clean, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: delegationSettings.id,
        set: { ...clean, updatedAt: new Date() },
      });
    return clean;
  });
}

export async function getPublicSiteImages(): Promise<SiteImages> {
  return withDbRetry('getPublicSiteImages', async () => {
    const rows = await db.select().from(delegationMedia);
    const heroRow = rows.find((r) => r.slot === 'hero');
    const aboutRow = rows.find((r) => r.slot === 'about');
    return {
      heroImageUrl:
        heroRow && isSafeImageUrlOrDataUrl(heroRow.imageUrl)
          ? heroRow.imageUrl
          : DEFAULT_SITE_IMAGES.heroImageUrl,
      aboutImageUrl:
        aboutRow && isSafeImageUrlOrDataUrl(aboutRow.imageUrl)
          ? aboutRow.imageUrl
          : DEFAULT_SITE_IMAGES.aboutImageUrl,
    };
  });
}

export async function upsertSiteImage(slot: 'hero' | 'about', imageUrl: string): Promise<string> {
  const trimmed = imageUrl.trim();
  if (!isSafeImageUrlOrDataUrl(trimmed)) {
    throw new Error('Invalid image URL or image exceeds maximum size (240KB).');
  }
  return withDbRetry('upsertSiteImage', async () => {
    await db
      .insert(delegationMedia)
      .values({ slot, imageUrl: trimmed, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: delegationMedia.slot,
        set: { imageUrl: trimmed, updatedAt: new Date() },
      });
    return trimmed;
  });
}

function parseDocumentsJson(raw: string | null | undefined): RegistrationDocumentItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return sanitizeRegistrationDocuments(Array.isArray(parsed) ? parsed : []);
  } catch {
    return [];
  }
}

function mapRegistrationRow(row: typeof registrations.$inferSelect): RegistrationRecord {
  const docs = parseDocumentsJson(row.documentsJson);
  return {
    trackingCode: row.trackingCode,
    fullName: row.fullName,
    birthDate: row.birthDate,
    gender: (row.gender === 'female' ? 'female' : 'male') as Gender,
    branch: row.branch || 'مندوبية جمعة سحيم',
    troop: row.troop,
    stage: row.stage as ScoutStage,
    patrol: row.patrol ?? undefined,
    phone: row.phone,
    whatsapp: row.whatsapp ?? undefined,
    email: row.email,
    city: row.city,
    address: row.address ?? undefined,
    educationLevel: row.educationLevel,
    schoolName: row.schoolName ?? undefined,
    guardianName: row.guardianName ?? undefined,
    guardianPhone: row.guardianPhone ?? undefined,
    emergencyContactName: row.emergencyContactName ?? undefined,
    emergencyContactPhone: row.emergencyContactPhone ?? undefined,
    talent: row.talent ?? undefined,
    previousOrganization: row.previousOrganization ?? undefined,
    nationalId: row.nationalId ?? undefined,
    hasPhoto: row.hasPhoto,
    photoDataUrl: row.photoDataUrl ?? undefined,
    nationalIdDocDataUrl: row.nationalIdDocDataUrl ?? undefined,
    adminDocDataUrl: row.adminDocDataUrl ?? undefined,
    documents: docs.length > 0 ? docs : undefined,
    acceptedRules: row.acceptedRules,
    acceptedDataProcessing: row.acceptedDataProcessing,
    confirmedAccuracy: row.confirmedAccuracy,
    status: row.status as ApplicationStatus,
    adminNote: row.adminNote ?? undefined,
    rejectionReason: row.rejectionReason ?? undefined,
    reviewedBy: row.reviewedBy ?? undefined,
    reviewedAtMs: row.reviewedAt ? row.reviewedAt.getTime() : undefined,
    createdAtMs: row.createdAt.getTime(),
    updatedAtMs: row.updatedAt.getTime(),
  };
}

export async function findRegistrationByEmailNormalized(
  email: string
): Promise<{ trackingCode: string; status: ApplicationStatus } | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  return withDbRetry('findRegistrationByEmailNormalized', async () => {
    const rows = await db
      .select({
        trackingCode: registrations.trackingCode,
        status: registrations.status,
      })
      .from(registrations)
      .where(sql`lower(${registrations.email}) = ${normalized}`)
      .limit(1);
    const row = rows[0];
    return row ? { trackingCode: row.trackingCode, status: row.status as ApplicationStatus } : null;
  });
}

export async function insertRegistrationRecord(
  trackingCode: string,
  displayName: string,
  clean: RegistrationPayload
): Promise<TrackingStatusRecord> {
  const result = await createRegistrationWithPendingAccount(trackingCode, displayName, clean);
  return result.record;
}

export async function createRegistrationWithPendingAccount(
  trackingCode: string,
  displayName: string,
  clean: RegistrationPayload
): Promise<{ record: TrackingStatusRecord; generatedUsername: string }> {
  const documentsJson = JSON.stringify(clean.documents ?? []);
  return withDbRetry('createRegistrationWithPendingAccount', () =>
    db.transaction(async (tx) => {
      const inserted = await tx
        .insert(registrations)
        .values({
          trackingCode,
          fullName: clean.fullName,
          displayName,
          birthDate: clean.birthDate,
          gender: clean.gender === 'female' ? 'female' : 'male',
          branch: clean.branch || 'مندوبية جمعة سحيم',
          troop: clean.troop,
          stage: clean.stage,
          patrol: clean.patrol ?? null,
          phone: clean.phone,
          whatsapp: clean.whatsapp ?? null,
          email: clean.email.toLowerCase(),
          city: clean.city,
          address: clean.address ?? null,
          educationLevel: clean.educationLevel || 'غير محدد',
          schoolName: clean.schoolName ?? null,
          guardianName: clean.guardianName ?? null,
          guardianPhone: clean.guardianPhone ?? null,
          emergencyContactName: clean.emergencyContactName ?? null,
          emergencyContactPhone: clean.emergencyContactPhone ?? null,
          talent: clean.talent ?? null,
          previousOrganization: clean.previousOrganization ?? null,
          nationalId: clean.nationalId ?? null,
          hasPhoto: clean.hasPhoto,
          photoDataUrl: clean.photoDataUrl ?? null,
          nationalIdDocDataUrl: clean.nationalIdDocDataUrl ?? null,
          adminDocDataUrl: clean.adminDocDataUrl ?? null,
          documentsJson,
          acceptedRules: Boolean(clean.acceptedRules),
          acceptedDataProcessing: Boolean(clean.acceptedDataProcessing),
          confirmedAccuracy: Boolean(clean.confirmedAccuracy),
          status: 'pending',
        })
        .returning();

      const row = inserted[0];

      // Auto-create a locked pending member account awaiting admin approval
      let username = generateAutoUsername(clean.fullName, trackingCode);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const exists = await tx
          .select({ username: memberCredentials.username })
          .from(memberCredentials)
          .where(eq(memberCredentials.username, username))
          .limit(1);
        if (exists.length === 0) break;
        username = `${generateAutoUsername(clean.fullName, trackingCode).slice(0, 26)}.${crypto.randomInt(10, 99)}`;
      }

      const unusablePassword = crypto.randomBytes(32).toString('hex');
      await tx.insert(memberCredentials).values({
        username,
        passwordHash: hashPassword(unusablePassword),
        pendingPasswordHash: null,
        trackingCode: row.trackingCode,
        fullName: row.fullName,
        email: row.email,
        status: 'pending',
        isActive: false,
        mustSetPassword: true,
        emailVerified: false,
        phoneVerified: false,
        passwordResetRequested: false,
        adminNote: 'تم إنشاء الحساب تلقائياً وبانتظار موافقة الإدارة لتفعيله.',
      });

      await tx.insert(memberNotifications).values({
        trackingCode: row.trackingCode,
        type: 'registration_received',
        titleAr: 'تم استلام طلب الانخراط بنجاح',
        titleFr: 'Demande d’adhésion reçue avec succès',
        bodyAr: `مرحباً ${row.fullName}، تم تسجيل طلبك برمز التتبع ${row.trackingCode} وإنشاء حسابك الأولي (${username}). سيظل الحساب غير مفعل إلى حين مراجعة وموافقة الإدارة.`,
        bodyFr: `Bienvenue ${row.fullName}, votre dossier (${row.trackingCode}) a été enregistré avec le compte initial (${username}). Le compte restera inactif jusqu’à validation par la direction.`,
        isRead: false,
      });

      const record: TrackingStatusRecord = {
        ...mapRegistrationRow(row),
        displayName: row.displayName,
      };
      return { record, generatedUsername: username };
    })
  );
}

export async function findTrackingStatusByCode(
  code: string
): Promise<TrackingStatusRecord | null> {
  return withDbRetry('findTrackingStatusByCode', async () => {
    const rows = await db
      .select()
      .from(registrations)
      .where(eq(registrations.trackingCode, code))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const safePhoto =
      row.photoDataUrl &&
      row.photoDataUrl.length <= MAX_PHOTO_DATA_URL_LENGTH &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(row.photoDataUrl)
        ? row.photoDataUrl
        : undefined;
    const mapped = mapRegistrationRow(row);
    return {
      trackingCode: mapped.trackingCode,
      displayName: row.displayName,
      fullName: mapped.fullName,
      gender: mapped.gender,
      branch: mapped.branch,
      troop: mapped.troop,
      stage: mapped.stage,
      patrol: mapped.patrol,
      city: mapped.city,
      birthDate: mapped.birthDate,
      phone: mapped.phone,
      whatsapp: mapped.whatsapp,
      email: mapped.email,
      address: mapped.address,
      educationLevel: mapped.educationLevel,
      schoolName: mapped.schoolName,
      guardianName: mapped.guardianName,
      guardianPhone: mapped.guardianPhone,
      emergencyContactName: mapped.emergencyContactName,
      emergencyContactPhone: mapped.emergencyContactPhone,
      talent: mapped.talent,
      previousOrganization: mapped.previousOrganization,
      nationalId: mapped.nationalId,
      hasPhoto: mapped.hasPhoto,
      photoDataUrl: safePhoto,
      status: mapped.status,
      adminNote: mapped.adminNote,
      rejectionReason: mapped.rejectionReason,
      reviewedBy: mapped.reviewedBy,
      reviewedAtMs: mapped.reviewedAtMs,
      createdAtMs: mapped.createdAtMs,
      updatedAtMs: mapped.updatedAtMs,
    };
  });
}

export async function listAllRegistrations(): Promise<RegistrationRecord[]> {
  return withDbRetry('listAllRegistrations', async () => {
    const rows = await db
      .select()
      .from(registrations)
      .orderBy(desc(registrations.createdAt))
      .limit(300);
    return rows.map(mapRegistrationRow);
  });
}

export async function updateRegistrationStatusByCode(
  trackingCode: string,
  status: ApplicationStatus,
  adminNote: string,
  options?: {
    rejectionReason?: string;
    reviewedBy?: string;
    preserveExistingToken?: boolean;
    regenerateToken?: boolean;
  }
): Promise<{
  record: RegistrationRecord;
  activationToken?: string;
  activationExpiresAtMs?: number;
  memberUsername?: string;
  mustSetPassword?: boolean;
  tokenPreserved?: boolean;
} | null> {
  const cleanNote = adminNote.trim().slice(0, 400);
  const cleanReason = (options?.rejectionReason ?? '').trim().slice(0, 400);
  const reviewer = (options?.reviewedBy ?? '').trim().slice(0, 80) || null;
  const now = new Date();

  return withDbRetry('updateRegistrationStatusByCode', () =>
    db.transaction(async (tx) => {
      const priorRows = await tx
        .select({ status: registrations.status })
        .from(registrations)
        .where(eq(registrations.trackingCode, trackingCode))
        .limit(1);
      const previousStatus = priorRows[0]?.status;
      if (!previousStatus) return null;

      const updated = await tx
        .update(registrations)
        .set({
          status,
          adminNote: cleanNote,
          rejectionReason: status === 'rejected' ? cleanReason || cleanNote : null,
          reviewedBy: reviewer,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(registrations.trackingCode, trackingCode))
        .returning();
      const row = updated[0];
      if (!row) return null;

      let activationToken: string | undefined;
      let activationExpiresAtMs: number | undefined;
      let memberUsername: string | undefined;
      let mustSetPassword: boolean | undefined;
      let tokenPreserved = false;

      if (status === 'approved') {
        const existingMemberRows = await tx
          .select()
          .from(memberCredentials)
          .where(eq(memberCredentials.trackingCode, trackingCode))
          .limit(1);
        let memberRow = existingMemberRows[0];

        if (!memberRow) {
          let username = generateAutoUsername(row.fullName, trackingCode);
          const dup = await tx
            .select({ username: memberCredentials.username })
            .from(memberCredentials)
            .where(sql`lower(trim(${memberCredentials.username})) = ${normalizeAdminUsername(username)}`)
            .limit(1);
          if (dup.length > 0) {
            username = `${username.slice(0, 26)}.${crypto.randomInt(10, 99)}`;
          }
          const gen = generateActivationToken();
          activationToken = gen.rawToken;
          activationExpiresAtMs = gen.expiresAt.getTime();
          memberUsername = username;
          mustSetPassword = true;
          const insertedMember = await tx
            .insert(memberCredentials)
            .values({
              username,
              passwordHash: hashPassword(crypto.randomBytes(32).toString('hex')),
              trackingCode: row.trackingCode,
              fullName: row.fullName,
              email: row.email,
              status: 'active',
              isActive: true,
              mustSetPassword: true,
              activationTokenHash: gen.tokenHash,
              activationTokenExpiresAt: gen.expiresAt,
              adminNote: cleanNote || 'تم تفعيل الحساب بعد موافقة الإدارة.',
              updatedAt: now,
            })
            .returning();
          memberRow = insertedMember[0];
        } else {
          memberUsername = memberRow.username;
          mustSetPassword = memberRow.mustSetPassword;
          const hasValidActiveToken = Boolean(
            memberRow.activationTokenHash &&
              memberRow.activationTokenExpiresAt &&
              memberRow.activationTokenExpiresAt.getTime() > now.getTime()
          );
          const patch: Partial<typeof memberCredentials.$inferInsert> = {
            status: 'active',
            isActive: true,
            email: row.email,
            adminNote: cleanNote || 'تم تفعيل الحساب بعد موافقة الإدارة.',
            updatedAt: now,
          };

          const shouldIssueNewToken =
            Boolean(options?.regenerateToken) ||
            (memberRow.mustSetPassword &&
              (!hasValidActiveToken ||
                !memberRow.isActive ||
                memberRow.status !== 'active' ||
                (previousStatus !== 'approved' && !options?.preserveExistingToken)));

          if (shouldIssueNewToken) {
            const gen = generateActivationToken();
            activationToken = gen.rawToken;
            activationExpiresAtMs = gen.expiresAt.getTime();
            patch.mustSetPassword = true;
            patch.activationTokenHash = gen.tokenHash;
            patch.activationTokenExpiresAt = gen.expiresAt;
            mustSetPassword = true;
          } else if (memberRow.mustSetPassword && hasValidActiveToken) {
            tokenPreserved = true;
            activationExpiresAtMs = memberRow.activationTokenExpiresAt?.getTime();
          }

          await tx
            .update(memberCredentials)
            .set(patch)
            .where(eq(memberCredentials.username, memberRow.username));
        }

        await tx.insert(memberNotifications).values({
          trackingCode: row.trackingCode,
          type: 'registration_approved',
          titleAr: 'تم قبول طلب انخراطك وتفعيل حسابك',
          titleFr: 'Votre adhésion est approuvée et votre compte est activé',
          bodyAr: `تهانينا ${row.fullName}! تمت الموافقة على انخراطك ضمن ${row.troop}. اسم المستخدم الخاص بك هو: ${memberUsername}.${activationToken ? ' استعمل رمز التفعيل المكوّن من 6 أرقام الصادر من الإدارة في تبويب «تفعيل الحساب» داخل بوابة الدخول لتعيين كلمة المرور.' : ''}${cleanNote ? ` ملاحظة: ${cleanNote}` : ''}`,
          bodyFr: `Félicitations ${row.fullName} ! Votre adhésion à ${row.troop} est validée. Identifiant : ${memberUsername}.${activationToken ? ' Utilisez le code d’activation à 6 chiffres fourni par l’administration dans l’onglet « Activer mon compte ».' : ''}${cleanNote ? ` Note : ${cleanNote}` : ''}`,
          isRead: false,
        });
      } else if (status === 'under_review') {
        await tx.insert(memberNotifications).values({
          trackingCode: row.trackingCode,
          type: 'registration_under_review',
          titleAr: 'طلبك قيد المراجعة الإدارية',
          titleFr: 'Votre dossier est en cours d’examen',
          bodyAr: `يتم حالياً دراسة ملفك (${row.trackingCode}) من طرف قيادة المندوبية.${cleanNote ? ` ملاحظة: ${cleanNote}` : ''}`,
          bodyFr: `Votre dossier (${row.trackingCode}) est en cours d’étude par la direction.${cleanNote ? ` Note : ${cleanNote}` : ''}`,
          isRead: false,
        });
      } else if (status === 'rejected') {
        await tx
          .update(memberCredentials)
          .set({
            status: 'rejected',
            isActive: false,
            activationTokenHash: null,
            activationTokenExpiresAt: null,
            adminNote: cleanReason || cleanNote || 'تم رفض طلب الانخراط.',
            updatedAt: now,
          })
          .where(eq(memberCredentials.trackingCode, trackingCode));

        await tx.insert(memberNotifications).values({
          trackingCode: row.trackingCode,
          type: 'registration_rejected',
          titleAr: 'تحديث حول طلب الانخراط',
          titleFr: 'Mise à jour concernant votre demande',
          bodyAr: `تعذر قبول طلبك (${row.trackingCode}). السبب: ${cleanReason || cleanNote || 'يرجى التواصل مع مقر المندوبية لمزيد من التفاصيل.'}`,
          bodyFr: `Votre demande (${row.trackingCode}) n’a pas été retenue. Motif : ${cleanReason || cleanNote || 'Contactez la délégation pour plus de détails.'}`,
          isRead: false,
        });
      }

      return {
        record: mapRegistrationRow(row),
        activationToken,
        activationExpiresAtMs,
        memberUsername,
        mustSetPassword,
        tokenPreserved,
      };
    })
  );
}

export async function updateRegistrationFullByCode(
  trackingCode: string,
  patch: Partial<RegistrationPayload>
): Promise<RegistrationRecord | null> {
  const updateSet: Partial<typeof registrations.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.fullName !== undefined) updateSet.fullName = patch.fullName.trim().slice(0, 100);
  if (patch.birthDate !== undefined) updateSet.birthDate = patch.birthDate.trim().slice(0, 20);
  if (patch.gender === 'male' || patch.gender === 'female') updateSet.gender = patch.gender;
  if (patch.branch !== undefined) updateSet.branch = patch.branch.trim().slice(0, 100);
  if (patch.troop !== undefined) updateSet.troop = patch.troop.trim().slice(0, 80);
  if (patch.stage !== undefined) updateSet.stage = patch.stage;
  if (patch.patrol !== undefined) updateSet.patrol = patch.patrol.trim().slice(0, 80) || null;
  if (patch.phone !== undefined) updateSet.phone = patch.phone.trim().slice(0, 28);
  if (patch.whatsapp !== undefined) updateSet.whatsapp = patch.whatsapp.trim().slice(0, 28) || null;
  if (patch.email !== undefined) updateSet.email = patch.email.trim().toLowerCase().slice(0, 120);
  if (patch.city !== undefined) updateSet.city = patch.city.trim().slice(0, 80);
  if (patch.address !== undefined) updateSet.address = patch.address.trim().slice(0, 200) || null;
  if (patch.educationLevel !== undefined) updateSet.educationLevel = patch.educationLevel.trim().slice(0, 80);
  if (patch.schoolName !== undefined) updateSet.schoolName = patch.schoolName.trim().slice(0, 120) || null;
  if (patch.guardianName !== undefined) updateSet.guardianName = patch.guardianName.trim().slice(0, 100) || null;
  if (patch.guardianPhone !== undefined) updateSet.guardianPhone = patch.guardianPhone.trim().slice(0, 28) || null;
  if (patch.emergencyContactName !== undefined) {
    updateSet.emergencyContactName = patch.emergencyContactName.trim().slice(0, 100) || null;
  }
  if (patch.emergencyContactPhone !== undefined) {
    updateSet.emergencyContactPhone = patch.emergencyContactPhone.trim().slice(0, 28) || null;
  }
  if (patch.talent !== undefined) updateSet.talent = patch.talent.trim().slice(0, 120) || null;
  if (patch.previousOrganization !== undefined) {
    updateSet.previousOrganization = patch.previousOrganization.trim().slice(0, 120) || null;
  }
  if (patch.nationalId !== undefined) updateSet.nationalId = patch.nationalId.trim().slice(0, 40) || null;

  return withDbRetry('updateRegistrationFullByCode', async () => {
    const rows = await db
      .update(registrations)
      .set(updateSet)
      .where(eq(registrations.trackingCode, trackingCode))
      .returning();
    return rows[0] ? mapRegistrationRow(rows[0]) : null;
  });
}

export async function deleteRegistrationByCode(
  trackingCode: string
): Promise<{ trackingCode: string; status: ApplicationStatus } | null> {
  return withDbRetry('deleteRegistrationByCode', async () => {
    const deleted = await db
      .delete(registrations)
      .where(eq(registrations.trackingCode, trackingCode))
      .returning({
        trackingCode: registrations.trackingCode,
        status: registrations.status,
      });
    const row = deleted[0];
    if (!row) return null;
    return {
      trackingCode: row.trackingCode,
      status: row.status as ApplicationStatus,
    };
  });
}

export async function resetAdminDataPreservingSettingsAndMedia(): Promise<DelegationStats> {
  return withDbRetry('resetAdminDataPreservingSettingsAndMedia', () =>
    db.transaction(async (tx) => {
      await tx.delete(memberDocuments);
      await tx.delete(profileChangeRequests);
      await tx.delete(activityEnrollments);
      await tx.delete(memberNotifications);
      await tx.delete(memberCredentials);
      await tx.delete(memberContent);
      await tx.delete(registrations);
      await tx.delete(scoutOpinions);
      await tx.delete(portalActivities);
      await tx.delete(portalNews);
      await tx.delete(adminCollections);

      const existingStats = await tx
        .select({ seasonYear: delegationStats.seasonYear })
        .from(delegationStats)
        .where(eq(delegationStats.id, 'summary'))
        .limit(1);

      const zeroStats: DelegationStats = {
        membersCount: 0,
        activitiesCount: 0,
        campsCount: 0,
        troopsCount: 0,
        seasonYear: existingStats[0]?.seasonYear || DEFAULT_STATS.seasonYear,
      };

      await tx
        .insert(delegationStats)
        .values({ id: 'summary', ...zeroStats, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: delegationStats.id,
          set: { ...zeroStats, updatedAt: new Date() },
        });

      return zeroStats;
    })
  );
}

export async function batchUpdateRegistrationsByCodes(
  trackingCodes: string[],
  action: 'approve' | 'reject' | 'delete',
  adminNote?: string,
  reviewedBy?: string
): Promise<{ affectedCodes: string[]; approvedDelta: number }> {
  if (trackingCodes.length === 0) {
    return { affectedCodes: [], approvedDelta: 0 };
  }
  const cleanNote = (adminNote ?? '').trim().slice(0, 300);

  return withDbRetry('batchUpdateRegistrationsByCodes', () =>
    db.transaction(async (tx) => {
      const existingRows = await tx
        .select({
          trackingCode: registrations.trackingCode,
          status: registrations.status,
        })
        .from(registrations)
        .where(inArray(registrations.trackingCode, trackingCodes));

      if (existingRows.length === 0) {
        return { affectedCodes: [], approvedDelta: 0 };
      }

      const targetCodes = existingRows.map((r) => r.trackingCode);
      let approvedDelta = 0;

      if (action === 'delete') {
        for (const r of existingRows) {
          if (r.status === 'approved') approvedDelta -= 1;
        }
        await tx.delete(registrations).where(inArray(registrations.trackingCode, targetCodes));
      } else {
        const nextStatus: ApplicationStatus = action === 'approve' ? 'approved' : 'rejected';
        for (const r of existingRows) {
          if (r.status !== 'approved' && nextStatus === 'approved') approvedDelta += 1;
          else if (r.status === 'approved' && nextStatus !== 'approved') approvedDelta -= 1;
        }
        const now = new Date();
        await tx
          .update(registrations)
          .set({
            status: nextStatus,
            updatedAt: now,
            reviewedBy: reviewedBy || null,
            reviewedAt: now,
            ...(cleanNote ? { adminNote: cleanNote } : {}),
            ...(nextStatus === 'rejected' && cleanNote ? { rejectionReason: cleanNote } : {}),
          })
          .where(inArray(registrations.trackingCode, targetCodes));

        if (nextStatus === 'approved') {
          await tx
            .update(memberCredentials)
            .set({ status: 'active', isActive: true, updatedAt: now })
            .where(inArray(memberCredentials.trackingCode, targetCodes));
        } else {
          await tx
            .update(memberCredentials)
            .set({ status: 'rejected', isActive: false, updatedAt: now })
            .where(inArray(memberCredentials.trackingCode, targetCodes));
        }
      }

      return { affectedCodes: targetCodes, approvedDelta };
    })
  );
}

export async function listPublicOpinions(limit = 30): Promise<OpinionsSummary> {
  return withDbRetry('listPublicOpinions', async () => {
    const [rows, statsRows] = await Promise.all([
      db
        .select({
          id: scoutOpinions.id,
          authorName: scoutOpinions.authorName,
          authorRole: scoutOpinions.authorRole,
          rating: scoutOpinions.rating,
          comment: scoutOpinions.comment,
          createdAt: scoutOpinions.createdAt,
        })
        .from(scoutOpinions)
        .orderBy(desc(scoutOpinions.createdAt))
        .limit(Math.min(50, Math.max(1, limit))),
      db
        .select({
          totalCount: sql<number>`count(*)::int`,
          avgRating: sql<number>`coalesce(round(avg(${scoutOpinions.rating})::numeric, 1), 0)::float`,
        })
        .from(scoutOpinions),
    ]);

    const opinions: ScoutOpinionRecord[] = rows.map((r) => ({
      id: r.id,
      authorName: r.authorName,
      authorRole: (r.authorRole as ScoutOpinionRole) || 'visitor',
      rating: r.rating,
      comment: r.comment,
      createdAtMs: r.createdAt.getTime(),
    }));

    return {
      opinions,
      totalCount: Number(statsRows[0]?.totalCount ?? opinions.length),
      averageRating: Number(statsRows[0]?.avgRating ?? 0),
    };
  });
}

export async function insertPublicOpinion(input: {
  authorName: string;
  authorRole: ScoutOpinionRole;
  rating: number;
  comment: string;
}): Promise<ScoutOpinionRecord> {
  return withDbRetry('insertPublicOpinion', async () => {
    const rows = await db
      .insert(scoutOpinions)
      .values({
        authorName: input.authorName,
        authorRole: input.authorRole,
        rating: input.rating,
        comment: input.comment,
      })
      .returning();
    const row = rows[0];
    return {
      id: row.id,
      authorName: row.authorName,
      authorRole: (row.authorRole as ScoutOpinionRole) || 'visitor',
      rating: row.rating,
      comment: row.comment,
      createdAtMs: row.createdAt.getTime(),
    };
  });
}

export async function deleteOpinionById(id: number): Promise<number | null> {
  return withDbRetry('deleteOpinionById', async () => {
    const rows = await db
      .delete(scoutOpinions)
      .where(eq(scoutOpinions.id, id))
      .returning({ id: scoutOpinions.id });
    return rows[0]?.id ?? null;
  });
}

export async function upsertMemberCredential(
  username: string,
  passwordHash: string,
  trackingCode: string,
  fullName: string,
  isActive = true,
  status: MemberAccountStatus = isActive ? 'active' : 'pending'
) {
  const cleanUser = username.trim().toLowerCase();
  return withDbRetry('upsertMemberCredential', async () => {
    const rows = await db
      .insert(memberCredentials)
      .values({
        username: cleanUser,
        passwordHash,
        pendingPasswordHash: null,
        trackingCode,
        fullName,
        status,
        isActive,
        passwordResetRequested: false,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: memberCredentials.username,
        set: {
          passwordHash,
          pendingPasswordHash: null,
          trackingCode,
          fullName,
          status,
          isActive,
          passwordResetRequested: false,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  });
}

export async function getMemberCredentialByUsername(username: string) {
  const cleanUser = username.trim().toLowerCase();
  return withDbRetry('getMemberCredentialByUsername', async () => {
    const rows = await db
      .select()
      .from(memberCredentials)
      .where(eq(memberCredentials.username, cleanUser))
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function getMemberCredentialByTrackingCode(trackingCode: string) {
  return withDbRetry('getMemberCredentialByTrackingCode', async () => {
    const rows = await db
      .select()
      .from(memberCredentials)
      .where(eq(memberCredentials.trackingCode, trackingCode))
      .limit(1);
    return rows[0] ?? null;
  });
}

export async function createMemberSignupRequest(input: {
  username: string;
  passwordHash: string;
  trackingCode: string;
  fullName: string;
}) {
  const cleanUser = input.username.trim().toLowerCase();
  return withDbRetry('createMemberSignupRequest', async () => {
    const rows = await db
      .insert(memberCredentials)
      .values({
        username: cleanUser,
        passwordHash: input.passwordHash,
        pendingPasswordHash: null,
        trackingCode: input.trackingCode,
        fullName: input.fullName,
        status: 'pending',
        isActive: false,
        passwordResetRequested: false,
        adminNote: null,
        updatedAt: new Date(),
      })
      .returning({
        username: memberCredentials.username,
        trackingCode: memberCredentials.trackingCode,
        fullName: memberCredentials.fullName,
        status: memberCredentials.status,
        createdAt: memberCredentials.createdAt,
      });
    return rows[0];
  });
}

export async function requestMemberPasswordReset(
  username: string,
  newPasswordHash: string
) {
  const cleanUser = username.trim().toLowerCase();
  return withDbRetry('requestMemberPasswordReset', async () => {
    const rows = await db
      .update(memberCredentials)
      .set({
        pendingPasswordHash: newPasswordHash,
        passwordResetRequested: true,
        updatedAt: new Date(),
      })
      .where(eq(memberCredentials.username, cleanUser))
      .returning({
        username: memberCredentials.username,
        status: memberCredentials.status,
        passwordResetRequested: memberCredentials.passwordResetRequested,
      });
    return rows[0] ?? null;
  });
}

export async function updateMemberOwnPassword(username: string, passwordHash: string) {
  const cleanUser = username.trim().toLowerCase();
  return withDbRetry('updateMemberOwnPassword', async () => {
    const rows = await db
      .update(memberCredentials)
      .set({
        passwordHash,
        pendingPasswordHash: null,
        passwordResetRequested: false,
        updatedAt: new Date(),
      })
      .where(eq(memberCredentials.username, cleanUser))
      .returning({ username: memberCredentials.username });
    return rows[0]?.username ?? null;
  });
}

export async function listAllMemberCredentials() {
  return withDbRetry('listAllMemberCredentials', async () => {
    const rows = await db
      .select()
      .from(memberCredentials)
      .orderBy(desc(memberCredentials.createdAt))
      .limit(200);
    return rows.map((r) => ({
      username: r.username,
      trackingCode: r.trackingCode,
      fullName: r.fullName,
      status: (r.status as MemberAccountStatus) || (r.isActive ? 'active' : 'pending'),
      isActive: r.isActive,
      passwordResetRequested: r.passwordResetRequested,
      createdAtMs: r.createdAt.getTime(),
    }));
  });
}

export async function listMemberAccountSummaries(): Promise<MemberAccountSummary[]> {
  return withDbRetry('listMemberAccountSummaries', async () => {
    const rows = await db
      .select({
        username: memberCredentials.username,
        trackingCode: memberCredentials.trackingCode,
        fullName: memberCredentials.fullName,
        status: memberCredentials.status,
        isActive: memberCredentials.isActive,
        mustSetPassword: memberCredentials.mustSetPassword,
        emailVerified: memberCredentials.emailVerified,
        phoneVerified: memberCredentials.phoneVerified,
        passwordResetRequested: memberCredentials.passwordResetRequested,
        adminNote: memberCredentials.adminNote,
        createdAt: memberCredentials.createdAt,
        updatedAt: memberCredentials.updatedAt,
        troop: registrations.troop,
        branch: registrations.branch,
        stage: registrations.stage,
        phone: registrations.phone,
        email: registrations.email,
        registrationStatus: registrations.status,
      })
      .from(memberCredentials)
      .innerJoin(registrations, eq(memberCredentials.trackingCode, registrations.trackingCode))
      .orderBy(desc(memberCredentials.updatedAt), desc(memberCredentials.createdAt))
      .limit(300);

    return rows.map((r) => ({
      username: r.username,
      trackingCode: r.trackingCode,
      fullName: r.fullName,
      troop: r.troop,
      branch: r.branch || undefined,
      stage: r.stage as ScoutStage,
      phone: r.phone,
      email: r.email,
      registrationStatus: r.registrationStatus as ApplicationStatus,
      status: (['pending', 'active', 'rejected'].includes(r.status)
        ? r.status
        : r.isActive
        ? 'active'
        : 'pending') as MemberAccountStatus,
      isActive: r.isActive,
      mustSetPassword: r.mustSetPassword,
      emailVerified: r.emailVerified,
      phoneVerified: r.phoneVerified,
      passwordResetRequested: r.passwordResetRequested,
      adminNote: r.adminNote ?? undefined,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    }));
  });
}

export async function issueFreshMemberActivationToken(
  username: string
): Promise<{ username: string; trackingCode: string; rawToken: string; expiresAt: Date } | null> {
  const cleanUser = normalizeAdminUsername(username);
  const gen = generateActivationToken();
  return withDbRetry('issueFreshMemberActivationToken', async () => {
    const rows = await db
      .update(memberCredentials)
      .set({
        activationTokenHash: gen.tokenHash,
        activationTokenExpiresAt: gen.expiresAt,
        mustSetPassword: true,
        status: 'active',
        isActive: true,
        updatedAt: new Date(),
      })
      .where(sql`lower(trim(${memberCredentials.username})) = ${cleanUser}`)
      .returning({
        username: memberCredentials.username,
        trackingCode: memberCredentials.trackingCode,
      });
    const row = rows[0];
    if (!row) return null;
    return {
      username: row.username,
      trackingCode: row.trackingCode,
      rawToken: gen.rawToken,
      expiresAt: gen.expiresAt,
    };
  });
}

export type ActivationFailureReason =
  | 'not_found'
  | 'already_activated'
  | 'inactive'
  | 'expired'
  | 'invalid';

export async function verifyMemberActivationToken(
  username: string,
  rawToken: string
): Promise<
  | { valid: true; fullName: string; trackingCode: string; email: string }
  | { valid: false; reason: ActivationFailureReason }
> {
  const cleanUser = normalizeAdminUsername(username);
  return withDbRetry('verifyMemberActivationToken', async () => {
    const rows = await db
      .select()
      .from(memberCredentials)
      .where(sql`lower(trim(${memberCredentials.username})) = ${cleanUser}`)
      .limit(1);
    const account = rows[0];
    if (!account) {
      return { valid: false as const, reason: 'not_found' as const };
    }
    if (!account.isActive || account.status !== 'active') {
      return { valid: false as const, reason: 'inactive' as const };
    }
    if (!account.mustSetPassword && !account.activationTokenHash) {
      return { valid: false as const, reason: 'already_activated' as const };
    }
    if (!account.activationTokenHash) {
      return { valid: false as const, reason: 'invalid' as const };
    }
    if (!account.activationTokenExpiresAt || account.activationTokenExpiresAt.getTime() < Date.now()) {
      return { valid: false as const, reason: 'expired' as const };
    }
    if (!compareActivationTokenHash(rawToken, account.activationTokenHash)) {
      return { valid: false as const, reason: 'invalid' as const };
    }
    return {
      valid: true as const,
      fullName: account.fullName,
      trackingCode: account.trackingCode,
      email: account.email,
    };
  });
}

export async function completeMemberActivation(
  username: string,
  rawToken: string,
  newPasswordHash: string
): Promise<
  | { ok: true; username: string; trackingCode: string; fullName: string }
  | { ok: false; reason: ActivationFailureReason }
> {
  const cleanUser = normalizeAdminUsername(username);
  return withDbRetry('completeMemberActivation', () =>
    db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(memberCredentials)
        .where(sql`lower(trim(${memberCredentials.username})) = ${cleanUser}`)
        .limit(1);
      const account = rows[0];
      if (!account) {
        return { ok: false as const, reason: 'not_found' as const };
      }
      if (!account.isActive || account.status !== 'active') {
        return { ok: false as const, reason: 'inactive' as const };
      }
      if (!account.mustSetPassword && !account.activationTokenHash) {
        return { ok: false as const, reason: 'already_activated' as const };
      }
      if (!account.activationTokenHash) {
        return { ok: false as const, reason: 'invalid' as const };
      }
      if (!account.activationTokenExpiresAt || account.activationTokenExpiresAt.getTime() < Date.now()) {
        return { ok: false as const, reason: 'expired' as const };
      }
      if (!compareActivationTokenHash(rawToken, account.activationTokenHash)) {
        return { ok: false as const, reason: 'invalid' as const };
      }

      const consumed = await tx
        .update(memberCredentials)
        .set({
          passwordHash: newPasswordHash,
          mustSetPassword: false,
          activationTokenHash: null,
          activationTokenExpiresAt: null,
          emailVerified: true,
          passwordResetRequested: false,
          pendingPasswordHash: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(memberCredentials.username, account.username),
            eq(memberCredentials.activationTokenHash, account.activationTokenHash)
          )
        )
        .returning({ username: memberCredentials.username });

      if (!consumed[0]) {
        return { ok: false as const, reason: 'already_activated' as const };
      }

      return {
        ok: true as const,
        username: account.username,
        trackingCode: account.trackingCode,
        fullName: account.fullName,
      };
    })
  );
}

export async function setMemberPasswordDirectly(
  username: string,
  newPasswordHash: string
): Promise<MemberAccountSummary | null> {
  const cleanUser = username.trim().toLowerCase();
  return withDbRetry('setMemberPasswordDirectly', async () => {
    const updated = await db
      .update(memberCredentials)
      .set({
        passwordHash: newPasswordHash,
        mustSetPassword: false,
        activationTokenHash: null,
        activationTokenExpiresAt: null,
        passwordResetRequested: false,
        pendingPasswordHash: null,
        status: 'active',
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(memberCredentials.username, cleanUser))
      .returning({ trackingCode: memberCredentials.trackingCode });
    if (!updated[0]) return null;
    await db.insert(memberNotifications).values({
      trackingCode: updated[0].trackingCode,
      type: 'account_activated',
      titleAr: 'تم تفعيل حسابك وتعيين كلمة المرور',
      titleFr: 'Votre compte a été activé',
      bodyAr: `تم تفعيل حسابك (${cleanUser}) من طرف الإدارة. يمكنك الآن تسجيل الدخول مباشرة بكلمة المرور الجديدة.`,
      bodyFr: `Votre compte (${cleanUser}) a été activé par l’administration. Vous pouvez vous connecter immédiatement.`,
      isRead: false,
    }).catch(() => {});
    const summaries = await listMemberAccountSummaries();
    return summaries.find((s) => s.username === cleanUser) ?? null;
  });
}

export type MemberAccountAdminAction =
  | 'approve'
  | 'reject'
  | 'suspend'
  | 'approve_reset'
  | 'reject_reset';

export async function applyMemberAccountAction(
  username: string,
  action: MemberAccountAdminAction,
  adminNote?: string
): Promise<{
  account: MemberAccountSummary;
  activationToken?: string;
  activationExpiresAtMs?: number;
} | null> {
  const cleanUser = normalizeAdminUsername(username);
  const cleanNote = typeof adminNote === 'string' ? adminNote.trim().slice(0, 300) : undefined;
  return withDbRetry('applyMemberAccountAction', async () => {
    const existingRows = await db
      .select()
      .from(memberCredentials)
      .where(sql`lower(trim(${memberCredentials.username})) = ${cleanUser}`)
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return null;

    const now = new Date();
    const patch: Partial<typeof memberCredentials.$inferInsert> = {
      updatedAt: now,
    };
    if (cleanNote !== undefined) {
      patch.adminNote = cleanNote;
    }

    let activationToken: string | undefined;
    let activationExpiresAtMs: number | undefined;

    if (action === 'approve') {
      patch.status = 'active';
      patch.isActive = true;
      if (existing.passwordResetRequested && existing.pendingPasswordHash) {
        patch.passwordHash = existing.pendingPasswordHash;
        patch.pendingPasswordHash = null;
        patch.passwordResetRequested = false;
      } else if (existing.mustSetPassword) {
        const hasValidActiveToken = Boolean(
          existing.activationTokenHash &&
            existing.activationTokenExpiresAt &&
            existing.activationTokenExpiresAt.getTime() > now.getTime()
        );
        if (!hasValidActiveToken || !existing.isActive || existing.status !== 'active') {
          const gen = generateActivationToken();
          activationToken = gen.rawToken;
          activationExpiresAtMs = gen.expiresAt.getTime();
          patch.activationTokenHash = gen.tokenHash;
          patch.activationTokenExpiresAt = gen.expiresAt;
        }
      }
    } else if (action === 'reject') {
      patch.status = 'rejected';
      patch.isActive = false;
      patch.pendingPasswordHash = null;
      patch.passwordResetRequested = false;
    } else if (action === 'suspend') {
      patch.status = 'pending';
      patch.isActive = false;
    } else if (action === 'approve_reset') {
      if (existing.pendingPasswordHash) {
        patch.passwordHash = existing.pendingPasswordHash;
      }
      patch.pendingPasswordHash = null;
      patch.passwordResetRequested = false;
      patch.status = 'active';
      patch.isActive = true;
    } else if (action === 'reject_reset') {
      patch.pendingPasswordHash = null;
      patch.passwordResetRequested = false;
    }

    await db
      .update(memberCredentials)
      .set(patch)
      .where(eq(memberCredentials.username, existing.username));

    const summaries = await listMemberAccountSummaries();
    const account = summaries.find((s) => s.username === existing.username);
    if (!account) return null;
    return {
      account,
      activationToken,
      activationExpiresAtMs,
    };
  });
}

export async function updateMemberOwnProfile(
  trackingCode: string,
  payload: MemberProfileUpdatePayload
): Promise<RegistrationRecord | null> {
  const safePhoto =
    payload.photoDataUrl === undefined
      ? undefined
      : payload.photoDataUrl &&
        payload.photoDataUrl.length <= MAX_PHOTO_DATA_URL_LENGTH &&
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(payload.photoDataUrl)
      ? payload.photoDataUrl
      : null;

  return withDbRetry('updateMemberOwnProfile', async () => {
    const updateSet: Partial<typeof registrations.$inferInsert> = {
      phone: payload.phone.trim().slice(0, 28),
      whatsapp: payload.whatsapp ? payload.whatsapp.trim().slice(0, 28) : null,
      email: payload.email.trim().toLowerCase().slice(0, 120),
      city: payload.city.trim().slice(0, 80),
      address: payload.address ? payload.address.trim().slice(0, 200) : null,
      educationLevel: payload.educationLevel.trim().slice(0, 80),
      schoolName: payload.schoolName ? payload.schoolName.trim().slice(0, 120) : null,
      guardianName: payload.guardianName ? payload.guardianName.trim().slice(0, 120) : null,
      guardianPhone: payload.guardianPhone ? payload.guardianPhone.trim().slice(0, 28) : null,
      emergencyContactName: payload.emergencyContactName
        ? payload.emergencyContactName.trim().slice(0, 100)
        : null,
      emergencyContactPhone: payload.emergencyContactPhone
        ? payload.emergencyContactPhone.trim().slice(0, 28)
        : null,
      talent: payload.talent ? payload.talent.trim().slice(0, 120) : null,
      updatedAt: new Date(),
    };
    if (safePhoto !== undefined) {
      updateSet.photoDataUrl = safePhoto;
      updateSet.hasPhoto = Boolean(safePhoto);
    }

    const updated = await db
      .update(registrations)
      .set(updateSet)
      .where(eq(registrations.trackingCode, trackingCode))
      .returning();

    const row = updated[0];
    return row ? mapRegistrationRow(row) : null;
  });
}

export async function getRegistrationByTrackingCodeFull(
  trackingCode: string
): Promise<RegistrationRecord | null> {
  return withDbRetry('getRegistrationByTrackingCodeFull', async () => {
    const rows = await db
      .select()
      .from(registrations)
      .where(eq(registrations.trackingCode, trackingCode))
      .limit(1);
    const row = rows[0];
    return row ? mapRegistrationRow(row) : null;
  });
}

// ================= Member Notifications =================
export async function listMemberNotifications(
  trackingCode: string,
  limitCount = 50
): Promise<MemberNotificationRecord[]> {
  return withDbRetry('listMemberNotifications', async () => {
    const rows = await db
      .select()
      .from(memberNotifications)
      .where(eq(memberNotifications.trackingCode, trackingCode))
      .orderBy(desc(memberNotifications.createdAt), desc(memberNotifications.id))
      .limit(limitCount);
    return rows.map((r) => ({
      id: r.id,
      trackingCode: r.trackingCode,
      type: r.type,
      titleAr: r.titleAr,
      titleFr: r.titleFr || r.titleAr,
      bodyAr: r.bodyAr,
      bodyFr: r.bodyFr || r.bodyAr,
      isRead: r.isRead,
      createdAtMs: r.createdAt.getTime(),
    }));
  });
}

export async function markMemberNotificationRead(
  id: number,
  trackingCode: string
): Promise<boolean> {
  return withDbRetry('markMemberNotificationRead', async () => {
    const rows = await db
      .update(memberNotifications)
      .set({ isRead: true })
      .where(
        and(
          eq(memberNotifications.id, id),
          eq(memberNotifications.trackingCode, trackingCode)
        )
      )
      .returning({ id: memberNotifications.id });
    return rows.length > 0;
  });
}

export async function markAllMemberNotificationsRead(trackingCode: string): Promise<void> {
  return withDbRetry('markAllMemberNotificationsRead', async () => {
    await db
      .update(memberNotifications)
      .set({ isRead: true })
      .where(eq(memberNotifications.trackingCode, trackingCode));
  });
}

// ================= Activity Enrollments =================
export async function listMemberActivityEnrollments(
  trackingCode: string
): Promise<ActivityEnrollmentRecord[]> {
  return withDbRetry('listMemberActivityEnrollments', async () => {
    const rows = await db
      .select({
        id: activityEnrollments.id,
        activityId: activityEnrollments.activityId,
        activityTitleAr: portalActivities.titleAr,
        activityTitleFr: portalActivities.titleFr,
        activityDate: portalActivities.activityDate,
        trackingCode: activityEnrollments.trackingCode,
        memberName: activityEnrollments.memberName,
        note: activityEnrollments.note,
        status: activityEnrollments.status,
        adminNote: activityEnrollments.adminNote,
        reviewedBy: activityEnrollments.reviewedBy,
        reviewedAt: activityEnrollments.reviewedAt,
        createdAt: activityEnrollments.createdAt,
        updatedAt: activityEnrollments.updatedAt,
      })
      .from(activityEnrollments)
      .leftJoin(portalActivities, eq(activityEnrollments.activityId, portalActivities.id))
      .where(eq(activityEnrollments.trackingCode, trackingCode))
      .orderBy(desc(activityEnrollments.createdAt));

    return rows.map((r) => ({
      id: r.id,
      activityId: r.activityId,
      activityTitleAr: r.activityTitleAr ?? undefined,
      activityTitleFr: r.activityTitleFr ?? undefined,
      activityDate: r.activityDate ?? undefined,
      trackingCode: r.trackingCode,
      memberName: r.memberName,
      note: r.note,
      status: r.status as EnrollmentStatus,
      adminNote: r.adminNote,
      reviewedBy: r.reviewedBy ?? undefined,
      reviewedAtMs: r.reviewedAt ? r.reviewedAt.getTime() : undefined,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    }));
  });
}

export async function listAllActivityEnrollments(): Promise<ActivityEnrollmentRecord[]> {
  return withDbRetry('listAllActivityEnrollments', async () => {
    const rows = await db
      .select({
        id: activityEnrollments.id,
        activityId: activityEnrollments.activityId,
        activityTitleAr: portalActivities.titleAr,
        activityTitleFr: portalActivities.titleFr,
        activityDate: portalActivities.activityDate,
        trackingCode: activityEnrollments.trackingCode,
        memberName: activityEnrollments.memberName,
        note: activityEnrollments.note,
        status: activityEnrollments.status,
        adminNote: activityEnrollments.adminNote,
        reviewedBy: activityEnrollments.reviewedBy,
        reviewedAt: activityEnrollments.reviewedAt,
        createdAt: activityEnrollments.createdAt,
        updatedAt: activityEnrollments.updatedAt,
      })
      .from(activityEnrollments)
      .leftJoin(portalActivities, eq(activityEnrollments.activityId, portalActivities.id))
      .orderBy(desc(activityEnrollments.createdAt))
      .limit(200);

    return rows.map((r) => ({
      id: r.id,
      activityId: r.activityId,
      activityTitleAr: r.activityTitleAr ?? undefined,
      activityTitleFr: r.activityTitleFr ?? undefined,
      activityDate: r.activityDate ?? undefined,
      trackingCode: r.trackingCode,
      memberName: r.memberName,
      note: r.note,
      status: r.status as EnrollmentStatus,
      adminNote: r.adminNote,
      reviewedBy: r.reviewedBy ?? undefined,
      reviewedAtMs: r.reviewedAt ? r.reviewedAt.getTime() : undefined,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    }));
  });
}

export async function createActivityEnrollment(input: {
  activityId: number;
  trackingCode: string;
  memberName: string;
  note?: string;
}): Promise<{ ok: true; record: ActivityEnrollmentRecord } | { ok: false; reason: 'activity_not_found' | 'already_enrolled' }> {
  return withDbRetry('createActivityEnrollment', () =>
    db.transaction(async (tx) => {
      const actRows = await tx
        .select()
        .from(portalActivities)
        .where(eq(portalActivities.id, input.activityId))
        .limit(1);
      const act = actRows[0];
      if (!act) return { ok: false as const, reason: 'activity_not_found' as const };

      const existing = await tx
        .select({ id: activityEnrollments.id })
        .from(activityEnrollments)
        .where(
          and(
            eq(activityEnrollments.activityId, input.activityId),
            eq(activityEnrollments.trackingCode, input.trackingCode)
          )
        )
        .limit(1);
      if (existing.length > 0) {
        return { ok: false as const, reason: 'already_enrolled' as const };
      }

      const inserted = await tx
        .insert(activityEnrollments)
        .values({
          activityId: input.activityId,
          trackingCode: input.trackingCode,
          memberName: input.memberName.trim().slice(0, 100),
          note: (input.note ?? '').trim().slice(0, 300),
          status: 'pending',
          adminNote: '',
        })
        .returning();
      const row = inserted[0];
      return {
        ok: true as const,
        record: {
          id: row.id,
          activityId: row.activityId,
          activityTitleAr: act.titleAr,
          activityTitleFr: act.titleFr,
          activityDate: act.activityDate,
          trackingCode: row.trackingCode,
          memberName: row.memberName,
          note: row.note,
          status: row.status as EnrollmentStatus,
          adminNote: row.adminNote,
          createdAtMs: row.createdAt.getTime(),
          updatedAtMs: row.updatedAt.getTime(),
        },
      };
    })
  );
}

export async function reviewActivityEnrollment(
  id: number,
  status: 'approved' | 'rejected',
  adminNote: string,
  reviewedBy: string
): Promise<ActivityEnrollmentRecord | null> {
  const cleanNote = adminNote.trim().slice(0, 300);
  const now = new Date();
  return withDbRetry('reviewActivityEnrollment', () =>
    db.transaction(async (tx) => {
      const updated = await tx
        .update(activityEnrollments)
        .set({
          status,
          adminNote: cleanNote,
          reviewedBy,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(activityEnrollments.id, id))
        .returning();
      const row = updated[0];
      if (!row) return null;

      const actRows = await tx
        .select({ titleAr: portalActivities.titleAr, titleFr: portalActivities.titleFr, activityDate: portalActivities.activityDate })
        .from(portalActivities)
        .where(eq(portalActivities.id, row.activityId))
        .limit(1);
      const act = actRows[0];

      await tx.insert(memberNotifications).values({
        trackingCode: row.trackingCode,
        type: status === 'approved' ? 'enrollment_approved' : 'enrollment_rejected',
        titleAr:
          status === 'approved'
            ? 'تم قبول طلب مشاركتك في النشاط'
            : 'تحديث حول طلب المشاركة في النشاط',
        titleFr:
          status === 'approved'
            ? 'Participation à l’activité acceptée'
            : 'Mise à jour de votre demande de participation',
        bodyAr: `${act?.titleAr || 'نشاط كشفي'}: ${status === 'approved' ? 'تم قبول مشاركتك.' : 'لم تتم الموافقة على الطلب.'}${cleanNote ? ` ملاحظة: ${cleanNote}` : ''}`,
        bodyFr: `${act?.titleFr || 'Activité scoute'} : ${status === 'approved' ? 'participation acceptée.' : 'demande non retenue.'}${cleanNote ? ` Note : ${cleanNote}` : ''}`,
        isRead: false,
      });

      return {
        id: row.id,
        activityId: row.activityId,
        activityTitleAr: act?.titleAr,
        activityTitleFr: act?.titleFr,
        activityDate: act?.activityDate,
        trackingCode: row.trackingCode,
        memberName: row.memberName,
        note: row.note,
        status: row.status as EnrollmentStatus,
        adminNote: row.adminNote,
        reviewedBy: row.reviewedBy ?? undefined,
        reviewedAtMs: row.reviewedAt ? row.reviewedAt.getTime() : undefined,
        createdAtMs: row.createdAt.getTime(),
        updatedAtMs: row.updatedAt.getTime(),
      };
    })
  );
}

// ================= Profile Change Requests (Sensitive Fields) =================
const ALLOWED_SENSITIVE_FIELD_SET = new Set<SensitiveProfileField>([
  'fullName',
  'birthDate',
  'nationalId',
  'branch',
  'troop',
  'stage',
  'patrol',
]);

export async function listMemberProfileChangeRequests(
  trackingCode: string
): Promise<ProfileChangeRequestRecord[]> {
  return withDbRetry('listMemberProfileChangeRequests', async () => {
    const rows = await db
      .select()
      .from(profileChangeRequests)
      .where(eq(profileChangeRequests.trackingCode, trackingCode))
      .orderBy(desc(profileChangeRequests.createdAt));
    return rows.map((r) => ({
      id: r.id,
      trackingCode: r.trackingCode,
      memberName: r.memberName,
      fieldName: r.fieldName as SensitiveProfileField,
      oldValue: r.oldValue,
      newValue: r.newValue,
      reason: r.reason,
      status: r.status as EnrollmentStatus,
      adminNote: r.adminNote,
      reviewedBy: r.reviewedBy ?? undefined,
      reviewedAtMs: r.reviewedAt ? r.reviewedAt.getTime() : undefined,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    }));
  });
}

export async function listAllProfileChangeRequests(): Promise<ProfileChangeRequestRecord[]> {
  return withDbRetry('listAllProfileChangeRequests', async () => {
    const rows = await db
      .select()
      .from(profileChangeRequests)
      .orderBy(desc(profileChangeRequests.createdAt))
      .limit(200);
    return rows.map((r) => ({
      id: r.id,
      trackingCode: r.trackingCode,
      memberName: r.memberName,
      fieldName: r.fieldName as SensitiveProfileField,
      oldValue: r.oldValue,
      newValue: r.newValue,
      reason: r.reason,
      status: r.status as EnrollmentStatus,
      adminNote: r.adminNote,
      reviewedBy: r.reviewedBy ?? undefined,
      reviewedAtMs: r.reviewedAt ? r.reviewedAt.getTime() : undefined,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    }));
  });
}

export async function createProfileChangeRequest(input: {
  trackingCode: string;
  memberName: string;
  fieldName: SensitiveProfileField;
  oldValue: string;
  newValue: string;
  reason?: string;
}): Promise<ProfileChangeRequestRecord> {
  if (!ALLOWED_SENSITIVE_FIELD_SET.has(input.fieldName)) {
    throw new Error('Invalid profile field name.');
  }
  return withDbRetry('createProfileChangeRequest', async () => {
    const rows = await db
      .insert(profileChangeRequests)
      .values({
        trackingCode: input.trackingCode,
        memberName: input.memberName.trim().slice(0, 100),
        fieldName: input.fieldName,
        oldValue: input.oldValue.trim().slice(0, 150),
        newValue: input.newValue.trim().slice(0, 150),
        reason: (input.reason ?? '').trim().slice(0, 300),
        status: 'pending',
        adminNote: '',
      })
      .returning();
    const r = rows[0];
    return {
      id: r.id,
      trackingCode: r.trackingCode,
      memberName: r.memberName,
      fieldName: r.fieldName as SensitiveProfileField,
      oldValue: r.oldValue,
      newValue: r.newValue,
      reason: r.reason,
      status: r.status as EnrollmentStatus,
      adminNote: r.adminNote,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    };
  });
}

export async function reviewProfileChangeRequest(
  id: number,
  status: 'approved' | 'rejected',
  adminNote: string,
  reviewedBy: string
): Promise<ProfileChangeRequestRecord | null> {
  const cleanNote = adminNote.trim().slice(0, 300);
  const now = new Date();

  return withDbRetry('reviewProfileChangeRequest', () =>
    db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(profileChangeRequests)
        .where(eq(profileChangeRequests.id, id))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) return null;

      if (status === 'approved' && existing.status !== 'approved') {
        const field = existing.fieldName as SensitiveProfileField;
        const val = existing.newValue.trim();
        const patch: Partial<typeof registrations.$inferInsert> = { updatedAt: now };
        if (field === 'fullName') patch.fullName = val.slice(0, 100);
        else if (field === 'birthDate') patch.birthDate = val.slice(0, 20);
        else if (field === 'nationalId') patch.nationalId = val.slice(0, 40) || null;
        else if (field === 'branch') patch.branch = val.slice(0, 100);
        else if (field === 'troop') patch.troop = val.slice(0, 80);
        else if (field === 'patrol') patch.patrol = val.slice(0, 80) || null;
        else if (
          field === 'stage' &&
          ['baraem', 'ashbal', 'kashaf', 'motaqadem', 'jawwala', 'qada'].includes(val)
        ) {
          patch.stage = val;
        }
        await tx
          .update(registrations)
          .set(patch)
          .where(eq(registrations.trackingCode, existing.trackingCode));

        if (field === 'fullName') {
          await tx
            .update(memberCredentials)
            .set({ fullName: val.slice(0, 100), updatedAt: now })
            .where(eq(memberCredentials.trackingCode, existing.trackingCode));
        }
      }

      const updatedRows = await tx
        .update(profileChangeRequests)
        .set({
          status,
          adminNote: cleanNote,
          reviewedBy,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(profileChangeRequests.id, id))
        .returning();
      const r = updatedRows[0];

      await tx.insert(memberNotifications).values({
        trackingCode: r.trackingCode,
        type: status === 'approved' ? 'profile_change_approved' : 'profile_change_rejected',
        titleAr:
          status === 'approved'
            ? 'تمت الموافقة على تعديل بياناتك'
            : 'تم رفض طلب تعديل البيانات',
        titleFr:
          status === 'approved'
            ? 'Modification de profil approuvée'
            : 'Demande de modification refusée',
        bodyAr:
          status === 'approved'
            ? `تم تحديث الحقل (${r.fieldName}) إلى: ${r.newValue}.${cleanNote ? ` ملاحظة: ${cleanNote}` : ''}`
            : `لم تتم الموافقة على تغيير (${r.fieldName}).${cleanNote ? ` السبب: ${cleanNote}` : ''}`,
        bodyFr:
          status === 'approved'
            ? `Le champ (${r.fieldName}) a été mis à jour vers : ${r.newValue}.`
            : `La modification du champ (${r.fieldName}) a été refusée.`,
        isRead: false,
      });

      return {
        id: r.id,
        trackingCode: r.trackingCode,
        memberName: r.memberName,
        fieldName: r.fieldName as SensitiveProfileField,
        oldValue: r.oldValue,
        newValue: r.newValue,
        reason: r.reason,
        status: r.status as EnrollmentStatus,
        adminNote: r.adminNote,
        reviewedBy: r.reviewedBy ?? undefined,
        reviewedAtMs: r.reviewedAt ? r.reviewedAt.getTime() : undefined,
        createdAtMs: r.createdAt.getTime(),
        updatedAtMs: r.updatedAt.getTime(),
      };
    })
  );
}

// ================= Member Documents & Certificates =================
export async function listMemberDocuments(trackingCode?: string): Promise<MemberDocumentRecord[]> {
  return withDbRetry('listMemberDocuments', async () => {
    const base = db.select().from(memberDocuments);
    const rows = trackingCode
      ? await base
          .where(eq(memberDocuments.trackingCode, trackingCode))
          .orderBy(desc(memberDocuments.createdAt))
          .limit(100)
      : await base.orderBy(desc(memberDocuments.createdAt)).limit(200);
    return rows.map((r) => ({
      id: r.id,
      trackingCode: r.trackingCode,
      kind: r.kind as MemberDocumentKind,
      titleAr: r.titleAr,
      titleFr: r.titleFr || r.titleAr,
      fileName: r.fileName,
      mimeType: r.mimeType,
      fileDataUrl: r.fileDataUrl,
      issuedBy: r.issuedBy,
      createdAtMs: r.createdAt.getTime(),
    }));
  });
}

export async function insertMemberDocument(input: {
  trackingCode: string;
  kind: MemberDocumentKind;
  titleAr: string;
  titleFr?: string;
  fileName: string;
  mimeType: string;
  fileDataUrl: string;
  issuedBy: string;
}): Promise<MemberDocumentRecord> {
  if (!isSafeDocumentDataUrl(input.fileDataUrl)) {
    throw new Error('Invalid document format or size exceeds limit.');
  }
  return withDbRetry('insertMemberDocument', () =>
    db.transaction(async (tx) => {
      const rows = await tx
        .insert(memberDocuments)
        .values({
          trackingCode: input.trackingCode,
          kind: input.kind,
          titleAr: input.titleAr.trim().slice(0, 140),
          titleFr: (input.titleFr ?? '').trim().slice(0, 140),
          fileName: input.fileName.trim().slice(0, 120),
          mimeType: input.mimeType,
          fileDataUrl: input.fileDataUrl,
          issuedBy: input.issuedBy.trim().slice(0, 80),
        })
        .returning();
      const r = rows[0];

      await tx.insert(memberNotifications).values({
        trackingCode: r.trackingCode,
        type: 'document_issued',
        titleAr: 'تمت إضافة وثيقة أو شهادة جديدة إلى ملفك',
        titleFr: 'Un nouveau document a été ajouté à votre dossier',
        bodyAr: `يمكنك الآن معاينة وتحميل: ${r.titleAr}`,
        bodyFr: `Vous pouvez désormais consulter et télécharger : ${r.titleFr || r.titleAr}`,
        isRead: false,
      });

      return {
        id: r.id,
        trackingCode: r.trackingCode,
        kind: r.kind as MemberDocumentKind,
        titleAr: r.titleAr,
        titleFr: r.titleFr || r.titleAr,
        fileName: r.fileName,
        mimeType: r.mimeType,
        fileDataUrl: r.fileDataUrl,
        issuedBy: r.issuedBy,
        createdAtMs: r.createdAt.getTime(),
      };
    })
  );
}

export async function deleteMemberDocumentById(id: number): Promise<number | null> {
  return withDbRetry('deleteMemberDocumentById', async () => {
    const rows = await db
      .delete(memberDocuments)
      .where(eq(memberDocuments.id, id))
      .returning({ id: memberDocuments.id });
    return rows[0]?.id ?? null;
  });
}

export async function deleteMemberCredential(username: string) {
  const cleanUser = username.trim().toLowerCase();
  return withDbRetry('deleteMemberCredential', async () => {
    const rows = await db
      .delete(memberCredentials)
      .where(eq(memberCredentials.username, cleanUser))
      .returning({ username: memberCredentials.username });
    return rows[0]?.username ?? null;
  });
}

function mapMemberContentRow(row: typeof memberContent.$inferSelect): MemberContentRecord {
  return {
    id: row.id,
    kind: (['notice', 'decision', 'anthem'].includes(row.kind)
      ? row.kind
      : 'notice') as MemberContentKind,
    refNumber: row.refNumber,
    title: row.title,
    body: row.body,
    dateLabel: row.dateLabel,
    categoryLabel: row.categoryLabel,
    audioUrl: row.audioUrl ?? undefined,
    isPublished: row.isPublished,
    createdAtMs: row.createdAt.getTime(),
    updatedAtMs: row.updatedAt.getTime(),
  };
}

export async function listMemberContent(options?: {
  kind?: MemberContentKind;
  publishedOnly?: boolean;
  limitCount?: number;
}): Promise<MemberContentRecord[]> {
  const limitCount = options?.limitCount ?? 120;
  return withDbRetry('listMemberContent', async () => {
    const rows = await db
      .select()
      .from(memberContent)
      .orderBy(desc(memberContent.createdAt), desc(memberContent.id))
      .limit(limitCount);
    return rows
      .filter((r) => (!options?.kind || r.kind === options.kind) && (!options?.publishedOnly || r.isPublished))
      .map(mapMemberContentRow);
  });
}

export interface MemberContentInput {
  kind: MemberContentKind;
  refNumber?: string;
  title: string;
  body: string;
  dateLabel?: string;
  categoryLabel?: string;
  audioUrl?: string | null;
  isPublished?: boolean;
}

export async function insertMemberContent(input: MemberContentInput): Promise<MemberContentRecord> {
  return withDbRetry('insertMemberContent', async () => {
    const rows = await db
      .insert(memberContent)
      .values({
        kind: input.kind,
        refNumber: (input.refNumber ?? '').trim().slice(0, 60),
        title: input.title.trim().slice(0, 180),
        body: input.body.trim().slice(0, 8000),
        dateLabel: (input.dateLabel ?? '').trim().slice(0, 40) || new Date().toISOString().slice(0, 10),
        categoryLabel: (input.categoryLabel ?? '').trim().slice(0, 80),
        audioUrl: input.audioUrl
          ? input.audioUrl.trim().startsWith('data:')
            ? input.audioUrl.trim().slice(0, 3_000_000)
            : input.audioUrl.trim().slice(0, 1000)
          : null,
        isPublished: input.isPublished !== false,
        updatedAt: new Date(),
      })
      .returning();
    return mapMemberContentRow(rows[0]);
  });
}

export async function updateMemberContentById(
  id: number,
  input: MemberContentInput
): Promise<MemberContentRecord | null> {
  return withDbRetry('updateMemberContentById', async () => {
    const rows = await db
      .update(memberContent)
      .set({
        kind: input.kind,
        refNumber: (input.refNumber ?? '').trim().slice(0, 60),
        title: input.title.trim().slice(0, 180),
        body: input.body.trim().slice(0, 8000),
        dateLabel: (input.dateLabel ?? '').trim().slice(0, 40) || new Date().toISOString().slice(0, 10),
        categoryLabel: (input.categoryLabel ?? '').trim().slice(0, 80),
        audioUrl: input.audioUrl
          ? input.audioUrl.trim().startsWith('data:')
            ? input.audioUrl.trim().slice(0, 3_000_000)
            : input.audioUrl.trim().slice(0, 1000)
          : null,
        isPublished: input.isPublished !== false,
        updatedAt: new Date(),
      })
      .where(eq(memberContent.id, id))
      .returning();
    return rows[0] ? mapMemberContentRow(rows[0]) : null;
  });
}

export async function deleteMemberContentById(id: number): Promise<number | null> {
  return withDbRetry('deleteMemberContentById', async () => {
    const rows = await db
      .delete(memberContent)
      .where(eq(memberContent.id, id))
      .returning({ id: memberContent.id });
    return rows[0]?.id ?? null;
  });
}

function mapPortalActivityRow(row: typeof portalActivities.$inferSelect): PortalActivityRecord {
  const safeImg =
    row.imageUrl && isSafeImageUrlOrDataUrl(row.imageUrl) ? row.imageUrl : undefined;
  return {
    id: row.id,
    titleAr: row.titleAr,
    titleFr: row.titleFr || row.titleAr,
    descriptionAr: row.descriptionAr,
    descriptionFr: row.descriptionFr || row.descriptionAr,
    category: (['camp', 'community', 'training', 'cultural'].includes(row.category)
      ? row.category
      : 'camp') as ActivityCategory,
    date: row.activityDate,
    locationAr: row.locationAr,
    locationFr: row.locationFr || row.locationAr,
    imageUrl: safeImg,
    participantsCount: row.participantsCount,
    createdAtMs: row.createdAt.getTime(),
    updatedAtMs: row.updatedAt.getTime(),
  };
}

export async function listPortalActivities(limitCount = 60): Promise<PortalActivityRecord[]> {
  return withDbRetry('listPortalActivities', async () => {
    const rows = await db
      .select()
      .from(portalActivities)
      .orderBy(desc(portalActivities.createdAt), desc(portalActivities.id))
      .limit(limitCount);
    return rows.map(mapPortalActivityRow);
  });
}

export interface PortalActivityInput {
  titleAr: string;
  titleFr?: string;
  descriptionAr: string;
  descriptionFr?: string;
  category: ActivityCategory;
  date?: string;
  locationAr?: string;
  locationFr?: string;
  imageUrl?: string | null;
  participantsCount?: number;
}

export async function insertPortalActivity(
  input: PortalActivityInput
): Promise<PortalActivityRecord> {
  const cleanImage = input.imageUrl ? input.imageUrl.trim() : '';
  if (cleanImage && !isSafeImageUrlOrDataUrl(cleanImage)) {
    throw new Error('Invalid image URL or image exceeds maximum size (240KB).');
  }
  const count = Number.isFinite(input.participantsCount)
    ? Math.max(0, Math.min(100_000, Math.round(Number(input.participantsCount))))
    : 0;
  return withDbRetry('insertPortalActivity', async () => {
    const rows = await db
      .insert(portalActivities)
      .values({
        titleAr: input.titleAr.trim().slice(0, 140),
        titleFr: (input.titleFr ?? '').trim().slice(0, 140),
        descriptionAr: input.descriptionAr.trim().slice(0, 1200),
        descriptionFr: (input.descriptionFr ?? '').trim().slice(0, 1200),
        category: input.category,
        activityDate: (input.date ?? '').trim().slice(0, 32),
        locationAr: (input.locationAr ?? '').trim().slice(0, 120),
        locationFr: (input.locationFr ?? '').trim().slice(0, 120),
        imageUrl: cleanImage || null,
        participantsCount: count,
        updatedAt: new Date(),
      })
      .returning();
    return mapPortalActivityRow(rows[0]);
  });
}

export async function updatePortalActivityById(
  id: number,
  input: PortalActivityInput
): Promise<PortalActivityRecord | null> {
  const cleanImage = input.imageUrl ? input.imageUrl.trim() : '';
  if (cleanImage && !isSafeImageUrlOrDataUrl(cleanImage)) {
    throw new Error('Invalid image URL or image exceeds maximum size (240KB).');
  }
  const count = Number.isFinite(input.participantsCount)
    ? Math.max(0, Math.min(100_000, Math.round(Number(input.participantsCount))))
    : 0;
  return withDbRetry('updatePortalActivityById', async () => {
    const rows = await db
      .update(portalActivities)
      .set({
        titleAr: input.titleAr.trim().slice(0, 140),
        titleFr: (input.titleFr ?? '').trim().slice(0, 140),
        descriptionAr: input.descriptionAr.trim().slice(0, 1200),
        descriptionFr: (input.descriptionFr ?? '').trim().slice(0, 1200),
        category: input.category,
        activityDate: (input.date ?? '').trim().slice(0, 32),
        locationAr: (input.locationAr ?? '').trim().slice(0, 120),
        locationFr: (input.locationFr ?? '').trim().slice(0, 120),
        imageUrl: cleanImage || null,
        participantsCount: count,
        updatedAt: new Date(),
      })
      .where(eq(portalActivities.id, id))
      .returning();
    return rows[0] ? mapPortalActivityRow(rows[0]) : null;
  });
}

export async function deletePortalActivityById(id: number): Promise<number | null> {
  return withDbRetry('deletePortalActivityById', async () => {
    const rows = await db
      .delete(portalActivities)
      .where(eq(portalActivities.id, id))
      .returning({ id: portalActivities.id });
    return rows[0]?.id ?? null;
  });
}

function mapPortalNewsRow(row: typeof portalNews.$inferSelect): PortalNewsRecord {
  const safeImg =
    row.imageUrl && isSafeImageUrlOrDataUrl(row.imageUrl) ? row.imageUrl : undefined;
  return {
    id: row.id,
    tagAr: row.tagAr,
    tagFr: row.tagFr || row.tagAr,
    titleAr: row.titleAr,
    titleFr: row.titleFr || row.titleAr,
    summaryAr: row.summaryAr,
    summaryFr: row.summaryFr || row.summaryAr,
    dateLabel: row.dateLabel,
    imageUrl: safeImg,
    isCta: row.isCta,
    isPublished: row.isPublished,
    createdAtMs: row.createdAt.getTime(),
    updatedAtMs: row.updatedAt.getTime(),
  };
}

export async function listPortalNews(options?: {
  publishedOnly?: boolean;
  limitCount?: number;
}): Promise<PortalNewsRecord[]> {
  const limitCount = options?.limitCount ?? 50;
  return withDbRetry('listPortalNews', async () => {
    const baseQuery = db.select().from(portalNews);
    const rows = options?.publishedOnly
      ? await baseQuery
          .where(eq(portalNews.isPublished, true))
          .orderBy(desc(portalNews.createdAt), desc(portalNews.id))
          .limit(limitCount)
      : await baseQuery
          .orderBy(desc(portalNews.createdAt), desc(portalNews.id))
          .limit(limitCount);
    return rows.map(mapPortalNewsRow);
  });
}

export interface PortalNewsInput {
  tagAr?: string;
  tagFr?: string;
  titleAr: string;
  titleFr?: string;
  summaryAr: string;
  summaryFr?: string;
  dateLabel?: string;
  imageUrl?: string | null;
  isCta?: boolean;
  isPublished?: boolean;
}

export async function insertPortalNews(input: PortalNewsInput): Promise<PortalNewsRecord> {
  const cleanImage = input.imageUrl ? input.imageUrl.trim() : '';
  if (cleanImage && !isSafeImageUrlOrDataUrl(cleanImage)) {
    throw new Error('Invalid image URL or image exceeds maximum size (240KB).');
  }
  return withDbRetry('insertPortalNews', async () => {
    const rows = await db
      .insert(portalNews)
      .values({
        tagAr: (input.tagAr ?? '').trim().slice(0, 60) || 'إعلان رسمي',
        tagFr: (input.tagFr ?? '').trim().slice(0, 60) || 'Annonce officielle',
        titleAr: input.titleAr.trim().slice(0, 160),
        titleFr: (input.titleFr ?? '').trim().slice(0, 160),
        summaryAr: input.summaryAr.trim().slice(0, 1200),
        summaryFr: (input.summaryFr ?? '').trim().slice(0, 1200),
        dateLabel: (input.dateLabel ?? '').trim().slice(0, 32) || String(new Date().getFullYear()),
        imageUrl: cleanImage || null,
        isCta: Boolean(input.isCta),
        isPublished: input.isPublished !== false,
        updatedAt: new Date(),
      })
      .returning();
    return mapPortalNewsRow(rows[0]);
  });
}

export async function updatePortalNewsById(
  id: number,
  input: PortalNewsInput
): Promise<PortalNewsRecord | null> {
  const cleanImage = input.imageUrl ? input.imageUrl.trim() : '';
  if (cleanImage && !isSafeImageUrlOrDataUrl(cleanImage)) {
    throw new Error('Invalid image URL or image exceeds maximum size (240KB).');
  }
  return withDbRetry('updatePortalNewsById', async () => {
    const rows = await db
      .update(portalNews)
      .set({
        tagAr: (input.tagAr ?? '').trim().slice(0, 60) || 'إعلان رسمي',
        tagFr: (input.tagFr ?? '').trim().slice(0, 60) || 'Annonce officielle',
        titleAr: input.titleAr.trim().slice(0, 160),
        titleFr: (input.titleFr ?? '').trim().slice(0, 160),
        summaryAr: input.summaryAr.trim().slice(0, 1200),
        summaryFr: (input.summaryFr ?? '').trim().slice(0, 1200),
        dateLabel: (input.dateLabel ?? '').trim().slice(0, 32) || String(new Date().getFullYear()),
        imageUrl: cleanImage || null,
        isCta: Boolean(input.isCta),
        isPublished: input.isPublished !== false,
        updatedAt: new Date(),
      })
      .where(eq(portalNews.id, id))
      .returning();
    return rows[0] ? mapPortalNewsRow(rows[0]) : null;
  });
}

export async function deletePortalNewsById(id: number): Promise<number | null> {
  return withDbRetry('deletePortalNewsById', async () => {
    const rows = await db
      .delete(portalNews)
      .where(eq(portalNews.id, id))
      .returning({ id: portalNews.id });
    return rows[0]?.id ?? null;
  });
}

export const ADMIN_COLLECTION_KEYS = [
  'planned_activities',
  'tech_sheets',
  'authority_notices',
  'camps',
  'attendance_sessions',
  'financial_ledger',
  'literary_report',
  'board_members',
  'partners',
] as const;

export type AdminCollectionKey = (typeof ADMIN_COLLECTION_KEYS)[number];

const ADMIN_COLLECTION_KEY_SET = new Set<string>(ADMIN_COLLECTION_KEYS);

export function isValidAdminCollectionKey(raw: string): raw is AdminCollectionKey {
  return ADMIN_COLLECTION_KEY_SET.has(raw);
}

const MAX_ADMIN_COLLECTION_BYTES = 1_500_000;

export async function getAdminCollection<T = unknown>(
  key: AdminCollectionKey
): Promise<{ data: T | null; updatedAtMs: number | null }> {
  return withDbRetry(`getAdminCollection:${key}`, async () => {
    const rows = await db
      .select()
      .from(adminCollections)
      .where(eq(adminCollections.collectionKey, key))
      .limit(1);
    const row = rows[0];
    if (!row) return { data: null, updatedAtMs: null };
    try {
      return {
        data: JSON.parse(row.payloadJson) as T,
        updatedAtMs: row.updatedAt.getTime(),
      };
    } catch {
      return { data: null, updatedAtMs: row.updatedAt.getTime() };
    }
  });
}

export async function listAllAdminCollections(): Promise<Record<string, unknown>> {
  return withDbRetry('listAllAdminCollections', async () => {
    const rows = await db.select().from(adminCollections);
    const result: Record<string, unknown> = {};
    for (const row of rows) {
      if (!ADMIN_COLLECTION_KEY_SET.has(row.collectionKey)) continue;
      try {
        result[row.collectionKey] = JSON.parse(row.payloadJson);
      } catch {
        // Skip corrupted entries safely
      }
    }
    return result;
  });
}

export async function upsertAdminCollection(
  key: AdminCollectionKey,
  data: unknown
): Promise<{ key: AdminCollectionKey; updatedAtMs: number }> {
  const serialized = JSON.stringify(data);
  if (!serialized || serialized.length > MAX_ADMIN_COLLECTION_BYTES) {
    throw new Error('Collection payload exceeds maximum allowed size.');
  }
  const now = new Date();
  return withDbRetry(`upsertAdminCollection:${key}`, async () => {
    await db
      .insert(adminCollections)
      .values({
        collectionKey: key,
        payloadJson: serialized,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: adminCollections.collectionKey,
        set: {
          payloadJson: serialized,
          updatedAt: now,
        },
      });
    return { key, updatedAtMs: now.getTime() };
  });
}

