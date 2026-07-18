package com.stockchain.exchange.ledger;

import com.stockchain.exchange.common.DomainTypes.LedgerStatus;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "outbox_event")
public class OutboxEvent {
    @Id
    private String id;
    private String aggregateId;
    private String payload;
    private String payloadHash;
    @Enumerated(EnumType.STRING)
    private LedgerStatus status;
    private int attempts;
    private Instant nextAttemptAt;
    private String lastError;
    private Instant createdAt;
    @Version
    private long version;

    protected OutboxEvent() {}

    public OutboxEvent(String aggregateId, String payload, String payloadHash) {
        this.id = UUID.randomUUID().toString();
        this.aggregateId = aggregateId;
        this.payload = payload;
        this.payloadHash = payloadHash;
        this.status = LedgerStatus.PENDING;
        this.nextAttemptAt = Instant.now();
        this.createdAt = Instant.now();
    }

    public void submitting() { status = LedgerStatus.SUBMITTING; attempts++; }
    public void confirmed() { status = LedgerStatus.CONFIRMED; lastError = null; }
    public void failed(String error) {
        lastError = error == null ? "Erreur Fabric inconnue" : error.substring(0, Math.min(error.length(), 900));
        if (attempts >= 10) status = LedgerStatus.DEAD_LETTER;
        else {
            status = LedgerStatus.RETRYING;
            nextAttemptAt = Instant.now().plusSeconds(Math.min(300, 1L << Math.min(attempts, 8)));
        }
    }
    public void retryNow() { status = LedgerStatus.PENDING; nextAttemptAt = Instant.now(); lastError = null; }
    public String getId() { return id; }
    public String getAggregateId() { return aggregateId; }
    public String getPayload() { return payload; }
    public String getPayloadHash() { return payloadHash; }
    public LedgerStatus getStatus() { return status; }
    public int getAttempts() { return attempts; }
    public Instant getNextAttemptAt() { return nextAttemptAt; }
    public String getLastError() { return lastError; }
}
