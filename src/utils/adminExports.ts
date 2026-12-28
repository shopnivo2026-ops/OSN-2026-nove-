import type { Language, RegistrationRecord } from '../types/scout';
import { escapeHtml, stageDisplayName, statusDisplayName } from './adminAnalytics.ts';

export interface CampActivityItem {
  id: string;
  titleAr: string;
  titleFr: string;
  type: 'camp' | 'trip' | 'activity' | 'training';
  location: string;
  startDate: string;
  endDate: string;
  capacity: number;
  feeMad: number;
  status: 'active' | 'planned' | 'completed';
  description: string;
  participantCodes: string[];
}

export interface FinancialLedgerItem {
  id: string;
  date: string;
  category: string;
  label: string;
  type: 'income' | 'expense';
  amountMad: number;
  reference: string;
}

export interface BoardMemberItem {
  id: string;
  fullName: string;
  roleAr: string;
  roleFr: string;
  phone: string;
  email: string;
  commission: string;
  mandateYear: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'excused';

export interface AttendanceSessionRecord {
  id: string;
  title: string;
  date: string;
  troopFilter: string;
  entries: Record<string, AttendanceStatus>;
  savedAtMs: number;
}

export interface RosterColumnOptions {
  showPhoto: boolean;
  showBirthDate: boolean;
  showPhone: boolean;
  showSchool: boolean;
  showGuardian: boolean;
  showStatus: boolean;
  showSignature: boolean;
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

function sanitizeExcelCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=@\t\r]/.test(raw) ? `'${raw}` : raw;
  return escapeHtml(safe);
}

