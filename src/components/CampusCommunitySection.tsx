import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAMPUS_PICKUP_SPOTS,
  ItemRequestPost,
  LostFoundKind,
  LostFoundPost,
  MARKETPLACE_CATEGORIES,
  MAX_LISTING_PRICE_INR,
  MIN_LISTING_PRICE_INR,
  MarketplaceCategory,
  STUDY_YEARS,
  StudentRegistration,
  StudyNotePost,
  VEMU_DEPARTMENTS,
  buildLostFoundSmsMessage,
  buildRequestFulfillSmsMessage,
  buildSmsUri,
  buildWhatsAppUri,
  formatReturnDateLabel,
  getIsoDateDaysFromNow,
  sanitizeHttpUrl,
  validateAndCreateItemRequest,
  validateAndCreateLostFoundPost,
  validateAndCreateStudyNote,
} from '../video/timeline';
import type { CampusNotifyPayload } from './MarketplacePreview';
import type { SellItemPrefill } from './SellItemPanel';
import {
  deleteItemRequestFromFirestore,
  deleteLostFoundFromFirestore,
  deleteStudyNoteFromFirestore,
  saveItemRequestToFirestore,
  saveLostFoundToFirestore,
  saveStudyNoteToFirestore,
  subscribeToItemRequestsFromFirestore,
  subscribeToLostFoundFromFirestore,
  subscribeToStudyNotesFromFirestore,
  updateItemRequestStatusFirestore,
  updateLostFoundResolvedFirestore,
} from '../firebaseSync';

const REQUESTS_STORAGE_KEY = 'campusmart_vemu_requests_v1';
const LOST_FOUND_STORAGE_KEY = 'campusmart_vemu_lost_found_v1';
const STUDY_NOTES_STORAGE_KEY = 'campusmart_vemu_study_notes_v1';
const ADMIN_EMAIL = 'kovilokeshbabu123@gmail.com';

type HubTab = 'requests' | 'lost-found' | 'notes';

interface CampusCommunitySectionProps {
  studentProfile: StudentRegistration | null;
  onFulfillSellRequest: (prefill: SellItemPrefill) => void;
  onNotify?: (payload: CampusNotifyPayload) => void;
  firebaseUser?: { uid: string; emailVerified: boolean; email: string | null } | null;
  onRequestGoogleSignIn?: () => void;
}

const HUB_CATEGORIES = MARKETPLACE_CATEGORIES.filter(
  (c): c is Exclude<MarketplaceCategory, 'All'> => c !== 'All',
);

