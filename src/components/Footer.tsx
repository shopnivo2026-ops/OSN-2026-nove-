import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  CloseIcon,
  FacebookIcon,
  InstagramIcon,
  MailIcon,
  MapPinIcon,
  MessageQuoteIcon,
  PhoneIcon,
  SendIcon,
  SolidChatQuoteIcon,
  StarIcon,
  WhatsAppIcon,
} from './ScoutIcons';
import { ScoutAlert } from './ScoutAlert';
import { ScrollReveal } from './ScrollReveal';
import { PWAInstallButton } from './PWAInstallButton';
import { getTranslations } from '../i18n/translations';
import { submitPublicOpinion } from '../services/scoutService';
import {
  HEADQUARTERS_LOCATION,
  type DelegationSettings,
  type Language,
  type OpinionsSummary,
  type ScoutOpinionRole,
} from '../types/scout';
import { opinionRoleLabel } from '../utils/opinions';
import { buildWhatsAppUrl } from '../utils/portalHelpers';

interface FooterProps {
  lang: Language;
  settings: DelegationSettings;
  opinionsSummary: OpinionsSummary;
  onOpinionsUpdated: (next: OpinionsSummary) => void;
  showOpinions?: boolean;
}

type FooterModalType = 'opinions' | 'contact' | null;

