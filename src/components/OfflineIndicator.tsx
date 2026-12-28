import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Language } from '../types/scout';

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] bg-amber-950 text-amber-50 border border-amber-700 px-4 py-2 rounded-full shadow-lg text-[12.5px] font-bold flex items-center gap-2 whitespace-nowrap"
    >
      <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
      <span>
        {lang === 'ar'
          ? 'أنت غير متصل بالإنترنت حالياً — ستُحفظ التعديلات عند عودة الاتصال.'
          : 'Hors connexion — les modifications reprendront dès le retour du réseau.'}
      </span>
    </div>
  );
}
