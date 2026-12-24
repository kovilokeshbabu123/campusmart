import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User as FirebaseUser, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  ArrowRight,
  Bell,
  BellRing,
  CreditCard,
  Menu,
  PlusCircle,
  RefreshCw,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { BrandReferencesSection } from './components/BrandReferencesSection';
import { CampusCommunitySection } from './components/CampusCommunitySection';
import { CampusGoogleMapSection } from './components/CampusGoogleMapSection';
import { CollegeEventsSection } from './components/CollegeEventsSection';
import { LoginPage } from './components/LoginPage';
import { CampusNotifyPayload, MarketplacePreview } from './components/MarketplacePreview';
import {
  BrowserNotificationPermissionState,
  MeetingNotificationsSection,
} from './components/MeetingNotificationsSection';
import { NotificationCenterDrawer } from './components/NotificationCenterDrawer';
import { NotificationToastStack } from './components/NotificationToastStack';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { QrVerificationView } from './components/QrVerificationView';
import type { SellItemPrefill } from './components/SellItemPanel';
import { StudentToolkitSection } from './components/StudentToolkitSection';
import { useAppUpdate } from './hooks/useAppUpdate';
import { usePWAInstall } from './hooks/usePWAInstall';
import { setActiveBearerToken } from './sessionToken';
import {
  auth,
  deleteStudentProfileFromFirestore,
  fetchStudentProfileFromFirestore,
  saveStudentProfileToFirestore,
} from './firebase';
import {
  deleteMeetingFromFirestore,
  saveMeetingToFirestore,
  subscribeToMeetingsFromFirestore,
} from './firebaseSync';
import {
  BRAND_ASSETS,
  CampusNotification,
  MarketplaceCategory,
  MeetingNotification,
  QrVerificationData,
  StudentRegistration,
  addNotificationDeduplicated,
  buildNotificationFromMeeting,
  countUnreadNotifications,
  createCampusNotification,
  dismissCampusNotification,
  doesMeetingAffectStudent,
  getNotificationCategoryLabel,
  markAllNotificationsRead,
  markNotificationRead,
  mergeMeetingLists,
  parseQrVerificationSearch,
} from './video/timeline';

const STUDENT_STORAGE_KEY = 'campusmart_vemu_student_v1';
const MEETINGS_STORAGE_KEY = 'campusmart_vemu_meetings_v1';
const MEETINGS_ACK_STORAGE_KEY = 'campusmart_vemu_ack_meetings_v1';
const NOTIFICATIONS_STORAGE_KEY = 'campusmart_vemu_notifications_v1';
const NOTIF_SOUND_STORAGE_KEY = 'campusmart_vemu_notif_sound_v1';
const ALERT_PHONE_STORAGE_KEY = 'campusmart_vemu_alert_phone_v1';

function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.2);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 500);
  } catch {
    // ignore Web Audio restriction errors
  }
}

