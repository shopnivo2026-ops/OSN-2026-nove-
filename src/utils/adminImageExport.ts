import type { Language } from '../types/scout';
import {
  A4_CANVAS_PX,
  downloadCanvasesAsA4Pdf,
  downloadCanvasesAsA4Pngs,
  type A4Orientation,
} from './a4Pdf';
import { SCOUT_EMBLEM_SRC } from './scoutDocuments';

export interface OfficialImageMetric {
  label: string;
  value: string | number;
  tone?: 'navy' | 'orange' | 'emerald' | 'red' | 'amber';
}

export interface OfficialImageSection {
  heading: string;
  body: string;
}

export interface OfficialImageTable {
  headers: string[];
  rows: Array<Array<string | number>>;
  footerRow?: Array<string | number>;
  colWeights?: number[];
}

export interface OfficialImageDocumentSpec {
  lang: Language;
  filename: string;
  orientation?: A4Orientation;
  title: string;
  subtitle?: string;
  metaLine?: string;
  metrics?: OfficialImageMetric[];
  sections?: OfficialImageSection[];
  table?: OfficialImageTable;
  signatures?: [string, string];
  footerNote?: string;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const rawParagraphs = String(text ?? '').split(/\r?\n/);
  const result: string[] = [];

  for (const para of rawParagraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) result.push(current);
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) result.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) result.push(current);
  }

  return result.length > 0 ? result : [''];
}

function metricColor(tone?: OfficialImageMetric['tone']): string {
  switch (tone) {
    case 'orange':
      return '#C4550B';
    case 'emerald':
      return '#047857';
    case 'red':
      return '#B91C1C';
    case 'amber':
      return '#92400E';
    case 'navy':
    default:
      return '#073B70';
  }
}

async function waitForFonts(): Promise<void> {
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
  } catch {
    // Ignore fonts API errors
  }
}

interface MeasuredSection {
  heading: string;
  lines: string[];
}

interface MeasuredRow {
  cells: string[][];
  height: number;
}

/**
 * Renders any official scout admin document onto one or more TRUE ISO A4 canvases
 * (1754×2480 portrait or 2480×1754 landscape). Automatically paginates long reports
 * and multi-row tables with repeating masthead headers, column headers, and page numbers.
 */
