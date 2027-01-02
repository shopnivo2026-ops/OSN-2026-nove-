import {
  SCOUT_STAGES,
  SCOUT_TROOPS,
  type ApplicationStatus,
  type Language,
  type RegistrationRecord,
  type ScoutStage,
} from '../types/scout.ts';

export interface ChartSlice {
  id: string;
  labelAr: string;
  labelFr: string;
  count: number;
  percentage: number;
  color: string;
}

export interface RegistrationAnalytics {
  total: number;
  approved: number;
  underReview: number;
  pending: number;
  rejected: number;
  approvalRate: number;
  completeFiles: number;
  activeTroopsCount: number;
  statusSlices: ChartSlice[];
  stageSlices: ChartSlice[];
  troopBars: ChartSlice[];
}

export type RosterSortKey =
  | 'date_desc'
  | 'date_asc'
  | 'name_asc'
  | 'troop_asc'
  | 'stage_asc'
  | 'status_asc';

export interface OfficialReplyTemplate {
  id: string;
  titleAr: string;
  titleFr: string;
  categoryAr: string;
  categoryFr: string;
  recommendedStatus?: ApplicationStatus;
  bodyAr: string;
  bodyFr: string;
}

const STAGE_PALETTE: Record<ScoutStage, string> = {
  baraem: '#F59E0B',
  ashbal: '#F47721',
  kashaf: '#073B70',
  motaqadem: '#0284C7',
  jawwala: '#16A34A',
  qada: '#7C3AED',
};

const BAR_PALETTE = ['#073B70', '#F47721', '#0A4B8D', '#D97706', '#0284C7', '#16A34A'];

