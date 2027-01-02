export type Language = 'ar' | 'fr';

export type PageView =
  | 'home'
  | 'organization'
  | 'activities'
  | 'video'
  | 'partners'
  | 'register'
  | 'track'
  | 'admin';

export type ScoutStage = 'baraem' | 'ashbal' | 'kashaf' | 'motaqadem' | 'jawwala' | 'qada';

export type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected';

export type Gender = 'male' | 'female';

export type ActivityCategory = 'camp' | 'community' | 'training' | 'cultural';

export interface DelegationStats {
  membersCount: number;
  activitiesCount: number;
  campsCount: number;
  troopsCount: number;
  seasonYear: string;
}

export interface RegistrationDocumentItem {
  id: string;
  kind: 'national_id' | 'administrative' | 'other';
  name: string;
  mimeType: string;
  dataUrl: string;
  uploadedAtMs: number;
}

export interface RegistrationPayload {
  fullName: string;
  birthDate: string;
  gender?: Gender;
  branch?: string;
  troop: string;
  stage: ScoutStage;
  patrol?: string;
  phone: string;
  whatsapp?: string;
  email: string;
  city: string;
  address?: string;
  educationLevel: string;
  schoolName?: string;
  guardianName?: string;
  guardianPhone?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  talent?: string;
  previousOrganization?: string;
  nationalId?: string;
  hasPhoto: boolean;
  photoDataUrl?: string;
  nationalIdDocDataUrl?: string;
  adminDocDataUrl?: string;
  documents?: RegistrationDocumentItem[];
  acceptedRules?: boolean;
  acceptedDataProcessing?: boolean;
  confirmedAccuracy?: boolean;
}

export interface DelegationSettings {
  phone: string;
  whatsapp: string;
  email: string;
  facebookUrl: string;
  instagramUrl: string;
  addressAr: string;
  addressFr: string;
}

export interface SiteImages {
  heroImageUrl: string;
  aboutImageUrl: string;
}