export function Footer({
  lang,
  settings,
  opinionsSummary,
  onOpinionsUpdated,
  showOpinions = true,
}: FooterProps) {
  const isAr = lang === 'ar';
  const t = getTranslations(lang);
  const [openModal, setOpenModal] = useState<FooterModalType>(null);

  // Opinions form state
  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState<ScoutOpinionRole>('member');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [opinionFeedback, setOpinionFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!showOpinions && openModal === 'opinions') {
      setOpenModal(null);
    }
  }, [showOpinions, openModal]);

  useEffect(() => {
    if (!openModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openModal]);

  const address = isAr ? settings.addressAr : settings.addressFr;
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    isAr
      ? 'مرحباً، أود الاستفسار حول منظمة الكشاف الوطني — مندوبية جمعة سحيم.'
      : 'Bonjour, je souhaite contacter l’Organisation Scout National — Délégation Jemaat Shaim.'
  );

  const visibleOpinions = opinionsSummary.opinions.slice(0, 3);

  const handleOpinionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpinionFeedback(null);
    setSubmitting(true);
    try {
      const res = await submitPublicOpinion({
        authorName,
        authorRole,
        rating,
        comment,
        lang,
      });
      onOpinionsUpdated(res.summary);
      setAuthorName('');
      setComment('');
      setRating(5);
      setOpinionFeedback({
        type: 'ok',
        text: isAr
          ? 'شكراً لك! تم تسجيل رأيك ونشره في المنصة بنجاح.'
          : 'Merci ! Votre avis a bien été publié sur le portail.',
      });
    } catch (err) {
      setOpinionFeedback({
        type: 'err',
        text:
          err instanceof Error && err.message
            ? err.message
            : isAr
            ? 'تعذر إرسال رأيك حالياً. يرجى المحاولة مجدداً.'
            : "Impossible d'envoyer votre avis pour le moment.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Integrated Bottom Opinions Strip ("آراؤكم", home front page only) + Official Blue Footer Bar */}
      <div className="no-print mt-auto">
        {showOpinions && (
          <section
            aria-labelledby="footer-opinions-heading"
            data-testid="footer-opinions-band"
            className="bg-[#F7F9FC] border-t border-[var(--scout-border)] py-7"
          >
          <div className="scout-container max-w-6xl space-y-4">
            <ScrollReveal variant="up">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0">
                  <SolidChatQuoteIcon className="w-5.5 h-5.5" />
                </div>
                <div className="min-w-0 text-start">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="footer-opinions-heading"
                      className="font-[var(--font-display)] font-extrabold text-[1.08rem] text-[#073B70]"
                    >
                      {isAr ? 'آراؤكم تهمنا' : 'Votre avis compte'}
                    </h2>
                    {opinionsSummary.totalCount > 0 && (
                      <span
                        data-testid="opinions-rating-summary"
                        className="inline-flex items-center gap-1 rounded-md bg-white border border-[var(--scout-border)] px-2 py-0.5 text-[11.5px] font-extrabold text-[#073B70] tabular-nums"
                      >
                        <StarIcon className="w-3.5 h-3.5 text-[#F47721] fill-[#F47721]" />
                        <span>{opinionsSummary.averageRating.toFixed(1)}</span>
                        <span className="text-[var(--scout-text-muted)] font-semibold">
                          ({opinionsSummary.totalCount})
                        </span>
                      </span>
                    )}
                  </div>
                  <p className="text-[12.5px] text-[var(--scout-text-muted)] truncate">
                    {isAr
                      ? 'انطباعات ومقترحات المنخرطين وأولياء الأمور حول خدمات وبرامج مندوبية جمعة سحيم'
                      : 'Retours des adhérents, parents et visiteurs sur les services de la délégation'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="open-opinions-modal-btn"
                  onClick={() => {
                    setOpinionFeedback(null);
                    setOpenModal('opinions');
                  }}
                  className="scout-btn scout-btn-primary min-h-[38px] px-4 text-[12.5px]"
                >
                  <StarIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'أضف رأيك' : 'Donner votre avis'}</span>
                </button>
              </div>
              </div>
            </ScrollReveal>

            {visibleOpinions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {visibleOpinions.map((op, idx) => (
                  <ScrollReveal key={op.id} variant="up" delayMs={idx * 85} className="flex">
                    <article
                      data-testid={`opinion-card-${op.id}`}
                      onMouseMove={(e: ReactMouseEvent<HTMLElement>) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                        e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                      }}
                      className="w-full rounded-[var(--radius-md)] bg-white border border-[var(--scout-border)] p-4 shadow-[var(--shadow-xs)] flex flex-col justify-between gap-2.5 text-start scout-interactive-card scout-spotlight scout-top-accent-hover"
                    >
                      <div className="relative z-10 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-0.5" aria-label={`${op.rating} / 5`}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <StarIcon
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= op.rating
                                    ? 'text-[#F47721] fill-[#F47721]'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] font-bold text-[#073B70] bg-[#EEF4FC] rounded px-2 py-0.5">
                            {opinionRoleLabel(op.authorRole, lang)}
                          </span>
                        </div>
                        <p className="text-[13px] text-[#243B53] leading-relaxed line-clamp-3">
                          “{op.comment}”
                        </p>
                      </div>
                      <div className="relative z-10 pt-2 border-t border-[var(--scout-border-subtle)] flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="font-bold text-[#073B70] truncate">{op.authorName}</span>
                        <span className="text-[var(--scout-text-muted)] tabular-nums shrink-0">
                          {new Date(op.createdAtMs).toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}
                        </span>
                      </div>
                    </article>
                  </ScrollReveal>
                ))}
              </div>
            ) : (
              <ScrollReveal variant="fade" delayMs={80}>
                <div className="rounded-[var(--radius-md)] bg-white border border-dashed border-[var(--scout-border-strong)] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 scout-interactive-card">
                  <p className="text-[13px] font-medium text-[#243B53] text-start">
                    {isAr
                      ? 'شاركنا رأيك أو اقتراحك حول المنصة الإلكترونية وتجربة الانخراط لتطوير خدمات المندوبية.'
                      : 'Partagez votre avis ou vos suggestions afin d’améliorer les services de la délégation.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpenModal('opinions')}
                    className="text-[12.5px] font-extrabold text-[#C4550B] hover:text-[#073B70] whitespace-nowrap cursor-pointer self-start sm:self-auto transition-colors"
                  >
                    {isAr ? '← شاركنا رأيك الآن' : 'Publier un avis →'}
                  </button>
                </div>
              </ScrollReveal>
            )}
          </div>
          </section>
        )}

        <footer className="scout-footer">
          <div className="scout-container max-w-6xl flex flex-col gap-3.5">
            {/* Primary Official Glass Footer Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0 text-center sm:text-start">
                <div className="w-11 h-11 rounded-full bg-white/90 p-0.5 border border-[#D8E3EF] flex items-center justify-center shrink-0 shadow-xs">
                  <img
                    src="/assets/aistudio/emblem_osn_opt.webp"
                    alt={t.brandTitle}
                    width={44}
                    height={44}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-[var(--font-display)] font-extrabold text-[14px] text-[#073B70] leading-tight truncate">
                    {t.brandTitle} — {t.brandSubtitle}
                  </p>
                  <p className="text-[11.5px] text-[#475569] mt-0.5 truncate">
                    {isAr ? HEADQUARTERS_LOCATION.ar : HEADQUARTERS_LOCATION.fr}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
                {showOpinions && (
                  <button
                    type="button"
                    data-testid="footer-opinions-btn"
                    onClick={() => {
                      setOpinionFeedback(null);
                      setOpenModal('opinions');
                    }}
                    className="group min-h-[38px] px-4 rounded-full bg-white/75 hover:bg-[#F47721] border border-[#073B70]/15 hover:border-[#F47721] text-[#073B70] hover:text-white inline-flex items-center gap-2 text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer shadow-xs"
                  >
                    <MessageQuoteIcon className="w-4 h-4 shrink-0 text-[#F47721] group-hover:text-white" />
                    <span>{isAr ? 'آراؤكم' : 'Votre avis'}</span>
                    {opinionsSummary.totalCount > 0 && (
                      <span className="rounded-full bg-[#EDF3FA] group-hover:bg-white/20 px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums">
                        {opinionsSummary.totalCount}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  data-testid="footer-contact-btn"
                  onClick={() => setOpenModal('contact')}
                  className="min-h-[38px] px-4 rounded-full bg-[#F47721] hover:bg-[#D96212] border border-[#F47721] text-white inline-flex items-center gap-2 text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer shadow-xs"
                >
                  <PhoneIcon className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'تواصل معنا' : 'Contactez-nous'}</span>
                </button>

                <PWAInstallButton lang={lang} mode="platform" variant="footer" />
              </div>
            </div>

            {/* Clean Divider + Copyright & Social Links */}
            <div className="border-t border-[#073B70]/10 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11.5px] text-[#475569]">
              <p className="text-center sm:text-start font-medium leading-tight">
                {t.footerCopyright}
              </p>
              <div className="flex items-center gap-2">
                <a
                  href={settings.facebookUrl || 'https://facebook.com'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="w-7.5 h-7.5 rounded-full bg-white/75 border border-[#073B70]/14 hover:bg-[#F47721] hover:border-[#F47721] hover:-translate-y-0.5 hover:scale-105 text-[#073B70] hover:text-white flex items-center justify-center transition-all duration-200"
                >
                  <FacebookIcon className="w-3.5 h-3.5" />
                </a>
                <a
                  href={settings.instagramUrl || 'https://instagram.com'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="w-7.5 h-7.5 rounded-full bg-white/75 border border-[#073B70]/14 hover:bg-[#F47721] hover:border-[#F47721] hover:-translate-y-0.5 hover:scale-105 text-[#073B70] hover:text-white flex items-center justify-center transition-all duration-200"
                >
                  <InstagramIcon className="w-3.5 h-3.5" />
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="WhatsApp"
                  className="w-7.5 h-7.5 rounded-full bg-white/75 border border-[#073B70]/14 hover:bg-[#F47721] hover:border-[#F47721] hover:-translate-y-0.5 hover:scale-105 text-[#073B70] hover:text-white flex items-center justify-center transition-all duration-200"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Accessible Modal for "آراؤكم" & "تواصل معنا" */}
      {openModal && (
        <div
          className="fixed inset-0 z-50 bg-[#052A52]/65 backdrop-blur-[3px] flex items-center justify-center p-4 no-print overflow-y-auto scout-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-info-modal-title"
          onClick={() => setOpenModal(null)}
        >
          <div
            className="w-full max-w-xl rounded-xl bg-white border border-[var(--scout-border)] shadow-xl overflow-hidden scout-modal-panel my-auto max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-[#073B70] border-b-[3px] border-[#F47721] px-4 py-3 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 text-white min-w-0">
                <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                  {openModal === 'opinions' ? (
                    <MessageQuoteIcon className="w-4 h-4 text-[#F47721]" />
                  ) : (
                    <PhoneIcon className="w-4 h-4 text-[#F47721]" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3
                    id="footer-info-modal-title"
                    className="font-[var(--font-display)] text-base font-extrabold leading-tight truncate"
                  >
                    {openModal === 'opinions'
                      ? isAr
                        ? 'آراؤكم واقتراحاتكم'
                        : 'Vos avis et suggestions'
                      : isAr
                      ? 'تواصل معنا'
                      : 'Contactez-nous'}
                  </h3>
                  <p className="text-[11px] text-white/80 font-medium truncate">
                    {t.brandTitle} — {t.brandSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(null)}
                aria-label={isAr ? 'إغلاق' : 'Fermer'}
                className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 text-start overflow-y-auto space-y-4">
              {openModal === 'opinions' ? (
                <>
                  <form onSubmit={handleOpinionSubmit} className="space-y-3 bg-[#F7F9FC] border border-[var(--scout-border-subtle)] rounded-lg p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-extrabold text-[#073B70]">
                        {isAr ? 'قيّم تجربتك مع المنصة:' : 'Évaluez votre expérience :'}
                      </span>
                      <div className="flex items-center gap-1" role="radiogroup" aria-label={isAr ? 'التقييم بالنجوم' : 'Note en étoiles'}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            aria-label={`${star} / 5`}
                            aria-pressed={rating === star}
                            className="p-1 rounded hover:bg-white transition-colors cursor-pointer scout-star-btn"
                          >
                            <StarIcon
                              className={`w-5 h-5 ${
                                star <= rating
                                  ? 'text-[#F47721] fill-[#F47721]'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="opinion-author-name" className="scout-label">
                          {isAr ? 'الاسم الكامل / اللقب' : 'Nom complet'}
                        </label>
                        <input
                          id="opinion-author-name"
                          data-testid="opinion-name-input"
                          type="text"
                          required
                          maxLength={80}
                          value={authorName}
                          onChange={(e) => setAuthorName(e.target.value)}
                          placeholder={isAr ? 'مثال: سلمى الإدريسي' : 'Ex: Salma Idrissi'}
                          className="scout-input bg-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="opinion-author-role" className="scout-label">
                          {isAr ? 'الصفة' : 'Statut'}
                        </label>
                        <select
                          id="opinion-author-role"
                          data-testid="opinion-role-select"
                          value={authorRole}
                          onChange={(e) => setAuthorRole(e.target.value as ScoutOpinionRole)}
                          className="scout-input bg-white"
                        >
                          <option value="member">{opinionRoleLabel('member', lang)}</option>
                          <option value="parent">{opinionRoleLabel('parent', lang)}</option>
                          <option value="leader">{opinionRoleLabel('leader', lang)}</option>
                          <option value="visitor">{opinionRoleLabel('visitor', lang)}</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="opinion-comment" className="scout-label">
                        {isAr ? 'رأيك أو اقتراحك' : 'Votre avis ou suggestion'}
                      </label>
                      <textarea
                        id="opinion-comment"
                        data-testid="opinion-comment-input"
                        required
                        rows={3}
                        maxLength={400}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder={
                          isAr
                            ? 'اكتب رأيك حول خدمات التسجيل، التتبع، أو أنشطة المندوبية...'
                            : 'Partagez votre retour sur le portail ou nos activités...'
                        }
                        className="scout-input bg-white min-h-[82px] py-2 resize-y"
                      />
                    </div>

                    {opinionFeedback && (
                      <ScoutAlert
                        variant={opinionFeedback.type === 'ok' ? 'success' : 'error'}
                        onDismiss={() => setOpinionFeedback(null)}
                        dismissLabel={isAr ? 'إغلاق' : 'Fermer'}
                      >
                        {opinionFeedback.text}
                      </ScoutAlert>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting}
                        data-testid="submit-opinion-btn"
                        className="scout-btn scout-btn-primary min-h-[40px] px-5 text-[13px]"
                      >
                        <SendIcon className="w-4 h-4 shrink-0" />
                        <span>
                          {submitting
                            ? isAr
                              ? 'جاري الإرسال...'
                              : 'Envoi...'
                            : isAr
                            ? 'إرسال الرأي'
                            : 'Publier l’avis'}
                        </span>
                      </button>
                    </div>
                  </form>

                  {/* Published Opinions List */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-[var(--font-display)] text-[13.5px] font-extrabold text-[#073B70]">
                        {isAr
                          ? `آراء المشاركين (${opinionsSummary.totalCount})`
                          : `Avis publiés (${opinionsSummary.totalCount})`}
                      </h4>
                      {opinionsSummary.totalCount > 0 && (
                        <span className="text-[12px] font-bold text-[#C4550B] tabular-nums">
                          {opinionsSummary.averageRating.toFixed(1)} / 5 ★
                        </span>
                      )}
                    </div>

                    {opinionsSummary.opinions.length === 0 ? (
                      <p className="text-[12.5px] text-[var(--scout-text-muted)] py-4 text-center border border-dashed border-[var(--scout-border)] rounded-lg">
                        {isAr
                          ? 'لا توجد آراء مسجلة بعد — كن أول من يضيف رأيه أعلاه!'
                          : 'Aucun avis pour le moment — soyez le premier à contribuer !'}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-[230px] overflow-y-auto pe-1">
                        {opinionsSummary.opinions.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg bg-white border border-[var(--scout-border)] p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-bold text-[13px] text-[#073B70] truncate">
                                  {item.authorName}
                                </span>
                                <span className="text-[11px] font-semibold text-[#52657A] bg-[#F3F6FA] rounded px-2 py-0.5 shrink-0">
                                  {opinionRoleLabel(item.authorRole, lang)}
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <StarIcon
                                    key={star}
                                    className={`w-3.5 h-3.5 ${
                                      star <= item.rating
                                        ? 'text-[#F47721] fill-[#F47721]'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="text-[12.5px] text-[#243B53] leading-relaxed">
                              {item.comment}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-[#243B53] leading-relaxed font-medium">
                    {t.contactSubtitle}
                  </p>

                  <div className="grid gap-2">
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F3F6FA] border border-[var(--scout-border-subtle)] hover:border-[#073B70]/40 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#EBF2FA] text-[#073B70] flex items-center justify-center shrink-0">
                        <PhoneIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[var(--scout-text-muted)]">
                          {t.labelPhone}
                        </div>
                        <div className="text-[13px] font-bold text-[#073B70] tabular-nums" dir="ltr">
                          {settings.phone}
                        </div>
                      </div>
                    </a>

                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F3F6FA] border border-[var(--scout-border-subtle)] hover:border-[#047857]/40 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0">
                        <WhatsAppIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[var(--scout-text-muted)]">
                          WhatsApp
                        </div>
                        <div className="text-[13px] font-bold text-[#073B70] tabular-nums" dir="ltr">
                          {settings.whatsapp}
                        </div>
                      </div>
                    </a>

                    <a
                      href={`mailto:${settings.email}`}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F3F6FA] border border-[var(--scout-border-subtle)] hover:border-[#F47721]/40 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#FEF2E8] text-[#F47721] flex items-center justify-center shrink-0">
                        <MailIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[var(--scout-text-muted)]">
                          {t.labelEmail}
                        </div>
                        <div className="text-[13px] font-bold text-[#073B70] truncate" dir="ltr">
                          {settings.email}
                        </div>
                      </div>
                    </a>

                    <a
                      href={HEADQUARTERS_LOCATION.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F3F6FA] border border-[var(--scout-border-subtle)] hover:border-[#073B70]/40 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#EBF2FA] text-[#073B70] flex items-center justify-center shrink-0">
                        <MapPinIcon className="w-4 h-4 text-[#F47721]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-[var(--scout-text-muted)]">
                          {isAr ? 'مقرنا' : 'Notre siège'}
                        </div>
                        <div className="text-[13px] font-bold text-[#073B70] leading-snug">
                          {address?.includes('دار الشباب') || address?.toLowerCase().includes('dar chabab')
                            ? address
                            : isAr
                              ? HEADQUARTERS_LOCATION.ar
                              : HEADQUARTERS_LOCATION.fr}
                        </div>
                        <div className="text-[11px] font-semibold text-[#C4550B] mt-0.5">
                          {isAr ? 'فتح الموقع على خرائط جوجل' : 'Ouvrir sur Google Maps'}
                        </div>
                      </div>
                    </a>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--scout-border-subtle)] flex justify-end">
                <button
                  type="button"
                  onClick={() => setOpenModal(null)}
                  className="scout-btn scout-btn-navy px-4 text-xs"
                >
                  {isAr ? 'إغلاق' : 'Fermer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
