import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ApprovalStatus,
  BLUEPRINT_LIMITS,
  Hostel,
  HostelDirectoryEntry,
  PropertyStatus,
  PropertyType,
  RoomType,
  SampleResident,
  UserProfile,
  UserRole,
} from '../types';

export function slugifyHostelId(name: string, city: string): string {
  const base = `${name}-${city}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'hostel'}-${suffix}`;
}

export function mapDirectoryDoc(id: string, d: Record<string, unknown>): HostelDirectoryEntry {
  return {
    id,
    name: String(d.name ?? ''),
    propertyType: (d.propertyType as PropertyType) || 'Co-ed Hostel',
    city: String(d.city ?? ''),
    address: String(d.address ?? ''),
    locationLandmark: String(d.locationLandmark ?? ''),
    description: String(d.description ?? ''),
    photos: Array.isArray(d.photos) ? d.photos.map(String) : [],
    wardenName: String(d.wardenName ?? ''),
    contactNumber: String(d.contactNumber ?? ''),
    monthlyRent: Number(d.monthlyRent ?? 0),
    roomTypes: Array.isArray(d.roomTypes) ? (d.roomTypes as RoomType[]) : [],
    availableBeds: Number(d.availableBeds ?? 0),
    totalCapacity: Number(d.totalCapacity ?? 0),
    facilities: Array.isArray(d.facilities) ? d.facilities.map(String) : [],
    rules: String(d.rules ?? ''),
    managerId: String(d.managerId ?? d.managerUid ?? ''),
    status: 'approved',
    isActive: typeof d.isActive === 'boolean' ? d.isActive : true,
    isSample: Boolean(d.isSample),
    updatedAt: d.updatedAt,
  };
}

