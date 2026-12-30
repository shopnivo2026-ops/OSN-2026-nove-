import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_ACTIVITIES,
  type ActivityCategory,
  type Language,
  type PortalActivityRecord,
} from '../types/scout';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CameraIcon,
  CloseIcon,
  MapPinIcon,
  UsersIcon,
} from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';

interface OurActivitiesSectionProps {
  lang: Language;
  activities: PortalActivityRecord[];
}

interface DisplayActivityItem {
  key: string;
  titleAr: string;
  titleFr: string;
  descriptionAr: string;
  descriptionFr: string;
  category: ActivityCategory;
  date: string;
  locationAr: string;
  locationFr: string;
  imageUrl?: string;
  participantsCount: number;
}

const CATEGORY_LABELS: Record<
  ActivityCategory | 'all',
  { ar: string; fr: string; badgeClass: string }
> = {
  all: { ar: 'الكل', fr: 'Tout', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  camp: { ar: 'مخيمات ورحلات', fr: 'Camps & sorties', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  community: { ar: 'خدمة مجتمعية', fr: 'Service communautaire', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  training: { ar: 'تكوين وتدريب', fr: 'Formation', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  cultural: { ar: 'ثقافي وفني', fr: 'Culturel & artistique', badgeClass: 'bg-purple-50 text-purple-800 border-purple-200' },
};

export function OurActivitiesSection({ lang, activities }: OurActivitiesSectionProps) {
  const isAr = lang === 'ar';
  const [selectedCategory, setSelectedCategory] = useState<ActivityCategory | 'all'>('all');
  const [lightboxItem, setLightboxItem] = useState<DisplayActivityItem | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const displayItems: DisplayActivityItem[] =
    activities.length > 0
      ? activities.map((a) => ({
          key: `db-${a.id}`,
          titleAr: a.titleAr,
          titleFr: a.titleFr || a.titleAr,
          descriptionAr: a.descriptionAr,
          descriptionFr: a.descriptionFr || a.descriptionAr,
          category: a.category,
          date: a.date,
          locationAr: a.locationAr,
          locationFr: a.locationFr || a.locationAr,
          imageUrl: a.imageUrl,
          participantsCount: a.participantsCount,
        }))
      : DEFAULT_ACTIVITIES.map((a) => ({
          key: `def-${a.id}`,
          titleAr: a.titleAr,
          titleFr: a.titleFr,
          descriptionAr: a.descriptionAr,
          descriptionFr: a.descriptionFr,
          category: a.category,
          date: a.date,
          locationAr: a.locationAr,
          locationFr: a.locationFr,
          imageUrl: a.imageUrl,
          participantsCount: a.participantsCount,
        }));

  const filteredItems =
    selectedCategory === 'all'
      ? displayItems
      : displayItems.filter((item) => item.category === selectedCategory);

  const filterKeys: (ActivityCategory | 'all')[] = [
    'all',
    'camp',
    'community',
    'training',
    'cultural',
  ];

  const lightboxIndex = lightboxItem
    ? filteredItems.findIndex((i) => i.key === lightboxItem.key)
    : -1;

  const navigateLightbox = (direction: 1 | -1) => {
    if (filteredItems.length <= 1 || lightboxIndex === -1) return;
    const nextIdx = (lightboxIndex + direction + filteredItems.length) % filteredItems.length;
    setLightboxItem(filteredItems[nextIdx]);
  };

  useEffect(() => {
    if (!lightboxItem) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      } else if (e.key === 'ArrowRight') {
        navigateLightbox(isAr ? -1 : 1);
      } else if (e.key === 'ArrowLeft') {
        navigateLightbox(isAr ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  });

  return (
    <section
      id="our-activities-section"
      aria-labelledby="our-activities-heading"
      className="scout-band-ivory scout-section-anchor py-14"
    >
      <div className="scout-container relative z-10 max-w-6xl">
        {/* Centered Editorial Hairline Kicker & Navy Heading */}
        <ScrollReveal variant="up">
          <div className="text-center max-w-2xl mx-auto mb-7">
            <div className="flex items-center justify-center gap-3.5 mb-2">
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[13px] font-bold text-[#C4550B]">
                {isAr ? 'مقتطفات مصورة من الميدان' : 'Instants captés sur le terrain'}
              </span>
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
            </div>
            <h2
              id="our-activities-heading"
              className="font-[var(--font-display)] font-extrabold text-[2rem] text-[#052A52] leading-tight inline-flex items-center gap-2.5"
            >
              <span>{isAr ? 'أنشطتنا ومعرض الصور' : 'Nos activités et galerie photos'}</span>
              <CameraIcon className="w-7 h-7 text-[#073B70]" />
            </h2>
            <p className="text-[14.5px] text-[#475569] mt-1.5 leading-relaxed font-medium">
              {isAr
                ? 'استكشف أبرز الأنشطة والمخيمات والمبادرات التطوعية التي تنظمها مندوبية جمعة سحيم لمنظمة الكشاف الوطني.'
                : 'Découvrez les principaux camps, formations et actions citoyennes organisés par la délégation Jemaat Shaim.'}
            </p>
          </div>
        </ScrollReveal>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label={isAr ? 'تصنيف الأنشطة' : 'Filtrer les activités'}
          className="flex flex-wrap items-center justify-center gap-2 mb-7"
        >
          {filterKeys.map((cat) => {
            const active = selectedCategory === cat;
            const count =
              cat === 'all'
                ? displayItems.length
                : displayItems.filter((item) => item.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[38px] px-4 py-1.5 rounded-full text-[12.5px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'bg-[#073B70] border-[#073B70] text-white shadow-xs'
                    : 'bg-white border-[var(--scout-border)] text-[#243B53] hover:border-[#F47721] hover:text-[#073B70]'
                }`}
              >
                <span>{isAr ? CATEGORY_LABELS[cat].ar : CATEGORY_LABELS[cat].fr}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-blue-200' : 'text-[#64748B]'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Activities & Photo Cards Grid */}
        {filteredItems.length === 0 ? (
          <div className="scout-card p-10 text-center text-[13.5px] text-[var(--scout-text-muted)]">
            {isAr
              ? 'لا توجد أنشطة منشورة ضمن هذا التصنيف حالياً.'
              : 'Aucune activité publiée dans cette catégorie pour le moment.'}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-5 items-stretch">
            {filteredItems.map((item, idx) => {
              const catMeta = CATEGORY_LABELS[item.category];
              const title = isAr ? item.titleAr : item.titleFr;
              const desc = isAr ? item.descriptionAr : item.descriptionFr;
              const location = isAr ? item.locationAr : item.locationFr;

              return (
                <ScrollReveal key={item.key} variant="up" delayMs={Math.min(idx * 80, 320)} className="flex">
                  <article
                    role="button"
                    tabIndex={0}
                    aria-label={`${title} — ${isAr ? 'عرض التفاصيل' : 'Voir les détails'}`}
                    onClick={() => setLightboxItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setLightboxItem(item);
                      }
                    }}
                    onMouseMove={(e: ReactMouseEvent<HTMLElement>) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                      e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                    }}
                    className="scout-card scout-spotlight scout-top-accent-hover overflow-hidden flex flex-col w-full cursor-pointer group outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-2"
                  >
                    {/* Photo Banner */}
                    <div className="relative aspect-[16/10] bg-gradient-to-br from-[#073B70] to-[#0A4B8D] overflow-hidden shrink-0">
                      {item.imageUrl && !brokenImages[item.key] ? (
                        <img
                          src={item.imageUrl}
                          alt={title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [item.key]: true }))
                          }
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-white/75 gap-1.5">
                          <CameraIcon className="w-9 h-9 opacity-70" />
                          <span className="text-[11.5px] font-semibold">
                            {isAr ? 'نشاط كشفي' : 'Activité scoute'}
                          </span>
                        </div>
                      )}
                      <span
                        className={`absolute top-3 start-3 px-2.5 py-1 rounded-md text-[11px] font-bold border shadow-xs ${catMeta.badgeClass}`}
                      >
                        {isAr ? catMeta.ar : catMeta.fr}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="relative z-10 p-5 flex flex-col flex-1 justify-between gap-3">
                      <div>
                        <h3 className="font-[var(--font-display)] font-extrabold text-[1rem] text-[#073B70] leading-snug mb-1.5 line-clamp-2">
                          {title}
                        </h3>
                        <p className="text-[12.8px] text-[var(--scout-text-muted)] leading-relaxed line-clamp-3">
                          {desc}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-semibold text-[#52657A]">
                        <div className="flex flex-wrap items-center gap-3 min-w-0">
                          {item.date && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <CalendarIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                              <span>{item.date}</span>
                            </span>
                          )}
                          {location && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                              <MapPinIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
                              <span className="truncate">{location}</span>
                            </span>
                          )}
                        </div>
                        {item.participantsCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[#073B70] font-bold tabular-nums shrink-0">
                            <UsersIcon className="w-3.5 h-3.5 text-[#0A4B8D] shrink-0" />
                            <span>{item.participantsCount}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Detail Modal */}
      {lightboxItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-[#052A52]/75 backdrop-blur-[2px] flex items-center justify-center p-4 scout-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? lightboxItem.titleAr : lightboxItem.titleFr}
            onClick={() => setLightboxItem(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-[var(--scout-border)] scout-modal-panel"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative aspect-[16/9] bg-[#073B70] overflow-hidden">
                {lightboxItem.imageUrl && !brokenImages[lightboxItem.key] ? (
                  <img
                    src={lightboxItem.imageUrl}
                    alt={isAr ? lightboxItem.titleAr : lightboxItem.titleFr}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [lightboxItem.key]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/70">
                    <CameraIcon className="w-12 h-12" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label={isAr ? 'إغلاق' : 'Fermer'}
                  className="absolute top-3 end-3 w-10 h-10 rounded-full bg-white/95 text-[#073B70] hover:bg-red-50 hover:text-red-600 flex items-center justify-center shadow-md cursor-pointer transition-colors"
                >
                  <CloseIcon className="w-4.5 h-4.5" />
                </button>
                {filteredItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateLightbox(-1)}
                      aria-label={isAr ? 'النشاط السابق' : 'Activité précédente'}
                      className="absolute top-1/2 -translate-y-1/2 start-3 w-10 h-10 rounded-full bg-white/92 text-[#073B70] hover:bg-[#F47721] hover:text-white flex items-center justify-center shadow-md cursor-pointer transition-colors"
                    >
                      {isAr ? (
                        <ArrowRightIcon className="w-4.5 h-4.5" />
                      ) : (
                        <ArrowLeftIcon className="w-4.5 h-4.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateLightbox(1)}
                      aria-label={isAr ? 'النشاط التالي' : 'Activité suivante'}
                      className="absolute top-1/2 -translate-y-1/2 end-3 w-10 h-10 rounded-full bg-white/92 text-[#073B70] hover:bg-[#F47721] hover:text-white flex items-center justify-center shadow-md cursor-pointer transition-colors"
                    >
                      {isAr ? (
                        <ArrowLeftIcon className="w-4.5 h-4.5" />
                      ) : (
                        <ArrowRightIcon className="w-4.5 h-4.5" />
                      )}
                    </button>
                    <div
                      dir="ltr"
                      className="absolute bottom-3 end-3 px-2.5 py-1 rounded-md bg-[#052A52]/80 text-white text-[11.5px] font-bold tabular-nums backdrop-blur-xs"
                    >
                      {lightboxIndex + 1} / {filteredItems.length}
                    </div>
                  </>
                )}
              </div>
              <div className="p-6 space-y-3 text-start">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[11.5px] font-bold border ${
                      CATEGORY_LABELS[lightboxItem.category].badgeClass
                    }`}
                  >
                    {isAr
                      ? CATEGORY_LABELS[lightboxItem.category].ar
                      : CATEGORY_LABELS[lightboxItem.category].fr}
                  </span>
                  {lightboxItem.date && (
                    <span className="text-[12px] font-semibold text-[#52657A] inline-flex items-center gap-1 tabular-nums">
                      <CalendarIcon className="w-3.5 h-3.5 text-[#F47721]" />
                      {lightboxItem.date}
                    </span>
                  )}
                  {(isAr ? lightboxItem.locationAr : lightboxItem.locationFr) && (
                    <span className="text-[12px] font-semibold text-[#52657A] inline-flex items-center gap-1">
                      <MapPinIcon className="w-3.5 h-3.5 text-[#073B70]" />
                      {isAr ? lightboxItem.locationAr : lightboxItem.locationFr}
                    </span>
                  )}
                  {lightboxItem.participantsCount > 0 && (
                    <span className="text-[12px] font-bold text-[#073B70] inline-flex items-center gap-1 tabular-nums">
                      <UsersIcon className="w-3.5 h-3.5" />
                      {lightboxItem.participantsCount} {isAr ? 'مشارك' : 'participants'}
                    </span>
                  )}
                </div>
                <h3 className="font-[var(--font-display)] font-black text-[1.25rem] text-[#073B70] leading-snug">
                  {isAr ? lightboxItem.titleAr : lightboxItem.titleFr}
                </h3>
                <p className="text-[13.5px] text-[#334155] leading-relaxed whitespace-pre-line">
                  {isAr ? lightboxItem.descriptionAr : lightboxItem.descriptionFr}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
