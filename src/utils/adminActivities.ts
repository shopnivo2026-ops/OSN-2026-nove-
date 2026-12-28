import type { Language, ScoutStage } from '../types/scout';
import { escapeHtml, stageDisplayName } from './adminAnalytics.ts';
import {
  buildHtmlTableSection,
  buildOfficialWordDocument,
} from './adminExports.ts';
import type { OfficialImageDocumentSpec } from './adminImageExport';

/* ============================================================================
 * 1. Scout Stage Visual Metadata (high-contrast institutional badges)
 * ============================================================================ */

export interface ScoutStageVisualMeta {
  id: ScoutStage;
  colorHex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  ageAr: string;
  ageFr: string;
}

const STAGE_VISUAL_MAP: Record<ScoutStage, ScoutStageVisualMeta> = {
  baraem: {
    id: 'baraem',
    colorHex: '#0284C7',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    dotClass: 'bg-sky-500',
    ageAr: '6-8 سنوات',
    ageFr: '6-8 ans',
  },
  ashbal: {
    id: 'ashbal',
    colorHex: '#D97706',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    dotClass: 'bg-amber-500',
    ageAr: '8-12 سنة',
    ageFr: '8-12 ans',
  },
  kashaf: {
    id: 'kashaf',
    colorHex: '#047857',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-600',
    ageAr: '12-15 سنة',
    ageFr: '12-15 ans',
  },
  motaqadem: {
    id: 'motaqadem',
    colorHex: '#C2410C',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200',
    dotClass: 'bg-orange-600',
    ageAr: '15-18 سنة',
    ageFr: '15-18 ans',
  },
  jawwala: {
    id: 'jawwala',
    colorHex: '#B91C1C',
    bgClass: 'bg-red-50',
    textClass: 'text-red-800',
    borderClass: 'border-red-200',
    dotClass: 'bg-red-600',
    ageAr: '18-25 سنة',
    ageFr: '18-25 ans',
  },
  qada: {
    id: 'qada',
    colorHex: '#073B70',
    bgClass: 'bg-[#EBF2FA]',
    textClass: 'text-[#073B70]',
    borderClass: 'border-[#B8CDE5]',
    dotClass: 'bg-[#073B70]',
    ageAr: '+25 سنة',
    ageFr: '+25 ans',
  },
};

export function getScoutStageVisual(stage: string): ScoutStageVisualMeta {
  return STAGE_VISUAL_MAP[stage as ScoutStage] ?? STAGE_VISUAL_MAP.kashaf;
}

export function formatStageWithAge(stage: string, lang: Language): string {
  const name = stageDisplayName(stage, lang);
  const meta = STAGE_VISUAL_MAP[stage as ScoutStage];
  if (!meta) return name;
  return `${name} (${lang === 'ar' ? meta.ageAr : meta.ageFr})`;
}

/* ============================================================================
 * 2. Data Models: Planned Activities, Tech Sheets, Authority Notices, Partners
 * ============================================================================ */

export type PlannedActivityCategory =
  | 'activity'
  | 'training'
  | 'outing'
  | 'community'
  | 'cultural';

export type PlannedActivityStatus =
  | 'scheduled'
  | 'preparing'
  | 'ongoing'
  | 'completed';

export interface PlannedActivityRecord {
  id: string;
  refCode: string;
  titleAr: string;
  category: PlannedActivityCategory;
  stage: ScoutStage | 'all';
  troop: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  expectedCount: number;
  supervisorName: string;
  supervisorPhone: string;
  budgetMad: number;
  status: PlannedActivityStatus;
  summary: string;
}

export interface TechSheetScheduleRow {
  time: string;
  segment: string;
  lead: string;
}

export interface ActivityTechSheetRecord {
  id: string;
  refCode: string;
  activityTitle: string;
  category: PlannedActivityCategory;
  stage: ScoutStage | 'all';
  date: string;
  duration: string;
  location: string;
  troop: string;
  expectedCount: number;
  supervisors: string;
  objectives: string;
  equipment: string;
  scheduleRows: TechSheetScheduleRow[];
  budgetSummary: string;
  safetyPlan: string;
  createdAt: string;
}

export type AuthorityRecipientPresetId =
  | 'caid'
  | 'pasha'
  | 'commune'
  | 'gendarmerie'
  | 'youth_ministry'
  | 'custom';

export interface AuthorityNoticeRecord {
  id: string;
  refNumber: string;
  city: string;
  issueDate: string;
  recipientPreset: AuthorityRecipientPresetId;
  recipientTitle: string;
  recipientAddress: string;
  subject: string;
  activityTitle: string;
  activityDate: string;
  activityTime: string;
  activityLocation: string;
  targetStage: ScoutStage | 'all';
  expectedCount: number;
  supervisorName: string;
  supervisorPhone: string;
  customBody: string;
  delegateName: string;
}

export type PartnerEntityType =
  | 'company'
  | 'public_institution'
  | 'commune'
  | 'association';

