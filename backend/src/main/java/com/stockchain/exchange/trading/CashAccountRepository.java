package com.stockchain.exchange.trading;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface CashAccountRepository extends JpaRepository<CashAccount, String> {
    Optional<CashAccount> findByOwnerId(String ownerId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from CashAccount a where a.owner.id = :ownerId")
    Optional<CashAccount> findLockedByOwner(@Param("ownerId") String ownerId);
}
