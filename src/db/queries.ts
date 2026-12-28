import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db, getDbErrorCode, isTransientDbError } from './index.ts';
import {
  adminCollections,
  adminCredentials,
  delegationMedia,
  delegationSettings,
  delegationStats,
  memberContent,
  memberCredentials,
  portalActivities,
  portalNews,
  registrations,
  scoutOpinions,
  users,
} from './schema.ts';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SITE_IMAGES,
  DEFAULT_STATS,
  type ActivityCategory,
  type ApplicationStatus,
  type DelegationSettings,
  type DelegationStats,
  type MemberAccountStatus,
  type MemberAccountSummary,
  type MemberContentKind,
  type MemberContentRecord,
  type MemberProfileUpdatePayload,
  type OpinionsSummary,
  type PortalActivityRecord,
  type PortalNewsRecord,
  type RegistrationPayload,
  type RegistrationRecord,
  type ScoutOpinionRecord,
  type ScoutOpinionRole,
  type ScoutStage,
  type SiteImages,
  type TrackingStatusRecord,
} from '../types/scout.ts';
import { isSafeImageUrlOrDataUrl, MAX_PHOTO_DATA_URL_LENGTH } from '../utils/portalHelpers.ts';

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
        .values({ username, passwordHash, role: 'admin', updatedAt: new Date() })
        .returning({
          username: adminCredentials.username,
          role: adminCredentials.role,
          updatedAt: adminCredentials.updatedAt,
        });
      return { claimed: true as const, account: rows[0] };
    })
  );
}

export async function upsertAdminCredential(username: string, passwordHash: string) {
  return withDbRetry('upsertAdminCredential', async () => {
    const rows = await db
      .insert(adminCredentials)
      .values({ username, passwordHash, role: 'admin', updatedAt: new Date() })
      .onConflictDoUpdate({
        target: adminCredentials.username,
        set: { passwordHash, updatedAt: new Date() },
      })
      .returning({
        username: adminCredentials.username,
        role: adminCredentials.role,
        updatedAt: adminCredentials.updatedAt,
      });
    return rows[0];
  });
}

export async function listAdminCredentials(): Promise<
  Array<{ username: string; role: string; updatedAtMs: number }>
