import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BuildingIcon,
  CalendarIcon,
  CameraIcon,
  CheckCircleIcon,
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  GraduationCapIcon,
  HomeIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  PrinterIcon,
  QrCodeIcon,
  RotateCcwIcon,
  SendIcon,
  ShieldCheckIcon,
  SolidCalendarEventsIcon,
  SolidDocumentIcon,
  SolidGridIcon,
  SolidMegaphoneIcon,
  SolidScoutAnthemIcon,
  SolidScoutDecreeIcon,
  SolidScoutPassportIcon,
  SolidUserPlusIcon,
  StarIcon,
  TentIcon,
  UploadIcon,
  UserCircleIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
  WhatsAppIcon,
} from '../ScoutIcons';
import { Header } from '../Header';
import { HeroSection } from '../HeroSection';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  SCOUT_STAGES,
  type DelegationStats,
  type PageView,
} from '../../types/scout';
import { DARIJA_TUTORIAL_SCENES, type TutorialScene } from '../../data/darijaTutorialScenes';

interface RealPlatformTutorialStageProps {
  scene: TutorialScene;
  sceneIndex: number;
  progress: number;
  stats?: DelegationStats;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

function typed(text: string, p: number, start = 0, end = 1): string {
  const k = clamp01((p - start) / Math.max(0.01, end - start));
  if (k <= 0) return '';
  return text.slice(0, Math.ceil(text.length * k));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/** Animated real desktop cursor + soft orange click ripple */
function StageCursor({ x, y, clicking = false, ripple = 0 }: { x: number; y: number; clicking?: boolean; ripple?: number }) {
  return (
    <div
      className="pointer-events-none absolute z-[80]"
      style={{
        left: `${x}px`,
        top: `${y}px`,
        transform: `translate(-2px, -2px) scale(${clicking ? 0.86 : 1})`,
        transition: 'transform 80ms ease-out',
      }}
      aria-hidden="true"
    >
      {ripple > 0 && ripple < 1 && (
        <span
          className="absolute rounded-full border-[3px] border-[#F47721]"
          style={{
            left: `${-(10 + ripple * 26)}px`,
            top: `${-(10 + ripple * 26)}px`,
            width: `${20 + ripple * 52}px`,
            height: `${20 + ripple * 52}px`,
            opacity: (1 - ripple) * 0.9,
          }}
        />
      )}
      <svg
        width="26"
        height="32"
        viewBox="0 0 26 32"
        fill="none"
        className="drop-shadow-[0_4px_8px_rgba(7,59,112,0.32)]"
      >
        <path
          d="M2 2L2 24.5L7.6 19.3L12.6 29.2L16.2 27.4L11.2 17.5L19.5 17.5L2 2Z"
          fill="#FFFFFF"
          stroke="#073B70"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** Real frosted-glass Registration stepper card matching RegistrationForm.tsx identically */
function RealFormShell({
  activeStep,
  progressPct,
  missingCount,
  children,
}: {
  activeStep: 1 | 2 | 3 | 4;
  progressPct: number;
  missingCount: number;
  children: React.ReactNode;
}) {
  const stepItems = [
    { id: 1, num: '1', label: 'الهوية والانتماء' },
    { id: 2, num: '2', label: 'التواصل والدراسة' },
    { id: 3, num: '3', label: 'الوثائق المطلوبة' },
    { id: 4, num: '4', label: 'الموافقة والإيداع' },
  ] as const;

  return (
    <div className="scout-band-ivory w-full h-full px-6 pt-3 pb-4 overflow-hidden">
      <div className="max-w-[1160px] mx-auto w-full">
        {/* Real breadcrumb bar matching SubPageBreadcrumbBar */}
        <div className="flex items-center justify-between gap-4 mb-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-[#CBD5E1] px-3.5 py-1 text-[11.5px] font-bold text-[#073B70] shadow-xs">
            <ArrowRightIcon className="w-3 h-3" />
            <span>الرئيسية</span>
            <span className="text-[#94A3B8] font-normal">/</span>
            <span className="text-[#C4550B]">التسجيل</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#475569]">
            <img
              src="/assets/aistudio/emblem_osn_opt.webp"
              alt=""
              className="w-5 h-5 rounded-full object-cover border border-[#CBD5E1] bg-white"
            />
            <span>مندوبية جمعة سحيم</span>
          </span>
        </div>

        {/* Real scout-card Form Container */}
        <div className="scout-card hover:!translate-y-0 !overflow-visible">
          <div className="scout-accent-bar" />
          {/* Progress + Connected Horizontal Stepper */}
          <div className="px-5 pt-3 pb-2.5 bg-white/92 border-b border-[var(--scout-border-subtle)]">
            <div className="flex items-center justify-between text-[11.5px] mb-1">
              <span className="font-bold text-[#073B70] flex items-center gap-1.5">
                <span>تقدم تعبئة الاستمارة: {progressPct}%</span>
                {missingCount === 0 && <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-600" />}
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  missingCount === 0 ? 'text-emerald-700' : 'text-[var(--scout-text-muted)]'
                }`}
              >
                {missingCount === 0 ? 'جاهز للإيداع' : `متبقٍ ${missingCount} حقل إلزامي`}
              </span>
            </div>

            <div className="scout-progress-meter mb-2">
              <div
                className={`scout-progress-meter-fill ${missingCount === 0 ? 'scout-progress-meter-fill-done' : ''}`}
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>

            <div className="relative">
              <div className="scout-stepper-track">
                <div className="scout-stepper-fill" style={{ width: `${((activeStep - 1) / 3) * 100}%` }} />
              </div>
              <div className="relative z-10 grid grid-cols-4 gap-1">
                {stepItems.map((s) => {
                  const isComplete = s.id < activeStep || (s.id === 4 && missingCount === 0);
                  const isActive = s.id === activeStep;
                  return (
                    <div key={s.id} className="flex flex-col items-center gap-1 text-center">
                      <span
                        className={`scout-stepper-node !w-7 !h-7 !text-[11px] ${
                          isComplete
                            ? 'scout-stepper-node-complete'
                            : isActive
                            ? 'scout-stepper-node-active'
                            : ''
                        }`}
                      >
                        {isComplete ? <CheckCircleIcon className="w-3.5 h-3.5" /> : s.num}
                      </span>
                      <span
                        className={`text-[11px] font-bold whitespace-nowrap ${
                          isActive ? 'text-[#073B70]' : isComplete ? 'text-emerald-700' : 'text-[#64748B]'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-4 bg-white/88">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Spotlit highlight ring using the real platform orange border */
function highlightRing(active: boolean): string {
  return active
    ? 'ring-[3px] ring-[#F47721] ring-offset-2 ring-offset-white/80 shadow-[0_0_0_6px_rgba(244,119,33,0.16)]'
    : '';
}

export function RealPlatformTutorialStage({
  scene,
  sceneIndex,
  progress,
  stats = DEFAULT_STATS,
}: RealPlatformTutorialStageProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    QRCode.toDataURL('https://osn-jemaat-shaim.ma/?track=OSN-JS-2026-K8M4P2', {
      width: 160,
      margin: 1,
      color: { dark: '#073B70', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, []);

  const noop = () => {};
  const t = clamp01(progress);

  // Determine exact real activeView for <Header />
  const headerView: PageView =
    scene.id <= 1
      ? 'home'
      : scene.id === 2
      ? t >= 0.58
        ? 'register'
        : 'home'
      : scene.id <= 6
      ? 'register'
      : scene.id === 7
      ? t >= 0.85
        ? 'admin'
        : 'track'
      : 'admin';

  // Compute animated cursor positions in 1280×720 stage coordinates
  let cursor: { x: number; y: number; clicking?: boolean; ripple?: number } | null = null;
  if (scene.id === 2 && t < 0.62) {
    const move = easeInOutCubic((t - 0.1) / 0.36);
    cursor = {
      x: lerp(640, 742, move),
      y: lerp(420, 466, move),
      clicking: t > 0.46 && t < 0.56,
      ripple: t > 0.46 ? (t - 0.46) / 0.16 : 0,
    };
  } else if (scene.id === 3) {
    if (t > 0.08 && t < 0.25) {
      cursor = {
        x: lerp(620, 1080, easeInOutCubic((t - 0.08) / 0.14)),
        y: lerp(380, 340, easeInOutCubic((t - 0.08) / 0.14)),
        clicking: t > 0.2 && t < 0.24,
        ripple: t > 0.2 ? (t - 0.2) / 0.08 : 0,
      };
    } else if (t > 0.8) {
      cursor = {
        x: lerp(500, 155, easeInOutCubic((t - 0.8) / 0.14)),
        y: lerp(460, 560, easeInOutCubic((t - 0.8) / 0.14)),
        clicking: t > 0.93,
        ripple: t > 0.93 ? (t - 0.93) / 0.07 : 0,
      };
    }
  } else if (scene.id === 5 && t > 0.6) {
    cursor = {
      x: lerp(640, 212, easeInOutCubic((t - 0.6) / 0.12)),
      y: lerp(400, 355, easeInOutCubic((t - 0.6) / 0.12)),
      clicking: t > 0.72 && t < 0.78,
      ripple: t > 0.72 ? (t - 0.72) / 0.1 : 0,
    };
  } else if (scene.id === 6 && t > 0.62) {
    cursor = {
      x: lerp(640, 185, easeInOutCubic((t - 0.62) / 0.16)),
      y: lerp(420, 558, easeInOutCubic((t - 0.62) / 0.16)),
      clicking: t > 0.78 && t < 0.88,
      ripple: t > 0.78 ? (t - 0.78) / 0.12 : 0,
    };
  } else if (scene.id === 7 && t > 0.45) {
    // Move directly to the real orange "الإدارة" button in the top-left header
    cursor = {
      x: lerp(640, 118, easeInOutCubic((t - 0.45) / 0.34)),
      y: lerp(410, 96, easeInOutCubic((t - 0.45) / 0.34)),
      clicking: t > 0.8 && t < 0.92,
      ripple: t > 0.8 ? (t - 0.8) / 0.15 : 0,
    };
  } else if (scene.id === 8) {
    if (t < 0.18) {
      cursor = {
        x: lerp(780, 495, easeInOutCubic(t / 0.12)),
        y: lerp(420, 286, easeInOutCubic(t / 0.12)),
        clicking: t > 0.12 && t < 0.17,
        ripple: t > 0.12 ? (t - 0.12) / 0.06 : 0,
      };
    } else if (t < 0.32) {
      cursor = {
        x: lerp(495, 706, easeInOutCubic((t - 0.18) / 0.09)),
        y: lerp(286, 336, easeInOutCubic((t - 0.18) / 0.09)),
        clicking: t > 0.27 && t < 0.31,
        ripple: t > 0.27 ? (t - 0.27) / 0.05 : 0,
      };
    } else if (t > 0.56 && t < 0.66) {
      cursor = {
        x: lerp(640, 640, 1),
        y: lerp(460, 560, easeInOutCubic((t - 0.56) / 0.06)),
        clicking: t > 0.61 && t < 0.65,
        ripple: t > 0.61 ? (t - 0.61) / 0.05 : 0,
      };
    } else if (t > 0.78 && t < 0.87) {
      cursor = {
        x: 640,
        y: lerp(430, 515, easeInOutCubic((t - 0.78) / 0.06)),
        clicking: t > 0.83 && t < 0.86,
        ripple: t > 0.83 ? (t - 0.83) / 0.04 : 0,
      };
    }
  } else if (scene.id === 9) {
    if (t < 0.36) {
      // Glide to the real orange "تحميل تطبيق الإدارة" button inside the login portal toolbar
      cursor = {
        x: lerp(640, 260, easeInOutCubic(t / 0.2)),
        y: lerp(420, 152, easeInOutCubic(t / 0.2)),
        clicking: t > 0.24 && t < 0.33,
        ripple: t > 0.24 ? (t - 0.24) / 0.12 : 0,
      };
    } else if (t < 0.68) {
      // Glide to the "تثبيت تطبيق الإدارة" button in the real PWAInstallButton dialog
      cursor = {
        x: lerp(260, 502, easeInOutCubic((t - 0.38) / 0.15)),
        y: lerp(152, 474, easeInOutCubic((t - 0.38) / 0.15)),
        clicking: t > 0.56 && t < 0.65,
        ripple: t > 0.56 ? (t - 0.56) / 0.11 : 0,
      };
    } else if (t < 0.84) {
      // Tap the newly installed app icon on the home screen to launch directly into MemberPortal
      cursor = {
        x: lerp(502, 956, easeInOutCubic((t - 0.68) / 0.09)),
        y: lerp(474, 342, easeInOutCubic((t - 0.68) / 0.09)),
        clicking: t > 0.78 && t < 0.83,
        ripple: t > 0.78 ? (t - 0.78) / 0.07 : 0,
      };
    }
  }

  // Real AdminLoginScreen interactive phase for Scene 8
  const s8RoleTab: 'admin' | 'member' = t >= 0.15 ? 'member' : 'admin';
  const s8MemberMode: 'activate' | 'login' = t >= 0.3 && t < 0.66 ? 'activate' : 'login';
  const s8EnteredPortal = t >= 0.87;
  // Scene 9 phases: toolbar button -> real install modal -> installed icon + direct member launch
  const s9ShowDialog = t >= 0.35 && t < 0.67;
  const s9Installed = t >= 0.67;
  const s9Launched = t >= 0.84;

  return (
    <div
      dir="rtl"
      className="relative w-[1280px] h-[720px] overflow-hidden select-none"
      style={{
        backgroundColor: '#EAF2FB',
        backgroundImage:
          'radial-gradient(ellipse 68% 42% at 10% 8%, rgba(164, 206, 250, 0.78) 0%, rgba(255, 255, 255, 0) 64%), radial-gradient(ellipse 64% 40% at 90% 16%, rgba(254, 208, 166, 0.56) 0%, rgba(255, 255, 255, 0) 62%), radial-gradient(ellipse 72% 46% at 18% 52%, rgba(176, 214, 252, 0.62) 0%, rgba(255, 255, 255, 0) 66%), linear-gradient(180deg, #EDF5FD 0%, #F7FBFF 50%, #EBF3FC 100%)',
      }}
    >
      {/* Cool Frosted-Glass Desktop Browser Window — Zero Dark Blue Glow */}
      <div className="absolute inset-x-[18px] top-[12px] bottom-[10px] rounded-[20px] overflow-hidden bg-white/86 border border-white shadow-[0_18px_46px_rgba(7,59,112,0.12),inset_0_1px_0_rgba(255,255,255,0.98)] flex flex-col">
        {/* Light Frosted Browser Chrome Bar */}
        <div className="h-[46px] shrink-0 px-4 bg-[#EDF4FC]/95 border-b border-[#D7E3F0] flex items-center justify-between gap-3">
          {/* Active tab badge on right */}
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/assets/aistudio/emblem_osn_opt.webp"
              alt=""
              className="w-5 h-5 rounded-full object-cover border border-[#CBD5E1] bg-white shrink-0"
            />
            <span className="font-[var(--font-display)] text-[12px] font-extrabold text-[#073B70] whitespace-nowrap">
              منظمة الكشاف الوطني — جمعة سحيم
            </span>
            <span className="inline-flex items-center rounded-full bg-[#FEF2E8] border border-[#FCD9B8] px-2 py-0.5 text-[10.5px] font-extrabold text-[#C4550B] whitespace-nowrap">
              {sceneIndex + 1}/{DARIJA_TUTORIAL_SCENES.length} · {scene.badge}
            </span>
          </div>

          {/* Cool frosted URL pill */}
          <div
            dir="ltr"
            className="flex-1 max-w-[460px] h-[28px] rounded-full bg-white/95 border border-[#D4E0EE] px-3 flex items-center gap-2 text-[11.5px] font-mono text-[#334E68] shadow-[inset_0_1px_2px_rgba(7,59,112,0.04)]"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">https://{scene.urlPath}</span>
          </div>

          {/* Window dots (soft macOS frosted palette) */}
          <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FCA5A5] border border-[#F87171]/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FDE68A] border border-[#FBBF24]/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#86EFAC] border border-[#4ADE80]/60" />
          </div>
        </div>

        {/* REAL Platform Viewport Area */}
        <div className="relative flex-1 overflow-hidden bg-[#F3F6FA]">
          {/* Live Real Platform Header (non-interactive replica using exact Header component!) */}
          <div className="relative z-40 pointer-events-none">
            <Header
              lang="ar"
              activeView={headerView}
              activeSection={headerView}
              onNavigate={noop}
              onToggleLang={noop}
            />
          </div>

          {/* Highlight ring around the real top-left "الإدارة" button during Scene 7 */}
          {scene.id === 7 && t > 0.45 && (
            <div
              className="pointer-events-none absolute z-[70] top-[11px] left-[42px] w-[76px] h-[36px] rounded-md border-[3px] border-[#F47721] shadow-[0_0_0_6px_rgba(244,119,33,0.18)] animate-pulse"
              aria-hidden="true"
            />
          )}

          {/* ================= SCENES 1 & 2 (before click): REAL HeroSection ================= */}
          {(scene.id === 1 || (scene.id === 2 && t < 0.58)) && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div
                style={{
                  width: '1555px',
                  transform: `scale(0.8) translateY(${scene.id === 1 ? -easeOutCubic(t) * 28 : -18}px)`,
                  transformOrigin: 'top right',
                }}
                className="[&_.scout-cover-page]:!min-h-[820px] [&_.scout-cover-page]:!h-[820px] [&_.scout-hero-parallax-content]:!pt-20 [&_.scout-hero-parallax-content]:!pb-4"
              >
                <HeroSection
                  lang="ar"
                  stats={stats}
                  settings={DEFAULT_SETTINGS}
                  onNavigate={noop}
                />
              </div>

              {/* Exact spotlight ring around the real orange "سجّل الآن" button on Scene 2 */}
              {scene.id === 2 && t > 0.14 && (
                <div
                  className="absolute z-[65] rounded-full border-[3px] border-[#F47721] shadow-[0_0_0_8px_rgba(244,119,33,0.22)] animate-pulse"
                  style={{ left: '660px', top: '382px', width: '132px', height: '48px' }}
                />
              )}
            </div>
          )}

          {/* ================= SCENE 2 (after click): Form opens overview ================= */}
          {scene.id === 2 && t >= 0.58 && (
            <div className="absolute inset-0 top-[58px] pointer-events-none">
              <RealFormShell activeStep={1} progressPct={0} missingCount={10}>
                <div className="grid grid-cols-4 gap-3.5 py-6">
                  {[
                    { n: '01', t: 'الهوية والانتماء', d: 'الصورة الشخصية، الاسم، تاريخ الازدياد، الفوج والمرحلة.' },
                    { n: '02', t: 'التواصل والدراسة', d: 'الهاتف، الواتساب، البريد، المدينة وولي الأمر للقاصرين.' },
                    { n: '03', t: 'الوثائق المطلوبة', d: 'البطاقة الوطنية والشهادات مع إمكانية المعاينة.' },
                    { n: '04', t: 'الموافقة والإيداع', d: 'ملخص كامل، 3 موافقات وإرسال طلب الانخراط.' },
                  ].map((item, idx) => (
                    <div
                      key={item.n}
                      className={`scout-subcard text-center py-6 px-3 transition-all ${
                        idx === 0 ? 'border-[#F47721] bg-[#FEF2E8]/60 shadow-sm' : ''
                      }`}
                    >
                      <span className="inline-flex w-11 h-11 rounded-full bg-[#073B70] text-white font-mono font-extrabold text-[15px] items-center justify-center mb-3">
                        {item.n}
                      </span>
                      <h4 className="font-[var(--font-display)] font-extrabold text-[15px] text-[#073B70]">
                        {item.t}
                      </h4>
                      <p className="text-[12.5px] text-[#52657A] mt-1.5 leading-relaxed">{item.d}</p>
                    </div>
                  ))}
                </div>
              </RealFormShell>
            </div>
          )}

          {/* ================= SCENE 3: REAL Step 1 Form ================= */}
          {scene.id === 3 && (
            <div className="absolute inset-0 top-[58px] pointer-events-none">
              <RealFormShell activeStep={1} progressPct={Math.round(10 + t * 25)} missingCount={Math.max(5, Math.round(10 - t * 5))}>
                <div className="grid grid-cols-12 gap-4 items-start">
                  {/* Right real portrait upload frame */}
                  <div className="col-span-3">
                    <div className={`scout-photo-dropzone !p-3 ${t > 0.22 ? 'border-emerald-400 bg-emerald-50/50' : ''} ${highlightRing(t < 0.28)}`}>
                      <div className="scout-photo-preview !w-[102px] relative">
                        <span className="scout-photo-corner top-1 start-1 border-t-2 border-s-2" />
                        <span className="scout-photo-corner top-1 end-1 border-t-2 border-e-2" />
                        <span className="scout-photo-corner bottom-1 start-1 border-b-2 border-s-2" />
                        <span className="scout-photo-corner bottom-1 end-1 border-b-2 border-e-2" />
                        {t > 0.22 ? (
                          <img
                            src="/assets/aistudio/FB_IMG_1798111187167_cbbd01c8.jpg"
                            alt=""
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <CameraIcon className="w-8 h-8 text-[#073B70]/40" />
                        )}
                      </div>
                      <span className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-[11px] font-bold ${
                        t > 0.22 ? 'bg-emerald-600 text-white' : 'bg-[#073B70] text-white'
                      }`}>
                        {t > 0.22 ? <CheckIcon className="w-3 h-3" /> : <UploadIcon className="w-3 h-3" />}
                        <span>{t > 0.22 ? 'تم رفع الصورة' : 'رفع الصورة الشخصية'}</span>
                      </span>
                      <span className="text-[10.5px] text-[#52657A]">JPG أو PNG · بحد أقصى 5MB</span>
                    </div>
                  </div>

                  {/* Left real identity & affiliation fields */}
                  <div className="col-span-9 scout-subcard !p-3.5 space-y-3">
                    <div className="scout-subcard-title !mb-2 !pb-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <UserIcon className="w-4 h-4 text-[#F47721]" />
                        <span>الهوية الشخصية والانتماء الكشفي</span>
                      </span>
                      {t > 0.36 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2E8] border border-[#FCD9B8] px-2.5 py-0.5 text-[11px] font-bold text-[#C4550B]">
                          السن: 15 سنة · مقترح: الكشافة المتقدمة
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="scout-label">الاسم الكامل *</label>
                        <div className={`scout-input flex items-center text-[13px] font-bold !min-h-[38px] ${t > 0.34 ? 'scout-input-valid' : ''}`}>
                          {typed('يوسف الإدريسي', t, 0.22, 0.38)}
                        </div>
                      </div>
                      <div className={highlightRing(t >= 0.35 && t < 0.56)}>
                        <label className="scout-label">تاريخ الازدياد *</label>
                        <div className={`scout-input flex items-center gap-2 text-[13px] font-bold !min-h-[38px] ${t > 0.44 ? 'scout-input-valid' : ''}`}>
                          <CalendarIcon className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
                          <span dir="ltr" className="font-mono">{typed('2011-05-14', t, 0.34, 0.46)}</span>
                        </div>
                      </div>
                      <div>
                        <label className="scout-label">الفوج الكشفي *</label>
                        <div className={`scout-input flex items-center gap-2 text-[13px] font-bold !min-h-[38px] ${t > 0.56 ? 'scout-input-valid' : ''}`}>
                          <TentIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>{typed('فوج الأمل الكشفي', t, 0.48, 0.58)}</span>
                        </div>
                      </div>
                      <div>
                        <label className="scout-label">الطليعة / المجموعة</label>
                        <div className={`scout-input flex items-center gap-2 text-[13px] font-bold !min-h-[38px] ${t > 0.7 ? 'scout-input-valid' : ''}`}>
                          <UsersIcon className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
                          <span>{typed('طليعة النصر', t, 0.62, 0.72)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Real Stage Selector Cards */}
                    <div>
                      <label className="scout-label">المرحلة الكشفية *</label>
                      <div className="grid grid-cols-5 gap-2">
                        {SCOUT_STAGES.slice(0, 5).map((st) => {
                          const selected = st.id === 'motaqadem' && t >= 0.58;
                          const suggested = st.id === 'motaqadem' && t >= 0.44 && t < 0.58;
                          return (
                            <div
                              key={st.id}
                              className={`scout-stage-card !min-h-[44px] !px-2 !py-1.5 text-center ${
                                selected
                                  ? 'scout-stage-card-selected'
                                  : suggested
                                  ? 'scout-stage-card-suggested'
                                  : ''
                              }`}
                            >
                              <span className="text-[11.5px] font-extrabold leading-tight">{st.ar}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-0.5">
                      <div>
                        <label className="scout-label">المواهب والاهتمامات</label>
                        <div className="scout-input flex items-center gap-1.5 text-[12.5px] font-semibold !min-h-[36px]">
                          <StarIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>{typed('التخييم، الإسعاف، الموسيقى', t, 0.72, 0.85)}</span>
                        </div>
                      </div>
                      <div className="flex items-end justify-end">
                        <span className={`scout-btn scout-btn-navy !min-h-[38px] !px-5 !text-[12.5px] ${highlightRing(t > 0.84)}`}>
                          <span>حفظ ومتابعة</span>
                          <ArrowLeftIcon className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </RealFormShell>
            </div>
          )}

          {/* ================= SCENE 4: REAL Step 2 Form ================= */}
          {scene.id === 4 && (
            <div className="absolute inset-0 top-[58px] pointer-events-none">
              <RealFormShell activeStep={2} progressPct={Math.round(42 + t * 22)} missingCount={Math.max(2, Math.round(5 - t * 3))}>
                <div className="space-y-3">
                  <div className="scout-subcard !p-3.5">
                    <div className="scout-subcard-title !mb-2.5">
                      <span className="inline-flex items-center gap-1.5">
                        <PhoneIcon className="w-4 h-4 text-[#F47721]" />
                        <span>معلومات التواصل والدراسة</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="scout-label">رقم الهاتف *</label>
                        <div className={`scout-input flex items-center gap-2 !min-h-[38px] ${t > 0.2 ? 'scout-input-valid' : ''}`} dir="ltr">
                          <PhoneIcon className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
                          <span className="font-mono font-bold text-[13px]">{typed('0612345678', t, 0.06, 0.22)}</span>
                        </div>
                      </div>
                      <div>
                        <label className="scout-label">رقم الواتساب</label>
                        <div className={`scout-input flex items-center gap-2 !min-h-[38px] ${t > 0.34 ? 'scout-input-valid' : ''}`} dir="ltr">
                          <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-mono font-bold text-[13px]">{typed('0612345678', t, 0.22, 0.36)}</span>
                        </div>
                      </div>
                      <div>
                        <label className="scout-label">البريد الإلكتروني *</label>
                        <div className={`scout-input flex items-center gap-2 !min-h-[38px] ${t > 0.48 ? 'scout-input-valid' : ''}`} dir="ltr">
                          <MailIcon className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
                          <span className="font-mono text-[12px] font-bold">{typed('youssef@example.ma', t, 0.34, 0.5)}</span>
                        </div>
                      </div>
                      <div>
                        <label className="scout-label">المدينة / نواحي جمعة سحيم *</label>
                        <div className="scout-input flex items-center gap-2 !min-h-[38px] font-bold text-[13px]">
                          <MapPinIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>{typed('جمعة سحيم', t, 0.42, 0.52)}</span>
                        </div>
                      </div>
                      <div>
                        <label className="scout-label">العنوان / الحي</label>
                        <div className="scout-input flex items-center gap-2 !min-h-[38px] font-semibold text-[12.5px]">
                          <HomeIcon className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
                          <span>{typed('حي الأمل، جمعة سحيم', t, 0.5, 0.6)}</span>
                        </div>
                      </div>
                      <div>
                        <label className="scout-label">المستوى الدراسي</label>
                        <div className="scout-input flex items-center gap-2 !min-h-[38px] font-semibold text-[12.5px]">
                          <GraduationCapIcon className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
                          <span>{typed('الأولى بكالوريا', t, 0.56, 0.66)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Real Amber Minor Guardian Alert Card */}
                  <div className={`scout-alert-warning !flex-col !items-stretch !gap-2.5 !p-3.5 ${highlightRing(t > 0.62)}`}>
                    <div className="flex items-center gap-2 font-[var(--font-display)] font-extrabold text-[13px] text-[#92400E]">
                      <BuildingIcon className="w-4 h-4 shrink-0" />
                      <span>تنبيه للقاصرين (أقل من 18 سنة): يرجى إدخال بيانات ولي الأمر وجهة الاتصال للطوارئ</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="scout-label !text-[#92400E]">اسم ولي الأمر</label>
                        <div className="scout-input !min-h-[36px] flex items-center font-bold text-[13px] !border-amber-300 !bg-white">
                          {typed('محمد الإدريسي', t, 0.66, 0.78)}
                        </div>
                      </div>
                      <div>
                        <label className="scout-label !text-[#92400E]">رقم هاتف ولي الأمر / الطوارئ</label>
                        <div className="scout-input !min-h-[36px] flex items-center font-mono font-bold text-[13px] !border-amber-300 !bg-white" dir="ltr">
                          {typed('0698765432', t, 0.74, 0.88)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="scout-btn scout-btn-outline !min-h-[36px] !px-4 !text-[12.5px]">
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                      <span>السابق</span>
                    </span>
                    <span className="scout-btn scout-btn-navy !min-h-[36px] !px-5 !text-[12.5px]">
                      <span>حفظ ومتابعة</span>
                      <ArrowLeftIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </RealFormShell>
            </div>
          )}

          {/* ================= SCENE 5: REAL Step 3 Documents & Preview Modal ================= */}
          {scene.id === 5 && (
            <div className="absolute inset-0 top-[58px] pointer-events-none">
              <RealFormShell activeStep={3} progressPct={Math.round(70 + t * 18)} missingCount={1}>
                <div className="space-y-2.5">
                  <div className="scout-subcard-title">
                    <span className="inline-flex items-center gap-1.5">
                      <SolidDocumentIcon className="w-4 h-4 text-[#F47721]" />
                      <span>رفع الوثائق المطلوبة (JPG / PNG / WebP / PDF ≤ 700 KB)</span>
                    </span>
                  </div>
                  {[
                    { title: 'نسخة البطاقة الوطنية (CIN)', file: 'CIN_Recto_Verso.pdf · 320 KB', at: 0.16 },
                    { title: 'الشهادة المدرسية / الوثائق الإدارية', file: 'Attestation_Scolaire.jpg · 410 KB', at: 0.36 },
                    { title: 'إذن ولي الأمر الموقع', file: 'Autorisation_Parentale.pdf · 240 KB', at: 0.54 },
                  ].map((doc, idx) => {
                    const ready = t >= doc.at;
                    return (
                      <div
                        key={doc.title}
                        className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-4 transition-all ${
                          ready
                            ? 'bg-emerald-50/75 border-emerald-200'
                            : 'bg-[#FAFBFD] border-[var(--scout-border)]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            ready ? 'bg-emerald-600 text-white' : 'bg-[#E2E8F0] text-[#475569]'
                          }`}>
                            {ready ? <CheckCircleIcon className="w-5 h-5" /> : <FileTextIcon className="w-4 h-4" />}
                          </span>
                          <div>
                            <p className="font-[var(--font-display)] font-extrabold text-[13.5px] text-[#073B70]">
                              {doc.title}
                            </p>
                            <p className="text-[11.5px] font-mono text-[#52657A]">
                              {ready ? doc.file : 'اضغط لرفع الملف...'}
                            </p>
                          </div>
                        </div>

                        {ready && (
                          <span className={`scout-btn scout-btn-navy !min-h-[34px] !px-4 !text-[12px] ${idx === 1 && t > 0.62 && t < 0.78 ? highlightRing(true) : ''}`}>
                            <EyeIcon className="w-3.5 h-3.5" />
                            <span>معاينة</span>
                          </span>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between pt-1.5">
                    <span className="scout-btn scout-btn-outline !min-h-[36px] !px-4 !text-[12.5px]">
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                      <span>السابق</span>
                    </span>
                    <span className="scout-btn scout-btn-navy !min-h-[36px] !px-5 !text-[12.5px]">
                      <span>حفظ ومتابعة</span>
                      <ArrowLeftIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </RealFormShell>

              {/* Real Frosted Preview Modal */}
              {t >= 0.74 && (
                <div className="absolute inset-0 z-50 bg-[#E6EFF8]/65 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="scout-card w-[420px] hover:!translate-y-0 shadow-[0_24px_60px_rgba(7,59,112,0.18)] border-white">
                    <div className="bg-[#073B70] text-white px-4 py-2.5 flex items-center justify-between">
                      <span className="font-[var(--font-display)] font-bold text-[13px]">معاينة الوثيقة قبل الإرسال</span>
                      <CloseIcon className="w-4 h-4 opacity-80" />
                    </div>
                    <div className="p-4 bg-white text-center space-y-2.5">
                      <div className="rounded-lg border border-[var(--scout-border)] bg-[#F8FAFC] p-5 space-y-2">
                        <FileTextIcon className="w-10 h-10 text-[#073B70]/45 mx-auto" />
                        <p className="font-[var(--font-display)] font-extrabold text-[14px] text-[#073B70]">
                          الشهادة المدرسية الرسمية
                        </p>
                        <div className="h-2 w-4/5 bg-slate-200 rounded-full mx-auto" />
                        <div className="h-2 w-3/5 bg-slate-200 rounded-full mx-auto" />
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11.5px] font-bold text-emerald-700">
                          <CheckCircleIcon className="w-3.5 h-3.5" />
                          <span>وثيقة واضحة وجاهزة للإرسال</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= SCENE 6: REAL Step 4 Consents & Submit ================= */}
          {scene.id === 6 && (
            <div className="absolute inset-0 top-[58px] pointer-events-none">
              <RealFormShell activeStep={4} progressPct={t > 0.62 ? 100 : 92} missingCount={t > 0.62 ? 0 : 1}>
                <div className="space-y-3">
                  {/* Compact summary card */}
                  <div className="scout-subcard !p-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src="/assets/aistudio/FB_IMG_1798111187167_cbbd01c8.jpg"
                        alt=""
                        className="w-11 h-14 rounded-md object-cover object-top border border-[#CBD5E1]"
                      />
                      <div>
                        <p className="font-[var(--font-display)] font-extrabold text-[14px] text-[#073B70]">
                          يوسف الإدريسي — الكشافة المتقدمة
                        </p>
                        <p className="text-[12px] text-[#52657A]">
                          فوج الأمل الكشفي · جمعة سحيم · 0612345678 · 3 وثائق مرفقة
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11.5px] font-bold text-emerald-700">
                      ملف مكتمل
                    </span>
                  </div>

                  {/* Three mandatory real consent checkboxes */}
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2">
                    {[
                      { text: 'أوافق على النظام الداخلي والمبادئ الكشفية لمنظمة الكشاف الوطني', at: 0.16 },
                      { text: 'أوافق على معالجة البيانات الشخصية لأغراض التسجيل والانخراط فقط', at: 0.34 },
                      { text: 'أؤكد أن جميع المعلومات والوثائق المرفقة صحيحة ودقيقة', at: 0.52 },
                    ].map((c) => {
                      const ok = t >= c.at;
                      return (
                        <div
                          key={c.text}
                          className={`rounded-lg border px-3 py-2 flex items-center gap-2.5 transition-all ${
                            ok ? 'bg-emerald-50/80 border-emerald-300' : 'bg-white border-[#D7E0EC]'
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            ok ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-slate-300'
                          }`}>
                            {ok && <CheckIcon className="w-3.5 h-3.5" />}
                          </span>
                          <span className="text-[12.5px] font-bold text-[#073B70]">{c.text}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="scout-btn scout-btn-outline !min-h-[40px] !px-4 !text-[12.5px]">
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                      <span>السابق</span>
                    </span>
                    <span className={`scout-btn !min-h-[42px] !px-7 !text-[14px] font-extrabold ${
                      t >= 0.8
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'scout-btn-primary'
                    } ${highlightRing(t >= 0.62 && t < 0.84)}`}>
                      {t >= 0.8 ? <CheckCircleIcon className="w-4 h-4" /> : <SendIcon className="w-4 h-4" />}
                      <span>{t >= 0.8 ? 'تم إيداع الملف بنجاح!' : 'تأكيد وإيداع الملف'}</span>
                    </span>
                  </div>
                </div>
              </RealFormShell>
            </div>
          )}

          {/* ================= SCENE 7: REAL ReceiptCard + Go to Admin Button ================= */}
          {scene.id === 7 && (
            <div className="absolute inset-0 top-[58px] scout-band-ivory px-6 py-4 overflow-hidden pointer-events-none">
              <div className="max-w-[780px] mx-auto space-y-2.5">
                {/* Real green confirmation alert matching RegistrationForm receipt banner */}
                <div className="scout-alert-success !py-2.5 !px-4">
                  <CheckCircleIcon className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="text-[12.5px] font-bold text-emerald-900">
                    تم إرسال طلبك بنجاح! اسم المستخدم التلقائي: <span dir="ltr" className="font-mono bg-white border border-emerald-200 px-2 py-0.5 rounded">youssef.id26</span> — انتقل الآن لزر «الإدارة» الفوق عند التوصل برمز التفعيل (6 أرقام).
                  </div>
                </div>

                {/* Real ReceiptCard sheet replica */}
                <div className="bg-white rounded-xl border border-slate-300 ring-1 ring-[#073B70]/10 shadow-md overflow-hidden">
                  <div className="bg-[#073B70] text-white px-5 py-3 flex items-center justify-between border-b-4 border-[#F47721]">
                    <div className="flex items-center gap-3">
                      <img
                        src="/assets/aistudio/emblem_osn_opt.webp"
                        alt=""
                        className="w-10 h-10 rounded-full object-cover bg-white p-0.5"
                      />
                      <div>
                        <p className="font-[var(--font-display)] font-extrabold text-[15px] leading-tight">منظمة الكشاف الوطني</p>
                        <p className="text-[11px] text-[#FDBA74] font-semibold">مندوبية جمعة سحيم · الاستمارة الإلكترونية للانخراط</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#F47721] text-white px-2.5 py-1 rounded-md">
                      قيد المراجعة
                    </span>
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <div className="w-[78px] aspect-[3/4] rounded-lg border border-[#B8C7D9] p-0.5 shrink-0">
                      <img
                        src="/assets/aistudio/FB_IMG_1798111187167_cbbd01c8.jpg"
                        alt=""
                        className="w-full h-full rounded object-cover object-top"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10.5px] font-bold text-[#C4550B]">الاسم الكامل للمنخرط(ة)</p>
                      <p className="font-[var(--font-display)] font-extrabold text-[19px] text-[#073B70]">يوسف الإدريسي</p>
                      <p className="text-[12.5px] font-bold text-[#243B53] mt-0.5">فوج الأمل الكشفي · <span className="text-[#C4550B]">الكشافة المتقدمة</span></p>
                      <p className="text-[11px] text-[#52657A] mt-1">دار الشباب جمعة سحيم — إقليم آسفي · الموسم 2026</p>
                    </div>
                    <div className="flex flex-col items-center shrink-0 w-[138px]">
                      <div className="w-[78px] h-[78px] rounded-lg border border-[var(--scout-border)] bg-white p-1 flex items-center justify-center">
                        {qrDataUrl ? <img src={qrDataUrl} alt="QR" className="w-full h-full object-contain" /> : <QrCodeIcon className="w-7 h-7 text-slate-400" />}
                      </div>
                      <span dir="ltr" className="mt-1.5 w-full text-center font-mono font-bold text-[10px] text-[#073B70] bg-[#EBF2FA] border border-[#C5D9EE] px-1.5 py-0.5 rounded-md">
                        OSN-JS-2026-K8M4P2
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2.5">
                  <span className="scout-btn bg-[#B91C1C] text-white !min-h-[34px] !px-4 !text-[12px]">
                    <DownloadIcon className="w-3.5 h-3.5" />
                    <span>تحميل الاستمارة (PDF)</span>
                  </span>
                  <span className="scout-btn scout-btn-navy !min-h-[34px] !px-4 !text-[12px]">
                    <PrinterIcon className="w-3.5 h-3.5" />
                    <span>طباعة</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ================= SCENE 8: REAL AdminLoginScreen -> بوابة المنخرط -> تفعيل الحساب -> دخول ================= */}
          {scene.id === 8 && (
            <div className="absolute inset-0 top-[58px] scout-section-canvas flex items-center justify-center px-6 py-2 overflow-hidden pointer-events-none">
              <div className="absolute inset-0 zellij-pattern opacity-[0.03]" />

              {!s8EnteredPortal ? (
                <div className="relative z-10 scout-card w-[540px] hover:!translate-y-0 rounded-2xl shadow-[0_18px_44px_rgba(7,59,112,0.12)] border-[#C9D8EA]">
                  <div className="h-1.5 w-full bg-gradient-to-l from-[#073B70] via-[#0B539A] to-[#F47721]" />

                  {/* Real compact AdminLoginScreen header */}
                  <div className="px-6 pt-3 pb-2.5 bg-gradient-to-b from-[#EEF4FB] via-[#F7FAFE] to-white border-b border-[var(--scout-border-subtle)] text-center flex items-center justify-center gap-3">
                    <img
                      src="/emblem-osn-transparent.png"
                      alt=""
                      className="w-11 h-11 object-contain drop-shadow-xs"
                    />
                    <div className="text-start">
                      <h3 className="font-[var(--font-display)] font-extrabold text-[17px] text-[#073B70] leading-tight">
                        {s8RoleTab === 'admin'
                          ? 'فضاء الإدارة'
                          : s8MemberMode === 'activate'
                          ? 'تفعيل حساب المنخرط'
                          : 'دخول المنخرط'}
                      </h3>
                      <p className="text-[11px] font-semibold text-[#52657A]">منظمة الكشاف الوطني — مندوبية جمعة سحيم</p>
                    </div>
                  </div>

                  {/* Real Dual Role Switcher (exact labels & colors!) */}
                  <div className="px-6 pt-3">
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EDF3FA] border border-[#D4E1F0]">
                      <div className={`min-h-[38px] rounded-lg text-[13px] font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                        s8RoleTab === 'admin' ? 'bg-[#073B70] text-white shadow-xs' : 'text-[#334E68]'
                      }`}>
                        <LockIcon className="w-3.5 h-3.5" />
                        <span>بوابة الإدارة</span>
                      </div>
                      <div className={`min-h-[38px] rounded-lg text-[13px] font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                        s8RoleTab === 'member' ? 'bg-[#C4550B] text-white shadow-xs' : 'text-[#334E68]'
                      } ${highlightRing(t < 0.18)}`}>
                        <UserCircleIcon className="w-4 h-4" />
                        <span>بوابة المنخرط</span>
                      </div>
                    </div>
                  </div>

                  {/* Member tab content */}
                  {s8RoleTab === 'admin' ? (
                    <div className="p-6 pt-4 space-y-3 opacity-75">
                      <div>
                        <label className="scout-label">اسم مستخدم الإدارة</label>
                        <div className="scout-input !min-h-[38px] bg-[#FAFBFD]" dir="ltr">admin</div>
                      </div>
                      <div>
                        <label className="scout-label">كلمة مرور الإدارة</label>
                        <div className="scout-input !min-h-[38px] bg-[#FAFBFD]" dir="ltr">••••••••</div>
                      </div>
                      <div className="scout-btn scout-btn-navy w-full !min-h-[42px]">دخول إلى فضاء الإدارة</div>
                    </div>
                  ) : (
                    <div className="p-6 pt-3 space-y-2.5">
                      {/* Real Member Sub-Mode Switcher */}
                      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#FFF6EE] border border-[#F47721]/25">
                        <div className={`min-h-[32px] px-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 ${
                          s8MemberMode === 'login' ? 'bg-[#C4550B] text-white shadow-xs' : 'text-[#073B70]'
                        } ${highlightRing(t >= 0.66 && t < 0.74)}`}>
                          <UserCircleIcon className="w-3 h-3" />
                          <span>دخول</span>
                        </div>
                        <div className={`min-h-[32px] px-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 ${
                          s8MemberMode === 'activate' ? 'bg-[#C4550B] text-white shadow-xs' : 'text-[#073B70]'
                        } ${highlightRing(t >= 0.18 && t < 0.34)}`}>
                          <ShieldCheckIcon className="w-3 h-3" />
                          <span>تفعيل الحساب</span>
                        </div>
                        <div className="min-h-[32px] px-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 text-[#073B70]">
                          <UserPlusIcon className="w-3 h-3" />
                          <span>إنشاء حساب</span>
                        </div>
                        <div className="min-h-[32px] px-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 text-[#073B70]">
                          <RotateCcwIcon className="w-3 h-3" />
                          <span>كلمة السر</span>
                        </div>
                      </div>

                      {s8MemberMode === 'activate' ? (
                        <div className="space-y-2">
                          <div className="rounded-lg bg-[#EEF7F1] border border-emerald-200 px-3 py-1.5 text-[11px] text-emerald-900 font-semibold">
                            أدخل اسم المستخدم ورمز التفعيل المكوّن من 6 أرقام ثم اختر كلمة المرور الجديدة.
                          </div>
                          <div>
                            <label className="scout-label !text-[12px]">اسم المستخدم *</label>
                            <div className="scout-input !min-h-[36px] flex items-center font-mono text-[13px] font-bold" dir="ltr">
                              {typed('youssef.id26', t, 0.31, 0.39)}
                            </div>
                          </div>
                          <div>
                            <label className="scout-label !text-[12px]">رمز التفعيل (6 أرقام) *</label>
                            <div className="scout-input !min-h-[42px] flex items-center justify-center font-mono text-[20px] tracking-[0.28em] font-black text-[#073B70]" dir="ltr">
                              {typed('482915', t, 0.39, 0.49)}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="scout-label !text-[11.5px]">كلمة المرور الجديدة *</label>
                              <div className="scout-input !min-h-[34px] flex items-center text-[13px]" dir="ltr">
                                {typed('••••••••', t, 0.49, 0.55)}
                              </div>
                            </div>
                            <div>
                              <label className="scout-label !text-[11.5px]">تأكيد كلمة المرور *</label>
                              <div className="scout-input !min-h-[34px] flex items-center text-[13px]" dir="ltr">
                                {typed('••••••••', t, 0.53, 0.58)}
                              </div>
                            </div>
                          </div>
                          <div className={`scout-btn bg-emerald-600 text-white w-full !min-h-[40px] !text-[13.5px] font-extrabold rounded-xl ${highlightRing(t >= 0.58 && t < 0.65)}`}>
                            <ShieldCheckIcon className="w-4 h-4" />
                            <span>تفعيل الحساب وحفظ كلمة المرور</span>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="scout-alert-success !py-2 !px-3 !text-[11.5px]">
                            <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="font-bold">تم تفعيل حسابك بنجاح! يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.</span>
                          </div>
                          <div>
                            <label className="scout-label !text-[12px]">اسم المنخرط (المستخدم)</label>
                            <div className="scout-input !min-h-[38px] flex items-center font-mono text-[13px] font-bold" dir="ltr">
                              {typed('youssef.id26', t, 0.68, 0.74)}
                            </div>
                          </div>
                          <div>
                            <label className="scout-label !text-[12px]">كلمة السر</label>
                            <div className="scout-input !min-h-[38px] flex items-center text-[13px]" dir="ltr">
                              {typed('••••••••', t, 0.74, 0.79)}
                            </div>
                          </div>
                          <div className={`scout-btn bg-[#C4550B] text-white w-full !min-h-[42px] !text-[14px] font-extrabold rounded-xl ${highlightRing(t >= 0.79 && t < 0.87)}`}>
                            <span>دخول لفضاء المنخرط</span>
                            <ArrowLeftIcon className="w-4 h-4" />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Real Frosted-Glass MemberPortal Welcome Screen */
                <div className="relative z-10 w-full max-w-[1060px] mx-auto space-y-3">
                  <div className="scout-card hover:!translate-y-0 p-4 flex items-center justify-between gap-4 border-white">
                    <div className="flex items-center gap-3.5">
                      <img
                        src="/assets/aistudio/FB_IMG_1798111187167_cbbd01c8.jpg"
                        alt=""
                        className="w-14 h-14 rounded-full object-cover object-top border-2 border-[#F47721] shadow-sm"
                      />
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-700">
                          <CheckCircleIcon className="w-3 h-3" />
                          <span>حساب مفعّل</span>
                        </span>
                        <h3 className="font-[var(--font-display)] font-black text-[19px] text-[#073B70] leading-tight mt-0.5">
                          مرحباً بك في فضاء المنخرط، يوسف الإدريسي
                        </h3>
                        <p className="text-[12px] font-semibold text-[#52657A]">
                          فوج الأمل الكشفي · الكشافة المتقدمة · <span dir="ltr" className="font-mono">OSN-JS-2026-K8M4P2</span>
                        </p>
                      </div>
                    </div>
                    <div className="w-16 h-16 rounded-xl border border-[var(--scout-border)] bg-white p-1 shrink-0">
                      {qrDataUrl && <img src={qrDataUrl} alt="QR" className="w-full h-full object-contain" />}
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-3">
                    {[
                      { icon: SolidScoutPassportIcon, title: 'بطاقتي الرقمية', sub: 'رقم الانخراط وQR Code' },
                      { icon: SolidMegaphoneIcon, title: 'أخبار المندوبية', sub: 'آخر المستجدات' },
                      { icon: SolidScoutDecreeIcon, title: 'القرارات والمذكرات', sub: 'البلاغات الرسمية' },
                      { icon: SolidScoutAnthemIcon, title: 'الأناشيد الكشفية', sub: 'مشغّل صوتي حصري' },
                      { icon: SolidCalendarEventsIcon, title: 'الأنشطة والمخيمات', sub: 'التسجيل والمشاركة' },
                    ].map(({ icon: Icon, title, sub }) => (
                      <div key={title} className="scout-card hover:!translate-y-0 p-3.5 text-center border-white">
                        <span className="w-10 h-10 rounded-full bg-[#FEF2E8] border border-[#FCD9B8] text-[#C4550B] flex items-center justify-center mx-auto mb-2">
                          <Icon className="w-5 h-5" />
                        </span>
                        <p className="font-[var(--font-display)] font-extrabold text-[13px] text-[#073B70]">{title}</p>
                        <p className="text-[11px] text-[#52657A] mt-0.5">{sub}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= SCENE 9: REAL PWA App Install & Direct Member Login ================= */}
          {scene.id === 9 && (
            <div className="absolute inset-0 top-[58px] scout-section-canvas flex flex-col justify-between px-6 py-4 overflow-hidden pointer-events-none">
              <div className="absolute inset-0 zellij-pattern opacity-[0.03]" />

              {/* Real Portal Install Action Strip */}
              <div className="relative z-10 w-full max-w-[1080px] mx-auto flex items-center justify-between gap-4 rounded-2xl bg-white/90 border border-white shadow-[0_8px_24px_rgba(7,59,112,0.08)] px-5 py-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="OSN"
                    className="w-10 h-10 rounded-full border border-[#CBD5E1] bg-white p-0.5 object-contain shrink-0"
                  />
                  <div>
                    <p className="font-[var(--font-display)] font-extrabold text-[15px] text-[#073B70] leading-tight">
                      تطبيق منظمة الكشاف الوطني — مندوبية جمعة سحيم
                    </p>
                    <p className="text-[11.5px] font-semibold text-[#52657A]">
                      نزّل التطبيق على هاتفك أو حاسوبك وادخل مباشرة لبوابة المنخرط دون الحاجة للمتصفح
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="min-h-[38px] px-4 rounded-full bg-white border border-[#073B70]/15 text-[#073B70] inline-flex items-center gap-2 text-[12.5px] font-bold shadow-xs">
                    <SolidGridIcon className="w-4 h-4 text-[#F47721]" />
                    <span>إضافة إلى الشاشة</span>
                  </span>
                  <span
                    className={`scout-btn bg-[#F47721] text-white !min-h-[38px] !px-4 !text-[12.5px] font-extrabold shadow-xs ${highlightRing(!s9ShowDialog && !s9Installed && t > 0.08)}`}
                  >
                    <DownloadIcon className="w-4 h-4 shrink-0" />
                    <span>تحميل تطبيق الإدارة</span>
                  </span>
                </div>
              </div>

              {/* Main Area */}
              {!s9Installed ? (
                <div className="relative z-10 flex-1 flex items-center justify-center">
                  {/* Real AdminLoginScreen Member Portal preview behind dialog */}
                  <div
                    className={`scout-card w-[540px] hover:!translate-y-0 rounded-2xl border-[#C9D8EA] transition-opacity ${
                      s9ShowDialog ? 'opacity-45' : 'opacity-100'
                    }`}
                  >
                    <div className="h-1.5 w-full bg-gradient-to-l from-[#073B70] via-[#0B539A] to-[#F47721]" />
                    <div className="p-5 space-y-3">
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EDF3FA] border border-[#D4E1F0]">
                        <div className="min-h-[36px] rounded-lg text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 text-[#334E68]">
                          <LockIcon className="w-3.5 h-3.5" />
                          <span>بوابة الإدارة</span>
                        </div>
                        <div className="min-h-[36px] rounded-lg text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 bg-[#C4550B] text-white shadow-xs">
                          <UserCircleIcon className="w-4 h-4" />
                          <span>بوابة المنخرط</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="scout-label !text-[11.5px]">اسم المستخدم</label>
                          <div className="scout-input !min-h-[36px] flex items-center font-mono font-bold text-[13px]" dir="ltr">
                            youssef.id26
                          </div>
                        </div>
                        <div>
                          <label className="scout-label !text-[11.5px]">كلمة المرور</label>
                          <div className="scout-input !min-h-[36px] flex items-center text-[13px]" dir="ltr">
                            ••••••••
                          </div>
                        </div>
                      </div>
                      <div className="scout-btn bg-[#C4550B] text-white w-full !min-h-[40px] !text-[13.5px] font-extrabold rounded-xl">
                        <span>دخول لفضاء المنخرط</span>
                        <ArrowLeftIcon className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  {/* Exact Replica of Real PWAInstallButton Dialog */}
                  {s9ShowDialog && (
                    <div className="absolute inset-0 z-30 flex items-center justify-center">
                      <div className="bg-white border border-[var(--scout-border)] rounded-2xl w-[460px] p-5 shadow-[0_24px_60px_rgba(7,59,112,0.22)] space-y-3.5">
                        <div className="flex items-start justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                          <div className="flex items-center gap-3">
                            <img
                              src="/pwa-192x192.png"
                              alt="OSN"
                              className="w-12 h-12 rounded-full bg-[#F3F6FA] p-0.5 border border-[var(--scout-border)] shrink-0 object-contain"
                            />
                            <div>
                              <h3 className="font-[var(--font-display)] font-extrabold text-[16px] text-[#073B70]">
                                تنزيل وتثبيت تطبيق الإدارة
                              </h3>
                              <p className="text-[12px] text-[var(--scout-text-muted)]">
                                تطبيق مستقل خاص ببوابة الإدارة والمنخرطين فقط
                              </p>
                            </div>
                          </div>
                          <CloseIcon className="w-4 h-4 text-[#64748B]" />
                        </div>

                        <p className="text-[13px] text-[#243B53] leading-relaxed">
                          اضغط على الزر أسفله لتنزيل التطبيق على هاتفك أو حاسوبك والدخول مباشرة إلى حساب المنخرط الخاص بك.
                        </p>

                        <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold text-[#334E68]">
                          <div className="rounded-xl bg-[#F4F8FD] border border-[#D4E2F4] px-3 py-2">
                            <span className="font-extrabold text-[#073B70] block">أندرويد / حاسوب</span>
                            <span>القائمة (⋮) ← تثبيت التطبيق</span>
                          </div>
                          <div className="rounded-xl bg-[#FFF8F2] border border-[#FCD9B8] px-3 py-2">
                            <span className="font-extrabold text-[#C4550B] block">آيفون (Safari)</span>
                            <span>مشاركة ← إضافة إلى الشاشة</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <span className="scout-btn scout-btn-outline !min-h-[38px] !px-4 !text-[12.5px]">
                            إلغاء
                          </span>
                          <span
                            className={`scout-btn scout-btn-primary !min-h-[38px] !px-5 !text-[13px] font-extrabold ${highlightRing(t >= 0.48)}`}
                          >
                            <DownloadIcon className="w-4 h-4 shrink-0" />
                            <span>تثبيت تطبيق الإدارة</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Installed App Home Screen Shortcut + Direct Member Account Access */
                <div className="relative z-10 flex-1 w-full max-w-[1080px] mx-auto grid grid-cols-12 gap-5 items-center py-2">
                  {/* Right: Installed Phone/Device Home Screen Card */}
                  <div className="col-span-4 scout-card hover:!translate-y-0 p-5 border-white text-center space-y-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11.5px] font-extrabold text-emerald-700">
                      <CheckCircleIcon className="w-3.5 h-3.5" />
                      <span>تم تثبيت التطبيق بنجاح</span>
                    </span>

                    <div className="rounded-2xl bg-gradient-to-b from-[#EDF5FD] to-[#F7FBFF] border border-[#D4E2F4] p-6 flex flex-col items-center gap-3">
                      <div
                        className={`w-24 h-24 rounded-[24px] bg-white border border-[#CBD5E1] shadow-[0_12px_28px_rgba(7,59,112,0.16)] flex items-center justify-center p-2 transition-transform ${
                          s9Launched ? 'scale-105' : ''
                        } ${highlightRing(!s9Launched)}`}
                      >
                        <img
                          src="/pwa-192x192.png"
                          alt="تطبيق الكشاف الوطني"
                          className="w-full h-full object-contain rounded-2xl"
                        />
                      </div>
                      <div>
                        <p className="font-[var(--font-display)] font-black text-[15px] text-[#073B70]">
                          الكشاف الوطني
                        </p>
                        <p className="text-[11.5px] font-semibold text-[#52657A]">
                          تطبيق المنخرطين والإدارة
                        </p>
                      </div>
                    </div>

                    <p className="text-[11.5px] font-bold text-[#334E68]">
                      افتح الأيقونة مباشرة من الشاشة الرئيسية للدخول إلى حسابك
                    </p>
                  </div>

                  {/* Left: Direct Member Account Opened Standalone */}
                  <div className="col-span-8 scout-card hover:!translate-y-0 p-5 border-white space-y-3.5">
                    <div className="flex items-center justify-between gap-3 border-b border-[var(--scout-border-subtle)] pb-3">
                      <div className="flex items-center gap-3">
                        <img
                          src="/assets/aistudio/FB_IMG_1798111187167_cbbd01c8.jpg"
                          alt=""
                          className="w-12 h-12 rounded-full object-cover object-top border-2 border-[#F47721]"
                        />
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2E8] border border-[#FCD9B8] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#C4550B]">
                            {s9Launched ? 'تم الدخول من التطبيق مباشرة' : 'جاهز لفتح حساب المنخرط'}
                          </span>
                          <h3 className="font-[var(--font-display)] font-black text-[18px] text-[#073B70] leading-tight mt-0.5">
                            بوابة المنخرط — يوسف الإدريسي
                          </h3>
                        </div>
                      </div>
                      <div className="w-14 h-14 rounded-xl border border-[var(--scout-border)] bg-white p-1 shrink-0">
                        {qrDataUrl && <img src={qrDataUrl} alt="QR" className="w-full h-full object-contain" />}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        { icon: SolidScoutPassportIcon, title: 'بطاقتي الرقمية', sub: 'رقم الانخراط وQR Code' },
                        { icon: SolidScoutAnthemIcon, title: 'الأناشيد الكشفية', sub: 'استماع مباشر من التطبيق' },
                        { icon: SolidCalendarEventsIcon, title: 'الأنشطة والمخيمات', sub: 'تسجيل ومتابعة فورية' },
                      ].map(({ icon: Icon, title, sub }) => (
                        <div key={title} className="rounded-xl bg-[#F8FBFF] border border-[#D4E2F4] p-3 text-center">
                          <span className="w-9 h-9 rounded-full bg-[#FEF2E8] border border-[#FCD9B8] text-[#C4550B] flex items-center justify-center mx-auto mb-1.5">
                            <Icon className="w-4.5 h-4.5" />
                          </span>
                          <p className="font-[var(--font-display)] font-extrabold text-[12.5px] text-[#073B70]">{title}</p>
                          <p className="text-[10.5px] text-[#52657A] mt-0.5">{sub}</p>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 flex items-center gap-2 text-[12.5px] font-bold text-emerald-900">
                      <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>أيقونة التطبيق متوفرة الآن على شاشة جهازك للدخول السريع إلى حسابك في أي وقت!</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Animated Real Desktop Cursor */}
          {cursor && <StageCursor {...cursor} />}
        </div>
      </div>
    </div>
  );
}
