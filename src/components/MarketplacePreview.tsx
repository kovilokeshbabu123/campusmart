import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  MessageSquare,
  Phone,
  PlusCircle,
  QrCode,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CAMPUSMART_UPI_ID,
  CAMPUS_PICKUP_SPOTS,
  CampusOrder,
  MARKETPLACE_CATEGORIES,
  MarketplaceCategory,
  MarketplaceItem,
  MarketplaceSortOption,
  NotificationCategory,
  NotificationSectionHref,
  NotificationSeverity,
  PICKUP_TIME_SLOTS,
  PaymentMethod,
  PriceRangeFilter,
  RETURN_TIME_SLOTS,
  StudentRegistration,
  buildSellerListingSmsMessage,
  buildSmsUri,
  buildTelUri,
  buildWhatsAppUri,
  calculateCartDepositTotal,
  calculateCartPayableTotal,
  calculateCartTotal,
  filterMarketplaceItems,
  formatListingPriceLabel,
  formatReturnDateLabel,
  getEarliestReturnDate,
  getIsoDateDaysFromNow,
  getListingModeBadgeLabel,
  getNextUpcomingReturnOrder,
  getReturnDateCountdown,
  sortMarketplaceItems,
  validateAndCreateOrder,
  validateReturnDate,
} from '../video/timeline';
import { OrderHistoryPanel } from './OrderHistoryPanel';
import { PaymentQrCode } from './PaymentQrCode';
import { SellItemPanel, SellItemPrefill } from './SellItemPanel';
import { StudentIdCardPanel } from './StudentIdCardPanel';
import { StudentRegistrationPanel } from './StudentRegistrationPanel';
import {
  deleteListingFromFirestore,
  saveListingToFirestore,
  subscribeToListingsFromFirestore,
} from '../firebase';
import {
  fetchStudentPreferencesFromFirestore,
  saveOrderToFirestore,
  saveStudentPreferencesToFirestore,
  subscribeToOrdersFromFirestore,
  updateOrderInFirestore,
} from '../firebaseSync';

const ADMIN_EMAIL = 'kovilokeshbabu123@gmail.com';

const CART_STORAGE_KEY = 'campusmart_vemu_cart_v1';
const ORDERS_STORAGE_KEY = 'campusmart_vemu_orders_v1';
const STUDENT_STORAGE_KEY = 'campusmart_vemu_student_v1';
const LISTINGS_STORAGE_KEY = 'campusmart_vemu_listings_v1';
const SAVED_STORAGE_KEY = 'campusmart_vemu_saved_v1';

export interface CampusNotifyPayload {
  category: NotificationCategory;
  severity?: NotificationSeverity;
  title: string;
  message: string;
  sectionHref: NotificationSectionHref;
  meta?: string;
  sourceId?: string;
}

interface MarketplacePreviewProps {
  externalPanelRequest?: {
    panel: 'sell' | 'register' | 'idcard' | 'checkout' | 'orders';
    nonce: number;
  } | null;
  externalPickupSpotRequest?: {
    spot: string;
    nonce: number;
  } | null;
  externalCategoryRequest?: {
    category: Exclude<MarketplaceCategory, 'All'>;
    nonce: number;
  } | null;
  sellPrefill?: SellItemPrefill | null;
  studentProfile?: StudentRegistration | null;
  onStudentProfileChange?: (profile: StudentRegistration | null) => void;
  onNotify?: (payload: CampusNotifyPayload) => void;
  firebaseUser?: { uid: string; emailVerified: boolean; email: string | null } | null;
  onRequestGoogleSignIn?: () => void;
}

