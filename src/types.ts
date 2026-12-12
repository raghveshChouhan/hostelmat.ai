export type UserRole = 'student' | 'manager' | 'admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type PropertyType =
  | 'Boys Hostel'
  | 'Girls Hostel'
  | 'Co-ed Hostel'
  | 'Boys PG'
  | 'Girls PG'
  | 'Co-ed PG';

export type PropertyStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'suspended';

export type RoomType = 'Single' | 'Double' | 'Triple' | 'Four-Sharing' | 'Dorm';

export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export const PROPERTY_TYPES: PropertyType[] = [
  'Boys Hostel',
  'Girls Hostel',
  'Co-ed Hostel',
  'Boys PG',
  'Girls PG',
  'Co-ed PG',
];

export const ROOM_TYPES: RoomType[] = [
  'Single',
  'Double',
  'Triple',
  'Four-Sharing',
  'Dorm',
];

export const FACILITY_OPTIONS: string[] = [
  'Wi-Fi',
  'Meals / Mess',
  'Laundry',
  'AC Rooms',
  'CCTV Security',
  'Power Backup',
  'Study Room',
  'Hot Water',
  'Parking',
  'Housekeeping',
  'RO Drinking Water',
  'Gym',
];

// All 11 required complaint & safeguarding categories
export type OperationalComplaintCategory =
  | 'Water and Plumbing'
  | 'Electricity'
  | 'Cleanliness and Hygiene'
  | 'Food and Mess'
  | 'Room and Furniture'
  | 'Wi-Fi and Internet'
  | 'Security and Safety'
  | 'Management Issues'
  | 'Other Complaints';

export type SafeguardingComplaintCategory =
  | 'Bullying and Ragging'
  | 'Harassment and Discrimination';

export type ComplaintCategory =
  | OperationalComplaintCategory
  | SafeguardingComplaintCategory;

export const SAFEGUARDING_COMPLAINT_CATEGORIES: SafeguardingComplaintCategory[] = [
  'Bullying and Ragging',
  'Harassment and Discrimination',
];

export const OPERATIONAL_COMPLAINT_CATEGORIES: OperationalComplaintCategory[] = [
  'Water and Plumbing',
  'Electricity',
  'Cleanliness and Hygiene',
  'Food and Mess',
  'Room and Furniture',
  'Wi-Fi and Internet',
  'Security and Safety',
  'Management Issues',
  'Other Complaints',
];

export const ALL_COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Water and Plumbing',
  'Electricity',
  'Cleanliness and Hygiene',
  'Food and Mess',
  'Room and Furniture',
  'Wi-Fi and Internet',
  'Security and Safety',
  'Bullying and Ragging',
  'Harassment and Discrimination',
  'Management Issues',
  'Other Complaints',
];

export type SafeReportCategory =
  | SafeguardingComplaintCategory
  | 'Safety Threat'
  | 'Staff Misconduct'
  | 'Other';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'In Progress'
  | 'Escalated'
  | 'Resolved';

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Escalated',
  'Resolved',
];

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Urgent';

export const PRIORITY_LEVELS: PriorityLevel[] = ['Low', 'Medium', 'High', 'Urgent'];

export type ComplaintPrivacyMode = 'standard' | 'confidential' | 'anonymous';

export type NoticeCategory =
  | 'General'
  | 'Pinned'
  | 'Mess'
  | 'Maintenance'
  | 'Events'
  | 'Rules';

export const NOTICE_CATEGORIES: NoticeCategory[] = [
  'General',
  'Pinned',
  'Mess',
  'Maintenance',
  'Events',
  'Rules',
];

export type NoticePriority = 'Normal' | 'Important' | 'Urgent';

export const NOTICE_PRIORITIES: NoticePriority[] = ['Normal', 'Important', 'Urgent'];

export type MaintenanceStatus = 'Open' | 'Assigned' | 'In Progress' | 'Completed';

