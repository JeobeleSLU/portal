"use client";

import React, { useState } from "react";
import { BookOpen, CalendarClock, CalendarDays, Clock, Grid, List, MapPin, User } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardFooter,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  StatCard,
  StaleBadge,
  type Column,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { useApi } from "@/lib/useApi";
import type { ScheduleData, ScheduleEntry } from "@/types/api";

/**
 * Weekly class timetable with Grid and Roster views.
 *
 * Reads `GET /api/schedule` and renders the `{ data, meta }` envelope as a
 * Monday to Sunday grouped timetable with a load summary, a per-course colour
 * legend, a weekly timetable grid (Grid view) or course roster table (Roster view),
 * and an empty state with refresh affordance when nothing is synced yet.
 * The grid uses 3px left accent borders per course (substituting for the
 * prototype's course-type colours since the API exposes no course-type field).
 */

const DAY_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

type DayKey = (typeof DAY_ORDER)[number];

const DAY_LABELS: Record<DayKey, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

/** Compact day names for the roster's "Weekly Schedule" cell (e.g. "Mon, Wed, Fri"). */
const DAY_ABBREVIATIONS: Record<DayKey, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

/** Spellings the legacy timetable is known to emit: full names, short forms, ordinals. */
const DAY_ALIASES: Record<string, DayKey> = {
  monday: "monday",
  mon: "monday",
  "1": "monday",
  tuesday: "tuesday",
  tue: "tuesday",
  tues: "tuesday",
  "2": "tuesday",
  wednesday: "wednesday",
  wed: "wednesday",
  weds: "wednesday",
  "3": "wednesday",
  thursday: "thursday",
  thu: "thursday",
  thur: "thursday",
  thurs: "thursday",
  "4": "thursday",
  friday: "friday",
  fri: "friday",
  "5": "friday",
  saturday: "saturday",
  sat: "saturday",
  "6": "saturday",
  sunday: "sunday",
  sun: "sunday",
  "7": "sunday",
};

interface DayGroup {
  key: string;
  label: string;
  entries: ScheduleEntry[];
}

const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

/** Campus-local display format; the backend sends `LocalTime` as `HH:mm:ss`. */
const TIME_FORMATTER = new Intl.DateTimeFormat("en-PH", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "UTC",
});

const UNSCHEDULED_KEY = "unscheduled";

function normaliseDay(value?: string): DayKey | null {
  if (!value) return null;
  const key = value.trim().toLowerCase().replace(/[\s._-]/g, "");
  return DAY_ALIASES[key] ?? null;
}

/**
 * Renders a `LocalTime` string ("09:30:00", "9:30") as "9:30 AM". Values that
 * are already human readable (e.g. "9:30 AM") are passed through untouched.
 */
function formatTimeOfDay(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;

  const match = TIME_PATTERN.exec(trimmed);
  if (!match) return trimmed;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours > 23 || minutes > 59) {
    return trimmed;
  }

  return TIME_FORMATTER.format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
}

function formatTimeRange(entry: ScheduleEntry): string | null {
  const start = formatTimeOfDay(entry.timeStart);
  const end = formatTimeOfDay(entry.timeEnd);

  if (start && end) return `${start} \u2013 ${end}`;
  if (start) return `Starts ${start}`;
  if (end) return `Until ${end}`;
  return null;
}

function sortByStartTime(entries: ScheduleEntry[]): ScheduleEntry[] {
  return [...entries].sort((left, right) => {
    const a = left.timeStart ?? "";
    const b = right.timeStart ?? "";
    if (a === b) return 0;
    if (!a) return 1;
    if (!b) return -1;
    return a.localeCompare(b);
  });
}

/** Monday to Sunday, with entries that have no usable day collected in a trailing group. */
function groupByDay(entries: ScheduleEntry[]): DayGroup[] {
  const buckets = new Map<string, ScheduleEntry[]>();

  for (const entry of entries) {
    const key = normaliseDay(entry.dayOfWeek) ?? UNSCHEDULED_KEY;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(entry);
    else buckets.set(key, [entry]);
  }

  const groups: DayGroup[] = [];
  for (const day of DAY_ORDER) {
    const bucket = buckets.get(day);
    if (bucket && bucket.length > 0) {
      groups.push({ key: day, label: DAY_LABELS[day], entries: sortByStartTime(bucket) });
    }
  }

  const unscheduled = buckets.get(UNSCHEDULED_KEY);
  if (unscheduled && unscheduled.length > 0) {
    groups.push({
      key: UNSCHEDULED_KEY,
      label: "Day to be confirmed",
      entries: sortByStartTime(unscheduled),
    });
  }

  return groups;
}

