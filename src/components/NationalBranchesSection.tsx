import { useState } from 'react';
import { SolidMapPinIcon } from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';
import type { Language } from '../types/scout';

interface NationalBranchesSectionProps {
  lang: Language;
}

const BRANCHES_MAP_IMAGE = '/assets/aistudio/branches_map_opt.webp';

export function NationalBranchesSection({ lang }: NationalBranchesSectionProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <section
      id="national-branches-section"
      aria-labelledby="national-branches-heading"
      data-testid="national-branches-section"
      className="bg-white border-t border-[var(--scout-border-subtle)] py-10"
    >
      <div className="scout-container max-w-6xl">
        <ScrollReveal variant="clip">
          {/* Card matching the exact width, chrome, and header layout of the headquarters card */}
          <div
            data-testid="national-branches-card"
            className="rounded-[var(--radius-lg)] bg-white border border-[var(--scout-border)] shadow-[var(--shadow-sm)] p-6 flex flex-col gap-4 scout-interactive-card scout-top-accent-hover"
          >
            <div className="flex flex-row items-center justify-between gap-4">
              <ScrollReveal variant="start" delayMs={80} className="min-w-0">
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0 transition-transform duration-300 hover:scale-105">
                    <SolidMapPinIcon className="w-5.5 h-5.5" />
                  </div>
                  <div className="min-w-0 text-start">
                    <p className="font-[var(--font-display)] text-xs font-bold text-[#C4550B] mb-0.5">
                      {lang === 'ar' ? 'انتشار المنظمة بالمغرب' : 'Déploiement national au Maroc'}
                    </p>
                    <h2
                      id="national-branches-heading"
                      className="font-[var(--font-display)] font-extrabold text-[1.18rem] text-[#073B70] leading-snug"
                    >
                      {lang === 'ar'
                        ? 'فروع قيادتنا العامة بالمملكة المغربية'
                        : 'Branches de notre Commandement Général au Maroc'}
                    </h2>
                    <p className="text-[13px] text-[var(--scout-text-muted)] mt-0.5 truncate">
                      {lang === 'ar'
                        ? 'توزيع منظمة الكشاف الوطني وإحصائيات مندوبية جمعة سحيم'
                        : 'Déploiement OSN et statistiques de la délégation Jemaat Shaim'}
                    </p>
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal variant="end" delayMs={140} className="shrink-0">
                <div className="flex items-center gap-x-2.5 text-[12.5px] font-bold text-[#073B70] shrink-0 whitespace-nowrap tabular-nums">
                  <span>{lang === 'ar' ? '6 أفواج' : '6 groupes'}</span>
                  <span aria-hidden="true" className="text-[#F47721]">|</span>
                  <span>{lang === 'ar' ? '120 منخرط' : '120 adhérents'}</span>
                  <span aria-hidden="true" className="text-[#F47721]">|</span>
                  <span>{lang === 'ar' ? '+18 مخيم' : '+18 camps'}</span>
                  <span aria-hidden="true" className="text-[#F47721]">|</span>
                  <span>{lang === 'ar' ? '+64 نشاط' : '+64 activités'}</span>
                </div>
              </ScrollReveal>
            </div>

            {/* Inner Media Frame Matching Headquarters Card Horizontal Width with Balanced Natural Proportions */}
            <div className="pt-3 border-t border-[var(--scout-border-subtle)]">
              {!imageFailed ? (
                <ScrollReveal variant="scale" delayMs={120}>
                  <div
                    data-testid="national-branches-frame"
                    className="relative w-full rounded-[var(--radius-md)] overflow-hidden bg-white border border-[var(--scout-border-subtle)] scout-media-hover"
                  >
                  <img
                    src={BRANCHES_MAP_IMAGE}
                    width={1607}
                    height={1153}
                    alt={
                      lang === 'ar'
                        ? 'إحصائيات وفروع قيادتنا العامة بالمملكة المغربية — منظمة الكشاف الوطني مندوبية جمعة سحيم'
                        : 'Statistiques et branches de notre Commandement Général au Maroc — OSN Jemaat Shaim'
                    }
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-auto block object-cover"
                  />
                  </div>
                </ScrollReveal>
              ) : (
                <div className="w-full py-16 px-4 text-center bg-white rounded-[var(--radius-md)] border border-[var(--scout-border-subtle)] flex flex-col items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center mx-auto mb-3">
                    <SolidMapPinIcon className="w-5.5 h-5.5" />
                  </div>
                  <h3 className="font-[var(--font-display)] font-extrabold text-base text-[#073B70]">
                    {lang === 'ar'
                      ? 'فروع قيادتنا العامة بالمملكة المغربية'
                      : 'Branches de notre Commandement Général au Maroc'}
                  </h3>
                </div>
              )}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
