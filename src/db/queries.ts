import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db, getDbErrorCode, isTransientDbError } from './index.ts';
import {
  adminCredentials,
  delegationMedia,
  delegationSettings,
  delegationStats,
  memberCredentials,
  registrations,
  scoutOpinions,
  users,
} from './schema.ts';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SITE_IMAGES,
  DEFAULT_STATS,
  type ApplicationStatus,
  type DelegationSettings,
  type DelegationStats,
  type OpinionsSummary,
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
      await tx.delete(registrations);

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
  isActive = true
) {
  const cleanUser = username.trim().toLowerCase();
  return withDbRetry('upsertMemberCredential', async () => {
    const rows = await db
      .insert(memberCredentials)
      .values({
        username: cleanUser,
        passwordHash,
        trackingCode,
        fullName,
        isActive,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: memberCredentials.username,
        set: {
          passwordHash,
          trackingCode,
          fullName,
          isActive,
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
      isActive: r.isActive,
      createdAtMs: r.createdAt.getTime(),
    }));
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
