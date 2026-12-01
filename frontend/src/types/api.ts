/**
 * API Response Envelope
 * All endpoints return { data, meta } where meta contains snapshot metadata
 */
export interface ApiResponse<T> {
  data: T;
  meta: ResponseMeta;
}

export interface ResponseMeta {
  semesterLabel: string;
  fetchedAt: string; // ISO 8601
  stale: boolean;
}

/**
 * User session info from /api/me
 */
export interface MeResponse {
  idNumber: string;
  name: string;
  program?: string;
  capabilities: string[]; // e.g., ["dashboard", "grades", "attendance", ...]
}

/**
 * Login request/response
 */
export interface LoginRequest {
  idNumber: string;
  password: string;
}

export interface LoginResponse {
  idNumber: string;
  name: string;
  capabilities: string[];
}

/**
 * Sync response
 */
export interface SyncResponse {
  syncRunId: number;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  modulesSynced: string[];
}

export interface SyncStatusResponse {
  lastSyncRun: SyncRun | null;
  isSyncing: boolean;
}

export interface SyncRun {
  id: number;
  studentId: number;
  semesterLabel: string;
  startedAt: string;
  completedAt: string | null;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  modulesSynced: string[];
  errorMessage: string | null;
}

// ============================================================================
// Module DTOs
// ============================================================================

/** Dashboard */
export interface Announcement {
  id: number;
  title: string;
  linkUrl?: string;
  displayOrder: number;
}

export interface DeanListEntry {
  id: number;
  semester: string;
  courseAndYear: string;
  average: number;
  rank: string;
}

export interface StudentStatus {
  id: number;
  statusText: string;
  isEnrolled: boolean;
  programYear?: string;
}

export interface DashboardData {
  announcements: Announcement[];
  deanList: DeanListEntry[];
  status: StudentStatus | null;
}

/** Grades */
export type GradeStatus = "GRADED" | "PENDING_EVALUATION" | "IN_PROGRESS";

export interface GradeRecord {
  id: number;
  classCode: string;
  courseNumber: string;
  units: number;
  prelimGrade?: string;
  midtermGrade?: string;
  tentativeFinalGrade?: string;
  finalGrade?: string;
  weights?: string;
  gradeStatus: GradeStatus;
  evaluationUrl?: string;
}

export interface GradesData {
  records: GradeRecord[];
  completionDeadline?: string;
}

/** Attendance */
export type AttendanceType = "ABSENT" | "LATE";

export interface AttendanceRecord {
  id: number;
  classCode: string;
  courseTitle: string;
  absenceDate: string; // ISO date
  dateDropped?: string;
  dateClaimed?: string;
  remarks?: string;
  attendanceType: AttendanceType;
}

export interface AttendanceData {
  records: AttendanceRecord[];
}

/** Transcript */
export interface TranscriptTerm {
  id: number;
  termLabel: string;
  termOrder: number;
  courses: TranscriptCourse[];
}

export interface TranscriptCourse {
  id: number;
  courseNumber: string;
  descriptiveTitle: string;
  grade?: string;
  units: number;
  gradeStatus: GradeStatus;
}

export interface TranscriptData {
  terms: TranscriptTerm[];
}

/** Curriculum */
export interface CurriculumTerm {
  id: number;
  termLabel: string;
  termOrder: number;
  courses: CurriculumCourse[];
}

export interface CurriculumCourse {
  id: number;
  courseNumber: string;
  courseDescription: string;
  units: number;
  isCompleted: boolean;
}

export interface CurriculumPanel {
  id: number;
  programName: string;
  curriculumTerm: string;
  panelOrder: number;
  terms: CurriculumTerm[];
}

export interface CurriculumData {
  panels: CurriculumPanel[];
}

/** Schedule (stub) */
export interface ScheduleEntry {
  id: number;
  courseCode?: string;
  courseTitle?: string;
  dayOfWeek?: string;
  timeStart?: string;
  timeEnd?: string;
  room?: string;
  instructor?: string;
}

export interface ScheduleData {
  entries: ScheduleEntry[];
}

/** Statement of Accounts (stub) */
export interface SoaLineItem {
  id: number;
  description?: string;
  amount?: number;
  dueDate?: string;
  status?: string;
}

export interface SoaLedger {
  id: number;
  totalBalance?: number;
  currency?: string;
  asOfDate?: string;
  lineItems: SoaLineItem[];
}

export interface SoaData {
  ledger: SoaLedger | null;
}

// ============================================================================
// Error Types
// ============================================================================

export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  timestamp?: string;
  path?: string;
  fieldErrors?: Record<string, string>;
}
