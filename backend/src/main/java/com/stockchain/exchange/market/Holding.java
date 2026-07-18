package com.stockchain.exchange.market;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.identity.Participant;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

@Entity
@Table(name = "holding", uniqueConstraints = @UniqueConstraint(name = "uk_holding_owner_instrument", columnNames = {"owner_id", "instrument_id"}))
public class Holding {
    @Id
    private String id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "owner_id")
    private Participant owner;
    @ManyToOne(optional = false)
    @JoinColumn(name = "instrument_id")
    private Instrument instrument;
    private long quantity;
    private long reservedQuantity;
    private BigDecimal averageCost;
    private BigDecimal realizedProfit;
    @Version
    private long version;

    protected Holding() {}

    public Holding(Participant owner, Instrument instrument) {
        this.id = UUID.randomUUID().toString();
        this.owner = owner;
        this.instrument = instrument;
        this.averageCost = BigDecimal.ZERO;
        this.realizedProfit = BigDecimal.ZERO;
    }

    public void reserve(long amount) {
        if (amount > quantity - reservedQuantity) throw ApiException.conflict("INSUFFICIENT_HOLDING", "Le portefeuille ne contient pas assez d'actions libres.");
        reservedQuantity += amount;
    }

    public void release(long amount) { reservedQuantity -= amount; }

    public void buy(long amount, BigDecimal price) {
        BigDecimal oldValue = averageCost.multiply(BigDecimal.valueOf(quantity));
        long newQuantity = Math.addExact(quantity, amount);
        averageCost = oldValue.add(price.multiply(BigDecimal.valueOf(amount)))
            .divide(BigDecimal.valueOf(newQuantity), 4, RoundingMode.HALF_UP);
        quantity = newQuantity;
    }

    public BigDecimal sellReserved(long amount, BigDecimal price) {
        if (amount > reservedQuantity || amount > quantity) throw ApiException.conflict("INSUFFICIENT_HOLDING", "La position réservée est insuffisante.");
        BigDecimal profit = price.subtract(averageCost).multiply(BigDecimal.valueOf(amount));
        quantity -= amount;
        reservedQuantity -= amount;
        realizedProfit = realizedProfit.add(profit);
        if (quantity == 0) averageCost = BigDecimal.ZERO;
        return profit;
    }

    public String getId() { return id; }
    public Participant getOwner() { return owner; }
    public Instrument getInstrument() { return instrument; }
    public long getQuantity() { return quantity; }
    public long getReservedQuantity() { return reservedQuantity; }
    public BigDecimal getAverageCost() { return averageCost; }
    public BigDecimal getRealizedProfit() { return realizedProfit; }
}

