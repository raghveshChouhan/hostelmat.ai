import { useState } from 'react';
import { sendEmailVerification, signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  LogOut,
  MailWarning,
  PhoneCall,
  RefreshCw,
  ShieldX,
  UserCircle2,
} from 'lucide-react';
import { auth, getReadableErrorMessage } from '../firebase';
import { AppRoute, UserProfile } from '../types';

interface WaitingScreenProps {
  firebaseUser: User;
  profile: UserProfile;
  hostelName?: string;
  onRefreshProfile: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function WaitingScreen({
  firebaseUser,
  profile,
  hostelName,
  onRefreshProfile,
  onNavigate,
}: WaitingScreenProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const isRejected = profile.status === 'rejected';
  const isUnassignedManagerOrAdminCandidate =
    !profile.hostelId && profile.role !== 'admin';

  const handleResendVerification = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await sendEmailVerification(firebaseUser);
      setMessage('Verification email sent. Check your inbox and click the link.');
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await firebaseUser.reload();
      await onRefreshProfile();
      setMessage('Account status refreshed.');
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isRejected
                ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                : 'bg-indigo-50 text-indigo-600 dark:bg-slate-800 dark:text-indigo-400'
            }`}
          >
            {isRejected ? <ShieldX className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {profile.role.charAt(0).toUpperCase() + profile.role.slice(1)} ·{' '}
              {profile.status.charAt(0).toUpperCase() + profile.status.slice(1)}
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {isRejected
                ? 'Access Denied'
                : !profile.hostelId && profile.role === 'student'
                  ? 'Select Your Hostel'
                  : isUnassignedManagerOrAdminCandidate
                    ? 'Waiting for Administrator Assignment'
                    : 'Waiting for Hostel Approval'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isRejected
                ? `Your residency request${hostelName ? ` for ${hostelName}` : ''} was declined by the hostel manager. You can browse other approved properties or use national emergency numbers.`
                : !profile.hostelId && profile.role === 'student'
                  ? 'Pick an approved hostel or PG from the discovery screen to enter your dedicated hostel workspace.'
                  : isUnassignedManagerOrAdminCandidate
                    ? 'Your account does not have an assigned hostel yet. Ask your Platform Administrator to assign your manager role.'
                    : `Your account is registered for ${hostelName || profile.hostelId} and is currently pending approval from the hostel manager. Until approved, you can browse hostels, view your profile, and call emergency numbers.`}
            </p>
          </div>
        </div>

        {/* Email verification notice */}
        {!firebaseUser.emailVerified && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
              <MailWarning className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Verify your email address</p>
                <p className="text-xs sm:text-sm mt-0.5 opacity-90">
                  We sent a verification link to {profile.email}. Please verify your email
                  so your hostel manager can confirm your identity.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleResendVerification}
              className="min-h-[40px] inline-flex items-center justify-center rounded-xl bg-amber-900 text-white dark:bg-amber-200 dark:text-amber-950 px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-60"
            >
              Resend Verification Email
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/40 p-3.5 flex items-start gap-2.5 text-sm text-teal-800 dark:text-teal-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-1">
          {profile.role === 'student' && (
            <button
              type="button"
              onClick={() => onNavigate(!profile.hostelId ? 'discovery' : 'marketplace')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-indigo-700"
            >
              <Building2 className="w-4 h-4" />
              <span>{!profile.hostelId ? 'Select Your Hostel' : 'Browse Hostels & PGs'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleRefresh}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            <span>Check Status Again</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <UserCircle2 className="w-4 h-4" />
            <span>View Profile</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-50 text-teal-800 dark:bg-slate-800 dark:text-teal-300 px-5 py-2.5 text-sm font-semibold hover:bg-teal-100"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Emergency Numbers</span>
          </button>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
