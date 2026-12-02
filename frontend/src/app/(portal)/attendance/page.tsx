"use client";

import React from "react";
import {
  CalendarCheck,
  CalendarX,
  CheckCircle2,
  ChevronDown,
  Clock,
  Filter,
  Layers,
  RefreshCw,
  Search,
} from "lucide-react";
import { clientApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { AttendanceData, AttendanceRecord, AttendanceType } from "@/types/api";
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
  StaleBadge,
  StatCard,
  type BadgeVariant,
  type Column,
} from "@/components/ui";

type AttendanceMeta = { semesterLabel: string; fetchedAt: string | null; stale: boolean };
type AttendanceResponse = { data: AttendanceData; meta: AttendanceMeta };

/** Badge tone + legend copy for every attendance exception the API can return. */
const ATTENDANCE_TYPE_CONFIG: Record<
  AttendanceType,
  { label: string; variant: BadgeVariant; description: string }
> = {
  ABSENT: {
    label: "Absent",
    variant: "danger",
    description: "No attendance record was captured for the scheduled session.",
  },
  LATE: {
    label: "Late",
    variant: "warning",
    description: "Checked in after the session start time.",
  },
};

const STATUS_FILTER_OPTIONS: { value: AttendanceType | "ALL"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ABSENT", label: "Absent" },
  { value: "LATE", label: "Late" },
];

const EMPTY_CELL = <span className="text-outline">—</span>;

const SELECT_CLASSES =
  "h-10 w-full appearance-none rounded-sm border border-outline-variant bg-surface-container-lowest pl-space-sm pr-8 text-body-md text-on-surface shadow-surface transition-colors hover:bg-surface-container-low focus:outline-none focus:ring-2 focus:ring-primary-container";

const FIELD_LABEL_CLASSES = "text-label-sm font-semibold tracking-wider text-secondary uppercase";

/** Weekday of an attendance date, rendered in the campus timezone. */
function formatWeekday(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "long",
    timeZone: "Asia/Manila",
  }).format(date);
}

interface ClassSummary {
  classCode: string;
  courseTitle: string;
  absences: number;
  lates: number;
  claimed: number;
  lastRecorded: string;
}

/** Groups the exception records per class so the breakdown table mirrors the prototype. */
function summariseByClass(records: AttendanceRecord[]): ClassSummary[] {
  const summaries = new Map<string, ClassSummary>();

  for (const record of records) {
    const existing = summaries.get(record.classCode);
    if (!existing) {
      summaries.set(record.classCode, {
        classCode: record.classCode,
        courseTitle: record.courseTitle,
        absences: record.attendanceType === "ABSENT" ? 1 : 0,
        lates: record.attendanceType === "LATE" ? 1 : 0,
        claimed: record.dateClaimed ? 1 : 0,
        lastRecorded: record.absenceDate,
      });
      continue;
    }

    if (record.attendanceType === "ABSENT") existing.absences += 1;
    if (record.attendanceType === "LATE") existing.lates += 1;
    if (record.dateClaimed) existing.claimed += 1;
    if (new Date(record.absenceDate).getTime() > new Date(existing.lastRecorded).getTime()) {
      existing.lastRecorded = record.absenceDate;
    }
  }

  return [...summaries.values()].sort((a, b) => {
    const totalDelta = b.absences + b.lates - (a.absences + a.lates);
    return totalDelta !== 0 ? totalDelta : a.classCode.localeCompare(b.classCode);
  });
}

