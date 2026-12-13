import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { getReadableErrorMessage } from '../firebase';
import {
  compressPhotoFileToDataUrl,
  PropertySubmissionInput,
} from '../services/propertyService';
import {
  BLUEPRINT_LIMITS,
  FACILITY_OPTIONS,
  Hostel,
  PROPERTY_TYPES,
  PropertyType,
  ROOM_TYPES,
  RoomType,
} from '../types';

interface PropertyFormProps {
  initialProperty?: Hostel | null;
  submitLabel: string;
  secondarySubmitLabel?: string;
  onSubmit: (
    data: PropertySubmissionInput,
    resubmitForApproval?: boolean
  ) => Promise<void>;
  onCancel?: () => void;
}

export function PropertyForm({
  initialProperty,
  submitLabel,
  secondarySubmitLabel,
  onSubmit,
  onCancel,
}: PropertyFormProps) {
  const [name, setName] = useState(initialProperty?.name || '');
  const [propertyType, setPropertyType] = useState<PropertyType>(
    initialProperty?.propertyType || 'Boys Hostel'
  );
  const [city, setCity] = useState(initialProperty?.city || '');
  const [locationLandmark, setLocationLandmark] = useState(
    initialProperty?.locationLandmark || ''
  );
  const [address, setAddress] = useState(initialProperty?.address || '');
  const [description, setDescription] = useState(initialProperty?.description || '');
  const [photos, setPhotos] = useState<string[]>(initialProperty?.photos || []);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [wardenName, setWardenName] = useState(initialProperty?.wardenName || '');
  const [wardenNote, setWardenNote] = useState(initialProperty?.wardenNote || '');
  const [contactNumber, setContactNumber] = useState(initialProperty?.contactNumber || '');
  const [monthlyRent, setMonthlyRent] = useState<string>(
    initialProperty?.monthlyRent ? String(initialProperty.monthlyRent) : ''
  );
  const [totalCapacity, setTotalCapacity] = useState<string>(
    initialProperty?.totalCapacity ? String(initialProperty.totalCapacity) : ''
  );
  const [availableBeds, setAvailableBeds] = useState<string>(
    initialProperty !== undefined && initialProperty !== null
      ? String(initialProperty.availableBeds)
      : ''
  );
  const [roomTypes, setRoomTypes] = useState<RoomType[]>(
    initialProperty?.roomTypes && initialProperty.roomTypes.length > 0
      ? initialProperty.roomTypes
      : ['Double']
  );
  const [facilities, setFacilities] = useState<string[]>(
    initialProperty?.facilities || ['Wi-Fi', 'RO Drinking Water']
  );
  const [rules, setRules] = useState(initialProperty?.rules || '');

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleRoomType = (rt: RoomType) => {
    setRoomTypes((prev) =>
      prev.includes(rt) ? prev.filter((item) => item !== rt) : [...prev, rt]
    );
  };

  const toggleFacility = (fac: string) => {
    setFacilities((prev) =>
      prev.includes(fac) ? prev.filter((item) => item !== fac) : [...prev, fac]
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError('');
    setUploadingPhoto(true);
    try {
      const remaining = BLUEPRINT_LIMITS.MAX_PHOTOS - photos.length;
      if (remaining <= 0) {
        setError(`Maximum ${BLUEPRINT_LIMITS.MAX_PHOTOS} photos allowed per property.`);
        return;
      }
      const nextUrls: string[] = [];
      for (const file of Array.from(files).slice(0, remaining)) {
        const compressed = await compressPhotoFileToDataUrl(file);
        nextUrls.push(compressed);
      }
      setPhotos((prev) => [...prev, ...nextUrls].slice(0, BLUEPRINT_LIMITS.MAX_PHOTOS));
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleAddPhotoUrl = () => {
    setError('');
    const trimmed = photoUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      setError('Enter a valid image URL starting with https:// or http://.');
      return;
    }
    if (photos.length >= BLUEPRINT_LIMITS.MAX_PHOTOS) {
      setError(`Maximum ${BLUEPRINT_LIMITS.MAX_PHOTOS} photos allowed per property.`);
      return;
    }
    setPhotos((prev) => [...prev, trimmed]);
    setPhotoUrlInput('');
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const buildPayload = (): PropertySubmissionInput => {
    const parsedRent = Number(monthlyRent || 0);
    const parsedCap = Math.max(0, Math.round(Number(totalCapacity || 0)));
    const parsedAvail =
      availableBeds.trim() === ''
        ? parsedCap
        : Math.min(parsedCap, Math.max(0, Math.round(Number(availableBeds))));

    return {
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
      monthlyRent: Number.isFinite(parsedRent) ? parsedRent : 0,
      roomTypes: roomTypes.length > 0 ? roomTypes : ['Double'],
      totalCapacity: parsedCap,
      availableBeds: parsedAvail,
      facilities,
      rules,
    };
  };

  const handleFormSubmit = async (
    e: React.FormEvent,
    resubmitForApproval = false
  ) => {
    e.preventDefault();
    setError('');
    if (roomTypes.length === 0) {
      setError('Select at least one room type offered at this property.');
      return;
    }
    const cap = Math.round(Number(totalCapacity || 0));
    const avail =
      availableBeds.trim() === '' ? cap : Math.round(Number(availableBeds));
    if (avail > cap) {
      setError('Available beds cannot exceed total capacity.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(buildPayload(), resubmitForApproval);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleFillTestHostel = () => {
    setError('');
    setName('Sunrise Scholars Test Hostel');
    setPropertyType('Boys Hostel');
    setCity('Bangalore, Karnataka');
    setLocationLandmark('Indiranagar Metro Station');
    setAddress('42 Example Avenue, Indiranagar, Bangalore, Karnataka');
    setDescription(
      'Test Hostel: High-speed campus Wi-Fi, 3 hygienic homestyle mess meals daily, 24/7 CCTV security, quiet study room, and twin/triple ventilated rooms.'
    );
    setPhotos(['/src/assets/images/fab_hostel_exterior_1797090609128.jpg']);
    setWardenName('Rajesh Kumar');
    setWardenNote('Office hours: 8:30 AM – 8:00 PM at Ground Floor Reception.');
    setContactNumber('9876543210');
    setMonthlyRent('9500');
    setTotalCapacity('60');
    setAvailableBeds('12');
    setRoomTypes(['Single', 'Double', 'Triple']);
    setFacilities(['Wi-Fi', 'Meals / Mess', 'Laundry', 'CCTV Security', 'Study Room', 'RO Drinking Water']);
    setRules('Gate entry closes at 10:30 PM. Visitors allowed in common lobby 9 AM – 7 PM.');
  };

  return (
    <form
      onSubmit={(e) => handleFormSubmit(e, false)}
      className="space-y-6"
    >
      {!initialProperty && (
        <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-indigo-950 dark:text-indigo-200">
            Want to test property submission quickly? Auto-fill realistic hostel details in one click.
          </div>
          <button
            type="button"
            onClick={handleFillTestHostel}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fill Test Hostel Details</span>
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Basic Identity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-name">
            Property Name *
          </label>
          <input
            id="prop-name"
            type="text"
            required
            minLength={BLUEPRINT_LIMITS.HOSTEL_NAME_MIN}
            maxLength={BLUEPRINT_LIMITS.HOSTEL_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Kaveri Residency PG"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-type">
            Property Type *
          </label>
          <select
            id="prop-type"
            required
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value as PropertyType)}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          >
            {PROPERTY_TYPES.map((pt) => (
              <option key={pt} value={pt}>
                {pt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-city">
            City *
          </label>
          <input
            id="prop-city"
            type="text"
            required
            minLength={BLUEPRINT_LIMITS.CITY_MIN}
            maxLength={BLUEPRINT_LIMITS.CITY_MAX}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Bengaluru"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-landmark">
            Area / Nearby Landmark
          </label>
          <input
            id="prop-landmark"
            type="text"
            maxLength={BLUEPRINT_LIMITS.LANDMARK_MAX}
            value={locationLandmark}
            onChange={(e) => setLocationLandmark(e.target.value)}
            placeholder="e.g. Koramangala 4th Block, 300m from Campus Gate"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1.5" htmlFor="prop-address">
          Full Street Address *
        </label>
        <input
          id="prop-address"
          type="text"
          required
          maxLength={BLUEPRINT_LIMITS.ADDRESS_MAX}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Building number, street, locality, PIN code"
          className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1.5" htmlFor="prop-desc">
          Property Description
        </label>
        <textarea
          id="prop-desc"
          rows={3}
          maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe room atmosphere, meal options, study spaces, commute access, and safety measures."
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
        />
      </div>

      {/* Pricing & Capacity */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-rent">
            Starting Monthly Rent (INR) *
          </label>
          <input
            id="prop-rent"
            type="number"
            required
            min={0}
            max={1000000}
            value={monthlyRent}
            onChange={(e) => setMonthlyRent(e.target.value)}
            placeholder="8500"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-capacity">
            Total Bed Capacity *
          </label>
          <input
            id="prop-capacity"
            type="number"
            required
            min={1}
            max={10000}
            value={totalCapacity}
            onChange={(e) => setTotalCapacity(e.target.value)}
            placeholder="40"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-avail">
            Available Beds *
          </label>
          <input
            id="prop-avail"
            type="number"
            required
            min={0}
            max={10000}
            value={availableBeds}
            onChange={(e) => setAvailableBeds(e.target.value)}
            placeholder="12"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>
      </div>

      {/* Warden / Owner Contact */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-warden">
            Warden / Owner Name *
          </label>
          <input
            id="prop-warden"
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.WARDEN_NAME_MAX}
            value={wardenName}
            onChange={(e) => setWardenName(e.target.value)}
            placeholder="e.g. Suresh Kulkarni"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" htmlFor="prop-contact">
            Contact Number *
          </label>
          <input
            id="prop-contact"
            type="tel"
            required
            maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
            value={contactNumber}
            onChange={(e) => setContactNumber(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1.5" htmlFor="prop-warden-note">
          Warden Desk Hours / Note (Visible to approved residents)
        </label>
        <input
          id="prop-warden-note"
          type="text"
          maxLength={BLUEPRINT_LIMITS.WARDEN_NOTE_MAX}
          value={wardenNote}
          onChange={(e) => setWardenNote(e.target.value)}
          placeholder="e.g. Office open 8:00 AM – 8:00 PM daily"
          className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
        />
      </div>

      {/* Room Types */}
      <div className="space-y-2">
        <div className="text-sm font-medium">Room Types Offered *</div>
        <div className="flex flex-wrap gap-2">
          {ROOM_TYPES.map((rt) => {
            const active = roomTypes.includes(rt);
            return (
              <button
                key={rt}
                type="button"
                onClick={() => toggleRoomType(rt)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold border transition-colors ${
                  active
                    ? 'bg-[#0B1F4D] text-white border-[#0B1F4D] dark:bg-[#DCEEFF] dark:text-[#0B1F4D] dark:border-[#DCEEFF]'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-[#DCEEFF]/40 dark:hover:bg-slate-800'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                <span>{rt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Facilities & Amenities */}
      <div className="space-y-2">
        <div className="text-sm font-medium">Facilities & Amenities</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {FACILITY_OPTIONS.map((fac) => {
            const active = facilities.includes(fac);
            return (
              <button
                key={fac}
                type="button"
                onClick={() => toggleFacility(fac)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium border text-left transition-colors ${
                  active
                    ? 'bg-[#DCEEFF] text-[#0B1F4D] border-[#0B1F4D]/40 dark:bg-slate-800 dark:text-[#DCEEFF] dark:border-[#DCEEFF]/40 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{fac}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rules & Restrictions */}
      <div>
        <label className="block text-sm font-medium mb-1.5" htmlFor="prop-rules">
          House Rules & Restrictions
        </label>
        <textarea
          id="prop-rules"
          rows={3}
          maxLength={BLUEPRINT_LIMITS.RULES_MAX}
          value={rules}
          onChange={(e) => setRules(e.target.value)}
          placeholder="e.g. Gate closing at 10:30 PM, visitors allowed in lobby until 8:00 PM, no smoking or alcohol on premises."
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
        />
      </div>

      {/* Property Photos (max 5, Spark-plan compressed upload or HTTPS URL) */}
      <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-[#F7FAFF] dark:bg-[#060E24]/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-[#0B1F4D] dark:text-white flex items-center gap-2">
              <ImagePlus className="w-4 h-4" />
              <span>Property Photos ({photos.length}/{BLUEPRINT_LIMITS.MAX_PHOTOS})</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload photos from your device (auto-compressed) or paste HTTPS image URLs.
            </p>
          </div>

          <label className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D] px-3.5 py-2 text-xs font-semibold cursor-pointer hover:opacity-90 shrink-0">
            {uploadingPhoto ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>Upload Photos</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploadingPhoto || photos.length >= BLUEPRINT_LIMITS.MAX_PHOTOS}
              onChange={handlePhotoUpload}
              className="sr-only"
            />
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={photoUrlInput}
            onChange={(e) => setPhotoUrlInput(e.target.value)}
            placeholder="https://example.com/hostel-room.jpg"
            className="flex-1 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#060E24] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F4D] dark:focus:ring-[#DCEEFF]"
          />
          <button
            type="button"
            disabled={!photoUrlInput.trim() || photos.length >= BLUEPRINT_LIMITS.MAX_PHOTOS}
            onClick={handleAddPhotoUrl}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1838] px-4 py-2 text-xs font-semibold hover:bg-[#DCEEFF]/40 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add URL</span>
          </button>
        </div>

        {photos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
            {photos.map((src, idx) => (
              <div
                key={`${idx}-${src.slice(0, 24)}`}
                className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 aspect-[4/3]"
              >
                <img
                  src={src}
                  alt={`Property preview ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(idx)}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="absolute top-1.5 right-1.5 min-w-[30px] min-h-[30px] rounded-lg bg-slate-900/80 text-white flex items-center justify-center hover:bg-red-700 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={saving || uploadingPhoto}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F4D] text-white dark:bg-[#DCEEFF] dark:text-[#0B1F4D] px-6 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitLabel}</span>
        </button>

        {secondarySubmitLabel && (
          <button
            type="button"
            disabled={saving || uploadingPhoto}
            onClick={(e) => handleFormSubmit(e, true)}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 text-white px-5 py-2.5 text-sm font-semibold hover:bg-emerald-800 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{secondarySubmitLabel}</span>
          </button>
        )}

        {onCancel && (
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="min-h-[48px] inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
