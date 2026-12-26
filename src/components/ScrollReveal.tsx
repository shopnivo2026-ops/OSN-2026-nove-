import { useEffect, useRef, useState, type ReactNode } from 'react';

type RevealVariant = 'up' | 'scale' | 'fade' | 'clip' | 'start' | 'end';

interface ScrollRevealProps {
  children: ReactNode;
  variant?: RevealVariant;
  delayMs?: number;
  className?: string;
}

export function ScrollReveal({
  children,
  variant = 'up',
  delayMs = 0,
  className = '',
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(
    () =>
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || isVisible) return;

    // Immediately show elements already inside or near the viewport on mount
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 1.12 && rect.bottom > -80) {
      const raf = window.requestAnimationFrame(() => setIsVisible(true));
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: '0px 0px -28px 0px',
      }
    );

    observer.observe(el);

    // Safety fallback so nothing can ever stay invisible if observer skips a tall node
    const safetyTimer = window.setTimeout(() => {
      const current = ref.current;
      if (!current) return;
      const box = current.getBoundingClientRect();
      if (box.top < window.innerHeight * 1.4) {
        setIsVisible(true);
      }
    }, 950);

    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, [isVisible]);

  const variantClass =
    variant === 'scale'
      ? 'scout-reveal-scale'
      : variant === 'fade'
      ? 'scout-reveal-fade'
      : variant === 'clip'
      ? 'scout-reveal-clip'
      : variant === 'start'
      ? 'scout-reveal-start'
      : variant === 'end'
      ? 'scout-reveal-end'
      : 'scout-reveal-up';

  return (
    <div
      ref={ref}
      className={`scout-reveal ${variantClass} ${isVisible ? 'is-visible' : ''} ${className}`}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}
