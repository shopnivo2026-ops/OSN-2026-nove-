import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CompassIcon,
  SolidMapPinIcon,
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
      className="bg-white border-t border-[var(--scout-border-subtle)] py-10"
    >
      <div className="scout-container max-w-6xl">
        <ScrollReveal variant="clip">
          <div
            data-testid="headquarters-card"
            className="rounded-[var(--radius-lg)] bg-white border border-[var(--scout-border)] shadow-[var(--shadow-sm)] p-6 flex flex-col gap-4 scout-interactive-card scout-top-accent-hover"
          >
            <div className="flex flex-row items-center justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0 transition-transform duration-300 hover:scale-105">
                  <SolidMapPinIcon className="w-5.5 h-5.5" />
                </div>
                <div className="min-w-0 text-start">
                  <p className="font-[var(--font-display)] text-xs font-bold text-[#64748B] mb-0.5">
                    {isRtl ? 'مقرنا' : 'Notre siège'}
                  </p>
                  <h2
                    id="headquarters-heading"
                    className="font-[var(--font-display)] font-extrabold text-[1.18rem] text-[#073B70] leading-snug"
                  >
                    {isRtl ? HEADQUARTERS_LOCATION.ar : HEADQUARTERS_LOCATION.fr}
                  </h2>
                  <p className="text-[13px] text-[var(--scout-text-muted)] mt-0.5">
                    {isRtl ? HEADQUARTERS_LOCATION.regionAr : HEADQUARTERS_LOCATION.regionFr}
                  </p>
                </div>
              </div>

              <a
                href={HEADQUARTERS_LOCATION.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="headquarters-maps-link"
                className="group scout-btn scout-btn-navy w-auto shrink-0 px-5 text-[13.5px] justify-center whitespace-nowrap"
              >
                <CompassIcon className="w-4 h-4 text-white/80 shrink-0 scout-compass-spin" />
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

            {/* Visible Mini Map Directly Under Headquarters */}
            <div className="pt-3 border-t border-[var(--scout-border-subtle)]">
              <HeadquartersMiniMap lang={lang} />
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
