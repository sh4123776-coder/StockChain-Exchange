package com.stockchain.exchange.trading;

import tools.jackson.databind.ObjectMapper;
import com.stockchain.exchange.audit.AuditEvent;
import com.stockchain.exchange.audit.AuditEventRepository;
import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.EntryDirection;
import com.stockchain.exchange.common.DomainTypes.HoldingEntryType;
import com.stockchain.exchange.common.DomainTypes.LedgerStatus;
import com.stockchain.exchange.common.DomainTypes.OfferAudience;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.identity.ParticipantRepository;
import com.stockchain.exchange.funding.BankClientMoneyAccount;
import com.stockchain.exchange.funding.BankClientMoneyAccountRepository;
import com.stockchain.exchange.funding.ClientCashAccount;
import com.stockchain.exchange.funding.ClientCashAccountRepository;
import com.stockchain.exchange.funding.FundingEntry;
import com.stockchain.exchange.funding.FundingEntryRepository;
import com.stockchain.exchange.common.DomainTypes.FundingAccountType;
import com.stockchain.exchange.ledger.BlockchainAnchor;
import com.stockchain.exchange.ledger.BlockchainAnchorRepository;
import com.stockchain.exchange.ledger.OutboxEvent;
import com.stockchain.exchange.ledger.OutboxEventRepository;
import com.stockchain.exchange.market.Holding;
import com.stockchain.exchange.market.HoldingRepository;
import com.stockchain.exchange.market.Instrument;
import com.stockchain.exchange.market.InstrumentRepository;
import com.stockchain.exchange.market.Offer;
import com.stockchain.exchange.market.OfferRepository;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.MessageDigest;
import java.security.Signature;
import java.time.Instant;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TradingService {
    private final ParticipantRepository participants;
    private final OfferRepository offers;
    private final InstrumentRepository instruments;
    private final HoldingRepository holdings;
    private final CashAccountRepository accounts;
    private final CashEntryRepository cashEntries;
    private final ClientCashAccountRepository clientAccounts;
    private final BankClientMoneyAccountRepository clientMoneyAccounts;
    private final FundingEntryRepository fundingEntries;
    private final HoldingEntryRepository holdingEntries;
    private final TradeRepository trades;
    private final OutboxEventRepository outbox;
    private final BlockchainAnchorRepository anchors;
    private final AuditEventRepository audit;
    private final ObjectMapper mapper;
    private final KeyPair signingKey;

    public TradingService(ParticipantRepository participants, OfferRepository offers, InstrumentRepository instruments,
                          HoldingRepository holdings, CashAccountRepository accounts, CashEntryRepository cashEntries,
                          ClientCashAccountRepository clientAccounts,
                          BankClientMoneyAccountRepository clientMoneyAccounts, FundingEntryRepository fundingEntries,
                          HoldingEntryRepository holdingEntries, TradeRepository trades, OutboxEventRepository outbox,
                          BlockchainAnchorRepository anchors, AuditEventRepository audit, ObjectMapper mapper, KeyPair signingKey) {
        this.participants = participants; this.offers = offers; this.instruments = instruments; this.holdings = holdings;
        this.accounts = accounts; this.cashEntries = cashEntries; this.holdingEntries = holdingEntries; this.trades = trades;
        this.clientAccounts = clientAccounts; this.clientMoneyAccounts = clientMoneyAccounts; this.fundingEntries = fundingEntries;
        this.outbox = outbox; this.anchors = anchors; this.audit = audit; this.mapper = mapper; this.signingKey = signingKey;
    }

    @Transactional
    public TradeView execute(String buyerId, String offerId, long quantity, String idempotencyKey) {
        if (quantity <= 0) throw ApiException.badRequest("QUANTITY_INVALID", "La quantité doit être strictement positive.");
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 100) throw ApiException.badRequest("IDEMPOTENCY_KEY_REQUIRED", "Un Idempotency-Key valide est obligatoire.");
        String requestHash = sha256(offerId + ":" + quantity);
        Optional<Trade> previous = trades.findByBuyerIdAndIdempotencyKey(buyerId, idempotencyKey);
        if (previous.isPresent()) {
            if (!previous.get().getRequestHash().equals(requestHash)) throw ApiException.conflict("IDEMPOTENCY_KEY_REUSED", "Cette clé a déjà été utilisée pour une autre demande.");
            return view(previous.get());
        }

        Participant buyer = participants.findById(buyerId).orElseThrow(() -> ApiException.notFound("BUYER_NOT_FOUND", "Acheteur introuvable."));
        if (buyer.getStatus() != ParticipantStatus.ACTIVE) throw ApiException.forbidden("BUYER_INACTIVE", "Le compte acheteur n'est pas actif.");
        Offer offer = offers.findLocked(offerId).orElseThrow(() -> ApiException.notFound("OFFER_NOT_FOUND", "Offre introuvable."));
        if (offer.getSeller().getId().equals(buyerId)) throw ApiException.conflict("SELF_TRADE_FORBIDDEN", "Un participant ne peut pas acheter sa propre offre.");
        if (offer.getAudience() == OfferAudience.BANK_ONLY && buyer.getType() != ParticipantType.BANK) throw ApiException.forbidden("BANK_ONLY_OFFER", "Cette offre est réservée aux banques.");
        if (buyer.getType() != ParticipantType.BANK && buyer.getType() != ParticipantType.CLIENT) throw ApiException.forbidden("BUYER_ROLE_INVALID", "Ce rôle ne peut pas acheter d'actions.");
        if (quantity > offer.remainingQuantity()) throw ApiException.conflict("OFFER_QUANTITY_EXCEEDED", "La quantité demandée dépasse le solde disponible.");

        String sellerId = offer.getSeller().getId();
        String firstOwnerId = buyerId.compareTo(sellerId) < 0 ? buyerId : sellerId;
        String secondOwnerId = firstOwnerId.equals(buyerId) ? sellerId : buyerId;
        Participant seller = offer.getSeller();
        TransactionCash firstAccount = lockedCash(firstOwnerId.equals(buyerId) ? buyer : seller);
        TransactionCash secondAccount = lockedCash(secondOwnerId.equals(buyerId) ? buyer : seller);
        TransactionCash buyerCash = firstOwnerId.equals(buyerId) ? firstAccount : secondAccount;
        TransactionCash sellerCash = firstOwnerId.equals(sellerId) ? firstAccount : secondAccount;
        BigDecimal total = offer.getUnitPrice().multiply(BigDecimal.valueOf(quantity));
        buyerCash.debit(total);
        sellerCash.credit(total);

        Instrument instrument = instruments.findLocked(offer.getInstrument().getId()).orElseThrow();
        Holding buyerHolding = holdings.findLocked(buyerId, instrument.getId()).orElseGet(() -> holdings.save(new Holding(buyer, instrument)));
        if (offer.isPrimaryOffer()) {
            instrument.fillPrimary(quantity);
        } else {
            Holding sellerHolding = holdings.findLocked(offer.getSeller().getId(), instrument.getId()).orElseThrow(() -> ApiException.conflict("SELLER_HOLDING_MISSING", "La position vendeur est introuvable."));
            sellerHolding.sellReserved(quantity, offer.getUnitPrice());
            holdingEntries.save(new HoldingEntry(sellerHolding, HoldingEntryType.SELL, -quantity, offer.getUnitPrice(), offerId));
        }
        buyerHolding.buy(quantity, offer.getUnitPrice());
        offer.fill(quantity);

        Trade trade = trades.save(new Trade(offer, buyer, quantity, idempotencyKey, requestHash));
        applyClientMoneyMovement(buyerCash, sellerCash, total, trade.getId());
        recordCashEntry(buyerCash, EntryDirection.DEBIT, total, "TRADE", trade.getId());
        recordCashEntry(sellerCash, EntryDirection.CREDIT, total, "TRADE", trade.getId());
        holdingEntries.save(new HoldingEntry(buyerHolding, HoldingEntryType.BUY, quantity, offer.getUnitPrice(), trade.getId()));

        CanonicalProof unsigned = new CanonicalProof(trade.getId(), trade.getOccurredAt(), instrument.getId(), reference(buyer), reference(offer.getSeller()),
            quantity, offer.getUnitPrice(), instrument.getCurrency(), "", "");
        String oraclePayloadHash = sha256(json(unsigned));
        CanonicalProof proof = new CanonicalProof(trade.getId(), trade.getOccurredAt(), instrument.getId(), reference(buyer), reference(offer.getSeller()),
            quantity, offer.getUnitPrice(), instrument.getCurrency(), oraclePayloadHash, sign(oraclePayloadHash));
        String payload = json(proof);
        outbox.save(new OutboxEvent(trade.getId(), payload, sha256(payload)));
        audit.save(new AuditEvent(buyerId, "TRADE_COMMITTED", "TRADE", trade.getId(), quantity + "@" + offer.getUnitPrice()));
        return view(trade);
    }

    @Transactional(readOnly = true)
    public List<TradeView> history(String participantId, ParticipantType role) {
        List<Trade> result = role == ParticipantType.ADMIN ? trades.findAllByOrderByOccurredAtDesc() : trades.findAllByBuyerIdOrSellerIdOrderByOccurredAtDesc(participantId, participantId);
        return result.stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public TradeView get(String participantId, ParticipantType role, String id) {
        Trade trade = trades.findById(id).orElseThrow(() -> ApiException.notFound("TRADE_NOT_FOUND", "Transaction introuvable."));
        if (role != ParticipantType.ADMIN && !trade.getBuyer().getId().equals(participantId) && !trade.getSeller().getId().equals(participantId)) {
            throw ApiException.forbidden("TRADE_ACCESS_FORBIDDEN", "Cette transaction ne vous appartient pas.");
        }
        return view(trade);
    }

    @Transactional(readOnly = true)
    public PortfolioView portfolio(String participantId) {
        Participant participant = participants.findById(participantId).orElseThrow(() -> ApiException.notFound("PARTICIPANT_NOT_FOUND", "Participant introuvable."));
        BigDecimal cashBalance;
        String currency;
        if (participant.getType() == ParticipantType.CLIENT) {
            ClientCashAccount account = clientAccounts.findByClientId(participantId)
                .orElseThrow(() -> ApiException.notFound("CLIENT_CASH_ACCOUNT_NOT_FOUND", "Compte espèces client introuvable."));
            cashBalance = account.getBalance();
            currency = account.getCurrency();
        } else {
            CashAccount account = accounts.findByOwnerId(participantId)
                .orElseThrow(() -> ApiException.notFound("CASH_ACCOUNT_NOT_FOUND", "Compte espèces introuvable."));
            cashBalance = account.getBalance();
            currency = account.getCurrency();
        }
        List<PositionView> positions = holdings.findAllByOwnerId(participantId).stream().map(h -> {
            BigDecimal unrealized = h.getInstrument().getReferencePrice().subtract(h.getAverageCost()).multiply(BigDecimal.valueOf(h.getQuantity()));
            return new PositionView(h.getInstrument().getId(), h.getInstrument().getSymbol(), h.getInstrument().getName(), h.getQuantity(), h.getReservedQuantity(), h.getAverageCost(), h.getInstrument().getReferencePrice(), h.getRealizedProfit(), unrealized, h.getInstrument().getCurrency());
        }).sorted(Comparator.comparing(PositionView::symbol)).toList();
        return new PortfolioView(cashBalance, currency, positions);
    }

    private TradeView view(Trade trade) {
        OutboxEvent event = outbox.findByAggregateId(trade.getId()).orElse(null);
        BlockchainAnchor anchor = anchors.findById(trade.getId()).orElse(null);
        return new TradeView(trade.getId(), trade.getOffer().getId(), trade.getInstrument().getId(), trade.getInstrument().getSymbol(),
            trade.getBuyer().getId(), trade.getBuyer().getDisplayName(), trade.getSeller().getId(), trade.getSeller().getDisplayName(),
            trade.getQuantity(), trade.getUnitPrice(), trade.getTotalAmount(), trade.getCurrency(), trade.getOccurredAt(),
            event == null ? LedgerStatus.PENDING : event.getStatus(), event == null ? null : event.getPayloadHash(),
            anchor == null ? null : anchor.getFabricTransactionId(), anchor == null ? null : anchor.getConfirmedAt());
    }

    private String reference(Participant participant) { return participant.getType().name() + ":" + participant.getId(); }
    private TransactionCash lockedCash(Participant participant) {
        if (participant.getType() == ParticipantType.CLIENT) {
            ClientCashAccount account = clientAccounts.findLockedByClientId(participant.getId())
                .orElseThrow(() -> ApiException.notFound("CLIENT_CASH_ACCOUNT_NOT_FOUND", "Compte espèces client introuvable."));
            return new TransactionCash(null, account);
        }
        CashAccount account = accounts.findLockedByOwner(participant.getId())
            .orElseThrow(() -> ApiException.notFound("CASH_ACCOUNT_NOT_FOUND", "Compte espèces introuvable."));
        return new TransactionCash(account, null);
    }

    private void applyClientMoneyMovement(TransactionCash buyerCash, TransactionCash sellerCash, BigDecimal total, String referenceId) {
        Map<String, BigDecimal> changes = new TreeMap<>();
        if (buyerCash.client() != null) changes.merge(buyerCash.client().getBank().getId(), total.negate(), BigDecimal::add);
        if (sellerCash.client() != null) changes.merge(sellerCash.client().getBank().getId(), total, BigDecimal::add);
        changes.forEach((bankId, amount) -> {
            if (amount.signum() == 0) return;
            BankClientMoneyAccount pool = clientMoneyAccounts.findLockedByBankId(bankId)
                .orElseThrow(() -> ApiException.notFound("CLIENT_MONEY_ACCOUNT_NOT_FOUND", "Compte de cantonnement introuvable."));
            EntryDirection direction;
            if (amount.signum() < 0) {
                pool.debit(amount.abs());
                direction = EntryDirection.DEBIT;
            } else {
                pool.credit(amount);
                direction = EntryDirection.CREDIT;
            }
            fundingEntries.save(new FundingEntry(FundingAccountType.CLIENT_MONEY_POOL, pool.getId(), direction,
                amount.abs(), "TRADE", referenceId));
        });
    }

    private void recordCashEntry(TransactionCash cash, EntryDirection direction, BigDecimal amount, String referenceType, String referenceId) {
        if (cash.proprietary() != null) {
            cashEntries.save(new CashEntry(cash.proprietary(), direction, amount, referenceType, referenceId));
        } else {
            fundingEntries.save(new FundingEntry(FundingAccountType.CLIENT_CASH, cash.client().getId(), direction,
                amount, referenceType, referenceId));
        }
    }
    private String json(Object value) { try { return mapper.writeValueAsString(value); } catch (Exception e) { throw new IllegalStateException(e); } }
    private String sha256(String value) { try { return Base64.getUrlEncoder().withoutPadding().encodeToString(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); } catch (Exception e) { throw new IllegalStateException(e); } }
    private String sign(String value) { try { Signature signature = Signature.getInstance("SHA256withRSA"); signature.initSign(signingKey.getPrivate()); signature.update(value.getBytes(StandardCharsets.UTF_8)); return Base64.getUrlEncoder().withoutPadding().encodeToString(signature.sign()); } catch (Exception e) { throw new IllegalStateException(e); } }

    public record CanonicalProof(String tradeId, Instant occurredAt, String instrumentId, String buyerReference, String sellerReference,
                                 long quantity, BigDecimal unitPrice, String currency, String oraclePayloadHash, String applicationSignature) {}
    public record TradeView(String id, String offerId, String instrumentId, String symbol, String buyerId, String buyerName,
                            String sellerId, String sellerName, long quantity, BigDecimal unitPrice, BigDecimal totalAmount,
                            String currency, Instant occurredAt, LedgerStatus ledgerStatus, String payloadHash,
                            String fabricTransactionId, Instant confirmedAt) {}
    public record PositionView(String instrumentId, String symbol, String name, long quantity, long reservedQuantity,
                               BigDecimal averageCost, BigDecimal referencePrice, BigDecimal realizedProfit,
                               BigDecimal unrealizedProfit, String currency) {}
    public record PortfolioView(BigDecimal cashBalance, String currency, List<PositionView> positions) {}

    private record TransactionCash(CashAccount proprietary, ClientCashAccount client) {
        void debit(BigDecimal amount) { if (proprietary != null) proprietary.debit(amount); else client.debit(amount); }
        void credit(BigDecimal amount) { if (proprietary != null) proprietary.credit(amount); else client.credit(amount); }
    }
}
