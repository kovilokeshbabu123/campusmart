import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, CheckCircle2, Copy, MessageSquare, Phone, QrCode, Smartphone } from 'lucide-react';
import {
  buildSmsQrPayload,
  buildSmsUri,
  buildWhatsAppUri,
  buildTelUri,
  buildWebSmsLaunchUrl,
  compactSmsMessageForQr,
  normalizeIndianPhone,
} from '../video/timeline';
import { getActiveBearerToken } from '../sessionToken';

interface SmsAlertActionProps {
  phoneNumber: string;
  message: string;
  buttonLabel?: string;
  theme?: 'light' | 'dark';
}

interface SmsResultState {
  status: 'sent' | 'device-fallback' | 'error';
  detail: string;
  smsUri: string;
}

export function SmsAlertAction({
  phoneNumber,
  message,
  buttonLabel = 'Send SMS Alert',
  theme = 'light',
}: SmsAlertActionProps) {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SmsResultState | null>(null);
  const [showSmsQr, setShowSmsQr] = useState(false);
  const [qrMode, setQrMode] = useState<'smsto' | 'web'>('web');
  const [smsQrUrl, setSmsQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const digits = normalizeIndianPhone(phoneNumber);
  const smsHref = buildSmsUri(phoneNumber, message);
  const whatsappHref = buildWhatsAppUri(phoneNumber, message);
  const telHref = buildTelUri(phoneNumber);
  const displayPhone = digits.length === 10 ? `+91 ${digits}` : phoneNumber;
  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;

  const qrDataValue = useMemo(() => {
    return buildWebSmsLaunchUrl(phoneNumber, message, origin);
  }, [phoneNumber, message, origin]);

  useEffect(() => {
    if (!showSmsQr) return;
    let active = true;
    QRCode.toDataURL(qrDataValue, {
      width: 280,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setSmsQrUrl(url);
      })
      .catch(() => {
        if (active) setSmsQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [showSmsQr, qrDataValue]);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSendSms = async () => {
    setSending(true);
    try {
      const token = getActiveBearerToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers,
        body: JSON.stringify({ phoneNumber, message }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        delivered?: boolean;
        provider?: string;
        smsUri?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setResult({
          status: 'error',
          detail: data?.error ?? 'Could not prepare SMS for this mobile number.',
          smsUri: smsHref,
        });
        return;
      }

      if (data?.delivered) {
        setResult({
          status: 'sent',
          detail: `SMS delivered to ${displayPhone} via ${data.provider}.`,
          smsUri: data.smsUri ?? smsHref,
        });
      } else {
        setResult({
          status: 'device-fallback',
          detail: `SMS ready for ${displayPhone}. Carrier API keys are not set in Secrets yet — tap "Open Phone SMS", "Chat on WhatsApp", or "Call Phone" to send from your phone now.`,
          smsUri: data?.smsUri ?? smsHref,
        });
        setShowSmsQr(true);
      }
    } catch {
      setResult({
        status: 'device-fallback',
        detail: `SMS ready for ${displayPhone}. Carrier API keys are not set in Secrets yet — tap "Open Phone SMS", "Chat on WhatsApp", or "Call Phone" to send from your phone now.`,
        smsUri: smsHref,
      });
      setShowSmsQr(true);
    } finally {
      setSending(false);
    }
  };

  const isDark = theme === 'dark';

  return (
    <div data-testid="sms-alert-action" className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSendSms}
          disabled={sending}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap bg-emerald-600 hover:bg-emerald-500 text-white ${
            sending ? 'opacity-70 cursor-wait' : ''
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{sending ? 'Preparing SMS...' : `${buttonLabel} (${displayPhone})`}</span>
        </button>

        <a
          href={smsHref}
          data-testid="open-phone-sms-link"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
            isDark
              ? 'border-white/25 bg-white/10 text-emerald-100 hover:bg-white/20'
              : 'border-slate-300 bg-white text-slate-800 hover:border-emerald-600'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Open Phone SMS</span>
        </a>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="open-whatsapp-link"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap bg-emerald-700 text-white hover:bg-emerald-800 border-emerald-700"
        >
          <MessageSquare className="w-3.5 h-3.5 text-emerald-200" />
          <span>Chat on WhatsApp</span>
        </a>

        <a
          href={telHref}
          data-testid="call-phone-link"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap bg-sky-700 text-white hover:bg-sky-800 border-sky-700"
        >
          <Phone className="w-3.5 h-3.5 text-sky-200" />
          <span>Call Phone</span>
        </a>

        <button
          type="button"
          onClick={() => setShowSmsQr((prev) => !prev)}
          aria-expanded={showSmsQr}
          data-testid="toggle-sms-qr-btn"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            showSmsQr
              ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
              : isDark
                ? 'border-white/25 bg-white/10 text-emerald-100 hover:bg-white/20'
                : 'border-slate-300 bg-white text-slate-800 hover:border-emerald-600'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>{showSmsQr ? 'Hide SMS QR' : 'Scan QR on Phone'}</span>
        </button>
      </div>

      {result && (
        <div
          role={result.status === 'error' ? 'alert' : 'status'}
          data-testid="sms-alert-feedback"
          className={`rounded-lg px-3 py-2.5 text-xs space-y-2 border ${
            result.status === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : isDark
                ? 'bg-white/10 border-emerald-400/40 text-emerald-100'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <p className="font-medium flex items-start gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{result.detail}</span>
          </p>

          {result.status !== 'error' && (
            <>
              <p
                className={`font-mono text-[11px] leading-relaxed break-all ${
                  isDark ? 'text-emerald-200/90' : 'text-slate-600'
                }`}
              >
                {message}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleCopyText}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                    isDark
                      ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                      : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100/50'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied SMS Text</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy SMS Text</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {showSmsQr && (
        <div
          data-testid="sms-qr-preview"
          className={`rounded-xl border p-3.5 space-y-3 ${
            isDark
              ? 'bg-white/10 border-emerald-400/35 text-emerald-100'
              : 'bg-white border-emerald-200 text-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Scannable Web QR for {displayPhone}
            </span>

            <button
              type="button"
              onClick={handleCopyText}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-emerald-600'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy SMS</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5">
            <div className="w-40 h-40 rounded-xl bg-white p-2 border border-slate-200 shrink-0 flex items-center justify-center">
              {smsQrUrl ? (
                <img
                  data-testid="sms-qr-image"
                  src={smsQrUrl}
                  alt={`QR code to open SMS launcher for ${displayPhone}`}
                  width={144}
                  height={144}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-500">Generating QR...</span>
              )}
            </div>

            <div className="min-w-0 space-y-1.5 text-[11px] leading-relaxed">
              <p className={isDark ? 'text-emerald-200' : 'text-slate-600'}>
                Scan with your phone camera or Google Lens. Your phone will instantly recognize it as a website link and open the CampusMart SMS &amp; WhatsApp launcher with your pre-filled summary.
              </p>
              <p className={`font-mono break-words ${isDark ? 'text-emerald-200/80' : 'text-slate-500'}`}>
                {compactSmsMessageForQr(message)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

