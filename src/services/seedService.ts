import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_WEEKLY_MENU_DAYS } from './workspaceService';

export const SAMPLE_FAB_HOSTEL_ID = 'sample-fab-hostel';
export const SAMPLE_WARDEN_UID = 'sample-warden-uid';

export async function checkFabHostelSampleExists(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'hostelDirectory', SAMPLE_FAB_HOSTEL_ID));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Seeds repeatable, isolated sample data for FAB Hostel (Bangalore, Karnataka).
 * Strictly labelled with `isSample: true`, creates zero fake Auth accounts,
 * and can be cleanly removed by Platform Administrators via `removeFabHostelSampleData()`.
 */
export async function seedFabHostelSampleData(
  callerUid: string,
  callerName: string
): Promise<void> {
  const alreadyExists = await checkFabHostelSampleExists();
  if (alreadyExists) {
    return;
  }

  const photos = [
    '/src/assets/images/fab_hostel_exterior_1797090609128.jpg',
    '/src/assets/images/hostel_study_lounge_1797090609733.jpg',
    '/src/assets/images/hostel_shared_room_1797090610866.jpg',
  ];
  const facilities = ['Wi-Fi', 'Meals / Mess', 'Laundry', 'CCTV Security', 'Study Room'];
  const roomTypes = ['Single', 'Double', 'Triple'];

  // Batch 1: Parent hostel + student-facing directory listing (must commit before subcollections)
  const batch1 = writeBatch(db);
  batch1.set(doc(db, 'hostelDirectory', SAMPLE_FAB_HOSTEL_ID), {
    name: 'FAB Hostel',
    propertyType: 'Boys Hostel',
    city: 'Bangalore, Karnataka',
    address: 'Example Road, Indiranagar, Bangalore, Karnataka',
    locationLandmark: 'Indiranagar Metro Station',
    description:
      'Sample data: A modern, well-ventilated boys hostel in Bangalore featuring high-speed Wi-Fi, hygienic homestyle mess meals, quiet study lounge, laundry access, and 24/7 CCTV monitoring.',
    photos,
    wardenName: 'Rajesh Kumar',
    contactNumber: '9876543210',
    monthlyRent: 10000,
    roomTypes,
    availableBeds: 3,
    totalCapacity: 100,
    facilities,
    rules:
      'Sample rules: Gate entry closes at 10:30 PM. Visitors allowed in lobby 9 AM – 7 PM. Zero tolerance for ragging, smoking, or alcohol on campus.',
    managerId: SAMPLE_WARDEN_UID,
    status: 'approved',
    isActive: true,
    isSample: true,
    updatedAt: serverTimestamp(),
  });

  batch1.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID), {
    name: 'FAB Hostel',
    propertyType: 'Boys Hostel',
    city: 'Bangalore, Karnataka',
    address: 'Example Road, Indiranagar, Bangalore, Karnataka',
    locationLandmark: 'Indiranagar Metro Station',
    description:
      'Sample data: A modern, well-ventilated boys hostel in Bangalore featuring high-speed Wi-Fi, hygienic homestyle mess meals, quiet study lounge, laundry access, and 24/7 CCTV monitoring.',
    photos,
    wardenName: 'Rajesh Kumar',
    wardenNote: 'Sample warden office hours: 8:30 AM – 8:00 PM at Ground Floor Desk.',
    contactNumber: '9876543210',
    monthlyRent: 10000,
    roomTypes,
    availableBeds: 3,
    totalCapacity: 100,
    facilities,
    rules:
      'Sample rules: Gate entry closes at 10:30 PM. Visitors allowed in lobby 9 AM – 7 PM. Zero tolerance for ragging, smoking, or alcohol on campus.',
    managerId: SAMPLE_WARDEN_UID,
    status: 'approved',
    isActive: true,
    adminFeedback: '',
    isSample: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `hostels/${SAMPLE_FAB_HOSTEL_ID}`);
  }

  // Batch 2: Sample residents, notices, 5 operational complaints, 1 anonymous bullying safeReport,
  // 2 maintenance requests, 1 weekly mess menu, 3 community posts, 3 rooms, and 2 staff entries.
  const batch2 = writeBatch(db);

  // 5 sample student records
  const sampleStudents = [
    { id: 'sample-stu-1', name: 'Rohan Sharma (Sample)', room: 'B-104', course: 'B.Tech CSE', year: '2nd Year' },
    { id: 'sample-stu-2', name: 'Karthik Nair (Sample)', room: 'B-208', course: 'B.E. ECE', year: '3rd Year' },
    { id: 'sample-stu-3', name: 'Aditya Verma (Sample)', room: 'A-112', course: 'BBA Analytics', year: '1st Year' },
    { id: 'sample-stu-4', name: 'Siddharth Rao (Sample)', room: 'C-301', course: 'M.Tech AI', year: '1st Year' },
    { id: 'sample-stu-5', name: 'Vikram Patel (Sample)', room: 'B-208', course: 'B.Sc Data Science', year: '2nd Year' },
  ];
  for (const stu of sampleStudents) {
    batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'sampleResidents', stu.id), {
      hostelId: SAMPLE_FAB_HOSTEL_ID,
      name: stu.name,
      room: stu.room,
      course: stu.course,
      year: stu.year,
      status: 'approved',
      isSample: true,
      createdAt: serverTimestamp(),
    });
  }

  // 3 sample announcements
  const notices = [
    {
      id: 'sample-notice-1',
      title: 'Sample: Overhead Tank Cleaning & Brief Water Shutoff',
      category: 'Maintenance',
      priority: 'Urgent',
      pinned: true,
      body: 'Scheduled quarterly tank sanitization will take place this Sunday from 10:00 AM to 12:30 PM. Please store drinking and washroom water in advance.',
    },
    {
      id: 'sample-notice-2',
      title: 'Sample: Night Study Hall Extended During Exam Fortnight',
      category: 'General',
      priority: 'Important',
      pinned: true,
      body: 'The 2nd-floor Study Lounge is now open 24/7 with extra coffee flasks available near the reception from 10:00 PM to 2:00 AM.',
    },
    {
      id: 'sample-notice-3',
      title: 'Sample: Sunday Special South & North Indian Mess Menu',
      category: 'Mess',
      priority: 'Normal',
      pinned: false,
      body: 'Mess committee feedback has been incorporated. Sunday lunch will feature Veg Dum Biryani, Raita, and Gulab Jamun between 12:30 PM and 2:45 PM.',
    },
  ];
  for (const n of notices) {
    batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'notices', n.id), {
      hostelId: SAMPLE_FAB_HOSTEL_ID,
      title: n.title,
      category: n.category,
      priority: n.priority,
      body: n.body,
      attachmentUrl: '',
      pinned: n.pinned,
      authorUid: callerUid,
      authorName: 'Rajesh Kumar (Warden)',
      isSample: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 5 sample operational complaints across key categories
  const complaints = [
    {
      id: 'sample-cmp-1',
      trackingId: 'HM-FAB101',
      authorDisplayName: 'Rohan Sharma (Room B-104)',
      category: 'Water and Plumbing',
      priority: 'High',
      privacyMode: 'standard',
      title: 'Sample: Low hot water pressure on 2nd Floor West Wing',
      description: 'Solar water heater line near rooms B-201 to B-210 only delivers lukewarm water after 7:30 AM.',
      status: 'In Progress',
      assignedToName: 'Ramesh (Plumber)',
    },
    {
      id: 'sample-cmp-2',
      trackingId: 'HM-FAB102',
      authorDisplayName: 'Karthik Nair (Room B-208)',
      category: 'Wi-Fi and Internet',
      priority: 'High',
      privacyMode: 'standard',
      title: 'Sample: Frequent Wi-Fi packet loss in Study Lounge',
      description: 'The router near Study Lounge drops connection every 20 minutes during evening classes.',
      status: 'Under Review',
      assignedToName: 'IT Support Desk',
    },
    {
      id: 'sample-cmp-3',
      trackingId: 'HM-FAB103',
      authorDisplayName: 'Aditya Verma (Room A-112)',
      category: 'Electricity',
      priority: 'Medium',
      privacyMode: 'standard',
      title: 'Sample: Flickering LED tube light & desk socket in A-112',
      description: 'Study desk power point sparks mildly when plugging in laptop charger; needs socket replacement.',
      status: 'Submitted',
      assignedToName: '',
    },
    {
      id: 'sample-cmp-4',
      trackingId: 'HM-FAB104',
      authorDisplayName: 'Anonymous Resident',
      category: 'Food and Mess',
      priority: 'Medium',
      privacyMode: 'anonymous',
      title: 'Sample: Dinner chapatis served cold after 9:00 PM',
      description: 'Residents returning from evening labs after 9 PM get cold rotis; please keep warmers active until 9:45 PM.',
      status: 'Under Review',
      assignedToName: 'Mess Supervisor',
    },
    {
      id: 'sample-cmp-5',
      trackingId: 'HM-FAB105',
      authorDisplayName: 'Vikram Patel (Room B-208)',
      category: 'Cleanliness and Hygiene',
      priority: 'Low',
      privacyMode: 'standard',
      title: 'Sample: Corridor dustbin near laundry room overflowing',
      description: 'Needs twice-daily pickup on weekends when laundry traffic is high.',
      status: 'Resolved',
      assignedToName: 'Housekeeping Lead',
    },
  ];
  for (const c of complaints) {
    batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'complaints', c.id), {
      trackingId: c.trackingId,
      hostelId: SAMPLE_FAB_HOSTEL_ID,
      authorUid: callerUid,
      authorDisplayName: c.authorDisplayName,
      category: c.category,
      priority: c.priority,
      privacyMode: c.privacyMode,
      title: c.title,
      description: c.description,
      evidenceUrls: [],
      status: c.status,
      assignedToName: c.assignedToName,
      isSample: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 1 sample anonymous bullying report (strictly in /safeReports, hidden from regular hostel managers)
  batch2.set(doc(db, 'safeReports', 'sample-safereport-bullying-1'), {
    trackingId: 'HM-SAFE99',
    authorUid: callerUid,
    authorDisplayName: 'Anonymous Resident',
    hostelId: SAMPLE_FAB_HOSTEL_ID,
    category: 'Bullying and Ragging',
    priority: 'Urgent',
    privacyMode: 'anonymous',
    title: 'Sample: Late-night verbal intimidation near 3rd Floor staircase',
    description:
      'Sample safeguarding record: Senior residents have been demanding chores and blocking corridor access for first-year students after 11:00 PM. Reporter requested strict anonymity.',
    evidenceUrls: [],
    status: 'Under Review',
    safeguardingNotes: 'Escalated to Safeguarding Officer & Platform Admin review queue.',
    isSample: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2 sample maintenance requests
  batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'maintenance', 'sample-mnt-1'), {
    hostelId: SAMPLE_FAB_HOSTEL_ID,
    title: 'Sample: Washing Machine #2 Spin Cycle Error',
    area: 'Ground Floor Laundry Bay',
    category: 'Appliances',
    priority: 'High',
    status: 'In Progress',
    assignedStaff: 'Suresh Technician',
    description: 'Displays E4 drainage alert mid-cycle; replacement drain pump ordered.',
    reportedByUid: callerUid,
    reportedByName: callerName || 'HostelMate User',
    isSample: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'maintenance', 'sample-mnt-2'), {
    hostelId: SAMPLE_FAB_HOSTEL_ID,
    title: 'Sample: Main Gate Biometric Scanner Calibration',
    area: 'Main Entrance',
    category: 'Security & Access',
    priority: 'Medium',
    status: 'Assigned',
    assignedStaff: 'Security Lead',
    description: 'Secondary fingerprint reader slow to respond during morning rush.',
    reportedByUid: callerUid,
    reportedByName: callerName || 'HostelMate User',
    isSample: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 1 weekly mess menu
  batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'messMenu', 'weekly'), {
    hostelId: SAMPLE_FAB_HOSTEL_ID,
    breakfastTime: '7:30 AM – 9:30 AM',
    lunchTime: '12:30 PM – 2:30 PM',
    snacksTime: '5:00 PM – 6:00 PM',
    dinnerTime: '7:45 PM – 9:45 PM',
    specialNote:
      'Sample menu: Pure RO drinking water & fresh fruit bowl provided daily. High-protein sprout counter open at breakfast.',
    days: DEFAULT_WEEKLY_MENU_DAYS,
    updatedByUid: callerUid,
    isSample: true,
    updatedAt: serverTimestamp(),
  });

  // 3 sample community posts
  const posts = [
    {
      id: 'sample-post-1',
      category: 'Event',
      title: 'Sample: Saturday Badminton & Table Tennis Doubles Night',
      body: 'Looking for partners for the FAB Hostel weekend sports meetup at the courtyard at 6:30 PM. Drop a comment with your room number!',
      pinned: true,
    },
    {
      id: 'sample-post-2',
      category: 'Question',
      title: 'Sample: Anyone commuting toward Koramangala tech park at 8:30 AM?',
      body: 'Starting an internship next Monday—happy to split an auto or cab share with 2–3 residents from FAB Hostel.',
      pinned: false,
    },
    {
      id: 'sample-post-3',
      category: 'Update',
      title: 'Sample: Quiet Study Hours Feedback Thread',
      body: 'Reminder to keep acoustic music and calls inside rooms or courtyard after 10:00 PM so everyone in the Study Lounge can focus.',
      pinned: false,
    },
  ];
  for (const p of posts) {
    batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'communityPosts', p.id), {
      hostelId: SAMPLE_FAB_HOSTEL_ID,
      authorUid: callerUid,
      authorName: 'FAB Hostel Community (Sample)',
      authorRole: 'manager',
      category: p.category,
      title: p.title,
      body: p.body,
      pinned: p.pinned,
      isSample: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 3 sample rooms (showing total 100 beds with 3 open across sample wing)
  const rooms = [
    { id: 'sample-rm-101', roomNumber: 'A-101', roomType: 'Single', totalBeds: 1, occupiedBeds: 0, availableBeds: 1, monthlyRent: 13500, notes: 'Corner single room, study desk, attached bath' },
    { id: 'sample-rm-204', roomNumber: 'B-204', roomType: 'Double', totalBeds: 2, occupiedBeds: 1, availableBeds: 1, monthlyRent: 10000, notes: 'Twin-sharing room with balcony' },
    { id: 'sample-rm-305', roomNumber: 'C-305', roomType: 'Triple', totalBeds: 3, occupiedBeds: 2, availableBeds: 1, monthlyRent: 8500, notes: 'Spacious triple room near Study Lounge' },
  ];
  for (const rm of rooms) {
    batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'rooms', rm.id), {
      propertyId: SAMPLE_FAB_HOSTEL_ID,
      managerId: SAMPLE_WARDEN_UID,
      roomNumber: rm.roomNumber,
      roomType: rm.roomType,
      totalBeds: rm.totalBeds,
      occupiedBeds: rm.occupiedBeds,
      availableBeds: rm.availableBeds,
      monthlyRent: rm.monthlyRent,
      isAvailable: true,
      notes: rm.notes,
      isSample: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2 sample staff members
  batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'staff', 'sample-staff-warden'), {
    hostelId: SAMPLE_FAB_HOSTEL_ID,
    name: 'Rajesh Kumar',
    role: 'Warden',
    phone: '9876543210',
    email: 'warden.sample@example.com',
    shift: 'Day Shift (8 AM – 8 PM)',
    status: 'active',
    isSafeguardingAuthorized: false,
    linkedUid: '',
    isSample: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch2.set(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, 'staff', 'sample-staff-safeguarding'), {
    hostelId: SAMPLE_FAB_HOSTEL_ID,
    name: 'Dr. Meera Nair',
    role: 'Safeguarding Officer',
    phone: '9876501122',
    email: 'safeguarding.sample@example.com',
    shift: 'On-Call Confidential Support',
    status: 'active',
    isSafeguardingAuthorized: true,
    linkedUid: '',
    isSample: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `hostels/${SAMPLE_FAB_HOSTEL_ID}/seed`);
  }
}

export async function removeFabHostelSampleData(): Promise<void> {
  const subcollections = [
    'sampleResidents',
    'notices',
    'complaints',
    'maintenance',
    'messMenu',
    'communityPosts',
    'rooms',
    'staff',
  ];

  try {
    const batch = writeBatch(db);

    for (const sub of subcollections) {
      const snap = await getDocs(
        query(collection(db, 'hostels', SAMPLE_FAB_HOSTEL_ID, sub), limit(100))
      );
      snap.docs.forEach((d) => {
        batch.delete(d.ref);
      });
    }

    const safeSnap = await getDocs(
      query(collection(db, 'safeReports'), where('isSample', '==', true), limit(50))
    );
    safeSnap.docs.forEach((d) => {
      batch.delete(d.ref);
    });

    batch.delete(doc(db, 'hostelDirectory', SAMPLE_FAB_HOSTEL_ID));
    batch.delete(doc(db, 'hostels', SAMPLE_FAB_HOSTEL_ID));

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `hostels/${SAMPLE_FAB_HOSTEL_ID}`);
  }
}
