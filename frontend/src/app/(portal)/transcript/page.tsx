"use client";

import React from "react";
import { clientApi } from "@/lib/api";
import { TranscriptData, TranscriptTerm, TranscriptCourse, GradeStatus } from "@/types/api";
import {
  FileText,
  GraduationCap,
  AlertCircle,
  CheckCircle,
  Clock,
  RefreshCw,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

const GRADE_STATUS_CONFIG: Record<GradeStatus, { label: string; className: string; icon: React.ReactNode }> = {
  GRADED: { label: "Graded", className: "bg-green-100 text-green-700", icon: <CheckCircle className="w-3.5 h-3.5" /> },
  PENDING_EVALUATION: { label: "Pending Evaluation", className: "bg-amber-100 text-amber-700", icon: <Clock className="w-3.5 h-3.5" /> },
  IN_PROGRESS: { label: "In Progress", className: "bg-blue-100 text-blue-700", icon: <AlertCircle className="w-3.5 h-3.5" /> },
};

export default function TranscriptPage() {
  const [data, setData] = React.useState<TranscriptData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<{ semesterLabel: string; fetchedAt: string; stale: boolean } | null>(null);
  const [expandedTerms, setExpandedTerms] = React.useState<Set<number>>(new Set());

  React.useEffect(() => {
    clientApi.get<{ data: TranscriptData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/transcript")
      .then((res) => {
        setData(res.data);
        setMeta(res.meta);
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
      const res = await clientApi.get<{ data: TranscriptData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/transcript");
      setData(res.data);
      setMeta(res.meta);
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-red-700">
        <p>{error}</p>
        <button onClick={() => window.location.reload()} className="mt-4 text-sm font-medium text-red-600 hover:underline">
          Try again
        </button>
      </div>
    );
  }

  if (!data || data.terms.length === 0) {
    return (
      <div className="text-center py-12">
        <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">No transcript data available. Click "Sync" to fetch.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with semester and refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Transcript</h1>
          <p className="text-sm text-gray-500 mt-1">
            {meta?.semesterLabel || "All Semesters"}
            {meta?.stale && (
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                Stale data
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Terms Accordion */}
      <div className="space-y-4">
        {data.terms.map((term: TranscriptTerm) => {
          const isExpanded = expandedTerms.has(term.id);
          const gradedCourses = term.courses.filter(c => c.gradeStatus === "GRADED");
          const inProgressCourses = term.courses.filter(c => c.gradeStatus === "IN_PROGRESS");
          const pendingCourses = term.courses.filter(c => c.gradeStatus === "PENDING_EVALUATION");
          const termUnits = term.courses.reduce((sum, c) => sum + c.units, 0);
          const termGPA = gradedCourses.length > 0
            ? (gradedCourses.reduce((sum, c) => sum + parseFloat(c.grade || "0"), 0) / gradedCourses.length).toFixed(3)
            : "—";

          return (
            <div key={term.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <button
                onClick={() => toggleTerm(term.id)}
                className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{term.termLabel}</h3>
                    <p className="text-sm text-gray-500">{term.courses.length} courses • {termUnits} units</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span className="font-medium text-gray-900">GPA: {termGPA}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-gray-100 p-4">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          <th className="px-4 py-2">Course</th>
                          <th className="px-4 py-2 hidden md:table-cell">Grade</th>
                          <th className="px-4 py-2 hidden md:table-cell">Status</th>
                          <th className="px-4 py-2">Units</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {term.courses.map((course: TranscriptCourse) => {
                          const statusConfig = GRADE_STATUS_CONFIG[course.gradeStatus];
                          return (
                            <tr key={course.id} className="hover:bg-gray-50">
                              <td className="px-4 py-3">
                                <div className="font-medium text-gray-900">{course.courseNumber}</div>
                                <div className="text-sm text-gray-500">{course.descriptiveTitle}</div>
                              </td>
                              <td className="px-4 py-3 hidden md:table-cell font-medium text-gray-900">{course.grade ?? "—"}</td>
                              <td className="px-4 py-3 hidden md:table-cell">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig.className}`}>
                                  {statusConfig.icon}
                                  {statusConfig.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-center text-gray-900">{course.units}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Terms</p>
              <p className="text-2xl font-bold text-gray-900">{data.terms.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Completed Courses</p>
              <p className="text-2xl font-bold text-gray-900">
                {data.terms.flatMap(t => t.courses).filter(c => c.gradeStatus === "GRADED").length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">In Progress</p>
              <p className="text-2xl font-bold text-gray-900">
                {data.terms.flatMap(t => t.courses).filter(c => c.gradeStatus === "IN_PROGRESS").length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Pending Evaluation</p>
              <p className="text-2xl font-bold text-gray-900">
                {data.terms.flatMap(t => t.courses).filter(c => c.gradeStatus === "PENDING_EVALUATION").length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Last Synced Info */}
      {meta && (
        <div className="text-sm text-gray-500 text-center">
          Last synced: {new Date(meta.fetchedAt).toLocaleString()}
          {meta.stale && " • Data may be outdated"}
        </div>
      )}
    </div>
  );
}
