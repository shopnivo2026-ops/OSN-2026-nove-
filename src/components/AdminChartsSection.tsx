import { useState } from 'react';
import type { Language } from '../types/scout';
import type { ChartSlice, RegistrationAnalytics } from '../utils/adminAnalytics';
import {
  exportOfficialDocumentA4Pdf,
  exportOfficialDocumentImage,
  type OfficialImageDocumentSpec,
} from '../utils/adminImageExport';
import { DownloadIcon, ImageFrameIcon, SpinnerIcon } from './ScoutIcons';

interface AdminChartsSectionProps {
  lang: Language;
  analytics: RegistrationAnalytics;
}

interface DonutCardProps {
  title: string;
  subtitle: string;
  totalLabel: string;
  totalValue: number;
  slices: ChartSlice[];
  lang: Language;
  testId: string;
}

function DonutChartPanel({
  title,
  subtitle,
  totalLabel,
  totalValue,
  slices,
  lang,
  testId,
}: DonutCardProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const size = 210;
  const center = size / 2;
  const radius = 74;
  const strokeWidth = 28;
  const circumference = 2 * Math.PI * radius;

  const activeSlices = slices.filter((s) => s.count > 0);
  let cumulative = 0;
  const segments = activeSlices.map((s) => {
    const fraction = totalValue > 0 ? s.count / totalValue : 0;
    const dashLength = fraction * circumference;
    const dashOffset = -cumulative * circumference;
    cumulative += fraction;
    return { slice: s, dashLength, dashOffset };
  });

  const hoveredSlice = hoveredId ? slices.find((s) => s.id === hoveredId) ?? null : null;

  return (
    <div
      data-testid={testId}
      className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 flex flex-col gap-5"
    >
      <div className="border-b border-[var(--scout-border-subtle)] pb-3">
        <h3 className="font-[var(--font-display)] font-extrabold text-[16.5px] text-[#073B70]">
          {title}
        </h3>
        <p className="text-[12.5px] text-[var(--scout-text-muted)] mt-0.5">{subtitle}</p>
      </div>

      <div className="flex flex-row items-center gap-6">
        <div className="relative shrink-0 w-[210px] h-[210px] flex items-center justify-center">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={title}
          >
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth={strokeWidth}
            />
            {segments.map(({ slice, dashLength, dashOffset }) => {
              const isDimmed = hoveredId !== null && hoveredId !== slice.id;
              return (
                <circle
                  key={slice.id}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={hoveredId === slice.id ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  style={{
                    opacity: isDimmed ? 0.38 : 1,
                    transition: 'opacity 180ms ease, stroke-width 180ms ease',
                  }}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredId(slice.id)}
                  onMouseLeave={() => setHoveredId(null)}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
            <span className="font-[var(--font-display)] font-black text-[28px] leading-none text-[#073B70] tabular-nums">
              {hoveredSlice ? hoveredSlice.count : totalValue}
            </span>
            <span className="text-[11.5px] font-bold text-[var(--scout-text-muted)] mt-1 leading-tight line-clamp-2">
              {hoveredSlice
                ? lang === 'ar'
                  ? hoveredSlice.labelAr
                  : hoveredSlice.labelFr
                : totalLabel}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full divide-y divide-[var(--scout-border-subtle)]">
          {slices.map((s) => {
            const label = lang === 'ar' ? s.labelAr : s.labelFr;
            const isHovered = hoveredId === s.id;
            return (
              <div
                key={s.id}
                onMouseEnter={() => setHoveredId(s.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`py-2.5 px-2 flex items-center justify-between gap-3 rounded-md transition-colors cursor-default ${
                  isHovered ? 'bg-[#F3F6FA]' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="text-[13px] font-bold text-[#073B70] truncate">{label}</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                  <span className="font-[var(--font-mono)] text-[13px] font-extrabold text-[#073B70]">
                    {s.count}
                  </span>
                  <span className="text-[12px] font-semibold text-[var(--scout-text-muted)] min-w-[38px] text-end">
                    {s.percentage}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AdminChartsSection({ lang, analytics }: AdminChartsSectionProps) {
  const isAr = lang === 'ar';
  const [barMode, setBarMode] = useState<'troop' | 'stage'>('troop');
  const [imageBusy, setImageBusy] = useState(false);

  const bars = barMode === 'troop' ? analytics.troopBars : analytics.stageSlices;
  const maxBarCount = Math.max(1, ...bars.map((b) => b.count));

  const buildAnalyticsSpec = (): OfficialImageDocumentSpec => {
    const stageHeaders = isAr
      ? ['#', 'المرحلة / الفوج', 'النوع', 'العدد', 'النسبة المئوية']
      : ['#', 'Branche / Groupe', 'Catégorie', 'Effectif', 'Pourcentage'];
    const rows: Array<Array<string | number>> = [];
    let rowNum = 1;
    for (const st of analytics.stageSlices) {
      rows.push([
        rowNum++,
        isAr ? st.labelAr : st.labelFr,
        isAr ? 'مرحلة كشفية' : 'Branche',
        st.count,
        `${st.percentage}%`,
      ]);
    }
    for (const tr of analytics.troopBars) {
      rows.push([
        rowNum++,
        isAr ? tr.labelAr : tr.labelFr,
        isAr ? 'فوج كشفي' : 'Groupe',
        tr.count,
        `${tr.percentage}%`,
      ]);
    }

    return {
      lang,
      filename: `osn-analytics-summary-${new Date().toISOString().slice(0, 10)}`,
      orientation: 'portrait',
      title: isAr
        ? 'الملخص الإحصائي العام للانخراطات والأنشطة'
        : 'Synthèse statistique officielle des adhésions',
      subtitle: isAr
        ? 'توزيع المنخرطين حسب الحالة والمراحل والأفواج الكشفية'
        : 'Répartition par statut, branche et groupe scout',
      metaLine: isAr
        ? `الأفواج النشطة: ${analytics.activeTroopsCount} · ملفات مكتملة: ${analytics.completeFiles} من ${analytics.total}`
        : `Groupes actifs : ${analytics.activeTroopsCount} · Dossiers complets : ${analytics.completeFiles}/${analytics.total}`,
      metrics: [
        { label: isAr ? 'الإجمالي' : 'Total', value: analytics.total, tone: 'navy' },
        { label: isAr ? 'مقبول' : 'Approuvés', value: analytics.approved, tone: 'emerald' },
        { label: isAr ? 'قيد المراجعة' : 'En attente', value: analytics.pending, tone: 'orange' },
        { label: isAr ? 'نسبة القبول' : 'Taux', value: `${analytics.approvalRate}%`, tone: 'navy' },
      ],
      table: {
        headers: stageHeaders,
        rows,
        colWeights: [0.45, 2.1, 1.15, 0.85, 0.95],
      },
      signatures: isAr
        ? ['توقيع الكاتب العام', 'إمضاء وخاتم مندوب جمعة سحيم']
        : ['Signature du Secrétaire général', 'Cachet et signature du Délégué'],
    };
  };

  const handleDownloadAnalyticsPdf = async () => {
    if (imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentA4Pdf(buildAnalyticsSpec());
    } finally {
      setImageBusy(false);
    }
  };

  const handleDownloadAnalyticsImage = async () => {
    if (imageBusy) return;
    setImageBusy(true);
    try {
      await exportOfficialDocumentImage(buildAnalyticsSpec());
    } finally {
      setImageBusy(false);
    }
  };

  return (
    <div data-testid="admin-charts-section" className="space-y-6">
      {/* Analytics Actions Bar */}
      <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
            {isAr ? 'مؤشرات الأداء والمبيانات التفاعلية' : 'Indicateurs et graphiques analytiques'}
          </h2>
          <p className="text-[12.5px] text-[var(--scout-text-muted)]">
            {isAr
              ? 'ملخص فوري لحالات الانخراط وتوزيع المراحل والأفواج قابل للتنزيل (PDF / صورة).'
              : 'Synthèse exportable en PDF ou en image.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-pdf-analytics-btn"
            onClick={handleDownloadAnalyticsPdf}
            disabled={imageBusy}
            className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[40px] px-4 text-[12.5px]"
          >
            {imageBusy ? (
              <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <DownloadIcon className="w-4 h-4 shrink-0" />
            )}
            <span>PDF</span>
          </button>
          <button
            type="button"
            data-testid="export-png-analytics-btn"
            onClick={handleDownloadAnalyticsImage}
            disabled={imageBusy}
            className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white min-h-[40px] px-4 text-[12.5px]"
          >
            {imageBusy ? (
              <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <ImageFrameIcon className="w-4 h-4 shrink-0" />
            )}
            <span>{isAr ? 'صورة' : 'Image'}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-md)] p-5">
          <p className="text-[12px] font-bold text-[var(--scout-text-muted)]">
            {isAr ? 'إجمالي طلبات الانخراط' : 'Total des demandes'}
          </p>
          <p className="font-[var(--font-display)] font-black text-[28px] text-[#073B70] mt-1 tabular-nums leading-none">
            {analytics.total}
          </p>
          <p className="text-[11.5px] text-[var(--scout-text-muted)] mt-2 tabular-nums">
            {isAr
              ? `${analytics.activeTroopsCount} أفواج نشطة`
              : `${analytics.activeTroopsCount} groupe(s) actif(s)`}
          </p>
        </div>

        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-md)] p-5">
          <p className="text-[12px] font-bold text-[var(--scout-text-muted)]">
            {isAr ? 'الملفات المقبولة' : 'Dossiers approuvés'}
          </p>
          <p className="font-[var(--font-display)] font-black text-[28px] text-[#16A34A] mt-1 tabular-nums leading-none">
            {analytics.approved}
          </p>
          <p className="text-[11.5px] text-[var(--scout-text-muted)] mt-2 tabular-nums">
            {isAr
              ? `نسبة القبول: ${analytics.approvalRate}%`
              : `Taux d’acceptation : ${analytics.approvalRate}%`}
          </p>
        </div>

        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-md)] p-5">
          <p className="text-[12px] font-bold text-[var(--scout-text-muted)]">
            {isAr ? 'طلبات قيد المراجعة' : 'En attente d’examen'}
          </p>
          <p className="font-[var(--font-display)] font-black text-[28px] text-[#F47721] mt-1 tabular-nums leading-none">
            {analytics.pending}
          </p>
          <p className="text-[11.5px] text-[var(--scout-text-muted)] mt-2">
            {isAr ? 'تنتظر قرار القيادة' : 'En attente de validation'}
          </p>
        </div>

        <div className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-md)] p-5">
          <p className="text-[12px] font-bold text-[var(--scout-text-muted)]">
            {isAr ? 'ملفات مكتملة الوثائق' : 'Dossiers complets'}
          </p>
          <p className="font-[var(--font-display)] font-black text-[28px] text-[#073B70] mt-1 tabular-nums leading-none">
            {analytics.completeFiles}
          </p>
          <p className="text-[11.5px] text-[var(--scout-text-muted)] mt-2 tabular-nums">
            {isAr
              ? `من أصل ${analytics.total} منخرط`
              : `sur ${analytics.total} dossier(s)`}
          </p>
        </div>
      </div>

      {/* Two Donut Charts */}
      <div className="grid grid-cols-2 gap-5">
        <DonutChartPanel
          testId="donut-chart-status"
          lang={lang}
          title={isAr ? 'مبيان دائري: توزيع الطلبات حسب الحالة' : 'Diagramme circulaire : Statut des demandes'}
          subtitle={
            isAr
              ? 'نسبة الملفات المقبولة، قيد المراجعة، والمرفوضة'
              : 'Répartition entre dossiers approuvés, en attente et refusés'
          }
          totalLabel={isAr ? 'إجمالي الملفات' : 'Total'}
          totalValue={analytics.total}
          slices={analytics.statusSlices}
        />

        <DonutChartPanel
          testId="donut-chart-stages"
          lang={lang}
          title={isAr ? 'مبيان دائري: التوزيع حسب المراحل الكشفية' : 'Diagramme circulaire : Répartition par branche'}
          subtitle={
            isAr
              ? 'توزيع المنخرطين على الأشبال والزهرات، الكشافة، المتقدم، والجوالة'
              : 'Répartition des adhérents selon la tranche d’âge scoute'
          }
          totalLabel={isAr ? 'منخرطاً' : 'Adhérents'}
          totalValue={analytics.total}
          slices={analytics.stageSlices}
        />
      </div>

      {/* Interactive Column / Bar Chart */}
      <div
        data-testid="column-chart-panel"
        className="bg-white border border-[var(--scout-border)] rounded-[var(--radius-lg)] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3.5">
          <div>
            <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70]">
              {isAr
                ? 'مبيان بالأعمدة: توزيع المنخرطين بالمندوبية'
                : 'Histogramme en colonnes : Répartition des effectifs'}
            </h3>
            <p className="text-[12.5px] text-[var(--scout-text-muted)] mt-0.5">
              {isAr
                ? 'مقارنة أعداد المسجلين حسب الفوج الكشفي أو المرحلة العمرية'
                : 'Comparaison numérique par groupe scout ou par branche'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#F3F6FA] border border-[var(--scout-border)] rounded-lg">
            <button
              type="button"
              data-testid="bar-mode-troop"
              onClick={() => setBarMode('troop')}
              className={`min-h-[36px] px-3.5 text-[12.5px] font-bold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                barMode === 'troop'
                  ? 'bg-[#073B70] text-white'
                  : 'text-[#073B70] hover:bg-white'
              }`}
            >
              {isAr ? 'حسب الأفواج' : 'Par groupe'}
            </button>
            <button
              type="button"
              data-testid="bar-mode-stage"
              onClick={() => setBarMode('stage')}
              className={`min-h-[36px] px-3.5 text-[12.5px] font-bold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                barMode === 'stage'
                  ? 'bg-[#073B70] text-white'
                  : 'text-[#073B70] hover:bg-white'
              }`}
            >
              {isAr ? 'حسب المراحل' : 'Par branche'}
            </button>
          </div>
        </div>

        {analytics.total === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--scout-text-muted)]">
            {isAr
              ? 'لا توجد تسجيلات بعد لعرض المبيان بالأعمدة.'
              : 'Aucune inscription disponible pour afficher le graphique.'}
          </div>
        ) : (
          <div className="relative pt-4">
            {/* Dashed horizontal guide lines */}
            <div className="relative h-[240px] flex items-end justify-around gap-3 sm:gap-5 px-2 sm:px-6 border-b-2 border-[#073B70]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-[25%] border-t border-dashed border-slate-200"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-[50%] border-t border-dashed border-slate-200"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-[75%] border-t border-dashed border-slate-200"
              />

              {bars.map((bar) => {
                const heightPct = bar.count > 0 ? Math.max(10, Math.round((bar.count / maxBarCount) * 100)) : 3;
                const label = isAr ? bar.labelAr : bar.labelFr;
                return (
                  <div
                    key={bar.id}
                    className="relative z-10 flex-1 max-w-[130px] h-full flex flex-col items-center justify-end group"
                  >
                    <span className="font-[var(--font-mono)] text-[12.5px] font-extrabold text-[#073B70] mb-1.5 tabular-nums">
                      {bar.count}
                    </span>
                    <div
                      title={`${label}: ${bar.count} (${bar.percentage}%)`}
                      className="w-full max-w-[60px] rounded-t-md transition-opacity duration-150 group-hover:opacity-90"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: bar.color,
                      }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex items-start justify-around gap-3 sm:gap-5 px-2 sm:px-6 pt-3">
              {bars.map((bar) => {
                const label = isAr ? bar.labelAr : bar.labelFr;
                return (
                  <div
                    key={bar.id}
                    className="flex-1 max-w-[130px] text-center"
                  >
                    <p className="text-[12px] font-bold text-[#073B70] leading-snug break-words">
                      {label}
                    </p>
                    <p className="text-[11px] font-semibold text-[var(--scout-text-muted)] mt-0.5 tabular-nums">
                      {bar.percentage}%
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
