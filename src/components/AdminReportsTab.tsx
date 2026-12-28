import { useMemo, useState } from 'react';
import { useAdminCollection } from '../hooks/useAdminCollection';
import {
  SCOUT_STAGES,
  type DelegationStats,
  type Language,
  type RegistrationRecord,
} from '../types/scout';
import { escapeHtml } from '../utils/adminAnalytics';
import {
  buildCsvDocument,
  buildExcelTableDocument,
  buildHtmlTableSection,
  buildOfficialWordDocument,
  triggerFileDownload,
  type FinancialLedgerItem,
} from '../utils/adminExports';
import {
  exportOfficialDocumentA4Pdf,
  exportOfficialDocumentImage,
  type OfficialImageDocumentSpec,
} from '../utils/adminImageExport';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { ScoutAlert } from './ScoutAlert';
import {
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  ImageFrameIcon,
  PlusIcon,
  PrinterIcon,
  SpinnerIcon,
  TrashIcon,
} from './ScoutIcons';

interface AdminReportsTabProps {
  lang: Language;
  stats: DelegationStats;
  registrations: RegistrationRecord[];
}

interface LiteraryDraft {
  reportRef: string;
  reportDate: string;
  intro: string;
  highlights: string;
  recommendations: string;
}

const LEGACY_LEDGER_STORAGE_KEY = 'osn_admin_financial_ledger_v1';
const LEGACY_LITERARY_STORAGE_KEY = 'osn_admin_literary_report_v1';
const EMPTY_LEDGER: FinancialLedgerItem[] = [];

