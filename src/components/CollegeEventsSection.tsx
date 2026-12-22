import { FormEvent, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Download,
  MapPin,
  Phone,
  PlusCircle,
  QrCode,
  Search,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRAND_ASSETS,
  CollegeEvent,
  EVENT_CATEGORIES,
  EventCategory,
  EventPassPaymentMethod,
  EventStudentPass,
  STUDY_YEARS,
  StudentRegistration,
  VEMU_DEPARTMENTS,
  buildEventPassSmsMessage,
  validateAndIssueEventPass,
} from '../video/timeline';
import { AddEventPanel } from './AddEventPanel';
import type { CampusNotifyPayload } from './MarketplacePreview';
import { PaymentQrCode } from './PaymentQrCode';
import { SmsAlertAction } from './SmsAlertAction';
import {
  deleteEventFromFirestore,
  saveEventToFirestore,
  subscribeToEventsFromFirestore,
} from '../firebase';
import {
  deleteEventPassFromFirestore,
  saveEventPassToFirestore,
  subscribeToEventPassesFromFirestore,
  updateEventPassCheckInFirestore,
} from '../firebaseSync';

const EVENT_PASSES_STORAGE_KEY = 'campusmart_vemu_event_passes_v1';
const CUSTOM_EVENTS_STORAGE_KEY = 'campusmart_vemu_custom_events_v1';
const ADMIN_EMAIL = 'kovilokeshbabu123@gmail.com';

interface CollegeEventsSectionProps {
  studentProfile: StudentRegistration | null;
  onNotify?: (payload: CampusNotifyPayload) => void;
  firebaseUser?: { uid: string; emailVerified: boolean; email: string | null } | null;
  onRequestGoogleSignIn?: () => void;
}

