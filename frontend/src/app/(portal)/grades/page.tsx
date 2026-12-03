"use client";

import React from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  ExternalLink,
  GraduationCap,
  ListOrdered,
  RefreshCw,
  Search,
  type LucideIcon,
} from "lucide-react";
import { clientApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatUnits } from "@/lib/format";
import { usePersistentBoolean } from "@/lib/use-persistent-boolean";
import { GradesData, GradeRecord, GradeStatus } from "@/types/api";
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
  Switch,
  type BadgeVariant,
  type Column,
} from "@/components/ui";

type GradesMeta = { semesterLabel: string; fetchedAt: string; stale: boolean };
type GradesResponse = { data: GradesData; meta: GradesMeta };

/** Badge tone + legend copy for every grade lifecycle state the API can return. */
const GRADE_STATUS_CONFIG: Record<
  GradeStatus,
  { label: string; variant: BadgeVariant; description: string }
> = {
  GRADED: {
    label: "Graded",
    variant: "success",
    description: "Final grade has been released by the faculty.",
  },
  PENDING_EVALUATION: {
    label: "Pending evaluation",
    variant: "warning",
    description: "Complete the faculty evaluation to unlock this grade.",
  },
  IN_PROGRESS: {
    label: "In progress",
    variant: "info",
    description: "The grading window is still open for this course.",
  },
};

const STATUS_FILTER_OPTIONS: { value: GradeStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All statuses" },
  { value: "GRADED", label: "Graded" },
  { value: "PENDING_EVALUATION", label: "Pending evaluation" },
  { value: "IN_PROGRESS", label: "In progress" },
];

const EMPTY_CELL = <span className="text-outline">—</span>;

const SELECT_CLASSES =
  "h-8 w-full appearance-none rounded-sm border border-outline-variant bg-surface-container-lowest pl-space-sm pr-8 text-label-md text-on-surface shadow-surface transition-colors hover:bg-surface-container-low focus:outline-none focus:ring-2 focus:ring-primary-container";

const LINK_BUTTON_CLASSES =
  "inline-flex items-center gap-1 rounded-sm border border-outline-variant bg-surface-container-lowest px-2 py-1 text-label-md font-medium text-primary shadow-surface transition-colors hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none";

function GradeValue({
  value,
  emphasise = false,
  hidden = false,
}: { value?: string; emphasise?: boolean; hidden?: boolean }) {
  if (!value) return EMPTY_CELL;
  if (hidden) {
    return (
      <span
        className="inline-block rounded-sm px-1.5 py-0.5 font-mono text-data-tabular font-bold text-on-surface-variant"
        aria-label="Grade hidden"
      >
        •••
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-block rounded-sm px-1.5 py-0.5 font-mono text-data-tabular font-bold",
        emphasise ? "bg-secondary-container text-primary" : "text-on-surface"
      )}
    >
      {value}
    </span>
  );
}

function EvaluateLink({ href, label = "Evaluate" }: { href: string; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON_CLASSES}>
      <ExternalLink aria-hidden="true" className="size-3.5" />
      {label}
    </a>
  );
}

function MetricCard({
  label,
  hint,
  value,
  icon: Icon,
}: {
  label: string;
  hint: string;
  value: React.ReactNode;
  icon: LucideIcon;
}) {
  return (
    <Card padding="md" className="flex flex-col justify-between gap-space-sm">
      <div className="flex items-start justify-between gap-space-sm">
        <div className="min-w-0">
          <p className="text-label-sm font-semibold tracking-wider text-secondary uppercase">
            {label}
          </p>
          <p className="mt-0.5 text-body-sm text-on-surface-variant">{hint}</p>
        </div>
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary-container text-primary"
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="font-display text-display leading-none text-primary">{value}</p>
    </Card>
  );
}

