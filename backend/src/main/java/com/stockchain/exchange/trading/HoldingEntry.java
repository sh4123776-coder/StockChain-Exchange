package com.stockchain.exchange.trading;

import com.stockchain.exchange.common.DomainTypes.HoldingEntryType;
import com.stockchain.exchange.market.Holding;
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
@Table(name = "holding_entry")
public class HoldingEntry {
    @Id
    private String id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "holding_id")
    private Holding holding;
    @Enumerated(EnumType.STRING)
    private HoldingEntryType type;
    private long quantity;
    private BigDecimal unitPrice;
    private String referenceId;
    private Instant createdAt;

    protected HoldingEntry() {}

    public HoldingEntry(Holding holding, HoldingEntryType type, long quantity, BigDecimal unitPrice, String referenceId) {
        this.id = UUID.randomUUID().toString();
        this.holding = holding;
        this.type = type;
        this.quantity = quantity;
        this.unitPrice = unitPrice;
        this.referenceId = referenceId;
        this.createdAt = Instant.now();
    }
}

