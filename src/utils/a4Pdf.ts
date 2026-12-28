import { jsPDF } from 'jspdf';
import { sanitizeDownloadFilename } from './scoutDocuments';

export type A4Orientation = 'portrait' | 'landscape';

export const A4_DIMENSIONS_MM = {
  portrait: { width: 210, height: 297 },
  landscape: { width: 297, height: 210 },
} as const;

export const A4_CANVAS_PX = {
  portrait: { width: 1754, height: 2480 },
  landscape: { width: 2480, height: 1754 },
} as const;

export function normalizeA4FileBase(name: string): string {
  const trimmed = name.trim().replace(/\.(pdf|png|jpe?g)$/i, '');
  if (/a4$/i.test(trimmed)) return trimmed;
  return `${trimmed}_A4`;
}

/**
 * Packs one or more exact-A4 HTML canvases into a single true ISO 216 A4 PDF file.
 * Because Arabic RTL text is rendered on canvas with loaded web fonts, ligatures and
 * shaping are preserved identically across every viewer and print shop.
 */
export function downloadCanvasesAsA4Pdf(
  canvases: HTMLCanvasElement[],
  fileNameBase: string,
  orientation: A4Orientation = 'portrait'
): void {
  if (canvases.length === 0) return;

  const { width: pageW, height: pageH } = A4_DIMENSIONS_MM[orientation];
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  canvases.forEach((canvas, index) => {
    if (index > 0) {
      doc.addPage('a4', orientation);
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    doc.addImage(imgData, 'JPEG', 0, 0, pageW, pageH, undefined, 'FAST');
  });

  doc.save(sanitizeDownloadFilename(normalizeA4FileBase(fileNameBase), 'pdf'));
}

function triggerSingleDataUrl(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Downloads each exact-A4 canvas as an individual high-resolution PNG file.
 * Multi-page documents are numbered (_p1, _p2, ...) so zero content is ever clipped or distorted.
 */
export async function downloadCanvasesAsA4Pngs(
  canvases: HTMLCanvasElement[],
  fileNameBase: string
): Promise<string> {
  if (canvases.length === 0) return '';
  const base = normalizeA4FileBase(fileNameBase);

  let firstDataUrl = '';
  for (let i = 0; i < canvases.length; i++) {
    const dataUrl = canvases[i].toDataURL('image/png', 1.0);
    if (i === 0) firstDataUrl = dataUrl;
    const targetName =
      canvases.length === 1
        ? sanitizeDownloadFilename(base, 'png')
        : sanitizeDownloadFilename(`${base}_p${i + 1}`, 'png');
    triggerSingleDataUrl(dataUrl, targetName);
    if (i < canvases.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
  }
  return firstDataUrl;
}
