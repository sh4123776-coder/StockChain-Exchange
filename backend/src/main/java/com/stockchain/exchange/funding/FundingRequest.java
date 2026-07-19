package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.DomainTypes.FundingRequestStatus;
import com.stockchain.exchange.common.DomainTypes.FundingRequestType;
import com.stockchain.exchange.identity.Participant;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "funding_request")
public class FundingRequest {
    @Id private String id;
    @ManyToOne(optional = false) @JoinColumn(name = "client_id") private Participant client;
    @ManyToOne(optional = false) @JoinColumn(name = "bank_id") private Participant bank;
    @Enumerated(EnumType.STRING) private FundingRequestType requestType;
    @Enumerated(EnumType.STRING) private FundingRequestStatus status;
    private BigDecimal amount;
    private String rejectionReason;
    private String processedBy;
    private Instant createdAt;
    private Instant processedAt;
    @Version private long version;

    protected FundingRequest() {}

    public FundingRequest(Participant client, Participant bank, FundingRequestType requestType, BigDecimal amount) {
        this.id = UUID.randomUUID().toString();
        this.client = client;
        this.bank = bank;
        this.requestType = requestType;
        this.amount = amount;
        this.status = FundingRequestStatus.PENDING;
        this.createdAt = Instant.now();
    }

    public void approve(String actorId) { status = FundingRequestStatus.APPROVED; processedBy = actorId; processedAt = Instant.now(); }
    public void reject(String actorId, String reason) { status = FundingRequestStatus.REJECTED; processedBy = actorId; rejectionReason = reason; processedAt = Instant.now(); }
    public void cancel(String actorId) { status = FundingRequestStatus.CANCELLED; processedBy = actorId; processedAt = Instant.now(); }
    public String getId() { return id; }
    public Participant getClient() { return client; }
    public Participant getBank() { return bank; }
    public FundingRequestType getRequestType() { return requestType; }
    public FundingRequestStatus getStatus() { return status; }
    public BigDecimal getAmount() { return amount; }
    public String getRejectionReason() { return rejectionReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getProcessedAt() { return processedAt; }
}
