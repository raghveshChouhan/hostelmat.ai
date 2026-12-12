import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  DoorOpen,
  Edit3,
  Home,
  ImagePlus,
  Loader2,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  PlusCircle,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  UserX,
  Utensils,
  Wrench,
  XCircle,
} from 'lucide-react';
import { getReadableErrorMessage } from '../firebase';
import {
  fetchHostelDetails,
  fetchHostelStudents,
  fetchSampleResidents,
  updateStudentApprovalStatus,
  updateStudentRoomAssignment,
} from '../services/hostelService';
import {
  compressPhotoFileToDataUrl,
  deletePropertyRoom,
  fetchManagerProperties,
  fetchPropertyRooms,
  managerSubmitProperty,
  managerUpdateProperty,
  managerUpdatePropertyAvailability,
  PropertySubmissionInput,
  savePropertyRoom,
  syncPropertyCapacityFromRooms,
} from '../services/propertyService';
import {
  confirmBookingTransaction,
  fetchManagerBookings,
  rejectBookingRequest,
} from '../services/bookingService';
import {
  addPostComment,
  checkCallerSafeguardingStatus,
  createCommunityPost,
  createHostelNotice,
  createMaintenanceRequest,
  DEFAULT_WEEKLY_MENU_DAYS,
  deleteCommunityPost,
  deleteHostelNotice,
  deleteHostelStaff,
  deleteMaintenanceRequest,
  deletePostComment,
  fetchCommunityPosts,
  fetchHostelMessMenu,
  fetchHostelNotices,
  fetchHostelStaff,
  fetchMaintenanceRequests,
  fetchManagerComplaints,
  fetchPostComments,
  fetchSafeguardingReports,
  fetchTicketMessages,
  formatTimestamp,
  saveHostelMessMenu,
  saveHostelStaff,
  sendTicketMessage,
  togglePinCommunityPost,
  updateComplaintStatus,
  updateHostelNotice,
  updateMaintenanceRequest,
  updateSafeReportStatus,
} from '../services/workspaceService';
import {
  ApprovalStatus,
  AppRoute,
  BLUEPRINT_LIMITS,
  BookingRequest,
  BookingStatus,
  COMMUNITY_CATEGORIES,
  COMPLAINT_STATUSES,
  CommunityComment,
  CommunityPost,
  CommunityPostCategory,
  ComplaintStatus,
  Hostel,
  HostelComplaint,
  HostelNotice,
  HostelStaff,
  MAINTENANCE_STATUSES,
  MaintenanceRequest,
  MaintenanceStatus,
  MessDaySchedule,
  NOTICE_CATEGORIES,
  NOTICE_PRIORITIES,
  NoticeCategory,
  NoticePriority,
  PRIORITY_LEVELS,
  PriorityLevel,
  PropertyRoom,
  ROOM_TYPES,
  RoomType,
  SafeReport,
  SampleResident,
  STAFF_ROLES,
  StaffRole,
  TicketMessage,
  UnifiedTicket,
  UserProfile,
} from '../types';
import { PropertyForm } from './PropertyForm';

interface ManagerDashboardProps {
  profile: UserProfile;
  hostel: Hostel | null;
  loadingHostel: boolean;
  onNavigate: (route: AppRoute) => void;
}

type ManagerTab =
  | 'overview'
  | 'properties'
  | 'add-property'
  | 'rooms'
  | 'availability'
  | 'bookings'
  | 'students'
  | 'complaints'
  | 'maintenance'
  | 'notices'
  | 'mess'
  | 'community'
  | 'staff'
  | 'settings';

type StudentFilter = 'pending' | 'approved' | 'rejected' | 'all';
type BookingFilter = 'pending' | 'confirmed' | 'rejected' | 'all';

function formatStatusText(status: Hostel['status']): string {
  switch (status) {
    case 'approved':
      return 'Approved & Live';
    case 'changes_requested':
      return 'Corrections Requested';
    case 'rejected':
      return 'Rejected';
    case 'suspended':
      return 'Suspended';
    default:
      return 'Pending Admin Review';
  }
}

