import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_ACTIVITIES,
  type ActivityCategory,
  type Language,
  type PortalActivityRecord,
} from '../types/scout';
import {
  createPortalActivity,
  deletePortalActivity,
  fetchAdminPortalActivities,
  isUnauthorizedError,
  updatePortalActivity,
  type PortalActivityPayload,
} from '../services/scoutService';
import {
  compressBannerWithStats,
  formatByteSize,
  isSafeImageUrlOrDataUrl,
} from '../utils/portalHelpers';
import {
  CalendarIcon,
  CameraIcon,
  CloseIcon,
  ImageFrameIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SaveIcon,
  SpinnerIcon,
  TrashIcon,
  UploadIcon,
  UsersIcon,
} from './ScoutIcons';
import { ScoutAlert } from './ScoutAlert';
import type { ScoutToastVariant } from './ScoutToast';

interface AdminGalleryTabProps {
  lang: Language;
  activities: PortalActivityRecord[];
  onActivitiesChanged: (next: PortalActivityRecord[]) => void;
  onNotify?: (text: string, variant?: ScoutToastVariant, title?: string) => void;
}

const CATEGORY_META: Record<
  ActivityCategory,
  { ar: string; fr: string; badgeClass: string }
> = {
  camp: {
    ar: 'مخيمات ورحلات',
    fr: 'Camps & sorties',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  community: {
    ar: 'خدمة مجتمعية',
    fr: 'Service communautaire',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  training: {
    ar: 'تكوين وتدريب',
    fr: 'Formation',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  cultural: {
    ar: 'ثقافي وفني',
    fr: 'Culturel & artistique',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
};

interface FormState {
  titleAr: string;
  titleFr: string;
  descriptionAr: string;
  descriptionFr: string;
  category: ActivityCategory;
  date: string;
  locationAr: string;
  locationFr: string;
  imageUrl: string;
  participantsCount: string;
}

const EMPTY_FORM: FormState = {
  titleAr: '',
  titleFr: '',
  descriptionAr: '',
  descriptionFr: '',
  category: 'camp',
  date: new Date().toISOString().slice(0, 10),
  locationAr: 'جمعة سحيم — إقليم آسفي',
  locationFr: 'Jemaat Shaim — Safi',
  imageUrl: '',
  participantsCount: '0',
};

export function AdminGalleryTab({
  lang,
  activities,
  onActivitiesChanged,
  onNotify,
}: AdminGalleryTabProps) {
  const isAr = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<PortalActivityRecord[]>(activities);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<'all' | ActivityCategory>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortalActivityRecord | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [compressInfo, setCompressInfo] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<PortalActivityRecord | null>(null);

  const syncItems = (next: PortalActivityRecord[]) => {
    setItems(next);
    onActivitiesChanged(next);
  };

  const loadActivities = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminPortalActivities();
      syncItems(list);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Failed to load portal activities:', err);
      setError(
        isAr
          ? 'تعذر تحميل قائمة أنشطتنا ومعرض الصور. يرجى المحاولة مرة أخرى.'
          : 'Impossible de charger les activités et photos.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      date: new Date().toISOString().slice(0, 10),
    });
    setCompressInfo(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: PortalActivityRecord) => {
    setEditingItem(item);
    setForm({
      titleAr: item.titleAr,
      titleFr: item.titleFr,
      descriptionAr: item.descriptionAr,
      descriptionFr: item.descriptionFr,
      category: item.category,
      date: item.date || '',
      locationAr: item.locationAr || '',
      locationFr: item.locationFr || '',
      imageUrl: item.imageUrl || '',
      participantsCount: String(item.participantsCount ?? 0),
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
            ? 'تعذر ضغط الصورة لتناسب الحد المسموح به. يرجى تجربة صورة أصغر حجماً.'
            : 'Impossible de compresser l’image. Veuillez essayer une image plus légère.'
        );
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: result.dataUrl }));
      setCompressInfo(
        isAr
          ? `تم تجهيز الصورة بنجاح (${formatByteSize(result.originalBytes, lang)} ← ${formatByteSize(result.compressedBytes, lang)}، توفير ${result.savingsPercent}%).`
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
    const descriptionAr = form.descriptionAr.trim();
    const imageUrl = form.imageUrl.trim();
    const participantsCount = Math.max(0, Math.floor(Number(form.participantsCount) || 0));

    if (!titleAr) {
      setFormError(isAr ? 'يرجى إدخال عنوان النشاط بالعربية.' : 'Veuillez saisir le titre en arabe.');
      return;
    }
    if (!descriptionAr) {
      setFormError(isAr ? 'يرجى إدخال وصف النشاط.' : 'Veuillez saisir la description.');
      return;
    }
    if (imageUrl && !isSafeImageUrlOrDataUrl(imageUrl)) {
      setFormError(
        isAr
          ? 'رابط الصورة غير صالح. يرجى رفع صورة من جهازك أو استخدام رابط يبدأ بـ https://'
          : 'URL d’image invalide. Téléversez une image ou utilisez un lien https://'
      );
      return;
    }

    const payload: PortalActivityPayload = {
      titleAr,
      titleFr: form.titleFr.trim() || titleAr,
      descriptionAr,
      descriptionFr: form.descriptionFr.trim() || descriptionAr,
      category: form.category,
      date: form.date.trim(),
      locationAr: form.locationAr.trim(),
      locationFr: form.locationFr.trim() || form.locationAr.trim(),
      imageUrl,
      participantsCount,
    };

    setBusy(true);
    try {
      if (editingItem) {
        const updated = await updatePortalActivity(editingItem.id, payload);
        syncItems(items.map((it) => (it.id === updated.id ? updated : it)));
        onNotify?.(
          isAr
            ? 'تم تحديث النشاط والصورة وظهورهما مباشرة على المنصة.'
            : 'Activité et photo mises à jour sur le portail.',
          'success'
        );
      } else {
        const created = await createPortalActivity(payload);
        syncItems([created, ...items]);
        onNotify?.(
          isAr
            ? 'تم إضافة النشاط والصورة وظهورهما مباشرة على المنصة.'
            : 'Nouvelle activité ajoutée et visible sur le portail.',
          'success'
        );
      }
      setModalOpen(false);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Save portal activity failed:', err);
      setFormError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ النشاط. يرجى المحاولة مجدداً.'
          : 'Impossible d’enregistrer l’activité.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await deletePortalActivity(confirmDelete.id);
      syncItems(items.filter((it) => it.id !== confirmDelete.id));
      onNotify?.(
        isAr
          ? `تم حذف النشاط "${confirmDelete.titleAr}" من المنصة.`
          : `Activité "${confirmDelete.titleFr || confirmDelete.titleAr}" supprimée.`,
        'warning'
      );
      setConfirmDelete(null);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Delete portal activity failed:', err);
      setError(isAr ? 'تعذر حذف النشاط.' : 'Impossible de supprimer l’activité.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportDefaults = async () => {
    setBusy(true);
    setError(null);
    try {
      const createdList: PortalActivityRecord[] = [];
      for (const def of DEFAULT_ACTIVITIES) {
        const rec = await createPortalActivity({
          titleAr: def.titleAr,
          titleFr: def.titleFr,
          descriptionAr: def.descriptionAr,
          descriptionFr: def.descriptionFr,
          category: def.category,
          date: def.date,
          locationAr: def.locationAr,
          locationFr: def.locationFr,
          imageUrl: def.imageUrl ?? '',
          participantsCount: def.participantsCount,
        });
        createdList.push(rec);
      }
      syncItems([...createdList, ...items]);
      onNotify?.(
        isAr
          ? 'تم استيراد الأنشطة الافتراضية بنجاح ويمكنك الآن تعديلها أو إضافة صور جديدة.'
          : 'Activités par défaut importées avec succès.',
        'success'
      );
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      console.error('Import default activities failed:', err);
      setError(
        isAr ? 'تعذر استيراد الأنشطة الافتراضية.' : 'Impossible d’importer les activités par défaut.'
      );
    } finally {
      setBusy(false);
    }
  };

  const filteredItems =
    filterCat === 'all' ? items : items.filter((it) => it.category === filterCat);

  const countByCat = (cat: ActivityCategory) => items.filter((it) => it.category === cat).length;

  return (
    <div className="space-y-4">
      {/* Top Action Toolbar */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#EEF4FB] border border-[#D4E2F1] text-[#073B70] flex items-center justify-center shrink-0">
            <CameraIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70] truncate">
              {isAr ? 'إدارة أنشطتنا ومعرض الصور' : 'Gestion de nos activités et galerie'}
            </h2>
            <p className="text-[12px] text-[var(--scout-text-muted)]">
              {isAr
                ? `إجمالي الأنشطة والصور المنشورة على المنصة: ${items.length}`
                : `Total des activités publiées sur le portail : ${items.length}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || busy}
            onClick={loadActivities}
            className="scout-btn scout-btn-outline min-h-[38px] px-3 text-[12.5px]"
          >
            <RotateCcwIcon className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            data-testid="add-gallery-activity-btn"
            onClick={openCreateModal}
            className="scout-btn scout-btn-primary min-h-[38px] px-4 text-[13px]"
          >
            <PlusIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إضافة نشاط / صورة جديدة' : 'Ajouter une activité / photo'}</span>
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-3 flex flex-wrap items-center gap-2">
        {(['all', 'camp', 'community', 'training', 'cultural'] as const).map((cat) => {
          const active = filterCat === cat;
          const label = cat === 'all' ? (isAr ? 'الكل' : 'Tout') : isAr ? CATEGORY_META[cat].ar : CATEGORY_META[cat].fr;
          const count = cat === 'all' ? items.length : countByCat(cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                active
                  ? 'bg-[#073B70] border-[#073B70] text-white'
                  : 'bg-[#FAFBFD] border-[var(--scout-border)] text-[#243B53] hover:bg-[#EEF4FB]'
              }`}
            >
              <span>{label}</span>
              <span className={`text-[11px] tabular-nums ${active ? 'text-blue-200' : 'text-[#64748B]'}`}>
                {count}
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

      {/* Content Grid */}
      {loading && items.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-12 text-center">
          <div className="inline-flex items-center gap-2.5 text-[13.5px] font-bold text-[#073B70]">
            <SpinnerIcon className="w-4 h-4 animate-spin text-[#F47721]" />
            <span>{isAr ? 'جاري تحميل الأنشطة والصور...' : 'Chargement de la galerie...'}</span>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-[#F3F6FA] border border-[var(--scout-border)] text-[#073B70] flex items-center justify-center mx-auto">
            <ImageFrameIcon className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
              {isAr ? 'لا توجد أنشطة مضافة بعد' : 'Aucune activité ajoutée'}
            </h3>
            <p className="text-[13px] text-[var(--scout-text-muted)] leading-relaxed">
              {isAr
                ? 'تعرض المنصة حالياً الأنشطة الافتراضية. يمكنك إضافة صور وأنشطة جديدة مباشرة أو استيراد الأنشطة الافتراضية للتعديل عليها.'
                : 'Le portail affiche actuellement les activités par défaut. Ajoutez vos propres photos ou importez-les pour les modifier.'}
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
              <span>{isAr ? 'إضافة نشاط / صورة جديدة' : 'Ajouter une activité / photo'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleImportDefaults}
              className="scout-btn scout-btn-outline px-4 text-[13px]"
            >
              {busy ? <SpinnerIcon className="w-4 h-4 animate-spin" /> : <RotateCcwIcon className="w-4 h-4" />}
              <span>{isAr ? 'استيراد الأنشطة الافتراضية' : 'Importer les activités par défaut'}</span>
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-10 text-center text-[13.5px] text-[var(--scout-text-muted)]">
          {isAr ? 'لا توجد أنشطة ضمن هذا التصنيف.' : 'Aucune activité dans cette catégorie.'}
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
                    {isAr ? 'الصورة' : 'Photo'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'عنوان النشاط والوصف' : 'Activité'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'التصنيف' : 'Catégorie'}
                  </th>
                  <th className="px-3 py-3 font-extrabold whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'التاريخ والمكان' : 'Date & lieu'}
                  </th>
                  <th className="px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'المشاركون' : 'Participants'}
                  </th>
                  <th className="no-print px-3 py-3 font-extrabold text-center whitespace-nowrap border-b border-[#062F5A]">
                    {isAr ? 'الإجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item, idx) => {
                  const meta = CATEGORY_META[item.category];
                  return (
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
                        <div className="w-20 h-12 rounded-md bg-[#073B70] overflow-hidden mx-auto border border-[var(--scout-border)] flex items-center justify-center">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={isAr ? item.titleAr : item.titleFr || item.titleAr}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <CameraIcon className="w-5 h-5 text-white/75" />
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 border-e border-[#E2E8F0] min-w-[220px]">
                        <p className="font-extrabold text-[#073B70] leading-snug">
                          {isAr ? item.titleAr : item.titleFr || item.titleAr}
                        </p>
                        <p className="text-[11.5px] text-[#52657A] line-clamp-1 mt-0.5">
                          {isAr ? item.descriptionAr : item.descriptionFr || item.descriptionAr}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${meta.badgeClass}`}>
                          {isAr ? meta.ar : meta.fr}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 border-e border-[#E2E8F0] whitespace-nowrap">
                        <p className="font-bold text-[#073B70] tabular-nums">{item.date || '—'}</p>
                        <p className="text-[11.5px] text-[#52657A]">
                          {(isAr ? item.locationAr : item.locationFr || item.locationAr) || '—'}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-center font-extrabold text-[#073B70] tabular-nums border-e border-[#E2E8F0] whitespace-nowrap">
                        {item.participantsCount > 0 ? item.participantsCount : '—'}
                      </td>
                      <td className="no-print px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title={isAr ? 'تعديل' : 'Modifier'}
                            className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[11.5px]"
                          >
                            <PencilIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{isAr ? 'تعديل' : 'Modifier'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(item)}
                            aria-label={isAr ? 'حذف النشاط' : 'Supprimer l’activité'}
                            className="w-8 h-8 rounded-md bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center transition-colors cursor-pointer"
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
            className="fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={
              editingItem
                ? isAr
                  ? 'تعديل نشاط وصورة'
                  : 'Modifier une activité'
                : isAr
                ? 'إضافة نشاط / صورة جديدة'
                : 'Ajouter une activité / photo'
            }
          >
            <div className="bg-white rounded-2xl max-w-2xl w-full min-w-0 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border border-[var(--scout-border)]">
              <div className="shrink-0 px-5 py-3.5 border-b border-[var(--scout-border-subtle)] flex items-center justify-between gap-3 bg-[#FAFBFD]">
                <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70] truncate">
                  {editingItem
                    ? isAr
                      ? 'تعديل النشاط والصورة'
                      : 'Modifier l’activité et la photo'
                    : isAr
                    ? 'إضافة نشاط / صورة جديدة إلى قسم أنشطتنا'
                    : 'Ajouter une activité / photo à la galerie'}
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

                {/* Image Upload & Preview */}
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[var(--scout-border)] space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-[12.5px] font-bold text-[#073B70]">
                      {isAr ? 'صورة النشاط' : 'Photo de l’activité'}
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
                        className="scout-btn scout-btn-navy min-h-[34px] px-3 text-[12px]"
                      >
                        {compressing ? (
                          <SpinnerIcon className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UploadIcon className="w-3.5 h-3.5" />
                        )}
                        <span>{isAr ? 'رفع صورة من الجهاز' : 'Importer une photo'}</span>
                      </button>
                      {form.imageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, imageUrl: '' }));
                            setCompressInfo(null);
                          }}
                          className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[12px] text-red-700 border-red-200 hover:bg-red-50"
                        >
                          {isAr ? 'إزالة' : 'Retirer'}
                        </button>
                      )}
                    </div>
                  </div>

                  {form.imageUrl ? (
                    <div className="aspect-[16/9] max-h-[210px] w-full rounded-lg overflow-hidden bg-[#073B70] border border-[var(--scout-border)]">
                      <img
                        src={form.imageUrl}
                        alt={form.titleAr || 'preview'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="h-[110px] rounded-lg border-2 border-dashed border-[#CBD5E1] bg-white flex flex-col items-center justify-center text-[#64748B] gap-1 cursor-pointer hover:border-[#F47721] hover:text-[#073B70] transition-colors"
                    >
                      <CameraIcon className="w-6 h-6" />
                      <span className="text-[12px] font-semibold">
                        {isAr ? 'اضغط لاختيار صورة أو الصق رابطاً أسفله' : 'Cliquez pour choisir une image ou collez un lien'}
                      </span>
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
                          ? 'تم رفع صورة مضغوطة من الجهاز بنجاح'
                          : 'Image importée depuis l’appareil'
                        : 'https://example.com/photo.jpg'
                    }
                    className="scout-input text-[12.5px]"
                  />

                  {compressInfo && (
                    <p className="text-[11.5px] font-semibold text-emerald-700">{compressInfo}</p>
                  )}
                </div>

                {/* Titles */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'عنوان النشاط (بالعربية) *' : 'Titre en arabe *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.titleAr}
                      onChange={(e) => setForm((prev) => ({ ...prev, titleAr: e.target.value }))}
                      placeholder={isAr ? 'مثال: المخيم الربيعي للأشبال' : 'Ex : Camp de printemps'}
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'عنوان النشاط (بالفرنسية)' : 'Titre en français'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.titleFr}
                      onChange={(e) => setForm((prev) => ({ ...prev, titleFr: e.target.value }))}
                      placeholder="Ex: Camp de printemps"
                      className="scout-input"
                    />
                  </div>
                </div>

                {/* Category, Date, Participants */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'التصنيف' : 'Catégorie'}
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, category: e.target.value as ActivityCategory }))
                      }
                      className="scout-input"
                    >
                      {(['camp', 'community', 'training', 'cultural'] as const).map((cat) => (
                        <option key={cat} value={cat}>
                          {isAr ? CATEGORY_META[cat].ar : CATEGORY_META[cat].fr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'تاريخ النشاط' : 'Date'}
                    </label>
                    <input
                      type="date"
                      value={form.date}
                      onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'عدد المشاركين' : 'Participants'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={form.participantsCount}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, participantsCount: e.target.value }))
                      }
                      className="scout-input tabular-nums"
                    />
                  </div>
                </div>

                {/* Locations */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'المكان (بالعربية)' : 'Lieu (arabe)'}
                    </label>
                    <input
                      type="text"
                      value={form.locationAr}
                      onChange={(e) => setForm((prev) => ({ ...prev, locationAr: e.target.value }))}
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'المكان (بالفرنسية)' : 'Lieu (français)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.locationFr}
                      onChange={(e) => setForm((prev) => ({ ...prev, locationFr: e.target.value }))}
                      className="scout-input"
                    />
                  </div>
                </div>

                {/* Descriptions */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'وصف النشاط (بالعربية) *' : 'Description (arabe) *'}
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={form.descriptionAr}
                      onChange={(e) => setForm((prev) => ({ ...prev, descriptionAr: e.target.value }))}
                      placeholder={isAr ? 'اكتب ملخصاً عن أهداف النشاط وفقراته...' : 'Résumé de l’activité...'}
                      className="scout-input resize-y"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#073B70] mb-1">
                      {isAr ? 'وصف النشاط (بالفرنسية)' : 'Description (français)'}
                    </label>
                    <textarea
                      rows={3}
                      dir="ltr"
                      value={form.descriptionFr}
                      onChange={(e) => setForm((prev) => ({ ...prev, descriptionFr: e.target.value }))}
                      placeholder="Résumé en français..."
                      className="scout-input resize-y"
                    />
                  </div>
                </div>

                {/* Footer Actions */}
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
                    data-testid="save-gallery-activity-btn"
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
                        ? 'نشر في قسم أنشطتنا'
                        : 'Publier dans la galerie'}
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
                    {isAr ? 'تأكيد حذف النشاط والصورة' : 'Confirmer la suppression'}
                  </h3>
                  <p className="text-[13px] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
                    {isAr
                      ? `هل أنت متأكد من حذف "${confirmDelete.titleAr}" من قسم أنشطتنا؟`
                      : `Supprimer "${confirmDelete.titleFr || confirmDelete.titleAr}" de la galerie ?`}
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
