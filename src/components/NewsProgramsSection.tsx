import type { MouseEvent as ReactMouseEvent } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  SolidCalendarEventsIcon,
  SolidMegaphoneIcon,
  SolidUserPlusIcon,
} from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';
import {
  DEFAULT_PORTAL_NEWS,
  type Language,
  type PageView,
  type PortalNewsRecord,
} from '../types/scout';

interface NewsProgramsSectionProps {
  lang: Language;
  seasonYear: string;
  newsItems?: PortalNewsRecord[];
  onNavigate: (view: PageView) => void;
}

export function NewsProgramsSection({
  lang,
  seasonYear,
  newsItems = [],
  onNavigate,
}: NewsProgramsSectionProps) {
  const isRtl = lang === 'ar';

  const displayNews =
    newsItems.length > 0
      ? newsItems.filter((n) => n.isPublished).map((n) => ({
          id: `db-${n.id}`,
          date: n.dateLabel || seasonYear,
          tagAr: n.tagAr,
          tagFr: n.tagFr || n.tagAr,
          titleAr: n.titleAr,
          titleFr: n.titleFr || n.titleAr,
          summaryAr: n.summaryAr,
          summaryFr: n.summaryFr || n.summaryAr,
          imageUrl: n.imageUrl,
          isCta: n.isCta,
          appendSeasonYear: false,
        }))
      : DEFAULT_PORTAL_NEWS.map((n, i) => ({
          id: `def-${i}`,
          date: seasonYear || n.dateLabel,
          tagAr: n.tagAr,
          tagFr: n.tagFr,
          titleAr: n.titleAr,
          titleFr: n.titleFr,
          summaryAr: n.summaryAr,
          summaryFr: n.summaryFr,
          imageUrl: n.imageUrl,
          isCta: n.isCta,
          appendSeasonYear: i === 0,
        }));

  return (
    <section
      id="news-programs-section"
      aria-labelledby="news-heading"
      className="scout-section-canvas pt-6 pb-12"
    >
      <div className="scout-container relative z-10 max-w-6xl">
        {/* Registration Callout Banner */}
        <ScrollReveal variant="clip">
          <div
            data-testid="join-callout-banner"
            className="mb-9 rounded-[var(--radius-lg)] bg-[#073B70] text-white p-6 flex flex-row items-center justify-between gap-5 shadow-[var(--shadow-sm)] border-b-[3px] border-[#F47721] scout-interactive-card scout-banner-sheen"
          >
            <div className="relative z-10 flex items-center gap-4 text-start min-w-0">
              <div className="w-12 h-12 rounded-full bg-white/12 border border-white/25 text-white/90 flex items-center justify-center shrink-0 transition-transform duration-300 hover:scale-105">
                <SolidUserPlusIcon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="font-[var(--font-display)] font-extrabold text-[1.25rem] leading-tight">
                  {lang === 'ar'
                    ? 'هل ترغب في الانضمام إلينا؟'
                    : 'Souhaitez-vous nous rejoindre ?'}
                </h3>
                <p className="text-[13px] text-white/85 mt-1">
                  {lang === 'ar'
                    ? 'أكمل استمارة التسجيل الإلكترونية داخل القسم المخصص في خطوات بسيطة.'
                    : 'Complétez le formulaire d’inscription dans l’espace dédié en quelques étapes.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="group relative z-10 scout-btn scout-btn-primary shrink-0 px-5 text-[13.5px] whitespace-nowrap"
            >
              <SolidUserPlusIcon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
              <span>{lang === 'ar' ? 'سجّل الآن' : 'S’inscrire'}</span>
            </button>
          </div>
        </ScrollReveal>

        {/* Section Heading — Latest News Only */}
        <ScrollReveal variant="up" delayMs={60}>
          <div className="text-center max-w-2xl mx-auto mb-7">
            <div className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center mx-auto mb-2.5">
              <SolidMegaphoneIcon className="w-5.5 h-5.5" />
            </div>
            <p className="font-[var(--font-display)] text-[0.8rem] font-bold text-[#64748B] mb-1">
              {lang === 'ar' ? 'مستجدات مندوبية جمعة سحيم' : 'Actualités de la délégation'}
            </p>
            <h2 id="news-heading" className="scout-section-title">
              {lang === 'ar' ? 'آخر الأخبار والإعلانات' : 'Dernières actualités et annonces'}
            </h2>
            <p className="text-[0.88rem] text-[var(--scout-text-muted)] mt-1 leading-relaxed">
              {lang === 'ar'
                ? 'تابع آخر البلاغات والمستجدات الرسمية الخاصة بمندوبية جمعة سحيم لمنظمة الكشاف الوطني.'
                : 'Suivez les dernières annonces et actualités officielles de la délégation Jemaat Shaim.'}
            </p>
          </div>
        </ScrollReveal>

        {/* Dynamic Latest News Cards — Fixed 3-Column Desktop Grid */}
        <div className="grid grid-cols-3 gap-4 items-stretch">
          {displayNews.map((news, idx) => (
            <ScrollReveal key={news.id} variant="up" delayMs={Math.min(idx * 90, 320)} className="flex">
              <article
                onMouseMove={(e: ReactMouseEvent<HTMLElement>) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                }}
                className="scout-card scout-spotlight scout-top-accent-hover overflow-hidden flex flex-col justify-between w-full"
              >
                {news.imageUrl && (
                  <div className="aspect-[16/9] bg-[#073B70] overflow-hidden shrink-0">
                    <img
                      src={news.imageUrl}
                      alt={lang === 'ar' ? news.titleAr : news.titleFr}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="relative z-10 p-5 flex flex-col justify-between gap-3 flex-1">
                  <div>
                    <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[var(--scout-text-muted)] mb-2 tabular-nums">
                      <span className="font-[var(--font-display)] font-bold text-[#475569]">
                        {lang === 'ar' ? news.tagAr : news.tagFr}
                      </span>
                      <span aria-hidden="true">|</span>
                      <span className="inline-flex items-center gap-1">
                        <SolidCalendarEventsIcon className="w-3.5 h-3.5 text-[#64748B]" />
                        {news.date}
                      </span>
                    </div>

                    <h3 className="font-[var(--font-display)] font-extrabold text-[1rem] text-[#073B70] leading-snug mb-2">
                      {lang === 'ar'
                        ? `${news.titleAr}${news.appendSeasonYear ? ` ${seasonYear}` : ''}`
                        : `${news.titleFr}${news.appendSeasonYear ? ` ${seasonYear}` : ''}`}
                    </h3>

                    <p className="text-[13px] text-[var(--scout-text-muted)] leading-relaxed">
                      {lang === 'ar' ? news.summaryAr : news.summaryFr}
                    </p>
                  </div>

                  {news.isCta && (
                    <div className="pt-2 border-t border-[var(--scout-border-subtle)]">
                      <button
                        type="button"
                        onClick={() => onNavigate('register')}
                        className="group scout-btn scout-btn-primary text-[12.5px] min-h-[36px] px-4 whitespace-nowrap"
                      >
                        <SolidUserPlusIcon className="w-4 h-4 shrink-0" />
                        <span>{lang === 'ar' ? 'انتقل إلى قسم التسجيل' : 'Aller à l’inscription'}</span>
                        {isRtl ? (
                          <ArrowLeftIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
                        ) : (
                          <ArrowRightIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
