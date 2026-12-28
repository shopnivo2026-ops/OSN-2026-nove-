import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_PORTAL_NEWS,
  type Language,
  type PortalNewsRecord,
} from '../types/scout';
import {
  createPortalNews,
  deletePortalNews,
  fetchAdminNews,
  isUnauthorizedError,
  updatePortalNews,
  type PortalNewsPayload,
} from '../services/scoutService';
import {
  compressBannerWithStats,
  formatByteSize,
  isSafeImageUrlOrDataUrl,
} from '../utils/portalHelpers';
import {
  CalendarIcon,
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SaveIcon,
  SolidMegaphoneIcon,
  SpinnerIcon,
  TrashIcon,
  UploadIcon,
} from './ScoutIcons';
import { ScoutAlert } from './ScoutAlert';
import type { ScoutToastVariant } from './ScoutToast';

interface AdminNewsTabProps {
  lang: Language;
  newsItems: PortalNewsRecord[];
  seasonYear: string;
  onNewsChanged: (next: PortalNewsRecord[]) => void;
  onNotify?: (text: string, variant?: ScoutToastVariant, title?: string) => void;
}

interface NewsFormState {
  tagAr: string;
  tagFr: string;
  titleAr: string;
  titleFr: string;
  summaryAr: string;
  summaryFr: string;
  dateLabel: string;
  imageUrl: string;
  isCta: boolean;
  isPublished: boolean;
}