export function mapHostelDoc(id: string, d: Record<string, unknown>): Hostel {
  return {
    id,
    name: String(d.name ?? ''),
    propertyType: (d.propertyType as PropertyType) || 'Co-ed Hostel',
    city: String(d.city ?? ''),
    address: String(d.address ?? ''),
    locationLandmark: String(d.locationLandmark ?? ''),
    description: String(d.description ?? ''),
    photos: Array.isArray(d.photos) ? d.photos.map(String) : [],
    wardenName: String(d.wardenName ?? ''),
    wardenNote: String(d.wardenNote ?? ''),
    contactNumber: String(d.contactNumber ?? ''),
    monthlyRent: Number(d.monthlyRent ?? 0),
    roomTypes: Array.isArray(d.roomTypes) ? (d.roomTypes as RoomType[]) : [],
    availableBeds: Number(d.availableBeds ?? 0),
    totalCapacity: Number(d.totalCapacity ?? 0),
    facilities: Array.isArray(d.facilities) ? d.facilities.map(String) : [],
    rules: String(d.rules ?? ''),
    managerId: String(d.managerId ?? d.managerUid ?? ''),
    status: (d.status as PropertyStatus) || 'approved',
    isActive: typeof d.isActive === 'boolean' ? d.isActive : true,
    adminFeedback: String(d.adminFeedback ?? ''),
    isSample: Boolean(d.isSample),
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

export async function fetchHostelDirectory(): Promise<HostelDirectoryEntry[]> {
  const path = 'hostelDirectory';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'approved'),
      where('isActive', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDirectoryDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: snap.id,
      name: String(data.name ?? ''),
      email: String(data.email ?? ''),
      phone: String(data.phone ?? ''),
      room: String(data.room ?? ''),
      role: (data.role as UserRole) || 'student',
      hostelId: String(data.hostelId ?? ''),
      status: (data.status as ApprovalStatus) || 'pending',
      createdAt: data.createdAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createInitialUserProfile(params: {
  uid: string;
  name: string;
  email: string;
  phone: string;
  room: string;
  hostelId: string;
  role?: 'student' | 'manager';
}): Promise<void> {
  const trimmedName = params.name.trim().slice(0, BLUEPRINT_LIMITS.USER_NAME_MAX);
  const trimmedEmail = params.email.trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX);
  const trimmedPhone = params.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX);
  const trimmedRoom = params.room.trim().slice(0, BLUEPRINT_LIMITS.ROOM_MAX);
  const role: 'student' | 'manager' = params.role === 'manager' ? 'manager' : 'student';
  const trimmedHostelId =
    role === 'manager' ? '' : params.hostelId.trim().slice(0, BLUEPRINT_LIMITS.ID_MAX);

  if (trimmedName.length < BLUEPRINT_LIMITS.USER_NAME_MIN) {
    throw new Error('Please enter your full name.');
  }
  if (trimmedHostelId !== '' && !BLUEPRINT_LIMITS.ID_PATTERN.test(trimmedHostelId)) {
    throw new Error('Selected hostel ID is invalid.');
  }

  const path = `users/${params.uid}`;
  try {
    await setDoc(doc(db, 'users', params.uid), {
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      room: role === 'manager' ? '' : trimmedRoom,
      role,
      hostelId: trimmedHostelId,
      status: role === 'manager' ? 'approved' : 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * One-time hostel selection for unassigned students (Firestore Rules Tier 3b).
 * Persists the approved property document ID into users/{uid}.hostelId and activates dashboard access.
 */
export async function studentSelectHostel(uid: string, hostelId: string): Promise<void> {
  const cleanId = hostelId.trim();
  if (!cleanId || !BLUEPRINT_LIMITS.ID_PATTERN.test(cleanId)) {
    throw new Error('Invalid hostel selection.');
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      hostelId: cleanId,
      status: 'approved',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { name: string; phone: string; room: string }
): Promise<void> {
  const name = updates.name.trim().slice(0, BLUEPRINT_LIMITS.USER_NAME_MAX);
  const phone = updates.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX);
  const room = updates.room.trim().slice(0, BLUEPRINT_LIMITS.ROOM_MAX);

  if (name.length < BLUEPRINT_LIMITS.USER_NAME_MIN) {
    throw new Error('Name cannot be empty.');
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), { name, phone, room });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchHostelDetails(hostelId: string): Promise<Hostel | null> {
  if (!hostelId) return null;
  const path = `hostels/${hostelId}`;
  try {
    const snap = await getDoc(doc(db, 'hostels', hostelId));
    if (!snap.exists()) return null;
    return mapHostelDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchHostelStudents(hostelId: string): Promise<UserProfile[]> {
  if (!hostelId) return [];
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      where('hostelId', '==', hostelId),
      where('role', '==', 'student'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        room: String(data.room ?? ''),
        role: 'student',
        hostelId: String(data.hostelId ?? ''),
        status: (data.status as ApprovalStatus) || 'pending',
        createdAt: data.createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSampleResidents(hostelId: string): Promise<SampleResident[]> {
  if (!hostelId) return [];
  const path = `hostels/${hostelId}/sampleResidents`;
  try {
    const q = query(collection(db, 'hostels', hostelId, 'sampleResidents'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        hostelId: String(data.hostelId ?? hostelId),
        name: String(data.name ?? ''),
        room: String(data.room ?? ''),
        course: String(data.course ?? ''),
        year: String(data.year ?? ''),
        status: (data.status as ApprovalStatus) || 'approved',
        isSample: true,
        createdAt: data.createdAt,
      };
    });
  } catch {
    return [];
  }
}

export async function updateStudentApprovalStatus(
  studentUid: string,
  status: ApprovalStatus
): Promise<void> {
  const path = `users/${studentUid}`;
  try {
    await updateDoc(doc(db, 'users', studentUid), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStudentRoomAssignment(
  studentUid: string,
  room: string
): Promise<void> {
  const path = `users/${studentUid}`;
  try {
    await updateDoc(doc(db, 'users', studentUid), {
      room: room.trim().slice(0, BLUEPRINT_LIMITS.ROOM_MAX),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchAllHostels(): Promise<Hostel[]> {
  const path = 'hostels';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapHostelDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          name: String(data.name ?? ''),
          email: String(data.email ?? ''),
          phone: String(data.phone ?? ''),
          room: String(data.room ?? ''),
          role: (data.role as UserRole) || 'student',
          hostelId: String(data.hostelId ?? ''),
          status: (data.status as ApprovalStatus) || 'pending',
          createdAt: data.createdAt,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminCreateHostel(input: {
  name: string;
  propertyType?: PropertyType;
  city: string;
  address: string;
  locationLandmark?: string;
  description?: string;
  photos?: string[];
  wardenName?: string;
  wardenNote: string;
  contactNumber?: string;
  monthlyRent?: number;
  roomTypes?: RoomType[];
  totalCapacity?: number;
  availableBeds?: number;
  facilities?: string[];
  rules?: string;
  managerId?: string;
}): Promise<string> {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.HOSTEL_NAME_MAX);
  const city = input.city.trim().slice(0, BLUEPRINT_LIMITS.CITY_MAX);
  const address = input.address.trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX);
  const locationLandmark = (input.locationLandmark || '').trim().slice(0, BLUEPRINT_LIMITS.LANDMARK_MAX);
  const description = (input.description || '').trim().slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const wardenName = (input.wardenName || '').trim().slice(0, BLUEPRINT_LIMITS.WARDEN_NAME_MAX);
  const wardenNote = input.wardenNote.trim().slice(0, BLUEPRINT_LIMITS.WARDEN_NOTE_MAX);
  const contactNumber = (input.contactNumber || '').trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX);
  const rules = (input.rules || '').trim().slice(0, BLUEPRINT_LIMITS.RULES_MAX);
  const propertyType: PropertyType = input.propertyType || 'Co-ed Hostel';
  const photos = (input.photos || []).slice(0, BLUEPRINT_LIMITS.MAX_PHOTOS);
  const roomTypes: RoomType[] = input.roomTypes && input.roomTypes.length > 0 ? input.roomTypes : ['Double'];
  const monthlyRent = Math.max(0, Math.round(Number(input.monthlyRent ?? 0)));
  const totalCapacity = Math.max(0, Math.round(Number(input.totalCapacity ?? 0)));
  const availableBeds = Math.min(totalCapacity, Math.max(0, Math.round(Number(input.availableBeds ?? totalCapacity))));
  const facilities = (input.facilities || []).slice(0, 20);
  const managerId = (input.managerId || '').trim().slice(0, BLUEPRINT_LIMITS.ID_MAX);

  if (name.length < BLUEPRINT_LIMITS.HOSTEL_NAME_MIN) {
    throw new Error('Hostel name must be at least 2 characters.');
  }
  if (city.length < BLUEPRINT_LIMITS.CITY_MIN) {
    throw new Error('City must be at least 2 characters.');
  }

  const hostelId = slugifyHostelId(name, city);
  const batch = writeBatch(db);

  batch.set(doc(db, 'hostelDirectory', hostelId), {
    name,
    propertyType,
    city,
    address,
    locationLandmark,
    description,
    photos,
    wardenName,
    contactNumber,
    monthlyRent,
    roomTypes,
    availableBeds,
    totalCapacity,
    facilities,
    rules,
    managerId,
    status: 'approved',
    isActive: true,
    isSample: false,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'hostels', hostelId), {
    name,
    propertyType,
    city,
    address,
    locationLandmark,
    description,
    photos,
    wardenName,
    wardenNote,
    contactNumber,
    monthlyRent,
    roomTypes,
    availableBeds,
    totalCapacity,
    facilities,
    rules,
    managerId,
    status: 'approved',
    isActive: true,
    adminFeedback: '',
    isSample: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return hostelId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `hostels/${hostelId}`);
  }
}

export async function adminAssignManager(params: {
  user: UserProfile;
  hostelId: string;
  hostel?: Hostel;
  previousManagerUid?: string;
}): Promise<void> {
  const { user, hostelId, hostel, previousManagerUid } = params;
  if (!hostelId || !BLUEPRINT_LIMITS.ID_PATTERN.test(hostelId)) {
    throw new Error('Please choose a valid hostel.');
  }

  const batch = writeBatch(db);

  if (user.role === 'manager' && user.hostelId && user.hostelId !== hostelId) {
    batch.update(doc(db, 'hostels', user.hostelId), {
      managerId: '',
      updatedAt: serverTimestamp(),
    });
  }

  if (previousManagerUid && previousManagerUid !== user.uid) {
    batch.update(doc(db, 'users', previousManagerUid), {
      role: 'student',
      hostelId: '',
      status: 'pending',
    });
  }

  batch.update(doc(db, 'users', user.uid), {
    role: 'manager',
    hostelId,
    status: 'approved',
  });

  if (hostel) {
    batch.set(
      doc(db, 'hostels', hostelId),
      {
        name: hostel.name,
        propertyType: hostel.propertyType || 'Co-ed Hostel',
        city: hostel.city,
        address: hostel.address || '',
        locationLandmark: hostel.locationLandmark || '',
        description: hostel.description || '',
        photos: hostel.photos || [],
        wardenName: hostel.wardenName || '',
        wardenNote: hostel.wardenNote || '',
        contactNumber: hostel.contactNumber || '',
        monthlyRent: Number(hostel.monthlyRent || 0),
        roomTypes: hostel.roomTypes && hostel.roomTypes.length > 0 ? hostel.roomTypes : ['Double'],
        availableBeds: Number(hostel.availableBeds || 0),
        totalCapacity: Number(hostel.totalCapacity || 0),
        facilities: hostel.facilities || [],
        rules: hostel.rules || '',
        managerId: user.uid,
        status: hostel.status || 'approved',
        isActive: typeof hostel.isActive === 'boolean' ? hostel.isActive : true,
        adminFeedback: hostel.adminFeedback || '',
        isSample: Boolean(hostel.isSample),
        createdAt: hostel.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    if (hostel.status === 'approved' && hostel.isActive) {
      batch.set(doc(db, 'hostelDirectory', hostelId), {
        name: hostel.name,
        propertyType: hostel.propertyType || 'Co-ed Hostel',
        city: hostel.city,
        address: hostel.address || '',
        locationLandmark: hostel.locationLandmark || '',
        description: hostel.description || '',
        photos: hostel.photos || [],
        wardenName: hostel.wardenName || '',
        contactNumber: hostel.contactNumber || '',
        monthlyRent: Number(hostel.monthlyRent || 0),
        roomTypes: hostel.roomTypes && hostel.roomTypes.length > 0 ? hostel.roomTypes : ['Double'],
        availableBeds: Number(hostel.availableBeds || 0),
        totalCapacity: Number(hostel.totalCapacity || 0),
        facilities: hostel.facilities || [],
        rules: hostel.rules || '',
        managerId: user.uid,
        status: 'approved',
        isActive: true,
        isSample: Boolean(hostel.isSample),
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    batch.update(doc(db, 'hostels', hostelId), {
      managerId: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function adminRevokeManager(user: UserProfile): Promise<void> {
  const batch = writeBatch(db);

  if (user.hostelId) {
    batch.update(doc(db, 'hostels', user.hostelId), {
      managerId: '',
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', user.uid), {
    role: 'student',
    hostelId: '',
    status: 'pending',
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}
