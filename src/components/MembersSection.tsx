import { useEffect, useState } from 'react';
import { SolidUsersIcon } from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';
import type { Language } from '../types/scout';

interface MembersSectionProps {
  lang: Language;
}

interface OrganizationLeader {
  id: string;
  imageSrc: string;
  nameAr: string;
  nameFr: string;
  roleAr: string;
  roleFr: string;
  unitAr: string;
  unitFr: string;
}

const REGIONAL_DELEGATE: OrganizationLeader = {
  id: 'houssein-hanbouli',
  imageSrc: '/assets/aistudio/leader_hanbouli_v2.webp',
  nameAr: 'المندوب الجهوي الحسين الحنبولي',
  nameFr: 'Délégué Régional El Houssine El Hanbouli',
  roleAr: 'قائد منظمة الكشاف الوطني مندوبية جمعة سحيم',
  roleFr: 'Chef de l’Organisation Scout National — Délégation Jemaat Shaim',
  unitAr: 'القيادة الجهوية · مندوبية جمعة سحيم',
  unitFr: 'Direction Régionale · Jemaat Shaim',
};

const TEAM_LEADERS: OrganizationLeader[] = [
  {
    id: 'houssein-idrissi',
    imageSrc: '/assets/aistudio/leader_idrissi_v2.webp',
    nameAr: 'القائد الحسين الإدريسي',
    nameFr: 'Chef El Houssine El Idrissi',
    roleAr: 'مؤطر تربوي ومسؤول عن خلية التسجيل والانخراط',
    roleFr: 'Encadrant éducatif et responsable de la cellule d’inscription et d’adhésion',
    unitAr: 'خلية التسجيل والانخراط',
    unitFr: 'Cellule d’inscription & adhésion',
  },
  {
    id: 'hamza-amal',
    imageSrc: '/assets/aistudio/leader_amal_v2.webp',
    nameAr: 'القائد حمزة آمال',
    nameFr: 'Chef Hamza Amal',
    roleAr: 'مؤطر تربوي ومنسق عام للمنظمة ومسؤول عن الإعلام والتواصل',
    roleFr: 'Encadrant éducatif, coordinateur général et responsable médias et communication',
    unitAr: 'التنسيق العام والإعلام والتواصل',
    unitFr: 'Coordination, médias & communication',
  },
  {
    id: 'mustapha-dibes',
    imageSrc: '/assets/aistudio/leader_dibes_v2.webp',
    nameAr: 'القائد مصطفى الديبس',
    nameFr: 'Chef Mustapha Ed-Dibes',
    roleAr: 'مؤطر تربوي مسؤول عن نادي الموسيقى والإنشاد الكشفي',
    roleFr: 'Encadrant éducatif responsable du club de musique et de chant scout',
    unitAr: 'نادي الموسيقى والإنشاد الكشفي',
    unitFr: 'Club de musique & chant scout',
  },
  {
    id: 'oussama-salek',
    imageSrc: '/assets/aistudio/leader_salek_v2.webp',
    nameAr: 'القائد أسامة السالك',
    nameFr: 'Chef Oussama Es-Salek',
    roleAr: 'مؤطر تربوي',
    roleFr: 'Encadrant éducatif',
    unitAr: 'التأطير التربوي والكشفي',
    unitFr: 'Encadrement éducatif scout',
  },
];

