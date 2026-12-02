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

import java.math.BigDecimal;
import java.time.Instant;

/** Curriculum course checklist row, owned by a {@link CurriculumTermEntity}. */
@Entity
@Table(name = "curriculum_course")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CurriculumCourseEntity {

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
    private CurriculumTermEntity term;

    @Column(name = "course_number", nullable = false, length = 50)
    private String courseNumber;

    @Column(name = "course_description", nullable = false, length = 200)
    private String courseDescription;

    @Column(name = "units", nullable = false, precision = 4, scale = 1)
    private BigDecimal units;

    /** {@code is_completed}: legacy {@code i.icol-accept} icon present. */
    @Builder.Default
    @Column(name = "is_completed", nullable = false)
    private boolean completed = false;
}
