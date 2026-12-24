export const TOTAL_DURATION = 54;

export const BRAND_ASSETS = {
  campusPhoto: '/assets/aistudio/Screenshot_2026-11-15_204909_328cd7ff.png',
  officialEmblem: '/assets/aistudio/Screenshot_2026-11-15_205309_ebc4847c.png',
  officialBranding: '/assets/aistudio/Screenshot_2026-11-15_205327_bfd783fa.png',
} as const;

export type SceneId =
  | 'scene-1'
  | 'scene-2'
  | 'scene-3'
  | 'scene-4'
  | 'scene-5'
  | 'scene-6'
  | 'scene-7';

export interface SceneDefinition {
  id: SceneId;
  number: number;
  title: string;
  startSec: number;
  endSec: number;
  headline: string;
  subtitle: string;
  description: string;
  referenceFocus: string;
}

export const SCENES: readonly SceneDefinition[] = [
  {
    id: 'scene-1',
    number: 1,
    title: 'Real VEMU Campus',
    startSec: 0,
    endSec: 8,
    headline: 'VEMU INSTITUTE OF TECHNOLOGY',
    subtitle: 'P. Kothakota · Morning Campus Aerial',
    description:
      'Aerial sunrise flyover across the actual VEMU Institute of Technology buildings and landscaped lawns with students walking along campus pathways.',
    referenceFocus: 'Reference Image 1 (Campus Photograph)',
  },
  {
    id: 'scene-2',
    number: 2,
    title: 'The Student Marketplace Problem',
    startSec: 8,
    endSec: 16,
    headline: 'Everything a student needs, right on campus.',
    subtitle: 'Connecting demand with unused engineering gear',
    description:
      'Engineering students searching for affordable textbooks, laptops, lab aprons, drafters, calculators, and stationery alongside seniors holding unused materials.',
    referenceFocus: 'Campus Context & Student Need',
  },
  {
    id: 'scene-3',
    number: 3,
    title: 'CampusMart Brand Reveal',
    startSec: 16,
    endSec: 23,
    headline: 'INTRODUCING CAMPUSMART',
    subtitle: 'Your Campus. Your Marketplace.',
    description:
      '3D emerald green-and-white CampusMart emblem reveal paired alongside the preserved official VEMU Institute of Technology emblem as an institutional identity reference.',
    referenceFocus: 'Reference Image 2 (Official Emblem) + CampusMart 3D Mark',
  },
  {
    id: 'scene-4',
    number: 4,
    title: 'Buy and Sell',
    startSec: 23,
    endSec: 32,
    headline: 'BUY SMART. SELL EASY.',
    subtitle: 'Books · Laptops · Lab Aprons · Drafters · Pens · Calculators',
    description:
      'Smooth 3D smartphone marketplace showcase featuring engineering books, laptops, lab aprons, mini drafters, pens & pencils, and scientific calculators.',
    referenceFocus: 'CampusMart Mobile Marketplace UI',
  },
  {
    id: 'scene-5',
    number: 5,
    title: 'Exchange and Donate',
    startSec: 32,
    endSec: 39,
    headline: 'EXCHANGE MORE. SHARE MORE.',
    subtitle: 'Peer-to-peer book swaps & stationery sharing',
    description:
      'Two students exchanging engineering textbooks across campus and a fellow student donating unused stationery kits directly on campus.',
    referenceFocus: 'Peer-to-Peer Campus Sustainability',
  },
  {
    id: 'scene-6',
    number: 6,
    title: 'Website and Android Experience',
    startSec: 39,
    endSec: 46,
    headline: 'WEB & ANDROID PLATFORM',
    subtitle: 'Search · Student Login · Upload · Cart · Order Tracking',
    description:
      'Synchronized laptop web portal and Android app mockups demonstrating verified VEMU student login, product search, instant upload, cart, and campus pickup tracking.',
    referenceFocus: 'Cross-Platform Green & White Ecosystem',
  },
  {
    id: 'scene-7',
    number: 7,
    title: 'Official VEMU Brand Ending',
    startSec: 46,
    endSec: 54,
    headline: 'CAMPUSMART',
    subtitle: 'BUY SMART. SELL EASY. SHARE MORE.',
    description:
      'Return to the actual VEMU campus leading into the official finale combining VEMU emblem, VEMU branding artwork, and the CampusMart identity with a cinematic fade-out.',
    referenceFocus: 'Reference Images 1, 2 & 3 + CampusMart Finale',
  },
] as const;

export type MarketplaceCategory =
  | 'All'
  | 'Engineering Books'
  | 'Laptops & Electronics'
  | 'Lab Aprons'
  | 'Drafters & Drawing Tools'
  | 'Pens & Pencils'
  | 'Calculators & Stationery';

export type ListingMode = 'Buy' | 'Rent' | 'Exchange' | 'Donate';

export type RentPeriod = 'day' | 'week' | 'semester';

export const RENT_PERIOD_OPTIONS: readonly {
  value: RentPeriod;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'day', label: 'Per Day', shortLabel: '/day' },
  { value: 'week', label: 'Per Week', shortLabel: '/week' },
  { value: 'semester', label: 'Per Semester', shortLabel: '/sem' },
];

export const MAX_RENT_DEPOSIT_INR = 500;

export function formatRentPeriodSuffix(period?: RentPeriod): string {
  const match = RENT_PERIOD_OPTIONS.find((opt) => opt.value === period);
  return match ? match.shortLabel : '/day';
}

export function formatListingPriceLabel(
  item: Pick<MarketplaceItem, 'mode' | 'priceInr' | 'rentPeriod'>,
): string {
  if (item.mode === 'Rent') {
    return `₹${item.priceInr}${formatRentPeriodSuffix(item.rentPeriod)}`;
  }
  return `₹${item.priceInr}`;
}

export function getListingModeBadgeLabel(mode: ListingMode): string {
  if (mode === 'Rent') return 'For Rent';
  if (mode === 'Exchange') return 'Exchange';
  if (mode === 'Donate') return 'Donate';
  return 'For Sale';
}

export interface MarketplaceItem {
  id: string;
  title: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  mode: ListingMode;
  priceInr: number;
  originalPriceInr: number;
  rentPeriod?: RentPeriod;
  depositInr?: number;
  department: string;
  condition: string;
  seller: string;
  pickupSpot: string;
  sellerPhone?: string;
  sellerUpiNumber?: string;
  lookingFor?: string;
  returnByDate?: string;
  returnTime?: string;
  returnNote?: string;
  photoDataUrl?: string;
  isUserListing?: boolean;
  ownerUid?: string;
}

export const MARKETPLACE_CATEGORIES: readonly MarketplaceCategory[] = [
  'All',
  'Engineering Books',
  'Laptops & Electronics',
  'Lab Aprons',
  'Drafters & Drawing Tools',
  'Pens & Pencils',
  'Calculators & Stationery',
];

export const MIN_LISTING_PRICE_INR = 20;
export const MAX_LISTING_PRICE_INR = 100;

export const MARKETPLACE_ITEMS: readonly MarketplaceItem[] = [
  {
    id: 'item-books-ds',
    title: 'Data Structures & Algorithms in C++ (4th Ed.)',
    category: 'Engineering Books',
    mode: 'Buy',
    priceInr: 75,
    originalPriceInr: 720,
    department: 'CSE · 3rd Year',
    condition: 'Like New',
    seller: 'Karthik R.',
    pickupSpot: 'CSE Department Block 4',
  },
  {
    id: 'item-books-m1',
    title: 'Engineering Mathematics-I & II Solved Question Bank',
    category: 'Engineering Books',
    mode: 'Buy',
    priceInr: 35,
    originalPriceInr: 280,
    department: 'H&S · 1st Year',
    condition: 'Clean Notes',
    seller: 'Harika N.',
    pickupSpot: 'H&S Department Block 1',
  },
  {
    id: 'item-laptop-hp',
    title: 'Laptop Cooling Stand, Mouse & USB-C Hub Kit',
    category: 'Laptops & Electronics',
    mode: 'Buy',
    priceInr: 100,
    originalPriceInr: 1450,
    department: 'ECE · Final Year',
    condition: 'Verified Working',
    seller: 'Sneha M.',
    pickupSpot: 'ECE & EEE Department Block 2',
  },
  {
    id: 'item-laptop-otg',
    title: 'Braided USB-C Fast Charging Cable & OTG Adapter',
    category: 'Laptops & Electronics',
    mode: 'Buy',
    priceInr: 40,
    originalPriceInr: 399,
    department: 'CSE · 2nd Year',
    condition: 'Like New',
    seller: 'Bhavya T.',
    pickupSpot: 'Near Girls Hostel',
  },
  {
    id: 'item-apron-lab',
    title: 'White Cotton Engineering Workshop & Chem Lab Apron',
    category: 'Lab Aprons',
    mode: 'Exchange',
    priceInr: 65,
    originalPriceInr: 450,
    department: 'MECH · 2nd Year',
    condition: 'Clean · Size L',
    seller: 'Praveen K.',
    pickupSpot: 'H&S Department Block 1',
  },
  {
    id: 'item-apron-pharmacy',
    title: 'Pharmacy & Chemistry Lab Coat (Clean · Size M)',
    category: 'Lab Aprons',
    mode: 'Buy',
    priceInr: 60,
    originalPriceInr: 480,
    department: 'PHARM · 3rd Year',
    condition: 'Washed & Pressed',
    seller: 'Meghana D.',
    pickupSpot: 'Pharmacy Block 9',
  },
  {
    id: 'item-drafter-omega',
    title: 'Omega Mini Drafter + Drawing Sheet Container Tube',
    category: 'Drafters & Drawing Tools',
    mode: 'Exchange',
    priceInr: 85,
    originalPriceInr: 890,
    department: 'CIVIL · 2nd Year',
    condition: 'Precision Intact',
    seller: 'Divya S.',
    pickupSpot: 'Cafeteria',
  },
  {
    id: 'item-drafter-compass',
    title: 'Engineering Graphics French Curves, Scale & Compass Set',
    category: 'Drafters & Drawing Tools',
    mode: 'Buy',
    priceInr: 45,
    originalPriceInr: 360,
    department: 'MECH · 1st Year',
    condition: 'Complete Kit',
    seller: 'Sai Kiran P.',
    pickupSpot: 'CSE Department Block 4',
  },
  {
    id: 'item-pens-set',
    title: 'Technical Fineliner Pens & 0.5mm Mechanical Pencils Set',
    category: 'Pens & Pencils',
    mode: 'Donate',
    priceInr: 25,
    originalPriceInr: 210,
    department: 'EEE · 4th Year',
    condition: 'Unused Pack',
    seller: 'Rohan V.',
    pickupSpot: 'Near Boys Hostel',
  },
  {
    id: 'item-pens-gel',
    title: 'Blue & Black Gel Exam Pens Pack + Highlighter Set',
    category: 'Pens & Pencils',
    mode: 'Donate',
    priceInr: 20,
    originalPriceInr: 140,
    department: 'ECE · 2nd Year',
    condition: 'Sealed Pack',
    seller: 'Keerthi M.',
    pickupSpot: 'Near Girls Hostel',
  },
  {
    id: 'item-calc-casio',
    title: 'Casio fx-991ES Plus 2nd Edition Scientific Calculator',
    category: 'Calculators & Stationery',
    mode: 'Buy',
    priceInr: 95,
    originalPriceInr: 1295,
    department: 'CSE · 4th Year',
    condition: 'Exam Ready',
    seller: 'Ananya P.',
    pickupSpot: 'Pharmacy Block 9',
  },
  {
    id: 'item-stationery-records',
    title: '200-Page Graph & Lab Record Observation Notebooks (Pack of 3)',
    category: 'Calculators & Stationery',
    mode: 'Buy',
    priceInr: 30,
    originalPriceInr: 210,
    department: 'H&S · 1st Year',
    condition: 'Unused Bundle',
    seller: 'Teja R.',
    pickupSpot: 'Cafeteria',
  },
];

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function interpolateRange(
  timeSec: number,
  startSec: number,
  endSec: number,
  easing: (t: number) => number = easeOutCubic,
): number {
  if (endSec <= startSec) return timeSec >= endSec ? 1 : 0;
  return easing(clamp01((timeSec - startSec) / (endSec - startSec)));
}

export function getSceneAtTime(timeSec: number): SceneDefinition {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION, Number.isFinite(timeSec) ? timeSec : 0));
  for (let i = 0; i < SCENES.length; i += 1) {
    const scene = SCENES[i];
    if (clamped < scene.endSec || i === SCENES.length - 1) {
      return scene;
    }
  }
  return SCENES[0];
}

export function getSceneProgress(timeSec: number): number {
  const scene = getSceneAtTime(timeSec);
  const duration = scene.endSec - scene.startSec;
  if (duration <= 0) return 0;
  return clamp01((timeSec - scene.startSec) / duration);
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.min(TOTAL_DURATION, Number.isFinite(seconds) ? seconds : 0));
  const totalTenths = Math.round(safe * 10);
  const totalSeconds = Math.floor(totalTenths / 10);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const tenths = totalTenths % 10;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export type MarketplaceSortOption = 'newest' | 'return-asc' | 'price-asc' | 'price-desc';
export type PriceRangeFilter = 'all' | '20-40' | '41-70' | '71-100';

export function filterMarketplaceItems(
  items: readonly MarketplaceItem[],
  category: MarketplaceCategory,
  mode: ListingMode | 'All',
  query: string,
  pickupSpot: string = 'All',
  savedOnlyIds?: readonly string[],
  priceRange: PriceRangeFilter = 'all',
): MarketplaceItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (mode !== 'All' && item.mode !== mode) return false;
    if (pickupSpot !== 'All' && item.pickupSpot !== pickupSpot) return false;
    if (savedOnlyIds && !savedOnlyIds.includes(item.id)) return false;
    if (priceRange === '20-40' && (item.priceInr < 20 || item.priceInr > 40)) return false;
    if (priceRange === '41-70' && (item.priceInr < 41 || item.priceInr > 70)) return false;
    if (priceRange === '71-100' && (item.priceInr < 71 || item.priceInr > 100)) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.department.toLowerCase().includes(q) ||
      item.pickupSpot.toLowerCase().includes(q) ||
      Boolean(item.returnByDate && item.returnByDate.toLowerCase().includes(q)) ||
      Boolean(item.returnNote && item.returnNote.toLowerCase().includes(q)) ||
      (q === 'rent' && item.mode === 'Rent') ||
      ((q === 'sale' || q === 'buy') && item.mode === 'Buy')
    );
  });
}

export function sortMarketplaceItems(
  items: readonly MarketplaceItem[],
  sortBy: MarketplaceSortOption,
): MarketplaceItem[] {
  const copy = [...items];
  if (sortBy === 'return-asc') {
    return copy.sort((a, b) => {
      const aDate = a.returnByDate && isValidIsoDateString(a.returnByDate) ? a.returnByDate : '9999-12-31';
      const bDate = b.returnByDate && isValidIsoDateString(b.returnByDate) ? b.returnByDate : '9999-12-31';
      return aDate.localeCompare(bDate);
    });
  }
  if (sortBy === 'price-asc') {
    return copy.sort((a, b) => a.priceInr - b.priceInr);
  }
  if (sortBy === 'price-desc') {
    return copy.sort((a, b) => b.priceInr - a.priceInr);
  }
  return copy;
}

