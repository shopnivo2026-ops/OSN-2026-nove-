import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CompassIcon,
  MapPinIcon,
} from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';
import { HEADQUARTERS_LOCATION, type Language } from '../types/scout';

interface NationalBranchesSectionProps {
  lang: Language;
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
  lat: number;
  lon: number;
  x: number;
  y: number;
  labelDx: number;
  labelDy: number;
  labelAnchor: 'start' | 'middle' | 'end';
  groupsCount: number;
  isPrimaryHq?: boolean;
  mapsUrl: string;
  embedQuery: string;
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
    lat: 32.3578,
    lon: -8.8472,
    x: 304.7,
    y: 171,
    labelDx: 12,
    labelDy: -16,
    labelAnchor: 'start',
    groupsCount: 6,
    isPrimaryHq: true,
    mapsUrl: HEADQUARTERS_LOCATION.mapsUrl,
    embedQuery: '32.3578,-8.8472+(دار+الشباب+جمعة+سحيم)',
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
    lat: 32.2994,
    lon: -9.2372,
    x: 292.5,
    y: 173.2,
    labelDx: -12,
    labelDy: 15,
    labelAnchor: 'end',
    groupsCount: 4,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Safi+Morocco',
    embedQuery: 'Safi,Morocco',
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
    lat: 31.6295,
    lon: -7.9811,
    x: 331.8,
    y: 198.1,
    labelDx: 0,
    labelDy: 18,
    labelAnchor: 'middle',
    groupsCount: 5,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Marrakech+Morocco',
    embedQuery: 'Marrakech,Morocco',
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
    lat: 33.5731,
    lon: -7.5898,
    x: 344,
    y: 126,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 7,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Casablanca+Morocco',
    embedQuery: 'Casablanca,Morocco',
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
    lat: 34.0209,
    lon: -6.8416,
    x: 367.7,
    y: 109.3,
    labelDx: -12,
    labelDy: -6,
    labelAnchor: 'end',
    groupsCount: 6,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Rabat+Morocco',
    embedQuery: 'Rabat,Morocco',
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
    lat: 35.7595,
    lon: -5.834,
    x: 399,
    y: 44.6,
    labelDx: -12,
    labelDy: -4,
    labelAnchor: 'end',
    groupsCount: 5,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Tangier+Morocco',
    embedQuery: 'Tangier,Morocco',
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
    lat: 34.0181,
    lon: -5.0078,
    x: 424.9,
    y: 108.9,
    labelDx: 12,
    labelDy: 3,
    labelAnchor: 'start',
    groupsCount: 4,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Fes+Morocco',
    embedQuery: 'Fes,Morocco',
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
    lat: 34.6814,
    lon: -1.9086,
    x: 521.3,
    y: 84.8,
    labelDx: 0,
    labelDy: 17,
    labelAnchor: 'middle',
    groupsCount: 4,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Oujda+Morocco',
    embedQuery: 'Oujda,Morocco',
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
    lat: 32.3373,
    lon: -6.3498,
    x: 382.7,
    y: 171.7,
    labelDx: 12,
    labelDy: 4,
    labelAnchor: 'start',
    groupsCount: 3,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Beni+Mellal+Morocco',
    embedQuery: 'Beni+Mellal,Morocco',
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
    lat: 30.4278,
    lon: -9.5981,
    x: 281.3,
    y: 242.7,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 5,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Agadir+Morocco',
    embedQuery: 'Agadir,Morocco',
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
    lat: 31.9314,
    lon: -4.4266,
    x: 442.7,
    y: 187,
    labelDx: 12,
    labelDy: 4,
    labelAnchor: 'start',
    groupsCount: 3,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Errachidia+Morocco',
    embedQuery: 'Errachidia,Morocco',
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
    lat: 28.987,
    lon: -10.0574,
    x: 266.9,
    y: 296.2,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 3,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Guelmim+Morocco',
    embedQuery: 'Guelmim,Morocco',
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
    lat: 27.1536,
    lon: -13.2033,
    x: 168.9,
    y: 364.6,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 4,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Laayoune+Morocco',
    embedQuery: 'Laayoune,Morocco',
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
    lat: 23.7136,
    lon: -15.9369,
    x: 83.6,
    y: 492.4,
    labelDx: -12,
    labelDy: 4,
    labelAnchor: 'end',
    groupsCount: 3,
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Dakhla+Morocco',
    embedQuery: 'Dakhla,Morocco',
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

export function NationalBranchesSection({ lang }: NationalBranchesSectionProps) {
  const isAr = lang === 'ar';
  const sectionRef = useRef<HTMLElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>('jemaat-shaim');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showDarChababMap, setShowDarChababMap] = useState<boolean>(true);
  const [shouldMountMap, setShouldMountMap] = useState<boolean>(false);
  const [mapFrameLoaded, setMapFrameLoaded] = useState<boolean>(false);

