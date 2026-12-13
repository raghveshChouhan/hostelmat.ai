import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Building2,
  CheckCircle2,
  ClipboardList,
  Database,
  Eye,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCog,
  Users,
  XCircle,
} from 'lucide-react';
import { getReadableErrorMessage } from '../firebase';
import {
  adminAssignManager,
  adminCreateHostel,
  adminFetchAllHostels,
  adminFetchAllUsers,
  adminRevokeManager,
} from '../services/hostelService';
import { adminModerateProperty } from '../services/propertyService';
import {
  checkFabHostelSampleExists,
  removeFabHostelSampleData,
  seedFabHostelSampleData,
} from '../services/seedService';
import {
  fetchManagerComplaints,
  fetchSafeguardingReports,
  fetchTicketMessages,
  formatTimestamp,
  saveHostelStaff,
  sendTicketMessage,
  updateSafeReportStatus,
} from '../services/workspaceService';
import {
  BLUEPRINT_LIMITS,
  COMPLAINT_STATUSES,
  ComplaintStatus,
  Hostel,
  HostelComplaint,
  PROPERTY_TYPES,
  PropertyStatus,
  PropertyType,
  SafeReport,
  TicketMessage,
  UserProfile,
} from '../types';

type AdminTab = 'moderation' | 'safeguarding' | 'hostels' | 'users' | 'sample';

type ModerationFilter =
  | 'pending'
  | 'changes_requested'
  | 'approved'
  | 'suspended'
  | 'rejected'
  | 'all';

function statusText(h: Hostel): string {
  if (h.status === 'approved' && h.isActive) return 'Approved & Live';
  if (h.status === 'changes_requested') return 'Corrections Requested';
  if (h.status === 'suspended') return 'Suspended';
  if (h.status === 'rejected') return 'Rejected';
  return 'Pending Review';
}

