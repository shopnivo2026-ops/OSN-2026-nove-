import type { MouseEvent as ReactMouseEvent } from 'react';
import type { Language } from '../types/scout';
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
      className="scout-band-ivory scout-section-anchor py-14 flex-1"
    >
      <div className="scout-container max-w-6xl">
        {/* Centered Editorial Hairline Kicker & Bold Navy Heading */}
        <ScrollReveal variant="up">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="flex items-center justify-center gap-3.5 mb-2.5">
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[13px] font-bold text-[#C4550B]">
                {lang === 'ar' ? 'شراكاتنا الوطنية' : 'Nos partenariats'}
              </span>
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
            </div>
            <h2
              id="partners-heading"
              className="font-[var(--font-display)] font-extrabold text-[2rem] text-[#073B70] leading-tight"
            >
              {lang === 'ar' ? 'شركاؤنا والمشاركون' : 'Nos partenaires et participants'}
            </h2>
            <p className="text-[14.5px] font-medium text-[#475569] mt-2">
              {lang === 'ar'
                ? 'نعمل بتكامل مع المؤسسات الوطنية والشركاء لخدمة الطفولة والشباب'
                : 'En partenariat avec les institutions nationales au service de la jeunesse'}
            </p>
          </div>
        </ScrollReveal>

        {/* 4 Balanced Light Partner Cards */}
        <div className="grid grid-cols-4 gap-4 items-stretch">
          {PARTNERS.map((partner, idx) => (
            <ScrollReveal key={partner.id} variant="scale" delayMs={idx * 80} className="flex">
              <div
                data-testid={`partner-tile-${partner.id}`}
                onMouseMove={(e: ReactMouseEvent<HTMLDivElement>) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                }}
                className="scout-glass-card-dark w-full flex flex-col items-center justify-between text-center p-4"
              >
                <div className="w-full h-[7.2rem] flex items-center justify-center rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 overflow-hidden">
                  <img
                    src={partner.src}
                    alt={lang === 'ar' ? partner.nameAr : partner.nameFr}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={`${
                      partner.compactScale
                        ? 'max-h-[62%] max-w-[62%]'
                        : 'max-h-full max-w-full'
                    } w-auto h-auto object-contain ${
                      partner.blendLightGray
                        ? 'brightness-[1.12] contrast-[1.08] mix-blend-multiply'
                        : 'mix-blend-multiply'
                    }`}
                  />
                </div>
                <div className="pt-4 pb-1 flex flex-col items-center gap-1.5 flex-1 justify-between">
                  <h3 className="font-[var(--font-display)] font-extrabold text-[14.5px] text-[#073B70] leading-[1.35]">
                    {lang === 'ar' ? partner.nameAr : partner.nameFr}
                  </h3>
                  <span className="inline-flex rounded-full bg-[#F1F5FA] border border-[#D8E3EF] px-3 py-1 text-[11.5px] font-semibold text-[#475569]">
                    {lang === 'ar' ? partner.subAr : partner.subFr}
                  </span>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
