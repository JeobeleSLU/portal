package com.bitlag.portal.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

/** Enrollment status sentence snapshot row (dashboard module). */
@Entity
@Table(name = "student_status")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudentStatusEntity {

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

    /** MySQL {@code TEXT}: explicitly mapped to LONGVARCHAR so validation matches. */
    @JdbcTypeCode(SqlTypes.LONGVARCHAR)
    @Column(name = "status_text", nullable = false)
    private String statusText;

    @Builder.Default
    @Column(name = "is_enrolled", nullable = false)
    private boolean enrolled = false;

    @Column(name = "program_year", length = 50)
    private String programYear;
}