export type PartnerSupportType =
  | 'financial'
  | 'logistics'
  | 'material'
  | 'coaching'
  | 'media';

export type PartnerStatus = 'proposed' | 'contacted' | 'active' | 'renewed';

export interface PartnerCompanyRecord {
  id: string;
  name: string;
  entityType: PartnerEntityType;
  sector: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  supportType: PartnerSupportType;
  estimatedAmountMad: number;
  status: PartnerStatus;
  notes: string;
}

/* ============================================================================
 * 3. Labels & Presets
 * ============================================================================ */

export const AUTHORITY_PRESETS: Array<{
  id: AuthorityRecipientPresetId;
  labelAr: string;
  labelFr: string;
  titleAr: string;
  titleFr: string;
  addressAr: string;
  addressFr: string;
}> = [
  {
    id: 'caid',
    labelAr: 'السيد قائد قيادة جمعة سحيم',
    labelFr: 'M. le Caïd — Caïdat Jemaat Shaim',
    titleAr: 'السيد قائد قيادة جمعة سحيم',
    titleFr: 'Monsieur le Caïd du Caïdat de Jemaat Shaim',
    addressAr: 'قيادة جمعة سحيم — إقليم آسفي',
    addressFr: 'Caïdat de Jemaat Shaim — Province de Safi',
  },
  {
    id: 'pasha',
    labelAr: 'السيد باشا باشوية جمعة سحيم',
    labelFr: 'M. le Pacha — Pachalik Jemaat Shaim',
    titleAr: 'السيد باشا باشوية جمعة سحيم',
    titleFr: 'Monsieur le Pacha de Jemaat Shaim',
    addressAr: 'باشوية جمعة سحيم — إقليم آسفي',
    addressFr: 'Pachalik de Jemaat Shaim — Province de Safi',
  },
  {
    id: 'commune',
    labelAr: 'السيد رئيس جماعة جمعة سحيم',
    labelFr: 'M. le Président de la Commune',
    titleAr: 'السيد رئيس مجلس جماعة جمعة سحيم',
    titleFr: 'Monsieur le Président de la Commune de Jemaat Shaim',
    addressAr: 'مقر جماعة جمعة سحيم — إقليم آسفي',
    addressFr: 'Commune de Jemaat Shaim — Province de Safi',
  },
  {
    id: 'gendarmerie',
    labelAr: 'السيد قائد مركز الدرك الملكي',
    labelFr: 'M. le Commandant de la Gendarmerie',
    titleAr: 'السيد قائد مركز الدرك الملكي بجمعة سحيم',
    titleFr: 'Monsieur le Commandant de la Gendarmerie Royale de Jemaat Shaim',
    addressAr: 'مركز الدرك الملكي — جمعة سحيم',
    addressFr: 'Brigade de la Gendarmerie Royale — Jemaat Shaim',
  },
  {
    id: 'youth_ministry',
    labelAr: 'المديرية الإقليمية للشباب — آسفي',
    labelFr: 'Direction Provinciale de la Jeunesse — Safi',
    titleAr: 'السيد المدير الإقليمي لوزارة الشباب والثقافة والتواصل — قطاع الشباب',
    titleFr: 'Monsieur le Directeur Provincial du Ministère de la Jeunesse',
    addressAr: 'المديرية الإقليمية بآسفي',
    addressFr: 'Direction Provinciale — Safi',
  },
  {
    id: 'custom',
    labelAr: 'جهة إدارية أخرى (تخصيص)',
    labelFr: 'Autre autorité (personnalisé)',
    titleAr: '',
    titleFr: '',
    addressAr: 'جمعة سحيم — إقليم آسفي',
    addressFr: 'Jemaat Shaim — Province de Safi',
  },
];

export function plannedCategoryLabel(cat: PlannedActivityCategory, lang: Language): string {
  const isAr = lang === 'ar';
  switch (cat) {
    case 'training':
      return isAr ? 'تدريب / تكوين' : 'Formation / Stage';
    case 'outing':
      return isAr ? 'خرجة ميدانية' : 'Sortie de terrain';
    case 'community':
      return isAr ? 'خدمة وتطوع' : 'Action citoyenne';
    case 'cultural':
      return isAr ? 'نشاط ثقافي وفني' : 'Culturel & artistique';
    case 'activity':
    default:
      return isAr ? 'نشاط كشفي مبرمج' : 'Activité programmée';
  }
}

export function plannedStatusLabel(status: PlannedActivityStatus, lang: Language): string {
  const isAr = lang === 'ar';
  switch (status) {
    case 'preparing':
      return isAr ? 'قيد التحضير' : 'En préparation';
    case 'ongoing':
      return isAr ? 'جارٍ التنفيذ' : 'En cours';
    case 'completed':
      return isAr ? 'مُنجز' : 'Réalisé';
    case 'scheduled':
    default:
      return isAr ? 'مُبرمج' : 'Programmé';
  }
}

