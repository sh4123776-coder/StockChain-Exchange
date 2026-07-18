package com.stockchain.exchange.market;
import com.stockchain.exchange.common.DomainTypes.OfferStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface OfferRepository extends JpaRepository<Offer, String> {
    List<Offer> findAllByStatusInOrderByCreatedAtDesc(List<OfferStatus> statuses);
    List<Offer> findAllBySellerIdOrderByCreatedAtDesc(String sellerId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Offer o join fetch o.instrument join fetch o.seller where o.id = :id")
    Optional<Offer> findLocked(@Param("id") String id);
}
