import {
  Building2,
  ClipboardList,
  MapPin,
  MessageSquare,
  PhoneCall,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { AppRoute, Hostel, UserProfile } from '../types';
import { FutureFeaturesGrid } from './FutureFeaturesGrid';

interface StudentDashboardProps {
  profile: UserProfile;
  hostel: Hostel | null;
  loadingHostel: boolean;
  hostelError: string;
  onNavigate: (route: AppRoute) => void;
}

export function StudentDashboard({
  profile,
  hostel,
  loadingHostel,
  hostelError,
  onNavigate,
}: StudentDashboardProps) {
  return (
    <div className="space-y-8">
      {/* Header & Hostel Summary */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#DCEEFF]/45 dark:bg-[#0D1838] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Verified Resident · Room {profile.room || 'Not set'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4D] dark:text-white">
              Welcome, {profile.name}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="self-start sm:self-auto min-h-[44px] rounded-xl bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D] px-4 py-2 text-sm font-semibold hover:opacity-90 whitespace-nowrap"
          >
            Edit Profile
          </button>
        </div>

        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700/80">
          {loadingHostel ? (
            <div className="h-12 rounded-xl bg-white/60 dark:bg-slate-800/60 animate-pulse" />
          ) : hostelError ? (
            <p className="text-sm text-red-700 dark:text-red-400">{hostelError}</p>
          ) : hostel ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[#0B1F4D] dark:text-white">
                <Building2 className="w-4 h-4 shrink-0" />
                <span>{hostel.name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {hostel.city}
                  {hostel.address ? ` — ${hostel.address}` : ''}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Hostel ID: <span className="font-mono-tabular">{profile.hostelId}</span>
            </p>
          )}
          {hostel?.wardenNote && (
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Hostel Note: {hostel.wardenNote}
            </p>
          )}
        </div>
      </section>

      {/* Primary Spaces */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white">
          Your Hostel Workspace
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="sm:col-span-2 text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#DCEEFF]/45 dark:bg-[#0D1838] p-5 hover:border-[#0B1F4D] dark:hover:border-[#DCEEFF] transition-colors space-y-1.5 min-h-[44px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-display font-bold text-[#0B1F4D] dark:text-white">
                <Search className="w-4 h-4" />
                Browse Hostels & PGs · My Bookings
              </span>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Active
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Search approved hostels and PGs, compare rent and available beds, and track
              your booking requests.
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 hover:border-[#0B1F4D] dark:hover:border-[#DCEEFF] transition-colors space-y-1.5 min-h-[44px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-display font-bold text-[#0B1F4D] dark:text-white">
                <MessageSquare className="w-4 h-4" />
                Hostel Groups
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Coming soon</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Announcements, Mess, Sports, and Floor spaces for your hostel.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('complaints')}
            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 hover:border-[#0B1F4D] dark:hover:border-[#DCEEFF] transition-colors space-y-1.5 min-h-[44px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-display font-bold text-[#0B1F4D] dark:text-white">
                <ClipboardList className="w-4 h-4" />
                Complaint Centre
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Coming soon</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Preview maintenance complaint layout and 4-step tracking timeline.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('safespace')}
            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 hover:border-[#0B1F4D] dark:hover:border-[#DCEEFF] transition-colors space-y-1.5 min-h-[44px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-display font-bold text-[#0B1F4D] dark:text-white">
                <ShieldAlert className="w-4 h-4" />
                SafeSpace
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Coming soon</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Learn how confidential reports protect you from hostel staff retaliation.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#DCEEFF]/40 dark:bg-[#0D1838] p-5 hover:border-[#0B1F4D] dark:hover:border-[#DCEEFF] transition-colors space-y-1.5 min-h-[44px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-display font-bold text-[#0B1F4D] dark:text-white">
                <PhoneCall className="w-4 h-4" />
                Emergency Contacts
              </span>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Active
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              One-tap calling to 112, Women Helpline 181, Anti-Ragging, and Tele-MANAS.
            </p>
          </button>
        </div>
      </section>

      <FutureFeaturesGrid />
    </div>
  );
}