function EventGateQr({ payload, passId }: { payload: string; passId: string }) {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 2,
      color: {
        dark: '#064E3B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [payload]);

  return (
    <div className="w-24 h-24 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-sm">
      {qrUrl ? (
        <img
          src={qrUrl}
          alt={`Gate Entry QR Code for ${passId}`}
          width={84}
          height={84}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="text-[10px] text-slate-500">QR...</span>
      )}
    </div>
  );
}

export function CollegeEventsSection({
  studentProfile,
  onNotify,
  firebaseUser = null,
  onRequestGoogleSignIn,
}: CollegeEventsSectionProps) {
  const [category, setCategory] = useState<EventCategory>('All');
  const [passes, setPasses] = useState<EventStudentPass[]>(() => {
    try {
      const raw = localStorage.getItem(EVENT_PASSES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [customEvents, setCustomEvents] = useState<CollegeEvent[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_EVENTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [cloudEvents, setCloudEvents] = useState<CollegeEvent[]>([]);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncingLocal, setSyncingLocal] = useState(false);

  const [selectedEvent, setSelectedEvent] = useState<CollegeEvent | null>(null);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [showPasses, setShowPasses] = useState(false);
  const [passSearch, setPassSearch] = useState('');

  const [studentName, setStudentName] = useState(studentProfile?.fullName ?? '');
  const [rollNumber, setRollNumber] = useState(studentProfile?.rollNumber ?? '');
  const [department, setDepartment] = useState(studentProfile?.department ?? VEMU_DEPARTMENTS[0]);
  const [yearOfStudy, setYearOfStudy] = useState(studentProfile?.yearOfStudy ?? STUDY_YEARS[2]);
  const [phoneNumber, setPhoneNumber] = useState(studentProfile?.phoneNumber ?? '');
  const [upiNumber, setUpiNumber] = useState(studentProfile?.upiNumber ?? '');
  const [paymentMethod, setPaymentMethod] = useState<EventPassPaymentMethod>('UPI QR Code');
  const [error, setError] = useState<string | null>(null);
  const [latestPassId, setLatestPassId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_EVENTS_STORAGE_KEY, JSON.stringify(customEvents));
    } catch {
      // ignore storage errors
    }
  }, [customEvents]);

  useEffect(() => {
    const unsubscribe = subscribeToEventsFromFirestore(
      (events) => {
        setCloudEvents(events);
      },
      () => {
        // Keep local events visible if Firestore is temporarily unreachable
      },
    );
    return unsubscribe;
  }, []);

  const verifiedUid = firebaseUser && firebaseUser.emailVerified ? firebaseUser.uid : null;

  useEffect(() => {
    if (!verifiedUid) return;
    const unsubscribe = subscribeToEventPassesFromFirestore(
      verifiedUid,
      (cloudPasses) => {
        setPasses((prev) => {
          const map = new Map<string, EventStudentPass>();
          for (const p of cloudPasses) map.set(p.passId, p);
          for (const p of prev) {
            if (!map.has(p.passId)) map.set(p.passId, p);
          }
          return Array.from(map.values());
        });
      },
      () => {
        // keep local passes visible if offline
      },
    );
    return unsubscribe;
  }, [verifiedUid]);

  useEffect(() => {
    try {
      localStorage.setItem(EVENT_PASSES_STORAGE_KEY, JSON.stringify(passes));
    } catch {
      // ignore storage errors
    }
  }, [passes]);

  useEffect(() => {
    if (studentProfile) {
      setStudentName((prev) => prev || studentProfile.fullName);
      setRollNumber((prev) => prev || studentProfile.rollNumber);
      setDepartment(studentProfile.department);
      setYearOfStudy(studentProfile.yearOfStudy);
      setPhoneNumber((prev) => prev || studentProfile.phoneNumber);
      setUpiNumber((prev) => prev || studentProfile.upiNumber);
    } else {
      setStudentName('');
      setRollNumber('');
      setPhoneNumber('');
      setUpiNumber('');
    }
  }, [studentProfile]);

  const isGoogleVerified = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isAdminUser = Boolean(
    isGoogleVerified && firebaseUser?.email === ADMIN_EMAIL,
  );
  const canDeleteEvent = (evt: CollegeEvent) =>
    !evt.ownerUid || isAdminUser || evt.ownerUid === firebaseUser?.uid;

  const allEvents = useMemo(() => {
    const map = new Map<string, CollegeEvent>();
    for (const evt of cloudEvents) {
      map.set(evt.id, evt);
    }
    for (const evt of customEvents) {
      map.set(evt.id, evt);
    }
    return Array.from(map.values());
  }, [cloudEvents, customEvents]);

  const localOnlyEvents = useMemo(() => {
    const cloudIds = new Set(cloudEvents.map((e) => e.id));
    return customEvents.filter((evt) => !evt.ownerUid && !cloudIds.has(evt.id));
  }, [cloudEvents, customEvents]);

  const removableEvents = useMemo(
    () => allEvents.filter(canDeleteEvent),
    [allEvents, isAdminUser, firebaseUser?.uid],
  );

  const filteredEvents = useMemo(
    () =>
      category === 'All'
        ? allEvents
        : allEvents.filter((evt) => evt.category === category),
    [allEvents, category],
  );

  const checkedInCount = useMemo(
    () => passes.filter((p) => p.checkedIn).length,
    [passes],
  );

  const filteredPasses = useMemo(() => {
    const q = passSearch.trim().toLowerCase();
    if (!q) return passes;
    return passes.filter(
      (p) =>
        p.passId.toLowerCase().includes(q) ||
        p.rollNumber.toLowerCase().includes(q) ||
        p.studentName.toLowerCase().includes(q) ||
        p.eventTitle.toLowerCase().includes(q),
    );
  }, [passes, passSearch]);

  const handleOpenPassForm = (evt: CollegeEvent) => {
    setSelectedEvent(evt);
    setShowAddEvent(false);
    setError(null);
  };

  const handleSyncLocalEventsToCloud = async () => {
    if (!isGoogleVerified || !firebaseUser || localOnlyEvents.length === 0) return;
    setSyncingLocal(true);
    setSyncNotice(null);
    let syncedCount = 0;
    try {
      const updatedIds = new Set<string>();
      for (const evt of localOnlyEvents) {
        await saveEventToFirestore(firebaseUser.uid, evt);
        updatedIds.add(evt.id);
        syncedCount += 1;
      }
      setCustomEvents((prev) =>
        prev.map((evt) =>
          updatedIds.has(evt.id) ? { ...evt, ownerUid: firebaseUser.uid } : evt,
        ),
      );
      setSyncNotice(
        `Synced ${syncedCount} event${syncedCount === 1 ? '' : 's'} to all devices.`,
      );
    } catch {
      setSyncNotice('Could not sync local events right now. Please try again.');
    } finally {
      setSyncingLocal(false);
    }
  };

  const handlePublishEvent = (newEvent: CollegeEvent) => {
    const taggedEvent: CollegeEvent =
      isGoogleVerified && firebaseUser ? { ...newEvent, ownerUid: firebaseUser.uid } : newEvent;
    setCustomEvents((prev) => [taggedEvent, ...prev]);
    setCategory('All');
    setShowAddEvent(false);
    setSyncNotice(null);
    const syncSuffix = isGoogleVerified
      ? ' — synced to all devices.'
      : ' — saved on this device only. Sign in with Google to show on other devices.';
    setEventBanner(
      `Published "${newEvent.title}" (₹${newEvent.passPriceInr} · ${newEvent.venue})${syncSuffix}`,
    );
    if (isGoogleVerified && firebaseUser) {
      void saveEventToFirestore(firebaseUser.uid, taggedEvent).catch(() => {
        setSyncNotice('Saved on this device, but cloud sync failed. Check your connection and retry.');
      });
    }
    onNotify?.({
      category: 'Events',
      severity: 'info',
      title: `New Campus Event · ${newEvent.title}`,
      message: `${newEvent.schedule} at ${newEvent.venue} · Entry Pass ₹${newEvent.passPriceInr}`,
      sectionHref: '#college-events',
      meta: newEvent.category,
      sourceId: `event:${newEvent.id}`,
    });
  };

  const handleRemoveCustomEvent = (eventId: string) => {
    const target = allEvents.find((evt) => evt.id === eventId);
    if (target && !canDeleteEvent(target)) return;
    setCustomEvents((prev) => prev.filter((evt) => evt.id !== eventId));
    setCloudEvents((prev) => prev.filter((evt) => evt.id !== eventId));
    if (selectedEvent?.id === eventId) {
      setSelectedEvent(null);
    }
    if (target?.ownerUid && isGoogleVerified) {
      void deleteEventFromFirestore(eventId).catch(() => {
        // ignore if already removed
      });
    }
  };

  const handleRemoveAllEvents = () => {
    const toDeleteCloud = removableEvents.filter((evt) => Boolean(evt.ownerUid));
    const toRemoveIds = new Set(removableEvents.map((evt) => evt.id));
    setCustomEvents((prev) => prev.filter((evt) => !toRemoveIds.has(evt.id)));
    setCloudEvents((prev) => prev.filter((evt) => !toRemoveIds.has(evt.id)));
    if (selectedEvent && toRemoveIds.has(selectedEvent.id)) {
      setSelectedEvent(null);
    }
    setEventBanner(null);
    if (isGoogleVerified) {
      for (const evt of toDeleteCloud) {
        void deleteEventFromFirestore(evt.id).catch(() => {
          // ignore
        });
      }
    }
  };

  const handleIssuePass = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const result = validateAndIssueEventPass({
      event: selectedEvent,
      studentName,
      rollNumber,
      department,
      yearOfStudy,
      phoneNumber,
      upiNumber,
      paymentMethod,
      existingPasses: passes,
      baseUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
    });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setError(null);
    setPasses((prev) => [result.pass, ...prev]);
    if (verifiedUid) {
      void saveEventPassToFirestore(verifiedUid, result.pass).catch(() => {});
    }
    setLatestPassId(result.pass.passId);
    setSelectedEvent(null);
    setShowPasses(true);
    onNotify?.({
      category: 'Events',
      severity: 'success',
      title: `Event Pass Issued · ${result.pass.passId}`,
      message: `${result.pass.eventTitle} · ${result.pass.schedule} at ${result.pass.venue}`,
      sectionHref: '#college-events',
      meta: `₹${result.pass.passPriceInr} · ${result.pass.rollNumber}`,
      sourceId: `pass:${result.pass.passId}`,
    });
  };

  const handleCancelPass = (passId: string) => {
    setPasses((prev) => prev.filter((p) => p.passId !== passId));
    if (verifiedUid) {
      void deleteEventPassFromFirestore(verifiedUid, passId).catch(() => {});
    }
  };

  const handleTogglePassCheckIn = (passId: string) => {
    const target = passes.find((p) => p.passId === passId);
    const nextChecked = !(target?.checkedIn ?? false);
    setPasses((prev) =>
      prev.map((p) => (p.passId === passId ? { ...p, checkedIn: nextChecked } : p)),
    );
    if (verifiedUid) {
      void updateEventPassCheckInFirestore(verifiedUid, passId, nextChecked).catch(() => {});
    }
    if (target) {
      onNotify?.({
        category: 'Events',
        severity: nextChecked ? 'success' : 'info',
        title: nextChecked
          ? `Checked In at Gate · ${target.passId}`
          : `Gate Check-In Reset · ${target.passId}`,
        message: `${target.eventTitle} · ${target.studentName} (${target.rollNumber})`,
        sectionHref: '#college-events',
        meta: target.venue,
      });
    }
  };

  const handleDownloadPassPng = async (pass: EventStudentPass) => {
    const canvas = document.createElement('canvas');
    canvas.width = 920;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#064E3B';
    ctx.fillRect(0, 0, 920, 520);

    ctx.fillStyle = '#10B981';
    ctx.fillRect(0, 118, 920, 5);

    ctx.fillStyle = '#A7F3D0';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('VEMU INSTITUTE OF TECHNOLOGY · DIGITAL EVENT PASS', 132, 54);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(pass.passId, 132, 92);

    await new Promise<void>((resolve) => {
      const emblem = new Image();
      emblem.crossOrigin = 'anonymous';
      emblem.onload = () => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(36, 24, 76, 76);
        ctx.drawImage(emblem, 42, 30, 64, 64);
        resolve();
      };
      emblem.onerror = () => resolve();
      emblem.src = BRAND_ASSETS.officialEmblem;
    });

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(pass.eventTitle.slice(0, 44), 36, 182);

    ctx.fillStyle = '#A7F3D0';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(`${pass.schedule} · ${pass.venue}`, 36, 218);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`${pass.studentName} (${pass.rollNumber})`, 36, 286);

    ctx.fillStyle = '#D1FAE5';
    ctx.font = '500 18px sans-serif';
    ctx.fillText(`${pass.department} · ${pass.yearOfStudy} · +91 ${pass.phoneNumber}`, 36, 322);
    const upiSegment = pass.upiNumber ? `UPI: ${pass.upiNumber} · ` : '';
    ctx.fillText(`${upiSegment}Fee ₹${pass.passPriceInr} (${pass.paymentMethod})`, 36, 356);

    ctx.fillStyle = pass.checkedIn ? '#34D399' : '#ECFDF5';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(pass.checkedIn ? 'STATUS: CHECKED IN AT GATE' : 'STATUS: GATE CHECK READY', 36, 446);

    try {
      const qrDataUrl = await QRCode.toDataURL(pass.qrPayload, {
        width: 240,
        margin: 2,
        color: { dark: '#064E3B', light: '#FFFFFF' },
      });
      await new Promise<void>((resolve) => {
        const qrImg = new Image();
        qrImg.onload = () => {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(664, 168, 216, 216);
          ctx.drawImage(qrImg, 676, 180, 192, 192);
          resolve();
        };
        qrImg.onerror = () => resolve();
        qrImg.src = qrDataUrl;
      });
      ctx.fillStyle = '#A7F3D0';
      ctx.font = '600 14px monospace';
      ctx.fillText('SCAN AT VEMU GATE', 694, 412);
    } catch {
      // skip qr draw on error
    }

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${pass.passId}.png`;
    link.click();
  };

  return (
    <section id="college-events" className="py-12 border-t border-slate-200 scroll-mt-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-wide text-emerald-700">
            02. VEMU College Events &amp; Student Pass
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Digital Student Pass for Campus Events
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setShowAddEvent((prev) => !prev);
              setSelectedEvent(null);
            }}
            aria-expanded={showAddEvent}
            data-testid="add-event-toggle-btn"
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              showAddEvent
                ? 'bg-emerald-950 text-white border-emerald-950'
                : 'bg-white text-emerald-800 border-emerald-300 hover:border-emerald-600'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Event</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPasses((prev) => !prev)}
            aria-expanded={showPasses}
            data-testid="toggle-event-passes-btn"
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              showPasses
                ? 'bg-emerald-950 text-white border-emerald-950'
                : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-600'
            }`}
          >
            <Ticket className="w-4 h-4" />
            <span>My Event Passes ({passes.length})</span>
          </button>
        </div>
      </div>

      {eventBanner && (
        <div
          data-testid="event-published-banner"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {eventBanner}
          </span>
          <div className="flex items-center gap-2">
            {!isGoogleVerified && onRequestGoogleSignIn && (
              <button
                type="button"
                onClick={onRequestGoogleSignIn}
                data-testid="event-sync-signin-btn"
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sign in with Google
              </button>
            )}
            <button
              type="button"
              onClick={() => setEventBanner(null)}
              aria-label="Dismiss event confirmation"
              className="p-1 rounded-md text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {localOnlyEvents.length > 0 && !eventBanner && (
        <div
          data-testid="events-local-only-notice"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs font-medium text-amber-900"
        >
          <span>
            {localOnlyEvents.length} event{localOnlyEvents.length === 1 ? ' is' : 's are'} saved on this device only and won&apos;t show on other devices until synced.
          </span>
          {isGoogleVerified ? (
            <button
              type="button"
              disabled={syncingLocal}
              onClick={() => void handleSyncLocalEventsToCloud()}
              data-testid="sync-local-events-btn"
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {syncingLocal ? 'Syncing...' : `Sync ${localOnlyEvents.length} to All Devices`}
            </button>
          ) : (
            onRequestGoogleSignIn && (
              <button
                type="button"
                onClick={onRequestGoogleSignIn}
                data-testid="sync-local-events-signin-btn"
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
            aria-label="Dismiss event sync notice"
            className="p-1 rounded-md text-sky-700 hover:bg-sky-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showAddEvent && (
        <AddEventPanel
          profile={studentProfile}
          onPublish={handlePublishEvent}
          onClose={() => setShowAddEvent(false)}
        />
      )}

      {/* Category Filter */}
      <div
        className="flex flex-wrap items-center gap-1.5 mb-6"
        role="group"
        aria-label="Filter college events by category"
      >
        {EVENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              category === cat
                ? 'bg-emerald-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-emerald-500'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Issue Event Pass Form */}
      {selectedEvent && (
        <div
          data-testid="event-pass-form"
          className="mb-8 bg-white border border-emerald-300 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="font-display font-bold text-lg text-slate-900">
                Issue VEMU Event Student Pass · {selectedEvent.title}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {selectedEvent.schedule} · {selectedEvent.venue} · Entry Pass ₹
                {selectedEvent.passPriceInr}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              aria-label="Close event pass form"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6">
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="text-xs font-semibold text-emerald-700">{selectedEvent.category}</p>
                <p className="font-display font-bold text-base text-slate-900">
                  {selectedEvent.title}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                    {selectedEvent.schedule}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    {selectedEvent.venue}
                  </span>
                </div>
              </div>

              {paymentMethod === 'UPI QR Code' && (
                <PaymentQrCode
                  amountInr={selectedEvent.passPriceInr}
                  orderNote={`Event Pass: ${selectedEvent.title}`}
                  upiId={selectedEvent.organizerUpiNumber}
                  size={132}
                />
              )}
            </div>

            <form noValidate onSubmit={handleIssuePass} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="event-student-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Student Name
                  </label>
                  <input
                    id="event-student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Enter student name"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="event-roll-number"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    VEMU Roll Number
                  </label>
                  <input
                    id="event-roll-number"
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
                    htmlFor="event-department"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Department
                  </label>
                  <select
                    id="event-department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {VEMU_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="event-year"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Year of Study
                  </label>
                  <select
                    id="event-year"
                    value={yearOfStudy}
                    onChange={(e) => setYearOfStudy(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {STUDY_YEARS.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="event-phone-number"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="event-phone-number"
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
                    htmlFor="event-upi-number"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Payment UPI Number / UPI ID (Optional)
                  </label>
                  <div className="relative">
                    <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="event-upi-number"
                      type="text"
                      value={upiNumber}
                      onChange={(e) => setUpiNumber(e.target.value)}
                      placeholder="Optional (e.g. name@ybl)"
                      className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pass Payment Method
                </span>
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                  role="group"
                  aria-label="Select event pass payment method"
                >
                  {(['UPI QR Code', 'Pay at Event Desk'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      data-testid={`event-method-${method.toLowerCase().replace(/\s+/g, '-')}`}
                      onClick={() => {
                        setPaymentMethod(method);
                        setError(null);
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        paymentMethod === method
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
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

              <button
                type="submit"
                data-testid="event-pass-submit-btn"
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-display font-semibold text-sm transition-colors cursor-pointer tabular-nums"
              >
                Issue Student Event Pass (₹{selectedEvent.passPriceInr})
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Issued Digital Student Event Passes */}
      {showPasses && (
        <div
          data-testid="issued-passes-list"
          className="mb-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="font-display font-bold text-lg text-slate-900">
                Your VEMU Digital Event Passes ({passes.length})
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Present the QR gate pass below at the event block entrance for instant VEMU
                verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPasses(false)}
              aria-label="Close event passes panel"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {passes.length === 0 ? (
            <div className="py-8 text-center">
              <p className="font-display font-semibold text-slate-900">No event passes issued yet</p>
              <p className="text-sm text-slate-600 mt-1">
                Select Get Student Pass on any VEMU college event below to generate your digital QR
                gate pass.
              </p>
            </div>
          ) : (
            <div className="pt-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-xs font-semibold text-slate-700">
                  Gate Verification:{' '}
                  <span className="font-mono text-emerald-700">
                    {checkedInCount} / {passes.length} Checked In
                  </span>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <label htmlFor="event-pass-search" className="sr-only">
                    Search pass ID or roll number
                  </label>
                  <input
                    id="event-pass-search"
                    type="search"
                    value={passSearch}
                    onChange={(e) => setPassSearch(e.target.value)}
                    placeholder="Search Roll No, Pass ID, or Event..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              {filteredPasses.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No issued passes match &ldquo;{passSearch}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {filteredPasses.map((pass) => (
                <div
                  key={pass.passId}
                  data-testid="issued-event-pass"
                  className={`rounded-2xl p-5 bg-emerald-950 text-white flex flex-col justify-between gap-4 border ${
                    pass.passId === latestPassId ? 'border-emerald-400' : 'border-emerald-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-white p-1 shrink-0 flex items-center justify-center">
                        <img
                          src={BRAND_ASSETS.officialEmblem}
                          alt="Official VEMU Institute of Technology emblem"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold tracking-wide text-emerald-300 truncate">
                          VEMU INSTITUTE OF TECHNOLOGY · EVENT PASS
                        </p>
                        <p className="font-mono font-bold text-sm text-white mt-0.5">
                          {pass.passId}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCancelPass(pass.passId)}
                      aria-label={`Cancel pass for ${pass.eventTitle}`}
                      className="p-1.5 rounded-lg text-emerald-200 hover:text-rose-300 hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/15">
                    <div className="min-w-0 space-y-1.5">
                      <h4 className="font-display font-bold text-base text-white leading-snug">
                        {pass.eventTitle}
                      </h4>
                      <p className="text-xs text-emerald-200">
                        {pass.schedule} · {pass.venue}
                      </p>
                      <div className="pt-2 space-y-1 text-xs">
                        <p className="font-semibold text-white">
                          {pass.studentName} ·{' '}
                          <span className="font-mono text-emerald-300">{pass.rollNumber}</span>
                        </p>
                        <p className="text-emerald-200/90">
                          {pass.department} · {pass.yearOfStudy} · +91 {pass.phoneNumber}
                        </p>
                        <p className="font-mono text-emerald-300">
                          {pass.upiNumber ? `UPI: ${pass.upiNumber} · ` : ''}₹{pass.passPriceInr} (
                          {pass.paymentMethod})
                        </p>
                      </div>
                    </div>

                    <EventGateQr payload={pass.qrPayload} passId={pass.passId} />
                  </div>

                  <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-300">
                    <span className="inline-flex items-center gap-1.5">
                      <BadgeCheck className="w-4 h-4 text-emerald-400" />
                      {pass.checkedIn ? 'Checked In at VEMU Gate' : 'Verified Student Entry Pass'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePassCheckIn(pass.passId)}
                        data-testid="toggle-pass-checkin-btn"
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          pass.checkedIn
                            ? 'bg-emerald-500 text-emerald-950 border-emerald-400'
                            : 'bg-emerald-900/60 text-emerald-100 border-emerald-700 hover:bg-emerald-800'
                        }`}
                      >
                        {pass.checkedIn ? 'Checked In ✓' : 'Check In at Gate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadPassPng(pass)}
                        data-testid="download-pass-btn"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3 h-3" />
                        <span>Pass PNG</span>
                      </button>
                    </div>
                  </div>

                  {pass.phoneNumber && (
                    <div className="pt-2 border-t border-white/15">
                      <SmsAlertAction
                        phoneNumber={pass.phoneNumber}
                        message={buildEventPassSmsMessage(pass)}
                        buttonLabel="Get Pass SMS"
                        theme="dark"
                      />
                    </div>
                  )}
                </div>
              ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {allEvents.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-xs text-slate-600">
          <span className="font-medium">
            Showing {filteredEvents.length} of {allEvents.length} scheduled college event
            {allEvents.length === 1 ? '' : 's'}
          </span>
          {removableEvents.length > 0 && (
            <button
              type="button"
              onClick={handleRemoveAllEvents}
              data-testid="remove-all-events-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove All Events</span>
            </button>
          )}
        </div>
      )}

      {/* College Events Grid / Empty State */}
      {allEvents.length === 0 ? (
        <div
          data-testid="empty-events-state"
          className="bg-white border border-dashed border-slate-300 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div>
            <p className="font-display font-bold text-base text-slate-900">
              No college events listed right now
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Clubs and departments add VEMU college events only when they are ready to open
              student pass registrations (₹20–₹100).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAddEvent(true);
              setSelectedEvent(null);
            }}
            data-testid="empty-add-event-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Event Now</span>
          </button>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="font-display font-semibold text-slate-900">
            No events found in {category}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Switch to All categories or add a new {category} event above.
          </p>
          <button
            type="button"
            onClick={() => setCategory('All')}
            className="mt-4 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            Show All Events
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEvents.map((evt) => {
            const existingPass = passes.find((p) => p.eventId === evt.id);
            return (
              <article
                key={evt.id}
                data-testid="college-event-card"
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-emerald-400 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-emerald-700">
                      {evt.isCustomEvent ? `${evt.category} · Campus Event` : evt.category}
                    </span>
                    <span>{evt.schedule}</span>
                  </div>

                  <h3 className="font-display font-bold text-base text-slate-900 mt-2 leading-snug">
                    {evt.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-2">
                    <span>{evt.organizer}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{evt.spotsAvailable} passes</span>
                    {evt.isCustomEvent && evt.organizerPhone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600">+91 {evt.organizerPhone}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-lg text-slate-900 tabular-nums">
                      ₹{evt.passPriceInr}
                    </p>
                    <p className="text-xs text-slate-500 truncate">Venue: {evt.venue}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {existingPass ? (
                      <button
                        type="button"
                        onClick={() => setShowPasses(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>View Pass</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenPassForm(evt)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>Get Student Pass</span>
                      </button>
                    )}
                    {evt.isCustomEvent && canDeleteEvent(evt) && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomEvent(evt.id)}
                        aria-label={`Remove ${evt.title} event`}
                        className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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
