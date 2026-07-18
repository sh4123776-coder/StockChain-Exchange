package com.stockchain.exchange.market;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface HoldingRepository extends JpaRepository<Holding, String> {
    Optional<Holding> findByOwnerIdAndInstrumentId(String ownerId, String instrumentId);
    List<Holding> findAllByOwnerId(String ownerId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select h from Holding h where h.owner.id = :ownerId and h.instrument.id = :instrumentId")
    Optional<Holding> findLocked(@Param("ownerId") String ownerId, @Param("instrumentId") String instrumentId);
}