export function plannedStageLabel(stage: ScoutStage | 'all', lang: Language): string {
  if (stage === 'all') {
    return lang === 'ar' ? 'جميع المراحل الكشفية' : 'Toutes les branches';
  }
  return stageDisplayName(stage, lang);
}

export function partnerEntityLabel(type: PartnerEntityType, lang: Language): string {
  const isAr = lang === 'ar';
  switch (type) {
    case 'public_institution':
      return isAr ? 'مؤسسة عمومية' : 'Institution publique';
    case 'commune':
      return isAr ? 'جماعة ترابية' : 'Collectivité territoriale';
    case 'association':
      return isAr ? 'جمعية شريكة' : 'Association partenaire';
    case 'company':
    default:
      return isAr ? 'شركة خاصة / داعم' : 'Entreprise / Sponsor';
  }
}

export function partnerSupportLabel(support: PartnerSupportType, lang: Language): string {
  const isAr = lang === 'ar';
  switch (support) {
    case 'financial':
      return isAr ? 'دعم مالي' : 'Financier';
    case 'logistics':
      return isAr ? 'دعم لوجستي ونقل' : 'Logistique & transport';
    case 'material':
      return isAr ? 'دعم عيني وعتاد' : 'Matériel & équipements';
    case 'coaching':
      return isAr ? 'تأطير وتكوين' : 'Encadrement';
    case 'media':
    default:
      return isAr ? 'مواكبة إعلامية' : 'Médias & visibilité';
  }
}

export function partnerStatusLabel(status: PartnerStatus, lang: Language): string {
  const isAr = lang === 'ar';
  switch (status) {
    case 'contacted':
      return isAr ? 'قيد التواصل' : 'Contacté';
    case 'active':
      return isAr ? 'شريك فعلي' : 'Partenaire actif';
    case 'renewed':
      return isAr ? 'شراكة مجددة' : 'Renouvelé';
    case 'proposed':
    default:
      return isAr ? 'مقترح' : 'Proposé';
  }
}

export function generateActivityRefCode(prefix: string, seq: number, year = '2026'): string {
  return `${prefix}-${year}-${String(Math.max(1, seq)).padStart(3, '0')}`;
}

/* ============================================================================
 * 4. Official Document Spec Builders (A4 PDF & A4 PNG)
 * ============================================================================ */

export function buildPlannedActivitiesImageSpec(
  items: PlannedActivityRecord[],
  lang: Language,
  seasonYear = '2026'
): OfficialImageDocumentSpec {
  const isAr = lang === 'ar';
  const totalExpected = items.reduce((s, a) => s + (Number(a.expectedCount) || 0), 0);
  const totalBudget = items.reduce((s, a) => s + (Number(a.budgetMad) || 0), 0);
  const trainingCount = items.filter((a) => a.category === 'training').length;

  const headers = isAr
    ? ['#', 'المرجع', 'عنوان النشاط / التدريب', 'النوع', 'المرحلة', 'التاريخ والوقت', 'المكان', 'العدد', 'الحالة']
    : ['#', 'Réf.', 'Activité / Formation', 'Type', 'Branche', 'Date & heure', 'Lieu', 'Eff.', 'Statut'];

  const rows = items.map((a, idx) => [
    idx + 1,
    a.refCode,
    a.titleAr,
    plannedCategoryLabel(a.category, lang),
    plannedStageLabel(a.stage, lang),
    `${a.date}\n${a.startTime}–${a.endTime}`,
    a.location,
    a.expectedCount,
    plannedStatusLabel(a.status, lang),
  ]);

  return {
    lang,
    filename: `osn-planned-activities-${seasonYear}`,
    orientation: 'landscape',
    title: isAr
      ? 'البرنامج الرسمي للأنشطة المبرمجة والتداريب الكشفية'
      : 'Programme officiel des activités et formations scoutes',
    subtitle: isAr
      ? `الموسم الكشفي ${seasonYear} — منظمة الكشاف الوطني (مندوبية جمعة سحيم)`
      : `Saison ${seasonYear} — Organisation Scout National (Jemaat Shaim)`,
    metaLine: isAr
      ? `عدد الأنشطة: ${items.length} · التداريب: ${trainingCount} · إجمالي المستفيدين المتوقعين: ${totalExpected} · الميزانية التقديرية: ${totalBudget.toLocaleString('en-US')} د.م`
      : `Activités : ${items.length} · Formations : ${trainingCount} · Bénéficiaires : ${totalExpected} · Budget : ${totalBudget.toLocaleString('en-US')} MAD`,
    metrics: [
      { label: isAr ? 'مجموع الأنشطة' : 'Activités', value: items.length, tone: 'navy' },
      { label: isAr ? 'التداريب والورشات' : 'Formations', value: trainingCount, tone: 'orange' },
      { label: isAr ? 'المستفيدون المتوقعون' : 'Bénéficiaires', value: totalExpected, tone: 'emerald' },
      { label: isAr ? 'الميزانية (د.م)' : 'Budget (MAD)', value: totalBudget.toLocaleString('en-US'), tone: 'navy' },
    ],
    table: {
      headers,
      rows: rows.length > 0 ? rows : [[1, '—', isAr ? 'لا توجد أنشطة مبرمجة حالياً' : 'Aucune activité', '—', '—', '—', '—', 0, '—']],
      colWeights: [0.4, 0.95, 2.0, 1.05, 1.15, 1.25, 1.35, 0.55, 0.85],
    },
    signatures: isAr
      ? ['توقيع مسؤول البرامج والتداريب', 'إمضاء وخاتم مندوب جمعة سحيم']
      : ['Signature du responsable programmes', 'Cachet et signature du Délégué'],
  };
}

