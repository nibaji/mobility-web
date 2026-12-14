// The service worker activates new releases by itself, and a reload loads the published version.
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || location.protocol === 'file:' || location.href === 'about:srcdoc') return;
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((registration) => {
    let checked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - checked < 60_000) return;
      checked = Date.now();
      void registration.update().catch(() => { /* Retain the current offline version. */ });
    });
  }).catch(() => { /* Online use remains available. */ });
}
