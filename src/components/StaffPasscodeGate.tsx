import { FormEvent, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';

interface StaffPasscodeGateProps {
  configured: boolean;
  loading?: boolean;
  heading?: string;
  description?: string;
  submitLabel?: string;
  setupSubmitLabel?: string;
  onAuthenticated: (token: string, source: 'env' | 'claimed') => void;
}

export function StaffPasscodeGate({
  configured,
  loading = false,
  heading,
  description,
  submitLabel = 'Unlock Staff Access',
  setupSubmitLabel = 'Set Staff Passcode & Unlock',
  onAuthenticated,
}: StaffPasscodeGateProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanPasscode = passcode.trim();

    if (!configured) {
      if (cleanPasscode.length < 6 || cleanPasscode.length > 72) {
        setError('Create a staff passcode between 6 and 72 characters.');
        return;
      }
      if (cleanPasscode !== confirmPasscode.trim()) {
        setError('Passcodes do not match. Re-enter the same staff passcode.');
        return;
      }
    } else if (!cleanPasscode) {
      setError('Enter the staff security passcode.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const endpoint = configured ? '/api/vendor/verify' : '/api/vendor/setup';
      const bodyPayload = configured
        ? { passcode: cleanPasscode }
        : { passcode: cleanPasscode, confirmPasscode: confirmPasscode.trim() };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        token?: string;
        source?: 'env' | 'claimed';
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.token) {
        setError(data?.error ?? 'Could not verify the staff passcode.');
        return;
      }

      setPasscode('');
      setConfirmPasscode('');
      onAuthenticated(data.token, data.source ?? 'claimed');
    } catch {
      setError('Network error while connecting to the verification service.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-6 text-center text-xs text-slate-500">
        Checking staff security status...
      </div>
    );
  }

  return (
    <div className="py-4 max-w-md mx-auto space-y-4">
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-900 space-y-1">
        <p className="font-semibold flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            {heading ??
              (configured
                ? 'Server-Verified Staff Passcode Required'
                : 'First-Run Staff Passcode Setup')}
          </span>
        </p>
        <p className="leading-relaxed">
          {description ??
            (configured
              ? 'Enter the authorized VEMU campus staff passcode. Verification is checked securely on the server.'
              : 'No staff passcode is configured yet. Create a one-time passcode (min 6 characters) to protect HOD/Principal meeting circulars, or set VENDOR_DESK_PASSCODE in Secrets.')}
        </p>
      </div>

      <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <div>
          <label
            htmlFor="vendor-passcode"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {configured ? 'Staff Security Passcode' : 'Create Staff Passcode'}
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="vendor-passcode"
              data-testid="vendor-passcode-input"
              type="password"
              autoComplete={configured ? 'current-password' : 'new-password'}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={configured ? 'Enter staff passcode' : 'Minimum 6 characters'}
              className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        {!configured && (
          <div>
            <label
              htmlFor="vendor-confirm-passcode"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Confirm Staff Passcode
            </label>
            <input
              id="vendor-confirm-passcode"
              data-testid="vendor-confirm-passcode-input"
              type="password"
              autoComplete="new-password"
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder="Re-enter passcode"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        )}

        {error && (
          <p
            role="alert"
            data-testid="vendor-auth-error"
            className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          data-testid="vendor-login-submit"
          className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting
            ? 'Verifying...'
            : configured
              ? submitLabel
              : setupSubmitLabel}
        </button>
      </form>
    </div>
  );
}
