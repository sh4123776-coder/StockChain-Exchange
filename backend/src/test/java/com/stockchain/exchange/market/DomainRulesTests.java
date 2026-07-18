package com.stockchain.exchange.market;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class DomainRulesTests {
    private final Participant company = new Participant(ParticipantType.COMPANY, "Société émettrice", "I-1", ParticipantStatus.ACTIVE);
    private final Participant bank = new Participant(ParticipantType.BANK, "Bank", "B-1", ParticipantStatus.ACTIVE);
    private final Instrument instrument = new Instrument(company, "SCX", "StockChain", 1000, new BigDecimal("10"), "TND");

    @Test
    void weightedAverageAndProfitAreCalculatedWithoutFloatingPoint() {
        Holding holding = new Holding(bank, instrument);
        holding.buy(100, new BigDecimal("10"));
        holding.buy(100, new BigDecimal("12"));
        holding.reserve(50);
        BigDecimal profit = holding.sellReserved(50, new BigDecimal("15"));
        assertThat(holding.getQuantity()).isEqualTo(150);
        assertThat(holding.getAverageCost()).isEqualByComparingTo("11.0000");
        assertThat(profit).isEqualByComparingTo("200.0000");
    }

    @Test
    void reservedPrimarySupplyCannotBeReduced() {
        instrument.reservePrimary(900);
        assertThatThrownBy(() -> instrument.reduce(101)).isInstanceOf(ApiException.class);
        instrument.reduce(100);
        assertThat(instrument.getIssuedSupply()).isEqualTo(900);
    }
}
