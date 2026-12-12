import React from 'react';
import {
  Bell,
  Building2,
  ClipboardList,
  Clock,
  Compass,
  Home,
  LogIn,
  MessageSquare,
  PhoneCall,
  Search,
  UserCircle2,
  Utensils,
} from 'lucide-react';
import { AppRoute, UserProfile } from '../types';
import { BrandMark } from './BrandMark';

interface NavItem {
  id: AppRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  isAuthenticated: boolean;
  profile: UserProfile | null;
  hostelName?: string;
  children: React.ReactNode;
}

export function AppShell({
  currentRoute,
  onNavigate,
  isAuthenticated,
  profile,
  hostelName,
  children,
}: AppShellProps) {
  const isApprovedAdmin = profile?.role === 'admin' && profile.status === 'approved';
  const isApprovedManager = profile?.role === 'manager' && profile.status === 'approved';
  const isApprovedStudent =
    profile?.role === 'student' && profile.status === 'approved' && Boolean(profile.hostelId);
  const isUnassignedStudent =
    profile?.role === 'student' && !profile.hostelId && profile.status !== 'rejected';
  const hasFullAccess = isApprovedAdmin || isApprovedManager || isApprovedStudent;

  const navItems: NavItem[] = React.useMemo(() => {
    if (!isAuthenticated || !profile) {
      return [
        { id: 'welcome', label: 'Welcome', shortLabel: 'Home', icon: Home },
        { id: 'student-auth', label: 'Student Login', shortLabel: 'Student', icon: LogIn },
        { id: 'manager-auth', label: 'Manager Login', shortLabel: 'Manager', icon: Building2 },
        { id: 'emergency', label: 'Emergency Helplines', shortLabel: 'Emergency', icon: PhoneCall },
      ];
    }

    if (isUnassignedStudent) {
      return [
        { id: 'discovery', label: 'Select Hostel', shortLabel: 'Discover', icon: Compass },
        { id: 'marketplace', label: 'Bookings & Browse', shortLabel: 'Bookings', icon: Search },
        { id: 'emergency', label: 'Emergency Helplines', shortLabel: 'Emergency', icon: PhoneCall },
        { id: 'profile', label: 'My Profile', shortLabel: 'Profile', icon: UserCircle2 },
      ];
    }

    if (!hasFullAccess) {
      const limited: NavItem[] = [
        { id: 'waiting', label: 'Approval Status', shortLabel: 'Status', icon: Clock },
      ];
      if (profile.role === 'student') {
        limited.push({
          id: 'marketplace',
          label: 'Hostels & Bookings',
          shortLabel: 'Explore',
          icon: Search,
        });
      }
      limited.push(
        { id: 'emergency', label: 'Emergency Helplines', shortLabel: 'Emergency', icon: PhoneCall },
        { id: 'profile', label: 'My Profile', shortLabel: 'Profile', icon: UserCircle2 }
      );
      return limited;
    }

    if (isApprovedStudent) {
      return [
        { id: 'dashboard', label: 'Overview', shortLabel: 'Overview', icon: Home },
        { id: 'notices', label: 'Notice Board', shortLabel: 'Notices', icon: Bell },
        { id: 'complaints', label: 'Complaints', shortLabel: 'Complaints', icon: ClipboardList },
        { id: 'community', label: 'Community', shortLabel: 'Community', icon: MessageSquare },
        { id: 'mess', label: 'Mess & Food', shortLabel: 'Mess', icon: Utensils },
        { id: 'marketplace', label: 'Hostel Directory', shortLabel: 'Explore', icon: Search },
        { id: 'emergency', label: 'Emergency Helplines', shortLabel: 'Emergency', icon: PhoneCall },
        { id: 'profile', label: 'My Profile', shortLabel: 'Profile', icon: UserCircle2 },
      ];
    }

    const staffItems: NavItem[] = [
      {
        id: 'dashboard',
        label: isApprovedAdmin ? 'Admin Console' : 'Manager Desk',
        shortLabel: 'Console',
        icon: Building2,
      },
      ...(isApprovedAdmin
        ? [
            {
              id: 'marketplace' as AppRoute,
              label: 'Student Directory View',
              shortLabel: 'Directory',
              icon: Search,
            },
          ]
        : []),
      { id: 'emergency', label: 'Emergency Helplines', shortLabel: 'Emergency', icon: PhoneCall },
      { id: 'profile', label: 'Profile & Settings', shortLabel: 'Profile', icon: UserCircle2 },
    ];

    return staffItems;
  }, [
    isAuthenticated,
    profile,
    isUnassignedStudent,
    hasFullAccess,
    isApprovedStudent,
    isApprovedAdmin,
  ]);

  // Mobile bottom nav fits up to 5 clean thumb targets; Profile & Emergency sit in mobile top bar
  const mobileBottomItems = React.useMemo(() => {
    if (navItems.length <= 5) return navItems;
    return navItems
      .filter((item) => item.id !== 'emergency' && item.id !== 'profile' && item.id !== 'marketplace')
      .slice(0, 5);
  }, [navItems]);

  const roleSummary = profile
    ? `${profile.role.charAt(0).toUpperCase() + profile.role.slice(1)} · ${
        profile.status.charAt(0).toUpperCase() + profile.status.slice(1)
      }`
    : 'Guest';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-[#060E24] dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0A1430]">
        <div className="px-5 py-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
          <BrandMark className="w-9 h-9 shrink-0 shadow-sm rounded-xl" />
          <div className="min-w-0">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap block">
              HostelMate AI
            </span>
            {hostelName && (
              <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 truncate block">
                {hostelName}
              </span>
            )}
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-left whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-sm shadow-indigo-500/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800">
          {isAuthenticated && profile ? (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full text-left rounded-xl p-2.5 bg-slate-50 dark:bg-slate-900/60 hover:bg-indigo-50/70 dark:hover:bg-slate-800/70 transition-colors border border-slate-200/70 dark:border-slate-800"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {profile.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {roleSummary}
              </div>
              {hostelName && (
                <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400 truncate mt-0.5">
                  {hostelName}
                </div>
              )}
            </button>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 px-2 leading-relaxed">
              National emergency helplines are accessible anytime without signing in.
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar (56px compact header) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 dark:bg-[#060E24]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              onNavigate(
                !isAuthenticated || !profile
                  ? 'welcome'
                  : isUnassignedStudent
                    ? 'discovery'
                    : hasFullAccess
                      ? 'dashboard'
                      : 'waiting'
              )
            }
            className="flex items-center gap-2.5 min-h-[44px] min-w-0"
          >
            <BrandMark className="w-8 h-8 shrink-0" />
            <div className="text-left min-w-0">
              <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap block">
                HostelMate AI
              </span>
              {hostelName && (
                <span className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400 truncate block max-w-[140px]">
                  {hostelName}
                </span>
              )}
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                currentRoute === 'emergency'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:text-indigo-300'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>SOS</span>
            </button>

            {isAuthenticated && profile && (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                aria-label="Open Profile"
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  currentRoute === 'profile'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <UserCircle2 className="w-4 h-4" />
                <span className="hidden sm:inline">Profile</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-6 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0A1430]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800"
      >
        <div
          className="grid h-full max-w-lg mx-auto"
          style={{ gridTemplateColumns: `repeat(${mobileBottomItems.length}, minmax(0, 1fr))` }}
        >
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-tight mt-1 truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