export function validateOfferPrice(
  offerInr: number,
  askingPriceInr: number,
): { ok: true; offerInr: number } | { ok: false; error: string } {
  const rounded = Math.round(Number(offerInr));
  if (
    !Number.isFinite(rounded) ||
    rounded < MIN_LISTING_PRICE_INR ||
    rounded > MAX_LISTING_PRICE_INR
  ) {
    return {
      ok: false,
      error: `Offer price must stay between ₹${MIN_LISTING_PRICE_INR} and ₹${MAX_LISTING_PRICE_INR}.`,
    };
  }
  if (rounded > askingPriceInr) {
    return {
      ok: false,
      error: `Offer (₹${rounded}) cannot exceed the listed price (₹${askingPriceInr}).`,
    };
  }
  return { ok: true, offerInr: rounded };
}

export function buildOfferSmsMessage(
  item: MarketplaceItem,
  offerInr: number,
  buyerName?: string,
): string {
  const sender = buyerName?.trim() ? ` from ${buyerName.trim()}` : '';
  return `Hi ${item.seller}, offer${sender} on CampusMart VEMU: ₹${offerInr} (listed ₹${item.priceInr}) for "${item.title}" with pickup at ${item.pickupSpot}.`;
}

export const CAMPUS_PICKUP_SPOTS: readonly string[] = [
  'H&S Department Block 1',
  'ECE & EEE Department Block 2',
  'CSE Department Block 4',
  'Pharmacy Block 9',
  'Cafeteria',
  'Near Boys Hostel',
  'Near Girls Hostel',
];

export const PICKUP_TIME_SLOTS: readonly string[] = [
  'Morning Break · 10:45 AM',
  'Lunch Break · 1:15 PM',
  'After Labs · 4:15 PM',
];

export const RETURN_TIME_SLOTS: readonly string[] = [
  'Morning · 9:00 AM',
  'Morning Break · 10:45 AM',
  'Lunch Break · 1:15 PM',
  'After Labs · 4:15 PM',
  'Evening · 5:30 PM',
];

export type PaymentMethod = 'UPI QR Code' | 'Cash on Pickup';

export const CAMPUSMART_UPI_ID = 'campusmart.vemu@upi';

export function isValidIsoDateString(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function getIsoDateDaysFromNow(days: number, now: Date = new Date()): string {
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.round(days));
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReturnDateLabel(
  isoDate?: string,
  returnNote?: string,
  returnTime?: string,
): string {
  const cleanTime = returnTime?.trim() || '';
  const cleanNote = returnNote?.trim() || '';
  const parts: string[] = [];
  if (isoDate && isValidIsoDateString(isoDate)) {
    const [yStr, mStr, dStr] = isoDate.trim().split('-');
    const dateObj = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
    parts.push(
      dateObj.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }),
    );
  }
  if (cleanTime) parts.push(cleanTime);
  if (cleanNote) parts.push(cleanNote);
  return parts.join(' · ');
}

export interface ReturnCountdown {
  status: 'overdue' | 'today' | 'tomorrow' | 'upcoming';
  daysDiff: number;
  label: string;
  shortLabel: string;
}

export function getReturnDateCountdown(
  isoDate?: string,
  todayIso: string = getIsoDateDaysFromNow(0),
): ReturnCountdown | null {
  if (!isoDate || !isValidIsoDateString(isoDate) || !isValidIsoDateString(todayIso)) {
    return null;
  }
  const [ty, tm, td] = todayIso.trim().split('-').map(Number);
  const [ry, rm, rd] = isoDate.trim().split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const returnUtc = Date.UTC(ry, rm - 1, rd);
  const daysDiff = Math.round((returnUtc - todayUtc) / 86_400_000);

  if (daysDiff < 0) {
    const overdueDays = Math.abs(daysDiff);
    return {
      status: 'overdue',
      daysDiff,
      label: overdueDays === 1 ? 'Overdue by 1 day' : `Overdue by ${overdueDays} days`,
      shortLabel: `Overdue ${overdueDays}d`,
    };
  }
  if (daysDiff === 0) {
    return {
      status: 'today',
      daysDiff: 0,
      label: 'Due today',
      shortLabel: 'Today',
    };
  }
  if (daysDiff === 1) {
    return {
      status: 'tomorrow',
      daysDiff: 1,
      label: 'Due tomorrow',
      shortLabel: 'Tomorrow',
    };
  }
  return {
    status: 'upcoming',
    daysDiff,
    label: `In ${daysDiff} days`,
    shortLabel: `In ${daysDiff}d`,
  };
}

export function getEarliestReturnDate(items: readonly MarketplaceItem[]): string | undefined {
  let earliest: string | undefined;
  for (const item of items) {
    if (item.returnByDate && isValidIsoDateString(item.returnByDate)) {
      if (!earliest || item.returnByDate < earliest) {
        earliest = item.returnByDate;
      }
    }
  }
  return earliest;
}

export function validateReturnDate(
  rawDate: string | undefined,
  options: { required?: boolean; minDate?: string; maxDate?: string; requiredMessage?: string } = {},
): { ok: true; date?: string } | { ok: false; error: string } {
  const trimmed = (rawDate ?? '').trim();
  if (!trimmed) {
    if (options.required) {
      return {
        ok: false,
        error: options.requiredMessage ?? 'Select when the item will be returned.',
      };
    }
    return { ok: true };
  }
  if (!isValidIsoDateString(trimmed)) {
    return { ok: false, error: 'Enter a valid return date (YYYY-MM-DD).' };
  }
  if (options.minDate && isValidIsoDateString(options.minDate) && trimmed < options.minDate) {
    return { ok: false, error: 'Return date cannot be in the past.' };
  }
  if (options.maxDate && isValidIsoDateString(options.maxDate) && trimmed > options.maxDate) {
    return {
      ok: false,
      error: `Return date must be on or before the seller's deadline (${formatReturnDateLabel(options.maxDate)}).`,
    };
  }
  return { ok: true, date: trimmed };
}

export interface CampusOrder {
  orderId: string;
  studentName: string;
  rollNumber: string;
  phoneNumber: string;
  payerUpiNumber?: string;
  paymentMethod: PaymentMethod;
  pickupSpot: string;
  timeSlot: string;
  returnByDate?: string;
  returnTime?: string;
  returnNote?: string;
  returnedAt?: string;
  items: MarketplaceItem[];
  depositTotalInr?: number;
  totalInr: number;
  createdAt: string;
  pickupPin?: string;
  status: 'Confirmed' | 'Seller Notified' | 'Ready for Pickup' | 'Picked Up' | 'Returned';
}

export function getNextUpcomingReturnOrder(orders: readonly CampusOrder[]): CampusOrder | null {
  let next: CampusOrder | null = null;
  for (const order of orders) {
    if (order.status === 'Returned') continue;
    if (!order.returnByDate || !isValidIsoDateString(order.returnByDate)) continue;
    if (!next || order.returnByDate < next.returnByDate!) {
      next = order;
    }
  }
  return next;
}

export function calculateCartTotal(items: readonly MarketplaceItem[]): number {
  return items.reduce((sum, item) => sum + item.priceInr, 0);
}

export function calculateCartDepositTotal(items: readonly MarketplaceItem[]): number {
  return items.reduce(
    (sum, item) =>
      sum + (item.mode === 'Rent' && item.depositInr && item.depositInr > 0 ? item.depositInr : 0),
    0,
  );
}

export function calculateCartPayableTotal(items: readonly MarketplaceItem[]): number {
  return calculateCartTotal(items) + calculateCartDepositTotal(items);
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function buildUpiPaymentUri(input: {
  amountInr: number;
  orderNote: string;
  upiId?: string;
}): string {
  const pa = encodeURIComponent(input.upiId ?? CAMPUSMART_UPI_ID);
  const pn = encodeURIComponent('CampusMart VEMU');
  const am = Math.max(0, Math.round(input.amountInr)).toString();
  const tn = encodeURIComponent(input.orderNote);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function validateAndCreateOrder(input: {
  studentName: string;
  rollNumber: string;
  phoneNumber: string;
  payerUpiNumber?: string;
  paymentMethod: PaymentMethod;
  pickupSpot: string;
  timeSlot: string;
  returnByDate?: string;
  returnTime?: string;
  returnNote?: string;
  requireReturnDate?: boolean;
  minReturnDate?: string;
  items: readonly MarketplaceItem[];
  orderNumberSeed?: number;
  pickupPinSeed?: number;
}): { ok: true; order: CampusOrder } | { ok: false; error: string } {
  const studentName = input.studentName.trim();
  const rollNumber = input.rollNumber.trim().toUpperCase();
  const phoneNumber = normalizeIndianPhone(input.phoneNumber);
  const rawPayerUpi = input.payerUpiNumber?.trim() || '';
  const payerUpiCheck = rawPayerUpi ? validateUpiIdentifier(rawPayerUpi) : null;
  const payerUpiNumber = payerUpiCheck && payerUpiCheck.ok ? payerUpiCheck.normalized : undefined;
  const returnTime = input.returnTime?.trim().slice(0, 48) || undefined;
  const returnNote = input.returnNote?.trim().slice(0, 120) || undefined;

  if (input.items.length === 0) {
    return {
      ok: false,
      error: 'Add at least one item to your cart before placing an order.',
    };
  }
  if (studentName.length < 2) {
    return { ok: false, error: 'Enter your full student name to confirm campus pickup.' };
  }
  if (!/^[A-Z0-9]{6,14}$/.test(rollNumber)) {
    return {
      ok: false,
      error: 'Enter a valid VEMU Student Roll Number (e.g. 234M1A0542).',
    };
  }
  if (!/^[6-9]\d{9}$/.test(phoneNumber)) {
    return {
      ok: false,
      error: 'Enter a valid 10-digit student phone number (e.g. 9876543210).',
    };
  }
  if (payerUpiCheck && !payerUpiCheck.ok) {
    return {
      ok: false,
      error: 'Enter a valid UPI Number (10 digits) or UPI ID (e.g. name@ybl), or leave it blank.',
    };
  }

  const earliestSellerDeadline = getEarliestReturnDate(input.items);
  const effectiveMaxDate =
    earliestSellerDeadline &&
    (!input.minReturnDate || earliestSellerDeadline >= input.minReturnDate)
      ? earliestSellerDeadline
      : undefined;

  const returnCheck = validateReturnDate(input.returnByDate, {
    required: Boolean(input.requireReturnDate),
    minDate: input.minReturnDate,
    maxDate: effectiveMaxDate,
    requiredMessage: 'Select when you will return the item.',
  });
  if (!returnCheck.ok) {
    return returnCheck;
  }

  const code =
    typeof input.orderNumberSeed === 'number'
      ? String(input.orderNumberSeed).padStart(4, '0')
      : String(1000 + Math.floor(Math.random() * 9000));
  const pickupPin =
    typeof input.pickupPinSeed === 'number'
      ? String(input.pickupPinSeed).padStart(4, '0')
      : String(1000 + Math.floor(Math.random() * 9000));

  const depositTotalInr = calculateCartDepositTotal(input.items);
  const totalInr = calculateCartTotal(input.items) + depositTotalInr;

  return {
    ok: true,
    order: {
      orderId: `VEMU-${code}`,
      studentName,
      rollNumber,
      phoneNumber,
      ...(payerUpiNumber ? { payerUpiNumber } : {}),
      paymentMethod: input.paymentMethod,
      pickupSpot: input.pickupSpot,
      timeSlot: input.timeSlot,
      ...(returnCheck.date ? { returnByDate: returnCheck.date } : {}),
      ...(returnTime ? { returnTime } : {}),
      ...(returnNote ? { returnNote } : {}),
      items: [...input.items],
      ...(depositTotalInr > 0 ? { depositTotalInr } : {}),
      totalInr,
      createdAt: new Date().toISOString(),
      pickupPin,
      status: 'Confirmed',
    },
  };
}

export const VEMU_DEPARTMENTS: readonly string[] = [
  'CSE',
  'ECE',
  'EEE',
  'MECH',
  'CIVIL',
  'AI & ML',
  'MCA',
];

export const STUDY_YEARS: readonly string[] = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

export const BLOOD_GROUPS: readonly string[] = [
  'O+',
  'A+',
  'B+',
  'AB+',
  'O-',
  'A-',
  'B-',
  'AB-',
];

export type CampusStayOption =
  | 'Day Scholar'
  | 'Hostel'
  | 'Own Transport'
  | 'Boys Hostel'
  | 'Girls Hostel';

export const CAMPUS_STAY_OPTIONS: readonly CampusStayOption[] = [
  'Day Scholar',
  'Hostel',
  'Own Transport',
  'Boys Hostel',
  'Girls Hostel',
];

export const BATCH_START_YEARS: readonly string[] = [
  '2022',
  '2023',
  '2024',
  '2025',
  '2026',
  '2027',
];

export const PASSOUT_YEARS: readonly string[] = [
  '2026',
  '2027',
  '2028',
  '2029',
  '2030',
  '2031',
  '2032',
];

export const PASSOUT_BATCH_RANGES: readonly string[] = [
  '2022–2026',
  '2023–2027',
  '2024–2028',
  '2025–2029',
  '2026–2030',
  '2026–2031',
];

const PASSOUT_RANGE_REGEX = /^(20[2-3]\d)(?:[–-](20[2-3]\d))?$/;

export function suggestPassoutYear(yearOfStudy: string, currentYear = new Date().getFullYear()): string {
  const yearsLeftMap: Record<string, number> = {
    '1st Year': 4,
    '2nd Year': 3,
    '3rd Year': 2,
    '4th Year': 1,
  };
  const offset = yearsLeftMap[yearOfStudy] ?? 2;
  const target = String(currentYear + offset);
  return PASSOUT_YEARS.includes(target) ? target : PASSOUT_YEARS[PASSOUT_YEARS.length - 1];
}

export function suggestBatchStartYear(yearOfStudy: string, currentYear = new Date().getFullYear()): string {
  const completedYearsMap: Record<string, number> = {
    '1st Year': 0,
    '2nd Year': 1,
    '3rd Year': 2,
    '4th Year': 3,
  };
  const offset = completedYearsMap[yearOfStudy] ?? 2;
  const target = String(currentYear - offset);
  return BATCH_START_YEARS.includes(target) ? target : BATCH_START_YEARS[0];
}

export function suggestPassoutRange(yearOfStudy: string, currentYear = new Date().getFullYear()): string {
  const start = suggestBatchStartYear(yearOfStudy, currentYear);
  const end = suggestPassoutYear(yearOfStudy, currentYear);
  return `${start}–${end}`;
}

export function formatPassoutRange(startYear: string, endYear: string): string {
  return `${startYear.trim()}–${endYear.trim()}`;
}

export function parsePassoutRange(
  passoutValue?: string,
  fallbackYearOfStudy = '3rd Year',
  currentYear = new Date().getFullYear(),
): { startYear: string; endYear: string } {
  const trimmed = (passoutValue ?? '').trim();
  const match = PASSOUT_RANGE_REGEX.exec(trimmed);
  if (match) {
    const [, first, second] = match;
    if (second) {
      return { startYear: first, endYear: second };
    }
    const startGuess = String(Math.max(2022, Number(first) - 4));
    return {
      startYear: BATCH_START_YEARS.includes(startGuess) ? startGuess : suggestBatchStartYear(fallbackYearOfStudy, currentYear),
      endYear: first,
    };
  }
  return {
    startYear: suggestBatchStartYear(fallbackYearOfStudy, currentYear),
    endYear: suggestPassoutYear(fallbackYearOfStudy, currentYear),
  };
}

export function getYearsToPassoutLabel(
  passoutYear?: string,
  currentYear = new Date().getFullYear(),
): string {
  if (!passoutYear) return '';
  const match = PASSOUT_RANGE_REGEX.exec(passoutYear.trim());
  const yr = match ? Number(match[2] ?? match[1]) : Number(passoutYear.trim());
  if (!Number.isInteger(yr) || yr < 2020 || yr > 2040) return '';
  const diff = yr - currentYear;
  if (diff <= 0) return 'Passout year';
  return diff === 1 ? '1 year to passout' : `${diff} years to passout`;
}

export interface StudentRegistration {
  fullName: string;
  rollNumber: string;
  phoneNumber: string;
  department: string;
  yearOfStudy: string;
  passoutYear?: string;
  upiNumber: string;
  bloodGroup?: string;
  campusStay?: CampusStayOption;
  photoDataUrl?: string;
  smsAlertsEnabled?: boolean;
  registeredAt: string;
}

export interface StudentIdCardMetadata {
  cardId: string;
  academicValidity: string;
  qrPayload: string;
}

export function buildStudentIdCardPayload(
  profile: StudentRegistration,
  baseUrl?: string,
): StudentIdCardMetadata {
  const roll = profile.rollNumber.trim().toUpperCase();
  const cardId = `VEMU-ID-${roll}`;
  const academicValidity =
    profile.passoutYear && /^20[2-3]\d[–-]20[2-3]\d$/.test(profile.passoutYear.trim())
      ? profile.passoutYear.trim().replace('-', '–')
      : '2025–2027';
  const origin = (
    baseUrl && baseUrl.trim().length > 0 ? baseUrl : 'https://campusmart-vemu.app'
  ).replace(/\/+$/, '');
  const params = new URLSearchParams({
    verify: 'id',
    card: cardId,
    roll,
    name: profile.fullName,
    dept: profile.department,
    year: profile.yearOfStudy,
    phone: profile.phoneNumber,
    ...(profile.upiNumber.trim() ? { upi: profile.upiNumber.trim() } : {}),
    blood: profile.bloodGroup ?? 'O+',
    stay: profile.campusStay ?? 'Day Scholar',
    ...(profile.passoutYear ? { passout: profile.passoutYear } : {}),
  });
  const qrPayload = `${origin}/?${params.toString()}`;
  return {
    cardId,
    academicValidity,
    qrPayload,
  };
}

export type QrVerificationData =
  | {
      type: 'id';
      cardId: string;
      rollNumber: string;
      fullName: string;
      department: string;
      yearOfStudy: string;
      phoneNumber: string;
      upiNumber: string;
      bloodGroup: string;
      campusStay: string;
      passoutYear?: string;
      academicValidity: string;
    }
  | {
      type: 'pass';
      passId: string;
      eventTitle: string;
      venue: string;
      schedule: string;
      passPriceInr: number;
      rollNumber: string;
      studentName: string;
      department: string;
      yearOfStudy: string;
    }
  | {
      type: 'sms';
      phoneNumber: string;
      message: string;
    };

export function parseQrVerificationSearch(search: string): QrVerificationData | null {
  const query = search.startsWith('?') ? search.slice(1) : search;
  if (!query) return null;
  const params = new URLSearchParams(query);
  const mode = params.get('verify');

  if (mode === 'id') {
    const rollNumber = (params.get('roll') ?? '').trim().toUpperCase();
    const fullName = (params.get('name') ?? '').trim();
    if (!rollNumber || !fullName) return null;
    const cardId = (params.get('card') ?? `VEMU-ID-${rollNumber}`).trim();
    const rawPassoutParam = (params.get('passout') ?? '').trim().replace('-', '–');
    return {
      type: 'id',
      cardId,
      rollNumber,
      fullName,
      department: (params.get('dept') ?? 'CSE').trim(),
      yearOfStudy: (params.get('year') ?? '3rd Year').trim(),
      phoneNumber: (params.get('phone') ?? '').trim(),
      upiNumber: (params.get('upi') ?? '').trim(),
      bloodGroup: (params.get('blood') ?? 'O+').trim(),
      campusStay: (params.get('stay') ?? 'Day Scholar').trim(),
      ...(rawPassoutParam ? { passoutYear: rawPassoutParam } : {}),
      academicValidity: /^20[2-3]\d–20[2-3]\d$/.test(rawPassoutParam) ? rawPassoutParam : '2025–2027',
    };
  }

  if (mode === 'pass') {
    const passId = (params.get('passId') ?? '').trim();
    const rollNumber = (params.get('roll') ?? '').trim().toUpperCase();
    const eventTitle = (params.get('title') ?? '').trim();
    if (!passId || !rollNumber || !eventTitle) return null;
    const rawPrice = Number(params.get('price') ?? '50');
    return {
      type: 'pass',
      passId,
      eventTitle,
      venue: (params.get('venue') ?? 'CSE Department Block 4').trim(),
      schedule: (params.get('schedule') ?? '').trim(),
      passPriceInr: Number.isFinite(rawPrice) ? rawPrice : 50,
      rollNumber,
      studentName: (params.get('name') ?? '').trim(),
      department: (params.get('dept') ?? 'CSE').trim(),
      yearOfStudy: (params.get('year') ?? '3rd Year').trim(),
    };
  }

  if (mode === 'sms') {
    const phoneNumber = normalizeIndianPhone(params.get('to') ?? '');
    const message = (params.get('msg') ?? '').trim();
    if (!/^[6-9]\d{9}$/.test(phoneNumber) || !message) return null;
    return {
      type: 'sms',
      phoneNumber,
      message,
    };
  }

  return null;
}

export function validateUpiIdentifier(raw: string): { ok: true; normalized: string } | { ok: false } {
  const trimmed = raw.trim();
  const digits = normalizeIndianPhone(trimmed);
  if (/^[6-9]\d{9}$/.test(digits) && /^\+?[\d\s-]+$/.test(trimmed)) {
    return { ok: true, normalized: digits };
  }
  if (/^[a-zA-Z0-9._-]{2,40}@[a-zA-Z0-9]{2,20}$/.test(trimmed)) {
    return { ok: true, normalized: trimmed.toLowerCase() };
  }
  return { ok: false };
}

export const MAX_UPLOAD_IMAGE_DATA_URL_LENGTH = 700_000;

export function isSafeUploadedImageDataUrl(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_UPLOAD_IMAGE_DATA_URL_LENGTH) {
    return false;
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
}

export function sanitizeHttpUrl(
  raw?: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'URL cannot be empty.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Only https:// or http:// links are permitted.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Links must not contain embedded username or password credentials.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return { ok: false, error: 'Local or private network URLs are not allowed.' };
    }
    return { ok: true, url: parsed.href };
  } catch {
    return { ok: false, error: 'Enter a valid https:// or http:// link.' };
  }
}