function classCountLabel(count: number): string {
  return `${count} ${count === 1 ? "class" : "classes"}`;
}

function courseCountLabel(count: number): string {
  return `${count} ${count === 1 ? "course" : "courses"}`;
}

/**
 * Per-course identity colours, mirroring the prototype's colour-coded blocks and
 * "Subject Legend". Every course in a term gets a stable slot in this palette so
 * the legend chip, the block's left accent bar and the roster row dot all agree.
 */
const COURSE_ACCENTS = [
  { dot: "bg-primary", bar: "border-l-primary" },
  { dot: "bg-tertiary", bar: "border-l-tertiary" },
  { dot: "bg-primary-container", bar: "border-l-primary-container" },
  { dot: "bg-secondary", bar: "border-l-secondary" },
  { dot: "bg-tertiary-container", bar: "border-l-tertiary-container" },
  { dot: "bg-surface-tint", bar: "border-l-surface-tint" },
  { dot: "bg-outline", bar: "border-l-outline" },
] as const;

type CourseAccent = (typeof COURSE_ACCENTS)[number];

/** Stable identity for a course: the code when synced, else the title, else the row id. */
function courseKey(entry: ScheduleEntry): string {
  return entry.courseCode?.trim() || entry.courseTitle?.trim() || `#${entry.id}`;
}

/** Palette lookup keyed by course, shared by the legend, the blocks and the roster. */
function buildCourseAccents(entries: ScheduleEntry[]): Map<string, CourseAccent> {
  const keys = [...new Set(entries.map(courseKey))].sort((left, right) => left.localeCompare(right));
  return new Map(keys.map((key, index) => [key, COURSE_ACCENTS[index % COURSE_ACCENTS.length]]));
}

interface CourseRow {
  key: string;
  code: string | null;
  title: string | null;
  schedule: string;
  room: string;
  instructor: string;
  accent: CourseAccent;
}

