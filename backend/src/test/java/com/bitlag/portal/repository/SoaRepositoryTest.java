package com.bitlag.portal.repository;

import com.bitlag.portal.entity.SoaLedgerEntity;
import com.bitlag.portal.entity.SoaLineItemEntity;
import com.bitlag.portal.entity.Student;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies the statement-of-accounts snapshot contract: the ledger header and
 * its line items both resolve the newest {@code fetched_at} per
 * (student, semester), each fetch stays isolated, and
 * {@code findByLedgerIdOrderByIdAsc} returns exactly the line items hanging off
 * the requested {@code soa_ledger.id}. The read path resolves the header first
 * and then the items through the FK, so items of an older fetch must never
 * bleed into a newer one.
 */
@DataJpaTest
@ActiveProfiles("test")
class SoaRepositoryTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";
    private static final String OTHER_SEMESTER = "SECOND SEMESTER, 2025-2026";
    private static final Instant OLDER = Instant.parse("2026-11-01T06:15:00Z");
    private static final Instant NEWER = Instant.parse("2026-11-26T14:45:00Z");

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private SoaLedgerRepository soaLedgerRepository;

    @Autowired
    private SoaLineItemRepository soaLineItemRepository;

    private Student student;
    private Student otherStudent;
    private SoaLedgerEntity olderLedger;
    private SoaLedgerEntity newerLedger;
    private SoaLedgerEntity otherStudentLedger;

    @BeforeEach
    void setUp() {
        student = studentRepository.save(Student.builder()
                .idNumber("2023-12345")
                .fullName("TEST STUDENT")
                .program("BSIT 4")
                .curriculumTerm("FIRST SEMESTER, 2018-2019")
                .build());
        otherStudent = studentRepository.save(Student.builder()
                .idNumber("2023-99999")
                .fullName("OTHER STUDENT")
                .program("BSIT 3")
                .build());

        // Older snapshot: full balance still unpaid, two line items.
        olderLedger = persistLedger(student, SEMESTER, OLDER,
                "15000.00", LocalDate.parse("2026-11-01"));
        persistItem(olderLedger, OLDER, "TUITION FEE", "12000.00",
                LocalDate.parse("2026-11-15"), "UNPAID");
        persistItem(olderLedger, OLDER, "MISC FEES", "3000.00",
                LocalDate.parse("2026-11-15"), "UNPAID");

        // Newer snapshot: partial payment reflected, three line items, inserted
        // in non-alphabetical order so `order by id asc` is the only thing that
        // can produce the order asserted in lineItemsAttachToTheirLedgerOnly.
        newerLedger = persistLedger(student, SEMESTER, NEWER,
                "11500.50", LocalDate.parse("2026-11-26"));
        persistItem(newerLedger, NEWER, "TUITION FEE (PARTIAL)", "8000.00",
                LocalDate.parse("2026-12-15"), "PARTIALLY PAID");
        persistItem(newerLedger, NEWER, "MISC FEES", "3000.00",
                LocalDate.parse("2026-12-15"), "UNPAID");
        persistItem(newerLedger, NEWER, "LABORATORY FEE", "500.50",
                LocalDate.parse("2026-12-20"), "UNPAID");

        // Another student, same semester label and the same newest timestamp.
        otherStudentLedger = persistLedger(otherStudent, SEMESTER, NEWER,
                "777.00", LocalDate.parse("2026-11-26"));
        persistItem(otherStudentLedger, NEWER, "OTHER STUDENT FEE", "777.00",
                LocalDate.parse("2026-12-01"), "UNPAID");
    }

    @Test
    @DisplayName("findLatestFetchedAt returns the newest ledger fetch for student+semester")
    void ledgerFindLatestFetchedAtReturnsNewestSnapshot() {
        Optional<Instant> latest =
                soaLedgerRepository.findLatestFetchedAt(student.getId(), SEMESTER);

        assertThat(latest).contains(NEWER);
    }

    @Test
    @DisplayName("findLatestFetchedAt agrees between soa_ledger and soa_line_item")
    void lineItemFindLatestFetchedAtMatchesLedger() {
        Optional<Instant> latest =
                soaLineItemRepository.findLatestFetchedAt(student.getId(), SEMESTER);

        assertThat(latest).contains(NEWER);
        assertThat(latest)
                .isEqualTo(soaLedgerRepository.findLatestFetchedAt(student.getId(), SEMESTER));
    }

    @Test
    @DisplayName("findLatestFetchedAt is empty when nothing was fetched for that semester")
    void findLatestFetchedAtEmptyForUnknownSemester() {
        assertThat(soaLedgerRepository.findLatestFetchedAt(student.getId(), OTHER_SEMESTER))
                .isEmpty();
        assertThat(soaLineItemRepository.findLatestFetchedAt(student.getId(), OTHER_SEMESTER))
                .isEmpty();
        assertThat(soaLedgerRepository.findLatestFetchedAt(-1L, SEMESTER)).isEmpty();
        assertThat(soaLineItemRepository.findLatestFetchedAt(-1L, SEMESTER)).isEmpty();
    }

    @Test
    @DisplayName("ledger snapshots are isolated by fetched_at")
    void ledgerSnapshotIsolatedByFetchedAt() {
        List<SoaLedgerEntity> newest =
                soaLedgerRepository.findSnapshot(student.getId(), SEMESTER, NEWER);

        assertThat(newest).hasSize(1);
        assertThat(newest.get(0).getId()).isEqualTo(newerLedger.getId());
        assertThat(newest.get(0).getTotalBalance()).isEqualByComparingTo("11500.50");

        List<SoaLedgerEntity> older =
                soaLedgerRepository.findSnapshot(student.getId(), SEMESTER, OLDER);

        assertThat(older).hasSize(1);
        assertThat(older.get(0).getId()).isEqualTo(olderLedger.getId());
        assertThat(older.get(0).getTotalBalance()).isEqualByComparingTo("15000.00");
    }

    @Test
    @DisplayName("line-item snapshots are isolated by fetched_at")
    void lineItemSnapshotIsolatedByFetchedAt() {
        List<SoaLineItemEntity> newest =
                soaLineItemRepository.findSnapshot(student.getId(), SEMESTER, NEWER);

        assertThat(newest).hasSize(3);
        assertThat(newest).allSatisfy(item -> assertThat(item.getFetchedAt()).isEqualTo(NEWER));
        assertThat(newest).extracting(SoaLineItemEntity::getDescription)
                .doesNotContain("TUITION FEE");

        List<SoaLineItemEntity> older =
                soaLineItemRepository.findSnapshot(student.getId(), SEMESTER, OLDER);

        assertThat(older).hasSize(2);
        assertThat(older).extracting(SoaLineItemEntity::getDescription)
                .containsExactly("TUITION FEE", "MISC FEES");
        assertThat(older).allSatisfy(item -> assertThat(item.getFetchedAt()).isEqualTo(OLDER));
        assertThat(soaLineItemRepository.findSnapshot(student.getId(), OTHER_SEMESTER, NEWER))
                .isEmpty();
    }

    @Test
    @DisplayName("findByLedgerIdOrderByIdAsc returns only that ledger's items, ordered by id")
    void lineItemsAttachToTheirLedgerOnly() {
        List<SoaLineItemEntity> newestItems =
                soaLineItemRepository.findByLedgerIdOrderByIdAsc(newerLedger.getId());

        assertThat(newestItems).extracting(SoaLineItemEntity::getDescription)
                .containsExactly("TUITION FEE (PARTIAL)", "MISC FEES", "LABORATORY FEE");
        assertThat(newestItems).allSatisfy(item -> {
            assertThat(item.getLedger().getId()).isEqualTo(newerLedger.getId());
            assertThat(item.getFetchedAt()).isEqualTo(NEWER);
        });

        // The older fetch's items belong to the other ledger row and must not
        // appear here, even though they share student + semester + line-item table.
        List<SoaLineItemEntity> olderItems =
                soaLineItemRepository.findByLedgerIdOrderByIdAsc(olderLedger.getId());
        assertThat(olderItems).extracting(SoaLineItemEntity::getDescription)
                .containsExactly("TUITION FEE", "MISC FEES");

        assertThat(soaLineItemRepository.findByLedgerIdOrderByIdAsc(otherStudentLedger.getId()))
                .extracting(SoaLineItemEntity::getDescription)
                .containsExactly("OTHER STUDENT FEE");
        assertThat(soaLineItemRepository.findByLedgerIdOrderByIdAsc(-1L)).isEmpty();
    }

    @Test
    @DisplayName("snapshot queries are student scoped")
    void snapshotsAreStudentScoped() {
        assertThat(soaLedgerRepository.findSnapshot(student.getId(), SEMESTER, NEWER))
                .extracting(SoaLedgerEntity::getId)
                .containsExactly(newerLedger.getId());
        assertThat(soaLineItemRepository.findSnapshot(student.getId(), SEMESTER, NEWER))
                .allSatisfy(item -> assertThat(item.getStudent().getId()).isEqualTo(student.getId()));

        List<SoaLineItemEntity> otherItems =
                soaLineItemRepository.findSnapshot(otherStudent.getId(), SEMESTER, NEWER);
        assertThat(otherItems).extracting(SoaLineItemEntity::getDescription)
                .containsExactly("OTHER STUDENT FEE");
    }

    @Test
    @DisplayName("money columns keep DECIMAL(15,2) scale and DATE columns round-trip")
    void moneyAndDatesRoundTrip() {
        SoaLedgerEntity reloaded = soaLedgerRepository.findById(newerLedger.getId()).orElseThrow();

        assertThat(reloaded.getTotalBalance()).isEqualByComparingTo("11500.50");
        assertThat(reloaded.getTotalBalance().scale()).isEqualTo(2);
        assertThat(reloaded.getCurrency()).isEqualTo("PHP");
        assertThat(reloaded.getAsOfDate()).isEqualTo(LocalDate.parse("2026-11-26"));

        List<SoaLineItemEntity> items =
                soaLineItemRepository.findByLedgerIdOrderByIdAsc(newerLedger.getId());
        assertThat(items).extracting(SoaLineItemEntity::getAmount)
                .containsExactly(new BigDecimal("8000.00"), new BigDecimal("3000.00"),
                        new BigDecimal("500.50"));
        assertThat(items).allSatisfy(item -> assertThat(item.getAmount().scale()).isEqualTo(2));
        assertThat(items).extracting(SoaLineItemEntity::getDueDate)
                .containsExactly(LocalDate.parse("2026-12-15"), LocalDate.parse("2026-12-15"),
                        LocalDate.parse("2026-12-20"));
        assertThat(items).extracting(SoaLineItemEntity::getStatus)
                .containsExactly("PARTIALLY PAID", "UNPAID", "UNPAID");
    }

    private SoaLedgerEntity persistLedger(Student owner,
                                          String semesterLabel,
                                          Instant fetchedAt,
                                          String totalBalance,
                                          LocalDate asOfDate) {
        return soaLedgerRepository.save(SoaLedgerEntity.builder()
                .student(owner)
                .semesterLabel(semesterLabel)
                .fetchedAt(fetchedAt)
                .totalBalance(new BigDecimal(totalBalance))
                .currency("PHP")
                .asOfDate(asOfDate)
                .build());
    }

    private void persistItem(SoaLedgerEntity ledger,
                             Instant fetchedAt,
                             String description,
                             String amount,
                             LocalDate dueDate,
                             String status) {
        soaLineItemRepository.save(SoaLineItemEntity.builder()
                .student(ledger.getStudent())
                .semesterLabel(ledger.getSemesterLabel())
                .fetchedAt(fetchedAt)
                .ledger(ledger)
                .description(description)
                .amount(new BigDecimal(amount))
                .dueDate(dueDate)
                .status(status)
                .build());
    }
}

