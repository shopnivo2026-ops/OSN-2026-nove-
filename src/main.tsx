import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const DESKTOP_BASELINE_WIDTH = 1280;

function syncDesktopScale(): void {
  try {
    const root = document.documentElement;
    const viewportWidth = root.clientWidth || window.innerWidth;
    if (viewportWidth > 0 && viewportWidth < DESKTOP_BASELINE_WIDTH) {
      const scale = viewportWidth / DESKTOP_BASELINE_WIDTH;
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
