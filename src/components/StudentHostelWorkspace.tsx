import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coffee,
  EyeOff,
  Home,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  Pin,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  User,
  UserCircle2,
  Utensils,
} from 'lucide-react';
import { getReadableErrorMessage } from '../firebase';
import { compressPhotoFileToDataUrl } from '../services/propertyService';
import {
  addPostComment,
  createCommunityPost,
  DEFAULT_WEEKLY_MENU_DAYS,
  deleteCommunityPost,
  deletePostComment,
  fetchCommunityPosts,
  fetchHostelMessMenu,
  fetchHostelNotices,
  fetchPostComments,
  fetchStudentTickets,
  fetchTicketMessages,
  formatTimestamp,
  isSafeguardingCategory,
  sendTicketMessage,
  submitHostelTicket,
} from '../services/workspaceService';
import {
  ALL_COMPLAINT_CATEGORIES,
  AppRoute,
  BLUEPRINT_LIMITS,
  COMMUNITY_CATEGORIES,
  COMPLAINT_STATUSES,
  CommunityComment,
  CommunityPost,
  CommunityPostCategory,
  ComplaintCategory,
  ComplaintPrivacyMode,
  ComplaintStatus,
  Hostel,
  HostelMessMenu,
  HostelNotice,
  NOTICE_CATEGORIES,
  NoticeCategory,
  PRIORITY_LEVELS,
  PriorityLevel,
  TicketMessage,
  UnifiedTicket,
  UserProfile,
} from '../types';

export type WorkspaceSection =
  | 'overview'
  | 'notices'
  | 'complaints'
  | 'community'
  | 'mess';

interface StudentHostelWorkspaceProps {
  profile: UserProfile;
  hostel: Hostel | null;
  loadingHostel: boolean;
  hostelError: string;
  section: WorkspaceSection;
  onNavigate: (route: AppRoute) => void;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function getStatusAccentClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-teal-700 dark:text-teal-400';
    case 'Escalated':
      return 'text-red-700 dark:text-red-400';
    case 'In Progress':
      return 'text-indigo-700 dark:text-indigo-300';
    case 'Under Review':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}

