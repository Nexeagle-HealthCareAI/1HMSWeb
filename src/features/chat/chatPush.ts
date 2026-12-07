// ─── Team chat notifications on this device ─────────────────────────────────
// The browser makes a push subscription for this device; the server keeps it against the signed-in
// person and sends to it. Turning it on needs a tap (iPhone requires one), so nothing here runs by itself.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/axiosClient';
import { API_REQUEST_BASE_URL } from '@/app/api';

interface Envelope<T> { success: boolean; message?: string; data: T }
export interface PushStatus { serverReady: boolean; publicKey?: string | null; devices: number; thisDevice: boolean }

/** What this browser allows. "install" means an iPhone or iPad that must add 1HMS to the Home Screen first. */
export type PushSupport = 'ok' | 'unsupported' | 'install' | 'blocked';

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  const has = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIos() && !isInstalled()) return 'install';
  if (!has) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return 'ok';
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  // The app registers its worker at start-up; give it a moment.
  return Promise.race([navigator.serviceWorker.ready, new Promise<null>(r => setTimeout(() => r(null), 4000))]);
}

async function currentSubscription(): Promise<PushSubscription | null> {
  try { return (await (await registration())?.pushManager.getSubscription()) ?? null; } catch { return null; }
}

function keyBytes(base64url: string): Uint8Array {
  const s = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

function deviceLabel() {
  const ua = navigator.userAgent;
  const os = /Android/.test(ua) ? 'Android' : isIos() ? 'iPhone or iPad' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Computer';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  return `${browser} on ${os}`;
}

const statusKey = ['chat', 'push'] as const;

export function usePushStatus() {
  return useQuery({
    queryKey: statusKey,
    queryFn: async () => {
      const sub = await currentSubscription();
      const r = await apiClient.get<Envelope<PushStatus>>(`/api/v1/chat/push${sub ? `?endpoint=${encodeURIComponent(sub.endpoint)}` : ''}`);
      return r.data;
    },
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });
}

export function useRefreshPush() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: statusKey });
}

/** Asks the browser, makes the subscription and saves it. Throws with words to show if something stops it. */
export async function turnOnHere(publicKey: string): Promise<void> {
  const support = pushSupport();
  if (support === 'install') throw new Error('On iPhone, first add 1HMS to the Home Screen: tap Share, then Add to Home Screen. Open 1HMS from there and turn notifications on.');
  if (support === 'unsupported') throw new Error('This browser cannot show notifications. Use Chrome, Edge, Firefox or Safari.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications are blocked for 1HMS. Allow them in this browser\'s site settings, then try again.');
  const reg = await registration();
  if (!reg) throw new Error('1HMS is still starting on this device. Reload the page and try again.');

  let sub = await reg.pushManager.getSubscription();
  // A subscription made for another server key cannot be used; replace it.
  const wanted = keyBytes(publicKey);
  const had = sub?.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
  if (sub && had && (had.length !== wanted.length || had.some((b, i) => b !== wanted[i]))) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });

  const json = sub.toJSON();
  try {
    await apiClient.post<Envelope<PushStatus>>('/api/v1/chat/push', {
      endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth, deviceLabel: deviceLabel(),
    });
  } catch (err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
    throw new Error(msg || 'Notifications could not be turned on. Check the connection and try again.');
  }
}

export async function sendTest(): Promise<void> {
  try {
    await apiClient.post<Envelope<number>>('/api/v1/chat/push/test', {});
  } catch (err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
    throw new Error(msg || 'The test could not be sent.');
  }
}

/** On sign-out: the server forgets this device, then the browser drops the subscription. */
export async function forgetThisDevice(token: string): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await fetch(`${API_REQUEST_BASE_URL}/api/v1/chat/push/off`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ endpoint: sub.endpoint }),
      keepalive: true,
    });
  } catch { /* offline: the server drops it after the next failed send to the browser's cleared subscription */ }
  try { await sub.unsubscribe(); } catch { /* ignore */ }
}
