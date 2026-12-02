package com.bitlag.portal.repository;

import com.bitlag.portal.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/** Repository for the single {@link Student} profile row per legacy account. */
public interface StudentRepository extends JpaRepository<Student, Long> {

    Optional<Student> findByIdNumber(String idNumber);
}
