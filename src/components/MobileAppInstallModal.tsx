import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  MessageSquare,
  MoreVertical,
  PlusSquare,
  RefreshCw,
  Share,
  Smartphone,
  Store,
  X,
} from 'lucide-react';
import { SmsAlertAction } from './SmsAlertAction';
import { useAppUpdate } from '../hooks/useAppUpdate';
import {
  APP_RELEASE_NOTES,
  MobilePlatform,
  buildCapacitorAppConfig,
  buildMobileInstallSmsMessage,
  buildPlayStoreBubblewrapCommand,
  buildTwaManifestConfig,
  buildWhatsAppUri,
  isDevPreviewOrigin,
  normalizeIndianPhone,
  resolvePhoneLinkUrl,
} from '../video/timeline';

interface MobileAppInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  platform: MobilePlatform;
  isNativeInstallReady: boolean;
  isInstalled: boolean;
  onTriggerNativeInstall: () => Promise<boolean>;
  initialPhoneNumber?: string;
}

export function MobileAppInstallModal({
  isOpen,
  onClose,
  platform,
  isNativeInstallReady,
  isInstalled,
  onTriggerNativeInstall,
  initialPhoneNumber = '',
}: MobileAppInstallModalProps) {
  const [activeTab, setActiveTab] = useState<'android' | 'ios' | 'stores'>(
    platform === 'ios' ? 'ios' : 'android',
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [copiedStoreCmd, setCopiedStoreCmd] = useState(false);
  const [smsPhone, setSmsPhone] = useState(initialPhoneNumber);
  const {
    currentVersion,
    latestVersion,
    updateAvailable,
    checkStatus: updateCheckStatus,
    applying: applyingUpdate,
    checkForUpdates,
    applyUpdate,
  } = useAppUpdate();
  const latestRelease = APP_RELEASE_NOTES[0];

  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  const appUrl = resolvePhoneLinkUrl(origin);
  const isDevHost = isDevPreviewOrigin(appUrl);
  const bubblewrapCmd = buildPlayStoreBubblewrapCommand(appUrl);

  useEffect(() => {
    setSmsPhone(initialPhoneNumber || '');
  }, [initialPhoneNumber]);

  useEffect(() => {
    setActiveTab(platform === 'ios' ? 'ios' : 'android');
  }, [platform]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(appUrl, {
      width: 148,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, appUrl, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyStoreCommand = async () => {
    try {
      await navigator.clipboard.writeText(bubblewrapCmd);
      setCopiedStoreCmd(true);
      setTimeout(() => setCopiedStoreCmd(false), 2000);
    } catch {
      setCopiedStoreCmd(false);
    }
  };

  const handleDownloadJsonConfig = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const normalizedPhone = normalizeIndianPhone(smsPhone);
  const isPhoneValid = /^[6-9]\d{9}$/.test(normalizedPhone);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-app-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="mobile-app-install-modal"
        className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 bg-emerald-600 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="CampusMart App Icon"
              className="w-10 h-10 rounded-xl bg-white/10 shrink-0"
            />
            <div className="min-w-0">
              <h2
                id="mobile-app-modal-title"
                className="font-display text-base font-bold tracking-tight truncate"
              >
                Link &amp; Install CampusMart on Your Phone
              </h2>
              <p className="text-xs text-emerald-100 truncate">
                Scan QR, send via WhatsApp/SMS, or install on Android &amp; iOS
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile app download dialog"
            className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-emerald-500 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {isInstalled && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              CampusMart is already installed and running as a mobile app on this device.
            </div>
          )}

          {/* Platform Selector Tabs */}
          <div
            role="tablist"
            aria-label="Mobile install and app store options"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'android'}
              onClick={() => setActiveTab('android')}
              className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'android'
                  ? 'bg-white text-emerald-700 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Android
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ios'}
              onClick={() => setActiveTab('ios')}
              className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'ios'
                  ? 'bg-white text-emerald-700 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              iPhone (iOS)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'stores'}
              data-testid="tab-play-app-stores"
              onClick={() => setActiveTab('stores')}
              className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'stores'
                  ? 'bg-white text-emerald-700 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Play &amp; App Store
            </button>
          </div>

          {activeTab === 'android' ? (
            <div data-testid="android-install-panel" className="space-y-4">
              {isNativeInstallReady && !isInstalled && (
                <button
                  type="button"
                  onClick={() => {
                    void onTriggerNativeInstall();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-semibold text-sm transition-colors cursor-pointer shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Install CampusMart App on Android</span>
                </button>
              )}

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <p className="text-xs font-semibold text-slate-900">
                  How to install on Android mobile (Chrome / Edge / Brave):
                </p>
                <ol className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      Open CampusMart in <strong>Google Chrome</strong> on your Android phone (or scan the QR code below).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span className="flex items-center gap-1 flex-wrap">
                      Tap the <strong>Install</strong> prompt, or tap the browser menu{' '}
                      <MoreVertical className="w-3.5 h-3.5 inline text-slate-900" /> in the top corner.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <span>
                      Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to download CampusMart to your app drawer.
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          ) : activeTab === 'ios' ? (
            <div data-testid="ios-install-panel" className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <p className="text-xs font-semibold text-slate-900">
                  How to install on iPhone or iPad (iOS Safari):
                </p>
                <ol className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      Open CampusMart in <strong>Safari</strong> on your iPhone or iPad (scan the QR code below with your Camera).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span className="flex items-center gap-1 flex-wrap">
                      Tap the <strong>Share</strong> icon{' '}
                      <Share className="w-3.5 h-3.5 inline text-emerald-700" /> in the bottom Safari toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <span className="flex items-center gap-1 flex-wrap">
                      Scroll down and tap{' '}
                      <PlusSquare className="w-3.5 h-3.5 inline text-emerald-700" />{' '}
                      <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div data-testid="stores-publish-panel" className="space-y-3.5">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-950 space-y-1">
                <p className="font-semibold inline-flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Play Store &amp; App Store Packaging Status</span>
                </p>
                <p className="text-emerald-900 leading-relaxed">
                  Students can install CampusMart immediately from Chrome/Safari without store
                  approval. To publish CampusMart as a store listing on{' '}
                  <strong>Google Play Store</strong> and <strong>Apple App Store</strong>, wrap the
                  live HTTPS URL using the store packaging steps below.
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900">
                  1. Google Play Store (Trusted Web Activity / .aab)
                </p>
                <ol className="space-y-1.5 text-xs text-slate-700 list-decimal pl-4">
                  <li>
                    Generate a signed Android <span className="font-mono">.aab</span> bundle via{' '}
                    <strong>PWABuilder</strong> or <strong>Bubblewrap CLI</strong>:
                  </li>
                  <li>
                    Set <span className="font-mono">PLAY_STORE_PACKAGE_NAME</span> &amp;{' '}
                    <span className="font-mono">PLAY_STORE_SHA256_CERT_FINGERPRINTS</span> in server
                    secrets so <span className="font-mono">/.well-known/assetlinks.json</span>{' '}
                    verifies your app domain cleanly.
                  </li>
                  <li>Upload the signed bundle in Google Play Console ($25 one-time fee).</li>
                </ol>

                <div className="mt-2 rounded-lg bg-slate-900 text-emerald-200 p-2.5 flex items-center justify-between gap-2">
                  <code className="text-[11px] font-mono break-all">{bubblewrapCmd}</code>
                  <button
                    type="button"
                    onClick={() => void handleCopyStoreCommand()}
                    className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    {copiedStoreCmd ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="download-twa-manifest-btn"
                    onClick={() =>
                      handleDownloadJsonConfig('twa-manifest.json', buildTwaManifestConfig(appUrl))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-emerald-600 text-[11px] font-semibold text-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Download twa-manifest.json</span>
                  </button>
                  <button
                    type="button"
                    data-testid="download-capacitor-config-btn"
                    onClick={() =>
                      handleDownloadJsonConfig(
                        'capacitor.config.json',
                        buildCapacitorAppConfig(appUrl),
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-emerald-600 text-[11px] font-semibold text-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Download capacitor.config.json</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                <p className="text-xs font-semibold text-slate-900">
                  2. Apple App Store (iOS .ipa via Capacitor / PWABuilder)
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Wrap the built <span className="font-mono">dist/</span> bundle with{' '}
                  <strong>Capacitor iOS</strong> or <strong>PWABuilder iOS</strong>, archive in
                  Xcode on macOS, and submit to App Store Connect (requires an Apple Developer
                  account).
                </p>
                <p className="text-[11px] text-slate-600 pt-1">
                  Store Listing Privacy Policy URL:{' '}
                  <a
                    href="/privacy"
                    className="font-mono font-semibold text-emerald-700 hover:underline break-all"
                  >
                    {`${appUrl}privacy`}
                  </a>
                </p>
              </div>
            </div>
          )}

          {/* Scan QR or Send App Link to Mobile */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-32 h-32 rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR code to open CampusMart mobile app"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Smartphone className="w-8 h-8 text-emerald-600" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                <p className="text-xs font-bold text-slate-900">
                  Scan QR on Android or iPhone Camera
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Point your phone camera at this QR code to open CampusMart directly on your mobile
                  browser and install it onto your home screen.
                </p>
                <p
                  data-testid="phone-link-public-url"
                  className="text-[11px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1 break-all"
                >
                  {appUrl}
                </p>
                {isDevHost && (
                  <p
                    data-testid="phone-link-dev-note"
                    className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-snug"
                  >
                    <strong>Using your own phone now?</strong> Sign in with the same Google account
                    when prompted. To give other students a public link without Google sign-in,
                    click <strong>Share</strong> / <strong>Deploy</strong> in the AI Studio top bar
                    first (the shared <span className="font-mono">ais-pre-</span> link shows 404
                    until published).
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-emerald-600 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy App Link</span>
                      </>
                    )}
                  </button>

                  <a
                    href={buildWhatsAppUri('', buildMobileInstallSmsMessage(appUrl))}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="phone-link-whatsapp-btn"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Send to My WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <label
                htmlFor="mobile-app-sms-phone"
                className="block text-xs font-semibold text-slate-700"
              >
                Or send download link to your mobile via SMS (+91)
              </label>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-start">
                <input
                  id="mobile-app-sms-phone"
                  type="tel"
                  inputMode="numeric"
                  placeholder="Enter 10-digit mobile number"
                  value={smsPhone}
                  onChange={(e) => setSmsPhone(e.target.value)}
                  className="w-full sm:w-56 px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                />
                {isPhoneValid && (
                  <SmsAlertAction
                    phoneNumber={normalizedPhone}
                    message={buildMobileInstallSmsMessage(appUrl)}
                    buttonLabel="SMS App Link"
                  />
                )}
              </div>
            </div>
          </div>

          {/* App Version & Release Notes */}
          <div
            data-testid="modal-version-card"
            className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">
                  App Version <span className="font-mono">v{currentVersion}</span>
                </p>
                <p className="text-[11px] text-slate-600">
                  {updateAvailable
                    ? latestVersion !== currentVersion
                      ? `Version ${latestVersion} is ready to install.`
                      : 'A newer build is ready to load.'
                    : updateCheckStatus === 'up-to-date'
                      ? 'You are on the latest version.'
                      : updateCheckStatus === 'error'
                        ? 'Could not reach the server right now.'
                        : 'Installed apps check automatically for new releases.'}
                </p>
              </div>
              <button
                type="button"
                disabled={updateCheckStatus === 'checking' || applyingUpdate}
                onClick={() => {
                  if (updateAvailable) {
                    void applyUpdate();
                  } else {
                    void checkForUpdates();
                  }
                }}
                data-testid="modal-check-updates-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:cursor-wait ${
                  updateAvailable
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'border border-slate-300 bg-white hover:border-emerald-600 text-slate-800'
                }`}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${updateCheckStatus === 'checking' || applyingUpdate ? 'animate-spin' : ''}`}
                />
                <span>
                  {applyingUpdate
                    ? 'Updating...'
                    : updateAvailable
                      ? 'Update Now'
                      : updateCheckStatus === 'checking'
                        ? 'Checking...'
                        : 'Check for Updates'}
                </span>
              </button>
            </div>
            {latestRelease && latestRelease.highlights.length > 0 && (
              <div className="pt-2 border-t border-slate-200">
                <p className="text-[11px] font-semibold text-slate-700">
                  What&apos;s new in v{latestRelease.version}
                </p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-slate-600 list-disc pl-4">
                  {latestRelease.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