export const OSN_REPLY_TEMPLATES: OfficialReplyTemplate[] = [
  {
    id: 'welcome_accepted',
    titleAr: 'قبول الانخراط والترحيب',
    titleFr: 'Acceptation et bienvenue',
    categoryAr: 'قبول',
    categoryFr: 'Acceptation',
    recommendedStatus: 'approved',
    bodyAr:
      'السلام عليكم {fullName}، يسعدنا إخباركم بقبول طلب انخراطكم بصفة رسمية في منظمة الكشاف الوطني — مندوبية جمعة سحيم ضمن {troop} ({stage}). رمز ملفكم: {trackingCode}. مرحباً بكم بمقر دار الشباب جمعة سحيم يوم الأحد على الساعة 10:00 صباحاً لاستكمال الحصة الافتتاحية.',
    bodyFr:
      'Bonjour {fullName}, nous avons le plaisir de confirmer votre adhésion officielle à l’Organisation Scout National — Délégation Jemaat Shaim au sein de {troop} ({stage}). Code dossier : {trackingCode}. Rendez-vous à Dar Chabab Jemaat Shaim dimanche à 10h00.',
  },
  {
    id: 'docs_missing',
    titleAr: 'استكمال وثائق التسجيل',
    titleFr: 'Complément de dossier',
    categoryAr: 'متابعة الملف',
    categoryFr: 'Suivi dossier',
    recommendedStatus: 'pending',
    bodyAr:
      'السلام عليكم {fullName}، بخصوص طلبكم ({trackingCode}) لدى {troop}، المرجو إيداع باقي الوثائق الإدارية بمقر المندوبية (عقد الازدياد، صورتان شمسيتان، والتزام ولي الأمر موقّع) حتى يتسنى المصادقة النهائية على تسجيلكم.',
    bodyFr:
      'Bonjour {fullName}, concernant votre demande ({trackingCode}) au sein de {troop}, merci de déposer les pièces manquantes à Dar Chabab Jemaat Shaim (extrait de naissance, 2 photos et engagement parental signé) pour finaliser votre inscription.',
  },
  {
    id: 'pending_review',
    titleAr: 'تأكيد استلام الطلب وقيد الدراسة',
    titleFr: 'Accusé de réception — en cours',
    categoryAr: 'إخبار',
    categoryFr: 'Information',
    recommendedStatus: 'pending',
    bodyAr:
      'تحية كشفية طيبة {fullName}، نؤكد لكم التوصل بطلب انخراطكم ({trackingCode}) في {troop} ({stage}) بمدينة {city}. ملفكم قيد الدراسة حالياً من طرف قيادة مندوبية جمعة سحيم وسيتم إشعاركم فور البت فيه.',
    bodyFr:
      'Salutations scoutes {fullName}, nous accusons réception de votre dossier ({trackingCode}) pour {troop} ({stage}) à {city}. Votre demande est en cours d’examen par la direction de la délégation Jemaat Shaim.',
  },
  {
    id: 'guardian_meeting',
    titleAr: 'دعوة لقاء تواصلي مع ولي الأمر',
    titleFr: 'Invitation rencontre tuteur',
    categoryAr: 'تواصل أسري',
    categoryFr: 'Parents',
    recommendedStatus: 'pending',
    bodyAr:
      'السلام عليكم السيد(ة) {guardianName} ولي أمر المنخرط(ة) {fullName}، ندعوكم لحضور لقاء تعارفي وتوجيهي بمقر دار الشباب جمعة سحيم للتعريف ببرنامج {troop} ومستلزمات الموسم الكشفي. رمز المتابعة: {trackingCode}.',
    bodyFr:
      'Bonjour M./Mme {guardianName}, tuteur de {fullName}, nous vous invitons à une rencontre d’orientation à Dar Chabab Jemaat Shaim concernant le programme de {troop}. Référence : {trackingCode}.',
  },
  {
    id: 'badge_ceremony',
    titleAr: 'موعد تسليم المنديل والشارة الكشفية',
    titleFr: 'Remise du foulard scout',
    categoryAr: 'تأكيد ميداني',
    categoryFr: 'Intégration',
    recommendedStatus: 'approved',
    bodyAr:
      'مبارك {fullName}! تم إدراج اسمكم ضمن اللائحة الرسمية لـ {troop} ({trackingCode}). ندعوكم للحضور في الموعد المحدد بمقر المندوبية لاستلام الاستمارة المؤشرة وتنسيق انضمامكم للوحدة.',
    bodyFr:
      'Félicitations {fullName} ! Vous êtes inscrit(e) sur la liste officielle de {troop} ({trackingCode}). Présentez-vous au siège de la délégation pour le visa final et votre intégration.',
  },
];

export function stageDisplayName(stageId: string, lang: Language): string {
  const found = SCOUT_STAGES.find((s) => s.id === stageId);
  if (!found) return stageId;
  return lang === 'ar' ? found.ar : found.fr;
}

export function statusDisplayName(status: ApplicationStatus, lang: Language): string {
  if (status === 'approved') return lang === 'ar' ? 'مقبول' : 'Approuvé';
  if (status === 'under_review') return lang === 'ar' ? 'قيد المراجعة' : 'En cours d’examen';
  if (status === 'rejected') return lang === 'ar' ? 'مرفوض' : 'Refusé';
  return lang === 'ar' ? 'جديد' : 'Nouveau';
}

export function renderReplyTemplate(
  template: OfficialReplyTemplate,
  reg: Pick<
    RegistrationRecord,
    'fullName' | 'trackingCode' | 'troop' | 'stage' | 'city' | 'guardianName'
  >,
  lang: Language
): string {
  const raw = lang === 'ar' ? template.bodyAr : template.bodyFr;
  const stageText = stageDisplayName(reg.stage, lang);
  const guardianFallback = reg.guardianName?.trim() || (lang === 'ar' ? 'ولي الأمر' : 'tuteur');
  return raw
    .replaceAll('{fullName}', reg.fullName || '')
    .replaceAll('{trackingCode}', reg.trackingCode || '')
    .replaceAll('{troop}', reg.troop || '')
    .replaceAll('{stage}', stageText)
    .replaceAll('{city}', reg.city || (lang === 'ar' ? 'جمعة سحيم' : 'Jemaat Shaim'))
    .replaceAll('{guardianName}', guardianFallback);
}

