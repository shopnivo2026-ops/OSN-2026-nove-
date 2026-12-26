import {
  ImageFrameIcon,
  RotateCcwIcon,
  SaveIcon,
  SlidersIcon,
  UploadIcon,
} from './ScoutIcons';
import { ScoutAlert } from './ScoutAlert';
import { useEffect, useMemo, useState } from 'react';
import { saveSiteImage } from '../services/scoutService';
import {
  DEFAULT_SITE_IMAGES,
  type Language,
  type SiteImages,
} from '../types/scout';
import {
  compressBannerWithStats,
  estimateDataUrlBytes,
  formatByteSize,
  isSafeImageUrlOrDataUrl,
  type CompressedImageResult,
  type CompressionPreset,
} from '../utils/portalHelpers';

interface AdminMediaTabProps {
  lang: Language;
  siteImages: SiteImages;
  onSiteImagesUpdated: (next: SiteImages) => void;
}

export function AdminMediaTab({
  lang,
  siteImages,
  onSiteImagesUpdated,
}: AdminMediaTabProps) {
  const isAr = lang === 'ar';
  const [heroDraft, setHeroDraft] = useState(siteImages.heroImageUrl);
  const [preset, setPreset] = useState<CompressionPreset>('balanced');
  const [compressionInfo, setCompressionInfo] = useState<CompressedImageResult | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setHeroDraft(siteImages.heroImageUrl);
    setCompressionInfo(null);
  }, [siteImages.heroImageUrl]);

  const currentDataBytes = useMemo(() => {
    if (!heroDraft.startsWith('data:image/')) return null;
    return estimateDataUrlBytes(heroDraft);
  }, [heroDraft]);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setStatusMsg(null);
    setCompressing(true);
    try {
      const result = await compressBannerWithStats(file, preset);
      if (!result) {
        setStatusMsg({
          type: 'err',
          text: isAr
            ? 'تعذر ضغط الصورة لتناسب الحد المسموح (240KB). اختر نمط ضغط فائق الخفة أو صورة أصغر.'
            : "Impossible de compresser l'image (max 240 Ko). Essayez le mode ultra léger.",
        });
        return;
      }
      setHeroDraft(result.dataUrl);
      setCompressionInfo(result);
    } finally {
      setCompressing(false);
    }
  };

  const handleRecompressExisting = async () => {
    if (!heroDraft.startsWith('data:image/')) return;
    setStatusMsg(null);
    setCompressing(true);
    try {
      const result = await compressBannerWithStats(heroDraft, preset);
      if (!result) {
        setStatusMsg({
          type: 'err',
          text: isAr
            ? 'تعذر إعادة ضغط الصورة الحالية بهذا النمط.'
            : "Impossible de recompresser l'image actuelle.",
        });
        return;
      }
      setHeroDraft(result.dataUrl);
      setCompressionInfo(result);
      setStatusMsg({
        type: 'ok',
        text: isAr
          ? `تم ضغط الصورة بنجاح إلى ${formatByteSize(result.compressedBytes, lang)} (${result.format.toUpperCase()})، انقر "حفظ الصورة" لاعتمادها.`
          : `Image compressée à ${formatByteSize(result.compressedBytes, lang)} (${result.format.toUpperCase()}). Cliquez sur Enregistrer.`,
      });
    } finally {
      setCompressing(false);
    }
  };

  const handleSaveHero = async (value: string) => {
    const trimmed = value.trim();
    if (!isSafeImageUrlOrDataUrl(trimmed)) {
      setStatusMsg({
        type: 'err',
        text: isAr
          ? 'يرجى إدخال رابط صورة صالح (https://) أو رفع صورة من جهازك.'
          : 'Veuillez saisir un lien https:// valide ou importer une image.',
      });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      await saveSiteImage('hero', trimmed);
      onSiteImagesUpdated({
        ...siteImages,
        heroImageUrl: trimmed,
      });
      setStatusMsg({
        type: 'ok',
        text: isAr
          ? 'تم تحديث صورة خلفية بوابة التسجيل بنجاح.'
          : "Image d'arrière-plan mise à jour avec succès.",
      });
    } catch (err) {
      console.error('Failed updating hero image:', err);
      setStatusMsg({
        type: 'err',
        text: isAr
          ? 'تعذر حفظ الصورة. تأكد من صلاحيات المدير.'
          : "Impossible d'enregistrer l'image.",
      });
    } finally {
      setBusy(false);
    }
  };

  const presetOptions: { id: CompressionPreset; labelAr: string; labelFr: string; hintAr: string; hintFr: string }[] = [
    {
      id: 'ultra_light',
      labelAr: 'فائق الخفة (أسرع تحميل)',
      labelFr: 'Ultra léger (chargement maximal)',
      hintAr: '≤ 72 ك.ب',
      hintFr: '≤ 72 Ko',
    },
    {
      id: 'balanced',
      labelAr: 'متوازن (موصى به)',
      labelFr: 'Équilibré (recommandé)',
      hintAr: '≤ 108 ك.ب',
      hintFr: '≤ 108 Ko',
    },
    {
      id: 'high',
      labelAr: 'دقة عالية مضغوطة',
      labelFr: 'Haute qualité compressée',
      hintAr: '≤ 180 ك.ب',
      hintFr: '≤ 180 Ko',
    },
  ];

  return (
    <div className="max-w-2xl space-y-4">
      {statusMsg && (
        <ScoutAlert
          variant={statusMsg.type === 'ok' ? 'success' : 'error'}
          onDismiss={() => setStatusMsg(null)}
          dismissLabel={isAr ? 'إغلاق التنبيه' : 'Fermer'}
        >
          {statusMsg.text}
        </ScoutAlert>
      )}

      <div className="scout-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-[var(--font-display)] font-bold text-[1.15rem] text-[#073B70] flex items-center gap-2">
              <ImageFrameIcon className="w-4.5 h-4.5 text-[#F47721] shrink-0" />
              <span>
                {isAr ? 'صورة خلفية بوابة التسجيل' : "Image d'arrière-plan du portail"}
              </span>
            </h2>
            <p className="text-[13px] text-[var(--scout-text-muted)] mt-1">
              {isAr
                ? 'تظهر خلف العنوان الرئيسي وعدادات المنخرطين مع ضغط تلقائي ذكي (WebP / JPEG) لتسريع التصفح.'
                : 'Affichée en arrière-plan avec compression automatique WebP/JPEG pour un chargement rapide.'}
            </p>
          </div>
          {currentDataBytes !== null && (
            <span
              data-testid="hero-image-size-badge"
              className="text-[11.5px] font-extrabold text-[#073B70] bg-[#EEF4FC] border border-[#D4E2F2] rounded-md px-2.5 py-1 tabular-nums"
            >
              {isAr
                ? `الحجم الحالي: ${formatByteSize(currentDataBytes, lang)}`
                : `Taille actuelle : ${formatByteSize(currentDataBytes, lang)}`}
            </span>
          )}
        </div>

        {/* Compression Preset Selector */}
        <div className="rounded-lg bg-[#F7F9FC] border border-[var(--scout-border-subtle)] p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#073B70]">
            <SlidersIcon className="w-3.5 h-3.5 text-[#F47721]" />
            <span>{isAr ? 'مستوى ضغط الصور الذكي:' : 'Niveau de compression intelligent :'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {presetOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`compression-preset-${opt.id}`}
                onClick={() => setPreset(opt.id)}
                className={`text-start rounded-lg px-3 py-2 border text-[12px] transition-colors cursor-pointer ${
                  preset === opt.id
                    ? 'bg-[#073B70] border-[#073B70] text-white'
                    : 'bg-white border-[var(--scout-border)] text-[#073B70] hover:border-[#F47721]'
                }`}
              >
                <div className="font-bold leading-snug">
                  {isAr ? opt.labelAr : opt.labelFr}
                </div>
                <div
                  className={`text-[11px] font-semibold mt-0.5 tabular-nums ${
                    preset === opt.id ? 'text-amber-200' : 'text-[var(--scout-text-muted)]'
                  }`}
                >
                  {isAr ? opt.hintAr : opt.hintFr}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="aspect-[16/9] rounded-lg overflow-hidden bg-[#F3F6FA] border border-[var(--scout-border)]">
          {isSafeImageUrlOrDataUrl(heroDraft) ? (
            <img
              src={heroDraft}
              alt={isAr ? 'صورة خلفية بوابة التسجيل' : "Image d'arrière-plan"}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              <ImageFrameIcon className="w-10 h-10" />
            </div>
          )}
        </div>

        {compressionInfo && (
          <div
            data-testid="compression-savings-report"
            className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-emerald-900"
          >
            <span className="font-bold">
              {isAr
                ? `تم الضغط (${compressionInfo.format.toUpperCase()} • ${compressionInfo.width}×${compressionInfo.height}):`
                : `Compressée (${compressionInfo.format.toUpperCase()} • ${compressionInfo.width}×${compressionInfo.height}) :`}
            </span>
            <span className="font-[var(--font-mono)] font-bold tabular-nums" dir="ltr">
              {formatByteSize(compressionInfo.originalBytes, lang)} →{' '}
              {formatByteSize(compressionInfo.compressedBytes, lang)} (-{compressionInfo.savingsPercent}%)
            </span>
          </div>
        )}

        <div className="space-y-3">
          <input
            type="text"
            dir="ltr"
            value={heroDraft.startsWith('data:') ? '' : heroDraft}
            onChange={(e) => {
              setHeroDraft(e.target.value);
              setCompressionInfo(null);
            }}
            placeholder={
              heroDraft.startsWith('data:')
                ? isAr
                  ? 'صورة مرفوعة ومضغوطة جاهزة للحفظ'
                  : 'Image importée prête à enregistrer'
                : 'https://...'
            }
            className="scout-input"
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="scout-btn scout-btn-outline">
              <UploadIcon className="w-4 h-4 text-[#F47721] shrink-0" />
              <span>
                {compressing
                  ? isAr
                    ? 'جاري الضغط...'
                    : 'Compression...'
                  : isAr
                  ? 'رفع وضغط من الجهاز'
                  : 'Importer & compresser'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={compressing}
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </label>

            {heroDraft.startsWith('data:image/') && (
              <button
                type="button"
                disabled={busy || compressing}
                data-testid="recompress-existing-hero-btn"
                onClick={handleRecompressExisting}
                className="scout-btn scout-btn-outline"
              >
                <SlidersIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
                <span>
                  {isAr ? 'ضغط الصورة الحالية الآن' : 'Compresser l’image actuelle'}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={busy || compressing}
              onClick={() => handleSaveHero(heroDraft)}
              className="scout-btn scout-btn-primary"
            >
              <SaveIcon className="w-4 h-4 shrink-0" />
              <span>
                {busy
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Sauvegarde...'
                  : isAr
                  ? 'حفظ الصورة'
                  : 'Enregistrer'}
              </span>
            </button>

            <button
              type="button"
              disabled={busy || compressing}
              onClick={() => {
                setHeroDraft(DEFAULT_SITE_IMAGES.heroImageUrl);
                setCompressionInfo(null);
                handleSaveHero(DEFAULT_SITE_IMAGES.heroImageUrl);
              }}
              className="scout-btn scout-btn-outline"
            >
              <RotateCcwIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'افتراضي' : 'Par défaut'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
