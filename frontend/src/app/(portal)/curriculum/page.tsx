"use client";

import React from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronsUpDown,
  GraduationCap,
  Layers,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import { clientApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatUnits } from "@/lib/format";
import { CurriculumCourse, CurriculumData, CurriculumPanel, CurriculumTerm } from "@/types/api";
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

type CurriculumMeta = { semesterLabel: string; fetchedAt: string; stale: boolean };
type CurriculumResponse = { data: CurriculumData; meta: CurriculumMeta };
type CourseFilter = "ALL" | "COMPLETED" | "PENDING";

interface UnitStats {
  totalUnits: number;
  completedUnits: number;
  remainingUnits: number;
  courseCount: number;
  completedCourses: number;
  percent: number;
}

/** The snapshot only exposes an `isCompleted` flag, so two course states exist. */
const COURSE_STATUS: Record<
  "completed" | "pending",
  { label: string; variant: BadgeVariant; legend: string }
> = {
  completed: {
    label: "Completed",
    variant: "success",
    legend: "grade earned and credited",
  },
  pending: {
    label: "Pending",
    variant: "neutral",
    legend: "not yet completed",
  },
};

function sumUnits(courses: CurriculumCourse[]): number {
  return courses.reduce(
    (total, course) => (Number.isFinite(course.units) ? total + course.units : total),
    0
  );
}

