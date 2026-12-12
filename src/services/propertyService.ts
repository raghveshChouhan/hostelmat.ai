import {
  collection,
  deleteDoc,
  doc,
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
  BLUEPRINT_LIMITS,
  Hostel,
  PropertyRoom,
  PropertyStatus,
  PropertyType,
  RoomType,
} from '../types';
import { mapHostelDoc, slugifyHostelId } from './hostelService';

export interface PropertySubmissionInput {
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
  totalCapacity: number;
  availableBeds: number;
  facilities: string[];
  rules: string;
}

export async function compressPhotoFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const maxDim = 840;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas image processing is unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    if (dataUrl.length > 170000) {
      return canvas.toDataURL('image/jpeg', 0.52);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function sanitizePropertyInput(input: PropertySubmissionInput) {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.HOSTEL_NAME_MAX);
  const city = input.city.trim().slice(0, BLUEPRINT_LIMITS.CITY_MAX);
  const address = input.address.trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX);
  const locationLandmark = input.locationLandmark.trim().slice(0, BLUEPRINT_LIMITS.LANDMARK_MAX);
  const description = input.description.trim().slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
  const wardenName = input.wardenName.trim().slice(0, BLUEPRINT_LIMITS.WARDEN_NAME_MAX);
  const wardenNote = input.wardenNote.trim().slice(0, BLUEPRINT_LIMITS.WARDEN_NOTE_MAX);
  const contactNumber = input.contactNumber.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX);
  const rules = input.rules.trim().slice(0, BLUEPRINT_LIMITS.RULES_MAX);
  const photos = input.photos
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && p.length <= 180000)
    .slice(0, BLUEPRINT_LIMITS.MAX_PHOTOS);
  const roomTypes = (input.roomTypes.length > 0 ? input.roomTypes : ['Double']).slice(0, 10);
  const facilities = input.facilities.slice(0, 20);
  const monthlyRent = Math.max(0, Math.min(1000000, Math.round(Number(input.monthlyRent || 0))));
  const totalCapacity = Math.max(0, Math.min(10000, Math.round(Number(input.totalCapacity || 0))));
  const availableBeds = Math.min(
    totalCapacity,
    Math.max(0, Math.round(Number(input.availableBeds ?? totalCapacity)))
  );

  if (name.length < BLUEPRINT_LIMITS.HOSTEL_NAME_MIN) {
    throw new Error('Property name must be at least 2 characters.');
  }
  if (city.length < BLUEPRINT_LIMITS.CITY_MIN) {
    throw new Error('City must be at least 2 characters.');
  }
  if (!address) {
    throw new Error('Full address is required.');
  }
  if (!contactNumber) {
    throw new Error('Contact number is required.');
  }

  return {
    name,
    propertyType: input.propertyType,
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
    totalCapacity,
    availableBeds,
    facilities,
    rules,
  };
}

