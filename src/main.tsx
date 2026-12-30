import {createRoot} from 'react-dom/client';
// The shared styles first, so a component's own can adjust them.
import '@fontsource-variable/saira';
import './theme.css';
import './style.css';
import App from './App';
import {startPracticeSync} from './practiceLog';

// Which side the Dynamic Island (or notch) is on in landscape. iOS reports the
// same safe-area inset on both sides, so theme.css keeps it only on that side.
// window.orientation: 90 = turned left (island on the left), -90 = turned right.
function markNotchSide(): void {
  const angle = typeof window.orientation === 'number' ? window.orientation : 0;
  document.documentElement.dataset.notch = angle === 90 ? 'left' : angle === -90 ? 'right' : 'none';
}
markNotchSide();
window.addEventListener('orientationchange', markNotchSide);
window.addEventListener('resize', markNotchSide);

// Before the app reads the address: a /#owner=<key> link is not a card link.
startPracticeSync();

createRoot(document.getElementById('root')!).render(<App />);

// Chords keeps itself on this device with a service worker (sw/sw.js), so it opens at once and
// plays with no network. Not in development, where a kept app would hide the changes being made.
// A new deploy installs in the background, then takes over: the page reloads into it at once while
// nothing was tapped yet, else when it next comes back to the front (checked at most once a minute).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const RELOADED_AT_KEY = 'reloaded-for-deploy-at';
  const reloadForDeploy = () => {
    try {
      if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0) < 10_000) return;
      sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    } catch {
      return;
    }
    window.location.reload();
  };
  let tapped = false;
  let outdated = false;
  let checkedAt = 0;
  window.addEventListener('pointerdown', () => (tapped = true), {capture: true, once: true});
  // The first install takes over a page that is already the live one.
  let controlled = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    if (tapped) outdated = true;
    else reloadForDeploy();
  });
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    // Not under an open form: what is typed there would be lost.
    if (outdated && !document.querySelector('dialog[open]')) return reloadForDeploy();
    if (Date.now() - checkedAt < 60_000) return;
    checkedAt = Date.now();
    try {
      await (await navigator.serviceWorker.getRegistration())?.update();
    } catch {
      // Offline: the next return to the front tries again.
    }
  });
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
    } catch {
      // No service worker: the app still works, it needs the network to open.
    }
  });
}
