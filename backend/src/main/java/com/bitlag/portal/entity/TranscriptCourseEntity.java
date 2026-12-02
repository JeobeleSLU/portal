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

import java.math.BigDecimal;
import java.time.Instant;

/** Transcript course row snapshot, owned by a {@link TranscriptTermEntity}. */
@Entity
@Table(name = "transcript_course")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TranscriptCourseEntity {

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

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "term_id", nullable = false)
    private TranscriptTermEntity term;

    @Column(name = "course_number", nullable = false, length = 50)
    private String courseNumber;

    @Column(name = "descriptive_title", nullable = false, length = 200)
    private String descriptiveTitle;

    @Column(name = "grade", length = 20)
    private String grade;

    @Column(name = "units", nullable = false, precision = 4, scale = 1)
    private BigDecimal units;

    @Enumerated(EnumType.STRING)
    @Column(name = "grade_status", nullable = false, length = 32)
    private GradeStatus gradeStatus;
}
