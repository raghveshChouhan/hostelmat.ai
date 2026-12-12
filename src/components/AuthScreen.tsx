import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MailCheck,
  ShieldAlert,
} from 'lucide-react';
import { auth, getReadableErrorMessage, googleProvider } from '../firebase';
import {
  createInitialUserProfile,
  fetchHostelDirectory,
} from '../services/hostelService';
import { AppRoute, BLUEPRINT_LIMITS, HostelDirectoryEntry } from '../types';

type AuthMode = 'signin' | 'register' | 'reset';

interface AuthScreenProps {
  portal: 'student' | 'manager';
  firebaseUser: User | null;
  needsProfileCompletion: boolean;
  onProfileCreated: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function AuthScreen({
  portal,
  firebaseUser,
  needsProfileCompletion,
  onProfileCreated,
  onNavigate,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [room, setRoom] = useState('');
  const [hostelId, setHostelId] = useState('');

  const [hostels, setHostels] = useState<HostelDirectoryEntry[]>([]);
  const [loadingHostels, setLoadingHostels] = useState(portal === 'student');
  const [hostelLoadError, setHostelLoadError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (firebaseUser) {
      setName((prev) => prev || firebaseUser.displayName || '');
      setEmail((prev) => prev || firebaseUser.email || '');
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (portal !== 'student') {
      setLoadingHostels(false);
      return;
    }
    let cancelled = false;
    setLoadingHostels(true);
    setHostelLoadError('');
    fetchHostelDirectory()
      .then((list) => {
        if (cancelled) return;
        setHostels(list);
      })
      .catch((err) => {
        if (cancelled) return;
        setHostelLoadError(getReadableErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingHostels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [portal]);

  const handleGoogleAuth = async () => {
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking if email verification throttling occurs; user can resend later
      }
      await createInitialUserProfile({
        uid: cred.user.uid,
        name: name.trim(),
        email: cred.user.email || email.trim(),
        phone: phone.trim(),
        room: portal === 'student' ? room.trim() : '',
        hostelId: portal === 'student' ? hostelId : '',
        role: portal === 'manager' ? 'manager' : 'student',
      });
      await onProfileCreated();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your registered email address to receive a password reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('Password reset link sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError('');
    setNotice('');

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      await createInitialUserProfile({
        uid: firebaseUser.uid,
        name: name.trim(),
        email: firebaseUser.email || email.trim(),
        phone: phone.trim(),
        room: portal === 'student' ? room.trim() : '',
        hostelId: portal === 'student' ? hostelId : '',
        role: portal === 'manager' ? 'manager' : 'student',
      });
      await onProfileCreated();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';

  if (firebaseUser && needsProfileCompletion) {
    return (
      <div className="max-w-lg mx-auto space-y-6">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {portal === 'manager' ? 'Manager / Staff Account' : 'Student Registration'} · Step 2 of 2
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Complete your profile
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {portal === 'manager'
                ? 'Create your property owner / manager profile to submit hostels or PGs for admin review and manage bookings.'
                : 'Choose an approved hostel now if you already reside there, or discover hostels after signing in.'}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCompleteProfile} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="complete-name">
                Full Name
              </label>
              <input
                id="complete-name"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.USER_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="Enter your full name"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1.5" htmlFor="complete-phone">
                  Phone Number
                </label>
                <input
                  id="complete-phone"
                  type="tel"
                  maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputClass}
                  placeholder="+91 98XXXXXXXX"
                />
              </div>

              {portal === 'student' && (
                <div>
                  <label className="block text-sm font-medium mb-1.5" htmlFor="complete-room">
                    Room Number
                  </label>
                  <input
                    id="complete-room"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.ROOM_MAX}
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. B-204"
                  />
                </div>
              )}
            </div>

            {portal === 'student' && (
              <div>
                <label className="block text-sm font-medium mb-1.5" htmlFor="complete-hostel">
                  Select Hostel (Optional now — or pick in Hostel Discovery)
                </label>
                {loadingHostels ? (
                  <div className="min-h-[44px] flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading hostels...</span>
                  </div>
                ) : hostelLoadError ? (
                  <p className="text-sm text-red-700 dark:text-red-400">{hostelLoadError}</p>
                ) : hostels.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300 rounded-xl bg-indigo-50/70 dark:bg-slate-800/70 p-3">
                    No hostels are listed in the directory yet. You can still finish
                    registration now.
                  </p>
                ) : (
                  <select
                    id="complete-hostel"
                    value={hostelId}
                    onChange={(e) => setHostelId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Discover & Select Hostel After Login</option>
                    {hostels.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.propertyType}) — {h.city}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-3 text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save and Continue</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isManagerPortal = portal === 'manager';

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <button
        type="button"
        onClick={() => onNavigate('welcome')}
        className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Welcome</span>
      </button>

      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0D1838] shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {isManagerPortal ? 'Property Owner, Manager & Admin Portal' : 'Student Portal'}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {isManagerPortal
              ? mode === 'register'
                ? 'Manager / Owner Registration'
                : mode === 'reset'
                  ? 'Reset Password'
                  : 'Manager & Admin Sign In'
              : mode === 'register'
                ? 'Student Registration'
                : mode === 'reset'
                  ? 'Reset Password'
                  : 'Student Sign In'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isManagerPortal
              ? 'Register or sign in to submit hostels/PGs for admin approval, manage rooms and bed availability, and confirm student bookings.'
              : 'Sign in or register to discover approved hostels & PGs, select your residence, and access your hostel dashboard.'}
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
              setNotice('');
            }}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'signin'
                ? 'bg-white dark:bg-indigo-600 text-indigo-700 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setNotice('');
            }}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'register'
                ? 'bg-white dark:bg-indigo-600 text-indigo-700 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('reset');
              setError('');
              setNotice('');
            }}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'reset'
                ? 'bg-white dark:bg-indigo-600 text-indigo-700 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Reset
          </button>
        </div>

        {isManagerPortal && (
          <div className="rounded-xl border border-indigo-200/70 dark:border-slate-700 bg-indigo-50/70 dark:bg-slate-900/70 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-indigo-950 dark:text-slate-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
            <span>
              Newly registered managers can submit properties for review. Listings remain
              hidden from students until approved by a Platform Administrator.
            </span>
          </div>
        )}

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

        {mode === 'signin' && (
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="login-email">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="you@university.edu"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                placeholder="Enter your password"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-3 text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Sign In</span>
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="reg-name">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.USER_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="Aarav Sharma"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="reg-email">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="you@university.edu"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="reg-password">
                Password (min 6 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                placeholder="Create a strong password"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1.5" htmlFor="reg-phone">
                  Phone Number
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputClass}
                  placeholder="+91 98XXXXXXXX"
                />
              </div>

              {!isManagerPortal && (
                <div>
                  <label className="block text-sm font-medium mb-1.5" htmlFor="reg-room">
                    Room Number (Optional)
                  </label>
                  <input
                    id="reg-room"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.ROOM_MAX}
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. A-102"
                  />
                </div>
              )}
            </div>

            {!isManagerPortal && (
              <div>
                <label className="block text-sm font-medium mb-1.5" htmlFor="reg-hostel">
                  Choose Hostel (Optional now — or pick in Hostel Discovery)
                </label>
                {loadingHostels ? (
                  <div className="min-h-[44px] flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading hostel directory...</span>
                  </div>
                ) : hostelLoadError ? (
                  <p className="text-sm text-red-700 dark:text-red-400">{hostelLoadError}</p>
                ) : hostels.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300 rounded-xl bg-indigo-50/70 dark:bg-slate-800/70 p-3">
                    No hostels exist in the directory yet. You may still register an
                    account now.
                  </p>
                ) : (
                  <select
                    id="reg-hostel"
                    value={hostelId}
                    onChange={(e) => setHostelId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Discover & Select Hostel After Login</option>
                    {hostels.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.propertyType}) — {h.city}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <MailCheck className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>A verification email will be sent automatically after signup.</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-3 text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Create Account</span>
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="reset-email">
                Registered Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="you@university.edu"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-3 text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Send Password Reset Link</span>
            </button>
          </form>
        )}

        {mode !== 'reset' && (
          <div className="space-y-4">
            <div className="relative flex items-center">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="mx-3 text-xs text-slate-500 dark:text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleAuth}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] text-slate-900 dark:text-white px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
            >
              <span>Continue with Google</span>
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <button
            type="button"
            onClick={() => onNavigate(isManagerPortal ? 'student-auth' : 'manager-auth')}
            className="min-h-[36px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            {isManagerPortal ? 'Switch to Student Portal' : 'Are you a Hostel Manager?'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="min-h-[36px] font-medium hover:underline"
          >
            Emergency Helplines
          </button>
        </div>
      </div>
    </div>
  );
}
