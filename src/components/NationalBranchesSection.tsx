import { useMemo, useState } from 'react';
import { AnimatedCounter } from './AnimatedCounter';
import {
  MapPinIcon,
  SolidCalendarEventsIcon,
  SolidTentIcon,
  SolidTroopFlagIcon,
  SolidUsersIcon,
} from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';
import {
  DEFAULT_STATS,
  HEADQUARTERS_LOCATION,
  type DelegationStats,
  type Language,
} from '../types/scout';

interface NationalBranchesSectionProps {
  lang: Language;
  stats?: DelegationStats;
}

interface MoroccoBranch {
  id: string;
  nameAr: string;
  nameFr: string;
  regionAr: string;
  regionFr: string;
  venueAr: string;
  venueFr: string;
  coordsLabel: string;
  x: number;
  y: number;
  labelDx: number;
  labelDy: number;
  labelAnchor: 'start' | 'middle' | 'end';
  groupsCount: number;
  isPrimaryHq?: boolean;
}

// Geographically projected outline of the full Kingdom of Morocco (Cap Spartel to Lagouira)
const MOROCCO_SILHOUETTE_POINTS =
  '396.2,43.5 410.8,39.1 416.1,49.8 437.4,63.6 458.3,63.6 489.5,62.5 511.7,69.5 525.4,84.8 529.5,117.5 546.6,163.9 542,182.5 498.2,191.8 460.8,219.7 404.6,265.4 359.3,282.8 320.3,310.7 310.3,345.3 310.3,407.3 207,408.1 195.4,470.5 174.5,522.5 176.7,580.5 86.1,580.5 48.7,601.7 55.9,554.1 83,492.8 116.4,453.8 128.6,402.5 162.3,363.5 177.6,335.2 227.3,314.4 263.5,281.7 281.3,243.1 276,202.6 292.5,173.2 315.6,138.7 343.1,125.3 367.7,109.3 379.6,84 392.7,55.8';

const HQ_POINT = { x: 304.7, y: 171 };

