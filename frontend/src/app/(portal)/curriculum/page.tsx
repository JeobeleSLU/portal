"use client";

import React from "react";
import { clientApi } from "@/lib/api";
import { CurriculumData, CurriculumPanel, CurriculumTerm, CurriculumCourse } from "@/types/api";
import {
  BookOpen,
  GraduationCap,
  CheckCircle,
  Clock,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

export default function CurriculumPage() {
  const [data, setData] = React.useState<CurriculumData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<{ semesterLabel: string; fetchedAt: string; stale: boolean } | null>(null);
  const [expandedPanels, setExpandedPanels] = React.useState<Set<number>>(new Set());
  const [expandedTerms, setExpandedTerms] = React.useState<Set<number>>(new Set());

  React.useEffect(() => {
    clientApi.get<{ data: CurriculumData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/curriculum")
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

  const togglePanel = (panelId: number) => {
    setExpandedPanels(prev => {
      const next = new Set(prev);
      if (next.has(panelId)) next.delete(panelId);
      else next.add(panelId);
      return next;
    });
  };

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
      const res = await clientApi.get<{ data: CurriculumData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/curriculum");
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-destructive/10 border border-destructive/30 rounded-lg text-destructive">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 text-sm font-medium underline underline-offset-2 hover:no-underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data || data.panels.length === 0) {
    return (
      <div className="text-center py-12">
        <BookOpen className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" aria-hidden="true" />
        <p className="text-muted-foreground">No curriculum data available. Click &quot;Refresh&quot; to fetch.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with semester and refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-foreground">Curriculum</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {meta?.semesterLabel || "Current Program"}
            {meta?.stale && (
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                Stale data
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-foreground bg-card border border-border rounded-lg hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Panels Accordion */}
      <div className="space-y-4">
        {data.panels.map((panel) => {
          const panelOpen = expandedPanels.has(panel.id);
          const totalUnits = panel.terms.reduce(
            (sum, term) => sum + term.courses.reduce((s, c) => s + (c.units || 0), 0),
            0,
          );
          const completedUnits = panel.terms.reduce(
            (sum, term) =>
              sum + term.courses.reduce((s, c) => s + (c.isCompleted ? c.units || 0 : 0), 0),
            0,
          );
          const percent = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

          return (
            <div key={panel.id} className="bg-card rounded-lg shadow-card border border-border overflow-hidden">
              <button
                type="button"
                onClick={() => togglePanel(panel.id)}
                aria-expanded={panelOpen}
                className="w-full flex items-start gap-3 p-4 text-left hover:bg-secondary/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
              >
                {panelOpen ? (
                  <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-heading font-semibold text-foreground">{panel.programName}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {panel.curriculumTerm} &middot; {completedUnits} of {totalUnits} units completed
                  </p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
                <span className="text-sm font-medium text-muted-foreground shrink-0">{percent}%</span>
              </button>

              {panelOpen && (
                <div className="border-t border-border divide-y divide-border">
                  {panel.terms.length === 0 && (
                    <p className="p-4 text-sm text-muted-foreground">No terms recorded for this panel.</p>
                  )}
                  {panel.terms.map((term) => {
                    const termOpen = expandedTerms.has(term.id);
                    const termUnits = term.courses.reduce((s, c) => s + (c.units || 0), 0);
                    return (
                      <div key={term.id}>
                        <button
                          type="button"
                          onClick={() => toggleTerm(term.id)}
                          aria-expanded={termOpen}
                          className="w-full flex items-center gap-2 px-4 py-3 pl-11 text-left hover:bg-secondary/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
                        >
                          {termOpen ? (
                            <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                          )}
                          <span className="flex-1 text-sm font-medium text-foreground">{term.termLabel}</span>
                          <span className="text-xs text-muted-foreground">
                            {term.courses.length} course{term.courses.length === 1 ? "" : "s"} &middot; {termUnits} units
                          </span>
                        </button>

                        {termOpen && (
                          <ul className="px-4 pb-3 pl-11 space-y-1">
                            {term.courses.length === 0 && (
                              <li className="text-sm text-muted-foreground py-1">No courses listed.</li>
                            )}
                            {term.courses.map((course) => (
                              <li
                                key={course.id}
                                className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-secondary/50"
                              >
                                {course.isCompleted ? (
                                  <CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                                ) : (
                                  <Clock className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm text-foreground">
                                    <span className="font-mono font-medium">{course.courseNumber}</span>
                                    {" \u2014 "}
                                    {course.courseDescription}
                                  </p>
                                </div>
                                <span className="text-xs text-muted-foreground shrink-0">{course.units} u</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
