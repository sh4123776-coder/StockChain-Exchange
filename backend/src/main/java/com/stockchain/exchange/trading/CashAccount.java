package com.stockchain.exchange.trading;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.identity.Participant;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "cash_account")
public class CashAccount {
    @Id
    private String id;
    @OneToOne(optional = false)
    @JoinColumn(name = "owner_id", unique = true)
    private Participant owner;
    private BigDecimal balance;
    private String currency;
    @Version
    private long version;

    protected CashAccount() {}

    public CashAccount(Participant owner, String currency) {
        this.id = UUID.randomUUID().toString();
        this.owner = owner;
        this.currency = currency;
        this.balance = BigDecimal.ZERO;
    }

    public void debit(BigDecimal amount) {
        if (balance.compareTo(amount) < 0) throw ApiException.conflict("INSUFFICIENT_FUNDS", "Le solde est insuffisant.");
        balance = balance.subtract(amount);
    }

    public void credit(BigDecimal amount) { balance = balance.add(amount); }
    public String getId() { return id; }
    public Participant getOwner() { return owner; }
    public BigDecimal getBalance() { return balance; }
    public String getCurrency() { return currency; }
}