export async function managerSubmitProperty(
  managerId: string,
  input: PropertySubmissionInput
): Promise<string> {
  const clean = sanitizePropertyInput(input);
  const propertyId = slugifyHostelId(clean.name, clean.city);
  const path = `hostels/${propertyId}`;

  try {
    await setDoc(doc(db, 'hostels', propertyId), {
      ...clean,
      managerId,
      status: 'pending',
      isActive: false,
      adminFeedback: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return propertyId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function managerUpdateProperty(
  existing: Hostel,
  input: PropertySubmissionInput,
  resubmitForApproval = false
): Promise<void> {
  const clean = sanitizePropertyInput(input);
  const nextStatus: PropertyStatus =
    resubmitForApproval && existing.status === 'changes_requested'
      ? 'pending'
      : existing.status;

  const batch = writeBatch(db);
  batch.update(doc(db, 'hostels', existing.id), {
    ...clean,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  if (existing.status === 'approved' && existing.isActive) {
    batch.update(doc(db, 'hostelDirectory', existing.id), {
      name: clean.name,
      propertyType: clean.propertyType,
      city: clean.city,
      address: clean.address,
      locationLandmark: clean.locationLandmark,
      description: clean.description,
      photos: clean.photos,
      wardenName: clean.wardenName,
      contactNumber: clean.contactNumber,
      monthlyRent: clean.monthlyRent,
      roomTypes: clean.roomTypes,
      availableBeds: clean.availableBeds,
      totalCapacity: clean.totalCapacity,
      facilities: clean.facilities,
      rules: clean.rules,
      managerId: existing.managerId,
      status: 'approved',
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `hostels/${existing.id}`);
  }
}

export async function managerUpdatePropertyAvailability(
  property: Hostel,
  availableBeds: number,
  totalCapacity: number
): Promise<void> {
  const cap = Math.max(0, Math.min(10000, Math.round(totalCapacity)));
  const avail = Math.min(cap, Math.max(0, Math.round(availableBeds)));
  const batch = writeBatch(db);

  batch.update(doc(db, 'hostels', property.id), {
    totalCapacity: cap,
    availableBeds: avail,
    updatedAt: serverTimestamp(),
  });

  if (property.status === 'approved' && property.isActive) {
    batch.update(doc(db, 'hostelDirectory', property.id), {
      totalCapacity: cap,
      availableBeds: avail,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `hostels/${property.id}`);
  }
}

export async function fetchManagerProperties(managerId: string): Promise<Hostel[]> {
  const path = 'hostels';
  try {
    const q = query(
      collection(db, path),
      where('managerId', '==', managerId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapHostelDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Room Management ---
export async function fetchPropertyRooms(propertyId: string): Promise<PropertyRoom[]> {
  if (!propertyId) return [];
  const path = `hostels/${propertyId}/rooms`;
  try {
    const q = query(collection(db, 'hostels', propertyId, 'rooms'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          propertyId: String(data.propertyId ?? propertyId),
          managerId: String(data.managerId ?? ''),
          roomNumber: String(data.roomNumber ?? ''),
          roomType: (data.roomType as RoomType) || 'Double',
          totalBeds: Number(data.totalBeds ?? 1),
          occupiedBeds: Number(data.occupiedBeds ?? 0),
          availableBeds: Number(data.availableBeds ?? 0),
          monthlyRent: Number(data.monthlyRent ?? 0),
          isAvailable: Boolean(data.isAvailable),
          notes: String(data.notes ?? ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      })
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePropertyRoom(params: {
  property: Hostel;
  managerId: string;
  roomId?: string;
  roomNumber: string;
  roomType: RoomType;
  totalBeds: number;
  occupiedBeds: number;
  monthlyRent: number;
  isAvailable: boolean;
  notes: string;
}): Promise<string> {
  const roomNumber = params.roomNumber.trim().slice(0, BLUEPRINT_LIMITS.ROOM_MAX);
  if (!roomNumber) throw new Error('Room number is required.');

  const totalBeds = Math.max(1, Math.min(50, Math.round(params.totalBeds)));
  const occupiedBeds = Math.min(totalBeds, Math.max(0, Math.round(params.occupiedBeds)));
  const availableBeds = totalBeds - occupiedBeds;
  const monthlyRent = Math.max(0, Math.min(1000000, Math.round(params.monthlyRent)));
  const isAvailable = availableBeds > 0 ? params.isAvailable : false;
  const notes = params.notes.trim().slice(0, BLUEPRINT_LIMITS.ROOM_NOTES_MAX);

  const roomId =
    params.roomId ||
    `${roomNumber.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).slice(2, 6)}`;
  const roomRef = doc(db, 'hostels', params.property.id, 'rooms', roomId);

  try {
    if (params.roomId) {
      await updateDoc(roomRef, {
        roomNumber,
        roomType: params.roomType,
        totalBeds,
        occupiedBeds,
        availableBeds,
        monthlyRent,
        isAvailable,
        notes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(roomRef, {
        propertyId: params.property.id,
        managerId: params.managerId,
        roomNumber,
        roomType: params.roomType,
        totalBeds,
        occupiedBeds,
        availableBeds,
        monthlyRent,
        isAvailable,
        notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return roomId;
  } catch (error) {
    handleFirestoreError(
      error,
      params.roomId ? OperationType.UPDATE : OperationType.CREATE,
      `hostels/${params.property.id}/rooms/${roomId}`
    );
  }
}

export async function deletePropertyRoom(propertyId: string, roomId: string): Promise<void> {
  const path = `hostels/${propertyId}/rooms/${roomId}`;
  try {
    await deleteDoc(doc(db, 'hostels', propertyId, 'rooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncPropertyCapacityFromRooms(property: Hostel): Promise<{
  totalCapacity: number;
  availableBeds: number;
}> {
  const rooms = await fetchPropertyRooms(property.id);
  const totalCapacity = rooms.reduce((sum, r) => sum + r.totalBeds, 0);
  const availableBeds = rooms.reduce(
    (sum, r) => sum + (r.isAvailable ? r.availableBeds : 0),
    0
  );
  await managerUpdatePropertyAvailability(property, availableBeds, totalCapacity);
  return { totalCapacity, availableBeds };
}

// --- Admin Moderation ---
export async function adminModerateProperty(params: {
  property: Hostel;
  action: 'approve' | 'reject' | 'request_corrections' | 'suspend' | 'reactivate';
  feedback?: string;
}): Promise<void> {
  const { property, action } = params;
  const feedback = (params.feedback || '').trim().slice(0, BLUEPRINT_LIMITS.ADMIN_FEEDBACK_MAX);

  let nextStatus: PropertyStatus = property.status;
  let nextActive = property.isActive;

  if (action === 'approve' || action === 'reactivate') {
    nextStatus = 'approved';
    nextActive = true;
  } else if (action === 'reject') {
    nextStatus = 'rejected';
    nextActive = false;
  } else if (action === 'request_corrections') {
    nextStatus = 'changes_requested';
    nextActive = false;
  } else if (action === 'suspend') {
    nextStatus = 'suspended';
    nextActive = false;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'hostels', property.id), {
    status: nextStatus,
    isActive: nextActive,
    adminFeedback: feedback,
    updatedAt: serverTimestamp(),
  });

  const dirRef = doc(db, 'hostelDirectory', property.id);
  if (nextStatus === 'approved' && nextActive) {
    batch.set(dirRef, {
      name: property.name,
      propertyType: property.propertyType || 'Co-ed Hostel',
      city: property.city,
      address: property.address || '',
      locationLandmark: property.locationLandmark || '',
      description: property.description || '',
      photos: property.photos || [],
      wardenName: property.wardenName || '',
      contactNumber: property.contactNumber || '',
      monthlyRent: Number(property.monthlyRent || 0),
      roomTypes:
        property.roomTypes && property.roomTypes.length > 0 ? property.roomTypes : ['Double'],
      availableBeds: Number(property.availableBeds || 0),
      totalCapacity: Number(property.totalCapacity || 0),
      facilities: property.facilities || [],
      rules: property.rules || '',
      managerId: property.managerId || '',
      status: 'approved',
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.delete(dirRef);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `hostels/${property.id}`);
  }
}
