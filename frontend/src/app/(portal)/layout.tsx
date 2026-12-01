"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clientApi } from "@/lib/api";
import { MeResponse } from "@/types/api";
import {
  LayoutDashboard,
  GraduationCap,
  Calendar,
  FileText,
  BookOpen,
  CalendarDays,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Settings,
  LogOut,
  AlertCircle,
} from "lucide-react";

const MODULES = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, capability: "dashboard" },
  { href: "/grades", label: "Grades", icon: GraduationCap, capability: "grades" },
  { href: "/attendance", label: "Attendance", icon: Calendar, capability: "attendance" },
  { href: "/transcript", label: "Transcript", icon: FileText, capability: "transcript" },
  { href: "/curriculum", label: "Curriculum", icon: BookOpen, capability: "curriculum" },
  { href: "/schedule", label: "Schedule", icon: CalendarDays, capability: "schedule", disabled: true },
  { href: "/soa", label: "Statement of Accounts", icon: DollarSign, capability: "soa", disabled: true },
];

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = React.useState<MeResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [semester, setSemester] = React.useState("FIRST SEMESTER, 2026-2027");
  const [syncing, setSyncing] = React.useState(false);

  React.useEffect(() => {
    clientApi.get<MeResponse>("/me")
      .then(setUser)
      .catch(() => router.push("/login"))
      .finally(() => setLoading(false));
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await clientApi.post("/sync", {});
      router.refresh();
    } catch (err) {
      console.error("Sync failed:", err);
    } finally {
      setSyncing(false);
    }
  };

  const handleLogout = async () => {
    try {
      await clientApi.post("/auth/logout", {});
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const enabledModules = MODULES.filter(m => user?.capabilities.includes(m.capability) && !m.disabled);
  const disabledModules = MODULES.filter(m => m.disabled || !user?.capabilities.includes(m.capability));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-200 transition-all duration-300 $
          {sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between px-4 border-b border-gray-200">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-gray-900">SLU Portal</span>
            </Link>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-md hover:bg-gray-100"
              aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
            >
              {sidebarOpen ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </div>

          {/* Semester Selector */}
          <div className="p-4 border-b border-gray-200">
            <label htmlFor="semester" className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
              Semester
            </label>
            <select
              id="semester"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="FIRST SEMESTER, 2026-2027">First Semester, 2026-2027</option>
              <option value="SECOND SEMESTER, 2026-2027">Second Semester, 2026-2027</option>
              <option value="SHORT TERM, 2027">Short Term, 2027</option>
            </select>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
            {enabledModules.map((module) => (
              <Link
                key={module.href}
                href={module.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors $
                  {pathname === module.href
                    ? "bg-primary text-white"
                    : "text-gray-700 hover:bg-gray-100"}`}
              >
                <module.icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                {module.label}
              </Link>
            ))}

            {disabledModules.length > 0 && (
              <div className="pt-4 border-t border-gray-200">
                <p className="px-3 text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                  Coming Soon
                </p>
                {disabledModules.map((module) => (
                  <Link
                    key={module.href}
                    href={module.href}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 cursor-not-allowed"
                    aria-disabled="true"
                  >
                    <module.icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span className="flex items-center gap-1">
                      {module.label}
                      <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </nav>

          {/* User Menu */}
          <div className="p-4 border-t border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-gray-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
                <p className="text-xs text-gray-500 truncate">{user?.idNumber}</p>
              </div>
            </div>
            <div className="mt-3 space-y-1">
              <Link
                href="/settings"
                className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <Settings className="w-4 h-4" />
                Settings
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile sidebar overlay */}
      {!sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main content */}
      <main className={`lg:pl-64 min-h-screen transition-all duration-300 ${sidebarOpen ? "pl-64" : "pl-0"}`}>
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-gray-200">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-4">
              <h1 className="text-xl font-semibold text-gray-900">
                {MODULES.find(m => m.href === pathname)?.label || "Portal"}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              {/* Sync Button */}
              <button
                onClick={handleSync}
                disabled={syncing}
                className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                <span>Sync</span>
              </button>

              {/* Semester badge */}
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                {semester}
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <div className="p-4 sm:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
