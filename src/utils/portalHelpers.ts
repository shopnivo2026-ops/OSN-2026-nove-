import type {
  ActivityCategory,
  ApplicationStatus,
  DelegationStats,
  Language,
  RegistrationRecord,
} from '../types/scout';

/** Max base64 character length allowed by Firestore security rules for tiny avatar thumbnails. */
export const MAX_PHOTO_DATA_URL_LENGTH = 24000;

/** Max character length allowed by Firestore security rules for hero/about/activity images. */
export const MAX_BANNER_IMAGE_LENGTH = 240000;

/** Validates whether a compressed data URL is safe to store in Firestore. */
export function isValidCompressedPhotoUrl(value: string | undefined): boolean {
  if (!value) return false;
  if (value.length > MAX_PHOTO_DATA_URL_LENGTH) return false;
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

/** Validates image URLs or compressed data URLs against the exact Firestore rules pattern. */
export function isSafeImageUrlOrDataUrl(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_BANNER_IMAGE_LENGTH) return false;
  return (
    /^https:\/\/.+/.test(trimmed) ||
    /^\/src\/assets\/.+/.test(trimmed) ||
    /^\/assets\/.+/.test(trimmed) ||
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  );
}

/** Normalizes Moroccan/international phone numbers for WhatsApp wa.me links. */
export function formatWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) return `212${digits.slice(1)}`;
  return digits;
}

