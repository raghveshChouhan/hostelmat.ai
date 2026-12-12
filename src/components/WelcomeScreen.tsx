import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  GraduationCap,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { AppRoute } from '../types';

interface WelcomeScreenProps {
  onNavigate: (route: AppRoute) => void;
}

export function WelcomeScreen({ onNavigate }: WelcomeScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="space-y-10">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6 py-2">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Multi-Hostel Platform · Resident Workspace · Student Safety
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.15] text-balance">
              Modern, accountable hostel operations for students and wardens.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Discover verified hostels and PGs, step into a dedicated digital workspace
              for your residence, read official notices, check weekly mess menus, and track
              complaints with protected safeguarding isolation.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('student-auth')}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 text-white px-6 py-3 text-sm font-semibold shadow-sm shadow-indigo-500/25 hover:opacity-95 transition-opacity"
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Student Sign In or Register</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => onNavigate('manager-auth')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] text-slate-800 dark:text-slate-100 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Building2 className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>Manager / Admin Sign In</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('emergency')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-50 text-teal-800 dark:bg-slate-800 dark:text-teal-300 px-5 py-2.5 text-sm font-semibold hover:bg-teal-100 dark:hover:bg-slate-700 transition-colors"
              >
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span>National Emergency Numbers</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[240px] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm">
            {!imgFailed ? (
              <img
                src="/src/assets/images/welcome_hostel_campus_1797060181132.jpg"
                alt="Modern student hostel building and landscaped campus courtyard"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-8 text-center space-y-3 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950 dark:to-[#060E24]">
                <Building2 className="w-12 h-12 text-indigo-600 dark:text-indigo-400" />
                <p className="font-display font-semibold text-slate-900 dark:text-white">
                  HostelMate AI Residence Network
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Role Overview Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-5 space-y-2">
          <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
            <GraduationCap className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              For Students
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Discover approved hostels, pick your residence, and unlock your hostel&apos;s
            notices, complaints helpdesk, weekly mess menu, and community feed.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-5 space-y-2">
          <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400">
            <Building2 className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              For Hostel & PG Managers
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            List hostels or PGs for administrator approval, manage rooms and bed availability,
            publish notices & mess schedules, and resolve resident tickets.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-5 space-y-2">
          <div className="flex items-center gap-2.5 text-teal-600 dark:text-teal-400">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Safeguarding & Privacy
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            National helplines (112, 181, 1800-180-5522, 14416) work without signing in.
            Bullying & harassment reports isolate strictly to safeguarding administrators.
          </p>
        </div>
      </section>
    </div>
  );
}
