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

import java.time.Instant;

/** Curriculum panel (program + curriculum term header) snapshot. */
@Entity
@Table(name = "curriculum_panel")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CurriculumPanelEntity {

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

    @Column(name = "program_name", nullable = false, length = 150)
    private String programName;

    @Column(name = "curriculum_term", nullable = false, length = 100)
    private String curriculumTerm;

    @Column(name = "panel_order", nullable = false)
    private Integer panelOrder;
}
