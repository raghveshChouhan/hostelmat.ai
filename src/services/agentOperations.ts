/**
 * Reusable, UI-agnostic domain operations facade prepared for future
 * Fetch.ai autonomous agent integration (search, availability checks, bookings,
 * notices, complaints, and mess schedules).
 */
import {
  HostelDirectoryEntry,
  PropertyRoom,
  PropertyType,
  RoomType,
} from '../types';
import { fetchHostelDirectory } from './hostelService';
import { fetchPropertyRooms } from './propertyService';
import {
  cancelBookingRequest,
  confirmBookingTransaction,
  fetchStudentBookings,
  submitBookingRequest,
} from './bookingService';
import {
  fetchHostelMessMenu,
  fetchHostelNotices,
  fetchStudentTickets,
  submitHostelTicket,
} from './workspaceService';

export interface PropertySearchFilter {
  city?: string;
  queryText?: string;
  propertyType?: PropertyType | 'All';
  maxMonthlyRent?: number;
  minAvailableBeds?: number;
  requiredFacilities?: string[];
  roomType?: RoomType | 'All';
}

export interface AvailabilitySnapshot {
  propertyId: string;
  propertyName: string;
  isBookable: boolean;
  availableBeds: number;
  totalCapacity: number;
  openRooms: PropertyRoom[];
}

export const HostelMateAgentOperations = {
  /**
   * Searches only approved and active hostel/PG listings matching criteria.
   */
  async searchApprovedProperties(
    filter: PropertySearchFilter = {}
  ): Promise<HostelDirectoryEntry[]> {
    const listings = await fetchHostelDirectory();
    const qText = (filter.queryText || '').trim().toLowerCase();
    const cityFilter = (filter.city || '').trim().toLowerCase();

    return listings.filter((item) => {
      if (!item.isActive || item.status !== 'approved') return false;

      if (cityFilter && !item.city.toLowerCase().includes(cityFilter)) {
        return false;
      }

      if (qText) {
        const haystack = `${item.name} ${item.city} ${item.address} ${item.locationLandmark} ${item.propertyType}`.toLowerCase();
        if (!haystack.includes(qText)) return false;
      }

      if (filter.propertyType && filter.propertyType !== 'All') {
        if (item.propertyType !== filter.propertyType) return false;
      }

      if (
        typeof filter.maxMonthlyRent === 'number' &&
        filter.maxMonthlyRent > 0 &&
        item.monthlyRent > filter.maxMonthlyRent
      ) {
        return false;
      }

      if (
        typeof filter.minAvailableBeds === 'number' &&
        item.availableBeds < filter.minAvailableBeds
      ) {
        return false;
      }

      if (filter.roomType && filter.roomType !== 'All') {
        if (!item.roomTypes.includes(filter.roomType)) return false;
      }

      if (filter.requiredFacilities && filter.requiredFacilities.length > 0) {
        const hasAll = filter.requiredFacilities.every((f) =>
          item.facilities.includes(f)
        );
        if (!hasAll) return false;
      }

      return true;
    });
  },

  /**
   * Inspects live bed and room availability for a specific approved property.
   */
  async checkPropertyAvailability(
    property: HostelDirectoryEntry
  ): Promise<AvailabilitySnapshot> {
    const rooms = await fetchPropertyRooms(property.id);
    const openRooms = rooms.filter((r) => r.isAvailable && r.availableBeds > 0);
    return {
      propertyId: property.id,
      propertyName: property.name,
      isBookable: property.isActive && property.status === 'approved' && property.availableBeds > 0,
      availableBeds: property.availableBeds,
      totalCapacity: property.totalCapacity,
      openRooms,
    };
  },

  submitBooking: submitBookingRequest,
  confirmBooking: confirmBookingTransaction,
  cancelBooking: cancelBookingRequest,
  listStudentBookings: fetchStudentBookings,
  listHostelNotices: fetchHostelNotices,
  getHostelMessMenu: fetchHostelMessMenu,
  submitTicket: submitHostelTicket,
  listStudentTickets: fetchStudentTickets,
};