export function buildTechSheetImageSpec(
  sheet: ActivityTechSheetRecord,
  lang: Language
): OfficialImageDocumentSpec {
  const isAr = lang === 'ar';

  const sections = [
    {
      heading: isAr ? '1. الأهداف التربوية والتكوينية' : '1. Objectifs pédagogiques',
      body: sheet.objectives,
    },
    {
      heading: isAr ? '2. الوسائل والعتاد واللوجستيك اللازم' : '2. Matériel & logistique',
      body: sheet.equipment,
    },
    {
      heading: isAr ? '3. الميزانية التقديرية والتمويل' : '3. Budget prévisionnel',
      body: sheet.budgetSummary,
    },
    {
      heading: isAr ? '4. إجراءات السلامة والإسعافات الأولية' : '4. Sécurité & premiers secours',
      body: sheet.safetyPlan,
    },
  ].filter((s) => s.body.trim().length > 0);

  const validSchedule = sheet.scheduleRows.filter((r) => r.time.trim() || r.segment.trim());

  return {
    lang,
    filename: `osn-fiche-technique-${sheet.refCode}`,
    orientation: 'portrait',
    title: isAr
      ? `البطاقة التقنية للنشاط: ${sheet.activityTitle}`
      : `Fiche technique d’activité : ${sheet.activityTitle}`,
    subtitle: `${plannedCategoryLabel(sheet.category, lang)} · ${plannedStageLabel(sheet.stage, lang)} · ${sheet.troop}`,
    metaLine: isAr
      ? `المرجع: ${sheet.refCode} · التاريخ: ${sheet.date} · المدة: ${sheet.duration} · المكان: ${sheet.location} · المؤطرون: ${sheet.supervisors}`
      : `Réf. : ${sheet.refCode} · Date : ${sheet.date} · Durée : ${sheet.duration} · Lieu : ${sheet.location}`,
    metrics: [
      { label: isAr ? 'الفئة المستهدفة' : 'Branche', value: plannedStageLabel(sheet.stage, lang), tone: 'navy' },
      { label: isAr ? 'العدد المتوقع' : 'Participants', value: sheet.expectedCount, tone: 'emerald' },
      { label: isAr ? 'المدة الزمنية' : 'Durée', value: sheet.duration, tone: 'orange' },
    ],
    sections,
    table:
      validSchedule.length > 0
        ? {
            headers: isAr
              ? ['#', 'التوقيت', 'الفقرة / الورشة / المرحلة', 'المسؤول / المؤطر']
              : ['#', 'Horaire', 'Séquence / Atelier', 'Responsable'],
            rows: validSchedule.map((r, i) => [i + 1, r.time, r.segment, r.lead || '—']),
            colWeights: [0.4, 1.0, 2.5, 1.3],
          }
        : undefined,
    signatures: isAr
      ? ['توقيع القائد المشرف على النشاط', 'مصادقة وخاتم مندوب جمعة سحيم']
      : ['Signature du chef d’activité', 'Validation du Délégué'],
    footerNote: isAr
      ? 'البطاقة التقنية الرسمية للنشاط — منظمة الكشاف الوطني، مندوبية جمعة سحيم'
      : 'Fiche technique officielle — Organisation Scout National, Jemaat Shaim',
  };
}

