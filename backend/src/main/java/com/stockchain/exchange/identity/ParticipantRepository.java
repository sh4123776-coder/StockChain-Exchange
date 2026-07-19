package com.stockchain.exchange.identity;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ParticipantRepository extends JpaRepository<Participant, String> {
    List<Participant> findAllByTypeAndStatusOrderByDisplayNameAsc(ParticipantType type, ParticipantStatus status);
}
