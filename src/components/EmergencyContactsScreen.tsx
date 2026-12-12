import { Building2, PhoneCall, ShieldCheck } from 'lucide-react';
import { NATIONAL_HELPLINES } from '../types';

export function EmergencyContactsScreen({
  isSignedIn,
  onBack,
}: {
  isSignedIn: boolean;
  onBack?: () => void;
}) {
  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-indigo-200/40 dark:border-slate-800 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300">
            <ShieldCheck className="w-4 h-4" />
            <span>Open Without Sign-In · Tap-to-Call Active</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Emergency Contacts
          </h1>
          <p className="text-sm text-slate-200 max-w-xl">
            Verified national helplines available immediately from any device. Tap
            any number below to open your phone dialer.
          </p>
        </div>

        {!isSignedIn && onBack && (
          <button
            type="button"
            onClick={onBack}
            className="self-start sm:self-auto min-h-[44px] rounded-xl bg-white text-slate-900 px-4 py-2 text-sm font-semibold hover:bg-slate-100 whitespace-nowrap"
          >
            Back to Welcome
          </button>
        )}
      </div>

      {/* National Helplines */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          National Helplines (India)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {NATIONAL_HELPLINES.map((line) => (
            <div
              key={line.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{line.availability}</span>
                  <span className="font-mono-tabular font-semibold text-indigo-600 dark:text-indigo-400">
                    {line.number}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {line.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {line.description}
                </p>
              </div>

              <a
                href={`tel:${line.number.replace(/[^0-9+]/g, '')}`}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-indigo-600 text-white px-5 py-3 text-sm font-semibold hover:bg-indigo-700 transition-colors"
              >
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span className="font-mono-tabular">Call {line.number}</span>
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Hostel Contacts Info */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white">
          <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="font-display text-lg font-bold">Warden & Residence Contacts</h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Once assigned to an approved hostel, your hostel&apos;s verified warden contact
          number and staff roster appear directly inside your Hostel Overview dashboard.
        </p>
      </section>
    </div>
  );
}
