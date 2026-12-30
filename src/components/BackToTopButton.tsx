import { useEffect, useState } from 'react';
import { ChevronDownIcon } from './ScoutIcons';
import type { Language } from '../types/scout';

interface BackToTopButtonProps {
  lang: Language;
}

export function BackToTopButton({ lang }: BackToTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setVisible((window.scrollY || document.documentElement.scrollTop || 0) > 480);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!visible) return null;

  const label = lang === 'ar' ? 'العودة إلى الأعلى' : 'Retour en haut';

  return (
    <button
      type="button"
      onClick={() => {
        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
      }}
      aria-label={label}
      title={label}
      className="no-print fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] end-5 z-30 w-11 h-11 rounded-full bg-[#073B70] hover:bg-[#F47721] text-white border border-white/25 shadow-[0_8px_22px_rgba(7,59,112,0.28)] flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer"
    >
      <ChevronDownIcon className="w-5 h-5 rotate-180" />
    </button>
  );
}
