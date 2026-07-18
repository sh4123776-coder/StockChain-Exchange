package com.stockchain.exchange.market;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.identity.Participant;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "instrument")
public class Instrument {
    @Id
    private String id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "issuer_id")
    private Participant issuer;
    private String symbol;
    private String name;
    private long issuedSupply;
    private long availablePrimarySupply;
    private long reservedPrimarySupply;
    private BigDecimal referencePrice;
    private String currency;
    private boolean active;
    private Instant createdAt;
    @Version
    private long version;

    protected Instrument() {}

    public Instrument(Participant issuer, String symbol, String name, long supply, BigDecimal price, String currency) {
        this.id = UUID.randomUUID().toString();
        this.issuer = issuer;
        this.symbol = symbol.toUpperCase();
        this.name = name;
        this.issuedSupply = supply;
        this.availablePrimarySupply = supply;
        this.referencePrice = price;
        this.currency = currency.toUpperCase();
        this.active = true;
        this.createdAt = Instant.now();
    }

    public void issue(long quantity) {
        issuedSupply = Math.addExact(issuedSupply, quantity);
        availablePrimarySupply = Math.addExact(availablePrimarySupply, quantity);
    }

    public void reduce(long quantity) {
        if (quantity > availablePrimarySupply - reservedPrimarySupply) {
            throw ApiException.conflict("SUPPLY_RESERVED", "La quantité est déjà vendue ou réservée.");
        }
        issuedSupply -= quantity;
        availablePrimarySupply -= quantity;
    }

    public void reservePrimary(long quantity) {
        if (quantity > availablePrimarySupply - reservedPrimarySupply) {
            throw ApiException.conflict("INSUFFICIENT_SUPPLY", "Le nombre d'actions disponibles est insuffisant.");
        }
        reservedPrimarySupply += quantity;
    }

    public void releasePrimary(long quantity) { reservedPrimarySupply -= quantity; }
    public void fillPrimary(long quantity) { reservedPrimarySupply -= quantity; availablePrimarySupply -= quantity; }
    public void changeReferencePrice(BigDecimal price) { this.referencePrice = price; }

    public String getId() { return id; }
    public Participant getIssuer() { return issuer; }
    public String getSymbol() { return symbol; }
    public String getName() { return name; }
    public long getIssuedSupply() { return issuedSupply; }
    public long getAvailablePrimarySupply() { return availablePrimarySupply; }
    public long getReservedPrimarySupply() { return reservedPrimarySupply; }
    public BigDecimal getReferencePrice() { return referencePrice; }
    public String getCurrency() { return currency; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
}

