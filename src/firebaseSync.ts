import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  sanitizeFirestoreId,
} from './firebase';
import {
  CampusOrder,
  EventPassPaymentMethod,
  EventStudentPass,
  ItemRequestPost,
  LostFoundKind,
  LostFoundPost,
  MARKETPLACE_CATEGORIES,
  MarketplaceCategory,
  MarketplaceItem,
  MeetingAuthority,
  MeetingNotification,
  MeetingUrgency,
  PaymentMethod,
  StudyNotePost,
} from './video/timeline';

const VALID_ITEM_CATEGORIES = new Set(
  MARKETPLACE_CATEGORIES.filter((c): c is Exclude<MarketplaceCategory, 'All'> => c !== 'All'),
);
const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function timestampToMillis(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function stripItemForOrderStorage(item: MarketplaceItem): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    id: item.id,
    title: item.title.slice(0, 120),
    category: item.category,
    mode: item.mode === 'Rent' ? 'Rent' : 'Buy',
    priceInr: item.priceInr,
    originalPriceInr: item.originalPriceInr,
    department: item.department.slice(0, 80),
    condition: item.condition.slice(0, 40),
    seller: item.seller.slice(0, 80),
    pickupSpot: item.pickupSpot.slice(0, 100),
  };
  if (item.rentPeriod) clean.rentPeriod = item.rentPeriod;
  if (typeof item.depositInr === 'number') clean.depositInr = item.depositInr;
  if (item.returnByDate) clean.returnByDate = item.returnByDate;
  if (item.returnTime) clean.returnTime = item.returnTime;
  if (item.returnNote) clean.returnNote = item.returnNote;
  if (item.sellerPhone) clean.sellerPhone = item.sellerPhone.slice(0, 15);
  return clean;
}

/* ===========================
   Private Student Orders
   =========================== */

