-- =============================================================================
-- V1__init.sql — Modern Student Portal Wrapper Initial Schema
-- MySQL 8.0+ | utf8mb4 | InnoDB
--
-- NORMALIZATION NOTES (pre-production schema, edited in place — never shipped):
--   * `dean_list_entry.rank` was renamed to `class_rank`. RANK is a reserved
--     word in MySQL 8 (window function), so the column is now `class_rank`.
--   * Every MySQL ENUM(...) column was replaced by VARCHAR(32) NOT NULL.
--     The value sets stay enforced in Java by @Enumerated(EnumType.STRING)
--     (GradeStatus, AttendanceType, SyncStatus), which keeps the schema
--     portable and makes Hibernate `ddl-auto: validate` unambiguous.
--       - grade_record.grade_status
--       - attendance_record.attendance_type
--       - transcript_course.grade_status
--       - sync_run.status
--   * sync_run.modules_synced: JSON -> VARCHAR(500) (comma-separated names).
--   * sync_run.error_message: TEXT -> VARCHAR(1000).
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- =============================================================================
-- Spring Session Tables (managed by spring-session-jdbc)
-- =============================================================================

CREATE TABLE IF NOT EXISTS spring_session (
    primary_id CHAR(36) NOT NULL,
    session_id CHAR(36) NOT NULL,
    creation_time BIGINT NOT NULL,
    last_access_time BIGINT NOT NULL,
    max_inactive_interval INT NOT NULL,
    expiry_time BIGINT NOT NULL,
    principal_name VARCHAR(100),
    CONSTRAINT spring_session_pk PRIMARY KEY (primary_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE UNIQUE INDEX spring_session_ix1 ON spring_session (session_id);
CREATE INDEX spring_session_ix2 ON spring_session (expiry_time);
CREATE INDEX spring_session_ix3 ON spring_session (principal_name);

CREATE TABLE IF NOT EXISTS spring_session_attributes (
    session_primary_id CHAR(36) NOT NULL,
    attribute_name VARCHAR(200) NOT NULL,
    attribute_bytes BLOB NOT NULL,
    CONSTRAINT spring_session_attributes_pk PRIMARY KEY (session_primary_id, attribute_name),
    CONSTRAINT spring_session_attributes_fk FOREIGN KEY (session_primary_id) REFERENCES spring_session(primary_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- =============================================================================
-- Core Domain Tables
-- =============================================================================

-- Student (one per authenticated user)
CREATE TABLE IF NOT EXISTS student (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_number VARCHAR(20) NOT NULL COMMENT 'Legacy portal ID number (e.g., 2023-12345)',
    full_name VARCHAR(150) NOT NULL,
    program VARCHAR(100) COMMENT 'e.g., BSIT 4',
    curriculum_term VARCHAR(50) COMMENT 'e.g., FIRST SEMESTER, 2018-2019',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT student_pk PRIMARY KEY (id),
    CONSTRAINT student_uk_id_number UNIQUE (id_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Student profile from legacy portal';

-- =============================================================================
-- Module Snapshot Tables (composite key: student_id, semester_label, fetched_at)
-- =============================================================================

-- Dashboard: Announcements + Status + Dean's List
CREATE TABLE IF NOT EXISTS announcement (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL COMMENT 'e.g., FIRST SEMESTER, 2026-2027',
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    title VARCHAR(255) NOT NULL,
    link_url VARCHAR(500),
    display_order INT NOT NULL DEFAULT 0,
    CONSTRAINT announcement_pk PRIMARY KEY (id),
    CONSTRAINT announcement_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX announcement_idx_lookup ON announcement (student_id, semester_label, fetched_at);

CREATE TABLE IF NOT EXISTS dean_list_entry (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    semester VARCHAR(50) NOT NULL COMMENT 'e.g., FIRST SEMESTER, 2023-2024',
    course_and_year VARCHAR(50) NOT NULL COMMENT 'e.g., BSIT 1',
    average DECIMAL(10,5) NOT NULL,
    class_rank VARCHAR(20) NOT NULL COMMENT 'e.g., 309.5 (RANK is reserved in MySQL 8)',
    CONSTRAINT dean_list_entry_pk PRIMARY KEY (id),
    CONSTRAINT dean_list_entry_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX dean_list_idx_lookup ON dean_list_entry (student_id, semester_label, fetched_at);

CREATE TABLE IF NOT EXISTS student_status (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    status_text TEXT NOT NULL COMMENT 'Full status sentence from legacy portal',
    is_enrolled BOOLEAN NOT NULL DEFAULT FALSE,
    program_year VARCHAR(50) COMMENT 'e.g., BSIT 4',
    CONSTRAINT student_status_pk PRIMARY KEY (id),
    CONSTRAINT student_status_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX student_status_idx_lookup ON student_status (student_id, semester_label, fetched_at);

-- Grades
CREATE TABLE IF NOT EXISTS grade_record (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    class_code VARCHAR(20) NOT NULL,
    course_number VARCHAR(50) NOT NULL,
    units DECIMAL(4,1) NOT NULL,
    prelim_grade VARCHAR(20),
    midterm_grade VARCHAR(20),
    tentative_final_grade VARCHAR(20),
    final_grade VARCHAR(20),
    weights VARCHAR(50),
    grade_status VARCHAR(32) NOT NULL DEFAULT 'GRADED' COMMENT 'GradeStatus enum name',
    evaluation_url VARCHAR(500),
    completion_deadline DATE,
    CONSTRAINT grade_record_pk PRIMARY KEY (id),
    CONSTRAINT grade_record_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX grade_record_idx_lookup ON grade_record (student_id, semester_label, fetched_at);

-- Attendance
CREATE TABLE IF NOT EXISTS attendance_record (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    class_code VARCHAR(20) NOT NULL,
    course_title VARCHAR(150) NOT NULL,
    absence_date DATE NOT NULL,
    date_dropped DATE,
    date_claimed DATE,
    remarks TEXT,
    attendance_type VARCHAR(32) NOT NULL COMMENT 'AttendanceType enum name',
    CONSTRAINT attendance_record_pk PRIMARY KEY (id),
    CONSTRAINT attendance_record_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX attendance_record_idx_lookup ON attendance_record (student_id, semester_label, fetched_at);

-- Transcript
CREATE TABLE IF NOT EXISTS transcript_term (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    term_label VARCHAR(100) NOT NULL COMMENT 'e.g., FIRST SEMESTER, 2023-2024',
    term_order INT NOT NULL DEFAULT 0,
    CONSTRAINT transcript_term_pk PRIMARY KEY (id),
    CONSTRAINT transcript_term_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX transcript_term_idx_lookup ON transcript_term (student_id, semester_label, fetched_at);

CREATE TABLE IF NOT EXISTS transcript_course (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    term_id BIGINT UNSIGNED NOT NULL,
    course_number VARCHAR(50) NOT NULL,
    descriptive_title VARCHAR(200) NOT NULL,
    grade VARCHAR(20),
    units DECIMAL(4,1) NOT NULL,
    grade_status VARCHAR(32) NOT NULL DEFAULT 'GRADED' COMMENT 'GradeStatus enum name',
    CONSTRAINT transcript_course_pk PRIMARY KEY (id),
    CONSTRAINT transcript_course_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE,
    CONSTRAINT transcript_course_fk_term FOREIGN KEY (term_id) REFERENCES transcript_term(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX transcript_course_idx_lookup ON transcript_course (student_id, semester_label, fetched_at);

-- Curriculum
CREATE TABLE IF NOT EXISTS curriculum_panel (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    program_name VARCHAR(150) NOT NULL COMMENT 'e.g., BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY',
    curriculum_term VARCHAR(100) NOT NULL COMMENT 'e.g., FIRST SEMESTER, 2018-2019',
    panel_order INT NOT NULL DEFAULT 0,
    CONSTRAINT curriculum_panel_pk PRIMARY KEY (id),
    CONSTRAINT curriculum_panel_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX curriculum_panel_idx_lookup ON curriculum_panel (student_id, semester_label, fetched_at);

CREATE TABLE IF NOT EXISTS curriculum_term (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    panel_id BIGINT UNSIGNED NOT NULL,
    term_label VARCHAR(100) NOT NULL COMMENT 'e.g., First Year, First Semester',
    term_order INT NOT NULL DEFAULT 0,
    CONSTRAINT curriculum_term_pk PRIMARY KEY (id),
    CONSTRAINT curriculum_term_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE,
    CONSTRAINT curriculum_term_fk_panel FOREIGN KEY (panel_id) REFERENCES curriculum_panel(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX curriculum_term_idx_lookup ON curriculum_term (student_id, semester_label, fetched_at);

CREATE TABLE IF NOT EXISTS curriculum_course (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    term_id BIGINT UNSIGNED NOT NULL,
    course_number VARCHAR(50) NOT NULL,
    course_description VARCHAR(200) NOT NULL,
    units DECIMAL(4,1) NOT NULL,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'icol-accept icon present',
    CONSTRAINT curriculum_course_pk PRIMARY KEY (id),
    CONSTRAINT curriculum_course_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE,
    CONSTRAINT curriculum_course_fk_term FOREIGN KEY (term_id) REFERENCES curriculum_term(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX curriculum_course_idx_lookup ON curriculum_course (student_id, semester_label, fetched_at);

-- Schedule (stub - feature flagged)
CREATE TABLE IF NOT EXISTS schedule_entry (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    course_code VARCHAR(50),
    course_title VARCHAR(150),
    day_of_week VARCHAR(20),
    time_start TIME,
    time_end TIME,
    room VARCHAR(50),
    instructor VARCHAR(150),
    CONSTRAINT schedule_entry_pk PRIMARY KEY (id),
    CONSTRAINT schedule_entry_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX schedule_entry_idx_lookup ON schedule_entry (student_id, semester_label, fetched_at);

-- Statement of Accounts (stub - feature flagged)
CREATE TABLE IF NOT EXISTS soa_ledger (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    total_balance DECIMAL(15,2),
    currency VARCHAR(3) DEFAULT 'PHP',
    as_of_date DATE,
    CONSTRAINT soa_ledger_pk PRIMARY KEY (id),
    CONSTRAINT soa_ledger_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX soa_ledger_idx_lookup ON soa_ledger (student_id, semester_label, fetched_at);

CREATE TABLE IF NOT EXISTS soa_line_item (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ledger_id BIGINT UNSIGNED NOT NULL,
    description VARCHAR(255),
    amount DECIMAL(15,2),
    due_date DATE,
    status VARCHAR(50),
    CONSTRAINT soa_line_item_pk PRIMARY KEY (id),
    CONSTRAINT soa_line_item_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE,
    CONSTRAINT soa_line_item_fk_ledger FOREIGN KEY (ledger_id) REFERENCES soa_ledger(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX soa_line_item_idx_lookup ON soa_line_item (student_id, semester_label, fetched_at);

-- Sync Run Audit
CREATE TABLE IF NOT EXISTS sync_run (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    semester_label VARCHAR(100) NOT NULL,
    started_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at TIMESTAMP(6),
    status VARCHAR(32) NOT NULL DEFAULT 'RUNNING' COMMENT 'SyncStatus enum name',
    modules_synced VARCHAR(500) COMMENT 'Comma-separated module names that were synced',
    error_message VARCHAR(1000),
    CONSTRAINT sync_run_pk PRIMARY KEY (id),
    CONSTRAINT sync_run_fk_student FOREIGN KEY (student_id) REFERENCES student(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX sync_run_idx_student ON sync_run (student_id, started_at DESC);

SET FOREIGN_KEY_CHECKS = 1;