export function ManagerDashboard({
  profile,
  hostel: assignedHostel,
  onNavigate,
}: ManagerDashboardProps) {
  const [activeTab, setActiveTab] = useState<ManagerTab>('overview');
  const [properties, setProperties] = useState<Hostel[]>([]);
  const [loadingProps, setLoadingProps] = useState(true);
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [editingProperty, setEditingProperty] = useState<Hostel | null>(null);

  // Rooms & Availability
  const [rooms, setRooms] = useState<PropertyRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [roomType, setRoomType] = useState<RoomType>('Double');
  const [roomTotalBeds, setRoomTotalBeds] = useState('2');
  const [roomOccupiedBeds, setRoomOccupiedBeds] = useState('0');
  const [roomRent, setRoomRent] = useState('8000');
  const [roomAvailable, setRoomAvailable] = useState(true);
  const [roomNotes, setRoomNotes] = useState('');
  const [savingRoom, setSavingRoom] = useState(false);
  const [availTotalCap, setAvailTotalCap] = useState('0');
  const [availBedsCount, setAvailBedsCount] = useState('0');
  const [savingAvail, setSavingAvail] = useState(false);

  // Bookings
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('pending');
  const [bookingRoomsByProp, setBookingRoomsByProp] = useState<Record<string, PropertyRoom[]>>({});
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState<Record<string, string>>({});
  const [managerResponseByBooking, setManagerResponseByBooking] = useState<Record<string, string>>({});
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  // Students + Sample Residents
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [sampleResidents, setSampleResidents] = useState<SampleResident[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('pending');
  const [updatingStudentUid, setUpdatingStudentUid] = useState<string | null>(null);
  const [roomEditByStudent, setRoomEditByStudent] = useState<Record<string, string>>({});

  // Hostel Workspace Data (Complaints, Notices, Maintenance, Mess, Community, Staff)
  const [complaints, setComplaints] = useState<HostelComplaint[]>([]);
  const [safeguardingReports, setSafeguardingReports] = useState<SafeReport[]>([]);
  const [isSafeguardingAuthorized, setIsSafeguardingAuthorized] = useState(false);
  const [complaintStatusFilter, setComplaintStatusFilter] = useState<string>('All');
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [messagesByTicket, setMessagesByTicket] = useState<Record<string, TicketMessage[]>>({});
  const [replyDraftByTicket, setReplyDraftByTicket] = useState<Record<string, string>>({});
  const [assignDraftByTicket, setAssignDraftByTicket] = useState<Record<string, string>>({});
  const [statusDraftByTicket, setStatusDraftByTicket] = useState<Record<string, ComplaintStatus>>({});
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  const [notices, setNotices] = useState<HostelNotice[]>([]);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<NoticeCategory>('General');
  const [noticePriority, setNoticePriority] = useState<NoticePriority>('Normal');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeAttachment, setNoticeAttachment] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);
  const [savingNotice, setSavingNotice] = useState(false);

  const [maintenanceList, setMaintenanceList] = useState<MaintenanceRequest[]>([]);
  const [mntTitle, setMntTitle] = useState('');
  const [mntArea, setMntArea] = useState('');
  const [mntCategory, setMntCategory] = useState('Plumbing');
  const [mntPriority, setMntPriority] = useState<PriorityLevel>('Medium');
  const [mntStaff, setMntStaff] = useState('');
  const [mntDesc, setMntDesc] = useState('');
  const [savingMnt, setSavingMnt] = useState(false);

  const [breakfastTime, setBreakfastTime] = useState('7:30 AM – 9:30 AM');
  const [lunchTime, setLunchTime] = useState('12:30 PM – 2:30 PM');
  const [snacksTime, setSnacksTime] = useState('5:00 PM – 6:00 PM');
  const [dinnerTime, setDinnerTime] = useState('7:45 PM – 9:45 PM');
  const [messNote, setMessNote] = useState('');
  const [messDays, setMessDays] = useState<MessDaySchedule[]>(DEFAULT_WEEKLY_MENU_DAYS);
  const [savingMess, setSavingMess] = useState(false);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postCategory, setPostCategory] = useState<CommunityPostCategory>('Update');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postPinned, setPostPinned] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommunityComment[]>>({});
  const [commentDraftByPost, setCommentDraftByPost] = useState<Record<string, string>>({});

  const [staffList, setStaffList] = useState<HostelStaff[]>([]);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('Caretaker');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffShift, setStaffShift] = useState('Day Shift (9 AM – 6 PM)');
  const [savingStaff, setSavingStaff] = useState(false);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadPropertiesAndBookings = useCallback(async () => {
    setLoadingProps(true);
    setLoadingBookings(true);
    setError('');
    try {
      const [ownedList, mgrBookings] = await Promise.all([
        fetchManagerProperties(profile.uid),
        fetchManagerBookings(profile.uid),
      ]);

      const merged = [...ownedList];
      if (profile.hostelId && !merged.some((p) => p.id === profile.hostelId)) {
        if (assignedHostel && assignedHostel.id === profile.hostelId) {
          merged.push(assignedHostel);
        } else {
          try {
            const legacy = await fetchHostelDetails(profile.hostelId);
            if (legacy) merged.push(legacy);
          } catch {
            // Ignore inaccessible legacy doc
          }
        }
      }

      setProperties(merged);
      setBookings(mgrBookings);
      setSelectedPropertyId((prev) => {
        if (prev && merged.some((p) => p.id === prev)) return prev;
        return merged[0]?.id || '';
      });
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingProps(false);
      setLoadingBookings(false);
    }
  }, [profile.uid, profile.hostelId, assignedHostel]);

  useEffect(() => {
    loadPropertiesAndBookings();
  }, [loadPropertiesAndBookings]);

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === selectedPropertyId) || null,
    [properties, selectedPropertyId]
  );

  useEffect(() => {
    if (selectedProperty) {
      setAvailTotalCap(String(selectedProperty.totalCapacity));
      setAvailBedsCount(String(selectedProperty.availableBeds));
    }
  }, [selectedProperty]);

  const loadRoomsForSelected = useCallback(async () => {
    if (!selectedPropertyId) {
      setRooms([]);
      return;
    }
    setLoadingRooms(true);
    try {
      const list = await fetchPropertyRooms(selectedPropertyId);
      setRooms(list);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingRooms(false);
    }
  }, [selectedPropertyId]);

  const loadStudentsForSelected = useCallback(async () => {
    if (!selectedPropertyId) {
      setStudents([]);
      setSampleResidents([]);
      return;
    }
    setLoadingStudents(true);
    try {
      const [realList, sampleList] = await Promise.all([
        fetchHostelStudents(selectedPropertyId),
        fetchSampleResidents(selectedPropertyId),
      ]);
      setStudents(realList);
      setSampleResidents(sampleList);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingStudents(false);
    }
  }, [selectedPropertyId]);

  const loadOperationalWorkspace = useCallback(async () => {
    if (!selectedPropertyId) {
      setComplaints([]);
      setNotices([]);
      setMaintenanceList([]);
      setPosts([]);
      setStaffList([]);
      setSafeguardingReports([]);
      return;
    }
    setLoadingWorkspace(true);
    try {
      const [cmpList, noticeList, mntList, menuDoc, postList, staffDocs, safegAuth] =
        await Promise.all([
          fetchManagerComplaints(selectedPropertyId),
          fetchHostelNotices(selectedPropertyId),
          fetchMaintenanceRequests(selectedPropertyId),
          fetchHostelMessMenu(selectedPropertyId),
          fetchCommunityPosts(selectedPropertyId),
          fetchHostelStaff(selectedPropertyId),
          checkCallerSafeguardingStatus(selectedPropertyId, profile.uid),
        ]);

      setComplaints(cmpList);
      setNotices(noticeList);
      setMaintenanceList(mntList);
      setPosts(postList);
      setStaffList(staffDocs);
      setIsSafeguardingAuthorized(safegAuth);

      if (menuDoc) {
        setBreakfastTime(menuDoc.breakfastTime);
        setLunchTime(menuDoc.lunchTime);
        setSnacksTime(menuDoc.snacksTime);
        setDinnerTime(menuDoc.dinnerTime);
        setMessNote(menuDoc.specialNote);
        if (menuDoc.days.length === 7) setMessDays(menuDoc.days);
      } else {
        setBreakfastTime('7:30 AM – 9:30 AM');
        setLunchTime('12:30 PM – 2:30 PM');
        setSnacksTime('5:00 PM – 6:00 PM');
        setDinnerTime('7:45 PM – 9:45 PM');
        setMessNote('');
        setMessDays(DEFAULT_WEEKLY_MENU_DAYS);
      }

      if (safegAuth) {
        try {
          const sr = await fetchSafeguardingReports({
            hostelId: selectedPropertyId,
            isAdmin: false,
          });
          setSafeguardingReports(sr);
        } catch {
          setSafeguardingReports([]);
        }
      } else {
        setSafeguardingReports([]);
      }
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingWorkspace(false);
    }
  }, [selectedPropertyId, profile.uid]);

  useEffect(() => {
    if (selectedPropertyId) {
      loadRoomsForSelected();
      loadStudentsForSelected();
      loadOperationalWorkspace();
    }
  }, [
    selectedPropertyId,
    loadRoomsForSelected,
    loadStudentsForSelected,
    loadOperationalWorkspace,
  ]);

  // Preload rooms for properties referenced in pending bookings
  useEffect(() => {
    if (activeTab !== 'bookings') return;
    const propIds = Array.from(
      new Set(bookings.filter((b) => b.status === 'pending').map((b) => b.propertyId))
    );
    for (const pid of propIds) {
      if (!bookingRoomsByProp[pid]) {
        fetchPropertyRooms(pid)
          .then((list) => {
            setBookingRoomsByProp((prev) => ({ ...prev, [pid]: list }));
          })
          .catch(() => {});
      }
    }
  }, [activeTab, bookings, bookingRoomsByProp]);

  const resetRoomForm = () => {
    setEditingRoomId(null);
    setRoomNumber('');
    setRoomType('Double');
    setRoomTotalBeds('2');
    setRoomOccupiedBeds('0');
    setRoomRent(selectedProperty?.monthlyRent ? String(selectedProperty.monthlyRent) : '8000');
    setRoomAvailable(true);
    setRoomNotes('');
  };

  const startEditRoom = (room: PropertyRoom) => {
    setEditingRoomId(room.id);
    setRoomNumber(room.roomNumber);
    setRoomType(room.roomType);
    setRoomTotalBeds(String(room.totalBeds));
    setRoomOccupiedBeds(String(room.occupiedBeds));
    setRoomRent(String(room.monthlyRent));
    setRoomAvailable(room.isAvailable);
    setRoomNotes(room.notes);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;
    setError('');
    setFeedback('');
    setSavingRoom(true);
    try {
      await savePropertyRoom({
        property: selectedProperty,
        managerId: profile.uid,
        roomId: editingRoomId || undefined,
        roomNumber,
        roomType,
        totalBeds: Number(roomTotalBeds || 1),
        occupiedBeds: Number(roomOccupiedBeds || 0),
        monthlyRent: Number(roomRent || 0),
        isAvailable: roomAvailable,
        notes: roomNotes,
      });
      setFeedback(`Room ${roomNumber.trim()} saved.`);
      resetRoomForm();
      await loadRoomsForSelected();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingRoom(false);
    }
  };

  const handleDeleteRoom = async (room: PropertyRoom) => {
    if (!selectedProperty) return;
    setError('');
    setFeedback('');
    try {
      await deletePropertyRoom(selectedProperty.id, room.id);
      setFeedback(`Room ${room.roomNumber} removed.`);
      await loadRoomsForSelected();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleSyncFromRooms = async () => {
    if (!selectedProperty) return;
    setError('');
    setFeedback('');
    setSavingAvail(true);
    try {
      const totals = await syncPropertyCapacityFromRooms(selectedProperty);
      setFeedback(
        `Synced ${selectedProperty.name}: ${totals.availableBeds} available beds out of ${totals.totalCapacity} total.`
      );
      await loadPropertiesAndBookings();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingAvail(false);
    }
  };

  const handleSavePropertyAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;
    setError('');
    setFeedback('');
    const cap = Math.round(Number(availTotalCap || 0));
    const avail = Math.round(Number(availBedsCount || 0));
    if (avail > cap) {
      setError('Available beds cannot exceed total capacity.');
      return;
    }
    setSavingAvail(true);
    try {
      await managerUpdatePropertyAvailability(selectedProperty, avail, cap);
      setFeedback(`Updated availability for ${selectedProperty.name}.`);
      await loadPropertiesAndBookings();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingAvail(false);
    }
  };

  const handleQuickRoomOccupancyDelta = async (room: PropertyRoom, delta: number) => {
    if (!selectedProperty) return;
    setError('');
    setFeedback('');
    const nextOcc = Math.max(0, Math.min(room.totalBeds, room.occupiedBeds + delta));
    const nextAvailBeds = room.totalBeds - nextOcc;
    try {
      await savePropertyRoom({
        property: selectedProperty,
        managerId: profile.uid,
        roomId: room.id,
        roomNumber: room.roomNumber,
        roomType: room.roomType,
        totalBeds: room.totalBeds,
        occupiedBeds: nextOcc,
        monthlyRent: room.monthlyRent,
        isAvailable: nextAvailBeds > 0,
        notes: room.notes,
      });
      await loadRoomsForSelected();
      setFeedback(`Room ${room.roomNumber} updated (${nextAvailBeds} beds open).`);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleCreateProperty = async (input: PropertySubmissionInput) => {
    setError('');
    setFeedback('');
    const newId = await managerSubmitProperty(profile.uid, input);
    setFeedback(
      `Property "${input.name.trim()}" submitted for Admin approval (${newId}).`
    );
    await loadPropertiesAndBookings();
    setSelectedPropertyId(newId);
    setActiveTab('properties');
  };

  const handleUpdateProperty = async (
    input: PropertySubmissionInput,
    resubmitForApproval = false
  ) => {
    if (!editingProperty) return;
    setError('');
    setFeedback('');
    await managerUpdateProperty(editingProperty, input, resubmitForApproval);
    setFeedback(
      resubmitForApproval
        ? `"${input.name.trim()}" updated and resubmitted for Admin review.`
        : `"${input.name.trim()}" changes saved.`
    );
    setEditingProperty(null);
    await loadPropertiesAndBookings();
  };

  const handleConfirmBooking = async (booking: BookingRequest) => {
    setError('');
    setFeedback('');
    setBusyBookingId(booking.id);
    try {
      const assignedRoomId =
        selectedRoomForBooking[booking.id] !== undefined
          ? selectedRoomForBooking[booking.id]
          : booking.roomId;
      await confirmBookingTransaction({
        booking,
        assignedRoomId,
        managerResponse: managerResponseByBooking[booking.id] || 'Confirmed by manager.',
      });
      setFeedback(`Booking confirmed for ${booking.studentName}. Bed counts updated.`);
      await loadPropertiesAndBookings();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleRejectBooking = async (booking: BookingRequest) => {
    setError('');
    setFeedback('');
    setBusyBookingId(booking.id);
    try {
      await rejectBookingRequest(
        booking.id,
        managerResponseByBooking[booking.id] || 'No suitable bed available for requested dates.'
      );
      setFeedback(`Booking request from ${booking.studentName} rejected.`);
      await loadPropertiesAndBookings();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleStudentStatusChange = async (
    student: UserProfile,
    nextStatus: ApprovalStatus
  ) => {
    setError('');
    setFeedback('');
    setUpdatingStudentUid(student.uid);
    try {
      await updateStudentApprovalStatus(student.uid, nextStatus);
      setStudents((prev) =>
        prev.map((s) => (s.uid === student.uid ? { ...s, status: nextStatus } : s))
      );
      setFeedback(`${student.name} marked as ${nextStatus}.`);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setUpdatingStudentUid(null);
    }
  };

  const handleSaveStudentRoom = async (student: UserProfile) => {
    const nextRoom = (roomEditByStudent[student.uid] ?? student.room).trim();
    setUpdatingStudentUid(student.uid);
    setError('');
    setFeedback('');
    try {
      await updateStudentRoomAssignment(student.uid, nextRoom);
      setStudents((prev) =>
        prev.map((s) => (s.uid === student.uid ? { ...s, room: nextRoom } : s))
      );
      setFeedback(`Room updated for ${student.name}.`);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setUpdatingStudentUid(null);
    }
  };

  // Complaints Handlers
  const handleToggleTicketThread = async (ticket: UnifiedTicket) => {
    if (expandedTicketId === ticket.id) {
      setExpandedTicketId(null);
      return;
    }
    setExpandedTicketId(ticket.id);
    try {
      const msgs = await fetchTicketMessages(ticket);
      setMessagesByTicket((prev) => ({ ...prev, [ticket.id]: msgs }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleUpdateTicket = async (ticket: UnifiedTicket) => {
    setBusyTicketId(ticket.id);
    setError('');
    setFeedback('');
    const nextStatus = statusDraftByTicket[ticket.id] || ticket.status;
    const nextAssign =
      assignDraftByTicket[ticket.id] ??
      (ticket.source === 'complaint' ? ticket.assignedToName : ticket.safeguardingNotes);
    try {
      if (ticket.source === 'complaint') {
        await updateComplaintStatus({
          hostelId: ticket.hostelId,
          complaintId: ticket.id,
          status: nextStatus,
          assignedToName: nextAssign,
        });
      } else {
        await updateSafeReportStatus({
          reportId: ticket.id,
          status: nextStatus,
          safeguardingNotes: nextAssign,
        });
      }
      setFeedback(`Ticket ${ticket.trackingId} updated to ${nextStatus}.`);
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleSendTicketReply = async (ticket: UnifiedTicket) => {
    const body = (replyDraftByTicket[ticket.id] || '').trim();
    if (!body) return;
    setBusyTicketId(ticket.id);
    try {
      await sendTicketMessage({
        ticket,
        senderUid: profile.uid,
        senderName: profile.name,
        senderRole: ticket.source === 'safereport' ? 'safeguarding' : 'manager',
        body,
      });
      setReplyDraftByTicket((prev) => ({ ...prev, [ticket.id]: '' }));
      const msgs = await fetchTicketMessages(ticket);
      setMessagesByTicket((prev) => ({ ...prev, [ticket.id]: msgs }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setBusyTicketId(null);
    }
  };

  // Notice Handlers
  const handleNoticeAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressPhotoFileToDataUrl(file);
      setNoticeAttachment(url);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      e.target.value = '';
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) return;
    setSavingNotice(true);
    setError('');
    setFeedback('');
    try {
      await createHostelNotice({
        hostelId: selectedPropertyId,
        author: profile,
        title: noticeTitle,
        category: noticeCategory,
        priority: noticePriority,
        body: noticeBody,
        attachmentUrl: noticeAttachment,
        pinned: noticePinned,
      });
      setNoticeTitle('');
      setNoticeBody('');
      setNoticeAttachment('');
      setNoticePinned(false);
      setFeedback('Notice published to resident notice board.');
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingNotice(false);
    }
  };

  const handleTogglePinNotice = async (n: HostelNotice) => {
    try {
      await updateHostelNotice({
        hostelId: n.hostelId,
        noticeId: n.id,
        title: n.title,
        category: n.category,
        priority: n.priority,
        body: n.body,
        attachmentUrl: n.attachmentUrl,
        pinned: !n.pinned,
      });
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleDeleteNotice = async (noticeId: string) => {
    if (!selectedPropertyId) return;
    try {
      await deleteHostelNotice(selectedPropertyId, noticeId);
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  // Maintenance Handlers
  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) return;
    setSavingMnt(true);
    setError('');
    setFeedback('');
    try {
      await createMaintenanceRequest({
        hostelId: selectedPropertyId,
        reporter: profile,
        title: mntTitle,
        area: mntArea,
        category: mntCategory,
        priority: mntPriority,
        assignedStaff: mntStaff,
        description: mntDesc,
      });
      setMntTitle('');
      setMntArea('');
      setMntStaff('');
      setMntDesc('');
      setFeedback('Maintenance work order created.');
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingMnt(false);
    }
  };

  const handleUpdateMaintenanceStatus = async (
    req: MaintenanceRequest,
    nextStatus: MaintenanceStatus
  ) => {
    try {
      await updateMaintenanceRequest({
        hostelId: req.hostelId,
        requestId: req.id,
        status: nextStatus,
        assignedStaff: req.assignedStaff,
        priority: req.priority,
        title: req.title,
        area: req.area,
        category: req.category,
        description: req.description,
      });
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleDeleteMaintenance = async (requestId: string) => {
    if (!selectedPropertyId) return;
    try {
      await deleteMaintenanceRequest(selectedPropertyId, requestId);
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  // Mess Handler
  const handleSaveMessMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) return;
    setSavingMess(true);
    setError('');
    setFeedback('');
    try {
      await saveHostelMessMenu({
        hostelId: selectedPropertyId,
        updatedByUid: profile.uid,
        breakfastTime,
        lunchTime,
        snacksTime,
        dinnerTime,
        specialNote: messNote,
        days: messDays,
      });
      setFeedback('Weekly mess menu and meal timings saved.');
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingMess(false);
    }
  };

  // Community Handlers
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) return;
    setSavingPost(true);
    setError('');
    setFeedback('');
    try {
      await createCommunityPost({
        hostelId: selectedPropertyId,
        author: profile,
        category: postCategory,
        title: postTitle,
        body: postBody,
        pinned: postPinned,
      });
      setPostTitle('');
      setPostBody('');
      setPostPinned(false);
      setFeedback('Community announcement published.');
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingPost(false);
    }
  };

  const handleTogglePostComments = async (post: CommunityPost) => {
    if (expandedPostId === post.id) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(post.id);
    try {
      const list = await fetchPostComments(selectedPropertyId, post.id);
      setCommentsByPost((prev) => ({ ...prev, [post.id]: list }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  const handleAddManagerComment = async (post: CommunityPost) => {
    const text = (commentDraftByPost[post.id] || '').trim();
    if (!text) return;
    try {
      await addPostComment({
        hostelId: selectedPropertyId,
        postId: post.id,
        author: profile,
        body: text,
      });
      setCommentDraftByPost((prev) => ({ ...prev, [post.id]: '' }));
      const list = await fetchPostComments(selectedPropertyId, post.id);
      setCommentsByPost((prev) => ({ ...prev, [post.id]: list }));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    }
  };

  // Staff Handlers
  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) return;
    setSavingStaff(true);
    setError('');
    setFeedback('');
    try {
      await saveHostelStaff({
        hostelId: selectedPropertyId,
        name: staffName,
        role: staffRole,
        phone: staffPhone,
        email: staffEmail,
        shift: staffShift,
        status: 'active',
        canSetSafeguardingAuth: false,
      });
      setStaffName('');
      setStaffPhone('');
      setStaffEmail('');
      setFeedback('Staff member added to hostel roster.');
      await loadOperationalWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSavingStaff(false);
    }
  };

  const pendingBookingsCount = bookings.filter((b) => b.status === 'pending').length;
  const approvedPropsCount = properties.filter((p) => p.status === 'approved' && p.isActive).length;
  const totalOpenBeds = properties.reduce(
    (sum, p) => sum + (p.status === 'approved' && p.isActive ? p.availableBeds : 0),
    0
  );
  const openComplaintsCount = complaints.filter((c) => c.status !== 'Resolved').length;
  const openMaintenanceCount = maintenanceList.filter((m) => m.status !== 'Completed').length;

  const filteredBookings = bookings.filter((b) =>
    bookingFilter === 'all' ? true : b.status === (bookingFilter as BookingStatus)
  );
  const filteredStudents = students.filter((s) =>
    studentFilter === 'all' ? true : s.status === studentFilter
  );
  const filteredComplaints = complaints.filter((c) =>
    complaintStatusFilter === 'All' ? true : c.status === complaintStatusFilter
  );

  const tabs: { id: ManagerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'properties', label: `My Hostels (${properties.length})`, icon: Building2 },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'complaints', label: `Complaints (${openComplaintsCount})`, icon: ClipboardList },
    { id: 'maintenance', label: `Maintenance (${openMaintenanceCount})`, icon: Wrench },
    { id: 'notices', label: `Notice Board (${notices.length})`, icon: Bell },
    { id: 'mess', label: 'Mess Menu', icon: Utensils },
    { id: 'community', label: 'Community', icon: MessageSquare },
    { id: 'rooms', label: 'Rooms', icon: DoorOpen },
    { id: 'availability', label: 'Beds', icon: BedDouble },
    { id: 'bookings', label: `Bookings (${pendingBookingsCount})`, icon: CalendarClock },
    { id: 'staff', label: 'Staff', icon: UserCog },
    { id: 'add-property', label: 'Add Property', icon: PlusCircle },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderPropertySelector = () => {
    if (properties.length === 0) return null;
    return (
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
        <label
          htmlFor="mgr-prop-select"
          className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap"
        >
          Managing Hostel:
        </label>
        <select
          id="mgr-prop-select"
          value={selectedPropertyId}
          onChange={(e) => {
            setSelectedPropertyId(e.target.value);
            resetRoomForm();
          }}
          className="min-h-[42px] flex-1 max-w-md rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.propertyType} · {p.city}) — {formatStatusText(p.status)}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* SaaS Manager Hero */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white via-[#F8FAFC] to-indigo-50/60 dark:from-[#0D1838] dark:via-[#0A1430] dark:to-indigo-950/30 p-6 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              Hostel Operations &amp; Property Management Desk
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome, {profile.name}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingProperty(null);
                setActiveTab('add-property');
              }}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm font-semibold transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add Hostel / PG</span>
            </button>
            <button
              type="button"
              onClick={() => {
                loadPropertiesAndBookings();
                loadOperationalWorkspace();
              }}
              disabled={loadingProps || loadingWorkspace}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingProps || loadingWorkspace ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-200/80 dark:border-slate-700/80">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">My Hostels</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {properties.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Live Listings</div>
            <div className="text-xl font-bold tabular-nums text-teal-700 dark:text-teal-400">
              {approvedPropsCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Open Beds</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {totalOpenBeds}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending Bookings</div>
            <div className="text-xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
              {pendingBookingsCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Open Complaints</div>
            <div className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {openComplaintsCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Maintenance</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {openMaintenanceCount}
            </div>
          </div>
        </div>

        {properties.length > 0 && (
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
            {renderPropertySelector()}
          </div>
        )}
      </section>

      {/* Navigation Pills */}
      <nav aria-label="Manager sections" className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setError('');
                setFeedback('');
              }}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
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

      {/* 0. OVERVIEW & STATISTICS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {selectedProperty
                  ? `Operations Snapshot · ${selectedProperty.name}`
                  : 'Get Started'}
              </h2>
              {selectedProperty && (
                <button
                  type="button"
                  onClick={() => setActiveTab('complaints')}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                >
                  Open Complaints Queue
                </button>
              )}
            </div>

            {!selectedProperty ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
                <Building2 className="w-9 h-9 mx-auto text-slate-400" />
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Submit a hostel or PG listing (or ask your admin to assign your hostel) to
                  manage notices, complaints, mess schedules, and students.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('add-property')}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2 text-xs sm:text-sm font-semibold"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Add Hostel / PG</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24] border border-slate-200 dark:border-slate-800 p-3.5">
                    <div className="text-xs text-slate-500">Residents</div>
                    <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {students.length + sampleResidents.length}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24] border border-slate-200 dark:border-slate-800 p-3.5">
                    <div className="text-xs text-slate-500">Active Notices</div>
                    <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {notices.length}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24] border border-slate-200 dark:border-slate-800 p-3.5">
                    <div className="text-xs text-slate-500">Staff Roster</div>
                    <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {staffList.length}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Recent Student Complaints
                  </h3>
                  {complaints.length === 0 ? (
                    <p className="text-xs text-slate-500">No complaints recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {complaints.slice(0, 4).map((c) => (
                        <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {c.title}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400">
                              {c.trackingId} · {c.category} · {c.priority}
                            </div>
                          </div>
                          <span className="font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                            {c.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Quick Actions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {[
                { tab: 'notices' as ManagerTab, label: 'Post Official Hostel Notice', icon: Bell },
                { tab: 'complaints' as ManagerTab, label: 'Review & Reply to Complaints', icon: ClipboardList },
                { tab: 'mess' as ManagerTab, label: 'Edit Weekly Mess Menu', icon: Utensils },
                { tab: 'maintenance' as ManagerTab, label: 'Log Maintenance Work Order', icon: Wrench },
                { tab: 'bookings' as ManagerTab, label: `Process Booking Requests (${pendingBookingsCount})`, icon: CalendarClock },
                { tab: 'staff' as ManagerTab, label: 'Manage Staff Roster', icon: UserCog },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => setActiveTab(item.tab)}
                    className="min-h-[42px] flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-indigo-400 transition-colors text-left"
                  >
                    <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 1. ADD HOSTEL / PG */}
      {activeTab === 'add-property' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Submit New Hostel or PG Listing
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              All new listings start in pending review. Once approved by a Platform
              Administrator, students can discover and select your property.
            </p>
          </div>
          <PropertyForm
            submitLabel="Submit Property for Admin Approval"
            onSubmit={handleCreateProperty}
            onCancel={() => setActiveTab('properties')}
          />
        </section>
      )}

      {/* 2. MY PROPERTIES */}
      {activeTab === 'properties' && (
        <section className="space-y-4">
          {editingProperty ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Edit Property: {editingProperty.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Current status: {formatStatusText(editingProperty.status)}
                </p>
              </div>
              <PropertyForm
                initialProperty={editingProperty}
                submitLabel="Save Changes"
                secondarySubmitLabel={
                  editingProperty.status === 'changes_requested'
                    ? 'Save & Resubmit for Approval'
                    : undefined
                }
                onSubmit={handleUpdateProperty}
                onCancel={() => setEditingProperty(null)}
              />
            </div>
          ) : properties.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] p-10 text-center space-y-4">
              <Building2 className="w-10 h-10 mx-auto text-slate-400" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  No properties listed yet
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                  Submit your first hostel or PG listing to begin managing beds and bookings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('add-property')}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-2.5 text-sm font-semibold"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Your First Property</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {properties.map((prop) => (
                <div
                  key={prop.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 flex flex-col lg:flex-row gap-5 shadow-sm"
                >
                  <div className="w-full lg:w-52 aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 shrink-0 flex items-center justify-center">
                    {prop.photos[0] ? (
                      <img
                        src={prop.photos[0]}
                        alt={prop.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Building2 className="w-10 h-10 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 space-y-3 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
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
                            {formatStatusText(prop.status)}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                          {prop.name}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {prop.address || 'Address not set'}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                          ₹{prop.monthlyRent.toLocaleString('en-IN')}/mo
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {prop.availableBeds} / {prop.totalCapacity} beds open
                        </div>
                      </div>
                    </div>

                    {prop.adminFeedback && (
                      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
                        <span className="font-semibold">Admin Review Note: </span>
                        {prop.adminFeedback}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingProperty(prop)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 text-xs font-semibold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>
                          {prop.status === 'changes_requested' ? 'Fix & Resubmit' : 'Edit Details'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPropertyId(prop.id);
                          setActiveTab('rooms');
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
                      >
                        <DoorOpen className="w-3.5 h-3.5" />
                        <span>Manage Rooms</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPropertyId(prop.id);
                          setActiveTab('notices');
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Notices</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPropertyId(prop.id);
                          setActiveTab('complaints');
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        <span>Complaints</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. MANAGE ROOMS */}
      {activeTab === 'rooms' && (
        <section className="space-y-5">
          {!selectedProperty ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm">
              Select or add a property first before configuring rooms.
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 flex justify-between items-center shadow-sm">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Rooms for {selectedProperty.name}
                </h2>
                <button
                  type="button"
                  disabled={savingAvail}
                  onClick={handleSyncFromRooms}
                  className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:text-indigo-300 px-4 py-2 text-xs font-semibold"
                >
                  {savingAvail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Sync Property Beds from Rooms</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveRoom}
                  className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm"
                >
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {editingRoomId ? `Edit Room ${roomNumber}` : 'Add Room'}
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1" htmlFor="rm-num">
                        Room Number *
                      </label>
                      <input
                        id="rm-num"
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.ROOM_MAX}
                        value={roomNumber}
                        onChange={(e) => setRoomNumber(e.target.value)}
                        placeholder="e.g. 204-A"
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" htmlFor="rm-type">
                        Room Type
                      </label>
                      <select
                        id="rm-type"
                        value={roomType}
                        onChange={(e) => setRoomType(e.target.value as RoomType)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                      >
                        {ROOM_TYPES.map((rt) => (
                          <option key={rt} value={rt}>
                            {rt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1" htmlFor="rm-total">
                        Total Beds
                      </label>
                      <input
                        id="rm-total"
                        type="number"
                        required
                        min={1}
                        max={50}
                        value={roomTotalBeds}
                        onChange={(e) => setRoomTotalBeds(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" htmlFor="rm-occ">
                        Occupied
                      </label>
                      <input
                        id="rm-occ"
                        type="number"
                        required
                        min={0}
                        max={50}
                        value={roomOccupiedBeds}
                        onChange={(e) => setRoomOccupiedBeds(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" htmlFor="rm-rent">
                        Rent/Bed (₹)
                      </label>
                      <input
                        id="rm-rent"
                        type="number"
                        required
                        min={0}
                        max={1000000}
                        value={roomRent}
                        onChange={(e) => setRoomRent(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" htmlFor="rm-notes">
                      Room Notes
                    </label>
                    <input
                      id="rm-notes"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.ROOM_NOTES_MAX}
                      value={roomNotes}
                      onChange={(e) => setRoomNotes(e.target.value)}
                      placeholder="Attached bath, study desk"
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={roomAvailable}
                      onChange={(e) => setRoomAvailable(e.target.checked)}
                      className="w-4 h-4 rounded"
                    />
                    <span>Open for booking requests</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingRoom}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 text-sm font-semibold disabled:opacity-60"
                    >
                      {savingRoom && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{editingRoomId ? 'Update Room' : 'Add Room'}</span>
                    </button>
                    {editingRoomId && (
                      <button
                        type="button"
                        onClick={resetRoomForm}
                        className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Rooms ({rooms.length})
                  </h3>
                  {loadingRooms ? (
                    <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
                  ) : rooms.length === 0 ? (
                    <p className="text-sm text-slate-500">No rooms configured yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {rooms.map((rm) => (
                        <div
                          key={rm.id}
                          className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              Room {rm.roomNumber} · {rm.roomType}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                              {rm.availableBeds} / {rm.totalBeds} open · ₹
                              {rm.monthlyRent.toLocaleString('en-IN')}/mo
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => startEditRoom(rm)}
                              className="min-h-[36px] rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRoom(rm)}
                              aria-label={`Delete room ${rm.roomNumber}`}
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* 4. MANAGE AVAILABILITY */}
      {activeTab === 'availability' && (
        <section className="space-y-5">
          {selectedProperty && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSavePropertyAvailability}
                className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm"
              >
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Bed Capacity &amp; Availability
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1" htmlFor="av-cap">
                      Total Capacity
                    </label>
                    <input
                      id="av-cap"
                      type="number"
                      required
                      min={0}
                      max={10000}
                      value={availTotalCap}
                      onChange={(e) => setAvailTotalCap(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" htmlFor="av-beds">
                      Available Beds
                    </label>
                    <input
                      id="av-beds"
                      type="number"
                      required
                      min={0}
                      max={10000}
                      value={availBedsCount}
                      onChange={(e) => setAvailBedsCount(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={savingAvail}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 text-sm font-semibold disabled:opacity-60"
                  >
                    {savingAvail && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Save Bed Counts</span>
                  </button>
                  {rooms.length > 0 && (
                    <button
                      type="button"
                      disabled={savingAvail}
                      onClick={handleSyncFromRooms}
                      className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                    >
                      Sync from Rooms
                    </button>
                  )}
                </div>
              </form>

              <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Room Occupancy Quick Controls
                </h2>
                {rooms.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Add rooms in the Rooms tab to adjust bed occupancy room-by-room.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {rooms.map((rm) => (
                      <div
                        key={rm.id}
                        className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold text-sm text-slate-900 dark:text-white">
                            Room {rm.roomNumber} ({rm.roomType})
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                            Occupied: {rm.occupiedBeds} / {rm.totalBeds} · Available:{' '}
                            {rm.availableBeds}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={rm.occupiedBeds <= 0}
                            onClick={() => handleQuickRoomOccupancyDelta(rm, -1)}
                            className="min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                          >
                            -1 Occupied
                          </button>
                          <button
                            type="button"
                            disabled={rm.occupiedBeds >= rm.totalBeds}
                            onClick={() => handleQuickRoomOccupancyDelta(rm, 1)}
                            className="min-h-[38px] rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                          >
                            +1 Occupied
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5. BOOKING REQUESTS */}
      {activeTab === 'bookings' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ClipboardCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Student Booking Requests
              </h2>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(['pending', 'confirmed', 'rejected', 'all'] as BookingFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBookingFilter(tab)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    bookingFilter === tab
                      ? 'bg-white dark:bg-[#0D1838] text-indigo-700 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {loadingBookings ? (
            <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
              No {bookingFilter === 'all' ? '' : `${bookingFilter} `}booking requests found.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredBookings.map((bk) => {
                const isBusy = busyBookingId === bk.id;
                const propRooms = (bookingRoomsByProp[bk.propertyId] || []).filter(
                  (r) => r.isAvailable && r.availableBeds > 0
                );
                return (
                  <div key={bk.id} className="py-5 first:pt-0 last:pb-0 space-y-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {bk.studentName}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          · {bk.propertyName} · <span className="capitalize font-semibold">{bk.status}</span>
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3">
                        <span>{bk.studentEmail}</span>
                        {bk.studentPhone && <span className="tabular-nums">· {bk.studentPhone}</span>}
                        <span>· {bk.roomType}{bk.roomNumber ? ` (Room ${bk.roomNumber})` : ''}</span>
                        {bk.moveInDate && <span className="tabular-nums">· Move-in: {bk.moveInDate}</span>}
                      </div>
                      {bk.notes && <p className="text-xs text-slate-600 dark:text-slate-300">Note: {bk.notes}</p>}
                    </div>

                    {bk.status === 'pending' && (
                      <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#060E24] p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        <div className="md:col-span-4">
                          <select
                            aria-label="Allocate room"
                            value={
                              selectedRoomForBooking[bk.id] !== undefined
                                ? selectedRoomForBooking[bk.id]
                                : bk.roomId
                            }
                            onChange={(e) =>
                              setSelectedRoomForBooking((prev) => ({
                                ...prev,
                                [bk.id]: e.target.value,
                              }))
                            }
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-1.5 text-xs"
                          >
                            <option value="">General Property Bed</option>
                            {propRooms.map((rm) => (
                              <option key={rm.id} value={rm.id}>
                                Room {rm.roomNumber} ({rm.roomType} · {rm.availableBeds} open)
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-4">
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.MANAGER_RESPONSE_MAX}
                            value={managerResponseByBooking[bk.id] || ''}
                            onChange={(e) =>
                              setManagerResponseByBooking((prev) => ({
                                ...prev,
                                [bk.id]: e.target.value,
                              }))
                            }
                            placeholder="Response note..."
                            className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-1.5 text-xs"
                          />
                        </div>
                        <div className="md:col-span-4 flex flex-wrap gap-2 md:justify-end">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConfirmBooking(bk)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            <span>Confirm &amp; Allocate</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRejectBooking(bk)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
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

      {/* 6. STUDENT MANAGEMENT */}
      {activeTab === 'students' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Student Management ({students.length} registered)
              </h2>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
              {(['pending', 'approved', 'rejected', 'all'] as StudentFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStudentFilter(tab)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    studentFilter === tab
                      ? 'bg-white dark:bg-[#0D1838] text-indigo-700 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {loadingStudents ? (
            <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
              No {studentFilter === 'all' ? '' : `${studentFilter} `}registered student accounts
              for {selectedProperty?.name || 'this hostel'}.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredStudents.map((student) => {
                const isBusy = updatingStudentUid === student.uid;
                return (
                  <div
                    key={student.uid}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {student.name}
                        </span>
                        <span className="text-xs capitalize text-slate-500">
                          · {student.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3">
                        <span>{student.email}</span>
                        <span className="tabular-nums">· Phone: {student.phone || 'Not set'}</span>
                        <span>· Room: {student.room || 'Unassigned'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <input
                        type="text"
                        aria-label={`Assign room for ${student.name}`}
                        maxLength={BLUEPRINT_LIMITS.ROOM_MAX}
                        value={roomEditByStudent[student.uid] ?? student.room}
                        onChange={(e) =>
                          setRoomEditByStudent((prev) => ({
                            ...prev,
                            [student.uid]: e.target.value,
                          }))
                        }
                        placeholder="Room #"
                        className="w-24 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveStudentRoom(student)}
                        className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                      >
                        Save Room
                      </button>

                      {student.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStudentStatusChange(student, 'approved')}
                          className="min-h-[40px] inline-flex items-center gap-1 rounded-xl bg-indigo-600 text-white px-3.5 py-1.5 text-xs font-semibold"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {student.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStudentStatusChange(student, 'rejected')}
                          className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-3.5 py-1.5 text-xs font-semibold"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {sampleResidents.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Sample Resident Directory (Sample Data)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sampleResidents.map((sr) => (
                  <div
                    key={sr.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] p-3.5 text-xs space-y-1"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">{sr.name}</div>
                    <div className="text-slate-600 dark:text-slate-300">
                      Room {sr.room} · {sr.course} ({sr.year})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 7. COMPLAINTS MANAGEMENT */}
      {activeTab === 'complaints' && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Operational Complaints Queue · {selectedProperty?.name || 'Hostel'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Update complaint status, assign staff, and message residents. Sensitive
                  bullying/harassment reports are hidden unless you are an authorized
                  Safeguarding Officer.
                </p>
              </div>
              <select
                aria-label="Filter complaints by status"
                value={complaintStatusFilter}
                onChange={(e) => setComplaintStatusFilter(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-xs sm:text-sm"
              >
                <option value="All">All Statuses</option>
                {COMPLAINT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {filteredComplaints.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                No complaints matching this filter.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredComplaints.map((cmp) => {
                  const isExpanded = expandedTicketId === cmp.id;
                  const msgs = messagesByTicket[cmp.id] || [];
                  const isBusy = busyTicketId === cmp.id;
                  return (
                    <article
                      key={cmp.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            <span className="font-mono-tabular">{cmp.trackingId}</span> ·{' '}
                            {cmp.category} · {cmp.priority} Priority ·{' '}
                            {cmp.privacyMode === 'anonymous'
                              ? 'Anonymous Resident'
                              : cmp.authorDisplayName}
                          </div>
                          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                            {cmp.title}
                          </h3>
                        </div>
                        <span className="text-xs text-slate-500 tabular-nums shrink-0">
                          {formatTimestamp(cmp.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                        {cmp.description}
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center pt-1">
                        <div className="md:col-span-3">
                          <select
                            aria-label="Update complaint status"
                            value={statusDraftByTicket[cmp.id] || cmp.status}
                            onChange={(e) =>
                              setStatusDraftByTicket((prev) => ({
                                ...prev,
                                [cmp.id]: e.target.value as ComplaintStatus,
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
                            value={assignDraftByTicket[cmp.id] ?? cmp.assignedToName}
                            onChange={(e) =>
                              setAssignDraftByTicket((prev) => ({
                                ...prev,
                                [cmp.id]: e.target.value,
                              }))
                            }
                            placeholder="Assign technician / staff..."
                            className="w-full min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-1.5 text-xs"
                          />
                        </div>
                        <div className="md:col-span-4 flex flex-wrap gap-2 md:justify-end">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdateTicket(cmp)}
                            className="min-h-[38px] rounded-xl bg-indigo-600 text-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                          >
                            Save Status
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleTicketThread(cmp)}
                            className="min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 py-1.5 text-xs font-semibold"
                          >
                            {isExpanded ? 'Hide Chat' : 'Reply'}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="rounded-xl bg-white dark:bg-[#0D1838] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                          {msgs.length === 0 ? (
                            <p className="text-xs text-slate-500">No messages yet.</p>
                          ) : (
                            <div className="space-y-2 max-h-48 overflow-y-auto">
                              {msgs.map((m) => (
                                <div key={m.id} className="text-xs border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0">
                                  <span className="font-semibold text-slate-900 dark:text-white">
                                    {m.senderName} ({m.senderRole}):{' '}
                                  </span>
                                  <span className="text-slate-700 dark:text-slate-300">{m.body}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={replyDraftByTicket[cmp.id] || ''}
                              onChange={(e) =>
                                setReplyDraftByTicket((prev) => ({
                                  ...prev,
                                  [cmp.id]: e.target.value,
                                }))
                              }
                              placeholder="Reply to resident..."
                              className="flex-1 min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSendTicketReply(cmp)}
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
          </div>

          {isSafeguardingAuthorized && (
            <div className="rounded-2xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/50 dark:bg-teal-950/20 p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 text-teal-800 dark:text-teal-300">
                <Lock className="w-5 h-5" />
                <h3 className="font-display text-lg font-bold">
                  Authorized Safeguarding Queue ({safeguardingReports.length})
                </h3>
              </div>
              {safeguardingReports.map((sr) => (
                <div
                  key={sr.id}
                  className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-white dark:bg-[#0D1838] p-4 space-y-2.5"
                >
                  <div className="flex justify-between text-xs font-semibold">
                    <span>
                      {sr.trackingId} · {sr.category} · {sr.authorDisplayName}
                    </span>
                    <span>{sr.status}</span>
                  </div>
                  <div className="font-semibold text-sm">{sr.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{sr.description}</p>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Safeguarding status"
                      value={statusDraftByTicket[sr.id] || sr.status}
                      onChange={(e) =>
                        setStatusDraftByTicket((prev) => ({
                          ...prev,
                          [sr.id]: e.target.value as ComplaintStatus,
                        }))
                      }
                      className="min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 text-xs"
                    >
                      {COMPLAINT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={assignDraftByTicket[sr.id] ?? sr.safeguardingNotes}
                      onChange={(e) =>
                        setAssignDraftByTicket((prev) => ({
                          ...prev,
                          [sr.id]: e.target.value,
                        }))
                      }
                      placeholder="Safeguarding response note..."
                      className="flex-1 min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateTicket(sr)}
                      className="min-h-[36px] rounded-lg bg-teal-700 text-white px-3 text-xs font-semibold"
                    >
                      Update
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 8. MAINTENANCE REQUESTS */}
      {activeTab === 'maintenance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateMaintenance}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Log Maintenance Task
            </h2>
            <input
              type="text"
              required
              value={mntTitle}
              onChange={(e) => setMntTitle(e.target.value)}
              placeholder="Issue title (e.g. Borewell motor check)"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={mntArea}
              onChange={(e) => setMntArea(e.target.value)}
              placeholder="Floor / Area (e.g. 2nd Floor Washroom)"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={mntCategory}
                onChange={(e) => setMntCategory(e.target.value)}
                placeholder="Category"
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
              />
              <select
                aria-label="Maintenance priority"
                value={mntPriority}
                onChange={(e) => setMntPriority(e.target.value as PriorityLevel)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
              >
                {PRIORITY_LEVELS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={mntStaff}
              onChange={(e) => setMntStaff(e.target.value)}
              placeholder="Assigned technician / vendor"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              value={mntDesc}
              onChange={(e) => setMntDesc(e.target.value)}
              placeholder="Work instructions..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingMnt}
              className="w-full min-h-[44px] rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {savingMnt ? 'Saving...' : 'Create Work Order'}
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Maintenance Requests ({maintenanceList.length})
            </h2>
            {maintenanceList.length === 0 ? (
              <p className="text-sm text-slate-500">No maintenance work orders logged.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {maintenanceList.map((req) => (
                  <div
                    key={req.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {req.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {req.area || 'General'} · {req.category} · {req.priority} · Staff:{' '}
                        {req.assignedStaff || 'Unassigned'}
                      </div>
                      {req.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {req.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for ${req.title}`}
                        value={req.status}
                        onChange={(e) =>
                          handleUpdateMaintenanceStatus(req, e.target.value as MaintenanceStatus)
                        }
                        className="min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-2.5 py-1.5 text-xs font-semibold"
                      >
                        {MAINTENANCE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteMaintenance(req.id)}
                        aria-label="Delete maintenance request"
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 9. NOTICE BOARD MANAGEMENT */}
      {activeTab === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishNotice}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Publish Hostel Notice
            </h2>
            <input
              type="text"
              required
              minLength={2}
              maxLength={BLUEPRINT_LIMITS.NOTICE_TITLE_MAX}
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="Notice headline *"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                aria-label="Notice category"
                value={noticeCategory}
                onChange={(e) => setNoticeCategory(e.target.value as NoticeCategory)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
              >
                {NOTICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Notice priority"
                value={noticePriority}
                onChange={(e) => setNoticePriority(e.target.value as NoticePriority)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
              >
                {NOTICE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={4}
              required
              minLength={2}
              maxLength={BLUEPRINT_LIMITS.NOTICE_BODY_MAX}
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              placeholder="Write full announcement details *"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={noticePinned}
                  onChange={(e) => setNoticePinned(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>Pin to top of Notice Board</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <span>{noticeAttachment ? 'Image Attached' : 'Attach Image'}</span>
                <input type="file" accept="image/*" onChange={handleNoticeAttachment} className="sr-only" />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingNotice}
              className="w-full min-h-[44px] rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {savingNotice ? 'Publishing...' : 'Publish Notice'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Published Notices ({notices.length})
            </h2>
            {notices.length === 0 ? (
              <p className="text-sm text-slate-500">No notices published for this hostel yet.</p>
            ) : (
              <div className="space-y-3">
                {notices.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        {n.pinned ? 'Pinned · ' : ''}
                        {n.category} · {n.priority} · {formatTimestamp(n.createdAt)}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePinNotice(n)}
                          className="text-xs font-semibold text-slate-600 hover:text-indigo-600 inline-flex items-center gap-1"
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span>{n.pinned ? 'Unpin' : 'Pin'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNotice(n.id)}
                          aria-label="Delete notice"
                          className="text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{n.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 10. MESS MENU MANAGEMENT */}
      {activeTab === 'mess' && (
        <form
          onSubmit={handleSaveMessMenu}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Weekly Mess Menu &amp; Timings · {selectedProperty?.name || 'Hostel'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Changes immediately sync to all approved students in this hostel.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingMess || !selectedPropertyId}
              className="min-h-[42px] rounded-xl bg-indigo-600 text-white px-5 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {savingMess ? 'Saving Menu...' : 'Save Weekly Menu'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Breakfast Time</label>
              <input
                type="text"
                value={breakfastTime}
                onChange={(e) => setBreakfastTime(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lunch Time</label>
              <input
                type="text"
                value={lunchTime}
                onChange={(e) => setLunchTime(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Snacks Time</label>
              <input
                type="text"
                value={snacksTime}
                onChange={(e) => setSnacksTime(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Dinner Time</label>
              <input
                type="text"
                value={dinnerTime}
                onChange={(e) => setDinnerTime(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Special Dietary / Kitchen Note</label>
            <input
              type="text"
              value={messNote}
              onChange={(e) => setMessNote(e.target.value)}
              placeholder="e.g. Jain meals available on request; RO water 24/7."
              className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-1.5 text-xs sm:text-sm"
            />
          </div>

          <div className="space-y-3">
            {messDays.map((dayObj, idx) => (
              <div
                key={dayObj.day}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] p-3.5 grid grid-cols-1 md:grid-cols-5 gap-2.5 items-center"
              >
                <div className="font-bold text-sm text-indigo-700 dark:text-indigo-300">
                  {dayObj.day}
                </div>
                {(['breakfast', 'lunch', 'snacks', 'dinner'] as const).map((mealKey) => (
                  <input
                    key={mealKey}
                    type="text"
                    aria-label={`${dayObj.day} ${mealKey}`}
                    value={dayObj[mealKey]}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMessDays((prev) =>
                        prev.map((d, i) => (i === idx ? { ...d, [mealKey]: val } : d))
                      );
                    }}
                    placeholder={mealKey}
                    className="min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-2.5 py-1.5 text-xs"
                  />
                ))}
              </div>
            ))}
          </div>
        </form>
      )}

      {/* 11. COMMUNITY MANAGEMENT */}
      {activeTab === 'community' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreatePost}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Post Community Update
            </h2>
            <select
              aria-label="Community category"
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
            <input
              type="text"
              required
              minLength={2}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Post title *"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <textarea
              rows={4}
              required
              minLength={2}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Write message for residents *"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={postPinned}
                onChange={(e) => setPostPinned(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              <span>Pin post to top</span>
            </label>
            <button
              type="submit"
              disabled={savingPost}
              className="w-full min-h-[44px] rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {savingPost ? 'Posting...' : 'Publish Post'}
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Community Feed Moderation ({posts.length})
            </h2>
            {posts.length === 0 ? (
              <p className="text-sm text-slate-500">No community posts yet.</p>
            ) : (
              <div className="space-y-3">
                {posts.map((post) => {
                  const isExpanded = expandedPostId === post.id;
                  const comments = commentsByPost[post.id] || [];
                  return (
                    <div
                      key={post.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#060E24] p-4 space-y-2.5"
                    >
                      <div className="flex justify-between gap-2 text-xs">
                        <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                          {post.pinned ? 'Pinned · ' : ''}
                          {post.category} · {post.authorName} · {formatTimestamp(post.createdAt)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              togglePinCommunityPost(selectedPropertyId, post.id, !post.pinned).then(
                                loadOperationalWorkspace
                              )
                            }
                            className="text-slate-600 hover:text-indigo-600 font-semibold"
                          >
                            {post.pinned ? 'Unpin' : 'Pin'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              deleteCommunityPost(selectedPropertyId, post.id).then(
                                loadOperationalWorkspace
                              )
                            }
                            className="text-red-600"
                            aria-label="Delete community post"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">{post.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{post.body}</p>
                      <button
                        type="button"
                        onClick={() => handleTogglePostComments(post)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                      >
                        {isExpanded ? 'Hide Comments' : 'View / Reply Comments'}
                      </button>

                      {isExpanded && (
                        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                          {comments.map((c) => (
                            <div key={c.id} className="flex justify-between gap-2 text-xs bg-white dark:bg-[#0D1838] p-2.5 rounded-lg">
                              <div>
                                <span className="font-semibold">{c.authorName}: </span>
                                <span>{c.body}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  deletePostComment(selectedPropertyId, post.id, c.id).then(() =>
                                    fetchPostComments(selectedPropertyId, post.id).then((list) =>
                                      setCommentsByPost((prev) => ({ ...prev, [post.id]: list }))
                                    )
                                  )
                                }
                                className="text-red-500"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={commentDraftByPost[post.id] || ''}
                              onChange={(e) =>
                                setCommentDraftByPost((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value,
                                }))
                              }
                              placeholder="Reply as manager..."
                              className="flex-1 min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-3 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddManagerComment(post)}
                              className="min-h-[36px] rounded-lg bg-indigo-600 text-white px-3 text-xs font-semibold"
                            >
                              Reply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 12. STAFF MANAGEMENT */}
      {activeTab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddStaff}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Add Hostel Staff
            </h2>
            <input
              type="text"
              required
              minLength={2}
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Staff full name *"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <select
              aria-label="Staff role"
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as StaffRole)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            >
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="tel"
              value={staffPhone}
              onChange={(e) => setStaffPhone(e.target.value)}
              placeholder="Phone number"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <input
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="Email address"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={staffShift}
              onChange={(e) => setStaffShift(e.target.value)}
              placeholder="Duty shift"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingStaff}
              className="w-full min-h-[44px] rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {savingStaff ? 'Saving...' : 'Add Staff Member'}
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Staff Roster ({staffList.length})
            </h2>
            {staffList.length === 0 ? (
              <p className="text-sm text-slate-500">No staff entries added yet.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {staffList.map((st) => (
                  <div
                    key={st.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {st.name}
                        </span>
                        <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                          · {st.role}
                        </span>
                        {st.isSafeguardingAuthorized && (
                          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Safeguarding Authorized</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {st.shift} {st.phone ? `· ${st.phone}` : ''} {st.email ? `· ${st.email}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        deleteHostelStaff(selectedPropertyId, st.id).then(loadOperationalWorkspace)
                      }
                      aria-label={`Remove ${st.name}`}
                      className="self-start sm:self-auto min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 13. SETTINGS */}
      {activeTab === 'settings' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-4 shadow-sm">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Manager Profile &amp; Account Settings
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Signed in as <span className="font-semibold">{profile.name}</span> ({profile.email}).
            Update phone details, email verification, dark mode, or sign out in Profile &amp; Settings.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-5 py-2.5 text-sm font-semibold"
          >
            <Settings className="w-4 h-4" />
            <span>Open Profile &amp; Settings</span>
          </button>
        </section>
      )}
    </div>
  );
}