function percentOf(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function summarise(courses: CurriculumCourse[]): UnitStats {
  const completedCourses = courses.filter((course) => course.isCompleted);
  const completedUnits = sumUnits(completedCourses);
  const totalUnits = sumUnits(courses);
  return {
    totalUnits,
    completedUnits,
    remainingUnits: Math.max(totalUnits - completedUnits, 0),
    courseCount: courses.length,
    completedCourses: completedCourses.length,
    percent: percentOf(completedUnits, totalUnits),
  };
}

function courseStatus(course: CurriculumCourse) {
  return course.isCompleted ? COURSE_STATUS.completed : COURSE_STATUS.pending;
}

function termBadge(courses: CurriculumCourse[]): { label: string; variant: BadgeVariant } {
  const stats = summarise(courses);
  if (stats.totalUnits === 0) return { label: "No units", variant: "neutral" };
  if (stats.completedUnits >= stats.totalUnits) {
    return { label: `${formatUnits(stats.totalUnits)} units • completed`, variant: "success" };
  }
  if (stats.completedUnits === 0) {
    return { label: `${formatUnits(stats.totalUnits)} units • pending`, variant: "neutral" };
  }
  return {
    label: `${formatUnits(stats.completedUnits)} of ${formatUnits(stats.totalUnits)} units`,
    variant: "info",
  };
}

function panelBadge(stats: UnitStats): { label: string; variant: BadgeVariant } {
  if (stats.totalUnits === 0) return { label: "No units listed", variant: "neutral" };
  if (stats.completedUnits >= stats.totalUnits) {
    return { label: `All completed • ${formatUnits(stats.totalUnits)} units`, variant: "success" };
  }
  if (stats.completedUnits === 0) {
    return { label: `Not started • ${formatUnits(stats.totalUnits)} units`, variant: "neutral" };
  }
  return { label: `In progress • ${stats.percent}%`, variant: "info" };
}

const COURSE_COLUMNS: Column<CurriculumCourse>[] = [
  {
    key: "courseNumber",
    header: "Code",
    className: "whitespace-nowrap",
    render: (course) => (
      <span className="flex items-center gap-space-xs">
        <span
          aria-hidden="true"
          className={cn(
            "h-6 w-1 shrink-0 rounded-full",
            course.isCompleted ? "bg-primary" : "bg-outline-variant"
          )}
        />
        <span
          className={cn(
            "font-mono text-data-tabular font-semibold",
            course.isCompleted ? "text-primary" : "text-on-surface-variant"
          )}
        >
          {course.courseNumber}
        </span>
      </span>
    ),
  },
  {
    key: "courseDescription",
    header: "Descriptive title",
    render: (course) => (
      <span
        className={
          course.isCompleted ? "font-medium text-on-surface" : "text-on-surface-variant"
        }
      >
        {course.courseDescription}
      </span>
    ),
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
    key: "isCompleted",
    header: "Status",
    align: "right",
    className: "whitespace-nowrap",
    render: (course) => {
      const status = courseStatus(course);
      return (
        <Badge variant={status.variant} size="sm" dot>
          {status.label}
        </Badge>
      );
    },
  },
];

function SegmentedBar({
  completedPercent,
  label,
}: {
  completedPercent: number;
  label: string;
}) {
  const completed = Math.min(Math.max(completedPercent, 0), 100);
  const remaining = 100 - completed;
  return (
    <div
      role="img"
      aria-label={label}
      className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-container-high p-0.5"
    >
      {completed > 0 && (
        <span
          aria-hidden="true"
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${completed}%` }}
        />
      )}
      {remaining > 0 && (
        <span
          aria-hidden="true"
          className="h-full rounded-full bg-outline-variant transition-all"
          style={{ width: `${remaining}%` }}
        />
      )}
    </div>
  );
}

function TermBlock({ term }: { term: CurriculumTerm }) {
  const stats = summarise(term.courses);
  const badge = termBadge(term.courses);

  return (
    <div className="flex flex-col gap-space-sm">
      <div className="flex flex-wrap items-center justify-between gap-space-sm border-b border-outline-variant pb-space-xs">
        <span className="font-mono text-data-tabular font-semibold tracking-wide text-primary uppercase">
          {term.termLabel}
          {stats.totalUnits > 0 && (
            <span className="ml-space-xs font-normal text-secondary normal-case">
              &bull; {formatUnits(stats.totalUnits)} units
            </span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-space-sm">
          <span className="font-mono text-data-code text-secondary">
            {stats.courseCount} {stats.courseCount === 1 ? "course" : "courses"}
          </span>
          <Badge variant={badge.variant} size="sm">
            {badge.label}
          </Badge>
        </span>
      </div>
      <DataTable
        columns={COURSE_COLUMNS}
        data={term.courses}
        keyExtractor={(course) => course.id}
        caption={`${term.termLabel} courses`}
        emptyState={
          <p className="px-space-md py-space-sm text-body-sm text-on-surface-variant">
            No courses listed for this term.
          </p>
        }
      />
    </div>
  );
}

function PanelSection({
  panel,
  expanded,
  onToggle,
}: {
  panel: CurriculumPanel;
  expanded: boolean;
  onToggle: () => void;
}) {
  const stats = summarise(panel.terms.flatMap((term) => term.courses));
  const badge = panelBadge(stats);

  return (
    <Card className="overflow-hidden">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between gap-space-md p-space-md text-left transition-colors hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:ring-inset focus-visible:outline-none"
        >
          <span className="flex min-w-0 items-center gap-space-md">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-primary"
            >
              <Layers className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-space-sm">
                <span className="font-display text-headline-md text-on-surface">
                  {panel.programName}
                </span>
                <Badge variant={badge.variant} size="sm">
                  {badge.label}
                </Badge>
              </span>
              <span className="mt-0.5 block text-body-sm text-on-surface-variant">
                {[
                  panel.curriculumTerm,
                  `${stats.completedCourses} of ${stats.courseCount} courses completed`,
                  `${stats.percent}%`,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-5 shrink-0 text-secondary transition-transform",
              expanded && "rotate-180"
            )}
          />
        </button>
      </h2>

      {expanded && (
        <CardContent className="flex flex-col gap-space-lg border-t border-outline-variant">
          {panel.terms.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">
              No terms recorded for this program.
            </p>
          ) : (
            panel.terms.map((term) => <TermBlock key={term.id} term={term} />)
          )}
        </CardContent>
      )}
    </Card>
  );
}

const FILTER_OPTIONS: { value: CourseFilter; label: string }[] = [
  { value: "ALL", label: "All courses" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PENDING", label: "Pending" },
];

export default function CurriculumPage() {
  const [data, setData] = React.useState<CurriculumData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<CurriculumMeta | null>(null);
  const [expandedPanels, setExpandedPanels] = React.useState<Set<number>>(new Set());
  const [filter, setFilter] = React.useState<CourseFilter>("ALL");

  React.useEffect(() => {
    clientApi.get<CurriculumResponse>("/curriculum")
      .then((res) => {
        setData(res.data);
        setMeta(res.meta);
        setError(null);
      })
      .catch((err) => {
        if (err.status === 401) {
          window.location.href = "/login";
        } else {
          setError(err.message || "Failed to load curriculum");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await clientApi.get<CurriculumResponse>("/curriculum");
      setData(res.data);
      setMeta(res.meta);
      setError(null);
    } catch (err) {
      if (err instanceof Error && "status" in err) {
        const apiErr = err as { status: number; message: string };
        if (apiErr.status === 401) {
          window.location.href = "/login";
        } else {
          setError(apiErr.message || "Failed to refresh curriculum");
        }
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  const panels = data?.panels ?? [];
  const termCount = panels.reduce((count, panel) => count + panel.terms.length, 0);
  const totals = summarise(panels.flatMap((panel) => panel.terms.flatMap((term) => term.courses)));
  const pendingCourses = Math.max(totals.courseCount - totals.completedCourses, 0);
  const pendingPercent = percentOf(totals.remainingUnits, totals.totalUnits);

  const filterCounts: Record<CourseFilter, number> = {
    ALL: totals.courseCount,
    COMPLETED: totals.completedCourses,
    PENDING: pendingCourses,
  };

  const matchesFilter = (course: CurriculumCourse) => {
    if (filter === "COMPLETED") return course.isCompleted;
    if (filter === "PENDING") return !course.isCompleted;
    return true;
  };

  const visiblePanels: CurriculumPanel[] =
    filter === "ALL"
      ? panels
      : panels
          .map((panel) => ({
            ...panel,
            terms: panel.terms
              .map((term) => ({ ...term, courses: term.courses.filter(matchesFilter) }))
              .filter((term) => term.courses.length > 0),
          }))
          .filter((panel) => panel.terms.length > 0);

  const allPanelsExpanded =
    panels.length > 0 && panels.every((panel) => expandedPanels.has(panel.id));

  const togglePanel = (panelId: number) => {
    setExpandedPanels((previous) => {
      const next = new Set(previous);
      if (next.has(panelId)) next.delete(panelId);
      else next.add(panelId);
      return next;
    });
  };

  const toggleAllPanels = () => {
    setExpandedPanels(
      allPanelsExpanded ? new Set<number>() : new Set(panels.map((panel) => panel.id))
    );
  };

  const changeFilter = (next: CourseFilter) => {
    setFilter(next);
    // Filtering only helps when the matching rows are visible.
    setExpandedPanels(new Set(panels.map((panel) => panel.id)));
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest">
        <Spinner size="lg" label="Loading curriculum" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-space-lg">
        <PageHeader
          eyebrow="Degree audit & progression"
          title="Curriculum Checklist"
          subtitle="Program panels, terms and course completion status"
        />
        <Alert
          variant="danger"
          title="Curriculum could not be loaded"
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

  if (panels.length === 0) {
    return (
      <div className="flex flex-col gap-space-lg">
        <PageHeader
          eyebrow="Degree audit & progression"
          title="Curriculum Checklist"
          subtitle="Program panels, terms and course completion status"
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
        <EmptyState
          icon={BookOpen}
          title="No curriculum data yet"
          description="This checklist fills in once the curriculum snapshot is synced from the university portal."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
            >
              Sync curriculum
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        eyebrow="Degree audit & progression"
        title="Curriculum Checklist"
        subtitle={`${panels.length} program ${panels.length === 1 ? "panel" : "panels"} • ${termCount} ${
          termCount === 1 ? "term" : "terms"
        } • ${totals.courseCount} courses`}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleAllPanels}
              leftIcon={<ChevronsUpDown aria-hidden="true" className="size-4" />}
            >
              {allPanelsExpanded ? "Collapse all" : "Expand all"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              loading={loading}
              leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      <StaleBadge meta={meta} className="-mt-space-sm" />

      <Alert variant="info" title="Snapshot curriculum audit">
        This checklist mirrors the curriculum snapshot recorded by the university registrar.
        Prerequisite checks and term grades are not part of this view — confirm sequencing with your
        program adviser before enrolling.
      </Alert>

      <div className="grid grid-cols-1 gap-space-lg xl:grid-cols-12 xl:items-start">
        <Card className="xl:col-span-8">
          <CardHeader>
            <div className="flex items-center gap-space-sm">
              <GraduationCap aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <CardTitle>Credit progress</CardTitle>
            </div>
            <Badge variant="neutral" size="sm">
              {totals.courseCount} courses
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-col gap-space-md">
            <div className="flex flex-wrap items-end justify-between gap-space-md">
              <div>
                <p className="text-label-sm font-semibold tracking-wider text-secondary uppercase">
                  Total credit units required
                </p>
                <p className="mt-0.5 flex items-baseline gap-space-xs">
                  <span className="font-mono text-display font-tabular leading-none font-bold text-primary">
                    {formatUnits(totals.totalUnits)}
                  </span>
                  <span className="text-label-md text-secondary">units</span>
                </p>
              </div>
              <div className="flex items-center gap-space-md">
                <div className="text-right">
                  <span className="block font-mono text-data-tabular font-bold text-primary">
                    {formatUnits(totals.completedUnits)}
                  </span>
                  <span className="block text-label-sm text-secondary">
                    Completed ({totals.percent}%)
                  </span>
                </div>
                <div className="text-right">
                  <span className="block font-mono text-data-tabular font-bold text-on-surface-variant">
                    {formatUnits(totals.remainingUnits)}
                  </span>
                  <span className="block text-label-sm text-secondary">
                    Pending ({pendingPercent}%)
                  </span>
                </div>
              </div>
            </div>

            <SegmentedBar
              completedPercent={totals.percent}
              label={`${formatUnits(totals.completedUnits)} of ${formatUnits(
                totals.totalUnits
              )} units completed`}
            />

            <div className="flex flex-wrap items-center gap-space-md text-label-sm text-secondary">
              <span className="inline-flex items-center gap-space-xs">
                <span aria-hidden="true" className="size-2.5 rounded-full bg-primary" />
                Completed ({formatUnits(totals.completedUnits)} units)
              </span>
              <span className="inline-flex items-center gap-space-xs">
                <span aria-hidden="true" className="size-2.5 rounded-full bg-outline-variant" />
                Pending ({formatUnits(totals.remainingUnits)} units)
              </span>
            </div>
          </CardContent>
          <CardFooter>
            <span className="text-label-md text-secondary">
              {totals.completedCourses} of {totals.courseCount} courses completed across {termCount}{" "}
              {termCount === 1 ? "term" : "terms"}
            </span>
          </CardFooter>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader>
            <div className="flex items-center gap-space-sm">
              <ListChecks aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <CardTitle>Program audit</CardTitle>
            </div>
            <Badge variant="neutral" size="sm">
              {panels.length} {panels.length === 1 ? "panel" : "panels"}
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-col gap-space-sm">
            {panels.map((panel) => {
              const stats = summarise(panel.terms.flatMap((term) => term.courses));
              return (
                <div key={panel.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-space-sm">
                    <span
                      className="min-w-0 truncate text-label-md font-medium text-on-surface"
                      title={panel.programName}
                    >
                      {panel.programName}
                    </span>
                    <span className="shrink-0 font-mono text-data-code font-bold text-primary">
                      {formatUnits(stats.completedUnits)}/{formatUnits(stats.totalUnits)} units (
                      {stats.percent}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${stats.percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-space-md">
          <div className="flex flex-wrap items-center gap-space-xs">
            <span className="mr-space-xs text-label-sm font-semibold tracking-wider text-secondary uppercase">
              Filter courses
            </span>
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => changeFilter(option.value)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-sm px-space-md py-1.5 text-label-md font-medium transition-colors focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none",
                    active
                      ? "bg-primary text-on-primary shadow-surface"
                      : "bg-surface-container text-on-surface hover:bg-surface-container-high"
                  )}
                >
                  {option.label} ({filterCounts[option.value]})
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-space-md text-body-sm text-secondary">
            {(Object.keys(COURSE_STATUS) as (keyof typeof COURSE_STATUS)[]).map((key) => (
              <span key={key} className="inline-flex items-center gap-space-xs">
                <Badge variant={COURSE_STATUS[key].variant} size="sm" dot>
                  {COURSE_STATUS[key].label}
                </Badge>
                {COURSE_STATUS[key].legend}
              </span>
            ))}
          </div>
        </div>
      </Card>

      {visiblePanels.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses match this filter"
          description={`None of the ${totals.courseCount} courses in this checklist match the ${
            filter === "COMPLETED" ? "completed" : "pending"
          } filter.`}
          action={
            <Button variant="secondary" size="sm" onClick={() => changeFilter("ALL")}>
              Show all courses
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-space-md">
          {visiblePanels.map((panel) => (
            <PanelSection
              key={panel.id}
              panel={panel}
              expanded={expandedPanels.has(panel.id)}
              onToggle={() => togglePanel(panel.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