export function AdminNewsTab({
  lang,
  newsItems,
  seasonYear,
  onNewsChanged,
  onNotify,
}: AdminNewsTabProps) {
  const isAr = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<PortalNewsRecord[]>(newsItems);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortalNewsRecord | null>(null);
  const [form, setForm] = useState<NewsFormState>({
    tagAr: 'إعلان رسمي',
    tagFr: 'Annonce officielle',
    titleAr: '',
    titleFr: '',
    summaryAr: '',
    summaryFr: '',
    dateLabel: seasonYear,
    imageUrl: '',
    isCta: false,
    isPublished: true,
  });
  const [compressInfo, setCompressInfo] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PortalNewsRecord | null>(null);

  const syncItems = (next: PortalNewsRecord[]) => {
    setItems(next);
    onNewsChanged(next);
  };

  const loadNews = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminNews();
      syncItems(list);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Failed to load admin news:', err);
      setError(
        isAr
          ? 'تعذر تحميل قائمة الأخبار والإعلانات. يرجى المحاولة مرة أخرى.'
          : 'Impossible de charger les actualités et annonces.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      tagAr: 'إعلان رسمي',
      tagFr: 'Annonce officielle',
      titleAr: '',
      titleFr: '',
      summaryAr: '',
      summaryFr: '',
      dateLabel: new Date().toISOString().slice(0, 10),
      imageUrl: '',
      isCta: false,
      isPublished: true,
    });
    setCompressInfo(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: PortalNewsRecord) => {
    setEditingItem(item);
    setForm({
      tagAr: item.tagAr || 'إعلان رسمي',
      tagFr: item.tagFr || 'Annonce officielle',
      titleAr: item.titleAr,
      titleFr: item.titleFr,
      summaryAr: item.summaryAr,
      summaryFr: item.summaryFr,
      dateLabel: item.dateLabel || seasonYear,
      imageUrl: item.imageUrl || '',
      isCta: Boolean(item.isCta),
      isPublished: Boolean(item.isPublished),
    });
    setCompressInfo(null);
    setFormError(null);
    setModalOpen(true);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError(
        isAr ? 'يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).' : 'Veuillez sélectionner une image valide.'
      );
      return;
    }

    setCompressing(true);
    setFormError(null);
    setCompressInfo(null);
    try {
      const result = await compressBannerWithStats(file, 'balanced');
      if (!result) {
        setFormError(
          isAr
            ? 'تعذر ضغط الصورة لتناسب الحد المسموح به.'
            : 'Impossible de compresser l’image.'
        );
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: result.dataUrl }));
      setCompressInfo(
        isAr
          ? `تم تجهيز الصورة (${formatByteSize(result.originalBytes, lang)} ← ${formatByteSize(result.compressedBytes, lang)}، توفير ${result.savingsPercent}%).`
          : `Image optimisée (${formatByteSize(result.originalBytes, lang)} → ${formatByteSize(result.compressedBytes, lang)}, -${result.savingsPercent}%).`
      );
    } catch {
      setFormError(isAr ? 'حدث خطأ أثناء معالجة الصورة.' : 'Erreur lors du traitement de l’image.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const titleAr = form.titleAr.trim();
    const summaryAr = form.summaryAr.trim();
    const imageUrl = form.imageUrl.trim();

    if (!titleAr) {
      setFormError(isAr ? 'يرجى إدخال عنوان الخبر أو الإعلان.' : 'Veuillez saisir le titre.');
      return;
    }
    if (!summaryAr) {
      setFormError(isAr ? 'يرجى إدخال نص الخبر أو الإعلان.' : 'Veuillez saisir le résumé.');
      return;
    }
    if (imageUrl && !isSafeImageUrlOrDataUrl(imageUrl)) {
      setFormError(
        isAr
          ? 'رابط الصورة غير صالح. يرجى رفع صورة من الجهاز أو استخدام رابط https://'
          : 'URL d’image invalide.'
      );
      return;
    }

    const payload: PortalNewsPayload = {
      tagAr: form.tagAr.trim() || 'إعلان رسمي',
      tagFr: form.tagFr.trim() || form.tagAr.trim() || 'Annonce officielle',
      titleAr,
      titleFr: form.titleFr.trim() || titleAr,
      summaryAr,
      summaryFr: form.summaryFr.trim() || summaryAr,
      dateLabel: form.dateLabel.trim() || seasonYear,
      imageUrl,
      isCta: form.isCta,
      isPublished: form.isPublished,
    };

    setBusy(true);
    try {
      if (editingItem) {
        const updated = await updatePortalNews(editingItem.id, payload);
        syncItems(items.map((n) => (n.id === updated.id ? updated : n)));
        onNotify?.(
          isAr
            ? 'تم تحديث الخبر بنجاح وتطبيق التعديل على المنصة.'
            : 'Annonce mise à jour avec succès.',
          'success'
        );
      } else {
        const created = await createPortalNews(payload);
        syncItems([created, ...items]);
        onNotify?.(
          created.isPublished
            ? isAr
              ? 'تم نشر الخبر الجديد وظهوره على المنصة مباشرة.'
              : 'Nouvelle annonce publiée sur le portail.'
            : isAr
            ? 'تم حفظ الخبر كمسودة في الإدارة.'
            : 'Annonce enregistrée en brouillon.',
          'success'
        );
      }
      setModalOpen(false);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Save news failed:', err);
      setFormError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ الخبر.'
          : 'Impossible d’enregistrer l’annonce.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (item: PortalNewsRecord) => {
    setBusy(true);
    try {
      const updated = await updatePortalNews(item.id, {
        tagAr: item.tagAr,
        tagFr: item.tagFr,
        titleAr: item.titleAr,
        titleFr: item.titleFr,
        summaryAr: item.summaryAr,
        summaryFr: item.summaryFr,
        dateLabel: item.dateLabel,
        imageUrl: item.imageUrl ?? '',
        isCta: item.isCta,
        isPublished: !item.isPublished,
      });
      syncItems(items.map((n) => (n.id === updated.id ? updated : n)));
      onNotify?.(
        updated.isPublished
          ? isAr
            ? 'تم نشر الخبر على المنصة.'
            : 'Annonce publiée.'
          : isAr
          ? 'تم إخفاء الخبر مؤقتاً كمسودة.'
          : 'Annonce passée en brouillon.',
        updated.isPublished ? 'success' : 'warning'
      );
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Toggle publish news failed:', err);
      setError(isAr ? 'تعذر تحديث حالة النشر.' : 'Impossible de changer la visibilité.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await deletePortalNews(confirmDelete.id);
      syncItems(items.filter((n) => n.id !== confirmDelete.id));
      onNotify?.(
        isAr
          ? `تم حذف الإعلان "${confirmDelete.titleAr}".`
          : `Annonce "${confirmDelete.titleFr || confirmDelete.titleAr}" supprimée.`,
        'warning'
      );
      setConfirmDelete(null);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Delete news failed:', err);
      setError(isAr ? 'تعذر حذف الخبر.' : 'Impossible de supprimer l’annonce.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportDefaults = async () => {
    setBusy(true);
    setError(null);
    try {
      const createdList: PortalNewsRecord[] = [];
      for (const def of DEFAULT_PORTAL_NEWS) {
        const rec = await createPortalNews({
          tagAr: def.tagAr,
          tagFr: def.tagFr,
          titleAr: def.titleAr,
          titleFr: def.titleFr,
          summaryAr: def.summaryAr,
          summaryFr: def.summaryFr,
          dateLabel: seasonYear || def.dateLabel,
          imageUrl: def.imageUrl ?? '',
          isCta: def.isCta,
          isPublished: def.isPublished,
        });
        createdList.push(rec);
      }
      syncItems([...createdList, ...items]);
      onNotify?.(
        isAr
          ? 'تم استيراد الأخبار الافتراضية للتعديل عليها مباشرة.'
          : 'Annonces par défaut importées pour édition.',
        'success'
      );
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Import default news failed:', err);
      setError(isAr ? 'تعذر استيراد الأخبار الافتراضية.' : 'Impossible d’importer les annonces.');
    } finally {
      setBusy(false);
    }
  };

  const publishedCount = items.filter((n) => n.isPublished).length;
  const draftCount = items.length - publishedCount;
  const filteredItems =
    statusFilter === 'all'
      ? items
      : statusFilter === 'published'
      ? items.filter((n) => n.isPublished)
      : items.filter((n) => !n.isPublished);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FFF4EB] border border-[#FAD4B4] text-[#C4550B] flex items-center justify-center shrink-0">
            <SolidMegaphoneIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70] truncate">
              {isAr ? 'إدارة الأخبار والإعلانات' : 'Gestion des actualités et annonces'}
            </h2>
            <p className="text-[12px] text-[var(--scout-text-muted)] tabular-nums">
              {isAr
                ? `منشور: ${publishedCount} · مسودة: ${draftCount} · الإجمالي: ${items.length}`
                : `Publiées : ${publishedCount} · Brouillons : ${draftCount} · Total : ${items.length}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || busy}
            onClick={loadNews}
            className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
          >
            <RotateCcwIcon className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            data-testid="add-portal-news-btn"
            onClick={openCreateModal}
            className="scout-btn scout-btn-primary min-h-[38px] px-4 text-[13px]"
          >
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إضافة خبر / إعلان جديد' : 'Ajouter une annonce'}</span>
          </button>
        </div>
      </div>

      {/* Status Filter Strip */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-3 flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', ar: 'الكل', fr: 'Tout', count: items.length },
            { id: 'published', ar: 'منشور على المنصة', fr: 'Publiées', count: publishedCount },
            { id: 'draft', ar: 'مسودة (مخفي)', fr: 'Brouillons', count: draftCount },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                active
                  ? 'bg-[#073B70] border-[#073B70] text-white'
                  : 'bg-[#FAFBFD] border-[var(--scout-border)] text-[#243B53] hover:bg-[#EEF4FB]'
              }`}
            >
              <span>{isAr ? tab.ar : tab.fr}</span>
              <span className={`text-[11px] tabular-nums ${active ? 'text-blue-200' : 'text-[#64748B]'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <ScoutAlert
          variant="error"
          title={isAr ? 'تنبيه' : 'Erreur'}
          onDismiss={() => setError(null)}
          dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
        >
          {error}
        </ScoutAlert>
      )}

      {/* List */}
      {loading && items.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 text-center">
          <div className="inline-flex items-center gap-2.5 text-[13.5px] font-bold text-[#073B70]">
            <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
            <span>{isAr ? 'جاري تحميل الأخبار والإعلانات...' : 'Chargement des annonces...'}</span>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-[#FFF4EB] border border-[#FAD4B4] text-[#C4550B] flex items-center justify-center mx-auto">
            <SolidMegaphoneIcon className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
              {isAr ? 'لا توجد أخبار مضافة في الإدارة بعد' : 'Aucune annonce créée'}
            </h3>
            <p className="text-[13px] text-[var(--scout-text-muted)] leading-relaxed">
              {isAr
                ? 'تعرض المنصة حالياً الأخبار الافتراضية. يمكنك إضافة خبر جديد أو استيراد الأخبار الافتراضية لتعديلها وحفظها.'
                : 'Le portail affiche les annonces par défaut. Ajoutez-en de nouvelles ou importez-les pour les modifier.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={openCreateModal}
              className="scout-btn scout-btn-primary px-5 text-[13px]"
            >
              <PlusIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'إضافة خبر / إعلان جديد' : 'Ajouter une annonce'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleImportDefaults}
              className="scout-btn scout-btn-outline px-4 text-[13px]"
            >
              {busy ? <SpinnerIcon className="w-4 h-4 animate-spin" /> : <RotateCcwIcon className="w-4 h-4" />}
              <span>
                {isAr ? 'استيراد الأخبار الافتراضية للتعديل' : 'Importer les annonces par défaut'}
              </span>
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 text-center text-[13.5px] text-[var(--scout-text-muted)]">
          {isAr ? 'لا توجد نتائج ضمن هذا الفلتر.' : 'Aucune annonce pour ce filtre.'}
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
                  <th className="px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الصورة' : 'Image'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'العنوان والملخص' : 'Titre & résumé'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الوسم' : 'Tag'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'التاريخ' : 'Date'}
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
                {filteredItems.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={`border-b border-[#E2E8F0] transition-colors ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'
                    } hover:bg-[#EFF5FC]`}
                  >
                    <td className="px-3 py-2.5 text-center font-bold text-[#64748B] tabular-nums border-e border-[#E2E8F0]">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 text-center border-e border-[#E2E8F0] w-24">
                      <div className="w-20 h-12 rounded-md bg-[#073B70] overflow-hidden mx-auto border border-[var(--scout-border)] flex items-center justify-center text-white/70 text-[10px] font-bold">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={isAr ? item.titleAr : item.titleFr || item.titleAr}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{isAr ? 'بلاغ' : 'Note'}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[230px]">
                      <p className="font-extrabold text-[#073B70] leading-snug">
                        {isAr ? item.titleAr : item.titleFr || item.titleAr}
                      </p>
                      <p className="text-[11.5px] text-[#52657A] line-clamp-1 mt-0.5">
                        {isAr ? item.summaryAr : item.summaryFr || item.summaryAr}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]">
                        {isAr ? item.tagAr : item.tagFr || item.tagAr}
                      </span>
                      {item.isCta && (
                        <span className="ms-1.5 text-[10.5px] font-bold text-[#C4550B]">
                          {isAr ? '+ زر التسجيل' : '+ CTA'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#52657A] tabular-nums border-e border-[#E2E8F0] whitespace-nowrap">
                      {item.dateLabel || seasonYear}
                    </td>
                    <td className="px-3 py-2.5 text-center border-e border-[#E2E8F0] whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          item.isPublished
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.isPublished
                          ? isAr
                            ? 'منشور'
                            : 'Publié'
                          : isAr
                          ? 'مسودة'
                          : 'Brouillon'}
                      </span>
                    </td>
                    <td className="no-print px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTogglePublish(item)}
                          title={
                            item.isPublished
                              ? isAr
                                ? 'تحويل إلى مسودة'
                                : 'Passer en brouillon'
                              : isAr
                              ? 'نشر على المنصة'
                              : 'Publier'
                          }
                          className="w-8 h-8 rounded-md border border-[var(--scout-border)] text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                        >
                          {item.isPublished ? (
                            <EyeOffIcon className="w-3.5 h-3.5 text-slate-600" />
                          ) : (
                            <EyeIcon className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[11.5px]"
                        >
                          <PencilIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{isAr ? 'تعديل' : 'Modifier'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(item)}
                          aria-label={isAr ? 'حذف الإعلان' : 'Supprimer l’annonce'}
                          className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center transition-colors cursor-pointer"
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
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={
              editingItem
                ? isAr
                  ? 'تعديل الخبر أو الإعلان'
                  : 'Modifier l’annonce'
                : isAr
                ? 'إضافة خبر أو إعلان جديد'
                : 'Ajouter une annonce'
            }
          >
            <div className="bg-white rounded-2xl max-w-2xl w-full min-w-0 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border border-[var(--scout-border)]">
              <div className="shrink-0 px-5 py-3.5 border-b border-[var(--scout-border-subtle)] flex items-center justify-between gap-3 bg-[#FAFBFD]">
                <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70] truncate">
                  {editingItem
                    ? isAr
                      ? 'تعديل الخبر / الإعلان'
                      : 'Modifier l’annonce'
                    : isAr
                    ? 'إضافة خبر / إعلان جديد'
                    : 'Ajouter une nouvelle annonce'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Fermer'}
                  className="w-8 h-8 rounded-full bg-white border border-[var(--scout-border)] text-[#073B70] hover:bg-red-50 hover:text-red-600 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                {formError && (
                  <ScoutAlert variant="error" title={isAr ? 'تنبيه' : 'Erreur'}>
                    {formError}
                  </ScoutAlert>
                )}

                {/* Tag & Date */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'الوسم / التصنيف (عربي)' : 'Étiquette (arabe)'}
                    </label>
                    <input
                      type="text"
                      value={form.tagAr}
                      onChange={(e) => setForm((prev) => ({ ...prev, tagAr: e.target.value }))}
                      placeholder={isAr ? 'إعلان رسمي' : 'Annonce officielle'}
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'الوسم (فرنسي)' : 'Étiquette (français)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.tagFr}
                      onChange={(e) => setForm((prev) => ({ ...prev, tagFr: e.target.value }))}
                      placeholder="Annonce officielle"
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'التاريخ / الموسم' : 'Date / Saison'}
                    </label>
                    <input
                      type="text"
                      value={form.dateLabel}
                      onChange={(e) => setForm((prev) => ({ ...prev, dateLabel: e.target.value }))}
                      placeholder="2026-05-01"
                      className="scout-input"
                    />
                  </div>
                </div>

                {/* Titles */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'عنوان الخبر (بالعربية) *' : 'Titre (arabe) *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.titleAr}
                      onChange={(e) => setForm((prev) => ({ ...prev, titleAr: e.target.value }))}
                      placeholder={isAr ? 'مثال: بلاغ انطلاق الموسم الكشفي' : 'Ex : Ouverture de la saison'}
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'عنوان الخبر (بالفرنسية)' : 'Titre (français)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.titleFr}
                      onChange={(e) => setForm((prev) => ({ ...prev, titleFr: e.target.value }))}
                      placeholder="Ex: Ouverture de la saison"
                      className="scout-input"
                    />
                  </div>
                </div>

                {/* Summaries */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'نص الخبر / الملخص (بالعربية) *' : 'Résumé (arabe) *'}
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={form.summaryAr}
                      onChange={(e) => setForm((prev) => ({ ...prev, summaryAr: e.target.value }))}
                      placeholder={isAr ? 'اكتب تفاصيل الخبر أو الإعلان...' : 'Contenu de l’annonce...'}
                      className="scout-input resize-y"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'نص الخبر (بالفرنسية)' : 'Résumé (français)'}
                    </label>
                    <textarea
                      rows={4}
                      dir="ltr"
                      value={form.summaryFr}
                      onChange={(e) => setForm((prev) => ({ ...prev, summaryFr: e.target.value }))}
                      placeholder="Contenu en français..."
                      className="scout-input resize-y"
                    />
                  </div>
                </div>

                {/* Optional Cover Image */}
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[var(--scout-border)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[12px] font-bold text-[#073B70]">
                      {isAr ? 'صورة مرفقة (اختياري)' : 'Image de couverture (optionnel)'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={compressing}
                        onClick={() => fileInputRef.current?.click()}
                        className="scout-btn scout-btn-navy min-h-[32px] px-3 text-[11.5px]"
                      >
                        {compressing ? (
                          <SpinnerIcon className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UploadIcon className="w-3.5 h-3.5" />
                        )}
                        <span>{isAr ? 'رفع صورة' : 'Importer'}</span>
                      </button>
                      {form.imageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, imageUrl: '' }));
                            setCompressInfo(null);
                          }}
                          className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[11.5px] text-red-700 border-red-200 hover:bg-red-50"
                        >
                          {isAr ? 'إزالة' : 'Retirer'}
                        </button>
                      )}
                    </div>
                  </div>
                  {form.imageUrl && (
                    <div className="aspect-[16/9] max-h-[160px] w-full rounded-lg overflow-hidden bg-[#073B70]">
                      <img
                        src={form.imageUrl}
                        alt="preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <input
                    type="text"
                    dir="ltr"
                    value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, imageUrl: e.target.value }));
                      setCompressInfo(null);
                    }}
                    placeholder={
                      form.imageUrl.startsWith('data:')
                        ? isAr
                          ? 'تم رفع صورة مضغوطة بنجاح'
                          : 'Image importée'
                        : 'https://example.com/news.jpg'
                    }
                    className="scout-input text-[12px]"
                  />
                  {compressInfo && (
                    <p className="text-[11.5px] font-semibold text-emerald-700">{compressInfo}</p>
                  )}
                </div>

                {/* Options Toggles */}
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-[var(--scout-border)] bg-[#FAFBFD] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, isPublished: e.target.checked }))
                      }
                      className="accent-[#073B70] w-4 h-4"
                    />
                    <span className="text-[12.5px] font-bold text-[#073B70]">
                      {isAr ? 'منشور على المنصة' : 'Publié sur le portail'}
                    </span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-[var(--scout-border)] bg-[#FAFBFD] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isCta}
                      onChange={(e) => setForm((prev) => ({ ...prev, isCta: e.target.checked }))}
                      className="accent-[#F47721] w-4 h-4"
                    />
                    <span className="text-[12.5px] font-bold text-[#073B70]">
                      {isAr ? 'إظهار زر التسجيل' : 'Afficher le bouton d’inscription'}
                    </span>
                  </label>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-[var(--scout-border-subtle)] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setModalOpen(false)}
                    className="scout-btn scout-btn-outline min-h-[40px] px-4 text-[13px]"
                  >
                    {isAr ? 'إلغاء' : 'Annuler'}
                  </button>
                  <button
                    type="submit"
                    disabled={busy || compressing}
                    data-testid="save-portal-news-btn"
                    className="scout-btn scout-btn-primary min-h-[40px] px-5 text-[13px]"
                  >
                    {busy ? (
                      <SpinnerIcon className="w-4 h-4 animate-spin" />
                    ) : (
                      <SaveIcon className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {editingItem
                        ? isAr
                          ? 'حفظ التعديلات'
                          : 'Enregistrer'
                        : isAr
                        ? 'حفظ ونشر الخبر'
                        : 'Enregistrer l’annonce'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      {confirmDelete &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white rounded-[var(--radius-lg)] max-w-md w-full p-6 space-y-4 border border-red-200 shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                  <TrashIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-start">
                  <h3 className="font-[var(--font-display)] font-extrabold text-[16.5px] text-[#073B70]">
                    {isAr ? 'تأكيد حذف الخبر' : 'Confirmer la suppression'}
                  </h3>
                  <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                    {isAr
                      ? `هل أنت متأكد من حذف "${confirmDelete.titleAr}" نهائياً؟`
                      : `Supprimer définitivement "${confirmDelete.titleFr || confirmDelete.titleAr}" ?`}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--scout-border-subtle)]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(null)}
                  className="scout-btn scout-btn-outline min-h-[38px] px-4 text-[13px]"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmDelete}
                  className="scout-btn bg-red-600 hover:bg-red-700 text-white min-h-[38px] px-5 text-[13px]"
                >
                  <TrashIcon className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'تأكيد الحذف' : 'Supprimer'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