function buildGradeColumns(hidden: boolean): Column<GradeRecord>[] {
  return [
  {
    key: "courseNumber",
    header: "Subject Code",
    className: "whitespace-nowrap",
    render: (record) => (
      <div className="flex items-center gap-space-xs">
        <span aria-hidden="true" className="h-6 w-1.5 shrink-0 rounded-full bg-primary" />
        <span className="flex flex-col leading-tight">
          <span className="font-mono text-data-tabular font-bold text-primary">
            {record.courseNumber}
          </span>
          <span className="font-mono text-data-code text-secondary">{record.classCode}</span>
        </span>
      </div>
    ),
  },
  {
    key: "units",
    header: "Units",
    align: "right",
    numeric: true,
    className: "whitespace-nowrap",
    render: (record) => formatUnits(record.units),
  },
  {
    key: "prelimGrade",
    header: "Prelim",
    align: "center",
    numeric: true,
    mobileHidden: true,
    className: "hidden lg:table-cell",
    headerClassName: "hidden lg:table-cell",
    render: (record) => <GradeValue value={record.prelimGrade} hidden={hidden} />,
  },
  {
    key: "midtermGrade",
    header: "Midterm",
    align: "center",
    numeric: true,
    render: (record) => <GradeValue value={record.midtermGrade} hidden={hidden} />,
  },
  {
    key: "tentativeFinalGrade",
    header: "Tentative Final",
    align: "center",
    numeric: true,
    mobileHidden: true,
    className: "hidden lg:table-cell",
    headerClassName: "hidden lg:table-cell",
    render: (record) =>
      <GradeValue value={record.tentativeFinalGrade} hidden={hidden} />,
  },
  {
    key: "finalGrade",
    header: "Final Grade",
    align: "center",
    numeric: true,
    render: (record) =>
      <GradeValue value={record.finalGrade} emphasise hidden={hidden} />,
  },
  {
    key: "gradeStatus",
    header: "Status / Remarks",
    className: "whitespace-nowrap",
    render: (record) => {
      const status = GRADE_STATUS_CONFIG[record.gradeStatus];
      return (
        <Badge variant={status.variant} size="sm" dot>
          {status.label}
        </Badge>
      );
    },
  },
  {
    key: "weights",
    header: "Weights",
    mobileHidden: true,
    className: "hidden xl:table-cell",
    headerClassName: "hidden xl:table-cell",
    render: (record) => (
      <span className="text-body-sm text-on-surface-variant">{record.weights ?? "—"}</span>
    ),
  },
  {
    key: "actions",
    header: <span className="sr-only">Actions</span>,
    align: "right",
    className: "whitespace-nowrap",
    render: (record) =>
      record.evaluationUrl ? <EvaluateLink href={record.evaluationUrl} /> : EMPTY_CELL,
  },
  ];
}

