"use client";

import React from "react";
import { CalendarDays, MapPin, User } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  StaleBadge,
} from "@/components/ui";
import { useApi } from "@/lib/useApi";
import type { ScheduleData, ScheduleEntry } from "@/types/api";

/**
 * Weekly class timetable.
 *
 * Reads `GET /api/schedule` and renders the `{ data, meta }` envelope as a
 * Monday to Sunday grouped list. An empty payload with `meta.stale = true` means
 * "nothing synced yet" and is rendered as an empty state with a refresh
 * affordance, never as an error.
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

function ScheduleRow({ entry }: { entry: ScheduleEntry }) {
  const timeRange = formatTimeRange(entry);
  const courseCode = entry.courseCode?.trim();
  const courseTitle = entry.courseTitle?.trim();
  const room = entry.room?.trim();
  const instructor = entry.instructor?.trim();
  const rawDay = entry.dayOfWeek?.trim();
  const showRawDay = Boolean(rawDay) && normaliseDay(rawDay) === null;

  return (
    <li className="grid gap-space-sm px-space-md py-space-md sm:grid-cols-[10rem_1fr] sm:gap-space-md">
      <p className="text-data-tabular font-tabular text-primary">
        {timeRange ?? "Time to be confirmed"}
      </p>

      <div className="min-w-0 space-y-space-xs">
        <p className="flex flex-wrap items-baseline gap-x-space-sm text-body-md text-on-surface">
          {courseCode && (
            <span className="text-data-tabular font-tabular text-secondary">
              {courseCode}
            </span>
          )}
          <span className="font-medium">
            {courseTitle || (courseCode ? "Course title not synced" : "Untitled class")}
          </span>
        </p>

        <dl className="flex flex-wrap gap-x-space-md gap-y-space-xs text-body-sm">
          <div className="flex items-center gap-space-xs">
            <dt className="inline-flex items-center gap-1 text-secondary">
              <MapPin aria-hidden="true" className="size-3.5" />
              Room
            </dt>
            <dd className="text-on-surface-variant">{room || "To be announced"}</dd>
          </div>
          {instructor && (
            <div className="flex items-center gap-space-xs">
              <dt className="inline-flex items-center gap-1 text-secondary">
                <User aria-hidden="true" className="size-3.5" />
                Instructor
              </dt>
              <dd className="text-on-surface-variant">{instructor}</dd>
            </div>
          )}
          {showRawDay && rawDay && (
            <div className="flex items-center gap-space-xs">
              <dt className="inline-flex items-center gap-1 text-secondary">
                <CalendarDays aria-hidden="true" className="size-3.5" />
                Day
              </dt>
              <dd className="text-on-surface-variant">{rawDay}</dd>
            </div>
          )}
        </dl>
      </div>
    </li>
  );
}

export default function SchedulePage() {
  // Shared single-fetch contract: 401 redirects to /login?redirect=<path> (preserved, so the
  // student lands back here after signing in), 501 becomes status "disabled" rather than an
  // error banner, and the request is aborted on unmount instead of resolving late.
  const { data, meta, loading, error, status, reload } = useApi<ScheduleData>("/schedule");

  const entries = React.useMemo(() => data?.entries ?? [], [data]);
  const groups = React.useMemo(() => groupByDay(entries), [entries]);
  const hasSchedule = groups.length > 0;

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Class Schedule"
        eyebrow="Weekly timetable"
        subtitle={meta?.semesterLabel || "Current semester"}
        actions={<RefreshButton onRefresh={reload} loading={loading} />}
      />

      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <StaleBadge meta={meta} />
        {hasSchedule && (
          <Badge variant="neutral" size="sm">
            {classCountLabel(entries.length)}
          </Badge>
        )}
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
        {status !== "error" &&
          status !== "disabled" &&
          groups.map((group) => (
            <Card key={group.key} padding="none" className="overflow-hidden">
              <CardHeader className="items-center bg-surface-container-low">
                <h2
                  id={`schedule-day-${group.key}`}
                  className="font-display text-headline-sm text-on-surface"
                >
                  {group.label}
                </h2>
                <Badge variant="neutral" size="sm">
                  {classCountLabel(group.entries.length)}
                </Badge>
              </CardHeader>
              <ul
                aria-labelledby={`schedule-day-${group.key}`}
                className="divide-y divide-outline-variant"
              >
                {group.entries.map((entry) => (
                  <ScheduleRow key={entry.id} entry={entry} />
                ))}
              </ul>
            </Card>
          ))}
      </div>
    </div>
  );
}
