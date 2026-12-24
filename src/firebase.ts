import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  CAMPUS_STAY_OPTIONS,
  CampusStayOption,
  CollegeEvent,
  EVENT_CATEGORIES,
  EventCategory,
  MARKETPLACE_CATEGORIES,
  MarketplaceCategory,
  MarketplaceItem,
  RENT_PERIOD_OPTIONS,
  RentPeriod,
  StudentRegistration,
} from './video/timeline';

const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(
  app,
  { experimentalForceLongPolling: true },
  firebaseConfig.firestoreDatabaseId,
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `doc-${Date.now()}`;
}

export async function fetchStudentProfileFromFirestore(
  uid: string,
): Promise<StudentRegistration | null> {
  const path = `students/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'students', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (
      typeof data.fullName !== 'string' ||
      typeof data.rollNumber !== 'string' ||
      typeof data.phoneNumber !== 'string' ||
      typeof data.department !== 'string' ||
      typeof data.yearOfStudy !== 'string'
    ) {
      return null;
    }
    const createdAtTs = data.createdAt as { toDate?: () => Date } | undefined;
    const registeredAt =
      createdAtTs && typeof createdAtTs.toDate === 'function'
        ? createdAtTs.toDate().toISOString()
        : new Date().toISOString();
    return {
      fullName: data.fullName,
      rollNumber: data.rollNumber,
      phoneNumber: data.phoneNumber,
      department: data.department,
      yearOfStudy: data.yearOfStudy,
      ...(typeof data.passoutYear === 'string' && /^20[2-3]\d([–-]20[2-3]\d)?$/.test(data.passoutYear)
        ? { passoutYear: data.passoutYear }
        : {}),
      upiNumber: typeof data.upiNumber === 'string' ? data.upiNumber : '',
      ...(typeof data.campusStay === 'string' &&
      (CAMPUS_STAY_OPTIONS as readonly string[]).includes(data.campusStay)
        ? { campusStay: data.campusStay as CampusStayOption }
        : {}),
      smsAlertsEnabled:
        typeof data.smsAlertsEnabled === 'boolean' ? data.smsAlertsEnabled : true,
      registeredAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStudentProfileToFirestore(
  uid: string,
  email: string,
  profile: StudentRegistration,
): Promise<void> {
  const path = `students/${uid}`;
  try {
    const ref = doc(db, 'students', uid);
    const existingSnap = await getDoc(ref);
    const baseFields = {
      email: email.trim().slice(0, 160),
      fullName: profile.fullName.trim().slice(0, 80),
      rollNumber: profile.rollNumber.trim().toUpperCase().slice(0, 20),
      phoneNumber: profile.phoneNumber.trim(),
      department: profile.department.trim().slice(0, 60),
      yearOfStudy: profile.yearOfStudy.trim().slice(0, 30),
      ...(profile.passoutYear && /^20[2-3]\d([–-]20[2-3]\d)?$/.test(profile.passoutYear.trim())
        ? { passoutYear: profile.passoutYear.trim() }
        : {}),
      upiNumber: (profile.upiNumber ?? '').trim().slice(0, 80),
      ...(profile.campusStay ? { campusStay: profile.campusStay.trim().slice(0, 60) } : {}),
      smsAlertsEnabled: profile.smsAlertsEnabled ?? true,
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        uid,
        role: 'student',
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudentProfileFromFirestore(uid: string): Promise<void> {
  const path = `students/${uid}`;
  try {
    await deleteDoc(doc(db, 'students', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const VALID_ITEM_CATEGORIES = new Set(
  MARKETPLACE_CATEGORIES.filter((c): c is Exclude<MarketplaceCategory, 'All'> => c !== 'All'),
);
const VALID_RENT_PERIODS = new Set<RentPeriod>(RENT_PERIOD_OPTIONS.map((o) => o.value));
const VALID_EVENT_CATEGORIES = new Set(
  EVENT_CATEGORIES.filter((c): c is Exclude<EventCategory, 'All'> => c !== 'All'),
);
const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function timestampToMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis?: unknown }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function subscribeToListingsFromFirestore(
  onUpdate: (items: MarketplaceItem[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = 'listings';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { item: MarketplaceItem; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const category = data.category;
        const mode = data.mode;
        if (
          typeof data.id !== 'string' ||
          typeof data.title !== 'string' ||
          typeof category !== 'string' ||
          !VALID_ITEM_CATEGORIES.has(category as Exclude<MarketplaceCategory, 'All'>) ||
          (mode !== 'Buy' && mode !== 'Rent') ||
          typeof data.priceInr !== 'number' ||
          typeof data.originalPriceInr !== 'number' ||
          typeof data.department !== 'string' ||
          typeof data.condition !== 'string' ||
          typeof data.seller !== 'string' ||
          typeof data.pickupSpot !== 'string'
        ) {
          return;
        }
        const item: MarketplaceItem = {
          id: data.id,
          title: data.title,
          category: category as Exclude<MarketplaceCategory, 'All'>,
          mode,
          priceInr: data.priceInr,
          originalPriceInr: data.originalPriceInr,
          department: data.department,
          condition: data.condition,
          seller: data.seller,
          pickupSpot: data.pickupSpot,
          isUserListing: true,
          ...(typeof data.ownerUid === 'string' ? { ownerUid: data.ownerUid } : {}),
          ...(typeof data.rentPeriod === 'string' && VALID_RENT_PERIODS.has(data.rentPeriod as RentPeriod)
            ? { rentPeriod: data.rentPeriod as RentPeriod }
            : {}),
          ...(typeof data.depositInr === 'number' ? { depositInr: data.depositInr } : {}),
          ...(typeof data.returnByDate === 'string' && ISO_DATE_PATTERN.test(data.returnByDate)
            ? { returnByDate: data.returnByDate }
            : {}),
          ...(typeof data.returnTime === 'string' && data.returnTime.length > 0
            ? { returnTime: data.returnTime }
            : {}),
          ...(typeof data.returnNote === 'string' && data.returnNote.length > 0
            ? { returnNote: data.returnNote }
            : {}),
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

export async function saveListingToFirestore(
  ownerUid: string,
  item: MarketplaceItem,
): Promise<void> {
  const safeId = sanitizeFirestoreId(item.id);
  const path = `listings/${safeId}`;
  try {
    const mode: 'Buy' | 'Rent' = item.mode === 'Rent' ? 'Rent' : 'Buy';
    const priceInr = Math.min(100, Math.max(20, Math.round(item.priceInr)));
    const originalPriceInr = Math.min(100000, Math.max(0, Math.round(item.originalPriceInr)));
    const category = VALID_ITEM_CATEGORIES.has(item.category)
      ? item.category
      : 'Engineering Books';

    const payload: Record<string, unknown> = {
      id: safeId,
      title: item.title.trim().slice(0, 120),
      category,
      mode,
      priceInr,
      originalPriceInr,
      department: (item.department.trim() || 'VEMU Student').slice(0, 80),
      condition: (item.condition.trim() || 'Good').slice(0, 40),
      seller: (item.seller.trim() || 'Student').slice(0, 80),
      pickupSpot: (item.pickupSpot.trim() || 'H&S Department Block 1').slice(0, 100),
      isActive: true,
      ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (mode === 'Rent' && item.rentPeriod && VALID_RENT_PERIODS.has(item.rentPeriod)) {
      payload.rentPeriod = item.rentPeriod;
    }
    if (mode === 'Rent' && typeof item.depositInr === 'number' && Number.isFinite(item.depositInr)) {
      payload.depositInr = Math.min(500, Math.max(0, Math.round(item.depositInr)));
    }
    if (item.returnByDate && ISO_DATE_PATTERN.test(item.returnByDate)) {
      payload.returnByDate = item.returnByDate;
    }
    if (item.returnTime && item.returnTime.trim().length > 0) {
      payload.returnTime = item.returnTime.trim().slice(0, 60);
    }
    if (item.returnNote && item.returnNote.trim().length > 0) {
      payload.returnNote = item.returnNote.trim().slice(0, 160);
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'listings', safeId), payload);
    batch.set(doc(db, 'listings', safeId, 'private', 'contact'), {
      ownerUid,
      sellerPhone: (item.sellerPhone ?? '').trim().slice(0, 15),
      sellerUpiNumber: (item.sellerUpiNumber ?? '').trim().slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteListingFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `listings/${safeId}`;
  try {
    const privateRef = doc(db, 'listings', safeId, 'private', 'contact');
    const privateSnap = await getDoc(privateRef).catch(() => null);
    const batch = writeBatch(db);
    if (privateSnap && privateSnap.exists()) {
      batch.delete(privateRef);
    }
    batch.delete(doc(db, 'listings', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToEventsFromFirestore(
  onUpdate: (events: CollegeEvent[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = 'events';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { event: CollegeEvent; createdMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const category = data.category;
        if (
          typeof data.id !== 'string' ||
          typeof data.title !== 'string' ||
          typeof category !== 'string' ||
          !VALID_EVENT_CATEGORIES.has(category as Exclude<EventCategory, 'All'>) ||
          typeof data.venue !== 'string' ||
          typeof data.schedule !== 'string' ||
          typeof data.organizer !== 'string' ||
          typeof data.passPriceInr !== 'number' ||
          typeof data.spotsAvailable !== 'number'
        ) {
          return;
        }
        const event: CollegeEvent = {
          id: data.id,
          title: data.title,
          category: category as Exclude<EventCategory, 'All'>,
          venue: data.venue,
          schedule: data.schedule,
          organizer: data.organizer,
          passPriceInr: data.passPriceInr,
          spotsAvailable: data.spotsAvailable,
          isCustomEvent: true,
          ...(typeof data.ownerUid === 'string' ? { ownerUid: data.ownerUid } : {}),
        };
        rows.push({ event, createdMs: timestampToMillis(data.createdAt) });
      });
      rows.sort((a, b) => b.createdMs - a.createdMs);
      onUpdate(rows.map((r) => r.event));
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

export async function saveEventToFirestore(
  ownerUid: string,
  event: CollegeEvent,
): Promise<void> {
  const safeId = sanitizeFirestoreId(event.id);
  const path = `events/${safeId}`;
  try {
    const category = VALID_EVENT_CATEGORIES.has(event.category) ? event.category : 'Technical';
    const passPriceInr = Math.min(10000, Math.max(0, Math.round(event.passPriceInr)));
    const spotsAvailable = Math.min(5000, Math.max(1, Math.round(event.spotsAvailable)));

    const payload = {
      id: safeId,
      title: event.title.trim().slice(0, 120),
      category,
      venue: event.venue.trim().slice(0, 100),
      schedule: event.schedule.trim().slice(0, 100),
      organizer: event.organizer.trim().slice(0, 100),
      passPriceInr,
      spotsAvailable,
      isActive: true,
      ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'events', safeId), payload);
    batch.set(doc(db, 'events', safeId, 'private', 'contact'), {
      ownerUid,
      organizerPhone: (event.organizerPhone ?? '').trim().slice(0, 15),
      organizerUpiNumber: (event.organizerUpiNumber ?? '').trim().slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEventFromFirestore(id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id);
  const path = `events/${safeId}`;
  try {
    const privateRef = doc(db, 'events', safeId, 'private', 'contact');
    const privateSnap = await getDoc(privateRef).catch(() => null);
    const batch = writeBatch(db);
    if (privateSnap && privateSnap.exists()) {
      batch.delete(privateRef);
    }
    batch.delete(doc(db, 'events', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}


