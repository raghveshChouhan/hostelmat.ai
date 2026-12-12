import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  BookingRequest,
  BookingStatus,
  HostelDirectoryEntry,
  RoomType,
  UserProfile,
} from '../types';

function mapBookingDoc(id: string, d: Record<string, unknown>): BookingRequest {
  return {
    id,
    propertyId: String(d.propertyId ?? ''),
    propertyName: String(d.propertyName ?? ''),
    managerId: String(d.managerId ?? ''),
    studentUid: String(d.studentUid ?? ''),
    studentName: String(d.studentName ?? ''),
    studentEmail: String(d.studentEmail ?? ''),
    studentPhone: String(d.studentPhone ?? ''),
    roomId: String(d.roomId ?? ''),
    roomType: (d.roomType as RoomType) || 'Double',
    roomNumber: String(d.roomNumber ?? ''),
    moveInDate: String(d.moveInDate ?? ''),
    notes: String(d.notes ?? ''),
    status: (d.status as BookingStatus) || 'pending',
    managerResponse: String(d.managerResponse ?? ''),
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

function getTimestampMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function fetchStudentBookings(studentUid: string): Promise<BookingRequest[]> {
  const path = 'bookings';
  try {
    const q = query(
      collection(db, path),
      where('studentUid', '==', studentUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchManagerBookings(managerId: string): Promise<BookingRequest[]> {
  const path = 'bookings';
  try {
    const q = query(
      collection(db, path),
      where('managerId', '==', managerId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitBookingRequest(params: {
  student: UserProfile;
  property: HostelDirectoryEntry;
  roomId: string;
  roomNumber: string;
  roomType: RoomType;
  moveInDate: string;
  notes: string;
}): Promise<string> {
  const { student, property } = params;
  if (!property.managerId) {
    throw new Error('This listing does not have an assigned manager yet and cannot accept bookings.');
  }
  if (property.availableBeds < 1) {
    throw new Error('No beds are currently available at this property.');
  }

  // Prevent duplicate active bookings by the same student for the same property
  const existing = await fetchStudentBookings(student.uid);
  const duplicate = existing.find(
    (b) =>
      b.propertyId === property.id &&
      (b.status === 'pending' || b.status === 'confirmed')
  );
  if (duplicate) {
    throw new Error(
      `You already have a ${duplicate.status} booking request for ${property.name}.`
    );
  }

  const bookingId = `bk_${property.id.slice(0, 24)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const path = `bookings/${bookingId}`;

  try {
    await setDoc(doc(db, 'bookings', bookingId), {
      propertyId: property.id,
      propertyName: property.name.slice(0, BLUEPRINT_LIMITS.HOSTEL_NAME_MAX),
      managerId: property.managerId,
      studentUid: student.uid,
      studentName: student.name.slice(0, BLUEPRINT_LIMITS.USER_NAME_MAX),
      studentEmail: student.email.slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
      studentPhone: student.phone.slice(0, BLUEPRINT_LIMITS.PHONE_MAX),
      roomId: params.roomId.slice(0, BLUEPRINT_LIMITS.ID_MAX),
      roomType: params.roomType,
      roomNumber: params.roomNumber.slice(0, BLUEPRINT_LIMITS.ROOM_MAX),
      moveInDate: params.moveInDate.trim().slice(0, 20),
      notes: params.notes.trim().slice(0, BLUEPRINT_LIMITS.BOOKING_NOTES_MAX),
      status: 'pending',
      managerResponse: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return bookingId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Atomically confirms a booking request and allocates 1 bed inside a Firestore transaction
 * to strictly prevent double allocation or negative bed counts.
 */
export async function confirmBookingTransaction(params: {
  booking: BookingRequest;
  assignedRoomId?: string;
  managerResponse?: string;
}): Promise<void> {
  const { booking, assignedRoomId } = params;
  const responseNote = (params.managerResponse || '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.MANAGER_RESPONSE_MAX);
  const targetRoomId = assignedRoomId || booking.roomId;

  try {
    await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, 'bookings', booking.id);
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) {
        throw new Error('Booking request could not be found.');
      }
      const currentBooking = bookingSnap.data();
      if (currentBooking.status !== 'pending') {
        throw new Error(
          `This booking has already been ${String(currentBooking.status)} and cannot be confirmed again.`
        );
      }

      const propertyRef = doc(db, 'hostels', booking.propertyId);
      const propertySnap = await tx.get(propertyRef);
      if (!propertySnap.exists()) {
        throw new Error('Property record no longer exists.');
      }
      const propData = propertySnap.data();
      if (propData.status !== 'approved' || propData.isActive !== true) {
        throw new Error('Only approved and active properties can confirm bookings.');
      }
      const currentPropBeds = Number(propData.availableBeds ?? 0);
      if (currentPropBeds < 1) {
        throw new Error('No beds remaining at this property. Allocation blocked to prevent double booking.');
      }

      const dirRef = doc(db, 'hostelDirectory', booking.propertyId);
      const dirSnap = await tx.get(dirRef);

      let finalRoomId = targetRoomId;
      let finalRoomNumber = String(currentBooking.roomNumber ?? '');
      let finalRoomType = (currentBooking.roomType as RoomType) || 'Double';

      if (finalRoomId) {
        const roomRef = doc(db, 'hostels', booking.propertyId, 'rooms', finalRoomId);
        const roomSnap = await tx.get(roomRef);
        if (!roomSnap.exists()) {
          throw new Error('Selected room no longer exists.');
        }
        const roomData = roomSnap.data();
        const roomAvail = Number(roomData.availableBeds ?? 0);
        const roomOcc = Number(roomData.occupiedBeds ?? 0);
        const roomTotal = Number(roomData.totalBeds ?? 1);

        if (!roomData.isAvailable || roomAvail < 1) {
          throw new Error(
            `Room ${String(roomData.roomNumber)} has no available beds. Choose another room.`
          );
        }

        const nextRoomAvail = roomAvail - 1;
        const nextRoomOcc = Math.min(roomTotal, roomOcc + 1);

        tx.update(roomRef, {
          occupiedBeds: nextRoomOcc,
          availableBeds: nextRoomAvail,
          isAvailable: nextRoomAvail > 0,
          updatedAt: serverTimestamp(),
        });

        finalRoomNumber = String(roomData.roomNumber ?? finalRoomNumber);
        finalRoomType = (roomData.roomType as RoomType) || finalRoomType;
      }

      const nextPropBeds = currentPropBeds - 1;
      tx.update(propertyRef, {
        availableBeds: nextPropBeds,
        updatedAt: serverTimestamp(),
      });

      if (dirSnap.exists()) {
        tx.update(dirRef, {
          availableBeds: nextPropBeds,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(bookingRef, {
        status: 'confirmed',
        roomId: finalRoomId,
        roomNumber: finalRoomNumber,
        roomType: finalRoomType,
        managerResponse: responseNote,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `bookings/${booking.id}`);
  }
}

export async function rejectBookingRequest(
  bookingId: string,
  managerResponse: string
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status: 'rejected',
      managerResponse: managerResponse.trim().slice(0, BLUEPRINT_LIMITS.MANAGER_RESPONSE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelBookingRequest(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