export function isValidMeetingId(raw: string): boolean {
  return /^mtg-[a-zA-Z0-9_-]{2,64}$/.test(raw.trim());
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function createRateLimiter(maxAttempts: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return {
    consume(key: string, nowMs = Date.now()): RateLimitResult {
      const normalizedKey = key.trim() || 'unknown';
      const cutoff = nowMs - windowMs;
      const existing = (buckets.get(normalizedKey) ?? []).filter((ts) => ts > cutoff);

      if (existing.length >= maxAttempts) {
        const oldest = existing[0] ?? nowMs;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
        buckets.set(normalizedKey, existing);
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      const next = [...existing, nowMs];
      if (buckets.size > 5000) {
        buckets.clear();
      }
      buckets.set(normalizedKey, next);
      return {
        allowed: true,
        remaining: Math.max(0, maxAttempts - next.length),
        retryAfterSec: 0,
      };
    },
  };
}

export function validateAndRegisterStudent(input: {
  fullName: string;
  rollNumber: string;
  phoneNumber: string;
  department: string;
  yearOfStudy: string;
  passoutYear?: string;
  upiNumber?: string;
  bloodGroup?: string;
  campusStay?: CampusStayOption;
  photoDataUrl?: string;
  smsAlertsEnabled?: boolean;
}): { ok: true; profile: StudentRegistration } | { ok: false; error: string } {
  const fullName = input.fullName.trim();
  const rollNumber = input.rollNumber.trim().toUpperCase();
  const phoneNumber = normalizeIndianPhone(input.phoneNumber);
  const rawUpi = (input.upiNumber ?? '').trim();
  const upiCheck = rawUpi.length > 0 ? validateUpiIdentifier(rawUpi) : null;
  const rawPassout = (input.passoutYear ?? '').trim().replace('-', '–');
  const passoutYear = rawPassout.length > 0 ? rawPassout : undefined;
  const bloodGroup = input.bloodGroup?.trim() || undefined;
  const campusStay = input.campusStay || undefined;
  const rawPhoto = input.photoDataUrl?.trim() || '';
  if (rawPhoto && !isSafeUploadedImageDataUrl(rawPhoto)) {
    return {
      ok: false,
      error: 'Student ID photo must be a PNG, JPG, or WEBP image under 500 KB.',
    };
  }
  const photoDataUrl = rawPhoto || undefined;
  const smsAlertsEnabled = input.smsAlertsEnabled ?? true;

  if (fullName.length < 2) {
    return { ok: false, error: 'Enter your full name to register.' };
  }
  if (!/^[A-Z0-9]{6,14}$/.test(rollNumber)) {
    return { ok: false, error: 'Enter a valid VEMU Roll Number (e.g. 234M1A0542).' };
  }
  if (!/^[6-9]\d{9}$/.test(phoneNumber)) {
    return { ok: false, error: 'Enter a valid 10-digit student phone number.' };
  }
  if (passoutYear) {
    const passoutMatch = PASSOUT_RANGE_REGEX.exec(passoutYear);
    if (!passoutMatch) {
      return { ok: false, error: 'Select valid years to passout (e.g. 2026–2031).' };
    }
    if (passoutMatch[2] && Number(passoutMatch[2]) < Number(passoutMatch[1])) {
      return { ok: false, error: 'Passout year must be equal to or after the joining year.' };
    }
  }
  if (upiCheck && !upiCheck.ok) {
    return {
      ok: false,
      error:
        'Enter a valid Payment UPI Number (10 digits) or UPI ID (e.g. name@ybl), or leave it blank.',
    };
  }

  return {
    ok: true,
    profile: {
      fullName,
      rollNumber,
      phoneNumber,
      department: input.department,
      yearOfStudy: input.yearOfStudy,
      ...(passoutYear ? { passoutYear } : {}),
      upiNumber: upiCheck && upiCheck.ok ? upiCheck.normalized : '',
      ...(bloodGroup ? { bloodGroup } : {}),
      ...(campusStay ? { campusStay } : {}),
      ...(photoDataUrl ? { photoDataUrl } : {}),
      smsAlertsEnabled,
      registeredAt: new Date().toISOString(),
    },
  };
}

export function buildSmsUri(phoneNumber: string, message: string): string {
  const digits = normalizeIndianPhone(phoneNumber);
  const e164 = /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : phoneNumber.trim();
  return `sms:${e164}?body=${encodeURIComponent(message.trim())}`;
}

export function buildWhatsAppUri(phoneNumber: string, message: string): string {
  const digits = normalizeIndianPhone(phoneNumber);
  const waNumber = /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : digits.replace(/^\+/, '');
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message.trim())}`;
}

export function buildTelUri(phoneNumber: string): string {
  const digits = normalizeIndianPhone(phoneNumber);
  const e164 = /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : phoneNumber.trim();
  return `tel:${e164}`;
}

export function compactSmsMessageForQr(message: string): string {
  const cleaned = message.replace(/\s+/g, ' ').trim();
  // Strip verbose embedded https://... URLs when encoding into camera QR so QR density stays fast and scannable
  const withoutVerifyUrl = cleaned.replace(/\s*Verify:\s*https?:\/\/\S+/i, '').trim();
  const concise = withoutVerifyUrl.length >= 12 ? withoutVerifyUrl : cleaned;
  return concise.length > 160 ? `${concise.slice(0, 157)}...` : concise;
}

export function buildSmsQrPayload(phoneNumber: string, message: string, baseUrl?: string): string {
  return buildWebSmsLaunchUrl(phoneNumber, message, baseUrl);
}

export function buildWebSmsLaunchUrl(
  phoneNumber: string,
  message: string,
  baseUrl?: string,
): string {
  const digits = normalizeIndianPhone(phoneNumber);
  const runtimeOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const origin = (
    baseUrl && /^https?:\/\//i.test(baseUrl.trim())
      ? baseUrl
      : runtimeOrigin && /^https?:\/\//i.test(runtimeOrigin)
        ? runtimeOrigin
        : 'https://campusmart-vemu.app'
  ).replace(/\/+$/, '');
  const params = new URLSearchParams({
    verify: 'sms',
    to: digits,
    msg: compactSmsMessageForQr(message),
  });
  return `${origin}/?${params.toString()}`;
}

export function buildOrderSmsMessage(order: CampusOrder): string {
  const pinSegment = order.pickupPin ? ` Pickup PIN: ${order.pickupPin}.` : '';
  const returnLabel = formatReturnDateLabel(order.returnByDate, order.returnNote, order.returnTime);
  const returnSegment = returnLabel ? ` Return by: ${returnLabel}.` : '';
  const depositSegment =
    order.depositTotalInr && order.depositTotalInr > 0
      ? ` (incl. ₹${order.depositTotalInr} refundable deposit)`
      : '';
  return `CampusMart VEMU Order #${order.orderId} (${order.paymentMethod}): ₹${order.totalInr}${depositSegment} for ${order.items.length} item(s). Pickup: ${order.pickupSpot} (${order.timeSlot}).${returnSegment}${pinSegment} Student: ${order.studentName} (${order.rollNumber}).`;
}

export function buildEventPassSmsMessage(pass: EventStudentPass): string {
  return `VEMU Event Pass ${pass.passId}: ${pass.eventTitle} · ${pass.schedule} at ${pass.venue}. Fee ₹${pass.passPriceInr} (${pass.paymentMethod}). Holder: ${pass.studentName} (${pass.rollNumber}).`;
}

export function buildIdCardSmsMessage(profile: StudentRegistration, verifyUrl?: string): string {
  const cardId = `VEMU-ID-${profile.rollNumber.trim().toUpperCase()}`;
  const upiSegment = profile.upiNumber.trim() ? ` UPI: ${profile.upiNumber.trim()}.` : '';
  const base = `VEMU Student ID ${cardId}: ${profile.fullName} (${profile.rollNumber}) · ${profile.department} ${profile.yearOfStudy}.${upiSegment}`;
  return verifyUrl ? `${base} Verify: ${verifyUrl}` : base;
}

