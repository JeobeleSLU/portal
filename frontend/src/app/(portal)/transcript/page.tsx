"use client";

import React from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  GraduationCap,
  RefreshCw,
  Search,
  type LucideIcon,
} from "lucide-react";
import { clientApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatUnits } from "@/lib/format";
import { GradeStatus, TranscriptCourse, TranscriptData } from "@/types/api";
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
  type BadgeVariant,
  type Column,
} from "@/components/ui";

type TranscriptMeta = { semesterLabel: string; fetchedAt: string; stale: boolean };
type TranscriptResponse = { data: TranscriptData; meta: TranscriptMeta };

/** Chip tone + explanation for every grade lifecycle state the API can return. */
const GRADE_STATUS_CONFIG: Record<
  GradeStatus,
  { label: string; variant: BadgeVariant; description: string }
> = {
  GRADED: {
    label: "Graded",
    variant: "success",
    description: "Final grade released and credited to the scholastic record.",
  },
  PENDING_EVALUATION: {
    label: "Pending evaluation",
    variant: "warning",
    description: "A faculty evaluation must be completed before the grade is released.",
  },
  IN_PROGRESS: {
    label: "In progress",
    variant: "info",
    description: "Grading window is still open; units are credited once finalized.",
  },
};

const EMPTY_CELL = <span className="text-outline">—</span>;

const SELECT_CLASSES =
  "h-8 w-full appearance-none rounded-sm border border-outline-variant bg-surface-container-lowest pl-space-sm pr-8 text-label-md text-on-surface shadow-surface transition-colors hover:bg-surface-container-low focus:outline-none focus:ring-2 focus:ring-primary-container";

const CHIP_CLASSES =
  "inline-flex items-center gap-1 rounded-sm bg-surface-container-lowest px-space-sm py-1 text-label-sm text-secondary";

