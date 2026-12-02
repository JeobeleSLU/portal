"use client";

import React from "react";
import { clientApi } from "@/lib/api";
import { AttendanceData, AttendanceRecord, AttendanceType } from "@/types/api";
import {
  Calendar,
  AlertCircle,
  CheckCircle,
  Clock,
  RefreshCw,
  Search,
  Filter,
  ChevronDown,
} from "lucide-react";

const ATTENDANCE_TYPE_CONFIG: Record<AttendanceType, { label: string; className: string; icon: React.ReactNode }> = {
  ABSENT: { label: "Absent", className: "bg-red-100 text-red-700", icon: <AlertCircle className="w-3.5 h-3.5" /> },
  LATE: { label: "Late", className: "bg-amber-100 text-amber-700", icon: <Clock className="w-3.5 h-3.5" /> },
};

export default function AttendancePage() {
  const [data, setData] = React.useState<AttendanceData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<{ semesterLabel: string; fetchedAt: string; stale: boolean } | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<AttendanceType | "ALL">("ALL");

  React.useEffect(() => {
    clientApi.get<{ data: AttendanceData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/attendance")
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

  const filteredRecords = data?.records.filter((record) => {
    const matchesSearch = record.courseTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.classCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (record.remarks?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    const matchesType = typeFilter === "ALL" || record.attendanceType === typeFilter;
    return matchesSearch && matchesType;
  }) ?? [];

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await clientApi.get<{ data: AttendanceData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/attendance");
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
        <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">No attendance data available. Click "Sync" to fetch.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with semester and refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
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
            placeholder="Search courses, remarks..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as AttendanceType | "ALL")}
            className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent appearance-none bg-white"
          >
            <option value="ALL">All Types</option>
            <option value="ABSENT">Absent</option>
            <option value="LATE">Late</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Attendance Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                <th className="px-6 py-3">Course</th>
                <th className="px-6 py-3 hidden md:table-cell">Type</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3 hidden lg:table-cell">Date Dropped</th>
                <th className="px-6 py-3 hidden lg:table-cell">Date Claimed</th>
                <th className="px-6 py-3 hidden xl:table-cell">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    {searchTerm || typeFilter !== "ALL" ? "No matching attendance records found" : "No attendance records available"}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record: AttendanceRecord) => {
                  const typeConfig = ATTENDANCE_TYPE_CONFIG[record.attendanceType];
                  return (
                    <tr key={record.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{record.courseTitle}</div>
                        <div className="text-sm text-gray-500">{record.classCode}</div>
                      </td>
                      <td className="px-6 py-3 hidden md:table-cell">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${typeConfig.className}`}>
                          {typeConfig.icon}
                          {typeConfig.label}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-gray-900">{new Date(record.absenceDate).toLocaleDateString()}</td>
                      <td className="px-6 py-3 hidden lg:table-cell text-gray-500">{record.dateDropped ? new Date(record.dateDropped).toLocaleDateString() : "—"}</td>
                      <td className="px-6 py-3 hidden lg:table-cell text-gray-500">{record.dateClaimed ? new Date(record.dateClaimed).toLocaleDateString() : "—"}</td>
                      <td className="px-6 py-3 hidden xl:table-cell text-sm text-gray-500">{record.remarks ?? "—"}</td>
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
              {searchTerm || typeFilter !== "ALL" ? "No matching attendance records found" : "No attendance records available"}
            </div>
          ) : (
            filteredRecords.map((record: AttendanceRecord) => {
              const typeConfig = ATTENDANCE_TYPE_CONFIG[record.attendanceType];
              return (
                <div key={record.id} className="py-4">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <h3 className="font-medium text-gray-900">{record.courseTitle}</h3>
                      <p className="text-sm text-gray-500">{record.classCode}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${typeConfig.className} shrink-0`}>
                      {typeConfig.icon}
                      {typeConfig.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-gray-500">Absence Date</p>
                      <p className="font-medium text-gray-900">{new Date(record.absenceDate).toLocaleDateString()}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Date Dropped</p>
                      <p className="font-medium text-gray-900">{record.dateDropped ? new Date(record.dateDropped).toLocaleDateString() : "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Date Claimed</p>
                      <p className="font-medium text-gray-900">{record.dateClaimed ? new Date(record.dateClaimed).toLocaleDateString() : "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Remarks</p>
                      <p className="font-medium text-gray-900">{record.remarks ?? "—"}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Absences</p>
              <p className="text-2xl font-bold text-gray-900">{data.records.filter(r => r.attendanceType === "ABSENT").length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Lates</p>
              <p className="text-2xl font-bold text-gray-900">{data.records.filter(r => r.attendanceType === "LATE").length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Records</p>
              <p className="text-2xl font-bold text-gray-900">{data.records.length}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Claimed</p>
              <p className="text-2xl font-bold text-gray-900">{data.records.filter(r => r.dateClaimed).length}</p>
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