export function buildSellerListingSmsMessage(item: MarketplaceItem): string {
  const returnLabel = formatReturnDateLabel(item.returnByDate, item.returnNote, item.returnTime);
  const returnSegment = returnLabel ? ` Return by: ${returnLabel}.` : '';
  if (item.mode === 'Rent') {
    const depositSegment =
      item.depositInr && item.depositInr > 0
        ? ` (+ ₹${item.depositInr} refundable deposit)`
        : '';
    return `Hi ${item.seller}, I saw "${item.title}" (${formatListingPriceLabel(item)}${depositSegment}) for rent on CampusMart VEMU for pickup at ${item.pickupSpot}.${returnSegment} Is it still available?`;
  }
  return `Hi ${item.seller}, I saw "${item.title}" (₹${item.priceInr}) for sale on CampusMart VEMU for pickup at ${item.pickupSpot}.${returnSegment} Is it still available?`;
}

export const ITEM_CONDITIONS: readonly string[] = [
  'Unused / Brand New',
  'Like New',
  'Good Condition',
  'Verified Working',
  'Exam Ready',
];

export function validateAndCreateListing(input: {
  title: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  mode?: ListingMode;
  priceInr: number;
  rentPeriod?: RentPeriod;
  depositInr?: number;
  department: string;
  condition: string;
  seller: string;
  pickupSpot: string;
  sellerPhone: string;
  sellerUpiNumber?: string;
  returnByDate?: string;
  returnTime?: string;
  returnNote?: string;
  requireReturnDate?: boolean;
  minReturnDate?: string;
  photoDataUrl?: string;
  idSeed?: string;
}): { ok: true; item: MarketplaceItem } | { ok: false; error: string } {
  const title = input.title.trim();
  const seller = input.seller.trim();
  const department = input.department.trim();
  const condition = input.condition.trim();
  const sellerPhone = normalizeIndianPhone(input.sellerPhone);
  const rawUpi = (input.sellerUpiNumber ?? '').trim();
  const upiCheck = rawUpi.length > 0 ? validateUpiIdentifier(rawUpi) : null;
  const returnTime = input.returnTime?.trim().slice(0, 48) || undefined;
  const returnNote = input.returnNote?.trim().slice(0, 120) || undefined;
  const mode: 'Buy' | 'Rent' = input.mode === 'Rent' ? 'Rent' : 'Buy';
  const rentPeriod: RentPeriod | undefined =
    mode === 'Rent' ? (input.rentPeriod ?? 'day') : undefined;
  let depositInr: number | undefined;
  if (mode === 'Rent' && input.depositInr !== undefined && Number(input.depositInr) !== 0) {
    const parsedDeposit = Math.round(Number(input.depositInr));
    if (!Number.isFinite(parsedDeposit) || parsedDeposit < 0 || parsedDeposit > MAX_RENT_DEPOSIT_INR) {
      return {
        ok: false,
        error: `Refundable deposit must stay between ₹0 and ₹${MAX_RENT_DEPOSIT_INR}.`,
      };
    }
    depositInr = parsedDeposit > 0 ? parsedDeposit : undefined;
  }
  const rawPhoto = input.photoDataUrl?.trim() || '';
  if (rawPhoto && !isSafeUploadedImageDataUrl(rawPhoto)) {
    return {
      ok: false,
      error: 'Item photo must be a PNG, JPG, or WEBP image under 500 KB.',
    };
  }
  const photoDataUrl = rawPhoto || undefined;
  const priceInr = Math.round(Number(input.priceInr));

  if (title.length < 3) {
    return { ok: false, error: 'Enter a descriptive item title (at least 3 characters).' };
  }
  if (
    !Number.isFinite(priceInr) ||
    priceInr < MIN_LISTING_PRICE_INR ||
    priceInr > MAX_LISTING_PRICE_INR
  ) {
    return {
      ok: false,
      error: `CampusMart ${mode === 'Rent' ? 'rent' : 'item'} prices must stay between ₹${MIN_LISTING_PRICE_INR} and ₹${MAX_LISTING_PRICE_INR}.`,
    };
  }
  const returnCheck = validateReturnDate(input.returnByDate, {
    required: Boolean(input.requireReturnDate),
    minDate: input.minReturnDate,
    requiredMessage:
      mode === 'Rent'
        ? 'Select when the renter should return the item.'
        : 'Select when the buyer should return the item.',
  });
  if (!returnCheck.ok) {
    return returnCheck;
  }
  if (condition.length < 2) {
    return { ok: false, error: 'Select or enter the condition of your item.' };
  }
  if (seller.length < 2) {
    return {
      ok: false,
      error:
        mode === 'Rent'
          ? 'Enter your student name as the owner.'
          : 'Enter your student name as the seller.',
    };
  }
  if (department.length < 2) {
    return { ok: false, error: 'Enter your department and year (e.g. CSE · 3rd Year).' };
  }
  if (!/^[6-9]\d{9}$/.test(sellerPhone)) {
    return {
      ok: false,
      error: `Enter a valid 10-digit ${mode === 'Rent' ? 'owner' : 'seller'} phone number.`,
    };
  }
  if (upiCheck && !upiCheck.ok) {
    return {
      ok: false,
      error: 'Enter a valid Payment UPI Number (10 digits) or UPI ID (e.g. name@ybl), or leave it blank.',
    };
  }

  const idSuffix = input.idSeed ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;

  return {
    ok: true,
    item: {
      id: `user-item-${idSuffix}`,
      title,
      category: input.category,
      mode,
      priceInr,
      originalPriceInr: priceInr * 6,
      ...(rentPeriod ? { rentPeriod } : {}),
      ...(depositInr ? { depositInr } : {}),
      department,
      condition,
      seller,
      pickupSpot: input.pickupSpot,
      sellerPhone,
      ...(upiCheck && upiCheck.ok ? { sellerUpiNumber: upiCheck.normalized } : {}),
      ...(returnCheck.date ? { returnByDate: returnCheck.date } : {}),
      ...(returnTime ? { returnTime } : {}),
      ...(returnNote ? { returnNote } : {}),
      ...(photoDataUrl ? { photoDataUrl } : {}),
      isUserListing: true,
    },
  };
}

export type EventCategory =
  | 'All'
  | 'Technical'
  | 'Workshop'
  | 'Cultural'
  | 'Symposium'
  | 'Sports'
  | 'Campus Club';

export interface CollegeEvent {
  id: string;
  title: string;
  category: Exclude<EventCategory, 'All'>;
  venue: string;
  schedule: string;
  organizer: string;
  passPriceInr: number;
  spotsAvailable: number;
  organizerPhone?: string;
  organizerUpiNumber?: string;
  isCustomEvent?: boolean;
  ownerUid?: string;
}

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  'All',
  'Technical',
  'Workshop',
  'Cultural',
  'Symposium',
  'Sports',
  'Campus Club',
];

export const VEMU_COLLEGE_EVENTS: readonly CollegeEvent[] = [
  {
    id: 'event-techfest-hack',
    title: 'VEMU TechFest — Hackathon & Coding Sprint',
    category: 'Technical',
    venue: 'CSE Department Block 4',
    schedule: 'Fri · 9:30 AM – 4:30 PM',
    organizer: 'Dept. of CSE & AI&ML',
    passPriceInr: 50,
    spotsAvailable: 120,
  },
  {
    id: 'event-circuitronix',
    title: 'Circuitronix Robotics & Embedded IoT Expo',
    category: 'Workshop',
    venue: 'ECE & EEE Department Block 2',
    schedule: 'Sat · 10:00 AM – 3:00 PM',
    organizer: 'Dept. of ECE & EEE',
    passPriceInr: 40,
    spotsAvailable: 85,
  },
  {
    id: 'event-cultural-night',
    title: 'VEMU Annual Cultural Fest & Music Night',
    category: 'Cultural',
    venue: 'H&S Department Block 1',
    schedule: 'Sat · 5:30 PM – 9:00 PM',
    organizer: 'Student Cultural Council',
    passPriceInr: 80,
    spotsAvailable: 300,
  },
  {
    id: 'event-pharmanova',
    title: 'PharmaNova Science & Innovation Symposium',
    category: 'Symposium',
    venue: 'Pharmacy Block 9',
    schedule: 'Thu · 10:00 AM – 2:00 PM',
    organizer: 'VEMU Pharmacy Wing',
    passPriceInr: 30,
    spotsAvailable: 90,
  },
  {
    id: 'event-sports-meet',
    title: 'Inter-Department Cricket & Athletics Meet',
    category: 'Sports',
    venue: 'Near Boys Hostel',
    schedule: 'Sun · 8:00 AM – 5:00 PM',
    organizer: 'VEMU Sports Club',
    passPriceInr: 25,
    spotsAvailable: 160,
  },
  {
    id: 'event-startup-cafe',
    title: 'Campus Founders & Placement Prep Meetup',
    category: 'Campus Club',
    venue: 'Cafeteria',
    schedule: 'Wed · 2:00 PM – 4:30 PM',
    organizer: 'VEMU Entrepreneurship Cell',
    passPriceInr: 20,
    spotsAvailable: 60,
  },
];

export type EventPassPaymentMethod = 'UPI QR Code' | 'Pay at Event Desk';

export interface EventStudentPass {
  passId: string;
  eventId: string;
  eventTitle: string;
  venue: string;
  schedule: string;
  passPriceInr: number;
  studentName: string;
  rollNumber: string;
  department: string;
  yearOfStudy: string;
  phoneNumber: string;
  upiNumber: string;
  paymentMethod: EventPassPaymentMethod;
  issuedAt: string;
  qrPayload: string;
  checkedIn?: boolean;
}

export function validateAndIssueEventPass(input: {
  event: CollegeEvent;
  studentName: string;
  rollNumber: string;
  department: string;
  yearOfStudy: string;
  phoneNumber: string;
  upiNumber?: string;
  paymentMethod: EventPassPaymentMethod;
  existingPasses?: readonly EventStudentPass[];
  passCodeSeed?: number;
  baseUrl?: string;
}): { ok: true; pass: EventStudentPass } | { ok: false; error: string } {
  const studentName = input.studentName.trim();
  const rollNumber = input.rollNumber.trim().toUpperCase();
  const phoneNumber = normalizeIndianPhone(input.phoneNumber);
  const rawUpi = (input.upiNumber ?? '').trim();
  const upiCheck = rawUpi.length > 0 ? validateUpiIdentifier(rawUpi) : null;

  if (studentName.length < 2) {
    return { ok: false, error: 'Enter your full student name to issue an event pass.' };
  }
  if (!/^[A-Z0-9]{6,14}$/.test(rollNumber)) {
    return { ok: false, error: 'Enter a valid VEMU Roll Number (e.g. 234M1A0542).' };
  }
  if (!/^[6-9]\d{9}$/.test(phoneNumber)) {
    return { ok: false, error: 'Enter a valid 10-digit student phone number.' };
  }
  if (upiCheck && !upiCheck.ok) {
    return {
      ok: false,
      error:
        'Enter a valid Payment UPI Number (10 digits) or UPI ID (e.g. name@ybl), or leave it blank.',
    };
  }

  const alreadyIssued = input.existingPasses?.some(
    (p) => p.eventId === input.event.id && p.rollNumber === rollNumber,
  );
  if (alreadyIssued) {
    return {
      ok: false,
      error: `A student pass for "${input.event.title}" is already issued for ${rollNumber}.`,
    };
  }

  const code =
    typeof input.passCodeSeed === 'number'
      ? String(input.passCodeSeed).padStart(4, '0')
      : String(1000 + Math.floor(Math.random() * 9000));
  const passId = `VEMU-PASS-${code}`;
  const origin = (
    input.baseUrl && input.baseUrl.trim().length > 0
      ? input.baseUrl
      : 'https://campusmart-vemu.app'
  ).replace(/\/+$/, '');
  const params = new URLSearchParams({
    verify: 'pass',
    passId,
    title: input.event.title,
    venue: input.event.venue,
    schedule: input.event.schedule,
    price: String(input.event.passPriceInr),
    roll: rollNumber,
    name: studentName,
    dept: input.department,
    year: input.yearOfStudy,
  });
  const qrPayload = `${origin}/?${params.toString()}`;

  return {
    ok: true,
    pass: {
      passId,
      eventId: input.event.id,
      eventTitle: input.event.title,
      venue: input.event.venue,
      schedule: input.event.schedule,
      passPriceInr: input.event.passPriceInr,
      studentName,
      rollNumber,
      department: input.department,
      yearOfStudy: input.yearOfStudy,
      phoneNumber,
      upiNumber: upiCheck && upiCheck.ok ? upiCheck.normalized : '',
      paymentMethod: input.paymentMethod,
      issuedAt: new Date().toISOString(),
      qrPayload,
    },
  };
}

export function validateAndCreateCollegeEvent(input: {
  title: string;
  category: Exclude<EventCategory, 'All'>;
  venue: string;
  schedule: string;
  organizer: string;
  passPriceInr: number;
  spotsAvailable: number;
  organizerPhone: string;
  organizerUpiNumber: string;
  idSeed?: string;
}): { ok: true; event: CollegeEvent } | { ok: false; error: string } {
  const title = input.title.trim();
  const schedule = input.schedule.trim();
  const organizer = input.organizer.trim();
  const passPriceInr = Math.round(Number(input.passPriceInr));
  const spotsAvailable = Math.round(Number(input.spotsAvailable));
  const organizerPhone = normalizeIndianPhone(input.organizerPhone);
  const upiCheck = validateUpiIdentifier(input.organizerUpiNumber);

  if (title.length < 3) {
    return { ok: false, error: 'Enter a clear college event title (at least 3 characters).' };
  }
  if (schedule.length < 3) {
    return { ok: false, error: 'Enter the event date and time (e.g. Mon · 2:00 PM – 5:00 PM).' };
  }
  if (organizer.length < 2) {
    return { ok: false, error: 'Enter the organizing department or student club name.' };
  }
  if (
    !Number.isFinite(passPriceInr) ||
    passPriceInr < MIN_LISTING_PRICE_INR ||
    passPriceInr > MAX_LISTING_PRICE_INR
  ) {
    return {
      ok: false,
      error: `Event pass price must stay between ₹${MIN_LISTING_PRICE_INR} and ₹${MAX_LISTING_PRICE_INR}.`,
    };
  }
  if (!Number.isFinite(spotsAvailable) || spotsAvailable < 10 || spotsAvailable > 1000) {
    return { ok: false, error: 'Enter available passes between 10 and 1000.' };
  }
  if (!/^[6-9]\d{9}$/.test(organizerPhone)) {
    return { ok: false, error: 'Enter a valid 10-digit organizer phone number.' };
  }
  if (!upiCheck.ok) {
    return {
      ok: false,
      error: 'Enter a valid organizer Payment UPI Number (10 digits) or UPI ID (e.g. club@ybl).',
    };
  }

  const suffix = input.idSeed ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;

  return {
    ok: true,
    event: {
      id: `custom-event-${suffix}`,
      title,
      category: input.category,
      venue: input.venue,
      schedule,
      organizer,
      passPriceInr,
      spotsAvailable,
      organizerPhone,
      organizerUpiNumber: upiCheck.normalized,
      isCustomEvent: true,
    },
  };
}

export type MobilePlatform = 'android' | 'ios' | 'desktop';

export function detectMobilePlatform(userAgent: string, maxTouchPoints = 0): MobilePlatform {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios';
  }
  if (/macintosh/.test(ua) && maxTouchPoints > 1) {
    return 'ios';
  }
  if (/android/.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

export const DEV_APP_URL =
  'https://ais-dev-yuxsmso3awe35yaz3i4u35-526674237029.asia-east1.run.app/';

export const PUBLIC_SHARED_APP_URL =
  'https://ais-pre-yuxsmso3awe35yaz3i4u35-526674237029.asia-east1.run.app/';

export function isDevPreviewOrigin(urlOrOrigin?: string): boolean {
  const trimmed = urlOrOrigin?.trim() ?? '';
  if (!trimmed) return false;
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    return host.startsWith('ais-dev-');
  } catch {
    return trimmed.toLowerCase().includes('ais-dev-');
  }
}