export function AdminReportsTab({ lang, stats, registrations }: AdminReportsTabProps) {
  const isAr = lang === 'ar';
  const [reportType, setReportType] = useState<'literary' | 'financial'>('literary');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);

  const emptyLiterary = useMemo<LiteraryDraft>(
    () => ({
      reportRef: `OSN-JS-${stats.seasonYear}-01`,
      reportDate: new Date().toISOString().slice(0, 10),
      intro: '',
      highlights: '',
      recommendations: '',
    }),
    [stats.seasonYear]
  );

  const {
    value: ledger,
    setValue: setLedger,
    loading: loadingLedger,
    error: ledgerError,
    clearError: clearLedgerError,
  } = useAdminCollection<FinancialLedgerItem[]>('financial_ledger', EMPTY_LEDGER, {
    legacyStorageKey: LEGACY_LEDGER_STORAGE_KEY,
  });

  const {
    value: literary,
    setValue: setLiterary,
    loading: loadingLiterary,
    saving: savingLiterary,
    error: literaryError,
    clearError: clearLiteraryError,
  } = useAdminCollection<LiteraryDraft>('literary_report', emptyLiterary, {
    legacyStorageKey: LEGACY_LITERARY_STORAGE_KEY,
    debounceMs: 500,
  });

  const [newEntry, setNewEntry] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'واجبات الانخراط',
    label: '',
    type: 'income' as 'income' | 'expense',
    amountMad: '',
    reference: '',
  });

  const approvedCount = useMemo(
    () => registrations.filter((r) => r.status === 'approved').length,
    [registrations]
  );
  const pendingCount = useMemo(
    () => registrations.filter((r) => r.status === 'pending').length,
    [registrations]
  );
  const rejectedCount = useMemo(
    () => registrations.filter((r) => r.status === 'rejected').length,
    [registrations]
  );

  const stageBreakdown = useMemo(() => {
    return SCOUT_STAGES.map((st) => {
      const count = registrations.filter((r) => r.stage === st.id).length;
      const pct = registrations.length > 0 ? Math.round((count / registrations.length) * 100) : 0;
      return { id: st.id, label: isAr ? st.ar : st.fr, count, pct };
    });
  }, [registrations, isAr]);

  const financialTotals = useMemo(() => {
    const income = ledger
      .filter((i) => i.type === 'income')
      .reduce((sum, i) => sum + (Number(i.amountMad) || 0), 0);
    const expense = ledger
      .filter((i) => i.type === 'expense')
      .reduce((sum, i) => sum + (Number(i.amountMad) || 0), 0);
    return { income, expense, balance: income - expense };
  }, [ledger]);

  const showNotice = (text: string) => {
    setFeedback(text);
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const handleAddLedgerItem = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(newEntry.amountMad);
    if (!newEntry.label.trim() || !Number.isFinite(amount) || amount <= 0) return;
    const item: FinancialLedgerItem = {
      id: `fin-${Date.now()}`,
      date: newEntry.date,
      category: newEntry.category.trim() || (newEntry.type === 'income' ? 'مداخيل' : 'مصاريف'),
      label: newEntry.label.trim(),
      type: newEntry.type,
      amountMad: amount,
      reference: newEntry.reference.trim() || `OSN-${ledger.length + 1}`,
    };
    setLedger((prev) => [item, ...prev]);
    setNewEntry({
      date: new Date().toISOString().slice(0, 10),
      category: newEntry.type === 'income' ? 'واجبات الانخراط' : 'المعدات واللوازم',
      label: '',
      type: newEntry.type,
      amountMad: '',
      reference: '',
    });
    showNotice(isAr ? 'تمت إضافة العملية المالية إلى الجدول.' : 'Opération ajoutée au journal.');
  };

  const handleDeleteLedgerItem = (id: string) => {
    setLedger((prev) => prev.filter((item) => item.id !== id));
  };

  const dateStamp = new Date().toISOString().slice(0, 10);

  const handleDownloadWord = () => {
    if (reportType === 'literary') {
      const stageRows = stageBreakdown.map((s) => [s.label, s.count, `${s.pct}%`]);
      const sectionsHtml = [
        `<h2>${isAr ? '1. مقدمة عامة' : '1. Introduction'}</h2><p>${escapeHtml(literary.intro)}</p>`,
        `<h2>${isAr ? '2. حصيلة الأنشطة والبرامج' : '2. Bilan des activités'}</h2><p>${escapeHtml(literary.highlights)}</p>`,
        `<h2>${isAr ? '3. إحصائيات الانخراط وتوزيع المراحل' : '3. Statistiques des adhésions'}</h2>`,
        `<p>${
          isAr
            ? `إجمالي الطلبات: ${registrations.length} · المقبولون: ${approvedCount} · قيد المراجعة: ${pendingCount} · المرفوضون: ${rejectedCount} · الأفواج المعتمدة: ${stats.troopsCount}`
            : `Total: ${registrations.length} · Approuvés: ${approvedCount} · En attente: ${pendingCount} · Refusés: ${rejectedCount}`
        }</p>`,
        buildHtmlTableSection(
          isAr ? ['المرحلة الكشفية', 'عدد المنخرطين', 'النسبة'] : ['Branche', 'Effectif', 'Part'],
          stageRows
        ),
        `<h2>${isAr ? '4. التوصيات وآفاق العمل' : '4. Recommandations et perspectives'}</h2><p>${escapeHtml(literary.recommendations)}</p>`,
      ].join('\n');

      const doc = buildOfficialWordDocument({
        lang,
        docTitle: isAr ? 'التقرير الأدبي العام للمندوبية' : 'Rapport littéraire général',
        subtitle: isAr ? `الموسم الكشفي ${stats.seasonYear} — مندوبية جمعة سحيم` : `Saison ${stats.seasonYear}`,
        metaLine: isAr
          ? `المرجع: ${literary.reportRef} · تاريخ الإعداد: ${literary.reportDate}`
          : `Réf. : ${literary.reportRef} · Date : ${literary.reportDate}`,
        sectionsHtml,
      });
      triggerFileDownload(`\uFEFF${doc}`, 'application/msword;charset=utf-8;', `osn-literary-report-${dateStamp}.doc`);
    } else {
      const headers = isAr
        ? ['ر.ت', 'التاريخ', 'المرجع', 'البند / الفئة', 'بيان العملية', 'النوع', 'المبلغ (د.م)']
        : ['N°', 'Date', 'Réf.', 'Catégorie', 'Libellé', 'Type', 'Montant (MAD)'];
      const rows = ledger.map((item, idx) => [
        idx + 1,
        item.date,
        item.reference,
        item.category,
        item.label,
        item.type === 'income' ? (isAr ? 'مدخول' : 'Recette') : isAr ? 'مصروف' : 'Dépense',
        item.amountMad,
      ]);
      const sectionsHtml = [
        `<p><strong>${isAr ? 'مجموع المداخيل:' : 'Total recettes :'}</strong> ${financialTotals.income.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'} &nbsp;·&nbsp; <strong>${isAr ? 'مجموع المصاريف:' : 'Total dépenses :'}</strong> ${financialTotals.expense.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'} &nbsp;·&nbsp; <strong>${isAr ? 'الرصيد الصافي:' : 'Solde net :'}</strong> ${financialTotals.balance.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'}</p>`,
        buildHtmlTableSection(headers, rows, [
          '',
          '',
          '',
          '',
          isAr ? 'الرصيد الصافي النهائي' : 'Solde net final',
          '',
          `${financialTotals.balance.toLocaleString('en-US')} MAD`,
        ]),
      ].join('\n');

      const doc = buildOfficialWordDocument({
        lang,
        landscape: true,
        docTitle: isAr ? 'التقرير المالي والموازنة العامة للمندوبية' : 'Rapport financier général',
        subtitle: isAr ? `الموسم الكشفي ${stats.seasonYear} — مندوبية جمعة سحيم` : `Saison ${stats.seasonYear}`,
        metaLine: isAr
          ? `المرجع: ${literary.reportRef} · تاريخ الإعداد: ${literary.reportDate}`
          : `Réf. : ${literary.reportRef} · Date : ${literary.reportDate}`,
        sectionsHtml,
        signatures: isAr
          ? ['توقيع أمين المال', 'إمضاء وخاتم مندوب جمعة سحيم']
          : ['Signature du Trésorier', 'Cachet et signature du Délégué'],
      });
      triggerFileDownload(`\uFEFF${doc}`, 'application/msword;charset=utf-8;', `osn-financial-report-${dateStamp}.doc`);
    }
    showNotice(isAr ? 'تم تحميل ملف Word الرسمي بنجاح.' : 'Rapport Word téléchargé.');
  };

  const handleDownloadExcel = () => {
    if (reportType === 'financial') {
      const headers = isAr
        ? ['ر.ت', 'التاريخ', 'المرجع', 'الفئة', 'بيان العملية', 'النوع', 'المبلغ (د.م)']
        : ['N°', 'Date', 'Réf.', 'Catégorie', 'Libellé', 'Type', 'Montant (MAD)'];
      const rows = ledger.map((item, i) => [
        i + 1,
        item.date,
        item.reference,
        item.category,
        item.label,
        item.type === 'income' ? (isAr ? 'مدخول' : 'Recette') : isAr ? 'مصروف' : 'Dépense',
        item.type === 'income' ? item.amountMad : -item.amountMad,
      ]);
      const xls = buildExcelTableDocument({
        lang,
        sheetName: 'OSN_Finance',
        title: isAr ? `التقرير المالي — منظمة الكشاف الوطني (موسم ${stats.seasonYear})` : 'Rapport financier OSN',
        subtitle: isAr
          ? `مجموع المداخيل: ${financialTotals.income} د.م · المصاريف: ${financialTotals.expense} د.م · الرصيد: ${financialTotals.balance} د.م`
          : `Recettes: ${financialTotals.income} · Dépenses: ${financialTotals.expense} · Solde: ${financialTotals.balance}`,
        headers,
        rows,
        footerRow: ['', '', '', '', isAr ? 'الرصيد الصافي' : 'Solde net', '', financialTotals.balance],
      });
      triggerFileDownload(`\uFEFF${xls}`, 'application/vnd.ms-excel;charset=utf-8;', `osn-financial-report-${dateStamp}.xls`);
    } else {
      const headers = isAr ? ['المرحلة الكشفية', 'عدد المنخرطين', 'النسبة المئوية'] : ['Branche', 'Effectif', 'Pourcentage'];
      const rows = stageBreakdown.map((s) => [s.label, s.count, `${s.pct}%`]);
      const xls = buildExcelTableDocument({
        lang,
        sheetName: 'OSN_Literary',
        title: isAr ? `إحصائيات التقرير الأدبي — موسم ${stats.seasonYear}` : 'Synthèse du rapport littéraire',
        subtitle: isAr
          ? `الطلبات: ${registrations.length} · المقبولون: ${approvedCount} · قيد المراجعة: ${pendingCount}`
          : `Total: ${registrations.length} · Approuvés: ${approvedCount}`,
        headers,
        rows,
        footerRow: [isAr ? 'الإجمالي' : 'Total', registrations.length, '100%'],
      });
      triggerFileDownload(`\uFEFF${xls}`, 'application/vnd.ms-excel;charset=utf-8;', `osn-literary-summary-${dateStamp}.xls`);
    }
    showNotice(isAr ? 'تم تحميل ملف Excel بنجاح.' : 'Fichier Excel téléchargé.');
  };

  const handleDownloadCsv = () => {
    if (reportType === 'financial') {
      const headers = isAr
        ? ['ر.ت', 'التاريخ', 'المرجع', 'الفئة', 'البيان', 'النوع', 'المبلغ (د.م)']
        : ['N°', 'Date', 'Réf.', 'Catégorie', 'Libellé', 'Type', 'Montant (MAD)'];
      const rows = ledger.map((item, i) => [
        i + 1,
        item.date,
        item.reference,
        item.category,
        item.label,
        item.type === 'income' ? (isAr ? 'مدخول' : 'Recette') : isAr ? 'مصروف' : 'Dépense',
        item.amountMad,
      ]);
      triggerFileDownload(buildCsvDocument(headers, rows), 'text/csv;charset=utf-8;', `osn-financial-ledger-${dateStamp}.csv`);
    } else {
      const headers = isAr ? ['المرحلة الكشفية', 'العدد', 'النسبة'] : ['Branche', 'Effectif', 'Part'];
      const rows = stageBreakdown.map((s) => [s.label, s.count, `${s.pct}%`]);
      triggerFileDownload(buildCsvDocument(headers, rows), 'text/csv;charset=utf-8;', `osn-literary-stats-${dateStamp}.csv`);
    }
    showNotice(isAr ? 'تم تحميل ملف CSV بنجاح.' : 'Fichier CSV téléchargé.');
  };

  const buildReportSpec = (): OfficialImageDocumentSpec => {
    if (reportType === 'literary') {
      return {
        lang,
        filename: `osn-literary-report-${dateStamp}`,
        orientation: 'portrait',
        title: isAr ? 'التقرير الأدبي العام للمندوبية' : 'Rapport littéraire général',
        subtitle: isAr
          ? `الموسم الكشفي ${stats.seasonYear} — منظمة الكشاف الوطني`
          : `Saison ${stats.seasonYear} — Organisation Scout National`,
        metaLine: isAr
          ? `المرجع: ${literary.reportRef} · تاريخ الإعداد: ${literary.reportDate}`
          : `Réf. : ${literary.reportRef} · Date : ${literary.reportDate}`,
        metrics: [
          { label: isAr ? 'إجمالي الطلبات' : 'Total', value: registrations.length, tone: 'navy' },
          { label: isAr ? 'المقبولون' : 'Approuvés', value: approvedCount, tone: 'emerald' },
          { label: isAr ? 'قيد المراجعة' : 'En attente', value: pendingCount, tone: 'orange' },
          { label: isAr ? 'الأفواج' : 'Groupes', value: stats.troopsCount, tone: 'navy' },
        ],
        sections: [
          { heading: isAr ? '1. مقدمة عامة' : '1. Introduction', body: literary.intro },
          {
            heading: isAr ? '2. حصيلة الأنشطة والبرامج المنجزة' : '2. Bilan des activités',
            body: literary.highlights,
          },
          {
            heading: isAr ? '3. التوصيات وآفاق الموسم المقبل' : '3. Recommandations',
            body: literary.recommendations,
          },
        ],
        table: {
          headers: isAr ? ['#', 'المرحلة الكشفية', 'عدد المنخرطين', 'النسبة'] : ['#', 'Branche', 'Effectif', 'Part'],
          rows: stageBreakdown.map((s, idx) => [idx + 1, s.label, s.count, `${s.pct}%`]),
          footerRow: ['', isAr ? 'الإجمالي' : 'Total', registrations.length, '100%'],
          colWeights: [0.45, 2.2, 1.0, 0.9],
        },
        signatures: isAr
          ? ['توقيع الكاتب العام', 'إمضاء وخاتم مندوب جمعة سحيم']
          : ['Signature du Secrétaire général', 'Cachet et signature du Délégué'],
      };
    }

    return {
      lang,
      filename: `osn-financial-report-${dateStamp}`,
      orientation: 'landscape',
      title: isAr ? 'التقرير المالي والموازنة العامة للمندوبية' : 'Rapport financier général',
      subtitle: isAr
        ? `الموسم الكشفي ${stats.seasonYear} — مندوبية جمعة سحيم`
        : `Saison ${stats.seasonYear} — Délégation Jemaat Shaim`,
      metaLine: isAr
        ? `المرجع: ${literary.reportRef} · تاريخ الإعداد: ${literary.reportDate}`
        : `Réf. : ${literary.reportRef} · Date : ${literary.reportDate}`,
      metrics: [
        {
          label: isAr ? 'مجموع المداخيل' : 'Total recettes',
          value: `${financialTotals.income.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'}`,
          tone: 'emerald',
        },
        {
          label: isAr ? 'مجموع المصاريف' : 'Total dépenses',
          value: `${financialTotals.expense.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'}`,
          tone: 'red',
        },
        {
          label: isAr ? 'الرصيد الصافي' : 'Solde net',
          value: `${financialTotals.balance.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'}`,
          tone: financialTotals.balance >= 0 ? 'navy' : 'red',
        },
      ],
      table: {
        headers: isAr
          ? ['#', 'التاريخ', 'المرجع', 'الفئة', 'بيان العملية', 'النوع', 'المبلغ (د.م)']
          : ['#', 'Date', 'Réf.', 'Catégorie', 'Libellé', 'Type', 'Montant (MAD)'],
        rows: ledger.map((item, idx) => [
          idx + 1,
          item.date,
          item.reference,
          item.category,
          item.label,
          item.type === 'income' ? (isAr ? 'مدخول' : 'Recette') : isAr ? 'مصروف' : 'Dépense',
          item.amountMad.toLocaleString('en-US'),
        ]),
        footerRow: [
          '',
          '',
          '',
          '',
          isAr ? 'الرصيد الصافي النهائي' : 'Solde net final',
          '',
          `${financialTotals.balance.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'}`,
        ],
        colWeights: [0.45, 1.0, 1.0, 1.25, 2.1, 0.85, 1.1],
      },
      signatures: isAr
        ? ['توقيع أمين المال', 'إمضاء وخاتم مندوب جمعة سحيم']
        : ['Signature du Trésorier', 'Cachet et signature du Délégué'],
    };
  };

  const handleDownloadPdf = async () => {
    if (imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentA4Pdf(buildReportSpec());
      showNotice(isAr ? 'تم تحميل التقرير (PDF) بنجاح.' : 'Rapport PDF téléchargé.');
    } finally {
      setImageBusy(false);
    }
  };

  const handleDownloadImage = async () => {
    if (imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentImage(buildReportSpec());
      showNotice(isAr ? 'تم تحميل التقرير كصورة عالية الدقة.' : 'Rapport image téléchargé.');
    } finally {
      setImageBusy(false);
    }
  };

  const renderOfficialPreviewSheet = () => (
    <div className="space-y-6 text-[13.5px] leading-relaxed">
      <div className="border-b-2 border-[#F47721] pb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png"
            alt="OSN"
            className="w-12 h-12 object-contain shrink-0"
          />
          <div>
            <p className="text-[12px] font-bold text-[#C4550B]">
              {isAr ? 'منظمة الكشاف الوطني — المملكة المغربية' : 'Organisation Scout National — Maroc'}
            </p>
            <h2 className="font-[var(--font-display)] font-extrabold text-[20px] text-[#073B70]">
              {reportType === 'literary'
                ? isAr
                  ? 'التقرير الأدبي العام للمندوبية'
                  : 'Rapport littéraire général'
                : isAr
                ? 'التقرير المالي والموازنة العامة'
                : 'Rapport financier général'}
            </h2>
          </div>
        </div>
        <div className="text-end text-[12px] text-[#52657A] tabular-nums">
          <p className="font-bold text-[#073B70]">{literary.reportRef}</p>
          <p>{literary.reportDate}</p>
          <p>{isAr ? `موسم ${stats.seasonYear}` : `Saison ${stats.seasonYear}`}</p>
        </div>
      </div>

      {reportType === 'literary' ? (
        <div className="space-y-5">
          <div>
            <h3 className="font-[var(--font-display)] font-bold text-[15px] text-[#073B70] mb-1.5">
              {isAr ? '1. مقدمة عامة' : '1. Introduction'}
            </h3>
            <p className="text-[#243B53] whitespace-pre-line">{literary.intro}</p>
          </div>
          <div>
            <h3 className="font-[var(--font-display)] font-bold text-[15px] text-[#073B70] mb-1.5">
              {isAr ? '2. حصيلة الأنشطة والبرامج المنجزة' : '2. Bilan des activités'}
            </h3>
            <p className="text-[#243B53] whitespace-pre-line">{literary.highlights}</p>
          </div>
          <div>
            <h3 className="font-[var(--font-display)] font-bold text-[15px] text-[#073B70] mb-2">
              {isAr ? '3. مؤشرات الانخراط وتوزيع المراحل' : '3. Répartition des adhésions'}
            </h3>
            <p className="text-[12.5px] text-[#52657A] mb-3 tabular-nums">
              {isAr
                ? `إجمالي الطلبات: ${registrations.length} · المقبولون: ${approvedCount} · قيد المراجعة: ${pendingCount} · المرفوضون: ${rejectedCount} · الأفواج: ${stats.troopsCount}`
                : `Total : ${registrations.length} · Approuvés : ${approvedCount} · En attente : ${pendingCount} · Refusés : ${rejectedCount}`}
            </p>
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[#073B70] text-white">
                  <th className="border border-[#073B70] px-3 py-2 text-start">
                    {isAr ? 'المرحلة الكشفية' : 'Branche'}
                  </th>
                  <th className="border border-[#073B70] px-3 py-2 text-center">
                    {isAr ? 'العدد' : 'Effectif'}
                  </th>
                  <th className="border border-[#073B70] px-3 py-2 text-center">
                    {isAr ? 'النسبة' : 'Part'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {stageBreakdown.map((s, idx) => (
                  <tr key={s.id} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                    <td className="border border-slate-300 px-3 py-2 font-bold text-[#073B70]">
                      {s.label}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                      {s.count}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                      {s.pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="font-[var(--font-display)] font-bold text-[15px] text-[#073B70] mb-1.5">
              {isAr ? '4. التوصيات وآفاق الموسم المقبل' : '4. Recommandations'}
            </h3>
            <p className="text-[#243B53] whitespace-pre-line">{literary.recommendations}</p>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-4 border-b border-slate-200 pb-4 text-center tabular-nums">
            <div>
              <p className="text-[12px] text-[#52657A]">{isAr ? 'مجموع المداخيل' : 'Recettes'}</p>
              <p className="font-[var(--font-display)] font-extrabold text-[19px] text-emerald-700">
                {financialTotals.income.toLocaleString('en-US')} {isAr ? 'د.م' : 'MAD'}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[#52657A]">{isAr ? 'مجموع المصاريف' : 'Dépenses'}</p>
              <p className="font-[var(--font-display)] font-extrabold text-[19px] text-red-700">
                {financialTotals.expense.toLocaleString('en-US')} {isAr ? 'د.م' : 'MAD'}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[#52657A]">{isAr ? 'الرصيد الصافي' : 'Solde net'}</p>
              <p className="font-[var(--font-display)] font-extrabold text-[19px] text-[#073B70]">
                {financialTotals.balance.toLocaleString('en-US')} {isAr ? 'د.م' : 'MAD'}
              </p>
            </div>
          </div>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[#073B70] text-white">
                <th className="border border-[#073B70] px-2.5 py-2 text-center">#</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'الفئة' : 'Catégorie'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'البيان' : 'Libellé'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-center">{isAr ? 'النوع' : 'Type'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-end">{isAr ? 'المبلغ (د.م)' : 'MAD'}</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((item, idx) => (
                <tr key={item.id} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                  <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums">{idx + 1}</td>
                  <td className="border border-slate-300 px-2.5 py-2 tabular-nums" dir="ltr">{item.date}</td>
                  <td className="border border-slate-300 px-2.5 py-2">{item.category}</td>
                  <td className="border border-slate-300 px-2.5 py-2 font-semibold text-[#073B70]">{item.label}</td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                    {item.type === 'income' ? (isAr ? 'مدخول' : 'Recette') : isAr ? 'مصروف' : 'Dépense'}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2 text-end font-mono tabular-nums font-bold">
                    {item.amountMad.toLocaleString('en-US')}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#EEF3F8] font-bold text-[#073B70]">
                <td colSpan={5} className="border border-slate-300 px-2.5 py-2 text-end">
                  {isAr ? 'الرصيد الصافي النهائي' : 'Solde net final'}
                </td>
                <td className="border border-slate-300 px-2.5 py-2 text-end font-mono tabular-nums">
                  {financialTotals.balance.toLocaleString('en-US')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="pt-8 border-t border-slate-200 grid grid-cols-2 gap-6 text-center text-[12.5px] font-bold text-[#073B70]">
        <div className="space-y-8">
          <p>{reportType === 'financial' ? (isAr ? 'توقيع أمين المال' : 'Trésorier') : isAr ? 'توقيع الكاتب العام' : 'Secrétaire général'}</p>
          <p className="text-slate-400">_____________________</p>
        </div>
        <div className="space-y-8">
          <p>{isAr ? 'إمضاء وخاتم مندوب جمعة سحيم' : 'Cachet et signature du Délégué'}</p>
          <p className="text-slate-400">_____________________</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg p-1 bg-[#F1F5FA] border border-[var(--scout-border-subtle)] gap-1">
          <button
            type="button"
            onClick={() => setReportType('literary')}
            className={`min-h-[38px] px-4 rounded-md text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
              reportType === 'literary'
                ? 'bg-[#073B70] text-white'
                : 'text-[#52657A] hover:text-[#073B70]'
            }`}
          >
            {isAr ? 'التقرير الأدبي العام' : 'Rapport littéraire'}
          </button>
          <button
            type="button"
            onClick={() => setReportType('financial')}
            className={`min-h-[38px] px-4 rounded-md text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
              reportType === 'financial'
                ? 'bg-[#073B70] text-white'
                : 'text-[#52657A] hover:text-[#073B70]'
            }`}
          >
            {isAr ? 'التقرير المالي والموازنة' : 'Rapport financier'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="scout-btn scout-btn-outline min-h-[40px] px-3.5 text-[12.5px]"
          >
            <EyeIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'معاينة' : 'Aperçu'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="scout-btn scout-btn-outline min-h-[40px] px-3 text-[12.5px]"
          >
            <DownloadIcon className="w-4 h-4 shrink-0" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[40px] px-3.5 text-[12.5px]"
          >
            <DownloadIcon className="w-4 h-4 shrink-0" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            data-testid="export-pdf-report-btn"
            onClick={handleDownloadPdf}
            disabled={imageBusy}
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
            data-testid="export-png-report-btn"
            onClick={handleDownloadImage}
            disabled={imageBusy}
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
            onClick={handleDownloadWord}
            className="scout-btn scout-btn-primary min-h-[40px] px-3.5 text-[12.5px]"
          >
            <FileTextIcon className="w-4 h-4 shrink-0" />
            <span>Word</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="scout-btn scout-btn-navy min-h-[40px] px-3.5 text-[12.5px]"
          >
            <PrinterIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
          </button>
        </div>
      </div>

      {(ledgerError || literaryError) && (
        <ScoutAlert
          variant="error"
          className="no-print"
          onDismiss={() => {
            clearLedgerError();
            clearLiteraryError();
          }}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {isAr
            ? 'تعذر حفظ أو تحميل بيانات التقارير من قاعدة البيانات.'
            : 'Erreur lors de la synchronisation des rapports avec la base de données.'}
        </ScoutAlert>
      )}

      {(loadingLedger || loadingLiterary) && (
        <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] px-4 py-2.5 flex items-center gap-2 text-[12.5px] font-bold text-[#073B70]">
          <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
          <span>{isAr ? 'جاري تحميل بيانات التقارير من قاعدة البيانات...' : 'Chargement...'}</span>
        </div>
      )}

      {savingLiterary && reportType === 'literary' && (
        <p className="no-print text-[12px] font-bold text-[#52657A]">
          {isAr ? 'جاري حفظ المسودة تلقائياً في قاعدة البيانات...' : 'Sauvegarde automatique...'}
        </p>
      )}

      {feedback && (
        <ScoutAlert
          variant="success"
          className="no-print"
          onDismiss={() => setFeedback(null)}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {feedback}
        </ScoutAlert>
      )}

      {reportType === 'literary' ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[var(--scout-border-subtle)]">
            <div>
              <label htmlFor="rep-ref" className="scout-label">
                {isAr ? 'رقم مرجع التقرير' : 'Référence du rapport'}
              </label>
              <input
                id="rep-ref"
                type="text"
                dir="ltr"
                value={literary.reportRef}
                onChange={(e) => setLiterary((s) => ({ ...s, reportRef: e.target.value }))}
                className="scout-input font-mono"
              />
            </div>
            <div>
              <label htmlFor="rep-date" className="scout-label">
                {isAr ? 'تاريخ إعداد التقرير' : 'Date du rapport'}
              </label>
              <input
                id="rep-date"
                type="date"
                value={literary.reportDate}
                onChange={(e) => setLiterary((s) => ({ ...s, reportDate: e.target.value }))}
                className="scout-input tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="rep-intro" className="scout-label">
                {isAr ? 'مقدمة التقرير الأدبي' : 'Introduction'}
              </label>
              <textarea
                id="rep-intro"
                rows={3}
                value={literary.intro}
                onChange={(e) => setLiterary((s) => ({ ...s, intro: e.target.value }))}
                className="scout-input py-2.5 leading-relaxed"
              />
            </div>
            <div>
              <label htmlFor="rep-highlights" className="scout-label">
                {isAr ? 'حصيلة الأنشطة والبرامج المنجزة' : 'Bilan des activités réalisées'}
              </label>
              <textarea
                id="rep-highlights"
                rows={4}
                value={literary.highlights}
                onChange={(e) => setLiterary((s) => ({ ...s, highlights: e.target.value }))}
                className="scout-input py-2.5 leading-relaxed"
              />
            </div>
            <div>
              <label htmlFor="rep-reco" className="scout-label">
                {isAr ? 'التوصيات وآفاق الموسم المقبل' : 'Recommandations'}
              </label>
              <textarea
                id="rep-reco"
                rows={3}
                value={literary.recommendations}
                onChange={(e) => setLiterary((s) => ({ ...s, recommendations: e.target.value }))}
                className="scout-input py-2.5 leading-relaxed"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center gap-6 text-[13px] text-[#52657A] tabular-nums">
            <span>
              {isAr ? 'إجمالي الطلبات:' : 'Total :'} <strong className="text-[#073B70]">{registrations.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr ? 'مقبول:' : 'Approuvés :'} <strong className="text-emerald-700">{approvedCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr ? 'قيد المراجعة:' : 'En attente :'} <strong className="text-[#C4550B]">{pendingCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr ? 'الأفواج:' : 'Groupes :'} <strong className="text-[#073B70]">{stats.troopsCount}</strong>
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Financial Totals Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] px-5 py-4">
              <p className="text-[12px] font-bold text-[#52657A]">{isAr ? 'مجموع المداخيل' : 'Total recettes'}</p>
              <p className="font-[var(--font-display)] font-extrabold text-[22px] text-emerald-700 tabular-nums mt-1">
                {financialTotals.income.toLocaleString('en-US')} <span className="text-[13px] font-bold">{isAr ? 'د.م' : 'MAD'}</span>
              </p>
            </div>
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] px-5 py-4">
              <p className="text-[12px] font-bold text-[#52657A]">{isAr ? 'مجموع المصاريف' : 'Total dépenses'}</p>
              <p className="font-[var(--font-display)] font-extrabold text-[22px] text-red-700 tabular-nums mt-1">
                {financialTotals.expense.toLocaleString('en-US')} <span className="text-[13px] font-bold">{isAr ? 'د.م' : 'MAD'}</span>
              </p>
            </div>
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] px-5 py-4">
              <p className="text-[12px] font-bold text-[#52657A]">{isAr ? 'الرصيد الصافي المتبقي' : 'Solde net'}</p>
              <p
                className={`font-[var(--font-display)] font-extrabold text-[22px] tabular-nums mt-1 ${
                  financialTotals.balance >= 0 ? 'text-[#073B70]' : 'text-red-700'
                }`}
              >
                {financialTotals.balance.toLocaleString('en-US')} <span className="text-[13px] font-bold">{isAr ? 'د.م' : 'MAD'}</span>
              </p>
            </div>
          </div>

          {/* Add Entry Form */}
          <form
            onSubmit={handleAddLedgerItem}
            className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-5 space-y-4"
          >
            <h3 className="font-[var(--font-display)] font-bold text-[15px] text-[#073B70]">
              {isAr ? 'إضافة عملية مالية جديدة (مدخول أو مصروف)' : 'Ajouter une opération financière'}
            </h3>
            <div className="grid grid-cols-6 gap-3">
              <div>
                <label className="scout-label">{isAr ? 'النوع' : 'Type'}</label>
                <select
                  value={newEntry.type}
                  onChange={(e) => setNewEntry((s) => ({ ...s, type: e.target.value as 'income' | 'expense' }))}
                  className="scout-input"
                >
                  <option value="income">{isAr ? 'مدخول' : 'Recette'}</option>
                  <option value="expense">{isAr ? 'مصروف' : 'Dépense'}</option>
                </select>
              </div>
              <div>
                <label className="scout-label">{isAr ? 'التاريخ' : 'Date'}</label>
                <input
                  type="date"
                  required
                  value={newEntry.date}
                  onChange={(e) => setNewEntry((s) => ({ ...s, date: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div>
                <label className="scout-label">{isAr ? 'الفئة' : 'Catégorie'}</label>
                <input
                  type="text"
                  value={newEntry.category}
                  onChange={(e) => setNewEntry((s) => ({ ...s, category: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div className="col-span-2">
                <label className="scout-label">{isAr ? 'بيان العملية' : 'Libellé'}</label>
                <input
                  type="text"
                  required
                  placeholder={isAr ? 'مثال: مصاريف التخييم...' : 'Ex: Frais du camp...'}
                  value={newEntry.label}
                  onChange={(e) => setNewEntry((s) => ({ ...s, label: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div>
                <label className="scout-label">{isAr ? 'المبلغ (د.م)' : 'Montant (MAD)'}</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={newEntry.amountMad}
                  onChange={(e) => setNewEntry((s) => ({ ...s, amountMad: e.target.value }))}
                  className="scout-input tabular-nums"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-56">
                <input
                  type="text"
                  placeholder={isAr ? 'رقم الوصل / المرجع (اختياري)' : 'Référence (optionnel)'}
                  value={newEntry.reference}
                  onChange={(e) => setNewEntry((s) => ({ ...s, reference: e.target.value }))}
                  className="scout-input text-[12.5px]"
                />
              </div>
              <button type="submit" className="scout-btn scout-btn-primary min-h-[40px] px-4 text-[13px]">
                <PlusIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'إضافة للسجل المالي' : 'Ajouter'}</span>
              </button>
            </div>
          </form>

          {/* Financial Ledger Table */}
          <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#EEF3F8] text-[#073B70] border-b border-[var(--scout-border)]">
                    <th className="px-4 py-3 text-start font-bold">{isAr ? 'التاريخ' : 'Date'}</th>
                    <th className="px-4 py-3 text-start font-bold">{isAr ? 'المرجع' : 'Réf.'}</th>
                    <th className="px-4 py-3 text-start font-bold">{isAr ? 'الفئة' : 'Catégorie'}</th>
                    <th className="px-4 py-3 text-start font-bold">{isAr ? 'البيان' : 'Libellé'}</th>
                    <th className="px-4 py-3 text-start font-bold">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="px-4 py-3 text-end font-bold">{isAr ? 'المبلغ (د.م)' : 'Montant (MAD)'}</th>
                    <th className="px-3 py-3 text-center font-bold w-14">{isAr ? 'حذف' : 'Suppr.'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--scout-border-subtle)]">
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#52657A]">
                        {isAr ? 'لا توجد عمليات مالية مسجلة بعد.' : 'Aucune opération financière.'}
                      </td>
                    </tr>
                  ) : (
                    ledger.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F7F9FC] transition-colors">
                        <td className="px-4 py-3 tabular-nums text-[#52657A] whitespace-nowrap" dir="ltr">
                          {item.date}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] text-[#52657A] whitespace-nowrap" dir="ltr">
                          {item.reference}
                        </td>
                        <td className="px-4 py-3 text-[#243B53] whitespace-nowrap">{item.category}</td>
                        <td className="px-4 py-3 font-bold text-[#073B70] min-w-[200px]">{item.label}</td>
                        <td
                          className={`px-4 py-3 font-bold whitespace-nowrap ${
                            item.type === 'income' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {item.type === 'income' ? (isAr ? 'مدخول' : 'Recette') : isAr ? 'مصروف' : 'Dépense'}
                        </td>
                        <td
                          className={`px-4 py-3 text-end font-mono tabular-nums font-bold whitespace-nowrap ${
                            item.type === 'income' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {item.type === 'income' ? '+' : '-'}
                          {item.amountMad.toLocaleString('en-US')}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteLedgerItem(item.id)}
                            aria-label={isAr ? 'حذف العملية' : 'Supprimer'}
                            className="w-8 h-8 rounded-md text-[#52657A] hover:text-red-700 hover:bg-red-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <DocumentPreviewModal
        lang={lang}
        open={previewOpen}
        orientation={reportType === 'literary' ? 'portrait' : 'landscape'}
        title={
          reportType === 'literary'
            ? isAr
              ? 'معاينة التقرير الأدبي الرسمي'
              : 'Aperçu du rapport littéraire'
            : isAr
            ? 'معاينة التقرير المالي الرسمي'
            : 'Aperçu du rapport financier'
        }
        subtitle={`${literary.reportRef} · ${literary.reportDate}`}
        onClose={() => setPreviewOpen(false)}
        onPrint={() => window.print()}
        onDownloadPdf={handleDownloadPdf}
        pdfBusy={imageBusy}
        onDownloadImage={handleDownloadImage}
        imageBusy={imageBusy}
        onDownloadWord={handleDownloadWord}
        onDownloadExcel={handleDownloadExcel}
        onDownloadCsv={handleDownloadCsv}
        maxWidthClass="max-w-4xl"
      >
        {renderOfficialPreviewSheet()}
      </DocumentPreviewModal>
    </div>
  );
}