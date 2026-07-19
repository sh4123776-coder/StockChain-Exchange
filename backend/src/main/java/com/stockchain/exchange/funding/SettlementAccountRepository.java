package com.stockchain.exchange.funding;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SettlementAccountRepository extends JpaRepository<SettlementAccount, String> {
    Optional<SettlementAccount> findByBankId(String bankId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from SettlementAccount a where a.bank.id = :bankId")
    Optional<SettlementAccount> findLockedByBankId(@Param("bankId") String bankId);
}
