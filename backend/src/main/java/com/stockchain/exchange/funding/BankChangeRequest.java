package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.DomainTypes.BankChangeStatus;
import com.stockchain.exchange.identity.Participant;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "bank_change_request")
public class BankChangeRequest {
    @Id private String id;
    @ManyToOne(optional = false) @JoinColumn(name = "client_id") private Participant client;
    @ManyToOne(optional = false) @JoinColumn(name = "current_bank_id") private Participant currentBank;
    @ManyToOne(optional = false) @JoinColumn(name = "target_bank_id") private Participant targetBank;
    @Enumerated(EnumType.STRING) private BankChangeStatus status;
    private String rejectionReason;
    private String processedBy;
    private Instant createdAt;
    private Instant processedAt;
    @Version private long version;

    protected BankChangeRequest() {}

    public BankChangeRequest(Participant client, Participant currentBank, Participant targetBank) {
        this.id = UUID.randomUUID().toString();
        this.client = client;
        this.currentBank = currentBank;
        this.targetBank = targetBank;
        this.status = BankChangeStatus.PENDING;
        this.createdAt = Instant.now();
    }

    public void approve(String actorId) { status = BankChangeStatus.APPROVED; processedBy = actorId; processedAt = Instant.now(); }
    public void reject(String actorId, String reason) { status = BankChangeStatus.REJECTED; processedBy = actorId; rejectionReason = reason; processedAt = Instant.now(); }
    public void cancel(String actorId) { status = BankChangeStatus.CANCELLED; processedBy = actorId; processedAt = Instant.now(); }
    public String getId() { return id; }
    public Participant getClient() { return client; }
    public Participant getCurrentBank() { return currentBank; }
    public Participant getTargetBank() { return targetBank; }
    public BankChangeStatus getStatus() { return status; }
    public String getRejectionReason() { return rejectionReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getProcessedAt() { return processedAt; }
}