const CLASS_COLUMNS: Column<ClassSummary>[] = [
  {
    key: "classCode",
    header: "Class & Course",
    render: (summary) => (
      <div className="flex items-center gap-space-xs">
        <span aria-hidden="true" className="h-6 w-1.5 shrink-0 rounded-full bg-primary" />
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="font-mono text-data-tabular font-bold text-primary">
            {summary.classCode}
          </span>
          <span className="truncate text-body-sm text-secondary">{summary.courseTitle}</span>
        </span>
      </div>
    ),
  },
  {
    key: "absences",
    header: "Absences",
    align: "right",
    numeric: true,
    className: "whitespace-nowrap",
    render: (summary) => (
      <span className={summary.absences > 0 ? "text-danger" : "text-secondary"}>
        {summary.absences}
      </span>
    ),
  },
  {
    key: "lates",
    header: "Late",
    align: "right",
    numeric: true,
    className: "whitespace-nowrap",
    render: (summary) => (
      <span className={summary.lates > 0 ? "text-warning" : "text-secondary"}>{summary.lates}</span>
    ),
  },
  {
    key: "records",
    header: "Records",
    align: "right",
    numeric: true,
    className: "whitespace-nowrap",
    render: (summary) => (
      <span className="text-on-surface">{summary.absences + summary.lates}</span>
    ),
  },
  {
    key: "claimed",
    header: "Claimed",
    align: "right",
    numeric: true,
    mobileHidden: true,
    className: "hidden whitespace-nowrap lg:table-cell",
    headerClassName: "hidden lg:table-cell",
    render: (summary) => (
      <span className={summary.claimed > 0 ? "text-success" : "text-secondary"}>
        {summary.claimed}
      </span>
    ),
  },
  {
    key: "lastRecorded",
    header: "Latest entry",
    align: "right",
    mobileHidden: true,
    className: "hidden whitespace-nowrap lg:table-cell",
    headerClassName: "hidden lg:table-cell",
    render: (summary) => (
      <span className="font-mono text-data-code text-secondary">
        {formatDate(summary.lastRecorded)}
      </span>
    ),
  },
];

const LOG_COLUMNS: Column<AttendanceRecord>[] = [
  {
    key: "absenceDate",
    header: "Date",
    className: "whitespace-nowrap",
    render: (record) => {
      const weekday = formatWeekday(record.absenceDate);
      return (
        <span className="flex flex-col leading-tight">
          <span className="font-mono text-data-tabular font-medium text-on-surface">
            {formatDate(record.absenceDate)}
          </span>
          {weekday && <span className="text-label-sm text-secondary">{weekday}</span>}
        </span>
      );
    },
  },
  {
    key: "courseTitle",
    header: "Course",
    render: (record) => (
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="font-mono text-data-tabular font-bold text-primary">
          {record.classCode}
        </span>
        <span className="truncate text-body-sm text-secondary">{record.courseTitle}</span>
      </span>
    ),
  },
  {
    key: "attendanceType",
    header: "Status",
    className: "whitespace-nowrap",
    render: (record) => {
      const status = ATTENDANCE_TYPE_CONFIG[record.attendanceType];
      return (
        <Badge variant={status.variant} size="sm" dot>
          {status.label}
        </Badge>
      );
    },
  },
  {
    key: "remarks",
    header: "Remarks",
    render: (record) =>
      record.remarks ? (
        <span className="text-body-sm text-on-surface-variant">{record.remarks}</span>
      ) : (
        EMPTY_CELL
      ),
  },
  {
    key: "dateDropped",
    header: "Dropped",
    mobileHidden: true,
    className: "hidden whitespace-nowrap lg:table-cell",
    headerClassName: "hidden lg:table-cell",
    render: (record) =>
      record.dateDropped ? (
        <span className="font-mono text-data-code text-secondary">
          {formatDate(record.dateDropped)}
        </span>
      ) : (
        EMPTY_CELL
      ),
  },
  {
    key: "dateClaimed",
    header: "Claimed",
    mobileHidden: true,
    className: "hidden whitespace-nowrap xl:table-cell",
    headerClassName: "hidden xl:table-cell",
    render: (record) =>
      record.dateClaimed ? (
        <span className="font-mono text-data-code text-secondary">
          {formatDate(record.dateClaimed)}
        </span>
      ) : (
        <Badge variant="neutral" size="sm">
          Unclaimed
        </Badge>
      ),
  },
];

