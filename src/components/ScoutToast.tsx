import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CloseIcon,
  InfoIcon,
} from './ScoutIcons';

export type ScoutToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ScoutToastMessage {
  id: number;
  variant: ScoutToastVariant;
  title?: string;
  text: string;
}

interface ScoutToastProps {
  toast: ScoutToastMessage | null;
  onDismiss: () => void;
  dismissLabel?: string;
}

const VARIANT_META: Record<
  ScoutToastVariant,
  { bar: string; iconBg: string; iconColor: string; titleColor: string }
> = {
  success: {
    bar: 'bg-emerald-600',
    iconBg: 'bg-emerald-50 border-emerald-200',
    iconColor: 'text-emerald-700',
    titleColor: 'text-[#073B70]',
  },
  error: {
    bar: 'bg-red-600',
    iconBg: 'bg-red-50 border-red-200',
    iconColor: 'text-red-700',
    titleColor: 'text-red-800',
  },
  warning: {
    bar: 'bg-[#F47721]',
    iconBg: 'bg-amber-50 border-amber-200',
    iconColor: 'text-[#C4550B]',
    titleColor: 'text-[#073B70]',
  },
  info: {
    bar: 'bg-[#073B70]',
    iconBg: 'bg-[#EEF4FC] border-[#C5D9EE]',
    iconColor: 'text-[#073B70]',
    titleColor: 'text-[#073B70]',
  },
};

export function ScoutToast({
  toast,
  onDismiss,
  dismissLabel = 'إغلاق الإشعار',
}: ScoutToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3600);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast || typeof document === 'undefined') return null;
  const meta = VARIANT_META[toast.variant];

  const renderIcon = () => {
    switch (toast.variant) {
      case 'success':
        return <CheckCircleIcon className="w-4.5 h-4.5" />;
      case 'error':
        return <AlertCircleIcon className="w-4.5 h-4.5" />;
      case 'warning':
        return <AlertTriangleIcon className="w-4.5 h-4.5" />;
      case 'info':
      default:
        return <InfoIcon className="w-4.5 h-4.5" />;
    }
  };

  return createPortal(
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-[110] w-[calc(100vw-2rem)] max-w-md pointer-events-auto"
    >
      <div className="scout-toast-panel bg-white border border-[var(--scout-border)] rounded-xl overflow-hidden">
        <div className="p-3.5 flex items-start gap-3">
          <span
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${meta.iconBg} ${meta.iconColor}`}
            aria-hidden="true"
          >
            {renderIcon()}
          </span>
          <div className="min-w-0 flex-1 text-start pt-0.5">
            {toast.title && (
              <p className={`font-[var(--font-display)] font-extrabold text-[13px] ${meta.titleColor}`}>
                {toast.title}
              </p>
            )}
            <p className="text-[13px] font-medium text-[#243B53] leading-snug break-words">
              {toast.text}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={dismissLabel}
            className="w-7 h-7 rounded-md text-[#64748B] hover:text-[#073B70] hover:bg-[#F3F6FA] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <CloseIcon className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="h-[3px] bg-[#EEF2F7] w-full">
          <div className={`scout-toast-progress h-full ${meta.bar}`} />
        </div>
      </div>
    </div>,
    document.body
  );
}
