import { useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  ImageFrameIcon,
  PrinterIcon,
  SpinnerIcon,
  TrashIcon,
  UserIcon,
  WhatsAppIcon,
} from './ScoutIcons';
import { AdminStageBadge } from './AdminStageBadge';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import {
  SCOUT_STAGES,
  type ApplicationStatus,
  type Language,
  type RegistrationRecord,
} from '../types/scout';
import {
  buildRegistrationsExcelDoc,
  sortRegistrations,
  stageDisplayName,
  statusDisplayName,
  type RosterSortKey,
} from '../utils/adminAnalytics';
import {
  buildCustomRosterWordDoc,
  triggerFileDownload,
  type RosterColumnOptions,
} from '../utils/adminExports';
import { buildRegistrationsCsv, buildWhatsAppUrl } from '../utils/portalHelpers';
import {
  exportOfficialDocumentA4Pdf,
  exportOfficialDocumentImage,
  type OfficialImageDocumentSpec,
} from '../utils/adminImageExport';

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
  const [showRosterPreview, setShowRosterPreview] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [rosterTitle, setRosterTitle] = useState(
    isAr
      ? `لائحة ترتيب المنخرطين الرسمية — الموسم الكشفي ${seasonYear}`
      : `Registre officiel des adhérents — Saison ${seasonYear}`
  );
  const [columns, setColumns] = useState<RosterColumnOptions>({
    showPhoto: true,
    showBirthDate: true,
    showPhone: true,
    showSchool: true,
    showGuardian: true,
    showStatus: true,
    showSignature: false,
  });

  const sortedRecords = useMemo(() => sortRegistrations(records, sortKey), [records, sortKey]);
  const csvText = useMemo(
    () => buildRegistrationsCsv(sortedRecords, lang),
    [sortedRecords, lang]
  );

  const dateStamp = new Date().toISOString().slice(0, 10);

  const handleDownloadCsv = () => {
    triggerFileDownload(
      csvText,
      'text/csv;charset=utf-8;',
      `osn-jemaatshaim-roster-${dateStamp}.csv`
    );
  };

  const handleDownloadExcel = () => {
    const excelDoc = buildRegistrationsExcelDoc(sortedRecords, lang);
    triggerFileDownload(
      `\uFEFF${excelDoc}`,
      'application/vnd.ms-excel;charset=utf-8;',
      `osn-jemaatshaim-roster-${dateStamp}.xls`
    );
  };

  const handleDownloadWord = () => {
    const wordDoc = buildCustomRosterWordDoc(sortedRecords, lang, seasonYear, rosterTitle, columns);
    triggerFileDownload(
      `\uFEFF${wordDoc}`,
      'application/msword;charset=utf-8;',
      `osn-jemaatshaim-roster-${dateStamp}.doc`
    );
  };

  const buildRosterSpec = (): OfficialImageDocumentSpec => {
    const headers: string[] = [
      '#',
      isAr ? 'رمز التتبع' : 'Code',
      isAr ? 'الاسم الكامل' : 'Nom complet',
    ];
    const colWeights: number[] = [0.45, 1.35, 1.9];
    if (columns.showBirthDate) {
      headers.push(isAr ? 'تاريخ الازدياد' : 'Naissance');
      colWeights.push(1.0);
    }
    headers.push(isAr ? 'الفوج الكشفي' : 'Groupe', isAr ? 'المرحلة' : 'Branche');
    colWeights.push(1.3, 1.0);
    if (columns.showPhone) {
      headers.push(isAr ? 'الهاتف' : 'Tél.');
      colWeights.push(1.1);
    }
    if (columns.showSchool) {
      headers.push(isAr ? 'المستوى / المؤسسة' : 'École');
      colWeights.push(1.4);
    }
    if (columns.showGuardian) {
      headers.push(isAr ? 'ولي الأمر' : 'Tuteur');
      colWeights.push(1.2);
    }
    if (columns.showStatus) {
      headers.push(isAr ? 'الحالة' : 'Statut');
      colWeights.push(0.95);
    }
    if (columns.showSignature) {
      headers.push(isAr ? 'التوقيع' : 'Signature');
      colWeights.push(1.1);
    }

    const rows = sortedRecords.map((reg, idx) => {
      const row: Array<string | number> = [idx + 1, reg.trackingCode, reg.fullName];
      if (columns.showBirthDate) row.push(reg.birthDate || '—');
      row.push(reg.troop, stageDisplayName(reg.stage, lang));
      if (columns.showPhone) row.push(reg.phone || '—');
      if (columns.showSchool)
        row.push([reg.educationLevel, reg.schoolName].filter(Boolean).join(' — ') || '—');
      if (columns.showGuardian) row.push(reg.guardianName || '—');
      if (columns.showStatus) row.push(statusDisplayName(reg.status, lang));
      if (columns.showSignature) row.push('');
      return row;
    });

    const approvedCount = sortedRecords.filter((r) => r.status === 'approved').length;
    const pendingCount = sortedRecords.filter((r) => r.status === 'pending').length;

    return {
      lang,
      filename: `osn-jemaatshaim-roster-${dateStamp}`,
      orientation: 'landscape',
      title: rosterTitle,
      subtitle: isAr
        ? `الموسم الكشفي ${seasonYear} — لائحة رسمية للمنخرطين`
        : `Saison ${seasonYear} — Registre officiel des adhérents`,
      metaLine: isAr
        ? `العدد الإجمالي: ${sortedRecords.length} · المقبولون: ${approvedCount} · قيد المراجعة: ${pendingCount}`
        : `Total : ${sortedRecords.length} · Approuvés : ${approvedCount} · En attente : ${pendingCount}`,
      metrics: [
        { label: isAr ? 'الإجمالي' : 'Total', value: sortedRecords.length, tone: 'navy' },
        { label: isAr ? 'المقبولون' : 'Approuvés', value: approvedCount, tone: 'emerald' },
        { label: isAr ? 'قيد المراجعة' : 'En attente', value: pendingCount, tone: 'orange' },
      ],
      table: { headers, rows, colWeights },
      signatures: isAr
        ? ['توقيع الكاتب العام / المسؤول الإداري', 'إمضاء وخاتم مندوب جمعة سحيم']
        : ['Signature du Secrétaire général', 'Cachet et signature du Délégué'],
    };
  };

  const handleDownloadPdf = async () => {
    if (sortedRecords.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentA4Pdf(buildRosterSpec());
    } finally {
      setImageBusy(false);
    }
  };

  const handleDownloadImage = async () => {
    if (sortedRecords.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentImage(buildRosterSpec());
    } finally {
      setImageBusy(false);
    }
  };

  const applyPreset = (preset: 'minimal' | 'full' | 'signin') => {
    if (preset === 'minimal') {
      setColumns({
        showPhoto: false,
        showBirthDate: false,
        showPhone: true,
        showSchool: false,
        showGuardian: false,
        showStatus: true,
        showSignature: false,
      });
    } else if (preset === 'signin') {
      setColumns({
        showPhoto: false,
        showBirthDate: false,
        showPhone: true,
        showSchool: false,
        showGuardian: false,
        showStatus: false,
        showSignature: true,
      });
    } else {
      setColumns({
        showPhoto: true,
        showBirthDate: true,
        showPhone: true,
        showSchool: true,
        showGuardian: true,
        showStatus: true,
        showSignature: false,
      });
    }
  };

  const toggleCol = (key: keyof RosterColumnOptions) => {
    setColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div data-testid="admin-roster-section" className="space-y-4">
      {/* Export & Sorting Control Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
              className={`min-h-[40px] px-3 rounded-lg border text-[12.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                showCsvPreview
                  ? 'bg-[#073B70] border-[#073B70] text-white'
                  : 'bg-[#F7F9FC] border-[var(--scout-border)] text-[#073B70] hover:bg-white'
              }`}
            >
              {showCsvPreview
                ? isAr
                  ? 'إخفاء CSV'
                  : 'Masquer CSV'
                : isAr
                ? 'نص CSV'
                : 'Texte CSV'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRosterPreview(true)}
              disabled={sortedRecords.length === 0}
              className="scout-btn scout-btn-outline min-h-[40px] px-3.5 text-[12.5px]"
            >
              <EyeIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'معاينة اللائحة الرسمية' : 'Aperçu officiel'}</span>
            </button>
            <button
              type="button"
              data-testid="export-csv-roster-btn"
              onClick={handleDownloadCsv}
              disabled={sortedRecords.length === 0}
              className="scout-btn scout-btn-navy min-h-[40px] px-3 text-[12.5px]"
            >
              <DownloadIcon className="w-4 h-4 shrink-0" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              data-testid="export-excel-roster-btn"
              onClick={handleDownloadExcel}
              disabled={sortedRecords.length === 0}
              className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[40px] px-3.5 text-[12.5px]"
            >
              <DownloadIcon className="w-4 h-4 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              data-testid="export-word-roster-btn"
              onClick={handleDownloadWord}
              disabled={sortedRecords.length === 0}
              className="scout-btn scout-btn-primary min-h-[40px] px-3.5 text-[12.5px]"
            >
              <FileTextIcon className="w-4 h-4 shrink-0" />
              <span>Word</span>
            </button>
            <button
              type="button"
              data-testid="export-pdf-roster-btn"
              onClick={handleDownloadPdf}
              disabled={sortedRecords.length === 0 || imageBusy}
              className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[40px] px-3.5 text-[12.5px]"
            >
              {imageBusy ? (
                <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <DownloadIcon className="w-4 h-4 shrink-0" />
              )}
              <span>PDF</span>
            </button>
            <button
              type="button"
              data-testid="export-png-roster-btn"
              onClick={handleDownloadImage}
              disabled={sortedRecords.length === 0 || imageBusy}
              className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[40px] px-3.5 text-[12.5px]"
            >
              {imageBusy ? (
                <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <ImageFrameIcon className="w-4 h-4 shrink-0" />
              )}
              <span>{isAr ? 'صورة' : 'Image'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRosterPreview(true)}
              disabled={sortedRecords.length === 0}
              className="scout-btn scout-btn-outline min-h-[40px] px-3 text-[12.5px]"
            >
              <PrinterIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
            </button>
          </div>
        </div>

        {/* Column customization toggles & quick presets */}
        <div className="pt-3 border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[12px] font-bold text-[#243B53]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-[#52657A]">{isAr ? 'أعمدة اللائحة:' : 'Colonnes :'}</span>
            {(
              [
                ['showBirthDate', isAr ? 'الازدياد' : 'Naissance'],
                ['showPhone', isAr ? 'الهاتف' : 'Tél.'],
                ['showSchool', isAr ? 'المؤسسة' : 'École'],
                ['showGuardian', isAr ? 'ولي الأمر' : 'Tuteur'],
                ['showStatus', isAr ? 'الحالة' : 'Statut'],
                ['showSignature', isAr ? 'خانة التوقيع' : 'Colonne signature'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={columns[key]}
                  onChange={() => toggleCol(key)}
                  className="accent-[#F47721] w-3.5 h-3.5 cursor-pointer"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[#64748B] font-semibold me-1">
              {isAr ? 'نماذج سريعة:' : 'Modèles :'}
            </span>
            <button
              type="button"
              onClick={() => applyPreset('minimal')}
              className="px-2.5 py-1 rounded-md border border-[var(--scout-border)] bg-[#F7F9FC] hover:bg-[#EAF2FA] text-[#073B70] text-[11.5px] font-bold cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'مختصرة' : 'Compacte'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('full')}
              className="px-2.5 py-1 rounded-md border border-[var(--scout-border)] bg-[#F7F9FC] hover:bg-[#EAF2FA] text-[#073B70] text-[11.5px] font-bold cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'كاملة' : 'Complète'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('signin')}
              className="px-2.5 py-1 rounded-md border border-[var(--scout-border)] bg-[#FFF5ED] hover:bg-[#FDEBD9] text-[#C4550B] text-[11.5px] font-bold cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'كشف التوقيع' : 'Émargement'}
            </button>
          </div>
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

      {/* Official Bordered Roster Sheet */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
        <div className="border-b-2 border-[#F47721] bg-[#073B70] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11.5px] font-bold text-amber-200">
              {isAr
                ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
                : 'Organisation Scout National — Délégation Jemaat Shaim'}
            </p>
            <h2 className="font-[var(--font-display)] font-extrabold text-[17px] leading-snug mt-0.5">
              {rosterTitle}
            </h2>
          </div>
          <div className="text-end text-[12px] text-blue-100 tabular-nums">
            <p className="font-bold text-white">
              {isAr ? `العدد الإجمالي: ${sortedRecords.length} منخرط` : `Effectif total : ${sortedRecords.length}`}
            </p>
            <p className="text-[11.5px]">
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
                      onClick={() => setSortKey('name_asc')}
                      className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                    >
                      {isAr ? 'الاسم الكامل' : 'Nom complet'} ↕
                    </button>
                  </th>
                  {columns.showBirthDate && (
                    <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                      {isAr ? 'تاريخ الازدياد' : 'Naissance'}
                    </th>
                  )}
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSortKey('troop_asc')}
                      className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                    >
                      {isAr ? 'الفوج الكشفي' : 'Groupe'} ↕
                    </button>
                  </th>
                  <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSortKey('stage_asc')}
                      className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                    >
                      {isAr ? 'المرحلة' : 'Branche'} ↕
                    </button>
                  </th>
                  {columns.showPhone && (
                    <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                      {isAr ? 'الهاتف' : 'Téléphone'}
                    </th>
                  )}
                  {columns.showSchool && (
                    <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                      {isAr ? 'المستوى الدراسي' : 'Niveau scolaire'}
                    </th>
                  )}
                  {columns.showGuardian && (
                    <th className="border-e border-slate-300 px-3 py-3 text-start font-extrabold whitespace-nowrap">
                      {isAr ? 'ولي الأمر' : 'Tuteur'}
                    </th>
                  )}
                  {columns.showStatus && (
                    <th className="border-e border-slate-300 px-3 py-3 text-center font-extrabold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortKey('status_asc')}
                        className="font-extrabold hover:text-[#F47721] transition-colors cursor-pointer"
                      >
                        {isAr ? 'الحالة' : 'Statut'} ↕
                      </button>
                    </th>
                  )}
                  {columns.showSignature && (
                    <th className="border-e border-slate-300 px-3 py-3 text-center font-extrabold whitespace-nowrap min-w-[100px]">
                      {isAr ? 'التوقيع' : 'Signature'}
                    </th>
                  )}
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
                      {columns.showBirthDate && (
                        <td
                          dir="ltr"
                          className="border-e border-slate-300 px-3 py-2.5 text-slate-700 whitespace-nowrap tabular-nums"
                        >
                          {reg.birthDate}
                        </td>
                      )}
                      <td className="border-e border-slate-300 px-3 py-2.5 text-slate-800 min-w-[130px]">
                        {reg.troop}
                      </td>
                      <td className="border-e border-slate-300 px-3 py-2.5 whitespace-nowrap">
                        <AdminStageBadge stage={reg.stage} lang={lang} />
                      </td>
                      {columns.showPhone && (
                        <td
                          dir="ltr"
                          className="border-e border-slate-300 px-3 py-2.5 font-[var(--font-mono)] text-[12px] text-slate-800 whitespace-nowrap"
                        >
                          {reg.phone}
                        </td>
                      )}
                      {columns.showSchool && (
                        <td className="border-e border-slate-300 px-3 py-2.5 text-slate-700 min-w-[130px]">
                          {reg.educationLevel}
                          {reg.schoolName ? ` — ${reg.schoolName}` : ''}
                        </td>
                      )}
                      {columns.showGuardian && (
                        <td className="border-e border-slate-300 px-3 py-2.5 text-slate-700 whitespace-nowrap">
                          {reg.guardianName || '—'}
                        </td>
                      )}
                      {columns.showStatus && (
                        <td
                          className={`border-e border-slate-300 px-3 py-2.5 text-center font-bold whitespace-nowrap ${statusTone}`}
                        >
                          {statusDisplayName(reg.status, lang)}
                        </td>
                      )}
                      {columns.showSignature && (
                        <td className="border-e border-slate-300 px-3 py-2.5 min-w-[100px]" />
                      )}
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

      {/* Official Roster A4 Preview Modal */}
      <DocumentPreviewModal
        lang={lang}
        open={showRosterPreview}
        orientation="landscape"
        title={isAr ? 'معاينة لائحة المنخرطين الرسمية' : 'Aperçu officiel de la liste des adhérents'}
        subtitle={`${sortedRecords.length} ${isAr ? 'منخرط' : 'adhérent(s)'} · ${new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}`}
        onClose={() => setShowRosterPreview(false)}
        onPrint={() => window.print()}
        onDownloadPdf={handleDownloadPdf}
        pdfBusy={imageBusy}
        onDownloadImage={handleDownloadImage}
        imageBusy={imageBusy}
        onDownloadWord={handleDownloadWord}
        onDownloadExcel={handleDownloadExcel}
        onDownloadCsv={handleDownloadCsv}
        maxWidthClass="max-w-6xl"
      >
        <div className="space-y-5">
          <div className="no-print">
            <label htmlFor="custom-roster-title" className="scout-label">
              {isAr ? 'عنوان اللائحة (قابل للتعديل قبل الطباعة أو التحميل)' : 'Titre de la liste (modifiable)'}
            </label>
            <input
              id="custom-roster-title"
              type="text"
              value={rosterTitle}
              onChange={(e) => setRosterTitle(e.target.value)}
              className="scout-input font-bold"
            />
          </div>

          <div className="border-b-2 border-[#F47721] pb-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png"
                alt="OSN"
                className="w-12 h-12 object-contain shrink-0"
              />
              <div>
                <p className="text-[12px] font-bold text-[#C4550B]">
                  {isAr ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم' : 'Organisation Scout National — Délégation Jemaat Shaim'}
                </p>
                <h2 className="font-[var(--font-display)] font-extrabold text-[19px] text-[#073B70]">
                  {rosterTitle}
                </h2>
              </div>
            </div>
            <div className="text-end text-[12px] text-[#52657A] tabular-nums">
              <p className="font-bold text-[#073B70]">
                {isAr ? `العدد الإجمالي: ${sortedRecords.length}` : `Effectif : ${sortedRecords.length}`}
              </p>
              <p>{new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}</p>
            </div>
          </div>

          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-[#073B70] text-white">
                <th className="border border-[#073B70] px-2 py-2 text-center">#</th>
                <th className="border border-[#073B70] px-2 py-2 text-start">{isAr ? 'الرمز' : 'Code'}</th>
                <th className="border border-[#073B70] px-2 py-2 text-start">{isAr ? 'الاسم الكامل' : 'Nom complet'}</th>
                {columns.showBirthDate && <th className="border border-[#073B70] px-2 py-2 text-center">{isAr ? 'الازدياد' : 'Naissance'}</th>}
                <th className="border border-[#073B70] px-2 py-2 text-start">{isAr ? 'الفوج' : 'Groupe'}</th>
                <th className="border border-[#073B70] px-2 py-2 text-start">{isAr ? 'المرحلة' : 'Branche'}</th>
                {columns.showPhone && <th className="border border-[#073B70] px-2 py-2 text-center">{isAr ? 'الهاتف' : 'Tél.'}</th>}
                {columns.showSchool && <th className="border border-[#073B70] px-2 py-2 text-start">{isAr ? 'المستوى / المؤسسة' : 'École'}</th>}
                {columns.showGuardian && <th className="border border-[#073B70] px-2 py-2 text-start">{isAr ? 'ولي الأمر' : 'Tuteur'}</th>}
                {columns.showStatus && <th className="border border-[#073B70] px-2 py-2 text-center">{isAr ? 'الحالة' : 'Statut'}</th>}
                {columns.showSignature && <th className="border border-[#073B70] px-2 py-2 text-center min-w-[100px]">{isAr ? 'التوقيع' : 'Signature'}</th>}
              </tr>
            </thead>
            <tbody>
              {sortedRecords.map((reg, idx) => (
                <tr key={reg.trackingCode} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums font-bold">{idx + 1}</td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono text-[10.5px]" dir="ltr">{reg.trackingCode}</td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#073B70]">{reg.fullName}</td>
                  {columns.showBirthDate && <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums" dir="ltr">{reg.birthDate}</td>}
                  <td className="border border-slate-300 px-2 py-1.5">{reg.troop}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{stageDisplayName(reg.stage, lang)}</td>
                  {columns.showPhone && <td className="border border-slate-300 px-2 py-1.5 text-center font-mono text-[10.5px]" dir="ltr">{reg.phone}</td>}
                  {columns.showSchool && <td className="border border-slate-300 px-2 py-1.5">{[reg.educationLevel, reg.schoolName].filter(Boolean).join(' — ')}</td>}
                  {columns.showGuardian && <td className="border border-slate-300 px-2 py-1.5">{reg.guardianName || '—'}</td>}
                  {columns.showStatus && <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{statusDisplayName(reg.status, lang)}</td>}
                  {columns.showSignature && <td className="border border-slate-300 px-2 py-4 min-w-[100px]" />}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pt-6 border-t border-slate-200 flex items-center justify-between text-[12px] font-bold text-[#073B70]">
            <p>{isAr ? 'توقيع المسؤول الإداري' : 'Responsable administratif'}</p>
            <p>{isAr ? 'إمضاء وخاتم مندوب جمعة سحيم' : 'Cachet et signature du Délégué'}</p>
          </div>
        </div>
      </DocumentPreviewModal>
    </div>
  );
}
