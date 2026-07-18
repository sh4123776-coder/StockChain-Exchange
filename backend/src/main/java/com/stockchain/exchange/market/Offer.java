package com.stockchain.exchange.market;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.OfferAudience;
import com.stockchain.exchange.common.DomainTypes.OfferStatus;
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
@Table(name = "offer")
public class Offer {
    @Id
    private String id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "instrument_id")
    private Instrument instrument;
    @ManyToOne(optional = false)
    @JoinColumn(name = "seller_id")
    private Participant seller;
    @Enumerated(EnumType.STRING)
    private OfferAudience audience;
    @Enumerated(EnumType.STRING)
    private OfferStatus status;
    private BigDecimal unitPrice;
    private long originalQuantity;
    private long filledQuantity;
    private boolean primaryOffer;
    private Instant createdAt;
    @Version
    private long version;

    protected Offer() {}

    public Offer(Instrument instrument, Participant seller, OfferAudience audience, BigDecimal unitPrice, long quantity, boolean primaryOffer) {
        this.id = UUID.randomUUID().toString();
        this.instrument = instrument;
        this.seller = seller;
        this.audience = audience;
        this.status = OfferStatus.OPEN;
        this.unitPrice = unitPrice;
        this.originalQuantity = quantity;
        this.primaryOffer = primaryOffer;
        this.createdAt = Instant.now();
    }

    public long remainingQuantity() { return originalQuantity - filledQuantity; }

    public void fill(long quantity) {
        if (status != OfferStatus.OPEN && status != OfferStatus.PARTIALLY_FILLED) throw ApiException.conflict("OFFER_CLOSED", "Cette offre n'est plus ouverte.");
        if (quantity > remainingQuantity()) throw ApiException.conflict("OFFER_QUANTITY_EXCEEDED", "La quantité demandée dépasse le solde de l'offre.");
        filledQuantity += quantity;
        status = remainingQuantity() == 0 ? OfferStatus.FILLED : OfferStatus.PARTIALLY_FILLED;
    }

    public void cancel() {
        if (status != OfferStatus.OPEN && status != OfferStatus.PARTIALLY_FILLED) throw ApiException.conflict("OFFER_CLOSED", "Cette offre n'est plus ouverte.");
        status = OfferStatus.CANCELLED;
    }

    public String getId() { return id; }
    public Instrument getInstrument() { return instrument; }
    public Participant getSeller() { return seller; }
    public OfferAudience getAudience() { return audience; }
    public OfferStatus getStatus() { return status; }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public long getOriginalQuantity() { return originalQuantity; }
    public long getFilledQuantity() { return filledQuantity; }
    public boolean isPrimaryOffer() { return primaryOffer; }
    public Instant getCreatedAt() { return createdAt; }
}