function unique(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

/** One roster row per course: the prototype's table shape, limited to the fields we receive. */
function buildCourseRows(
  entries: ScheduleEntry[],
  accents: Map<string, CourseAccent>
): CourseRow[] {
  const buckets = new Map<string, ScheduleEntry[]>();
  for (const entry of entries) {
    const key = courseKey(entry);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(entry);
    else buckets.set(key, [entry]);
  }

  return [...buckets.entries()].map(([key, sessions]) => {
    const first = sessions[0];
    const dayNames = DAY_ORDER.flatMap((day) =>
      sessions.some((entry) => normaliseDay(entry.dayOfWeek) === day) ? [DAY_ABBREVIATIONS[day]] : []
    );
    const timeRanges = unique(sessions.map((entry) => formatTimeRange(entry)));
    const rooms = unique(sessions.map((entry) => entry.room?.trim()));
    const instructors = unique(sessions.map((entry) => entry.instructor?.trim()));

    return {
      key,
      code: first?.courseCode?.trim() || null,
      title: first?.courseTitle?.trim() || null,
      schedule: `${dayNames.length > 0 ? dayNames.join(", ") : "Day to be confirmed"} \u00b7 ${
        timeRanges.length > 0 ? timeRanges.join("; ") : "Time to be confirmed"
      }`,
      room: rooms.length > 0 ? rooms.join(", ") : "To be announced",
      instructor: instructors.length > 0 ? instructors.join(", ") : "Not assigned",
      accent: accents.get(key) ?? COURSE_ACCENTS[0],
    };
  });
}

/**
 * Roster columns. The prototype's ledger also carries Section, Units and Exam Slot;
 * we receive none of those fields, so the table stops at what the API sends.
 */
const ROSTER_COLUMNS: Column<CourseRow>[] = [
  {
    key: "code",
    header: "Course Code",
    render: (row) => (
      <span className="inline-flex items-center gap-x-1.5">
        <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-sm", row.accent.dot)} />
        <span className="font-mono text-data-tabular font-semibold text-on-surface">
          {row.code ?? "—"}
        </span>
      </span>
    ),
  },
  {
    key: "title",
    header: "Subject Description",
    render: (row) => (
      <span className="font-medium text-on-surface">{row.title ?? "Course title not synced"}</span>
    ),
  },
  {
    key: "schedule",
    header: "Weekly Schedule",
    render: (row) => (
      <span className="font-mono text-data-code text-on-surface-variant">{row.schedule}</span>
    ),
  },
  { key: "room", header: "Venue / Room" },
  { key: "instructor", header: "Faculty In-Charge" },
];

function ScheduleRow({ entry, accent }: { entry: ScheduleEntry; accent: CourseAccent }) {
  const courseCode = entry.courseCode?.trim();
  const courseTitle = entry.courseTitle?.trim();
  const room = entry.room?.trim();
  const instructor = entry.instructor?.trim();
  const rawDay = entry.dayOfWeek?.trim();
  const showRawDay = Boolean(rawDay) && normaliseDay(rawDay) === null;
  const start = formatTimeOfDay(entry.timeStart);
  const timeRange = formatTimeRange(entry);

  return (
    <li className="grid gap-space-xs px-space-md py-space-sm sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:items-start sm:gap-space-md">
      {/* Time column: the block's start time, right-aligned like the prototype's row gutter. */}
      <p className="font-mono text-data-code font-tabular text-secondary sm:pt-0.5 sm:text-right">
        {start ?? (
          <span title="Start time to be confirmed" className="text-on-surface-variant">
            TBC
          </span>
        )}
      </p>

      {/* Course block: coloured left accent bar, mono course code, then room / instructor meta. */}
      <div className={cn("min-w-0 border-l-2 pl-space-sm", accent.bar)}>
        <p className="flex flex-wrap items-baseline gap-x-space-sm gap-y-1">
          <span className="font-mono text-data-tabular font-semibold text-primary">
            {courseCode ?? "Code not synced"}
          </span>
          <span className="text-body-md font-medium text-on-surface">
            {courseTitle ?? (courseCode ? "Course title not synced" : "Untitled class")}
          </span>
        </p>

        <p className="mt-space-xs flex flex-wrap items-center gap-x-space-sm gap-y-1 text-body-sm text-on-surface-variant">
          <span className="inline-flex items-center gap-x-1">
            <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-secondary" />
            <span className="sr-only">Room </span>
            {room ?? "Room to be announced"}
          </span>
          {instructor && (
            <span className="inline-flex items-center gap-x-1">
              <User aria-hidden="true" className="size-3.5 shrink-0 text-secondary" />
              <span className="sr-only">Instructor </span>
              {instructor}
            </span>
          )}
          {showRawDay && rawDay && (
            <span className="inline-flex items-center gap-x-1">
              <CalendarDays aria-hidden="true" className="size-3.5 shrink-0 text-secondary" />
              <span className="sr-only">Day </span>
              {rawDay}
            </span>
          )}
        </p>

        <p className="mt-space-xs font-mono text-data-code text-secondary">
          {timeRange ?? "Time to be confirmed"}
        </p>
      </div>
    </li>
  );
}

/** Parse a time string like "09:30:00" or "9:30" into minutes since midnight. Returns null if unparseable. */
function parseTimeToMinutes(value?: string): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;

  const match = TIME_PATTERN.exec(trimmed);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours > 23 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

/** Format minutes since midnight as "9:30 AM" for the time axis labels. */
function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return TIME_FORMATTER.format(new Date(Date.UTC(2000, 0, 1, hours, mins)));
}

/** Fixed time axis: 07:00–20:00 in 30-minute increments (27 slots). */
function buildTimeSlots(): number[] {
  const slots: number[] = [];
  // 07:00 = 420 minutes, 20:00 = 1200 minutes
  for (let m = 420; m <= 1200; m += 30) {
    slots.push(m);
  }
  return slots;
}

