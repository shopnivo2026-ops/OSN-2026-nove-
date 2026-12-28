import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAdminCollection } from '../hooks/useAdminCollection';
import type { Language, RegistrationRecord } from '../types/scout';
import { stageDisplayName } from '../utils/adminAnalytics';
import {
  activityStatusLabel,
  activityTypeLabel,
  buildActivitiesWordDoc,
  buildCampParticipantsWordDoc,
  buildCsvDocument,
  buildExcelTableDocument,
  triggerFileDownload,
  type CampActivityItem,
} from '../utils/adminExports';
import {
  exportOfficialDocumentA4Pdf,
  exportOfficialDocumentImage,
  type OfficialImageDocumentSpec,
} from '../utils/adminImageExport';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { ScoutAlert } from './ScoutAlert';
import {
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  ImageFrameIcon,
  PencilIcon,
  PlusIcon,
  PrinterIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
  UsersIcon,
} from './ScoutIcons';

interface AdminCampsTabProps {
  lang: Language;
  registrations: RegistrationRecord[];
}

const LEGACY_CAMPS_STORAGE_KEY = 'osn_admin_camps_activities_v1';
const EMPTY_CAMPS: CampActivityItem[] = [];

export function AdminCampsTab({ lang, registrations }: AdminCampsTabProps) {
  const isAr = lang === 'ar';
  const {
    value: items,
    setValue: setItems,
    loading: loadingItems,
    error: saveError,
    clearError,
  } = useAdminCollection<CampActivityItem[]>('camps', EMPTY_CAMPS, {
    legacyStorageKey: LEGACY_CAMPS_STORAGE_KEY,
  });
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CampActivityItem['type']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CampActivityItem['status']>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editingItem, setEditingItem] = useState<CampActivityItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [schedulePreviewOpen, setSchedulePreviewOpen] = useState(false);
  const [participantsItem, setParticipantsItem] = useState<CampActivityItem | null>(null);
  const [participantPreviewItem, setParticipantPreviewItem] = useState<CampActivityItem | null>(null);
  const [participantSearch, setParticipantSearch] = useState('');
  const [imageBusy, setImageBusy] = useState(false);

  const [formState, setFormState] = useState({
    titleAr: '',
    type: 'camp' as CampActivityItem['type'],
    location: '',
    startDate: '2026-07-01',
    endDate: '2026-07-10',
    capacity: 60,
    feeMad: 100,
    status: 'planned' as CampActivityItem['status'],
    description: '',
  });

  const approvedMembers = useMemo(
    () => registrations.filter((r) => r.status === 'approved'),
    [registrations]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.titleAr.toLowerCase().includes(q) ||
        item.titleFr.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [items, search, typeFilter, statusFilter]);

  const showNotice = (text: string) => {
    setFeedback(text);
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormState({
      titleAr: '',
      type: 'camp',
      location: 'جمعة سحيم / إقليم آسفي',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      capacity: 60,
      feeMad: 100,
      status: 'planned',
      description: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (item: CampActivityItem) => {
    setEditingItem(item);
    setFormState({
      titleAr: item.titleAr,
      type: item.type,
      location: item.location,
      startDate: item.startDate,
      endDate: item.endDate,
      capacity: item.capacity,
      feeMad: item.feeMad,
      status: item.status,
      description: item.description,
    });
    setModalOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.titleAr.trim()) return;
    if (editingItem) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === editingItem.id
            ? {
                ...it,
                titleAr: formState.titleAr.trim(),
                titleFr: formState.titleAr.trim(),
                type: formState.type,
                location: formState.location.trim(),
                startDate: formState.startDate,
                endDate: formState.endDate,
                capacity: Math.max(1, Number(formState.capacity) || 1),
                feeMad: Math.max(0, Number(formState.feeMad) || 0),
                status: formState.status,
                description: formState.description.trim(),
              }
            : it
        )
      );
      showNotice(isAr ? 'تم تحديث بيانات البرنامج بنجاح.' : 'Programme mis à jour.');
    } else {
      const next: CampActivityItem = {
        id: `camp-${Date.now()}`,
        titleAr: formState.titleAr.trim(),
        titleFr: formState.titleAr.trim(),
        type: formState.type,
        location: formState.location.trim() || 'جمعة سحيم',
        startDate: formState.startDate,
        endDate: formState.endDate,
        capacity: Math.max(1, Number(formState.capacity) || 1),
        feeMad: Math.max(0, Number(formState.feeMad) || 0),
        status: formState.status,
        description: formState.description.trim() || 'نشاط كشفي وتربوي مبرمج.',
        participantCodes: [],
      };
      setItems((prev) => [next, ...prev]);
      showNotice(isAr ? 'تمت إضافة المخيم أو النشاط بنجاح.' : 'Programme ajouté.');
    }
    setModalOpen(false);
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    showNotice(isAr ? 'تم حذف البرنامج من اللائحة.' : 'Programme supprimé.');
  };

  const toggleParticipant = (campId: string, trackingCode: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== campId) return it;
        const exists = it.participantCodes.includes(trackingCode);
        const nextCodes = exists
          ? it.participantCodes.filter((c) => c !== trackingCode)
          : [...it.participantCodes, trackingCode];
        return { ...it, participantCodes: nextCodes };
      })
    );
    setParticipantsItem((curr) => {
      if (!curr || curr.id !== campId) return curr;
      const exists = curr.participantCodes.includes(trackingCode);
      return {
        ...curr,
        participantCodes: exists
          ? curr.participantCodes.filter((c) => c !== trackingCode)
          : [...curr.participantCodes, trackingCode],
      };
    });
  };

  const getCampMembers = (camp: CampActivityItem) => {
    const codeSet = new Set(camp.participantCodes);
    return registrations.filter((r) => codeSet.has(r.trackingCode));
  };

  const dateStamp = new Date().toISOString().slice(0, 10);

  const exportScheduleCsv = () => {
    const headers = isAr
      ? ['ر.ت', 'العنوان', 'النوع', 'المكان', 'البداية', 'النهاية', 'السعة', 'المشاركون', 'الرسوم (د.م)', 'الحالة']
      : ['N°', 'Titre', 'Type', 'Lieu', 'Début', 'Fin', 'Capacité', 'Inscrits', 'Frais', 'Statut'];
    const rows = filteredItems.map((c, i) => [
      i + 1,
      isAr ? c.titleAr : c.titleFr,
      activityTypeLabel(c.type, lang),
      c.location,
      c.startDate,
      c.endDate,
      c.capacity,
      c.participantCodes.length,
      c.feeMad,
      activityStatusLabel(c.status, lang),
    ]);
    triggerFileDownload(buildCsvDocument(headers, rows), 'text/csv;charset=utf-8;', `osn-activities-${dateStamp}.csv`);
  };

  const exportScheduleExcel = () => {
    const headers = isAr
      ? ['ر.ت', 'العنوان', 'النوع', 'المكان', 'الفترة', 'السعة', 'المشاركون', 'الرسوم (د.م)', 'الحالة']
      : ['N°', 'Titre', 'Type', 'Lieu', 'Période', 'Capacité', 'Inscrits', 'Frais', 'Statut'];
    const rows = filteredItems.map((c, i) => [
      i + 1,
      isAr ? c.titleAr : c.titleFr,
      activityTypeLabel(c.type, lang),
      c.location,
      `${c.startDate} → ${c.endDate}`,
      c.capacity,
      c.participantCodes.length,
      c.feeMad,
      activityStatusLabel(c.status, lang),
    ]);
    const xls = buildExcelTableDocument({
      lang,
      sheetName: 'OSN_Activities',
      title: isAr ? 'لائحة المخيمات الصيفية والرحلات والأنشطة الكشفية' : 'Liste des camps et activités',
      subtitle: isAr ? `إجمالي البرامج: ${filteredItems.length}` : `Total : ${filteredItems.length}`,
      headers,
      rows,
    });
    triggerFileDownload(`\uFEFF${xls}`, 'application/vnd.ms-excel;charset=utf-8;', `osn-activities-${dateStamp}.xls`);
  };

  const exportScheduleWord = () => {
    const doc = buildActivitiesWordDoc(filteredItems, lang, '2026');
    triggerFileDownload(`\uFEFF${doc}`, 'application/msword;charset=utf-8;', `osn-activities-${dateStamp}.doc`);
  };

  const exportCampParticipantsCsv = (camp: CampActivityItem) => {
    const members = getCampMembers(camp);
    const headers = isAr
      ? ['ر.ت', 'رمز التتبع', 'الاسم الكامل', 'الفوج', 'المرحلة', 'الهاتف', 'ولي الأمر', 'هاتف ولي الأمر']
      : ['N°', 'Code', 'Nom complet', 'Groupe', 'Branche', 'Téléphone', 'Tuteur', 'Tél. tuteur'];
    const rows = members.map((m, i) => [
      i + 1,
      m.trackingCode,
      m.fullName,
      m.troop,
      stageDisplayName(m.stage, lang),
      m.phone,
      m.guardianName || '',
      m.guardianPhone || '',
    ]);
    triggerFileDownload(buildCsvDocument(headers, rows), 'text/csv;charset=utf-8;', `osn-camp-participants-${camp.id}-${dateStamp}.csv`);
  };

  const exportCampParticipantsExcel = (camp: CampActivityItem) => {
    const members = getCampMembers(camp);
    const headers = isAr
      ? ['ر.ت', 'رمز التتبع', 'الاسم الكامل', 'الفوج', 'المرحلة', 'الهاتف', 'ولي الأمر', 'هاتف ولي الأمر']
      : ['N°', 'Code', 'Nom complet', 'Groupe', 'Branche', 'Téléphone', 'Tuteur', 'Tél. tuteur'];
    const rows = members.map((m, i) => [
      i + 1,
      m.trackingCode,
      m.fullName,
      m.troop,
      stageDisplayName(m.stage, lang),
      m.phone,
      m.guardianName || '',
      m.guardianPhone || '',
    ]);
    const xls = buildExcelTableDocument({
      lang,
      sheetName: 'Participants',
      title: isAr ? `لائحة المشاركين — ${camp.titleAr}` : `Participants — ${camp.titleFr}`,
      subtitle: `${camp.location} · ${camp.startDate} → ${camp.endDate}`,
      headers,
      rows,
    });
    triggerFileDownload(`\uFEFF${xls}`, 'application/vnd.ms-excel;charset=utf-8;', `osn-camp-participants-${camp.id}-${dateStamp}.xls`);
  };

  const exportCampParticipantsWord = (camp: CampActivityItem) => {
    const doc = buildCampParticipantsWordDoc(camp, getCampMembers(camp), lang);
    triggerFileDownload(`\uFEFF${doc}`, 'application/msword;charset=utf-8;', `osn-camp-participants-${camp.id}-${dateStamp}.doc`);
  };

  const buildScheduleSpec = (): OfficialImageDocumentSpec => {
    const headers = isAr
      ? ['#', 'العنوان', 'النوع', 'المكان', 'الفترة', 'المشاركون', 'الرسوم (د.م)', 'الحالة']
      : ['#', 'Titre', 'Type', 'Lieu', 'Période', 'Inscrits', 'Frais', 'Statut'];
    const rows = filteredItems.map((c, i) => [
      i + 1,
      isAr ? c.titleAr : c.titleFr,
      activityTypeLabel(c.type, lang),
      c.location,
      `${c.startDate} → ${c.endDate}`,
      `${c.participantCodes.length} / ${c.capacity}`,
      c.feeMad === 0 ? (isAr ? 'مجاني' : 'Gratuit') : c.feeMad,
      activityStatusLabel(c.status, lang),
    ]);
    const totalCapacity = filteredItems.reduce((s, c) => s + c.capacity, 0);
    const totalEnrolled = filteredItems.reduce((s, c) => s + c.participantCodes.length, 0);
    return {
      lang,
      filename: `osn-activities-${dateStamp}`,
      orientation: 'landscape',
      title: isAr
        ? 'برنامج ولائحة المخيمات الصيفية والرحلات والأنشطة الكشفية'
        : 'Programme des camps, excursions et activités',
      subtitle: isAr
        ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
        : 'Organisation Scout National — Jemaat Shaim',
      metaLine: isAr
        ? `عدد البرامج: ${filteredItems.length} · إجمالي المقاعد: ${totalCapacity} · المسجلون: ${totalEnrolled}`
        : `Programmes : ${filteredItems.length} · Capacité : ${totalCapacity} · Inscrits : ${totalEnrolled}`,
      metrics: [
        { label: isAr ? 'عدد البرامج' : 'Programmes', value: filteredItems.length, tone: 'navy' },
        { label: isAr ? 'إجمالي المقاعد' : 'Capacité', value: totalCapacity, tone: 'orange' },
        { label: isAr ? 'المشاركون المسجلون' : 'Inscrits', value: totalEnrolled, tone: 'emerald' },
      ],
      table: {
        headers,
        rows,
        colWeights: [0.45, 2.0, 1.0, 1.5, 1.45, 0.9, 0.9, 0.85],
      },
      signatures: isAr
        ? ['توقيع منسق الأنشطة والمخيمات', 'إمضاء وخاتم مندوب جمعة سحيم']
        : ['Signature du coordinateur', 'Cachet et signature du Délégué'],
    };
  };

  const handleDownloadSchedulePdf = async () => {
    if (filteredItems.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentA4Pdf(buildScheduleSpec());
    } finally {
      setImageBusy(false);
    }
  };

  const handleDownloadScheduleImage = async () => {
    if (filteredItems.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentImage(buildScheduleSpec());
    } finally {
      setImageBusy(false);
    }
  };

  const buildParticipantsSpec = (camp: CampActivityItem): OfficialImageDocumentSpec => {
    const members = getCampMembers(camp);
    const headers = isAr
      ? ['#', 'رمز التتبع', 'الاسم الكامل', 'الفوج', 'المرحلة', 'الهاتف', 'ولي الأمر', 'التوقيع']
      : ['#', 'Code', 'Nom complet', 'Groupe', 'Branche', 'Téléphone', 'Tuteur', 'Signature'];
    const rows = members.map((m, i) => [
      i + 1,
      m.trackingCode,
      m.fullName,
      m.troop,
      stageDisplayName(m.stage, lang),
      m.phone,
      m.guardianName || '—',
      '',
    ]);
    return {
      lang,
      filename: `osn-camp-participants-${camp.id}-${dateStamp}`,
      orientation: 'landscape',
      title: isAr
        ? `لائحة المشاركين — ${camp.titleAr}`
        : `Liste des participants — ${camp.titleFr}`,
      subtitle: `${camp.location} · ${camp.startDate} → ${camp.endDate}`,
      metaLine: isAr
        ? `النوع: ${activityTypeLabel(camp.type, lang)} · الواجب: ${camp.feeMad === 0 ? 'مجاني' : `${camp.feeMad} د.م`} · المسجلون: ${members.length} / ${camp.capacity}`
        : `Type : ${activityTypeLabel(camp.type, lang)} · Frais : ${camp.feeMad} MAD · Inscrits : ${members.length}/${camp.capacity}`,
      metrics: [
        { label: isAr ? 'المشاركون' : 'Inscrits', value: members.length, tone: 'emerald' },
        { label: isAr ? 'السعة القصوى' : 'Capacité', value: camp.capacity, tone: 'navy' },
        {
          label: isAr ? 'المقاعد المتبقية' : 'Places restantes',
          value: Math.max(0, camp.capacity - members.length),
          tone: 'orange',
        },
      ],
      table: {
        headers,
        rows:
          rows.length > 0
            ? rows
            : [[1, '—', isAr ? 'لم يتم تحديد مشاركين بعد' : 'Aucun participant', '—', '—', '—', '—', '']],
        colWeights: [0.45, 1.35, 1.9, 1.25, 1.0, 1.15, 1.2, 1.1],
      },
      signatures: isAr
        ? ['توقيع قائد النشاط / المخيم', 'إمضاء وخاتم مندوب جمعة سحيم']
        : ['Signature du chef de camp', 'Cachet et signature du Délégué'],
    };
  };

  const handleDownloadParticipantsPdf = async (camp: CampActivityItem) => {
    if (imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentA4Pdf(buildParticipantsSpec(camp));
    } finally {
      setImageBusy(false);
    }
  };

  const handleDownloadParticipantsImage = async (camp: CampActivityItem) => {
    if (imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentImage(buildParticipantsSpec(camp));
    } finally {
      setImageBusy(false);
    }
  };

  const filteredCandidates = useMemo(() => {
    const q = participantSearch.trim().toLowerCase();
    return approvedMembers.filter(
      (m) =>
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.trackingCode.toLowerCase().includes(q) ||
        m.troop.toLowerCase().includes(q)
    );
  }, [approvedMembers, participantSearch]);

  return (
    <div className="space-y-5">
      {/* Control & Export Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'ابحث باسم المخيم، الرحلة أو المكان...' : 'Rechercher un camp ou lieu...'}
              className="scout-input ps-9"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | CampActivityItem['type'])}
            className="scout-input w-auto min-w-[140px]"
          >
            <option value="all">{isAr ? 'كل الأنواع' : 'Tous types'}</option>
            <option value="camp">{isAr ? 'مخيمات صيفية' : 'Camps'}</option>
            <option value="trip">{isAr ? 'رحلات سياحية' : 'Excursions'}</option>
            <option value="activity">{isAr ? 'أنشطة كشفية' : 'Activités'}</option>
            <option value="training">{isAr ? 'دورات تكوينية' : 'Formations'}</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CampActivityItem['status'])}
            className="scout-input w-auto min-w-[130px]"
          >
            <option value="all">{isAr ? 'كل الحالات' : 'Tous statuts'}</option>
            <option value="active">{isAr ? 'جارٍ الآن' : 'En cours'}</option>
            <option value="planned">{isAr ? 'مُبرمج' : 'Planifié'}</option>
            <option value="completed">{isAr ? 'مُنجز' : 'Terminé'}</option>
          </select>
          <button
            type="button"
            onClick={openCreateModal}
            className="scout-btn scout-btn-primary min-h-[40px] px-4 text-[13px]"
          >
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إضافة برنامج' : 'Ajouter'}</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-[12.5px] font-bold text-[#52657A] tabular-nums">
            {isAr
              ? `عدد البرامج المعروضة: ${filteredItems.length} · إجمالي المقاعد: ${filteredItems.reduce((s, c) => s + c.capacity, 0)}`
              : `${filteredItems.length} programme(s) · Capacité totale : ${filteredItems.reduce((s, c) => s + c.capacity, 0)}`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSchedulePreviewOpen(true)}
              disabled={filteredItems.length === 0}
              className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12px]"
            >
              <EyeIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'معاينة لائحة الأنشطة' : 'Aperçu liste'}</span>
            </button>
            <button
              type="button"
              onClick={exportScheduleCsv}
              disabled={filteredItems.length === 0}
              className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12px]"
            >
              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={exportScheduleExcel}
              disabled={filteredItems.length === 0}
              className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[38px] px-3 text-[12px]"
            >
              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSchedulePdf}
              disabled={filteredItems.length === 0 || imageBusy}
              className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[38px] px-3 text-[12px]"
            >
              {imageBusy ? (
                <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadScheduleImage}
              disabled={filteredItems.length === 0 || imageBusy}
              className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[38px] px-3 text-[12px]"
            >
              {imageBusy ? (
                <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <ImageFrameIcon className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isAr ? 'صورة' : 'Image'}</span>
            </button>
            <button
              type="button"
              onClick={exportScheduleWord}
              disabled={filteredItems.length === 0}
              className="scout-btn scout-btn-navy min-h-[38px] px-3 text-[12px]"
            >
              <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Word</span>
            </button>
          </div>
        </div>
      </div>

      {saveError && (
        <ScoutAlert
          variant="error"
          onDismiss={clearError}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {isAr
            ? 'تعذر حفظ أو تحميل بيانات المخيمات من قاعدة البيانات.'
            : 'Erreur lors de la synchronisation des camps avec la base de données.'}
        </ScoutAlert>
      )}

      {feedback && (
        <ScoutAlert
          variant="success"
          onDismiss={() => setFeedback(null)}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {feedback}
        </ScoutAlert>
      )}

      {/* Program Cards Grid */}
      {loadingItems ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 flex items-center justify-center gap-2 text-[13.5px] font-bold text-[#073B70]">
          <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
          <span>{isAr ? 'جاري تحميل برامج المخيمات من قاعدة البيانات...' : 'Chargement...'}</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 text-center space-y-3">
          <p className="text-[14px] font-bold text-[#073B70]">
            {items.length === 0
              ? isAr
                ? 'لا توجد مخيمات أو رحلات مسجلة بعد.'
                : 'Aucun programme enregistré.'
              : isAr
              ? 'لا توجد مخيمات أو أنشطة مطابقة لخيارات البحث.'
              : 'Aucun programme trouvé.'}
          </p>
          <button type="button" onClick={openCreateModal} className="scout-btn scout-btn-primary">
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إنشاء أول برنامج' : 'Créer un programme'}</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[#073B70] text-white text-start">
                  <th className="px-3 py-3 font-extrabold text-center w-10 border-b border-[#062F5A]">
                    #
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'العنوان والوصف' : 'Intitulé'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'النوع' : 'Type'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'المكان' : 'Lieu'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الفترة' : 'Période'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'المشاركون / السعة' : 'Participants'}
                  </th>
                  <th className="px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الرسوم' : 'Frais'}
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
                {filteredItems.map((camp, idx) => {
                  const count = camp.participantCodes.length;
                  const fillPct = Math.min(
                    100,
                    camp.capacity > 0 ? Math.round((count / camp.capacity) * 100) : 0
                  );
                  const statusBadge =
                    camp.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : camp.status === 'completed'
                      ? 'bg-slate-100 text-slate-700 border-slate-200'
                      : 'bg-amber-50 text-[#C4550B] border-amber-200';

                  return (
                    <tr
                      key={camp.id}
                      className={`border-b border-[#E2E8F0] transition-colors ${
                        idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                      } hover:bg-[#EFF5FC]`}
                    >
                      <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[210px]">
                        <p className="font-extrabold text-[#073B70] leading-snug">
                          {isAr ? camp.titleAr : camp.titleFr}
                        </p>
                        {camp.description && (
                          <p className="text-[11px] text-[#52657A] line-clamp-1 mt-0.5">
                            {camp.description}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-[#073B70] border-e border-[#E2E8F0] whitespace-nowrap">
                        {activityTypeLabel(camp.type, lang)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#243B53] border-e border-[#E2E8F0] whitespace-nowrap">
                        {camp.location}
                      </td>
                      <td className="px-3 py-2.5 font-[var(--font-mono)] text-[11.5px] font-bold text-[#073B70] border-e border-[#E2E8F0] whitespace-nowrap">
                        <span dir="ltr">
                          {camp.startDate} → {camp.endDate}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[130px]">
                        <div className="space-y-1 tabular-nums">
                          <span className="text-[11.5px] font-extrabold text-[#073B70]">
                            {count} / {camp.capacity} ({fillPct}%)
                          </span>
                          <div className="h-1.5 rounded-full bg-[#E5ECF4] overflow-hidden">
                            <div
                              className="h-full bg-[#073B70] rounded-full"
                              style={{ width: `${fillPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-[#C4550B] tabular-nums border-e border-[#E2E8F0] whitespace-nowrap">
                        {camp.feeMad === 0
                          ? isAr
                            ? 'مجاني'
                            : 'Gratuit'
                          : `${camp.feeMad} ${isAr ? 'د.م' : 'MAD'}`}
                      </td>
                      <td className="px-3 py-2.5 text-center border-e border-[#E2E8F0] whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusBadge}`}>
                          {activityStatusLabel(camp.status, lang)}
                        </span>
                      </td>
                      <td className="no-print px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setParticipantSearch('');
                              setParticipantsItem(camp);
                            }}
                            title={isAr ? 'إدارة المشاركين' : 'Participants'}
                            className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[11.5px]"
                          >
                            <UsersIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{isAr ? 'المشاركون' : 'Membres'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setParticipantPreviewItem(camp)}
                            title={isAr ? 'لائحة المشاركين' : 'Liste'}
                            className="scout-btn scout-btn-navy min-h-[32px] px-2.5 text-[11.5px]"
                          >
                            <PrinterIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{isAr ? 'اللائحة' : 'Liste'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(camp)}
                            aria-label={isAr ? 'تعديل البرنامج' : 'Modifier'}
                            className="w-8 h-8 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                          >
                            <PencilIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(camp.id)}
                            aria-label={isAr ? 'حذف البرنامج' : 'Supprimer'}
                            className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
          <div className="scout-modal-panel bg-white border border-[var(--scout-border)] rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--scout-border-subtle)] pb-3">
              <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                {editingItem
                  ? isAr
                    ? 'تعديل بيانات البرنامج'
                    : 'Modifier le programme'
                  : isAr
                  ? 'إضافة مخيم أو رحلة أو نشاط'
                  : 'Nouveau camp ou activité'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-md text-[#52657A] hover:bg-[#F3F6FA] flex items-center justify-center cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveItem} className="space-y-3.5">
              <div>
                <label className="scout-label">{isAr ? 'عنوان المخيم / الرحلة / النشاط' : 'Titre'}</label>
                <input
                  type="text"
                  required
                  value={formState.titleAr}
                  onChange={(e) => setFormState((s) => ({ ...s, titleAr: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="scout-label">{isAr ? 'النوع' : 'Type'}</label>
                  <select
                    value={formState.type}
                    onChange={(e) => setFormState((s) => ({ ...s, type: e.target.value as CampActivityItem['type'] }))}
                    className="scout-input"
                  >
                    <option value="camp">{isAr ? 'مخيم صيفي' : 'Camp'}</option>
                    <option value="trip">{isAr ? 'رحلة سياحية' : 'Excursion'}</option>
                    <option value="activity">{isAr ? 'نشاط كشفي' : 'Activité'}</option>
                    <option value="training">{isAr ? 'دورة تكوينية' : 'Formation'}</option>
                  </select>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'الحالة' : 'Statut'}</label>
                  <select
                    value={formState.status}
                    onChange={(e) => setFormState((s) => ({ ...s, status: e.target.value as CampActivityItem['status'] }))}
                    className="scout-input"
                  >
                    <option value="planned">{isAr ? 'مُبرمج' : 'Planifié'}</option>
                    <option value="active">{isAr ? 'جارٍ الآن' : 'En cours'}</option>
                    <option value="completed">{isAr ? 'مُنجز' : 'Terminé'}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="scout-label">{isAr ? 'تاريخ البداية' : 'Début'}</label>
                  <input
                    type="date"
                    value={formState.startDate}
                    onChange={(e) => setFormState((s) => ({ ...s, startDate: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'تاريخ النهاية' : 'Fin'}</label>
                  <input
                    type="date"
                    value={formState.endDate}
                    onChange={(e) => setFormState((s) => ({ ...s, endDate: e.target.value }))}
                    className="scout-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="scout-label">{isAr ? 'الطاقة الاستيعابية' : 'Capacité'}</label>
                  <input
                    type="number"
                    min={1}
                    value={formState.capacity}
                    onChange={(e) => setFormState((s) => ({ ...s, capacity: Number(e.target.value) }))}
                    className="scout-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'الرسوم (د.م)' : 'Frais (MAD)'}</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.feeMad}
                    onChange={(e) => setFormState((s) => ({ ...s, feeMad: Number(e.target.value) }))}
                    className="scout-input tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="scout-label">{isAr ? 'المكان' : 'Lieu'}</label>
                <input
                  type="text"
                  value={formState.location}
                  onChange={(e) => setFormState((s) => ({ ...s, location: e.target.value }))}
                  className="scout-input"
                />
              </div>
              <div>
                <label className="scout-label">{isAr ? 'وصف مختصر' : 'Description'}</label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                  className="scout-input py-2"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
                <button type="button" onClick={() => setModalOpen(false)} className="scout-btn scout-btn-outline">
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button type="submit" className="scout-btn scout-btn-navy">
                  {isAr ? 'حفظ البرنامج' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      {/* Assign Participants Modal */}
      {participantsItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
          <div className="scout-modal-panel bg-white border border-[var(--scout-border)] rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[88dvh] flex flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
              <div>
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {isAr ? `اختيار المشاركين — ${participantsItem.titleAr}` : `Participants — ${participantsItem.titleFr}`}
                </h3>
                <p className="text-[12px] text-[#52657A] tabular-nums mt-0.5">
                  {isAr
                    ? `تم تحديد ${participantsItem.participantCodes.length} من أصل ${participantsItem.capacity} مقعد`
                    : `${participantsItem.participantCodes.length} / ${participantsItem.capacity} inscrit(s)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setParticipantsItem(null)}
                className="w-8 h-8 rounded-md text-[#52657A] hover:bg-[#F3F6FA] flex items-center justify-center cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={participantSearch}
                onChange={(e) => setParticipantSearch(e.target.value)}
                placeholder={isAr ? 'ابحث في المنخرطين المقبولين...' : 'Rechercher un membre approuvé...'}
                className="scout-input ps-9"
              />
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-[var(--scout-border-subtle)] border border-[var(--scout-border)] rounded-lg">
              {filteredCandidates.length === 0 ? (
                <p className="p-8 text-center text-[13px] text-[#52657A]">
                  {isAr ? 'لا يوجد منخرطون مقبولون مطابقون حالياً.' : 'Aucun membre approuvé disponible.'}
                </p>
              ) : (
                filteredCandidates.map((m) => {
                  const checked = participantsItem.participantCodes.includes(m.trackingCode);
                  return (
                    <label
                      key={m.trackingCode}
                      className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        checked ? 'bg-[#F0F6FC]' : 'hover:bg-[#FAFBFD]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(participantsItem.id, m.trackingCode)}
                          className="accent-[#F47721] w-4 h-4 shrink-0 cursor-pointer"
                        />
                        <span className="min-w-0">
                          <span className="block font-bold text-[13px] text-[#073B70] truncate">
                            {m.fullName}
                          </span>
                          <span className="block text-[11.5px] text-[#52657A] truncate">
                            {m.troop} · {stageDisplayName(m.stage, lang)}
                          </span>
                        </span>
                      </span>
                      <span className="font-mono text-[11.5px] text-[#52657A] shrink-0" dir="ltr">
                        {m.trackingCode}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setParticipantPreviewItem(participantsItem);
                  setParticipantsItem(null);
                }}
                className="scout-btn scout-btn-outline"
              >
                <EyeIcon className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'معاينة وتحميل اللائحة' : 'Aperçu & export'}</span>
              </button>
              <button type="button" onClick={() => setParticipantsItem(null)} className="scout-btn scout-btn-navy">
                {isAr ? 'إتمام' : 'Terminer'}
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Schedule A4 Preview Modal */}
      <DocumentPreviewModal
        lang={lang}
        open={schedulePreviewOpen}
        orientation="landscape"
        title={isAr ? 'معاينة لائحة المخيمات والرحلات والأنشطة' : 'Aperçu du programme des camps et activités'}
        subtitle={`${filteredItems.length} ${isAr ? 'برنامج' : 'programme(s)'}`}
        onClose={() => setSchedulePreviewOpen(false)}
        onPrint={() => window.print()}
        onDownloadPdf={handleDownloadSchedulePdf}
        pdfBusy={imageBusy}
        onDownloadImage={handleDownloadScheduleImage}
        imageBusy={imageBusy}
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
                  {isAr ? 'برنامج ولائحة المخيمات الصيفية والرحلات والأنشطة' : 'Programme des camps, excursions et activités'}
                </h2>
              </div>
            </div>
            <p className="text-[12px] text-[#52657A] tabular-nums">
              {new Date().toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}
            </p>
          </div>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[#073B70] text-white">
                <th className="border border-[#073B70] px-2.5 py-2 text-center">#</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'العنوان' : 'Titre'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-center">{isAr ? 'النوع' : 'Type'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'المكان' : 'Lieu'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-center">{isAr ? 'الفترة' : 'Période'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-center">{isAr ? 'المشاركون' : 'Inscrits'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-center">{isAr ? 'الرسوم' : 'Frais'}</th>
                <th className="border border-[#073B70] px-2.5 py-2 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((c, idx) => (
                <tr key={c.id} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                  <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums font-bold">{idx + 1}</td>
                  <td className="border border-slate-300 px-2.5 py-2 font-bold text-[#073B70]">{isAr ? c.titleAr : c.titleFr}</td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center">{activityTypeLabel(c.type, lang)}</td>
                  <td className="border border-slate-300 px-2.5 py-2">{c.location}</td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums" dir="ltr">{c.startDate} → {c.endDate}</td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums">{c.participantCodes.length} / {c.capacity}</td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums">{c.feeMad} {isAr ? 'د.م' : 'MAD'}</td>
                  <td className="border border-slate-300 px-2.5 py-2 text-center font-bold">{activityStatusLabel(c.status, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocumentPreviewModal>

      {/* Per-Camp Participants Preview Modal */}
      {participantPreviewItem && (
        <DocumentPreviewModal
          lang={lang}
          open={Boolean(participantPreviewItem)}
          orientation="landscape"
          title={
            isAr
              ? `لائحة المشاركين — ${participantPreviewItem.titleAr}`
              : `Participants — ${participantPreviewItem.titleFr}`
          }
          subtitle={`${participantPreviewItem.location} · ${participantPreviewItem.startDate} → ${participantPreviewItem.endDate}`}
          onClose={() => setParticipantPreviewItem(null)}
          onPrint={() => window.print()}
          onDownloadPdf={() => handleDownloadParticipantsPdf(participantPreviewItem)}
          pdfBusy={imageBusy}
          onDownloadImage={() => handleDownloadParticipantsImage(participantPreviewItem)}
          imageBusy={imageBusy}
          onDownloadWord={() => exportCampParticipantsWord(participantPreviewItem)}
          onDownloadExcel={() => exportCampParticipantsExcel(participantPreviewItem)}
          onDownloadCsv={() => exportCampParticipantsCsv(participantPreviewItem)}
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
                    {isAr ? `لائحة المشاركين: ${participantPreviewItem.titleAr}` : `Participants : ${participantPreviewItem.titleFr}`}
                  </h2>
                </div>
              </div>
              <p className="text-[12px] text-[#52657A] tabular-nums">
                {getCampMembers(participantPreviewItem).length} / {participantPreviewItem.capacity}
              </p>
            </div>
            {getCampMembers(participantPreviewItem).length === 0 ? (
              <p className="py-10 text-center text-[13.5px] text-[#52657A]">
                {isAr ? 'لم يتم تحديد مشاركين لهذا البرنامج بعد. استخدم زر "إدارة المشاركين" لإضافتهم.' : 'Aucun participant sélectionné.'}
              </p>
            ) : (
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#073B70] text-white">
                    <th className="border border-[#073B70] px-2.5 py-2 text-center">#</th>
                    <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'الرمز' : 'Code'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'الاسم الكامل' : 'Nom complet'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'الفوج' : 'Groupe'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'المرحلة' : 'Branche'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2 text-center">{isAr ? 'الهاتف' : 'Téléphone'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2 text-start">{isAr ? 'ولي الأمر' : 'Tuteur'}</th>
                    <th className="border border-[#073B70] px-2.5 py-2 text-center min-w-[90px]">{isAr ? 'التوقيع' : 'Signature'}</th>
                  </tr>
                </thead>
                <tbody>
                  {getCampMembers(participantPreviewItem).map((m, i) => (
                    <tr key={m.trackingCode} className={i % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                      <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums font-bold">{i + 1}</td>
                      <td className="border border-slate-300 px-2.5 py-2 font-mono text-[11px]" dir="ltr">{m.trackingCode}</td>
                      <td className="border border-slate-300 px-2.5 py-2 font-bold text-[#073B70]">{m.fullName}</td>
                      <td className="border border-slate-300 px-2.5 py-2">{m.troop}</td>
                      <td className="border border-slate-300 px-2.5 py-2">{stageDisplayName(m.stage, lang)}</td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono text-[11px]" dir="ltr">{m.phone}</td>
                      <td className="border border-slate-300 px-2.5 py-2">{m.guardianName || '—'}</td>
                      <td className="border border-slate-300 px-2.5 py-3" />
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </DocumentPreviewModal>
      )}
    </div>
  );
}
