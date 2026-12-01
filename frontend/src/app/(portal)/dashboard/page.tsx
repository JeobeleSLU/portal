"use client";

import React from "react";
import { clientApi } from "@/lib/api";
import { DashboardData, Announcement, DeanListEntry, StudentStatus } from "@/types/api";
import {
  GraduationCap,
  Megaphone,
  Award,
  AlertCircle,
  CheckCircle,
  Clock,
  ExternalLink,
} from "lucide-react";

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    clientApi.get<{ data: DashboardData; meta: { semesterLabel: string; fetchedAt: string; stale: boolean } }>("/dashboard")
      .then((res) => {
        setData(res.data);
        setError(null);
      })
      .catch((err) => {
        if (err.status === 401) {
          window.location.href = "/login";
        } else {
          setError(err.message || "Failed to load dashboard");
        }
      })
      .finally(() => setLoading(false));
  }, []);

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
        <button
          onClick={() => window.location.reload()}
          className="mt-4 text-sm font-medium text-red-600 hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">No dashboard data available. Click "Sync" to fetch.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Status Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-lg bg-green-100 flex items-center justify-center shrink-0">
            <CheckCircle className="w-6 h-6 text-green-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900">Enrollment Status</h3>
            <p className="mt-1 text-gray-700 whitespace-pre-line">{data.status?.statusText}</p>
            {data.status?.programYear && (
              <p className="mt-2 text-sm text-gray-500">{data.status.programYear}</p>
            )}
          </div>
          {data.status?.isEnrolled && (
            <span className="px-3 py-1 text-xs font-medium text-green-700 bg-green-50 rounded-full">
              Currently Enrolled
            </span>
          )}
        </div>
      </div>

      {/* Announcements */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-primary" />
            Announcements
          </h3>
        </div>
        <div className="divide-y divide-gray-100">
          {data.announcements.length === 0 ? (
            <div className="p-6 text-center text-gray-500">No announcements</div>
          ) : (
            data.announcements.map((announcement: Announcement) => (
              <div key={announcement.id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{announcement.title}</h4>
                    {announcement.linkUrl && (
                      <a
                        href={announcement.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        View link
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Dean's List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-600" />
            Dean's List
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                <th className="px-6 py-3">Semester</th>
                <th className="px-6 py-3">Course & Year</th>
                <th className="px-6 py-3">Average</th>
                <th className="px-6 py-3">Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.deanList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">No Dean's List entries</td>
                </tr>
              ) : (
                data.deanList.map((entry: DeanListEntry) => (
                  <tr key={entry.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{entry.semester}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{entry.courseAndYear}</td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{entry.average.toFixed(3)}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{entry.rank}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
