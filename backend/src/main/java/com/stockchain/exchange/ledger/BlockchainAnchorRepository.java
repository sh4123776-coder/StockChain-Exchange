package com.stockchain.exchange.ledger;
import org.springframework.data.jpa.repository.JpaRepository;
public interface BlockchainAnchorRepository extends JpaRepository<BlockchainAnchor, String> {}
