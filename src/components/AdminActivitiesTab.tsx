import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAdminCollection } from '../hooks/useAdminCollection';
import { SCOUT_STAGES, SCOUT_TROOPS, type Language, type ScoutStage } from '../types/scout';
import {
  AUTHORITY_PRESETS,
  buildAuthorityNoticeImageSpec,
  buildAuthorityNoticeLetterBody,
  buildAuthorityNoticeWordDoc,
  buildPlannedActivitiesImageSpec,
  buildPlannedActivitiesWordDoc,
  buildTechSheetImageSpec,
  buildTechSheetWordDoc,
  generateActivityRefCode,
  plannedCategoryLabel,
  plannedStageLabel,
  plannedStatusLabel,
  type ActivityTechSheetRecord,
  type AuthorityNoticeRecord,
  type AuthorityRecipientPresetId,
  type PlannedActivityCategory,
  type PlannedActivityRecord,
  type PlannedActivityStatus,
  type TechSheetScheduleRow,
} from '../utils/adminActivities';
import {
  buildCsvDocument,
  buildExcelTableDocument,
  triggerFileDownload,
} from '../utils/adminExports';
import {
  exportOfficialDocumentA4Pdf,
  exportOfficialDocumentImage,
} from '../utils/adminImageExport';
import { AdminStageBadge } from './AdminStageBadge';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { ScoutAlert } from './ScoutAlert';
import {
  BookOpenIcon,
  CalendarCheckIcon,
  ClipboardListIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  ImageFrameIcon,
  LandmarkIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
} from './ScoutIcons';

interface AdminActivitiesTabProps {
  lang: Language;
  seasonYear?: string;
}

type ActivitiesSubTab = 'planned' | 'techSheets' | 'notices';

const LEGACY_PLANNED_KEY = 'osn_admin_planned_activities_v1';
const LEGACY_TECH_SHEETS_KEY = 'osn_admin_tech_sheets_v1';
const LEGACY_NOTICES_KEY = 'osn_admin_authority_notices_v1';

const EMPTY_PLANNED: PlannedActivityRecord[] = [];
const EMPTY_TECH_SHEETS: ActivityTechSheetRecord[] = [];
const EMPTY_NOTICES: AuthorityNoticeRecord[] = [];

function statusBadgeClasses(status: PlannedActivityStatus): string {
  switch (status) {
    case 'ongoing':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'preparing':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'completed':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    case 'scheduled':
    default:
      return 'bg-[#EBF2FA] text-[#073B70] border-[#C5D9EE]';
  }
}

function categoryBadgeClasses(cat: PlannedActivityCategory): string {
  switch (cat) {
    case 'training':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'community':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'cultural':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'outing':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'activity':
    default:
      return 'bg-[#F0F6FC] text-[#073B70] border-[#C5D9EE]';
  }
}

