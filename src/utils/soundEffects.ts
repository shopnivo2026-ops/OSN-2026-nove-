const SOUND_PREF_KEY = 'osn_ui_sounds_enabled';

let audioCtx: AudioContext | null = null;
let lastClickMs = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isUiSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setUiSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors
  }
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    freqStart: number;
    freqEnd?: number;
    durationSec: number;
    startDelaySec?: number;
    gainPeak: number;
    type?: OscillatorType;
  }
): void {
  const now = ctx.currentTime + (options.startDelaySec ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.freqStart, now);
  if (typeof options.freqEnd === 'number' && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, options.freqEnd), now + options.durationSec);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(options.gainPeak, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + options.durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + options.durationSec + 0.015);
}

/** Crisp tactile micro-click for buttons, tabs, and navigation controls */
export function playClickSound(): void {
  if (!isUiSoundEnabled()) return;
  const nowMs = Date.now();
  if (nowMs - lastClickMs < 40) return;
  lastClickMs = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      freqStart: 680,
      freqEnd: 320,
      durationSec: 0.038,
      gainPeak: 0.055,
      type: 'triangle',
    });
  } catch {
    // Ignore Web Audio errors in locked contexts
  }
}

/** Warm ascending three-note chime for successful Admin & Member sign-in */
export function playLoginSuccessSound(): void {
  if (!isUiSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      freqStart: 523.25, // C5
      durationSec: 0.14,
      startDelaySec: 0,
      gainPeak: 0.075,
      type: 'sine',
    });
    scheduleTone(ctx, {
      freqStart: 659.25, // E5
      durationSec: 0.16,
      startDelaySec: 0.085,
      gainPeak: 0.08,
      type: 'sine',
    });
    scheduleTone(ctx, {
      freqStart: 783.99, // G5
      durationSec: 0.28,
      startDelaySec: 0.175,
      gainPeak: 0.09,
      type: 'triangle',
    });
  } catch {
    // Ignore Web Audio errors in locked contexts
  }
}

/** Gentle muted double-tone when sign-in credentials fail */
export function playLoginErrorSound(): void {
  if (!isUiSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      freqStart: 280,
      freqEnd: 220,
      durationSec: 0.11,
      startDelaySec: 0,
      gainPeak: 0.055,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      freqStart: 210,
      freqEnd: 170,
      durationSec: 0.16,
      startDelaySec: 0.1,
      gainPeak: 0.05,
      type: 'triangle',
    });
  } catch {
    // Ignore Web Audio errors in locked contexts
  }
}
