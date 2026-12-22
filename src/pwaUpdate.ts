import { registerSW } from 'virtual:pwa-register';
import { APP_VERSION, APP_VERSION_CODE, type AppVersionInfo } from './video/timeline';

type UpdateListener = () => void;

const listeners = new Set<UpdateListener>();
let initialized = false;
let swUpdateWaiting = false;
let reloadScheduled = false;
let activeRegistration: ServiceWorkerRegistration | null = null;
let updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null;

function notify(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getClientVersionInfo(): AppVersionInfo {
  const version =
    typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : APP_VERSION;
  const buildId =
    typeof __APP_BUILD_ID__ !== 'undefined' && __APP_BUILD_ID__
      ? __APP_BUILD_ID__
      : `dev-${version}`;
  return {
    version,
    versionCode: APP_VERSION_CODE,
    buildId,
  };
}

export function isSwUpdateWaiting(): boolean {
  return swUpdateWaiting;
}

export function subscribePwaUpdate(listener: UpdateListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initPwaUpdates(): void {
  if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  initialized = true;

  updateSwFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      swUpdateWaiting = true;
      notify();
    },
    onRegisteredSW(_swUrl, registration) {
      activeRegistration = registration ?? null;
      if (activeRegistration?.waiting) {
        swUpdateWaiting = true;
        notify();
      }
    },
  });
}

export async function triggerSwUpdateCheck(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  try {
    if (!activeRegistration) {
      activeRegistration = (await navigator.serviceWorker.getRegistration()) ?? null;
    }
    if (activeRegistration) {
      await activeRegistration.update();
      if (activeRegistration.waiting && !swUpdateWaiting) {
        swUpdateWaiting = true;
        notify();
      }
    }
  } catch {
    // ignore transient offline/network SW update check failures
  }
}

export async function applyPwaUpdate(): Promise<void> {
  if (typeof window === 'undefined' || reloadScheduled) {
    return;
  }
  reloadScheduled = true;

  try {
    if (swUpdateWaiting && updateSwFn) {
      window.setTimeout(() => {
        window.location.reload();
      }, 1500);
      await updateSwFn(true);
      return;
    }

    await triggerSwUpdateCheck();

    if (activeRegistration?.waiting) {
      if (updateSwFn) {
        window.setTimeout(() => {
          window.location.reload();
        }, 1500);
        await updateSwFn(true);
        return;
      }
      activeRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }

    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('workbox-precache'))
          .map((key) => window.caches.delete(key).catch(() => false)),
      );
    }
  } catch {
    // fall through to reload so the browser fetches the fresh build
  }

  window.location.reload();
}