export function StudentHostelWorkspace({
  profile,
  hostel,
  loadingHostel,
  hostelError,
  section,
  onNavigate,
}: StudentHostelWorkspaceProps) {
  const hostelId = profile.hostelId;

  const [notices, setNotices] = useState<HostelNotice[]>([]);
  const [tickets, setTickets] = useState<UnifiedTicket[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [messMenu, setMessMenu] = useState<HostelMessMenu | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Notice Board filters
  const [noticeCategoryFilter, setNoticeCategoryFilter] = useState<NoticeCategory | 'All'>('All');

  // Complaints form & filters
  const [showComplaintForm, setShowComplaintForm] = useState(false);
  const [complaintCategory, setComplaintCategory] =
    useState<ComplaintCategory>('Water and Plumbing');
  const [complaintPriority, setComplaintPriority] = useState<PriorityLevel>('Medium');
  const [complaintPrivacy, setComplaintPrivacy] =
    useState<ComplaintPrivacyMode>('standard');
  const [complaintTitle, setComplaintTitle] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [complaintPhotos, setComplaintPhotos] = useState<string[]>([]);
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  const [filterTicketCategory, setFilterTicketCategory] = useState<string>('All');
  const [filterTicketStatus, setFilterTicketStatus] = useState<string>('All');
  const [filterTicketPriority, setFilterTicketPriority] = useState<string>('All');

  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [messagesByTicket, setMessagesByTicket] = useState<Record<string, TicketMessage[]>>({});
  const [loadingMessagesId, setLoadingMessagesId] = useState<string | null>(null);
  const [replyDraftByTicket, setReplyDraftByTicket] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  // Community composer & comments
  const [communityFilter, setCommunityFilter] = useState<CommunityPostCategory | 'All'>('All');
  const [postCategory, setPostCategory] = useState<CommunityPostCategory>('Discussion');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [creatingPost, setCreatingPost] = useState(false);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommunityComment[]>>({});
  const [commentDraftByPost, setCommentDraftByPost] = useState<Record<string, string>>({});
  const [sendingCommentPostId, setSendingCommentPostId] = useState<string | null>(null);

  // Mess selected day
  const todayDayName = WEEKDAY_NAMES[new Date().getDay()] || 'Monday';
  const [selectedMessDay, setSelectedMessDay] = useState<string>(todayDayName);

  const loadWorkspaceData = useCallback(async () => {
    if (!hostelId) return;
    setLoadingData(true);
    setError('');
    try {
      const [noticeList, ticketList, postList, menuDoc] = await Promise.all([
        fetchHostelNotices(hostelId),
        fetchStudentTickets(hostelId, profile.uid),
        fetchCommunityPosts(hostelId),
        fetchHostelMessMenu(hostelId),
      ]);
      setNotices(noticeList);
      setTickets(ticketList);
      setPosts(postList);
      setMessMenu(menuDoc);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingData(false);
    }
  }, [hostelId, profile.uid]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const safeguardingSelected = isSafeguardingCategory(complaintCategory);

  useEffect(() => {
    if (safeguardingSelected && complaintPrivacy === 'standard') {
      setComplaintPrivacy('anonymous');
    }
  }, [safeguardingSelected, complaintPrivacy]);

  const handleEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCompressingPhoto(true);
    try {
      const dataUrl = await compressPhotoFileToDataUrl(file);
      setComplaintPhotos((prev) => [...prev.slice(0, 2), dataUrl]);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSubmittingComplaint(true);
    try {
      const res = await submitHostelTicket({
        student: profile,
        hostelId,
        category: complaintCategory,
        priority: complaintPriority,
        privacyMode: safeguardingSelected
          ? complaintPrivacy === 'confidential'
            ? 'confidential'
            : 'anonymous'
          : complaintPrivacy,
        title: complaintTitle,
        description: complaintDesc,
        evidenceUrls: complaintPhotos,
      });
      setComplaintTitle('');
      setComplaintDesc('');
      setComplaintPhotos([]);
      setShowComplaintForm(false);
      setFeedback(
        res.routedToSafeguarding
          ? `Confidential Safeguarding Report submitted (${res.trackingId}). Strictly restricted to Authorized Safeguarding Staff & Platform Admin.`
          : `Complaint submitted (${res.trackingId}). You can track status updates and reply directly below.`
      );
      await loadWorkspaceData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmittingComplaint(false);
    }
  };

  const handleToggleTicketThread = async (ticket: UnifiedTicket) => {
    if (expandedTicketId === ticket.id) {
      setExpandedTicketId(null);
      return;
    }
    setExpandedTicketId(ticket.id);
    setLoadingMessagesId(ticket.id);
    try {
      const msgs = await fetchTicketMessages(ticket);
      setMessagesByTicket((prev) => ({ ...prev, [ticket.id]: msgs }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingMessagesId(null);
    }
  };

  const handleSendReply = async (ticket: UnifiedTicket) => {
    const text = (replyDraftByTicket[ticket.id] || '').trim();
    if (!text) return;
    setSendingReplyId(ticket.id);
    setError('');
    try {
      await sendTicketMessage({
        ticket,
        senderUid: profile.uid,
        senderName: ticket.privacyMode === 'anonymous' ? 'Anonymous Resident' : profile.name,
        senderRole: 'student',
        body: text,
      });
      setReplyDraftByTicket((prev) => ({ ...prev, [ticket.id]: '' }));
      const msgs = await fetchTicketMessages(ticket);
      setMessagesByTicket((prev) => ({ ...prev, [ticket.id]: msgs }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setCreatingPost(true);
    try {
      await createCommunityPost({
        hostelId,
        author: profile,
        category: postCategory,
        title: postTitle,
        body: postBody,
      });
      setPostTitle('');
      setPostBody('');
      setFeedback('Post published to your hostel community.');
      await loadWorkspaceData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setCreatingPost(false);
    }
  };

  const handleTogglePostComments = async (post: CommunityPost) => {
    if (expandedPostId === post.id) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(post.id);
    try {
      const list = await fetchPostComments(hostelId, post.id);
      setCommentsByPost((prev) => ({ ...prev, [post.id]: list }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleAddComment = async (post: CommunityPost) => {
    const text = (commentDraftByPost[post.id] || '').trim();
    if (!text) return;
    setSendingCommentPostId(post.id);
    setError('');
    try {
      await addPostComment({
        hostelId,
        postId: post.id,
        author: profile,
        body: text,
      });
      setCommentDraftByPost((prev) => ({ ...prev, [post.id]: '' }));
      const list = await fetchPostComments(hostelId, post.id);
      setCommentsByPost((prev) => ({ ...prev, [post.id]: list }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSendingCommentPostId(null);
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    try {
      await deletePostComment(hostelId, postId, commentId);
      const list = await fetchPostComments(hostelId, postId);
      setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteCommunityPost(hostelId, postId);
      await loadWorkspaceData();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const pendingComplaintsCount = useMemo(
    () => tickets.filter((t) => t.status !== 'Resolved').length,
    [tickets]
  );

  const urgentOrPinnedNotices = useMemo(
    () => notices.filter((n) => n.pinned || n.priority === 'Urgent'),
    [notices]
  );

  const filteredNotices = useMemo(
    () =>
      notices.filter((n) =>
        noticeCategoryFilter === 'All' ? true : n.category === noticeCategoryFilter
      ),
    [notices, noticeCategoryFilter]
  );

  const filteredTickets = useMemo(
    () =>
      tickets.filter((t) => {
        if (filterTicketCategory !== 'All' && t.category !== filterTicketCategory) return false;
        if (filterTicketStatus !== 'All' && t.status !== filterTicketStatus) return false;
        if (filterTicketPriority !== 'All' && t.priority !== filterTicketPriority) return false;
        return true;
      }),
    [tickets, filterTicketCategory, filterTicketStatus, filterTicketPriority]
  );

  const filteredPosts = useMemo(
    () =>
      posts.filter((p) =>
        communityFilter === 'All' ? true : p.category === communityFilter
      ),
    [posts, communityFilter]
  );

  const messNotices = useMemo(
    () => notices.filter((n) => n.category === 'Mess'),
    [notices]
  );

  const activeMessDays = messMenu?.days?.length === 7 ? messMenu.days : DEFAULT_WEEKLY_MENU_DAYS;
  const activeMessSchedule =
    activeMessDays.find((d) => d.day === selectedMessDay) || activeMessDays[0];

  const sectionTabs: {
    id: WorkspaceSection;
    route: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', route: 'dashboard', label: 'Overview', icon: Home },
    { id: 'notices', route: 'notices', label: `Notices (${notices.length})`, icon: Bell },
    {
      id: 'complaints',
      route: 'complaints',
      label: `Complaints (${tickets.length})`,
      icon: ClipboardList,
    },
    {
      id: 'community',
      route: 'community',
      label: `Community (${posts.length})`,
      icon: MessageSquare,
    },
    { id: 'mess', route: 'mess', label: 'Mess & Food', icon: Utensils },
  ];

  const openMessComplaintShortcut = () => {
    setComplaintCategory('Food and Mess');
    setShowComplaintForm(true);
    onNavigate('complaints');
  };

  return (
    <div className="space-y-6">
      {/* Dedicated Hostel Hero Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] overflow-hidden shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4 aspect-[16/10] lg:aspect-auto lg:min-h-[210px] bg-slate-100 dark:bg-slate-900 overflow-hidden relative flex items-center justify-center">
            {hostel?.photos[0] ? (
              <img
                src={hostel.photos[0]}
                alt={hostel.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full min-h-[160px] flex flex-col items-center justify-center bg-gradient-to-br from-indigo-600 to-teal-600 text-white p-6">
                <Building2 className="w-10 h-10 mb-2 opacity-90" />
                <span className="text-xs font-medium opacity-85">Verified Hostel Workspace</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex flex-wrap items-center gap-1.5">
                  <span>{hostel?.propertyType || 'Verified Hostel'}</span>
                  <span aria-hidden="true">·</span>
                  <span>Room {profile.room || 'Assigning'}</span>
                  {hostel?.isSample && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-teal-700 dark:text-teal-400">Sample Hostel Data</span>
                    </>
                  )}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {loadingHostel ? 'Loading hostel...' : hostel?.name || profile.hostelId}
                </h1>
                {hostel && (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      {hostel.address || hostel.city}
                      {hostel.city && hostel.address && !hostel.address.includes(hostel.city)
                        ? `, ${hostel.city}`
                        : ''}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={loadWorkspaceData}
                  disabled={loadingData}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                  <span>Sync</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 text-xs font-semibold transition-colors"
                >
                  <UserCircle2 className="w-3.5 h-3.5" />
                  <span>My Profile</span>
                </button>
              </div>
            </div>

            {hostelError ? (
              <p className="text-xs text-red-700 dark:text-red-400">{hostelError}</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Resident</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block">
                    {profile.name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Warden / Contact</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block tabular-nums">
                    {hostel?.wardenName || 'Hostel Desk'}
                    {hostel?.contactNumber ? ` · ${hostel.contactNumber}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Monthly Rent</span>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    ₹{(hostel?.monthlyRent ?? 0).toLocaleString('en-IN')}/mo
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Hostel Occupancy</span>
                  <span className="font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                    {hostel?.availableBeds ?? 0} open / {hostel?.totalCapacity ?? 0} beds
                  </span>
                </div>
              </div>
            )}

            {hostel?.wardenNote && (
              <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 px-3.5 py-2.5 text-xs text-indigo-950 dark:text-indigo-200">
                <span className="font-semibold">Warden Note: </span>
                {hostel.wardenNote}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Workspace Sub-Navigation */}
      <nav aria-label="Hostel workspace sections" className="flex flex-wrap gap-2">
        {sectionTabs.map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.route)}
              className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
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

      {feedback && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/40 p-3.5 flex items-start gap-2.5 text-sm text-teal-900 dark:text-teal-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback}</span>
        </div>
      )}

      {/* ========================
          SECTION A: OVERVIEW
          ======================== */}
      {section === 'overview' && (
        <div className="space-y-6">
          {/* Quick Metrics */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-4 sm:p-5 hover:border-indigo-400 transition-colors shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Active Notices</span>
                <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-2">
                {notices.length}
              </div>
              <div className="text-xs text-indigo-700 dark:text-indigo-300 mt-1">
                {urgentOrPinnedNotices.length} pinned / urgent
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('complaints')}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-4 sm:p-5 hover:border-indigo-400 transition-colors shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Pending Complaints</span>
                <ClipboardList className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              </div>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-2">
                {pendingComplaintsCount}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {tickets.length} total submitted
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-4 sm:p-5 hover:border-indigo-400 transition-colors shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Community Feed</span>
                <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-2">
                {posts.length}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Hostel-only discussions
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('mess')}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-4 sm:p-5 hover:border-indigo-400 transition-colors shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Today&apos;s Mess</span>
                <Utensils className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-2 truncate">
                {todayDayName} Menu Ready
              </div>
              <div className="text-xs text-teal-700 dark:text-teal-400 mt-1 truncate">
                Dinner: {messMenu?.dinnerTime || '7:45 PM – 9:45 PM'}
              </div>
            </button>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Important Notices & Announcements */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Latest Hostel Announcements
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('notices')}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                >
                  Open Notice Board
                </button>
              </div>

              {loadingData ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                    />
                  ))}
                </div>
              ) : notices.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-600 dark:text-slate-300">
                  No announcements posted by your hostel yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {notices.slice(0, 3).map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-4 space-y-1.5 ${
                        n.pinned || n.priority === 'Urgent'
                          ? 'border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-indigo-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                          {n.pinned ? 'Pinned · ' : ''}
                          {n.category} · {n.priority}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatTimestamp(n.createdAt)}
                        </span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {n.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                        {n.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Tickets & Hostel Facilities */}
            <section className="lg:col-span-5 space-y-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    My Recent Tickets
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setShowComplaintForm(true);
                      onNavigate('complaints');
                    }}
                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Issue</span>
                  </button>
                </div>

                {tickets.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    No active complaints or reports. Raise an issue anytime under
                    Complaints &amp; Helpdesk.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {tickets.slice(0, 3).map((t) => (
                      <div key={t.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono-tabular font-semibold text-slate-500 dark:text-slate-400">
                            {t.trackingId} · {t.category}
                          </span>
                          <span className={`font-semibold ${getStatusAccentClass(t.status)}`}>
                            {t.status}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {t.title}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {hostel && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-3 shadow-sm">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Hostel Facilities &amp; Quick Help
                  </h2>
                  {hostel.facilities.length > 0 && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      {hostel.facilities.join(' · ')}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('emergency')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-teal-50 text-teal-900 dark:bg-teal-950/50 dark:text-teal-200 border border-teal-200 dark:border-teal-900/60 px-3.5 py-2 text-xs font-semibold"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Emergency Helplines (112 · 181)</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ========================
          SECTION B: NOTICE BOARD
          ======================== */}
      {section === 'notices' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Hostel Notice Board
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Official announcements, maintenance alerts, rules, and events for{' '}
                {hostel?.name || 'your hostel'}.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...NOTICE_CATEGORIES] as (NoticeCategory | 'All')[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNoticeCategoryFilter(cat)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    noticeCategoryFilter === cat
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loadingData ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : filteredNotices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] p-10 text-center space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-400" />
              <p className="font-semibold text-slate-900 dark:text-white">
                No notices in this category
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Updates from your hostel warden or manager will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredNotices.map((n) => (
                <article
                  key={n.id}
                  className={`rounded-2xl border p-5 space-y-3 shadow-sm ${
                    n.pinned || n.priority === 'Urgent'
                      ? 'border-indigo-300 dark:border-indigo-800 bg-gradient-to-br from-indigo-50/70 to-white dark:from-indigo-950/30 dark:to-[#0D1838]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-semibold">
                      {n.pinned && (
                        <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                          <Pin className="w-3.5 h-3.5" />
                          <span>Pinned</span>
                        </span>
                      )}
                      {n.pinned && <span aria-hidden="true">·</span>}
                      <span className="text-slate-700 dark:text-slate-200">{n.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          n.priority === 'Urgent'
                            ? 'text-red-700 dark:text-red-400'
                            : n.priority === 'Important'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-teal-700 dark:text-teal-400'
                        }
                      >
                        {n.priority} Priority
                      </span>
                    </div>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatTimestamp(n.createdAt)} · By {n.authorName}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {n.title}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {n.body}
                  </p>

                  {n.attachmentUrl && (
                    <div className="pt-2">
                      {n.attachmentUrl.startsWith('data:image/') ? (
                        <img
                          src={n.attachmentUrl}
                          alt={`Attachment for ${n.title}`}
                          className="max-h-60 rounded-xl border border-slate-200 dark:border-slate-700 object-cover"
                        />
                      ) : (
                        <a
                          href={n.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 underline"
                        >
                          Open Notice Attachment
                        </a>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ========================
          SECTION C: COMPLAINTS & HELPDESK
          ======================== */}
      {section === 'complaints' && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Complaints &amp; Confidential Helpdesk
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Submit maintenance, mess, Wi-Fi, or confidential ragging/harassment reports
                with real-time status tracking and secure replies.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowComplaintForm((v) => !v)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showComplaintForm ? 'Close Form' : 'Raise Complaint / Report'}</span>
            </button>
          </div>

          {showComplaintForm && (
            <form
              onSubmit={handleSubmitComplaint}
              className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm"
            >
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Submit a New Ticket
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1" htmlFor="cmp-cat">
                    Category *
                  </label>
                  <select
                    id="cmp-cat"
                    value={complaintCategory}
                    onChange={(e) => setComplaintCategory(e.target.value as ComplaintCategory)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                  >
                    {ALL_COMPLAINT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" htmlFor="cmp-pri">
                    Priority
                  </label>
                  <select
                    id="cmp-pri"
                    value={complaintPriority}
                    onChange={(e) => setComplaintPriority(e.target.value as PriorityLevel)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                  >
                    {PRIORITY_LEVELS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" htmlFor="cmp-priv">
                    Privacy Mode
                  </label>
                  <select
                    id="cmp-priv"
                    value={
                      safeguardingSelected && complaintPrivacy === 'standard'
                        ? 'anonymous'
                        : complaintPrivacy
                    }
                    onChange={(e) =>
                      setComplaintPrivacy(e.target.value as ComplaintPrivacyMode)
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                  >
                    {!safeguardingSelected && (
                      <option value="standard">Standard (Show my name &amp; room)</option>
                    )}
                    <option value="confidential">Confidential (Staff safeguarding only)</option>
                    <option value="anonymous">Anonymous (Identity hidden)</option>
                  </select>
                </div>
              </div>

              {safeguardingSelected && (
                <div className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/30 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-teal-950 dark:text-teal-200">
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-teal-700 dark:text-teal-400" />
                  <div>
                    <p className="font-semibold">
                      Safeguarding Protection Enabled ({complaintCategory})
                    </p>
                    <p className="opacity-90 mt-0.5">
                      This report is routed strictly to our encrypted Safeguarding Queue.
                      Regular hostel managers cannot view it—only Platform Administrators
                      and explicitly authorized Safeguarding Officers can access it.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="cmp-title">
                  Subject *
                </label>
                <input
                  id="cmp-title"
                  type="text"
                  required
                  minLength={3}
                  maxLength={BLUEPRINT_LIMITS.COMPLAINT_TITLE_MAX}
                  value={complaintTitle}
                  onChange={(e) => setComplaintTitle(e.target.value)}
                  placeholder="Brief summary of the issue"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="cmp-desc">
                  Detailed Description *
                </label>
                <textarea
                  id="cmp-desc"
                  rows={4}
                  required
                  minLength={5}
                  maxLength={BLUEPRINT_LIMITS.COMPLAINT_DESC_MAX}
                  value={complaintDesc}
                  onChange={(e) => setComplaintDesc(e.target.value)}
                  placeholder="Include room/floor location, when it started, or safety details..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Optional Photo Evidence ({complaintPhotos.length}/3)
                  </span>
                  <label className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    {compressingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>Attach Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={compressingPhoto || complaintPhotos.length >= 3}
                      onChange={handleEvidenceUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                {complaintPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {complaintPhotos.map((src, idx) => (
                      <div key={`ev-${idx}`} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                        <img src={src} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setComplaintPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove photo"
                          className="absolute top-1 right-1 bg-slate-900/80 text-white rounded-md p-0.5 text-[10px]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submittingComplaint}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  {submittingComplaint ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Submit Ticket</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowComplaintForm(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 shadow-sm">
            <select
              aria-label="Filter tickets by category"
              value={filterTicketCategory}
              onChange={(e) => setFilterTicketCategory(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-xs sm:text-sm"
            >
              <option value="All">All 11 Categories</option>
              {ALL_COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter tickets by status"
              value={filterTicketStatus}
              onChange={(e) => setFilterTicketStatus(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-xs sm:text-sm"
            >
              <option value="All">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter tickets by priority"
              value={filterTicketPriority}
              onChange={(e) => setFilterTicketPriority(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-xs sm:text-sm"
            >
              <option value="All">All Priorities</option>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Ticket List */}
          {loadingData ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] p-10 text-center space-y-2">
              <ClipboardList className="w-8 h-8 mx-auto text-slate-400" />
              <p className="font-semibold text-slate-900 dark:text-white">
                No matching tickets found
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Click &quot;Raise Complaint / Report&quot; above whenever you need help from
                hostel staff or safeguarding officers.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTickets.map((t) => {
                const isExpanded = expandedTicketId === t.id;
                const messages = messagesByTicket[t.id] || [];
                const activeStepIndex = COMPLAINT_STATUSES.indexOf(t.status);

                return (
                  <article
                    key={t.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-3.5 shadow-sm"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono-tabular font-bold text-indigo-700 dark:text-indigo-300">
                            {t.trackingId}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {t.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{t.priority} Priority</span>
                          {t.source === 'safereport' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-semibold">
                                <Lock className="w-3 h-3" />
                                <span>Safeguarding Protected</span>
                              </span>
                            </>
                          )}
                          {t.privacyMode === 'anonymous' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                <EyeOff className="w-3 h-3" />
                                <span>Anonymous</span>
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                          {t.title}
                        </h3>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <div className={`text-sm font-bold ${getStatusAccentClass(t.status)}`}>
                          {t.status}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatTimestamp(t.createdAt)}
                        </div>
                      </div>
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {t.description}
                    </p>

                    {t.evidenceUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {t.evidenceUrls.map((url, idx) => (
                          <img
                            key={`${t.id}-ev-${idx}`}
                            src={url}
                            alt={`Ticket evidence ${idx + 1}`}
                            className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                          />
                        ))}
                      </div>
                    )}

                    {/* 5-Step Progress Timeline */}
                    <div className="grid grid-cols-5 gap-1.5 pt-2">
                      {COMPLAINT_STATUSES.map((step, idx) => {
                        const reached = idx <= activeStepIndex;
                        return (
                          <div key={step} className="space-y-1">
                            <div
                              className={`h-1.5 rounded-full ${
                                reached
                                  ? step === 'Escalated'
                                    ? 'bg-red-500'
                                    : 'bg-indigo-600 dark:bg-indigo-400'
                                  : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                            />
                            <div
                              className={`text-[10px] sm:text-[11px] truncate ${
                                reached
                                  ? 'font-semibold text-slate-900 dark:text-white'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {step}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {t.source === 'complaint' && t.assignedToName
                          ? `Assigned to: ${t.assignedToName}`
                          : t.source === 'safereport' && t.safeguardingNotes
                            ? `Safeguarding Update: ${t.safeguardingNotes}`
                            : 'Awaiting staff response'}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleToggleTicketThread(t)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{isExpanded ? 'Hide Messages' : 'Messages & Updates'}</span>
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                        {loadingMessagesId === t.id ? (
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Loading secure thread...</span>
                          </div>
                        ) : messages.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            No messages yet. Add a follow-up note for the assigned staff below.
                          </p>
                        ) : (
                          <div className="space-y-2.5 max-h-60 overflow-y-auto">
                            {messages.map((m) => (
                              <div
                                key={m.id}
                                className="rounded-xl bg-white dark:bg-[#0D1838] border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-900 dark:text-white">
                                    {m.senderName} ({m.senderRole})
                                  </span>
                                  <span className="text-slate-400 tabular-nums">
                                    {formatTimestamp(m.createdAt)}
                                  </span>
                                </div>
                                <p className="text-slate-700 dark:text-slate-300">{m.body}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.MESSAGE_BODY_MAX}
                            value={replyDraftByTicket[t.id] || ''}
                            onChange={(e) =>
                              setReplyDraftByTicket((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            placeholder="Write a reply..."
                            className="flex-1 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-2 text-xs sm:text-sm"
                          />
                          <button
                            type="button"
                            disabled={sendingReplyId === t.id}
                            onClick={() => handleSendReply(t)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                          >
                            {sendingReplyId === t.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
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

      {/* ========================
          SECTION D: HOSTEL COMMUNITY
          ======================== */}
      {section === 'community' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreatePost}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm"
          >
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Post to {hostel?.name || 'Hostel'} Community
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visible exclusively to approved residents &amp; management of your hostel.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="comm-cat">
                Topic
              </label>
              <select
                id="comm-cat"
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value as CommunityPostCategory)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
              >
                {COMMUNITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="comm-title">
                Headline *
              </label>
              <input
                id="comm-title"
                type="text"
                required
                minLength={2}
                maxLength={BLUEPRINT_LIMITS.POST_TITLE_MAX}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="e.g. Weekend cricket match or cab share"
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="comm-body">
                Message *
              </label>
              <textarea
                id="comm-body"
                rows={4}
                required
                minLength={2}
                maxLength={BLUEPRINT_LIMITS.POST_BODY_MAX}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Share an update, question, or event with fellow residents..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={creatingPost}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {creatingPost ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Publish Post</span>
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...COMMUNITY_CATEGORIES] as (CommunityPostCategory | 'All')[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCommunityFilter(cat)}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      communityFilter === cat
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-[#0D1838] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            {filteredPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] p-10 text-center space-y-2">
                <MessageSquare className="w-8 h-8 mx-auto text-slate-400" />
                <p className="font-semibold text-slate-900 dark:text-white">
                  Start the conversation
                </p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  No community posts in this topic yet.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post) => {
                  const isExpanded = expandedPostId === post.id;
                  const comments = commentsByPost[post.id] || [];
                  return (
                    <article
                      key={post.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-3 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          {post.pinned && (
                            <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300">
                              <Pin className="w-3.5 h-3.5" />
                              <span>Pinned</span>
                            </span>
                          )}
                          <span className="font-semibold text-teal-700 dark:text-teal-400">
                            {post.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
                            <User className="w-3 h-3" />
                            <span>{post.authorName}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatTimestamp(post.createdAt)}
                          </span>
                        </div>

                        {post.authorUid === profile.uid && (
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            aria-label="Delete post"
                            className="text-slate-400 hover:text-red-600 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        {post.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                        {post.body}
                      </p>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleTogglePostComments(post)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>
                            {isExpanded ? 'Hide Comments' : 'View & Add Comments'}
                          </span>
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                          {comments.length === 0 ? (
                            <p className="text-xs text-slate-500">No comments yet.</p>
                          ) : (
                            <div className="space-y-2">
                              {comments.map((c) => (
                                <div
                                  key={c.id}
                                  className="rounded-lg bg-white dark:bg-[#0D1838] border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs flex items-start justify-between gap-2"
                                >
                                  <div className="space-y-0.5">
                                    <div className="font-semibold text-slate-900 dark:text-white">
                                      {c.authorName}{' '}
                                      <span className="font-normal text-slate-400 tabular-nums">
                                        · {formatTimestamp(c.createdAt)}
                                      </span>
                                    </div>
                                    <p className="text-slate-700 dark:text-slate-300">{c.body}</p>
                                  </div>
                                  {c.authorUid === profile.uid && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(post.id, c.id)}
                                      className="text-slate-400 hover:text-red-600"
                                      aria-label="Delete comment"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex gap-2">
                            <input
                              type="text"
                              maxLength={BLUEPRINT_LIMITS.COMMENT_BODY_MAX}
                              value={commentDraftByPost[post.id] || ''}
                              onChange={(e) =>
                                setCommentDraftByPost((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value,
                                }))
                              }
                              placeholder="Write a comment..."
                              className="flex-1 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-2 text-xs sm:text-sm"
                            />
                            <button
                              type="button"
                              disabled={sendingCommentPostId === post.id}
                              onClick={() => handleAddComment(post)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Post</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================
          SECTION E: MESS & FOOD
          ======================== */}
      {section === 'mess' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Mess &amp; Dining Schedule
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Daily meal timings and weekly menu for {hostel?.name || 'your hostel'}.
                </p>
              </div>
              <button
                type="button"
                onClick={openMessComplaintShortcut}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs sm:text-sm font-semibold self-start sm:self-auto"
              >
                <Utensils className="w-4 h-4" />
                <span>Report Food / Mess Issue</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  label: 'Breakfast',
                  time: messMenu?.breakfastTime || '7:30 AM – 9:30 AM',
                  icon: Coffee,
                },
                {
                  label: 'Lunch',
                  time: messMenu?.lunchTime || '12:30 PM – 2:30 PM',
                  icon: Utensils,
                },
                {
                  label: 'Evening Snacks',
                  time: messMenu?.snacksTime || '5:00 PM – 6:00 PM',
                  icon: Clock,
                },
                {
                  label: 'Dinner',
                  time: messMenu?.dinnerTime || '7:45 PM – 9:45 PM',
                  icon: CalendarDays,
                },
              ].map((slot) => {
                const Icon = slot.icon;
                return (
                  <div
                    key={slot.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] p-3.5 space-y-1"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      <Icon className="w-3.5 h-3.5" />
                      <span>{slot.label}</span>
                    </div>
                    <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {slot.time}
                    </div>
                  </div>
                );
              })}
            </div>

            {messMenu?.specialNote && (
              <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/60 p-3.5 text-xs sm:text-sm text-teal-950 dark:text-teal-200">
                <span className="font-semibold">Kitchen Note: </span>
                {messMenu.specialNote}
              </div>
            )}

            {/* Day Selector Tabs */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeMessDays.map((d) => (
                <button
                  key={d.day}
                  type="button"
                  onClick={() => setSelectedMessDay(d.day)}
                  className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selectedMessDay === d.day
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {d.day}
                  {d.day === todayDayName ? ' (Today)' : ''}
                </button>
              ))}
            </div>

            {activeMessSchedule && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { meal: 'Breakfast', items: activeMessSchedule.breakfast },
                  { meal: 'Lunch', items: activeMessSchedule.lunch },
                  { meal: 'Snacks', items: activeMessSchedule.snacks },
                  { meal: 'Dinner', items: activeMessSchedule.dinner },
                ].map((m) => (
                  <div
                    key={m.meal}
                    className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-1.5"
                  >
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      {m.meal}
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                      {m.items || 'Menu not updated yet'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {messNotices.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-3 shadow-sm">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Food &amp; Mess Announcements
              </h3>
              <div className="space-y-2.5">
                {messNotices.map((mn) => (
                  <div
                    key={mn.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-teal-700 dark:text-teal-400">
                        {mn.priority}
                      </span>
                      <span className="tabular-nums">{formatTimestamp(mn.createdAt)}</span>
                    </div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">
                      {mn.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{mn.body}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