export default function GradesPage() {
  const [data, setData] = React.useState<GradesData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<GradesMeta | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<GradeStatus | "ALL">("ALL");
  const [hideGrades, setHideGrades] = usePersistentBoolean("slu.grades.hide", true);

  const COLUMNS = buildGradeColumns(hideGrades);

  React.useEffect(() => {
    clientApi.get<GradesResponse>("/grades")
      .then((res) => {
        setData(res.data);
        setMeta(res.meta);
        setError(null);
      })
      .catch((err) => {
        if (err.status === 401) {
          window.location.href = "/login";
        } else {
          setError(err.message || "Failed to load grades");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const records = data?.records ?? [];
  const completionDeadline = data?.completionDeadline;

  const normalisedSearch = searchTerm.trim().toLowerCase();
  const filteredRecords = records.filter((record) => {
    const matchesSearch =
      normalisedSearch === "" ||
      record.courseNumber.toLowerCase().includes(normalisedSearch) ||
      record.classCode.toLowerCase().includes(normalisedSearch) ||
      (record.weights?.toLowerCase().includes(normalisedSearch) ?? false);
    const matchesStatus = statusFilter === "ALL" || record.gradeStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const isFiltered = normalisedSearch !== "" || statusFilter !== "ALL";

  const totalUnits = records.reduce(
    (sum, record) => (Number.isFinite(record.units) ? sum + record.units : sum),
    0
  );
  const gradedCount = records.filter((record) => record.gradeStatus === "GRADED").length;
  const inProgressCount = records.filter((record) => record.gradeStatus === "IN_PROGRESS").length;
  const pendingRecords = records.filter(
    (record) => record.gradeStatus === "PENDING_EVALUATION"
  );

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await clientApi.get<GradesResponse>("/grades");
      setData(res.data);
      setMeta(res.meta);
      setError(null);
    } catch (err) {
      if (err instanceof Error && "status" in err) {
        const apiErr = err as { status: number; message: string };
        if (apiErr.status === 401) {
          window.location.href = "/login";
        } else {
          setError(apiErr.message || "Failed to refresh grades");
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
    setStatusFilter("ALL");
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest">
        <Spinner size="lg" label="Loading grades" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-space-lg">
        <PageHeader
          eyebrow="Academic records"
          title="Academic Grades & Assessment"
          subtitle="Midterm and final evaluation reports for enrolled courses"
        />
        <Alert
          variant="danger"
          title="Grades could not be loaded"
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
        eyebrow="Academic records"
        title="Academic Grades & Assessment"
        subtitle="Midterm and final evaluation reports for enrolled courses"
        actions={
          <div className="flex items-center gap-space-sm">
            <Switch
              checked={hideGrades}
              onCheckedChange={setHideGrades}
              label="Hide grades"
              description="Mask all grade values"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              loading={loading}
              leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
            >
              Refresh
            </Button>
          </div>
        }
      />

      <StaleBadge meta={meta} className="-mt-space-sm" />

      {completionDeadline ? (
        <Alert
          variant="warning"
          title="Evaluation deadline"
          action={
            <Badge variant="warning" dot>
              {formatDate(completionDeadline)}
            </Badge>
          }
        >
          Complete every faculty evaluation by {formatDate(completionDeadline)} to unlock grades that
          are still pending.
        </Alert>
      ) : pendingRecords.length > 0 ? (
        <Alert variant="info" title="Faculty evaluations required">
          {pendingRecords.length} {pendingRecords.length === 1 ? "course is" : "courses are"} waiting
          for a faculty evaluation before the final grade is released.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-space-md sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Courses enrolled"
          hint="Current semester load"
          value={records.length}
          icon={ClipboardList}
        />
        <MetricCard
          label="Total units"
          hint="Registered credit units"
          value={<span className="font-tabular">{formatUnits(totalUnits)}</span>}
          icon={BookOpen}
        />
        <MetricCard
          label="Grades released"
          hint="Final grades posted"
          value={gradedCount}
          icon={CheckCircle2}
        />
        <MetricCard
          label="Awaiting evaluation"
          hint={
            inProgressCount > 0
              ? `${inProgressCount} still in progress`
              : "No evaluations outstanding"
          }
          value={pendingRecords.length}
          icon={Clock}
        />
      </div>

      <div className="grid grid-cols-1 gap-space-lg xl:grid-cols-12 xl:items-start">
        <div className="flex flex-col gap-space-md xl:col-span-8">
          <Card>
            <CardHeader>
              <div className="flex min-w-0 flex-wrap items-center gap-space-sm">
                <ListOrdered aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Course Assessment</CardTitle>
                <Badge variant="neutral" size="sm">
                  {records.length} {records.length === 1 ? "course" : "courses"}
                </Badge>
              </div>
              <div className="flex w-full flex-wrap items-center gap-space-sm sm:w-auto">
                <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-space-sm size-4 -translate-y-1/2 text-outline"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search subject or class code"
                    aria-label="Search grades"
                    className="h-8 w-full rounded-sm border border-outline-variant bg-surface-container-lowest pr-space-sm pl-8 text-body-sm text-on-surface shadow-surface transition-colors placeholder:text-outline focus:ring-2 focus:ring-primary-container focus:outline-none"
                  />
                </div>
                <div className="relative">
                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value as GradeStatus | "ALL")
                    }
                    aria-label="Filter by grade status"
                    className={SELECT_CLASSES}
                  >
                    {STATUS_FILTER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-space-xs size-4 -translate-y-1/2 text-secondary"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <DataTable
                columns={COLUMNS}
                data={filteredRecords}
                keyExtractor={(record) => record.id}
                caption="Course assessment for the current semester"
                className="rounded-none border-0"
                emptyState={
                  isFiltered ? (
                    <EmptyState
                      icon={Search}
                      title="No matching courses"
                      description="No course matches the current search and status filter."
                      action={
                        <Button variant="secondary" size="sm" onClick={resetFilters}>
                          Clear filters
                        </Button>
                      }
                    />
                  ) : (
                    <EmptyState
                      icon={GraduationCap}
                      title="No grades yet"
                      description="Grades appear here once the current semester records are synced from the university portal."
                      action={
                        <Button variant="secondary" size="sm" onClick={handleRefresh}>
                          Sync grades
                        </Button>
                      }
                    />
                  )
                }
              />
            </CardContent>

            <CardFooter>
              <div className="flex flex-wrap items-center gap-space-md text-label-md text-secondary">
                <span>
                  Total units{" "}
                  <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                    {formatUnits(totalUnits)}
                  </span>
                </span>
                <span aria-hidden="true" className="text-outline-variant">
                  •
                </span>
                <span>
                  Grades released{" "}
                  <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                    {gradedCount} / {records.length}
                  </span>
                </span>
              </div>
              <span className="font-mono text-data-code text-secondary">
                {isFiltered
                  ? `${filteredRecords.length} of ${records.length} shown`
                  : completionDeadline
                    ? `Final grades posting closes ${formatDate(completionDeadline)}`
                    : null}
              </span>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-space-sm">
                <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Status Legend</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-space-sm sm:grid-cols-3">
              {(Object.keys(GRADE_STATUS_CONFIG) as GradeStatus[]).map((status) => {
                const config = GRADE_STATUS_CONFIG[status];
                return (
                  <div
                    key={status}
                    className="flex flex-col gap-space-xs rounded-md bg-surface-container-low p-space-sm"
                  >
                    <Badge variant={config.variant} size="sm" dot>
                      {config.label}
                    </Badge>
                    <p className="text-body-sm text-on-surface-variant">{config.description}</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-space-md xl:col-span-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-space-sm">
                <Clock aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Evaluation Queue</CardTitle>
              </div>
              <Badge variant={pendingRecords.length > 0 ? "warning" : "neutral"} size="sm">
                {pendingRecords.length}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-space-sm">
              {pendingRecords.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">
                  Nothing is blocking a grade release right now.
                </p>
              ) : (
                pendingRecords.map((record) => (
                  <div
                    key={record.id}
                    className="flex flex-wrap items-center justify-between gap-space-sm rounded-md bg-surface-container-low px-space-sm py-space-xs"
                  >
                    <span className="min-w-0">
                      <span className="block font-mono text-data-tabular font-semibold text-primary">
                        {record.courseNumber}
                      </span>
                      <span className="block font-mono text-data-code text-secondary">
                        {record.classCode}
                      </span>
                    </span>
                    {record.evaluationUrl ? (
                      <EvaluateLink href={record.evaluationUrl} label="Evaluate faculty" />
                    ) : (
                      <Badge variant="warning" size="sm">
                        Pending
                      </Badge>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
