package com.stockchain.exchange.trading;

import com.stockchain.exchange.identity.CurrentActor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class TradingController {
    private final TradingService service;
    private final CurrentActor current;
    public TradingController(TradingService service, CurrentActor current) { this.service = service; this.current = current; }

    @PostMapping("/offers/{offerId}/executions")
    TradingService.TradeView execute(@PathVariable String offerId, @RequestHeader("Idempotency-Key") String idempotencyKey,
                                     @Valid @RequestBody ExecutionRequest request) {
        return service.execute(current.get().participantId(), offerId, request.quantity(), idempotencyKey);
    }

    @GetMapping("/trades")
    List<TradingService.TradeView> trades() { var actor = current.get(); return service.history(actor.participantId(), actor.role()); }

    @GetMapping("/trades/{id}")
    TradingService.TradeView trade(@PathVariable String id) { var actor = current.get(); return service.get(actor.participantId(), actor.role(), id); }

    @GetMapping("/portfolio")
    TradingService.PortfolioView portfolio() { return service.portfolio(current.get().participantId()); }

    record ExecutionRequest(@Positive long quantity) {}
}
