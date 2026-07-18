package com.stockchain.exchange.market;

import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.CurrentActor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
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
@RequestMapping("/api/v1")
public class MarketController {
    private final MarketService service;
    private final CurrentActor current;
    public MarketController(MarketService service, CurrentActor current) { this.service = service; this.current = current; }

    @GetMapping("/instruments")
    List<MarketService.InstrumentView> instruments() { return service.instruments(); }

    @PostMapping("/company/instruments")
    MarketService.InstrumentView createInstrument(@Valid @RequestBody InstrumentRequest request) {
        var actor = current.get(); actor.require(ParticipantType.COMPANY);
        return service.createInstrument(actor.participantId(), request.symbol(), request.name(), request.initialSupply(), request.referencePrice());
    }

    @PatchMapping("/company/instruments/{id}/supply")
    MarketService.InstrumentView supply(@PathVariable String id, @Valid @RequestBody SupplyRequest request) {
        var actor = current.get(); actor.require(ParticipantType.COMPANY);
        return service.adjustSupply(actor.participantId(), id, request.delta());
    }

    @PatchMapping("/company/instruments/{id}/price")
    MarketService.InstrumentView price(@PathVariable String id, @Valid @RequestBody PriceRequest request) {
        var actor = current.get(); actor.require(ParticipantType.COMPANY);
        return service.changePrice(actor.participantId(), id, request.price());
    }

    @GetMapping("/offers")
    List<MarketService.OfferView> offers() { var actor = current.get(); return service.openOffers(actor.role()); }

    @GetMapping("/offers/mine")
    List<MarketService.OfferView> ownOffers() { return service.ownOffers(current.get().participantId()); }

    @PostMapping("/offers")
    MarketService.OfferView createOffer(@Valid @RequestBody OfferRequest request) {
        var actor = current.get(); actor.require(ParticipantType.COMPANY, ParticipantType.BANK, ParticipantType.CLIENT);
        return service.createOffer(actor.participantId(), request.instrumentId(), request.quantity(), request.unitPrice());
    }

    @PostMapping("/offers/{id}/cancel")
    MarketService.OfferView cancel(@PathVariable String id) { return service.cancelOffer(current.get().participantId(), id); }

    record InstrumentRequest(@NotBlank @Pattern(regexp = "[A-Za-z0-9.-]{2,12}") String symbol, @NotBlank @Size(max = 120) String name,
                             @Positive long initialSupply, @NotNull @DecimalMin("0.0001") BigDecimal referencePrice) {}
    record SupplyRequest(long delta) {}
    record PriceRequest(@NotNull @DecimalMin("0.0001") BigDecimal price) {}
    record OfferRequest(@NotBlank String instrumentId, @Positive long quantity, @NotNull @DecimalMin("0.0001") BigDecimal unitPrice) {}
}
