import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  CAMPUS_STAY_OPTIONS,
  CampusStayOption,
  StudentRegistration,
} from './video/timeline';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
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

