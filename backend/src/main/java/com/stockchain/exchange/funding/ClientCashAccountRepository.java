package com.stockchain.exchange.funding;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClientCashAccountRepository extends JpaRepository<ClientCashAccount, String> {
    Optional<ClientCashAccount> findByClientId(String clientId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from ClientCashAccount a where a.client.id = :clientId")
    Optional<ClientCashAccount> findLockedByClientId(@Param("clientId") String clientId);
}
