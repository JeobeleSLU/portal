package com.bitlag.portal.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.time.LocalDate;

/** Attendance incident snapshot (attendance module). */
@Entity
@Table(name = "attendance_record")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttendanceRecordEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    @Column(name = "semester_label", nullable = false, length = 100)
    private String semesterLabel;

    @Column(name = "fetched_at", nullable = false)
    private Instant fetchedAt;

    @Column(name = "class_code", nullable = false, length = 20)
    private String classCode;

    @Column(name = "course_title", nullable = false, length = 150)
    private String courseTitle;

    @Column(name = "absence_date", nullable = false)
    private LocalDate absenceDate;

    @Column(name = "date_dropped")
    private LocalDate dateDropped;

    @Column(name = "date_claimed")
    private LocalDate dateClaimed;

    /** MySQL {@code TEXT}: explicitly mapped to LONGVARCHAR so validation matches. */
    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "remarks")
    private String remarks;

    @Enumerated(EnumType.STRING)
    @Column(name = "attendance_type", nullable = false, length = 32)
    private AttendanceType attendanceType;
}