/** Numeric grade values only — non-numeric entries are ignored when averaging. */
function parseGradeValue(raw?: string): number | null {
  if (!raw) return null;
  const value = Number(raw.trim());
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Unit-weighted average across every course that already carries a numeric grade. */
function computeGwa(courses: TranscriptCourse[]): number | null {
  let weighted = 0;
  let units = 0;
  for (const course of courses) {
    const grade = parseGradeValue(course.grade);
    if (grade === null || !Number.isFinite(course.units) || course.units <= 0) continue;
    weighted += grade * course.units;
    units += course.units;
  }
  return units > 0 ? weighted / units : null;
}

function formatGwa(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

function sumUnits(courses: TranscriptCourse[]): number {
  return courses.reduce(
    (sum, course) => (Number.isFinite(course.units) ? sum + course.units : sum),
    0
  );
}

const COLUMNS: Column<TranscriptCourse>[] = [
  {
    key: "courseNumber",
    header: "Course Code",
    className: "whitespace-nowrap",
    render: (course) => (
      <span className="flex items-center gap-space-xs">
        <span aria-hidden="true" className="h-6 w-1.5 shrink-0 rounded-full bg-primary" />
        <span className="font-mono text-data-tabular font-bold text-primary">
          {course.courseNumber}
        </span>
      </span>
    ),
  },
  {
    key: "descriptiveTitle",
    header: "Course Title",
    render: (course) => <span className="text-on-surface">{course.descriptiveTitle}</span>,
  },
  {
    key: "units",
    header: "Units",
    align: "right",
    numeric: true,
    className: "whitespace-nowrap",
    render: (course) => formatUnits(course.units),
  },
  {
    key: "grade",
    header: "Grade",
    align: "right",
    numeric: true,
    className: "whitespace-nowrap",
    render: (course) =>
      course.grade ? (
        <span className="inline-block rounded-sm bg-secondary-container px-1.5 py-0.5 font-mono text-data-tabular font-bold text-primary">
          {course.grade}
        </span>
      ) : (
        EMPTY_CELL
      ),
  },
  {
    key: "gradeStatus",
    header: "Remarks",
    align: "center",
    className: "whitespace-nowrap",
    render: (course) => {
      const status = GRADE_STATUS_CONFIG[course.gradeStatus];
      return (
        <Badge variant={status.variant} size="sm" dot>
          {status.label}
        </Badge>
      );
    },
  },
];

function HeaderMetric({
  label,
  hint,
  value,
  icon: Icon,
}: {
  label: string;
  hint?: string;
  value: React.ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex items-start justify-between gap-space-sm px-space-md py-space-sm sm:border-l sm:border-outline-variant sm:first:border-l-0 sm:first:pl-0">
      <div className="min-w-0">
        <p className="text-label-sm font-semibold tracking-wider text-secondary uppercase">
          {label}
        </p>
        <p className="mt-0.5 flex items-baseline gap-space-xs font-display text-headline-md text-primary">
          <span className="font-tabular">{value}</span>
          {hint && (
            <span className="text-body-sm font-normal text-on-surface-variant">{hint}</span>
          )}
        </p>
      </div>
      {Icon && (
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary-container text-primary"
        >
          <Icon className="size-4" />
        </span>
      )}
    </div>
  );
}

export default function TranscriptPage() {
  const [data, setData] = React.useState<TranscriptData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<TranscriptMeta | null>(null);
  const [expandedTerms, setExpandedTerms] = React.useState<Set<number>>(new Set());
  const [searchTerm, setSearchTerm] = React.useState("");
  const [termFilter, setTermFilter] = React.useState<string>("ALL");

  React.useEffect(() => {
    clientApi.get<TranscriptResponse>("/transcript")
      .then((res) => {
        setData(res.data);
        setMeta(res.meta);
        setExpandedTerms(new Set(res.data.terms.map((term) => term.id)));
        setError(null);
      })
      .catch((err) => {
        if (err.status === 401) {
          window.location.href = "/login";
        } else {
          setError(err.message || "Failed to load transcript");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleTerm = (termId: number) => {
    setExpandedTerms(prev => {
      const next = new Set(prev);
      if (next.has(termId)) next.delete(termId);
      else next.add(termId);
      return next;
    });
  };

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await clientApi.get<TranscriptResponse>("/transcript");
      setData(res.data);
      setMeta(res.meta);
      setExpandedTerms(new Set(res.data.terms.map((term) => term.id)));
      setError(null);
    } catch (err) {
      if (err instanceof Error && "status" in err) {
        const apiErr = err as { status: number; message: string };
        if (apiErr.status === 401) {
          window.location.href = "/login";
        } else {
          setError(apiErr.message || "Failed to refresh transcript");
        }
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  const terms = data?.terms ?? [];
  const allCourses = terms.flatMap((term) => term.courses);

  const cumulativeGwa = computeGwa(allCourses);
  const totalUnits = sumUnits(allCourses);
  const completedUnits = sumUnits(
    allCourses.filter((course) => course.gradeStatus === "GRADED")
  );
  const gradedCount = allCourses.filter((course) => course.gradeStatus === "GRADED").length;
  const inProgressCount = allCourses.filter((course) => course.gradeStatus === "IN_PROGRESS").length;
  const pendingCount = allCourses.filter(
    (course) => course.gradeStatus === "PENDING_EVALUATION"
  ).length;
  const openCourses = allCourses.filter((course) => course.gradeStatus !== "GRADED");

  const normalisedSearch = searchTerm.trim().toLowerCase();
  const isFiltered = normalisedSearch !== "" || termFilter !== "ALL";

  const visibleTerms = terms
    .filter((term) => termFilter === "ALL" || String(term.id) === termFilter)
    .map((term) => ({
      term,
      courses:
        normalisedSearch === ""
          ? term.courses
          : term.courses.filter(
              (course) =>
                course.courseNumber.toLowerCase().includes(normalisedSearch) ||
                course.descriptiveTitle.toLowerCase().includes(normalisedSearch)
            ),
    }))
    .filter(({ courses }) => normalisedSearch === "" || courses.length > 0);

  const resetFilters = () => {
    setSearchTerm("");
    setTermFilter("ALL");
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest">
        <Spinner size="lg" label="Loading transcript" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-space-lg">
        <PageHeader
          eyebrow="Office of the University Registrar"
          title="Transcript of Records"
          subtitle="Cumulative collegiate record of completed coursework and computed weighted standing"
        />
        <Alert
          variant="danger"
          title="Transcript could not be loaded"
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

  if (!data || terms.length === 0) {
    return (
      <div className="flex flex-col gap-space-lg">
        <PageHeader
          eyebrow="Office of the University Registrar"
          title="Transcript of Records"
          subtitle="Cumulative collegiate record of completed coursework and computed weighted standing"
        />
        <EmptyState
          icon={FileText}
          title="No transcript data available"
          description="Your scholastic record appears here once the university portal transcript is synced."
          action={
            <Button variant="secondary" size="sm" onClick={handleRefresh} loading={loading}>
              Sync transcript
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <Alert variant="info" title="Informational student copy">
        This transcript is a non-official copy generated from the university portal record. Official
        copies carrying the Registrar&apos;s dry seal can be requested from the Student Services
        counter or the portal helpdesk.
      </Alert>

      <PageHeader
        eyebrow="Office of the University Registrar"
        title="Transcript of Records"
        subtitle="Cumulative collegiate record reflecting completed academic coursework and computed weighted standing"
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

      {/* Cumulative figures block */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-space-sm py-0 sm:grid-cols-2 xl:grid-cols-4">
          <HeaderMetric
            label="Cumulative GWA"
            hint={`of ${gradedCount} graded`}
            value={formatGwa(cumulativeGwa)}
            icon={GraduationCap}
          />
          <HeaderMetric
            label="Units completed"
            hint="credits"
            value={formatUnits(completedUnits)}
            icon={CheckCircle2}
          />
          <HeaderMetric
            label="Units on record"
            hint={`${allCourses.length} courses`}
            value={formatUnits(totalUnits)}
            icon={BookOpen}
          />
          <HeaderMetric
            label="Terms on record"
            hint={openCourses.length > 0 ? `${openCourses.length} open` : "all finalized"}
            value={terms.length}
            icon={FileText}
          />
        </CardContent>
      </Card>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-space-md rounded-lg border border-outline-variant bg-surface-container-low p-space-sm shadow-card">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-space-sm">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-space-sm size-4 -translate-y-1/2 text-outline"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search course code or title"
              aria-label="Search transcript courses"
              className="h-8 w-full rounded-sm border border-outline-variant bg-surface-container-lowest pr-space-sm pl-8 text-body-sm text-on-surface shadow-surface transition-colors placeholder:text-outline focus:ring-2 focus:ring-primary-container focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-space-xs">
            <label
              htmlFor="transcript-term-filter"
              className="text-label-sm font-semibold tracking-wider whitespace-nowrap text-secondary uppercase"
            >
              Term
            </label>
            <select
              id="transcript-term-filter"
              value={termFilter}
              onChange={(event) => setTermFilter(event.target.value)}
              className={SELECT_CLASSES}
            >
              <option value="ALL">All academic terms</option>
              {terms.map((term) => (
                <option key={term.id} value={String(term.id)}>
                  {term.termLabel}
                </option>
              ))}
            </select>
          </div>
        </div>
        <span className="font-mono text-data-code text-secondary">
          {isFiltered
            ? `${visibleTerms.reduce((sum, entry) => sum + entry.courses.length, 0)} of ${allCourses.length} courses shown`
            : `${allCourses.length} courses on record`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-space-lg xl:grid-cols-12 xl:items-start">
        {/* Primary academic ledger */}
        <div className="flex flex-col gap-space-md xl:col-span-8">
          {visibleTerms.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching courses"
              description="No course on this transcript matches the current search and term filter."
              action={
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            visibleTerms.map(({ term, courses }) => {
              const isExpanded = expandedTerms.has(term.id);
              const termUnits = sumUnits(term.courses);
              const termGwa = computeGwa(term.courses);
              const termGraded = term.courses.filter(
                (course) => course.gradeStatus === "GRADED"
              ).length;
              const contentId = `transcript-term-${term.id}`;

              return (
                <Card key={term.id} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleTerm(term.id)}
                    aria-expanded={isExpanded}
                    aria-controls={contentId}
                    className="flex w-full flex-wrap items-center justify-between gap-space-sm bg-surface-container-low p-space-md text-left transition-colors hover:bg-surface-container"
                  >
                    <div className="flex min-w-0 items-center gap-space-sm">
                      <ChevronDown
                        aria-hidden="true"
                        className={cn(
                          "size-4 shrink-0 text-primary transition-transform",
                          !isExpanded && "-rotate-90"
                        )}
                      />
                      <div className="min-w-0">
                        <h2 className="font-display text-headline-sm text-primary">
                          {term.termLabel}
                        </h2>
                        <p className="text-body-sm text-on-surface-variant">
                          {term.courses.length}{" "}
                          {term.courses.length === 1 ? "course" : "courses"} • {termGraded} graded
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-space-xs">
                      <span className={CHIP_CLASSES}>
                        Units:
                        <span className="font-tabular text-data-tabular font-bold text-on-surface">
                          {formatUnits(termUnits)}
                        </span>
                      </span>
                      <span className={CHIP_CLASSES}>
                        Term GWA:
                        <span className="font-tabular text-data-tabular font-bold text-primary">
                          {formatGwa(termGwa)}
                        </span>
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div id={contentId}>
                      <DataTable
                        columns={COLUMNS}
                        data={courses}
                        keyExtractor={(course) => course.id}
                        caption={`${term.termLabel} coursework`}
                        striped
                        className="rounded-none border-0"
                      />
                      <CardFooter className="bg-surface-container-low/40">
                        <div className="flex flex-wrap items-center gap-space-md text-label-md text-secondary">
                          <span>
                            Total term units{" "}
                            <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                              {formatUnits(termUnits)}
                            </span>
                          </span>
                          <span aria-hidden="true" className="text-outline-variant">
                            •
                          </span>
                          <span>
                            Term GWA{" "}
                            <span className="font-tabular text-data-tabular font-semibold text-primary">
                              {formatGwa(termGwa)}
                            </span>
                          </span>
                        </div>
                        <span className="text-label-md text-on-surface-variant">
                          {termGraded} of {term.courses.length} finalized
                        </span>
                      </CardFooter>
                    </div>
                  )}
                </Card>
              );
            })
          )}

          {openCourses.length > 0 && (
            <Alert
              variant="info"
              title="Current term notice"
              action={
                <Badge variant="info" size="sm" dot>
                  Active session
                </Badge>
              }
            >
              {openCourses.length} {openCourses.length === 1 ? "course is" : "courses are"} still
              in progress or awaiting a faculty evaluation. Those units are credited to this record
              only after the faculty finalizes the grade.
            </Alert>
          )}
        </div>

        {/* Contextual sidebar */}
        <div className="flex flex-col gap-space-md xl:col-span-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-space-sm">
                <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Remarks Legend</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-space-sm">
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

          <Card>
            <CardHeader>
              <div className="flex items-center gap-space-sm">
                <Clock aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <CardTitle>Open Coursework</CardTitle>
              </div>
              <Badge variant={openCourses.length > 0 ? "warning" : "neutral"} size="sm">
                {openCourses.length}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-space-sm">
              {openCourses.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">
                  Every course on this transcript has a released final grade.
                </p>
              ) : (
                openCourses.map((course) => (
                  <div
                    key={course.id}
                    className="flex flex-wrap items-center justify-between gap-space-sm rounded-md bg-surface-container-low px-space-sm py-space-xs"
                  >
                    <span className="min-w-0">
                      <span className="block font-mono text-data-tabular font-semibold text-primary">
                        {course.courseNumber}
                      </span>
                      <span className="block truncate font-mono text-data-code text-secondary">
                        {course.descriptiveTitle}
                      </span>
                    </span>
                    <Badge variant={GRADE_STATUS_CONFIG[course.gradeStatus].variant} size="sm" dot>
                      {GRADE_STATUS_CONFIG[course.gradeStatus].label}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Record footer summary */}
      <Card>
        <CardFooter className="flex-wrap gap-space-md py-space-md">
          <div className="flex flex-wrap items-center gap-space-md text-label-md text-secondary">
            <span>
              Terms{" "}
              <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                {terms.length}
              </span>
            </span>
            <span aria-hidden="true" className="text-outline-variant">
              •
            </span>
            <span>
              Courses{" "}
              <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                {allCourses.length}
              </span>
            </span>
            <span aria-hidden="true" className="text-outline-variant">
              •
            </span>
            <span>
              Units completed{" "}
              <span className="font-tabular text-data-tabular font-semibold text-on-surface">
                {formatUnits(completedUnits)}
              </span>
            </span>
            <span aria-hidden="true" className="text-outline-variant">
              •
            </span>
            <span>
              Cumulative GWA{" "}
              <span className="font-tabular text-data-tabular font-semibold text-primary">
                {formatGwa(cumulativeGwa)}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-space-xs">
            <Badge variant="success" size="sm">
              {gradedCount} graded
            </Badge>
            <Badge variant="info" size="sm">
              {inProgressCount} in progress
            </Badge>
            <Badge variant="warning" size="sm">
              {pendingCount} pending
            </Badge>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}