/** Compute the row span (number of 30-min slots) for a class entry on the fixed axis. */
function computeRowSpan(entry: ScheduleEntry): number {
  const start = parseTimeToMinutes(entry.timeStart);
  const end = parseTimeToMinutes(entry.timeEnd);
  if (start === null || end === null) return 1;
  const duration = Math.max(0, end - start);
  // Round up to nearest 30-minute slot
  return Math.max(1, Math.ceil(duration / 30));
}

/** Compute the starting row index (0-based) on the fixed 07:00–20:00 axis. */
function computeRowStart(entry: ScheduleEntry): number {
  const start = parseTimeToMinutes(entry.timeStart);
  if (start === null) return 0;
  // Clamp to axis bounds: 07:00 (420) to 20:00 (1200)
  const clamped = Math.max(420, Math.min(1200, start));
  return Math.floor((clamped - 420) / 30);
}

/** Weekly timetable grid component — renders a <table> with sticky time column and day headers. */
function WeeklyTimetableGrid({
  entries,
  groups,
  accents,
}: {
  entries: ScheduleEntry[];
  groups: ReturnType<typeof groupByDay>;
  accents: Map<string, CourseAccent>;
}) {
  const timeSlots = buildTimeSlots();
  const ROWS = timeSlots.length; // 27 rows (07:00–20:00)

  if (entries.length === 0) {
    return (
      <section aria-labelledby="schedule-timetable-heading" className="flex flex-col gap-space-md">
        <h2 id="schedule-timetable-heading" className="sr-only">Weekly timetable by day</h2>
        {groups.map((group) => (
          <Card key={group.key} padding="none" className="overflow-hidden">
            <CardHeader className="items-center bg-surface-container-low">
              <CardTitle id={`schedule-day-${group.key}`} className="uppercase tracking-wide">
                {group.label}
              </CardTitle>
              <Badge variant="neutral" size="sm">{classCountLabel(group.entries.length)}</Badge>
            </CardHeader>
            <ul aria-labelledby={`schedule-day-${group.key}`} className="divide-y divide-outline-variant">
              {group.entries.map((entry) => (
                <ScheduleRow
                  key={entry.id}
                  entry={entry}
                  accent={accents.get(courseKey(entry)) ?? COURSE_ACCENTS[0]}
                />
              ))}
            </ul>
          </Card>
        ))}
      </section>
    );
  }

  // Build a 2D grid [row][day] -> { entry, rowSpan } | null
  // Pre-compute rowSpan and rowStart for each entry
  type CellInfo = { entry: ScheduleEntry; rowSpan: number } | null;
  const grid: CellInfo[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: DAY_ORDER.length }, () => null)
  );

  for (const group of groups) {
    const dayIndex = DAY_ORDER.indexOf(group.key as DayKey);
    if (dayIndex === -1) continue;
    for (const entry of group.entries) {
      const rowStart = computeRowStart(entry);
      const rowSpan = computeRowSpan(entry);
      // Only place if within bounds
      if (rowStart >= 0 && rowStart < ROWS && rowSpan > 0) {
        const effectiveSpan = Math.min(rowSpan, ROWS - rowStart);
        grid[rowStart][dayIndex] = { entry, rowSpan: effectiveSpan };
      }
    }
  }

  return (
    <section aria-labelledby="schedule-timetable-heading" className="overflow-x-auto">
      <h2 id="schedule-timetable-heading" className="sr-only">Weekly timetable grid</h2>
      <table className="w-full min-w-max border-collapse" role="table">
        <caption className="sr-only">Weekly class timetable, Monday through Sunday</caption>
        <thead>
          <tr className="bg-surface-container-low border-b border-outline-variant">
            <th scope="col" className="sticky left-0 z-10 w-24 px-2 py-1.5 text-left text-label-sm font-semibold text-on-surface-variant border-r border-outline-variant">
              Time
            </th>
            {DAY_ORDER.map((day) => (
              <th
                key={day}
                scope="col"
                className="sticky top-0 z-10 px-2 py-1.5 text-center text-label-sm font-semibold text-on-surface-variant border-r border-outline-variant bg-surface-container-low"
                style={{ minWidth: '140px' }}
              >
                {DAY_ABBREVIATIONS[day]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {timeSlots.map((slotMinutes, rowIndex) => (
            <tr key={slotMinutes} className="border-b border-outline-variant/50">
              <th scope="row" className="sticky left-0 z-10 w-24 px-2 py-1 text-right text-label-sm font-mono font-tabular text-on-surface-variant border-r border-outline-variant bg-surface-container-low">
                {formatMinutes(slotMinutes)}
              </th>
              {DAY_ORDER.map((day, dayIndex) => {
                const cell = grid[rowIndex][dayIndex];
                if (!cell) {
                  return (
                    <td key={day} className="min-h-15 p-1 border-r border-outline-variant/60 align-top" />
                  );
                }
                const { entry, rowSpan } = cell;
                const accent = accents.get(courseKey(entry)) ?? COURSE_ACCENTS[0];
                return (
                  <td
                    key={day}
                    rowSpan={rowSpan}
                    className="min-h-15 p-1 border-r border-outline-variant/60 align-top"
                  >
                    <div className={cn("h-full rounded-lg bg-surface-container border-l-3 p-2", accent.bar)}>
                      <p className="font-mono text-label-sm font-semibold text-on-surface">{entry.courseCode?.trim() ?? "Uncoded"}</p>
                      {entry.courseTitle?.trim() && <p className="text-body-sm text-on-surface-variant truncate">{entry.courseTitle.trim()}</p>}
                      <p className="mt-1 flex items-center gap-1 text-label-sm font-mono font-tabular text-on-surface-variant"><Clock aria-hidden="true" className="size-3 text-secondary" />{formatTimeRange(entry) ?? "Time to be confirmed"}</p>
                      {entry.room?.trim() && <p className="mt-1 flex items-center gap-1 text-label-sm text-on-surface-variant"><MapPin aria-hidden="true" className="size-3 text-secondary" />{entry.room.trim()}</p>}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function SchedulePage() {
  // Shared single-fetch contract: 401 redirects to /login?redirect=<path> (preserved, so the
  // student lands back here after signing in), 501 becomes status "disabled" rather than an
  // error banner, and the request is aborted on unmount instead of resolving late.
  const { data, meta, loading, error, status, reload } = useApi<ScheduleData>("/schedule");

  const entries = React.useMemo(() => data?.entries ?? [], [data]);
  const groups = React.useMemo(() => groupByDay(entries), [entries]);
  const accents = React.useMemo(() => buildCourseAccents(entries), [entries]);
  const courseRows = React.useMemo(() => buildCourseRows(entries, accents), [entries, accents]);
  const hasSchedule = groups.length > 0;
  const teachingDays = groups.filter((group) => group.key !== UNSCHEDULED_KEY).length;

  // View toggle state — Grid or Roster presentation
  const [viewMode, setViewMode] = useState<"grid" | "roster">("grid");

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Class Schedule"
        eyebrow="Class Timetable"
        subtitle={meta?.semesterLabel || "Current semester"}
        actions={<RefreshButton onRefresh={reload} loading={loading} />}
      />

      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <StaleBadge meta={meta} />
        {/* View toggle — switch between Grid and Roster */}
        <div className="flex items-center gap-space-xs bg-surface-container-low rounded-lg p-1">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded font-label-sm text-label-sm font-semibold transition-all",
              viewMode === "grid"
                ? "bg-primary-container text-on-primary-container shadow-sm"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
            )}
            aria-pressed={viewMode === "grid"}
          >
            <Grid aria-hidden="true" className="size-4" />
            <span>Timetable</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("roster")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded font-label-sm text-label-sm font-semibold transition-all",
              viewMode === "roster"
                ? "bg-primary-container text-on-primary-container shadow-sm"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
            )}
            aria-pressed={viewMode === "roster"}
          >
            <List aria-hidden="true" className="size-4" />
            <span>Roster</span>
          </button>
        </div>
      </div>

      <p aria-live="polite" aria-busy={loading} className="sr-only">
        {loading ? "Loading your class schedule" : ""}
      </p>

      <div className="flex flex-col gap-space-md">
        {/* A 501 sets BOTH status "disabled" and a ModuleDisabledError, so this banner must be
            gated on the status — otherwise the "not available yet" empty state below is
            unreachable and a withdrawn module shows a red error instead. */}
        {status === "error" && error && (
          <Alert
            variant="danger"
            title="Could not load your schedule"
            action={
              <Button variant="secondary" size="sm" onClick={reload}>
                Try again
              </Button>
            }
          >
            {error.message}
          </Alert>
        )}

        {loading && !data && !error && <LoadingBlock label="Loading your class schedule" />}

        {status === "disabled" && (
          <EmptyState
            icon={CalendarDays}
            tone="info"
            title="Class schedule is not available yet"
            description="This module is still disabled for your account. It will appear here as soon as the registrar enables it."
          />
        )}

        {/* Data-presence gate, not a terminal-status gate — see the content branch below.
            Without this, refreshing *from* an empty state blanks the body. */}
        {status !== "error" && status !== "disabled" && data && !hasSchedule && (
          <EmptyState
            icon={CalendarDays}
            tone="info"
            title="No class schedule synced yet"
            description="Nothing has been synced for this semester. Refresh to check again, or use Sync in the header to pull your timetable from the student portal."
            action={<RefreshButton onRefresh={reload} loading={loading} label="Refresh" />}
          />
        )}

        {/* Gate content on data presence, not on the terminal status: useApi keeps the previous
            data while status is "loading" during a refresh, so requiring "success" here would
            blank the timetable on every Refresh. */}
        {status !== "error" && status !== "disabled" && hasSchedule && (
          <>
            {/* Load summary — the prototype's metrics bar, limited to counts we can derive. */}
            <div className="grid grid-cols-1 gap-space-sm sm:grid-cols-3">
              <StatCard label="Enrolled courses" value={courseRows.length} numeric icon={BookOpen} />
              <StatCard label="Weekly meetings" value={entries.length} numeric icon={CalendarClock} />
              <StatCard label="Teaching days" value={teachingDays} numeric icon={CalendarDays} />
            </div>

            {/* Course legend — the colour key shared by the accent bars and the roster dots. */}
            <Card padding="sm" className="flex flex-wrap items-center gap-x-space-md gap-y-space-sm">
              <p className="text-label-sm font-semibold tracking-wider text-on-surface uppercase">
                Course legend
              </p>
              <ul className="flex flex-wrap items-center gap-x-space-md gap-y-space-xs">
                {courseRows.map((row) => (
                  <li key={row.key} className="flex items-center gap-x-1.5">
                    <span
                      aria-hidden="true"
                      className={cn("size-2.5 shrink-0 rounded-sm", row.accent.dot)}
                    />
                    <span className="font-mono text-data-code font-semibold text-on-surface">
                      {row.code ?? "Uncoded"}
                    </span>
                    {row.title && (
                      <span className="text-body-sm text-on-surface-variant">{row.title}</span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            {/* Grid view — weekly timetable table */}
            {viewMode === "grid" && (
              <WeeklyTimetableGrid entries={entries} groups={groups} accents={accents} />
            )}

            {/* Roster view — the prototype's second view: the same sessions grouped by course. */}
            {viewMode === "roster" && (
              <section aria-labelledby="schedule-roster-heading">
                <Card padding="none" className="overflow-hidden">
                  <CardHeader className="items-center">
                    <div className="min-w-0">
                      <CardTitle id="schedule-roster-heading">Course roster</CardTitle>
                      <p className="mt-space-xs text-body-sm text-on-surface-variant">
                        The same sessions grouped by course, with venue and faculty in charge.
                      </p>
                    </div>
                  </CardHeader>
                  <DataTable
                    className="rounded-none border-0"
                    caption="Enrolled courses with weekly schedule, venue and faculty in charge"
                    columns={ROSTER_COLUMNS}
                    data={courseRows}
                    keyExtractor={(row) => row.key}
                  />
                  <CardFooter className="bg-surface-container-low">
                    <p className="text-body-sm text-on-surface-variant">Total enrolled load</p>
                    <p className="font-mono text-data-tabular font-semibold text-primary">
                      {`${courseCountLabel(courseRows.length)} \u00b7 ${classCountLabel(entries.length)}`}
                    </p>
                  </CardFooter>
                </Card>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
