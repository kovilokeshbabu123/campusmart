import { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { MobileAppInstallModal } from './MobileAppInstallModal';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'hero' | 'banner' | 'quick-card';
  studentPhoneNumber?: string;
}

export function PWAInstallButton({
  variant = 'header',
  studentPhoneNumber = '',
}: PWAInstallButtonProps) {
  const { isNativeInstallReady, isInstalled, platform, install } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  // In header utility zone, hide when already running as an installed standalone mobile app
  if (variant === 'header' && isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (variant === 'header' && isNativeInstallReady) {
      const accepted = await install();
      if (accepted) return;
    }
    setModalOpen(true);
  };

  return (
    <>
      {variant === 'header' && (
        <button
          type="button"
          onClick={() => {
            void handlePrimaryClick();
          }}
          data-testid="header-install-app-btn"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Download App</span>
          <span className="sm:hidden">App</span>
        </button>
      )}

      {variant === 'hero' && (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          data-testid="hero-install-app-btn"
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Smartphone className="w-4 h-4" />
          <span>Get Android &amp; iOS App</span>
        </button>
      )}

      {variant === 'quick-card' && (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          data-testid="hero-install-app-btn"
          className="group text-left bg-white border border-slate-200 hover:border-emerald-500 rounded-xl p-4 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex items-start gap-3.5"
        >
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm text-slate-900">Link to My Phone</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-snug">
              Scan QR, send link via SMS/WhatsApp, or install app
            </p>
          </div>
        </button>
      )}

      {variant === 'banner' && (
        <section
          aria-label="Mobile app download for Android and iOS"
          className="mt-6 rounded-2xl bg-emerald-950 text-white border border-emerald-900 p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
        >
          <div className="flex items-start sm:items-center gap-4">
            <img
              src="/pwa-192x192.png"
              alt="CampusMart Android and iOS App Icon"
              className="w-14 h-14 rounded-2xl shrink-0 border border-emerald-700 bg-white"
            />
            <div>
              <p className="text-xs font-semibold text-emerald-300">
                Link to Android, iPhone &amp; App Stores
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
                Link &amp; Install CampusMart on Your Phone
              </h2>
              <p className="text-xs text-emerald-100/80 mt-1 max-w-xl leading-relaxed">
                Scan the phone QR code, text the live app link to your WhatsApp or mobile number,
                or package it for Google Play Store and Apple App Store.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isNativeInstallReady && !isInstalled && (
              <button
                type="button"
                onClick={() => {
                  void install();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-display font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Install on Android</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              data-testid="banner-install-app-btn"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-950 font-display font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4 text-emerald-700" />
              <span>Install &amp; Store Guide</span>
            </button>
          </div>
        </section>
      )}

      <MobileAppInstallModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        platform={platform}
        isNativeInstallReady={isNativeInstallReady}
        isInstalled={isInstalled}
        onTriggerNativeInstall={install}
        initialPhoneNumber={studentPhoneNumber}
      />
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="offline-indicator"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached campus pages available</span>
    </div>
  );
}
