import type { Language } from '../types/scout';
import { stageDisplayName } from '../utils/adminAnalytics';
import { getScoutStageVisual } from '../utils/adminActivities';

interface AdminStageBadgeProps {
  stage: string;
  lang: Language;
  showAge?: boolean;
  className?: string;
}

export function AdminStageBadge({
  stage,
  lang,
  showAge = false,
  className = '',
}: AdminStageBadgeProps) {
  if (stage === 'all') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-[#CBD5E1] bg-[#F1F5F9] text-[#073B70] text-[12px] font-bold whitespace-nowrap ${className}`}
      >
        <span className="w-2 h-2 rounded-full bg-[#F47721] shrink-0" aria-hidden="true" />
        <span>{lang === 'ar' ? 'جميع المراحل' : 'Toutes branches'}</span>
      </span>
    );
  }

  const meta = getScoutStageVisual(stage);
  const label = stageDisplayName(stage, lang);
  const age = lang === 'ar' ? meta.ageAr : meta.ageFr;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[12px] font-bold whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} aria-hidden="true" />
      <span>{label}</span>
      {showAge && <span className="opacity-75 font-semibold tabular-nums">({age})</span>}
    </span>
  );
}
