import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Language, MemberContentKind, MemberContentRecord } from '../types/scout';
import {
  createAdminMemberContent,
  deleteAdminMemberContent,
  fetchAdminMemberContent,
  isUnauthorizedError,
  updateAdminMemberContent,
} from '../services/scoutService';
import { buildCsvDocument, buildExcelTableDocument, triggerFileDownload } from '../utils/adminExports';
import { classifyAudioSource, MAX_AUDIO_FILE_BYTES } from '../utils/audioSource';
import { ScoutAlert } from './ScoutAlert';
import {
  BookOpenIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  LandmarkIcon,
  PencilIcon,
  PlusIcon,
  PrinterIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
  UploadIcon,
  Volume2Icon,
} from './ScoutIcons';
import type { ScoutToastVariant } from './ScoutToast';

interface AdminMemberContentTabProps {
  lang: Language;
  onNotify?: (text: string, variant?: ScoutToastVariant, title?: string) => void;
}

const KIND_META: Record<
  MemberContentKind,
  { ar: string; fr: string; singularAr: string; placeholderCat: string; bodyLabelAr: string }
> = {
  notice: {
    ar: 'الإخبارات',
    fr: 'Avis & notes',
    singularAr: 'إخبار',
    placeholderCat: 'إخبار عام / استدعاء / مذكرة',
    bodyLabelAr: 'نص الإخبار',
  },
  decision: {
    ar: 'قرارات المنظمة',
    fr: 'Décisions',
    singularAr: 'قرار',
    placeholderCat: 'قرار تنظيمي / بلاغ / مقرر',
    bodyLabelAr: 'نص القرار والتفاصيل',
  },
  anthem: {
    ar: 'الأناشيد الكشفية',
    fr: 'Chants scouts',
    singularAr: 'نشيد كشفي',
    placeholderCat: 'نشيد رسمي / نشيد المخيم / صيحة',
    bodyLabelAr: 'كلمات النشيد الكشفي',
  },
};

