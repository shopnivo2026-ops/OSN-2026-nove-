import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CloseIcon,
  DownloadIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SpinnerIcon,
  Volume2Icon,
  VolumeXIcon,
} from './ScoutIcons';
import { RealPlatformTutorialStage } from './tutorial/RealPlatformTutorialStage';
import {
  DARIJA_TUTORIAL_SCENES,
  TUTORIAL_HEIGHT,
  TUTORIAL_WIDTH,
  exportDarijaDesktopVideoWithAudio,
  formatTutorialTime,
} from '../utils/darijaTutorialCanvas';
import type { Language } from '../types/scout';

interface RegistrationVideoTutorialProps {
  lang: Language;
  mode?: 'section' | 'modal';
  onClose?: () => void;
  onStartRegistration?: () => void;
}

export function RegistrationVideoTutorial({
  lang,
  mode = 'section',
  onClose,
}: RegistrationVideoTutorialProps) {
  const isAr = lang === 'ar';
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const emblemRef = useRef<HTMLImageElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobUrlCacheRef = useRef<Map<number, string>>(new Map());
  const sceneStartWallRef = useRef<number>(0);
  const scenePausedProgressRef = useRef<number>(0);
  const exportAbortRef = useRef<AbortController | null>(null);
  const isPlayingRef = useRef(false);
  const isMutedRef = useRef(false);
  const activeSceneIdxRef = useRef(0);

  const [scale, setScale] = useState(0.75);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [localProgress, setLocalProgress] = useState(0);
  const [sceneDurations, setSceneDurations] = useState<number[]>(() =>
    DARIJA_TUTORIAL_SCENES.map((s) => s.defaultDurationSec)
  );
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  isPlayingRef.current = isPlaying;
  isMutedRef.current = isMuted;
  activeSceneIdxRef.current = activeSceneIndex;

  // Dynamically scale the real 1280×720 desktop UI stage cleanly to any container width
  useEffect(() => {
    const el = stageWrapperRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / TUTORIAL_WIDTH);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const stopAudio = useCallback(() => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.onended = null;
      el.ontimeupdate = null;
    }
  }, []);

  const fetchSceneAudioUrl = useCallback(async (sceneId: number): Promise<string> => {
    const cached = audioBlobUrlCacheRef.current.get(sceneId);
    if (cached) return cached;
    const res = await fetch(`/api/tutorial/narration/${sceneId}`);
    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    audioBlobUrlCacheRef.current.set(sceneId, url);
    return url;
  }, []);

  // Load emblem for optional WebM export & clean up blob URLs on unmount
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      emblemRef.current = img;
    };
    img.src = '/assets/aistudio/emblem_osn_opt.webp';

    return () => {
      stopAudio();
      exportAbortRef.current?.abort();
      for (const url of audioBlobUrlCacheRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      audioBlobUrlCacheRef.current.clear();
    };
  }, [stopAudio]);

  const playScene = useCallback(
    async (idx: number, startProgress = 0) => {
      const safeIdx = Math.max(0, Math.min(DARIJA_TUTORIAL_SCENES.length - 1, idx));
      const scene = DARIJA_TUTORIAL_SCENES[safeIdx];
      stopAudio();
      setActiveSceneIndex(safeIdx);
      activeSceneIdxRef.current = safeIdx;
      setLocalProgress(startProgress);
      scenePausedProgressRef.current = startProgress;

      setIsLoadingAudio(true);
      let audioUrl = '';
      try {
        audioUrl = await fetchSceneAudioUrl(scene.id);
      } catch {
        audioUrl = '';
      } finally {
        setIsLoadingAudio(false);
      }

      if (!isPlayingRef.current || activeSceneIdxRef.current !== safeIdx) return;

      // Prefetch next scene narration seamlessly
      const nextScene = DARIJA_TUTORIAL_SCENES[safeIdx + 1];
      if (nextScene && !audioBlobUrlCacheRef.current.has(nextScene.id)) {
        void fetchSceneAudioUrl(nextScene.id).catch(() => {});
      }

      if (audioUrl && audioRef.current) {
        const audio = audioRef.current;
        audio.src = audioUrl;
        audio.muted = isMutedRef.current;
        audio.load();

        const handleLoaded = () => {
          if (Number.isFinite(audio.duration) && audio.duration > 1) {
            const realDur = audio.duration;
            setSceneDurations((prev) => {
              if (Math.abs(prev[safeIdx] - realDur) < 0.2) return prev;
              const copy = [...prev];
              copy[safeIdx] = realDur;
              return copy;
            });
            audio.currentTime = Math.min(realDur - 0.1, startProgress * realDur);
          }
          void audio.play().catch(() => {});
        };
        audio.addEventListener('loadedmetadata', handleLoaded, { once: true });

        audio.onended = () => {
          if (!isPlayingRef.current || activeSceneIdxRef.current !== safeIdx) return;
          if (safeIdx < DARIJA_TUTORIAL_SCENES.length - 1) {
            void playScene(safeIdx + 1, 0);
          } else {
            setLocalProgress(1);
            scenePausedProgressRef.current = 1;
            setIsPlaying(false);
          }
        };
      } else {
        sceneStartWallRef.current =
          performance.now() - startProgress * scene.defaultDurationSec * 1000;
      }
    },
    [fetchSceneAudioUrl, stopAudio]
  );

  // Smooth 60fps progress synced to real HTMLAudioElement.currentTime
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const tick = () => {
      if (!isPlayingRef.current) return;
      const idx = activeSceneIdxRef.current;
      const audio = audioRef.current;
      let p = scenePausedProgressRef.current;

      if (
        audio &&
        audio.src &&
        !audio.paused &&
        Number.isFinite(audio.duration) &&
        audio.duration > 0
      ) {
        p = Math.min(1, audio.currentTime / audio.duration);
      } else if (!audio || !audio.src || audio.error) {
        const dur = sceneDurations[idx] || DARIJA_TUTORIAL_SCENES[idx].defaultDurationSec;
        p = Math.min(1, (performance.now() - sceneStartWallRef.current) / (dur * 1000));
        if (p >= 1) {
          if (idx < DARIJA_TUTORIAL_SCENES.length - 1) {
            void playScene(idx + 1, 0);
          } else {
            setLocalProgress(1);
            scenePausedProgressRef.current = 1;
            setIsPlaying(false);
            return;
          }
        }
      }

      scenePausedProgressRef.current = p;
      setLocalProgress(p);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playScene, sceneDurations]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      isPlayingRef.current = false;
      stopAudio();
      return;
    }
    const isAtEnd = activeSceneIndex === DARIJA_TUTORIAL_SCENES.length - 1 && localProgress >= 0.99;
    const startIdx = isAtEnd ? 0 : activeSceneIndex;
    const startP = isAtEnd ? 0 : localProgress;
    setIsPlaying(true);
    isPlayingRef.current = true;
    void playScene(startIdx, startP);
  };

  const handleRestart = () => {
    setIsPlaying(true);
    isPlayingRef.current = true;
    void playScene(0, 0);
  };

  const jumpToScene = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(DARIJA_TUTORIAL_SCENES.length - 1, idx));
    stopAudio();
    setActiveSceneIndex(safeIdx);
    activeSceneIdxRef.current = safeIdx;
    setLocalProgress(0);
    scenePausedProgressRef.current = 0;
    if (isPlayingRef.current) {
      void playScene(safeIdx, 0);
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    isMutedRef.current = next;
    if (audioRef.current) {
      audioRef.current.muted = next;
    }
  };

  const totalDurationSec = sceneDurations.reduce((a, b) => a + b, 0);
  const currentTotalSec =
    sceneDurations.slice(0, activeSceneIndex).reduce((a, b) => a + b, 0) +
    localProgress * sceneDurations[activeSceneIndex];
  const progressPct =
    totalDurationSec > 0 ? Math.min(100, (currentTotalSec / totalDurationSec) * 100) : 0;

  const handleScrub = (targetSec: number) => {
    let acc = 0;
    for (let i = 0; i < DARIJA_TUTORIAL_SCENES.length; i++) {
      const dur = sceneDurations[i];
      if (targetSec < acc + dur || i === DARIJA_TUTORIAL_SCENES.length - 1) {
        const p = Math.max(0, Math.min(1, (targetSec - acc) / Math.max(0.1, dur)));
        scenePausedProgressRef.current = p;
        setActiveSceneIndex(i);
        activeSceneIdxRef.current = i;
        setLocalProgress(p);
        if (isPlayingRef.current) {
          const audio = audioRef.current;
          if (i === activeSceneIndex && audio && audio.src && Number.isFinite(audio.duration)) {
            audio.currentTime = p * audio.duration;
          } else {
            void playScene(i, p);
          }
        }
        return;
      }
      acc += dur;
    }
  };

  const handleExportVideo = async () => {
    if (isExporting) {
      exportAbortRef.current?.abort();
      setIsExporting(false);
      setExportProgress(0);
      return;
    }

    setIsPlaying(false);
    isPlayingRef.current = false;
    stopAudio();
    setIsExporting(true);
    setExportProgress(0);

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const decodedBuffers: Array<AudioBuffer | null> = [];
      const decodeCtx = typeof AudioContext !== 'undefined' ? new AudioContext() : null;

      for (let i = 0; i < DARIJA_TUTORIAL_SCENES.length; i++) {
        if (controller.signal.aborted) throw new Error('Cancelled');
        const scene = DARIJA_TUTORIAL_SCENES[i];
        try {
          const url = await fetchSceneAudioUrl(scene.id);
          if (decodeCtx) {
            const resp = await fetch(url);
            const arr = await resp.arrayBuffer();
            decodedBuffers.push(await decodeCtx.decodeAudioData(arr));
          } else {
            decodedBuffers.push(null);
          }
        } catch {
          decodedBuffers.push(null);
        }
        setExportProgress(Math.round(((i + 1) / DARIJA_TUTORIAL_SCENES.length) * 20));
      }
      if (decodeCtx) void decodeCtx.close().catch(() => {});

      const blob = await exportDarijaDesktopVideoWithAudio(
        emblemRef.current,
        decodedBuffers,
        (pct) => setExportProgress(20 + Math.round(pct * 0.8)),
        controller.signal
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'OSN_Sharh_Tasjil_Darija_HD.webm';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // Quiet cancel or unsupported browser
    } finally {
      setIsExporting(false);
      setExportProgress(0);
      exportAbortRef.current = null;
    }
  };

  const currentScene = DARIJA_TUTORIAL_SCENES[activeSceneIndex];

  const standaloneVideo = (
    <div className="relative rounded-[22px] overflow-hidden bg-white/75 backdrop-blur-md border border-white/95 shadow-[0_14px_40px_rgba(7,59,112,0.1),inset_0_1px_0_rgba(255,255,255,0.96)]">
      <audio ref={audioRef} preload="auto" className="hidden" />

      {/* Pure 16:9 Live Real-Platform Video Frame */}
      <div
        ref={stageWrapperRef}
        className="relative w-full aspect-video overflow-hidden bg-[#EAF2FB]"
      >
        <div
          style={{
            width: `${TUTORIAL_WIDTH}px`,
            height: `${TUTORIAL_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top right',
            position: 'absolute',
            top: 0,
            right: 0,
          }}
        >
          <RealPlatformTutorialStage
            scene={currentScene}
            sceneIndex={activeSceneIndex}
            progress={localProgress}
          />
        </div>

        {/* Light Frosted Close button in modal mode only */}
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={() => {
              stopAudio();
              setIsPlaying(false);
              isPlayingRef.current = false;
              onClose();
            }}
            aria-label={isAr ? 'إغلاق الفيديو' : 'Fermer'}
            className="absolute top-3 left-3 z-[90] w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#D7E0EC] text-[#073B70] shadow-md flex items-center justify-center transition-colors cursor-pointer"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        )}

        {/* Centered Frosted Play Trigger (no dark glowing blue backdrop) */}
        {!isPlaying && !isExporting && (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isAr ? 'تشغيل الفيديو' : 'Lire la vidéo'}
            className="group absolute inset-0 z-[85] flex items-center justify-center bg-[#EAF2FB]/18 hover:bg-[#EAF2FB]/8 transition-colors cursor-pointer"
          >
            <span className="w-[74px] h-[74px] sm:w-[86px] sm:h-[86px] rounded-full bg-white/92 backdrop-blur-md border-2 border-white text-[#F47721] flex items-center justify-center shadow-[0_14px_34px_rgba(7,59,112,0.16)] transition-transform duration-200 group-hover:scale-108">
              <PlayIcon className="w-8 h-8 sm:w-9 sm:h-9 translate-x-[2px]" />
            </span>
          </button>
        )}

        {/* Subtle audio loading chip */}
        {isPlaying && isLoadingAudio && !isExporting && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[90] inline-flex items-center gap-2 rounded-full bg-white/92 backdrop-blur-md border border-[#D7E0EC] px-3.5 py-1 text-[11.5px] font-bold text-[#073B70] shadow-sm">
            <SpinnerIcon className="w-3.5 h-3.5 animate-spin text-[#F47721]" />
            <span>{isAr ? 'جاري تحميل الصوت...' : 'Chargement...'}</span>
          </div>
        )}

        {/* Cool Frosted Export Progress Overlay */}
        {isExporting && (
          <div className="absolute inset-0 z-[95] bg-[#EAF2FB]/86 backdrop-blur-md flex flex-col items-center justify-center gap-3 px-6 text-center">
            <SpinnerIcon className="w-9 h-9 text-[#F47721] animate-spin" />
            <div className="w-full max-w-xs h-2 rounded-full bg-white border border-[#D7E0EC] overflow-hidden">
              <div
                className="h-full bg-[#F47721] transition-[width] duration-200"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleExportVideo}
              className="rounded-full bg-white hover:bg-[#FAFBFD] border border-[#CBD5E1] px-4 py-1 text-[12px] font-bold text-[#073B70] cursor-pointer"
            >
              {isAr ? `إلغاء (${exportProgress}%)` : `Annuler (${exportProgress}%)`}
            </button>
          </div>
        )}

        {/* Subtle Cool Frosted-Glass Live Subtitle inside bottom of video */}
        {isPlaying && (
          <div className="pointer-events-none absolute inset-x-4 bottom-[54px] z-[82] flex justify-center">
            <p className="max-w-[92%] rounded-xl bg-white/88 backdrop-blur-md border border-white/95 shadow-[0_6px_20px_rgba(7,59,112,0.12)] px-4 py-1.5 text-center font-[var(--font-display)] text-[11.5px] sm:text-[13px] font-bold text-[#073B70] leading-snug line-clamp-2">
              {currentScene.narration}
            </p>
          </div>
        )}

        {/* Integrated Slim Cool Frosted Control Bar inside video bottom */}
        <div className="absolute inset-x-0 bottom-0 z-[88] h-[46px] px-3 sm:px-4 bg-white/86 backdrop-blur-md border-t border-[#D7E0EC]/80 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تشغيل' : 'Lire')}
            className="w-8 h-8 rounded-full bg-[#F47721] hover:bg-[#E06512] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {isPlaying ? <PauseIcon className="w-3.5 h-3.5" /> : <PlayIcon className="w-3.5 h-3.5 translate-x-[1px]" />}
          </button>

          <button
            type="button"
            onClick={() => jumpToScene(activeSceneIndex - 1)}
            disabled={activeSceneIndex === 0}
            aria-label={isAr ? 'السابق' : 'Précédent'}
            className="w-7 h-7 rounded-full hover:bg-[#EBF2FA] disabled:opacity-35 text-[#073B70] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isAr ? <ArrowRightIcon className="w-3.5 h-3.5" /> : <ArrowLeftIcon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => jumpToScene(activeSceneIndex + 1)}
            disabled={activeSceneIndex === DARIJA_TUTORIAL_SCENES.length - 1}
            aria-label={isAr ? 'التالي' : 'Suivant'}
            className="w-7 h-7 rounded-full hover:bg-[#EBF2FA] disabled:opacity-35 text-[#073B70] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isAr ? <ArrowLeftIcon className="w-3.5 h-3.5" /> : <ArrowRightIcon className="w-3.5 h-3.5" />}
          </button>

          <span className="font-mono text-[11px] font-bold text-[#073B70] tabular-nums w-9 text-center shrink-0">
            {formatTutorialTime(currentTotalSec)}
          </span>

          <div className="relative flex-1 flex items-center h-6">
            <div className="w-full h-1.5 rounded-full bg-[#DCE6F2] overflow-hidden pointer-events-none">
              <div
                className="h-full bg-gradient-to-l from-[#F47721] to-[#0B4F94] rounded-full transition-[width] duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={totalDurationSec}
              step={0.1}
              value={currentTotalSec}
              onChange={(e) => handleScrub(Number(e.target.value))}
              aria-label={isAr ? 'شريط التقدم' : 'Progression'}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <span className="font-mono text-[11px] font-bold text-[#52657A] tabular-nums w-9 text-center shrink-0">
            {formatTutorialTime(totalDurationSec)}
          </span>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? (isAr ? 'تشغيل الصوت' : 'Activer') : (isAr ? 'كتم' : 'Couper')}
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isMuted ? 'text-red-600 bg-red-50' : 'text-[#073B70] hover:bg-[#EBF2FA]'
            }`}
          >
            {isMuted ? <VolumeXIcon className="w-3.5 h-3.5" /> : <Volume2Icon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label={isAr ? 'إعادة' : 'Recommencer'}
            className="w-7 h-7 rounded-full hover:bg-[#EBF2FA] text-[#073B70] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <RotateCcwIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleExportVideo}
            aria-label={isAr ? 'تحميل الفيديو' : 'Télécharger'}
            title={isAr ? 'تحميل الفيديو بالصوت' : 'Télécharger avec audio'}
            className="w-7 h-7 rounded-full hover:bg-[#FEF2E8] text-[#C4550B] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-[120] bg-[#EAF2FB]/78 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'فيديو شرح التسجيل والتفعيل' : 'Vidéo guide'}
      >
        <div className="w-full max-w-5xl my-auto">{standaloneVideo}</div>
      </div>
    );
  }

  return (
    <section
      id="registration-tutorial-section"
      aria-label={isAr ? 'فيديو شرح التسجيل والانخراط' : 'Vidéo guide d’inscription'}
      className="scout-band-ivory scout-section-anchor py-10 px-4 sm:px-6"
    >
      <div className="scout-container max-w-5xl relative z-10">{standaloneVideo}</div>
    </section>
  );
}
