import { useSyncExternalStore } from 'react';
import {
  applyPwaUpdate,
  getClientVersionInfo,
  isSwUpdateWaiting,
  subscribePwaUpdate,
  triggerSwUpdateCheck,
} from '../pwaUpdate';
import { isNewerAppRelease } from '../video/timeline';

export type UpdateCheckStatus = 'idle' | 'checking' | 'up-to-date' | 'available' | 'error';

export interface AppUpdateState {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  dismissed: boolean;
  checkStatus: UpdateCheckStatus;
  applying: boolean;
}

const INITIAL_DELAY_MS = 2_000;
const PERIODIC_INTERVAL_MS = 15 * 60 * 1000;
const VISIBILITY_THROTTLE_MS = 30_000;
const ONLINE_THROTTLE_MS = 10_000;
const FEEDBACK_RESET_MS = 5_000;

const clientInfo = getClientVersionInfo();

let state: AppUpdateState = {
  currentVersion: clientInfo.version,
  latestVersion: clientInfo.version,
  updateAvailable: isSwUpdateWaiting(),
  dismissed: false,
  checkStatus: isSwUpdateWaiting() ? 'available' : 'idle',
  applying: false,
};

const listeners = new Set<() => void>();
let lifecycleCleanup: (() => void) | null = null;
let inFlightCheck: Promise<boolean> | null = null;
let lastCheckMs = 0;
let feedbackTimer: number | null = null;

function emit(): void {
  listeners.forEach((listener) => listener());
}

function setState(patch: Partial<AppUpdateState>): void {
  state = { ...state, ...patch };
  emit();
}

function clearFeedbackTimer(): void {
  if (feedbackTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(feedbackTimer);
    feedbackTimer = null;
  }
}

function scheduleFeedbackReset(expectedStatus: 'up-to-date' | 'error'): void {
  clearFeedbackTimer();
  if (typeof window === 'undefined') return;
  feedbackTimer = window.setTimeout(() => {
    feedbackTimer = null;
    if (state.checkStatus === expectedStatus) {
      setState({ checkStatus: state.updateAvailable ? 'available' : 'idle' });
    }
  }, FEEDBACK_RESET_MS);
}

async function runUpdateCheck(manual: boolean): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  if (state.updateAvailable) {
    if (manual && state.dismissed) {
      setState({ dismissed: false, checkStatus: 'available' });
    }
    return true;
  }

  if (inFlightCheck) {
    if (manual && state.checkStatus !== 'checking') {
      setState({ checkStatus: 'checking' });
    }
    const found = await inFlightCheck;
    if (manual && !found && state.checkStatus === 'checking') {
      setState({ checkStatus: 'up-to-date' });
      scheduleFeedbackReset('up-to-date');
    }
    return found;
  }

  if (!manual && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  lastCheckMs = Date.now();
  clearFeedbackTimer();
  if (manual) {
    setState({ checkStatus: 'checking' });
  }

  inFlightCheck = (async () => {
    try {
      await triggerSwUpdateCheck();
      if (isSwUpdateWaiting()) {
        setState({
          updateAvailable: true,
          dismissed: false,
          checkStatus: 'available',
        });
        return true;
      }

      const response = await fetch('/api/version', {
        method: 'GET',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });
      if (!response.ok) {
        throw new Error(`Version check returned ${response.status}`);
      }
      const payload = (await response.json()) as {
        ok?: boolean;
        version?: unknown;
        versionCode?: unknown;
        buildId?: unknown;
      };
      const remoteVersion =
        typeof payload.version === 'string' && payload.version.trim()
          ? payload.version.trim()
          : '';
      const remoteBuildId =
        typeof payload.buildId === 'string' && payload.buildId.trim()
          ? payload.buildId.trim()
          : '';

      if (
        isSwUpdateWaiting() ||
        (remoteVersion &&
          isNewerAppRelease(getClientVersionInfo(), {
            version: remoteVersion,
            buildId: remoteBuildId || undefined,
          }))
      ) {
        setState({
          updateAvailable: true,
          dismissed: false,
          latestVersion: remoteVersion || state.currentVersion,
          checkStatus: 'available',
        });
        return true;
      }

      if (manual) {
        setState({
          latestVersion: remoteVersion || state.currentVersion,
          checkStatus: 'up-to-date',
        });
        scheduleFeedbackReset('up-to-date');
      }
      return false;
    } catch {
      if (manual) {
        setState({ checkStatus: 'error' });
        scheduleFeedbackReset('error');
      }
      return false;
    } finally {
      inFlightCheck = null;
    }
  })();

  return inFlightCheck;
}

function startLifecycle(): void {
  if (lifecycleCleanup || typeof window === 'undefined') return;

  const unsubscribeSw = subscribePwaUpdate(() => {
    if (isSwUpdateWaiting()) {
      clearFeedbackTimer();
      setState({
        updateAvailable: true,
        dismissed: false,
        checkStatus: 'available',
      });
    }
  });

  const initialTimer = window.setTimeout(() => {
    void runUpdateCheck(false);
  }, INITIAL_DELAY_MS);

  const periodicTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void runUpdateCheck(false);
    }
  }, PERIODIC_INTERVAL_MS);

  const handleVisibility = () => {
    if (
      document.visibilityState === 'visible' &&
      Date.now() - lastCheckMs >= VISIBILITY_THROTTLE_MS
    ) {
      void runUpdateCheck(false);
    }
  };

  const handleOnline = () => {
    if (Date.now() - lastCheckMs >= ONLINE_THROTTLE_MS) {
      void runUpdateCheck(false);
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('online', handleOnline);

  lifecycleCleanup = () => {
    unsubscribeSw();
    window.clearTimeout(initialTimer);
    window.clearInterval(periodicTimer);
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('online', handleOnline);
    lifecycleCleanup = null;
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    startLifecycle();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && lifecycleCleanup) {
      lifecycleCleanup();
    }
  };
}

function getSnapshot(): AppUpdateState {
  return state;
}

export function checkForAppUpdates(): Promise<boolean> {
  return runUpdateCheck(true);
}

export function dismissAppUpdate(): void {
  if (!state.dismissed) {
    setState({ dismissed: true });
  }
}

export async function applyAppUpdate(): Promise<void> {
  if (state.applying) return;
  setState({ applying: true });
  await applyPwaUpdate();
}

export function useAppUpdate() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ...snapshot,
    checkForUpdates: checkForAppUpdates,
    applyUpdate: applyAppUpdate,
    dismissUpdate: dismissAppUpdate,
  };
}
