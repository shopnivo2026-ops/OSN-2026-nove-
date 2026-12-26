import { useState } from 'react';
import jemaatShaimMapImg from '../assets/images/jemaat_shaim_map_opt.webp';
import { CompassIcon, MapPinIcon } from './ScoutIcons';
import { HEADQUARTERS_LOCATION, type Language } from '../types/scout';

interface HeadquartersMiniMapProps {
  lang: Language;
}

function HeadquartersFallback({ lang }: { lang: Language }) {
  return (
    <div
      data-testid="headquarters-mini-map-fallback"
      className="w-full h-[190px] sm:h-[220px] md:h-[240px] rounded-[var(--radius-md)] border border-[var(--scout-border-subtle)] bg-[#F3F6FA] flex flex-col items-center justify-center text-center p-4"
    >
      <div className="w-10 h-10 rounded-full bg-white border border-[var(--scout-border)] text-[#F47721] flex items-center justify-center mb-2">
        <MapPinIcon className="w-5 h-5" />
      </div>
      <p className="font-[var(--font-display)] font-extrabold text-sm text-[#073B70]">
        {lang === 'ar' ? HEADQUARTERS_LOCATION.ar : HEADQUARTERS_LOCATION.fr}
      </p>
      <p className="text-xs text-[var(--scout-text-muted)] mt-0.5 mb-3">
        {lang === 'ar' ? HEADQUARTERS_LOCATION.regionAr : HEADQUARTERS_LOCATION.regionFr}
      </p>
      <a
        href={HEADQUARTERS_LOCATION.mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="scout-btn scout-btn-navy text-xs px-4"
      >
        <CompassIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
        <span>{lang === 'ar' ? 'عرض الموقع على خرائط جوجل' : 'Voir sur Google Maps'}</span>
      </a>
    </div>
  );
}

export function HeadquartersMiniMap({ lang }: HeadquartersMiniMapProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (imageFailed) {
    return <HeadquartersFallback lang={lang} />;
  }

  const label =
    lang === 'ar'
      ? 'خريطة موقع مقر منظمة الكشاف الوطني — دار الشباب جمعة سحيم، إقليم آسفي'
      : 'Carte de localisation du siège OSN — Dar Chabab Jemaat Shaim, Province de Safi';

  return (
    <a
      href={HEADQUARTERS_LOCATION.mapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={lang === 'ar' ? 'اضغط لفتح الموقع على خرائط جوجل' : 'Cliquer pour ouvrir dans Google Maps'}
      data-testid="headquarters-mini-map"
      className="group relative block w-full h-[190px] sm:h-[220px] md:h-[240px] rounded-[var(--radius-md)] overflow-hidden border border-[var(--scout-border-subtle)] bg-[#ECEFF3] transition-colors hover:border-[#073B70]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#073B70]"
    >
      <img
        src={jemaatShaimMapImg}
        alt={label}
        width={1280}
        height={720}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImageFailed(true)}
        className="w-full h-full object-cover object-center block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#073B70]/80 via-[#073B70]/35 to-transparent px-4 py-3 flex items-center justify-end gap-1.5 text-white text-xs font-bold translate-y-full opacity-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100"
      >
        <CompassIcon className="w-3.5 h-3.5 text-[#F47721] scout-compass-spin" />
        <span>
          {lang === 'ar' ? 'فتح الموقع على خرائط جوجل' : 'Ouvrir sur Google Maps'}
        </span>
      </div>
    </a>
  );
}
