import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  MEETING_TARGET_YEARS,
  MEETING_VENUES,
  MeetingAuthority,
  MeetingNotification,
  MeetingUrgency,
  StudentRegistration,
  VEMU_DEPARTMENTS,
  buildMeetingNotificationSmsMessage,
  buildWhatsAppUri,
  doesMeetingAffectStudent,
  filterMeetingNotifications,
  validateAndCreateMeetingNotification,
} from '../video/timeline';
import { SmsAlertAction } from './SmsAlertAction';
import { StaffPasscodeGate } from './StaffPasscodeGate';

export type BrowserNotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

interface MeetingNotificationsSectionProps {
  meetings: MeetingNotification[];
  acknowledgedIds: string[];
  studentProfile: StudentRegistration | null;
  notificationPermission: BrowserNotificationPermissionState;
  vendorToken: string | null;
  vendorConfigured: boolean;
  vendorStatusLoading: boolean;
  onVendorAuthenticated: (token: string, source: 'env' | 'claimed') => void;
  onRequestNotificationPermission: () => Promise<void>;
  onCreateMeeting: (meeting: MeetingNotification) => Promise<void>;
  onAcknowledgeMeeting: (id: string) => void;
  onDeleteMeeting: (id: string) => Promise<void>;
}

const QUICK_MEETING_TEMPLATES: readonly {
  label: string;
  authority: MeetingAuthority;
  issuerName: string;
  department: string;
  targetYears: string;
  urgency: MeetingUrgency;
  title: string;
  schedule: string;
  venue: string;
  agenda: string;
}[] = [
  {
    label: 'Principal Urgent Assembly',
    authority: 'Principal',
    issuerName: 'Dr. Naveen Kumar (Principal)',
    department: 'All Departments',
    targetYears: 'All Years',
    urgency: 'Urgent',
    title: 'Principal Urgent Autonomous Exam & Attendance Briefing',
    schedule: 'Today · 3:30 PM',
    venue: MEETING_VENUES[1],
    agenda: 'Mandatory briefing on 75% attendance eligibility, exam schedules, and campus ID rules.',
  },
  {
    label: 'HOD Project Review',
    authority: 'HOD',
    issuerName: 'HOD · CSE Department',
    department: 'CSE',
    targetYears: '3rd Year',
    urgency: 'Urgent',
    title: 'HOD Review: Mini-Project Batch & Title Approval',
    schedule: 'Today · 2:15 PM',
    venue: MEETING_VENUES[2],
    agenda: 'All 3rd year batch leads must report with project abstracts and faculty guide sign-off.',
  },
  {
    label: 'HOD Lab & Placement Meet',
    authority: 'HOD',
    issuerName: 'HOD · ECE Department',
    department: 'ECE',
    targetYears: '4th Year',
    urgency: 'Scheduled',
    title: 'Final Year Placement Readiness & Lab Clearance',
    schedule: 'Tomorrow · 10:30 AM',
    venue: MEETING_VENUES[3],
    agenda: 'Resume verification, mock interview slots, and lab no-dues schedule.',
  },
];