export const MAINTENANCE_STATUSES: MaintenanceStatus[] = [
  'Open',
  'Assigned',
  'In Progress',
  'Completed',
];

export type CommunityPostCategory = 'Discussion' | 'Event' | 'Update' | 'Question';

export const COMMUNITY_CATEGORIES: CommunityPostCategory[] = [
  'Discussion',
  'Event',
  'Update',
  'Question',
];

export type StaffRole =
  | 'Warden'
  | 'Assistant Warden'
  | 'Caretaker'
  | 'Mess Supervisor'
  | 'Security Lead'
  | 'Safeguarding Officer';

export const STAFF_ROLES: StaffRole[] = [
  'Warden',
  'Assistant Warden',
  'Caretaker',
  'Mess Supervisor',
  'Security Lead',
  'Safeguarding Officer',
];

export type AppRoute =
  | 'welcome'
  | 'student-auth'
  | 'manager-auth'
  | 'waiting'
  | 'discovery'
  | 'dashboard'
  | 'notices'
  | 'complaints'
  | 'community'
  | 'mess'
  | 'marketplace'
  | 'safespace'
  | 'emergency'
  | 'profile';

export const BLUEPRINT_LIMITS = {
  HOSTEL_NAME_MIN: 2,
  HOSTEL_NAME_MAX: 100,
  CITY_MIN: 2,
  CITY_MAX: 80,
  ADDRESS_MAX: 300,
  LANDMARK_MAX: 160,
  DESCRIPTION_MAX: 1500,
  WARDEN_NAME_MAX: 100,
  WARDEN_NOTE_MAX: 300,
  RULES_MAX: 1200,
  ADMIN_FEEDBACK_MAX: 500,
  BOOKING_NOTES_MAX: 500,
  MANAGER_RESPONSE_MAX: 300,
  ROOM_NOTES_MAX: 200,
  MAX_PHOTOS: 5,
  USER_NAME_MIN: 1,
  USER_NAME_MAX: 100,
  EMAIL_MAX: 160,
  PHONE_MAX: 24,
  ROOM_MAX: 32,
  ID_MAX: 128,
  NOTICE_TITLE_MAX: 140,
  NOTICE_BODY_MAX: 1500,
  COMPLAINT_TITLE_MAX: 140,
  COMPLAINT_DESC_MAX: 1500,
  SAFEREPORT_DESC_MAX: 2000,
  MESSAGE_BODY_MAX: 1000,
  POST_TITLE_MAX: 140,
  POST_BODY_MAX: 1500,
  COMMENT_BODY_MAX: 600,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface HostelDirectoryEntry {
  id: string;
  name: string;
  propertyType: PropertyType;
  city: string;
  address: string;
  locationLandmark: string;
  description: string;
  photos: string[];
  wardenName: string;
  contactNumber: string;
  monthlyRent: number;
  roomTypes: RoomType[];
  availableBeds: number;
  totalCapacity: number;
  facilities: string[];
  rules: string;
  managerId: string;
  status: 'approved';
  isActive: boolean;
  isSample?: boolean;
  updatedAt?: unknown;
}

export interface Hostel {
  id: string;
  name: string;
  propertyType: PropertyType;
  city: string;
  address: string;
  locationLandmark: string;
  description: string;
  photos: string[];
  wardenName: string;
  wardenNote: string;
  contactNumber: string;
  monthlyRent: number;
  roomTypes: RoomType[];
  availableBeds: number;
  totalCapacity: number;
  facilities: string[];
  rules: string;
  managerId: string;
  status: PropertyStatus;
  isActive: boolean;
  adminFeedback: string;
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PropertyRoom {
  id: string;
  propertyId: string;
  managerId: string;
  roomNumber: string;
  roomType: RoomType;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  monthlyRent: number;
  isAvailable: boolean;
  notes: string;
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookingRequest {
  id: string;
  propertyId: string;
  propertyName: string;
  managerId: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  roomId: string;
  roomType: RoomType;
  roomNumber: string;
  moveInDate: string;
  notes: string;
  status: BookingStatus;
  managerResponse: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HostelNotice {
  id: string;
  hostelId: string;
  title: string;
  category: NoticeCategory;
  priority: NoticePriority;
  body: string;
  attachmentUrl: string;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HostelComplaint {
  id: string;
  source: 'complaint';
  trackingId: string;
  hostelId: string;
  authorUid: string;
  authorDisplayName: string;
  category: OperationalComplaintCategory;
  priority: PriorityLevel;
  privacyMode: ComplaintPrivacyMode;
  title: string;
  description: string;
  evidenceUrls: string[];
  status: ComplaintStatus;
  assignedToName: string;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SafeReport {
  id: string;
  source: 'safereport';
  trackingId: string;
  authorUid: string;
  authorDisplayName: string;
  hostelId: string;
  category: SafeReportCategory;
  priority: PriorityLevel;
  privacyMode: 'confidential' | 'anonymous';
  title: string;
  description: string;
  evidenceUrls: string[];
  status: ComplaintStatus;
  safeguardingNotes: string;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UnifiedTicket = HostelComplaint | SafeReport;

export interface TicketMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: 'student' | 'manager' | 'admin' | 'safeguarding';
  body: string;
  createdAt?: unknown;
}

export interface MaintenanceRequest {
  id: string;
  hostelId: string;
  title: string;
  area: string;
  category: string;
  priority: PriorityLevel;
  status: MaintenanceStatus;
  assignedStaff: string;
  description: string;
  reportedByUid: string;
  reportedByName: string;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MessDaySchedule {
  day: string;
  breakfast: string;
  lunch: string;
  snacks: string;
  dinner: string;
}

export interface HostelMessMenu {
  id: string;
  hostelId: string;
  breakfastTime: string;
  lunchTime: string;
  snacksTime: string;
  dinnerTime: string;
  specialNote: string;
  days: MessDaySchedule[];
  updatedByUid: string;
  isSample: boolean;
  updatedAt?: unknown;
}

export interface CommunityPost {
  id: string;
  hostelId: string;
  authorUid: string;
  authorName: string;
  authorRole: 'student' | 'manager' | 'admin';
  category: CommunityPostCategory;
  title: string;
  body: string;
  pinned: boolean;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: 'student' | 'manager' | 'admin';
  body: string;
  createdAt?: unknown;
}

export interface HostelStaff {
  id: string;
  hostelId: string;
  name: string;
  role: StaffRole;
  phone: string;
  email: string;
  shift: string;
  status: 'active' | 'inactive';
  isSafeguardingAuthorized: boolean;
  linkedUid: string;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SampleResident {
  id: string;
  hostelId: string;
  name: string;
  room: string;
  course: string;
  year: string;
  status: ApprovalStatus;
  isSample: true;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  room: string;
  role: UserRole;
  hostelId: string;
  status: ApprovalStatus;
  createdAt?: unknown;
}

export interface NationalHelpline {
  id: string;
  number: string;
  title: string;
  description: string;
  availability: string;
}

export const NATIONAL_HELPLINES: NationalHelpline[] = [
  {
    id: 'emergency-112',
    number: '112',
    title: 'National Emergency Response',
    description: 'Police, fire, and ambulance emergency dispatch across India.',
    availability: '24/7 Toll-Free',
  },
  {
    id: 'women-181',
    number: '181',
    title: 'Women Helpline',
    description: 'Immediate support and rescue assistance for women in distress.',
    availability: '24/7 Toll-Free',
  },
  {
    id: 'antiragging-1800',
    number: '1800-180-5522',
    title: 'UGC Anti-Ragging Helpline',
    description: '24-hour national helpline for reporting campus or hostel ragging.',
    availability: '24/7 Toll-Free',
  },
  {
    id: 'telemanas-14416',
    number: '14416',
    title: 'Tele-MANAS Mental Health',
    description: 'Confidential counselling and mental health support from trained specialists.',
    availability: '24/7 Toll-Free',
  },
];