export function MarketplacePreview({
  externalPanelRequest = null,
  externalPickupSpotRequest = null,
  externalCategoryRequest = null,
  sellPrefill = null,
  studentProfile: controlledProfile,
  onStudentProfileChange,
  onNotify,
  firebaseUser = null,
  onRequestGoogleSignIn,
}: MarketplacePreviewProps) {
  const [category, setCategory] = useState<MarketplaceCategory>('All');
  const [listingModeFilter, setListingModeFilter] = useState<'All' | 'Buy' | 'Rent'>('All');
  const [pickupSpotFilter, setPickupSpotFilter] = useState<string>('All');
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>('all');
  const [sortBy, setSortBy] = useState<MarketplaceSortOption>('newest');
  const [localSellPrefill, setLocalSellPrefill] = useState<SellItemPrefill | null>(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const [query, setQuery] = useState('');

  const [customListings, setCustomListings] = useState<MarketplaceItem[]>(() => {
    try {
      const raw = localStorage.getItem(LISTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [cloudListings, setCloudListings] = useState<MarketplaceItem[]>([]);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncingLocal, setSyncingLocal] = useState(false);

  const [cartIds, setCartIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [orders, setOrders] = useState<CampusOrder[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (o) =>
              o &&
              typeof o === 'object' &&
              (o as { paymentMethod?: string }).paymentMethod !== 'Direct Swap',
          );
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [internalProfile, setInternalProfile] = useState<StudentRegistration | null>(() => {
    try {
      const raw = localStorage.getItem(STUDENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.rollNumber === 'string') {
          return {
            ...(parsed as StudentRegistration),
            upiNumber: typeof parsed.upiNumber === 'string' ? parsed.upiNumber : '',
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });

  const studentProfile =
    controlledProfile !== undefined ? controlledProfile : internalProfile;
  const setStudentProfile = (profile: StudentRegistration | null) => {
    if (onStudentProfileChange) {
      onStudentProfileChange(profile);
    } else {
      setInternalProfile(profile);
    }
  };

  const [activePanel, setActivePanel] = useState<
    'none' | 'sell' | 'register' | 'idcard' | 'checkout' | 'orders'
  >('none');
  const [publishedBanner, setPublishedBanner] = useState<string | null>(null);
  const [studentName, setStudentName] = useState(() => studentProfile?.fullName ?? '');
  const [rollNumber, setRollNumber] = useState(() => studentProfile?.rollNumber ?? '');
  const [phoneNumber, setPhoneNumber] = useState(() => studentProfile?.phoneNumber ?? '');
  const [payerUpiNumber, setPayerUpiNumber] = useState(() => studentProfile?.upiNumber ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI QR Code');
  const [returnByDate, setReturnByDate] = useState('');
  const [returnTime, setReturnTime] = useState('');
  const [returnNote, setReturnNote] = useState('');
  const [pickupSpot, setPickupSpot] = useState<string>(CAMPUS_PICKUP_SPOTS[0]);
  const [timeSlot, setTimeSlot] = useState<string>(PICKUP_TIME_SLOTS[1]);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [latestOrderId, setLatestOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (externalPanelRequest && externalPanelRequest.nonce > 0) {
      setActivePanel(externalPanelRequest.panel);
    }
  }, [externalPanelRequest]);

  useEffect(() => {
    if (externalPickupSpotRequest && externalPickupSpotRequest.nonce > 0) {
      setPickupSpotFilter(externalPickupSpotRequest.spot);
    }
  }, [externalPickupSpotRequest]);

  useEffect(() => {
    if (externalCategoryRequest && externalCategoryRequest.nonce > 0) {
      setCategory(externalCategoryRequest.category);
    }
  }, [externalCategoryRequest]);

  useEffect(() => {
    if (sellPrefill && typeof sellPrefill.nonce === 'number' && sellPrefill.nonce > 0) {
      setLocalSellPrefill(sellPrefill);
      setActivePanel('sell');
    }
  }, [sellPrefill]);

  const openListingPanel = (mode: 'Buy' | 'Rent') => {
    setLocalSellPrefill({ mode, nonce: Date.now() });
    setActivePanel('sell');
  };

  useEffect(() => {
    try {
      localStorage.setItem(LISTINGS_STORAGE_KEY, JSON.stringify(customListings));
    } catch {
      // ignore storage errors
    }
  }, [customListings]);

  useEffect(() => {
    const unsubscribe = subscribeToListingsFromFirestore(
      (items) => {
        setCloudListings(items);
      },
      () => {
        // Keep local listings visible if Firestore is temporarily unreachable
      },
    );
    return unsubscribe;
  }, []);

  const verifiedUid = firebaseUser && firebaseUser.emailVerified ? firebaseUser.uid : null;

  useEffect(() => {
    if (!verifiedUid) return;
    const unsubscribe = subscribeToOrdersFromFirestore(
      verifiedUid,
      (cloudOrders) => {
        setOrders((prev) => {
          const map = new Map<string, CampusOrder>();
          for (const o of cloudOrders) map.set(o.orderId, o);
          for (const o of prev) {
            if (!map.has(o.orderId)) map.set(o.orderId, o);
          }
          return Array.from(map.values());
        });
      },
      () => {
        // keep local orders visible if offline
      },
    );
    return unsubscribe;
  }, [verifiedUid]);

  useEffect(() => {
    if (!verifiedUid) return;
    let active = true;
    void fetchStudentPreferencesFromFirestore(verifiedUid)
      .then((prefs) => {
        if (!active || !prefs) return;
        setSavedIds((prev) => Array.from(new Set([...prefs.savedIds, ...prev])).slice(0, 100));
        setCartIds((prev) => Array.from(new Set([...prefs.cartIds, ...prev])).slice(0, 50));
      })
      .catch(() => {
        // keep local preferences
      });
    return () => {
      active = false;
    };
  }, [verifiedUid]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartIds));
    } catch {
      // ignore storage errors
    }
  }, [cartIds]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore storage errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore storage errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      if (studentProfile) {
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(studentProfile));
        setStudentName((prev) => prev || studentProfile.fullName);
        setRollNumber((prev) => prev || studentProfile.rollNumber);
        setPhoneNumber((prev) => prev || studentProfile.phoneNumber);
        setPayerUpiNumber((prev) => prev || studentProfile.upiNumber || '');
      } else {
        localStorage.removeItem(STUDENT_STORAGE_KEY);
        setStudentName('');
        setRollNumber('');
        setPhoneNumber('');
        setPayerUpiNumber('');
      }
    } catch {
      // ignore storage errors
    }
  }, [studentProfile]);

  const todayIso = getIsoDateDaysFromNow(0);

  const isGoogleVerified = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isAdminUser = Boolean(
    isGoogleVerified && firebaseUser?.email === ADMIN_EMAIL,
  );
  const canDeleteListing = (item: MarketplaceItem) =>
    !item.ownerUid || isAdminUser || item.ownerUid === firebaseUser?.uid;

  const allItems = useMemo(() => {
    const map = new Map<string, MarketplaceItem>();
    for (const item of cloudListings) {
      if (item.mode === 'Buy' || item.mode === 'Rent') {
        map.set(item.id, item);
      }
    }
    for (const item of customListings) {
      if (item.mode === 'Buy' || item.mode === 'Rent') {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  }, [cloudListings, customListings]);

  const localOnlyListings = useMemo(() => {
    const cloudIds = new Set(cloudListings.map((i) => i.id));
    return customListings.filter(
      (item) =>
        (item.mode === 'Buy' || item.mode === 'Rent') &&
        !item.ownerUid &&
        !cloudIds.has(item.id),
    );
  }, [cloudListings, customListings]);

  const removableItems = useMemo(
    () => allItems.filter(canDeleteListing),
    [allItems, isAdminUser, firebaseUser?.uid],
  );

  const saleCount = useMemo(
    () => allItems.filter((item) => item.mode === 'Buy').length,
    [allItems],
  );

  const rentCount = useMemo(
    () => allItems.filter((item) => item.mode === 'Rent').length,
    [allItems],
  );

  const filtered = useMemo(
    () =>
      sortMarketplaceItems(
        filterMarketplaceItems(
          allItems,
          category,
          listingModeFilter,
          query,
          pickupSpotFilter,
          savedOnly ? savedIds : undefined,
          priceRange,
        ),
        sortBy,
      ),
    [
      allItems,
      category,
      listingModeFilter,
      query,
      pickupSpotFilter,
      savedOnly,
      savedIds,
      priceRange,
      sortBy,
    ],
  );

  const cartItems = useMemo(
    () => allItems.filter((item) => cartIds.includes(item.id)),
    [allItems, cartIds],
  );

  const cartTotal = useMemo(() => calculateCartTotal(cartItems), [cartItems]);
  const cartDepositTotal = useMemo(() => calculateCartDepositTotal(cartItems), [cartItems]);
  const cartPayableTotal = useMemo(() => calculateCartPayableTotal(cartItems), [cartItems]);

  const primarySellerUpi = useMemo(
    () => cartItems.find((item) => item.sellerUpiNumber)?.sellerUpiNumber || CAMPUSMART_UPI_ID,
    [cartItems],
  );

  const earliestSellerDeadline = useMemo(
    () => getEarliestReturnDate(cartItems),
    [cartItems],
  );

  const effectiveMaxReturnDate =
    earliestSellerDeadline && earliestSellerDeadline >= todayIso
      ? earliestSellerDeadline
      : undefined;

  useEffect(() => {
    if (cartItems.length === 0) {
      setReturnByDate('');
      setReturnTime('');
      setReturnNote('');
      return;
    }
    if (effectiveMaxReturnDate) {
      setReturnByDate((prev) => {
        if (!prev || prev > effectiveMaxReturnDate) {
          return effectiveMaxReturnDate;
        }
        return prev;
      });
    }
    const preferredTime =
      cartItems.find((i) => i.returnByDate === effectiveMaxReturnDate && i.returnTime)
        ?.returnTime ||
      cartItems.find((i) => i.returnTime)?.returnTime ||
      '';
    if (preferredTime) {
      setReturnTime((prev) => prev || preferredTime);
    }
  }, [cartItems, effectiveMaxReturnDate]);

  const checkoutReturnPresets = useMemo(() => {
    const base = [
      { label: 'Today', date: getIsoDateDaysFromNow(0) },
      { label: 'Tomorrow', date: getIsoDateDaysFromNow(1) },
      { label: '3 Days', date: getIsoDateDaysFromNow(3) },
      { label: '7 Days', date: getIsoDateDaysFromNow(7) },
    ];
    const seen = new Set<string>();
    const list: { label: string; date: string }[] = [];
    for (const preset of base) {
      if (effectiveMaxReturnDate && preset.date > effectiveMaxReturnDate) continue;
      if (seen.has(preset.date)) continue;
      seen.add(preset.date);
      const isSellerDeadline =
        Boolean(effectiveMaxReturnDate) &&
        preset.date === effectiveMaxReturnDate &&
        preset.label !== 'Today' &&
        preset.label !== 'Tomorrow';
      list.push({ label: isSellerDeadline ? 'Seller Deadline' : preset.label, date: preset.date });
    }
    if (effectiveMaxReturnDate && !seen.has(effectiveMaxReturnDate)) {
      list.push({ label: 'Seller Deadline', date: effectiveMaxReturnDate });
    }
    return list;
  }, [effectiveMaxReturnDate]);

  const checkoutReturnCountdown = getReturnDateCountdown(returnByDate, todayIso);

  const nextReturnOrder = useMemo(() => getNextUpcomingReturnOrder(orders), [orders]);
  const nextReturnCountdown = nextReturnOrder
    ? getReturnDateCountdown(nextReturnOrder.returnByDate, todayIso)
    : null;

  const savedInCatalogCount = useMemo(
    () => allItems.filter((item) => savedIds.includes(item.id)).length,
    [allItems, savedIds],
  );

  const toggleCart = (id: string) => {
    const adding = !cartIds.includes(id);
    const nextCartIds = cartIds.includes(id)
      ? cartIds.filter((item) => item !== id)
      : [...cartIds, id];
    setCartIds(nextCartIds);
    if (verifiedUid) {
      void saveStudentPreferencesToFirestore(verifiedUid, savedIds, nextCartIds).catch(() => {});
    }
    if (adding) {
      const target = allItems.find((item) => item.id === id);
      if (target) {
        onNotify?.({
          category: 'Marketplace',
          severity: 'info',
          title: `Added to Cart · ${target.title}`,
          message: `${formatListingPriceLabel(target)}${target.mode === 'Rent' && target.depositInr ? ` + ₹${target.depositInr} deposit` : ''} · Pickup at ${target.pickupSpot}. Open Cart to set return date and confirm.`,
          sectionHref: '#sell',
          meta: getListingModeBadgeLabel(target.mode),
        });
      }
    }
  };

  const toggleSaved = (id: string) => {
    const nextSavedIds = savedIds.includes(id)
      ? savedIds.filter((item) => item !== id)
      : [...savedIds, id];
    setSavedIds(nextSavedIds);
    if (verifiedUid) {
      void saveStudentPreferencesToFirestore(verifiedUid, nextSavedIds, cartIds).catch(() => {});
    }
  };

  const handleToggleOrderPickedUp = (orderId: string) => {
    const current = orders.find((order) => order.orderId === orderId);
    const nextStatus = current?.status === 'Picked Up' ? 'Confirmed' : 'Picked Up';
    setOrders((prev) =>
      prev.map((order) =>
        order.orderId === orderId
          ? {
              ...order,
              status: nextStatus,
              returnedAt: undefined,
            }
          : order,
      ),
    );
    if (verifiedUid) {
      void updateOrderInFirestore(verifiedUid, orderId, {
        status: nextStatus,
        returnedAt: '',
      }).catch(() => {});
    }
    if (current) {
      onNotify?.({
        category: 'Marketplace',
        severity: nextStatus === 'Picked Up' ? 'success' : 'info',
        title:
          nextStatus === 'Picked Up'
            ? `Order #${orderId} Picked Up`
            : `Order #${orderId} Reopened`,
        message: `${current.studentName} (${current.rollNumber}) · ${current.pickupSpot}`,
        sectionHref: '#sell',
        meta: current.paymentMethod,
      });
    }
  };

  const handleToggleOrderReturned = (orderId: string) => {
    const current = orders.find((order) => order.orderId === orderId);
    const nextStatus = current?.status === 'Returned' ? 'Picked Up' : 'Returned';
    const returnedAt = nextStatus === 'Returned' ? new Date().toISOString() : undefined;
    setOrders((prev) =>
      prev.map((order) =>
        order.orderId === orderId
          ? {
              ...order,
              status: nextStatus,
              returnedAt,
            }
          : order,
      ),
    );
    if (verifiedUid) {
      void updateOrderInFirestore(verifiedUid, orderId, {
        status: nextStatus,
        returnedAt: returnedAt ?? '',
      }).catch(() => {});
    }
    if (current) {
      onNotify?.({
        category: 'Marketplace',
        severity: nextStatus === 'Returned' ? 'success' : 'info',
        title:
          nextStatus === 'Returned'
            ? `Order #${orderId} Marked Returned`
            : `Order #${orderId} Reopened as Picked Up`,
        message: `${current.studentName} (${current.rollNumber}) · ${current.pickupSpot}`,
        sectionHref: '#sell',
        meta: nextStatus === 'Returned' ? 'Returned' : current.paymentMethod,
      });
    }
  };

  const handleUpdateOrderReturn = (
    orderId: string,
    next: { returnByDate: string; returnTime?: string; returnNote?: string },
  ): { ok: true } | { ok: false; error: string } => {
    const target = orders.find((order) => order.orderId === orderId);
    if (!target) {
      return { ok: false, error: 'Order not found.' };
    }
    const sellerDeadline = getEarliestReturnDate(target.items);
    const maxDate = sellerDeadline && sellerDeadline >= todayIso ? sellerDeadline : undefined;
    const check = validateReturnDate(next.returnByDate, {
      required: true,
      minDate: todayIso,
      maxDate,
    });
    if (!check.ok || !check.date) {
      return { ok: false, error: check.ok ? 'Select when the item will be returned.' : check.error };
    }
    const cleanTime = next.returnTime?.trim().slice(0, 48) || undefined;
    const cleanNote = next.returnNote?.trim().slice(0, 120) || undefined;
    setOrders((prev) =>
      prev.map((order) =>
        order.orderId === orderId
          ? {
              ...order,
              returnByDate: check.date,
              returnTime: cleanTime,
              returnNote: cleanNote,
            }
          : order,
      ),
    );
    if (verifiedUid) {
      void updateOrderInFirestore(verifiedUid, orderId, {
        returnByDate: check.date,
        returnTime: cleanTime ?? '',
        returnNote: cleanNote ?? '',
      }).catch(() => {});
    }
    const updatedLabel = formatReturnDateLabel(check.date, cleanNote, cleanTime);
    onNotify?.({
      category: 'Marketplace',
      severity: 'info',
      title: `Return Date Updated · #${orderId}`,
      message: `Scheduled return: ${updatedLabel} · ${target.pickupSpot}`,
      sectionHref: '#sell',
      meta: 'Rescheduled',
    });
    return { ok: true };
  };

  const handleDownloadOrderReceipt = (order: CampusOrder) => {
    const canvas = document.createElement('canvas');
    canvas.width = 860;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 860, 460);

    ctx.fillStyle = '#064E3B';
    ctx.fillRect(0, 0, 860, 112);

    ctx.fillStyle = '#10B981';
    ctx.fillRect(0, 112, 860, 5);

    ctx.fillStyle = '#A7F3D0';
    ctx.font = '600 15px sans-serif';
    ctx.fillText('CAMPUSMART · VEMU ORDER RECEIPT', 36, 44);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`ORDER #${order.orderId}`, 36, 84);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`${order.studentName} (${order.rollNumber})`, 36, 162);

    ctx.fillStyle = '#475569';
    ctx.font = '600 17px sans-serif';
    ctx.fillText(`Pickup Block: ${order.pickupSpot}`, 36, 200);
    ctx.fillText(`Time Slot: ${order.timeSlot}`, 36, 232);
    ctx.fillText(
      `Items (${order.items.length}): ${order.items.map((i) => i.title).join(', ').slice(0, 58)}`,
      36,
      266,
    );
    const returnLabel = formatReturnDateLabel(order.returnByDate, order.returnNote, order.returnTime);
    if (returnLabel) {
      ctx.fillStyle = '#92400E';
      ctx.fillText(`Return By: ${returnLabel.slice(0, 62)}`, 36, 298);
    }

    ctx.fillStyle = '#047857';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`TOTAL: ₹${order.totalInr} · ${order.paymentMethod.toUpperCase()}`, 36, 336);

    if (order.pickupPin) {
      ctx.fillStyle = '#ECFDF5';
      ctx.fillRect(36, 358, 300, 62);
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 358, 300, 62);
      ctx.fillStyle = '#064E3B';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(`PICKUP PIN: ${order.pickupPin}`, 54, 397);
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '600 15px monospace';
    ctx.fillText(`STATUS: ${order.status.toUpperCase()}`, 560, 397);

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `CampusMart-Order-${order.orderId}.png`;
    link.click();
  };

  const handleSyncLocalListingsToCloud = async () => {
    if (!isGoogleVerified || !firebaseUser || localOnlyListings.length === 0) return;
    setSyncingLocal(true);
    setSyncNotice(null);
    let syncedCount = 0;
    try {
      const updatedIds = new Set<string>();
      for (const item of localOnlyListings) {
        await saveListingToFirestore(firebaseUser.uid, item);
        updatedIds.add(item.id);
        syncedCount += 1;
      }
      setCustomListings((prev) =>
        prev.map((item) =>
          updatedIds.has(item.id) ? { ...item, ownerUid: firebaseUser.uid } : item,
        ),
      );
      setSyncNotice(
        `Synced ${syncedCount} item${syncedCount === 1 ? '' : 's'} to all devices.`,
      );
    } catch {
      setSyncNotice('Could not sync local items right now. Please try again.');
    } finally {
      setSyncingLocal(false);
    }
  };

  const handlePublishListing = (item: MarketplaceItem) => {
    const taggedItem: MarketplaceItem =
      isGoogleVerified && firebaseUser ? { ...item, ownerUid: firebaseUser.uid } : item;
    setCustomListings((prev) => [taggedItem, ...prev]);
    setCategory('All');
    setListingModeFilter('All');
    setPickupSpotFilter('All');
    setPriceRange('all');
    setSortBy('newest');
    setSavedOnly(false);
    setQuery('');
    setActivePanel('none');
    setSyncNotice(null);
    const returnLabel = formatReturnDateLabel(item.returnByDate, item.returnNote, item.returnTime);
    const priceLabel = formatListingPriceLabel(item);
    const modePhrase = item.mode === 'Rent' ? 'for rent' : 'for sale';
    const depositPhrase =
      item.mode === 'Rent' && item.depositInr ? ` (+ ₹${item.depositInr} refundable deposit)` : '';
    const syncSuffix = isGoogleVerified
      ? ' · Synced to all devices.'
      : ' · Saved on this device only — sign in with Google to show on other devices.';
    setPublishedBanner(
      `Listed "${item.title}" ${modePhrase} at ${priceLabel}${depositPhrase} · Pickup: ${item.pickupSpot}${returnLabel ? ` · Return by ${returnLabel}` : ''}${syncSuffix}`,
    );
    if (isGoogleVerified && firebaseUser) {
      void saveListingToFirestore(firebaseUser.uid, taggedItem).catch(() => {
        setSyncNotice('Saved on this device, but cloud sync failed. Check your connection and retry.');
      });
    }
    onNotify?.({
      category: 'Marketplace',
      severity: 'success',
      title: `${item.mode === 'Rent' ? 'Rental Listed' : 'Item Listed'} · ${item.title}`,
      message: `${priceLabel}${depositPhrase} · Pickup: ${item.pickupSpot}${returnLabel ? ` · Return by: ${returnLabel}` : ''}`,
      sectionHref: '#sell',
      meta: getListingModeBadgeLabel(item.mode),
      sourceId: `listing:${item.id}`,
    });
  };

  const handleRemoveListing = (id: string) => {
    const target = allItems.find((item) => item.id === id);
    if (target && !canDeleteListing(target)) return;
    setCustomListings((prev) => prev.filter((item) => item.id !== id));
    setCloudListings((prev) => prev.filter((item) => item.id !== id));
    setCartIds((prev) => prev.filter((cartId) => cartId !== id));
    setSavedIds((prev) => prev.filter((savedId) => savedId !== id));
    if (target?.ownerUid && isGoogleVerified) {
      void deleteListingFromFirestore(id).catch(() => {
        // ignore delete error if already removed
      });
    }
  };

  const handleRemoveAllListings = () => {
    const toDeleteCloud = removableItems.filter((item) => Boolean(item.ownerUid));
    const toRemoveIds = new Set(removableItems.map((item) => item.id));
    setCustomListings((prev) => prev.filter((item) => !toRemoveIds.has(item.id)));
    setCloudListings((prev) => prev.filter((item) => !toRemoveIds.has(item.id)));
    setCartIds((prev) => prev.filter((id) => !toRemoveIds.has(id)));
    setSavedIds((prev) => prev.filter((id) => !toRemoveIds.has(id)));
    setSavedOnly(false);
    setPublishedBanner(null);
    if (isGoogleVerified) {
      for (const item of toDeleteCloud) {
        void deleteListingFromFirestore(item.id).catch(() => {
          // ignore
        });
      }
    }
  };

  const handleSaveProfile = (profile: StudentRegistration) => {
    setStudentProfile(profile);
    setStudentName(profile.fullName);
    setRollNumber(profile.rollNumber);
    setPhoneNumber(profile.phoneNumber);
    setPayerUpiNumber(profile.upiNumber ?? '');
    onNotify?.({
      category: 'Account',
      severity: 'success',
      title: profile.upiNumber
        ? `Student ID & UPI Verified · ${profile.rollNumber}`
        : `Student Registration Verified · ${profile.rollNumber}`,
      message: profile.upiNumber
        ? `${profile.fullName} (${profile.department} · ${profile.yearOfStudy}) synced for SMS & UPI alerts.`
        : `${profile.fullName} (${profile.department} · ${profile.yearOfStudy}) synced for SMS alerts.`,
      sectionHref: '#sell',
      meta: profile.upiNumber ? `UPI ${profile.upiNumber}` : 'ID Verified',
    });
  };

  const handleClearProfile = () => {
    setStudentProfile(null);
    setStudentName('');
    setRollNumber('');
    setPhoneNumber('');
    setPayerUpiNumber('');
  };

  const handlePlaceOrder = (e: FormEvent) => {
    e.preventDefault();

    const result = validateAndCreateOrder({
      studentName,
      rollNumber,
      phoneNumber,
      payerUpiNumber,
      paymentMethod,
      pickupSpot,
      timeSlot,
      returnByDate,
      returnTime: returnTime || undefined,
      returnNote,
      requireReturnDate: true,
      minReturnDate: todayIso,
      items: cartItems,
    });

    if (!result.ok) {
      setOrderError(result.error);
      return;
    }

    setOrderError(null);
    setOrders((prev) => [result.order, ...prev]);
    setCartIds([]);
    if (verifiedUid) {
      void saveOrderToFirestore(verifiedUid, result.order).catch(() => {});
      void saveStudentPreferencesToFirestore(verifiedUid, savedIds, []).catch(() => {});
    }
    setReturnByDate('');
    setReturnTime('');
    setReturnNote('');
    setLatestOrderId(result.order.orderId);
    setActivePanel('orders');
    const returnLabel = formatReturnDateLabel(
      result.order.returnByDate,
      result.order.returnNote,
      result.order.returnTime,
    );
    onNotify?.({
      category: 'Marketplace',
      severity: 'success',
      title: `Order #${result.order.orderId} Confirmed`,
      message: `₹${result.order.totalInr} · ${result.order.paymentMethod}${returnLabel ? ` · Return by: ${returnLabel}` : ''} · Pickup: ${result.order.pickupSpot}`,
      sectionHref: '#sell',
      meta: result.order.pickupPin ? `PIN ${result.order.pickupPin}` : undefined,
      sourceId: `order:${result.order.orderId}`,
    });
  };

  return (
    <section id="sell" className="py-12 border-t border-slate-200 scroll-mt-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-emerald-700">
            01. VEMU Student Sell &amp; Rent Board
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Buy, Sell &amp; Rent Campus Essentials
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 lg:justify-end">
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'register' ? 'none' : 'register')}
            aria-expanded={activePanel === 'register'}
            data-testid="register-toggle-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activePanel === 'register'
                ? 'bg-emerald-950 text-white border-emerald-950'
                : studentProfile
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:border-emerald-500'
                  : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-600'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>{studentProfile ? `Student: ${studentProfile.rollNumber}` : 'Register'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'idcard' ? 'none' : 'idcard')}
            aria-expanded={activePanel === 'idcard'}
            data-testid="idcard-toggle-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activePanel === 'idcard'
                ? 'bg-emerald-950 text-white border-emerald-950'
                : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-600'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>ID Card</span>
          </button>

          <button
            type="button"
            onClick={() => openListingPanel('Buy')}
            aria-expanded={activePanel === 'sell' && localSellPrefill?.mode !== 'Rent'}
            data-testid="sell-toggle-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activePanel === 'sell' && localSellPrefill?.mode !== 'Rent'
                ? 'bg-emerald-950 text-white border-emerald-950'
                : 'bg-white text-emerald-800 border-emerald-300 hover:border-emerald-600'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Sell an Item</span>
          </button>

          <button
            type="button"
            onClick={() => openListingPanel('Rent')}
            aria-expanded={activePanel === 'sell' && localSellPrefill?.mode === 'Rent'}
            data-testid="rent-toggle-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activePanel === 'sell' && localSellPrefill?.mode === 'Rent'
                ? 'bg-sky-900 text-white border-sky-900'
                : 'bg-sky-50 text-sky-800 border-sky-300 hover:border-sky-500'
            }`}
          >
            <CalendarClock className="w-4 h-4" />
            <span>Rent Out</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'checkout' ? 'none' : 'checkout')}
            aria-expanded={activePanel === 'checkout'}
            data-testid="cart-toggle-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              activePanel === 'checkout'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>
              Cart ({cartItems.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'orders' ? 'none' : 'orders')}
            aria-expanded={activePanel === 'orders'}
            data-testid="order-history-toggle-btn"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              activePanel === 'orders'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-600'
            }`}
          >
            <Clock className="w-4 h-4 text-emerald-600" />
            <span>Orders ({orders.length + allItems.length})</span>
          </button>
        </div>
      </div>

      {publishedBanner && (
        <div
          data-testid="listing-published-banner"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {publishedBanner}
          </span>
          <div className="flex items-center gap-2">
            {!isGoogleVerified && onRequestGoogleSignIn && (
              <button
                type="button"
                onClick={onRequestGoogleSignIn}
                data-testid="listing-sync-signin-btn"
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sign in with Google
              </button>
            )}
            <button
              type="button"
              onClick={() => setPublishedBanner(null)}
              aria-label="Dismiss listing confirmation"
              className="p-1 rounded-md text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {localOnlyListings.length > 0 && !publishedBanner && (
        <div
          data-testid="listings-local-only-notice"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs font-medium text-amber-900"
        >
          <span>
            {localOnlyListings.length} item{localOnlyListings.length === 1 ? ' is' : 's are'} saved on this device only and won&apos;t show on other devices until synced.
          </span>
          {isGoogleVerified ? (
            <button
              type="button"
              disabled={syncingLocal}
              onClick={() => void handleSyncLocalListingsToCloud()}
              data-testid="sync-local-listings-btn"
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {syncingLocal ? 'Syncing...' : `Sync ${localOnlyListings.length} to All Devices`}
            </button>
          ) : (
            onRequestGoogleSignIn && (
              <button
                type="button"
                onClick={onRequestGoogleSignIn}
                data-testid="sync-local-listings-signin-btn"
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sign in with Google to Sync
              </button>
            )
          )}
        </div>
      )}

      {syncNotice && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl bg-sky-50 border border-sky-200 px-4 py-2.5 text-xs font-medium text-sky-900">
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            aria-label="Dismiss sync notice"
            className="p-1 rounded-md text-sky-700 hover:bg-sky-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {nextReturnOrder && nextReturnCountdown && (() => {
        const isOverdue = nextReturnCountdown.status === 'overdue';
        const isUrgent =
          nextReturnCountdown.status === 'today' || nextReturnCountdown.status === 'tomorrow';
        const bannerTitle = isOverdue
          ? 'Return Overdue'
          : nextReturnCountdown.status === 'today'
            ? 'Item Return Due Today'
            : nextReturnCountdown.status === 'tomorrow'
              ? 'Item Return Due Tomorrow'
              : 'Next Item Return Scheduled';
        const itemSummary = nextReturnOrder.items.map((i) => i.title).join(', ');
        const formattedReturn = formatReturnDateLabel(
          nextReturnOrder.returnByDate,
          nextReturnOrder.returnNote,
          nextReturnOrder.returnTime,
        );
        return (
          <div
            data-testid="next-return-reminder-banner"
            className={`mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              isOverdue
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : isUrgent
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-white border-amber-200 text-slate-900'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {isOverdue ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <CalendarClock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold text-xs">{bannerTitle}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                      isOverdue
                        ? 'bg-rose-200/80 text-rose-950'
                        : isUrgent
                          ? 'bg-amber-200/80 text-amber-950'
                          : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {nextReturnCountdown.label}
                  </span>
                  <span className="font-mono text-[11px] opacity-75">
                    #{nextReturnOrder.orderId}
                  </span>
                </div>
                <p className="mt-0.5 leading-snug break-words opacity-90">
                  <span className="font-semibold">{itemSummary}</span> · Return by {formattedReturn}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 pl-6 sm:pl-0">
              <button
                type="button"
                onClick={() => setActivePanel('orders')}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isOverdue
                    ? 'bg-white border-rose-300 text-rose-800 hover:bg-rose-100'
                    : 'bg-white border-slate-300 text-slate-800 hover:border-emerald-600'
                }`}
              >
                View in Orders
              </button>
              <button
                type="button"
                data-testid="banner-mark-returned-btn"
                onClick={() => handleToggleOrderReturned(nextReturnOrder.orderId)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isOverdue
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Mark Returned</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* Sell Item Panel */}
      {activePanel === 'sell' && (
        <SellItemPanel
          profile={studentProfile}
          prefill={localSellPrefill}
          onPublish={handlePublishListing}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* VEMU Student Registration & Payment UPI Panel */}
      {activePanel === 'register' && (
        <StudentRegistrationPanel
          profile={studentProfile}
          onSave={handleSaveProfile}
          onClear={handleClearProfile}
          onOpenIdCard={() => setActivePanel('idcard')}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* VEMU Digital Student ID Card Panel */}
      {activePanel === 'idcard' && (
        <StudentIdCardPanel
          profile={studentProfile}
          onSave={handleSaveProfile}
          onClear={handleClearProfile}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Order Checkout & Return Date Panel */}
      {activePanel === 'checkout' && (
        <div
          data-testid="checkout-panel"
          className="mb-8 bg-white border border-emerald-300 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="font-display font-bold text-lg text-slate-900">
                Confirm Order &amp; Return Date
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {cartItems.length > 0
                  ? `Pay ₹${cartPayableTotal}${cartDepositTotal > 0 ? ` (incl. ₹${cartDepositTotal} refundable deposit)` : ''} directly via UPI QR Code or Cash on Pickup at your VEMU block.`
                  : 'Add an item listed for sale or rent to set your return date and confirm campus pickup.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close checkout panel"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {cartItems.length === 0 ? (
            <div className="py-8 text-center">
              <p className="font-display font-semibold text-slate-900">Your cart is empty</p>
              <p className="text-sm text-slate-600 mt-1">
                Select Add to Cart on any listed item below to confirm your pickup and return date.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6">
              {/* Left: Selected Items & UPI QR */}
              <div className="space-y-4">
                <h4 className="font-display font-semibold text-sm text-slate-900">
                  Selected Items ({cartItems.length})
                </h4>
                <div className="space-y-3">
                  {cartItems.map((item) => {
                    const itemReturnLabel = formatReturnDateLabel(
                      item.returnByDate,
                      item.returnNote,
                      item.returnTime,
                    );
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200"
                      >
                        <div className="min-w-0">
                          <p className="font-display font-semibold text-sm text-slate-900 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {getListingModeBadgeLabel(item.mode)} ·{' '}
                            {item.mode === 'Rent' ? 'Owner' : 'Seller'}: {item.seller} (
                            {item.department})
                          </p>
                          {item.mode === 'Rent' && item.depositInr && item.depositInr > 0 && (
                            <p className="text-[11px] text-sky-700 mt-0.5 font-medium">
                              + ₹{item.depositInr} refundable security deposit
                            </p>
                          )}
                          {itemReturnLabel && (
                            <p className="text-xs text-amber-800 mt-1 inline-flex items-center gap-1">
                              <CalendarClock className="w-3 h-3 shrink-0" />
                              <span className="truncate">Return by: {itemReturnLabel}</span>
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`font-display font-bold text-sm tabular-nums whitespace-nowrap ${
                              item.mode === 'Rent' ? 'text-sky-700' : 'text-emerald-700'
                            }`}
                          >
                            {formatListingPriceLabel(item)}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleCart(item.id)}
                            aria-label={`Remove ${item.title} from cart`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-1.5">
                  {cartDepositTotal > 0 && (
                    <>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>Items Subtotal</span>
                        <span className="font-mono tabular-nums">₹{cartTotal}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-sky-700 font-medium">
                        <span>Refundable Security Deposit</span>
                        <span className="font-mono tabular-nums">₹{cartDepositTotal}</span>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-medium text-slate-700">Total Payable</span>
                    <span
                      data-testid="checkout-payable-total"
                      className="font-display font-bold text-lg text-emerald-800 tabular-nums"
                    >
                      ₹{cartPayableTotal}
                    </span>
                  </div>
                </div>

                {paymentMethod === 'UPI QR Code' && (
                  <PaymentQrCode
                    amountInr={cartPayableTotal}
                    orderNote={`CampusMart VEMU - ${cartItems.map((i) => i.title).join(', ').slice(0, 40)}`}
                    upiId={primarySellerUpi}
                  />
                )}
              </div>

              {/* Right: Student Checkout & Return Date Form */}
              <form noValidate onSubmit={handlePlaceOrder} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="order-student-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Student Name
                    </label>
                    <input
                      id="order-student-name"
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Enter student name"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="order-roll-number"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      VEMU Roll Number
                    </label>
                    <input
                      id="order-roll-number"
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="Enter VEMU roll number"
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="order-phone-number"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Phone Number (for SMS Alerts)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="order-phone-number"
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="Enter 10-digit phone number"
                        className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="order-upi-number"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Your UPI ID (Optional)
                    </label>
                    <div className="relative">
                      <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="order-upi-number"
                        type="text"
                        value={payerUpiNumber}
                        onChange={(e) => setPayerUpiNumber(e.target.value)}
                        placeholder="Optional (e.g. name@ybl)"
                        className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="order-pickup-spot"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Campus Pickup Point
                    </label>
                    <select
                      id="order-pickup-spot"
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
                  <div>
                    <label
                      htmlFor="order-time-slot"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Pickup Time Slot
                    </label>
                    <select
                      id="order-time-slot"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      {PICKUP_TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Highlighted Return Date Section */}
                <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <CalendarClock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-amber-950">
                        When Will You Return the Item?
                      </p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        {effectiveMaxReturnDate
                          ? `Seller deadline: return on or before ${formatReturnDateLabel(effectiveMaxReturnDate)}.`
                          : 'Pick the date you will return this item to the seller on campus.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {checkoutReturnPresets.map((preset) => {
                      const isActive = returnByDate === preset.date;
                      return (
                        <button
                          key={preset.date}
                          type="button"
                          onClick={() => {
                            setReturnByDate(preset.date);
                            setOrderError(null);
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="order-return-date"
                        className="block text-xs font-semibold text-amber-950 mb-1"
                      >
                        Return By Date *
                      </label>
                      <input
                        id="order-return-date"
                        data-testid="order-return-date-input"
                        type="date"
                        required
                        min={todayIso}
                        max={effectiveMaxReturnDate}
                        value={returnByDate}
                        onChange={(e) => {
                          setReturnByDate(e.target.value);
                          setOrderError(null);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="order-return-time"
                        className="block text-xs font-semibold text-amber-950 mb-1"
                      >
                        Return Time (Optional)
                      </label>
                      <select
                        id="order-return-time"
                        data-testid="order-return-time-select"
                        value={returnTime}
                        onChange={(e) => setReturnTime(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                      >
                        <option value="">Any time</option>
                        {RETURN_TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="order-return-note"
                      className="block text-xs font-semibold text-amber-950 mb-1"
                    >
                      Return Note (Optional)
                    </label>
                    <input
                      id="order-return-note"
                      data-testid="order-return-note-input"
                      type="text"
                      maxLength={120}
                      value={returnNote}
                      onChange={(e) => setReturnNote(e.target.value)}
                      placeholder="e.g. At CSE Block 4 after lab exam"
                      className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>

                  {returnByDate && checkoutReturnCountdown && (
                    <p
                      data-testid="order-return-preview"
                      className="text-xs text-amber-950 bg-white/85 border border-amber-200 rounded-lg px-3 py-1.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        <span className="font-semibold">Scheduled return:</span>{' '}
                        {formatReturnDateLabel(returnByDate, returnNote, returnTime)}
                      </span>
                      <span
                        className={`font-semibold px-1.5 py-0.5 rounded text-[11px] ${
                          checkoutReturnCountdown.status === 'overdue'
                            ? 'bg-rose-100 text-rose-800'
                            : checkoutReturnCountdown.status === 'today' ||
                                checkoutReturnCountdown.status === 'tomorrow'
                              ? 'bg-amber-200/80 text-amber-950'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {checkoutReturnCountdown.label}
                      </span>
                    </p>
                  )}
                </div>

                {/* Payment Method */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Payment Method
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="order-method-upi-qr-code"
                      onClick={() => setPaymentMethod('UPI QR Code')}
                      aria-pressed={paymentMethod === 'UPI QR Code'}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'UPI QR Code'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      UPI QR Code
                    </button>
                    <button
                      type="button"
                      data-testid="order-method-cash-on-pickup"
                      onClick={() => setPaymentMethod('Cash on Pickup')}
                      aria-pressed={paymentMethod === 'Cash on Pickup'}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'Cash on Pickup'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      Cash on Pickup
                    </button>
                  </div>
                </div>

                {orderError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                  >
                    {orderError}
                  </p>
                )}

                <button
                  type="submit"
                  data-testid="checkout-submit-btn"
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-display font-semibold text-sm transition-colors cursor-pointer tabular-nums"
                >
                  Confirm Order · ₹{cartPayableTotal}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Order History & My Sales Panel */}
      {activePanel === 'orders' && (
        <OrderHistoryPanel
          orders={orders}
          customListings={allItems}
          studentProfile={studentProfile}
          latestOrderId={latestOrderId}
          onToggleOrderPickedUp={handleToggleOrderPickedUp}
          onToggleOrderReturned={handleToggleOrderReturned}
          onUpdateOrderReturn={handleUpdateOrderReturn}
          onDownloadReceipt={handleDownloadOrderReceipt}
          onRemoveListing={handleRemoveListing}
          onOpenSellPanel={() => openListingPanel('Buy')}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Search, Price, Block, Sort & Category Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 mb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="sell-search" className="sr-only">
              Search items for sale or rent
            </label>
            <input
              id="sell-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search books, drafters, calculators, rent, or return note..."
              className="w-full pl-9 pr-4 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
            <button
              type="button"
              onClick={() => setSavedOnly((prev) => !prev)}
              aria-pressed={savedOnly}
              data-testid="saved-filter-btn"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                savedOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-500'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({savedInCatalogCount})</span>
            </button>

            <label htmlFor="sell-price-filter" className="sr-only">
              Filter by price range
            </label>
            <select
              id="sell-price-filter"
              data-testid="sell-price-filter"
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value as PriceRangeFilter)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="all">All Prices</option>
              <option value="20-40">₹20–₹40</option>
              <option value="41-70">₹41–₹70</option>
              <option value="71-100">₹71–₹100</option>
            </select>

            <label htmlFor="sell-pickup-filter" className="sr-only">
              Filter by VEMU pickup point
            </label>
            <select
              id="sell-pickup-filter"
              data-testid="marketplace-pickup-filter"
              value={pickupSpotFilter}
              onChange={(e) => setPickupSpotFilter(e.target.value)}
              className="max-w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="All">All VEMU Blocks</option>
              {CAMPUS_PICKUP_SPOTS.map((spot) => (
                <option key={spot} value={spot}>
                  {spot}
                </option>
              ))}
            </select>

            <label htmlFor="sell-sort-filter" className="sr-only">
              Sort items
            </label>
            <select
              id="sell-sort-filter"
              data-testid="sell-sort-filter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as MarketplaceSortOption)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="newest">Newest</option>
              <option value="return-asc">Return: Soonest</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
            </select>
          </div>
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by listing type"
          >
            {(
              [
                { value: 'All', label: `All (${allItems.length})`, testId: 'mode-filter-all' },
                { value: 'Buy', label: `For Sale (${saleCount})`, testId: 'mode-filter-buy' },
                { value: 'Rent', label: `For Rent (${rentCount})`, testId: 'mode-filter-rent' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                data-testid={opt.testId}
                aria-pressed={listingModeFilter === opt.value}
                onClick={() => setListingModeFilter(opt.value)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  listingModeFilter === opt.value
                    ? opt.value === 'Rent'
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-900 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-emerald-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by item category"
          >
            {MARKETPLACE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  category === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-emerald-500'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {allItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-xs text-slate-600">
          <span className="font-medium">
            Showing {filtered.length} of {allItems.length} item{allItems.length === 1 ? '' : 's'} for sale or rent
          </span>
          {removableItems.length > 0 && (
            <button
              type="button"
              onClick={handleRemoveAllListings}
              data-testid="remove-all-listings-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove All Items</span>
            </button>
          )}
        </div>
      )}

      {allItems.length === 0 ? (
        <div
          data-testid="empty-marketplace-state"
          className="bg-white border border-dashed border-slate-300 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div>
            <p className="font-display font-bold text-base text-slate-900">
              No items listed for sale or rent right now
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Sell or rent out textbooks, lab aprons, drafters, or calculators for ₹20–₹100 with a
              clear return date for fellow VEMU students.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openListingPanel('Buy')}
              data-testid="empty-sell-item-btn"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Sell an Item</span>
            </button>
            <button
              type="button"
              onClick={() => openListingPanel('Rent')}
              data-testid="empty-rent-item-btn"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarClock className="w-4 h-4" />
              <span>Rent Out</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="font-display font-semibold text-slate-900">
            No matching items found
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Try clearing your search query, listing type, price range, or switching to All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setListingModeFilter('All');
              setPickupSpotFilter('All');
              setPriceRange('all');
              setSortBy('newest');
              setSavedOnly(false);
              setQuery('');
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const inCart = cartIds.includes(item.id);
            const isSaved = savedIds.includes(item.id);
            const returnLabel = formatReturnDateLabel(
              item.returnByDate,
              item.returnNote,
              item.returnTime,
            );
            const returnCountdown = getReturnDateCountdown(item.returnByDate, todayIso);
            return (
              <article
                key={item.id}
                data-testid="marketplace-card"
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-emerald-400 transition-colors"
              >
                <div>
                  {item.photoDataUrl && (
                    <div className="aspect-[16/10] rounded-lg overflow-hidden bg-slate-100 border border-slate-100 mb-3.5">
                      <img
                        src={item.photoDataUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-emerald-700">{item.category}</span>
                    <div className="flex items-center gap-2">
                      <span
                        data-testid="card-mode-badge"
                        className={`font-semibold ${
                          item.mode === 'Rent'
                            ? 'text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded'
                            : 'text-emerald-700'
                        }`}
                      >
                        {getListingModeBadgeLabel(item.mode)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSaved(item.id)}
                        aria-label={isSaved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
                        aria-pressed={isSaved}
                        data-testid="bookmark-item-btn"
                        className={`p-1 rounded-md transition-colors cursor-pointer ${
                          isSaved
                            ? 'text-emerald-700 bg-emerald-50'
                            : 'text-slate-400 hover:text-emerald-700 hover:bg-slate-50'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-emerald-600' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-display font-bold text-base text-slate-900 mt-2 leading-snug">
                    {item.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-2">
                    <span>{item.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.condition}</span>
                    {item.isUserListing && item.sellerPhone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <a
                          href={buildSmsUri(item.sellerPhone, buildSellerListingSmsMessage(item))}
                          className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>SMS +91 {item.sellerPhone}</span>
                        </a>
                        <span aria-hidden="true">·</span>
                        <a
                          href={buildWhatsAppUri(item.sellerPhone, buildSellerListingSmsMessage(item))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-emerald-800 hover:underline bg-emerald-50 px-2 py-0.5 rounded"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-600" />
                          <span>WhatsApp</span>
                        </a>
                        <span aria-hidden="true">·</span>
                        <a
                          href={buildTelUri(item.sellerPhone)}
                          className="inline-flex items-center gap-1 font-mono text-sky-700 hover:underline bg-sky-50 px-2 py-0.5 rounded"
                        >
                          <Phone className="w-3 h-3 text-sky-600" />
                          <span>Call</span>
                        </a>
                      </>
                    )}
                  </div>

                  {returnLabel && (
                    <div
                      className={`mt-3 flex items-start justify-between gap-2 text-xs rounded-lg px-3 py-2 leading-snug border ${
                        returnCountdown?.status === 'overdue'
                          ? 'text-rose-950 bg-rose-50 border-rose-200'
                          : 'text-amber-900 bg-amber-50 border-amber-200'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <CalendarClock
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            returnCountdown?.status === 'overdue'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                          }`}
                        />
                        <span className="break-words">
                          <strong className="font-semibold">Return by:</strong> {returnLabel}
                        </span>
                      </div>
                      {returnCountdown && (
                        <span
                          data-testid="card-return-countdown"
                          className={`shrink-0 px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                            returnCountdown.status === 'overdue'
                              ? 'bg-rose-200/80 text-rose-950'
                              : returnCountdown.status === 'today' ||
                                  returnCountdown.status === 'tomorrow'
                                ? 'bg-amber-200/80 text-amber-950'
                                : 'bg-white text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {returnCountdown.label}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`font-display font-bold text-base tabular-nums ${
                          item.mode === 'Rent' ? 'text-sky-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatListingPriceLabel(item)}
                      </p>
                      {item.mode === 'Rent' && item.depositInr && item.depositInr > 0 && (
                        <p className="text-[11px] text-sky-700 font-medium">
                          + ₹{item.depositInr} refundable deposit
                        </p>
                      )}
                      <p className="text-xs text-slate-500 truncate">
                        Pickup: {item.pickupSpot}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleCart(item.id)}
                        data-testid="add-to-cart-btn"
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          inCart
                            ? item.mode === 'Rent'
                              ? 'bg-sky-50 text-sky-800 border border-sky-300'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                            : item.mode === 'Rent'
                              ? 'bg-sky-600 text-white hover:bg-sky-500'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500'
                        }`}
                      >
                        {inCart ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>In Cart</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>{item.mode === 'Rent' ? 'Rent Item' : 'Add to Cart'}</span>
                          </>
                        )}
                      </button>
                      {inCart && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivePanel('checkout');
                            document.getElementById('sell')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Checkout
                        </button>
                      )}
                      {item.isUserListing && canDeleteListing(item) && (
                        <button
                          type="button"
                          onClick={() => handleRemoveListing(item.id)}
                          aria-label={`Remove ${item.title} listing`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

