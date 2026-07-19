package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.DomainTypes.BankChangeStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BankChangeRequestRepository extends JpaRepository<BankChangeRequest, String> {
    List<BankChangeRequest> findAllByClientIdOrderByCreatedAtDesc(String clientId);
    List<BankChangeRequest> findAllByTargetBankIdOrderByCreatedAtDesc(String bankId);
    boolean existsByClientIdAndStatus(String clientId, BankChangeStatus status);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from BankChangeRequest r where r.id = :id")
    Optional<BankChangeRequest> findLockedById(@Param("id") String id);
}
