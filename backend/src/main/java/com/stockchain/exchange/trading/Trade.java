package com.stockchain.exchange.trading;

import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.market.Instrument;
import com.stockchain.exchange.market.Offer;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "trade", uniqueConstraints = @UniqueConstraint(name = "uk_trade_buyer_idempotency", columnNames = {"buyer_id", "idempotency_key"}))
public class Trade {
    @Id
    private String id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "offer_id")
    private Offer offer;
    @ManyToOne(optional = false)
    @JoinColumn(name = "instrument_id")
    private Instrument instrument;
    @ManyToOne(optional = false)
    @JoinColumn(name = "buyer_id")
    private Participant buyer;
    @ManyToOne(optional = false)
    @JoinColumn(name = "seller_id")
    private Participant seller;
    private long quantity;
    private BigDecimal unitPrice;
    private BigDecimal totalAmount;
    private String currency;
    private String idempotencyKey;
    private String requestHash;
    private Instant occurredAt;

    protected Trade() {}

    public Trade(Offer offer, Participant buyer, long quantity, String idempotencyKey, String requestHash) {
        this.id = UUID.randomUUID().toString();
        this.offer = offer;
        this.instrument = offer.getInstrument();
        this.buyer = buyer;
        this.seller = offer.getSeller();
        this.quantity = quantity;
        this.unitPrice = offer.getUnitPrice();
        this.totalAmount = unitPrice.multiply(BigDecimal.valueOf(quantity));
        this.currency = instrument.getCurrency();
        this.idempotencyKey = idempotencyKey;
        this.requestHash = requestHash;
        this.occurredAt = Instant.now();
    }

    public String getId() { return id; }
    public Offer getOffer() { return offer; }
    public Instrument getInstrument() { return instrument; }
    public Participant getBuyer() { return buyer; }
    public Participant getSeller() { return seller; }
    public long getQuantity() { return quantity; }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public String getCurrency() { return currency; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public String getRequestHash() { return requestHash; }
    public Instant getOccurredAt() { return occurredAt; }
}

