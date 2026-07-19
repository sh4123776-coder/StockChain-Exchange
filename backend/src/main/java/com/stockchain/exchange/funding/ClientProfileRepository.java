package com.stockchain.exchange.funding;

import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClientProfileRepository extends JpaRepository<ClientProfile, String> {
    Optional<ClientProfile> findByClientId(String clientId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from ClientProfile p where p.client.id = :clientId")
    Optional<ClientProfile> findLockedByClientId(@Param("clientId") String clientId);
}