export async function renderOfficialDocumentA4Canvases(
  spec: OfficialImageDocumentSpec
): Promise<{ canvases: HTMLCanvasElement[]; orientation: A4Orientation }> {
  await waitForFonts();

  const {
    lang,
    orientation = 'landscape',
    title,
    subtitle,
    metaLine,
    metrics = [],
    sections = [],
    table,
    signatures,
    footerNote,
  } = spec;

  const isRtl = lang === 'ar';
  const dir: CanvasDirection = isRtl ? 'rtl' : 'ltr';
  const alignStart: CanvasTextAlign = isRtl ? 'right' : 'left';
  const fontDisplay = '"Cairo", "Tajawal", "Plus Jakarta Sans", system-ui, sans-serif';
  const fontBody = '"Tajawal", "Cairo", "Plus Jakarta Sans", system-ui, sans-serif';

  const { width, height } = A4_CANVAS_PX[orientation];
  const padX = 96;
  const contentW = width - padX * 2;
  const fullHeaderH = 224;
  const compactHeaderH = 104;
  const footerReserveH = 112;
  const sigAreaH = 205;
  const bottomLimit = height - footerReserveH;
  const sigBottomLimit = bottomLimit - sigAreaH - 18;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Canvas 2D context unavailable');
  mctx.direction = dir;

  // Measure title banner
  mctx.font = `800 38px ${fontDisplay}`;
  const titleLines = wrapLines(mctx, title, contentW - 80);
  const titleBlockH = 44 + titleLines.length * 52 + (subtitle ? 38 : 0) + (metaLine ? 32 : 0);

  // Measure narrative sections
  const measuredSections: MeasuredSection[] = [];
  for (const sec of sections) {
    if (!sec.body.trim()) continue;
    mctx.font = `500 24px ${fontBody}`;
    const lines = wrapLines(mctx, sec.body, contentW - 64);
    measuredSections.push({ heading: sec.heading, lines });
  }

  // Measure table
  let colWidths: number[] = [];
  let headerRowH = 62;
  let headerCells: string[][] = [];
  const measuredRows: MeasuredRow[] = [];
  let measuredFooter: MeasuredRow | null = null;

  if (table && table.headers.length > 0) {
    const colCount = table.headers.length;
    const weights =
      table.colWeights && table.colWeights.length === colCount
        ? table.colWeights
        : table.headers.map((_, idx) => (idx === 0 ? 0.5 : 1));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || colCount;
    colWidths = weights.map((w) => (w / totalWeight) * contentW);

    mctx.font = `700 21px ${fontDisplay}`;
    let maxHeaderLines = 1;
    headerCells = table.headers.map((h, i) => {
      const lines = wrapLines(mctx, h, Math.max(40, colWidths[i] - 20));
      maxHeaderLines = Math.max(maxHeaderLines, lines.length);
      return lines;
    });
    headerRowH = Math.max(60, 26 + maxHeaderLines * 28);

    mctx.font = `600 20px ${fontBody}`;
    for (const row of table.rows) {
      let maxLines = 1;
      const cells = row.map((cell, i) => {
        const lines = wrapLines(mctx, String(cell ?? ''), Math.max(36, colWidths[i] - 20));
        maxLines = Math.max(maxLines, lines.length);
        return lines;
      });
      measuredRows.push({ cells, height: Math.max(52, 22 + maxLines * 28) });
    }

    if (table.footerRow && table.footerRow.length === colCount) {
      mctx.font = `800 21px ${fontDisplay}`;
      let maxLines = 1;
      const cells = table.footerRow.map((cell, i) => {
        const lines = wrapLines(mctx, String(cell ?? ''), Math.max(36, colWidths[i] - 20));
        maxLines = Math.max(maxLines, lines.length);
        return lines;
      });
      measuredFooter = { cells, height: Math.max(58, 24 + maxLines * 28) };
    }
  }

  const emblem = await loadImageSafe(SCOUT_EMBLEM_SRC);
  const todayText = new Date().toLocaleDateString(isRtl ? 'ar-MA' : 'fr-FR');

  const getColX = (colIndex: number) => {
    if (!isRtl) {
      let offset = padX;
      for (let i = 0; i < colIndex; i++) offset += colWidths[i];
      return offset;
    }
    let offset = padX + contentW;
    for (let i = 0; i <= colIndex; i++) offset -= colWidths[i];
    return offset;
  };

  const canvases: HTMLCanvasElement[] = [];

  const createA4Page = (isFirst: boolean): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; startY: number } => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    // Crisp white A4 paper background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Refined double institutional frame
    ctx.strokeStyle = '#073B70';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, width - 56, height - 56);
    ctx.strokeStyle = '#E07A2B';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, width - 80, height - 80);

    // Subtle watermark behind content
    if (emblem) {
      ctx.save();
      ctx.globalAlpha = 0.032;
      const wm = Math.min(540, width * 0.28);
      ctx.drawImage(emblem, (width - wm) / 2, (height - wm) / 2 + 40, wm, wm);
      ctx.restore();
    }

    const bandX = 52;
    const bandY = 52;
    const bandW = width - 104;

    if (isFirst) {
      ctx.fillStyle = '#073B70';
      ctx.fillRect(bandX, bandY, bandW, fullHeaderH);
      ctx.fillStyle = '#F47721';
      ctx.fillRect(bandX, bandY + fullHeaderH - 7, bandW, 7);

      const r = 68;
      const emblemCx = isRtl ? width - 150 : 150;
      const emblemCy = bandY + fullHeaderH / 2 - 4;
      ctx.save();
      ctx.beginPath();
      ctx.arc(emblemCx, emblemCy, r + 5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      if (emblem) {
        ctx.beginPath();
        ctx.arc(emblemCx, emblemCy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(emblem, emblemCx - r, emblemCy - r, r * 2, r * 2);
      }
      ctx.restore();

      ctx.direction = dir;
      ctx.textAlign = alignStart;
      const orgX = isRtl ? emblemCx - r - 32 : emblemCx + r + 32;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 38px ${fontDisplay}`;
      ctx.fillText(
        isRtl
          ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
          : 'Organisation Scout National — Délégation Jemaat Shaim',
        orgX,
        bandY + 86
      );
      ctx.fillStyle = '#FDBA74';
      ctx.font = `600 24px ${fontBody}`;
      ctx.fillText(
        isRtl
          ? 'المملكة المغربية · دار الشباب جمعة سحيم · إقليم آسفي'
          : 'Royaume du Maroc · Dar Chabab Jemaat Shaim · Province de Safi',
        orgX,
        bandY + 132
      );
      ctx.fillStyle = '#DCEAF8';
      ctx.font = `500 20px ${fontBody}`;
      ctx.fillText(
        isRtl ? 'وثيقة إدارية رسمية — مندوبية جمعة سحيم' : 'Document administratif officiel — Délégation Jemaat Shaim',
        orgX,
        bandY + 170
      );

      ctx.textAlign = isRtl ? 'left' : 'right';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = `600 21px ${fontBody}`;
      ctx.fillText(
        isRtl ? `تاريخ التحرير: ${todayText}` : `Date : ${todayText}`,
        isRtl ? 96 : width - 96,
        bandY + 100
      );
      ctx.fillStyle = '#FDBA74';
      ctx.font = `700 19px "JetBrains Mono", monospace`;
      ctx.direction = 'ltr';
      ctx.fillText('OSN · JEMAAT SHAIM', isRtl ? 96 : width - 96, bandY + 138);

      canvases.push(canvas);
      return { canvas, ctx, startY: bandY + fullHeaderH + 34 };
    }

    // Continuation page compact header
    ctx.fillStyle = '#073B70';
    ctx.fillRect(bandX, bandY, bandW, compactHeaderH);
    ctx.fillStyle = '#F47721';
    ctx.fillRect(bandX, bandY + compactHeaderH - 5, bandW, 5);

    const smallR = 32;
    const emblemCx = isRtl ? width - 118 : 118;
    const emblemCy = bandY + compactHeaderH / 2 - 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, smallR + 3, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    if (emblem) {
      ctx.beginPath();
      ctx.arc(emblemCx, emblemCy, smallR, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(emblem, emblemCx - smallR, emblemCy - smallR, smallR * 2, smallR * 2);
    }
    ctx.restore();

    ctx.direction = dir;
    ctx.textAlign = alignStart;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 24px ${fontDisplay}`;
    const orgX = isRtl ? emblemCx - smallR - 22 : emblemCx + smallR + 22;
    ctx.fillText(title, orgX, bandY + 46);
    ctx.fillStyle = '#FDBA74';
    ctx.font = `600 17px ${fontBody}`;
    ctx.fillText(
      isRtl
        ? 'تابع الوثيقة الرسمية — منظمة الكشاف الوطني (مندوبية جمعة سحيم)'
        : 'Suite du document officiel — Organisation Scout National',
      orgX,
      bandY + 78
    );

    canvases.push(canvas);
    return { canvas, ctx, startY: bandY + compactHeaderH + 34 };
  };

  const drawTableHeader = (ctx: CanvasRenderingContext2D, y: number): number => {
    ctx.fillStyle = '#073B70';
    ctx.fillRect(padX, y, contentW, headerRowH);
    ctx.font = `700 21px ${fontDisplay}`;
    headerCells.forEach((lines, i) => {
      const cx = getColX(i);
      const cw = colWidths[i];
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, y, cw, headerRowH);

      ctx.fillStyle = '#FFFFFF';
      ctx.direction = dir;
      ctx.textAlign = 'center';
      const startY = y + (headerRowH - lines.length * 26) / 2 + 20;
      lines.forEach((ln, li) => ctx.fillText(ln, cx + cw / 2, startY + li * 26));
    });
    return y + headerRowH;
  };

  const drawTableRow = (
    ctx: CanvasRenderingContext2D,
    row: MeasuredRow,
    y: number,
    options: { isAlt?: boolean; isFooter?: boolean }
  ): number => {
    ctx.fillStyle = options.isFooter ? '#EEF3F8' : options.isAlt ? '#F7FAFD' : '#FFFFFF';
    ctx.fillRect(padX, y, contentW, row.height);
    ctx.font = options.isFooter ? `800 21px ${fontDisplay}` : `600 20px ${fontBody}`;

    row.cells.forEach((lines, cIdx) => {
      const cx = getColX(cIdx);
      const cw = colWidths[cIdx];
      ctx.strokeStyle = options.isFooter ? '#94A3B8' : '#CBD5E1';
      ctx.lineWidth = options.isFooter ? 1.5 : 1.25;
      ctx.strokeRect(cx, y, cw, row.height);

      const isIndexCol = cIdx === 0;
      ctx.fillStyle = options.isFooter ? '#073B70' : isIndexCol ? '#475569' : '#0F172A';
      ctx.direction = dir;
      ctx.textAlign = isIndexCol ? 'center' : alignStart;
      const tx = isIndexCol ? cx + cw / 2 : isRtl ? cx + cw - 12 : cx + 12;
      const startY = y + (row.height - lines.length * 26) / 2 + 20;
      lines.forEach((ln, li) => ctx.fillText(ln, tx, startY + li * 26));
    });

    return y + row.height;
  };

  // Start Page 1
  let page = createA4Page(true);
  let y = page.startY;

  // Title banner
  page.ctx.fillStyle = '#F4F7FB';
  page.ctx.fillRect(padX, y, contentW, titleBlockH);
  page.ctx.strokeStyle = '#CFDCEB';
  page.ctx.lineWidth = 2;
  page.ctx.strokeRect(padX, y, contentW, titleBlockH);

  page.ctx.direction = dir;
  page.ctx.textAlign = 'center';
  page.ctx.fillStyle = '#073B70';
  page.ctx.font = `800 38px ${fontDisplay}`;
  let ty = y + 56;
  for (const line of titleLines) {
    page.ctx.fillText(line, width / 2, ty);
    ty += 52;
  }
  if (subtitle) {
    page.ctx.fillStyle = '#C4550B';
    page.ctx.font = `700 24px ${fontBody}`;
    page.ctx.fillText(subtitle, width / 2, ty - 6);
    ty += 38;
  }
  if (metaLine) {
    page.ctx.fillStyle = '#52657A';
    page.ctx.font = `600 20px ${fontBody}`;
    page.ctx.fillText(metaLine, width / 2, ty - 8);
  }
  y += titleBlockH + 28;

  // KPI metrics strip
  if (metrics.length > 0) {
    const gap = 18;
    const cardW = (contentW - gap * (metrics.length - 1)) / metrics.length;
    const cardH = 122;

    metrics.forEach((m, idx) => {
      const mx = isRtl
        ? padX + contentW - cardW - idx * (cardW + gap)
        : padX + idx * (cardW + gap);
      page.ctx.fillStyle = '#FAFBFD';
      page.ctx.fillRect(mx, y, cardW, cardH);
      page.ctx.strokeStyle = '#D7E0EC';
      page.ctx.lineWidth = 2;
      page.ctx.strokeRect(mx, y, cardW, cardH);

      page.ctx.direction = dir;
      page.ctx.textAlign = 'center';
      page.ctx.fillStyle = '#52657A';
      page.ctx.font = `700 20px ${fontBody}`;
      page.ctx.fillText(m.label, mx + cardW / 2, y + 40);

      page.ctx.fillStyle = metricColor(m.tone);
      page.ctx.font = `800 36px ${fontDisplay}`;
      page.ctx.fillText(String(m.value), mx + cardW / 2, y + 92);
    });
    y += cardH + 28;
  }

  // Narrative sections (auto-paginate across A4 pages if long)
  for (const sec of measuredSections) {
    let lineOffset = 0;
    let continued = false;

    while (lineOffset < sec.lines.length) {
      const lineH = 38;
      const boxHeaderH = 52;
      const minNeeded = boxHeaderH + 40 + lineH * 2;
      if (y + minNeeded > bottomLimit) {
        page = createA4Page(false);
        y = page.startY;
      }

      const maxLinesHere = Math.max(1, Math.floor((bottomLimit - y - boxHeaderH - 42) / lineH));
      const slice = sec.lines.slice(lineOffset, lineOffset + maxLinesHere);
      const boxH = boxHeaderH + 26 + slice.length * lineH + 20;

      page.ctx.fillStyle = '#FFFFFF';
      page.ctx.fillRect(padX, y, contentW, boxH);
      page.ctx.strokeStyle = '#D7E0EC';
      page.ctx.lineWidth = 2;
      page.ctx.strokeRect(padX, y, contentW, boxH);

      page.ctx.fillStyle = '#EEF3F8';
      page.ctx.fillRect(padX, y, contentW, boxHeaderH);
      page.ctx.fillStyle = '#073B70';
      page.ctx.direction = dir;
      page.ctx.textAlign = alignStart;
      page.ctx.font = `800 24px ${fontDisplay}`;
      const label = continued
        ? isRtl
          ? `${sec.heading} (تابع)`
          : `${sec.heading} (suite)`
        : sec.heading;
      page.ctx.fillText(label, isRtl ? padX + contentW - 26 : padX + 26, y + 34);

      page.ctx.fillStyle = '#1E293B';
      page.ctx.font = `500 24px ${fontBody}`;
      let sy = y + boxHeaderH + 38;
      for (const ln of slice) {
        if (ln) {
          page.ctx.fillText(ln, isRtl ? padX + contentW - 28 : padX + 28, sy);
        }
        sy += lineH;
      }

      y += boxH + 22;
      lineOffset += slice.length;
      continued = true;
    }
  }

  // Table with automatic A4 pagination & repeating header row
  if (table && table.headers.length > 0) {
    const firstRowH = measuredRows[0]?.height ?? 56;
    if (y + headerRowH + firstRowH > bottomLimit) {
      page = createA4Page(false);
      y = page.startY;
    }
    y = drawTableHeader(page.ctx, y);

    measuredRows.forEach((row, idx) => {
      if (y + row.height > bottomLimit) {
        page = createA4Page(false);
        y = drawTableHeader(page.ctx, page.startY);
      }
      y = drawTableRow(page.ctx, row, y, { isAlt: idx % 2 === 1 });
    });

    if (measuredFooter) {
      if (y + measuredFooter.height > bottomLimit) {
        page = createA4Page(false);
        y = drawTableHeader(page.ctx, page.startY);
      }
      y = drawTableRow(page.ctx, measuredFooter, y, { isFooter: true });
    }

    y += 28;
  }

  // Ensure signature boxes fit on an A4 page cleanly without overlapping table rows
  if (y > sigBottomLimit) {
    page = createA4Page(false);
  }

  const sigPair: [string, string] =
    signatures ??
    (isRtl
      ? ['توقيع الكاتب العام / المسؤول', 'إمضاء وخاتم مندوب جمعة سحيم']
      : ['Signature du Secrétaire', 'Cachet et signature du Délégué']);

  const sigY = height - footerReserveH - sigAreaH;
  const sigBoxW = Math.min(560, contentW * 0.44);
  const sigBoxH = 165;
  const leftBoxX = padX;
  const rightBoxX = width - padX - sigBoxW;

  const boxes = [
    { x: isRtl ? rightBoxX : leftBoxX, label: sigPair[0] },
    { x: isRtl ? leftBoxX : rightBoxX, label: sigPair[1] },
  ];

  for (const box of boxes) {
    page.ctx.fillStyle = '#FAFBFD';
    page.ctx.fillRect(box.x, sigY, sigBoxW, sigBoxH);
    page.ctx.strokeStyle = '#B8C7D9';
    page.ctx.lineWidth = 2;
    page.ctx.strokeRect(box.x, sigY, sigBoxW, sigBoxH);

    page.ctx.direction = dir;
    page.ctx.textAlign = 'center';
    page.ctx.fillStyle = '#073B70';
    page.ctx.font = `700 22px ${fontDisplay}`;
    page.ctx.fillText(box.label, box.x + sigBoxW / 2, sigY + 42);

    page.ctx.strokeStyle = '#CBD5E1';
    page.ctx.lineWidth = 1.5;
    page.ctx.beginPath();
    page.ctx.moveTo(box.x + 80, sigY + 124);
    page.ctx.lineTo(box.x + sigBoxW - 80, sigY + 124);
    page.ctx.stroke();

    page.ctx.fillStyle = '#64748B';
    page.ctx.font = `500 17px ${fontBody}`;
    page.ctx.fillText(
      isRtl ? 'التوقيع والخاتم' : 'Signature et cachet',
      box.x + sigBoxW / 2,
      sigY + 149
    );
  }

  // Stamp clean institutional footer + page numbers onto every page
  const totalPages = canvases.length;
  canvases.forEach((canvas, idx) => {
    const fctx = canvas.getContext('2d');
    if (!fctx) return;

    fctx.strokeStyle = '#D7E0EC';
    fctx.lineWidth = 1.5;
    fctx.beginPath();
    fctx.moveTo(76, height - 98);
    fctx.lineTo(width - 76, height - 98);
    fctx.stroke();

    fctx.direction = dir;
    fctx.textAlign = 'center';
    fctx.fillStyle = '#52657A';
    fctx.font = `600 18px ${fontBody}`;
    const baseFooter =
      footerNote ??
      (isRtl
        ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم · دار الشباب جمعة سحيم، إقليم آسفي'
        : 'Organisation Scout National — Délégation Jemaat Shaim · Province de Safi');
    fctx.fillText(baseFooter, width / 2, height - 64);

    fctx.textAlign = isRtl ? 'left' : 'right';
    fctx.fillStyle = '#073B70';
    fctx.font = `700 18px ${fontDisplay}`;
    fctx.fillText(
      isRtl ? `صفحة ${idx + 1} / ${totalPages}` : `Page ${idx + 1} / ${totalPages}`,
      isRtl ? 88 : width - 88,
      height - 64
    );
  });

  return { canvases, orientation };
}

