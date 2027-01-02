export type ClassifiedAudioSource =
  | { kind: 'none' }
  | { kind: 'audio'; src: string; isDataUrl: boolean }
  | { kind: 'youtube'; embedUrl: string; externalUrl: string }
  | { kind: 'gdrive'; embedUrl: string; externalUrl: string };

export const MAX_AUDIO_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_AUDIO_DATA_URL_LENGTH = 3_000_000; // ~2 MB binary base64

const AUDIO_DATA_URL_RE =
  /^data:audio\/(mpeg|mp3|ogg|wav|x-wav|webm|mp4|x-m4a|m4a|aac|flac)(?:;codecs=[a-zA-Z0-9.,_-]+)?;base64,[A-Za-z0-9+/=\s]+$/i;

export function isValidAudioDataUrl(value: string): boolean {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed.length > MAX_AUDIO_DATA_URL_LENGTH) return false;
  return AUDIO_DATA_URL_RE.test(trimmed);
}

export function isValidMemberAudioSource(value: string): boolean {
  const trimmed = String(value || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:')) {
    return isValidAudioDataUrl(trimmed);
  }
  if (trimmed.length > 1000) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (u.pathname.startsWith('/watch')) {
        const id = u.searchParams.get('v');
        return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
      }
      const embedMatch = u.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) return embedMatch[1];
    }
    return null;
  } catch {
    return null;
  }
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    if (host !== 'drive.google.com') return null;
    const pathMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (pathMatch) return pathMatch[1];
    const idParam = u.searchParams.get('id');
    return idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam) ? idParam : null;
  } catch {
    return null;
  }
}

function normalizeDirectAudioUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    // Convert Dropbox share link to direct stream link
    if (host === 'dropbox.com') {
      u.hostname = 'dl.dropboxusercontent.com';
      u.searchParams.delete('dl');
      u.searchParams.set('raw', '1');
      return u.toString();
    }
    return u.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function classifyAudioSource(rawUrl?: string | null): ClassifiedAudioSource {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { kind: 'none' };

  if (trimmed.startsWith('data:')) {
    if (isValidAudioDataUrl(trimmed)) {
      return { kind: 'audio', src: trimmed, isDataUrl: true };
    }
    return { kind: 'none' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'none' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'none' };
  }

  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?rel=0&modestbranding=1`,
      externalUrl: parsed.href,
    };
  }

  const gdId = extractGoogleDriveFileId(trimmed);
  if (gdId) {
    return {
      kind: 'gdrive',
      embedUrl: `https://drive.google.com/file/d/${encodeURIComponent(gdId)}/preview`,
      externalUrl: parsed.href,
    };
  }

  return {
    kind: 'audio',
    src: normalizeDirectAudioUrl(parsed.href),
    isDataUrl: false,
  };
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