/** Builds a WhatsApp share or applicant notification link with encoded message. */
export function buildWhatsAppUrl(phoneRaw: string | null, message: string): string {
  const encoded = encodeURIComponent(message);
  if (!phoneRaw) return `https://wa.me/?text=${encoded}`;
  const digits = formatWhatsAppNumber(phoneRaw);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/** Builds the QR code destination URL that opens the Tracking screen automatically. */
export function buildTrackingShareUrl(trackingCode: string, origin = ''): string {
  const base = origin ? origin.replace(/\/$/, '') : 'https://osn-jemaatshaim.ma';
  return `${base}/?track=${encodeURIComponent(trackingCode)}`;
}

/** Resolves the registrant's full name for display on the Membership Card and tracking summary. */
export function resolveMemberFullName(
  record: { fullName?: string | null; displayName?: string | null },
  fallback = 'منخرط'
): string {
  const full = record.fullName?.trim();
  if (full) return full;
  const masked = record.displayName?.trim();
  if (masked) return masked;
  return fallback;
}

/** Computes updated DelegationStats when an application transitions status. */
export function applyStatusToStats(
  current: DelegationStats,
  previousStatus: ApplicationStatus,
  nextStatus: ApplicationStatus
): DelegationStats {
  if (previousStatus === nextStatus) return current;
  let delta = 0;
  if (previousStatus !== 'approved' && nextStatus === 'approved') delta = 1;
  else if (previousStatus === 'approved' && nextStatus !== 'approved') delta = -1;
  if (delta === 0) return current;
  return {
    ...current,
    membersCount: Math.max(0, current.membersCount + delta),
  };
}

/** Computes updated DelegationStats when an activity is created or deleted. */
export function applyActivityDeltaToStats(
  current: DelegationStats,
  category: ActivityCategory,
  direction: 1 | -1
): DelegationStats {
  return {
    ...current,
    activitiesCount: Math.max(0, current.activitiesCount + direction),
    campsCount:
      category === 'camp'
        ? Math.max(0, current.campsCount + direction)
        : current.campsCount,
  };
}

/** Escapes a single CSV field safely against commas, quotes, newlines, and formula injection. */
export function escapeCsvCell(value: string | number | boolean | undefined): string {
  const raw = String(value ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${trimmed.replace(/"/g, '""')}"`;
}

/** Formats registrations into UTF-8 BOM CSV text compatible with Arabic/French Microsoft Excel. */
export function buildRegistrationsCsv(records: RegistrationRecord[], lang: Language = 'ar'): string {
  const headers =
    lang === 'ar'
      ? [
          'رمز التتبع',
          'الاسم الكامل',
          'تاريخ الازدياد',
          'الفوج',
          'المرحلة الكشفية',
          'الهاتف',
          'الواتساب',
          'البريد الإلكتروني',
          'المدينة',
          'العنوان',
          'المستوى الدراسي',
          'المؤسسة',
          'ولي الأمر',
          'هاتف ولي الأمر',
          'الحالة',
          'ملاحظة الإدارة',
        ]
      : [
          'Code de suivi',
          'Nom complet',
          'Date de naissance',
          'Groupe',
          'Branche',
          'Téléphone',
          'WhatsApp',
          'E-mail',
          'Ville',
          'Adresse',
          'Niveau scolaire',
          'Établissement',
          'Tuteur',
          'Tél. tuteur',
          'Statut',
          'Note admin',
        ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const r of records) {
    lines.push(
      [
        r.trackingCode,
        r.fullName,
        r.birthDate,
        r.troop,
        r.stage,
        r.phone,
        r.whatsapp ?? '',
        r.email,
        r.city,
        r.address ?? '',
        r.educationLevel,
        r.schoolName ?? '',
        r.guardianName ?? '',
        r.guardianPhone ?? '',
        r.status,
        r.adminNote ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

/** Filters registrations by search text, troop, stage, and status. */
export function filterRegistrations(
  records: RegistrationRecord[],
  criteria: { search: string; troop: string; stage: string; status: string }
): RegistrationRecord[] {
  const q = criteria.search.trim().toLowerCase();
  return records.filter((r) => {
    if (criteria.status !== 'all' && r.status !== criteria.status) return false;
    if (criteria.troop !== 'all' && r.troop !== criteria.troop) return false;
    if (criteria.stage !== 'all' && r.stage !== criteria.stage) return false;
    if (!q) return true;
    return (
      r.fullName.toLowerCase().includes(q) ||
      r.trackingCode.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q)
    );
  });
}

export type CompressionPreset = 'ultra_light' | 'balanced' | 'high';

export interface CompressedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  savingsPercent: number;
  width: number;
  height: number;
  format: 'webp' | 'jpeg';
}

const BANNER_PRESET_CONFIG: Record<
  CompressionPreset,
  { widths: number[]; qualities: number[]; targetMaxChars: number }
> = {
  ultra_light: {
    widths: [960, 760, 640],
    qualities: [0.68, 0.56, 0.44, 0.34],
    targetMaxChars: 96000, // ~72 KB
  },
  balanced: {
    widths: [1200, 960, 780],
    qualities: [0.76, 0.64, 0.52, 0.4],
    targetMaxChars: 145000, // ~108 KB
  },
  high: {
    widths: [1400, 1180, 960],
    qualities: [0.84, 0.72, 0.6, 0.48],
    targetMaxChars: MAX_BANNER_IMAGE_LENGTH, // ~180 KB
  },
};

/** Estimates decoded byte size for a base64 data URL (or UTF-8 fallback). */
export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1).trim();
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

/** Formats bytes cleanly into KB with Arabic or French units. */
export function formatByteSize(bytes: number, lang: Language = 'ar'): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return lang === 'ar' ? `${kb} ك.ب` : `${kb} Ko`;
}

function encodeSmallestUnderLimit(
  canvas: HTMLCanvasElement,
  quality: number,
  maxChars: number,
  validator: (out: string) => boolean
): { out: string; format: 'webp' | 'jpeg' } | null {
  const candidates: Array<{ out: string; format: 'webp' | 'jpeg' }> = [];

  try {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp;base64,') && webp.length <= maxChars && validator(webp)) {
      candidates.push({ out: webp, format: 'webp' });
    }
  } catch {
    // WebP canvas encoding unsupported; fall back to JPEG
  }

  const jpeg = canvas.toDataURL('image/jpeg', quality);
  if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= maxChars && validator(jpeg)) {
    candidates.push({ out: jpeg, format: 'jpeg' });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.out.length - b.out.length);
  return candidates[0];
}

function readSourceToDataUrl(src: File | string): Promise<{ dataUrl: string; originalBytes: number } | null> {
  if (typeof src === 'string') {
    return Promise.resolve({
      dataUrl: src,
      originalBytes: estimateDataUrlBytes(src),
    });
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        resolve(null);
        return;
      }
      resolve({ dataUrl: reader.result, originalBytes: src.size });
    };
    reader.readAsDataURL(src);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => resolve(img);
    img.src = src;
  });
}

/** Compresses an uploaded image data URL into a tiny <= 20KB WebP/JPEG avatar thumbnail via canvas. */
export async function compressImageToThumbnail(file: File): Promise<string | undefined> {
  const loaded = await readSourceToDataUrl(file);
  if (!loaded) return undefined;
  const img = await loadHtmlImage(loaded.dataUrl);
  if (!img) return undefined;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const minDim = Math.min(img.width, img.height);
  const sx = (img.width - minDim) / 2;
  const sy = (img.height - minDim) / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

  const attempts = [0.72, 0.56, 0.42, 0.3];
  for (const quality of attempts) {
    const best = encodeSmallestUnderLimit(
      canvas,
      quality,
      MAX_PHOTO_DATA_URL_LENGTH,
      isValidCompressedPhotoUrl
    );
    if (best) return best.out;
  }
  return undefined;
}

export interface FaceBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Pure geometry helper computing an ID-passport head-and-shoulders crop rectangle
 * centered on the detected face box while preserving exact target aspect ratio
 * and clamping cleanly within image bounds.
 */
export function computeHeadShouldersCropRect(
  imgWidth: number,
  imgHeight: number,
  faceBox?: FaceBoundingBox | null,
  targetRatio = 0.75
): CropRect {
  const safeW = Math.max(1, imgWidth);
  const safeH = Math.max(1, imgHeight);
  const srcRatio = safeW / safeH;

  if (faceBox && faceBox.width > 0 && faceBox.height > 0) {
    // Classic passport / ID framing: ~23% headroom above face, neck & shoulders below
    let sh = faceBox.height * 2.38;
    let sw = sh * targetRatio;

    // Ensure the requested crop never exceeds source bounds while keeping exact ratio
    if (sw > safeW) {
      sw = safeW;
      sh = sw / targetRatio;
    }
    if (sh > safeH) {
      sh = safeH;
      sw = sh * targetRatio;
    }

    const faceCenterX = faceBox.x + faceBox.width / 2;
    let sx = faceCenterX - sw / 2;
    let sy = faceBox.y - faceBox.height * 0.56;

    sx = Math.max(0, Math.min(safeW - sw, sx));
    sy = Math.max(0, Math.min(safeH - sh, sy));

    return { sx, sy, sw, sh };
  }

  // Fallback when no face box is available: focus tightly on the upper-center
  // head-and-shoulders area instead of keeping the whole body or wide sides.
  let sw = safeW;
  let sh = safeH;
  let sx = 0;
  let sy = 0;

  if (srcRatio > targetRatio) {
    // Landscape or square photo: gently zoom in on upper-center subject
    sh = safeH * (srcRatio > 1.2 ? 0.76 : 0.88);
    sw = sh * targetRatio;
    if (sw > safeW) {
      sw = safeW;
      sh = sw / targetRatio;
    }
    sx = (safeW - sw) / 2;
    sy = Math.max(0, Math.min(safeH - sh, safeH * 0.04));
  } else {
    // Tall portrait / full-body photo: focus on upper ~62% for face and shoulders
    sh = Math.min(safeW / targetRatio, safeH * (srcRatio < 0.62 ? 0.62 : 0.86));
    sw = sh * targetRatio;
    sx = (safeW - sw) / 2;
    sy = Math.max(0, Math.min(safeH - sh, safeH * 0.05));
  }

  return { sx, sy, sw, sh };
}

interface NativeFaceDetectorResult {
  boundingBox: DOMRectReadOnly;
}

interface NativeFaceDetector {
  detect: (source: ImageBitmapSource) => Promise<NativeFaceDetectorResult[]>;
}

type WindowWithFaceDetector = Window & {
  FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector;
};

async function detectFaceWithNativeApi(img: HTMLImageElement): Promise<FaceBoundingBox | null> {
  if (typeof window === 'undefined') return null;
  const Detector = (window as WindowWithFaceDetector).FaceDetector;
  if (typeof Detector !== 'function') return null;

  try {
    const detector = new Detector({ fastMode: true, maxDetectedFaces: 5 });
    const faces = await detector.detect(img);
    if (!faces || faces.length === 0) return null;

    const imgCx = img.width / 2;
    const imgCy = img.height * 0.36;

    // Choose the most prominent face (largest area weighted toward upper center)
    let best: FaceBoundingBox | null = null;
    let bestScore = -1;
    for (const face of faces) {
      const b = face.boundingBox;
      if (!b || b.width < img.width * 0.06 || b.height < img.height * 0.06) continue;
      const area = b.width * b.height;
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const distPenalty =
        1 - Math.min(0.45, Math.hypot((cx - imgCx) / img.width, (cy - imgCy) / img.height) * 0.6);
      const score = area * distPenalty;
      if (score > bestScore) {
        bestScore = score;
        best = { x: b.x, y: b.y, width: b.width, height: b.height };
      }
    }
    return best;
  } catch {
    return null;
  }
}

/**
 * Lightweight, privacy-safe YCbCr skin-cluster locator used as a universal fallback
 * in browsers without native FaceDetector (e.g. Safari, Firefox).
 */
function detectFaceViaSkinCluster(img: HTMLImageElement): FaceBoundingBox | null {
  try {
    const maxSide = 160;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.max(24, Math.round(img.width * scale));
    const h = Math.max(24, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    // Build integral skin mask restricted to upper portrait region
    const mask = new Uint8Array(w * h);
    const maxScanY = Math.round(h * 0.72);
    const minScanX = Math.round(w * 0.04);
    const maxScanX = Math.round(w * 0.96);

    let skinCount = 0;
    for (let y = 0; y < maxScanY; y++) {
      for (let x = minScanX; x < maxScanX; x++) {
        const i = (y * w + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

        if (
          luma >= 45 &&
          luma <= 245 &&
          cb >= 77 &&
          cb <= 129 &&
          cr >= 131 &&
          cr <= 178 &&
          r > g * 1.03 &&
          r > b * 1.12
        ) {
          mask[y * w + x] = 1;
          skinCount += 1;
        }
      }
    }

    const totalArea = (maxScanX - minScanX) * maxScanY;
    const coverage = skinCount / Math.max(1, totalArea);
    // Reject if too little skin (B&W/silhouette) or warm beige wall dominating background
    if (coverage < 0.025 || coverage > 0.52) return null;

    // 2D prefix sum for O(1) window density scoring
    const integral = new Int32Array((w + 1) * (h + 1));
    const stride = w + 1;
    for (let y = 1; y <= h; y++) {
      let rowSum = 0;
      for (let x = 1; x <= w; x++) {
        rowSum += mask[(y - 1) * w + (x - 1)];
        integral[y * stride + x] = integral[(y - 1) * stride + x] + rowSum;
      }
    }

    const rectSum = (x0: number, y0: number, x1: number, y1: number) =>
      integral[y1 * stride + x1] -
      integral[y0 * stride + x1] -
      integral[y1 * stride + x0] +
      integral[y0 * stride + x0];

    // Search multi-scale portrait face windows biased toward upper-center
    const minWinH = Math.max(12, Math.round(h * 0.14));
    const maxWinH = Math.round(h * 0.5);
    const stepWin = Math.max(4, Math.round(h * 0.05));
    const stepPos = Math.max(2, Math.round(Math.min(w, h) * 0.03));

    let bestScore = 0;
    let bestBox: FaceBoundingBox | null = null;

    for (let winH = minWinH; winH <= maxWinH; winH += stepWin) {
      const winW = Math.round(winH * 0.78);
      if (winW >= w - 4) continue;

      for (let y = 0; y + winH <= maxScanY; y += stepPos) {
        for (let x = minScanX; x + winW <= maxScanX; x += stepPos) {
          const hits = rectSum(x, y, x + winW, y + winH);
          const density = hits / (winW * winH);
          if (density < 0.34) continue;

          // Favor upper-center, compact, high-density face clusters
          const cxNorm = (x + winW / 2) / w;
          const cyNorm = (y + winH / 2) / h;
          const centerBias = 1 - Math.abs(cxNorm - 0.5) * 0.65;
          const verticalBias = 1 - Math.max(0, cyNorm - 0.36) * 0.9;
          const score = hits * density * centerBias * verticalBias;

          if (score > bestScore) {
            bestScore = score;
            bestBox = {
              x: x / scale,
              y: y / scale,
              width: winW / scale,
              height: winH / scale,
            };
          }
        }
      }
    }

    return bestBox;
  } catch {
    return null;
  }
}

/**
 * Automatically detects the face and crops an uploaded image to standard
 * 3x4 ID head-and-shoulders framing (450x600 JPEG) without any modal editor.
 */
export async function cropPhotoToPortrait(
  file: File,
  targetWidth = 450,
  targetHeight = 600
): Promise<string | undefined> {
  const loaded = await readSourceToDataUrl(file);
  if (!loaded) return undefined;
  const img = await loadHtmlImage(loaded.dataUrl);
  if (!img) return undefined;

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const targetRatio = targetWidth / targetHeight; // 0.75 (3x4)
  const nativeFace = await detectFaceWithNativeApi(img);
  const detectedFace = nativeFace ?? detectFaceViaSkinCluster(img);

  const { sx, sy, sw, sh } = computeHeadShouldersCropRect(
    img.width,
    img.height,
    detectedFace,
    targetRatio
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  return canvas.toDataURL('image/jpeg', 0.88);
}

/** Compresses an already head-and-shoulders framed 3x4 portrait data URL into a <= 24KB WebP/JPEG thumbnail. */
export async function compressDataUrlToThumbnail(dataUrl: string): Promise<string | undefined> {
  const img = await loadHtmlImage(dataUrl);
  if (!img) return undefined;

  const sizeSteps = [
    { w: 150, h: 200 },
    { w: 120, h: 160 },
  ];
  const qualitySteps = [0.76, 0.6, 0.46, 0.34];

  for (const { w, h } of sizeSteps) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Preserve exact 3x4 face-and-shoulders framing without slicing the top of the head
    const targetRatio = w / h;
    const srcRatio = img.width / img.height;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;
    if (srcRatio > targetRatio) {
      sw = img.height * targetRatio;
      sx = (img.width - sw) / 2;
    } else if (srcRatio < targetRatio) {
      sh = img.width / targetRatio;
      sy = 0;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

    for (const quality of qualitySteps) {
      const best = encodeSmallestUnderLimit(
        canvas,
        quality,
        MAX_PHOTO_DATA_URL_LENGTH,
        isValidCompressedPhotoUrl
      );
      if (best) return best.out;
    }
  }
  return undefined;
}

/** Compresses a File or existing image URL/dataUrl with detailed size savings report. */
export async function compressBannerWithStats(
  src: File | string,
  preset: CompressionPreset = 'balanced'
): Promise<CompressedImageResult | undefined> {
  const loaded = await readSourceToDataUrl(src);
  if (!loaded) return undefined;
  const img = await loadHtmlImage(loaded.dataUrl);
  if (!img) return undefined;

  const cfg = BANNER_PRESET_CONFIG[preset];
  for (const capWidth of cfg.widths) {
    const scale = img.width > capWidth ? capWidth / img.width : 1;
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of cfg.qualities) {
      const best = encodeSmallestUnderLimit(
        canvas,
        quality,
        cfg.targetMaxChars,
        isSafeImageUrlOrDataUrl
      );
      if (best) {
        const compressedBytes = estimateDataUrlBytes(best.out);
        const orig = Math.max(loaded.originalBytes, compressedBytes);
        const savingsPercent =
          orig > 0 ? Math.max(0, Math.round(((orig - compressedBytes) / orig) * 100)) : 0;
        return {
          dataUrl: best.out,
          originalBytes: loaded.originalBytes,
          compressedBytes,
          savingsPercent,
          width: targetW,
          height: targetH,
          format: best.format,
        };
      }
    }
  }
  return undefined;
}

/** Compresses an uploaded hero/about/activity banner into a compact WebP/JPEG data URL. */
export async function compressBannerImage(
  file: File,
  preset: CompressionPreset = 'balanced'
): Promise<string | undefined> {
  const result = await compressBannerWithStats(file, preset);
  return result?.dataUrl;
}