export function AdminActivitiesTab({ lang, seasonYear = '2026' }: AdminActivitiesTabProps) {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<ActivitiesSubTab>('planned');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);

  const {
    value: activities,
    setValue: setActivities,
    loading: loadingActivities,
    error: activitiesError,
    clearError: clearActivitiesError,
  } = useAdminCollection<PlannedActivityRecord[]>('planned_activities', EMPTY_PLANNED, {
    legacyStorageKey: LEGACY_PLANNED_KEY,
  });
  const {
    value: techSheets,
    setValue: setTechSheets,
    loading: loadingSheets,
    error: sheetsError,
    clearError: clearSheetsError,
  } = useAdminCollection<ActivityTechSheetRecord[]>('tech_sheets', EMPTY_TECH_SHEETS, {
    legacyStorageKey: LEGACY_TECH_SHEETS_KEY,
  });
  const {
    value: notices,
    setValue: setNotices,
    loading: loadingNotices,
    error: noticesError,
    clearError: clearNoticesError,
  } = useAdminCollection<AuthorityNoticeRecord[]>('authority_notices', EMPTY_NOTICES, {
    legacyStorageKey: LEGACY_NOTICES_KEY,
  });

  // Filters for planned activities
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | PlannedActivityCategory>('all');
  const [stageFilter, setStageFilter] = useState<'all' | ScoutStage>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PlannedActivityStatus>('all');

  // Preview modals
  const [schedulePreviewOpen, setSchedulePreviewOpen] = useState(false);
  const [previewSheet, setPreviewSheet] = useState<ActivityTechSheetRecord | null>(null);
  const [previewNotice, setPreviewNotice] = useState<AuthorityNoticeRecord | null>(null);

  // Edit modals
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<PlannedActivityRecord | null>(null);
  const [activityForm, setActivityForm] = useState<Omit<PlannedActivityRecord, 'id' | 'refCode'>>({
    titleAr: '',
    category: 'activity',
    stage: 'kashaf',
    troop: SCOUT_TROOPS[0].ar,
    date: new Date().toISOString().slice(0, 10),
    startTime: '09:00',
    endTime: '13:00',
    location: 'دار الشباب جمعة سحيم',
    expectedCount: 40,
    supervisorName: '',
    supervisorPhone: '',
    budgetMad: 0,
    status: 'scheduled',
    summary: '',
  });

  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [editingSheet, setEditingSheet] = useState<ActivityTechSheetRecord | null>(null);
  const [sheetForm, setSheetForm] = useState<Omit<ActivityTechSheetRecord, 'id' | 'createdAt'>>({
    refCode: '',
    activityTitle: '',
    category: 'activity',
    stage: 'kashaf',
    date: new Date().toISOString().slice(0, 10),
    duration: '4 ساعات',
    location: 'دار الشباب جمعة سحيم',
    troop: SCOUT_TROOPS[0].ar,
    expectedCount: 40,
    supervisors: '',
    objectives: '',
    equipment: '',
    scheduleRows: [
      { time: '09:00 – 09:30', segment: 'الاستقبال وتحية العلم', lead: '' },
      { time: '09:30 – 11:30', segment: 'النشاط / الورشة الرئيسية', lead: '' },
    ],
    budgetSummary: '',
    safetyPlan: 'توفير حقيبة إسعافات أولية وتعيين مسؤول عن السلامة وإخبار السلطة المحلية.',
  });

  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<AuthorityNoticeRecord | null>(null);
  const [noticeForm, setNoticeForm] = useState<Omit<AuthorityNoticeRecord, 'id'>>({
    refNumber: `إخ/${seasonYear}/001`,
    city: 'جمعة سحيم',
    issueDate: new Date().toISOString().slice(0, 10),
    recipientPreset: 'caid',
    recipientTitle: AUTHORITY_PRESETS[0].titleAr,
    recipientAddress: AUTHORITY_PRESETS[0].addressAr,
    subject: 'إخبار بتنظيم نشاط كشفي تربوي',
    activityTitle: '',
    activityDate: new Date().toISOString().slice(0, 10),
    activityTime: '09:00 – 16:00',
    activityLocation: 'دار الشباب جمعة سحيم',
    targetStage: 'all',
    expectedCount: 50,
    supervisorName: '',
    supervisorPhone: '',
    customBody: '',
    delegateName: 'مندوب جمعة سحيم',
  });

  const isAnyLoading = loadingActivities || loadingSheets || loadingNotices;
  const anySyncError = activitiesError || sheetsError || noticesError;

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      if (stageFilter !== 'all' && a.stage !== stageFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.titleAr.toLowerCase().includes(q) ||
        a.refCode.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.troop.toLowerCase().includes(q) ||
        a.supervisorName.toLowerCase().includes(q)
      );
    });
  }, [activities, search, catFilter, stageFilter, statusFilter]);

  const statsSummary = useMemo(() => {
    const trainings = activities.filter((a) => a.category === 'training').length;
    const totalExpected = activities.reduce((s, a) => s + (Number(a.expectedCount) || 0), 0);
    return { total: activities.length, trainings, totalExpected };
  }, [activities]);

  // ===== Planned Activity CRUD =====
  const openCreateActivity = () => {
    setEditingActivity(null);
    setActivityForm({
      titleAr: '',
      category: 'activity',
      stage: 'kashaf',
      troop: SCOUT_TROOPS[0].ar,
      date: new Date().toISOString().slice(0, 10),
      startTime: '09:00',
      endTime: '13:00',
      location: 'دار الشباب جمعة سحيم',
      expectedCount: 40,
      supervisorName: '',
      supervisorPhone: '',
      budgetMad: 0,
      status: 'scheduled',
      summary: '',
    });
    setActivityModalOpen(true);
  };

  const openEditActivity = (item: PlannedActivityRecord) => {
    setEditingActivity(item);
    setActivityForm({
      titleAr: item.titleAr,
      category: item.category,
      stage: item.stage,
      troop: item.troop,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      location: item.location,
      expectedCount: item.expectedCount,
      supervisorName: item.supervisorName,
      supervisorPhone: item.supervisorPhone,
      budgetMad: item.budgetMad,
      status: item.status,
      summary: item.summary,
    });
    setActivityModalOpen(true);
  };

  const handleSaveActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityForm.titleAr.trim()) return;
    if (editingActivity) {
      setActivities((prev) =>
        prev.map((a) =>
          a.id === editingActivity.id
            ? {
                ...a,
                ...activityForm,
                titleAr: activityForm.titleAr.trim(),
                expectedCount: Math.max(1, Number(activityForm.expectedCount) || 1),
                budgetMad: Math.max(0, Number(activityForm.budgetMad) || 0),
              }
            : a
        )
      );
      showNotice(isAr ? 'تم تحديث بيانات النشاط المبرمج بنجاح.' : 'Activité mise à jour.');
    } else {
      const prefix = activityForm.category === 'training' ? 'TRN' : activityForm.category === 'community' ? 'ENV' : 'ACT';
      const next: PlannedActivityRecord = {
        id: `act-${Date.now()}`,
        refCode: generateActivityRefCode(prefix, activities.length + 1, seasonYear),
        ...activityForm,
        titleAr: activityForm.titleAr.trim(),
        expectedCount: Math.max(1, Number(activityForm.expectedCount) || 1),
        budgetMad: Math.max(0, Number(activityForm.budgetMad) || 0),
      };
      setActivities((prev) => [next, ...prev]);
      showNotice(isAr ? 'تمت برمجة النشاط الجديد بنجاح.' : 'Nouvelle activité enregistrée.');
    }
    setActivityModalOpen(false);
  };

  // ===== Tech Sheet CRUD + Bridge from Planned Activity =====
  const openCreateTechSheet = (fromActivity?: PlannedActivityRecord) => {
    setEditingSheet(null);
    setSheetForm({
      refCode: generateActivityRefCode('FT', techSheets.length + 1, seasonYear),
      activityTitle: fromActivity?.titleAr ?? '',
      category: fromActivity?.category ?? 'activity',
      stage: fromActivity?.stage ?? 'kashaf',
      date: fromActivity?.date ?? new Date().toISOString().slice(0, 10),
      duration: fromActivity ? `${fromActivity.startTime} – ${fromActivity.endTime}` : '4 ساعات',
      location: fromActivity?.location ?? 'دار الشباب جمعة سحيم',
      troop: fromActivity?.troop ?? SCOUT_TROOPS[0].ar,
      expectedCount: fromActivity?.expectedCount ?? 40,
      supervisors: fromActivity?.supervisorName ?? '',
      objectives: fromActivity?.summary ?? '',
      equipment: '',
      scheduleRows: [
        {
          time: `${fromActivity?.startTime ?? '09:00'} – ${fromActivity ? '09:30' : '09:30'}`,
          segment: isAr ? 'الاستقبال، تحية العلم، وتقديم النشاط' : 'Accueil et lancement',
          lead: fromActivity?.supervisorName ?? '',
        },
        {
          time: '09:30 – 12:00',
          segment: isAr ? 'الورشات والفقرات التربوية التطبيقية' : 'Ateliers pratiques',
          lead: '',
        },
      ],
      budgetSummary:
        fromActivity && fromActivity.budgetMad > 0
          ? `${isAr ? 'الميزانية التقديرية المرصودة:' : 'Budget estimé :'} ${fromActivity.budgetMad.toLocaleString('en-US')} ${isAr ? 'د.م' : 'MAD'}`
          : '',
      safetyPlan: isAr
        ? 'توفير حقيبة إسعافات أولية، تعيين مسؤول سلامة، والتنسيق مع السلطة المحلية عند الاقتضاء.'
        : 'Trousse de secours, responsable sécurité et coordination avec l’autorité locale.',
    });
    setSubTab('techSheets');
    setSheetModalOpen(true);
  };

  const openEditTechSheet = (sheet: ActivityTechSheetRecord) => {
    setEditingSheet(sheet);
    setSheetForm({
      refCode: sheet.refCode,
      activityTitle: sheet.activityTitle,
      category: sheet.category,
      stage: sheet.stage,
      date: sheet.date,
      duration: sheet.duration,
      location: sheet.location,
      troop: sheet.troop,
      expectedCount: sheet.expectedCount,
      supervisors: sheet.supervisors,
      objectives: sheet.objectives,
      equipment: sheet.equipment,
      scheduleRows: sheet.scheduleRows.length > 0 ? sheet.scheduleRows : [{ time: '', segment: '', lead: '' }],
      budgetSummary: sheet.budgetSummary,
      safetyPlan: sheet.safetyPlan,
    });
    setSheetModalOpen(true);
  };

  const handleSaveTechSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetForm.activityTitle.trim()) return;
    const cleanedRows = sheetForm.scheduleRows.filter((r) => r.time.trim() || r.segment.trim());
    if (editingSheet) {
      setTechSheets((prev) =>
        prev.map((ts) =>
          ts.id === editingSheet.id
            ? { ...ts, ...sheetForm, activityTitle: sheetForm.activityTitle.trim(), scheduleRows: cleanedRows }
            : ts
        )
      );
      showNotice(isAr ? 'تم تحديث البطاقة التقنية بنجاح.' : 'Fiche technique mise à jour.');
    } else {
      const next: ActivityTechSheetRecord = {
        id: `ts-${Date.now()}`,
        ...sheetForm,
        activityTitle: sheetForm.activityTitle.trim(),
        scheduleRows: cleanedRows,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setTechSheets((prev) => [next, ...prev]);
      showNotice(isAr ? 'تم إنشاء البطاقة التقنية وحفظها.' : 'Fiche technique enregistrée.');
    }
    setSheetModalOpen(false);
  };

  // ===== Authority Notice CRUD + Bridge from Planned Activity =====
  const openCreateNotice = (fromActivity?: PlannedActivityRecord) => {
    const preset = AUTHORITY_PRESETS[0];
    setEditingNotice(null);
    setNoticeForm({
      refNumber: `${isAr ? 'إخ' : 'AVIS'}/${seasonYear}/${String(notices.length + 1).padStart(3, '0')}`,
      city: isAr ? 'جمعة سحيم' : 'Jemaat Shaim',
      issueDate: new Date().toISOString().slice(0, 10),
      recipientPreset: preset.id,
      recipientTitle: isAr ? preset.titleAr : preset.titleFr,
      recipientAddress: isAr ? preset.addressAr : preset.addressFr,
      subject: fromActivity
        ? isAr
          ? `إخبار بتنظيم: ${fromActivity.titleAr}`
          : `Information relative à l’organisation de : ${fromActivity.titleAr}`
        : isAr
        ? 'إخبار بتنظيم نشاط كشفي تربوي'
        : 'Information relative à l’organisation d’une activité scoute',
      activityTitle: fromActivity?.titleAr ?? '',
      activityDate: fromActivity?.date ?? new Date().toISOString().slice(0, 10),
      activityTime: fromActivity
        ? isAr
          ? `من الساعة ${fromActivity.startTime} إلى الساعة ${fromActivity.endTime}`
          : `de ${fromActivity.startTime} à ${fromActivity.endTime}`
        : '09:00 – 16:00',
      activityLocation: fromActivity?.location ?? 'دار الشباب جمعة سحيم',
      targetStage: fromActivity?.stage ?? 'all',
      expectedCount: fromActivity?.expectedCount ?? 50,
      supervisorName: fromActivity?.supervisorName ?? '',
      supervisorPhone: fromActivity?.supervisorPhone ?? '',
      customBody: '',
      delegateName: isAr ? 'مندوب جمعة سحيم' : 'Délégué OSN Jemaat Shaim',
    });
    setSubTab('notices');
    setNoticeModalOpen(true);
  };

  const openEditNotice = (notice: AuthorityNoticeRecord) => {
    setEditingNotice(notice);
    setNoticeForm({
      refNumber: notice.refNumber,
      city: notice.city,
      issueDate: notice.issueDate,
      recipientPreset: notice.recipientPreset,
      recipientTitle: notice.recipientTitle,
      recipientAddress: notice.recipientAddress,
      subject: notice.subject,
      activityTitle: notice.activityTitle,
      activityDate: notice.activityDate,
      activityTime: notice.activityTime,
      activityLocation: notice.activityLocation,
      targetStage: notice.targetStage,
      expectedCount: notice.expectedCount,
      supervisorName: notice.supervisorName,
      supervisorPhone: notice.supervisorPhone,
      customBody: notice.customBody,
      delegateName: notice.delegateName,
    });
    setNoticeModalOpen(true);
  };

  const handleSaveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeForm.subject.trim() || !noticeForm.recipientTitle.trim()) return;
    if (editingNotice) {
      setNotices((prev) => prev.map((n) => (n.id === editingNotice.id ? { ...n, ...noticeForm } : n)));
      showNotice(isAr ? 'تم تحديث مراسلة الإخبار للسلطة بنجاح.' : 'Lettre d’information mise à jour.');
    } else {
      const next: AuthorityNoticeRecord = {
        id: `nt-${Date.now()}`,
        ...noticeForm,
      };
      setNotices((prev) => [next, ...prev]);
      showNotice(isAr ? 'تم حفظ الإخبار الرسمي إلى السلطة.' : 'Avis à l’autorité enregistré.');
    }
    setNoticeModalOpen(false);
  };

  const handlePresetChange = (presetId: AuthorityRecipientPresetId) => {
    const preset = AUTHORITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setNoticeForm((prev) => ({
      ...prev,
      recipientPreset: presetId,
      recipientTitle: presetId === 'custom' ? prev.recipientTitle : isAr ? preset.titleAr : preset.titleFr,
      recipientAddress: isAr ? preset.addressAr : preset.addressFr,
    }));
  };

  // ===== Schedule Exports =====
  const dateStamp = new Date().toISOString().slice(0, 10);

  const exportScheduleCsv = () => {
    const headers = isAr
      ? ['ر.ت', 'المرجع', 'العنوان', 'النوع', 'المرحلة', 'الفوج', 'التاريخ', 'الوقت', 'المكان', 'العدد', 'الميزانية (د.م)', 'الحالة']
      : ['N°', 'Réf.', 'Titre', 'Type', 'Branche', 'Groupe', 'Date', 'Horaire', 'Lieu', 'Eff.', 'Budget', 'Statut'];
    const rows = filteredActivities.map((a, i) => [
      i + 1,
      a.refCode,
      a.titleAr,
      plannedCategoryLabel(a.category, lang),
      plannedStageLabel(a.stage, lang),
      a.troop,
      a.date,
      `${a.startTime}-${a.endTime}`,
      a.location,
      a.expectedCount,
      a.budgetMad,
      plannedStatusLabel(a.status, lang),
    ]);
    triggerFileDownload(buildCsvDocument(headers, rows), 'text/csv;charset=utf-8;', `osn-planned-activities-${dateStamp}.csv`);
  };

  const exportScheduleExcel = () => {
    const headers = isAr
      ? ['#', 'المرجع', 'العنوان', 'النوع', 'المرحلة', 'التاريخ', 'الوقت', 'المكان', 'العدد', 'الميزانية', 'الحالة']
      : ['#', 'Réf.', 'Titre', 'Type', 'Branche', 'Date', 'Horaire', 'Lieu', 'Eff.', 'Budget', 'Statut'];
    const rows = filteredActivities.map((a, i) => [
      i + 1,
      a.refCode,
      a.titleAr,
      plannedCategoryLabel(a.category, lang),
      plannedStageLabel(a.stage, lang),
      a.date,
      `${a.startTime}–${a.endTime}`,
      a.location,
      a.expectedCount,
      a.budgetMad,
      plannedStatusLabel(a.status, lang),
    ]);
    const xls = buildExcelTableDocument({
      lang,
      sheetName: 'Activities',
      title: isAr ? 'البرنامج الرسمي للأنشطة المبرمجة والتداريب الكشفية' : 'Programme des activités et formations',
      subtitle: isAr ? `الموسم ${seasonYear} · إجمالي الأنشطة: ${filteredActivities.length}` : `Saison ${seasonYear}`,
      headers,
      rows,
    });
    triggerFileDownload(`\uFEFF${xls}`, 'application/vnd.ms-excel;charset=utf-8;', `osn-planned-activities-${dateStamp}.xls`);
  };

  const exportScheduleWord = () => {
    const doc = buildPlannedActivitiesWordDoc(filteredActivities, lang, seasonYear);
    triggerFileDownload(`\uFEFF${doc}`, 'application/msword;charset=utf-8;', `osn-planned-activities-${dateStamp}.doc`);
  };

  const runExport = async (fn: () => Promise<void>) => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      await fn();
    } finally {
      setExportBusy(false);
    }
  };

  const updateScheduleRow = (idx: number, field: keyof TechSheetScheduleRow, value: string) => {
    setSheetForm((prev) => ({
      ...prev,
      scheduleRows: prev.scheduleRows.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  };

  return (
    <div className="space-y-5">
      {/* Top KPI Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] grid grid-cols-4 divide-x divide-x-reverse divide-[var(--scout-border-subtle)] overflow-hidden">
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'الأنشطة المبرمجة' : 'Activités'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] tabular-nums">
            {statsSummary.total}
          </span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'التداريب والتكوينات' : 'Formations'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-[#C4550B] tabular-nums">
            {statsSummary.trainings}
          </span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'البطاقات التقنية' : 'Fiches tech.'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-emerald-700 tabular-nums">
            {techSheets.length}
          </span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">
            {isAr ? 'إخبارات السلطة' : 'Avis autorités'}
          </span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] tabular-nums">
            {notices.length}
          </span>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="scout-admin-section-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'planned'}
            data-testid="activities-subtab-planned"
            onClick={() => setSubTab('planned')}
            className={`scout-admin-section-tab ${subTab === 'planned' ? 'scout-admin-section-tab-active' : ''}`}
          >
            <CalendarCheckIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'الأنشطة المبرمجة والتداريب' : 'Activités & formations'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'techSheets'}
            data-testid="activities-subtab-tech-sheets"
            onClick={() => setSubTab('techSheets')}
            className={`scout-admin-section-tab ${subTab === 'techSheets' ? 'scout-admin-section-tab-active' : ''}`}
          >
            <ClipboardListIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'البطاقات التقنية للأنشطة' : 'Fiches techniques'}</span>
            <span className={`text-[11px] font-mono tabular-nums ${subTab === 'techSheets' ? 'text-orange-200' : 'text-[#52657A]'}`}>
              ({techSheets.length})
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'notices'}
            data-testid="activities-subtab-notices"
            onClick={() => setSubTab('notices')}
            className={`scout-admin-section-tab ${subTab === 'notices' ? 'scout-admin-section-tab-active' : ''}`}
          >
            <LandmarkIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إخبارات إلى السلطة' : 'Avis aux autorités'}</span>
            <span className={`text-[11px] font-mono tabular-nums ${subTab === 'notices' ? 'text-orange-200' : 'text-[#52657A]'}`}>
              ({notices.length})
            </span>
          </button>
        </div>

        {subTab === 'planned' && (
          <button type="button" onClick={openCreateActivity} className="scout-btn scout-btn-primary min-h-[40px] px-4 text-[13px]">
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'برمجة نشاط أو تدريب' : 'Nouvelle activité'}</span>
          </button>
        )}
        {subTab === 'techSheets' && (
          <button type="button" onClick={() => openCreateTechSheet()} className="scout-btn scout-btn-primary min-h-[40px] px-4 text-[13px]">
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'بطاقة تقنية جديدة' : 'Nouvelle fiche technique'}</span>
          </button>
        )}
        {subTab === 'notices' && (
          <button type="button" onClick={() => openCreateNotice()} className="scout-btn scout-btn-primary min-h-[40px] px-4 text-[13px]">
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'كتابة إخبار للسلطة' : 'Nouvel avis officiel'}</span>
          </button>
        )}
      </div>

      {anySyncError && (
        <ScoutAlert
          variant="error"
          onDismiss={() => {
            clearActivitiesError();
            clearSheetsError();
            clearNoticesError();
          }}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {isAr
            ? 'تعذر حفظ أو تحميل بيانات الأنشطة أو الوثائق من قاعدة البيانات.'
            : 'Erreur lors de la synchronisation des activités avec la base de données.'}
        </ScoutAlert>
      )}

      {isAnyLoading && (
        <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] px-4 py-2.5 flex items-center gap-2 text-[12.5px] font-bold text-[#073B70]">
          <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
          <span>{isAr ? 'جاري تحميل الأنشطة والوثائق من قاعدة البيانات...' : 'Chargement...'}</span>
        </div>
      )}

      {feedback && (
        <ScoutAlert variant="success" onDismiss={() => setFeedback(null)} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
          {feedback}
        </ScoutAlert>
      )}

      {/* ================= SUB-TAB 1: PLANNED ACTIVITIES & TRAININGS ================= */}
      {subTab === 'planned' && (
        <div className="space-y-4">
          {/* Filter + Export Bar */}
          <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 space-y-3">
            <div className="grid grid-cols-[1fr_170px_175px_150px] gap-2.5">
              <div className="relative">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث بالعنوان، المرجع، المكان أو القائد المشرف...' : 'Rechercher une activité...'}
                  className="scout-input ps-9"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'all' | PlannedActivityCategory)}
                className="scout-input"
              >
                <option value="all">{isAr ? 'كل الأصناف' : 'Tous types'}</option>
                <option value="activity">{isAr ? 'نشاط كشفي مبرمج' : 'Activité'}</option>
                <option value="training">{isAr ? 'تدريب / تكوين' : 'Formation'}</option>
                <option value="outing">{isAr ? 'خرجة ميدانية' : 'Sortie'}</option>
                <option value="community">{isAr ? 'خدمة وتطوع' : 'Citoyenneté'}</option>
                <option value="cultural">{isAr ? 'ثقافي وفني' : 'Culturel'}</option>
              </select>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'all' | ScoutStage)}
                className="scout-input"
              >
                <option value="all">{isAr ? 'كل المراحل' : 'Toutes branches'}</option>
                {SCOUT_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {isAr ? st.ar : st.fr}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | PlannedActivityStatus)}
                className="scout-input"
              >
                <option value="all">{isAr ? 'كل الحالات' : 'Tous statuts'}</option>
                <option value="scheduled">{isAr ? 'مُبرمج' : 'Programmé'}</option>
                <option value="preparing">{isAr ? 'قيد التحضير' : 'Préparation'}</option>
                <option value="ongoing">{isAr ? 'جارٍ التنفيذ' : 'En cours'}</option>
                <option value="completed">{isAr ? 'مُنجز' : 'Réalisé'}</option>
              </select>
            </div>

            <div className="pt-3 border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-2.5">
              <p className="text-[12.5px] font-bold text-[#52657A] tabular-nums">
                {isAr
                  ? `عرض ${filteredActivities.length} من أصل ${activities.length} نشاط وتدريب`
                  : `${filteredActivities.length} / ${activities.length} activité(s)`}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSchedulePreviewOpen(true)}
                  disabled={filteredActivities.length === 0}
                  className="scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px]"
                >
                  <EyeIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'معاينة البرنامج' : 'Aperçu'}</span>
                </button>
                <button type="button" onClick={exportScheduleCsv} disabled={filteredActivities.length === 0} className="scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px]">
                  <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>CSV</span>
                </button>
                <button type="button" onClick={exportScheduleExcel} disabled={filteredActivities.length === 0} className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[36px] px-3 text-[12px]">
                  <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  disabled={filteredActivities.length === 0 || exportBusy}
                  onClick={() => runExport(() => exportOfficialDocumentA4Pdf(buildPlannedActivitiesImageSpec(filteredActivities, lang, seasonYear)))}
                  className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[36px] px-3 text-[12px]"
                >
                  {exportBusy ? <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" /> : <DownloadIcon className="w-3.5 h-3.5 shrink-0" />}
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  disabled={filteredActivities.length === 0 || exportBusy}
                  onClick={() => runExport(async () => { await exportOfficialDocumentImage(buildPlannedActivitiesImageSpec(filteredActivities, lang, seasonYear)); })}
                  className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[36px] px-3 text-[12px]"
                >
                  <ImageFrameIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'صورة' : 'Image'}</span>
                </button>
                <button type="button" onClick={exportScheduleWord} disabled={filteredActivities.length === 0} className="scout-btn scout-btn-navy min-h-[36px] px-3 text-[12px]">
                  <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>Word</span>
                </button>
              </div>
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 text-center space-y-3">
              <p className="text-[14px] font-bold text-[#073B70]">
                {isAr ? 'لا توجد أنشطة مبرمجة مطابقة حالياً.' : 'Aucune activité trouvée.'}
              </p>
              <button type="button" onClick={openCreateActivity} className="scout-btn scout-btn-primary">
                <PlusIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'إضافة أول نشاط مبرمج' : 'Créer une activité'}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[12.5px]">
                  <thead>
                    <tr className="bg-[#073B70] text-white text-start">
                      <th className="px-3 py-3 font-extrabold text-center w-10 border-b border-[#062F5A]">#</th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'المرجع' : 'Réf.'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'النشاط / التدريب' : 'Intitulé'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الصنف والمرحلة' : 'Catégorie & branche'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'التاريخ والمكان' : 'Date & lieu'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الإشراف والميزانية' : 'Encadrement & budget'}
                      </th>
                      <th className="px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الحالة' : 'Statut'}
                      </th>
                      <th className="no-print px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الإجراءات' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredActivities.map((act, idx) => (
                      <tr
                        key={act.id}
                        className={`border-b border-[#E2E8F0] transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                        } hover:bg-[#EFF5FC]`}
                      >
                        <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-[#073B70] border-e border-[#E2E8F0] whitespace-nowrap">
                          <span dir="ltr">{act.refCode}</span>
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[200px]">
                          <p className="font-extrabold text-[#073B70] leading-snug">{act.titleAr}</p>
                          {act.summary && (
                            <p className="text-[11px] text-[#52657A] line-clamp-1 mt-0.5">{act.summary}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${categoryBadgeClasses(act.category)}`}>
                              {plannedCategoryLabel(act.category, lang)}
                            </span>
                            <AdminStageBadge stage={act.stage} lang={lang} />
                          </div>
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <p className="font-bold text-[#073B70] tabular-nums" dir="ltr">
                            {act.date} · {act.startTime}–{act.endTime}
                          </p>
                          <p className="text-[11.5px] text-[#52657A]">{act.location}</p>
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <p className="font-bold text-[#243B53]">{act.supervisorName || act.troop}</p>
                          <p className="text-[11.5px] font-bold text-[#C4550B] tabular-nums">
                            {act.expectedCount} {isAr ? 'مشارك' : 'part.'} · {act.budgetMad.toLocaleString('en-US')} {isAr ? 'د.م' : 'MAD'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-center border-e border-[#E2E8F0] whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusBadgeClasses(act.status)}`}>
                            {plannedStatusLabel(act.status, lang)}
                          </span>
                        </td>
                        <td className="no-print px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openCreateTechSheet(act)}
                              title={isAr ? 'إعداد البطاقة التقنية' : 'Fiche technique'}
                              className="scout-btn scout-btn-outline min-h-[32px] px-2 text-[11px]"
                            >
                              <ClipboardListIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
                              <span>{isAr ? 'بطاقة تقنية' : 'Fiche'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openCreateNotice(act)}
                              title={isAr ? 'إخبار إلى السلطة' : 'Avis à l’autorité'}
                              className="scout-btn scout-btn-navy min-h-[32px] px-2 text-[11px]"
                            >
                              <LandmarkIcon className="w-3.5 h-3.5 text-[#FDBA74] shrink-0" />
                              <span>{isAr ? 'إخبار' : 'Avis'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditActivity(act)}
                              aria-label={isAr ? 'تعديل النشاط' : 'Modifier'}
                              className="w-8 h-8 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                            >
                              <PencilIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActivities((prev) => prev.filter((x) => x.id !== act.id));
                                showNotice(isAr ? 'تم حذف النشاط من البرنامج.' : 'Activité supprimée.');
                              }}
                              aria-label={isAr ? 'حذف النشاط' : 'Supprimer'}
                              className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-TAB 2: TECHNICAL ACTIVITY SHEETS ================= */}
      {subTab === 'techSheets' && (
        <div className="space-y-4">
          {techSheets.length === 0 ? (
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 text-center space-y-3">
              <p className="text-[14px] font-bold text-[#073B70]">
                {isAr ? 'لم يتم إنشاء أي بطاقة تقنية بعد.' : 'Aucune fiche technique enregistrée.'}
              </p>
              <button type="button" onClick={() => openCreateTechSheet()} className="scout-btn scout-btn-primary">
                <PlusIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'إنشاء أول بطاقة تقنية' : 'Créer une fiche technique'}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[12.5px]">
                  <thead>
                    <tr className="bg-[#073B70] text-white text-start">
                      <th className="px-3 py-3 font-extrabold text-center w-10 border-b border-[#062F5A]">#</th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'المرجع' : 'Réf.'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'عنوان البطاقة التقنية' : 'Titre de la fiche'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'المرحلة والصنف' : 'Branche & type'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'التاريخ والمكان' : 'Date & lieu'}
                      </th>
                      <th className="px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الفقرات / المشاركون' : 'Séquences / Eff.'}
                      </th>
                      <th className="no-print px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'المعاينة والتصدير' : 'Aperçu & export'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {techSheets.map((sheet, idx) => (
                      <tr
                        key={sheet.id}
                        className={`border-b border-[#E2E8F0] transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                        } hover:bg-[#EFF5FC]`}
                      >
                        <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-[#073B70] border-e border-[#E2E8F0] whitespace-nowrap">
                          <span dir="ltr">{sheet.refCode}</span>
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[210px]">
                          <p className="font-extrabold text-[#073B70] leading-snug">{sheet.activityTitle}</p>
                          <p className="text-[11px] text-[#52657A] line-clamp-1 mt-0.5">
                            {sheet.objectives || (isAr ? 'أهداف تربوية وتكوينية مسطرة.' : 'Objectifs pédagogiques définis.')}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <AdminStageBadge stage={sheet.stage} lang={lang} />
                            <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${categoryBadgeClasses(sheet.category)}`}>
                              {plannedCategoryLabel(sheet.category, lang)}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <p className="font-bold text-[#073B70] tabular-nums" dir="ltr">{sheet.date}</p>
                          <p className="text-[11.5px] text-[#52657A]">{sheet.troop} · {sheet.location}</p>
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold text-[#334E68] tabular-nums border-e border-[#E2E8F0] whitespace-nowrap">
                          <p>{sheet.scheduleRows.length} {isAr ? 'فقرة' : 'séq.'} · {sheet.expectedCount} {isAr ? 'مشارك' : 'part.'}</p>
                          <p className="text-[11px] text-[#64748B]">{sheet.duration}</p>
                        </td>
                        <td className="no-print px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setPreviewSheet(sheet)}
                              className="scout-btn scout-btn-outline min-h-[32px] px-2 text-[11px]"
                            >
                              <EyeIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'معاينة' : 'Aperçu'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={exportBusy}
                              onClick={() => runExport(() => exportOfficialDocumentA4Pdf(buildTechSheetImageSpec(sheet, lang)))}
                              className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[32px] px-2 text-[11px]"
                            >
                              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              disabled={exportBusy}
                              onClick={() => runExport(async () => { await exportOfficialDocumentImage(buildTechSheetImageSpec(sheet, lang)); })}
                              className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[32px] px-2 text-[11px]"
                            >
                              <ImageFrameIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'صورة' : 'PNG'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                triggerFileDownload(
                                  `\uFEFF${buildTechSheetWordDoc(sheet, lang)}`,
                                  'application/msword;charset=utf-8;',
                                  `osn-fiche-technique-${sheet.refCode}.doc`
                                )
                              }
                              className="scout-btn scout-btn-navy min-h-[32px] px-2 text-[11px]"
                            >
                              <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>Word</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTechSheet(sheet)}
                              aria-label={isAr ? 'تعديل البطاقة التقنية' : 'Modifier'}
                              className="w-8 h-8 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                            >
                              <PencilIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTechSheets((prev) => prev.filter((x) => x.id !== sheet.id));
                                showNotice(isAr ? 'تم حذف البطاقة التقنية.' : 'Fiche supprimée.');
                              }}
                              aria-label={isAr ? 'حذف البطاقة التقنية' : 'Supprimer'}
                              className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-TAB 3: AUTHORITY NOTICES ================= */}
      {subTab === 'notices' && (
        <div className="space-y-4">
          {notices.length === 0 ? (
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 text-center space-y-3">
              <p className="text-[14px] font-bold text-[#073B70]">
                {isAr ? 'لا توجد مراسلات إخبار للسلطة محفوظة حالياً.' : 'Aucun avis à l’autorité enregistré.'}
              </p>
              <button type="button" onClick={() => openCreateNotice()} className="scout-btn scout-btn-primary">
                <PlusIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'تحرير أول إخبار للسلطة' : 'Rédiger un avis'}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[12.5px]">
                  <thead>
                    <tr className="bg-[#073B70] text-white text-start">
                      <th className="px-3 py-3 font-extrabold text-center w-10 border-b border-[#062F5A]">#</th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'رقم المراسلة' : 'N° Réf.'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الموضوع' : 'Objet'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الجهة الموجهة إليها' : 'Destinataire'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'المرحلة' : 'Branche'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'التاريخ والمكان' : 'Date & lieu'}
                      </th>
                      <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'المشرف والعدد' : 'Responsable'}
                      </th>
                      <th className="no-print px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                        {isAr ? 'الإجراءات' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {notices.map((notice, idx) => (
                      <tr
                        key={notice.id}
                        className={`border-b border-[#E2E8F0] transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                        } hover:bg-[#EFF5FC]`}
                      >
                        <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-[#073B70] border-e border-[#E2E8F0] whitespace-nowrap">
                          <span dir="ltr">{notice.refNumber}</span>
                        </td>
                        <td className="px-3 py-2.5 font-extrabold text-[#073B70] border-e border-[#E2E8F0] min-w-[200px]">
                          {notice.subject}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-[#C4550B] border-e border-[#E2E8F0] whitespace-nowrap">
                          {notice.recipientTitle}
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <AdminStageBadge stage={notice.targetStage} lang={lang} />
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <p className="font-bold text-[#073B70] tabular-nums" dir="ltr">{notice.activityDate}</p>
                          <p className="text-[11.5px] text-[#52657A]">{notice.activityLocation}</p>
                        </td>
                        <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                          <p className="font-bold text-[#243B53]">{notice.supervisorName}</p>
                          <p className="text-[11.5px] text-[#52657A] tabular-nums">
                            {notice.expectedCount} {isAr ? 'مشارك' : 'part.'}
                          </p>
                        </td>
                        <td className="no-print px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setPreviewNotice(notice)}
                              className="scout-btn scout-btn-outline min-h-[32px] px-2 text-[11px]"
                            >
                              <EyeIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'معاينة' : 'Aperçu'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={exportBusy}
                              onClick={() => runExport(() => exportOfficialDocumentA4Pdf(buildAuthorityNoticeImageSpec(notice, lang)))}
                              className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[32px] px-2 text-[11px]"
                            >
                              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              disabled={exportBusy}
                              onClick={() => runExport(async () => { await exportOfficialDocumentImage(buildAuthorityNoticeImageSpec(notice, lang)); })}
                              className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[32px] px-2 text-[11px]"
                            >
                              <ImageFrameIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'صورة' : 'PNG'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                triggerFileDownload(
                                  `\uFEFF${buildAuthorityNoticeWordDoc(notice, lang)}`,
                                  'application/msword;charset=utf-8;',
                                  `osn-authority-notice-${notice.id}.doc`
                                )
                              }
                              className="scout-btn scout-btn-navy min-h-[32px] px-2 text-[11px]"
                            >
                              <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>Word</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditNotice(notice)}
                              aria-label={isAr ? 'تعديل الإخبار' : 'Modifier'}
                              className="w-8 h-8 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                            >
                              <PencilIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setNotices((prev) => prev.filter((x) => x.id !== notice.id));
                                showNotice(isAr ? 'تم حذف مراسلة الإخبار.' : 'Avis supprimé.');
                              }}
                              aria-label={isAr ? 'حذف الإخبار' : 'Supprimer'}
                              className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODAL 1: ADD / EDIT PLANNED ACTIVITY ================= */}
      {activityModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
            <div className="scout-modal-panel scout-admin-workspace bg-white border border-[var(--scout-border)] rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                <h3 className="font-[var(--font-display)] font-extrabold text-[18px] text-[#073B70]">
                  {editingActivity
                    ? isAr ? 'تعديل النشاط المبرمج / التدريب' : 'Modifier l’activité'
                    : isAr ? 'برمجة نشاط أو تدريب كشفي جديد' : 'Programmer une activité ou formation'}
                </h3>
                <button type="button" onClick={() => setActivityModalOpen(false)} className="w-8 h-8 rounded-md text-[#52657A] hover:bg-[#F3F6FA] flex items-center justify-center cursor-pointer">
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveActivity} className="space-y-4">
                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'البيانات الأساسية للنشاط' : 'Informations générales'}</p>
                  <div>
                    <label className="scout-label">{isAr ? 'عنوان النشاط أو التدريب *' : 'Intitulé *'}</label>
                    <input type="text" required value={activityForm.titleAr} onChange={(e) => setActivityForm((f) => ({ ...f, titleAr: e.target.value }))} className="scout-input" placeholder={isAr ? 'مثال: ورشة الإسعافات الأولية والعقد الكشفية' : 'Ex: Atelier premiers secours'} />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'صنف النشاط' : 'Catégorie'}</label>
                      <select value={activityForm.category} onChange={(e) => setActivityForm((f) => ({ ...f, category: e.target.value as PlannedActivityCategory }))} className="scout-input">
                        <option value="activity">{isAr ? 'نشاط كشفي مبرمج' : 'Activité'}</option>
                        <option value="training">{isAr ? 'تدريب / تكوين' : 'Formation'}</option>
                        <option value="outing">{isAr ? 'خرجة ميدانية' : 'Sortie'}</option>
                        <option value="community">{isAr ? 'خدمة وتطوع' : 'Action citoyenne'}</option>
                        <option value="cultural">{isAr ? 'ثقافي وفني' : 'Culturel'}</option>
                      </select>
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'المرحلة الكشفية' : 'Branche cible'}</label>
                      <select value={activityForm.stage} onChange={(e) => setActivityForm((f) => ({ ...f, stage: e.target.value as 'all' | ScoutStage }))} className="scout-input">
                        <option value="all">{isAr ? 'جميع المراحل الكشفية' : 'Toutes branches'}</option>
                        {SCOUT_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>{isAr ? `${st.ar} (${st.ageAr})` : `${st.fr} (${st.ageFr})`}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'الحالة' : 'Statut'}</label>
                      <select value={activityForm.status} onChange={(e) => setActivityForm((f) => ({ ...f, status: e.target.value as PlannedActivityStatus }))} className="scout-input">
                        <option value="scheduled">{isAr ? 'مُبرمج' : 'Programmé'}</option>
                        <option value="preparing">{isAr ? 'قيد التحضير' : 'En préparation'}</option>
                        <option value="ongoing">{isAr ? 'جارٍ التنفيذ' : 'En cours'}</option>
                        <option value="completed">{isAr ? 'مُنجز' : 'Réalisé'}</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'الزمان والمكان والتأطير' : 'Date, lieu & encadrement'}</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'التاريخ' : 'Date'}</label>
                      <input type="date" value={activityForm.date} onChange={(e) => setActivityForm((f) => ({ ...f, date: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'من الساعة' : 'Début'}</label>
                      <input type="time" value={activityForm.startTime} onChange={(e) => setActivityForm((f) => ({ ...f, startTime: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'إلى الساعة' : 'Fin'}</label>
                      <input type="time" value={activityForm.endTime} onChange={(e) => setActivityForm((f) => ({ ...f, endTime: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'المكان / الفضاء' : 'Lieu'}</label>
                      <input type="text" value={activityForm.location} onChange={(e) => setActivityForm((f) => ({ ...f, location: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'الفوج المنظم' : 'Groupe'}</label>
                      <select value={activityForm.troop} onChange={(e) => setActivityForm((f) => ({ ...f, troop: e.target.value }))} className="scout-input">
                        {SCOUT_TROOPS.map((tr) => (
                          <option key={tr.id} value={isAr ? tr.ar : tr.fr}>{isAr ? tr.ar : tr.fr}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'القائد المشرف' : 'Chef responsable'}</label>
                      <input type="text" value={activityForm.supervisorName} onChange={(e) => setActivityForm((f) => ({ ...f, supervisorName: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'هاتف المسؤول' : 'Téléphone'}</label>
                      <input type="tel" dir="ltr" value={activityForm.supervisorPhone} onChange={(e) => setActivityForm((f) => ({ ...f, supervisorPhone: e.target.value }))} className="scout-input text-left" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'العدد المتوقع للمشاركين' : 'Participants prévus'}</label>
                      <input type="number" min={1} value={activityForm.expectedCount} onChange={(e) => setActivityForm((f) => ({ ...f, expectedCount: Number(e.target.value) }))} className="scout-input tabular-nums" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'الميزانية التقديرية (د.م)' : 'Budget (MAD)'}</label>
                      <input type="number" min={0} value={activityForm.budgetMad} onChange={(e) => setActivityForm((f) => ({ ...f, budgetMad: Number(e.target.value) }))} className="scout-input tabular-nums" />
                    </div>
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'ملخص الأهداف والفقرات' : 'Résumé'}</label>
                    <textarea rows={2} value={activityForm.summary} onChange={(e) => setActivityForm((f) => ({ ...f, summary: e.target.value }))} className="scout-input" />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
                  <button type="button" onClick={() => setActivityModalOpen(false)} className="scout-btn scout-btn-outline">{isAr ? 'إلغاء' : 'Annuler'}</button>
                  <button type="submit" className="scout-btn scout-btn-navy">{isAr ? 'حفظ في البرنامج' : 'Enregistrer'}</button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ================= MODAL 2: ADD / EDIT TECH SHEET ================= */}
      {sheetModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
            <div className="scout-modal-panel scout-admin-workspace bg-white border border-[var(--scout-border)] rounded-xl max-w-3xl w-full p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                <h3 className="font-[var(--font-display)] font-extrabold text-[18px] text-[#073B70]">
                  {editingSheet ? (isAr ? 'تعديل البطاقة التقنية للنشاط' : 'Modifier la fiche technique') : isAr ? 'إنشاء بطاقة تقنية جديدة للنشاط' : 'Nouvelle fiche technique'}
                </h3>
                <button type="button" onClick={() => setSheetModalOpen(false)} className="w-8 h-8 rounded-md text-[#52657A] hover:bg-[#F3F6FA] flex items-center justify-center cursor-pointer">
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveTechSheet} className="space-y-4">
                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'بطاقة تعريف النشاط' : 'Identification'}</p>
                  <div className="grid grid-cols-[160px_1fr] gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'المرجع' : 'Réf.'}</label>
                      <input type="text" dir="ltr" value={sheetForm.refCode} onChange={(e) => setSheetForm((f) => ({ ...f, refCode: e.target.value }))} className="scout-input font-mono text-left" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'عنوان النشاط *' : 'Intitulé *'}</label>
                      <input type="text" required value={sheetForm.activityTitle} onChange={(e) => setSheetForm((f) => ({ ...f, activityTitle: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'نوع النشاط' : 'Type'}</label>
                      <select value={sheetForm.category} onChange={(e) => setSheetForm((f) => ({ ...f, category: e.target.value as PlannedActivityCategory }))} className="scout-input">
                        <option value="activity">{isAr ? 'نشاط كشفي مبرمج' : 'Activité'}</option>
                        <option value="training">{isAr ? 'تدريب / تكوين' : 'Formation'}</option>
                        <option value="outing">{isAr ? 'خرجة ميدانية' : 'Sortie'}</option>
                        <option value="community">{isAr ? 'خدمة وتطوع' : 'Citoyenneté'}</option>
                        <option value="cultural">{isAr ? 'ثقافي وفني' : 'Culturel'}</option>
                      </select>
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'المرحلة المستهدفة' : 'Branche'}</label>
                      <select value={sheetForm.stage} onChange={(e) => setSheetForm((f) => ({ ...f, stage: e.target.value as 'all' | ScoutStage }))} className="scout-input">
                        <option value="all">{isAr ? 'جميع المراحل الكشفية' : 'Toutes branches'}</option>
                        {SCOUT_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>{isAr ? st.ar : st.fr}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'العدد المتوقع' : 'Participants'}</label>
                      <input type="number" min={1} value={sheetForm.expectedCount} onChange={(e) => setSheetForm((f) => ({ ...f, expectedCount: Number(e.target.value) }))} className="scout-input tabular-nums" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'التاريخ' : 'Date'}</label>
                      <input type="date" value={sheetForm.date} onChange={(e) => setSheetForm((f) => ({ ...f, date: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'المدة الزمنية' : 'Durée'}</label>
                      <input type="text" value={sheetForm.duration} onChange={(e) => setSheetForm((f) => ({ ...f, duration: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'المكان / الفضاء' : 'Lieu'}</label>
                      <input type="text" value={sheetForm.location} onChange={(e) => setSheetForm((f) => ({ ...f, location: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'الفوج المنظم' : 'Groupe'}</label>
                      <input type="text" value={sheetForm.troop} onChange={(e) => setSheetForm((f) => ({ ...f, troop: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'القادة والمؤطرون' : 'Encadrants'}</label>
                      <input type="text" value={sheetForm.supervisors} onChange={(e) => setSheetForm((f) => ({ ...f, supervisors: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                </div>

                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'الأهداف واللوجستيك والميزانية والسلامة' : 'Objectifs, matériel & sécurité'}</p>
                  <div>
                    <label className="scout-label">{isAr ? 'الأهداف التربوية والتكوينية' : 'Objectifs pédagogiques'}</label>
                    <textarea rows={3} value={sheetForm.objectives} onChange={(e) => setSheetForm((f) => ({ ...f, objectives: e.target.value }))} className="scout-input" />
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'الوسائل والعتاد واللوجستيك اللازم' : 'Matériel & logistique'}</label>
                    <textarea rows={2} value={sheetForm.equipment} onChange={(e) => setSheetForm((f) => ({ ...f, equipment: e.target.value }))} className="scout-input" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'الميزانية التقديرية' : 'Budget prévisionnel'}</label>
                      <textarea rows={2} value={sheetForm.budgetSummary} onChange={(e) => setSheetForm((f) => ({ ...f, budgetSummary: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'خطة السلامة والإسعافات الأولية' : 'Sécurité & secours'}</label>
                      <textarea rows={2} value={sheetForm.safetyPlan} onChange={(e) => setSheetForm((f) => ({ ...f, safetyPlan: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                </div>

                <div className="scout-admin-field-group space-y-2.5">
                  <div className="scout-admin-field-group-title">
                    <span>{isAr ? 'الجدول الزمني وفقرات النشاط' : 'Déroulement horaire'}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSheetForm((f) => ({
                          ...f,
                          scheduleRows: [...f.scheduleRows, { time: '', segment: '', lead: '' }],
                        }))
                      }
                      className="text-[12px] font-bold text-[#C4550B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PlusIcon className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إضافة فقرة' : 'Ajouter'}</span>
                    </button>
                  </div>
                  {sheetForm.scheduleRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-[140px_1fr_170px_36px] gap-2 items-center">
                      <input type="text" value={row.time} onChange={(e) => updateScheduleRow(idx, 'time', e.target.value)} placeholder="09:00 – 10:30" className="scout-input text-[12.5px]" />
                      <input type="text" value={row.segment} onChange={(e) => updateScheduleRow(idx, 'segment', e.target.value)} placeholder={isAr ? 'اسم الفقرة أو الورشة' : 'Séquence / atelier'} className="scout-input text-[12.5px]" />
                      <input type="text" value={row.lead} onChange={(e) => updateScheduleRow(idx, 'lead', e.target.value)} placeholder={isAr ? 'المسؤول' : 'Responsable'} className="scout-input text-[12.5px]" />
                      <button
                        type="button"
                        onClick={() =>
                          setSheetForm((f) => ({
                            ...f,
                            scheduleRows: f.scheduleRows.filter((_, i) => i !== idx),
                          }))
                        }
                        className="w-9 h-9 rounded-md text-[#52657A] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
                  <button type="button" onClick={() => setSheetModalOpen(false)} className="scout-btn scout-btn-outline">{isAr ? 'إلغاء' : 'Annuler'}</button>
                  <button type="submit" className="scout-btn scout-btn-navy">{isAr ? 'حفظ البطاقة التقنية' : 'Enregistrer'}</button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ================= MODAL 3: CREATE / EDIT AUTHORITY NOTICE ================= */}
      {noticeModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
            <div className="scout-modal-panel scout-admin-workspace bg-white border border-[var(--scout-border)] rounded-xl max-w-3xl w-full p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                <h3 className="font-[var(--font-display)] font-extrabold text-[18px] text-[#073B70]">
                  {editingNotice ? (isAr ? 'تعديل الإخبار الرسمي إلى السلطة' : 'Modifier l’avis') : isAr ? 'تحرير إخبار رسمي إلى السلطة المحلية' : 'Rédiger un avis officiel'}
                </h3>
                <button type="button" onClick={() => setNoticeModalOpen(false)} className="w-8 h-8 rounded-md text-[#52657A] hover:bg-[#F3F6FA] flex items-center justify-center cursor-pointer">
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveNotice} className="space-y-4">
                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'المرجع والجهة الإدارية المرسل إليها' : 'Référence & destinataire'}</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'رقم الإخبار / المرجع' : 'Référence'}</label>
                      <input type="text" value={noticeForm.refNumber} onChange={(e) => setNoticeForm((f) => ({ ...f, refNumber: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'المدينة' : 'Ville'}</label>
                      <input type="text" value={noticeForm.city} onChange={(e) => setNoticeForm((f) => ({ ...f, city: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'تاريخ التحرير' : 'Date'}</label>
                      <input type="date" value={noticeForm.issueDate} onChange={(e) => setNoticeForm((f) => ({ ...f, issueDate: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'اختر نموذج السلطة المرسل إليها' : 'Modèle d’autorité'}</label>
                    <select value={noticeForm.recipientPreset} onChange={(e) => handlePresetChange(e.target.value as AuthorityRecipientPresetId)} className="scout-input">
                      {AUTHORITY_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>{isAr ? p.labelAr : p.labelFr}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'الصفة الرسمية للمرسل إليه *' : 'Titre du destinataire *'}</label>
                      <input type="text" required value={noticeForm.recipientTitle} onChange={(e) => setNoticeForm((f) => ({ ...f, recipientTitle: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'العنوان / المقر' : 'Adresse'}</label>
                      <input type="text" value={noticeForm.recipientAddress} onChange={(e) => setNoticeForm((f) => ({ ...f, recipientAddress: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'الموضوع *' : 'Objet *'}</label>
                    <input type="text" required value={noticeForm.subject} onChange={(e) => setNoticeForm((f) => ({ ...f, subject: e.target.value }))} className="scout-input" />
                  </div>
                </div>

                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'معطيات النشاط المصرّح به' : 'Détails de l’activité'}</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'عنوان النشاط' : 'Activité'}</label>
                      <input type="text" value={noticeForm.activityTitle} onChange={(e) => setNoticeForm((f) => ({ ...f, activityTitle: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'المرحلة المستهدفة' : 'Branche'}</label>
                      <select value={noticeForm.targetStage} onChange={(e) => setNoticeForm((f) => ({ ...f, targetStage: e.target.value as 'all' | ScoutStage }))} className="scout-input">
                        <option value="all">{isAr ? 'جميع المراحل الكشفية' : 'Toutes branches'}</option>
                        {SCOUT_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>{isAr ? st.ar : st.fr}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'تاريخ النشاط' : 'Date'}</label>
                      <input type="date" value={noticeForm.activityDate} onChange={(e) => setNoticeForm((f) => ({ ...f, activityDate: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'التوقيت' : 'Horaire'}</label>
                      <input type="text" value={noticeForm.activityTime} onChange={(e) => setNoticeForm((f) => ({ ...f, activityTime: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'العدد المتوقع' : 'Effectif'}</label>
                      <input type="number" min={1} value={noticeForm.expectedCount} onChange={(e) => setNoticeForm((f) => ({ ...f, expectedCount: Number(e.target.value) }))} className="scout-input tabular-nums" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'مكان التنظيم' : 'Lieu'}</label>
                      <input type="text" value={noticeForm.activityLocation} onChange={(e) => setNoticeForm((f) => ({ ...f, activityLocation: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'اسم مندوب المندوبية (للتوقيع)' : 'Délégué signataire'}</label>
                      <input type="text" value={noticeForm.delegateName} onChange={(e) => setNoticeForm((f) => ({ ...f, delegateName: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'القائد المسؤول عن التنسيق' : 'Responsable'}</label>
                      <input type="text" value={noticeForm.supervisorName} onChange={(e) => setNoticeForm((f) => ({ ...f, supervisorName: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'هاتف التواصل' : 'Téléphone'}</label>
                      <input type="tel" dir="ltr" value={noticeForm.supervisorPhone} onChange={(e) => setNoticeForm((f) => ({ ...f, supervisorPhone: e.target.value }))} className="scout-input text-left" />
                    </div>
                  </div>
                  <div>
                    <label className="scout-label">
                      <span>{isAr ? 'نص مخصص (اختياري — اتركه فارغاً للصياغة الإدارية التلقائية)' : 'Texte personnalisé (optionnel)'}</span>
                    </label>
                    <textarea rows={4} value={noticeForm.customBody} onChange={(e) => setNoticeForm((f) => ({ ...f, customBody: e.target.value }))} className="scout-input" placeholder={isAr ? 'يتم توليد النص المغربي الرسمي تلقائياً انطلاقاً من الخانات أعلاه...' : 'Le texte officiel est généré automatiquement...'} />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
                  <button type="button" onClick={() => setNoticeModalOpen(false)} className="scout-btn scout-btn-outline">{isAr ? 'إلغاء' : 'Annuler'}</button>
                  <button type="submit" className="scout-btn scout-btn-navy">{isAr ? 'حفظ المراسلة' : 'Enregistrer'}</button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ================= PREVIEW MODAL: PLANNED ACTIVITIES SCHEDULE (A4 LANDSCAPE) ================= */}
      <DocumentPreviewModal
        lang={lang}
        open={schedulePreviewOpen}
        orientation="landscape"
        title={isAr ? 'معاينة برنامج الأنشطة المبرمجة والتداريب' : 'Aperçu du programme des activités'}
        subtitle={`${filteredActivities.length} ${isAr ? 'نشاط وتدريب' : 'activité(s)'}`}
        onClose={() => setSchedulePreviewOpen(false)}
        onPrint={() => window.print()}
        onDownloadPdf={() => runExport(() => exportOfficialDocumentA4Pdf(buildPlannedActivitiesImageSpec(filteredActivities, lang, seasonYear)))}
        pdfBusy={exportBusy}
        onDownloadImage={() => runExport(async () => { await exportOfficialDocumentImage(buildPlannedActivitiesImageSpec(filteredActivities, lang, seasonYear)); })}
        imageBusy={exportBusy}
        onDownloadWord={exportScheduleWord}
        onDownloadExcel={exportScheduleExcel}
        onDownloadCsv={exportScheduleCsv}
      >
        <div className="space-y-5">
          <div className="border-b-2 border-[#F47721] pb-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src="/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png" alt="OSN" className="w-12 h-12 object-contain" />
              <div>
                <p className="text-[12px] font-bold text-[#C4550B]">
                  {isAr ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم' : 'Organisation Scout National — Jemaat Shaim'}
                </p>
                <h2 className="font-[var(--font-display)] font-extrabold text-[19px] text-[#073B70]">
                  {isAr ? 'البرنامج الرسمي للأنشطة المبرمجة والتداريب الكشفية' : 'Programme des activités et formations'}
                </h2>
              </div>
            </div>
            <p className="text-[12px] text-[#52657A] tabular-nums">{seasonYear}</p>
          </div>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[#073B70] text-white">
                <th className="border border-[#073B70] px-2 py-2">#</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'المرجع' : 'Réf.'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'النشاط / التدريب' : 'Activité'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'النوع' : 'Type'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'المرحلة' : 'Branche'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'التاريخ والوقت' : 'Date'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'المكان' : 'Lieu'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'العدد' : 'Eff.'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'الحالة' : 'Statut'}</th>
              </tr>
            </thead>
            <tbody>
              {filteredActivities.map((a, i) => (
                <tr key={a.id} className={i % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{i + 1}</td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono text-[11px]" dir="ltr">{a.refCode}</td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#073B70]">{a.titleAr}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{plannedCategoryLabel(a.category, lang)}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{plannedStageLabel(a.stage, lang)}</td>
                  <td className="border border-slate-300 px-2 py-1.5 tabular-nums text-center" dir="ltr">{a.date}<br />{a.startTime}–{a.endTime}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{a.location}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{a.expectedCount}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{plannedStatusLabel(a.status, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocumentPreviewModal>

      {/* ================= PREVIEW MODAL: TECH SHEET (A4 PORTRAIT) ================= */}
      <DocumentPreviewModal
        lang={lang}
        open={Boolean(previewSheet)}
        orientation="portrait"
        maxWidthClass="max-w-4xl"
        title={previewSheet ? (isAr ? `البطاقة التقنية — ${previewSheet.activityTitle}` : `Fiche technique — ${previewSheet.activityTitle}`) : ''}
        subtitle={previewSheet?.refCode}
        onClose={() => setPreviewSheet(null)}
        onPrint={() => window.print()}
        onDownloadPdf={() => previewSheet && runExport(() => exportOfficialDocumentA4Pdf(buildTechSheetImageSpec(previewSheet, lang)))}
        pdfBusy={exportBusy}
        onDownloadImage={() => previewSheet && runExport(async () => { await exportOfficialDocumentImage(buildTechSheetImageSpec(previewSheet, lang)); })}
        imageBusy={exportBusy}
        onDownloadWord={() =>
          previewSheet &&
          triggerFileDownload(
            `\uFEFF${buildTechSheetWordDoc(previewSheet, lang)}`,
            'application/msword;charset=utf-8;',
            `osn-fiche-technique-${previewSheet.refCode}.doc`
          )
        }
      >
        {previewSheet && (
          <div className="space-y-5">
            <div className="border-b-2 border-[#F47721] pb-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src="/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png" alt="OSN" className="w-14 h-14 object-contain" />
                <div>
                  <p className="text-[12px] font-bold text-[#C4550B]">
                    {isAr ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم' : 'Organisation Scout National — Jemaat Shaim'}
                  </p>
                  <h2 className="font-[var(--font-display)] font-extrabold text-[20px] text-[#073B70]">
                    {isAr ? 'البطاقة التقنية للنشاط' : 'Fiche technique d’activité'}
                  </h2>
                  <p className="text-[13px] font-bold text-[#243B53] mt-0.5">{previewSheet.activityTitle}</p>
                </div>
              </div>
              <div className="text-end text-[12px] text-[#52657A] tabular-nums shrink-0">
                <p className="font-mono font-bold text-[#073B70]" dir="ltr">{previewSheet.refCode}</p>
                <p dir="ltr">{previewSheet.date}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
              <div className="border border-slate-300 rounded px-3 py-2 bg-[#F8FAFC]">
                <span className="font-bold text-[#073B70]">{isAr ? 'المرحلة المستهدفة: ' : 'Branche : '}</span>
                {plannedStageLabel(previewSheet.stage, lang)}
              </div>
              <div className="border border-slate-300 rounded px-3 py-2 bg-[#F8FAFC]">
                <span className="font-bold text-[#073B70]">{isAr ? 'الصنف: ' : 'Type : '}</span>
                {plannedCategoryLabel(previewSheet.category, lang)}
              </div>
              <div className="border border-slate-300 rounded px-3 py-2">
                <span className="font-bold text-[#073B70]">{isAr ? 'المدة: ' : 'Durée : '}</span>
                {previewSheet.duration}
              </div>
              <div className="border border-slate-300 rounded px-3 py-2">
                <span className="font-bold text-[#073B70]">{isAr ? 'المكان: ' : 'Lieu : '}</span>
                {previewSheet.location}
              </div>
              <div className="border border-slate-300 rounded px-3 py-2">
                <span className="font-bold text-[#073B70]">{isAr ? 'الفوج المنظم: ' : 'Groupe : '}</span>
                {previewSheet.troop}
              </div>
              <div className="border border-slate-300 rounded px-3 py-2">
                <span className="font-bold text-[#073B70]">{isAr ? 'العدد المتوقع: ' : 'Effectif : '}</span>
                {previewSheet.expectedCount}
              </div>
              <div className="col-span-2 border border-slate-300 rounded px-3 py-2">
                <span className="font-bold text-[#073B70]">{isAr ? 'القادة والمؤطرون: ' : 'Encadrants : '}</span>
                {previewSheet.supervisors || '—'}
              </div>
            </div>

            {previewSheet.objectives.trim() && (
              <div className="border border-slate-300 rounded overflow-hidden">
                <div className="bg-[#EEF3F8] px-3 py-2 font-bold text-[13px] text-[#073B70] flex items-center gap-2">
                  <BookOpenIcon className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'الأهداف التربوية والتكوينية' : 'Objectifs pédagogiques'}</span>
                </div>
                <p className="p-3 text-[13px] leading-7 whitespace-pre-line">{previewSheet.objectives}</p>
              </div>
            )}

            {previewSheet.equipment.trim() && (
              <div className="border border-slate-300 rounded overflow-hidden">
                <div className="bg-[#EEF3F8] px-3 py-2 font-bold text-[13px] text-[#073B70]">
                  {isAr ? 'الوسائل والعتاد واللوجستيك اللازم' : 'Matériel & logistique'}
                </div>
                <p className="p-3 text-[13px] leading-7 whitespace-pre-line">{previewSheet.equipment}</p>
              </div>
            )}

            {previewSheet.scheduleRows.length > 0 && (
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[#073B70] text-white">
                    <th className="border border-[#073B70] px-2.5 py-2 w-10">#</th>
                    <th className="border border-[#073B70] px-2.5 py-2 w-36">{isAr ? 'التوقيت' : 'Horaire'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2">{isAr ? 'الفقرة / الورشة' : 'Séquence / atelier'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2 w-44">{isAr ? 'المسؤول' : 'Responsable'}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewSheet.scheduleRows.map((r, i) => (
                    <tr key={i} className={i % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                      <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums">{i + 1}</td>
                      <td className="border border-slate-300 px-2.5 py-2 font-bold text-center tabular-nums">{r.time}</td>
                      <td className="border border-slate-300 px-2.5 py-2">{r.segment}</td>
                      <td className="border border-slate-300 px-2.5 py-2">{r.lead || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="grid grid-cols-2 gap-3 text-[12.5px]">
              <div className="border border-slate-300 rounded overflow-hidden">
                <div className="bg-[#EEF3F8] px-3 py-1.5 font-bold text-[#073B70]">{isAr ? 'الميزانية التقديرية' : 'Budget'}</div>
                <p className="p-3 leading-6 whitespace-pre-line">{previewSheet.budgetSummary || '—'}</p>
              </div>
              <div className="border border-slate-300 rounded overflow-hidden">
                <div className="bg-[#EEF3F8] px-3 py-1.5 font-bold text-[#073B70]">{isAr ? 'السلامة والإسعافات الأولية' : 'Sécurité'}</div>
                <p className="p-3 leading-6 whitespace-pre-line">{previewSheet.safetyPlan || '—'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-6 text-center text-[12.5px] font-bold text-[#073B70]">
              <div className="border border-dashed border-slate-400 rounded-md p-4 min-h-[96px]">
                {isAr ? 'توقيع القائد المشرف على النشاط' : 'Signature du chef d’activité'}
              </div>
              <div className="border border-dashed border-slate-400 rounded-md p-4 min-h-[96px]">
                {isAr ? 'مصادقة وخاتم مندوب جمعة سحيم' : 'Validation & cachet du Délégué'}
              </div>
            </div>
          </div>
        )}
      </DocumentPreviewModal>

      {/* ================= PREVIEW MODAL: AUTHORITY NOTICE LETTER (A4 PORTRAIT) ================= */}
      <DocumentPreviewModal
        lang={lang}
        open={Boolean(previewNotice)}
        orientation="portrait"
        maxWidthClass="max-w-4xl"
        title={previewNotice ? (isAr ? `معاينة إخبار إلى السلطة — ${previewNotice.refNumber}` : `Aperçu avis — ${previewNotice.refNumber}`) : ''}
        subtitle={previewNotice?.recipientTitle}
        onClose={() => setPreviewNotice(null)}
        onPrint={() => window.print()}
        onDownloadPdf={() => previewNotice && runExport(() => exportOfficialDocumentA4Pdf(buildAuthorityNoticeImageSpec(previewNotice, lang)))}
        pdfBusy={exportBusy}
        onDownloadImage={() => previewNotice && runExport(async () => { await exportOfficialDocumentImage(buildAuthorityNoticeImageSpec(previewNotice, lang)); })}
        imageBusy={exportBusy}
        onDownloadWord={() =>
          previewNotice &&
          triggerFileDownload(
            `\uFEFF${buildAuthorityNoticeWordDoc(previewNotice, lang)}`,
            'application/msword;charset=utf-8;',
            `osn-authority-notice-${previewNotice.id}.doc`
          )
        }
      >
        {previewNotice && (
          <div className="space-y-6">
            <div className="border-b-2 border-[#073B70] pb-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src="/assets/aistudio/Meta_AI_scout_icon_1024x1024_20261221_193957_2ea74ca8.png" alt="OSN" className="w-14 h-14 object-contain" />
                <div>
                  <p className="font-[var(--font-display)] font-extrabold text-[15px] text-[#073B70]">
                    {isAr ? 'منظمة الكشاف الوطني' : 'Organisation Scout National'}
                  </p>
                  <p className="text-[12.5px] font-bold text-[#C4550B]">
                    {isAr ? 'مندوبية جمعة سحيم — إقليم آسفي' : 'Délégation de Jemaat Shaim — Safi'}
                  </p>
                </div>
              </div>
              <div className="text-end text-[12.5px] text-[#334155]">
                <p className="font-bold">{isAr ? `${previewNotice.city} في: ${previewNotice.issueDate}` : `${previewNotice.city}, le ${previewNotice.issueDate}`}</p>
                <p className="font-mono text-[#073B70] font-bold">{isAr ? `المرجع: ${previewNotice.refNumber}` : `Réf. : ${previewNotice.refNumber}`}</p>
              </div>
            </div>

            <div className="text-center py-2 space-y-1">
              <p className="text-[12px] font-bold text-[#52657A]">{isAr ? 'إلى السيد المحترم:' : 'À l’attention de :'}</p>
              <p className="font-[var(--font-display)] font-extrabold text-[18px] text-[#073B70]">{previewNotice.recipientTitle}</p>
              <p className="text-[13px] font-semibold text-[#52657A]">{previewNotice.recipientAddress}</p>
            </div>

            <div className="bg-[#F4F7FB] border-s-4 border-[#F47721] px-4 py-2.5 text-[14px] font-extrabold text-[#073B70]">
              {isAr ? `الموضوع: ${previewNotice.subject}` : `Objet : ${previewNotice.subject}`}
            </div>

            <div className="text-[14.5px] leading-[2] text-[#1E293B] whitespace-pre-line text-justify px-1">
              {buildAuthorityNoticeLetterBody(previewNotice, lang)}
            </div>

            <div className="grid grid-cols-2 gap-10 pt-10 text-center text-[13px] font-bold text-[#073B70]">
              <div className="space-y-12">
                <p>{isAr ? `القائد المسؤول: ${previewNotice.supervisorName}` : `Responsable : ${previewNotice.supervisorName}`}</p>
                <div className="border-t border-slate-400 mx-8" />
              </div>
              <div className="space-y-12">
                <p>{isAr ? `خاتم وإمضاء: ${previewNotice.delegateName}` : `Cachet et signature : ${previewNotice.delegateName}`}</p>
                <div className="border-t border-slate-400 mx-8" />
              </div>
            </div>
          </div>
        )}
      </DocumentPreviewModal>
    </div>
  );
}
