import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  Check,
  CheckCheck,
  MessageSquare,
  Phone,
  Search,
  ShoppingBag,
  Smartphone,
  Ticket,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CampusNotification,
  MobilePlatform,
  NOTIFICATION_CATEGORIES,
  NotificationCategory,
  buildNotificationMobileDigest,
  buildSingleNotificationMobileText,
  buildSmsUri,
  buildWhatsAppUri,
  countUnreadByCategory,
  filterCampusNotifications,
  formatNotificationTime,
  getMobileNotificationHint,
  getNotificationCategoryLabel,
  normalizeIndianPhone,
} from '../video/timeline';
import type { BrowserNotificationPermissionState } from './MeetingNotificationsSection';

interface NotificationCenterDrawerProps {
  isOpen: boolean;
  notifications: CampusNotification[];
  notificationPermission: BrowserNotificationPermissionState;
  mobilePlatform: MobilePlatform;
  isPwaInstalled: boolean;
  alertPhoneNumber: string;
  onAlertPhoneChange: (phone: string) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRequestNotificationPermission: () => Promise<void>;
  onSendTestMobileAlert: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  onNavigateToSection: (notif: CampusNotification) => void;
  onClose: () => void;
}

function CategoryIcon({ category }: { category: NotificationCategory }) {
  switch (category) {
    case 'Marketplace':
      return <ShoppingBag className="w-4 h-4" />;
    case 'Events':
      return <Ticket className="w-4 h-4" />;
    case 'Meetings':
      return <BellRing className="w-4 h-4" />;
    case 'Attendance':
      return <AlertTriangle className="w-4 h-4" />;
    case 'Campus Hub':
      return <BookOpen className="w-4 h-4" />;
    case 'Account':
      return <UserCheck className="w-4 h-4" />;
  }
}