export function buildMobileAppShareUrl(baseOrigin?: string): string {
  if (baseOrigin && /^https?:\/\//i.test(baseOrigin.trim())) {
    return `${baseOrigin.trim().replace(/\/+$/, '')}/`;
  }
  return 'https://campusmart-vemu.app/';
}

export function resolvePhoneLinkUrl(baseOrigin?: string): string {
  const trimmed = baseOrigin?.trim() ?? '';
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    return DEV_APP_URL;
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') {
      return DEV_APP_URL;
    }
    return `${parsed.origin}/`;
  } catch {
    return DEV_APP_URL;
  }
}

export function buildMobileInstallSmsMessage(appUrl: string): string {
  return `CampusMart VEMU Student App — open on Android (Chrome > Install app) or iPhone (Safari > Share > Add to Home Screen): ${appUrl}`;
}

export interface DigitalAssetLinkStatement {
  relation: ['delegate_permission/common.handle_all_urls'];
  target: {
    namespace: 'android_app';
    package_name: string;
    sha256_cert_fingerprints: string[];
  };
}

export function buildDigitalAssetLinks(
  packageName?: string,
  sha256FingerprintsRaw?: string,
): DigitalAssetLinkStatement[] {
  const pkg = packageName?.trim() ?? '';
  if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(pkg)) {
    return [];
  }

  const fingerprints = (sha256FingerprintsRaw ?? '')
    .split(',')
    .map((fp) => fp.trim().toUpperCase())
    .filter((fp) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fp));

  if (fingerprints.length === 0) {
    return [];
  }

  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: pkg,
        sha256_cert_fingerprints: Array.from(new Set(fingerprints)),
      },
    },
  ];
}

export function buildPlayStoreBubblewrapCommand(baseOrigin?: string): string {
  const shareUrl = buildMobileAppShareUrl(baseOrigin);
  return `npx @bubblewrap/cli init --manifest ${shareUrl}manifest.webmanifest`;
}

export function buildTwaManifestConfig(baseOrigin?: string) {
  const shareUrl = buildMobileAppShareUrl(baseOrigin);
  const parsed = new URL(shareUrl);
  return {
    packageId: 'in.edu.vemu.campusmart',
    host: parsed.host,
    name: 'CampusMart — VEMU Student Sell Portal',
    launcherName: 'CampusMart',
    display: 'standalone',
    themeColor: '#059669',
    themeColorDark: '#064E3B',
    navigationColor: '#059669',
    navigationColorDark: '#064E3B',
    navigationDividerColor: '#E2E8F0',
    backgroundColor: '#F8FAF9',
    enableNotifications: true,
    startUrl: '/',
    iconUrl: `${shareUrl}pwa-512x512.png`,
    maskableIconUrl: `${shareUrl}pwa-maskable-512x512.png`,
    monochromeIconUrl: `${shareUrl}pwa-192x192.png`,
    shortcuts: [
      {
        name: 'Items for Sale',
        shortName: 'Sell',
        url: `${shareUrl}?autostart=1#sell`,
        chosenIconUrl: `${shareUrl}pwa-192x192.png`,
      },
      {
        name: 'College Event Pass',
        shortName: 'Events',
        url: `${shareUrl}?autostart=1#college-events`,
        chosenIconUrl: `${shareUrl}pwa-192x192.png`,
      },
    ],
    generatorApp: 'bubblewrap-cli',
    webManifestUrl: `${shareUrl}manifest.webmanifest`,
    fallbackType: 'customtabs',
    enableSiteSettingsShortcut: 'true',
    isChromeOSOnly: false,
    orientation: 'portrait',
    appVersionName: APP_VERSION,
    appVersionCode: APP_VERSION_CODE,
  };
}

export function buildCapacitorAppConfig(serverUrl?: string) {
  const cleanUrl =
    serverUrl && /^https?:\/\//i.test(serverUrl.trim())
      ? `${serverUrl.trim().replace(/\/+$/, '')}`
      : undefined;
  return {
    appId: 'in.edu.vemu.campusmart',
    appName: 'CampusMart',
    webDir: 'dist',
    bundledWebRuntime: false,
    ...(cleanUrl
      ? {
          server: {
            url: cleanUrl,
            cleartext: false,
          },
        }
      : {}),
    ios: {
      contentInset: 'automatic',
      scheme: 'CampusMart',
    },
    android: {
      allowMixedContent: false,
      backgroundColor: '#F8FAF9',
    },
  };
}

export interface ItemRequestPost {
  id: string;
  title: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  maxBudgetInr: number;
  pickupSpot: string;
  returnByDate?: string;
  requesterName: string;
  requesterPhone: string;
  department: string;
  createdAt: string;
  status: 'Open' | 'Fulfilled';
  ownerUid?: string;
}

export function validateAndCreateItemRequest(input: {
  title: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  maxBudgetInr: number;
  pickupSpot: string;
  returnByDate?: string;
  minReturnDate?: string;
  requesterName: string;
  requesterPhone: string;
  department: string;
  idSeed?: string;
}): { ok: true; request: ItemRequestPost } | { ok: false; error: string } {
  const title = input.title.trim();
  const requesterName = input.requesterName.trim();
  const department = input.department.trim();
  const requesterPhone = normalizeIndianPhone(input.requesterPhone);
  const maxBudgetInr = Math.round(Number(input.maxBudgetInr));

  if (title.length < 3) {
    return { ok: false, error: 'Describe the campus item you need (at least 3 characters).' };
  }
  if (
    !Number.isFinite(maxBudgetInr) ||
    maxBudgetInr < MIN_LISTING_PRICE_INR ||
    maxBudgetInr > MAX_LISTING_PRICE_INR
  ) {
    return {
      ok: false,
      error: `Requested budget must stay between ₹${MIN_LISTING_PRICE_INR} and ₹${MAX_LISTING_PRICE_INR}.`,
    };
  }
  const returnCheck = validateReturnDate(input.returnByDate, {
    required: false,
    minDate: input.minReturnDate,
  });
  if (!returnCheck.ok) {
    return returnCheck;
  }
  if (requesterName.length < 2) {
    return { ok: false, error: 'Enter your student name for the request.' };
  }
  if (department.length < 2) {
    return { ok: false, error: 'Enter your department and year (e.g. AI & ML · 2nd Year).' };
  }
  if (!/^[6-9]\d{9}$/.test(requesterPhone)) {
    return { ok: false, error: 'Enter a valid 10-digit student phone number.' };
  }

  const suffix = input.idSeed ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;

  return {
    ok: true,
    request: {
      id: `req-${suffix}`,
      title,
      category: input.category,
      maxBudgetInr,
      pickupSpot: input.pickupSpot,
      ...(returnCheck.date ? { returnByDate: returnCheck.date } : {}),
      requesterName,
      requesterPhone,
      department,
      createdAt: new Date().toISOString(),
      status: 'Open',
    },
  };
}

export function buildRequestFulfillSmsMessage(req: ItemRequestPost): string {
  const returnLabel = formatReturnDateLabel(req.returnByDate);
  const returnSegment = returnLabel ? ` Return by: ${returnLabel}.` : '';
  return `Hi ${req.requesterName}, I have "${req.title}" available on CampusMart VEMU within ₹${req.maxBudgetInr} for handover at ${req.pickupSpot}.${returnSegment}`;
}

export type LostFoundKind = 'Lost' | 'Found';

export interface LostFoundPost {
  id: string;
  kind: LostFoundKind;
  itemName: string;
  locationSpot: string;
  description: string;
  reporterName: string;
  reporterPhone: string;
  createdAt: string;
  resolved: boolean;
  ownerUid?: string;
}

export function validateAndCreateLostFoundPost(input: {
  kind: LostFoundKind;
  itemName: string;
  locationSpot: string;
  description: string;
  reporterName: string;
  reporterPhone: string;
  idSeed?: string;
}): { ok: true; post: LostFoundPost } | { ok: false; error: string } {
  const itemName = input.itemName.trim();
  const description = input.description.trim();
  const reporterName = input.reporterName.trim();
  const reporterPhone = normalizeIndianPhone(input.reporterPhone);

  if (itemName.length < 3) {
    return { ok: false, error: 'Enter the lost or found item name (at least 3 characters).' };
  }
  if (description.length < 5) {
    return { ok: false, error: 'Add a short identifying description (color, label, or time).' };
  }
  if (reporterName.length < 2) {
    return { ok: false, error: 'Enter your student name so others can contact you.' };
  }
  if (!/^[6-9]\d{9}$/.test(reporterPhone)) {
    return { ok: false, error: 'Enter a valid 10-digit mobile number for SMS contact.' };
  }

  const suffix = input.idSeed ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;

  return {
    ok: true,
    post: {
      id: `lf-${suffix}`,
      kind: input.kind,
      itemName,
      locationSpot: input.locationSpot,
      description,
      reporterName,
      reporterPhone,
      createdAt: new Date().toISOString(),
      resolved: false,
    },
  };
}

export function buildLostFoundSmsMessage(post: LostFoundPost): string {
  const action = post.kind === 'Found' ? 'claim' : 'return';
  return `Hi ${post.reporterName}, contacting you via CampusMart VEMU Lost & Found to ${action} "${post.itemName}" (${post.locationSpot}).`;
}

export interface StudyNotePost {
  id: string;
  title: string;
  department: string;
  yearOfStudy: string;
  subjectCode: string;
  summary: string;
  resourceUrl?: string;
  authorName: string;
  createdAt: string;
  ownerUid?: string;
}

export function validateAndCreateStudyNote(input: {
  title: string;
  department: string;
  yearOfStudy: string;
  subjectCode: string;
  summary: string;
  resourceUrl?: string;
  authorName: string;
  idSeed?: string;
}): { ok: true; note: StudyNotePost } | { ok: false; error: string } {
  const title = input.title.trim();
  const subjectCode = input.subjectCode.trim().toUpperCase();
  const summary = input.summary.trim();
  const authorName = input.authorName.trim();
  const rawUrl = (input.resourceUrl ?? '').trim();

  if (title.length < 3) {
    return { ok: false, error: 'Enter a clear notes or lab manual title (at least 3 characters).' };
  }
  if (subjectCode.length < 2) {
    return { ok: false, error: 'Enter the subject name or code (e.g. R23-CS301 or DBMS).' };
  }
  if (summary.length < 8) {
    return { ok: false, error: 'Include key units, topics, or exam tips (at least 8 characters).' };
  }
  if (authorName.length < 2) {
    return { ok: false, error: 'Enter your name as the contributor.' };
  }
  let validatedResourceUrl: string | undefined;
  if (rawUrl) {
    const urlCheck = sanitizeHttpUrl(rawUrl);
    if (!urlCheck.ok) {
      return { ok: false, error: urlCheck.error };
    }
    validatedResourceUrl = urlCheck.url;
  }

  const suffix = input.idSeed ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;

  return {
    ok: true,
    note: {
      id: `note-${suffix}`,
      title,
      department: input.department,
      yearOfStudy: input.yearOfStudy,
      subjectCode,
      summary,
      ...(validatedResourceUrl ? { resourceUrl: validatedResourceUrl } : {}),
      authorName,
      createdAt: new Date().toISOString(),
    },
  };
}

export interface VemuBlockDirectoryEntry {
  spot: string;
  wing: string;
  landmark: string;
  peakWindow: string;
}

export const VEMU_BLOCK_DIRECTORY: readonly VemuBlockDirectoryEntry[] = [
  {
    spot: 'H&S Department Block 1',
    wing: '1st Year B.Tech & Sciences',
    landmark: 'Main Porch & Ground Floor Notice Desk',
    peakWindow: '10:45 AM & 1:15 PM',
  },
  {
    spot: 'ECE & EEE Department Block 2',
    wing: 'Electronics & Electrical Wings',
    landmark: 'Block 2 Stairwell Lobby & Lab Corridor',
    peakWindow: '10:45 AM & 4:15 PM',
  },
  {
    spot: 'CSE Department Block 4',
    wing: 'CSE, AI & ML, MCA',
    landmark: 'Block 4 Atrium & Coding Lab Entrance',
    peakWindow: '1:15 PM & 4:15 PM',
  },
  {
    spot: 'Pharmacy Block 9',
    wing: 'VEMU Pharmacy Wing',
    landmark: 'Block 9 Veranda & Lab Coat Desk',
    peakWindow: '10:45 AM & 1:15 PM',
  },
  {
    spot: 'Cafeteria',
    wing: 'All Departments Central Meet',
    landmark: 'Main Seating Court near Juice Counter',
    peakWindow: '1:00 PM – 2:00 PM',
  },
  {
    spot: 'Near Boys Hostel',
    wing: 'Hostel & Evening Transfers',
    landmark: 'Hostel Main Gate Security Booth',
    peakWindow: '5:00 PM – 7:00 PM',
  },
  {
    spot: 'Near Girls Hostel',
    wing: 'Hostel & Evening Transfers',
    landmark: 'Girls Hostel Gate Visitor Bay',
    peakWindow: '5:00 PM – 6:45 PM',
  },
];

export interface AttendanceMarginResult {
  attended: number;
  total: number;
  percentage: number;
  status: 'safe' | 'borderline' | 'shortage';
  classesNeededFor75: number;
  canSkipSafely: number;
}

export function calculateAttendanceMargin(
  attendedRaw: number,
  totalRaw: number,
  targetPct = 75,
): AttendanceMarginResult {
  const total = Math.max(0, Math.round(Number.isFinite(totalRaw) ? totalRaw : 0));
  const attended = Math.max(
    0,
    Math.min(total, Math.round(Number.isFinite(attendedRaw) ? attendedRaw : 0)),
  );
  if (total === 0) {
    return {
      attended: 0,
      total: 0,
      percentage: 100,
      status: 'safe',
      classesNeededFor75: 0,
      canSkipSafely: 0,
    };
  }

  const percentage = Math.round(((attended / total) * 100) * 10) / 10;
  const ratio = targetPct / 100;

  let classesNeededFor75 = 0;
  let canSkipSafely = 0;

  if (attended / total < ratio) {
    // (attended + x) / (total + x) >= ratio => x >= (ratio * total - attended) / (1 - ratio)
    classesNeededFor75 = Math.max(0, Math.ceil((ratio * total - attended) / (1 - ratio)));
  } else {
    // attended / (total + s) >= ratio => s <= (attended / ratio) - total
    canSkipSafely = Math.max(0, Math.floor(attended / ratio - total));
  }

  const status: AttendanceMarginResult['status'] =
    percentage >= targetPct ? 'safe' : percentage >= 65 ? 'borderline' : 'shortage';

  return {
    attended,
    total,
    percentage,
    status,
    classesNeededFor75,
    canSkipSafely,
  };
}

export interface OrderHistoryStats {
  totalPurchases: number;
  totalSpentInr: number;
  pendingPurchases: number;
  completedPurchases: number;
  totalListings: number;
  totalSalesValueInr: number;
  completedSales: number;
  activeListings: number;
}

