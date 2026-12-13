import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BedDouble,
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { getReadableErrorMessage } from '../firebase';
import { HostelMateAgentOperations } from '../services/agentOperations';
import { submitBookingRequest } from '../services/bookingService';
import { studentSelectHostel } from '../services/hostelService';
import {
  checkFabHostelSampleExists,
  seedFabHostelSampleData,
} from '../services/seedService';
import {
  BLUEPRINT_LIMITS,
  HostelDirectoryEntry,
  PROPERTY_TYPES,
  PropertyRoom,
  PropertyType,
  ROOM_TYPES,
  RoomType,
  UserProfile,
} from '../types';

interface HostelDiscoveryScreenProps {
  profile: UserProfile;
  onHostelSelected: () => Promise<void>;
}

export function HostelDiscoveryScreen({
  profile,
  onHostelSelected,
}: HostelDiscoveryScreenProps) {
  const [queryText, setQueryText] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType | 'All'>('All');
  const [maxRent, setMaxRent] = useState('');

  const [listings, setListings] = useState<HostelDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [detailProperty, setDetailProperty] = useState<HostelDirectoryEntry | null>(null);
  const [openRooms, setOpenRooms] = useState<PropertyRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [preferredRoomType, setPreferredRoomType] = useState<RoomType>('Double');
  const [moveInDate, setMoveInDate] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [sampleExists, setSampleExists] = useState<boolean>(true);
  const [seedingSample, setSeedingSample] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const parsedRent = Number(maxRent);
      const [results, exists] = await Promise.all([
        HostelMateAgentOperations.searchApprovedProperties({
          queryText,
          propertyType,
          maxMonthlyRent: Number.isFinite(parsedRent) && parsedRent > 0 ? parsedRent : undefined,
        }),
        checkFabHostelSampleExists(),
      ]);
      setListings(results);
      setSampleExists(exists);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [queryText, propertyType, maxRent]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleAddTestHostel = async () => {
    setError('');
    setNotice('');
    setSeedingSample(true);
    try {
      await seedFabHostelSampleData(profile.uid, profile.name);
      setNotice('Test hostel "FAB Hostel (Bangalore)" added! Click "Select This Hostel" below to enter its dashboard.');
      await loadListings();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSeedingSample(false);
    }
  };

  const handleSelectHostel = async (item: HostelDirectoryEntry) => {
    setError('');
    setNotice('');
    setSelectingId(item.id);
    try {
      await studentSelectHostel(profile.uid, item.id);
      await onHostelSelected();
    } catch (err) {
      setError(getReadableErrorMessage(err));
      setSelectingId(null);
    }
  };

  const handleInspectProperty = async (item: HostelDirectoryEntry) => {
    setDetailProperty(item);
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
    } catch {
      setOpenRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  };

  const handleBookingAndSelect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailProperty) return;
    setError('');
    setNotice('');
    setSubmittingBooking(true);
    try {
      const chosenRoom = openRooms.find((r) => r.id === selectedRoomId);
      await submitBookingRequest({
        student: profile,
        property: detailProperty,
        roomId: chosenRoom ? chosenRoom.id : '',
        roomNumber: chosenRoom ? chosenRoom.roomNumber : '',
        roomType: chosenRoom ? chosenRoom.roomType : preferredRoomType,
        moveInDate,
        notes: bookingNotes,
      });
      setNotice(
        `Booking request sent to ${detailProperty.name}. You can also click "Select This Hostel" to enter its student dashboard.`
      );
      setBookingNotes('');
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmittingBooking(false);
    }
  };

  const canDirectSelect = profile.role === 'student' && !profile.hostelId && profile.status === 'pending';

  return (
    <div className="space-y-6">
      {/* Discovery Hero Header */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-br from-white via-[#F8FAFC] to-indigo-50/70 dark:from-[#0D1838] dark:via-[#0A1430] dark:to-indigo-950/30 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Step 1 · Choose Your Residence Workspace</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Discover & Select Your Hostel
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Pick your verified hostel or PG below to unlock your dedicated Notice Board,
              Complaints & Helpdesk, Hostel Community, and Weekly Mess Menu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {!sampleExists && (
              <button
                type="button"
                onClick={handleAddTestHostel}
                disabled={seedingSample || loading}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60 shadow-sm"
              >
                {seedingSample ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>Add Test Hostel (FAB Hostel)</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadListings}
              disabled={loading}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Directory</span>
            </button>
          </div>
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

      {/* Detail & Optional Room Booking View */}
      {detailProperty ? (
        <section className="space-y-6">
          <button
            type="button"
            onClick={() => setDetailProperty(null)}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to all hostels</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-5 shadow-sm">
              {detailProperty.photos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {detailProperty.photos.map((src, idx) => (
                    <div
                      key={`${detailProperty.id}-photo-${idx}`}
                      className={`rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${
                        idx === 0 ? 'sm:col-span-2 aspect-[16/9]' : 'aspect-[4/3]'
                      }`}
                    >
                      <img
                        src={src}
                        alt={`${detailProperty.name} photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="aspect-[16/9] rounded-xl bg-indigo-50/70 dark:bg-slate-900 flex flex-col items-center justify-center text-slate-500">
                  <Building2 className="w-12 h-12 mb-2 text-indigo-500" />
                  <span className="text-xs">No property photographs uploaded</span>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {detailProperty.propertyType} · {detailProperty.city}
                    {detailProperty.isSample ? ' · Sample Data' : ''}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {detailProperty.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 flex items-start gap-2">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    {detailProperty.address || detailProperty.city}
                    {detailProperty.locationLandmark
                      ? ` · Near ${detailProperty.locationLandmark}`
                      : ''}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Monthly Rent</div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    ₹{detailProperty.monthlyRent.toLocaleString('en-IN')}/mo
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Available Beds</div>
                  <div className="text-lg font-bold tabular-nums text-teal-700 dark:text-teal-400">
                    {detailProperty.availableBeds} / {detailProperty.totalCapacity}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Room Types</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {detailProperty.roomTypes.join(', ') || 'Standard'}
                  </div>
                </div>
              </div>

              {detailProperty.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {detailProperty.description}
                </p>
              )}

              {detailProperty.facilities.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Facilities Included
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    {detailProperty.facilities.join(' · ')}
                  </p>
                </div>
              )}

              {detailProperty.rules && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Hostel Rules
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {detailProperty.rules}
                  </p>
                </div>
              )}

              <div className="rounded-xl bg-slate-50 dark:bg-[#060E24]/80 p-4 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm border border-slate-200/80 dark:border-slate-800">
                <div className="inline-flex items-center gap-2">
                  <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Warden: {detailProperty.wardenName || 'Hostel Desk'}</span>
                </div>
                {detailProperty.contactNumber && (
                  <div className="inline-flex items-center gap-2 tabular-nums">
                    <Phone className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>{detailProperty.contactNumber}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              {canDirectSelect && (
                <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/80 to-white dark:from-indigo-950/40 dark:to-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Already Residing or Joining Here?
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      Set {detailProperty.name} as your primary hostel to open its full
                      resident workspace immediately.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={selectingId === detailProperty.id}
                    onClick={() => handleSelectHostel(detailProperty)}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 text-sm font-semibold transition-colors disabled:opacity-60 shadow-sm"
                  >
                    {selectingId === detailProperty.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>Select This Hostel</span>
                  </button>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Or Request a Bed Booking
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Reserve a bed with the hostel manager before moving in.
                  </p>
                </div>

                {!detailProperty.managerId ? (
                  <p className="text-xs text-amber-800 dark:text-amber-300 rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3.5">
                    Online bed requests open once a property manager is linked.
                  </p>
                ) : detailProperty.availableBeds < 1 ? (
                  <p className="text-xs text-red-700 dark:text-red-300 rounded-xl bg-red-50 dark:bg-red-950/30 p-3.5">
                    No open beds remaining at this property.
                  </p>
                ) : (
                  <form onSubmit={handleBookingAndSelect} className="space-y-3.5">
                    {loadingRooms ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Checking rooms...</span>
                      </div>
                    ) : openRooms.length > 0 ? (
                      <div>
                        <label className="block text-xs font-medium mb-1" htmlFor="disc-rm">
                          Choose Open Room
                        </label>
                        <select
                          id="disc-rm"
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
                        <label className="block text-xs font-medium mb-1" htmlFor="disc-rt">
                          Preferred Room Type
                        </label>
                        <select
                          id="disc-rt"
                          value={preferredRoomType}
                          onChange={(e) => setPreferredRoomType(e.target.value as RoomType)}
                          className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm"
                        >
                          {(detailProperty.roomTypes.length > 0
                            ? detailProperty.roomTypes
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
                      <label className="block text-xs font-medium mb-1" htmlFor="disc-date">
                        Expected Move-in Date *
                      </label>
                      <input
                        id="disc-date"
                        type="date"
                        required
                        value={moveInDate}
                        onChange={(e) => setMoveInDate(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1" htmlFor="disc-notes">
                        Notes for Warden (Optional)
                      </label>
                      <textarea
                        id="disc-notes"
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.BOOKING_NOTES_MAX}
                        value={bookingNotes}
                        onChange={(e) => setBookingNotes(e.target.value)}
                        placeholder="Course, semester, or arrival schedule..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingBooking}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-900 text-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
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
          </div>
        </section>
      ) : (
        <>
          {/* Filter Bar */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center shadow-sm">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search hostel name, Bangalore, Indiranagar..."
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-3">
              <select
                aria-label="Filter by hostel type"
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as PropertyType | 'All')}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3 py-2 text-sm"
              >
                <option value="All">All Hostel / PG Types</option>
                {PROPERTY_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <input
                type="number"
                min={0}
                value={maxRent}
                onChange={(e) => setMaxRent(e.target.value)}
                placeholder="Max monthly rent (₹)"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#060E24] px-3.5 py-2 text-sm tabular-nums"
              />
            </div>
          </section>

          {/* Cards Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] p-10 text-center space-y-4">
              <Building2 className="w-10 h-10 mx-auto text-slate-400" />
              <div className="space-y-1">
                <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  No approved hostels available yet
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                  Load the complete FAB Hostel test residence (with sample notices, mess menu,
                  complaints, and community posts) or ask an administrator to approve listings.
                </p>
              </div>
              {!sampleExists && (
                <button
                  type="button"
                  onClick={handleAddTestHostel}
                  disabled={seedingSample}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60 shadow-sm"
                >
                  {seedingSample ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>Add Test Hostel (FAB Hostel)</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map((item) => {
                const isSelecting = selectingId === item.id;
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md hover:border-indigo-400 dark:hover:border-indigo-500 transition-all"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-900 overflow-hidden relative flex items-center justify-center">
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

                      <div className="p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                            <span>
                              {item.propertyType}
                              {item.isSample ? ' · Sample Data' : ''}
                            </span>
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 truncate">
                            {item.city}
                          </span>
                        </div>

                        <div>
                          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                            {item.name}
                          </h2>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 flex items-start gap-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                            <span>{item.address || item.locationLandmark || item.city}</span>
                          </p>
                        </div>

                        {item.facilities.length > 0 && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {item.facilities.slice(0, 5).join(' · ')}
                          </p>
                        )}

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                            ₹{item.monthlyRent.toLocaleString('en-IN')}/mo
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                              item.availableBeds > 0
                                ? 'text-teal-700 dark:text-teal-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            <BedDouble className="w-3.5 h-3.5" />
                            <span>{item.availableBeds} beds open</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-1 flex flex-col gap-2">
                      {canDirectSelect && (
                        <button
                          type="button"
                          disabled={isSelecting || selectingId !== null}
                          onClick={() => handleSelectHostel(item)}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
                        >
                          {isSelecting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          <span>Select This Hostel</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleInspectProperty(item)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        View Details & Book Bed
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
