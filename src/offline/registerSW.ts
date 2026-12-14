import { registerSW } from 'virtual:pwa-register';

const UPDATE_CHECK_MS = 15 * 60 * 1000;

/**
 * Registers the Workbox service worker. `registerType: 'autoUpdate'` (vite.config) means a new
 * build activates and takes control automatically, and the page reloads once it does, so clients
 * never keep running a stale build. The page shell itself is fetched network-first, so a reload
 * while online always shows the newest version even before the new worker has finished installing.
 * Best-effort Background-Sync registration wakes the SW to nudge the page to drain the outbox.
 */
export function registerServiceWorker() {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() { updateSW(true); },   // auto-reload on new version
        onOfflineReady() { /* app shell cached */ },
        onRegisteredSW(_swUrl, registration) {
            if (!registration) return;
            // Tabs left open all day (front desk, wards) look for a new build regularly and
            // whenever they come back into view, instead of only on a full page load.
            const check = () => {
                if (navigator.onLine) registration.update().catch(() => { /* offline or server busy */ });
            };
            window.setInterval(check, UPDATE_CHECK_MS);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') check();
            });
        },
    });

    navigator.serviceWorker?.ready
        .then((reg) => {
            // Keep one copy of the shell so the app opens offline even if the person has not
            // navigated since the worker was installed.
            caches.open('app-shell').then((c) => c.add('/')).catch(() => { /* offline */ });
            return (reg as ServiceWorkerRegistration & { sync?: { register: (t: string) => Promise<void> } }).sync?.register('outbox-sync');
        })
        .catch(() => { /* Background Sync unsupported — connectivity-driven drain covers it */ });
}
