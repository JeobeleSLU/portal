package com.bitlag.portal.repository;

import com.bitlag.portal.entity.Student;
import jakarta.persistence.EntityManager;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.utility.DockerImageName;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Checks the entity model against a <strong>real MySQL 8</strong> schema built by
 * Flyway from {@code classpath:db/migration} with
 * {@code spring.jpa.hibernate.ddl-auto=validate}. This is the only test that can
 * prove the entity mappings and {@code V1__init.sql} agree column-for-column via
 * Hibernate's schema validator (the H2 profile generates its schema instead of
 * validating one).
 *
 * <p>Named {@code *IT} on purpose: Surefire's default includes do not pick it up,
 * so a normal {@code mvnw test} stays Docker-free. Run it explicitly:</p>
 *
 * <pre>.\mvnw.cmd -B -Dtest=MySqlSchemaValidationIT test</pre>
 *
 * <p>Requires Docker with the {@code mysql:8.0} image available. On Docker Engine
 * 29+ the daemon only accepts API &gt;= 1.44, which docker-java (via
 * Testcontainers) does not negotiate, so the JVM needs
 * {@code -Dapi.version=1.44} (or {@code DOCKER_HOST} + a compatible client
 * version) — see the note in the report/README for the exact invocation.</p>
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class MySqlSchemaValidationIT {

    private static final MySQLContainer<?> MYSQL =
            new MySQLContainer<>(DockerImageName.parse("mysql:8.0"))
                    .withDatabaseName("portal")
                    .withUsername("portal")
                    .withPassword("portal");

    static {
        MYSQL.start();
        // Flyway is not part of the @DataJpaTest slice, so apply the real
        // migration here: this also proves V1__init.sql runs on MySQL 8.
        Flyway.configure()
                .dataSource(MYSQL.getJdbcUrl(), MYSQL.getUsername(), MYSQL.getPassword())
                .locations("classpath:db/migration")
                .baselineOnMigrate(false)
                .load()
                .migrate();
    }

    @DynamicPropertySource
    static void mysqlProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "com.mysql.cj.jdbc.Driver");
        // Schema comes from Flyway above; Hibernate must only validate it.
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.jpa.properties.hibernate.dialect",
                () -> "org.hibernate.dialect.MySQLDialect");
        // Flyway already owns these tables; Spring Session must not re-create them.
        registry.add("spring.session.jdbc.initialize-schema", () -> "never");
    }

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private GradeRecordRepository gradeRecordRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    @DisplayName("entity model passes Hibernate schema validation against Flyway-built MySQL 8 schema")
    void entityModelValidatesAgainstFlywaySchema() {
        Student saved = studentRepository.save(Student.builder()
                .idNumber("2023-12345")
                .fullName("JEOBELE M. CEDEÑO")
                .program("BSIT 4")
                .curriculumTerm("FIRST SEMESTER, 2018-2019")
                .build());

        // Read back from the DB (not the first-level cache) so the DB-owned
        // created_at / updated_at values are actually fetched.
        entityManager.flush();
        entityManager.clear();

        Optional<Student> reloaded = studentRepository.findByIdNumber("2023-12345");
        assertThat(reloaded).isPresent();
        assertThat(reloaded.get().getId()).isEqualTo(saved.getId());
        // DB-side DEFAULT CURRENT_TIMESTAMP(6) must populate the read-only column.
        assertThat(reloaded.get().getCreatedAt()).isNotNull();
        assertThat(reloaded.get().getUpdatedAt()).isNotNull();

        assertThat(gradeRecordRepository.findLatestFetchedAt(saved.getId(), "FIRST SEMESTER, 2026-2027"))
                .isEmpty();
    }
}
