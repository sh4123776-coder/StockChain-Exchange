package com.stockchain.exchange.trading;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
public interface TradeRepository extends JpaRepository<Trade, String> {
    Optional<Trade> findByBuyerIdAndIdempotencyKey(String buyerId, String idempotencyKey);
    List<Trade> findAllByBuyerIdOrSellerIdOrderByOccurredAtDesc(String buyerId, String sellerId);
    List<Trade> findAllByOrderByOccurredAtDesc();
}
