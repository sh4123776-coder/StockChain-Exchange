package com.stockchain.exchange.trading;

import com.stockchain.exchange.common.DomainTypes.EntryDirection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "cash_entry")
public class CashEntry {
    @Id
    private String id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "account_id")
    private CashAccount account;
    @Enumerated(EnumType.STRING)
    private EntryDirection direction;
    private BigDecimal amount;
    private String referenceType;
    private String referenceId;
    private Instant createdAt;

    protected CashEntry() {}

    public CashEntry(CashAccount account, EntryDirection direction, BigDecimal amount, String referenceType, String referenceId) {
        this.id = UUID.randomUUID().toString();
        this.account = account;
        this.direction = direction;
        this.amount = amount;
        this.referenceType = referenceType;
        this.referenceId = referenceId;
        this.createdAt = Instant.now();
    }
}