export function buildAuthorityNoticeLetterBody(
  notice: AuthorityNoticeRecord,
  lang: Language
): string {
  const isAr = lang === 'ar';
  const stageText = plannedStageLabel(notice.targetStage, lang);

  if (notice.customBody.trim()) {
    return notice.customBody.trim();
  }

  if (isAr) {
    return [
      'سلام تام بوجود مولانا الإمام، وبعد؛',
      '',
      `يشرفنا في منظمة الكشاف الوطني — مندوبية جمعة سحيم، وفي إطار تنفيذ برنامجنا السنوي التربوي والتأطيري الهادف إلى خدمة الطفولة والشباب وترسيخ قيم المواطنة الصالحة والعمل التطوعي، أن نرفع إلى علم سيادتكم الموقرة إخباراً بتنظيم نشاط كشفي وفق المعطيات الآتية:`,
      '',
      `• عنوان النشاط: ${notice.activityTitle}`,
      `• الفئة المستهدفة: ${stageText}`,
      `• التاريخ والتوقيت: ${notice.activityDate} (${notice.activityTime})`,
      `• المكان: ${notice.activityLocation}`,
      `• العدد المتوقع للمشاركين: حوالي ${notice.expectedCount} مشاركاً ومؤطراً`,
      `• القائد المسؤول عن التنسيق: ${notice.supervisorName}${notice.supervisorPhone ? ` — الهاتف: ${notice.supervisorPhone}` : ''}`,
      '',
      'ونؤكد لسيادتكم التزام المندوبية التام بجميع الضوابط القانونية والتنظيمية وشروط السلامة والمحافظة على النظام العام ونظافة الفضاء المحتضن للنشاط.',
      '',
      'وفي انتظار تفاعلكم الإيجابي وتعاونكم المعهود، تفضلوا سيادتكم بقبول أسمى عبارات التقدير والاحترام.',
      '',
      'والسلام.',
    ].join('\n');
  }

  return [
    'Monsieur,',
    '',
    'Dans le cadre de son programme annuel éducatif et citoyen, l’Organisation Scout National — Délégation de Jemaat Shaim a l’honneur de vous informer de l’organisation de l’activité scoute suivante :',
    '',
    `• Intitulé : ${notice.activityTitle}`,
    `• Branche cible : ${stageText}`,
    `• Date & horaire : ${notice.activityDate} (${notice.activityTime})`,
    `• Lieu : ${notice.activityLocation}`,
    `• Effectif prévisionnel : environ ${notice.expectedCount} participants et encadrants`,
    `• Responsable : ${notice.supervisorName}${notice.supervisorPhone ? ` — Tél. : ${notice.supervisorPhone}` : ''}`,
    '',
    'Nous vous assurons du strict respect de la réglementation en vigueur ainsi que de toutes les dispositions de sécurité et d’ordre public.',
    '',
    'Veuillez agréer, Monsieur, l’expression de notre haute considération.',
  ].join('\n');
}