export function MeetingNotificationsSection({
  meetings,
  acknowledgedIds,
  studentProfile,
  notificationPermission,
  vendorToken,
  vendorConfigured,
  vendorStatusLoading,
  onVendorAuthenticated,
  onRequestNotificationPermission,
  onCreateMeeting,
  onAcknowledgeMeeting,
  onDeleteMeeting,
}: MeetingNotificationsSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [authorityFilter, setAuthorityFilter] = useState<'All' | MeetingAuthority>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Publisher form state
  const [authority, setAuthority] = useState<MeetingAuthority>('Principal');
  const [issuerName, setIssuerName] = useState('');
  const [department, setDepartment] = useState<string>('All Departments');
  const [targetYears, setTargetYears] = useState<string>(MEETING_TARGET_YEARS[0]);
  const [urgency, setUrgency] = useState<MeetingUrgency>('Urgent');
  const [title, setTitle] = useState('');
  const [schedule, setSchedule] = useState('');
  const [venue, setVenue] = useState<string>(MEETING_VENUES[0]);
  const [contactPhone, setContactPhone] = useState('');
  const [agenda, setAgenda] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredMeetings = useMemo(
    () => filterMeetingNotifications(meetings, authorityFilter, departmentFilter, query),
    [meetings, authorityFilter, departmentFilter, query],
  );

  const unreadCount = useMemo(
    () =>
      meetings.filter(
        (m) =>
          !acknowledgedIds.includes(m.id) &&
          doesMeetingAffectStudent(m, studentProfile?.department, studentProfile?.yearOfStudy),
      ).length,
    [meetings, acknowledgedIds, studentProfile],
  );

  const handleAuthoritySwitch = (next: MeetingAuthority) => {
    setAuthority(next);
    if (next === 'Principal') {
      setDepartment('All Departments');
    } else if (department === 'All Departments') {
      setDepartment(studentProfile?.department ?? VEMU_DEPARTMENTS[0]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateAndCreateMeetingNotification({
      authority,
      issuerName,
      department,
      targetYears,
      title,
      schedule,
      venue,
      urgency,
      agenda,
      contactPhone,
    });

    if (!check.ok) {
      setFormError(check.error);
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateMeeting(check.meeting);
      setTitle('');
      setSchedule('');
      setAgenda('');
      setShowForm(false);
      setStatusBanner(
        `${check.meeting.authority} meeting notification "${check.meeting.title}" sent to VEMU students.`,
      );
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Could not publish meeting circular right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCircular = async (meeting: MeetingNotification) => {
    try {
      await navigator.clipboard.writeText(buildMeetingNotificationSmsMessage(meeting));
      setCopiedId(meeting.id);
      setTimeout(() => setCopiedId((prev) => (prev === meeting.id ? null : prev)), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <section
      id="meeting-notifications"
      data-testid="meeting-notifications-section"
      className="py-14 border-t border-slate-200 scroll-mt-20"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-wide text-emerald-700">
            03. HOD &amp; Principal Meeting Notifications
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Official Campus &amp; Department Meeting Alerts
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Instant circulars whenever the Principal or a Department HOD calls a meeting — track
            venue, reporting time, and send mobile/WhatsApp alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {notificationPermission !== 'unsupported' && (
            <button
              type="button"
              data-testid="enable-device-alerts-btn"
              onClick={() => void onRequestNotificationPermission()}
              disabled={notificationPermission === 'granted' || notificationPermission === 'denied'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                notificationPermission === 'granted'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                  : notificationPermission === 'denied'
                    ? 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
                    : 'border-slate-300 bg-white hover:border-emerald-600 text-slate-800 cursor-pointer'
              }`}
            >
              {notificationPermission === 'granted' ? (
                <>
                  <BellRing className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Device Alerts Active</span>
                </>
              ) : notificationPermission === 'denied' ? (
                <>
                  <BellOff className="w-3.5 h-3.5" />
                  <span>Alerts Blocked in Browser</span>
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Enable Device Alerts</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            data-testid="toggle-post-meeting-btn"
            onClick={() => setShowForm((prev) => !prev)}
            aria-expanded={showForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{showForm ? 'Close Notice Form' : 'Post HOD / Principal Meeting'}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          role="status"
          data-testid="meeting-posted-banner"
          className="mb-6 flex items-center justify-between gap-4 rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {statusBanner}
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss meeting confirmation"
            className="p-1 rounded-md text-emerald-700 hover:bg-emerald-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* HOD / Principal Meeting Notice Form */}
      {showForm && (
        <div
          data-testid="post-meeting-panel"
          className="mb-6 bg-white border border-emerald-300 rounded-2xl p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="font-display font-bold text-lg text-slate-900">
                Notify Students: New HOD or Principal Meeting
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Published notices immediately trigger an unread campus banner and desktop/mobile
                alerts for affected VEMU students.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close meeting notice form"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!vendorToken ? (
            <div className="pt-4 space-y-3">
              {formError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 max-w-md mx-auto"
                >
                  {formError}
                </p>
              )}
              <StaffPasscodeGate
                configured={vendorConfigured}
                loading={vendorStatusLoading}
                heading={
                  vendorConfigured
                    ? 'Staff Authorization Required to Publish Circulars'
                    : 'Set Up Staff Passcode to Protect Circulars'
                }
                description={
                  vendorConfigured
                    ? 'Enter your VEMU staff passcode to broadcast official Principal or HOD meeting circulars.'
                    : 'Create a one-time staff passcode (min 6 characters) before broadcasting or removing official meeting circulars.'
                }
                submitLabel="Unlock Circular Publishing"
                setupSubmitLabel="Set Staff Passcode & Unlock"
                onAuthenticated={(token, source) => {
                  setFormError(null);
                  onVendorAuthenticated(token, source);
                }}
              />
            </div>
          ) : (
          <form noValidate onSubmit={(e) => void handleSubmit(e)} className="pt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">Quick fill:</span>
              {QUICK_MEETING_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setAuthority(tpl.authority);
                    setIssuerName(tpl.issuerName);
                    setDepartment(tpl.department);
                    setTargetYears(tpl.targetYears);
                    setUrgency(tpl.urgency);
                    setTitle(tpl.title);
                    setSchedule(tpl.schedule);
                    setVenue(tpl.venue);
                    setAgenda(tpl.agenda);
                    setFormError(null);
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:border-emerald-500 hover:bg-emerald-50 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Issuing Authority
                </span>
                <div
                  role="group"
                  aria-label="Select meeting issuing authority"
                  className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  {(['Principal', 'HOD'] as const).map((authKind) => (
                    <button
                      key={authKind}
                      type="button"
                      data-testid={`meeting-authority-${authKind.toLowerCase()}-btn`}
                      onClick={() => handleAuthoritySwitch(authKind)}
                      className={`py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        authority === authKind
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {authKind}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="meeting-issuer-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {authority} Name
                </label>
                <input
                  id="meeting-issuer-input"
                  data-testid="meeting-issuer-input"
                  type="text"
                  value={issuerName}
                  onChange={(e) => setIssuerName(e.target.value)}
                  placeholder={authority === 'Principal' ? 'e.g. Dr. Naveen Kumar' : 'e.g. Dr. S. Kavitha'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="meeting-department-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Department Scope
                </label>
                <select
                  id="meeting-department-select"
                  data-testid="meeting-department-select"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                >
                  {authority === 'Principal' && (
                    <option value="All Departments">All Departments</option>
                  )}
                  {VEMU_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="meeting-year-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Target Students
                </label>
                <select
                  id="meeting-year-select"
                  data-testid="meeting-year-select"
                  value={targetYears}
                  onChange={(e) => setTargetYears(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                >
                  {MEETING_TARGET_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <label
                  htmlFor="meeting-title-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Meeting Title
                </label>
                <input
                  id="meeting-title-input"
                  data-testid="meeting-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Urgent Project Review or Exam Regulations Briefing"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="meeting-schedule-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Date &amp; Reporting Time
                </label>
                <input
                  id="meeting-schedule-input"
                  data-testid="meeting-schedule-input"
                  type="text"
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="e.g. Today · 3:15 PM"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="meeting-urgency-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Priority
                </label>
                <select
                  id="meeting-urgency-select"
                  data-testid="meeting-urgency-select"
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as MeetingUrgency)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                >
                  <option value="Urgent">Urgent</option>
                  <option value="Scheduled">Scheduled</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="meeting-phone-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Contact Mobile (Opt.)
                </label>
                <input
                  id="meeting-phone-input"
                  data-testid="meeting-phone-input"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Enter 10-digit mobile number"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <label
                  htmlFor="meeting-venue-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Campus Venue / Hall
                </label>
                <select
                  id="meeting-venue-input"
                  data-testid="meeting-venue-input"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                >
                  {MEETING_VENUES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-7">
                <label
                  htmlFor="meeting-agenda-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Agenda &amp; Student Instructions
                </label>
                <input
                  id="meeting-agenda-input"
                  data-testid="meeting-agenda-input"
                  type="text"
                  value={agenda}
                  onChange={(e) => setAgenda(e.target.value)}
                  placeholder="Carry student ID card and attendance summary / project synopsis..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500">
                Visible to VEMU students immediately with one-tap SMS / WhatsApp forwarding.
              </p>
              <button
                type="submit"
                disabled={submitting}
                data-testid="submit-meeting-notice-btn"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{submitting ? 'Publishing...' : 'Broadcast Meeting Notification'}</span>
              </button>
            </div>
          </form>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="meeting-search-input" className="sr-only">
            Search HOD or Principal meeting notifications
          </label>
          <input
            id="meeting-search-input"
            data-testid="meeting-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, Principal/HOD name, hall, or agenda..."
            className="w-full pl-9 pr-4 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div
          role="group"
          aria-label="Filter meetings by issuing authority"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {(['All', 'Principal', 'HOD'] as const).map((authFilter) => (
            <button
              key={authFilter}
              type="button"
              data-testid={`meeting-filter-${authFilter.toLowerCase()}`}
              onClick={() => setAuthorityFilter(authFilter)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                authorityFilter === authFilter
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {authFilter}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="meeting-dept-filter" className="sr-only">
            Filter meetings by department
          </label>
          <select
            id="meeting-dept-filter"
            data-testid="meeting-dept-filter"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="All">All Departments &amp; Campus</option>
            {VEMU_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <span className="text-xs font-mono text-slate-500 whitespace-nowrap tabular-nums">
            {unreadCount} unread
          </span>
        </div>
      </div>

      {/* Meetings List */}
      {filteredMeetings.length === 0 ? (
        <div
          data-testid="meetings-empty-state"
          className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="font-display font-bold text-base text-slate-900">
              No HOD or Principal meeting notifications right now
            </p>
            <p className="text-xs text-slate-600 mt-1">
              When an HOD or the Principal calls a campus or department meeting, the circular and
              reporting venue will appear here immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Post Meeting Notice</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMeetings.map((meeting) => {
            const isAcknowledged = acknowledgedIds.includes(meeting.id);
            const isUrgent = meeting.urgency === 'Urgent';
            const circularMessage = buildMeetingNotificationSmsMessage(meeting);

            return (
              <article
                key={meeting.id}
                data-testid="meeting-notification-card"
                className={`rounded-2xl border p-5 space-y-3 transition-colors ${
                  isUrgent && !isAcknowledged
                    ? 'bg-rose-50/40 border-rose-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono font-semibold">
                      <span className="inline-flex items-center gap-1 text-emerald-800">
                        <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>
                          {meeting.authority} · {meeting.department} · {meeting.targetYears}
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isUrgent ? 'text-rose-700' : 'text-slate-600'
                        }`}
                      >
                        {isUrgent ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          <CalendarClock className="w-3.5 h-3.5" />
                        )}
                        <span>{meeting.urgency} Notice</span>
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {meeting.title}
                    </h3>
                    <p className="text-xs text-slate-600">
                      Called by <strong className="text-slate-800">{meeting.issuerName}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid={`acknowledge-meeting-${meeting.id}`}
                      onClick={() => onAcknowledgeMeeting(meeting.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isAcknowledged
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-slate-300 bg-white hover:border-emerald-600 text-slate-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{isAcknowledged ? 'Acknowledged' : 'Mark Read'}</span>
                    </button>

                    <button
                      type="button"
                      aria-label={`Delete meeting ${meeting.title}`}
                      data-testid={`delete-meeting-${meeting.id}`}
                      onClick={() => {
                        if (!vendorToken) {
                          setShowForm(true);
                          setFormError(
                            'Unlock the staff passcode below before deleting an official meeting circular.',
                          );
                          document
                            .getElementById('meeting-notifications')
                            ?.scrollIntoView({ behavior: 'smooth' });
                          return;
                        }
                        void onDeleteMeeting(meeting.id).catch((err: unknown) => {
                          setFormError(
                            err instanceof Error ? err.message : 'Could not delete meeting circular.',
                          );
                          setShowForm(true);
                        });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-700 pt-1">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <CalendarClock className="w-3.5 h-3.5 text-emerald-700" />
                    {meeting.schedule}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    {meeting.venue}
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
                  {meeting.agenda}
                </p>

                <div className="pt-1 space-y-2">
                  {meeting.contactPhone ? (
                    <SmsAlertAction
                      phoneNumber={meeting.contactPhone}
                      message={circularMessage}
                      buttonLabel="Send Meeting SMS"
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildWhatsAppUri('', circularMessage)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Forward on WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => void handleCopyCircular(meeting)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-emerald-600 text-xs font-semibold text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copiedId === meeting.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Copied Circular</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Circular</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
