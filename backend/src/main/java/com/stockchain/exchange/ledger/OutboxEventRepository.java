package com.stockchain.exchange.ledger;
import com.stockchain.exchange.common.DomainTypes.LedgerStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface OutboxEventRepository extends JpaRepository<OutboxEvent, String> {
    Optional<OutboxEvent> findByAggregateId(String aggregateId);
    List<OutboxEvent> findAllByOrderByNextAttemptAtAsc();
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from OutboxEvent e where e.status in :statuses and e.nextAttemptAt <= :now order by e.nextAttemptAt")
    List<OutboxEvent> findDueLocked(@Param("statuses") List<LedgerStatus> statuses, @Param("now") Instant now, Pageable pageable);
}
