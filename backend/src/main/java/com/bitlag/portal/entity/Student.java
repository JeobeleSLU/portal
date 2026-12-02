package com.bitlag.portal.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Student profile scraped from the legacy portal. One row per authenticated user;
 * every snapshot table references it through {@code student_id}.
 */
@Entity
@Table(name = "student")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Student {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "id_number", nullable = false, length = 20)
    private String idNumber;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Column(name = "program", length = 100)
    private String program;

    @Column(name = "curriculum_term", length = 50)
    private String curriculumTerm;

    /**
     * DB-owned audit columns ({@code DEFAULT CURRENT_TIMESTAMP(6)} /
     * {@code ON UPDATE CURRENT_TIMESTAMP(6)}), therefore read-only for JPA.
     * They are intentionally left nullable in the mapping: a schema generated
     * from these entities (H2 test profile, {@code ddl-auto=create-drop}) must
     * accept inserts that omit them.
     */
    @Column(name = "created_at", insertable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private Instant updatedAt;
}
