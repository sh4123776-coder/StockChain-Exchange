package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.DomainTypes.FundingRequestStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FundingRequestRepository extends JpaRepository<FundingRequest, String> {
    List<FundingRequest> findAllByClientIdOrderByCreatedAtDesc(String clientId);
    List<FundingRequest> findAllByBankIdOrderByCreatedAtDesc(String bankId);
    boolean existsByClientIdAndStatus(String clientId, FundingRequestStatus status);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from FundingRequest r where r.id = :id")
    Optional<FundingRequest> findLockedById(@Param("id") String id);
}
