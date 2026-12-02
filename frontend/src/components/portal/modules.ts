import {
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Capability } from "@/types/api";

export interface PortalModule {
  href: string;
  label: string;
  /** Compact label for the collapsed sidebar. */
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  capability: Capability;
  /** Feature-flagged module: renders a "Soon" chip and a coming-soon page. */
  comingSoon?: boolean;
}

/**
 * Single registry for the capability-driven navigation and the page titles.
 * Order here is the order in the sidebar.
 */
export const PORTAL_MODULES: PortalModule[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    shortLabel: "Home",
    description: "Enrollment status, announcements and Dean's List honours",
    icon: LayoutDashboard,
    capability: "dashboard",
  },
  {
    href: "/grades",
    label: "Grades",
    shortLabel: "Grades",
    description: "Prelim, midterm, tentative final and final grades per class",
    icon: GraduationCap,
    capability: "grades",
  },
  {
    href: "/attendance",
    label: "Attendance",
    shortLabel: "Attendance",
    description: "Absences and tardiness recorded per class",
    icon: CalendarCheck,
    capability: "attendance",
  },
  {
    href: "/transcript",
    label: "Transcript of Records",
    shortLabel: "Transcript",
    description: "Official academic record grouped by term",
    icon: FileText,
    capability: "transcript",
  },
  {
    href: "/curriculum",
    label: "Curriculum Checklist",
    shortLabel: "Curriculum",
    description: "Degree progression and remaining requirements",
    icon: BookOpenCheck,
    capability: "curriculum",
  },
  {
    href: "/schedule",
    label: "Class Schedule",
    shortLabel: "Schedule",
    description: "Weekly class timetable with rooms and instructors",
    icon: CalendarDays,
    capability: "schedule",
  },
  {
    href: "/soa",
    label: "Statement of Account",
    shortLabel: "SOA",
    description: "Assessed fees, balances and payment deadlines",
    icon: Wallet,
    capability: "soa",
  },
];

export function findModule(pathname: string): PortalModule | undefined {
  return PORTAL_MODULES.find(
    (portalModule) =>
      pathname === portalModule.href || pathname.startsWith(`${portalModule.href}/`)
  );
}
