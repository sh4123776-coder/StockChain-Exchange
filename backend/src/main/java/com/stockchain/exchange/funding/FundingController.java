package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.DomainTypes.FundingRequestType;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.CurrentActor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class FundingController {
    private final FundingService service;
    private final CurrentActor current;

    public FundingController(FundingService service, CurrentActor current) {
        this.service = service;
        this.current = current;
    }

    @GetMapping("/funding/me")
    FundingService.ClientFundingView overview() {
        var actor = current.get();
        actor.require(ParticipantType.CLIENT);
        return service.overview(actor.participantId());
    }

    @PostMapping("/funding/requests")
    FundingService.FundingRequestView create(@Valid @RequestBody CreateFundingRequest request) {
        var actor = current.get();
        actor.require(ParticipantType.CLIENT);
        return service.createRequest(actor.participantId(), request.type(), request.amount());
    }

    @PostMapping("/funding/requests/{id}/cancel")
    FundingService.FundingRequestView cancel(@PathVariable String id) {
        var actor = current.get();
        actor.require(ParticipantType.CLIENT);
        return service.cancelRequest(actor.participantId(), id);
    }

    @GetMapping("/bank/funding-summary")
    FundingService.BankFundingView bankOverview() {
        var actor = current.get();
        actor.require(ParticipantType.BANK);
        return service.bankOverview(actor.participantId());
    }

    @GetMapping("/bank/funding-requests")
    List<FundingService.FundingRequestView> bankRequests() {
        var actor = current.get();
        actor.require(ParticipantType.BANK);
        return service.bankRequests(actor.participantId());
    }

    @PostMapping("/bank/funding-requests/{id}/approve")
    FundingService.FundingRequestView approve(@PathVariable String id) {
        var actor = current.get();
        actor.require(ParticipantType.BANK);
        return service.approveRequest(actor.participantId(), id);
    }

    @PostMapping("/bank/funding-requests/{id}/reject")
    FundingService.FundingRequestView reject(@PathVariable String id, @Valid @RequestBody RejectRequest request) {
        var actor = current.get();
        actor.require(ParticipantType.BANK);
        return service.rejectRequest(actor.participantId(), id, request.reason());
    }

    @PostMapping("/bank-change-requests")
    FundingService.BankChangeView createBankChange(@Valid @RequestBody CreateBankChangeRequest request) {
        var actor = current.get();
        actor.require(ParticipantType.CLIENT);
        return service.createBankChange(actor.participantId(), request.targetBankId());
    }

    @GetMapping("/bank-change-requests")
    List<FundingService.BankChangeView> bankChanges() {
        var actor = current.get();
        actor.require(ParticipantType.CLIENT, ParticipantType.BANK);
        return service.bankChanges(actor.participantId(), actor.role());
    }

    @PostMapping("/bank-change-requests/{id}/approve")
    FundingService.BankChangeView approveBankChange(@PathVariable String id) {
        var actor = current.get();
        actor.require(ParticipantType.BANK);
        return service.approveBankChange(actor.participantId(), id);
    }

    @PostMapping("/bank-change-requests/{id}/reject")
    FundingService.BankChangeView rejectBankChange(@PathVariable String id, @Valid @RequestBody RejectRequest request) {
        var actor = current.get();
        actor.require(ParticipantType.BANK);
        return service.rejectBankChange(actor.participantId(), id, request.reason());
    }

    @PostMapping("/bank-change-requests/{id}/cancel")
    FundingService.BankChangeView cancelBankChange(@PathVariable String id) {
        var actor = current.get();
        actor.require(ParticipantType.CLIENT);
        return service.cancelBankChange(actor.participantId(), id);
    }

    record CreateFundingRequest(@NotNull FundingRequestType type, @NotNull @DecimalMin("0.0001") BigDecimal amount) {}
    record RejectRequest(@NotBlank @Size(max = 500) String reason) {}
    record CreateBankChangeRequest(@NotBlank String targetBankId) {}
}