export function calculateOrderHistoryStats(
  orders: readonly CampusOrder[],
  listings: readonly MarketplaceItem[],
): OrderHistoryStats {
  const totalPurchases = orders.length;
  const totalSpentInr = orders.reduce(
    (sum, o) => sum + (Number.isFinite(o.totalInr) ? o.totalInr : 0),
    0,
  );
  const completedPurchases = orders.filter(
    (o) => o.status === 'Picked Up' || o.status === 'Returned',
  ).length;
  const pendingPurchases = totalPurchases - completedPurchases;

  const totalListings = listings.length;
  const totalSalesValueInr = listings.reduce(
    (sum, item) => sum + (Number.isFinite(item.priceInr) ? item.priceInr : 0),
    0,
  );

  let completedSales = 0;
  for (const listing of listings) {
    const isCompleted = orders.some(
      (o) =>
        (o.status === 'Picked Up' || o.status === 'Returned') &&
        o.items.some((i) => i.id === listing.id || i.title === listing.title),
    );
    if (isCompleted) {
      completedSales += 1;
    }
  }
  const activeListings = Math.max(0, totalListings - completedSales);

  return {
    totalPurchases,
    totalSpentInr,
    pendingPurchases,
    completedPurchases,
    totalListings,
    totalSalesValueInr,
    completedSales,
    activeListings,
  };
}

export interface ListingSaleStatus {
  status: 'Live in Marketplace' | 'Order Placed' | 'Handover Complete';
  matchedOrder?: CampusOrder;
}

export function getListingSaleStatus(
  listing: MarketplaceItem,
  orders: readonly CampusOrder[],
): ListingSaleStatus {
  const matchedOrder = orders.find((o) =>
    o.items.some(
      (i) => i.id === listing.id || (i.title === listing.title && i.seller === listing.seller),
    ),
  );

  if (!matchedOrder) {
    return { status: 'Live in Marketplace' };
  }

  if (matchedOrder.status === 'Picked Up' || matchedOrder.status === 'Returned') {
    return { status: 'Handover Complete', matchedOrder };
  }

  return { status: 'Order Placed', matchedOrder };
}

export function filterOrdersForHistory(
  orders: readonly CampusOrder[],
  query: string,
  statusFilter: string,
): CampusOrder[] {
  const q = query.trim().toLowerCase();
  return orders.filter((order) => {
    if (statusFilter !== 'All' && order.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      order.orderId.toLowerCase().includes(q) ||
      order.studentName.toLowerCase().includes(q) ||
      order.rollNumber.toLowerCase().includes(q) ||
      order.pickupSpot.toLowerCase().includes(q) ||
      (order.pickupPin && order.pickupPin.toLowerCase().includes(q)) ||
      (order.returnByDate && order.returnByDate.toLowerCase().includes(q)) ||
      (order.returnNote && order.returnNote.toLowerCase().includes(q)) ||
      order.items.some(
        (i) => i.title.toLowerCase().includes(q) || i.category.toLowerCase().includes(q),
      )
    );
  });
}

// ==========================================
// CAMPUS MAP ARCHITECTURAL BLOCK CONTRACT
// ==========================================

export interface CampusMapBlock {
  id: string;
  code: string;
  name: string;
  pickupSpot: string;
  departments: string[];
  landmark: string;
  peakWindow: string;
  xPercent: number; // 0..100
  yPercent: number; // 0..100
  widthPercent: number;
  heightPercent: number;
  badge: string;
  safeHandoverTip: string;
}

export const CAMPUS_MAP_BLOCKS: readonly CampusMapBlock[] = [
  {
    id: 'block-1',
    code: 'BLK-01',
    name: 'Block 1 · Administrative & Main',
    pickupSpot: 'Block 1 Reception Desk',
    departments: ['Administration', 'Principal Office', 'Exam Cell', 'Admissions'],
    landmark: 'Central Reception Foyer & Portico Entrance',
    peakWindow: '10:30 AM & 1:15 PM',
    xPercent: 12,
    yPercent: 40,
    widthPercent: 22,
    heightPercent: 24,
    badge: 'Admin & Reception',
    safeHandoverTip: 'Meet inside the lit ground floor foyer near the security help desk.',
  },
  {
    id: 'block-4',
    code: 'BLK-04',
    name: 'Block 4 · CSE & Emerging Tech',
    pickupSpot: 'CSE Department Block 4',
    departments: ['CSE', 'Artificial Intelligence & ML', 'MCA', 'Data Science'],
    landmark: 'Block 4 Central Atrium & Coding Lab Corridor',
    peakWindow: '1:15 PM & 4:15 PM',
    xPercent: 38,
    yPercent: 16,
    widthPercent: 26,
    heightPercent: 26,
    badge: 'Computer Science Hub',
    safeHandoverTip: 'Hand over items at the 1st floor atrium benches during lunch or after lab sessions.',
  },
  {
    id: 'block-3',
    code: 'BLK-03',
    name: 'Block 3 · ECE & EEE Technology',
    pickupSpot: 'ECE & EEE Department Block 3',
    departments: ['ECE', 'EEE', 'IoT & Embedded Labs'],
    landmark: 'Block 3 Ground Floor Hallway & Circuits Lab Porch',
    peakWindow: '11:15 AM & 1:15 PM',
    xPercent: 38,
    yPercent: 50,
    widthPercent: 26,
    heightPercent: 26,
    badge: 'Circuits & Embedded',
    safeHandoverTip: 'Convenient meeting spot right outside the Ground Floor VLSI lab.',
  },
  {
    id: 'block-9',
    code: 'BLK-09',
    name: 'Block 9 · Pharmacy & Life Sciences',
    pickupSpot: 'Pharmacy Block 9',
    departments: ['B.Pharmacy', 'Pharmaceutics', 'Pharmacology'],
    landmark: 'Block 9 Front Veranda & Dispensary Desk',
    peakWindow: '10:45 AM & 1:15 PM',
    xPercent: 68,
    yPercent: 16,
    widthPercent: 24,
    heightPercent: 24,
    badge: 'Pharmacy Wing',
    safeHandoverTip: 'Quiet veranda with shaded benches ideal for apron and record handovers.',
  },
  {
    id: 'cafeteria',
    code: 'CANTEEN',
    name: 'Campus Cafeteria & Food Court',
    pickupSpot: 'Cafeteria',
    departments: ['Central Dining', 'Juice Bar', 'Snack Lounge'],
    landmark: 'Main Seating Court near Central Juice Counter',
    peakWindow: '1:00 PM – 2:00 PM',
    xPercent: 68,
    yPercent: 48,
    widthPercent: 24,
    heightPercent: 24,
    badge: 'Food & Meetup Area',
    safeHandoverTip: 'Busiest hub on campus! Verify your 4-digit Handover PIN before handing over gear.',
  },
  {
    id: 'hostel-boys',
    code: 'HSTL-B',
    name: 'VEMU Boys Hostel Campus',
    pickupSpot: 'Near Boys Hostel',
    departments: ['Residential Hostels', 'Evening Study Rooms'],
    landmark: 'Hostel Main Gate & Security Checkpost',
    peakWindow: '5:00 PM – 7:00 PM',
    xPercent: 14,
    yPercent: 74,
    widthPercent: 22,
    heightPercent: 20,
    badge: 'Hostel Gate',
    safeHandoverTip: 'Always conduct handovers at the lit security gate guard post.',
  },
  {
    id: 'hostel-girls',
    code: 'HSTL-G',
    name: 'VEMU Girls Hostel Campus',
    pickupSpot: 'Near Girls Hostel',
    departments: ['Residential Hostels', 'Warden Office'],
    landmark: 'Girls Hostel Gate Visitor Bay & Waiting Lounge',
    peakWindow: '5:00 PM – 6:45 PM',
    xPercent: 42,
    yPercent: 80,
    widthPercent: 24,
    heightPercent: 16,
    badge: 'Hostel Visitor Bay',
    safeHandoverTip: 'Hand over directly at the monitored visitor desk before 7:00 PM curfew.',
  },
];

export function getMapBlockByPickupSpot(spot: string): CampusMapBlock | undefined {
  return CAMPUS_MAP_BLOCKS.find((b) => b.pickupSpot === spot);
}

const MAP_SPOT_TO_MARKETPLACE_SPOT: Record<string, string> = {
  'Block 1 Reception Desk': 'H&S Department Block 1',
  'ECE & EEE Department Block 3': 'ECE & EEE Department Block 2',
};

export function resolveMarketplacePickupSpot(spot: string): string {
  if (CAMPUS_PICKUP_SPOTS.includes(spot)) {
    return spot;
  }
  return MAP_SPOT_TO_MARKETPLACE_SPOT[spot] ?? 'All';
}

// ==========================================
// VEMU COLLEGE BUS ROUTES & COMMUTE TIMINGS
// ==========================================

export interface CampusBusRoute {
  routeNumber: string;
  routeTitle: string;
  origin: 'Tirupati' | 'Chittoor' | 'Palamaner' | 'Pakala';
  morningDeparture: string;
  campusArrival: string;
  eveningDeparture: string;
  keyStops: string[];
  inchargeName: string;
  inchargePhone: string;
  busPlate: string;
}

export const VEMU_BUS_ROUTES: readonly CampusBusRoute[] = [
  {
    routeNumber: 'Route 1',
    routeTitle: 'Tirupati Express (Alipiri & RTC Bus Stand)',
    origin: 'Tirupati',
    morningDeparture: '7:30 AM',
    campusArrival: '8:40 AM',
    eveningDeparture: '4:45 PM',
    keyStops: ['Alipiri Gate', 'RTC Central Bus Stand', 'SV University Gate', 'Chandragiri Bypass', 'VEMU Campus'],
    inchargeName: 'Suresh Kumar (Transport In-Charge)',
    inchargePhone: '+91 8572 287 555',
    busPlate: 'AP 03 TE 4120',
  },
  {
    routeNumber: 'Route 2',
    routeTitle: 'Chittoor City Corridor',
    origin: 'Chittoor',
    morningDeparture: '7:40 AM',
    campusArrival: '8:35 AM',
    eveningDeparture: '4:45 PM',
    keyStops: ['Murakambattu', 'Gandhi Statue Circle', 'Collectorate Office', 'Iruvaram Junction', 'VEMU Campus'],
    inchargeName: 'Ramesh Naidu (Route In-Charge)',
    inchargePhone: '+91 8572 287 555',
    busPlate: 'AP 03 TE 4122',
  },
  {
    routeNumber: 'Route 3',
    routeTitle: 'Palamaner & Bangarupalem Express',
    origin: 'Palamaner',
    morningDeparture: '7:25 AM',
    campusArrival: '8:40 AM',
    eveningDeparture: '4:45 PM',
    keyStops: ['Palamaner RTC Depot', 'Gangavaram Cross', 'Bangarupalem Main Road', 'Mogili Temple Gate', 'VEMU Campus'],
    inchargeName: 'K. Venkatesh (Route In-Charge)',
    inchargePhone: '+91 8572 287 555',
    busPlate: 'AP 03 TE 4125',
  },
  {
    routeNumber: 'Route 4',
    routeTitle: 'Pakala Railway Junction Connect',
    origin: 'Pakala',
    morningDeparture: '7:55 AM',
    campusArrival: '8:40 AM',
    eveningDeparture: '4:45 PM',
    keyStops: ['Pakala Railway Station', 'Subhash Road', 'Damalcheruvu Cross', 'P. Kothakota Arch', 'VEMU Campus'],
    inchargeName: 'Reddy Prasad (Route In-Charge)',
    inchargePhone: '+91 8572 287 555',
    busPlate: 'AP 03 TE 4128',
  },
  {
    routeNumber: 'Route 5',
    routeTitle: 'Chandragiri & Tirupati South',
    origin: 'Tirupati',
    morningDeparture: '7:35 AM',
    campusArrival: '8:40 AM',
    eveningDeparture: '4:45 PM',
    keyStops: ['Bhavani Nagar', 'Leela Mahal Circle', 'Chandragiri Fort Gate', 'Panapakam', 'VEMU Campus'],
    inchargeName: 'Bhanu Prakash (Route In-Charge)',
    inchargePhone: '+91 8572 287 555',
    busPlate: 'AP 03 TE 4130',
  },
];

export function filterBusRoutes(
  routes: readonly CampusBusRoute[],
  query: string,
  originFilter: string,
): CampusBusRoute[] {
  const q = query.trim().toLowerCase();
  return routes.filter((route) => {
    if (originFilter !== 'All' && route.origin !== originFilter) {
      return false;
    }
    if (!q) return true;
    return (
      route.routeNumber.toLowerCase().includes(q) ||
      route.routeTitle.toLowerCase().includes(q) ||
      route.origin.toLowerCase().includes(q) ||
      route.busPlate.toLowerCase().includes(q) ||
      route.keyStops.some((s) => s.toLowerCase().includes(q))
    );
  });
}

// ==========================================
// STUDENT COMMUTE & AUTO SHARE POOL CONTRACT
// ==========================================

export interface CommuteSharePost {
  id: string;
  studentName: string;
  rollNumber: string;
  phoneNumber: string;
  tripType: 'To Campus' | 'From Campus' | 'Weekend Travel';
  destination: string;
  departureTime: string;
  seatsAvailable: number;
  estimatedShareInr: number;
  notes: string;
  createdAt: string;
}

export type CommuteShareValidationResult =
  | { ok: true; post: CommuteSharePost }
  | { ok: false; error: string };

export function validateAndCreateCommuteShare(raw: {
  studentName: string;
  rollNumber: string;
  phoneNumber: string;
  tripType: 'To Campus' | 'From Campus' | 'Weekend Travel';
  destination: string;
  departureTime: string;
  seatsAvailable: number;
  estimatedShareInr: number;
  notes?: string;
  idSeed?: number;
}): CommuteShareValidationResult {
  const studentName = (raw.studentName || '').trim();
  if (studentName.length < 2) {
    return { ok: false, error: 'Student name must be at least 2 characters.' };
  }

  const rollNumber = (raw.rollNumber || '').trim().toUpperCase();
  if (!/^[0-9]{2,3}[A-Z0-9]{8,10}$/.test(rollNumber) && rollNumber.length < 6) {
    return { ok: false, error: 'Valid VEMU roll number required (e.g. 234M1A0542).' };
  }

  const cleanedPhone = (raw.phoneNumber || '').replace(/\D/g, '');
  if (cleanedPhone.length < 10) {
    return { ok: false, error: 'Valid 10-digit mobile number required.' };
  }
  const phoneNumber =
    cleanedPhone.length === 10
      ? `+91 ${cleanedPhone.slice(0, 5)} ${cleanedPhone.slice(5)}`
      : `+91 ${cleanedPhone.slice(-10)}`;

  const destination = (raw.destination || '').trim();
  if (destination.length < 3) {
    return { ok: false, error: 'Specify departure destination or origin (min 3 chars).' };
  }

  const departureTime = (raw.departureTime || '').trim();
  if (departureTime.length < 3) {
    return { ok: false, error: 'Specify estimated departure day and time.' };
  }

  const seatsAvailable = Math.max(1, Math.min(6, Math.round(Number(raw.seatsAvailable) || 1)));

  // Bounded within ₹20–₹100 campus student rules
  const shareInr = Math.max(
    MIN_LISTING_PRICE_INR,
    Math.min(MAX_LISTING_PRICE_INR, Math.round(Number(raw.estimatedShareInr) || 30)),
  );

  const id = `VEMU-RIDE-${raw.idSeed ?? Math.floor(1000 + Math.random() * 9000)}`;

  return {
    ok: true,
    post: {
      id,
      studentName,
      rollNumber,
      phoneNumber,
      tripType: raw.tripType,
      destination,
      departureTime,
      seatsAvailable,
      estimatedShareInr: shareInr,
      notes: (raw.notes || '').trim(),
      createdAt: new Date().toISOString(),
    },
  };
}