export function CampusCommunitySection({
  studentProfile,
  onFulfillSellRequest,
  onNotify,
  firebaseUser = null,
  onRequestGoogleSignIn,
}: CampusCommunitySectionProps) {
  const [activeTab, setActiveTab] = useState<HubTab>('requests');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [requests, setRequests] = useState<ItemRequestPost[]>(() => {
    try {
      const raw = localStorage.getItem(REQUESTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [lostFoundPosts, setLostFoundPosts] = useState<LostFoundPost[]>(() => {
    try {
      const raw = localStorage.getItem(LOST_FOUND_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [studyNotes, setStudyNotes] = useState<StudyNotePost[]>(() => {
    try {
      const raw = localStorage.getItem(STUDY_NOTES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [cloudRequests, setCloudRequests] = useState<ItemRequestPost[]>([]);
  const [cloudLostFound, setCloudLostFound] = useState<LostFoundPost[]>([]);
  const [cloudNotes, setCloudNotes] = useState<StudyNotePost[]>([]);
  const [hubSyncNotice, setHubSyncNotice] = useState<string | null>(null);
  const [syncingHub, setSyncingHub] = useState(false);

  // Filters
  const [lfFilter, setLfFilter] = useState<'All' | 'Lost' | 'Found' | 'Active'>('All');
  const [noteDeptFilter, setNoteDeptFilter] = useState<string>('All');

  // Shared student identity inputs (always empty when signed out)
  const [contactName, setContactName] = useState(() => studentProfile?.fullName ?? '');
  const [contactPhone, setContactPhone] = useState(() => studentProfile?.phoneNumber ?? '');
  const [contactDept, setContactDept] = useState(() =>
    studentProfile ? `${studentProfile.department} · ${studentProfile.yearOfStudy}` : 'CSE · 2nd Year',
  );

  // Item request form fields
  const [reqTitle, setReqTitle] = useState('');
  const [reqCategory, setReqCategory] = useState<Exclude<MarketplaceCategory, 'All'>>(
    HUB_CATEGORIES[0],
  );
  const [reqPickupSpot, setReqPickupSpot] = useState<string>(CAMPUS_PICKUP_SPOTS[2]);
  const [reqBudget, setReqBudget] = useState('60');
  const [reqReturnDate, setReqReturnDate] = useState('');
  const [reqError, setReqError] = useState<string | null>(null);
  const todayIso = getIsoDateDaysFromNow(0);

  // Lost & found form fields
  const [lfKind, setLfKind] = useState<LostFoundKind>('Lost');
  const [lfItemName, setLfItemName] = useState('');
  const [lfLocation, setLfLocation] = useState<string>(CAMPUS_PICKUP_SPOTS[4]);
  const [lfDescription, setLfDescription] = useState('');
  const [lfError, setLfError] = useState<string | null>(null);

  // Study note form fields
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubjectCode, setNoteSubjectCode] = useState('');
  const [noteDept, setNoteDept] = useState<string>(VEMU_DEPARTMENTS[0]);
  const [noteYear, setNoteYear] = useState<string>(STUDY_YEARS[1]);
  const [noteSummary, setNoteSummary] = useState('');
  const [noteUrl, setNoteUrl] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  useEffect(() => {
    if (studentProfile) {
      setContactName((prev) => prev || studentProfile.fullName);
      setContactPhone((prev) => prev || studentProfile.phoneNumber);
      setContactDept(`${studentProfile.department} · ${studentProfile.yearOfStudy}`);
      setNoteDept(studentProfile.department);
      setNoteYear(studentProfile.yearOfStudy);
    } else {
      setContactName('');
      setContactPhone('');
    }
  }, [studentProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(REQUESTS_STORAGE_KEY, JSON.stringify(requests));
    } catch {
      // ignore storage errors
    }
  }, [requests]);

  useEffect(() => {
    try {
      localStorage.setItem(LOST_FOUND_STORAGE_KEY, JSON.stringify(lostFoundPosts));
    } catch {
      // ignore storage errors
    }
  }, [lostFoundPosts]);

  useEffect(() => {
    try {
      localStorage.setItem(STUDY_NOTES_STORAGE_KEY, JSON.stringify(studyNotes));
    } catch {
      // ignore storage errors
    }
  }, [studyNotes]);

  useEffect(() => {
    const unsubReq = subscribeToItemRequestsFromFirestore(setCloudRequests, () => {});
    const unsubLf = subscribeToLostFoundFromFirestore(setCloudLostFound, () => {});
    const unsubNotes = subscribeToStudyNotesFromFirestore(setCloudNotes, () => {});
    return () => {
      unsubReq();
      unsubLf();
      unsubNotes();
    };
  }, []);

  const isGoogleVerified = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isAdminUser = Boolean(isGoogleVerified && firebaseUser?.email === ADMIN_EMAIL);
  const canManagePost = (ownerUid?: string) =>
    !ownerUid || isAdminUser || ownerUid === firebaseUser?.uid;

  const mergedRequests = useMemo(() => {
    const map = new Map<string, ItemRequestPost>();
    for (const r of cloudRequests) map.set(r.id, r);
    for (const r of requests) map.set(r.id, r);
    return Array.from(map.values());
  }, [cloudRequests, requests]);

  const mergedLostFound = useMemo(() => {
    const map = new Map<string, LostFoundPost>();
    for (const p of cloudLostFound) map.set(p.id, p);
    for (const p of lostFoundPosts) map.set(p.id, p);
    return Array.from(map.values());
  }, [cloudLostFound, lostFoundPosts]);

  const mergedNotes = useMemo(() => {
    const map = new Map<string, StudyNotePost>();
    for (const n of cloudNotes) map.set(n.id, n);
    for (const n of studyNotes) map.set(n.id, n);
    return Array.from(map.values());
  }, [cloudNotes, studyNotes]);

  const localOnlyHubCount = useMemo(() => {
    const reqIds = new Set(cloudRequests.map((r) => r.id));
    const lfIds = new Set(cloudLostFound.map((p) => p.id));
    const noteIds = new Set(cloudNotes.map((n) => n.id));
    return (
      requests.filter((r) => !r.ownerUid && !reqIds.has(r.id)).length +
      lostFoundPosts.filter((p) => !p.ownerUid && !lfIds.has(p.id)).length +
      studyNotes.filter((n) => !n.ownerUid && !noteIds.has(n.id)).length
    );
  }, [cloudRequests, cloudLostFound, cloudNotes, requests, lostFoundPosts, studyNotes]);

  const handleSyncLocalHubToCloud = async () => {
    if (!isGoogleVerified || !firebaseUser) return;
    setSyncingHub(true);
    setHubSyncNotice(null);
    let count = 0;
    try {
      const reqCloudIds = new Set(cloudRequests.map((r) => r.id));
      const lfCloudIds = new Set(cloudLostFound.map((p) => p.id));
      const noteCloudIds = new Set(cloudNotes.map((n) => n.id));
      const syncedReqIds = new Set<string>();
      const syncedLfIds = new Set<string>();
      const syncedNoteIds = new Set<string>();

      for (const r of requests) {
        if (!r.ownerUid && !reqCloudIds.has(r.id)) {
          await saveItemRequestToFirestore(firebaseUser.uid, r);
          syncedReqIds.add(r.id);
          count += 1;
        }
      }
      for (const p of lostFoundPosts) {
        if (!p.ownerUid && !lfCloudIds.has(p.id)) {
          await saveLostFoundToFirestore(firebaseUser.uid, p);
          syncedLfIds.add(p.id);
          count += 1;
        }
      }
      for (const n of studyNotes) {
        if (!n.ownerUid && !noteCloudIds.has(n.id)) {
          await saveStudyNoteToFirestore(firebaseUser.uid, n);
          syncedNoteIds.add(n.id);
          count += 1;
        }
      }
      if (syncedReqIds.size > 0) {
        setRequests((prev) =>
          prev.map((r) => (syncedReqIds.has(r.id) ? { ...r, ownerUid: firebaseUser.uid } : r)),
        );
      }
      if (syncedLfIds.size > 0) {
        setLostFoundPosts((prev) =>
          prev.map((p) => (syncedLfIds.has(p.id) ? { ...p, ownerUid: firebaseUser.uid } : p)),
        );
      }
      if (syncedNoteIds.size > 0) {
        setStudyNotes((prev) =>
          prev.map((n) => (syncedNoteIds.has(n.id) ? { ...n, ownerUid: firebaseUser.uid } : n)),
        );
      }
      setHubSyncNotice(`Synced ${count} community post${count === 1 ? '' : 's'} to all devices.`);
    } catch {
      setHubSyncNotice('Could not sync community posts right now. Please try again.');
    } finally {
      setSyncingHub(false);
    }
  };

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedRequests.filter((r) => {
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.pickupSpot.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
      );
    });
  }, [mergedRequests, searchQuery]);

  const filteredLostFound = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedLostFound.filter((p) => {
      if (lfFilter === 'Lost' && p.kind !== 'Lost') return false;
      if (lfFilter === 'Found' && p.kind !== 'Found') return false;
      if (lfFilter === 'Active' && p.resolved) return false;
      if (!q) return true;
      return (
        p.itemName.toLowerCase().includes(q) ||
        p.locationSpot.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [mergedLostFound, lfFilter, searchQuery]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedNotes.filter((n) => {
      if (noteDeptFilter !== 'All' && n.department !== noteDeptFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.subjectCode.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        n.department.toLowerCase().includes(q)
      );
    });
  }, [mergedNotes, noteDeptFilter, searchQuery]);

  const handleSubmitRequest = (e: FormEvent) => {
    e.preventDefault();
    const res = validateAndCreateItemRequest({
      title: reqTitle,
      category: reqCategory,
      maxBudgetInr: Number(reqBudget),
      pickupSpot: reqPickupSpot,
      returnByDate: reqReturnDate || undefined,
      minReturnDate: todayIso,
      requesterName: contactName,
      requesterPhone: contactPhone,
      department: contactDept,
    });
    if (!res.ok) {
      setReqError(res.error);
      return;
    }
    setReqError(null);
    const taggedReq: ItemRequestPost =
      isGoogleVerified && firebaseUser ? { ...res.request, ownerUid: firebaseUser.uid } : res.request;
    setRequests((prev) => [taggedReq, ...prev]);
    if (isGoogleVerified && firebaseUser) {
      void saveItemRequestToFirestore(firebaseUser.uid, taggedReq).catch(() => {
        setHubSyncNotice('Saved locally, but cloud sync failed. Check your connection.');
      });
    }
    setReqTitle('');
    setReqBudget('60');
    setReqReturnDate('');
    setShowCreateForm(false);
    onNotify?.({
      category: 'Campus Hub',
      severity: 'info',
      title: `Wanted Request · ${res.request.title}`,
      message: `Max ₹${res.request.maxBudgetInr} at ${res.request.pickupSpot} (${res.request.department}).`,
      sectionHref: '#campus-hub',
      meta: res.request.category,
      sourceId: `req:${res.request.id}`,
    });
  };

  const handleSubmitLostFound = (e: FormEvent) => {
    e.preventDefault();
    const res = validateAndCreateLostFoundPost({
      kind: lfKind,
      itemName: lfItemName,
      locationSpot: lfLocation,
      description: lfDescription,
      reporterName: contactName,
      reporterPhone: contactPhone,
    });
    if (!res.ok) {
      setLfError(res.error);
      return;
    }
    setLfError(null);
    const taggedPost: LostFoundPost =
      isGoogleVerified && firebaseUser ? { ...res.post, ownerUid: firebaseUser.uid } : res.post;
    setLostFoundPosts((prev) => [taggedPost, ...prev]);
    if (isGoogleVerified && firebaseUser) {
      void saveLostFoundToFirestore(firebaseUser.uid, taggedPost).catch(() => {
        setHubSyncNotice('Saved locally, but cloud sync failed. Check your connection.');
      });
    }
    setLfItemName('');
    setLfDescription('');
    setShowCreateForm(false);
    onNotify?.({
      category: 'Campus Hub',
      severity: res.post.kind === 'Lost' ? 'warning' : 'success',
      title: `${res.post.kind}: ${res.post.itemName}`,
      message: `${res.post.locationSpot} — ${res.post.description}`,
      sectionHref: '#campus-hub',
      meta: res.post.kind === 'Lost' ? 'Lost Alert' : 'Found Item',
      sourceId: `lf:${res.post.id}`,
    });
  };

  const handleSubmitNote = (e: FormEvent) => {
    e.preventDefault();
    const res = validateAndCreateStudyNote({
      title: noteTitle,
      department: noteDept,
      yearOfStudy: noteYear,
      subjectCode: noteSubjectCode,
      summary: noteSummary,
      resourceUrl: noteUrl || undefined,
      authorName: contactName,
    });
    if (!res.ok) {
      setNoteError(res.error);
      return;
    }
    setNoteError(null);
    const taggedNote: StudyNotePost =
      isGoogleVerified && firebaseUser ? { ...res.note, ownerUid: firebaseUser.uid } : res.note;
    setStudyNotes((prev) => [taggedNote, ...prev]);
    if (isGoogleVerified && firebaseUser) {
      void saveStudyNoteToFirestore(firebaseUser.uid, taggedNote).catch(() => {
        setHubSyncNotice('Saved locally, but cloud sync failed. Check your connection.');
      });
    }
    setNoteTitle('');
    setNoteSubjectCode('');
    setNoteSummary('');
    setNoteUrl('');
    setShowCreateForm(false);
    onNotify?.({
      category: 'Campus Hub',
      severity: 'success',
      title: `Study Notes · ${res.note.subjectCode}`,
      message: `${res.note.title} shared for ${res.note.department} ${res.note.yearOfStudy}.`,
      sectionHref: '#campus-hub',
      meta: res.note.department,
      sourceId: `note:${res.note.id}`,
    });
  };

  const openRequestsCount = mergedRequests.filter((r) => r.status === 'Open').length;
  const activeLfCount = mergedLostFound.filter((p) => !p.resolved).length;

  return (
    <section
      id="campus-hub"
      data-testid="campus-hub-section"
      className="py-12 border-t border-slate-200 scroll-mt-20"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-wide text-emerald-700">
            05. Campus Community Hub
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Item Requests, Lost &amp; Found &amp; Study Notes
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Ask seniors for gear to buy, report lost or found ID cards across campus
            blocks, and share subject notes with your branch.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          data-testid="hub-create-toggle-btn"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          {showCreateForm ? <X className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
          <span>
            {showCreateForm
              ? 'Close Form'
              : activeTab === 'requests'
                ? 'Post Item Request'
                : activeTab === 'lost-found'
                  ? 'Report Lost / Found'
                  : 'Share Study Notes'}
          </span>
        </button>
      </div>

      {localOnlyHubCount > 0 && (
        <div
          data-testid="hub-local-only-notice"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs font-medium text-amber-900"
        >
          <span>
            {localOnlyHubCount} community post{localOnlyHubCount === 1 ? ' is' : 's are'} saved on this device only and won&apos;t show on other devices until synced.
          </span>
          {isGoogleVerified ? (
            <button
              type="button"
              disabled={syncingHub}
              onClick={() => void handleSyncLocalHubToCloud()}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {syncingHub ? 'Syncing...' : `Sync ${localOnlyHubCount} to All Devices`}
            </button>
          ) : (
            onRequestGoogleSignIn && (
              <button
                type="button"
                onClick={onRequestGoogleSignIn}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sign in with Google to Sync
              </button>
            )
          )}
        </div>
      )}

      {hubSyncNotice && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-sky-50 border border-sky-200 px-4 py-2.5 text-xs font-medium text-sky-900">
          <span>{hubSyncNotice}</span>
          <button
            type="button"
            onClick={() => setHubSyncNotice(null)}
            aria-label="Dismiss community sync notice"
            className="p-1 rounded-md text-sky-700 hover:bg-sky-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tab & Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="Campus Community Hub tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'requests'}
            data-testid="hub-tab-requests"
            onClick={() => {
              setActiveTab('requests');
              setShowCreateForm(false);
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'requests'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Wanted Requests ({openRequestsCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lost-found'}
            data-testid="hub-tab-lost-found"
            onClick={() => {
              setActiveTab('lost-found');
              setShowCreateForm(false);
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'lost-found'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lost &amp; Found ({activeLfCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notes'}
            data-testid="hub-tab-notes"
            onClick={() => {
              setActiveTab('notes');
              setShowCreateForm(false);
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'notes'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Study Notes ({studyNotes.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 lg:justify-end">
          <div className="relative flex-1 sm:max-w-xs min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="hub-search-input" className="sr-only">
              Search community hub posts
            </label>
            <input
              id="hub-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'requests'
                  ? 'Search requested items or block...'
                  : activeTab === 'lost-found'
                    ? 'Search lost/found items or block...'
                    : 'Search subject code or topic...'
              }
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {activeTab === 'lost-found' && (
            <select
              aria-label="Filter Lost and Found status"
              value={lfFilter}
              onChange={(e) => setLfFilter(e.target.value as 'All' | 'Lost' | 'Found' | 'Active')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="All">All Posts</option>
              <option value="Active">Active Only</option>
              <option value="Lost">Lost Items</option>
              <option value="Found">Found Items</option>
            </select>
          )}

          {activeTab === 'notes' && (
            <select
              aria-label="Filter Study Notes by department"
              value={noteDeptFilter}
              onChange={(e) => setNoteDeptFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="All">All Branches</option>
              {VEMU_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Create Forms */}
      {showCreateForm && activeTab === 'requests' && (
        <form
          noValidate
          onSubmit={handleSubmitRequest}
          data-testid="hub-request-form"
          className="mb-6 bg-white border border-emerald-300 rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-display font-bold text-base text-slate-900">
            Post a Campus Item Request
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="req-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Item Needed
              </label>
              <input
                id="req-title"
                type="text"
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="e.g. Mini Drafter & Sheet Container"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="req-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Category
              </label>
              <select
                id="req-category"
                value={reqCategory}
                onChange={(e) =>
                  setReqCategory(e.target.value as Exclude<MarketplaceCategory, 'All'>)
                }
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {HUB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="req-budget" className="block text-xs font-semibold text-slate-700 mb-1">
                Max Budget (₹{MIN_LISTING_PRICE_INR}–₹{MAX_LISTING_PRICE_INR})
              </label>
              <input
                id="req-budget"
                data-testid="hub-request-budget-input"
                type="number"
                min={MIN_LISTING_PRICE_INR}
                max={MAX_LISTING_PRICE_INR}
                value={reqBudget}
                onChange={(e) => setReqBudget(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="req-spot" className="block text-xs font-semibold text-slate-700 mb-1">
                Preferred Pickup Block
              </label>
              <select
                id="req-spot"
                value={reqPickupSpot}
                onChange={(e) => setReqPickupSpot(e.target.value)}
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
              <label htmlFor="req-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Student Name
              </label>
              <input
                id="req-name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Enter student name"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="req-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                Department &amp; Year
              </label>
              <input
                id="req-dept"
                type="text"
                value={contactDept}
                onChange={(e) => setContactDept(e.target.value)}
                placeholder="e.g. CSE · 2nd Year"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="req-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                id="req-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Enter 10-digit mobile number"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="req-return-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Will Return By (Optional)
              </label>
              <input
                id="req-return-date"
                data-testid="hub-request-return-date-input"
                type="date"
                min={todayIso}
                value={reqReturnDate}
                onChange={(e) => setReqReturnDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {reqError && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
            >
              {reqError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="hub-request-submit"
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Publish Item Request
            </button>
          </div>
        </form>
      )}

      {showCreateForm && activeTab === 'lost-found' && (
        <form
          noValidate
          onSubmit={handleSubmitLostFound}
          data-testid="hub-lostfound-form"
          className="mb-6 bg-white border border-emerald-300 rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-display font-bold text-base text-slate-900">
            Report a Lost or Found Campus Item
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">Report Type</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['Lost', 'Found'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setLfKind(k)}
                    className={`py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      lfKind === k ? 'bg-emerald-600 text-white' : 'text-slate-700'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="lf-item" className="block text-xs font-semibold text-slate-700 mb-1">
                Item Name
              </label>
              <input
                id="lf-item"
                type="text"
                value={lfItemName}
                onChange={(e) => setLfItemName(e.target.value)}
                placeholder="e.g. Casio Scientific Calculator / ID Card"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="lf-location"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                VEMU Block / Spot
              </label>
              <select
                id="lf-location"
                value={lfLocation}
                onChange={(e) => setLfLocation(e.target.value)}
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <label htmlFor="lf-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Your Name
              </label>
              <input
                id="lf-name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Enter student name"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="md:col-span-1">
              <label htmlFor="lf-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                id="lf-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Enter 10-digit mobile number"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="md:col-span-1">
              <label htmlFor="lf-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                Identifying Details
              </label>
              <input
                id="lf-desc"
                type="text"
                value={lfDescription}
                onChange={(e) => setLfDescription(e.target.value)}
                placeholder="Color, sticker, time left at desk..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {lfError && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
            >
              {lfError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="hub-lostfound-submit"
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Post Lost &amp; Found Alert
            </button>
          </div>
        </form>
      )}

      {showCreateForm && activeTab === 'notes' && (
        <form
          noValidate
          onSubmit={handleSubmitNote}
          data-testid="hub-notes-form"
          className="mb-6 bg-white border border-emerald-300 rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-display font-bold text-base text-slate-900">
            Share Study Notes or Solved Question Bank
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label htmlFor="note-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Notes Title
              </label>
              <input
                id="note-title"
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g. DBMS Units 1–5 Mid Exam Solved Notes"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="note-code" className="block text-xs font-semibold text-slate-700 mb-1">
                Subject Code
              </label>
              <input
                id="note-code"
                type="text"
                value={noteSubjectCode}
                onChange={(e) => setNoteSubjectCode(e.target.value)}
                placeholder="e.g. R23-CS301"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="note-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                  Branch
                </label>
                <select
                  id="note-dept"
                  value={noteDept}
                  onChange={(e) => setNoteDept(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {VEMU_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="note-year" className="block text-xs font-semibold text-slate-700 mb-1">
                  Year
                </label>
                <select
                  id="note-year"
                  value={noteYear}
                  onChange={(e) => setNoteYear(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {STUDY_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="note-author" className="block text-xs font-semibold text-slate-700 mb-1">
                Contributor Name
              </label>
              <input
                id="note-author"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Enter student name"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label htmlFor="note-url" className="block text-xs font-semibold text-slate-700 mb-1">
                Drive / PDF Link (Optional)
              </label>
              <input
                id="note-url"
                type="url"
                value={noteUrl}
                onChange={(e) => setNoteUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label
                htmlFor="note-summary"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Topics &amp; Key Exam Tips
              </label>
              <input
                id="note-summary"
                type="text"
                value={noteSummary}
                onChange={(e) => setNoteSummary(e.target.value)}
                placeholder="Key units, diagrams, and important questions"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {noteError && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
            >
              {noteError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="hub-notes-submit"
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Share Notes with Students
            </button>
          </div>
        </form>
      )}

      {/* Tab Content */}
      {activeTab === 'requests' && (
        filteredRequests.length === 0 ? (
          <div
            data-testid="hub-empty-requests"
            className="bg-white border border-dashed border-slate-300 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div>
              <p className="font-display font-bold text-base text-slate-900">
                No item requests posted yet
              </p>
              <p className="text-sm text-slate-600 mt-1">
                Need a drafter, lab apron, textbook, or calculator? Post an item request
                with your budget so seniors with unused gear can reply.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post First Request</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRequests.map((req) => (
              <article
                key={req.id}
                data-testid="hub-request-card"
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-emerald-700">{req.category}</span>
                    <span
                      className={`font-semibold ${
                        req.status === 'Fulfilled' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 mt-2">
                    {req.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1.5">
                    {req.requesterName} · {req.department}
                  </p>
                  <p className="text-xs text-slate-600 mt-2 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Pickup: {req.pickupSpot}</span>
                  </p>
                  {req.returnByDate && (
                    <p className="text-xs text-amber-800 mt-1.5 flex items-center gap-1.5 font-medium">
                      <CalendarClock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>Return by: {formatReturnDateLabel(req.returnByDate)}</span>
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-emerald-700 tabular-nums">
                      Max ₹{req.maxBudgetInr}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={buildSmsUri(req.requesterPhone, buildRequestFulfillSmsMessage(req))}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-500"
                      >
                        SMS
                      </a>
                      <a
                        href={buildWhatsAppUri(
                          req.requesterPhone,
                          buildRequestFulfillSmsMessage(req),
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="hub-fulfill-sell-btn"
                        onClick={() =>
                          onFulfillSellRequest({
                            title: req.title,
                            category: req.category,
                            mode: 'Buy',
                            pickupSpot: req.pickupSpot,
                            priceInr: req.maxBudgetInr,
                            returnByDate: req.returnByDate,
                            nonce: Date.now(),
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Sell</span>
                      </button>
                      <button
                        type="button"
                        data-testid="hub-fulfill-rent-btn"
                        onClick={() =>
                          onFulfillSellRequest({
                            title: req.title,
                            category: req.category,
                            mode: 'Rent',
                            pickupSpot: req.pickupSpot,
                            priceInr: req.maxBudgetInr,
                            rentPeriod: 'day',
                            returnByDate: req.returnByDate,
                            nonce: Date.now(),
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Rent</span>
                      </button>
                    </div>

                    {canManagePost(req.ownerUid) && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const nextStatus: 'Open' | 'Fulfilled' =
                              req.status === 'Open' ? 'Fulfilled' : 'Open';
                            setRequests((prev) =>
                              prev.map((item) =>
                                item.id === req.id ? { ...item, status: nextStatus } : item,
                              ),
                            );
                            setCloudRequests((prev) =>
                              prev.map((item) =>
                                item.id === req.id ? { ...item, status: nextStatus } : item,
                              ),
                            );
                            if (req.ownerUid && isGoogleVerified) {
                              void updateItemRequestStatusFirestore(req.id, nextStatus).catch(
                                () => {},
                              );
                            }
                          }}
                          aria-label={`Toggle status for ${req.title}`}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-400 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRequests((prev) => prev.filter((item) => item.id !== req.id));
                            setCloudRequests((prev) => prev.filter((item) => item.id !== req.id));
                            if (req.ownerUid && isGoogleVerified) {
                              void deleteItemRequestFromFirestore(req.id).catch(() => {});
                            }
                          }}
                          aria-label={`Delete request ${req.title}`}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {activeTab === 'lost-found' && (
        filteredLostFound.length === 0 ? (
          <div
            data-testid="hub-empty-lostfound"
            className="bg-white border border-dashed border-slate-300 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div>
              <p className="font-display font-bold text-base text-slate-900">
                No Lost &amp; Found reports right now
              </p>
              <p className="text-sm text-slate-600 mt-1">
                Found a student ID card, calculator, or USB drive on campus — or misplaced yours?
                Post an instant alert for students at that block.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Report Lost / Found</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredLostFound.map((post) => (
              <article
                key={post.id}
                data-testid="hub-lostfound-card"
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-semibold uppercase tracking-wide ${
                        post.kind === 'Lost' ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {post.kind}
                    </span>
                    <span className="text-slate-500 font-medium">
                      {post.resolved ? 'Returned' : 'Active'}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 mt-2">
                    {post.itemName}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {post.description}
                  </p>
                  <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>{post.locationSpot}</span>
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildSmsUri(post.reporterPhone, buildLostFoundSmsMessage(post))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-500"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>SMS</span>
                    </a>
                    <a
                      href={buildWhatsAppUri(post.reporterPhone, buildLostFoundSmsMessage(post))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      WhatsApp
                    </a>
                  </div>

                  {canManagePost(post.ownerUid) && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextResolved = !post.resolved;
                          setLostFoundPosts((prev) =>
                            prev.map((item) =>
                              item.id === post.id ? { ...item, resolved: nextResolved } : item,
                            ),
                          );
                          setCloudLostFound((prev) =>
                            prev.map((item) =>
                              item.id === post.id ? { ...item, resolved: nextResolved } : item,
                            ),
                          );
                          if (post.ownerUid && isGoogleVerified) {
                            void updateLostFoundResolvedFirestore(post.id, nextResolved).catch(
                              () => {},
                            );
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-500 cursor-pointer"
                      >
                        {post.resolved ? 'Reopen' : 'Mark Returned'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLostFoundPosts((prev) => prev.filter((item) => item.id !== post.id));
                          setCloudLostFound((prev) => prev.filter((item) => item.id !== post.id));
                          if (post.ownerUid && isGoogleVerified) {
                            void deleteLostFoundFromFirestore(post.id).catch(() => {});
                          }
                        }}
                        aria-label={`Delete ${post.itemName}`}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {activeTab === 'notes' && (
        filteredNotes.length === 0 ? (
          <div
            data-testid="hub-empty-notes"
            className="bg-white border border-dashed border-slate-300 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div>
              <p className="font-display font-bold text-base text-slate-900">
                No study notes shared yet
              </p>
              <p className="text-sm text-slate-600 mt-1">
                Share R23 unit summaries, solved mid-exam papers, or lab manual links for fellow
                VEMU students.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              <span>Share Study Notes</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredNotes.map((note) => (
              <article
                key={note.id}
                data-testid="hub-note-card"
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-emerald-700">{note.subjectCode}</span>
                    <span className="text-slate-500">
                      {note.department} · {note.yearOfStudy}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 mt-2">
                    {note.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{note.summary}</p>
                  <p className="text-xs text-slate-500 mt-2">Shared by {note.authorName}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {(() => {
                    const safeLink = note.resourceUrl ? sanitizeHttpUrl(note.resourceUrl) : null;
                    return safeLink && safeLink.ok ? (
                      <a
                        href={safeLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                      >
                        <span>Open Resource</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">Text summary only</span>
                    );
                  })()}

                  {canManagePost(note.ownerUid) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStudyNotes((prev) => prev.filter((item) => item.id !== note.id));
                        setCloudNotes((prev) => prev.filter((item) => item.id !== note.id));
                        if (note.ownerUid && isGoogleVerified) {
                          void deleteStudyNoteFromFirestore(note.id).catch(() => {});
                        }
                      }}
                      aria-label={`Delete study note ${note.title}`}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      )}
    </section>
  );
}
