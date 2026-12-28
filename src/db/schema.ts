import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    role: text('role').notNull().default('member'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('users_email_idx').on(table.email),
    check('users_role_check', sql`${table.role} IN ('member', 'admin')`),
  ]
);

export const adminCredentials = pgTable(
  'admin_credentials',
  {
    username: text('username').primaryKey(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('admin'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    check('admin_credentials_role_check', sql`${table.role} IN ('admin')`),
  ]
);

export const registrations = pgTable(
  'registrations',
  {
    id: serial('id').primaryKey(),
    trackingCode: text('tracking_code').notNull().unique(),
    fullName: text('full_name').notNull(),
    displayName: text('display_name').notNull(),
    birthDate: text('birth_date').notNull(),
    troop: text('troop').notNull(),
    stage: text('stage').notNull(),
    phone: text('phone').notNull(),
    whatsapp: text('whatsapp'),
    email: text('email').notNull(),
    city: text('city').notNull(),
    address: text('address'),
    educationLevel: text('education_level').notNull(),
    schoolName: text('school_name'),
    guardianName: text('guardian_name'),
    guardianPhone: text('guardian_phone'),
    talent: text('talent'),
    previousOrganization: text('previous_organization'),
    nationalId: text('national_id'),
    hasPhoto: boolean('has_photo').notNull().default(false),
    photoDataUrl: text('photo_data_url'),
    status: text('status').notNull().default('pending'),
    adminNote: text('admin_note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('registrations_created_at_idx').on(table.createdAt),
    index('registrations_status_idx').on(table.status),
    index('registrations_stage_idx').on(table.stage),
    index('registrations_troop_idx').on(table.troop),
    index('registrations_email_idx').on(table.email),
    check(
      'registrations_status_check',
      sql`${table.status} IN ('pending', 'approved', 'rejected')`
    ),
    check(
      'registrations_stage_check',
      sql`${table.stage} IN ('baraem', 'ashbal', 'kashaf', 'motaqadem', 'jawwala', 'qada')`
    ),
  ]
);

export const memberCredentials = pgTable(
  'member_credentials',
  {
    username: text('username').primaryKey(),
    passwordHash: text('password_hash').notNull(),
    pendingPasswordHash: text('pending_password_hash'),
    trackingCode: text('tracking_code')
      .notNull()
      .references(() => registrations.trackingCode, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    status: text('status').notNull().default('pending'),
    isActive: boolean('is_active').notNull().default(false),
    passwordResetRequested: boolean('password_reset_requested').notNull().default(false),
    adminNote: text('admin_note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('member_credentials_tracking_code_idx').on(table.trackingCode),
    index('member_credentials_status_idx').on(table.status),
    check(
      'member_credentials_status_check',
      sql`${table.status} IN ('pending', 'active', 'rejected')`
    ),
  ]
);

export const delegationStats = pgTable(
  'delegation_stats',
  {
    id: text('id').primaryKey(),
    membersCount: integer('members_count').notNull().default(120),
    activitiesCount: integer('activities_count').notNull().default(64),
    campsCount: integer('camps_count').notNull().default(18),
    troopsCount: integer('troops_count').notNull().default(6),
    seasonYear: text('season_year').notNull().default('2026'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    check(
      'delegation_stats_non_negative_check',
      sql`${table.membersCount} >= 0 AND ${table.activitiesCount} >= 0 AND ${table.campsCount} >= 0 AND ${table.troopsCount} >= 0`
    ),
  ]
);

export const delegationSettings = pgTable('delegation_settings', {
  id: text('id').primaryKey(),
  phone: text('phone').notNull(),
  whatsapp: text('whatsapp').notNull(),
  email: text('email').notNull(),
  facebookUrl: text('facebook_url').notNull(),
  instagramUrl: text('instagram_url').notNull(),
  addressAr: text('address_ar').notNull(),
  addressFr: text('address_fr').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const delegationMedia = pgTable(
  'delegation_media',
  {
    slot: text('slot').primaryKey(),
    imageUrl: text('image_url').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    check('delegation_media_slot_check', sql`${table.slot} IN ('hero', 'about')`),
  ]
);

export const scoutOpinions = pgTable(
  'scout_opinions',
  {
    id: serial('id').primaryKey(),
    authorName: text('author_name').notNull(),
    authorRole: text('author_role').notNull().default('visitor'),
    rating: integer('rating').notNull().default(5),
    comment: text('comment').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('scout_opinions_created_at_idx').on(table.createdAt),
    check('scout_opinions_rating_check', sql`${table.rating} >= 1 AND ${table.rating} <= 5`),
    check(
      'scout_opinions_role_check',
      sql`${table.authorRole} IN ('member', 'parent', 'leader', 'visitor')`
    ),
  ]
);

export const portalActivities = pgTable(
  'portal_activities',
  {
    id: serial('id').primaryKey(),
    titleAr: text('title_ar').notNull(),
    titleFr: text('title_fr').notNull().default(''),
    descriptionAr: text('description_ar').notNull(),
    descriptionFr: text('description_fr').notNull().default(''),
    category: text('category').notNull().default('camp'),
    activityDate: text('activity_date').notNull().default(''),
    locationAr: text('location_ar').notNull().default(''),
    locationFr: text('location_fr').notNull().default(''),
    imageUrl: text('image_url'),
    participantsCount: integer('participants_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('portal_activities_created_at_idx').on(table.createdAt),
    index('portal_activities_category_idx').on(table.category),
    check(
      'portal_activities_category_check',
      sql`${table.category} IN ('camp', 'community', 'training', 'cultural')`
    ),
    check(
      'portal_activities_participants_check',
      sql`${table.participantsCount} >= 0`
    ),
  ]
);

export const portalNews = pgTable(
  'portal_news',
  {
    id: serial('id').primaryKey(),
    tagAr: text('tag_ar').notNull().default('إعلان رسمي'),
    tagFr: text('tag_fr').notNull().default('Annonce officielle'),
    titleAr: text('title_ar').notNull(),
    titleFr: text('title_fr').notNull().default(''),
    summaryAr: text('summary_ar').notNull(),
    summaryFr: text('summary_fr').notNull().default(''),
    dateLabel: text('date_label').notNull().default('2026'),
    imageUrl: text('image_url'),
    isCta: boolean('is_cta').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('portal_news_created_at_idx').on(table.createdAt),
    index('portal_news_published_idx').on(table.isPublished),
  ]
);

export const adminCollections = pgTable(
  'admin_collections',
  {
    collectionKey: text('collection_key').primaryKey(),
    payloadJson: text('payload_json').notNull().default('[]'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    check(
      'admin_collections_key_check',
      sql`${table.collectionKey} IN ('planned_activities', 'tech_sheets', 'authority_notices', 'camps', 'attendance_sessions', 'financial_ledger', 'literary_report', 'board_members', 'partners')`
    ),
  ]
);

export const memberContent = pgTable(
  'member_content',
  {
    id: serial('id').primaryKey(),
    kind: text('kind').notNull().default('notice'),
    refNumber: text('ref_number').notNull().default(''),
    title: text('title').notNull(),
    body: text('body').notNull(),
    dateLabel: text('date_label').notNull().default(''),
    categoryLabel: text('category_label').notNull().default(''),
    audioUrl: text('audio_url'),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('member_content_kind_idx').on(table.kind),
    index('member_content_published_idx').on(table.isPublished),
    index('member_content_created_at_idx').on(table.createdAt),
    check(
      'member_content_kind_check',
      sql`${table.kind} IN ('notice', 'decision', 'anthem')`
    ),
  ]
);

