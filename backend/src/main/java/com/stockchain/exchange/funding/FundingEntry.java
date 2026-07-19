package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.DomainTypes.EntryDirection;
import com.stockchain.exchange.common.DomainTypes.FundingAccountType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "funding_entry")
public class FundingEntry {
    @Id private String id;
    @Enumerated(EnumType.STRING) private FundingAccountType accountType;
    private String accountId;
    @Enumerated(EnumType.STRING) private EntryDirection direction;
    private BigDecimal amount;
    private String referenceType;
    private String referenceId;
    private Instant createdAt;

    protected FundingEntry() {}

    public FundingEntry(FundingAccountType accountType, String accountId, EntryDirection direction,
                        BigDecimal amount, String referenceType, String referenceId) {
        this.id = UUID.randomUUID().toString();
        this.accountType = accountType;
        this.accountId = accountId;
        this.direction = direction;
        this.amount = amount;
        this.referenceType = referenceType;
        this.referenceId = referenceId;
        this.createdAt = Instant.now();
    }
}
