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

const MM_TO_PT = 72 / 25.4;

export function normalizeA4FileBase(name: string): string {
  const trimmed = name.trim().replace(/\.(pdf|png|jpe?g)$/i, '');
  if (/a4$/i.test(trimmed)) return trimmed;
  return `${trimmed}_A4`;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64Index = dataUrl.indexOf(',');
  const base64 = base64Index >= 0 ? dataUrl.slice(base64Index + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildMultiPageJpegPdf(
  pages: Array<{ jpeg: Uint8Array; width: number; height: number }>,
  pageWidthMm: number,
  pageHeightMm: number
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushStr = (str: string) => pushBytes(encoder.encode(str));

  // PDF 1.4 binary header
  pushStr('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const pageWidthPt = (pageWidthMm * MM_TO_PT).toFixed(2);
  const pageHeightPt = (pageHeightMm * MM_TO_PT).toFixed(2);

  // Object layout: 1 = Catalog, 2 = Pages, then per page: (image, content, page)
  const totalObjects = 2 + pages.length * 3;
  const offsets = new Array<number>(totalObjects + 1).fill(0);
  const pageObjIds = pages.map((_, i) => 5 + i * 3);

  const startObj = (id: number) => {
    offsets[id] = offset;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => pushStr('\nendobj\n');

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`
  );
  endObj();

  pages.forEach((page, i) => {
    const imgId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const pageId = 5 + i * 3;
    const imgName = `/Im${i + 1}`;

    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`
    );
    pushBytes(page.jpeg);
    pushStr('\nendstream');
    endObj();

    const contentStream = `q\n${pageWidthPt} 0 0 ${pageHeightPt} 0 0 cm\n${imgName} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    startObj(contentId);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream');
    endObj();

    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt} ${pageHeightPt}] ` +
        `/Resources << /XObject << ${imgName} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    endObj();
  });

  const xrefOffset = offset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const output = new Uint8Array(offset);
  let pos = 0;
  for (const chunk of chunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  return output;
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
  const pages = canvases.map((canvas) => ({
    jpeg: dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.94)),
    width: canvas.width,
    height: canvas.height,
  }));

  const pdfBytes = buildMultiPageJpegPdf(pages, pageW, pageH);
  const blob = new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeDownloadFilename(normalizeA4FileBase(fileNameBase), 'pdf');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