  useEffect(() => {
    if (shouldMountMap) return;
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldMountMap(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMountMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '450px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldMountMap]);

  const selectedBranch = useMemo(
    () => MOROCCO_BRANCHES.find((b) => b.id === selectedId) ?? MOROCCO_BRANCHES[0],
    [selectedId]
  );

  const handleSelectBranch = (branchId: string) => {
    setSelectedId(branchId);
    setShouldMountMap(true);
    setMapFrameLoaded(false);
    if (branchId === 'jemaat-shaim') {
      setShowDarChababMap(true);
    }
  };

  const digitalMapEmbedUrl = useMemo(() => {
    if (selectedBranch.id === 'jemaat-shaim') {
      return 'https://maps.google.com/maps?q=32.3578,-8.8472&hl=ar&z=16&output=embed';
    }
    return `https://maps.google.com/maps?q=${encodeURIComponent(selectedBranch.embedQuery)}&hl=${isAr ? 'ar' : 'fr'}&z=12&output=embed`;
  }, [selectedBranch, isAr]);

  return (
    <section
      ref={sectionRef}
      id="national-branches-section"
      aria-labelledby="national-branches-heading"
      data-testid="national-branches-section"
      className="scout-band-navy scout-section-anchor py-14"
    >
      <div className="scout-container max-w-6xl">
        {/* Centered Editorial Heading */}
        <ScrollReveal variant="up">
          <div className="text-center max-w-2xl mx-auto mb-7">
            <div className="flex items-center justify-center gap-3.5 mb-2">
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[13px] font-bold text-[#C4550B]">
                {isAr ? 'شبكة الفروع التفاعلية بالمملكة' : 'Réseau interactif au Royaume du Maroc'}
              </span>
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
            </div>
            <h2
              id="national-branches-heading"
              className="font-[var(--font-display)] font-extrabold text-[1.95rem] text-[#052A52] leading-tight"
            >
              {isAr
                ? 'فروع قيادتنا العامة بالمملكة المغربية'
                : 'Branches de notre Commandement Général au Maroc'}
            </h2>
            <p className="text-[14px] text-[#475569] mt-1.5 font-medium">
              {isAr
                ? 'خريطة رقمية تفاعلية — اضغط على فرع جمعة سحيم للوصول مباشرة إلى خريطة دار الشباب'
                : 'Carte numérique interactive — cliquez sur Jemaat Shaim pour accéder directement à Dar Chabab'}
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="scale">
          <div
            data-testid="national-branches-card"
            className="scout-ivory-card p-5 space-y-5"
          >
            {/* Clean Unboxed KPI Metrics Strip (Zero Static Pills) */}
            <div className="grid grid-cols-4 divide-x divide-x-reverse divide-[#073B70]/12 border-b border-[#073B70]/10 pb-4 text-center">
              <div className="px-2">
                <div className="font-[var(--font-display)] font-extrabold text-[1.35rem] text-[#073B70] tabular-nums leading-tight">
                  14
                </div>
                <div className="text-[12px] font-bold text-[#52657A] mt-0.5">
                  {isAr ? 'فرعاً وطنياً نشطاً' : 'Branches nationales'}
                </div>
              </div>
              <div className="px-2">
                <div className="font-[var(--font-display)] font-extrabold text-[1.35rem] text-[#C4550B] tabular-nums leading-tight">
                  6
                </div>
                <div className="text-[12px] font-bold text-[#52657A] mt-0.5">
                  {isAr ? 'أفواج بجمعة سحيم' : 'Groupes à Jemaat Shaim'}
                </div>
              </div>
              <div className="px-2">
                <div className="font-[var(--font-display)] font-extrabold text-[1.35rem] text-[#073B70] tabular-nums leading-tight">
                  120+
                </div>
                <div className="text-[12px] font-bold text-[#52657A] mt-0.5">
                  {isAr ? 'منخرطاً فاعلاً' : 'Adhérents actifs'}
                </div>
              </div>
              <div className="px-2">
                <div className="font-[var(--font-display)] font-extrabold text-[1.35rem] text-[#073B70] tabular-nums leading-tight">
                  +64
                </div>
                <div className="text-[12px] font-bold text-[#52657A] mt-0.5">
                  {isAr ? 'نشاطاً ومخيماً' : 'Activités & camps'}
                </div>
              </div>
            </div>

            {/* Interactive Digital Map + Live Inspector Split (Always Horizontal Side-by-Side) */}
            <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-5 items-stretch">
              {/* Left/Start: Bespoke Interactive Digital SVG Map of Full Kingdom of Morocco */}
              <div
                data-testid="national-branches-frame"
                className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#EAF3FE]/85 via-[#F7FBFF]/92 to-[#FEF1E4]/75 border border-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] p-3 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2 px-2 pb-1">
                  <span className="font-[var(--font-display)] text-[12px] font-extrabold text-[#073B70]">
                    {isAr ? 'المملكة المغربية · خريطة الفروع الرقمية' : 'Royaume du Maroc · Carte numérique'}
                  </span>
                  <span className="font-[var(--font-mono)] text-[11px] font-bold text-[#52657A] tabular-nums" dir="ltr">
                    {selectedBranch.coordsLabel}
                  </span>
                </div>

                <div className="relative w-full aspect-[600/625] max-h-[520px] mx-auto">
                  <svg
                    viewBox="0 0 600 635"
                    className="w-full h-full select-none"
                    role="img"
                    aria-label={
                      isAr
                        ? 'خريطة المملكة المغربية التفاعلية لفروع المنظمة'
                        : 'Carte interactive des branches au Royaume du Maroc'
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

                    {/* Subtle Digital Coordinate Grid */}
                    <rect x="0" y="0" width="600" height="635" rx="16" fill="url(#digitalGrid)" />

                    {/* Kingdom of Morocco Vector Silhouette */}
                    <polygon
                      points={MOROCCO_SILHOUETTE_POINTS}
                      fill="url(#moroccoLandFill)"
                      stroke="url(#moroccoBorderGrad)"
                      strokeWidth="3.2"
                      strokeLinejoin="round"
                      filter="url(#moroccoShadow)"
                    />

                    {/* Subtle Inner Contour */}
                    <polygon
                      points={MOROCCO_SILHOUETTE_POINTS}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity="0.85"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />

                    {/* Animated Digital Connection Arcs Radiating Across Morocco */}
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

                    {/* Interactive Branch Markers */}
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
                          {/* Invisible Hit Target for Easy Touch Interaction */}
                          <circle r={isHq ? 24 : 16} fill="transparent" />

                          {/* Animated Sonar Waves on Active or HQ Node */}
                          {(isSelected || isHq) && (
                            <>
                              <circle
                                r={isHq ? 15 : 11}
                                fill="none"
                                stroke={isHq ? '#F47721' : '#073B70'}
                                strokeWidth="1.6"
                                className="scout-map-sonar"
                              />
                              <circle
                                r={isHq ? 15 : 11}
                                fill="none"
                                stroke={isHq ? '#F47721' : '#073B70'}
                                strokeWidth="1.2"
                                className="scout-map-sonar-delayed"
                              />
                            </>
                          )}

                          {/* Glow Halo */}
                          <circle
                            r={isHq ? 11 : isSelected || isHovered ? 9 : 6.5}
                            fill={isHq ? '#F47721' : isSelected ? '#073B70' : '#1E5B9A'}
                            fillOpacity={isSelected || isHq ? 0.22 : 0.14}
                          />

                          {/* Marker Core */}
                          <circle
                            r={isHq ? 7.2 : isSelected || isHovered ? 6 : 4.5}
                            fill={isHq || isSelected ? '#F47721' : '#073B70'}
                            stroke="#FFFFFF"
                            strokeWidth="2.2"
                          />

                          {/* City Name Label */}
                          <text
                            x={branch.labelDx}
                            y={branch.labelDy}
                            textAnchor={branch.labelAnchor}
                            direction={isAr ? 'rtl' : 'ltr'}
                            style={{
                              fontFamily: 'Cairo, Tajawal, sans-serif',
                              fontSize: isHq ? '14px' : isSelected ? '12.5px' : '11px',
                              fontWeight: isHq || isSelected ? 800 : 700,
                              paintOrder: 'stroke',
                              stroke: '#FFFFFF',
                              strokeWidth: '3.5px',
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
                                ? 'فرع جمعة سحيم — اضغط لفتح خريطة دار الشباب جمعة سحيم مباشرة'
                                : 'Jemaat Shaim — ouvrir directement la carte de Dar Chabab'
                            }
                            onClick={() => handleSelectBranch(branch.id)}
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
                          onClick={() => handleSelectBranch(branch.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectBranch(branch.id);
                            }
                          }}
                        >
                          {markerContent}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <p className="text-center text-[11.5px] font-bold text-[#52657A] pt-1">
                  {isAr
                    ? 'اضغط على «جمعة سحيم» للانتقال مباشرة إلى خريطة دار الشباب جمعة سحيم'
                    : 'Cliquez sur « Jemaat Shaim » pour ouvrir directement Dar Chabab sur la carte'}
                </p>
              </div>

              {/* Right/End: Interactive Digital Inspector & Dar Chabab Live Map Panel */}
              <div
                key={selectedBranch.id}
                className="scout-digital-panel-in flex flex-col justify-between gap-4 rounded-2xl bg-white/75 backdrop-blur-xl border border-white/95 p-4 shadow-[0_8px_24px_rgba(7,59,112,0.06)] text-start min-w-0"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11.5px] font-bold text-[#C4550B]">
                        {isAr ? selectedBranch.regionAr : selectedBranch.regionFr}
                      </span>
                      <h3 className="font-[var(--font-display)] font-extrabold text-[1.25rem] text-[#052A52] leading-snug mt-0.5">
                        {isAr ? `فرع ${selectedBranch.nameAr}` : `Branche ${selectedBranch.nameFr}`}
                      </h3>
                      <p className="text-[13px] font-bold text-[#334155] mt-0.5">
                        {isAr ? selectedBranch.venueAr : selectedBranch.venueFr}
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-xl bg-[#EAF3FE] border border-white flex items-center justify-center text-[#073B70] shrink-0 shadow-xs">
                      <MapPinIcon className="w-5 h-5 text-[#F47721]" />
                    </span>
                  </div>

                  {/* Branch Digital Telemetry Strip */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="rounded-xl bg-[#F4F8FD]/90 border border-[#D8E3EF]/80 px-3 py-2">
                      <div className="text-[10.5px] font-bold text-[#64748B]">
                        {isAr ? 'الإحداثيات الرقمية' : 'Coordonnées GPS'}
                      </div>
                      <div className="font-[var(--font-mono)] text-[11.5px] font-bold text-[#073B70] tabular-nums mt-0.5" dir="ltr">
                        {selectedBranch.coordsLabel}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F4F8FD]/90 border border-[#D8E3EF]/80 px-3 py-2">
                      <div className="text-[10.5px] font-bold text-[#64748B]">
                        {isAr ? 'الأفواج الكشفية' : 'Groupes scouts'}
                      </div>
                      <div className="font-[var(--font-display)] text-[13px] font-extrabold text-[#073B70] tabular-nums mt-0.5">
                        {selectedBranch.groupsCount} {isAr ? 'أفواج نشطة' : 'groupes actifs'}
                      </div>
                    </div>
                  </div>

                  {/* View Mode Toggle for Digital Dar Chabab Map */}
                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#EEF4FB] border border-[#D8E3EF]/80">
                    <button
                      type="button"
                      onClick={() => setShowDarChababMap(true)}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-[12px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        showDarChababMap
                          ? 'bg-white text-[#073B70] shadow-xs'
                          : 'text-[#52657A] hover:text-[#073B70]'
                      }`}
                    >
                      {selectedBranch.isPrimaryHq
                        ? (isAr ? 'خريطة دار الشباب الرقمية' : 'Carte numérique Dar Chabab')
                        : (isAr ? 'الخريطة الرقمية للفرع' : 'Carte numérique')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId('jemaat-shaim');
                        setShowDarChababMap(true);
                      }}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-[12px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        selectedBranch.id === 'jemaat-shaim' && !showDarChababMap
                          ? 'bg-white text-[#C4550B] shadow-xs'
                          : 'text-[#C4550B] hover:bg-white/60'
                      }`}
                    >
                      {isAr ? 'دار الشباب جمعة سحيم' : 'Dar Chabab Jemaat Shaim'}
                    </button>
                  </div>

                  {/* Embedded Interactive Digital Map Frame (Lazy-Mounted Near Viewport, Defaults to Dar Chabab Jemaat Shaim) */}
                  <div className="relative w-full h-[215px] rounded-xl overflow-hidden border border-[#CBD8E6] bg-[#EDF4FC] shadow-inner">
                    {(!shouldMountMap || !mapFrameLoaded) && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#EAF3FE] to-[#FEF2E6]">
                        <CompassIcon className={`w-7 h-7 text-[#073B70] mb-1.5 ${shouldMountMap ? 'animate-spin' : ''}`} />
                        <p className="font-[var(--font-display)] text-[12px] font-bold text-[#073B70]">
                          {isAr ? `خريطة ${selectedBranch.venueAr}` : selectedBranch.venueFr}
                        </p>
                      </div>
                    )}
                    {shouldMountMap && (
                      <iframe
                        title={isAr ? `خريطة ${selectedBranch.venueAr}` : selectedBranch.venueFr}
                        src={digitalMapEmbedUrl}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        onLoad={() => setMapFrameLoaded(true)}
                        className="relative z-10 w-full h-full border-0"
                      />
                    )}
                  </div>
                </div>

                {/* Direct Maps Launch CTA */}
                <div className="pt-1 flex flex-col gap-2">
                  <a
                    href={selectedBranch.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="selected-branch-maps-link"
                    className="group w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#F47721] hover:bg-[#DF6512] text-white font-[var(--font-display)] font-extrabold text-[13px] px-5 py-2.5 shadow-[0_8px_20px_rgba(244,119,33,0.28)] transition-all whitespace-nowrap"
                  >
                    <CompassIcon className="w-4 h-4 shrink-0 scout-compass-spin" />
                    <span>
                      {selectedBranch.isPrimaryHq
                        ? (isAr ? 'افتح خريطة دار الشباب جمعة سحيم' : 'Ouvrir Dar Chabab sur Google Maps')
                        : (isAr ? `توجيه خريطة إلى ${selectedBranch.nameAr}` : `Itinéraire vers ${selectedBranch.nameFr}`)}
                    </span>
                    {isAr ? (
                      <ArrowLeftIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
                    ) : (
                      <ArrowRightIcon className="w-3.5 h-3.5 shrink-0 scout-arrow-nudge" />
                    )}
                  </a>
                </div>
              </div>
            </div>

            {/* Interactive Quick Branch Selector Strip */}
            <div className="pt-2 border-t border-[#073B70]/10">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="font-[var(--font-display)] text-[12px] font-extrabold text-[#073B70]">
                  {isAr ? 'الانتقال السريع بين الفروع بالمملكة:' : 'Accès rapide aux branches :'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOROCCO_BRANCHES.map((branch) => {
                  const isActive = branch.id === selectedId;
                  return (
                    <button
                      key={`chip-${branch.id}`}
                      type="button"
                      onClick={() => handleSelectBranch(branch.id)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-bold whitespace-nowrap transition-all cursor-pointer border ${
                        isActive
                          ? branch.isPrimaryHq
                            ? 'bg-[#F47721] text-white border-[#F47721] shadow-xs'
                            : 'bg-[#073B70] text-white border-[#073B70] shadow-xs'
                          : 'bg-white/75 hover:bg-white text-[#073B70] border-[#D8E3EF]'
                      }`}
                    >
                      {isAr ? branch.nameAr : branch.nameFr}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
