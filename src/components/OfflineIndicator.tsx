import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Language } from '../types/scout';
import { AlertTriangleIcon } from './ScoutIcons';

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[120] bg-amber-950 text-amber-50 border border-amber-700 px-4 py-2 rounded-lg shadow-lg text-[12.5px] font-bold flex items-center gap-2 whitespace-nowrap"
    >
      <AlertTriangleIcon className="w-4 h-4 text-amber-400 shrink-0" />
      <span>
        {lang === 'ar'
          ? 'أنت غير متصل بالإنترنت — ستُحفظ التعديلات عند عودة الاتصال.'
          : 'Hors connexion — les modifications reprendront dès le retour du réseau.'}
      </span>
    </div>
  );
}

