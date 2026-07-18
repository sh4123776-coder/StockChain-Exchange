package com.stockchain.exchange.admin;

import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.identity.ParticipantRepository;
import com.stockchain.exchange.identity.UserAccount;
import com.stockchain.exchange.identity.UserAccountRepository;
import com.stockchain.exchange.trading.CashAccount;
import com.stockchain.exchange.trading.CashAccountRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DemoDataInitializer implements ApplicationRunner {
    private final ParticipantRepository participants;
    private final UserAccountRepository users;
    private final CashAccountRepository accounts;
    private final PasswordEncoder passwords;
    private final boolean enabled;
    private final String email;
    private final String password;
    private final String currency;

    public DemoDataInitializer(ParticipantRepository participants, UserAccountRepository users, CashAccountRepository accounts,
                               PasswordEncoder passwords, @Value("${stockchain.demo.seed:true}") boolean enabled,
                               @Value("${stockchain.demo.admin-email:admin@stockchain.tn}") String email,
                               @Value("${stockchain.demo.admin-password:Admin12345!}") String password,
                               @Value("${stockchain.currency:TND}") String currency) {
        this.participants = participants; this.users = users; this.accounts = accounts; this.passwords = passwords;
        this.enabled = enabled; this.email = email; this.password = password; this.currency = currency;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled || users.existsByEmailIgnoreCase(email)) return;
        Participant admin = participants.save(new Participant(ParticipantType.ADMIN, "Administration StockChain", "ADMIN", ParticipantStatus.ACTIVE));
        users.save(new UserAccount(admin, email, passwords.encode(password), true));
        accounts.save(new CashAccount(admin, currency));
    }
}