export default function App() {
  const { platform: mobilePlatform, isInstalled: isPwaInstalled } = usePWAInstall();
  const {
    currentVersion,
    latestVersion,
    updateAvailable,
    checkStatus: updateCheckStatus,
    applying: applyingUpdate,
    checkForUpdates,
    applyUpdate,
  } = useAppUpdate();
  const [qrVerification, setQrVerification] = useState<QrVerificationData | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseQrVerificationSearch(window.location.search);
  });
  const [privacyViewOpen, setPrivacyViewOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname.toLowerCase();
    return p === '/privacy' || p === '/privacy-policy';
  });

  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname.toLowerCase();
      setPrivacyViewOpen(p === '/privacy' || p === '/privacy-policy');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const redirectLegacyHash = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#exchange' || hash === '#marketplace') {
        if (window.history.replaceState) {
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#sell`);
        }
        document.getElementById('sell')?.scrollIntoView({ behavior: 'smooth' });
      }
    };
    redirectLegacyHash();
    window.addEventListener('hashchange', redirectLegacyHash);
    return () => window.removeEventListener('hashchange', redirectLegacyHash);
  }, []);

  const [panelRequest, setPanelRequest] = useState<{
    panel: 'sell' | 'register' | 'idcard' | 'checkout' | 'orders';
    nonce: number;
  } | null>(null);
  const [categoryRequest, setCategoryRequest] = useState<{
    category: Exclude<MarketplaceCategory, 'All'>;
    nonce: number;
  } | null>(null);
  const [sellPrefill, setSellPrefill] = useState<SellItemPrefill | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [googleNeedsProfile, setGoogleNeedsProfile] = useState(false);
  const [rollAuthToken, setRollAuthToken] = useState<string | null>(null);
  const [vendorToken, setVendorToken] = useState<string | null>(null);
  const [vendorConfigured, setVendorConfigured] = useState<boolean>(false);
  const [vendorStatusLoading, setVendorStatusLoading] = useState<boolean>(true);
  const [guestDismissedLogin, setGuestDismissedLogin] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' || params.get('guest') === '1';
  });
  const [loginPageOpen, setLoginPageOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1' && params.get('guest') !== '1';
  });

  const [studentProfile, setStudentProfile] = useState<StudentRegistration | null>(() => {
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

  const [apiMeetings, setApiMeetings] = useState<MeetingNotification[]>(() => {
    try {
      const raw = localStorage.getItem(MEETINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as MeetingNotification[];
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [cloudMeetings, setCloudMeetings] = useState<MeetingNotification[]>([]);
  const meetings = useMemo(
    () => mergeMeetingLists(apiMeetings, cloudMeetings),
    [apiMeetings, cloudMeetings],
  );

  const [acknowledgedMeetingIds, setAcknowledgedMeetingIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(MEETINGS_ACK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as string[];
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() => {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        return 'unsupported';
      }
      return Notification.permission as BrowserNotificationPermissionState;
    });

  const [notifications, setNotifications] = useState<CampusNotification[]>(() => {
    try {
      const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as CampusNotification[];
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const [toastQueue, setToastQueue] = useState<CampusNotification[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(NOTIF_SOUND_STORAGE_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [alertPhoneNumber, setAlertPhoneNumber] = useState<string>(() => {
    try {
      return localStorage.getItem(ALERT_PHONE_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const seenMeetingIdsRef = useRef<Set<string>>(new Set(meetings.map((m) => m.id)));
  const syncMeetingsRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const notificationsRef = useRef<CampusNotification[]>(notifications);
  notificationsRef.current = notifications;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setGoogleNeedsProfile(false);
        return;
      }

      void fetchStudentProfileFromFirestore(user.uid)
        .catch(() => null)
        .then((firestoreProfile) => {
          if (firestoreProfile) {
            setStudentProfile(firestoreProfile);
            setGoogleNeedsProfile(false);
            setLoginPageOpen(false);
          } else {
            setGoogleNeedsProfile(true);
            setLoginPageOpen(true);
          }
        });
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    setActiveBearerToken(vendorToken ?? rollAuthToken);
  }, [vendorToken, rollAuthToken]);

  useEffect(() => {
    try {
      if (studentProfile) {
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(studentProfile));
      } else {
        localStorage.removeItem(STUDENT_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [studentProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(MEETINGS_STORAGE_KEY, JSON.stringify(meetings));
    } catch {
      // ignore storage errors
    }
  }, [meetings]);

  useEffect(() => {
    try {
      localStorage.setItem(MEETINGS_ACK_STORAGE_KEY, JSON.stringify(acknowledgedMeetingIds));
    } catch {
      // ignore storage errors
    }
  }, [acknowledgedMeetingIds]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notifications));
    } catch {
      // ignore storage errors
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTIF_SOUND_STORAGE_KEY, soundEnabled ? 'on' : 'off');
    } catch {
      // ignore storage errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      if (alertPhoneNumber.trim()) {
        localStorage.setItem(ALERT_PHONE_STORAGE_KEY, alertPhoneNumber.trim());
      } else {
        localStorage.removeItem(ALERT_PHONE_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [alertPhoneNumber]);

  const dispatchBrowserNotificationForItem = useCallback((item: CampusNotification) => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      return;
    }

    const title = `${getNotificationCategoryLabel(item.category)}: ${item.title}`;
    const body = item.meta ? `${item.message} · ${item.meta}` : item.message;
    const swOptions: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: item.sourceId || item.id,
      renotify: true,
      vibrate: [180, 90, 180],
      data: { url: item.sectionHref },
    };

    const showFallback = () => {
      try {
        new Notification(title, {
          body,
          icon: '/pwa-192x192.png',
          tag: item.sourceId || item.id,
        });
      } catch {
        // Android Chrome forbids window.Notification; Service Worker handles mobile
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg && typeof reg.showNotification === 'function') {
            return reg.showNotification(title, swOptions);
          }
          showFallback();
          return undefined;
        })
        .catch(() => {
          showFallback();
        });
    } else {
      showFallback();
    }
  }, []);

  const pushCampusNotification = useCallback(
    (payload: CampusNotifyPayload & { silent?: boolean }) => {
      const next = createCampusNotification({
        category: payload.category,
        severity: payload.severity ?? 'info',
        title: payload.title,
        message: payload.message,
        sectionHref: payload.sectionHref,
        meta: payload.meta,
        sourceId: payload.sourceId,
      });

      const isDuplicate = Boolean(
        next.sourceId &&
          notificationsRef.current.some((item) => item.sourceId === next.sourceId),
      );
      if (isDuplicate) return;

      const updated = addNotificationDeduplicated(notificationsRef.current, next);
      notificationsRef.current = updated;
      setNotifications(updated);

      if (!payload.silent) {
        setToastQueue((prev) => [next, ...prev.filter((t) => t.id !== next.id)].slice(0, 3));
        window.setTimeout(() => {
          setToastQueue((prev) => prev.filter((t) => t.id !== next.id));
        }, 5500);

        if (soundEnabledRef.current) {
          playNotificationChime();
          try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              navigator.vibrate([120, 60, 120]);
            }
          } catch {
            // ignore vibration restrictions
          }
        }
        dispatchBrowserNotificationForItem(next);
      }
    },
    [dispatchBrowserNotificationForItem],
  );

  // Ensure existing stored meetings are mirrored into the unified notification feed
  useEffect(() => {
    if (meetings.length === 0) return;
    setNotifications((prev) => {
      let next = prev;
      for (const mtg of meetings) {
        if (doesMeetingAffectStudent(mtg, studentProfile?.department, studentProfile?.yearOfStudy)) {
          const mtgNotif = buildNotificationFromMeeting(
            mtg,
            acknowledgedMeetingIds.includes(mtg.id),
          );
          next = addNotificationDeduplicated(next, mtgNotif);
        }
      }
      return next;
    });
  }, [meetings, acknowledgedMeetingIds, studentProfile?.department, studentProfile?.yearOfStudy]);

  const notifyForNewMeetings = useCallback(
    (incomingMeetings: readonly MeetingNotification[]) => {
      for (const mtg of incomingMeetings) {
        if (!seenMeetingIdsRef.current.has(mtg.id)) {
          seenMeetingIdsRef.current.add(mtg.id);
          if (
            doesMeetingAffectStudent(mtg, studentProfile?.department, studentProfile?.yearOfStudy)
          ) {
            const mtgNotif = buildNotificationFromMeeting(mtg);
            pushCampusNotification({
              category: mtgNotif.category,
              severity: mtgNotif.severity,
              title: mtgNotif.title,
              message: mtgNotif.message,
              sectionHref: mtgNotif.sectionHref,
              meta: mtgNotif.meta,
              sourceId: mtgNotif.sourceId,
            });
          }
        }
      }
    },
    [studentProfile?.department, studentProfile?.yearOfStudy, pushCampusNotification],
  );

  const notifyForNewMeetingsRef = useRef(notifyForNewMeetings);
  notifyForNewMeetingsRef.current = notifyForNewMeetings;

  useEffect(() => {
    let active = true;
    const syncMeetings = async () => {
      try {
        const res = await fetch('/api/meetings', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          meetings?: MeetingNotification[];
        } | null;
        if (!active || !data?.ok || !Array.isArray(data.meetings)) return;

        notifyForNewMeetingsRef.current(data.meetings);
        setApiMeetings(data.meetings);
      } catch {
        // Keep cached local meetings if offline
      }
    };

    syncMeetingsRef.current = syncMeetings;
    void syncMeetings();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncMeetings();
      }
    }, 15000);

    const onFocus = () => {
      void syncMeetings();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncMeetings();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      active = false;
      syncMeetingsRef.current = () => Promise.resolve();
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToMeetingsFromFirestore(
      (nextCloudMeetings) => {
        notifyForNewMeetingsRef.current(nextCloudMeetings);
        setCloudMeetings(nextCloudMeetings);
      },
      () => {
        // keep /api/meetings and cached local meetings if offline
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;
    void fetch('/api/vendor/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; configured?: boolean } | null) => {
        if (active && data?.ok) {
          setVendorConfigured(Boolean(data.configured));
        }
      })
      .catch(() => {
        // ignore offline status lookup
      })
      .finally(() => {
        if (active) setVendorStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRequestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result as BrowserNotificationPermissionState);
    } catch {
      setNotificationPermission('denied');
    }
  };

  const handleCreateMeeting = async (meeting: MeetingNotification) => {
    if (!vendorToken) {
      throw new Error('Unlock the staff passcode before publishing an HOD or Principal circular.');
    }
    const res = await fetch('/api/meetings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${vendorToken}`,
      },
      body: JSON.stringify(meeting),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      meeting?: MeetingNotification;
      error?: string;
    } | null;
    if (res.status === 401) {
      setVendorToken(null);
    }
    if (!res.ok || !data?.ok || !data.meeting) {
      throw new Error(data?.error ?? 'Could not broadcast official meeting circular.');
    }
    const savedMeeting = data.meeting;
    seenMeetingIdsRef.current.add(savedMeeting.id);
    setApiMeetings((prev) => [savedMeeting, ...prev.filter((m) => m.id !== savedMeeting.id)]);
    if (
      firebaseUser?.emailVerified &&
      firebaseUser.email === 'kovilokeshbabu123@gmail.com'
    ) {
      void saveMeetingToFirestore(firebaseUser.uid, savedMeeting).catch(() => {});
    }
    const mtgNotif = buildNotificationFromMeeting(savedMeeting);
    pushCampusNotification({
      category: mtgNotif.category,
      severity: mtgNotif.severity,
      title: mtgNotif.title,
      message: mtgNotif.message,
      sectionHref: mtgNotif.sectionHref,
      meta: mtgNotif.meta,
      sourceId: mtgNotif.sourceId,
    });
    void syncMeetingsRef.current();
  };

  const handleAcknowledgeMeeting = (id: string) => {
    setAcknowledgedMeetingIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setNotifications((prev) =>
      prev.map((item) =>
        item.sourceId === `meeting:${id}` ? { ...item, read: true } : item,
      ),
    );
  };

  const handleDeleteMeeting = async (id: string) => {
    if (!vendorToken) {
      throw new Error('Unlock the staff passcode before deleting an official circular.');
    }
    const res = await fetch(`/api/meetings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${vendorToken}`,
      },
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (res.status === 401) {
      setVendorToken(null);
    }
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error ?? 'Could not remove official meeting circular.');
    }
    setApiMeetings((prev) => prev.filter((m) => m.id !== id));
    setCloudMeetings((prev) => prev.filter((m) => m.id !== id));
    setAcknowledgedMeetingIds((prev) => prev.filter((item) => item !== id));
    if (
      firebaseUser?.emailVerified &&
      firebaseUser.email === 'kovilokeshbabu123@gmail.com'
    ) {
      void deleteMeetingFromFirestore(id).catch(() => {});
    }
  };

  const unreadRelevantMeetings = useMemo(
    () =>
      meetings.filter(
        (m) =>
          !acknowledgedMeetingIds.includes(m.id) &&
          doesMeetingAffectStudent(m, studentProfile?.department, studentProfile?.yearOfStudy),
      ),
    [meetings, acknowledgedMeetingIds, studentProfile?.department, studentProfile?.yearOfStudy],
  );

  const unreadNotificationsCount = useMemo(
    () => countUnreadNotifications(notifications),
    [notifications],
  );

  const navigateFromNotification = useCallback((notif: CampusNotification) => {
    setNotifications((prev) => markNotificationRead(prev, notif.id));
    setToastQueue((prev) => prev.filter((t) => t.id !== notif.id));
    setNotificationDrawerOpen(false);
    const rawTargetId = notif.sectionHref.replace(/^#/, '');
    const targetId =
      rawTargetId === 'marketplace' || rawTargetId === 'exchange' ? 'sell' : rawTargetId;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const isAuthenticated = Boolean(firebaseUser && !googleNeedsProfile) || Boolean(rollAuthToken);

  const handleProfileChange = (nextProfile: StudentRegistration | null) => {
    setStudentProfile(nextProfile);
    if (!nextProfile) {
      if (firebaseUser) {
        void deleteStudentProfileFromFirestore(firebaseUser.uid).catch(() => {
          // Error already logged by handleFirestoreError
        });
      }
      return;
    }

    if (firebaseUser) {
      void saveStudentProfileToFirestore(
        firebaseUser.uid,
        firebaseUser.email ?? '',
        nextProfile,
      ).catch(() => {
        // Error already logged by handleFirestoreError
      });
    } else if (rollAuthToken) {
      void fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rollAuthToken}`,
        },
        body: JSON.stringify(nextProfile),
      }).catch(() => {
        // Keep local profile synced if offline
      });
    }
  };

  const handleSignOut = async () => {
    setRollAuthToken(null);
    setVendorToken(null);
    setGoogleNeedsProfile(false);
    setStudentProfile(null);
    setAlertPhoneNumber('');
    setGuestDismissedLogin(false);
    setMobileNavOpen(false);
    setLoginPageOpen(true);
    try {
      localStorage.removeItem(STUDENT_STORAGE_KEY);
      localStorage.removeItem(ALERT_PHONE_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    if (firebaseUser) {
      try {
        await signOut(auth);
      } catch {
        // ignore sign out failure
      }
    }
  };

  const openMarketplacePanel = (panel: 'sell' | 'register' | 'idcard' | 'checkout' | 'orders') => {
    setPanelRequest((prev) => ({ panel, nonce: (prev?.nonce ?? 0) + 1 }));
    const el = document.getElementById('sell');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenPrefilledSell = (prefill: SellItemPrefill) => {
    setSellPrefill({ ...prefill, nonce: Date.now() });
    const el = document.getElementById('sell');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (privacyViewOpen) {
    return (
      <>
        <PrivacyPolicyView
          onBack={() => {
            setPrivacyViewOpen(false);
            if (typeof window !== 'undefined' && window.history.pushState) {
              window.history.pushState({}, '', '/');
            }
          }}
        />
        <AppUpdateBanner />
      </>
    );
  }

  if (qrVerification) {
    return (
      <>
        <QrVerificationView
          data={qrVerification}
          onBackToStorefront={() => {
            setQrVerification(null);
            if (typeof window !== 'undefined' && window.history.replaceState) {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
        />
        <AppUpdateBanner />
      </>
    );
  }

  const shouldShowLoginPage =
    loginPageOpen && (!isAuthenticated || googleNeedsProfile) && !guestDismissedLogin;

  if (shouldShowLoginPage || (loginPageOpen && !guestDismissedLogin && !isAuthenticated)) {
    return (
      <>
        <LoginPage
          googleUserPendingProfile={googleNeedsProfile ? firebaseUser : null}
          onGoogleLoginSuccess={(user) => {
            setFirebaseUser(user);
          }}
          onGoogleProfileCompleted={(profile) => {
            setStudentProfile(profile);
            setGoogleNeedsProfile(false);
            setLoginPageOpen(false);
            pushCampusNotification({
              category: 'Account',
              severity: 'success',
              title: 'CampusMart Profile Saved',
              message: `${profile.department} · ${profile.yearOfStudy} alerts synced with CampusMart.`,
              sectionHref: '#campus-hero',
              meta: 'Google Verified',
            });
          }}
          onRollLoginSuccess={(profile, token) => {
            setRollAuthToken(token);
            setStudentProfile(profile);
            setGuestDismissedLogin(false);
            setLoginPageOpen(false);
            pushCampusNotification({
              category: 'Account',
              severity: 'success',
              title: 'Signed In to CampusMart',
              message: `${profile.department} alerts active for your classes and campus orders.`,
              sectionHref: '#campus-hero',
              meta: profile.yearOfStudy,
            });
          }}
          onContinueAsGuest={() => {
            setGuestDismissedLogin(true);
            setLoginPageOpen(false);
          }}
        />
        <AppUpdateBanner />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-slate-900 flex flex-col">
      {mapsQuotaExceeded && (
        <div
          role="status"
          data-testid="gmp-quota-banner"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F8FAF9]/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#campus-hero"
            className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 group"
          >
            <div className="w-8 h-8 rounded-lg bg-white p-1 border border-slate-200 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src={BRAND_ASSETS.officialEmblem}
                alt="VEMU Institute of Technology emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <span>CampusMart</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#sell"
              className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Sell &amp; Rent
            </a>
            <a
              href="#college-events"
              className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Event Pass
            </a>
            <a
              href="#meeting-notifications"
              data-testid="nav-meetings-link"
              className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              {unreadRelevantMeetings.length > 0
                ? `Meetings (${unreadRelevantMeetings.length})`
                : 'Meetings'}
            </a>
            <a
              href="#student-toolkit"
              className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Toolkit
            </a>
            <a
              href="#campus-hub"
              className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Community
            </a>
            <a
              href="#campus-google-map"
              data-testid="nav-campus-map-link"
              className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Campus Map
            </a>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                data-testid="nav-signout-btn"
                className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGuestDismissedLogin(false);
                  setLoginPageOpen(true);
                }}
                data-testid="nav-signin-btn"
                className="hover:text-emerald-700 underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Login
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationDrawerOpen(true)}
              aria-label={
                unreadNotificationsCount > 0
                  ? `Open notifications (${unreadNotificationsCount} unread)`
                  : 'Open notifications'
              }
              aria-expanded={notificationDrawerOpen}
              data-testid="header-notifications-btn"
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white hover:border-emerald-600 text-slate-700 hover:text-emerald-700 transition-colors cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span
                  data-testid="header-notifications-badge"
                  className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums"
                >
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => openMarketplacePanel('sell')}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sell an Item</span>
              <span className="sm:hidden">Sell</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              data-testid="mobile-nav-toggle-btn"
              className="md:hidden w-9 h-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:border-emerald-500 cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-200 bg-white px-6 py-3 flex flex-col gap-2 text-sm font-medium text-slate-700"
          >
            {[
              { href: '#campus-hero', label: 'Campus Home' },
              { href: '#sell', label: 'Sell & Rent' },
              { href: '#college-events', label: 'Event Pass' },
              {
                href: '#meeting-notifications',
                label:
                  unreadRelevantMeetings.length > 0
                    ? `Meetings (${unreadRelevantMeetings.length})`
                    : 'Meetings',
              },
              { href: '#student-toolkit', label: 'Toolkit' },
              { href: '#campus-hub', label: 'Community Hub' },
              { href: '#campus-google-map', label: 'Campus Map' },
              { href: '#brand-assets', label: 'VEMU Identity' },
            ].map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="py-1.5 hover:text-emerald-700 transition-colors"
              >
                {item.label}
              </a>
            ))}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="text-left py-1.5 text-emerald-700 font-semibold cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setGuestDismissedLogin(false);
                  setLoginPageOpen(true);
                }}
                className="text-left py-1.5 text-emerald-700 font-semibold cursor-pointer"
              >
                Student Login
              </button>
            )}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6">
        {unreadRelevantMeetings.length > 0 && (
          <div
            role="status"
            data-testid="live-meeting-alert-banner"
            className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-mono font-semibold text-rose-800">
                  {unreadRelevantMeetings[0].authority} Meeting Notification ·{' '}
                  {unreadRelevantMeetings[0].department} · {unreadRelevantMeetings[0].schedule}
                </p>
                <p className="text-sm font-display font-bold text-slate-900 truncate">
                  {unreadRelevantMeetings[0].title}
                </p>
                <p className="text-xs text-slate-700 truncate">
                  Venue: {unreadRelevantMeetings[0].venue} · Called by{' '}
                  {unreadRelevantMeetings[0].issuerName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href="#meeting-notifications"
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {unreadRelevantMeetings.length > 1
                  ? `View All (${unreadRelevantMeetings.length})`
                  : 'View Circular'}
              </a>
              <button
                type="button"
                data-testid="banner-acknowledge-meeting-btn"
                onClick={() => handleAcknowledgeMeeting(unreadRelevantMeetings[0].id)}
                className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-100 text-rose-900 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Acknowledge
              </button>
            </div>
          </div>
        )}

        {/* Storefront Hero + Full-Width 4-Column Quick Access Strip */}
        <section id="campus-hero" className="pt-10 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-emerald-700">
                VEMU Institute of Technology · P. Kothakota
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mt-2.5 leading-[1.08] text-balance">
                Sell Smart. Buy Easy. Share More.
              </h1>
              <p className="text-base text-slate-600 mt-4 max-w-lg leading-relaxed">
                Exclusively for VEMU Institute of Technology students — buy, sell, and rent
                textbooks, lab aprons, drafters, and calculators (₹20–₹100) with clear return dates.
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-7">
                <button
                  type="button"
                  onClick={() => openMarketplacePanel('sell')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Sell or Rent Item</span>
                </button>

                <a
                  href="#sell"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-slate-300 hover:border-emerald-600 text-slate-900 font-display font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  <span>Browse Sell &amp; Rent</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>

              <div className="mt-7 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-slate-700 whitespace-nowrap">
                  ₹20–₹100 Student Prices · Return Date Tracking
                </span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">7 VEMU Block Pickups</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">Event Passes &amp; Digital ID</span>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0">
              <div className="relative w-full h-full lg:min-h-[320px] aspect-[16/10] lg:aspect-auto rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-sm">
                <img
                  src={BRAND_ASSETS.campusPhoto}
                  alt="VEMU Institute of Technology campus in P. Kothakota"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-xl bg-white p-1.5 shrink-0 flex items-center justify-center shadow-sm">
                      <img
                        src={BRAND_ASSETS.officialEmblem}
                        alt="Official VEMU Institute of Technology emblem"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 text-white">
                      <p className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
                        VEMU INSTITUTE OF TECHNOLOGY
                      </p>
                      <p className="text-xs text-emerald-300 mt-0.5 truncate">
                        CampusMart · Verified Student Portal
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Quick Access Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            <button
              type="button"
              onClick={() => openMarketplacePanel('idcard')}
              className="group text-left bg-white border border-slate-200 hover:border-emerald-500 rounded-xl p-4 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-slate-900">Student ID Card</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  Issue &amp; verify QR campus ID with SMS
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openMarketplacePanel('register')}
              className="group text-left bg-white border border-slate-200 hover:border-emerald-500 rounded-xl p-4 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-slate-900">
                  Student Registration
                </p>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  Link VEMU roll number, +91 mobile &amp; optional UPI
                </p>
              </div>
            </button>

            <a
              href="#college-events"
              className="group text-left bg-white border border-slate-200 hover:border-emerald-500 rounded-xl p-4 transition-all duration-150 hover:-translate-y-0.5 flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors">
                <Ticket className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-slate-900">College Event Pass</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  Host club events &amp; scan gate QR passes
                </p>
              </div>
            </a>

            <PWAInstallButton
              variant="quick-card"
              studentPhoneNumber={studentProfile?.phoneNumber ?? ''}
            />
          </div>
        </section>

        <MarketplacePreview
          externalPanelRequest={panelRequest}
          externalCategoryRequest={categoryRequest}
          sellPrefill={sellPrefill}
          studentProfile={studentProfile}
          onStudentProfileChange={handleProfileChange}
          onNotify={pushCampusNotification}
          firebaseUser={
            firebaseUser
              ? {
                  uid: firebaseUser.uid,
                  emailVerified: firebaseUser.emailVerified,
                  email: firebaseUser.email,
                }
              : null
          }
          onRequestGoogleSignIn={() => {
            setGuestDismissedLogin(false);
            setLoginPageOpen(true);
          }}
        />
        <CollegeEventsSection
          studentProfile={studentProfile}
          onNotify={pushCampusNotification}
          firebaseUser={
            firebaseUser
              ? {
                  uid: firebaseUser.uid,
                  emailVerified: firebaseUser.emailVerified,
                  email: firebaseUser.email,
                }
              : null
          }
          onRequestGoogleSignIn={() => {
            setGuestDismissedLogin(false);
            setLoginPageOpen(true);
          }}
        />
        <MeetingNotificationsSection
          meetings={meetings}
          acknowledgedIds={acknowledgedMeetingIds}
          studentProfile={studentProfile}
          notificationPermission={notificationPermission}
          vendorToken={vendorToken}
          vendorConfigured={vendorConfigured}
          vendorStatusLoading={vendorStatusLoading}
          onVendorAuthenticated={(token) => {
            setVendorToken(token);
            setVendorConfigured(true);
          }}
          onRequestNotificationPermission={handleRequestNotificationPermission}
          onCreateMeeting={handleCreateMeeting}
          onAcknowledgeMeeting={handleAcknowledgeMeeting}
          onDeleteMeeting={handleDeleteMeeting}
        />
        <StudentToolkitSection onNotify={pushCampusNotification} />
        <CampusCommunitySection
          studentProfile={studentProfile}
          onFulfillSellRequest={handleOpenPrefilledSell}
          onNotify={pushCampusNotification}
          firebaseUser={
            firebaseUser
              ? {
                  uid: firebaseUser.uid,
                  emailVerified: firebaseUser.emailVerified,
                  email: firebaseUser.email,
                }
              : null
          }
          onRequestGoogleSignIn={() => {
            setGuestDismissedLogin(false);
            setLoginPageOpen(true);
          }}
        />
        <CampusGoogleMapSection />
        <BrandReferencesSection />
        <PWAInstallButton
          variant="banner"
          studentPhoneNumber={studentProfile?.phoneNumber ?? ''}
        />
      </main>

      <NotificationToastStack
        toasts={toastQueue}
        onDismissToast={(id) => setToastQueue((prev) => prev.filter((t) => t.id !== id))}
        onSelectToast={navigateFromNotification}
      />

      <NotificationCenterDrawer
        isOpen={notificationDrawerOpen}
        notifications={notifications}
        notificationPermission={notificationPermission}
        mobilePlatform={mobilePlatform}
        isPwaInstalled={isPwaInstalled}
        alertPhoneNumber={alertPhoneNumber}
        onAlertPhoneChange={setAlertPhoneNumber}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onRequestNotificationPermission={handleRequestNotificationPermission}
        onSendTestMobileAlert={() => {
          pushCampusNotification({
            category: 'Meetings',
            severity: 'info',
            title: 'Test Mobile Phone Alert',
            message:
              'CampusMart mobile notifications, chime, and vibration are active on your device.',
            sectionHref: '#campus-hero',
            meta: mobilePlatform === 'ios' ? 'iPhone Alert' : 'Android / Mobile',
          });
        }}
        onMarkRead={(id) => setNotifications((prev) => markNotificationRead(prev, id))}
        onMarkAllRead={() => setNotifications((prev) => markAllNotificationsRead(prev))}
        onDismiss={(id) => setNotifications((prev) => dismissCampusNotification(prev, id))}
        onClearAll={() => {
          setNotifications([]);
          setToastQueue([]);
        }}
        onNavigateToSection={navigateFromNotification}
        onClose={() => setNotificationDrawerOpen(false)}
      />

      <OfflineIndicator />
      <AppUpdateBanner />

      {/* Institutional Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-slate-500">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="font-display font-bold text-sm text-slate-900">CampusMart</p>
              <span data-testid="footer-app-version" className="font-mono text-[11px] text-slate-500">
                v{currentVersion}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <button
                type="button"
                disabled={updateCheckStatus === 'checking' || applyingUpdate}
                onClick={() => {
                  if (updateAvailable) {
                    void applyUpdate();
                  } else {
                    void checkForUpdates();
                  }
                }}
                data-testid="footer-check-updates-btn"
                className={`inline-flex items-center gap-1 text-[11px] transition-colors cursor-pointer disabled:cursor-wait ${
                  updateAvailable
                    ? 'text-emerald-700 font-semibold hover:text-emerald-800'
                    : 'text-slate-500 font-medium hover:text-emerald-700'
                }`}
              >
                <RefreshCw
                  className={`w-3 h-3 ${updateCheckStatus === 'checking' || applyingUpdate ? 'animate-spin' : ''}`}
                />
                <span>
                  {applyingUpdate
                    ? 'Updating...'
                    : updateAvailable
                      ? latestVersion !== currentVersion
                        ? `Update to v${latestVersion}`
                        : 'Update now'
                      : updateCheckStatus === 'checking'
                        ? 'Checking...'
                        : updateCheckStatus === 'up-to-date'
                          ? 'Up to date'
                          : updateCheckStatus === 'error'
                            ? 'Retry update check'
                            : 'Check for updates'}
                </span>
              </button>
            </div>
            <p className="mt-1">
              Exclusively for VEMU Institute of Technology · P. Kothakota, Tirupati–Chittoor
              Highway, AP - 517 112
            </p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 font-medium text-slate-600">
            <a href="#sell" className="hover:text-emerald-700 transition-colors">
              Sell &amp; Rent
            </a>
            <a href="#college-events" className="hover:text-emerald-700 transition-colors">
              Event Pass
            </a>
            <a href="#meeting-notifications" className="hover:text-emerald-700 transition-colors">
              Meetings
            </a>
            <a href="#student-toolkit" className="hover:text-emerald-700 transition-colors">
              Toolkit
            </a>
            <a href="#campus-hub" className="hover:text-emerald-700 transition-colors">
              Community
            </a>
            <a href="#campus-google-map" className="hover:text-emerald-700 transition-colors">
              Campus Map
            </a>
            <a href="#brand-assets" className="hover:text-emerald-700 transition-colors">
              VEMU Identity
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                setPrivacyViewOpen(true);
                if (typeof window !== 'undefined' && window.history.pushState) {
                  window.history.pushState({}, '', '/privacy');
                }
              }}
              data-testid="footer-privacy-link"
              className="hover:text-emerald-700 transition-colors"
            >
              Privacy Policy
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
