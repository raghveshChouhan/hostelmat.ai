import { ArrowRight, EyeOff, Info, Lock, PhoneCall, ShieldAlert } from 'lucide-react';
import { AppRoute } from '../types';

export function SafeSpaceScreen({
  onNavigate,
  canSubmitSafeReport = false,
}: {
  onNavigate: (route: AppRoute) => void;
  canSubmitSafeReport?: boolean;
}) {
  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl border border-indigo-200/40 dark:border-slate-800 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300">
            <ShieldAlert className="w-4 h-4" />
            <span>SafeSpace Protection · Live & Encrypted Access Rules</span>
          </div>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold">
          SafeSpace Confidential & Anonymous Reporting
        </h1>
        <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
          SafeSpace protects students reporting bullying, ragging, harassment, discrimination,
          or staff misconduct. Reports are routed to the isolated safeguarding store rather
          than regular hostel management.
        </p>

        {canSubmitSafeReport && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('complaints')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-teal-500 text-slate-950 px-5 py-2.5 text-sm font-semibold hover:bg-teal-400 transition-colors"
            >
              <span>Submit Safeguarding Report in Helpdesk</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Explicit Confidentiality & Read-Access Disclosure */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          How confidentiality & isolation work
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060E24]/70 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <Info className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>Confidential or Anonymous Mode</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Choose <strong>Confidential</strong> to share your contact info with the
              Platform Administrator, or <strong>Anonymous</strong> so your display name
              and room number are masked as &quot;Anonymous Resident&quot;.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060E24]/70 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
              <EyeOff className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>Who can read SafeSpace reports</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>ONLY you, the Platform Administrator, and explicitly designated Safeguarding Officers</strong>{' '}
              can read SafeSpace reports. Regular hostel managers cannot query or view them.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 flex items-start gap-2.5 text-xs sm:text-sm text-indigo-900 dark:text-indigo-200">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Selecting <strong>Bullying and Ragging</strong> or{' '}
            <strong>Harassment and Discrimination</strong> inside the Complaints & Helpdesk
            automatically locks the submission into SafeSpace isolation.
          </span>
        </div>
      </section>

      {/* Immediate Help */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h3 className="font-display font-bold text-slate-900 dark:text-white">
            Need immediate help right now?
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            National emergency, anti-ragging, women&apos;s helpline, and mental health
            numbers are active 24/7.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('emergency')}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-indigo-700 shrink-0 whitespace-nowrap"
        >
          <PhoneCall className="w-4 h-4" />
          <span>Open Emergency Contacts</span>
        </button>
      </div>
    </div>
  );
}
