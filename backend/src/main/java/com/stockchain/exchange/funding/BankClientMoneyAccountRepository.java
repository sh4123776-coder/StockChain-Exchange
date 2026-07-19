package com.stockchain.exchange.funding;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BankClientMoneyAccountRepository extends JpaRepository<BankClientMoneyAccount, String> {
    Optional<BankClientMoneyAccount> findByBankId(String bankId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from BankClientMoneyAccount a where a.bank.id = :bankId")
    Optional<BankClientMoneyAccount> findLockedByBankId(@Param("bankId") String bankId);
}