const MOROCCO_BRANCHES: MoroccoBranch[] = [
  {
    id: 'jemaat-shaim',
    nameAr: 'جمعة سحيم',
    nameFr: 'Jemaat Shaim',
    regionAr: 'جهة مراكش آسفي · إقليم آسفي',
    regionFr: 'Région Marrakech-Safi · Province de Safi',
    venueAr: 'دار الشباب جمعة سحيم (المقر الرئيسي)',
    venueFr: 'Dar Chabab Jemaat Shaim (Siège)',
    coordsLabel: '32.3578° N · 8.8472° W',
    x: 304.7,
    y: 171,
    labelDx: 12,
    labelDy: -16,
    labelAnchor: 'start',
    groupsCount: 6,
    isPrimaryHq: true,
  },
  {
    id: 'safi',
    nameAr: 'آسفي',
    nameFr: 'Safi',
    regionAr: 'جهة مراكش آسفي',
    regionFr: 'Région Marrakech-Safi',
    venueAr: 'دار الشباب الحي الصناعي — آسفي',
    venueFr: 'Dar Chabab — Safi',
    coordsLabel: '32.2994° N · 9.2372° W',
    x: 292.5,
    y: 173.2,
    labelDx: -12,
    labelDy: 15,
    labelAnchor: 'end',
    groupsCount: 4,
  },
  {
    id: 'marrakech',
    nameAr: 'مراكش',
    nameFr: 'Marrakech',
    regionAr: 'جهة مراكش آسفي',
    regionFr: 'Région Marrakech-Safi',
    venueAr: 'المركب السوسيو تربوي — مراكش',
    venueFr: 'Complexe socio-éducatif — Marrakech',
    coordsLabel: '31.6295° N · 7.9811° W',
    x: 331.8,
    y: 198.1,
    labelDx: 0,
    labelDy: 18,
    labelAnchor: 'middle',
    groupsCount: 5,
  },
  {
    id: 'casablanca',
    nameAr: 'الدار البيضاء',
    nameFr: 'Casablanca',
    regionAr: 'جهة الدار البيضاء سطات',
    regionFr: 'Région Casablanca-Settat',
    venueAr: 'مندوبية الدار البيضاء الكبرى',
    venueFr: 'Délégation Grand Casablanca',
    coordsLabel: '33.5731° N · 7.5898° W',
    x: 344,
    y: 126,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 7,
  },
  {
    id: 'rabat',
    nameAr: 'الرباط',
    nameFr: 'Rabat',
    regionAr: 'جهة الرباط سلا القنيطرة',
    regionFr: 'Région Rabat-Salé-Kénitra',
    venueAr: 'القيادة العامة — الرباط',
    venueFr: 'Commandement Général — Rabat',
    coordsLabel: '34.0209° N · 6.8416° W',
    x: 367.7,
    y: 109.3,
    labelDx: -12,
    labelDy: -6,
    labelAnchor: 'end',
    groupsCount: 6,
  },
  {
    id: 'tangier',
    nameAr: 'طنجة',
    nameFr: 'Tanger',
    regionAr: 'جهة طنجة تطوان الحسيمة',
    regionFr: 'Région Tanger-Tétouan-Al Hoceïma',
    venueAr: 'مندوبية الشمال — طنجة',
    venueFr: 'Délégation Nord — Tanger',
    coordsLabel: '35.7595° N · 5.8340° W',
    x: 399,
    y: 44.6,
    labelDx: -12,
    labelDy: -4,
    labelAnchor: 'end',
    groupsCount: 5,
  },
  {
    id: 'fes',
    nameAr: 'فاس',
    nameFr: 'Fès',
    regionAr: 'جهة فاس مكناس',
    regionFr: 'Région Fès-Meknès',
    venueAr: 'مندوبية الوسط — فاس',
    venueFr: 'Délégation Centre — Fès',
    coordsLabel: '34.0181° N · 5.0078° W',
    x: 424.9,
    y: 108.9,
    labelDx: 12,
    labelDy: 3,
    labelAnchor: 'start',
    groupsCount: 4,
  },
  {
    id: 'oujda',
    nameAr: 'وجدة',
    nameFr: 'Oujda',
    regionAr: 'جهة الشرق',
    regionFr: 'Région de l’Oriental',
    venueAr: 'مندوبية الشرق — وجدة',
    venueFr: 'Délégation Oriental — Oujda',
    coordsLabel: '34.6814° N · 1.9086° W',
    x: 521.3,
    y: 84.8,
    labelDx: 0,
    labelDy: 17,
    labelAnchor: 'middle',
    groupsCount: 4,
  },
  {
    id: 'beni-mellal',
    nameAr: 'بني ملال',
    nameFr: 'Béni Mellal',
    regionAr: 'جهة بني ملال خنيفرة',
    regionFr: 'Région Béni Mellal-Khénifra',
    venueAr: 'مندوبية الأطلس — بني ملال',
    venueFr: 'Délégation Atlas — Béni Mellal',
    coordsLabel: '32.3373° N · 6.3498° W',
    x: 382.7,
    y: 171.7,
    labelDx: 12,
    labelDy: 4,
    labelAnchor: 'start',
    groupsCount: 3,
  },
  {
    id: 'agadir',
    nameAr: 'أكادير',
    nameFr: 'Agadir',
    regionAr: 'جهة سوس ماسة',
    regionFr: 'Région Souss-Massa',
    venueAr: 'مندوبية سوس — أكادير',
    venueFr: 'Délégation Souss — Agadir',
    coordsLabel: '30.4278° N · 9.5981° W',
    x: 281.3,
    y: 242.7,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 5,
  },
  {
    id: 'errachidia',
    nameAr: 'الراشيدية',
    nameFr: 'Errachidia',
    regionAr: 'جهة درعة تافيلالت',
    regionFr: 'Région Drâa-Tafilalet',
    venueAr: 'مندوبية تافيلالت — الراشيدية',
    venueFr: 'Délégation Tafilalet — Errachidia',
    coordsLabel: '31.9314° N · 4.4266° W',
    x: 442.7,
    y: 187,
    labelDx: 12,
    labelDy: 4,
    labelAnchor: 'start',
    groupsCount: 3,
  },
  {
    id: 'guelmim',
    nameAr: 'كلميم',
    nameFr: 'Guelmim',
    regionAr: 'جهة كلميم واد نون',
    regionFr: 'Région Guelmim-Oued Noun',
    venueAr: 'مندوبية واد نون — كلميم',
    venueFr: 'Délégation Oued Noun — Guelmim',
    coordsLabel: '28.9870° N · 10.0574° W',
    x: 266.9,
    y: 296.2,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 3,
  },
  {
    id: 'laayoune',
    nameAr: 'العيون',
    nameFr: 'Laâyoune',
    regionAr: 'جهة العيون الساقية الحمراء',
    regionFr: 'Région Laâyoune-Sakia El Hamra',
    venueAr: 'مندوبية الأقاليم الجنوبية — العيون',
    venueFr: 'Délégation Provinces du Sud — Laâyoune',
    coordsLabel: '27.1536° N · 13.2033° W',
    x: 168.9,
    y: 364.6,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 4,
  },
  {
    id: 'dakhla',
    nameAr: 'الداخلة',
    nameFr: 'Dakhla',
    regionAr: 'جهة الداخلة وادي الذهب',
    regionFr: 'Région Dakhla-Oued Ed-Dahab',
    venueAr: 'مندوبية وادي الذهب — الداخلة',
    venueFr: 'Délégation Oued Ed-Dahab — Dakhla',
    coordsLabel: '23.7136° N · 15.9369° W',
    x: 83.6,
    y: 492.4,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 3,
  },
];

