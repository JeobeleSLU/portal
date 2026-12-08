"use client";

import React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarClock,
  CircleDollarSign,
  GraduationCap,
  Megaphone,
  UserRound,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  PageHeader,
  Spinner,
  StatCard,
  StaleBadge,
  Switch,
  type Column,
} from "@/components/ui";
import { usePersistentBoolean } from "@/lib/use-persistent-boolean";
import { ApiError, clientApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatAverage, formatCurrency, formatDate, formatUnits } from "@/lib/format";
import type {
  ApiResponse,
  AttendanceData,
  CurriculumData,
  DashboardData,
  DeanListEntry,
  GradeRecord,
  GradesData,
  MeResponse,
  ResponseMeta,
  ScheduleData,
  SoaData,
  TranscriptData,
} from "@/types/api";

interface DashboardSnapshot {
  me: MeResponse | null;
  dashboard: DashboardData | null;
  grades: GradesData | null;
  attendance: AttendanceData | null;
  transcript: TranscriptData | null;
  curriculum: CurriculumData | null;
  schedule: ScheduleData | null;
  soa: SoaData | null;
  meta: ResponseMeta | null;
}

const EMPTY_SNAPSHOT: DashboardSnapshot = {
  me: null,
  dashboard: null,
  grades: null,
  attendance: null,
  transcript: null,
  curriculum: null,
  schedule: null,
  soa: null,
  meta: null,
};

/**
 * Each card degrades independently: a 501 (feature-flagged module) or a
 * transient failure yields `null` for that slice only, so one unavailable
 * module never blanks the whole dashboard.
 */
async function fetchSlice<T>(path: string): Promise<{ data: T; meta: ResponseMeta } | null> {
  try {
    const response = await clientApi.get<ApiResponse<T>>(path);
    return { data: response.data, meta: response.meta };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      window.location.href = "/login";
    }
    return null;
  }
}

/**
 * `/api/me` is the one endpoint that returns the bare student object rather than
 * the `{ data, meta }` envelope, so it cannot use `fetchSlice`.
 */
async function fetchMe(): Promise<MeResponse | null> {
  try {
    return await clientApi.get<MeResponse>("/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      window.location.href = "/login";
    }
    return null;
  }
}

function campusWeekday(): string {
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "long",
    timeZone: "Asia/Manila",
  }).format(new Date());
}

function greetingName(name: string | undefined): string {
  if (!name) return "student";
  const cleaned = name.replace(/,/g, " ").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return parts[0] ?? "student";
}

/**
 * "FIRST SEMESTER, 2023-2024" → "1st Sem · 2023-2024".
 * The right-rail Dean's List table is narrow; the raw label wraps onto three
 * lines and breaks the row rhythm.
 */
function compactSemester(label: string): string {
  const match = /^(FIRST|SECOND|SHORT TERM)\s+SEMESTER,?\s*(\d{4}-\d{4})$/i.exec(label.trim());
  if (!match) return label;
  const word = match[1].toUpperCase();
  const ordinal = word === "FIRST" ? "1st" : word === "SECOND" ? "2nd" : "Short";
  return `${ordinal} Sem · ${match[2]}`;
}

