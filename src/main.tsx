import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const PUBLIC_BASELINE_WIDTH = 960;
const ADMIN_BASELINE_WIDTH = 1280;

function isAdminPathOrQuery(): boolean {
  const pathname = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return true;
  const params = new URLSearchParams(window.location.search);
  return params.get('app') === 'admin' || params.get('view') === 'admin';
}

function syncDesktopScale(): void {
  try {
    const root = document.documentElement;
    const isAdmin = isAdminPathOrQuery();
    const baselineWidth = isAdmin ? ADMIN_BASELINE_WIDTH : PUBLIC_BASELINE_WIDTH;
    const viewportWidth = root.clientWidth || window.innerWidth;
    root.setAttribute('data-admin-layout', isAdmin ? 'true' : 'false');
    if (viewportWidth > 0 && viewportWidth < baselineWidth) {
      const scale = viewportWidth / baselineWidth;
      root.style.setProperty('--desktop-zoom', scale.toFixed(6));
      root.setAttribute('data-desktop-scaled', 'true');
    } else {
      root.style.setProperty('--desktop-zoom', '1');
      root.removeAttribute('data-desktop-scaled');
    }
  } catch {
    // Ignore viewport measurement failures in constrained environments
  }
}

syncDesktopScale();
window.addEventListener('resize', syncDesktopScale);
window.addEventListener('orientationchange', syncDesktopScale);
window.addEventListener('load', syncDesktopScale);

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(<App />);
    (window as Window & { __SCOUT_APP_MOUNTED?: boolean }).__SCOUT_APP_MOUNTED = true;
  } catch (err) {
    console.error('Failed to mount Scout application:', err);
  }
}
