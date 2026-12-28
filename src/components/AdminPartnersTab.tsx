import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAdminCollection } from '../hooks/useAdminCollection';
import type { Language } from '../types/scout';
import {
  buildPartnersDirectoryImageSpec,
  buildPartnershipLetterBody,
  buildPartnershipLetterImageSpec,
  buildPartnershipLetterWordDoc,
  buildPartnersWordDoc,
  partnerEntityLabel,
  partnerStatusLabel,
  partnerSupportLabel,
  type PartnerCompanyRecord,
  type PartnerEntityType,
  type PartnerStatus,
  type PartnerSupportType,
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
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { ScoutAlert } from './ScoutAlert';
import {
  BuildingIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  ImageFrameIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
} from './ScoutIcons';

interface AdminPartnersTabProps {
  lang: Language;
  seasonYear?: string;
}

const LEGACY_PARTNERS_KEY = 'osn_admin_partners_companies_v1';
const EMPTY_PARTNERS: PartnerCompanyRecord[] = [];

function partnerStatusClasses(status: PartnerStatus): string {
  switch (status) {
    case 'active':
    case 'renewed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'contacted':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'proposed':
    default:
      return 'bg-[#EBF2FA] text-[#073B70] border-[#C5D9EE]';
  }
}

export function AdminPartnersTab({ lang, seasonYear = '2026' }: AdminPartnersTabProps) {
  const isAr = lang === 'ar';
  const {
    value: partners,
    setValue: setPartners,
    loading: loadingPartners,
    error: saveError,
    clearError,
  } = useAdminCollection<PartnerCompanyRecord[]>('partners', EMPTY_PARTNERS, {
    legacyStorageKey: LEGACY_PARTNERS_KEY,
  });
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState<'all' | PartnerEntityType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PartnerStatus>('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PartnerCompanyRecord | null>(null);
  const [form, setForm] = useState<Omit<PartnerCompanyRecord, 'id'>>({
    name: '',
    entityType: 'company',
    sector: '',
    contactPerson: '',
    phone: '',
    email: '',
    city: 'جمعة سحيم',
    supportType: 'financial',
    estimatedAmountMad: 0,
    status: 'proposed',
    notes: '',
  });

  const [directoryPreviewOpen, setDirectoryPreviewOpen] = useState(false);
  const [letterPartner, setLetterPartner] = useState<PartnerCompanyRecord | null>(null);
  const [letterProgramTitle, setLetterProgramTitle] = useState(
    isAr
      ? `البرنامج السنوي والمخيم الصيفي الكشفي ${seasonYear}`
      : `Programme annuel et camp d’été scout ${seasonYear}`
  );
  const [letterDate, setLetterDate] = useState(new Date().toISOString().slice(0, 10));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (entityFilter !== 'all' && p.entityType !== entityFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sector.toLowerCase().includes(q) ||
        p.contactPerson.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q)
      );
    });
  }, [partners, search, entityFilter, statusFilter]);

  const isEmptyState = !loadingPartners && filtered.length === 0;

  const summary = useMemo(() => {
    const active = partners.filter((p) => p.status === 'active' || p.status === 'renewed').length;
    const companies = partners.filter((p) => p.entityType === 'company').length;
    const estimated = partners.reduce((s, p) => s + (Number(p.estimatedAmountMad) || 0), 0);
    return { total: partners.length, active, companies, estimated };
  }, [partners]);

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      entityType: 'company',
      sector: '',
      contactPerson: '',
      phone: '',
      email: '',
      city: 'جمعة سحيم',
      supportType: 'financial',
      estimatedAmountMad: 0,
      status: 'proposed',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: PartnerCompanyRecord) => {
    setEditing(p);
    setForm({
      name: p.name,
      entityType: p.entityType,
      sector: p.sector,
      contactPerson: p.contactPerson,
      phone: p.phone,
      email: p.email,
      city: p.city,
      supportType: p.supportType,
      estimatedAmountMad: p.estimatedAmountMad,
      status: p.status,
      notes: p.notes,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editing) {
      setPartners((prev) =>
        prev.map((p) =>
          p.id === editing.id
            ? {
                ...p,
                ...form,
                name: form.name.trim(),
                estimatedAmountMad: Math.max(0, Number(form.estimatedAmountMad) || 0),
              }
            : p
        )
      );
      notify(isAr ? 'تم تحديث بيانات الشركة / الشريك بنجاح.' : 'Partenaire mis à jour.');
    } else {
      const next: PartnerCompanyRecord = {
        id: `ptr-${Date.now()}`,
        ...form,
        name: form.name.trim(),
        estimatedAmountMad: Math.max(0, Number(form.estimatedAmountMad) || 0),
      };
      setPartners((prev) => [next, ...prev]);
      notify(isAr ? 'تمت إضافة الشركة / الشريك إلى الدليل.' : 'Partenaire ajouté.');
    }
    setModalOpen(false);
  };

  const dateStamp = new Date().toISOString().slice(0, 10);

  const exportCsv = () => {
    const headers = isAr
      ? ['#', 'الاسم', 'الصنف', 'القطاع', 'المخاطَب', 'الهاتف', 'البريد', 'المدينة', 'نوع الدعم', 'المبلغ التقديري', 'الحالة']
      : ['#', 'Nom', 'Type', 'Secteur', 'Contact', 'Tél.', 'Email', 'Ville', 'Soutien', 'Montant', 'Statut'];
    const rows = filtered.map((p, i) => [
      i + 1,
      p.name,
      partnerEntityLabel(p.entityType, lang),
      p.sector,
      p.contactPerson,
      p.phone,
      p.email,
      p.city,
      partnerSupportLabel(p.supportType, lang),
      p.estimatedAmountMad,
      partnerStatusLabel(p.status, lang),
    ]);
    triggerFileDownload(buildCsvDocument(headers, rows), 'text/csv;charset=utf-8;', `osn-partners-${dateStamp}.csv`);
  };

  const exportExcel = () => {
    const headers = isAr
      ? ['#', 'الشركة / المؤسسة', 'الصنف', 'القطاع', 'المخاطَب', 'الهاتف', 'المدينة', 'نوع الدعم', 'القيمة (د.م)', 'الحالة']
      : ['#', 'Entreprise / Institution', 'Type', 'Secteur', 'Contact', 'Tél.', 'Ville', 'Soutien', 'Montant (MAD)', 'Statut'];
    const rows = filtered.map((p, i) => [
      i + 1,
      p.name,
      partnerEntityLabel(p.entityType, lang),
      p.sector,
      p.contactPerson,
      p.phone,
      p.city,
      partnerSupportLabel(p.supportType, lang),
      p.estimatedAmountMad,
      partnerStatusLabel(p.status, lang),
    ]);
    const xls = buildExcelTableDocument({
      lang,
      sheetName: 'Partners',
      title: isAr ? 'دليل الشركات والمؤسسات والشركاء الداعمين' : 'Annuaire des partenaires et entreprises',
      subtitle: isAr ? `إجمالي الجهات: ${filtered.length}` : `Total : ${filtered.length}`,
      headers,
      rows,
    });
    triggerFileDownload(`\uFEFF${xls}`, 'application/vnd.ms-excel;charset=utf-8;', `osn-partners-${dateStamp}.xls`);
  };

  const exportWord = () => {
    triggerFileDownload(
      `\uFEFF${buildPartnersWordDoc(filtered, lang)}`,
      'application/msword;charset=utf-8;',
      `osn-partners-${dateStamp}.doc`
    );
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

  return (
    <div className="space-y-5">
      {/* KPI Metrics Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] grid grid-cols-4 divide-x divide-x-reverse divide-[var(--scout-border-subtle)] overflow-hidden">
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">{isAr ? 'مجموع الجهات' : 'Total entités'}</span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] tabular-nums">{summary.total}</span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">{isAr ? 'شركات خاصة' : 'Entreprises'}</span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-[#C4550B] tabular-nums">{summary.companies}</span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">{isAr ? 'شركاء فعليون' : 'Actifs'}</span>
          <span className="font-[var(--font-display)] font-black text-[22px] text-emerald-700 tabular-nums">{summary.active}</span>
        </div>
        <div className="px-4 py-3.5 flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#52657A]">{isAr ? 'تقدير الدعم (د.م)' : 'Estimé (MAD)'}</span>
          <span className="font-[var(--font-display)] font-black text-[20px] text-[#073B70] tabular-nums">{summary.estimated.toLocaleString('en-US')}</span>
        </div>
      </div>

      {/* Controls & Export Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 space-y-3">
        <div className="grid grid-cols-[1fr_185px_165px_auto] gap-2.5 items-center">
          <div className="relative">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'ابحث باسم الشركة، المؤسسة، القطاع أو المدينة...' : 'Rechercher un partenaire...'}
              className="scout-input ps-9"
            />
          </div>
          <select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value as 'all' | PartnerEntityType)} className="scout-input">
            <option value="all">{isAr ? 'كل الأصناف' : 'Toutes catégories'}</option>
            <option value="company">{isAr ? 'شركات خاصة / داعمون' : 'Entreprises'}</option>
            <option value="public_institution">{isAr ? 'مؤسسات عمومية' : 'Institutions'}</option>
            <option value="commune">{isAr ? 'جماعات ترابية' : 'Collectivités'}</option>
            <option value="association">{isAr ? 'جمعيات شريكة' : 'Associations'}</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | PartnerStatus)} className="scout-input">
            <option value="all">{isAr ? 'كل الحالات' : 'Tous statuts'}</option>
            <option value="proposed">{isAr ? 'مقترح' : 'Proposé'}</option>
            <option value="contacted">{isAr ? 'قيد التواصل' : 'Contacté'}</option>
            <option value="active">{isAr ? 'شريك فعلي' : 'Actif'}</option>
            <option value="renewed">{isAr ? 'شراكة مجددة' : 'Renouvelé'}</option>
          </select>
          <button type="button" onClick={openCreate} className="scout-btn scout-btn-primary min-h-[42px] px-4 text-[13px]">
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إضافة شركة / شريك' : 'Ajouter'}</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] font-bold text-[#52657A] tabular-nums">
            {isAr ? `عرض ${filtered.length} من أصل ${partners.length} جهة` : `${filtered.length} / ${partners.length} entité(s)`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setDirectoryPreviewOpen(true)} disabled={filtered.length === 0} className="scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px]">
              <EyeIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'معاينة الدليل' : 'Aperçu'}</span>
            </button>
            <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px]">
              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>CSV</span>
            </button>
            <button type="button" onClick={exportExcel} disabled={filtered.length === 0} className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[36px] px-3 text-[12px]">
              <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              disabled={filtered.length === 0 || exportBusy}
              onClick={() => runExport(() => exportOfficialDocumentA4Pdf(buildPartnersDirectoryImageSpec(filtered, lang)))}
              className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[36px] px-3 text-[12px]"
            >
              {exportBusy ? <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" /> : <DownloadIcon className="w-3.5 h-3.5 shrink-0" />}
              <span>PDF</span>
            </button>
            <button
              type="button"
              disabled={filtered.length === 0 || exportBusy}
              onClick={() => runExport(async () => { await exportOfficialDocumentImage(buildPartnersDirectoryImageSpec(filtered, lang)); })}
              className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[36px] px-3 text-[12px]"
            >
              <ImageFrameIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'صورة' : 'Image'}</span>
            </button>
            <button type="button" onClick={exportWord} disabled={filtered.length === 0} className="scout-btn scout-btn-navy min-h-[36px] px-3 text-[12px]">
              <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Word</span>
            </button>
          </div>
        </div>
      </div>

      {saveError && (
        <ScoutAlert variant="error" onDismiss={clearError} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
          {isAr
            ? 'تعذر حفظ أو تحميل بيانات الشركات والشركاء من قاعدة البيانات.'
            : 'Erreur lors de la synchronisation des partenaires avec la base de données.'}
        </ScoutAlert>
      )}

      {feedback && (
        <ScoutAlert variant="success" onDismiss={() => setFeedback(null)} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
          {feedback}
        </ScoutAlert>
      )}

      {/* Partners Cards Grid */}
      {loadingPartners ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 flex items-center justify-center gap-2 text-[13.5px] font-bold text-[#073B70]">
          <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
          <span>{isAr ? 'جاري تحميل دليل الشركاء من قاعدة البيانات...' : 'Chargement...'}</span>
        </div>
      ) : isEmptyState ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 text-center space-y-3">
          <p className="text-[14px] font-bold text-[#073B70]">
            {partners.length === 0
              ? isAr
                ? 'لا توجد شركات أو شركاء مسجلون بعد.'
                : 'Aucun partenaire enregistré.'
              : isAr
              ? 'لا توجد شركات أو شركاء مطابقون للبحث.'
              : 'Aucun partenaire trouvé.'}
          </p>
          <button type="button" onClick={openCreate} className="scout-btn scout-btn-primary">
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إضافة أول شركة أو شريك' : 'Ajouter'}</span>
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
                    {isAr ? 'الشركة / المؤسسة' : 'Entreprise / Organisme'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الصنف' : 'Catégorie'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'القطاع والمدينة' : 'Secteur & ville'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'المخاطَب والاتصال' : 'Contact'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'نوع الدعم / القيمة' : 'Soutien / montant'}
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
                {filtered.map((p, idx) => (
                  <tr
                    key={p.id}
                    className={`border-b border-[#E2E8F0] transition-colors ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                    } hover:bg-[#EFF5FC]`}
                  >
                    <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[190px]">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-md bg-[#EBF2FA] border border-[#C5D9EE] text-[#073B70] inline-flex items-center justify-center shrink-0">
                          <BuildingIcon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#073B70] leading-snug">{p.name}</p>
                          {p.notes && (
                            <p className="text-[11px] text-[#64748B] line-clamp-1">{p.notes}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md border border-[#C5D9EE] bg-[#F0F6FC] text-[#073B70] text-[11px] font-bold">
                        {partnerEntityLabel(p.entityType, lang)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                      <p className="font-bold text-[#243B53]">{p.sector || '—'}</p>
                      <p className="text-[11.5px] text-[#52657A]">{p.city}</p>
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                      <p className="font-bold text-[#073B70]">{p.contactPerson || '—'}</p>
                      {(p.phone || p.email) && (
                        <p className="text-[11px] text-[#52657A] font-[var(--font-mono)]" dir="ltr">
                          {[p.phone, p.email].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                      <span className="font-bold text-[#C4550B]">
                        {partnerSupportLabel(p.supportType, lang)}
                      </span>
                      {p.estimatedAmountMad > 0 && (
                        <span className="block text-[11.5px] font-extrabold text-[#073B70] tabular-nums">
                          {p.estimatedAmountMad.toLocaleString('en-US')} {isAr ? 'د.م' : 'MAD'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center border-e border-[#E2E8F0] whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${partnerStatusClasses(p.status)}`}>
                        {partnerStatusLabel(p.status, lang)}
                      </span>
                    </td>
                    <td className="no-print px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setLetterPartner(p)}
                          title={isAr ? 'تحرير طلب شراكة / دعم' : 'Demande de partenariat'}
                          className="scout-btn scout-btn-navy min-h-[32px] px-2.5 text-[11.5px]"
                        >
                          <FileTextIcon className="w-3.5 h-3.5 text-[#FDBA74] shrink-0" />
                          <span>{isAr ? 'طلب شراكة' : 'Courrier'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={isAr ? 'تعديل' : 'Modifier'}
                          className="w-8 h-8 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                        >
                          <PencilIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPartners((prev) => prev.filter((x) => x.id !== p.id));
                            notify(isAr ? 'تم حذف الجهة من الدليل.' : 'Partenaire supprimé.');
                          }}
                          aria-label={isAr ? 'حذف' : 'Supprimer'}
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

      {/* Add / Edit Partner Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
            <div className="scout-modal-panel scout-admin-workspace bg-white border border-[var(--scout-border)] rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                <h3 className="font-[var(--font-display)] font-extrabold text-[18px] text-[#073B70]">
                  {editing ? (isAr ? 'تعديل بيانات الشركة / الشريك' : 'Modifier le partenaire') : isAr ? 'إضافة شركة أو مؤسسة شريكة' : 'Nouvelle entreprise / partenaire'}
                </h3>
                <button type="button" onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-md text-[#52657A] hover:bg-[#F3F6FA] flex items-center justify-center cursor-pointer">
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'هوية الشركة أو المؤسسة' : 'Identité'}</p>
                  <div>
                    <label className="scout-label">{isAr ? 'اسم الشركة / المؤسسة *' : 'Raison sociale *'}</label>
                    <input type="text" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="scout-input" />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'الصنف' : 'Catégorie'}</label>
                      <select value={form.entityType} onChange={(e) => setForm((f) => ({ ...f, entityType: e.target.value as PartnerEntityType }))} className="scout-input">
                        <option value="company">{isAr ? 'شركة خاصة / داعم' : 'Entreprise'}</option>
                        <option value="public_institution">{isAr ? 'مؤسسة عمومية' : 'Institution'}</option>
                        <option value="commune">{isAr ? 'جماعة ترابية' : 'Collectivité'}</option>
                        <option value="association">{isAr ? 'جمعية شريكة' : 'Association'}</option>
                      </select>
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'القطاع / المجال' : 'Secteur'}</label>
                      <input type="text" value={form.sector} onChange={(e) => setForm((f) => ({ ...f, sector: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'المدينة' : 'Ville'}</label>
                      <input type="text" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} className="scout-input" />
                    </div>
                  </div>
                </div>

                <div className="scout-admin-field-group space-y-3">
                  <p className="scout-admin-field-group-title">{isAr ? 'التواصل وتفاصيل الشراكة' : 'Contact & soutien'}</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'الشخص المخاطَب' : 'Contact'}</label>
                      <input type="text" value={form.contactPerson} onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))} className="scout-input" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'الهاتف' : 'Téléphone'}</label>
                      <input type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className="scout-input text-left" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'البريد الإلكتروني' : 'Email'}</label>
                      <input type="email" dir="ltr" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="scout-input text-left" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="scout-label">{isAr ? 'نوع الدعم' : 'Type de soutien'}</label>
                      <select value={form.supportType} onChange={(e) => setForm((f) => ({ ...f, supportType: e.target.value as PartnerSupportType }))} className="scout-input">
                        <option value="financial">{isAr ? 'دعم مالي' : 'Financier'}</option>
                        <option value="logistics">{isAr ? 'دعم لوجستي ونقل' : 'Logistique'}</option>
                        <option value="material">{isAr ? 'دعم عيني وعتاد' : 'Matériel'}</option>
                        <option value="coaching">{isAr ? 'تأطير وتكوين' : 'Encadrement'}</option>
                        <option value="media">{isAr ? 'مواكبة إعلامية' : 'Médias'}</option>
                      </select>
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'القيمة التقديرية (د.م)' : 'Estimation (MAD)'}</label>
                      <input type="number" min={0} value={form.estimatedAmountMad} onChange={(e) => setForm((f) => ({ ...f, estimatedAmountMad: Number(e.target.value) }))} className="scout-input tabular-nums" />
                    </div>
                    <div>
                      <label className="scout-label">{isAr ? 'حالة الشراكة' : 'Statut'}</label>
                      <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PartnerStatus }))} className="scout-input">
                        <option value="proposed">{isAr ? 'مقترح' : 'Proposé'}</option>
                        <option value="contacted">{isAr ? 'قيد التواصل' : 'Contacté'}</option>
                        <option value="active">{isAr ? 'شريك فعلي' : 'Actif'}</option>
                        <option value="renewed">{isAr ? 'شراكة مجددة' : 'Renouvelé'}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'ملاحظات أو مجالات التعاون المقترحة' : 'Notes'}</label>
                    <textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="scout-input" />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--scout-border-subtle)]">
                  <button type="button" onClick={() => setModalOpen(false)} className="scout-btn scout-btn-outline">{isAr ? 'إلغاء' : 'Annuler'}</button>
                  <button type="submit" className="scout-btn scout-btn-navy">{isAr ? 'حفظ الشريك' : 'Enregistrer'}</button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Directory A4 Preview Modal */}
      <DocumentPreviewModal
        lang={lang}
        open={directoryPreviewOpen}
        orientation="landscape"
        title={isAr ? 'معاينة دليل الشركات والشركاء الداعمين' : 'Aperçu annuaire des partenaires'}
        subtitle={`${filtered.length} ${isAr ? 'جهة' : 'entité(s)'}`}
        onClose={() => setDirectoryPreviewOpen(false)}
        onPrint={() => window.print()}
        onDownloadPdf={() => runExport(() => exportOfficialDocumentA4Pdf(buildPartnersDirectoryImageSpec(filtered, lang)))}
        pdfBusy={exportBusy}
        onDownloadImage={() => runExport(async () => { await exportOfficialDocumentImage(buildPartnersDirectoryImageSpec(filtered, lang)); })}
        imageBusy={exportBusy}
        onDownloadWord={exportWord}
        onDownloadExcel={exportExcel}
        onDownloadCsv={exportCsv}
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
                  {isAr ? 'دليل الشركات والمؤسسات والشركاء الداعمين' : 'Annuaire des entreprises et partenaires'}
                </h2>
              </div>
            </div>
          </div>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[#073B70] text-white">
                <th className="border border-[#073B70] px-2 py-2">#</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'الاسم' : 'Nom'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'الصنف' : 'Type'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'القطاع' : 'Secteur'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'المخاطَب' : 'Contact'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'الهاتف' : 'Tél.'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'نوع الدعم' : 'Soutien'}</th>
                <th className="border border-[#073B70] px-2 py-2">{isAr ? 'الحالة' : 'Statut'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr key={p.id} className={i % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{i + 1}</td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#073B70]">{p.name}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{partnerEntityLabel(p.entityType, lang)}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{p.sector || '—'}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{p.contactPerson || '—'}</td>
                  <td className="border border-slate-300 px-2 py-1.5 tabular-nums" dir="ltr">{p.phone || '—'}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{partnerSupportLabel(p.supportType, lang)}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">{partnerStatusLabel(p.status, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocumentPreviewModal>

      {/* Partnership Request Letter A4 Preview Modal */}
      <DocumentPreviewModal
        lang={lang}
        open={Boolean(letterPartner)}
        orientation="portrait"
        maxWidthClass="max-w-4xl"
        title={letterPartner ? (isAr ? `طلب شراكة ودعم — ${letterPartner.name}` : `Demande de partenariat — ${letterPartner.name}`) : ''}
        onClose={() => setLetterPartner(null)}
        onPrint={() => window.print()}
        onDownloadPdf={() =>
          letterPartner &&
          runExport(() => exportOfficialDocumentA4Pdf(buildPartnershipLetterImageSpec(letterPartner, lang, letterProgramTitle, letterDate)))
        }
        pdfBusy={exportBusy}
        onDownloadImage={() =>
          letterPartner &&
          runExport(async () => { await exportOfficialDocumentImage(buildPartnershipLetterImageSpec(letterPartner, lang, letterProgramTitle, letterDate)); })
        }
        imageBusy={exportBusy}
        onDownloadWord={() =>
          letterPartner &&
          triggerFileDownload(
            `\uFEFF${buildPartnershipLetterWordDoc(letterPartner, lang, letterProgramTitle, letterDate)}`,
            'application/msword;charset=utf-8;',
            `osn-partnership-request-${letterPartner.id}.doc`
          )
        }
      >
        {letterPartner && (
          <div className="space-y-5">
            <div className="no-print bg-[#F4F7FB] border border-[#CFDCEB] rounded-lg p-3 grid grid-cols-[1fr_180px] gap-3">
              <div>
                <label className="scout-label">{isAr ? 'عنوان البرنامج المستهدف بالطلب' : 'Programme visé'}</label>
                <input type="text" value={letterProgramTitle} onChange={(e) => setLetterProgramTitle(e.target.value)} className="scout-input bg-white" />
              </div>
              <div>
                <label className="scout-label">{isAr ? 'تاريخ المراسلة' : 'Date'}</label>
                <input type="date" value={letterDate} onChange={(e) => setLetterDate(e.target.value)} className="scout-input bg-white" />
              </div>
            </div>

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
              <p className="text-[12.5px] font-bold text-[#52657A] tabular-nums" dir="ltr">{letterDate}</p>
            </div>

            <div className="bg-[#F4F7FB] border-s-4 border-[#F47721] px-4 py-2.5 text-[14px] font-extrabold text-[#073B70]">
              {isAr
                ? `الموضوع: طلب شراكة ودعم موجه إلى ${letterPartner.name}`
                : `Objet : Demande de partenariat — ${letterPartner.name}`}
            </div>

            <div className="text-[14.5px] leading-[2] text-[#1E293B] whitespace-pre-line text-justify px-1">
              {buildPartnershipLetterBody(letterPartner, lang, letterProgramTitle, letterDate)}
            </div>

            <div className="grid grid-cols-2 gap-10 pt-10 text-center text-[13px] font-bold text-[#073B70]">
              <div className="space-y-12">
                <p>{isAr ? 'مسؤول الشراكات والتمويل' : 'Chargé des partenariats'}</p>
                <div className="border-t border-slate-400 mx-8" />
              </div>
              <div className="space-y-12">
                <p>{isAr ? 'إمضاء وخاتم مندوب جمعة سحيم' : 'Cachet et signature du Délégué'}</p>
                <div className="border-t border-slate-400 mx-8" />
              </div>
            </div>
          </div>
        )}
      </DocumentPreviewModal>
    </div>
  );
}
