import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAdminCollection } from '../hooks/useAdminCollection';
import type { Language } from '../types/scout';
import {
  buildBoardWordDoc,
  buildCsvDocument,
  buildExcelTableDocument,
  triggerFileDownload,
  type BoardMemberItem,
} from '../utils/adminExports';
import {
  exportOfficialDocumentA4Pdf,
  exportOfficialDocumentImage,
  type OfficialImageDocumentSpec,
} from '../utils/adminImageExport';
import { buildWhatsAppUrl } from '../utils/portalHelpers';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { ScoutAlert } from './ScoutAlert';
import {
  BriefcaseIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  ImageFrameIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
  WhatsAppIcon,
} from './ScoutIcons';

interface AdminBoardTabProps {
  lang: Language;
}

const LEGACY_STORAGE_KEY = 'osn_admin_board_members_v1';
const EMPTY_BOARD: BoardMemberItem[] = [];

const EMPTY_DRAFT: Omit<BoardMemberItem, 'id'> = {
  fullName: '',
  roleAr: '',
  roleFr: '',
  commission: 'المكتب التنفيذي',
  phone: '',
  email: '',
  mandateYear: '2025-2027',
};

export function AdminBoardTab({ lang }: AdminBoardTabProps) {
  const isAr = lang === 'ar';
  const {
    value: members,
    setValue: setMembers,
    loading: loadingMembers,
    saving: savingMembers,
    error: saveError,
    clearError,
  } = useAdminCollection<BoardMemberItem[]>('board_members', EMPTY_BOARD, {
    legacyStorageKey: LEGACY_STORAGE_KEY,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [commissionFilter, setCommissionFilter] = useState('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [draft, setDraft] = useState<Omit<BoardMemberItem, 'id'>>(EMPTY_DRAFT);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);

  const commissions = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => {
      if (m.commission.trim()) set.add(m.commission.trim());
    });
    return Array.from(set);
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (commissionFilter !== 'all' && m.commission !== commissionFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.roleAr.toLowerCase().includes(q) ||
        m.roleFr.toLowerCase().includes(q) ||
        m.commission.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, commissionFilter]);

  const flash = (text: string) => {
    setFeedback(text);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setShowModal(true);
  };

  const openEditModal = (m: BoardMemberItem) => {
    setEditingId(m.id);
    setDraft({
      fullName: m.fullName,
      roleAr: m.roleAr,
      roleFr: m.roleFr,
      commission: m.commission,
      phone: m.phone,
      email: m.email,
      mandateYear: m.mandateYear,
    });
    setShowModal(true);
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.fullName.trim() || !draft.roleAr.trim()) return;
    const cleaned: Omit<BoardMemberItem, 'id'> = {
      fullName: draft.fullName.trim(),
      roleAr: draft.roleAr.trim(),
      roleFr: draft.roleFr.trim() || draft.roleAr.trim(),
      commission: draft.commission.trim() || (isAr ? 'المكتب المسير' : 'Bureau'),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      mandateYear: draft.mandateYear.trim() || '2025-2027',
    };
    if (editingId) {
      setMembers((prev) => prev.map((m) => (m.id === editingId ? { id: editingId, ...cleaned } : m)));
      flash(isAr ? 'تم تحديث بيانات العضو بنجاح.' : 'Membre mis à jour.');
    } else {
      setMembers((prev) => [{ id: `b-${Date.now()}`, ...cleaned }, ...prev]);
      flash(isAr ? 'تمت إضافة العضو إلى المكتب المسير.' : 'Membre ajouté au bureau.');
    }
    setShowModal(false);
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
  };

  const handleDelete = (id: string) => {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    flash(isAr ? 'تم حذف العضو من اللائحة.' : 'Membre supprimé.');
  };

  const exportMeta = () => {
    const headers = isAr
      ? ['ر.ت', 'الاسم الكامل', 'المهمة / الصفة', 'اللجنة', 'الهاتف', 'البريد الإلكتروني', 'الولاية']
      : ['N°', 'Nom complet', 'Fonction', 'Commission', 'Téléphone', 'Email', 'Mandat'];
    const rows = filteredMembers.map((m, i) => [
      i + 1,
      m.fullName,
      isAr ? m.roleAr : m.roleFr || m.roleAr,
      m.commission,
      m.phone,
      m.email,
      m.mandateYear,
    ]);
    return { headers, rows };
  };

  const handleExportCsv = () => {
    const { headers, rows } = exportMeta();
    const csv = buildCsvDocument(headers, rows);
    triggerFileDownload(csv, 'text/csv;charset=utf-8;', 'osn-executive-board.csv');
  };

  const handleExportExcel = () => {
    const { headers, rows } = exportMeta();
    const html = buildExcelTableDocument({
      lang,
      sheetName: isAr ? 'المكتب المسير' : 'Bureau',
      title: isAr ? 'لائحة أعضاء المكتب المسير — مندوبية جمعة سحيم' : 'Annuaire du Bureau Exécutif',
      subtitle: isAr ? `إجمالي الأعضاء: ${filteredMembers.length}` : `Total : ${filteredMembers.length}`,
      headers,
      rows,
    });
    triggerFileDownload(html, 'application/vnd.ms-excel;charset=utf-8;', 'osn-executive-board.xls');
  };

  const handleExportWord = () => {
    const html = buildBoardWordDoc(filteredMembers, lang);
    triggerFileDownload(html, 'application/msword;charset=utf-8;', 'osn-executive-board.doc');
  };

  const buildBoardSpec = (): OfficialImageDocumentSpec => {
    const headers = isAr
      ? ['#', 'الاسم الكامل', 'المهمة / الصفة', 'اللجنة', 'الهاتف', 'البريد الإلكتروني', 'الولاية']
      : ['#', 'Nom complet', 'Fonction', 'Commission', 'Téléphone', 'Email', 'Mandat'];
    const rows = filteredMembers.map((m, i) => [
      i + 1,
      m.fullName,
      isAr ? m.roleAr : m.roleFr || m.roleAr,
      m.commission,
      m.phone || '—',
      m.email || '—',
      m.mandateYear,
    ]);
    return {
      lang,
      filename: 'osn-executive-board',
      orientation: 'landscape',
      title: isAr
        ? 'لائحة أعضاء المكتب المسير — مندوبية جمعة سحيم'
        : 'Annuaire officiel du Bureau Exécutif',
      subtitle: isAr
        ? 'اللجان الوظيفية وممثلو المندوبية'
        : 'Commissions fonctionnelles et responsables',
      metaLine: isAr
        ? `عدد الأعضاء: ${filteredMembers.length} · اللجان: ${commissions.length}`
        : `Membres : ${filteredMembers.length} · Commissions : ${commissions.length}`,
      metrics: [
        { label: isAr ? 'إجمالي الأعضاء' : 'Membres', value: filteredMembers.length, tone: 'navy' },
        { label: isAr ? 'عدد اللجان' : 'Commissions', value: commissions.length, tone: 'orange' },
      ],
      table: {
        headers,
        rows,
        colWeights: [0.45, 1.5, 1.4, 1.2, 1.15, 1.55, 0.9],
      },
      signatures: isAr
        ? ['توقيع الكاتب العام', 'إمضاء وخاتم مندوب جمعة سحيم']
        : ['Signature du Secrétaire général', 'Cachet et signature du Délégué'],
    };
  };

  const handleDownloadPdf = async () => {
    if (filteredMembers.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentA4Pdf(buildBoardSpec());
    } finally {
      setImageBusy(false);
    }
  };

  const handleDownloadImage = async () => {
    if (filteredMembers.length === 0 || imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentImage(buildBoardSpec());
    } finally {
      setImageBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Toolbar */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BriefcaseIcon className="w-5 h-5 text-[#F47721] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70] leading-snug">
                {isAr ? 'المكتب المسير واللجان الوظيفية' : 'Bureau exécutif et commissions'}
              </h2>
              <p className="text-[12.5px] text-[var(--scout-text-muted)]">
                {isAr
                  ? 'دليل أعضاء المكتب المسير مع التعديل والتواصل المباشر وتصدير اللائحة الرسمية.'
                  : 'Annuaire du bureau avec édition, contact direct et export officiel.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateModal}
              className="scout-btn scout-btn-primary min-h-[38px] px-4 text-[12.5px]"
            >
              <PlusIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'إضافة عضو' : 'Ajouter'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              disabled={filteredMembers.length === 0}
              className="scout-btn scout-btn-navy min-h-[38px] px-3.5 text-[12.5px]"
            >
              <EyeIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'معاينة وتحميل' : 'Aperçu & export'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={filteredMembers.length === 0 || imageBusy}
              className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[38px] px-3.5 text-[12.5px]"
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
              onClick={handleDownloadImage}
              disabled={filteredMembers.length === 0 || imageBusy}
              className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[38px] px-3.5 text-[12.5px]"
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
              onClick={handleExportExcel}
              disabled={filteredMembers.length === 0}
              className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
            >
              <DownloadIcon className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportWord}
              disabled={filteredMembers.length === 0}
              className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
            >
              <DownloadIcon className="w-4 h-4 text-[#073B70] shrink-0" />
              <span>Word</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو المهمة أو اللجنة...' : 'Rechercher par nom, fonction...'}
              className="scout-input ps-9"
            />
          </div>
          <select
            value={commissionFilter}
            onChange={(e) => setCommissionFilter(e.target.value)}
            className="scout-input w-[210px] shrink-0"
          >
            <option value="all">{isAr ? 'جميع اللجان' : 'Toutes les commissions'}</option>
            {commissions.map((comm) => (
              <option key={comm} value={comm}>
                {comm}
              </option>
            ))}
          </select>
          <span className="text-[12.5px] font-bold text-[#64748B] tabular-nums px-1">
            {isAr ? `${filteredMembers.length} عضو` : `${filteredMembers.length} membre(s)`}
          </span>
        </div>
      </div>

      {saveError && (
        <ScoutAlert
          variant="error"
          onDismiss={clearError}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {isAr
            ? 'تعذر حفظ أو تحميل بيانات المكتب المسير من قاعدة البيانات.'
            : 'Erreur lors de la synchronisation du bureau avec la base de données.'}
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

      {/* Members Grid */}
      {loadingMembers ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 flex items-center justify-center gap-2 text-[13.5px] font-bold text-[#073B70]">
          <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
          <span>{isAr ? 'جاري تحميل لائحة المكتب من قاعدة البيانات...' : 'Chargement...'}</span>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 text-center space-y-3 text-[13.5px] text-[var(--scout-text-muted)]">
          <p>
            {members.length === 0
              ? isAr
                ? 'لا يوجد أعضاء مضافون بعد. أضف أعضاء المكتب المسير ليتم حفظهم مباشرة في قاعدة البيانات.'
                : 'Aucun membre enregistré. Ajoutez des membres pour les sauvegarder.'
              : isAr
              ? 'لا يوجد أعضاء مطابقون للبحث الحالي.'
              : 'Aucun membre trouvé.'}
          </p>
          {savingMembers && (
            <span className="inline-flex items-center gap-1.5 text-[12px] text-[#073B70]">
              <SpinnerIcon className="w-3.5 h-3.5 animate-spin" />
              {isAr ? 'جاري الحفظ...' : 'Sauvegarde...'}
            </span>
          )}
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
                    {isAr ? 'الاسم الكامل' : 'Nom complet'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'المهمة / الصفة' : 'Fonction'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'اللجنة' : 'Commission'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الهاتف' : 'Téléphone'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'البريد الإلكتروني' : 'E-mail'}
                  </th>
                  <th className="px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الولاية' : 'Mandat'}
                  </th>
                  <th className="no-print px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الإجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map((m, idx) => (
                  <tr
                    key={m.id}
                    className={`border-b border-[#E2E8F0] transition-colors ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                    } hover:bg-[#EFF5FC]`}
                  >
                    <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-full bg-[#073B70] text-white font-[var(--font-display)] font-extrabold text-[13px] inline-flex items-center justify-center shrink-0">
                          {m.fullName.trim().charAt(0) || '؟'}
                        </span>
                        <span className="font-extrabold text-[#073B70]">{m.fullName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#C4550B] border-e border-[#E2E8F0] whitespace-nowrap">
                      {isAr ? m.roleAr : m.roleFr || m.roleAr}
                    </td>
                    <td className="px-3 py-2.5 text-[#334E68] font-semibold border-e border-[#E2E8F0] whitespace-nowrap">
                      {m.commission || '—'}
                    </td>
                    <td className="px-3 py-2.5 font-[var(--font-mono)] text-[#073B70] border-e border-[#E2E8F0] whitespace-nowrap">
                      {m.phone ? <span dir="ltr">{m.phone}</span> : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[#334E68] border-e border-[#E2E8F0] max-w-[200px] truncate">
                      {m.email ? <span dir="ltr">{m.email}</span> : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-[#52657A] tabular-nums border-e border-[#E2E8F0] whitespace-nowrap">
                      {m.mandateYear || '—'}
                    </td>
                    <td className="no-print px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                        {m.phone && (
                          <a
                            href={buildWhatsAppUrl(
                              m.phone,
                              isAr
                                ? `السلام عليكم ${m.fullName}، بخصوص أشغال المكتب المسير بمندوبية جمعة سحيم.`
                                : `Bonjour ${m.fullName}, concernant les travaux du bureau exécutif.`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp"
                            aria-label="WhatsApp"
                            className="w-8 h-8 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          title={isAr ? 'تعديل' : 'Modifier'}
                          aria-label={isAr ? 'تعديل' : 'Modifier'}
                          className="w-8 h-8 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                        >
                          <PencilIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m.id)}
                          title={isAr ? 'حذف' : 'Supprimer'}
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

      {/* Create / Edit Modal */}
      {showModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? (isAr ? 'تعديل عضو المكتب' : 'Modifier un membre') : (isAr ? 'إضافة عضو للمكتب' : 'Ajouter un membre')}
          >
          <div className="bg-white border border-[var(--scout-border)] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--scout-border-subtle)]">
              <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                {editingId
                  ? isAr
                    ? 'تعديل بيانات عضو المكتب المسير'
                    : 'Modifier le membre du bureau'
                  : isAr
                  ? 'إضافة عضو جديد للمكتب المسير'
                  : 'Nouveau membre du bureau'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label={isAr ? 'إغلاق' : 'Fermer'}
                className="w-8 h-8 rounded-full border border-[var(--scout-border)] flex items-center justify-center text-[#52657A] hover:text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="p-6 space-y-4">
              <div>
                <label htmlFor="bm-name" className="scout-label">
                  {isAr ? 'الاسم الكامل' : 'Nom complet'}
                </label>
                <input
                  id="bm-name"
                  type="text"
                  required
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  className="scout-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bm-role-ar" className="scout-label">
                    {isAr ? 'المهمة (بالعربية)' : 'Fonction (AR)'}
                  </label>
                  <input
                    id="bm-role-ar"
                    type="text"
                    required
                    value={draft.roleAr}
                    onChange={(e) => setDraft({ ...draft, roleAr: e.target.value })}
                    placeholder={isAr ? 'مثال: أمين المال' : 'Ex: Trésorier'}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="bm-role-fr" className="scout-label">
                    {isAr ? 'المهمة (بالفرنسية)' : 'Fonction (FR)'}
                  </label>
                  <input
                    id="bm-role-fr"
                    type="text"
                    dir="ltr"
                    value={draft.roleFr}
                    onChange={(e) => setDraft({ ...draft, roleFr: e.target.value })}
                    className="scout-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bm-comm" className="scout-label">
                    {isAr ? 'اللجنة' : 'Commission'}
                  </label>
                  <input
                    id="bm-comm"
                    type="text"
                    value={draft.commission}
                    onChange={(e) => setDraft({ ...draft, commission: e.target.value })}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="bm-mandate" className="scout-label">
                    {isAr ? 'الولاية' : 'Mandat'}
                  </label>
                  <input
                    id="bm-mandate"
                    type="text"
                    dir="ltr"
                    value={draft.mandateYear}
                    onChange={(e) => setDraft({ ...draft, mandateYear: e.target.value })}
                    placeholder="2025-2027"
                    className="scout-input tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bm-phone" className="scout-label">
                    {isAr ? 'رقم الهاتف / واتساب' : 'Téléphone / WhatsApp'}
                  </label>
                  <input
                    id="bm-phone"
                    type="text"
                    dir="ltr"
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    placeholder="+212 6..."
                    className="scout-input"
                  />
                </div>
                <div>
                  <label htmlFor="bm-email" className="scout-label">
                    {isAr ? 'البريد الإلكتروني' : 'Email'}
                  </label>
                  <input
                    id="bm-email"
                    type="email"
                    dir="ltr"
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                    className="scout-input"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--scout-border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="scout-btn scout-btn-outline min-h-[40px] px-4"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  className="scout-btn scout-btn-navy min-h-[40px] px-5"
                >
                  {editingId ? (isAr ? 'حفظ التعديلات' : 'Enregistrer') : (isAr ? 'إضافة العضو' : 'Ajouter')}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      {/* A4 Official Preview Modal */}
      <DocumentPreviewModal
        open={showPreview}
        onClose={() => setShowPreview(false)}
        lang={lang}
        orientation="landscape"
        title={isAr ? 'لائحة أعضاء المكتب المسير للمندوبية' : 'Annuaire du Bureau Exécutif'}
        subtitle={isAr ? `${filteredMembers.length} عضو` : `${filteredMembers.length} membre(s)`}
        onPrint={() => window.print()}
        onDownloadPdf={handleDownloadPdf}
        pdfBusy={imageBusy}
        onDownloadImage={handleDownloadImage}
        imageBusy={imageBusy}
        onDownloadCsv={handleExportCsv}
        onDownloadExcel={handleExportExcel}
        onDownloadWord={handleExportWord}
      >
        <div className="space-y-5 text-slate-900">
          <div className="border-b-2 border-[#F47721] pb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[12px] font-bold text-[#C4550B]">
                {isAr
                  ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
                  : 'Organisation Scout National — Délégation Jemaat Shaim'}
              </p>
              <h3 className="font-[var(--font-display)] font-black text-[22px] text-[#073B70] mt-0.5">
                {isAr ? 'لائحة أعضاء المكتب المسير' : 'Annuaire officiel du Bureau Exécutif'}
              </h3>
            </div>
            <p className="text-[12px] text-[#52657A] tabular-nums">
              {isAr ? 'العدد الإجمالي:' : 'Total :'}{' '}
              <strong className="text-[#073B70]">{filteredMembers.length}</strong>
            </p>
          </div>

          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[#073B70] text-white">
                <th className="border border-[#073B70] py-2 px-2.5 text-center w-10">#</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'الاسم الكامل' : 'Nom complet'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'المهمة / الصفة' : 'Fonction'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'اللجنة' : 'Commission'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'الهاتف' : 'Téléphone'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-start">{isAr ? 'البريد الإلكتروني' : 'Email'}</th>
                <th className="border border-[#073B70] py-2 px-2.5 text-center">{isAr ? 'الولاية' : 'Mandat'}</th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.map((m, i) => (
                <tr key={m.id} className={i % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                  <td className="border border-slate-300 py-2 px-2.5 text-center tabular-nums whitespace-nowrap">{i + 1}</td>
                  <td className="border border-slate-300 py-2 px-2.5 font-bold text-[#073B70] whitespace-nowrap">{m.fullName}</td>
                  <td className="border border-slate-300 py-2 px-2.5">{isAr ? m.roleAr : m.roleFr || m.roleAr}</td>
                  <td className="border border-slate-300 py-2 px-2.5">{m.commission}</td>
                  <td className="border border-slate-300 py-2 px-2.5 font-[var(--font-mono)] text-[11px] whitespace-nowrap" dir="ltr">
                    {m.phone}
                  </td>
                  <td className="border border-slate-300 py-2 px-2.5 text-[11.5px] whitespace-nowrap" dir="ltr">
                    {m.email}
                  </td>
                  <td className="border border-slate-300 py-2 px-2.5 text-center tabular-nums whitespace-nowrap">{m.mandateYear}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-2 gap-8 pt-8 text-center text-[12.5px] font-bold text-[#073B70]">
            <div className="space-y-10">
              <p>{isAr ? 'توقيع الكاتب العام' : 'Signature du Secrétaire'}</p>
              <div className="border-t border-slate-400 w-44 mx-auto" />
            </div>
            <div className="space-y-10">
              <p>{isAr ? 'إمضاء وخاتم مندوب جمعة سحيم' : 'Cachet et signature du Délégué'}</p>
              <div className="border-t border-slate-400 w-44 mx-auto" />
            </div>
          </div>
        </div>
      </DocumentPreviewModal>
    </div>
  );
}
