import { useEffect, useRef, useState } from 'react';
import { computeCounterValue } from '../utils/validation';

interface AnimatedCounterProps {
  target: number;
  suffix?: string;
  durationMs?: number;
  delayMs?: number;
  className?: string;
  testId?: string;
  autoStart?: boolean;
}

export function AnimatedCounter({
  target,
  suffix = '',
  durationMs = 1750,
  delayMs = 0,
  className = '',
  testId,
  autoStart = false,
}: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const [hasStarted, setHasStarted] = useState(autoStart);
  const [isSettled, setIsSettled] = useState(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const previousTargetRef = useRef(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || hasStarted) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHasStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasStarted]);

  useEffect(() => {
    if (!hasStarted) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplayValue(target);
      previousTargetRef.current = target;
      setIsSettled(true);
      return;
    }

    setIsSettled(false);
    const startVal = previousTargetRef.current === target ? 0 : previousTargetRef.current;
    const delta = target - startVal;
    let frameId = 0;
    let delayTimer = 0;

    const beginCount = () => {
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const linear = Math.min(1, elapsed / durationMs);
        // Smooth quintic ease-out for elegant landing on the final digits
        const eased = 1 - Math.pow(1 - linear, 4);
        const next = startVal + computeCounterValue(delta, eased);
        setDisplayValue(next);
        if (linear < 1) {
          frameId = requestAnimationFrame(tick);
        } else {
          setDisplayValue(target);
          previousTargetRef.current = target;
          setIsSettled(true);
        }
      };
      frameId = requestAnimationFrame(tick);
    };

    if (delayMs > 0) {
      delayTimer = window.setTimeout(beginCount, delayMs);
    } else {
      beginCount();
    }

    return () => {
      if (delayTimer) window.clearTimeout(delayTimer);
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [target, hasStarted, durationMs, delayMs]);

  return (
    <span
      ref={containerRef}
      data-testid={testId}
      data-target={target}
      className={`tabular-nums inline-block transition-transform duration-300 ${
        isSettled ? 'scout-counter-settled' : ''
      } ${className}`}
    >
      {displayValue.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}
