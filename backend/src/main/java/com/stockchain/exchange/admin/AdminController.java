package com.stockchain.exchange.admin;

import com.stockchain.exchange.audit.AuditEvent;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.CurrentActor;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.trading.CashAccount;
import com.stockchain.exchange.funding.SettlementAccount;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final AdminService service;
    private final CurrentActor current;

    public AdminController(AdminService service, CurrentActor current) { this.service = service; this.current = current; }

    @GetMapping("/participants")
    List<Participant> participants() { current.get().require(ParticipantType.ADMIN); return service.listParticipants(); }

    @PostMapping("/organizations")
    Participant create(@Valid @RequestBody CreateOrganization request) {
        var actor = current.get(); actor.require(ParticipantType.ADMIN);
        return service.createOrganization(actor.participantId(), request.type(), request.name(), request.registrationCode(), request.email(), request.temporaryPassword());
    }

    @PatchMapping("/participants/{id}/status")
    Participant status(@PathVariable String id, @Valid @RequestBody StatusRequest request) {
        var actor = current.get(); actor.require(ParticipantType.ADMIN);
        return service.changeStatus(actor.participantId(), id, request.status());
    }

    @PostMapping("/participants/{id}/funding")
    CashAccount fund(@PathVariable String id, @Valid @RequestBody FundingRequest request) {
        var actor = current.get(); actor.require(ParticipantType.ADMIN);
        return service.fund(actor.participantId(), id, request.amount());
    }

    @PostMapping("/banks/{id}/settlement-funding")
    SettlementAccount fundSettlement(@PathVariable String id, @Valid @RequestBody FundingRequest request) {
        var actor = current.get(); actor.require(ParticipantType.ADMIN);
        return service.fundSettlement(actor.participantId(), id, request.amount());
    }

    @GetMapping("/audit")
    List<AuditEvent> audit() { current.get().require(ParticipantType.ADMIN); return service.audit(); }

    record CreateOrganization(@NotNull ParticipantType type, @NotBlank @Size(max = 120) String name,
                              @NotBlank @Size(max = 80) String registrationCode, @Email @NotBlank String email,
                              @Size(min = 10, max = 100) String temporaryPassword) {}
    record StatusRequest(@NotNull ParticipantStatus status) {}
    record FundingRequest(@NotNull @DecimalMin("0.0001") BigDecimal amount) {}
}