export function isDossierComplete(reg: RegistrationRecord): boolean {
  return Boolean(
    reg.fullName.trim() &&
      reg.phone.trim() &&
      reg.educationLevel.trim() &&
      (reg.guardianName?.trim() || reg.guardianPhone?.trim()) &&
      reg.photoDataUrl
  );
}

export function computeRegistrationAnalytics(
  records: RegistrationRecord[]
): RegistrationAnalytics {
  const total = records.length;
  let approved = 0;
  let underReview = 0;
  let pending = 0;
  let rejected = 0;
  let completeFiles = 0;

  const stageCounts = new Map<ScoutStage, number>();
  for (const st of SCOUT_STAGES) {
    stageCounts.set(st.id, 0);
  }

  const troopCounts = new Map<string, number>();
  for (const tr of SCOUT_TROOPS) {
    troopCounts.set(tr.ar, 0);
  }

  for (const r of records) {
    if (r.status === 'approved') approved++;
    else if (r.status === 'under_review') underReview++;
    else if (r.status === 'rejected') rejected++;
    else pending++;

    if (isDossierComplete(r)) completeFiles++;

    stageCounts.set(r.stage, (stageCounts.get(r.stage) ?? 0) + 1);
    const troopKey = r.troop?.trim() || 'أخرى';
    troopCounts.set(troopKey, (troopCounts.get(troopKey) ?? 0) + 1);
  }

  const pct = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0);

  const statusSlices: ChartSlice[] = [
    {
      id: 'approved',
      labelAr: 'مقبول',
      labelFr: 'Approuvé',
      count: approved,
      percentage: pct(approved),
      color: '#16A34A',
    },
    {
      id: 'under_review',
      labelAr: 'قيد المراجعة',
      labelFr: 'En examen',
      count: underReview,
      percentage: pct(underReview),
      color: '#0284C7',
    },
    {
      id: 'pending',
      labelAr: 'جديد',
      labelFr: 'Nouveau',
      count: pending,
      percentage: pct(pending),
      color: '#F47721',
    },
    {
      id: 'rejected',
      labelAr: 'مرفوض',
      labelFr: 'Refusé',
      count: rejected,
      percentage: pct(rejected),
      color: '#DC2626',
    },
  ];

  const stageSlices: ChartSlice[] = SCOUT_STAGES.map((st) => {
    const count = stageCounts.get(st.id) ?? 0;
    return {
      id: st.id,
      labelAr: st.ar,
      labelFr: st.fr,
      count,
      percentage: pct(count),
      color: STAGE_PALETTE[st.id],
    };
  });

  const troopBars: ChartSlice[] = Array.from(troopCounts.entries())
    .map(([troopName, count], idx) => {
      const matched = SCOUT_TROOPS.find(
        (t) => t.ar === troopName || t.fr === troopName
      );
      return {
        id: troopName,
        labelAr: matched ? matched.ar : troopName,
        labelFr: matched ? matched.fr : troopName,
        count,
        percentage: pct(count),
        color: BAR_PALETTE[idx % BAR_PALETTE.length],
      };
    })
    .sort((a, b) => b.count - a.count);

  const activeTroopsCount = troopBars.filter((b) => b.count > 0).length;

  return {
    total,
    approved,
    underReview,
    pending,
    rejected,
    approvalRate: pct(approved),
    completeFiles,
    activeTroopsCount,
    statusSlices,
    stageSlices,
    troopBars,
  };
}

