package com.stockchain.exchange.ledger;

import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.CurrentActor;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class LedgerController {
    private final OutboxService service;
    private final CurrentActor current;
    public LedgerController(OutboxService service, CurrentActor current) { this.service = service; this.current = current; }

    @GetMapping("/ledger/trades/{tradeId}/verify")
    OutboxService.VerificationView verify(@PathVariable String tradeId) { current.get(); return service.verify(tradeId); }

    @GetMapping("/admin/outbox")
    List<OutboxService.OutboxView> outbox() { current.get().require(ParticipantType.ADMIN); return service.list(); }

    @PostMapping("/admin/outbox/{id}/retry")
    OutboxService.OutboxView retry(@PathVariable String id) { current.get().require(ParticipantType.ADMIN); return service.retry(id); }
}
