import { RefreshCw, X } from 'lucide-react';
import { useAppUpdate } from '../hooks/useAppUpdate';

export function AppUpdateBanner() {
  const {
    currentVersion,
    latestVersion,
    updateAvailable,
    dismissed,
    applying,
    applyUpdate,
    dismissUpdate,
  } = useAppUpdate();

  if (!updateAvailable || dismissed) {
    return null;
  }

  const hasNewerTag = Boolean(latestVersion && latestVersion !== currentVersion);

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="app-update-banner"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-full sm:max-w-sm z-50 rounded-2xl bg-emerald-950 text-white border border-emerald-700/80 shadow-xl px-4 py-3.5 flex items-start gap-3"
    >
      <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0 mt-0.5 text-emerald-300">
        <RefreshCw className={`w-4 h-4 ${applying ? 'animate-spin' : ''}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-display text-xs font-bold tracking-tight text-white">
          New CampusMart version ready
        </p>
        <p className="text-[11px] text-emerald-100/85 mt-0.5 leading-snug">
          {hasNewerTag
            ? `Version ${latestVersion} is available. Refresh to get the latest updates.`
            : 'A newer build is available. Refresh to load the latest updates.'}
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            disabled={applying}
            onClick={() => {
              void applyUpdate();
            }}
            data-testid="app-update-now-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-70 text-emerald-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>{applying ? 'Updating...' : 'Update Now'}</span>
          </button>
          <button
            type="button"
            onClick={dismissUpdate}
            className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-emerald-200 hover:text-white hover:bg-emerald-900 transition-colors cursor-pointer"
          >
            Later
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={dismissUpdate}
        aria-label="Dismiss update notification"
        className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-900 transition-colors cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