/**
 * Exports any official scout admin document as exact ISO A4 PNG sheet(s).
 * Multi-page documents automatically split into numbered A4 PNG pages instead of stretching.
 */
export async function exportOfficialDocumentImage(
  spec: OfficialImageDocumentSpec
): Promise<string> {
  const { canvases } = await renderOfficialDocumentA4Canvases(spec);
  return downloadCanvasesAsA4Pngs(canvases, spec.filename);
}

/**
 * Exports any official scout admin document as a single true ISO A4 multi-page PDF file.
 */
export async function exportOfficialDocumentA4Pdf(
  spec: OfficialImageDocumentSpec
): Promise<void> {
  const { canvases, orientation } = await renderOfficialDocumentA4Canvases(spec);
  downloadCanvasesAsA4Pdf(canvases, spec.filename, orientation);
}

/**
 * Exports an official scout electronic correspondence message as an exact A4 PNG sheet.
 */
export async function exportOfficialMessageCardImage(params: {
  lang: Language;
  filename: string;
  subject: string;
  recipientName: string;
  trackingCode: string;
  statusLabel: string;
  messageBody: string;
}): Promise<string> {
  return exportOfficialDocumentImage({
    lang: params.lang,
    filename: params.filename,
    orientation: 'portrait',
    title: params.subject,
    subtitle:
      params.lang === 'ar'
        ? `موجّه إلى: ${params.recipientName}`
        : `Destinataire : ${params.recipientName}`,
    metaLine:
      params.lang === 'ar'
        ? `رمز التتبع: ${params.trackingCode} · الحالة: ${params.statusLabel}`
        : `Code : ${params.trackingCode} · Statut : ${params.statusLabel}`,
    sections: [
      {
        heading: params.lang === 'ar' ? 'نص المراسلة الإلكترونية الرسمية' : 'Message officiel',
        body: params.messageBody,
      },
    ],
    signatures:
      params.lang === 'ar'
        ? ['خلية التسجيل والتواصل', 'تأشيرة قيادة مندوبية جمعة سحيم']
        : ['Cellule des inscriptions', 'Visa de la Délégation Jemaat Shaim'],
  });
}

