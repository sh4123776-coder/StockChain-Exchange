package com.stockchain.exchange.identity;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ParticipantRepository extends JpaRepository<Participant, String> {}
