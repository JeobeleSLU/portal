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

/** Dean's List entry snapshot row (dashboard module). */
@Entity
@Table(name = "dean_list_entry")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DeanListEntryEntity {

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

    @Column(name = "semester", nullable = false, length = 50)
    private String semester;

    @Column(name = "course_and_year", nullable = false, length = 50)
    private String courseAndYear;

    @Column(name = "average", nullable = false, precision = 10, scale = 5)
    private BigDecimal average;

    /** Legacy "Rank" column; {@code rank} is reserved in MySQL 8, hence {@code class_rank}. */
    @Column(name = "class_rank", nullable = false, length = 20)
    private String classRank;
}
