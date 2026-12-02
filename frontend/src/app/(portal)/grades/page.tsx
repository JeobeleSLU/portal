"use client";

import React from "react";
import { clientApi } from "@/lib/api";
import { GradesData, GradeRecord, GradeStatus } from "@/types/api";
import {
  GraduationCap,
  AlertCircle,
  CheckCircle,
  Clock,
  ExternalLink,
  RefreshCw,
  ChevronDown,
  Search,
  Filter,
} from "lucide-react";

const GRADE_STATUS_CONFIG: Record<GradeStatus, { label: string; className: string; icon: React.ReactNode }> = {
  GRADED: { label: "Graded", className: "bg-green-100 text-green-700", icon: <CheckCircle className="w-3.5 h-3.5" /> },
  PENDING_EVALUATION: { label: "Pending Evaluation", className: "bg-amber-100 text-amber-700", icon: <Clock className="w-3.5 h-3.5" /> },
  IN_PROGRESS: { label: "In Progress", className: "bg-blue-100 text-blue-700", icon: <AlertCircle className="w-3.5 h-3.5" /> },
};

export default function GradesPage() {
  const [data, setData] = React.useState<GradesData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<{ semesterLabel: string; fetchedAt: string; stale: boolean } | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<GradeStatus | "ALL">("ALL");

  React.useEffect(() => {
    clientApi.get<{ data: GradesData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/grades")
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

  const filteredRecords = data?.records.filter((record) => {
    const matchesSearch = record.courseNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (record.weights?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    const matchesStatus = statusFilter === "ALL" || record.gradeStatus === statusFilter;
    return matchesSearch && matchesStatus;
  }) ?? [];

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await clientApi.get<{ data: GradesData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/grades");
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

  if (!data || data.records.length === 0) {
    return (
      <div className="text-center py-12">
        <GraduationCap className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">No grades data available. Click "Sync" to fetch.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with semester and refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Grades</h1>
          <p className="text-sm text-gray-500 mt-1">
            {meta?.semesterLabel || "Current Semester"}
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

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search courses..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as GradeStatus | "ALL")}
            className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent appearance-none bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="GRADED">Graded</option>
            <option value="PENDING_EVALUATION">Pending Evaluation</option>
            <option value="IN_PROGRESS">In Progress</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Grades Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                <th className="px-6 py-3">Course</th>
                <th className="px-6 py-3 hidden md:table-cell">Status</th>
                <th className="px-6 py-3 hidden lg:table-cell">Prelim</th>
                <th className="px-6 py-3 hidden lg:table-cell">Midterm</th>
                <th className="px-6 py-3 hidden lg:table-cell">Tentative Final</th>
                <th className="px-6 py-3">Final Grade</th>
                <th className="px-6 py-3 hidden xl:table-cell">Weights</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    {searchTerm || statusFilter !== "ALL" ? "No matching grades found" : "No grades available"}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record: GradeRecord) => {
                  const statusConfig = GRADE_STATUS_CONFIG[record.gradeStatus];
                  return (
                    <tr key={record.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{record.courseNumber}</div>
                        <div className="text-sm text-gray-500">{record.classCode}</div>
                      </td>
                      <td className="px-6 py-3 hidden md:table-cell">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusConfig.className}`}>
                          {statusConfig.icon}
                          {statusConfig.label}
                        </span>
                      </td>
                      <td className="px-6 py-3 hidden lg:table-cell text-gray-900">{record.prelimGrade ?? "—"}</td>
                      <td className="px-6 py-3 hidden lg:table-cell text-gray-900">{record.midtermGrade ?? "—"}</td>
                      <td className="px-6 py-3 hidden lg:table-cell text-gray-900">{record.tentativeFinalGrade ?? "—"}</td>
                      <td className="px-6 py-3 font-medium text-gray-900">{record.finalGrade ?? "—"}</td>
                      <td className="px-6 py-3 hidden xl:table-cell text-sm text-gray-500">{record.weights ?? "—"}</td>
                      <td className="px-6 py-3 text-right">
                        {record.gradeStatus === "PENDING_EVALUATION" && record.evaluationUrl && (
                          <a
                            href={record.evaluationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-primary bg-primary/10 rounded-lg hover:bg-primary/20 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Evaluate
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-gray-100 p-4">
          {filteredRecords.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchTerm || statusFilter !== "ALL" ? "No matching grades found" : "No grades available"}
            </div>
          ) : (
            filteredRecords.map((record: GradeRecord) => {
              const statusConfig = GRADE_STATUS_CONFIG[record.gradeStatus];
              return (
                <div key={record.id} className="py-4">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <h3 className="font-medium text-gray-900">{record.courseNumber}</h3>
                      <p className="text-sm text-gray-500">{record.classCode}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusConfig.className} shrink-0`}>
                      {statusConfig.icon}
                      {statusConfig.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-gray-500">Prelim</p>
                      <p className="font-medium text-gray-900">{record.prelimGrade ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Midterm</p>
                      <p className="font-medium text-gray-900">{record.midtermGrade ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Tentative Final</p>
                      <p className="font-medium text-gray-900">{record.tentativeFinalGrade ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Final Grade</p>
                      <p className="font-medium text-gray-900">{record.finalGrade ?? "—"}</p>
                    </div>
                  </div>
                  {record.weights && (
                    <div className="mt-3 text-sm text-gray-500">
                      <span className="font-medium">Weights:</span> {record.weights}
                    </div>
                  )}
                  {record.gradeStatus === "PENDING_EVALUATION" && record.evaluationUrl && (
                    <a
                      href={record.evaluationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-primary bg-primary/10 rounded-lg hover:bg-primary/20 transition-colors w-full justify-center"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Evaluate Faculty
                    </a>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Completion Deadline Notice */}
      {data.completionDeadline && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-medium text-blue-900">Evaluation Deadline</h3>
              <p className="mt-1 text-sm text-blue-700">
                Complete faculty evaluations by <strong>{new Date(data.completionDeadline).toLocaleDateString()}</strong> to unlock your grades.
              </p>
            </div>
          </div>
        </div>
      )}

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