export function AdminMemberContentTab({ lang, onNotify }: AdminMemberContentTabProps) {
  const isAr = lang === 'ar';
  const [activeKind, setActiveKind] = useState<MemberContentKind>('notice');
  const [items, setItems] = useState<MemberContentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemberContentRecord | null>(null);
  const [form, setForm] = useState({
    refNumber: '',
    title: '',
    categoryLabel: '',
    dateLabel: new Date().toISOString().slice(0, 10),
    body: '',
    audioUrl: '',
    isPublished: true,
  });
  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const [audioFileName, setAudioFileName] = useState<string>('');

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminMemberContent();
      setItems(list);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      setError(
        isAr
          ? 'تعذر تحميل محتوى بوابة المنخرط من قاعدة البيانات.'
          : 'Impossible de charger le contenu adhérent.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAr]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const counts = useMemo(
    () => ({
      notice: items.filter((i) => i.kind === 'notice').length,
      decision: items.filter((i) => i.kind === 'decision').length,
      anthem: items.filter((i) => i.kind === 'anthem').length,
    }),
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (item.kind !== activeKind) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.refNumber.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [items, activeKind, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      refNumber: '',
      title: '',
      categoryLabel: '',
      dateLabel: new Date().toISOString().slice(0, 10),
      body: '',
      audioUrl: '',
      isPublished: true,
    });
    setModalOpen(true);
  };

  const openEdit = (item: MemberContentRecord) => {
    setEditing(item);
    setForm({
      refNumber: item.refNumber || '',
      title: item.title,
      categoryLabel: item.categoryLabel || '',
      dateLabel: item.dateLabel || new Date().toISOString().slice(0, 10),
      body: item.body,
      audioUrl: item.audioUrl || '',
      isPublished: item.isPublished,
    });
    setAudioFileName(item.audioUrl?.startsWith('data:') ? (isAr ? 'ملف صوتي مرفوع' : 'Audio téléversé') : '');
    setModalOpen(true);
  };

  const handleAudioFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setError(
        isAr
          ? 'يرجى اختيار ملف صوتي صالح (MP3 / OGG / WAV / M4A).'
          : 'Veuillez sélectionner un fichier audio valide (MP3/OGG/WAV/M4A).'
      );
      return;
    }
    if (file.size > MAX_AUDIO_FILE_BYTES) {
      setError(
        isAr
          ? 'حجم الملف الصوتي كبير جداً. الحد الأقصى 2 ميغابايت (أو استخدم رابط YouTube / Google Drive).'
          : 'Fichier trop volumineux (max 2 Mo). Utilisez un lien YouTube ou Google Drive.'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((f) => ({ ...f, audioUrl: reader.result as string }));
        setAudioFileName(file.name);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        kind: activeKind,
        refNumber: form.refNumber.trim(),
        title: form.title.trim(),
        categoryLabel: form.categoryLabel.trim(),
        dateLabel: form.dateLabel.trim() || new Date().toISOString().slice(0, 10),
        body: form.body.trim(),
        audioUrl: form.audioUrl.trim() || undefined,
        isPublished: form.isPublished,
      };
      if (editing) {
        const updated = await updateAdminMemberContent(editing.id, payload);
        setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
        onNotify?.(isAr ? 'تم تحديث المحتوى وحفظه في قاعدة البيانات.' : 'Contenu mis à jour.', 'success');
      } else {
        const created = await createAdminMemberContent(payload);
        setItems((prev) => [created, ...prev]);
        onNotify?.(isAr ? 'تمت إضافة المحتوى لبوابة المنخرطين.' : 'Contenu ajouté.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ المحتوى.'
          : 'Impossible de sauvegarder.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (item: MemberContentRecord) => {
    setBusy(true);
    try {
      const updated = await updateAdminMemberContent(item.id, {
        kind: item.kind,
        refNumber: item.refNumber,
        title: item.title,
        categoryLabel: item.categoryLabel,
        dateLabel: item.dateLabel,
        body: item.body,
        audioUrl: item.audioUrl,
        isPublished: !item.isPublished,
      });
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
    } catch {
      setError(isAr ? 'تعذر تغيير حالة النشر.' : 'Erreur de publication.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    setBusy(true);
    try {
      await deleteAdminMemberContent(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
      onNotify?.(isAr ? 'تم حذف المحتوى.' : 'Contenu supprimé.', 'success');
    } catch {
      setError(isAr ? 'تعذر حذف المحتوى.' : 'Impossible de supprimer.');
    } finally {
      setBusy(false);
    }
  };

  const exportMeta = () => {
    const headers = isAr
      ? ['#', 'المرجع', 'التصنيف', 'العنوان', 'التاريخ', 'الحالة', 'النص']
      : ['#', 'Réf.', 'Catégorie', 'Titre', 'Date', 'Statut', 'Contenu'];
    const rows = filtered.map((it, i) => [
      i + 1,
      it.refNumber || '—',
      it.categoryLabel || '—',
      it.title,
      it.dateLabel,
      it.isPublished ? (isAr ? 'منشور' : 'Publié') : isAr ? 'مخفي' : 'Brouillon',
      it.body,
    ]);
    return { headers, rows };
  };

  const handleExportCsv = () => {
    const { headers, rows } = exportMeta();
    triggerFileDownload(
      buildCsvDocument(headers, rows),
      'text/csv;charset=utf-8;',
      `osn-member-${activeKind}.csv`
    );
  };

  const handleExportExcel = () => {
    const { headers, rows } = exportMeta();
    const meta = KIND_META[activeKind];
    const html = buildExcelTableDocument({
      lang,
      sheetName: activeKind,
      title: isAr ? `${meta.ar} — بوابة المنخرطين` : `${meta.fr} — Portail Adhérent`,
      subtitle: isAr ? `العدد الإجمالي: ${filtered.length}` : `Total : ${filtered.length}`,
      headers,
      rows,
    });
    triggerFileDownload(
      `\uFEFF${html}`,
      'application/vnd.ms-excel;charset=utf-8;',
      `osn-member-${activeKind}.xls`
    );
  };

  const meta = KIND_META[activeKind];

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="scout-admin-section-tabs" role="tablist">
          {(
            [
              { id: 'notice', icon: LandmarkIcon },
              { id: 'decision', icon: FileTextIcon },
              { id: 'anthem', icon: BookOpenIcon },
            ] as const
          ).map(({ id, icon: Icon }) => {
            const active = activeKind === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveKind(id)}
                className={`scout-admin-section-tab ${active ? 'scout-admin-section-tab-active' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isAr ? KIND_META[id].ar : KIND_META[id].fr}</span>
                <span className={`text-[11px] tabular-nums ${active ? 'text-orange-200' : 'text-[#52657A]'}`}>
                  ({counts[id]})
                </span>
              </button>
            );
          })}
        </div>

        <button type="button" onClick={openCreate} className="scout-btn scout-btn-primary min-h-[40px] px-4 text-[13px]">
          <PlusIcon className="w-4 h-4 shrink-0" />
          <span>{isAr ? `إضافة ${meta.singularAr}` : 'Ajouter'}</span>
        </button>
      </div>

      {/* Controls Bar */}
      <div className="no-print bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? `ابحث في ${meta.ar}...` : 'Rechercher...'}
            className="scout-input ps-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={filtered.length === 0}
            className="scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px]"
          >
            <PrinterIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="scout-btn scout-btn-outline min-h-[36px] px-3 text-[12px]"
          >
            <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
            className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[36px] px-3 text-[12px]"
          >
            <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {error && (
        <ScoutAlert variant="error" onDismiss={() => setError(null)} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
          {error}
        </ScoutAlert>
      )}

      {/* Printable Official Table */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="p-10 flex items-center justify-center gap-2 text-[13.5px] font-bold text-[#073B70]">
            <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
            <span>{isAr ? 'جاري تحميل المحتوى...' : 'Chargement...'}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3 text-[13.5px] text-[var(--scout-text-muted)]">
            <p className="font-bold text-[#073B70]">
              {isAr ? `لا توجد ${meta.ar} مسجلة بعد.` : 'Aucun élément enregistré.'}
            </p>
            <button type="button" onClick={openCreate} className="scout-btn scout-btn-primary">
              <PlusIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? `إضافة أول ${meta.singularAr}` : 'Ajouter'}</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[#073B70] text-white">
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-center w-10">#</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-start w-32">{isAr ? 'المرجع / الصنف' : 'Réf. / Type'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-start">{isAr ? 'العنوان والمحتوى' : 'Titre & contenu'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-center w-28">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-center w-24">{isAr ? 'الحالة' : 'Statut'}</th>
                  <th className="border border-[#073B70] px-2.5 py-2.5 text-center w-36 no-print">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, idx) => (
                  <tr key={item.id} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-bold tabular-nums text-[#52657A]">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2">
                      <span className="font-mono text-[11.5px] font-bold text-[#073B70] block" dir="ltr">
                        {item.refNumber || '—'}
                      </span>
                      {item.categoryLabel && (
                        <span className="text-[11px] font-semibold text-[#C4550B] block">
                          {item.categoryLabel}
                        </span>
                      )}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2">
                      <p className="font-bold text-[#073B70]">{item.title}</p>
                      <p className="text-[12px] text-[#52657A] line-clamp-2 mt-0.5 whitespace-pre-line">
                        {item.body}
                      </p>
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums text-[#52657A] whitespace-nowrap">
                      {item.dateLabel}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap ${
                          item.isPublished
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-300'
                        }`}
                      >
                        {item.isPublished ? (isAr ? 'منشور' : 'Publié') : isAr ? 'مسودة' : 'Masqué'}
                      </span>
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 no-print">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTogglePublish(item)}
                          title={item.isPublished ? (isAr ? 'إخفاء' : 'Masquer') : isAr ? 'نشر' : 'Publier'}
                          aria-label={item.isPublished ? (isAr ? 'إخفاء' : 'Masquer') : isAr ? 'نشر' : 'Publier'}
                          className="w-8 h-8 rounded-md border border-[var(--scout-border)] bg-white text-[#52657A] hover:text-[#073B70] hover:bg-[#EEF4FB] inline-flex items-center justify-center cursor-pointer"
                        >
                          {item.isPublished ? <EyeOffIcon className="w-3.5 h-3.5" /> : <EyeIcon className="w-3.5 h-3.5 text-emerald-700" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          title={isAr ? 'تعديل' : 'Modifier'}
                          aria-label={isAr ? 'تعديل' : 'Modifier'}
                          className="w-8 h-8 rounded-md border border-[var(--scout-border)] bg-white text-[#073B70] hover:bg-[#EEF4FB] inline-flex items-center justify-center cursor-pointer"
                        >
                          <PencilIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(item.id)}
                          title={isAr ? 'حذف' : 'Supprimer'}
                          aria-label={isAr ? 'حذف' : 'Supprimer'}
                          className="w-8 h-8 rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 inline-flex items-center justify-center cursor-pointer"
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
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-white border border-[var(--scout-border)] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
              <div className="px-5 py-4 border-b border-[var(--scout-border-subtle)] bg-[#FAFBFD] flex items-center justify-between gap-2 shrink-0">
                <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
                  {editing
                    ? isAr
                      ? `تعديل ${meta.singularAr}`
                      : 'Modifier'
                    : isAr
                    ? `إضافة ${meta.singularAr} جديد لبوابة المنخرطين`
                    : 'Nouvel élément'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Fermer'}
                  className="w-8 h-8 rounded-full border border-[var(--scout-border)] flex items-center justify-center text-[#52657A] hover:text-red-700 cursor-pointer"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="scout-label">{isAr ? 'المرجع / الرقم' : 'Référence'}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.refNumber}
                      onChange={(e) => setForm((f) => ({ ...f, refNumber: e.target.value }))}
                      placeholder="2026/001"
                      className="scout-input text-left"
                    />
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'التصنيف' : 'Catégorie'}</label>
                    <input
                      type="text"
                      value={form.categoryLabel}
                      onChange={(e) => setForm((f) => ({ ...f, categoryLabel: e.target.value }))}
                      placeholder={meta.placeholderCat}
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'التاريخ' : 'Date'}</label>
                    <input
                      type="date"
                      value={form.dateLabel}
                      onChange={(e) => setForm((f) => ({ ...f, dateLabel: e.target.value }))}
                      className="scout-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="scout-label">{isAr ? 'العنوان *' : 'Titre *'}</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    className="scout-input"
                  />
                </div>
                <div>
                  <label className="scout-label">{isAr ? `${meta.bodyLabelAr} *` : 'Contenu *'}</label>
                  <textarea
                    rows={7}
                    required
                    value={form.body}
                    onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                    className="scout-input py-2.5 leading-relaxed"
                  />
                </div>
                {activeKind === 'anthem' && (
                  <div className="space-y-2.5 p-3.5 rounded-xl bg-[#F6F9FD] border border-[#DCE4EE]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="scout-label mb-0 flex items-center gap-1.5">
                        <Volume2Icon className="w-4 h-4 text-[#F47721]" />
                        <span>
                          {isAr
                            ? 'الملف أو الرابط الصوتي للنشيد'
                            : 'Fichier ou lien audio'}
                        </span>
                      </label>
                      <div>
                        <input
                          ref={audioFileRef}
                          type="file"
                          accept="audio/mpeg,audio/mp3,audio/ogg,audio/wav,audio/mp4,audio/x-m4a,audio/aac,audio/webm"
                          onChange={handleAudioFileUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => audioFileRef.current?.click()}
                          className="scout-btn scout-btn-outline min-h-[32px] px-3 text-[11.5px]"
                        >
                          <UploadIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{isAr ? 'رفع ملف صوتي (MP3 ≤ 2MB)' : 'Téléverser MP3 (≤ 2 Mo)'}</span>
                        </button>
                      </div>
                    </div>

                    {form.audioUrl.startsWith('data:') ? (
                      <div className="space-y-2 bg-white border border-emerald-200 rounded-lg p-2.5">
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="font-bold text-emerald-700 truncate">
                            {audioFileName || (isAr ? 'تم إرفاق ملف صوتي' : 'Fichier audio joint')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setForm((f) => ({ ...f, audioUrl: '' }));
                              setAudioFileName('');
                            }}
                            className="text-red-600 hover:underline font-bold cursor-pointer shrink-0"
                          >
                            {isAr ? 'إزالة' : 'Retirer'}
                          </button>
                        </div>
                        <audio controls src={form.audioUrl} className="w-full h-9" preload="metadata" />
                      </div>
                    ) : (
                      <>
                        <input
                          type="url"
                          dir="ltr"
                          value={form.audioUrl}
                          onChange={(e) => setForm((f) => ({ ...f, audioUrl: e.target.value }))}
                          placeholder="https://... (MP3 / YouTube / Google Drive / Dropbox)"
                          className="scout-input text-left"
                        />
                        {form.audioUrl.trim() && (() => {
                          const src = classifyAudioSource(form.audioUrl);
                          if (src.kind === 'youtube') {
                            return (
                              <p className="text-[11px] font-bold text-emerald-700">
                                {isAr ? '✓ سيتم تشغيل فيديو/صوت يوتيوب مباشرة داخل بوابة المنخرطين.' : '✓ Lecteur YouTube intégré automatiquement.'}
                              </p>
                            );
                          }
                          if (src.kind === 'gdrive') {
                            return (
                              <p className="text-[11px] font-bold text-emerald-700">
                                {isAr ? '✓ سيتم تشغيل ملف Google Drive مباشرة داخل المشغّل.' : '✓ Lecteur Google Drive intégré automatiquement.'}
                              </p>
                            );
                          }
                          if (src.kind === 'audio') {
                            return (
                              <audio controls src={src.src} className="w-full h-9" preload="metadata" />
                            );
                          }
                          return null;
                        })()}
                      </>
                    )}

                    <p className="text-[11px] text-[#52657A]">
                      {isAr
                        ? 'يدعم: رفع ملف MP3/M4A/OGG حتى 2 ميغابايت، أو روابط MP3 المباشرة، أو YouTube، أو Google Drive (تأكد أن مشاركة الملف عامة).'
                        : 'Supporte : MP3/M4A/OGG (≤ 2 Mo), liens MP3 directs, YouTube ou Google Drive (partage public).'}
                    </p>
                  </div>
                )}
                <label className="inline-flex items-center gap-2 text-[13px] font-bold text-[#073B70] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))}
                    className="accent-[#F47721] w-4 h-4"
                  />
                  <span>
                    {isAr
                      ? 'نشر مباشرة في بوابة المنخرطين'
                      : 'Publier immédiatement dans le portail adhérent'}
                  </span>
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t border-[var(--scout-border-subtle)]">
                  <button type="button" onClick={() => setModalOpen(false)} className="scout-btn scout-btn-outline">
                    {isAr ? 'إلغاء' : 'Annuler'}
                  </button>
                  <button type="submit" disabled={busy} className="scout-btn scout-btn-navy px-5">
                    {busy && <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />}
                    <span>{editing ? (isAr ? 'حفظ التعديلات' : 'Enregistrer') : isAr ? 'حفظ ونشر' : 'Enregistrer'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