> {
  return withDbRetry('listAdminCredentials', async () => {
    const rows = await db
      .select({
        username: adminCredentials.username,
        role: adminCredentials.role,
        updatedAt: adminCredentials.updatedAt,
      })
      .from(adminCredentials)
      .orderBy(adminCredentials.username);
    return rows.map((r) => ({
      username: r.username,
      role: r.role,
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

export async function insertRegistrationRecord(
  trackingCode: string,
  displayName: string,
  clean: RegistrationPayload
): Promise<TrackingStatusRecord> {
  return withDbRetry('insertRegistrationRecord', async () => {
    const inserted = await db
      .insert(registrations)
      .values({
        trackingCode,
        fullName: clean.fullName,
        displayName,
        birthDate: clean.birthDate,
        troop: clean.troop,
        stage: clean.stage,
        phone: clean.phone,
        whatsapp: clean.whatsapp ?? null,
        email: clean.email,
        city: clean.city,
        address: clean.address ?? null,
        educationLevel: clean.educationLevel,
        schoolName: clean.schoolName ?? null,
        guardianName: clean.guardianName ?? null,
        guardianPhone: clean.guardianPhone ?? null,
        talent: clean.talent ?? null,
        previousOrganization: clean.previousOrganization ?? null,
        nationalId: clean.nationalId ?? null,
        hasPhoto: clean.hasPhoto,
        photoDataUrl: clean.photoDataUrl ?? null,
        status: 'pending',
      })
      .returning();

    const row = inserted[0];
    return {
      trackingCode: row.trackingCode,
      displayName: row.displayName,
      fullName: row.fullName,
      troop: row.troop,
      stage: row.stage as ScoutStage,
      city: row.city || undefined,
      birthDate: row.birthDate || undefined,
      phone: row.phone || undefined,
      whatsapp: row.whatsapp ?? undefined,
      email: row.email || undefined,
      address: row.address ?? undefined,
      educationLevel: row.educationLevel || undefined,
      schoolName: row.schoolName ?? undefined,
      guardianName: row.guardianName ?? undefined,
      guardianPhone: row.guardianPhone ?? undefined,
      talent: row.talent ?? undefined,
      previousOrganization: row.previousOrganization ?? undefined,
      nationalId: row.nationalId ?? undefined,
      photoDataUrl: row.photoDataUrl ?? undefined,
      status: row.status as ApplicationStatus,
      adminNote: row.adminNote ?? undefined,
      createdAtMs: row.createdAt.getTime(),
      updatedAtMs: row.updatedAt.getTime(),
    };
  });
}

export async function findTrackingStatusByCode(
  code: string
): Promise<TrackingStatusRecord | null> {
  return withDbRetry('findTrackingStatusByCode', async () => {
    const rows = await db
      .select({
        trackingCode: registrations.trackingCode,
        displayName: registrations.displayName,
        fullName: registrations.fullName,
        troop: registrations.troop,
        stage: registrations.stage,
        city: registrations.city,
        birthDate: registrations.birthDate,
        phone: registrations.phone,
        whatsapp: registrations.whatsapp,
        email: registrations.email,
        address: registrations.address,
        educationLevel: registrations.educationLevel,
        schoolName: registrations.schoolName,
        guardianName: registrations.guardianName,
        guardianPhone: registrations.guardianPhone,
        talent: registrations.talent,
        previousOrganization: registrations.previousOrganization,
        nationalId: registrations.nationalId,
        photoDataUrl: registrations.photoDataUrl,
        status: registrations.status,
        adminNote: registrations.adminNote,
        createdAt: registrations.createdAt,
        updatedAt: registrations.updatedAt,
      })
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
    return {
      trackingCode: row.trackingCode,
      displayName: row.displayName,
      fullName: row.fullName,
      troop: row.troop,
      stage: row.stage as ScoutStage,
      city: row.city || undefined,
      birthDate: row.birthDate || undefined,
      phone: row.phone || undefined,
      whatsapp: row.whatsapp ?? undefined,
      email: row.email || undefined,
      address: row.address ?? undefined,
      educationLevel: row.educationLevel || undefined,
      schoolName: row.schoolName ?? undefined,
      guardianName: row.guardianName ?? undefined,
      guardianPhone: row.guardianPhone ?? undefined,
      talent: row.talent ?? undefined,
      previousOrganization: row.previousOrganization ?? undefined,
      nationalId: row.nationalId ?? undefined,
      photoDataUrl: safePhoto,
      status: row.status as ApplicationStatus,
      adminNote: row.adminNote ?? undefined,
      createdAtMs: row.createdAt.getTime(),
      updatedAtMs: row.updatedAt.getTime(),
    };
  });
}

export async function listAllRegistrations(): Promise<RegistrationRecord[]> {
  return withDbRetry('listAllRegistrations', async () => {
    const rows = await db
      .select()
      .from(registrations)
      .orderBy(desc(registrations.createdAt))
      .limit(200);
    return rows.map((row) => ({
      trackingCode: row.trackingCode,
      fullName: row.fullName,
      birthDate: row.birthDate,
      troop: row.troop,
      stage: row.stage as ScoutStage,
      phone: row.phone,
      whatsapp: row.whatsapp ?? undefined,
      email: row.email,
      city: row.city,
      address: row.address ?? undefined,
      educationLevel: row.educationLevel,
      schoolName: row.schoolName ?? undefined,
      guardianName: row.guardianName ?? undefined,
      guardianPhone: row.guardianPhone ?? undefined,
      talent: row.talent ?? undefined,
      previousOrganization: row.previousOrganization ?? undefined,
      nationalId: row.nationalId ?? undefined,
      hasPhoto: row.hasPhoto,
      photoDataUrl: row.photoDataUrl ?? undefined,
      status: row.status as ApplicationStatus,
      adminNote: row.adminNote ?? undefined,
      createdAtMs: row.createdAt.getTime(),
      updatedAtMs: row.updatedAt.getTime(),
    }));
  });
}

export async function updateRegistrationStatusByCode(
  trackingCode: string,
  status: ApplicationStatus,
  adminNote: string
): Promise<RegistrationRecord | null> {
  const cleanNote = adminNote.trim().slice(0, 300);
  return withDbRetry('updateRegistrationStatusByCode', async () => {
    const updated = await db
      .update(registrations)
      .set({
        status,
        adminNote: cleanNote,
        updatedAt: new Date(),
      })
      .where(eq(registrations.trackingCode, trackingCode))
      .returning();
    const row = updated[0];
    if (!row) return null;
    return {
      trackingCode: row.trackingCode,
      fullName: row.fullName,
      birthDate: row.birthDate,
      troop: row.troop,
      stage: row.stage as ScoutStage,
      phone: row.phone,
      whatsapp: row.whatsapp ?? undefined,
      email: row.email,
      city: row.city,
      address: row.address ?? undefined,
      educationLevel: row.educationLevel,
      schoolName: row.schoolName ?? undefined,
      guardianName: row.guardianName ?? undefined,
      guardianPhone: row.guardianPhone ?? undefined,
      talent: row.talent ?? undefined,
      previousOrganization: row.previousOrganization ?? undefined,
      nationalId: row.nationalId ?? undefined,
      hasPhoto: row.hasPhoto,
      photoDataUrl: row.photoDataUrl ?? undefined,
      status: row.status as ApplicationStatus,
      adminNote: row.adminNote ?? undefined,
      createdAtMs: row.createdAt.getTime(),
      updatedAtMs: row.updatedAt.getTime(),
    };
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
  adminNote?: string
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
        const updateSet: { status: string; updatedAt: Date; adminNote?: string } = {
          status: nextStatus,
          updatedAt: new Date(),
        };
        if (cleanNote) {
          updateSet.adminNote = cleanNote;
        }
        await tx
          .update(registrations)
          .set(updateSet)
          .where(inArray(registrations.trackingCode, targetCodes));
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
        passwordResetRequested: memberCredentials.passwordResetRequested,
        adminNote: memberCredentials.adminNote,
        createdAt: memberCredentials.createdAt,
        updatedAt: memberCredentials.updatedAt,
        troop: registrations.troop,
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
      passwordResetRequested: r.passwordResetRequested,
      adminNote: r.adminNote ?? undefined,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    }));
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
): Promise<MemberAccountSummary | null> {
  const cleanUser = username.trim().toLowerCase();
  const cleanNote = typeof adminNote === 'string' ? adminNote.trim().slice(0, 300) : undefined;
  return withDbRetry('applyMemberAccountAction', async () => {
    const existingRows = await db
      .select()
      .from(memberCredentials)
      .where(eq(memberCredentials.username, cleanUser))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return null;

    const patch: Partial<typeof memberCredentials.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (cleanNote !== undefined) {
      patch.adminNote = cleanNote;
    }

    if (action === 'approve') {
      patch.status = 'active';
      patch.isActive = true;
      if (existing.passwordResetRequested && existing.pendingPasswordHash) {
        patch.passwordHash = existing.pendingPasswordHash;
        patch.pendingPasswordHash = null;
        patch.passwordResetRequested = false;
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
      .where(eq(memberCredentials.username, cleanUser));

    const summaries = await listMemberAccountSummaries();
    return summaries.find((s) => s.username === cleanUser) ?? null;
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
    if (!row) return null;
    return {
      trackingCode: row.trackingCode,
      fullName: row.fullName,
      birthDate: row.birthDate,
      troop: row.troop,
      stage: row.stage as ScoutStage,
      phone: row.phone,
      whatsapp: row.whatsapp ?? undefined,
      email: row.email,
      city: row.city,
      address: row.address ?? undefined,
      educationLevel: row.educationLevel,
      schoolName: row.schoolName ?? undefined,
      guardianName: row.guardianName ?? undefined,
      guardianPhone: row.guardianPhone ?? undefined,
      talent: row.talent ?? undefined,
      previousOrganization: row.previousOrganization ?? undefined,
      nationalId: row.nationalId ?? undefined,
      hasPhoto: row.hasPhoto,
      photoDataUrl: row.photoDataUrl ?? undefined,
      status: row.status as ApplicationStatus,
      adminNote: row.adminNote ?? undefined,
      createdAtMs: row.createdAt.getTime(),
      updatedAtMs: row.updatedAt.getTime(),
    };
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
    if (!row) return null;
    return {
      trackingCode: row.trackingCode,
      fullName: row.fullName,
      birthDate: row.birthDate,
      troop: row.troop,
      stage: row.stage as ScoutStage,
      phone: row.phone,
      whatsapp: row.whatsapp ?? undefined,
      email: row.email,
      city: row.city,
      address: row.address ?? undefined,
      educationLevel: row.educationLevel,
      schoolName: row.schoolName ?? undefined,
      guardianName: row.guardianName ?? undefined,
      guardianPhone: row.guardianPhone ?? undefined,
      talent: row.talent ?? undefined,
      previousOrganization: row.previousOrganization ?? undefined,
      nationalId: row.nationalId ?? undefined,
      hasPhoto: row.hasPhoto,
      photoDataUrl: row.photoDataUrl ?? undefined,
      status: row.status as ApplicationStatus,
      adminNote: row.adminNote ?? undefined,
      createdAtMs: row.createdAt.getTime(),
      updatedAtMs: row.updatedAt.getTime(),
    };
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
        audioUrl: input.audioUrl ? input.audioUrl.trim().slice(0, 400) : null,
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
        audioUrl: input.audioUrl ? input.audioUrl.trim().slice(0, 400) : null,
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

