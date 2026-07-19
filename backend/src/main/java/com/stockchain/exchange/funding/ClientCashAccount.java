package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.identity.Participant;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "client_cash_account")
public class ClientCashAccount {
    @Id private String id;
    @OneToOne(optional = false) @JoinColumn(name = "client_id", unique = true) private Participant client;
    @ManyToOne(optional = false) @JoinColumn(name = "bank_id") private Participant bank;
    private BigDecimal balance;
    private String currency;
    @Version private long version;

    protected ClientCashAccount() {}

    public ClientCashAccount(Participant client, Participant bank, String currency) {
        this.id = UUID.randomUUID().toString();
        this.client = client;
        this.bank = bank;
        this.currency = currency;
        this.balance = BigDecimal.ZERO;
    }

    public void debit(BigDecimal amount) {
        if (balance.compareTo(amount) < 0) throw ApiException.conflict("INSUFFICIENT_CLIENT_FUNDS", "Le solde disponible du client est insuffisant.");
        balance = balance.subtract(amount);
    }

    public void credit(BigDecimal amount) { balance = balance.add(amount); }
    public void changeBank(Participant targetBank) { bank = targetBank; }
    public String getId() { return id; }
    public Participant getClient() { return client; }
    public Participant getBank() { return bank; }
    public BigDecimal getBalance() { return balance; }
    public String getCurrency() { return currency; }
}
