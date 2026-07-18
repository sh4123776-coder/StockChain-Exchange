package com.stockchain.exchange.market;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface InstrumentRepository extends JpaRepository<Instrument, String> {
    boolean existsBySymbolIgnoreCase(String symbol);
    List<Instrument> findAllByIssuerIdOrderByCreatedAtDesc(String issuerId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Instrument i where i.id = :id")
    Optional<Instrument> findLocked(@Param("id") String id);
}