export default function AttendancePage() {
  const [data, setData] = React.useState<AttendanceData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<AttendanceMeta | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<AttendanceType | "ALL">("ALL");
  const [classFilter, setClassFilter] = React.useState<string>("ALL");

  React.useEffect(() => {
    clientApi
      .get<AttendanceResponse>("/attendance")
      .then((res) => {
        setData(res.data);
        setMeta(res.meta);
        setError(null);
      })
      .catch((err) => {
        if (err.status === 401) {
          window.location.href = "/login";
        } else {
          setError(err.message || "Failed to load attendance");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const records = data?.records ?? [];
  const classSummaries = summariseByClass(records);

  const normalisedSearch = searchTerm.trim().toLowerCase();
  const filteredRecords = records.filter((record) => {
    const matchesSearch =
      normalisedSearch === "" ||
      record.courseTitle.toLowerCase().includes(normalisedSearch) ||
      record.classCode.toLowerCase().includes(normalisedSearch) ||
      (record.remarks?.toLowerCase().includes(normalisedSearch) ?? false);
    const matchesType = typeFilter === "ALL" || record.attendanceType === typeFilter;
    const matchesClass = classFilter === "ALL" || record.classCode === classFilter;
    return matchesSearch && matchesType && matchesClass;
  });
  const isFiltered = normalisedSearch !== "" || typeFilter !== "ALL" || classFilter !== "ALL";

  const absenceCount = records.filter((record) => record.attendanceType === "ABSENT").length;
  const lateCount = records.filter((record) => record.attendanceType === "LATE").length;
  const claimedCount = records.filter((record) => Boolean(record.dateClaimed)).length;
  const classesWithAbsences = classSummaries.filter((summary) => summary.absences > 0).length;
  const classesWithLates = classSummaries.filter((summary) => summary.lates > 0).length;

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await clientApi.get<AttendanceResponse>("/attendance");
      setData(res.data);
      setMeta(res.meta);
      setError(null);
    } catch (err) {
      if (err instanceof Error && "status" in err) {
        const apiErr = err as { status: number; message: string };
        if (apiErr.status === 401) {
          window.location.href = "/login";
        } else {
          setError(apiErr.message || "Failed to refresh attendance");
        }
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setTypeFilter("ALL");
    setClassFilter("ALL");
  };

  const semesterLabel = meta?.semesterLabel ?? "the current semester";

  if (loading && !data) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest">
        <Spinner size="lg" label="Loading attendance" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-space-lg">
        <PageHeader
          eyebrow="Registrar records"
          title="Attendance Tracking & Records"
          subtitle="Absences and tardiness recorded for enrolled courses"
        />
        <Alert
          variant="danger"
          title="Attendance could not be loaded"
          action={
            <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        eyebrow="Registrar records"
        title="Attendance Tracking & Records"
        subtitle={`Absences and tardiness recorded for enrolled courses in ${semesterLabel}`}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefresh}
            loading={loading}
            leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
          >
            Refresh
          </Button>
        }
      />

      <StaleBadge meta={meta} className="-mt-space-sm" />

      <Alert
        variant="info"
        title="Official attendance records"
        action={
          <Badge variant="neutral" size="sm">
            {absenceCount} absent · {lateCount} late
          </Badge>
        }
      >
        Absence and tardiness entries are synced from the university attendance system. Faculty
        amendments may appear after the next refresh.
      </Alert>

      {records.length === 0 ? (
        <EmptyState
          icon={CalendarX}
          title="No attendance records yet"
          description={`No absence or tardiness has been recorded for ${semesterLabel}. Records appear here once the module is synced.`}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
            >
              Sync attendance
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-space-sm">
                <Filter aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Filters</CardTitle>
              </div>
              <span className="font-mono text-data-code text-secondary">
                {isFiltered
                  ? `${filteredRecords.length} of ${records.length} shown`
                  : `${records.length} ${records.length === 1 ? "record" : "records"}`}
              </span>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-space-md sm:grid-cols-2 lg:grid-cols-12">
              <div className="flex flex-col gap-1 lg:col-span-6">
                <label htmlFor="attendance-search" className={FIELD_LABEL_CLASSES}>
                  Search
                </label>
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-space-sm size-4 -translate-y-1/2 text-outline"
                  />
                  <input
                    id="attendance-search"
                    type="search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search course, class code or remarks"
                    className="h-10 w-full rounded-sm border border-outline-variant bg-surface-container-lowest pr-space-sm pl-8 text-body-md text-on-surface shadow-surface transition-colors placeholder:text-outline focus:ring-2 focus:ring-primary-container focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 lg:col-span-3">
                <label htmlFor="attendance-class" className={FIELD_LABEL_CLASSES}>
                  Class
                </label>
                <div className="relative">
                  <select
                    id="attendance-class"
                    value={classFilter}
                    onChange={(event) => setClassFilter(event.target.value)}
                    className={SELECT_CLASSES}
                  >
                    <option value="ALL">All classes ({classSummaries.length})</option>
                    {classSummaries.map((summary) => (
                      <option key={summary.classCode} value={summary.classCode}>
                        {summary.classCode} — {summary.courseTitle}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-space-sm size-4 -translate-y-1/2 text-secondary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 lg:col-span-3">
                <span id="attendance-status-label" className={FIELD_LABEL_CLASSES}>
                  Status
                </span>
                <div
                  role="group"
                  aria-labelledby="attendance-status-label"
                  className="inline-flex h-10 items-center gap-1 rounded-sm bg-surface-container p-1"
                >
                  {STATUS_FILTER_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTypeFilter(option.value)}
                      aria-pressed={typeFilter === option.value}
                      className={cn(
                        "h-full flex-1 rounded-sm px-2 text-label-md font-medium transition-colors",
                        typeFilter === option.value
                          ? "bg-surface-container-lowest text-primary shadow-surface"
                          : "text-secondary hover:text-on-surface"
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>


          <div className="grid grid-cols-1 gap-space-md sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total absences"
              value={absenceCount}
              hint={`${classesWithAbsences} of ${classSummaries.length} classes affected`}
              icon={CalendarX}
              tone="danger"
            />
            <StatCard
              label="Late arrivals"
              value={lateCount}
              hint={`${classesWithLates} of ${classSummaries.length} classes affected`}
              icon={Clock}
              tone="warning"
            />
            <StatCard
              label="Classes with entries"
              value={classSummaries.length}
              hint="Classes carrying an exception record"
              icon={Layers}
              tone="primary"
            />
            <StatCard
              label="Claimed"
              value={claimedCount}
              hint={`${records.length - claimedCount} unclaimed`}
              icon={CheckCircle2}
              tone="success"
            />
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-space-sm">
                <CalendarCheck aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Subject-Level Breakdown</CardTitle>
                <Badge variant="neutral" size="sm">
                  {classSummaries.length} {classSummaries.length === 1 ? "class" : "classes"}
                </Badge>
              </div>
              <span className="font-mono text-data-code text-secondary">Exceptions per class</span>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={CLASS_COLUMNS}
                data={classSummaries}
                keyExtractor={(summary) => summary.classCode}
                caption="Absences and tardiness grouped per class"
                className="rounded-none border-0"
              />
            </CardContent>
            <CardFooter>
              <div className="flex flex-wrap items-center gap-space-md text-label-md text-secondary">
                <span>
                  Absences{" "}
                  <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                    {absenceCount}
                  </span>
                </span>
                <span aria-hidden="true" className="text-outline-variant">
                  •
                </span>
                <span>
                  Late{" "}
                  <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                    {lateCount}
                  </span>
                </span>
              </div>
              <span className="font-mono text-data-code text-secondary">
                Sessions held and present counts are not reported by the API
              </span>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-space-sm">
                <Clock aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Detailed Attendance Log</CardTitle>
                <Badge variant={isFiltered ? "info" : "neutral"} size="sm">
                  {isFiltered
                    ? `${filteredRecords.length} of ${records.length} shown`
                    : `${records.length} ${records.length === 1 ? "entry" : "entries"}`}
                </Badge>
              </div>
              {isFiltered && (
                <Button variant="ghost" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={LOG_COLUMNS}
                data={filteredRecords}
                keyExtractor={(record) => record.id}
                caption="Absence and tardiness log for the current semester"
                striped
                className="rounded-none border-0"
                emptyState={
                  isFiltered ? (
                    <EmptyState
                      icon={Search}
                      title="No attendance logs match your filter"
                      description="Try a different class, status or search term to widen the results."
                      action={
                        <Button variant="secondary" size="sm" onClick={resetFilters}>
                          Clear filters
                        </Button>
                      }
                    />
                  ) : (
                    <EmptyState
                      icon={CalendarX}
                      title="No attendance records yet"
                      description="Records appear here once the module is synced from the university portal."
                      action={
                        <Button variant="secondary" size="sm" onClick={handleRefresh}>
                          Sync attendance
                        </Button>
                      }
                    />
                  )
                }
              />
            </CardContent>
            <CardFooter>
              <p className="text-body-sm text-on-surface-variant">
                Attendance records are updated by faculty within 24 hours of class adjournment.
              </p>
              <StaleBadge meta={meta} />
            </CardFooter>
          </Card>
        </>
      )}
    </div>
  );
}