export function buildCommuteShareSmsMessage(post: CommuteSharePost): string {
  return `VEMU CampusMart Commute Pool (${post.id}): Hi ${post.studentName}, I want to join your ride [${post.tripType}] to ${post.destination} around ${post.departureTime}. Estimated ₹${post.estimatedShareInr}/seat. Please let me know!`;
}

// ==========================================
// ACADEMIC MILESTONES & EXAM KITS
// ==========================================

export interface EssentialKitItem {
  name: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  estimatedInr: number;
  prefillHint: string;
}

export interface AcademicMilestone {
  id: string;
  title: string;
  examType: 'Mid Exam' | 'Lab Practical' | 'Theory External' | 'Autonomous Exam';
  targetDate: string;
  daysRemaining: number;
  departmentScope: string;
  essentialKit: EssentialKitItem[];
}

export const VEMU_ACADEMIC_MILESTONES: readonly AcademicMilestone[] = [
  {
    id: 'mid-2-2026',
    title: 'Semester Mid-2 Examinations',
    examType: 'Mid Exam',
    targetDate: '2026-11-28',
    daysRemaining: 11,
    departmentScope: 'All Engineering & Pharmacy Branches',
    essentialKit: [
      {
        name: 'Scientific Calculator fx-991EX',
        category: 'Calculators & Stationery',
        estimatedInr: 95,
        prefillHint: 'Casio fx-991EX or 991MS Scientific Calculator with matrix & complex modes',
      },
      {
        name: 'Engineering Formula Reference Handbook',
        category: 'Engineering Books',
        estimatedInr: 45,
        prefillHint: 'Handwritten quick formula handbook for Mid-2 revisions',
      },
      {
        name: 'Gel Pen & Exam Clip Kit',
        category: 'Pens & Pencils',
        estimatedInr: 25,
        prefillHint: 'Blue and black exam-ready ball/gel pens and transparent writing pad',
      },
    ],
  },
  {
    id: 'lab-externals-2026',
    title: 'University Lab External Practicals',
    examType: 'Lab Practical',
    targetDate: '2026-12-08',
    daysRemaining: 21,
    departmentScope: 'CSE, ECE, EEE, MECH, CIVIL & PHARMACY',
    essentialKit: [
      {
        name: 'White Engineering Lab Apron / Coat',
        category: 'Lab Aprons',
        estimatedInr: 65,
        prefillHint: 'Clean white cotton lab apron with VEMU patch or plain white coat',
      },
      {
        name: 'Certified Lab Observation & Record Book',
        category: 'Calculators & Stationery',
        estimatedInr: 40,
        prefillHint: 'Hardcover lab record notebook and graph sheets',
      },
      {
        name: 'Breadboard & Basic Component Kit',
        category: 'Laptops & Electronics',
        estimatedInr: 75,
        prefillHint: 'Standard solderless breadboard with jumper wires and IC sockets',
      },
    ],
  },
  {
    id: 'graphics-exam-2026',
    title: 'Engineering Graphics & Drawing External',
    examType: 'Lab Practical',
    targetDate: '2026-12-14',
    daysRemaining: 27,
    departmentScope: '1st Year All Branches & Mech/Civil',
    essentialKit: [
      {
        name: 'Omega Mini Drafter with Protractor',
        category: 'Drafters & Drawing Tools',
        estimatedInr: 85,
        prefillHint: 'Working mini drafter with unbroken scale arms and clamping clamp',
      },
      {
        name: 'Set Square, Compass & 2H/HB Pencil Kit',
        category: 'Drafters & Drawing Tools',
        estimatedInr: 35,
        prefillHint: 'Drawing instruments set with 45/60 degree set squares and sheet clips',
      },
      {
        name: 'Drawing Sheet Carrying Tube / Container',
        category: 'Drafters & Drawing Tools',
        estimatedInr: 50,
        prefillHint: 'Telescopic cylindrical waterproof chart holder',
      },
    ],
  },
  {
    id: 'theory-externals-2026',
    title: 'Autonomous Semester End Theory Examinations',
    examType: 'Autonomous Exam',
    targetDate: '2026-12-22',
    daysRemaining: 35,
    departmentScope: 'All B.Tech & M.Tech Branches',
    essentialKit: [
      {
        name: 'Prescribed Textbooks (Standard Authors)',
        category: 'Engineering Books',
        estimatedInr: 80,
        prefillHint: 'SIA Publishers or Standard author textbooks for semester syllabus',
      },
      {
        name: 'All-in-One Model Question Papers & QR ID Card',
        category: 'Calculators & Stationery',
        estimatedInr: 30,
        prefillHint: 'Previous 5-year question bank with verified solutions',
      },
    ],
  },
];

// ==========================================
// CAMPUS EMERGENCY & SAFETY HELPLINES
// ==========================================

export interface CampusEmergencyContact {
  id: string;
  role: string;
  department: string;
  location: string;
  phoneNumber: string;
  timing: string;
  badge: 'Security' | 'Safety' | 'Medical' | 'Academic' | 'Transport';
}

export const VEMU_EMERGENCY_CONTACTS: readonly CampusEmergencyContact[] = [
  {
    id: 'emg-security',
    role: 'VEMU Main Gate Campus Security',
    department: 'Chief Security Officer',
    location: 'Main Highway Entrance Checkpost',
    phoneNumber: '+91 8572 287 555',
    timing: '24/7 Hours',
    badge: 'Security',
  },
  {
    id: 'emg-medical',
    role: 'Campus Dispensary & First Aid Center',
    department: 'Health & Wellness Unit',
    location: 'Block 1 Ground Floor (Opposite Reception)',
    phoneNumber: '+91 8572 287 555',
    timing: '8:30 AM – 6:00 PM',
    badge: 'Medical',
  },
  {
    id: 'emg-women',
    role: "Women's Grievance Redressal Cell",
    department: 'Internal Complaints Committee',
    location: 'Block 1 First Floor Office',
    phoneNumber: '+91 8572 287 555',
    timing: '9:00 AM – 5:00 PM',
    badge: 'Safety',
  },
  {
    id: 'emg-antiragging',
    role: 'Anti-Ragging Squad Flying Unit',
    department: 'Student Affairs & Discipline',
    location: 'Campus-wide & Hostels',
    phoneNumber: '+91 8572 287 555',
    timing: '24/7 Emergency Helpline',
    badge: 'Safety',
  },
  {
    id: 'emg-transport',
    role: 'College Bus Fleet In-Charge',
    department: 'VEMU Transport Cell',
    location: 'Bus Parking Bay near Workshop Yard',
    phoneNumber: '+91 8572 287 555',
    timing: '7:00 AM – 6:30 PM',
    badge: 'Transport',
  },
  {
    id: 'emg-exam',
    role: 'Autonomous Exam Cell Helpdesk',
    department: 'Controller of Examinations',
    location: 'Block 1 Administrative Wing',
    phoneNumber: '+91 8572 287 555',
    timing: '9:30 AM – 5:00 PM',
    badge: 'Academic',
  },
];

// ==========================================
// VEMU STUDENT LOGIN & ACCOUNT HELPERS
// ==========================================

export type AuthProviderKind = 'google' | 'vemu-roll';

export function validateStudentLoginInput(input: {
  rollNumber: string;
  password: string;
}): { ok: true; rollNumber: string; password: string } | { ok: false; error: string } {
  const rollNumber = input.rollNumber.trim().toUpperCase();
  const password = input.password;

  if (!/^[A-Z0-9]{6,14}$/.test(rollNumber)) {
    return { ok: false, error: 'Enter a valid VEMU Roll Number (e.g. 234M1A0542).' };
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 72) {
    return { ok: false, error: 'Password must be between 6 and 72 characters.' };
  }

  return { ok: true, rollNumber, password };
}

export function validateStudentAccountSignup(input: {
  fullName: string;
  rollNumber: string;
  phoneNumber: string;
  department: string;
  yearOfStudy: string;
  passoutYear?: string;
  upiNumber?: string;
  campusStay?: CampusStayOption;
  smsAlertsEnabled?: boolean;
  password: string;
  confirmPassword: string;
}): { ok: true; profile: StudentRegistration; password: string } | { ok: false; error: string } {
  const regResult = validateAndRegisterStudent({
    fullName: input.fullName,
    rollNumber: input.rollNumber,
    phoneNumber: input.phoneNumber,
    department: input.department,
    yearOfStudy: input.yearOfStudy,
    passoutYear: input.passoutYear,
    upiNumber: input.upiNumber ?? '',
    campusStay: input.campusStay,
    smsAlertsEnabled: input.smsAlertsEnabled,
  });

  if (!regResult.ok) {
    return regResult;
  }

  if (typeof input.password !== 'string' || input.password.length < 6 || input.password.length > 72) {
    return { ok: false, error: 'Create a password between 6 and 72 characters.' };
  }

  if (input.password !== input.confirmPassword) {
    return { ok: false, error: 'Passwords do not match. Re-enter the same password.' };
  }

  return {
    ok: true,
    profile: regResult.profile,
    password: input.password,
  };
}

// ==========================================
// HOD & PRINCIPAL MEETING NOTIFICATIONS
// ==========================================

export type MeetingAuthority = 'Principal' | 'HOD';
export type MeetingUrgency = 'Urgent' | 'Scheduled';

export const MEETING_TARGET_YEARS: readonly string[] = [
  'All Years',
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
];

export const MEETING_VENUES: readonly string[] = [
  'Block 1 Principal Conference Hall',
  'VEMU Main Auditorium',
  'CSE Seminar Hall (Block 4)',
  'ECE & EEE Seminar Hall (Block 2)',
  'H&S Block 1 Assembly Hall',
  'Pharmacy Block 9 Seminar Hall',
];

export interface MeetingNotification {
  id: string;
  authority: MeetingAuthority;
  issuerName: string;
  department: string;
  targetYears: string;
  title: string;
  schedule: string;
  venue: string;
  urgency: MeetingUrgency;
  agenda: string;
  contactPhone?: string;
  createdAt: string;
  ownerUid?: string;
}

export function validateAndCreateMeetingNotification(input: {
  authority: MeetingAuthority;
  issuerName: string;
  department: string;
  targetYears: string;
  title: string;
  schedule: string;
  venue: string;
  urgency: MeetingUrgency;
  agenda: string;
  contactPhone?: string;
  idSeed?: string;
}): { ok: true; meeting: MeetingNotification } | { ok: false; error: string } {
  const authority: MeetingAuthority = input.authority === 'Principal' ? 'Principal' : 'HOD';
  const urgency: MeetingUrgency = input.urgency === 'Urgent' ? 'Urgent' : 'Scheduled';
  const issuerName = input.issuerName.trim();
  const department = input.department.trim();
  const targetYears = input.targetYears.trim() || 'All Years';
  const title = input.title.trim();
  const schedule = input.schedule.trim();
  const venue = input.venue.trim();
  const agenda = input.agenda.trim();
  const rawPhone = (input.contactPhone ?? '').trim();

  if (issuerName.length < 2) {
    return { ok: false, error: `Enter the ${authority} name issuing this meeting notice.` };
  }
  if (authority === 'HOD' && (!department || department === 'All Departments')) {
    return { ok: false, error: 'Select a specific VEMU department when posting an HOD meeting.' };
  }
  if (department.length < 2) {
    return { ok: false, error: 'Select a department or All Departments scope.' };
  }
  if (title.length < 4) {
    return { ok: false, error: 'Enter a clear meeting title (at least 4 characters).' };
  }
  if (schedule.length < 3) {
    return { ok: false, error: 'Enter the meeting date and time (e.g. Today · 2:30 PM).' };
  }
  if (venue.length < 3) {
    return { ok: false, error: 'Enter or select the campus meeting venue.' };
  }
  if (agenda.length < 6) {
    return { ok: false, error: 'Enter a brief meeting agenda or student instructions (at least 6 characters).' };
  }

  let contactPhone: string | undefined;
  if (rawPhone) {
    const normalized = normalizeIndianPhone(rawPhone);
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      return {
        ok: false,
        error: 'Contact mobile number must be a valid 10-digit Indian number (or leave blank).',
      };
    }
    contactPhone = normalized;
  }

  const suffix =
    input.idSeed ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;

  return {
    ok: true,
    meeting: {
      id: `mtg-${suffix}`,
      authority,
      issuerName,
      department,
      targetYears,
      title,
      schedule,
      venue,
      urgency,
      agenda,
      ...(contactPhone ? { contactPhone } : {}),
      createdAt: new Date().toISOString(),
    },
  };
}

export function filterMeetingNotifications(
  meetings: readonly MeetingNotification[],
  authorityFilter: 'All' | MeetingAuthority,
  departmentFilter: string,
  query: string,
): MeetingNotification[] {
  const q = query.trim().toLowerCase();
  return meetings.filter((m) => {
    if (authorityFilter !== 'All' && m.authority !== authorityFilter) return false;
    if (
      departmentFilter !== 'All' &&
      m.department !== departmentFilter &&
      m.department !== 'All Departments'
    ) {
      return false;
    }
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.issuerName.toLowerCase().includes(q) ||
      m.department.toLowerCase().includes(q) ||
      m.venue.toLowerCase().includes(q) ||
      m.agenda.toLowerCase().includes(q) ||
      m.schedule.toLowerCase().includes(q)
    );
  });
}

export function doesMeetingAffectStudent(
  meeting: MeetingNotification,
  studentDepartment?: string,
  studentYear?: string,
): boolean {
  const deptMatch =
    !studentDepartment ||
    meeting.department === 'All Departments' ||
    meeting.department === studentDepartment;
  const yearMatch =
    !studentYear || meeting.targetYears === 'All Years' || meeting.targetYears === studentYear;
  return deptMatch && yearMatch;
}

export function buildMeetingNotificationSmsMessage(meeting: MeetingNotification): string {
  const deptLabel =
    meeting.authority === 'HOD' ? `${meeting.department} HOD` : 'Principal';
  return `[VEMU ${deptLabel} · ${meeting.urgency.toUpperCase()}] Meeting: "${meeting.title}" (${meeting.targetYears}) on ${meeting.schedule} at ${meeting.venue}. Called by ${meeting.issuerName}. Agenda: ${meeting.agenda}`;
}

export function mergeMeetingLists(
  apiMeetings: readonly MeetingNotification[],
  cloudMeetings: readonly MeetingNotification[],
): MeetingNotification[] {
  const merged = new Map<string, MeetingNotification>();
  for (const mtg of apiMeetings) {
    merged.set(mtg.id, mtg);
  }
  for (const mtg of cloudMeetings) {
    const existing = merged.get(mtg.id);
    if (existing) {
      merged.set(mtg.id, {
        ...existing,
        ...mtg,
        ...(existing.contactPhone && !mtg.contactPhone
          ? { contactPhone: existing.contactPhone }
          : {}),
      });
    } else {
      merged.set(mtg.id, mtg);
    }
  }
  return Array.from(merged.values()).sort((a, b) => {
    const timeA = Date.parse(a.createdAt || '') || 0;
    const timeB = Date.parse(b.createdAt || '') || 0;
    return timeB - timeA;
  });
}

