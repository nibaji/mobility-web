let waiting: ServiceWorker | undefined;
const listeners = new Set<() => void>();

export function subscribeUpdate(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function canUpdate() {
  return Boolean(waiting);
}

export function applyUpdate() {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  waiting.postMessage('activate-update');
}

export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || location.protocol === 'file:' || location.href === 'about:srcdoc') return;
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((registration) => {
    function notify() {
      if (!registration.waiting || !navigator.serviceWorker.controller) return;
      waiting = registration.waiting;
      for (const listener of listeners) listener();
    }
    function checkInstalling() {
      registration.installing?.addEventListener('statechange', notify);
    }
    notify();
    checkInstalling();
    registration.addEventListener('updatefound', checkInstalling);
    let checked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - checked < 60_000) return;
      checked = Date.now();
      void registration.update().catch(() => { /* Retain the current offline version. */ });
    });
  }).catch(() => { /* Online use remains available. */ });
}
