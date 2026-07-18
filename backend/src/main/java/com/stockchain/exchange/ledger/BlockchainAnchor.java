package com.stockchain.exchange.ledger;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "blockchain_anchor")
public class BlockchainAnchor {
    @Id
    private String tradeId;
    private String payloadHash;
    private String fabricTransactionId;
    private Instant confirmedAt;

    protected BlockchainAnchor() {}

    public BlockchainAnchor(String tradeId, String payloadHash, String fabricTransactionId) {
        this.tradeId = tradeId;
        this.payloadHash = payloadHash;
        this.fabricTransactionId = fabricTransactionId;
        this.confirmedAt = Instant.now();
    }

    public String getTradeId() { return tradeId; }
    public String getPayloadHash() { return payloadHash; }
    public String getFabricTransactionId() { return fabricTransactionId; }
    public Instant getConfirmedAt() { return confirmedAt; }
}

