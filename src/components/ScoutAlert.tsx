import type { ReactNode } from 'react';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CloseIcon,
  InfoIcon,
} from './ScoutIcons';

export type ScoutAlertVariant = 'error' | 'success' | 'warning' | 'info';

interface ScoutAlertProps {
  variant: ScoutAlertVariant;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
  role?: 'alert' | 'status';
}

const VARIANT_STYLES: Record<
  ScoutAlertVariant,
  { container: string; iconWrap: string; defaultRole: 'alert' | 'status' }
> = {
  error: {
    container: 'scout-alert-error',
    iconWrap: 'scout-alert-icon scout-alert-icon-error',
    defaultRole: 'alert',
  },
  success: {
    container: 'scout-alert-success',
    iconWrap: 'scout-alert-icon scout-alert-icon-success',
    defaultRole: 'status',
  },
  warning: {
    container: 'scout-alert-warning',
    iconWrap: 'scout-alert-icon scout-alert-icon-warning',
    defaultRole: 'status',
  },
  info: {
    container: 'scout-alert-info',
    iconWrap: 'scout-alert-icon scout-alert-icon-info',
    defaultRole: 'status',
  },
};

export function ScoutAlert({
  variant,
  title,
  children,
  action,
  onDismiss,
  dismissLabel = 'إغلاق التنبيه',
  className = '',
  role,
}: ScoutAlertProps) {
  const styles = VARIANT_STYLES[variant];
  const ariaRole = role ?? styles.defaultRole;

  const renderIcon = () => {
    switch (variant) {
      case 'error':
        return <AlertCircleIcon className="w-4 h-4" />;
      case 'success':
        return <CheckCircleIcon className="w-4 h-4" />;
      case 'warning':
        return <AlertTriangleIcon className="w-4 h-4" />;
      case 'info':
      default:
        return <InfoIcon className="w-4 h-4" />;
    }
  };

  return (
    <div
      role={ariaRole}
      aria-live={ariaRole === 'alert' ? 'assertive' : 'polite'}
      className={`${styles.container} ${className}`.trim()}
    >
      <span className={styles.iconWrap} aria-hidden="true">
        {renderIcon()}
      </span>

      <div className="min-w-0 flex-1 space-y-0.5 text-start">
        {title && (
          <p className="font-[var(--font-display)] font-bold text-[13.5px] leading-snug">
            {title}
          </p>
        )}
        <div className="font-medium leading-relaxed break-words">{children}</div>
        {action && <div className="pt-1">{action}</div>}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="scout-alert-close"
        >
          <CloseIcon className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
