import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CompassIcon,
} from './ScoutIcons';
import { HeadquartersMiniMap } from './HeadquartersMiniMap';
import { ScrollReveal } from './ScrollReveal';
import { HEADQUARTERS_LOCATION, type Language } from '../types/scout';

interface HeadquartersSectionProps {
  lang: Language;
}

export function HeadquartersSection({ lang }: HeadquartersSectionProps) {
  const isRtl = lang === 'ar';

  return (
    <section
      id="headquarters-section"
      aria-labelledby="headquarters-heading"
      data-testid="headquarters-section"
      className="scout-band-navy scout-section-anchor py-14"
    >
      <div className="scout-container max-w-6xl">
        <ScrollReveal variant="up">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <div className="flex items-center justify-center gap-3.5 mb-2">
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[13px] font-bold text-[#C4550B]">
                {isRtl ? 'مقرنا الرسمي' : 'Notre siège officiel'}
              </span>
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
            </div>
            <h2
              id="headquarters-heading"
              className="font-[var(--font-display)] font-extrabold text-[1.9rem] text-[#073B70] leading-tight"
            >
              {isRtl ? HEADQUARTERS_LOCATION.ar : HEADQUARTERS_LOCATION.fr}
            </h2>
            <p className="text-[14px] text-[#475569] mt-1.5">
              {isRtl ? HEADQUARTERS_LOCATION.regionAr : HEADQUARTERS_LOCATION.regionFr}
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="clip">
          <div
            data-testid="headquarters-card"
            className="scout-glass-card-dark p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <span className="text-[13.5px] font-bold text-[#334155]">
                {isRtl
                  ? 'يمكنكم زيارتنا بمقر دار الشباب جمعة سحيم لإتمام ملفات التسجيل والاستفسار.'
                  : 'Rendez-vous au siège à Dar Chabab Jemaat Shaim pour finaliser votre inscription.'}
              </span>

              <a
                href={HEADQUARTERS_LOCATION.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="headquarters-maps-link"
                className="group inline-flex items-center gap-2 rounded-full bg-[#F47721] hover:bg-[#E06512] text-white font-[var(--font-display)] font-extrabold text-[13.5px] px-5 py-2.5 shadow-[0_8px_20px_rgba(244,119,33,0.35)] transition-all whitespace-nowrap"
              >
                <CompassIcon className="w-4 h-4 shrink-0 scout-compass-spin" />
                <span>
                  {isRtl ? 'عرض الموقع على خرائط جوجل' : 'Voir sur Google Maps'}
                </span>
                {isRtl ? (
                  <ArrowLeftIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
                ) : (
                  <ArrowRightIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
                )}
              </a>
            </div>

            <div className="rounded-xl overflow-hidden bg-white border border-[#D8E3EF] shadow-xs">
              <HeadquartersMiniMap lang={lang} />
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