export function buildAuthorityNoticeImageSpec(
  notice: AuthorityNoticeRecord,
  lang: Language
): OfficialImageDocumentSpec {
  const isAr = lang === 'ar';
  const body = buildAuthorityNoticeLetterBody(notice, lang);

  return {
    lang,
    filename: `osn-authority-notice-${notice.refNumber.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    orientation: 'portrait',
    title: notice.subject,
    subtitle: isAr
      ? `إلى: ${notice.recipientTitle} — ${notice.recipientAddress}`
      : `À l’attention de : ${notice.recipientTitle} — ${notice.recipientAddress}`,
    metaLine: isAr
      ? `المرجع: ${notice.refNumber} · ${notice.city} في: ${notice.issueDate}`
      : `Réf. : ${notice.refNumber} · ${notice.city}, le : ${notice.issueDate}`,
    sections: [
      {
        heading: isAr ? 'نص الإخبار الرسمي الموجه للسلطة' : 'Lettre d’information officielle',
        body,
      },
    ],
    signatures: isAr
      ? [`الكاتب العام / القائد المسؤول: ${notice.supervisorName}`, `مندوب جمعة سحيم: ${notice.delegateName}`]
      : [`Responsable : ${notice.supervisorName}`, `Délégué OSN : ${notice.delegateName}`],
    footerNote: isAr
      ? 'مراسلة رسمية — منظمة الكشاف الوطني، دار الشباب جمعة سحيم، إقليم آسفي'
      : 'Correspondance officielle — Organisation Scout National, Jemaat Shaim',
  };
}

export function buildPartnersDirectoryImageSpec(
  partners: PartnerCompanyRecord[],
  lang: Language
): OfficialImageDocumentSpec {
  const isAr = lang === 'ar';
  const activeCount = partners.filter((p) => p.status === 'active' || p.status === 'renewed').length;
  const totalEst = partners.reduce((s, p) => s + (Number(p.estimatedAmountMad) || 0), 0);

  return {
    lang,
    filename: `osn-partners-directory-${new Date().toISOString().slice(0, 10)}`,
    orientation: 'landscape',
    title: isAr
      ? 'دليل الشركات والمؤسسات والشركاء الداعمين'
      : 'Annuaire des entreprises, institutions et partenaires',
    subtitle: isAr
      ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
      : 'Organisation Scout National — Délégation Jemaat Shaim',
    metaLine: isAr
      ? `عدد الشركاء: ${partners.length} · الشركاء الفعليون: ${activeCount} · القيمة التقديرية للدعم: ${totalEst.toLocaleString('en-US')} د.م`
      : `Total : ${partners.length} · Actifs : ${activeCount} · Valeur estimée : ${totalEst.toLocaleString('en-US')} MAD`,
    metrics: [
      { label: isAr ? 'إجمالي الجهات' : 'Total entités', value: partners.length, tone: 'navy' },
      { label: isAr ? 'شركاء فعليون' : 'Partenaires actifs', value: activeCount, tone: 'emerald' },
      { label: isAr ? 'تقدير الدعم (د.م)' : 'Estimation (MAD)', value: totalEst.toLocaleString('en-US'), tone: 'orange' },
    ],
    table: {
      headers: isAr
        ? ['#', 'اسم الشركة / المؤسسة', 'الصنف', 'القطاع', 'المخاطَب', 'الهاتف', 'نوع الدعم', 'الحالة']
        : ['#', 'Entreprise / Institution', 'Catégorie', 'Secteur', 'Contact', 'Tél.', 'Soutien', 'Statut'],
      rows:
        partners.length > 0
          ? partners.map((p, i) => [
              i + 1,
              p.name,
              partnerEntityLabel(p.entityType, lang),
              p.sector || '—',
              p.contactPerson || '—',
              p.phone || '—',
              partnerSupportLabel(p.supportType, lang),
              partnerStatusLabel(p.status, lang),
            ])
          : [[1, isAr ? 'لا يوجد شركاء مسجلون بعد' : 'Aucun partenaire', '—', '—', '—', '—', '—', '—']],
      colWeights: [0.4, 1.9, 1.2, 1.1, 1.2, 1.1, 1.1, 0.9],
    },
    signatures: isAr
      ? ['توقيع لجنة الشراكة والعلاقات العامة', 'إمضاء وخاتم مندوب جمعة سحيم']
      : ['Commission partenariats', 'Cachet et signature du Délégué'],
  };
}

export function buildPartnershipLetterBody(
  partner: PartnerCompanyRecord,
  lang: Language,
  programTitle: string,
  issueDate: string
): string {
  const isAr = lang === 'ar';
  const support = partnerSupportLabel(partner.supportType, lang);
  const amountLineAr =
    partner.estimatedAmountMad > 0
      ? `\n• القيمة التقديرية للمساهمة المقترحة: ${partner.estimatedAmountMad.toLocaleString('en-US')} درهم (أو ما يعادلها عينياً/لوجستياً).`
      : '';
  const amountLineFr =
    partner.estimatedAmountMad > 0
      ? `\n• Contribution estimée proposée : ${partner.estimatedAmountMad.toLocaleString('en-US')} MAD (en numéraire ou en nature).`
      : '';

  if (isAr) {
    return [
      `جمعة سحيم في: ${issueDate}`,
      '',
      'سلام تام وبعد؛',
      '',
      `تتشرف منظمة الكشاف الوطني — مندوبية جمعة سحيم بمراسلتكم اليوم في إطار انفتاحها على النسيج الاقتصادي والاجتماعي والمؤسساتي بإقليم آسفي، وسعياً منها إلى تعزيز برامجها التربوية والتكوينية الموجهة لأطفال وشباب المنطقة.`,
      '',
      `وعليه، نقترح على مؤسستكم الموقرة (${partner.name}) إرساء شراكة أو دعم لفائدة برنامجنا: "${programTitle}"، وذلك عبر صيغة: ${support}.${amountLineAr}`,
      '',
      'وفي المقابل، تلتزم المندوبية بإبراز شعار مؤسستكم في كافة الدعامات الرسمية والرقمية والملصقات والأنشطة، مع توجيه شهادة شكر وتقدير رسمية وتقرير تركيبي حول أثر مساهمتكم المجتمعية.',
      '',
      'وإننا إذ نثمن عالياً روح المسؤولية الاجتماعية التي تتحلون بها، نظل رهن إشارتكم لعقد لقاء تنسيقي وتقديم الملف التقني المفصل.',
      '',
      'وتفضلوا بقبول فائق التقدير والاحترام.',
    ].join('\n');
  }

  return [
    `Jemaat Shaim, le ${issueDate}`,
    '',
    'Madame, Monsieur,',
    '',
    `L’Organisation Scout National — Délégation de Jemaat Shaim a l’honneur de solliciter votre entreprise (${partner.name}) en vue d’un partenariat citoyen soutenant notre programme éducatif : « ${programTitle} ».`,
    '',
    `• Formule de partenariat souhaitée : ${support}.${amountLineFr}`,
    '',
    'En contrepartie, la délégation s’engage à valoriser votre image sur nos supports officiels, numériques et lors des cérémonies publiques, et à vous remettre un rapport bilan accompagné d’une attestation officielle de remerciement.',
    '',
    'Nous restons à votre disposition pour convenir d’une rencontre de présentation et vous remercions par avance de votre engagement sociétal.',
    '',
    'Veuillez agréer l’expression de nos salutations distinguées.',
  ].join('\n');
}

export function buildPartnershipLetterImageSpec(
  partner: PartnerCompanyRecord,
  lang: Language,
  programTitle: string,
  issueDate: string
): OfficialImageDocumentSpec {
  const isAr = lang === 'ar';
  return {
    lang,
    filename: `osn-partnership-request-${partner.id}`,
    orientation: 'portrait',
    title: isAr
      ? `طلب شراكة ودعم — ${partner.name}`
      : `Demande de partenariat — ${partner.name}`,
    subtitle: isAr
      ? `إلى: السيد(ة) المدير(ة) العام(ة) / ${partner.contactPerson || partner.name} (${partner.city})`
      : `À l’attention de : ${partner.contactPerson || partner.name} (${partner.city})`,
    metaLine: isAr
      ? `البرنامج المستهدف: ${programTitle} · نوع الدعم: ${partnerSupportLabel(partner.supportType, lang)}`
      : `Programme : ${programTitle} · Type : ${partnerSupportLabel(partner.supportType, lang)}`,
    sections: [
      {
        heading: isAr ? 'موضوع الطلب: شراكة ودعم عمل كشفي وتربوي' : 'Objet : Demande de partenariat et de sponsoring',
        body: buildPartnershipLetterBody(partner, lang, programTitle, issueDate),
      },
    ],
    signatures: isAr
      ? ['مسؤول الشراكات والتمويل', 'إمضاء وخاتم مندوب جمعة سحيم']
      : ['Chargé des partenariats', 'Cachet et signature du Délégué'],
    footerNote: isAr
      ? 'طلب شراكة رسمي — منظمة الكشاف الوطني، مندوبية جمعة سحيم'
      : 'Demande de partenariat officielle — Organisation Scout National',
  };
}

/* ============================================================================
 * 5. Word (.doc) Export Builders (strictly HTML-escaped)
 * ============================================================================ */

export function buildPlannedActivitiesWordDoc(
  items: PlannedActivityRecord[],
  lang: Language,
  seasonYear = '2026'
): string {
  const isAr = lang === 'ar';
  const headers = isAr
    ? ['ر.ت', 'المرجع', 'العنوان', 'النوع', 'المرحلة', 'التاريخ', 'التوقيت', 'المكان', 'العدد', 'الحالة']
    : ['N°', 'Réf.', 'Titre', 'Type', 'Branche', 'Date', 'Horaire', 'Lieu', 'Eff.', 'Statut'];
  const rows = items.map((a, i) => [
    i + 1,
    a.refCode,
    a.titleAr,
    plannedCategoryLabel(a.category, lang),
    plannedStageLabel(a.stage, lang),
    a.date,
    `${a.startTime} - ${a.endTime}`,
    a.location,
    a.expectedCount,
    plannedStatusLabel(a.status, lang),
  ]);

  return buildOfficialWordDocument({
    lang,
    landscape: true,
    docTitle: isAr ? 'البرنامج الرسمي للأنشطة المبرمجة والتداريب الكشفية' : 'Programme des activités et formations',
    subtitle: isAr ? `الموسم الكشفي ${seasonYear} — عدد البرامج: ${items.length}` : `Saison ${seasonYear} — ${items.length} activité(s)`,
    metaLine: isAr ? `تاريخ الإصدار: ${new Date().toLocaleDateString('ar-MA')}` : `Édité le : ${new Date().toLocaleDateString('fr-FR')}`,
    sectionsHtml: buildHtmlTableSection(headers, rows),
  });
}

export function buildTechSheetWordDoc(
  sheet: ActivityTechSheetRecord,
  lang: Language
): string {
  const isAr = lang === 'ar';
  const infoTable = buildHtmlTableSection(
    isAr ? ['الخانة', 'المعطيات'] : ['Champ', 'Détails'],
    [
      [isAr ? 'المرجع' : 'Référence', sheet.refCode],
      [isAr ? 'نوع النشاط' : 'Type', plannedCategoryLabel(sheet.category, lang)],
      [isAr ? 'المرحلة المستهدفة' : 'Branche cible', plannedStageLabel(sheet.stage, lang)],
      [isAr ? 'التاريخ والمدة' : 'Date & durée', `${sheet.date} — ${sheet.duration}`],
      [isAr ? 'المكان / الفضاء' : 'Lieu', sheet.location],
      [isAr ? 'الفوج المنظم' : 'Groupe', sheet.troop],
      [isAr ? 'العدد المتوقع' : 'Participants prévus', sheet.expectedCount],
      [isAr ? 'هيئة التأطير' : 'Encadrants', sheet.supervisors],
    ]
  );

  const block = (title: string, text: string) =>
    text.trim()
      ? `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(text).replace(/\n/g, '<br />')}</p>`
      : '';

  const scheduleHtml =
    sheet.scheduleRows.length > 0
      ? `<h2>${escapeHtml(isAr ? 'الجدول الزمني وفقرات النشاط' : 'Déroulement horaire')}</h2>${buildHtmlTableSection(
          isAr ? ['#', 'التوقيت', 'الفقرة / الورشة', 'المسؤول'] : ['#', 'Horaire', 'Séquence', 'Responsable'],
          sheet.scheduleRows.map((r, i) => [i + 1, r.time, r.segment, r.lead || '—'])
        )}`
      : '';

  return buildOfficialWordDocument({
    lang,
    landscape: false,
    docTitle: isAr ? `البطاقة التقنية للنشاط: ${sheet.activityTitle}` : `Fiche technique : ${sheet.activityTitle}`,
    subtitle: `${plannedCategoryLabel(sheet.category, lang)} · ${plannedStageLabel(sheet.stage, lang)}`,
    metaLine: `${isAr ? 'المرجع:' : 'Réf. :'} ${sheet.refCode} · ${sheet.date}`,
    sectionsHtml: [
      infoTable,
      block(isAr ? 'الأهداف التربوية والتكوينية' : 'Objectifs pédagogiques', sheet.objectives),
      block(isAr ? 'الوسائل والعتاد واللوجستيك' : 'Matériel & logistique', sheet.equipment),
      scheduleHtml,
      block(isAr ? 'الميزانية التقديرية' : 'Budget prévisionnel', sheet.budgetSummary),
      block(isAr ? 'إجراءات السلامة والإسعافات الأولية' : 'Sécurité & secours', sheet.safetyPlan),
    ].join('\n'),
    signatures: isAr
      ? ['توقيع القائد المشرف', 'مصادقة وخاتم مندوب جمعة سحيم']
      : ['Chef d’activité', 'Visa du Délégué'],
  });
}

export function buildAuthorityNoticeWordDoc(
  notice: AuthorityNoticeRecord,
  lang: Language
): string {
  const isAr = lang === 'ar';
  const body = buildAuthorityNoticeLetterBody(notice, lang);
  const bodyHtml = `<p style="font-size:11pt;line-height:1.9;text-align:justify;">${escapeHtml(body).replace(/\n/g, '<br />')}</p>`;

  return buildOfficialWordDocument({
    lang,
    landscape: false,
    docTitle: notice.subject,
    subtitle: `${isAr ? 'إلى:' : 'À :'} ${notice.recipientTitle} — ${notice.recipientAddress}`,
    metaLine: `${isAr ? 'المرجع:' : 'Réf. :'} ${notice.refNumber} · ${notice.city} ${isAr ? 'في:' : 'le'} ${notice.issueDate}`,
    sectionsHtml: bodyHtml,
    signatures: isAr
      ? [`القائد المسؤول: ${notice.supervisorName}`, `مندوب جمعة سحيم: ${notice.delegateName}`]
      : [`Responsable : ${notice.supervisorName}`, `Délégué OSN : ${notice.delegateName}`],
  });
}

export function buildPartnersWordDoc(
  partners: PartnerCompanyRecord[],
  lang: Language
): string {
  const isAr = lang === 'ar';
  const headers = isAr
    ? ['ر.ت', 'اسم الشركة / المؤسسة', 'الصنف', 'القطاع', 'المخاطَب', 'الهاتف', 'البريد', 'نوع الدعم', 'الحالة']
    : ['N°', 'Entreprise / Institution', 'Type', 'Secteur', 'Contact', 'Tél.', 'Email', 'Soutien', 'Statut'];
  const rows = partners.map((p, i) => [
    i + 1,
    p.name,
    partnerEntityLabel(p.entityType, lang),
    p.sector || '—',
    p.contactPerson || '—',
    p.phone || '—',
    p.email || '—',
    partnerSupportLabel(p.supportType, lang),
    partnerStatusLabel(p.status, lang),
  ]);

  return buildOfficialWordDocument({
    lang,
    landscape: true,
    docTitle: isAr ? 'دليل الشركات والمؤسسات والشركاء الداعمين' : 'Annuaire des partenaires et sponsors',
    subtitle: isAr ? `إجمالي الجهات: ${partners.length}` : `Total : ${partners.length}`,
    metaLine: isAr ? `تاريخ الإصدار: ${new Date().toLocaleDateString('ar-MA')}` : `Édité le : ${new Date().toLocaleDateString('fr-FR')}`,
    sectionsHtml: buildHtmlTableSection(headers, rows),
  });
}

export function buildPartnershipLetterWordDoc(
  partner: PartnerCompanyRecord,
  lang: Language,
  programTitle: string,
  issueDate: string
): string {
  const isAr = lang === 'ar';
  const body = buildPartnershipLetterBody(partner, lang, programTitle, issueDate);
  return buildOfficialWordDocument({
    lang,
    landscape: false,
    docTitle: isAr ? `طلب شراكة ودعم — ${partner.name}` : `Demande de partenariat — ${partner.name}`,
    subtitle: `${isAr ? 'إلى:' : 'À :'} ${partner.contactPerson || partner.name} (${partner.city})`,
    metaLine: `${isAr ? 'البرنامج:' : 'Programme :'} ${programTitle}`,
    sectionsHtml: `<p style="font-size:11pt;line-height:1.9;text-align:justify;">${escapeHtml(body).replace(/\n/g, '<br />')}</p>`,
    signatures: isAr
      ? ['مسؤول الشراكات والتمويل', 'إمضاء وخاتم مندوب جمعة سحيم']
      : ['Chargé des partenariats', 'Cachet et signature du Délégué'],
  });
}
