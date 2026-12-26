import type { MouseEvent as ReactMouseEvent } from 'react';
import type { Language } from '../types/scout';
import { SolidAwardIcon } from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';

interface PartnersSectionProps {
  lang: Language;
}

interface PartnerItem {
  id: string;
  src: string;
  nameAr: string;
  nameFr: string;
  subAr: string;
  subFr: string;
  blendLightGray?: boolean;
  compactScale?: boolean;
}

const PARTNERS: PartnerItem[] = [
  {
    id: 'mjcc',
    src: '/assets/aistudio/partner_mjcc_opt.webp',
    nameAr: 'وزارة الشباب والثقافة والتواصل',
    nameFr: 'Ministère de la Jeunesse, de la Culture et de la Communication',
    subAr: 'المملكة المغربية',
    subFr: 'Royaume du Maroc',
  },
  {
    id: 'fnsm',
    src: '/assets/aistudio/partner_fnsm_opt.webp',
    nameAr: 'الجامعة الوطنية للكشفية المغربية',
    nameFr: 'Fédération Nationale du Scoutisme Marocain',
    subAr: 'الكشفية المغربية',
    subFr: 'Scoutisme Marocain',
    blendLightGray: true,
  },
  {
    id: 'fncv',
    src: '/assets/aistudio/partner_fncv_opt.webp',
    nameAr: 'الجامعة الوطنية للتخييم',
    nameFr: 'Fédération Nationale des Colonies de Vacances',
    subAr: 'مخيمات وتربية',
    subFr: 'Colonies de Vacances',
  },
  {
    id: 'partner-official-4',
    src: '/assets/aistudio/partner_official_opt.webp',
    nameAr: 'شريك رسمي',
    nameFr: 'Partenaire officiel',
    subAr: 'دعم ومشاركة',
    subFr: 'Soutien & participation',
    compactScale: true,
  },
];

export function PartnersSection({ lang }: PartnersSectionProps) {
  return (
    <section
      id="partners-section"
      aria-labelledby="partners-heading"
      className="bg-white border-t border-[var(--scout-border)] py-9"
    >
      <div className="scout-container max-w-5xl">
        {/* Dignified minimalist desktop section heading */}
        <ScrollReveal variant="up">
          <div className="flex items-center justify-center gap-5 mb-6">
            <span className="h-px flex-1 max-w-[8rem] bg-[var(--scout-border)] scout-rule-draw" aria-hidden="true" />
            <div className="flex flex-col items-center text-center shrink-0">
              <div className="w-11 h-11 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center mb-2 transition-transform duration-300 hover:scale-105">
                <SolidAwardIcon className="w-5.5 h-5.5" />
              </div>
              <h2
                id="partners-heading"
                className="font-[var(--font-display)] font-extrabold text-[1.15rem] text-[#073B70] leading-tight"
              >
                {lang === 'ar' ? 'شركاؤنا والمشاركون' : 'Nos partenaires et participants'}
              </h2>
              <p className="text-[0.78rem] font-medium text-[var(--scout-text-muted)] mt-0.5">
                {lang === 'ar'
                  ? 'نعمل بتكامل مع المؤسسات الوطنية والشركاء لخدمة الطفولة والشباب'
                  : 'En partenariat avec les institutions nationales au service de la jeunesse'}
              </p>
            </div>
            <span className="h-px flex-1 max-w-[8rem] bg-[var(--scout-border)] scout-rule-draw" aria-hidden="true" />
          </div>
        </ScrollReveal>

        {/* 4 balanced partner logo tiles — locked 4-column desktop row */}
        <div className="grid grid-cols-4 gap-4 items-stretch">
          {PARTNERS.map((partner, idx) => (
            <ScrollReveal key={partner.id} variant="scale" delayMs={idx * 90} className="flex">
              <div
                data-testid={`partner-tile-${partner.id}`}
                onMouseMove={(e: ReactMouseEvent<HTMLDivElement>) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                }}
                className="w-full flex flex-col items-center justify-start text-center rounded-[var(--radius-lg)] bg-[#FAFBFD] border border-[var(--scout-border-subtle)] px-3.5 py-5 scout-interactive-card scout-spotlight scout-media-hover hover:bg-white"
              >
                <div className="relative z-10 w-full h-[6.25rem] flex items-center justify-center rounded-[var(--radius-sm)] bg-white p-2 overflow-hidden">
                  <img
                    src={partner.src}
                    alt={lang === 'ar' ? partner.nameAr : partner.nameFr}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={`${
                      partner.compactScale
                        ? 'max-h-[58%] max-w-[58%]'
                        : 'max-h-full max-w-full'
                    } w-auto h-auto object-contain ${
                      partner.blendLightGray
                        ? 'brightness-[1.12] contrast-[1.08] mix-blend-multiply'
                        : 'mix-blend-multiply'
                    }`}
                  />
                </div>
                <h3 className="relative z-10 font-[var(--font-display)] font-bold text-[0.82rem] text-[#073B70] leading-[1.28] mt-3">
                  {lang === 'ar' ? partner.nameAr : partner.nameFr}
                </h3>
                <p className="relative z-10 text-[0.7rem] text-[var(--scout-text-muted)] mt-0.5 leading-snug">
                  {lang === 'ar' ? partner.subAr : partner.subFr}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