export function subscribeToOrdersFromFirestore(
  userId: string,
  onUpdate: (orders: CampusOrder[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = `students/${userId}/orders`;
  const q = query(collection(db, 'students', userId, 'orders'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { order: CampusOrder; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        if (
          typeof data.orderId !== 'string' ||
          typeof data.studentName !== 'string' ||
          typeof data.rollNumber !== 'string' ||
          typeof data.pickupSpot !== 'string' ||
          typeof data.timeSlot !== 'string' ||
          !Array.isArray(data.items) ||
          typeof data.totalInr !== 'number' ||
          typeof data.status !== 'string'
        ) {
          return;
        }
        const paymentMethod: PaymentMethod =
          data.paymentMethod === 'Cash on Pickup' ? 'Cash on Pickup' : 'UPI QR Code';
        const order: CampusOrder = {
          orderId: data.orderId,
          studentName: data.studentName,
          rollNumber: data.rollNumber,
          phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : '',
          ...(typeof data.payerUpiNumber === 'string' ? { payerUpiNumber: data.payerUpiNumber } : {}),
          paymentMethod,
          pickupSpot: data.pickupSpot,
          timeSlot: data.timeSlot,
          ...(typeof data.returnByDate === 'string' && data.returnByDate.length > 0
            ? { returnByDate: data.returnByDate }
            : {}),
          ...(typeof data.returnTime === 'string' && data.returnTime.length > 0
            ? { returnTime: data.returnTime }
            : {}),
          ...(typeof data.returnNote === 'string' && data.returnNote.length > 0
            ? { returnNote: data.returnNote }
            : {}),
          ...(typeof data.returnedAt === 'string' && data.returnedAt.length > 0
            ? { returnedAt: data.returnedAt }
            : {}),
          items: data.items as MarketplaceItem[],
          ...(typeof data.depositTotalInr === 'number'
            ? { depositTotalInr: data.depositTotalInr }
            : {}),
          totalInr: data.totalInr,
          createdAt:
            typeof data.createdAtIso === 'string' ? data.createdAtIso : new Date().toISOString(),
          ...(typeof data.pickupPin === 'string' ? { pickupPin: data.pickupPin } : {}),
          status: data.status as CampusOrder['status'],
        };
        rows.push({ order, createdMs: timestampToMillis(data.createdAt) });
      });
      rows.sort((a, b) => b.createdMs - a.createdMs);
      onUpdate(rows.map((r) => r.order));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveOrderToFirestore(
  userId: string,
  order: CampusOrder,
): Promise<void> {
  const safeId = sanitizeFirestoreId(order.orderId);
  const path = `students/${userId}/orders/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      orderId: safeId,
      ownerUid: userId,
      studentName: order.studentName.trim().slice(0, 80),
      rollNumber: order.rollNumber.trim().slice(0, 20),
      phoneNumber: order.phoneNumber.trim().slice(0, 15),
      paymentMethod: order.paymentMethod === 'Cash on Pickup' ? 'Cash on Pickup' : 'UPI QR Code',
      pickupSpot: order.pickupSpot.trim().slice(0, 100),
      timeSlot: order.timeSlot.trim().slice(0, 80),
      items: order.items.slice(0, 20).map(stripItemForOrderStorage),
      totalInr: Math.max(0, Math.min(50000, Number(order.totalInr) || 0)),
      status: order.status,
      createdAtIso: (order.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (order.payerUpiNumber) payload.payerUpiNumber = order.payerUpiNumber.trim().slice(0, 80);
    if (order.returnByDate) payload.returnByDate = order.returnByDate.slice(0, 10);
    if (order.returnTime) payload.returnTime = order.returnTime.slice(0, 60);
    if (order.returnNote) payload.returnNote = order.returnNote.slice(0, 160);
    if (order.returnedAt) payload.returnedAt = order.returnedAt.slice(0, 40);
    if (typeof order.depositTotalInr === 'number') {
      payload.depositTotalInr = Math.max(0, Math.min(10000, order.depositTotalInr));
    }
    if (order.pickupPin) payload.pickupPin = order.pickupPin.slice(0, 16);

    await setDoc(doc(db, 'students', userId, 'orders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOrderInFirestore(
  userId: string,
  orderId: string,
  patch: {
    status?: CampusOrder['status'];
    returnByDate?: string;
    returnTime?: string;
    returnNote?: string;
    returnedAt?: string;
  },
): Promise<void> {
  const safeId = sanitizeFirestoreId(orderId);
  const path = `students/${userId}/orders/${safeId}`;
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status) update.status = patch.status;
    if (patch.returnByDate !== undefined) update.returnByDate = patch.returnByDate.slice(0, 10);
    if (patch.returnTime !== undefined) update.returnTime = patch.returnTime.slice(0, 60);
    if (patch.returnNote !== undefined) update.returnNote = patch.returnNote.slice(0, 160);
    if (patch.returnedAt !== undefined) update.returnedAt = patch.returnedAt.slice(0, 40);
    await updateDoc(doc(db, 'students', userId, 'orders', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ===========================
   Private Student Event Passes
   =========================== */

export function subscribeToEventPassesFromFirestore(
  userId: string,
  onUpdate: (passes: EventStudentPass[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = `students/${userId}/eventPasses`;
  const q = query(collection(db, 'students', userId, 'eventPasses'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { pass: EventStudentPass; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        if (
          typeof data.passId !== 'string' ||
          typeof data.eventId !== 'string' ||
          typeof data.eventTitle !== 'string' ||
          typeof data.venue !== 'string' ||
          typeof data.schedule !== 'string' ||
          typeof data.passPriceInr !== 'number' ||
          typeof data.studentName !== 'string' ||
          typeof data.rollNumber !== 'string' ||
          typeof data.department !== 'string' ||
          typeof data.yearOfStudy !== 'string' ||
          typeof data.qrPayload !== 'string'
        ) {
          return;
        }
        const paymentMethod: EventPassPaymentMethod =
          data.paymentMethod === 'Pay at Event Desk' ? 'Pay at Event Desk' : 'UPI QR Code';
        const pass: EventStudentPass = {
          passId: data.passId,
          eventId: data.eventId,
          eventTitle: data.eventTitle,
          venue: data.venue,
          schedule: data.schedule,
          passPriceInr: data.passPriceInr,
          studentName: data.studentName,
          rollNumber: data.rollNumber,
          department: data.department,
          yearOfStudy: data.yearOfStudy,
          phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : '',
          upiNumber: typeof data.upiNumber === 'string' ? data.upiNumber : '',
          paymentMethod,
          issuedAt: typeof data.issuedAt === 'string' ? data.issuedAt : new Date().toISOString(),
          qrPayload: data.qrPayload,
          checkedIn: Boolean(data.checkedIn),
        };
        rows.push({ pass, createdMs: timestampToMillis(data.createdAt) });
      });
      rows.sort((a, b) => b.createdMs - a.createdMs);
      onUpdate(rows.map((r) => r.pass));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveEventPassToFirestore(
  userId: string,
  pass: EventStudentPass,
): Promise<void> {
  const safeId = sanitizeFirestoreId(pass.passId);
  const path = `students/${userId}/eventPasses/${safeId}`;
  try {
    await setDoc(doc(db, 'students', userId, 'eventPasses', safeId), {
      passId: safeId,
      ownerUid: userId,
      eventId: pass.eventId.slice(0, 128),
      eventTitle: pass.eventTitle.trim().slice(0, 120),
      venue: pass.venue.trim().slice(0, 100),
      schedule: pass.schedule.trim().slice(0, 100),
      passPriceInr: Math.max(0, Math.min(10000, Number(pass.passPriceInr) || 0)),
      studentName: pass.studentName.trim().slice(0, 80),
      rollNumber: pass.rollNumber.trim().slice(0, 20),
      department: pass.department.trim().slice(0, 60),
      yearOfStudy: pass.yearOfStudy.trim().slice(0, 30),
      phoneNumber: (pass.phoneNumber ?? '').trim().slice(0, 15),
      upiNumber: (pass.upiNumber ?? '').trim().slice(0, 80),
      paymentMethod:
        pass.paymentMethod === 'Pay at Event Desk' ? 'Pay at Event Desk' : 'UPI QR Code',
      issuedAt: (pass.issuedAt || new Date().toISOString()).slice(0, 40),
      qrPayload: pass.qrPayload.slice(0, 1000),
      checkedIn: Boolean(pass.checkedIn),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateEventPassCheckInFirestore(
  userId: string,
  passId: string,
  checkedIn: boolean,
): Promise<void> {
  const safeId = sanitizeFirestoreId(passId);
  const path = `students/${userId}/eventPasses/${safeId}`;
  try {
    await updateDoc(doc(db, 'students', userId, 'eventPasses', safeId), {
      checkedIn,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEventPassFromFirestore(
  userId: string,
  passId: string,
): Promise<void> {
  const safeId = sanitizeFirestoreId(passId);
  const path = `students/${userId}/eventPasses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'students', userId, 'eventPasses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ===========================
   Private Student Preferences (Saved & Cart)
   =========================== */

export async function fetchStudentPreferencesFromFirestore(
  userId: string,
): Promise<{ savedIds: string[]; cartIds: string[] } | null> {
  const path = `students/${userId}/preferences/saved`;
  try {
    const snap = await getDoc(doc(db, 'students', userId, 'preferences', 'saved'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      savedIds: Array.isArray(data.savedIds)
        ? data.savedIds.filter((v): v is string => typeof v === 'string').slice(0, 100)
        : [],
      cartIds: Array.isArray(data.cartIds)
        ? data.cartIds.filter((v): v is string => typeof v === 'string').slice(0, 50)
        : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStudentPreferencesToFirestore(
  userId: string,
  savedIds: string[],
  cartIds: string[],
): Promise<void> {
  const path = `students/${userId}/preferences/saved`;
  try {
    await setDoc(doc(db, 'students', userId, 'preferences', 'saved'), {
      ownerUid: userId,
      savedIds: savedIds.filter((v) => typeof v === 'string').slice(0, 100),
      cartIds: cartIds.filter((v) => typeof v === 'string').slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ===========================
   Public Community Hub: Item Requests
   =========================== */

export function subscribeToItemRequestsFromFirestore(
  onUpdate: (items: ItemRequestPost[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = 'itemRequests';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { item: ItemRequestPost; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const category = data.category;
        if (
          typeof data.id !== 'string' ||
          typeof data.title !== 'string' ||
          typeof category !== 'string' ||
          !VALID_ITEM_CATEGORIES.has(category as Exclude<MarketplaceCategory, 'All'>) ||
          typeof data.maxBudgetInr !== 'number' ||
          typeof data.pickupSpot !== 'string' ||
          typeof data.requesterName !== 'string' ||
          typeof data.department !== 'string'
        ) {
          return;
        }
        const item: ItemRequestPost = {
          id: data.id,
          title: data.title,
          category: category as Exclude<MarketplaceCategory, 'All'>,
          maxBudgetInr: data.maxBudgetInr,
          pickupSpot: data.pickupSpot,
          ...(typeof data.returnByDate === 'string' && ISO_DATE_PATTERN.test(data.returnByDate)
            ? { returnByDate: data.returnByDate }
            : {}),
          requesterName: data.requesterName,
          requesterPhone: '',
          department: data.department,
          createdAt:
            typeof data.createdAtIso === 'string' ? data.createdAtIso : new Date().toISOString(),
          status: data.status === 'Fulfilled' ? 'Fulfilled' : 'Open',
          ...(typeof data.ownerUid === 'string' ? { ownerUid: data.ownerUid } : {}),
        };
        rows.push({ item, createdMs: timestampToMillis(data.createdAt) });
      });
      rows.sort((a, b) => b.createdMs - a.createdMs);
      onUpdate(rows.map((r) => r.item));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveItemRequestToFirestore(
  ownerUid: string,
  req: ItemRequestPost,
): Promise<void> {
  const safeId = sanitizeFirestoreId(req.id);
  const path = `itemRequests/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      id: safeId,
      title: req.title.trim().slice(0, 120),
      category: VALID_ITEM_CATEGORIES.has(req.category) ? req.category : 'Engineering Books',
      maxBudgetInr: Math.min(100, Math.max(20, Math.round(req.maxBudgetInr))),
      pickupSpot: req.pickupSpot.trim().slice(0, 100),
      requesterName: req.requesterName.trim().slice(0, 80),
      department: req.department.trim().slice(0, 80),
      status: req.status === 'Fulfilled' ? 'Fulfilled' : 'Open',
      isActive: true,
      ownerUid,
      createdAtIso: (req.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (req.returnByDate && ISO_DATE_PATTERN.test(req.returnByDate)) {
      payload.returnByDate = req.returnByDate;
    }
    const batch = writeBatch(db);
    batch.set(doc(db, 'itemRequests', safeId), payload);
    batch.set(doc(db, 'itemRequests', safeId, 'private', 'contact'), {
      ownerUid,
      phone: (req.requesterPhone ?? '').trim().slice(0, 15),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateItemRequestStatusFirestore(
  id: string,
  status: 'Open' | 'Fulfilled',
): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `itemRequests/${safeId}`;
  try {
    await updateDoc(doc(db, 'itemRequests', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteItemRequestFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `itemRequests/${safeId}`;
  try {
    const privateRef = doc(db, 'itemRequests', safeId, 'private', 'contact');
    const privateSnap = await getDoc(privateRef).catch(() => null);
    const batch = writeBatch(db);
    if (privateSnap && privateSnap.exists()) batch.delete(privateRef);
    batch.delete(doc(db, 'itemRequests', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ===========================
   Public Community Hub: Lost & Found
   =========================== */

export function subscribeToLostFoundFromFirestore(
  onUpdate: (items: LostFoundPost[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = 'lostFound';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { item: LostFoundPost; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        if (
          typeof data.id !== 'string' ||
          (data.kind !== 'Lost' && data.kind !== 'Found') ||
          typeof data.itemName !== 'string' ||
          typeof data.locationSpot !== 'string' ||
          typeof data.description !== 'string' ||
          typeof data.reporterName !== 'string'
        ) {
          return;
        }
        const item: LostFoundPost = {
          id: data.id,
          kind: data.kind as LostFoundKind,
          itemName: data.itemName,
          locationSpot: data.locationSpot,
          description: data.description,
          reporterName: data.reporterName,
          reporterPhone: '',
          createdAt:
            typeof data.createdAtIso === 'string' ? data.createdAtIso : new Date().toISOString(),
          resolved: Boolean(data.resolved),
          ...(typeof data.ownerUid === 'string' ? { ownerUid: data.ownerUid } : {}),
        };
        rows.push({ item, createdMs: timestampToMillis(data.createdAt) });
      });
      rows.sort((a, b) => b.createdMs - a.createdMs);
      onUpdate(rows.map((r) => r.item));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveLostFoundToFirestore(
  ownerUid: string,
  post: LostFoundPost,
): Promise<void> {
  const safeId = sanitizeFirestoreId(post.id);
  const path = `lostFound/${safeId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'lostFound', safeId), {
      id: safeId,
      kind: post.kind === 'Found' ? 'Found' : 'Lost',
      itemName: post.itemName.trim().slice(0, 120),
      locationSpot: post.locationSpot.trim().slice(0, 100),
      description: post.description.trim().slice(0, 300),
      reporterName: post.reporterName.trim().slice(0, 80),
      resolved: Boolean(post.resolved),
      isActive: true,
      ownerUid,
      createdAtIso: (post.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'lostFound', safeId, 'private', 'contact'), {
      ownerUid,
      phone: (post.reporterPhone ?? '').trim().slice(0, 15),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateLostFoundResolvedFirestore(
  id: string,
  resolved: boolean,
): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `lostFound/${safeId}`;
  try {
    await updateDoc(doc(db, 'lostFound', safeId), {
      resolved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLostFoundFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `lostFound/${safeId}`;
  try {
    const privateRef = doc(db, 'lostFound', safeId, 'private', 'contact');
    const privateSnap = await getDoc(privateRef).catch(() => null);
    const batch = writeBatch(db);
    if (privateSnap && privateSnap.exists()) batch.delete(privateRef);
    batch.delete(doc(db, 'lostFound', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ===========================
   Public Community Hub: Study Notes
   =========================== */

export function subscribeToStudyNotesFromFirestore(
  onUpdate: (notes: StudyNotePost[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = 'studyNotes';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { item: StudyNotePost; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        if (
          typeof data.id !== 'string' ||
          typeof data.title !== 'string' ||
          typeof data.department !== 'string' ||
          typeof data.yearOfStudy !== 'string' ||
          typeof data.subjectCode !== 'string' ||
          typeof data.summary !== 'string' ||
          typeof data.authorName !== 'string'
        ) {
          return;
        }
        const item: StudyNotePost = {
          id: data.id,
          title: data.title,
          department: data.department,
          yearOfStudy: data.yearOfStudy,
          subjectCode: data.subjectCode,
          summary: data.summary,
          ...(typeof data.resourceUrl === 'string' && data.resourceUrl.length > 0
            ? { resourceUrl: data.resourceUrl }
            : {}),
          authorName: data.authorName,
          createdAt:
            typeof data.createdAtIso === 'string' ? data.createdAtIso : new Date().toISOString(),
          ...(typeof data.ownerUid === 'string' ? { ownerUid: data.ownerUid } : {}),
        };
        rows.push({ item, createdMs: timestampToMillis(data.createdAt) });
      });
      rows.sort((a, b) => b.createdMs - a.createdMs);
      onUpdate(rows.map((r) => r.item));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveStudyNoteToFirestore(
  ownerUid: string,
  note: StudyNotePost,
): Promise<void> {
  const safeId = sanitizeFirestoreId(note.id);
  const path = `studyNotes/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      id: safeId,
      title: note.title.trim().slice(0, 140),
      department: note.department.trim().slice(0, 80),
      yearOfStudy: note.yearOfStudy.trim().slice(0, 40),
      subjectCode: note.subjectCode.trim().slice(0, 30),
      summary: note.summary.trim().slice(0, 400),
      authorName: note.authorName.trim().slice(0, 80),
      isActive: true,
      ownerUid,
      createdAtIso: (note.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (note.resourceUrl && note.resourceUrl.trim().length > 0) {
      payload.resourceUrl = note.resourceUrl.trim().slice(0, 500);
    }
    await setDoc(doc(db, 'studyNotes', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudyNoteFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `studyNotes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'studyNotes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ===========================
   Public Campus Meetings & Circulars (Admin write)
   =========================== */

export function subscribeToMeetingsFromFirestore(
  onUpdate: (meetings: MeetingNotification[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = 'meetings';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { item: MeetingNotification; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        if (
          typeof data.id !== 'string' ||
          typeof data.authority !== 'string' ||
          typeof data.issuerName !== 'string' ||
          typeof data.department !== 'string' ||
          typeof data.targetYears !== 'string' ||
          typeof data.title !== 'string' ||
          typeof data.schedule !== 'string' ||
          typeof data.venue !== 'string' ||
          typeof data.urgency !== 'string' ||
          typeof data.agenda !== 'string'
        ) {
          return;
        }
        const item: MeetingNotification = {
          id: data.id,
          authority: data.authority as MeetingAuthority,
          issuerName: data.issuerName,
          department: data.department,
          targetYears: data.targetYears,
          title: data.title,
          schedule: data.schedule,
          venue: data.venue,
          urgency: data.urgency as MeetingUrgency,
          agenda: data.agenda,
          createdAt:
            typeof data.createdAtIso === 'string' ? data.createdAtIso : new Date().toISOString(),
          ...(typeof data.ownerUid === 'string' ? { ownerUid: data.ownerUid } : {}),
        };
        rows.push({ item, createdMs: timestampToMillis(data.createdAt) });
      });
      rows.sort((a, b) => b.createdMs - a.createdMs);
      onUpdate(rows.map((r) => r.item));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveMeetingToFirestore(
  ownerUid: string,
  mtg: MeetingNotification,
): Promise<void> {
  const safeId = sanitizeFirestoreId(mtg.id);
  const path = `meetings/${safeId}`;
  try {
    await setDoc(doc(db, 'meetings', safeId), {
      id: safeId,
      authority: mtg.authority.trim().slice(0, 60),
      issuerName: mtg.issuerName.trim().slice(0, 80),
      department: mtg.department.trim().slice(0, 80),
      targetYears: mtg.targetYears.trim().slice(0, 60),
      title: mtg.title.trim().slice(0, 140),
      schedule: mtg.schedule.trim().slice(0, 100),
      venue: mtg.venue.trim().slice(0, 100),
      urgency: mtg.urgency.trim().slice(0, 40),
      agenda: mtg.agenda.trim().slice(0, 400),
      isActive: true,
      ownerUid,
      createdAtIso: (mtg.createdAt || new Date().toISOString()).slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMeetingFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `meetings/${safeId}`;
  try {
    await deleteDoc(doc(db, 'meetings', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}