export interface RegistrationRecord extends RegistrationPayload {
  trackingCode: string;
  status: ApplicationStatus;
  adminNote?: string;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TrackingStatusRecord {
  trackingCode: string;
  displayName: string;
  fullName?: string;
  gender?: Gender;
  branch?: string;
  troop: string;
  stage: ScoutStage;
  patrol?: string;
  city?: string;
  birthDate?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  educationLevel?: string;
  schoolName?: string;
  guardianName?: string;
  guardianPhone?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  talent?: string;
  previousOrganization?: string;
  nationalId?: string;
  hasPhoto?: boolean;
  photoDataUrl?: string;
  nationalIdDocDataUrl?: string;
  adminDocDataUrl?: string;
  documents?: RegistrationDocumentItem[];
  acceptedRules?: boolean;
  acceptedDataProcessing?: boolean;
  confirmedAccuracy?: boolean;
  status: ApplicationStatus;
  adminNote?: string;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ActivityItem {
  id: string;
  titleAr: string;
  titleFr: string;
  descriptionAr: string;
  descriptionFr: string;
  category: ActivityCategory;
  date: string;
  locationAr: string;
  locationFr: string;
  imageUrl?: string;
  participantsCount: number;
}

export interface PortalActivityRecord {
  id: number;
  titleAr: string;
  titleFr: string;
  descriptionAr: string;
  descriptionFr: string;
  category: ActivityCategory;
  date: string;
  locationAr: string;
  locationFr: string;
  imageUrl?: string;
  participantsCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PortalNewsRecord {
  id: number;
  tagAr: string;
  tagFr: string;
  titleAr: string;
  titleFr: string;
  summaryAr: string;
  summaryFr: string;
  dateLabel: string;
  imageUrl?: string;
  isCta: boolean;
  isPublished: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  createdAtMs: number;
}

export type ScoutOpinionRole = 'member' | 'parent' | 'leader' | 'visitor';

export interface ScoutOpinionRecord {
  id: number;
  authorName: string;
  authorRole: ScoutOpinionRole;
  rating: number;
  comment: string;
  createdAtMs: number;
}

export interface OpinionsSummary {
  opinions: ScoutOpinionRecord[];
  averageRating: number;
  totalCount: number;
}

export type MemberAccountStatus = 'pending' | 'active' | 'rejected';

export interface MemberAccountSummary {
  username: string;
  trackingCode: string;
  fullName: string;
  troop: string;
  stage: ScoutStage;
  branch?: string;
  phone: string;
  email: string;
  registrationStatus: ApplicationStatus;
  status: MemberAccountStatus;
  isActive: boolean;
  mustSetPassword?: boolean;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  passwordResetRequested: boolean;
  adminNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type StaffRoleType =
  | 'general_director'
  | 'delegation_manager'
  | 'branch_manager'
  | 'leader';

export interface StaffAccountSummary {
  username: string;
  role: StaffRoleType;
  fullName: string;
  email: string;
  scopeBranch: string;
  scopeTroop: string;
  updatedAtMs: number;
}

export interface MemberNotificationRecord {
  id: number;
  trackingCode: string;
  type: string;
  titleAr: string;
  titleFr: string;
  bodyAr: string;
  bodyFr: string;
  isRead: boolean;
  createdAtMs: number;
}

export type EnrollmentStatus = 'pending' | 'approved' | 'rejected';

export interface ActivityEnrollmentRecord {
  id: number;
  activityId: number;
  activityTitleAr?: string;
  activityTitleFr?: string;
  activityDate?: string;
  trackingCode: string;
  memberName: string;
  note: string;
  status: EnrollmentStatus;
  adminNote: string;
  reviewedBy?: string;
  reviewedAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type SensitiveProfileField =
  | 'fullName'
  | 'birthDate'
  | 'nationalId'
  | 'branch'
  | 'troop'
  | 'stage'
  | 'patrol';

export const SENSITIVE_PROFILE_FIELDS: {
  key: SensitiveProfileField;
  ar: string;
  fr: string;
}[] = [
  { key: 'fullName', ar: 'الاسم الكامل', fr: 'Nom complet' },
  { key: 'birthDate', ar: 'تاريخ الازدياد', fr: 'Date de naissance' },
  { key: 'nationalId', ar: 'رقم البطاقة الوطنية', fr: 'N° CIN' },
  { key: 'branch', ar: 'الفرع / المندوبية', fr: 'Branche / Délégation' },
  { key: 'troop', ar: 'الفوج الكشفي', fr: 'Groupe scout' },
  { key: 'stage', ar: 'المرحلة الكشفية', fr: 'Branche d’âge' },
  { key: 'patrol', ar: 'الطليعة أو المجموعة', fr: 'Patrouille / Équipe' },
];

export const SCOUT_BRANCHES = [
  { ar: 'مندوبية جمعة سحيم', fr: 'Délégation Jemaat Shaim' },
  { ar: 'فرع مركز جمعة سحيم', fr: 'Branche Centre Jemaat Shaim' },
  { ar: 'فرع سبت جزولة', fr: 'Branche Sebt Gzoula' },
  { ar: 'فرع عبدة والنواحي', fr: 'Branche Abda & Environs' },
  { ar: 'فرع لبخاتي ودار سي عيسى', fr: 'Branche Lebkhati & Dar Si Aïssa' },
];

export interface ProfileChangeRequestRecord {
  id: number;
  trackingCode: string;
  memberName: string;
  fieldName: SensitiveProfileField;
  oldValue: string;
  newValue: string;
  reason: string;
  status: EnrollmentStatus;
  adminNote: string;
  reviewedBy?: string;
  reviewedAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type MemberDocumentKind = 'certificate' | 'administrative' | 'identity' | 'attestation';

export interface MemberDocumentRecord {
  id: number;
  trackingCode: string;
  kind: MemberDocumentKind;
  titleAr: string;
  titleFr: string;
  fileName: string;
  mimeType: string;
  fileDataUrl: string;
  issuedBy: string;
  createdAtMs: number;
}

export type MemberContentKind = 'notice' | 'decision' | 'anthem';

export interface MemberContentRecord {
  id: number;
  kind: MemberContentKind;
  refNumber: string;
  title: string;
  body: string;
  dateLabel: string;
  categoryLabel: string;
  audioUrl?: string;
  isPublished: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MemberProfileUpdatePayload {
  phone: string;
  whatsapp?: string;
  email: string;
  city: string;
  address?: string;
  educationLevel: string;
  schoolName?: string;
  guardianName?: string;
  guardianPhone?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  talent?: string;
  photoDataUrl?: string;
}

export interface MemberPortalFeed {
  news: PortalNewsRecord[];
  activities: PortalActivityRecord[];
  notices: MemberContentRecord[];
  decisions: MemberContentRecord[];
  anthems: MemberContentRecord[];
}

export const ADMIN_EMAIL = 'elhossineldrissi50@gmail.com';

export const DEFAULT_STATS: DelegationStats = {
  membersCount: 0,
  activitiesCount: 0,
  campsCount: 0,
  troopsCount: 0,
  seasonYear: '2026',
};

export const HEADQUARTERS_LOCATION = {
  ar: 'دار الشباب جمعة سحيم، إقليم آسفي',
  fr: 'Dar Chabab Jemaat Shaim, Province de Safi',
  regionAr: 'جهة مراكش آسفي — المملكة المغربية',
  regionFr: 'Région Marrakech-Safi — Maroc',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=%D8%AF%D8%A7%D8%B1+%D8%A7%D9%84%D8%B4%D8%A8%D8%A7%D8%A8+%D8%AC%D9%85%D8%B9%D8%A9+%D8%B3%D8%AD%D9%8A%D9%85+%D8%A5%D9%82%D9%84%D9%8A%D9%85+%D8%A2%D8%B3%D9%81%D9%8A+%D8%A7%D9%84%D9%85%D8%BA%D8%B1%D8%A8',
};

export const DEFAULT_SETTINGS: DelegationSettings = {
  phone: '+212 6 00 00 00 00',
  whatsapp: '+212600000000',
  email: 'contact@osn-jemaatshaim.ma',
  facebookUrl: 'https://facebook.com',
  instagramUrl: 'https://instagram.com',
  addressAr: 'دار الشباب جمعة سحيم، إقليم آسفي — المملكة المغربية',
  addressFr: 'Dar Chabab Jemaat Shaim, Province de Safi — Maroc',
};

export const DEFAULT_SITE_IMAGES: SiteImages = {
  heroImageUrl: '/src/assets/images/hero_scouts_flag_opt.webp',
  aboutImageUrl: '/assets/aistudio/activity_camp_forest_opt.webp',
};

export const SCOUT_TROOPS = [
  {
    id: 'troop-amal',
    ar: 'فوج الأمل — جمعة سحيم',
    fr: 'Groupe Al Amal — Jemaat Shaim',
    zoneAr: 'مركز جمعة سحيم',
    zoneFr: 'Centre Jemaat Shaim',
    scheduleAr: 'الأحد · 10:00 صباحاً',
    scheduleFr: 'Dimanche · 10h00',
  },
  {
    id: 'troop-noor',
    ar: 'فوج النور الكشفي',
    fr: 'Groupe An-Nour Scout',
    zoneAr: 'حي النور والنهضة',
    zoneFr: 'Quartier An-Nour',
    scheduleAr: 'السبت · 15:00 مساءً',
    scheduleFr: 'Samedi · 15h00',
  },
  {
    id: 'troop-fath',
    ar: 'فوج الفتح — عبدة',
    fr: 'Groupe Al Fath — Abda',
    zoneAr: 'طريق آسفي — عبدة',
    zoneFr: 'Route de Safi — Abda',
    scheduleAr: 'الأحد · 14:30 مساءً',
    scheduleFr: 'Dimanche · 14h30',
  },
  {
    id: 'troop-massira',
    ar: 'فوج المسيرة الخضراء',
    fr: 'Groupe La Marche Verte',
    zoneAr: 'حي المسيرة',
    zoneFr: 'Quartier Al Massira',
    scheduleAr: 'السبت · 10:00 صباحاً',
    scheduleFr: 'Samedi · 10h00',
  },
  {
    id: 'troop-wafae',
    ar: 'فوج الوفاء — سبت جزولة',
    fr: 'Groupe Al Wafae — Sebt Gzoula',
    zoneAr: 'سبت جزولة والنواحي',
    zoneFr: 'Sebt Gzoula',
    scheduleAr: 'الأحد · 10:30 صباحاً',
    scheduleFr: 'Dimanche · 10h30',
  },
  {
    id: 'troop-atlas',
    ar: 'فوج الأطلس الكشفي',
    fr: 'Groupe Atlas Scout',
    zoneAr: 'لبخاتي — دار سي عيسى',
    zoneFr: 'Lebkhati — Dar Si Aïssa',
    scheduleAr: 'السبت · 14:00 مساءً',
    scheduleFr: 'Samedi · 14h00',
  },
];

export const SCOUT_STAGES: { id: ScoutStage; ar: string; fr: string; ageAr: string; ageFr: string }[] = [
  { id: 'baraem', ar: 'البراعم', fr: 'Baraem (Benjamins)', ageAr: '6 - 8 سنوات', ageFr: '6 - 8 ans' },
  { id: 'ashbal', ar: 'الأشبال والزهرات', fr: 'Louveteaux & Jeannettes', ageAr: '8 - 12 سنة', ageFr: '8 - 12 ans' },
  { id: 'kashaf', ar: 'الكشافة والمرشدات', fr: 'Éclaireurs & Guides', ageAr: '12 - 15 سنة', ageFr: '12 - 15 ans' },
  { id: 'motaqadem', ar: 'الكشاف المتقدم والرائدات', fr: 'Pionniers & Aînées', ageAr: '15 - 18 سنة', ageFr: '15 - 18 ans' },
  { id: 'jawwala', ar: 'الجوالة والدليلات', fr: 'Routiers & Guides-Aînées', ageAr: '18 - 25 سنة', ageFr: '18 - 25 ans' },
  { id: 'qada', ar: 'القادة والمؤطرون', fr: 'Chefs & Encadrants', ageAr: '+25 سنة', ageFr: '+25 ans' },
];

export interface SelectOptionItem {
  value: string;
  label: string;
  meta?: string;
  group?: string;
  badge?: string;
}

export interface LocalizedGroupItem {
  ar: string;
  fr: string;
  metaAr?: string;
  metaFr?: string;
}

export interface LocalizedOptionGroup {
  id: string;
  groupAr: string;
  groupFr: string;
  items: LocalizedGroupItem[];
}

export const SAFI_LOCALITY_GROUPS: LocalizedOptionGroup[] = [
  {
    id: 'urban',
    groupAr: 'المدن والجماعات الحضرية — إقليم آسفي',
    groupFr: 'Villes & Communes urbaines — Province de Safi',
    items: [
      { ar: 'جمعة سحيم', fr: 'Jemaat Shaim', metaAr: 'مقر المندوبية', metaFr: 'Siège de la délégation' },
      { ar: 'آسفي', fr: 'Safi', metaAr: 'عاصمة الإقليم', metaFr: 'Chef-lieu de la province' },
      { ar: 'سبت جزولة', fr: 'Sebt Gzoula', metaAr: 'جماعة حضرية', metaFr: 'Commune urbaine' },
    ],
  },
  {
    id: 'surrounding',
    groupAr: 'نواحي آسفي والجماعات الترابية',
    groupFr: 'Environs de Safi & Communes rurales',
    items: [
      { ar: 'البدوزة', fr: 'El Beddouza', metaAr: 'ساحل آسفي', metaFr: 'Littoral de Safi' },
      { ar: 'الصويرة القديمة', fr: 'Souiria Lakdima', metaAr: 'ساحل آسفي', metaFr: 'Littoral de Safi' },
      { ar: 'ثلاثاء بوكدرة', fr: 'Tlet Bouguedra', metaAr: 'دائرة عبدة', metaFr: 'Cercle Abda' },
      { ar: 'دار سي عيسى', fr: 'Dar Si Aïssa', metaAr: 'نواحي آسفي', metaFr: 'Environs de Safi' },
      { ar: 'لبخاتي', fr: 'Lebkhati', metaAr: 'نواحي جمعة سحيم', metaFr: 'Environs Jemaat Shaim' },
      { ar: 'حد حرارة', fr: 'Had Hrara', metaAr: 'دائرة حرارة', metaFr: 'Cercle Hrara' },
      { ar: 'احرارة', fr: 'Hrara', metaAr: 'نواحي آسفي', metaFr: 'Environs de Safi' },
      { ar: 'سيدي تيجي', fr: 'Sidi Tiji', metaAr: 'دائرة عبدة', metaFr: 'Cercle Abda' },
      { ar: 'مولاي البركي', fr: 'Moul El Bergui', metaAr: 'دائرة عبدة', metaFr: 'Cercle Abda' },
      { ar: 'خميس خط أزكان', fr: 'Khat Azakane', metaAr: 'نواحي آسفي', metaFr: 'Environs de Safi' },
      { ar: 'خميس نكا', fr: 'Nagga', metaAr: 'نواحي آسفي', metaFr: 'Environs de Safi' },
      { ar: 'أولاد سلمان', fr: 'Oulad Salmane', metaAr: 'شمال آسفي', metaFr: 'Nord de Safi' },
      { ar: 'المعاشات', fr: 'Lamaachate', metaAr: 'نواحي آسفي', metaFr: 'Environs de Safi' },
      { ar: 'العمامرة', fr: 'Laamamra', metaAr: 'نواحي سبت جزولة', metaFr: 'Environs Sebt Gzoula' },
      { ar: 'الغيات', fr: 'El Ghiate', metaAr: 'نواحي جمعة سحيم', metaFr: 'Environs Jemaat Shaim' },
      { ar: 'سيدي عيسى', fr: 'Sidi Aïssa', metaAr: 'نواحي آسفي', metaFr: 'Environs de Safi' },
      { ar: 'شهدة', fr: 'Chahda', metaAr: 'نواحي جمعة سحيم', metaFr: 'Environs Jemaat Shaim' },
      { ar: 'اصعادلا', fr: 'Saadla', metaAr: 'نواحي آسفي', metaFr: 'Environs de Safi' },
      { ar: 'اطياميم', fr: 'Atiamim', metaAr: 'نواحي جمعة سحيم', metaFr: 'Environs Jemaat Shaim' },
      { ar: 'أيير', fr: 'Ayir', metaAr: 'ساحل شمال آسفي', metaFr: 'Littoral nord' },
      { ar: 'العكارطة', fr: 'Laakarta', metaAr: 'نواحي أيير', metaFr: 'Environs d’Ayir' },
    ],
  },
];

export const LOCAL_CITIES = SAFI_LOCALITY_GROUPS.flatMap((g) => g.items.map((item) => item.ar));

export const SCOUT_TALENT_GROUPS: LocalizedOptionGroup[] = [
  {
    id: 'arts',
    groupAr: 'الفنون والإبداع',
    groupFr: 'Arts & Créativité',
    items: [
      { ar: 'الرسم والفنون التشكيلية', fr: 'Dessin & Arts plastiques' },
      { ar: 'الإنشاد والغناء الكشفي', fr: 'Chant scout' },
      { ar: 'المسرح والتنشيط', fr: 'Théâtre & Animation' },
      { ar: 'الموسيقى والعزف', fr: 'Musique & Instrument' },
      { ar: 'الخط العربي والزخرفة', fr: 'Calligraphie & Décoration' },
      { ar: 'التصوير والمونتاج', fr: 'Photographie & Montage' },
    ],
  },
  {
    id: 'field',
    groupAr: 'الميدان والرياضة',
    groupFr: 'Sport & Vie de camp',
    items: [
      { ar: 'الرياضة وكرة القدم', fr: 'Sport & Football' },
      { ar: 'التخييم والمغامرة', fr: 'Camping & Aventure' },
      { ar: 'الإسعافات الأولية', fr: 'Premiers secours' },
      { ar: 'الطبخ الكشفي', fr: 'Cuisine scoute' },
      { ar: 'التوجيه والملاحة بالبوصلة', fr: 'Orientation & Boussole' },
    ],
  },
  {
    id: 'skills',
    groupAr: 'التواصل والمهارات',
    groupFr: 'Communication & Compétences',
    items: [
      { ar: 'الخطابة والإلقاء', fr: 'Art oratoire & Éloquence' },
      { ar: 'القراءة والكتابة', fr: 'Lecture & Écriture' },
      { ar: 'البرمجة والإعلاميات', fr: 'Informatique & Programmation' },
      { ar: 'اللغات والترجمة', fr: 'Langues & Traduction' },
      { ar: 'العمل التطوعي والاجتماعي', fr: 'Bénévolat & Action sociale' },
    ],
  },
];

export const EDUCATION_LEVEL_GROUPS: LocalizedOptionGroup[] = [
  {
    id: 'basic',
    groupAr: 'التعليم الابتدائي والإعدادي',
    groupFr: 'Primaire & Collège',
    items: [
      { ar: 'الابتدائي', fr: 'Primaire' },
      { ar: 'الأولى إعدادي', fr: '1ère année Collège' },
      { ar: 'الثانية إعدادي', fr: '2ème année Collège' },
      { ar: 'الثالثة إعدادي', fr: '3ème année Collège' },
    ],
  },
  {
    id: 'secondary',
    groupAr: 'التعليم الثانوي التأهيلي',
    groupFr: 'Lycée',
    items: [
      { ar: 'الجذع المشترك', fr: 'Tronc Commun' },
      { ar: 'الأولى باكالوريا', fr: '1ère année Baccalauréat' },
      { ar: 'الثانية باكالوريا', fr: '2ème année Baccalauréat' },
    ],
  },
  {
    id: 'higher',
    groupAr: 'التكوين والتعليم العالي',
    groupFr: 'Formation & Enseignement Supérieur',
    items: [
      { ar: 'التكوين المهني', fr: 'Formation Professionnelle' },
      { ar: 'الجامعي / التعليم العالي', fr: 'Université / Enseignement Supérieur' },
      { ar: 'دراسات عليا (ماستر / دكتوراه)', fr: 'Études supérieures (Master / Doctorat)' },
    ],
  },
  {
    id: 'other',
    groupAr: 'حالات أخرى',
    groupFr: 'Autres situations',
    items: [
      { ar: 'حاصل على شهادة / يشتغل', fr: 'Diplômé / En activité' },
      { ar: 'غير متمدرس حالياً', fr: 'Non scolarisé actuellement' },
    ],
  },
];

export const EDUCATION_LEVELS_AR = EDUCATION_LEVEL_GROUPS.flatMap((g) => g.items.map((item) => item.ar));

export const EDUCATION_LEVELS_FR = EDUCATION_LEVEL_GROUPS.flatMap((g) => g.items.map((item) => item.fr));

export const DEFAULT_ACTIVITIES: ActivityItem[] = [
  {
    id: 'camp-summer-2026',
    titleAr: 'المخيم الصيفي الجهوي للأشبال والكشافة',
    titleFr: 'Camp régional d’été des Louveteaux et Éclaireurs',
    descriptionAr: 'مخيم تربوي لمدة 10 أيام يتضمن ورشات القيادة، الأنشطة الكشفية في الغابة، السهرات الفنية، وتربية الشباب على الاعتماد على النفس وروح الجماعة.',
    descriptionFr: 'Un camp éducatif de 10 jours réunissant ateliers de leadership, exploration en forêt, veillées culturelles et apprentissage de l’autonomie.',
    category: 'camp',
    date: '2026-07-15',
    locationAr: 'غابة أرز الأطلس — إفران',
    locationFr: 'Forêt de cèdres — Ifrane',
    imageUrl: '/assets/aistudio/activity_camp_forest_opt.webp',
    participantsCount: 120,
  },
  {
    id: 'community-green-day',
    titleAr: 'مبادرة التشجير وخدمة البيئة المحلية',
    titleFr: 'Initiative de reboisement et service communautaire',
    descriptionAr: 'حملة بيئية تطوعية لغرس أزيد من 300 شجيرة زيتون وصنوبر بمحيط جماعة جمعة سحيم بشراكة مع الساكنة والمدارس المحلية.',
    descriptionFr: 'Campagne écologique bénévole ayant permis de planter plus de 300 plants d’oliviers et de pins autour de Jemaat Shaim.',
    category: 'community',
    date: '2026-03-22',
    locationAr: 'نواحي جمعة سحيم — إقليم آسفي',
    locationFr: 'Environs de Jemaat Shaim — Safi',
    imageUrl: '/assets/aistudio/activity_community_service_opt.webp',
    participantsCount: 95,
  },
  {
    id: 'training-knots-compass',
    titleAr: 'ورشة التكوين الكشفي: العقد والتوجيه بالبوصلة',
    titleFr: 'Atelier de formation : nœuds marins et orientation',
    descriptionAr: 'دورة تطبيقية لفائدة طلائع الكشافة والقادة الجدد حول مهارات الملاحة البرية، قراءة الخرائط الطبوغرافية، والعقد الكشفية الأساسية.',
    descriptionFr: 'Session pratique destinée aux patrouilles scoutes portant sur la lecture topographique, l’utilisation de la boussole et les nœuds essentiels.',
    category: 'training',
    date: '2026-02-14',
    locationAr: 'دار الشباب جمعة سحيم، إقليم آسفي',
    locationFr: 'Dar Chabab Jemaat Shaim, Safi',
    participantsCount: 68,
  },
];

export const DEFAULT_PORTAL_NEWS: Omit<PortalNewsRecord, 'id' | 'createdAtMs' | 'updatedAtMs'>[] = [
  {
    tagAr: 'إعلان رسمي',
    tagFr: 'Annonce officielle',
    titleAr: 'انطلاق التسجيل والانخراط للموسم الكشفي',
    titleFr: 'Ouverture des inscriptions pour la saison scoute',
    summaryAr:
      'باب الانخراط مفتوح الآن عبر الاستمارة الإلكترونية لجميع الفئات العمرية بمندوبية جمعة سحيم، مع إمكانية تتبع الطلب فوراً برمز المتابعة.',
    summaryFr:
      'Les inscriptions en ligne sont ouvertes pour toutes les tranches d’âge de la délégation Jemaat Shaim, avec suivi instantané par code.',
    dateLabel: '2026',
    isCta: true,
    isPublished: true,
  },
  {
    tagAr: 'خبر المندوبية',
    tagFr: 'Actualité de la délégation',
    titleAr: 'استقبال المنخرطين الجدد بمقر دار الشباب جمعة سحيم',
    titleFr: 'Accueil des nouveaux membres à Dar Chabab Jemaat Shaim',
    summaryAr:
      'تستقبل أطر مندوبية جمعة سحيم المنخرطين وأولياء الأمور بمقرها الرسمي بدار الشباب جمعة سحيم لإتمام ملفات التسجيل والتعريف بالأفواج.',
    summaryFr:
      'Les cadres de la délégation accueillent les jeunes et leurs parents au siège officiel à Dar Chabab Jemaat Shaim pour finaliser les dossiers.',
    dateLabel: '2026',
    isCta: false,
    isPublished: true,
  },
  {
    tagAr: 'تحديث المنصة',
    tagFr: 'Mise à jour du portail',
    titleAr: 'تفعيل خدمة التتبع الإلكتروني وتحميل الاستمارة الإلكترونية',
    titleFr: 'Activation du suivi en ligne et du formulaire électronique',
    summaryAr:
      'بات بإمكان كل منخرط الاطلاع على حالة ملفه وتحميل استمارته الإلكترونية بجميع معطياته مباشرة من قسم تتبع الطلب.',
    summaryFr:
      'Chaque adhérent peut désormais consulter l’état de son dossier et télécharger son formulaire électronique complet depuis l’espace de suivi.',
    dateLabel: '2026',
    isCta: false,
    isPublished: true,
  },
];

export const DELEGATION_CONTACT = {
  phone: '+212 6 00 00 00 00',
  phoneHref: 'tel:+212600000000',
  whatsappHref: 'https://wa.me/212600000000',
  email: 'contact@osn-jemaatshaim.ma',
  facebookHref: 'https://facebook.com',
  instagramHref: 'https://instagram.com',
};
