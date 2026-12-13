import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import { getReadableErrorMessage } from '../firebase';
import { HostelMateAgentOperations } from '../services/agentOperations';
import {
  cancelBookingRequest,
  fetchStudentBookings,
  submitBookingRequest,
} from '../services/bookingService';
import {
  checkFabHostelSampleExists,
  seedFabHostelSampleData,
} from '../services/seedService';
import {
  BLUEPRINT_LIMITS,
  BookingRequest,
  HostelDirectoryEntry,
  PROPERTY_TYPES,
  PropertyRoom,
  PropertyType,
  ROOM_TYPES,
  RoomType,
  UserProfile,
} from '../types';

interface StudentMarketplaceScreenProps {
  profile: UserProfile;
}

export function StudentMarketplaceScreen({ profile }: StudentMarketplaceScreenProps) {
  const [view, setView] = useState<'browse' | 'bookings'>('browse');

  // Search filters
  const [queryText, setQueryText] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType | 'All'>('All');
  const [roomTypeFilter, setRoomTypeFilter] = useState<RoomType | 'All'>('All');
  const [maxRent, setMaxRent] = useState('');

  const [listings, setListings] = useState<HostelDirectoryEntry[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  // Selected property details & booking form
  const [selectedProperty, setSelectedProperty] = useState<HostelDirectoryEntry | null>(null);
  const [openRooms, setOpenRooms] = useState<PropertyRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [preferredRoomType, setPreferredRoomType] = useState<RoomType>('Double');
  const [moveInDate, setMoveInDate] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [sampleExists, setSampleExists] = useState(true);
  const [seedingSample, setSeedingSample] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadMarketplace = useCallback(async () => {
    setLoadingListings(true);
    setError('');
    try {
      const parsedRent = Number(maxRent);
      const [results, exists] = await Promise.all([
        HostelMateAgentOperations.searchApprovedProperties({
          queryText,
          propertyType,
          roomType: roomTypeFilter,
          maxMonthlyRent: Number.isFinite(parsedRent) && parsedRent > 0 ? parsedRent : undefined,
        }),
        checkFabHostelSampleExists(),
      ]);
      setListings(results);
      setSampleExists(exists);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingListings(false);
    }
  }, [queryText, propertyType, roomTypeFilter, maxRent]);

  const handleAddTestHostel = async () => {
    setError('');
    setNotice('');
    setSeedingSample(true);
    try {
      await seedFabHostelSampleData(profile.uid, profile.name);
      setNotice('Test hostel "FAB Hostel (Bangalore)" added to the directory.');
      await loadMarketplace();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSeedingSample(false);
    }
  };

  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const list = await fetchStudentBookings(profile.uid);
      setBookings(list);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoadingBookings(false);
    }
  }, [profile.uid]);

  useEffect(() => {
    loadMarketplace();
  }, [loadMarketplace]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleOpenProperty = async (item: HostelDirectoryEntry) => {
    setSelectedProperty(item);
    setSelectedRoomId('');
    setPreferredRoomType(item.roomTypes[0] || 'Double');
    setBookingNotes('');
    setError('');
    setNotice('');
    setLoadingRooms(true);
    try {
      const snapshot = await HostelMateAgentOperations.checkPropertyAvailability(item);
      setOpenRooms(snapshot.openRooms);
      if (snapshot.openRooms.length > 0) {
        setSelectedRoomId(snapshot.openRooms[0].id);
        setPreferredRoomType(snapshot.openRooms[0].roomType);
      }
    } catch (err) {
      setError(getReadableErrorMessage(err));
      setOpenRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;
    setError('');
    setNotice('');
    setSubmittingBooking(true);
    try {
      const chosenRoom = openRooms.find((r) => r.id === selectedRoomId);
      await submitBookingRequest({
        student: profile,
        property: selectedProperty,
        roomId: chosenRoom ? chosenRoom.id : '',
        roomNumber: chosenRoom ? chosenRoom.roomNumber : '',
        roomType: chosenRoom ? chosenRoom.roomType : preferredRoomType,
        moveInDate,
        notes: bookingNotes,
      });
      setNotice(
        `Booking request sent to ${selectedProperty.name}. Track approval under My Booking Requests.`
      );
      setBookingNotes('');
      await loadBookings();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    setError('');
    setNotice('');
    setCancellingId(bookingId);
    try {
      await cancelBookingRequest(bookingId);
      setNotice('Booking request cancelled.');
      await loadBookings();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  const pendingBookingsCount = bookings.filter((b) => b.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Header + View Toggle */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#DCEEFF]/45 dark:bg-[#0D1838] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Verified & Admin-Approved Hostels and PGs
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4D] dark:text-white">
            Hostel & PG Marketplace
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setView('browse');
              setError('');
              setNotice('');
            }}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              view === 'browse'
                ? 'bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Browse Properties
          </button>
          <button
            type="button"
            onClick={() => {
              setView('bookings');
              setSelectedProperty(null);
              setError('');
              setNotice('');
            }}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              view === 'bookings'
                ? 'bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            My Bookings ({bookings.length}
            {pendingBookingsCount > 0 ? ` · ${pendingBookingsCount} pending` : ''})
          </button>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 flex items-start gap-2.5 text-sm text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* VIEW 1: BROWSE & DETAIL */}
      {view === 'browse' && selectedProperty && (
        <section className="space-y-6">
          <button
            type="button"
            onClick={() => setSelectedProperty(null)}
            className="min-h-[42px] inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F4D] dark:text-[#DCEEFF] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to all listings</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Property Details Column */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5">
              {selectedProperty.photos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedProperty.photos.map((src, idx) => (
                    <div
                      key={`${selectedProperty.id}-p-${idx}`}
                      className={`rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${
                        idx === 0 ? 'sm:col-span-2 aspect-[16/9]' : 'aspect-[4/3]'
                      }`}
                    >
                      <img
                        src={src}
                        alt={`${selectedProperty.name} view ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="aspect-[16/9] rounded-xl bg-[#DCEEFF]/40 dark:bg-slate-900 flex flex-col items-center justify-center text-slate-500">
                  <Building2 className="w-12 h-12 mb-2" />
                  <span className="text-xs">No photos uploaded for this property</span>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {selectedProperty.propertyType} · {selectedProperty.city}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#0B1F4D] dark:text-white">
                  {selectedProperty.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 flex items-start gap-2">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {selectedProperty.address || selectedProperty.city}
                    {selectedProperty.locationLandmark
                      ? ` · Near ${selectedProperty.locationLandmark}`
                      : ''}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Monthly Rent</div>
                  <div className="text-lg font-bold tabular-nums text-[#0B1F4D] dark:text-white">
                    ₹{selectedProperty.monthlyRent.toLocaleString('en-IN')}/mo
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Available Beds</div>
                  <div className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {selectedProperty.availableBeds} / {selectedProperty.totalCapacity}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Room Types</div>
                  <div className="text-sm font-semibold text-[#0B1F4D] dark:text-white">
                    {selectedProperty.roomTypes.join(', ') || 'Standard'}
                  </div>
                </div>
              </div>

              {selectedProperty.description && (
                <div className="space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-[#0B1F4D] dark:text-white">
                    About this Property
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {selectedProperty.description}
                  </p>
                </div>
              )}

              {selectedProperty.facilities.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[#0B1F4D] dark:text-white">
                    Facilities & Amenities
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {selectedProperty.facilities.join(' · ')}
                  </p>
                </div>
              )}

              {selectedProperty.rules && (
                <div className="space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-[#0B1F4D] dark:text-white">
                    House Rules & Restrictions
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {selectedProperty.rules}
                  </p>
                </div>
              )}

              <div className="rounded-xl bg-[#F7FAFF] dark:bg-[#060E24]/80 p-4 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm">
                <div className="inline-flex items-center gap-2">
                  <User className="w-4 h-4 text-[#0B1F4D] dark:text-[#DCEEFF]" />
                  <span>Warden / Owner: {selectedProperty.wardenName || 'Property Desk'}</span>
                </div>
                {selectedProperty.contactNumber && (
                  <div className="inline-flex items-center gap-2 tabular-nums">
                    <Phone className="w-4 h-4 text-[#0B1F4D] dark:text-[#DCEEFF]" />
                    <span>{selectedProperty.contactNumber}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Booking Request Column */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white">
                  Request a Bed Booking
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Beds are deducted safely only when the property manager confirms your
                  request.
                </p>
              </div>

              {!selectedProperty.managerId ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                  This property does not have an assigned manager yet and cannot receive
                  online booking requests right now.
                </div>
              ) : selectedProperty.availableBeds < 1 ? (
                <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-xs sm:text-sm text-red-800 dark:text-red-300">
                  All beds are currently occupied at this property.
                </div>
              ) : (
                <form onSubmit={handleSubmitBooking} className="space-y-4">
                  {loadingRooms ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Checking open rooms...</span>
                    </div>
                  ) : openRooms.length > 0 ? (
                    <div>
                      <label className="block text-xs font-medium mb-1.5" htmlFor="bk-select-room">
                        Select Available Room *
                      </label>
                      <select
                        id="bk-select-room"
                        value={selectedRoomId}
                        onChange={(e) => {
                          setSelectedRoomId(e.target.value);
                          const rm = openRooms.find((r) => r.id === e.target.value);
                          if (rm) setPreferredRoomType(rm.roomType);
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm"
                      >
                        {openRooms.map((rm) => (
                          <option key={rm.id} value={rm.id}>
                            Room {rm.roomNumber} · {rm.roomType} · {rm.availableBeds} open · ₹
                            {rm.monthlyRent.toLocaleString('en-IN')}/mo
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium mb-1.5" htmlFor="bk-pref-type">
                        Preferred Room Type *
                      </label>
                      <select
                        id="bk-pref-type"
                        value={preferredRoomType}
                        onChange={(e) => setPreferredRoomType(e.target.value as RoomType)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm"
                      >
                        {(selectedProperty.roomTypes.length > 0
                          ? selectedProperty.roomTypes
                          : ROOM_TYPES
                        ).map((rt) => (
                          <option key={rt} value={rt}>
                            {rt}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium mb-1.5" htmlFor="bk-movein">
                      Expected Move-in Date *
                    </label>
                    <input
                      id="bk-movein"
                      type="date"
                      required
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5" htmlFor="bk-notes">
                      Notes for Manager (Optional)
                    </label>
                    <textarea
                      id="bk-notes"
                      rows={3}
                      maxLength={BLUEPRINT_LIMITS.BOOKING_NOTES_MAX}
                      value={bookingNotes}
                      onChange={(e) => setBookingNotes(e.target.value)}
                      placeholder="University / course details, meal preferences, or arrival time..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingBooking}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D] px-5 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
                  >
                    {submittingBooking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>Submit Booking Request</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      )}

      {/* VIEW 1B: LISTINGS GRID & FILTERS */}
      {view === 'browse' && !selectedProperty && (
        <>
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search property name, city, landmark..."
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] pl-10 pr-3.5 py-2 text-sm"
              />
            </div>

            <div className="lg:col-span-3">
              <select
                aria-label="Filter by property type"
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as PropertyType | 'All')}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm"
              >
                <option value="All">All Property Types</option>
                {PROPERTY_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                aria-label="Filter by room type"
                value={roomTypeFilter}
                onChange={(e) => setRoomTypeFilter(e.target.value as RoomType | 'All')}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm"
              >
                <option value="All">All Rooms</option>
                {ROOM_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 flex gap-2">
              <input
                type="number"
                min={0}
                value={maxRent}
                onChange={(e) => setMaxRent(e.target.value)}
                placeholder="Max ₹/mo"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm tabular-nums"
              />
              <button
                type="button"
                onClick={loadMarketplace}
                aria-label="Refresh listings"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-[#DCEEFF]/40 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`w-4 h-4 ${loadingListings ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </section>

          {loadingListings ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] p-10 text-center space-y-4">
              <Building2 className="w-10 h-10 mx-auto text-slate-400" />
              <div className="space-y-1">
                <p className="font-display font-bold text-slate-900 dark:text-white">
                  No matching approved hostels or PGs found
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                  Try clearing filters, or load the FAB Hostel test residence to explore listings and bookings.
                </p>
              </div>
              {!sampleExists && (
                <button
                  type="button"
                  onClick={handleAddTestHostel}
                  disabled={seedingSample}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  {seedingSample ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Building2 className="w-4 h-4" />
                  )}
                  <span>Add Test Hostel (FAB Hostel)</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] overflow-hidden flex flex-col justify-between hover:border-[#0B1F4D] dark:hover:border-[#DCEEFF] transition-colors"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[#DCEEFF]/40 dark:bg-slate-900 overflow-hidden flex items-center justify-center">
                      {item.photos[0] ? (
                        <img
                          src={item.photos[0]}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Building2 className="w-10 h-10 text-slate-400" />
                      )}
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>
                          {item.propertyType} · {item.city}
                        </span>
                      </div>

                      <h2 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white leading-snug">
                        {item.name}
                      </h2>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {item.address || item.locationLandmark || item.city}
                      </p>

                      <div className="pt-1 flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-bold tabular-nums text-[#0B1F4D] dark:text-white">
                          ₹{item.monthlyRent.toLocaleString('en-IN')}/mo
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                            item.availableBeds > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          <BedDouble className="w-3.5 h-3.5" />
                          <span>{item.availableBeds} beds open</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => handleOpenProperty(item)}
                      className="w-full min-h-[44px] rounded-xl bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D] px-4 py-2 text-sm font-semibold hover:opacity-90"
                    >
                      View Details & Book
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* VIEW 2: MY BOOKING REQUESTS */}
      {view === 'bookings' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white">
              My Booking Requests
            </h2>
            <button
              type="button"
              onClick={loadBookings}
              disabled={loadingBookings}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-1.5 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loadingBookings ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <Calendar className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-sm font-semibold text-[#0B1F4D] dark:text-white">
                No booking requests yet
              </p>
              <button
                type="button"
                onClick={() => setView('browse')}
                className="min-h-[42px] rounded-xl bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D] px-4 py-2 text-xs font-semibold"
              >
                Browse Approved Hostels & PGs
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {bookings.map((bk) => (
                <div
                  key={bk.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0B1F4D] dark:text-white">
                        {bk.propertyName}
                      </span>
                      <span className="text-xs inline-flex items-center gap-1 font-semibold capitalize">
                        {bk.status === 'confirmed' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {bk.status === 'pending' && (
                          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        )}
                        {(bk.status === 'rejected' || bk.status === 'cancelled') && (
                          <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                        )}
                        <span>{bk.status}</span>
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                      <span>
                        Room Type: {bk.roomType}
                        {bk.roomNumber ? ` (Room ${bk.roomNumber})` : ''}
                      </span>
                      {bk.moveInDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Move-in: {bk.moveInDate}</span>
                        </>
                      )}
                    </div>
                    {bk.managerResponse && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Manager Note: {bk.managerResponse}
                      </p>
                    )}
                  </div>

                  {bk.status === 'pending' && (
                    <button
                      type="button"
                      disabled={cancellingId === bk.id}
                      onClick={() => handleCancelBooking(bk.id)}
                      className="self-start sm:self-auto min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-3.5 py-2 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60"
                    >
                      {cancellingId === bk.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Cancel Request</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
