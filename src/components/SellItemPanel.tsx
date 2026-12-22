import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { CalendarClock, IndianRupee, Phone, QrCode, Upload, X } from 'lucide-react';
import {
  CAMPUS_PICKUP_SPOTS,
  ITEM_CONDITIONS,
  MARKETPLACE_CATEGORIES,
  MAX_LISTING_PRICE_INR,
  MAX_RENT_DEPOSIT_INR,
  MIN_LISTING_PRICE_INR,
  MarketplaceCategory,
  MarketplaceItem,
  RENT_PERIOD_OPTIONS,
  RETURN_TIME_SLOTS,
  RentPeriod,
  StudentRegistration,
  formatReturnDateLabel,
  getIsoDateDaysFromNow,
  getReturnDateCountdown,
  isSafeUploadedImageDataUrl,
  validateAndCreateListing,
} from '../video/timeline';

export interface SellItemPrefill {
  title?: string;
  category?: Exclude<MarketplaceCategory, 'All'>;
  mode?: 'Buy' | 'Rent';
  pickupSpot?: string;
  priceInr?: number;
  rentPeriod?: RentPeriod;
  depositInr?: number;
  returnByDate?: string;
  returnTime?: string;
  returnNote?: string;
  nonce?: number;
}

interface SellItemPanelProps {
  profile: StudentRegistration | null;
  prefill?: SellItemPrefill | null;
  onPublish: (item: MarketplaceItem) => void;
  onClose: () => void;
}

const SELL_CATEGORIES = MARKETPLACE_CATEGORIES.filter(
  (c): c is Exclude<MarketplaceCategory, 'All'> => c !== 'All',
);

const SELL_QUICK_TEMPLATES: readonly {
  label: string;
  title: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  price: string;
  returnDays: number;
}[] = [
  {
    label: 'Engineering Book (₹45)',
    title: 'Engineering Mathematics & Solved Question Bank',
    category: 'Engineering Books',
    price: '45',
    returnDays: 14,
  },
  {
    label: 'Lab Apron (₹35)',
    title: 'White Cotton Workshop & Chemistry Lab Apron',
    category: 'Lab Aprons',
    price: '35',
    returnDays: 7,
  },
  {
    label: 'Mini Drafter (₹60)',
    title: 'Omega Mini Drafter & Drawing Sheet Tube',
    category: 'Drafters & Drawing Tools',
    price: '60',
    returnDays: 14,
  },
  {
    label: 'Calculator (₹80)',
    title: 'Casio fx-991ES Plus Scientific Calculator',
    category: 'Calculators & Stationery',
    price: '80',
    returnDays: 7,
  },
];

const RETURN_DAY_PRESETS: readonly { label: string; days: number }[] = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: '3 Days', days: 3 },
  { label: '7 Days', days: 7 },
  { label: '14 Days', days: 14 },
  { label: '30 Days', days: 30 },
];