export function MembersSection({ lang }: MembersSectionProps) {
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedLeader, setSelectedLeader] = useState<OrganizationLeader | null>(null);
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!selectedLeader) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedLeader(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLeader]);

  const renderPortrait = (leader: OrganizationLeader, sizeClass: string, accentRing: string) => {
    const displayName = isAr ? leader.nameAr : leader.nameFr;
    const hasBroken = Boolean(brokenImages[leader.id]);

    return (
      <div
        className={`relative ${sizeClass} rounded-full p-[3.5px] bg-white shadow-[0_10px_26px_rgba(7,59,112,0.12)] ring-2 ${accentRing} shrink-0`}
      >
        {!hasBroken ? (
          <img
            src={leader.imageSrc}
            alt={displayName}
            width={400}
            height={500}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() =>
              setBrokenImages((prev) => ({ ...prev, [leader.id]: true }))
            }
            className="w-full h-full rounded-full object-cover object-top bg-white"
          />
        ) : (
          <div className="w-full h-full rounded-full bg-[#EBF3FC] flex items-center justify-center text-[#073B70]">
            <SolidUsersIcon className="w-10 h-10" />
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      id="organization-members-section"
      aria-labelledby="organization-members-heading"
      data-testid="organization-members-section"
      className="scout-band-ivory scout-section-anchor py-14"
    >
      <div className="scout-container max-w-6xl space-y-6">
        {/* Centered Editorial Heading */}
        <ScrollReveal variant="up">
          <div className="text-center max-w-2xl mx-auto mb-4">
            <div className="flex items-center justify-center gap-3.5 mb-2">
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
              <span className="font-[var(--font-display)] text-[13px] font-bold text-[#C4550B]">
                {isAr ? 'القيادة والأطر الكشفية' : 'Direction & Cadres Scouts'}
              </span>
              <span className="h-px w-12 bg-[#073B70]/25" aria-hidden="true" />
            </div>
            <h2
              id="organization-members-heading"
              className="font-[var(--font-display)] font-extrabold text-[2rem] text-[#052A52] leading-tight inline-flex items-center gap-2.5"
            >
              <span>{isAr ? 'أعضاء منظمتنا' : 'Membres de notre organisation'}</span>
              <SolidUsersIcon className="w-7 h-7 text-[#073B70]" />
            </h2>
            <p className="text-[14.5px] text-[#475569] mt-1.5 font-medium">
              {isAr
                ? 'نخبة من القادة والمؤطرين الكشفيين بمندوبية جمعة سحيم'
                : 'Des cadres et encadrants engagés de la délégation Jemaat Shaim'}
            </p>
          </div>
        </ScrollReveal>

        {/* Leaders Showcase Wrapper (Clean Light Frosted Glass Cards, No Logos/Stars Above or Inside Cards) */}
        <div data-testid="organization-members-card" className="space-y-6">
          {/* 1. Featured Regional Delegate Card */}
          <ScrollReveal variant="scale">
            <article
              data-testid={`leader-card-${REGIONAL_DELEGATE.id}`}
              className="scout-ivory-card max-w-3xl mx-auto overflow-hidden grid grid-cols-[240px_minmax(0,1fr)]"
            >
              <div className="relative p-5 bg-gradient-to-br from-[#DCEBFB]/55 via-white/68 to-[#FDE7D4]/45 flex flex-col items-center justify-center border-e border-white/85">
                {renderPortrait(REGIONAL_DELEGATE, 'w-36 h-36', 'ring-[#F47721]/55')}
              </div>

              <div className="flex flex-col justify-between p-6 text-start">
                <div>
                  <p className="text-[12.5px] font-bold text-[#C4550B]">
                    {isAr ? REGIONAL_DELEGATE.unitAr : REGIONAL_DELEGATE.unitFr}
                  </p>

                  <h3 className="font-[var(--font-display)] font-extrabold text-[1.34rem] leading-snug text-[#052A52] mt-1.5">
                    {isAr ? REGIONAL_DELEGATE.nameAr : REGIONAL_DELEGATE.nameFr}
                  </h3>

                  <p className="text-[14.5px] leading-[1.7] text-[#334155] font-medium mt-2">
                    {isAr ? REGIONAL_DELEGATE.roleAr : REGIONAL_DELEGATE.roleFr}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#073B70]/10 flex items-center justify-between gap-3">
                  <span className="text-[12px] font-bold text-[#475569]">
                    {isAr ? 'مندوبية جمعة سحيم' : 'Délégation Jemaat Shaim'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSelectedLeader(REGIONAL_DELEGATE)}
                    className="py-2 px-5 rounded-full bg-white/75 hover:bg-[#073B70] border border-[#073B70]/20 hover:border-[#073B70] text-[#073B70] hover:text-white font-[var(--font-display)] font-bold text-[12.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer shadow-xs"
                  >
                    {isAr ? 'عرض بطاقة القائد' : 'Voir le profil'}
                  </button>
                </div>
              </div>
            </article>
          </ScrollReveal>

          {/* 2. 4-Column Horizontal Light Frosted Glass Leader Cards Row */}
          <ScrollReveal variant="up" delayMs={70}>
            <div className="grid grid-cols-4 gap-4 items-stretch">
              {TEAM_LEADERS.map((leader) => {
                const displayName = isAr ? leader.nameAr : leader.nameFr;
                const displayRole = isAr ? leader.roleAr : leader.roleFr;
                const displayUnit = isAr ? leader.unitAr : leader.unitFr;

                return (
                  <article
                    key={leader.id}
                    data-testid={`leader-card-${leader.id}`}
                    className="scout-ivory-card flex flex-col h-full min-w-0 overflow-hidden"
                  >
                    <div className="relative py-5 px-3 bg-gradient-to-br from-[#DCEBFB]/50 via-white/65 to-[#FDE7D4]/40 flex flex-col items-center justify-center border-b border-white/85">
                      {renderPortrait(leader, 'w-28 h-28', 'ring-white')}
                    </div>

                    <div className="flex-1 flex flex-col justify-between p-4 text-start">
                      <div>
                        <p className="font-[var(--font-display)] text-[11px] font-bold text-[#C4550B] leading-tight">
                          {displayUnit}
                        </p>

                        <h3 className="font-[var(--font-display)] font-extrabold text-[1.04rem] leading-snug text-[#052A52] mt-1.5">
                          {displayName}
                        </h3>

                        <p className="text-[12.5px] leading-[1.65] text-[#334155] font-medium mt-1.5">
                          {displayRole}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#073B70]/10">
                        <button
                          type="button"
                          onClick={() => setSelectedLeader(leader)}
                          className="w-full py-2 px-3 rounded-full bg-white/75 hover:bg-[#073B70] border border-[#073B70]/20 hover:border-[#073B70] text-[#073B70] hover:text-white font-[var(--font-display)] font-bold text-[12px] whitespace-nowrap transition-colors cursor-pointer shadow-xs"
                        >
                          {isAr ? 'عرض بطاقة القائد' : 'Voir le profil'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </ScrollReveal>
        </div>
      </div>

      {/* Interactive Light Frosted Glass Leader Profile Modal */}
      {selectedLeader && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leader-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#073B70]/25 backdrop-blur-md"
          onClick={() => setSelectedLeader(null)}
        >
          <div
            className="w-full max-w-md rounded-[24px] overflow-hidden border border-white/90 shadow-[0_24px_60px_rgba(7,59,112,0.2)] bg-gradient-to-br from-[#F4F9FF]/95 via-white/92 to-[#FEF3E8]/92 backdrop-blur-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="px-6 pt-5 pb-5 bg-gradient-to-br from-[#DCEBFB]/55 via-white/60 to-[#FDE7D4]/45 border-b border-white/85 flex flex-col items-center text-center">
              <div className="w-full flex items-center justify-between mb-3">
                <span className="font-[var(--font-display)] text-[12px] font-bold text-[#073B70]">
                  {isAr ? 'البطاقة التعريفية للقائد' : 'Fiche du cadre scout'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedLeader(null)}
                  aria-label={isAr ? 'إغلاق' : 'Fermer'}
                  className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-[#D8E3EF] text-[#073B70] font-bold flex items-center justify-center cursor-pointer transition-colors"
                >
                  ×
                </button>
              </div>
              {renderPortrait(selectedLeader, 'w-36 h-36', 'ring-[#F47721]/50')}
            </div>

            <div className="p-6 text-center space-y-2.5">
              <p className="text-[12.5px] font-bold text-[#C4550B]">
                {isAr ? selectedLeader.unitAr : selectedLeader.unitFr}
              </p>
              <h3
                id="leader-modal-title"
                className="font-[var(--font-display)] font-extrabold text-[1.32rem] text-[#052A52] leading-snug"
              >
                {isAr ? selectedLeader.nameAr : selectedLeader.nameFr}
              </h3>
              <p className="text-[14px] leading-[1.7] text-[#334155] font-medium">
                {isAr ? selectedLeader.roleAr : selectedLeader.roleFr}
              </p>
              <div className="pt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedLeader(null)}
                  className="py-2 px-6 rounded-full bg-[#073B70] hover:bg-[#0A4B8D] text-white font-[var(--font-display)] font-bold text-[13px] whitespace-nowrap transition-colors cursor-pointer shadow-xs"
                >
                  {isAr ? 'إغلاق' : 'Fermer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