export function sortRegistrations(
  records: RegistrationRecord[],
  sortKey: RosterSortKey
): RegistrationRecord[] {
  const copy = [...records];
  const statusWeight: Record<ApplicationStatus, number> = {
    pending: 0,
    under_review: 1,
    approved: 2,
    rejected: 3,
  };

  copy.sort((a, b) => {
    switch (sortKey) {
      case 'date_asc':
        return a.createdAtMs - b.createdAtMs;
      case 'name_asc':
        return a.fullName.localeCompare(b.fullName, 'ar');
      case 'troop_asc':
        return a.troop.localeCompare(b.troop, 'ar') || b.createdAtMs - a.createdAtMs;
      case 'stage_asc':
        return a.stage.localeCompare(b.stage) || b.createdAtMs - a.createdAtMs;
      case 'status_asc':
        return statusWeight[a.status] - statusWeight[b.status] || b.createdAtMs - a.createdAtMs;
      case 'date_desc':
      default:
        return b.createdAtMs - a.createdAtMs;
    }
  });

  return copy;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeSpreadsheetFormulaCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmed = /^[=@\t\r]/.test(raw) ? `'${raw}` : raw;
  return escapeHtml(trimmed);
}

/** Builds an official Word-compatible (.doc) RTL/LTR table document styled like OSN Word rosters. */
export function buildRegistrationsWordDoc(
  records: RegistrationRecord[],
  lang: Language = 'ar',
  seasonYear = '2026'
): string {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const align = isAr ? 'right' : 'left';
  const today = new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR');

  const title = isAr
    ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
    : 'Organisation Scout National — Délégation Jemaat Shaim';
  const subtitle = isAr
    ? `اللائحة الرسمية الترتيبية للمنخرطين • الموسم الكشفي ${seasonYear}`
    : `Liste officielle classée des adhérents • Saison scoute ${seasonYear}`;

  const headers = isAr
    ? [
        'ر.ت',
        'رمز التتبع',
        'الاسم الكامل',
        'تاريخ الازدياد',
        'الفوج الكشفي',
        'المرحلة',
        'الهاتف',
        'المدينة',
        'المستوى الدراسي',
        'ولي الأمر',
        'الحالة',
      ]
    : [
        'N°',
        'Code suivi',
        'Nom complet',
        'Naissance',
        'Groupe',
        'Branche',
        'Téléphone',
        'Ville',
        'Niveau scolaire',
        'Tuteur',
        'Statut',
      ];

  const rowsHtml = records
    .map((r, idx) => {
      const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      return `<tr style="background:${bg};">
        <td style="border:1px solid #94A3B8;padding:6px 7px;text-align:center;font-weight:bold;">${idx + 1}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;direction:ltr;text-align:center;font-family:Consolas,monospace;font-size:10pt;">${escapeHtml(r.trackingCode)}</td>
        <td style="border:1px solid #94A3B8;padding:6px 8px;font-weight:bold;color:#073B70;">${escapeHtml(r.fullName)}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;direction:ltr;text-align:center;">${escapeHtml(r.birthDate)}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;">${escapeHtml(r.troop)}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;">${escapeHtml(stageDisplayName(r.stage, lang))}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;direction:ltr;text-align:center;">${escapeHtml(r.phone)}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;">${escapeHtml(r.city)}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;">${escapeHtml(r.educationLevel)}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;">${escapeHtml(r.guardianName || '—')}</td>
        <td style="border:1px solid #94A3B8;padding:6px 7px;text-align:center;font-weight:bold;">${escapeHtml(statusDisplayName(r.status, lang))}</td>
      </tr>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" dir="${dir}" lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(subtitle)}</title>
<style>
  @page { size: A4 landscape; margin: 1.2cm; }
  body { font-family: Tahoma, Arial, sans-serif; color: #0F172A; direction: ${dir}; }
  table { border-collapse: collapse; width: 100%; font-size: 10pt; }
</style>
</head>
<body>
  <div style="border-bottom:3px solid #F47721;padding-bottom:10px;margin-bottom:14px;">
    <h1 style="margin:0;color:#073B70;font-size:16pt;">${escapeHtml(title)}</h1>
    <p style="margin:4px 0 0 0;color:#475569;font-size:11pt;">${escapeHtml(subtitle)}</p>
    <p style="margin:4px 0 0 0;color:#64748B;font-size:9.5pt;">
      ${isAr ? `تاريخ الإصدار: ${escapeHtml(today)} | العدد الإجمالي: ${records.length}` : `Édité le : ${escapeHtml(today)} | Total : ${records.length}`}
    </p>
  </div>
  <table>
    <thead>
      <tr style="background:#073B70;color:#FFFFFF;">
        ${headers
          .map(
            (h) =>
              `<th style="border:1px solid #073B70;padding:8px 7px;text-align:${align};font-weight:bold;">${escapeHtml(h)}</th>`
          )
          .join('')}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div style="margin-top:22px;display:flex;justify-content:space-between;font-size:10pt;color:#334155;">
    <p>${isAr ? 'توقيع وخاتم قيادة مندوبية جمعة سحيم:' : 'Signature et cachet de la délégation :'}</p>
  </div>
</body>
</html>`;
}

/** Builds a clean Microsoft Excel (.xls) spreadsheet table compatible with Arabic/French Excel. */
export function buildRegistrationsExcelDoc(
  records: RegistrationRecord[],
  lang: Language = 'ar'
): string {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const headers = isAr
    ? [
        'ر.ت',
        'رمز التتبع',
        'الاسم الكامل',
        'تاريخ الازدياد',
        'الفوج الكشفي',
        'المرحلة',
        'رقم الهاتف',
        'رقم الواتساب',
        'البريد الإلكتروني',
        'المدينة',
        'العنوان',
        'المستوى الدراسي',
        'المؤسسة',
        'ولي الأمر',
        'هاتف ولي الأمر',
        'الحالة',
        'ملاحظة الإدارة',
      ]
    : [
        'N°',
        'Code suivi',
        'Nom complet',
        'Naissance',
        'Groupe',
        'Branche',
        'Téléphone',
        'WhatsApp',
        'E-mail',
        'Ville',
        'Adresse',
        'Niveau',
        'Établissement',
        'Tuteur',
        'Tél. Tuteur',
        'Statut',
        'Note admin',
      ];

  const rowsHtml = records
    .map((r, idx) => {
      const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      const textStyle = 'border:1px solid #CBD5E1;padding:6px 8px;mso-number-format:"\\@";';
      return `<tr style="background:${bg};">
        <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;">${idx + 1}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.trackingCode)}</td>
        <td style="${textStyle}font-weight:bold;">${sanitizeSpreadsheetFormulaCell(r.fullName)}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.birthDate)}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.troop)}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(stageDisplayName(r.stage, lang))}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.phone)}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.whatsapp || '')}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.email)}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.city)}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.address || '')}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.educationLevel)}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.schoolName || '')}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.guardianName || '')}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.guardianPhone || '')}</td>
        <td style="${textStyle}font-weight:bold;">${sanitizeSpreadsheetFormulaCell(statusDisplayName(r.status, lang))}</td>
        <td style="${textStyle}">${sanitizeSpreadsheetFormulaCell(r.adminNote || '')}</td>
      </tr>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" dir="${dir}" lang="${lang}">
<head>
<meta charset="utf-8" />
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>OSN_Members</x:Name><x:WorksheetOptions><x:DisplayGridlines/>${isAr ? '<x:DisplayRightToLeft/>' : ''}</x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head>
<body dir="${dir}">
  <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Tahoma,Arial,sans-serif;font-size:11pt;">
    <thead>
      <tr style="background:#073B70;color:#FFFFFF;font-weight:bold;">
        ${headers.map((h) => `<th style="border:1px solid #073B70;padding:8px;">${escapeHtml(h)}</th>`).join('')}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;
}
