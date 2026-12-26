import { useEffect, useRef, useState } from 'react';
import {
  DownloadIcon,
  MaximizeIcon,
  MinimizeIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SolidFilmIcon,
  Volume2Icon,
  VolumeXIcon,
} from './ScoutIcons';
import { ScrollReveal } from './ScrollReveal';
import type { Language } from '../types/scout';

interface HeroVideoShowcaseProps {
  lang: Language;
  seasonYear: string;
}

interface VideoChapter {
  id: string;
  time: number;
  labelAr: string;
  labelFr: string;
}

const VIDEO_SRC = '/assets/aistudio/scout_activities_highlights_2026.mp4?v=2';
const POSTER_SRC = '/assets/aistudio/scout_activities_poster_2026.webp';
const DOWNLOAD_NAME = 'osn-jemaat-shaim-activities-2026.mp4';
const DEFAULT_DURATION = 36;

const VIDEO_CHAPTERS: VideoChapter[] = [
  { id: 'intro', time: 0, labelAr: 'الشعار', labelFr: 'Emblème' },
  { id: 'field', time: 3.6, labelAr: 'القيادة والميدان', labelFr: 'Discipline' },
  { id: 'workshops', time: 10.1, labelAr: 'الورشات', labelFr: 'Ateliers' },
  { id: 'citizenship', time: 13.3, labelAr: 'المواطنة', labelFr: 'Citoyenneté' },
  { id: 'meetings', time: 16.4, labelAr: 'اللقاءات', labelFr: 'Rencontres' },
  { id: 'cadres', time: 19.6, labelAr: 'الأطر', labelFr: 'Cadres' },
  { id: 'youth', time: 25.9, labelAr: 'الشباب', labelFr: 'Jeunesse' },
  { id: 'outro', time: 32.0, labelAr: 'الختام', labelFr: 'Conclusion' },
];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getActiveChapterId(time: number): string {
  let active = VIDEO_CHAPTERS[0].id;
  for (const ch of VIDEO_CHAPTERS) {
    if (time + 0.15 >= ch.time) {
      active = ch.id;
    }
  }
  return active;
}

