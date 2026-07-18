package com.stockchain.exchange.market;

import com.stockchain.exchange.audit.AuditEvent;
import com.stockchain.exchange.audit.AuditEventRepository;
import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.OfferAudience;
import com.stockchain.exchange.common.DomainTypes.OfferStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.identity.ParticipantRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MarketService {
    private final ParticipantRepository participants;
    private final InstrumentRepository instruments;
    private final HoldingRepository holdings;
    private final OfferRepository offers;
    private final AuditEventRepository audit;
    private final String currency;

    public MarketService(ParticipantRepository participants, InstrumentRepository instruments, HoldingRepository holdings,
                         OfferRepository offers, AuditEventRepository audit, @Value("${stockchain.currency:TND}") String currency) {
        this.participants = participants; this.instruments = instruments; this.holdings = holdings; this.offers = offers; this.audit = audit; this.currency = currency;
    }

    @Transactional
    public InstrumentView createInstrument(String actorId, String symbol, String name, long supply, BigDecimal price) {
        Participant actor = active(actorId);
        if (actor.getType() != ParticipantType.COMPANY) throw ApiException.forbidden("COMPANY_REQUIRED", "Seule une société peut émettre des actions.");
        if (supply <= 0 || price.signum() <= 0) throw ApiException.badRequest("INSTRUMENT_VALUES_INVALID", "La quantité et le prix doivent être positifs.");
        if (instruments.existsBySymbolIgnoreCase(symbol)) throw ApiException.conflict("SYMBOL_EXISTS", "Ce symbole existe déjà.");
        Instrument instrument = instruments.save(new Instrument(actor, symbol, name, supply, price, currency));
        audit.save(new AuditEvent(actorId, "INSTRUMENT_CREATED", "INSTRUMENT", instrument.getId(), symbol));
        return view(instrument);
    }

    @Transactional
    public InstrumentView adjustSupply(String actorId, String instrumentId, long delta) {
        Instrument instrument = ownedInstrument(actorId, instrumentId);
        if (delta == 0) throw ApiException.badRequest("SUPPLY_DELTA_INVALID", "La variation ne peut pas être nulle.");
        if (delta > 0) instrument.issue(delta); else instrument.reduce(Math.abs(delta));
        audit.save(new AuditEvent(actorId, "SUPPLY_ADJUSTED", "INSTRUMENT", instrumentId, Long.toString(delta)));
        return view(instrument);
    }

    @Transactional
    public InstrumentView changePrice(String actorId, String instrumentId, BigDecimal price) {
        if (price.signum() <= 0) throw ApiException.badRequest("PRICE_INVALID", "Le prix doit être positif.");
        Instrument instrument = ownedInstrument(actorId, instrumentId);
        instrument.changeReferencePrice(price);
        audit.save(new AuditEvent(actorId, "REFERENCE_PRICE_CHANGED", "INSTRUMENT", instrumentId, price.toPlainString()));
        return view(instrument);
    }

    @Transactional
    public OfferView createOffer(String actorId, String instrumentId, long quantity, BigDecimal price) {
        if (quantity <= 0 || price.signum() <= 0) throw ApiException.badRequest("OFFER_VALUES_INVALID", "La quantité et le prix doivent être positifs.");
        Participant seller = active(actorId);
        Instrument instrument = instruments.findLocked(instrumentId).orElseThrow(() -> ApiException.notFound("INSTRUMENT_NOT_FOUND", "Instrument introuvable."));
        boolean primary = seller.getType() == ParticipantType.COMPANY;
        OfferAudience audience;
        if (primary) {
            if (!instrument.getIssuer().getId().equals(actorId)) throw ApiException.forbidden("ISSUER_REQUIRED", "Seule la société émettrice peut publier cette offre primaire.");
            instrument.reservePrimary(quantity);
            audience = OfferAudience.BANK_ONLY;
        } else {
            if (seller.getType() != ParticipantType.BANK && seller.getType() != ParticipantType.CLIENT) throw ApiException.forbidden("SELLER_ROLE_INVALID", "Ce rôle ne peut pas vendre des actions.");
            Holding holding = holdings.findLocked(actorId, instrumentId).orElseThrow(() -> ApiException.conflict("INSUFFICIENT_HOLDING", "Aucune position disponible pour cet instrument."));
            holding.reserve(quantity);
            audience = OfferAudience.BANK_OR_CLIENT;
        }
        Offer offer = offers.save(new Offer(instrument, seller, audience, price, quantity, primary));
        audit.save(new AuditEvent(actorId, "OFFER_CREATED", "OFFER", offer.getId(), quantity + "@" + price));
        return view(offer);
    }

    @Transactional
    public OfferView cancelOffer(String actorId, String offerId) {
        Offer offer = offers.findLocked(offerId).orElseThrow(() -> ApiException.notFound("OFFER_NOT_FOUND", "Offre introuvable."));
        if (!offer.getSeller().getId().equals(actorId)) throw ApiException.forbidden("OFFER_OWNER_REQUIRED", "Vous ne pouvez annuler que vos offres.");
        long remaining = offer.remainingQuantity();
        if (offer.isPrimaryOffer()) {
            Instrument instrument = instruments.findLocked(offer.getInstrument().getId()).orElseThrow();
            instrument.releasePrimary(remaining);
        } else {
            Holding holding = holdings.findLocked(actorId, offer.getInstrument().getId()).orElseThrow();
            holding.release(remaining);
        }
        offer.cancel();
        audit.save(new AuditEvent(actorId, "OFFER_CANCELLED", "OFFER", offerId, Long.toString(remaining)));
        return view(offer);
    }

    public List<OfferView> openOffers(ParticipantType viewerRole) {
        return offers.findAllByStatusInOrderByCreatedAtDesc(List.of(OfferStatus.OPEN, OfferStatus.PARTIALLY_FILLED)).stream()
            .filter(o -> viewerRole == ParticipantType.BANK || o.getAudience() != OfferAudience.BANK_ONLY)
            .map(this::view).toList();
    }

    public List<OfferView> ownOffers(String actorId) { return offers.findAllBySellerIdOrderByCreatedAtDesc(actorId).stream().map(this::view).toList(); }
    public List<InstrumentView> instruments() { return instruments.findAll().stream().map(this::view).toList(); }

    private Instrument ownedInstrument(String actorId, String id) {
        Participant actor = active(actorId);
        if (actor.getType() != ParticipantType.COMPANY) throw ApiException.forbidden("COMPANY_REQUIRED", "Seule une société peut modifier un instrument.");
        Instrument instrument = instruments.findLocked(id).orElseThrow(() -> ApiException.notFound("INSTRUMENT_NOT_FOUND", "Instrument introuvable."));
        if (!instrument.getIssuer().getId().equals(actorId)) throw ApiException.forbidden("ISSUER_REQUIRED", "Vous n'êtes pas l'émetteur de cet instrument.");
        return instrument;
    }

    private Participant active(String id) {
        Participant participant = participants.findById(id).orElseThrow(() -> ApiException.notFound("PARTICIPANT_NOT_FOUND", "Participant introuvable."));
        if (participant.getStatus() != ParticipantStatus.ACTIVE) throw ApiException.forbidden("PARTICIPANT_INACTIVE", "Ce participant n'est pas actif.");
        return participant;
    }

    private InstrumentView view(Instrument i) {
        return new InstrumentView(i.getId(), i.getIssuer().getId(), i.getIssuer().getDisplayName(), i.getSymbol(), i.getName(), i.getIssuedSupply(), i.getAvailablePrimarySupply(), i.getReservedPrimarySupply(), i.getReferencePrice(), i.getCurrency(), i.isActive());
    }

    private OfferView view(Offer o) {
        return new OfferView(o.getId(), view(o.getInstrument()), o.getSeller().getId(), o.getSeller().getDisplayName(), o.getSeller().getType(), o.getAudience(), o.getStatus(), o.getUnitPrice(), o.getOriginalQuantity(), o.getFilledQuantity(), o.remainingQuantity(), o.isPrimaryOffer(), o.getCreatedAt());
    }

    public record InstrumentView(String id, String issuerId, String issuerName, String symbol, String name, long issuedSupply,
                                 long availablePrimarySupply, long reservedPrimarySupply, BigDecimal referencePrice, String currency, boolean active) {}
    public record OfferView(String id, InstrumentView instrument, String sellerId, String sellerName, ParticipantType sellerType,
                            OfferAudience audience, OfferStatus status, BigDecimal unitPrice, long originalQuantity,
                            long filledQuantity, long remainingQuantity, boolean primaryOffer, Instant createdAt) {}
}