/**
 * Exports an official scout electronic correspondence message as a true A4 PDF file.
 */
export async function exportOfficialMessageCardA4Pdf(params: {
  lang: Language;
  filename: string;
  subject: string;
  recipientName: string;
  trackingCode: string;
  statusLabel: string;
  messageBody: string;
}): Promise<void> {
  return exportOfficialDocumentA4Pdf({
    lang: params.lang,
    filename: params.filename,
    orientation: 'portrait',
    title: params.subject,
    subtitle:
      params.lang === 'ar'
        ? `موجّه إلى: ${params.recipientName}`
        : `Destinataire : ${params.recipientName}`,
    metaLine:
      params.lang === 'ar'
        ? `رمز التتبع: ${params.trackingCode} · الحالة: ${params.statusLabel}`
        : `Code : ${params.trackingCode} · Statut : ${params.statusLabel}`,
    sections: [
      {
        heading: params.lang === 'ar' ? 'نص المراسلة الإلكترونية الرسمية' : 'Message officiel',
        body: params.messageBody,
      },
    ],
    signatures:
      params.lang === 'ar'
        ? ['خلية التسجيل والتواصل', 'تأشيرة قيادة مندوبية جمعة سحيم']
        : ['Cellule des inscriptions', 'Visa de la Délégation Jemaat Shaim'],
  });
}
