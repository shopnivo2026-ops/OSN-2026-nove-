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
      className="scout-band-navy scout-section-anchor py-12"
    >
      <div className="scout-container relative z-10 max-w-6xl">
        {/* Registration Callout Frosted Banner */}
        <ScrollReveal variant="clip">
          <div
            data-testid="join-callout-banner"
            className="mb-10 scout-glass-card-dark p-6 flex flex-row items-center justify-between gap-5"
          >
            <div className="flex items-center gap-4 text-start min-w-0">
              <div className="w-12 h-12 rounded-full bg-[#FEF2E8] border border-[#FCD9B8] text-[#F47721] flex items-center justify-center shrink-0">
                <SolidUserPlusIcon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="font-[var(--font-display)] font-extrabold text-[1.25rem] text-[#073B70] leading-tight">
                  {lang === 'ar'
                    ? 'هل ترغب في الانضمام إلينا؟'
                    : 'Souhaitez-vous nous rejoindre ?'}
                </h3>
                <p className="text-[13.5px] text-[#475569] mt-1">
                  {lang === 'ar'
                    ? 'أكمل استمارة التسجيل الإلكترونية داخل القسم المخصص في خطوات بسيطة.'
                    : 'Complétez le formulaire d’inscription dans l’espace dédié en quelques étapes.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="group inline-flex items-center gap-2 rounded-full bg-[#F47721] hover:bg-[#E06512] text-white font-[var(--font-display)] font-extrabold px-6 py-3 text-[14px] whitespace-nowrap shrink-0 shadow-[0_8px_22px_rgba(244,119,33,0.38)] transition-all cursor-pointer"
            >
              <SolidUserPlusIcon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
              <span>{lang === 'ar' ? 'سجّل الآن' : 'S’inscrire'}</span>
            </button>
          </div>
        </ScrollReveal>

        {/* Centered Editorial Hairline Kicker & Bold Navy Heading */}
        <ScrollReveal variant="up" delayMs={60}>
          <div className="text-center max-w-2xl mx-auto mb-9">
            <div className="flex items-center justify-center gap-3.5 mb-2">
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[13px] font-bold text-[#C4550B] inline-flex items-center gap-1.5">
                <SolidMegaphoneIcon className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'مستجدات مندوبية جمعة سحيم' : 'Actualités de la délégation'}
              </span>
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
            </div>
            <h2
              id="news-heading"
              className="font-[var(--font-display)] font-extrabold text-[2rem] text-[#073B70] leading-tight"
            >
              {lang === 'ar' ? 'آخر الأخبار والإعلانات' : 'Dernières actualités et annonces'}
            </h2>
            <p className="text-[14.5px] text-[#475569] mt-1.5 leading-relaxed">
              {lang === 'ar'
                ? 'تابع آخر البلاغات والمستجدات الرسمية الخاصة بمندوبية جمعة سحيم لمنظمة الكشاف الوطني.'
                : 'Suivez les dernières annonces et actualités officielles de la délégation Jemaat Shaim.'}
            </p>
          </div>
        </ScrollReveal>

        {/* Clean White News Cards Grid */}
        <div className="grid grid-cols-3 gap-4 items-stretch">
          {displayNews.map((news, idx) => (
            <ScrollReveal key={news.id} variant="up" delayMs={Math.min(idx * 90, 320)} className="flex">
              <article className="scout-glass-card-dark overflow-hidden flex flex-col justify-between w-full">
                {news.imageUrl && (
                  <div className="aspect-[16/9] bg-[#EDF3FA] overflow-hidden shrink-0">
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

                <div className="p-5 flex flex-col justify-between gap-4 flex-1">
                  <div>
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-[#475569] mb-2.5 tabular-nums">
                      <span className="rounded-full bg-[#FEF2E8] border border-[#FCD9B8] px-2.5 py-0.5 font-[var(--font-display)] font-bold text-[#C4550B]">
                        {lang === 'ar' ? news.tagAr : news.tagFr}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <SolidCalendarEventsIcon className="w-3.5 h-3.5 text-[#64748B]" />
                        {news.date}
                      </span>
                    </div>

                    <h3 className="font-[var(--font-display)] font-extrabold text-[1.08rem] text-[#073B70] leading-snug mb-2">
                      {lang === 'ar'
                        ? `${news.titleAr}${news.appendSeasonYear ? ` ${seasonYear}` : ''}`
                        : `${news.titleFr}${news.appendSeasonYear ? ` ${seasonYear}` : ''}`}
                    </h3>

                    <p className="text-[13.5px] text-[#475569] leading-relaxed">
                      {lang === 'ar' ? news.summaryAr : news.summaryFr}
                    </p>
                  </div>

                  {news.isCta && (
                    <div className="pt-3 border-t border-[#E2E8F0]">
                      <button
                        type="button"
                        onClick={() => onNavigate('register')}
                        className="group w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#F1F5FA] hover:bg-[#F47721] border border-[#CBD5E1] hover:border-[#F47721] text-[#073B70] hover:text-white text-[13px] font-bold py-2.5 px-4 transition-all whitespace-nowrap cursor-pointer"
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