export function AdminDashboard({
  currentAdminUid,
  currentAdminName = 'Platform Admin',
}: {
  currentAdminUid: string;
  currentAdminName?: string;
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>('moderation');
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [safeReports, setSafeReports] = useState<SafeReport[]>([]);
  const [complaintStats, setComplaintStats] = useState<{
    total: number;
    open: number;
    byHostel: Record<string, number>;
  }>({ total: 0, open: 0, byHostel: {} });
  const [sampleExists, setSampleExists] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Property Review
  const [reviewFilter, setReviewFilter] = useState<ModerationFilter>('pending');
  const [expandedPropertyId, setExpandedPropertyId] = useState<string | null>(null);
  const [feedbackByProperty, setFeedbackByProperty] = useState<Record<string, string>>({});
  const [moderatingId, setModeratingId] = useState<string | null>(null);

  // Safeguarding Queue Controls
  const [safeStatusDraft, setSafeStatusDraft] = useState<Record<string, ComplaintStatus>>({});
  const [safeNotesDraft, setSafeNotesDraft] = useState<Record<string, string>>({});
  const [expandedSafeId, setExpandedSafeId] = useState<string | null>(null);
  const [safeMessages, setSafeMessages] = useState<Record<string, TicketMessage[]>>({});
  const [safeReplyDraft, setSafeReplyDraft] = useState<Record<string, string>>({});
  const [busySafeId, setBusySafeId] = useState<string | null>(null);

  // Create Hostel Form
  const [hostelName, setHostelName] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('Co-ed Hostel');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('10000');
  const [totalCapacity, setTotalCapacity] = useState('50');
  const [availableBeds, setAvailableBeds] = useState('50');
  const [wardenName, setWardenName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [wardenNote, setWardenNote] = useState('');
  const [selectedCreatorManagerId, setSelectedCreatorManagerId] = useState('');
  const [creating, setCreating] = useState(false);

  // Manager & Safeguarding Assignment
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHostelByUser, setSelectedHostelByUser] = useState<Record<string, string>>({});
  const [busyUserUid, setBusyUserUid] = useState<string | null>(null);
  const [seedingSample, setSeedingSample] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hList, uList, srList, hasSample] = await Promise.all([
        adminFetchAllHostels(),
        adminFetchAllUsers(),
        fetchSafeguardingReports({ isAdmin: true }),
        checkFabHostelSampleExists(),
      ]);
      setHostels(hList);
      setUsers(uList);
      setSafeReports(srList);
      setSampleExists(hasSample);

      setSelectedHostelByUser((prev) => {
        const next = { ...prev };
        for (const u of uList) {
          if (!next[u.uid]) {
            next[u.uid] = u.hostelId || (hList[0]?.id ?? '');
          }
        }
        return next;
      });

      // Aggregate operational complaints across active hostels (bounded cleanly)
      const activeHostelIds = hList.slice(0, 10).map((h) => h.id);
      const complaintArrays = await Promise.all(
        activeHostelIds.map((hid) =>
          fetchManagerComplaints(hid).catch(() => [] as HostelComplaint[])
        )
      );
      let total = 0;
      let open = 0;
      const byHostel: Record<string, number> = {};
      complaintArrays.forEach((arr, idx) => {
        const hid = activeHostelIds[idx];
        byHostel[hid] = arr.length;
        total += arr.length;
        open += arr.filter((c) => c.status !== 'Resolved').length;
      });
      setComplaintStats({ total, open, byHostel });
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleModerate = async (
    property: Hostel,
    action: 'approve' | 'reject' | 'request_corrections' | 'suspend' | 'reactivate'
  ) => {
    const feedback = (feedbackByProperty[property.id] || '').trim();
    if (action === 'request_corrections' && !feedback) {
      setError('Enter correction instructions before requesting changes.');
      return;
    }

    setError('');
    setNotice('');
    setModeratingId(property.id);
    try {
      await adminModerateProperty({ property, action, feedback });
      setNotice(`Property "${property.name}" updated (${action.replace('_', ' ')}).`);
      await loadAdminData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setModeratingId(null);
    }
  };

  const handleCreateHostel = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setCreating(true);
    try {
      const id = await adminCreateHostel({
        name: hostelName,
        propertyType,
        city,
        address,
        wardenName,
        wardenNote,
        contactNumber,
        monthlyRent: Number(monthlyRent || 0),
        totalCapacity: Number(totalCapacity || 0),
        availableBeds: Number(availableBeds || totalCapacity || 0),
        managerId: selectedCreatorManagerId,
      });
      setHostelName('');
      setCity('');
      setAddress('');
      setWardenName('');
      setContactNumber('');
      setWardenNote('');
      setSelectedCreatorManagerId('');
      setNotice(`Property "${hostelName.trim()}" created (${id}) and published.`);
      await loadAdminData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleAssignManager = async (targetUser: UserProfile) => {
    const targetHostelId = selectedHostelByUser[targetUser.uid];
    if (!targetHostelId) {
      setError('Create or select a hostel before assigning a manager.');
      return;
    }
    setError('');
    setNotice('');
    setBusyUserUid(targetUser.uid);
    try {
      const targetHostel = hostels.find((h) => h.id === targetHostelId);
      await adminAssignManager({
        user: targetUser,
        hostelId: targetHostelId,
        hostel: targetHostel,
        previousManagerUid: targetHostel?.managerId || undefined,
      });
      setNotice(
        `${targetUser.name} is now assigned manager for ${targetHostel?.name || targetHostelId}.`
      );
      await loadAdminData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleAuthorizeSafeguardingOfficer = async (targetUser: UserProfile) => {
    const targetHostelId = selectedHostelByUser[targetUser.uid] || targetUser.hostelId;
    if (!targetHostelId) {
      setError('Select a hostel first.');
      return;
    }
    setError('');
    setNotice('');
    setBusyUserUid(targetUser.uid);
    try {
      await saveHostelStaff({
        hostelId: targetHostelId,
        staffId: targetUser.uid,
        name: targetUser.name,
        role: 'Safeguarding Officer',
        phone: targetUser.phone || '',
        email: targetUser.email,
        shift: 'Authorized Safeguarding Officer',
        status: 'active',
        isSafeguardingAuthorized: true,
        linkedUid: targetUser.uid,
        canSetSafeguardingAuth: true,
      });
      setNotice(
        `${targetUser.name} authorized as Safeguarding Officer for ${hostels.find((h) => h.id === targetHostelId)?.name || targetHostelId}.`
      );
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleRevokeManager = async (targetUser: UserProfile) => {
    setError('');
    setNotice('');
    setBusyUserUid(targetUser.uid);
    try {
      await adminRevokeManager(targetUser);
      setNotice(`Manager access revoked for ${targetUser.name}.`);
      await loadAdminData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleUpdateSafeReport = async (sr: SafeReport) => {
    setBusySafeId(sr.id);
    setError('');
    setNotice('');
    try {
      await updateSafeReportStatus({
        reportId: sr.id,
        status: safeStatusDraft[sr.id] || sr.status,
        safeguardingNotes: safeNotesDraft[sr.id] ?? sr.safeguardingNotes,
      });
      setNotice(`Safeguarding report ${sr.trackingId} updated.`);
      await loadAdminData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusySafeId(null);
    }
  };

  const handleToggleSafeThread = async (sr: SafeReport) => {
    if (expandedSafeId === sr.id) {
      setExpandedSafeId(null);
      return;
    }
    setExpandedSafeId(sr.id);
    try {
      const msgs = await fetchTicketMessages(sr);
      setSafeMessages((prev) => ({ ...prev, [sr.id]: msgs }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleSendSafeReply = async (sr: SafeReport) => {
    const body = (safeReplyDraft[sr.id] || '').trim();
    if (!body) return;
    setBusySafeId(sr.id);
    try {
      await sendTicketMessage({
        ticket: sr,
        senderUid: currentAdminUid,
        senderName: currentAdminName,
        senderRole: 'admin',
        body,
      });
      setSafeReplyDraft((prev) => ({ ...prev, [sr.id]: '' }));
      const msgs = await fetchTicketMessages(sr);
      setSafeMessages((prev) => ({ ...prev, [sr.id]: msgs }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusySafeId(null);
    }
  };

  const handleSeedFabHostel = async () => {
    setSeedingSample(true);
    setError('');
    setNotice('');
    try {
      await seedFabHostelSampleData(currentAdminUid, currentAdminName);
      setNotice(
        'Sample data seeded for FAB Hostel (Bangalore, Karnataka) including 5 sample residents, 3 notices, 5 complaints, 1 anonymous bullying report, 2 maintenance requests, weekly mess menu, and 3 community posts.'
      );
      await loadAdminData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSeedingSample(false);
    }
  };

  const handleRemoveFabHostel = async () => {
    setSeedingSample(true);
    setError('');
    setNotice('');
    try {
      await removeFabHostelSampleData();
      setNotice('Sample FAB Hostel dataset cleanly removed.');
      await loadAdminData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSeedingSample(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (u.uid === currentAdminUid) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const userMap = new Map(users.map((u) => [u.uid, u]));
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));

  const totalStudents = users.filter((u) => u.role === 'student').length;
  const totalManagers = users.filter((u) => u.role === 'manager').length;
  const pendingCount = hostels.filter((h) => h.status === 'pending').length;
  const reportedHostelIds = new Set(safeReports.map((s) => s.hostelId));

  const filteredProperties = hostels.filter((h) =>
    reviewFilter === 'all' ? true : h.status === (reviewFilter as PropertyStatus)
  );

  const adminTabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'moderation', label: `Moderation (${pendingCount} pending)`, icon: Building2 },
    { id: 'safeguarding', label: `Safeguarding (${safeReports.length})`, icon: Lock },
    { id: 'hostels', label: 'Hostels & Create', icon: Plus },
    { id: 'users', label: `Users & Managers (${users.length})`, icon: Users },
    { id: 'sample', label: 'Sample Data Seeder', icon: Database },
  ];

  return (
    <div className="space-y-6">
      {/* SaaS Admin Header + 6 KPIs */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white via-[#F8FAFC] to-indigo-50/70 dark:from-[#0D1838] dark:via-[#0A1430] dark:to-indigo-950/30 p-6 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <ShieldCheck className="w-4 h-4" />
              <span>Platform Administrator Governance Console</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Marketplace Verification &amp; Safety Operations
            </h1>
          </div>

          <button
            type="button"
            onClick={loadAdminData}
            disabled={loading}
            className="self-start sm:self-auto min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Console</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-200/80 dark:border-slate-700/80">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Hostels</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {hostels.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Students</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {totalStudents}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Managers</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {totalManagers}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending Approvals</div>
            <div className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {pendingCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Open Complaints</div>
            <div className="text-xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
              {complaintStats.open} / {complaintStats.total}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Reported Properties</div>
            <div className="text-xl font-bold tabular-nums text-red-700 dark:text-red-400">
              {reportedHostelIds.size}
            </div>
          </div>
        </div>
      </section>

      {/* Admin Navigation Tabs */}
      <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
        {adminTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setError('');
                setNotice('');
              }}
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] text-slate-700 dark:text-slate-300 hover:bg-indigo-50/70 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/40 p-3.5 flex items-start gap-2.5 text-sm text-teal-900 dark:text-teal-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: PROPERTY MODERATION */}
      {activeTab === 'moderation' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
          {!sampleExists && hostels.length === 0 && (
            <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs sm:text-sm text-indigo-950 dark:text-indigo-200">
                <p className="font-semibold">No properties exist yet — seed FAB Hostel in 1 click</p>
                <p className="opacity-85">
                  Adds FAB Hostel (Bangalore) with sample residents, notices, complaints, mess menu, and community posts.
                </p>
              </div>
              <button
                type="button"
                disabled={seedingSample}
                onClick={handleSeedFabHostel}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold shrink-0 disabled:opacity-60"
              >
                {seedingSample ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Add Test Hostel (FAB Hostel)</span>
              </button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Hostel &amp; PG Verification Queue
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Only approved and active properties are visible to students.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto">
              {(
                [
                  ['pending', 'Pending'],
                  ['changes_requested', 'Corrections'],
                  ['approved', 'Approved'],
                  ['suspended', 'Suspended'],
                  ['rejected', 'Rejected'],
                  ['all', 'All'],
                ] as [ModerationFilter, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setReviewFilter(val)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    reviewFilter === val
                      ? 'bg-white dark:bg-[#0D1838] text-indigo-700 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ) : filteredProperties.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
              No properties in this review queue.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredProperties.map((prop) => {
                const owner = prop.managerId ? userMap.get(prop.managerId) : undefined;
                const expanded = expandedPropertyId === prop.id;
                const isBusy = moderatingId === prop.id;

                return (
                  <div key={prop.id} className="py-5 first:pt-0 last:pb-0 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-24 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 shrink-0 flex items-center justify-center">
                          {prop.photos[0] ? (
                            <img
                              src={prop.photos[0]}
                              alt={prop.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Building2 className="w-6 h-6 text-slate-400" />
                          )}
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {prop.propertyType} · {prop.city} ·{' '}
                            <span
                              className={
                                prop.status === 'approved' && prop.isActive
                                  ? 'text-teal-700 dark:text-teal-400'
                                  : prop.status === 'rejected' || prop.status === 'suspended'
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-amber-700 dark:text-amber-400'
                              }
                            >
                              {statusText(prop)}
                            </span>
                            {prop.isSample ? ' · Sample Data' : ''}
                          </div>
                          <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                            {prop.name}
                          </h3>
                          <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-2.5 gap-y-1">
                            <span className="tabular-nums">
                              ₹{prop.monthlyRent.toLocaleString('en-IN')}/mo
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {prop.availableBeds}/{prop.totalCapacity} beds
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Manager:{' '}
                              {owner
                                ? `${owner.name} (${owner.email})`
                                : prop.managerId || 'Unassigned'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedPropertyId(expanded ? null : prop.id)}
                        className="self-start lg:self-auto min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Eye className="w-4 h-4" />
                        <span>{expanded ? 'Hide Details' : 'Inspect Photos & Details'}</span>
                      </button>
                    </div>

                    {expanded && (
                      <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24]/80 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
                        {prop.photos.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                            {prop.photos.map((photo, idx) => (
                              <div
                                key={`${prop.id}-img-${idx}`}
                                className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900"
                              >
                                <img
                                  src={photo}
                                  alt={`${prop.name} photo ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Full Address:{' '}
                            </span>
                            {prop.address || 'Not provided'}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Warden / Contact:{' '}
                            </span>
                            {prop.wardenName || 'Not specified'} ·{' '}
                            <span className="tabular-nums">{prop.contactNumber || 'No phone'}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Facilities:{' '}
                            </span>
                            {prop.facilities.join(', ') || 'None'}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Complaints Logged:{' '}
                            </span>
                            <span className="tabular-nums">
                              {complaintStats.byHostel[prop.id] ?? 0}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.ADMIN_FEEDBACK_MAX}
                            value={feedbackByProperty[prop.id] ?? prop.adminFeedback ?? ''}
                            onChange={(e) =>
                              setFeedbackByProperty((prev) => ({
                                ...prev,
                                [prop.id]: e.target.value,
                              }))
                            }
                            placeholder="Review notes or correction instructions..."
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3.5 py-2 text-xs sm:text-sm"
                          />

                          <div className="flex flex-wrap gap-2">
                            {prop.status !== 'approved' && prop.status !== 'suspended' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleModerate(prop, 'approve')}
                                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-teal-700 text-white px-4 py-2 text-xs font-semibold hover:bg-teal-800 disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve &amp; Publish</span>
                              </button>
                            )}
                            {prop.status === 'suspended' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleModerate(prop, 'reactivate')}
                                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-teal-700 text-white px-4 py-2 text-xs font-semibold"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reactivate</span>
                              </button>
                            )}
                            {prop.status !== 'suspended' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleModerate(prop, 'request_corrections')}
                                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-amber-600 text-white px-4 py-2 text-xs font-semibold"
                              >
                                <MessageSquareWarning className="w-3.5 h-3.5" />
                                <span>Request Corrections</span>
                              </button>
                            )}
                            {prop.status === 'approved' && prop.isActive && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleModerate(prop, 'suspend')}
                                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-2 text-xs font-semibold"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Suspend</span>
                              </button>
                            )}
                            {prop.status !== 'rejected' && prop.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleModerate(prop, 'reject')}
                                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-2 text-xs font-semibold"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: SAFEGUARDING REPORTS CONSOLE */}
      {activeTab === 'safeguarding' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Encrypted Safeguarding &amp; Anti-Ragging Reports ({safeReports.length})
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Reports under Bullying &amp; Ragging, Harassment &amp; Discrimination, or
                Staff Misconduct bypass regular hostel managers completely. Only Platform
                Administrators and authorized Safeguarding Officers have access.
              </p>
            </div>
          </div>

          {safeReports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
              No safeguarding reports filed.
            </div>
          ) : (
            <div className="space-y-4">
              {safeReports.map((sr) => {
                const isExpanded = expandedSafeId === sr.id;
                const msgs = safeMessages[sr.id] || [];
                const isBusy = busySafeId === sr.id;
                const hName = hostelMap.get(sr.hostelId)?.name || sr.hostelId;
                return (
                  <article
                    key={sr.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-red-700 dark:text-red-400 flex flex-wrap gap-2">
                          <span className="font-mono-tabular">{sr.trackingId}</span>
                          <span>· {sr.category}</span>
                          <span>· {sr.priority} Priority</span>
                          <span>· Hostel: {hName}</span>
                          <span>· {sr.authorDisplayName}</span>
                          {sr.isSample && <span>· Sample Data</span>}
                        </div>
                        <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                          {sr.title}
                        </h3>
                      </div>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatTimestamp(sr.createdAt)}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {sr.description}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center pt-1">
                      <div className="md:col-span-3">
                        <select
                          aria-label={`Status for ${sr.trackingId}`}
                          value={safeStatusDraft[sr.id] || sr.status}
                          onChange={(e) =>
                            setSafeStatusDraft((prev) => ({
                              ...prev,
                              [sr.id]: e.target.value as ComplaintStatus,
                            }))
                          }
                          className="w-full min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-1.5 text-xs"
                        >
                          {COMPLAINT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-5">
                        <input
                          type="text"
                          value={safeNotesDraft[sr.id] ?? sr.safeguardingNotes}
                          onChange={(e) =>
                            setSafeNotesDraft((prev) => ({
                              ...prev,
                              [sr.id]: e.target.value,
                            }))
                          }
                          placeholder="Action taken / Safeguarding update..."
                          className="w-full min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div className="md:col-span-4 flex flex-wrap gap-2 md:justify-end">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateSafeReport(sr)}
                          className="min-h-[38px] rounded-xl bg-indigo-600 text-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          Save Review
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSafeThread(sr)}
                          className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-1.5 text-xs font-semibold"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{isExpanded ? 'Hide Chat' : 'Secure Reply'}</span>
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="rounded-xl bg-white dark:bg-[#0D1838] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                        {msgs.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No messages yet. Reply securely without exposing identity.
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {msgs.map((m) => (
                              <div key={m.id} className="text-xs border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0">
                                <span className="font-semibold">{m.senderName} ({m.senderRole}): </span>
                                <span className="text-slate-700 dark:text-slate-300">{m.body}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={safeReplyDraft[sr.id] || ''}
                            onChange={(e) =>
                              setSafeReplyDraft((prev) => ({
                                ...prev,
                                [sr.id]: e.target.value,
                              }))
                            }
                            placeholder="Send confidential response..."
                            className="flex-1 min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSendSafeReply(sr)}
                            className="min-h-[38px] inline-flex items-center gap-1 rounded-xl bg-indigo-600 text-white px-3.5 py-1.5 text-xs font-semibold"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: HOSTELS & DIRECT CREATE */}
      {activeTab === 'hostels' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Add Hostel Directly
            </h2>

            <form onSubmit={handleCreateHostel} className="space-y-3.5">
              <input
                type="text"
                required
                minLength={BLUEPRINT_LIMITS.HOSTEL_NAME_MIN}
                maxLength={BLUEPRINT_LIMITS.HOSTEL_NAME_MAX}
                value={hostelName}
                onChange={(e) => setHostelName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2 text-sm"
                placeholder="Hostel / PG Name *"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  aria-label="Property type"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                >
                  {PROPERTY_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  minLength={BLUEPRINT_LIMITS.CITY_MIN}
                  maxLength={BLUEPRINT_LIMITS.CITY_MAX}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2 text-sm"
                  placeholder="City *"
                />
              </div>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.ADDRESS_MAX}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2 text-sm"
                placeholder="Full street address"
              />
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="number"
                  min={0}
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                  placeholder="Rent ₹"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={totalCapacity}
                  onChange={(e) => setTotalCapacity(e.target.value)}
                  placeholder="Capacity"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={availableBeds}
                  onChange={(e) => setAvailableBeds(e.target.value)}
                  placeholder="Open Beds"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={wardenName}
                  onChange={(e) => setWardenName(e.target.value)}
                  placeholder="Warden name"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  placeholder="Contact phone"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                />
              </div>
              <select
                aria-label="Assign initial manager"
                value={selectedCreatorManagerId}
                onChange={(e) => setSelectedCreatorManagerId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
              >
                <option value="">Assign manager later</option>
                {users
                  .filter((u) => u.role === 'manager')
                  .map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.name} ({u.email})
                    </option>
                  ))}
              </select>
              <textarea
                rows={2}
                value={wardenNote}
                onChange={(e) => setWardenNote(e.target.value)}
                placeholder="Warden note..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={creating}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Create &amp; Publish Property</span>
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              All Hostels Directory ({hostels.length})
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {hostels.map((h) => {
                const mgr = h.managerId ? userMap.get(h.managerId) : undefined;
                return (
                  <div
                    key={h.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {h.name} {h.isSample ? '(Sample Data)' : ''}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        {h.propertyType} · {h.city} · {statusText(h)} · Complaints:{' '}
                        <span className="tabular-nums">{complaintStats.byHostel[h.id] ?? 0}</span>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Manager: <span className="font-semibold">{mgr ? mgr.name : 'Unassigned'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: USERS & MANAGERS */}
      {activeTab === 'users' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <UserCog className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  User Management, Managers &amp; Safeguarding Officers
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bind managers to hostels or authorize specific Safeguarding Officers for a hostel.
                </p>
              </div>
            </div>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, role..."
              className="w-full sm:w-64 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredUsers.map((u) => {
              const isBusy = busyUserUid === u.uid;
              const currentHostelName = u.hostelId
                ? hostelMap.get(u.hostelId)?.name || u.hostelId
                : u.role === 'manager'
                  ? 'Property Owner / Multi-Listing'
                  : 'Unassigned';

              return (
                <div
                  key={u.uid}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{u.name}</span>
                      <span className="text-xs capitalize text-slate-500">
                        · {u.role} · {u.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {u.email} · {currentHostelName}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Select hostel for ${u.name}`}
                      disabled={hostels.length === 0 || isBusy || u.role === 'admin'}
                      value={selectedHostelByUser[u.uid] || ''}
                      onChange={(e) =>
                        setSelectedHostelByUser((prev) => ({
                          ...prev,
                          [u.uid]: e.target.value,
                        }))
                      }
                      className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
                    >
                      {hostels.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.city})
                        </option>
                      ))}
                    </select>

                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        disabled={hostels.length === 0 || isBusy}
                        onClick={() => handleAssignManager(u)}
                        className="min-h-[40px] rounded-xl bg-indigo-600 text-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                      >
                        {u.role === 'manager' ? 'Bind Manager Hostel' : 'Assign Manager'}
                      </button>
                    )}

                    {u.role === 'manager' && (
                      <>
                        <button
                          type="button"
                          disabled={hostels.length === 0 || isBusy}
                          onClick={() => handleAuthorizeSafeguardingOfficer(u)}
                          className="min-h-[40px] rounded-xl border border-teal-300 dark:border-teal-800 text-teal-800 dark:text-teal-300 px-3 py-1.5 text-xs font-semibold"
                        >
                          Grant Safeguarding
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRevokeManager(u)}
                          className="min-h-[40px] rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-3 py-1.5 text-xs font-semibold"
                        >
                          Revoke
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: FAB HOSTEL SAMPLE DATA SEEDER */}
      {activeTab === 'sample' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-5 shadow-sm max-w-3xl">
          <div className="flex items-start gap-3">
            <Sparkles className="w-6 h-6 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Development Sample Data · Explicitly Labelled isSample: true
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                FAB Hostel Sample Environment
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Seed or remove a complete demonstration hostel (<strong>FAB Hostel</strong> ·
                Boys Hostel · Bangalore, Karnataka · Warden: Rajesh Kumar · ₹10,000/mo ·
                Capacity 100 · 3 Available Beds) with 5 sample residents, 3 notices, 5
                operational complaints, 1 anonymous bullying report, 2 maintenance requests,
                1 weekly mess menu, and 3 community posts. Creates zero fake Auth accounts and
                never alters real user data.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24] border border-slate-200 dark:border-slate-800 p-4 text-xs sm:text-sm space-y-1.5">
            <div className="font-semibold text-slate-900 dark:text-white">
              Current Status:{' '}
              <span className={sampleExists ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500'}>
                {sampleExists ? 'FAB Hostel Sample Dataset Active' : 'Not Seeded'}
              </span>
            </div>
            <p className="text-slate-600 dark:text-slate-300">
              Any student who logs in without an assigned hostel can select{' '}
              <strong>FAB Hostel</strong> from Discovery to explore the full resident workspace.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={seedingSample}
              onClick={handleSeedFabHostel}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {seedingSample ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              <span>
                {sampleExists ? 'Re-Seed / Reset FAB Hostel Data' : 'Seed FAB Hostel Sample Data'}
              </span>
            </button>

            {sampleExists && (
              <button
                type="button"
                disabled={seedingSample}
                onClick={handleRemoveFabHostel}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-5 py-2.5 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove Sample Data</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
