import { useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  DownloadIcon,
  FileTextIcon,
  PrinterIcon,
  TrashIcon,
  UserIcon,
  WhatsAppIcon,
} from './ScoutIcons';
import {
  SCOUT_STAGES,
  type ApplicationStatus,
  type Language,
  type RegistrationRecord,
} from '../types/scout';
import {
  buildRegistrationsExcelDoc,
  buildRegistrationsWordDoc,
  sortRegistrations,
  stageDisplayName,
  statusDisplayName,
  type RosterSortKey,
} from '../utils/adminAnalytics';
import { buildRegistrationsCsv, buildWhatsAppUrl } from '../utils/portalHelpers';

interface AdminRosterTableProps {
  lang: Language;
  records: RegistrationRecord[];
  seasonYear?: string;
  onPreviewForm: (record: RegistrationRecord) => void;
  onQuickStatus: (record: RegistrationRecord, nextStatus: ApplicationStatus) => void;
  onDeleteMember?: (record: RegistrationRecord) => void;
  selectedCodes?: string[];
  onToggleSelectCode?: (trackingCode: string) => void;
  onToggleSelectAll?: (codes: string[]) => void;
  busy?: boolean;
}

function downloadBlobFile(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AdminRosterTable({
  lang,
  records,
  seasonYear = '2026',
  onPreviewForm,
  onQuickStatus,
  onDeleteMember,
  selectedCodes,
  onToggleSelectCode,
  onToggleSelectAll,
  busy = false,
}: AdminRosterTableProps) {
  const isAr = lang === 'ar';
  const [sortKey, setSortKey] = useState<RosterSortKey>('date_desc');
  const [showCsvPreview, setShowCsvPreview] = useState(false);

  const sortedRecords = useMemo(() => sortRegistrations(records, sortKey), [records, sortKey]);
  const csvText = useMemo(
    () => buildRegistrationsCsv(sortedRecords, lang),
    [sortedRecords, lang]
  );

  const dateStamp = new Date().toISOString().slice(0, 10);

  const handleDownloadCsv = () => {
    downloadBlobFile(
      csvText,
      'text/csv;charset=utf-8;',
      `osn-jemaatshaim-roster-${dateStamp}.csv`
    );
  };

  const handleDownloadExcel = () => {
    const excelDoc = buildRegistrationsExcelDoc(sortedRecords, lang);
    downloadBlobFile(
      `\uFEFF${excelDoc}`,
      'application/vnd.ms-excel;charset=utf-8;',
      `osn-jemaatshaim-roster-${dateStamp}.xls`
    );
  };

  const handleDownloadWord = () => {
    const wordDoc = buildRegistrationsWordDoc(sortedRecords, lang, seasonYear);
    downloadBlobFile(
      `\uFEFF${wordDoc}`,
      'application/msword;charset=utf-8;',
      `osn-jemaatshaim-roster-${dateStamp}.doc`
    );
  };

  const handlePrintRoster = () => {
    window.print();
  };

  const toggleSort = (key: RosterSortKey) => {
    setSortKey(key);
  };

  return (
    <div data-testid="admin-roster-section" className="space-y-4">
      {/* Export & Sorting Control Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <label
            htmlFor="roster-sort-select"
            className="text-[12.5px] font-bold text-[#073B70] whitespace-nowrap"
          >
            {isAr ? 'ترتيب اللائحة:' : 'Trier la liste :'}
          </label>
          <select
            id="roster-sort-select"
            data-testid="roster-sort-select"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as RosterSortKey)}
            className="scout-input w-auto min-w-[190px] min-h-[40px] py-1.5 text-[13px] font-bold"
          >
            <option value="date_desc">{isAr ? 'الأحدث تسجيلاً أولاً' : 'Plus récents d’abord'}</option>
            <option value="date_asc">{isAr ? 'الأقدم تسجيلاً أولاً' : 'Plus anciens d’abord'}</option>
            <option value="name_asc">{isAr ? 'الترتيب الأبجدي (أ - ي)' : 'Ordre alphabétique (A-Z)'}</option>
            <option value="troop_asc">{isAr ? 'ترتيب حسب الفوج الكشفي' : 'Trier par groupe scout'}</option>
            <option value="stage_asc">{isAr ? 'ترتيب حسب المرحلة' : 'Trier par branche'}</option>
            <option value="status_asc">{isAr ? 'ترتيب حسب الحالة (المقبول أولاً)' : 'Trier par statut'}</option>
          </select>

          <button
            type="button"
            data-testid="toggle-csv-preview-btn"
            onClick={() => setShowCsvPreview((prev) => !prev)}
            className={`min-h-[40px] px-3.5 rounded-lg border text-[12.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              showCsvPreview
                ? 'bg-[#073B70] border-[#073B70] text-white'
                : 'bg-[#F7F9FC] border-[var(--scout-border)] text-[#073B70] hover:bg-white'
            }`}
          >
            {showCsvPreview
              ? isAr
                ? 'إخفاء معاينة CSV'
                : 'Masquer l’aperçu CSV'
              : isAr
              ? 'معاينة نص CSV'
              : 'Aperçu CSV'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-csv-roster-btn"
            onClick={handleDownloadCsv}
            disabled={sortedRecords.length === 0}
            className="scout-btn scout-btn-navy min-h-[40px] px-3.5 text-[12.5px]"
          >
            <DownloadIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'تحميل CSV' : 'Télécharger CSV'}</span>
          </button>
          <button
            type="button"
            data-testid="export-excel-roster-btn"
            onClick={handleDownloadExcel}
            disabled={sortedRecords.length === 0}
            className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[40px] px-3.5 text-[12.5px]"
          >
            <DownloadIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'تحميل Excel' : 'Exporter Excel'}</span>
          </button>
          <button
            type="button"
            data-testid="export-word-roster-btn"
            onClick={handleDownloadWord}
            disabled={sortedRecords.length === 0}
            className="scout-btn scout-btn-primary min-h-[40px] px-3.5 text-[12.5px]"
          >
            <FileTextIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'تحميل Word' : 'Exporter Word'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintRoster}
            disabled={sortedRecords.length === 0}
            className="scout-btn scout-btn-outline min-h-[40px] px-3.5 text-[12.5px]"
          >
            <PrinterIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'طباعة اللائحة' : 'Imprimer'}</span>
          </button>
        </div>
      </div>

      {/* Optional Styled CSV Source Preview */}
      {showCsvPreview && (
        <div
          data-testid="csv-preview-box"
          className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden"
        >
          <div className="bg-[#073B70] text-white px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="font-[var(--font-display)] font-bold text-[13px]">
              {isAr
                ? 'معاينة بنية ملف CSV (متوافق مع Excel العربي UTF-8)'
                : 'Aperçu structuré du fichier CSV (UTF-8 Excel)'}
            </span>
            <span className="font-[var(--font-mono)] text-[11.5px] text-amber-200 tabular-nums">
              {sortedRecords.length} {isAr ? 'صف' : 'ligne(s)'}
            </span>
          </div>
          <pre
            dir="ltr"
            className="p-4 text-[11.5px] font-[var(--font-mono)] text-slate-700 bg-[#F8FAFC] whitespace-pre-wrap break-words overflow-y-auto max-h-[240px] leading-relaxed"
          >
            {csvText.replace(/^\uFEFF/, '')}
          </pre>
        </div>
      )}

      {/* Official Word / Excel Style Bordered Roster Sheet */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden shadow-[var(--shadow-sm)]">
        {/* Official Document Sheet Banner */}
        <div className="border-b-2 border-[#F47721] bg-[#073B70] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-amber-200">
              {isAr
                ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
                : 'Organisation Scout National — Délégation Jemaat Shaim'}
            </p>
            <h2 className="font-[var(--font-display)] font-extrabold text-[17.5px] leading-snug mt-0.5">
              {isAr
                ? `لائحة ترتيب المنخرطين الرسمية • الموسم الكشفي ${seasonYear}`
                : `Registre officiel classé des adhérents • Saison ${seasonYear}`}
            </h2>
          </div>
          <div className="text-end text-[12px] text-blue-100 tabular-nums">
            <p className="font-bold text-white">
              {isAr ? `العدد الإجمالي: ${sortedRecords.length} منخرط` : `Effectif total : ${sortedRecords.length}`}
            </p>
            <p className="text-[11px]">
              {new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}
            </p>
          </div>
        </div>

        {sortedRecords.length === 0 ? (
          <div className="py-14 px-6 text-center text-sm text-[var(--scout-text-muted)]">
            {isAr
              ? 'لا توجد بيانات مطابقة لعرضها في لائحة الترتيب.'
              : 'Aucune donnée correspondante à afficher dans le registre.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table
              data-testid="excel-word-roster-table"
              className="w-full border-collapse text-[12.5px] text-start"
            >
              <thead>
                <tr className="bg-[#EEF3F8] text-[#073B70] border-b border-slate-300">
                  {onToggleSelectCode && (
                    <th className="no-print border-e border-slate-300 px-2.5 py-3 text-center w-10">
                      <input
                        type="checkbox"
                        aria-label={isAr ? 'تحديد كل القائمة' : 'Tout sélectionner'}
                        checked={
                          sortedRecords.length > 0 &&
                          sortedRecords.every((r) => selectedCodes?.includes(r.trackingCode))
                        }
                        onChange={() =>
                          onToggleSelectAll?.(sortedRecords.map((r) => r.trackingCode))
                        }
                        className="accent-[#F47721] w-4 h-4 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="border-e border-slate-300 px-3 py-3 text-center font-extrabold w-12 tabular-nums">
                    {isAr ? 'ر.ت' : 'N°'}
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    {isAr ? 'رمز التتبع' : 'Code suivi'}
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('name_asc')}
                      className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                    >
                      {isAr ? 'الاسم الكامل' : 'Nom complet'} ↕
                    </button>
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    {isAr ? 'تاريخ الازدياد' : 'Naissance'}
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('troop_asc')}
                      className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                    >
                      {isAr ? 'الفوج الكشفي' : 'Groupe'} ↕
                    </button>
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('stage_asc')}
                      className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                    >
                      {isAr ? 'المرحلة' : 'Branche'} ↕
                    </button>
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    {isAr ? 'الهاتف والواتساب' : 'Téléphone'}
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    {isAr ? 'المستوى الدراسي' : 'Niveau scolaire'}
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    {isAr ? 'ولي الأمر' : 'Tuteur'}
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-center font-extrabold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('status_asc')}
                      className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                    >
                      {isAr ? 'الحالة' : 'Statut'} ↕
                    </button>
                  </th>
                  <th className="no-print px-3 py-3 text-center font-extrabold whitespace-nowrap">
                    {isAr ? 'إجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedRecords.map((reg, index) => {
                  const statusTone =
                    reg.status === 'approved'
                      ? 'text-emerald-700 bg-emerald-50/70'
                      : reg.status === 'rejected'
                      ? 'text-red-700 bg-red-50/70'
                      : 'text-amber-800 bg-amber-50/70';

                  const waMsg = isAr
                    ? `السلام عليكم ${reg.fullName}، بخصوص طلب انخراطكم (${reg.trackingCode}) بمنظمة الكشاف الوطني — مندوبية جمعة سحيم.`
                    : `Bonjour ${reg.fullName}, concernant votre dossier OSN (${reg.trackingCode}).`;

                  return (
                    <tr
                      key={reg.trackingCode}
                      className={`border-b border-slate-300 transition-colors hover:bg-[#F1F6FC] ${
                        selectedCodes?.includes(reg.trackingCode)
                          ? 'bg-[#FFF7F0]'
                          : index % 2 === 1
                          ? 'bg-[#F8FAFC]'
                          : 'bg-white'
                      }`}
                    >
                      {onToggleSelectCode && (
                        <td className="no-print border-e border-slate-300 px-2.5 py-2.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${isAr ? 'تحديد' : 'Sélectionner'} ${reg.fullName}`}
                            checked={Boolean(selectedCodes?.includes(reg.trackingCode))}
                            onChange={() => onToggleSelectCode(reg.trackingCode)}
                            className="accent-[#F47721] w-4 h-4 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="border-e border-slate-300 px-3 py-2.5 text-center font-[var(--font-mono)] font-bold text-[#073B70] tabular-nums">
                        {index + 1}
                      </td>
                      <td
                        dir="ltr"
                        className="border-e border-slate-300 px-3 py-2.5 font-[var(--font-mono)] font-semibold text-[#073B70] whitespace-nowrap"
                      >
                        {reg.trackingCode}
                      </td>
                      <td className="border-e border-slate-300 px-3 py-2.5 font-bold text-[#073B70]">
                        <div className="flex items-center gap-2 min-w-[155px]">
                          <div className="w-7 h-8 rounded bg-[#EEF3F8] border border-slate-300 overflow-hidden shrink-0 flex items-center justify-center">
                            {reg.photoDataUrl ? (
                              <img
                                src={reg.photoDataUrl}
                                alt={reg.fullName}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </div>
                          <span className="truncate">{reg.fullName}</span>
                        </div>
                      </td>
                      <td
                        dir="ltr"
                        className="border-e border-slate-300 px-3 py-2.5 text-slate-700 whitespace-nowrap tabular-nums"
                      >
                        {reg.birthDate}
                      </td>
                      <td className="border-e border-slate-300 px-3 py-2.5 text-slate-800 min-w-[140px]">
                        {reg.troop}
                      </td>
                      <td className="border-e border-slate-300 px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        {SCOUT_STAGES.find((s) => s.id === reg.stage)
                          ? stageDisplayName(reg.stage, lang)
                          : reg.stage}
                      </td>
                      <td
                        dir="ltr"
                        className="border-e border-slate-300 px-3 py-2.5 font-[var(--font-mono)] text-[12px] text-slate-800 whitespace-nowrap"
                      >
                        {reg.phone}
                      </td>
                      <td className="border-e border-slate-300 px-3 py-2.5 text-slate-700 min-w-[130px]">
                        {reg.educationLevel}
                        {reg.schoolName ? ` — ${reg.schoolName}` : ''}
                      </td>
                      <td className="border-e border-slate-300 px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        {reg.guardianName || '—'}
                      </td>
                      <td
                        className={`border-e border-slate-300 px-3 py-2.5 text-center font-bold whitespace-nowrap ${statusTone}`}
                      >
                        {statusDisplayName(reg.status, lang)}
                      </td>
                      <td className="no-print px-2.5 py-2 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreviewForm(reg)}
                            title={isAr ? 'معاينة الاستمارة' : 'Aperçu formulaire'}
                            aria-label={isAr ? 'معاينة الاستمارة' : 'Aperçu formulaire'}
                            className="w-8 h-8 rounded border border-slate-300 bg-white text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                          >
                            <PrinterIcon className="w-3.5 h-3.5" />
                          </button>
                          {reg.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onQuickStatus(reg, 'approved')}
                              title={isAr ? 'اعتماد القبول' : 'Approuver'}
                              aria-label={isAr ? 'اعتماد القبول' : 'Approuver'}
                              className="w-8 h-8 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center cursor-pointer"
                            >
                              <CheckCircleIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <a
                            href={buildWhatsAppUrl(reg.whatsapp || reg.phone, waMsg)}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            aria-label="WhatsApp"
                            className="w-8 h-8 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                          </a>
                          {onDeleteMember && (
                            <button
                              type="button"
                              disabled={busy}
                              data-testid={`roster-delete-${reg.trackingCode}`}
                              onClick={() => onDeleteMember(reg)}
                              title={isAr ? 'حذف المنخرط' : 'Supprimer l’adhérent'}
                              aria-label={isAr ? 'حذف المنخرط' : 'Supprimer l’adhérent'}
                              className="w-8 h-8 rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
