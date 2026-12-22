import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { BRAND_ASSETS } from '../video/timeline';

interface PrivacyPolicyViewProps {
  onBack: () => void;
}

export function PrivacyPolicyView({ onBack }: PrivacyPolicyViewProps) {
  return (
    <div
      data-testid="privacy-policy-view"
      className="min-h-screen bg-[#F8FAF9] text-slate-900 flex flex-col"
    >
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-slate-900">
            <div className="w-8 h-8 rounded-lg bg-white p-1 border border-slate-200 flex items-center justify-center shrink-0">
              <img
                src={BRAND_ASSETS.officialEmblem}
                alt="VEMU Institute of Technology emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <span>CampusMart Privacy Policy</span>
          </div>
          <button
            type="button"
            onClick={onBack}
            data-testid="privacy-back-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to CampusMart</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10">
        <article className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3 pb-5 border-b border-slate-200">
            <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Privacy Policy — CampusMart (VEMU Institute of Technology)
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Effective Date: December 2026 · Package ID: in.edu.vemu.campusmart
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="font-display text-base font-bold text-slate-900">
              1. Information We Collect
            </h2>
            <p>
              CampusMart collects only the campus profile details students provide during sign-in or
              registration: full name, VEMU Institute of Technology roll number, department, year of
              study, +91 mobile number (used strictly for peer pickup SMS coordination and alerts),
              and optional student UPI identifier for campus item sale and event pass payments.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="font-display text-base font-bold text-slate-900">
              2. Authentication &amp; Data Storage
            </h2>
            <p>
              Google Sign-In profiles are authenticated through Firebase Authentication and stored
              securely in Cloud Firestore under strict owner-only access rules. Roll Number accounts
              store salted scrypt password hashes on the CampusMart server and never expose private
              credentials to other users.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="font-display text-base font-bold text-slate-900">
              3. Payments, QR Codes &amp; Third-Party Sharing
            </h2>
            <p>
              CampusMart does not process or store bank cards or UPI PINs. UPI QR codes launch your
              installed UPI app directly for student-to-student settlement. We do not sell, rent, or
              share student data with third-party advertisers. Interactive campus map and directions
              features integrate Google Maps Platform and are subject to the{' '}
              <a
                href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Google Maps Platform Terms of Service
              </a>
              ; browser geolocation is only requested when you explicitly tap &ldquo;Use My
              Location&rdquo; and can be cleared anytime.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="font-display text-base font-bold text-slate-900">
              4. Account Deletion &amp; Contact
            </h2>
            <p>
              Students may sign out or update profile fields anytime inside CampusMart, or request
              account and profile data deletion by contacting{' '}
              <a
                href="mailto:support@campusmart-vemu.edu.in"
                className="font-semibold text-emerald-700 hover:underline"
              >
                support@campusmart-vemu.edu.in
              </a>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