export default function DashboardPage() {
  const [snapshot, setSnapshot] = React.useState<DashboardSnapshot | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState(0);
  const [autoSyncing, setAutoSyncing] = React.useState(false);
  const [autoSyncError, setAutoSyncError] = React.useState<string | null>(null);
  const [autoSynced, setAutoSynced] = React.useState(false);
  const router = useRouter();

  /** Scrapes the legacy portal and persists a fresh snapshot. Non-fatal: a down portal
   *  is reported to the user instead of breaking the login/dashboard flow. */
  const autoSync = React.useCallback(async () => {
    setAutoSyncing(true);
    setAutoSyncError(null);
    try {
      await clientApi.post<{}>("/sync", {});
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 502) {
        setAutoSyncError(
          "The legacy portal is down. Please try again later.",
        );
      } else {
        setAutoSyncError(
          err instanceof Error ? err.message : "Sync failed. Please try again.",
        );
      }
    } finally {
      setAutoSyncing(false);
    }
  }, [router]);

  React.useEffect(() => {
    let active = true;

    const load = async () => {
      const [me, dashboard, grades, attendance, transcript, curriculum, schedule, soa] =
        await Promise.all([
          fetchMe(),
          fetchSlice<DashboardData>("/dashboard"),
          fetchSlice<GradesData>("/grades"),
          fetchSlice<AttendanceData>("/attendance"),
          fetchSlice<TranscriptData>("/transcript"),
          fetchSlice<CurriculumData>("/curriculum"),
          fetchSlice<ScheduleData>("/schedule"),
          fetchSlice<SoaData>("/soa"),
        ]);

      if (!active) return;

      setSnapshot({
        me: me ?? null,
        dashboard: dashboard?.data ?? null,
        grades: grades?.data ?? null,
        attendance: attendance?.data ?? null,
        transcript: transcript?.data ?? null,
        curriculum: curriculum?.data ?? null,
        schedule: schedule?.data ?? null,
        soa: soa?.data ?? null,
        meta: dashboard?.meta ?? null,
      });

      setError(
        !dashboard && !grades && !transcript && !curriculum
          ? "The portal data could not be loaded. Sign in again or run a sync."
          : null
      );

      // Auto-sync on first login or whenever the student has no snapshot yet, so the
      // user is never forced to click sync just because they have no data. Guarded to
      // run at most once per page load so a sync that still yields empty data cannot
      // retrigger itself through router.refresh().
      const coreEmpty =
        !dashboard && !grades && !transcript && !curriculum;
      if (coreEmpty && !autoSynced) {
        setAutoSynced(true);
        void autoSync();
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [reloadToken, autoSync]);

  const derived = React.useMemo(() => {
    const data = snapshot ?? EMPTY_SNAPSHOT;

    const records = data.grades?.records ?? [];
    const currentUnits = records.reduce((total, record) => total + (record.units ?? 0), 0);

    const today = campusWeekday();
    const todayEntries = (data.schedule?.entries ?? []).filter(
      (entry) => (entry.dayOfWeek ?? "").trim().toLowerCase() === today.toLowerCase()
    );

    const gradedCourses = (data.transcript?.terms ?? [])
      .flatMap((term) => term.courses)
      .map((course) => ({ grade: Number.parseFloat(course.grade ?? ""), units: course.units }))
      .filter((course) => Number.isFinite(course.grade) && course.units > 0);

    const gradedUnits = gradedCourses.reduce((total, course) => total + course.units, 0);
    const cgwa =
      gradedUnits > 0
        ? gradedCourses.reduce((total, course) => total + course.grade * course.units, 0) /
          gradedUnits
        : null;

    const curriculumCourses = (data.curriculum?.panels ?? []).flatMap((panel) =>
      panel.terms.flatMap((term) => term.courses)
    );
    const totalUnits = curriculumCourses.reduce((total, course) => total + (course.units ?? 0), 0);
    const completedUnits = curriculumCourses
      .filter((course) => course.isCompleted)
      .reduce((total, course) => total + (course.units ?? 0), 0);
    const progressPercent = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

    const attendanceRecords = data.attendance?.records ?? [];
    const absences = attendanceRecords.filter(
      (record) => record.attendanceType === "ABSENT"
    ).length;
    const lateArrivals = attendanceRecords.filter(
      (record) => record.attendanceType === "LATE"
    ).length;

    const ledger = data.soa?.ledger ?? null;
    const nextDue = (ledger?.lineItems ?? [])
      .filter((item) => Boolean(item.dueDate))
      .slice()
      .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))[0];

    return {
      data,
      records,
      currentUnits,
      today,
      todayEntries,
      cgwa,
      completedUnits,
      totalUnits,
      progressPercent,
      absences,
      lateArrivals,
      ledger,
      nextDue,
    };
  }, [snapshot]);

  const [showDeansList, setShowDeansList] = usePersistentBoolean(
    "slu.dashboard.deansList",
    false
  );

  if (snapshot === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading your dashboard" />
      </div>
    );
  }

  const {
    data,
    records,
    currentUnits,
    today,
    todayEntries,
    cgwa,
    completedUnits,
    totalUnits,
    progressPercent,
    absences,
    lateArrivals,
    ledger,
    nextDue,
  } = derived;

  const greeting = greetingName(data.me?.name);
  const semesterLabel = data.meta?.semesterLabel ?? data.me?.semesterLabel ?? "Current semester";
  const status = data.dashboard?.status ?? null;
  const deanList = data.dashboard?.deanList ?? [];
  const announcements = data.dashboard?.announcements ?? [];
  const program = data.me?.program ?? status?.programYear ?? "";
  const latestHonour = deanList[0] ?? null;

  const deanListColumns: Column<DeanListEntry>[] = [
    {
      key: "semester",
      header: "Semester",
      render: (entry) => (
        <span className="flex flex-col">
          <span className="text-body-sm whitespace-nowrap text-on-surface">
            {compactSemester(entry.semester)}
          </span>
          <span className="font-mono text-data-code text-secondary">{entry.courseAndYear}</span>
        </span>
      ),
    },
    {
      key: "average",
      header: "Average",
      align: "right",
      numeric: true,
      render: (entry) => formatAverage(entry.average),
    },
    {
      key: "rank",
      header: "Rank",
      align: "right",
      numeric: true,
      render: (entry) => <span className="text-secondary">{entry.rank}</span>,
    },
  ];

  const courseColumns: Column<GradeRecord>[] = [
    {
      key: "courseNumber",
      header: "Course Code",
      render: (record) => (
        <span className="flex flex-col">
          <span className="font-mono text-data-code font-semibold text-primary">
            {record.courseNumber}
          </span>
          <span className="font-mono text-data-code text-secondary">Class {record.classCode}</span>
        </span>
      ),
    },
    {
      key: "units",
      header: "Units",
      align: "right",
      numeric: true,
      render: (record) => formatUnits(record.units),
    },
    {
      key: "gradeStatus",
      header: "Status",
      align: "center",
      render: (record) => (
        <Badge
          variant={
            record.gradeStatus === "GRADED"
              ? "success"
              : record.gradeStatus === "PENDING_EVALUATION"
                ? "warning"
                : "info"
          }
          size="sm"
        >
          {record.gradeStatus === "GRADED"
            ? "Graded"
            : record.gradeStatus === "PENDING_EVALUATION"
              ? "Evaluate"
              : "In progress"}
        </Badge>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title={`Welcome back, ${greeting}`}
        subtitle={`${program ? `${program} · ` : ""}${semesterLabel} · Saint Louis University`}
        actions={<StaleBadge meta={data.meta} />}
      />

      {error && (
        <Alert variant="danger" title="Dashboard unavailable">
          <div className="flex flex-wrap items-center gap-space-sm">
            <span>{error}</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setReloadToken((token) => token + 1)}
            >
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {autoSyncError && (
        <Alert variant="danger" title="Sync unavailable">
          {autoSyncError}
        </Alert>
      )}

      {autoSyncing && (
        <div className="flex items-center gap-space-sm text-body-sm text-on-surface-variant">
          <Spinner size="sm" label="Syncing portal data" />
          <span>Syncing portal data in the background…</span>
        </div>
      )}

      <div className="flex items-center gap-space-md" role="group" aria-label="Dashboard display options">
        <Switch
          id="deans-lister-toggle"
          label="Dean&rsquo;s Lister"
          description="Show or hide the Dean&rsquo;s List panel in the sidebar"
          checked={showDeansList}
          onCheckedChange={setShowDeansList}
        />
      </div>

      <section
        aria-label="Academic summary"
        className="grid grid-cols-1 gap-space-md sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Cumulative GWA"
          value={cgwa === null ? "—" : cgwa.toFixed(3)}
          hint={cgwa === null ? "No released grades yet" : "Unit-weighted across graded terms"}
          icon={GraduationCap}
          numeric={cgwa !== null}
          tone="primary"
        />
        <StatCard
          label="Units completed"
          value={`${formatUnits(completedUnits)} / ${formatUnits(totalUnits)}`}
          hint={`${progressPercent}% of the curriculum`}
          icon={BookOpenCheck}
          tone="success"
        />
        <StatCard
          label="Account balance"
          value={formatCurrency(ledger?.totalBalance, ledger?.currency ?? "PHP")}
          hint={nextDue?.dueDate ? `Next due ${formatDate(nextDue.dueDate)}` : "No due date posted"}
          icon={CircleDollarSign}
          tone={(ledger?.totalBalance ?? 0) > 0 ? "danger" : "neutral"}
          numeric
        />
        <StatCard
          label="Absences recorded"
          value={String(absences)}
          hint={
            lateArrivals > 0
              ? `${lateArrivals} late arrival${lateArrivals === 1 ? "" : "s"}`
              : "No late arrivals"
          }
          icon={CalendarClock}
          tone={absences > 0 ? "warning" : "success"}
          numeric
        />
      </section>

      <div className="grid grid-cols-1 gap-space-lg xl:grid-cols-12">
        <div className="flex flex-col gap-space-lg xl:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-space-sm">
                <CalendarClock aria-hidden="true" className="size-[22px] text-primary" />
                Today&rsquo;s Class Schedule
              </CardTitle>
              <div className="flex items-center gap-space-sm">
                <span className="rounded-full bg-secondary-container px-space-sm py-0.5 font-mono text-data-code font-semibold text-on-secondary-container">
                  {today}
                </span>
                <Link
                  href="/schedule"
                  className="inline-flex items-center gap-1 text-label-md font-semibold text-primary hover:underline"
                >
                  Full week
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {todayEntries.length === 0 ? (
                <p className="py-space-md text-center text-body-md text-on-surface-variant">
                  No classes scheduled for {today}.
                </p>
              ) : (
                <ul className="flex flex-col gap-space-sm">
                  {todayEntries.slice(0, 4).map((entry, index) => (
                    <li
                      key={entry.id ?? `${entry.courseCode}-${index}`}
                      className={cn(
                        "flex flex-wrap items-center gap-space-md rounded-lg border border-outline-variant p-space-md",
                        index === 0
                          ? "bg-surface-container-low"
                          : "bg-surface-container-lowest shadow-surface"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-10 w-1.5 shrink-0 rounded-full",
                          index === 0 ? "bg-primary" : "bg-secondary"
                        )}
                      />
                      <span className="w-24 shrink-0 font-mono text-data-tabular font-semibold text-on-surface">
                        {entry.timeStart ?? "—"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-headline-sm text-on-surface">
                          {entry.courseCode ?? "Course"}
                        </span>
                        <span className="mt-0.5 block truncate text-body-sm text-on-surface-variant">
                          {entry.courseTitle ?? "—"}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-body-sm text-secondary">
                        <UserRound aria-hidden="true" className="size-4" />
                        {entry.instructor ?? "TBA"}
                      </span>
                      <span className="rounded-sm bg-surface-container px-1.5 py-0.5 font-mono text-data-code text-secondary">
                        {entry.room ?? "Room TBA"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-space-sm">
                <Award aria-hidden="true" className="size-[22px] text-primary" />
                Enrolled Courses
              </CardTitle>
              <span className="rounded-sm bg-surface-container px-space-sm py-0.5 font-mono text-data-code font-semibold text-secondary">
                {records.length} · {formatUnits(currentUnits)} units
              </span>
            </CardHeader>
            <CardContent className="p-0" style={{ padding: 0 }}>
              <DataTable
                columns={courseColumns}
                data={records}
                keyExtractor={(record) => record.id}
                caption="Courses enrolled in the current term"
                emptyMessage="No enrolled courses have been synced yet."
                className="rounded-none border-0 border-t border-outline-variant shadow-none"
              />
            </CardContent>
            <CardFooter>
              <span className="text-body-sm text-on-surface-variant">
                Official registration ledger for {semesterLabel}
              </span>
              <Link
                href="/grades"
                className="inline-flex items-center gap-1 text-label-md font-semibold text-primary hover:underline"
              >
                View grades
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-space-sm">
                <BookOpenCheck aria-hidden="true" className="size-[22px] text-primary" />
                Curriculum Progress
              </CardTitle>
              {program && (
                <span className="rounded-sm bg-surface-container px-space-sm py-0.5 font-mono text-data-code font-semibold text-secondary">
                  {program}
                </span>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-space-md">
              <div className="rounded-lg bg-surface-container-low p-space-md">
                <div className="flex items-end justify-between gap-space-sm">
                  <div>
                    <p className="text-label-sm font-medium tracking-wider text-on-surface-variant uppercase">
                      Total degree credits
                    </p>
                    <p className="mt-space-xs font-mono text-data-tabular text-on-surface">
                      {formatUnits(completedUnits)} / {formatUnits(totalUnits)} units
                    </p>
                  </div>
                  <p className="font-display text-headline-md font-bold text-primary">
                    {progressPercent}%
                  </p>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Curriculum completion"
                  className="mt-space-sm h-3 w-full overflow-hidden rounded-full bg-surface-container-highest"
                >
                  <div className="h-full rounded-full bg-primary" style={{ width: `${progressPercent}%` }} />
                </div>
                <div className="mt-space-sm flex flex-wrap justify-between gap-space-xs text-label-sm text-on-surface-variant">
                  <span>Completed: {formatUnits(completedUnits)} units</span>
                  <span>Remaining: {formatUnits(Math.max(totalUnits - completedUnits, 0))} units</span>
                </div>
              </div>

              <ul className="flex flex-col gap-space-sm">
                {(data.curriculum?.panels ?? []).slice(0, 3).map((panel) => {
                  const panelCourses = panel.terms.flatMap((term) => term.courses);
                  const panelTotal = panelCourses.reduce((total, course) => total + (course.units ?? 0), 0);
                  const panelDone = panelCourses
                    .filter((course) => course.isCompleted)
                    .reduce((total, course) => total + (course.units ?? 0), 0);
                  const panelPercent = panelTotal > 0 ? Math.round((panelDone / panelTotal) * 100) : 0;

                  return (
                    <li key={panel.id}>
                      <div className="flex items-center justify-between gap-space-sm">
                        <span className="truncate text-body-sm text-on-surface">{panel.programName}</span>
                        <span className="shrink-0 font-mono text-data-code text-secondary">
                          {panelPercent}% · {formatUnits(panelDone)}/{formatUnits(panelTotal)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-container-highest">
                        <div
                          className="h-full rounded-full bg-primary-container"
                          style={{ width: `${panelPercent}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>

              <Link
                href="/curriculum"
                className="inline-flex items-center justify-center gap-1 rounded-sm bg-surface-container-low px-space-md py-space-sm text-label-md font-semibold text-primary hover:bg-surface-container"
              >
                Audit full curriculum checklist
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-space-sm">
                <Megaphone aria-hidden="true" className="size-[22px] text-primary" />
                Registrar Bulletins
              </CardTitle>
              <span className="flex size-5 items-center justify-center rounded-full bg-danger-bg font-mono text-data-code font-semibold text-on-error-container">
                {announcements.length}
              </span>
            </CardHeader>
            <CardContent className="p-0">
              {announcements.length === 0 ? (
                <EmptyState
                  icon={Megaphone}
                  title="No announcements"
                  description="The registrar has not published any bulletins for this term."
                  className="rounded-none border-0"
                />
              ) : (
                <ul className="divide-y divide-outline-variant">
                  {announcements.map((announcement) => (
                    <li key={announcement.id} className="px-space-md py-space-sm">
                      <div className="rounded-lg bg-surface-container-low/60 p-space-md">
                        <h3 className="text-body-md font-semibold text-on-surface">
                          {announcement.title}
                        </h3>
                        {announcement.linkUrl && (
                          <a
                            href={announcement.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-space-xs inline-flex items-center gap-1 text-label-md font-semibold text-primary hover:underline"
                          >
                            View link
                            <ArrowRight aria-hidden="true" className="size-4" />
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-space-lg xl:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-space-sm">
                <UserRound aria-hidden="true" className="size-5 text-primary" />
                Enrollment Status
              </CardTitle>
              {status?.isEnrolled && (
                <Badge variant="success" size="sm" dot>
                  Enrolled
                </Badge>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-space-sm">
              <p className="text-body-md text-on-surface">
                {status?.statusText?.replace(/^Status:\s*-?\s*/i, "") ??
                  "No enrollment status has been synced yet."}
              </p>
              {status?.programYear && (
                <p className="font-mono text-data-code text-secondary">{status.programYear}</p>
              )}
            </CardContent>
          </Card>

          {showDeansList && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-space-sm">
                  <Award aria-hidden="true" className="size-5 text-gold" />
                  Dean&rsquo;s List
                </CardTitle>
                {latestHonour && (
                  <span className="rounded-sm bg-surface-container px-space-sm py-0.5 font-mono text-data-code text-secondary">
                    {compactSemester(latestHonour.semester)}
                  </span>
                )}
              </CardHeader>
              <CardContent className="p-0" style={{ padding: 0 }}>
                <DataTable
                  columns={deanListColumns}
                  data={deanList}
                  keyExtractor={(entry) => entry.id}
                  caption="Dean's List recognition per semester"
                  emptyMessage="No Dean's List entries on record."
                  className="rounded-none border-0 border-t border-outline-variant shadow-none"
                />
              </CardContent>
              <CardFooter>
                <span className="text-body-sm text-on-surface-variant">
                  {deanList.length} semester{deanList.length === 1 ? "" : "s"} recognised
                </span>
              </CardFooter>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-space-sm">
                <CircleDollarSign aria-hidden="true" className="size-5 text-primary" />
                Account Balance
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-space-xs">
              <p className="font-display text-headline-lg text-primary">
                {formatCurrency(ledger?.totalBalance, ledger?.currency ?? "PHP")}
              </p>
              <p className="text-body-sm text-on-surface-variant">
                {nextDue?.dueDate ? `Next due ${formatDate(nextDue.dueDate)}` : "No due date posted"}
              </p>
              <Link
                href="/soa"
                className="mt-space-sm inline-flex items-center gap-1 text-label-md font-semibold text-primary hover:underline"
              >
                Open statement of account
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
