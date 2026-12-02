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
import java.time.LocalDate;

/** Grade row snapshot (grades module). */
@Entity
@Table(name = "grade_record")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GradeRecordEntity {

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

    @Column(name = "course_number", nullable = false, length = 50)
    private String courseNumber;

    @Column(name = "units", nullable = false, precision = 4, scale = 1)
    private BigDecimal units;

    @Column(name = "prelim_grade", length = 20)
    private String prelimGrade;

    @Column(name = "midterm_grade", length = 20)
    private String midtermGrade;

    @Column(name = "tentative_final_grade", length = 20)
    private String tentativeFinalGrade;

    @Column(name = "final_grade", length = 20)
    private String finalGrade;

    @Column(name = "weights", length = 50)
    private String weights;

    @Enumerated(EnumType.STRING)
    @Column(name = "grade_status", nullable = false, length = 32)
    private GradeStatus gradeStatus;

    @Column(name = "evaluation_url", length = 500)
    private String evaluationUrl;

    @Column(name = "completion_deadline")
    private LocalDate completionDeadline;
}
