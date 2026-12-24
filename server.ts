import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  APP_VERSION,
  APP_VERSION_CODE,
  CAMPUS_STAY_OPTIONS,
  type CampusStayOption,
  type MeetingAuthority,
  type MeetingNotification,
  type MeetingUrgency,
  type StudentRegistration,
  buildDigitalAssetLinks,
  createRateLimiter,
  isValidMeetingId,
  validateAndCreateMeetingNotification,
  validateAndRegisterStudent,
  validateStudentAccountSignup,
  validateStudentLoginInput,
} from './src/video/timeline.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const STUDENT_ACCOUNTS_FILE = path.join(DATA_DIR, 'student-accounts.json');
const MEETINGS_FILE = path.join(DATA_DIR, 'meeting-notifications.json');
const VENDOR_AUTH_FILE = path.join(DATA_DIR, 'vendor-auth.json');

const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface StoredStudentAccount {
  rollNumber: string;
  passwordHash: string;
  profile: StudentRegistration;
  createdAt: string;
  updatedAt: string;
}

interface StoredVendorAuth {
  passcodeHash: string;
  claimedAt: string;
}

function hasDangerousObjectKeys(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousObjectKeys(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (hasDangerousObjectKeys((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

function loadPersistedAccounts(): StoredStudentAccount[] {
  try {
    if (!fs.existsSync(STUDENT_ACCOUNTS_FILE)) return [];
    const raw = fs.readFileSync(STUDENT_ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredStudentAccount[]) : [];
  } catch {
    return [];
  }
}

function savePersistedAccounts(accounts: StoredStudentAccount[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(
      STUDENT_ACCOUNTS_FILE,
      JSON.stringify(accounts.slice(0, 1000), null, 2),
      { encoding: 'utf8', mode: 0o600 },
    );
  } catch {
    // ignore filesystem errors in read-only runtimes
  }
}

function loadPersistedMeetings(): MeetingNotification[] {
  try {
    if (!fs.existsSync(MEETINGS_FILE)) return [];
    const raw = fs.readFileSync(MEETINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MeetingNotification[]) : [];
  } catch {
    return [];
  }
}

function savePersistedMeetings(meetings: MeetingNotification[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(
      MEETINGS_FILE,
      JSON.stringify(meetings.slice(0, 200), null, 2),
      { encoding: 'utf8', mode: 0o600 },
    );
  } catch {
    // ignore filesystem errors in read-only runtimes
  }
}

function loadClaimedVendorAuth(): StoredVendorAuth | null {
  try {
    if (!fs.existsSync(VENDOR_AUTH_FILE)) return null;
    const raw = fs.readFileSync(VENDOR_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredVendorAuth>;
    if (typeof parsed.passcodeHash === 'string' && parsed.passcodeHash.includes(':')) {
      return {
        passcodeHash: parsed.passcodeHash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveClaimedVendorAuth(authRecord: StoredVendorAuth): void {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(VENDOR_AUTH_FILE, JSON.stringify(authRecord, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function hashSecretScrypt(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecretScrypt(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derivedBuf = crypto.scryptSync(secret, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function timingSafeTextMatch(candidate: string, expected: string): boolean {
  const digestA = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

type SessionRole = 'student' | 'vendor';

function signSessionToken(sub: string, role: SessionRole, ttlMs: number): string {
  const exp = Date.now() + ttlMs;
  const payload = Buffer.from(JSON.stringify({ sub, role, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { sub: string; role: SessionRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      role?: unknown;
      exp?: unknown;
    };
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    const role: SessionRole = decoded.role === 'vendor' ? 'vendor' : 'student';
    if (decoded.role !== undefined && decoded.role !== 'student' && decoded.role !== 'vendor') {
      return null;
    }
    return { sub: decoded.sub, role };
  } catch {
    return null;
  }
}

function extractBearerSession(req: Request): { sub: string; role: SessionRole } | null {
  const authHeader = req.header('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifySessionToken(token);
}

function extractBearerRollNumber(req: Request): string | null {
  const session = extractBearerSession(req);
  if (!session || session.role !== 'student') return null;
  return session.sub;
}

function extractBearerVendor(req: Request): boolean {
  const session = extractBearerSession(req);
  return Boolean(session && session.role === 'vendor');
}

function getClientRateLimitKey(req: Request): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return ip.trim();
}

function normalizeIndianPhoneServer(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.use(express.json({ limit: '128kb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.body && hasDangerousObjectKeys(req.body)) {
      res.status(400).json({ ok: false, error: 'Invalid request payload structure.' });
      return;
    }
    next();
  });

  let studentAccountsStore: StoredStudentAccount[] = loadPersistedAccounts();
  let meetingNotificationsStore: MeetingNotification[] = loadPersistedMeetings();
  let claimedVendorAuth: StoredVendorAuth | null = loadClaimedVendorAuth();

  const authLimiter = createRateLimiter(12, 15 * 60 * 1000);
  const vendorLimiter = createRateLimiter(10, 15 * 60 * 1000);
  const smsLimiter = createRateLimiter(15, 10 * 60 * 1000);
  const meetingWriteLimiter = createRateLimiter(20, 10 * 60 * 1000);

  function getVendorConfigState(): {
    configured: boolean;
    source: 'env' | 'claimed' | 'unconfigured';
  } {
    const envPasscode = process.env.VENDOR_DESK_PASSCODE?.trim() ?? '';
    if (envPasscode.length > 0) {
      return { configured: true, source: 'env' };
    }
    if (claimedVendorAuth) {
      return { configured: true, source: 'claimed' };
    }
    return { configured: false, source: 'unconfigured' };
  }

  const serverVersionInfo = (() => {
    const fallback = {
      version: APP_VERSION,
      versionCode: APP_VERSION_CODE,
      buildId: process.env.NODE_ENV === 'production' ? `v${APP_VERSION}` : `dev-${APP_VERSION}`,
    };
    if (process.env.NODE_ENV !== 'production') {
      return fallback;
    }
    try {
      const versionFile = path.resolve(__dirname, 'dist', 'version.json');
      if (!fs.existsSync(versionFile)) return fallback;
      const parsed = JSON.parse(fs.readFileSync(versionFile, 'utf8')) as {
        version?: unknown;
        buildId?: unknown;
      };
      return {
        version:
          typeof parsed.version === 'string' && parsed.version.trim()
            ? parsed.version.trim()
            : fallback.version,
        versionCode: APP_VERSION_CODE,
        buildId:
          typeof parsed.buildId === 'string' && parsed.buildId.trim()
            ? parsed.buildId.trim()
            : fallback.buildId,
      };
    } catch {
      return fallback;
    }
  })();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/version', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ ok: true, ...serverVersionInfo });
  });

  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const statements = buildDigitalAssetLinks(
      process.env.PLAY_STORE_PACKAGE_NAME,
      process.env.PLAY_STORE_SHA256_CERT_FINGERPRINTS,
    );
    res.type('application/json').json(statements);
  });

  app.get('/api/vendor/status', (req: Request, res: Response) => {
    const state = getVendorConfigState();
    res.json({
      ok: true,
      configured: state.configured,
      source: state.source,
      authenticated: extractBearerVendor(req),
    });
  });

  app.post('/api/vendor/setup', (req: Request, res: Response) => {
    const limit = vendorLimiter.consume(`vendor-setup:${getClientRateLimitKey(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Too many setup attempts. Try again in ${limit.retryAfterSec} seconds.`,
      });
      return;
    }

    const state = getVendorConfigState();
    if (state.configured) {
      res.status(409).json({
        ok: false,
        error: 'Staff/Vendor passcode is already configured. Sign in with the existing passcode.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const confirmPasscode =
      typeof body.confirmPasscode === 'string' ? body.confirmPasscode.trim() : '';

    if (passcode.length < 6 || passcode.length > 72) {
      res.status(400).json({
        ok: false,
        error: 'Create a Staff/Vendor passcode between 6 and 72 characters.',
      });
      return;
    }
    if (passcode !== confirmPasscode) {
      res.status(400).json({
        ok: false,
        error: 'Passcodes do not match. Re-enter the same Staff/Vendor passcode.',
      });
      return;
    }

    const nextRecord: StoredVendorAuth = {
      passcodeHash: hashSecretScrypt(passcode),
      claimedAt: new Date().toISOString(),
    };
    try {
      saveClaimedVendorAuth(nextRecord);
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Could not save Staff/Vendor passcode on the server.',
      });
      return;
    }
    claimedVendorAuth = nextRecord;

    const token = signSessionToken('vendor-desk', 'vendor', 1000 * 60 * 60 * 12);
    res.status(201).json({
      ok: true,
      token,
      configured: true,
      source: 'claimed',
    });
  });

  app.post('/api/vendor/verify', (req: Request, res: Response) => {
    const limit = vendorLimiter.consume(`vendor-verify:${getClientRateLimitKey(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Too many passcode attempts. Wait ${limit.retryAfterSec} seconds before retrying.`,
      });
      return;
    }

    const state = getVendorConfigState();
    if (!state.configured) {
      res.status(409).json({
        ok: false,
        error: 'Staff/Vendor passcode has not been set up yet. Complete first-run setup first.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    if (!passcode || passcode.length > 72) {
      res.status(400).json({
        ok: false,
        error: 'Enter the Staff/Vendor security passcode.',
      });
      return;
    }

    const envPasscode = process.env.VENDOR_DESK_PASSCODE?.trim() ?? '';
    const isValid = envPasscode
      ? timingSafeTextMatch(passcode, envPasscode)
      : Boolean(claimedVendorAuth && verifySecretScrypt(passcode, claimedVendorAuth.passcodeHash));

    if (!isValid) {
      res.status(401).json({
        ok: false,
        error: 'Invalid Staff/Vendor security passcode.',
      });
      return;
    }

    const token = signSessionToken('vendor-desk', 'vendor', 1000 * 60 * 60 * 12);
    res.json({
      ok: true,
      token,
      configured: true,
      source: state.source,
    });
  });

  app.get('/api/meetings', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ ok: true, meetings: meetingNotificationsStore });
  });

  app.post('/api/meetings', (req: Request, res: Response) => {
    const limit = meetingWriteLimiter.consume(`mtg-write:${getClientRateLimitKey(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Too many meeting updates. Try again in ${limit.retryAfterSec} seconds.`,
      });
      return;
    }

    if (!extractBearerVendor(req)) {
      res.status(401).json({
        ok: false,
        error: 'Unlock the Staff/Vendor passcode before publishing an HOD or Principal circular.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const check = validateAndCreateMeetingNotification({
      authority:
        body.authority === 'Principal' ? ('Principal' as MeetingAuthority) : ('HOD' as MeetingAuthority),
      issuerName: typeof body.issuerName === 'string' ? body.issuerName : '',
      department: typeof body.department === 'string' ? body.department : '',
      targetYears: typeof body.targetYears === 'string' ? body.targetYears : 'All Years',
      title: typeof body.title === 'string' ? body.title : '',
      schedule: typeof body.schedule === 'string' ? body.schedule : '',
      venue: typeof body.venue === 'string' ? body.venue : '',
      urgency:
        body.urgency === 'Urgent' ? ('Urgent' as MeetingUrgency) : ('Scheduled' as MeetingUrgency),
      agenda: typeof body.agenda === 'string' ? body.agenda : '',
      contactPhone: typeof body.contactPhone === 'string' ? body.contactPhone : undefined,
    });

    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    meetingNotificationsStore = [check.meeting, ...meetingNotificationsStore].slice(0, 200);
    savePersistedMeetings(meetingNotificationsStore);
    res.status(201).json({ ok: true, meeting: check.meeting });
  });

  app.delete('/api/meetings/:id', (req: Request, res: Response) => {
    const limit = meetingWriteLimiter.consume(`mtg-write:${getClientRateLimitKey(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Too many requests. Try again in ${limit.retryAfterSec} seconds.`,
      });
      return;
    }

    if (!extractBearerVendor(req)) {
      res.status(401).json({
        ok: false,
        error: 'Unlock the Staff/Vendor passcode before deleting an official meeting circular.',
      });
      return;
    }

    const targetId = String(req.params.id ?? '').trim();
    if (!isValidMeetingId(targetId)) {
      res.status(400).json({ ok: false, error: 'Invalid meeting circular ID.' });
      return;
    }

    const exists = meetingNotificationsStore.some((m) => m.id === targetId);
    if (!exists) {
      res.status(404).json({ ok: false, error: 'Meeting notification not found.' });
      return;
    }
    meetingNotificationsStore = meetingNotificationsStore.filter((m) => m.id !== targetId);
    savePersistedMeetings(meetingNotificationsStore);
    res.json({ ok: true });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const limit = authLimiter.consume(`auth-register:${getClientRateLimitKey(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Too many registration attempts. Try again in ${limit.retryAfterSec} seconds.`,
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const check = validateStudentAccountSignup({
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
      rollNumber: typeof body.rollNumber === 'string' ? body.rollNumber : '',
      phoneNumber: typeof body.phoneNumber === 'string' ? body.phoneNumber : '',
      department: typeof body.department === 'string' ? body.department : '',
      yearOfStudy: typeof body.yearOfStudy === 'string' ? body.yearOfStudy : '',
      passoutYear: typeof body.passoutYear === 'string' ? body.passoutYear : undefined,
      upiNumber: typeof body.upiNumber === 'string' ? body.upiNumber : '',
      campusStay:
        typeof body.campusStay === 'string' &&
        (CAMPUS_STAY_OPTIONS as readonly string[]).includes(body.campusStay)
          ? (body.campusStay as CampusStayOption)
          : undefined,
      smsAlertsEnabled:
        typeof body.smsAlertsEnabled === 'boolean' ? body.smsAlertsEnabled : true,
      password: typeof body.password === 'string' ? body.password : '',
      confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
    });

    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    const exists = studentAccountsStore.some(
      (acc) => acc.rollNumber === check.profile.rollNumber,
    );
    if (exists) {
      res.status(409).json({
        ok: false,
        error: `An account for VEMU Roll Number ${check.profile.rollNumber} already exists. Please sign in instead.`,
      });
      return;
    }

    const now = new Date().toISOString();
    const account: StoredStudentAccount = {
      rollNumber: check.profile.rollNumber,
      passwordHash: hashSecretScrypt(check.password),
      profile: check.profile,
      createdAt: now,
      updatedAt: now,
    };

    studentAccountsStore = [account, ...studentAccountsStore];
    savePersistedAccounts(studentAccountsStore);

    const token = signSessionToken(account.rollNumber, 'student', 1000 * 60 * 60 * 24 * 7);
    res.status(201).json({ ok: true, token, profile: account.profile });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const limit = authLimiter.consume(`auth-login:${getClientRateLimitKey(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `Too many sign-in attempts. Wait ${limit.retryAfterSec} seconds before retrying.`,
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const check = validateStudentLoginInput({
      rollNumber: typeof body.rollNumber === 'string' ? body.rollNumber : '',
      password: typeof body.password === 'string' ? body.password : '',
    });

    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    const account = studentAccountsStore.find((acc) => acc.rollNumber === check.rollNumber);
    if (!account || !verifySecretScrypt(check.password, account.passwordHash)) {
      res.status(401).json({
        ok: false,
        error: 'Invalid VEMU Roll Number or password. Check your details or create an account.',
      });
      return;
    }

    const token = signSessionToken(account.rollNumber, 'student', 1000 * 60 * 60 * 24 * 7);
    res.json({ ok: true, token, profile: account.profile });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const rollNumber = extractBearerRollNumber(req);
    if (!rollNumber) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const account = studentAccountsStore.find((acc) => acc.rollNumber === rollNumber);
    if (!account) {
      res.status(404).json({ ok: false, error: 'Student account not found.' });
      return;
    }
    res.json({ ok: true, profile: account.profile });
  });

  app.put('/api/auth/profile', (req: Request, res: Response) => {
    const rollNumber = extractBearerRollNumber(req);
    if (!rollNumber) {
      res.status(401).json({ ok: false, error: 'Sign in required to update your profile.' });
      return;
    }
    const account = studentAccountsStore.find((acc) => acc.rollNumber === rollNumber);
    if (!account) {
      res.status(404).json({ ok: false, error: 'Student account not found.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const check = validateAndRegisterStudent({
      fullName: typeof body.fullName === 'string' ? body.fullName : account.profile.fullName,
      rollNumber: account.rollNumber,
      phoneNumber:
        typeof body.phoneNumber === 'string' ? body.phoneNumber : account.profile.phoneNumber,
      department:
        typeof body.department === 'string' ? body.department : account.profile.department,
      yearOfStudy:
        typeof body.yearOfStudy === 'string' ? body.yearOfStudy : account.profile.yearOfStudy,
      passoutYear:
        typeof body.passoutYear === 'string' ? body.passoutYear : account.profile.passoutYear,
      upiNumber: typeof body.upiNumber === 'string' ? body.upiNumber : account.profile.upiNumber,
      campusStay:
        typeof body.campusStay === 'string' &&
        (CAMPUS_STAY_OPTIONS as readonly string[]).includes(body.campusStay)
          ? (body.campusStay as CampusStayOption)
          : account.profile.campusStay,
      smsAlertsEnabled:
        typeof body.smsAlertsEnabled === 'boolean'
          ? body.smsAlertsEnabled
          : account.profile.smsAlertsEnabled,
    });

    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    const updatedAccount: StoredStudentAccount = {
      ...account,
      profile: check.profile,
      updatedAt: new Date().toISOString(),
    };
    studentAccountsStore = studentAccountsStore.map((acc) =>
      acc.rollNumber === rollNumber ? updatedAccount : acc,
    );
    savePersistedAccounts(studentAccountsStore);

    res.json({ ok: true, profile: updatedAccount.profile });
  });

  app.post('/api/sms/send', async (req: Request, res: Response) => {
    const limit = smsLimiter.consume(`sms-send:${getClientRateLimitKey(req)}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: `SMS alert rate limit reached. Try again in ${limit.retryAfterSec} seconds.`,
      });
      return;
    }

    const rawPhone = typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '';
    const rawMessageInput = typeof req.body?.message === 'string' ? req.body.message : '';
    const rawMessage = rawMessageInput.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();

    const digits = normalizeIndianPhoneServer(rawPhone);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      res.status(400).json({
        ok: false,
        error: 'Enter a valid 10-digit Indian mobile number (e.g. 9876543210).',
      });
      return;
    }

    if (rawMessage.length < 4 || rawMessage.length > 480) {
      res.status(400).json({
        ok: false,
        error: 'SMS message body must be between 4 and 480 characters.',
      });
      return;
    }

    const phoneE164 = `+91${digits}`;
    const smsUri = `sms:${phoneE164}?body=${encodeURIComponent(rawMessage)}`;

    const fast2SmsKey = process.env.FAST2SMS_API_KEY?.trim();
    const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    const twilioFrom = process.env.TWILIO_PHONE_NUMBER?.trim();
    const hasLiveCarrierGateway = Boolean(
      fast2SmsKey || (twilioSid && twilioToken && twilioFrom),
    );

    if (hasLiveCarrierGateway && !extractBearerRollNumber(req) && !extractBearerVendor(req)) {
      res.status(401).json({
        ok: false,
        delivered: false,
        phoneE164,
        smsUri,
        error: 'Sign in with your VEMU student account or Staff passcode to dispatch live carrier SMS.',
      });
      return;
    }

    if (fast2SmsKey) {
      try {
        const apiRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            authorization: fast2SmsKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            route: 'q',
            message: rawMessage,
            language: 'english',
            flash: 0,
            numbers: digits,
          }),
        });
        const data = (await apiRes.json().catch(() => null)) as { return?: boolean; message?: string[] } | null;
        if (apiRes.ok && data?.return) {
          res.json({
            ok: true,
            delivered: true,
            provider: 'fast2sms',
            phoneE164,
            smsUri,
            message: rawMessage,
          });
          return;
        }
        res.status(502).json({
          ok: false,
          delivered: false,
          phoneE164,
          smsUri,
          error:
            typeof data?.message?.[0] === 'string'
              ? data.message[0].slice(0, 160)
              : 'Fast2SMS gateway could not deliver the message.',
        });
        return;
      } catch {
        res.status(502).json({
          ok: false,
          delivered: false,
          phoneE164,
          smsUri,
          error: 'Could not reach the Fast2SMS gateway.',
        });
        return;
      }
    }

    if (twilioSid && twilioToken && twilioFrom) {
      try {
        const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
        const form = new URLSearchParams({
          To: phoneE164,
          From: twilioFrom,
          Body: rawMessage,
        });
        const apiRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
          {
            method: 'POST',
            headers: {
              authorization: `Basic ${authHeader}`,
              'content-type': 'application/x-www-form-urlencoded',
            },
            body: form.toString(),
          },
        );
        if (apiRes.ok) {
          res.json({
            ok: true,
            delivered: true,
            provider: 'twilio',
            phoneE164,
            smsUri,
            message: rawMessage,
          });
          return;
        }
        res.status(502).json({
          ok: false,
          delivered: false,
          phoneE164,
          smsUri,
          error: 'Twilio SMS gateway rejected the request.',
        });
        return;
      } catch {
        res.status(502).json({
          ok: false,
          delivered: false,
          phoneE164,
          smsUri,
          error: 'Could not reach the Twilio SMS gateway.',
        });
        return;
      }
    }

    // No external SMS gateway secret configured in container — return clean device SMS link fallback
    res.json({
      ok: true,
      delivered: false,
      provider: 'device-sms',
      phoneE164,
      smsUri,
      message: rawMessage,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-vite-client-ws',
          enforce: 'post',
          transform(code, id) {
            const normalizedId = id.replace(/\\/g, '/').split('?')[0];
            if (normalizedId.endsWith('/vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'await wsTransport.connect(handlers);',
                  '/* HMR disabled: WebSocket connect skipped */',
                )
                .replace(
                  'await wsTransport.disconnect();',
                  '/* HMR disabled: WebSocket disconnect skipped */',
                )
                .replace(
                  'wsTransport.send(data);',
                  '/* HMR disabled: WebSocket send skipped */',
                );
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const noCacheShellFiles = new Set([
      'index.html',
      'sw.js',
      'registerSW.js',
      'version.json',
      'manifest.webmanifest',
    ]);
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (noCacheShellFiles.has(path.basename(filePath))) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CampusMart VEMU server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CampusMart server:', err);
  process.exit(1);
});
