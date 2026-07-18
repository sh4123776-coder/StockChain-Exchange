package com.stockchain.exchange;

import static org.assertj.core.api.Assertions.assertThat;

import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.identity.ParticipantRepository;
import com.stockchain.exchange.market.HoldingRepository;
import com.stockchain.exchange.market.MarketService;
import com.stockchain.exchange.market.OfferRepository;
import com.stockchain.exchange.trading.CashAccount;
import com.stockchain.exchange.trading.CashAccountRepository;
import com.stockchain.exchange.trading.TradeRepository;
import com.stockchain.exchange.trading.TradingService;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:stockchain-concurrency;MODE=Oracle;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "stockchain.demo.seed=false",
    "stockchain.outbox.poll-ms=600000"
})
class TradingConcurrencyIntegrationTests {
    @Autowired ParticipantRepository participants;
    @Autowired CashAccountRepository cashAccounts;
    @Autowired OfferRepository offers;
    @Autowired HoldingRepository holdings;
    @Autowired TradeRepository trades;
    @Autowired MarketService market;
    @Autowired TradingService trading;

    @Test
    void twoBuyersCannotAcquireTheSameFinalShare() throws Exception {
        Participant company = participant(ParticipantType.COMPANY, "Société émettrice");
        Participant firstBank = participant(ParticipantType.BANK, "Banque A");
        Participant secondBank = participant(ParticipantType.BANK, "Banque B");
        account(company, BigDecimal.ZERO);
        account(firstBank, BigDecimal.valueOf(20));
        account(secondBank, BigDecimal.valueOf(20));

        String symbol = "C" + UUID.randomUUID().toString().substring(0, 7);
        String instrumentId = market.createInstrument(company.getId(), symbol, "Action concurrente", 1, BigDecimal.TEN).id();
        String offerId = market.createOffer(company.getId(), instrumentId, 1, BigDecimal.TEN).id();
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            List<Callable<Boolean>> attempts = List.of(
                () -> executeAfter(start, firstBank.getId(), offerId, "buyer-a"),
                () -> executeAfter(start, secondBank.getId(), offerId, "buyer-b")
            );
            List<Future<Boolean>> results = attempts.stream().map(executor::submit).toList();
            start.countDown();
            long successes = 0;
            for (Future<Boolean> result : results) if (result.get()) successes++;

            assertThat(successes).isEqualTo(1);
            assertThat(trades.count()).isEqualTo(1);
            assertThat(offers.findById(offerId).orElseThrow().remainingQuantity()).isZero();
            long allocated = holdings.findAllByOwnerId(firstBank.getId()).stream().mapToLong(h -> h.getQuantity()).sum()
                + holdings.findAllByOwnerId(secondBank.getId()).stream().mapToLong(h -> h.getQuantity()).sum();
            assertThat(allocated).isEqualTo(1);
            BigDecimal buyerCash = cashAccounts.findByOwnerId(firstBank.getId()).orElseThrow().getBalance()
                .add(cashAccounts.findByOwnerId(secondBank.getId()).orElseThrow().getBalance());
            assertThat(buyerCash).isEqualByComparingTo("30.0000");
            assertThat(cashAccounts.findByOwnerId(company.getId()).orElseThrow().getBalance()).isEqualByComparingTo("10.0000");
        } finally {
            executor.shutdownNow();
        }
    }

    private boolean executeAfter(CountDownLatch start, String buyerId, String offerId, String key) throws InterruptedException {
        start.await();
        try {
            trading.execute(buyerId, offerId, 1, key);
            return true;
        } catch (RuntimeException expectedConflict) {
            return false;
        }
    }

    private Participant participant(ParticipantType type, String name) {
        return participants.save(new Participant(type, name, null, ParticipantStatus.ACTIVE));
    }

    private void account(Participant participant, BigDecimal balance) {
        CashAccount account = new CashAccount(participant, "TND");
        if (balance.signum() > 0) account.credit(balance);
        cashAccounts.save(account);
    }
}