function computeCurvePath(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const norm = Math.hypot(dx, dy) || 1;
  const offset = Math.min(48, norm * 0.18);
  const cx = mx - (dy / norm) * offset;
  const cy = my + (dx / norm) * offset;
  return `M ${x1} ${y1} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}`;
}

export function NationalBranchesSection({ lang, stats = DEFAULT_STATS }: NationalBranchesSectionProps) {
  const isAr = lang === 'ar';
  const [selectedId, setSelectedId] = useState<string>('jemaat-shaim');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const selectedBranch = useMemo(
    () => MOROCCO_BRANCHES.find((b) => b.id === selectedId) ?? MOROCCO_BRANCHES[0],
    [selectedId]
  );

  const statCards = [
    {
      id: 'members',
      label: isAr ? 'المنخرطين' : 'Adhérents',
      subtitle: isAr ? 'منخرط فاعل' : 'Membres',
      value: stats.membersCount,
      suffix: '+',
      accent: 'navy' as const,
      icon: SolidUsersIcon,
    },
    {
      id: 'activities',
      label: isAr ? 'الأنشطة' : 'Activités',
      subtitle: isAr ? 'مبادرة تربوية' : 'Actions',
      value: stats.activitiesCount,
      suffix: '+',
      accent: 'orange' as const,
      icon: SolidCalendarEventsIcon,
    },
    {
      id: 'troops',
      label: isAr ? 'الأفواج' : 'Troupes',
      subtitle: isAr ? 'أفواج ميدانية' : 'Troupes',
      value: stats.troopsCount,
      suffix: '',
      accent: 'orange' as const,
      icon: SolidTroopFlagIcon,
    },
    {
      id: 'camps',
      label: isAr ? 'المخيمات' : 'Camps',
      subtitle: isAr ? 'مخيمات كشفية' : 'Camps',
      value: stats.campsCount,
      suffix: '+',
      accent: 'navy' as const,
      icon: SolidTentIcon,
    },
  ];

  return (
    <section
      id="national-branches-section"
      aria-labelledby="national-branches-heading"
      data-testid="national-branches-section"
      className="scout-band-navy scout-section-anchor py-14"
    >
      <div className="scout-container max-w-4xl">
        {/* Centered Editorial Heading */}
        <ScrollReveal variant="up">
          <div className="text-center max-w-2xl mx-auto mb-7">
            <div className="flex items-center justify-center gap-3.5 mb-2">
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[13px] font-bold text-[#C4550B]">
                {isAr ? 'شبكة الفروع بالمملكة المغربية' : 'Réseau au Royaume du Maroc'}
              </span>
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
            </div>
            <h2
              id="national-branches-heading"
              className="font-[var(--font-display)] font-extrabold text-[1.95rem] text-[#052A52] leading-tight"
            >
              {isAr
                ? 'فروع منظمة الكشاف الوطني بالمملكة المغربية'
                : 'Branches de l’Organisation Scout National au Maroc'}
            </h2>
            <p className="text-[14px] text-[#475569] mt-1.5 font-medium">
              {isAr
                ? 'خريطة المملكة المغربية بإشارة بارزة لمنطقة جمعة سحيم وإحصائيات الحصيلة الكشفية للمندوبية'
                : 'Carte du Royaume du Maroc mettant en avant Jemaat Shaim et les statistiques clés'}
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="scale">
          <div
            data-testid="national-branches-card"
            className="scout-ivory-card p-5 sm:p-6 flex flex-col gap-5"
          >
            {/* Top Branch Header info */}
            <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[#073B70]/10">
              <div className="min-w-0">
                <span className="text-[12px] font-extrabold text-[#C4550B]">
                  {isAr
                    ? `الحصيلة الرقمية • الموسم ${stats.seasonYear}`
                    : `Bilan numérique • Saison ${stats.seasonYear}`}
                </span>
                <h3 className="font-[var(--font-display)] font-extrabold text-[1.25rem] text-[#052A52] leading-snug mt-0.5">
                  {isAr
                    ? `فرع ${selectedBranch.nameAr} (${selectedBranch.venueAr})`
                    : `Branche ${selectedBranch.nameFr}`}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#EAF3FE] to-[#FEF1E4] border border-white flex items-center justify-center shrink-0 shadow-xs">
                  <MapPinIcon className="w-4.5 h-4.5 text-[#F47721]" />
                </span>
                <span
                  dir="ltr"
                  className="font-[var(--font-mono)] text-[11px] font-bold text-[#52657A] tabular-nums"
                >
                  {selectedBranch.coordsLabel}
                </span>
              </div>
            </div>

            {/* Central Morocco Map Frame */}
            <div
              data-testid="national-branches-frame"
              className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#EAF3FE]/85 via-[#F7FBFF]/92 to-[#FEF1E4]/75 border border-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] p-3"
            >
              <div className="relative w-full aspect-[600/520] max-h-[420px] mx-auto">
                <svg
                  viewBox="0 0 600 635"
                  className="w-full h-full select-none"
                  role="img"
                  aria-label={
                    isAr
                      ? 'خريطة المملكة المغربية مع علامة الإشارة إلى منطقة جمعة سحيم'
                      : 'Carte du Royaume du Maroc avec repère de Jemaat Shaim'
                  }
                >
                  <defs>
                    <linearGradient id="moroccoLandFill" x1="15%" y1="5%" x2="85%" y2="95%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                      <stop offset="55%" stopColor="#EDF5FE" stopOpacity="0.92" />
                      <stop offset="100%" stopColor="#FDEEE0" stopOpacity="0.9" />
                    </linearGradient>
                    <linearGradient id="moroccoBorderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#073B70" />
                      <stop offset="52%" stopColor="#1D63B0" />
                      <stop offset="100%" stopColor="#F47721" />
                    </linearGradient>
                    <filter id="moroccoShadow" x="-8%" y="-8%" width="116%" height="116%">
                      <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#073B70" floodOpacity="0.14" />
                    </filter>
                    <pattern id="digitalGrid" width="36" height="36" patternUnits="userSpaceOnUse">
                      <path
                        d="M 36 0 L 0 0 0 36"
                        fill="none"
                        stroke="#073B70"
                        strokeOpacity="0.065"
                        strokeWidth="0.75"
                      />
                    </pattern>
                  </defs>

                  <rect x="0" y="0" width="600" height="635" rx="16" fill="url(#digitalGrid)" />

                  <polygon
                    points={MOROCCO_SILHOUETTE_POINTS}
                    fill="url(#moroccoLandFill)"
                    stroke="url(#moroccoBorderGrad)"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                    filter="url(#moroccoShadow)"
                  />

                  <polygon
                    points={MOROCCO_SILHOUETTE_POINTS}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity="0.85"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />

                  {MOROCCO_BRANCHES.filter((b) => !b.isPrimaryHq).map((branch) => {
                    const isActive = branch.id === selectedId || branch.id === hoveredId;
                    return (
                      <path
                        key={`arc-${branch.id}`}
                        d={computeCurvePath(HQ_POINT.x, HQ_POINT.y, branch.x, branch.y)}
                        fill="none"
                        stroke={isActive ? '#F47721' : '#073B70'}
                        strokeOpacity={isActive ? 0.85 : 0.2}
                        strokeWidth={isActive ? 2.1 : 1.05}
                        className={isActive ? 'scout-map-arc-active' : 'scout-map-arc'}
                      />
                    );
                  })}

                  {MOROCCO_BRANCHES.map((branch) => {
                    const isSelected = branch.id === selectedId;
                    const isHovered = branch.id === hoveredId;
                    const isHq = Boolean(branch.isPrimaryHq);
                    const labelText = isAr ? branch.nameAr : branch.nameFr;

                    const markerContent = (
                      <g
                        transform={`translate(${branch.x}, ${branch.y})`}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredId(branch.id)}
                        onMouseLeave={() => setHoveredId(null)}
                      >
                        <circle r={isHq ? 24 : 16} fill="transparent" />

                        {(isSelected || isHq) && (
                          <>
                            <circle
                              r={isHq ? 16 : 11}
                              fill="none"
                              stroke={isHq ? '#F47721' : '#073B70'}
                              strokeWidth="1.6"
                              className="scout-map-sonar"
                            />
                            <circle
                              r={isHq ? 16 : 11}
                              fill="none"
                              stroke={isHq ? '#F47721' : '#073B70'}
                              strokeWidth="1.2"
                              className="scout-map-sonar-delayed"
                            />
                          </>
                        )}

                        <circle
                          r={isHq ? 11.5 : isSelected || isHovered ? 9 : 6.5}
                          fill={isHq ? '#F47721' : isSelected ? '#073B70' : '#1E5B9A'}
                          fillOpacity={isSelected || isHq ? 0.24 : 0.14}
                        />

                        <circle
                          r={isHq ? 7.5 : isSelected || isHovered ? 6 : 4.5}
                          fill={isHq || isSelected ? '#F47721' : '#073B70'}
                          stroke="#FFFFFF"
                          strokeWidth="2.2"
                        />

                        <text
                          x={branch.labelDx}
                          y={branch.labelDy}
                          textAnchor={branch.labelAnchor}
                          direction={isAr ? 'rtl' : 'ltr'}
                          style={{
                            fontFamily: 'Cairo, Tajawal, sans-serif',
                            fontSize: isHq ? '14.5px' : isSelected ? '12.5px' : '11px',
                            fontWeight: isHq || isSelected ? 800 : 700,
                            paintOrder: 'stroke',
                            stroke: '#FFFFFF',
                            strokeWidth: '3.6px',
                            strokeLinejoin: 'round',
                          }}
                          fill={isHq ? '#C4550B' : isSelected ? '#052A52' : '#1E3A5F'}
                        >
                          {labelText}
                        </text>
                      </g>
                    );

                    if (isHq) {
                      return (
                        <a
                          key={branch.id}
                          href={HEADQUARTERS_LOCATION.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid="branch-pin-jemaat-shaim"
                          aria-label={
                            isAr
                              ? 'منطقة جمعة سحيم — المقر الرئيسي لمنظمة الكشاف الوطني'
                              : 'Jemaat Shaim — Siège de la délégation'
                          }
                          onClick={() => setSelectedId(branch.id)}
                        >
                          {markerContent}
                        </a>
                      );
                    }

                    return (
                      <g
                        key={branch.id}
                        role="button"
                        tabIndex={0}
                        data-testid={`branch-pin-${branch.id}`}
                        aria-label={labelText}
                        onClick={() => setSelectedId(branch.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedId(branch.id);
                          }
                        }}
                      >
                        {markerContent}
                      </g>
                    );
                  })}
                </svg>
              </div>

              <p className="text-center text-[11px] font-bold text-[#52657A] pt-1">
                {isAr
                  ? 'خريطة المغرب الرقمية — منطقة جمعة سحيم محددة بعلامة الإشارة البرتقالية'
                  : 'Carte numérique du Maroc — Jemaat Shaim est indiquée par le repère orange'}
              </p>
            </div>

            {/* Under the map: Compact Horizontal Bar of Circular Icon Statistics */}
            <div
              data-testid="branches-stats-grid"
              className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2"
            >
              {statCards.map((card) => {
                const Icon = card.icon;
                const isOrange = card.accent === 'orange';
                return (
                  <div
                    key={card.id}
                    data-testid={`branch-stat-${card.id}`}
                    className="rounded-2xl bg-white/90 border border-white shadow-[0_4px_14px_rgba(7,59,112,0.05)] p-3.5 flex items-center gap-3 transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center border border-white shadow-xs shrink-0 ${
                        isOrange
                          ? 'bg-[#FFF1E6] text-[#F47721]'
                          : 'bg-[#E6F0FC] text-[#073B70]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>

                    <div className="min-w-0">
                      <div
                        className={`font-[var(--font-display)] font-extrabold text-[1.455rem] sm:text-[1.6rem] leading-none tabular-nums tracking-tight ${
                          isOrange ? 'text-[#C4550B]' : 'text-[#073B70]'
                        }`}
                      >
                        <AnimatedCounter
                          target={card.value}
                          suffix={card.suffix}
                          durationMs={1200}
                          autoStart={true}
                        />
                      </div>
                      <div className="font-[var(--font-display)] text-[12.5px] font-extrabold text-[#052A52] mt-0.5 truncate">
                        {card.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

