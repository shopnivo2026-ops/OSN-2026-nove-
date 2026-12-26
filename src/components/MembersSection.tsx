import { useState } from 'react';
import { SolidUsersIcon } from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';
import type { Language } from '../types/scout';

interface MembersSectionProps {
  lang: Language;
}

const MEMBERS_PHOTO_SRC = '/assets/aistudio/members_osn_opt.webp';

export function MembersSection({ lang }: MembersSectionProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const isAr = lang === 'ar';

  return (
    <section
      id="organization-members-section"
      aria-labelledby="organization-members-heading"
      data-testid="organization-members-section"
      className="bg-[#FAFBFD] border-t border-[var(--scout-border-subtle)] py-10"
    >
      <div className="scout-container max-w-6xl">
        <ScrollReveal variant="clip">
          <div
            data-testid="organization-members-card"
            className="rounded-[var(--radius-lg)] bg-white border border-[var(--scout-border)] shadow-[var(--shadow-sm)] p-6 flex flex-col gap-4 scout-interactive-card scout-top-accent-hover"
          >
            {/* Unified Header Row */}
            <div className="flex flex-row items-center justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0">
                  <SolidUsersIcon className="w-5.5 h-5.5" />
                </div>
                <div className="min-w-0 text-start">
                  <p className="font-[var(--font-display)] text-xs font-bold text-[#C4550B] mb-0.5">
                    {isAr ? 'القيادة والأطر الكشفية' : 'Encadrement et cadres scouts'}
                  </p>
                  <h2
                    id="organization-members-heading"
                    className="font-[var(--font-display)] font-extrabold text-[1.28rem] text-[#073B70] leading-snug"
                  >
                    {isAr ? 'أعضاء منظمتنا' : 'Membres de notre organisation'}
                  </h2>
                  <p className="text-[13px] text-[var(--scout-text-muted)] mt-0.5">
                    {isAr
                      ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
                      : 'Organisation Scout National — Délégation Jemaat Shaim'}
                  </p>
                </div>
              </div>
            </div>

            {/* Full-width Photo Frame with Clean Natural Proportions & Overlay Label */}
            <div className="pt-3 border-t border-[var(--scout-border-subtle)]">
              {!imageFailed ? (
                <div
                  data-testid="organization-members-frame"
                  className="relative w-full rounded-[var(--radius-md)] overflow-hidden bg-white border border-[var(--scout-border-subtle)] scout-media-hover"
                >
                  <img
                    src={MEMBERS_PHOTO_SRC}
                    width={1605}
                    height={1202}
                    alt={
                      isAr
                        ? 'أعضاء منظمتنا — منظمة الكشاف الوطني مندوبية جمعة سحيم'
                        : 'Membres de notre organisation — OSN Délégation Jemaat Shaim'
                    }
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-auto block object-contain bg-white"
                  />
                  {/* Prominent Clean Caption Strip at the Bottom Edge */}
                  <div className="bg-[#073B70] border-t-[3px] border-[#F47721] px-5 py-3 text-center scout-banner-sheen">
                    <p className="relative z-10 font-[var(--font-display)] font-extrabold text-[1.1rem] sm:text-[1.25rem] text-white tracking-wide">
                      {isAr ? 'أعضاء منظمتنا' : 'Membres de notre organisation'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="w-full py-14 px-4 text-center bg-white rounded-[var(--radius-md)] border border-[var(--scout-border-subtle)] flex flex-col items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center mx-auto mb-3">
                    <SolidUsersIcon className="w-5.5 h-5.5" />
                  </div>
                  <h3 className="font-[var(--font-display)] font-extrabold text-base text-[#073B70]">
                    {isAr ? 'أعضاء منظمتنا' : 'Membres de notre organisation'}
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
