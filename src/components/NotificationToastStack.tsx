import { AlertTriangle, BellRing, CheckCircle2, Info, X } from 'lucide-react';
import { CampusNotification, getNotificationCategoryLabel } from '../video/timeline';

interface NotificationToastStackProps {
  toasts: CampusNotification[];
  onDismissToast: (id: string) => void;
  onSelectToast: (toast: CampusNotification) => void;
}

export function NotificationToastStack({
  toasts,
  onDismissToast,
  onSelectToast,
}: NotificationToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Live activity notifications"
      data-testid="notification-toast-stack"
      className="fixed top-16 inset-x-3 sm:top-auto sm:left-auto sm:bottom-4 sm:right-4 z-40 sm:w-full sm:max-w-sm space-y-2.5 pointer-events-none"
    >
      {toasts.slice(0, 3).map((toast) => {
        const icon =
          toast.severity === 'urgent' ? (
            <BellRing className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          ) : toast.severity === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          ) : toast.severity === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          );

        return (
          <div
            key={toast.id}
            role="status"
            data-testid="notification-toast-item"
            className="pointer-events-auto rounded-xl border border-slate-200 bg-white shadow-lg p-3.5 flex items-start gap-3"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <span className="text-emerald-700">{getNotificationCategoryLabel(toast.category)}</span>
                {toast.meta && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{toast.meta}</span>
                  </>
                )}
              </div>
              <p className="font-display font-bold text-xs text-slate-900 mt-0.5 leading-snug">
                {toast.title}
              </p>
              <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => onSelectToast(toast)}
                className="mt-1.5 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                View details
              </button>
            </div>
            <button
              type="button"
              onClick={() => onDismissToast(toast.id)}
              aria-label={`Dismiss notification "${toast.title}"`}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
