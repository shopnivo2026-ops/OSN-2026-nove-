import { useEffect, useRef, useState } from 'react';
import { computeCounterValue } from '../utils/validation';

interface AnimatedCounterProps {
  target: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
  testId?: string;
  autoStart?: boolean;
}

export function AnimatedCounter({
  target,
  suffix = '',
  durationMs = 1600,
  className = '',
  testId,
  autoStart = false,
}: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const [hasStarted, setHasStarted] = useState(autoStart);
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
      return;
    }

    const startVal = previousTargetRef.current === target ? 0 : previousTargetRef.current;
    const delta = target - startVal;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const next = startVal + computeCounterValue(delta, progress);
      setDisplayValue(next);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        previousTargetRef.current = target;
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, hasStarted, durationMs]);

  return (
    <span
      ref={containerRef}
      data-testid={testId}
      data-target={target}
      className={`tabular-nums inline-block ${className}`}
    >
      {displayValue.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}
