package com.stockchain.exchange.funding;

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
@Table(name = "bank_client_money_account")
public class BankClientMoneyAccount {
    @Id private String id;
    @OneToOne(optional = false) @JoinColumn(name = "bank_id", unique = true) private Participant bank;
    private BigDecimal balance;
    private String currency;
    @Version private long version;

    protected BankClientMoneyAccount() {}

    public BankClientMoneyAccount(Participant bank, String currency) {
        this.id = UUID.randomUUID().toString();
        this.bank = bank;
        this.currency = currency;
        this.balance = BigDecimal.ZERO;
    }

    public void debit(BigDecimal amount) {
        if (balance.compareTo(amount) < 0) throw ApiException.conflict("CLIENT_MONEY_INSUFFICIENT", "Les fonds clients cantonnés sont insuffisants.");
        balance = balance.subtract(amount);
    }

    public void credit(BigDecimal amount) { balance = balance.add(amount); }
    public String getId() { return id; }
    public Participant getBank() { return bank; }
    public BigDecimal getBalance() { return balance; }
    public String getCurrency() { return currency; }
}
