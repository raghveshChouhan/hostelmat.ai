/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2, WifiOff } from 'lucide-react';
import { auth, getReadableErrorMessage, testConnection } from './firebase';
import {
  fetchHostelDetails,
  fetchHostelDirectory,
  fetchUserProfile,
} from './services/hostelService';
import { AppRoute, Hostel, UserProfile } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { WelcomeScreen } from './components/WelcomeScreen';
import { AuthScreen } from './components/AuthScreen';
import { WaitingScreen } from './components/WaitingScreen';
import { HostelDiscoveryScreen } from './components/HostelDiscoveryScreen';
import {
  StudentHostelWorkspace,
  WorkspaceSection,
} from './components/StudentHostelWorkspace';
import { ManagerDashboard } from './components/ManagerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { SafeSpaceScreen } from './components/SafeSpaceScreen';
import { EmergencyContactsScreen } from './components/EmergencyContactsScreen';
import { ProfileSettingsScreen } from './components/ProfileSettingsScreen';
import { StudentMarketplaceScreen } from './components/StudentMarketplaceScreen';

function HostelMateApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [hostel, setHostel] = useState<Hostel | null>(null);
  const [hostelNameFallback, setHostelNameFallback] = useState('');
  const [loadingHostel, setLoadingHostel] = useState(false);
  const [hostelError, setHostelError] = useState('');

  const [route, setRoute] = useState<AppRoute>('welcome');
  const [authPortal, setAuthPortal] = useState<'student' | 'manager'>('student');
  const [offlineBanner, setOfflineBanner] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hostelmate-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('hostelmate-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    testConnection().then((res) => {
      if (res.offline) setOfflineBanner(true);
    });
  }, []);

  const loadUserAndHostel = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setHostel(null);
      setHostelNameFallback('');
      setProfileError('');
      setHostelError('');
      return;
    }

    setLoadingProfile(true);
    setProfileError('');
    try {
      const userDoc = await fetchUserProfile(user.uid);
      setProfile(userDoc);

      if (!userDoc) {
        setHostel(null);
        setHostelNameFallback('');
        return;
      }

      if (userDoc.hostelId) {
        fetchHostelDirectory()
          .then((dir) => {
            const match = dir.find((d) => d.id === userDoc.hostelId);
            if (match) setHostelNameFallback(`${match.name} (${match.city})`);
          })
          .catch(() => {});

        if (userDoc.status === 'approved') {
          setLoadingHostel(true);
          setHostelError('');
          try {
            const h = await fetchHostelDetails(userDoc.hostelId);
            setHostel(h);
          } catch (err) {
            setHostelError(getReadableErrorMessage(err));
          } finally {
            setLoadingHostel(false);
          }
        } else {
          setHostel(null);
        }
      } else {
        setHostel(null);
        setHostelNameFallback('');
      }
    } catch (err) {
      setProfileError(getReadableErrorMessage(err));
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await loadUserAndHostel(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserAndHostel]);

  const isApprovedAdmin = profile?.role === 'admin' && profile.status === 'approved';
  const isApprovedManager = profile?.role === 'manager' && profile.status === 'approved';
  const isApprovedStudent =
    profile?.role === 'student' && profile.status === 'approved' && Boolean(profile.hostelId);
  const isUnassignedStudent =
    profile?.role === 'student' && !profile.hostelId && profile.status !== 'rejected';
  const hasFullAccess = isApprovedAdmin || isApprovedManager || isApprovedStudent;

  // Enforce strict route guard matching Firestore permissions
  useEffect(() => {
    if (!authReady || loadingProfile) return;

    if (!firebaseUser) {
      if (
        route !== 'welcome' &&
        route !== 'student-auth' &&
        route !== 'manager-auth' &&
        route !== 'emergency'
      ) {
        setRoute('welcome');
      }
      return;
    }

    if (!profile) {
      setRoute(authPortal === 'manager' ? 'manager-auth' : 'student-auth');
      return;
    }

    if (isUnassignedStudent) {
      if (
        route !== 'discovery' &&
        route !== 'marketplace' &&
        route !== 'waiting' &&
        route !== 'profile' &&
        route !== 'emergency'
      ) {
        setRoute('discovery');
      }
      return;
    }

    if (!hasFullAccess) {
      const canViewMarketplace = profile.role === 'student' && route === 'marketplace';
      if (
        route !== 'waiting' &&
        route !== 'profile' &&
        route !== 'emergency' &&
        !canViewMarketplace
      ) {
        setRoute('waiting');
      }
      return;
    }

    if (
      route === 'welcome' ||
      route === 'student-auth' ||
      route === 'manager-auth' ||
      route === 'waiting' ||
      route === 'discovery'
    ) {
      setRoute('dashboard');
    }
  }, [
    authReady,
    loadingProfile,
    firebaseUser,
    profile,
    isUnassignedStudent,
    hasFullAccess,
    route,
    authPortal,
  ]);

  const handleNavigate = (nextRoute: AppRoute) => {
    if (nextRoute === 'student-auth') setAuthPortal('student');
    if (nextRoute === 'manager-auth') setAuthPortal('manager');

    if (!firebaseUser || !profile) {
      if (
        nextRoute === 'welcome' ||
        nextRoute === 'student-auth' ||
        nextRoute === 'manager-auth' ||
        nextRoute === 'emergency'
      ) {
        setRoute(nextRoute);
      }
      return;
    }

    if (isUnassignedStudent) {
      if (
        nextRoute === 'discovery' ||
        nextRoute === 'marketplace' ||
        nextRoute === 'waiting' ||
        nextRoute === 'profile' ||
        nextRoute === 'emergency'
      ) {
        setRoute(nextRoute);
      } else {
        setRoute('discovery');
      }
      return;
    }

    if (!hasFullAccess) {
      if (
        nextRoute === 'waiting' ||
        nextRoute === 'profile' ||
        nextRoute === 'emergency' ||
        (profile.role === 'student' && nextRoute === 'marketplace')
      ) {
        setRoute(nextRoute);
      } else {
        setRoute('waiting');
      }
      return;
    }

    setRoute(nextRoute);
  };

  const renderContent = () => {
    if (!authReady || (firebaseUser && loadingProfile && !profile)) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="text-sm font-medium">Loading HostelMate AI...</p>
        </div>
      );
    }

    if (profileError) {
      return (
        <div className="max-w-lg mx-auto rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-6 space-y-3 text-sm text-red-800 dark:text-red-300">
          <p className="font-semibold">Unable to load your profile</p>
          <p>{profileError}</p>
          <button
            type="button"
            onClick={() => loadUserAndHostel(firebaseUser)}
            className="min-h-[44px] rounded-xl bg-indigo-600 text-white px-4 py-2 text-xs font-semibold"
          >
            Try Again
          </button>
        </div>
      );
    }

    if (route === 'emergency') {
      return (
        <EmergencyContactsScreen
          isSignedIn={Boolean(firebaseUser)}
          onBack={() => handleNavigate('welcome')}
        />
      );
    }

    if (!firebaseUser) {
      if (route === 'student-auth') {
        return (
          <AuthScreen
            portal="student"
            firebaseUser={null}
            needsProfileCompletion={false}
            onProfileCreated={() => loadUserAndHostel(auth.currentUser)}
            onNavigate={handleNavigate}
          />
        );
      }
      if (route === 'manager-auth') {
        return (
          <AuthScreen
            portal="manager"
            firebaseUser={null}
            needsProfileCompletion={false}
            onProfileCreated={() => loadUserAndHostel(auth.currentUser)}
            onNavigate={handleNavigate}
          />
        );
      }
      return <WelcomeScreen onNavigate={handleNavigate} />;
    }

    if (!profile) {
      return (
        <AuthScreen
          portal={authPortal}
          firebaseUser={firebaseUser}
          needsProfileCompletion={true}
          onProfileCreated={() => loadUserAndHostel(auth.currentUser)}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'profile') {
      return (
        <ProfileSettingsScreen
          firebaseUser={firebaseUser}
          profile={profile}
          hostelName={hostel?.name || hostelNameFallback}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onProfileUpdated={() => loadUserAndHostel(auth.currentUser)}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'marketplace' && (profile.role === 'student' || isApprovedAdmin)) {
      return <StudentMarketplaceScreen profile={profile} />;
    }

    if (isUnassignedStudent) {
      if (route === 'waiting') {
        return (
          <WaitingScreen
            firebaseUser={firebaseUser}
            profile={profile}
            hostelName={hostelNameFallback}
            onRefreshProfile={() => loadUserAndHostel(auth.currentUser)}
            onNavigate={handleNavigate}
          />
        );
      }
      return (
        <HostelDiscoveryScreen
          profile={profile}
          onHostelSelected={async () => {
            await loadUserAndHostel(auth.currentUser);
            setRoute('dashboard');
          }}
        />
      );
    }

    if (!hasFullAccess || route === 'waiting') {
      return (
        <WaitingScreen
          firebaseUser={firebaseUser}
          profile={profile}
          hostelName={hostelNameFallback}
          onRefreshProfile={() => loadUserAndHostel(auth.currentUser)}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'safespace') {
      return (
        <SafeSpaceScreen
          onNavigate={handleNavigate}
          canSubmitSafeReport={isApprovedStudent}
        />
      );
    }

    if (isApprovedAdmin) {
      return (
        <AdminDashboard
          currentAdminUid={profile.uid}
          currentAdminName={profile.name}
        />
      );
    }

    if (isApprovedManager) {
      return (
        <ManagerDashboard
          profile={profile}
          hostel={hostel}
          loadingHostel={loadingHostel}
          onNavigate={handleNavigate}
        />
      );
    }

    const sectionMap: Partial<Record<AppRoute, WorkspaceSection>> = {
      dashboard: 'overview',
      notices: 'notices',
      complaints: 'complaints',
      community: 'community',
      mess: 'mess',
    };
    const activeSection: WorkspaceSection = sectionMap[route] || 'overview';

    return (
      <StudentHostelWorkspace
        profile={profile}
        hostel={hostel}
        loadingHostel={loadingHostel}
        hostelError={hostelError}
        section={activeSection}
        onNavigate={handleNavigate}
      />
    );
  };

  return (
    <AppShell
      currentRoute={route}
      onNavigate={handleNavigate}
      isAuthenticated={Boolean(firebaseUser && profile)}
      profile={profile}
      hostelName={hostel?.name || hostelNameFallback}
    >
      {offlineBanner && (
        <div className="mb-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex items-center gap-2.5 text-sm text-amber-900 dark:text-amber-200">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            Unable to reach Cloud Firestore. Check your connection or Firebase
            configuration.
          </span>
        </div>
      )}
      {renderContent()}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HostelMateApp />
    </ErrorBoundary>
  );
}