export function SellItemPanel({ profile, prefill = null, onPublish, onClose }: SellItemPanelProps) {
  const todayIso = getIsoDateDaysFromNow(0);
  const [listingMode, setListingMode] = useState<'Buy' | 'Rent'>(prefill?.mode ?? 'Buy');
  const [rentPeriod, setRentPeriod] = useState<RentPeriod>(prefill?.rentPeriod ?? 'day');
  const [depositInput, setDepositInput] = useState(
    typeof prefill?.depositInr === 'number' && prefill.depositInr > 0
      ? String(prefill.depositInr)
      : '',
  );
  const [title, setTitle] = useState(prefill?.title ?? '');
  const [category, setCategory] = useState<Exclude<MarketplaceCategory, 'All'>>(
    prefill?.category ?? SELL_CATEGORIES[0],
  );
  const [priceInput, setPriceInput] = useState(
    typeof prefill?.priceInr === 'number' ? String(prefill.priceInr) : '50',
  );
  const [returnByDate, setReturnByDate] = useState(prefill?.returnByDate ?? '');
  const [returnTime, setReturnTime] = useState(prefill?.returnTime ?? '');
  const [returnNote, setReturnNote] = useState(prefill?.returnNote ?? '');
  const [condition, setCondition] = useState<string>(ITEM_CONDITIONS[1]);
  const [pickupSpot, setPickupSpot] = useState<string>(
    prefill?.pickupSpot ?? CAMPUS_PICKUP_SPOTS[0],
  );
  const [seller, setSeller] = useState(profile?.fullName ?? '');
  const [department, setDepartment] = useState(
    profile ? `${profile.department} · ${profile.yearOfStudy}` : 'CSE · 3rd Year',
  );
  const [sellerPhone, setSellerPhone] = useState(profile?.phoneNumber ?? '');
  const [sellerUpiNumber, setSellerUpiNumber] = useState(profile?.upiNumber ?? '');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setSeller((prev) => prev || profile.fullName);
      setDepartment(`${profile.department} · ${profile.yearOfStudy}`);
      setSellerPhone((prev) => prev || profile.phoneNumber);
      setSellerUpiNumber((prev) => prev || profile.upiNumber);
    } else {
      setSeller('');
      setSellerPhone('');
      setSellerUpiNumber('');
    }
  }, [profile]);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.title) setTitle(prefill.title);
    if (prefill.category) setCategory(prefill.category);
    if (prefill.mode === 'Rent' || prefill.mode === 'Buy') setListingMode(prefill.mode);
    if (prefill.rentPeriod) setRentPeriod(prefill.rentPeriod);
    if (typeof prefill.depositInr === 'number') {
      setDepositInput(prefill.depositInr > 0 ? String(prefill.depositInr) : '');
    }
    if (prefill.pickupSpot) setPickupSpot(prefill.pickupSpot);
    if (typeof prefill.priceInr === 'number') setPriceInput(String(prefill.priceInr));
    if (typeof prefill.returnByDate === 'string') setReturnByDate(prefill.returnByDate);
    if (typeof prefill.returnTime === 'string') setReturnTime(prefill.returnTime);
    if (typeof prefill.returnNote === 'string') setReturnNote(prefill.returnNote);
  }, [prefill]);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedMimeTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    if (!allowedMimeTypes.has(file.type.toLowerCase())) {
      setError('Select a PNG, JPG, WEBP, or GIF photo (SVG files are not permitted).');
      return;
    }
    if (file.size > 500 * 1024) {
      setError('Item photo must be under 500 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && isSafeUploadedImageDataUrl(reader.result)) {
        setPhotoDataUrl(reader.result);
        setError(null);
      } else {
        setError('Invalid photo format. Upload a PNG, JPG, WEBP, or GIF image under 500 KB.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsedDeposit =
      listingMode === 'Rent' && depositInput.trim() !== '' ? Number(depositInput) : 0;
    const res = validateAndCreateListing({
      title,
      category,
      mode: listingMode,
      priceInr: Number(priceInput),
      ...(listingMode === 'Rent' ? { rentPeriod, depositInr: parsedDeposit } : {}),
      department,
      condition,
      seller,
      pickupSpot,
      sellerPhone,
      sellerUpiNumber,
      returnByDate,
      returnTime: returnTime || undefined,
      returnNote: returnNote || undefined,
      requireReturnDate: true,
      minReturnDate: todayIso,
      photoDataUrl: photoDataUrl || undefined,
    });

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setError(null);
    onPublish(res.item);
    setTitle('');
    setPriceInput('50');
    setDepositInput('');
    setReturnByDate('');
    setReturnTime('');
    setReturnNote('');
    setPhotoDataUrl('');
  };

  const returnCountdown = getReturnDateCountdown(returnByDate, todayIso);

  const isRent = listingMode === 'Rent';

  return (
    <div
      data-testid="sell-panel"
      className={`mb-8 bg-white border rounded-2xl p-6 shadow-sm ${
        isRent ? 'border-sky-300' : 'border-emerald-300'
      }`}
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h3 className="font-display font-bold text-lg text-slate-900">
            {isRent ? 'List an Item for Rent' : 'List an Item to Sell'}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {isRent
              ? `Rent out textbooks, lab aprons, drafters, or calculators (₹${MIN_LISTING_PRICE_INR}–₹${MAX_LISTING_PRICE_INR}) with an optional refundable deposit and return date.`
              : `Sell textbooks, electronics, lab aprons, drafters, or stationery to fellow VEMU students (₹${MIN_LISTING_PRICE_INR}–₹${MAX_LISTING_PRICE_INR}) and set when the item should be returned.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close listing panel"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form noValidate onSubmit={handleSubmit} className="pt-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Choose listing type"
          >
            <button
              type="button"
              data-testid="listing-mode-sell"
              aria-pressed={!isRent}
              onClick={() => {
                setListingMode('Buy');
                setError(null);
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                !isRent
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Sell Item
            </button>
            <button
              type="button"
              data-testid="listing-mode-rent"
              aria-pressed={isRent}
              onClick={() => {
                setListingMode('Rent');
                setError(null);
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isRent
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Rent Out
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Quick fill:</span>
          {SELL_QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                setTitle(tpl.title);
                setCategory(tpl.category);
                setPriceInput(tpl.price);
                setReturnByDate(getIsoDateDaysFromNow(tpl.returnDays));
                setError(null);
              }}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:border-emerald-500 hover:bg-emerald-50 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              {tpl.label}
            </button>
          ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <label htmlFor="sell-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Item Title
            </label>
            <input
              id="sell-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Engineering Physics Lab Manual & Record"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="sell-category"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Category
            </label>
            <select
              id="sell-category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as Exclude<MarketplaceCategory, 'All'>)
              }
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {SELL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-4 ${isRent ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'}`}>
          <div>
            <label
              htmlFor="sell-price"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              {isRent
                ? `Rent Price (₹${MIN_LISTING_PRICE_INR}–₹${MAX_LISTING_PRICE_INR})`
                : `Price (₹${MIN_LISTING_PRICE_INR}–₹${MAX_LISTING_PRICE_INR})`}
            </label>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sell-price"
                data-testid="sell-price-input"
                type="number"
                min={MIN_LISTING_PRICE_INR}
                max={MAX_LISTING_PRICE_INR}
                value={priceInput}
                onChange={(e) => {
                  setPriceInput(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. 50"
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {isRent && (
            <div>
              <label
                htmlFor="sell-rent-period"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Rent Period
              </label>
              <select
                id="sell-rent-period"
                data-testid="sell-rent-period-select"
                value={rentPeriod}
                onChange={(e) => setRentPeriod(e.target.value as RentPeriod)}
                className="w-full px-3.5 py-2 rounded-lg border border-sky-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                {RENT_PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} ({opt.shortLabel})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="sell-condition"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Condition
            </label>
            <select
              id="sell-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {ITEM_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sell-pickup-spot"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Campus Pickup Point
            </label>
            <select
              id="sell-pickup-spot"
              value={pickupSpot}
              onChange={(e) => setPickupSpot(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {CAMPUS_PICKUP_SPOTS.map((spot) => (
                <option key={spot} value={spot}>
                  {spot}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isRent && (
          <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-sky-950">
                Refundable Security Deposit (Optional)
              </p>
              <p className="text-[11px] text-sky-800 mt-0.5">
                Collected at pickup and returned when the student brings the item back (₹0–₹
                {MAX_RENT_DEPOSIT_INR}).
              </p>
            </div>
            <div className="relative sm:w-44 shrink-0">
              <IndianRupee className="w-4 h-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sell-rent-deposit"
                data-testid="sell-rent-deposit-input"
                type="number"
                min={0}
                max={MAX_RENT_DEPOSIT_INR}
                value={depositInput}
                onChange={(e) => {
                  setDepositInput(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. 100"
                aria-label="Refundable security deposit in INR"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-sky-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>
        )}

        <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>When Will the Item Be Returned?</span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {RETURN_DAY_PRESETS.map((preset) => {
                const targetIso = getIsoDateDaysFromNow(preset.days);
                const isActive = returnByDate === targetIso;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setReturnByDate(targetIso);
                      setError(null);
                    }}
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-white text-amber-900 border-amber-300 hover:border-amber-600'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="sell-return-date"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Return By Date *
              </label>
              <input
                id="sell-return-date"
                data-testid="sell-return-date-input"
                type="date"
                required
                min={todayIso}
                value={returnByDate}
                onChange={(e) => {
                  setReturnByDate(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label
                htmlFor="sell-return-time"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Return Time (Optional)
              </label>
              <select
                id="sell-return-time"
                data-testid="sell-return-time-select"
                value={returnTime}
                onChange={(e) => setReturnTime(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">Any time</option>
                {RETURN_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="sell-return-note"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Return Note (Optional)
              </label>
              <input
                id="sell-return-note"
                data-testid="sell-return-note-input"
                type="text"
                maxLength={120}
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                placeholder="e.g. At CSE Block 4 or After Lab Exam"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {returnByDate && returnCountdown && (
            <p
              data-testid="sell-return-preview"
              className="text-xs text-amber-950 bg-white/80 border border-amber-200 rounded-lg px-3 py-1.5 flex flex-wrap items-center justify-between gap-2"
            >
              <span>
                <span className="font-semibold">Scheduled return:</span>{' '}
                {formatReturnDateLabel(returnByDate, returnNote, returnTime)}
              </span>
              <span
                className={`font-semibold px-1.5 py-0.5 rounded text-[11px] ${
                  returnCountdown.status === 'overdue'
                    ? 'bg-rose-100 text-rose-800'
                    : returnCountdown.status === 'today' || returnCountdown.status === 'tomorrow'
                      ? 'bg-amber-200/80 text-amber-950'
                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {returnCountdown.label}
              </span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label
              htmlFor="sell-seller-name"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              {isRent ? 'Owner Name' : 'Seller Name'}
            </label>
            <input
              id="sell-seller-name"
              type="text"
              value={seller}
              onChange={(e) => setSeller(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="sell-department"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Department &amp; Year
            </label>
            <input
              id="sell-department"
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. CSE · 3rd Year"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="sell-phone-number"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Phone Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sell-phone-number"
                type="tel"
                value={sellerPhone}
                onChange={(e) => setSellerPhone(e.target.value)}
                placeholder="Enter 10-digit phone number"
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sell-upi-number"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Payment UPI ID (Optional)
            </label>
            <div className="relative">
              <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sell-upi-number"
                type="text"
                value={sellerUpiNumber}
                onChange={(e) => setSellerUpiNumber(e.target.value)}
                placeholder="Optional (e.g. name@ybl)"
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="sell-photo-upload"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 hover:border-emerald-600 bg-white text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-700" />
              <span>{photoDataUrl ? 'Change Item Photo' : 'Add Item Photo (Optional)'}</span>
              <input
                id="sell-photo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>
            {photoDataUrl && (
              <div className="flex items-center gap-2">
                <img
                  src={photoDataUrl}
                  alt="Listing preview"
                  className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl('')}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  Remove Photo
                </button>
              </div>
            )}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className="text-xs text-slate-500">
            {isRent
              ? 'Published rentals appear immediately on the VEMU sell & rent board with your rate and return date.'
              : 'Published items appear immediately on the VEMU sell & rent board with your price and return date.'}
          </p>
          <button
            type="submit"
            data-testid="sell-submit-btn"
            className={`px-5 py-2.5 rounded-lg text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap ${
              isRent ? 'bg-sky-600 hover:bg-sky-500' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {isRent ? 'Publish Item for Rent' : 'Publish Item for Sale'}
          </button>
        </div>
      </form>
    </div>
  );
}
