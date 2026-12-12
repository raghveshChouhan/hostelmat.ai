import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  CommunityComment,
  CommunityPost,
  CommunityPostCategory,
  ComplaintCategory,
  ComplaintPrivacyMode,
  ComplaintStatus,
  HostelComplaint,
  HostelMessMenu,
  HostelNotice,
  HostelStaff,
  MaintenanceRequest,
  MaintenanceStatus,
  MessDaySchedule,
  NoticeCategory,
  NoticePriority,
  OperationalComplaintCategory,
  PriorityLevel,
  SAFEGUARDING_COMPLAINT_CATEGORIES,
  SafeReport,
  SafeReportCategory,
  SafeguardingComplaintCategory,
  StaffRole,
  TicketMessage,
  UnifiedTicket,
  UserProfile,
} from '../types';

function createDocId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateTrackingId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `HM-${code}`;
}

export function isSafeguardingCategory(
  category: ComplaintCategory | SafeReportCategory
): category is SafeguardingComplaintCategory {
  return (SAFEGUARDING_COMPLAINT_CATEGORIES as string[]).includes(category);
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function formatTimestamp(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// ========================
// 1. NOTICE BOARD
// ========================
export async function fetchHostelNotices(hostelId: string): Promise<HostelNotice[]> {
  if (!hostelId) return [];
  const path = `hostels/${hostelId}/notices`;
  try {
    const q = query(
      collection(db, 'hostels', hostelId, 'notices'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          hostelId: String(data.hostelId ?? hostelId),
          title: String(data.title ?? ''),
          category: (data.category as NoticeCategory) || 'General',
          priority: (data.priority as NoticePriority) || 'Normal',
          body: String(data.body ?? ''),
          attachmentUrl: String(data.attachmentUrl ?? ''),
          pinned: Boolean(data.pinned),
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? ''),
          isSample: Boolean(data.isSample),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return toMillis(b.createdAt) - toMillis(a.createdAt);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createHostelNotice(params: {
  hostelId: string;
  author: UserProfile;
  title: string;
  category: NoticeCategory;
  priority: NoticePriority;
  body: string;
  attachmentUrl?: string;
  pinned?: boolean;
}): Promise<string> {
  const title = params.title.trim().slice(0, BLUEPRINT_LIMITS.NOTICE_TITLE_MAX);
  const body = params.body.trim().slice(0, BLUEPRINT_LIMITS.NOTICE_BODY_MAX);
  const attachmentUrl = (params.attachmentUrl || '').trim().slice(0, 180000);
  if (title.length < 2 || body.length < 2) {
    throw new Error('Notice title and message must be at least 2 characters.');
  }

  const noticeId = createDocId('notice');
  const path = `hostels/${params.hostelId}/notices/${noticeId}`;
  try {
    await setDoc(doc(db, 'hostels', params.hostelId, 'notices', noticeId), {
      hostelId: params.hostelId,
      title,
      category: params.category,
      priority: params.priority,
      body,
      attachmentUrl,
      pinned: Boolean(params.pinned || params.category === 'Pinned'),
      authorUid: params.author.uid,
      authorName: params.author.name,
      isSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return noticeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHostelNotice(params: {
  hostelId: string;
  noticeId: string;
  title: string;
  category: NoticeCategory;
  priority: NoticePriority;
  body: string;
  attachmentUrl: string;
  pinned: boolean;
}): Promise<void> {
  const path = `hostels/${params.hostelId}/notices/${params.noticeId}`;
  try {
    await updateDoc(doc(db, 'hostels', params.hostelId, 'notices', params.noticeId), {
      title: params.title.trim().slice(0, BLUEPRINT_LIMITS.NOTICE_TITLE_MAX),
      category: params.category,
      priority: params.priority,
      body: params.body.trim().slice(0, BLUEPRINT_LIMITS.NOTICE_BODY_MAX),
      attachmentUrl: params.attachmentUrl.trim().slice(0, 180000),
      pinned: params.pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHostelNotice(hostelId: string, noticeId: string): Promise<void> {
  const path = `hostels/${hostelId}/notices/${noticeId}`;
  try {
    await deleteDoc(doc(db, 'hostels', hostelId, 'notices', noticeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ========================
// 2. COMPLAINTS & SAFESPACE
// ========================
function mapComplaintDoc(id: string, data: Record<string, unknown>): HostelComplaint {
  return {
    id,
    source: 'complaint',
    trackingId: String(data.trackingId ?? ''),
    hostelId: String(data.hostelId ?? ''),
    authorUid: String(data.authorUid ?? ''),
    authorDisplayName: String(data.authorDisplayName ?? 'Resident'),
    category: (data.category as OperationalComplaintCategory) || 'Other Complaints',
    priority: (data.priority as PriorityLevel) || 'Medium',
    privacyMode: (data.privacyMode as ComplaintPrivacyMode) || 'standard',
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    evidenceUrls: Array.isArray(data.evidenceUrls) ? data.evidenceUrls.map(String) : [],
    status: (data.status as ComplaintStatus) || 'Submitted',
    assignedToName: String(data.assignedToName ?? ''),
    isSample: Boolean(data.isSample),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

function mapSafeReportDoc(id: string, data: Record<string, unknown>): SafeReport {
  return {
    id,
    source: 'safereport',
    trackingId: String(data.trackingId ?? ''),
    authorUid: String(data.authorUid ?? ''),
    authorDisplayName: String(data.authorDisplayName ?? 'Anonymous Resident'),
    hostelId: String(data.hostelId ?? ''),
    category: (data.category as SafeReportCategory) || 'Bullying and Ragging',
    priority: (data.priority as PriorityLevel) || 'High',
    privacyMode: data.privacyMode === 'confidential' ? 'confidential' : 'anonymous',
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    evidenceUrls: Array.isArray(data.evidenceUrls) ? data.evidenceUrls.map(String) : [],
    status: (data.status as ComplaintStatus) || 'Submitted',
    safeguardingNotes: String(data.safeguardingNotes ?? ''),
    isSample: Boolean(data.isSample),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

/**
 * Automatically routes sensitive Bullying/Ragging & Harassment/Discrimination tickets
 * into the safeguarding-only `/safeReports` collection so regular managers cannot inspect them.
 */
export async function submitHostelTicket(params: {
  student: UserProfile;
  hostelId: string;
  category: ComplaintCategory | SafeReportCategory;
  priority: PriorityLevel;
  privacyMode: ComplaintPrivacyMode;
  title: string;
  description: string;
  evidenceUrls?: string[];
}): Promise<{ id: string; trackingId: string; routedToSafeguarding: boolean }> {
  const title = params.title.trim().slice(0, BLUEPRINT_LIMITS.COMPLAINT_TITLE_MAX);
  const description = params.description.trim().slice(0, BLUEPRINT_LIMITS.SAFEREPORT_DESC_MAX);
  const evidenceUrls = (params.evidenceUrls || [])
    .map((u) => u.trim())
    .filter((u) => u.length > 0 && u.length <= 180000)
    .slice(0, 3);

  if (title.length < 3) {
    throw new Error('Please enter a subject of at least 3 characters.');
  }
  if (description.length < 5) {
    throw new Error('Please describe the issue (at least 5 characters).');
  }

  const trackingId = generateTrackingId();
  const safeguarding =
    isSafeguardingCategory(params.category) ||
    params.category === 'Safety Threat' ||
    params.category === 'Staff Misconduct' ||
    params.category === 'Other';

  if (safeguarding) {
    const reportId = createDocId('safe');
    const resolvedPrivacy: 'confidential' | 'anonymous' =
      params.privacyMode === 'confidential' ? 'confidential' : 'anonymous';
    const authorDisplayName =
      resolvedPrivacy === 'anonymous'
        ? 'Anonymous Resident'
        : `${params.student.name}${params.student.room ? ` (Room ${params.student.room})` : ''}`.slice(
            0,
            100
          );

    const path = `safeReports/${reportId}`;
    try {
      await setDoc(doc(db, 'safeReports', reportId), {
        trackingId,
        authorUid: params.student.uid,
        authorDisplayName,
        hostelId: params.hostelId,
        category: params.category,
        priority: params.priority,
        privacyMode: resolvedPrivacy,
        title,
        description,
        evidenceUrls,
        status: 'Submitted',
        safeguardingNotes: '',
        isSample: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id: reportId, trackingId, routedToSafeguarding: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const complaintId = createDocId('cmp');
  const authorDisplayName =
    params.privacyMode === 'anonymous'
      ? 'Anonymous Resident'
      : `${params.student.name}${params.student.room ? ` (Room ${params.student.room})` : ''}`.slice(
          0,
          100
        );

  const path = `hostels/${params.hostelId}/complaints/${complaintId}`;
  try {
    await setDoc(doc(db, 'hostels', params.hostelId, 'complaints', complaintId), {
      trackingId,
      hostelId: params.hostelId,
      authorUid: params.student.uid,
      authorDisplayName,
      category: params.category,
      priority: params.priority,
      privacyMode: params.privacyMode,
      title,
      description: description.slice(0, BLUEPRINT_LIMITS.COMPLAINT_DESC_MAX),
      evidenceUrls,
      status: 'Submitted',
      assignedToName: '',
      isSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: complaintId, trackingId, routedToSafeguarding: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchStudentTickets(
  hostelId: string,
  studentUid: string
): Promise<UnifiedTicket[]> {
  if (!hostelId || !studentUid) return [];
  const complaintsPath = `hostels/${hostelId}/complaints`;
  const [complaintsSnap, safeSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, 'hostels', hostelId, 'complaints'),
        where('authorUid', '==', studentUid),
        limit(50)
      )
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, complaintsPath)),
    getDocs(
      query(
        collection(db, 'safeReports'),
        where('authorUid', '==', studentUid),
        where('hostelId', '==', hostelId),
        limit(50)
      )
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'safeReports')),
  ]);

  const list: UnifiedTicket[] = [
    ...complaintsSnap.docs.map((d) => mapComplaintDoc(d.id, d.data() as Record<string, unknown>)),
    ...safeSnap.docs.map((d) => mapSafeReportDoc(d.id, d.data() as Record<string, unknown>)),
  ];
  return list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export async function fetchManagerComplaints(hostelId: string): Promise<HostelComplaint[]> {
  if (!hostelId) return [];
  const path = `hostels/${hostelId}/complaints`;
  try {
    const q = query(
      collection(db, 'hostels', hostelId, 'complaints'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapComplaintDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSafeguardingReports(options: {
  hostelId?: string;
  isAdmin?: boolean;
}): Promise<SafeReport[]> {
  try {
    const q = options.isAdmin
      ? options.hostelId
        ? query(
            collection(db, 'safeReports'),
            where('hostelId', '==', options.hostelId),
            limit(100)
          )
        : query(collection(db, 'safeReports'), limit(100))
      : query(
          collection(db, 'safeReports'),
          where('hostelId', '==', options.hostelId || ''),
          limit(100)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSafeReportDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'safeReports');
  }
}

export async function updateComplaintStatus(params: {
  hostelId: string;
  complaintId: string;
  status: ComplaintStatus;
  assignedToName: string;
}): Promise<void> {
  const path = `hostels/${params.hostelId}/complaints/${params.complaintId}`;
  try {
    await updateDoc(doc(db, 'hostels', params.hostelId, 'complaints', params.complaintId), {
      status: params.status,
      assignedToName: params.assignedToName.trim().slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSafeReportStatus(params: {
  reportId: string;
  status: ComplaintStatus;
  safeguardingNotes: string;
}): Promise<void> {
  const path = `safeReports/${params.reportId}`;
  try {
    await updateDoc(doc(db, 'safeReports', params.reportId), {
      status: params.status,
      safeguardingNotes: params.safeguardingNotes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchTicketMessages(
  ticket: UnifiedTicket
): Promise<TicketMessage[]> {
  const colRef =
    ticket.source === 'safereport'
      ? collection(db, 'safeReports', ticket.id, 'messages')
      : collection(db, 'hostels', ticket.hostelId, 'complaints', ticket.id, 'messages');
  const path =
    ticket.source === 'safereport'
      ? `safeReports/${ticket.id}/messages`
      : `hostels/${ticket.hostelId}/complaints/${ticket.id}/messages`;
  try {
    const q = query(colRef, orderBy('createdAt', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        senderUid: String(data.senderUid ?? ''),
        senderName: String(data.senderName ?? ''),
        senderRole: (data.senderRole as TicketMessage['senderRole']) || 'student',
        body: String(data.body ?? ''),
        createdAt: data.createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendTicketMessage(params: {
  ticket: UnifiedTicket;
  senderUid: string;
  senderName: string;
  senderRole: TicketMessage['senderRole'];
  body: string;
}): Promise<void> {
  const cleanBody = params.body.trim().slice(0, BLUEPRINT_LIMITS.MESSAGE_BODY_MAX);
  if (!cleanBody) throw new Error('Message cannot be empty.');
  const msgId = createDocId('msg');
  const docRef =
    params.ticket.source === 'safereport'
      ? doc(db, 'safeReports', params.ticket.id, 'messages', msgId)
      : doc(
          db,
          'hostels',
          params.ticket.hostelId,
          'complaints',
          params.ticket.id,
          'messages',
          msgId
        );
  const path =
    params.ticket.source === 'safereport'
      ? `safeReports/${params.ticket.id}/messages/${msgId}`
      : `hostels/${params.ticket.hostelId}/complaints/${params.ticket.id}/messages/${msgId}`;
  try {
    await setDoc(docRef, {
      senderUid: params.senderUid,
      senderName: params.senderName.trim().slice(0, 100) || 'User',
      senderRole: params.senderRole,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ========================
// 3. MAINTENANCE REQUESTS
// ========================
export async function fetchMaintenanceRequests(
  hostelId: string
): Promise<MaintenanceRequest[]> {
  if (!hostelId) return [];
  const path = `hostels/${hostelId}/maintenance`;
  try {
    const q = query(
      collection(db, 'hostels', hostelId, 'maintenance'),
      orderBy('createdAt', 'desc'),
      limit(80)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        hostelId: String(data.hostelId ?? hostelId),
        title: String(data.title ?? ''),
        area: String(data.area ?? ''),
        category: String(data.category ?? ''),
        priority: (data.priority as PriorityLevel) || 'Medium',
        status: (data.status as MaintenanceStatus) || 'Open',
        assignedStaff: String(data.assignedStaff ?? ''),
        description: String(data.description ?? ''),
        reportedByUid: String(data.reportedByUid ?? ''),
        reportedByName: String(data.reportedByName ?? ''),
        isSample: Boolean(data.isSample),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMaintenanceRequest(params: {
  hostelId: string;
  reporter: UserProfile;
  title: string;
  area: string;
  category: string;
  priority: PriorityLevel;
  assignedStaff?: string;
  description: string;
}): Promise<string> {
  const title = params.title.trim().slice(0, 140);
  if (title.length < 2) throw new Error('Maintenance title is required.');
  const reqId = createDocId('mnt');
  const path = `hostels/${params.hostelId}/maintenance/${reqId}`;
  try {
    await setDoc(doc(db, 'hostels', params.hostelId, 'maintenance', reqId), {
      hostelId: params.hostelId,
      title,
      area: params.area.trim().slice(0, 120),
      category: params.category.trim().slice(0, 80),
      priority: params.priority,
      status: 'Open',
      assignedStaff: (params.assignedStaff || '').trim().slice(0, 100),
      description: params.description.trim().slice(0, 1200),
      reportedByUid: params.reporter.uid,
      reportedByName: params.reporter.name,
      isSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMaintenanceRequest(params: {
  hostelId: string;
  requestId: string;
  status: MaintenanceStatus;
  assignedStaff: string;
  priority: PriorityLevel;
  title: string;
  area: string;
  category: string;
  description: string;
}): Promise<void> {
  const path = `hostels/${params.hostelId}/maintenance/${params.requestId}`;
  try {
    await updateDoc(doc(db, 'hostels', params.hostelId, 'maintenance', params.requestId), {
      title: params.title.trim().slice(0, 140),
      area: params.area.trim().slice(0, 120),
      category: params.category.trim().slice(0, 80),
      priority: params.priority,
      status: params.status,
      assignedStaff: params.assignedStaff.trim().slice(0, 100),
      description: params.description.trim().slice(0, 1200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMaintenanceRequest(
  hostelId: string,
  requestId: string
): Promise<void> {
  const path = `hostels/${hostelId}/maintenance/${requestId}`;
  try {
    await deleteDoc(doc(db, 'hostels', hostelId, 'maintenance', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ========================
// 4. MESS MENU MANAGEMENT
// ========================
export const DEFAULT_WEEKLY_MENU_DAYS: MessDaySchedule[] = [
  { day: 'Monday', breakfast: 'Idli, Vada, Sambar & Chutney', lunch: 'Steamed Rice, Dal Tadka, Mix Veg, Curd', snacks: 'Masala Chai & Samosa', dinner: 'Phulka, Paneer Butter Masala, Jeera Rice' },
  { day: 'Tuesday', breakfast: 'Aloo Paratha, Curd & Pickle', lunch: 'Rajma Chawal, Boondi Raita, Salad', snacks: 'Bhel Puri & Coffee', dinner: 'Chapati, Aloo Gobi, Dal Fry, Rice' },
  { day: 'Wednesday', breakfast: 'Masala Dosa, Sambar & Tea', lunch: 'Lemon Rice, Dal Palak, Bhindi Fry', snacks: 'Pakora & Mint Chutney', dinner: 'Roti, Chole Masala, Pulao, Sweet' },
  { day: 'Thursday', breakfast: 'Poha, Boiled Eggs / Sprouts & Milk', lunch: 'Kadhi Pakora, Steamed Rice, Aloo Jeera', snacks: 'Veg Sandwich & Chai', dinner: 'Chapati, Veg Kurma, Dal Makhani, Rice' },
  { day: 'Friday', breakfast: 'Upma, Banana & Filter Coffee', lunch: 'Sambar Rice, Cabbage Poriyal, Curd', snacks: 'Pani Puri / Bread Roll & Tea', dinner: 'Butter Naan, Matar Paneer, Veg Biryani' },
  { day: 'Saturday', breakfast: 'Chole Bhature & Lassi', lunch: 'Khichdi, Papad, Baingan Bharta, Curd', snacks: 'Sweet Corn & Ginger Tea', dinner: 'Chapati, Egg Curry / Veg Kofta, Rice' },
  { day: 'Sunday', breakfast: 'Puri Bhaji, Halwa & Masala Chai', lunch: 'Special Veg Dum Biryani, Raita, Gulab Jamun', snacks: 'Biscuits & Hot Chocolate / Tea', dinner: 'Light Phulka, Moong Dal, Jeera Rice' },
];

export async function fetchHostelMessMenu(hostelId: string): Promise<HostelMessMenu | null> {
  if (!hostelId) return null;
  const path = `hostels/${hostelId}/messMenu/weekly`;
  try {
    const snap = await getDoc(doc(db, 'hostels', hostelId, 'messMenu', 'weekly'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      hostelId: String(data.hostelId ?? hostelId),
      breakfastTime: String(data.breakfastTime ?? '7:30 AM – 9:30 AM'),
      lunchTime: String(data.lunchTime ?? '12:30 PM – 2:30 PM'),
      snacksTime: String(data.snacksTime ?? '5:00 PM – 6:00 PM'),
      dinnerTime: String(data.dinnerTime ?? '7:45 PM – 9:45 PM'),
      specialNote: String(data.specialNote ?? ''),
      days: Array.isArray(data.days) ? (data.days as MessDaySchedule[]) : DEFAULT_WEEKLY_MENU_DAYS,
      updatedByUid: String(data.updatedByUid ?? ''),
      isSample: Boolean(data.isSample),
      updatedAt: data.updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveHostelMessMenu(params: {
  hostelId: string;
  updatedByUid: string;
  breakfastTime: string;
  lunchTime: string;
  snacksTime: string;
  dinnerTime: string;
  specialNote: string;
  days: MessDaySchedule[];
}): Promise<void> {
  if (params.days.length !== 7) {
    throw new Error('Weekly mess menu must have all 7 days.');
  }
  const path = `hostels/${params.hostelId}/messMenu/weekly`;
  try {
    await setDoc(doc(db, 'hostels', params.hostelId, 'messMenu', 'weekly'), {
      hostelId: params.hostelId,
      breakfastTime: params.breakfastTime.trim().slice(0, 60),
      lunchTime: params.lunchTime.trim().slice(0, 60),
      snacksTime: params.snacksTime.trim().slice(0, 60),
      dinnerTime: params.dinnerTime.trim().slice(0, 60),
      specialNote: params.specialNote.trim().slice(0, 400),
      days: params.days.map((d) => ({
        day: d.day.trim().slice(0, 24),
        breakfast: d.breakfast.trim().slice(0, 200),
        lunch: d.lunch.trim().slice(0, 200),
        snacks: d.snacks.trim().slice(0, 200),
        dinner: d.dinner.trim().slice(0, 200),
      })),
      updatedByUid: params.updatedByUid,
      isSample: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ========================
// 5. HOSTEL COMMUNITY
// ========================
export async function fetchCommunityPosts(hostelId: string): Promise<CommunityPost[]> {
  if (!hostelId) return [];
  const path = `hostels/${hostelId}/communityPosts`;
  try {
    const q = query(
      collection(db, 'hostels', hostelId, 'communityPosts'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          hostelId: String(data.hostelId ?? hostelId),
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? 'Resident'),
          authorRole: (data.authorRole as CommunityPost['authorRole']) || 'student',
          category: (data.category as CommunityPostCategory) || 'Discussion',
          title: String(data.title ?? ''),
          body: String(data.body ?? ''),
          pinned: Boolean(data.pinned),
          isSample: Boolean(data.isSample),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return toMillis(b.createdAt) - toMillis(a.createdAt);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCommunityPost(params: {
  hostelId: string;
  author: UserProfile;
  category: CommunityPostCategory;
  title: string;
  body: string;
  pinned?: boolean;
}): Promise<string> {
  const title = params.title.trim().slice(0, BLUEPRINT_LIMITS.POST_TITLE_MAX);
  const body = params.body.trim().slice(0, BLUEPRINT_LIMITS.POST_BODY_MAX);
  if (title.length < 2 || body.length < 2) {
    throw new Error('Post title and content must be at least 2 characters.');
  }
  const postId = createDocId('post');
  const path = `hostels/${params.hostelId}/communityPosts/${postId}`;
  const authorRole: CommunityPost['authorRole'] =
    params.author.role === 'admin'
      ? 'admin'
      : params.author.role === 'manager'
        ? 'manager'
        : 'student';

  try {
    await setDoc(doc(db, 'hostels', params.hostelId, 'communityPosts', postId), {
      hostelId: params.hostelId,
      authorUid: params.author.uid,
      authorName: params.author.name,
      authorRole,
      category: params.category,
      title,
      body,
      pinned: authorRole === 'student' ? false : Boolean(params.pinned),
      isSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePinCommunityPost(
  hostelId: string,
  postId: string,
  pinned: boolean
): Promise<void> {
  const path = `hostels/${hostelId}/communityPosts/${postId}`;
  try {
    await updateDoc(doc(db, 'hostels', hostelId, 'communityPosts', postId), {
      pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityPost(hostelId: string, postId: string): Promise<void> {
  const path = `hostels/${hostelId}/communityPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'hostels', hostelId, 'communityPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchPostComments(
  hostelId: string,
  postId: string
): Promise<CommunityComment[]> {
  const path = `hostels/${hostelId}/communityPosts/${postId}/comments`;
  try {
    const q = query(
      collection(db, 'hostels', hostelId, 'communityPosts', postId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorUid: String(data.authorUid ?? ''),
        authorName: String(data.authorName ?? 'Resident'),
        authorRole: (data.authorRole as CommunityComment['authorRole']) || 'student',
        body: String(data.body ?? ''),
        createdAt: data.createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPostComment(params: {
  hostelId: string;
  postId: string;
  author: UserProfile;
  body: string;
}): Promise<void> {
  const body = params.body.trim().slice(0, BLUEPRINT_LIMITS.COMMENT_BODY_MAX);
  if (!body) throw new Error('Comment cannot be empty.');
  const commentId = createDocId('cmt');
  const path = `hostels/${params.hostelId}/communityPosts/${params.postId}/comments/${commentId}`;
  try {
    await setDoc(
      doc(db, 'hostels', params.hostelId, 'communityPosts', params.postId, 'comments', commentId),
      {
        authorUid: params.author.uid,
        authorName: params.author.name,
        authorRole: params.author.role,
        body,
        createdAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePostComment(
  hostelId: string,
  postId: string,
  commentId: string
): Promise<void> {
  const path = `hostels/${hostelId}/communityPosts/${postId}/comments/${commentId}`;
  try {
    await deleteDoc(
      doc(db, 'hostels', hostelId, 'communityPosts', postId, 'comments', commentId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ========================
// 6. STAFF & SAFEGUARDING
// ========================
export async function fetchHostelStaff(hostelId: string): Promise<HostelStaff[]> {
  if (!hostelId) return [];
  const path = `hostels/${hostelId}/staff`;
  try {
    const q = query(collection(db, 'hostels', hostelId, 'staff'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        hostelId: String(data.hostelId ?? hostelId),
        name: String(data.name ?? ''),
        role: (data.role as StaffRole) || 'Caretaker',
        phone: String(data.phone ?? ''),
        email: String(data.email ?? ''),
        shift: String(data.shift ?? ''),
        status: data.status === 'inactive' ? 'inactive' : 'active',
        isSafeguardingAuthorized: Boolean(data.isSafeguardingAuthorized),
        linkedUid: String(data.linkedUid ?? ''),
        isSample: Boolean(data.isSample),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveHostelStaff(params: {
  hostelId: string;
  staffId?: string;
  name: string;
  role: StaffRole;
  phone: string;
  email: string;
  shift: string;
  status: 'active' | 'inactive';
  isSafeguardingAuthorized?: boolean;
  linkedUid?: string;
  canSetSafeguardingAuth?: boolean;
}): Promise<string> {
  const name = params.name.trim().slice(0, 100);
  if (name.length < 2) throw new Error('Staff name must be at least 2 characters.');
  const staffId = params.staffId || (params.linkedUid?.trim() || createDocId('staff'));
  const path = `hostels/${params.hostelId}/staff/${staffId}`;
  try {
    if (params.staffId) {
      const payload: Record<string, unknown> = {
        name,
        role: params.role,
        phone: params.phone.trim().slice(0, 24),
        email: params.email.trim().slice(0, 160),
        shift: params.shift.trim().slice(0, 80),
        status: params.status,
        linkedUid: (params.linkedUid || '').trim().slice(0, 128),
        updatedAt: serverTimestamp(),
      };
      if (params.canSetSafeguardingAuth) {
        payload.isSafeguardingAuthorized = Boolean(params.isSafeguardingAuthorized);
      }
      await updateDoc(doc(db, 'hostels', params.hostelId, 'staff', staffId), payload);
    } else {
      await setDoc(doc(db, 'hostels', params.hostelId, 'staff', staffId), {
        hostelId: params.hostelId,
        name,
        role: params.role,
        phone: params.phone.trim().slice(0, 24),
        email: params.email.trim().slice(0, 160),
        shift: params.shift.trim().slice(0, 80),
        status: params.status,
        isSafeguardingAuthorized: params.canSetSafeguardingAuth
          ? Boolean(params.isSafeguardingAuthorized)
          : false,
        linkedUid: (params.linkedUid || '').trim().slice(0, 128),
        isSample: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return staffId;
  } catch (error) {
    handleFirestoreError(
      error,
      params.staffId ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteHostelStaff(hostelId: string, staffId: string): Promise<void> {
  const path = `hostels/${hostelId}/staff/${staffId}`;
  try {
    await deleteDoc(doc(db, 'hostels', hostelId, 'staff', staffId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkCallerSafeguardingStatus(
  hostelId: string,
  uid: string
): Promise<boolean> {
  if (!hostelId || !uid) return false;
  try {
    const snap = await getDoc(doc(db, 'hostels', hostelId, 'staff', uid));
    if (!snap.exists()) return false;
    const data = snap.data();
    return Boolean(data.isSafeguardingAuthorized) && data.status === 'active';
  } catch {
    return false;
  }
}
