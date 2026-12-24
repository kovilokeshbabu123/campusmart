import { FormEvent, useEffect, useState } from 'react';
import { User as FirebaseUser, signInWithPopup } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Phone,
  QrCode,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { auth, googleProvider, saveStudentProfileToFirestore } from '../firebase';
import {
  BATCH_START_YEARS,
  BRAND_ASSETS,
  CAMPUS_STAY_OPTIONS,
  CampusStayOption,
  PASSOUT_YEARS,
  STUDY_YEARS,
  StudentRegistration,
  VEMU_DEPARTMENTS,
  formatPassoutRange,
  parsePassoutRange,
  suggestPassoutRange,
  validateAndRegisterStudent,
  validateStudentAccountSignup,
  validateStudentLoginInput,
} from '../video/timeline';

interface LoginPageProps {
  googleUserPendingProfile: FirebaseUser | null;
  onGoogleLoginSuccess: (user: FirebaseUser) => void;
  onGoogleProfileCompleted: (profile: StudentRegistration) => void;
  onRollLoginSuccess: (profile: StudentRegistration, token: string) => void;
  onContinueAsGuest: () => void;
}

export function LoginPage({
  googleUserPendingProfile,
  onGoogleLoginSuccess,
  onGoogleProfileCompleted,
  onRollLoginSuccess,
  onContinueAsGuest,
}: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Roll Number login fields
  const [loginRoll, setLoginRoll] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Signup / Google Profile completion fields (always start empty)
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [department, setDepartment] = useState<string>(VEMU_DEPARTMENTS[0]);
  const [yearOfStudy, setYearOfStudy] = useState<string>(STUDY_YEARS[2]);
  const [passoutYear, setPassoutYear] = useState<string>(suggestPassoutRange(STUDY_YEARS[2]));
  const [upiNumber, setUpiNumber] = useState('');
  const [campusStay, setCampusStay] = useState<CampusStayOption>(CAMPUS_STAY_OPTIONS[0]);
  const { startYear: passoutStartYear, endYear: passoutEndYear } = parsePassoutRange(
    passoutYear,
    yearOfStudy,
  );
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  useEffect(() => {
    setFullName('');
    setRollNumber('');
    setPhoneNumber('');
    setUpiNumber('');
  }, [googleUserPendingProfile, mode]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        onGoogleLoginSuccess(result.user);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before completing login.');
      } else if (code === 'auth/popup-blocked') {
        setError('Browser blocked the Google sign-in popup. Allow popups or sign in with your VEMU Roll Number below.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to complete Google sign-in right now.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRollLogin = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStudentLoginInput({
      rollNumber: loginRoll,
      password: loginPassword,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rollNumber: check.rollNumber,
          password: check.password,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        token?: string;
        profile?: StudentRegistration;
        error?: string;
      } | null;

      if (!res.ok || !payload?.ok || !payload.token || !payload.profile) {
        setError(payload?.error ?? 'Sign in failed. Verify your VEMU Roll Number and password.');
        return;
      }

      onRollLoginSuccess(payload.profile, payload.token);
    } catch {
      setError('Network error while connecting to CampusMart login service.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccountSignup = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStudentAccountSignup({
      fullName,
      rollNumber,
      phoneNumber,
      department,
      yearOfStudy,
      passoutYear,
      upiNumber,
      campusStay,
      smsAlertsEnabled: true,
      password: signupPassword,
      confirmPassword,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: check.profile.fullName,
          rollNumber: check.profile.rollNumber,
          phoneNumber: check.profile.phoneNumber,
          department: check.profile.department,
          yearOfStudy: check.profile.yearOfStudy,
          passoutYear: check.profile.passoutYear,
          upiNumber: check.profile.upiNumber,
          campusStay: check.profile.campusStay,
          smsAlertsEnabled: true,
          password: check.password,
          confirmPassword,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        token?: string;
        profile?: StudentRegistration;
        error?: string;
      } | null;

      if (!res.ok || !payload?.ok || !payload.token || !payload.profile) {
        setError(payload?.error ?? 'Could not create your CampusMart account.');
        return;
      }

      onRollLoginSuccess(payload.profile, payload.token);
    } catch {
      setError('Network error while creating your VEMU student account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGoogleProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!googleUserPendingProfile) return;

    const check = validateAndRegisterStudent({
      fullName,
      rollNumber,
      phoneNumber,
      department,
      yearOfStudy,
      passoutYear,
      upiNumber,
      campusStay,
      smsAlertsEnabled: true,
    });

    if (!check.ok) {
      setError(check.error);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await saveStudentProfileToFirestore(
        googleUserPendingProfile.uid,
        googleUserPendingProfile.email ?? '',
        check.profile,
      );
      onGoogleProfileCompleted(check.profile);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your VEMU profile to Firestore.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="login-page"
      className="min-h-screen bg-[#F8FAF9] text-slate-900 flex flex-col"
    >
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-white p-1 border border-slate-200 flex items-center justify-center shrink-0">
              <img
                src={BRAND_ASSETS.officialEmblem}
                alt="VEMU Institute of Technology emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <span>CampusMart</span>
          </div>

          <button
            type="button"
            onClick={onContinueAsGuest}
            data-testid="login-guest-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:border-emerald-600 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Browse Storefront</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Split-Screen Login Workbench */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: VEMU Campus Showcase */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 text-white relative min-h-[340px] lg:min-h-[580px]">
            <img
              src={BRAND_ASSETS.campusPhoto}
              alt="VEMU Institute of Technology campus in P. Kothakota"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-slate-950/35" />

            <div className="relative z-10 p-7 flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-white p-1.5 shrink-0 flex items-center justify-center shadow-sm">
                <img
                  src={BRAND_ASSETS.officialEmblem}
                  alt="Official VEMU Institute of Technology crest"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <p className="font-display font-bold text-sm tracking-tight text-white">
                  VEMU INSTITUTE OF TECHNOLOGY
                </p>
                <p className="text-xs text-emerald-300 mt-0.5">
                  P. Kothakota · Official Student Sell &amp; Campus Portal
                </p>
              </div>
            </div>

            <div className="relative z-10 p-7 space-y-4">
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.12] text-balance">
                Sign in to your VEMU CampusMart account.
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed max-w-md">
                One student login unlocks VEMU item sales with return-date tracking, Digital Student
                ID Cards, and College Event Gate Passes.
              </p>
              <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-200">
                <span>Google &amp; Roll Number Login</span>
                <span aria-hidden="true">·</span>
                <span>7 VEMU Block Pickups</span>
                <span aria-hidden="true">·</span>
                <span>₹20–₹100 Student Sales</span>
              </div>
            </div>
          </div>

          {/* Right: Interactive Authentication Card */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
            {googleUserPendingProfile ? (
              <div className="space-y-5" data-testid="complete-google-profile-form">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Google Account Verified
                  </p>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 mt-1">
                    Complete Your VEMU Student Profile
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Link your roll number and phone once to save your CampusMart profile across
                    devices (UPI ID is optional).
                  </p>
                </div>

                <form noValidate onSubmit={handleCompleteGoogleProfile} className="space-y-4">
                  <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="gp-full-name"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Full Name
                          </label>
                          <input
                            id="gp-full-name"
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="gp-roll-number"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            VEMU Roll Number
                          </label>
                          <input
                            id="gp-roll-number"
                            type="text"
                            value={rollNumber}
                            onChange={(e) => setRollNumber(e.target.value)}
                            placeholder="Enter VEMU roll number"
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="gp-department"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Department
                          </label>
                          <select
                            id="gp-department"
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            {VEMU_DEPARTMENTS.map((dept) => (
                              <option key={dept} value={dept}>
                                {dept}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="gp-year"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Year of Study
                          </label>
                          <select
                            id="gp-year"
                            value={yearOfStudy}
                            onChange={(e) => {
                              const nextYear = e.target.value;
                              setYearOfStudy(nextYear);
                              setPassoutYear(suggestPassoutRange(nextYear));
                            }}
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            {STUDY_YEARS.map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Years to Passout (Batch)
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              id="gp-passout-start"
                              aria-label="Joining year"
                              value={passoutStartYear}
                              onChange={(e) =>
                                setPassoutYear(formatPassoutRange(e.target.value, passoutEndYear))
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            >
                              {BATCH_START_YEARS.map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                            <span className="text-slate-500 font-semibold" aria-hidden="true">
                              –
                            </span>
                            <select
                              id="gp-passout-end"
                              aria-label="Passout year"
                              value={passoutEndYear}
                              onChange={(e) =>
                                setPassoutYear(formatPassoutRange(passoutStartYear, e.target.value))
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            >
                              {PASSOUT_YEARS.map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div>
                          <label
                            htmlFor="gp-stay"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Campus Stay / Transport
                          </label>
                          <select
                            id="gp-stay"
                            value={campusStay}
                            onChange={(e) => setCampusStay(e.target.value as CampusStayOption)}
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            {CAMPUS_STAY_OPTIONS.map((stay) => (
                              <option key={stay} value={stay}>
                                {stay}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="gp-phone"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Phone Number
                          </label>
                          <input
                            id="gp-phone"
                            type="tel"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="Enter 10-digit mobile number"
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="gp-upi"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Payment UPI Number / ID (Optional)
                          </label>
                          <input
                            id="gp-upi"
                            type="text"
                            value={upiNumber}
                            onChange={(e) => setUpiNumber(e.target.value)}
                            placeholder="Optional (e.g. name@ybl)"
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                      </div>
                  </>

                  {error && (
                    <div
                      role="alert"
                      data-testid="login-error"
                      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-700 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white font-display font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{submitting ? 'Saving Profile...' : 'Save & Enter CampusMart'}</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Mode Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                      {mode === 'login' ? 'Student Sign In' : 'Create Student Account'}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      {mode === 'login'
                        ? 'Use Google Sign-In or your VEMU Roll Number & password.'
                        : 'Register your VEMU Roll Number, mobile number, and password (UPI ID is optional).'}
                    </p>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Authentication mode"
                    className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'login'}
                      data-testid="login-tab-signin"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mode === 'login'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'signup'}
                      data-testid="login-tab-signup"
                      onClick={() => {
                        setMode('signup');
                        setError(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        mode === 'signup'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>
                </div>

                {/* Primary Google Sign-In */}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleGoogleSignIn()}
                  data-testid="google-signin-btn"
                  className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-sm font-semibold text-slate-900 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-xs text-slate-400 font-medium">
                    or use VEMU Roll Number
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                {error && (
                  <div
                    role="alert"
                    data-testid="login-error"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-700 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {mode === 'login' ? (
                  <form noValidate onSubmit={handleRollLogin} className="space-y-4">
                    <div>
                      <label
                        htmlFor="login-roll-number"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        VEMU Roll Number
                      </label>
                      <input
                        id="login-roll-number"
                        data-testid="login-roll-input"
                        type="text"
                        autoComplete="username"
                        value={loginRoll}
                        onChange={(e) => setLoginRoll(e.target.value)}
                        placeholder="Enter VEMU roll number"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-password"
                          data-testid="login-password-input"
                          type={showLoginPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          {showLoginPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      data-testid="login-submit-btn"
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white font-display font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{submitting ? 'Signing in...' : 'Sign In to CampusMart'}</span>
                    </button>
                  </form>
                ) : (
                  <form noValidate onSubmit={handleAccountSignup} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="signup-full-name"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Full Name
                        </label>
                        <input
                          id="signup-full-name"
                          data-testid="signup-name-input"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="signup-roll-number"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          VEMU Roll Number
                        </label>
                        <input
                          id="signup-roll-number"
                          data-testid="signup-roll-input"
                          type="text"
                          value={rollNumber}
                          onChange={(e) => setRollNumber(e.target.value)}
                          placeholder="Enter VEMU roll number"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="signup-department"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Department
                        </label>
                        <select
                          id="signup-department"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {VEMU_DEPARTMENTS.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="signup-year"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Year of Study
                        </label>
                        <select
                          id="signup-year"
                          value={yearOfStudy}
                          onChange={(e) => {
                            const nextYear = e.target.value;
                            setYearOfStudy(nextYear);
                            setPassoutYear(suggestPassoutRange(nextYear));
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {STUDY_YEARS.map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <span className="block text-xs font-semibold text-slate-700 mb-1">
                          Years to Passout (e.g. 2026–2031)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <select
                            id="signup-passout-start"
                            data-testid="signup-passout-start-select"
                            aria-label="Joining year"
                            value={passoutStartYear}
                            onChange={(e) =>
                              setPassoutYear(formatPassoutRange(e.target.value, passoutEndYear))
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            {BATCH_START_YEARS.map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                          <span className="text-slate-500 font-semibold" aria-hidden="true">
                            –
                          </span>
                          <select
                            id="signup-passout-end"
                            data-testid="signup-passout-select"
                            aria-label="Passout year"
                            value={passoutEndYear}
                            onChange={(e) =>
                              setPassoutYear(formatPassoutRange(passoutStartYear, e.target.value))
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          >
                            {PASSOUT_YEARS.map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="signup-stay"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Campus Stay / Transport
                        </label>
                        <select
                          id="signup-stay"
                          data-testid="signup-stay-select"
                          value={campusStay}
                          onChange={(e) => setCampusStay(e.target.value as CampusStayOption)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        >
                          {CAMPUS_STAY_OPTIONS.map((stay) => (
                            <option key={stay} value={stay}>
                              {stay}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="signup-phone"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Mobile Number
                        </label>
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="signup-phone"
                            data-testid="signup-phone-input"
                            type="tel"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="Enter 10-digit mobile number"
                            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="signup-upi"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Payment UPI ID / Number (Optional)
                        </label>
                        <div className="relative">
                          <QrCode className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="signup-upi"
                            data-testid="signup-upi-input"
                            type="text"
                            value={upiNumber}
                            onChange={(e) => setUpiNumber(e.target.value)}
                            placeholder="Optional (e.g. name@ybl)"
                            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="signup-password"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="signup-password"
                            data-testid="signup-password-input"
                            type={showSignupPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSignupPassword((prev) => !prev)}
                            aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showSignupPassword ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="signup-confirm-password"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="signup-confirm-password"
                          data-testid="signup-confirm-password-input"
                          type={showSignupPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      data-testid="signup-submit-btn"
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white font-display font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{submitting ? 'Creating Account...' : 'Create VEMU Account'}</span>
                    </button>
                  </form>
                )}

                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>VEMU P. Kothakota verified portal</span>
                  </span>
                  <button
                    type="button"
                    onClick={onContinueAsGuest}
                    data-testid="login-continue-guest-link"
                    className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Continue as Guest →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