export function triggerFileDownload(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildCsvDocument(headers: string[], rows: Array<Array<string | number>>): string {
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...rows.map((r) => r.map((c) => sanitizeCsvCell(c)).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildExcelTableDocument(options: {
  lang: Language;
  sheetName: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  footerRow?: Array<string | number>;
}): string {
  const { lang, sheetName, title, subtitle, headers, rows, footerRow } = options;
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const colSpan = Math.max(1, headers.length);
  const safeSheet = sheetName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'OSN';

  const bodyRows = rows
    .map((row, idx) => {
      const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      const cells = row
        .map(
          (cell) =>
            `<td style="border:1px solid #CBD5E1;padding:6px 8px;mso-number-format:'\\@';">${sanitizeExcelCell(cell)}</td>`
        )
        .join('');
      return `<tr style="background:${bg};">${cells}</tr>`;
    })
    .join('\n');

  const footerHtml = footerRow
    ? `<tr style="background:#EEF3F8;font-weight:bold;color:#073B70;">${footerRow
        .map((c) => `<td style="border:1px solid #94A3B8;padding:7px 8px;">${sanitizeExcelCell(c)}</td>`)
        .join('')}</tr>`
    : '';

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" dir="${dir}" lang="${lang}">
<head>
<meta charset="utf-8" />
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(safeSheet)}</x:Name><x:WorksheetOptions><x:DisplayGridlines/>${isAr ? '<x:DisplayRightToLeft/>' : ''}</x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head>
<body dir="${dir}">
  <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Tahoma,Arial,sans-serif;font-size:10.5pt;">
    <tr>
      <th colspan="${colSpan}" style="background:#073B70;color:#FFFFFF;font-size:13pt;padding:10px;text-align:${isAr ? 'right' : 'left'};">${escapeHtml(title)}</th>
    </tr>
    ${
      subtitle
        ? `<tr><td colspan="${colSpan}" style="background:#F1F5F9;color:#334155;font-size:10pt;padding:6px 8px;">${escapeHtml(subtitle)}</td></tr>`
        : ''
    }
    <thead>
      <tr style="background:#0A4B8D;color:#FFFFFF;font-weight:bold;">
        ${headers
          .map((h) => `<th style="border:1px solid #073B70;padding:8px;">${escapeHtml(h)}</th>`)
          .join('')}
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
      ${footerHtml}
    </tbody>
  </table>
</body>
</html>`;
}

export function buildOfficialWordDocument(options: {
  lang: Language;
  landscape?: boolean;
  docTitle: string;
  subtitle: string;
  metaLine: string;
  sectionsHtml: string;
  signatures?: [string, string];
}): string {
  const { lang, landscape = false, docTitle, subtitle, metaLine, sectionsHtml, signatures } = options;
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const align = isAr ? 'right' : 'left';
  const orgTitle = isAr
    ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
    : 'Organisation Scout National — Délégation Jemaat Shaim';
  const sigPair = signatures ?? (
    isAr
      ? ['توقيع الكاتب العام / المسؤول', 'إمضاء وخاتم مندوب جمعة سحيم']
      : ['Signature du Secrétaire', 'Cachet et signature du Délégué']
  );

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" dir="${dir}" lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(docTitle)}</title>
<style>
  @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 1.4cm; }
  body { font-family: Tahoma, Arial, sans-serif; color: #0F172A; direction: ${dir}; text-align: ${align}; line-height: 1.6; }
  h1 { color: #073B70; font-size: 16pt; margin: 0 0 4px 0; }
  h2 { color: #073B70; font-size: 12.5pt; margin: 16px 0 6px 0; border-bottom: 1px solid #CBD5E1; padding-bottom: 4px; }
  p { margin: 4px 0 8px 0; font-size: 10.5pt; }
  table { border-collapse: collapse; width: 100%; font-size: 9.8pt; margin-top: 8px; }
  th { background: #073B70; color: #FFFFFF; border: 1px solid #073B70; padding: 7px; text-align: ${align}; }
  td { border: 1px solid #94A3B8; padding: 6px 7px; vertical-align: top; }
</style>
</head>
<body>
  <div style="border-bottom:3px solid #F47721;padding-bottom:10px;margin-bottom:14px;">
    <div style="color:#C4550B;font-size:10pt;font-weight:bold;">${escapeHtml(orgTitle)}</div>
    <h1>${escapeHtml(docTitle)}</h1>
    <p style="color:#334155;font-weight:bold;">${escapeHtml(subtitle)}</p>
    <p style="color:#64748B;font-size:9pt;">${escapeHtml(metaLine)}</p>
  </div>
  ${sectionsHtml}
  <table style="margin-top:28px;border:none;">
    <tr style="border:none;">
      <td style="border:none;width:50%;text-align:center;font-weight:bold;color:#073B70;padding-top:16px;">
        ${escapeHtml(sigPair[0])}<br /><br /><br />_____________________
      </td>
      <td style="border:none;width:50%;text-align:center;font-weight:bold;color:#073B70;padding-top:16px;">
        ${escapeHtml(sigPair[1])}<br /><br /><br />_____________________
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function activityTypeLabel(type: CampActivityItem['type'], lang: Language): string {
  const isAr = lang === 'ar';
  switch (type) {
    case 'camp':
      return isAr ? 'مخيم صيفي' : 'Camp';
    case 'trip':
      return isAr ? 'رحلة سياحية' : 'Excursion';
    case 'training':
      return isAr ? 'دورة تكوينية' : 'Formation';
    case 'activity':
    default:
      return isAr ? 'نشاط كشفي' : 'Activité';
  }
}

export function activityStatusLabel(status: CampActivityItem['status'], lang: Language): string {
  const isAr = lang === 'ar';
  switch (status) {
    case 'active':
      return isAr ? 'جارٍ الآن' : 'En cours';
    case 'completed':
      return isAr ? 'مُنجز' : 'Terminé';
    case 'planned':
    default:
      return isAr ? 'مُبرمج' : 'Planifié';
  }
}

export function buildCustomRosterWordDoc(
  records: RegistrationRecord[],
  lang: Language,
  seasonYear: string,
  title: string,
  cols: RosterColumnOptions
): string {
  const isAr = lang === 'ar';
  const today = new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR');
  const headers: string[] = [isAr ? 'ر.ت' : 'N°', isAr ? 'رمز التتبع' : 'Code', isAr ? 'الاسم الكامل' : 'Nom complet'];
  if (cols.showBirthDate) headers.push(isAr ? 'تاريخ الازدياد' : 'Naissance');
  headers.push(isAr ? 'الفوج الكشفي' : 'Groupe', isAr ? 'المرحلة' : 'Branche');
  if (cols.showPhone) headers.push(isAr ? 'الهاتف' : 'Téléphone');
  if (cols.showSchool) headers.push(isAr ? 'المستوى / المؤسسة' : 'Niveau / École');
  if (cols.showGuardian) headers.push(isAr ? 'ولي الأمر' : 'Tuteur');
  if (cols.showStatus) headers.push(isAr ? 'الحالة' : 'Statut');
  if (cols.showSignature) headers.push(isAr ? 'التوقيع' : 'Signature');

  const rowsHtml = records
    .map((r, idx) => {
      const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      const cells: string[] = [
        `<td style="text-align:center;font-weight:bold;">${idx + 1}</td>`,
        `<td style="direction:ltr;text-align:center;font-family:Consolas,monospace;font-size:9pt;">${escapeHtml(r.trackingCode)}</td>`,
        `<td style="font-weight:bold;color:#073B70;">${escapeHtml(r.fullName)}</td>`,
      ];
      if (cols.showBirthDate) cells.push(`<td style="direction:ltr;text-align:center;">${escapeHtml(r.birthDate)}</td>`);
      cells.push(`<td>${escapeHtml(r.troop)}</td>`, `<td>${escapeHtml(stageDisplayName(r.stage, lang))}</td>`);
      if (cols.showPhone) cells.push(`<td style="direction:ltr;text-align:center;">${escapeHtml(r.phone)}</td>`);
      if (cols.showSchool) cells.push(`<td>${escapeHtml([r.educationLevel, r.schoolName].filter(Boolean).join(' — '))}</td>`);
      if (cols.showGuardian) cells.push(`<td>${escapeHtml(r.guardianName || '—')}</td>`);
      if (cols.showStatus) cells.push(`<td style="text-align:center;font-weight:bold;">${escapeHtml(statusDisplayName(r.status, lang))}</td>`);
      if (cols.showSignature) cells.push(`<td style="min-width:95px;height:28px;"></td>`);
      return `<tr style="background:${bg};">${cells.join('')}</tr>`;
    })
    .join('\n');

  const sectionsHtml = `<table><thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>`;

  return buildOfficialWordDocument({
    lang,
    landscape: true,
    docTitle: title,
    subtitle: isAr ? `الموسم الكشفي ${seasonYear} — العدد الإجمالي: ${records.length} منخرط` : `Saison ${seasonYear} — Total : ${records.length} adhérent(s)`,
    metaLine: isAr ? `تاريخ الإصدار: ${today}` : `Édité le : ${today}`,
    sectionsHtml,
  });
}

export function buildHtmlTableSection(headers: string[], rows: Array<Array<string | number>>, footerRow?: Array<string | number>): string {
  const head = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const body = rows
    .map((r, i) => `<tr style="background:${i % 2 === 1 ? '#F8FAFC' : '#FFFFFF'};">${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
    .join('');
  const foot = footerRow
    ? `<tr style="background:#EEF3F8;font-weight:bold;color:#073B70;">${footerRow.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`
    : '';
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}${foot}</tbody></table>`;
}

export function buildActivitiesWordDoc(items: CampActivityItem[], lang: Language, seasonYear: string): string {
  const isAr = lang === 'ar';
  const today = new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR');
  const headers = isAr
    ? ['ر.ت', 'عنوان المخيم / النشاط', 'النوع', 'المكان', 'الفترة', 'السعة', 'المشاركون', 'الرسوم (د.م)', 'الحالة']
    : ['N°', 'Titre', 'Type', 'Lieu', 'Période', 'Capacité', 'Inscrits', 'Frais (MAD)', 'Statut'];

  const rows = items.map((c, idx) => [
    idx + 1,
    isAr ? c.titleAr : c.titleFr || c.titleAr,
    activityTypeLabel(c.type, lang),
    c.location,
    `${c.startDate} → ${c.endDate}`,
    c.capacity,
    c.participantCodes.length,
    c.feeMad,
    activityStatusLabel(c.status, lang),
  ]);

  return buildOfficialWordDocument({
    lang,
    landscape: true,
    docTitle: isAr ? 'لائحة المخيمات الصيفية والرحلات والأنشطة الكشفية' : 'Programme des camps, excursions et activités',
    subtitle: isAr ? `الموسم الكشفي ${seasonYear} — عدد البرامج: ${items.length}` : `Saison ${seasonYear} — ${items.length} programme(s)`,
    metaLine: isAr ? `تاريخ الإصدار: ${today}` : `Édité le : ${today}`,
    sectionsHtml: buildHtmlTableSection(headers, rows),
  });
}

export function buildCampParticipantsWordDoc(
  camp: CampActivityItem,
  members: RegistrationRecord[],
  lang: Language
): string {
  const isAr = lang === 'ar';
  const today = new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR');
  const headers = isAr
    ? ['ر.ت', 'رمز التتبع', 'الاسم الكامل', 'الفوج', 'المرحلة', 'الهاتف', 'ولي الأمر', 'هاتف ولي الأمر', 'التوقيع']
    : ['N°', 'Code', 'Nom complet', 'Groupe', 'Branche', 'Téléphone', 'Tuteur', 'Tél. tuteur', 'Signature'];

  const rows = members.map((m, i) => [
    i + 1,
    m.trackingCode,
    m.fullName,
    m.troop,
    stageDisplayName(m.stage, lang),
    m.phone,
    m.guardianName || '—',
    m.guardianPhone || '—',
    '',
  ]);

  const intro = `<p><strong>${isAr ? 'المكان:' : 'Lieu :'}</strong> ${escapeHtml(camp.location)} &nbsp;·&nbsp; <strong>${isAr ? 'الفترة:' : 'Période :'}</strong> ${escapeHtml(camp.startDate)} → ${escapeHtml(camp.endDate)} &nbsp;·&nbsp; <strong>${isAr ? 'الرسوم:' : 'Frais :'}</strong> ${camp.feeMad} ${isAr ? 'د.م' : 'MAD'}</p>`;

  return buildOfficialWordDocument({
    lang,
    landscape: true,
    docTitle: isAr ? `لائحة المشاركين — ${camp.titleAr}` : `Liste des participants — ${camp.titleFr || camp.titleAr}`,
    subtitle: isAr ? `إجمالي المشاركين المسجلين: ${members.length} من أصل ${camp.capacity}` : `Total inscrits : ${members.length} / ${camp.capacity}`,
    metaLine: isAr ? `تاريخ الإصدار: ${today}` : `Édité le : ${today}`,
    sectionsHtml: `${intro}${buildHtmlTableSection(headers, rows)}`,
  });
}

export function buildAttendanceWordDoc(
  session: { title: string; date: string; troopFilter: string },
  members: RegistrationRecord[],
  entries: Record<string, AttendanceStatus>,
  lang: Language
): string {
  const isAr = lang === 'ar';
  const today = new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR');
  const statusLabel = (s: AttendanceStatus) => {
    if (s === 'absent') return isAr ? 'غائب' : 'Absent';
    if (s === 'excused') return isAr ? 'معذور' : 'Excusé';
    return isAr ? 'حاضر' : 'Présent';
  };
  let present = 0;
  let absent = 0;
  let excused = 0;
  const rows = members.map((m, i) => {
    const st = entries[m.trackingCode] ?? 'present';
    if (st === 'present') present++;
    else if (st === 'absent') absent++;
    else excused++;
    return [i + 1, m.trackingCode, m.fullName, m.troop, stageDisplayName(m.stage, lang), m.phone, statusLabel(st), ''];
  });
  const rate = members.length > 0 ? Math.round(((present + excused) / members.length) * 100) : 0;
  const summary = `<p><strong>${isAr ? 'الحاضرون:' : 'Présents :'}</strong> ${present} &nbsp;·&nbsp; <strong>${isAr ? 'الغائبون:' : 'Absents :'}</strong> ${absent} &nbsp;·&nbsp; <strong>${isAr ? 'المعذورون:' : 'Excusés :'}</strong> ${excused} &nbsp;·&nbsp; <strong>${isAr ? 'نسبة المواظبة:' : 'Taux :'}</strong> ${rate}%</p>`;
  const headers = isAr
    ? ['ر.ت', 'رمز التتبع', 'الاسم الكامل', 'الفوج', 'المرحلة', 'الهاتف', 'الحالة', 'ملاحظة']
    : ['N°', 'Code', 'Nom complet', 'Groupe', 'Branche', 'Téléphone', 'Statut', 'Observation'];

  return buildOfficialWordDocument({
    lang,
    landscape: true,
    docTitle: isAr ? `كشف الحضور والغياب — ${session.title}` : `Feuille de présence — ${session.title}`,
    subtitle: isAr ? `تاريخ النشاط: ${session.date} · الفوج: ${session.troopFilter === 'all' ? 'جميع الأفواج' : session.troopFilter}` : `Date : ${session.date}`,
    metaLine: isAr ? `تاريخ الطباعة: ${today}` : `Imprimé le : ${today}`,
    sectionsHtml: `${summary}${buildHtmlTableSection(headers, rows)}`,
  });
}

export function buildBoardWordDoc(members: BoardMemberItem[], lang: Language): string {
  const isAr = lang === 'ar';
  const today = new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR');
  const headers = isAr
    ? ['ر.ت', 'الاسم الكامل', 'المهمة / الصفة', 'اللجنة', 'الهاتف', 'البريد الإلكتروني', 'الولاية']
    : ['N°', 'Nom complet', 'Fonction', 'Commission', 'Téléphone', 'Email', 'Mandat'];
  const rows = members.map((m, i) => [
    i + 1,
    m.fullName,
    isAr ? m.roleAr : m.roleFr || m.roleAr,
    m.commission,
    m.phone,
    m.email,
    m.mandateYear,
  ]);
  return buildOfficialWordDocument({
    lang,
    landscape: true,
    docTitle: isAr ? 'لائحة أعضاء المكتب المسير للمندوبية' : 'Annuaire du Bureau Exécutif',
    subtitle: isAr ? `عدد الأعضاء: ${members.length}` : `Total membres : ${members.length}`,
    metaLine: isAr ? `تاريخ الإصدار: ${today}` : `Édité le : ${today}`,
    sectionsHtml: buildHtmlTableSection(headers, rows),
  });
}