export function HeroVideoShowcase({ lang, seasonYear }: HeroVideoShowcaseProps) {
  const isAr = lang === 'ar';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const pendingActionRef = useRef<{ unmute?: boolean; seekTo?: number } | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [pulseAction, setPulseAction] = useState<'play' | 'pause' | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShouldLoadVideo(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadVideo(true);
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!shouldLoadVideo) return;
    const video = videoRef.current;
    if (!video) return;

    const pending = pendingActionRef.current;
    pendingActionRef.current = null;

    if (pending) {
      if (pending.unmute) {
        video.muted = false;
        setIsMuted(false);
      } else {
        video.muted = true;
      }
      if (typeof pending.seekTo === 'number') {
        video.currentTime = pending.seekTo;
        setCurrentTime(pending.seekTo);
      }
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      video.pause();
      setIsPlaying(false);
      return;
    }

    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
        });
    }
  }, [shouldLoadVideo]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const flashFeedback = (action: 'play' | 'pause') => {
    setPulseAction(action);
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setPulseAction(null);
    }, 520);
  };

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video || videoError) return;
    if (!shouldLoadVideo) {
      setShouldLoadVideo(true);
      return;
    }
    if (video.paused) {
      video
        .play()
        .then(() => {
          setIsPlaying(true);
          flashFeedback('play');
        })
        .catch(() => setIsPlaying(false));
    } else {
      video.pause();
      setIsPlaying(false);
      flashFeedback('pause');
    }
  };

  const handleToggleMute = () => {
    const video = videoRef.current;
    if (!video || videoError) return;
    if (!shouldLoadVideo) {
      pendingActionRef.current = { unmute: true };
      setIsMuted(false);
      setShouldLoadVideo(true);
      return;
    }
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.paused) {
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleUnmuteFromPrompt = () => {
    const video = videoRef.current;
    if (!video || videoError) return;
    if (!shouldLoadVideo) {
      pendingActionRef.current = { unmute: true };
      setIsMuted(false);
      setShouldLoadVideo(true);
      return;
    }
    video.muted = false;
    setIsMuted(false);
    if (video.paused) {
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    setVideoError(false);
    if (!shouldLoadVideo) {
      pendingActionRef.current = { seekTo: 0 };
      setCurrentTime(0);
      setShouldLoadVideo(true);
      return;
    }
    video.currentTime = 0;
    setCurrentTime(0);
    video
      .play()
      .then(() => {
        setIsPlaying(true);
        flashFeedback('play');
      })
      .catch(() => setIsPlaying(false));
  };

  const handleJumpChapter = (targetTime: number) => {
    const video = videoRef.current;
    if (!video || videoError) return;
    if (!shouldLoadVideo) {
      pendingActionRef.current = { seekTo: targetTime };
      setCurrentTime(targetTime);
      setShouldLoadVideo(true);
      return;
    }
    video.currentTime = targetTime;
    setCurrentTime(targetTime);
    if (video.paused) {
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleToggleFullscreen = () => {
    const target = containerRef.current ?? videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {
        videoRef.current?.requestFullscreen?.().catch(() => {});
      });
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLButtonElement>) => {
    const video = videoRef.current;
    if (!video || !duration || videoError) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rawRatio = isAr
      ? (rect.right - e.clientX) / rect.width
      : (e.clientX - rect.left) / rect.width;
    const ratio = Math.min(1, Math.max(0, rawRatio));
    const nextTime = ratio * duration;
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'BUTTON' || tag === 'A') return;
    if (e.code === 'Space') {
      e.preventDefault();
      handleTogglePlay();
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      handleToggleMute();
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      handleToggleFullscreen();
    }
  };

  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const activeChapterId = getActiveChapterId(currentTime);

  return (
    <section
      id="activities-video-section"
      aria-labelledby="activities-video-heading"
      data-testid="activities-video-section"
      className="bg-[#FAFBFD] border-t border-[var(--scout-border-subtle)] py-10"
    >
      <div className="scout-container max-w-6xl">
        <ScrollReveal variant="clip">
          <div
            ref={containerRef}
            id="scout-video-showcase"
            data-testid="hero-video-showcase"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            className={
              isFullscreen
                ? 'relative w-full h-screen bg-[#041E3A] flex flex-col justify-center overflow-hidden outline-none'
                : 'relative w-full rounded-[var(--radius-lg)] bg-white border border-[var(--scout-border)] shadow-[var(--shadow-sm)] p-5 sm:p-6 flex flex-col gap-4 scout-interactive-card scout-top-accent-hover outline-none focus-visible:ring-2 focus-visible:ring-[#073B70]/30'
            }
          >
            {/* Unified Header & Controls Row matching platform cards */}
            <div
              className={
                isFullscreen
                  ? 'w-full bg-white border-t border-[#E6EEF8] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 order-2'
                  : 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3'
              }
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0 transition-transform duration-300 hover:scale-105">
                  <SolidFilmIcon className="w-5.5 h-5.5" />
                </div>
                <div className="min-w-0 text-start">
                  <p className="font-[var(--font-display)] text-xs font-bold text-[#C4550B] mb-0.5">
                    {isAr ? `ملخص الأنشطة • ${seasonYear}` : `Résumé des activités • ${seasonYear}`}
                  </p>
                  <h2
                    id="activities-video-heading"
                    className="font-[var(--font-display)] font-extrabold text-[1.15rem] sm:text-[1.24rem] text-[#073B70] leading-snug"
                  >
                    {isAr
                      ? 'أبرز الأنشطة والمحطات الكشفية'
                      : 'Moments forts de nos activités'}
                  </h2>
                  <p className="text-[13px] text-[var(--scout-text-muted)] mt-0.5">
                    {isAr
                      ? 'ملخص مصوّر لأبرز أنشطة مندوبية جمعة سحيم بإيقاع كشفي عسكري'
                      : 'Rétrospective de la délégation Jemaat Shaim sur rythme de marche scoute'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                <span
                  dir="ltr"
                  className="text-[11.5px] font-bold text-[#334155] bg-[#F1F5F9] border border-[#CBD5E1] rounded-md px-2.5 py-1 tabular-nums whitespace-nowrap"
                >
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={
                    isMuted
                      ? isAr
                        ? 'تشغيل الصوت والإيقاع العسكري'
                        : 'Activer le son'
                      : isAr
                        ? 'كتم الصوت'
                        : 'Couper le son'
                  }
                  data-testid="hero-video-mute"
                  className={`h-8 px-2.5 rounded-md text-[11.5px] font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                    isMuted
                      ? 'bg-[#FFF7F0] hover:bg-[#F47721] text-[#C4550B] hover:text-white border-[#F6C8A5]'
                      : 'bg-[#073B70] hover:bg-[#052A52] text-white border-[#073B70]'
                  }`}
                >
                  {isMuted ? (
                    <>
                      <VolumeXIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'الصوت' : 'Son'}</span>
                    </>
                  ) : (
                    <>
                      <Volume2Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'مفعّل' : 'Activé'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReplay}
                  title={isAr ? 'إعادة التشغيل من البداية' : 'Rejouer'}
                  aria-label={isAr ? 'إعادة التشغيل' : 'Rejouer'}
                  className="w-8 h-8 rounded-md bg-[#F1F5F9] hover:bg-[#073B70] text-[#334155] hover:text-white border border-[#CBD5E1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcwIcon className="w-3.5 h-3.5" />
                </button>

                <a
                  href={VIDEO_SRC}
                  download={DOWNLOAD_NAME}
                  title={isAr ? 'تحميل الفيديو' : 'Télécharger la vidéo'}
                  aria-label={isAr ? 'تحميل الفيديو' : 'Télécharger la vidéo'}
                  className="w-8 h-8 rounded-md bg-[#F1F5F9] hover:bg-[#073B70] text-[#334155] hover:text-white border border-[#CBD5E1] flex items-center justify-center transition-colors shrink-0"
                >
                  <DownloadIcon className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title={
                    isFullscreen
                      ? isAr
                        ? 'إنهاء ملء الشاشة'
                        : 'Quitter le plein écran'
                      : isAr
                        ? 'ملء الشاشة'
                        : 'Plein écran'
                  }
                  aria-label={
                    isFullscreen
                      ? isAr
                        ? 'إنهاء ملء الشاشة'
                        : 'Quitter le plein écran'
                      : isAr
                        ? 'ملء الشاشة'
                        : 'Plein écran'
                  }
                  data-testid="hero-video-fullscreen"
                  className="w-8 h-8 rounded-md bg-[#F1F5F9] hover:bg-[#073B70] text-[#334155] hover:text-white border border-[#CBD5E1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  {isFullscreen ? (
                    <MinimizeIcon className="w-3.5 h-3.5" />
                  ) : (
                    <MaximizeIcon className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={
                    isPlaying
                      ? isAr
                        ? 'إيقاف مؤقت'
                        : 'Pause'
                      : isAr
                        ? 'تشغيل'
                        : 'Lire'
                  }
                  data-testid="hero-video-toggle"
                  className="w-8 h-8 rounded-md bg-[#073B70] hover:bg-[#052A52] text-white shadow-xs flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  {isPlaying ? (
                    <PauseIcon className="w-3.5 h-3.5" />
                  ) : (
                    <PlayIcon className="w-3.5 h-3.5 translate-x-[0.5px]" />
                  )}
                </button>
              </div>
            </div>

            {/* Full-Frame 16:9 Video Surface */}
            <div
              className={
                isFullscreen
                  ? 'flex-1 min-h-0 flex flex-col order-1'
                  : 'pt-3 border-t border-[var(--scout-border-subtle)] flex flex-col gap-3'
              }
            >
              <div
                data-testid="hero-video-frame"
                className={
                  isFullscreen
                    ? 'relative flex-1 min-h-0 w-full flex flex-col bg-[#041E3A]'
                    : 'relative w-full rounded-[var(--radius-md)] overflow-hidden border border-[var(--scout-border-subtle)] bg-[#073B70] flex flex-col shadow-xs'
                }
              >
                <div
                  className={
                    isFullscreen
                      ? 'relative flex-1 min-h-0 w-full flex items-center justify-center'
                      : 'relative w-full aspect-video bg-[#073B70]'
                  }
                >
                  {!videoError ? (
                    <video
                      ref={videoRef}
                      src={shouldLoadVideo ? VIDEO_SRC : undefined}
                      poster={POSTER_SRC}
                      autoPlay={shouldLoadVideo}
                      muted
                      loop
                      playsInline
                      preload={shouldLoadVideo ? 'metadata' : 'none'}
                      onLoadedMetadata={(e) => {
                        const d = e.currentTarget.duration;
                        if (Number.isFinite(d) && d > 0) setDuration(d);
                      }}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onError={() => setVideoError(true)}
                      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                      onClick={handleTogglePlay}
                      aria-label={
                        isAr
                          ? 'فيديو أبرز الأنشطة والمحطات الكشفية لمنظمة الكشاف الوطني — مندوبية جمعة سحيم بإيقاع عسكري'
                          : 'Vidéo des moments forts de l’Organisation Scout National — Délégation Jemaat Shaim'
                      }
                      className={`block cursor-pointer w-full h-full ${
                        isFullscreen
                          ? 'max-w-full max-h-full object-contain bg-[#041E3A]'
                          : 'object-cover bg-[#073B70]'
                      }`}
                    />
                  ) : (
                    <div className="relative w-full h-full flex items-center justify-center bg-[#073B70]">
                      <img
                        src={POSTER_SRC}
                        alt={
                          isAr
                            ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
                            : 'Organisation Scout National — Jemaat Shaim'
                        }
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover opacity-50"
                      />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center bg-[#073B70]/65">
                        <p className="font-[var(--font-display)] font-bold text-sm sm:text-base text-white">
                          {isAr
                            ? 'تعذّر تشغيل الفيديو حالياً'
                            : 'Impossible de lire la vidéo pour le moment'}
                        </p>
                        <button
                          type="button"
                          onClick={handleReplay}
                          className="h-9 px-4 rounded-md bg-[#F47721] hover:bg-[#D96212] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcwIcon className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إعادة المحاولة' : 'Réessayer'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* One-tap unmute prompt floating in top-start corner while muted */}
                  {isMuted && !videoError && (
                    <button
                      type="button"
                      onClick={handleUnmuteFromPrompt}
                      data-testid="hero-video-unmute-prompt"
                      className="absolute top-3 start-3 z-10 h-9 px-3.5 rounded-md bg-[#073B70]/88 hover:bg-[#F47721] text-white border border-white/25 backdrop-blur-xs shadow-md text-[12px] font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Volume2Icon className="w-4 h-4 shrink-0" />
                      <span>
                        {isAr ? 'تشغيل الصوت — إيقاع عسكري' : 'Activer le son — marche'}
                      </span>
                    </button>
                  )}

                  {/* Subtle transient play/pause click feedback */}
                  {pulseAction && !videoError && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
                    >
                      <div className="w-16 h-16 rounded-full bg-[#073B70]/75 border border-white/30 text-white flex items-center justify-center shadow-lg transition-transform duration-200 scale-105">
                        {pulseAction === 'play' ? (
                          <PlayIcon className="w-7 h-7 translate-x-[1px]" />
                        ) : (
                          <PauseIcon className="w-7 h-7" />
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* RTL-aware interactive seek bar cleanly beneath the video frame */}
                <button
                  type="button"
                  onClick={handleSeek}
                  aria-label={
                    isAr ? 'تقديم أو إرجاع الفيديو' : 'Naviguer dans la vidéo'
                  }
                  className="group relative block w-full h-[7px] hover:h-[9px] bg-[#E3ECF7] hover:bg-[#D5E3F3] cursor-pointer transition-[height,background-color] duration-150 border-0 p-0 shrink-0"
                >
                  <span
                    className="block h-full bg-[#F47721] transition-[width] duration-150 ease-linear"
                    style={{ width: `${progress}%` }}
                  />
                </button>
              </div>

              {/* Interactive Chapter Jump Bar synced to playback */}
              {!isFullscreen && (
                <div
                  role="tablist"
                  aria-label={isAr ? 'محطات الفيديو' : 'Chapitres de la vidéo'}
                  className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
                >
                  {VIDEO_CHAPTERS.map((chapter) => {
                    const isActive = activeChapterId === chapter.id;
                    return (
                      <button
                        key={chapter.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => handleJumpChapter(chapter.time)}
                        className={`h-8 px-3 rounded-md text-[12px] font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                          isActive
                            ? 'bg-[#073B70] text-white border-[#073B70] shadow-xs'
                            : 'bg-[#F8FAFC] hover:bg-[#EEF4FC] text-[#334155] hover:text-[#073B70] border-[#CBD5E1]'
                        }`}
                      >
                        <span
                          dir="ltr"
                          className={`text-[10.5px] tabular-nums ${
                            isActive ? 'text-[#FBC9A5]' : 'text-[#64748B]'
                          }`}
                        >
                          {formatTime(chapter.time)}
                        </span>
                        <span>{isAr ? chapter.labelAr : chapter.labelFr}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
