import React, { useEffect, useState } from 'react';
import { sendEmailVerification, signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Lock,
  LogOut,
  MailCheck,
  MailWarning,
  Moon,
  RefreshCw,
  Save,
  Sun,
} from 'lucide-react';
import { auth, getReadableErrorMessage } from '../firebase';
import { updateOwnProfile } from '../services/hostelService';
import { fetchStudentTickets, formatTimestamp } from '../services/workspaceService';
import { AppRoute, BLUEPRINT_LIMITS, UnifiedTicket, UserProfile } from '../types';

interface ProfileSettingsScreenProps {
  firebaseUser: User;
  profile: UserProfile;
  hostelName?: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onProfileUpdated: () => Promise<void>;
  onNavigate?: (route: AppRoute) => void;
}

export function ProfileSettingsScreen({
  firebaseUser,
  profile,
  hostelName,
  darkMode,
  onToggleDarkMode,
  onProfileUpdated,
  onNavigate,
}: ProfileSettingsScreenProps) {
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [room, setRoom] = useState(profile.room);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [tickets, setTickets] = useState<UnifiedTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setPhone(profile.phone);
    setRoom(profile.room);
  }, [profile]);

  useEffect(() => {
    if (profile.role !== 'student' || profile.status !== 'approved' || !profile.hostelId) {
      setTickets([]);
      return;
    }
    let cancelled = false;
    setLoadingTickets(true);
    fetchStudentTickets(profile.hostelId, profile.uid)
      .then((list) => {
        if (!cancelled) setTickets(list);
      })
      .catch(() => {
        if (!cancelled) setTickets([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingTickets(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profile.hostelId, profile.role, profile.status, profile.uid]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await updateOwnProfile(profile.uid, { name, phone, room });
      await onProfileUpdated();
      setNotice('Profile saved.');
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    setNotice('');
    setVerifying(true);
    try {
      await sendEmailVerification(firebaseUser);
      setNotice('Verification email sent. Check your inbox.');
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleReloadVerification = async () => {
    setError('');
    setNotice('');
    setVerifying(true);
    try {
      await firebaseUser.reload();
      await onProfileUpdated();
      setNotice(
        auth.currentUser?.emailVerified
          ? 'Email verified.'
          : 'Email is still unverified. Click the link in your inbox first.'
      );
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          Account & Preferences
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          My Profile & Settings
        </h1>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/40 p-3.5 flex items-start gap-2.5 text-sm text-teal-800 dark:text-teal-300">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Read-Only Role / Hostel / Status */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Access Summary
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Role</div>
            <div className="font-semibold capitalize text-slate-900 dark:text-white mt-0.5">
              {profile.role}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Approval Status</div>
            <div className="font-semibold capitalize text-slate-900 dark:text-white mt-0.5">
              {profile.status}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Assigned Hostel</div>
            <div className="font-semibold text-indigo-700 dark:text-indigo-300 mt-0.5">
              {hostelName || profile.hostelId || 'Not assigned yet'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Email</div>
            <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
              {profile.email}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            {firebaseUser.emailVerified ? (
              <>
                <MailCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span className="font-medium text-teal-700 dark:text-teal-300">
                  Email verified
                </span>
              </>
            ) : (
              <>
                <MailWarning className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="font-medium text-amber-700 dark:text-amber-300">
                  Email not verified yet
                </span>
              </>
            )}
          </div>

          {!firebaseUser.emailVerified && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={verifying}
                onClick={handleResendVerification}
                className="min-h-[38px] rounded-lg bg-indigo-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60"
              >
                Resend Verification
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={handleReloadVerification}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Editable Profile Fields */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Personal Details
        </h2>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" htmlFor="prof-name">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              minLength={BLUEPRINT_LIMITS.USER_NAME_MIN}
              maxLength={BLUEPRINT_LIMITS.USER_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="prof-phone">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="+91 98XXXXXXXX"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="prof-room">
                Room Number
              </label>
              <input
                id="prof-room"
                type="text"
                maxLength={BLUEPRINT_LIMITS.ROOM_MAX}
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. C-112"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-6 py-2.5 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Changes</span>
          </button>
        </form>
      </section>

      {/* Student Complaint & Safeguarding History */}
      {profile.role === 'student' && profile.status === 'approved' && profile.hostelId && (
        <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <span>My Complaint & Report History</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track all active and resolved issues filed in {hostelName || 'your hostel'}.
              </p>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('complaints')}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-3.5 py-1.5 text-xs font-semibold hover:bg-indigo-100"
              >
                <span>Open Helpdesk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {loadingTickets ? (
            <div className="space-y-2.5">
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              You have not filed any complaints or reports yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {tickets.map((t) => (
                <div
                  key={`${t.source}-${t.id}`}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-tabular font-semibold text-indigo-600 dark:text-indigo-400">
                        {t.trackingId}
                      </span>
                      <span>·</span>
                      <span>{t.category}</span>
                      {t.source === 'safereport' && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                            <Lock className="w-3 h-3" />
                            <span>Protected</span>
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {t.title}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 text-xs shrink-0">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {t.status}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatTimestamp(t.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Appearance & Session */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Appearance & Session
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Dark Mode
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Switch between crisp slate-white and low-glare navy surfaces.
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Sign Out
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Signed in as {profile.email}
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-2 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    </div>
  );
}
