import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Language } from '../types/scout';
import {
  CloseIcon,
  DownloadIcon,
  FileTextIcon,
  ImageFrameIcon,
  PrinterIcon,
  SpinnerIcon,
} from './ScoutIcons';

interface DocumentPreviewModalProps {
  lang: Language;
  open: boolean;
  title: string;
  subtitle?: string;
  orientation?: 'portrait' | 'landscape';
  onClose: () => void;
  onPrint?: () => void;
  onDownloadPdf?: () => void;
  pdfBusy?: boolean;
  onDownloadImage?: () => void;
  imageBusy?: boolean;
  onDownloadWord?: () => void;
  onDownloadExcel?: () => void;
  onDownloadCsv?: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

export function DocumentPreviewModal({
  lang,
  open,
  title,
  subtitle,
  orientation = 'landscape',
  onClose,
  onPrint,
  onDownloadPdf,
  pdfBusy = false,
  onDownloadImage,
  imageBusy = false,
  onDownloadWord,
  onDownloadExcel,
  onDownloadCsv,
  children,
  maxWidthClass = 'max-w-6xl',
}: DocumentPreviewModalProps) {
  const isAr = lang === 'ar';
  const viewportRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const sheetBaseWidth = orientation === 'landscape' ? 1040 : 794;
  const [fitToWidth, setFitToWidth] = useState(true);
  const [viewportWidth, setViewportWidth] = useState<number>(sheetBaseWidth);
  const [sheetNaturalHeight, setSheetNaturalHeight] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    setFitToWidth(true);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (!open) return;
    const viewport = viewportRef.current;
    const sheet = sheetRef.current;
    if (!viewport || !sheet) return;

    const measure = () => {
      const style = window.getComputedStyle(viewport);
      const padX =
        (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const available = Math.max(240, viewport.clientWidth - padX);
      setViewportWidth(available);
      setSheetNaturalHeight(sheet.offsetHeight);
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(viewport);
      ro.observe(sheet);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, orientation, children]);

  if (!open || typeof document === 'undefined') return null;

  const sheetClass =
    orientation === 'landscape' ? 'print-sheet-landscape' : 'print-sheet-portrait';

  const autoScale = Math.min(1, Math.max(0.28, viewportWidth / sheetBaseWidth));
  const needsScaling = autoScale < 0.99;
  const effectiveScale = fitToWidth ? autoScale : 1;
  const scaledWidth = Math.round(sheetBaseWidth * effectiveScale);
  const scaledHeight =
    sheetNaturalHeight > 0 ? Math.round(sheetNaturalHeight * effectiveScale) : undefined;

  return createPortal(
    <div
      className="scout-preview-modal-root fixed inset-0 z-[90] bg-[#052A52]/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`scout-modal-panel bg-[#EEF2F7] rounded-xl ${maxWidthClass} w-full min-w-0 shadow-2xl border border-[var(--scout-border)] flex flex-col max-h-[94dvh] overflow-hidden`}
      >
        {/* Row 1: Title + Pinned Close Button (never clipped on narrow screens) */}
        <div className="no-print bg-white border-b border-[var(--scout-border)] px-3.5 sm:px-5 pt-3 pb-2.5 flex items-start justify-between gap-3 shrink-0 min-w-0">
          <div className="min-w-0 flex-1 text-start">
            <h3 className="font-[var(--font-display)] font-extrabold text-[15px] sm:text-[16px] text-[#073B70] leading-snug break-words">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[12px] text-[var(--scout-text-muted)] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق المعاينة' : 'Fermer'}
            className="w-9 h-9 rounded-lg border border-[var(--scout-border)] bg-white text-[#073B70] hover:bg-red-50 hover:border-red-200 hover:text-red-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Row 2: Export & Print Action Toolbar (wraps cleanly inside panel width) */}
        <div className="no-print bg-[#F8FAFC] border-b border-[var(--scout-border)] px-3.5 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            {onDownloadPdf && (
              <button
                type="button"
                disabled={pdfBusy || imageBusy}
                onClick={onDownloadPdf}
                data-testid="preview-download-a4-pdf-btn"
                className="scout-btn bg-[#B91C1C] hover:bg-[#991B1B] text-white min-h-[34px] px-3 text-[12px]"
              >
                {pdfBusy ? (
                  <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>PDF</span>
              </button>
            )}
            {onDownloadImage && (
              <button
                type="button"
                disabled={imageBusy || pdfBusy}
                onClick={onDownloadImage}
                data-testid="preview-download-png-btn"
                className="scout-btn bg-[#0A4B8D] hover:bg-[#073B70] text-white min-h-[34px] px-3 text-[12px]"
              >
                {imageBusy ? (
                  <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <ImageFrameIcon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{isAr ? 'صورة' : 'Image'}</span>
              </button>
            )}
            {onDownloadCsv && (
              <button
                type="button"
                onClick={onDownloadCsv}
                className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[12px]"
              >
                <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                <span>CSV</span>
              </button>
            )}
            {onDownloadExcel && (
              <button
                type="button"
                onClick={onDownloadExcel}
                className="scout-btn bg-[#16A34A] hover:bg-[#15803D] text-white min-h-[34px] px-2.5 text-[12px]"
              >
                <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Excel</span>
              </button>
            )}
            {onDownloadWord && (
              <button
                type="button"
                onClick={onDownloadWord}
                className="scout-btn scout-btn-primary min-h-[34px] px-2.5 text-[12px]"
              >
                <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Word</span>
              </button>
            )}
            {onPrint && (
              <button
                type="button"
                onClick={onPrint}
                className="scout-btn scout-btn-navy min-h-[34px] px-3 text-[12px]"
              >
                <PrinterIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
              </button>
            )}
          </div>

          {needsScaling && (
            <button
              type="button"
              onClick={() => setFitToWidth((prev) => !prev)}
              className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[11.5px] shrink-0"
            >
              <span>
                {fitToWidth
                  ? isAr
                    ? 'تكبير 100%'
                    : 'Zoom 100%'
                  : isAr
                  ? 'ملاءمة الصفحة'
                  : 'Ajuster'}
              </span>
            </button>
          )}
        </div>

        {/* Printable Sheet Viewport (auto-scales smoothly to fit phone screens without clipping) */}
        <div
          ref={viewportRef}
          className="scout-preview-viewport flex-1 min-w-0 min-h-0 overflow-auto p-3 sm:p-6 bg-[#E3EAF2]"
        >
          <div
            className="scout-preview-scale-outer mx-auto relative"
            style={{
              width: `${scaledWidth}px`,
              height: scaledHeight ? `${scaledHeight}px` : undefined,
            }}
          >
            <div
              ref={sheetRef}
              className={`print-sheet ${sheetClass} scout-preview-scale-inner bg-white border border-slate-300/90 ring-1 ring-slate-900/5 shadow-md rounded-lg p-7 sm:p-10 text-[#0F172A] box-border`}
              style={{
                width: `${sheetBaseWidth}px`,
                transform: effectiveScale < 1 ? `scale(${effectiveScale})` : undefined,
                transformOrigin: isAr ? 'top right' : 'top left',
                position: effectiveScale < 1 ? 'absolute' : 'relative',
                top: 0,
                ...(isAr ? { right: 0 } : { left: 0 }),
              }}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