// ==========================================
// UNIFIED CAMPUS NOTIFICATIONS
// ==========================================

export type NotificationCategory =
  | 'Marketplace'
  | 'Events'
  | 'Meetings'
  | 'Attendance'
  | 'Campus Hub'
  | 'Account';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'urgent';

export function getNotificationCategoryLabel(category: NotificationCategory | 'All'): string {
  return category === 'Marketplace' ? 'Sell & Orders' : category;
}

export type NotificationSectionHref =
  | '#sell'
  | '#exchange'
  | '#marketplace'
  | '#college-events'
  | '#meeting-notifications'
  | '#student-toolkit'
  | '#campus-hub'
  | '#campus-hero';

export interface CampusNotification {
  id: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  sectionHref: NotificationSectionHref;
  meta?: string;
  createdAt: string;
  read: boolean;
  sourceId?: string;
}

export const NOTIFICATION_CATEGORIES: readonly ('All' | NotificationCategory)[] = [
  'All',
  'Marketplace',
  'Events',
  'Meetings',
  'Attendance',
  'Campus Hub',
  'Account',
];

export function createCampusNotification(input: {
  category: NotificationCategory;
  severity?: NotificationSeverity;
  title: string;
  message: string;
  sectionHref: NotificationSectionHref;
  meta?: string;
  sourceId?: string;
  read?: boolean;
  createdAt?: string;
  idSeed?: string;
}): CampusNotification {
  const suffix =
    input.idSeed ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 900 + 100)}`;
  return {
    id: `notif-${suffix}`,
    category: input.category,
    severity: input.severity ?? 'info',
    title: input.title.trim().slice(0, 120),
    message: input.message.trim().slice(0, 260),
    sectionHref: input.sectionHref,
    ...(input.meta?.trim() ? { meta: input.meta.trim().slice(0, 80) } : {}),
    createdAt: input.createdAt ?? new Date().toISOString(),
    read: Boolean(input.read),
    ...(input.sourceId?.trim() ? { sourceId: input.sourceId.trim() } : {}),
  };
}

export function addNotificationDeduplicated(
  existing: readonly CampusNotification[],
  incoming: CampusNotification,
  maxItems = 60,
): CampusNotification[] {
  if (incoming.sourceId) {
    const duplicate = existing.find((item) => item.sourceId === incoming.sourceId);
    if (duplicate) {
      return [...existing];
    }
  }
  return [incoming, ...existing].slice(0, maxItems);
}

export function filterCampusNotifications(
  notifications: readonly CampusNotification[],
  category: 'All' | NotificationCategory,
  query = '',
  unreadOnly = false,
): CampusNotification[] {
  const q = query.trim().toLowerCase();
  return notifications.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (unreadOnly && item.read) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.message.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.meta ? item.meta.toLowerCase().includes(q) : false)
    );
  });
}

export function countUnreadNotifications(notifications: readonly CampusNotification[]): number {
  return notifications.reduce((acc, item) => (item.read ? acc : acc + 1), 0);
}

export function countUnreadByCategory(
  notifications: readonly CampusNotification[],
): Record<'All' | NotificationCategory, number> {
  const counts: Record<'All' | NotificationCategory, number> = {
    All: 0,
    Marketplace: 0,
    Events: 0,
    Meetings: 0,
    Attendance: 0,
    'Campus Hub': 0,
    Account: 0,
  };
  for (const item of notifications) {
    if (!item.read) {
      counts.All += 1;
      counts[item.category] += 1;
    }
  }
  return counts;
}

export function markNotificationRead(
  notifications: readonly CampusNotification[],
  id: string,
): CampusNotification[] {
  return notifications.map((item) => (item.id === id ? { ...item, read: true } : item));
}

export function markAllNotificationsRead(
  notifications: readonly CampusNotification[],
): CampusNotification[] {
  return notifications.map((item) => (item.read ? item : { ...item, read: true }));
}

export function dismissCampusNotification(
  notifications: readonly CampusNotification[],
  id: string,
): CampusNotification[] {
  return notifications.filter((item) => item.id !== id);
}

export function formatNotificationTime(isoString: string, nowMs = Date.now()): string {
  const parsed = Date.parse(isoString);
  if (!Number.isFinite(parsed)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function buildNotificationFromMeeting(
  meeting: MeetingNotification,
  read = false,
): CampusNotification {
  const authorityLabel =
    meeting.authority === 'HOD' ? `${meeting.department} HOD` : 'Principal';
  return createCampusNotification({
    category: 'Meetings',
    severity: meeting.urgency === 'Urgent' ? 'urgent' : 'warning',
    title: `${authorityLabel}: ${meeting.title}`,
    message: `${meeting.schedule} at ${meeting.venue} · ${meeting.targetYears}`,
    sectionHref: '#meeting-notifications',
    meta: `Called by ${meeting.issuerName}`,
    sourceId: `meeting:${meeting.id}`,
    createdAt: meeting.createdAt,
    read,
    idSeed: `mtg-${meeting.id}`,
  });
}

export function buildAttendanceAlertNotification(
  attended: number,
  total: number,
  targetPct = 75,
): CampusNotification | null {
  const margin = calculateAttendanceMargin(attended, total, targetPct);
  if (margin.total <= 0) return null;

  if (margin.status === 'shortage' || margin.status === 'borderline') {
    const isShortage = margin.status === 'shortage';
    return createCampusNotification({
      category: 'Attendance',
      severity: isShortage ? 'urgent' : 'warning',
      title: isShortage
        ? `Attendance Shortage Alert (${margin.percentage}%)`
        : `Below ${targetPct}% Attendance Alert (${margin.percentage}%)`,
      message: `Below ${targetPct}% required threshold. Attend ${margin.classesNeededFor75} consecutive ${
        margin.classesNeededFor75 === 1 ? 'class' : 'classes'
      } without missing to restore ${targetPct}%.`,
      sectionHref: '#student-toolkit',
      meta: `${margin.attended}/${margin.total} classes`,
      sourceId: `attendance:${margin.attended}:${margin.total}:${targetPct}`,
    });
  }

  return null;
}

export function buildSingleNotificationMobileText(notif: CampusNotification): string {
  const parts = [`[CampusMart · ${notif.category}] ${notif.title}`, notif.message];
  if (notif.meta) {
    parts.push(`Ref: ${notif.meta}`);
  }
  return parts.join(' — ');
}

export function buildNotificationMobileDigest(
  notifications: readonly CampusNotification[],
  appOrigin?: string,
): string {
  const unread = notifications.filter((item) => !item.read);
  const target = unread.length > 0 ? unread : notifications;
  const link = resolvePhoneLinkUrl(appOrigin);

  if (target.length === 0) {
    return `CampusMart VEMU Alerts: No new alerts right now. Open app: ${link}`;
  }

  const lines = target.slice(0, 5).map((item, idx) => {
    return `${idx + 1}. [${item.category}] ${item.title} — ${item.message}`;
  });
  const header =
    unread.length > 0
      ? `CampusMart VEMU (${unread.length} unread alert${unread.length === 1 ? '' : 's'}):`
      : `CampusMart VEMU (Recent alerts):`;

  return `${header}\n${lines.join('\n')}\nOpen: ${link}`;
}

export function getMobileNotificationHint(
  platform: MobilePlatform,
  isInstalled: boolean,
  permission: 'default' | 'granted' | 'denied' | 'unsupported',
): string {
  if (permission === 'granted') {
    return platform === 'ios'
      ? 'iPhone push alerts are active for this Home Screen app. You can also forward alerts via WhatsApp or SMS below.'
      : 'Android mobile notification shade alerts and vibration are active. You can also forward alerts via WhatsApp or SMS below.';
  }
  if (platform === 'ios' && !isInstalled) {
    return 'On iPhone/iPad: tap Share -> Add to Home Screen first to enable lock-screen push alerts, or use instant WhatsApp/SMS alerts below.';
  }
  if (permission === 'denied') {
    return 'Browser alerts are blocked in your phone site settings. Unlock the address-bar lock icon to allow notifications, or use WhatsApp/SMS below.';
  }
  return 'Tap "Enable Phone Alerts" for native Android/iOS notification shade banners, or link your +91 mobile for instant WhatsApp/SMS forwarding.';
}

// ==========================================
// CAMPUS GOOGLE MAPS PLATFORM HELPERS
// ==========================================

export interface CampusMapsQuickQuery {
  id: string;
  label: string;
  textQuery: string;
  subtitle: string;
}

export const VEMU_CAMPUS_PRIMARY_QUERY =
  'VEMU Institute of Technology, P. Kothakota, Andhra Pradesh';

export const CAMPUS_GOOGLE_MAPS_PRESETS: readonly CampusMapsQuickQuery[] = [
  {
    id: 'vemu-campus',
    label: 'VEMU Campus',
    textQuery: VEMU_CAMPUS_PRIMARY_QUERY,
    subtitle: 'Main academic campus location',
  },
  {
    id: 'nearby-atms',
    label: 'Nearby ATMs',
    textQuery: 'ATM near VEMU Institute of Technology, P. Kothakota',
    subtitle: 'Cash & banking near campus',
  },
  {
    id: 'nearby-pharmacy',
    label: 'Pharmacies',
    textQuery: 'Medical pharmacy near P. Kothakota, Chittoor',
    subtitle: 'Medical stores & clinics',
  },
  {
    id: 'nearby-stationery',
    label: 'Book & Print Shops',
    textQuery: 'Bookstore stationery printing near VEMU Institute of Technology',
    subtitle: 'Printouts, records & textbooks',
  },
  {
    id: 'nearby-food',
    label: 'Restaurants & Cafes',
    textQuery: 'Restaurants cafes near VEMU Institute of Technology, P. Kothakota',
    subtitle: 'Dining along Tirupati–Chittoor highway',
  },
];

export interface CampusMapPlaceResult {
  placeId: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  viewportJson?: google.maps.LatLngBoundsLiteral;
  isCampusPrimary?: boolean;
}

export function formatRouteDistanceMeters(distanceMeters?: number | null): string {
  if (typeof distanceMeters !== 'number' || !Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return '—';
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function formatRouteDurationMillis(durationMillis?: number | null): string {
  if (typeof durationMillis !== 'number' || !Number.isFinite(durationMillis) || durationMillis <= 0) {
    return '—';
  }
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function isGoogleMapsQuotaError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === 'object') {
    const obj = error as Record<string, unknown>;
    if (obj.status === 429 || obj.code === 429) return true;
    const nestedErr = obj.error as Record<string, unknown> | undefined;
    if (
      nestedErr &&
      (nestedErr.code === 429 ||
        nestedErr.status === 'RESOURCE_EXHAUSTED' ||
        nestedErr.status === 'OVER_QUERY_LIMIT')
    ) {
      return true;
    }
    if (obj.status === 'RESOURCE_EXHAUSTED' || obj.status === 'OVER_QUERY_LIMIT') {
      return true;
    }
  }
  const text =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : String(error);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    /\b429\b/.test(text)
  );
}

export const APP_VERSION = '1.2.0';
export const APP_VERSION_CODE = 3;

export interface AppVersionInfo {
  version: string;
  versionCode?: number;
  buildId?: string;
}

export interface AppReleaseNote {
  version: string;
  highlights: readonly string[];
}

export const APP_RELEASE_NOTES: readonly AppReleaseNote[] = [
  {
    version: '1.2.0',
    highlights: [
      'Instant HOD & Principal meeting sync combining server and live cloud circulars without overwriting updates',
      'More reliable Firestore connectivity with forced long-polling and no-store meeting fetches',
      'Clearer staff passcode prompts on meeting deletion, plus streamlined student-focused navigation',
    ],
  },
  {
    version: '1.1.0',
    highlights: [
      'Automatic version checks and one-tap refresh when a new release is deployed',
      'Interactive VEMU Campus Google Map with nearby search and directions',
      'Stronger account security, optional UPI ID at registration, and mobile alerts',
    ],
  },
];

function parseSemverTuple(raw: string): [number, number, number] | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^v/i, '');
  const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(cleaned);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareSemver(a: string, b: string): number {
  const parsedA = parseSemverTuple(a);
  const parsedB = parseSemverTuple(b);
  if (!parsedA && !parsedB) return 0;
  if (!parsedA) return -1;
  if (!parsedB) return 1;
  for (let i = 0; i < 3; i += 1) {
    if (parsedA[i] > parsedB[i]) return 1;
    if (parsedA[i] < parsedB[i]) return -1;
  }
  return 0;
}

export function isNewerAppRelease(
  current: AppVersionInfo | null | undefined,
  remote: AppVersionInfo | null | undefined,
): boolean {
  if (!current || !remote) return false;
  const currentVersion = typeof current.version === 'string' ? current.version.trim() : '';
  const remoteVersion = typeof remote.version === 'string' ? remote.version.trim() : '';
  if (!parseSemverTuple(currentVersion) || !parseSemverTuple(remoteVersion)) {
    return false;
  }
  const cmp = compareSemver(remoteVersion, currentVersion);
  if (cmp > 0) return true;
  if (cmp < 0) return false;

  const currentBuild = typeof current.buildId === 'string' ? current.buildId.trim() : '';
  const remoteBuild = typeof remote.buildId === 'string' ? remote.buildId.trim() : '';
  if (currentBuild && remoteBuild && currentBuild !== remoteBuild) {
    return true;
  }
  return false;
}

export function isGeolocationPolicyBlocked(
  error: { code?: number; message?: string } | null | undefined,
): boolean {
  const message = typeof error?.message === 'string' ? error.message.toLowerCase() : '';
  return message.includes('permissions policy') || message.includes('feature policy');
}

export function describeGeolocationError(
  error: { code?: number; message?: string } | null | undefined,
): string {
  if (isGeolocationPolicyBlocked(error)) {
    return 'Location access is blocked in this embedded view. Enter a starting place below, or open CampusMart in a new browser tab.';
  }
  if (error?.code === 1) {
    return 'Location permission is off in your browser. Allow location for this site, or enter a starting place below.';
  }
  if (error?.code === 2) {
    return 'Could not detect your current location. Enter a starting place below to preview the route.';
  }
  if (error?.code === 3) {
    return 'Location lookup timed out. Try again or enter a starting place below.';
  }
  return 'Unable to access your location right now. Enter a starting place below to preview routes to VEMU.';
}

export function buildGoogleMapsDirectionsUrl(options: {
  destinationName: string;
  destinationPlaceId?: string;
  originName?: string;
  travelMode?: 'DRIVING' | 'WALKING';
}): string {
  const params = new URLSearchParams();
  params.set('api', '1');
  const dest = options.destinationName.trim() || VEMU_CAMPUS_PRIMARY_QUERY;
  params.set('destination', dest);
  if (options.destinationPlaceId?.trim()) {
    params.set('destination_place_id', options.destinationPlaceId.trim());
  }
  if (options.originName?.trim() && options.originName.trim() !== 'Your Current Location') {
    params.set('origin', options.originName.trim());
  }
  params.set('travelmode', options.travelMode === 'WALKING' ? 'walking' : 'driving');
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