export function NotificationCenterDrawer({
  isOpen,
  notifications,
  notificationPermission,
  mobilePlatform,
  isPwaInstalled,
  alertPhoneNumber,
  onAlertPhoneChange,
  soundEnabled,
  onToggleSound,
  onRequestNotificationPermission,
  onSendTestMobileAlert,
  onMarkRead,
  onMarkAllRead,
  onDismiss,
  onClearAll,
  onNavigateToSection,
  onClose,
}: NotificationCenterDrawerProps) {
  const [activeCategory, setActiveCategory] = useState<'All' | NotificationCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const normalizedAlertPhone = normalizeIndianPhone(alertPhoneNumber);
  const isPhoneValid = /^[6-9]\d{9}$/.test(normalizedAlertPhone);
  const mobileHint = getMobileNotificationHint(
    mobilePlatform,
    isPwaInstalled,
    notificationPermission,
  );
  const appOrigin = typeof window !== 'undefined' ? window.location.origin : undefined;
  const digestText = useMemo(
    () => buildNotificationMobileDigest(notifications, appOrigin),
    [notifications, appOrigin],
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const unreadByCategory = useMemo(
    () => countUnreadByCategory(notifications),
    [notifications],
  );

  const filtered = useMemo(
    () =>
      filterCampusNotifications(notifications, activeCategory, searchQuery, unreadOnly),
    [notifications, activeCategory, searchQuery, unreadOnly],
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Campus Notification Center"
        data-testid="notification-center-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#F8FAF9] h-full border-l border-slate-200 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-700 shrink-0" />
              <h2 className="font-display font-bold text-lg text-slate-900 truncate">
                Campus Notifications
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {unreadByCategory.All} unread · Sell &amp; Orders, Events, Meetings &amp; 75% Attendance
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            data-testid="close-notifications-btn"
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Device Push, Sound & Bulk Actions */}
        <div className="bg-white border-b border-slate-200 px-5 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {notificationPermission !== 'unsupported' && (
                <button
                  type="button"
                  data-testid="drawer-device-alerts-btn"
                  onClick={() => void onRequestNotificationPermission()}
                  disabled={notificationPermission === 'granted' || notificationPermission === 'denied'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    notificationPermission === 'granted'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                      : notificationPermission === 'denied'
                        ? 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
                        : 'border-slate-300 bg-white hover:border-emerald-600 text-slate-800 cursor-pointer'
                  }`}
                >
                  {notificationPermission === 'granted' ? (
                    <>
                      <BellRing className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Phone Alerts On</span>
                    </>
                  ) : notificationPermission === 'denied' ? (
                    <>
                      <BellOff className="w-3.5 h-3.5" />
                      <span>Alerts Blocked</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Enable Phone Alerts</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onSendTestMobileAlert}
                data-testid="send-test-mobile-alert-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Test Phone Alert</span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundEnabled}
                data-testid="toggle-notification-sound-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  soundEnabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onMarkAllRead}
                disabled={unreadByCategory.All === 0}
                data-testid="mark-all-notifications-read-btn"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5 text-emerald-700" />
                <span>Mark all read</span>
              </button>

              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  data-testid="clear-all-notifications-btn"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-rose-300 hover:text-rose-700 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Phone SMS / WhatsApp Forwarding */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
            <p
              data-testid="mobile-notification-hint"
              className="text-[11px] text-slate-600 leading-snug"
            >
              {mobileHint}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[165px]">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="mobile-alert-phone-input" className="sr-only">
                  Your 10-digit mobile number for SMS and WhatsApp alerts
                </label>
                <input
                  id="mobile-alert-phone-input"
                  data-testid="mobile-alert-phone-input"
                  type="tel"
                  inputMode="numeric"
                  value={alertPhoneNumber}
                  onChange={(e) => onAlertPhoneChange(e.target.value)}
                  placeholder="Enter +91 mobile number"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <a
                href={buildWhatsAppUri(isPhoneValid ? normalizedAlertPhone : '', digestText)}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="digest-whatsapp-link"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp Digest</span>
              </a>

              <a
                href={buildSmsUri(isPhoneValid ? normalizedAlertPhone : '', digestText)}
                data-testid="digest-sms-link"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-emerald-600 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>SMS Digest</span>
              </a>
            </div>
          </div>
        </div>

        {/* Search & Category Tabs */}
        <div className="px-5 py-3 bg-[#F8FAF9] border-b border-slate-200 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="notification-search-input" className="sr-only">
                Search notifications
              </label>
              <input
                id="notification-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search orders, passes, meetings, attendance..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <button
              type="button"
              onClick={() => setUnreadOnly((prev) => !prev)}
              aria-pressed={unreadOnly}
              data-testid="unread-only-filter-btn"
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                unreadOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-500'
              }`}
            >
              Unread only
            </button>
          </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Filter notifications by category"
        >
          {NOTIFICATION_CATEGORIES.map((cat) => {
            const unread = unreadByCategory[cat];
            const label = getNotificationCategoryLabel(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                data-testid={`notif-tab-${cat.toLowerCase()}`}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  activeCategory === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-emerald-500'
                }`}
              >
                {unread > 0 ? `${label} (${unread})` : label}
              </button>
            );
          })}
        </div>
        </div>

        {/* Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {filtered.length === 0 ? (
            <div
              data-testid="notifications-empty-state"
              className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center"
            >
              <Bell className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="font-display font-bold text-sm text-slate-900">
                All caught up
              </p>
              <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                {notifications.length === 0
                  ? 'Actions across sales, orders, Event passes, HOD/Principal meetings, ID registration, and 75% attendance alerts appear here.'
                  : 'No notifications match your active category or search filter.'}
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const iconTone =
                item.severity === 'urgent'
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : item.severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : item.severity === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-100 border-slate-200 text-slate-700';

              return (
                <article
                  key={item.id}
                  data-testid="notification-feed-item"
                  className={`rounded-xl border p-4 transition-colors ${
                    item.read
                      ? 'bg-white border-slate-200'
                      : 'bg-emerald-50/35 border-emerald-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${iconTone}`}
                    >
                      <CategoryIcon category={item.category} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500 min-w-0">
                          {!item.read && (
                            <span
                              aria-label="Unread"
                              className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0"
                            />
                          )}
                          <span className="font-semibold text-slate-700">{getNotificationCategoryLabel(item.category)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatNotificationTime(item.createdAt)}</span>
                          {item.meta && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.meta}</span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onDismiss(item.id)}
                          aria-label={`Dismiss "${item.title}"`}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <h3 className="font-display font-bold text-sm text-slate-900 mt-1 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {item.message}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 mt-3 pt-2.5 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => onNavigateToSection(item)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                        >
                          <span>Open {getNotificationCategoryLabel(item.category)}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>

                        <a
                          href={buildWhatsAppUri(
                            isPhoneValid ? normalizedAlertPhone : '',
                            buildSingleNotificationMobileText(item),
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Send "${item.title}" to WhatsApp`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </a>

                        <a
                          href={buildSmsUri(
                            isPhoneValid ? normalizedAlertPhone : '',
                            buildSingleNotificationMobileText(item),
                          )}
                          aria-label={`Send "${item.title}" as SMS`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                        >
                          <Smartphone className="w-3 h-3" />
                          <span>SMS</span>
                        </a>

                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => onMarkRead(item.id)}
                            aria-label={`Mark "${item.title}" as read`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Mark read</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
