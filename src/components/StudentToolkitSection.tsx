import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  buildAttendanceAlertNotification,
  calculateAttendanceMargin,
} from '../video/timeline';
import type { CampusNotifyPayload } from './MarketplacePreview';

interface StudentToolkitSectionProps {
  onNotify?: (payload: CampusNotifyPayload) => void;
}

export function StudentToolkitSection({ onNotify }: StudentToolkitSectionProps) {
  const [attendedClasses, setAttendedClasses] = useState<number>(64);
  const [totalClasses, setTotalClasses] = useState<number>(80);
  const [targetPct, setTargetPct] = useState<number>(75);

  const attendanceResult = useMemo(
    () => calculateAttendanceMargin(attendedClasses, totalClasses, targetPct),
    [attendedClasses, totalClasses, targetPct],
  );

  const prevStatusRef = useRef<string>(attendanceResult.status);

  useEffect(() => {
    const prev = prevStatusRef.current;
    const next = attendanceResult.status;
    if (prev === next) return;
    prevStatusRef.current = next;

    const alert = buildAttendanceAlertNotification(attendedClasses, totalClasses, targetPct);
    if (alert) {
      onNotify?.({
        category: alert.category,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        sectionHref: alert.sectionHref,
        meta: alert.meta,
        sourceId: alert.sourceId,
      });
    } else if (prev === 'shortage' && next === 'safe') {
      onNotify?.({
        category: 'Attendance',
        severity: 'success',
        title: `Attendance Safe (${attendanceResult.percentage}%)`,
        message: `You are back above the ${targetPct}% VEMU exam requirement (${attendanceResult.canSkipSafely} safe skips available).`,
        sectionHref: '#student-toolkit',
        meta: `${attendanceResult.attended}/${attendanceResult.total} classes`,
      });
    }
  }, [
    attendedClasses,
    totalClasses,
    targetPct,
    attendanceResult.status,
    attendanceResult.percentage,
    attendanceResult.canSkipSafely,
    attendanceResult.attended,
    attendanceResult.total,
    onNotify,
  ]);

  return (
    <section
      id="student-toolkit"
      data-testid="student-toolkit-section"
      className="py-14 border-t border-slate-200 scroll-mt-20"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-wide text-emerald-700">
            04. VEMU Student Utilities &amp; Campus Toolkit
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            75% Attendance Margin Calculator
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Track your VEMU Institute of Technology attendance percentage and see exact safe skips
            or consecutive classes needed before mid or semester exams.
          </p>
        </div>
      </div>

      <div
        data-testid="toolkit-panel-attendance"
        className="bg-white border border-slate-200 rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-8"
      >
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              Autonomous 75% Attendance Margin Calculator
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Enter your current classes attended and total classes held to check your exact
              eligibility margin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="attendance-attended-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Classes Attended
              </label>
              <input
                id="attendance-attended-input"
                data-testid="attendance-attended-input"
                type="number"
                min={0}
                max={Math.max(0, totalClasses)}
                value={attendedClasses}
                onChange={(e) => setAttendedClasses(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="attendance-total-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Total Classes Held
              </label>
              <input
                id="attendance-total-input"
                data-testid="attendance-total-input"
                type="number"
                min={0}
                value={totalClasses}
                onChange={(e) => {
                  const nextTotal = Math.max(0, Number(e.target.value) || 0);
                  setTotalClasses(nextTotal);
                  if (attendedClasses > nextTotal) {
                    setAttendedClasses(nextTotal);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="attendance-target-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Target Threshold
              </label>
              <select
                id="attendance-target-select"
                value={targetPct}
                onChange={(e) => setTargetPct(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value={75}>75% (Regular)</option>
                <option value={65}>65% (Condonation)</option>
                <option value={80}>80% (Safe Buffer)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              data-testid="attendance-attend-one-btn"
              onClick={() => {
                setAttendedClasses((c) => c + 1);
                setTotalClasses((t) => t + 1);
              }}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              +1 Attended Next Class
            </button>
            <button
              type="button"
              data-testid="attendance-miss-one-btn"
              onClick={() => setTotalClasses((t) => t + 1)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:border-slate-500 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              +1 Missed Next Class
            </button>
            <button
              type="button"
              onClick={() => {
                setAttendedClasses(64);
                setTotalClasses(80);
                setTargetPct(75);
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-medium transition-colors cursor-pointer"
            >
              Reset Sample
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Current Attendance
              </p>
              <p
                data-testid="attendance-percentage-value"
                className="font-display text-4xl font-extrabold text-slate-900 tabular-nums mt-1"
              >
                {attendanceResult.percentage}%
              </p>
              <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                {attendanceResult.attended} / {attendanceResult.total} classes attended
              </p>
            </div>

            <div
              data-testid="attendance-status-label"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                attendanceResult.status === 'safe'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : attendanceResult.status === 'borderline'
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {attendanceResult.status === 'safe' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {attendanceResult.status === 'safe'
                  ? 'Safe'
                  : attendanceResult.status === 'borderline'
                    ? 'Borderline'
                    : 'Shortage'}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            {attendanceResult.status === 'safe' ? (
              <p data-testid="attendance-guidance" className="text-sm text-slate-700">
                You can safely miss{' '}
                <strong className="font-mono text-emerald-700 tabular-nums">
                  {attendanceResult.canSkipSafely}
                </strong>{' '}
                consecutive {attendanceResult.canSkipSafely === 1 ? 'class' : 'classes'} and still
                stay at or above {targetPct}%.
              </p>
            ) : (
              <p data-testid="attendance-guidance" className="text-sm text-slate-700">
                Attend{' '}
                <strong className="font-mono text-rose-700 tabular-nums">
                  {attendanceResult.classesNeededFor75}
                </strong>{' '}
                consecutive {attendanceResult.classesNeededFor75 === 1 ? 'class' : 'classes'} with
                zero absences to reach {targetPct}%.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
